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
import { cleanForAnagram } from '@/lib/utils';
import { getRegisteredStudioItemsForGame } from '@/lib/quiz-actions';
import { prepareStudioDefinitionPairs, shuffleArray } from '@/lib/studio-game-helpers';
import { submitStandardGameScore, type GameMissionOptions, type SubmitGameScoreResult } from '@/lib/game-score-server';

export type IlimHazinesiLevel = {
    letters: string[];
    mainWord: string;
    info: string; // This will now hold the definition
};

const MAX_ATTEMPTS_PER_CONTEXT = 10;

// This function now fetches definitions and prepares levels based on them.
export async function getIlimHazinesiAction(
    { courseId, unitId, topicId }: { courseId?: string; unitId?: string; topicId?: string; }
): Promise<{ levels: IlimHazinesiLevel[] | null; error?: string }> {
    noStore();
    try {
        const effectiveTopicId = (topicId && topicId !== unitId && topicId !== 'preview-topic' && topicId !== 'unit-flow' && topicId !== 'all')
            ? topicId
            : undefined;

        const studio = await getRegisteredStudioItemsForGame({ courseId, unitId, topicId: effectiveTopicId });
        const pairs = prepareStudioDefinitionPairs(studio.conceptDefinitions, {
            minTermLength: 3,
            maxTermLength: 24,
            cleanClue: true,
        });

        const validItems: { term: string; definition: string }[] = [];
        const seenWords = new Set<string>();

        for (const p of pairs) {
            const cleaned = cleanForAnagram(p.term).replace(/\s/g, '');
            const alphaOnly = cleaned.replace(/[0-9]/g, '');
            if (alphaOnly.length >= 3 && alphaOnly.length <= 16 && !seenWords.has(alphaOnly)) {
                seenWords.add(alphaOnly);
                validItems.push({ term: p.term, definition: p.definition });
            }
        }

        if (validItems.length === 0) {
            return { error: "İlim Hazinesi oynamak için bu konuda Kavram ve Notlar Stüdyosu'na kayıtlı tanımı olan en az 1 uygun kavram bulunmalıdır.", levels: null };
        }

        const shuffled = shuffleArray(validItems);
        const gameLevels: IlimHazinesiLevel[] = shuffled.slice(0, 10).map(item => {
            const mainWord = cleanForAnagram(item.term).replace(/[0-9]/g, '').replace(/\s+/g, ' ').trim();
            const letters = shuffleArray(mainWord.replace(/\s/g, '').split(''));
            return {
                mainWord,
                info: item.definition,
                letters,
            };
        });

        return { levels: JSON.parse(JSON.stringify(gameLevels)) };

    } catch (error: any) {
        console.error("Server Action Error (getIlimHazinesiAction):", error);
        return { error: "Oyun verileri alınırken teknik bir hata oluştu.", levels: null };
    }
}

export async function submitIlimHazinesiScoreAction(
    userId: string | null,
    score: number,
    context: string,
    mission?: GameMissionOptions
): Promise<SubmitGameScoreResult> {
    return submitStandardGameScore({
        userId,
        score,
        context,
        gameType: 'İlim Hazinesi',
        missionGameType: 'ilim-hazinesi',
        maxScore: 300,
        maxAttempts: MAX_ATTEMPTS_PER_CONTEXT,
        ...mission,
    });
}
