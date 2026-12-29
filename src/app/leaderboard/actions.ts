
'use server';

import { getAdminDb } from "@/lib/firebase-admin";
import { getVerifiedServerUser } from "@/lib/server-auth";
import { FieldValue, Timestamp } from "firebase-admin/firestore";
import { unstable_noStore as noStore } from 'next/cache';
import type { UserProfile, Announcement } from "@/lib/types";
import { eachMonthOfInterval, endOfMonth, format, startOfMonth, subMonths } from "date-fns";
import { tr } from "date-fns/locale";

// --- TİP TANIMLARI ---
type LeaderboardEntry = UserProfile & { score: number };
export type HallOfFamePeriod = { periodName: string; winners: LeaderboardEntry[]; };
export type ClassLeaderboardEntry = { name: string; totalScore: number; studentCount: number; };

function maskDisplayName(name?: string | null): string {
  const raw = (name || '').trim();
  if (!raw) return 'Ö***';
  return raw
    .split(/\s+/)
    .filter(Boolean)
    .map((word) => {
      const first = Array.from(word)[0] || '';
      return `${first}***`;
    })
    .join(' ');
}

function sanitizeLeaderboardEntry(entry: any, maskNames: boolean): LeaderboardEntry {
  return {
    uid: entry.uid || '',
    displayName: maskNames ? maskDisplayName(entry.displayName) : (entry.displayName || 'Öğrenci'),
    email: '',
    role: 'student',
    class: entry.class || '',
    schoolName: entry.schoolName || '',
    score: entry.score || 0,
    avatar: entry.avatar || undefined,
    equippedFrameUrl: entry.equippedFrameUrl || null,
    equippedBadgeId: entry.equippedBadgeId || null,
  };
}

async function shouldMaskPublicViewer(): Promise<boolean> {
  const viewer = await getVerifiedServerUser();
  return !viewer || viewer.role === 'guest' || viewer.role === 'pending';
}

const serialize = (data: any): any => {
  if (data === null || data === undefined) return null;
  if (typeof data !== 'object') return data;
  if (Array.isArray(data)) return data.map(serialize);
  if (data instanceof Date) return data.toISOString();
  if (typeof data.toDate === 'function') {
    try {
      return data.toDate().toISOString();
    } catch {
      return null;
    }
  }
  if ('_seconds' in data && typeof data._seconds === 'number') {
    return new Date(data._seconds * 1000).toISOString();
  }
  const newObj: Record<string, any> = {};
  for (const key of Object.keys(data)) {
    newObj[key] = serialize(data[key]);
  }
  return newObj;
};

// ==========================================
// 1. LEADERBOARD VERİLERİ (OKUMA)
// ==========================================

export async function getLiveLeaderboard(): Promise<LeaderboardEntry[]> {
    noStore();
    const adminDb = getAdminDb();
    try {
        const maskNames = await shouldMaskPublicViewer();
        const usersQuery = adminDb.collection('users').where('role', '==', 'student');
        const usersSnapshot = await usersQuery.get();
        
        const allStudents = usersSnapshot.docs.map(doc =>
            sanitizeLeaderboardEntry({ ...doc.data(), uid: doc.id, score: doc.data().score || 0 }, maskNames)
        );

        allStudents.sort((a, b) => b.score - a.score);

        return serialize(allStudents);
    } catch (e) { 
        console.error("Leaderboard hatası:", e);
        return []; 
    }
}

