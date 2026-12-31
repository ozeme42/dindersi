'use server';

import { revalidatePath } from 'next/cache';
import { FieldValue } from 'firebase-admin/firestore';
import { getAdminDb } from '@/lib/firebase-admin';
import type { Course, Topic, Question, QuestionBankProgress, TestResult, QuestionBankStats } from '@/lib/types';
import { getQuestionsFromBank } from '@/lib/quiz-actions';
import {
  ensureContainerCurriculumFresh,
  readCurriculumJsonCached,
  readCurriculumManifestCached,
} from '@/lib/live-curriculum-sync';

// In-memory caches (0ms reads in steady state, cleared on curriculum updates)
const QUESTION_COUNTS_CACHE = new Map<string, { easy: number; medium: number; hard: number }>();
const LEADERBOARD_CACHE = new Map<string, { at: number; data: { rank: number; total: number } }>();
const LEADERBOARD_CACHE_TTL_MS = 2 * 60_000;

export async function clearQuestionBankCache() {
  QUESTION_COUNTS_CACHE.clear();
  LEADERBOARD_CACHE.clear();
}

async function getLoadedSbManifest(): Promise<any | null> {
  await ensureContainerCurriculumFresh();
  return readCurriculumManifestCached();
}

// 1. DERS BİLGİLERİNİ GETİR (Statik manifest öncelikli, Admin SDK yedekli)
export async function getCourseForSoruBankasi(courseId: string): Promise<{ course: (Course & { units: { id: string; title: string; topics: { id: string; title: string; }[] }[] }) | null, error?: string }> {
  try {
    let courseData: any = null;
    try {
      const manifest = await getLoadedSbManifest();
      if (manifest) {
        for (const group of manifest.classGroups || []) {
          const found = group.courses?.find((c: any) => c.id === courseId);
          if (found) {
            courseData = found;
            break;
          }
        }
      }
    } catch (e) {
      console.warn("Manifest read error in getCourseForSoruBankasi:", e);
    }

    // Firestore fallback (yalnızca manifestte yoksa, Admin SDK + minimal alanlar)
    if (!courseData) {
      const adminDb = getAdminDb();
      const courseRef = adminDb.collection('courses').doc(courseId);
      const courseDoc = await courseRef.get();
      if (courseDoc.exists) {
        const c = { id: courseDoc.id, ...courseDoc.data() } as any;
        const unitsSnap = await courseRef.collection('units').select('title', 'order').get();
        const units = await Promise.all(unitsSnap.docs.map(async (uDoc) => {
          const uData = { id: uDoc.id, ...(uDoc.data() as any) };
          const topicsSnap = await courseRef.collection('units').doc(uDoc.id).collection('topics').select('title', 'order').get();
          const topics = topicsSnap.docs.map(t => ({ id: t.id, ...(t.data() as any) }));
          topics.sort((a: any, b: any) => (a.title || '').localeCompare(b.title || '', 'tr', { numeric: true }));
          return { ...uData, topics };
        }));
        units.sort((a: any, b: any) => (a.title || '').localeCompare(b.title || '', 'tr', { numeric: true }));
        courseData = { ...c, units };
      }
    }

    if (!courseData) {
      return { course: null, error: 'Ders bulunamadı.' };
    }

    return { course: JSON.parse(JSON.stringify(courseData)) };
  } catch (e: any) {
    console.error("Error getting course for Soru Bankasi: ", e);
    return { course: null, error: 'Ders bilgileri alınamadı.' };
  }
}

