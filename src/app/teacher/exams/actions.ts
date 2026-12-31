'use server';

import fs from 'fs/promises';
import path from 'path';
import { getAdminDb } from "@/lib/firebase-admin";
import { FieldValue, Timestamp as AdminTimestamp } from "firebase-admin/firestore";
import { requireTeacher, serializeFirestoreData } from "@/lib/server-auth";
import type { Assignment, Question } from "@/lib/types";
import { getAllSkillQuestions, querySkillPool } from "@/lib/deneme-pool";
import {
    getStaticAutoExams,
    removeStaticAutoExam,
    toStaticAutoExamFromAssignment,
    updateStaticAutoExam,
    writeStaticAutoExams,
} from "@/lib/exam-questions-static";
import { recordCurriculumUpdate } from "@/lib/live-curriculum-sync";

const EXAM_QUESTIONS_CACHE_TTL_MS = 60 * 1000;
let mergedQuestionsCache: { data: any[]; expiresAt: number } | null = null;
let mergedQuestionsInFlight: Promise<any[]> | null = null;

async function getMergedQuestionsCached(adminDb: FirebaseFirestore.Firestore): Promise<any[]> {
    const now = Date.now();
    if (mergedQuestionsCache && mergedQuestionsCache.expiresAt > now) {
        return mergedQuestionsCache.data;
    }
    if (mergedQuestionsInFlight) {
        return mergedQuestionsInFlight;
    }

    const loadPromise = (async () => {
        const [questionsSnap, legacyExamQuestionsSnap] = await Promise.all([
            adminDb.collection('questions').get(),
            adminDb.collection('examQuestions').get(),
        ]);

        const mergedQuestionsMap = new Map<string, any>();
        questionsSnap.docs.forEach((d: any) => {
            mergedQuestionsMap.set(d.id, { id: d.id, ...serializeFirestoreData(d.data()) });
        });

        const seenQuestionTexts = new Set<string>();
        for (const question of mergedQuestionsMap.values()) {
            const key = String(question.text || '').trim().toLocaleLowerCase('tr');
            if (key) seenQuestionTexts.add(key);
        }
        legacyExamQuestionsSnap.docs.forEach((d: any) => {
            if (mergedQuestionsMap.has(d.id)) return;
            const data = serializeFirestoreData(d.data());
            const textKey = String(data.text || '').trim().toLocaleLowerCase('tr');
            if (textKey && seenQuestionTexts.has(textKey)) return;
            if (textKey) seenQuestionTexts.add(textKey);
            mergedQuestionsMap.set(d.id, { id: d.id, ...data });
        });

        const result = Array.from(mergedQuestionsMap.values());
        mergedQuestionsCache = {
            data: result,
            expiresAt: Date.now() + EXAM_QUESTIONS_CACHE_TTL_MS,
        };
        return result;
    })();

    mergedQuestionsInFlight = loadPromise;
    try {
        return await loadPromise;
    } finally {
        if (mergedQuestionsInFlight === loadPromise) {
            mergedQuestionsInFlight = null;
        }
    }
}
import { unstable_noStore as noStore } from 'next/cache';

/**
 * Denemeleri Getirir (Öğretmen veya Admin için)
 */
export async function getTeacherExams(_teacherId?: string, _isAdmin: boolean = false): Promise<{ success: boolean; data?: Assignment[]; error?: string }> {
    noStore();
    
    try {
        const caller = await requireTeacher();
        const adminDb = getAdminDb();
        let q: FirebaseFirestore.Query = adminDb.collection("assignments").where("assignmentType", "==", "deneme");
        
        if (caller.role !== 'superadmin') {
            q = q.where("teacherId", "==", caller.uid);
        }

        const querySnapshot = await q.get();
        
        const assignments = querySnapshot.docs.map(doc => {
            const data = serializeFirestoreData(doc.data());
            return { 
                id: doc.id, 
                ...data,
                createdAt: data.createdAt || new Date().toISOString(),
            } as Assignment;
        });

        assignments.sort((a, b) => {
            const dateA = a.createdAt ? new Date(a.createdAt).getTime() : 0;
            const dateB = b.createdAt ? new Date(b.createdAt).getTime() : 0;
            return dateB - dateA;
        });

        return { success: true, data: assignments };
    } catch (error: any) {
        console.error("Error fetching exams:", error);
        return { success: false, error: error?.message || "Denemeler listelenirken teknik bir sorun oluştu." };
    }
}

