'use server';

import { getAdminDb } from "@/lib/firebase-admin";
import { FieldValue } from "firebase-admin/firestore";
import { commitBatchInChunks, requireTeacher, serializeFirestoreData } from "@/lib/server-auth";
import type { UserProfile } from "@/lib/types";
import { unstable_noStore as noStore } from 'next/cache';
import { deduplicateStudents } from "@/lib/utils";
import { KURAN_BOOK_PAGES, type KuranBookPage } from "@/lib/kuran-ders-kitabi-data";

export interface AyahScoreRecord {
    ayahNumber: number;
    ayahText?: string;
    score: number; // 0-100 (bu ayetin rubrik puani)
    criteriaScores: Record<string, number>; // 10 kriter puani (0-10)
    notes?: string;
}

export interface BookReadingRecord {
    readingId: string;
    grade: number;
    pageNumber: number;
    status: 'completed' | 'in_progress' | 'needs_practice';
    score: number; // 0-100 (Genel Sayfa / Ayetlerin Ortalamasi)
    criteriaScores: Record<string, number>;
    ayahScores?: Record<number, AyahScoreRecord>;
    evaluationMode?: 'ayah' | 'page';
    evaluatedAyahCount?: number;
    totalAyahCount?: number;
    teacherNotes?: string;
    completedAt: string;
}

export interface QuranStudentProgress {
    id: string; // studentUid
    studentUid: string;
    studentName: string;
    studentNumber?: string;
    classId: string;
    className: string;
    branch: string;
    currentStageId: string; // e.g., 'harfler', 'ustun1', 'cezm', 'cuz'
    cuzPage?: number;       // e.g. 1 - 30 (or Quran page 1 - 604)
    cuzNumber?: number;     // e.g. 1 - 30
    stages: {
        [stageId: string]: {
            status: 'completed' | 'in_progress' | 'not_started';
            completedAt?: string;
            score?: number; // 0-100
            notes?: string;
            passedCount?: number; // E.g., 25/28 letters
            totalCount?: number;
            itemStatuses?: Record<string | number, '+' | 'o' | '-'>;
        };
    };
    bookReadings?: {
        [readingId: string]: BookReadingRecord;
    };
    lastAssessedAt?: string;
    teacherNotes?: string;
}

const serialize = (data: any): any => {
    if (data === null || data === undefined) return null;
    if (Array.isArray(data)) return data.map(serialize);
    if (data && typeof data === 'object' && typeof data.toDate === 'function') {
        return data.toDate().toISOString();
    }
    if (data && typeof data === 'object' && '_seconds' in data && '_nanoseconds' in data) {
        return new Date(data._seconds * 1000).toISOString();
    }
    if (data instanceof Date) return data.toISOString();
    if (typeof data === 'object') {
        const newObj: { [key: string]: any } = {};
        for (const key in data) {
            if (Object.prototype.hasOwnProperty.call(data, key)) {
                newObj[key] = serialize(data[key]);
            }
        }
        return newObj;
    }
    return data;
};

/**
 * Belirli bir sınıf ve şube için kayıtlı öğrencileri ve Kur'an takip verilerini getirir.
 */
