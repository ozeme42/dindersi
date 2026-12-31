
'use server';

import { getQuestionsFromBank } from "@/lib/quiz-actions";
import { isDefinitionValidAndClean } from '@/lib/quiz-validation';
import type { Question } from '@/lib/types';
import { unstable_noStore as noStore } from 'next/cache';
import { submitStandardGameScore } from '@/lib/game-score-server';


export async function getMazeQuestionsAction(
    { courseId, unitId, topicId }: { courseId?: string; unitId?: string; topicId?: string; }
): Promise<{ questions: Question[]; error?: string }> {
    noStore();
    try {
        const params = {
            courseId,
            unitId,
            topicId,
            questionCount: 30,
            questionTypes: ['Çoktan Seçmeli', 'Doğru/Yanlış', 'mcq', 'tf'],
        };
        
        const result = await getQuestionsFromBank(params);
        let questions = (result.questions || []) as Question[];

        if (questions.length < 5) {
            try {
                const { getStaticGameData } = await import('@/lib/quiz-actions');
                const allItems = await getStaticGameData({ courseId, unitId, topicId });
                const definitions = allItems.filter(it => 'type' in it && it.type === 'definition' && (it as any).content?.term && (it as any).content?.definition && isDefinitionValidAndClean(String((it as any).content.term), String((it as any).content.definition)));
                
                definitions.forEach((dItem, idx) => {
                    const term = (dItem as any).content.term.trim();
                    const def = (dItem as any).content.definition.trim();
                    const isTrue = idx % 2 === 0;
                    let statement = `${term}, ${def}`;
                    if (!isTrue && definitions.length > 1) {
                        const wrongTerm = (definitions[(idx + 1) % definitions.length] as any).content.term.trim();
                        statement = `${wrongTerm}, ${def}`;
                    }
                    if (!questions.some(q => q.text === statement)) {
                        questions.push({
                            id: `maze-tf-${idx}-${Date.now()}`,
                            type: 'Doğru/Yanlış',
                            text: statement,
                            correctAnswer: isTrue ? 'Doğru' : 'Yanlış',
                            options: ['Doğru', 'Yanlış'],
                            difficulty: 'Orta',
                            topicId: topicId || ''
                        } as any);
                    }
                });
            } catch (fallbackErr) {}
        }
        
        if (questions.length < 2) {
             return { questions: [], error: "Bu labirent için en az 2 soru gereklidir." };
        }
        
        const shuffled = [...questions].sort(() => 0.5 - Math.random());
        return { questions: shuffled as Question[] };
        
    } catch (e: any) {
        console.error("Error getting Maze questions:", e);
        return { questions: [], error: 'Sorular alınırken bir veritabanı hatası oluştu.' };
    }
}

export async function submitMazeScoreAction(userId: string | null, score: number, context: string): Promise<{ success: boolean; error?: string }> {
    const result = await submitStandardGameScore({
        userId,
        score,
        context,
        gameType: 'Labirent',
        maxScore: Math.max(0, Number(score) || 0),
    });
    return { success: result.success, error: result.error };
}
