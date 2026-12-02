

'use server';

import { getAdminDb } from "@/lib/firebase-admin";
import { FieldValue } from "firebase-admin/firestore";
import { commitBatchInChunks, requireTeacher, sanitizePathSegment, serializeFirestoreData } from "@/lib/server-auth";
import { z } from "zod";
import type { AiActivityDataOutput } from "@/ai/flows/generate-activity-data-flow";
import type { CategorizationGameData, ActivityItem } from "@/lib/types";
import fs from 'fs/promises';
import path from 'path';
import { clearStaticGameCache } from '@/lib/quiz-actions';

export async function syncTopicActivityFiles(topicId?: string | null) {
    if (!topicId) return;
    try {
        const safeTopicId = sanitizePathSegment(topicId);
        const adminDb = getAdminDb();
        const allTopicItemsSnap = await adminDb.collection("activityItems").where("topicId", "==", safeTopicId).get();
        const allItems = allTopicItemsSnap.docs.map(d => ({ id: d.id, ...serializeFirestoreData(d.data()) }));
        const jsonStr = JSON.stringify(allItems, null, 2);
        
        const dir1 = path.join(process.cwd(), 'public', 'curriculum', 'activities');
        const dir2 = path.join(process.cwd(), 'public', 'curriculum', 'activityItems');
        await fs.mkdir(dir1, { recursive: true }).catch(() => {});
        await fs.mkdir(dir2, { recursive: true }).catch(() => {});
        await fs.writeFile(path.join(dir1, `${safeTopicId}.json`), jsonStr, 'utf-8').catch(() => {});
        await fs.writeFile(path.join(dir2, `${safeTopicId}.json`), jsonStr, 'utf-8').catch(() => {});

        try {
            const countsFilePath = path.join(process.cwd(), 'public', 'curriculum', 'activity-counts.json');
            let counts: Record<string, number> = {};
            try {
                const existing = await fs.readFile(countsFilePath, 'utf-8');
                counts = JSON.parse(existing);
            } catch {}
            counts[safeTopicId] = allItems.length;
            await fs.writeFile(countsFilePath, JSON.stringify(counts, null, 2), 'utf-8').catch(() => {});
        } catch {}
    } catch (fsErr) {
        console.warn("Could not sync activity files:", fsErr);
    }
}

export async function saveGeneratedActivityItems({ courseId, unitId, topicId, content }: { courseId: string; unitId: string; topicId: string; content: AiActivityDataOutput }) {
    if (!courseId || !unitId || !topicId) {
        return { success: false, error: "Konu bağlamı eksik." };
    }

    try {
        await requireTeacher();
        const adminDb = getAdminDb();
        const querySnapshot = await adminDb.collection("activityItems").where("topicId", "==", topicId).get();
        
        const existingConcepts = new Set<string>();
        const existingDefinitions = new Set<string>();
        const existingSentences = new Set<string>();

        querySnapshot.forEach(doc => {
            const item = doc.data() as ActivityItem;
            if (item.type === 'concept') {
                existingConcepts.add((item.content.text || '').toLowerCase());
            } else if (item.type === 'definition') {
                const key = `${(item.content.term || '').toLowerCase()}|${(item.content.definition || '').toLowerCase()}`;
                existingDefinitions.add(key);
            } else if (item.type === 'sentence') {
                existingSentences.add((item.content.text || '').toLowerCase());
            }
        });

        const uniqueConcepts = content.concepts?.filter(c => !existingConcepts.has(c.toLowerCase()));
        const uniqueDefinitions = content.conceptDefinitions?.filter(d => {
            const key = `${(d.concept || '').toLowerCase()}|${(d.definition || '').toLowerCase()}`;
            return !existingDefinitions.has(key);
        });
        const uniqueSentences = content.summarySentences?.filter(s => !existingSentences.has(s.toLowerCase()));

        const itemsToInsert: Array<Record<string, any>> = [];
        uniqueConcepts?.forEach(conceptText => {
            itemsToInsert.push({
                type: 'concept',
                content: { text: conceptText },
                courseId, unitId, topicId,
                createdAt: FieldValue.serverTimestamp(),
            });
        });

        uniqueDefinitions?.forEach(pair => {
            itemsToInsert.push({
                type: 'definition',
                content: { term: pair.concept, definition: pair.definition },
                courseId, unitId, topicId,
                createdAt: FieldValue.serverTimestamp(),
            });
        });

        uniqueSentences?.forEach(sentenceText => {
            itemsToInsert.push({
                type: 'sentence',
                content: { text: sentenceText },
                courseId, unitId, topicId,
                createdAt: FieldValue.serverTimestamp(),
            });
        });
        
        if (itemsToInsert.length > 0) {
            const activityItemsCollection = adminDb.collection("activityItems");
            await commitBatchInChunks(adminDb, itemsToInsert, (batch, data) => {
                batch.set(activityItemsCollection.doc(), data);
            });
            await clearStaticGameCache();
            await syncTopicActivityFiles(topicId);
        }

        return { success: true, count: itemsToInsert.length };
    } catch (error: any) {
        console.error("Error saving generated activity items:", error);
        return { success: false, error: error?.message || "Etkinlik verileri kaydedilirken bir hata oluştu." };
    }
}


