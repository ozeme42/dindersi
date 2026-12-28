import type { EvaluationScale, EvaluationScaleColumn } from '@/lib/types';

export type ScaleTypeMeta = {
  label: string;
  shortLabel: string;
  description: string;
  badgeClass: string;
  activeButtonClass: string;
  accentDotClass: string;
  gradientClass: string;
  softBgClass: string;
  iconBoxClass: string;
  progressClass: string;
};

export const SCALE_TYPE_META: Record<EvaluationScale['type'], ScaleTypeMeta> = {
  checklist: {
    label: 'Kontrol Listesi',
    shortLabel: 'Kontrol (+/-)',
    description: 'Her kriter için +, - veya boş işaretlenir; başarı yüzdesi hesaplanır.',
    badgeClass: 'bg-emerald-50 text-emerald-700 border-emerald-200',
    activeButtonClass: 'bg-emerald-600 text-white border-emerald-600 shadow-sm',
    accentDotClass: 'bg-emerald-500',
    gradientClass: 'from-emerald-500 via-teal-500 to-cyan-500',
    softBgClass: 'bg-emerald-50/70',
    iconBoxClass: 'bg-emerald-50 text-emerald-700 border-emerald-200',
    progressClass: 'bg-emerald-500',
  },
  points: {
    label: 'Puanlı Ölçek',
    shortLabel: 'Puanlı (Sayı)',
    description: 'Her kriter için sayısal puan girilir; toplam veya ortalama hesaplanır.',
    badgeClass: 'bg-sky-50 text-sky-700 border-sky-200',
    activeButtonClass: 'bg-sky-600 text-white border-sky-600 shadow-sm',
    accentDotClass: 'bg-sky-500',
    gradientClass: 'from-sky-500 via-blue-500 to-indigo-500',
    softBgClass: 'bg-sky-50/70',
    iconBoxClass: 'bg-sky-50 text-sky-700 border-sky-200',
    progressClass: 'bg-sky-500',
  },
  tally: {
    label: 'Çetele',
    shortLabel: 'Çetele (+/-)',
    description: 'Ders içi anlık artı (+) ve eksi (-) işaretlemeleri için hızlı çetele.',
    badgeClass: 'bg-amber-50 text-amber-700 border-amber-200',
    activeButtonClass: 'bg-amber-600 text-white border-amber-600 shadow-sm',
    accentDotClass: 'bg-amber-500',
    gradientClass: 'from-amber-500 via-orange-500 to-rose-500',
    softBgClass: 'bg-amber-50/70',
    iconBoxClass: 'bg-amber-50 text-amber-700 border-amber-200',
    progressClass: 'bg-amber-500',
  },
};

export const SCALE_TYPES: EvaluationScale['type'][] = ['checklist', 'points', 'tally'];

/**
 * Ölçek adından "Ad (Sınıf - Şube)" biçimindeki sınıf/şube bilgisini ayrıştırır.
 */
export function parseScaleNameParts(fullName: string): {
  baseName: string;
  classBranch: string | null;
  className: string | null;
  branchName: string | null;
} {
  const match = fullName.match(/^(.*?)\s*\(([^)]+)\)\s*$/);
  if (!match) {
    return { baseName: fullName.trim(), classBranch: null, className: null, branchName: null };
  }
  const baseName = match[1].trim() || fullName.trim();
  const classBranch = match[2].trim();
  const splitParts = classBranch.split(' - ');
  return {
    baseName,
    classBranch,
    className: splitParts[0]?.trim() || null,
    branchName: splitParts[1]?.trim() || null,
  };
}

/**
 * Çok satırlı yapıştırılan kriter metinlerini temiz satır dizisine çevirir.
 */
export function parseBulkCriteriaLines(text: string): string[] {
  return text
    .split('\n')
    .map((line) => line.trim().replace(/^[\d\-\*\•\.\)]+\s*/, ''))
    .filter((line) => line.length > 0);
}

/**
 * Sütun dizisinde tek elemanlık yukarı/aşağı taşıma yapar.
 */
export function reorderColumns<T>(columns: T[], index: number, direction: 'up' | 'down'): T[] {
  const targetIndex = direction === 'up' ? index - 1 : index + 1;
  if (targetIndex < 0 || targetIndex >= columns.length) return columns;
  const copy = [...columns];
  const [moved] = copy.splice(index, 1);
  copy.splice(targetIndex, 0, moved);
  return copy;
}

export function createColumnItem(name: string, scaleType: EvaluationScale['type'], suffix = ''): EvaluationScaleColumn {
  return {
    id: `col_${Date.now()}${suffix}`,
    name,
    type: scaleType === 'points' ? 'number' : 'status',
  };
}
