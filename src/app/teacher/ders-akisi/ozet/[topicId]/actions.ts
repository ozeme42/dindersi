'use server';

import type { ActivityItem, Topic } from '@/lib/types';
import { getAdminDb } from '@/lib/firebase-admin';
import { FieldPath } from 'firebase-admin/firestore';
import {
    ensureContainerCurriculumFresh,
    isStaticCurriculumSyncHealthy,
    readCurriculumJsonCached,
    readCurriculumManifestCached,
} from '@/lib/live-curriculum-sync';
import { getYazilacaklarContent } from '@/app/student/yazilacaklar/actions';
import { getTopicActivityItemsAction } from '@/app/teacher/activity-data/actions';
import { getTopicSourceTextAction } from '@/app/teacher/source-texts/actions';

function findTopicTitleInManifest(manifest: any, topicId: string): string {
    for (const g of manifest?.classGroups || []) {
        for (const c of g.courses || []) {
            for (const u of c.units || []) {
                for (const t of u.topics || []) {
                    if (t.id === topicId) return t.title || '';
                }
            }
        }
    }
    return '';
}

/**
 * Ders akışı özet/yazılacaklar düzenleme sayfası için konu bağlamını sunucudan döner.
 * Statik-first (manifest + source-texts + flows + activityItems + yazilacaklar JSON):
 * senkronizasyon sağlıklıyken 0 Firestore okuması yapar.
 */
export async function getDersAkisiOzetDataAction(params: {
    courseId: string;
    unitId: string;
    topicId: string;
}): Promise<{
    topic: Topic | null;
    definitions: ActivityItem[];
    notes: string[];
    error?: string;
}> {
    const { courseId, unitId, topicId } = params;
    if (!courseId || !unitId || !topicId) {
        return { topic: null, definitions: [], notes: [], error: 'Eksik bilgi: Gerekli konu detayları bulunamadı.' };
    }

    await ensureContainerCurriculumFresh().catch(() => false);
    try {
        const [manifest, sourceText, activityItems, yazilacaklar, staticSteps] = await Promise.all([
            readCurriculumManifestCached(),
            getTopicSourceTextAction({ courseId, unitId, topicId }),
            getTopicActivityItemsAction(topicId),
            getYazilacaklarContent(courseId, unitId, topicId).catch(() => null),
            readCurriculumJsonCached<any[]>(`flows/${topicId}.json`),
        ]);

        const manifestTitle = findTopicTitleInManifest(manifest, topicId);
        const title = yazilacaklar?.title || manifestTitle || '';
        const notes = yazilacaklar?.data?.notes || [];
        let definitions = activityItems.filter((item) => item.type === 'definition');

        if (definitions.length === 0 && yazilacaklar?.data?.conceptDefinitions?.length) {
            definitions = yazilacaklar.data.conceptDefinitions.map((cd, idx) => ({
                id: `static-def-${idx}`,
                type: 'definition',
                content: { term: cd.concept, definition: cd.definition },
                topicId,
                courseId,
                unitId,
            })) as ActivityItem[];
        }

        let steps: any[] = Array.isArray(staticSteps) ? staticSteps : [];
        if (steps.length === 0 && !isStaticCurriculumSyncHealthy()) {
            try {
                const adminDb = getAdminDb();
                const snap = await adminDb
                    .collection(`courses/${courseId}/units/${unitId}/topics`)
                    .select('steps')
                    .where(FieldPath.documentId(), '==', topicId)
                    .limit(1)
                    .get();
                const rawSteps = (snap.docs[0]?.data() as any)?.steps;
                if (Array.isArray(rawSteps)) steps = rawSteps;
            } catch {}
        }

        const hasAny = Boolean(title) || notes.length > 0 || definitions.length > 0 || Boolean(sourceText) || steps.length > 0;
        if (!hasAny) {
            return { topic: null, definitions: [], notes: [], error: 'Konu bulunamadı.' };
        }

        return {
            topic: {
                id: topicId,
                title: title || 'Ders Özeti',
                courseId,
                unitId,
                sourceText,
                steps,
                writingContent: { notes, conceptDefinitions: [] },
            } as Topic,
            definitions,
            notes,
        };
    } catch (error) {
        console.warn('getDersAkisiOzetDataAction warning:', error);
        return { topic: null, definitions: [], notes: [], error: 'İçerik alınırken bir hata oluştu.' };
    }
}
