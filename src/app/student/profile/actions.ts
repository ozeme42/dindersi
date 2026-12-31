'use server';

import { getAdminDb } from "@/lib/firebase-admin";
import { getVerifiedServerUser } from "@/lib/server-auth";
import { unstable_noStore as noStore } from 'next/cache';
import type { Achievement, School, SchoolClass } from "@/lib/types";

/**
 * Öğrenci profil bilgilerini Admin SDK ile günceller; yeni okul adı varsa okullara ekler.
 */
export async function saveStudentProfileAction(params: {
    userId: string;
    displayName: string;
    className: string;
    schoolName: string;
}): Promise<{ success: boolean; error?: string }> {
    try {
        const verified = await getVerifiedServerUser();
        if (verified && verified.uid !== params.userId) {
            return { success: false, error: 'Bu işlem için yetkiniz yok.' };
        }
        const userId = verified?.uid || params.userId;
        if (!userId) return { success: false, error: 'Kullanıcı bulunamadı.' };

        const adminDb = getAdminDb();
        const userRef = adminDb.collection('users').doc(userId);
        await userRef.set({
            displayName: params.displayName || '',
            class: params.className || '',
            schoolName: params.schoolName || '',
        }, { merge: true });

        const schoolName = (params.schoolName || '').trim();
        if (schoolName) {
            const existing = await adminDb.collection('schools')
                .where('name', '==', schoolName)
                .limit(1)
                .get();
            if (existing.empty) {
                await adminDb.collection('schools').add({ name: schoolName });
                await clearProfileFormOptionsCache();
            }
        }
        return { success: true };
    } catch (error: any) {
        console.error('Error saving student profile:', error);
        return { success: false, error: 'Profil güncellenirken bir sorun oluştu.' };
    }
}

type ProfileFormOptions = { classes: SchoolClass[]; schools: School[] };
let profileFormOptionsCache: { data: ProfileFormOptions; expiresAt: number } | null = null;

/** Sınıf/okul listesi değiştiğinde (yeni okul eklendiğinde) önbelleği temizler. */
export async function clearProfileFormOptionsCache(): Promise<void> {
    profileFormOptionsCache = null;
}

/**
 * Profil düzenleme formu için sınıf ve okul seçeneklerini Admin SDK ile getirir.
 * Tüm koleksiyonlar istemciye taşınmak yerine yalnızca gerekli alanlar döner ve
 * kısa süreli sunucu önbelleğiyle tekrarlanan okumalar önlenir.
 */
export async function getProfileFormOptionsAction(): Promise<ProfileFormOptions> {
    const now = Date.now();
    if (profileFormOptionsCache && profileFormOptionsCache.expiresAt > now) {
        return JSON.parse(JSON.stringify(profileFormOptionsCache.data));
    }

    try {
        const adminDb = getAdminDb();
        const [classesSnap, schoolsSnap] = await Promise.all([
            adminDb.collection('classes').orderBy('createdAt', 'asc').select('name', 'createdAt').get(),
            adminDb.collection('schools').orderBy('name', 'asc').select('name').get(),
        ]);

        const classes = classesSnap.docs.map((docSnap) => {
            const data = docSnap.data() as any;
            return { id: docSnap.id, name: String(data?.name || '') } as SchoolClass;
        });
        classes.sort((a, b) => (a.name || '').localeCompare(b.name || '', undefined, { numeric: true }));

        const schools = schoolsSnap.docs.map((docSnap) => {
            const data = docSnap.data() as any;
            return { id: docSnap.id, name: String(data?.name || '') } as School;
        });

        const result: ProfileFormOptions = { classes, schools };
        profileFormOptionsCache = { data: result, expiresAt: now + 5 * 60 * 1000 };
        return JSON.parse(JSON.stringify(result));
    } catch (error) {
        console.error('Profil seçenekleri alınamadı:', error);
        return { classes: [], schools: [] };
    }
}
import { format, startOfWeek, endOfWeek, startOfMonth, endOfMonth, eachWeekOfInterval, eachMonthOfInterval, sub } from 'date-fns';
import { tr } from 'date-fns/locale';

function toDate(value: any): Date | null {
    if (!value) return null;
    if (value instanceof Date) return value;
    if (typeof value?.toDate === 'function') return value.toDate();
    const d = new Date(value);
    return Number.isNaN(d.getTime()) ? null : d;
}

