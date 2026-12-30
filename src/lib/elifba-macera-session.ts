'use client';

import { useEffect, useRef, useState } from 'react';
import { deleteDoc, doc, getDoc, setDoc } from 'firebase/firestore';
import { db } from '@/lib/firebase';

/**
 * Elifba Macera ekranı ve içindeki etkinliklerin (Keşfet, Pekiştirme, Sınav,
 * Sayfada Bul) anlık oturum kaydı. Her etkinlik kendi anahtarıyla
 * (ör. `wordpage_5`, `learn_5_1`, `exam_5`) ayrı bir yerel kayıt ve
 * `users/{uid}/progress/elifba_macera_<anahtar>` dokümanı kullanır.
 */

export type StoredActivitySession<T = any> = {
    data: T;
    updatedAt: number;
};

const STORAGE_PREFIX = 'elifba_macera_session_v1_';
const REMOTE_PREFIX = 'elifba_macera_';
const MAX_SERIALIZED_LENGTH = 750_000;

function normalizeUid(uid?: string | null): string {
    return uid && uid.trim() ? uid.trim() : 'guest';
}

function sanitizeKey(key: string): string {
    return String(key || 'state').replace(/[^A-Za-z0-9_-]/g, '_');
}

function getLocalKey(uid: string | null | undefined, key: string): string {
    return `${STORAGE_PREFIX}${normalizeUid(uid)}_${sanitizeKey(key)}`;
}

function getRemoteDocId(key: string): string {
    return `${REMOTE_PREFIX}${sanitizeKey(key)}`;
}

function isPlainObject(value: unknown): value is Record<string, any> {
    return Boolean(value) && typeof value === 'object' && !Array.isArray(value);
}

export function readActivitySessionLocal<T>(
    uid: string | null | undefined,
    key: string,
    validate?: (data: unknown) => T | null
): StoredActivitySession<T> | null {
    if (typeof window === 'undefined' || !key) return null;
    try {
        const raw = window.localStorage.getItem(getLocalKey(uid, key));
        if (!raw) return null;
        const parsed = JSON.parse(raw);
        if (!isPlainObject(parsed) || parsed.version !== 1) return null;
        const data = validate ? validate(parsed.data) : (parsed.data as T);
        if (data === null || data === undefined) return null;
        const updatedAt = Number(parsed.updatedAt);
        return {
            data,
            updatedAt: Number.isFinite(updatedAt) && updatedAt > 0 ? updatedAt : 0,
        };
    } catch {
        return null;
    }
}

export function writeActivitySessionLocal<T>(
    uid: string | null | undefined,
    key: string,
    data: T,
    updatedAt: number
): void {
    if (typeof window === 'undefined' || !key) return;
    try {
        window.localStorage.setItem(
            getLocalKey(uid, key),
            JSON.stringify({ version: 1, data, updatedAt })
        );
    } catch {
        // Depolama dolu / kapalıysa sessizce geç
    }
}

export async function writeActivitySessionRemote<T>(
    uid: string | null | undefined,
    key: string,
    data: T,
    updatedAt: number
): Promise<void> {
    if (!uid || !key) return;
    try {
        const clean = JSON.parse(JSON.stringify({ version: 1, data, updatedAt }));
        if (JSON.stringify(clean).length > MAX_SERIALIZED_LENGTH) return;
        await setDoc(doc(db, 'users', uid, 'progress', getRemoteDocId(key)), {
            ...clean,
            kind: 'elifba_macera_session',
            sessionKey: key,
        });
    } catch {
        // Çevrimdışı ya da kural engeli: yerel oturum çalışmaya devam eder
    }
}

export async function pullActivitySession<T>(
    uid: string | null | undefined,
    key: string,
    validate?: (data: unknown) => T | null
): Promise<StoredActivitySession<T> | null> {
    if (!uid || !key) return null;
    try {
        const snap = await getDoc(doc(db, 'users', uid, 'progress', getRemoteDocId(key)));
        if (!snap.exists()) return null;
        const parsed = snap.data();
        if (!isPlainObject(parsed)) return null;
        const data = validate ? validate(parsed.data) : (parsed.data as T);
        if (data === null || data === undefined) return null;
        const updatedAt = Number(parsed.updatedAt);
        return {
            data,
            updatedAt: Number.isFinite(updatedAt) && updatedAt > 0 ? updatedAt : 0,
        };
    } catch {
        return null;
    }
}

export async function clearActivitySession(
    uid: string | null | undefined,
    key: string
): Promise<void> {
    if (typeof window !== 'undefined' && key) {
        try {
            window.localStorage.removeItem(getLocalKey(uid, key));
        } catch {
            // yoksay
        }
    }
    if (!uid || !key) return;
    try {
        await deleteDoc(doc(db, 'users', uid, 'progress', getRemoteDocId(key)));
    } catch {
        // yoksay
    }
}

// ── Gecikmeli bulut kaydı (aynı anahtar için son değer yazılır) ──────────────
const pendingRemoteSaves = new Map<
    string,
    { uid: string; key: string; data: any; updatedAt: number; timer: ReturnType<typeof setTimeout> }
>();

