
'use server';

import { unstable_noStore as noStore } from 'next/cache';
import type { ActivityItem } from '@/lib/types';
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
import { cleanStudioTermForWordGame, filterStudioWordList, shuffleArray } from '@/lib/studio-game-helpers';
import { submitStandardGameScore, type GameMissionOptions, type SubmitGameScoreResult } from '@/lib/game-score-server';

export async function getKelimeAviAction(
    { topicId, courseId, unitId }: { topicId?: string; courseId?: string, unitId?: string }
): Promise<{ concepts: string[] | null; definitions?: Record<string, string>; error?: string }> {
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

        const uniqueConcepts = filterStudioWordList(studio.concepts, {
            removeSpaces: true,
            minLength: 3,
            maxLength: 14,
        });

        if (uniqueConcepts.length < 3) {
            return {
                error: "Bu konuda Kelime Avı için Kavram ve Notlar Stüdyosu'na kayıtlı en az 3 uygun kavram bulunmalıdır.",
                concepts: null,
            };
        }

        const conceptSet = new Set(uniqueConcepts);
        const definitions: Record<string, string> = {};
        for (const pair of studio.conceptDefinitions || []) {
            const term = cleanStudioTermForWordGame(pair.term, { removeSpaces: true, uppercase: true });
            const def = String(pair.definition || '').trim();
            if (term && def && conceptSet.has(term) && !definitions[term]) {
                definitions[term] = def;
            }
        }

        return {
            concepts: JSON.parse(JSON.stringify(shuffleArray(uniqueConcepts))),
            definitions: JSON.parse(JSON.stringify(definitions)),
        };

    } catch (error: any) {
        console.error("Server Action Error (getKelimeAviAction):", error);
        return { error: "Oyun verileri alınırken teknik bir hata oluştu.", concepts: null };
    }
}

export async function submitKelimeAviScoreAction(
    userId: string | null, 
    score: number, 
    context: string,
    mission?: GameMissionOptions
): Promise<SubmitGameScoreResult> {
    return submitStandardGameScore({
        userId,
        score,
        context,
        gameType: 'Kelime Avı',
        missionGameType: 'kelime-avi',
        maxScore: 200,
        ...mission,
    });
}
