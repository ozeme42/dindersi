'use server';

import { unstable_noStore as noStore } from 'next/cache';
import { FieldPath as AdminFieldPath } from 'firebase-admin/firestore';
import { getAdminDb } from '@/lib/firebase-admin';
import { requireTeacher, serializeFirestoreData } from '@/lib/server-auth';
import type { Assignment, Question, UserProfile } from '@/lib/types';
import { calculateDenemeScore, isQuestionAnswerCorrect } from '@/lib/deneme-scoring';
import { ensureContainerCurriculumFresh, isStaticCurriculumSyncHealthy } from '@/lib/live-curriculum-sync';
import {
    getStaticSkillQuestionsForTopic,
    lookupStaticSkillQuestionsByIds,
} from '@/lib/exam-questions-static';
import { resolveDenemeAssignment } from '@/lib/deneme-server';

const DENEME_GAME_TYPE = 'Deneme';

function buildDenemeContext(assignmentId: string): string {
    return `Deneme ID: ${assignmentId}`;
}

function toTimeMs(value: any): number {
    if (!value) return 0;
    if (typeof value?.toDate === 'function') return value.toDate().getTime();
    if (value instanceof Date) return value.getTime();
    const parsed = new Date(value).getTime();
    return Number.isFinite(parsed) ? parsed : 0;
}

function toIsoString(value: any): string | null {
    if (!value) return null;
    if (typeof value?.toDate === 'function') return value.toDate().toISOString();
    if (value instanceof Date) return value.toISOString();
    const parsed = new Date(value);
    return Number.isFinite(parsed.getTime()) ? parsed.toISOString() : null;
}

function getComparableAnswer(answer: unknown, isTrueFalseQuestion: boolean): string {
    if (answer === null || answer === undefined) return '__blank__';
    if (typeof answer === 'boolean') return answer ? 'Doğru' : 'Yanlış';
    const text = String(answer).trim();
    if (!text) return '__blank__';
    if (isTrueFalseQuestion) {
        if (text === 'Doğru' || text.toLowerCase() === 'true') return 'Doğru';
        if (text === 'Yanlış' || text.toLowerCase() === 'false') return 'Yanlış';
    }
    return text;
}

function isBlankAnswer(answer: unknown): boolean {
    return answer === null || answer === undefined || String(answer).trim() === '';
}

function mapQuestionData(id: string, rawData: any): Question {
    const data = rawData || {};
    const question: Question = {
        id,
        text: data.text || data.statement || '',
        type: data.type,
        options: Array.isArray(data.options) ? data.options.map((opt: any) => String(opt ?? '')) : undefined,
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
        } else if (question.correctAnswer === 'true') {
            question.correctAnswer = 'Doğru';
        } else if (question.correctAnswer === 'false') {
            question.correctAnswer = 'Yanlış';
        }
    }

    return question;
}

/**
 * Deneme sorularını bulundukları koleksiyonlardan (`examQuestions` → `questions`)
 * sırayla getirir. Eksik soru olursa cevap sıralaması kaymasın diye yer tutucu döner.
 */
