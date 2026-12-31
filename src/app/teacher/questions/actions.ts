

'use server';

import fs from 'fs/promises';
import path from 'path';
import { getAdminDb } from "@/lib/firebase-admin";
import { FieldValue } from "firebase-admin/firestore";
import { commitBatchInChunks, requireTeacher, sanitizePathSegment, serializeFirestoreData } from "@/lib/server-auth";
import { invalidateAllCurriculumCaches } from "@/lib/cache-invalidation";
import {
    ensureContainerCurriculumFresh,
    isStaticCurriculumSyncHealthy,
    readCurriculumJsonCached,
    recordCurriculumUpdate,
} from "@/lib/live-curriculum-sync";
import type { Question } from "@/lib/types";
import { z } from "zod";
import { generateQuestions } from "@/ai/flows/generate-questions-flow";
import type { GenerateQuestionsInput } from "@/ai/flows/generate-questions-flow";

const QUESTIONS_DIR = path.join(process.cwd(), 'public', 'curriculum', 'questions');
const COUNTS_FILE_PATH = path.join(process.cwd(), 'public', 'curriculum', 'question-counts.json');

/**
 * Bir konunun sorularını statik dosyadan (mtime önbellekli, 0 Firestore okuması)
 * döner; dosya yoksa ve statik senkronizasyon sağlıksızsa Admin SDK fallback çalışır.
 */
export async function getTopicQuestionsAction(topicId: string): Promise<Question[]> {
    if (!topicId) return [];
    await ensureContainerCurriculumFresh().catch(() => false);
    const safeTopicId = sanitizePathSegment(topicId);
    const staticList = await readCurriculumJsonCached<any[]>(`questions/${safeTopicId}.json`);
    if (Array.isArray(staticList)) {
        return staticList.map((q: any) => ({
            ...q,
            createdAt: q?.createdAt || new Date(0).toISOString(),
        })) as Question[];
    }
    if (isStaticCurriculumSyncHealthy()) {
        return [];
    }
    try {
        const adminDb = getAdminDb();
        const snap = await adminDb.collection('questions').where('topicId', '==', topicId).get();
        return snap.docs.map((d) => {
            const data = serializeFirestoreData(d.data() as any) as any;
            return {
                id: d.id,
                ...data,
                createdAt: data?.createdAt || new Date(0).toISOString(),
            } as Question;
        });
    } catch (error) {
        console.warn('getTopicQuestionsAction warning:', error);
        return [];
    }
}

// Serialize concurrent writes to question-counts.json so rapid edits never overwrite each other
let countsWriteQueue: Promise<void> = Promise.resolve();

function runCountsUpdate(updater: (counts: Record<string, number>) => void): Promise<void> {
    const task = countsWriteQueue.then(async () => {
        let counts: Record<string, number> = {};
        try {
            const existing = await fs.readFile(COUNTS_FILE_PATH, 'utf-8');
            counts = JSON.parse(existing);
        } catch {}

        updater(counts);

        await fs.mkdir(path.dirname(COUNTS_FILE_PATH), { recursive: true });
        await fs.writeFile(COUNTS_FILE_PATH, JSON.stringify(counts, null, 2), 'utf-8');
    });
    countsWriteQueue = task.catch(() => {});
    return task;
}

async function collectAffectedTopicIds(
    adminDb: FirebaseFirestore.Firestore,
    questionIds: string[],
    explicitTopicId?: string | null
): Promise<string[]> {
    const topicIds = new Set<string>();
    if (explicitTopicId) topicIds.add(explicitTopicId);

    const chunkSize = 100;
    for (let i = 0; i < questionIds.length; i += chunkSize) {
        const chunk = questionIds.slice(i, i + chunkSize).filter(Boolean);
        if (chunk.length === 0) continue;
        const refs = chunk.map(id => adminDb.collection("questions").doc(id));
        const snaps = await adminDb.getAll(...refs);
        for (const snap of snaps) {
            const tId = snap.data()?.topicId;
            if (typeof tId === 'string' && tId.trim()) {
                topicIds.add(tId.trim());
            }
        }
    }

    return Array.from(topicIds);
}

