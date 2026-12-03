import fs from 'fs/promises';
import path from 'path';
import { getAdminDb } from '@/lib/firebase-admin';
import { sanitizePathSegment, serializeFirestoreData } from '@/lib/server-auth';

const CURRICULUM_DIR = path.join(process.cwd(), 'public', 'curriculum');
const VERSION_FILE_PATH = path.join(CURRICULUM_DIR, 'version.json');
const SYNC_COLLECTION = 'system';
const SYNC_DOC_ID = 'curriculumSync';

export interface DirtySyncInput {
    questions?: string[];
    activities?: string[];
    flows?: string[];
    ozetler?: string[];
    yazilacaklar?: string[];
    manifest?: boolean;
    sourceTexts?: boolean;
}

interface CurriculumSyncDoc {
    version?: number;
    manifestUpdatedAt?: number;
    sourceTextsUpdatedAt?: number;
    questions?: Record<string, number>;
    activities?: Record<string, number>;
    flows?: Record<string, number>;
    ozetler?: Record<string, number>;
    yazilacaklar?: Record<string, number>;
}

let versionWriteQueue: Promise<number> = Promise.resolve(0);
let cachedVersionData: { version: number; mtimeMs: number } | null = null;
let bootSyncDone = false;
let bootSyncPromise: Promise<void> | null = null;

/**
 * Reads the current curriculum version from local `public/curriculum/version.json`
 * with file mtime tracking (0ms in steady state).
 */
export async function readLocalCurriculumVersion(): Promise<number> {
    try {
        const stat = await fs.stat(VERSION_FILE_PATH);
        if (cachedVersionData && cachedVersionData.mtimeMs === stat.mtimeMs) {
            return cachedVersionData.version;
        }
        const raw = await fs.readFile(VERSION_FILE_PATH, 'utf-8');
        const parsed = JSON.parse(raw);
        const version = typeof parsed?.version === 'number' ? parsed.version : Math.floor(stat.mtimeMs);
        cachedVersionData = { version, mtimeMs: stat.mtimeMs };
        return version;
    } catch {
        return 1;
    }
}

/**
 * Atomically bumps `public/curriculum/version.json` so browsers fetch only newly changed URLs
 * while continuing to cache unchanged `/curriculum/*` assets cleanly.
 */
