'use server';

import { FieldPath } from 'firebase-admin/firestore';
import { getAdminDb } from '@/lib/firebase-admin';
import {
    ensureContainerCurriculumFresh,
    readCurriculumManifestCached,
} from '@/lib/live-curriculum-sync';

export type LessonNotesFallbackTopic = {
    id: string;
    title: string;
    hasOzetContent?: boolean;
    hasYazilacaklarContent?: boolean;
    hasFlowContent?: boolean;
};

export type LessonNotesFallbackResult = {
    courseTitle?: string;
    unitTitle?: string;
    unitHtmlContent?: string;
    topics?: LessonNotesFallbackTopic[];
    topic?: { id: string; title: string; hasFlowContent?: boolean };
};

export type LessonNotesNavUnit = {
    id: string;
    title: string;
    hasUnitOzet: boolean;
    topics: Array<{
        id: string;
        title: string;
        unitId: string;
        unitTitle: string;
        hasOzetContent: boolean;
        hasYazilacaklarContent: boolean;
        hasFlowContent: boolean;
    }>;
};

export type LessonNotesPageContext = {
    found: boolean;
    courseTitle: string;
    unitTitle: string;
    unitHtmlContent: string;
    navUnits: LessonNotesNavUnit[];
    sortedTopics: LessonNotesFallbackTopic[];
    topicTitle: string;
    topicHasFlow: boolean;
};

function sortByTitle<T extends { title?: string }>(items: T[]): T[] {
    return [...(items || [])].sort((a, b) =>
        (a.title || '').localeCompare(b.title || '', 'tr', { numeric: true })
    );
}

/**
 * Ders notları sayfası için yalnızca ilgili dersin navigasyon ağacını ve konu
 * bilgisini döner. Manifest sunucuda mtime önbelleğiyle okunur; istemciye tüm
 * manifest dosyası indirilmez (ciddi veri tasarrufu).
 */
export async function getLessonNotesPageContextAction(params: {
    courseId: string;
    unitId: string;
    topicId: string;
}): Promise<LessonNotesPageContext> {
    const empty: LessonNotesPageContext = {
        found: false,
        courseTitle: '',
        unitTitle: '',
        unitHtmlContent: '',
        navUnits: [],
        sortedTopics: [],
        topicTitle: '',
        topicHasFlow: false,
    };
    const { courseId, unitId, topicId } = params;
    if (!courseId) return empty;

    try {
        await ensureContainerCurriculumFresh();
        const manifest = await readCurriculumManifestCached();
        let course: any = null;
        if (manifest?.classGroups) {
            for (const group of manifest.classGroups) {
                const found = (group.courses || []).find((c: any) => c.id === courseId);
                if (found) {
                    course = found;
                    break;
                }
            }
        }
        if (!course) return empty;

        const sortedUnits = sortByTitle<any>(course.units || []);
        const navUnits: LessonNotesNavUnit[] = sortedUnits.map((un: any) => ({
            id: un.id,
            title: un.title || 'Ünite',
            hasUnitOzet: Boolean(un.hasUnitOzet),
            topics: sortByTitle<any>(un.topics || []).map((top: any) => ({
                id: top.id,
                title: top.title || 'Konu',
                unitId: un.id,
                unitTitle: un.title || 'Ünite',
                hasOzetContent: Boolean(top.hasOzetContent),
                hasYazilacaklarContent: Boolean(top.hasYazilacaklarContent),
                hasFlowContent: Boolean(top.hasFlowContent),
            })),
        }));

        const unit = sortedUnits.find((u: any) => u.id === unitId);
        const sortedTopics: LessonNotesFallbackTopic[] = sortByTitle<any>(unit?.topics || []).map((t: any) => ({
            id: t.id,
            title: t.title || 'Konu',
            hasOzetContent: Boolean(t.hasOzetContent),
            hasYazilacaklarContent: Boolean(t.hasYazilacaklarContent),
            hasFlowContent: Boolean(t.hasFlowContent),
        }));
        const topic = (unit?.topics || []).find((t: any) => t.id === topicId);

        return {
            found: true,
            courseTitle: course.title || '',
            unitTitle: unit?.title || '',
            unitHtmlContent: typeof unit?.htmlContent === 'string' ? unit.htmlContent : '',
            navUnits,
            sortedTopics,
            topicTitle: topic?.title || '',
            topicHasFlow: Boolean(topic?.hasFlowContent),
        };
    } catch (error) {
        console.warn('getLessonNotesPageContextAction warning:', error);
        return empty;
    }
}

async function getDocSelected(collectionPath: string, id: string, fields: string[]): Promise<any | null> {
    try {
        const adminDb = getAdminDb();
        const snap = await adminDb
            .collection(collectionPath)
            .select(...fields)
            .where(FieldPath.documentId(), '==', id)
            .limit(1)
            .get();
        if (snap.empty) return null;
        const d = snap.docs[0];
        return { id: d.id, ...(d.data() as any) };
    } catch {
        return null;
    }
}

/**
 * Ders notları sayfası için manifestte bulunamayan ders/ünite/konu bilgilerini
 * Admin SDK ile minimal alanlarla döner. İstemci Firestore okuması yapılmaz.
 */
