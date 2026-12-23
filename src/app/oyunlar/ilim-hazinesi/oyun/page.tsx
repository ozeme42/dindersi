'use client';

import { AtolyeGameView } from '@/components/games/atolye-game-view';
import { getIlimHazinesiAction } from '../actions';
import type { MiniGameQuestion } from '@/lib/types';

export default function IlimHazinesiOyunPage() {
  return (
    <AtolyeGameView
      initialTemplate="ilim-hazinesi"
      gameTitle="İlim Hazinesi"
      gamePath="ilim-hazinesi"
      defaultSubtitle="Kavram Keşfi ve Bilgi Sandığı"
      fetchQuestions={async ({ courseId, unitId, topicId, searchParams }) => {
        const topicName = searchParams.get('topicName') || searchParams.get('title') || searchParams.get('courseName') || 'İlim Hazinesi';
        const res = await getIlimHazinesiAction({ courseId, unitId, topicId });

        if (res.error || !res.levels || res.levels.length === 0) {
          return {
            questions: [],
            topicTitle: topicName,
            error:
              res.error ||
              "İlim Hazinesi oynamak için bu konuda Kavram ve Notlar Stüdyosu'na kayıtlı tanımı olan en az 1 uygun kavram bulunmalıdır.",
          };
        }

        const questions: MiniGameQuestion[] = res.levels.map((level, idx) => ({
          id: `ilim-${idx + 1}`,
          question: level.info,
          options: [level.mainWord],
          correctAnswerIndex: 0,
          explanation: String(level.info || ''),
        }));

        return {
          questions,
          topicTitle: topicName,
        };
      }}
    />
  );
}
