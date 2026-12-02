'use server';

import { db } from '@/lib/firebase';
import {
    collection,
    doc,
    getDoc,
    getDocs,
    limit,
    orderBy,
    query,
    where,
} from 'firebase/firestore';
import fs from 'fs/promises';
import path from 'path';
import type { Course, Question, QuestionBankProgress, TestResult, Unit } from '@/lib/types';

export type DifficultyBreakdown = {
    passed: number;
    attempted: number;
    total: number;
    accuracyPct: number;
};

export type StudentTopicProgressRow = {
    topicId: string;
    topicTitle: string;
    unitId: string;
    unitTitle: string;
    courseId: string;
    courseTitle: string;
    hasOzetContent: boolean;
    hasFlowContent: boolean;
    lesson: {
        studied: boolean;
        completionCount: number;
        lastCompletedAt?: string;
    };
    questionBank: {
        passedTests: number;
        attemptedTests: number;
        totalTests: number;
        totalCorrect: number;
        totalQuestions: number;
        accuracyPct: number;
        qbCompletionPct: number;
        easy: DifficultyBreakdown;
        medium: DifficultyBreakdown;
        hard: DifficultyBreakdown;
    };
    activities: {
        playsCount: number;
        distinctGames: string[];
        totalPoints: number;
    };
    successScore: number;
    masteryLevel: 'master' | 'good' | 'developing' | 'not_started';
};

export type StudentUnitProgressReport = {
    unitId: string;
    unitTitle: string;
    topics: StudentTopicProgressRow[];
    studiedTopics: number;
    totalTopics: number;
    avgSuccessScore: number;
};

export type StudentCourseProgressReport = {
    courseId: string;
    courseTitle: string;
    className: string;
    units: StudentUnitProgressReport[];
    totalTopics: number;
    studiedTopics: number;
    passedTests: number;
    totalTests: number;
    accuracyPct: number;
    totalActivityPlays: number;
    topicsWithActivity: number;
    avgSuccessScore: number;
};

export type StudentLearningMatrixResult = {
    success: boolean;
    error?: string;
    gradeName: string;
    courses: StudentCourseProgressReport[];
};

let MANIFEST_CACHE: { timestamp: number; data: any } | null = null;
const MANIFEST_TTL_MS = 1000 * 60 * 30;
const TOPIC_COUNTS_CACHE = new Map<string, { easy: number; medium: number; hard: number }>();

async function getLoadedManifest(): Promise<any | null> {
    if (MANIFEST_CACHE && Date.now() - MANIFEST_CACHE.timestamp < MANIFEST_TTL_MS) {
        return MANIFEST_CACHE.data;
    }
    try {
        const manifestPath = path.join(process.cwd(), 'public', 'curriculum', 'manifest.json');
        const raw = await fs.readFile(manifestPath, 'utf-8');
        const parsed = JSON.parse(raw);
        MANIFEST_CACHE = { timestamp: Date.now(), data: parsed };
        return parsed;
    } catch {
        return null;
    }
}

async function getFastTopicQuestionCounts(
    topicId: string
): Promise<{ easy: number; medium: number; hard: number }> {
    if (!topicId) return { easy: 0, medium: 0, hard: 0 };
    const cached = TOPIC_COUNTS_CACHE.get(topicId);
    if (cached) return cached;

    const counts = { easy: 0, medium: 0, hard: 0 };
    try {
        const filePath = path.join(process.cwd(), 'public', 'curriculum', 'questions', `${topicId}.json`);
        const raw = await fs.readFile(filePath, 'utf-8');
        const questions = JSON.parse(raw) as Question[];
        const seen = new Set<string>();
        for (const q of questions) {
            const textKey = (q.text || '').trim().toLowerCase();
            const idKey = q.id ? q.id.trim().toLowerCase() : '';
            const uniq = idKey ? `${idKey}_${textKey}` : textKey;
            if (!uniq || seen.has(uniq)) continue;
            seen.add(uniq);

            const diff = (q.difficulty || '').toLowerCase();
            if (diff === 'easy' || diff === 'kolay') counts.easy++;
            else if (diff === 'medium' || diff === 'orta') counts.medium++;
            else if (diff === 'hard' || diff === 'zor') counts.hard++;
        }
    } catch {
        // Dosya yoksa test sayısını 0 olarak bırak (ekstra toplu Firestore okuması yapılmaz)
    }

    TOPIC_COUNTS_CACHE.set(topicId, counts);
    return counts;
}

