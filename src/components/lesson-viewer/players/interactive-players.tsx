'use client';

import React, { useState, useEffect, useRef, useMemo, useCallback } from 'react';
import Image from 'next/image';
import { 
    Maximize2, Minimize2, Maximize, Minimize, ImageOff, ArrowRight, RotateCw, RotateCcw, CheckCircle2, 
    Sparkles, RefreshCw, Eye, EyeOff, AlertCircle, Shuffle, Check, 
    Pencil, Undo, Trash2, X, Move, ChevronLeft, ChevronRight, Puzzle, CheckCircle, Volume2,
    AlertTriangle, ExternalLink, XCircle, FastForward, Loader2, LayoutGrid, Square, Award
} from 'lucide-react';
import { Button } from '@/components/ui/button';
import { cn, transformGoogleDriveImageUrl } from '@/lib/utils';
import { useAuth } from '@/context/auth-context';
import { fetchCurriculumFresh } from '@/lib/curriculum-fetch';
import { PresentationDrawingBoard } from '@/components/presentation-drawing-board';
import type { 
    VisualStep, AnagramStep, AnagramGameStep, 
    SentenceScrambleStep, HtmlSlideStep, ConceptMapStep, TrueFalseListStep 
} from '@/lib/types';
import { motion, AnimatePresence } from 'framer-motion';
import confetti from 'canvas-confetti';
import { playSound } from '@/lib/audio-service';
import { getRegisteredStudioItemsForGame } from '@/lib/quiz-actions';
import { OYUN_ATOLYESI_ARENA_PALETTES } from '@/lib/oyun-atolyesi-palettes';
import { getEvaluationStepTheme } from '@/lib/presentation-themes';

const useTeacherMode = () => {
    const { user } = useAuth();
    return user?.role === 'teacher' || user?.role === 'superadmin';
};


// --- 1. VisualPlayer ---
export function VisualPlayer({ step, isMaximized, onToggleMaximize }: { step: VisualStep, isMaximized: boolean, onToggleMaximize: () => void }) {
    const [hasError, setHasError] = useState(false);
    const directImageUrl = useMemo(() => transformGoogleDriveImageUrl(step.imageUrl), [step.imageUrl]);

    useEffect(() => {
        setHasError(false);
    }, [step.imageUrl]);

    useEffect(() => {
        const handleKeyDown = (e: KeyboardEvent) => {
            if (e.key === 'Escape' && isMaximized) {
                onToggleMaximize();
            }
        };
        window.addEventListener('keydown', handleKeyDown);
        return () => window.removeEventListener('keydown', handleKeyDown);
    }, [isMaximized, onToggleMaximize]);

    return (
        <div 
            className={cn(
                "relative flex flex-col items-center justify-center bg-white dark:bg-white/5 backdrop-blur-xl rounded-3xl overflow-hidden shadow-2xl border border-slate-200 dark:border-white/10 transition-all duration-500 ease-in-out",
                isMaximized 
                    ? "fixed inset-0 z-[40] w-full h-[100dvh] rounded-none border-0 bg-black dark:bg-black" 
                    : "w-full h-full min-h-[340px] sm:min-h-[420px]"
            )}
        >
            <div className="absolute top-4 right-4 z-50">
                <Button
                    onClick={(e) => {
                        e.stopPropagation(); 
                        onToggleMaximize();
                    }}
                    variant="secondary"
                    size="icon"
                    className="bg-white/80 hover:bg-white text-slate-800 backdrop-blur-md border border-slate-200 rounded-full w-10 h-10 sm:w-12 sm:h-12 shadow-lg transition-transform hover:scale-110 cursor-pointer"
                    title={isMaximized ? "Küçült" : "Tam Ekran Yap"}
                >
                    {isMaximized ? <Minimize className="h-6 w-6" /> : <Maximize className="h-6 w-6" />}
                </Button>
            </div>

            <div className="absolute inset-0 flex items-center justify-center">
                {hasError ? (
                    <div className="p-5 sm:p-8 w-[calc(100%-2rem)] max-w-md text-center flex flex-col items-center gap-3 bg-slate-900/90 border border-white/10 rounded-3xl backdrop-blur-xl shadow-2xl z-10 m-4">
                        <div className="w-14 h-14 rounded-2xl bg-amber-500/20 border border-amber-500/40 flex items-center justify-center">
                            <AlertTriangle className="w-7 h-7 text-amber-400" />
                        </div>
                        <h4 className="text-lg font-black text-white">Görsel Yüklenemedi</h4>
                        <p className="text-xs text-slate-300 leading-relaxed">
                            Bu görsel Google Drive veya harici bağlantıdan yüklenemedi. Google Drive bağlantısı kullanıyorsanız, dosya paylaşım ayarının <strong>"Bağlantıya sahip olan herkes görüntüleyebilir"</strong> olarak ayarlandığından emin olun.
                        </p>
                        {step.imageUrl && (
                            <a
                                href={step.imageUrl}
                                target="_blank"
                                rel="noopener noreferrer"
                                className="inline-flex items-center gap-1.5 px-4 py-2 bg-indigo-600 hover:bg-indigo-500 text-white font-bold text-xs rounded-xl transition-all shadow-md mt-2"
                            >
                                <ExternalLink className="w-3.5 h-3.5" /> Görseli Yeni Sekmede Aç
                            </a>
                        )}
                    </div>
                ) : (
                    <Image 
                        src={directImageUrl} 
                        alt={step.title || 'Görsel'} 
                        fill
                        unoptimized
                        onError={() => setHasError(true)}
                        className={cn(
                            "transition-all duration-500",
                            isMaximized ? "object-contain p-4" : "object-contain"
                        )}
                        priority
                    />
                )}
            </div>

            {step.caption && !isMaximized && (
                <div className="absolute bottom-3 left-1/2 -translate-x-1/2 max-w-[90%] bg-slate-950/85 backdrop-blur-md border border-white/10 px-4 py-1.5 rounded-full text-xs text-slate-200 font-medium text-center z-30 shadow-lg">
                    {step.caption}
                </div>
            )}
        </div>
    );
}

