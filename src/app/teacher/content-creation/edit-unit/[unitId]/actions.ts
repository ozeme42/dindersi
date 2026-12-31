
'use server';

import { getAdminDb } from "@/lib/firebase-admin";
import { FieldPath } from "firebase-admin/firestore";
import { requireTeacher, sanitizePathSegment, serializeFirestoreData } from "@/lib/server-auth";
import type { LessonStep } from '@/lib/types';
import fs from 'fs/promises';
import path from 'path';
import {
    ensureContainerCurriculumFresh,
    isStaticCurriculumSyncHealthy,
    readCurriculumJsonCached,
    readCurriculumManifestCached,
    readCurriculumTextCached,
} from "@/lib/live-curriculum-sync";

export async function updateUnitContent(courseId: string, unitId: string, data: { title: string, htmlContent?: string, steps?: LessonStep[], sourceText?: string }): Promise<{ success: boolean, error?: string }> {
    try {
        await requireTeacher();
        if (!courseId || !unitId) {
            throw new Error("Ders veya Ünite ID'si eksik.");
        }
        const safeUnitId = sanitizePathSegment(unitId);
        
        const dataToUpdate: any = {};
        if (data.title) {
            dataToUpdate.title = data.title;
        }
        
        if (data.htmlContent !== undefined) {
            dataToUpdate.htmlContent = data.htmlContent;
        }

        if (data.steps !== undefined) {
             dataToUpdate.steps = JSON.parse(JSON.stringify(data.steps));
        }

        if (data.sourceText !== undefined) {
            dataToUpdate.sourceText = data.sourceText;
        }

        const adminDb = getAdminDb();
        await adminDb
            .collection('courses')
            .doc(courseId)
            .collection('units')
            .doc(safeUnitId)
            .set(dataToUpdate, { merge: true });

        // Statik dosya senkronizasyonu
        try {
            const fs = await import('fs/promises');
            const path = await import('path');

            if (data.steps !== undefined) {
                const flowsDir = path.join(process.cwd(), 'public', 'curriculum', 'flows');
                await fs.mkdir(flowsDir, { recursive: true }).catch(() => {});
                await fs.writeFile(path.join(flowsDir, `${safeUnitId}.json`), JSON.stringify(dataToUpdate.steps, null, 2), 'utf-8').catch(() => {});
            }

            if (data.htmlContent !== undefined) {
                const ozetlerDir = path.join(process.cwd(), 'public', 'curriculum', 'ozetler');
                await fs.mkdir(ozetlerDir, { recursive: true }).catch(() => {});
                await fs.writeFile(path.join(ozetlerDir, `${safeUnitId}.html`), data.htmlContent, 'utf-8').catch(() => {});
            }

            if (data.sourceText !== undefined) {
                const sourceTextsPath = path.join(process.cwd(), 'public', 'curriculum', 'source-texts.json');
                let sourceData: any = { topics: {}, units: {} };
                try {
                    const raw = await fs.readFile(sourceTextsPath, 'utf-8');
                    sourceData = JSON.parse(raw);
                } catch {}
                if (!sourceData.units) sourceData.units = {};
                sourceData.units[safeUnitId] = data.sourceText;
                await fs.writeFile(sourceTextsPath, JSON.stringify(sourceData, null, 2), 'utf-8').catch(() => {});
            }

            // Manifest dosyasını senkronize et
            const manifestPath = path.join(process.cwd(), 'public', 'curriculum', 'manifest.json');
            try {
                const manifestRaw = await fs.readFile(manifestPath, 'utf-8');
                const manifest = JSON.parse(manifestRaw);
                let modified = false;

                for (const cg of manifest.classGroups || []) {
                    for (const c of cg.courses || []) {
                        if (c.id === courseId || !courseId) {
                            for (const u of c.units || []) {
                                if (u.id === unitId) {
                                    if (data.title) u.title = data.title;
                                    if (data.htmlContent !== undefined) u.hasUnitOzet = data.htmlContent.length > 0;
                                    if (data.steps !== undefined) u.hasFlowContent = data.steps.length > 0;
                                    modified = true;
                                }
                            }
                        }
                    }
                }

                if (modified) {
                    await fs.writeFile(manifestPath, JSON.stringify(manifest, null, 2), 'utf-8');
                }
            } catch (manifestErr) {
                console.warn("Manifest update warning in updateUnitContent:", manifestErr);
            }
        } catch (syncErr) {
            console.warn("Static file sync error in updateUnitContent:", syncErr);
        }

        try {
            const { recordCurriculumUpdate } = await import('@/lib/live-curriculum-sync');
            const { invalidateAllCurriculumCaches } = await import('@/lib/cache-invalidation');
            await recordCurriculumUpdate({
                manifest: true,
                ...(data.steps !== undefined ? { flows: [safeUnitId] } : {}),
                ...(data.htmlContent !== undefined ? { ozetler: [safeUnitId] } : {}),
                ...(data.sourceText !== undefined ? { sourceTexts: true } : {}),
            });
            await invalidateAllCurriculumCaches();
        } catch {}

        return { success: true };
    } catch (e: any) {
        console.error("Error updating unit content:", e);
        return { success: false, error: "Ünite içeriği güncellenemedi." };
    }
}

