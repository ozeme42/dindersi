'use client';

import { AtolyeGameView } from '@/components/games/atolye-game-view';
import { getAcikUcluCevaplaAction } from '../actions';
import type { MiniGameQuestion } from '@/lib/types';

export default function AcikUcluCevaplaOyunPage() {
  return (
    <AtolyeGameView
      initialTemplate="acik-uclu-cevapla"
      gameTitle="Açık Uçlu Cevaplama"
      gamePath="acik-uclu-cevapla"
      defaultSubtitle="Kavram Yazma Etkinliği"
      fetchQuestions={async ({ courseId, unitId, topicId, searchParams }) => {
        const topicName =
          searchParams.get('topicName') ||
          searchParams.get('title') ||
          searchParams.get('courseName') ||
          'Açık Uçlu Cevaplama';
        const res = await getAcikUcluCevaplaAction({ courseId, unitId, topicId });

        if (res.error || !res.questions || res.questions.length === 0) {
          return {
            questions: [],
            topicTitle: topicName,
            error:
              res.error ||
              "Açık Uçlu Cevaplama için bu konuda Kavram ve Notlar Stüdyosu'na kayıtlı kavram ve tanım bulunamadı.",
          };
        }

        const questions: MiniGameQuestion[] = res.questions
          .filter((q) => q.text && q.correctAnswer)
          .map((q, idx) => ({
            id: q.id || `au-${idx + 1}`,
            question: String(q.text || ''),
            options: [String(q.correctAnswer || '')],
            correctAnswerIndex: 0,
          }));

        return {
          questions,
          topicTitle: topicName,
        };
      }}
    />
  );
}
