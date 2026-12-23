'use client';

import { doc, getDoc, setDoc } from 'firebase/firestore';
import { db } from '@/lib/firebase';

/**
 * Öğrenci "Ders Notları" çalışma durumu:
 * - Okunan konular
 * - Favori konular
 * - Son açılan konu ("Kaldığın yerden devam et")
 *
 * Cihazda anında çalışması için localStorage, cihazlar arası senkron için
 * `users/{uid}/progress/ders_notlari_study_v1` dokümanı kullanılır.
 * (Mevcut Firestore kuralları kullanıcının kendi progress dokümanına yazmasına izin verir.)
 */

export type LastOpenedTopic = {
    href: string;
    title: string;
    courseId?: string;
    courseShort: string;
    unitId?: string;
    unitTitle?: string;
    topicId?: string;
    openedAt?: number;
};

export type TopicStudyState = {
    readTopicIds: string[];
    favoriteTopicIds: string[];
    lastOpened: LastOpenedTopic | null;
    updatedAt?: number;
};

const STORAGE_KEY_PREFIX = 'dindersi_topic_study_v1_';
const STUDY_DOC_ID = 'ders_notlari_study_v1';
const CHANGE_EVENT = 'dindersi:topic-study-changed';
const MAX_STORED_IDS = 3000;

export function createEmptyTopicStudyState(): TopicStudyState {
    return {
        readTopicIds: [],
        favoriteTopicIds: [],
        lastOpened: null,
    };
}

function getStorageKey(uid?: string | null): string {
    return `${STORAGE_KEY_PREFIX}${uid || 'guest'}`;
}

function canSyncRemote(uid?: string | null): uid is string {
    return Boolean(uid) && uid !== 'guest';
}

function toUniqueStringArray(value: unknown): string[] {
    if (!Array.isArray(value)) return [];
    const seen = new Set<string>();
    for (const item of value) {
        if (typeof item !== 'string') continue;
        const trimmed = item.trim();
        if (!trimmed) continue;
        seen.add(trimmed);
        if (seen.size >= MAX_STORED_IDS) break;
    }
    return Array.from(seen);
}

function isValidNoteHref(value: unknown): value is string {
    return (
        typeof value === 'string' &&
        value.startsWith('/student/ders-notlari/') &&
        value.length > '/student/ders-notlari/'.length &&
        !value.includes('..') &&
        !value.includes('//')
    );
}

function sanitizeLastOpened(value: unknown): LastOpenedTopic | null {
    if (!value || typeof value !== 'object') return null;
    const raw = value as Record<string, unknown>;
    if (!isValidNoteHref(raw.href)) return null;
    if (typeof raw.title !== 'string' || !raw.title.trim()) return null;

    const openedAt =
        typeof raw.openedAt === 'number' && Number.isFinite(raw.openedAt)
            ? raw.openedAt
            : undefined;

    return {
        href: raw.href,
        title: raw.title.trim(),
        courseId: typeof raw.courseId === 'string' && raw.courseId.trim() ? raw.courseId.trim() : undefined,
        courseShort:
            typeof raw.courseShort === 'string' && raw.courseShort.trim()
                ? raw.courseShort.trim()
                : 'Ders',
        unitId: typeof raw.unitId === 'string' && raw.unitId.trim() ? raw.unitId.trim() : undefined,
        unitTitle: typeof raw.unitTitle === 'string' && raw.unitTitle.trim() ? raw.unitTitle.trim() : undefined,
        topicId: typeof raw.topicId === 'string' && raw.topicId.trim() ? raw.topicId.trim() : undefined,
        openedAt,
    };
}

function sanitizeState(value: unknown): TopicStudyState {
    if (!value || typeof value !== 'object') return createEmptyTopicStudyState();
    const raw = value as Record<string, unknown>;
    const updatedAt =
        typeof raw.updatedAt === 'number' && Number.isFinite(raw.updatedAt)
            ? raw.updatedAt
            : undefined;
    return {
        readTopicIds: toUniqueStringArray(raw.readTopicIds),
        favoriteTopicIds: toUniqueStringArray(raw.favoriteTopicIds),
        lastOpened: sanitizeLastOpened(raw.lastOpened),
        updatedAt,
    };
}

