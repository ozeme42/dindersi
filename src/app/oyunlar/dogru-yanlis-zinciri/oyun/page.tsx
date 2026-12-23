'use client';

import { AtolyeGameView } from '@/components/games/atolye-game-view';
import { getDogruYanlisZinciriAction } from '../actions';
import type { MiniGameQuestion } from '@/lib/types';

export default function DogruYanlisZinciriOyunPage() {
  return (
    <AtolyeGameView
      initialTemplate="dogru-yanlis-zinciri"
      gameTitle="Seri (Doğru / Yanlış)"
      gamePath="dogru-yanlis-zinciri"
      defaultSubtitle="Hızlı Seri Doğru / Yanlış Zinciri"
      fetchQuestions={async ({ courseId, unitId, topicId, searchParams }) => {
        const topicName =
          searchParams.get('topicName') ||
          searchParams.get('title') ||
          searchParams.get('courseName') ||
          'Seri (Doğru / Yanlış)';
        const res = await getDogruYanlisZinciriAction({ courseId, unitId, topicId });

        if (res.error || !res.questions || res.questions.length === 0) {
          return {
            questions: [],
            topicTitle: topicName,
            error: res.error || 'Bu konu için uygun Doğru/Yanlış sorusu bulunamadı.',
          };
        }

        const questions: MiniGameQuestion[] = res.questions.map((q, idx) => {
          const isTrue = q.isTrue ?? q.correctAnswer === 'Doğru';
          return {
            id: q.id || `dyz-${idx + 1}`,
            question: String(q.text || ''),
            options: ['Doğru', 'Yanlış'],
            correctAnswerIndex: isTrue ? 0 : 1,
            explanation: String(
              q.explanation ?? q.aciklama ?? (q as any).description ?? ''
            ).trim(),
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
