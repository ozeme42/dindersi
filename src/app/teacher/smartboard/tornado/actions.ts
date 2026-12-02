'use server';

import { FieldValue } from 'firebase-admin/firestore';
import { getAdminDb } from '@/lib/firebase-admin';
import { getVerifiedServerUser } from '@/lib/server-auth';
import { getQuestionsFromBank } from '@/lib/quiz-actions';
import { isDefinitionValidAndClean } from '@/lib/quiz-validation';
import type { Question } from '@/lib/types';
import { unstable_noStore as noStore } from 'next/cache';

export async function getTornadoGameQuestions({
    courseId,
    unitId,
    topicId,
    questionCount = 30,
}: {
    courseId?: string;
    unitId?: string;
    topicId?: string;
    questionCount?: number;
}): Promise<{ questions: Question[]; error?: string }> {
    noStore();
    try {
        const params = {
            courseId,
            unitId,
            topicId,
            questionCount,
            questionTypes: ['Çoktan Seçmeli', 'Doğru/Yanlış', 'mcq', 'tf'],
        };

        const result = await getQuestionsFromBank(params);
        const questions = (result.questions || []) as Question[];

        if (questions.length < 5) {
            try {
                const { getStaticGameData } = await import('@/lib/quiz-actions');
                const allItems = await getStaticGameData({ courseId, unitId, topicId });
                const definitions = allItems.filter(
                    (it) =>
                        'type' in it &&
                        it.type === 'definition' &&
                        (it as any).content?.term &&
                        (it as any).content?.definition &&
                        isDefinitionValidAndClean(String((it as any).content.term), String((it as any).content.definition))
                );

                definitions.forEach((dItem, idx) => {
                    const term = (dItem as any).content.term.trim();
                    const def = (dItem as any).content.definition.trim();
                    const isTrue = idx % 2 === 0;
                    let statement = `${term}, ${def}`;
                    if (!isTrue && definitions.length > 1) {
                        const wrongTerm = (definitions[(idx + 1) % definitions.length] as any).content.term.trim();
                        statement = `${wrongTerm}, ${def}`;
                    }
                    if (!questions.some((q) => q.text === statement)) {
                        questions.push({
                            id: `tornado-tf-${idx}-${Date.now()}`,
                            type: 'Doğru/Yanlış',
                            text: statement,
                            correctAnswer: isTrue ? 'Doğru' : 'Yanlış',
                            options: ['Doğru', 'Yanlış'],
                            difficulty: 'Orta',
                            topicId: topicId || '',
                        } as any);
                    }
                });
            } catch {}
        }

        if (questions.length < 2) {
            return { questions: [], error: 'Bu konu için yeterli soru bulunamadı (En az 2 soru gereklidir).' };
        }

        const shuffled = [...questions].sort(() => Math.random() - 0.5);
        return { questions: shuffled.slice(0, questionCount) as Question[] };
    } catch (e) {
        console.error('Error getting Tornado questions:', e);
        return { questions: [], error: 'Sorular alınırken bir veritabanı hatası oluştu.' };
    }
}

export async function submitTornadoScoreAction(
    userId: string | null,
    score: number,
    context: string
): Promise<{ success: boolean; error?: string }> {
    if (process.env.NEXT_PUBLIC_STATIC_BUILD === 'true' || !userId || score <= 0) {
        return { success: true };
    }

    try {
        const caller = await getVerifiedServerUser();
        if (!caller || (caller.uid !== userId && caller.role !== 'teacher' && caller.role !== 'superadmin')) {
            return { success: false, error: 'Bu işlem için yetkiniz bulunmuyor.' };
        }

        const sanitizedScore = Math.min(Math.max(0, Math.round(score)), 500);
        if (sanitizedScore <= 0) return { success: true };

        const adminDb = getAdminDb();
        const attemptsSnap = await adminDb
            .collection('scoreEvents')
            .where('userId', '==', userId)
            .where('gameType', '==', 'Tornado')
            .where('context', '==', context)
            .count()
            .get();
        const attemptCount = attemptsSnap.data().count;

        if (attemptCount >= 10) {
            return { success: false, error: 'Puan limiti aşıldı. Bu etkinlikten daha fazla puan kazanamazsınız.' };
        }

        const batch = adminDb.batch();
        const userRef = adminDb.collection('users').doc(userId);
        batch.update(userRef, { score: FieldValue.increment(sanitizedScore) });

        const eventRef = adminDb.collection('scoreEvents').doc();
        batch.set(eventRef, {
            userId,
            points: sanitizedScore,
            timestamp: FieldValue.serverTimestamp(),
            gameType: 'Tornado',
            context,
            attemptNumber: attemptCount + 1,
        });

        await batch.commit();
        return { success: true };
    } catch (error) {
        console.error('Error submitting Tornado score:', error);
        return { success: false, error: 'Skor kaydedilirken bir hata oluştu.' };
    }
}
