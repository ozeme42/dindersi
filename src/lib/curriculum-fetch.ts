/**
 * Cost-optimized versioned fetch helper for `/curriculum/...` static assets.
 *
 * Instead of `?v=${Date.now()}` + `cache: 'no-store'` (which re-downloads every file on every page load),
 * this checks a tiny ~20-byte version endpoint at most once per cooldown window (30s per tab),
 * appends `?v=<version>`, and lets the browser cache unchanged JSON/HTML locally with 0 repeated traffic.
 */

const VERSION_COOLDOWN_MS = 5_000;
const SESSION_KEY = 'dd_curriculum_ver_v1';

let memVersion: number | null = null;
let memFetchedAt = 0;
let inflightPromise: Promise<number> | null = null;

export function invalidateClientCurriculumVersion(): void {
    memVersion = null;
    memFetchedAt = 0;
    if (typeof window !== 'undefined') {
        try {
            window.sessionStorage.removeItem(SESSION_KEY);
        } catch {}
    }
}

export async function getClientCurriculumVersion(forceCheck: boolean = false): Promise<number> {
    if (typeof window === 'undefined') {
        return Date.now();
    }

    const now = Date.now();
    if (!forceCheck && memVersion && now - memFetchedAt < VERSION_COOLDOWN_MS) {
        return memVersion;
    }

    if (!forceCheck) {
        try {
            const raw = window.sessionStorage.getItem(SESSION_KEY);
            if (raw) {
                const parsed = JSON.parse(raw);
                if (typeof parsed?.v === 'number' && typeof parsed?.ts === 'number' && now - parsed.ts < VERSION_COOLDOWN_MS) {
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
            const res = await fetch('/api/curriculum-version', { cache: 'no-store' });
            if (res.ok) {
                const data = await res.json();
                const ver = typeof data?.version === 'number' ? data.version : now;
                memVersion = ver;
                memFetchedAt = Date.now();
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
