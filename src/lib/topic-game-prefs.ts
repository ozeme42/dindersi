/**
 * Local preferences for topic games: favorites and recently played games.
 * Stored in localStorage so the topic page can offer quick launch shortcuts
 * without any server or Firestore reads.
 */

const FAVORITES_KEY = 'dindersi_topic_game_favorites_v1';
const RECENT_KEY = 'dindersi_topic_game_recent_v1';
const MAX_RECENT = 6;

function isValidGameHref(value: unknown): value is string {
    return (
        typeof value === 'string' &&
        value.startsWith('/oyunlar/') &&
        value.length > '/oyunlar/'.length &&
        !value.includes('..') &&
        !value.includes('//')
    );
}

function readHrefList(key: string, limit?: number): string[] {
    if (typeof window === 'undefined') return [];
    try {
        const raw = window.localStorage.getItem(key);
        if (!raw) return [];
        const parsed: unknown = JSON.parse(raw);
        if (!Array.isArray(parsed)) return [];
        const seen = new Set<string>();
        const result: string[] = [];
        for (const item of parsed) {
            if (!isValidGameHref(item) || seen.has(item)) continue;
            seen.add(item);
            result.push(item);
            if (limit && result.length >= limit) break;
        }
        return result;
    } catch {
        return [];
    }
}

function writeHrefList(key: string, list: string[]): void {
    if (typeof window === 'undefined') return;
    try {
        window.localStorage.setItem(key, JSON.stringify(list));
    } catch {
        // Depolama kapalıysa sessizce geç.
    }
}

export function readFavoriteGames(): string[] {
    return readHrefList(FAVORITES_KEY);
}

export function readRecentGames(): string[] {
    return readHrefList(RECENT_KEY, MAX_RECENT);
}

export function toggleFavoriteGame(href: string): string[] {
    if (!isValidGameHref(href)) return readFavoriteGames();
    const current = readFavoriteGames();
    const next = current.includes(href)
        ? current.filter((item) => item !== href)
        : [...current, href];
    writeHrefList(FAVORITES_KEY, next);
    return next;
}

export function recordRecentGame(href: string): string[] {
    if (!isValidGameHref(href)) return readRecentGames();
    const current = readRecentGames().filter((item) => item !== href);
    const next = [href, ...current].slice(0, MAX_RECENT);
    writeHrefList(RECENT_KEY, next);
    return next;
}

export function isTopicGamePrefKey(key: string | null): boolean {
    return key === null || key === FAVORITES_KEY || key === RECENT_KEY;
}
