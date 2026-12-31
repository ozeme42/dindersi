'use server';

import { getAdminDb } from "@/lib/firebase-admin";
import { FieldPath, FieldValue } from "firebase-admin/firestore";
import { requireTeacher, sanitizePathSegment, serializeFirestoreData, type VerifiedServerUser } from "@/lib/server-auth";
import type { LessonStep } from "@/lib/types";
import fs from 'fs/promises';
import path from 'path';
import { invalidateAllCurriculumCaches } from "@/lib/cache-invalidation";
import {
    ensureContainerCurriculumFresh,
    isStaticCurriculumSyncHealthy,
    readCurriculumJsonCached,
    readCurriculumManifestCached,
    readCurriculumTextCached,
    recordCurriculumUpdate,
} from "@/lib/live-curriculum-sync";

const MAX_HISTORY_ENTRIES = 10;
const MAX_HISTORY_ENTRY_CHARS = 950_000; // Firestore 1 MiB doküman sınırına güvenli pay

type ActorInfo = { uid: string; name: string };

function getActor(user: VerifiedServerUser): ActorInfo {
    return {
        uid: user.uid,
        name: user.displayName || user.email || 'Öğretmen',
    };
}

function getTopicRef(courseId: string, unitId: string, topicId: string) {
    const safeTopicId = sanitizePathSegment(topicId);
    const adminDb = getAdminDb();
    const topicRef = adminDb
        .collection('courses')
        .doc(courseId)
        .collection('units')
        .doc(unitId)
        .collection('topics')
        .doc(safeTopicId);
    return { topicRef, safeTopicId };
}

function toIsoString(value: any): string | null {
    if (!value) return null;
    try {
        if (typeof value?.toDate === 'function') return value.toDate().toISOString();
        if (typeof value === 'string') return value;
        const date = new Date(value);
        return Number.isNaN(date.getTime()) ? null : date.toISOString();
    } catch {
        return null;
    }
}

/**
 * Yayınlanmış içeriği static dosyalara / manifest'e senkronlar ve önbellekleri tazeler.
 * Firestore yazımı sonrası buradaki hatalar kaydetmeyi bozmaz (sadece uyarı loglanır).
 */
