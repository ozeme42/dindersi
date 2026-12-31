import fs from 'fs/promises';
import path from 'path';
import { FieldPath } from 'firebase-admin/firestore';
import { getAdminDb } from '@/lib/firebase-admin';
import { sanitizePathSegment, serializeFirestoreData } from '@/lib/server-auth';
import { deduplicateStudents } from '@/lib/utils';

const CURRICULUM_DIR = path.join(process.cwd(), 'public', 'curriculum');
const VERSION_FILE_PATH = path.join(CURRICULUM_DIR, 'version.json');
const SYNC_COLLECTION = 'system';
const SYNC_DOC_ID = 'curriculumSync';
// Tiny companion doc holding only `{ version, updatedAt }` so routine freshness checks
// do not download the full ~12 KB dirty-map document on every serverless cold start.
const SYNC_VERSION_DOC_ID = 'curriculumSyncVersion';

// How often a running server instance checks Firestore for new edits.
// 1 tiny Firestore document read per cooldown window (shared across concurrent requests).
// Teacher saves bypass this via the explicit force path so edits still appear immediately.
const FRESH_CHECK_COOLDOWN_MS = 60_000;
// Dosya sistemi salt-okunur ise (ör. serverless deploy) sürekli başarısız yazma
// denemesi yapıp Firestore okumalarını artırmamak için daha uzun bekle.
const READONLY_RETRY_COOLDOWN_MS = 10 * 60_000;

export interface DirtySyncInput {
    questions?: string[];
    activities?: string[];
    flows?: string[];
    ozetler?: string[];
    yazilacaklar?: string[];
    examQuestions?: string[];
    autoExams?: boolean;
    manifest?: boolean;
    sourceTexts?: boolean;
    guestStudents?: boolean;
    classes?: boolean;
    extraPages?: boolean;
    classTests?: boolean;
}

interface CurriculumSyncDoc {
    version?: number;
    manifestUpdatedAt?: number;
    sourceTextsUpdatedAt?: number;
    guestStudentsUpdatedAt?: number;
    classesUpdatedAt?: number;
    extraPagesUpdatedAt?: number;
    classTestsUpdatedAt?: number;
    autoExamsUpdatedAt?: number;
    questions?: Record<string, number>;
    activities?: Record<string, number>;
    flows?: Record<string, number>;
    ozetler?: Record<string, number>;
    yazilacaklar?: Record<string, number>;
    examQuestions?: Record<string, number>;
}

let versionWriteQueue: Promise<number> = Promise.resolve(0);
let cachedVersionData: { version: number; syncVersion: number; mtimeMs: number } | null = null;
let lastFreshCheckAt = 0;
let freshCheckPromise: Promise<boolean> | null = null;
let cachedManifestState: { mtimeMs: number; data: any } | null = null;
const cachedJsonFiles = new Map<string, { mtimeMs: number; data: any }>();
const cachedTextFiles = new Map<string, { mtimeMs: number; text: string }>();
// Set when writing synced curriculum files to disk fails (e.g. read-only cloud FS).
// When true, callers must keep comparing against live Firestore data for freshness.
let staticSyncWriteFailed = false;
let writabilityProbed = false;

/**
 * Sunucu ilk açıldığında curriculum klasörüne yazılabiliyor mu diye bir kez dener.
 * Salt-okunur ortamda (serverless/App Hosting) baştan canlı Firestore moduna geçilir;
 * böylece ilk 60 saniyede bayat statik içerik gösterilmez.
 */
async function probeStaticWritability(): Promise<void> {
    if (writabilityProbed) return;
    writabilityProbed = true;
    try {
        const probePath = path.join(CURRICULUM_DIR, `.write-probe-${process.pid}`);
        await fs.writeFile(probePath, 'ok', 'utf-8');
        await fs.unlink(probePath).catch(() => {});
    } catch {
        staticSyncWriteFailed = true;
    }
}

/**
 * Whether this server instance can persist synced curriculum files to its local disk.
 * On writable hosts (local dev / persistent container) static files are authoritative
 * after `ensureContainerCurriculumFresh()`. On read-only hosts we fall back to live reads.
 */
export function isStaticCurriculumSyncHealthy(): boolean {
    return !staticSyncWriteFailed;
}