// --- 2. InteractiveTrueFalseList ---
export function InteractiveTrueFalseList({ 
    step, 
    isFullscreen, 
    answers, 
    onAnswer, 
    onAllAnswered, 
    fontSizeScale = 'normal', 
    isTeacher: propIsTeacher,
    presentationTheme,
    savedState,
    onStateChange,
}: { 
    step: TrueFalseListStep; 
    isFullscreen: boolean; 
    answers: any; 
    onAnswer: (index: number, val: boolean) => void; 
    onAllAnswered: () => void; 
    fontSizeScale?: 'xs' | 'sm' | 'md' | 'lg' | 'xl' | 'normal' | 'huge'; 
    isTeacher?: boolean;
    presentationTheme?: string;
    presentationFont?: string;
    savedState?: any;
    onStateChange?: (state: any) => void;
}) {
    const authIsTeacher = useTeacherMode();
    const isTeacher = typeof propIsTeacher === 'boolean' ? propIsTeacher : authIsTeacher;

    const questions = Array.isArray(step.questions) ? step.questions : [];
    const totalQuestions = questions.length;

    const restoredTfState = (() => {
        const saved = savedState;
        if (!saved || typeof saved !== 'object') return null;
        const restoredActive = Number(saved.activeIndex);
        const restoredMode: 'single' | 'list' = saved.viewMode === 'list' ? 'list' : 'single';
        const restoredRetried: Record<number, boolean> = {};
        if (saved.retriedIndices && typeof saved.retriedIndices === 'object') {
            for (const [key, val] of Object.entries(saved.retriedIndices)) {
                if (/^\d+$/.test(key) && val) restoredRetried[Number(key)] = true;
            }
        }
        const restoredLocal: Record<number, { answer: boolean; isCorrect: boolean }> = {};
        if (saved.localAnswers && typeof saved.localAnswers === 'object') {
            for (const [key, val] of Object.entries(saved.localAnswers)) {
                const entry = val as any;
                if (/^\d+$/.test(key) && entry && typeof entry.answer === 'boolean' && typeof entry.isCorrect === 'boolean') {
                    restoredLocal[Number(key)] = { answer: entry.answer, isCorrect: entry.isCorrect };
                }
            }
        }
        return {
            activeIndex: Number.isFinite(restoredActive) && restoredActive >= 0 ? Math.floor(restoredActive) : 0,
            viewMode: restoredMode,
            retriedIndices: restoredRetried,
            localAnswers: restoredLocal,
        };
    })();

    const [activeIndex, setActiveIndex] = useState<number>(() => restoredTfState?.activeIndex ?? 0);
    const [viewMode, setViewMode] = useState<'single' | 'list'>(() => restoredTfState?.viewMode ?? 'single');
    const [retriedIndices, setRetriedIndices] = useState<Record<number, boolean>>(() => restoredTfState?.retriedIndices ?? {});
    const [localAnswers, setLocalAnswers] = useState<Record<number, { answer: boolean; isCorrect: boolean }>>(() => restoredTfState?.localAnswers ?? {});

    const previousTfStepRef = useRef(step);
    useEffect(() => {
        if (previousTfStepRef.current === step) return;
        previousTfStepRef.current = step;
        setActiveIndex(0);
        setViewMode('single');
        setRetriedIndices({});
        setLocalAnswers({});
    }, [step]);

    const tfPersistableState = { activeIndex, viewMode, retriedIndices, localAnswers };
    const serializedTfState = JSON.stringify(tfPersistableState);
    const lastSentTfStateRef = useRef(serializedTfState);
    useEffect(() => {
        if (lastSentTfStateRef.current === serializedTfState) return;
        lastSentTfStateRef.current = serializedTfState;
        onStateChange?.(tfPersistableState);
        // eslint-disable-next-line react-hooks/exhaustive-deps
    }, [serializedTfState]);

    const safeIndex = totalQuestions > 0 ? Math.min(activeIndex, totalQuestions - 1) : 0;

    const getEffectiveAnswer = useCallback((idx: number) => {
        if (retriedIndices[idx]) {
            return localAnswers[idx];
        }
        return answers ? answers[idx] : undefined;
    }, [answers, localAnswers, retriedIndices]);

    const allAnswered = totalQuestions > 0 && questions.every((_: any, index: number) => getEffectiveAnswer(index) !== undefined);
    const isCompleted = answers?.completed;

    useEffect(() => {
        if (totalQuestions > 0 && questions.every((_: any, index: number) => answers && answers[index] !== undefined) && !isCompleted) {
            onAllAnswered();
        }
    }, [answers, isCompleted, onAllAnswered, questions, totalQuestions]);

    const submitQuestionAnswer = useCallback((index: number, val: boolean) => {
        const q = questions[index];
        if (!q || getEffectiveAnswer(index) !== undefined) return;
        const alreadyInParent = answers && answers[index] !== undefined;
        if (retriedIndices[index] || alreadyInParent) {
            const isCorrect = val === q.isTrue;
            playSound(isCorrect ? 'correct' : 'incorrect');
            setLocalAnswers(prev => ({ ...prev, [index]: { answer: val, isCorrect } }));
            setRetriedIndices(prev => ({ ...prev, [index]: true }));
        }
        if (!alreadyInParent) {
            onAnswer(index, val);
        }
    }, [answers, getEffectiveAnswer, onAnswer, questions, retriedIndices]);

    // Klavye kısayolu: D -> Doğru, Y -> Yanlış (tek tek görünümde anlık cevap)
    useEffect(() => {
        if (viewMode !== 'single' || totalQuestions === 0) return;
        const onKeyDown = (e: KeyboardEvent) => {
            const target = e.target as HTMLElement | null;
            if (target && (target.tagName === 'INPUT' || target.tagName === 'TEXTAREA' || target.isContentEditable)) {
                return;
            }
            if (getEffectiveAnswer(safeIndex) !== undefined) return;
            const key = e.key.toLocaleLowerCase('tr-TR');
            if (key === 'd') {
                e.preventDefault();
                submitQuestionAnswer(safeIndex, true);
            } else if (key === 'y') {
                e.preventDefault();
                submitQuestionAnswer(safeIndex, false);
            }
        };
        window.addEventListener('keydown', onKeyDown);
        return () => window.removeEventListener('keydown', onKeyDown);
    }, [getEffectiveAnswer, safeIndex, submitQuestionAnswer, totalQuestions, viewMode]);

    const handleRetryQuestion = (idx: number) => {
        playSound('pop');
        setLocalAnswers(prev => {
            const copy = { ...prev };
            delete copy[idx];
            return copy;
        });
        setRetriedIndices(prev => ({ ...prev, [idx]: true }));
    };

    const handleRetryAll = () => {
        playSound('pop');
        const allMap: Record<number, boolean> = {};
        questions.forEach((_, idx) => {
            allMap[idx] = true;
        });
        setLocalAnswers({});
        setRetriedIndices(allMap);
        setActiveIndex(0);
    };

    // Tek tek görünüm için masaüstü/tahta ölçekli büyük tipografi & butonlar
    const getSingleStatementFont = () => {
        if (!isTeacher) return isFullscreen ? "text-xl sm:text-3xl md:text-4xl" : "text-lg sm:text-2xl md:text-3xl lg:text-4xl";
        if (fontSizeScale === 'xl' || fontSizeScale === 'huge') return "text-3xl sm:text-5xl md:text-6xl lg:text-[4rem]";
        if (fontSizeScale === 'lg') return "text-3xl sm:text-4xl md:text-5xl lg:text-[3.5rem]";
        if (fontSizeScale === 'xs') return "text-2xl md:text-3xl lg:text-4xl";
        return "text-2xl sm:text-4xl md:text-[2.75rem] lg:text-[3.15rem]";
    };

    const getSingleBtnClass = () => {
        if (!isTeacher) return "h-16 sm:h-24 md:h-28 text-lg sm:text-2xl md:text-3xl rounded-xl sm:rounded-3xl";
        if (fontSizeScale === 'xl' || fontSizeScale === 'huge') {
            return "h-28 sm:h-36 md:h-40 text-3xl sm:text-4xl md:text-5xl rounded-3xl";
        }
        if (fontSizeScale === 'lg') {
            return "h-24 sm:h-32 md:h-36 text-2xl sm:text-3xl md:text-4xl rounded-3xl";
        }
        if (fontSizeScale === 'xs') {
            return "h-20 sm:h-24 text-xl sm:text-2xl rounded-2xl";
        }
        return "h-24 sm:h-28 md:h-32 text-2xl sm:text-3xl md:text-4xl rounded-3xl";
    };

    const getSingleIconClass = () => {
        if (!isTeacher) return "h-6 w-6 sm:h-8 sm:w-8 md:h-9 md:w-9";
        if (fontSizeScale === 'xl' || fontSizeScale === 'huge') return "h-10 w-10 sm:h-12 sm:w-12 md:h-14 md:w-14";
        if (fontSizeScale === 'lg') return "h-9 w-9 sm:h-11 sm:w-11 md:h-12 md:w-12";
        if (fontSizeScale === 'xs') return "h-7 w-7";
        return "h-8 w-8 sm:h-10 sm:w-10 md:h-11 md:w-11";
    };

    // Liste görünümü ölçüleri
    const getListFontSize = () => {
        if (!isTeacher) {
            if (fontSizeScale === 'xl' || fontSizeScale === 'huge') return "text-lg md:text-2xl";
            if (fontSizeScale === 'lg') return "text-base md:text-xl";
            if (fontSizeScale === 'xs') return "text-sm md:text-base";
            return "text-base md:text-lg";
        }
        if (fontSizeScale === 'xl' || fontSizeScale === 'huge') return "text-2xl md:text-3xl lg:text-4xl";
        if (fontSizeScale === 'lg') return "text-xl md:text-2xl lg:text-3xl";
        if (fontSizeScale === 'md') return "text-lg md:text-2xl";
        if (fontSizeScale === 'xs') return "text-base md:text-lg";
        return "text-lg md:text-2xl";
    };

    const getListBtnClass = () => {
        if (!isTeacher) return "h-12 sm:h-14 text-sm sm:text-base md:text-lg rounded-xl sm:rounded-2xl";
        if (fontSizeScale === 'xl' || fontSizeScale === 'huge') return "h-16 md:h-20 text-xl md:text-2xl rounded-2xl";
        if (fontSizeScale === 'lg') return "h-14 md:h-18 text-lg md:text-2xl rounded-2xl";
        if (fontSizeScale === 'xs') return "h-12 text-base rounded-xl";
        return "h-14 md:h-16 text-lg md:text-xl rounded-2xl";
    };

    const getListBtnIconClass = () => {
        if (!isTeacher) return "h-5 w-5";
        if (fontSizeScale === 'xl' || fontSizeScale === 'huge') return "h-7 w-7 md:h-8 md:w-8";
        if (fontSizeScale === 'lg') return "h-6 w-6 md:h-7 md:w-7";
        if (fontSizeScale === 'xs') return "h-5 w-5";
        return "h-6 w-6";
    };

    const correctCount = questions.reduce((acc, _, idx) => acc + (getEffectiveAnswer(idx)?.isCorrect ? 1 : 0), 0);
    const answeredCount = questions.reduce((acc, _, idx) => acc + (getEffectiveAnswer(idx) !== undefined ? 1 : 0), 0);
    const progressPercent = totalQuestions > 0 ? Math.round((answeredCount / totalQuestions) * 100) : 0;

    const isGame3dTheme = !presentationTheme || presentationTheme === 'game-3d';
    const themeStyles = getEvaluationStepTheme(presentationTheme || 'game-3d', viewMode === 'single' ? safeIndex : 0);
    const isLightTheme = themeStyles.isLight;

    const activePalette = viewMode === 'single'
        ? OYUN_ATOLYESI_ARENA_PALETTES[safeIndex % OYUN_ATOLYESI_ARENA_PALETTES.length]
        : OYUN_ATOLYESI_ARENA_PALETTES[0];

    const activeQuestion = questions[safeIndex];
    const activeUserAnswer = getEffectiveAnswer(safeIndex);
    const activeIsAnswered = activeUserAnswer !== undefined;
    const activeIsCorrect = Boolean(activeIsAnswered && activeUserAnswer.isCorrect);

    if (totalQuestions === 0) {
        return (
            <div className={cn(
                "w-full max-w-2xl mx-auto p-8 text-center rounded-3xl border-2 font-bold",
                isGame3dTheme
                    ? "bg-[#1c3b2c] text-[#f4ecd8] border-[#2f6b45]"
                    : cn(themeStyles.questionCardClass, themeStyles.questionTextClass)
            )}>
                Bu adımda henüz Doğru / Yanlış sorusu bulunmuyor.
            </div>
        );
    }

    return (
        <div
            className={cn(
                "relative flex flex-col w-full h-full overflow-hidden select-none transition-colors duration-500",
                isGame3dTheme
                    ? cn("text-[#f4ecd8]", activePalette.arenaBg)
                    : cn(isLightTheme ? "text-slate-900" : "text-white", themeStyles.arenaClass),
                isFullscreen
                    ? "fixed inset-0 z-[100] p-3 sm:p-5 w-full h-full rounded-none"
                    : cn(
                        "w-full h-full min-h-0 md:min-h-[calc(100vh-7rem)] rounded-2xl md:rounded-3xl p-2.5 sm:p-5 md:p-6 shadow-2xl",
                        isGame3dTheme && cn("border-2", activePalette.arenaBorder)
                    )
            )}
        >
            {/* Sahne Spotlight Işıltısı */}
            <div
                className="pointer-events-none absolute inset-0 transition-all duration-500"
                style={{
                    backgroundImage: isGame3dTheme
                        ? `radial-gradient(ellipse 75% 60% at 50% 15%, ${activePalette.glowColor}, transparent 72%), radial-gradient(ellipse 40% 50% at 0% 100%, rgba(34, 168, 102, 0.18), transparent 70%), radial-gradient(ellipse 40% 50% at 100% 100%, rgba(229, 72, 77, 0.18), transparent 70%)`
                        : themeStyles.arenaGlow
                            ? `radial-gradient(ellipse 75% 60% at 50% 12%, ${themeStyles.arenaGlow}, transparent 70%)`
                            : undefined,
                }}
            />

            <div className="relative z-10 flex flex-col w-full h-full gap-2 sm:gap-4 min-h-0">
                {/* ══ 1. ÜST İLERLEME & KONTROL ŞERİDİ ══ */}
                <div
                    className={cn(
                        "relative rounded-xl sm:rounded-2xl border backdrop-blur-md shrink-0 w-full overflow-hidden transition-colors duration-500 py-1.5 px-2 sm:py-2.5 sm:px-5 shadow-lg",
                        isGame3dTheme
                            ? cn(activePalette.headerBg, activePalette.headerBorder)
                            : themeStyles.headerBarClass
                    )}
                >
                    {/* İlerleme Çizgisi */}
                    <div className={cn("absolute bottom-0 left-0 h-1.5 w-full", isLightTheme ? "bg-slate-200/80" : "bg-black/25")}>
                        <div
                            className={cn(
                                "h-full transition-all duration-500",
                                isLightTheme
                                    ? (presentationTheme === 'editorial-gold' ? "bg-[#c8a24a]" : presentationTheme === 'sketchnote' ? "bg-[#f59e0b]" : "bg-indigo-600")
                                    : "bg-[#f0b429]"
                            )}
                            style={{ width: `${progressPercent}%` }}
                        />
                    </div>

                    <div className="flex flex-wrap items-center justify-between gap-1.5 sm:gap-2.5">
                        {/* Sol: Başlık ve Sayaçlar */}
                        <div className="flex items-center gap-1.5 sm:gap-2.5 flex-nowrap sm:flex-wrap min-w-0 flex-1 sm:flex-none">
                            <span
                                className={cn(
                                    "inline-flex items-center gap-1 sm:gap-2 px-2 py-1 sm:px-3 sm:py-1 rounded-lg sm:rounded-full text-[11px] sm:text-sm font-black uppercase tracking-wide sm:tracking-wider border shadow-sm transition-colors duration-500 min-w-0",
                                    isGame3dTheme ? activePalette.pillClass : themeStyles.headerPillClass
                                )}
                            >
                                <span className="shrink-0">⚖️</span>
                                <span className="truncate">{step.title || 'Doğru mu Yanlış mı?'}</span>
                            </span>

                            {viewMode === 'single' && (
                                <span className={cn(
                                    "hidden sm:inline-flex px-2.5 py-1 rounded-full text-xs sm:text-sm font-black tabular-nums border shrink-0",
                                    isLightTheme
                                        ? "bg-white text-slate-800 border-slate-300 shadow-xs"
                                        : "bg-white/15 text-[#faf4e6] border-white/15"
                                )}>
                                    {safeIndex + 1} / {totalQuestions}
                                </span>
                            )}

                            {answeredCount > 0 && (
                                <span className={cn(
                                    "inline-flex px-1.5 py-1 sm:px-2.5 rounded-lg sm:rounded-full text-[10px] sm:text-sm font-black border shrink-0 whitespace-nowrap",
                                    isLightTheme
                                        ? "bg-emerald-100 text-emerald-800 border-emerald-400"
                                        : "bg-[#22a866]/25 text-[#9bf0c2] border-[#3fcf8e]/40"
                                )}>
                                    ✓ {correctCount}/{answeredCount} Doğru
                                </span>
                            )}
                        </div>

                        {/* Orta: Tek Tek Modunda Tıklanabilir Soru Numaraları */}
                        {viewMode === 'single' && (
                            <div className="hidden sm:flex items-center gap-1.5 flex-wrap justify-center">
                                {questions.map((_, idx) => {
                                    const ans = getEffectiveAnswer(idx);
                                    const isActive = idx === safeIndex;
                                    const ringCls = isGame3dTheme ? activePalette.activeRing : "ring-amber-400";
                                    return (
                                        <button
                                            key={idx}
                                            type="button"
                                            onClick={() => {
                                                playSound('pop');
                                                setActiveIndex(idx);
                                            }}
                                            title={`${idx + 1}. Soruya Geç`}
                                            className={cn(
                                                "h-9 sm:h-9 min-w-9 sm:min-w-9 px-2.5 rounded-xl text-xs sm:text-sm font-black transition-all cursor-pointer border-2 flex items-center justify-center tabular-nums",
                                                ans !== undefined
                                                    ? ans.isCorrect
                                                        ? "bg-[#16a34a] border-[#6ee7b7] text-white shadow-sm"
                                                        : "bg-[#dc2626] border-[#fda4af] text-white shadow-sm"
                                                    : isActive
                                                        ? isLightTheme
                                                            ? "bg-slate-900 text-white border-slate-900 shadow-md scale-110 ring-2 ring-amber-400"
                                                            : cn("bg-white text-[#1f2a24] border-white shadow-md scale-110 ring-2", ringCls)
                                                        : isLightTheme
                                                            ? "bg-white border-slate-300 text-slate-800 hover:bg-slate-100"
                                                            : "bg-white/10 border-white/20 text-[#f4ecd8] hover:bg-white/20",
                                                isActive && ans !== undefined && cn("scale-110 ring-2", ringCls)
                                            )}
                                        >
                                            {idx + 1}
                                        </button>
                                    );
                                })}
                            </div>
                        )}

                        {/* Sağ: Tekrar Sor ve Liste / Tek Tek Geçişi */}
                        <div className="flex flex-wrap items-center justify-end gap-1.5 sm:gap-2 shrink-0">
                            {isTeacher && viewMode === 'single' && activeIsAnswered && (
                                <button
                                    type="button"
                                    onClick={() => handleRetryQuestion(safeIndex)}
                                    className={cn(
                                        "px-3 py-1.5 rounded-xl text-xs sm:text-sm font-black border flex items-center gap-1.5 shadow cursor-pointer",
                                        themeStyles.retryBtnClass
                                    )}
                                >
                                    <RotateCcw className="w-3.5 h-3.5" /> Tekrar Sor
                                </button>
                            )}

                            {isTeacher && viewMode === 'list' && allAnswered && (
                                <button
                                    type="button"
                                    onClick={handleRetryAll}
                                    className={cn(
                                        "px-3 py-1.5 rounded-xl text-xs sm:text-sm font-black border flex items-center gap-1.5 shadow cursor-pointer",
                                        themeStyles.retryBtnClass
                                    )}
                                >
                                    <RotateCcw className="w-3.5 h-3.5" /> Tümünü Tekrar Sor
                                </button>
                            )}

                            <button
                                type="button"
                                onClick={() => {
                                    playSound('pop');
                                    setViewMode(prev => prev === 'single' ? 'list' : 'single');
                                }}
                                className={cn(
                                    "px-2 sm:px-3 min-h-9 sm:min-h-10 rounded-lg sm:rounded-xl text-[11px] sm:text-sm font-black border flex items-center gap-1 sm:gap-1.5 transition-all cursor-pointer",
                                    isLightTheme
                                        ? "border-slate-300 bg-white text-slate-800 hover:bg-slate-100 shadow-xs"
                                        : "border-white/20 bg-white/10 text-[#faf4e6] hover:bg-white/20"
                                )}
                                title={viewMode === 'single' ? 'Tüm soruları liste olarak gör' : 'Soruları tek tek büyük göster'}
                            >
                                {viewMode === 'single' ? <LayoutGrid className="w-3.5 h-3.5 sm:w-4 sm:h-4" /> : <Square className="w-3.5 h-3.5 sm:w-4 sm:h-4" />}
                                <span className="sm:hidden">{viewMode === 'single' ? "Liste" : "Tek Tek"}</span>
                                <span className="hidden sm:inline">{viewMode === 'single' ? "Tüm Liste" : "Tek Tek"}</span>
                            </button>
                        </div>
                    </div>
                </div>

                {/* ══ 2. ANA OYUN ALANI ══ */}
                {viewMode === 'single' && activeQuestion ? (
                    <div className="flex-1 min-h-0 w-full overflow-y-auto flex flex-col items-center justify-center py-2 sm:py-4 pr-0.5 scrollbar-thin">
                        <AnimatePresence mode="wait">
                            <motion.div
                                key={safeIndex}
                                initial={{ opacity: 0, y: 18, scale: 0.985 }}
                                animate={{ opacity: 1, y: 0, scale: 1 }}
                                exit={{ opacity: 0, y: -12, scale: 0.985 }}
                                transition={{ duration: 0.24, ease: "easeOut" }}
                                className={cn(
                                    "w-full flex flex-col items-center my-auto",
                                    isTeacher ? "max-w-6xl" : "max-w-4xl"
                                )}
                            >
                                {/* TEMAYA UYUMLU BÜYÜK CÜMLE KARTI */}
                                <div
                                    className={cn(
                                        "relative w-full rounded-3xl transition-all text-center",
                                        isGame3dTheme
                                            ? cn("border-[3px]", activePalette.cardBg, activePalette.cardBorder, activePalette.cardShadow)
                                            : themeStyles.questionCardClass,
                                        activeIsAnswered && (
                                            activeIsCorrect
                                                ? "ring-4 ring-emerald-500/85"
                                                : "ring-4 ring-rose-500/85"
                                        ),
                                        isTeacher ? "mb-6 md:mb-8 p-6 sm:p-10 md:p-14" : "mb-3 sm:mb-7 p-3.5 sm:p-8 md:p-10"
                                    )}
                                >
                                    <div className="flex flex-wrap items-center justify-between gap-1.5 sm:gap-2 mb-2.5 sm:mb-6">
                                        <span
                                            className={cn(
                                                "inline-flex items-center gap-1.5 sm:gap-2 px-3 py-1 sm:px-4 sm:py-1.5 rounded-full text-[10px] sm:text-sm md:text-base font-black tracking-wide border shadow-xs transition-colors duration-500",
                                                isGame3dTheme ? activePalette.pillClass : themeStyles.headerPillClass
                                            )}
                                        >
                                            <span>Soru #{safeIndex + 1}</span>
                                            <span>•</span>
                                            <span>DOĞRU MU YANLIŞ MI?</span>
                                        </span>

                                        {activeIsAnswered && (
                                            <motion.span
                                                initial={{ scale: 1.35, rotate: 14, opacity: 0 }}
                                                animate={{ scale: 1, rotate: -2, opacity: 1 }}
                                                transition={{ type: "spring", stiffness: 360, damping: 20 }}
                                                className={cn(
                                                    "inline-flex items-center gap-1 sm:gap-1.5 px-2.5 py-1 sm:px-4 sm:py-1.5 rounded-xl border-[3px] bg-white text-[10px] sm:text-sm md:text-base font-black shadow-md",
                                                    activeIsCorrect
                                                        ? "border-emerald-600 text-emerald-700"
                                                        : "border-rose-600 text-rose-700"
                                                )}
                                            >
                                                {activeIsCorrect ? (
                                                    <>
                                                        <CheckCircle2 className="w-4 h-4 sm:w-5 sm:h-5" /> HARİKA! DOĞRU CEVAP
                                                    </>
                                                ) : (
                                                    <>
                                                        <XCircle className="w-4 h-4 sm:w-5 sm:h-5" /> YANLIŞ • DOĞRUSU: {activeQuestion.isTrue ? 'DOĞRU' : 'YANLIŞ'}
                                                    </>
                                                )}
                                            </motion.span>
                                        )}
                                    </div>

                                    <h3
                                        className={cn(
                                            "font-black leading-snug sm:leading-relaxed tracking-tight max-w-5xl mx-auto break-words",
                                            isGame3dTheme ? "text-[#1d2a30]" : themeStyles.questionTextClass,
                                            getSingleStatementFont()
                                        )}
                                    >
                                        {activeQuestion.statement}
                                    </h3>
                                </div>

                                {/* TEMAYA UYUMLU 3D DOĞRU / YANLIŞ DÜĞMELERİ */}
                                <div className={cn("w-full grid grid-cols-2 gap-2.5 sm:gap-6 md:gap-8", isTeacher ? "max-w-5xl" : "max-w-3xl")}>
                                    {[true, false].map((val) => {
                                        const label = val ? "DOĞRU" : "YANLIŞ";
                                        const kbdKey = val ? "D" : "Y";
                                        const isSelected = activeIsAnswered && activeUserAnswer.answer === val;
                                        const isCorrectOption = activeQuestion.isTrue === val;

                                        return (
                                            <motion.div
                                                key={label}
                                                whileHover={!activeIsAnswered ? { y: -3 } : {}}
                                                whileTap={!activeIsAnswered ? { y: 5 } : {}}
                                                className={cn(activeIsAnswered && isSelected && !activeIsCorrect && "animate-shake")}
                                            >
                                                <button
                                                    type="button"
                                                    disabled={activeIsAnswered}
                                                    onClick={() => submitQuestionAnswer(safeIndex, val)}
                                                    className={cn(
                                                        "relative overflow-hidden w-full font-black tracking-[0.06em] border-2 border-b-[7px] flex items-center justify-center gap-2 sm:gap-4 transition-all duration-150 select-none touch-manipulation shadow-xl",
                                                        !activeIsAnswered && "cursor-pointer active:translate-y-1",
                                                        activeIsAnswered && "cursor-default",
                                                        getSingleBtnClass(),
                                                        !activeIsAnswered && (
                                                            isGame3dTheme
                                                                ? cn(
                                                                    "text-white border-[3px] border-white/45",
                                                                    val
                                                                        ? "bg-[linear-gradient(rgba(255,255,255,0.28),rgba(255,255,255,0)_50%,rgba(0,0,0,0.16)),#22a866] shadow-[0_9px_0_#12663d,0_18px_28px_rgba(0,0,0,0.35)] active:shadow-[0_3px_0_#12663d]"
                                                                        : "bg-[linear-gradient(rgba(255,255,255,0.28),rgba(255,255,255,0)_50%,rgba(0,0,0,0.16)),#e5484d] shadow-[0_9px_0_#8e1f24,0_18px_28px_rgba(0,0,0,0.35)] active:shadow-[0_3px_0_#8e1f24]"
                                                                )
                                                                : (val ? themeStyles.tfTrueClass : themeStyles.tfFalseClass)
                                                        ),
                                                        activeIsAnswered && isCorrectOption && cn(
                                                            themeStyles.revealedCorrectClass,
                                                            isLightTheme ? "ring-4 ring-emerald-500/70" : "ring-4 ring-white"
                                                        ),
                                                        activeIsAnswered && isSelected && !isCorrectOption && cn(
                                                            themeStyles.revealedWrongClass,
                                                            "ring-4 ring-amber-300"
                                                        ),
                                                        activeIsAnswered && !isSelected && !isCorrectOption && themeStyles.revealedDimmedClass
                                                    )}
                                                    style={!(activeIsAnswered && !isSelected && !isCorrectOption) ? { textShadow: '0 2px 0 rgba(0,0,0,0.25)' } : undefined}
                                                >
                                                    <span className={cn(
                                                        "inline-flex items-center justify-center rounded-full p-1.5 sm:p-2.5 shrink-0",
                                                        activeIsAnswered && !isSelected && !isCorrectOption
                                                            ? (isLightTheme ? "bg-slate-200 text-slate-600" : "bg-white/10 text-slate-300")
                                                            : "bg-white/25 text-white"
                                                    )}>
                                                        {val
                                                            ? <CheckCircle className={getSingleIconClass()} />
                                                            : <XCircle className={getSingleIconClass()} />
                                                        }
                                                    </span>
                                                    <span>{label}</span>
                                                    <kbd className={cn(
                                                        "hidden md:inline-flex items-center justify-center absolute right-3.5 bottom-2.5 text-xs font-black rounded-lg px-2 py-0.5 tracking-normal shadow-none",
                                                        activeIsAnswered && !isSelected && !isCorrectOption && isLightTheme
                                                            ? "bg-slate-200 text-slate-700"
                                                            : "bg-black/25 text-white/95"
                                                    )}>
                                                        {kbdKey}
                                                    </kbd>
                                                </button>
                                            </motion.div>
                                        );
                                    })}
                                </div>

                                {/* AÇIKLAMA KUTUSU */}
                                {activeIsAnswered && activeQuestion.explanation && (
                                    <motion.div
                                        initial={{ opacity: 0, y: 10 }}
                                        animate={{ opacity: 1, y: 0 }}
                                        className={cn(
                                            "mt-3.5 sm:mt-6 p-3 sm:p-6 rounded-2xl border-2 text-left w-full",
                                            isGame3dTheme
                                                ? "border-[#d8c08a] bg-[#f1e2bf] text-[#1f2a24] shadow-[0_5px_0_rgba(0,0,0,0.22)]"
                                                : themeStyles.explanationBoxClass,
                                            isTeacher ? "max-w-5xl" : "max-w-3xl"
                                        )}
                                    >
                                        <p className={cn(
                                            "text-xs sm:text-sm font-black uppercase tracking-wider mb-1",
                                            isGame3dTheme ? "text-[#2f6b45]" : themeStyles.explanationLabelClass
                                        )}>💡 Açıklama</p>
                                        <p className={cn(
                                            "font-bold leading-relaxed",
                                            isTeacher ? "text-base sm:text-xl md:text-2xl" : "text-sm sm:text-base md:text-lg"
                                        )}>
                                            {activeQuestion.explanation}
                                        </p>
                                    </motion.div>
                                )}

                                {/* ÖNCEKİ / SONRAKİ SORU NAVİGASYONU */}
                                <div className="w-full flex flex-wrap items-center justify-between gap-2 sm:gap-3 mt-3.5 sm:mt-8">
                                    <button
                                        type="button"
                                        disabled={safeIndex === 0}
                                        onClick={() => {
                                            playSound('pop');
                                            setActiveIndex(prev => Math.max(0, prev - 1));
                                        }}
                                        className={cn(
                                            "px-3.5 sm:px-6 py-2.5 sm:py-3.5 rounded-2xl font-black text-xs sm:text-base md:text-lg border-2 flex items-center gap-1.5 sm:gap-2 transition-all cursor-pointer disabled:opacity-35 disabled:cursor-not-allowed shadow-md",
                                            isLightTheme
                                                ? "border-slate-300 bg-white hover:bg-slate-100 text-slate-800"
                                                : "border-white/25 bg-white/10 hover:bg-white/20 text-[#faf4e6]"
                                        )}
                                    >
                                        <ChevronLeft className="w-5 h-5" />
                                        <span>Önceki</span>
                                    </button>

                                    {safeIndex < totalQuestions - 1 ? (
                                        <button
                                            type="button"
                                            onClick={() => {
                                                playSound('pop');
                                                setActiveIndex(prev => Math.min(totalQuestions - 1, prev + 1));
                                            }}
                                            className={cn(
                                                "px-4 sm:px-8 py-2.5 sm:py-3.5 rounded-2xl font-black text-xs sm:text-base md:text-lg border-2 border-b-[5px] flex items-center gap-1.5 sm:gap-2 transition-all cursor-pointer active:translate-y-0.5",
                                                activeIsAnswered
                                                    ? cn(isGame3dTheme ? activePalette.nextBtnClass : themeStyles.nextBtnClass, "scale-[1.03] shadow-lg")
                                                    : isLightTheme
                                                        ? "bg-white hover:bg-slate-100 border-slate-300 text-slate-800 shadow-md"
                                                        : "bg-white/15 hover:bg-white/25 border-white/25 text-[#faf4e6] shadow-md"
                                            )}
                                        >
                                            <span>Sonraki Soru</span>
                                            <ChevronRight className="w-5 h-5" />
                                        </button>
                                    ) : (
                                        <button
                                            type="button"
                                            onClick={() => {
                                                playSound('pop');
                                                setViewMode('list');
                                            }}
                                            className={cn(
                                                "px-4 sm:px-7 py-2.5 sm:py-3.5 rounded-2xl font-black text-xs sm:text-base md:text-lg border-2 border-b-[5px] flex items-center gap-1.5 sm:gap-2 transition-all cursor-pointer",
                                                allAnswered
                                                    ? "bg-[#16a34a] hover:bg-[#15803d] border-[#14532d] text-white shadow-lg"
                                                    : isLightTheme
                                                        ? "bg-white hover:bg-slate-100 border-slate-300 text-slate-800 shadow-md"
                                                        : "bg-white/15 hover:bg-white/25 border-white/25 text-[#faf4e6] shadow-md"
                                            )}
                                        >
                                            <LayoutGrid className="w-4 h-4 sm:w-5 sm:h-5" />
                                            <span>Tüm Soruları Özetle</span>
                                        </button>
                                    )}
                                </div>

                                {/* TÜMÜ TAMAMLANDI ÖZET KARTI */}
                                {allAnswered && safeIndex === totalQuestions - 1 && (
                                    <motion.div
                                        initial={{ opacity: 0, scale: 0.96 }}
                                        animate={{ opacity: 1, scale: 1 }}
                                        className={cn(
                                            "mt-6 w-full p-5 sm:p-6 rounded-3xl border-2 border-[#3f8a58] bg-[#e6f4ec] text-[#1c3b2c] flex flex-col sm:flex-row items-center justify-between gap-4 shadow-xl",
                                            isTeacher ? "max-w-5xl" : "max-w-3xl"
                                        )}
                                    >
                                        <div className="flex items-center gap-3 text-center sm:text-left">
                                            <div className="w-12 h-12 rounded-2xl bg-[#1f8a5a] text-white flex items-center justify-center shrink-0 shadow">
                                                <Award className="w-7 h-7" />
                                            </div>
                                            <div>
                                                <p className="text-base sm:text-xl font-black">Alıştırma Tamamlandı!</p>
                                                <p className="text-sm sm:text-base font-bold text-[#2f6b45]">
                                                    {totalQuestions} sorudan {correctCount} tanesini doğru cevapladın.
                                                </p>
                                            </div>
                                        </div>
                                        {isTeacher && (
                                            <button
                                                type="button"
                                                onClick={handleRetryAll}
                                                className="px-4 py-2.5 rounded-xl bg-[#2f6b45] hover:bg-[#3f8a58] text-white font-black text-sm flex items-center gap-2 shadow cursor-pointer shrink-0"
                                            >
                                                <RotateCcw className="w-4 h-4" /> Baştan Çöz
                                            </button>
                                        )}
                                    </motion.div>
                                )}
                            </motion.div>
                        </AnimatePresence>
                    </div>
                ) : (
                    /* LİSTE / ÖZET GÖRÜNÜMÜ (Aktif Temaya Uyumlu, Taşmasız & Yüksek Kontrastlı) */
                    <div className="flex-1 min-h-0 w-full overflow-y-auto pr-1 pb-4 sm:pb-24 scrollbar-thin">
                        <div className="grid grid-cols-1 md:grid-cols-2 gap-4 sm:gap-5 items-stretch">
                            {questions.map((q: any, index: number) => {
                                const userAnswer = getEffectiveAnswer(index);
                                const isAnswered = userAnswer !== undefined;
                                const isCorrect = isAnswered && userAnswer.isCorrect;
                                const itemPalette = OYUN_ATOLYESI_ARENA_PALETTES[index % OYUN_ATOLYESI_ARENA_PALETTES.length];
                                const isCardLightBg = isGame3dTheme || isLightTheme;

                                return (
                                    <div
                                        key={index}
                                        className={cn(
                                            "rounded-2xl md:rounded-3xl border-[2.5px] transition-all duration-300 flex flex-col justify-between gap-3",
                                            isTeacher
                                                ? (fontSizeScale === 'xl' || fontSizeScale === 'huge' ? "p-6 md:p-7" : fontSizeScale === 'lg' ? "p-5 md:p-6" : "p-4 md:p-5")
                                                : "p-4 sm:p-5",
                                            isAnswered
                                                ? isCorrect
                                                    ? (isLightTheme || isGame3dTheme
                                                        ? "border-emerald-600 bg-emerald-50 text-emerald-950 shadow-[0_6px_0_#16a34a]"
                                                        : "border-emerald-400 bg-emerald-950/90 text-emerald-50 shadow-lg")
                                                    : (isLightTheme || isGame3dTheme
                                                        ? "border-rose-600 bg-rose-50 text-rose-950 shadow-[0_6px_0_#dc2626]"
                                                        : "border-rose-400 bg-rose-950/90 text-rose-50 shadow-lg")
                                                : isGame3dTheme
                                                    ? cn(itemPalette.cardBg, itemPalette.cardBorder, itemPalette.listShadow, "text-[#1d2a30]")
                                                    : cn(themeStyles.questionCardClass, themeStyles.questionTextClass)
                                        )}
                                    >
                                        <div className="flex items-start justify-between gap-2.5">
                                            <div className="flex gap-3 items-start flex-1 min-w-0">
                                                <span
                                                    className={cn(
                                                        "w-9 h-9 md:w-11 md:h-11 rounded-xl flex items-center justify-center font-black text-base md:text-xl shrink-0 tabular-nums shadow-sm border",
                                                        isAnswered
                                                            ? isCorrect
                                                                ? "bg-[#16a34a] text-white border-[#14532d]"
                                                                : "bg-[#dc2626] text-white border-[#7f1d1d]"
                                                            : isGame3dTheme
                                                                ? itemPalette.pillClass
                                                                : themeStyles.headerPillClass
                                                    )}
                                                >
                                                    {index + 1}
                                                </span>
                                                <p className={cn("font-extrabold leading-snug sm:leading-relaxed break-words [overflow-wrap:anywhere] min-w-0 flex-1", getListFontSize())}>
                                                    {q.statement}
                                                </p>
                                            </div>
                                            <button
                                                type="button"
                                                onClick={() => {
                                                    playSound('pop');
                                                    setActiveIndex(index);
                                                    setViewMode('single');
                                                }}
                                                title="Bu soruyu ekranda büyüt"
                                                className={cn(
                                                    "inline-flex items-center justify-center w-9 h-9 rounded-xl shrink-0 transition-colors cursor-pointer",
                                                    isCardLightBg
                                                        ? "bg-black/5 hover:bg-black/10 text-slate-800"
                                                        : "bg-white/10 hover:bg-white/20 text-white"
                                                )}
                                                aria-label="Bu soruyu ekranda büyüt"
                                            >
                                                <Maximize2 className="w-4 h-4" />
                                            </button>
                                        </div>

                                        {isAnswered && q.explanation && (
                                            <div className={cn(
                                                "px-3.5 py-2.5 rounded-xl border text-left text-xs sm:text-sm md:text-base font-bold leading-snug",
                                                isGame3dTheme
                                                    ? "border-[#d8c08a] bg-[#f1e2bf]/90 text-[#1f2a24]"
                                                    : themeStyles.explanationBoxClass
                                            )}>
                                                <span className={cn("font-black mr-1", isGame3dTheme ? "text-[#2f6b45]" : themeStyles.explanationLabelClass)}>💡 Açıklama:</span>
                                                {q.explanation}
                                            </div>
                                        )}

                                        <div className="flex gap-2.5 sm:gap-3 mt-auto pt-1 shrink-0">
                                            {[true, false].map((optVal) => {
                                                const isOptionSelected = isAnswered && userAnswer.answer === optVal;
                                                const isOptionCorrectAnswer = q.isTrue === optVal;

                                                let btnColorClass = '';
                                                if (!isAnswered) {
                                                    btnColorClass = isGame3dTheme
                                                        ? (optVal
                                                            ? "border-white/40 bg-[linear-gradient(rgba(255,255,255,0.25),rgba(255,255,255,0)_50%,rgba(0,0,0,0.14)),#22a866] text-white shadow-[0_5px_0_#12663d]"
                                                            : "border-white/40 bg-[linear-gradient(rgba(255,255,255,0.25),rgba(255,255,255,0)_50%,rgba(0,0,0,0.14)),#e5484d] text-white shadow-[0_5px_0_#8e1f24]")
                                                        : cn(optVal ? themeStyles.tfTrueClass : themeStyles.tfFalseClass, "text-white");
                                                } else if (isOptionCorrectAnswer) {
                                                    btnColorClass = cn(
                                                        themeStyles.revealedCorrectClass,
                                                        "text-white",
                                                        isOptionSelected && (isCardLightBg ? "ring-2 ring-emerald-700" : "ring-2 ring-white")
                                                    );
                                                } else if (isOptionSelected && !isOptionCorrectAnswer) {
                                                    btnColorClass = cn(themeStyles.revealedWrongClass, "text-white ring-2 ring-amber-300");
                                                } else {
                                                    btnColorClass = isCardLightBg
                                                        ? "bg-white border-slate-300 border-b-slate-400 text-slate-700 shadow-xs"
                                                        : "bg-slate-800/95 border-slate-600 border-b-slate-950 text-slate-200 shadow-xs";
                                                }

                                                return (
                                                    <button
                                                        key={optVal ? 'true' : 'false'}
                                                        type="button"
                                                        onClick={() => submitQuestionAnswer(index, optVal)}
                                                        disabled={isAnswered}
                                                        className={cn(
                                                            "flex-1 font-black transition-all border-2 border-b-[5px] flex items-center justify-center gap-2 px-3",
                                                            !isAnswered ? "cursor-pointer active:translate-y-0.5" : "cursor-default",
                                                            getListBtnClass(),
                                                            btnColorClass
                                                        )}
                                                    >
                                                        {optVal
                                                            ? <CheckCircle className={getListBtnIconClass()} />
                                                            : <XCircle className={getListBtnIconClass()} />
                                                        }
                                                        <span>{optVal ? 'Doğru' : 'Yanlış'}</span>
                                                    </button>
                                                );
                                            })}
                                        </div>
                                    </div>
                                );
                            })}
                        </div>
                    </div>
                )}
            </div>
        </div>
    );
}


