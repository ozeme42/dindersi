'use server';

import { getAdminDb } from '@/lib/firebase-admin';
import {
    ensureContainerCurriculumFresh,
    isStaticCurriculumSyncHealthy,
    readCurriculumJsonCached,
    readCurriculumManifestCached,
    readCurriculumTextCached,
} from '@/lib/live-curriculum-sync';

export interface OzetPageData {
    title: string;
    htmlContent: string;
    courseName: string;
    conceptDefinitions: { concept: string; definition: string }[];
    notes: string[];
    unitId?: string | null;
    courseId?: string | null;
}

type StaticStudioData = {
    conceptDefinitions: { concept: string; definition: string }[];
    notes: string[];
};

function dedupeDefinitions(items: { concept?: string; term?: string; definition?: string }[]) {
    const map = new Map<string, { concept: string; definition: string }>();
    for (const item of items) {
        const concept = String(item?.concept || item?.term || '').trim();
        const definition = String(item?.definition || '').trim();
        if (!concept || !definition) continue;
        const key = concept.toLocaleLowerCase('tr');
        if (!map.has(key)) map.set(key, { concept, definition });
    }
    return Array.from(map.values());
}

/**
 * Reads a topic's definitions/notes from the mtime-cached static curriculum files
 * (yazilacaklar + activities JSON) without touching Firestore.
 */
async function loadStaticTopicStudio(topicId: string): Promise<StaticStudioData> {
    const [yaz, actRaw] = await Promise.all([
        readCurriculumJsonCached<any>(`yazilacaklar/${topicId}.json`),
        readCurriculumJsonCached<any>(`activities/${topicId}.json`),
    ]);
    const defsInput: any[] = [];
    if (Array.isArray(yaz?.conceptDefinitions)) {
        for (const d of yaz.conceptDefinitions) {
            defsInput.push({ concept: d?.concept || d?.term, definition: d?.definition });
        }
    }
    if (Array.isArray(actRaw)) {
        for (const item of actRaw) {
            if (item?.type === 'definition' || (item?.content?.term && item?.content?.definition)) {
                defsInput.push({
                    concept: item?.content?.term || item?.concept || item?.term,
                    definition: item?.content?.definition || item?.definition,
                });
            }
        }
    }
    const notes: string[] = [];
    if (Array.isArray(yaz?.notes)) {
        for (const n of yaz.notes) {
            const clean = String(n || '').trim();
            if (clean) notes.push(clean);
        }
    }
    return { conceptDefinitions: dedupeDefinitions(defsInput), notes };
}

async function resolveOzetPageMeta(courseId: string, unitId: string, topicId?: string | null) {
    let title = topicId ? 'Konu Özeti' : 'Ünite Özeti';
    let courseName = 'Ders';
    let unitTopicIds: string[] = [];
    try {
        const manifest = await readCurriculumManifestCached();
        for (const g of manifest?.classGroups || []) {
            for (const c of g.courses || []) {
                if (c.id === courseId) courseName = c.title || courseName;
                for (const u of c.units || []) {
                    if (c.id === courseId && u.id === unitId) {
                        if (!topicId) title = u.title || title;
                        unitTopicIds = (u.topics || []).map((t: any) => t.id).filter(Boolean);
                    }
                    if (c.id === courseId && topicId) {
                        const t = (u.topics || []).find((x: any) => x.id === topicId);
                        if (t?.title) title = t.title;
                    }
                }
            }
        }
    } catch {}
    return { title, courseName, unitTopicIds };
}

/**
 * Single server action for the `/ozetler/[...slug]` page.
 * Static-first (0 Firestore reads on hosts with working curriculum file sync);
 * falls back to Admin SDK batch/minimal-field reads when static data is missing
 * or files cannot be kept in sync.
 */
