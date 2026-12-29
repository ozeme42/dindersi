import type { Question } from '@/lib/types';

export type AutoExamPlan = {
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
};

export const AUTO_EXAM_DURATION_MINUTES = 20;
export const AUTO_EXAM_SETS_PER_TOPIC = 3;
export const AUTO_EXAM_QUESTIONS_PER_SET = 10;

type GroupMeta = {
    key: string;
    classId: string;
    className: string;
    courseId: string;
    courseName: string;
    unitId: string;
    unitName: string;
    topicId: string;
    topicName: string;
    questions: Question[];
};

function getDifficulty(q: Question): 'Kolay' | 'Orta' | 'Zor' {
    return q.difficulty === 'Kolay' || q.difficulty === 'Zor' ? q.difficulty : 'Orta';
}

function compareText(a: string, b: string): number {
    return a.localeCompare(b, 'tr', { numeric: true });
}

/**
 * Beceri temelli soru havuzundan her konu için otomatik deneme planları üretir.
 * - Her konu için 10 soruluk, zorluk dağılımı dengeli (Kolay/Orta/Zor) 3 deneme (1., 2., 3.)
 * - Sorular birbirini tekrar etmeden setlere paylaştırılır; beceri alanı ve uyarıcı türü
 *   çeşitliliği setlere yayılır.
 * - Deterministik doc kimliği (`auto_<topicId>_<setNo>`) sayesinde tekrar çalıştırma
 *   mevcut denemeleri bozmaz, yalnızca eksikleri oluşturur.
 */
export function buildAutoExamPlans(questions: Question[]): AutoExamPlan[] {
    const groupMap = new Map<string, GroupMeta>();

    for (const q of questions || []) {
        if (!q || q.isSkillBased !== true) continue;
        const topicId = String(q.topicId || '').trim();
        if (!topicId) continue;

        const classId = String(q.classId || '').trim();
        const courseId = String(q.courseId || '').trim();
        const key = `${classId}::${courseId}::${topicId}`;
        let group = groupMap.get(key);
        if (!group) {
            group = {
                key,
                classId,
                className: String(q.className || '').trim(),
                courseId,
                courseName: String(q.courseName || '').trim(),
                unitId: String(q.unitId || '').trim(),
                unitName: String(q.unitName || '').trim(),
                topicId,
                topicName: String(q.topicName || q.topic || 'Konu').trim(),
                questions: [],
            };
            groupMap.set(key, group);
        }
        group.questions.push(q);
    }

    const groups = Array.from(groupMap.values())
        .filter(g => g.questions.length >= AUTO_EXAM_QUESTIONS_PER_SET)
        .sort((a, b) => {
            return (
                compareText(a.className, b.className) ||
                compareText(a.courseName, b.courseName) ||
                compareText(a.unitName, b.unitName) ||
                compareText(a.topicName, b.topicName) ||
                compareText(a.key, b.key)
            );
        });

    const plans: AutoExamPlan[] = [];

    groups.forEach((group, groupIndex) => {
        const buckets: Record<'Kolay' | 'Orta' | 'Zor', Question[]> = {
            Kolay: [],
            Orta: [],
            Zor: [],
        };
        for (const q of group.questions) {
            buckets[getDifficulty(q)].push(q);
        }
        // Beceri alanı ve uyarıcı türü çeşitliliği setlere dağılsın diye sırala.
        (Object.keys(buckets) as Array<'Kolay' | 'Orta' | 'Zor'>).forEach(level => {
            buckets[level].sort((a, b) => {
                const keyA = `${a.skillArea || ''}|${a.stimulusType || ''}|${a.id}`;
                const keyB = `${b.skillArea || ''}|${b.stimulusType || ''}|${b.id}`;
                return compareText(keyA, keyB);
            });
        });

        // Kolay → Orta → Zor döngüsüyle sırayla seç; 10'luk dilimler dengeli dağılır.
        const startOffset = groupIndex % 3;
        const cycle: Array<'Kolay' | 'Orta' | 'Zor'> = ['Kolay', 'Orta', 'Zor'];
        const seqOrder = [...cycle.slice(startOffset), ...cycle.slice(0, startOffset)];
        const pointers: Record<'Kolay' | 'Orta' | 'Zor', number> = { Kolay: 0, Orta: 0, Zor: 0 };
        const ordered: Question[] = [];
        while (ordered.length < group.questions.length) {
            let progressed = false;
            for (const level of seqOrder) {
                if (pointers[level] < buckets[level].length) {
                    ordered.push(buckets[level][pointers[level]]);
                    pointers[level]++;
                    progressed = true;
                }
            }
            if (!progressed) break;
        }

        const setCount = Math.min(
            AUTO_EXAM_SETS_PER_TOPIC,
            Math.floor(group.questions.length / AUTO_EXAM_QUESTIONS_PER_SET)
        );
        const targetGrade = (group.className.match(/\d+/) || [''])[0] || '';
        const safeTopicId = group.topicId.replace(/[^a-zA-Z0-9_-]/g, '') || `topic${groupIndex}`;

        for (let setIndex = 0; setIndex < setCount; setIndex++) {
            const setNumber = setIndex + 1;
            const chunk = ordered.slice(
                setIndex * AUTO_EXAM_QUESTIONS_PER_SET,
                setIndex * AUTO_EXAM_QUESTIONS_PER_SET + AUTO_EXAM_QUESTIONS_PER_SET
            );
            if (chunk.length < AUTO_EXAM_QUESTIONS_PER_SET) continue;

            plans.push({
                id: `auto_${safeTopicId}_${setNumber}`,
                title: `${group.topicName} - ${setNumber}. Deneme`,
                classId: group.classId,
                className: group.className,
                courseId: group.courseId,
                courseName: group.courseName,
                unitId: group.unitId,
                unitName: group.unitName,
                topicId: group.topicId,
                topicName: group.topicName,
                targetGrade,
                setNumber,
                questionIds: chunk.map(q => q.id),
                duration: AUTO_EXAM_DURATION_MINUTES,
                sortOrder: groupIndex * 100 + setNumber,
            });
        }
    });

    return plans;
}
