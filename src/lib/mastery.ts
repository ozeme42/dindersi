export const MASTERY_DAY_MS = 24 * 60 * 60 * 1000;

export type MasteryLevel = 1 | 2 | 3 | 4;

export interface MasteryStepInfo {
    level: MasteryLevel;
    key: string;
    title: string;
    description: string;
}

export const MASTERY_STEPS: MasteryStepInfo[] = [
    {
        level: 1,
        key: 'tanima',
        title: 'Tanıma',
        description: 'Kavramı ilk kez gördün ve fark ettin.',
    },
    {
        level: 2,
        key: 'anlama',
        title: 'Anlama',
        description: 'Kavramı tanımıyla eşleştirebiliyorsun.',
    },
    {
        level: 3,
        key: 'uygulama',
        title: 'Uygulama',
        description: 'Farklı oyunlarda doğru kullanabiliyorsun.',
    },
    {
        level: 4,
        key: 'ustalik',
        title: 'Ustalık',
        description: 'Kavram artık kalıcı hafızanda.',
    },
];

export interface MasteryMissedItem {
    kavram?: string;
    aciklama?: string;
    soru?: string;
}

export interface MasteryCard {
    id: string;
    userId: string;
    concept: string;
    conceptKey: string;
    definition: string;
    topicId: string;
    topicTitle: string;
    courseId: string;
    courseName: string;
    unitId: string;
    unitName: string;
    level: MasteryLevel;
    streak: number;
    missCount: number;
    reviewCount: number;
    dueAt: number;
    createdAt: number;
    updatedAt: number;
    lastReviewedAt?: number | null;
    lastMissedAt?: number | null;
}

export interface MasteryTopicProgress {
    id: string;
    userId: string;
    topicId: string;
    topicTitle: string;
    courseId: string;
    courseName: string;
    unitId: string;
    unitName: string;
    level: MasteryLevel;
    sessions: number;
    totalCorrect: number;
    totalQuestions: number;
    accuracyPct: number;
    lastGamePath: string;
    lastPlayedAt: number;
    createdAt: number;
    updatedAt: number;
}

export interface MasteryStats {
    trackedConcepts: number;
    masteredConcepts: number;
    dueCount: number;
    masteredTopics: number;
    totalTopics: number;
    levelCounts: Record<MasteryLevel, number>;
    nextDueAt: number | null;
}

export interface MasteryOverviewData {
    cards: MasteryCard[];
    dueCards: MasteryCard[];
    topics: MasteryTopicProgress[];
    stats: MasteryStats;
}

export function normalizeConceptKey(value: string): string {
    return String(value || '')
        .trim()
        .toLocaleLowerCase('tr-TR')
        .replace(/\s+/g, ' ')
        .replace(/[^\p{L}\p{N}\s]/gu, '');
}

export function sanitizeMasteryDocPart(value: string): string {
    return String(value || '')
        .replace(/[^a-zA-Z0-9_-]/g, '_')
        .slice(0, 80);
}

function hashString(value: string): string {
    let hash = 2166136261;
    for (let i = 0; i < value.length; i++) {
        hash ^= value.charCodeAt(i);
        hash = Math.imul(hash, 16777619);
    }
    return (hash >>> 0).toString(36);
}

export function makeMasteryCardId(userId: string, topicId: string | undefined, concept: string): string {
    const conceptKey = normalizeConceptKey(concept);
    const topicPart = sanitizeMasteryDocPart(topicId || 'genel');
    return `${sanitizeMasteryDocPart(userId)}_${topicPart}_${hashString(`${userId}|${topicPart}|${conceptKey}`)}`;
}

export function clampMasteryLevel(level: number | undefined | null): MasteryLevel {
    const value = Number(level) || 1;
    return Math.min(4, Math.max(1, Math.round(value))) as MasteryLevel;
}

export function getMasteryStepInfo(level: number | undefined | null): MasteryStepInfo {
    const clamped = clampMasteryLevel(level);
    return MASTERY_STEPS.find((step) => step.level === clamped) || MASTERY_STEPS[0];
}

/**
 * Bir sonraki tekrar aralığı (gün):
 * 1 -> yarın, 2 -> 3 gün, 3 -> 7 gün, 4 -> 14 gün
 */
export function getReviewIntervalDays(level: number | undefined | null): number {
    const clamped = clampMasteryLevel(level);
    switch (clamped) {
        case 4:
            return 14;
        case 3:
            return 7;
        case 2:
            return 3;
        default:
            return 1;
    }
}

export function computeTopicMasteryLevel(sessions: number, accuracyPct: number): MasteryLevel {
    const safeSessions = Math.max(0, Number(sessions) || 0);
    const safeAccuracy = Math.max(0, Math.min(100, Number(accuracyPct) || 0));

    if (safeSessions >= 4 && safeAccuracy >= 85) return 4;
    if (safeSessions >= 3 && safeAccuracy >= 70) return 3;
    if (safeSessions >= 2 && safeAccuracy >= 50) return 2;
    return 1;
}

export function formatMasteryDueLabel(
    dueAt: number | null | undefined,
    now: number = Date.now()
): string {
    if (!dueAt) return 'Planlanmadı';
    const diff = dueAt - now;
    if (diff <= 0) return 'Şimdi';
    const hours = Math.ceil(diff / (60 * 60 * 1000));
    if (hours < 24) return `${hours} saat sonra`;
    const days = Math.ceil(hours / 24);
    if (days === 1) return 'Yarın';
    return `${days} gün sonra`;
}

export function createEmptyMasteryOverview(): MasteryOverviewData {
    return {
        cards: [],
        dueCards: [],
        topics: [],
        stats: {
            trackedConcepts: 0,
            masteredConcepts: 0,
            dueCount: 0,
            masteredTopics: 0,
            totalTopics: 0,
            levelCounts: { 1: 0, 2: 0, 3: 0, 4: 0 },
            nextDueAt: null,
        },
    };
}