async function syncPublishedSideEffects({
    safeTopicId,
    plainSteps,
    sourceText,
    htmlContent,
    courseId,
    unitId,
    topicId,
    changedHtml,
    changedSource,
}: {
    safeTopicId: string;
    plainSteps: any[];
    sourceText?: string;
    htmlContent?: string;
    courseId: string;
    unitId: string;
    topicId: string;
    changedHtml: boolean;
    changedSource: boolean;
}) {
    try {
        const flowsDir = path.join(process.cwd(), 'public', 'curriculum', 'flows');
        await fs.mkdir(flowsDir, { recursive: true }).catch(() => {});
        await fs.writeFile(
            path.join(flowsDir, `${safeTopicId}.json`),
            JSON.stringify(plainSteps, null, 2),
            'utf-8'
        );
    } catch (flowFsErr) {
        console.warn("Could not sync flow to static file:", flowFsErr);
    }

    if (changedHtml && htmlContent) {
        try {
            const ozetlerDir = path.join(process.cwd(), 'public', 'curriculum', 'ozetler');
            await fs.mkdir(ozetlerDir, { recursive: true }).catch(() => {});
            await fs.writeFile(
                path.join(ozetlerDir, `${safeTopicId}.html`),
                htmlContent,
                'utf-8'
            );
        } catch (ozetFsErr) {
            console.warn("Could not sync ozet to static file:", ozetFsErr);
        }
    }

    if (changedSource && sourceText) {
        try {
            const sourceTextsPath = path.join(process.cwd(), 'public', 'curriculum', 'source-texts.json');
            let sourceData: any = { topics: {}, units: {} };
            try {
                const raw = await fs.readFile(sourceTextsPath, 'utf-8');
                sourceData = JSON.parse(raw);
            } catch {}
            if (!sourceData.topics) sourceData.topics = {};
            sourceData.topics[safeTopicId] = sourceText;
            await fs.writeFile(sourceTextsPath, JSON.stringify(sourceData, null, 2), 'utf-8');
        } catch (srcFsErr) {
            console.warn("Could not sync source text to static file:", srcFsErr);
        }
    }

    // Manifest dosyasını (manifest.json) anında güncelle
    // Böylece /teacher/ders-akisi sayfasında eklenen akış anında görünür
    try {
        const manifestPath = path.join(process.cwd(), 'public', 'curriculum', 'manifest.json');
        const manifestContent = await fs.readFile(manifestPath, 'utf-8');
        const manifest = JSON.parse(manifestContent);

        let modified = false;
        for (const cg of manifest.classGroups || []) {
            for (const c of cg.courses || []) {
                if (c.id === courseId || !courseId) {
                    for (const u of c.units || []) {
                        if (u.id === unitId || !unitId) {
                            for (const t of u.topics || []) {
                                if (t.id === topicId) {
                                    t.hasFlowContent = plainSteps.length > 0;
                                    if (sourceText) t.hasYazilacaklarContent = true;
                                    if (typeof htmlContent === 'string') {
                                        t.hasOzetContent = htmlContent.trim().length > 0;
                                    }
                                    modified = true;
                                }
                            }
                        }
                    }
                }
            }
        }

        if (modified) {
            await fs.writeFile(manifestPath, JSON.stringify(manifest, null, 2), 'utf-8');
        }
    } catch (manifestErr) {
        console.warn("Could not auto-sync manifest:", manifestErr);
    }

    // Bellek içi tüm önbellekleri sıfırla ve delta kaydını işle (Firestore yazımı sonrası hata döndürmesin)
    try {
        await recordCurriculumUpdate({
            flows: [safeTopicId],
            manifest: true,
            ...(changedHtml ? { ozetler: [safeTopicId] } : {}),
            ...(changedSource ? { sourceTexts: true } : {}),
        });
        await invalidateAllCurriculumCaches();
    } catch (syncErr) {
        console.warn("Post-save sync/cache warning:", syncErr);
    }
}

/**
 * Konu içeriğini doğrudan yayınlar (canlı alanlar: steps/sourceText/htmlContent).
 * Editördeki "Yayınla" akışı için `publishTopicContent` kullanılmalıdır; bu fonksiyon
 * diğer sayfaların (ör. özet sayfası) geriye dönük uyumluluğu için korunur.
 */
export async function updateTopicContent({ 
    courseId, 
    unitId, 
    topicId, 
    steps, 
    sourceText,
    htmlContent
}: { 
    courseId: string; 
    unitId: string; 
    topicId: string; 
    steps: Omit<LessonStep, 'id'>[], 
    sourceText?: string;
    htmlContent?: string;
}) {
    try {
        const user = await requireTeacher();
        const actor = getActor(user);
        const { topicRef, safeTopicId } = getTopicRef(courseId, unitId, topicId);
        const plainSteps = JSON.parse(JSON.stringify(steps));
        const updatePayload: Record<string, any> = {
            steps: plainSteps,
            itemCount: plainSteps.length,
            updatedAt: FieldValue.serverTimestamp(),
            updatedBy: actor,
        };
        if (sourceText !== undefined) {
            updatePayload.sourceText = sourceText || '';
        }
        if (htmlContent !== undefined) {
            updatePayload.htmlContent = htmlContent || '';
        }

        await topicRef.set(updatePayload, { merge: true });

        await syncPublishedSideEffects({
            safeTopicId,
            plainSteps,
            sourceText,
            htmlContent,
            courseId,
            unitId,
            topicId,
            changedHtml: htmlContent !== undefined,
            changedSource: sourceText !== undefined,
        });

        return { success: true };
    } catch (error: any) {
        console.error("Error updating topic content:", error);
        return { success: false, error: "Konu içeriği güncellenirken bir hata oluştu." };
    }
}

