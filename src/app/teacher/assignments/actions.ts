
'use server';

import { getAdminDb } from "@/lib/firebase-admin";
import { requireTeacher, serializeFirestoreData } from "@/lib/server-auth";
import type { Assignment, UserProfile, ScoreEvent } from "@/lib/types";
import { unstable_noStore as noStore } from 'next/cache';

export type StudentProgress = {
    student: UserProfile;
    scoreEvent: ScoreEvent | null;
};

export type AssignmentDetails = {
    assignment: Assignment;
    studentProgress: StudentProgress[];
}

export async function getAssignmentDetails(assignmentId: string): Promise<{ success: boolean; data?: AssignmentDetails; error?: string }> {
    noStore();
    if (!assignmentId) return { success: false, error: 'Ödev ID\'si bulunamadı.' };

    try {
        const caller = await requireTeacher();
        const adminDb = getAdminDb();

        const assignmentSnap = await adminDb.collection('assignments').doc(assignmentId).get();

        if (!assignmentSnap.exists) {
            return { success: false, error: 'Ödev bulunamadı.' };
        }
        const rawData = assignmentSnap.data()!;
        if (caller.role !== 'superadmin' && rawData.teacherId && rawData.teacherId !== caller.uid) {
            return { success: false, error: 'Bu ödevin detaylarını görüntüleme yetkiniz yok.' };
        }

        const assignment = {
            id: assignmentSnap.id,
            ...serializeFirestoreData(rawData),
        } as Assignment;

        if (!assignment.assignedTo || assignment.assignedTo.length === 0) {
            return { success: true, data: { assignment, studentProgress: [] } };
        }

        const assignedIds = assignment.assignedTo;
        const students: UserProfile[] = [];
        for (let i = 0; i < assignedIds.length; i += 100) {
            const chunk = assignedIds.slice(i, i + 100);
            const snaps = await adminDb.getAll(...chunk.map(uid => adminDb.collection('users').doc(uid)));
            snaps.forEach(s => {
                if (s.exists) {
                    students.push({ uid: s.id, ...serializeFirestoreData(s.data()) } as UserProfile);
                }
            });
        }
        
        const eventsByStudent = new Map<string, ScoreEvent>();
        if (assignment.assignmentType === 'deneme') {
            const context = `Deneme ID: ${assignment.id}`;
            const scoreEventsSnap = await adminDb
                .collection('scoreEvents')
                .where('gameType', '==', 'Deneme')
                .where('context', '==', context)
                .get();
            const assignedSet = new Set(assignedIds);
            scoreEventsSnap.forEach(doc => {
                const event = { id: doc.id, ...serializeFirestoreData(doc.data()) } as ScoreEvent;
                if (assignedSet.has(event.userId)) {
                    eventsByStudent.set(event.userId, event);
                }
            });
        } else {
            for (let i = 0; i < assignedIds.length; i += 30) {
                const chunk = assignedIds.slice(i, i + 30);
                const scoreEventsSnap = await adminDb.collection('scoreEvents').where('userId', 'in', chunk).get();
                scoreEventsSnap.forEach(doc => {
                    const event = { id: doc.id, ...serializeFirestoreData(doc.data()) } as ScoreEvent;
                    eventsByStudent.set(event.userId, event);
                });
            }
        }

        const studentProgress = students.map(student => {
            const event = eventsByStudent.get(student.uid) || null;
            return {
                student,
                scoreEvent: event,
            };
        });

        return { success: true, data: { assignment, studentProgress } };

    } catch (error: any) {
        console.error("Error fetching assignment details:", error);
        return { success: false, error: error?.message || 'Ödev detayları alınırken bir hata oluştu.' };
    }
}