// 7. GÜNCELLENMİŞ AnagramGame
export function AnagramGame({ step, onAnswer, answer, isAnswerRevealed, onCorrectAndNext, isTeacher, isFullscreen, paletteIndex = 0, presentationTheme, savedState, onStateChange }: { step: AnagramStep, onAnswer: (answer: string) => void, answer: { answer: string, isCorrect: boolean } | null, isAnswerRevealed: boolean, onCorrectAndNext: () => void, isTeacher?: boolean, isFullscreen?: boolean, paletteIndex?: number, presentationTheme?: string, savedState?: any, onStateChange?: (state: any) => void }) {
    
    const targetWords = useMemo(() => (step.correctAnswer || '').trim().split(/\s+/).filter(Boolean), [step.correctAnswer]);
    const targetStringClean = useMemo(() => (step.correctAnswer || '').replace(/\s+/g, '').toLocaleUpperCase('tr-TR'), [step.correctAnswer]);
    const themeStyles = getEvaluationStepTheme(presentationTheme, paletteIndex);

    type AnagramLetterItem = { id: number; letter: string };

    const getLettersFromStep = useCallback((): AnagramLetterItem[] => {
        const raw = (step.scrambledWord || (step as any).word || step.correctAnswer || '').trim();
        return raw ? raw.toLocaleUpperCase('tr-TR').split('').map((letter: string, index: number) => ({ id: index, letter })) : [];
    }, [step.scrambledWord, (step as any).word, step.correctAnswer]);

    const initialLetters = useMemo<AnagramLetterItem[]>(() => getLettersFromStep(), [getLettersFromStep]);
    const restoredAnagram = (() => {
        const saved = savedState;
        if (!saved || !Array.isArray(saved.constructedLetters)) return null;
        const initialById = new Map(initialLetters.map(l => [l.id, l]));
        const constructed: AnagramLetterItem[] = [];
        const usedIds = new Set<number>();
        for (const item of saved.constructedLetters) {
            const id = Number(item?.id);
            const original = initialById.get(id);
            if (!original || usedIds.has(id)) return null;
            if (typeof item?.letter === 'string' && item.letter !== original.letter) return null;
            constructed.push(original);
            usedIds.add(id);
        }
        return { constructed, bank: initialLetters.filter(l => !usedIds.has(l.id)) };
    })();

    const [bankLetters, setBankLetters] = useState<AnagramLetterItem[]>(() => restoredAnagram?.bank ?? initialLetters);
    const [constructedLetters, setConstructedLetters] = useState<AnagramLetterItem[]>(() => restoredAnagram?.constructed ?? []);
    const [shakingLetterId, setShakingLetterId] = useState<number | null>(null);

    const letterColors = [
        "bg-[#2f7be8] hover:bg-[#3f8af5] text-white border-[#1b4f9c]",
        "bg-[#1f9e66] hover:bg-[#25b877] text-white border-[#12663d]",
        "bg-[#e2a400] hover:bg-[#f0b429] text-[#1f2a24] border-[#9e6e00]",
        "bg-[#e5484d] hover:bg-[#f25a5f] text-white border-[#8e1f24]",
        "bg-[#6b3fd1] hover:bg-[#7c4dff] text-white border-[#44248d]",
        "bg-[#14808f] hover:bg-[#1997a8] text-white border-[#0b4c57]",
    ];

    const previousAnagramStepRef = useRef(step);
    useEffect(() => {
        if (previousAnagramStepRef.current === step) return;
        previousAnagramStepRef.current = step;
        setBankLetters(getLettersFromStep());
        setConstructedLetters([]);
        setShakingLetterId(null);
    }, [step, getLettersFromStep]);

    const persistableState = { bankLetters, constructedLetters };
    const serializedPersistableState = JSON.stringify(persistableState);
    const lastSentStateRef = useRef(serializedPersistableState);
    useEffect(() => {
        if (lastSentStateRef.current === serializedPersistableState) return;
        lastSentStateRef.current = serializedPersistableState;
        onStateChange?.(persistableState);
        // eslint-disable-next-line react-hooks/exhaustive-deps
    }, [serializedPersistableState]);
      
    const handleLetterClick = (clickedLetter: typeof initialLetters[0]) => {
        if (isAnswerRevealed) return;

        const currentIndex = constructedLetters.length;
        const targetChar = targetStringClean[currentIndex];

        if (clickedLetter.letter === targetChar) {
            playSound('correct');
            setConstructedLetters(prev => [...prev, clickedLetter]);
            setBankLetters(prev => prev.filter(l => l.id !== clickedLetter.id));
        } else {
            playSound('incorrect');
            setShakingLetterId(clickedLetter.id);
            setTimeout(() => setShakingLetterId(null), 500);
        }
    };

    const handleConstructedClick = (clickedLetter: typeof initialLetters[0]) => {
        if (isAnswerRevealed) return;
        setConstructedLetters(prev => prev.filter(l => l.id !== clickedLetter.id));
        setBankLetters(prev => [...prev, clickedLetter].sort((a,b) => a.id - b.id));
    };

    useEffect(() => {
        if (!isAnswerRevealed && constructedLetters.length === targetStringClean.length) {
            onAnswer(step.correctAnswer); 
        }
    }, [constructedLetters, targetStringClean.length, isAnswerRevealed, onAnswer, step.correctAnswer]);
      
    let globalCharIndex = 0;

    return (
        <div
            className={cn(
                "relative w-full h-full flex flex-col justify-between gap-4 md:gap-6 overflow-hidden transition-colors duration-500",
                (isFullscreen || isTeacher)
                    ? "min-h-0 rounded-none border-0 p-3 sm:p-5 md:p-6 pb-20 sm:pb-24 md:pb-24"
                    : "min-h-[72vh] p-4 sm:p-6 md:p-8 rounded-3xl",
                themeStyles.arenaClass
            )}
            style={themeStyles.arenaGlow ? { backgroundImage: `radial-gradient(circle at 20% 15%, ${themeStyles.arenaGlow}, transparent 55%)` } : undefined}
        >
            {/* İPUCU KARTI */}
            <div className={cn(
                "p-5 sm:p-7 md:p-9 rounded-[26px] w-full text-center transition-all",
                themeStyles.questionCardClass
            )}>
                <div className={cn(
                    "inline-flex items-center gap-2 px-4 py-1 rounded-full text-xs sm:text-sm font-black uppercase tracking-wider mb-3 border-2 border-b-[3px]",
                    themeStyles.headerPillClass
                )}>
                    🧩 İpucu — Kelimeyi Çöz
                </div>
                <p className={cn("font-black break-words", themeStyles.questionTextClass, isTeacher ? "text-3xl sm:text-4xl md:text-5xl leading-snug tracking-tight" : "text-xl sm:text-2xl md:text-3xl leading-snug")}>
                    &ldquo;{step.definition}&rdquo;
                </p>
            </div>
             
            {/* CEVAP ALANI */}
            <div className={cn(
                "flex flex-wrap justify-center items-center gap-x-3 gap-y-3 sm:gap-x-5 md:gap-x-8 md:gap-y-4 p-4 sm:p-6 md:p-8 rounded-[26px] border-2 w-full flex-1", 
                themeStyles.trayClass,
                isTeacher ? "min-h-[12rem]" : "min-h-[7rem] sm:min-h-[9rem]"
            )}>
                {targetWords.map((word, wordIndex) => (
                    <div key={wordIndex} className="flex flex-wrap justify-center gap-1.5 md:gap-2.5 max-w-full">
                        {word.split('').map((char, charIndex) => {
                            const letterObj = constructedLetters[globalCharIndex];
                            globalCharIndex++;

                            const showCard = letterObj || isAnswerRevealed;

                            return (
                                <div 
                                    key={`${wordIndex}-${charIndex}`} 
                                    onClick={() => letterObj && !isAnswerRevealed && handleConstructedClick(letterObj)} 
                                    className={cn(
                                        "rounded-xl md:rounded-2xl flex items-center justify-center font-black cursor-pointer transition-all border-2 border-b-[5px]",
                                        isTeacher ? "h-20 w-16 text-4xl md:h-24 md:w-20 md:text-5xl border-b-[7px]" : "h-11 w-9 text-lg sm:h-12 sm:w-10 sm:text-xl md:h-16 md:w-12 md:text-3xl md:border-b-[6px]",
                                        showCard
                                            ? cn(
                                                "active:translate-y-1 active:border-b-2 shadow-lg",
                                                isAnswerRevealed 
                                                    ? "bg-[#22a866] text-white border-[#12663d]" 
                                                    : themeStyles.isLight
                                                        ? "bg-white text-slate-950 border-slate-400"
                                                        : "bg-gradient-to-b from-[#fffdf6] to-[#f3ead2] text-[#1f2a24] border-[#d6c59f]"
                                              )
                                            : themeStyles.isLight
                                                ? "bg-slate-200/70 border-slate-400 text-transparent border-dashed"
                                                : "bg-white/10 border-white/30 text-transparent border-dashed"
                                    )}
                                >
                                    {letterObj ? letterObj.letter : (isAnswerRevealed ? char : '')}
                                </div>
                            );
                        })}
                    </div>
                ))}
            </div>

            {/* BANKA */}
            {!isAnswerRevealed ? (
                <div className={cn("flex flex-wrap justify-center gap-2.5 md:gap-3.5 p-3 md:p-4 rounded-2xl border", themeStyles.isLight ? "bg-slate-100 border-slate-300" : "bg-black/20 border-white/10")}>
                    {bankLetters.map((item, index) => {
                        const colorClass = letterColors[index % letterColors.length];
                        return (
                            <button
                                type="button"
                                key={item.id} 
                                onClick={() => handleLetterClick(item)} 
                                className={cn(
                                    "font-black border-2 border-b-[6px] active:border-b-2 active:translate-y-1 transition-all duration-100 shadow-lg cursor-pointer flex items-center justify-center",
                                    colorClass,
                                    isTeacher ? "h-20 w-16 text-4xl md:h-24 md:w-20 md:text-5xl rounded-2xl border-b-[8px]" : "h-12 w-10 text-xl md:h-16 md:w-14 md:text-3xl rounded-xl md:rounded-2xl md:border-b-[7px]",
                                    shakingLetterId === item.id && "!bg-red-600 !border-red-900 !text-white animate-shake"
                                )}
                            >
                                {item.letter}
                            </button>
                        )
                    })}
                </div>
            ) : (
                 <div className="text-center animate-in slide-in-from-bottom-4">
                    <button
                        type="button"
                        onClick={onCorrectAndNext}
                        className={cn(
                            "inline-flex items-center justify-center font-black border-2 border-b-[6px] active:translate-y-1 transition-all transform hover:scale-105 shadow-xl cursor-pointer",
                            themeStyles.nextBtnClass,
                            isTeacher ? "h-16 px-10 text-2xl rounded-2xl" : "h-12 px-8 text-lg rounded-2xl"
                        )}
                    >
                        Harika! Sonraki <ArrowRight className="ml-3 h-6 w-6"/>
                    </button>
                 </div>
            )}
        </div>
    );
};

