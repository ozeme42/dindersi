'use client';

import { AtolyeGameView } from '@/components/games/atolye-game-view';
import { getKelimeAviAction } from '../actions';
import type { MiniGameQuestion } from '@/lib/types';

export default function KelimeAviOyunPage() {
    return (
        <AtolyeGameView
            initialTemplate="kelime-avi"
            gameTitle="Kelime Avı"
            gamePath="kelime-avi"
            defaultSubtitle="Harf Tablosunda Kavram Bulma"
            fetchQuestions={async ({ courseId, unitId, topicId, searchParams }) => {
                const topicName = searchParams.get('topicName') || searchParams.get('courseName') || 'Kelime Avı';

                const res = await getKelimeAviAction({ courseId, unitId, topicId });

                if (res.error || !res.concepts || res.concepts.length === 0) {
                    return {
                        questions: [],
                        topicTitle: topicName,
                        error: res.error || "Bu konu için Kavram ve Notlar Stüdyosu'nda kayıtlı kavram bulunamadı.",
                    };
                }

                // MiniGamePlayer'ın kelime-avi şablonu { cevap, ipucu } formatında alıyor.
                // Sadece kavram listesi olduğundan ipucu olarak boş string geçiyoruz.
                const formattedQuestions: MiniGameQuestion[] = res.concepts.map((concept, idx) => ({
                    id: `kelime-${idx + 1}`,
                    question: '', // kelime-avi şablonunda ipucu kullanılmıyor
                    options: [concept],
                    correctAnswerIndex: 0,
                }));

                return {
                    questions: formattedQuestions.slice(0, 20),
                    topicTitle: topicName,
                };
            }}
        />
    );
}
