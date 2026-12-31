

'use server';

import { getAdminDb } from "@/lib/firebase-admin";
import { FieldPath as AdminFieldPath } from 'firebase-admin/firestore';
import type { Assignment, ScoreEvent, Question } from '@/lib/types';
import { buildDenemeBonusEventId } from '@/lib/deneme-scoring';
import { unstable_noStore as noStore } from 'next/cache';
import { ensureContainerCurriculumFresh } from '@/lib/live-curriculum-sync';
import {
    resolveDenemeAssignment,
    resolveDenemeQuestions,
    toIsoString,
} from '@/lib/deneme-server';

export type ExamRankingEntry = {
    userId: string;
    rank: number;
    displayName: string;
    avatar?: string | null;
    photoURL?: string | null;
    equippedFrameUrl?: string | null;
    equippedBadgeId?: string | null;
    totalPoints: number;
    correctCount?: number;
    totalCount?: number;
    isCurrentUser: boolean;
};

export type ExamResultDetails = {
    assignment: Assignment;
    questions: Question[];
    studentAnswers: (string | boolean | null)[];
    scoreEvent: ScoreEvent;
    bonusPoints?: number;
    ranking: ExamRankingEntry[];
    rank?: number;
    totalParticipants: number;
};

export async function getExamResultDetails(assignmentId: string, userId: string): Promise<{ success: boolean; data?: ExamResultDetails; error?: string }> {
    noStore();
    if (!assignmentId || !userId) {
        return { success: false, error: 'Eksik bilgi.' };
    }

    try {
        await ensureContainerCurriculumFresh().catch(() => false);
        const adminDb = getAdminDb();
        const resolved = await resolveDenemeAssignment(adminDb, assignmentId);
        if (!resolved) {
            return { success: false, error: 'Deneme sınavı bulunamadı.' };
        }
        const assignment = resolved.assignment;

        const [scoreEventSnapshot, bonusSnap] = await Promise.all([
            adminDb.collection('scoreEvents')
                .where('userId', '==', userId)
                .where('gameType', '==', 'Deneme')
                .where('context', '==', `Deneme ID: ${assignmentId}`)
                .select('userId', 'points', 'totalPoints', 'gameType', 'context', 'answers', 'correctCount', 'totalCount', 'fullBonus', 'timestamp', 'isLateSubmission')
                .limit(1)
                .get(),
            adminDb.collection('scoreEvents').doc(buildDenemeBonusEventId(assignmentId, userId)).get(),
        ]);

        if (scoreEventSnapshot.empty) {
            return { success: false, error: 'Bu deneme için bir sonuç kaydı bulunamadı.' };
        }

        const scoreEventDoc = scoreEventSnapshot.docs[0];
        const scoreEventData = scoreEventDoc.data() as any;
        const scoreEvent: ScoreEvent = {
            id: scoreEventDoc.id,
            ...scoreEventData,
            timestamp: toIsoString(scoreEventData.timestamp),
        } as ScoreEvent;

        const bonusPoints = bonusSnap.exists ? (Number((bonusSnap.data() as any)?.points) || 0) : 0;

        // Denemeyi çözen tüm öğrencilerin sıralamasını (toplam puan = soru puanı + tam çözüm bonusu)
        // tek seferde hesapla; sonuç sayfasında çözümlerle birlikte gösterilir.
        const ranking: ExamRankingEntry[] = [];
        let currentRank: number | undefined;
        try {
            const rankingSnapshot = await adminDb.collection('scoreEvents')
                .where('gameType', '==', 'Deneme')
                .where('context', '==', `Deneme ID: ${assignmentId}`)
                .select('userId', 'totalPoints', 'points', 'correctCount', 'totalCount', 'timestamp')
                .get();
            const bestByUser = new Map<string, any>();
            rankingSnapshot.docs.forEach((docSnap) => {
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
                    correctCount: typeof data.correctCount === 'number' ? data.correctCount : undefined,
                    totalCount: typeof data.totalCount === 'number' ? data.totalCount : undefined,
                    timestampMs: data.timestamp?.toDate?.().getTime?.() ?? 0,
                }))
                .sort((a, b) => (b.totalPoints - a.totalPoints) || (a.timestampMs - b.timestampMs));

            const userMap = new Map<string, any>();
            const chunkSize = 10;
            for (let i = 0; i < rankedRaw.length; i += chunkSize) {
                const chunk = rankedRaw.slice(i, i + chunkSize);
                const userDocs = await adminDb
                    .collection('users')
                    .where(AdminFieldPath.documentId(), 'in', chunk.map((entry) => entry.userId))
                    .select('displayName', 'username', 'avatar', 'photoURL', 'equippedFrameUrl', 'equippedBadgeId')
                    .get();
                userDocs.docs.forEach((docSnap) => {
                    userMap.set(docSnap.id, docSnap.data() as any);
                });
            }

            rankedRaw.forEach((entry, index) => {
                const userData = userMap.get(entry.userId) || null;
                const rank = index + 1;
                if (entry.userId === userId) currentRank = rank;
                ranking.push({
                    userId: entry.userId,
                    rank,
                    displayName: userData?.displayName || userData?.username || 'Öğrenci',
                    avatar: userData?.avatar ?? null,
                    photoURL: userData?.photoURL ?? null,
                    equippedFrameUrl: userData?.equippedFrameUrl ?? null,
                    equippedBadgeId: userData?.equippedBadgeId ?? null,
                    totalPoints: entry.totalPoints,
                    correctCount: entry.correctCount,
                    totalCount: entry.totalCount,
                    isCurrentUser: entry.userId === userId,
                });
            });
        } catch (rankingError) {
            console.error('Error fetching deneme ranking:', rankingError);
        }

        if (!assignment.questionIds || assignment.questionIds.length === 0) {
            return { success: false, error: 'Denemede soru bulunamadı.' };
        }

        const staticTopicId = assignment.isAutoExam
            ? assignment.autoExamTopicId || assignment.topicIds?.[0]
            : undefined;
        // Ensure the order of questions matches the order of answers (statik öncelikli)
        const orderedQuestions = await resolveDenemeQuestions(adminDb, assignment.questionIds, {
            staticTopicId,
        });

        const finalData: ExamResultDetails = {
            assignment,
            questions: orderedQuestions,
            studentAnswers: scoreEvent.answers || [],
            scoreEvent: scoreEvent,
            bonusPoints,
            ranking,
            rank: currentRank,
            totalParticipants: ranking.length,
        };

        return { 
            success: true, 
            data: JSON.parse(JSON.stringify(finalData))
        };

    } catch (e: any) {
        console.error("Error fetching exam result details:", e);
        return { success: false, error: 'Sınav sonuçları alınırken bir hata oluştu.' };
    }
}
