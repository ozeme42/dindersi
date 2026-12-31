import fs from 'fs/promises';
import path from 'path';
import type { Assignment, Question } from '@/lib/types';
import { sanitizePathSegment, serializeFirestoreData } from '@/lib/server-auth';
import { readCurriculumJsonCached } from '@/lib/live-curriculum-sync';

/**
 * Deneme (beceri temelli) soruları ve otomatik denemeler için statik dosya katmanı.
 *
 * - `public/curriculum/examQuestions/<topicId>.json`: konuya ait beceri soruları
 * - `public/curriculum/examQuestions/index.json`: soruId -> topicId eşlemesi
 * - `public/curriculum/auto-exams.json`: sınıf seviyesine göre otomatik denemeler
 *
 * Sunucu okumaları `readCurriculumJsonCached` ile mtime bazlı önbelleklidir; kurulum
 * sonrası tekrar eden okumalarda disk/Firestore maliyeti oluşmaz.
 */

const CURRICULUM_DIR = path.join(process.cwd(), 'public', 'curriculum');
const EXAM_QUESTIONS_DIR = path.join(CURRICULUM_DIR, 'examQuestions');
const AUTO_EXAMS_PATH = path.join(CURRICULUM_DIR, 'auto-exams.json');
const EXAM_COUNTS_PATH = path.join(CURRICULUM_DIR, 'exam-question-counts.json');
const UNSORTED_BUCKET = '_untopiced';

export type StaticAutoExam = {
    id: string;
    title: string;
    classId: string;
    className: string;
    courseId: string;
    courseName: string;
    unitId: string;
    unitName: string;
    topicId: string;
    topicName: string;
    targetGrade: string;
    setNumber: number;
    questionIds: string[];
    duration: number;
    sortOrder: number;
    createdAt?: string;
};

type StaticAutoExamsFile = {
    version?: number;
    updatedAt?: string;
    exams?: StaticAutoExam[];
};

// Statik dosya yazımlarını sıraya sokarak eşzamanlı kayıtlarda veri kaybını önle.
let writeQueue: Promise<void> = Promise.resolve();
function queueWrite<T>(task: () => Promise<T>): Promise<T> {
    const run = writeQueue.then(task);
    writeQueue = run.then(() => undefined, () => undefined);
    return run;
}

function getTopicFileKey(topicId?: string | null): string {
    const raw = String(topicId || '').trim();
    if (!raw) return UNSORTED_BUCKET;
    try {
        return sanitizePathSegment(raw);
    } catch {
        return UNSORTED_BUCKET;
    }
}

function getTopicFilePath(topicKey: string): string {
    return path.join(EXAM_QUESTIONS_DIR, `${topicKey}.json`);
}

function sortQuestionsById(questions: Question[]): Question[] {
    return questions.slice().sort((a, b) => String(a.id || '').localeCompare(String(b.id || '')));
}

function normalizeQuestion(id: string, data: any): Question {
    return {
        ...(data || {}),
        id,
        text: data?.text || data?.statement || '',
    } as Question;
}

async function writeJsonFile(filePath: string, data: any): Promise<void> {
    await fs.mkdir(path.dirname(filePath), { recursive: true });
    await fs.writeFile(filePath, JSON.stringify(data, null, 2), 'utf-8');
}

async function updateExamQuestionCounts(updates: Record<string, number>): Promise<void> {
    try {
        let counts: Record<string, number> = {};
        try {
            counts = JSON.parse(await fs.readFile(EXAM_COUNTS_PATH, 'utf-8'));
        } catch {}
        for (const [key, count] of Object.entries(updates)) {
            if (count > 0 && key !== UNSORTED_BUCKET) counts[key] = count;
            else delete counts[key];
        }
        await writeJsonFile(EXAM_COUNTS_PATH, counts);
    } catch {}
}

async function readIndexFile(): Promise<Record<string, string>> {
    try {
        const parsed = await readCurriculumJsonCached<Record<string, string>>('examQuestions/index.json');
        if (parsed && typeof parsed === 'object' && !Array.isArray(parsed)) {
            return parsed;
        }
    } catch {}
    return {};
}

async function updateIndexEntries(additions: Record<string, string>, removals: string[]): Promise<void> {
    const index = await readIndexFile();
    for (const id of removals) {
        if (id) delete index[id];
    }
    for (const [id, topicKey] of Object.entries(additions)) {
        if (id) index[id] = topicKey;
    }
    const sorted = Object.fromEntries(Object.entries(index).sort(([a], [b]) => a.localeCompare(b)));
    await writeJsonFile(path.join(EXAM_QUESTIONS_DIR, 'index.json'), sorted);
}

