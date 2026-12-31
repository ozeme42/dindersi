'use server';

import { getAdminDb } from "@/lib/firebase-admin";
import { getLiveTopicYazilacaklarAction } from "@/app/teacher/smartboard/yazilacaklar/actions";
import type { Topic, YazilacaklarContent } from "@/lib/types";
import {
    ensureContainerCurriculumFresh,
    readCurriculumJsonCached,
    readCurriculumManifestCached,
} from '@/lib/live-curriculum-sync';

async function resolveTopicTitleFromManifest(topicId: string): Promise<string> {
    try {
        const manifest = await readCurriculumManifestCached();
        for (const group of manifest?.classGroups || []) {
            for (const c of group.courses || []) {
                for (const u of c.units || []) {
                    const found = (u.topics || []).find((t: any) => t.id === topicId);
                    if (found?.title) return found.title;
                }
            }
        }
    } catch {}
    return '';
}

export async function getYazilacaklarContent(
    courseId: string,
    unitId: string,
    topicId: string
): Promise<{ data?: YazilacaklarContent; title?: string; error?: string }> {
    await ensureContainerCurriculumFresh().catch(() => false);
    try {
        // 1. Statik-first + canlı birleştirici (sunucu önbellekli, statik güncelse 0 Firestore okuması)
        let title = '';
        try {
            const liveStudio = await getLiveTopicYazilacaklarAction({ courseId, unitId, topicId });
            if (liveStudio.title) title = liveStudio.title;
            if (liveStudio.success && (liveStudio.conceptDefinitions.length > 0 || liveStudio.notes.length > 0)) {
                return {
                    data: {
                        notes: liveStudio.notes,
                        conceptDefinitions: liveStudio.conceptDefinitions,
                    },
                    title
                };
            }
        } catch (liveErr) {
            console.warn("Live studio fetch warning in student yazilacaklar:", liveErr);
        }

        // 2. Statik JSON fallback (mtime önbellekli)
        const staticData = await readCurriculumJsonCached<YazilacaklarContent>(`yazilacaklar/${topicId}.json`);
        if (staticData && ((staticData.conceptDefinitions?.length || 0) > 0 || (staticData.notes?.length || 0) > 0)) {
            if (!title) title = await resolveTopicTitleFromManifest(topicId);
            return { data: staticData, title };
        }

        // 2b. Statik etkinlik dosyası fallback'i (tanımlar + cümleler)
        const actRaw = await readCurriculumJsonCached<any[]>(`activities/${topicId}.json`);
        if (Array.isArray(actRaw)) {
            const defs = actRaw
                .filter((a: any) => a?.type === 'definition' && a?.content?.term && a?.content?.definition)
                .map((a: any) => ({ concept: a.content.term, definition: a.content.definition }));
            const sentences = actRaw
                .filter((a: any) => a?.type === 'sentence' && a?.content?.text)
                .map((a: any) => a.content.text);
            if (defs.length > 0 || sentences.length > 0) {
                if (!title) title = await resolveTopicTitleFromManifest(topicId);
                return { data: { conceptDefinitions: defs, notes: sentences }, title };
            }
        }

        // 3. Firestore fallback (yalnızca statik dosya yoksa, Admin SDK tek belge)
        try {
            const adminDb = getAdminDb();
            const topicSnap = await adminDb
                .collection('courses')
                .doc(courseId)
                .collection('units')
                .doc(unitId)
                .collection('topics')
                .doc(topicId)
                .get();
            if (topicSnap.exists) {
                const topicData = topicSnap.data() as Topic;
                if (topicData.writingContent && ((topicData.writingContent.conceptDefinitions?.length || 0) > 0 || (topicData.writingContent.notes?.length || 0) > 0)) {
                    if (!title) title = topicData.title || await resolveTopicTitleFromManifest(topicId);
                    return {
                        data: JSON.parse(JSON.stringify(topicData.writingContent)),
                        title
                    };
                }
            }
        } catch (adminErr) {
            console.warn("Admin Firestore fallback warning in student yazilacaklar:", adminErr);
        }

        return { error: "Bu konu için yazılacaklar içeriği bulunamadı." };
    } catch (e: any) {
        console.error("Error fetching yazilacaklar content:", e);
        return { error: "İçerik alınırken bir veritabanı hatası oluştu." };
    }
}