/**
 * Yeni Deneme Oluştur
 */
export async function createExam(data: Omit<Assignment, 'id' | 'createdAt'>): Promise<{ success: boolean, error?: string }> {
    try {
        const caller = await requireTeacher();
        const adminDb = getAdminDb();
        const dataToSave: any = {
            ...data,
            teacherId: caller.role === 'superadmin' ? (data.teacherId || caller.uid) : caller.uid,
            assignmentType: 'deneme',
            createdAt: FieldValue.serverTimestamp(),
        };

        if (data.startDate) dataToSave.startDate = AdminTimestamp.fromDate(new Date(data.startDate));
        if (data.dueDate) dataToSave.dueDate = AdminTimestamp.fromDate(new Date(data.dueDate));
        
        const docRef = adminDb.collection('assignments').doc();
        await docRef.set(dataToSave);

        if ((data as any)?.isAutoExam === true) {
            try {
                const existing = (await getStaticAutoExams()) || [];
                const next = existing.filter(exam => exam.id !== docRef.id);
                next.push(toStaticAutoExamFromAssignment(docRef.id, {
                    ...dataToSave,
                    createdAt: new Date().toISOString(),
                }));
                await writeStaticAutoExams(next);
            } catch (staticError) {
                console.warn('Static auto exam append skipped:', staticError);
            }
            await recordCurriculumUpdate({ autoExams: true }).catch(() => {});
        }
        return { success: true };
    } catch (error: any) {
        console.error("Error creating exam:", error);
        return { success: false, error: error?.message || 'Deneme sınavı oluşturulurken hata oluştu.' };
    }
}

/**
 * Deneme Güncelle
 */
export async function updateExam(assignmentId: string, data: Partial<Omit<Assignment, 'id' | 'createdAt'>>): Promise<{ success: boolean, error?: string }> {
    if (!assignmentId) return { success: false, error: 'ID eksik.'};
    try {
        const caller = await requireTeacher();
        const adminDb = getAdminDb();
        const examRef = adminDb.collection('assignments').doc(assignmentId);
        const snap = await examRef.get();
        if (!snap.exists) return { success: false, error: 'Deneme bulunamadı.' };
        if (caller.role !== 'superadmin' && snap.data()?.teacherId !== caller.uid) {
            return { success: false, error: 'Bu denemeyi güncelleme yetkiniz yok.' };
        }

        const dataToUpdate: any = { ...data };
        if ('startDate' in data) {
            dataToUpdate.startDate = data.startDate
                ? AdminTimestamp.fromDate(new Date(data.startDate))
                : FieldValue.delete();
        }
        if ('dueDate' in data) {
            dataToUpdate.dueDate = data.dueDate
                ? AdminTimestamp.fromDate(new Date(data.dueDate))
                : FieldValue.delete();
        }
        
        await examRef.update(dataToUpdate);

        if (snap.data()?.isAutoExam === true || (data as any)?.isAutoExam === true) {
            try {
                await updateStaticAutoExam(assignmentId, data);
            } catch (staticError) {
                console.warn('Static auto exam update skipped:', staticError);
            }
            await recordCurriculumUpdate({ autoExams: true }).catch(() => {});
        }
        return { success: true };
    } catch (error: any) {
        console.error("Error updating exam:", error);
        return { success: false, error: error?.message || 'Güncelleme yapılamadı.' };
    }
}

/**
 * Deneme Sil
 */
