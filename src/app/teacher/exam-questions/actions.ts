'use server';

import { unstable_noStore as noStore } from 'next/cache';
import { FieldValue } from 'firebase-admin/firestore';
import type { Assignment, Question, SchoolClass, UserProfile } from '@/lib/types';
import { getAdminDb } from '@/lib/firebase-admin';
import { requireTeacher, sanitizePathSegment, serializeFirestoreData } from '@/lib/server-auth';
import { generateSkillQuestions } from '@/ai/flows/generate-skill-questions-flow';
import { buildAutoExamPlans } from '@/lib/auto-exams';
import {
    computeSkillPoolStats,
    fetchQuestionsByIds,
    getAllSkillQuestions,
    invalidateSkillPoolCache,
    querySkillPool,
    type SkillPoolQueryInput,
} from '@/lib/deneme-pool';
import {
    getAllStaticSkillQuestions,
    getStaticAutoExams,
    getStaticTopicKeysForQuestionIds,
    removeStaticSkillQuestions,
    toStaticAutoExamFromAssignment,
    upsertStaticSkillQuestions,
    writeAllSkillQuestionsStatic,
    writeStaticAutoExams,
} from '@/lib/exam-questions-static';
import { recordCurriculumUpdate } from '@/lib/live-curriculum-sync';

function getDirtyTopicKey(topicId: unknown): string {
    const raw = String(topicId || '').trim();
    if (!raw) return '_untopiced';
    try {
        return sanitizePathSegment(raw);
    } catch {
        return '_untopiced';
    }
}

function extractTopicFields(source: any): Record<string, string> {
    const fields: Record<string, string> = {};
    const topicId = String(source?.topicId || '').trim();
    const unitId = String(source?.unitId || '').trim();
    const topicName = String(source?.topicName || source?.topic || '').trim();
    const unitName = String(source?.unitName || '').trim();
    if (topicId) fields.topicId = topicId;
    if (unitId) fields.unitId = unitId;
    if (topicName) {
        fields.topicName = topicName;
        fields.topic = topicName;
    }
    if (unitName) fields.unitName = unitName;
    return fields;
}

function normalizeClassName(value: unknown): string {
    const name = String(value ?? '').trim();
    if (!name) return '';
    return name.includes('Sınıf') ? name : `${name}. Sınıf`;
}

function toSortTime(value: any): number {
    if (!value) return 0;
    if (typeof value?.toDate === 'function') return value.toDate().getTime();
    if (value instanceof Date) return value.getTime();
    const parsed = new Date(value).getTime();
    return Number.isFinite(parsed) ? parsed : 0;
}

/**
 * Deneme Merkezi'nin tek seferde ihtiyaç duyduğu veriler:
 * sınıflar, dersler, öğrenciler, denemeler ve beceri temelli soru havuzu özeti.
 */
