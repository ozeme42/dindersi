
'use server';

import { db } from "@/lib/firebase";
import { doc, increment, writeBatch, collection, serverTimestamp, query, where, getCountFromServer } from 'firebase/firestore';
import { unstable_noStore as noStore } from 'next/cache';
import type { Question } from '@/lib/types';
import fs from 'fs/promises';
import path from 'path';
import { getQuestionsFromBank, getStaticGameData } from '@/lib/quiz-actions';
import { isDefinitionValidAndClean } from '@/lib/quiz-validation';
import { submitStandardGameScore, type GameMissionOptions, type SubmitGameScoreResult } from '@/lib/game-score-server';

export async function getDogruYanlisZinciriAction(
    { courseId, unitId, topicId }: { courseId?: string; unitId?: string; topicId?: string; }
): Promise<{ questions: Question[]; error?: string }> {
    noStore();
    try {
        const effectiveTopicId = (topicId && topicId !== unitId && topicId !== 'preview-topic' && topicId !== 'unit-flow' && topicId !== 'all')
            ? topicId
            : undefined;

        const result = await getQuestionsFromBank({
            courseId,
            unitId,
            topicId: effectiveTopicId,
            questionTypes: ['Doğru/Yanlış', 'tf'],
            questionCount: 50
        });
        
        let questions = (result.questions || []) as Question[];
        
        if (questions.length < 5) {
            try {
                const allItems = await getStaticGameData({ courseId, unitId, topicId: effectiveTopicId });
                const definitions = allItems.filter(it => 'type' in it && it.type === 'definition' && (it as any).content?.term && (it as any).content?.definition && isDefinitionValidAndClean(String((it as any).content.term), String((it as any).content.definition)));
                
                definitions.forEach((dItem, idx) => {
                    const term = (dItem as any).content.term.trim();
                    const def = (dItem as any).content.definition.trim();
                    // Boş veya çok kısa tanımlar ile yapay soru üretme
                    if (!isDefinitionValidAndClean(term, def)) return;
                    const isTrue = idx % 2 === 0;
                    const correctStatement = `${term}, ${def}`;
                    let statement = correctStatement;
                    if (!isTrue && definitions.length > 1) {
                        const wrongTerm = (definitions[(idx + 1) % definitions.length] as any).content.term.trim();
                        statement = `${wrongTerm}, ${def}`;
                    }
                    if (!questions.some(q => q.text === statement)) {
                        questions.push({
                            id: `gen-tf-${idx}-${Date.now()}`,
                            type: 'Doğru/Yanlış',
                            text: statement,
                            correctAnswer: isTrue ? 'Doğru' : 'Yanlış',
                            options: ['Doğru', 'Yanlış'],
                            difficulty: 'Orta',
                            topicId: topicId || '',
                            explanation: correctStatement
                        } as any);
                    }
                });
            } catch (fallbackErr) {}
        }

        if (questions.length < 3) {
            return { questions: [], error: "Bu oyun için en az 3 Doğru/Yanlış sorusu veya kavram gereklidir." };
        }
        
        for (let i = questions.length - 1; i > 0; i--) {
            const j = Math.floor(Math.random() * (i + 1));
            [questions[i], questions[j]] = [questions[j], questions[i]];
        }
        
        return { questions: JSON.parse(JSON.stringify(questions.slice(0, 20))) };

    } catch (e: any) {
        console.error("Error getting D/Y Zinciri questions:", e);
        return { questions: [], error: 'Sorular alınırken bir veritabanı hatası oluştu.' };
    }
}

export async function submitDogruYanlisZinciriScoreAction(
    userId: string | null,
    score: number,
    context: string,
    mission?: GameMissionOptions
): Promise<SubmitGameScoreResult> {
    return submitStandardGameScore({
        userId,
        score,
        context,
        gameType: 'Doğru/Yanlış Zinciri',
        missionGameType: 'dogru-yanlis-zinciri',
        maxScore: 300,
        ...mission,
    });
}