async function fetchOrderedQuestions(
    adminDb: FirebaseFirestore.Firestore,
    questionIds: string[],
    staticTopicId?: string
): Promise<Question[]> {
    const ids = (questionIds || []).filter(Boolean);
    if (ids.length === 0) return [];

    const uniqueIds = Array.from(new Set(ids));
    const found = new Map<string, Question>();

    // Statik dosyalar güncelse soruları diskten oku (0 Firestore okuması).
    if (isStaticCurriculumSyncHealthy()) {
        if (staticTopicId) {
            const topicQuestions = await getStaticSkillQuestionsForTopic(staticTopicId);
            if (topicQuestions) {
                const required = new Set(uniqueIds);
                for (const q of topicQuestions) {
                    if (required.has(q.id) && !found.has(q.id)) {
                        found.set(q.id, mapQuestionData(q.id, q));
                    }
                }
            }
        }
        const remainingForIndex = uniqueIds.filter(id => !found.has(id));
        if (remainingForIndex.length > 0) {
            const staticFound = await lookupStaticSkillQuestionsByIds(remainingForIndex);
            staticFound.forEach((question, id) => {
                if (!found.has(id)) found.set(id, mapQuestionData(id, question));
            });
        }
    }

    const fetchFromCollection = async (collectionName: 'examQuestions' | 'questions', idList: string[]) => {
        for (let i = 0; i < idList.length; i += 100) {
            const chunk = idList.slice(i, i + 100);
            if (chunk.length === 0) continue;
            const snaps = await adminDb.getAll(...chunk.map(id => adminDb.collection(collectionName).doc(id)));
            for (const snap of snaps) {
                if (!snap.exists || found.has(snap.id)) continue;
                found.set(snap.id, mapQuestionData(snap.id, serializeFirestoreData(snap.data())));
            }
        }
    };

    const missingFromStatic = uniqueIds.filter(id => !found.has(id));
    if (missingFromStatic.length > 0) {
        await fetchFromCollection('examQuestions', missingFromStatic);
        const missingIds = uniqueIds.filter(id => !found.has(id));
        if (missingIds.length > 0) {
            await fetchFromCollection('questions', missingIds);
        }
    }

    return ids.map(id => found.get(id) || ({
        id,
        text: 'Soru içeriği bulunamadı.',
        type: 'Çoktan Seçmeli',
        options: [],
        correctAnswer: '',
    } as Question));
}

async function fetchUsersMap(
    adminDb: FirebaseFirestore.Firestore,
    userIds: string[]
): Promise<Map<string, UserProfile>> {
    const uniqueIds = Array.from(new Set((userIds || []).filter(Boolean)));
    const users = new Map<string, UserProfile>();

    for (let i = 0; i < uniqueIds.length; i += 10) {
        const chunk = uniqueIds.slice(i, i + 10);
        if (chunk.length === 0) continue;
        const snaps = await adminDb
            .collection('users')
            .where(AdminFieldPath.documentId(), 'in', chunk)
            .select('displayName', 'username', 'avatar', 'photoURL', 'equippedFrameUrl', 'equippedBadgeId', 'class')
            .get();
        for (const snap of snaps.docs) {
            const data = serializeFirestoreData(snap.data()) as any;
            users.set(snap.id, { uid: snap.id, ...data } as UserProfile);
        }
    }

    return users;
}

export type ExamResultOverviewItem = {
    id: string;
    title: string;
    className: string;
    courseName: string;
    unitName: string;
    topicName: string;
    isAutoExam: boolean;
    questionCount: number;
    assignedCount: number;
    participantCount: number;
    averagePoints: number;
    maxPoints: number;
    averageSuccessRate: number | null;
    lastAttemptAt: string | null;
    createdAt: string | null;
};

export type ExamResultsOverviewData = {
    exams: ExamResultOverviewItem[];
    totals: {
        examCount: number;
        examCountWithResults: number;
        totalParticipants: number;
        averageSuccessRate: number | null;
        topScore: number | null;
    };
};

export type ExamResultStudentRow = {
    userId: string;
    rank: number | null;
    displayName: string;
    username: string | null;
    avatar: string | null;
    photoURL: string | null;
    equippedFrameUrl: string | null;
    equippedBadgeId: string | null;
    class: string | null;
    attended: boolean;
    points: number;
    totalPoints: number;
    fullBonus: number;
    correctCount: number | null;
    wrongCount: number | null;
    blankCount: number | null;
    totalCount: number;
    successRate: number | null;
    answers: (string | boolean | null)[];
    timestamp: string | null;
    isLateSubmission: boolean;
};

export type ExamQuestionOptionStat = {
    value: string;
    label: string;
    count: number;
    percent: number;
    isCorrect: boolean;
    isBlank?: boolean;
};

export type ExamQuestionStat = {
    index: number;
    id: string;
    text: string;
    type: string;
    difficulty: string;
    skillArea: string;
    options: string[];
    correctAnswer: string;
    explanation: string;
    stimulusType: string;
    stimulusTitle: string;
    stimulusText: string;
    stimulusImageUrl: string;
    isSkillBased: boolean;
    correctCount: number;
    wrongCount: number;
    blankCount: number;
    successRate: number | null;
    optionsStats: ExamQuestionOptionStat[];
};