export async function getDenemeCenterData(): Promise<{
    success: boolean;
    classes?: SchoolClass[];
    courses?: { id: string; title: string; classId: string; className: string }[];
    students?: UserProfile[];
    exams?: Assignment[];
    stats?: ReturnType<typeof computeSkillPoolStats>;
    error?: string;
}> {
    noStore();
    try {
        const caller = await requireTeacher();
        const adminDb = getAdminDb();

        let studentQuery: FirebaseFirestore.Query = adminDb.collection('users').where('role', '==', 'student');
        if (caller.role !== 'superadmin' && caller.schoolName) {
            studentQuery = studentQuery.where('schoolName', '==', caller.schoolName);
        }

        let examQuery: FirebaseFirestore.Query = adminDb.collection('assignments').where('assignmentType', '==', 'deneme');
        if (caller.role !== 'superadmin') {
            examQuery = examQuery.where('teacherId', '==', caller.uid);
        }

        const [classesSnap, coursesSnap, studentsSnap, examsSnap, allSkillQuestions] = await Promise.all([
            adminDb.collection('classes').get(),
            adminDb.collection('courses').get(),
            studentQuery.get(),
            examQuery.get(),
            getAllSkillQuestions(adminDb),
        ]);

        const classes: SchoolClass[] = classesSnap.docs
            .map(doc => {
                const data = serializeFirestoreData(doc.data()) as any;
                return {
                    ...data,
                    id: doc.id,
                    name: normalizeClassName(data.name),
                } as SchoolClass;
            })
            .sort((a, b) => String(a.name || '').localeCompare(String(b.name || ''), 'tr', { numeric: true }));

        const classById = new Map<string, SchoolClass>(classes.map(c => [c.id, c]));
        const classIdByName = new Map<string, string>();
        for (const cls of classes) {
            classIdByName.set(cls.name, cls.id);
            const grade = String(cls.name || '').replace(/[^0-9]/g, '');
            if (grade) classIdByName.set(grade, cls.id);
        }

        const courses = coursesSnap.docs
            .map(doc => {
                const data = serializeFirestoreData(doc.data()) as any;
                const normalizedName = normalizeClassName(data.className);
                const classId = String(data.classId || classIdByName.get(normalizedName) || classIdByName.get(String(data.className || '').trim()) || '');
                const cls = classById.get(classId);
                return {
                    id: doc.id,
                    title: String(data.title || 'Ders'),
                    classId: cls?.id || classId,
                    className: cls?.name || normalizedName || 'Genel',
                };
            })
            .sort((a, b) => `${a.className} ${a.title}`.localeCompare(`${b.className} ${b.title}`, 'tr', { numeric: true }));

        const students: UserProfile[] = studentsSnap.docs.map(doc => ({
            uid: doc.id,
            ...(serializeFirestoreData(doc.data()) as any),
        }));

        const exams: Assignment[] = examsSnap.docs
            .map(doc => {
                const data = serializeFirestoreData(doc.data()) as any;
                return {
                    id: doc.id,
                    ...data,
                    createdAt: data.createdAt || new Date().toISOString(),
                } as Assignment;
            })
            .sort((a, b) => toSortTime(b.createdAt) - toSortTime(a.createdAt));

        const stats = computeSkillPoolStats(allSkillQuestions);

        return { success: true, classes, courses, students, exams, stats };
    } catch (error: any) {
        console.error('Error fetching Deneme Center data:', error);
        return { success: false, error: error?.message || 'Deneme merkezi verileri yüklenemedi.' };
    }
}

/**
 * Beceri temelli soru havuzunu filtreli ve sayfalı döndürür.
 */
export async function getSkillPoolQuestions(input: SkillPoolQueryInput = {}): Promise<{
    success: boolean;
    questions?: Question[];
    total?: number;
    error?: string;
}> {
    noStore();
    try {
        await requireTeacher();
        const adminDb = getAdminDb();
        const all = await getAllSkillQuestions(adminDb);
        const result = querySkillPool(all, input);
        return { success: true, questions: result.questions, total: result.total };
    } catch (error: any) {
        console.error('Error fetching skill pool questions:', error);
        return { success: false, error: error?.message || 'Beceri temelli sorular getirilemedi.' };
    }
}

/**
 * Kimlikleri verilen soruları sırasıyla getirir (düzenleme ve seçili soru özeti için).
 */
export async function getSkillQuestionsByIds(ids: string[]): Promise<{
    success: boolean;
    questions?: Question[];
    error?: string;
}> {
    noStore();
    try {
        await requireTeacher();
        if (!Array.isArray(ids) || ids.length === 0) {
            return { success: true, questions: [] };
        }
        const adminDb = getAdminDb();
        const questions = await fetchQuestionsByIds(adminDb, ids);
        return { success: true, questions };
    } catch (error: any) {
        console.error('Error fetching skill questions by ids:', error);
        return { success: false, error: error?.message || 'Sorular getirilemedi.' };
    }
}

/**
 * Beceri temelli soruyu `examQuestions` koleksiyonuna kaydeder/günceller.
 */
