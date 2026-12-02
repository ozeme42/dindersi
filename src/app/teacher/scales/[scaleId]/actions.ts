'use server';

import { getAdminDb } from "@/lib/firebase-admin";
import { FieldValue } from "firebase-admin/firestore";
import { commitBatchInChunks, requireTeacher, serializeFirestoreData } from "@/lib/server-auth";
import type { EvaluationScale, UserProfile, ScaleEntry, Course, Unit, Topic, EvaluationScaleColumn } from "@/lib/types";
import { unstable_noStore as noStore } from 'next/cache';

export type ScaleDetails = {
    scale: EvaluationScale;
    students: UserProfile[];
    entries: { [studentId: string]: ScaleEntry };
    course: Course;
}

export type UnitScaleDetails = {
    unit: Unit;
    course: Course;
    students: UserProfile[];
    entries: { [studentId: string]: ScaleEntry };
}

/**
 * Ünite bazlı ölçek detaylarını getirir.
 * SADECE 'guest' (sanal) öğrencileri getirir.
 */
export async function getUnitScaleDetails(
    courseId: string, 
    unitId: string, 
    branchName: string | null,
    teacherSchoolName: string | null
): Promise<{ success: boolean; data?: UnitScaleDetails; error?: string }> {
    noStore();
    if (!courseId || !unitId) return { success: false, error: 'Ders veya Ünite ID\'si bulunamadı.' };

    try {
        const caller = await requireTeacher();
        const adminDb = getAdminDb();

        const courseRef = adminDb.collection('courses').doc(courseId);
        const unitRef = courseRef.collection('units').doc(unitId);
        const [courseSnap, unitSnap] = await Promise.all([courseRef.get(), unitRef.get()]);

        if (!courseSnap.exists || !unitSnap.exists) {
             return { success: false, error: 'Ders veya ünite bulunamadı.' };
        }
        
        const courseData = { id: courseSnap.id, ...serializeFirestoreData(courseSnap.data()) } as Course;
        const unitData = { id: unitSnap.id, ...serializeFirestoreData(unitSnap.data()) } as Unit;

        const topicsSnapshot = await unitRef.collection('topics').get();
        unitData.topics = topicsSnapshot.docs.map(doc => ({ id: doc.id, ...serializeFirestoreData(doc.data()) }) as Topic)
            .sort((a, b) => a.title.localeCompare(b.title, 'tr', { numeric: true }));
        
        let studentsQuery: FirebaseFirestore.Query = adminDb.collection('users').where('role', '==', 'guest');
        const effectiveSchool = caller.role === 'superadmin' ? teacherSchoolName : (caller.schoolName || teacherSchoolName);
        if (effectiveSchool) {
            studentsQuery = studentsQuery.where('schoolName', '==', effectiveSchool);
        } else if (caller.role !== 'superadmin') {
            studentsQuery = studentsQuery.where('teacherId', '==', caller.uid);
        }

        const studentsSnapshot = await studentsQuery.get();
        let students = studentsSnapshot.docs.map(doc => ({ uid: doc.id, ...serializeFirestoreData(doc.data()) } as UserProfile));

        if (courseData.classId) {
            const classSnap = await adminDb.collection('classes').doc(courseData.classId).get();
            if (classSnap.exists) {
                const className = classSnap.data()!.name;
                if (branchName && branchName !== 'all') {
                    const fullClassName = `${className} - ${branchName}`;
                    const poolClassName = `${fullClassName} (Havuz)`;
                    students = students.filter(s => s.class === fullClassName || s.class === poolClassName);
                } else {
                    students = students.filter(s => s.class?.startsWith(className));
                }
            }
        }
        
        const entriesSnapshot = await adminDb.collection('evaluationScales').doc(unitId).collection('entries').get();
        const entries: { [studentId: string]: ScaleEntry } = {};
        entriesSnapshot.forEach(docSnap => {
            entries[docSnap.id] = serializeFirestoreData(docSnap.data()) as ScaleEntry;
        });

        const finalData = { 
            course: courseData,
            unit: unitData,
            students: students,
            entries: entries,
        };

        return { success: true, data: finalData };

    } catch (error) {
        console.error("Error fetching unit scale details:", error);
        return { success: false, error: 'Ölçek detayları alınırken bir hata oluştu.' };
    }
}

/**
 * Manuel ölçek detaylarını getirir.
 * SADECE 'guest' (sanal) öğrencileri getirir.
 */
