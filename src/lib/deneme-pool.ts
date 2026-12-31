import type { Question } from '@/lib/types';
import { serializeFirestoreData } from '@/lib/server-auth';
import { ensureContainerCurriculumFresh, isStaticCurriculumSyncHealthy } from '@/lib/live-curriculum-sync';
import {
    getAllStaticSkillQuestions,
    lookupStaticSkillQuestionsByIds,
} from '@/lib/exam-questions-static';

export type SkillPoolQueryInput = {
    classId?: string;
    courseId?: string;
    difficulty?: string;
    skillArea?: string;
    search?: string;
    page?: number;
    pageSize?: number;
};

export type SkillPoolStats = {
    total: number;
    difficultyCounts: Record<string, number>;
    skillAreas: string[];
    classCounts: Record<string, number>;
    courseCounts: Record<string, number>;
};

function normalizeFilterValue(value: unknown): string {
    const str = String(value ?? '').trim();
    if (!str || str === 'all' || str === 'none') return '';
    return str;
}

function getTimeValue(value: any): number {
    if (!value) return 0;
    if (typeof value?.toDate === 'function') return value.toDate().getTime();
    if (value instanceof Date) return value.getTime();
    const parsed = new Date(value).getTime();
    return Number.isFinite(parsed) ? parsed : 0;
}

const SKILL_POOL_CACHE_TTL_MS = 60 * 1000;
let skillPoolCache: { data: Question[]; expiresAt: number } | null = null;
let skillPoolInFlight: Promise<Question[]> | null = null;

/**
 * Beceri temelli soru havuzu önbelleğini temizler (ekleme/güncelleme/silme sonrası çağrılır).
 */
export function invalidateSkillPoolCache(): void {
    skillPoolCache = null;
    skillPoolInFlight = null;
}

/**
 * Beceri temelli deneme soruları `examQuestions` koleksiyonunda `isSkillBased: true`
 * alanıyla tutulur. Bu koleksiyon soru bankasından (`questions`) bağımsızdır.
 * Maliyet ve bant genişliğini düşürmek için tek alanlı filtre ve kısa süreli bellek içi önbellek kullanır.
 */
export async function getAllSkillQuestions(
    adminDb: FirebaseFirestore.Firestore,
    options?: { forceRefresh?: boolean }
): Promise<Question[]> {
    const now = Date.now();
    if (!options?.forceRefresh && skillPoolCache && skillPoolCache.expiresAt > now) {
        return skillPoolCache.data;
    }
    if (!options?.forceRefresh && skillPoolInFlight) {
        return skillPoolInFlight;
    }

    const loadPromise = (async () => {
        await ensureContainerCurriculumFresh().catch(() => false);

        // Statik dosyalar güncelse Firestore'a hiç dokunmadan havuzu döndür.
        const staticQuestions = isStaticCurriculumSyncHealthy()
            ? await getAllStaticSkillQuestions()
            : null;
        let questions: Question[];

        if (staticQuestions !== null) {
            questions = staticQuestions;
        } else {
            const snap = await adminDb
                .collection('examQuestions')
                .where('isSkillBased', '==', true)
                .get();

            questions = snap.docs.map(
                doc => ({ id: doc.id, ...serializeFirestoreData(doc.data()) } as Question)
            );

            questions.sort((a, b) => {
                const timeDiff = getTimeValue(b.createdAt) - getTimeValue(a.createdAt);
                if (timeDiff !== 0) return timeDiff;
                return String(a.text || '').localeCompare(String(b.text || ''), 'tr');
            });
        }

        skillPoolCache = {
            data: questions,
            expiresAt: Date.now() + SKILL_POOL_CACHE_TTL_MS,
        };
        return questions;
    })();

    skillPoolInFlight = loadPromise;
    try {
        return await loadPromise;
    } finally {
        if (skillPoolInFlight === loadPromise) {
            skillPoolInFlight = null;
        }
    }
}

