'use client';

import React, { useState, useEffect, useMemo, useCallback } from 'react';
import confetti from 'canvas-confetti';
import {
    ADVENTURE_STAGES,
    AdventureStage,
    AdventureItem,
    AdventureMiniRound,
    playAdventureTone
} from '@/lib/elifba-adventure-data';
import {
    Volume2,
    ChevronLeft,
    ChevronRight,
    CheckCircle2,
    Gamepad2,
    Trophy,
    Heart,
    Flame,
    RotateCcw,
    Lightbulb,
    FastForward,
    BookOpen,
    ArrowRight,
    Lock,
    Unlock,
    Star,
    AlertCircle,
    Headphones,
    Check,
    X
} from 'lucide-react';
import { cn } from '@/lib/utils';

// ─────────────────────────────────────────────────────────────────────────────
// ORTAK YARDIMCI BİLEŞENLER
// ─────────────────────────────────────────────────────────────────────────────

export function StageItemMedia({
    src,
    alt,
    fallbackText,
    className,
    textClassName
}: {
    src?: string;
    alt: string;
    fallbackText?: string;
    className?: string;
    textClassName?: string;
}) {
    const [hasError, setHasError] = useState(false);

    useEffect(() => {
        setHasError(false);
    }, [src]);

    if (!src || hasError) {
        return (
            <div
                className={cn(
                    'font-bold font-serif select-none flex items-center justify-center text-sky-900',
                    textClassName
                )}
                dir="rtl"
            >
                {fallbackText || alt}
            </div>
        );
    }

    return (
        <img
            src={src}
            alt={alt}
            onError={() => setHasError(true)}
            className={cn('select-none pointer-events-none', className)}
        />
    );
}

function PhaseStepper({ currentPhase }: { currentPhase: 'learn' | 'reinforce' | 'exam' }) {
    const steps = [
        { id: 'learn', label: '1. Keşfet & Tekrar', shortLabel: 'Keşfet', icon: '📖' },
        { id: 'reinforce', label: '2. Pekiştirme', shortLabel: 'Oyun', icon: '🎮' },
        { id: 'exam', label: '3. Ustalık Sınavı', shortLabel: 'Sınav', icon: '🏆' }
    ] as const;

    const currentIdx = steps.findIndex(s => s.id === currentPhase);

    return (
        <div className="w-full max-w-2xl mx-auto mb-3 sm:mb-4">
            <div className="grid grid-cols-3 gap-1 sm:gap-2 bg-white/90 backdrop-blur-sm p-1 sm:p-1.5 rounded-2xl border-2 border-slate-200/80 shadow-[0_4px_14px_rgba(15,23,42,0.06)]">
                {steps.map((step, idx) => {
                    const isActive = step.id === currentPhase;
                    const isPast = idx < currentIdx;

                    return (
                        <div
                            key={step.id}
                            className={cn(
                                'flex items-center justify-center gap-1 sm:gap-1.5 py-2 px-1.5 sm:px-2 rounded-xl text-[11px] sm:text-sm font-black transition-all leading-tight text-center',
                                isActive
                                    ? 'bg-gradient-to-r from-sky-500 to-indigo-600 text-white shadow-md ring-2 ring-white scale-[1.02]'
                                    : isPast
                                    ? 'bg-emerald-50 text-emerald-700 border border-emerald-200'
                                    : 'text-slate-400'
                            )}
                        >
                            <span className="shrink-0">{isPast ? '✅' : step.icon}</span>
                            <span className="hidden sm:inline truncate">{step.label}</span>
                            <span className="sm:hidden truncate">{step.shortLabel}</span>
                        </div>
                    );
                })}
            </div>
        </div>
    );
}

function MiniRoundBar({
    miniRounds,
    activeRoundIndex,
    completedRounds,
    teacherFreeMode,
    onSelectRound
}: {
    miniRounds: AdventureMiniRound[];
    activeRoundIndex: number;
    completedRounds: number[];
    teacherFreeMode: boolean;
    onSelectRound?: (roundIdx: number) => void;
}) {
    if (miniRounds.length <= 1) return null;

    const maxUnlockedRound = Math.min(
        miniRounds.length,
        Math.max(1, (completedRounds.length > 0 ? Math.max(...completedRounds) : 0) + 1)
    );

    return (
        <div className="w-full max-w-2xl mx-auto mb-3 sm:mb-4 bg-white/90 backdrop-blur-sm rounded-2xl border-2 border-sky-200/80 p-2.5 shadow-[0_4px_14px_rgba(2,132,199,0.08)]">
            <div className="flex items-center justify-between gap-2 text-[10px] sm:text-[11px] font-black text-slate-600 mb-2 px-1">
                <span className="truncate">🎯 Mini Turlar</span>
                <span className="text-emerald-700 shrink-0">
                    {completedRounds.length} / {miniRounds.length} Tur Bitti
                </span>
            </div>
            <div className="no-scrollbar flex items-center gap-1.5 overflow-x-auto pb-0.5">
                {miniRounds.map(mr => {
                    const isDone = completedRounds.includes(mr.roundIndex);
                    const isCurrent = mr.roundIndex === activeRoundIndex;
                    const isUnlocked = teacherFreeMode || isDone || mr.roundIndex <= maxUnlockedRound;

                    return (
                        <button
                            key={mr.roundIndex}
                            type="button"
                            disabled={!isUnlocked || !onSelectRound}
                            onClick={() => onSelectRound?.(mr.roundIndex)}
                            title={mr.title}
                            className={cn(
                                'px-3 py-2 rounded-xl text-[11px] sm:text-xs font-black border-2 transition-all shrink-0 flex items-center gap-1 active:scale-95',
                                isCurrent
                                    ? 'bg-sky-600 text-white border-sky-700 shadow-sm scale-[1.03] cursor-pointer'
                                    : isDone
                                    ? 'bg-emerald-50 text-emerald-800 border-emerald-300 hover:bg-emerald-100 cursor-pointer'
                                    : isUnlocked
                                    ? 'bg-white text-slate-700 border-slate-200 hover:border-sky-300 cursor-pointer'
                                    : 'bg-slate-100 text-slate-400 border-slate-200 opacity-70 cursor-not-allowed'
                            )}
                        >
                            <span>{isDone ? '✅' : isUnlocked ? '📘' : '🔒'}</span>
                            <span>Tur {mr.roundIndex}</span>
                        </button>
                    );
                })}
            </div>
        </div>
    );
}

// Çeldirici havuzu oluşturucu (aynı aşamadan veya komşu aşamalardan benzersiz seçenekler)
function buildDistractorPool(
    target: AdventureItem,
    stage: AdventureStage,
    count: number = 3
): AdventureItem[] {
    let pool = stage.items.filter(
        it => it.id !== target.id && it.imgSrc !== target.imgSrc && it.name !== target.name
    );

    if (pool.length < count) {
        const sameIsland = ADVENTURE_STAGES.filter(s => s.islandId === stage.islandId);
        for (const st of sameIsland) {
            for (const it of st.items) {
                if (
                    it.id !== target.id &&
                    it.imgSrc !== target.imgSrc &&
                    !pool.some(p => p.id === it.id || p.imgSrc === it.imgSrc)
                ) {
                    pool.push(it);
                }
            }
        }
    }

    if (pool.length < count) {
        for (const st of ADVENTURE_STAGES) {
            for (const it of st.items) {
                if (
                    it.id !== target.id &&
                    it.imgSrc !== target.imgSrc &&
                    !pool.some(p => p.id === it.id || p.imgSrc === it.imgSrc)
                ) {
                    pool.push(it);
                }
            }
        }
    }

    return pool.sort(() => Math.random() - 0.5).slice(0, count);
}

// Önceki aşamalardan aralıklı tekrar (Spaced Repetition) öğeleri çek
function getReviewItems(stage: AdventureStage, maxCount: number = 2): AdventureItem[] {
    if (!stage.reviewPoolIds || stage.reviewPoolIds.length === 0) return [];
    const pool: AdventureItem[] = [];
    for (const prevId of stage.reviewPoolIds) {
        const prevStage = ADVENTURE_STAGES.find(s => s.id === prevId);
        if (prevStage) {
            pool.push(...prevStage.items);
        }
    }
    return pool.sort(() => Math.random() - 0.5).slice(0, maxCount);
}

// ─────────────────────────────────────────────────────────────────────────────
// FAZ 1: KEŞFET & BOL TEKRAR (MİNİ TUR DESTEKLİ)
// ─────────────────────────────────────────────────────────────────────────────