export async function getQuranTrackerData(classId: string, branch: string, _teacherId?: string): Promise<{
    success: boolean;
    students?: UserProfile[];
    progress?: { [studentUid: string]: QuranStudentProgress };
    className?: string;
    error?: string;
}> {
    noStore();
    if (!classId || !branch) {
        return { success: false, error: 'Sınıf ve şube seçilmelidir.' };
    }

    try {
        const caller = await requireTeacher();
        const adminDb = getAdminDb();

        const classDoc = await adminDb.collection("classes").doc(classId).get();
        if (!classDoc.exists) {
            return { success: false, error: "Seçilen sınıf bulunamadı." };
        }
        const className = classDoc.data()!.name as string;

        let studentsQuery: FirebaseFirestore.Query;
        if (branch === 'all') {
            studentsQuery = adminDb
                .collection('users')
                .where('class', '>=', className)
                .where('class', '<', className + '\uf8ff');
        } else {
            const fullClassName = `${className} - ${branch}`;
            const poolClassName = `${fullClassName} (Havuz)`;
            studentsQuery = adminDb
                .collection('users')
                .where('class', 'in', [fullClassName, poolClassName]);
        }

        const studentsSnap = await studentsQuery.get();
        let rawStudents = studentsSnap.docs
            .map(d => ({ uid: d.id, ...serializeFirestoreData(d.data()) }) as UserProfile)
            .filter(s => s.role === 'guest');

        if (caller.role !== 'superadmin') {
            if (caller.schoolName) {
                const normalizedTeacherSchool = caller.schoolName.trim().toLocaleLowerCase('tr');
                rawStudents = rawStudents.filter(s =>
                    s.schoolName && s.schoolName.trim().toLocaleLowerCase('tr') === normalizedTeacherSchool
                );
            } else {
                rawStudents = rawStudents.filter(s => s.teacherId === caller.uid);
            }
        }

        const students = deduplicateStudents(rawStudents);
        students.sort((a, b) => (a.displayName || '').localeCompare(b.displayName || '', 'tr', { sensitivity: 'base' }));

        const studentIds = students.map(s => s.uid);
        const progressMap: { [studentUid: string]: QuranStudentProgress } = {};

        for (let i = 0; i < studentIds.length; i += 30) {
            const chunk = studentIds.slice(i, i + 30);
            const snap = await adminDb.collection('quran_progress').where('studentUid', 'in', chunk).get();
            snap.forEach(d => {
                const data = serializeFirestoreData(d.data()) as QuranStudentProgress;
                progressMap[data.studentUid] = { ...data, id: d.id };
            });
        }

        return {
            success: true,
            students,
            progress: progressMap,
            className
        };

    } catch (error: any) {
        console.error("Error fetching quran tracker data:", error);
        return { success: false, error: error.message || 'Veriler alınamadı.' };
    }
}

/**
 * Firestore'a veri yazılırken `undefined` değerli alanları temizler.
 * Firestore `undefined` alanları kabul etmez ve FirebaseError (invalid-argument) fırlatır.
 */
function cleanUndefined<T>(obj: T): T {
    if (obj === null || obj === undefined) return null as any;
    if (Array.isArray(obj)) {
        return obj.map(item => cleanUndefined(item)) as any;
    }
    if (typeof obj === 'object' && !(obj instanceof Date)) {
        const result: any = {};
        for (const [key, value] of Object.entries(obj)) {
            if (value !== undefined) {
                result[key] = typeof value === 'object' && value !== null && !(value instanceof Date)
                    ? cleanUndefined(value)
                    : value;
            }
        }
        return result;
    }
    return obj;
}

/**
 * Tek bir öğrencinin Kur'an/Elifba ilerlemesini kaydeder veya günceller.
 */
