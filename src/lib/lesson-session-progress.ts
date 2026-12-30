'use client';

import { deleteDoc, doc, getDoc, setDoc } from 'firebase/firestore';
import { db } from '@/lib/firebase';

/**
 * Öğrencinin ders akışındaki anlık çalışma oturumu:
 * - Bulunduğu adım
 * - Verdiği cevaplar / kazandığı puan
 * - Okuma (cümle açma), kart çevirme ve keşfetme durumu
 * - Oyun/etkinlik adımlarının kendi iç durumları (seçilen kelimeler, eşleşmeler vb.)
 *
 * Sayfa yenilense, başka sayfaya gidilse veya farklı cihazdan girilse bile
 * öğrenci kaldığı yerden devam eder. Cihazda anında çalışması için localStorage,
 * cihazlar arası senkron için `users/{uid}/progress/lesson_session_{topicId}`
 * dokümanı kullanılır. (Firestore kuralları kullanıcının kendi progress
 * dokümanına okuma/yazma izni verir.)
 */

export type LessonSessionSnapshot = {
    version: 1;
    currentStepIndex: number;
    answers: Record<string, any>;
    score: number;
    revealedSentencesCount: number;
    flippedCards: number[];
    flippedAnagramCards: number[];
    exploredCards: number[];
    playerStates: Record<string, any>;
    isFinished?: boolean;
    updatedAt: number;
};

const STORAGE_PREFIX = 'lesson_session_v1_';
const LEGACY_STORAGE_PREFIX = 'lesson_progress_';
const REMOTE_DOC_PREFIX = 'lesson_session_';
const MAX_SERIALIZED_LENGTH = 750_000;

function normalizeUid(uid?: string | null): string {
    return uid && uid.trim() ? uid.trim() : 'guest';
}

function getLocalKey(uid: string | null | undefined, topicId: string): string {
    return `${STORAGE_PREFIX}${normalizeUid(uid)}_${topicId}`;
}

export function getLegacyLessonProgressKey(uid: string | null | undefined, topicId: string): string {
    return `${LEGACY_STORAGE_PREFIX}${uid || 'guest'}_${topicId}`;
}

function getRemoteDocId(topicId: string): string {
    return `${REMOTE_DOC_PREFIX}${String(topicId || '').replace(/[^A-Za-z0-9_-]/g, '_')}`;
}

function isPlainObject(value: unknown): value is Record<string, any> {
    return Boolean(value) && typeof value === 'object' && !Array.isArray(value);
}

function sanitizeNumberArray(value: unknown): number[] {
    if (!Array.isArray(value)) return [];
    const seen = new Set<number>();
    for (const item of value) {
        const num = typeof item === 'number' ? item : Number(item);
        if (Number.isInteger(num) && num >= 0) seen.add(num);
    }
    return Array.from(seen);
}

function sanitizeNumberRecord(value: unknown): Record<string, any> {
    if (!isPlainObject(value)) return {};
    const result: Record<string, any> = {};
    for (const [key, item] of Object.entries(value)) {
        if (!/^\d+$/.test(key)) continue;
        if (item && typeof item === 'object') {
            result[key] = item;
        }
    }
    return result;
}

export function sanitizeLessonSession(value: unknown, fallbackUpdatedAt?: number): LessonSessionSnapshot | null {
    if (!isPlainObject(value)) return null;
    const index = Number(value.currentStepIndex);
    const score = Number(value.score);
    const revealed = Number(value.revealedSentencesCount);
    const updatedAt = Number(value.updatedAt);

    return {
        version: 1,
        currentStepIndex: Number.isFinite(index) && index >= 0 ? Math.floor(index) : 0,
        answers: sanitizeNumberRecord(value.answers),
        score: Number.isFinite(score) && score >= 0 ? score : 0,
        revealedSentencesCount: Number.isFinite(revealed) && revealed >= 1 ? Math.floor(revealed) : 1,
        flippedCards: sanitizeNumberArray(value.flippedCards),
        flippedAnagramCards: sanitizeNumberArray(value.flippedAnagramCards),
        exploredCards: sanitizeNumberArray(value.exploredCards),
        playerStates: sanitizeNumberRecord(value.playerStates),
        isFinished: Boolean(value.isFinished),
        updatedAt: Number.isFinite(updatedAt) && updatedAt > 0
            ? updatedAt
            : (fallbackUpdatedAt || Date.now()),
    };
}

