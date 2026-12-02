'use server';

import { Timestamp } from 'firebase-admin/firestore';
import type { UserProfile, ScoreEvent } from '@/lib/types';
import { unstable_noStore as noStore } from 'next/cache';
import { getAdminDb } from '@/lib/firebase-admin';
import { requireTeacher, commitBatchInChunks, serializeFirestoreData } from '@/lib/server-auth';

const SMARTBOARD_GAME_TYPES = [
    'smartboard_bireysel',
    'smartboard_takim',
    'smartboard_duello',
    'smartboard_kavram_yarismasi',
    'Tornado',
];

export async function getSmartboardLeaderboard(params: {
    period?: 'all' | 'weekly' | 'monthly' | 'custom';
    offset?: number;
    startDate?: string;
    endDate?: string;
}): Promise<UserProfile[]> {
    noStore();
    try {
        const caller = await requireTeacher();
        const adminDb = getAdminDb();
        const { period = 'all', offset = 0, startDate: startDateStr, endDate: endDateStr } = params;

        const scoresByStudent = new Map<string, number>();
        let eventsQuery = adminDb
            .collection('scoreEvents')
            .where('gameType', 'in', SMARTBOARD_GAME_TYPES);

        if (period !== 'all') {
            let startDate: Date;
            let endDate: Date;

            if (period === 'custom' && startDateStr && endDateStr) {
                startDate = new Date(startDateStr);
                startDate.setHours(0, 0, 0, 0);
                endDate = new Date(endDateStr);
                endDate.setHours(23, 59, 59, 999);
            } else if (period === 'weekly') {
                const now = new Date();
                const currentDay = now.getDay();
                const dayOffset = currentDay === 0 ? -6 : 1 - currentDay;
                const weekStart = new Date(now);
                weekStart.setDate(now.getDate() + dayOffset + offset * 7);
                weekStart.setHours(0, 0, 0, 0);
                startDate = weekStart;
                const weekEnd = new Date(weekStart);
                weekEnd.setDate(weekStart.getDate() + 6);
                weekEnd.setHours(23, 59, 59, 999);
                endDate = weekEnd;
            } else {
                const now = new Date();
                const monthStart = new Date(now.getFullYear(), now.getMonth() + offset, 1);
                monthStart.setHours(0, 0, 0, 0);
                startDate = monthStart;
                const monthEnd = new Date(now.getFullYear(), now.getMonth() + offset + 1, 0);
                monthEnd.setHours(23, 59, 59, 999);
                endDate = monthEnd;
            }

            eventsQuery = eventsQuery
                .where('timestamp', '>=', Timestamp.fromDate(startDate))
                .where('timestamp', '<=', Timestamp.fromDate(endDate));
        }

        const eventsSnapshot = await eventsQuery.get();
        eventsSnapshot.forEach((docSnap) => {
            const event = docSnap.data() as ScoreEvent;
            if (!event.userId) return;
            scoresByStudent.set(event.userId, (scoresByStudent.get(event.userId) || 0) + (event.points || 0));
        });

        if (scoresByStudent.size === 0) return [];

        const studentIds = Array.from(scoresByStudent.keys());
        const studentProfiles: UserProfile[] = [];
        const refs = studentIds.map((uid) => adminDb.collection('users').doc(uid));

        // getAll'ı makul bloklarla çağır
        for (let i = 0; i < refs.length; i += 100) {
            const docs = await adminDb.getAll(...refs.slice(i, i + 100));
            docs.forEach((docSnap) => {
                if (!docSnap.exists) return;
                const data = serializeFirestoreData(docSnap.data() || {}) as UserProfile;
                const sameSchool =
                    caller.role === 'superadmin' ||
                    !caller.schoolName ||
                    !data.schoolName ||
                    data.schoolName === caller.schoolName;
                if (sameSchool && (data.role === 'guest' || !data.role)) {
                    studentProfiles.push({
                        ...data,
                        uid: docSnap.id,
                    });
                }
            });
        }

        return studentProfiles
            .map((student) => ({
                ...student,
                score: scoresByStudent.get(student.uid) || 0,
            }))
            .filter((player) => player.score > 0)
            .sort((a, b) => (b.score || 0) - (a.score || 0));
    } catch (error) {
        console.error('Error fetching smartboard leaderboard:', error);
        return [];
    }
}

export async function resetSmartboardScores(): Promise<{ success: boolean; error?: string }> {
    noStore();
    try {
        await requireTeacher();
        const adminDb = getAdminDb();
        const snapshot = await adminDb
            .collection('scoreEvents')
            .where('gameType', 'in', SMARTBOARD_GAME_TYPES)
            .get();

        if (snapshot.empty) {
            return { success: true };
        }

        await commitBatchInChunks(adminDb, snapshot.docs, (batch, docSnap) => {
            batch.delete(docSnap.ref);
        });

        return { success: true };
    } catch (e) {
        console.error('Error resetting smartboard scores:', e);
        return {
            success: false,
            error: e instanceof Error ? e.message : 'Skorlar sıfırlanırken bir hata oluştu.',
        };
    }
}
