'use server';

import type { ActivityItem, Question } from '@/lib/types';
import { getAdminDb } from '@/lib/firebase-admin';
import { serializeFirestoreData } from '@/lib/server-auth';
import {
    ensureContainerCurriculumFresh,
    isStaticCurriculumSyncHealthy,
    readCurriculumJsonCached,
    readCurriculumManifestCached,
} from '@/lib/live-curriculum-sync';
import { getTopicActivityItemsAction } from '@/app/teacher/activity-data/actions';
import { getTopicQuestionsAction } from '@/app/teacher/questions/actions';
import { getYazilacaklarContent } from '@/app/student/yazilacaklar/actions';

function findUnitTopicIds(manifest: any, unitId: string): string[] {
    for (const g of manifest?.classGroups || []) {
        for (const c of g.courses || []) {
            for (const u of c.units || []) {
                if (u.id === unitId) return (u.topics || []).map((t: any) => t.id).filter(Boolean);
            }
        }
    }
    return [];
}

/**
 * Kayıtlı varlıklar çekmecesi için kavram/cümle/soru verisini sunucudan döner.
 * Statik-first: senkronizasyon sağlıklıyken 0 Firestore okuması yapar.
 */
export async function getRegisteredAssetsAction(params: {
    courseId?: string | null;
    unitId?: string | null;
    topicId?: string | null;
}): Promise<{
    concepts: { id: string; concept: string; definition: string }[];
    sentences: { id: string; correctSentence: string }[];
    questions: Question[];
}> {
    const courseId = params.courseId || '';
    const unitId = params.unitId || '';
    const topicId = params.topicId || '';
    await ensureContainerCurriculumFresh().catch(() => false);
    const manifest = await readCurriculumManifestCached();
    const syncHealthy = isStaticCurriculumSyncHealthy();

    let rawItems: ActivityItem[] = [];
    let questions: Question[] = [];

    if (topicId) {
        const [items, qs] = await Promise.all([
            getTopicActivityItemsAction(topicId),
            getTopicQuestionsAction(topicId),
        ]);
        rawItems = items;
        questions = qs;
    } else if (unitId) {
        const topicIds = findUnitTopicIds(manifest, unitId);
        if (topicIds.length > 0) {
            const results = await Promise.all(
                topicIds.map(async (id) => ({
                    items: await getTopicActivityItemsAction(id),
                    questions: await getTopicQuestionsAction(id),
                }))
            );
            rawItems = results.flatMap((r) => r.items);
            questions = results.flatMap((r) => r.questions);
        }
        if (rawItems.length === 0 && questions.length === 0 && !syncHealthy) {
            try {
                const adminDb = getAdminDb();
                const [actSnap, qSnap] = await Promise.all([
                    adminDb.collection('activityItems').where('unitId', '==', unitId).limit(100).get(),
                    adminDb.collection('questions').where('unitId', '==', unitId).limit(100).get(),
                ]);
                rawItems = actSnap.docs.map((d) => ({
                    id: d.id,
                    ...(serializeFirestoreData(d.data() as any) as any),
                })) as ActivityItem[];
                questions = qSnap.docs.map((d) => ({
                    id: d.id,
                    ...(serializeFirestoreData(d.data() as any) as any),
                })) as Question[];
            } catch (err) {
                console.warn('getRegisteredAssetsAction unit fallback warning:', err);
            }
        }
    }

    const loadedConcepts: { id: string; concept: string; definition: string }[] = [];
    const loadedSentences: { id: string; correctSentence: string }[] = [];

    const addConcept = (id: string, term: any, def: any) => {
        const concept = String(term || '').trim();
        if (!concept) return;
        if (loadedConcepts.some((c) => c.concept.toLowerCase() === concept.toLowerCase())) return;
        loadedConcepts.push({ id, concept, definition: def ? String(def).trim() : '' });
    };

    for (const item of rawItems) {
        if (item.type === 'definition' || item.type === 'concept') {
            const content: any = item.content || {};
            const term = content.term || content.concept || content.text || (item as any).term || (item as any).concept || (item as any).title || '';
            const def = content.definition || (item as any).definition || '';
            addConcept(item.id, term, def);
        } else if (item.type === 'sentence') {
            const original = String(item.content?.text || '').trim();
            if (original && !loadedSentences.some((s) => s.correctSentence === original)) {
                loadedSentences.push({ id: item.id, correctSentence: original });
            }
        }
    }

    // Eksik kavram/cümleler için yazılacaklar içeriği (statik-first)
    if ((loadedConcepts.length === 0 || loadedSentences.length === 0) && topicId) {
        try {
            if (!courseId || !unitId) {
                const yaz = await readCurriculumJsonCached<any>(`yazilacaklar/${topicId}.json`);
                if (Array.isArray(yaz?.conceptDefinitions)) {
                    yaz.conceptDefinitions.forEach((cd: any, idx: number) =>
                        addConcept(`yaz-def-${idx}`, cd?.concept || cd?.term, cd?.definition || cd?.meaning)
                    );
                }
                if (Array.isArray(yaz?.notes)) {
                    yaz.notes.forEach((note: any, idx: number) => {
                        const clean = typeof note === 'string' ? note.replace(/^\d+[\.\)]\s*/, '').trim() : '';
                        if (clean && !loadedSentences.some((s) => s.correctSentence === clean)) {
                            loadedSentences.push({ id: `yaz-note-${idx}`, correctSentence: clean });
                        }
                    });
                }
            } else {
                const yazResult = await getYazilacaklarContent(courseId, unitId, topicId).catch(() => null);
                (yazResult?.data?.conceptDefinitions || []).forEach((cd, idx) =>
                    addConcept(`yaz-def-${idx}`, cd.concept, cd.definition)
                );
                (yazResult?.data?.notes || []).forEach((note, idx) => {
                    const clean = typeof note === 'string' ? note.replace(/^\d+[\.\)]\s*/, '').trim() : '';
                    if (clean && !loadedSentences.some((s) => s.correctSentence === clean)) {
                        loadedSentences.push({ id: `yaz-note-${idx}`, correctSentence: clean });
                    }
                });
            }
        } catch (e) {
            console.warn('getRegisteredAssetsAction yazilacaklar fallback warning:', e);
        }
    }

    return { concepts: loadedConcepts, sentences: loadedSentences, questions };
}
