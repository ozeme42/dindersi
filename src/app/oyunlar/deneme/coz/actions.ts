
'use server';

import type { Question } from "@/lib/types";
import {
    getDenemeQuestionsAction as getStudentDenemeQuestionsAction,
    submitDenemeScoreAction as submitStudentDenemeScoreAction,
} from "@/app/student/deneme/actions";

export async function getDenemeQuestionsAction({
    questionIds,
    topicId,
}: {
    questionIds: string[];
    topicId?: string;
}): Promise<{ questions: Question[], error?: string }> {
    if (!questionIds || questionIds.length === 0) {
        return { questions: [], error: 'Soru IDleri bulunamadı.' };
    }

    // Statik-first ortak çözümleyiciyi kullan: otomatik denemelerde 0 Firestore okuması,
    // özel denemelerde Firestore yedeği.
    return getStudentDenemeQuestionsAction({ questionIds, topicId });
}

export async function submitDenemeScoreAction(userId: string | null, _score: number, context: string, answers: (string|boolean|null)[]): Promise<{ success: boolean; error?: string; alreadySolved?: boolean }> {
    // Puan sunucuda hesaplanır; deneme yalnızca bir kez çözülebilir ve bir kez puan kazandırır.
    return submitStudentDenemeScoreAction(userId, context, answers);
}
