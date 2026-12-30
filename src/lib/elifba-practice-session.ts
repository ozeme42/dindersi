'use client';

import { deleteDoc, doc, getDoc, setDoc } from 'firebase/firestore';
import { db } from '@/lib/firebase';

/**
 * Elifba adım çalışma & oyun modalındaki anlık oturum:
 * - Seçili adım, açık sekme (egzersiz / oyun / sonuç)
 * - Egzersizde kalınan kart ve çalışılmış kartlar
 * - Oyunda üretilen sorular, mevcut soru, puan, can, seri, hatalar
 *
 * Sayfa yenilense, modal kapatılıp açılsa veya başka cihazdan girilse bile
 * öğrenci kaldığı yerden devam eder. Cihazda anında çalışması için
 * localStorage, cihazlar arası senkron için `users/{uid}/progress/elifba_practice_session`
 * dokümanı kullanılır.
 */

export type ElifbaPracticeSessionSnapshot = {
    version: 1;
    stageId: string;
    activeTab: 'exercise' | 'quiz' | 'result';
    exerciseIndex: number;
    completedItems: Record<string, boolean>;
    questions: any[];
    currentQuestionIndex: number;
    score: number;
    streak: number;
    maxStreak: number;
    lives: number;
    selectedOptionIndex: number | null;
    answerFeedback: 'correct' | 'wrong' | null;
    mistakes: number[];
    updatedAt: number;
};

const STORAGE_PREFIX = 'elifba_practice_session_v1_';
const REMOTE_DOC_ID = 'elifba_practice_session';
const MAX_SERIALIZED_LENGTH = 750_000;

function normalizeUid(uid?: string | null): string {
    return uid && uid.trim() ? uid.trim() : 'guest';
}

function getLocalKey(uid: string | null | undefined): string {
    return `${STORAGE_PREFIX}${normalizeUid(uid)}`;
}

function isPlainObject(value: unknown): value is Record<string, any> {
    return Boolean(value) && typeof value === 'object' && !Array.isArray(value);
}

function sanitizeIndex(value: unknown, fallback = 0): number {
    const num = Number(value);
    return Number.isFinite(num) && num >= 0 ? Math.floor(num) : fallback;
}

function sanitizeQuestions(value: unknown): any[] {
    if (!Array.isArray(value)) return [];
    const clean: any[] = [];
    for (const item of value) {
        if (!isPlainObject(item)) continue;
        try {
            const cloned = JSON.parse(JSON.stringify(item));
            if (cloned && typeof cloned === 'object' && typeof cloned.id === 'string') {
                clean.push(cloned);
            }
        } catch {
            // Bozuk soru kaydını atla
        }
    }
    return clean.slice(0, 30);
}

export function sanitizeElifbaPracticeSession(value: unknown): ElifbaPracticeSessionSnapshot | null {
    if (!isPlainObject(value)) return null;
    const activeTab =
        value.activeTab === 'quiz' || value.activeTab === 'result' ? value.activeTab : 'exercise';
    const completedItems: Record<string, boolean> = {};
    if (isPlainObject(value.completedItems)) {
        for (const [key, val] of Object.entries(value.completedItems)) {
            if (/^\d+$/.test(key) && val) completedItems[key] = true;
        }
    }
    const mistakes: number[] = [];
    if (Array.isArray(value.mistakes)) {
        const seen = new Set<number>();
        for (const item of value.mistakes) {
            const num = Number(item);
            if (Number.isFinite(num) && num >= 0 && !seen.has(Math.floor(num))) {
                seen.add(Math.floor(num));
                mistakes.push(Math.floor(num));
            }
        }
    }
    const selectedRaw = value.selectedOptionIndex;
    const selectedOptionIndex =
        selectedRaw === null || selectedRaw === undefined
            ? null
            : Number.isFinite(Number(selectedRaw))
            ? Math.floor(Number(selectedRaw))
            : null;
    const answerFeedback =
        value.answerFeedback === 'correct' || value.answerFeedback === 'wrong'
            ? value.answerFeedback
            : null;
    const updatedAt = Number(value.updatedAt);

    return {
        version: 1,
        stageId: typeof value.stageId === 'string' && value.stageId.trim() ? value.stageId.trim() : 'cuz1',
        activeTab,
        exerciseIndex: Math.max(1, sanitizeIndex(value.exerciseIndex, 1)),
        completedItems,
        questions: sanitizeQuestions(value.questions),
        currentQuestionIndex: sanitizeIndex(value.currentQuestionIndex, 0),
        score: sanitizeIndex(value.score, 0),
        streak: sanitizeIndex(value.streak, 0),
        maxStreak: sanitizeIndex(value.maxStreak, 0),
        lives: sanitizeIndex(value.lives, 3),
        selectedOptionIndex,
        answerFeedback,
        mistakes,
        updatedAt: Number.isFinite(updatedAt) && updatedAt > 0 ? updatedAt : Date.now(),
    };
}

export function readElifbaPracticeSession(
    uid: string | null | undefined
): ElifbaPracticeSessionSnapshot | null {
    if (typeof window === 'undefined') return null;
    try {
        const raw = window.localStorage.getItem(getLocalKey(uid));
        if (!raw) return null;
        return sanitizeElifbaPracticeSession(JSON.parse(raw));
    } catch {
        return null;
    }
}

export function writeElifbaPracticeSessionLocal(
    uid: string | null | undefined,
    snapshot: ElifbaPracticeSessionSnapshot
): void {
    if (typeof window === 'undefined') return;
    try {
        window.localStorage.setItem(getLocalKey(uid), JSON.stringify(snapshot));
    } catch {
        // Depolama dolu / kapalıysa sessizce geç
    }
}

export async function writeElifbaPracticeSessionRemote(
    uid: string | null | undefined,
    snapshot: ElifbaPracticeSessionSnapshot
): Promise<void> {
    if (!uid || uid === 'guest') return;
    try {
        const clean = JSON.parse(JSON.stringify(snapshot));
        if (JSON.stringify(clean).length > MAX_SERIALIZED_LENGTH) return;
        await setDoc(doc(db, 'users', uid, 'progress', REMOTE_DOC_ID), {
            ...clean,
            kind: 'elifba_practice_session',
        });
    } catch {
        // Çevrimdışı ya da kural engeli: yerel oturum çalışmaya devam eder
    }
}

export async function pullElifbaPracticeSession(
    uid: string | null | undefined
): Promise<ElifbaPracticeSessionSnapshot | null> {
    if (!uid || uid === 'guest') return null;
    try {
        const snap = await getDoc(doc(db, 'users', uid, 'progress', REMOTE_DOC_ID));
        if (!snap.exists()) return null;
        return sanitizeElifbaPracticeSession(snap.data());
    } catch {
        return null;
    }
}

export async function clearElifbaPracticeSession(
    uid: string | null | undefined
): Promise<void> {
    if (typeof window !== 'undefined') {
        try {
            window.localStorage.removeItem(getLocalKey(uid));
        } catch {
            // yoksay
        }
    }
    if (!uid || uid === 'guest') return;
    try {
        await deleteDoc(doc(db, 'users', uid, 'progress', REMOTE_DOC_ID));
    } catch {
        // yoksay
    }
}
