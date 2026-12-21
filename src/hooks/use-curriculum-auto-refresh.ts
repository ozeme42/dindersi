'use client';

import { useEffect, useRef } from 'react';
import { CURRICULUM_INVALIDATED_EVENT, getClientCurriculumVersion } from '@/lib/curriculum-fetch';

type AutoRefreshOptions = {
    /** When false, the watcher is paused (e.g. while a dialog is open or edits are unsaved). */
    enabled?: boolean;
    /** Debounce before re-checking/refreshing, in ms. */
    debounceMs?: number;
};

/**
 * Refreshes the current view when curriculum data changes:
 * - immediately when this tab saves content (`invalidateClientCurriculumVersion`)
 * - when another tab saves (localStorage `storage` event)
 * - when the user returns to the tab and the server version is newer
 *
 * Only calls `onRefresh` when the version actually changed, and never while the tab is hidden.
 * While paused (`enabled: false`), changes are remembered and applied as soon as it re-enables.
 */
export function useCurriculumAutoRefresh(
    onRefresh: () => void | Promise<void>,
    options: AutoRefreshOptions = {}
): void {
    const callbackRef = useRef(onRefresh);
    callbackRef.current = onRefresh;

    // Kept across enable/disable cycles so changes made while paused are not lost.
    const lastVersionRef = useRef<number | null>(null);

    const enabled = options.enabled !== false;
    const debounceMs = options.debounceMs ?? 350;

    useEffect(() => {
        if (!enabled || typeof window === 'undefined') return;

        let disposed = false;
        let timer: number | null = null;
        let running = false;
        let rerunRequested = false;

        const clearTimer = () => {
            if (timer !== null) {
                window.clearTimeout(timer);
                timer = null;
            }
        };

        const checkAndRefresh = async (forceRefresh: boolean) => {
            if (disposed || document.visibilityState === 'hidden') return;
            if (running) {
                rerunRequested = true;
                return;
            }
            running = true;
            try {
                const version = await getClientCurriculumVersion(forceRefresh);
                if (disposed) return;
                const previous = lastVersionRef.current;
                lastVersionRef.current = version;
                if (previous !== null && previous !== version) {
                    await callbackRef.current();
                }
            } catch {
                // Silently ignore refresh errors; next focus/save will retry.
            } finally {
                running = false;
                if (rerunRequested && !disposed) {
                    rerunRequested = false;
                    scheduleCheck(true);
                }
            }
        };

        const scheduleCheck = (forceRefresh: boolean) => {
            if (disposed || document.visibilityState === 'hidden') return;
            clearTimer();
            timer = window.setTimeout(() => {
                timer = null;
                void checkAndRefresh(forceRefresh);
            }, debounceMs);
        };

        const handleInvalidated = () => {
            lastVersionRef.current = -1;
            scheduleCheck(true);
        };

        const handleFocus = () => scheduleCheck(true);

        // On mount (and when re-enabled after a pause), compare against the last seen version.
        void getClientCurriculumVersion(false)
            .then(version => {
                if (disposed) return;
                const previous = lastVersionRef.current;
                if (previous === null) {
                    lastVersionRef.current = version;
                } else if (previous !== version) {
                    lastVersionRef.current = version;
                    void callbackRef.current();
                }
            })
            .catch(() => {});

        window.addEventListener(CURRICULUM_INVALIDATED_EVENT, handleInvalidated);
        window.addEventListener('focus', handleFocus);
        document.addEventListener('visibilitychange', handleFocus);

        return () => {
            disposed = true;
            clearTimer();
            window.removeEventListener(CURRICULUM_INVALIDATED_EVENT, handleInvalidated);
            window.removeEventListener('focus', handleFocus);
            document.removeEventListener('visibilitychange', handleFocus);
        };
    }, [enabled, debounceMs]);
}
