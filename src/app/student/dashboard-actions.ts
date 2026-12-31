'use server';

import { getAdminDb } from '@/lib/firebase-admin';
import { ensureContainerCurriculumFresh, isStaticCurriculumSyncHealthy, readCurriculumManifestCached } from '@/lib/live-curriculum-sync';
import { getStaticAutoExamsByGrade } from '@/lib/exam-questions-static';
import { unstable_noStore as noStore } from 'next/cache';

export type DailyTopStudent = {
    uid: string;
    displayName: string;
    class?: string;
    score: number;
    avatar?: string | null;
    photoURL?: string | null;
    equippedFrameUrl?: string | null;
    equippedBadgeId?: string | null;
};

function getTurkeyDayRange(now: Date = new Date()): { start: Date; end: Date } {
    const today = now.toLocaleDateString('en-CA', { timeZone: 'Europe/Istanbul' });
    const start = new Date(`${today}T00:00:00+03:00`);
    const end = new Date(start.getTime() + 24 * 60 * 60 * 1000);
    return { start, end };
}

function extractExamIdFromContext(context: unknown): string | null {
    if (typeof context !== 'string') return null;
    const trimmed = context.trim();
    const prefix = 'Deneme ID:';
    if (!trimmed.startsWith(prefix)) return null;
    const id = trimmed.slice(prefix.length).trim();
    return id || null;
}

/**
 * Ana sayfadaki "Günün Efsaneleri" için yalnızca ilk 3 öğrencinin gerekli
 * alanlarını döner. Tüm günlük olay kayıtları istemciye taşınmaz.
 */
export async function getDailyTopAction(): Promise<{ success: boolean; data?: DailyTopStudent[]; error?: string }> {
    noStore();
    try {
        const adminDb = getAdminDb();
        const { start, end } = getTurkeyDayRange();
        const snapshot = await adminDb.collection('scoreEvents')
            .where('timestamp', '>=', start)
            .where('timestamp', '<', end)
            .limit(120)
            .get();

        const userScores = new Map<string, number>();
        snapshot.docs.forEach((docSnap) => {
            const data = docSnap.data() as any;
            const uid = data?.userId;
            if (!uid) return;
            const points = Number(data?.points) || 0;
            if (points <= 0) return;
            userScores.set(uid, (userScores.get(uid) || 0) + points);
        });

        const top = Array.from(userScores.entries())
            .sort((a, b) => b[1] - a[1])
            .slice(0, 3);

        if (top.length === 0) {
            return { success: true, data: [] };
        }

        const userDocs = await adminDb.getAll(
            ...top.map(([uid]) => adminDb.collection('users').doc(uid))
        );
        const userMap = new Map<string, any>();
        userDocs.forEach((docSnap) => {
            if (docSnap.exists) userMap.set(docSnap.id, docSnap.data() as any);
        });

        const data: DailyTopStudent[] = top
            .filter(([, score]) => score > 0)
            .map(([uid, score]) => {
                const profile = userMap.get(uid) || {};
                return {
                    uid,
                    displayName: profile.displayName || profile.username || 'Öğrenci',
                    class: profile.class || '',
                    score,
                    avatar: profile.avatar ?? null,
                    photoURL: profile.photoURL ?? null,
                    equippedFrameUrl: profile.equippedFrameUrl ?? null,
                    equippedBadgeId: profile.equippedBadgeId ?? null,
                };
            });

        return { success: true, data };
    } catch (error) {
        console.error('Error fetching daily top:', error);
        return { success: false, error: 'Günün liderleri alınamadı.' };
    }
}

/**
 * Öğrenci ana sayfasının istatistiklerini tek sunucu çağrısında, yalnızca
 * sayısal özetler halinde döner. İstemci tarafında Firestore sorgusu atılmaz.
 */
