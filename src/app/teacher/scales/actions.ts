'use server';

import { getAdminDb } from "@/lib/firebase-admin";
import { FieldValue } from "firebase-admin/firestore";
import { commitBatchInChunks, requireTeacher, serializeFirestoreData } from "@/lib/server-auth";
import type { EvaluationScale, EvaluationScaleColumn, UserProfile, ScaleEntry } from "@/lib/types";
import { unstable_noStore as noStore } from 'next/cache';
import { SCALE_TEMPLATES, type ScaleTemplate } from '@/lib/scale-templates';

const DEFAULT_TEMPLATE_IDS = new Set(SCALE_TEMPLATES.map((t) => t.id));

export async function getTeacherScales(_teacherId?: string): Promise<{ success: boolean; data?: EvaluationScale[]; error?: string }> {
    noStore();
    try {
        const caller = await requireTeacher();
        const adminDb = getAdminDb();
        let q: FirebaseFirestore.Query = adminDb.collection('evaluationScales');
        if (caller.role !== 'superadmin') {
            q = q.where('teacherId', '==', caller.uid);
        }
        const querySnapshot = await q.get();
        const scales = querySnapshot.docs.map(doc => ({ id: doc.id, ...serializeFirestoreData(doc.data()) } as EvaluationScale));

        scales.sort((a, b) => (a.name || '').localeCompare(b.name || '', 'tr', { numeric: true }));

        return { success: true, data: scales };
    } catch (error: any) {
        console.error("Error fetching scales:", error);
        return { success: false, error: error?.message || 'Ölçekler alınırken bir hata oluştu.' };
    }
}

export async function createScale(data: Omit<EvaluationScale, 'id' | 'createdAt'>): Promise<{ success: boolean, id?: string, error?: string }> {
    try {
        const caller = await requireTeacher();
        if (!data.name || !data.type || !data.classId || !data.courseId) {
            return { success: false, error: 'Eksik bilgi. Tüm alanlar doldurulmalıdır.' };
        }

        const adminDb = getAdminDb();
        const dataToSave = {
            name: data.name,
            type: data.type,
            teacherId: caller.role === 'superadmin' ? (data.teacherId || caller.uid) : caller.uid,
            classId: data.classId,
            courseId: data.courseId,
            columns: (data.type === 'checklist' || data.type === 'points')
                ? (data.columns || [{ id: `col_${Date.now()}`, name: 'Kriter 1', type: data.type === 'checklist' ? 'status' : 'number' }])
                : (data.columns || []),
            createdAt: FieldValue.serverTimestamp(),
        };

        const docRef = await adminDb.collection('evaluationScales').add(dataToSave);
        return { success: true, id: docRef.id };

    } catch (error: any) {
        console.error("Error creating scale:", error);
        return { success: false, error: error?.message || 'Ölçek oluşturulurken bir hata oluştu.' };
    }
}

/**
 * Aynı ölçeği tek seferde bir veya birden fazla şube için ayrı ayrı oluşturur.
 */
export async function createScalesForBranches(payload: {
    baseName: string;
    branches: string[];
    classId: string;
    className: string;
    courseId: string;
    type: EvaluationScale['type'];
    columns: EvaluationScaleColumn[];
    teacherId?: string;
}): Promise<{ success: boolean; ids?: string[]; count?: number; error?: string }> {
    try {
        const caller = await requireTeacher();
        const cleanBaseName = payload.baseName.trim();
        const branches = Array.from(new Set(payload.branches.map((b) => b.trim()).filter(Boolean)));

        if (!cleanBaseName || branches.length === 0 || !payload.classId || !payload.className || !payload.courseId) {
            return { success: false, error: 'Sınıf, en az bir şube, ders ve ölçek adı zorunludur.' };
        }

        const adminDb = getAdminDb();
        const teacherId = caller.role === 'superadmin' ? (payload.teacherId || caller.uid) : caller.uid;
        const normalizedColumns: EvaluationScaleColumn[] = payload.columns.length > 0
            ? payload.columns.map((c, idx) => ({
                id: c.id || `col_${Date.now()}_${idx}`,
                name: c.name.trim() || `Kriter ${idx + 1}`,
                type: payload.type === 'points' ? 'number' : 'status',
            }))
            : [{ id: `col_${Date.now()}`, name: 'Kriter 1', type: payload.type === 'points' ? 'number' : 'status' }];

        const createdIds: string[] = [];
        await commitBatchInChunks(adminDb, branches, (batch, branch) => {
            const docRef = adminDb.collection('evaluationScales').doc();
            createdIds.push(docRef.id);
            batch.set(docRef, {
                name: `${cleanBaseName} (${payload.className} - ${branch})`,
                type: payload.type,
                teacherId,
                classId: payload.classId,
                courseId: payload.courseId,
                columns: normalizedColumns,
                createdAt: FieldValue.serverTimestamp(),
            });
        });

        return { success: true, ids: createdIds, count: createdIds.length };
    } catch (error: any) {
        console.error("Error creating scales for branches:", error);
        return { success: false, error: error?.message || 'Ölçekler oluşturulurken bir hata oluştu.' };
    }
}