function flushEntry(entryKey: string): void {
    const entry = pendingRemoteSaves.get(entryKey);
    if (!entry) return;
    pendingRemoteSaves.delete(entryKey);
    clearTimeout(entry.timer);
    void writeActivitySessionRemote(entry.uid, entry.key, entry.data, entry.updatedAt);
}

export function scheduleActivitySessionRemoteSave<T>(
    uid: string | null | undefined,
    key: string,
    data: T,
    updatedAt: number
): void {
    if (!uid || !key) return;
    const entryKey = `${uid}_${sanitizeKey(key)}`;
    const existing = pendingRemoteSaves.get(entryKey);
    if (existing) clearTimeout(existing.timer);
    const timer = setTimeout(() => flushEntry(entryKey), 450);
    pendingRemoteSaves.set(entryKey, {
        uid,
        key,
        data,
        updatedAt,
        timer,
    });
}

export function flushActivitySessionRemoteSave(
    uid: string | null | undefined,
    key: string
): void {
    if (!uid || !key) return;
    flushEntry(`${uid}_${sanitizeKey(key)}`);
}

export function flushAllActivitySessionRemoteSaves(): void {
    for (const entryKey of Array.from(pendingRemoteSaves.keys())) {
        flushEntry(entryKey);
    }
}

if (typeof window !== 'undefined') {
    window.addEventListener('pagehide', flushAllActivitySessionRemoteSaves);
    document.addEventListener('visibilitychange', () => {
        if (document.visibilityState === 'hidden') flushAllActivitySessionRemoteSaves();
    });
}

/**
 * Bir etkinlik bileşeninin anlık durumunu yerel + bulut oturumuna bağlar.
 * Bileşen; ilk yerel kaydı `readActivitySessionLocal` ile senkron okuyup
 * başlangıç state'lerini kurabilir, ardından bu hook ile uzak kaydı çeker ve
 * her değişikliği kalıcı yazar.
 */
export function useActivitySessionPersistence<T>({
    uid,
    sessionKey,
    validate,
    snapshot,
    applyRemote,
    enabled = true,
}: {
    uid: string | null | undefined;
    sessionKey: string;
    validate: (data: unknown) => T | null;
    snapshot: T;
    applyRemote: (data: T) => void;
    enabled?: boolean;
}): void {
    const validateRef = useRef(validate);
    validateRef.current = validate;
    const applyRemoteRef = useRef(applyRemote);
    applyRemoteRef.current = applyRemote;
    const snapshotRef = useRef(snapshot);
    snapshotRef.current = snapshot;

    const initialRef = useRef<StoredActivitySession<T> | null | undefined>(undefined);
    if (initialRef.current === undefined) {
        initialRef.current = readActivitySessionLocal(uid, sessionKey, validateRef.current);
    }
    const initialSnapshotSignatureRef = useRef<string | null>(null);
    if (initialSnapshotSignatureRef.current === null) {
        initialSnapshotSignatureRef.current = JSON.stringify(snapshot);
    }
    const updatedAtRef = useRef<number>(initialRef.current?.updatedAt || 0);
    const lastSavedRef = useRef<string | null>(
        initialRef.current ? JSON.stringify(initialRef.current.data) : null
    );
    const mountedRef = useRef(false);
    const [ready, setReady] = useState(false);

    useEffect(() => {
        mountedRef.current = true;
        let cancelled = false;
        if (!uid) {
            setReady(true);
            return () => {
                cancelled = true;
                mountedRef.current = false;
            };
        }
        pullActivitySession(uid, sessionKey, validateRef.current)
            .then((remote) => {
                if (cancelled || !remote) return;
                if (remote.updatedAt <= updatedAtRef.current) return;
                // Kullanıcı bulut kaydı gelmeden etkileştiyse ekrandaki yeni durumu koru
                if (JSON.stringify(snapshotRef.current) !== initialSnapshotSignatureRef.current) return;
                // Uzak kayıt daha yeni: ekrandaki durumu güncelle, tekrar yazma
                applyRemoteRef.current(remote.data);
                updatedAtRef.current = remote.updatedAt;
                lastSavedRef.current = JSON.stringify(remote.data);
            })
            .catch(() => {
                // Çevrimdışıysa yerel oturumla devam edilir
            })
            .finally(() => {
                if (!cancelled) setReady(true);
            });
        return () => {
            cancelled = true;
            mountedRef.current = false;
            flushActivitySessionRemoteSave(uid, sessionKey);
        };
        // eslint-disable-next-line react-hooks/exhaustive-deps
    }, [uid, sessionKey]);

    useEffect(() => {
        if (!ready || !enabled || !mountedRef.current) return;
        const data = snapshotRef.current;
        const signature = JSON.stringify(data);
        if (signature === lastSavedRef.current) return;
        lastSavedRef.current = signature;
        let updatedAt = Date.now();
        if (updatedAt <= updatedAtRef.current) updatedAt = updatedAtRef.current + 1;
        updatedAtRef.current = updatedAt;
        writeActivitySessionLocal(uid, sessionKey, data, updatedAt);
        scheduleActivitySessionRemoteSave(uid, sessionKey, data, updatedAt);
    });
}
