'use server';

import { FieldValue } from 'firebase-admin/firestore';
import type { UserProfile, ScoreEvent } from '@/lib/types';
import { unstable_noStore as noStore } from 'next/cache';
import { getAdminDb } from '@/lib/firebase-admin';
import {
    requireTeacher,
    requireSuperadmin,
    commitBatchInChunks,
    serializeFirestoreData,
} from '@/lib/server-auth';

type DashboardStats = {
    totalStudents: number;
    totalTeachers: number;
    totalClasses: number;
    totalCourses: number;
    totalUnits: number;
    totalTopics: number;
    totalQuestions: number;
};

export async function getDashboardStats(): Promise<DashboardStats> {
    noStore();
    try {
        await requireTeacher();
        const adminDb = getAdminDb();

        const [
            studentsCountSnap,
            teachersCountSnap,
            classesSnap,
            coursesSnap,
            unitsSnap,
            topicsSnap,
            questionsSnap,
        ] = await Promise.all([
            adminDb.collection('users').where('role', '==', 'student').count().get(),
            adminDb.collection('users').where('role', '==', 'teacher').count().get(),
            adminDb.collection('classes').count().get(),
            adminDb.collection('courses').count().get(),
            adminDb.collection('units').count().get(),
            adminDb.collection('topics').count().get(),
            adminDb.collection('questions').count().get(),
        ]);

        return {
            totalStudents: studentsCountSnap.data().count,
            totalTeachers: teachersCountSnap.data().count,
            totalClasses: classesSnap.data().count,
            totalCourses: coursesSnap.data().count,
            totalUnits: unitsSnap.data().count,
            totalTopics: topicsSnap.data().count,
            totalQuestions: questionsSnap.data().count,
        };
    } catch (error) {
        console.error('Error fetching dashboard stats:', error);
        return {
            totalStudents: 0,
            totalTeachers: 0,
            totalClasses: 0,
            totalCourses: 0,
            totalUnits: 0,
            totalTopics: 0,
            totalQuestions: 0,
        };
    }
}

type LeaderboardEntry = UserProfile & { score: number };

export async function getTopStudents(count: number = 5): Promise<LeaderboardEntry[]> {
    noStore();
    try {
        const caller = await requireTeacher();
        const adminDb = getAdminDb();

        let q = adminDb.collection('users').where('role', '==', 'student');
        if (caller.role !== 'superadmin' && caller.schoolName) {
            q = q.where('schoolName', '==', caller.schoolName);
        }

        const snap = await q.get();
        const students = snap.docs.map((docSnap) => ({
            ...(serializeFirestoreData(docSnap.data()) as UserProfile),
            uid: docSnap.id,
            score: Number(docSnap.data().score) || 0,
        }));
        students.sort((a, b) => (b.score || 0) - (a.score || 0));
        return students.slice(0, count);
    } catch (error) {
        console.error('Error fetching top students:', error);
        return [];
    }
}

export async function getRecentActivity(count: number = 10): Promise<(ScoreEvent & { student?: UserProfile })[]> {
    noStore();
    try {
        await requireTeacher();
        const adminDb = getAdminDb();

        const eventsSnapshot = await adminDb
            .collection('scoreEvents')
            .orderBy('timestamp', 'desc')
            .limit(count)
            .get();

        const rawEvents = eventsSnapshot.docs.map((d) => ({
            ...(serializeFirestoreData(d.data()) as ScoreEvent),
            id: d.id,
        }));

        const uniqueUserIds = Array.from(
            new Set(rawEvents.map((ev) => ev.userId).filter((id): id is string => Boolean(id)))
        );

        const userMap = new Map<string, UserProfile>();
        if (uniqueUserIds.length > 0) {
            const refs = uniqueUserIds.map((uid) => adminDb.collection('users').doc(uid));
            const docs = await adminDb.getAll(...refs);
            docs.forEach((docSnap) => {
                if (docSnap.exists) {
                    userMap.set(docSnap.id, {
                        ...(serializeFirestoreData(docSnap.data()) as UserProfile),
                        uid: docSnap.id,
                    });
                }
            });
        }

        return rawEvents.map((ev) => ({
            ...ev,
            student: ev.userId ? userMap.get(ev.userId) : undefined,
        }));
    } catch (error) {
        console.error('Error fetching recent activity:', error);
        return [];
    }
}

