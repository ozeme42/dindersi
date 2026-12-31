import type { Assignment, Question } from '@/lib/types';
import { serializeFirestoreData } from '@/lib/server-auth';
import { isStaticCurriculumSyncHealthy } from '@/lib/live-curriculum-sync';
import {
    getStaticAutoExamById,
    getStaticSkillQuestionsForTopic,
    lookupStaticSkillQuestionsByIds,
    toAssignmentFromStaticAutoExam,
} from '@/lib/exam-questions-static';

export function toIsoString(value: any): string | undefined {
    if (!value) return undefined;
    if (typeof value?.toDate === 'function') return value.toDate().toISOString();
    const date = new Date(value);
    return Number.isNaN(date.getTime()) ? undefined : date.toISOString();
}

/**
 * Deneme sorularını istemciye/sunucuya taşımak için normalize eder.
 * Beceri temelli uyaran alanları ve doğru cevap bilgisi korunur.
 */
export function mapDenemeQuestionData(id: string, data: any): Question {
    const question: Question = {
        id,
        text: data?.text || data?.statement || '',
        type: data?.type,
        options: data?.options,
        difficulty: data?.difficulty,
        courseId: data?.courseId,
        courseName: data?.courseName,
        unitId: data?.unitId,
        unitName: data?.unitName,
        topicId: data?.topicId,
        topicName: data?.topicName,
        topic: data?.topic,
        correctAnswer: data?.correctAnswer,
        explanation: data?.explanation,
        isTrue: data?.isTrue,
        classId: data?.classId,
        className: data?.className,
        isSkillBased: data?.isSkillBased,
        skillArea: data?.skillArea,
        stimulusType: data?.stimulusType,
        stimulusTitle: data?.stimulusTitle,
        stimulusText: data?.stimulusText,
        stimulusImageUrl: data?.stimulusImageUrl,
        createdAt: data?.createdAt,
        updatedAt: data?.updatedAt,
    };

    if (question.type === 'Doğru/Yanlış') {
        if (typeof question.isTrue === 'boolean') {
            question.correctAnswer = question.isTrue ? 'Doğru' : 'Yanlış';
        }
    }
    return question;
}

/**
 * Deneme atamasını çözer: otomatik denemeler önce statik dosyadan (0 Firestore okuması),
 * öğretmenin atadığı özel denemeler ise her zaman canlı Firestore'dan okunur.
 */
export async function resolveDenemeAssignment(
    adminDb: FirebaseFirestore.Firestore,
    assignmentId: string
): Promise<{ assignment: Assignment; fromStatic: boolean } | null> {
    if (!assignmentId) return null;

    const staticExam = isStaticCurriculumSyncHealthy()
        ? await getStaticAutoExamById(assignmentId)
        : null;
    if (staticExam) {
        return {
            assignment: toAssignmentFromStaticAutoExam(staticExam),
            fromStatic: true,
        };
    }

    const assignmentSnap = await adminDb.collection('assignments').doc(assignmentId).get();
    if (!assignmentSnap.exists) return null;

    const assignmentData = serializeFirestoreData(assignmentSnap.data()) as any;
    const assignment: Assignment = {
        ...assignmentData,
        id: assignmentSnap.id,
        createdAt: toIsoString(assignmentData.createdAt) || new Date().toISOString(),
        startDate: toIsoString(assignmentData.startDate),
        dueDate: toIsoString(assignmentData.dueDate),
    } as Assignment;

    return { assignment, fromStatic: false };
}

async function fetchQuestionsFromCollection(
    adminDb: FirebaseFirestore.Firestore,
    collectionName: 'examQuestions' | 'questions',
    ids: string[],
    target: Map<string, Question>
): Promise<void> {
    const uniqueIds = Array.from(new Set(ids.filter(id => id && !target.has(id))));
    if (uniqueIds.length === 0) return;

    const chunkSize = 100;
    for (let i = 0; i < uniqueIds.length; i += chunkSize) {
        const chunk = uniqueIds.slice(i, i + chunkSize);
        const docs = await adminDb.getAll(...chunk.map(id => adminDb.collection(collectionName).doc(id)));
        docs.forEach(docSnap => {
            if (!docSnap.exists) return;
            if (target.has(docSnap.id)) return;
            target.set(docSnap.id, mapDenemeQuestionData(docSnap.id, serializeFirestoreData(docSnap.data())));
        });
    }
}

/**
 * Soru kimliklerini sırasıyla çözer. Önce statik `examQuestions` dosyaları denenir;
 * bulunamayanlar için Firestore `examQuestions` ve ardından `questions` yedeği kullanılır.
 */
export async function resolveDenemeQuestions(
    adminDb: FirebaseFirestore.Firestore,
    questionIds: string[],
    options?: { staticTopicId?: string }
): Promise<Question[]> {
    const orderedIds = Array.isArray(questionIds) ? questionIds.filter(Boolean) : [];
    if (orderedIds.length === 0) return [];

    const questionMap = new Map<string, Question>();
    const useStatic = isStaticCurriculumSyncHealthy();

    // Otomatik denemelerde tüm sorular tek konu dosyasındadır: tek dosya okuması yeterli.
    if (useStatic && options?.staticTopicId) {
        const topicQuestions = await getStaticSkillQuestionsForTopic(options.staticTopicId);
        if (topicQuestions) {
            const required = new Set(orderedIds);
            for (const q of topicQuestions) {
                if (required.has(q.id)) questionMap.set(q.id, mapDenemeQuestionData(q.id, q));
            }
        }
    }

    const missingFromTopic = orderedIds.filter(id => !questionMap.has(id));
    if (useStatic && missingFromTopic.length > 0) {
        const staticFound = await lookupStaticSkillQuestionsByIds(missingFromTopic);
        staticFound.forEach((question, id) => {
            if (!questionMap.has(id)) questionMap.set(id, mapDenemeQuestionData(id, question));
        });
    }

    const missingFromStatic = orderedIds.filter(id => !questionMap.has(id));
    if (missingFromStatic.length > 0) {
        await fetchQuestionsFromCollection(adminDb, 'examQuestions', missingFromStatic, questionMap);
        const stillMissing = orderedIds.filter(id => !questionMap.has(id));
        if (stillMissing.length > 0) {
            await fetchQuestionsFromCollection(adminDb, 'questions', stillMissing, questionMap);
        }
    }

    return orderedIds
        .map(id => questionMap.get(id))
        .filter((q): q is Question => Boolean(q));
}

/** Öğrencinin bu denemeyi daha önce çözüp çözmediğini tek sorguda kontrol eder. */
export async function hasSolvedDeneme(
    adminDb: FirebaseFirestore.Firestore,
    assignmentId: string,
    userId: string
): Promise<boolean> {
    const context = `Deneme ID: ${assignmentId}`;
    const snap = await adminDb.collection('scoreEvents')
        .where('userId', '==', userId)
        .where('gameType', '==', 'Deneme')
        .where('context', '==', context)
        .select('userId')
        .limit(1)
        .get();
    return !snap.empty;
}
