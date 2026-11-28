'use client';

import React, { useEffect, useMemo } from 'react';
import { motion, AnimatePresence } from 'framer-motion';
import {
    Sparkles,
    ArrowRight,
    BookOpen,
    Target,
    Gamepad2,
    HelpCircle,
    Layers,
    Clock,
    X,
} from 'lucide-react';
import { cn } from '@/lib/utils';
import type { LessonStep, ObjectiveListStep } from '@/lib/types';
import {
    isEditorialPresentationTheme,
    isLightPresentationTheme,
} from '@/lib/presentation-themes';

interface PresentationCoverSlideProps {
    isOpen: boolean;
    onStart: () => void;
    onClose: () => void;
    courseTitle?: string;
    unitTitle?: string;
    topicTitle?: string;
    steps: LessonStep[];
    presentationTheme?: string;
}

/**
 * Full-screen cinematic section opener / cover slide summarizing topic goals and flow count.
 */
export function PresentationCoverSlide({
    isOpen,
    onStart,
    onClose,
    courseTitle,
    unitTitle,
    topicTitle,
    steps,
    presentationTheme = 'editorial-gold',
}: PresentationCoverSlideProps) {
    const isEditorial = isEditorialPresentationTheme(presentationTheme);
    const isLight = isLightPresentationTheme(presentationTheme);
    const isSketchnote = presentationTheme === 'sketchnote';
    const isGame3D = presentationTheme === 'game-3d';

    const stats = useMemo(() => {
        let readingCount = 0;
        let gameCount = 0;
        let questionCount = 0;
        let cardCount = 0;
        const objectives: string[] = [];

        for (const s of steps) {
            if (s.type === 'objectiveList') {
                const items = (s as ObjectiveListStep).items || [];
                for (const item of items) {
                    const clean = item.replace(/<[^>]*>/g, '').trim();
                    if (clean && objectives.length < 4) objectives.push(clean);
                }
            }
            if (['miniGame', 'activityLink', 'matching', 'conceptMatching', 'anagramGame', 'kelimeDahasi', 'sentenceScramble', 'categorySort'].includes(s.type)) {
                gameCount++;
            } else if (['mcq', 'tf', 'trueFalseList', 'fitb', 'clozeParagraph', 'openEndedQuestions'].includes(s.type)) {
                questionCount++;
            } else if (['flashcard', 'anagramFlashcard', 'conceptExplanation'].includes(s.type)) {
                cardCount++;
            } else {
                readingCount++;
            }
        }

        const estMinutes = Math.max(10, Math.round(steps.length * 1.8));
        return { readingCount, gameCount, questionCount, cardCount, objectives, estMinutes };
    }, [steps]);

    useEffect(() => {
        if (!isOpen) return;
        const handleKey = (e: KeyboardEvent) => {
            if (e.key === 'Escape') {
                e.preventDefault();
                onClose();
            } else if (e.key === 'Enter' || e.key === ' ') {
                e.preventDefault();
                onStart();
            }
        };
        window.addEventListener('keydown', handleKey);
        return () => window.removeEventListener('keydown', handleKey);
    }, [isOpen, onClose, onStart]);

    return (
        <AnimatePresence>
            {isOpen && (
                <motion.div
                    initial={{ opacity: 0 }}
                    animate={{ opacity: 1 }}
                    exit={{ opacity: 0 }}
                    transition={{ duration: 0.28 }}
                    className={cn(
                        "fixed inset-0 z-[92] flex items-center justify-center p-4 sm:p-8 overflow-y-auto",
                        isEditorial
                            ? "bg-[#f8f3e8]/97 text-slate-900 backdrop-blur-2xl"
                            : isSketchnote
                                ? "bg-[#faf8f3]/97 text-slate-900 backdrop-blur-xl"
                                : isLight
                                    ? "bg-slate-50/96 text-slate-900 backdrop-blur-2xl"
                                    : isGame3D
                                        ? "bg-slate-950/95 text-white backdrop-blur-2xl"
                                        : "bg-[#050814]/96 text-white backdrop-blur-2xl"
                    )}
                >
                    {/* Atmospheric top glow */}
                    <div
                        className="absolute top-0 left-1/2 -translate-x-1/2 w-[90vw] max-w-5xl h-72 rounded-full blur-[110px] pointer-events-none opacity-60"
                        style={{
                            background: isEditorial
                                ? 'radial-gradient(circle, rgba(202, 138, 4, 0.22), rgba(15, 118, 110, 0.14), transparent 70%)'
                                : 'radial-gradient(circle, rgba(99, 102, 241, 0.35), rgba(236, 72, 153, 0.18), transparent 70%)',
                        }}
                    />

                    {/* Close button */}
                    <button
                        type="button"
                        onClick={onClose}
                        className={cn(
                            "fixed top-5 right-5 w-10 h-10 rounded-full border flex items-center justify-center transition-all cursor-pointer z-20",
                            isLight
                                ? "bg-white hover:bg-slate-100 border-slate-300 text-slate-700"
                                : "bg-white/10 hover:bg-white/20 border-white/20 text-white"
                        )}
                        title="Kapat (ESC)"
                    >
                        <X className="w-5 h-5" />
                    </button>

                    <motion.div
                        initial={{ opacity: 0, y: 24, scale: 0.97 }}
                        animate={{ opacity: 1, y: 0, scale: 1 }}
                        exit={{ opacity: 0, y: 12, scale: 0.98 }}
                        transition={{ duration: 0.34, ease: [0.22, 1, 0.36, 1] }}
                        className={cn(
                            "relative w-full max-w-4xl rounded-[2.25rem] border p-7 sm:p-11 md:p-14 shadow-2xl overflow-hidden text-center",
                            isEditorial
                                ? "bg-white/90 border-[#c8a24a]/45 shadow-[0_30px_80px_rgba(120,85,20,0.16)]"
                                : isSketchnote
                                    ? "bg-[#fffdf7] border-[3.5px] border-[#1e293b] shadow-[8px_8px_0_#1e293b]"
                                    : isLight
                                        ? "bg-white border-indigo-200/80 shadow-xl"
                                        : isGame3D
                                            ? "bg-gradient-to-b from-slate-900/95 via-indigo-950/95 to-slate-950 border-3 border-amber-400/70"
                                            : "bg-slate-900/85 border-white/15"
                        )}
                    >
                        {isEditorial && (
                            <div className="absolute top-0 left-10 right-10 h-1 bg-gradient-to-r from-transparent via-[#c89a38] to-transparent" />
                        )}

                        {/* Course / Unit Pill */}
                        <div className="flex flex-wrap items-center justify-center gap-2 mb-5">
                            {courseTitle && (
                                <span
                                    className={cn(
                                        "px-3.5 py-1 rounded-full text-xs font-black uppercase tracking-wider border",
                                        isEditorial
                                            ? "bg-emerald-950/5 border-emerald-700/25 text-emerald-900"
                                            : isSketchnote
                                                ? "bg-[#fef08a] border-[#1e293b] text-slate-900"
                                                : isLight
                                                    ? "bg-indigo-50 border-indigo-200 text-indigo-800"
                                                    : "bg-indigo-500/20 border-indigo-400/35 text-indigo-200"
                                    )}
                                >
                                    {courseTitle}
                                </span>
                            )}
                            {unitTitle && (
                                <span
                                    className={cn(
                                        "px-3.5 py-1 rounded-full text-xs font-bold border",
                                        isEditorial
                                            ? "bg-amber-500/10 border-[#c8a24a]/40 text-amber-900"
                                            : isLight
                                                ? "bg-slate-100 border-slate-200 text-slate-700"
                                                : "bg-white/10 border-white/15 text-slate-300"
                                    )}
                                >
                                    {unitTitle}
                                </span>
                            )}
                        </div>

                        {/* Hero Topic Heading */}
                        <h1
                            className={cn(
                                "text-3xl sm:text-5xl md:text-6xl font-black tracking-tight leading-[1.12] mb-5",
                                isEditorial && "editorial-heading text-slate-900",
                                isSketchnote && "font-['Caveat',cursive]",
                                !isLight && "text-white drop-shadow-md"
                            )}
                        >
                            {topicTitle || 'Ders Sunumu'}
                        </h1>

                        {/* Lesson Stats Chips */}
                        <div className="flex flex-wrap items-center justify-center gap-2 sm:gap-3 mb-7">
                            <div className={cn("inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl border text-xs font-bold", isLight ? "bg-slate-50 border-slate-200 text-slate-700" : "bg-white/5 border-white/15 text-slate-200")}>
                                <Layers className="w-3.5 h-3.5 text-amber-500" />
                                <span>{steps.length} Slayt</span>
                            </div>
                            <div className={cn("inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl border text-xs font-bold", isLight ? "bg-slate-50 border-slate-200 text-slate-700" : "bg-white/5 border-white/15 text-slate-200")}>
                                <BookOpen className="w-3.5 h-3.5 text-emerald-500" />
                                <span>{stats.readingCount + stats.cardCount} Anlatım &amp; Kart</span>
                            </div>
                            {stats.questionCount > 0 && (
                                <div className={cn("inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl border text-xs font-bold", isLight ? "bg-slate-50 border-slate-200 text-slate-700" : "bg-white/5 border-white/15 text-slate-200")}>
                                    <HelpCircle className="w-3.5 h-3.5 text-sky-500" />
                                    <span>{stats.questionCount} Değerlendirme</span>
                                </div>
                            )}
                            {stats.gameCount > 0 && (
                                <div className={cn("inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl border text-xs font-bold", isLight ? "bg-slate-50 border-slate-200 text-slate-700" : "bg-white/5 border-white/15 text-slate-200")}>
                                    <Gamepad2 className="w-3.5 h-3.5 text-purple-500" />
                                    <span>{stats.gameCount} Etkinlik &amp; Oyun</span>
                                </div>
                            )}
                            <div className={cn("inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl border text-xs font-bold", isLight ? "bg-slate-50 border-slate-200 text-slate-700" : "bg-white/5 border-white/15 text-slate-200")}>
                                <Clock className="w-3.5 h-3.5 text-indigo-500" />
                                <span>~{stats.estMinutes} dk Akış</span>
                            </div>
                        </div>

                        {/* Objectives Preview (if present in flow) */}
                        {stats.objectives.length > 0 && (
                            <div
                                className={cn(
                                    "rounded-2xl border p-4 sm:p-5 mb-7 text-left max-w-2xl mx-auto",
                                    isEditorial
                                        ? "bg-[#fbf8f1] border-[#c8a24a]/30"
                                        : isLight
                                            ? "bg-slate-50 border-slate-200"
                                            : "bg-white/5 border-white/10"
                                )}
                            >
                                <div className="flex items-center gap-2 text-xs font-black uppercase tracking-wider mb-2.5 text-emerald-600 dark:text-emerald-400">
                                    <Target className="w-4 h-4" />
                                    <span>Bu Derste Neler Öğreneceğiz?</span>
                                </div>
                                <ul className="grid grid-cols-1 sm:grid-cols-2 gap-2 text-xs sm:text-sm font-semibold">
                                    {stats.objectives.map((obj, idx) => (
                                        <li key={idx} className="flex items-start gap-2">
                                            <span className="w-5 h-5 rounded-full bg-amber-500/20 text-amber-700 dark:text-amber-300 flex items-center justify-center text-[11px] font-black shrink-0 mt-0.5">
                                                {idx + 1}
                                            </span>
                                            <span className={cn(isLight ? "text-slate-700" : "text-slate-200")}>{obj}</span>
                                        </li>
                                    ))}
                                </ul>
                            </div>
                        )}

                        {/* Start CTA */}
                        <div className="flex flex-col sm:flex-row items-center justify-center gap-3">
                            <button
                                type="button"
                                onClick={onStart}
                                className={cn(
                                    "px-8 py-3.5 rounded-2xl font-black text-base sm:text-lg flex items-center gap-2.5 shadow-xl transition-all hover:scale-[1.03] active:scale-[0.98] cursor-pointer",
                                    isEditorial
                                        ? "bg-gradient-to-r from-[#0f5132] via-[#146c43] to-[#0f766e] text-white border border-amber-400/50 shadow-emerald-900/25"
                                        : isSketchnote
                                            ? "bg-[#38bdf8] hover:bg-[#0ea5e9] text-slate-950 border-[2.5px] border-[#1e293b] shadow-[4px_4px_0_#1e293b]"
                                            : isGame3D
                                                ? "bg-gradient-to-b from-amber-300 via-amber-400 to-amber-600 text-amber-950 border-2 border-amber-100 border-b-4 border-b-amber-900"
                                                : "bg-gradient-to-r from-indigo-600 via-purple-600 to-pink-600 text-white"
                                )}
                            >
                                <Sparkles className="w-5 h-5" />
                                <span>Sunuma Başla</span>
                                <ArrowRight className="w-5 h-5 stroke-[2.5]" />
                            </button>
                            <span className={cn("text-xs font-semibold", isLight ? "text-slate-500" : "text-slate-400")}>
                                veya Boşluk / Enter tuşuna basın
                            </span>
                        </div>
                    </motion.div>
                </motion.div>
            )}
        </AnimatePresence>
    );
}