export async function syncTopicQuestionsFiles(
    topicIdOrIds?: string | (string | null | undefined)[] | null,
    options?: { skipRecord?: boolean }
): Promise<{ synced: boolean; counts: Record<string, number>; error?: string }> {
    const rawList = Array.isArray(topicIdOrIds) ? topicIdOrIds : [topicIdOrIds];
    const safeTopicIds = Array.from(
        new Set(
            rawList
                .filter((id): id is string => typeof id === 'string' && id.trim().length > 0)
                .map(id => sanitizePathSegment(id))
        )
    );

    if (safeTopicIds.length === 0) {
        return { synced: true, counts: {} };
    }

    try {
        const adminDb = getAdminDb();
        await fs.mkdir(QUESTIONS_DIR, { recursive: true });

        const updatedCounts: Record<string, number> = {};

        await Promise.all(
            safeTopicIds.map(async (safeTopicId) => {
                const qSnap = await adminDb.collection("questions").where("topicId", "==", safeTopicId).get();
                const allQuestions = qSnap.docs
                    .map(d => ({
                        ...serializeFirestoreData(d.data()),
                        id: d.id,
                    }))
                    .sort((a: any, b: any) => String(a.id).localeCompare(String(b.id)));

                const topicFilePath = path.join(QUESTIONS_DIR, `${safeTopicId}.json`);
                await fs.writeFile(topicFilePath, JSON.stringify(allQuestions, null, 2), 'utf-8');
                updatedCounts[safeTopicId] = allQuestions.length;
            })
        );

        await runCountsUpdate((counts) => {
            for (const [tId, count] of Object.entries(updatedCounts)) {
                if (count > 0) {
                    counts[tId] = count;
                } else {
                    delete counts[tId];
                }
            }
        });

        if (!options?.skipRecord) {
            await recordCurriculumUpdate({ questions: safeTopicIds });
        }
        await invalidateAllCurriculumCaches(['/teacher/questions', '/teacher/exam-questions', '/student/soru-bankasi']);

        return { synced: true, counts: updatedCounts };
    } catch (err: any) {
        console.warn('Questions static file sync warning:', err);
        return { synced: false, counts: {}, error: err?.message || 'Dosya senkronizasyonu başarısız.' };
    }
}

export async function syncAllQuestionBankFiles(): Promise<{
    success: boolean;
    syncedTopics?: number;
    totalQuestions?: number;
    counts?: Record<string, number>;
    error?: string;
}> {
    try {
        await requireTeacher();
        const adminDb = getAdminDb();
        await fs.mkdir(QUESTIONS_DIR, { recursive: true });

        const allSnap = await adminDb.collection("questions").get();
        const byTopic = new Map<string, any[]>();

        for (const docSnap of allSnap.docs) {
            const data = serializeFirestoreData(docSnap.data());
            const rawTopicId = typeof data.topicId === 'string' ? data.topicId.trim() : '';
            if (!rawTopicId) continue;
            const safeTopicId = sanitizePathSegment(rawTopicId);
            if (!byTopic.has(safeTopicId)) byTopic.set(safeTopicId, []);
            byTopic.get(safeTopicId)!.push({ ...data, id: docSnap.id });
        }

        const finalCounts: Record<string, number> = {};
        let totalQuestions = 0;

        for (const [safeTopicId, list] of byTopic.entries()) {
            list.sort((a, b) => String(a.id).localeCompare(String(b.id)));
            await fs.writeFile(
                path.join(QUESTIONS_DIR, `${safeTopicId}.json`),
                JSON.stringify(list, null, 2),
                'utf-8'
            );
            if (list.length > 0) {
                finalCounts[safeTopicId] = list.length;
                totalQuestions += list.length;
            }
        }

        // Preserve accurate counts for any topic JSON files not present in Firestore
        const existingFiles = await fs.readdir(QUESTIONS_DIR).catch(() => []);
        for (const fileName of existingFiles) {
            if (!fileName.endsWith('.json')) continue;
            const safeTopicId = fileName.replace(/\.json$/, '');
            if (byTopic.has(safeTopicId)) continue;
            try {
                const raw = await fs.readFile(path.join(QUESTIONS_DIR, fileName), 'utf-8');
                const parsed = JSON.parse(raw);
                if (Array.isArray(parsed) && parsed.length > 0) {
                    finalCounts[safeTopicId] = parsed.length;
                    totalQuestions += parsed.length;
                }
            } catch {}
        }

        await runCountsUpdate((counts) => {
            Object.keys(counts).forEach(k => delete counts[k]);
            Object.assign(counts, finalCounts);
        });

        await invalidateAllCurriculumCaches(['/teacher/questions', '/teacher/exam-questions', '/student/soru-bankasi']);

        return {
            success: true,
            syncedTopics: Object.keys(finalCounts).length,
            totalQuestions,
            counts: finalCounts,
        };
    } catch (error: any) {
        console.error("Error syncing all question bank files:", error);
        return { success: false, error: error?.message || "Tüm dosyalar senkronize edilirken hata oluştu." };
    }
}

