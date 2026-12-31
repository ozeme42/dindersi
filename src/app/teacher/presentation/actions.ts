'use server';

import type { LessonStep } from '@/lib/types';
import { getAdminDb } from '@/lib/firebase-admin';
import { FieldPath } from 'firebase-admin/firestore';
import {
    ensureContainerCurriculumFresh,
    isStaticCurriculumSyncHealthy,
    readCurriculumJsonCached,
    readCurriculumManifestCached,
} from '@/lib/live-curriculum-sync';
import { serializeFirestoreData } from '@/lib/server-auth';

function findTitleInManifest(manifest: any, targetId: string): string {
    for (const g of manifest?.classGroups || []) {
        for (const c of g.courses || []) {
            for (const u of c.units || []) {
                if (u.id === targetId && u.title) return u.title;
                for (const t of u.topics || []) {
                    if (t.id === targetId && t.title) return t.title;
                }
            }
        }
    }
    return '';
}

function findUnitTopicIdsInManifest(manifest: any, unitId: string): string[] {
    for (const g of manifest?.classGroups || []) {
        for (const c of g.courses || []) {
            for (const u of c.units || []) {
                if (u.id === unitId) {
                    return (u.topics || []).map((t: any) => t.id).filter(Boolean);
                }
            }
        }
    }
    return [];
}

/**
 * Sunum sayfası için akış adımlarını statik-first (manifest + flows JSON + source-texts)
 * döner. Statik senkronizasyon sağlıklıyken 0 Firestore okuması yapar.
 */
export async function getPresentationContentAction(params: {
    courseId: string;
    unitId: string;
    topicId?: string | null;
    fallbackTitle?: string | null;
}): Promise<{ id: string; title: string; steps: LessonStep[]; sourceText: string } | null> {
    const { courseId, unitId } = params;
    const topicId = params.topicId || null;
    if (!courseId || !unitId) return null;

    await ensureContainerCurriculumFresh().catch(() => false);
    const targetId = topicId || unitId;
    let loadedTitle = params.fallbackTitle || (topicId ? 'Konu Sunumu' : 'Ünite Sunumu');
    let loadedSourceText = '';
    let steps: LessonStep[] = [];

    try {
        const [manifest, sourceTexts, directFlow] = await Promise.all([
            readCurriculumManifestCached(),
            readCurriculumJsonCached<{ topics?: Record<string, string>; units?: Record<string, string> }>('source-texts.json'),
            readCurriculumJsonCached<any[]>(`flows/${targetId}.json`),
        ]);

        const manifestTitle = findTitleInManifest(manifest, targetId);
        if (manifestTitle) loadedTitle = manifestTitle;
        loadedSourceText = (topicId ? sourceTexts?.topics?.[topicId] : sourceTexts?.units?.[unitId]) || '';
        if (Array.isArray(directFlow) && directFlow.length > 0) {
            steps = directFlow as LessonStep[];
        }

        if (steps.length === 0 && !topicId) {
            const topicIds = findUnitTopicIdsInManifest(manifest, unitId);
            if (topicIds.length > 0) {
                const flows = await Promise.all(
                    topicIds.map((id) => readCurriculumJsonCached<any[]>(`flows/${id}.json`))
                );
                steps = flows.flatMap((f) => (Array.isArray(f) ? f : [])) as LessonStep[];
            }
        }

        if (steps.length > 0 && isStaticCurriculumSyncHealthy()) {
            return { id: targetId, title: loadedTitle, steps, sourceText: loadedSourceText };
        }
    } catch (error) {
        console.warn('getPresentationContentAction static read warning:', error);
    }

    // Firestore fallback (statik dosya yoksa veya senkronizasyon sağlıksızsa)
    try {
        const adminDb = getAdminDb();
        const courseRef = adminDb.collection('courses').doc(courseId);
        if (topicId) {
            const snap = await adminDb
                .collection(`courses/${courseId}/units/${unitId}/topics`)
                .select('title', 'steps', 'sourceText')
                .where(FieldPath.documentId(), '==', topicId)
                .limit(1)
                .get();
            const data = snap.docs[0]?.exists ? (serializeFirestoreData(snap.docs[0].data() as any) as any) : null;
            if (data) {
                if (data.title) loadedTitle = data.title;
                loadedSourceText = data.sourceText || loadedSourceText;
                if (Array.isArray(data.steps) && data.steps.length > 0) steps = data.steps;
            }
        } else {
            const snap = await adminDb
                .collection(`courses/${courseId}/units`)
                .select('title', 'steps', 'sourceText')
                .where(FieldPath.documentId(), '==', unitId)
                .limit(1)
                .get();
            const data = snap.docs[0]?.exists ? (serializeFirestoreData(snap.docs[0].data() as any) as any) : null;
            if (data) {
                if (data.title) loadedTitle = data.title;
                loadedSourceText = data.sourceText || loadedSourceText;
                if (Array.isArray(data.steps) && data.steps.length > 0) steps = data.steps;
            }
            if (steps.length === 0) {
                const topicsSnap = await courseRef
                    .collection('units').doc(unitId)
                    .collection('topics')
                    .select('steps', 'order', 'title')
                    .orderBy('title')
                    .get();
                steps = topicsSnap.docs.flatMap((d) => (serializeFirestoreData(d.data() as any)?.steps || [])) as LessonStep[];
            }
        }
        if (steps.length > 0) {
            return { id: targetId, title: loadedTitle, steps, sourceText: loadedSourceText };
        }
    } catch (error) {
        console.warn('getPresentationContentAction Firestore fallback warning:', error);
    }

    if (steps.length > 0) {
        return { id: targetId, title: loadedTitle, steps, sourceText: loadedSourceText };
    }

    return null;
}