export function LearnPhaseView({
    stage,
    roundIndex = 1,
    completedRounds = [],
    soundEnabled,
    teacherFreeMode,
    playAudio,
    onAddXp,
    onBackToMap,
    onSelectRound,
    onCompleteLearn,
    onSkipToExam,
    onMascotMessage
}: {
    stage: AdventureStage;
    roundIndex?: number;
    completedRounds?: number[];
    soundEnabled: boolean;
    teacherFreeMode: boolean;
    playAudio: (url: string, rate?: number) => void;
    onAddXp: (amount: number) => void;
    onBackToMap: () => void;
    onSelectRound?: (r: number) => void;
    onCompleteLearn: (roundIdx: number) => void;
    onSkipToExam?: () => void;
    onMascotMessage: (msg: string) => void;
}) {
    const activeRound =
        stage.miniRounds.find(mr => mr.roundIndex === roundIndex) ||
        stage.miniRounds[0] || {
            roundIndex: 1,
            title: stage.shortTitle,
            items: stage.items
        };

    const items = activeRound.items;
    const [cardIdx, setCardIdx] = useState(0);
    const [repeats, setRepeats] = useState<Record<string, number>>({});
    const [slowRate, setSlowRate] = useState(false);
    const [repeatCooldown, setRepeatCooldown] = useState(false);

    const currentItem = items[cardIdx] || items[0];
    const reqRepeats = stage.requiredRepeats;
    const currentCount = currentItem ? repeats[currentItem.id] || 0 : 0;

    // Aşama veya mini tur değiştiğinde sıfırla
    useEffect(() => {
        setCardIdx(0);
        setRepeats({});
        setRepeatCooldown(false);
    }, [stage.id, activeRound.roundIndex]);

    useEffect(() => {
        setRepeatCooldown(false);
    }, [cardIdx]);

    // Kart açıldığında sesi otomatik çal
    useEffect(() => {
        if (currentItem) {
            const timer = setTimeout(() => {
                playAudio(currentItem.audSrc, slowRate ? 0.75 : 1.0);
            }, 220);
            return () => clearTimeout(timer);
        }
    }, [cardIdx, stage.id, activeRound.roundIndex, currentItem, playAudio, slowRate]);

    const completedCount = useMemo(() => {
        return items.filter(it => (repeats[it.id] || 0) >= reqRepeats).length;
    }, [items, repeats, reqRepeats]);

    const allCompleted = items.length > 0 && completedCount === items.length;
    const allRoundsDone =
        stage.miniRounds.length <= 1 || completedRounds.length >= stage.miniRounds.length;

    const repeatStepHints = [
        '1. Dikkatle dinle ve harfe/kelimeye bak',
        '2. Yüksek sesle tekrar et',
        '3. Çıkış yerine dikkat ederek tane tane söyle',
        '4. Akıcı şekilde tekrar et',
        '5. Son ustalık tekrarı!'
    ];
    const currentStepHint = repeatStepHints[Math.min(currentCount, repeatStepHints.length - 1)];

    const handleRepeatTap = () => {
        if (!currentItem || repeatCooldown) return;
        setRepeatCooldown(true);
        setTimeout(() => setRepeatCooldown(false), 850);

        if (soundEnabled) playAdventureTone('pop');
        playAudio(currentItem.audSrc, slowRate ? 0.75 : 1.0);

        const nextCount = currentCount + 1;
        setRepeats(prev => ({ ...prev, [currentItem.id]: nextCount }));

        if (nextCount <= reqRepeats) {
            onAddXp(5);
        }

        if (nextCount === reqRepeats) {
            if (soundEnabled) playAdventureTone('correct', 1);
            onMascotMessage(`Harika! "${currentItem.name}" için ${reqRepeats} tekrarı tamamladın! 🌟`);

            if (cardIdx < items.length - 1) {
                setTimeout(() => {
                    setCardIdx(prev => Math.min(items.length - 1, prev + 1));
                }, 650);
            } else if (completedCount + 1 === items.length) {
                confetti({ particleCount: 55, spread: 70, origin: { y: 0.65 } });
                onMascotMessage(
                    stage.miniRounds.length > 1
                        ? `Süper! ${activeRound.roundIndex}. turun kartlarını ${reqRepeats}'er kez tekrar ettin. Şimdi çok aşamalı pekiştirme oyunlarına geç! 🎮`
                        : `Süper! Tüm kartları ${reqRepeats}'er kez tekrar ederek öğrendin. Şimdi Pekiştirme Oyunlarına geçebilirsin! 🎮`
                );
            }
        }
    };

    if (!currentItem) return null;

    return (
        <div className="w-full max-w-2xl mx-auto px-3 sm:px-4 pb-10">
            <PhaseStepper currentPhase="learn" />

            <MiniRoundBar
                miniRounds={stage.miniRounds}
                activeRoundIndex={activeRound.roundIndex}
                completedRounds={completedRounds}
                teacherFreeMode={teacherFreeMode}
                onSelectRound={onSelectRound}
            />

            <div className="bg-white rounded-[1.75rem] sm:rounded-[2rem] border-[3px] sm:border-4 border-sky-200 shadow-[0_14px_40px_rgba(2,132,199,0.14)] p-3.5 sm:p-8 relative overflow-hidden em-pop-in">
                {/* Üst Bilgi Satırı */}
                <div className="flex flex-wrap items-center justify-between gap-2 mb-4 sm:mb-5">
                    <button
                        type="button"
                        onClick={onBackToMap}
                        className="inline-flex items-center gap-1 px-2.5 sm:px-3.5 py-2 rounded-xl sm:rounded-2xl bg-slate-100 hover:bg-slate-200 text-slate-700 font-extrabold text-[11px] sm:text-xs border-2 border-b-4 border-slate-300 active:border-b-2 active:translate-y-[2px] transition-all cursor-pointer shrink-0"
                    >
                        <ChevronLeft className="w-4 h-4" />
                        <span>Harita</span>
                    </button>

                    <div className="order-3 w-full flex items-center justify-center gap-1.5 sm:order-none sm:w-auto">
                        <span className="px-2.5 sm:px-3 py-1 rounded-full bg-sky-100 text-sky-800 border border-sky-200 text-[11px] sm:text-xs font-black whitespace-nowrap">
                            Kart {cardIdx + 1} / {items.length}
                        </span>
                        <span className="px-2.5 sm:px-3 py-1 rounded-full bg-emerald-100 text-emerald-800 border border-emerald-200 text-[11px] sm:text-xs font-black whitespace-nowrap">
                            ✅ {completedCount}/{items.length}
                        </span>
                    </div>

                    <button
                        type="button"
                        onClick={() => {
                            const nextSlow = !slowRate;
                            setSlowRate(nextSlow);
                            playAudio(currentItem.audSrc, nextSlow ? 0.75 : 1.0);
                        }}
                        className={cn(
                            'inline-flex items-center gap-1 px-2.5 sm:px-3 py-2 sm:py-1.5 rounded-xl sm:rounded-2xl text-[11px] sm:text-xs font-black border-2 transition-all cursor-pointer shrink-0 active:scale-95',
                            slowRate
                                ? 'bg-amber-100 border-amber-400 text-amber-900 shadow-sm'
                                : 'bg-slate-50 border-slate-200 text-slate-600 hover:bg-slate-100'
                        )}
                        title="Harfin çıkışını tane tane dinlemek için yavaşlat"
                    >
                        <span>🐢</span>
                        <span>{slowRate ? '0.75x' : 'Normal'}</span>
                    </button>
                </div>

                {/* Başlık & Açıklama */}
                <div className="text-center mb-4 sm:mb-5">
                    <div className="inline-flex items-center gap-1.5 max-w-full px-2.5 sm:px-3 py-1 rounded-xl sm:rounded-full bg-indigo-50 border border-indigo-200 text-indigo-700 text-[10px] sm:text-[11px] font-black uppercase tracking-wide mb-1.5 leading-snug">
                        <BookOpen className="w-3.5 h-3.5 shrink-0" />
                        <span className="break-words">
                            Adım {stage.id}: {stage.shortTitle}
                            {stage.miniRounds.length > 1
                                ? ` • ${activeRound.roundIndex}. Tur (${activeRound.title})`
                                : ''}
                        </span>
                    </div>
                    <h2 className="text-lg sm:text-2xl font-black text-slate-900 leading-tight">
                        Dinle, Bak ve {reqRepeats} Kez Sesli Tekrar Et!
                    </h2>
                </div>

                {/* IŞILTILI KART ALANI (SAF BEYAZ ZEMİN - %100 NET KONTRAST) */}
                <div className="bg-gradient-to-b from-sky-50/70 via-white to-white rounded-[1.5rem] sm:rounded-3xl border-[3px] border-sky-200 p-3.5 sm:p-7 shadow-inner flex flex-col items-center relative overflow-hidden">
                    <span className="pointer-events-none absolute -top-10 -right-10 w-32 h-32 rounded-full bg-sky-100/60 blur-2xl" />
                    {/* Tekrar İlerleme Küreleri */}
                    <div className="relative flex items-center flex-wrap justify-center gap-2 mb-4 bg-white px-4 py-1.5 rounded-full border border-slate-200 shadow-sm">
                        <span className="text-[10px] sm:text-[11px] font-extrabold text-slate-500 uppercase tracking-wide mr-1">
                            Tekrar:
                        </span>
                        {Array.from({ length: reqRepeats }).map((_, i) => {
                            const filled = i < currentCount;
                            return (
                                <div
                                    key={i}
                                    className={cn(
                                        'w-4 h-4 sm:w-[18px] sm:h-[18px] rounded-full transition-all duration-300 flex items-center justify-center text-[10px]',
                                        filled
                                            ? 'bg-gradient-to-br from-emerald-400 to-green-600 text-white scale-110 shadow-sm shadow-emerald-400/50'
                                            : 'bg-slate-200 border border-slate-300'
                                    )}
                                >
                                    {filled ? '✓' : ''}
                                </div>
                            );
                        })}
                        {currentCount >= reqRepeats && (
                            <span className="text-xs font-black text-emerald-600 ml-1">Tamam!</span>
                        )}
                    </div>

                    {/* Saf Beyaz Görsel Kutusu */}
                    <button
                        type="button"
                        onClick={() => playAudio(currentItem.audSrc, slowRate ? 0.75 : 1.0)}
                        className="relative w-full max-w-[230px] h-36 sm:w-64 sm:h-44 bg-white rounded-[1.35rem] sm:rounded-3xl border-[3px] border-sky-100 shadow-[0_10px_26px_rgba(2,132,199,0.12)] flex items-center justify-center p-4 hover:scale-[1.03] active:scale-95 transition-transform cursor-pointer group"
                        title="Dinlemek için karta dokun"
                    >
                        <StageItemMedia
                            src={currentItem.imgSrc}
                            alt={currentItem.name}
                            fallbackText={currentItem.arabic || currentItem.name}
                            className="max-h-full max-w-full object-contain"
                            textClassName="text-5xl sm:text-6xl"
                        />
                        <div className="absolute bottom-2 right-2 w-9 h-9 rounded-full bg-sky-100 text-sky-600 flex items-center justify-center opacity-90 group-hover:opacity-100 transition-opacity shadow-sm">
                            <Volume2 className="w-4 h-4" />
                        </div>
                    </button>

                    {/* Okunuş Adı */}
                    <div className="relative mt-3.5 sm:mt-4 text-center">
                        <div className="text-lg sm:text-2xl font-black text-sky-900 tracking-tight">
                            {currentItem.name}
                        </div>
                    </div>

                    {/* Öğrenme / Mahreç İpucu */}
                    {currentItem.tip && (
                        <div className="relative mt-3 w-full max-w-md bg-amber-50/90 border-2 border-amber-200 rounded-2xl px-3.5 sm:px-4 py-2.5 flex items-start gap-2.5 text-left">
                            <Lightbulb className="w-5 h-5 text-amber-500 shrink-0 mt-0.5" />
                            <p className="text-[11px] sm:text-sm font-bold text-amber-950 leading-snug">
                                {currentItem.tip}
                            </p>
                        </div>
                    )}

                    {/* Ses & Tekrar Butonları */}
                    <div className="relative flex flex-col sm:flex-row items-stretch sm:items-center justify-center gap-2.5 sm:gap-3 mt-5 w-full">
                        <button
                            type="button"
                            onClick={() => playAudio(currentItem.audSrc, slowRate ? 0.75 : 1.0)}
                            className="inline-flex items-center justify-center gap-2 px-5 py-3 rounded-2xl bg-sky-500 hover:bg-sky-400 text-white font-black text-sm border-b-4 border-sky-700 active:border-b-0 active:translate-y-1 transition-all cursor-pointer shadow-md shrink-0"
                        >
                            <Volume2 className="w-5 h-5" />
                            <span>Sesi Dinle</span>
                        </button>

                        <button
                            type="button"
                            onClick={handleRepeatTap}
                            disabled={repeatCooldown}
                            className={cn(
                                'inline-flex items-center justify-center gap-2 px-5 sm:px-6 py-3 rounded-2xl font-black text-sm border-b-4 active:border-b-0 active:translate-y-1 transition-all cursor-pointer shadow-md disabled:opacity-75 disabled:cursor-wait leading-snug',
                                currentCount >= reqRepeats
                                    ? 'bg-emerald-500 hover:bg-emerald-400 text-white border-emerald-700'
                                    : 'bg-gradient-to-r from-amber-400 to-orange-500 hover:from-amber-300 hover:to-orange-400 text-slate-950 border-orange-700 animate-pulse'
                            )}
                        >
                            <span>{repeatCooldown ? '🔊 Dinleniyor...' : '🗣️ Dinledim & Tekrar Ettim'}</span>
                            <span className="bg-black/15 px-2 py-0.5 rounded-full text-xs font-black shrink-0">
                                {currentCount}/{reqRepeats}
                            </span>
                        </button>
                    </div>
                    {currentCount < reqRepeats && (
                        <p className="relative mt-2.5 text-[10px] sm:text-[11px] font-extrabold text-sky-700/80 text-center">
                            {currentStepHint}
                        </p>
                    )}
                </div>

                {/* Kart Geçiş & Küçük Önizleme Çubuğu */}
                <div className="flex items-center justify-between gap-2 mt-4 sm:mt-5">
                    <button
                        type="button"
                        disabled={cardIdx === 0}
                        onClick={() => {
                            if (soundEnabled) playAdventureTone('click');
                            setCardIdx(prev => Math.max(0, prev - 1));
                        }}
                        className="p-2.5 rounded-xl sm:rounded-2xl bg-slate-100 hover:bg-slate-200 disabled:opacity-40 text-slate-700 border-2 border-b-4 border-slate-300 active:border-b-2 transition-all cursor-pointer shrink-0"
                    >
                        <ChevronLeft className="w-5 h-5" />
                    </button>

                    <div className="no-scrollbar flex items-center gap-1.5 overflow-x-auto py-1 px-1 flex-1 min-w-0 sm:justify-center">
                        {items.map((it, idx) => {
                            const isDone = (repeats[it.id] || 0) >= reqRepeats;
                            const isActive = idx === cardIdx;
                            return (
                                <button
                                    key={it.id}
                                    type="button"
                                    onClick={() => {
                                        if (soundEnabled) playAdventureTone('click');
                                        setCardIdx(idx);
                                    }}
                                    className={cn(
                                        'min-w-[38px] h-9 px-2 rounded-xl font-black text-xs border-2 transition-all cursor-pointer flex items-center justify-center gap-1 shrink-0 active:scale-95',
                                        isActive
                                            ? 'bg-sky-600 text-white border-sky-700 scale-105 shadow-sm'
                                            : isDone
                                            ? 'bg-emerald-100 text-emerald-800 border-emerald-300'
                                            : 'bg-slate-50 text-slate-600 border-slate-200 hover:bg-slate-100'
                                    )}
                                >
                                    <span>{idx + 1}</span>
                                    {isDone && <span className="text-[10px]">✓</span>}
                                </button>
                            );
                        })}
                    </div>

                    <button
                        type="button"
                        disabled={cardIdx >= items.length - 1}
                        onClick={() => {
                            if (soundEnabled) playAdventureTone('click');
                            setCardIdx(prev => Math.min(items.length - 1, prev + 1));
                        }}
                        className="p-2.5 rounded-xl sm:rounded-2xl bg-sky-100 hover:bg-sky-200 disabled:opacity-40 text-sky-800 border-2 border-b-4 border-sky-300 active:border-b-2 transition-all cursor-pointer shrink-0"
                    >
                        <ChevronRight className="w-5 h-5" />
                    </button>
                </div>

                {/* Faz 2 Geçiş Butonu */}
                <div className="mt-5 sm:mt-6 pt-4 sm:pt-5 border-t-2 border-slate-100 space-y-2.5">
                    <button
                        type="button"
                        disabled={!allCompleted && !teacherFreeMode}
                        onClick={() => {
                            if (soundEnabled) playAdventureTone('unlock');
                            onCompleteLearn(activeRound.roundIndex);
                        }}
                        className={cn(
                            'w-full py-3.5 sm:py-4 px-4 sm:px-6 rounded-2xl font-black text-sm sm:text-lg flex items-center justify-center gap-2 transition-all leading-snug text-center',
                            allCompleted || teacherFreeMode
                                ? 'bg-gradient-to-r from-emerald-500 via-teal-500 to-green-600 hover:from-emerald-400 hover:to-green-500 text-white border-b-4 border-emerald-800 active:border-b-0 active:translate-y-1 cursor-pointer shadow-lg shadow-emerald-200'
                                : 'bg-slate-200 text-slate-500 border-b-4 border-slate-300 cursor-not-allowed'
                        )}
                    >
                        {allCompleted ? (
                            <>
                                <Gamepad2 className="w-5 h-5 sm:w-6 sm:h-6 shrink-0" />
                                <span>
                                    🚀 {stage.miniRounds.length > 1 ? `Tur ${activeRound.roundIndex}` : 'Harika!'} Pekiştirme Oyununa Geç
                                </span>
                            </>
                        ) : teacherFreeMode ? (
                            <>
                                <FastForward className="w-5 h-5 shrink-0" />
                                <span>Öğretmen Modu: Tur {activeRound.roundIndex} Pekiştirme Oyununa Geç</span>
                            </>
                        ) : (
                            <>
                                <Lock className="w-5 h-5 shrink-0" />
                                <span>
                                    Kilidi Açmak İçin Kalan {items.length - completedCount} Kartı Tekrar Et
                                </span>
                            </>
                        )}
                    </button>

                    {(allRoundsDone || teacherFreeMode) && onSkipToExam && (
                        <button
                            type="button"
                            onClick={() => {
                                if (soundEnabled) playAdventureTone('click');
                                onSkipToExam();
                            }}
                            className="w-full py-3 px-4 rounded-2xl bg-amber-50 hover:bg-amber-100 text-amber-900 border-2 border-amber-300 font-black text-[11px] sm:text-sm flex items-center justify-center gap-2 cursor-pointer transition-all active:scale-[0.99] leading-snug"
                        >
                            <Trophy className="w-4 h-4 text-amber-600 shrink-0" />
                            <span>Doğrudan Adım {stage.id} Ustalık Sınavına Geç</span>
                        </button>
                    )}
                </div>
            </div>
        </div>
    );
}

