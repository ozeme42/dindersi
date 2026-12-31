'use server';

import { getAdminDb } from "@/lib/firebase-admin";
import { FieldPath as AdminFieldPath, FieldValue as AdminFieldValue } from "firebase-admin/firestore";
import type { Assignment, ScoreEvent, Question } from "@/lib/types";
import {
    buildDenemeBonusContext,
    buildDenemeBonusEventId,
    buildDenemeMainEventId,
    calculateDenemeScore,
} from "@/lib/deneme-scoring";
import { unstable_noStore as noStore } from 'next/cache';
import { ensureContainerCurriculumFresh, isStaticCurriculumSyncHealthy } from "@/lib/live-curriculum-sync";
import {
    getStaticAutoExamsByGrade,
    toAssignmentFromStaticAutoExam,
} from "@/lib/exam-questions-static";
import {
    hasSolvedDeneme,
    mapDenemeQuestionData,
    resolveDenemeAssignment,
    resolveDenemeQuestions,
    toIsoString,
} from "@/lib/deneme-server";

// --- TİP TANIMLAMALARI ---
type EnrichedAssignment = Assignment & {
    solvedEvent?: ScoreEvent;
    rank?: number;
    totalParticipants?: number;
}

export type ExamLeaderboardEntry = {
    userId: string;
    rank: number;
    displayName: string;
    avatar?: string | null;
    photoURL?: string | null;
    equippedFrameUrl?: string | null;
    equippedBadgeId?: string | null;
    totalPoints: number;
    isCurrentUser: boolean;
};

const STUDENT_EXAM_ASSIGNMENT_FIELDS = [
    'title',
    'assignmentType',
    'classId',
    'className',
    'courseId',
    'courseName',
    'unitId',
    'unitName',
    'topicIds',
    'topicNames',
    'topicName',
    'questionIds',
    'duration',
    'scoringMode',
    'rewardThresholds',
    'startDate',
    'dueDate',
    'createdAt',
    'isAutoExam',
    'autoExamTopicId',
    'autoExamSetNumber',
    'autoExamSortOrder',
    'targetGrade',
    'successThreshold',
    'successReward',
] as const;

function extractExamIdFromContext(context: unknown): string | null {
    if (typeof context !== 'string') return null;
    const trimmed = context.trim();
    const prefix = 'Deneme ID:';
    if (!trimmed.startsWith(prefix)) return null;
    const examId = trimmed.slice(prefix.length).trim();
    return examId || null;
}

/**
 * Öğrencinin denemelerini listeler ve çözülme durumlarını zenginleştirir.
 * Veri trafiğini düşük tutmak için deneme başına ayrı sorgu atmaz:
 * - öğretmenin atadığı özel denemeler (canlı, 1 minimal sorgu)
 * - öğrencinin kendi deneme sonuçları (1 minimal sorgu)
 * - sınıfına uygun otomatik denemeler: statik dosyadan (0 Firestore okuması)
 */
