import type { ReadonlyURLSearchParams } from 'next/navigation';

export interface MissionStepConfig {
  type: string;
  label: string;
  desc: string;
  thresholdRule: string;
}

export const MISSION_STEPS: MissionStepConfig[] = [
  {
    type: 'kelime-avi',
    label: 'Kelime Avı',
    desc: 'Gizli kelimeleri bul.',
    thresholdRule: 'Tüm gizli kelimeleri bul',
  },
  {
    type: 'eslestirme',
    label: 'Eşleştirme',
    desc: 'Kartları eşleştir.',
    thresholdRule: 'Tüm kavramları doğru eşleştir',
  },
  {
    type: 'cumle-olusturma',
    label: 'Cümle Ustası',
    desc: 'Kelimeleri sırala.',
    thresholdRule: 'Tüm cümleleri doğru sırala',
  },
  {
    type: 'kavram-avi',
    label: 'Kavram Avı',
    desc: 'Doğru kavramı vur.',
    thresholdRule: 'Soruların en az %50’sini doğru çöz',
  },
  {
    type: 'adam-asmaca',
    label: 'Adam Asmaca',
    desc: 'Soruların yarısını bil.',
    thresholdRule: 'Soruların en az %50’sini bil',
  },
  {
    type: 'ilim-hazinesi',
    label: 'İlim Hazinesi',
    desc: 'Tüm sandıkları aç.',
    thresholdRule: 'Tüm hazine aşamalarını tamamla',
  },
  {
    type: 'bil-bakalim',
    label: 'Bil Bakalım',
    desc: 'Tanımları bil.',
    thresholdRule: 'Tüm kavram kartlarını eşleştir',
  },
  {
    type: 'dogru-yanlis-zinciri',
    label: 'D/Y Zinciri',
    desc: '%70 başarı sağla.',
    thresholdRule: 'En az %70 doğruluk oranı yakala',
  },
  {
    type: 'milyoner-yarismasi',
    label: 'Milyoner',
    desc: '1000 puanı geç.',
    thresholdRule: '1.000 XP büyük ödüle ulaş',
  },
];

export function getMissionStepBySlug(slug?: string | null): MissionStepConfig | null {
  if (!slug) return null;
  const normalized = slug.trim().toLowerCase();
  return MISSION_STEPS.find((s) => s.type === normalized) ?? null;
}

export function getMissionStepIndex(slug?: string | null): number {
  if (!slug) return -1;
  const normalized = slug.trim().toLowerCase();
  return MISSION_STEPS.findIndex((s) => s.type === normalized);
}

export function getNextMissionStep(currentSlug?: string | null): MissionStepConfig | null {
  const idx = getMissionStepIndex(currentSlug);
  if (idx === -1 || idx >= MISSION_STEPS.length - 1) return null;
  return MISSION_STEPS[idx + 1] ?? null;
}

export function buildMissionGameUrl(
  nextStepSlug: string,
  searchParams?: URLSearchParams | ReadonlyURLSearchParams | null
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
  ];

  keys.forEach((key) => {
    const val = searchParams?.get(key);
    if (val) params.set(key, val);
  });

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