export async function getOzetPageDataAction(
    courseId: string,
    unitId: string,
    topicId?: string | null
): Promise<{ success: boolean; data?: OzetPageData; error?: string }> {
    if (!courseId || !unitId) {
        return { success: false, error: 'Geçersiz URL.' };
    }

    await ensureContainerCurriculumFresh().catch(() => false);
    const isTopic = Boolean(topicId && topicId !== 'undefined');
    const targetId = isTopic ? String(topicId) : unitId;

    try {
        const [meta, staticHtmlRaw, staticStudio] = await Promise.all([
            resolveOzetPageMeta(courseId, unitId, isTopic ? topicId : null),
            readCurriculumTextCached(`ozetler/${targetId}.html`),
            loadStaticTopicStudio(targetId),
        ]);
        const staticHtml = staticHtmlRaw || '';
        const staticHasAny = Boolean(staticHtml.trim()) || staticStudio.conceptDefinitions.length > 0 || staticStudio.notes.length > 0;

        // 1. Statik-first: dosya senkronizasyonu sağlıklıysa Firestore hiç okunmaz.
        if (staticHasAny && isStaticCurriculumSyncHealthy()) {
            if (!isTopic) {
                return buildUnitOzetFromParts({
                    courseId,
                    unitId,
                    title: meta.title || 'Ünite Özeti',
                    courseName: meta.courseName,
                    htmlContent: staticHtml,
                    topics: meta.unitTopicIds,
                });
            }
            return {
                success: true,
                data: {
                    title: meta.title || 'Konu Özeti',
                    courseName: meta.courseName,
                    htmlContent: staticHtml,
                    conceptDefinitions: staticStudio.conceptDefinitions,
                    notes: staticStudio.notes,
                    unitId,
                    courseId,
                },
            };
        }

        const adminDb = getAdminDb();
        const courseRef = adminDb.collection('courses').doc(courseId);
        const targetRef = isTopic
            ? courseRef.collection('units').doc(unitId).collection('topics').doc(topicId!)
            : courseRef.collection('units').doc(unitId);

        const [docSnap, courseSnap] = await Promise.all([targetRef.get(), courseRef.get()]);
        const courseTitle = (courseSnap.exists && (courseSnap.data() as any)?.title) || meta.courseName;

        if (!docSnap.exists) {
            // Statik dosyalardan oluştur (mevcut davranışın sunucu tarafı karşılığı)
            if (isTopic) {
                return {
                    success: true,
                    data: {
                        title: meta.title || 'Konu Özeti',
                        courseName: courseTitle,
                        htmlContent: staticHtml,
                        conceptDefinitions: staticStudio.conceptDefinitions,
                        notes: staticStudio.notes,
                        unitId,
                        courseId,
                    },
                };
            }
            const unitContent = await buildUnitOzetFromParts({
                courseId,
                unitId,
                title: meta.title || 'Ünite Özeti',
                courseName: courseTitle,
                htmlContent: staticHtml,
                topics: meta.unitTopicIds,
            });
            if (unitContent.data && (unitContent.data.htmlContent || unitContent.data.conceptDefinitions.length > 0 || unitContent.data.notes.length > 0)) {
                return unitContent;
            }
            return { success: false, error: 'İçerik bulunamadı.' };
        }

        const data = docSnap.data() as any;

        if (isTopic) {
            const liveDefs = dedupeDefinitions([
                ...(Array.isArray(data.writingContent?.conceptDefinitions) ? data.writingContent.conceptDefinitions : []),
                ...staticStudio.conceptDefinitions,
            ]);
            const liveNotes: string[] = [];
            if (Array.isArray(data.writingContent?.notes)) {
                for (const n of data.writingContent.notes) {
                    const clean = String(n || '').trim();
                    if (clean) liveNotes.push(clean);
                }
            }
            const finalNotes = liveNotes.length > 0 ? liveNotes : staticStudio.notes;
            return {
                success: true,
                data: {
                    title: data.title || meta.title || 'İsimsiz İçerik',
                    courseName: courseTitle,
                    htmlContent: staticHtml || data.htmlContent || '<p class="text-center p-10">Özet içeriği bulunmuyor.</p>',
                    conceptDefinitions: liveDefs,
                    notes: finalNotes,
                    unitId,
                    courseId,
                },
            };
        }

        // Ünite seviyesi: tüm konuların not/tanımlarını tek sorguda topla
        const topicsSnap = await courseRef
            .collection('units')
            .doc(unitId)
            .collection('topics')
            .select('title', 'writingContent')
            .get();
        const sortedTopics = topicsSnap.docs
            .map(d => ({ id: d.id, ...(d.data() as any) }))
            .sort((a, b) => (a.title || '').localeCompare(b.title || '', 'tr', { numeric: true }));

        const conceptDefinitions: { concept: string; definition: string }[] = [];
        const notes: string[] = [];

        // activityItems tanımları: topicId grupları halinde (10'lu `in`) tek seferde
        const topicIds = sortedTopics.map(t => t.id);
        const liveDefsByTopic = new Map<string, { concept: string; definition: string }[]>();
        for (let i = 0; i < topicIds.length; i += 10) {
            const chunk = topicIds.slice(i, i + 10);
            const snap = await adminDb
                .collection('activityItems')
                .where('topicId', 'in', chunk)
                .where('type', '==', 'definition')
                .select('topicId', 'content')
                .get();
            for (const d of snap.docs) {
                const item = d.data() as any;
                const tId = String(item?.topicId || '');
                const concept = String(item?.content?.term || '').trim();
                const definition = String(item?.content?.definition || '').trim();
                if (!tId || !concept || !definition) continue;
                const list = liveDefsByTopic.get(tId) || [];
                list.push({ concept, definition });
                liveDefsByTopic.set(tId, list);
            }
        }

        for (const tData of sortedTopics) {
            const tTitle = tData.title || 'Konu';
            const tStudio = await loadStaticTopicStudio(tData.id);
            const defs = dedupeDefinitions([
                ...(liveDefsByTopic.get(tData.id) || []),
                ...(Array.isArray(tData.writingContent?.conceptDefinitions) ? tData.writingContent.conceptDefinitions : []),
                ...tStudio.conceptDefinitions,
            ]);
            if (defs.length > 0) {
                conceptDefinitions.push({ concept: '[BAŞLIK]', definition: tTitle });
                conceptDefinitions.push(...defs);
            }
            const tNotes: string[] = [];
            if (Array.isArray(tData.writingContent?.notes)) {
                for (const n of tData.writingContent.notes) {
                    const clean = String(n || '').trim();
                    if (clean) tNotes.push(clean);
                }
            }
            const finalTopicNotes = tNotes.length > 0 ? tNotes : tStudio.notes;
            if (finalTopicNotes.length > 0) {
                notes.push(`[BAŞLIK] ${tTitle.toUpperCase()}`);
                notes.push(...finalTopicNotes);
            }
        }

        return {
            success: true,
            data: {
                title: data.title || meta.title || 'Ünite Özeti',
                courseName: courseTitle,
                htmlContent: staticHtml || data.htmlContent || '<p class="text-center p-10">Özet içeriği bulunmuyor.</p>',
                conceptDefinitions,
                notes,
                unitId,
                courseId,
            },
        };
    } catch (e: any) {
        console.error('getOzetPageDataAction error:', e);
        return { success: false, error: 'Sunucu hatası oluştu.' };
    }
}

