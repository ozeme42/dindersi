

'use server';

import { getAdminDb } from "@/lib/firebase-admin";
import { FieldValue, Timestamp as AdminTimestamp } from "firebase-admin/firestore";
import { requireTeacher, serializeFirestoreData } from "@/lib/server-auth";
import type { Assignment } from "@/lib/types";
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
        
        await adminDb.collection('assignments').add(dataToSave);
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
        if (data.startDate) dataToUpdate.startDate = AdminTimestamp.fromDate(new Date(data.startDate));
        if (data.dueDate) dataToUpdate.dueDate = AdminTimestamp.fromDate(new Date(data.dueDate));
        
        await examRef.update(dataToUpdate);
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
        await examRef.delete();
        return { success: true };
    } catch (error: any) {
        console.error("Error deleting exam:", error);
        return { success: false, error: error?.message || "Silme işlemi başarısız." };
    }
}

/**
 * Sınav Oluşturma Ekranı İçin Gerekli Veriler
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
            studentQuery.get()
        ];
        if (fetchQuestions) {
            promises.push(adminDb.collection('questions').get());
            promises.push(adminDb.collection('examQuestions').get());
        }
        
        const results = await Promise.all(promises);
        const classesSnap = results[0];
        const coursesSnap = results[1];
        const studentsSnap = results[2];
        const questionsSnap = fetchQuestions ? results[3] : null;
        const legacyExamQuestionsSnap = fetchQuestions ? results[4] : null;
        
        let classes = classesSnap.docs.map((doc: any) => ({ id: doc.id, ...serializeFirestoreData(doc.data()) } as any));
        const students = studentsSnap.docs.map((doc: any) => ({ uid: doc.id, ...serializeFirestoreData(doc.data()) } as any));
        let courses = coursesSnap.docs.map((doc: any) => ({ id: doc.id, ...serializeFirestoreData(doc.data()) } as any));

        classes.sort((a: any, b: any) => String(a.name || '').localeCompare(String(b.name || ''), 'tr', { numeric: true }));

        if (classes.length === 0 || courses.length === 0) {
            try {
                const fs = await import('fs/promises');
                const path = await import('path');
                const mPath = path.join(process.cwd(), 'public', 'curriculum', 'manifest.json');
                const manifestContent = await fs.readFile(mPath, 'utf-8');
                const manifest = JSON.parse(manifestContent);
                
                if (classes.length === 0) {
                    classes = (manifest.classGroups || []).map((cg: any) => ({
                        id: cg.name,
                        name: `${cg.name}. Sınıf`,
                        branches: ['A', 'B', 'C', 'D']
                    }));
                }

                if (courses.length === 0) {
                    courses = [];
                    for (const cg of manifest.classGroups || []) {
                        for (const c of cg.courses || []) {
                            courses.push({
                                id: c.id,
                                title: `${c.title} (${cg.name}. Sınıf)`,
                                classId: cg.name,
                                units: c.units || []
                            });
                        }
                    }
                }
            } catch {}
        }

        const mergedQuestionsMap = new Map<string, any>();
        if (questionsSnap) {
            questionsSnap.docs.forEach((d: any) => mergedQuestionsMap.set(d.id, { id: d.id, ...serializeFirestoreData(d.data()) }));
        }
        if (legacyExamQuestionsSnap) {
            legacyExamQuestionsSnap.docs.forEach((d: any) => {
                if (!mergedQuestionsMap.has(d.id)) {
                    mergedQuestionsMap.set(d.id, { id: d.id, ...serializeFirestoreData(d.data()) });
                }
            });
        }
        
        return { 
            classes, 
            students,
            courses,
            examQuestions: Array.from(mergedQuestionsMap.values())
        };
    } catch(e) {
        console.error("Data Fetch Error:", e);
        return { error: 'Veriler yüklenemedi.' };
    }
}
