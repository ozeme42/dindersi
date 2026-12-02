'use client';

import React, { useState, useEffect, useRef, Suspense } from 'react';
import { useSearchParams } from 'next/navigation';
import Link from 'next/link';
import { ArrowLeft, RotateCcw, Loader2, Sparkles, Gamepad2, AlertCircle, BookOpen } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { Badge } from '@/components/ui/badge';
import { useAuth } from '@/context/auth-context';
import { getGameBackUrl } from '@/lib/game-navigation';
import { getGameTopicQuestions } from '@/app/oyunlar/actions/get-game-topic-questions';
import { MiniGamePlayer } from '@/components/lesson-viewer/players/mini-game-player';
import { GameStartScreen, GameStatusScreen } from '@/components/game-start-screen';
import type { MiniGameQuestion } from '@/lib/types';
import { cn } from '@/lib/utils';

export interface AtolyeGameViewProps {
  initialTemplate: string;
  gameTitle: string;
  gamePath: string;
  defaultSubtitle?: string;
  fetchQuestions?: (params: {
    courseId?: string;
    unitId?: string;
    topicId?: string;
    searchParams: URLSearchParams;
  }) => Promise<{
    questions: MiniGameQuestion[];
    topicTitle?: string;
    error?: string;
  }>;
}

function AtolyeGameViewContent({
  initialTemplate,
  gameTitle,
  gamePath,
  defaultSubtitle = 'Din Kültürü ve Ahlak Bilgisi',
  fetchQuestions
}: AtolyeGameViewProps) {
  const searchParams = useSearchParams();
  const { user } = useAuth();

  const courseId = searchParams.get('courseId') || undefined;
  const unitId = searchParams.get('unitId') || undefined;
  const topicId = searchParams.get('topicId') || undefined;

  const backUrl = getGameBackUrl({ user, searchParams });

  const [questions, setQuestions] = useState<MiniGameQuestion[]>([]);
  const [topicTitle, setTopicTitle] = useState<string>('');
  const [loading, setLoading] = useState<boolean>(true);
  const [error, setError] = useState<string | null>(null);
  const [refreshKey, setRefreshKey] = useState<number>(0);
  const [hasStarted, setHasStarted] = useState<boolean>(false);

  const fetchQuestionsRef = useRef(fetchQuestions);
  fetchQuestionsRef.current = fetchQuestions;

  useEffect(() => {
    let active = true;
    setLoading(true);
    setError(null);

    const promise = fetchQuestionsRef.current
      ? fetchQuestionsRef.current({
          courseId,
          unitId,
          topicId,
          searchParams: new URLSearchParams(searchParams.toString())
        })
      : getGameTopicQuestions({ courseId, unitId, topicId });

    promise
      .then((res) => {
        if (!active) return;
        if (res.error && (!res.questions || res.questions.length === 0)) {
          setError(res.error);
        } else if (!res.questions || res.questions.length === 0) {
          setError('Bu konu için kayıtlı içerik bulunamadı.');
        } else {
          setQuestions(res.questions || []);
          setTopicTitle(res.topicTitle || '');
        }
      })
      .catch((err) => {
        if (!active) return;
        setError(err.message || 'Sorular yüklenirken hata oluştu.');
      })
      .finally(() => {
        if (active) setLoading(false);
      });

    return () => {
      active = false;
    };
  }, [courseId, unitId, topicId, refreshKey, searchParams]);

  if (loading) {
    return <GameStatusScreen variant="loading" message="Etkinlik hazırlanıyor..." backUrl={backUrl} />;
  }

  if (error && questions.length === 0) {
    return (
      <GameStatusScreen
        variant="error"
        message={error}
        backUrl={backUrl}
        onRetry={() => setRefreshKey((k) => k + 1)}
      />
    );
  }

  if (!hasStarted) {
    return (
      <GameStartScreen
        title={gameTitle}
        subtitle={topicTitle || defaultSubtitle}
        description="Konu kavramları ve sorular hazırlandı. Etkinliği başlatmak için aşağıdaki butona dokunun."
        icon={<Gamepad2 className="w-8 h-8" />}
        backUrl={backUrl}
        stats={[
          { label: 'İçerik', value: `${questions.length} Soru` },
          { label: 'Mod', value: 'Etkileşimli' },
        ]}
        primaryActionLabel="Oyuna Başla"
        onStart={() => setHasStarted(true)}
      />
    );
  }

  return (
    <div className="flex flex-col w-full h-[100dvh] bg-slate-950 text-slate-100 overflow-hidden select-none">
      <main className="flex-1 w-full relative overflow-hidden bg-gradient-to-b from-slate-950 via-slate-900 to-slate-950 flex flex-col">
        <MiniGamePlayer
          step={{
            id: `game-${gamePath}`,
            type: 'miniGame',
            title: topicTitle ? `${topicTitle} - ${gameTitle}` : gameTitle,
            gameTemplate: initialTemplate,
            questions: questions,
            timeLimit: 30
          }}
          isSmartboard={true}
          isStandalone={true}
          backUrl={backUrl}
          topicTitle={topicTitle || defaultSubtitle}
          className="flex-1 w-full rounded-none border-0"
        />
      </main>
    </div>
  );
}

export function AtolyeGameView(props: AtolyeGameViewProps) {
  return (
    <Suspense fallback={<GameStatusScreen variant="loading" message="Etkinlik hazırlanıyor..." />}>
      <AtolyeGameViewContent {...props} />
    </Suspense>
  );
}