// 7.1 AnagramGamePlayer
export function AnagramGamePlayer({ step, onAnswered, isTeacher, isFullscreen, presentationTheme, savedState, onStateChange }: { step: AnagramGameStep, onAnswered: () => void, isTeacher: boolean, isFullscreen: boolean, presentationTheme?: string, savedState?: any, onStateChange?: (state: any) => void }) {
    const restoredPlayerState = (() => {
        const saved = savedState;
        if (!saved || typeof saved !== 'object') return null;
        const cardIndex = Number(saved.currentCardIndex);
        const restoredAnswerState: { [cardIndex: number]: { answer: string; isCorrect: boolean } } = {};
        if (saved.answerState && typeof saved.answerState === 'object') {
            for (const [key, val] of Object.entries(saved.answerState)) {
                const entry = val as any;
                if (/^\d+$/.test(key) && entry && typeof entry.answer === 'string' && typeof entry.isCorrect === 'boolean') {
                    restoredAnswerState[Number(key)] = { answer: entry.answer, isCorrect: entry.isCorrect };
                }
            }
        }
        return {
            currentCardIndex: Number.isFinite(cardIndex) && cardIndex >= 0 ? Math.floor(cardIndex) : 0,
            answerState: restoredAnswerState,
            innerState: saved.innerState && typeof saved.innerState === 'object' ? saved.innerState : null,
        };
    })();

    const [currentCardIndex, setCurrentCardIndex] = useState(restoredPlayerState?.currentCardIndex ?? 0);
    const [answerState, setAnswerState] = useState<{ [cardIndex: number]: { answer: string; isCorrect: boolean } }>(restoredPlayerState?.answerState ?? {});
    const [innerState, setInnerState] = useState<any>(() => restoredPlayerState?.innerState ?? null);

    const previousPlayerStepRef = useRef(step);
    useEffect(() => {
        if (previousPlayerStepRef.current === step) return;
        previousPlayerStepRef.current = step;
        setCurrentCardIndex(0);
        setAnswerState({});
        setInnerState(null);
    }, [step]);

    const handleInnerStateChange = useCallback((next: any) => {
        setInnerState((prev: any) => (JSON.stringify(prev) === JSON.stringify(next) ? prev : next));
    }, []);

    const playerPersistableState = { currentCardIndex, answerState, innerState };
    const serializedPlayerState = JSON.stringify(playerPersistableState);
    const lastSentPlayerStateRef = useRef(serializedPlayerState);
    useEffect(() => {
        if (lastSentPlayerStateRef.current === serializedPlayerState) return;
        lastSentPlayerStateRef.current = serializedPlayerState;
        onStateChange?.(playerPersistableState);
        // eslint-disable-next-line react-hooks/exhaustive-deps
    }, [serializedPlayerState]);
    
    if (!step.cards || step.cards.length === 0) {
        return (
            <div className="flex flex-col items-center justify-center h-full text-center p-6">
                <div className="bg-red-50 border-2 border-red-200 text-red-600 p-8 rounded-3xl backdrop-blur-md">
                    <AlertTriangle className="h-12 w-12 mx-auto mb-4 text-red-500" />
                    <h3 className="text-2xl font-bold mb-2">Veri Hatası</h3>
                    <p className="text-lg">Bu adım için kelime kartları bulunamadı.</p>
                </div>
            </div>
        );
    }

    const isFinished = currentCardIndex >= step.cards.length;
    const currentCard = step.cards[currentCardIndex];
    const headerTheme = getEvaluationStepTheme(presentationTheme, currentCardIndex);

    const handleAnswer = (userAnswer: string) => {
        setAnswerState(prev => ({ ...prev, [currentCardIndex]: { answer: userAnswer, isCorrect: true } }));
    };

    const handleNext = () => {
        if (currentCardIndex < step.cards.length - 1) {
            setInnerState(null);
            setCurrentCardIndex(prev => prev + 1);
        } else {
            onAnswered();
        }
    };

    const handleSkip = () => {
        handleAnswer(currentCard.correctAnswer); 
        setTimeout(handleNext, 300);
    };

    if (isFinished) {
        return (
            <div className="flex flex-col items-center justify-center h-full text-center p-4">
                <div className="rounded-3xl bg-gradient-to-b from-[#fffdf6] to-[#f3ead2] border-[3px] border-[#22a866] shadow-[0_10px_0_#12663d] p-8 text-[#1f2a24] max-w-md w-full flex flex-col items-center">
                    <CheckCircle2 className="h-16 w-16 text-[#22a866] mb-4"/>
                    <h3 className="text-2xl font-black">Tüm kelimeler tamamlandı!</h3>
                </div>
            </div>
        );
    }
    
    if (!currentCard) return null;

    return (
        <div className={cn(
            "w-full h-full flex flex-col justify-between relative",
            (isFullscreen || isTeacher) ? "gap-0 p-0" : "gap-3 p-1 sm:p-2"
        )}>
             <div className={cn(
                 "flex justify-between items-center px-4 py-2.5 border-b backdrop-blur-md shrink-0",
                 (isFullscreen || isTeacher) ? "rounded-none border-x-0 border-t-0" : "rounded-2xl border-2",
                 headerTheme.headerBarClass
             )}>
                 <div className={cn("font-black uppercase tracking-widest text-xs md:text-sm px-3.5 py-1 rounded-full border-2 border-b-2", headerTheme.headerPillClass)}>
                    Kelime {currentCardIndex + 1} / {step.cards.length}
                </div>
                {isTeacher && !answerState[currentCardIndex] && (
                    <Button 
                        onClick={handleSkip} 
                        variant="ghost" 
                        size="sm" 
                        className="bg-[#ffd166] hover:bg-[#ffe08a] text-[#3d230d] font-extrabold rounded-xl border-b-2 border-[#c49218]"
                    >
                        <FastForward className="w-4 h-4 mr-1.5" /> Atla
                    </Button>
                )}
             </div>
            
            <div className="flex-1 min-h-0 flex flex-col">
                <AnagramGame 
                    step={{...currentCard, title: step.title, type: 'anagram'}} 
                    onAnswer={handleAnswer}
                    answer={answerState[currentCardIndex]}
                    isAnswerRevealed={!!answerState[currentCardIndex]}
                    onCorrectAndNext={handleNext} 
                    isTeacher={isTeacher}
                    isFullscreen={isFullscreen}
                    paletteIndex={currentCardIndex}
                    presentationTheme={presentationTheme}
                    savedState={innerState}
                    onStateChange={handleInnerStateChange}
                />
            </div>
        </div>
    )
}

// 8. SentenceScrambleGame (GÜNCELLENDİ: BİTİŞ KONTROLÜ & AKILLI TAHTA ÖLÇEKLENDİRME)
export function SentenceScrambleGame({ 
    step, 
    onAnswer, 
    onCorrectAndNext, 
    answer, 
    isAnswerRevealed,
    isTeacher: propIsTeacher,
    fontSizeScale = 'normal',
    isFullscreen = false,
    presentationTheme,
    savedState,
    onStateChange,
}: { 
    step: SentenceScrambleStep, 
    onAnswer: (answer: string) => void, 
    onCorrectAndNext: () => void, 
    answer?: { answer: string, isCorrect: boolean } | null, 
    isAnswerRevealed: boolean,
    isTeacher?: boolean,
    fontSizeScale?: 'xs' | 'sm' | 'md' | 'lg' | 'xl' | 'normal' | 'huge',
    isFullscreen?: boolean,
    presentationTheme?: string,
    savedState?: any,
    onStateChange?: (state: any) => void,
}) {
    const authIsTeacher = useTeacherMode();
    const isTeacher = typeof propIsTeacher === 'boolean' ? propIsTeacher : authIsTeacher;
    const isGame3D = presentationTheme === 'game-3d' || !presentationTheme;
    const themeStyles = getEvaluationStepTheme(presentationTheme, 3);

    type ScrambleWordItem = { id: number; word: string };

    const getWordsFromStep = useCallback((): ScrambleWordItem[] => {
        let text = (step.scrambledSentence || (step as any).sentence || (step as any).scrambled || '').trim();
        if (!text && step.correctSentence) {
            const words = step.correctSentence.trim().split(/\s+/).filter(Boolean);
            if (words.length > 1) {
                text = [...words].sort(() => Math.random() - 0.5).join(' ');
            } else {
                text = step.correctSentence.trim();
            }
        }
        if (!text) return [];
        return text.split(/\s+/).filter(Boolean).map((word: string, index: number) => ({ id: index, word }));
    }, [step.scrambledSentence, (step as any).sentence, (step as any).scrambled, step.correctSentence]);

    const initialWords = useMemo<ScrambleWordItem[]>(() => getWordsFromStep(), [getWordsFromStep]);
    const restoredScramble = (() => {
        const saved = savedState;
        if (!saved || !Array.isArray(saved.constructedWords)) return null;
        const initialById = new Map(initialWords.map(w => [w.id, w]));
        const constructed: ScrambleWordItem[] = [];
        const usedIds = new Set<number>();
        for (const item of saved.constructedWords) {
            const id = Number(item?.id);
            const original = initialById.get(id);
            if (!original || usedIds.has(id)) return null;
            if (typeof item?.word === 'string' && item.word !== original.word) return null;
            constructed.push(original);
            usedIds.add(id);
        }
        const bank = initialWords.filter(w => !usedIds.has(w.id));
        return { constructed, bank };
    })();
    const [bankWords, setBankWords] = useState<ScrambleWordItem[]>(() => restoredScramble?.bank ?? initialWords);
    const [constructedWords, setConstructedWords] = useState<ScrambleWordItem[]>(() => restoredScramble?.constructed ?? []);
    const [mistakenWordId, setMistakenWordId] = useState<number | null>(null);

    const wordColors = [
        'bg-[#2f7be8] hover:bg-[#3e89f4] text-white border-2 border-[#6ea8ff] border-b-[5px] md:border-b-[7px] border-b-[#194a91] shadow-lg',
        'bg-[#1f9e66] hover:bg-[#27b576] text-white border-2 border-[#5cd49c] border-b-[5px] md:border-b-[7px] border-b-[#12663d] shadow-lg',
        'bg-[#f0b429] hover:bg-[#f7c44b] text-[#3d230d] border-2 border-[#ffe08a] border-b-[5px] md:border-b-[7px] border-b-[#9c6d0a] shadow-lg',
        'bg-[#6b3fd1] hover:bg-[#7d52e3] text-white border-2 border-[#a78bfa] border-b-[5px] md:border-b-[7px] border-b-[#44248d] shadow-lg',
        'bg-[#e5484d] hover:bg-[#f15b60] text-white border-2 border-[#ff8b8f] border-b-[5px] md:border-b-[7px] border-b-[#8e1f24] shadow-lg',
        'bg-[#14808f] hover:bg-[#1997a8] text-white border-2 border-[#5cc5d4] border-b-[5px] md:border-b-[7px] border-b-[#0b4c57] shadow-lg',
        'bg-[#c8306f] hover:bg-[#db3e80] text-white border-2 border-[#f472b6] border-b-[5px] md:border-b-[7px] border-b-[#831843] shadow-lg',
        'bg-[#d97706] hover:bg-[#ed8913] text-white border-2 border-[#fbbf24] border-b-[5px] md:border-b-[7px] border-b-[#92400e] shadow-lg',
    ];

    const previousScrambleStepRef = useRef(step);
    useEffect(() => {
        if (previousScrambleStepRef.current === step) return;
        previousScrambleStepRef.current = step;
        setBankWords(getWordsFromStep());
        setConstructedWords([]);
        setMistakenWordId(null);
    }, [step, getWordsFromStep]);

    const handleWordClick = (clickedWord: typeof initialWords[0]) => {
        if (isAnswerRevealed || mistakenWordId !== null) return;
        const correctText = (step.correctSentence || step.scrambledSentence || (step as any).sentence || '').trim();
        const correctWordArray = correctText ? correctText.split(/\s+/).filter(Boolean) : [];
        const nextCorrectWord = correctWordArray[constructedWords.length];
        if (clickedWord.word === nextCorrectWord) {
            playSound('correct');
            setConstructedWords(prev => [...prev, clickedWord]);
            setBankWords(prev => prev.filter(w => w.id !== clickedWord.id));
            setMistakenWordId(null);
        } else {
            playSound('incorrect');
            setMistakenWordId(clickedWord.id);
            setTimeout(() => { setMistakenWordId(null); }, 820);
        }
    };
      
    const handleRemoveFromConstructed = (wordIndex: number) => {
        if (isAnswerRevealed) return;
        playSound('pop');
        const removed = constructedWords.slice(wordIndex);
        setConstructedWords(prev => prev.slice(0, wordIndex));
        setBankWords(prev => [...prev, ...removed].sort((a, b) => a.id - b.id));
    };

    const handleResetScramble = () => {
        playSound('pop');
        setBankWords(getWordsFromStep());
        setConstructedWords([]);
        setMistakenWordId(null);
    };

    useEffect(() => {
        if (!isAnswerRevealed && bankWords.length === 0 && constructedWords.length > 0) {
            const userAnswer = constructedWords.map(w => w.word).join(' ');
            onAnswer(userAnswer);
        }
    }, [bankWords.length, constructedWords, isAnswerRevealed, onAnswer]);

    const skipAutoNextOnMountRef = useRef(Boolean(answer?.isCorrect));
    useEffect(() => {
        if (answer?.isCorrect && !isTeacher) {
            if (skipAutoNextOnMountRef.current) {
                skipAutoNextOnMountRef.current = false;
                return;
            }
            const timeoutId = setTimeout(() => { onCorrectAndNext(); }, 1500);
            return () => clearTimeout(timeoutId);
        }
    }, [answer, onCorrectAndNext, isTeacher]);

    const persistableState = { bankWords, constructedWords };
    const serializedPersistableState = JSON.stringify(persistableState);
    const lastSentStateRef = useRef(serializedPersistableState);
    useEffect(() => {
        if (lastSentStateRef.current === serializedPersistableState) return;
        lastSentStateRef.current = serializedPersistableState;
        onStateChange?.(persistableState);
        // eslint-disable-next-line react-hooks/exhaustive-deps
    }, [serializedPersistableState]);

    const getInstructionClass = () => {
        if (!isTeacher) return "text-sm md:text-base";
        if (fontSizeScale === 'xl' || fontSizeScale === 'huge') return "text-2xl md:text-4xl py-3 px-8";
        if (fontSizeScale === 'lg') return "text-xl md:text-3xl py-2.5 px-7";
        if (fontSizeScale === 'xs') return "text-base md:text-lg py-2 px-5";
        return "text-xl md:text-2xl py-2.5 px-6";
    };

    const getConstructedWordClass = () => {
        if (!isTeacher) return "px-3 py-1.5 md:px-8 md:py-4 md:text-2xl text-sm border-b-[4px] md:border-b-[6px]";
        if (fontSizeScale === 'xl' || fontSizeScale === 'huge') {
            return "text-3xl sm:text-4xl md:text-5xl lg:text-6xl px-6 sm:px-8 md:px-12 py-3.5 sm:py-5 md:py-7 rounded-2xl md:rounded-3xl border-b-[6px] md:border-b-[10px]";
        }
        if (fontSizeScale === 'lg') {
            return "text-2xl sm:text-3xl md:text-4xl lg:text-5xl px-5 sm:px-7 md:px-10 py-3 sm:py-4 md:py-6 rounded-2xl border-b-[5px] md:border-b-[8px]";
        }
        if (fontSizeScale === 'xs') {
            return "text-lg md:text-xl px-4 py-2 rounded-xl border-b-[4px]";
        }
        // normal / sm / md
        return "text-2xl sm:text-3xl md:text-4xl px-5 sm:px-7 md:px-9 py-3 sm:py-4 md:py-5 rounded-2xl border-b-[4px] md:border-b-[6px]";
    };

    const getBankWordClass = () => {
        if (!isTeacher) return "text-sm min-h-10 h-auto py-2 px-3.5 md:text-2xl md:min-h-16 md:px-8";
        if (fontSizeScale === 'xl' || fontSizeScale === 'huge') {
            return "text-3xl sm:text-4xl md:text-5xl lg:text-6xl min-h-[5.5rem] md:min-h-[7rem] px-8 sm:px-10 md:px-14 rounded-2xl md:rounded-3xl border-b-[6px] md:border-b-[10px]";
        }
        if (fontSizeScale === 'lg') {
            return "text-2xl sm:text-3xl md:text-4xl lg:text-5xl min-h-[4.75rem] md:min-h-[6rem] px-7 sm:px-8 md:px-12 rounded-2xl border-b-[5px] md:border-b-[8px]";
        }
        if (fontSizeScale === 'xs') {
            return "text-lg md:text-xl min-h-[3.5rem] px-5 rounded-xl border-b-[4px]";
        }
        // normal / sm / md
        return "text-xl sm:text-2xl md:text-3xl min-h-[3.5rem] md:min-h-[4.25rem] px-5 sm:px-7 md:px-9 rounded-2xl border-b-[4px] md:border-b-[6px]";
    };

    return (
        <div
            className={cn(
                "w-full h-full flex flex-col justify-between text-center overflow-hidden shadow-2xl transition-colors duration-300",
                (isFullscreen || isTeacher)
                    ? "min-h-0 gap-2.5 sm:gap-3.5 md:gap-4 rounded-none border-0 p-3 sm:p-4 md:p-5 pb-20 sm:pb-24 md:pb-24"
                    : "min-h-[72vh] gap-4 md:gap-6 p-4 sm:p-6 md:p-8 rounded-3xl",
                isGame3D
                    ? ((isFullscreen || isTeacher) ? "bg-[#5b3314]" : "border-[3px] border-[#8b562b] bg-[#5b3314]")
                    : themeStyles.arenaClass
            )}
            style={isGame3D
                ? { backgroundImage: 'radial-gradient(circle at 50% 0%, rgba(255, 209, 102, 0.22), transparent 60%), linear-gradient(180deg, #623716 0%, #4b280e 100%)' }
                : themeStyles.arenaGlow ? { backgroundImage: `radial-gradient(circle at 18% 12%, ${themeStyles.arenaGlow}, transparent 55%)` } : undefined}
        >
            <div className={cn(
                "flex flex-wrap items-center justify-between gap-3 px-4 py-2.5 rounded-2xl border-2",
                isGame3D ? "bg-black/25 border-[#a87040]/50" : themeStyles.headerBarClass
            )}>
                <p className={cn(
                    "font-black rounded-full inline-flex items-center gap-2 border-2 border-b-[4px] shadow-md",
                    isGame3D ? "bg-gradient-to-b from-[#fffdf6] to-[#f3ead2] text-[#3d230d] border-[#c9b07a]" : themeStyles.headerPillClass,
                    getInstructionClass()
                )}>
                    🧩 Kelimeleri doğru sıraya dizerek cümleyi kur!
                </p>
                {!isAnswerRevealed && constructedWords.length > 0 && (
                    <button
                        type="button"
                        onClick={handleResetScramble}
                        className={cn(
                            "px-5 py-2.5 rounded-2xl text-xs sm:text-sm font-black border-2 border-b-[5px] active:translate-y-0.5 shadow-lg flex items-center gap-1.5 cursor-pointer",
                            themeStyles.retryBtnClass
                        )}
                        title="Cümleyi sıfırla"
                    >
                        <RotateCcw className="w-4 h-4" /> Sıfırla
                    </button>
                )}
            </div>
             
             <div className={cn(
                 "relative flex-1 flex flex-wrap justify-center items-center content-center gap-2.5 sm:gap-4 md:gap-5 p-4 sm:p-5 md:p-7 rounded-[28px] border-[3px]",
                 isGame3D
                    ? "bg-gradient-to-b from-[#fffdf6] to-[#f3ead2] border-[#d6c096] shadow-[inset_0_4px_14px_rgba(91,51,20,0.16),0_10px_0_#3a1f09,0_20px_34px_rgba(0,0,0,0.35)]"
                    : themeStyles.trayClass,
                 isTeacher ? "min-h-[7.5rem] md:min-h-[10rem]" : "min-h-[8rem] md:min-h-[13rem]"
             )}>
                {constructedWords.map((wordObj, idx) => (
                    <div 
                        key={wordObj.id} 
                        onClick={() => handleRemoveFromConstructed(idx)}
                        title={!isAnswerRevealed ? "Geri almak için tıklayın" : undefined}
                        className={cn(
                            "font-black animate-in zoom-in duration-200 border-2",
                            !isAnswerRevealed && "cursor-pointer hover:opacity-90",
                            wordColors[wordObj.id % wordColors.length], 
                            getConstructedWordClass()
                        )}
                    >
                        {wordObj.word}
                    </div>
                ))}
                {constructedWords.length === 0 && (
                    <span className={cn(
                        "font-bold italic select-none",
                        isGame3D ? "text-[#8b6f47]" : themeStyles.emptyTrayTextClass,
                        isTeacher ? (fontSizeScale === 'xl' || fontSizeScale === 'huge' ? "text-2xl md:text-4xl" : "text-xl md:text-2xl") : "text-base md:text-2xl"
                    )}>
                        Kelimelere tıklayarak cümleni bu alana kur...
                    </span>
                )}
            </div>

            {isAnswerRevealed ? (
                 <div className="text-center animate-in slide-in-from-bottom-4">
                    <div className={cn("inline-flex items-center gap-3 md:gap-4 bg-[#22a866] text-white rounded-2xl border-2 border-[#5cd49c] border-b-[6px] border-b-[#12663d] shadow-xl", isTeacher ? "px-8 md:px-12 py-4 md:py-5" : "px-6 py-3 md:px-8 md:py-4")}>
                        <CheckCircle2 className={cn(isTeacher ? "h-10 w-10 md:h-12 md:w-12" : "h-6 w-6")}/>
                        <span className={cn("font-black", isTeacher ? (fontSizeScale === 'xl' || fontSizeScale === 'huge' ? "text-3xl md:text-4xl" : "text-2xl md:text-3xl") : "text-base md:text-xl")}>Harika, doğru cümle!</span>
                    </div>
                </div>
            ) : (
                <div className={cn(
                    "flex flex-wrap justify-center gap-2.5 sm:gap-4 md:gap-5 p-3 sm:p-4 rounded-2xl border",
                    isGame3D ? "bg-black/20 border-[#a87040]/40" : themeStyles.isLight ? "bg-slate-100 border-slate-300" : "bg-black/25 border-white/15"
                )}>
                    {bankWords.map((item) => (
                        <div
                            key={item.id}
                            onClick={() => handleWordClick(item)}
                            className={cn(
                                "font-black transition-all duration-200 active:border-b-2 active:translate-y-1 md:active:translate-y-1.5 cursor-pointer flex items-center justify-center hover:-translate-y-0.5 md:hover:-translate-y-1 select-none",
                                wordColors[item.id % wordColors.length],
                                getBankWordClass(),
                                mistakenWordId === item.id && "!bg-rose-600 !border-rose-900 !text-white animate-shake shadow-none"
                            )}
                        >
                            {mistakenWordId === item.id && <X className={cn("mr-2", isTeacher ? "h-8 w-8 md:h-10 md:w-10" : "h-4 w-4 md:h-6 md:w-6")} />}
                            {item.word}
                        </div>
                    ))}
                </div>
            )}
        </div>
    );
};