export async function getHallOfFameData(): Promise<{ seasons: HallOfFamePeriod[], monthly: HallOfFamePeriod[] }> {
    noStore();
    const adminDb = getAdminDb();
    const maskNames = await shouldMaskPublicViewer();
    
    // Arşivlenmiş Sezonlar
    const seasonsSnap = await adminDb.collection('archivedSeasons').orderBy('createdAt', 'desc').get();
    const seasons = seasonsSnap.docs.map(doc => ({ 
        periodName: doc.data().seasonName, 
        winners: (Array.isArray(doc.data().leaderboard) ? doc.data().leaderboard : []).map((w: any) =>
            sanitizeLeaderboardEntry(w, maskNames)
        )
    } as HallOfFamePeriod));

    // Aylık Hesaplama
    const monthlyWinners: HallOfFamePeriod[] = [];
    const now = new Date();
    const startDate = subMonths(now, 6);
    const months = eachMonthOfInterval({ start: startDate, end: now });

    const usersSnapshot = await adminDb.collection('users').where("role", "==", "student").get();
    const studentsMap = new Map();
    usersSnapshot.forEach(doc => studentsMap.set(doc.id, { uid: doc.id, ...doc.data() }));

    for (const month of months) {
        const monthStart = startOfMonth(month);
        const monthEnd = endOfMonth(month);
        const monthlyEventsQuery = adminDb.collection('scoreEvents')
            .where("timestamp", ">=", Timestamp.fromDate(monthStart))
            .where("timestamp", "<=", Timestamp.fromDate(monthEnd));
        
        try {
            const eventsSnapshot = await monthlyEventsQuery.get();
            const scoresByStudent = new Map<string, number>();
            eventsSnapshot.forEach(eventDoc => {
                const event = eventDoc.data();
                if (event.gameType === 'holiday_reward' || event.gameType?.startsWith('smartboard_')) return;
                const currentScore = scoresByStudent.get(event.userId) || 0;
                scoresByStudent.set(event.userId, currentScore + event.points);
            });

            if (scoresByStudent.size > 0) {
                const leaderboard = Array.from(scoresByStudent.entries())
                    .map(([uid, score]) => ({ student: studentsMap.get(uid), score }))
                    .filter((entry): entry is { student: UserProfile; score: number } => !!entry.student && entry.score > 0)
                    .sort((a, b) => b.score - a.score)
                    .slice(0, 10) 
                    .map(entry => sanitizeLeaderboardEntry({ ...entry.student, score: entry.score }, maskNames));

                if (leaderboard.length > 0) {
                    monthlyWinners.push({ periodName: format(monthStart, 'MMMM yyyy', { locale: tr }), winners: leaderboard });
                }
            }
        } catch (e) { }
    }
    
    return { seasons: serialize(seasons), monthly: serialize(monthlyWinners.reverse()) };
}

// Okul/Sınıf Listeleri
export async function getSchoolLeaderboard(): Promise<ClassLeaderboardEntry[]> {
    noStore();
    const adminDb = getAdminDb();
    try {
        const studentsSnapshot = await adminDb.collection('users').where("role", "==", "student").get();
        const scoresBySchool: Record<string, { totalScore: number, studentCount: number }> = {};
        studentsSnapshot.forEach(doc => {
            const student = doc.data() as UserProfile;
            const schoolName = student.schoolName;
            if (schoolName) {
                if (!scoresBySchool[schoolName]) scoresBySchool[schoolName] = { totalScore: 0, studentCount: 0 };
                scoresBySchool[schoolName].totalScore += (student.score || 0);
                scoresBySchool[schoolName].studentCount += 1;
            }
        });
        const list = Object.entries(scoresBySchool).map(([name, data]) => ({ name, ...data })).sort((a, b) => b.totalScore - a.totalScore);
        return JSON.parse(JSON.stringify(list));
    } catch (e) { return []; }
}
export async function getGradeLeaderboard(): Promise<ClassLeaderboardEntry[]> {
    noStore();
    const adminDb = getAdminDb();
    try {
        const studentsSnapshot = await adminDb.collection('users').where("role", "==", "student").get();
        const scoresByClass: Record<string, { totalScore: number, studentCount: number }> = {};
        studentsSnapshot.forEach(doc => {
            const student = doc.data() as UserProfile;
            const gradeMatch = student.class?.match(/\d+/)?.[0]; 
            if (gradeMatch) {
                if (!scoresByClass[gradeMatch]) scoresByClass[gradeMatch] = { totalScore: 0, studentCount: 0 };
                scoresByClass[gradeMatch].totalScore += (student.score || 0);
                scoresByClass[gradeMatch].studentCount += 1;
            }
        });
        const list = Object.entries(scoresByClass).map(([grade, data]) => ({ name: `${grade}. Sınıflar`, ...data })).sort((a, b) => b.totalScore - a.totalScore);
        return JSON.parse(JSON.stringify(list));
    } catch (e) { return []; }
}
export async function getBranchLeaderboard(): Promise<ClassLeaderboardEntry[]> {
    noStore();
    const adminDb = getAdminDb();
    try {
        const studentsSnapshot = await adminDb.collection('users').where("role", "==", "student").get();
        const scoresByBranch: Record<string, { totalScore: number, studentCount: number }> = {};
        studentsSnapshot.forEach(doc => {
            const student = doc.data() as UserProfile;
            const branchName = student.class;
            if (branchName) {
                if (!scoresByBranch[branchName]) scoresByBranch[branchName] = { totalScore: 0, studentCount: 0 };
                scoresByBranch[branchName].totalScore += (student.score || 0);
                scoresByBranch[branchName].studentCount += 1;
            }
        });
        const list = Object.entries(scoresByBranch).map(([name, data]) => ({ name, ...data })).sort((a, b) => b.totalScore - a.totalScore);
        return JSON.parse(JSON.stringify(list));
    } catch (e) { return []; }
}

