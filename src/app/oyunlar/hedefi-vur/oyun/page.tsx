'use client';

import { AtolyeGameView } from '@/components/games/atolye-game-view';
import { getHitTheTargetAction } from '../actions';
import type { MiniGameQuestion } from '@/lib/types';

export default function HedefiVurOyunPage() {
  return (
    <AtolyeGameView
      initialTemplate="hedefi-vur"
      gameTitle="Hedefi Vur"
      gamePath="hedefi-vur"
      defaultSubtitle="Kavram Poligonu Etkinliği"
      fetchQuestions={async ({ courseId, unitId, topicId, searchParams }) => {
        const topicName = searchParams.get('topicName') || searchParams.get('courseName') || 'Hedefi Vur';
        const res = await getHitTheTargetAction({ courseId, unitId, topicId });

        if (res.error || !res.data || res.data.length === 0) {
          return {
            questions: [],
            topicTitle: topicName,
            error:
              res.error ||
              "Hedefi Vur oynamak için bu konuda Kavram ve Notlar Stüdyosu'na kayıtlı en az 2 kavram ve tanım bulunmalıdır.",
          };
        }

        const questions: MiniGameQuestion[] = res.data.map((round, idx) => {
          const correctIdx = round.words.indexOf(round.target);
          return {
            id: `target-${idx + 1}`,
            question: round.definition,
            options: round.words,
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