export async function getStudentSearchResults(searchTerm: string): Promise<UserProfile[]> {
    noStore();
    if (!searchTerm || searchTerm.length < 2) return [];

    try {
        const caller = await requireTeacher();
        const adminDb = getAdminDb();

        let baseQuery = adminDb.collection('users').where('role', '==', 'student');
        if (caller.role !== 'superadmin' && caller.schoolName) {
            baseQuery = baseQuery.where('schoolName', '==', caller.schoolName);
        }

        const [nameSnapshot, emailSnapshot] = await Promise.all([
            baseQuery
                .where('displayName', '>=', searchTerm)
                .where('displayName', '<=', searchTerm + '\uf8ff')
                .limit(10)
                .get(),
            baseQuery
                .where('email', '>=', searchTerm)
                .where('email', '<=', searchTerm + '\uf8ff')
                .limit(10)
                .get(),
        ]);

        const resultsMap = new Map<string, UserProfile>();
        nameSnapshot.forEach((d) =>
            resultsMap.set(d.id, { ...(serializeFirestoreData(d.data()) as UserProfile), uid: d.id })
        );
        emailSnapshot.forEach((d) =>
            resultsMap.set(d.id, { ...(serializeFirestoreData(d.data()) as UserProfile), uid: d.id })
        );

        return Array.from(resultsMap.values());
    } catch (error) {
        console.error('Error searching students:', error);
        return [];
    }
}

export async function archiveAndResetScores(seasonName: string): Promise<{ success: boolean; error?: string }> {
    noStore();
    try {
        await requireSuperadmin();
        const adminDb = getAdminDb();
        const studentQuery = adminDb.collection('users').where('role', '==', 'student');

        const studentSnap = await studentQuery.orderBy('score', 'desc').limit(100).get();
        const topStudents = studentSnap.docs.map((d) => {
            const data = d.data();
            return {
                uid: d.id,
                displayName: data.displayName || '',
                class: data.class || '',
                score: Number(data.score) || 0,
                avatar: data.avatar || null,
            };
        });

        await adminDb.collection('archivedSeasons').doc().set({
            seasonName: seasonName || `Sezon Finali - ${new Date().toLocaleDateString('tr-TR')}`,
            createdAt: FieldValue.serverTimestamp(),
            leaderboard: topStudents,
        });

        const allStudentsSnap = await studentQuery.get();
        await commitBatchInChunks(adminDb, allStudentsSnap.docs, (batch, docSnap) => {
            batch.update(docSnap.ref, { score: 0 });
        });

        await adminDb.collection('settings').doc('leaderboard').set({ seasonName: 'Yeni Sezon' }, { merge: true });

        return { success: true };
    } catch (error) {
        console.error('Error archiving and resetting scores:', error);
        return {
            success: false,
            error: error instanceof Error ? error.message : 'İşlem sırasında bir sunucu hatası oluştu.',
        };
    }
}

export async function getLeaderboardSettings(): Promise<{ seasonName: string }> {
    noStore();
    try {
        const adminDb = getAdminDb();
        const docSnap = await adminDb.collection('settings').doc('leaderboard').get();
        if (docSnap.exists) {
            return docSnap.data() as { seasonName: string };
        }
        return { seasonName: 'Genel Liderlik Tablosu' };
    } catch {
        return { seasonName: 'Genel Liderlik Tablosu' };
    }
}

export async function saveLeaderboardSettings(settings: { seasonName: string }): Promise<{ success: boolean; error?: string }> {
    try {
        await requireTeacher();
        const adminDb = getAdminDb();
        await adminDb.collection('settings').doc('leaderboard').set(
            { seasonName: String(settings.seasonName || 'Genel Liderlik Tablosu').slice(0, 120) },
            { merge: true }
        );
        return { success: true };
    } catch (error) {
        return {
            success: false,
            error: error instanceof Error ? error.message : 'Ayarlar kaydedilemedi.',
        };
    }
}
