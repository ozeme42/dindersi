import type { Question } from '@/lib/types';

/**
 * Beceri temelli deneme puanlaması:
 * - Her doğru cevap, sorunun zorluk seviyesine göre puan kazandırır.
 * - Tüm sorular doğru cevaplanırsa ekstra "Tam Çözüm Ödülü" verilir.
 * - Her deneme yalnızca bir kez çözülebilir ve yalnızca bir kez puan kazandırır.
 */
export const SKILL_POINTS_BY_DIFFICULTY = {
    Kolay: 300,
    Orta: 400,
    Zor: 500,
} as const;

export const FULL_CORRECT_BONUS = 500;
export const FULL_CORRECT_BONUS_LABEL = 'Tam Çözüm Ödülü';

export type DenemeScoreQuestion = Pick<Question, 'type' | 'difficulty' | 'correctAnswer' | 'isTrue'>;

export type CalculatedDenemeScore = {
    score: number;
    correctCount: number;
    totalCount: number;
    fullBonus: number;
    totalPoints: number;
    questionPoints: number[];
    correctFlags: boolean[];
};

export function getQuestionPointValue(question?: Pick<Question, 'difficulty'> | null): number {
    const difficulty = question?.difficulty;
    if (difficulty === 'Kolay') return SKILL_POINTS_BY_DIFFICULTY.Kolay;
    if (difficulty === 'Zor') return SKILL_POINTS_BY_DIFFICULTY.Zor;
    return SKILL_POINTS_BY_DIFFICULTY.Orta;
}

function normalizeAnswer(value: unknown): unknown {
    return typeof value === 'string' ? value.trim() : value;
}

export function isQuestionAnswerCorrect(question: DenemeScoreQuestion, answer: unknown): boolean {
    const normalizedAnswer = normalizeAnswer(answer);

    if (question.type === 'Doğru/Yanlış') {
        const normalizedCorrect = normalizeAnswer(question.correctAnswer);
        const correctBool = typeof question.isTrue === 'boolean'
            ? question.isTrue
            : (normalizedCorrect === 'Doğru' || normalizedCorrect === true);

        if (typeof normalizedAnswer === 'boolean') return normalizedAnswer === correctBool;
        if (typeof normalizedAnswer === 'string') {
            if (normalizedAnswer === 'Doğru' || normalizedAnswer.toLowerCase() === 'true') return correctBool === true;
            if (normalizedAnswer === 'Yanlış' || normalizedAnswer.toLowerCase() === 'false') return correctBool === false;
        }
        return false;
    }

    if (normalizedAnswer === null || normalizedAnswer === undefined || normalizedAnswer === '') return false;
    return normalizedAnswer === normalizeAnswer(question.correctAnswer);
}

export function calculateDenemeScore(
    questions: DenemeScoreQuestion[],
    answers: unknown[]
): CalculatedDenemeScore {
    let score = 0;
    let correctCount = 0;
    const questionPoints: number[] = [];
    const correctFlags: boolean[] = [];

    questions.forEach((question, index) => {
        const isCorrect = isQuestionAnswerCorrect(question, answers[index]);
        const points = getQuestionPointValue(question);
        correctFlags.push(isCorrect);
        questionPoints.push(points);
        if (isCorrect) {
            correctCount += 1;
            score += points;
        }
    });

    const totalCount = questions.length;
    const fullBonus = totalCount > 0 && correctCount === totalCount ? FULL_CORRECT_BONUS : 0;

    return {
        score,
        correctCount,
        totalCount,
        fullBonus,
        totalPoints: score + fullBonus,
        questionPoints,
        correctFlags,
    };
}

export function buildDenemeContext(assignmentId: string): string {
    return `Deneme ID: ${assignmentId}`;
}

export function buildDenemeBonusContext(assignmentId: string): string {
    return `Deneme ID: ${assignmentId} - ${FULL_CORRECT_BONUS_LABEL}`;
}

export function buildDenemeMainEventId(assignmentId: string, userId: string): string {
    return `deneme_${assignmentId}_${userId}`;
}

export function buildDenemeBonusEventId(assignmentId: string, userId: string): string {
    return `deneme_bonus_${assignmentId}_${userId}`;
}