/**
 * Belirtilen konuların beceri sorularını Firestore'dan okuyup statik dosyalarını yeniler.
 * `skipRecord` dışarıdan senkronizasyon çağrılarında gereksiz sürüm artışını önler.
 */
export async function syncTopicExamQuestionsFromFirestore(
    adminDb: FirebaseFirestore.Firestore,
    topicIds: string[],
    options?: { skipRecord?: boolean }
): Promise<{ synced: boolean; topicIds: string[] }> {
    const rawIds = Array.from(new Set((topicIds || []).filter(Boolean)));
    if (rawIds.length === 0) return { synced: true, topicIds: [] };

    const safeKeys = rawIds.map(getTopicFileKey);

    await queueWrite(async () => {
        const countsUpdate: Record<string, number> = {};
        const indexAdditions: Record<string, string> = {};
        const indexRemovals: string[] = [];

        for (let i = 0; i < rawIds.length; i++) {
            const rawId = rawIds[i];
            const topicKey = safeKeys[i];

            let questions: Question[] = [];
            if (topicKey === UNSORTED_BUCKET) {
                // topicId alanı olmayan sorular tek bir kovada tutulur.
                const snap = await adminDb.collection('examQuestions').where('isSkillBased', '==', true).get();
                questions = snap.docs
                    .filter(doc => !String((doc.data() as any)?.topicId || '').trim())
                    .map(doc => normalizeQuestion(doc.id, serializeFirestoreData(doc.data())));
            } else {
                const snap = await adminDb.collection('examQuestions').where('topicId', '==', topicKey).get();
                questions = snap.docs
                    .filter(doc => (doc.data() as any)?.isSkillBased === true)
                    .map(doc => normalizeQuestion(doc.id, serializeFirestoreData(doc.data())));
            }

            const previous = await readCurriculumJsonCached<any[]>(`examQuestions/${topicKey}.json`);
            const previousIds = Array.isArray(previous)
                ? previous.map((q: any) => String(q?.id || '')).filter(Boolean)
                : [];

            questions = sortQuestionsById(questions);
            const nextIds = new Set(questions.map(q => String(q.id)));

            for (const oldId of previousIds) {
                if (!nextIds.has(oldId)) indexRemovals.push(oldId);
            }
            for (const question of questions) {
                indexAdditions[question.id] = topicKey;
            }

            await writeJsonFile(getTopicFilePath(topicKey), questions);
            countsUpdate[topicKey] = questions.length;
        }

        await updateExamQuestionCounts(countsUpdate);
        await updateIndexEntries(indexAdditions, indexRemovals);
    });

    if (!options?.skipRecord) {
        const { recordCurriculumUpdate } = await import('@/lib/live-curriculum-sync');
        await recordCurriculumUpdate({ examQuestions: rawIds });
    }

    return { synced: true, topicIds: rawIds };
}

/**
 * Tüm beceri sorularını verilen listeden statik dosyalara yazar (Firestore okuması yapmaz).
 * Toplu/otomatik deneme üretimi sırasında elinizdeki güncel listeyi diske işlemek için kullanılır.
 */
export async function writeAllSkillQuestionsStatic(questions: Question[]): Promise<{ topics: string[]; count: number }> {
    return queueWrite(async () => {
        const buckets = new Map<string, Question[]>();
        for (const raw of questions || []) {
            if (!raw || raw.isSkillBased !== true) continue;
            const topicKey = getTopicFileKey((raw as any).topicId);
            if (!buckets.has(topicKey)) buckets.set(topicKey, []);
            buckets.get(topicKey)!.push(raw);
        }

        await fs.mkdir(EXAM_QUESTIONS_DIR, { recursive: true });
        const counts: Record<string, number> = {};
        const index: Record<string, string> = {};
        let total = 0;

        for (const [topicKey, list] of buckets.entries()) {
            const sorted = sortQuestionsById(list);
            await writeJsonFile(getTopicFilePath(topicKey), sorted);
            if (topicKey !== UNSORTED_BUCKET) counts[topicKey] = sorted.length;
            for (const q of sorted) index[String(q.id)] = topicKey;
            total += sorted.length;
        }

        // Önceki indekste yönetilen ama artık boş kalan konu dosyalarını temizle.
        // İndekste hiç yer almamış eski dosyalara dokunmaz.
        try {
            const previousIndex = await readIndexFile();
            const previousTopics = new Set(Object.values(previousIndex));
            for (const oldTopicKey of previousTopics) {
                if (!oldTopicKey || buckets.has(oldTopicKey) || oldTopicKey === UNSORTED_BUCKET) continue;
                await fs.unlink(getTopicFilePath(oldTopicKey)).catch(() => {});
            }
        } catch {}

        const sortedIndex = Object.fromEntries(Object.entries(index).sort(([a], [b]) => a.localeCompare(b)));
        await writeJsonFile(path.join(EXAM_QUESTIONS_DIR, 'index.json'), sortedIndex);
        await writeJsonFile(EXAM_COUNTS_PATH, counts);

        return { topics: Array.from(buckets.keys()), count: total };
    });
}

