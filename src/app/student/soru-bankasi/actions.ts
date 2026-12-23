'use server';

import { db } from "@/lib/firebase";
import { 
  doc, 
  updateDoc, 
  increment, 
  collection, 
  setDoc, 
  serverTimestamp, 
  writeBatch, 
  query, 
  where, 
  getCountFromServer,
  getDoc,
  getDocs,
  orderBy,
  arrayUnion
} from 'firebase/firestore';
import { revalidatePath } from 'next/cache'; 
import type { Course, Unit, Topic, Question, QuestionBankProgress, TestResult, QuestionBankStats } from '@/lib/types';
import { getQuestionsFromBank } from '@/lib/quiz-actions';
import { ensureContainerCurriculumFresh } from '@/lib/live-curriculum-sync';
import fs from 'fs/promises';
import path from 'path';

// In-memory caches with file mtime tracking (0ms reads + instant freshness on file updates)
let CACHED_SB_MANIFEST: { mtimeMs: number; data: any } | null = null;
const QUESTION_COUNTS_CACHE = new Map<string, { easy: number; medium: number; hard: number; mtimeMs: number }>();

export async function clearQuestionBankCache() {
    CACHED_SB_MANIFEST = null;
    QUESTION_COUNTS_CACHE.clear();
}

async function getLoadedSbManifest(): Promise<any | null> {
    await ensureContainerCurriculumFresh();
    const filePath = path.join(process.cwd(), 'public', 'curriculum', 'manifest.json');
    try {
        const stat = await fs.stat(filePath);
        if (CACHED_SB_MANIFEST && CACHED_SB_MANIFEST.mtimeMs === stat.mtimeMs) {
            return CACHED_SB_MANIFEST.data;
        }
        const fileContent = await fs.readFile(filePath, 'utf-8');
        const data = JSON.parse(fileContent);
        CACHED_SB_MANIFEST = { mtimeMs: stat.mtimeMs, data };
        return data;
    } catch {
        CACHED_SB_MANIFEST = null;
        return null;
    }
}

