'use server';

import { unstable_noStore as noStore } from 'next/cache';
import { getRegisteredStudioItemsForGame } from '@/lib/quiz-actions';
import { prepareStudioDefinitionPairs, shuffleArray } from '@/lib/studio-game-helpers';
import { submitStandardGameScore } from '@/lib/game-score-server';

export type MatchingPair = {
    id: string;
    type: 'term' | 'definition';
    content: string;
    pairId: string;
};

export async function getHafizaKartlariAction(
    { topicId, courseId, unitId }: { topicId?: string; courseId?: string, unitId?: string }
): Promise<{ pairs: MatchingPair[] | null; error?: string }> {
    noStore();
    try {
        const effectiveTopicId = (topicId && topicId !== unitId && topicId !== 'preview-topic' && topicId !== 'unit-flow' && topicId !== 'all')
            ? topicId
            : undefined;

        const studio = await getRegisteredStudioItemsForGame({
            courseId,
            unitId,
            topicId: effectiveTopicId,
        });

        const validPairs = prepareStudioDefinitionPairs(studio.conceptDefinitions, {
            minTermLength: 2,
            maxTermLength: 40,
            cleanClue: true,
        });

        if (validPairs.length < 2) {
            return {
                error: "Hafıza Kartları oynamak için bu konuda Kavram ve Notlar Stüdyosu'na kayıtlı en az 2 kavram ve tanım bulunmalıdır.",
                pairs: null,
            };
        }

        const selectedPairs = shuffleArray(validPairs).slice(0, 20);
        const gamePairs: MatchingPair[] = [];

        selectedPairs.forEach((pair, index) => {
            const pairId = `pair-${index}`;
            gamePairs.push({ id: `term-${index}`, type: 'term', content: pair.term, pairId });
            gamePairs.push({ id: `def-${index}`, type: 'definition', content: pair.definition, pairId });
        });

        return { pairs: JSON.parse(JSON.stringify(shuffleArray(gamePairs))) };

    } catch (error: any) {
        console.error("Server Action Error (getHafizaKartlariAction):", error);
        return { error: "Oyun verileri alınırken teknik bir hata oluştu.", pairs: null };
    }
}

export async function submitHafizaKartlariScoreAction(
    userId: string | null,
    score: number,
    context: string
): Promise<{ success: boolean; error?: string }> {
    const result = await submitStandardGameScore({
        userId,
        score,
        context,
        gameType: 'Hafıza Kartları',
        maxScore: Math.max(0, Number(score) || 0),
    });
    if (!result.success) {
        return {
            success: false,
            error: result.limitReached
                ? `Bu etkinlikten daha fazla puan kazanamazsınız. Lütfen farklı bir konu seçin.`
                : result.error,
        };
    }
    return { success: true };
}
