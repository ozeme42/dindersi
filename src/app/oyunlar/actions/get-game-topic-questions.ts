'use server';

import { unstable_noStore as noStore } from 'next/cache';
import { FieldPath } from 'firebase-admin/firestore';
import { getAdminDb } from '@/lib/firebase-admin';
import {
    ensureContainerCurriculumFresh,
    isStaticCurriculumSyncHealthy,
    readCurriculumManifestCached,
} from '@/lib/live-curriculum-sync';
import { getRegisteredStudioItemsForGame } from '@/lib/quiz-actions';
import { pickStudioDistractors, prepareStudioDefinitionPairs, shuffleArray } from '@/lib/studio-game-helpers';
import type { MiniGameQuestion } from '@/lib/types';

export type GetGameTopicQuestionsInput = {
    courseId?: string;
    unitId?: string;
    topicId?: string;
    preferConceptsFirst?: boolean;
};

export type GetGameTopicQuestionsOutput = {
    questions: MiniGameQuestion[];
    topicTitle: string;
    error?: string;
};

/**
 * Resolves a human-readable topic title from Firestore metadata without reading slide steps.
 */
async function resolveTopicTitle(topicId?: string): Promise<string> {
    if (!topicId || topicId === 'all' || topicId === 'unit-flow' || topicId === 'preview-topic') {
        return '';
    }
    // 1. Statik manifest (sunucu RAM/mtime önbelleği, 0 Firestore okuması)
    try {
        await ensureContainerCurriculumFresh().catch(() => false);
        const manifest = await readCurriculumManifestCached();
        for (const group of manifest?.classGroups || []) {
            for (const course of group.courses || []) {
                for (const unit of course.units || []) {
                    const topic = (unit.topics || []).find((t: any) => t.id === topicId);
                    if (topic && typeof topic.title === 'string' && topic.title.trim()) {
                        return topic.title.trim();
                    }
                }
            }
        }
        if (isStaticCurriculumSyncHealthy()) {
            return '';
        }
    } catch {
        // devam: Admin fallback
    }
    // 2. Admin SDK fallback: yalnızca `title` alanını seç (select) — belgeyi tamamen okumaz.
    try {
        const adminDb = getAdminDb();
        const snap = await adminDb
            .collection('topics')
            .select('title')
            .where(FieldPath.documentId(), '==', topicId)
            .limit(1)
            .get();
        if (!snap.empty) {
            const title = snap.docs[0].get('title');
            if (typeof title === 'string' && title.trim()) {
                return title.trim();
            }
        }
    } catch {
        // Fallback smoothly if Firestore is offline during static export/local mode
    }
    return '';
}

export async function getGameTopicQuestions(
    input: GetGameTopicQuestionsInput
): Promise<GetGameTopicQuestionsOutput> {
    noStore();
    const { courseId, unitId, topicId } = input;
    const effectiveTopicId = (topicId && topicId !== 'all' && topicId !== 'unit-flow' && topicId !== 'preview-topic' && topicId !== unitId)
        ? topicId
        : undefined;

    try {
        const [studio, resolvedTitle] = await Promise.all([
            getRegisteredStudioItemsForGame({ courseId, unitId, topicId: effectiveTopicId }),
            resolveTopicTitle(effectiveTopicId),
        ]);

        const topicTitle = resolvedTitle || 'Kavram Etkinliği';
        const pairs = prepareStudioDefinitionPairs(studio.conceptDefinitions, {
            minTermLength: 2,
            maxTermLength: 40,
            cleanClue: true,
        });

        if (pairs.length < 2) {
            return {
                questions: [],
                topicTitle,
                error: "Bu konu için Kavram ve Notlar Stüdyosu'nda kayıtlı en az 2 kavram ve tanım bulunmalıdır.",
            };
        }

        const distractorPool = [...new Set([...pairs.map(p => p.term), ...studio.concepts])];
        const formatted: MiniGameQuestion[] = shuffleArray(pairs)
            .slice(0, 30)
            .map((pair, idx) => {
                const distractors = pickStudioDistractors(pair.term, distractorPool, 3);
                const options = shuffleArray([pair.term, ...distractors]);
                const correctAnswerIndex = Math.max(0, options.indexOf(pair.term));
                return {
                    id: `studio-pair-${idx + 1}`,
                    question: pair.definition,
                    options,
                    correctAnswerIndex,
                    explanation: pair.definition,
                };
            });

        return {
            questions: JSON.parse(JSON.stringify(formatted)),
            topicTitle,
        };
    } catch (err: any) {
        console.error("getGameTopicQuestions Error:", err);
        return {
            questions: [],
            topicTitle: 'Oyun',
            error: err?.message || 'Sorular yüklenirken bir hata oluştu.',
        };
    }
}