// 2. İLERLEMEYİ GETİR (Admin SDK, tek getAll çağrısı)
export async function getQuestionBankProgress(courseId: string, userId: string): Promise<QuestionBankProgress> {
  if (!courseId || !userId) return {};
  try {
    const adminDb = getAdminDb();
    const userRef = adminDb.collection('users').doc(userId);
    const [qbSnap, legSnap] = await adminDb.getAll(
      userRef.collection('questionBankProgress').doc(courseId),
      userRef.collection('progress').doc(courseId)
    );

    const qbData = qbSnap.exists ? (qbSnap.data() as QuestionBankProgress) : {};
    const legData = legSnap.exists ? (legSnap.data() as QuestionBankProgress) : {};

    const merged: any = { ...legData, ...qbData };
    const allKeys = new Set([...Object.keys(legData || {}), ...Object.keys(qbData || {})]);
    allKeys.forEach((k) => {
      merged[k] = {
        ...((legData as any)[k] || {}),
        ...((qbData as any)[k] || {})
      };
    });

    return JSON.parse(JSON.stringify(merged)) as QuestionBankProgress;
  } catch (error) {
    console.error("Error fetching question bank progress:", error);
    return {};
  }
}

function deduplicateQuestions(raw: Question[]): Question[] {
  const seen = new Set<string>();
  return raw.filter(q => {
    const textKey = (q.text || '').trim().toLowerCase();
    const idKey = q.id ? q.id.trim().toLowerCase() : '';
    const key = idKey ? `${idKey}_${textKey}` : textKey;
    if (!key || seen.has(key)) return false;
    seen.add(key);
    return true;
  });
}

// 3. TEST İÇİN SORULARI GETİR (statik dosya mtime önbellekli)
export async function getQuestionsForTest(topicId: string, difficulty: 'Kolay' | 'Orta' | 'Zor', testIndex: number): Promise<{ questions: Question[], totalTests?: number, error?: string }> {
  try {
    let allQuestions: Question[] = [];
    const staticQuestions = await readCurriculumJsonCached<Question[]>(`questions/${topicId}.json`);
    if (Array.isArray(staticQuestions)) {
      allQuestions = staticQuestions;
    } else {
      const result = await getQuestionsFromBank({
        topicId: topicId,
        difficulty: [difficulty],
        questionCount: 500,
        isStatic: true,
      });
      if (result.questions) {
        allQuestions = result.questions as Question[];
      }
    }

    allQuestions = deduplicateQuestions(allQuestions);

    const diffMap: Record<string, string[]> = {
      'Kolay': ['kolay', 'easy'],
      'Orta': ['orta', 'medium'],
      'Zor': ['zor', 'hard']
    };
    const targets = diffMap[difficulty] || [difficulty.toLowerCase()];
    const filtered = allQuestions.filter(q => {
      const d = (q.difficulty || '').toLowerCase();
      return targets.includes(d);
    });

    filtered.sort((a, b) => {
      const keyA = a.id || a.text || '';
      const keyB = b.id || b.text || '';
      return keyA.localeCompare(keyB, 'tr');
    });

    const totalTests = Math.max(1, Math.ceil(filtered.length / 10));
    const startIndex = testIndex * 10;
    const endIndex = startIndex + 10;

    if (filtered.length === 0) {
      return { questions: [], totalTests: 0, error: 'Bu seviyede yeterli soru bulunamadı.' };
    }

    const selectedQuestions = filtered.slice(startIndex, endIndex);
    if (selectedQuestions.length === 0) {
      return { questions: [], totalTests, error: 'Bu test için yeterli soru bulunamadı.' };
    }

    const questionsWithShuffledOptions = selectedQuestions.map(question => {
      if ((question.type === 'Çoktan Seçmeli' || question.type === 'Boşluk Doldurma') && question.options) {
        const shuffledOptions = [...question.options].sort(() => Math.random() - 0.5);
        return { ...question, options: shuffledOptions };
      }
      return question;
    });

    return { questions: JSON.parse(JSON.stringify(questionsWithShuffledOptions)), totalTests };

  } catch (e: any) {
    console.error("Error getting questions for test:", e);
    return { questions: [], error: 'Sorular yüklenirken bir hata oluştu.' };
  }
}

