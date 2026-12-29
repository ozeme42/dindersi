'use server';

import { db } from "@/lib/firebase";
import { getAdminDb } from "@/lib/firebase-admin";
import { FieldValue as AdminFieldValue } from "firebase-admin/firestore";
import { 
    collection, query, where, getDocs, orderBy, Timestamp, doc, getDoc 
} from "firebase/firestore";
import type { Assignment, ScoreEvent, Question, UserProfile } from "@/lib/types";
import {
    buildDenemeBonusContext,
    buildDenemeBonusEventId,
    buildDenemeMainEventId,
    calculateDenemeScore,
} from "@/lib/deneme-scoring";
import { unstable_noStore as noStore } from 'next/cache';

// --- TİP TANIMLAMALARI ---
type EnrichedAssignment = Assignment & {
    solvedEvent?: ScoreEvent;
    rank?: number;
    totalParticipants?: number;
}

/**
 * Öğrencinin denemelerini listeler ve çözülme durumlarını zenginleştirir.
 */
export async function getStudentExams(userId?: string): Promise<{ success: boolean; data?: EnrichedAssignment[]; error?: string }> {
    noStore();

    if (!userId) {
        return { success: false, error: 'Kullanıcı girişi yapılmamış.' };
    }

    try {
        const assignmentsQuery = query(
            collection(db, 'assignments'),
            where("assignedTo", "array-contains", userId),
            where("assignmentType", "==", "deneme"),
            orderBy("createdAt", "desc")
        );

        const assignmentsSnapshot = await getDocs(assignmentsQuery);
        const examEntries: { id: string; data: any }[] = assignmentsSnapshot.docs.map(docSnap => ({
            id: docSnap.id,
            data: docSnap.data(),
        }));
        const seenExamIds = new Set(examEntries.map(entry => entry.id));

        // Otomatik oluşturulan konu denemeleri öğrenciye doğrudan atanmaz;
        // öğrencinin sınıf seviyesine (örn. "5 - A" → 5) göre otomatik görünür.
        try {
            const studentSnap = await getDoc(doc(db, 'users', userId));
            const studentClass = String(studentSnap.exists() ? (studentSnap.data() as any)?.class || '' : '');
            const gradeMatch = studentClass.match(/\d+/);
            const studentGrade = gradeMatch ? gradeMatch[0] : '';
            if (studentGrade) {
                const autoAssignmentsQuery = query(
                    collection(db, 'assignments'),
                    where('isAutoExam', '==', true)
                );
                const autoSnapshot = await getDocs(autoAssignmentsQuery);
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
        } catch (autoError) {
            console.error('Error fetching auto exams:', autoError);
        }

        const enrichedExams: EnrichedAssignment[] = [];

        for (const examEntry of examEntries) {
            const assignmentData = examEntry.data;
            const assignment: Assignment = {
                ...assignmentData,
                id: examEntry.id,
                createdAt: assignmentData.createdAt
                    ? ((assignmentData.createdAt as Timestamp)?.toDate?.().toISOString?.() || new Date(assignmentData.createdAt).toISOString())
                    : new Date().toISOString(),
                startDate: assignmentData.startDate ? (assignmentData.startDate as Timestamp).toDate().toISOString() : undefined,
                dueDate: assignmentData.dueDate ? (assignmentData.dueDate as Timestamp).toDate().toISOString() : undefined,
            } as Assignment;

            const context = `Deneme ID: ${assignment.id}`;
            const scoreEventsQuery = query(
                collection(db, 'scoreEvents'),
                where("gameType", "==", "Deneme"),
                where("context", "==", context)
            );

            const scoreEventsSnapshot = await getDocs(scoreEventsQuery);
            const allParticipantsEvents = scoreEventsSnapshot.docs.map(doc => doc.data() as ScoreEvent);
            
            const solvedEventData = allParticipantsEvents.find(e => e.userId === userId) || null;

            let rank: number | undefined = undefined;
            const totalParticipants = allParticipantsEvents.length;
            
            let solvedEvent: EnrichedAssignment['solvedEvent'] = undefined;
            if(solvedEventData) {
                const getTotalPoints = (event: ScoreEvent) =>
                    Number((event as any).totalPoints ?? event.points ?? 0);
                allParticipantsEvents.sort((a, b) => getTotalPoints(b) - getTotalPoints(a));
                rank = allParticipantsEvents.findIndex(e => e.userId === userId) + 1;
                
                const studentDocId = scoreEventsSnapshot.docs.find(d => d.data().userId === userId)?.id;
                
                solvedEvent = {
                    ...solvedEventData,
                    id: studentDocId || '',
                    timestamp: (solvedEventData.timestamp as any)?.toDate().toISOString()
                }
            }
            
            enrichedExams.push({
                ...assignment,
                solvedEvent: solvedEvent,
                rank,
                totalParticipants,
            });
        }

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
        if (error.code === 'failed-precondition') {
            return { success: false, error: `Veritabanı indeksi eksik.`};
        }
        return { success: false, error: 'Deneme sınavları alınırken bir hata oluştu.' };
    }
}

// Deneme sorularını istemciye güvenli biçimde taşımak için Timestamp gibi
// sunucu nesnelerini ayıklar; beceri temelli alanları da korur.
function mapQuestionData(id: string, data: any): Question {
    const question: Question = {
        id,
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
    };

    if (question.type === 'Doğru/Yanlış') {
        if (typeof question.isTrue === 'boolean') {
            question.correctAnswer = question.isTrue ? 'Doğru' : 'Yanlış';
        }
    }
    return question;
}

/**
 * Deneme sorularını getirir.
 * Beceri temelli deneme soruları `examQuestions` koleksiyonundadır; geriye dönük
 * uyumluluk için bulunamayanlar `questions` koleksiyonundan okunur.
 */
export async function getDenemeQuestionsAction({ questionIds }: { questionIds: string[] }): Promise<{ questions: Question[]; error?: string }> {
    noStore();
    if (!questionIds || questionIds.length === 0) {
        return { error: 'Bu deneme için soru bulunamadı.', questions: [] };
    }

    try {
        const questionMap = new Map<string, Question>();

        const fetchFrom = async (collectionName: 'examQuestions' | 'questions', ids: string[]) => {
            const uniqueIds = Array.from(new Set(ids.filter(id => !questionMap.has(id))));
            if (uniqueIds.length === 0) return;
            const docs = await Promise.all(
                uniqueIds.map(id => getDoc(doc(db, collectionName, id)))
            );
            docs.forEach(docSnap => {
                if (docSnap.exists()) {
                    questionMap.set(docSnap.id, mapQuestionData(docSnap.id, docSnap.data()));
                }
            });
        };

        await fetchFrom('examQuestions', questionIds);
        await fetchFrom('questions', questionIds);

        const orderedQuestions = questionIds
            .map(id => questionMap.get(id))
            .filter(Boolean) as Question[];

        return { questions: JSON.parse(JSON.stringify(orderedQuestions)) };

    } catch (e: any) {
        console.error("Error fetching exam questions:", e);
        return { error: 'Deneme soruları alınırken bir hata oluştu.', questions: [] };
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
        const adminDb = getAdminDb();
        const assignmentRef = adminDb.collection('assignments').doc(assignmentId);
        const assignmentSnap = await assignmentRef.get();
        if (!assignmentSnap.exists) {
            return { success: false, error: "Deneme bulunamadı." };
        }

        const assignmentData = assignmentSnap.data() as any;
        const questionIds: string[] = Array.isArray(assignmentData.questionIds) ? assignmentData.questionIds : [];
        if (questionIds.length === 0) {
            return { success: false, error: "Bu denemede soru bulunamadı." };
        }

        // Soruları sırasıyla getir (examQuestions öncelikli, yedek questions koleksiyonu)
        const questionMap = new Map<string, Question>();
        const fetchFrom = async (collectionName: 'examQuestions' | 'questions', ids: string[]) => {
            const uniqueIds = Array.from(new Set(ids.filter(id => !questionMap.has(id))));
            if (uniqueIds.length === 0) return;
            const docs = await adminDb.getAll(...uniqueIds.map(id => adminDb.collection(collectionName).doc(id)));
            docs.forEach(docSnap => {
                if (!docSnap.exists) return;
                const data = docSnap.data() as any;
                questionMap.set(docSnap.id, {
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

        await fetchFrom('examQuestions', questionIds);
        await fetchFrom('questions', questionIds);

        const orderedQuestions = questionIds.map(id => questionMap.get(id)).filter(Boolean) as Question[];
        if (orderedQuestions.length === 0) {
            return { success: false, error: "Deneme soruları bulunamadı." };
        }

        const normalizedAnswers = orderedQuestions.map((_, index) => answers?.[index] ?? null);
        const calculated = calculateDenemeScore(orderedQuestions, normalizedAnswers);

        // Eski (rastgele kimlikli) sonuç kayıtlarını da kontrol et: tek seferlik kural.
        const existingEventsSnap = await adminDb.collection('scoreEvents')
            .where('gameType', '==', 'Deneme')
            .where('context', '==', context)
            .get();
        const hasLegacyAttempt = existingEventsSnap.docs.some(d => (d.data() as any)?.userId === userId);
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

        const dueDate = assignmentData.dueDate
            ? (typeof assignmentData.dueDate?.toDate === 'function' ? assignmentData.dueDate.toDate() : new Date(assignmentData.dueDate))
            : null;
        const isLate = dueDate ? new Date() > dueDate : false;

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