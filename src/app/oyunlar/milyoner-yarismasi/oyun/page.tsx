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

        const questions: MiniGameQuestion[] = res.questions.slice(0, 10).map((q, idx) => {
          const opts = Array.isArray(q.options) ? [...q.options] : [];
          for (let i = opts.length - 1; i > 0; i--) {
            const j = Math.floor(Math.random() * (i + 1));
            [opts[i], opts[j]] = [opts[j], opts[i]];
          }
          const correctIdx = opts.findIndex((o) => o === q.correctAnswer);
          return {
            id: q.id || `milyoner-${idx + 1}`,
            question: String(q.text || ''),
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