/**
 * Editördeki değişiklikleri TASLAK olarak kaydeder.
 * Yayınlanan içeriğe (`steps`, `sourceText`, `htmlContent`) dokunmaz; öğrenci/tahta sunumu etkilenmez.
 */
export async function saveTopicDraft({
    courseId,
    unitId,
    topicId,
    steps,
    sourceText,
    htmlContent,
}: {
    courseId: string;
    unitId: string;
    topicId: string;
    steps: Omit<LessonStep, 'id'>[];
    sourceText?: string;
    htmlContent?: string;
}) {
    try {
        const user = await requireTeacher();
        const actor = getActor(user);
        const { topicRef } = getTopicRef(courseId, unitId, topicId);
        const plainSteps = JSON.parse(JSON.stringify(steps));
        const savedAt = new Date().toISOString();

        await topicRef.collection('drafts').doc('current').set({
            steps: plainSteps,
            sourceText: sourceText || '',
            htmlContent: htmlContent || '',
            stepCount: plainSteps.length,
            savedAt,
            updatedAt: FieldValue.serverTimestamp(),
            updatedBy: actor,
        });

        // Ana dokümanda yalnızca hafif "taslak var" bilgisi tutulur (doküman boyutu şişmez).
        await topicRef.set({
            hasDraft: true,
            draftSavedAt: savedAt,
            draftStepCount: plainSteps.length,
            draftUpdatedBy: actor,
        }, { merge: true });

        return { success: true, savedAt };
    } catch (error: any) {
        console.error("Error saving topic draft:", error);
        return { success: false, error: "Taslak kaydedilirken bir hata oluştu." };
    }
}

/** Sunucudaki mevcut taslağı döndürür (varsa). */
export async function loadTopicDraft({
    courseId,
    unitId,
    topicId,
}: {
    courseId: string;
    unitId: string;
    topicId: string;
}) {
    try {
        await requireTeacher();
        const { topicRef } = getTopicRef(courseId, unitId, topicId);
        const snap = await topicRef.collection('drafts').doc('current').get();
        if (!snap.exists) {
            return { success: true, draft: null };
        }
        const data = snap.data() as any;
        return {
            success: true,
            draft: {
                steps: Array.isArray(data.steps) ? data.steps : [],
                sourceText: typeof data.sourceText === 'string' ? data.sourceText : '',
                htmlContent: typeof data.htmlContent === 'string' ? data.htmlContent : '',
                savedAt: typeof data.savedAt === 'string' ? data.savedAt : null,
            },
        };
    } catch (error: any) {
        console.warn("Error loading topic draft:", error);
        return { success: false, draft: null };
    }
}

/** Yayınlanmamış taslağı siler ve editörü son yayınlanan içeriğe döndürmek üzere temizler. */
export async function discardTopicDraft({
    courseId,
    unitId,
    topicId,
}: {
    courseId: string;
    unitId: string;
    topicId: string;
}) {
    try {
        await requireTeacher();
        const { topicRef } = getTopicRef(courseId, unitId, topicId);

        try {
            await topicRef.collection('drafts').doc('current').delete();
        } catch (draftErr) {
            console.warn("Could not delete draft doc:", draftErr);
        }

        await topicRef.set({
            hasDraft: FieldValue.delete(),
            draftSavedAt: FieldValue.delete(),
            draftStepCount: FieldValue.delete(),
            draftUpdatedBy: FieldValue.delete(),
        }, { merge: true });

        return { success: true };
    } catch (error: any) {
        console.error("Error discarding topic draft:", error);
        return { success: false, error: "Taslak silinirken bir hata oluştu." };
    }
}

/**
 * Taslağı öğrenci ve tahta sunumuna yayınlar.
 * - Önceki yayınlanmış içerik sürüm geçmişine (son 10) taşınır.
 * - Taslak dokümanı ve taslak alanları temizlenir.
 * - Static dosya / manifest senkronu ve önbellek tazeleme yapılır.
 */