// 9. HtmlSlidePlayer
export function HtmlSlidePlayer({
    step,
    onSlideScrolledToEnd,
    presentationTheme,
    fontSizeScale = 'normal',
    isTeacher: propIsTeacher,
}: {
    step: HtmlSlideStep;
    onSlideScrolledToEnd: () => void;
    presentationTheme?: string;
    fontSizeScale?: 'xs' | 'sm' | 'md' | 'lg' | 'xl' | 'normal' | 'huge' | string;
    isTeacher?: boolean;
}) {
    const authIsTeacher = useTeacherMode();
    const isTeacher = typeof propIsTeacher === 'boolean' ? propIsTeacher : authIsTeacher;
    const containerRef = useRef<HTMLDivElement>(null);
    const iframeRef = useRef<HTMLIFrameElement>(null);
    const isLightSlide = presentationTheme === 'clean-light' || presentationTheme === 'sketchnote' || presentationTheme === 'editorial-gold';

    const [isPlayerFullscreen, setIsPlayerFullscreen] = useState(false);
    const [autoFit, setAutoFit] = useState(true);
    const autoFitRef = useRef(true);
    autoFitRef.current = autoFit;

    const getScalePercentFromProp = useCallback(() => {
        if (fontSizeScale === 'huge' || fontSizeScale === 'xl') return 135;
        if (fontSizeScale === 'lg') return 120;
        if (fontSizeScale === 'xs') return 85;
        if (fontSizeScale === 'sm') return 95;
        return 105;
    }, [fontSizeScale]);

    const [fontPercent, setFontPercent] = useState<number>(() => getScalePercentFromProp());
    const fontPercentRef = useRef(fontPercent);
    fontPercentRef.current = fontPercent;
    const isFirstScaleMount = useRef(true);

    // Dış sunum üst çubuğundaki A- / A+ değişince manuel ölçeği senkronize et
    useEffect(() => {
        if (isFirstScaleMount.current) {
            isFirstScaleMount.current = false;
            return;
        }
        setAutoFit(false);
        autoFitRef.current = false;
        setFontPercent(getScalePercentFromProp());
    }, [fontSizeScale, getScalePercentFromProp]);

    const applyRootFontSizeToIframe = useCallback((percentOverride?: number) => {
        const doc = iframeRef.current?.contentDocument;
        if (!doc?.documentElement) return;
        const pct = percentOverride ?? fontPercentRef.current;
        const basePx = (16 * pct) / 100;
        doc.documentElement.style.setProperty('font-size', `${basePx}px`, 'important');
    }, []);

    // Mevcut aktif slaytı kaydırmaya gerek kalmadan tek ekrana sığdır (binary search rem ölçeği)
    const fitSlideToViewport = useCallback(() => {
        const win = iframeRef.current?.contentWindow;
        const doc = iframeRef.current?.contentDocument;
        if (!win || !doc?.documentElement || !doc.body) return;

        const targetH = win.innerHeight;
        const targetW = win.innerWidth;
        if (targetH < 120 || targetW < 120) return;

        let low = 10;    // %62.5 alt sınır
        let high = 22.5; // %140.6 üst sınır
        let best = low;

        for (let i = 0; i < 8; i++) {
            const mid = (low + high) / 2;
            doc.documentElement.style.setProperty('font-size', `${mid}px`, 'important');
            const middleWrapper = doc.querySelector('#presentation-container > div:nth-child(2)') as HTMLElement | null;
            const h = doc.documentElement.scrollHeight;
            const w = doc.documentElement.scrollWidth;
            const middleFits = !middleWrapper || middleWrapper.scrollHeight <= middleWrapper.clientHeight + 2;
            if (h <= targetH + 2 && w <= targetW + 2 && middleFits) {
                best = mid;
                low = mid;
            } else {
                high = mid;
            }
        }

        const snappedPx = Math.round(best * 10) / 10;
        doc.documentElement.style.setProperty('font-size', `${snappedPx}px`, 'important');
        const nextPercent = Math.max(60, Math.min(150, Math.round((snappedPx / 16) * 100)));
        setFontPercent(nextPercent);
        fontPercentRef.current = nextPercent;
    }, []);

    const updateFontPercent = useCallback((nextValue: number) => {
        const clamped = Math.max(60, Math.min(200, nextValue));
        setAutoFit(false);
        autoFitRef.current = false;
        setFontPercent(clamped);
        fontPercentRef.current = clamped;
        applyRootFontSizeToIframe(clamped);
    }, [applyRootFontSizeToIframe]);

    const handleEnableAutoFit = useCallback(() => {
        setAutoFit(true);
        autoFitRef.current = true;
        fitSlideToViewport();
    }, [fitSlideToViewport]);

    const togglePlayerFullscreen = useCallback(async () => {
        const el = containerRef.current;
        if (!isPlayerFullscreen) {
            setIsPlayerFullscreen(true);
            try {
                if (el?.requestFullscreen && !document.fullscreenElement) {
                    await el.requestFullscreen();
                }
            } catch {
                // CSS fixed inset-0 tam ekran her durumda çalışır
            }
        } else {
            setIsPlayerFullscreen(false);
            try {
                if (document.fullscreenElement) {
                    await document.exitFullscreen();
                }
            } catch {
                // yoksay
            }
        }
    }, [isPlayerFullscreen]);

    useEffect(() => {
        const onFsChange = () => {
            if (!document.fullscreenElement) {
                setIsPlayerFullscreen(false);
            }
        };
        const onKeyDown = (e: KeyboardEvent) => {
            if (e.key === 'Escape' && isPlayerFullscreen) {
                setIsPlayerFullscreen(false);
            }
        };
        document.addEventListener('fullscreenchange', onFsChange);
        window.addEventListener('keydown', onKeyDown);
        return () => {
            document.removeEventListener('fullscreenchange', onFsChange);
            window.removeEventListener('keydown', onKeyDown);
        };
    }, [isPlayerFullscreen]);

    useEffect(() => {
        if (!autoFit) {
            applyRootFontSizeToIframe();
        }
    }, [fontPercent, autoFit, applyRootFontSizeToIframe]);

    // Tam ekran değişiminde iframe'e bottom-dock boşluğunu kaldırıp yeniden ekrana sığdır
    useEffect(() => {
        const doc = iframeRef.current?.contentDocument;
        if (doc?.body) {
            doc.body.classList.toggle('smartboard-fullscreen', isPlayerFullscreen);
        }
        if (autoFitRef.current) {
            const t1 = setTimeout(fitSlideToViewport, 60);
            const t2 = setTimeout(fitSlideToViewport, 250);
            return () => {
                clearTimeout(t1);
                clearTimeout(t2);
            };
        }
    }, [isPlayerFullscreen, fitSlideToViewport]);

    const fullDocument = useMemo(() => {
        let content = step.htmlContent || '';
        const initialPx = (16 * fontPercentRef.current) / 100;

        const smartboardStyleBlock = `
    <link href="https://fonts.googleapis.com/css2?family=Baloo+2:wght@600;700;800&family=Nunito:wght@500;600;700;800;900&family=Plus+Jakarta+Sans:wght@400;500;600;700;800;900&display=swap" rel="stylesheet">
    <style id="smartboard-html-enhancer">
        html {
            font-size: ${initialPx}px !important;
            width: 100% !important;
            height: 100% !important;
        }
        html, body {
            font-family: 'Nunito', 'Plus Jakarta Sans', system-ui, -apple-system, sans-serif;
            margin: 0 !important;
            padding: 0 !important;
            width: 100% !important;
            min-height: 100vh !important;
            overflow-x: hidden !important;
            box-sizing: border-box !important;
        }
        *, *::before, *::after {
            box-sizing: border-box;
        }
        h1, h2, h3, .font-display {
            font-family: 'Baloo 2', 'Nunito', sans-serif;
        }
        #presentation-container {
            width: 100% !important;
            max-width: 100% !important;
            min-height: 100vh !important;
            height: auto !important;
            max-height: none !important;
            border-radius: 0 !important;
            border: 0 !important;
            padding: 0.55rem 0.9rem ${isTeacher ? '4rem' : '0.75rem'} 0.9rem !important;
            gap: 0.55rem !important;
            display: flex !important;
            flex-direction: column !important;
            justify-content: space-between !important;
            overflow-y: auto !important;
            overflow-x: hidden !important;
        }
        body.smartboard-fullscreen #presentation-container {
            padding-bottom: 0.75rem !important;
        }
        #presentation-container > div:first-child {
            padding-right: 11.5rem !important;
            min-height: 2.85rem !important;
            flex-shrink: 0 !important;
        }
        @media (min-width: 640px) {
            #presentation-container > div:first-child {
                padding-right: 18rem !important;
            }
        }
        #presentation-container > div:nth-child(2) {
            flex: 1 1 auto !important;
            display: flex !important;
            flex-direction: column !important;
            align-items: stretch !important;
            justify-content: flex-start !important;
            width: 100% !important;
            min-height: 0 !important;
            overflow-y: auto !important;
            padding: 0 !important;
        }
        #presentation-container > div:last-child {
            flex-shrink: 0 !important;
        }
        #presentation-container .slide-page:not(.hidden) {
            width: 100% !important;
            max-width: 100% !important;
            margin: auto 0 !important;
            display: flex !important;
            flex-direction: column !important;
            justify-content: flex-start !important;
        }
        #presentation-container .slide-page:not(.hidden) > div {
            width: 100% !important;
            max-width: 100% !important;
            min-height: 0 !important;
            flex: 1 1 auto !important;
        }
        #presentation-container #slide-counter {
            white-space: nowrap !important;
            flex-shrink: 0 !important;
            display: inline-flex !important;
            align-items: center !important;
            justify-content: center !important;
        }
        @media (min-width: 768px) {
            body > div:not(#presentation-container),
            body > main,
            body > section {
                width: 100% !important;
                max-width: 100% !important;
                flex: 1 1 auto !important;
            }
        }
        ::-webkit-scrollbar {
            width: 8px;
        }
        ::-webkit-scrollbar-track {
            background: ${isLightSlide ? '#f3ead2' : '#0f2f40'};
        }
        ::-webkit-scrollbar-thumb {
            background: ${isLightSlide ? '#d6c59f' : '#2f6b45'};
            border-radius: 4px;
        }
        ::-webkit-scrollbar-thumb:hover {
            background: #f0b429;
        }
    </style>`;

        if (content.includes('<html') || content.includes('<!DOCTYPE')) {
            if (!content.includes('tailwindcss')) {
                content = content.replace(/<head([^>]*)>/i, `<head$1><script src="https://cdn.tailwindcss.com"></script>`);
            }
            if (content.includes('</head>')) {
                content = content.replace(/<\/head>/i, `${smartboardStyleBlock}\n</head>`);
            } else {
                content = `${smartboardStyleBlock}\n${content}`;
            }
            return content;
        }

        return `<!DOCTYPE html>
<html lang="tr" class="${isLightSlide ? '' : 'dark'}" style="font-size: ${initialPx}px;">
<head>
    <meta charset="UTF-8">
    <meta name="viewport" content="width=device-width, initial-scale=1.0">
    <script src="https://cdn.tailwindcss.com"></script>
    <script>
        tailwind.config = {
            darkMode: 'class',
            theme: {
                extend: {
                    colors: {
                        brand: {
                            500: '#6366f1',
                        }
                    },
                    keyframes: {
                        float: {
                            '0%, 100%': { transform: 'translateY(0px)' },
                            '50%': { transform: 'translateY(-8px)' },
                        },
                        shimmer: {
                            '0%': { backgroundPosition: '-200% 0' },
                            '100%': { backgroundPosition: '200% 0' },
                        }
                    },
                    animation: {
                        float: 'float 3.5s ease-in-out infinite',
                        shimmer: 'shimmer 2.5s linear infinite',
                    }
                }
            }
        }
    </script>
    ${smartboardStyleBlock}
    <style>
        html, body {
            background: ${isLightSlide ? 'linear-gradient(180deg, #fffdf6 0%, #f3ead2 100%)' : 'linear-gradient(135deg, #1c3b2c 0%, #0f2f40 100%)'};
            color: ${isLightSlide ? '#1f2a24' : '#f8fafc'};
        }
    </style>
</head>
<body class="${isLightSlide ? 'text-[#1f2a24]' : 'text-slate-100'} ${isPlayerFullscreen ? 'smartboard-fullscreen' : ''} w-full min-h-screen flex flex-col items-stretch justify-start overflow-x-hidden">
    ${content}
</body>
</html>`;
        // fontPercent / isPlayerFullscreen değişimlerinde iframe'i yeniden yüklemeden DOM'u güncelliyoruz
        // eslint-disable-next-line react-hooks/exhaustive-deps
    }, [step.htmlContent, isLightSlide, isTeacher]);

    useEffect(() => {
        setAutoFit(true);
        autoFitRef.current = true;
    }, [step]);

    useEffect(() => {
        const iframe = iframeRef.current;
        let observer: MutationObserver | null = null;
        let resizeObserver: ResizeObserver | null = null;
        let rafId: number | null = null;

        const scheduleFit = () => {
            if (!autoFitRef.current) return;
            if (rafId !== null) cancelAnimationFrame(rafId);
            rafId = requestAnimationFrame(() => {
                fitSlideToViewport();
            });
        };

        const handleScroll = () => {
            if (iframe?.contentWindow) {
                const { scrollTop, scrollHeight, clientHeight } = iframe.contentWindow.document.documentElement;
                if (scrollHeight - scrollTop - clientHeight < 10) onSlideScrolledToEnd();
            }
        };

        const handleLoad = () => {
            const contentWindow = iframe?.contentWindow;
            const doc = iframe?.contentDocument;
            if (doc?.body) {
                doc.body.classList.toggle('smartboard-fullscreen', isPlayerFullscreen);
                observer = new MutationObserver(() => scheduleFit());
                observer.observe(doc.body, {
                    attributes: true,
                    attributeFilter: ['class'],
                    childList: true,
                    subtree: true,
                });
            }
            if (autoFitRef.current) {
                fitSlideToViewport();
                setTimeout(fitSlideToViewport, 120);
                setTimeout(fitSlideToViewport, 400);
            } else {
                applyRootFontSizeToIframe();
            }
            if (contentWindow) {
                const checkScrollability = () => {
                    const { scrollHeight, clientHeight } = contentWindow.document.documentElement;
                    if (scrollHeight <= clientHeight + 10) onSlideScrolledToEnd();
                };
                checkScrollability();
                setTimeout(checkScrollability, 500);
                contentWindow.addEventListener('scroll', handleScroll);
                contentWindow.addEventListener('touchmove', handleScroll);
            }
        };

        if (iframe) {
            iframe.addEventListener('load', handleLoad);
            if (typeof ResizeObserver !== 'undefined') {
                resizeObserver = new ResizeObserver(() => scheduleFit());
                resizeObserver.observe(iframe);
            }
        }

        return () => {
            if (rafId !== null) cancelAnimationFrame(rafId);
            observer?.disconnect();
            resizeObserver?.disconnect();
            if (iframe?.contentWindow) {
                iframe.contentWindow.removeEventListener('scroll', handleScroll);
                iframe.contentWindow.removeEventListener('touchmove', handleScroll);
            }
            if (iframe) iframe.removeEventListener('load', handleLoad);
        };
    }, [step, onSlideScrolledToEnd, fitSlideToViewport, applyRootFontSizeToIframe, isPlayerFullscreen]);

    return (
        <div
            ref={containerRef}
            className={cn(
                "w-full h-full overflow-hidden transition-colors",
                isPlayerFullscreen ? "fixed inset-0 z-[220] w-screen h-screen" : "relative",
                isLightSlide ? "bg-[#f3ead2]" : "bg-[#1c3b2c]"
            )}
        >
            {/* Akıllı Tahta & Masaüstü İçin Font, Ekrana Sığdır ve Tam Ekran Kontrol Çubuğu */}
            <div
                className="absolute top-2.5 right-3 z-30 flex items-center gap-1 px-2 py-1 rounded-xl bg-[#142b20]/95 border-2 border-[#f0b429]/75 shadow-[0_6px_18px_rgba(0,0,0,0.45)] backdrop-blur-md select-none"
                onClick={(e) => e.stopPropagation()}
            >
                <button
                    type="button"
                    onClick={() => updateFontPercent(fontPercent - 10)}
                    disabled={fontPercent <= 60}
                    className="h-8 px-2.5 rounded-lg bg-white/15 hover:bg-white/25 disabled:opacity-35 text-white font-black text-xs sm:text-sm border-b-2 border-black/30 active:translate-y-0.5 transition-all cursor-pointer"
                    title="Yazıyı Küçült"
                >
                    A-
                </button>
                <span className="min-w-[2.9rem] text-center font-black text-xs text-[#ffd166] tabular-nums">
                    %{fontPercent}
                </span>
                <button
                    type="button"
                    onClick={() => updateFontPercent(fontPercent + 10)}
                    disabled={fontPercent >= 200}
                    className="h-8 px-2.5 rounded-lg bg-[#22a866] hover:bg-[#27bc74] disabled:opacity-35 text-white font-black text-xs sm:text-sm border-b-2 border-[#12663d] active:translate-y-0.5 transition-all cursor-pointer"
                    title="Yazıyı Büyüt"
                >
                    A+
                </button>
                <button
                    type="button"
                    onClick={handleEnableAutoFit}
                    className={cn(
                        "h-8 px-2.5 rounded-lg font-black text-xs border-b-2 flex items-center gap-1 active:translate-y-0.5 transition-all cursor-pointer",
                        autoFit
                            ? "bg-[#ffd166] text-[#3d230d] border-[#c49218]"
                            : "bg-white/15 hover:bg-white/25 text-white border-black/30"
                    )}
                    title="Slaytı Tek Ekrana Otomatik Sığdır"
                >
                    <Maximize className="w-3.5 h-3.5" />
                    <span className="hidden sm:inline">Sığdır</span>
                </button>
                <button
                    type="button"
                    onClick={togglePlayerFullscreen}
                    className="h-8 px-2.5 rounded-lg bg-[#2f7be8] hover:bg-[#3f8af5] text-white font-black text-xs border-b-2 border-[#1b4f9c] flex items-center gap-1 active:translate-y-0.5 transition-all cursor-pointer"
                    title={isPlayerFullscreen ? "Tam Ekrandan Çık (ESC)" : "Tam Ekran"}
                >
                    {isPlayerFullscreen ? <Minimize2 className="w-3.5 h-3.5" /> : <Maximize2 className="w-3.5 h-3.5" />}
                    <span className="hidden sm:inline">{isPlayerFullscreen ? "Küçült" : "Tam Ekran"}</span>
                </button>
            </div>

            <iframe 
                ref={iframeRef} 
                srcDoc={fullDocument} 
                className="w-full h-full border-0" 
                title={step.title} 
                sandbox="allow-scripts allow-same-origin"
                style={{ overflowY: 'auto', WebkitOverflowScrolling: 'touch' }}
            />
        </div>
    );
}