function normalizeTr(text: string): string {
    return (text || '')
        .toLocaleLowerCase('tr-TR')
        .replace(/[^\p{L}\p{N}\s]/gu, ' ')
        .replace(/\s+/g, ' ')
        .trim();
}

function stripNumberPrefix(title: string): string {
    return (title || '').replace(/^\d+\s*[.)\-]\s*/, '').trim();
}

const GAME_DISPLAY_NAMES: Record<string, string> = {
    'kelime-avi': 'Kelime Avı',
    'Kelime Avı': 'Kelime Avı',
    'eslestirme': 'Eşleştirme',
    'Eşleştirme': 'Eşleştirme',
    'Kavram Eşleştirme': 'Eşleştirme',
    'cumle-olusturma': 'Cümle Ustası',
    'cumle-ustasi': 'Cümle Ustası',
    'Cümle Ustası': 'Cümle Ustası',
    'Cümle Oluşturma': 'Cümle Ustası',
    'kavram-avi': 'Kavram Avı',
    'Kavram Avı': 'Kavram Avı',
    'adam-asmaca': 'Adam Asmaca',
    'Adam Asmaca': 'Adam Asmaca',
    'hedefi-vur': 'Hedefi Vur',
    'Hedefi Vur': 'Hedefi Vur',
    'ilim-hazinesi': 'İlim Hazinesi',
    'ilim': 'İlim Hazinesi',
    'İlim Hazinesi': 'İlim Hazinesi',
    'bil-bakalim': 'Bil Bakalım',
    'Bil Bakalım': 'Bil Bakalım',
    'dogru-yanlis-zinciri': 'D/Y Zinciri',
    'Doğru/Yanlış Zinciri': 'D/Y Zinciri',
    'Seri (Doğru / Yanlış)': 'D/Y Zinciri',
    'milyoner-yarismasi': 'Milyoner',
    'milyoner': 'Milyoner',
    'Milyoner': 'Milyoner',
    'Milyoner Yarışması': 'Milyoner',
    'Kim Milyoner?': 'Milyoner',
    'Kim 1000 Puan İster?': 'Milyoner',
    'balon-avcisi': 'Balon Avcısı',
    'Balon Avcısı': 'Balon Avcısı',
    'dogru-yol-kosucusu': 'Doğru Yol Koşucusu',
    'Doğru Yol Koşucusu': 'Doğru Yol Koşucusu',
    'carkifelek': 'Çarkıfelek',
    'Çarkıfelek': 'Çarkıfelek',
    'kavram-yarismasi': 'Kavram Yarışması',
    'Kavram Yarışması': 'Kavram Yarışması',
    'acik-uclu-cevapla': 'Açık Uçlu',
    'Açık Uçlu Cevapla': 'Açık Uçlu',
    'Açık Uçlu Cevaplama': 'Açık Uçlu',
    'hafiza-kartlari': 'Hafıza Kartları',
    'Hafıza Kartları': 'Hafıza Kartları',
    'yazi-tura': 'Yazı Tura',
    'Yazı Tura': 'Yazı Tura',
};

const NON_GAME_EVENT_TYPES = new Set([
    'Soru Bankası',
    'Ders Tamamlama',
    'Ünite Tamamlama',
    'topic-completion-reward',
    'Deneme',
    'Derece Puanı',
    'Manuel Puan',
    'Hediye Puan',
]);

function summarizeDifficulty(
    diffProgress: Record<string, TestResult> | undefined,
    expectedTestCount: number
): DifficultyBreakdown & { correct: number; questions: number } {
    const entries = Object.values(diffProgress || {}).filter(
        (r) => r && typeof r === 'object' && ('status' in r || 'total' in r)
    );
    const passed = entries.filter((r) => r.status === 'passed').length;
    const attempted = entries.length;
    const total = Math.max(expectedTestCount, attempted);
    const correct = entries.reduce((sum, r) => sum + (Number(r.correct) || 0), 0);
    const questions = entries.reduce((sum, r) => sum + (Number(r.total) || 0), 0);
    const accuracyPct = questions > 0 ? Math.round((correct / questions) * 100) : 0;

    return { passed, attempted, total, accuracyPct, correct, questions };
}