/**
 * Mevcut özel ölçeğin adını, dersini, türünü veya kriter sütunlarını günceller.
 * Öğrenci kayıtlarını (entries) korur.
 */
export async function updateScale(
    scaleId: string,
    data: {
        name: string;
        type: EvaluationScale['type'];
        courseId: string;
        columns: EvaluationScaleColumn[];
    }
): Promise<{ success: boolean; error?: string }> {
    if (!scaleId) {
        return { success: false, error: "Güncellenecek ölçek ID'si belirtilmedi." };
    }
    try {
        const caller = await requireTeacher();
        const adminDb = getAdminDb();
        const scaleRef = adminDb.collection('evaluationScales').doc(scaleId);
        const snap = await scaleRef.get();
        if (!snap.exists) {
            return { success: false, error: 'Ölçek bulunamadı.' };
        }
        if (caller.role !== 'superadmin' && snap.data()?.teacherId !== caller.uid) {
            return { success: false, error: 'Bu ölçeği düzenleme yetkiniz yok.' };
        }

        const cleanName = data.name.trim();
        if (!cleanName || !data.courseId) {
            return { success: false, error: 'Ölçek adı ve ders zorunludur.' };
        }

        const normalizedColumns: EvaluationScaleColumn[] = data.columns.map((c, idx) => ({
            id: c.id || `col_${Date.now()}_${idx}`,
            name: c.name.trim() || `Kriter ${idx + 1}`,
            type: data.type === 'points' ? 'number' : 'status',
        }));

        await scaleRef.update({
            name: cleanName,
            type: data.type,
            courseId: data.courseId,
            columns: normalizedColumns,
            updatedAt: FieldValue.serverTimestamp(),
        });

        return { success: true };
    } catch (error: any) {
        console.error("Error updating scale:", error);
        return { success: false, error: error?.message || 'Ölçek güncellenirken bir hata oluştu.' };
    }
}

export async function deleteScale(scaleId: string): Promise<{ success: boolean; error?: string }> {
    if (!scaleId) {
        return { success: false, error: "Silinecek ölçek ID'si belirtilmedi." };
    }

    try {
        const caller = await requireTeacher();
        const adminDb = getAdminDb();
        const scaleRef = adminDb.collection('evaluationScales').doc(scaleId);
        const scaleSnap = await scaleRef.get();
        if (!scaleSnap.exists) {
            return { success: false, error: 'Ölçek bulunamadı.' };
        }
        if (caller.role !== 'superadmin' && scaleSnap.data()?.teacherId !== caller.uid) {
            return { success: false, error: 'Bu ölçeği silme yetkiniz yok.' };
        }

        const entriesSnapshot = await scaleRef.collection('entries').get();
        await commitBatchInChunks(adminDb, entriesSnapshot.docs, (batch, entryDoc) => {
            batch.delete(entryDoc.ref);
        });
        await scaleRef.delete();

        return { success: true };
    } catch (error: any) {
        console.error("Error deleting scale and its entries:", error);
        return { success: false, error: error?.message || "Ölçek silinirken bir hata oluştu." };
    }
}

// --- ŞABLON YÖNETİMİ ---

export async function getScaleTemplates(): Promise<ScaleTemplate[]> {
    noStore();
    try {
        await requireTeacher();
        const adminDb = getAdminDb();
        const snap = await adminDb.collection('scaleTemplates').get();

        const merged = new Map<string, ScaleTemplate>();
        for (const t of serializeFirestoreData(SCALE_TEMPLATES)) {
            merged.set(t.id, t);
        }

        for (const doc of snap.docs) {
            const raw = serializeFirestoreData(doc.data()) as Partial<ScaleTemplate> & { deleted?: boolean };
            if (raw.deleted) {
                merged.delete(doc.id);
                continue;
            }
            merged.set(doc.id, {
                id: doc.id,
                name: raw.name || 'İsimsiz Şablon',
                description: raw.description || '',
                type: (raw.type as ScaleTemplate['type']) || 'checklist',
                columns: Array.isArray(raw.columns) ? raw.columns : [],
            });
        }

        return Array.from(merged.values()).sort((a, b) => (a.name || '').localeCompare(b.name || '', 'tr', { numeric: true }));
    } catch (e) {
        console.error("Error fetching templates:", e);
        return serializeFirestoreData(SCALE_TEMPLATES);
    }
}

export async function saveScaleTemplate(template: Partial<ScaleTemplate>): Promise<{ success: boolean, id?: string, error?: string }> {
    try {
        await requireTeacher();
        const adminDb = getAdminDb();
        const cleanName = (template.name || '').trim();
        if (!cleanName) {
            return { success: false, error: 'Şablon adı boş bırakılamaz.' };
        }

        const templateType: ScaleTemplate['type'] = template.type || 'checklist';
        const cleanColumns = (template.columns || []).map((col, idx) => ({
            id: col.id || `col_${Date.now()}_${idx}`,
            name: (col.name || '').trim() || `Kriter ${idx + 1}`,
            type: (templateType === 'points' ? 'number' : 'status') as 'status' | 'number',
        }));

        const payload = {
            name: cleanName,
            description: (template.description || '').trim(),
            type: templateType,
            columns: cleanColumns,
            deleted: false,
            updatedAt: FieldValue.serverTimestamp(),
        };

        if (template.id && !template.id.startsWith('temp-')) {
            await adminDb.collection('scaleTemplates').doc(template.id).set(payload, { merge: true });
            return { success: true, id: template.id };
        } else {
            const docRef = await adminDb.collection('scaleTemplates').add({
                ...payload,
                createdAt: FieldValue.serverTimestamp(),
            });
            return { success: true, id: docRef.id };
        }
    } catch (e: any) {
        return { success: false, error: e?.message || 'Şablon kaydedilemedi.' };
    }
}

