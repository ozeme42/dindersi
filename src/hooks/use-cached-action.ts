'use client';

import { useCallback, useEffect, useRef, useState } from 'react';

/**
 * Deneme (sınav) sayfaları gibi sık açılan sayfalarda Firestore okumalarını
 * azaltmak için kısa süreli istemci önbelleği sağlar.
 *
 * Güncellik stratejisi (stale-while-revalidate):
 * - Cache taze ise (TTL içinde) sayfa açılışında ek istek atılmaz.
 * - Cache eskiyse önce önbellekteki veri anında gösterilir, arka planda taze
 *   veri çekilip ekran güncellenir.
 * - Sekme yeniden görünür/odaklanır olduğunda (en az FOCUS_MIN_AGE_MS geçtiyse)
 *   arka planda yenilenir.
 * - "Yenile" butonu her zaman zorla taze veri çeker.
 * - Sınav gönderimi gibi yazma işlemlerinden sonra ilgili anahtarlar
 *   invalidateCachedAction ile silinir.
 */

const STORAGE_PREFIX = 'dersi-action-cache:v1:';
const DEFAULT_TTL_MS = 30_000;
const FOCUS_MIN_AGE_MS = 15_000;

type CacheEnvelope<T> = {
    data: T;
    savedAt: number;
};

function getStorage(): Storage | null {
    if (typeof window === 'undefined') return null;
    try {
        return window.sessionStorage;
    } catch {
        return null;
    }
}

function readEnvelope<T>(key: string): CacheEnvelope<T> | null {
    const storage = getStorage();
    if (!storage) return null;
    try {
        const raw = storage.getItem(STORAGE_PREFIX + key);
        if (!raw) return null;
        const parsed = JSON.parse(raw) as CacheEnvelope<T>;
        if (!parsed || typeof parsed.savedAt !== 'number' || parsed.data === undefined) return null;
        return parsed;
    } catch {
        return null;
    }
}

function writeEnvelope<T>(key: string, data: T): void {
    const storage = getStorage();
    if (!storage) return;
    try {
        const envelope: CacheEnvelope<T> = { data, savedAt: Date.now() };
        storage.setItem(STORAGE_PREFIX + key, JSON.stringify(envelope));
    } catch {
        // Depolama dolu / kapalıysa sessizce geç; veri yine ekranda kalır.
    }
}

/** Belirtilen anahtar (veya önek) ile başlayan önbellek kayıtlarını temizler. */
export function invalidateCachedAction(prefix: string): void {
    const storage = getStorage();
    if (!storage) return;
    try {
        const fullPrefix = STORAGE_PREFIX + prefix;
        const keysToRemove: string[] = [];
        for (let i = 0; i < storage.length; i += 1) {
            const key = storage.key(i);
            if (key && key.startsWith(fullPrefix)) keysToRemove.push(key);
        }
        keysToRemove.forEach(key => storage.removeItem(key));
    } catch {
        // yoksay
    }
}

type ActionResponse<T> = {
    success: boolean;
    data?: T;
    error?: string;
};

type UseCachedActionOptions<T> = {
    cacheKey: string | null;
    enabled?: boolean;
    ttlMs?: number;
    /** Önbellek taze olsa bile sayfa açılışında arka planda tazele (canlı veriler için). */
    revalidateOnMount?: boolean;
    fetcher: () => Promise<ActionResponse<T>>;
};

export function useCachedAction<T>({
    cacheKey,
    enabled = true,
    ttlMs = DEFAULT_TTL_MS,
    revalidateOnMount = false,
    fetcher,
}: UseCachedActionOptions<T>) {
    const [data, setData] = useState<T | null>(null);
    const [error, setError] = useState<string | null>(null);
    const [isLoading, setIsLoading] = useState<boolean>(Boolean(enabled && cacheKey));
    const [isRefreshing, setIsRefreshing] = useState(false);
    const [lastUpdatedAt, setLastUpdatedAt] = useState<number | null>(null);

    const fetcherRef = useRef(fetcher);
    fetcherRef.current = fetcher;

    const requestIdRef = useRef(0);
    const activeKeyRef = useRef<string | null>(null);
    const hasDataRef = useRef(false);
    const lastFetchAtRef = useRef(0);

    const runFetch = useCallback(async (key: string, mode: 'load' | 'background' | 'force') => {
        const requestId = ++requestIdRef.current;
        lastFetchAtRef.current = Date.now();

        setIsRefreshing(true);

        try {
            const result = await fetcherRef.current();
            if (requestId !== requestIdRef.current || activeKeyRef.current !== key) return;
            if (result.success && result.data !== undefined) {
                hasDataRef.current = true;
                writeEnvelope(key, result.data);
                setData(result.data);
                setError(null);
                setLastUpdatedAt(Date.now());
            } else if (!hasDataRef.current) {
                setError(result.error || 'Veriler yüklenemedi.');
            }
        } catch (err: any) {
            if (requestId !== requestIdRef.current || activeKeyRef.current !== key) return;
            if (!hasDataRef.current) {
                setError(err?.message || 'Veriler yüklenemedi.');
            }
        } finally {
            if (requestId === requestIdRef.current && activeKeyRef.current === key) {
                setIsLoading(false);
                setIsRefreshing(false);
            }
        }
    }, []);

    // Anahtar değişince önbellekten anında göster + gerekirse arka planda tazele
    useEffect(() => {
        requestIdRef.current += 1;
        activeKeyRef.current = null;
        hasDataRef.current = false;
        lastFetchAtRef.current = 0;
        setData(null);
        setError(null);
        setLastUpdatedAt(null);

        if (!enabled || !cacheKey) {
            setIsLoading(false);
            setIsRefreshing(false);
            return;
        }

        activeKeyRef.current = cacheKey;
        const cached = readEnvelope<T>(cacheKey);
        if (cached) {
            hasDataRef.current = true;
            setData(cached.data);
            setLastUpdatedAt(cached.savedAt);
            setIsLoading(false);
            const age = Date.now() - cached.savedAt;
            if (age >= ttlMs || revalidateOnMount) {
                void runFetch(cacheKey, 'background');
            } else {
                lastFetchAtRef.current = cached.savedAt;
                setIsRefreshing(false);
            }
        } else {
            setIsLoading(true);
            void runFetch(cacheKey, 'load');
        }
    }, [cacheKey, enabled, ttlMs, revalidateOnMount, runFetch]);

    const refresh = useCallback(async () => {
        if (!enabled || !cacheKey) return;
        await runFetch(cacheKey, 'force');
    }, [cacheKey, enabled, runFetch]);

    // Sekme tekrar görünür / pencere odaklanır olduğunda bayat veriyi arka planda tazele
    useEffect(() => {
        if (!enabled || !cacheKey) return;
        const maybeRevalidate = () => {
            if (typeof document !== 'undefined' && document.visibilityState === 'hidden') return;
            if (Date.now() - lastFetchAtRef.current < FOCUS_MIN_AGE_MS) return;
            void runFetch(cacheKey, 'background');
        };
        const onVisibility = () => {
            if (document.visibilityState === 'visible') maybeRevalidate();
        };
        window.addEventListener('focus', maybeRevalidate);
        document.addEventListener('visibilitychange', onVisibility);
        return () => {
            window.removeEventListener('focus', maybeRevalidate);
            document.removeEventListener('visibilitychange', onVisibility);
        };
    }, [cacheKey, enabled, runFetch]);

    return {
        data,
        error,
        isLoading,
        isRefreshing,
        lastUpdatedAt,
        refresh,
        setData,
        setError,
    };
}