// ─────────────────────────────────────────────────────────────────────────────
// FAZ 2: PEKİŞTİRME MİNİ OYUNLARI (3 FARKLI FORMAT + HATA TEKRAR KUYRUĞU)
// ─────────────────────────────────────────────────────────────────────────────

interface PracticeDrillQuestion {
    target: AdventureItem;
    options: AdventureItem[];
    isReview: boolean;
    isRetry?: boolean;
}

interface PracticeTfQuestion {
    uid: string;
    card: AdventureItem;
    playedItem: AdventureItem;
    isMatch: boolean;
    isRetry?: boolean;
}

function buildTfQuestionForCard(
    card: AdventureItem,
    stage: AdventureStage,
    forceMatch?: boolean,
    isRetry: boolean = false
): PracticeTfQuestion {
    const distractors = buildDistractorPool(card, stage, 3);
    const shouldMatch = forceMatch !== undefined ? forceMatch : Math.random() >= 0.48;
    if (shouldMatch || distractors.length === 0) {
        return {
            uid: `${card.id}_${Math.random().toString(36).slice(2, 7)}`,
            card,
            playedItem: card,
            isMatch: true,
            isRetry
        };
    }
    return {
        uid: `${card.id}_${Math.random().toString(36).slice(2, 7)}`,
        card,
        playedItem: distractors[0],
        isMatch: false,
        isRetry
    };
}

