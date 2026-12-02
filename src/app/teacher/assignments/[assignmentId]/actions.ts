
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

        const rawAssignment = assignmentSnap.data()!;
        if (caller.role !== 'superadmin' && rawAssignment.teacherId && rawAssignment.teacherId !== caller.uid) {
            return { success: false, error: 'Bu ödevin detaylarını görüntüleme yetkiniz yok.' };
        }

        const assignment = { 
            id: assignmentSnap.id, 
            ...serializeFirestoreData(rawAssignment),
        } as Assignment;

        let studentIds: string[] = [];

        if (assignment.assignedTo && assignment.assignedTo.length > 0) {
            studentIds = assignment.assignedTo;
        } else {
            let studentQuery: FirebaseFirestore.Query = adminDb.collection('users').where('role', '==', 'student');
            if (caller.role !== 'superadmin' && caller.schoolName) {
                studentQuery = studentQuery.where('schoolName', '==', caller.schoolName);
            }
            const allStudentsSnap = await studentQuery.get();
            studentIds = allStudentsSnap.docs.map(doc => doc.id);
        }

        if (studentIds.length === 0) {
            return { success: true, data: { assignment, studentProgress: [] } };
        }

        // Hoist scoreEvents query once outside the student loop!
        const context = `Deneme ID: ${assignment.id}`;
        const scoreEventsSnapshot = await adminDb
            .collection('scoreEvents')
            .where("context", "==", context)
            .where("gameType", "==", "Deneme")
            .get();

        const eventsByStudent = new Map<string, ScoreEvent>();
        scoreEventsSnapshot.forEach(doc => {
            const event = { id: doc.id, ...serializeFirestoreData(doc.data()) } as ScoreEvent;
            eventsByStudent.set(event.userId, event);
        });

        const studentProgress: StudentProgress[] = [];
        for (let i = 0; i < studentIds.length; i += 100) {
            const chunk = studentIds.slice(i, i + 100);
            if (chunk.length === 0) continue;
            const studentSnaps = await adminDb.getAll(...chunk.map(uid => adminDb.collection('users').doc(uid)));
            for (const snap of studentSnaps) {
                if (!snap.exists) continue;
                const student = { uid: snap.id, ...serializeFirestoreData(snap.data()) } as UserProfile;
                studentProgress.push({
                    student,
                    scoreEvent: eventsByStudent.get(student.uid) || null,
                });
            }
        }

        return { success: true, data: { assignment, studentProgress } };

    } catch (error: any) {
        console.error("Error fetching assignment details:", error);
        return { success: false, error: error?.message || 'Ödev detayları alınırken bir hata oluştu.' };
    }
}