export async function getLessonNotesFallbackAction(params: {
    courseId: string;
    unitId?: string;
    topicId?: string;
    needCourse?: boolean;
    needUnit?: boolean;
    needUnitTopics?: boolean;
    needUnitHtml?: boolean;
    needTopic?: boolean;
}): Promise<LessonNotesFallbackResult> {
    const { courseId, unitId, topicId } = params;
    const result: LessonNotesFallbackResult = {};

    try {
        await ensureContainerCurriculumFresh();
        const adminDb = getAdminDb();

        const tasks: Promise<void>[] = [];

        if (params.needCourse && courseId) {
            tasks.push((async () => {
                const course = await getDocSelected('courses', courseId, ['title']);
                if (course?.title) result.courseTitle = String(course.title);
            })());
        }

        if (params.needUnit && courseId && unitId) {
            const fields = ['title'];
            if (params.needUnitHtml) fields.push('htmlContent');
            tasks.push((async () => {
                const unit = await getDocSelected(`courses/${courseId}/units`, unitId, fields);
                if (unit?.title) result.unitTitle = String(unit.title);
                if (typeof unit?.htmlContent === 'string' && unit.htmlContent.trim()) {
                    result.unitHtmlContent = unit.htmlContent;
                }
            })());
        }

        if (params.needUnitTopics && courseId && unitId) {
            tasks.push((async () => {
                const snap = await adminDb
                    .collection(`courses/${courseId}/units/${unitId}/topics`)
                    .select('title', 'hasOzetContent', 'hasYazilacaklarContent', 'hasFlowContent')
                    .get();
                result.topics = snap.docs
                    .map(d => {
                        const data = d.data() as any;
                        return {
                            id: d.id,
                            title: String(data?.title || 'Konu'),
                            hasOzetContent: Boolean(data?.hasOzetContent),
                            hasYazilacaklarContent: Boolean(data?.hasYazilacaklarContent),
                            hasFlowContent: Boolean(data?.hasFlowContent),
                        };
                    })
                    .sort((a, b) => a.title.localeCompare(b.title, 'tr', { numeric: true }));
            })());
        }

        if (params.needTopic && courseId && unitId && topicId) {
            tasks.push((async () => {
                const topic = await getDocSelected(
                    `courses/${courseId}/units/${unitId}/topics`,
                    topicId,
                    ['title', 'hasFlowContent']
                );
                if (topic) {
                    result.topic = {
                        id: topic.id,
                        title: String(topic.title || ''),
                        hasFlowContent: Boolean(topic.hasFlowContent),
                    };
                }
            })());
        }

        await Promise.all(tasks);
    } catch (error) {
        console.warn('getLessonNotesFallbackAction warning:', error);
    }

    return result;
}

/**
 * Statik dosyalarda tanım bulunamadığında activityItems koleksiyonundan
 * yalnızca gerekli alanları (select) okuyarak tanım fallback'i sağlar.
 */
export async function getTopicDefinitionsFallbackAction(
    topicId: string
): Promise<{ concept: string; definition: string }[]> {
    if (!topicId) return [];
    try {
        const adminDb = getAdminDb();
        const snap = await adminDb
            .collection('activityItems')
            .where('topicId', '==', topicId)
            .where('type', '==', 'definition')
            .select('content', 'concept', 'term', 'definition')
            .limit(200)
            .get();

        const results: { concept: string; definition: string }[] = [];
        const seen = new Set<string>();
        for (const d of snap.docs) {
            const item = d.data() as any;
            const concept = String(item?.content?.term || item?.concept || item?.term || '')
                .replace(/<[^>]*>/g, '')
                .trim();
            const definition = String(item?.content?.definition || item?.definition || '')
                .replace(/<[^>]*>/g, '')
                .trim();
            if (!concept || !definition) continue;
            const key = concept.toLocaleLowerCase('tr');
            if (seen.has(key)) continue;
            seen.add(key);
            results.push({ concept, definition });
        }
        return results;
    } catch (error) {
        console.warn('getTopicDefinitionsFallbackAction warning:', error);
        return [];
    }
}

/**
 * Statik dosyalar boşsa konu belgesindeki writingContent alanından (select ile)
 * kavram-tanım ve not fallback'i döner.
 */
export async function getTopicWritingContentFallbackAction(params: {
    courseId?: string;
    unitId?: string;
    topicId: string;
}): Promise<{ conceptDefinitions: { concept: string; definition: string }[]; notes: string[] }> {
    const { courseId, unitId, topicId } = params;
    if (!topicId) return { conceptDefinitions: [], notes: [] };
    try {
        const adminDb = getAdminDb();
        const collectionPath = courseId && unitId
            ? `courses/${courseId}/units/${unitId}/topics`
            : 'topics';
        const doc = await getDocSelected(collectionPath, topicId, ['writingContent']);
        const wc = doc?.writingContent || {};

        const conceptDefinitions: { concept: string; definition: string }[] = [];
        const seen = new Set<string>();
        if (Array.isArray(wc.conceptDefinitions)) {
            for (const d of wc.conceptDefinitions) {
                const concept = String(d?.concept || d?.term || '').trim();
                const definition = String(d?.definition || '').trim();
                if (!concept || !definition) continue;
                const key = concept.toLocaleLowerCase('tr');
                if (seen.has(key)) continue;
                seen.add(key);
                conceptDefinitions.push({ concept, definition });
            }
        }

        const notes: string[] = [];
        if (Array.isArray(wc.notes)) {
            for (const n of wc.notes) {
                const trimmed = String(n || '').trim();
                if (trimmed) notes.push(trimmed);
            }
        }

        return { conceptDefinitions, notes };
    } catch (error) {
        console.warn('getTopicWritingContentFallbackAction warning:', error);
        return { conceptDefinitions: [], notes: [] };
    }
}