/**
 * Reads `public/curriculum/manifest.json` with mtime-based caching so the manifest is never stale
 * after a local write or a Firestore sync, while steady-state reads stay at 0ms.
 */
export async function readCurriculumManifestCached(): Promise<any | null> {
    const manifestPath = path.join(CURRICULUM_DIR, 'manifest.json');
    try {
        const stat = await fs.stat(manifestPath);
        if (cachedManifestState && cachedManifestState.mtimeMs === stat.mtimeMs) {
            return cachedManifestState.data;
        }
        const content = await fs.readFile(manifestPath, 'utf-8');
        const data = JSON.parse(content);
        cachedManifestState = { mtimeMs: stat.mtimeMs, data };
        return data;
    } catch {
        return null;
    }
}

/**
 * Reads any static JSON file under `public/curriculum` with mtime-based caching.
 * Returns null when the file does not exist or cannot be parsed.
 */
/**
 * Reads any text file under `public/curriculum` (e.g. HTML summaries) with mtime-based caching.
 */
export async function readCurriculumTextCached(relativePath: string): Promise<string | null> {
    const filePath = path.join(CURRICULUM_DIR, relativePath);
    try {
        const stat = await fs.stat(filePath);
        const cached = cachedTextFiles.get(filePath);
        if (cached && cached.mtimeMs === stat.mtimeMs) {
            return cached.text;
        }
        const text = await fs.readFile(filePath, 'utf-8');
        cachedTextFiles.set(filePath, { mtimeMs: stat.mtimeMs, text });
        return text;
    } catch {
        return null;
    }
}

export async function readCurriculumJsonCached<T = any>(relativePath: string): Promise<T | null> {
    const filePath = path.join(CURRICULUM_DIR, relativePath);
    try {
        const stat = await fs.stat(filePath);
        const cached = cachedJsonFiles.get(filePath);
        if (cached && cached.mtimeMs === stat.mtimeMs) {
            return cached.data as T;
        }
        const raw = await fs.readFile(filePath, 'utf-8');
        const data = JSON.parse(raw);
        cachedJsonFiles.set(filePath, { mtimeMs: stat.mtimeMs, data });
        return data as T;
    } catch {
        return null;
    }
}

async function readVersionFileState(): Promise<{ version: number; syncVersion: number } | null> {
    try {
        const stat = await fs.stat(VERSION_FILE_PATH);
        if (cachedVersionData && cachedVersionData.mtimeMs === stat.mtimeMs) {
            return { version: cachedVersionData.version, syncVersion: cachedVersionData.syncVersion };
        }
        const raw = await fs.readFile(VERSION_FILE_PATH, 'utf-8');
        const parsed = JSON.parse(raw);
        const version = typeof parsed?.version === 'number' ? parsed.version : Math.floor(stat.mtimeMs);
        // `syncVersion` tracks the last Firestore `system/curriculumSync` version applied locally.
        // Keeping it separate from `version` prevents unrelated browser-cache bumps from skipping deltas.
        const syncVersion = typeof parsed?.syncVersion === 'number' ? parsed.syncVersion : version;
        cachedVersionData = { version, syncVersion, mtimeMs: stat.mtimeMs };
        return { version, syncVersion };
    } catch {
        return null;
    }
}

/**
 * Reads the current curriculum version from local `public/curriculum/version.json`
 * with file mtime tracking (0ms in steady state).
 */
export async function readLocalCurriculumVersion(): Promise<number> {
    const state = await readVersionFileState();
    return state?.version ?? 1;
}

async function readLocalCurriculumSyncVersion(): Promise<number> {
    const state = await readVersionFileState();
    return state?.syncVersion ?? state?.version ?? 1;
}

/**
 * Atomically bumps `public/curriculum/version.json` so browsers fetch only newly changed URLs
 * while continuing to cache unchanged `/curriculum/*` assets cleanly.
 *
 * `markSynced` keeps `syncVersion` in lockstep with the new version (used when this instance
 * already wrote the Firestore changes to disk).
 */
