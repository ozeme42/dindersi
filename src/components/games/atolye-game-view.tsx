'use client';

import React, { useState, useEffect, useRef, useMemo, useCallback, Suspense } from 'react';
import { useSearchParams, useRouter } from 'next/navigation';
import { Gamepad2, Target, ListTodo } from 'lucide-react';
import { useAuth } from '@/context/auth-context';
import { useToast } from '@/hooks/use-toast';
import { getGameBackUrl } from '@/lib/game-navigation';
import { isStudentGameUser } from '@/lib/game-role';
import { getGameTopicQuestions } from '@/app/oyunlar/actions/get-game-topic-questions';
import { submitAtolyeGameScoreAction } from '@/app/oyunlar/actions/submit-atolye-score';
import { recordGameMasteryAction } from '@/app/student/ustalik/actions';
import { checkAndAwardMillionaireBadge } from '@/app/oyunlar/milyoner-yarismasi/actions';
import { MiniGamePlayer } from '@/components/lesson-viewer/players/mini-game-player';
import { GameStartScreen, GameStatusScreen } from '@/components/game-start-screen';
import { GameEndScreen } from '@/components/game-end-screen';
import {
  evaluateAtolyeMissionResult,
  getMissionStepBySlug,
  getMissionStepIndex,
  parseActiveMissionSteps,
  type AtolyeCompletedPayload,
} from '@/lib/mission-steps';
import type { MiniGameQuestion } from '@/lib/types';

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
  const router = useRouter();
  const { user } = useAuth();
  const { toast } = useToast();

  const courseId = searchParams.get('courseId') || undefined;
  const unitId = searchParams.get('unitId') || undefined;
  const topicId = searchParams.get('topicId') || undefined;
  const courseName = searchParams.get('courseName') || '';
  const unitName = searchParams.get('unitName') || '';
  const topicNameParam = searchParams.get('topicName') || '';
  const isMission = searchParams.get('mode') === 'mission';
  const isEmbedded = searchParams.get('embedded') === 'true';
  const autoStart = searchParams.get('autoStart') === 'true';
  const isStudent = isStudentGameUser(user);

  const backUrl = getGameBackUrl({ user, searchParams });
  const missionStepInfo = useMemo(() => getMissionStepBySlug(gamePath), [gamePath]);
  const missionStepIdx = useMemo(() => getMissionStepIndex(gamePath, searchParams), [gamePath, searchParams]);
  const activeMissionSteps = useMemo(() => parseActiveMissionSteps(searchParams), [searchParams]);

  const [questions, setQuestions] = useState<MiniGameQuestion[]>([]);
  const [topicTitle, setTopicTitle] = useState<string>('');
  const [loading, setLoading] = useState<boolean>(true);
  const [error, setError] = useState<string | null>(null);
  const [refreshKey, setRefreshKey] = useState<number>(0);
  const [playNonce, setPlayNonce] = useState<number>(0);
  const [hasStarted, setHasStarted] = useState<boolean>(() => isEmbedded && autoStart);

  const [completedPayload, setCompletedPayload] = useState<AtolyeCompletedPayload | null>(null);
  const [isSaving, setIsSaving] = useState<boolean>(false);
  const [isScoreSaved, setIsScoreSaved] = useState<boolean>(false);

  const fetchQuestionsRef = useRef(fetchQuestions);
  fetchQuestionsRef.current = fetchQuestions;

  useEffect(() => {
    let active = true;
    setLoading(true);
    setError(null);
    setCompletedPayload(null);
    setIsScoreSaved(false);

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

  const handleGameCompleted = useCallback((payload: AtolyeCompletedPayload) => {
    // Öğretmen/misafir serbest modda oyun-atolyesi'nin kendi podyum/tekrar ekranı kalır;
    // Öğrenci (görev modu dahil) bireysel sonuçları için GameEndScreen açılır.
    if (!isMission && (!isStudent || payload.isTeam)) {
      return;
    }

    if (typeof document !== 'undefined' && document.fullscreenElement) {
      document.exitFullscreen().catch(() => {});
    }

    setCompletedPayload(payload);
    setIsScoreSaved(false);
  }, [isMission, isStudent]);

  const handleRestartGame = useCallback(() => {
    setCompletedPayload(null);
    setIsScoreSaved(false);
    setPlayNonce((n) => n + 1);
  }, []);

  const missionEvaluation = useMemo(() => {
    if (!completedPayload) return { passed: false, message: '' };
    return evaluateAtolyeMissionResult({ gamePath, payload: completedPayload });
  }, [completedPayload, gamePath]);

  const displayScore = useMemo(() => {
    if (!completedPayload) return 0;
    const raw = Math.max(0, Math.round(completedPayload.score || 0));
    const cap =
      gamePath === 'milyoner-yarismasi'
        ? 1000
        : gamePath === 'cumle-olusturma' || gamePath === 'bil-bakalim' || gamePath === 'acik-uclu-cevapla'
          ? 250
          : gamePath === 'hedefi-vur'
            ? 200
            : 300;
    return Math.min(raw, cap);
  }, [completedPayload, gamePath]);

  const rawTopicContext = topicNameParam || topicTitle || 'Genel';
  const isUnitKarmaContext =
    (topicId === 'all' || rawTopicContext === 'Karma') && Boolean(unitName || unitId);
  const contextTopicLabel = isUnitKarmaContext
    ? `${unitName || unitId} • ${rawTopicContext}`
    : rawTopicContext;
  const gameContext = `${gameTitle} - ${courseName || defaultSubtitle} > ${contextTopicLabel}`;

  const handleSaveScore = useCallback(async (): Promise<boolean> => {
    if (!completedPayload) return false;
    if (isScoreSaved) return true;
    if (isSaving) return false;
    if (!user) {
      router.push(backUrl);
      return true;
    }

    setIsSaving(true);
    try {
      const targetContext = isMission && topicId ? topicId : gameContext;
      const result = await submitAtolyeGameScoreAction(
        user.uid,
        displayScore,
        targetContext,
        gamePath,
        isMission
          ? { isMission: true, completed: missionEvaluation.passed }
          : undefined
      );

      if (!result.success) {
        toast({
          title: 'Hata',
          description: result.error || 'Puan kaydedilemedi.',
          variant: 'destructive',
        });
        return false;
      }

      if (isMission) {
        if (missionEvaluation.passed) {
          toast({
            title: 'Görev Başarılı!',
            description: result.limitReached
              ? 'Etkinlik XP limitine ulaşıldı; görev tamamlandı.'
              : `${result.awardedPoints ?? displayScore} XP kaydedildi ve sonraki adımın kilidi açıldı.`,
            className: 'bg-green-600 text-white',
          });
        } else {
          toast({
            title: 'Puan Kaydedildi',
            description: 'Ancak görev şartı henüz tamamlanmadı.',
            className: 'bg-yellow-600 text-white',
          });
        }
      } else {
        toast({
          title: 'Başarılı!',
          description: `${result.awardedPoints ?? displayScore} XP profiline kaydedildi.`,
        });
      }

      try {
        await recordGameMasteryAction({
          userId: user.uid,
          gamePath,
          topicId,
          topicTitle: rawTopicContext,
          courseId,
          courseName,
          unitId,
          unitName,
          correctCount: completedPayload.correctCount,
          totalCount: completedPayload.totalCount,
          score: displayScore,
          missedItems: completedPayload.missedItems,
        });
      } catch (masteryError) {
        console.warn('Ustalık kaydı uyarısı:', masteryError);
      }

      if (gamePath === 'milyoner-yarismasi' && displayScore >= 1000) {
        checkAndAwardMillionaireBadge(user.uid).catch((e) =>
          console.warn('Milyoner rozeti verme uyarısı:', e)
        );
      }

      setIsScoreSaved(true);
      return true;
    } catch (err) {
      console.error('Atolye skor kayıt hatası:', err);
      toast({
        title: 'Hata',
        description: 'Puan kaydedilirken bir hata oluştu.',
        variant: 'destructive',
      });
      return false;
    } finally {
      setIsSaving(false);
    }
  }, [
    completedPayload,
    isSaving,
    isScoreSaved,
    user,
    router,
    backUrl,
    isMission,
    topicId,
    rawTopicContext,
    courseId,
    courseName,
    unitId,
    unitName,
    gameContext,
    displayScore,
    gamePath,
    missionEvaluation.passed,
    toast,
  ]);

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
    const startQuestionCount = isMission
      ? Math.min(
          questions.length,
          initialTemplate === 'dogru-yanlis-zinciri'
            ? 20
            : initialTemplate === 'eslestir' || initialTemplate === 'eslesen-ciftler' || initialTemplate === 'hedefi-vur' || initialTemplate === 'bil-bakalim' || initialTemplate === 'milyoner' || initialTemplate === 'dogru-kapi'
              ? 10
              : initialTemplate === 'cumle-kurma'
                ? 6
                : 8
        )
      : questions.length;

    return (
      <GameStartScreen
        title={gameTitle}
        subtitle={topicTitle || topicNameParam || defaultSubtitle}
        description={
          isMission && missionStepInfo
            ? `${missionStepIdx >= 0 ? `Adım ${missionStepIdx + 1}/${activeMissionSteps.length} (${missionStepInfo.phase})` : 'Görev Yolculuğu'} • ${missionStepInfo.thresholdRule}.`
            : 'Konu kavramları ve sorular hazırlandı. Etkinliği başlatmak için aşağıdaki butona dokunun.'
        }
        icon={isMission ? <ListTodo className="w-8 h-8" /> : <Gamepad2 className="w-8 h-8" />}
        accentGradient={isMission ? 'from-violet-500 to-purple-600' : 'from-sky-500 to-indigo-600'}
        backUrl={backUrl}
        isMission={isMission}
        stats={
          isMission && missionStepInfo
            ? [
                { label: 'İçerik', value: `${startQuestionCount} Öğe` },
                { label: 'Hedef', value: missionStepInfo.thresholdRule, icon: <Target className="w-4 h-4" /> },
              ]
            : [
                { label: 'İçerik', value: `${questions.length} Soru` },
                { label: 'Mod', value: 'Etkileşimli' },
              ]
        }
        primaryActionLabel={isMission ? 'Görevi Başlat' : 'Oyuna Başla'}
        onStart={() => setHasStarted(true)}
      />
    );
  }

  if (completedPayload) {
    return (
      <GameEndScreen
        score={displayScore}
        onSave={user && isStudent ? handleSaveScore : undefined}
        isSaving={isSaving}
        scoreSaved={isScoreSaved}
        onRestart={handleRestartGame}
        backUrl={backUrl}
        isSuccess={
          isMission
            ? missionEvaluation.passed
            : gamePath === 'milyoner-yarismasi'
              ? displayScore > 0
              : !completedPayload.outOfLives && completedPayload.correctCount > 0
        }
        successThreshold={gamePath === 'milyoner-yarismasi' ? 1000 : undefined}
        isMission={isMission}
        customMessage={
          isMission
            ? missionEvaluation.message
            : gamePath === 'milyoner-yarismasi'
              ? `10 basamaklı yarışmada ${completedPayload.correctCount} soruyu doğru bilerek ${displayScore} XP kazandın!`
              : `Toplam ${completedPayload.totalCount} bölümden ${completedPayload.correctCount} tanesini başarıyla tamamladın!`
        }
        reviewItems={completedPayload.missedItems}
        reviewTitle={
          isMission
            ? missionEvaluation.passed
              ? 'Öğrendiklerini Pekiştir'
              : 'Kaçırdıklarını Tekrar Et'
            : 'Öğrendiklerini Pekiştir'
        }
        reviewHint={
          isMission
            ? missionEvaluation.passed
              ? 'Bu kavramların tanımlarını kısa bir kez daha okuyarak öğrendiklerini kalıcı hale getir.'
              : 'Bu kavramların tanımlarını tekrar et, ardından görevi yeniden dene.'
            : 'Bu kavramların tanımlarını tekrar okuyarak bilgini pekiştir.'
        }
      />
    );
  }

  return (
    <div className="flex flex-col w-full h-[100dvh] bg-slate-950 text-slate-100 overflow-hidden select-none">
      <main className="flex-1 w-full relative overflow-hidden bg-gradient-to-b from-slate-950 via-slate-900 to-slate-950 flex flex-col">
        <MiniGamePlayer
          key={`atolye-${gamePath}-${playNonce}`}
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
          isEmbeddedSlide={isEmbedded}
          hideHeaderOnMobile={isEmbedded}
          isMission={isMission}
          missionGoalText={missionStepInfo?.thresholdRule}
          onGameCompleted={handleGameCompleted}
          backUrl={isEmbedded ? undefined : backUrl}
          topicTitle={topicTitle || topicNameParam || defaultSubtitle}
          className="flex-1 w-full rounded-none border-0"
        />
      </main>
    </div>
  );
}

export function AtolyeGameView(props: AtolyeGameViewProps) {
  return (
    <Suspense
      fallback={
        <div className="min-h-[100dvh] w-full bg-gradient-to-b from-[#eff6ff] via-[#f7faff] to-[#eef2ff] flex flex-col items-center justify-center p-4 text-center font-sans">
          <div className="rounded-3xl bg-white border-2 border-slate-200/90 border-b-[5px] border-b-slate-300/80 shadow-lg px-8 py-7 flex flex-col items-center gap-3">
            <div className="h-10 w-10 rounded-full border-4 border-sky-200 border-t-sky-500 animate-spin" />
            <p className="text-sm sm:text-base font-bold text-slate-700">
              Etkinlik hazırlanıyor...
            </p>
          </div>
        </div>
      }
    >
      <AtolyeGameViewContent {...props} />
    </Suspense>
  );
}
