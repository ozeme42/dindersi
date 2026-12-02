'use server';

import { unstable_noStore as noStore } from 'next/cache';
import type { ActivityItem, Question } from '@/lib/types';
import { db } from "@/lib/firebase";
import { 
  collection, 
  query, 
  where, 
  getCountFromServer, 
  writeBatch, 
  doc, 
  serverTimestamp, 
  increment,
} from 'firebase/firestore';
import { getRegisteredStudioItemsForGame } from '@/lib/quiz-actions';
import { prepareStudioDefinitionPairs, shuffleArray } from '@/lib/studio-game-helpers';
import { submitStandardGameScore, type GameMissionOptions, type SubmitGameScoreResult } from '@/lib/game-score-server';

export async function getBilBakalimAction(
    { topicId, courseId, unitId }: { topicId?: string; courseId?: string, unitId?: string }
): Promise<{ questions: Partial<Question>[]; error?: string }> {
    noStore();
    try {
        const effectiveTopicId = (topicId && topicId !== unitId && topicId !== 'preview-topic' && topicId !== 'unit-flow' && topicId !== 'all')
            ? topicId
            : undefined;

        const studio = await getRegisteredStudioItemsForGame({ courseId, unitId, topicId: effectiveTopicId });
        const pairs = prepareStudioDefinitionPairs(studio.conceptDefinitions, {
            minTermLength: 2,
            maxTermLength: 40,
            cleanTermForTyping: true,
            cleanClue: true,
        });

        if (pairs.length < 2) {
            return {
                questions: [],
                error: "Bil Bakalım oynamak için bu konuda Kavram ve Notlar Stüdyosu'na kayıtlı en az 2 kavram tanımı bulunmalıdır.",
            };
        }

        const validDefinitions: Partial<Question>[] = pairs.map((p, idx) => ({
            id: `def-${effectiveTopicId || unitId || 'studio'}-${idx}`,
            text: p.definition,
            type: 'Bil Bakalım',
            correctAnswer: p.term,
            difficulty: 'Orta',
        }));

        const shuffled = shuffleArray(validDefinitions);
        // Wordwall "Find the Match" için ideal soru sayısı: 8 ila 12 arası
        return { questions: JSON.parse(JSON.stringify(shuffled.slice(0, 12))) };

    } catch (error: any) {
        console.error("Error getting Bil Bakalım questions:", error);
        return { error: "Oyun için sorular alınırken bir hata oluştu.", questions: [] };
    }
}

export async function submitBilBakalimScoreAction(
    userId: string | null, 
    score: number, 
    context: string,
    mission?: GameMissionOptions
): Promise<SubmitGameScoreResult> {
    return submitStandardGameScore({
        userId,
        score,
        context,
        gameType: 'Bil Bakalım',
        missionGameType: 'bil-bakalim',
        maxScore: 250,
        ...mission,
    });
}
