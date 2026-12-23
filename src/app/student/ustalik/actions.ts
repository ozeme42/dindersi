'use server';

import { unstable_noStore as noStore } from 'next/cache';
import { getAdminDb } from '@/lib/firebase-admin';
import {
    clampMasteryLevel,
    computeTopicMasteryLevel,
    createEmptyMasteryOverview,
    getReviewIntervalDays,
    makeMasteryCardId,
    MASTERY_DAY_MS,
    normalizeConceptKey,
    sanitizeMasteryDocPart,
    type MasteryCard,
    type MasteryLevel,
    type MasteryMissedItem,
    type MasteryOverviewData,
    type MasteryTopicProgress,
} from '@/lib/mastery';

export interface RecordGameMasteryParams {
    userId: string;
    gamePath: string;
    topicId?: string;
    topicTitle?: string;
    courseId?: string;
    courseName?: string;
    unitId?: string;
    unitName?: string;
    correctCount: number;
    totalCount: number;
    score?: number;
    missedItems?: MasteryMissedItem[];
}

export interface RecordGameMasteryResult {
    success: boolean;
    cardsTracked?: number;
    topicLevel?: MasteryLevel;
    error?: string;
}

export interface ReviewMasteryResult {
    success: boolean;
    level?: MasteryLevel;
    intervalDays?: number;
    dueAt?: number;
    mastered?: boolean;
    error?: string;
}

export interface MasteryOverviewResponse extends MasteryOverviewData {
    success: boolean;
    error?: string;
}

export interface MasterySummaryResponse {
    success: boolean;
    trackedConcepts: number;
    masteredConcepts: number;
    dueCount: number;
    nextDueAt: number | null;
    error?: string;
}

function toFiniteNumber(value: any, fallback = 0): number {
    const num = Number(value);
    return Number.isFinite(num) ? num : fallback;
}

function toMasteryCard(id: string, raw: any): MasteryCard {
    const level = clampMasteryLevel(raw?.level);
    const dueAt = toFiniteNumber(raw?.dueAt, 0) || Date.now();
    return {
        id,
        userId: String(raw?.userId || ''),
        concept: String(raw?.concept || 'Kavram'),
        conceptKey: String(raw?.conceptKey || normalizeConceptKey(raw?.concept || '')),
        definition: String(raw?.definition || ''),
        topicId: String(raw?.topicId || ''),
        topicTitle: String(raw?.topicTitle || ''),
        courseId: String(raw?.courseId || ''),
        courseName: String(raw?.courseName || ''),
        unitId: String(raw?.unitId || ''),
        unitName: String(raw?.unitName || ''),
        level,
        streak: Math.max(0, toFiniteNumber(raw?.streak)),
        missCount: Math.max(0, toFiniteNumber(raw?.missCount)),
        reviewCount: Math.max(0, toFiniteNumber(raw?.reviewCount)),
        dueAt,
        createdAt: toFiniteNumber(raw?.createdAt, dueAt),
        updatedAt: toFiniteNumber(raw?.updatedAt, dueAt),
        lastReviewedAt: raw?.lastReviewedAt != null ? toFiniteNumber(raw.lastReviewedAt) : null,
        lastMissedAt: raw?.lastMissedAt != null ? toFiniteNumber(raw.lastMissedAt) : null,
    };
}

function toMasteryTopic(id: string, raw: any): MasteryTopicProgress {
    const sessions = Math.max(0, toFiniteNumber(raw?.sessions));
    const totalCorrect = Math.max(0, toFiniteNumber(raw?.totalCorrect));
    const totalQuestions = Math.max(0, toFiniteNumber(raw?.totalQuestions));
    const accuracyPct = Math.max(
        0,
        Math.min(
            100,
            toFiniteNumber(
                raw?.accuracyPct,
                totalQuestions > 0 ? Math.round((totalCorrect / totalQuestions) * 100) : 0
            )
        )
    );
    const lastPlayedAt = toFiniteNumber(raw?.lastPlayedAt, 0) || Date.now();
    return {
        id,
        userId: String(raw?.userId || ''),
        topicId: String(raw?.topicId || ''),
        topicTitle: String(raw?.topicTitle || 'Konu'),
        courseId: String(raw?.courseId || ''),
        courseName: String(raw?.courseName || 'Ders'),
        unitId: String(raw?.unitId || ''),
        unitName: String(raw?.unitName || ''),
        level: clampMasteryLevel(raw?.level || computeTopicMasteryLevel(sessions, accuracyPct)),
        sessions,
        totalCorrect,
        totalQuestions,
        accuracyPct,
        lastGamePath: String(raw?.lastGamePath || ''),
        lastPlayedAt,
        createdAt: toFiniteNumber(raw?.createdAt, lastPlayedAt),
        updatedAt: toFiniteNumber(raw?.updatedAt, lastPlayedAt),
    };
}