// 4. SORU SAYILARINI GETİR (statik dosya + RAM önbellek, Admin SDK yedek)
export async function getQuestionCounts(topicId: string): Promise<{ easy: number, medium: number, hard: number } | null> {
  if (!topicId) return null;

  const cached = QUESTION_COUNTS_CACHE.get(topicId);
  if (cached) {
    return { easy: cached.easy, medium: cached.medium, hard: cached.hard };
  }

  await ensureContainerCurriculumFresh();

  const counts = { easy: 0, medium: 0, hard: 0 };
  const staticQuestions = await readCurriculumJsonCached<Question[]>(`questions/${topicId}.json`);
  if (Array.isArray(staticQuestions)) {
    const questions = deduplicateQuestions(staticQuestions);
    questions.forEach(question => {
      const d = question.difficulty?.toLowerCase();
      if (d === 'kolay' || d === 'easy') counts.easy++;
      else if (d === 'orta' || d === 'medium') counts.medium++;
      else if (d === 'zor' || d === 'hard') counts.hard++;
    });
  }

  if (counts.easy === 0 && counts.medium === 0 && counts.hard === 0) {
    try {
      const adminDb = getAdminDb();
      const qSnap = await adminDb
        .collection('questions')
        .where('topicId', '==', topicId)
        .select('difficulty', 'text', 'id')
        .get();
      const questions = deduplicateQuestions(qSnap.docs.map(d => d.data() as Question));
      questions.forEach(q => {
        const diff = (q.difficulty || '').toLowerCase();
        if (diff === 'easy' || diff === 'kolay') counts.easy++;
        else if (diff === 'medium' || diff === 'orta') counts.medium++;
        else if (diff === 'hard' || diff === 'zor') counts.hard++;
      });
    } catch (dbErr) {
      console.warn(`Firestore question count fetch failed for topic ${topicId}:`, dbErr);
    }
  }

  // Dosya mevcut değilse boş sonucu cache'lemeyip tekrar denenebilir bırak
  if (counts.easy + counts.medium + counts.hard > 0 || staticQuestions) {
    QUESTION_COUNTS_CACHE.set(topicId, { ...counts });
  }
  return counts;
}

