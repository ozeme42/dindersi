'use server';

import { getAdminDb } from "@/lib/firebase-admin";
import { FieldValue } from "firebase-admin/firestore";
import { unstable_noStore as noStore } from "next/cache";
import type { Course, Unit, Topic, UserProgress } from "@/lib/types";
import { getRegisteredStudioItemsForGame, getQuestionsFromBank } from "@/lib/quiz-actions";
import { filterStudioWordList, prepareStudioDefinitionPairs } from "@/lib/studio-game-helpers";
import { ensureContainerCurriculumFresh, readCurriculumManifestCached } from "@/lib/live-curriculum-sync";

// 1. Öğrencinin sınıfına ait dersleri ve içeriklerini getir (STATİK MANIFEST ÖNCELİKLİ - 0 KOTA MALİYETİ)
export async function getStudentCurriculum(classId: string, className?: string) {
  await ensureContainerCurriculumFresh();
  try {
    // 1. Statik Manifest Önceliği (0 Firestore Okuması):
    try {
      const MANIFEST_CACHE = await readCurriculumManifestCached();

      if (MANIFEST_CACHE && MANIFEST_CACHE.classGroups) {
        const cleanName = className ? className.replace(/[^0-9]/g, "") || className : "";
        const group = MANIFEST_CACHE.classGroups.find(
          (g: any) =>
            (cleanName && g.name === cleanName) ||
            (className && g.name === className) ||
            (classId && g.id === classId)
        );
        if (group && group.courses && group.courses.length > 0) {
          return group.courses;
        }
      }
    } catch (e) {
      console.warn("Manifest okuma uyarısı:", e);
    }

    // 2. Fallback: Firestore (Sadece manifestte bulunamazsa)
    const adminDb = getAdminDb();
    let resolvedClassId = classId;
    if (!resolvedClassId && className) {
      const classSnap = await adminDb.collection("classes")
        .where("name", "==", className)
        .limit(1)
        .get();
      if (!classSnap.empty) resolvedClassId = classSnap.docs[0].id;
    }
    const coursesSnap = await adminDb.collection("courses")
      .where("classId", "==", resolvedClassId)
      .orderBy("title", "asc")
      .get();

    const courses: (Course & { units: any[] })[] = [];

    for (const courseDoc of coursesSnap.docs) {
      const courseData = { id: courseDoc.id, ...(courseDoc.data() as any) } as Course;

      const unitsSnap = await adminDb.collection(`courses/${courseDoc.id}/units`)
        .orderBy("title", "asc")
        .get();

      const units = [];
      for (const unitDoc of unitsSnap.docs) {
        const unitData = { id: unitDoc.id, ...(unitDoc.data() as any) } as Unit;

        const topicsSnap = await adminDb.collection(`courses/${courseDoc.id}/units/${unitDoc.id}/topics`)
          .orderBy("title", "asc")
          .get();
        const topics = topicsSnap.docs.map((t) => ({ id: t.id, ...(t.data() as any) } as Topic));

        units.push({ ...unitData, topics });
      }

      courses.push({ ...courseData, units });
    }

    return JSON.parse(JSON.stringify(courses));
  } catch (error) {
    console.error("Müfredat hatası:", error);
    return [];
  }
}

function serializeProgressData(data: Record<string, any>): UserProgress {
  const sanitized: Record<string, any> = {};

  for (const [key, value] of Object.entries(data || {})) {
    if (value && typeof value === "object") {
      const item = { ...value } as any;
      for (const field of ['lastCompletedAt', 'lastCompleted']) {
        if (!item[field]) continue;
        if (typeof item[field].toDate === 'function') {
          item[field] = item[field].toDate().toISOString();
        } else if (typeof item[field] === 'object' && 'seconds' in item[field]) {
          item[field] = new Date(item[field].seconds * 1000).toISOString();
        } else if (typeof item[field] !== 'string') {
          delete item[field];
        }
      }
      sanitized[key] = item;
    } else {
      sanitized[key] = value;
    }
  }

  return sanitized as UserProgress;
}

// 2. Öğrencinin genel konu ilerlemesini getir
export async function getUserTopicProgress(userId: string): Promise<UserProgress> {
  try {
    const adminDb = getAdminDb();
    const docSnap = await adminDb.collection("userProgress").doc(userId).get();
    if (docSnap.exists) {
      return JSON.parse(JSON.stringify(serializeProgressData(docSnap.data() as Record<string, any>))) as UserProgress;
    }
    return {};
  } catch (error) {
    console.error("İlerleme verisi çekilemedi:", error);
    return {};
  }
}

/**
 * Görevler sayfası açılışı için kullanıcı, genel ilerleme ve ödül olaylarını
 * tek sunucu çağrısında birleştirip yalnızca birleştirilmiş ilerlemeyi döner.
 */
