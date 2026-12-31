'use server';

import fs from 'fs/promises';
import path from 'path';
import { getAdminDb } from "@/lib/firebase-admin";
import { requireTeacher, sanitizePathSegment, serializeFirestoreData } from "@/lib/server-auth";
import { invalidateAllCurriculumCaches } from '@/lib/cache-invalidation';
import { ensureContainerCurriculumFresh, recordCurriculumUpdate } from '@/lib/live-curriculum-sync';

function buildDirtyInputForStaticType(dataType: string, id: string) {
    const safeId = sanitizePathSegment(id);
    switch (dataType) {
        case 'questions':
            return { questions: [safeId] };
        case 'activities':
        case 'activityItems':
        case 'activity-items':
            return { activities: [safeId] };
        case 'flows':
            return { flows: [safeId] };
        case 'ozetler':
            return { ozetler: [safeId] };
        case 'yazilacaklar':
            return { yazilacaklar: [safeId] };
        case 'examQuestions':
            return { examQuestions: [safeId] };
        default:
            return {};
    }
}

// Helper to ensure the directory exists
async function ensureDirExists(filePath: string) {
    const dir = path.dirname(filePath);
    await fs.mkdir(dir, { recursive: true });
}

const ACTIVITY_FOLDERS = ['activities', 'activityItems', 'activity-items'];
function getMirrorFolders(dataType: string): string[] {
    if (dataType === 'activities' || dataType === 'activityItems' || dataType === 'activity-items') {
        return ACTIVITY_FOLDERS;
    }
    return [dataType];
}

export async function getStaticData(dataType: string, id: string): Promise<{ success: boolean; data?: any; error?: string }> {
    if (!dataType || !id) {
        return { success: false, error: "Veri tipi veya ID belirtilmedi." };
    }

    try {
        await requireTeacher();
        await ensureContainerCurriculumFresh();
        const safeType = sanitizePathSegment(dataType);
        const safeId = sanitizePathSegment(id);
        const candidateTypes = safeType === 'activity-items' || safeType === 'activityItems' || safeType === 'activities'
            ? [safeType, ...ACTIVITY_FOLDERS.filter(f => f !== safeType)]
            : [safeType];

        let lastError: any = null;
        for (const candidate of candidateTypes) {
            const relativePath = path.join('public', 'curriculum', candidate, `${safeId}.json`);
            const filePath = path.join(process.cwd(), relativePath);
            try {
                const fileContent = await fs.readFile(filePath, 'utf-8');
                return { success: true, data: JSON.parse(fileContent) };
            } catch (err: any) {
                lastError = err;
                if (err?.code !== 'ENOENT') break;
            }
        }

        if (lastError?.code === 'ENOENT') {
            return { success: true, data: dataType.includes('soru') || dataType === 'questions' || dataType === 'activityItems' || safeType === 'activity-items' || safeType === 'activities' ? [] : {} };
        }
        return { success: false, error: lastError?.message || 'Dosya okunurken hata oluştu.' };
    } catch (error: any) {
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
        const fileContent = JSON.stringify(data, null, 2);
        const targetFolders = getMirrorFolders(safeType);
        for (const folder of targetFolders) {
            const filePath = path.join(process.cwd(), 'public', 'curriculum', folder, `${safeId}.json`);
            await ensureDirExists(filePath);
            await fs.writeFile(filePath, fileContent, 'utf-8');
        }

        // Sayaç dosyalarını güncelle (soru / etkinlik sayıları bayat kalmasın)
        if (safeType === 'questions' || safeType === 'activities' || safeType === 'activityItems' || safeType === 'activity-items' || safeType === 'examQuestions') {
            const countFile =
                safeType === 'questions'
                    ? 'question-counts.json'
                    : safeType === 'examQuestions'
                        ? 'exam-question-counts.json'
                        : 'activity-counts.json';
            const countsPath = path.join(process.cwd(), 'public', 'curriculum', countFile);
            try {
                let counts: Record<string, number> = {};
                try { counts = JSON.parse(await fs.readFile(countsPath, 'utf-8')); } catch {}
                counts[safeId] = Array.isArray(data) ? data.length : 0;
                await fs.writeFile(countsPath, JSON.stringify(counts, null, 2), 'utf-8');
            } catch {}
        }

        // Deneme soruları düzenlendiğinde soru->konu indeksini tutarlı tut.
        if (safeType === 'examQuestions' && Array.isArray(data)) {
            const indexPath = path.join(process.cwd(), 'public', 'curriculum', 'examQuestions', 'index.json');
            try {
                let index: Record<string, string> = {};
                try { index = JSON.parse(await fs.readFile(indexPath, 'utf-8')); } catch {}
                for (const [questionId, topicKey] of Object.entries(index)) {
                    if (topicKey === safeId) delete index[questionId];
                }
                for (const item of data) {
                    const questionId = String(item?.id || '').trim();
                    if (questionId) index[questionId] = safeId;
                }
                const sorted = Object.fromEntries(Object.entries(index).sort(([a], [b]) => a.localeCompare(b)));
                await ensureDirExists(indexPath);
                await fs.writeFile(indexPath, JSON.stringify(sorted, null, 2), 'utf-8');
            } catch {}
        }

        const dirty = buildDirtyInputForStaticType(safeType, safeId);
        if (Object.keys(dirty).length > 0) {
            await recordCurriculumUpdate(dirty).catch(() => {});
        }
        await invalidateAllCurriculumCaches();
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
        await ensureContainerCurriculumFresh();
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
        const dirty = buildDirtyInputForStaticType(safeType, safeId);
        if (Object.keys(dirty).length > 0) {
            await recordCurriculumUpdate(dirty).catch(() => {});
        }
        await invalidateAllCurriculumCaches();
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
        const syncedQuestionTopicIds: string[] = [];
        const syncedActivityTopicIds: string[] = [];
        const questionCounts: Record<string, number> = {};
        const activityCounts: Record<string, number> = {};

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
            syncedQuestionTopicIds.push(safeTopicId);
            questionCounts[safeTopicId] = merged.length;
        }

        for (const [topicId, newActivities] of Object.entries(activitiesByTopic)) {
            const safeTopicId = sanitizePathSegment(topicId);
            const mergedFolders = ['activityItems', 'activities', 'activity-items'];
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
            syncedActivityTopicIds.push(safeTopicId);
            activityCounts[safeTopicId] = merged.length;
        }

        // Sayaç dosyalarını da güncelle (diğer sayfalar bayat sayı göstermesin)
        try {
            const qCountsPath = path.join(process.cwd(), 'public', 'curriculum', 'question-counts.json');
            let qCounts: Record<string, number> = {};
            try { qCounts = JSON.parse(await fs.readFile(qCountsPath, 'utf-8')); } catch {}
            Object.assign(qCounts, questionCounts);
            await fs.writeFile(qCountsPath, JSON.stringify(qCounts, null, 2), 'utf-8');
        } catch {}
        try {
            const aCountsPath = path.join(process.cwd(), 'public', 'curriculum', 'activity-counts.json');
            let aCounts: Record<string, number> = {};
            try { aCounts = JSON.parse(await fs.readFile(aCountsPath, 'utf-8')); } catch {}
            Object.assign(aCounts, activityCounts);
            await fs.writeFile(aCountsPath, JSON.stringify(aCounts, null, 2), 'utf-8');
        } catch {}

        await recordCurriculumUpdate({
            questions: syncedQuestionTopicIds,
            activities: syncedActivityTopicIds,
        });
        await invalidateAllCurriculumCaches();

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
