'use client';

import { AtolyeGameView } from '@/components/games/atolye-game-view';
import { getDogruYolKosucusuAction } from '../actions';
import type { MiniGameQuestion } from '@/lib/types';

export default function DogruKapiOyunPage() {
  return (
    <AtolyeGameView
      initialTemplate="dogru-kapi"
      gameTitle="Doğru Kapı"
      gamePath="dogru-yol-kosucusu"
      defaultSubtitle="Doğru Kapıdan Geç"
      fetchQuestions={async ({ courseId, unitId, topicId, searchParams }) => {
        const topicName =
          searchParams.get('topicName') ||
          searchParams.get('title') ||
          searchParams.get('courseName') ||
          'Doğru Kapı';
        const res = await getDogruYolKosucusuAction({ courseId, unitId, topicId });

        if (res.error || !res.questions || res.questions.length === 0) {
          return {
            questions: [],
            topicTitle: topicName,
            error:
              res.error ||
              "Doğru Kapı için bu konuda Kavram ve Notlar Stüdyosu'na kayıtlı en az 2 kavram ve tanım gereklidir.",
          };
        }

        const questions: MiniGameQuestion[] = res.questions.map((q, idx) => ({
          id: `dk-${idx + 1}`,
          question: q.q,
          options: [q.correct, q.wrong],
          correctAnswerIndex: 0,
          explanation: String(q.q || ''),
        }));

        return {
          questions,
          topicTitle: topicName,
        };
      }}
    />
  );
}
