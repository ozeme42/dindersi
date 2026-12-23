'use server';

import { db } from "@/lib/firebase";
import {
  collection,
  getDocs,
  query,
  where,
  orderBy,
  doc,
  getDoc,
  runTransaction,
  serverTimestamp,
  increment,
  arrayUnion,
} from "firebase/firestore";
import { unstable_noStore as noStore } from "next/cache";
import fs from "fs/promises";
import path from "path";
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
    const q = query(
      collection(db, "courses"),
      where("classId", "==", classId),
      orderBy("title", "asc")
    );
    const coursesSnap = await getDocs(q);

    const courses: (Course & { units: any[] })[] = [];

    for (const courseDoc of coursesSnap.docs) {
      const courseData = { id: courseDoc.id, ...courseDoc.data() } as Course;

      const unitsRef = collection(db, `courses/${courseDoc.id}/units`);
      const unitsSnap = await getDocs(query(unitsRef, orderBy("title", "asc")));

      const units = [];
      for (const unitDoc of unitsSnap.docs) {
        const unitData = { id: unitDoc.id, ...unitDoc.data() } as Unit;

        const topicsRef = collection(db, `courses/${courseDoc.id}/units/${unitDoc.id}/topics`);
        const topicsSnap = await getDocs(query(topicsRef, orderBy("title", "asc")));
        const topics = topicsSnap.docs.map((t) => ({ id: t.id, ...t.data() } as Topic));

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

// 2. Öğrencinin genel konu ilerlemesini getir
export async function getUserTopicProgress(userId: string): Promise<UserProgress> {
  try {
    const docRef = doc(db, "userProgress", userId);
    const docSnap = await getDoc(docRef);

    if (docSnap.exists()) {
      const data = docSnap.data();
      const sanitized: Record<string, any> = {};

      for (const [key, value] of Object.entries(data)) {
        if (value && typeof value === "object") {
          const item = { ...value } as any;
          if (item.lastCompletedAt) {
            if (typeof item.lastCompletedAt.toDate === "function") {
              item.lastCompletedAt = item.lastCompletedAt.toDate().toISOString();
            } else if (typeof item.lastCompletedAt === "object" && "seconds" in item.lastCompletedAt) {
              item.lastCompletedAt = new Date(item.lastCompletedAt.seconds * 1000).toISOString();
            } else if (typeof item.lastCompletedAt !== "string") {
              delete item.lastCompletedAt;
            }
          }
          if (item.lastCompleted) {
            if (typeof item.lastCompleted.toDate === "function") {
              item.lastCompleted = item.lastCompleted.toDate().toISOString();
            } else if (typeof item.lastCompleted === "object" && "seconds" in item.lastCompleted) {
              item.lastCompleted = new Date(item.lastCompleted.seconds * 1000).toISOString();
            } else if (typeof item.lastCompleted !== "string") {
              delete item.lastCompleted;
            }
          }
          sanitized[key] = item;
        } else {
          sanitized[key] = value;
        }
      }

      return JSON.parse(JSON.stringify(sanitized)) as UserProgress;
    }
    return {};
  } catch (error) {
    console.error("İlerleme verisi çekilemedi:", error);
    return {};
  }
}

// 3. Belirli bir konudaki oyun skorlarını getir
export async function getUserTopicGameScores(userId: string, topicId: string) {
  try {
    const q = query(
      collection(db, "scoreEvents"),
      where("userId", "==", userId),
      where("context", "==", topicId)
    );
    const snapshot = await getDocs(q);

    const scores: Record<string, number> = {};

    snapshot.docs.forEach((d) => {
      const data = d.data();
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

// 4. Bölüm Sonu Ödülünü Al, Puanı İşle ve KONUYU TAMAMLANDI SAY
export async function claimTopicRewardAction(
  userId: string,
  topicId: string,
  reward: number,
  topicTitle: string
) {
  try {
    // 1. Geriye dönük kontrol: Eski kayıtlarla daha önce alınmış mı?
    const eventsRef = collection(db, "scoreEvents");
    const q = query(
      eventsRef,
      where("userId", "==", userId),
      where("context", "==", topicId),
      where("gameType", "==", "topic-completion-reward")
    );

    const snapshot = await getDocs(q);
    if (!snapshot.empty) {
      return { success: false, error: "Bu ödülü zaten aldınız." };
    }

    const safeTopicId = String(topicId).replace(/[^a-zA-Z0-9_-]/g, "_");
    const rewardDocRef = doc(db, "scoreEvents", `reward_${userId}_${safeTopicId}`);

    // 2. Atomik Transaction ile çift ödül alımını engelle ve tüm işlemleri uygula
    await runTransaction(db, async (transaction) => {
      const userRef = doc(db, "users", userId);
      const userProgressRef = doc(db, "userProgress", userId);

      const [userDoc, existingRewardDoc] = await Promise.all([
        transaction.get(userRef),
        transaction.get(rewardDocRef),
      ]);

      if (!userDoc.exists()) throw new Error("Kullanıcı bulunamadı.");
      if (existingRewardDoc.exists()) throw new Error("ALREADY_CLAIMED");

      transaction.update(userRef, {
        score: increment(reward),
        completedTopics: arrayUnion(topicId),
      });

      transaction.set(rewardDocRef, {
        userId,
        points: reward,
        context: topicId,
        gameType: "topic-completion-reward",
        timestamp: serverTimestamp(),
        isMission: true,
        description: `${topicTitle} Konu Tamamlama Ödülü`,
        completed: true,
      });

      transaction.set(
        userProgressRef,
        {
          [topicId]: {
            completionCount: increment(1),
            completed: true,
            lastCompletedAt: serverTimestamp(),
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