export async function saveQuestion(questionToSave: Question): Promise<{
    success: boolean;
    error?: string;
    question?: Question;
    synced?: boolean;
    topicCount?: number;
}> {
    const { id, ...questionData } = questionToSave;
    try {
        await requireTeacher();
        const adminDb = getAdminDb();
        let savedQuestion: Question;
        let previousTopicId: string | undefined;

        if (id && id.startsWith('new-')) {
            const newDocRef = await adminDb.collection("questions").add({
                ...questionData,
                createdAt: FieldValue.serverTimestamp(),
            });
            const createdDate = new Date().toISOString();
            savedQuestion = { ...questionData, id: newDocRef.id, createdAt: createdDate } as Question;
        } else if (id) {
            const docRef = adminDb.collection("questions").doc(id);
            const existingSnap = await docRef.get();
            previousTopicId = existingSnap.data()?.topicId;
            await docRef.update(questionData);
            savedQuestion = { ...questionToSave, createdAt: new Date().toISOString() };
        } else {
            return { success: false, error: "Geçersiz Soru ID'si" };
        }

        const syncRes = await syncTopicQuestionsFiles([previousTopicId, questionData.topicId]);
        const targetTopicId = questionData.topicId ? sanitizePathSegment(questionData.topicId) : '';

        return {
            success: true,
            question: savedQuestion,
            synced: syncRes.synced,
            topicCount: targetTopicId ? syncRes.counts[targetTopicId] : undefined,
        };
    } catch (error: any) {
        console.error("Error saving question:", error);
        return { success: false, error: error?.message || "Soru kaydedilirken bir hata oluştu." };
    }
}


export async function updateQuestionDifficulty(questionId: string, difficulty: Question['difficulty']): Promise<{
    success: boolean;
    error?: string;
    synced?: boolean;
    topicCount?: number;
}> {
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
        const syncRes = await syncTopicQuestionsFiles(topicId);
        const safeId = topicId ? sanitizePathSegment(topicId) : '';
        return {
            success: true,
            synced: syncRes.synced,
            topicCount: safeId ? syncRes.counts[safeId] : undefined,
        };
    } catch (error: any) {
        console.error("Error updating question difficulty:", error);
        return { success: false, error: error?.message || "Zorluk seviyesi güncellenirken bir hata oluştu." };
    }
}

export async function bulkUpdateQuestionDifficulty(
    questionIds: string[],
    difficulty: Question['difficulty'],
    topicId?: string | null
): Promise<{ success: boolean; error?: string; count?: number; synced?: boolean; topicCounts?: Record<string, number> }> {
    if (!questionIds || questionIds.length === 0 || !difficulty) {
        return { success: false, error: "Seçili soru veya zorluk bilgisi eksik." };
    }
    try {
        await requireTeacher();
        const adminDb = getAdminDb();
        const affectedTopicIds = await collectAffectedTopicIds(adminDb, questionIds, topicId);

        await commitBatchInChunks(adminDb, questionIds, (batch, id) => {
            batch.update(adminDb.collection("questions").doc(id), { difficulty });
        });

        const syncRes = await syncTopicQuestionsFiles(affectedTopicIds);
        return {
            success: true,
            count: questionIds.length,
            synced: syncRes.synced,
            topicCounts: syncRes.counts,
        };
    } catch (error: any) {
        console.error("Error bulk updating difficulty:", error);
        return { success: false, error: error?.message || "Toplu zorluk güncelleme başarısız." };
    }
}

export async function deleteBulkQuestions(
    questionIds: string[],
    topicId?: string | null
): Promise<{ success: boolean; error?: string; count?: number; synced?: boolean; topicCounts?: Record<string, number> }> {
    if (!questionIds || questionIds.length === 0) {
        return { success: false, error: "Silinecek soru seçilmedi." };
    }

    try {
        await requireTeacher();
        const adminDb = getAdminDb();
        const affectedTopicIds = await collectAffectedTopicIds(adminDb, questionIds, topicId);

        await commitBatchInChunks(adminDb, questionIds, (batch, id) => {
            batch.delete(adminDb.collection("questions").doc(id));
        });

        const syncRes = await syncTopicQuestionsFiles(affectedTopicIds);

        return {
            success: true,
            count: questionIds.length,
            synced: syncRes.synced,
            topicCounts: syncRes.counts,
        };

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

export async function saveBulkQuestions(
    input: unknown,
    context: { classId?: string, className?: string, courseId: string, unitId: string, topicId: string, topicName: string }
): Promise<{ success: boolean; error?: string; count?: number; synced?: boolean; topicCount?: number }> {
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

        const syncRes = await syncTopicQuestionsFiles(context.topicId);
        const safeId = context.topicId ? sanitizePathSegment(context.topicId) : '';

        return {
            success: true,
            count: validation.data.questions.length,
            synced: syncRes.synced,
            topicCount: safeId ? syncRes.counts[safeId] : undefined,
        };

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

export async function saveGeneratedQuestions(
    input: unknown,
    context: { classId?: string, className?: string, courseId: string, unitId: string, topicId: string, topicName: string }
): Promise<{ success: boolean; error?: string, count?: number; synced?: boolean; topicCount?: number }> {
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

        const syncRes = await syncTopicQuestionsFiles(context.topicId);
        const safeId = context.topicId ? sanitizePathSegment(context.topicId) : '';

        return {
            success: true,
            count: questions.length,
            synced: syncRes.synced,
            topicCount: safeId ? syncRes.counts[safeId] : undefined,
        };

    } catch (error: any) {
        console.error("Error saving generated questions:", error);
        return { success: false, error: error?.message || "Üretilen sorular veritabanına kaydedilirken bir hata oluştu." };
    }
}