export async function saveSkillQuestion(questionToSave: Question): Promise<{
    success: boolean;
    question?: Question;
    error?: string;
}> {
    try {
        const caller = await requireTeacher();
        const adminDb = getAdminDb();

        const rawId = String(questionToSave?.id || '').trim();
        const isNew = !rawId || rawId.startsWith('new-');

        const stem = String(questionToSave?.text || '').trim();
        const stimulusType = String(questionToSave?.stimulusType || '').trim() || 'Metin';
        const stimulusTitle = String(questionToSave?.stimulusTitle || '').trim();
        const stimulusText = String(questionToSave?.stimulusText || '').trim();
        const stimulusImageUrl = String(questionToSave?.stimulusImageUrl || '').trim();

        const options = Array.isArray(questionToSave?.options)
            ? questionToSave.options.map(opt => String(opt ?? '').trim()).filter(Boolean)
            : [];
        const correctAnswer = String(questionToSave?.correctAnswer || '').trim();
        const explanation = String(questionToSave?.explanation || '').trim();
        const skillArea = String(questionToSave?.skillArea || '').trim() || 'Genel';
        const difficulty: 'Kolay' | 'Orta' | 'Zor' =
            questionToSave?.difficulty === 'Kolay' || questionToSave?.difficulty === 'Zor'
                ? questionToSave.difficulty
                : 'Orta';

        if (!stimulusText && !stimulusImageUrl) {
            return { success: false, error: 'Beceri temelli soru için uyarıcı metin veya görsel zorunludur.' };
        }
        if (!stem) {
            return { success: false, error: 'Soru kökü boş olamaz.' };
        }
        if (options.length < 2) {
            return { success: false, error: 'En az iki seçenek girilmelidir.' };
        }
        if (!correctAnswer || !options.includes(correctAnswer)) {
            return { success: false, error: 'Doğru cevap seçeneklerden biri olmalıdır.' };
        }

        let classId = String(questionToSave?.classId || '').trim();
        let className = normalizeClassName(questionToSave?.className);
        if (classId) {
            const classSnap = await adminDb.collection('classes').doc(classId).get();
            if (classSnap.exists) {
                className = normalizeClassName(classSnap.data()?.name) || className;
            } else {
                classId = '';
                className = '';
            }
        } else {
            className = '';
        }

        let courseId = String(questionToSave?.courseId || '').trim();
        let courseName = String(questionToSave?.courseName || '').trim();
        if (courseId) {
            const courseSnap = await adminDb.collection('courses').doc(courseId).get();
            if (courseSnap.exists) {
                courseName = String(courseSnap.data()?.title || courseName);
            } else {
                courseId = '';
                courseName = '';
            }
        } else {
            courseName = '';
        }

        const topicFields = extractTopicFields(questionToSave);
        const basePayload: Record<string, any> = {
            text: stem,
            type: 'Çoktan Seçmeli',
            difficulty,
            options,
            correctAnswer,
            explanation,
            skillArea,
            stimulusType,
            stimulusTitle,
            stimulusText,
            stimulusImageUrl,
            classId,
            className,
            courseId,
            courseName,
            isSkillBased: true,
            ...topicFields,
        };

        const nowIso = new Date().toISOString();

        if (isNew) {
            const docRef = await adminDb.collection('examQuestions').add({
                ...basePayload,
                teacherId: caller.uid,
                createdAt: FieldValue.serverTimestamp(),
                updatedAt: FieldValue.serverTimestamp(),
            });
            const savedQuestion = {
                ...basePayload,
                id: docRef.id,
                teacherId: caller.uid,
                createdAt: nowIso,
                updatedAt: nowIso,
            } as Question;
            invalidateSkillPoolCache();
            try {
                await upsertStaticSkillQuestions([savedQuestion]);
            } catch (staticError) {
                console.warn('Static skill question upsert skipped:', staticError);
            }
            await recordCurriculumUpdate({
                examQuestions: [getDirtyTopicKey(basePayload.topicId)],
            }).catch(() => {});
            return {
                success: true,
                question: savedQuestion,
            };
        }

        const docRef = adminDb.collection('examQuestions').doc(rawId);
        const existingSnap = await docRef.get();
        if (!existingSnap.exists) {
            return { success: false, error: 'Düzenlenecek soru bulunamadı.' };
        }

        const previousTopicKey = getDirtyTopicKey(existingSnap.data()?.topicId);
        await docRef.update({
            ...basePayload,
            updatedAt: FieldValue.serverTimestamp(),
        });
        const savedQuestion = {
            ...(serializeFirestoreData(existingSnap.data() || {}) as any),
            ...basePayload,
            id: rawId,
            teacherId: existingSnap.data()?.teacherId || caller.uid,
            createdAt: serializeFirestoreData(existingSnap.data()?.createdAt) || nowIso,
            updatedAt: nowIso,
        } as Question;
        invalidateSkillPoolCache();
        try {
            await upsertStaticSkillQuestions([savedQuestion]);
        } catch (staticError) {
            console.warn('Static skill question upsert skipped:', staticError);
        }
        const dirtyTopicKeys = Array.from(new Set([
            previousTopicKey,
            getDirtyTopicKey(savedQuestion.topicId),
        ]));
        await recordCurriculumUpdate({
            examQuestions: dirtyTopicKeys,
        }).catch(() => {});

        return {
            success: true,
            question: savedQuestion,
        };
    } catch (error: any) {
        console.error('Error saving skill question:', error);
        return { success: false, error: error?.message || 'Soru kaydedilirken bir hata oluştu.' };
    }
}