export async function deleteExam(assignmentId: string): Promise<{ success: boolean; error?: string }> {
    try {
        const caller = await requireTeacher();
        const adminDb = getAdminDb();
        const examRef = adminDb.collection('assignments').doc(assignmentId);
        const snap = await examRef.get();
        if (!snap.exists) return { success: false, error: 'Deneme bulunamadı.' };
        if (caller.role !== 'superadmin' && snap.data()?.teacherId !== caller.uid) {
            return { success: false, error: 'Bu denemeyi silme yetkiniz yok.' };
        }
        const isAutoExam = snap.data()?.isAutoExam === true;
        await examRef.delete();
        if (isAutoExam) {
            try {
                await removeStaticAutoExam(assignmentId);
            } catch (staticError) {
                console.warn('Static auto exam removal skipped:', staticError);
            }
            await recordCurriculumUpdate({ autoExams: true }).catch(() => {});
        }
        return { success: true };
    } catch (error: any) {
        console.error("Error deleting exam:", error);
        return { success: false, error: error?.message || "Silme işlemi başarısız." };
    }
}

async function readManifestSafely(): Promise<any | null> {
    try {
        const manifestPath = path.join(process.cwd(), 'public', 'curriculum', 'manifest.json');
        const raw = await fs.readFile(manifestPath, 'utf-8');
        return JSON.parse(raw);
    } catch {
        return null;
    }
}

function extractGrade(value: unknown): string {
    return String(value ?? '').replace(/[^0-9]/g, '');
}

/**
 * Sınav Oluşturma Ekranı İçin Gerekli Veriler
 *
 * Müfredat ağacı (sınıf → ders → ünite → konu) her zaman manifest.json'dan kurulur;
 * Firestore ders dokümanlarındaki başlık/yayın bilgileri bunun üzerine bindirilir.
 * Böylece ders seçildiğinde ünite ve konu listesi asla boş kalmaz.
 */