export async function getStudentExams(
    userId?: string,
    gradeHint?: string
): Promise<{ success: boolean; data?: EnrichedAssignment[]; error?: string }> {
    noStore();

    if (!userId) {
        return { success: false, error: 'Kullanıcı girişi yapılmamış.' };
    }

    try {
        const adminDb = getAdminDb();
        await ensureContainerCurriculumFresh().catch(() => false);

        const hintGrade = String(gradeHint || '').match(/\d+/)?.[0] || '';

        const [assignmentsSnapshot, studentSnap] = await Promise.all([
            adminDb.collection('assignments')
                .where('assignedTo', 'array-contains', userId)
                .where('assignmentType', '==', 'deneme')
                .orderBy('createdAt', 'desc')
                .select(...STUDENT_EXAM_ASSIGNMENT_FIELDS)
                .get(),
            hintGrade
                ? Promise.resolve(null)
                : adminDb.collection('users')
                    .where(AdminFieldPath.documentId(), '==', userId)
                    .select('class')
                    .limit(1)
                    .get(),
        ]);

        const examEntries: { id: string; data: any }[] = assignmentsSnapshot.docs.map((docSnap: any) => ({
            id: docSnap.id,
            data: docSnap.data(),
        }));
        const seenExamIds = new Set(examEntries.map(entry => entry.id));

        const studentClass = hintGrade
            ? hintGrade
            : String(studentSnap && !studentSnap.empty ? (studentSnap.docs[0].data() as any)?.class || '' : '');
        const gradeMatch = studentClass.match(/\d+/);
        const studentGrade = gradeMatch ? gradeMatch[0] : '';

        // Öğrencinin çözdüğü denemeleri tek sorguda al (tüm katılımcıları çekmeden).
        const userEventsPromise = adminDb.collection('scoreEvents')
            .where('userId', '==', userId)
            .where('gameType', '==', 'Deneme')
            .select('context', 'points', 'totalPoints', 'timestamp')
            .get();

        // Otomatik denemeler statik dosyadan gelir; dosya yoksa/salt-okunur ortamda Firestore yedeği kullanılır.
        const staticAutoExamsPromise = studentGrade && isStaticCurriculumSyncHealthy()
            ? getStaticAutoExamsByGrade(studentGrade)
            : Promise.resolve(null);

        const [userEventsSnapshot, staticAutoExams] = await Promise.all([
            userEventsPromise,
            staticAutoExamsPromise,
        ]);

        if (staticAutoExams !== null) {
            staticAutoExams.forEach(exam => {
                if (seenExamIds.has(exam.id)) return;
                seenExamIds.add(exam.id);
                examEntries.push({ id: exam.id, data: toAssignmentFromStaticAutoExam(exam) });
            });
        } else if (studentGrade) {
            const autoSnapshot = await adminDb.collection('assignments')
                .where('isAutoExam', '==', true)
                .where('targetGrade', '==', studentGrade)
                .get();
            autoSnapshot.docs.forEach(autoDoc => {
                if (seenExamIds.has(autoDoc.id)) return;
                const data = autoDoc.data() as any;
                if (data.assignmentType !== 'deneme') return;
                const targetGrade = String(
                    data.targetGrade || (String(data.className || '').match(/\d+/) || [''])[0] || ''
                );
                if (targetGrade && targetGrade !== studentGrade) return;
                seenExamIds.add(autoDoc.id);
                examEntries.push({ id: autoDoc.id, data });
            });
        }

        const userScoreByExam = new Map<string, { docId: string; data: any }>();
        userEventsSnapshot.docs.forEach(docSnap => {
            const data = docSnap.data() as any;
            const examId = extractExamIdFromContext(data?.context);
            if (!examId) return;
            const existing = userScoreByExam.get(examId);
            const points = Number(data?.totalPoints ?? data?.points ?? 0);
            const existingPoints = existing ? Number(existing.data?.totalPoints ?? existing.data?.points ?? 0) : -1;
            if (!existing || points > existingPoints) {
                userScoreByExam.set(examId, { docId: docSnap.id, data });
            }
        });

        const enrichedExams: EnrichedAssignment[] = examEntries.map(examEntry => {
            const assignmentData = examEntry.data;
            const assignment: Assignment = {
                ...assignmentData,
                id: examEntry.id,
                createdAt: toIsoString(assignmentData.createdAt) || new Date().toISOString(),
                startDate: toIsoString(assignmentData.startDate),
                dueDate: toIsoString(assignmentData.dueDate),
            } as Assignment;

            const solvedEntry = userScoreByExam.get(examEntry.id);
            let solvedEvent: EnrichedAssignment['solvedEvent'] = undefined;
            if (solvedEntry) {
                solvedEvent = {
                    ...(solvedEntry.data as ScoreEvent),
                    id: solvedEntry.docId,
                    timestamp: toIsoString(solvedEntry.data?.timestamp),
                };
            }

            return {
                ...assignment,
                solvedEvent,
            };
        });

        // Öğretmenin atadığı denemeler üstte (en yeni önce), otomatik konu denemeleri
        // müfredat sırasına göre (1., 2., 3.) listelenir.
        enrichedExams.sort((a, b) => {
            const aAuto = a.isAutoExam ? 1 : 0;
            const bAuto = b.isAutoExam ? 1 : 0;
            if (aAuto !== bAuto) return aAuto - bAuto;
            if (aAuto && bAuto) {
                const orderDiff = Number(a.autoExamSortOrder || 0) - Number(b.autoExamSortOrder || 0);
                if (orderDiff !== 0) return orderDiff;
                return Number(a.autoExamSetNumber || 0) - Number(b.autoExamSetNumber || 0);
            }
            return new Date(b.createdAt || 0).getTime() - new Date(a.createdAt || 0).getTime();
        });

        return { success: true, data: JSON.parse(JSON.stringify(enrichedExams)) };
        
    } catch (error: any) {
        console.error(`Error fetching exams for user ${userId}:`, error);
        if (error.code === 'failed-precondition' || error.code === 9) {
            return { success: false, error: `Veritabanı indeksi eksik.`};
        }
        return { success: false, error: 'Deneme sınavları alınırken bir hata oluştu.' };
    }
}