export function bumpCurriculumFileVersion(
    explicitVersion?: number,
    options?: { syncVersion?: number; markSynced?: boolean }
): Promise<number> {
    const task = versionWriteQueue.then(async () => {
        let current: Record<string, any> = {};
        try {
            const raw = await fs.readFile(VERSION_FILE_PATH, 'utf-8');
            current = JSON.parse(raw);
        } catch {}

        const prevVersion = typeof current.version === 'number' ? current.version : 0;
        const nextVersion = explicitVersion && explicitVersion > prevVersion
            ? explicitVersion
            : Math.max(Date.now(), prevVersion + 1);
        const prevSyncVersion = typeof current.syncVersion === 'number' ? current.syncVersion : prevVersion;
        const nextSyncVersion = options?.markSynced
            ? nextVersion
            : (typeof options?.syncVersion === 'number' ? options.syncVersion : prevSyncVersion);

        const nextPayload = {
            ...current,
            version: nextVersion,
            syncVersion: nextSyncVersion,
            updatedAt: new Date(nextVersion).toISOString(),
        };

        await fs.mkdir(CURRICULUM_DIR, { recursive: true });
        await fs.writeFile(VERSION_FILE_PATH, JSON.stringify(nextPayload, null, 2), 'utf-8');

        try {
            const stat = await fs.stat(VERSION_FILE_PATH);
            cachedVersionData = { version: nextVersion, syncVersion: nextSyncVersion, mtimeMs: stat.mtimeMs };
        } catch {
            cachedVersionData = null;
        }

        return nextVersion;
    });

    versionWriteQueue = task.catch(() => 0);
    return task;
}

/**
 * Records which topics/files were modified in a single tiny Firestore metadata document (`system/curriculumSync`).
 * Every running server instance periodically compares this document's version with its local
 * `syncVersion` and pulls ONLY changed items (not the entire database).
 */
export async function recordCurriculumUpdate(input: DirtySyncInput): Promise<void> {
    let now = Date.now();
    try {
        now = await bumpCurriculumFileVersion(Date.now(), { markSynced: true });
    } catch (err) {
        console.warn('bumpCurriculumFileVersion warning:', err);
    }
    try {
        const adminDb = getAdminDb();
        const payload: Record<string, any> = {
            version: now,
            updatedAt: new Date(now).toISOString(),
        };

        if (input.manifest) payload.manifestUpdatedAt = now;
        if (input.sourceTexts) payload.sourceTextsUpdatedAt = now;
        if (input.guestStudents) payload.guestStudentsUpdatedAt = now;
        if (input.classes) payload.classesUpdatedAt = now;
        if (input.extraPages) payload.extraPagesUpdatedAt = now;
        if (input.classTests) payload.classTestsUpdatedAt = now;
        if (input.autoExams) payload.autoExamsUpdatedAt = now;

        const addMap = (key: 'questions' | 'activities' | 'flows' | 'ozetler' | 'yazilacaklar' | 'examQuestions') => {
            const list = input[key];
            if (!list || list.length === 0) return;
            const cleanIds: string[] = [];
            for (const rawId of list) {
                if (!rawId) continue;
                try {
                    cleanIds.push(sanitizePathSegment(rawId));
                } catch {
                    // Skip ids that are not safe file path segments
                }
            }
            const uniqueIds = Array.from(new Set(cleanIds));
            if (uniqueIds.length === 0) return;
            payload[key] = Object.fromEntries(uniqueIds.map(id => [id, now]));
        };

        addMap('questions');
        addMap('activities');
        addMap('flows');
        addMap('ozetler');
        addMap('yazilacaklar');
        addMap('examQuestions');

        const batch = adminDb.batch();
        batch.set(adminDb.collection(SYNC_COLLECTION).doc(SYNC_DOC_ID), payload, { merge: true });
        batch.set(
            adminDb.collection(SYNC_COLLECTION).doc(SYNC_VERSION_DOC_ID),
            { version: now, updatedAt: payload.updatedAt },
            { merge: true }
        );
        await batch.commit();
    } catch (err) {
        console.warn('recordCurriculumUpdate warning:', err);
    }
}

async function syncGuestStudentsFromFirestore(adminDb: FirebaseFirestore.Firestore): Promise<void> {
    const guestSnap = await adminDb.collection('users').where('role', '==', 'guest').get();
    const guestStudents = deduplicateStudents(
        guestSnap.docs.map(doc => {
            const data = doc.data();
            return {
                uid: doc.id,
                displayName: data.displayName || 'Öğrenci',
                class: data.class || '',
                role: 'guest',
                avatar: data.avatar || null,
                score: data.score || 0,
                createdAt: data.createdAt?.toDate ? data.createdAt.toDate().toISOString() : data.createdAt || null,
            };
        })
    );
    await fs.mkdir(CURRICULUM_DIR, { recursive: true });
    await fs.writeFile(
        path.join(CURRICULUM_DIR, 'guest-students.json'),
        JSON.stringify(guestStudents, null, 2),
        'utf-8'
    );
}