export async function saveStudentQuranProgress(data: {
    studentUid: string;
    studentName: string;
    studentNumber?: string;
    classId: string;
    className: string;
    branch: string;
    stageId: string;
    status: 'completed' | 'in_progress' | 'not_started';
    cuzPage?: number;
    score?: number;
    notes?: string;
    passedCount?: number;
    totalCount?: number;
    itemStatuses?: Record<string | number, '+' | 'o' | '-'>;
    teacherNotes?: string;
}): Promise<{ success: boolean; error?: string }> {
    if (!data.studentUid) {
        return { success: false, error: 'Öğrenci kimliği eksik.' };
    }

    try {
        await requireTeacher();
        const adminDb = getAdminDb();
        const docRef = adminDb.collection('quran_progress').doc(data.studentUid);
        const existingSnap = await docRef.get();
        const existingData = existingSnap.exists ? (existingSnap.data() as QuranStudentProgress) : null;

        const currentStages: Record<string, any> = { ...(existingData?.stages || {}) };
        const prevStage = currentStages[data.stageId] || {};

        const stageUpdate: Record<string, any> = {
            status: data.status,
            notes: data.notes ?? prevStage.notes ?? ''
        };

        if (data.status === 'completed') {
            stageUpdate.completedAt = prevStage.completedAt || new Date().toISOString();
            stageUpdate.score = data.score !== undefined ? data.score : (prevStage.score ?? 100);
        } else {
            if (prevStage.completedAt) stageUpdate.completedAt = prevStage.completedAt;
            if (data.score !== undefined) {
                stageUpdate.score = data.score;
            } else if (prevStage.score !== undefined) {
                stageUpdate.score = prevStage.score;
            }
        }

        if (data.passedCount !== undefined) {
            stageUpdate.passedCount = data.passedCount;
        } else if (prevStage.passedCount !== undefined) {
            stageUpdate.passedCount = prevStage.passedCount;
        }

        if (data.totalCount !== undefined) {
            stageUpdate.totalCount = data.totalCount;
        } else if (prevStage.totalCount !== undefined) {
            stageUpdate.totalCount = prevStage.totalCount;
        }

        if (data.itemStatuses !== undefined) {
            stageUpdate.itemStatuses = data.itemStatuses;
        } else if (prevStage.itemStatuses !== undefined) {
            stageUpdate.itemStatuses = prevStage.itemStatuses;
        }

        currentStages[data.stageId] = stageUpdate;

        const payload: Record<string, any> = {
            studentUid: data.studentUid,
            studentName: data.studentName || existingData?.studentName || 'İsimsiz Öğrenci',
            studentNumber: data.studentNumber ?? existingData?.studentNumber ?? '',
            classId: data.classId || existingData?.classId || '',
            className: data.className || existingData?.className || '',
            branch: data.branch || existingData?.branch || '',
            currentStageId: data.stageId,
            stages: currentStages,
            lastAssessedAt: new Date().toISOString()
        };

        if (data.cuzPage !== undefined) {
            payload.cuzPage = data.cuzPage;
        } else if (existingData?.cuzPage !== undefined) {
            payload.cuzPage = existingData.cuzPage;
        }

        if (data.teacherNotes !== undefined) {
            payload.teacherNotes = data.teacherNotes;
        } else if (existingData?.teacherNotes !== undefined) {
            payload.teacherNotes = existingData.teacherNotes;
        }

        const sanitizedPayload = cleanUndefined(payload);

        await docRef.set({ ...sanitizedPayload, updatedAt: FieldValue.serverTimestamp() }, { merge: true });

        // Sıfırlanan adımda eski tamamlama tarihi/puanı/ilerlemesi kalmasın (set merge iç içe haritayı korur)
        if (data.status === 'not_started') {
            await docRef.update({
                [`stages.${data.stageId}.completedAt`]: FieldValue.delete(),
                [`stages.${data.stageId}.score`]: FieldValue.delete(),
                [`stages.${data.stageId}.passedCount`]: FieldValue.delete(),
                [`stages.${data.stageId}.totalCount`]: FieldValue.delete(),
                [`stages.${data.stageId}.itemStatuses`]: FieldValue.delete()
            });
        }

        return { success: true };
    } catch (error: any) {
        console.error("Error saving student quran progress:", error);
        return { success: false, error: error.message || 'Kayıt sırasında hata oluştu.' };
    }
}

/**
 * Toplu olarak seçilen öğrencilerin belirli bir aşamasını günceller.
 */
export async function batchUpdateQuranStage(
    students: { uid: string; name: string }[],
    stageId: string,
    status: 'completed' | 'in_progress' | 'not_started',
    classInfo: { classId: string; className: string; branch: string }
): Promise<{ success: boolean; error?: string }> {
    if (!students.length) {
        return { success: false, error: 'Öğrenci seçilmedi.' };
    }

    try {
        await requireTeacher();
        const adminDb = getAdminDb();
        const now = new Date().toISOString();

        const existingMap = new Map<string, QuranStudentProgress>();
        for (let i = 0; i < students.length; i += 100) {
            const chunk = students.slice(i, i + 100);
            const snaps = await adminDb.getAll(...chunk.map(s => adminDb.collection('quran_progress').doc(s.uid)));
            snaps.forEach(s => {
                if (s.exists) existingMap.set(s.id, s.data() as QuranStudentProgress);
            });
        }

        await commitBatchInChunks(adminDb, students, (batch, s) => {
            const docRef = adminDb.collection('quran_progress').doc(s.uid);
            const prev = existingMap.get(s.uid) || null;
            const stages: Record<string, any> = { ...(prev?.stages || {}) };
            const prevStage = stages[stageId] || {};

            const stageUpdate: Record<string, any> = {
                status,
                notes: prevStage.notes || ''
            };

            if (status === 'completed') {
                stageUpdate.completedAt = prevStage.completedAt || now;
                stageUpdate.score = 100;
            } else {
                if (prevStage.completedAt) stageUpdate.completedAt = prevStage.completedAt;
                if (prevStage.score !== undefined) stageUpdate.score = prevStage.score;
            }

            if (prevStage.passedCount !== undefined) stageUpdate.passedCount = prevStage.passedCount;
            if (prevStage.totalCount !== undefined) stageUpdate.totalCount = prevStage.totalCount;
            if (prevStage.itemStatuses) stageUpdate.itemStatuses = prevStage.itemStatuses;

            stages[stageId] = stageUpdate;

            const docData = cleanUndefined({
                studentUid: s.uid,
                studentName: s.name,
                classId: classInfo.classId,
                className: classInfo.className,
                branch: classInfo.branch,
                currentStageId: stageId,
                stages,
                lastAssessedAt: now,
                updatedAt: FieldValue.serverTimestamp()
            });

            batch.set(docRef, docData, { merge: true });
        });

        return { success: true };
    } catch (error: any) {
        console.error("Batch update error:", error);
        return { success: false, error: error.message || 'Toplu güncelleme başarısız.' };
    }
}

