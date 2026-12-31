'use server';

import { getAdminDb } from "@/lib/firebase-admin";
import { FieldPath } from "firebase-admin/firestore";
import type { Question, ActivityItem } from "@/lib/types";
import { serializeFirestoreData } from "@/lib/server-auth";
import {
    ensureContainerCurriculumFresh,
    isStaticCurriculumSyncHealthy,
    readCurriculumJsonCached,
    readCurriculumManifestCached,
} from "@/lib/live-curriculum-sync";

export type LibraryFilter = {
    classId?: string | null;
    courseId?: string | null;
    unitId?: string | null;
    topicId?: string | null;
    type: 'questions' | 'activities';
    questionTypes?: Question['type'][];
    activityTypes?: ActivityItem['type'][];
    searchTerm?: string;
};

function mapActivityTypes(types?: ActivityItem['type'][]): string[] {
    if (!types || types.length === 0) return [];
    const mapped: string[] = [];
    for (const t of types) {
        if ((t as any) === 'terms' || (t as any) === 'term') {
            mapped.push('concept', 'definition');
        } else if ((t as any) === 'sentences' || (t as any) === 'sentence') {
            mapped.push('sentence');
        } else {
            mapped.push(t);
        }
    }
    return Array.from(new Set(mapped));
}

function resolveTopicIdsFromManifest(manifest: any, filters: LibraryFilter): string[] {
    if (filters.topicId && filters.topicId !== 'all') return [filters.topicId];
    const ids: string[] = [];
    for (const g of manifest?.classGroups || []) {
        for (const c of g.courses || []) {
            if (filters.courseId && filters.courseId !== 'all' && c.id !== filters.courseId) continue;
            if (filters.classId && filters.classId !== 'all') {
                const grade = String(g.name || '');
                const classIdMatches = filters.classId === grade || filters.classId.startsWith(`class-${grade}`);
                const classFromCourse = String((c as any).classId || '');
                if (!classIdMatches && classFromCourse !== filters.classId) continue;
            }
            for (const u of c.units || []) {
                if (filters.unitId && filters.unitId !== 'all' && u.id !== filters.unitId) continue;
                for (const t of u.topics || []) {
                    if (t?.id) ids.push(t.id);
                }
            }
        }
    }
    return ids;
}

async function readStaticTopicItems(topicId: string, isQuestions: boolean): Promise<any[]> {
    const candidates = isQuestions
        ? [`questions/${topicId}.json`]
        : [`activityItems/${topicId}.json`, `activities/${topicId}.json`, `activity-items/${topicId}.json`];
    for (const file of candidates) {
        const data = await readCurriculumJsonCached<any[]>(file);
        if (Array.isArray(data)) return data;
    }
    return [];
}

async function loadYazilacaklarDefinitions(filters: LibraryFilter): Promise<{ concept: string; definition: string }[]> {
    const extraDefs: { concept: string; definition: string }[] = [];
    const pushFrom = (list: any) => {
        if (!Array.isArray(list)) return;
        list.forEach((cd: any) => {
            const concept = cd?.concept || cd?.term || '';
            const definition = cd?.definition || cd?.meaning || '';
            if (concept) extraDefs.push({ concept: String(concept).trim(), definition: String(definition).trim() });
        });
    };

    if (filters.topicId && filters.topicId !== 'all') {
        const yaz = await readCurriculumJsonCached<any>(`yazilacaklar/${filters.topicId}.json`);
        pushFrom(yaz?.conceptDefinitions);
    }
    if (extraDefs.length > 0) return extraDefs;

    if (isStaticCurriculumSyncHealthy()) return [];
    if (filters.courseId && filters.unitId && filters.topicId && filters.topicId !== 'all') {
        try {
            const adminDb = getAdminDb();
            const snap = await adminDb
                .collection(`courses/${filters.courseId}/units/${filters.unitId}/topics`)
                .select('writingContent')
                .where(FieldPath.documentId(), '==', filters.topicId)
                .limit(1)
                .get();
            pushFrom((snap.docs[0]?.data() as any)?.writingContent?.conceptDefinitions);
        } catch {}
    }
    return extraDefs;
}

