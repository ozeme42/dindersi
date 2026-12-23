import type { ReadonlyURLSearchParams } from 'next/navigation';

export interface MissionStepConfig {
  type: string;
  label: string;
  phase: string;
  desc: string;
  thresholdRule: string;
  rewardHint: string;
}

/**
 * Pedagojik Görev Yolculuğu Sıralaması (9 Aşama):
 * 1. Keşif (Görsel Tanıma) -> Kelime Avı
 * 2. Kavrama (Anlam Bağlama) -> Bil Bakalım
 * 3. Pekiştirme (Eşleştirme) -> Kavram Eşleştirme
 * 4. Hatırlama (Harf Üretme) -> İlim Hazinesi
 * 5. Kurgu (Sözdizimi) -> Cümle Ustası
 * 6. Karar (Parkur Seçimi) -> Doğru Kapı
 * 7. Refleks (Hızlı D/Y) -> Seri D/Y
 * 8. Üretim (Tanımdan Yazma) -> Açık Uçlu Cevaplama
 * 9. Büyük Final (Ölçme) -> Milyoner
 */
export const MISSION_STEPS: MissionStepConfig[] = [
  {
    type: 'kelime-avi',
    label: 'Kelime Avı',
    phase: '1. Keşif',
    desc: 'Tablodaki gizli kavramları bul.',
    thresholdRule: 'Tüm gizli kelimeleri bul',
    rewardHint: 'Görsel Tarama',
  },
  {
    type: 'bil-bakalim',
    label: 'Bil Bakalım',
    phase: '2. Kavrama',
    desc: 'Tanıma uyan kavram kartını seç.',
    thresholdRule: 'Tüm kavram kartlarını eşleştir',
    rewardHint: 'Anlam Eşleştirme',
  },
  {
    type: 'eslestirme',
    label: 'Kavram Eşleştirme',
    phase: '3. Pekiştirme',
    desc: 'Kavramları tanımlarıyla eşleştir.',
    thresholdRule: 'Tüm eşleştirme turlarını tamamla',
    rewardHint: 'Anlam Pekiştirme',
  },
  {
    type: 'ilim-hazinesi',
    label: 'İlim Hazinesi',
    phase: '4. Hatırlama',
    desc: 'Harfleri birleştirip sandıkları aç.',
    thresholdRule: 'Tüm hazine aşamalarını tamamla',
    rewardHint: 'Aktif Hatırlama',
  },
  {
    type: 'cumle-olusturma',
    label: 'Cümle Ustası',
    phase: '5. Kurgu',
    desc: 'Karışık kelimelerden cümle kur.',
    thresholdRule: 'Tüm cümleleri doğru sırala',
    rewardHint: 'Cümle İnşası',
  },
  {
    type: 'dogru-yol-kosucusu',
    label: 'Doğru Kapı',
    phase: '6. Karar',
    desc: 'Doğru kavram kapısından geç.',
    thresholdRule: 'Canın bitmeden en az %60 doğru geç',
    rewardHint: 'Hızlı Muhakeme',
  },
  {
    type: 'dogru-yanlis-zinciri',
    label: 'D/Y Zinciri',
    phase: '7. Refleks',
    desc: 'İfadeleri seri şekilde değerlendir.',
    thresholdRule: 'En az %70 doğruluk oranı yakala',
    rewardHint: 'Doğru / Yanlış',
  },
  {
    type: 'acik-uclu-cevapla',
    label: 'Açık Uçlu Cevaplama',
    phase: '8. Üretim',
    desc: 'Tanımdan kavramı kendin yaz.',
    thresholdRule: 'En az %50 doğru cevapla',
    rewardHint: 'Üretim / Ustalık',
  },
  {
    type: 'milyoner-yarismasi',
    label: 'Milyoner',
    phase: '9. Zirve',
    desc: '10 basamağı aş, büyük ödüle ulaş.',
    thresholdRule: '1.000 XP büyük ödüle ulaş',
    rewardHint: 'Büyük Final',
  },
];

const MISSION_STEP_SET = new Set(MISSION_STEPS.map((s) => s.type));

export function parseActiveMissionSteps(
  searchParams?: URLSearchParams | ReadonlyURLSearchParams | null
): MissionStepConfig[] {
  const raw = searchParams?.get('steps');
  if (!raw) return MISSION_STEPS;
  const requested = raw
    .split(',')
    .map((s) => s.trim().toLowerCase())
    .filter((s) => MISSION_STEP_SET.has(s));

  if (requested.length === 0) return MISSION_STEPS;
  const requestedSet = new Set(requested);
  return MISSION_STEPS.filter((s) => requestedSet.has(s.type));
}