/**
 * Beceri temelli soruları havuzdan siler.
 */
export async function deleteSkillQuestions(ids: string[]): Promise<{ success: boolean; count?: number; error?: string }> {
    try {
        await requireTeacher();
        const uniqueIds = Array.from(new Set((Array.isArray(ids) ? ids : []).filter(Boolean)));
        if (uniqueIds.length === 0) {
            return { success: false, error: 'Silinecek soru seçilmedi.' };
        }

        const adminDb = getAdminDb();
        const indexedTopicKeys = await getStaticTopicKeysForQuestionIds(uniqueIds).catch(() => [] as string[]);
        const chunkSize = 450;
        for (let i = 0; i < uniqueIds.length; i += chunkSize) {
            const chunk = uniqueIds.slice(i, i + chunkSize);
            const batch = adminDb.batch();
            for (const id of chunk) {
                batch.delete(adminDb.collection('examQuestions').doc(id));
            }
            await batch.commit();
        }
        invalidateSkillPoolCache();

        let removedTopicKeys: string[] = [];
        try {
            const removed = await removeStaticSkillQuestions(uniqueIds);
            removedTopicKeys = removed.topicKeys;
        } catch (staticError) {
            console.warn('Static skill question removal skipped:', staticError);
        }
        const dirtyTopicKeys = Array.from(new Set([
            ...indexedTopicKeys,
            ...removedTopicKeys,
        ]));
        if (dirtyTopicKeys.length > 0) {
            await recordCurriculumUpdate({ examQuestions: dirtyTopicKeys }).catch(() => {});
        }

        return { success: true, count: uniqueIds.length };
    } catch (error: any) {
        console.error('Error deleting skill questions:', error);
        return { success: false, error: error?.message || 'Sorular silinirken bir hata oluştu.' };
    }
}

/**
 * Havuzun güncel istatistiklerini döndürür (soru ekleme/silme sonrası tazeleme için).
 */
export async function getSkillPoolStatsAction(): Promise<{
    success: boolean;
    stats?: ReturnType<typeof computeSkillPoolStats>;
    error?: string;
}> {
    noStore();
    try {
        await requireTeacher();
        const adminDb = getAdminDb();
        const all = await getAllSkillQuestions(adminDb);
        return { success: true, stats: computeSkillPoolStats(all) };
    } catch (error: any) {
        console.error('Error fetching skill pool stats:', error);
        return { success: false, error: error?.message || 'Havuz istatistikleri getirilemedi.' };
    }
}

type SkillQuestionValidationResult =
    | { ok: true; payload: Record<string, any> }
    | { ok: false; error: string; index?: number };