export async function getLibraryItems(filters: LibraryFilter): Promise<{ items: (Question | ActivityItem)[], error?: string }> {
    try {
        const isQuestions = filters.type === 'questions';
        const mappedActivityTypes = isQuestions ? [] : mapActivityTypes(filters.activityTypes);
        let items: any[] = [];

        await ensureContainerCurriculumFresh().catch(() => false);
        const manifest = await readCurriculumManifestCached();
        const syncHealthy = isStaticCurriculumSyncHealthy();

        const applyStaticFilters = (rawItems: any[]) => rawItems.filter((it: any) => {
            if (isQuestions && filters.questionTypes && filters.questionTypes.length > 0) {
                return filters.questionTypes.includes(it.type);
            }
            if (!isQuestions && mappedActivityTypes.length > 0) {
                return mappedActivityTypes.includes(it.type);
            }
            return true;
        });

        // 1) Statik-first: konu seçiliyse doğrudan dosyadan oku (0 Firestore okuması)
        if (filters.topicId && filters.topicId !== 'all') {
            const raw = await readStaticTopicItems(filters.topicId, isQuestions);
            if (raw.length > 0) items = applyStaticFilters(raw);
        } else {
            // Ders/ünite/sınıf filtreleri manifestteki konu ID'lerine çözülür
            const topicIds = resolveTopicIdsFromManifest(manifest, filters);
            if (topicIds.length > 0 && topicIds.length <= 120) {
                const chunks: string[][] = [];
                for (let i = 0; i < topicIds.length; i += 20) chunks.push(topicIds.slice(i, i + 20));
                for (const chunk of chunks) {
                    const results = await Promise.all(
                        chunk.map((id) => readStaticTopicItems(id, isQuestions))
                    );
                    const combined = results.flat();
                    if (combined.length > 0) items.push(...combined);
                }
                items = applyStaticFilters(items);
            }
        }

        // 2) Statik veri yoksa (veya senkronizasyon sağlıksızsa) Admin SDK sorgusu
        if (items.length === 0 && (!syncHealthy || !filters.topicId || filters.topicId === 'all')) {
            try {
                const adminDb = getAdminDb();
                const collectionName = isQuestions ? 'questions' : 'activityItems';
                let q: FirebaseFirestore.Query = adminDb.collection(collectionName);
                if (filters.topicId && filters.topicId !== 'all') {
                    q = q.where('topicId', '==', filters.topicId);
                } else if (filters.unitId && filters.unitId !== 'all') {
                    q = q.where('unitId', '==', filters.unitId);
                } else if (filters.courseId && filters.courseId !== 'all') {
                    q = q.where('courseId', '==', filters.courseId);
                } else {
                    q = q.limit(200);
                }
                const snap = await q.get();
                items = snap.docs.map((d) => ({ id: d.id, ...(serializeFirestoreData(d.data() as any) as any) }));
                items = applyStaticFilters(items);
            } catch (queryErr) {
                console.warn('Library Firestore query failed:', queryErr);
            }
        }

        // 3) Tanım kartı istenmişse ve hâlâ boşsa Yazılacaklar kavram tanımları
        const wantsDefinition = !isQuestions && mappedActivityTypes.includes('definition');
        if (wantsDefinition && items.length === 0 && filters.topicId && filters.topicId !== 'all') {
            const extraDefs = await loadYazilacaklarDefinitions(filters);
            if (extraDefs.length > 0) {
                items = extraDefs.map((cd, idx) => ({
                    id: `yaz-def-${idx}`,
                    type: cd.definition ? 'definition' : 'concept',
                    courseId: filters.courseId || '',
                    unitId: filters.unitId || '',
                    topicId: filters.topicId || '',
                    content: cd.definition
                        ? { term: cd.concept, definition: cd.definition }
                        : { text: cd.concept },
                }));
            }
        }

        const onlyDefinitionRequested = filters.activityTypes?.length === 1 && filters.activityTypes.includes('definition');
        const onlyConceptRequested = filters.activityTypes?.length === 1 && filters.activityTypes.includes('concept');
        if (onlyDefinitionRequested) {
            items = items.filter((item: any) => {
                if (item.type !== 'definition') return false;
                const def = item.content?.definition || item.definition;
                return !!(def && String(def).trim().length > 0);
            });
        } else if (onlyConceptRequested) {
            items = items.filter((item: any) => item.type === 'concept');
        }

        if (filters.searchTerm && filters.searchTerm.trim()) {
            const term = filters.searchTerm.toLowerCase().trim();
            items = items.filter((item: any) => {
                const haystack = [
                    item.text, item.title, item.concept, item.term, item.definition,
                    item.content?.text, item.content?.term, item.content?.concept, item.content?.definition,
                ];
                return haystack.some((v) => typeof v === 'string' && v.toLowerCase().includes(term));
            });
        }

        return { items: JSON.parse(JSON.stringify(items)) };
    } catch (e: any) {
        console.error("Error fetching library items:", e);
        return { error: "Kütüphane verileri alınırken bir hata oluştu: " + e.message, items: [] };
    }
}
