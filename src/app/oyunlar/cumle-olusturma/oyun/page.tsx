'use client';

import { AtolyeGameView } from '@/components/games/atolye-game-view';
import { getCumleOlusturmaAction } from '../actions';
import type { MiniGameQuestion } from '@/lib/types';

export default function CumleOlusturmaOyunPage() {
  return (
    <AtolyeGameView
      initialTemplate="cumle-kurma"
      gameTitle="Cümle Kurma"
      gamePath="cumle-olusturma"
      defaultSubtitle="Etkinlik Veri Bankası • Cümle Sıralama"
      fetchQuestions={async ({ courseId, unitId, topicId, searchParams }) => {
        const topicName = searchParams.get('topicName') || searchParams.get('courseName') || 'Cümle Kurma';
        const res = await getCumleOlusturmaAction({ courseId, unitId, topicId });

        if (res.error || !res.data || res.data.length === 0) {
          return {
            questions: [],
            topicTitle: topicName,
            error:
              res.error ||
              "Cümle Kurma oynamak için bu konuda Etkinlik Veri Bankası'nda kayıtlı uygun cümle bulunamadı.",
          };
        }

        const questions: MiniGameQuestion[] = res.data.map((item, idx) => ({
          id: `sentence-${idx + 1}`,
          question: item.correctSentence,
          options: [item.correctSentence],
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