export async function getScaleDetails(scaleId: string): Promise<{ success: boolean; data?: ScaleDetails; error?: string }> {
    noStore();
    if (!scaleId) return { success: false, error: 'Ölçek ID\'si bulunamadı.' };

    try {
        const caller = await requireTeacher();
        const adminDb = getAdminDb();

        const scaleRef = adminDb.collection('evaluationScales').doc(scaleId);
        const scaleSnap = await scaleRef.get();

        if (!scaleSnap.exists) {
            return { success: false, error: 'Ölçek bulunamadı.' };
        }

        const scale = { id: scaleSnap.id, ...serializeFirestoreData(scaleSnap.data()) } as EvaluationScale;
        if (caller.role !== 'superadmin' && scale.teacherId && scale.teacherId !== caller.uid) {
            return { success: false, error: 'Bu ölçeği görüntüleme yetkiniz yok.' };
        }
        
        if (!scale.courseId) return { success: false, error: 'Ölçeğe bağlı ders bilgisi eksik.' };
        const courseSnap = await adminDb.collection('courses').doc(scale.courseId).get();
        if (!courseSnap.exists) return { success: false, error: 'Ölçeğe bağlı ders bulunamadı.' };
        const course = { id: courseSnap.id, ...serializeFirestoreData(courseSnap.data()) } as Course;
        
        const teacherSnap = await adminDb.collection('users').doc(scale.teacherId).get();
        const teacherSchool = teacherSnap.exists ? (teacherSnap.data() as UserProfile).schoolName : caller.schoolName;

        let studentsQuery: FirebaseFirestore.Query = adminDb.collection('users').where('role', '==', 'guest');
        if (teacherSchool) {
            studentsQuery = studentsQuery.where('schoolName', '==', teacherSchool);
        } else {
            studentsQuery = studentsQuery.where('teacherId', '==', scale.teacherId);
        }
        const studentsSnapshot = await studentsQuery.get();
        let students = studentsSnapshot.docs.map(doc => ({ uid: doc.id, ...serializeFirestoreData(doc.data()) } as UserProfile));

        const classMatch = scale.name.match(/\(([^)]+)\)/);
        if (classMatch) {
            const targetClassStr = classMatch[1]; 
            if (targetClassStr.includes(' - all')) {
                const baseClass = targetClassStr.split(' - ')[0];
                students = students.filter(s => s.class?.startsWith(baseClass));
            } else {
                const poolClassName = `${targetClassStr} (Havuz)`;
                students = students.filter(s => s.class === targetClassStr || s.class === poolClassName);
            }
        }
        
        const entriesSnapshot = await scaleRef.collection('entries').get();
        const entries: { [studentId: string]: ScaleEntry } = {};
        entriesSnapshot.forEach(docSnap => {
            entries[docSnap.id] = serializeFirestoreData(docSnap.data()) as ScaleEntry;
        });

        const finalData = { 
            scale, 
            students,
            entries,
            course,
        };

        return { success: true, data: finalData };

    } catch (error: any) {
        console.error("Error fetching scale details:", error);
        return { success: false, error: error?.message || 'Ölçek detayları alınırken bir hata oluştu.' };
    }
}

export async function saveScaleEntries(scaleId: string, entries: { [studentId: string]: ScaleEntry }): Promise<{ success: boolean; error?: string }> {
    if (!scaleId || !entries) {
        return { success: false, error: "Eksik bilgi." };
    }

    try {
        const caller = await requireTeacher();
        const adminDb = getAdminDb();

        const scaleDoc = await adminDb.collection('evaluationScales').doc(scaleId).get();
        if (scaleDoc.exists && caller.role !== 'superadmin' && scaleDoc.data()?.teacherId !== caller.uid) {
            return { success: false, error: 'Bu ölçeği kaydetme yetkiniz yok.' };
        }

        const studentIds = Object.keys(entries);
        await commitBatchInChunks(adminDb, studentIds, (batch, studentId) => {
            const entryData = entries[studentId];
            const entryRef = adminDb.collection('evaluationScales').doc(scaleId).collection('entries').doc(studentId);
            const cleanedHistory = entryData.history ? JSON.parse(JSON.stringify(entryData.history)) : null;
            const dataToSet: any = {
                ...entryData,
                lastUpdated: FieldValue.serverTimestamp(),
            };
            if (cleanedHistory) dataToSet.history = cleanedHistory;
            batch.set(entryRef, dataToSet, { merge: true });
        });

        return { success: true };

    } catch(e: any) {
        console.error("Error saving scale entries:", e);
        return { success: false, error: e?.message || "Değerlendirmeler kaydedilirken bir hata oluştu." };
    }
}

export async function updateScaleColumns(scaleId: string, columns: EvaluationScaleColumn[]): Promise<{ success: boolean; error?: string }> {
    if (!scaleId) {
        return { success: false, error: "Ölçek ID'si belirtilmedi." };
    }
    try {
        const caller = await requireTeacher();
        const adminDb = getAdminDb();
        const scaleRef = adminDb.collection('evaluationScales').doc(scaleId);
        const snap = await scaleRef.get();
        if (!snap.exists) return { success: false, error: 'Ölçek bulunamadı.' };
        if (caller.role !== 'superadmin' && snap.data()?.teacherId !== caller.uid) {
            return { success: false, error: 'Bu ölçeği düzenleme yetkiniz yok.' };
        }
        await scaleRef.update({ columns });
        return { success: true };
    } catch (error: any) {
        console.error("Error updating scale columns:", error);
        return { success: false, error: error?.message || "Sütunlar güncellenirken bir hata oluştu." };
    }
}