export async function getStudentDashboardAction(userId: string): Promise<{
    success: boolean;
    stats?: {
        totalCourses: number;
        generalRank: number;
        classRank: number;
        branchRank: number;
        todayScore: number;
    };
    examStats?: { pending: number; solved: number };
    error?: string;
}> {
    noStore();
    if (!userId) {
        return { success: false, error: 'Kullanıcı bulunamadı.' };
    }

    try {
        const adminDb = getAdminDb();
        const userSnap = await adminDb.collection('users').doc(userId).get();
        if (!userSnap.exists) {
            return { success: false, error: 'Kullanıcı bulunamadı.' };
        }

        const userData = userSnap.data() as any;
        const score = Number(userData?.score) || 0;
        const userClass = String(userData?.class || '');
        const userGrade = userClass.match(/\d+/)?.[0] || userClass.split(' - ')[0] || '';
        const { start, end } = getTurkeyDayRange();

        const generalRankPromise = adminDb.collection('users')
            .where('role', '==', 'student')
            .where('score', '>', score)
            .count()
            .get()
            .then((snap: any) => Number(snap.data()?.count) || 0)
            .catch(() => 0);

        const classRankPromise = userClass
            ? adminDb.collection('users')
                .where('role', '==', 'student')
                .where('class', '>=', userGrade)
                .where('class', '<=', userGrade + '\uf8ff')
                .where('score', '>', score)
                .count()
                .get()
                .then((snap: any) => Number(snap.data()?.count) || 0)
                .catch(() => 0)
            : Promise.resolve(0);

        const branchRankPromise = userClass
            ? adminDb.collection('users')
                .where('role', '==', 'student')
                .where('class', '==', userClass)
                .where('score', '>', score)
                .count()
                .get()
                .then((snap: any) => Number(snap.data()?.count) || 0)
                .catch(() => 0)
            : Promise.resolve(0);

        const todayEventsPromise = adminDb.collection('scoreEvents')
            .where('userId', '==', userId)
            .where('timestamp', '>=', start)
            .where('timestamp', '<', end)
            .limit(100)
            .get();

        const freshCheckPromise = ensureContainerCurriculumFresh().catch(() => false);

        const assignedExamsPromise = adminDb.collection('assignments')
            .where('assignedTo', 'array-contains', userId)
            .where('assignmentType', '==', 'deneme')
            .select('assignmentType')
            .get();

        // Otomatik denemeler statik dosyadan gelir; dosya yoksa Firestore yedeği kullanılır.
        const autoExamIdsPromise = (async (): Promise<string[]> => {
            await freshCheckPromise;
            if (!userGrade) return [];
            const staticAutoExams = isStaticCurriculumSyncHealthy()
                ? await getStaticAutoExamsByGrade(userGrade)
                : null;
            if (staticAutoExams !== null) {
                return staticAutoExams.map(exam => exam.id);
            }
            const snap = await adminDb.collection('assignments')
                .where('isAutoExam', '==', true)
                .where('targetGrade', '==', userGrade)
                .select('assignmentType')
                .get();
            return snap.docs
                .filter(docSnap => (docSnap.data() as any)?.assignmentType === 'deneme')
                .map(docSnap => docSnap.id);
        })();

        const userExamEventsPromise = adminDb.collection('scoreEvents')
            .where('userId', '==', userId)
            .where('gameType', '==', 'Deneme')
            .select('context')
            .get();

        // Ders sayısı sunucuda manifest önbelleğinden hesaplanır; istemciye manifest indirilmez.
        const totalCoursesPromise = (async () => {
            try {
                await freshCheckPromise;
                const manifest = await readCurriculumManifestCached();
                const group = manifest?.classGroups?.find(
                    (g: any) => g.name === userGrade || g.name === userClass
                );
                return group?.courses?.length || 1;
            } catch {
                return 1;
            }
        })();

        const [
            higherGeneral,
            higherGrade,
            higherBranch,
            todayEvents,
            assignedExams,
            autoExamIds,
            userExamEvents,
            totalCourses,
        ] = await Promise.all([
            generalRankPromise,
            classRankPromise,
            branchRankPromise,
            todayEventsPromise,
            assignedExamsPromise,
            autoExamIdsPromise,
            userExamEventsPromise,
            totalCoursesPromise,
        ]);

        const todayScore = todayEvents.docs.reduce((sum, docSnap) => {
            const data = docSnap.data() as any;
            return sum + (Number(data?.points) || 0);
        }, 0);

        const examIds = new Set<string>();
        assignedExams.docs.forEach((docSnap) => examIds.add(docSnap.id));
        autoExamIds.forEach(id => examIds.add(id));

        const solvedExamIds = new Set<string>();
        userExamEvents.docs.forEach((docSnap) => {
            const examId = extractExamIdFromContext((docSnap.data() as any)?.context);
            if (examId && examIds.has(examId)) solvedExamIds.add(examId);
        });

        return {
            success: true,
            stats: {
                totalCourses,
                generalRank: higherGeneral + 1,
                classRank: higherGrade + 1,
                branchRank: higherBranch + 1,
                todayScore,
            },
            examStats: {
                solved: solvedExamIds.size,
                pending: Math.max(0, examIds.size - solvedExamIds.size),
            },
        };
    } catch (error) {
        console.error('Error fetching student dashboard stats:', error);
        return { success: false, error: 'İstatistikler yüklenemedi.' };
    }
}