async function syncClassesFromFirestore(adminDb: FirebaseFirestore.Firestore): Promise<void> {
    let snap: FirebaseFirestore.QuerySnapshot;
    try {
        snap = await adminDb.collection('classes').orderBy('name', 'asc').get();
    } catch {
        snap = await adminDb.collection('classes').get();
    }
    const classes = snap.docs.map(doc => ({
        id: doc.id,
        ...serializeFirestoreData(doc.data()),
    }));
    await fs.mkdir(CURRICULUM_DIR, { recursive: true });
    await fs.writeFile(
        path.join(CURRICULUM_DIR, 'classes.json'),
        JSON.stringify(classes, null, 2),
        'utf-8'
    );
}

async function syncExtraPagesFromFirestore(adminDb: FirebaseFirestore.Firestore): Promise<void> {
    const extraSnap = await adminDb.collection('extraPages').get();
    const extraDir = path.join(CURRICULUM_DIR, 'extra-pages');
    await fs.mkdir(extraDir, { recursive: true });

    const allExtraPages: any[] = [];
    const currentIds = new Set<string>();
    for (const doc of extraSnap.docs) {
        const data = serializeFirestoreData(doc.data()) as any;
        const pageData = {
            id: doc.id,
            title: data.title || 'İsimsiz Sayfa',
            category: data.category || 'Genel',
            description: data.description || '',
            isPublished: data.isPublished !== undefined ? data.isPublished : true,
            htmlContent: data.htmlContent || '',
            createdAt: data.createdAt || null,
            updatedAt: data.updatedAt || null,
        };
        currentIds.add(doc.id);
        await fs.writeFile(path.join(extraDir, `${doc.id}.json`), JSON.stringify(pageData, null, 2), 'utf-8');

        const isExternalLink = typeof pageData.htmlContent === 'string' && pageData.htmlContent.startsWith('URL::');
        allExtraPages.push({
            id: pageData.id,
            title: pageData.title,
            category: pageData.category,
            description: pageData.description,
            isPublished: pageData.isPublished,
            htmlContent: isExternalLink ? pageData.htmlContent : '',
            createdAt: pageData.createdAt,
            updatedAt: pageData.updatedAt,
        });
    }

    allExtraPages.sort((a, b) => {
        const dateA = a.createdAt ? new Date(a.createdAt).getTime() : 0;
        const dateB = b.createdAt ? new Date(b.createdAt).getTime() : 0;
        return dateB - dateA;
    });
    await fs.writeFile(path.join(extraDir, 'index.json'), JSON.stringify(allExtraPages, null, 2), 'utf-8');

    // Remove stale page files that were previously cached but no longer exist in Firestore.
    try {
        const files = await fs.readdir(extraDir);
        await Promise.all(
            files
                .filter(file => file.endsWith('.json') && file !== 'index.json' && !currentIds.has(file.slice(0, -5)))
                .map(file => fs.unlink(path.join(extraDir, file)).catch(() => {}))
        );
    } catch {}
}

async function syncClassTestsFromFirestore(adminDb: FirebaseFirestore.Firestore): Promise<void> {
    const testsSnap = await adminDb.collection('class_tests').get();
    const testsDir = path.join(CURRICULUM_DIR, 'class-tests');
    await fs.mkdir(testsDir, { recursive: true });

    const index: any[] = [];
    const currentIds = new Set<string>();
    for (const doc of testsSnap.docs) {
        const safeId = sanitizePathSegment(doc.id);
        const test = {
            ...(serializeFirestoreData(doc.data()) as any),
            id: safeId,
        };
        currentIds.add(safeId);
        await fs.writeFile(path.join(testsDir, `${safeId}.json`), JSON.stringify(test, null, 2), 'utf-8');
        const questions = Array.isArray(test.questions) ? test.questions : [];
        index.push({
            id: safeId,
            title: test.title || 'İsimsiz Test',
            description: test.description || '',
            className: test.className || '',
            courseName: test.courseName || '',
            defaultDurationSeconds: test.defaultDurationSeconds || 0,
            questionCount: questions.length,
            mcqCount: questions.filter((q: any) => q.type === 'mcq').length,
            openEndedCount: questions.filter((q: any) => q.type === 'open_ended').length,
            createdAt: test.createdAt || new Date().toISOString(),
        });
    }
    index.sort((a, b) => new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime());
    await fs.writeFile(path.join(testsDir, 'index.json'), JSON.stringify(index, null, 2), 'utf-8');

    try {
        const files = await fs.readdir(testsDir);
        await Promise.all(
            files
                .filter(file => file.endsWith('.json') && file !== 'index.json' && !currentIds.has(file.slice(0, -5)))
                .map(file => fs.unlink(path.join(testsDir, file)).catch(() => {}))
        );
    } catch {}
}