export function filterSkillQuestions(all: Question[], input: SkillPoolQueryInput): Question[] {
    const classId = normalizeFilterValue(input?.classId);
    const courseId = normalizeFilterValue(input?.courseId);
    const difficulty = normalizeFilterValue(input?.difficulty);
    const skillArea = normalizeFilterValue(input?.skillArea);
    const searchTerm = String(input?.search || '').trim().toLocaleLowerCase('tr');

    let questions = all;

    if (classId) {
        questions = questions.filter(q => String(q.classId || '') === classId);
    }
    if (courseId) {
        questions = questions.filter(q => String(q.courseId || '') === courseId);
    }
    if (difficulty) {
        questions = questions.filter(q => String(q.difficulty || '') === difficulty);
    }
    if (skillArea) {
        questions = questions.filter(q => String(q.skillArea || '') === skillArea);
    }
    if (searchTerm) {
        questions = questions.filter(q => {
            const haystack = [
                q.text,
                q.stimulusText,
                q.stimulusTitle,
                q.explanation,
                q.skillArea,
                q.className,
                q.courseName,
                Array.isArray(q.options) ? q.options.join(' ') : '',
            ]
                .filter(Boolean)
                .join(' ')
                .toLocaleLowerCase('tr');
            return haystack.includes(searchTerm);
        });
    }

    return questions;
}

export function querySkillPool(all: Question[], input: SkillPoolQueryInput): { questions: Question[]; total: number } {
    const filtered = filterSkillQuestions(all, input);
    const page = Math.max(1, Math.floor(Number(input?.page) || 1));
    const pageSize = Math.min(60, Math.max(1, Math.floor(Number(input?.pageSize) || 12)));
    const start = (page - 1) * pageSize;
    return {
        questions: filtered.slice(start, start + pageSize),
        total: filtered.length,
    };
}

export function computeSkillPoolStats(all: Question[]): SkillPoolStats {
    const difficultyCounts: Record<string, number> = { Kolay: 0, Orta: 0, Zor: 0 };
    const classCounts: Record<string, number> = {};
    const courseCounts: Record<string, number> = {};
    const skillAreas = new Set<string>();

    for (const q of all) {
        const difficulty = String(q.difficulty || 'Orta');
        difficultyCounts[difficulty] = (difficultyCounts[difficulty] || 0) + 1;

        if (q.classId) classCounts[String(q.classId)] = (classCounts[String(q.classId)] || 0) + 1;
        if (q.courseId) courseCounts[String(q.courseId)] = (courseCounts[String(q.courseId)] || 0) + 1;
        if (q.skillArea && String(q.skillArea).trim()) skillAreas.add(String(q.skillArea).trim());
    }

    return {
        total: all.length,
        difficultyCounts,
        skillAreas: Array.from(skillAreas).sort((a, b) => a.localeCompare(b, 'tr')),
        classCounts,
        courseCounts,
    };
}

/**
 * Verilen kimlikleri önce `examQuestions` içinde arar, bulunamayanlar için
 * soru bankası (`questions`) koleksiyonuna düşer. Sıralama istek sırasıyla korunur.
 */
export async function fetchQuestionsByIds(adminDb: FirebaseFirestore.Firestore, ids: string[]): Promise<Question[]> {
    const uniqueIds = Array.from(new Set((ids || []).filter(Boolean)));
    if (uniqueIds.length === 0) return [];

    const found = isStaticCurriculumSyncHealthy()
        ? await lookupStaticSkillQuestionsByIds(uniqueIds)
        : new Map<string, Question>();

    const fetchFromCollection = async (collectionName: 'examQuestions' | 'questions', idList: string[]) => {
        for (let i = 0; i < idList.length; i += 30) {
            const chunk = idList.slice(i, i + 30);
            if (chunk.length === 0) continue;
            const refs = chunk.map(id => adminDb.collection(collectionName).doc(id));
            const snaps = await adminDb.getAll(...refs);
            for (const snap of snaps) {
                if (!snap.exists) continue;
                if (found.has(snap.id)) continue;
                found.set(snap.id, { id: snap.id, ...serializeFirestoreData(snap.data()) } as Question);
            }
        }
    };

    const missingFromStatic = uniqueIds.filter(id => !found.has(id));
    if (missingFromStatic.length > 0) {
        await fetchFromCollection('examQuestions', missingFromStatic);
        const missingIds = uniqueIds.filter(id => !found.has(id));
        if (missingIds.length > 0) {
            await fetchFromCollection('questions', missingIds);
        }
    }

    return ids.map(id => found.get(id)).filter((q): q is Question => Boolean(q));
}
