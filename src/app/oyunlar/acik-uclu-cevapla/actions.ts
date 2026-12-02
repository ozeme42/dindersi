
'use server';

import { unstable_noStore as noStore } from 'next/cache';
import type { ActivityItem, Question } from '@/lib/types';
import fs from 'fs/promises';
import path from 'path';
import { db } from "@/lib/firebase";
import { 
  collection, 
  query, 
  where, 
  getCountFromServer, 
  writeBatch, 
  doc, 
  serverTimestamp, 
  increment 
} from 'firebase/firestore';
import { getRegisteredStudioItemsForGame } from '@/lib/quiz-actions';
import { prepareStudioDefinitionPairs, shuffleArray } from '@/lib/studio-game-helpers';
import { submitStandardGameScore, type SubmitGameScoreResult } from '@/lib/game-score-server';


export async function getAcikUcluCevaplaAction(
    { topicId, courseId, unitId }: { topicId?: string; courseId?: string, unitId?: string }
): Promise<{ questions: Question[]; error?: string }> {
    noStore();
    try {
        const effectiveTopicId = (topicId && topicId !== unitId && topicId !== 'preview-topic' && topicId !== 'unit-flow' && topicId !== 'all')
            ? topicId
            : undefined;

        const studio = await getRegisteredStudioItemsForGame({ courseId, unitId, topicId: effectiveTopicId });
        const allDefinitions = prepareStudioDefinitionPairs(studio.conceptDefinitions, {
            minTermLength: 2,
            maxTermLength: 40,
            cleanClue: true,
        });

        if (allDefinitions.length < 1) {
            return { error: "Açık Uçlu Cevaplama için bu konuda Kavram ve Notlar Stüdyosu'na kayıtlı kavram ve tanım bulunamadı.", questions: [] };
        }

        const selectedDefinitions = shuffleArray(allDefinitions).slice(0, 15);

        const gameQuestions: Question[] = selectedDefinitions.map((item, index) => ({
            id: `${effectiveTopicId || unitId || 'studio'}-${index}`,
            text: item.definition,
            type: 'Açık Uçlu',
            correctAnswer: item.term,
            difficulty: 'Orta',
            courseId,
            unitId,
            topicId: effectiveTopicId,
            topic: '',
        }));

        return { questions: JSON.parse(JSON.stringify(gameQuestions)) };

    } catch (error: any) {
        console.error("Error getting Acik Uclu questions:", error);
        return { error: "Açık uçlu sorular alınırken bir hata oluştu.", questions: [] };
    }
}

export async function submitAcikUcluCevaplaScoreAction(
    userId: string | null,
    score: number,
    context: string
): Promise<SubmitGameScoreResult> {
    return submitStandardGameScore({
        userId,
        score,
        context,
        gameType: 'Açık Uçlu Cevaplama',
        maxScore: 250,
    });
}
