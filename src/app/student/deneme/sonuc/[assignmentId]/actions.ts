

'use server';

import { db } from "@/lib/firebase";
import { collection, query, where, getDocs, doc, getDoc, Timestamp } from 'firebase/firestore';
import type { Assignment, ScoreEvent, Question, UserProfile } from '@/lib/types';
import { buildDenemeBonusEventId } from '@/lib/deneme-scoring';
import { unstable_noStore as noStore } from 'next/cache';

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
        const assignmentRef = doc(db, 'assignments', assignmentId);
        const assignmentSnap = await getDoc(assignmentRef);

        if (!assignmentSnap.exists()) {
            return { success: false, error: 'Deneme sınavı bulunamadı.' };
        }
        
        const assignmentData = assignmentSnap.data();
        const assignment: Assignment = { 
            id: assignmentSnap.id, 
            ...assignmentData,
            createdAt: (assignmentData.createdAt as Timestamp)?.toDate().toISOString(),
            dueDate: assignmentData.dueDate ? (assignmentData.dueDate as Timestamp).toDate().toISOString() : undefined,
        } as Assignment;


        const scoreEventQuery = query(
            collection(db, 'scoreEvents'),
            where('userId', '==', userId),
            where('gameType', '==', 'Deneme'),
            where('context', '==', `Deneme ID: ${assignmentId}`)
        );
        const scoreEventSnapshot = await getDocs(scoreEventQuery);
        
        if (scoreEventSnapshot.empty) {
            return { success: false, error: 'Bu deneme için bir sonuç kaydı bulunamadı.' };
        }

        const scoreEventDoc = scoreEventSnapshot.docs[0];
        const scoreEventData = scoreEventDoc.data();
        const scoreEvent: ScoreEvent = {
            id: scoreEventDoc.id,
            ...scoreEventData,
            timestamp: (scoreEventData.timestamp as Timestamp)?.toDate().toISOString(),
        } as ScoreEvent;

        let bonusPoints = 0;
        try {
            const bonusSnap = await getDoc(doc(db, 'scoreEvents', buildDenemeBonusEventId(assignmentId, userId)));
            if (bonusSnap.exists()) {
                bonusPoints = Number((bonusSnap.data() as any)?.points) || 0;
            }
        } catch {
            bonusPoints = 0;
        }

        // Denemeyi çözen tüm öğrencilerin sıralamasını (toplam puan = soru puanı + tam çözüm bonusu)
        // tek seferde hesapla; sonuç sayfasında çözümlerle birlikte gösterilir.
        const ranking: ExamRankingEntry[] = [];
        let currentRank: number | undefined;
        try {
            const rankingSnapshot = await getDocs(
                query(
                    collection(db, 'scoreEvents'),
                    where('gameType', '==', 'Deneme'),
                    where('context', '==', `Deneme ID: ${assignmentId}`)
                )
            );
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

            const userDocs = await Promise.all(
                rankedRaw.map((entry) => getDoc(doc(db, 'users', entry.userId)))
            );

            rankedRaw.forEach((entry, index) => {
                const userData = userDocs[index].exists() ? (userDocs[index].data() as any) : null;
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

        const questionsMap = new Map<string, Question>();

        const fetchFromCollection = async (collectionName: 'examQuestions' | 'questions', ids: string[]) => {
            const uniqueIds = Array.from(new Set(ids.filter(id => !questionsMap.has(id))));
            if (uniqueIds.length === 0) return;
            const docs = await Promise.all(uniqueIds.map(id => getDoc(doc(db, collectionName, id))));
            docs.forEach(docSnap => {
                if (!docSnap.exists()) return;
                const data = docSnap.data();
                questionsMap.set(docSnap.id, {
                    id: docSnap.id,
                    text: data.text || data.statement || '',
                    type: data.type,
                    options: data.options,
                    difficulty: data.difficulty,
                    courseId: data.courseId,
                    courseName: data.courseName,
                    unitId: data.unitId,
                    topicId: data.topicId,
                    topic: data.topic,
                    correctAnswer: data.correctAnswer,
                    explanation: data.explanation,
                    isTrue: data.isTrue,
                    classId: data.classId,
                    className: data.className,
                    isSkillBased: data.isSkillBased,
                    skillArea: data.skillArea,
                    stimulusType: data.stimulusType,
                    stimulusTitle: data.stimulusTitle,
                    stimulusText: data.stimulusText,
                    stimulusImageUrl: data.stimulusImageUrl,
                } as Question);
            });
        };

        await fetchFromCollection('examQuestions', assignment.questionIds);
        await fetchFromCollection('questions', assignment.questionIds);

        // Ensure the order of questions matches the order of answers
        const orderedQuestions = assignment.questionIds.map(id => questionsMap.get(id)).filter(Boolean) as Question[];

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