/** Tek/toplu statik soru güncellemesi (mevcut konu dosyalarını yerinde günceller). */
export async function upsertStaticSkillQuestions(questions: Question[]): Promise<void> {
    const valid = (questions || []).filter(q => q && q.id);
    if (valid.length === 0) return;

    await queueWrite(async () => {
        const index = await readIndexFile();
        const grouped = new Map<string, Question[]>();
        const indexAdditions: Record<string, string> = {};
        const movedFrom = new Map<string, Set<string>>();

        for (const q of valid) {
            const id = String(q.id);
            const topicKey = getTopicFileKey((q as any).topicId);
            if (!grouped.has(topicKey)) grouped.set(topicKey, []);
            grouped.get(topicKey)!.push(q);
            indexAdditions[id] = topicKey;

            const oldTopicKey = index[id];
            if (oldTopicKey && oldTopicKey !== topicKey) {
                if (!movedFrom.has(oldTopicKey)) movedFrom.set(oldTopicKey, new Set());
                movedFrom.get(oldTopicKey)!.add(id);
            }
        }

        const countsUpdate: Record<string, number> = {};

        // Konu değiştiren soruları eski dosyalarından çıkar (kopya kalmasın).
        for (const [oldTopicKey, removeSet] of movedFrom.entries()) {
            const cached = await readCurriculumJsonCached<Question[]>(`examQuestions/${oldTopicKey}.json`);
            if (!Array.isArray(cached)) continue;
            const next = cached.filter(q => !removeSet.has(String(q.id)));
            if (next.length === cached.length) continue;
            await writeJsonFile(getTopicFilePath(oldTopicKey), next);
            countsUpdate[oldTopicKey] = next.length;
        }

        for (const [topicKey, list] of grouped.entries()) {
            const cached = await readCurriculumJsonCached<Question[]>(`examQuestions/${topicKey}.json`);
            const existing = Array.isArray(cached) ? cached : [];
            const map = new Map<string, Question>(existing.map(q => [String(q.id), q]));
            for (const q of list) map.set(String(q.id), q);
            const next = sortQuestionsById(Array.from(map.values()));
            await writeJsonFile(getTopicFilePath(topicKey), next);
            countsUpdate[topicKey] = next.length;
        }

        await updateExamQuestionCounts(countsUpdate);
        await updateIndexEntries(indexAdditions, []);
    });
}

/** Statik dosyalardan ve indeksten verilen soru kimliklerini kaldırır. */
export async function removeStaticSkillQuestions(ids: string[]): Promise<{ removedIds: string[]; topicKeys: string[] }> {
    const uniqueIds = Array.from(new Set((ids || []).filter(Boolean)));
    if (uniqueIds.length === 0) return { removedIds: [], topicKeys: [] };

    return queueWrite(async () => {
        const index = await readIndexFile();
        const byTopic = new Map<string, Set<string>>();
        const indexRemovals: string[] = [];

        for (const id of uniqueIds) {
            const topicKey = index[id];
            if (!topicKey) continue;
            indexRemovals.push(id);
            if (!byTopic.has(topicKey)) byTopic.set(topicKey, new Set());
            byTopic.get(topicKey)!.add(id);
        }

        const countsUpdate: Record<string, number> = {};
        for (const [topicKey, removeSet] of byTopic.entries()) {
            const cached = await readCurriculumJsonCached<Question[]>(`examQuestions/${topicKey}.json`);
            if (!Array.isArray(cached)) continue;
            const next = cached.filter(q => !removeSet.has(String(q.id)));
            if (next.length === cached.length) continue;
            await writeJsonFile(getTopicFilePath(topicKey), next);
            countsUpdate[topicKey] = next.length;
        }

        if (Object.keys(countsUpdate).length > 0) await updateExamQuestionCounts(countsUpdate);
        if (indexRemovals.length > 0) await updateIndexEntries({}, indexRemovals);

        return {
            removedIds: indexRemovals,
            topicKeys: Array.from(byTopic.keys()),
        };
    });
}

