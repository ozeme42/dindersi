
'use server';

import { db } from "@/lib/firebase";
import { collection, query, where, getDocs } from "firebase/firestore";
import type { Question } from "@/lib/types";
import { submitDenemeScoreAction as submitStudentDenemeScoreAction } from "@/app/student/deneme/actions";

export async function getDenemeQuestionsAction({ questionIds }: { questionIds: string[] }): Promise<{ questions: Question[], error?: string }> {
    if (!questionIds || questionIds.length === 0) {
        return { questions: [], error: 'Soru IDleri bulunamadı.' };
    }

    try {
        // Firestore 'in' query limit is 30. We need to chunk the requests.
        const chunks: string[][] = [];
        for (let i = 0; i < questionIds.length; i += 30) {
            chunks.push(questionIds.slice(i, i + 30));
        }

        // Beceri temelli deneme soruları `examQuestions` koleksiyonundadır.
        // Eski denemelerdeki soru bankası kimlikleri için bulunamayanlarda `questions` yedeğine düşülür.
        const questionMap = new Map<string, Question>();

        const fetchByIds = async (collectionName: 'examQuestions' | 'questions', ids: string[]) => {
            for (let i = 0; i < ids.length; i += 30) {
                const chunk = ids.slice(i, i + 30);
                if (chunk.length === 0) continue;
                const q = query(collection(db, collectionName), where('__name__', 'in', chunk));
                const querySnapshot = await getDocs(q);
                querySnapshot.forEach((doc) => {
                    if (!questionMap.has(doc.id)) {
                        questionMap.set(doc.id, { id: doc.id, ...doc.data() } as Question);
                    }
                });
            }
        };

        await fetchByIds('examQuestions', questionIds);
        const missingIds = questionIds.filter(id => !questionMap.has(id));
        if (missingIds.length > 0) {
            await fetchByIds('questions', missingIds);
        }

        // Re-order questions based on the original questionIds array
        const orderedQuestions = questionIds.map(id => questionMap.get(id)).filter(Boolean) as Question[];

        return { questions: JSON.parse(JSON.stringify(orderedQuestions)) };
    } catch (e: any) {
        console.error("Error getting deneme questions:", e);
        return { questions: [], error: 'Sorular getirilirken bir hata oluştu.' };
    }
}

export async function submitDenemeScoreAction(userId: string | null, _score: number, context: string, answers: (string|boolean|null)[]): Promise<{ success: boolean; error?: string; alreadySolved?: boolean }> {
    // Puan sunucuda hesaplanır; deneme yalnızca bir kez çözülebilir ve bir kez puan kazandırır.
    return submitStudentDenemeScoreAction(userId, context, answers);
}