export function ReinforcePhaseView({
    stage,
    roundIndex = 1,
    completedRounds = [],
    teacherFreeMode,
    soundEnabled,
    playAudio,
    onAddXp,
    onBackToMap,
    onBackToLearn,
    onSelectRound,
    onCompleteRound,
    onNextRound,
    onProceedToExam,
    onMascotMessage
}: {
    stage: AdventureStage;
    roundIndex?: number;
    completedRounds?: number[];
    teacherFreeMode: boolean;
    soundEnabled: boolean;
    playAudio: (url: string, rate?: number) => void;
    onAddXp: (amount: number) => void;
    onBackToMap: () => void;
    onBackToLearn: () => void;
    onSelectRound?: (r: number) => void;
    onCompleteRound: (roundIdx: number) => void;
    onNextRound: (nextRoundIdx: number) => void;
    onProceedToExam: () => void;
    onMascotMessage: (msg: string) => void;
}) {
    const activeRound =
        stage.miniRounds.find(mr => mr.roundIndex === roundIndex) ||
        stage.miniRounds[0] || {
            roundIndex: 1,
            title: stage.shortTitle,
            items: stage.items
        };

    const roundItems = activeRound.items;
    const isTextMatch = stage.hasExactReading && stage.curriculumId !== 'dualar';
    const hasMatchRound = stage.curriculumId !== 'dualar' && roundItems.length >= 3;
    const hasTfRound = stage.items.length >= 2 && roundItems.length >= 1;

    const initialSubRound: 'match' | 'tf' | 'audio' = hasMatchRound
        ? 'match'
        : hasTfRound
        ? 'tf'
        : 'audio';

    const [subRound, setSubRound] = useState<'match' | 'tf' | 'audio' | 'done'>(initialSubRound);

    // ── Format 1: Eşleştirme (Okunuş Metni veya Ses Balonu) ──
    const matchItems = useMemo(() => {
        return [...roundItems].sort(() => Math.random() - 0.5).slice(0, 4);
    }, [stage.id, activeRound.roundIndex, roundItems]);

    const shuffledRight = useMemo(() => {
        return [...matchItems].sort(() => Math.random() - 0.5);
    }, [matchItems]);

    const [selectedImgId, setSelectedImgId] = useState<string | null>(null);
    const [selectedNameId, setSelectedNameId] = useState<string | null>(null);
    const [matchedIds, setMatchedIds] = useState<string[]>([]);
    const [wrongPair, setWrongPair] = useState<[string, string] | null>(null);
    const [matchCombo, setMatchCombo] = useState(0);

    // ── Format 2: Doğru / Yanlış (Ses-Kart Kontrolü + Hata Tekrar Kuyruğu) ──
    const initialTfQueue = useMemo<PracticeTfQuestion[]>(() => {
        const shuffled = [...roundItems].sort(() => Math.random() - 0.5);
        return shuffled.map((card, i) => buildTfQuestionForCard(card, stage, i % 2 === 0, false));
    }, [stage, activeRound.roundIndex, roundItems]);

    const [tfQueue, setTfQueue] = useState<PracticeTfQuestion[]>(initialTfQueue);
    const [tfIdx, setTfIdx] = useState(0);
    const [tfChoice, setTfChoice] = useState<boolean | null>(null);
    const [tfFeedback, setTfFeedback] = useState<'correct' | 'wrong' | null>(null);
    const [tfCombo, setTfCombo] = useState(0);
    const retriedTfIdsRef = React.useRef<Set<string>>(new Set());

    // ── Format 3: Sesli Av & Hafıza Tekrarı (+ Hata Tekrar Kuyruğu) ──
    const initialDrillQueue: PracticeDrillQuestion[] = useMemo(() => {
        const list: PracticeDrillQuestion[] = [];
        const baseShuffled = [...roundItems].sort(() => Math.random() - 0.5);
        baseShuffled.forEach(item => {
            const distractors = buildDistractorPool(item, stage, 3);
            const options = [item, ...distractors].sort(() => Math.random() - 0.5);
            list.push({ target: item, options, isReview: false });
        });

        // Önceki mini turlardan veya önceki adımlardan aralıklı hatırlama soruları
        if (activeRound.roundIndex > 1) {
            const prevRoundItems = stage.miniRounds
                .filter(mr => mr.roundIndex < activeRound.roundIndex)
                .flatMap(mr => mr.items);
            if (prevRoundItems.length > 0) {
                const pickedRev = [...prevRoundItems].sort(() => Math.random() - 0.5).slice(0, 2);
                pickedRev.forEach(rev => {
                    const distractors = buildDistractorPool(rev, stage, 3);
                    const options = [rev, ...distractors].sort(() => Math.random() - 0.5);
                    list.push({ target: rev, options, isReview: true });
                });
            }
        } else {
            const reviews = getReviewItems(stage, 2);
            reviews.forEach(rev => {
                const distractors = buildDistractorPool(rev, stage, 3);
                const options = [rev, ...distractors].sort(() => Math.random() - 0.5);
                list.push({ target: rev, options, isReview: true });
            });
        }

        return list;
    }, [stage, activeRound.roundIndex, roundItems]);

    const [drillQueue, setDrillQueue] = useState<PracticeDrillQuestion[]>(initialDrillQueue);
    const [drillIdx, setDrillIdx] = useState(0);
    const [drillWrongIds, setDrillWrongIds] = useState<string[]>([]);
    const [drillSuccessId, setDrillSuccessId] = useState<string | null>(null);
    const [drillHint, setDrillHint] = useState<string | null>(null);
    const [drillCombo, setDrillCombo] = useState(0);
    const retriedDrillIdsRef = React.useRef<Set<string>>(new Set());

    useEffect(() => {
        setSubRound(initialSubRound);
        setMatchedIds([]);
        setSelectedImgId(null);
        setSelectedNameId(null);
        setWrongPair(null);
        setMatchCombo(0);

        setTfQueue(initialTfQueue);
        setTfIdx(0);
        setTfChoice(null);
        setTfFeedback(null);
        setTfCombo(0);
        retriedTfIdsRef.current = new Set();

        setDrillQueue(initialDrillQueue);
        setDrillIdx(0);
        setDrillWrongIds([]);
        setDrillSuccessId(null);
        setDrillHint(null);
        setDrillCombo(0);
        retriedDrillIdsRef.current = new Set();
    }, [stage.id, activeRound.roundIndex, initialSubRound, initialTfQueue, initialDrillQueue]);

    const currentTf = tfQueue[tfIdx];
    const currentDrill = drillQueue[drillIdx];

    // Otomatik ses çalma: Doğru/Yanlış ve Sesli Av
    useEffect(() => {
        if (subRound === 'tf' && currentTf) {
            const t = setTimeout(() => {
                playAudio(currentTf.playedItem.audSrc);
            }, 250);
            return () => clearTimeout(t);
        }
    }, [subRound, tfIdx, currentTf, playAudio]);

    useEffect(() => {
        if (subRound === 'audio' && currentDrill) {
            const t = setTimeout(() => {
                playAudio(currentDrill.target.audSrc);
            }, 250);
            return () => clearTimeout(t);
        }
    }, [subRound, drillIdx, currentDrill, playAudio]);

    // Eşleştirme kontrolü
    useEffect(() => {
        if (!selectedImgId || !selectedNameId) return;

        if (selectedImgId === selectedNameId) {
            const nextCombo = matchCombo + 1;
            setMatchCombo(nextCombo);
            if (soundEnabled) playAdventureTone('correct', nextCombo);
            const matchedItem = matchItems.find(m => m.id === selectedImgId);
            if (matchedItem && isTextMatch) playAudio(matchedItem.audSrc);
            onAddXp(10);

            const nextMatched = [...matchedIds, selectedImgId];
            setMatchedIds(nextMatched);
            setSelectedImgId(null);
            setSelectedNameId(null);
            onMascotMessage(`Süper eşleştirme! "${matchedItem?.name}" doğru! 🔥`);

            if (nextMatched.length === matchItems.length) {
                confetti({ particleCount: 45, spread: 60, origin: { y: 0.65 } });
                setTimeout(() => {
                    if (hasTfRound) {
                        setSubRound('tf');
                        onMascotMessage('Eşleştirme tamam! Şimdi Doğru/Yanlış kontrolüyle kulak keskinliğini test edelim! ⚖️');
                    } else {
                        setSubRound('audio');
                        onMascotMessage('Eşleştirme tamam! Şimdi sesi dinleyip kartı yakala! 🎧');
                    }
                }, 750);
            }
        } else {
            setMatchCombo(0);
            if (soundEnabled) playAdventureTone('wrong');
            setWrongPair([selectedImgId, selectedNameId]);
            onMascotMessage('Bu ikisi eşleşmedi, sesi tekrar dinleyip şekle dikkatle bak! 🔍');
            setTimeout(() => {
                setWrongPair(null);
                setSelectedImgId(null);
                setSelectedNameId(null);
            }, 650);
        }
    }, [
        selectedImgId,
        selectedNameId,
        matchCombo,
        matchedIds,
        matchItems,
        isTextMatch,
        hasTfRound,
        soundEnabled,
        playAudio,
        onAddXp,
        onMascotMessage
    ]);

    const updatedCompletedRounds = useMemo(() => {
        return Array.from(new Set([...completedRounds, activeRound.roundIndex]));
    }, [completedRounds, activeRound.roundIndex]);

    const hasMoreRounds = updatedCompletedRounds.length < stage.miniRounds.length;
    const nextUncompletedRound =
        stage.miniRounds.find(mr => !updatedCompletedRounds.includes(mr.roundIndex))?.roundIndex ||
        Math.min(stage.miniRounds.length, activeRound.roundIndex + 1);

    const handleSelectTfAnswer = (answerVal: boolean) => {
        if (!currentTf || tfChoice !== null) return;
        setTfChoice(answerVal);
        const isCorrect = answerVal === currentTf.isMatch;

        if (isCorrect) {
            const nextCombo = tfCombo + 1;
            setTfCombo(nextCombo);
            setTfFeedback('correct');
            if (soundEnabled) playAdventureTone('correct', nextCombo);
            confetti({ particleCount: 20, spread: 45, origin: { y: 0.7 } });
            onAddXp(10);
            onMascotMessage(
                currentTf.isMatch
                    ? `Harika kulak! Bu ses gerçekten bu karta aitti! ✅`
                    : `Dikkatliydin! Çalınan ses başka bir karta aitti! 🎯`
            );

            setTimeout(() => {
                setTfChoice(null);
                setTfFeedback(null);
                if (tfIdx + 1 < tfQueue.length) {
                    setTfIdx(prev => prev + 1);
                } else {
                    setSubRound('audio');
                    onMascotMessage('Doğru/Yanlış kontrolü tamam! Şimdi Sesli Av ile son pekiştirmeyi yap! 🎧');
                }
            }, 850);
        } else {
            setTfCombo(0);
            setTfFeedback('wrong');
            if (soundEnabled) playAdventureTone('wrong');
            playAudio(currentTf.card.audSrc);
            onMascotMessage(
                currentTf.isMatch
                    ? 'Aslında çalınan ses tam da bu kartın sesiydi! Kartı tekrar dinle ve aklında tut! 🔄'
                    : 'Dikkat! Çalınan ses başka bir kartındı. Şimdi bu kartın gerçek sesini dinle! 🔄'
            );

            // Öğrenene kadar hata kuyruğuna 1 tekrar ekle
            if (!retriedTfIdsRef.current.has(currentTf.card.id)) {
                retriedTfIdsRef.current.add(currentTf.card.id);
                setTfQueue(prev => [...prev, buildTfQuestionForCard(currentTf.card, stage, undefined, true)]);
            }

            setTimeout(() => {
                setTfChoice(null);
                setTfFeedback(null);
                if (tfIdx + 1 < tfQueue.length) {
                    setTfIdx(prev => prev + 1);
                } else {
                    setSubRound('audio');
                }
            }, 1350);
        }
    };

    const handleSelectDrillOption = (opt: AdventureItem) => {
        if (!currentDrill || drillSuccessId) return;

        if (opt.id === currentDrill.target.id) {
            const hadWrongOnThisQ = drillWrongIds.length > 0;
            const nextCombo = hadWrongOnThisQ ? 0 : drillCombo + 1;
            setDrillCombo(nextCombo);
            setDrillSuccessId(opt.id);
            setDrillHint(null);
            if (soundEnabled) playAdventureTone('correct', nextCombo);
            confetti({ particleCount: 25, spread: 50, origin: { y: 0.7 } });
            onAddXp(hadWrongOnThisQ ? 5 : 10);

            // İlk seferde yanlış yapıldıysa gerçek öğrenme için kuyruğun sonuna 1 tekrar ekle
            let willAppendRetry = false;
            if (hadWrongOnThisQ && !retriedDrillIdsRef.current.has(currentDrill.target.id)) {
                retriedDrillIdsRef.current.add(currentDrill.target.id);
                willAppendRetry = true;
                const distractors = buildDistractorPool(currentDrill.target, stage, 3);
                const retryOptions = [currentDrill.target, ...distractors].sort(() => Math.random() - 0.5);
                setDrillQueue(prev => [
                    ...prev,
                    { target: currentDrill.target, options: retryOptions, isReview: true, isRetry: true }
                ]);
                onMascotMessage(`Doğru! Az önce zorlandığın için "${opt.name}" kartını birazdan tekrar soracağım! 🔄`);
            } else {
                onMascotMessage(`Harika! "${opt.name}" doğru! ✨`);
            }

            setTimeout(() => {
                setDrillSuccessId(null);
                setDrillWrongIds([]);
                if (drillIdx + 1 < drillQueue.length + (willAppendRetry ? 1 : 0)) {
                    setDrillIdx(prev => prev + 1);
                } else {
                    if (soundEnabled) playAdventureTone('fanfare');
                    confetti({ particleCount: 85, spread: 80, origin: { y: 0.55 } });
                    onAddXp(20);
                    onCompleteRound(activeRound.roundIndex);
                    setSubRound('done');
                    const willFinishAll = updatedCompletedRounds.length >= stage.miniRounds.length;
                    onMascotMessage(
                        willFinishAll
                            ? 'Tüm mini turlar tamamlandı! Şimdi çok formatlı Ustalık Sınavına hazırsın! 🏆'
                            : `Harika! ${activeRound.roundIndex}. tur başarıyla tamamlandı! Sıradaki tura geçebilirsin! 🚀`
                    );
                }
            }, 900);
        } else {
            setDrillCombo(0);
            if (soundEnabled) playAdventureTone('wrong');
            if (!drillWrongIds.includes(opt.id)) {
                setDrillWrongIds(prev => [...prev, opt.id]);
            }
            setDrillHint(`Seçtiğin kart "${opt.name}" idi. Gerçek sesi tekrar dinleyip doğrusunu bul!`);
            playAudio(opt.audSrc);
            setTimeout(() => {
                playAudio(currentDrill.target.audSrc);
            }, 900);
        }
    };

    return (
        <div className="w-full max-w-2xl mx-auto px-3 sm:px-4 pb-10">
            <PhaseStepper currentPhase="reinforce" />

            <MiniRoundBar
                miniRounds={stage.miniRounds}
                activeRoundIndex={activeRound.roundIndex}
                completedRounds={completedRounds}
                teacherFreeMode={teacherFreeMode}
                onSelectRound={onSelectRound}
            />

            <div className="bg-white rounded-[1.75rem] sm:rounded-[2rem] border-[3px] sm:border-4 border-emerald-200 shadow-[0_14px_40px_rgba(16,185,129,0.14)] p-3.5 sm:p-8 relative em-pop-in">
                {/* Üst Bar */}
                <div className="flex flex-wrap items-center justify-between gap-2 mb-4">
                    <button
                        type="button"
                        onClick={onBackToMap}
                        className="inline-flex items-center gap-1 px-2.5 sm:px-3.5 py-2 rounded-xl sm:rounded-2xl bg-slate-100 hover:bg-slate-200 text-slate-700 font-extrabold text-[11px] sm:text-xs border-2 border-b-4 border-slate-300 active:border-b-2 active:translate-y-[2px] transition-all cursor-pointer shrink-0"
                    >
                        <ChevronLeft className="w-4 h-4" />
                        <span>Harita</span>
                    </button>

                    <div className="order-3 w-full sm:order-none sm:w-auto sm:flex-1 flex justify-center">
                        <div className="max-w-full px-2.5 sm:px-3.5 py-1 rounded-xl sm:rounded-full bg-emerald-100 text-emerald-800 border border-emerald-200 text-[10px] sm:text-xs font-black text-center leading-snug">
                            {subRound === 'match'
                                ? `Tur ${activeRound.roundIndex} • 1/3 Eşleştirme (${matchedIds.length}/${matchItems.length})`
                                : subRound === 'tf'
                                ? `Tur ${activeRound.roundIndex} • 2/3 Doğru/Yanlış (${tfIdx + 1}/${tfQueue.length})`
                                : subRound === 'audio'
                                ? `Tur ${activeRound.roundIndex} • 3/3 Sesli Av (${drillIdx + 1}/${drillQueue.length})`
                                : `Tur ${activeRound.roundIndex} Tamamlandı! 🎉`}
                        </div>
                    </div>

                    <button
                        type="button"
                        onClick={onBackToLearn}
                        className="inline-flex items-center gap-1 px-2.5 sm:px-3 py-2 sm:py-1.5 rounded-xl sm:rounded-2xl bg-sky-50 hover:bg-sky-100 text-sky-700 text-[11px] sm:text-xs font-black border-2 border-sky-200 cursor-pointer shrink-0 active:scale-95"
                    >
                        <BookOpen className="w-3.5 h-3.5" />
                        <span className="hidden sm:inline">Kartlara Dön</span>
                        <span className="sm:hidden">Kartlar</span>
                    </button>
                </div>

                {/* Alt Aşama İlerleme Şeridi */}
                {subRound !== 'done' && (
                    <div className="grid grid-cols-3 gap-1 sm:gap-1.5 mb-4 sm:mb-5 bg-slate-50 p-1 rounded-xl sm:rounded-2xl border border-slate-200 text-[10px] sm:text-[11px] font-black leading-tight">
                        <div
                            className={cn(
                                'py-2 px-1.5 rounded-lg sm:rounded-xl text-center transition-all',
                                !hasMatchRound
                                    ? 'text-slate-400 line-through opacity-50'
                                    : subRound === 'match'
                                    ? 'bg-emerald-500 text-white shadow-sm'
                                    : 'bg-emerald-100 text-emerald-800'
                            )}
                        >
                            1. Eşleştirme
                        </div>
                        <div
                            className={cn(
                                'py-2 px-1.5 rounded-lg sm:rounded-xl text-center transition-all',
                                !hasTfRound
                                    ? 'text-slate-400 line-through opacity-50'
                                    : subRound === 'tf'
                                    ? 'bg-emerald-500 text-white shadow-sm'
                                    : subRound === 'audio'
                                    ? 'bg-emerald-100 text-emerald-800'
                                    : 'text-slate-500'
                            )}
                        >
                            2. Doğru / Yanlış
                        </div>
                        <div
                            className={cn(
                                'py-2 px-1.5 rounded-lg sm:rounded-xl text-center transition-all',
                                subRound === 'audio'
                                    ? 'bg-emerald-500 text-white shadow-sm'
                                    : 'text-slate-500'
                            )}
                        >
                            3. Sesli Av
                        </div>
                    </div>
                )}

                {/* ── FORMAT 1: ŞEKİL & OKUNUŞ / SES BALONU EŞLEŞTİRME ── */}
                {subRound === 'match' && (
                    <div>
                        <div className="text-center mb-4 sm:mb-5">
                            <h2 className="text-lg sm:text-2xl font-black text-slate-900 leading-tight">
                                {isTextMatch
                                    ? '🧩 Şekli ve Okunuşunu Eşleştir!'
                                    : '🎧 Sesi Dinle ve Arapça Kartla Eşleştir!'}
                            </h2>
                            <p className="text-[11px] sm:text-sm font-bold text-slate-500 mt-1 leading-snug">
                                {isTextMatch
                                    ? 'Soldan bir Arapça kart seç, sağdan onun doğru okunuşuna dokun!'
                                    : 'Sağdaki ses balonlarına dokunup dinle, soldaki doğru Arapça kartla eşleştir!'}
                            </p>
                        </div>

                        <div className="grid grid-cols-2 gap-2.5 sm:gap-5">
                            {/* Sol Sütun: Arapça Şekil */}
                            <div className="space-y-2.5 sm:space-y-3">
                                <div className="text-center text-[10px] sm:text-xs font-black uppercase tracking-wide sm:tracking-wider text-sky-600">
                                    Arapça Şekli
                                </div>
                                {matchItems.map(item => {
                                    const isMatched = matchedIds.includes(item.id);
                                    const isSelected = selectedImgId === item.id;
                                    const isWrong = wrongPair?.[0] === item.id;

                                    return (
                                        <button
                                            key={item.id}
                                            disabled={isMatched}
                                            onClick={() => {
                                                if (soundEnabled) playAdventureTone('click');
                                                setSelectedImgId(item.id);
                                            }}
                                            className={cn(
                                                'w-full h-[72px] sm:h-24 rounded-2xl border-2 bg-white flex items-center justify-center p-2 transition-all cursor-pointer shadow-sm active:scale-[0.98]',
                                                isMatched
                                                    ? 'opacity-40 bg-emerald-50 border-emerald-300 scale-95 cursor-default'
                                                    : isWrong
                                                    ? 'border-rose-500 bg-rose-50 animate-shake'
                                                    : isSelected
                                                    ? 'border-sky-500 ring-4 ring-sky-200 scale-[1.03] shadow-md'
                                                    : 'border-slate-200 hover:border-sky-300 border-b-4'
                                            )}
                                        >
                                            <StageItemMedia
                                                src={item.imgSrc}
                                                alt={item.name}
                                                fallbackText={item.arabic || item.name}
                                                className="max-h-14 sm:max-h-16 max-w-full object-contain"
                                                textClassName="text-3xl sm:text-4xl"
                                            />
                                        </button>
                                    );
                                })}
                            </div>

                            {/* Sağ Sütun: Okunuşu (cuz1..3) veya Ses Balonları (cuz4..28) */}
                            <div className="space-y-2.5 sm:space-y-3">
                                <div className="text-center text-[10px] sm:text-xs font-black uppercase tracking-wide sm:tracking-wider text-emerald-600">
                                    {isTextMatch ? 'Okunuşu' : 'Ses Kaydı'}
                                </div>
                                {shuffledRight.map((item, idx) => {
                                    const isMatched = matchedIds.includes(item.id);
                                    const isSelected = selectedNameId === item.id;
                                    const isWrong = wrongPair?.[1] === item.id;

                                    return (
                                        <button
                                            key={item.id}
                                            disabled={isMatched}
                                            onClick={() => {
                                                if (!isTextMatch) {
                                                    playAudio(item.audSrc);
                                                } else if (soundEnabled) {
                                                    playAdventureTone('click');
                                                }
                                                setSelectedNameId(item.id);
                                            }}
                                            className={cn(
                                                'w-full h-[72px] sm:h-24 rounded-2xl border-2 flex items-center justify-center px-2 sm:px-3 font-black text-xs sm:text-base transition-all cursor-pointer shadow-sm active:scale-[0.98]',
                                                isMatched
                                                    ? 'opacity-40 bg-emerald-50 border-emerald-300 text-emerald-700 scale-95 cursor-default'
                                                    : isWrong
                                                    ? 'border-rose-500 bg-rose-50 text-rose-700 animate-shake'
                                                    : isSelected
                                                    ? 'bg-emerald-50 border-emerald-500 text-emerald-900 ring-4 ring-emerald-200 scale-[1.03] shadow-md'
                                                    : 'bg-slate-50 border-slate-200 hover:border-emerald-300 text-slate-800 border-b-4'
                                            )}
                                        >
                                            {isTextMatch ? (
                                                <span className="line-clamp-2 text-center">{item.name}</span>
                                            ) : (
                                                <div className="flex items-center gap-1.5 sm:gap-2.5">
                                                    <span className={cn(
                                                        'w-8 h-8 sm:w-10 sm:h-10 rounded-lg sm:rounded-xl flex items-center justify-center shrink-0',
                                                        isSelected
                                                            ? 'bg-emerald-500 text-white'
                                                            : 'bg-sky-100 text-sky-700'
                                                    )}>
                                                        <Volume2 className="w-4 h-4 sm:w-5 sm:h-5" />
                                                    </span>
                                                    <div className="text-left min-w-0">
                                                        <div className="text-xs sm:text-sm font-black leading-tight">
                                                            Ses #{idx + 1}
                                                        </div>
                                                        <div className="text-[9px] sm:text-[11px] font-bold opacity-70 leading-tight">
                                                            {isMatched ? item.name : 'Dinle & Seç'}
                                                        </div>
                                                    </div>
                                                </div>
                                            )}
                                        </button>
                                    );
                                })}
                            </div>
                        </div>
                    </div>
                )}

                {/* ── FORMAT 2: DOĞRU / YANLIŞ SES-KART KONTROLÜ ── */}
                {subRound === 'tf' && currentTf && (
                    <div className="text-center">
                        <div className="flex items-center justify-center gap-2 mb-2 flex-wrap">
                            {currentTf.isRetry && (
                                <span className="inline-flex items-center gap-1 px-3 py-1 rounded-full bg-rose-100 border border-rose-300 text-rose-900 text-xs font-black">
                                    <RotateCcw className="w-3.5 h-3.5" /> Hata Tekrarı — Dikkatle Kontrol Et!
                                </span>
                            )}
                            {tfCombo >= 2 && (
                                <span className="inline-flex items-center gap-1 px-2.5 py-1 rounded-full bg-orange-100 text-orange-700 text-xs font-black">
                                    <Flame className="w-3.5 h-3.5 fill-orange-500" /> {tfCombo}x Seri
                                </span>
                            )}
                        </div>

                        <h2 className="text-lg sm:text-2xl font-black text-slate-900 mb-2 leading-tight">
                            ⚖️ Çalan Ses Bu Kartın mı?
                        </h2>
                        <p className="text-[11px] sm:text-sm font-bold text-slate-500 mb-4 leading-snug">
                            Kartı incele ve sesi dinle. Gerçek okunuşuysa Doğru, farklıysa Yanlış seç!
                        </p>

                        <div className="w-44 h-36 sm:w-64 sm:h-44 mx-auto bg-gradient-to-b from-sky-50/70 to-white rounded-[1.35rem] sm:rounded-3xl border-[3px] border-sky-200 shadow-md flex items-center justify-center p-4 mb-4">
                            <StageItemMedia
                                src={currentTf.card.imgSrc}
                                alt={currentTf.card.name}
                                fallbackText={currentTf.card.arabic || currentTf.card.name}
                                className="max-h-full max-w-full object-contain"
                                textClassName="text-4xl sm:text-5xl"
                            />
                        </div>

                        <button
                            type="button"
                            onClick={() => playAudio(currentTf.playedItem.audSrc)}
                            className="inline-flex items-center gap-2.5 bg-gradient-to-r from-indigo-500 to-purple-600 hover:from-indigo-400 hover:to-purple-500 text-white font-black text-sm sm:text-base px-6 sm:px-7 py-3 rounded-2xl border-b-4 border-indigo-900 active:border-b-0 active:translate-y-1 transition-all cursor-pointer shadow-lg mb-4 sm:mb-5"
                        >
                            <Volume2 className="w-5 h-5" />
                            <span>Sesi Tekrar Dinle</span>
                        </button>

                        {tfFeedback && (
                            <div className={cn(
                                'mb-4 rounded-2xl px-4 py-2.5 text-xs sm:text-sm font-black border-2',
                                tfFeedback === 'correct'
                                    ? 'bg-emerald-50 border-emerald-300 text-emerald-800'
                                    : 'bg-rose-50 border-rose-300 text-rose-800'
                            )}>
                                {tfFeedback === 'correct'
                                    ? `✅ Tebrikler! Doğru karar (${currentTf.card.name})`
                                    : `❌ Yanlış! Çalan ses farklıydı. Bu kartın gerçek sesi çalınıyor...`}
                            </div>
                        )}

                        <div className="grid grid-cols-2 gap-2.5 sm:gap-3.5 max-w-md mx-auto">
                            {[
                                { val: true, label: 'Evet, Doğru!', icon: Check },
                                { val: false, label: 'Hayır, Yanlış!', icon: X }
                            ].map(btn => {
                                const isPicked = tfChoice === btn.val;
                                const isRightAns = currentTf.isMatch === btn.val;
                                const BtnIcon = btn.icon;
                                return (
                                    <button
                                        key={String(btn.val)}
                                        type="button"
                                        disabled={tfChoice !== null}
                                        onClick={() => handleSelectTfAnswer(btn.val)}
                                        className={cn(
                                            'py-4 px-2 sm:px-4 rounded-2xl border-2 border-b-4 font-black text-xs sm:text-base flex items-center justify-center gap-1.5 sm:gap-2 transition-all cursor-pointer active:translate-y-[2px] leading-tight',
                                            tfChoice === null
                                                ? btn.val
                                                    ? 'bg-emerald-500 hover:bg-emerald-400 text-white border-emerald-700 shadow-md'
                                                    : 'bg-rose-500 hover:bg-rose-400 text-white border-rose-700 shadow-md'
                                                : isRightAns
                                                ? 'bg-emerald-500 text-white border-emerald-700 ring-4 ring-emerald-200'
                                                : isPicked
                                                ? 'bg-rose-500 text-white border-rose-700 animate-shake'
                                                : 'bg-slate-100 text-slate-400 border-slate-200 opacity-50'
                                        )}
                                    >
                                        <BtnIcon className="w-5 h-5 shrink-0" />
                                        <span>{btn.label}</span>
                                    </button>
                                );
                            })}
                        </div>
                    </div>
                )}

                {/* ── FORMAT 3: GÜVENLİ SESLİ TANIMA OYUNU (HATA TEKRARLI) ── */}
                {subRound === 'audio' && currentDrill && (
                    <div className="text-center">
                        <div className="flex items-center justify-center gap-2 mb-2 flex-wrap">
                            {currentDrill.isRetry ? (
                                <div className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full bg-rose-100 border border-rose-300 text-rose-900 text-[11px] sm:text-xs font-black">
                                    <RotateCcw className="w-3.5 h-3.5" />
                                    <span>Hata Tekrarı — Öğrendiğini Göster!</span>
                                </div>
                            ) : currentDrill.isReview && (
                                <div className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full bg-amber-100 border border-amber-300 text-amber-900 text-[11px] sm:text-xs font-black">
                                    <RotateCcw className="w-3.5 h-3.5" />
                                    <span>Hatırlama Tekrarı!</span>
                                </div>
                            )}
                        </div>

                        <h2 className="text-lg sm:text-2xl font-black text-slate-900 mb-3 leading-tight">
                            🎧 Sesi Dinle ve Doğru Kartı Yakala!
                        </h2>

                        <button
                            type="button"
                            onClick={() => playAudio(currentDrill.target.audSrc)}
                            className="inline-flex items-center gap-2.5 bg-gradient-to-r from-sky-500 to-indigo-600 hover:from-sky-400 hover:to-indigo-500 text-white font-black text-sm sm:text-base px-6 sm:px-8 py-3 sm:py-3.5 rounded-2xl border-b-4 border-indigo-800 active:border-b-0 active:translate-y-1 transition-all cursor-pointer shadow-lg"
                        >
                            <Volume2 className="w-5 h-5 sm:w-6 sm:h-6" />
                            <span>Sesi Tekrar Dinle</span>
                        </button>

                        {drillHint && (
                            <div className="mt-4 bg-amber-50 border-2 border-amber-300 text-amber-950 rounded-2xl px-4 py-2 text-[11px] sm:text-sm font-extrabold animate-in fade-in">
                                💡 {drillHint}
                            </div>
                        )}

                        <div className="grid grid-cols-2 gap-2.5 sm:gap-4 mt-5 sm:mt-6">
                            {currentDrill.options.map(opt => {
                                const isSuccess = drillSuccessId === opt.id;
                                const isWrong = drillWrongIds.includes(opt.id);

                                return (
                                    <button
                                        key={opt.id}
                                        disabled={Boolean(drillSuccessId)}
                                        onClick={() => handleSelectDrillOption(opt)}
                                        className={cn(
                                            'bg-white rounded-2xl sm:rounded-3xl border-2 p-3 sm:p-5 min-h-[120px] sm:min-h-[155px] flex flex-col items-center justify-center transition-all cursor-pointer relative shadow-sm active:scale-[0.98]',
                                            isSuccess
                                                ? 'border-emerald-500 bg-emerald-50 ring-4 ring-emerald-200 scale-[1.03]'
                                                : isWrong
                                                ? 'border-rose-400 bg-rose-50 opacity-65 animate-shake'
                                                : 'border-slate-200 hover:border-sky-400 border-b-4'
                                        )}
                                    >
                                        <div className="h-16 sm:h-24 flex items-center justify-center">
                                            <StageItemMedia
                                                src={opt.imgSrc}
                                                alt={opt.name}
                                                fallbackText={opt.arabic || opt.name}
                                                className="max-h-full max-w-[110px] sm:max-w-[135px] object-contain"
                                                textClassName="text-4xl sm:text-5xl"
                                            />
                                        </div>

                                        {(isSuccess || isWrong) && (
                                            <div
                                                className={cn(
                                                    'mt-2 text-[10px] sm:text-xs font-black px-2.5 py-0.5 rounded-full',
                                                    isSuccess ? 'bg-emerald-600 text-white' : 'bg-rose-200 text-rose-900'
                                                )}
                                            >
                                                {opt.name}
                                            </div>
                                        )}
                                    </button>
                                );
                            })}
                        </div>
                    </div>
                )}

                {/* ── TUR BİTTİ -> SONRAKİ MİNİ TUR VEYA USTALIK SINAVI ── */}
                {subRound === 'done' && (
                    <div className="text-center py-4 sm:py-6 space-y-5">
                        <div className="w-16 h-16 sm:w-20 sm:h-20 mx-auto rounded-3xl bg-gradient-to-br from-emerald-400 to-teal-600 text-white flex items-center justify-center text-3xl sm:text-4xl shadow-lg shadow-emerald-200 em-bounce-soft">
                            🎯
                        </div>

                        {hasMoreRounds ? (
                            <>
                                <div>
                                    <h2 className="text-xl sm:text-3xl font-black text-emerald-700 leading-tight">
                                        {activeRound.roundIndex}. Tur Başarıyla Tamamlandı!
                                    </h2>
                                    <p className="text-xs sm:text-base font-bold text-slate-600 mt-1 max-w-md mx-auto leading-relaxed">
                                        Harikasın! Adım {stage.id} ({stage.shortTitle}) içinde{' '}
                                        <strong>
                                            {updatedCompletedRounds.length}/{stage.miniRounds.length}
                                        </strong>{' '}
                                        mini turu bitirdin. Sıradaki tura geçelim!
                                    </p>
                                </div>

                                <div className="flex flex-col gap-3 max-w-md mx-auto">
                                    <button
                                        type="button"
                                        onClick={() => {
                                            if (soundEnabled) playAdventureTone('unlock');
                                            onNextRound(nextUncompletedRound);
                                        }}
                                        className="w-full py-4 px-5 rounded-2xl bg-gradient-to-r from-sky-500 via-blue-600 to-indigo-600 hover:from-sky-400 hover:to-indigo-500 text-white font-black text-sm sm:text-lg border-b-4 border-indigo-900 active:border-b-0 active:translate-y-1 transition-all cursor-pointer shadow-xl flex items-center justify-center gap-2 leading-snug"
                                    >
                                        <span>➡️ {nextUncompletedRound}. Tura Geç (Yeni Kartlar)</span>
                                        <ArrowRight className="w-5 h-5 shrink-0" />
                                    </button>

                                    {teacherFreeMode && (
                                        <button
                                            type="button"
                                            onClick={() => {
                                                if (soundEnabled) playAdventureTone('click');
                                                onProceedToExam();
                                            }}
                                            className="w-full py-3 px-5 rounded-2xl bg-amber-50 hover:bg-amber-100 text-amber-900 font-black text-xs border-2 border-amber-300 cursor-pointer"
                                        >
                                            🏆 Öğretmen Modu: Ustalık Sınavına Geç
                                        </button>
                                    )}
                                </div>
                            </>
                        ) : (
                            <>
                                <div>
                                    <h2 className="text-xl sm:text-3xl font-black text-emerald-700 leading-tight">
                                        Adım {stage.id} Pekiştirmesi Tamamlandı!
                                    </h2>
                                    <p className="text-xs sm:text-base font-bold text-slate-600 mt-1 max-w-md mx-auto leading-relaxed">
                                        Bu adımdaki tüm turları 3 farklı oyun formatıyla bitirdin! Şimdi sıradaki adımın kilidini açmak için{' '}
                                        <strong>Çok Formatlı Ustalık Sınavı</strong> seni bekliyor!
                                    </p>
                                </div>

                                <div className="bg-amber-50 border-2 border-amber-200 rounded-2xl p-3.5 sm:p-4 max-w-md mx-auto text-[11px] sm:text-sm font-extrabold text-amber-950 space-y-1 text-left sm:text-center">
                                    <div>
                                        🏆 Sınav Hedefi: En az <strong>%{stage.passingScorePercent}</strong> başarı
                                    </div>
                                    <div>
                                        ❤️ Hak: <strong>3 Kalp</strong>
                                    </div>
                                    <div>🎮 Formatlar: Sesli Bulma, Karttan Ses Seçme ve Doğru/Yanlış</div>
                                </div>

                                <button
                                    type="button"
                                    onClick={() => {
                                        if (soundEnabled) playAdventureTone('unlock');
                                        onProceedToExam();
                                    }}
                                    className="w-full max-w-md mx-auto py-4 px-5 rounded-2xl bg-gradient-to-r from-amber-500 via-orange-500 to-rose-500 hover:from-amber-400 hover:to-rose-400 text-white font-black text-sm sm:text-lg border-b-4 border-rose-800 active:border-b-0 active:translate-y-1 transition-all cursor-pointer shadow-xl flex items-center justify-center gap-2"
                                >
                                    <Trophy className="w-5 h-5 sm:w-6 sm:h-6 shrink-0" />
                                    <span>🏆 Faz 3: Ustalık Sınavına Başla!</span>
                                </button>
                            </>
                        )}
                    </div>
                )}
            </div>
        </div>
    );
}

