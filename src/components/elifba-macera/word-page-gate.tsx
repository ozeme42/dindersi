'use client';

import React, { useState, useEffect, useMemo, useRef } from 'react';
import confetti from 'canvas-confetti';
import {
    AdventureItem,
    AdventureStage,
    playAdventureTone
} from '@/lib/elifba-adventure-data';
import { PhaseStepper, StageItemMedia } from '@/components/elifba-macera/stage-phases';
import {
    Volume2,
    ChevronLeft,
    Star,
    Unlock,
    ArrowRight,
    Headphones
} from 'lucide-react';
import { cn } from '@/lib/utils';

// Her kelime/harf en az bu kadar kez bulunmalı (tüm kelimeler tek sayfada)
const REQUIRED_FINDS = 3;

function shuffleArray<T>(arr: T[]): T[] {
    const copy = [...arr];
    for (let i = copy.length - 1; i > 0; i--) {
        const j = Math.floor(Math.random() * (i + 1));
        [copy[i], copy[j]] = [copy[j], copy[i]];
    }
    return copy;
}

function shuffleDifferent<T extends { id: string }>(items: T[]): T[] {
    if (items.length <= 1) return items;
    const originalKey = items.map(i => i.id).join('|');
    let next = shuffleArray(items);
    for (let attempt = 0; attempt < 6 && next.map(i => i.id).join('|') === originalKey; attempt++) {
        next = shuffleArray(items);
    }
    if (next.map(i => i.id).join('|') === originalKey) {
        next = [...next.slice(1), next[0]];
    }
    return next;
}

function buildTargetQueue(items: AdventureItem[]): string[] {
    const queue = items.flatMap(it =>
        Array.from({ length: REQUIRED_FINDS }, () => it.id)
    );
    const shuffled = shuffleArray(queue);
    // Mümkünse aynı kelimeyi art arda sormamaya çalış
    for (let i = 1; i < shuffled.length; i++) {
        if (shuffled[i] === shuffled[i - 1]) {
            const j = shuffled.findIndex((id, idx) => idx > i && id !== shuffled[i]);
            if (j !== -1) {
                [shuffled[i], shuffled[j]] = [shuffled[j], shuffled[i]];
            }
        }
    }
    return shuffled;
}

interface GateResult {
    stars: number;
    accuracy: number;
    correct: number;
    wrong: number;
}