export async function saveActivityItem(item: Partial<ActivityItem>): Promise<{ success: boolean, error?: string, id?: string }> {
    const { id, ...dataToSave } = item;
    try {
        await requireTeacher();
        const adminDb = getAdminDb();

        if (dataToSave.content?.categories && Array.isArray(dataToSave.content.categories)) {
            dataToSave.content.categories = dataToSave.content.categories.map((cat: any) => (typeof cat === 'object' ? cat?.value : cat));
        }

        let savedId = id;
        if (id && !id.startsWith('new-') && !id.startsWith('static-')) {
            await adminDb.collection("activityItems").doc(id).update(dataToSave);
        } else {
            const docRef = await adminDb.collection("activityItems").add({
                ...dataToSave,
                createdAt: FieldValue.serverTimestamp()
            });
            savedId = docRef.id;
        }

        await clearStaticGameCache();

        if (dataToSave.topicId) {
            await syncTopicActivityFiles(dataToSave.topicId);
        }

        return { success: true, id: savedId };
    } catch(error: any) {
        console.error("Error saving activity item:", error);
        return { success: false, error: error?.message || "Veri kaydedilirken bir hata oluştu." };
    }
}


export async function deleteBulkActivityItems(itemIds: string[], topicId?: string | null): Promise<{ success: boolean; error?: string; count?: number }> {
    if (!itemIds || itemIds.length === 0) {
        return { success: false, error: "Silinecek veri seçilmedi." };
    }

    try {
        await requireTeacher();
        const adminDb = getAdminDb();
        await commitBatchInChunks(adminDb, itemIds, (batch, id) => {
            batch.delete(adminDb.collection("activityItems").doc(id));
        });

        if (topicId) {
            await syncTopicActivityFiles(topicId);
            await clearStaticGameCache();
        }

        return { success: true, count: itemIds.length };

    } catch (error: any) {
        console.error("Error deleting bulk activity items:", error);
        return { success: false, error: error?.message || "Veriler silinirken bir hata oluştu." };
    }
}


const BulkImportContentSchema = z.object({
  concepts: z.array(z.string()).optional(),
  conceptDefinitions: z.array(z.object({concept: z.string().min(1), definition: z.string().min(1)})).optional(),
  summarySentences: z.array(z.string()).optional(),
  categorizationGames: z.array(z.custom<CategorizationGameData>()).optional(),
});