export async function getStudentMissionProgressAction(userId: string): Promise<UserProgress> {
  noStore();
  if (!userId) return {};
  try {
    const adminDb = getAdminDb();
    const [userSnap, progressSnap, rewardsSnap] = await Promise.all([
      adminDb.collection("users").doc(userId).get(),
      adminDb.collection("userProgress").doc(userId).get(),
      adminDb.collection("scoreEvents")
        .where("userId", "==", userId)
        .where("gameType", "==", "topic-completion-reward")
        .limit(300)
        .get(),
    ]);

    const mergedProgress: Record<string, any> = {
      ...(progressSnap.exists ? serializeProgressData(progressSnap.data() as Record<string, any>) : {}),
    } as Record<string, any>;

    if (userSnap.exists) {
      const completedTopics = (userSnap.data() as any)?.completedTopics || [];
      completedTopics.forEach((tId: string) => {
        if (!mergedProgress[tId]) {
          mergedProgress[tId] = { completionCount: 1, completed: true };
        } else {
          mergedProgress[tId].completed = true;
          mergedProgress[tId].completionCount = Math.max(mergedProgress[tId].completionCount || 0, 1);
        }
      });
    }

    rewardsSnap.docs.forEach((d) => {
      const tId = (d.data() as any)?.context;
      if (!tId) return;
      if (!mergedProgress[tId]) {
        mergedProgress[tId] = { completionCount: 0, completed: false };
      }
      mergedProgress[tId].completed = true;
      mergedProgress[tId].completionCount = Math.max(mergedProgress[tId].completionCount || 0, 1);
    });

    return JSON.parse(JSON.stringify(mergedProgress)) as UserProgress;
  } catch (error) {
    console.error("Görev ilerlemesi çekilemedi:", error);
    return {};
  }
}

// 3. Belirli bir konudaki oyun skorlarını getir
export async function getUserTopicGameScores(userId: string, topicId: string) {
  try {
    const adminDb = getAdminDb();
    const snapshot = await adminDb.collection("scoreEvents")
      .where("userId", "==", userId)
      .where("context", "==", topicId)
      .limit(200)
      .get();

    const scores: Record<string, number> = {};

    snapshot.docs.forEach((d) => {
      const data = d.data() as any;
      if (!scores[data.gameType] || data.points > scores[data.gameType]) {
        scores[data.gameType] = data.points;
      }
    });

    return scores;
  } catch (error) {
    console.error("Skorlar çekilemedi", error);
    return {};
  }
}

// 3b. Konuda hangi görev adımları için yeterli içerik olduğunu kontrol et
export async function getTopicMissionAvailabilityAction({
  courseId,
  unitId,
  topicId,
}: {
  courseId?: string;
  unitId?: string;
  topicId?: string;
}): Promise<{ availableSteps: string[] }> {
  noStore();
  try {
    const effectiveTopicId =
      topicId && topicId !== unitId && topicId !== "preview-topic" && topicId !== "unit-flow" && topicId !== "all"
        ? topicId
        : undefined;

    const [studio, mcqRes, tfRes] = await Promise.all([
      getRegisteredStudioItemsForGame({ courseId, unitId, topicId: effectiveTopicId }),
      getQuestionsFromBank({
        courseId,
        unitId,
        topicId: effectiveTopicId,
        questionTypes: ["mcq"],
        questionCount: 10,
      }),
      getQuestionsFromBank({
        courseId,
        unitId,
        topicId: effectiveTopicId,
        questionTypes: ["Doğru/Yanlış", "tf"],
        questionCount: 10,
      }),
    ]);

    const concepts = filterStudioWordList(studio.concepts, {
      removeSpaces: true,
      minLength: 3,
      maxLength: 14,
    });
    const defPairs = prepareStudioDefinitionPairs(studio.conceptDefinitions, {
      minTermLength: 2,
      maxTermLength: 40,
      cleanTermForTyping: true,
      cleanClue: true,
    });
    const displayDefPairs = prepareStudioDefinitionPairs(studio.conceptDefinitions, {
      minTermLength: 2,
      maxTermLength: 40,
      cleanClue: true,
    });
    const treasurePairs = prepareStudioDefinitionPairs(studio.conceptDefinitions, {
      minTermLength: 2,
      maxTermLength: 18,
      cleanTermForTyping: true,
      cleanClue: true,
    });
    const validSentences = studio.sentences.filter((s) => {
      const txt = String(s || "").trim();
      return txt.split(/\s+/).length >= 3 && txt.length <= 160;
    });
    const distinctPool = new Set([...defPairs.map((p) => p.term), ...studio.concepts]);
    const tfCount = (tfRes.questions || []).length;
    const mcqCount = (mcqRes.questions || []).length;

    const availableSteps: string[] = [];
    if (concepts.length >= 3) availableSteps.push("kelime-avi");
    if (defPairs.length >= 2) availableSteps.push("bil-bakalim");
    if (displayDefPairs.length >= 2) availableSteps.push("eslestirme");
    if (treasurePairs.length >= 1) availableSteps.push("ilim-hazinesi");
    if (validSentences.length >= 1) availableSteps.push("cumle-olusturma");
    if (defPairs.length >= 2 && distinctPool.size >= 2) availableSteps.push("dogru-yol-kosucusu");
    if (tfCount >= 3 || defPairs.length >= 3) availableSteps.push("dogru-yanlis-zinciri");
    if (displayDefPairs.length >= 1) availableSteps.push("acik-uclu-cevapla");
    if (mcqCount >= 3) availableSteps.push("milyoner-yarismasi");

    return { availableSteps };
  } catch (error) {
    console.error("Mission availability error:", error);
    return {
      availableSteps: [
        "kelime-avi",
        "bil-bakalim",
        "eslestirme",
        "ilim-hazinesi",
        "cumle-olusturma",
        "dogru-yol-kosucusu",
        "dogru-yanlis-zinciri",
        "acik-uclu-cevapla",
        "milyoner-yarismasi",
      ],
    };
  }
}