/**
 * Üniteye ait kaynak metni getirir.
 * Eğer ünitenin doğrudan metni yoksa (veya forceCombineTopics=true ise),
 * bu üniteye ait tüm konuların kaynak metinlerini başlıklarıyla birlikte birleştirip döndürür.
 */
export async function getUnitSourceText(
    courseId: string,
    unitId: string,
    forceCombineTopics: boolean = false
): Promise<{ success: boolean; sourceText: string; topicCount: number; isCombined: boolean; error?: string }> {
    try {
        await requireTeacher();
        if (!unitId) {
            return { success: false, sourceText: '', topicCount: 0, isCombined: false, error: 'Ünite ID eksik.' };
        }
        const safeUnitId = sanitizePathSegment(unitId);
        await ensureContainerCurriculumFresh().catch(() => false);
        const syncHealthy = isStaticCurriculumSyncHealthy();
        const adminDb = getAdminDb();

        const sourceTextsPath = path.join(process.cwd(), 'public', 'curriculum', 'source-texts.json');
        let sourceData: { topics: Record<string, string>; units: Record<string, string> } = { topics: {}, units: {} };
        try {
            const rawTexts = await fs.readFile(sourceTextsPath, 'utf-8');
            sourceData = JSON.parse(rawTexts);
        } catch {}

        // 1. Statik-first: senkronizasyon sağlıklıyken doğrudan statik metni kullan (0 Firestore okuması)
        let firestoreUnitSourceText = '';
        if (!syncHealthy && courseId) {
            try {
                const unitSnap = await adminDb
                    .collection('courses').doc(courseId)
                    .collection('units')
                    .select('sourceText')
                    .where(FieldPath.documentId(), '==', safeUnitId)
                    .limit(1)
                    .get();
                if (unitSnap.docs[0]?.exists) {
                    firestoreUnitSourceText = (unitSnap.docs[0].data() as any)?.sourceText || '';
                }
            } catch (e) {
                console.warn("Firestore unit read warning in getUnitSourceText:", e);
            }
        }

        const staticUnitSourceText = sourceData.units?.[safeUnitId] || '';
        const directSourceText = (syncHealthy
            ? (staticUnitSourceText || firestoreUnitSourceText)
            : (firestoreUnitSourceText || staticUnitSourceText)).trim();

        if (!forceCombineTopics && directSourceText) {
            return { success: true, sourceText: directSourceText, topicCount: 0, isCombined: false };
        }

        // 2. Manifestten ünitenin konularını bul (statik-first)
        const manifest = await readCurriculumManifestCached().catch(() => null);
        let unitTopics: Array<{ id: string; title: string; sourceText?: string }> = [];
        const collectFromManifest = (m: any): boolean => {
            for (const cg of m?.classGroups || []) {
                for (const c of cg.courses || []) {
                    if (!courseId || c.id === courseId) {
                        for (const u of c.units || []) {
                            if (u.id === safeUnitId) {
                                unitTopics = u.topics || [];
                                return unitTopics.length > 0;
                            }
                        }
                    }
                }
            }
            return false;
        };
        let found = collectFromManifest(manifest);
        if (!found && courseId) {
            for (const cg of manifest?.classGroups || []) {
                for (const c of cg.courses || []) {
                    for (const u of c.units || []) {
                        if (u.id === safeUnitId) {
                            unitTopics = u.topics || [];
                            found = unitTopics.length > 0;
                            break;
                        }
                    }
                    if (found) break;
                }
                if (found) break;
            }
        }

        if (unitTopics.length === 0 && (!syncHealthy || !manifest) && courseId && safeUnitId) {
            try {
                const snap = await adminDb
                    .collection('courses').doc(courseId)
                    .collection('units').doc(safeUnitId)
                    .collection('topics')
                    .select('title', 'sourceText')
                    .get();
                unitTopics = snap.docs.map(d => ({
                    id: d.id,
                    title: (d.data() as any).title || '',
                    sourceText: (d.data() as any).sourceText,
                }));
            } catch (e) {
                console.warn("Firestore topics read warning in getUnitSourceText:", e);
            }
        }

        const compositeParts: string[] = [];
        let foundTopicCount = 0;
        const missingTopicIds: string[] = [];

        for (let idx = 0; idx < unitTopics.length; idx++) {
            const t = unitTopics[idx];
            const tText = (sourceData.topics?.[t.id] || t.sourceText || '').trim();
            if (tText) {
                foundTopicCount++;
                const titleStr = t.title || `Konu ${idx + 1}`;
                compositeParts.push(`### ${titleStr}\n\n${tText}`);
            } else {
                missingTopicIds.push(t.id);
            }
        }

        // Statik veri eksikse ve senkronizasyon sağlıksızsa eksik konuları Firestore'dan tamamla
        if (missingTopicIds.length > 0 && !syncHealthy && courseId && safeUnitId) {
            for (const topicId of missingTopicIds) {
                try {
                    const tSnap = await adminDb
                        .collection('courses').doc(courseId)
                        .collection('units').doc(safeUnitId)
                        .collection('topics')
                        .select('title', 'sourceText')
                        .where(FieldPath.documentId(), '==', topicId)
                        .limit(1)
                        .get();
                    if (tSnap.docs[0]?.exists) {
                        const data = tSnap.docs[0].data() as any;
                        const tText = String(data.sourceText || '').trim();
                        if (tText) {
                            foundTopicCount++;
                            const t = unitTopics.find(x => x.id === topicId);
                            const titleStr = t?.title || data.title || `Konu ${foundTopicCount}`;
                            compositeParts.push(`### ${titleStr}\n\n${tText}`);
                        }
                    }
                } catch {}
            }
        }

        const combinedFromTopics = compositeParts.join('\n\n---\n\n');

        if (combinedFromTopics) {
            try {
                if (!sourceData.units) sourceData.units = {};
                sourceData.units[safeUnitId] = combinedFromTopics;
                await fs.writeFile(sourceTextsPath, JSON.stringify(sourceData, null, 2), 'utf-8');
            } catch {}

            return {
                success: true,
                sourceText: combinedFromTopics,
                topicCount: foundTopicCount,
                isCombined: true,
            };
        }

        return {
            success: true,
            sourceText: directSourceText || '',
            topicCount: 0,
            isCombined: false,
        };
    } catch (e: any) {
        console.error("Error in getUnitSourceText:", e);
        return {
            success: false,
            sourceText: '',
            topicCount: 0,
            isCombined: false,
            error: e.message || 'Kaynak metin alınamadı.',
        };
    }
}