export function bumpCurriculumFileVersion(explicitVersion?: number): Promise<number> {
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

        const nextPayload = {
            ...current,
            version: nextVersion,
            updatedAt: new Date(nextVersion).toISOString(),
        };

        await fs.mkdir(CURRICULUM_DIR, { recursive: true });
        await fs.writeFile(VERSION_FILE_PATH, JSON.stringify(nextPayload, null, 2), 'utf-8');

        try {
            const stat = await fs.stat(VERSION_FILE_PATH);
            cachedVersionData = { version: nextVersion, mtimeMs: stat.mtimeMs };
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
 * Used on Cloud Run / App Hosting cold starts to pull ONLY changed items (not the entire database).
 */
export async function recordCurriculumUpdate(input: DirtySyncInput): Promise<void> {
    let now = Date.now();
    try {
        now = await bumpCurriculumFileVersion();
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

        const addMap = (key: keyof Omit<DirtySyncInput, 'manifest' | 'sourceTexts'>) => {
            const list = input[key];
            if (!list || list.length === 0) return;
            const cleanIds = Array.from(
                new Set(list.filter(Boolean).map(id => sanitizePathSegment(id)))
            );
            if (cleanIds.length === 0) return;
            payload[key] = Object.fromEntries(cleanIds.map(id => [id, now]));
        };

        addMap('questions');
        addMap('activities');
        addMap('flows');
        addMap('ozetler');
        addMap('yazilacaklar');

        await adminDb.collection(SYNC_COLLECTION).doc(SYNC_DOC_ID).set(payload, { merge: true });
    } catch (err) {
        console.warn('recordCurriculumUpdate warning:', err);
    }
}

async function syncDirtyTopicItemsFromFirestore(
    adminDb: FirebaseFirestore.Firestore,
    syncDoc: CurriculumSyncDoc,
    localVersion: number
): Promise<boolean> {
    let syncedAnything = false;

    const getNewerIds = (map?: Record<string, number>) =>
        Object.entries(map || {})
            .filter(([, ts]) => typeof ts === 'number' && ts > localVersion)
            .map(([id]) => sanitizePathSegment(id));

    const dirtyQuestions = getNewerIds(syncDoc.questions);
    const dirtyActivities = getNewerIds(syncDoc.activities);
    const dirtyFlows = getNewerIds(syncDoc.flows);
    const dirtyOzetler = getNewerIds(syncDoc.ozetler);
    const dirtyYazilacaklar = getNewerIds(syncDoc.yazilacaklar);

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

    const topicDocCache = new Map<string, any>();
    const loadTopicOrUnitData = async (id: string) => {
        if (topicDocCache.has(id)) return topicDocCache.get(id);
        const [topicMatches, unitMatches] = await Promise.all([
            adminDb.collectionGroup('topics').get().catch(() => null),
            adminDb.collectionGroup('units').get().catch(() => null),
        ]);
        topicMatches?.docs.forEach(d => topicDocCache.set(d.id, serializeFirestoreData(d.data())));
        unitMatches?.docs.forEach(d => {
            if (!topicDocCache.has(d.id)) topicDocCache.set(d.id, serializeFirestoreData(d.data()));
        });
        return topicDocCache.get(id) || null;
    };

    for (const id of dirtyFlows) {
        const docData = await loadTopicOrUnitData(id);
        if (docData && Array.isArray(docData.steps)) {
            const flowsDir = path.join(CURRICULUM_DIR, 'flows');
            await fs.mkdir(flowsDir, { recursive: true });
            await fs.writeFile(path.join(flowsDir, `${id}.json`), JSON.stringify(docData.steps, null, 2), 'utf-8');
            syncedAnything = true;
        }
    }

    for (const id of dirtyOzetler) {
        const docData = await loadTopicOrUnitData(id);
        if (docData && typeof docData.htmlContent === 'string') {
            const ozetDir = path.join(CURRICULUM_DIR, 'ozetler');
            await fs.mkdir(ozetDir, { recursive: true });
            const htmlPath = path.join(ozetDir, `${id}.html`);
            if (docData.htmlContent.trim()) {
                await fs.writeFile(htmlPath, docData.htmlContent, 'utf-8');
            } else {
                await fs.unlink(htmlPath).catch(() => {});
            }
            syncedAnything = true;
        }
    }

    for (const id of dirtyYazilacaklar) {
        const docData = await loadTopicOrUnitData(id);
        if (docData?.writingContent) {
            const yazDir = path.join(CURRICULUM_DIR, 'yazilacaklar');
            await fs.mkdir(yazDir, { recursive: true });
            await fs.writeFile(
                path.join(yazDir, `${id}.json`),
                JSON.stringify(docData.writingContent, null, 2),
                'utf-8'
            );
            syncedAnything = true;
        }
    }

    if ((syncDoc.sourceTextsUpdatedAt || 0) > localVersion) {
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

    if ((syncDoc.manifestUpdatedAt || 0) > localVersion) {
        const { syncCurriculumManifest } = await import('@/app/teacher/content-creation/actions');
        await syncCurriculumManifest({ skipRecord: true });
        syncedAnything = true;
    }

    return syncedAnything;
}

/**
 * Ensures a newly woken Cloud Run / App Hosting container syncs ONLY edits made after
 * the container image was built (reads exactly 1 Firestore doc once per container lifecycle).
 */
export async function ensureContainerCurriculumFresh(): Promise<void> {
    if (bootSyncDone || process.env.NEXT_PHASE === 'phase-production-build') {
        return;
    }
    if (bootSyncPromise) {
        return bootSyncPromise;
    }

    bootSyncPromise = (async () => {
        try {
            const localVersion = await readLocalCurriculumVersion();
            const adminDb = getAdminDb();
            const snap = await adminDb.collection(SYNC_COLLECTION).doc(SYNC_DOC_ID).get();
            if (snap.exists) {
                const syncDoc = snap.data() as CurriculumSyncDoc;
                if (typeof syncDoc?.version === 'number' && syncDoc.version > localVersion) {
                    const updated = await syncDirtyTopicItemsFromFirestore(adminDb, syncDoc, localVersion);
                    await bumpCurriculumFileVersion(syncDoc.version);
                    if (updated) {
                        const { invalidateAllCurriculumCaches } = await import('@/lib/cache-invalidation');
                        await invalidateAllCurriculumCaches();
                    }
                }
            }
        } catch (err) {
            console.warn('Cold-start curriculum delta check skipped:', err);
        } finally {
            bootSyncDone = true;
            bootSyncPromise = null;
        }
    })();

    return bootSyncPromise;
}
