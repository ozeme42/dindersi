'use server';

import fs from 'fs/promises';
import path from 'path';
import { getAdminDb } from "@/lib/firebase-admin";
import { requireTeacher, sanitizePathSegment, serializeFirestoreData } from "@/lib/server-auth";
import { clearStaticGameCache } from '@/lib/quiz-actions';
import { clearCurriculumSelectionCache } from '@/components/actions/get-curriculum-for-selection';
import { clearQuestionBankCache } from '@/app/student/soru-bankasi/actions';

// Helper to ensure the directory exists
async function ensureDirExists(filePath: string) {
    const dir = path.dirname(filePath);
    await fs.mkdir(dir, { recursive: true });
}

export async function getStaticData(dataType: string, id: string): Promise<{ success: boolean; data?: any; error?: string }> {
    if (!dataType || !id) {
        return { success: false, error: "Veri tipi veya ID belirtilmedi." };
    }

    try {
        await requireTeacher();
        const safeType = sanitizePathSegment(dataType);
        const safeId = sanitizePathSegment(id);
        const relativePath = path.join('public', 'curriculum', safeType, `${safeId}.json`);
        const filePath = path.join(process.cwd(), relativePath);

        await ensureDirExists(filePath);
        const fileContent = await fs.readFile(filePath, 'utf-8');
        return { success: true, data: JSON.parse(fileContent) };
    } catch (error: any) {
        if (error.code === 'ENOENT') {
            return { success: true, data: dataType.includes('soru') || dataType === 'questions' || dataType === 'activityItems' ? [] : {} };
        }
        return { success: false, error: error?.message || 'Dosya okunurken hata oluştu.' };
    }
}

export async function saveStaticData(dataType: string, id: string, data: any): Promise<{ success: boolean; error?: string }> {
    if (!dataType || !id) {
        return { success: false, error: "Veri tipi veya ID belirtilmedi." };
    }

    try {
        await requireTeacher();
        const safeType = sanitizePathSegment(dataType);
        const safeId = sanitizePathSegment(id);
        const relativePath = path.join('public', 'curriculum', safeType, `${safeId}.json`);
        const filePath = path.join(process.cwd(), relativePath);

        await ensureDirExists(filePath);
        const fileContent = JSON.stringify(data, null, 2);
        await fs.writeFile(filePath, fileContent, 'utf-8');
        clearStaticGameCache();
        clearCurriculumSelectionCache();
        clearQuestionBankCache();
        return { success: true };
    } catch (error: any) {
        return { success: false, error: error?.message || 'Dosya yazılırken hata oluştu.' };
    }
}

export async function getStaticHtmlContent(dataType: string, id: string): Promise<{ success: boolean; data?: string; error?: string }> {
    if (!dataType || !id) {
        return { success: false, error: "Veri tipi veya ID belirtilmedi." };
    }

    try {
        await requireTeacher();
        const safeType = sanitizePathSegment(dataType);
        const safeId = sanitizePathSegment(id);
        const relativePath = path.join('public', 'curriculum', safeType, `${safeId}.html`);
        const filePath = path.join(process.cwd(), relativePath);

        await ensureDirExists(filePath);
        const fileContent = await fs.readFile(filePath, 'utf-8');
        return { success: true, data: fileContent };
    } catch (error: any) {
        if (error.code === 'ENOENT') {
            return { success: true, data: '' };
        }
        return { success: false, error: error?.message || 'HTML dosyası okunurken hata oluştu.' };
    }
}

export async function saveStaticHtmlContent(dataType: string, id: string, content: string): Promise<{ success: boolean; error?: string }> {
    if (!dataType || !id) {
        return { success: false, error: "Veri tipi veya ID belirtilmedi." };
    }

    try {
        await requireTeacher();
        const safeType = sanitizePathSegment(dataType);
        const safeId = sanitizePathSegment(id);
        const relativePath = path.join('public', 'curriculum', safeType, `${safeId}.html`);
        const filePath = path.join(process.cwd(), relativePath);

        await ensureDirExists(filePath);
        await fs.writeFile(filePath, content, 'utf-8');
        return { success: true };
    } catch (error: any) {
        return { success: false, error: error?.message || 'HTML dosyası yazılırken hata oluştu.' };
    }
}