export async function publishTopicContent({
    courseId,
    unitId,
    topicId,
    steps,
    sourceText,
    htmlContent,
}: {
    courseId: string;
    unitId: string;
    topicId: string;
    steps: Omit<LessonStep, 'id'>[];
    sourceText?: string;
    htmlContent?: string;
}) {
    try {
        const user = await requireTeacher();
        const actor = getActor(user);
        const { topicRef, safeTopicId } = getTopicRef(courseId, unitId, topicId);
        const plainSteps = JSON.parse(JSON.stringify(steps));
        const savedAt = new Date().toISOString();

        // 1) Önceki yayınlanmış içeriği sürüm geçmişine kaydet (hata olsa bile yayını engelleme)
        try {
            const existingSnap = await topicRef.get();
            const existing = existingSnap.exists ? (existingSnap.data() as any) : null;
            const prevSteps = Array.isArray(existing?.steps) ? existing.steps : [];
            const prevSource = typeof existing?.sourceText === 'string' ? existing.sourceText : '';
            const prevHtml = typeof existing?.htmlContent === 'string' ? existing.htmlContent : '';
            const hasPrevContent = prevSteps.length > 0 || !!prevSource || !!prevHtml;

            if (hasPrevContent) {
                const entry = {
                    title: existing?.title || '',
                    steps: prevSteps,
                    sourceText: prevSource,
                    htmlContent: prevHtml,
                    stepCount: prevSteps.length,
                    savedAt,
                    publishedAt: toIsoString(existing?.updatedAt) || toIsoString(existing?.publishedAt),
                    publishedBy: existing?.updatedBy || existing?.publishedBy || null,
                    archivedAt: FieldValue.serverTimestamp(),
                };
                const approxSize = JSON.stringify({ ...entry, archivedAt: null }).length;
                if (approxSize <= MAX_HISTORY_ENTRY_CHARS) {
                    const historyRef = topicRef.collection('contentHistory');
                    await historyRef.add(entry);
                    const oldSnap = await historyRef.orderBy('archivedAt', 'desc').get();
                    const staleDocs = oldSnap.docs.slice(MAX_HISTORY_ENTRIES);
                    if (staleDocs.length > 0) {
                        const batch = getAdminDb().batch();
                        staleDocs.forEach(docSnap => batch.delete(docSnap.ref));
                        await batch.commit();
                    }
                } else {
                    console.warn("Previous topic content too large for history entry; skipped.", approxSize);
                }
            }
        } catch (historyErr) {
            console.warn("Could not archive previous topic content:", historyErr);
        }

        // 2) Canlı içeriği yaz + taslak meta alanlarını temizle
        const updatePayload: Record<string, any> = {
            steps: plainSteps,
            itemCount: plainSteps.length,
            updatedAt: FieldValue.serverTimestamp(),
            updatedBy: actor,
            publishedAt: FieldValue.serverTimestamp(),
            publishedBy: actor,
            hasDraft: FieldValue.delete(),
            draftSavedAt: FieldValue.delete(),
            draftStepCount: FieldValue.delete(),
            draftUpdatedBy: FieldValue.delete(),
        };
        if (sourceText !== undefined) {
            updatePayload.sourceText = sourceText || '';
        }
        if (htmlContent !== undefined) {
            updatePayload.htmlContent = htmlContent || '';
        }

        await topicRef.set(updatePayload, { merge: true });

        // 3) Taslak dokümanını temizle
        try {
            await topicRef.collection('drafts').doc('current').delete();
        } catch (draftDeleteErr) {
            console.warn("Could not clear draft doc after publish:", draftDeleteErr);
        }

        // 4) Static senkron + önbellek tazeleme
        await syncPublishedSideEffects({
            safeTopicId,
            plainSteps,
            sourceText,
            htmlContent,
            courseId,
            unitId,
            topicId,
            changedHtml: htmlContent !== undefined,
            changedSource: sourceText !== undefined,
        });

        return { success: true, publishedAt: savedAt };
    } catch (error: any) {
        console.error("Error publishing topic content:", error);
        return { success: false, error: "İçerik yayınlanırken bir hata oluştu." };
    }
}