// 10. DrawingCanvas (YENİ NESİL ÇİZİM & AKILLI TAHTA ARACI)
export function DrawingCanvas({ stepIndex, presentationTheme = 'sketchnote', hideHandle = false }: { stepIndex?: number; presentationTheme?: string; hideHandle?: boolean }) {
    const isTeacher = useTeacherMode();
    const [isOpen, setIsOpen] = useState(false);

    // PDF gibi odak adımlarında çizim tahtası kendiliğinden kapanır, kulakçık gizlenir
    useEffect(() => {
        if (hideHandle) setIsOpen(false);
    }, [hideHandle]);

    // Klavye kısayolu 'D'
    useEffect(() => {
        const handleKeyDown = (e: KeyboardEvent) => {
            if (hideHandle) return;
            if (['INPUT', 'TEXTAREA'].includes((e.target as HTMLElement)?.tagName)) return;
            if (e.key === 'd' || e.key === 'D') {
                e.preventDefault();
                setIsOpen(prev => !prev);
            }
        };
        window.addEventListener('keydown', handleKeyDown);
        return () => window.removeEventListener('keydown', handleKeyDown);
    }, [hideHandle]);

    if (!isTeacher) return null;

    const isLightBoard = presentationTheme === 'clean-light' || presentationTheme === 'editorial-gold';
    const isSketchnote = presentationTheme === 'sketchnote';
    const isLightTheme = presentationTheme === 'clean-light' || presentationTheme === 'editorial-gold' || presentationTheme === 'warm-paper' || presentationTheme === 'nordic-slate';
    const isGame3D = presentationTheme === 'game-3d';

    return (
        <>
            <PresentationDrawingBoard
                isOpen={isOpen}
                onClose={() => setIsOpen(false)}
                isDarkMode={!isSketchnote && !isLightBoard}
            />

            {/* Sağ Altta Şık Hızlı Çizim Butonu */}
            {!isOpen && !hideHandle && (
                <div className="fixed bottom-20 right-4 z-40">
                    <button
                        onClick={() => setIsOpen(true)}
                        className={cn(
                            "w-12 h-12 rounded-full flex items-center justify-center transition-all hover:scale-105 active:scale-95 group backdrop-blur-xl",
                            isSketchnote
                                ? "bg-[#fefce8] hover:bg-[#fef08a] text-[#1e293b] border-2 border-[#1e293b] shadow-[3px_3px_0_#1e293b]"
                                : isLightBoard
                                ? "bg-white hover:bg-indigo-50 text-indigo-700 border border-slate-200 shadow-lg shadow-slate-900/10"
                                : isGame3D
                                ? "bg-slate-900/95 hover:bg-slate-800 text-amber-300 border-2 border-amber-400/60 border-b-4 border-b-amber-600 shadow-xl"
                                : "bg-slate-900/90 hover:bg-slate-800 text-cyan-400 border-2 border-cyan-500/40 shadow-[0_0_25px_rgba(6,182,212,0.4)]"
                        )}
                        title="Canlı Çizim & Tahta (D)"
                    >
                        <Pencil className="w-5 h-5 group-hover:rotate-12 transition-transform" />
                    </button>
                </div>
            )}
        </>
    );
}

// --- 11. ConceptMapPlayer (Dallanmış Ağaç) ---
export function ConceptMapPlayer({ step, isFullscreen, presentationTheme = 'sketchnote' }: { step: ConceptMapStep, isFullscreen: boolean, presentationTheme?: string }) {
    const isTeacher = useTeacherMode();
    const { nodes, edges } = step.mapData || { nodes: [], edges: [] };
    const containerRef = useRef<HTMLDivElement>(null);

    const [positions, setPositions] = useState<Record<string, { x: number, y: number }>>({});
    const [focusedNodeId, setFocusedNodeId] = useState<string | null>(null);

    const isSketchnote = presentationTheme === 'sketchnote';
    const isLightTheme = presentationTheme === 'clean-light' || presentationTheme === 'editorial-gold' || presentationTheme === 'warm-paper' || presentationTheme === 'nordic-slate';
    const isGame3D = presentationTheme === 'game-3d';
    const isLightCanvas = isSketchnote || isLightTheme;
    
    // Ağacı oluştururken merkeze alacağımız düğümü bul
    const rootNode = nodes.find(n => n.isCentral) || nodes[0];

    useEffect(() => {
        if (!rootNode) return;
        setFocusedNodeId(null);
        
        const newPos: Record<string, { x: number, y: number }> = {};
        const W = 800; 
        const H = 600; 
        
        newPos[rootNode.id] = { x: W / 2, y: H / 2 };

        const l1Edges = edges.filter(e => e.from === rootNode.id || e.to === rootNode.id);
        const l1Ids = l1Edges.map(e => e.from === rootNode.id ? e.to : e.from);
        
        const R1 = 175; 
        l1Ids.forEach((id, i) => {
            const angle = i * ((2 * Math.PI) / l1Ids.length);
            newPos[id] = { 
                x: (W / 2) + Math.cos(angle) * R1, 
                y: (H / 2) + Math.sin(angle) * R1 
            };
            
            const l2Edges = edges.filter(e => (e.from === id || e.to === id) && !newPos[e.from] && !newPos[e.to]);
            const l2Ids = l2Edges.map(e => e.from === id ? e.to : e.from);
            
            const R2 = 135; 
            l2Ids.forEach((l2Id, j) => {
                const spread = Math.PI / 1.5; 
                const startAngle = angle - (spread / 2);
                const stepAngle = l2Ids.length > 1 ? spread / (l2Ids.length - 1) : 0;
                const finalAngle = startAngle + (j * stepAngle);
                
                newPos[l2Id] = {
                    x: Math.max(75, Math.min(W - 75, newPos[id].x + Math.cos(finalAngle) * R2)),
                    y: Math.max(55, Math.min(H - 55, newPos[id].y + Math.sin(finalAngle) * R2))
                };
            });
        });
        
        nodes.forEach((n, idx) => {
            if (!newPos[n.id]) {
                const angle = (idx / Math.max(1, nodes.length)) * 2 * Math.PI;
                newPos[n.id] = { 
                    x: (W / 2) + Math.cos(angle) * 260, 
                    y: (H / 2) + Math.sin(angle) * 220 
                };
            }
        });
        
        setPositions(newPos);
    }, [step]);

    if (!rootNode || Object.keys(positions).length === 0) return null;

    const connectedToFocused = new Set<string>();
    if (focusedNodeId) {
        connectedToFocused.add(focusedNodeId);
        edges.forEach(e => {
            if (e.from === focusedNodeId) connectedToFocused.add(e.to);
            if (e.to === focusedNodeId) connectedToFocused.add(e.from);
        });
    }

    return (
        <div className={cn("w-full h-full flex flex-col items-center justify-start p-2", isTeacher ? "max-w-full" : "max-w-6xl mx-auto")}>
            <div className={cn(
                "relative z-20 px-4 py-2.5 sm:px-6 sm:py-3 rounded-2xl flex-shrink-0 w-full flex flex-wrap items-center justify-between gap-2 mb-3 transition-colors",
                isSketchnote
                    ? "bg-[#fefce8] border-[2.5px] border-[#1e293b] shadow-[4px_4px_0_#1e293b]"
                    : isLightTheme
                    ? "bg-white border border-slate-200/90 shadow-md"
                    : isGame3D
                    ? "bg-slate-900/90 border-2 border-indigo-400/50 border-b-4 border-b-indigo-700 shadow-lg"
                    : "bg-slate-900/80 border border-white/15 backdrop-blur-xl shadow-lg"
            )}>
                <h2 className={cn(
                    "font-black tracking-tight",
                    isSketchnote
                        ? "font-['Caveat',cursive] text-slate-900 text-2xl sm:text-3xl"
                        : isLightTheme
                        ? "text-slate-900 text-lg sm:text-2xl"
                        : "text-white text-lg sm:text-2xl"
                )}>
                    {step.title}
                </h2>
                <span className={cn(
                    "text-[11px] font-bold px-2.5 py-1 rounded-full border",
                    isSketchnote
                        ? "bg-white border-[#1e293b]/30 text-slate-700 font-['Patrick_Hand',cursive] text-xs"
                        : isLightCanvas
                        ? "bg-slate-100 border-slate-200 text-slate-600"
                        : "bg-white/10 border-white/15 text-slate-300"
                )}>
                    {focusedNodeId ? "Vurgulanan dal (temizlemek için boşluğa tıkla)" : "Düğüme tıkla vurgula • Sürükle düzenle"}
                </span>
            </div>

            <div className="w-full flex-1 flex items-center justify-center pb-2 px-1 sm:px-3 min-h-0 overflow-x-auto">
                <div
                    ref={containerRef}
                    onClick={() => setFocusedNodeId(null)}
                    className={cn(
                        "relative w-full min-w-[600px] sm:min-w-0 max-w-5xl aspect-[4/3] max-h-[68vh] min-h-[360px] rounded-3xl overflow-hidden transition-colors",
                        isSketchnote
                            ? "bg-[#fffdf9] bg-[radial-gradient(#cbd5e1_1px,transparent_1px)] [background-size:20px_20px] border-[3px] border-[#1e293b] shadow-[6px_6px_0_#1e293b]"
                            : isLightTheme
                            ? "bg-white border border-slate-200 shadow-xl"
                            : isGame3D
                            ? "bg-slate-900/85 border-2 border-indigo-400/50 border-b-[6px] border-b-indigo-800 shadow-2xl"
                            : "bg-slate-900/75 backdrop-blur-xl border border-white/15 shadow-2xl"
                    )}
                >
                    {/* SVG Çizgiler */}
                    <svg className="absolute inset-0 w-full h-full pointer-events-none z-0" viewBox="0 0 800 600" preserveAspectRatio="none">
                        <defs>
                            <linearGradient id="edgeGradientLight" x1="0%" y1="0%" x2="100%" y2="100%">
                                <stop offset="0%" stopColor="#4f46e5" />
                                <stop offset="100%" stopColor="#9333ea" />
                            </linearGradient>
                            <linearGradient id="edgeGradientDark" x1="0%" y1="0%" x2="100%" y2="100%">
                                <stop offset="0%" stopColor="#38bdf8" />
                                <stop offset="100%" stopColor="#a78bfa" />
                            </linearGradient>
                        </defs>
                        {edges.map((edge, idx) => {
                            const fromPos = positions[edge.from];
                            const toPos = positions[edge.to];
                            if (!fromPos || !toPos) return null;
                            
                            const dx = toPos.x - fromPos.x;
                            const dy = toPos.y - fromPos.y;
                            const cx = fromPos.x + dx/2 - dy/5; 
                            const cy = fromPos.y + dy/2 + dx/5;
                            const isEdgeFocused = !focusedNodeId || edge.from === focusedNodeId || edge.to === focusedNodeId;

                            return (
                                <g key={idx} className="transition-opacity duration-200" style={{ opacity: isEdgeFocused ? 1 : 0.18 }}>
                                    <path 
                                        d={`M ${fromPos.x} ${fromPos.y} Q ${cx} ${cy} ${toPos.x} ${toPos.y}`}
                                        fill="none"
                                        stroke={isSketchnote ? "#1e293b" : isLightTheme ? "url(#edgeGradientLight)" : "url(#edgeGradientDark)"}
                                        strokeWidth={isEdgeFocused && focusedNodeId ? "4" : "3"}
                                        strokeDasharray={isSketchnote ? "6,5" : "7,5"}
                                        strokeLinecap="round"
                                        className="opacity-75"
                                    />
                                    {edge.label && (
                                        <g transform={`translate(${fromPos.x + dx/2}, ${fromPos.y + dy/2 - 12})`}>
                                            <rect
                                                x="-46"
                                                y="-10"
                                                width="92"
                                                height="20"
                                                rx="10"
                                                fill={isSketchnote ? "#fefce8" : isLightTheme ? "#ffffff" : "#0f172a"}
                                                stroke={isSketchnote ? "#1e293b" : isLightTheme ? "#cbd5e1" : "rgba(255,255,255,0.25)"}
                                                strokeWidth="1.2"
                                            />
                                            <text
                                                x="0"
                                                y="3.5"
                                                textAnchor="middle"
                                                fill={isSketchnote ? "#0f172a" : isLightTheme ? "#4338ca" : "#e2e8f0"}
                                                className="text-[10px] font-black uppercase tracking-wider"
                                            >
                                                {edge.label}
                                            </text>
                                        </g>
                                    )}
                                </g>
                            );
                        })}
                    </svg>

                    {/* Sürüklenebilir & Odaklanabilir Düğümler */}
                    {nodes.map((node) => {
                        const pos = positions[node.id];
                        if (!pos) return null;
                        const isCenter = node.id === rootNode.id;
                        const isDimmed = !!focusedNodeId && !connectedToFocused.has(node.id);
                        const isSelected = focusedNodeId === node.id;
                        
                        return (
                            <motion.div
                                key={node.id}
                                drag
                                dragConstraints={containerRef}
                                dragElastic={0.05}
                                dragMomentum={false}
                                onClick={(e) => {
                                    e.stopPropagation();
                                    setFocusedNodeId(prev => prev === node.id ? null : node.id);
                                }}
                                onDrag={(_, info) => {
                                    const rectWidth = containerRef.current?.clientWidth || 800;
                                    const rectHeight = containerRef.current?.clientHeight || 600;
                                    const dx = (info.delta.x / rectWidth) * 800;
                                    const dy = (info.delta.y / rectHeight) * 600;
                                    setPositions(prev => ({ 
                                        ...prev, 
                                        [node.id]: {
                                            x: Math.max(60, Math.min(740, prev[node.id].x + dx)),
                                            y: Math.max(45, Math.min(555, prev[node.id].y + dy))
                                        }
                                    }));
                                }}
                                whileDrag={{ scale: 1.07, zIndex: 50, cursor: 'grabbing' }}
                                initial={{ opacity: 0, scale: 0.85 }}
                                animate={{ opacity: isDimmed ? 0.3 : 1, scale: isSelected ? 1.05 : 1 }}
                                transition={{ opacity: { duration: 0.2 }, scale: { duration: 0.25 } }}
                                style={{
                                    position: 'absolute',
                                    left: `${(pos.x / 800) * 100}%`,
                                    top: `${(pos.y / 600) * 100}%`,
                                    x: '-50%',
                                    y: '-50%',
                                }}
                                className={cn(
                                    "pointer-events-auto cursor-grab flex items-center justify-center text-center px-3.5 py-2.5 sm:px-4 sm:py-3 rounded-2xl transition-colors select-none max-w-[210px]",
                                    isCenter
                                        ? isSketchnote
                                            ? "bg-[#fef08a] border-[2.5px] border-[#1e293b] text-slate-900 shadow-[4px_4px_0_#1e293b] min-w-[140px] z-20"
                                            : isLightTheme
                                            ? "bg-gradient-to-br from-indigo-600 to-violet-600 border-2 border-indigo-300 text-white shadow-xl shadow-indigo-500/25 min-w-[140px] z-20"
                                            : "bg-gradient-to-br from-indigo-600 via-purple-600 to-fuchsia-600 border-2 border-indigo-300/60 border-b-4 border-b-indigo-900 text-white shadow-xl min-w-[140px] z-20"
                                        : isSketchnote
                                        ? "bg-white border-2 border-[#1e293b] text-slate-900 shadow-[3px_3px_0_#1e293b] hover:bg-sky-50 min-w-[110px] z-10"
                                        : isLightTheme
                                        ? "bg-slate-50 border border-slate-300 text-slate-800 shadow-md hover:border-indigo-400 hover:bg-white min-w-[110px] z-10"
                                        : "bg-slate-800/95 border-2 border-sky-400/50 border-b-4 border-b-sky-700 text-white shadow-lg hover:border-cyan-300 min-w-[110px] z-10",
                                    isSelected && "ring-2 ring-amber-400 ring-offset-2"
                                )}
                            >
                                <span
                                    className={cn(
                                        "tracking-wide break-words leading-snug",
                                        isSketchnote
                                            ? (isCenter ? "font-['Caveat',cursive] font-black text-xl sm:text-2xl text-slate-900" : "font-['Patrick_Hand',cursive] font-bold text-base sm:text-lg text-slate-800")
                                            : (isCenter ? "font-black text-sm sm:text-lg" : "font-bold text-xs sm:text-sm")
                                    )}
                                >
                                    {node.label}
                                </span>
                            </motion.div>
                        );
                    })}
                </div>
            </div>
        </div>
    );
}