async function buildUnitOzetFromParts(params: {
    courseId: string;
    unitId: string;
    title: string;
    courseName: string;
    htmlContent: string;
    topics: string[];
}): Promise<{ success: boolean; data?: OzetPageData; error?: string }> {
    const conceptDefinitions: { concept: string; definition: string }[] = [];
    const notes: string[] = [];

    // Manifest sırası yerine başlığa göre sıralamak için başlıkları manifestten çöz
    const manifest = await readCurriculumManifestCached().catch(() => null);
    const titleById = new Map<string, string>();
    for (const g of manifest?.classGroups || []) {
        for (const c of g.courses || []) {
            for (const u of c.units || []) {
                for (const t of u.topics || []) {
                    if (t?.id) titleById.set(t.id, t.title || 'Konu');
                }
            }
        }
    }
    const sortedIds = [...params.topics].sort((a, b) =>
        (titleById.get(a) || '').localeCompare(titleById.get(b) || '', 'tr', { numeric: true })
    );

    for (const topicId of sortedIds) {
        const studio = await loadStaticTopicStudio(topicId);
        const tTitle = titleById.get(topicId) || 'Konu';
        if (studio.conceptDefinitions.length > 0) {
            conceptDefinitions.push({ concept: '[BAŞLIK]', definition: tTitle });
            conceptDefinitions.push(...studio.conceptDefinitions);
        }
        if (studio.notes.length > 0) {
            notes.push(`[BAŞLIK] ${tTitle.toUpperCase()}`);
            notes.push(...studio.notes);
        }
    }

    if (!params.htmlContent && conceptDefinitions.length === 0 && notes.length === 0) {
        return { success: false, error: 'İçerik bulunamadı.' };
    }

    return {
        success: true,
        data: {
            title: params.title,
            courseName: params.courseName,
            htmlContent: params.htmlContent,
            conceptDefinitions,
            notes,
            unitId: params.unitId,
            courseId: params.courseId,
        },
    };
}