export async function syncFirestoreToJson(): Promise<{ success: boolean; message?: string; syncedQuestions?: number; syncedActivities?: number; error?: string }> {
    try {
        await requireTeacher();
        const adminDb = getAdminDb();

        const [questionsSnap, activitiesSnap] = await Promise.all([
            adminDb.collection("questions").get(),
            adminDb.collection("activityItems").get(),
        ]);

        const questionsByTopic: Record<string, any[]> = {};
        questionsSnap.docs.forEach(doc => {
            const data: any = { id: doc.id, ...serializeFirestoreData(doc.data()) };
            const topicId = data.topicId;
            if (topicId) {
                if (!questionsByTopic[topicId]) questionsByTopic[topicId] = [];
                questionsByTopic[topicId].push(data);
            }
        });

        const activitiesByTopic: Record<string, any[]> = {};
        activitiesSnap.docs.forEach(doc => {
            const data: any = { id: doc.id, ...serializeFirestoreData(doc.data()) };
            const topicId = data.topicId;
            if (topicId) {
                if (!activitiesByTopic[topicId]) activitiesByTopic[topicId] = [];
                activitiesByTopic[topicId].push(data);
            }
        });

        let totalQuestions = 0;
        let totalActivities = 0;

        for (const [topicId, newQuestions] of Object.entries(questionsByTopic)) {
            const safeTopicId = sanitizePathSegment(topicId);
            const filePath = path.join(process.cwd(), 'public', 'curriculum', 'questions', `${safeTopicId}.json`);
            await ensureDirExists(filePath);

            let existing: any[] = [];
            try {
                const content = await fs.readFile(filePath, 'utf-8');
                existing = JSON.parse(content);
            } catch {}

            const existingTexts = new Set(existing.map(q => (q.text || q.questionText || q.id || '').trim().toLowerCase()));
            const merged = [...existing];

            for (const q of newQuestions) {
                const key = (q.text || q.questionText || q.id || '').trim().toLowerCase();
                if (!existingTexts.has(key)) {
                    merged.push(q);
                    existingTexts.add(key);
                    totalQuestions++;
                }
            }

            await fs.writeFile(filePath, JSON.stringify(merged, null, 2), 'utf-8');
        }

        for (const [topicId, newActivities] of Object.entries(activitiesByTopic)) {
            const safeTopicId = sanitizePathSegment(topicId);
            const mergedFolders = ['activityItems', 'activities'];
            let merged: any[] = [];

            const primaryPath = path.join(process.cwd(), 'public', 'curriculum', 'activityItems', `${safeTopicId}.json`);
            try {
                const content = await fs.readFile(primaryPath, 'utf-8');
                merged = JSON.parse(content);
            } catch {}

            const existingKeys = new Set(merged.map(a => {
                const text = a.content?.text || a.content?.term || a.id || '';
                return `${a.type || ''}_${text.trim().toLowerCase()}`;
            }));

            for (const a of newActivities) {
                const text = a.content?.text || a.content?.term || a.id || '';
                const key = `${a.type || ''}_${text.trim().toLowerCase()}`;
                if (!existingKeys.has(key)) {
                    merged.push(a);
                    existingKeys.add(key);
                    totalActivities++;
                }
            }

            const jsonStr = JSON.stringify(merged, null, 2);
            for (const folder of mergedFolders) {
                const targetPath = path.join(process.cwd(), 'public', 'curriculum', folder, `${safeTopicId}.json`);
                await ensureDirExists(targetPath);
                await fs.writeFile(targetPath, jsonStr, 'utf-8');
            }
        }

        clearStaticGameCache();
        clearCurriculumSelectionCache();
        clearQuestionBankCache();

        return {
            success: true,
            syncedQuestions: totalQuestions,
            syncedActivities: totalActivities,
            message: `Senkronizasyon tamamlandı: ${totalQuestions} soru ve ${totalActivities} etkinlik JSON dosyalarına aktarıldı.`
        };
    } catch (error: any) {
        console.error("Sync error:", error);
        return { success: false, error: error.message || "Senkronizasyon sırasında hata oluştu." };
    }
}
