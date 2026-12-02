'use server';

import { unstable_noStore as noStore } from 'next/cache';
import { submitStandardGameScore, type GameMissionOptions, type SubmitGameScoreResult } from '@/lib/game-score-server';
import { getRegisteredStudioItemsForGame } from '@/lib/quiz-actions';
import {
  cleanStudioTermForWordGame,
  prepareStudioDefinitionPairs,
  shuffleArray,
} from '@/lib/studio-game-helpers';

export type HangmanData = {
    word: string;
    hint: string;
};

export async function getAdamAsmacaAction(
    { topicId, courseId, unitId }: { topicId?: string; courseId?: string, unitId?: string }
): Promise<{ data: HangmanData[] | null; error?: string }> {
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

        const pairs = prepareStudioDefinitionPairs(studio.conceptDefinitions, {
            minTermLength: 3,
            maxTermLength: 38,
            cleanTermForTyping: false,
            cleanClue: true,
        });

        const turkishAlphabetRegex = /^[A-ZÇĞİÖŞÜ]+( [A-ZÇĞİÖŞÜ]+)*$/;
        const validWords: HangmanData[] = [];
        const seenWords = new Set<string>();

        for (const pair of pairs) {
            const upperTerm = cleanStudioTermForWordGame(pair.term, { removeSpaces: false, uppercase: true });
            const lettersOnly = upperTerm.replace(/\s+/g, '');

            if (
                lettersOnly.length >= 3 &&
                upperTerm.length <= 38 &&
                turkishAlphabetRegex.test(upperTerm) &&
                !seenWords.has(upperTerm)
            ) {
                seenWords.add(upperTerm);
                validWords.push({ word: upperTerm, hint: pair.definition });
            }
        }

        if (validWords.length < 2) {
            return {
                error: "Adam Asmaca oynamak için bu konuda Kavram ve Notlar Stüdyosu'na kayıtlı en az 2 kavram tanımı bulunmalıdır.",
                data: null,
            };
        }

        const shuffled = shuffleArray(validWords);
        return { data: JSON.parse(JSON.stringify(shuffled.slice(0, 15))) };

    } catch (error: any) {
        console.error("Server Action Error (getAdamAsmacaAction):", error);
        return { error: "Oyun verileri alınırken teknik bir hata oluştu.", data: null };
    }
}

export async function submitAdamAsmacaScoreAction(
    userId: string | null,
    score: number,
    context: string,
    mission?: GameMissionOptions
): Promise<SubmitGameScoreResult> {
    return submitStandardGameScore({
        userId,
        score,
        context,
        gameType: 'Adam Asmaca',
        matchGameTypes: ['Adam Asmaca', 'adam-asmaca'],
        missionGameType: 'adam-asmaca',
        maxScore: 300,
        maxAttempts: 10,
        ...mission,
    });
}