export function getMissionStepBySlug(slug?: string | null): MissionStepConfig | null {
  if (!slug) return null;
  const normalized = slug.trim().toLowerCase();
  return MISSION_STEPS.find((s) => s.type === normalized) ?? null;
}

export function getMissionStepIndex(
  slug?: string | null,
  searchParams?: URLSearchParams | ReadonlyURLSearchParams | null
): number {
  if (!slug) return -1;
  const normalized = slug.trim().toLowerCase();
  const steps = parseActiveMissionSteps(searchParams);
  const idx = steps.findIndex((s) => s.type === normalized);
  if (idx !== -1) return idx;
  return MISSION_STEPS.findIndex((s) => s.type === normalized);
}

export function getNextMissionStep(
  currentSlug?: string | null,
  searchParams?: URLSearchParams | ReadonlyURLSearchParams | null
): MissionStepConfig | null {
  const steps = parseActiveMissionSteps(searchParams);
  if (!currentSlug) return null;
  const normalized = currentSlug.trim().toLowerCase();
  const idx = steps.findIndex((s) => s.type === normalized);
  if (idx !== -1) {
    return idx < steps.length - 1 ? steps[idx + 1] ?? null : null;
  }
  const globalIdx = MISSION_STEPS.findIndex((s) => s.type === normalized);
  if (globalIdx === -1) return null;
  for (let i = globalIdx + 1; i < MISSION_STEPS.length; i++) {
    const candidate = MISSION_STEPS[i];
    if (steps.some((s) => s.type === candidate.type)) {
      return candidate;
    }
  }
  return null;
}

export function buildMissionGameUrl(
  nextStepSlug: string,
  searchParams?: URLSearchParams | ReadonlyURLSearchParams | null,
  overrideSteps?: string[]
): string {
  const params = new URLSearchParams();
  const keys = [
    'classId',
    'className',
    'courseId',
    'courseName',
    'unitId',
    'unitName',
    'topicId',
    'topicName',
    'steps',
  ];

  keys.forEach((key) => {
    const val = searchParams?.get(key);
    if (val) params.set(key, val);
  });

  if (overrideSteps && overrideSteps.length > 0) {
    params.set('steps', overrideSteps.join(','));
  }

  params.set('mode', 'mission');
  params.set('threshold', searchParams?.get('threshold') || '50');

  return `/oyunlar/${nextStepSlug}/oyun?${params.toString()}`;
}

export function buildMissionsReturnUrl(
  searchParams?: URLSearchParams | ReadonlyURLSearchParams | null
): string {
  const params = new URLSearchParams();
  const courseId = searchParams?.get('courseId');
  const topicId = searchParams?.get('topicId');
  if (courseId) params.set('courseId', courseId);
  if (topicId) params.set('topicId', topicId);
  const qs = params.toString();
  return qs ? `/student/gorevler?${qs}` : '/student/gorevler';
}

export interface AtolyeMissedItem {
  kavram?: string;
  aciklama?: string;
  soru?: string;
}

export interface AtolyeCompletedPayload {
  sablon: string;
  isTeam: boolean;
  score: number;
  correctCount: number;
  wrongCount: number;
  playedCount: number;
  totalCount: number;
  livesRemaining: number;
  outOfLives: boolean;
  missedItems?: AtolyeMissedItem[];
}

