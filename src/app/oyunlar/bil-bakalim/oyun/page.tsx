'use client';

import { AtolyeGameView } from '@/components/games/atolye-game-view';
import { getBilBakalimAction } from '../actions';
import type { MiniGameQuestion } from '@/lib/types';

export default function BilBakalimOyunPage() {
  return (
    <AtolyeGameView
      initialTemplate="bil-bakalim"
      gameTitle="Bil Bakalım"
      gamePath="bil-bakalim"
      defaultSubtitle="Kavram Eşleştirme Oyunu"
      fetchQuestions={async ({ courseId, unitId, topicId, searchParams }) => {
        const topicName = searchParams.get('topicName') || searchParams.get('title') || searchParams.get('courseName') || 'Bil Bakalım';
        const res = await getBilBakalimAction({ courseId, unitId, topicId });

        if (res.error || !res.questions || res.questions.length < 2) {
          return {
            questions: [],
            topicTitle: topicName,
            error:
              res.error ||
              "Bil Bakalım oynamak için bu konuda Kavram ve Notlar Stüdyosu'na kayıtlı en az 2 kavram tanımı bulunmalıdır.",
          };
        }

        const questions: MiniGameQuestion[] = res.questions
          .filter((q) => q.text && q.correctAnswer)
          .map((q, idx) => ({
            id: q.id || `bb-${idx + 1}`,
            question: String(q.text || ''),
            options: [String(q.correctAnswer || '')],
            correctAnswerIndex: 0,
            explanation: String(q.text || ''),
          }));

        return {
          questions,
          topicTitle: topicName,
        };
      }}
    />
  );
}
