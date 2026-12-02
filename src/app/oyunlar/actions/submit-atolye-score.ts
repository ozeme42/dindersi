'use server';

import {
  submitStandardGameScore,
  type GameMissionOptions,
  type SubmitGameScoreResult,
} from '@/lib/game-score-server';

const ATOLYE_GAME_CONFIG: Record<
  string,
  { gameType: string; missionGameType: string; maxScore: number; matchGameTypes?: string[] }
> = {
  'cumle-olusturma': {
    gameType: 'Cümle Oluşturma',
    missionGameType: 'cumle-olusturma',
    maxScore: 250,
    matchGameTypes: ['Cümle Oluşturma', 'cumle-olusturma', 'Cümle Ustası'],
  },
  eslestirme: {
    gameType: 'Eşleştirme',
    missionGameType: 'eslestirme',
    maxScore: 300,
    matchGameTypes: ['Eşleştirme', 'eslestirme', 'Kavram Eşleştirme'],
  },
  'kavram-avi': {
    gameType: 'Kavram Avı',
    missionGameType: 'kavram-avi',
    maxScore: 300,
    matchGameTypes: ['Kavram Avı', 'kavram-avi'],
  },
  'adam-asmaca': {
    gameType: 'Adam Asmaca',
    missionGameType: 'adam-asmaca',
    maxScore: 300,
    matchGameTypes: ['Adam Asmaca', 'adam-asmaca'],
  },
  'hafiza-kartlari': {
    gameType: 'Hafıza Kartları',
    missionGameType: 'hafiza-kartlari',
    maxScore: 300,
    matchGameTypes: ['Hafıza Kartları', 'hafiza-kartlari'],
  },
  'kutu-ac': {
    gameType: 'Kutu Aç',
    missionGameType: 'kutu-ac',
    maxScore: 300,
    matchGameTypes: ['Kutu Aç', 'kutu-ac'],
  },
  labirent: {
    gameType: 'Labirent',
    missionGameType: 'labirent',
    maxScore: 300,
    matchGameTypes: ['Labirent', 'labirent'],
  },
  'yazi-tura': {
    gameType: 'Yazı Tura',
    missionGameType: 'yazi-tura',
    maxScore: 300,
    matchGameTypes: ['Yazı Tura', 'yazi-tura', 'Gol Kralı'],
  },
};

export async function submitAtolyeGameScoreAction(
  userId: string | null,
  score: number,
  context: string,
  gamePath: string,
  mission?: GameMissionOptions
): Promise<SubmitGameScoreResult> {
  const normalizedPath = gamePath.trim().toLowerCase();
  const cfg = ATOLYE_GAME_CONFIG[normalizedPath] || {
    gameType: gamePath,
    missionGameType: normalizedPath,
    maxScore: 300,
  };

  return submitStandardGameScore({
    userId,
    score,
    context,
    gameType: cfg.gameType,
    matchGameTypes: cfg.matchGameTypes,
    missionGameType: cfg.missionGameType,
    maxScore: cfg.maxScore,
    maxAttempts: 10,
    ...mission,
  });
}