// 5. İLERLEMEYİ VE PUANI KAYDET (Admin SDK batch, güvenli ve suiistimale kapalı)
export async function updateTopicTestProgress(
  userId: string,
  courseId: string,
  topicId: string,
  difficultyKey: 'easy' | 'medium' | 'hard',
  testIndex: number,
  result: TestResult,
  solvedQuestionIds?: string[],
  extraData?: {
    isTopicCompleted?: boolean;
    topicTitle?: string;
    courseTitle?: string;
  }
): Promise<{ success: boolean; error?: string }> {
  try {
    if (!userId || !courseId || !topicId) {
      return { success: false, error: 'Eksik parametre' };
    }

    const adminDb = getAdminDb();
    const userRef = adminDb.collection('users').doc(userId);
    const progressRef = userRef.collection('questionBankProgress').doc(courseId);
    const userProgressRef = userRef.collection('progress').doc(courseId);

    // Kullanıcı ve ilerleme verilerini tek getAll çağrısıyla oku
    const [progressSnap, userSnap] = await adminDb.getAll(progressRef, userRef);

    const existingProgress = progressSnap.exists ? (progressSnap.data() as QuestionBankProgress) : {};
    const existingTest: any = (existingProgress as any)?.[topicId]?.[difficultyKey]?.[testIndex];
    const wasAlreadyPassed = existingTest?.status === 'passed';

    // Cooldown / Anti-spam: Aynı test 3 saniye içinde tekrar gönderilirse yoksay
    if (existingTest?.updatedAt || existingTest?.date) {
      const lastUpdate = new Date(existingTest.updatedAt || existingTest.date).getTime();
      if (Date.now() - lastUpdate < 3000) {
        return { success: false, error: 'Kayıt çok hızlı tekrarlandı. Birkaç saniye sonra tekrar dene.' };
      }
    }

    const safeResult: any = JSON.parse(JSON.stringify(result));
    safeResult.updatedAt = new Date().toISOString();

    // Daha önce geçilmiş bir test, sonraki başarısız bir denemede asla 'failed' yapılmaz!
    if (wasAlreadyPassed) {
      safeResult.status = 'passed';
    }

    // 1. Test puanı: Sadece ilk geçişte verilir (maks 1000)
    let testScoreToAward = 0;
    if (result.status === 'passed' && !wasAlreadyPassed) {
      testScoreToAward = Math.min(Math.max(0, Number(result.score) || 0), 1000);
    }
    safeResult.score = testScoreToAward;

    // 2. Konu Tamamlama Bonusu (+10.000), ömür boyu yalnızca 1 kez
    const userData = userSnap.exists ? (userSnap.data() as any) : {};
    const completedTopics: string[] = userData?.completedTopics || [];
    const isTopicAlreadyCompleted = completedTopics.includes(topicId);

    let topicBonusToAward = 0;
    let markTopicCompleted = false;

    if (extraData?.isTopicCompleted && !isTopicAlreadyCompleted && (result.status === 'passed' || wasAlreadyPassed)) {
      topicBonusToAward = 10000;
      markTopicCompleted = true;
    }

    const totalPointsToAward = testScoreToAward + topicBonusToAward;

    const batch = adminDb.batch();

    // 1. İlerleme Kaydı (questionBankProgress)
    batch.set(progressRef, {
      [topicId]: {
        [difficultyKey]: {
          [testIndex]: safeResult
        }
      }
    }, { merge: true });

    // 1b. Dual write to users/{uid}/progress/{courseId}
    batch.set(userProgressRef, {
      [topicId]: {
        [difficultyKey]: {
          [testIndex]: safeResult
        }
      }
    }, { merge: true });

    // 2. Puan ve Kullanıcı Güncelleme
    const userUpdates: Record<string, any> = {};
    if (totalPointsToAward > 0) {
      userUpdates.score = FieldValue.increment(totalPointsToAward);
    }

    if (result.status === 'passed' && !wasAlreadyPassed) {
      const testId = `${topicId}_${difficultyKey}_${testIndex}`;
      userUpdates.completedTests = FieldValue.arrayUnion(testId);
      userUpdates[`topicCompletionCounts.${topicId}`] = FieldValue.increment(1);
    }

    if (markTopicCompleted) {
      userUpdates.completedTopics = FieldValue.arrayUnion(topicId);
    }

    if (Object.keys(userUpdates).length > 0) {
      batch.set(userRef, userUpdates, { merge: true });
    }

    // 3. Puan Hareketi Kayıtları (Log)
    if (testScoreToAward > 0) {
      const eventRef = adminDb.collection('scoreEvents').doc();
      batch.set(eventRef, {
        userId: userId,
        points: testScoreToAward,
        timestamp: FieldValue.serverTimestamp(),
        gameType: 'Soru Bankası',
        context: `${extraData?.topicTitle || topicId} - ${difficultyKey} - Test ${testIndex + 1}`,
        completed: true
      });
    }

    if (topicBonusToAward > 0) {
      const bonusEventRef = adminDb.collection('scoreEvents').doc();
      batch.set(bonusEventRef, {
        userId: userId,
        points: topicBonusToAward,
        timestamp: FieldValue.serverTimestamp(),
        gameType: 'Soru Bankası',
        context: `${extraData?.topicTitle || topicId} - Konu Tamamlama Bonusu`,
        completed: true
      });
    }

    // 4. Çözülen (doğru bilinen) soruları havuza ekle
    if (solvedQuestionIds && solvedQuestionIds.length > 0) {
      const solvedRef = userRef.collection('questionBankProgress').doc('solved');
      batch.set(solvedRef, {
        ids: FieldValue.arrayUnion(...solvedQuestionIds)
      }, { merge: true });
    }

    await batch.commit();

    // İlerleme değişti: sıralama önbelleğini temizle
    LEADERBOARD_CACHE.clear();

    revalidatePath(`/student/soru-bankasi/${courseId}`);
    revalidatePath('/student/soru-bankasi');
    revalidatePath('/student/ders');

    return { success: true };
  } catch (e: any) {
    console.error("Error updating test progress:", e);
    return { success: false, error: 'İlerleme kaydedilirken bir hata oluştu.' };
  }
}