/** Verilen soru kimliklerinin statik indekste kayıtlı olduğu konu anahtarlarını döner. */
export async function getStaticTopicKeysForQuestionIds(ids: string[]): Promise<string[]> {
    const index = await readIndexFile();
    const keys = new Set<string>();
    for (const id of ids || []) {
        const key = index[String(id)];
        if (key) keys.add(key);
    }
    return Array.from(keys);
}

/** Bir konunun statik beceri sorularını döner (dosya yoksa null). */
export async function getStaticSkillQuestionsForTopic(topicId: string): Promise<Question[] | null> {
    const topicKey = getTopicFileKey(topicId);
    if (topicKey === UNSORTED_BUCKET && !String(topicId || '').trim()) {
        // Boş topicId verilmişse kovayı karıştırma.
    }
    const data = await readCurriculumJsonCached<any[]>(`examQuestions/${topicKey}.json`);
    if (!Array.isArray(data)) return null;
    return data.map(q => normalizeQuestion(String(q?.id || ''), q)).filter(q => Boolean(q.id));
}

/** Tüm statik beceri sorularını (konu dosyalarından) döner; hiç dosya yoksa null. */
export async function getAllStaticSkillQuestions(): Promise<Question[] | null> {
    try {
        const index = await readIndexFile();
        const indexedTopics = Array.from(new Set(Object.values(index).filter(Boolean)));
        const fileNames = indexedTopics.length > 0
            ? indexedTopics.map(topicKey => `${topicKey}.json`)
            : (await fs.readdir(EXAM_QUESTIONS_DIR))
                .filter(name => name.endsWith('.json') && name !== 'index.json');
        if (fileNames.length === 0) return null;

        const fileContents = await Promise.all(
            fileNames.map(async name => ({
                topicKey: name.slice(0, -5),
                list: await readCurriculumJsonCached<any[]>(`examQuestions/${name}`),
            }))
        );

        const hasIndex = indexedTopics.length > 0;
        const byId = new Map<string, Question>();
        for (const { topicKey, list } of fileContents) {
            if (!Array.isArray(list)) continue;
            for (const raw of list) {
                if (!raw || raw.isSkillBased !== true) continue;
                const question = normalizeQuestion(String(raw.id || ''), raw);
                if (!question.id || byId.has(question.id)) continue;
                // İndeks varsa yalnızca güncel indekste bu konuya ait soruları kabul et
                // (eski statik dosyalardan kalan bayat sorular havuza karışmasın).
                if (hasIndex && index[question.id] !== topicKey) continue;
                byId.set(question.id, question);
            }
        }

        const questions = Array.from(byId.values());
        if (questions.length === 0) return null;

        const timeValue = (value: any): number => {
            if (!value) return 0;
            const parsed = new Date(value).getTime();
            return Number.isFinite(parsed) ? parsed : 0;
        };
        questions.sort((a, b) => {
            const diff = timeValue((b as any).createdAt) - timeValue((a as any).createdAt);
            if (diff !== 0) return diff;
            return String(a.text || '').localeCompare(String(b.text || ''), 'tr');
        });
        return questions;
    } catch {
        return null;
    }
}

/**
 * Verilen kimlikler için statik beceri sorularını döner. Eksik kalan kimlikler
 * için çağıran taraf Firestore yedeğine düşebilir.
 */