export async function getStudentAchievements(studentId: string, registrationDate: string | null): Promise<{ success: boolean; achievements?: Achievement[]; error?: string }> {
    noStore();
    if (!studentId || !registrationDate) {
        return { success: false, error: "Kullanıcı bilgileri eksik." };
    }

    try {
        const rawStartDate = new Date(registrationDate);
        const startDate = isNaN(rawStartDate.getTime()) ? sub(new Date(), { months: 3 }) : rawStartDate;
        const now = new Date();
        const achievementsWithTime: (Achievement & { sortTimestamp: number })[] = [];

        const maxWeekStart = sub(now, { weeks: 12 });
        const effectiveWeekStart = startDate > maxWeekStart ? startDate : maxWeekStart;
        const weeks = eachWeekOfInterval(
            { start: effectiveWeekStart, end: now },
            { weekStartsOn: 1 }
        )
            .map((week) => {
                const start = startOfWeek(week, { weekStartsOn: 1 });
                const end = endOfWeek(week, { weekStartsOn: 1 });
                return { start, end };
            })
            .filter(({ end }) => end <= now);

        const maxMonthStart = sub(now, { months: 6 });
        const effectiveMonthStart = startDate > maxMonthStart ? startDate : maxMonthStart;
        const months = eachMonthOfInterval({ start: effectiveMonthStart, end: now })
            .map((month) => {
                const start = startOfMonth(month);
                const end = endOfMonth(month);
                return { start, end };
            })
            .filter(({ end }) => end <= now);

        if (weeks.length === 0 && months.length === 0) {
            return { success: true, achievements: [] };
        }

        const rangeStart = [weeks[0]?.start, months[0]?.start]
            .filter(Boolean)
            .sort((a, b) => (a as Date).getTime() - (b as Date).getTime())[0] as Date;

        const adminDb = getAdminDb();
        // Tüm dönemler için tek sorgu: daha önce dönem başına ayrı tam tarama yapılıyordu.
        const eventsSnap = await adminDb.collection('scoreEvents')
            .where('timestamp', '>=', rangeStart)
            .where('timestamp', '<=', now)
            .select('userId', 'points', 'timestamp')
            .get();

        const events: { uid: string; points: number; date: Date }[] = [];
        eventsSnap.docs.forEach((docSnap) => {
            const data = docSnap.data() as any;
            const uid = data?.userId;
            const points = Number(data?.points) || 0;
            const date = toDate(data?.timestamp);
            if (!uid || !points || !date) return;
            events.push({ uid, points, date });
        });

        const accumulate = (buckets: { start: Date; end: Date }[]) => {
            const maps = buckets.map(() => new Map<string, number>());
            events.forEach((ev) => {
                const time = ev.date.getTime();
                for (let i = 0; i < buckets.length; i++) {
                    if (time >= buckets[i].start.getTime() && time <= buckets[i].end.getTime()) {
                        maps[i].set(ev.uid, (maps[i].get(ev.uid) || 0) + ev.points);
                    }
                }
            });
            return maps;
        };

        const weeklyScores = accumulate(weeks);
        const monthlyScores = accumulate(months);

        const rankInMap = (scores: Map<string, number>): { rank: number; score: number } | null => {
            if (!scores.has(studentId)) return null;
            const sorted = Array.from(scores.entries()).sort((a, b) => b[1] - a[1]);
            const index = sorted.findIndex(([uid]) => uid === studentId);
            if (index === -1) return null;
            return { rank: index + 1, score: sorted[index][1] };
        };

        weeks.forEach((week, index) => {
            const result = rankInMap(weeklyScores[index]);
            if (result && result.rank < 3) {
                achievementsWithTime.push({
                    periodType: 'weekly',
                    periodName: `${format(week.start, 'd MMM')} - ${format(week.end, 'd MMM yyyy')}`,
                    rank: result.rank,
                    score: result.score,
                    sortTimestamp: week.end.getTime(),
                });
            }
        });

        months.forEach((month, index) => {
            const result = rankInMap(monthlyScores[index]);
            if (result && result.rank < 3) {
                achievementsWithTime.push({
                    periodType: 'monthly',
                    periodName: format(month.start, 'MMMM yyyy', { locale: tr }),
                    rank: result.rank,
                    score: result.score,
                    sortTimestamp: month.end.getTime(),
                });
            }
        });

        achievementsWithTime.sort((a, b) => b.sortTimestamp - a.sortTimestamp);
        const achievements: Achievement[] = achievementsWithTime.map(({ sortTimestamp, ...rest }) => rest);

        return { success: true, achievements: JSON.parse(JSON.stringify(achievements)) };

    } catch (e: any) {
        console.error("Error getting student achievements:", e);
        return { success: false, error: "Başarılar alınırken bir hata oluştu." };
    }
}