// ─────────────────────────────────────────────────────────────────────────────
// FAZ 3: ÇOK FORMATLI USTALIK SINAVI & KİLİT AÇMA GEÇİŞ TESTİ
// ─────────────────────────────────────────────────────────────────────────────

interface ExamQuestion {
    mode: 'audio_to_arabic' | 'card_to_audio' | 'audio_tf' | 'arabic_to_name';
    target: AdventureItem;
    options: AdventureItem[];
    tfAudioItem?: AdventureItem;
    tfIsMatch?: boolean;
    isReview: boolean;
}

export function ExamPhaseView({
    stage,
    hasNextStage,
    soundEnabled,
    playAudio,
    onBackToMap,
    onRetryLearn,
    onExamPassed,
    onProceedNextStage,
    onOpenCertificate,
    onMascotMessage
}: {
    stage: AdventureStage;
    hasNextStage: boolean;
    soundEnabled: boolean;
    playAudio: (url: string, rate?: number) => void;
    onBackToMap: () => void;
    onRetryLearn: () => void;
    onExamPassed: (stars: number, accuracy: number, xpEarned: number) => void;
    onProceedNextStage: () => void;
    onOpenCertificate: () => void;
    onMascotMessage: (msg: string) => void;
}) {
    const [examKey, setExamKey] = useState(0);
    const [qIdx, setQIdx] = useState(0);
    const [lives, setLives] = useState(3);
    const [correctCount, setCorrectCount] = useState(0);
    const [combo, setCombo] = useState(0);
    const [selectedOptId, setSelectedOptId] = useState<string | null>(null);
    const [auditionedOptId, setAuditionedOptId] = useState<string | null>(null);
    const [feedback, setFeedback] = useState<'correct' | 'wrong' | null>(null);
    const [mistakes, setMistakes] = useState<AdventureItem[]>([]);
    const [isFinished, setIsFinished] = useState(false);

    // Her mini turdan temsilci + önceki adımlardan pekiştirme içeren 4 formatlı kapsamlı sınav
    const questions: ExamQuestion[] = useMemo(() => {
        const list: ExamQuestion[] = [];
        const picked: AdventureItem[] = [];

        stage.miniRounds.forEach(mr => {
            if (mr.items.length > 0) {
                const pick = mr.items[Math.floor(Math.random() * mr.items.length)];
                if (!picked.some(p => p.id === pick.id)) {
                    picked.push(pick);
                }
            }
        });

        const targetMainCount = stage.isGate
            ? 10
            : Math.max(8, Math.min(10, stage.miniRounds.length * 2 + 2));
        const remainingPool = [...stage.items]
            .filter(it => !picked.some(p => p.id === it.id))
            .sort(() => Math.random() - 0.5);
        while (picked.length < targetMainCount && remainingPool.length > 0) {
            picked.push(remainingPool.shift()!);
        }

        const allowTextNameMode = stage.hasExactReading && stage.curriculumId !== 'dualar';
        const allowAudioTf = stage.items.length >= 2;

        picked.forEach((target, idx) => {
            const distractors3 = buildDistractorPool(target, stage, 3);
            const distractors2 = distractors3.slice(0, 2);

            let mode: ExamQuestion['mode'] = 'audio_to_arabic';
            const slot = idx % 4;
            if (slot === 1 && distractors2.length >= 2) {
                mode = 'card_to_audio';
            } else if (slot === 2 && allowAudioTf) {
                mode = 'audio_tf';
            } else if (slot === 3 && allowTextNameMode) {
                mode = 'arabic_to_name';
            } else if (slot === 3 && distractors2.length >= 2) {
                mode = 'card_to_audio';
            }

            if (mode === 'card_to_audio') {
                const opts3 = [target, ...distractors2].sort(() => Math.random() - 0.5);
                list.push({
                    mode: 'card_to_audio',
                    target,
                    options: opts3,
                    isReview: false
                });
            } else if (mode === 'audio_tf') {
                const isMatch = idx % 8 === 2 || distractors3.length === 0;
                list.push({
                    mode: 'audio_tf',
                    target,
                    options: [],
                    tfAudioItem: isMatch ? target : distractors3[0],
                    tfIsMatch: isMatch,
                    isReview: false
                });
            } else {
                const options = [target, ...distractors3].sort(() => Math.random() - 0.5);
                list.push({
                    mode,
                    target,
                    options,
                    isReview: false
                });
            }
        });

        // Önceki adımlardan aralıklı tekrar soruları
        const reviews = getReviewItems(stage, stage.isGate ? 3 : 2);
        reviews.forEach((rev, idx) => {
            const distractors = buildDistractorPool(rev, stage, 3);
            if (idx % 2 === 1 && distractors.length >= 2) {
                const opts3 = [rev, ...distractors.slice(0, 2)].sort(() => Math.random() - 0.5);
                list.push({
                    mode: 'card_to_audio',
                    target: rev,
                    options: opts3,
                    isReview: true
                });
            } else {
                const options = [rev, ...distractors].sort(() => Math.random() - 0.5);
                list.push({
                    mode: 'audio_to_arabic',
                    target: rev,
                    options,
                    isReview: true
                });
            }
        });

        return list.sort(() => Math.random() - 0.5);
    }, [stage, examKey]);

    const currentQ = questions[qIdx];

    const handleRestartExam = () => {
        setQIdx(0);
        setLives(3);
        setCorrectCount(0);
        setCombo(0);
        setSelectedOptId(null);
        setAuditionedOptId(null);
        setFeedback(null);
        setMistakes([]);
        setIsFinished(false);
        setExamKey(k => k + 1);
        onMascotMessage(`Adım ${stage.id}: ${stage.shortTitle} Çok Formatlı Ustalık Sınavı başladı! Başarılar! 🏆`);
    };

    useEffect(() => {
        setAuditionedOptId(null);
        if (!isFinished && currentQ) {
            if (currentQ.mode === 'audio_to_arabic') {
                const timer = setTimeout(() => {
                    playAudio(currentQ.target.audSrc);
                }, 250);
                return () => clearTimeout(timer);
            }
            if (currentQ.mode === 'audio_tf' && currentQ.tfAudioItem) {
                const timer = setTimeout(() => {
                    playAudio(currentQ.tfAudioItem!.audSrc);
                }, 250);
                return () => clearTimeout(timer);
            }
        }
    }, [qIdx, isFinished, currentQ, playAudio]);

    const finalizeExam = useCallback(
        (finalCorrect: number, finalLives: number) => {
            const accuracy = Math.round((finalCorrect / Math.max(1, questions.length)) * 100);
            const passed = finalLives > 0 && accuracy >= stage.passingScorePercent;

            setIsFinished(true);

            if (passed) {
                const stars = accuracy === 100 && finalLives === 3 ? 3 : accuracy >= 90 ? 2 : 1;
                const xpEarned = finalCorrect * 18 + stars * 25;
                if (soundEnabled) playAdventureTone('fanfare');
                confetti({ particleCount: 130, spread: 95, origin: { y: 0.5 } });
                onExamPassed(stars, accuracy, xpEarned);
                onMascotMessage(
                    `Muhteşemsin! Adım ${stage.id}'i %${accuracy} başarı ile geçtin ve sıradaki Diyanet adımını açtın! 🎉`
                );
            } else {
                if (soundEnabled) playAdventureTone('wrong');
                onMascotMessage(
                    `Az kaldı! Hedef %${stage.passingScorePercent}, sen %${accuracy} yaptın. Yanlışlarını dinleyip tekrar dene! 🐥`
                );
            }
        },
        [questions.length, stage.id, stage.passingScorePercent, soundEnabled, onExamPassed, onMascotMessage]
    );

    const recordAnswerOutcome = (isCorrect: boolean, chosenId: string) => {
        if (!currentQ) return;
        setSelectedOptId(chosenId);

        if (isCorrect) {
            const nextCorrect = correctCount + 1;
            const nextCombo = combo + 1;
            setCorrectCount(nextCorrect);
            setCombo(nextCombo);
            setFeedback('correct');
            if (soundEnabled) playAdventureTone('correct', nextCombo);
            confetti({ particleCount: 25, spread: 45, origin: { y: 0.7 } });
            onMascotMessage(`Doğru! "${currentQ.target.name}" 🌟`);

            setTimeout(() => {
                setSelectedOptId(null);
                setFeedback(null);
                if (qIdx + 1 < questions.length) {
                    setQIdx(prev => prev + 1);
                } else {
                    finalizeExam(nextCorrect, lives);
                }
            }, 900);
        } else {
            const nextLives = Math.max(0, lives - 1);
            setLives(nextLives);
            setCombo(0);
            setFeedback('wrong');
            if (soundEnabled) playAdventureTone('wrong');
            if (!mistakes.some(m => m.id === currentQ.target.id)) {
                setMistakes(prev => [...prev, currentQ.target]);
            }
            playAudio(currentQ.target.audSrc);
            onMascotMessage(
                `Dikkat! Bu soruda doğrusu "${currentQ.target.name}" olacaktı. Sesi dikkatle dinle! 🐥`
            );

            setTimeout(() => {
                setSelectedOptId(null);
                setFeedback(null);
                if (nextLives === 0 || qIdx + 1 >= questions.length) {
                    finalizeExam(correctCount, nextLives);
                } else {
                    setQIdx(prev => prev + 1);
                }
            }, 1300);
        }
    };

    const handleSelectOption = (opt: AdventureItem) => {
        if (selectedOptId !== null || !currentQ) return;
        recordAnswerOutcome(opt.id === currentQ.target.id, opt.id);
    };

    const handleSelectExamTf = (val: boolean) => {
        if (selectedOptId !== null || !currentQ) return;
        recordAnswerOutcome(val === Boolean(currentQ.tfIsMatch), String(val));
    };

    const accuracyPercent = Math.round((correctCount / Math.max(1, questions.length)) * 100);
    const didPass = lives > 0 && accuracyPercent >= stage.passingScorePercent;
    const earnedStars = accuracyPercent === 100 && lives === 3 ? 3 : accuracyPercent >= 90 ? 2 : 1;

    return (
        <div className="w-full max-w-2xl mx-auto px-3 sm:px-4 pb-10">
            <PhaseStepper currentPhase="exam" />

            <div className="bg-white rounded-[1.75rem] sm:rounded-[2rem] border-[3px] sm:border-4 border-amber-300 shadow-[0_14px_40px_rgba(245,158,11,0.18)] p-3.5 sm:p-8 relative em-pop-in">
                {!isFinished && currentQ ? (
                    <>
                        {/* Üst Sınav HUD */}
                        <div className="flex flex-wrap items-center justify-between gap-2 mb-4 sm:mb-5">
                            <button
                                type="button"
                                onClick={onBackToMap}
                                className="inline-flex items-center gap-1 px-2.5 sm:px-3 py-2 sm:py-1.5 rounded-xl sm:rounded-2xl bg-slate-100 hover:bg-slate-200 text-slate-700 font-extrabold text-[11px] sm:text-xs border-2 border-b-4 border-slate-300 active:border-b-2 active:translate-y-[2px] transition-all cursor-pointer shrink-0"
                            >
                                <ChevronLeft className="w-4 h-4" />
                                <span>Çık</span>
                            </button>

                            <div className="order-3 w-full sm:order-none sm:flex-1 sm:max-w-xs sm:mx-2 flex items-center gap-2">
                                <div className="flex-1 h-2.5 sm:h-3 bg-slate-100 rounded-full overflow-hidden border border-slate-200">
                                    <div
                                        className="h-full bg-gradient-to-r from-amber-400 to-orange-500 transition-all duration-500 rounded-full"
                                        style={{ width: `${((qIdx + 1) / questions.length) * 100}%` }}
                                    />
                                </div>
                                <span className="text-[11px] sm:text-xs font-black text-slate-600 whitespace-nowrap">
                                    {qIdx + 1}/{questions.length}
                                </span>
                            </div>

                            <div className="flex items-center gap-1.5 sm:gap-2 shrink-0 ml-auto">
                                {combo >= 2 && (
                                    <div className="px-2 py-0.5 rounded-full bg-orange-100 text-orange-700 text-[11px] sm:text-xs font-black flex items-center gap-0.5 animate-pulse">
                                        <Flame className="w-3.5 h-3.5 fill-orange-500 text-orange-500" />
                                        <span>{combo}x</span>
                                    </div>
                                )}
                                <div className="flex items-center gap-0.5 bg-rose-50 px-2 sm:px-2.5 py-1 rounded-full border border-rose-200">
                                    {Array.from({ length: 3 }).map((_, i) => (
                                        <Heart
                                            key={i}
                                            className={cn(
                                                'w-4 h-4 transition-all',
                                                i < lives
                                                    ? 'fill-rose-500 text-rose-500 scale-100'
                                                    : 'text-slate-300 scale-75'
                                            )}
                                        />
                                    ))}
                                </div>
                            </div>
                        </div>

                        {/* Soru Başlığı */}
                        <div className="text-center mb-4 sm:mb-5">
                            <div className="flex items-center justify-center gap-1.5 sm:gap-2 mb-2 flex-wrap">
                                <span className="max-w-full px-2.5 sm:px-3 py-1 rounded-xl sm:rounded-full bg-amber-100 text-amber-900 border border-amber-300 text-[10px] sm:text-xs font-black leading-snug">
                                    🏆 Adım {stage.id} Ustalık Sınavı • Baraj %{stage.passingScorePercent}
                                </span>
                                {currentQ.isReview && (
                                    <span className="px-2.5 py-1 rounded-full bg-indigo-100 text-indigo-800 border border-indigo-200 text-[10px] sm:text-[11px] font-black">
                                        🔄 Tekrar Sorusu
                                    </span>
                                )}
                            </div>

                            {currentQ.mode === 'audio_to_arabic' && (
                                <>
                                    <h2 className="text-lg sm:text-2xl font-black text-slate-900 mb-4 leading-tight">
                                        🎧 Sesi dinle ve doğru kartı seç!
                                    </h2>
                                    <button
                                        type="button"
                                        onClick={() => playAudio(currentQ.target.audSrc)}
                                        className="inline-flex items-center gap-2.5 bg-gradient-to-r from-sky-500 to-blue-600 hover:from-sky-400 hover:to-blue-500 text-white font-black text-sm sm:text-base px-6 sm:px-8 py-3 sm:py-3.5 rounded-2xl border-b-4 border-blue-800 active:border-b-0 active:translate-y-1 transition-all cursor-pointer shadow-lg"
                                    >
                                        <Volume2 className="w-5 h-5 sm:w-6 sm:h-6" />
                                        <span>Sesi Dinle</span>
                                    </button>
                                </>
                            )}

                            {currentQ.mode === 'card_to_audio' && (
                                <>
                                    <h2 className="text-lg sm:text-2xl font-black text-slate-900 mb-2 leading-tight">
                                        📖 Kartı Oku ve Doğru Sesini Seç!
                                    </h2>
                                    <p className="text-[11px] sm:text-xs font-bold text-slate-500 mb-3 leading-snug">
                                        Aşağıdaki 3 ses kaydını sırayla dinle ve bu kartın doğru okunuşunu işaretle!
                                    </p>
                                    <div className="w-40 h-32 sm:w-52 sm:h-36 mx-auto bg-gradient-to-b from-sky-50/70 to-white rounded-[1.35rem] sm:rounded-3xl border-[3px] border-sky-200 shadow-md flex items-center justify-center p-4">
                                        <StageItemMedia
                                            src={currentQ.target.imgSrc}
                                            alt={currentQ.target.name}
                                            fallbackText={currentQ.target.arabic || currentQ.target.name}
                                            className="max-h-full max-w-full object-contain"
                                            textClassName="text-4xl sm:text-5xl"
                                        />
                                    </div>
                                </>
                            )}

                            {currentQ.mode === 'audio_tf' && currentQ.tfAudioItem && (
                                <>
                                    <h2 className="text-lg sm:text-2xl font-black text-slate-900 mb-3 leading-tight">
                                        ⚖️ Çalınan Ses Bu Kartın Okunuşu mu?
                                    </h2>
                                    <div className="w-40 h-32 sm:w-52 sm:h-36 mx-auto bg-gradient-to-b from-indigo-50/70 to-white rounded-[1.35rem] sm:rounded-3xl border-[3px] border-indigo-200 shadow-md flex items-center justify-center p-4 mb-3.5">
                                        <StageItemMedia
                                            src={currentQ.target.imgSrc}
                                            alt={currentQ.target.name}
                                            fallbackText={currentQ.target.arabic || currentQ.target.name}
                                            className="max-h-full max-w-full object-contain"
                                            textClassName="text-4xl sm:text-5xl"
                                        />
                                    </div>
                                    <button
                                        type="button"
                                        onClick={() => playAudio(currentQ.tfAudioItem!.audSrc)}
                                        className="inline-flex items-center gap-2 bg-gradient-to-r from-indigo-500 to-purple-600 hover:from-indigo-400 hover:to-purple-500 text-white font-black text-sm px-5 sm:px-6 py-2.5 rounded-2xl border-b-4 border-indigo-900 active:border-b-0 active:translate-y-1 transition-all cursor-pointer shadow-md"
                                    >
                                        <Volume2 className="w-5 h-5" />
                                        <span>Sesi Tekrar Dinle</span>
                                    </button>
                                </>
                            )}

                            {currentQ.mode === 'arabic_to_name' && (
                                <>
                                    <h2 className="text-lg sm:text-2xl font-black text-slate-900 mb-3 leading-tight">
                                        🔤 Bu kartın okunuşu hangisidir?
                                    </h2>
                                    <div className="w-36 h-32 sm:w-44 sm:h-36 mx-auto bg-white rounded-[1.35rem] sm:rounded-3xl border-[3px] border-sky-200 shadow-md flex items-center justify-center p-4">
                                        <StageItemMedia
                                            src={currentQ.target.imgSrc}
                                            alt={currentQ.target.name}
                                            fallbackText={currentQ.target.arabic || currentQ.target.name}
                                            className="max-h-full max-w-full object-contain"
                                            textClassName="text-4xl sm:text-5xl"
                                        />
                                    </div>
                                </>
                            )}
                        </div>

                        {/* SEÇENEK ALANI */}
                        {currentQ.mode === 'card_to_audio' ? (
                            <div className="space-y-2.5 sm:space-y-3 mt-4 max-w-lg mx-auto">
                                {currentQ.options.map((opt, idx) => {
                                    const isSelected = selectedOptId === opt.id;
                                    const isTarget = opt.id === currentQ.target.id;
                                    const isAuditioned = auditionedOptId === opt.id;
                                    const letterCode = String.fromCharCode(65 + idx);

                                    return (
                                        <div
                                            key={opt.id}
                                            className={cn(
                                                'rounded-2xl border-2 p-2.5 sm:p-3 flex items-center justify-between gap-2 sm:gap-3 transition-all bg-white shadow-sm',
                                                selectedOptId !== null
                                                    ? isTarget
                                                        ? 'border-emerald-500 bg-emerald-50 ring-4 ring-emerald-200'
                                                        : isSelected && feedback === 'wrong'
                                                        ? 'border-rose-500 bg-rose-50 ring-4 ring-rose-200 animate-shake'
                                                        : 'border-slate-200 opacity-50'
                                                    : isAuditioned
                                                    ? 'border-sky-400 bg-sky-50/70'
                                                    : 'border-slate-200 hover:border-sky-300 border-b-4'
                                            )}
                                        >
                                            <button
                                                type="button"
                                                onClick={() => {
                                                    setAuditionedOptId(opt.id);
                                                    playAudio(opt.audSrc);
                                                }}
                                                className="flex-1 min-w-0 flex items-center gap-2 sm:gap-3 text-left cursor-pointer py-1 px-1 active:scale-[0.99]"
                                            >
                                                <span className="w-9 h-9 sm:w-10 sm:h-10 rounded-xl bg-sky-500 text-white flex items-center justify-center shrink-0 shadow-sm">
                                                    <Headphones className="w-4 h-4 sm:w-5 sm:h-5" />
                                                </span>
                                                <div className="min-w-0">
                                                    <div className="font-black text-xs sm:text-base text-slate-900 truncate">
                                                        Ses Seçeneği {letterCode}
                                                    </div>
                                                    <div className="text-[10px] sm:text-[11px] font-bold text-sky-700 truncate">
                                                        Dinlemek için dokun 🔊
                                                    </div>
                                                </div>
                                            </button>

                                            <button
                                                type="button"
                                                disabled={selectedOptId !== null}
                                                onClick={() => handleSelectOption(opt)}
                                                className={cn(
                                                    'px-3.5 sm:px-4 py-2.5 rounded-xl font-black text-[11px] sm:text-sm border-2 transition-all cursor-pointer shrink-0 active:translate-y-[1px]',
                                                    selectedOptId !== null
                                                        ? isTarget
                                                            ? 'bg-emerald-500 border-emerald-600 text-white'
                                                            : isSelected
                                                            ? 'bg-rose-500 border-rose-600 text-white'
                                                            : 'bg-slate-100 border-slate-200 text-slate-400'
                                                        : 'bg-emerald-500 hover:bg-emerald-400 border-emerald-700 border-b-4 text-white active:border-b-2'
                                                )}
                                            >
                                                ✓ Seç
                                            </button>
                                        </div>
                                    );
                                })}
                            </div>
                        ) : currentQ.mode === 'audio_tf' ? (
                            <div className="grid grid-cols-2 gap-2.5 sm:gap-3.5 max-w-md mx-auto mt-4">
                                {[
                                    { val: true, label: 'Evet, Doğru!', icon: Check },
                                    { val: false, label: 'Hayır, Yanlış!', icon: X }
                                ].map(btn => {
                                    const isPicked = selectedOptId === String(btn.val);
                                    const isRightAns = Boolean(currentQ.tfIsMatch) === btn.val;
                                    const BtnIcon = btn.icon;
                                    return (
                                        <button
                                            key={String(btn.val)}
                                            type="button"
                                            disabled={selectedOptId !== null}
                                            onClick={() => handleSelectExamTf(btn.val)}
                                            className={cn(
                                                'py-4 sm:py-5 px-2 sm:px-4 rounded-2xl border-2 border-b-4 font-black text-xs sm:text-base flex items-center justify-center gap-1.5 sm:gap-2 transition-all cursor-pointer active:translate-y-[2px] leading-tight',
                                                selectedOptId === null
                                                    ? btn.val
                                                        ? 'bg-emerald-500 hover:bg-emerald-400 text-white border-emerald-700 shadow-md'
                                                        : 'bg-rose-500 hover:bg-rose-400 text-white border-rose-700 shadow-md'
                                                    : isRightAns
                                                    ? 'bg-emerald-500 text-white border-emerald-700 ring-4 ring-emerald-200'
                                                    : isPicked && feedback === 'wrong'
                                                    ? 'bg-rose-500 text-white border-rose-700 animate-shake'
                                                    : 'bg-slate-100 text-slate-400 border-slate-200 opacity-50'
                                            )}
                                        >
                                            <BtnIcon className="w-5 h-5 shrink-0" />
                                            <span>{btn.label}</span>
                                        </button>
                                    );
                                })}
                            </div>
                        ) : (
                            <div className="grid grid-cols-2 gap-2.5 sm:gap-4 mt-4 sm:mt-5">
                                {currentQ.options.map(opt => {
                                    const isSelected = selectedOptId === opt.id;
                                    const isTarget = opt.id === currentQ.target.id;

                                    let stateClass =
                                        'border-slate-200 bg-white hover:border-sky-400 border-b-4';

                                    if (selectedOptId !== null) {
                                        if (isTarget) {
                                            stateClass =
                                                'border-emerald-500 bg-emerald-50 ring-4 ring-emerald-200 scale-[1.03]';
                                        } else if (isSelected && feedback === 'wrong') {
                                            stateClass =
                                                'border-rose-500 bg-rose-50 ring-4 ring-rose-200 animate-shake';
                                        } else {
                                            stateClass = 'border-slate-200 bg-slate-50 opacity-50';
                                        }
                                    }

                                    return (
                                        <button
                                            key={opt.id}
                                            disabled={selectedOptId !== null}
                                            onClick={() => handleSelectOption(opt)}
                                            className={cn(
                                                'rounded-2xl sm:rounded-3xl border-2 p-3 sm:p-4 min-h-[110px] sm:min-h-[140px] flex flex-col items-center justify-center transition-all cursor-pointer relative shadow-sm active:scale-[0.98]',
                                                stateClass
                                            )}
                                        >
                                            {currentQ.mode === 'audio_to_arabic' ? (
                                                <>
                                                    <div className="h-16 sm:h-24 flex items-center justify-center">
                                                        <StageItemMedia
                                                            src={opt.imgSrc}
                                                            alt={opt.name}
                                                            fallbackText={opt.arabic || opt.name}
                                                            className="max-h-full max-w-[110px] sm:max-w-[130px] object-contain"
                                                            textClassName="text-3xl sm:text-5xl"
                                                        />
                                                    </div>
                                                    {selectedOptId !== null && (isTarget || isSelected) && (
                                                        <span
                                                            className={cn(
                                                                'mt-2 text-[10px] sm:text-xs font-black px-2.5 py-0.5 rounded-full',
                                                                isTarget
                                                                    ? 'bg-emerald-600 text-white'
                                                                    : 'bg-rose-500 text-white'
                                                            )}
                                                        >
                                                            {opt.name}
                                                        </span>
                                                    )}
                                                </>
                                            ) : (
                                                <div className="text-sm sm:text-lg font-black text-slate-900 leading-snug">
                                                    {opt.name}
                                                </div>
                                            )}
                                        </button>
                                    );
                                })}
                            </div>
                        )}
                    </>
                ) : (
                    /* ── SINAV SONUÇ EKRANI ── */
                    <div className="text-center py-2 sm:py-4 space-y-5">
                        {didPass ? (
                            <>
                                <div className="text-5xl sm:text-6xl em-bounce-soft">🏆</div>
                                <div>
                                    <h2 className="text-xl sm:text-3xl font-black text-emerald-600 leading-tight">
                                        Muhteşem! Ustalık Sınavını Geçtin!
                                    </h2>
                                    <p className="text-xs sm:text-sm font-bold text-slate-600 mt-1">
                                        Adım {stage.id}: {stage.title} basamağını başarıyla tamamladın!
                                    </p>
                                </div>

                                <div className="flex items-center justify-center gap-3 text-4xl sm:text-5xl">
                                    {[1, 2, 3].map(starNum => (
                                        <Star
                                            key={starNum}
                                            className={cn(
                                                'w-10 h-10 sm:w-11 sm:h-11 transition-all',
                                                starNum <= earnedStars
                                                    ? 'fill-amber-400 text-amber-500 drop-shadow-md scale-110'
                                                    : 'text-slate-200 fill-slate-100'
                                            )}
                                        />
                                    ))}
                                </div>

                                <div className="grid grid-cols-3 gap-2 sm:gap-2.5 max-w-md mx-auto">
                                    <div className="bg-emerald-50 border-2 border-emerald-200 rounded-2xl p-2.5 sm:p-3">
                                        <div className="text-[10px] sm:text-[11px] font-bold text-emerald-700">Başarı</div>
                                        <div className="text-lg sm:text-xl font-black text-emerald-900">%{accuracyPercent}</div>
                                    </div>
                                    <div className="bg-amber-50 border-2 border-amber-200 rounded-2xl p-2.5 sm:p-3">
                                        <div className="text-[10px] sm:text-[11px] font-bold text-amber-700">Doğru</div>
                                        <div className="text-lg sm:text-xl font-black text-amber-900">
                                            {correctCount}/{questions.length}
                                        </div>
                                    </div>
                                    <div className="bg-purple-50 border-2 border-purple-200 rounded-2xl p-2.5 sm:p-3">
                                        <div className="text-[10px] sm:text-[11px] font-bold text-purple-700">Yeni Rozet</div>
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
                                            <span>Adım {stage.id + 1}&apos;e Geç</span>
                                            <ArrowRight className="w-5 h-5 shrink-0" />
                                        </button>
                                    ) : (
                                        <button
                                            type="button"
                                            onClick={onOpenCertificate}
                                            className="flex-1 py-3.5 px-5 rounded-2xl bg-gradient-to-r from-amber-500 to-orange-600 text-white font-black text-sm sm:text-base border-b-4 border-orange-800 active:border-b-0 active:translate-y-1 transition-all cursor-pointer shadow-lg flex items-center justify-center gap-2"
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
                            </>
                        ) : (
                            <>
                                <div className="w-16 h-16 sm:w-20 sm:h-20 mx-auto rounded-3xl bg-amber-100 text-amber-600 flex items-center justify-center text-3xl sm:text-4xl border-2 border-amber-300">
                                    🧭
                                </div>
                                <div>
                                    <h2 className="text-xl sm:text-2xl font-black text-amber-800 leading-tight">
                                        Az Kaldı! Biraz Daha Tekrar Edelim
                                    </h2>
                                    <p className="text-xs sm:text-sm font-bold text-slate-600 mt-1 max-w-md mx-auto leading-relaxed">
                                        Bu sınavda <strong>%{accuracyPercent}</strong> başarı sağladın. Sıradaki adımın kilidini açmak için en az{' '}
                                        <strong>%{stage.passingScorePercent}</strong> gerekiyor.
                                    </p>
                                </div>

                                {mistakes.length > 0 && (
                                    <div className="bg-amber-50 border-2 border-amber-200 rounded-2xl p-3.5 sm:p-4 max-w-md mx-auto text-left">
                                        <div className="flex items-center gap-1.5 text-[11px] sm:text-xs font-black text-amber-900 mb-2.5">
                                            <AlertCircle className="w-4 h-4 text-amber-600 shrink-0" />
                                            <span>Şu harf / kelimelere dokunup sesini tekrar dinle:</span>
                                        </div>
                                        <div className="grid grid-cols-2 gap-2">
                                            {mistakes.map(m => (
                                                <button
                                                    key={m.id}
                                                    type="button"
                                                    onClick={() => playAudio(m.audSrc)}
                                                    className="bg-white border-2 border-amber-200 hover:border-amber-400 rounded-xl p-2 flex items-center gap-2 sm:gap-2.5 cursor-pointer transition-all active:scale-[0.98]"
                                                >
                                                    <div className="w-9 h-9 sm:w-10 sm:h-10 bg-slate-50 rounded-lg flex items-center justify-center p-1 shrink-0">
                                                        <StageItemMedia
                                                            src={m.imgSrc}
                                                            alt={m.name}
                                                            fallbackText={m.arabic || m.name}
                                                            className="max-h-full max-w-full object-contain"
                                                            textClassName="text-lg sm:text-xl"
                                                        />
                                                    </div>
                                                    <div className="text-left min-w-0 flex-1">
                                                        <div className="text-[11px] sm:text-xs font-black text-slate-800 truncate">
                                                            {m.name}
                                                        </div>
                                                        <div className="text-[10px] font-bold text-sky-600 flex items-center gap-1">
                                                            <Volume2 className="w-3 h-3" /> Dinle
                                                        </div>
                                                    </div>
                                                </button>
                                            ))}
                                        </div>
                                    </div>
                                )}

                                <div className="flex flex-col sm:flex-row gap-3 max-w-md mx-auto pt-2">
                                    <button
                                        type="button"
                                        onClick={onRetryLearn}
                                        className="flex-1 py-3.5 px-5 rounded-2xl bg-sky-500 hover:bg-sky-400 text-white font-black text-sm border-b-4 border-sky-700 active:border-b-0 transition-all cursor-pointer flex items-center justify-center gap-2"
                                    >
                                        <BookOpen className="w-4 h-4" />
                                        <span>📖 Bol Tekrar Et</span>
                                    </button>
                                    <button
                                        type="button"
                                        onClick={handleRestartExam}
                                        className="flex-1 py-3.5 px-5 rounded-2xl bg-gradient-to-r from-amber-500 to-orange-500 hover:from-amber-400 hover:to-orange-400 text-white font-black text-sm border-b-4 border-orange-700 active:border-b-0 transition-all cursor-pointer flex items-center justify-center gap-2"
                                    >
                                        <RotateCcw className="w-4 h-4" />
                                        <span>🔄 Sınavı Tekrarla</span>
                                    </button>
                                </div>
                            </>
                        )}
                    </div>
                )}
            </div>
        </div>
    );
}