/**
 * Bir denemenin sıralamasını yalnızca kullanıcı istediğinde getirir.
 * Tüm öğrenci profilleri yerine sadece gerekli alanlar istemciye döner.
 */
export async function getExamLeaderboardAction(
    assignmentId: string,
    userId: string
): Promise<{ success: boolean; entries?: ExamLeaderboardEntry[]; error?: string }> {
    noStore();
    if (!assignmentId) {
        return { success: false, error: 'Deneme bilgisi bulunamadı.' };
    }

    try {
        const adminDb = getAdminDb();
        const snapshot = await adminDb.collection('scoreEvents')
            .where('gameType', '==', 'Deneme')
            .where('context', '==', `Deneme ID: ${assignmentId}`)
            .select('userId', 'totalPoints', 'points', 'correctCount', 'totalCount', 'timestamp')
            .get();

        const bestByUser = new Map<string, any>();
        snapshot.docs.forEach(docSnap => {
            const data = docSnap.data() as any;
            if (!data?.userId) return;
            const totalPoints = Number(data.totalPoints ?? data.points ?? 0);
            const existing = bestByUser.get(data.userId);
            const existingPoints = existing ? Number(existing.totalPoints ?? existing.points ?? 0) : -1;
            if (!existing || totalPoints > existingPoints) {
                bestByUser.set(data.userId, data);
            }
        });

        const rankedRaw = Array.from(bestByUser.entries())
            .map(([uid, data]) => ({
                userId: uid,
                totalPoints: Number(data.totalPoints ?? data.points ?? 0),
                timestampMs: data.timestamp?.toDate?.().getTime?.() ?? 0,
            }))
            .sort((a, b) => (b.totalPoints - a.totalPoints) || (a.timestampMs - b.timestampMs));

        const userMap = new Map<string, any>();
        const chunkSize = 10;
        for (let i = 0; i < rankedRaw.length; i += chunkSize) {
            const chunk = rankedRaw.slice(i, i + chunkSize);
            const userDocs = await adminDb
                .collection('users')
                .where(AdminFieldPath.documentId(), 'in', chunk.map(entry => entry.userId))
                .select('displayName', 'username', 'avatar', 'photoURL', 'equippedFrameUrl', 'equippedBadgeId')
                .get();
            userDocs.docs.forEach(docSnap => {
                userMap.set(docSnap.id, docSnap.data() as any);
            });
        }

        const entries: ExamLeaderboardEntry[] = rankedRaw.map((entry, index) => {
            const userData = userMap.get(entry.userId) || null;
            return {
                userId: entry.userId,
                rank: index + 1,
                displayName: userData?.displayName || userData?.username || 'Öğrenci',
                avatar: userData?.avatar ?? null,
                photoURL: userData?.photoURL ?? null,
                equippedFrameUrl: userData?.equippedFrameUrl ?? null,
                equippedBadgeId: userData?.equippedBadgeId ?? null,
                totalPoints: entry.totalPoints,
                isCurrentUser: entry.userId === userId,
            };
        });

        return { success: true, entries };
    } catch (error: any) {
        console.error(`Error fetching leaderboard for ${assignmentId}:`, error);
        return { success: false, error: 'Sıralama alınamadı.' };
    }
}

/**
 * Deneme sorularını getirir.
 * Beceri temelli deneme soruları önce statik `examQuestions` dosyalarından okunur;
 * bulunamayanlar `examQuestions` ve ardından `questions` koleksiyonundan tamamlanır.
 */