export async function lookupStaticSkillQuestionsByIds(ids: string[]): Promise<Map<string, Question>> {
    const uniqueIds = Array.from(new Set((ids || []).filter(Boolean)));
    const found = new Map<string, Question>();
    if (uniqueIds.length === 0) return found;

    const index = await readIndexFile();
    const byTopic = new Map<string, string[]>();
    const unresolved: string[] = [];

    for (const id of uniqueIds) {
        const topicKey = index[id];
        if (!topicKey) {
            unresolved.push(id);
            continue;
        }
        if (!byTopic.has(topicKey)) byTopic.set(topicKey, []);
        byTopic.get(topicKey)!.push(id);
    }

    await Promise.all(
        Array.from(byTopic.entries()).map(async ([topicKey, idList]) => {
            const list = await readCurriculumJsonCached<any[]>(`examQuestions/${topicKey}.json`);
            if (!Array.isArray(list)) return;
            const map = new Map<string, Question>();
            for (const raw of list) {
                if (!raw?.id) continue;
                map.set(String(raw.id), normalizeQuestion(String(raw.id), raw));
            }
            for (const id of idList) {
                const question = map.get(id);
                if (question) found.set(id, question);
            }
        })
    );

    // İndekste olmayan kimlikler eski dosyalarda olabilir; yalnızca gerektiğinde tara.
    if (unresolved.length > 0) {
        try {
            const fileNames = (await fs.readdir(EXAM_QUESTIONS_DIR))
                .filter(name => name.endsWith('.json') && name !== 'index.json');
            const unresolvedSet = new Set(unresolved);
            const filesToCheck = fileNames.filter(name => {
                // Zaten okunan konu dosyalarını atla.
                return !byTopic.has(name.slice(0, -5));
            });
            await Promise.all(
                filesToCheck.map(async name => {
                    const list = await readCurriculumJsonCached<any[]>(`examQuestions/${name}`);
                    if (!Array.isArray(list)) return;
                    for (const raw of list) {
                        const id = String(raw?.id || '');
                        if (!id || !unresolvedSet.has(id) || found.has(id)) continue;
                        found.set(id, normalizeQuestion(id, raw));
                    }
                })
            );
        } catch {}
    }

    return found;
}

/** Otomatik deneme planlarını statik dosyadan döner. */
export async function getStaticAutoExams(): Promise<StaticAutoExam[] | null> {
    const data = await readCurriculumJsonCached<StaticAutoExamsFile | StaticAutoExam[]>('auto-exams.json');
    if (!data) return null;
    const list = Array.isArray(data) ? data : data.exams;
    if (!Array.isArray(list)) return null;
    return list;
}

export async function getStaticAutoExamsByGrade(grade: string): Promise<StaticAutoExam[] | null> {
    const list = await getStaticAutoExams();
    if (!list) return null;
    const normalizedGrade = String(grade || '').replace(/[^0-9]/g, '');
    if (!normalizedGrade) return [];
    return list.filter(exam => {
        const target = String(exam.targetGrade || '').replace(/[^0-9]/g, '');
        return target === normalizedGrade;
    });
}

export async function getStaticAutoExamById(assignmentId: string): Promise<StaticAutoExam | null> {
    if (!assignmentId) return null;
    const list = await getStaticAutoExams();
    if (!list) return null;
    return list.find(exam => exam.id === assignmentId) || null;
}

/** Statik otomatik deneme kaydını öğrenci sayfasının beklediği Assignment biçimine çevirir. */
export function toAssignmentFromStaticAutoExam(exam: StaticAutoExam, override?: Partial<Assignment>): Assignment {
    return {
        id: exam.id,
        title: exam.title,
        teacherId: '',
        assignmentType: 'deneme',
        classId: exam.classId,
        className: exam.className,
        courseId: exam.courseId,
        courseName: exam.courseName,
        unitId: exam.unitId,
        unitName: exam.unitName,
        topicIds: exam.topicId ? [exam.topicId] : [],
        topicNames: exam.topicName ? [exam.topicName] : [],
        topicName: exam.topicName,
        questionIds: exam.questionIds,
        assignedTo: [],
        duration: exam.duration,
        scoringMode: 'difficulty',
        rewardThresholds: [],
        isAutoExam: true,
        autoExamTopicId: exam.topicId,
        autoExamSetNumber: exam.setNumber,
        autoExamSortOrder: exam.sortOrder,
        targetGrade: exam.targetGrade,
        createdAt: exam.createdAt || new Date().toISOString(),
        ...(override || {}),
    } as Assignment;
}