// ==========================================
// 2. SEZON YÖNETİMİ
// ==========================================

export async function getLeaderboardSettings() {
    const adminDb = getAdminDb();
    try {
        const docSnap = await adminDb.collection('settings').doc('leaderboard').get();
        const data = docSnap.exists ? docSnap.data() : {};
        return serialize({
            seasonName: data?.seasonName || 'Liderlik Tablosu',
            holidayMode: data?.holidayMode || false,
            holidayMessage: data?.holidayMessage || '',
            rewards: data?.rewards || { first: 500, second: 250, third: 100 },
            seasonStartDate: data?.seasonStartDate || null,
            seasonEndDate: data?.seasonEndDate || null,
            scoreCalculationStartDate: data?.scoreCalculationStartDate || null,
            requireApproval: data?.requireApproval ?? true,
        });
    } catch (error) { return null; }
}

export async function saveLeaderboardSettings(settings: any) {
    const adminDb = getAdminDb();
    try {
        const dataToSave: Record<string, any> = {
            updatedAt: new Date().toISOString()
        };
        if (settings.seasonName !== undefined) dataToSave.seasonName = settings.seasonName;
        if (settings.holidayMessage !== undefined) dataToSave.holidayMessage = settings.holidayMessage;
        if (settings.rewards !== undefined) dataToSave.rewards = settings.rewards;
        if (settings.seasonStartDate !== undefined) dataToSave.seasonStartDate = settings.seasonStartDate || null;
        if (settings.seasonEndDate !== undefined) dataToSave.seasonEndDate = settings.seasonEndDate || null;
        if (settings.scoreCalculationStartDate !== undefined) dataToSave.scoreCalculationStartDate = settings.scoreCalculationStartDate || null;

        await adminDb.collection('settings').doc('leaderboard').set(dataToSave, { merge: true });
        return { success: true };
    } catch (e: any) { return { success: false, error: e.message }; }
}

// 1. SENARYO: SEZONU BİTİR VE TATİLE GEÇ
export async function startHolidayMode(currentSeasonName: string, holidayMessage: string) {
    const adminDb = getAdminDb();
    try {
        const allStudentsSnap = await adminDb.collection('users').where('role', '==', 'student').get();
        const leaderboard = allStudentsSnap.docs
            .map(doc => ({ uid: doc.id, ...doc.data() } as UserProfile))
            .sort((a, b) => (b.score || 0) - (a.score || 0))
            .slice(0, 100);

        await adminDb.collection('archivedSeasons').add({
            seasonName: currentSeasonName || 'Liderlik Tablosu',
            leaderboard,
            createdAt: new Date(),
            type: 'season_final'
        });

        let batch = adminDb.batch();
        let ops = 0;

        for (const doc of allStudentsSnap.docs) {
            batch.update(doc.ref, { score: 0 });
            ops++;
            if (ops >= 450) {
                await batch.commit();
                batch = adminDb.batch();
                ops = 0;
            }
        }
        if (ops > 0) await batch.commit();

        await adminDb.collection('settings').doc('leaderboard').set({
            holidayMode: true,
            holidayMessage: holidayMessage || 'İyi tatiller!',
            seasonName: "TATİL DÖNEMİ",
            updatedAt: new Date().toISOString()
        }, { merge: true });

        return { success: true, message: "Sezon arşivlendi, puanlar sıfırlandı ve tatil modu başladı." };
    } catch (e: any) { return { success: false, error: e.message }; }
}