export async function getDenemeQuestionsAction({
    questionIds,
    topicId,
}: {
    questionIds: string[];
    topicId?: string;
}): Promise<{ questions: Question[]; error?: string }> {
    noStore();
    if (!questionIds || questionIds.length === 0) {
        return { error: 'Bu deneme için soru bulunamadı.', questions: [] };
    }

    try {
        await ensureContainerCurriculumFresh().catch(() => false);
        const adminDb = getAdminDb();
        const orderedQuestions = await resolveDenemeQuestions(adminDb, questionIds, {
            staticTopicId: topicId,
        });
        return { questions: JSON.parse(JSON.stringify(orderedQuestions)) };
    } catch (e: any) {
        console.error("Error fetching exam questions:", e);
        return { error: 'Deneme soruları alınırken bir hata oluştu.', questions: [] };
    }
}

/**
 * Deneme çözme ekranı için tek çağrıda:
 * - atamayı doğrular (otomatik denemeler statik dosyadan, özel denemeler canlı),
 * - daha önce çözülüp çözülmediğini kontrol eder,
 * - soruları statik öncelikli getirir.
 * Böylece istemci tarafında art arda Firestore istekleri oluşmaz.
 */
export async function getDenemeAttemptAction({
    assignmentId,
    userId,
}: {
    assignmentId: string;
    userId: string;
}): Promise<{
    success: boolean;
    alreadySolved?: boolean;
    questions?: Question[];
    error?: string;
}> {
    noStore();
    if (!assignmentId || !userId) {
        return { success: false, error: 'Eksik bilgi.' };
    }

    try {
        await ensureContainerCurriculumFresh().catch(() => false);
        const adminDb = getAdminDb();
        const resolved = await resolveDenemeAssignment(adminDb, assignmentId);
        if (!resolved) {
            return { success: false, error: 'Atama bulunamadı.' };
        }

        const { assignment } = resolved;
        const questionIds: string[] = Array.isArray(assignment.questionIds)
            ? assignment.questionIds
            : [];

        const solvedBefore = await hasSolvedDeneme(adminDb, assignmentId, userId);
        if (solvedBefore) {
            return { success: true, alreadySolved: true, questions: [] };
        }

        if (questionIds.length === 0) {
            return { success: false, error: 'Soru bilgisi bulunamadı.' };
        }

        const staticTopicId = assignment.isAutoExam
            ? assignment.autoExamTopicId || assignment.topicIds?.[0]
            : undefined;
        const orderedQuestions = await resolveDenemeQuestions(adminDb, questionIds, { staticTopicId });

        if (orderedQuestions.length === 0) {
            return { success: false, error: 'Deneme soruları bulunamadı.' };
        }

        return {
            success: true,
            questions: JSON.parse(JSON.stringify(orderedQuestions)),
        };
    } catch (e: any) {
        console.error('Error loading deneme attempt:', e);
        return { success: false, error: 'Veri alınırken bir hata oluştu.' };
    }
}

/**
 * Deneme sonucunu sunucu tarafında hesaplar ve kaydeder.
 * - Puanlama: Kolay 300, Orta 400, Zor 500 XP (soru başına, doğru cevap için)
 * - Tüm sorular doğruysa +500 XP "Tam Çözüm Ödülü"
 * - Her deneme yalnızca BİR KEZ çözülebilir ve BİR KEZ puan kazandırır.
 * İstemciden gelen puan/doğru sayısı dikkate alınmaz; puan sunucuda hesaplanır.
 */