export function toStaticAutoExamFromAssignment(id: string, data: any): StaticAutoExam {
    const serialized = serializeFirestoreData(data || {}) as any;
    return {
        id,
        title: String(serialized.title || ''),
        classId: String(serialized.classId || ''),
        className: String(serialized.className || ''),
        courseId: String(serialized.courseId || ''),
        courseName: String(serialized.courseName || ''),
        unitId: String(serialized.unitId || ''),
        unitName: String(serialized.unitName || ''),
        topicId: String(serialized.autoExamTopicId || serialized.topicIds?.[0] || '').trim(),
        topicName: String(serialized.topicName || serialized.topicNames?.[0] || serialized.title || '').trim(),
        targetGrade: String(serialized.targetGrade || (String(serialized.className || '').match(/\d+/) || [''])[0] || ''),
        setNumber: Number(serialized.autoExamSetNumber) || 1,
        questionIds: Array.isArray(serialized.questionIds) ? serialized.questionIds : [],
        duration: Number(serialized.duration) || 20,
        sortOrder: Number(serialized.autoExamSortOrder) || 0,
        createdAt: serialized.createdAt || new Date().toISOString(),
    };
}

export async function writeStaticAutoExams(exams: StaticAutoExam[]): Promise<void> {
    const sorted = (exams || []).slice().sort((a, b) => {
        return (a.sortOrder - b.sortOrder) || (a.setNumber - b.setNumber) || a.id.localeCompare(b.id);
    });
    const payload: StaticAutoExamsFile = {
        version: 1,
        updatedAt: new Date().toISOString(),
        exams: sorted,
    };
    await fs.mkdir(CURRICULUM_DIR, { recursive: true });
    await fs.writeFile(AUTO_EXAMS_PATH, JSON.stringify(payload, null, 2), 'utf-8');
}

/** Otomatik deneme listesindeki tek bir kaydı siler (öğretmen işlemleri için). */
export async function removeStaticAutoExam(assignmentId: string): Promise<boolean> {
    const list = await getStaticAutoExams();
    if (!list) return false;
    const next = list.filter(exam => exam.id !== assignmentId);
    if (next.length === list.length) return false;
    await writeStaticAutoExams(next);
    return true;
}

/** Otomatik deneme listesindeki tek bir kaydı günceller (öğretmen işlemleri için). */
export async function updateStaticAutoExam(assignmentId: string, data: any): Promise<boolean> {
    const list = await getStaticAutoExams();
    if (!list) return false;
    const existing = list.find(exam => exam.id === assignmentId);
    if (!existing) return false;
    const merged = toStaticAutoExamFromAssignment(assignmentId, {
        ...toAssignmentFromStaticAutoExam(existing),
        ...(data || {}),
        // Statik şemada kullanılan alanları koru.
        id: assignmentId,
    });
    const next = list.map(exam => (exam.id === assignmentId ? merged : exam));
    await writeStaticAutoExams(next);
    return true;
}

/** Firestore'daki otomatik deneme atamalarını statik `auto-exams.json` dosyasına yazar. */
export async function syncAutoExamsStaticFromFirestore(
    adminDb: FirebaseFirestore.Firestore,
    options?: { skipRecord?: boolean }
): Promise<{ autoExamCount: number }> {
    const autoSnap = await adminDb.collection('assignments').where('isAutoExam', '==', true).get();
    const autoExams = autoSnap.docs.map(doc => toStaticAutoExamFromAssignment(doc.id, doc.data()));
    await writeStaticAutoExams(autoExams);

    if (!options?.skipRecord) {
        const { recordCurriculumUpdate } = await import('@/lib/live-curriculum-sync');
        await recordCurriculumUpdate({ autoExams: true });
    }

    return { autoExamCount: autoExams.length };
}

/** Firestore'daki güncel beceri sorularından tüm statik deneme dosyalarını yeniden üretir. */
export async function syncAllExamStaticFromFirestore(
    adminDb: FirebaseFirestore.Firestore,
    options?: { skipRecord?: boolean }
): Promise<{ questionCount: number; autoExamCount: number; topicIds: string[] }> {
    const [skillSnap, autoSnap] = await Promise.all([
        adminDb.collection('examQuestions').where('isSkillBased', '==', true).get(),
        adminDb.collection('assignments').where('isAutoExam', '==', true).get(),
    ]);

    const questions: Question[] = skillSnap.docs.map(doc =>
        normalizeQuestion(doc.id, serializeFirestoreData(doc.data()))
    );
    const { topics } = await writeAllSkillQuestionsStatic(questions);

    const autoExams = autoSnap.docs.map(doc => toStaticAutoExamFromAssignment(doc.id, doc.data()));
    await writeStaticAutoExams(autoExams);

    if (!options?.skipRecord) {
        const { recordCurriculumUpdate } = await import('@/lib/live-curriculum-sync');
        await recordCurriculumUpdate({ autoExams: true });
    }

    return { questionCount: questions.length, autoExamCount: autoExams.length, topicIds: topics };
}
