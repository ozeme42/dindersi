
'use server';

import { unstable_noStore as noStore } from 'next/cache';
import { getRegisteredStudioItemsForGame } from '@/lib/quiz-actions';
import { prepareStudioDefinitionPairs, shuffleArray } from '@/lib/studio-game-helpers';
import { submitStandardGameScore, type GameMissionOptions, type SubmitGameScoreResult } from '@/lib/game-score-server';

export type MatchingPair = {
    id: string;
    type: 'term' | 'definition';
    content: string;
    pairId: string;
};

export async function getEslestirmeAction(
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

        const uniquePairs = prepareStudioDefinitionPairs(studio.conceptDefinitions, {
            minTermLength: 2,
            maxTermLength: 40,
            cleanClue: true,
        });

        if (uniquePairs.length < 2) {
            return {
                error: "Eşleştirme oynamak için bu konuda Kavram ve Notlar Stüdyosu'na kayıtlı en az 2 kavram ve tanım bulunmalıdır.",
                pairs: null,
            };
        }

        const selectedItems = shuffleArray(uniquePairs).slice(0, 20);
        const gamePairs: MatchingPair[] = [];
        selectedItems.forEach((item, index) => {
            const pairId = `pair-${index}`;
            gamePairs.push({ id: `term-${index}`, type: 'term', content: item.term, pairId });
            gamePairs.push({ id: `def-${index}`, type: 'definition', content: item.definition, pairId });
        });

        return { pairs: JSON.parse(JSON.stringify(shuffleArray(gamePairs))) };

    } catch (error: any) {
        console.error("Server Action Error (getEslestirmeAction):", error);
        return { error: "Oyun verileri alınırken teknik bir hata oluştu.", pairs: null };
    }
}

export async function submitEslestirmeScoreAction(
    userId: string | null, 
    score: number, 
    context: string,
    mission?: GameMissionOptions
): Promise<SubmitGameScoreResult> {
    return submitStandardGameScore({
        userId,
        score,
        context,
        gameType: 'Eşleştirme',
        matchGameTypes: ['Eşleştirme', 'eslestirme', 'Kavram Eşleştirme'],
        missionGameType: 'eslestirme',
        maxScore: 300,
        maxAttempts: 10,
        ...mission,
    });
}
