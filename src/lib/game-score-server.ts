import { db } from '@/lib/firebase';
import {
  collection,
  doc,
  getCountFromServer,
  increment,
  query,
  serverTimestamp,
  where,
  writeBatch,
} from 'firebase/firestore';

export interface GameMissionOptions {
  isMission?: boolean;
  completed?: boolean;
  missionGameType?: string;
}

export interface SubmitGameScoreParams extends GameMissionOptions {
  userId: string | null;
  score: number;
  context: string;
  gameType: string;
  matchGameTypes?: string[];
  maxScore: number;
  maxAttempts?: number;
}

export interface SubmitGameScoreResult {
  success: boolean;
  awardedPoints?: number;
  limitReached?: boolean;
  error?: string;
}

const DEFAULT_MAX_ATTEMPTS = 10;

/**
 * Oyun puanlarını sunucu tarafında üst sınır (maxScore) ve deneme limiti (maxAttempts)
 * kurallarıyla doğrulayıp users/{uid} ve scoreEvents koleksiyonuna yazar.
 */
export async function submitStandardGameScore({
  userId,
  score,
  context,
  gameType,
  matchGameTypes,
  maxScore,
  maxAttempts = DEFAULT_MAX_ATTEMPTS,
  isMission = false,
  completed = false,
  missionGameType,
}: SubmitGameScoreParams): Promise<SubmitGameScoreResult> {
  if (process.env.NEXT_PUBLIC_STATIC_BUILD === 'true' || !userId) {
    return { success: true, awardedPoints: 0 };
  }

  const sanitizedScore = Number.isFinite(score)
    ? Math.min(Math.max(0, Math.round(score)), maxScore)
    : 0;

  // Görev modu değilse 0 veya negatif puanlar veritabanına gereksiz kayıt yazmaz
  if (sanitizedScore <= 0 && !isMission) {
    return { success: true, awardedPoints: 0 };
  }

  try {
    const scoreEventsRef = collection(db, 'scoreEvents');
    const activeGameType = isMission && missionGameType ? missionGameType : gameType;
    const typesToMatch = isMission
      ? [activeGameType]
      : Array.from(new Set(matchGameTypes && matchGameTypes.length > 0 ? matchGameTypes : [gameType]));

    const attemptsQuery =
      typesToMatch.length > 1
        ? query(
            scoreEventsRef,
            where('userId', '==', userId),
            where('gameType', 'in', typesToMatch),
            where('context', '==', context)
          )
        : query(
            scoreEventsRef,
            where('userId', '==', userId),
            where('gameType', '==', typesToMatch[0]),
            where('context', '==', context)
          );

    const attemptsSnapshot = await getCountFromServer(attemptsQuery);
    const attemptCount = attemptsSnapshot.data().count;

    if (attemptCount >= maxAttempts) {
      if (!isMission) {
        return {
          success: false,
          limitReached: true,
          error: 'Puan limiti aşıldı. Bu etkinlikten daha fazla puan kazanamazsınız.',
        };
      }

      // Görev modunda puan limiti dolmuş olsa bile görev tamamlama statüsü kaydedilir, ancak ek XP verilmez.
      if (completed) {
        const batch = writeBatch(db);
        const eventRef = doc(scoreEventsRef);
        batch.set(eventRef, {
          userId,
          points: 0,
          timestamp: serverTimestamp(),
          gameType: missionGameType || gameType,
          context,
          attemptNumber: attemptCount + 1,
          isMission: true,
          completed: true,
        });
        await batch.commit();
      }

      return {
        success: true,
        awardedPoints: 0,
        limitReached: true,
      };
    }

    const batch = writeBatch(db);

    if (sanitizedScore > 0) {
      const userRef = doc(db, 'users', userId);
      batch.update(userRef, { score: increment(sanitizedScore) });
    }

    const eventRef = doc(scoreEventsRef);
    batch.set(eventRef, {
      userId,
      points: sanitizedScore,
      timestamp: serverTimestamp(),
      gameType: isMission && missionGameType ? missionGameType : gameType,
      context,
      attemptNumber: attemptCount + 1,
      ...(isMission ? { isMission: true, completed: Boolean(completed) } : {}),
    });

    await batch.commit();

    return { success: true, awardedPoints: sanitizedScore };
  } catch (error: any) {
    console.error(`Server Action Error (${gameType}):`, error);
    return {
      success: false,
      error: 'Skor kaydedilirken sunucu hatası oluştu.',
    };
  }
}
