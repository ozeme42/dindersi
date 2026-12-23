import type { GameRoleUserLike } from './game-role';

/**
 * Oyuncu rolüne göre görünürlüğü kısıtlanan oyunlar.
 * Buradaki oyunlar yalnızca öğretmen ve süper yöneticilere gösterilir.
 */
export const TEACHER_ONLY_GAME_HREFS = new Set<string>([
    '/oyunlar/anagram-duvari',
    '/oyunlar/fetih-oyunu',
    '/oyunlar/tirmanma-yarisi',
    '/oyunlar/tornado',
]);

export function isTeacherOrSuperadmin(user: GameRoleUserLike | null | undefined): boolean {
    return user?.role === 'teacher' || user?.role === 'superadmin';
}

export function isGameVisibleForUser(
    href: string,
    user: GameRoleUserLike | null | undefined
): boolean {
    if (!TEACHER_ONLY_GAME_HREFS.has(href)) return true;
    return isTeacherOrSuperadmin(user);
}
