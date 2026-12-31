'use server';

import fs from 'fs/promises';
import path from 'path';
import { getAdminDb } from '@/lib/firebase-admin';
import { resolveActiveGeminiConfig } from '@/ai/ai-config-service';
import { runGeminiWithFallback } from '@/ai/gemini-fallback-runner';
import { invalidateAllCurriculumCaches } from '@/lib/cache-invalidation';
import {
    ensureContainerCurriculumFresh,
    isStaticCurriculumSyncHealthy,
    readCurriculumJsonCached,
    readCurriculumManifestCached,
    readCurriculumTextCached,
    recordCurriculumUpdate,
} from '@/lib/live-curriculum-sync';
import { normalizeConcept } from '@/lib/concept-utils';

export { normalizeConcept };

export interface ConceptItem {
    id?: string;
    concept: string;
    definition: string;
}

export interface YazilacaklarTopicItem {
    id: string;
    topicId: string;
    unitId: string;
    courseId: string;
    grade: string;
    className: string;
    courseTitle: string;
    unitTitle: string;
    title: string;
    sourceText: string;
    // 1. Kavramlar (Tek kelimelik terimler - Anlat Bakalım, Anagram, Çarkıfelek için)
    concepts: string[];
    // 2. Kavram - Tanım Eşleşmeli (Kavram Düellosu, Hafıza Kartı, Eşleştirme, Kavram Panosu için)
    conceptDefinitions: ConceptItem[];
    // 3. Deftere Yazılacak Özet Notlar (Akıllı Tahta Yazılacaklar sunumu ve deftere yazma)
    notes: string[];
    // 4. Etkinlik / Oyun Cümleleri (Cümle Kurma, Doğru/Yanlış, Tornado vb. için kısa 4-8 kelimelik cümleler)
    activitySentences: string[];
    // İstatistikler
    conceptsCount: number;
    definitionsCount: number;
    notesCount: number;
    activitySentencesCount: number;
    hasContent: boolean;
    updatedAt?: string;
    // Geriye dönük uyumluluk takma adı
    sentences?: string[];
}

const YAZILACAKLAR_DIR = path.join(process.cwd(), 'public', 'curriculum', 'yazilacaklar');
const ACTIVITIES_DIR = path.join(process.cwd(), 'public', 'curriculum', 'activities');
const ACTIVITY_ITEMS_DIR = path.join(process.cwd(), 'public', 'curriculum', 'activityItems');
const ACTIVITY_ITEMS_LEGACY_DIR = path.join(process.cwd(), 'public', 'curriculum', 'activity-items');
const ACTIVITY_COUNTS_PATH = path.join(process.cwd(), 'public', 'curriculum', 'activity-counts.json');
const OZETLER_DIR = path.join(process.cwd(), 'public', 'curriculum', 'ozetler');
const MANIFEST_PATH = path.join(process.cwd(), 'public', 'curriculum', 'manifest.json');
const SOURCE_TEXTS_PATH = path.join(process.cwd(), 'public', 'curriculum', 'source-texts.json');

function parseIsoMillis(val: any): number {
    if (!val) return 0;
    if (typeof val === 'number') return Number.isFinite(val) ? val : 0;
    if (typeof val === 'string') {
        const ms = Date.parse(val);
        return Number.isFinite(ms) ? ms : 0;
    }
    if (typeof val === 'object') {
        if (typeof val.toDate === 'function') {
            return val.toDate().getTime();
        }
        if (typeof val.seconds === 'number') {
            return val.seconds * 1000;
        }
        if (val instanceof Date) {
            return val.getTime();
        }
    }
    return 0;
}

