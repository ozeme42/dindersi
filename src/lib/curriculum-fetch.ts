/**
 * Cost-optimized versioned fetch helper for `/curriculum/...` static assets.
 *
 * Instead of `?v=${Date.now()}` + `cache: 'no-store'` (which re-downloads every file on every page load),
 * this checks a tiny ~20-byte version endpoint at most once per cooldown window (2s per tab),
 * appends `?v=<version>`, and lets the browser cache unchanged JSON/HTML locally with 0 repeated traffic.
 *
 * Version cache is invalidated immediately when this tab saves content, when another tab saves
 * (localStorage `storage` event), and when the user returns to the tab (focus/visibility).
 */

const VERSION_COOLDOWN_MS = 2_000;
const SESSION_KEY = 'dd_curriculum_ver_v1';
const BUST_KEY = 'dd_curriculum_ver_bust_v1';
export const CURRICULUM_INVALIDATED_EVENT = 'dd:curriculum-invalidated';

function notifyCurriculumInvalidated(): void {
    if (typeof window === 'undefined') return;
    try {
        window.dispatchEvent(new CustomEvent(CURRICULUM_INVALIDATED_EVENT));
    } catch {}
}

let memVersion: number | null = null;
let memFetchedAt = 0;
let inflightPromise: Promise<number> | null = null;
let crossTabListenerInstalled = false;
// After a content save in this browser, ask the server to bypass its freshness cooldown once.
let serverForceUntil = 0;

function clearMemoryVersion(): void {
    memVersion = null;
    memFetchedAt = 0;
    if (typeof window !== 'undefined') {
        try {
            window.sessionStorage.removeItem(SESSION_KEY);
        } catch {}
    }
}

function installCrossTabListener(): void {
    if (typeof window === 'undefined' || crossTabListenerInstalled) return;
    crossTabListenerInstalled = true;

    window.addEventListener('storage', (event) => {
        if (event.key === BUST_KEY) {
            clearMemoryVersion();
            notifyCurriculumInvalidated();
        }
    });

    const handleVisibility = () => {
        if (document.visibilityState === 'visible') {
            clearMemoryVersion();
        }
    };
    window.addEventListener('focus', handleVisibility);
    document.addEventListener('visibilitychange', handleVisibility);
}

export function invalidateClientCurriculumVersion(): void {
    installCrossTabListener();
    clearMemoryVersion();
    serverForceUntil = Date.now() + 15_000;
    if (typeof window !== 'undefined') {
        try {
            window.localStorage.setItem(BUST_KEY, String(Date.now()));
        } catch {}
    }
    notifyCurriculumInvalidated();
}

export async function getClientCurriculumVersion(forceCheck: boolean = false): Promise<number> {
    if (typeof window === 'undefined') {
        return Date.now();
    }
    installCrossTabListener();

    const now = Date.now();
    if (!forceCheck && memVersion && now - memFetchedAt < VERSION_COOLDOWN_MS) {
        return memVersion;
    }

    if (!forceCheck) {
        try {
            const raw = window.sessionStorage.getItem(SESSION_KEY);
            if (raw) {
                const parsed = JSON.parse(raw);
                if (typeof parsed?.v === 'number' && typeof parsed?.ts === 'number' && now - parsed.ts >= 0 && now - parsed.ts < VERSION_COOLDOWN_MS) {
                    memVersion = parsed.v;
                    memFetchedAt = parsed.ts;
                    return parsed.v;
                }
            }
        } catch {}
    }

    if (inflightPromise) {
        return inflightPromise;
    }

    inflightPromise = (async () => {
        try {
            const forceServer = serverForceUntil > Date.now();
            const url = forceServer ? '/api/curriculum-version?force=1' : '/api/curriculum-version';
            const res = await fetch(url, { cache: 'no-store' });
            if (res.ok) {
                const data = await res.json();
                const ver = typeof data?.version === 'number' ? data.version : now;
                memVersion = ver;
                memFetchedAt = Date.now();
                if (forceServer) serverForceUntil = 0;
                try {
                    window.sessionStorage.setItem(SESSION_KEY, JSON.stringify({ v: ver, ts: memFetchedAt }));
                } catch {}
                return ver;
            }
        } catch {}
        return memVersion || 1;
    })().finally(() => {
        inflightPromise = null;
    });

    return inflightPromise;
}

export async function fetchCurriculumFresh(path: string, init?: RequestInit, forceCheck: boolean = false): Promise<Response> {
    const normalized = path.startsWith('/') ? path : `/${path}`;
    const version = await getClientCurriculumVersion(forceCheck);
    const separator = normalized.includes('?') ? '&' : '?';
    return fetch(`${normalized}${separator}v=${version}`, {
        cache: forceCheck ? 'no-store' : 'default',
        ...init,
    });
}