// 1. DERS BİLGİLERİNİ GETİR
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

        // Firestore fallback
        if (!courseData) {
            const courseDoc = await getDoc(doc(db, 'courses', courseId));
            if (courseDoc.exists()) {
                const c = { id: courseDoc.id, ...courseDoc.data() } as Course;
                const unitsSnap = await getDocs(query(collection(db, `courses/${courseId}/units`), orderBy("title", "asc")));
                const units = [];
                for (const uDoc of unitsSnap.docs) {
                    const uData = { id: uDoc.id, ...uDoc.data() } as Unit;
                    const topicsSnap = await getDocs(query(collection(db, `courses/${courseId}/units/${uDoc.id}/topics`), orderBy("title", "asc")));
                    const topics = topicsSnap.docs.map(t => ({ id: t.id, ...t.data() } as Topic));
                    units.push({ ...uData, topics });
                }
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

// 2. İLERLEMEYİ GETİR
export async function getQuestionBankProgress(courseId: string, userId: string): Promise<QuestionBankProgress> {
    try {
        const [qbSnap, legSnap] = await Promise.all([
            getDoc(doc(db, 'users', userId, 'questionBankProgress', courseId)),
            getDoc(doc(db, 'users', userId, 'progress', courseId))
        ]);
        
        const qbData = qbSnap.exists() ? (qbSnap.data() as QuestionBankProgress) : {};
        const legData = legSnap.exists() ? (legSnap.data() as QuestionBankProgress) : {};
        
        const merged: any = { ...legData, ...qbData };
        const allKeys = new Set([...Object.keys(legData), ...Object.keys(qbData)]);
        allKeys.forEach((k) => {
            merged[k] = {
                ...(legData[k] || {}),
                ...(qbData[k] || {})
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

// 3. TEST İÇİN SORULARI GETİR
export async function getQuestionsForTest(topicId: string, difficulty: 'Kolay' | 'Orta' | 'Zor', testIndex: number): Promise<{ questions: Question[], totalTests?: number, error?: string }> {
    try {
        let allQuestions: Question[] = [];
        try {
            const filePath = path.join(process.cwd(), 'public', 'curriculum', 'questions', `${topicId}.json`);
            const fileContent = await fs.readFile(filePath, 'utf-8');
            allQuestions = JSON.parse(fileContent) as Question[];
        } catch {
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

// 4. SORU SAYILARINI GETİR (Dosya mtime takip eden RAM Önbellekli & Statik Öncelikli)
export async function getQuestionCounts(topicId: string): Promise<{ easy: number, medium: number, hard: number } | null> {
    if (!topicId) return null;
    await ensureContainerCurriculumFresh();

    const filePath = path.join(process.cwd(), 'public', 'curriculum', 'questions', `${topicId}.json`);
    let fileMtimeMs = 0;
    try {
        const stat = await fs.stat(filePath);
        fileMtimeMs = stat.mtimeMs;
    } catch {}

    const cached = QUESTION_COUNTS_CACHE.get(topicId);
    if (cached && cached.mtimeMs === fileMtimeMs) {
        return { easy: cached.easy, medium: cached.medium, hard: cached.hard };
    }

    const counts = { easy: 0, medium: 0, hard: 0 };
    if (fileMtimeMs > 0) {
        try {
            const fileContent = await fs.readFile(filePath, 'utf-8');
            let questions = JSON.parse(fileContent) as Question[];
            questions = deduplicateQuestions(questions);

            questions.forEach(question => {
                const d = question.difficulty?.toLowerCase();
                if (d === 'kolay' || d === 'easy') counts.easy++;
                else if (d === 'orta' || d === 'medium') counts.medium++;
                else if (d === 'zor' || d === 'hard') counts.hard++;
            });
        } catch {
            // Static file read failed, fall back below
        }
    }

    if (counts.easy === 0 && counts.medium === 0 && counts.hard === 0) {
        try {
            const qSnap = await getDocs(query(collection(db, 'questions'), where('topicId', '==', topicId)));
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

    QUESTION_COUNTS_CACHE.set(topicId, { ...counts, mtimeMs: fileMtimeMs });
    return counts;
}

// 5. İLERLEMEYİ VE PUANI KAYDET (GÜVENLİ VE SUİSTİMALE KAPALI)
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

        const progressRef = doc(db, 'users', userId, 'questionBankProgress', courseId);
        const userProgressRef = doc(db, 'users', userId, 'progress', courseId);
        const userRef = doc(db, 'users', userId);

        // Kullanıcı ve ilerleme verilerini oku
        const [progressSnap, userSnap] = await Promise.all([
            getDoc(progressRef),
            getDoc(userRef)
        ]);

        const existingProgress = progressSnap.exists() ? (progressSnap.data() as QuestionBankProgress) : {};
        const existingTest: any = existingProgress?.[topicId]?.[difficultyKey]?.[testIndex];
        const wasAlreadyPassed = existingTest?.status === 'passed';

        // Cooldown / Anti-spam: Aynı test 3 saniye içinde tekrar gönderilirse yoksay
        // (Puan yalnızca ilk geçişte verildiği için kısa bir bekleme suistimali engeller, öğrenciyi kilitlemez.)
        if (existingTest?.updatedAt || existingTest?.date) {
            const lastUpdate = new Date(existingTest.updatedAt || existingTest.date).getTime();
            if (Date.now() - lastUpdate < 3000) {
                return { success: false, error: 'Kayıt çok hızlı tekrarlandı. Birkaç saniye sonra tekrar dene.' };
            }
        }

        // Firestore'a gönderirken objeyi saf hale getiriyoruz
        const safeResult: any = JSON.parse(JSON.stringify(result));
        safeResult.updatedAt = new Date().toISOString();

        // KRİTİK: Daha önce geçilmiş bir test, sonraki başarısız bir denemede asla 'failed' yapılmaz!
        if (wasAlreadyPassed) {
            safeResult.status = 'passed';
        }

        // Puanlama Kuralları:
        // 1. Test puanı: Sadece test bu denemede geçildiyse ve daha önce geçilmediyse verilir.
        // Tekrar çözümlerde veya başarısız denemelerde test puanı 0'dır.
        let testScoreToAward = 0;
        if (result.status === 'passed' && !wasAlreadyPassed) {
            // Güvenlik: Tek bir test için maksimum 1000 puan (suistimale karşı tavan sınır)
            testScoreToAward = Math.min(Math.max(0, Number(result.score) || 0), 1000);
        }
        safeResult.score = testScoreToAward;

        // 2. Konu Tamamlama Bonusu (+10.000):
        // Kullanıcının tamamlanmış konular listesini kontrol et.
        // Daha önce konu tamamlanmışsa bir daha ASLA bonus verilmez!
        const userData = userSnap.exists() ? userSnap.data() : {};
        const completedTopics: string[] = userData?.completedTopics || [];
        const isTopicAlreadyCompleted = completedTopics.includes(topicId);

        let topicBonusToAward = 0;
        let markTopicCompleted = false;

        if (extraData?.isTopicCompleted && !isTopicAlreadyCompleted && (result.status === 'passed' || wasAlreadyPassed)) {
            topicBonusToAward = 10000;
            markTopicCompleted = true;
        }

        const totalPointsToAward = testScoreToAward + topicBonusToAward;

        const batch = writeBatch(db);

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
            userUpdates.score = increment(totalPointsToAward);
        }

        if (result.status === 'passed' && !wasAlreadyPassed) {
            const testId = `${topicId}_${difficultyKey}_${testIndex}`;
            userUpdates.completedTests = arrayUnion(testId);
            userUpdates[`topicCompletionCounts.${topicId}`] = increment(1);
        }

        if (markTopicCompleted) {
            userUpdates.completedTopics = arrayUnion(topicId);
        }

        if (Object.keys(userUpdates).length > 0) {
            batch.set(userRef, userUpdates, { merge: true });
        }

        // 3. Puan Hareketi Kayıtları (Log)
        // A: Test Puanı Logu (yalnızca ilk geçişte)
        if (testScoreToAward > 0) {
            const eventRef = doc(collection(db, 'scoreEvents'));
            batch.set(eventRef, {
                userId: userId,
                points: testScoreToAward,
                timestamp: serverTimestamp(),
                gameType: 'Soru Bankası',
                context: `${extraData?.topicTitle || topicId} - ${difficultyKey} - Test ${testIndex + 1}`,
                completed: true
            });
        }

        // B: Konu Tamamlama Bonusu Logu (ömür boyu yalnızca 1 kez)
        if (topicBonusToAward > 0) {
            const bonusEventRef = doc(collection(db, 'scoreEvents'));
            batch.set(bonusEventRef, {
                userId: userId,
                points: topicBonusToAward,
                timestamp: serverTimestamp(),
                gameType: 'Soru Bankası',
                context: `${extraData?.topicTitle || topicId} - Konu Tamamlama Bonusu`,
                completed: true
            });
        }
        
        // 4. Çözülen (doğru bilinen) soruları havuza ekle
        if (solvedQuestionIds && solvedQuestionIds.length > 0) {
            const solvedRef = doc(db, 'users', userId, 'questionBankProgress', 'solved');
            batch.set(solvedRef, {
                ids: arrayUnion(...solvedQuestionIds)
            }, { merge: true });
        }
        
        await batch.commit();

        revalidatePath(`/student/soru-bankasi/${courseId}`);
        revalidatePath('/student/soru-bankasi');
        revalidatePath('/student/ders');

        return { success: true };
    } catch (e: any) {
        console.error("Error updating test progress:", e);
        return { success: false, error: 'İlerleme kaydedilirken bir hata oluştu.' };
    }
}

// 6. PUAN GÖNDER (Yedek olarak bırakıldı)
export async function submitSoruBankasiScore(userId: string, score: number, context: string): Promise<{ success: boolean; error?: string }> {
    if (!userId || score <= 0) return { success: true };
    
    try {
        const attemptsQuery = query(
            collection(db, 'scoreEvents'),
            where('userId', '==', userId),
            where('gameType', '==', 'Soru Bankası'),
            where('context', '==', context)
        );
        const attemptsSnapshot = await getCountFromServer(attemptsQuery);
        const attemptCount = attemptsSnapshot.data().count;

        if (attemptCount >= 10) { 
            return { success: false, error: "Puan limiti aşıldı." };
        }

        const safeScore = Math.min(Math.max(0, score), 1000);
        const batch = writeBatch(db);
        const userRef = doc(db, 'users', userId);
        
        batch.set(userRef, { score: increment(safeScore) }, { merge: true });

        const eventRef = doc(collection(db, 'scoreEvents'));
        batch.set(eventRef, {
            userId: userId,
            points: safeScore,
            timestamp: serverTimestamp(),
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

// 7. SIRALAMA GETİR
export async function getCourseLeaderboard(courseId: string, studentClass: string, studentId: string): Promise<{ rank: number; total: number; error?: string }> {
    try {
        const studentQuery = query(collection(db, 'users'), where('class', '==', studentClass), where('role', '==', 'student'));
        const studentSnapshot = await getDocs(studentQuery);
        const studentIds = studentSnapshot.docs.map(doc => doc.id);
        const totalStudents = studentIds.length;

        if (totalStudents === 0) {
            return { rank: 0, total: 0 };
        }
        
        const progressPromises = studentIds.map(uid => getQuestionBankProgress(courseId, uid));
        const allProgress = await Promise.all(progressPromises);

        const studentScores = allProgress.map((progress, index) => {
            let totalScore = 0;
            Object.values(progress).forEach(topicProgress => {
                const allTestResults: TestResult[] = [
                    ...Object.values(topicProgress.easy || {}),
                    ...Object.values(topicProgress.medium || {}),
                    ...Object.values(topicProgress.hard || {})
                ];
                totalScore += allTestResults.reduce((sum, res) => sum + res.score, 0);
            });
            return { uid: studentIds[index], score: totalScore };
        });

        studentScores.sort((a, b) => b.score - a.score);
        
        const rank = studentScores.findIndex(s => s.uid === studentId) + 1;

        return { rank, total: totalStudents };

    } catch (e: any) {
        console.error("Error getting course leaderboard:", e);
        return { rank: 0, total: 0, error: "Sıralama alınamadı." };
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