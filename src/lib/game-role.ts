export type GameRoleMode = 'student' | 'guest' | 'teacher';

export interface GameRoleUserLike {
  role?: string | null;
}

export function getGameRoleMode(user: GameRoleUserLike | null | undefined): GameRoleMode {
  if (!user || user.role === 'guest') return 'guest';
  if (user.role === 'student') return 'student';
  return 'teacher';
}

export function isStudentGameUser(user: GameRoleUserLike | null | undefined): boolean {
  return getGameRoleMode(user) === 'student';
}

export function isTeacherGameUser(user: GameRoleUserLike | null | undefined): boolean {
  return getGameRoleMode(user) === 'teacher';
}