// 2. SENARYO: TATİLİ BİTİR VE YENİ SEZONA BAŞLA
export async function finishHolidayAndStartSeason(newSeasonName: string, rewards: any) {
    const adminDb = getAdminDb();
    try {
        const allStudentsSnap = await adminDb.collection('users').where('role', '==', 'student').get();
        const leaderboard = allStudentsSnap.docs
            .map(doc => ({ uid: doc.id, ...doc.data() } as UserProfile))
            .sort((a, b) => (b.score || 0) - (a.score || 0))
            .slice(0, 100);
        const top3 = leaderboard.slice(0, 3);

        await adminDb.collection('archivedSeasons').add({
            seasonName: "Tatil Kupası",
            leaderboard,
            createdAt: new Date(),
            type: 'holiday_cup'
        });

        let batch = adminDb.batch();
        let ops = 0;

        for (const doc of allStudentsSnap.docs) {
            let startScore = 0;
            let msg = "";

            if (top3[0] && doc.id === top3[0].uid) { startScore = Number(rewards?.first) || 0; msg = "Tatil 1.si Ödülü"; }
            else if (top3[1] && doc.id === top3[1].uid) { startScore = Number(rewards?.second) || 0; msg = "Tatil 2.si Ödülü"; }
            else if (top3[2] && doc.id === top3[2].uid) { startScore = Number(rewards?.third) || 0; msg = "Tatil 3.sü Ödülü"; }

            batch.update(doc.ref, { score: startScore });
            ops++;

            if (startScore > 0) {
                const ref = adminDb.collection('scoreEvents').doc();
                batch.set(ref, { userId: doc.id, points: startScore, gameType: 'holiday_reward', context: msg, timestamp: FieldValue.serverTimestamp() });
                ops++;
            }

            if (ops >= 450) {
                await batch.commit();
                batch = adminDb.batch();
                ops = 0;
            }
        }
        if (ops > 0) await batch.commit();

        await adminDb.collection('settings').doc('leaderboard').set({
            holidayMode: false,
            seasonName: newSeasonName,
            rewards: rewards || { first: 500, second: 250, third: 100 },
            updatedAt: new Date().toISOString()
        }, { merge: true });

        return { success: true, message: "Yeni sezon başlatıldı." };
    } catch (e: any) { return { success: false, error: e.message }; }
}

// 3. SENARYO: GERİ ALMA (UNDO)
export async function undoLastSeasonAction() {
    const adminDb = getAdminDb();
    try {
        const settingsSnap = await adminDb.collection('settings').doc('leaderboard').get();
        const settings = settingsSnap.data();
        const isHolidayMode = settings?.holidayMode || false;

        const targetType = isHolidayMode ? 'season_final' : 'holiday_cup';
        const undoType = isHolidayMode ? "Sezon Bitirme Geri Alındı" : "Tatil Bitirme Geri Alındı";
        const targetHolidayMode = !isHolidayMode;

        const archivesSnap = await adminDb.collection('archivedSeasons').orderBy('createdAt', 'desc').limit(25).get();
        const archiveDoc = archivesSnap.docs.find(d => d.data().type === targetType);

        if (!archiveDoc) {
            return { success: false, error: "Geri alınacak bir dönem arşivi bulunamadı." };
        }

        const archiveData = archiveDoc.data();
        const leaderboardBackup = archiveData.leaderboard;

        if (!leaderboardBackup || leaderboardBackup.length === 0) {
            return { success: false, error: "Arşiv kaydı boş." };
        }

        const targetSeasonName = isHolidayMode
            ? (archiveData.seasonName || "Liderlik Tablosu")
            : "TATİL DÖNEMİ";

        let batch = adminDb.batch();
        let ops = 0;

        for (const userBackup of leaderboardBackup) {
            if (userBackup.uid) {
                batch.update(adminDb.collection('users').doc(userBackup.uid), { score: userBackup.score || 0 });
                ops++;
                if (ops >= 450) {
                    await batch.commit();
                    batch = adminDb.batch();
                    ops = 0;
                }
            }
        }

        batch.delete(archiveDoc.ref);
        ops++;
        batch.update(adminDb.collection('settings').doc('leaderboard'), {
            holidayMode: targetHolidayMode,
            seasonName: targetSeasonName,
            updatedAt: new Date().toISOString()
        });
        ops++;

        if (ops > 0) await batch.commit();

        return { success: true, message: `${undoType}. Puanlar eski haline döndürüldü.` };
    } catch (e: any) { return { success: false, error: "Geri alma başarısız: " + e.message }; }
}

// ==========================================
// 4. DUYURU YÖNETİMİ
// ==========================================

export async function getAnnouncements(category: string): Promise<{ success: boolean; data?: Announcement[]; error?: string }> {
    const adminDb = getAdminDb();
    try {
        const q = adminDb.collection('announcements').where('category', '==', category).orderBy('createdAt', 'desc');
        const snap = await q.get();
        const data = snap.docs.map(d => ({ id: d.id, ...d.data(), createdAt: (d.data().createdAt as Timestamp).toDate().toISOString() }));
        return { success: true, data: serialize(data) };
    } catch (e) { return { success: false, error: "Duyurular alınamadı." }; }
}

export async function createAnnouncement(data: any): Promise<{ success: boolean; error?: string }> {
    const adminDb = getAdminDb();
    try { await adminDb.collection('announcements').add({ ...data, createdAt: FieldValue.serverTimestamp() }); return { success: true }; } catch (e: any) { return { success: false, error: e.message }; }
}