/** Yayınlanmış içerik sürüm geçmişini (meta veri) listeler. */
export async function listTopicHistory({
    courseId,
    unitId,
    topicId,
}: {
    courseId: string;
    unitId: string;
    topicId: string;
}) {
    try {
        await requireTeacher();
        const { topicRef } = getTopicRef(courseId, unitId, topicId);
        const snap = await topicRef.collection('contentHistory').orderBy('archivedAt', 'desc').limit(MAX_HISTORY_ENTRIES).get();
        const entries = snap.docs.map(docSnap => {
            const data = docSnap.data() as any;
            return {
                id: docSnap.id,
                savedAt: toIsoString(data.publishedAt) || toIsoString(data.savedAt),
                archivedAt: toIsoString(data.archivedAt) || toIsoString(data.savedAt),
                stepCount: Number(data.stepCount) || (Array.isArray(data.steps) ? data.steps.length : 0),
                title: String(data.title || ''),
                publishedBy: data.publishedBy?.name || data.publishedBy?.email || null,
                hasSourceText: !!data.sourceText,
                hasHtmlContent: !!data.htmlContent,
            };
        });
        return { success: true, entries };
    } catch (error: any) {
        console.error("Error listing topic history:", error);
        return { success: false, entries: [], error: "Sürüm geçmişi yüklenemedi." };
    }
}

/** Sürüm geçmişindeki tek bir kaydın içeriğini döndürür (taslağa geri yüklemek için). */
export async function getTopicHistoryEntry({
    courseId,
    unitId,
    topicId,
    entryId,
}: {
    courseId: string;
    unitId: string;
    topicId: string;
    entryId: string;
}) {
    try {
        await requireTeacher();
        if (!entryId || !/^[A-Za-z0-9_-]+$/.test(entryId)) {
            return { success: false, error: "Geçersiz sürüm kaydı." };
        }
        const { topicRef } = getTopicRef(courseId, unitId, topicId);
        const snap = await topicRef.collection('contentHistory').doc(entryId).get();
        if (!snap.exists) {
            return { success: false, error: "Sürüm bulunamadı." };
        }
        const data = snap.data() as any;
        return {
            success: true,
            entry: {
                steps: Array.isArray(data.steps) ? data.steps : [],
                sourceText: typeof data.sourceText === 'string' ? data.sourceText : '',
                htmlContent: typeof data.htmlContent === 'string' ? data.htmlContent : '',
                savedAt: toIsoString(data.publishedAt) || toIsoString(data.savedAt),
            },
        };
    } catch (error: any) {
        console.error("Error reading topic history entry:", error);
        return { success: false, error: "Sürüm içeriği yüklenemedi." };
    }
}

export type TopicEditorContext = {
    title: string;
    courseName: string;
    unitName: string;
    steps: LessonStep[];
    sourceText: string;
    htmlContent: string;
};

function findTopicPathInManifest(manifest: any, courseId: string, unitId: string, topicId: string) {
    for (const g of manifest?.classGroups || []) {
        for (const c of g.courses || []) {
            if (c.id !== courseId) continue;
            for (const u of c.units || []) {
                if (u.id !== unitId) continue;
                const t = (u.topics || []).find((x: any) => x.id === topicId);
                return {
                    courseName: String(c.title || ''),
                    unitName: String(u.title || ''),
                    topicTitle: String(t?.title || ''),
                    found: Boolean(t),
                };
            }
        }
    }
    return null;
}

/**
 * İçerik düzenleme (konu) sayfası bağlamını statik-first döner.
 * Statik senkronizasyon sağlıklıyken 0 Firestore okuması yapar.
 */
