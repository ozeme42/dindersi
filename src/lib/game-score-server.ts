import { FieldValue } from 'firebase-admin/firestore';
import { getAdminDb } from '@/lib/firebase-admin';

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
 * Admin SDK kullanır; deneme sayımı aggregation (count) ile yapılır (belge okumaz).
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
    const adminDb = getAdminDb();
    const scoreEventsRef = adminDb.collection('scoreEvents');
    const activeGameType = isMission && missionGameType ? missionGameType : gameType;
    const typesToMatch = isMission
      ? [activeGameType]
      : Array.from(new Set(matchGameTypes && matchGameTypes.length > 0 ? matchGameTypes : [gameType]));

    let attemptsQuery = scoreEventsRef
      .where('userId', '==', userId)
      .where('context', '==', context);
    attemptsQuery =
      typesToMatch.length > 1
        ? attemptsQuery.where('gameType', 'in', typesToMatch)
        : attemptsQuery.where('gameType', '==', typesToMatch[0]);

    const attemptsSnapshot = await attemptsQuery.count().get();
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
        await scoreEventsRef.add({
          userId,
          points: 0,
          timestamp: FieldValue.serverTimestamp(),
          gameType: missionGameType || gameType,
          context,
          attemptNumber: attemptCount + 1,
          isMission: true,
          completed: true,
        });
      }

      return {
        success: true,
        awardedPoints: 0,
        limitReached: true,
      };
    }

    const batch = adminDb.batch();

    if (sanitizedScore > 0) {
      const userRef = adminDb.collection('users').doc(userId);
      batch.update(userRef, { score: FieldValue.increment(sanitizedScore) });
    }

    const eventRef = adminDb.collection('scoreEvents').doc();
    batch.set(eventRef, {
      userId,
      points: sanitizedScore,
      timestamp: FieldValue.serverTimestamp(),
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