export type UnitEditorContext = {
    title: string;
    courseName: string;
    steps: LessonStep[];
    sourceText: string;
    htmlContent: string;
};

function findUnitPathInManifest(manifest: any, courseId: string, unitId: string) {
    for (const g of manifest?.classGroups || []) {
        for (const c of g.courses || []) {
            if (courseId && c.id !== courseId) continue;
            for (const u of c.units || []) {
                if (u.id !== unitId) continue;
                return {
                    courseName: String(c.title || ''),
                    unitTitle: String(u.title || ''),
                    found: true,
                };
            }
        }
    }
    return null;
}

/**
 * İçerik düzenleme (ünite) sayfası bağlamını statik-first döner.
 * Statik senkronizasyon sağlıklıyken 0 Firestore okuması yapar.
 */
export async function getUnitEditorContextAction(params: {
    courseId: string;
    unitId: string;
}): Promise<{ success: boolean; context?: UnitEditorContext; error?: string }> {
    const { courseId, unitId } = params;
    if (!courseId || !unitId) return { success: false, error: 'Geçersiz ders veya ünite yolu.' };

    await ensureContainerCurriculumFresh().catch(() => false);
    const syncHealthy = isStaticCurriculumSyncHealthy();

    let title = '';
    let courseName = '';
    let steps: LessonStep[] = [];
    let sourceText = '';
    let htmlContent = '';
    let staticFound = false;

    try {
        const [manifest, flow, sourceTexts, html] = await Promise.all([
            readCurriculumManifestCached(),
            readCurriculumJsonCached<any[]>(`flows/${unitId}.json`),
            readCurriculumJsonCached<{ units?: Record<string, string> }>('source-texts.json'),
            readCurriculumTextCached(`ozetler/${unitId}.html`),
        ]);

        const manifestPath = findUnitPathInManifest(manifest, courseId, unitId);
        if (manifestPath) {
            courseName = manifestPath.courseName;
            title = manifestPath.unitTitle;
            staticFound = true;
        }
        if (Array.isArray(flow)) {
            steps = flow as LessonStep[];
            if (flow.length > 0) staticFound = true;
        }
        sourceText = sourceTexts?.units?.[unitId] || '';
        if (sourceText) staticFound = true;
        htmlContent = html || '';
        if (htmlContent) staticFound = true;
    } catch (error) {
        console.warn('getUnitEditorContextAction static read warning:', error);
    }

    if (staticFound && syncHealthy) {
        return { success: true, context: { title, courseName, steps, sourceText, htmlContent } };
    }

    try {
        const adminDb = getAdminDb();
        const unitSnap = await adminDb
            .collection('courses').doc(courseId)
            .collection('units')
            .select('title', 'steps', 'sourceText', 'htmlContent')
            .where(FieldPath.documentId(), '==', unitId)
            .limit(1)
            .get();
        const unitData: any = unitSnap.docs[0]?.exists
            ? serializeFirestoreData(unitSnap.docs[0].data() as any)
            : null;

        try {
            const courseSnap = await adminDb
                .collection('courses')
                .select('title')
                .where(FieldPath.documentId(), '==', courseId)
                .limit(1)
                .get();
            if (courseSnap.docs[0]?.exists) courseName = courseName || String((courseSnap.docs[0].data() as any)?.title || '');
        } catch {}

        if (unitData) {
            title = title || String(unitData.title || '');
            if (steps.length === 0 && Array.isArray(unitData.steps)) steps = unitData.steps;
            if (!sourceText && unitData.sourceText) sourceText = String(unitData.sourceText);
            if (!htmlContent && unitData.htmlContent) htmlContent = String(unitData.htmlContent);
            return { success: true, context: { title, courseName, steps, sourceText, htmlContent } };
        }
    } catch (error) {
        console.warn('getUnitEditorContextAction Firestore fallback warning:', error);
    }

    if (staticFound) {
        return { success: true, context: { title, courseName, steps, sourceText, htmlContent } };
    }
    return { success: false, error: 'Ünite bulunamadı.' };
}