function makeMasteryTopicDocId(userId: string, topicId: string): string {
    return `${sanitizeMasteryDocPart(userId)}__${sanitizeMasteryDocPart(topicId)}`;
}

/**
 * Oyun tamamlandığında konu ilerlemesini ve yanlış yapılan kavramları
 * aralıklı tekrar havuzuna kaydeder.
 */
export async function recordGameMasteryAction(
    params: RecordGameMasteryParams
): Promise<RecordGameMasteryResult> {
    if (process.env.NEXT_PUBLIC_STATIC_BUILD === 'true' || !params?.userId) {
        return { success: true, cardsTracked: 0 };
    }

    try {
        const db = getAdminDb();
        const now = Date.now();
        const batch = db.batch();
        let writes = 0;

        const safeCorrect = Math.max(0, Math.round(toFiniteNumber(params.correctCount)));
        const safeTotal = Math.max(0, Math.round(toFiniteNumber(params.totalCount)));

        const topicId = String(params.topicId || '').trim();
        const topicTitle = String(params.topicTitle || '').trim();
        const normalizedTopicTitle = topicTitle.toLocaleLowerCase('tr-TR');
        const isTrackableTopic =
            Boolean(topicId) &&
            topicId !== 'all' &&
            topicId !== 'unit-flow' &&
            topicId !== 'preview-topic' &&
            normalizedTopicTitle !== 'karma' &&
            normalizedTopicTitle !== 'genel';

        let topicLevel: MasteryLevel | undefined;

        if (isTrackableTopic) {
            const topicDocId = makeMasteryTopicDocId(params.userId, topicId);
            const topicRef = db.collection('masteryTopics').doc(topicDocId);
            const topicSnap = await topicRef.get();
            const prev = topicSnap.exists ? (topicSnap.data() as any) : null;

            const sessions = Math.max(0, toFiniteNumber(prev?.sessions)) + 1;
            const totalCorrect = Math.max(0, toFiniteNumber(prev?.totalCorrect)) + safeCorrect;
            const totalQuestions = Math.max(0, toFiniteNumber(prev?.totalQuestions)) + safeTotal;
            const accuracyPct = totalQuestions > 0 ? Math.round((totalCorrect / totalQuestions) * 100) : 0;
            const level = computeTopicMasteryLevel(sessions, accuracyPct);
            topicLevel = level;

            batch.set(
                topicRef,
                {
                    userId: params.userId,
                    topicId,
                    topicTitle: topicTitle || String(prev?.topicTitle || 'Konu'),
                    courseId: String(params.courseId || prev?.courseId || ''),
                    courseName: String(params.courseName || prev?.courseName || ''),
                    unitId: String(params.unitId || prev?.unitId || ''),
                    unitName: String(params.unitName || prev?.unitName || ''),
                    sessions,
                    totalCorrect,
                    totalQuestions,
                    accuracyPct,
                    level,
                    lastGamePath: String(params.gamePath || prev?.lastGamePath || ''),
                    lastPlayedAt: now,
                    createdAt: toFiniteNumber(prev?.createdAt, now),
                    updatedAt: now,
                },
                { merge: true }
            );
            writes++;
        }

        // Aynı kavram birden fazla kez kaçırıldıysa tek kart olarak işle.
        const uniqueMissed = new Map<string, { concept: string; definition: string; conceptKey: string }>();
        for (const item of params.missedItems || []) {
            const concept = String(item?.kavram || item?.soru || '').trim();
            if (!concept) continue;
            const conceptKey = normalizeConceptKey(concept);
            if (!conceptKey) continue;
            const definition = String(item?.aciklama || '').trim();
            const dedupeKey = `${topicId || 'genel'}|${conceptKey}`;
            const existing = uniqueMissed.get(dedupeKey);
            if (!existing || definition.length > existing.definition.length) {
                uniqueMissed.set(dedupeKey, { concept, definition, conceptKey });
            }
            if (uniqueMissed.size >= 30) break;
        }

        const missedEntries = Array.from(uniqueMissed.values());
        if (missedEntries.length > 0) {
            const prepared = await Promise.all(
                missedEntries.map(async (entry) => {
                    const cardId = makeMasteryCardId(params.userId, topicId || undefined, entry.concept);
                    const cardRef = db.collection('masteryCards').doc(cardId);
                    const snap = await cardRef.get();
                    return {
                        entry,
                        cardRef,
                        prev: snap.exists ? (snap.data() as any) : null,
                    };
                })
            );

            for (const item of prepared) {
                const prev = item.prev;
                const prevLevel = prev ? clampMasteryLevel(prev.level) : 1;
                const nextLevel = prev ? clampMasteryLevel(Math.max(1, prevLevel - 1)) : 1;

                batch.set(
                    item.cardRef,
                    {
                        userId: params.userId,
                        concept: item.entry.concept,
                        conceptKey: item.entry.conceptKey,
                        definition: item.entry.definition || String(prev?.definition || ''),
                        topicId,
                        topicTitle: topicTitle || String(prev?.topicTitle || ''),
                        courseId: String(params.courseId || prev?.courseId || ''),
                        courseName: String(params.courseName || prev?.courseName || ''),
                        unitId: String(params.unitId || prev?.unitId || ''),
                        unitName: String(params.unitName || prev?.unitName || ''),
                        level: nextLevel,
                        streak: 0,
                        missCount: Math.max(0, toFiniteNumber(prev?.missCount)) + 1,
                        reviewCount: Math.max(0, toFiniteNumber(prev?.reviewCount)),
                        dueAt: now,
                        lastMissedAt: now,
                        lastReviewedAt: prev?.lastReviewedAt ?? null,
                        createdAt: toFiniteNumber(prev?.createdAt, now),
                        updatedAt: now,
                    },
                    { merge: true }
                );
                writes++;
            }
        }

        if (writes > 0) {
            await batch.commit();
        }

        return {
            success: true,
            cardsTracked: missedEntries.length,
            topicLevel,
        };
    } catch (error: any) {
        console.error('recordGameMasteryAction error:', error);
        return {
            success: false,
            error: 'Ustalık verisi kaydedilirken bir hata oluştu.',
        };
    }
}

