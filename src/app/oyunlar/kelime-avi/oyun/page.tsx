'use client';

import { useState, useEffect, useCallback, Suspense, useRef } from 'react';
import Link from 'next/link';
import { useSearchParams } from 'next/navigation';
import { getKelimeAviAction, submitKelimeAviScoreAction } from '../actions';
import { Button } from '@/components/ui/button';
import { Badge } from '@/components/ui/badge';
import {
  Loader2,
  Gamepad2,
  AlertCircle,
  RotateCcw,
  ArrowLeft,
  BookOpen,
  Maximize2,
  Minimize2,
  ChevronUp,
  ChevronDown,
  User,
  Users,
} from 'lucide-react';
import { cn } from '@/lib/utils';
import { useAuth } from '@/context/auth-context';
import { useToast } from '@/hooks/use-toast';
import { GameEndScreen } from '@/components/game-end-screen';
import { KelimeAviBoard } from '@/components/games/kelime-avi-board';
import { db } from '@/lib/firebase';
import { collection, serverTimestamp, writeBatch, doc, increment } from 'firebase/firestore';
import { getGameBackUrl } from '@/lib/game-navigation';

function WordSearchGame() {
  const { user } = useAuth();
  const { toast } = useToast();
  const searchParams = useSearchParams();
  const containerRef = useRef<HTMLDivElement>(null);

  const [gameState, setGameState] = useState<'loading' | 'playing' | 'error'>('loading');
  const [concepts, setConcepts] = useState<string[]>([]);
  const [error, setError] = useState<string | null>(null);
  const [gameKey, setGameKey] = useState(0);
  const [gameMode, setGameMode] = useState<'solo' | 'takim'>('solo');
  const [isFullscreen, setIsFullscreen] = useState(false);
  const [isHeaderHidden, setIsHeaderHidden] = useState(false);
  const [isSaving, setIsSaving] = useState(false);
  const [isScoreSaved, setIsScoreSaved] = useState(false);

  const mode = searchParams.get('mode');
  const topicId = searchParams.get('topicId');
  const isMission = mode === 'mission';
  const topicName =
    searchParams.get('topicName') || searchParams.get('courseName') || 'Kelime Avı';
  const gameContext = `Kelime Avı - ${searchParams.get('courseName')} > ${searchParams.get('topicName')}`;
  const backUrl = getGameBackUrl({ user, searchParams, defaultBackUrl: '/oyunlar/kelime-avi' });

  const fetchGameData = useCallback(async () => {
    setGameState('loading');
    setError(null);
    const params = {
      courseId: searchParams.get('courseId') || undefined,
      unitId: searchParams.get('unitId') || undefined,
      topicId: searchParams.get('topicId') || undefined,
    };
    const result = await getKelimeAviAction(params);
    if (result.error || !result.concepts || result.concepts.length === 0) {
      setError(result.error || 'Kelime bulunamadı.');
      setGameState('error');
    } else {
      setConcepts(result.concepts);
      setIsScoreSaved(false);
      setGameState('playing');
    }
  }, [searchParams]);

  useEffect(() => {
    fetchGameData();
  }, [fetchGameData]);

  useEffect(() => {
    const onFsChange = () => setIsFullscreen(!!document.fullscreenElement);
    document.addEventListener('fullscreenchange', onFsChange);
    return () => document.removeEventListener('fullscreenchange', onFsChange);
  }, []);

  const toggleFullscreen = async () => {
    try {
      if (!document.fullscreenElement) {
        if (containerRef.current?.requestFullscreen) {
          await containerRef.current.requestFullscreen();
        }
      } else {
        await document.exitFullscreen();
      }
    } catch (err) {
      console.error('Tam ekran hatası:', err);
    }
  };

  const handleRestart = () => {
    setIsScoreSaved(false);
    setGameKey((k) => k + 1);
    fetchGameData();
  };

  const saveScore = async (score: number, isAllWordsFound: boolean) => {
    if (!user || isSaving || isScoreSaved) return;
    setIsSaving(true);
    try {
      if (isMission && topicId) {
        const batch = writeBatch(db);
        const eventRef = doc(collection(db, 'scoreEvents'));
        batch.set(eventRef, {
          userId: user.uid,
          points: score,
          context: topicId,
          gameType: 'kelime-avi',
          timestamp: serverTimestamp(),
          isMission: true,
          completed: isAllWordsFound,
        });

        const userRef = doc(db, 'users', user.uid);
        batch.update(userRef, {
          score: increment(score),
        });

        await batch.commit();

        if (isAllWordsFound) {
          toast({
            title: 'Görev Başarılı!',
            description: 'Tüm kelimeleri buldun ve puanın kaydedildi.',
            className: 'bg-green-600 text-white',
          });
        } else {
          toast({
            title: 'Puan Kaydedildi',
            description: 'Ancak görev tamamlanmadı.',
            className: 'bg-yellow-600 text-white',
          });
        }
      } else {
        await submitKelimeAviScoreAction(user.uid, score, gameContext);
      }
      setIsScoreSaved(true);
    } catch (err) {
      console.error(err);
      toast({ title: 'Hata', description: 'Puan kaydedilemedi.', variant: 'destructive' });
    } finally {
      setIsSaving(false);
    }
  };

  return (
    <div
      ref={containerRef}
      className="relative flex flex-col w-full h-[100dvh] bg-slate-950 text-slate-100 overflow-hidden select-none"
    >
      {/* Tek Satırlı Kompakt Üst Çubuk (Gizlenebilir) */}
      {!isHeaderHidden ? (
        <header className="flex items-center justify-between gap-2 px-2.5 sm:px-3.5 py-1.5 bg-slate-900/95 border-b border-white/10 shrink-0 z-30 min-h-[44px]">
          {/* Sol: Geri + Başlık + Konu */}
          <div className="flex items-center gap-1.5 sm:gap-2.5 min-w-0 flex-1">
            <Link
              href={backUrl}
              className="flex items-center gap-1 px-2.5 py-1 rounded-lg bg-white/5 hover:bg-white/10 active:scale-95 border border-white/10 text-xs font-semibold text-slate-300 hover:text-white transition-all shrink-0 h-8"
              title="Geri Dön"
            >
              <ArrowLeft className="w-3.5 h-3.5" />
              <span className="hidden sm:inline">Geri</span>
            </Link>

            <div className="flex items-center gap-1.5 sm:gap-2 min-w-0">
              <span className="text-base sm:text-lg shrink-0 leading-none">🔎</span>
              <span className="font-bold text-white text-xs sm:text-sm tracking-wide truncate">
                Kelime Avı
              </span>
              {concepts.length > 0 && (
                <Badge
                  variant="outline"
                  className="hidden sm:inline-flex text-[11px] bg-amber-500/10 text-amber-300 border-amber-500/25 font-semibold px-1.5 py-0 h-5 shrink-0"
                >
                  {Math.min(concepts.length, 12)} Kavram
                </Badge>
              )}
              {topicName && (
                <Badge
                  variant="outline"
                  className="hidden lg:inline-flex items-center gap-1 bg-white/5 text-slate-300 border-white/10 text-[11px] font-medium px-2 py-0 h-5 max-w-[280px] xl:max-w-[380px] truncate shrink"
                  title={topicName}
                >
                  <BookOpen className="w-3 h-3 text-amber-400 shrink-0" />
                  <span className="truncate">{topicName}</span>
                </Badge>
              )}
            </div>
          </div>

          {/* Sağ: Mod + Yenile + Tam Ekran + Gizle */}
          <div className="flex items-center gap-1.5 shrink-0">
            <div className="flex items-center bg-slate-950/80 p-0.5 rounded-lg border border-white/10 text-xs h-8">
              <button
                type="button"
                onClick={() => setGameMode('solo')}
                className={cn(
                  'flex items-center gap-1 px-2 h-full rounded-md font-bold transition-all cursor-pointer',
                  gameMode === 'solo'
                    ? 'bg-amber-500 text-slate-950 shadow-xs'
                    : 'text-slate-400 hover:text-white'
                )}
                title="Tek Kişilik Oyun Modu"
              >
                <User className="w-3.5 h-3.5" />
                <span className="hidden md:inline">Tek</span>
              </button>
              <button
                type="button"
                onClick={() => setGameMode('takim')}
                className={cn(
                  'flex items-center gap-1 px-2 h-full rounded-md font-bold transition-all cursor-pointer',
                  gameMode === 'takim'
                    ? 'bg-indigo-600 text-white shadow-xs'
                    : 'text-slate-400 hover:text-white'
                )}
                title="Takımlı Oyun Modu"
              >
                <Users className="w-3.5 h-3.5" />
                <span className="hidden md:inline">Takım</span>
              </button>
            </div>

            <button
              type="button"
              onClick={handleRestart}
              disabled={gameState === 'loading'}
              className="flex items-center justify-center w-8 h-8 rounded-lg bg-white/5 hover:bg-white/10 border border-white/10 text-slate-300 hover:text-white transition-all cursor-pointer disabled:opacity-50"
              title="Oyunu Yeniden Başlat"
            >
              <RotateCcw
                className={cn('w-3.5 h-3.5 text-cyan-400', gameState === 'loading' && 'animate-spin')}
              />
            </button>

            <button
              type="button"
              onClick={toggleFullscreen}
              className="flex items-center gap-1.5 h-8 px-2.5 rounded-lg bg-gradient-to-r from-emerald-600 to-teal-600 hover:from-emerald-500 hover:to-teal-500 text-white font-bold text-xs shadow-sm transition-all cursor-pointer"
              title={isFullscreen ? 'Tam Ekrandan Çık' : 'Tam Ekran Yap'}
            >
              {isFullscreen ? (
                <Minimize2 className="w-3.5 h-3.5" />
              ) : (
                <Maximize2 className="w-3.5 h-3.5" />
              )}
              <span className="hidden md:inline">{isFullscreen ? 'Küçült' : 'Tam Ekran'}</span>
            </button>

            <button
              type="button"
              onClick={() => setIsHeaderHidden(true)}
              className="flex items-center justify-center w-8 h-8 rounded-lg bg-white/5 hover:bg-white/10 border border-white/10 text-slate-400 hover:text-white transition-all cursor-pointer"
              title="Üst Çubuğu Gizle"
            >
              <ChevronUp className="w-4 h-4" />
            </button>
          </div>
        </header>
      ) : (
        <button
          type="button"
          onClick={() => setIsHeaderHidden(false)}
          className="absolute top-0 left-1/2 -translate-x-1/2 z-40 px-3 py-0.5 rounded-b-xl bg-slate-900/90 hover:bg-slate-800 border border-t-0 border-white/20 text-[11px] font-bold text-amber-300 shadow-lg flex items-center gap-1 backdrop-blur-md transition-all cursor-pointer"
          title="Üst Menüyü Göster"
        >
          <Gamepad2 className="w-3 h-3" />
          <span>Oyun Menüsü</span>
          <ChevronDown className="w-3 h-3" />
        </button>
      )}

      {/* Ana Oyun Alanı */}
      <main className="flex-1 min-h-0 flex flex-col overflow-hidden">
        {gameState === 'loading' ? (
          <div className="flex flex-col items-center justify-center flex-1 gap-4 text-center p-6 bg-[radial-gradient(ellipse_at_top,#24544a_0%,#163830_55%,#0e231e_100%)]">
            <div className="relative">
              <div className="w-16 h-16 rounded-2xl bg-amber-500/15 border border-amber-400/35 flex items-center justify-center animate-pulse">
                <Gamepad2 className="w-8 h-8 text-amber-400" />
              </div>
              <Loader2 className="w-6 h-6 text-amber-400 animate-spin absolute -top-1 -right-1" />
            </div>
            <div className="space-y-1">
              <h2 className="text-lg font-bold text-white tracking-wide">Oyun Hazırlanıyor...</h2>
              <p className="text-xs sm:text-sm text-emerald-200/80 max-w-sm">
                Kavramlar harf tablosuna yerleştiriliyor.
              </p>
            </div>
          </div>
        ) : gameState === 'error' ? (
          <div className="flex flex-col items-center justify-center flex-1 gap-4 text-center p-6 bg-[radial-gradient(ellipse_at_top,#24544a_0%,#163830_55%,#0e231e_100%)]">
            <div className="w-16 h-16 rounded-2xl bg-rose-500/15 border border-rose-400/35 flex items-center justify-center text-rose-400">
              <AlertCircle className="w-8 h-8" />
            </div>
            <div className="space-y-1 max-w-md">
              <h2 className="text-lg font-bold text-white tracking-wide">Kavramlar Yüklenemedi</h2>
              <p className="text-xs sm:text-sm text-rose-300">{error}</p>
            </div>
            <div className="flex items-center gap-3 mt-2">
              <Button
                variant="outline"
                onClick={handleRestart}
                className="gap-2 bg-white/10 border-white/15 hover:bg-white/20 text-white"
              >
                <RotateCcw className="w-4 h-4" />
                Tekrar Dene
              </Button>
              <Link href={backUrl}>
                <Button className="bg-amber-600 hover:bg-amber-500 text-white">Geri Dön</Button>
              </Link>
            </div>
          </div>
        ) : (
          <KelimeAviBoard
            key={`ka-${gameKey}`}
            words={concepts}
            title={topicName}
            gameMode={gameMode}
            onRequestNewRound={handleRestart}
            renderEndScreen={({ score, isAllFound, onRestart }) => (
              <div className="w-full max-w-xl mx-auto animate-in zoom-in-95 duration-300">
                <GameEndScreen
                  score={score}
                  onSave={user ? () => saveScore(score, isAllFound) : undefined}
                  isSaving={isSaving}
                  scoreSaved={isScoreSaved}
                  onRestart={onRestart}
                  backUrl={backUrl}
                  isSuccess={isAllFound}
                  isMission={isMission}
                  customMessage={
                    isMission
                      ? isAllFound
                        ? 'Tebrikler! Tüm kelimeleri bularak görevi başarıyla tamamladın.'
                        : 'Maalesef tüm kelimeleri bulamadın. Görevi geçmek için tüm kelimeleri bulmalısın.'
                      : undefined
                  }
                />
              </div>
            )}
          />
        )}
      </main>
    </div>
  );
}

export default function Page() {
  return (
    <Suspense
      fallback={
        <div className="flex min-h-[100dvh] w-full items-center justify-center bg-slate-950">
          <Loader2 className="h-12 w-12 animate-spin text-amber-500" />
        </div>
      }
    >
      <WordSearchGame />
    </Suspense>
  );
}
