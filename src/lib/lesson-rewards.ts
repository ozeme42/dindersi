/**
 * Ders akışı (öğrenci modu) puan/XP ödülleri.
 * Tüm akış ödülleri tek yerden ayarlanabilir.
 */
export const LESSON_REWARDS = {
    /** Anlatım, kavram, video, görsel, tablo, defter notu vb. çalışma adımları */
    studyStep: 500,
    /** Tüm kartları çevirme (flashcard / anagramFlashcard) */
    cardStep: 500,
    /** Tüm sayfaları inceleme (pdfSlide) */
    pdfSlide: 500,
    /** mcq / tf / fitb / anagram / cümle kurma doğru cevabı */
    question: 500,
    /** Doğru-yanlış listesindeki her doğru cevap */
    trueFalseQuestion: 500,
    /** Eşleştirme, anagram oyunu, kelime dehası, boşluk doldurma, sıralama, miniGame */
    activityStep: 1000,
    /** activityLink oyununun ham puanı akış XP'sine çevrilirken kullanılan çarpan */
    gameScoreMultiplier: 10,
    /** Gömülü oyundan akışa eklenecek en düşük XP */
    minGame: 1500,
    /** Gömülü oyundan akışa eklenecek en yüksek XP */
    maxGame: 3000,
    /** Konunun tüm adımları bitirildiğinde verilen tamamlama bonusu */
    topicCompleteBonus: 2000,
} as const;

/**
 * Kendi tamamlanma/cevap mekanizmasıyla puan kazanan adımlar.
 * Diğer adımlar (okuma, video, kavram, kartlar, pdf vb.) için çalışma bonusu verilir.
 */
const DIRECT_SCORED_STEP_TYPES = new Set([
    'mcq',
    'tf',
    'fitb',
    'anagram',
    'sentenceScramble',
    'trueFalseList',
    'anagramGame',
    'kelimeDahasi',
    'matching',
    'conceptMatching',
    'clozeParagraph',
    'categorySort',
    'miniGame',
    'activityLink',
    'game',
    'wordSearch',
]);

export function isDirectScoredLessonStep(step: any): boolean {
    return DIRECT_SCORED_STEP_TYPES.has(String(step?.type || ''));
}

export function getStudyStepReward(step: any): number {
    const type = String(step?.type || '');
    if (type === 'flashcard' || type === 'anagramFlashcard') return LESSON_REWARDS.cardStep;
    if (type === 'pdfSlide') return LESSON_REWARDS.pdfSlide;
    return LESSON_REWARDS.studyStep;
}

/**
 * Doğrudan puanı olmayan (okuma, video, kavram, görsel, tablo vb.) adımlar
 * tamamlandığında akışa eklenecek çalışma bonusu. Doğrudan puanlı adımlarda 0 döner.
 */
export function getAutoStudyStepReward(step: any): number {
    if (!step || isDirectScoredLessonStep(step)) return 0;
    return getStudyStepReward(step);
}

export function getGameFlowXP(rawScore: unknown): number {
    const numeric = Number(rawScore);
    const base = Number.isFinite(numeric) && numeric > 0 ? numeric : 100;
    return Math.min(
        LESSON_REWARDS.maxGame,
        Math.max(LESSON_REWARDS.minGame, Math.round(base * LESSON_REWARDS.gameScoreMultiplier))
    );
}