export async function updateAnnouncement(id: string, data: { title: string; content: string; category: string }): Promise<{ success: boolean; error?: string }> {
    const adminDb = getAdminDb();
    try {
        const docRef = adminDb.collection('announcements').doc(id);
        await docRef.update({ ...data, updatedAt: FieldValue.serverTimestamp() });
        return { success: true };
    } catch (e: any) { return { success: false, error: e.message }; }
}

export async function deleteAnnouncement(id: string): Promise<{ success: boolean; error?: string }> {
    const adminDb = getAdminDb();
    try { await adminDb.collection('announcements').doc(id).delete(); return { success: true }; } catch (e: any) { return { success: false, error: e.message }; }
}

// ==========================================
// 5. PUAN TAMİR SİSTEMİ (Tek Adımlı & Güvenli)
// ==========================================

export async function repairAllStudentScores(customStartDateIso?: string | null) {
    const adminDb = getAdminDb();
    try {
        if (customStartDateIso) {
            await adminDb.collection('settings').doc('leaderboard').set(
                { scoreCalculationStartDate: customStartDateIso, updatedAt: new Date().toISOString() },
                { merge: true }
            );
        }

        const settingsDoc = await adminDb.collection('settings').doc('leaderboard').get();
        const settings = settingsDoc.data();

        let startDate: Date | null = null;
        if (customStartDateIso) {
            startDate = new Date(customStartDateIso);
        } else if (settings?.scoreCalculationStartDate) {
            startDate = new Date(settings.scoreCalculationStartDate);
        } else if (settings?.seasonStartDate) {
            startDate = new Date(settings.seasonStartDate);
        }

        if (!startDate || isNaN(startDate.getTime())) {
            return {
                success: false,
                error: "Lütfen puanların hangi tarihten itibaren hesaplanacağını seçin."
            };
        }

        const eventsSnap = await adminDb
            .collection('scoreEvents')
            .where('timestamp', '>=', Timestamp.fromDate(startDate))
            .select('userId', 'points', 'timestamp')
            .get();
        const scoresMap = new Map<string, number>();
        let skippedCount = 0;

        eventsSnap.forEach(doc => {
            const data = doc.data();
            let eventDate: Date | null = null;
            if (data.timestamp && typeof data.timestamp.toDate === 'function') {
                eventDate = data.timestamp.toDate();
            } else if (data.timestamp instanceof Date) {
                eventDate = data.timestamp;
            } else if (typeof data.timestamp === 'string') {
                eventDate = new Date(data.timestamp);
            }

            if (!eventDate || eventDate.getTime() < startDate!.getTime()) {
                skippedCount++;
                return;
            }

            const uid = data.userId;
            const points = Number(data.points) || 0;
            if (uid && !isNaN(points)) {
                scoresMap.set(uid, (scoresMap.get(uid) || 0) + points);
            }
        });

        const usersSnap = await adminDb.collection('users').where('role', '==', 'student').get();
        let batch = adminDb.batch();
        let ops = 0;
        let updateCount = 0;

        for (const doc of usersSnap.docs) {
            const calculatedScore = scoresMap.get(doc.id) || 0;
            const currentDbScore = doc.data().score || 0;

            if (calculatedScore !== currentDbScore) {
                batch.update(doc.ref, { score: calculatedScore });
                ops++;
                updateCount++;
                if (ops >= 450) {
                    await batch.commit();
                    batch = adminDb.batch();
                    ops = 0;
                }
            }
        }

        if (ops > 0) await batch.commit();

        const dateStr = startDate.toLocaleString('tr-TR', { day: 'numeric', month: 'long', hour: '2-digit', minute: '2-digit' });

        const skippedPart = skippedCount > 0 ? `, ${skippedCount} geçersiz kayıt atlandı` : '';
        return {
            success: true,
            message: `${dateStr} sonrası hesaplandı (${updateCount} öğrenci güncellendi${skippedPart}).`
        };
    } catch (e: any) {
        return { success: false, error: "Hata: " + e.message };
    }
}

export async function saveApprovalSetting(requireApproval: boolean): Promise<{ success: boolean; error?: string }> {
    const adminDb = getAdminDb();
    try {
        await adminDb.collection('settings').doc('leaderboard').set({
            requireApproval: requireApproval
        }, { merge: true });
        return { success: true };
    } catch (e: any) {
        return { success: false, error: `Ayar kaydedilemedi: ${e.message}` };
    }
}