export async function submitDenemeScoreAction(
    userId: string | null,
    context: string,
    answers: (string | boolean | null)[]
): Promise<{
    success: boolean;
    alreadySolved?: boolean;
    points?: number;
    awardedBonus?: number;
    totalPoints?: number;
    correctCount?: number;
    totalCount?: number;
    isLate?: boolean;
    error?: string;
}> {
    if (!userId) {
        return { success: false, error: "Kullanıcı girişi yapılmamış." };
    }

    const assignmentId = context.replace("Deneme ID: ", "").trim();
    if (!assignmentId) {
        return { success: false, error: "Deneme bilgisi bulunamadı." };
    }

    try {
        await ensureContainerCurriculumFresh().catch(() => false);
        const adminDb = getAdminDb();

        // Otomatik denemeler statik dosyadan (0 Firestore okuması), özel denemeler canlı okunur.
        const resolved = await resolveDenemeAssignment(adminDb, assignmentId);
        if (!resolved) {
            return { success: false, error: "Deneme bulunamadı." };
        }

        const { assignment } = resolved;
        const questionIds: string[] = Array.isArray(assignment.questionIds) ? assignment.questionIds : [];
        if (questionIds.length === 0) {
            return { success: false, error: "Bu denemede soru bulunamadı." };
        }

        const staticTopicId = assignment.isAutoExam
            ? assignment.autoExamTopicId || assignment.topicIds?.[0]
            : undefined;
        const orderedQuestions = await resolveDenemeQuestions(adminDb, questionIds, { staticTopicId });
        if (orderedQuestions.length === 0) {
            return { success: false, error: "Deneme soruları bulunamadı." };
        }

        const normalizedAnswers = orderedQuestions.map((_, index) => answers?.[index] ?? null);
        const calculated = calculateDenemeScore(orderedQuestions, normalizedAnswers);

        // Eski (rastgele kimlikli) sonuç kayıtları da tek seferlik kurala dahildir.
        // Yalnızca bu kullanıcıya ait kayıtlar sorgulanır (tüm katılımcılar okunmaz).
        const hasLegacyAttempt = await hasSolvedDeneme(adminDb, assignmentId, userId);
        if (hasLegacyAttempt) {
            return {
                success: false,
                alreadySolved: true,
                error: "Bu denemeyi zaten çözdünüz. Her deneme yalnızca bir kez çözülebilir.",
            };
        }

        const mainEventRef = adminDb.collection('scoreEvents').doc(buildDenemeMainEventId(assignmentId, userId));
        const bonusEventRef = adminDb.collection('scoreEvents').doc(buildDenemeBonusEventId(assignmentId, userId));
        const userRef = adminDb.collection('users').doc(userId);

        const dueDate = assignment.dueDate ? new Date(assignment.dueDate) : null;
        const isLate = dueDate && !Number.isNaN(dueDate.getTime()) ? new Date() > dueDate : false;

        const transactionResult = await adminDb.runTransaction(async (tx) => {
            const existingEvent = await tx.get(mainEventRef);
            if (existingEvent.exists) {
                return { alreadySolved: true as const };
            }

            const userSnap = await tx.get(userRef);
            if (!userSnap.exists) {
                throw new Error('Kullanıcı bulunamadı.');
            }

            if (calculated.totalPoints > 0) {
                tx.update(userRef, { score: AdminFieldValue.increment(calculated.totalPoints) });
            }

            tx.set(mainEventRef, {
                userId,
                points: calculated.score,
                timestamp: AdminFieldValue.serverTimestamp(),
                gameType: 'Deneme',
                context,
                answers: normalizedAnswers,
                correctCount: calculated.correctCount,
                totalCount: calculated.totalCount,
                fullBonus: calculated.fullBonus,
                totalPoints: calculated.totalPoints,
                isLateSubmission: isLate,
            });

            if (calculated.fullBonus > 0) {
                tx.set(bonusEventRef, {
                    userId,
                    points: calculated.fullBonus,
                    timestamp: AdminFieldValue.serverTimestamp(),
                    gameType: 'Deneme Bonusu',
                    context: buildDenemeBonusContext(assignmentId),
                    relatedContext: context,
                });
            }

            return { alreadySolved: false as const };
        });

        if (transactionResult.alreadySolved) {
            return {
                success: false,
                alreadySolved: true,
                error: "Bu denemeyi zaten çözdünüz. Her deneme yalnızca bir kez çözülebilir.",
            };
        }

        return {
            success: true,
            points: calculated.score,
            awardedBonus: calculated.fullBonus,
            totalPoints: calculated.totalPoints,
            correctCount: calculated.correctCount,
            totalCount: calculated.totalCount,
            isLate,
        };

    } catch (error: any) {
        console.error("Error submitting Deneme score:", error);
        return { success: false, error: "Skor kaydedilirken bir hata oluştu." };
    }
}