/**
 * Öğrencinin MEB Kur'an Ders Kitabı Okuma Sayfası Değerlendirmesini Kaydeder.
 * Elifba aşamalarını bozmaz, quran_progress altındaki bookReadings haritasına yazar.
 */
export async function saveStudentBookReadingProgress(data: {
    studentUid: string;
    studentName: string;
    studentNumber?: string;
    classId: string;
    className: string;
    branch: string;
    readingId: string;
    grade: number;
    pageNumber: number;
    status: 'completed' | 'in_progress' | 'needs_practice';
    score: number;
    criteriaScores: Record<string, number>;
    ayahScores?: Record<number, AyahScoreRecord>;
    evaluationMode?: 'ayah' | 'page';
    evaluatedAyahCount?: number;
    totalAyahCount?: number;
    teacherNotes?: string;
}): Promise<{ success: boolean; error?: string }> {
    if (!data.studentUid || !data.readingId) {
        return { success: false, error: 'Öğrenci veya okuma sayfası kimliği eksik.' };
    }

    try {
        await requireTeacher();
        const adminDb = getAdminDb();
        const docRef = adminDb.collection('quran_progress').doc(data.studentUid);
        const existingSnap = await docRef.get();
        const existingData = existingSnap.exists ? (existingSnap.data() as QuranStudentProgress) : null;

        const currentBookReadings: Record<string, BookReadingRecord> = { ...(existingData?.bookReadings || {}) };
        
        const now = new Date().toISOString();
        currentBookReadings[data.readingId] = {
            readingId: data.readingId,
            grade: data.grade,
            pageNumber: data.pageNumber,
            status: data.status,
            score: data.score,
            criteriaScores: data.criteriaScores,
            ayahScores: data.ayahScores,
            evaluationMode: data.evaluationMode || 'ayah',
            evaluatedAyahCount: data.evaluatedAyahCount,
            totalAyahCount: data.totalAyahCount,
            teacherNotes: data.teacherNotes || '',
            completedAt: now
        };

        const payload: Record<string, any> = {
            studentUid: data.studentUid,
            studentName: data.studentName || existingData?.studentName || 'İsimsiz Öğrenci',
            studentNumber: data.studentNumber ?? existingData?.studentNumber ?? '',
            classId: data.classId || existingData?.classId || '',
            className: data.className || existingData?.className || '',
            branch: data.branch || existingData?.branch || '',
            bookReadings: currentBookReadings,
            lastAssessedAt: now,
            updatedAt: FieldValue.serverTimestamp()
        };

        await docRef.set(cleanUndefined(payload), { merge: true });
        return { success: true };
    } catch (error: any) {
        console.error("Book reading progress save error:", error);
        return { success: false, error: error.message || 'Okuma değerlendirmesi kaydedilemedi.' };
    }
}

/**
 * Özel / MEB Ders Kitabı Okuma Sayfalarını Firestore'dan getirir.
 */