function statesEqual(a: TopicStudyState, b: TopicStudyState): boolean {
    return (
        a.readTopicIds.join('|') === b.readTopicIds.join('|') &&
        a.favoriteTopicIds.join('|') === b.favoriteTopicIds.join('|') &&
        JSON.stringify(a.lastOpened || null) === JSON.stringify(b.lastOpened || null)
    );
}

export function mergeTopicStudyStates(a: TopicStudyState, b: TopicStudyState): TopicStudyState {
    const readTopicIds = Array.from(new Set([...a.readTopicIds, ...b.readTopicIds]));
    const favoriteTopicIds = Array.from(new Set([...a.favoriteTopicIds, ...b.favoriteTopicIds]));
    const aOpened = a.lastOpened?.openedAt || 0;
    const bOpened = b.lastOpened?.openedAt || 0;
    const lastOpened = !a.lastOpened
        ? b.lastOpened
        : !b.lastOpened
          ? a.lastOpened
          : bOpened >= aOpened
            ? b.lastOpened
            : a.lastOpened;
    return {
        readTopicIds,
        favoriteTopicIds,
        lastOpened: lastOpened || null,
        updatedAt: Math.max(a.updatedAt || 0, b.updatedAt || 0) || undefined,
    };
}

export function readTopicStudyState(uid?: string | null): TopicStudyState {
    if (typeof window === 'undefined') return createEmptyTopicStudyState();
    try {
        const raw = window.localStorage.getItem(getStorageKey(uid));
        if (!raw) return createEmptyTopicStudyState();
        return sanitizeState(JSON.parse(raw));
    } catch {
        return createEmptyTopicStudyState();
    }
}

function notifyLocalChange(uid?: string | null, state?: TopicStudyState): void {
    if (typeof window === 'undefined') return;
    try {
        window.dispatchEvent(
            new CustomEvent(CHANGE_EVENT, {
                detail: { uid: uid || 'guest', state },
            })
        );
    } catch {
        // CustomEvent desteklenmiyorsa sessizce geç
    }
}

function writeLocalTopicStudyState(uid: string | null | undefined, state: TopicStudyState): void {
    if (typeof window === 'undefined') return;
    try {
        window.localStorage.setItem(getStorageKey(uid), JSON.stringify(state));
    } catch {
        // Depolama dolu / kapalıysa sessizce geç
    }
}

async function writeRemoteTopicStudyState(uid: string, state: TopicStudyState): Promise<void> {
    if (!canSyncRemote(uid)) return;
    try {
        const ref = doc(db, 'users', uid, 'progress', STUDY_DOC_ID);
        await setDoc(
            ref,
            {
                readTopicIds: state.readTopicIds,
                favoriteTopicIds: state.favoriteTopicIds,
                lastOpened: state.lastOpened,
                updatedAt: state.updatedAt || Date.now(),
                kind: 'ders_notlari_study',
            },
            { merge: true }
        );
    } catch {
        // Çevrimdışı ya da kural engeli: yerel veri çalışmaya devam eder
    }
}

function commitState(uid: string | null | undefined, next: TopicStudyState, syncRemote = true): TopicStudyState {
    const normalized: TopicStudyState = {
        ...next,
        updatedAt: Date.now(),
    };
    writeLocalTopicStudyState(uid, normalized);
    notifyLocalChange(uid, normalized);
    if (syncRemote && canSyncRemote(uid)) {
        void writeRemoteTopicStudyState(uid, normalized);
    }
    return normalized;
}