function validateSkillQuestionInput(
    input: Partial<Question>,
    options?: { index?: number; className?: string; courseName?: string }
): SkillQuestionValidationResult {
    const fail = (error: string): SkillQuestionValidationResult => ({
        ok: false,
        error: options?.index !== undefined ? `${options.index + 1}. soru: ${error}` : error,
        index: options?.index,
    });

    const stem = String(input?.text || '').trim();
    const stimulusType = String(input?.stimulusType || '').trim() || 'Metin';
    const stimulusTitle = String(input?.stimulusTitle || '').trim();
    const stimulusText = String(input?.stimulusText || '').trim();
    const stimulusImageUrl = String(input?.stimulusImageUrl || '').trim();
    const opts = Array.isArray(input?.options)
        ? input.options.map(opt => String(opt ?? '').trim()).filter(Boolean)
        : [];
    const correctAnswer = String(input?.correctAnswer || '').trim();
    const explanation = String(input?.explanation || '').trim();
    const skillArea = String(input?.skillArea || '').trim() || 'Genel';
    const difficulty: 'Kolay' | 'Orta' | 'Zor' =
        input?.difficulty === 'Kolay' || input?.difficulty === 'Zor' ? input.difficulty : 'Orta';

    if (!stimulusText && !stimulusImageUrl) {
        return fail('uyarıcı metin veya görsel zorunludur.');
    }
    if (!stem) return fail('soru kökü boş olamaz.');
    if (opts.length < 2) return fail('en az iki seçenek girilmelidir.');
    if (!correctAnswer || !opts.includes(correctAnswer)) {
        return fail('doğru cevap seçeneklerden biri olmalıdır.');
    }

    return {
        ok: true,
        payload: {
            text: stem,
            type: 'Çoktan Seçmeli',
            difficulty,
            options: opts,
            correctAnswer,
            explanation,
            skillArea,
            stimulusType,
            stimulusTitle,
            stimulusText,
            stimulusImageUrl,
            classId: String(input?.classId || '').trim(),
            className: String(input?.className || options?.className || '').trim(),
            courseId: String(input?.courseId || '').trim(),
            courseName: String(input?.courseName || options?.courseName || '').trim(),
            isSkillBased: true,
            ...extractTopicFields(input),
        },
    };
}

/**
 * Toplu beceri temelli soru kaydı (AI üretimi ve JSON içe aktarma için).
 * Tüm sorular `examQuestions` koleksiyonuna `isSkillBased: true` ile yazılır.
 */
export async function saveSkillQuestionsBulk(
    questions: Partial<Question>[],
    context?: { classId?: string; courseId?: string }
): Promise<{ success: boolean; count?: number; error?: string }> {
    if (!Array.isArray(questions) || questions.length === 0) {
        return { success: false, error: 'Kaydedilecek soru bulunmuyor.' };
    }

    try {
        const caller = await requireTeacher();
        const adminDb = getAdminDb();

        const [classesSnap, coursesSnap] = await Promise.all([
            adminDb.collection('classes').get(),
            adminDb.collection('courses').get(),
        ]);

        const classById = new Map<string, string>();
        for (const doc of classesSnap.docs) {
            classById.set(doc.id, normalizeClassName(doc.data()?.name));
        }

        const courseInfoById = new Map<string, { title: string; classId: string; className: string }>();
        for (const doc of coursesSnap.docs) {
            const data = doc.data() || {};
            const normalizedClassName = normalizeClassName(data.className);
            let derivedClassId = String(data.classId || '').trim();
            if (!derivedClassId) {
                const grade = normalizedClassName.replace(/[^0-9]/g, '');
                const matched = classesSnap.docs.find(c => {
                    const cName = normalizeClassName(c.data()?.name);
                    return cName === normalizedClassName || (grade && cName.replace(/[^0-9]/g, '') === grade);
                });
                if (matched) derivedClassId = matched.id;
            }
            courseInfoById.set(doc.id, {
                title: String(data.title || 'Ders'),
                classId: derivedClassId,
                className: classById.get(derivedClassId) || normalizedClassName,
            });
        }

        const fallbackClassId = String(context?.classId || '').trim();
        const fallbackCourseId = String(context?.courseId || '').trim();

        const prepared: Record<string, any>[] = [];
        for (let i = 0; i < questions.length; i++) {
            const raw = questions[i] || {};
            let classId = String(raw.classId || fallbackClassId || '').trim();
            let courseId = String(raw.courseId || fallbackCourseId || '').trim();
            const courseInfo = courseId ? courseInfoById.get(courseId) : undefined;
            if (courseId && !courseInfo) courseId = '';
            if (!classId && courseInfo?.classId) classId = courseInfo.classId;
            if (classId && !classById.has(classId)) classId = '';
            const className = classId ? (classById.get(classId) || '') : '';
            const courseName = courseId ? (courseInfo?.title || '') : '';
            const normalizedClassId = classId || courseInfo?.classId || '';
            const normalizedClassName = normalizedClassId ? (classById.get(normalizedClassId) || courseInfo?.className || '') : '';

            const validation = validateSkillQuestionInput(
                { ...raw, classId: normalizedClassId, className: normalizedClassName, courseId, courseName },
                { index: i, className: normalizedClassName, courseName }
            );
            if (!validation.ok) {
                return { success: false, error: validation.error };
            }
            prepared.push(validation.payload);
        }

        const chunkSize = 400;
        const collectionRef = adminDb.collection('examQuestions');
        const nowIso = new Date().toISOString();
        const createdQuestions: Question[] = [];
        for (let i = 0; i < prepared.length; i += chunkSize) {
            const chunk = prepared.slice(i, i + chunkSize);
            const batch = adminDb.batch();
            for (const payload of chunk) {
                const docRef = collectionRef.doc();
                batch.set(docRef, {
                    ...payload,
                    teacherId: caller.uid,
                    createdAt: FieldValue.serverTimestamp(),
                    updatedAt: FieldValue.serverTimestamp(),
                });
                createdQuestions.push({
                    ...payload,
                    id: docRef.id,
                    teacherId: caller.uid,
                    createdAt: nowIso,
                    updatedAt: nowIso,
                } as Question);
            }
            await batch.commit();
        }
        invalidateSkillPoolCache();
        try {
            await upsertStaticSkillQuestions(createdQuestions);
        } catch (staticError) {
            console.warn('Static bulk skill question upsert skipped:', staticError);
        }
        const dirtyTopicKeys = Array.from(new Set(
            createdQuestions.map(question => getDirtyTopicKey(question.topicId))
        ));
        if (dirtyTopicKeys.length > 0) {
            await recordCurriculumUpdate({ examQuestions: dirtyTopicKeys }).catch(() => {});
        }

        return { success: true, count: prepared.length };
    } catch (error: any) {
        console.error('Error saving bulk skill questions:', error);
        return { success: false, error: error?.message || 'Sorular kaydedilirken bir hata oluştu.' };
    }
}