export async function getTopicEditorContextAction(params: {
    courseId: string;
    unitId: string;
    topicId: string;
}): Promise<{ success: boolean; context?: TopicEditorContext; error?: string }> {
    const { courseId, unitId, topicId } = params;
    if (!courseId || !unitId || !topicId) {
        return { success: false, error: 'Eksik bilgi.' };
    }

    await ensureContainerCurriculumFresh().catch(() => false);
    const syncHealthy = isStaticCurriculumSyncHealthy();

    let title = '';
    let courseName = '';
    let unitName = '';
    let steps: LessonStep[] = [];
    let sourceText = '';
    let htmlContent = '';
    let staticFound = false;

    try {
        const [manifest, flow, sourceTexts, html] = await Promise.all([
            readCurriculumManifestCached(),
            readCurriculumJsonCached<any[]>(`flows/${topicId}.json`),
            readCurriculumJsonCached<{ topics?: Record<string, string> }>('source-texts.json'),
            readCurriculumTextCached(`ozetler/${topicId}.html`),
        ]);

        const manifestPath = findTopicPathInManifest(manifest, courseId, unitId, topicId);
        if (manifestPath) {
            courseName = manifestPath.courseName;
            unitName = manifestPath.unitName;
            title = manifestPath.topicTitle;
            if (manifestPath.found) staticFound = true;
        }
        if (Array.isArray(flow)) {
            steps = flow as LessonStep[];
            if (flow.length > 0) staticFound = true;
        }
        sourceText = sourceTexts?.topics?.[topicId] || '';
        if (sourceText) staticFound = true;
        htmlContent = html || '';
        if (htmlContent) staticFound = true;
    } catch (error) {
        console.warn('getTopicEditorContextAction static read warning:', error);
    }

    if (staticFound && syncHealthy) {
        return {
            success: true,
            context: { title, courseName, unitName, steps, sourceText, htmlContent },
        };
    }

    // Firestore fallback (yalnızca statik veri yoksa veya senkronizasyon sağlıksızsa)
    try {
        const adminDb = getAdminDb();
        const topicSnap = await adminDb
            .collection('courses').doc(courseId)
            .collection('units').doc(unitId)
            .collection('topics')
            .select('title', 'steps', 'sourceText', 'htmlContent')
            .where(FieldPath.documentId(), '==', topicId)
            .limit(1)
            .get();
        const topicData: any = topicSnap.docs[0]?.exists
            ? serializeFirestoreData(topicSnap.docs[0].data() as any)
            : null;

        try {
            const unitSnap = await adminDb
                .collection('courses').doc(courseId)
                .collection('units')
                .select('title')
                .where(FieldPath.documentId(), '==', unitId)
                .limit(1)
                .get();
            if (unitSnap.docs[0]?.exists) unitName = unitName || String((unitSnap.docs[0].data() as any)?.title || '');
        } catch {}
        try {
            const courseSnap = await adminDb
                .collection('courses')
                .select('title')
                .where(FieldPath.documentId(), '==', courseId)
                .limit(1)
                .get();
            if (courseSnap.docs[0]?.exists) courseName = courseName || String((courseSnap.docs[0].data() as any)?.title || '');
        } catch {}

        if (topicData) {
            title = title || String(topicData.title || '');
            if (steps.length === 0 && Array.isArray(topicData.steps)) steps = topicData.steps;
            if (!sourceText && topicData.sourceText) sourceText = String(topicData.sourceText);
            if (!htmlContent && topicData.htmlContent) htmlContent = String(topicData.htmlContent);
            return {
                success: true,
                context: { title, courseName, unitName, steps, sourceText, htmlContent },
            };
        }
    } catch (error) {
        console.warn('getTopicEditorContextAction Firestore fallback warning:', error);
    }

    if (staticFound) {
        return {
            success: true,
            context: { title, courseName, unitName, steps, sourceText, htmlContent },
        };
    }
    return { success: false, error: 'Konu bulunamadı.' };
}