// 6. PUAN GÖNDER (Yedek olarak bırakıldı, Admin SDK)
export async function submitSoruBankasiScore(userId: string, score: number, context: string): Promise<{ success: boolean; error?: string }> {
  if (!userId || score <= 0) return { success: true };

  try {
    const adminDb = getAdminDb();
    const attemptsQuery = adminDb
      .collection('scoreEvents')
      .where('userId', '==', userId)
      .where('gameType', '==', 'Soru Bankası')
      .where('context', '==', context);
    const attemptsSnapshot = await attemptsQuery.count().get();
    const attemptCount = attemptsSnapshot.data().count;

    if (attemptCount >= 10) {
      return { success: false, error: "Puan limiti aşıldı." };
    }

    const safeScore = Math.min(Math.max(0, score), 1000);
    const batch = adminDb.batch();
    const userRef = adminDb.collection('users').doc(userId);

    batch.set(userRef, { score: FieldValue.increment(safeScore) }, { merge: true });

    const eventRef = adminDb.collection('scoreEvents').doc();
    batch.set(eventRef, {
      userId: userId,
      points: safeScore,
      timestamp: FieldValue.serverTimestamp(),
      gameType: 'Soru Bankası',
      context: context,
      attemptNumber: attemptCount + 1,
    });

    await batch.commit();
    return { success: true };
  } catch (error: any) {
    console.error("Error submitting Soru Bankasi score:", error);
    return { success: false, error: "Skor kaydedilirken bir hata oluştu." };
  }
}

// 7. SINIF SIRALAMASI (istek üzerine çağrılır; Admin SDK toplu okuma + 2 dk önbellek)
export async function getCourseLeaderboard(courseId: string, studentClass: string, studentId: string): Promise<{ rank: number; total: number; error?: string }> {
  if (!courseId || !studentClass || !studentId) {
    return { rank: 0, total: 0 };
  }
  const cacheKey = `${courseId}|${studentClass}|${studentId}`;
  const cached = LEADERBOARD_CACHE.get(cacheKey);
  if (cached && Date.now() - cached.at < LEADERBOARD_CACHE_TTL_MS) {
    return cached.data;
  }

  try {
    const adminDb = getAdminDb();
    const studentSnapshot = await adminDb
      .collection('users')
      .where('class', '==', studentClass)
      .where('role', '==', 'student')
      .select()
      .get();
    const studentIds = studentSnapshot.docs.map(doc => doc.id);
    const totalStudents = studentIds.length;

    if (totalStudents === 0) {
      return { rank: 0, total: 0 };
    }

    // Tüm öğrencilerin iki ilerleme belgesini parçalı getAll ile toplu oku
    const studentScores: Array<{ uid: string; score: number }> = [];
    const CHUNK = 150;
    for (let i = 0; i < studentIds.length; i += CHUNK) {
      const chunk = studentIds.slice(i, i + CHUNK);
      const refs = chunk.flatMap(uid => {
        const userRef = adminDb.collection('users').doc(uid);
        return [
          userRef.collection('questionBankProgress').doc(courseId),
          userRef.collection('progress').doc(courseId),
        ];
      });
      const snaps = await adminDb.getAll(...refs);
      chunk.forEach((uid, idx) => {
        const qbSnap = snaps[idx * 2];
        const legSnap = snaps[idx * 2 + 1];
        const qbData = qbSnap?.exists ? (qbSnap.data() as any) : {};
        const legData = legSnap?.exists ? (legSnap.data() as any) : {};
        const merged = mergeProgressData(legData, qbData);
        let totalScore = 0;
        Object.values(merged as Record<string, any>).forEach((topicProgress: any) => {
          if (!topicProgress || typeof topicProgress !== 'object') return;
          const allTestResults: TestResult[] = [
            ...(Object.values((topicProgress.easy || {}) as Record<string, TestResult>)),
            ...(Object.values((topicProgress.medium || {}) as Record<string, TestResult>)),
            ...(Object.values((topicProgress.hard || {}) as Record<string, TestResult>)),
          ];
          totalScore += allTestResults.reduce((sum, res) => sum + (Number(res?.score) || 0), 0);
        });
        studentScores.push({ uid, score: totalScore });
      });
    }

    studentScores.sort((a, b) => b.score - a.score);
    const rank = studentScores.findIndex(s => s.uid === studentId) + 1;
    const data = { rank, total: totalStudents };
    LEADERBOARD_CACHE.set(cacheKey, { at: Date.now(), data });
    return data;

  } catch (e: any) {
    console.error("Error getting course leaderboard:", e);
    return { rank: 0, total: 0, error: "Sıralama alınamadı." };
  }
}