export async function getCustomQuranBookPages(): Promise<KuranBookPage[]> {
    noStore();
    try {
        await requireTeacher();
        const adminDb = getAdminDb();
        const snap = await adminDb.collection('system_settings').doc('kuran_book_pages').get();
        if (snap.exists) {
            const data = snap.data();
            if (data?.pages && Array.isArray(data.pages) && data.pages.length > 0) {
                return serializeFirestoreData(data.pages) as KuranBookPage[];
            }
        }
        return KURAN_BOOK_PAGES;
    } catch (err) {
        console.error("getCustomQuranBookPages error:", err);
        return KURAN_BOOK_PAGES;
    }
}

/**
 * Sayfaların tamamını Firestore'a toplu kaydeder.
 */
export async function saveCustomQuranBookPages(pages: KuranBookPage[]): Promise<{ success: boolean; pages?: KuranBookPage[]; error?: string }> {
    try {
        await requireTeacher();
        const adminDb = getAdminDb();
        const docRef = adminDb.collection('system_settings').doc('kuran_book_pages');
        const sanitized = cleanUndefined(pages);
        await docRef.set({
            pages: sanitized,
            updatedAt: FieldValue.serverTimestamp()
        }, { merge: true });

        return { success: true, pages: sanitized };
    } catch (err: any) {
        console.error("saveCustomQuranBookPages error:", err);
        return { success: false, error: err.message || 'Sayfalar kaydedilemedi.' };
    }
}

/**
 * Yeni bir ders kitabı sayfası ekler veya mevcut sayfayı günceller.
 */
export async function saveCustomQuranBookPage(page: KuranBookPage): Promise<{ success: boolean; pages?: KuranBookPage[]; error?: string }> {
    try {
        await requireTeacher();
        const currentPages = await getCustomQuranBookPages();
        const existingIndex = currentPages.findIndex(p => p.id === page.id);

        let updated: KuranBookPage[];
        if (existingIndex >= 0) {
            updated = [...currentPages];
            updated[existingIndex] = { ...updated[existingIndex], ...page };
        } else {
            updated = [...currentPages, page];
        }

        return await saveCustomQuranBookPages(updated);
    } catch (err: any) {
        console.error("saveCustomQuranBookPage error:", err);
        return { success: false, error: err.message || 'Sayfa kaydedilemedi.' };
    }
}

/**
 * Bir ders kitabı sayfasını siler.
 */
export async function deleteCustomQuranBookPage(pageId: string): Promise<{ success: boolean; pages?: KuranBookPage[]; error?: string }> {
    try {
        await requireTeacher();
        const currentPages = await getCustomQuranBookPages();
        const filtered = currentPages.filter(p => p.id !== pageId);
        return await saveCustomQuranBookPages(filtered);
    } catch (err: any) {
        console.error("deleteCustomQuranBookPage error:", err);
        return { success: false, error: err.message || 'Sayfa silinemedi.' };
    }
}

/**
 * Sayfaları varsayılan KURAN_BOOK_PAGES listesine sıfırlar.
 */
export async function resetCustomQuranBookPages(): Promise<{ success: boolean; pages: KuranBookPage[]; error?: string }> {
    try {
        await requireTeacher();
        const adminDb = getAdminDb();
        await adminDb.collection('system_settings').doc('kuran_book_pages').set({
            pages: cleanUndefined(KURAN_BOOK_PAGES),
            updatedAt: FieldValue.serverTimestamp()
        });
        return { success: true, pages: KURAN_BOOK_PAGES };
    } catch (err: any) {
        console.error("resetCustomQuranBookPages error:", err);
        return { success: false, pages: KURAN_BOOK_PAGES, error: err.message };
    }
}

/**
 * Belirli bir sınıf ve şube için KAYITLI (role === 'student') öğrencileri ve
 * Büyük Elifba Macerası (Diyanet 30 Adım) ilerlemelerini getirir.
 */