/**
 * "Bugünün Tekrarı" kartını değerlendirir.
 * Hatırladım -> seviye yükselir ve aralık uzar.
 * Zorlandım -> seviye düşer ve yarın tekrar gösterilir.
 */
export async function reviewMasteryCardAction(
    userId: string,
    cardId: string,
    remembered: boolean
): Promise<ReviewMasteryResult> {
    if (process.env.NEXT_PUBLIC_STATIC_BUILD === 'true' || !userId || !cardId) {
        return { success: true };
    }

    try {
        const db = getAdminDb();
        const cardRef = db.collection('masteryCards').doc(cardId);
        const snap = await cardRef.get();
        if (!snap.exists) {
            return { success: false, error: 'Tekrar kartı bulunamadı.' };
        }
        const prev = snap.data() as any;
        if (String(prev?.userId || '') !== userId) {
            return { success: false, error: 'Bu karta erişim yetkiniz yok.' };
        }

        const now = Date.now();
        const prevLevel = clampMasteryLevel(prev?.level);
        const prevStreak = Math.max(0, toFiniteNumber(prev?.streak));

        let nextLevel: MasteryLevel;
        let nextStreak: number;
        if (remembered) {
            nextLevel = clampMasteryLevel(Math.min(4, prevLevel + 1));
            nextStreak = prevStreak + 1;
        } else {
            nextLevel = clampMasteryLevel(Math.max(1, prevLevel - 1));
            nextStreak = 0;
        }

        const intervalDays = getReviewIntervalDays(nextLevel);
        const dueAt = now + intervalDays * MASTERY_DAY_MS;

        await cardRef.set(
            {
                level: nextLevel,
                streak: nextStreak,
                dueAt,
                lastReviewedAt: now,
                reviewCount: Math.max(0, toFiniteNumber(prev?.reviewCount)) + 1,
                updatedAt: now,
            },
            { merge: true }
        );

        return {
            success: true,
            level: nextLevel,
            intervalDays,
            dueAt,
            mastered: nextLevel === 4,
        };
    } catch (error: any) {
        console.error('reviewMasteryCardAction error:', error);
        return {
            success: false,
            error: 'Tekrar kaydedilirken bir hata oluştu.',
        };
    }
}