/**
 * Gemini ile LGS formatında beceri temelli soru üretir.
 */
export async function generateSkillQuestionsWithAI(input: {
    className?: string;
    courseName?: string;
    skillArea?: string;
    stimulusType?: string;
    difficulty?: 'Kolay' | 'Orta' | 'Zor';
    count?: number;
    customPrompt?: string;
}): Promise<{ success: boolean; questions?: Partial<Question>[]; error?: string }> {
    try {
        await requireTeacher();
        const generated = await generateSkillQuestions({
            className: input?.className || '',
            courseName: input?.courseName || '',
            skillArea: input?.skillArea || 'Okuma-Anlama',
            stimulusType: input?.stimulusType || 'Metin',
            difficulty: input?.difficulty || 'Orta',
            count: Math.min(10, Math.max(1, Math.floor(Number(input?.count) || 3))),
            customPrompt: input?.customPrompt || '',
        });
        return { success: true, questions: generated };
    } catch (error: any) {
        console.error('Error generating skill questions with AI:', error);
        return { success: false, error: error?.message || 'Yapay zeka ile soru üretilirken bir hata oluştu.' };
    }
}

/**
 * Beceri temelli soru havuzundan her konu için otomatik denemeler oluşturur:
 * her konuda 10'ar soruluk, zorluk dağılımı dengeli 1., 2. ve 3. denemeler.
 * Denemeler öğrenciye doğrudan atanmaz; sınıf seviyesine göre otomatik görünür
 * (isAutoExam + targetGrade). Var olan otomatik denemeler korunur.
 */