async function syncDirtyTopicItemsFromFirestore(
    adminDb: FirebaseFirestore.Firestore,
    syncDoc: CurriculumSyncDoc,
    localSyncVersion: number
): Promise<boolean> {
    let syncedAnything = false;

    const getNewerIds = (map?: Record<string, number>) => {
        const ids: string[] = [];
        for (const [id, ts] of Object.entries(map || {})) {
            if (typeof ts !== 'number' || ts <= localSyncVersion) continue;
            try {
                ids.push(sanitizePathSegment(id));
            } catch {
                // Skip invalid cached ids
            }
        }
        return ids;
    };

    const dirtyQuestions = getNewerIds(syncDoc.questions);
    const dirtyActivities = getNewerIds(syncDoc.activities);
    const dirtyFlows = getNewerIds(syncDoc.flows);
    const dirtyOzetler = getNewerIds(syncDoc.ozetler);
    const dirtyYazilacaklar = getNewerIds(syncDoc.yazilacaklar);
    const dirtyExamQuestions = getNewerIds(syncDoc.examQuestions);

    if (dirtyExamQuestions.length > 0) {
        const { syncTopicExamQuestionsFromFirestore } = await import('@/lib/exam-questions-static');
        await syncTopicExamQuestionsFromFirestore(adminDb, dirtyExamQuestions, { skipRecord: true });
        syncedAnything = true;
    }

    if ((syncDoc.autoExamsUpdatedAt || 0) > localSyncVersion) {
        const { syncAutoExamsStaticFromFirestore } = await import('@/lib/exam-questions-static');
        await syncAutoExamsStaticFromFirestore(adminDb, { skipRecord: true });
        syncedAnything = true;
    }

    if (dirtyQuestions.length > 0) {
        const { syncTopicQuestionsFiles } = await import('@/app/teacher/questions/actions');
        await syncTopicQuestionsFiles(dirtyQuestions, { skipRecord: true });
        syncedAnything = true;
    }

    if (dirtyActivities.length > 0) {
        const { syncTopicActivityFiles } = await import('@/app/teacher/activity-data/actions');
        await syncTopicActivityFiles(dirtyActivities, { skipRecord: true });
        syncedAnything = true;
    }

    const manifest = await readCurriculumManifestCached().catch(() => null);
    const topicLocations = new Map<string, { courseId: string; unitId: string }>();
    const unitLocations = new Map<string, { courseId: string }>();
    if (manifest?.classGroups) {
        for (const cg of manifest.classGroups) {
            for (const course of cg.courses || []) {
                for (const unit of course.units || []) {
                    if (unit?.id) unitLocations.set(unit.id, { courseId: course.id });
                    for (const topic of unit.topics || []) {
                        if (topic?.id) topicLocations.set(topic.id, { courseId: course.id, unitId: unit.id });
                    }
                }
            }
        }
    }

    const DIRTY_DOC_FIELDS = ['steps', 'htmlContent', 'writingContent'];
    const topicDocCache = new Map<string, any>();
    let groupFallbackCache: Map<string, any> | null = null;

    const loadFallbackFromGroups = async (id: string) => {
        if (!groupFallbackCache) {
            const [topicSnap, unitSnap] = await Promise.all([
                adminDb.collectionGroup('topics').select(...DIRTY_DOC_FIELDS).get().catch(() => null),
                adminDb.collectionGroup('units').select(...DIRTY_DOC_FIELDS).get().catch(() => null),
            ]);
            const map = new Map<string, any>();
            topicSnap?.docs.forEach(d => map.set(d.id, serializeFirestoreData(d.data())));
            unitSnap?.docs.forEach(d => {
                if (!map.has(d.id)) map.set(d.id, serializeFirestoreData(d.data()));
            });
            groupFallbackCache = map;
        }
        return groupFallbackCache.get(id) || null;
    };

    const loadTopicOrUnitData = async (id: string) => {
        if (topicDocCache.has(id)) return topicDocCache.get(id);
        let docData: any = null;
        try {
            const topicLoc = topicLocations.get(id);
            if (topicLoc) {
                const snap = await adminDb
                    .collection('courses').doc(topicLoc.courseId)
                    .collection('units').doc(topicLoc.unitId)
                    .collection('topics')
                    .select(...DIRTY_DOC_FIELDS)
                    .where(FieldPath.documentId(), '==', id)
                    .limit(1)
                    .get();
                if (!snap.empty) docData = serializeFirestoreData(snap.docs[0].data());
            }
            if (!docData) {
                const unitLoc = unitLocations.get(id);
                if (unitLoc) {
                    const snap = await adminDb
                        .collection('courses').doc(unitLoc.courseId)
                        .collection('units')
                        .select(...DIRTY_DOC_FIELDS)
                        .where(FieldPath.documentId(), '==', id)
                        .limit(1)
                        .get();
                    if (!snap.empty) docData = serializeFirestoreData(snap.docs[0].data());
                }
            }
            if (!docData && !topicLocations.has(id) && !unitLocations.has(id)) {
                docData = await loadFallbackFromGroups(id);
            }
        } catch {
            docData = await loadFallbackFromGroups(id).catch(() => null);
        }
        topicDocCache.set(id, docData);
        return docData;
    };

    const flowsDir = path.join(CURRICULUM_DIR, 'flows');
    for (const id of dirtyFlows) {
        const docData = await loadTopicOrUnitData(id);
        await fs.mkdir(flowsDir, { recursive: true });
        const flowPath = path.join(flowsDir, `${id}.json`);
        if (docData && Array.isArray(docData.steps) && docData.steps.length > 0) {
            await fs.writeFile(flowPath, JSON.stringify(docData.steps, null, 2), 'utf-8');
        } else {
            await fs.unlink(flowPath).catch(() => {});
        }
        syncedAnything = true;
    }

    const ozetDir = path.join(CURRICULUM_DIR, 'ozetler');
    for (const id of dirtyOzetler) {
        const docData = await loadTopicOrUnitData(id);
        await fs.mkdir(ozetDir, { recursive: true });
        const htmlPath = path.join(ozetDir, `${id}.html`);
        if (docData && typeof docData.htmlContent === 'string' && docData.htmlContent.trim()) {
            await fs.writeFile(htmlPath, docData.htmlContent, 'utf-8');
        } else {
            await fs.unlink(htmlPath).catch(() => {});
        }
        syncedAnything = true;
    }

    const yazDir = path.join(CURRICULUM_DIR, 'yazilacaklar');
    for (const id of dirtyYazilacaklar) {
        const docData = await loadTopicOrUnitData(id);
        await fs.mkdir(yazDir, { recursive: true });
        const yazPath = path.join(yazDir, `${id}.json`);
        if (docData?.writingContent) {
            await fs.writeFile(yazPath, JSON.stringify(docData.writingContent, null, 2), 'utf-8');
        } else {
            await fs.unlink(yazPath).catch(() => {});
        }
        syncedAnything = true;
    }

    if ((syncDoc.sourceTextsUpdatedAt || 0) > localSyncVersion) {
        const [topicsSnap, unitsSnap] = await Promise.all([
            adminDb.collectionGroup('topics').select('sourceText').get().catch(() => null),
            adminDb.collectionGroup('units').select('sourceText').get().catch(() => null),
        ]);
        const sourceData: { topics: Record<string, string>; units: Record<string, string> } = { topics: {}, units: {} };
        topicsSnap?.docs.forEach(d => {
            const txt = d.get('sourceText');
            if (typeof txt === 'string' && txt.trim()) sourceData.topics[d.id] = txt.trim();
        });
        unitsSnap?.docs.forEach(d => {
            const txt = d.get('sourceText');
            if (typeof txt === 'string' && txt.trim()) sourceData.units[d.id] = txt.trim();
        });
        await fs.writeFile(path.join(CURRICULUM_DIR, 'source-texts.json'), JSON.stringify(sourceData, null, 2), 'utf-8');
        syncedAnything = true;
    }

    if ((syncDoc.guestStudentsUpdatedAt || 0) > localSyncVersion) {
        await syncGuestStudentsFromFirestore(adminDb);
        syncedAnything = true;
    }

    if ((syncDoc.classesUpdatedAt || 0) > localSyncVersion) {
        await syncClassesFromFirestore(adminDb);
        syncedAnything = true;
    }

    if ((syncDoc.extraPagesUpdatedAt || 0) > localSyncVersion) {
        await syncExtraPagesFromFirestore(adminDb);
        syncedAnything = true;
    }

    if ((syncDoc.classTestsUpdatedAt || 0) > localSyncVersion) {
        await syncClassTestsFromFirestore(adminDb);
        syncedAnything = true;
    }

    if ((syncDoc.manifestUpdatedAt || 0) > localSyncVersion) {
        const { syncCurriculumManifest } = await import('@/app/teacher/content-creation/actions');
        await syncCurriculumManifest({ skipRecord: true });
        syncedAnything = true;
    }

    return syncedAnything;
}