export type TeacherExamResultsDetail = {
    assignment: Assignment;
    questions: Question[];
    students: ExamResultStudentRow[];
    questionStats: ExamQuestionStat[];
    summary: {
        assignedCount: number;
        participantCount: number;
        nonParticipantCount: number;
        participationRate: number;
        averagePoints: number;
        maxPoints: number;
        averageCorrectCount: number | null;
        averageSuccessRate: number | null;
        totalQuestions: number;
        fullCorrectCount: number;
        lastAttemptAt: string | null;
    };
};

/**
 * Öğretmenin deneme sınavlarının sonuç özetlerini listeler.
 * Katılım, ortalama puan ve başarı oranı her deneme için toplu hesaplanır.
 */
export async function getTeacherExamResultsOverview(): Promise<{
    success: boolean;
    data?: ExamResultsOverviewData;
    error?: string;
}> {
    noStore();
    try {
        const caller = await requireTeacher();
        const adminDb = getAdminDb();

        let examQuery: FirebaseFirestore.Query = adminDb
            .collection('assignments')
            .where('assignmentType', '==', 'deneme');
        if (caller.role !== 'superadmin') {
            examQuery = examQuery.where('teacherId', '==', caller.uid);
        }

        const assignmentsSnap = await examQuery
            .select(
                'title',
                'className',
                'courseName',
                'unitName',
                'topicName',
                'isAutoExam',
                'questionIds',
                'assignedTo',
                'createdAt',
                'teacherId',
                'assignmentType',
            )
            .get();

        // Tüm deneme sonuçlarını çekmek yerine yalnızca bu öğretmenin denemelerine
        // ait event'leri, sadece gereken alanlarla ve 10'arlı `in` sorgularıyla oku.
        const examIds = assignmentsSnap.docs.map(docSnap => docSnap.id);
        const eventDocs: FirebaseFirestore.QueryDocumentSnapshot[] = [];
        for (let i = 0; i < examIds.length; i += 10) {
            const chunk = examIds.slice(i, i + 10);
            const chunkSnap = await adminDb
                .collection('scoreEvents')
                .where('context', 'in', chunk.map(id => buildDenemeContext(id)))
                .select('userId', 'context', 'totalPoints', 'points', 'correctCount', 'totalCount', 'timestamp')
                .get();
            eventDocs.push(...chunkSnap.docs);
        }

        // Aynı öğrencinin birden fazla kaydı varsa en yüksek puanlı olanı dikkate al.
        const bestEventsByExam = new Map<string, Map<string, any>>();
        eventDocs.forEach(docSnap => {
            const data = serializeFirestoreData(docSnap.data()) as any;
            const userId = String(data?.userId || '');
            const context = String(data?.context || '');
            if (!userId || !context) return;
            const match = context.match(/^Deneme ID:\s*(.+)$/);
            if (!match) return;
            const assignmentId = match[1].trim();
            if (!assignmentId) return;

            if (!bestEventsByExam.has(assignmentId)) {
                bestEventsByExam.set(assignmentId, new Map());
            }
            const byUser = bestEventsByExam.get(assignmentId)!;
            const totalPoints = Number(data.totalPoints ?? data.points ?? 0);
            const existing = byUser.get(userId);
            const existingPoints = existing ? Number(existing.totalPoints ?? existing.points ?? 0) : -Infinity;
            if (!existing || totalPoints > existingPoints) {
                byUser.set(userId, data);
            }
        });

        const exams: ExamResultOverviewItem[] = assignmentsSnap.docs.map(docSnap => {
            const data = serializeFirestoreData(docSnap.data()) as any;
            const assignment = { id: docSnap.id, ...data } as Assignment;
            const questionCount = Array.isArray(assignment.questionIds) ? assignment.questionIds.length : 0;
            const assignedCount = Array.isArray(assignment.assignedTo) ? assignment.assignedTo.length : 0;
            const events = Array.from(bestEventsByExam.get(docSnap.id)?.values() || []);
            const participantCount = events.length;

            let totalPointsSum = 0;
            let maxPoints = 0;
            let successSum = 0;
            let successSamples = 0;
            let lastAttemptMs = 0;

            events.forEach(event => {
                const totalPoints = Number(event.totalPoints ?? event.points ?? 0);
                totalPointsSum += totalPoints;
                if (totalPoints > maxPoints) maxPoints = totalPoints;

                const correctCount = typeof event.correctCount === 'number' ? event.correctCount : null;
                const totalCount = typeof event.totalCount === 'number' && event.totalCount > 0
                    ? event.totalCount
                    : questionCount;
                if (correctCount !== null && totalCount > 0) {
                    successSum += (correctCount / totalCount) * 100;
                    successSamples += 1;
                }

                const attemptMs = toTimeMs(event.timestamp);
                if (attemptMs > lastAttemptMs) lastAttemptMs = attemptMs;
            });

            return {
                id: docSnap.id,
                title: assignment.title || 'Deneme',
                className: assignment.className || '',
                courseName: assignment.courseName || '',
                unitName: assignment.unitName || '',
                topicName: assignment.topicName || '',
                isAutoExam: Boolean(assignment.isAutoExam),
                questionCount,
                assignedCount,
                participantCount,
                averagePoints: participantCount > 0 ? Math.round(totalPointsSum / participantCount) : 0,
                maxPoints,
                averageSuccessRate: successSamples > 0 ? Math.round(successSum / successSamples) : null,
                lastAttemptAt: lastAttemptMs > 0 ? new Date(lastAttemptMs).toISOString() : null,
                createdAt: toIsoString(data.createdAt),
            };
        });

        exams.sort((a, b) => {
            const aTime = toTimeMs(a.lastAttemptAt || a.createdAt);
            const bTime = toTimeMs(b.lastAttemptAt || b.createdAt);
            if (bTime !== aTime) return bTime - aTime;
            return a.title.localeCompare(b.title, 'tr');
        });

        const totalParticipants = exams.reduce((sum, exam) => sum + exam.participantCount, 0);
        const examsWithRate = exams.filter(exam => typeof exam.averageSuccessRate === 'number');
        const averageSuccessRate = examsWithRate.length > 0
            ? Math.round(examsWithRate.reduce((sum, exam) => sum + (exam.averageSuccessRate || 0), 0) / examsWithRate.length)
            : null;
        const topScore = exams.reduce((max, exam) => Math.max(max, exam.maxPoints), 0);

        return {
            success: true,
            data: {
                exams,
                totals: {
                    examCount: exams.length,
                    examCountWithResults: exams.filter(exam => exam.participantCount > 0).length,
                    totalParticipants,
                    averageSuccessRate,
                    topScore: topScore > 0 ? topScore : null,
                },
            },
        };
    } catch (error: any) {
        console.error('Error fetching exam results overview:', error);
        return {
            success: false,
            error: error?.message || 'Deneme sonuçları listelenirken bir hata oluştu.',
        };
    }
}