export type SoruBankasiOverviewCourse = {
  id: string;
  title: string;
  className?: string;
  displayTitle?: string;
  lessonProgress?: number;
  questionBankProgress?: number;
  topicsCount?: number;
  completedTopicsCount?: number;
  passedTests?: number;
  totalQuestionBankTests?: number;
};

export type SoruBankasiCoursePageData = {
  success: boolean;
  course?: any;
  progress?: QuestionBankProgress;
  testCounts?: { [topicId: string]: { easy: number; medium: number; hard: number } };
  error?: string;
};

function mergeProgressData(legacyData: any, qbData: any): QuestionBankProgress {
  const legData = (legacyData || {}) as Record<string, any>;
  const qb = (qbData || {}) as Record<string, any>;
  const merged: Record<string, any> = { ...legData, ...qb };
  const allKeys = new Set([...Object.keys(legData), ...Object.keys(qb)]);
  allKeys.forEach((k) => {
    merged[k] = { ...(legData[k] || {}), ...(qb[k] || {}) };
  });
  return merged as QuestionBankProgress;
}

function countQuestionBankStats(progress: QuestionBankProgress) {
  let passedTests = 0;
  let totalScore = 0;
  Object.values(progress as Record<string, any>).forEach((topicProgress: any) => {
    if (!topicProgress || typeof topicProgress !== 'object') return;
    const allTestResults: TestResult[] = [
      ...(Object.values(topicProgress.easy || {}) as TestResult[]),
      ...(Object.values(topicProgress.medium || {}) as TestResult[]),
      ...(Object.values(topicProgress.hard || {}) as TestResult[])
    ];
    passedTests += allTestResults.filter(r => r?.status === 'passed').length;
    totalScore += allTestResults.reduce((sum, res) => sum + (Number(res?.score) || 0), 0);
  });
  return { passedTests, totalScore };
}

/**
 * Soru Bankası ders sayfası için ders + ilerleme + soru sayılarını tek sunucu
 * çağrısında döner. İstemci Firestore okuması yapılmaz; soru sayıları statik
 * dosyalardan önbellekle hesaplanır.
 */
export async function getSoruBankasiCoursePageAction(
  courseId: string,
  userId: string
): Promise<SoruBankasiCoursePageData> {
  if (!courseId) return { success: false, error: 'Ders bulunamadı.' };
  try {
    await ensureContainerCurriculumFresh();
    const [courseResult, progress] = await Promise.all([
      getCourseForSoruBankasi(courseId),
      userId ? getQuestionBankProgress(courseId, userId) : Promise.resolve({} as QuestionBankProgress),
    ]);

    if (!courseResult.course) {
      return { success: false, error: courseResult.error || 'Ders bulunamadı.' };
    }

    const allTopics = (courseResult.course as any).units?.flatMap((u: any) => u.topics || []) || [];
    const counts = await Promise.all(allTopics.map((t: any) => getQuestionCounts(t.id)));
    const testCounts: { [topicId: string]: { easy: number; medium: number; hard: number } } = {};
    allTopics.forEach((t: any, i: number) => {
      const c = counts[i];
      testCounts[t.id] = c
        ? { easy: c.easy || 0, medium: c.medium || 0, hard: c.hard || 0 }
        : { easy: 0, medium: 0, hard: 0 };
    });

    return {
      success: true,
      course: courseResult.course,
      progress,
      testCounts,
    };
  } catch (e) {
    console.error('getSoruBankasiCoursePageAction error:', e);
    return { success: false, error: 'Ders bilgileri yüklenirken bir hata oluştu.' };
  }
}