export async function generateAutoExamsAction(): Promise<{
    success: boolean;
    created?: number;
    skipped?: number;
    total?: number;
    error?: string;
}> {
    noStore();
    try {
        const caller = await requireTeacher();
        const adminDb = getAdminDb();
        const allQuestions = await getAllSkillQuestions(adminDb);
        const plans = buildAutoExamPlans(allQuestions);

        if (plans.length === 0) {
            return { success: true, created: 0, skipped: 0, total: 0 };
        }

        const existingSnaps = await adminDb.getAll(
            ...plans.map(plan => adminDb.collection('assignments').doc(plan.id))
        );
        const existingIds = new Set(existingSnaps.filter(snap => snap.exists).map(snap => snap.id));
        const missingPlans = plans.filter(plan => !existingIds.has(plan.id));

        const nowIso = new Date().toISOString();
        const chunkSize = 400;
        for (let i = 0; i < missingPlans.length; i += chunkSize) {
            const chunk = missingPlans.slice(i, i + chunkSize);
            const batch = adminDb.batch();
            for (const plan of chunk) {
                batch.set(adminDb.collection('assignments').doc(plan.id), {
                    title: plan.title,
                    teacherId: caller.uid,
                    assignmentType: 'deneme',
                    classId: plan.classId,
                    className: plan.className,
                    courseId: plan.courseId,
                    courseName: plan.courseName,
                    unitId: plan.unitId,
                    unitName: plan.unitName,
                    topicIds: [plan.topicId],
                    topicNames: [plan.topicName],
                    topicName: plan.topicName,
                    questionIds: plan.questionIds,
                    assignedTo: [],
                    duration: plan.duration,
                    scoringMode: 'difficulty',
                    rewardThresholds: [],
                    isAutoExam: true,
                    autoExamTopicId: plan.topicId,
                    autoExamSetNumber: plan.setNumber,
                    autoExamSortOrder: plan.sortOrder,
                    targetGrade: plan.targetGrade,
                    createdAt: FieldValue.serverTimestamp(),
                    updatedAt: FieldValue.serverTimestamp(),
                });
            }
            await batch.commit();
        }

        // Statik dosyaları güncel tut: soru dosyaları eksik/bayat ise yeniden yaz,
        // otomatik deneme indeksini Firestore'daki mevcut + yeni planlarla oluştur.
        let writtenQuestionTopics: string[] = [];
        try {
            const staticQuestions = await getAllStaticSkillQuestions();
            if (!staticQuestions || staticQuestions.length !== allQuestions.length) {
                const written = await writeAllSkillQuestionsStatic(allQuestions);
                writtenQuestionTopics = written.topics;
            }
        } catch (staticError) {
            console.warn('Static skill questions refresh skipped:', staticError);
        }

        try {
            const staticMap = new Map<string, any>();
            const previousStatic = (await getStaticAutoExams()) || [];
            for (const exam of previousStatic) staticMap.set(exam.id, exam);
            existingSnaps
                .filter(snap => snap.exists)
                .forEach(snap => {
                    if (plans.some(plan => plan.id === snap.id)) {
                        staticMap.set(snap.id, toStaticAutoExamFromAssignment(snap.id, snap.data() || {}));
                    }
                });
            for (const plan of missingPlans) {
                staticMap.set(plan.id, toStaticAutoExamFromAssignment(plan.id, {
                    title: plan.title,
                    teacherId: caller.uid,
                    assignmentType: 'deneme',
                    classId: plan.classId,
                    className: plan.className,
                    courseId: plan.courseId,
                    courseName: plan.courseName,
                    unitId: plan.unitId,
                    unitName: plan.unitName,
                    topicIds: [plan.topicId],
                    topicNames: [plan.topicName],
                    topicName: plan.topicName,
                    questionIds: plan.questionIds,
                    assignedTo: [],
                    duration: plan.duration,
                    scoringMode: 'difficulty',
                    rewardThresholds: [],
                    isAutoExam: true,
                    autoExamTopicId: plan.topicId,
                    autoExamSetNumber: plan.setNumber,
                    autoExamSortOrder: plan.sortOrder,
                    targetGrade: plan.targetGrade,
                    createdAt: nowIso,
                }));
            }
            await writeStaticAutoExams(Array.from(staticMap.values()));
        } catch (staticError) {
            console.warn('Static auto exams refresh skipped:', staticError);
        }

        await recordCurriculumUpdate({
            autoExams: true,
            ...(writtenQuestionTopics.length > 0 ? { examQuestions: writtenQuestionTopics } : {}),
        }).catch(() => {});

        return {
            success: true,
            created: missingPlans.length,
            skipped: plans.length - missingPlans.length,
            total: plans.length,
        };
    } catch (error: any) {
        console.error('Error generating auto exams:', error);
        return { success: false, error: error?.message || 'Otomatik denemeler oluşturulamadı.' };
    }
}
