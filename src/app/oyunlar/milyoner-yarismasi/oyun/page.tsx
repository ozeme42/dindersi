'use client';

import { AtolyeGameView } from '@/components/games/atolye-game-view';
import { getMillionaireQuestions } from '../actions';
import type { MiniGameQuestion } from '@/lib/types';

export default function MilyonerYarismasiOyunPage() {
  return (
    <AtolyeGameView
      initialTemplate="milyoner"
      gameTitle="Kim 1000 Puan İster?"
      gamePath="milyoner-yarismasi"
      defaultSubtitle="10 Basamaklı Bilgi Yarışması"
      fetchQuestions={async ({ courseId, unitId, topicId, searchParams }) => {
        const topicName =
          searchParams.get('topicName') ||
          searchParams.get('title') ||
          searchParams.get('courseName') ||
          'Kim 1000 Puan İster?';
        const res = await getMillionaireQuestions({ courseId, unitId, topicId });

        if (res.error || !res.questions || res.questions.length < 3) {
          return {
            questions: [],
            topicTitle: topicName,
            error:
              res.error ||
              'Yarışma için bu konuda yeterli soru bulunamadı (En az 3 çoktan seçmeli soru gereklidir).',
          };
        }

        const questions: MiniGameQuestion[] = res.questions
          .map((q, idx): MiniGameQuestion | null => {
            const rawOpts = Array.isArray(q.options) ? q.options.filter((o) => typeof o === 'string' && o.trim().length > 0) : [];
            if (rawOpts.length < 2) return null;
            const qText = String(q.text || q.question || '').trim();
            if (!qText) return null;

            const expectedCorrect =
              typeof q.correctAnswer === 'string' && q.correctAnswer.trim().length > 0
                ? q.correctAnswer.trim()
                : typeof q.correctAnswerIndex === 'number' && rawOpts[q.correctAnswerIndex]
                  ? rawOpts[q.correctAnswerIndex].trim()
                  : rawOpts[0].trim();

            const opts = [...rawOpts].slice(0, 4);
            if (!opts.some((o) => o.trim().toLocaleLowerCase('tr-TR') === expectedCorrect.toLocaleLowerCase('tr-TR'))) {
              opts[0] = expectedCorrect;
            }
            for (let i = opts.length - 1; i > 0; i--) {
              const j = Math.floor(Math.random() * (i + 1));
              [opts[i], opts[j]] = [opts[j], opts[i]];
            }
            const correctIdx = opts.findIndex(
              (o) => o.trim().toLocaleLowerCase('tr-TR') === expectedCorrect.toLocaleLowerCase('tr-TR')
            );
            return {
              id: q.id || `milyoner-${idx + 1}`,
              question: qText,
              options: opts,
              correctAnswerIndex: correctIdx >= 0 ? correctIdx : 0,
              explanation: String(
                q.explanation ?? q.aciklama ?? (q as any).description ?? ''
              ).trim(),
            };
          })
          .filter((item): item is MiniGameQuestion => item !== null)
          .slice(0, 10);

        return {
          questions,
          topicTitle: topicName,
        };
      }}
    />
  );
}
