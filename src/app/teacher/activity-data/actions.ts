

'use server';

import { getAdminDb } from "@/lib/firebase-admin";
import { FieldValue } from "firebase-admin/firestore";
import { commitBatchInChunks, requireTeacher, sanitizePathSegment, serializeFirestoreData } from "@/lib/server-auth";
import { z } from "zod";
import type { AiActivityDataOutput } from "@/ai/flows/generate-activity-data-flow";
import type { CategorizationGameData, ActivityItem } from "@/lib/types";
import fs from 'fs/promises';
import path from 'path';
import { invalidateAllCurriculumCaches } from '@/lib/cache-invalidation';
import {
    ensureContainerCurriculumFresh,
    isStaticCurriculumSyncHealthy,
    readCurriculumJsonCached,
    recordCurriculumUpdate,
} from '@/lib/live-curriculum-sync';

const ACTIVITIES_DIR = path.join(process.cwd(), 'public', 'curriculum', 'activities');
const ACTIVITY_ITEMS_DIR = path.join(process.cwd(), 'public', 'curriculum', 'activityItems');
const ACTIVITY_ITEMS_LEGACY_DIR = path.join(process.cwd(), 'public', 'curriculum', 'activity-items');
const ACTIVITY_COUNTS_PATH = path.join(process.cwd(), 'public', 'curriculum', 'activity-counts.json');

/**
 * Bir konunun etkinlik öğelerini statik dosyadan (mtime önbellekli, 0 Firestore okuması)
 * döner; dosya yoksa ve statik senkronizasyon sağlıksızsa Admin SDK fallback çalışır.
 */
export async function getTopicActivityItemsAction(topicId: string): Promise<ActivityItem[]> {
    if (!topicId) return [];
    await ensureContainerCurriculumFresh().catch(() => false);
    const safeTopicId = sanitizePathSegment(topicId);
    const staticList = await readCurriculumJsonCached<any[]>(`activityItems/${safeTopicId}.json`);
    if (Array.isArray(staticList)) {
        return staticList.map((item: any) => ({
            ...item,
            createdAt: item?.createdAt || new Date(0).toISOString(),
        })) as ActivityItem[];
    }
    if (isStaticCurriculumSyncHealthy()) {
        return [];
    }
    try {
        const adminDb = getAdminDb();
        const snap = await adminDb.collection('activityItems').where('topicId', '==', topicId).get();
        return snap.docs.map((d) => {
            const data = serializeFirestoreData(d.data() as any) as any;
            return {
                id: d.id,
                ...data,
                createdAt: data?.createdAt || new Date(0).toISOString(),
            } as ActivityItem;
        });
    } catch (error) {
        console.warn('getTopicActivityItemsAction warning:', error);
        return [];
    }
}

let activityCountsWriteQueue: Promise<void> = Promise.resolve();

function runActivityCountsUpdate(updater: (counts: Record<string, number>) => void): Promise<void> {
    const task = activityCountsWriteQueue.then(async () => {
        let counts: Record<string, number> = {};
        try {
            const existing = await fs.readFile(ACTIVITY_COUNTS_PATH, 'utf-8');
            counts = JSON.parse(existing);
        } catch {}

        updater(counts);

        await fs.mkdir(path.dirname(ACTIVITY_COUNTS_PATH), { recursive: true });
        await fs.writeFile(ACTIVITY_COUNTS_PATH, JSON.stringify(counts, null, 2), 'utf-8');
    });
    activityCountsWriteQueue = task.catch(() => {});
    return task;
}

async function collectAffectedActivityTopicIds(
    adminDb: FirebaseFirestore.Firestore,
    itemIds: string[],
    explicitTopicId?: string | null
): Promise<string[]> {
    const topicIds = new Set<string>();
    if (explicitTopicId) topicIds.add(explicitTopicId);

    const chunkSize = 100;
    for (let i = 0; i < itemIds.length; i += chunkSize) {
        const chunk = itemIds.slice(i, i + chunkSize).filter(Boolean);
        if (chunk.length === 0) continue;
        const refs = chunk.map(id => adminDb.collection("activityItems").doc(id));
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

export async function syncTopicActivityFiles(
    topicIdOrIds?: string | (string | null | undefined)[] | null,
    options?: { skipRecord?: boolean }
) {
    const rawList = Array.isArray(topicIdOrIds) ? topicIdOrIds : [topicIdOrIds];
    const safeTopicIds = Array.from(
        new Set(
            rawList
                .filter((id): id is string => typeof id === 'string' && id.trim().length > 0)
                .map(id => sanitizePathSegment(id))
        )
    );
    if (safeTopicIds.length === 0) return;

    try {
        const adminDb = getAdminDb();
        await Promise.all([
            fs.mkdir(ACTIVITIES_DIR, { recursive: true }),
            fs.mkdir(ACTIVITY_ITEMS_DIR, { recursive: true }),
            fs.mkdir(ACTIVITY_ITEMS_LEGACY_DIR, { recursive: true }),
        ]);

        const updatedCounts: Record<string, number> = {};

        await Promise.all(
            safeTopicIds.map(async (safeTopicId) => {
                const allTopicItemsSnap = await adminDb.collection("activityItems").where("topicId", "==", safeTopicId).get();
                const allItems = allTopicItemsSnap.docs.map(d => ({ id: d.id, ...serializeFirestoreData(d.data()) }));
                const jsonStr = JSON.stringify(allItems, null, 2);

                await Promise.all([
                    fs.writeFile(path.join(ACTIVITIES_DIR, `${safeTopicId}.json`), jsonStr, 'utf-8'),
                    fs.writeFile(path.join(ACTIVITY_ITEMS_DIR, `${safeTopicId}.json`), jsonStr, 'utf-8'),
                    fs.writeFile(path.join(ACTIVITY_ITEMS_LEGACY_DIR, `${safeTopicId}.json`), jsonStr, 'utf-8'),
                ]);

                updatedCounts[safeTopicId] = allItems.length;
            })
        );

        await runActivityCountsUpdate((counts) => {
            for (const [tId, count] of Object.entries(updatedCounts)) {
                if (count > 0) counts[tId] = count;
                else delete counts[tId];
            }
        });

        if (!options?.skipRecord) {
            await recordCurriculumUpdate({ activities: safeTopicIds });
        }
        await invalidateAllCurriculumCaches(['/teacher/activity-data', '/teacher/activities']);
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
        let previousTopicId: string | undefined;
        if (id && !id.startsWith('new-') && !id.startsWith('static-')) {
            const existingSnap = await adminDb.collection("activityItems").doc(id).get();
            previousTopicId = existingSnap.data()?.topicId;
            await adminDb.collection("activityItems").doc(id).update(dataToSave);
        } else {
            const docRef = await adminDb.collection("activityItems").add({
                ...dataToSave,
                createdAt: FieldValue.serverTimestamp()
            });
            savedId = docRef.id;
        }

        await syncTopicActivityFiles([previousTopicId, dataToSave.topicId]);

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
        const affectedTopicIds = await collectAffectedActivityTopicIds(adminDb, itemIds, topicId);

        await commitBatchInChunks(adminDb, itemIds, (batch, id) => {
            batch.delete(adminDb.collection("activityItems").doc(id));
        });

        await syncTopicActivityFiles(affectedTopicIds);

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

        return { success: true, count: itemsToInsert.length };

    } catch (error: any) {
        console.error("Error adding bulk activity data:", error);
        return { success: false, error: error?.message || "Veriler eklenirken bir hata oluştu." };
    }
}
