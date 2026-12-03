'use client';

import { AtolyeGameView } from '@/components/games/atolye-game-view';
import { getQuestionsFromBank } from '@/lib/quiz-actions';
import type { MiniGameQuestion } from '@/lib/types';

export default function FetihOyunPage() {
  return (
    <AtolyeGameView
      initialTemplate="fetih"
      gameTitle="Fetih Oyunu"
      gamePath="fetih-oyunu"
      defaultSubtitle="Bölge Hakimiyeti ve Strateji"
      fetchQuestions={async ({ courseId, unitId, topicId, searchParams }) => {
        const topicName =
          searchParams.get('topicName') ||
          searchParams.get('title') ||
          searchParams.get('courseName') ||
          'Fetih Oyunu';

        const result = await getQuestionsFromBank({
          courseId,
          unitId,
          topicId,
          questionCount: 30,
          difficulty: ['Kolay', 'Orta', 'Zor'],
          questionTypes: ['mcq', 'tf', 'fitb'],
        });

        if ('error' in result && result.error) {
          return {
            questions: [],
            topicTitle: topicName,
            error: result.error,
          };
        }

        const rawQuestions = result.questions || [];
        if (rawQuestions.length < 5) {
          return {
            questions: [],
            topicTitle: topicName,
            error: 'Fetih Oyunu için bu konuda en az 5 soru gereklidir.',
          };
        }

        const answerPool = Array.from(
          new Set(
            rawQuestions
              .map((q: any) => String(q.correctAnswer || '').trim())
              .filter(Boolean)
          )
        );

        const questions: MiniGameQuestion[] = rawQuestions.map((q: any, idx: number) => {
          const correctText = String(q.correctAnswer || '').trim();
          let opts: string[] = Array.isArray(q.options)
            ? q.options.map((o: any) => String(o || '').trim()).filter(Boolean)
            : [];

          if (opts.length < 2) {
            if (q.type === 'Doğru/Yanlış' || q.type === 'tf') {
              opts = ['Doğru', 'Yanlış'];
            } else if (correctText) {
              const distractors = answerPool
                .filter((a) => a.toLocaleLowerCase('tr-TR') !== correctText.toLocaleLowerCase('tr-TR'))
                .sort(() => Math.random() - 0.5)
                .slice(0, 3);
              opts = [correctText, ...distractors];
            } else {
              opts = ['Doğru', 'Yanlış'];
            }
          }

          if (correctText && !opts.includes(correctText)) {
            opts = [correctText, ...opts.slice(0, 3)];
          }

          for (let i = opts.length - 1; i > 0; i--) {
            const j = Math.floor(Math.random() * (i + 1));
            [opts[i], opts[j]] = [opts[j], opts[i]];
          }

          const correctIdx = correctText
            ? opts.findIndex((o) => o.toLocaleLowerCase('tr-TR') === correctText.toLocaleLowerCase('tr-TR'))
            : 0;

          return {
            id: q.id || `ft-${idx + 1}`,
            question: String(q.text || 'Soru'),
            options: opts,
            correctAnswerIndex: correctIdx >= 0 ? correctIdx : 0,
          };
        });

        return {
          questions,
          topicTitle: topicName,
        };
      }}
    />
  );
}
