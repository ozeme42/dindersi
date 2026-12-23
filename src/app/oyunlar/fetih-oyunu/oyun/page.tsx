'use client';

import { AtolyeGameView } from '@/components/games/atolye-game-view';
import { AuthGuard } from '@/components/auth-guard';
import { getFetihGameQuestions } from '../actions';
import type { MiniGameQuestion } from '@/lib/types';

export default function FetihOyunPage() {
  return (
    <AuthGuard role={['teacher', 'superadmin']}>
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

        const result = await getFetihGameQuestions({
          courseId,
          unitId,
          topicId,
          questionCount: 30,
        });

        if (result.error && (!result.questions || result.questions.length === 0)) {
          return {
            questions: [],
            topicTitle: topicName,
            error: result.error,
          };
        }

        const rawQuestions = result.questions || [];
        if (rawQuestions.length < 2) {
          return {
            questions: [],
            topicTitle: topicName,
            error: result.error || 'Fetih Oyunu için bu konuda en az 2 soru gereklidir.',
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

          if (q.type === 'Doğru/Yanlış' || q.type === 'tf') {
            opts = ['Doğru', 'Yanlış'];
          } else if (opts.length < 2) {
            if (correctText) {
              const distractors = answerPool
                .filter((a) => a.toLocaleLowerCase('tr-TR') !== correctText.toLocaleLowerCase('tr-TR'))
                .sort(() => Math.random() - 0.5)
                .slice(0, 3);
              opts = [correctText, ...distractors];
            } else {
              opts = ['Doğru', 'Yanlış'];
            }
          }

          if (opts.length < 2) {
            const fallbackAlt = correctText.toLocaleLowerCase('tr-TR') === 'doğru' ? 'Yanlış' : 'Diğer';
            opts = [opts[0] || correctText || 'Doğru', fallbackAlt];
          }

          opts = opts.slice(0, 4);
          if (correctText && !opts.some((o) => o.toLocaleLowerCase('tr-TR') === correctText.toLocaleLowerCase('tr-TR'))) {
            opts = [correctText, ...opts.slice(0, 3)];
          }

          for (let i = opts.length - 1; i > 0; i--) {
            const j = Math.floor(Math.random() * (i + 1));
            [opts[i], opts[j]] = [opts[j], opts[i]];
          }

          let correctIdx = correctText
            ? opts.findIndex((o) => o.toLocaleLowerCase('tr-TR') === correctText.toLocaleLowerCase('tr-TR'))
            : typeof q.correctAnswerIndex === 'number' && q.correctAnswerIndex >= 0 && q.correctAnswerIndex < opts.length
              ? q.correctAnswerIndex
              : 0;
          if ((q.type === 'Doğru/Yanlış' || q.type === 'tf') && q.isTrue === false) {
            correctIdx = opts.findIndex((o) => o.toLocaleLowerCase('tr-TR') === 'yanlış');
          }

          return {
            id: q.id || `ft-${idx + 1}`,
            question: String(q.text || q.question || 'Soru'),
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
    </AuthGuard>
  );
}
