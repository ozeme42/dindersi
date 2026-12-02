

'use server';

import fs from 'fs/promises';
import path from 'path';
import { getAdminDb } from "@/lib/firebase-admin";
import { FieldValue } from "firebase-admin/firestore";
import { commitBatchInChunks, requireTeacher, sanitizePathSegment, serializeFirestoreData } from "@/lib/server-auth";
import type { Question } from "@/lib/types";
import { z } from "zod";
import { generateQuestions } from "@/ai/flows/generate-questions-flow";
import type { GenerateQuestionsInput } from "@/ai/flows/generate-questions-flow";

export async function syncTopicQuestionsFiles(topicId?: string | null) {
    if (!topicId) return;
    try {
        const safeTopicId = sanitizePathSegment(topicId);
        const adminDb = getAdminDb();
        const qSnap = await adminDb.collection("questions").where("topicId", "==", safeTopicId).get();
        const allQuestions = qSnap.docs.map(d => ({
            ...serializeFirestoreData(d.data()),
            id: d.id,
        }));
        const jsonStr = JSON.stringify(allQuestions, null, 2);

        const dir = path.join(process.cwd(), 'public', 'curriculum', 'questions');
        await fs.mkdir(dir, { recursive: true }).catch(() => {});
        await fs.writeFile(path.join(dir, `${safeTopicId}.json`), jsonStr, 'utf-8').catch(() => {});

        try {
            const countsFilePath = path.join(process.cwd(), 'public', 'curriculum', 'question-counts.json');
            let counts: Record<string, number> = {};
            try {
                const existing = await fs.readFile(countsFilePath, 'utf-8');
                counts = JSON.parse(existing);
            } catch {}
            counts[safeTopicId] = allQuestions.length;
            await fs.writeFile(countsFilePath, JSON.stringify(counts, null, 2), 'utf-8').catch(() => {});
        } catch {}
    } catch (err) {
        console.warn('Questions static file sync warning:', err);
    }
}

export async function saveQuestion(questionToSave: Question): Promise<{ success: boolean; error?: string; question?: Question }> {
    const { id, ...questionData } = questionToSave;
    try {
        await requireTeacher();
        const adminDb = getAdminDb();
        let savedQuestion: Question;
        if (id && id.startsWith('new-')) {
            const newDocRef = await adminDb.collection("questions").add({
                ...questionData,
                createdAt: FieldValue.serverTimestamp(),
            });
            const createdDate = new Date().toISOString();
            savedQuestion = { ...questionData, id: newDocRef.id, createdAt: createdDate } as Question;
        } else if (id) {
            await adminDb.collection("questions").doc(id).update(questionData);
            savedQuestion = { ...questionToSave, createdAt: new Date().toISOString() };
        } else {
            return { success: false, error: "Geçersiz Soru ID'si" };
        }

        if (questionData.topicId) {
            await syncTopicQuestionsFiles(questionData.topicId);
        }

        return { success: true, question: savedQuestion };
    } catch (error: any) {
        console.error("Error saving question:", error);
        return { success: false, error: error?.message || "Soru kaydedilirken bir hata oluştu." };
    }
}


export async function updateQuestionDifficulty(questionId: string, difficulty: Question['difficulty']) {
    if (!questionId || !difficulty) {
        return { success: false, error: "Geçersiz parametreler." };
    }
    try {
        await requireTeacher();
        const adminDb = getAdminDb();
        const questionRef = adminDb.collection("questions").doc(questionId);
        const snap = await questionRef.get();
        if (!snap.exists) {
            return { success: false, error: "Soru bulunamadı." };
        }
        await questionRef.update({ difficulty });
        const topicId = snap.data()?.topicId;
        if (topicId) {
            await syncTopicQuestionsFiles(topicId);
        }
        return { success: true };
    } catch (error: any) {
        console.error("Error updating question difficulty:", error);
        return { success: false, error: error?.message || "Zorluk seviyesi güncellenirken bir hata oluştu." };
    }
}

