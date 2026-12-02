'use server';

import { db } from "@/lib/firebase";
import {
  doc,
  updateDoc,
  increment,
  collection,
  addDoc,
  serverTimestamp,
  writeBatch,
  query,
  where,
  getDocs,
  getCountFromServer,
  limit
} from 'firebase/firestore';
import { unstable_noStore as noStore } from 'next/cache';
import { getRegisteredStudioItemsForGame } from '@/lib/quiz-actions';
import { pickStudioDistractors, prepareStudioDefinitionPairs, shuffleArray } from '@/lib/studio-game-helpers';
import { submitStandardGameScore, type GameMissionOptions, type SubmitGameScoreResult } from '@/lib/game-score-server';

export type HitTheTargetRound = {
    definition: string;
    target: string;
    words: string[];
};

const MAX_ATTEMPTS_PER_CONTEXT = 10;

export async function getHitTheTargetAction(
    { courseId, unitId, topicId }: { courseId?: string; unitId?: string; topicId?: string; }
): Promise<{ data: HitTheTargetRound[] | null; error?: string }> {
    noStore();
    try {
        const effectiveTopicId = (topicId && topicId !== unitId && topicId !== 'preview-topic' && topicId !== 'unit-flow' && topicId !== 'all') ? topicId : undefined;

        const studio = await getRegisteredStudioItemsForGame({
            courseId,
            unitId,
            topicId: effectiveTopicId,
        });

        const pairs = prepareStudioDefinitionPairs(studio.conceptDefinitions, {
            minTermLength: 2,
            maxTermLength: 35,
            cleanClue: true,
        });

        const distractorPool = [...new Set([...pairs.map(p => p.term), ...studio.concepts])];
        const shuffled = shuffleArray(pairs);
        const rounds: HitTheTargetRound[] = [];

        for (const targetDef of shuffled) {
            const decoys = pickStudioDistractors(targetDef.term, distractorPool, 3);
            if (decoys.length === 0) continue;

            rounds.push({
                definition: targetDef.definition,
                target: targetDef.term,
                words: shuffleArray([targetDef.term, ...decoys]),
            });
        }

        if (pairs.length < 2 || rounds.length < 2) {
            return { error: "Hedefi Vur oynamak için bu konuda Kavram ve Notlar Stüdyosu'na kayıtlı en az 2 kavram ve tanım bulunmalıdır.", data: null };
        }

        const finalRounds = rounds.slice(0, 10);

        return { data: JSON.parse(JSON.stringify(finalRounds)) };

    } catch (error: any) {
        console.error("Server Action Error (getHitTheTargetAction):", error);
        return { error: "Oyun verileri alınırken teknik bir hata oluştu.", data: null };
    }
}

export async function submitHitTheTargetScoreAction(
    userId: string | null,
    score: number,
    context: string,
    mission?: GameMissionOptions
): Promise<SubmitGameScoreResult> {
    return submitStandardGameScore({
        userId,
        score,
        context,
        gameType: 'Hedefi Vur',
        matchGameTypes: ['Hedefi Vur', 'hedefi-vur'],
        missionGameType: 'hedefi-vur',
        maxScore: 200,
        maxAttempts: MAX_ATTEMPTS_PER_CONTEXT,
        ...mission,
    });
}