/** Yerel durumla uzak (Firestore) durumu birleştirir; birleşik durumu yerelde saklar. */
export async function pullTopicStudyState(uid?: string | null): Promise<TopicStudyState> {
    const local = readTopicStudyState(uid);
    if (!canSyncRemote(uid)) return local;
    try {
        const ref = doc(db, 'users', uid, 'progress', STUDY_DOC_ID);
        const snap = await getDoc(ref);
        if (!snap.exists()) {
            if (local.readTopicIds.length > 0 || local.favoriteTopicIds.length > 0 || local.lastOpened) {
                void writeRemoteTopicStudyState(uid, local);
            }
            return local;
        }
        const remote = sanitizeState(snap.data());
        // getDoc sırasında kullanıcı yeni bir değişiklik yapmış olabilir; en güncel yereli tekrar oku.
        const latestLocal = readTopicStudyState(uid);
        const merged = mergeTopicStudyStates(latestLocal, remote);
        if (!statesEqual(latestLocal, merged)) {
            writeLocalTopicStudyState(uid, merged);
            notifyLocalChange(uid, merged);
        }
        if (!statesEqual(remote, merged)) {
            void writeRemoteTopicStudyState(uid, merged);
        }
        return merged;
    } catch {
        return readTopicStudyState(uid);
    }
}

function updateTopicStudyState(
    uid: string | null | undefined,
    updater: (state: TopicStudyState) => TopicStudyState
): TopicStudyState {
    const current = readTopicStudyState(uid);
    const next = updater(current);
    return commitState(uid, next);
}

export function toggleTopicFavorite(uid: string | null | undefined, topicId: string): TopicStudyState {
    if (!topicId) return readTopicStudyState(uid);
    return updateTopicStudyState(uid, (state) => {
        const exists = state.favoriteTopicIds.includes(topicId);
        return {
            ...state,
            favoriteTopicIds: exists
                ? state.favoriteTopicIds.filter((id) => id !== topicId)
                : [...state.favoriteTopicIds, topicId],
        };
    });
}

export function setTopicRead(
    uid: string | null | undefined,
    topicId: string,
    read: boolean
): TopicStudyState {
    if (!topicId) return readTopicStudyState(uid);
    return updateTopicStudyState(uid, (state) => {
        const exists = state.readTopicIds.includes(topicId);
        if (read === exists) return state;
        return {
            ...state,
            readTopicIds: read
                ? [...state.readTopicIds, topicId]
                : state.readTopicIds.filter((id) => id !== topicId),
        };
    });
}

export function toggleTopicRead(uid: string | null | undefined, topicId: string): TopicStudyState {
    const current = readTopicStudyState(uid);
    return setTopicRead(uid, topicId, !current.readTopicIds.includes(topicId));
}

export function recordLastOpenedTopic(
    uid: string | null | undefined,
    entry: Omit<LastOpenedTopic, 'openedAt'>
): TopicStudyState {
    const cleanEntry = sanitizeLastOpened({ ...entry, openedAt: Date.now() });
    if (!cleanEntry) return readTopicStudyState(uid);
    return updateTopicStudyState(uid, (state) => {
        const prev = state.lastOpened;
        if (
            prev &&
            prev.href === cleanEntry.href &&
            prev.title === cleanEntry.title &&
            prev.openedAt &&
            Date.now() - prev.openedAt < 1500
        ) {
            return state;
        }
        return { ...state, lastOpened: cleanEntry };
    });
}

/** Aynı sekmedeki (özel olay) ve diğer sekmelerdeki (storage) değişiklikleri dinler. */
export function subscribeTopicStudyState(
    uid: string | null | undefined,
    listener: (state: TopicStudyState) => void
): () => void {
    if (typeof window === 'undefined') return () => {};
    const targetUid = uid || 'guest';
    const key = getStorageKey(uid);

    const handleCustom = (event: Event) => {
        const detail = (event as CustomEvent<{ uid?: string }>).detail;
        if (detail?.uid && detail.uid !== targetUid) return;
        listener(readTopicStudyState(uid));
    };
    const handleStorage = (event: StorageEvent) => {
        if (event.key !== key) return;
        listener(readTopicStudyState(uid));
    };

    window.addEventListener(CHANGE_EVENT, handleCustom);
    window.addEventListener('storage', handleStorage);
    return () => {
        window.removeEventListener(CHANGE_EVENT, handleCustom);
        window.removeEventListener('storage', handleStorage);
    };
}