export function readLessonSession(uid: string | null | undefined, topicId: string): LessonSessionSnapshot | null {
    if (typeof window === 'undefined' || !topicId) return null;
    try {
        const raw = window.localStorage.getItem(getLocalKey(uid, topicId));
        if (!raw) return null;
        return sanitizeLessonSession(JSON.parse(raw));
    } catch {
        return null;
    }
}

export function writeLessonSessionLocal(
    uid: string | null | undefined,
    topicId: string,
    snapshot: LessonSessionSnapshot
): void {
    if (typeof window === 'undefined' || !topicId) return;
    try {
        window.localStorage.setItem(getLocalKey(uid, topicId), JSON.stringify(snapshot));
        window.localStorage.removeItem(getLegacyLessonProgressKey(uid, topicId));
    } catch {
        // Depolama dolu / kapalıysa sessizce geç
    }
}

export async function writeLessonSessionRemote(
    uid: string | null | undefined,
    topicId: string,
    snapshot: LessonSessionSnapshot
): Promise<void> {
    if (!uid || uid === 'guest' || !topicId) return;
    try {
        const clean = JSON.parse(JSON.stringify(snapshot));
        if (JSON.stringify(clean).length > MAX_SERIALIZED_LENGTH) return;
        const ref = doc(db, 'users', uid, 'progress', getRemoteDocId(topicId));
        await setDoc(ref, {
            ...clean,
            kind: 'lesson_session',
            topicId,
        });
    } catch {
        // Çevrimdışı ya da kural engeli: yerel oturum çalışmaya devam eder
    }
}

export async function pullLessonSession(
    uid: string | null | undefined,
    topicId: string
): Promise<LessonSessionSnapshot | null> {
    if (!uid || uid === 'guest' || !topicId) return null;
    try {
        const ref = doc(db, 'users', uid, 'progress', getRemoteDocId(topicId));
        const snap = await getDoc(ref);
        if (!snap.exists()) return null;
        return sanitizeLessonSession(snap.data());
    } catch {
        return null;
    }
}

export async function clearLessonSession(
    uid: string | null | undefined,
    topicId: string
): Promise<void> {
    if (!topicId) return;
    if (typeof window !== 'undefined') {
        try {
            window.localStorage.removeItem(getLocalKey(uid, topicId));
            window.localStorage.removeItem(getLegacyLessonProgressKey(uid, topicId));
        } catch {
            // yoksay
        }
    }
    if (!uid || uid === 'guest') return;
    try {
        await deleteDoc(doc(db, 'users', uid, 'progress', getRemoteDocId(topicId)));
    } catch {
        // yoksay
    }
}

export function clearLessonSessionLocal(uid: string | null | undefined, topicId: string): void {
    if (!topicId || typeof window === 'undefined') return;
    try {
        window.localStorage.removeItem(getLocalKey(uid, topicId));
        window.localStorage.removeItem(getLegacyLessonProgressKey(uid, topicId));
    } catch {
        // yoksay
    }
}

export function readLegacyLessonStep(uid: string | null | undefined, topicId: string): number | null {
    if (typeof window === 'undefined' || !topicId) return null;
    try {
        const raw = window.localStorage.getItem(getLegacyLessonProgressKey(uid, topicId));
        if (!raw) return null;
        const index = parseInt(raw, 10);
        return Number.isFinite(index) && index >= 0 ? index : null;
    } catch {
        return null;
    }
}
