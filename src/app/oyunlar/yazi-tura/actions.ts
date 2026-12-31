
'use server';

import type { Question, GetQuizInput } from "@/lib/types";
import { getQuestionsFromBank } from "@/lib/quiz-actions";
import { submitStandardGameScore } from '@/lib/game-score-server';

import { unstable_noStore as noStore } from 'next/cache';

export type YaziTuraQuestions = {
    easy: Question[];
    hard: Question[];
};

export async function getYaziTuraQuestionsAction(params: GetQuizInput): Promise<{ questions: YaziTuraQuestions | null; error?: string }> {
    noStore();
    try {
        const allResult = (await getQuestionsFromBank({ ...params, questionTypes: ['mcq'], questionCount: 40 })).questions as Question[];

        if (!allResult || allResult.length < 2) {
            return { questions: null, error: "Bu konu için yeterli sayıda soru bulunamadı (En az 2 çoktan seçmeli soru gereklidir)." };
        }

        let easy = allResult.filter(q => q.difficulty === 'Kolay');
        let hard = allResult.filter(q => q.difficulty === 'Zor');
        const medium = allResult.filter(q => q.difficulty === 'Orta' || !q.difficulty);

        const midHalf = Math.ceil(medium.length / 2);
        if (medium.length > 0) {
            easy = [...easy, ...medium.slice(0, midHalf)];
            hard = [...hard, ...medium.slice(midHalf)];
        }

        if (easy.length === 0) {
            easy = allResult.slice(0, Math.ceil(allResult.length / 2));
        }
        if (hard.length === 0) {
            hard = allResult.slice(Math.ceil(allResult.length / 2));
            if (hard.length === 0) hard = allResult;
        }

        const data: YaziTuraQuestions = {
            easy,
            hard,
        };

        return { questions: JSON.parse(JSON.stringify(data)) };

    } catch (e: any) {
        console.error("Error getting Yazi Tura questions:", e);
        return { questions: null, error: 'Sorular alınırken bir veritabanı hatası oluştu.' };
    }
}


export async function submitYaziTuraScoreAction(userId: string | null, score: number, context: string): Promise<{ success: boolean; error?: string }> {
    const result = await submitStandardGameScore({
        userId,
        score,
        context,
        gameType: 'Yazı Tura',
        maxScore: Math.max(0, Number(score) || 0),
    });
    return { success: result.success, error: result.error };
}