export async function getExamCreationData(options?: { includeQuestions?: boolean }): Promise<any> {
    noStore();
    try {
        const caller = await requireTeacher();
        const adminDb = getAdminDb();
        const fetchQuestions = options?.includeQuestions ?? false;

        let studentQuery: FirebaseFirestore.Query = adminDb.collection('users').where("role", "==", "student");
        if (caller.role !== 'superadmin' && caller.schoolName) {
            studentQuery = studentQuery.where("schoolName", "==", caller.schoolName);
        }

        const promises: Promise<any>[] = [
            adminDb.collection('classes').get(),
            adminDb.collection('courses').get(),
            studentQuery.get(),
            readManifestSafely(),
        ];
        if (fetchQuestions) {
            promises.push(getMergedQuestionsCached(adminDb));
        }

        const results = await Promise.all(promises);
        const classesSnap = results[0];
        const coursesSnap = results[1];
        const studentsSnap = results[2];
        const manifest = results[3];
        const cachedExamQuestions: any[] = fetchQuestions ? results[4] : [];

        let classes: any[] = classesSnap.docs.map((doc: any) => ({
            id: doc.id,
            ...serializeFirestoreData(doc.data()),
        }));
        const students = studentsSnap.docs.map((doc: any) => ({
            uid: doc.id,
            ...serializeFirestoreData(doc.data()),
        }));
        const firestoreCourses: any[] = coursesSnap.docs.map((doc: any) => ({
            id: doc.id,
            ...serializeFirestoreData(doc.data()),
        }));

        classes.sort((a: any, b: any) => String(a.name || '').localeCompare(String(b.name || ''), 'tr', { numeric: true }));

        // Firestore'da sınıf kaydı yoksa manifest sınıf gruplarından üret.
        if (classes.length === 0 && manifest?.classGroups) {
            classes = (manifest.classGroups as any[]).map((cg: any) => ({
                id: String(cg.name),
                name: String(cg.name),
                branches: ['A', 'B', 'C', 'D'],
            }));
        }

        // Sınıf adındaki sayı (5, 6, 7, 8) ile Firestore sınıf kimliğini eşleştir.
        const classIdByGrade = new Map<string, string>();
        for (const cls of classes) {
            const grade = extractGrade(cls.name);
            if (grade) classIdByGrade.set(grade, cls.id);
            if (cls.name) classIdByGrade.set(String(cls.name), cls.id);
        }

        const firestoreCourseById = new Map<string, any>(firestoreCourses.map((c: any) => [c.id, c]));
        const courses: any[] = [];
        const usedCourseIds = new Set<string>();

        if (manifest?.classGroups) {
            for (const cg of manifest.classGroups as any[]) {
                const grade = extractGrade(cg.name) || String(cg.name);
                const classId = classIdByGrade.get(String(cg.name)) || classIdByGrade.get(grade) || String(cg.name);
                const classObj = classes.find((c: any) => c.id === classId);
                const className = classObj?.name || `${grade}. Sınıf`;

                for (const c of cg.courses || []) {
                    const fsCourse = firestoreCourseById.get(c.id);
                    usedCourseIds.add(c.id);
                    courses.push({
                        ...(fsCourse || {}),
                        id: c.id,
                        title: fsCourse?.title || c.title,
                        classId,
                        className: fsCourse?.className || className,
                        units: (c.units || []).map((u: any) => ({
                            id: u.id,
                            title: u.title,
                            courseId: c.id,
                            topics: (u.topics || []).map((t: any) => ({
                                id: t.id,
                                title: t.title,
                                unitId: u.id,
                                courseId: c.id,
                                sourceText: t.sourceText || '',
                            })),
                        })),
                    });
                }
            }
        }

        // Manifest'te olmayan yeni Firestore dersleri için alt koleksiyonlardan ağaç kur.
        const extraCourses = firestoreCourses.filter((c: any) => !usedCourseIds.has(c.id));
        if (extraCourses.length > 0) {
            await Promise.all(extraCourses.map(async (course: any) => {
                const unitsSnap = await adminDb.collection('courses').doc(course.id).collection('units').get();
                const units = await Promise.all(unitsSnap.docs.map(async (unitDoc) => {
                    const topicsSnap = await unitDoc.ref.collection('topics').get();
                    return {
                        id: unitDoc.id,
                        ...serializeFirestoreData(unitDoc.data()),
                        courseId: course.id,
                        topics: topicsSnap.docs.map(topicDoc => ({
                            id: topicDoc.id,
                            ...serializeFirestoreData(topicDoc.data()),
                            unitId: unitDoc.id,
                            courseId: course.id,
                        })),
                    };
                }));
                courses.push({ ...course, units });
            }));
        }

        return { 
            classes, 
            students,
            courses,
            examQuestions: cachedExamQuestions
        };
    } catch(e) {
        console.error("Data Fetch Error:", e);
        return { error: 'Veriler yüklenemedi.' };
    }
}

/**
 * Deneme Oluştur ekranındaki beceri temelli soru havuzunu seçilen kapsama göre sayfalı getirir.
 * Tek kaynak: `examQuestions` koleksiyonundaki `isSkillBased: true` sorular.
 */
export async function getExamPoolQuestions(input: {
    classId?: string;
    courseId?: string;
    difficulty?: string;
    skillArea?: string;
    search?: string;
    page?: number;
    pageSize?: number;
}): Promise<{ success: boolean; questions?: Question[]; total?: number; error?: string }> {
    noStore();
    try {
        await requireTeacher();
        const adminDb = getAdminDb();
        const all = await getAllSkillQuestions(adminDb);
        const result = querySkillPool(all, {
            classId: input?.classId,
            courseId: input?.courseId,
            difficulty: input?.difficulty,
            skillArea: input?.skillArea,
            search: input?.search,
            page: input?.page,
            pageSize: input?.pageSize,
        });
        return { success: true, questions: result.questions, total: result.total };
    } catch (error: any) {
        console.error('Error fetching exam pool questions:', error);
        return { success: false, error: error?.message || 'Soru havuzu getirilirken hata oluştu.' };
    }
}