export function WordPageGateView({
    stage,
    hasNextStage,
    soundEnabled,
    playAudio,
    onAddXp,
    onBackToMap,
    onGatePassed,
    onProceedNextStage,
    onOpenCertificate,
    onMascotMessage
}: {
    stage: AdventureStage;
    hasNextStage: boolean;
    soundEnabled: boolean;
    playAudio: (url: string, rate?: number) => void;
    onAddXp: (amount: number) => void;
    onBackToMap: () => void;
    onGatePassed: (stars: number, accuracy: number, xpEarned: number) => void;
    onProceedNextStage: () => void;
    onOpenCertificate: () => void;
    onMascotMessage: (msg: string) => void;
}) {
    const itemById = useMemo(
        () => new Map(stage.items.map(it => [it.id, it])),
        [stage.items]
    );

    const [phase, setPhase] = useState<'intro' | 'play' | 'finished'>('intro');
    const [pageOrder, setPageOrder] = useState<AdventureItem[]>([]);
    const [targetQueue, setTargetQueue] = useState<string[]>([]);
    const [queueIdx, setQueueIdx] = useState(0);
    const [foundCounts, setFoundCounts] = useState<Record<string, number>>({});
    const [correctCount, setCorrectCount] = useState(0);
    const [wrongCount, setWrongCount] = useState(0);
    const [combo, setCombo] = useState(0);
    const [feedback, setFeedback] = useState<'correct' | 'wrong' | null>(null);
    const [selectedWrongId, setSelectedWrongId] = useState<string | null>(null);
    const [lastFoundName, setLastFoundName] = useState<string | null>(null);
    const [result, setResult] = useState<GateResult | null>(null);
    const passedRef = useRef(false);
    const feedbackTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);

    // Aşama değişirse her şeyi sıfırla
    useEffect(() => {
        if (feedbackTimerRef.current) {
            clearTimeout(feedbackTimerRef.current);
            feedbackTimerRef.current = null;
        }
        setPhase('intro');
        setPageOrder([]);
        setTargetQueue([]);
        setQueueIdx(0);
        setFoundCounts({});
        setCorrectCount(0);
        setWrongCount(0);
        setCombo(0);
        setFeedback(null);
        setSelectedWrongId(null);
        setLastFoundName(null);
        setResult(null);
        passedRef.current = false;
    }, [stage.id]);

    useEffect(() => {
        return () => {
            if (feedbackTimerRef.current) clearTimeout(feedbackTimerRef.current);
        };
    }, []);

    const targetId = phase === 'play' ? targetQueue[queueIdx] : undefined;
    const targetItem = targetId ? itemById.get(targetId) : undefined;
    const targetFound = targetId ? foundCounts[targetId] || 0 : 0;

    const totalRequired = stage.items.length * REQUIRED_FINDS;
    const totalFound = useMemo(
        () => Object.values(foundCounts).reduce((sum, n) => sum + n, 0),
        [foundCounts]
    );

    // Hedef değişince sesi otomatik çal
    useEffect(() => {
        if (phase !== 'play' || !targetItem) return;
        const timer = setTimeout(() => {
            playAudio(targetItem.audSrc);
        }, 220);
        return () => clearTimeout(timer);
    }, [phase, queueIdx, targetItem, playAudio]);

    const handleStart = () => {
        if (stage.items.length === 0) return;
        setPageOrder(shuffleDifferent(stage.items));
        setTargetQueue(buildTargetQueue(stage.items));
        setQueueIdx(0);
        setFoundCounts({});
        setCorrectCount(0);
        setWrongCount(0);
        setCombo(0);
        setFeedback(null);
        setSelectedWrongId(null);
        setLastFoundName(null);
        setResult(null);
        passedRef.current = false;
        setPhase('play');
        if (soundEnabled) playAdventureTone('unlock');
        onMascotMessage(
            `Sayfa başladı! Sesi dinle ve doğru kelimeyi/harfi sayfada bul. Her kelimeyi en az ${REQUIRED_FINDS} kez bulmalısın! 🎧`
        );
    };

    const finishGate = (finalCorrect: number, finalWrong: number) => {
        if (passedRef.current) return;
        passedRef.current = true;

        const accuracy = Math.round(
            (finalCorrect / Math.max(1, finalCorrect + finalWrong)) * 100
        );
        const stars = finalWrong === 0 ? 3 : accuracy >= 90 ? 2 : 1;
        const xpEarned = Math.min(240, 25 + stage.items.length * 3 + stars * 20);

        setResult({ stars, accuracy, correct: finalCorrect, wrong: finalWrong });
        setPhase('finished');
        if (soundEnabled) playAdventureTone('fanfare');
        confetti({ particleCount: 130, spread: 95, origin: { y: 0.5 } });
        onGatePassed(stars, accuracy, xpEarned);
        onMascotMessage(
            `Muhteşemsin! Adım ${stage.id} içindeki tüm kelimeleri sayfada en az ${REQUIRED_FINDS} kez buldun ve adımı geçtin! 🎉`
        );
    };

    const handleCardTap = (item: AdventureItem) => {
        if (phase !== 'play' || feedback !== null || !targetItem) return;

        if (item.id === targetItem.id) {
            const currentFound = foundCounts[item.id] || 0;
            const nextFound = Math.min(REQUIRED_FINDS, currentFound + 1);
            const nextCombo = combo + 1;
            const nextCorrect = correctCount + 1;

            setFoundCounts(prev => ({ ...prev, [item.id]: nextFound }));
            setCorrectCount(nextCorrect);
            setCombo(nextCombo);
            setFeedback('correct');
            setSelectedWrongId(null);
            setLastFoundName(item.name);

            if (soundEnabled) playAdventureTone('correct', nextCombo);
            onAddXp(3);

            if (nextFound === REQUIRED_FINDS) {
                confetti({ particleCount: 22, spread: 45, origin: { y: 0.65 } });
            }

            const isLastTarget = queueIdx + 1 >= targetQueue.length;

            // Her doğru buluşta kelimelerin yeri değişsin
            if (!isLastTarget) {
                setPageOrder(prev => shuffleDifferent(prev));
            }

            if (feedbackTimerRef.current) clearTimeout(feedbackTimerRef.current);
            feedbackTimerRef.current = setTimeout(() => {
                setFeedback(null);
                if (!isLastTarget) {
                    setQueueIdx(q => q + 1);
                    setLastFoundName(null);
                } else {
                    finishGate(nextCorrect, wrongCount);
                }
            }, 520);
        } else {
            setWrongCount(prev => prev + 1);
            setCombo(0);
            setFeedback('wrong');
            setSelectedWrongId(item.id);
            setLastFoundName(null);
            if (soundEnabled) playAdventureTone('wrong');

            if (feedbackTimerRef.current) clearTimeout(feedbackTimerRef.current);
            feedbackTimerRef.current = setTimeout(() => {
                setFeedback(null);
                setSelectedWrongId(null);
                playAudio(targetItem.audSrc);
            }, 720);
        }
    };

    const manyItems = stage.items.length > 20;
    const gridClass = manyItems
        ? 'grid-cols-3 sm:grid-cols-5 md:grid-cols-6'
        : 'grid-cols-2 sm:grid-cols-4';

    return (
        <div className="w-full max-w-2xl lg:max-w-4xl mx-auto px-3 sm:px-4 pb-10">
            <PhaseStepper currentPhase="wordpage" />

            <div className="bg-white rounded-[1.75rem] sm:rounded-[2rem] border-[3px] sm:border-4 border-amber-300 shadow-[0_14px_40px_rgba(245,158,11,0.18)] p-3.5 sm:p-8 relative em-pop-in">
                {/* ── GİRİŞ EKRANI ── */}
                {phase === 'intro' && (
                    <div className="text-center space-y-4 sm:space-y-5">
                        <div className="flex items-center justify-between gap-2">
                            <button
                                type="button"
                                onClick={onBackToMap}
                                className="inline-flex items-center gap-1 px-2.5 sm:px-3 py-2 rounded-xl sm:rounded-2xl bg-slate-100 hover:bg-slate-200 text-slate-700 font-extrabold text-[11px] sm:text-xs border-2 border-b-4 border-slate-300 active:border-b-2 active:translate-y-[2px] transition-all cursor-pointer shrink-0"
                            >
                                <ChevronLeft className="w-4 h-4" />
                                <span>Harita</span>
                            </button>
                            <span className="px-2.5 sm:px-3 py-1 rounded-full bg-amber-100 text-amber-900 border border-amber-300 text-[10px] sm:text-xs font-black">
                                Adım {stage.id}: {stage.shortTitle}
                            </span>
                        </div>

                        <div className="w-16 h-16 sm:w-20 sm:h-20 mx-auto rounded-3xl bg-gradient-to-br from-amber-400 to-orange-500 text-white flex items-center justify-center text-3xl sm:text-4xl shadow-lg shadow-amber-200 em-bounce-soft">
                            📖
                        </div>

                        <div>
                            <h2 className="text-xl sm:text-3xl font-black text-slate-900 leading-tight">
                                🎯 Sayfada Bul: Adımı Geçme Kuralı
                            </h2>
                            <p className="text-xs sm:text-sm font-bold text-slate-600 mt-2 max-w-lg mx-auto leading-relaxed">
                                Adım {stage.id} içindeki <strong>{stage.items.length} kelime/harf</strong> tek
                                sayfada yer alıyor. Sesi dinle, sayfadaki doğru kelimeyi bul ve her kelimeyi en az{' '}
                                <strong>{REQUIRED_FINDS} kez</strong> yakala. Kelimeler her doğru buluşta sürekli
                                yer değiştirir!
                            </p>
                        </div>

                        <div className="grid grid-cols-2 sm:grid-cols-4 gap-2 max-w-xl mx-auto">
                            <div className="rounded-2xl bg-sky-50 border-2 border-sky-200 p-2.5 text-center">
                                <div className="text-lg">📄</div>
                                <div className="text-[11px] sm:text-xs font-black text-sky-900">
                                    Tek Sayfa
                                </div>
                            </div>
                            <div className="rounded-2xl bg-emerald-50 border-2 border-emerald-200 p-2.5 text-center">
                                <div className="text-lg">🔁</div>
                                <div className="text-[11px] sm:text-xs font-black text-emerald-900">
                                    Her Kelime {REQUIRED_FINDS} Kez
                                </div>
                            </div>
                            <div className="rounded-2xl bg-amber-50 border-2 border-amber-200 p-2.5 text-center">
                                <div className="text-lg">🔀</div>
                                <div className="text-[11px] sm:text-xs font-black text-amber-900">
                                    Sürekli Yer Değiştirir
                                </div>
                            </div>
                            <div className="rounded-2xl bg-purple-50 border-2 border-purple-200 p-2.5 text-center">
                                <div className="text-lg">🏆</div>
                                <div className="text-[11px] sm:text-xs font-black text-purple-900">
                                    Adım Geçişi
                                </div>
                            </div>
                        </div>

                        <button
                            type="button"
                            onClick={handleStart}
                            className="w-full max-w-md mx-auto py-4 px-5 rounded-2xl bg-gradient-to-r from-amber-500 via-orange-500 to-rose-500 hover:from-amber-400 hover:to-rose-400 text-white font-black text-sm sm:text-lg border-b-4 border-rose-800 active:border-b-0 active:translate-y-1 transition-all cursor-pointer shadow-xl flex items-center justify-center gap-2"
                        >
                            <Headphones className="w-5 h-5 sm:w-6 sm:h-6 shrink-0" />
                            <span>Sayfada Bulmaya Başla!</span>
                        </button>
                    </div>
                )}

                {/* ── OYUN EKRANI ── */}
                {phase === 'play' && targetItem && (
                    <>
                        {/* Üst HUD */}
                        <div className="flex flex-wrap items-center justify-between gap-2 mb-3 sm:mb-4">
                            <button
                                type="button"
                                onClick={onBackToMap}
                                className="inline-flex items-center gap-1 px-2.5 sm:px-3 py-2 sm:py-1.5 rounded-xl sm:rounded-2xl bg-slate-100 hover:bg-slate-200 text-slate-700 font-extrabold text-[11px] sm:text-xs border-2 border-b-4 border-slate-300 active:border-b-2 active:translate-y-[2px] transition-all cursor-pointer shrink-0"
                            >
                                <ChevronLeft className="w-4 h-4" />
                                <span>Çık</span>
                            </button>

                            <div className="flex items-center gap-1.5 sm:gap-2 flex-wrap justify-center">
                                <span className="px-2.5 sm:px-3 py-1 rounded-full bg-amber-100 text-amber-900 border border-amber-300 text-[11px] sm:text-xs font-black whitespace-nowrap">
                                    📄 Tek Sayfa
                                </span>
                                <span className="px-2.5 sm:px-3 py-1 rounded-full bg-emerald-100 text-emerald-800 border border-emerald-200 text-[11px] sm:text-xs font-black whitespace-nowrap">
                                    ✅ Bulunan: {totalFound}/{totalRequired}
                                </span>
                            </div>

                            <span className="px-2.5 sm:px-3 py-1 rounded-full bg-sky-50 text-sky-800 border border-sky-200 text-[11px] sm:text-xs font-black whitespace-nowrap">
                                {stage.items.length} Kelime
                            </span>
                        </div>

                        {/* Hedef Dinleme Paneli */}
                        <div className="bg-gradient-to-r from-amber-50 to-orange-50 border-2 border-amber-200 rounded-2xl p-3 sm:p-4 mb-3.5 sm:mb-4 text-center shadow-sm">
                            <div className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full bg-white border border-amber-200 text-amber-900 text-[10px] sm:text-xs font-black mb-2">
                                <Headphones className="w-3.5 h-3.5" />
                                <span>DİNLE & SAYFADA BUL</span>
                            </div>
                            <h2 className="text-base sm:text-xl font-black text-slate-900 leading-tight mb-2.5">
                                🎧 Okunan kelimeyi/harfi sayfada bul!
                            </h2>
                            <div className="flex flex-col sm:flex-row items-center justify-center gap-2">
                                <button
                                    type="button"
                                    onClick={() => playAudio(targetItem.audSrc)}
                                    className="inline-flex items-center justify-center gap-2 px-5 py-2.5 sm:py-3 rounded-2xl bg-gradient-to-r from-sky-500 to-indigo-600 hover:from-sky-400 hover:to-indigo-500 text-white font-black text-xs sm:text-sm border-b-4 border-indigo-800 active:border-b-0 active:translate-y-1 transition-all cursor-pointer shadow-md"
                                >
                                    <Volume2 className="w-5 h-5" />
                                    <span>Sesi Tekrar Dinle</span>
                                </button>
                                <div className="inline-flex items-center gap-1.5 bg-white px-3 py-2 rounded-2xl border-2 border-amber-200">
                                    <span className="text-[10px] sm:text-[11px] font-black text-slate-500 uppercase">
                                        Hedef:
                                    </span>
                                    {Array.from({ length: REQUIRED_FINDS }).map((_, i) => (
                                        <span
                                            key={i}
                                            className={cn(
                                                'w-4 h-4 rounded-full flex items-center justify-center text-[9px] font-black transition-all',
                                                i < targetFound
                                                    ? 'bg-emerald-500 text-white scale-110'
                                                    : 'bg-slate-200 border border-slate-300'
                                            )}
                                        >
                                            {i < targetFound ? '✓' : ''}
                                        </span>
                                    ))}
                                    <span className="text-[11px] sm:text-xs font-black text-amber-900 ml-0.5">
                                        {targetFound}/{REQUIRED_FINDS}
                                    </span>
                                </div>
                            </div>

                            {feedback && (
                                <div
                                    className={cn(
                                        'mt-2.5 rounded-xl px-3 py-2 text-[11px] sm:text-sm font-black border-2 animate-in fade-in',
                                        feedback === 'correct'
                                            ? 'bg-emerald-50 border-emerald-300 text-emerald-800'
                                            : 'bg-rose-50 border-rose-300 text-rose-800'
                                    )}
                                >
                                    {feedback === 'correct'
                                        ? `✅ Doğru! ${lastFoundName ? `"${lastFoundName}"` : ''} bulundu. Kelimelerin yeri değişti!`
                                        : '❌ Yanlış kelime. Sesi tekrar dinleyip doğrusunu bul!'}
                                </div>
                            )}
                        </div>

                        {/* Kelime Sayfası (Tüm kelimeler tek sayfada) */}
                        <div className="bg-gradient-to-b from-amber-50/60 via-white to-white rounded-[1.5rem] border-2 border-amber-100 p-2.5 sm:p-4 shadow-inner">
                            <div className={cn('grid gap-2 sm:gap-2.5', gridClass)}>
                                {pageOrder.map(item => {
                                    const count = foundCounts[item.id] || 0;
                                    const isDone = count >= REQUIRED_FINDS;
                                    const isWrongCard =
                                        feedback === 'wrong' && selectedWrongId === item.id;
                                    const isCorrectCard =
                                        feedback === 'correct' && targetId === item.id;

                                    return (
                                        <button
                                            key={item.id}
                                            type="button"
                                            disabled={feedback !== null}
                                            onClick={() => handleCardTap(item)}
                                            aria-label={`${item.name} — ${count}/${REQUIRED_FINDS}`}
                                            className={cn(
                                                'relative rounded-2xl border-2 border-b-4 bg-white p-1.5 sm:p-2 flex flex-col items-center justify-center gap-1 transition-all cursor-pointer active:scale-95 shadow-sm disabled:cursor-default',
                                                manyItems
                                                    ? 'min-h-[76px] sm:min-h-[92px]'
                                                    : 'min-h-[92px] sm:min-h-[112px]',
                                                isWrongCard
                                                    ? 'border-rose-500 bg-rose-50 animate-shake'
                                                    : isCorrectCard
                                                    ? 'border-emerald-500 bg-emerald-50 ring-4 ring-emerald-200 scale-[1.03]'
                                                    : isDone
                                                    ? 'border-emerald-300 bg-emerald-50/60'
                                                    : 'border-slate-200 hover:border-amber-400'
                                            )}
                                        >
                                            {isDone && (
                                                <span className="absolute top-1 right-1 w-4 h-4 sm:w-5 sm:h-5 rounded-full bg-emerald-500 text-white text-[9px] sm:text-[10px] flex items-center justify-center font-black shadow-sm">
                                                    ✓
                                                </span>
                                            )}

                                            <div
                                                className={cn(
                                                    'w-full flex items-center justify-center',
                                                    manyItems
                                                        ? 'h-10 sm:h-12'
                                                        : 'h-14 sm:h-16'
                                                )}
                                            >
                                                <StageItemMedia
                                                    src={item.imgSrc}
                                                    alt={item.name}
                                                    fallbackText={item.arabic || item.name}
                                                    className="max-h-full max-w-full object-contain"
                                                    textClassName={
                                                        manyItems
                                                            ? 'text-xl sm:text-2xl'
                                                            : 'text-2xl sm:text-3xl'
                                                    }
                                                />
                                            </div>

                                            <div className="flex items-center gap-0.5">
                                                {Array.from({ length: REQUIRED_FINDS }).map(
                                                    (_, i) => (
                                                        <span
                                                            key={i}
                                                            className={cn(
                                                                'w-1.5 h-1.5 rounded-full',
                                                                i < count
                                                                    ? 'bg-emerald-500'
                                                                    : 'bg-slate-200'
                                                            )}
                                                        />
                                                    )
                                                )}
                                            </div>
                                        </button>
                                    );
                                })}
                            </div>

                            <p className="mt-3 text-center text-[10px] sm:text-xs font-bold text-slate-500 leading-snug">
                                Tüm kelimeler tek sayfada! Her doğru dokunuşta kelimelerin yeri karışır.
                                Kutunun altındaki 3 nokta, o kelimeyi kaç kez bulduğunu gösterir.
                            </p>
                        </div>

                        {combo >= 2 && (
                            <div className="mt-3 flex justify-center">
                                <span className="inline-flex items-center gap-1 px-3 py-1 rounded-full bg-orange-100 border border-orange-200 text-orange-800 text-[11px] sm:text-xs font-black animate-pulse">
                                    🔥 {combo}x Seri
                                </span>
                            </div>
                        )}
                    </>
                )}

                {/* ── ADIM TAMAMLANDI (GEÇİŞ) ── */}
                {phase === 'finished' && result && (
                    <div className="text-center py-2 sm:py-4 space-y-5">
                        <div className="text-5xl sm:text-6xl em-bounce-soft">🏆</div>
                        <div>
                            <h2 className="text-xl sm:text-3xl font-black text-emerald-600 leading-tight">
                                Adım {stage.id} Tamamlandı!
                            </h2>
                            <p className="text-xs sm:text-sm font-bold text-slate-600 mt-1 max-w-md mx-auto leading-relaxed">
                                Tek sayfadaki tüm kelimeleri en az <strong>{REQUIRED_FINDS} kez</strong> buldun ve
                                adımı geçme kuralını tamamladın!
                            </p>
                        </div>

                        <div className="flex items-center justify-center gap-3 text-4xl sm:text-5xl">
                            {[1, 2, 3].map(starNum => (
                                <Star
                                    key={starNum}
                                    className={cn(
                                        'w-10 h-10 sm:w-11 sm:h-11 transition-all',
                                        starNum <= result.stars
                                            ? 'fill-amber-400 text-amber-500 drop-shadow-md scale-110'
                                            : 'text-slate-200 fill-slate-100'
                                    )}
                                />
                            ))}
                        </div>

                        <div className="grid grid-cols-3 gap-2 sm:gap-2.5 max-w-md mx-auto">
                            <div className="bg-emerald-50 border-2 border-emerald-200 rounded-2xl p-2.5 sm:p-3">
                                <div className="text-[10px] sm:text-[11px] font-bold text-emerald-700">
                                    Başarı
                                </div>
                                <div className="text-lg sm:text-xl font-black text-emerald-900">
                                    %{result.accuracy}
                                </div>
                            </div>
                            <div className="bg-amber-50 border-2 border-amber-200 rounded-2xl p-2.5 sm:p-3">
                                <div className="text-[10px] sm:text-[11px] font-bold text-amber-700">
                                    Doğru Bulma
                                </div>
                                <div className="text-lg sm:text-xl font-black text-amber-900">
                                    {result.correct}
                                </div>
                            </div>
                            <div className="bg-purple-50 border-2 border-purple-200 rounded-2xl p-2.5 sm:p-3">
                                <div className="text-[10px] sm:text-[11px] font-bold text-purple-700">
                                    Yeni Rozet
                                </div>
                                <div className="text-lg sm:text-xl font-black">{stage.badgeIcon}</div>
                            </div>
                        </div>

                        <div className="bg-gradient-to-r from-purple-50 to-indigo-50 border-2 border-purple-200 rounded-2xl p-3 max-w-md mx-auto text-[11px] sm:text-sm font-black text-purple-900 flex items-center justify-center gap-2 leading-snug">
                            <Unlock className="w-4 h-4 text-emerald-600 shrink-0" />
                            <span>
                                {hasNextStage
                                    ? `Diyanet Adım ${stage.id + 1} Kilidi Açıldı & "${stage.badgeName}" Rozeti Eklendi!`
                                    : "30 Diyanet Adımı'nın Tamamı Bitti! Sertifikan Hazır! 👑"}
                            </span>
                        </div>

                        <div className="flex flex-col sm:flex-row gap-3 max-w-md mx-auto pt-2">
                            {hasNextStage ? (
                                <button
                                    type="button"
                                    onClick={onProceedNextStage}
                                    className="flex-1 py-3.5 px-5 rounded-2xl bg-gradient-to-r from-emerald-500 to-teal-600 hover:from-emerald-400 hover:to-teal-500 text-white font-black text-sm sm:text-base border-b-4 border-emerald-800 active:border-b-0 active:translate-y-1 transition-all cursor-pointer shadow-lg flex items-center justify-center gap-2"
                                >
                                    <span>Sonraki Adıma Geç</span>
                                    <ArrowRight className="w-5 h-5 shrink-0" />
                                </button>
                            ) : (
                                <button
                                    type="button"
                                    onClick={onOpenCertificate}
                                    className="flex-1 py-3.5 px-5 rounded-2xl bg-gradient-to-r from-amber-500 to-orange-600 hover:from-amber-400 hover:to-orange-500 text-white font-black text-sm sm:text-base border-b-4 border-orange-800 active:border-b-0 active:translate-y-1 transition-all cursor-pointer shadow-lg flex items-center justify-center gap-2"
                                >
                                    <span>🎓 Sertifikamı Aç!</span>
                                </button>
                            )}
                            <button
                                type="button"
                                onClick={onBackToMap}
                                className="py-3.5 px-5 rounded-2xl bg-slate-100 hover:bg-slate-200 text-slate-700 font-black text-sm border-b-4 border-slate-300 active:border-b-0 active:translate-y-1 transition-all cursor-pointer"
                            >
                                🗺️ Harita
                            </button>
                        </div>
                    </div>
                )}
            </div>
        </div>
    );
}