/**
 * Soru Bankası ana sayfası için tüm ders kartlarını tek sunucu çağrısında döner.
 * İstemci tarafında Firestore okuması yapılmaz; ilerleme belgeleri toplu okunur.
 */
export async function getSoruBankasiOverviewAction(
  userId: string,
  userClass?: string
): Promise<{ success: boolean; courses?: SoruBankasiOverviewCourse[]; error?: string }> {
  if (!userId) return { success: false, error: 'Kullanıcı bulunamadı.', courses: [] };

  try {
    await ensureContainerCurriculumFresh();
    const studentClassName = userClass?.split(' - ')[0]?.trim() || '';
    const studentGrade = studentClassName.replace(/[^0-9]/g, '');

    type Candidate = { id: string; title: string; totalTopics: number; className: string; topicIds: string[] };
    let candidates: Candidate[] = [];

    const manifest = await getLoadedSbManifest();
    if (manifest?.classGroups) {
      const group = manifest.classGroups.find((g: any) =>
        (studentGrade && g.name === studentGrade) ||
        (studentClassName && g.name === studentClassName)
      );
      if (group?.courses?.length) {
        candidates = group.courses.map((c: any) => {
          const topicIds = (c.units || []).flatMap((u: any) => (u.topics || []).map((t: any) => t.id));
          return {
            id: c.id,
            title: c.title,
            totalTopics: topicIds.length,
            className: userClass || studentClassName || 'Genel',
            topicIds,
          };
        });
      }
    }

    // Manifest dışı dersler için sunucu tarafı Firestore yedeği (nadiren çalışır).
    if (candidates.length === 0) {
      const adminDb = getAdminDb();
      let studentClassQuery = adminDb.collection('classes').limit(200);
      if (studentClassName) {
        studentClassQuery = adminDb.collection('classes').where('name', '==', studentClassName).limit(1);
      }
      const [classesSnap, coursesSnap] = await Promise.all([
        studentClassQuery.get(),
        adminDb.collection('courses').select('title', 'classId', 'isTeacherOnly').get(),
      ]);
      const allClasses = classesSnap.docs.map(d => ({ id: d.id, ...(d.data() as any) }));
      const studentClass = allClasses.find(c => studentClassName && c.name === studentClassName);
      const filteredCourses = coursesSnap.docs
        .map(d => ({ id: d.id, ...(d.data() as any) }))
        .filter((course: any) => !course.isTeacherOnly && ((studentClass && course.classId === studentClass.id) || !course.classId));

      candidates = await Promise.all(filteredCourses.map(async (course: any) => {
        const unitsSnap = await adminDb.collection(`courses/${course.id}/units`).get();
        const unitTopicLists = await Promise.all(unitsSnap.docs.map(uDoc =>
          adminDb.collection(`courses/${course.id}/units/${uDoc.id}/topics`).select().get()
            .then(tSnap => tSnap.docs.map(t => t.id))
        ));
        const topicIds = unitTopicLists.flat();
        return {
          id: course.id,
          title: course.title,
          totalTopics: topicIds.length,
          className: studentClass?.name || 'Genel',
          topicIds,
        };
      }));
    }

    if (candidates.length === 0) {
      return { success: true, courses: [] };
    }

    const adminDb = getAdminDb();
    const userRef = adminDb.collection('users').doc(userId);
    const legacyRefs = candidates.map(c => userRef.collection('progress').doc(c.id));
    const qbRefs = candidates.map(c => userRef.collection('questionBankProgress').doc(c.id));

    const [legacySnaps, qbSnaps] = await Promise.all([
      adminDb.getAll(...legacyRefs),
      adminDb.getAll(...qbRefs),
    ]);

    const coursesData: SoruBankasiOverviewCourse[] = await Promise.all(candidates.map(async (course, index) => {
      const legacyData = legacySnaps[index]?.exists ? (legacySnaps[index].data() as any) : {};
      const qbData = qbSnaps[index]?.exists ? (qbSnaps[index].data() as any) : {};

      let completedTopicsCount = 0;
      Object.values(legacyData || {}).forEach((topic: any) => {
        if (topic && Number(topic.completionCount) > 0) completedTopicsCount += 1;
      });

      const countsList = await Promise.all(course.topicIds.map(topicId => getQuestionCounts(topicId)));
      let totalTests = 0;
      for (const counts of countsList) {
        if (!counts) continue;
        totalTests += Math.ceil((counts.easy || 0) / 10)
          + Math.ceil((counts.medium || 0) / 10)
          + Math.ceil((counts.hard || 0) / 10);
      }

      const mergedProgress = mergeProgressData(legacyData, qbData);
      const { passedTests } = countQuestionBankStats(mergedProgress);

      const lessonProgress = course.totalTopics > 0
        ? Math.round((completedTopicsCount / course.totalTopics) * 100)
        : 0;

      const originalTitle = course.title || '';
      let finalTitle = originalTitle;
      const lower = originalTitle.toLocaleLowerCase('tr');
      if (lower.includes('dkab') || lower.includes('din kültürü')) {
        finalTitle = 'Din Kültürü ve Ahlak Bilgisi';
      } else if (lower.includes('siyer') || lower.includes('peygamber')) {
        finalTitle = 'Peygamberimizin Hayatı';
      }

      return {
        id: course.id,
        title: course.title,
        displayTitle: finalTitle,
        className: course.className || 'Genel',
        lessonProgress,
        completedTopicsCount,
        topicsCount: course.totalTopics,
        questionBankProgress: totalTests > 0 ? Math.round((passedTests / totalTests) * 100) : 0,
        passedTests,
        totalQuestionBankTests: totalTests,
      };
    }));

    coursesData.sort((a, b) => {
      const titleA = (a.displayTitle || a.title).toLocaleLowerCase('tr');
      const titleB = (b.displayTitle || b.title).toLocaleLowerCase('tr');
      if (titleA.includes('din kültürü')) return -1;
      if (titleB.includes('din kültürü')) return 1;
      return titleA.localeCompare(titleB, 'tr');
    });

    return { success: true, courses: JSON.parse(JSON.stringify(coursesData)) };
  } catch (error) {
    console.error('Soru bankası özeti alınamadı:', error);
    return { success: false, error: 'Dersler yüklenemedi.', courses: [] };
  }
}