export async function importBulkActivityData(
    input: unknown,
    context: { courseId: string; unitId: string; topicId: string; }
): Promise<{ success: boolean; error?: string; count?: number }> {
    const validation = BulkImportContentSchema.safeParse(input);
    if (!validation.success) {
      return { success: false, error: 'JSON verisi doğrulanamadı. Lütfen formattaki alanları ve veri tiplerini kontrol edin.' };
    }
    
    try {
        await requireTeacher();
        const adminDb = getAdminDb();
        const { concepts, conceptDefinitions, summarySentences, categorizationGames } = validation.data;
        const { courseId, unitId, topicId } = context;

        const querySnapshot = await adminDb.collection("activityItems").where("topicId", "==", topicId).get();
        
        const existingConcepts = new Set<string>();
        const existingDefinitions = new Set<string>();
        const existingSentences = new Set<string>();
        const existingCategorizationTitles = new Set<string>();

        querySnapshot.forEach(doc => {
            const item = doc.data() as ActivityItem;
            if (item.type === 'concept') {
                existingConcepts.add((item.content.text || '').toLowerCase());
            } else if (item.type === 'definition') {
                const key = `${(item.content.term || '').toLowerCase()}|${(item.content.definition || '').toLowerCase()}`;
                existingDefinitions.add(key);
            } else if (item.type === 'sentence') {
                existingSentences.add((item.content.text || '').toLowerCase());
            } else if (item.type === 'categorization') {
                existingCategorizationTitles.add((item.content.title || '').toLowerCase());
            }
        });

        const itemsToInsert: Array<Record<string, any>> = [];
            
        concepts?.forEach(conceptText => {
            if (!existingConcepts.has(conceptText.toLowerCase())) {
                itemsToInsert.push({ type: 'concept', content: { text: conceptText }, courseId, unitId, topicId, createdAt: FieldValue.serverTimestamp() });
                existingConcepts.add(conceptText.toLowerCase());
            }
        });
        
        conceptDefinitions?.forEach(pair => {
            const definitionKey = `${(pair.concept || '').toLowerCase()}|${(pair.definition || '').toLowerCase()}`;
            const conceptText = pair.concept;
            
            if (!existingDefinitions.has(definitionKey)) {
                itemsToInsert.push({ type: 'definition', content: { term: pair.concept, definition: pair.definition }, courseId, unitId, topicId, createdAt: FieldValue.serverTimestamp() });
                existingDefinitions.add(definitionKey);
            }

            if (conceptText && !existingConcepts.has(conceptText.toLowerCase())) {
                itemsToInsert.push({ type: 'concept', content: { text: conceptText }, courseId, unitId, topicId, createdAt: FieldValue.serverTimestamp() });
                existingConcepts.add(conceptText.toLowerCase());
            }
        });

        summarySentences?.forEach(sentenceText => {
            if (!existingSentences.has(sentenceText.toLowerCase())) {
                itemsToInsert.push({ type: 'sentence', content: { text: sentenceText }, courseId, unitId, topicId, createdAt: FieldValue.serverTimestamp() });
                existingSentences.add(sentenceText.toLowerCase());
            }
        });
        
        categorizationGames?.forEach(game => {
            if (game.title && !existingCategorizationTitles.has(game.title.toLowerCase())) {
                itemsToInsert.push({ type: 'categorization', content: game, courseId, unitId, topicId, createdAt: FieldValue.serverTimestamp() });
                existingCategorizationTitles.add(game.title.toLowerCase());
            }
        });
        
        if (itemsToInsert.length === 0) {
            return { success: true, count: 0, error: "Eklenecek yeni ve benzersiz veri bulunamadı. Tüm veriler zaten mevcut." };
        }

        const activityItemsCollection = adminDb.collection("activityItems");
        await commitBatchInChunks(adminDb, itemsToInsert, (batch, data) => {
            batch.set(activityItemsCollection.doc(), data);
        });
        await syncTopicActivityFiles(topicId);
        await clearStaticGameCache();

        return { success: true, count: itemsToInsert.length };

    } catch (error: any) {
        console.error("Error adding bulk activity data:", error);
        return { success: false, error: error?.message || "Veriler eklenirken bir hata oluştu." };
    }
}