export async function deleteBulkQuestions(questionIds: string[], topicId?: string | null): Promise<{ success: boolean; error?: string; count?: number }> {
    if (!questionIds || questionIds.length === 0) {
        return { success: false, error: "Silinecek soru seçilmedi." };
    }

    try {
        await requireTeacher();
        const adminDb = getAdminDb();
        await commitBatchInChunks(adminDb, questionIds, (batch, id) => {
            batch.delete(adminDb.collection("questions").doc(id));
        });

        if (topicId) {
            await syncTopicQuestionsFiles(topicId);
        }

        return { success: true, count: questionIds.length };

    } catch (error: any) {
        console.error("Error deleting bulk questions:", error);
        return { success: false, error: error?.message || "Sorular silinirken bir hata oluştu." };
    }
}

const QuestionSchemaForImport = z.object({
    text: z.string(),
    type: z.enum(['Çoktan Seçmeli', 'Doğru/Yanlış', 'Boşluk Doldurma']),
    difficulty: z.enum(['Kolay', 'Orta', 'Zor']),
    options: z.array(z.string()).optional(),
    correctAnswer: z.string().optional(),
    isTrue: z.boolean().optional(),
});

const BulkQuestionsSchema = z.object({
  questions: z.array(QuestionSchemaForImport),
});

export async function saveBulkQuestions(input: unknown, context: { classId?: string, className?: string, courseId: string, unitId: string, topicId: string, topicName: string }): Promise<{ success: boolean; error?: string; count?: number }> {
    const validation = BulkQuestionsSchema.safeParse(input);
    if (!validation.success) {
      return { success: false, error: 'JSON verisi doğrulanamadı. Lütfen formattaki alanları ve veri tiplerini kontrol edin.' };
    }
    
    try {
        await requireTeacher();
        const adminDb = getAdminDb();
        const questionsCollection = adminDb.collection("questions");

        await commitBatchInChunks(adminDb, validation.data.questions, (batch, question) => {
            const docRef = questionsCollection.doc();
            batch.set(docRef, {
                ...question,
                ...context,
                topic: context.topicName,
                createdAt: FieldValue.serverTimestamp(),
            });
        });

        if (context.topicId) {
            await syncTopicQuestionsFiles(context.topicId);
        }

        return { success: true, count: validation.data.questions.length };

    } catch (error: any) {
        console.error("Error adding bulk questions:", error);
        return { success: false, error: error?.message || "Sorular eklenirken bir hata oluştu." };
    }
}

export async function generateQuestionsWithAI(input: GenerateQuestionsInput) {
    try {
        await requireTeacher();
        const result = await generateQuestions(input);
        return result;
    } catch (error: any) {
        console.error("Error in AI Question Generation action:", error);
        return { error: error?.message || "Yapay zeka ile soru üretilirken bir hata oluştu." };
    }
}


const SaveGeneratedQuestionsInputSchema = z.object({
  questions: z.array(QuestionSchemaForImport),
});

export async function saveGeneratedQuestions(input: unknown, context: { classId?: string, className?: string, courseId: string, unitId: string, topicId: string, topicName: string }): Promise<{ success: boolean; error?: string, count?: number }> {
    const validation = SaveGeneratedQuestionsInputSchema.safeParse(input);
    if (!validation.success) {
        return { success: false, error: 'Oluşturulan sorular kaydedilemedi. Geçersiz veri.' };
    }

    const { questions } = validation.data;
    if (questions.length === 0) {
        return { success: false, error: "Kaydedilecek soru bulunmuyor." };
    }

    try {
        await requireTeacher();
        const adminDb = getAdminDb();
        const questionsCollection = adminDb.collection("questions");

        await commitBatchInChunks(adminDb, questions, (batch, question) => {
            const docRef = questionsCollection.doc();
            batch.set(docRef, {
                ...question,
                ...context,
                topic: context.topicName,
                createdAt: FieldValue.serverTimestamp(),
            });
        });

        if (context.topicId) {
            await syncTopicQuestionsFiles(context.topicId);
        }

        return { success: true, count: questions.length };

    } catch (error: any) {
        console.error("Error saving generated questions:", error);
        return { success: false, error: error?.message || "Üretilen sorular veritabanına kaydedilirken bir hata oluştu." };
    }
}