export async function deleteScaleTemplate(id: string): Promise<{ success: boolean, error?: string }> {
    try {
        await requireTeacher();
        const adminDb = getAdminDb();
        if (DEFAULT_TEMPLATE_IDS.has(id)) {
            await adminDb.collection('scaleTemplates').doc(id).set({
                deleted: true,
                updatedAt: FieldValue.serverTimestamp(),
            }, { merge: true });
        } else {
            await adminDb.collection('scaleTemplates').doc(id).delete();
        }
        return { success: true };
    } catch (e: any) {
        return { success: false, error: e?.message || 'Şablon silinemedi.' };
    }
}


// --- ŞUBE BAŞARI SIRALAMASI ---

export type BranchScore = {
    branchName: string;
    studentCount: number;
    averageSuccess: number;
}

export async function getBranchScaleScores(): Promise<BranchScore[]> {
    noStore();
    try {
        const caller = await requireTeacher();
        const adminDb = getAdminDb();

        let scalesQuery: FirebaseFirestore.Query = adminDb.collection('evaluationScales').where('type', '==', 'checklist');
        let usersQuery: FirebaseFirestore.Query = adminDb.collection('users').where('role', '==', 'guest');

        if (caller.role !== 'superadmin') {
            scalesQuery = scalesQuery.where('teacherId', '==', caller.uid);
            if (caller.schoolName) {
                usersQuery = usersQuery.where('schoolName', '==', caller.schoolName);
            } else {
                usersQuery = usersQuery.where('teacherId', '==', caller.uid);
            }
        }

        const [scalesSnap, usersSnap] = await Promise.all([
            scalesQuery.get(),
            usersQuery.get()
        ]);

        const allStudents = usersSnap.docs.map(doc => ({ uid: doc.id, ...doc.data() } as UserProfile));
        const allStudentEntries: { [studentId: string]: { [scaleId: string]: ScaleEntry } } = {};

        const entriesSnaps = await Promise.all(
            scalesSnap.docs.map(scaleDoc => scaleDoc.ref.collection('entries').get().then(snap => ({ scaleId: scaleDoc.id, snap })))
        );

        for (const { scaleId, snap } of entriesSnaps) {
            snap.forEach(entryDoc => {
                if (!allStudentEntries[entryDoc.id]) {
                    allStudentEntries[entryDoc.id] = {};
                }
                allStudentEntries[entryDoc.id][scaleId] = entryDoc.data() as ScaleEntry;
            });
        }

        const studentScores: { [studentId: string]: { totalSuccess: number; scaleCount: number } } = {};
        for (const studentId in allStudentEntries) {
            studentScores[studentId] = { totalSuccess: 0, scaleCount: 0 };
            for (const scaleId in allStudentEntries[studentId]) {
                const entry = allStudentEntries[studentId][scaleId];
                if (entry.statuses) {
                    const statuses = Object.values(entry.statuses);
                    const pluses = statuses.filter(s => s === '+').length;
                    const totalGraded = pluses + statuses.filter(s => s === '-').length;
                    if (totalGraded > 0) {
                        studentScores[studentId].totalSuccess += (pluses / totalGraded) * 100;
                        studentScores[studentId].scaleCount += 1;
                    }
                }
            }
        }

        const gradeScores: { [gradeName: string]: { totalSuccess: number; studentCount: number } } = {};
        allStudents.forEach(student => {
            const studentScoreData = studentScores[student.uid];
            const gradeName = student.class?.split(' - ')[0];

            if (gradeName && studentScoreData && studentScoreData.scaleCount > 0) {
                if (!gradeScores[gradeName]) {
                    gradeScores[gradeName] = { totalSuccess: 0, studentCount: 0 };
                }
                const avgStudentSuccess = studentScoreData.totalSuccess / studentScoreData.scaleCount;
                gradeScores[gradeName].totalSuccess += avgStudentSuccess;
                gradeScores[gradeName].studentCount += 1;
            }
        });

        const finalLeaderboard: BranchScore[] = Object.entries(gradeScores).map(([gradeName, data]) => ({
            branchName: `${gradeName}. Sınıflar`,
            studentCount: data.studentCount,
            averageSuccess: Math.round(data.totalSuccess / data.studentCount),
        }));

        return serializeFirestoreData(finalLeaderboard.sort((a, b) => b.averageSuccess - a.averageSuccess));

    } catch (e) {
        console.error("Error calculating branch scale scores:", e);
        return [];
    }
}