export function evaluateAtolyeMissionResult({
  gamePath,
  payload,
}: {
  gamePath: string;
  payload: AtolyeCompletedPayload;
}): { passed: boolean; message: string } {
  const total = Math.max(0, payload.totalCount || 0);
  const correct = Math.max(0, payload.correctCount || 0);
  const normalizedPath = gamePath.trim().toLowerCase();

  if (payload.outOfLives) {
    return {
      passed: false,
      message: `Canların bitti (${correct}/${total} doğru). Görevi tamamlamak için tekrar dene!`,
    };
  }

  // Cümle Kurma: tüm cümleler doğru sıralanmalıdır.
  if (normalizedPath === 'cumle-olusturma' || payload.sablon === 'cumle-kurma') {
    const passed = total > 0 && correct >= total;
    return {
      passed,
      message: passed
        ? `Tebrikler! Tüm cümleleri (${correct}/${total}) doğru sıralayarak görevi başarıyla tamamladın.`
        : `Maalesef tüm cümleleri bitiremedin (${correct}/${total} cümle). Görevi geçmek için tüm cümleleri tamamlamalısın.`,
    };
  }

  // İlim Hazinesi: tüm sandıklar açılmalıdır.
  if (normalizedPath === 'ilim-hazinesi' || payload.sablon === 'ilim-hazinesi') {
    const passed = total > 0 && correct >= total;
    return {
      passed,
      message: passed
        ? `Tebrikler! Tüm ilim sandıklarını (${correct}/${total}) açarak görevi başarıyla tamamladın.`
        : `Tüm sandıklar açılmadı (${correct}/${total} sandık açıldı). Görevi geçmek için tüm hazineleri bulmalısın.`,
    };
  }

  // Bil Bakalım: tüm kavram kartları eşleştirilmelidir.
  if (normalizedPath === 'bil-bakalim' || payload.sablon === 'bil-bakalim') {
    const passed = total > 0 && correct >= total;
    return {
      passed,
      message: passed
        ? `Tebrikler! Tüm kavram kartlarını (${correct}/${total}) doğru eşleştirerek görevi tamamladın.`
        : `Tüm kavram kartları eşleştirilmedi (${correct}/${total} tur tamamlandı). Görevi geçmek için tüm tahtayı temizlemelisin.`,
    };
  }

  // Eşleştirme ve Hafıza Kartları gibi tur bazlı eşleştirme oyunlarında tüm turlar tamamlanmalıdır.
  if (normalizedPath === 'eslestirme' || normalizedPath === 'hafiza-kartlari' || payload.sablon === 'eslestir' || payload.sablon === 'eslesen-ciftler') {
    const passed = total > 0 && correct >= total;
    return {
      passed,
      message: passed
        ? `Tebrikler! Tüm eşleştirme turlarını (${correct}/${total}) tamamlayarak görevi başardın.`
        : `Eşleştirmelerin tamamı bitmedi (${correct}/${total} tur tamamlandı). Görevi geçmek için tüm eşleştirmeleri tamamlamalısın.`,
    };
  }

  // Doğru Kapı: can bitmeden en az %60 doğru kapı geçişi
  if (normalizedPath === 'dogru-yol-kosucusu' || payload.sablon === 'dogru-kapi') {
    const minRequired = Math.max(1, Math.ceil(total * 0.6));
    const passed = total > 0 && correct >= minRequired;
    const pct = total > 0 ? Math.round((correct / total) * 100) : 0;
    return {
      passed,
      message: passed
        ? `Harika! ${total} kapıdan ${correct} tanesini (%${pct}) doğru geçerek parkuru tamamladın.`
        : `${total} kapıdan ${correct} tanesini (%${pct}) doğru geçtin. Görev için en az ${minRequired} doğru (%60) gerekir.`,
    };
  }

  // Seri (Doğru / Yanlış) Zinciri: En az %70 doğruluk oranı
  if (normalizedPath === 'dogru-yanlis-zinciri' || payload.sablon === 'dogru-yanlis-zinciri') {
    const minRequired = Math.max(1, Math.ceil(total * 0.7));
    const passed = total > 0 && correct >= minRequired;
    const pct = total > 0 ? Math.round((correct / total) * 100) : 0;
    return {
      passed,
      message: passed
        ? `Tebrikler! ${total} sorudan ${correct} tanesini (%${pct}) doğru bilerek %70 barajını geçtin.`
        : `${total} sorudan ${correct} tanesini (%${pct}) doğru bildin. Görevi geçmek için en az ${minRequired} doğru (%70) yapmalısın.`,
    };
  }

  // Milyoner Yarışması: 1.000 XP büyük ödüle ulaşılmalıdır.
  if (normalizedPath === 'milyoner-yarismasi' || payload.sablon === 'milyoner') {
    const earned = Math.max(0, Math.round(payload.score || 0));
    const passed = earned >= 1000 || (total > 0 && correct >= total);
    return {
      passed,
      message: passed
        ? 'Tebrikler! 1.000 XP barajını aşarak Milyoner görevini başarıyla tamamladın.'
        : `Maalesef ${earned} XP aldın. Görevi tamamlamak için 1.000 XP barajına (büyük ödüle) ulaşmalısın.`,
    };
  }

  // Kelime / Soru oyunları (Adam Asmaca, Kavram Avı vb.): En az %50 başarı
  const minRequired = Math.max(1, Math.ceil(total * 0.5));
  const passed = total > 0 && correct >= minRequired;
  const pct = total > 0 ? Math.round((correct / total) * 100) : 0;

  return {
    passed,
    message: passed
      ? `Tebrikler! ${total} sorudan ${correct} tanesini (%${pct}) doğru bilerek görevi tamamladın.`
      : `${total} sorudan ${correct} tanesini (%${pct}) doğru bildin. Görevi geçmek için en az ${minRequired} doğru (%50) yapmalısın.`,
  };
}