function deduplicateStudioLists(params: {
    concepts?: string[];
    conceptDefinitions?: Array<{ concept?: string; term?: string; definition?: string; meaning?: string }>;
    notes?: string[];
    activitySentences?: string[];
}) {
    const conceptMap = new Map<string, string>();
    const defMap = new Map<string, ConceptItem>();

    const registerConcept = (raw: string) => {
        const clean = String(raw || '').trim();
        if (!clean) return;
        const key = normalizeConcept(clean);
        if (!key) return;
        const existing = conceptMap.get(key);
        if (!existing || clean.length > existing.length || /[îâû'’]/i.test(clean)) {
            conceptMap.set(key, clean);
        }
    };

    const registerDefinition = (rawTerm: string, rawDef: string) => {
        const cleanTerm = String(rawTerm || '').trim();
        const cleanDef = String(rawDef || '').trim();
        if (!cleanTerm && !cleanDef) return;
        const key = normalizeConcept(cleanTerm);
        if (!key) return;
        registerConcept(cleanTerm);
        const existing = defMap.get(key);
        if (!existing) {
            defMap.set(key, { concept: cleanTerm, definition: cleanDef });
        } else {
            if (!existing.definition && cleanDef) {
                existing.definition = cleanDef;
            }
            if (cleanTerm.length > existing.concept.length || /[îâû'’]/i.test(cleanTerm)) {
                existing.concept = cleanTerm;
            }
        }
    };

    (params.concepts || []).forEach(c => registerConcept(c));
    (params.conceptDefinitions || []).forEach(cd => {
        if (!cd) return;
        registerDefinition(cd.concept || cd.term || '', cd.definition || cd.meaning || '');
    });

    const notesSet = new Set<string>();
    (params.notes || []).forEach(n => {
        const clean = String(n || '').trim();
        if (clean) notesSet.add(clean);
    });

    const sentencesSet = new Set<string>();
    (params.activitySentences || []).forEach(s => {
        const clean = String(s || '').trim();
        if (clean) sentencesSet.add(clean);
    });

    return {
        concepts: Array.from(conceptMap.values()),
        conceptDefinitions: Array.from(defMap.values()),
        notes: Array.from(notesSet),
        activitySentences: Array.from(sentencesSet),
    };
}

function resolveCourseUnitFromManifest(manifest: any, topicId: string): { courseId?: string; unitId?: string; title?: string } {
    for (const cg of manifest?.classGroups || []) {
        for (const c of cg.courses || []) {
            for (const u of c.units || []) {
                const t = (u.topics || []).find((x: any) => x.id === topicId);
                if (t) {
                    return { courseId: c.id, unitId: u.id, title: t.title };
                }
            }
        }
    }
    return {};
}

async function writeTopicStudioFilesToDisk(params: {
    courseId: string;
    unitId: string;
    topicId: string;
    concepts: string[];
    conceptDefinitions: ConceptItem[];
    notes: string[];
    activitySentences: string[];
    updatedAt: string;
    sourceText?: string;
}): Promise<boolean> {
    const { courseId, unitId, topicId, concepts, conceptDefinitions, notes, activitySentences, updatedAt, sourceText } = params;
    try {
        await fs.mkdir(YAZILACAKLAR_DIR, { recursive: true });
        await fs.mkdir(ACTIVITIES_DIR, { recursive: true });
        await fs.mkdir(ACTIVITY_ITEMS_DIR, { recursive: true });
        await fs.mkdir(ACTIVITY_ITEMS_LEGACY_DIR, { recursive: true });

        // 1. yazilacaklar/${topicId}.json
        await fs.writeFile(
            path.join(YAZILACAKLAR_DIR, `${topicId}.json`),
            JSON.stringify({
                notes,
                conceptDefinitions,
                concepts,
                activitySentences,
                updatedAt,
            }, null, 2),
            'utf-8'
        );

        // 2. activities/${topicId}.json & activityItems/${topicId}.json (preserve non-studio types)
        const actFilePath = path.join(ACTIVITIES_DIR, `${topicId}.json`);
        let existingActivityItems: any[] = [];
        try {
            const raw = await fs.readFile(actFilePath, 'utf-8');
            const parsed = JSON.parse(raw);
            if (Array.isArray(parsed)) existingActivityItems = parsed;
        } catch {}

        const otherActivityItems = existingActivityItems.filter(
            item => item && item.type !== 'definition' && item.type !== 'concept' && item.type !== 'sentence'
        );

        const allSyncedItems = [
            ...otherActivityItems,
            ...concepts.map((term, idx) => ({
                id: `concept_${topicId}_${idx}`,
                type: 'concept',
                topicId,
                unitId,
                courseId,
                content: { text: term },
                updatedAt,
            })),
            ...conceptDefinitions.map((cd, idx) => ({
                id: `def_${topicId}_${idx}`,
                type: 'definition',
                topicId,
                unitId,
                courseId,
                content: { term: cd.concept, definition: cd.definition },
                updatedAt,
            })),
            ...activitySentences.map((sentence, idx) => ({
                id: `sentence_${topicId}_${idx}`,
                type: 'sentence',
                topicId,
                unitId,
                courseId,
                content: { text: sentence },
                updatedAt,
            })),
        ];

        const actJson = JSON.stringify(allSyncedItems, null, 2);
        await fs.writeFile(actFilePath, actJson, 'utf-8');
        await fs.writeFile(path.join(ACTIVITY_ITEMS_DIR, `${topicId}.json`), actJson, 'utf-8');
        await fs.writeFile(path.join(ACTIVITY_ITEMS_LEGACY_DIR, `${topicId}.json`), actJson, 'utf-8');

        // 3. activity-counts.json
        try {
            let counts: Record<string, number> = {};
            try {
                counts = JSON.parse(await fs.readFile(ACTIVITY_COUNTS_PATH, 'utf-8'));
            } catch {}
            counts[topicId] = allSyncedItems.length;
            await fs.writeFile(ACTIVITY_COUNTS_PATH, JSON.stringify(counts, null, 2), 'utf-8');
        } catch {}

        // 4. manifest.json hasYazilacaklarContent bayrağı
        try {
            const manifest = JSON.parse(await fs.readFile(MANIFEST_PATH, 'utf-8'));
            let modified = false;
            for (const cg of manifest.classGroups || []) {
                for (const c of cg.courses || []) {
                    for (const u of c.units || []) {
                        const t = (u.topics || []).find((x: any) => x.id === topicId);
                        if (t) {
                            t.hasYazilacaklarContent = notes.length > 0 || conceptDefinitions.length > 0 || concepts.length > 0;
                            modified = true;
                            break;
                        }
                    }
                    if (modified) break;
                }
                if (modified) break;
            }
            if (modified) {
                await fs.writeFile(MANIFEST_PATH, JSON.stringify(manifest, null, 2), 'utf-8');
            }
        } catch {}

        // 5. source-texts.json
        if (typeof sourceText === 'string') {
            try {
                let sourceTextsMap: { topics: Record<string, string>; units: Record<string, string> } = { topics: {}, units: {} };
                try {
                    sourceTextsMap = JSON.parse(await fs.readFile(SOURCE_TEXTS_PATH, 'utf-8'));
                } catch {}
                if (!sourceTextsMap.topics) sourceTextsMap.topics = {};
                sourceTextsMap.topics[topicId] = sourceText.trim();
                await fs.writeFile(SOURCE_TEXTS_PATH, JSON.stringify(sourceTextsMap, null, 2), 'utf-8');
            } catch {}
        }

        return true;
    } catch {
        // Canlı/bulut sunucularda dosya sistemi salt-okunur olabilir; Firestore kaydı ana kaynak olarak geçerlidir.
        return false;
    }
}

async function writeTopicStudioToFirestore(params: {
    courseId: string;
    unitId: string;
    topicId: string;
    concepts: string[];
    conceptDefinitions: ConceptItem[];
    notes: string[];
    activitySentences: string[];
    updatedAt: string;
    sourceText?: string;
}): Promise<boolean> {
    const { courseId, unitId, topicId, concepts, conceptDefinitions, notes, activitySentences, updatedAt, sourceText } = params;
    const hasYazilacaklarContent = notes.length > 0 || conceptDefinitions.length > 0 || concepts.length > 0;
    const writingContent = {
        notes,
        conceptDefinitions,
        concepts,
        activitySentences,
        updatedAt,
    };

    try {
        const adminDb = getAdminDb();
        if (adminDb) {
            if (courseId && unitId) {
                const topicPayload: Record<string, any> = {
                    writingContent,
                    hasYazilacaklarContent,
                    updatedAt: new Date(updatedAt),
                };
                if (typeof sourceText === 'string') {
                    topicPayload.sourceText = sourceText.trim();
                }
                await adminDb
                    .collection('courses')
                    .doc(courseId)
                    .collection('units')
                    .doc(unitId)
                    .collection('topics')
                    .doc(topicId)
                    .set(topicPayload, { merge: true });
            }

            // Firestore activityItems senkronizasyonu (500 işlem limitini aşmamak için parçalı batch)
            const collRef = adminDb.collection('activityItems');
            const existingSnap = await collRef.where('topicId', '==', topicId).get();
            const ops: Array<{ kind: 'delete'; ref: FirebaseFirestore.DocumentReference } | { kind: 'set'; ref: FirebaseFirestore.DocumentReference; data: any }> = [];

            existingSnap.docs.forEach(d => {
                const data = d.data();
                if (data.type === 'definition' || data.type === 'concept' || data.type === 'sentence') {
                    ops.push({ kind: 'delete', ref: d.ref });
                }
            });

            const createdDate = new Date(updatedAt);
            concepts.forEach(term => {
                ops.push({
                    kind: 'set',
                    ref: collRef.doc(),
                    data: { type: 'concept', content: { text: term }, topicId, unitId, courseId, createdAt: createdDate },
                });
            });
            conceptDefinitions.forEach(cd => {
                ops.push({
                    kind: 'set',
                    ref: collRef.doc(),
                    data: { type: 'definition', content: { term: cd.concept, definition: cd.definition }, topicId, unitId, courseId, createdAt: createdDate },
                });
            });
            activitySentences.forEach(sentence => {
                ops.push({
                    kind: 'set',
                    ref: collRef.doc(),
                    data: { type: 'sentence', content: { text: sentence }, topicId, unitId, courseId, createdAt: createdDate },
                });
            });

            for (let i = 0; i < ops.length; i += 400) {
                const batch = adminDb.batch();
                for (const op of ops.slice(i, i + 400)) {
                    if (op.kind === 'delete') batch.delete(op.ref);
                    else batch.set(op.ref, op.data);
                }
                await batch.commit();
            }
            return true;
        }
    } catch (adminErr) {
        console.warn('Admin SDK Firestore sync warning:', adminErr);
    }

    return false;
}

const LIVE_TOPIC_YAZILACAKLAR_CACHE_TTL_MS = 5 * 60_000;
const liveTopicYazilacaklarCache = new Map<string, { at: number; data: LiveTopicYazilacaklarResult }>();
const LOAD_ALL_YAZILACAKLAR_CACHE_TTL_MS = 60_000;
let loadAllYazilacaklarCache: {
    at: number;
    data: { success: boolean; items: YazilacaklarTopicItem[]; error?: string };
} | null = null;

async function invalidateStudioCaches() {
    liveTopicYazilacaklarCache.clear();
    loadAllYazilacaklarCache = null;
    await invalidateAllCurriculumCaches();
}

export async function clearLiveTopicYazilacaklarCache(): Promise<void> {
    liveTopicYazilacaklarCache.clear();
}

const formatCourseTitle = (title: string): string => {
    if (!title) return '';
    const cleanTitle = title.trim();
    const lower = cleanTitle.toLocaleLowerCase('tr');

    // Sonda veya metin içinde 1 veya 2 (veya Roma rakamı I, II) sayı eki varsa tespit et
    let suffix = '';
    const numMatch = cleanTitle.match(/(?:[\s\-\(\_]+)(1|2|I{1,2})[\)]?$/i) || cleanTitle.match(/\b(1|2)\b/);
    if (numMatch) {
        const val = numMatch[1].toUpperCase();
        suffix = ` ${val === 'I' ? '1' : (val === 'II' ? '2' : val)}`;
    }

    if (lower.includes('temel dini') || lower === 'tdb' || lower.startsWith('tdb') || lower.includes('temel dinî')) {
        return `Temel Dini Bilgiler${suffix}`;
    }
    if (lower === 'dkab' || lower.includes('dkab') || lower === 'din' || lower.includes('din kültürü')) {
        return `Din Kültürü ve Ahlak Bilgisi${suffix}`;
    }
    if (lower === 'siyer' || lower.includes('siyer') || lower.includes('peygamber')) {
        return `Peygamberimizin Hayatı${suffix}`;
    }
    if (lower.includes('kuran') || lower.includes('kur’an') || lower.includes('kur-an')) {
        return `Kur'an-ı Kerim${suffix}`;
    }
    return cleanTitle;
};



/**
 * Loads all topics merging static curriculum files AND live Firestore records.
 * Picks whichever source has the newest explicit `updatedAt` timestamp so live cloud
 * edits are never masked by stale baked JSON files, while local files also stay usable offline.
 */
export async function loadAllYazilacaklarData(): Promise<{ success: boolean; items: YazilacaklarTopicItem[]; error?: string }> {
    if (loadAllYazilacaklarCache && Date.now() - loadAllYazilacaklarCache.at < LOAD_ALL_YAZILACAKLAR_CACHE_TTL_MS) {
        return loadAllYazilacaklarCache.data;
    }
    try {
        await ensureContainerCurriculumFresh();
        await Promise.all([
            fs.mkdir(YAZILACAKLAR_DIR, { recursive: true }).catch(() => {}),
            fs.mkdir(ACTIVITIES_DIR, { recursive: true }).catch(() => {}),
            fs.mkdir(ACTIVITY_ITEMS_DIR, { recursive: true }).catch(() => {}),
            fs.mkdir(ACTIVITY_ITEMS_LEGACY_DIR, { recursive: true }).catch(() => {}),
        ]);

        // 1. Manifest
        let manifest: any = { classGroups: [] };
        try {
            const manifestRaw = await fs.readFile(MANIFEST_PATH, 'utf-8');
            manifest = JSON.parse(manifestRaw);
        } catch (e) {
            console.warn('Manifest read warning in loadAllYazilacaklarData:', e);
        }

        // 2. Source Texts
        let sourceTextsMap: { topics: Record<string, string>; units: Record<string, string> } = { topics: {}, units: {} };
        try {
            const sourceRaw = await fs.readFile(SOURCE_TEXTS_PATH, 'utf-8');
            sourceTextsMap = JSON.parse(sourceRaw);
        } catch (e) {
            console.warn('source-texts.json read warning in loadAllYazilacaklarData:', e);
        }

        // 3. Existing static directories
        let existingYazilacaklarFiles: Set<string> = new Set();
        let existingActivityFiles: Set<string> = new Set();
        await Promise.all([
            fs.readdir(YAZILACAKLAR_DIR).then(list => {
                existingYazilacaklarFiles = new Set(list.map(f => f.toLowerCase()));
            }).catch(() => {}),
            fs.readdir(ACTIVITIES_DIR).then(list => {
                existingActivityFiles = new Set(list.map(f => f.toLowerCase()));
            }).catch(() => {}),
        ]);

        // 4. Live Firestore snapshot (1 topics collectionGroup + 1 activityItems query)
        const liveTopicsMap = new Map<string, {
            writingContent?: any;
            sourceText?: string;
            updatedAtMs: number;
            updatedAtIso?: string;
        }>();
        const liveActMap = new Map<string, {
            concepts: string[];
            conceptDefinitions: ConceptItem[];
            activitySentences: string[];
            updatedAtMs: number;
        }>();

        try {
            const adminDb = getAdminDb();
            // Statik-first: senkronizasyon dosyalara yazabiliyorsa yerel dosyalar günceldir;
            // tam koleksiyon taraması yapılmaz (0 Firestore okuması).
            if (adminDb && !isStaticCurriculumSyncHealthy()) {
                const [topicsSnap, actSnap] = await Promise.all([
                    adminDb.collectionGroup('topics').select('writingContent', 'sourceText', 'updatedAt').get(),
                    adminDb.collection('activityItems').select('topicId', 'type', 'content', 'createdAt', 'updatedAt').get(),
                ]);

                for (const d of topicsSnap.docs) {
                    const data = d.data();
                    const wc = data?.writingContent;
                    const wcMs = parseIsoMillis(wc?.updatedAt) || parseIsoMillis(data?.updatedAt);
                    liveTopicsMap.set(d.id, {
                        writingContent: wc,
                        sourceText: typeof data?.sourceText === 'string' ? data.sourceText : undefined,
                        updatedAtMs: wcMs,
                        updatedAtIso: wc?.updatedAt || (wcMs ? new Date(wcMs).toISOString() : undefined),
                    });
                }

                for (const d of actSnap.docs) {
                    const data = d.data();
                    const tId = String(data?.topicId || '').trim();
                    if (!tId) continue;
                    let bucket = liveActMap.get(tId);
                    if (!bucket) {
                        bucket = { concepts: [], conceptDefinitions: [], activitySentences: [], updatedAtMs: 0 };
                        liveActMap.set(tId, bucket);
                    }
                    const itemMs = parseIsoMillis(data?.updatedAt) || parseIsoMillis(data?.createdAt);
                    if (itemMs > bucket.updatedAtMs) bucket.updatedAtMs = itemMs;

                    if (data.type === 'concept' && (data.content?.text || data.content?.term)) {
                        bucket.concepts.push(String(data.content?.text || data.content?.term));
                    } else if (data.type === 'definition' && (data.content?.term || data.content?.concept)) {
                        bucket.conceptDefinitions.push({
                            concept: String(data.content?.term || data.content?.concept),
                            definition: String(data.content?.definition || data.content?.meaning || ''),
                        });
                    } else if (data.type === 'sentence' && data.content?.text) {
                        bucket.activitySentences.push(String(data.content.text));
                    }
                }
            }
        } catch (liveErr) {
            console.warn('Live Firestore read warning in loadAllYazilacaklarData:', liveErr);
        }

        const items: YazilacaklarTopicItem[] = [];

        for (const cg of manifest.classGroups || []) {
            const grade = cg.name;
            const className = `${grade}. Sınıf`;

            for (const course of cg.courses || []) {
                const fullCourseTitle = formatCourseTitle(course.title);

                for (const unit of course.units || []) {
                    for (const topic of unit.topics || []) {
                        const topicId = topic.id;
                        const jsonFileName = `${topicId}.json`.toLowerCase();

                        // ── Static Side ──
                        const staticConcepts: string[] = [];
                        const staticDefs: ConceptItem[] = [];
                        const staticNotes: string[] = [];
                        const staticSentences: string[] = [];
                        let staticUpdatedAtIso = '';
                        let staticUpdatedAtMs = 0;

                        if (existingYazilacaklarFiles.has(jsonFileName)) {
                            try {
                                const yazPath = path.join(YAZILACAKLAR_DIR, `${topicId}.json`);
                                const parsed = JSON.parse(await fs.readFile(yazPath, 'utf-8'));
                                if (typeof parsed?.updatedAt === 'string') {
                                    staticUpdatedAtIso = parsed.updatedAt;
                                    staticUpdatedAtMs = parseIsoMillis(parsed.updatedAt);
                                }
                                if (Array.isArray(parsed?.notes)) {
                                    parsed.notes.forEach((n: any) => typeof n === 'string' && staticNotes.push(n));
                                }
                                if (Array.isArray(parsed?.conceptDefinitions)) {
                                    parsed.conceptDefinitions.forEach((cd: any) => {
                                        if (cd?.concept) staticDefs.push({ concept: cd.concept, definition: cd.definition || '' });
                                    });
                                }
                                if (Array.isArray(parsed?.concepts)) {
                                    parsed.concepts.forEach((c: any) => typeof c === 'string' && staticConcepts.push(c));
                                }
                                if (Array.isArray(parsed?.activitySentences)) {
                                    parsed.activitySentences.forEach((s: any) => typeof s === 'string' && staticSentences.push(s));
                                }
                            } catch {}
                        }

                        if (existingActivityFiles.has(jsonFileName)) {
                            try {
                                const rawAct = JSON.parse(await fs.readFile(path.join(ACTIVITIES_DIR, `${topicId}.json`), 'utf-8'));
                                if (Array.isArray(rawAct)) {
                                    rawAct.forEach((it: any) => {
                                        if (!it) return;
                                        const itMs = parseIsoMillis(it.updatedAt);
                                        if (itMs > staticUpdatedAtMs) staticUpdatedAtMs = itMs;
                                        if (it.type === 'concept' && it.content?.text) {
                                            staticConcepts.push(it.content.text);
                                        } else if (it.type === 'definition' && it.content?.term) {
                                            staticDefs.push({ concept: it.content.term, definition: it.content.definition || '' });
                                        } else if (it.type === 'sentence' && it.content?.text) {
                                            staticSentences.push(it.content.text);
                                        }
                                    });
                                }
                            } catch {}
                        }

                        if (staticNotes.length === 0 && Array.isArray(topic.writingContent?.notes)) {
                            topic.writingContent.notes.forEach((n: string) => typeof n === 'string' && staticNotes.push(n));
                        }
                        if (staticDefs.length === 0 && Array.isArray(topic.writingContent?.conceptDefinitions)) {
                            topic.writingContent.conceptDefinitions.forEach((c: any) => {
                                if (c?.concept) staticDefs.push({ concept: c.concept, definition: c.definition || '' });
                            });
                        }

                        const staticDeduped = deduplicateStudioLists({
                            concepts: staticConcepts,
                            conceptDefinitions: staticDefs,
                            notes: staticNotes,
                            activitySentences: staticSentences,
                        });
                        const staticHasContent = staticDeduped.concepts.length > 0 || staticDeduped.conceptDefinitions.length > 0 || staticDeduped.notes.length > 0 || staticDeduped.activitySentences.length > 0;

                        // ── Live Firestore Side ──
                        const liveTopic = liveTopicsMap.get(topicId);
                        const liveAct = liveActMap.get(topicId);
                        const liveWc = liveTopic?.writingContent;
                        const liveUpdatedAtMs = Math.max(liveTopic?.updatedAtMs || 0, liveAct?.updatedAtMs || 0);

                        const liveHasWritingContent = Boolean(
                            liveWc && (
                                (Array.isArray(liveWc.notes) && liveWc.notes.length > 0) ||
                                (Array.isArray(liveWc.conceptDefinitions) && liveWc.conceptDefinitions.length > 0) ||
                                (Array.isArray(liveWc.concepts) && liveWc.concepts.length > 0) ||
                                (Array.isArray(liveWc.activitySentences) && liveWc.activitySentences.length > 0)
                            )
                        );
                        const liveHasActItems = Boolean(
                            liveAct && (liveAct.concepts.length > 0 || liveAct.conceptDefinitions.length > 0 || liveAct.activitySentences.length > 0)
                        );

                        const useLive = Boolean(
                            (liveHasWritingContent || liveHasActItems) && (
                                !staticHasContent ||
                                liveUpdatedAtMs > staticUpdatedAtMs + 1000 ||
                                (liveHasWritingContent && liveUpdatedAtMs > 0 && staticUpdatedAtMs === 0)
                            )
                        );

                        let chosen = staticDeduped;
                        let chosenUpdatedAt = staticUpdatedAtIso || (staticUpdatedAtMs ? new Date(staticUpdatedAtMs).toISOString() : undefined);

                        if (useLive) {
                            const mergedLive = deduplicateStudioLists({
                                concepts: [
                                    ...(Array.isArray(liveWc?.concepts) ? liveWc.concepts : []),
                                    ...(liveAct?.concepts || []),
                                ],
                                conceptDefinitions: [
                                    ...(Array.isArray(liveWc?.conceptDefinitions) ? liveWc.conceptDefinitions : []),
                                    ...(liveAct?.conceptDefinitions || []),
                                ],
                                notes: Array.isArray(liveWc?.notes) ? liveWc.notes : staticDeduped.notes,
                                activitySentences: [
                                    ...(Array.isArray(liveWc?.activitySentences) ? liveWc.activitySentences : []),
                                    ...(liveAct?.activitySentences || []),
                                ],
                            });
                            chosen = mergedLive;
                            chosenUpdatedAt = liveTopic?.updatedAtIso || (liveUpdatedAtMs ? new Date(liveUpdatedAtMs).toISOString() : undefined);
                        }

                        const sourceText = (
                            (useLive && liveTopic?.sourceText)
                                ? liveTopic.sourceText
                                : (sourceTextsMap.topics[topicId] || liveTopic?.sourceText || topic.sourceText || '')
                        ).trim();

                        const validDefinitionsCount = chosen.conceptDefinitions.filter(d => d.definition && d.definition.trim()).length;

                        items.push({
                            id: topicId,
                            topicId,
                            unitId: unit.id,
                            courseId: course.id,
                            grade: String(grade),
                            className,
                            courseTitle: fullCourseTitle,
                            unitTitle: unit.title,
                            title: topic.title,
                            sourceText,
                            concepts: chosen.concepts,
                            conceptDefinitions: chosen.conceptDefinitions,
                            notes: chosen.notes,
                            activitySentences: chosen.activitySentences,
                            sentences: chosen.activitySentences,
                            conceptsCount: chosen.concepts.length,
                            definitionsCount: validDefinitionsCount,
                            notesCount: chosen.notes.length,
                            activitySentencesCount: chosen.activitySentences.length,
                            hasContent: chosen.concepts.length > 0 || chosen.conceptDefinitions.length > 0 || chosen.notes.length > 0 || chosen.activitySentences.length > 0,
                            updatedAt: chosenUpdatedAt,
                        });
                    }
                }
            }
        }

        const result = { success: true, items };
        loadAllYazilacaklarCache = { at: Date.now(), data: result };
        return result;
    } catch (error: any) {
        console.error('loadAllYazilacaklarData error:', error);
        return { success: false, items: [], error: error.message || 'Veriler yüklenirken hata oluştu.' };
    }
}

/**
 * Saves all 4 content types cleanly separated:
 * - concepts, conceptDefinitions, notes, activitySentences (+ optional sourceText)
 *
 * Cloud-safe order:
 * 1. Writes to live Firestore FIRST (Admin SDK -> Client fallback) with `updatedAt` timestamp.
 * 2. Synchronizes local JSON files when filesystem is writable (non-fatal on read-only live servers).
 * 3. Clears static game & curriculum selection caches + revalidates paths.
 */
export async function saveCentralActivityDataAction(params: {
    courseId: string;
    unitId: string;
    topicId: string;
    concepts: string[];
    conceptDefinitions: ConceptItem[];
    notes?: string[];
    activitySentences?: string[];
    sentences?: string[];
    sourceText?: string;
}): Promise<{ success: boolean; syncedToFiles?: boolean; savedToFirestore?: boolean; updatedAt?: string; error?: string }> {
    try {
        const { topicId, sourceText } = params;
        if (!topicId) {
            return { success: false, error: 'Geçersiz konu kimliği.' };
        }

        let { courseId, unitId } = params;
        if (!courseId || !unitId) {
            try {
                const manifest = JSON.parse(await fs.readFile(MANIFEST_PATH, 'utf-8'));
                const resolved = resolveCourseUnitFromManifest(manifest, topicId);
                if (!courseId && resolved.courseId) courseId = resolved.courseId;
                if (!unitId && resolved.unitId) unitId = resolved.unitId;
            } catch {}
        }

        const deduped = deduplicateStudioLists({
            concepts: params.concepts,
            conceptDefinitions: params.conceptDefinitions,
            notes: params.notes,
            activitySentences: params.activitySentences || params.sentences,
        });

        const updatedAt = new Date().toISOString();

        // 1. Live Firestore FIRST (works identically in production cloud & localhost)
        const savedToFirestore = await writeTopicStudioToFirestore({
            courseId,
            unitId,
            topicId,
            concepts: deduped.concepts,
            conceptDefinitions: deduped.conceptDefinitions,
            notes: deduped.notes,
            activitySentences: deduped.activitySentences,
            updatedAt,
            sourceText,
        });

        // 2. Static files sync (best-effort; skipped gracefully on read-only cloud hosting)
        const syncedToFiles = await writeTopicStudioFilesToDisk({
            courseId,
            unitId,
            topicId,
            concepts: deduped.concepts,
            conceptDefinitions: deduped.conceptDefinitions,
            notes: deduped.notes,
            activitySentences: deduped.activitySentences,
            updatedAt,
            sourceText,
        });

        if (!savedToFirestore && !syncedToFiles) {
            return { success: false, error: 'Ne canlı veritabanına ne de yerel dosyalara kaydedilemedi.' };
        }

        await recordCurriculumUpdate({
            yazilacaklar: [topicId],
            activities: [topicId],
            manifest: true,
            ...(sourceText ? { sourceTexts: true } : {}),
        });
        await invalidateStudioCaches();

        return { success: true, savedToFirestore, syncedToFiles, updatedAt };
    } catch (error: any) {
        console.error('saveCentralActivityDataAction error:', error);
        return { success: false, error: error.message || 'Kaydedilirken hata oluştu.' };
    }
}

/**
 * Bidirectional sync between Live Firestore and local `public/curriculum/` JSON files.
 * - Live newer or missing on disk -> writes JSON files locally.
 * - Local newer or missing in Firestore -> pushes to Firestore.
 */
export async function syncCentralStudioBidirectionalAction(): Promise<{
    success: boolean;
    pulledFromLive: number;
    pushedToLive: number;
    readOnlyFs?: boolean;
    error?: string;
}> {
    try {
        const adminDb = getAdminDb();
        if (!adminDb) {
            return { success: false, pulledFromLive: 0, pushedToLive: 0, error: 'Admin veritabanı bağlantısı kurulamadı.' };
        }

        const manifestRaw = await fs.readFile(MANIFEST_PATH, 'utf-8');
        const manifest = JSON.parse(manifestRaw);

        const [topicsSnap, actSnap] = await Promise.all([
            adminDb.collectionGroup('topics').select('writingContent', 'sourceText', 'updatedAt').get(),
            adminDb.collection('activityItems').select('topicId', 'type', 'content', 'createdAt', 'updatedAt').get(),
        ]);

        const liveTopicsMap = new Map<string, { writingContent?: any; sourceText?: string; updatedAtMs: number }>();
        for (const d of topicsSnap.docs) {
            const data = d.data();
            const ms = parseIsoMillis(data?.writingContent?.updatedAt) || parseIsoMillis(data?.updatedAt);
            liveTopicsMap.set(d.id, {
                writingContent: data?.writingContent,
                sourceText: typeof data?.sourceText === 'string' ? data.sourceText : undefined,
                updatedAtMs: ms,
            });
        }

        const liveActMap = new Map<string, { concepts: string[]; conceptDefinitions: ConceptItem[]; activitySentences: string[]; updatedAtMs: number }>();
        for (const d of actSnap.docs) {
            const data = d.data();
            const tId = String(data?.topicId || '').trim();
            if (!tId) continue;
            let bucket = liveActMap.get(tId);
            if (!bucket) {
                bucket = { concepts: [], conceptDefinitions: [], activitySentences: [], updatedAtMs: 0 };
                liveActMap.set(tId, bucket);
            }
            const ms = parseIsoMillis(data?.updatedAt) || parseIsoMillis(data?.createdAt);
            if (ms > bucket.updatedAtMs) bucket.updatedAtMs = ms;
            if (data.type === 'concept' && (data.content?.text || data.content?.term)) {
                bucket.concepts.push(String(data.content?.text || data.content?.term));
            } else if (data.type === 'definition' && (data.content?.term || data.content?.concept)) {
                bucket.conceptDefinitions.push({
                    concept: String(data.content?.term || data.content?.concept),
                    definition: String(data.content?.definition || data.content?.meaning || ''),
                });
            } else if (data.type === 'sentence' && data.content?.text) {
                bucket.activitySentences.push(String(data.content.text));
            }
        }

        let sourceTextsMap: { topics: Record<string, string>; units: Record<string, string> } = { topics: {}, units: {} };
        try {
            sourceTextsMap = JSON.parse(await fs.readFile(SOURCE_TEXTS_PATH, 'utf-8'));
        } catch {}

        let pulledFromLive = 0;
        let pushedToLive = 0;
        let readOnlyFs = false;
        const changedTopicIds = new Set<string>();

        for (const cg of manifest.classGroups || []) {
            for (const c of cg.courses || []) {
                for (const u of c.units || []) {
                    for (const t of u.topics || []) {
                        const topicId = t.id;
                        let localJson: any = null;
                        let actJson: any[] = [];
                        try {
                            localJson = JSON.parse(await fs.readFile(path.join(YAZILACAKLAR_DIR, `${topicId}.json`), 'utf-8'));
                        } catch {}
                        try {
                            const rawAct = JSON.parse(await fs.readFile(path.join(ACTIVITIES_DIR, `${topicId}.json`), 'utf-8'));
                            if (Array.isArray(rawAct)) actJson = rawAct;
                        } catch {}

                        let localUpdatedAtMs = parseIsoMillis(localJson?.updatedAt);
                        for (const it of actJson) {
                            const ms = parseIsoMillis(it?.updatedAt);
                            if (ms > localUpdatedAtMs) localUpdatedAtMs = ms;
                        }

                        const localDeduped = deduplicateStudioLists({
                            concepts: [
                                ...(Array.isArray(localJson?.concepts) ? localJson.concepts : []),
                                ...actJson.filter(i => i?.type === 'concept').map(i => i.content?.text),
                            ],
                            conceptDefinitions: [
                                ...(Array.isArray(localJson?.conceptDefinitions) ? localJson.conceptDefinitions : []),
                                ...actJson.filter(i => i?.type === 'definition').map(i => ({ concept: i.content?.term, definition: i.content?.definition })),
                            ],
                            notes: Array.isArray(localJson?.notes) ? localJson.notes : [],
                            activitySentences: [
                                ...(Array.isArray(localJson?.activitySentences) ? localJson.activitySentences : []),
                                ...actJson.filter(i => i?.type === 'sentence').map(i => i.content?.text),
                            ],
                        });
                        const localHasData = localDeduped.concepts.length > 0 || localDeduped.conceptDefinitions.length > 0 || localDeduped.notes.length > 0 || localDeduped.activitySentences.length > 0;

                        const liveTopic = liveTopicsMap.get(topicId);
                        const liveAct = liveActMap.get(topicId);
                        const liveWc = liveTopic?.writingContent;
                        const liveUpdatedAtMs = Math.max(liveTopic?.updatedAtMs || 0, liveAct?.updatedAtMs || 0);

                        const liveDeduped = deduplicateStudioLists({
                            concepts: [
                                ...(Array.isArray(liveWc?.concepts) ? liveWc.concepts : []),
                                ...(liveAct?.concepts || []),
                            ],
                            conceptDefinitions: [
                                ...(Array.isArray(liveWc?.conceptDefinitions) ? liveWc.conceptDefinitions : []),
                                ...(liveAct?.conceptDefinitions || []),
                            ],
                            notes: Array.isArray(liveWc?.notes) ? liveWc.notes : [],
                            activitySentences: [
                                ...(Array.isArray(liveWc?.activitySentences) ? liveWc.activitySentences : []),
                                ...(liveAct?.activitySentences || []),
                            ],
                        });
                        const liveHasData = liveDeduped.concepts.length > 0 || liveDeduped.conceptDefinitions.length > 0 || liveDeduped.notes.length > 0 || liveDeduped.activitySentences.length > 0;

                        if (liveHasData && (!localHasData || liveUpdatedAtMs > localUpdatedAtMs + 1000)) {
                            const updatedIso = liveUpdatedAtMs ? new Date(liveUpdatedAtMs).toISOString() : new Date().toISOString();
                            const wrote = await writeTopicStudioFilesToDisk({
                                courseId: c.id,
                                unitId: u.id,
                                topicId,
                                concepts: liveDeduped.concepts,
                                conceptDefinitions: liveDeduped.conceptDefinitions,
                                notes: liveDeduped.notes,
                                activitySentences: liveDeduped.activitySentences,
                                updatedAt: updatedIso,
                                sourceText: liveTopic?.sourceText,
                            });
                            if (wrote) {
                                pulledFromLive++;
                                changedTopicIds.add(topicId);
                            } else readOnlyFs = true;
                        } else if (localHasData && (!liveHasData || localUpdatedAtMs > liveUpdatedAtMs + 1000)) {
                            const updatedIso = localUpdatedAtMs ? new Date(localUpdatedAtMs).toISOString() : new Date().toISOString();
                            const pushed = await writeTopicStudioToFirestore({
                                courseId: c.id,
                                unitId: u.id,
                                topicId,
                                concepts: localDeduped.concepts,
                                conceptDefinitions: localDeduped.conceptDefinitions,
                                notes: localDeduped.notes,
                                activitySentences: localDeduped.activitySentences,
                                updatedAt: updatedIso,
                                sourceText: sourceTextsMap.topics?.[topicId],
                            });
                            if (pushed) {
                                pushedToLive++;
                                changedTopicIds.add(topicId);
                            }
                        }
                    }
                }
            }
        }

        const changedIds = Array.from(changedTopicIds);
        await recordCurriculumUpdate({
            ...(changedIds.length > 0 ? { yazilacaklar: changedIds, activities: changedIds } : {}),
            manifest: true,
            sourceTexts: true,
        });
        await invalidateStudioCaches();

        return { success: true, pulledFromLive, pushedToLive, readOnlyFs };
    } catch (error: any) {
        console.error('syncCentralStudioBidirectionalAction error:', error);
        return { success: false, pulledFromLive: 0, pushedToLive: 0, error: error.message || 'Senkronizasyon hatası.' };
    }
}

export interface LiveTopicYazilacaklarResult {
    success: boolean;
    title?: string;
    concepts: string[];
    conceptDefinitions: ConceptItem[];
    notes: string[];
    activitySentences: string[];
    htmlContent?: string;
    sourceText?: string;
    updatedAt?: string;
    source: 'live' | 'static' | 'empty';
}

/**
 * Reads a single topic's freshest Kavram & Notlar data by comparing local files
 * and live Firestore `writingContent.updatedAt` (with fallback to `activityItems`).
 *
 * Data-saving behavior:
 * - Results are cached in-memory for a short TTL (cleared on studio saves/syncs).
 * - On writable hosts where static curriculum files are kept in sync, the static
 *   files are authoritative and Firestore is not read at all.
 * - On read-only hosts (static files cannot be updated) live Firestore is read and
 *   compared by timestamp, as before.
 */
export async function getLiveTopicYazilacaklarAction(params: {
    courseId?: string;
    unitId?: string;
    topicId: string;
}): Promise<LiveTopicYazilacaklarResult> {
    const emptyRes: LiveTopicYazilacaklarResult = {
        success: true,
        concepts: [],
        conceptDefinitions: [],
        notes: [],
        activitySentences: [],
        source: 'empty',
    };
    const topicId = String(params.topicId || '').trim();
    if (!topicId) return emptyRes;

    const cacheKey = `${params.courseId || ''}|${params.unitId || ''}|${topicId}`;
    const cached = liveTopicYazilacaklarCache.get(cacheKey);
    if (cached && Date.now() - cached.at < LIVE_TOPIC_YAZILACAKLAR_CACHE_TTL_MS) {
        return cached.data;
    }

    try {
        await ensureContainerCurriculumFresh().catch(() => false);

        let { courseId, unitId } = params;
        let topicTitle = '';

        try {
            const manifest = await readCurriculumManifestCached();
            if (manifest) {
                const resolved = resolveCourseUnitFromManifest(manifest, topicId);
                if (!courseId && resolved.courseId) courseId = resolved.courseId;
                if (!unitId && resolved.unitId) unitId = resolved.unitId;
                if (resolved.title) topicTitle = resolved.title;
            }
        } catch {}

        // 1. Static read (mtime-cached: 0ms in steady state)
        const [localJson, actRaw, localHtmlRaw, sourceTexts] = await Promise.all([
            readCurriculumJsonCached<any>(`yazilacaklar/${topicId}.json`),
            readCurriculumJsonCached<any>(`activities/${topicId}.json`),
            readCurriculumTextCached(`ozetler/${topicId}.html`),
            readCurriculumJsonCached<{ topics?: Record<string, string> }>('source-texts.json'),
        ]);
        const actJson: any[] = Array.isArray(actRaw) ? actRaw : [];
        const localHtml = localHtmlRaw || '';
        const localSourceText = sourceTexts?.topics?.[topicId] || '';

        let localUpdatedAtMs = parseIsoMillis(localJson?.updatedAt);
        for (const it of actJson) {
            const ms = parseIsoMillis(it?.updatedAt);
            if (ms > localUpdatedAtMs) localUpdatedAtMs = ms;
        }

        const staticDeduped = deduplicateStudioLists({
            concepts: [
                ...(Array.isArray(localJson?.concepts) ? localJson.concepts : []),
                ...actJson.filter(i => i?.type === 'concept').map(i => i.content?.text),
            ],
            conceptDefinitions: [
                ...(Array.isArray(localJson?.conceptDefinitions) ? localJson.conceptDefinitions : []),
                ...actJson.filter(i => i?.type === 'definition').map(i => ({ concept: i.content?.term, definition: i.content?.definition })),
            ],
            notes: Array.isArray(localJson?.notes) ? localJson.notes : [],
            activitySentences: [
                ...(Array.isArray(localJson?.activitySentences) ? localJson.activitySentences : []),
                ...actJson.filter(i => i?.type === 'sentence').map(i => i.content?.text),
            ],
        });
        const staticHasData = staticDeduped.concepts.length > 0 || staticDeduped.conceptDefinitions.length > 0 || staticDeduped.notes.length > 0 || staticDeduped.activitySentences.length > 0;

        // Static files are fresh after `ensureContainerCurriculumFresh()` on hosts where
        // the delta sync can write to disk. Skip Firestore entirely in that case.
        if (staticHasData && isStaticCurriculumSyncHealthy()) {
            const result: LiveTopicYazilacaklarResult = {
                success: true,
                title: topicTitle || localJson?.title || undefined,
                concepts: staticDeduped.concepts,
                conceptDefinitions: staticDeduped.conceptDefinitions,
                notes: staticDeduped.notes,
                activitySentences: staticDeduped.activitySentences,
                htmlContent: localHtml || undefined,
                sourceText: localSourceText || undefined,
                updatedAt: localJson?.updatedAt || (localUpdatedAtMs ? new Date(localUpdatedAtMs).toISOString() : undefined),
                source: 'static',
            };
            liveTopicYazilacaklarCache.set(cacheKey, { at: Date.now(), data: result });
            return result;
        }

        // 2. Live Firestore read (Admin SDK only)
        let liveTopicData: any = null;
        let liveActItems: any[] = [];
        try {
            const adminDb = getAdminDb();
            if (adminDb) {
                if (courseId && unitId) {
                    const snap = await adminDb
                        .collection('courses')
                        .doc(courseId)
                        .collection('units')
                        .doc(unitId)
                        .collection('topics')
                        .doc(topicId)
                        .get();
                    if (snap.exists) liveTopicData = snap.data();
                }
                if (!liveTopicData) {
                    const rootSnap = await adminDb.collection('topics').doc(topicId).get();
                    if (rootSnap.exists) liveTopicData = rootSnap.data();
                }
                if (!liveTopicData?.writingContent) {
                    const actSnap = await adminDb
                        .collection('activityItems')
                        .where('topicId', '==', topicId)
                        .select('type', 'content', 'updatedAt', 'createdAt')
                        .get();
                    liveActItems = actSnap.docs.map(d => d.data());
                }
            }
        } catch {}

        if (liveTopicData?.title && !topicTitle) {
            topicTitle = String(liveTopicData.title);
        }

        const liveWc = liveTopicData?.writingContent;
        let liveUpdatedAtMs = parseIsoMillis(liveWc?.updatedAt) || parseIsoMillis(liveTopicData?.updatedAt);
        liveActItems.forEach(it => {
            const ms = parseIsoMillis(it?.updatedAt) || parseIsoMillis(it?.createdAt);
            if (ms > liveUpdatedAtMs) liveUpdatedAtMs = ms;
        });

        const liveDeduped = deduplicateStudioLists({
            concepts: [
                ...(Array.isArray(liveWc?.concepts) ? liveWc.concepts : []),
                ...liveActItems.filter(i => i?.type === 'concept').map(i => i.content?.text),
            ],
            conceptDefinitions: [
                ...(Array.isArray(liveWc?.conceptDefinitions) ? liveWc.conceptDefinitions : []),
                ...liveActItems.filter(i => i?.type === 'definition').map(i => ({ concept: i.content?.term || i.concept, definition: i.content?.definition })),
            ],
            notes: Array.isArray(liveWc?.notes) ? liveWc.notes : [],
            activitySentences: [
                ...(Array.isArray(liveWc?.activitySentences) ? liveWc.activitySentences : []),
                ...liveActItems.filter(i => i?.type === 'sentence').map(i => i.content?.text),
            ],
        });
        const liveHasData = liveDeduped.concepts.length > 0 || liveDeduped.conceptDefinitions.length > 0 || liveDeduped.notes.length > 0 || liveDeduped.activitySentences.length > 0;

        const useLive = Boolean(
            liveHasData && (
                !staticHasData ||
                liveUpdatedAtMs > localUpdatedAtMs + 1000 ||
                (liveWc?.updatedAt && localUpdatedAtMs === 0)
            )
        );

        const chosen = useLive ? liveDeduped : staticDeduped;
        const chosenSource = useLive ? 'live' : (staticHasData ? 'static' : 'empty');
        const htmlContent = (typeof liveTopicData?.htmlContent === 'string' && liveTopicData.htmlContent.trim())
            ? liveTopicData.htmlContent
            : localHtml;
        const sourceText = (typeof liveTopicData?.sourceText === 'string' && liveTopicData.sourceText.trim())
            ? liveTopicData.sourceText
            : localSourceText;
        const updatedAt = useLive
            ? (liveWc?.updatedAt || (liveUpdatedAtMs ? new Date(liveUpdatedAtMs).toISOString() : undefined))
            : (localJson?.updatedAt || (localUpdatedAtMs ? new Date(localUpdatedAtMs).toISOString() : undefined));

        const result: LiveTopicYazilacaklarResult = {
            success: true,
            title: topicTitle || undefined,
            concepts: chosen.concepts,
            conceptDefinitions: chosen.conceptDefinitions,
            notes: chosen.notes,
            activitySentences: chosen.activitySentences,
            htmlContent: htmlContent || undefined,
            sourceText: sourceText || undefined,
            updatedAt,
            source: chosenSource,
        };
        // Cache only when data exists; empty/missing topics should re-check cheaply.
        // (Static-miss on writable host retries Firestore, but the empty case is rare.)
        if (chosenSource !== 'empty') {
            liveTopicYazilacaklarCache.set(cacheKey, { at: Date.now(), data: result });
        }
        return result;
    } catch (error: any) {
        console.warn('getLiveTopicYazilacaklarAction warning:', error);
        return emptyRes;
    }
}

// Backward compatibility alias
export const saveTopicYazilacaklarAction = async (params: {
    courseId: string;
    unitId: string;
    topicId: string;
    notes: string[];
    conceptDefinitions: ConceptItem[];
}) => {
    return saveCentralActivityDataAction({
        courseId: params.courseId,
        unitId: params.unitId,
        topicId: params.topicId,
        concepts: params.conceptDefinitions.map(c => c.concept).filter(Boolean),
        conceptDefinitions: params.conceptDefinitions,
        notes: params.notes,
        activitySentences: []
    });
};

/**
 * Generates all or selective content from textbook text:
 * - concepts (kelime havuzu)
 * - conceptDefinitions (kavram-tanım çiftleri)
 * - notes (deftere yazılacak maddeli özet notlar)
 * - activitySentences (oyunlar için 4-8 kelimelik kısa cümleler)
 */
export interface GenerateCentralActivityAiParams {
    sourceText: string;
    topicTitle: string;
    grade?: string;
    courseTitle?: string;
    mode?: 'all' | 'concepts' | 'definitions' | 'notes' | 'activitySentences' | 'custom';
    targetConcepts?: string[];
    activeModules?: {
        concepts?: boolean;
        definitions?: boolean;
        notes?: boolean;
        activitySentences?: boolean;
    };
    customPrompt?: string;
    apiKey?: string;
    modelName?: string;
}

export async function generateCentralActivityAiAction(params: GenerateCentralActivityAiParams): Promise<{
    success: boolean;
    concepts?: string[];
    conceptDefinitions?: ConceptItem[];
    notes?: string[];
    activitySentences?: string[];
    sentences?: string[]; // alias
    error?: string;
}> {
    try {
        const {
            sourceText,
            topicTitle,
            grade = '5',
            courseTitle = 'Din Kültürü ve Ahlak Bilgisi',
            mode = 'all',
            targetConcepts,
            activeModules,
            customPrompt,
            apiKey: userApiKey,
            modelName: userModelName
        } = params;

        const textToAnalyze = sourceText.trim() || topicTitle.trim();

        if (textToAnalyze.length < 10) {
            return { success: false, error: 'Yapay zeka analizi için yeterli kaynak metin veya konu başlığı bulunamadı.' };
        }

        let apiKey = userApiKey?.trim();
        let modelName = userModelName?.trim();

        if (!apiKey) {
            const resolved = await resolveActiveGeminiConfig();
            apiKey = resolved.apiKey;
            if (!modelName) modelName = resolved.modelName;
        }

        if (!apiKey) {
            return { success: false, error: 'Gemini API anahtarı bulunamadı. Lütfen AI Ayarlarından API anahtarınızı girin.' };
        }

        const includeConcepts = activeModules ? !!activeModules.concepts : (mode === 'all' || mode === 'concepts');
        const includeDefinitions = activeModules ? !!activeModules.definitions : (mode === 'all' || mode === 'definitions');
        const includeNotes = activeModules ? !!activeModules.notes : (mode === 'all' || mode === 'notes');
        const includeSentences = activeModules ? !!activeModules.activitySentences : (mode === 'all' || mode === 'activitySentences');

        const prompt = `Sen MEB Din Kültürü ve Ahlak Bilgisi müfredatında uzman, pedagojik formasyona sahip kıdemli bir ders kitabı ve eğitim oyunu yazarısın.
Aşağıda verilen ${grade}. Sınıf "${courseTitle}" dersi ve "${topicTitle}" konusuna ait ders kitabı metnini analiz et.

DERS KİTABI METNİ:
"""
${textToAnalyze}
"""
${customPrompt?.trim() ? `
ÖĞRETMENİN ÖZEL TALİMATI:
"""
${customPrompt.trim()}
"""
Yukarıdaki özel talimata KESİNLİKLE öncelik ver ve içerikleri buna göre hazırla.
` : ''}

GÖREVLER:
${includeConcepts ? `
1. **KELİME / KAVRAM HAVUZU (concepts)**:
- Metindeki kilit dinî terimleri, ahlaki kavramları, isimleri ve anahtar kelimeleri belirle (en az 8, en fazla 20 kelime).
- Bunlar tek kelimelik veya kısa tamlamalar olmalıdır (Örn: "Tevhid", "İhlas", "Rahman", "Sadaka").
- Anlat Bakalım, Anagram Duvarı ve Çarkıfelek oyunlarında kelime olarak kullanılacaktır.
` : ''}

${includeDefinitions ? `
2. **KAVRAM - TANIM ÇİFTLERİ (conceptDefinitions)**:
${targetConcepts && targetConcepts.length > 0
    ? `- ÖZELLİKLE ŞU TANIMI EKSİK OLAN KAVRAMLAR İÇİN NET TANIMLAR YAZ: ${targetConcepts.join(', ')}
- 'concept' alanında bu kavramların adı tam olarak yer alsın.`
    : '- Metindeki önemli kavramların "Ben Kimim?" / "Bu Nedir?" tarzı ipucu tanımlarını çıkar (en az 6, en fazla 15 adet).'}
- 'concept' alanında kavramın adı, 'definition' alanında ise açık, net, anlaşılır tanımı yer almalıdır.
- Tanım metninde kavramın kendi adı KESİNLİKLE GEÇMEMELİDİR (Kavram Düellosu ve Eşleştirme oyunlarında soru olarak sorulacaktır).
` : ''}

${includeNotes ? `
3. **DEFTERE YAZILACAK ÖZET NOTLAR (notes)**:
- Öğrencilerin akıllı tahtadan doğrudan defterlerine yazacakları, konunun ana fikir ve kazanımlarını özetleyen 5 ila 8 adet maddeli ders notu yaz.
- Bu notlar pedagojik ve açıklayıcı olmalı, konunun can alıcı noktalarını öğretmelidir.
- Örnek: "1. İslam dininde bilgi kaynakları vahiy, akıl ve salim duyulardır."
` : ''}

${includeSentences ? `
4. **KISA ETKİNLİK VE OYUN CÜMLELERİ (activitySentences)**:
- Cümle Kurma (kelimeleri karıştırılıp doğru sıraya dizilen oyun), Doğru-Yanlış Zinciri ve Tornado oyunlarında kullanılmak üzere 6 ila 12 adet KISA, YALIN ve ANLAŞILIR cümle yaz.
- ÇOK ÖNEMLİ: Bu cümleler ÖZET DEĞİLDİR, oyun cümlesidir! Cümle Kurma oyununda kelimelere ayrılacağı için her cümle KESİNLİKLE 4 ila 8 kelime arasında olmalıdır. Asla uzun ve karmaşık cümle kurma.
- Örnek: "Allah evrendeki her şeyi bir ölçüye göre yaratmıştır."
- Örnek: "İhlas ibadetleri sadece Allah rızası için yapmaktır."
` : ''}

ÇIKTI FORMATI:
SADECE geçerli bir JSON döndür:
{
  "concepts": ["Kavram1", "Kavram2", "Kavram3"],
  "conceptDefinitions": [
    { "concept": "Kavram Adı", "definition": "Kavramın açıklaması ve tanımı" }
  ],
  "notes": [
    "1. Konu özeti maddesi...",
    "2. Konu özeti maddesi..."
  ],
  "activitySentences": [
    "Allah evrendeki her şeyi bir ölçüye göre yaratmıştır.",
    "İhlas ibadetleri sadece Allah rızası için yapmaktır."
  ]
}
`;

        const responseText = await runGeminiWithFallback({
            apiKey,
            primaryModel: modelName,
            prompt,
            generationConfig: {
                responseMimeType: 'application/json',
                temperature: 0.3
            }
        });

        const cleaned = responseText.trim().replace(/^```json\s*/i, '').replace(/\s*```$/i, '');
        const parsed = JSON.parse(cleaned);

        const extractedNotes = Array.isArray(parsed.notes) ? parsed.notes : [];
        const extractedActivitySentences = Array.isArray(parsed.activitySentences)
            ? parsed.activitySentences
            : (Array.isArray(parsed.sentences) ? parsed.sentences : []);

        return {
            success: true,
            concepts: Array.isArray(parsed.concepts) ? parsed.concepts : [],
            conceptDefinitions: Array.isArray(parsed.conceptDefinitions) ? parsed.conceptDefinitions : [],
            notes: extractedNotes,
            activitySentences: extractedActivitySentences,
            sentences: extractedActivitySentences
        };
    } catch (error: any) {
        console.error('generateCentralActivityAiAction error:', error);
        return { success: false, error: error.message || 'Yapay zeka içeriği oluşturamadı.' };
    }
}

// Backward compatibility alias
export const generateYazilacaklarAiAction = async (params: any) => {
    const res = await generateCentralActivityAiAction(params);
    return {
        success: res.success,
        conceptDefinitions: res.conceptDefinitions,
        notes: res.notes,
        sentences: res.activitySentences,
        error: res.error
    };
};
