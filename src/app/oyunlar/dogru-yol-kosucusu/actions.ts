
'use server';

import { db } from "@/lib/firebase";
import { collection, query, where, getDocs, limit, doc, writeBatch, serverTimestamp, increment, getCountFromServer } from "firebase/firestore";
import type { ActivityItem } from "@/lib/types";
import { unstable_noStore as noStore } from 'next/cache';
import { getRegisteredStudioItemsForGame } from '@/lib/quiz-actions';
import { pickStudioDistractors, prepareStudioDefinitionPairs, shuffleArray } from '@/lib/studio-game-helpers';
import { submitStandardGameScore, type SubmitGameScoreResult } from '@/lib/game-score-server';

export type DogruYolQuestion = {
    q: string;
    correct: string;
    wrong: string;
}

export async function getDogruYolKosucusuAction(
    { topicId, courseId, unitId }: { topicId?: string; courseId?: string, unitId?: string }
): Promise<{ questions: DogruYolQuestion[]; error?: string }> {
    noStore();
    try {
        const effectiveTopicId = (topicId && topicId !== unitId && topicId !== 'preview-topic' && topicId !== 'unit-flow' && topicId !== 'all')
            ? topicId
            : undefined;

        const studio = await getRegisteredStudioItemsForGame({ topicId: effectiveTopicId, courseId, unitId });
        const pairs = prepareStudioDefinitionPairs(studio.conceptDefinitions, {
            minTermLength: 2,
            maxTermLength: 40,
            cleanClue: true,
        });

        const distractorPool = [...new Set([...pairs.map(p => p.term), ...studio.concepts])];
        const gameQuestions: DogruYolQuestion[] = [];

        for (const item of pairs) {
            const wrong = pickStudioDistractors(item.term, distractorPool, 1)[0];
            if (!wrong) continue;
            gameQuestions.push({
                q: item.definition,
                correct: item.term,
                wrong,
            });
        }

        if (pairs.length < 2 || gameQuestions.length < 2) {
            return { error: "Bu oyun için Kavram ve Notlar Stüdyosu'na kayıtlı en az 2 kavram ve tanım gereklidir.", questions: [] };
        }

        return { questions: JSON.parse(JSON.stringify(shuffleArray(gameQuestions).slice(0, 20))) };

    } catch (error: any) {
        console.error("Error getting Dogru Yol Kosucusu questions:", error);
        return { error: "Oyun için sorular alınırken bir hata oluştu.", questions: [] };
    }
}


export async function submitDogruYolKosucusuScoreAction(
    userId: string | null,
    score: number,
    context: string
): Promise<SubmitGameScoreResult> {
    return submitStandardGameScore({
        userId,
        score,
        context,
        gameType: 'Doğru Kapı',
        matchGameTypes: ['Doğru Kapı', 'Doğru Yol Koşucusu'],
        maxScore: 300,
    });
}