export async function getCourseQuestionBankStats(courseId: string, userId: string): Promise<QuestionBankStats> {
  const progress = await getQuestionBankProgress(courseId, userId);
  const courseResult = await getCourseForSoruBankasi(courseId);

  let passedTests = 0;
  let totalTests = 0;
  let totalScore = 0;

  if (courseResult.course?.units) {
    const allTopics = courseResult.course.units.flatMap(u => u.topics || []);
    const countsList = await Promise.all(allTopics.map(t => getQuestionCounts(t.id)));
    for (const counts of countsList) {
      if (counts) {
        const easyTests = Math.ceil((counts.easy || 0) / 10);
        const mediumTests = Math.ceil((counts.medium || 0) / 10);
        const hardTests = Math.ceil((counts.hard || 0) / 10);
        totalTests += easyTests + mediumTests + hardTests;
      }
    }
  }

  Object.values(progress).forEach(topicProgress => {
    const allTestResults: TestResult[] = [
      ...Object.values(topicProgress.easy || {}),
      ...Object.values(topicProgress.medium || {}),
      ...Object.values(topicProgress.hard || {})
    ];
    passedTests += allTestResults.filter(r => r.status === 'passed').length;
    totalScore += allTestResults.reduce((sum, res) => sum + res.score, 0);
  });

  return {
    courseId,
    courseName: courseResult.course?.title || '',
    totalTests,
    passedTests,
    completionPercentage: totalTests > 0 ? Math.round((passedTests / totalTests) * 100) : 0,
    totalScore,
  };
}