export async function getRegisteredStudentsAdventureData(
    classId: string,
    branch: string,
    _teacherId?: string
): Promise<{
    success: boolean;
    students?: UserProfile[];
    className?: string;
    error?: string;
}> {
    noStore();
    if (!classId || !branch) {
        return { success: false, error: 'Sınıf ve şube seçilmelidir.' };
    }

    try {
        const caller = await requireTeacher();
        const adminDb = getAdminDb();

        const classDoc = await adminDb.collection('classes').doc(classId).get();
        if (!classDoc.exists) {
            return { success: false, error: 'Seçilen sınıf bulunamadı.' };
        }
        const className = classDoc.data()!.name as string;

        let studentsQuery: FirebaseFirestore.Query;
        if (branch === 'all') {
            studentsQuery = adminDb
                .collection('users')
                .where('class', '>=', className)
                .where('class', '<', className + '\uf8ff');
        } else {
            const fullClassName = `${className} - ${branch}`;
            const poolClassName = `${fullClassName} (Havuz)`;
            studentsQuery = adminDb
                .collection('users')
                .where('class', 'in', [fullClassName, poolClassName]);
        }

        const studentsSnap = await studentsQuery.get();
        let rawStudents = studentsSnap.docs
            .map(d => ({ uid: d.id, ...serializeFirestoreData(d.data()) }) as UserProfile)
            .filter(s => s.role === 'student');

        if (caller.role !== 'superadmin') {
            if (caller.schoolName) {
                const targetSchool = caller.schoolName.trim().toLocaleLowerCase('tr');
                rawStudents = rawStudents.filter(
                    s => s.schoolName && s.schoolName.trim().toLocaleLowerCase('tr') === targetSchool
                );
            } else {
                rawStudents = rawStudents.filter(s => s.teacherId === caller.uid);
            }
        }

        const students = deduplicateStudents(rawStudents);
        students.sort((a, b) =>
            (a.displayName || '').localeCompare(b.displayName || '', 'tr', { sensitivity: 'base' })
        );

        return {
            success: true,
            students,
            className
        };
    } catch (error: any) {
        console.error('Error fetching registered students adventure data:', error);
        return { success: false, error: error.message || 'Kayıtlı öğrenci verileri alınamadı.' };
    }
}

/**
 * Kayıtlı öğrencinin Elifba Macerası'nda tamamladığı Diyanet adımlarını
 * eşleşen sanal öğrencinin (quran_progress) kaydına işler.
 */
export async function syncAdventureStagesToGuestProgress(data: {
    guestStudent: { uid: string; displayName: string; studentNumber?: string };
    completedCurriculumIds: string[];
    activeStageId: string;
    classInfo: { classId: string; className: string; branch: string };
}): Promise<{ success: boolean; error?: string }> {
    if (!data.guestStudent?.uid) {
        return { success: false, error: 'Sanal öğrenci kimliği eksik.' };
    }

    try {
        await requireTeacher();
        const adminDb = getAdminDb();
        const docRef = adminDb.collection('quran_progress').doc(data.guestStudent.uid);
        const snap = await docRef.get();
        const existingData = snap.exists ? (snap.data() as QuranStudentProgress) : null;
        const stages: Record<string, any> = { ...(existingData?.stages || {}) };
        const now = new Date().toISOString();

        for (const stageId of data.completedCurriculumIds) {
            if (stageId === 'cuz') continue;
            const prevStage = stages[stageId] || {};
            stages[stageId] = {
                ...prevStage,
                status: 'completed',
                completedAt: prevStage.completedAt || now,
                score: prevStage.score ?? 100,
                notes: prevStage.notes || 'Elifba Macerası eşitlemesinden aktarıldı.'
            };
        }

        const payload = cleanUndefined({
            studentUid: data.guestStudent.uid,
            studentName: data.guestStudent.displayName || existingData?.studentName || 'Öğrenci',
            studentNumber: data.guestStudent.studentNumber ?? existingData?.studentNumber ?? '',
            classId: data.classInfo.classId || existingData?.classId || '',
            className: data.classInfo.className || existingData?.className || '',
            branch: data.classInfo.branch || existingData?.branch || '',
            currentStageId: data.activeStageId || existingData?.currentStageId || 'cuz1',
            stages,
            cuzPage: existingData?.cuzPage,
            teacherNotes: existingData?.teacherNotes,
            lastAssessedAt: now,
            updatedAt: FieldValue.serverTimestamp()
        });

        await docRef.set(payload, { merge: true });
        return { success: true };
    } catch (error: any) {
        console.error('syncAdventureStagesToGuestProgress error:', error);
        return { success: false, error: error.message || 'Sanal öğrenci kaydı güncellenemedi.' };
    }
}