/**
 * Ensures this server instance's static curriculum cache reflects edits made anywhere
 * (another instance, Firestore console, or an admin action).
 *
 * Runs at most once per cooldown window; concurrent callers share the same promise.
 * A single tiny Firestore doc read is enough to know whether anything changed.
 */
export async function ensureContainerCurriculumFresh(force: boolean = false): Promise<boolean> {
    if (process.env.NEXT_PHASE === 'phase-production-build') {
        return false;
    }
    await probeStaticWritability();
    const now = Date.now();
    if (!force && lastFreshCheckAt > 0) {
        const cooldown = staticSyncWriteFailed ? READONLY_RETRY_COOLDOWN_MS : FRESH_CHECK_COOLDOWN_MS;
        if (now - lastFreshCheckAt < cooldown) {
            return false;
        }
    }
    if (freshCheckPromise) {
        return freshCheckPromise;
    }

    freshCheckPromise = (async () => {
        let appliedChanges = false;
        try {
            const localSyncVersion = await readLocalCurriculumSyncVersion();
            const adminDb = getAdminDb();
            const versionSnap = await adminDb.collection(SYNC_COLLECTION).doc(SYNC_VERSION_DOC_ID).get();
            lastFreshCheckAt = Date.now();

            let remoteVersion = 0;
            if (versionSnap.exists) {
                const versionDoc = versionSnap.data() as { version?: number } | undefined;
                remoteVersion = typeof versionDoc?.version === 'number' ? versionDoc.version : 0;
            } else {
                // Backward compatibility before the tiny version doc exists.
                const legacySnap = await adminDb.collection(SYNC_COLLECTION).doc(SYNC_DOC_ID).get();
                if (!legacySnap.exists) return false;
                const legacyDoc = legacySnap.data() as CurriculumSyncDoc;
                remoteVersion = typeof legacyDoc?.version === 'number' ? legacyDoc.version : 0;
            }
            if (remoteVersion <= localSyncVersion) return false;

            // Only download the full dirty-map document when there is actually a newer version.
            const snap = await adminDb.collection(SYNC_COLLECTION).doc(SYNC_DOC_ID).get();
            if (!snap.exists) return false;
            const syncDoc = snap.data() as CurriculumSyncDoc;

            appliedChanges = await syncDirtyTopicItemsFromFirestore(adminDb, syncDoc, localSyncVersion);
            await bumpCurriculumFileVersion(undefined, { syncVersion: remoteVersion });
            staticSyncWriteFailed = false;
            if (appliedChanges) {
                const { invalidateAllCurriculumCaches } = await import('@/lib/cache-invalidation');
                await invalidateAllCurriculumCaches();
            }
        } catch (err) {
            lastFreshCheckAt = Date.now();
            staticSyncWriteFailed = true;
            console.warn('Curriculum freshness check skipped:', err);
        } finally {
            freshCheckPromise = null;
        }
        return appliedChanges;
    })();

    return freshCheckPromise;
}
