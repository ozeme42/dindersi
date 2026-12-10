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
  'hedefi-vur': {
    gameType: 'Hedefi Vur',
    missionGameType: 'hedefi-vur',
    maxScore: 200,
    matchGameTypes: ['Hedefi Vur', 'hedefi-vur'],
  },
  'ilim-hazinesi': {
    gameType: 'İlim Hazinesi',
    missionGameType: 'ilim-hazinesi',
    maxScore: 300,
    matchGameTypes: ['İlim Hazinesi', 'ilim-hazinesi', 'ilim'],
  },
  eslestirme: {
    gameType: 'Eşleştirme',
    missionGameType: 'eslestirme',
    maxScore: 300,
    matchGameTypes: ['Eşleştirme', 'eslestirme', 'Kavram Eşleştirme'],
  },
  'bil-bakalim': {
    gameType: 'Bil Bakalım',
    missionGameType: 'bil-bakalim',
    maxScore: 250,
    matchGameTypes: ['Bil Bakalım', 'bil-bakalim'],
  },
  'dogru-yanlis-zinciri': {
    gameType: 'Doğru/Yanlış Zinciri',
    missionGameType: 'dogru-yanlis-zinciri',
    maxScore: 300,
    matchGameTypes: ['Doğru/Yanlış Zinciri', 'dogru-yanlis-zinciri'],
  },
  'milyoner-yarismasi': {
    gameType: 'milyoner-yarismasi',
    missionGameType: 'milyoner-yarismasi',
    maxScore: 1000,
    matchGameTypes: ['milyoner-yarismasi', 'Milyoner Yarışması', 'Milyoner'],
  },
  'acik-uclu-cevapla': {
    gameType: 'Açık Uçlu Cevaplama',
    missionGameType: 'acik-uclu-cevapla',
    maxScore: 250,
    matchGameTypes: ['Açık Uçlu Cevaplama', 'acik-uclu-cevapla'],
  },
  'dogru-yol-kosucusu': {
    gameType: 'Doğru Kapı',
    missionGameType: 'dogru-yol-kosucusu',
    maxScore: 300,
    matchGameTypes: ['Doğru Kapı', 'Doğru Yol Koşucusu', 'dogru-yol-kosucusu', 'dogru-kapi'],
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
  'fetih-oyunu': {
    gameType: 'Fetih Oyunu',
    missionGameType: 'fetih-oyunu',
    maxScore: 300,
    matchGameTypes: ['Fetih Oyunu', 'fetih-oyunu', 'fetih'],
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
