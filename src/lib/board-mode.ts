export const BOARD_MODE_STORAGE_KEY = 'teacher_board_mode_v1';

/** Akıllı tahta modu tercihini localStorage'dan okur. */
export function isBoardModeEnabled(): boolean {
    if (typeof window === 'undefined') return false;
    try {
        return window.localStorage.getItem(BOARD_MODE_STORAGE_KEY) === '1';
    } catch {
        return false;
    }
}

/** Akıllı tahta modunu html üzerine uygular (font ölçeği + performans kuralları). */
export function applyBoardMode(enabled: boolean): void {
    if (typeof document === 'undefined') return;
    document.documentElement.classList.toggle('board-mode', enabled);
}

/** Tercihi kaydeder ve anında uygular. */
export function setBoardMode(enabled: boolean): void {
    try {
        window.localStorage.setItem(BOARD_MODE_STORAGE_KEY, enabled ? '1' : '0');
    } catch {
        // localStorage kapalıysa sadece anlık uygula
    }
    applyBoardMode(enabled);
}