export async function getMasteryOverviewAction(userId: string): Promise<MasteryOverviewResponse> {
    noStore();
    if (!userId) {
        return { ...createEmptyMasteryOverview(), success: false, error: 'Kullanıcı bulunamadı.' };
    }

    try {
        const db = getAdminDb();
        const now = Date.now();
        const [cardsSnap, topicsSnap] = await Promise.all([
            db.collection('masteryCards').where('userId', '==', userId).limit(500).get(),
            db.collection('masteryTopics').where('userId', '==', userId).limit(300).get(),
        ]);

        const cards = cardsSnap.docs
            .map((d) => toMasteryCard(d.id, d.data()))
            .filter((card) => Boolean(card.concept))
            .sort((a, b) => a.dueAt - b.dueAt);

        const dueCards = cards.filter((card) => card.dueAt <= now);
        const topics = topicsSnap.docs
            .map((d) => toMasteryTopic(d.id, d.data()))
            .filter((topic) => Boolean(topic.topicId))
            .sort(
                (a, b) =>
                    b.lastPlayedAt - a.lastPlayedAt ||
                    a.topicTitle.localeCompare(b.topicTitle, 'tr')
            );

        const levelCounts: Record<MasteryLevel, number> = { 1: 0, 2: 0, 3: 0, 4: 0 };
        for (const card of cards) {
            levelCounts[card.level] = (levelCounts[card.level] || 0) + 1;
        }

        const futureDueTimes = cards.filter((card) => card.dueAt > now).map((card) => card.dueAt);
        const nextDueAt = futureDueTimes.length > 0 ? Math.min(...futureDueTimes) : null;

        const overview: MasteryOverviewData = {
            cards,
            dueCards,
            topics,
            stats: {
                trackedConcepts: cards.length,
                masteredConcepts: levelCounts[4],
                dueCount: dueCards.length,
                masteredTopics: topics.filter((t) => t.level === 4).length,
                totalTopics: topics.length,
                levelCounts,
                nextDueAt,
            },
        };

        return { ...overview, success: true };
    } catch (error: any) {
        console.error('getMasteryOverviewAction error:', error);
        return {
            ...createEmptyMasteryOverview(),
            success: false,
            error: 'Ustalık verileri yüklenemedi.',
        };
    }
}

export async function getMasterySummaryAction(userId: string): Promise<MasterySummaryResponse> {
    noStore();
    if (!userId) {
        return {
            success: false,
            trackedConcepts: 0,
            masteredConcepts: 0,
            dueCount: 0,
            nextDueAt: null,
        };
    }

    try {
        const db = getAdminDb();
        const now = Date.now();
        const cardsSnap = await db
            .collection('masteryCards')
            .where('userId', '==', userId)
            .limit(500)
            .get();

        let trackedConcepts = 0;
        let masteredConcepts = 0;
        let dueCount = 0;
        let nextDueAt: number | null = null;

        cardsSnap.forEach((d) => {
            const card = toMasteryCard(d.id, d.data());
            trackedConcepts++;
            if (card.level === 4) masteredConcepts++;
            if (card.dueAt <= now) {
                dueCount++;
            } else if (nextDueAt === null || card.dueAt < nextDueAt) {
                nextDueAt = card.dueAt;
            }
        });

        return {
            success: true,
            trackedConcepts,
            masteredConcepts,
            dueCount,
            nextDueAt,
        };
    } catch (error: any) {
        console.error('getMasterySummaryAction error:', error);
        return {
            success: false,
            trackedConcepts: 0,
            masteredConcepts: 0,
            dueCount: 0,
            nextDueAt: null,
            error: 'Ustalık özeti yüklenemedi.',
        };
    }
}