// ═══════════════════════════════════════════════════════════════════════════

// ══ 11. MatchingPlayer (WORDWALL MİMARİLİ AKILLI TAHTA TAM EKRAN EŞLEŞTİRME MOTORU) ══
export function MatchingPlayer({ 
    step, 
    onCompleted, 
    topicId, 
    isTeacher, 
    isFullscreen,
    fontSizeScale = 'normal',
    presentationTheme,
    presentationFont,
    savedState,
    onStateChange,
}: { 
    step: any; 
    onCompleted?: () => void; 
    topicId?: string; 
    isTeacher: boolean; 
    isFullscreen: boolean; 
    fontSizeScale?: 'xs' | 'sm' | 'md' | 'lg' | 'xl' | 'normal' | 'huge';
    presentationTheme?: 'game-3d' | 'sketchnote' | 'cosmic-dark' | 'vibrant-studio' | 'clean-light' | string;
    presentationFont?: 'sketchnote' | 'outfit' | 'poppins' | 'jakarta' | 'playfair';
    savedState?: any;
    onStateChange?: (state: any) => void;
}) {
    const initialSavedStateRef = useRef<any>(savedState);
    const isSketchnote = presentationTheme === 'sketchnote';
    const isLightTheme = presentationTheme === 'clean-light' || presentationTheme === 'editorial-gold' || presentationTheme === 'warm-paper' || presentationTheme === 'nordic-slate';
    
    // Tüm kavram çiftleri
    const [allPairs, setAllPairs] = useState<{ id: string; concept: string; definition: string }[]>([]);
    const [roundIndex, setRoundIndex] = useState(0);
    const [pageSize, setPageSize] = useState<number>(4); // Wordwall standardı 4'lü tur
    const [isLoading, setIsLoading] = useState(false);

    // Aktif turdaki eşleşmeler
    const [shuffledDefs, setShuffledDefs] = useState<{ id: string; text: string }[]>([]);
    const [selectedConceptId, setSelectedConceptId] = useState<string | null>(null);
    const [selectedDefId, setSelectedDefId] = useState<string | null>(null);
    const [matchedIds, setMatchedIds] = useState<Set<string>>(new Set());
    const [wrongPair, setWrongPair] = useState<{ conceptId: string; defId: string } | null>(null);
    const [isRoundFinished, setIsRoundFinished] = useState(false);
    const [isAllFinished, setIsAllFinished] = useState(false);

    // Canlı Eşleşme Renkleri
    const MATCH_COLORS = [
        { 
            card: 'bg-emerald-500 border-[3.5px] border-emerald-700 text-white shadow-[0_5px_0_#047857]', 
            badge: 'bg-emerald-700 text-white border-white/50',
            pill: 'text-emerald-100 border-emerald-300/60 bg-emerald-800/80',
            accent: 'text-emerald-100'
        },
        { 
            card: 'bg-sky-500 border-[3.5px] border-sky-700 text-white shadow-[0_5px_0_#0369a1]', 
            badge: 'bg-sky-700 text-white border-white/50',
            pill: 'text-sky-100 border-sky-300/60 bg-sky-800/80',
            accent: 'text-sky-100'
        },
        { 
            card: 'bg-purple-500 border-[3.5px] border-purple-700 text-white shadow-[0_5px_0_#7e22ce]', 
            badge: 'bg-purple-700 text-white border-white/50',
            pill: 'text-purple-100 border-purple-300/60 bg-purple-800/80',
            accent: 'text-purple-100'
        },
        { 
            card: 'bg-amber-500 border-[3.5px] border-amber-700 text-slate-950 shadow-[0_5px_0_#b45309]', 
            badge: 'bg-amber-700 text-white border-white/50',
            pill: 'text-amber-950 border-amber-800/60 bg-amber-200/90 font-black',
            accent: 'text-amber-950'
        },
        { 
            card: 'bg-rose-500 border-[3.5px] border-rose-700 text-white shadow-[0_5px_0_#be123c]', 
            badge: 'bg-rose-700 text-white border-white/50',
            pill: 'text-rose-100 border-rose-300/60 bg-rose-800/80',
            accent: 'text-rose-100'
        },
        { 
            card: 'bg-indigo-500 border-[3.5px] border-indigo-700 text-white shadow-[0_5px_0_#4338ca]', 
            badge: 'bg-indigo-700 text-white border-white/50',
            pill: 'text-indigo-100 border-indigo-300/60 bg-indigo-800/80',
            accent: 'text-indigo-100'
        },
    ];

    const [pairColorMap, setPairColorMap] = useState<Map<string, number>>(new Map());

    // 1. Veri Yükleme
    useEffect(() => {
        const initData = async () => {
            let rawPairs: { concept: string; definition: string }[] = [];
            if (Array.isArray(step.pairs) && step.pairs.length > 0) {
                rawPairs = step.pairs.filter((p: any) => p.concept && p.definition);
            }

            if (rawPairs.length === 0 && topicId) {
                setIsLoading(true);
                try {
                    const studio = await getRegisteredStudioItemsForGame({ topicId });
                    if (studio.conceptDefinitions && studio.conceptDefinitions.length > 0) {
                        studio.conceptDefinitions.forEach((item) => {
                            if (item.term && item.definition) {
                                rawPairs.push({
                                    concept: item.term.trim(),
                                    definition: item.definition.trim(),
                                });
                            }
                        });
                    }

                    if (rawPairs.length === 0) {
                        const [yazRes, actRes] = await Promise.all([
                            fetchCurriculumFresh(`/curriculum/yazilacaklar/${topicId}.json`).catch(() => null),
                            fetchCurriculumFresh(`/curriculum/activities/${topicId}.json`).catch(() => null),
                        ]);
                        const seen = new Set<string>();
                        if (yazRes && yazRes.ok) {
                            const yData = await yazRes.json();
                            if (Array.isArray(yData?.conceptDefinitions)) {
                                yData.conceptDefinitions.forEach((item: any) => {
                                    const c = String(item?.concept || '').trim();
                                    const d = String(item?.definition || '').trim();
                                    if (c && d && !seen.has(c.toLocaleLowerCase('tr-TR'))) {
                                        seen.add(c.toLocaleLowerCase('tr-TR'));
                                        rawPairs.push({ concept: c, definition: d });
                                    }
                                });
                            }
                        }
                        if (actRes && actRes.ok) {
                            const aData = await actRes.json();
                            if (Array.isArray(aData)) {
                                aData.forEach((item: any) => {
                                    const c = String(item?.content?.term || item?.concept || item?.term || '').trim();
                                    const d = String(item?.content?.definition || item?.definition || '').trim();
                                    if (item?.type === 'definition' && c && d && !seen.has(c.toLocaleLowerCase('tr-TR'))) {
                                        seen.add(c.toLocaleLowerCase('tr-TR'));
                                        rawPairs.push({ concept: c, definition: d });
                                    }
                                });
                            }
                        }
                    }
                } catch (e) {
                    console.warn("Could not fetch topic matching items:", e);
                } finally {
                    setIsLoading(false);
                }
            }

            const formatted = rawPairs.map((p, idx) => ({
                id: `pair-${idx}-${p.concept.toLowerCase().replace(/\s+/g, '-')}`,
                concept: p.concept,
                definition: p.definition
            }));

            setAllPairs(formatted);
            const savedRound = Number(initialSavedStateRef.current?.roundIndex);
            const maxRound = Math.max(0, Math.ceil(formatted.length / pageSize) - 1);
            const clampedRound =
                Number.isFinite(savedRound) && savedRound >= 0
                    ? Math.min(Math.floor(savedRound), maxRound)
                    : 0;
            setRoundIndex(clampedRound);
        };

        initData();
    }, [step, topicId, pageSize]);

    // Toplam Tur Hesabı
    const totalRounds = Math.max(1, Math.ceil(allPairs.length / pageSize));
    
    // Aktif Turdaki Çiftler (En fazla pageSize kadar, örn: 4)
    const currentRoundPairs = useMemo(() => {
        const start = roundIndex * pageSize;
        return allPairs.slice(start, start + pageSize);
    }, [allPairs, roundIndex, pageSize]);

    const restoredRoundRef = useRef<number | null>(null);

    // Tur değiştiğinde: kayıtlı oturum varsa geri yükle, yoksa tanımları karıştırıp sıfırla
    useEffect(() => {
        if (currentRoundPairs.length === 0) return;
        const defs = currentRoundPairs.map(p => ({ id: p.id, text: p.definition }));
        const saved = initialSavedStateRef.current;
        const savedRound = Number(saved?.roundIndex);
        const validIds = new Set(currentRoundPairs.map(p => p.id));

        if (restoredRoundRef.current === null && saved && Number.isFinite(savedRound) && Math.floor(savedRound) === roundIndex) {
            restoredRoundRef.current = roundIndex;
            const savedDefs = Array.isArray(saved.shuffledDefs)
                ? saved.shuffledDefs.filter((d: any) => d && typeof d.id === 'string' && typeof d.text === 'string' && validIds.has(d.id))
                : [];
            const savedDefIds = new Set(savedDefs.map((d: any) => d.id));
            const hasAllDefs = defs.every(d => savedDefIds.has(d.id)) && savedDefs.length === defs.length;
            setShuffledDefs(hasAllDefs ? savedDefs : [...defs].sort(() => Math.random() - 0.5));

            const savedMatched = Array.isArray(saved.matchedIds)
                ? saved.matchedIds.filter((id: any) => typeof id === 'string' && validIds.has(id))
                : [];
            setMatchedIds(new Set(savedMatched));

            const colorEntries = Array.isArray(saved.pairColorMap)
                ? saved.pairColorMap
                    .filter((entry: any) => Array.isArray(entry) && validIds.has(entry[0]) && Number.isFinite(Number(entry[1])))
                    .map((entry: any) => [entry[0], Number(entry[1])] as [string, number])
                : [];
            setPairColorMap(new Map(colorEntries));
            setSelectedConceptId(null);
            setSelectedDefId(null);
            setWrongPair(null);
            setIsRoundFinished(Boolean(saved.isRoundFinished) || savedMatched.length === currentRoundPairs.length);
            setIsAllFinished(Boolean(saved.isAllFinished));
            return;
        }

        restoredRoundRef.current = roundIndex;
        setShuffledDefs([...defs].sort(() => Math.random() - 0.5));
        setMatchedIds(new Set());
        setSelectedConceptId(null);
        setSelectedDefId(null);
        setWrongPair(null);
        setIsRoundFinished(false);
        setPairColorMap(new Map());
        setIsAllFinished(false);
    }, [currentRoundPairs, roundIndex]);

    // Tıklama Yöneticileri
    const handleConceptClick = (id: string) => {
        if (matchedIds.has(id)) return;
        playSound('pop');
        setSelectedConceptId(id);
        if (selectedDefId) {
            checkMatch(id, selectedDefId);
        }
    };

    const handleDefClick = (id: string) => {
        if (matchedIds.has(id)) return;
        playSound('pop');
        setSelectedDefId(id);
        if (selectedConceptId) {
            checkMatch(selectedConceptId, id);
        }
    };

    const checkMatch = (cId: string, dId: string) => {
        if (cId === dId) {
            playSound('correct');
            const nextMatched = new Set(matchedIds);
            nextMatched.add(cId);
            setMatchedIds(nextMatched);

            setPairColorMap(prev => {
                const nextMap = new Map(prev);
                const colorIdx = (nextMatched.size - 1) % MATCH_COLORS.length;
                nextMap.set(cId, colorIdx);
                return nextMap;
            });

            setSelectedConceptId(null);
            setSelectedDefId(null);
            setWrongPair(null);

            // Tur bitti mi?
            if (nextMatched.size === currentRoundPairs.length) {
                setIsRoundFinished(true);
                playSound('win');

                import('canvas-confetti').then(m => {
                    m.default({
                        particleCount: 150,
                        spread: 90,
                        origin: { y: 0.5 }
                    });
                }).catch(() => {});

                // Son tur mu?
                if (roundIndex >= totalRounds - 1) {
                    setIsAllFinished(true);
                    if (onCompleted) onCompleted();
                }
            }
        } else {
            playSound('incorrect');
            setWrongPair({ conceptId: cId, defId: dId });
            setTimeout(() => {
                setSelectedConceptId(null);
                setSelectedDefId(null);
                setWrongPair(null);
            }, 600);
        }
    };

    const handleNextRound = () => {
        if (roundIndex < totalRounds - 1) {
            setRoundIndex(prev => prev + 1);
        }
    };

    const handlePrevRound = () => {
        if (roundIndex > 0) {
            setRoundIndex(prev => prev - 1);
        }
    };

    const handleSolveAll = () => {
        const allIds = new Set(currentRoundPairs.map(p => p.id));
        setMatchedIds(allIds);
        const map = new Map<string, number>();
        currentRoundPairs.forEach((p, i) => map.set(p.id, i % MATCH_COLORS.length));
        setPairColorMap(map);
        setIsRoundFinished(true);
        playSound('win');
        if (roundIndex >= totalRounds - 1) {
            setIsAllFinished(true);
            if (onCompleted) onCompleted();
        }
    };

    const handleReset = () => {
        setMatchedIds(new Set());
        setSelectedConceptId(null);
        setSelectedDefId(null);
        setWrongPair(null);
        setIsRoundFinished(false);
        setIsAllFinished(false);
        setPairColorMap(new Map());
        restoredRoundRef.current = roundIndex;
        const defs = currentRoundPairs.map(p => ({ id: p.id, text: p.definition }));
        setShuffledDefs([...defs].sort(() => Math.random() - 0.5));
    };

    const persistableState = {
        roundIndex,
        matchedIds: Array.from(matchedIds),
        pairColorMap: Array.from(pairColorMap.entries()),
        isRoundFinished,
        isAllFinished,
        shuffledDefs,
    };
    const serializedPersistableState = JSON.stringify(persistableState);
    const lastSentStateRef = useRef(serializedPersistableState);
    useEffect(() => {
        if (lastSentStateRef.current === serializedPersistableState) return;
        lastSentStateRef.current = serializedPersistableState;
        onStateChange?.(persistableState);
        // eslint-disable-next-line react-hooks/exhaustive-deps
    }, [serializedPersistableState]);

    return (
        <div className={cn(
            "w-full h-full flex flex-col justify-between overflow-y-auto md:overflow-hidden select-none",
            (isFullscreen || isTeacher) ? "p-2 sm:p-4 pb-20 sm:pb-24 md:pb-24" : "p-1.5 sm:p-3 md:p-4"
        )}>
            {/* ══ 1. ÜST BİLGİ & KONTROL ÇUBUĞU (KOMPAKT SABİT BAR) ══ */}
            <div className={cn(
                "w-full min-h-12 md:min-h-14 py-1.5 flex-shrink-0 flex flex-wrap items-center justify-between gap-2 px-2.5 sm:px-4 rounded-2xl border mb-2 md:mb-3 shadow-md",
                isSketchnote 
                    ? "bg-[#fefce8] border-[2.5px] border-[#1e293b] shadow-[3px_3px_0_#1e293b]" 
                    : isLightTheme
                        ? "bg-white/95 border-indigo-200 text-slate-900"
                        : "bg-slate-900/90 border-white/10 text-white"
            )}>
                {/* Sol: Tur & Skor Rozeti */}
                <div className="flex items-center gap-1.5 sm:gap-2">
                    <span className={cn(
                        "px-2 py-0.5 sm:px-3 sm:py-1 rounded-xl text-[11px] sm:text-sm font-black flex items-center gap-1 sm:gap-1.5 shadow-sm",
                        isSketchnote ? "bg-[#fde047] text-slate-900 border-2 border-[#1e293b]" : "bg-indigo-600 text-white"
                    )}>
                        <span>🎯</span>
                        <span>Tur: {roundIndex + 1}/{totalRounds}</span>
                    </span>

                    <span className={cn(
                        "px-2 py-0.5 sm:px-3 sm:py-1 rounded-xl text-[11px] sm:text-sm font-bold flex items-center gap-1 sm:gap-1.5",
                        isSketchnote ? "bg-white text-slate-800 border-2 border-[#1e293b]" : isLightTheme ? "bg-emerald-50 text-emerald-800 border border-emerald-200" : "bg-slate-800 text-slate-200 border border-white/10"
                    )}>
                        <span>⭐</span>
                        <strong className={cn("font-black", isSketchnote || isLightTheme ? "text-emerald-600" : "text-emerald-400")}>{matchedIds.size}</strong>
                        <span>/{currentRoundPairs.length} <span className="hidden sm:inline">Eşleşti</span></span>
                    </span>
                </div>

                {/* Orta: Başlık */}
                <div className="hidden md:flex items-center gap-2">
                    <span className="text-lg">🕌</span>
                    <h2 className={cn(
                        "text-base md:text-lg font-bold tracking-tight",
                        isSketchnote ? "font-['Caveat',cursive] text-2xl text-slate-900 font-extrabold" : isLightTheme ? "text-slate-900" : "text-white"
                    )}>
                        {step.title || 'Kavram - Tanım Eşleştirme'}
                    </h2>
                </div>

                {/* Sağ: Öğretmen Kontrolleri */}
                <div className="flex items-center gap-2">
                    {totalRounds > 1 && (
                        <div className="flex items-center gap-1">
                            <button
                                type="button"
                                onClick={handlePrevRound}
                                disabled={roundIndex === 0}
                                className={cn(
                                    "px-2.5 py-1 rounded-lg text-xs font-bold transition-all disabled:opacity-30 cursor-pointer",
                                    isSketchnote ? "bg-white border-2 border-[#1e293b] hover:bg-slate-100" : "bg-slate-800 hover:bg-slate-700 text-white"
                                )}
                                title="Önceki Tur"
                            >
                                ◀ Önceki
                            </button>
                            <button
                                type="button"
                                onClick={handleNextRound}
                                disabled={roundIndex >= totalRounds - 1}
                                className={cn(
                                    "px-2.5 py-1 rounded-lg text-xs font-bold transition-all disabled:opacity-30 cursor-pointer",
                                    isSketchnote ? "bg-white border-2 border-[#1e293b] hover:bg-slate-100" : "bg-slate-800 hover:bg-slate-700 text-white"
                                )}
                                title="Sonraki Tur"
                            >
                                Sonraki ▶
                            </button>
                        </div>
                    )}

                    {isTeacher && (
                        <>
                            <button
                                type="button"
                                onClick={handleSolveAll}
                                className={cn(
                                    "px-3 py-1 rounded-xl text-xs sm:text-sm font-bold flex items-center gap-1 transition-all active:scale-95 cursor-pointer",
                                    isSketchnote 
                                        ? "bg-[#22c55e] hover:bg-[#16a34a] text-white border-2 border-[#1e293b] shadow-[2px_2px_0_#1e293b]" 
                                        : "bg-emerald-600 hover:bg-emerald-500 text-white"
                                )}
                                title="Mevcut Turu Çöz"
                            >
                                <CheckCircle2 className="w-3.5 h-3.5" />
                                <span>Çöz</span>
                            </button>
                            <button
                                type="button"
                                onClick={handleReset}
                                className={cn(
                                    "px-3 py-1 rounded-xl text-xs sm:text-sm font-bold flex items-center gap-1 transition-all active:scale-95 cursor-pointer",
                                    isSketchnote 
                                        ? "bg-white hover:bg-slate-100 text-slate-800 border-2 border-[#1e293b] shadow-[2px_2px_0_#1e293b]" 
                                        : "bg-slate-800 hover:bg-slate-700 text-white border border-white/20"
                                )}
                                title="Turu Sıfırla"
                            >
                                <RotateCcw className="w-3.5 h-3.5" />
                                <span>Sıfırla</span>
                            </button>
                        </>
                    )}
                </div>
            </div>

            {/* ══ 2. WORDWALL TAM EKRAN SAHNESİ (ZERO SCROLL / %100 YÜKSEKLİK VE FERAH KAROLAR) ══ */}
            {isLoading ? (
                <div className="flex-1 flex flex-col items-center justify-center text-slate-400">
                    <Loader2 className="w-10 h-10 animate-spin text-indigo-400 mb-3" />
                    <p className="font-bold text-sm">Kavramlar yükleniyor...</p>
                </div>
            ) : currentRoundPairs.length === 0 ? (
                <div className="flex-1 flex flex-col items-center justify-center text-center px-6 text-slate-400">
                    <p className="font-bold text-base mb-1">Kayıtlı Kavram Bulunamadı</p>
                    <p className="text-xs opacity-80">Bu konu için Kavram ve Notlar Stüdyosu&apos;na kavram ve tanım eklendiğinde burada görünecektir.</p>
                </div>
            ) : (
                <div className="flex-1 w-full min-h-0 grid grid-cols-1 sm:grid-cols-2 gap-3 sm:gap-4 md:gap-6 relative pb-6 sm:pb-0">
                    {/* SOL SÜTUN: KAVRAMLAR */}
                    <div className="flex flex-col sm:h-full gap-2 sm:gap-3 min-h-0">
                        {currentRoundPairs.map((pair, index) => {
                            const isMatched = matchedIds.has(pair.id);
                            const isSelected = selectedConceptId === pair.id;
                            const isWrong = wrongPair?.conceptId === pair.id;
                            const colorIdx = pairColorMap.get(pair.id) ?? index;
                            const matchedTheme = MATCH_COLORS[colorIdx % MATCH_COLORS.length];

                            return (
                                <button
                                    key={pair.id}
                                    type="button"
                                    onClick={() => handleConceptClick(pair.id)}
                                    disabled={isMatched}
                                    className={cn(
                                        "flex-1 min-h-0 w-full rounded-xl sm:rounded-2xl md:rounded-3xl border-2 sm:border-[3px] md:border-[3.5px] p-2 sm:p-4 md:p-5 flex items-center justify-between gap-1.5 sm:gap-3 text-left transition-all duration-150 cursor-pointer overflow-hidden",
                                        isMatched
                                            ? `${matchedTheme.card} cursor-default opacity-95`
                                            : isWrong
                                                ? "animate-shake bg-rose-200 border-rose-600 text-rose-950 shadow-[0_5px_0_#991b1b]"
                                                : isSelected
                                                    ? (isSketchnote 
                                                        ? "bg-[#fde047] border-[#1e293b] ring-4 ring-amber-400 shadow-[0_7px_0_#ca8a04] scale-[1.015]" 
                                                        : "bg-indigo-900 border-cyan-400 text-cyan-200 ring-4 ring-cyan-400/50 scale-[1.015]")
                                                    : (isSketchnote 
                                                        ? "bg-[#fefce8] hover:bg-[#fef08a]/90 text-slate-900 border-[#1e293b] shadow-[0_5px_0_#1e293b] active:translate-y-1 active:shadow-[0_1px_0_#1e293b]" 
                                                        : "bg-slate-900/90 hover:bg-slate-800 text-white border-indigo-500/30 shadow-[0_5px_0_#1e1b4b] active:translate-y-1 active:shadow-none")
                                    )}
                                >
                                    <div className="flex items-center gap-1.5 sm:gap-4 md:gap-5 flex-1 min-w-0">
                                        {/* Numara Rozeti */}
                                        <span className={cn(
                                            "w-7 h-7 sm:w-12 sm:h-12 md:w-14 md:h-14 rounded-lg sm:rounded-2xl flex items-center justify-center font-black text-xs sm:text-xl md:text-2xl shrink-0 border-2 transition-all shadow-sm",
                                            isMatched
                                                ? `${matchedTheme.badge} border-white/60 text-white`
                                                : isSelected
                                                    ? (isSketchnote ? "bg-[#ca8a04] text-white border-[#1e293b]" : "bg-cyan-500 text-slate-950 border-white")
                                                    : (isSketchnote ? "bg-[#fde047] text-slate-900 border-[#1e293b]" : "bg-indigo-950 text-indigo-300 border-indigo-400/40")
                                        )}>
                                            {isMatched ? "✓" : index + 1}
                                        </span>

                                        {/* Kavram Metni (Dev & Okunabilir) */}
                                        <span 
                                            className={cn(
                                                "leading-tight font-black tracking-tight select-none break-words min-w-0",
                                                isSketchnote ? "font-['Caveat',cursive] font-extrabold text-slate-900" : "text-white"
                                            )}
                                            style={{ fontSize: 'clamp(0.92rem, 2.5vw, 2.2rem)' }}
                                        >
                                            {pair.concept}
                                        </span>
                                    </div>

                                    {isMatched && (
                                        <span className={cn(
                                            "hidden sm:inline-flex text-xs md:text-sm font-black uppercase tracking-wider px-3 py-1 rounded-full border shadow-sm shrink-0",
                                            matchedTheme.pill
                                        )}>
                                            ✓ Eşleşti
                                        </span>
                                    )}
                                </button>
                            );
                        })}
                    </div>

                    {/* SAĞ SÜTUN: TANIMLAR */}
                    <div className="flex flex-col sm:h-full gap-2 sm:gap-3 min-h-0">
                        {shuffledDefs.map((def, index) => {
                            const isMatched = matchedIds.has(def.id);
                            const isSelected = selectedDefId === def.id;
                            const isWrong = wrongPair?.defId === def.id;
                            const colorIdx = pairColorMap.get(def.id) ?? index;
                            const matchedTheme = MATCH_COLORS[colorIdx % MATCH_COLORS.length];

                            return (
                                <button
                                    key={`def-${def.id}`}
                                    type="button"
                                    onClick={() => handleDefClick(def.id)}
                                    disabled={isMatched}
                                    className={cn(
                                        "flex-1 min-h-0 w-full rounded-xl sm:rounded-2xl md:rounded-3xl border-2 sm:border-[3px] md:border-[3.5px] p-2 sm:p-4 md:p-5 flex items-center justify-between gap-1.5 sm:gap-3 text-left transition-all duration-150 cursor-pointer overflow-hidden",
                                        isMatched
                                            ? `${matchedTheme.card} cursor-default opacity-95`
                                            : isWrong
                                                ? "animate-shake bg-rose-200 border-rose-600 text-rose-950 shadow-[0_5px_0_#991b1b]"
                                                : isSelected
                                                    ? (isSketchnote 
                                                        ? "bg-[#38bdf8] border-[#1e293b] text-white ring-4 ring-sky-400 shadow-[0_7px_0_#0284c7] scale-[1.015]" 
                                                        : "bg-purple-900 border-pink-400 text-pink-200 ring-4 ring-pink-400/50 scale-[1.015]")
                                                    : (isSketchnote 
                                                        ? "bg-[#f0f9ff] hover:bg-[#e0f2fe] text-slate-900 border-[#1e293b] shadow-[0_5px_0_#1e293b] active:translate-y-1 active:shadow-[0_1px_0_#1e293b]" 
                                                        : "bg-slate-900/90 hover:bg-slate-800 text-white border-purple-500/30 shadow-[0_5px_0_#1e1b4b] active:translate-y-1 active:shadow-none")
                                    )}
                                >
                                    <div className="flex items-center gap-1.5 sm:gap-4 md:gap-5 flex-1 min-w-0">
                                        {/* Harf Rozeti */}
                                        <span className={cn(
                                            "w-7 h-7 sm:w-12 sm:h-12 md:w-14 md:h-14 rounded-lg sm:rounded-2xl flex items-center justify-center font-black text-xs sm:text-xl md:text-2xl shrink-0 border-2 transition-all shadow-sm",
                                            isMatched
                                                ? `${matchedTheme.badge} border-white/60 text-white`
                                                : isSelected
                                                    ? (isSketchnote ? "bg-[#0284c7] text-white border-[#1e293b]" : "bg-pink-500 text-white border-white")
                                                    : (isSketchnote ? "bg-[#bae6fd] text-sky-950 border-[#1e293b]" : "bg-purple-950 text-purple-300 border-purple-400/40")
                                        )}>
                                            {isMatched ? "✓" : String.fromCharCode(65 + index)}
                                        </span>

                                        {/* Tanım Metni (Ferah, Akıllı Tahta İçin Okunabilir) */}
                                        <p 
                                            className={cn(
                                                "leading-snug select-none break-words min-w-0",
                                                isSketchnote ? "font-['Patrick_Hand',cursive] font-bold text-slate-800" : "font-semibold text-slate-100"
                                            )}
                                            style={{ fontSize: 'clamp(0.85rem, 1.9vw, 1.75rem)' }}
                                        >
                                            {def.text}
                                        </p>
                                    </div>

                                    {isMatched && (
                                        <span className={cn(
                                            "hidden sm:inline-flex text-xs md:text-sm font-black uppercase tracking-wider px-3 py-1 rounded-full border shadow-sm shrink-0",
                                            matchedTheme.pill
                                        )}>
                                            ✓ Eşleşti
                                        </span>
                                    )}
                                </button>
                            );
                        })}
                    </div>

                    {/* ══ TUR TAMAMLANDI POPUP / OVERLAY ══ */}
                    {isRoundFinished && (
                        <div className="absolute inset-0 z-30 bg-slate-950/70 backdrop-blur-md rounded-3xl flex flex-col items-center justify-center p-6 text-center animate-in fade-in zoom-in-95 duration-200">
                            <div className={cn(
                                "p-6 sm:p-8 rounded-3xl border-[3.5px] max-w-lg w-full flex flex-col items-center text-center shadow-2xl",
                                isSketchnote 
                                    ? "bg-[#fefce8] border-[#1e293b] text-slate-900 shadow-[6px_6px_0_#1e293b]" 
                                    : "bg-slate-900 border-emerald-400 text-white"
                            )}>
                                <div className="text-5xl sm:text-6xl mb-3">
                                    {isAllFinished ? "🏆" : "🎉"}
                                </div>
                                <h3 className={cn(
                                    "text-2xl sm:text-3xl font-black mb-2",
                                    isSketchnote && "font-['Caveat',cursive] text-4xl"
                                )}>
                                    {isAllFinished ? "Tüm Eşleştirmeler Tamamlandı!" : `${roundIndex + 1}. Tur Harika Tamamlandı!`}
                                </h3>
                                <p className={cn("text-sm sm:text-base mb-6 font-medium", isSketchnote ? "text-slate-600" : "text-slate-300")}>
                                    {isAllFinished 
                                        ? "Tüm kavramları doğru eşleştirdiniz. Tebrikler!" 
                                        : `Sırada ${roundIndex + 2}. Tur (${pageSize} Yeni Kavram) var.`}
                                </p>

                                <div className="flex flex-wrap items-center justify-center gap-3">
                                    {!isAllFinished && (
                                        <button
                                            type="button"
                                            onClick={handleNextRound}
                                            className={cn(
                                                "px-6 py-3 rounded-2xl font-black text-base sm:text-lg transition-all active:scale-95 shadow-lg flex items-center gap-2 cursor-pointer",
                                                isSketchnote 
                                                    ? "bg-[#22c55e] hover:bg-[#16a34a] text-white border-[2.5px] border-[#1e293b] shadow-[3px_3px_0_#1e293b]" 
                                                : "bg-emerald-500 hover:bg-emerald-400 text-white"
                                            )}
                                        >
                                            <span>Sonraki Tura Geç ({roundIndex + 2}/{totalRounds})</span>
                                            <span>➔</span>
                                        </button>
                                    )}
                                    <button
                                        type="button"
                                        onClick={handleReset}
                                        className={cn(
                                            "px-5 py-3 rounded-2xl font-bold text-sm sm:text-base transition-all active:scale-95 cursor-pointer",
                                            isSketchnote 
                                                ? "bg-white hover:bg-slate-100 text-slate-800 border-[2.5px] border-[#1e293b] shadow-[2px_2px_0_#1e293b]" 
                                                : "bg-slate-800 hover:bg-slate-700 text-white border border-white/20"
                                        )}
                                    >
                                        <span>Tekrar Oyna</span>
                                    </button>
                                </div>
                            </div>
                        </div>
                    )}
                </div>
            )}
        </div>
    );
}