function resolveTimestampString(raw: any): string | undefined {
    if (!raw) return undefined;
    if (typeof raw === 'string') return raw;
    if (typeof raw?.toDate === 'function') return raw.toDate().toISOString();
    if (typeof raw === 'object' && typeof raw.seconds === 'number') {
        return new Date(raw.seconds * 1000).toISOString();
    }
    return undefined;
}

export async function getStudentLearningMatrix(
    userId: string,
    userClass?: string
): Promise<StudentLearningMatrixResult> {
    if (!userId) {
        return { success: false, error: 'Kullanıcı bulunamadı.', gradeName: '', courses: [] };
    }

    try {
        const gradeMatch = userClass?.match(/\d+/)?.[0] || '';
        const cleanClassPrefix = userClass ? userClass.split(' - ')[0].trim() : '';
        const targetGrade = gradeMatch || cleanClassPrefix;

        const manifest = await getLoadedManifest();
        let rawCourses: any[] = [];
        let resolvedGradeName = targetGrade ? `${targetGrade}. Sınıf` : 'Tüm Dersler';

        if (manifest?.classGroups && Array.isArray(manifest.classGroups)) {
            const matchedGroup = manifest.classGroups.find(
                (g: any) =>
                    (gradeMatch && String(g.name) === gradeMatch) ||
                    (cleanClassPrefix && String(g.name) === cleanClassPrefix)
            );
            if (matchedGroup?.courses?.length > 0) {
                rawCourses = matchedGroup.courses.map((c: any) => ({
                    ...c,
                    className: `${matchedGroup.name}. Sınıf`,
                }));
                resolvedGradeName = `${matchedGroup.name}. Sınıf`;
            } else if (!targetGrade) {
                rawCourses = manifest.classGroups.flatMap((g: any) =>
                    (g.courses || []).map((c: any) => ({
                        ...c,
                        className: `${g.name}. Sınıf`,
                    }))
                );
            }
        }

        // Manifest'te bulunamadıysa Firestore fallback
        if (rawCourses.length === 0) {
            let classId = '';
            if (cleanClassPrefix) {
                const classSnap = await getDocs(
                    query(collection(db, 'classes'), where('name', '==', cleanClassPrefix))
                );
                if (!classSnap.empty) classId = classSnap.docs[0].id;
            }
            const courseQuery = classId
                ? query(collection(db, 'courses'), where('classId', '==', classId), orderBy('title', 'asc'))
                : query(collection(db, 'courses'), orderBy('title', 'asc'));
            const courseDocs = await getDocs(courseQuery);
            for (const cDoc of courseDocs.docs) {
                const cData = { id: cDoc.id, ...cDoc.data() } as Course;
                const uSnap = await getDocs(
                    query(collection(db, `courses/${cDoc.id}/units`), orderBy('title', 'asc'))
                );
                const units = [];
                for (const uDoc of uSnap.docs) {
                    const uData = { id: uDoc.id, ...uDoc.data() } as Unit;
                    const tSnap = await getDocs(
                        query(
                            collection(db, `courses/${cDoc.id}/units/${uDoc.id}/topics`),
                            orderBy('title', 'asc')
                        )
                    );
                    const topics = tSnap.docs.map((t) => ({ id: t.id, ...t.data() } as any));
                    units.push({ ...uData, topics });
                }
                rawCourses.push({ ...cData, units, className: resolvedGradeName });
            }
        }

        // Öğrenci verilerini paralel olarak çek
        const [userSnap, missionProgressSnap, scoreEventsSnap, ...courseProgressSnaps] =
            await Promise.all([
                getDoc(doc(db, 'users', userId)),
                getDoc(doc(db, 'userProgress', userId)),
                getDocs(query(collection(db, 'scoreEvents'), where('userId', '==', userId), limit(500))),
                ...rawCourses.flatMap((c) => [
                    getDoc(doc(db, 'users', userId, 'progress', c.id)),
                    getDoc(doc(db, 'users', userId, 'questionBankProgress', c.id)),
                ]),
            ]);

        const userData = userSnap.exists() ? userSnap.data() : {};
        const completedTopicsSet = new Set<string>(userData?.completedTopics || []);
        const userTopicCounts: Record<string, number> = userData?.topicCompletionCounts || {};
        const missionProgressData: Record<string, any> = missionProgressSnap.exists()
            ? missionProgressSnap.data()
            : {};

        // Konu listesi için eşleştirme haritası hazırla
        const allTopicsMeta: Array<{
            id: string;
            strippedNorm: string;
            fullNorm: string;
            courseTitleNorm: string;
        }> = [];
        for (const c of rawCourses) {
            const cNorm = normalizeTr(c.title || '');
            for (const u of c.units || []) {
                for (const t of u.topics || []) {
                    if (t.isPublished === false) continue;
                    const fullNorm = normalizeTr(t.title || '');
                    const strippedNorm = normalizeTr(stripNumberPrefix(t.title || ''));
                    allTopicsMeta.push({
                        id: t.id,
                        fullNorm,
                        strippedNorm: strippedNorm.length >= 4 ? strippedNorm : fullNorm,
                        courseTitleNorm: cNorm,
                    });
                }
            }
        }

        const topicIdSet = new Set(allTopicsMeta.map((t) => t.id));
        const lessonEventCounts = new Map<string, number>();
        const gameEventsByTopic = new Map<
            string,
            { playsCount: number; games: Set<string>; totalPoints: number }
        >();

        const resolveTopicIdForEvent = (ev: any): string | null => {
            const directTopicId = ev.topicId ? String(ev.topicId) : '';
            if (directTopicId && topicIdSet.has(directTopicId)) return directTopicId;

            const contextStr = String(ev.context || '');
            if (contextStr && topicIdSet.has(contextStr)) return contextStr;

            const normContext = normalizeTr(contextStr);
            if (!normContext) return null;

            // En uzun/spesifik konu adından başlayarak eşleştir
            const sortedCandidates = [...allTopicsMeta].sort(
                (a, b) => b.strippedNorm.length - a.strippedNorm.length
            );
            for (const meta of sortedCandidates) {
                if (meta.strippedNorm.length >= 4 && normContext.includes(meta.strippedNorm)) {
                    return meta.id;
                }
            }
            return null;
        };

        scoreEventsSnap.docs.forEach((d) => {
            const ev = d.data();
            const rawType = String(ev.gameType || ev.gameId || '').trim();
            if (!rawType) return;
            if (rawType.startsWith('smartboard_') || rawType.toLowerCase().startsWith('elifba')) {
                return;
            }

            const matchedTopicId = resolveTopicIdForEvent(ev);
            if (!matchedTopicId) return;

            if (rawType === 'Ders Tamamlama' || rawType === 'Ünite Tamamlama') {
                lessonEventCounts.set(matchedTopicId, (lessonEventCounts.get(matchedTopicId) || 0) + 1);
                return;
            }

            if (NON_GAME_EVENT_TYPES.has(rawType)) {
                return;
            }

            const gameDisplayName =
                GAME_DISPLAY_NAMES[String(ev.gameId || '')] ||
                GAME_DISPLAY_NAMES[rawType] ||
                rawType;

            const current = gameEventsByTopic.get(matchedTopicId) || {
                playsCount: 0,
                games: new Set<string>(),
                totalPoints: 0,
            };
            current.playsCount += 1;
            if (gameDisplayName) current.games.add(gameDisplayName);
            current.totalPoints += Number(ev.points) || 0;
            gameEventsByTopic.set(matchedTopicId, current);
        });

        // Tüm konuların test sayılarını hızlıca dosya sisteminden çek
        const allQuestionCountEntries = await Promise.all(
            allTopicsMeta.map(async (meta) => ({
                id: meta.id,
                counts: await getFastTopicQuestionCounts(meta.id),
            }))
        );
        const questionCountMap = new Map(allQuestionCountEntries.map((e) => [e.id, e.counts]));

        // Ders bazında rapor oluştur
        const courseReports: StudentCourseProgressReport[] = [];

        for (let cIdx = 0; cIdx < rawCourses.length; cIdx++) {
            const course = rawCourses[cIdx];
            const lessonSnap = courseProgressSnaps[cIdx * 2];
            const qbSnap = courseProgressSnaps[cIdx * 2 + 1];
            const courseProgressRaw: Record<string, any> = lessonSnap?.exists() ? lessonSnap.data() : {};
            const qbProgressRaw: QuestionBankProgress = qbSnap?.exists()
                ? (qbSnap.data() as QuestionBankProgress)
                : {};

            const sortedUnits = [...(course.units || [])].sort((a: any, b: any) =>
                (a.title || '').localeCompare(b.title || '', 'tr', { numeric: true })
            );

            const unitReports: StudentUnitProgressReport[] = [];

            for (const unit of sortedUnits) {
                const sortedTopics = [...(unit.topics || [])]
                    .filter((t: any) => t.isPublished !== false)
                    .sort((a: any, b: any) =>
                        (a.title || '').localeCompare(b.title || '', 'tr', { numeric: true })
                    );

                if (sortedTopics.length === 0) continue;

                const topicRows: StudentTopicProgressRow[] = [];

                for (const topic of sortedTopics) {
                    const topicId = topic.id;
                    const courseTopicEntry = courseProgressRaw?.[topicId] || {};
                    const missionEntry = missionProgressData?.[topicId] || {};

                    const completionCount = Math.max(
                        Number(courseTopicEntry?.completionCount) || 0,
                        Number(missionEntry?.completionCount) || 0,
                        Number(userTopicCounts?.[topicId]) || 0,
                        lessonEventCounts.get(topicId) || 0,
                        completedTopicsSet.has(topicId) ? 1 : 0
                    );
                    const studied = completionCount > 0 || Boolean(missionEntry?.completed);
                    const lastCompletedAt =
                        resolveTimestampString(courseTopicEntry?.lastCompleted) ||
                        resolveTimestampString(missionEntry?.lastCompletedAt) ||
                        resolveTimestampString(missionEntry?.lastCompleted);

                    // Soru Bankası verisi (progress ve questionBankProgress birleştirilir)
                    const qbMergedTopic = {
                        ...(courseTopicEntry || {}),
                        ...(qbProgressRaw?.[topicId] || {}),
                    };
                    const qCounts = questionCountMap.get(topicId) || { easy: 0, medium: 0, hard: 0 };
                    const easy = summarizeDifficulty(qbMergedTopic.easy, Math.ceil((qCounts.easy || 0) / 10));
                    const medium = summarizeDifficulty(
                        qbMergedTopic.medium,
                        Math.ceil((qCounts.medium || 0) / 10)
                    );
                    const hard = summarizeDifficulty(qbMergedTopic.hard, Math.ceil((qCounts.hard || 0) / 10));

                    const passedTests = easy.passed + medium.passed + hard.passed;
                    const attemptedTests = easy.attempted + medium.attempted + hard.attempted;
                    const totalTests = easy.total + medium.total + hard.total;
                    const totalCorrect = easy.correct + medium.correct + hard.correct;
                    const totalQuestions = easy.questions + medium.questions + hard.questions;
                    const accuracyPct =
                        totalQuestions > 0 ? Math.round((totalCorrect / totalQuestions) * 100) : 0;
                    const qbCompletionPct =
                        totalTests > 0 ? Math.min(100, Math.round((passedTests / totalTests) * 100)) : 0;

                    // Etkinlik / Oyunlar
                    const gameInfo = gameEventsByTopic.get(topicId);
                    const playsCount = gameInfo?.playsCount || 0;
                    const distinctGames = gameInfo ? Array.from(gameInfo.games) : [];
                    const totalGamePoints = gameInfo?.totalPoints || 0;

                    // Genel Başarı Puanı (0-100)
                    let successScore = 0;
                    const activityRatio = Math.min(distinctGames.length, 3) / 3;
                    if (totalTests > 0) {
                        const lessonPts = studied ? 30 : 0;
                        const qbPts =
                            passedTests > 0
                                ? Math.round((passedTests / totalTests) * 30 + (accuracyPct / 100) * 15)
                                : attemptedTests > 0
                                  ? Math.round((accuracyPct / 100) * 15)
                                  : 0;
                        const gamePts = Math.round(activityRatio * 25);
                        successScore = Math.min(100, lessonPts + qbPts + gamePts);
                    } else {
                        const lessonPts = studied ? 55 : 0;
                        const gamePts = Math.round(activityRatio * 45);
                        successScore = Math.min(100, lessonPts + gamePts);
                    }

                    const masteryLevel: StudentTopicProgressRow['masteryLevel'] =
                        successScore >= 80
                            ? 'master'
                            : successScore >= 50
                              ? 'good'
                              : successScore > 0
                                ? 'developing'
                                : 'not_started';

                    topicRows.push({
                        topicId,
                        topicTitle: topic.title,
                        unitId: unit.id,
                        unitTitle: unit.title,
                        courseId: course.id,
                        courseTitle: course.title,
                        hasOzetContent: Boolean(topic.hasOzetContent),
                        hasFlowContent: topic.hasFlowContent !== false,
                        lesson: {
                            studied,
                            completionCount,
                            lastCompletedAt,
                        },
                        questionBank: {
                            passedTests,
                            attemptedTests,
                            totalTests,
                            totalCorrect,
                            totalQuestions,
                            accuracyPct,
                            qbCompletionPct,
                            easy: {
                                passed: easy.passed,
                                attempted: easy.attempted,
                                total: easy.total,
                                accuracyPct: easy.accuracyPct,
                            },
                            medium: {
                                passed: medium.passed,
                                attempted: medium.attempted,
                                total: medium.total,
                                accuracyPct: medium.accuracyPct,
                            },
                            hard: {
                                passed: hard.passed,
                                attempted: hard.attempted,
                                total: hard.total,
                                accuracyPct: hard.accuracyPct,
                            },
                        },
                        activities: {
                            playsCount,
                            distinctGames,
                            totalPoints: totalGamePoints,
                        },
                        successScore,
                        masteryLevel,
                    });
                }

                const unitStudied = topicRows.filter((r) => r.lesson.studied).length;
                const unitAvg =
                    topicRows.length > 0
                        ? Math.round(
                              topicRows.reduce((s, r) => s + r.successScore, 0) / topicRows.length
                          )
                        : 0;

                unitReports.push({
                    unitId: unit.id,
                    unitTitle: unit.title,
                    topics: topicRows,
                    studiedTopics: unitStudied,
                    totalTopics: topicRows.length,
                    avgSuccessScore: unitAvg,
                });
            }

            const allCourseTopics = unitReports.flatMap((u) => u.topics);
            const totalTopics = allCourseTopics.length;
            const studiedTopics = allCourseTopics.filter((t) => t.lesson.studied).length;
            const passedTests = allCourseTopics.reduce(
                (s, t) => s + t.questionBank.passedTests,
                0
            );
            const totalTests = allCourseTopics.reduce((s, t) => s + t.questionBank.totalTests, 0);
            const sumCorrect = allCourseTopics.reduce(
                (s, t) => s + t.questionBank.totalCorrect,
                0
            );
            const sumQuestions = allCourseTopics.reduce(
                (s, t) => s + t.questionBank.totalQuestions,
                0
            );
            const accuracyPct = sumQuestions > 0 ? Math.round((sumCorrect / sumQuestions) * 100) : 0;
            const totalActivityPlays = allCourseTopics.reduce(
                (s, t) => s + t.activities.playsCount,
                0
            );
            const topicsWithActivity = allCourseTopics.filter(
                (t) => t.activities.playsCount > 0
            ).length;
            const avgSuccessScore =
                totalTopics > 0
                    ? Math.round(
                          allCourseTopics.reduce((s, t) => s + t.successScore, 0) / totalTopics
                      )
                    : 0;

            courseReports.push({
                courseId: course.id,
                courseTitle: course.title,
                className: course.className || resolvedGradeName,
                units: unitReports,
                totalTopics,
                studiedTopics,
                passedTests,
                totalTests,
                accuracyPct,
                totalActivityPlays,
                topicsWithActivity,
                avgSuccessScore,
            });
        }

        return {
            success: true,
            gradeName: resolvedGradeName,
            courses: courseReports,
        };
    } catch (error: any) {
        console.error('Error building student learning matrix:', error);
        return {
            success: false,
            error: 'Gelişim tablosu yüklenirken bir hata oluştu.',
            gradeName: '',
            courses: [],
        };
    }
}