/**
 * Bir deneme sınavının ayrıntılı sonuçlarını getirir:
 * öğrenci sıralaması, cevap dökümleri ve soru bazlı analizler.
 */
export async function getTeacherExamResultsDetail(assignmentId: string): Promise<{
    success: boolean;
    data?: TeacherExamResultsDetail;
    error?: string;
}> {
    noStore();
    if (!assignmentId) {
        return { success: false, error: 'Deneme sınavı kimliği eksik.' };
    }

    try {
        const caller = await requireTeacher();
        const adminDb = getAdminDb();
        await ensureContainerCurriculumFresh().catch(() => false);

        const resolved = await resolveDenemeAssignment(adminDb, assignmentId);
        if (!resolved) {
            return { success: false, error: 'Deneme sınavı bulunamadı.' };
        }

        const assignment = resolved.assignment;
        const rawAssignment = assignment as any;
        if (caller.role !== 'superadmin' && rawAssignment.teacherId && rawAssignment.teacherId !== caller.uid) {
            return { success: false, error: 'Bu denemenin sonuçlarını görüntüleme yetkiniz yok.' };
        }

        const questionIds = Array.isArray(assignment.questionIds) ? assignment.questionIds : [];
        const staticTopicId = assignment.isAutoExam
            ? assignment.autoExamTopicId || assignment.topicIds?.[0]
            : undefined;

        const [questions, eventsSnap] = await Promise.all([
            fetchOrderedQuestions(adminDb, questionIds, staticTopicId),
            adminDb
                .collection('scoreEvents')
                .where('gameType', '==', DENEME_GAME_TYPE)
                .where('context', '==', buildDenemeContext(assignmentId))
                .select(
                    'userId',
                    'answers',
                    'correctCount',
                    'totalCount',
                    'points',
                    'totalPoints',
                    'fullBonus',
                    'timestamp',
                    'isLateSubmission',
                )
                .get(),
        ]);

        const totalQuestions = questions.length || questionIds.length;

        // Aynı öğrenci için birden fazla kayıt varsa en yüksek puanlı olanı kullan.
        const bestEventByUser = new Map<string, any>();
        eventsSnap.docs.forEach(docSnap => {
            const data = serializeFirestoreData(docSnap.data()) as any;
            const userId = String(data?.userId || '');
            if (!userId) return;
            const totalPoints = Number(data.totalPoints ?? data.points ?? 0);
            const existing = bestEventByUser.get(userId);
            const existingPoints = existing ? Number(existing.totalPoints ?? existing.points ?? 0) : -Infinity;
            if (!existing || totalPoints > existingPoints) {
                bestEventByUser.set(userId, data);
            }
        });

        // Sınavın hedef kitlesi: atanan öğrenciler; otomatik denemede sınıf seviyesi.
        const targetIds = new Set<string>(
            Array.isArray(assignment.assignedTo) ? assignment.assignedTo.filter(Boolean) : []
        );
        if (targetIds.size === 0) {
            let studentQuery: FirebaseFirestore.Query = adminDb
                .collection('users')
                .where('role', '==', 'student');
            if (caller.role !== 'superadmin' && caller.schoolName) {
                studentQuery = studentQuery.where('schoolName', '==', caller.schoolName);
            }
            const studentsSnap = await studentQuery.get();
            const targetGrade = String(
                assignment.targetGrade || (String(assignment.className || '').match(/\d+/) || [''])[0] || ''
            );
            studentsSnap.docs.forEach(docSnap => {
                const data = docSnap.data() as any;
                if (assignment.isAutoExam && targetGrade) {
                    const studentGrade = (String(data.class || data.className || '').match(/\d+/) || [''])[0];
                    if (studentGrade !== targetGrade) return;
                }
                targetIds.add(docSnap.id);
            });
        }

        const allUserIds = Array.from(new Set([...bestEventByUser.keys(), ...Array.from(targetIds)]));
        const usersMap = await fetchUsersMap(adminDb, allUserIds);

        type InternalRow = ExamResultStudentRow & { _timestampMs: number };

        const participantRows: InternalRow[] = [];
        bestEventByUser.forEach((event, userId) => {
            const user = usersMap.get(userId);
            const rawAnswers = Array.isArray(event.answers) ? event.answers : [];
            const hasAnswers = rawAnswers.length > 0;
            const answers: (string | boolean | null)[] = questions.map((_, index) => {
                const value = rawAnswers[index];
                return (value === undefined ? null : value) as string | boolean | null;
            });

            const calculated = hasAnswers && questions.length > 0
                ? calculateDenemeScore(questions, answers)
                : null;

            const correctCount = typeof event.correctCount === 'number'
                ? event.correctCount
                : (calculated ? calculated.correctCount : null);
            const storedTotalCount = typeof event.totalCount === 'number' && event.totalCount > 0
                ? event.totalCount
                : null;
            const totalCount = storedTotalCount ?? (calculated ? calculated.totalCount : totalQuestions);
            const points = Number(typeof event.points === 'number' ? event.points : (calculated?.score ?? 0));
            const fullBonus = Number(
                typeof event.fullBonus === 'number' ? event.fullBonus : (calculated?.fullBonus ?? 0)
            );
            const totalPoints = Number(
                typeof event.totalPoints === 'number' ? event.totalPoints : points + fullBonus
            );
            const blankCount = hasAnswers
                ? answers.filter(answer => isBlankAnswer(answer)).length
                : 0;
            const wrongCount = correctCount !== null
                ? Math.max(0, totalCount - correctCount - blankCount)
                : null;
            const successRate = correctCount !== null && totalCount > 0
                ? Math.round((correctCount / totalCount) * 100)
                : null;
            const timestamp = toIsoString(event.timestamp);

            participantRows.push({
                userId,
                rank: null,
                displayName: user?.displayName || user?.username || 'Öğrenci',
                username: user?.username ?? null,
                avatar: user?.avatar ?? null,
                photoURL: (user as any)?.photoURL ?? null,
                equippedFrameUrl: user?.equippedFrameUrl ?? null,
                equippedBadgeId: user?.equippedBadgeId ?? null,
                class: (user as any)?.class ?? null,
                attended: true,
                points,
                totalPoints,
                fullBonus,
                correctCount,
                wrongCount,
                blankCount,
                totalCount,
                successRate,
                answers,
                timestamp,
                isLateSubmission: Boolean(event.isLateSubmission),
                _timestampMs: toTimeMs(event.timestamp),
            });
        });

        participantRows.sort((a, b) => {
            if (b.totalPoints !== a.totalPoints) return b.totalPoints - a.totalPoints;
            if (a._timestampMs !== b._timestampMs) return a._timestampMs - b._timestampMs;
            return a.displayName.localeCompare(b.displayName, 'tr');
        });
        participantRows.forEach((row, index) => {
            row.rank = index + 1;
        });

        const participantIds = new Set(bestEventByUser.keys());
        const nonParticipantRows: ExamResultStudentRow[] = Array.from(targetIds)
            .filter(userId => !participantIds.has(userId))
            .map(userId => {
                const user = usersMap.get(userId);
                return {
                    userId,
                    rank: null,
                    displayName: user?.displayName || user?.username || 'Öğrenci',
                    username: user?.username ?? null,
                    avatar: user?.avatar ?? null,
                    photoURL: (user as any)?.photoURL ?? null,
                    equippedFrameUrl: user?.equippedFrameUrl ?? null,
                    equippedBadgeId: user?.equippedBadgeId ?? null,
                    class: (user as any)?.class ?? null,
                    attended: false,
                    points: 0,
                    totalPoints: 0,
                    fullBonus: 0,
                    correctCount: null,
                    wrongCount: null,
                    blankCount: null,
                    totalCount: totalQuestions,
                    successRate: null,
                    answers: [],
                    timestamp: null,
                    isLateSubmission: false,
                };
            })
            .sort((a, b) => a.displayName.localeCompare(b.displayName, 'tr'));

        const participantCount = participantRows.length;
        const targetCount = Math.max(targetIds.size, participantCount);
        const nonParticipantCount = nonParticipantRows.length;
        const participationRate = targetCount > 0
            ? Math.round((participantCount / targetCount) * 100)
            : 0;

        const totalPointsSum = participantRows.reduce((sum, row) => sum + row.totalPoints, 0);
        const maxPoints = participantRows.reduce((max, row) => Math.max(max, row.totalPoints), 0);
        const scoredRows = participantRows.filter(row => row.successRate !== null);
        const averageSuccessRate = scoredRows.length > 0
            ? Math.round(scoredRows.reduce((sum, row) => sum + (row.successRate || 0), 0) / scoredRows.length)
            : null;
        const correctRows = participantRows.filter(row => row.correctCount !== null);
        const averageCorrectCount = correctRows.length > 0
            ? Math.round(
                (correctRows.reduce((sum, row) => sum + (row.correctCount || 0), 0) / correctRows.length) * 10
            ) / 10
            : null;
        const fullCorrectCount = participantRows.filter(
            row => totalQuestions > 0 && row.correctCount === totalQuestions
        ).length;
        const lastAttemptMs = participantRows.reduce((max, row) => Math.max(max, row._timestampMs), 0);

        const questionStats: ExamQuestionStat[] = questions.map((question, index) => {
            const isTrueFalse = question.type === 'Doğru/Yanlış';
            const optionValues = Array.isArray(question.options) && question.options.length > 0
                ? question.options.map(option => String(option ?? ''))
                : (isTrueFalse ? ['Doğru', 'Yanlış'] : []);

            const correctAnswer = isTrueFalse
                ? (typeof question.isTrue === 'boolean'
                    ? (question.isTrue ? 'Doğru' : 'Yanlış')
                    : String(question.correctAnswer || ''))
                : String(question.correctAnswer ?? '');
            const correctComparable = getComparableAnswer(correctAnswer, isTrueFalse);

            const answersAtIndex = participantRows.map(row => row.answers[index]);
            let correctCount = 0;
            let blankCount = 0;
            answersAtIndex.forEach(answer => {
                if (isBlankAnswer(answer)) {
                    blankCount += 1;
                    return;
                }
                if (isQuestionAnswerCorrect(question, answer)) {
                    correctCount += 1;
                }
            });
            const wrongCount = Math.max(0, participantCount - correctCount - blankCount);
            const successRate = participantCount > 0
                ? Math.round((correctCount / participantCount) * 100)
                : null;

            const optionsStats: ExamQuestionOptionStat[] = optionValues.map(option => {
                const optionComparable = getComparableAnswer(option, isTrueFalse);
                const count = answersAtIndex.filter(
                    answer => getComparableAnswer(answer, isTrueFalse) === optionComparable
                ).length;
                return {
                    value: option,
                    label: option,
                    count,
                    percent: participantCount > 0 ? Math.round((count / participantCount) * 100) : 0,
                    isCorrect: optionComparable === correctComparable,
                };
            });
            if (optionValues.length > 0 && blankCount > 0) {
                optionsStats.push({
                    value: '__blank__',
                    label: 'Boş',
                    count: blankCount,
                    percent: participantCount > 0 ? Math.round((blankCount / participantCount) * 100) : 0,
                    isCorrect: false,
                    isBlank: true,
                });
            }

            return {
                index,
                id: question.id,
                text: question.text || '',
                type: question.type || 'Çoktan Seçmeli',
                difficulty: question.difficulty || 'Orta',
                skillArea: question.skillArea || '',
                options: optionValues,
                correctAnswer,
                explanation: question.explanation || '',
                stimulusType: question.stimulusType || '',
                stimulusTitle: question.stimulusTitle || '',
                stimulusText: question.stimulusText || '',
                stimulusImageUrl: question.stimulusImageUrl || '',
                isSkillBased: Boolean(question.isSkillBased),
                correctCount,
                wrongCount,
                blankCount,
                successRate,
                optionsStats,
            };
        });

        const students: ExamResultStudentRow[] = [
            ...participantRows.map(({ _timestampMs, ...row }) => row),
            ...nonParticipantRows,
        ];

        const finalData: TeacherExamResultsDetail = {
            assignment,
            questions,
            students,
            questionStats,
            summary: {
                assignedCount: targetIds.size,
                participantCount,
                nonParticipantCount,
                participationRate,
                averagePoints: participantCount > 0 ? Math.round(totalPointsSum / participantCount) : 0,
                maxPoints,
                averageCorrectCount,
                averageSuccessRate,
                totalQuestions,
                fullCorrectCount,
                lastAttemptAt: lastAttemptMs > 0 ? new Date(lastAttemptMs).toISOString() : null,
            },
        };

        return {
            success: true,
            data: JSON.parse(JSON.stringify(finalData)),
        };
    } catch (error: any) {
        console.error('Error fetching exam results detail:', error);
        return {
            success: false,
            error: error?.message || 'Deneme sonuçları alınırken bir hata oluştu.',
        };
    }
}