export type TopicMissionEvent = {
  gameType?: string;
  gameId?: string;
  points?: number;
  completed?: boolean;
  isReward?: boolean;
};

/**
 * Görevler sayfasında bir konuya tıklandığında hem görev uygunluğunu hem de
 * kullanıcının o konudaki olay özetini tek çağrıda getirir.
 */
export async function getTopicMissionDataAction({
  userId,
  courseId,
  unitId,
  topicId,
}: {
  userId?: string;
  courseId?: string;
  unitId?: string;
  topicId?: string;
}): Promise<{ availableSteps: string[]; events: TopicMissionEvent[] }> {
  noStore();
  const availabilityPromise = getTopicMissionAvailabilityAction({ courseId, unitId, topicId });

  let events: TopicMissionEvent[] = [];
  try {
    if (userId && topicId) {
      const adminDb = getAdminDb();
      const snapshot = await adminDb.collection('scoreEvents')
        .where('userId', '==', userId)
        .where('context', '==', topicId)
        .limit(200)
        .get();
      events = snapshot.docs.map((docSnap) => {
        const data = docSnap.data() as any;
        return {
          gameType: typeof data.gameType === 'string' ? data.gameType : undefined,
          gameId: typeof data.gameId === 'string' ? data.gameId : undefined,
          points: Number(data.points) || 0,
          completed: data.completed === true,
          isReward: data.gameType === 'topic-completion-reward',
        };
      });
    }
  } catch (error) {
    console.error('Topic mission events could not be loaded:', error);
  }

  const availability = await availabilityPromise;
  return { availableSteps: availability.availableSteps, events };
}

// 4. Bölüm Sonu Ödülünü Al, Puanı İşle ve KONUYU TAMAMLANDI SAY
export async function claimTopicRewardAction(
  userId: string,
  topicId: string,
  reward: number,
  topicTitle: string
) {
  try {
    const adminDb = getAdminDb();
    // 1. Geriye dönük kontrol: Eski kayıtlarla daha önce alınmış mı?
    const snapshot = await adminDb.collection("scoreEvents")
      .where("userId", "==", userId)
      .where("context", "==", topicId)
      .where("gameType", "==", "topic-completion-reward")
      .limit(1)
      .get();
    if (!snapshot.empty) {
      return { success: false, error: "Bu ödülü zaten aldınız." };
    }

    const safeTopicId = String(topicId).replace(/[^a-zA-Z0-9_-]/g, "_");
    const rewardDocRef = adminDb.collection("scoreEvents").doc(`reward_${userId}_${safeTopicId}`);

    // 2. Atomik Transaction ile çift ödül alımını engelle ve tüm işlemleri uygula
    await adminDb.runTransaction(async (transaction) => {
      const userRef = adminDb.collection("users").doc(userId);
      const userProgressRef = adminDb.collection("userProgress").doc(userId);

      const userDoc = await transaction.get(userRef);
      const existingRewardDoc = await transaction.get(rewardDocRef);

      if (!userDoc.exists) throw new Error("Kullanıcı bulunamadı.");
      if (existingRewardDoc.exists) throw new Error("ALREADY_CLAIMED");

      transaction.update(userRef, {
        score: FieldValue.increment(reward),
        completedTopics: FieldValue.arrayUnion(topicId),
      });

      transaction.set(rewardDocRef, {
        userId,
        points: reward,
        context: topicId,
        gameType: "topic-completion-reward",
        timestamp: FieldValue.serverTimestamp(),
        isMission: true,
        description: `${topicTitle} Konu Tamamlama Ödülü`,
        completed: true,
      });

      transaction.set(
        userProgressRef,
        {
          [topicId]: {
            completionCount: FieldValue.increment(1),
            completed: true,
            lastCompletedAt: FieldValue.serverTimestamp(),
          },
        },
        { merge: true }
      );
    });

    return { success: true };
  } catch (error: any) {
    if (error?.message === "ALREADY_CLAIMED") {
      return { success: false, error: "Bu ödülü zaten aldınız." };
    }
    console.error("Ödül alma hatası:", error);
    return { success: false, error: "Ödül alınırken bir hata oluştu." };
  }
}
