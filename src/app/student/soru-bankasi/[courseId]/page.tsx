'use client';

import { Suspense, useState, useEffect, useMemo, useCallback, useRef } from 'react';
import { useParams } from 'next/navigation';
import Link from 'next/link';

import {
  getSoruBankasiCoursePageAction,
  updateTopicTestProgress,
  getCourseLeaderboard,
  getQuestionsForTest
} from '@/app/student/soru-bankasi/actions';

import type { Course, Topic, Question, QuestionBankProgress, TestResult } from '@/lib/types';
import { useAuth } from '@/context/auth-context';
import { cn } from '@/lib/utils';
import { playSound } from '@/lib/audio-service';

import { Button } from '@/components/ui/button';
import { Dialog, DialogClose, DialogContent, DialogHeader, DialogTitle } from '@/components/ui/dialog';
import { Accordion, AccordionContent, AccordionItem, AccordionTrigger } from "@/components/ui/accordion";
import {
    Loader2, CheckCircle2, Lock, Trophy,
    ShieldCheck, Shield, ShieldAlert, CheckCheck,
    BookOpen, ChevronLeft, ChevronDown, Star, Bug, X, Zap,
    ArrowRight, Sparkles, Flame, XCircle, Clock,
    PlayCircle, RotateCcw
} from 'lucide-react';

const difficultyMap = { 'Kolay': 'easy', 'Orta': 'medium', 'Zor': 'hard' } as const;
const LEVELS = [
    { label: 'Kolay', key: 'easy' },
    { label: 'Orta', key: 'medium' },
    { label: 'Zor', key: 'hard' },
] as const;
const OPTION_LETTERS = ['A', 'B', 'C', 'D', 'E'];

// =================================================================
// 1. TEST ÇÖZME EKRANI (OVERLAY) — Açık Oyun Uygulaması Tasarımı
// =================================================================
function QuestionTestOverlay({ topic, difficulty, testIndex, onComplete, onBack, isAlreadyPassed }: any) {
    const [questions, setQuestions] = useState<Question[]>([]);
    const [isLoading, setIsLoading] = useState(true);
    const [error, setError] = useState<string | null>(null);

    const [currentIndex, setCurrentIndex] = useState(0);
    const [answers, setAnswers] = useState<(string | boolean | null)[]>([]);
    const [isFinished, setIsFinished] = useState(false);
    const [isSaving, setIsSaving] = useState(false);
    const [saveError, setSaveError] = useState<string | null>(null);
    const [showExitConfirm, setShowExitConfirm] = useState(false);
    const scrollRef = useRef<HTMLDivElement>(null);
    const feedbackRef = useRef<HTMLDivElement>(null);

    const [score, setScore] = useState(0);
    const [correctCount, setCorrectCount] = useState(0);
    const [streak, setStreak] = useState(0);
    const [maxStreak, setMaxStreak] = useState(0);

    const PASS_THRESHOLD = 0.7;
    const QUESTION_POINT = 50;

    useEffect(() => {
        let isMounted = true;
        async function fetchQuestions() {
            setIsLoading(true);
            try {
                const result = await getQuestionsForTest(topic.id, difficulty, testIndex);
                if (!isMounted) return;
                if (result.error || !result.questions || result.questions.length === 0) {
                    setError(result.error || `Bu seviyede (${difficulty}) yeterli soru bulunamadı.`);
                } else {
                    setQuestions(result.questions);
                    setAnswers(new Array(result.questions.length).fill(null));
                }
            } catch (err: any) {
                if (isMounted) setError("Bir hata oluştu: " + err.message);
            } finally {
                if (isMounted) setIsLoading(false);
            }
        }
        fetchQuestions();
        return () => { isMounted = false; };
    }, [topic, difficulty, testIndex]);

    // Test sürerken sayfa yenilenirken / kapatılırken cevapların kaybolmaması için uyarı
    useEffect(() => {
        if (isLoading || error || isFinished) return;
        const onBeforeUnload = (e: BeforeUnloadEvent) => {
            e.preventDefault();
            e.returnValue = '';
        };
        window.addEventListener('beforeunload', onBeforeUnload);
        return () => window.removeEventListener('beforeunload', onBeforeUnload);
    }, [isLoading, error, isFinished]);

    // Her yeni soruda içerik en üste gelsin
    useEffect(() => {
        scrollRef.current?.scrollTo({ top: 0 });
    }, [currentIndex]);

    const handleAnswer = (answer: any) => {
        if (answers[currentIndex] !== null && answers[currentIndex] !== undefined) return;
        const newAnswers = [...answers];
        newAnswers[currentIndex] = answer;
        setAnswers(newAnswers);

        const q = questions[currentIndex];
        let isCorrect = false;
        if (q.type === 'Doğru/Yanlış') {
            isCorrect = answer === (q.correctAnswer === 'Doğru');
        } else {
            isCorrect = answer === q.correctAnswer;
        }

        if (isCorrect) {
            playSound('correct');
            const bonus = (streak + 1) % 3 === 0 ? 10 : 0;
            setScore(s => s + QUESTION_POINT + bonus);
            setCorrectCount(c => c + 1);
            const newStreak = streak + 1;
            setStreak(newStreak);
            setMaxStreak(m => Math.max(m, newStreak));
        } else {
            playSound('incorrect');
            setStreak(0);
        }
        // Cevap geri bildirimi küçük ekranlarda görünür olsun
        setTimeout(() => {
            feedbackRef.current?.scrollIntoView({ behavior: 'smooth', block: 'nearest' });
        }, 120);
    };

    const handleFinish = async (action: 'next' | 'close') => {
        if (isSaving) return;
        setIsSaving(true);
        setSaveError(null);
        const hasPassed = (correctCount / questions.length) >= PASS_THRESHOLD;
        const res = await onComplete(difficulty, testIndex, score, hasPassed, correctCount, questions.length, action);
        if (res && res.success === false) {
            setSaveError(res.error || 'İlerleme kaydedilemedi. Lütfen tekrar dene.');
            setIsSaving(false);
        }
    };

    const handleRetry = () => {
        setCurrentIndex(0);
        setAnswers(new Array(questions.length).fill(null));
        setIsFinished(false);
        setScore(0);
        setCorrectCount(0);
        setStreak(0);
        setMaxStreak(0);
        setSaveError(null);
    };

    if (isLoading) return (
        <div className="fixed inset-0 z-[100] flex flex-col items-center justify-center gap-4 bg-[#f2f7ff]">
            <div className="w-14 h-14 rounded-2xl bg-gradient-to-br from-sky-500 to-indigo-500 flex items-center justify-center shadow-lg">
                <Sparkles className="w-6 h-6 text-white animate-spin" style={{ animationDuration: '2.5s' }} />
            </div>
            <p className="text-slate-500 font-bold text-xs uppercase tracking-widest animate-pulse">Sorular Yükleniyor...</p>
        </div>
    );

    if (error) return (
        <div className="fixed inset-0 z-[100] flex flex-col items-center justify-center p-6 bg-[#f2f7ff] text-center gap-4">
            <div className="p-5 bg-rose-50 rounded-3xl border-2 border-rose-200">
                <Bug className="w-10 h-10 text-rose-500" />
            </div>
            <p className="text-slate-900 font-bold max-w-sm">{error}</p>
            <Button onClick={onBack} className="mt-2 bg-white border-2 border-slate-200 border-b-[4px] border-b-slate-300 hover:bg-slate-50 text-slate-800 font-extrabold rounded-2xl px-8">
                Geri Dön
            </Button>
        </div>
    );

    const currentQuestion = questions[currentIndex];
    const isAnswered = answers[currentIndex] !== null && answers[currentIndex] !== undefined;
    const progress = ((currentIndex + (isAnswered ? 1 : 0)) / questions.length) * 100;

    if (isFinished) {
        const hasPassed = (correctCount / questions.length) >= PASS_THRESHOLD;
        const effectivePassed = hasPassed || isAlreadyPassed;
        const successRate = Math.round((correctCount / questions.length) * 100);
        const grade = hasPassed
            ? successRate >= 90
                ? { label: 'Mükemmel!', emoji: '🏆', color: 'from-amber-500 to-orange-500', bar: 'from-amber-400 to-orange-500' }
                : { label: 'Geçtin!', emoji: '⭐', color: 'from-emerald-500 to-teal-500', bar: 'from-emerald-400 to-teal-500' }
            : isAlreadyPassed
            ? { label: 'Pratik Tamamlandı', emoji: '📘', color: 'from-sky-500 to-indigo-500', bar: 'from-sky-400 to-indigo-500' }
            : { label: 'Tekrar Dene', emoji: '💪', color: 'from-rose-500 to-pink-500', bar: 'from-rose-400 to-pink-500' };

        const expectedAnswer = (q: Question) =>
            q.type === 'Doğru/Yanlış' ? (q.correctAnswer === 'Doğru') : q.correctAnswer;
        const formatAnswer = (q: Question, val: string | boolean | null | undefined) => {
            if (val === null || val === undefined) return 'Boş bırakıldı';
            if (q.type === 'Doğru/Yanlış') return val ? 'Doğru' : 'Yanlış';
            return String(val);
        };
        const wrongItems = questions
            .map((q, i) => ({ q, given: answers[i] }))
            .filter(({ q, given }) => given !== null && given !== undefined && given !== expectedAnswer(q));

        return (
            <div className="fixed inset-0 z-[100] flex items-center justify-center p-4 bg-gradient-to-b from-[#eff6ff] via-[#f7faff] to-[#eef2ff] overflow-y-auto">
                <div className="relative w-full max-w-sm flex flex-col gap-3.5 animate-in fade-in slide-in-from-bottom-4 duration-500 py-4 px-1">
                    <div className="w-full rounded-3xl p-6 text-center bg-white border-2 border-slate-200 border-b-[5px] border-b-slate-300 shadow-lg relative overflow-hidden">
                        <div className={cn("absolute top-0 left-0 right-0 h-1.5 bg-gradient-to-r", grade.bar)} />
                        <div className="text-4xl sm:text-5xl mb-2.5">{grade.emoji}</div>
                        <h2 className={cn("text-2xl sm:text-3xl font-headline font-black text-transparent bg-clip-text bg-gradient-to-r mb-1", grade.color)}>{grade.label}</h2>
                        <p className="text-slate-500 text-xs font-extrabold uppercase tracking-wider mb-4 break-words">{topic.title} · {difficulty}</p>
                        <div className="flex items-end justify-center gap-1 mb-1">
                            <span className={cn("text-5xl sm:text-6xl font-black text-transparent bg-clip-text bg-gradient-to-r tabular-nums", grade.color)}>{successRate}</span>
                            <span className="text-2xl font-black text-slate-400 mb-1.5">%</span>
                        </div>
                        <p className="text-slate-500 text-sm font-semibold">{correctCount} doğru · {questions.length - correctCount} yanlış</p>
                        {!hasPassed && !isAlreadyPassed && (
                            <p className="text-slate-500 text-xs font-bold mt-1.5">Geçmek için en az %70 doğru gerekir.</p>
                        )}
                        {!hasPassed && isAlreadyPassed && (
                            <p className="text-sky-700 text-xs font-bold mt-1.5">Bu testi daha önce geçtin, ilerlemen korunuyor.</p>
                        )}
                    </div>

                    <div className="grid grid-cols-3 gap-2.5">
                        <div className="bg-amber-50 border-2 border-amber-200 rounded-2xl p-3 text-center">
                            <Zap className="w-4 h-4 text-amber-500 fill-amber-400 mx-auto mb-1" />
                            <p className="text-lg font-black text-amber-900 tabular-nums">+{!hasPassed ? 0 : (isAlreadyPassed ? 0 : score)}</p>
                            <p className="text-[10px] font-extrabold text-amber-700 uppercase tracking-wider">{isAlreadyPassed && hasPassed ? 'Pratik' : 'Puan'}</p>
                        </div>
                        <div className="bg-orange-50 border-2 border-orange-200 rounded-2xl p-3 text-center">
                            <Flame className="w-4 h-4 text-orange-500 fill-orange-500 mx-auto mb-1" />
                            <p className="text-lg font-black text-orange-900 tabular-nums">{maxStreak}</p>
                            <p className="text-[10px] font-extrabold text-orange-700 uppercase tracking-wider">Seri</p>
                        </div>
                        <div className={cn("rounded-2xl p-3 text-center border-2", effectivePassed ? "bg-emerald-50 border-emerald-200" : "bg-rose-50 border-rose-200")}>
                            <Trophy className={cn("w-4 h-4 mx-auto mb-1", effectivePassed ? "text-emerald-500" : "text-rose-500")} />
                            <p className={cn("text-lg font-black", effectivePassed ? "text-emerald-900" : "text-rose-900")}>{effectivePassed ? '✓' : '✗'}</p>
                            <p className={cn("text-[10px] font-extrabold uppercase tracking-wider", effectivePassed ? "text-emerald-700" : "text-rose-700")}>{effectivePassed ? 'Geçti' : 'Kaldı'}</p>
                        </div>
                    </div>

                    {hasPassed && !isAlreadyPassed && (
                        <p className="text-center text-[11px] font-semibold text-slate-500">
                            Bu konunun tüm testlerini tamamladığında +10.000 XP kazanırsın.
                        </p>
                    )}

                    {saveError && (
                        <div role="alert" className="rounded-2xl border-2 border-rose-200 bg-rose-50 px-4 py-3 text-center text-xs font-bold text-rose-700">
                            {saveError}
                        </div>
                    )}

                    <div className="flex flex-col gap-2.5 mt-1">
                        {hasPassed && (
                            <button
                                onClick={() => handleFinish('next')}
                                disabled={isSaving}
                                className="w-full flex items-center justify-center gap-2 py-4 bg-gradient-to-r from-sky-500 to-indigo-600 border-b-[4px] border-b-indigo-800/70 text-white font-black rounded-2xl shadow-md hover:brightness-105 active:translate-y-[1px] transition-all disabled:opacity-50 text-sm uppercase tracking-wider touch-manipulation"
                            >
                                {isSaving ? <Loader2 className="w-4 h-4 animate-spin" /> : <ArrowRight className="w-4 h-4" />}
                                {isSaving ? 'Kaydediliyor...' : 'Sonraki Test'}
                            </button>
                        )}
                        {!hasPassed && (
                            <button
                                onClick={handleRetry}
                                disabled={isSaving}
                                className={cn(
                                    "w-full flex items-center justify-center gap-2 py-4 rounded-2xl font-black transition-all active:translate-y-[1px] disabled:opacity-50 text-sm uppercase tracking-wider touch-manipulation",
                                    isAlreadyPassed
                                        ? "bg-white border-2 border-sky-200 border-b-[4px] border-b-sky-300 text-sky-700 hover:bg-sky-50"
                                        : "bg-gradient-to-r from-sky-500 to-indigo-600 border-b-[4px] border-b-indigo-800/70 text-white shadow-md hover:brightness-105"
                                )}
                            >
                                <RotateCcw className="w-4 h-4" />
                                {isAlreadyPassed ? 'Tekrar Çöz' : 'Tekrar Dene'}
                            </button>
                        )}
                        <button
                            onClick={() => handleFinish('close')}
                            disabled={isSaving}
                            className="w-full flex items-center justify-center gap-2 py-3.5 bg-white border-2 border-slate-200 border-b-[4px] border-b-slate-300 hover:bg-slate-50 text-slate-700 font-extrabold rounded-2xl transition-all active:translate-y-[1px] disabled:opacity-50 text-sm touch-manipulation"
                        >
                            {isSaving ? <Loader2 className="w-4 h-4 animate-spin" /> : <X className="w-4 h-4" />}
                            {effectivePassed ? 'Listeye Dön' : 'Sonucu Kaydet & Çık'}
                        </button>
                    </div>

                    {wrongItems.length > 0 && (
                        <details className="rounded-2xl bg-white border-2 border-slate-200 border-b-[4px] border-b-slate-300 px-4 py-3 open:pb-4">
                            <summary className="cursor-pointer list-none flex items-center justify-between gap-2 font-extrabold text-sm text-slate-700 touch-manipulation">
                                <span className="flex items-center gap-2">
                                    <BookOpen className="w-4 h-4 text-sky-600" />
                                    Yanlışlarını İncele ({wrongItems.length})
                                </span>
                                <ChevronDown className="w-4 h-4 text-slate-400" />
                            </summary>
                            <div className="mt-3 space-y-2.5">
                                {wrongItems.map(({ q, given }, i) => {
                                    const exp = (q as any).explanation || (q as any).aciklama || (q as any).cozum;
                                    return (
                                        <div key={q.id || i} className="rounded-xl bg-slate-50 border border-slate-200 p-3 text-left">
                                            <p className="text-xs font-extrabold text-slate-800 leading-snug break-words">{q.text}</p>
                                            <p className="mt-1.5 text-[11px] font-bold text-rose-600 break-words">Senin cevabın: {formatAnswer(q, given)}</p>
                                            <p className="text-[11px] font-bold text-emerald-700 break-words">Doğru cevap: {formatAnswer(q, expectedAnswer(q))}</p>
                                            {exp && (
                                                <p className="mt-1.5 text-[11px] font-semibold text-slate-600 leading-snug break-words">{exp}</p>
                                            )}
                                        </div>
                                    );
                                })}
                            </div>
                        </details>
                    )}
                </div>
            </div>
        );
    }

    return (
        <div className="fixed inset-0 z-[100] flex flex-col bg-gradient-to-b from-[#eff6ff] via-[#f7faff] to-[#eef2ff] text-slate-900 overflow-hidden">
            {/* TOP BAR */}
            <div className="relative z-10 flex-shrink-0 bg-white/90 backdrop-blur-xl border-b border-slate-200/80 px-4 pt-[max(0.85rem,env(safe-area-inset-top))] pb-3">
                <div className="max-w-3xl mx-auto">
                    <div className="flex items-center justify-between mb-2.5 gap-2">
                        <button onClick={() => setShowExitConfirm(true)} aria-label="Testten çık" className="flex items-center gap-1.5 text-slate-600 hover:text-slate-900 transition-colors group min-h-[44px] px-3 -ml-2 rounded-xl hover:bg-slate-100">
                            <ChevronLeft className="w-5 h-5 group-hover:-translate-x-0.5 transition-transform" />
                            <span className="text-sm font-extrabold">Çık</span>
                        </button>

                        <div className="flex items-center gap-2">
                            {streak >= 3 && (
                                <div className="flex items-center gap-1 bg-orange-50 border-2 border-orange-200 rounded-xl px-2.5 py-1">
                                    <Flame className="w-3.5 h-3.5 text-orange-500 fill-orange-500" />
                                    <span className="text-xs font-black text-orange-700 tabular-nums">{streak}</span>
                                </div>
                            )}
                            <div className="flex items-center gap-1 bg-amber-50 border-2 border-amber-200 rounded-xl px-3 py-1">
                                <Zap className="w-3.5 h-3.5 text-amber-500 fill-amber-400" />
                                <span className="text-xs sm:text-sm font-black text-amber-800 tabular-nums">{score}</span>
                            </div>
                            <div className={cn("px-2.5 py-1 rounded-xl border-2 text-xs font-extrabold",
                                difficulty === 'Kolay' ? 'bg-emerald-50 border-emerald-200 text-emerald-700' :
                                difficulty === 'Orta' ? 'bg-amber-50 border-amber-200 text-amber-700' :
                                'bg-rose-50 border-rose-200 text-rose-700'
                            )}>
                                {difficulty}
                            </div>
                        </div>
                    </div>

                    <div className="flex items-center gap-3">
                        <div className="flex-1 h-2.5 bg-slate-100 rounded-full overflow-hidden border border-slate-200 p-[1px]">
                            <div
                                className="h-full bg-gradient-to-r from-emerald-400 via-teal-400 to-sky-500 rounded-full transition-all duration-500 ease-out"
                                style={{ width: `${progress}%` }}
                            />
                        </div>
                        <span className="text-xs font-black text-slate-500 flex-shrink-0 tabular-nums">
                            {currentIndex + 1}/{questions.length}
                        </span>
                    </div>
                </div>
            </div>

            {/* QUESTION AREA */}
            <div ref={scrollRef} className="relative z-10 flex-1 overflow-y-auto px-4 pb-4 pt-4">
                <div className="max-w-3xl mx-auto flex flex-col gap-4">
                    <div className="flex items-center gap-2 min-w-0">
                        <div className="px-2.5 py-1 rounded-xl bg-sky-100 border border-sky-200 flex items-center justify-center flex-shrink-0">
                            <span className="text-[11px] font-black text-sky-700">Soru {currentIndex + 1}</span>
                        </div>
                        <div className="h-px flex-1 bg-slate-200" />
                        <span className="text-[11px] font-bold text-slate-400 uppercase tracking-wider truncate max-w-[60%]">{topic.title}</span>
                    </div>

                    <div className="bg-white border-2 border-slate-200/90 border-b-[4px] border-b-slate-300/80 rounded-3xl p-4 sm:p-6 shadow-sm">
                        <p className="text-base md:text-xl font-bold text-slate-900 leading-relaxed break-words">
                            {currentQuestion?.text}
                        </p>
                    </div>

                    <div className="flex flex-col gap-2.5">
                        {(currentQuestion?.type === 'Doğru/Yanlış'
                            ? ["Doğru", "Yanlış"]
                            : currentQuestion?.options || []
                        ).map((opt, idx) => {
                            const answerVal = currentQuestion?.type === 'Doğru/Yanlış' ? opt === 'Doğru' : opt;
                            const isSelected = answers[currentIndex] === answerVal;
                            let isCorrect = false;
                            if (currentQuestion?.type === 'Doğru/Yanlış') {
                                isCorrect = (opt === 'Doğru') === (currentQuestion.correctAnswer === 'Doğru');
                            } else {
                                isCorrect = opt === currentQuestion?.correctAnswer;
                            }

                            let style = 'border-slate-200 border-b-[4px] border-b-slate-300 bg-white text-slate-800 hover:border-sky-300 hover:bg-sky-50/50 active:translate-y-[1px] cursor-pointer';
                            let letterStyle = 'bg-slate-100 border-slate-200 text-slate-600';
                            let icon = null;

                            if (isAnswered) {
                                if (isCorrect) {
                                    style = 'border-emerald-400 border-b-[4px] border-b-emerald-600 bg-emerald-50 text-emerald-950 shadow-sm cursor-default';
                                    letterStyle = 'bg-emerald-500 border-emerald-600 text-white';
                                    icon = <CheckCircle2 className="w-5 h-5 text-emerald-600 flex-shrink-0" />;
                                } else if (isSelected) {
                                    style = 'border-rose-400 border-b-[4px] border-b-rose-600 bg-rose-50 text-rose-950 shadow-sm cursor-default';
                                    letterStyle = 'bg-rose-500 border-rose-600 text-white';
                                    icon = <XCircle className="w-5 h-5 text-rose-600 flex-shrink-0" />;
                                } else {
                                    style = 'border-slate-200 bg-slate-50/80 text-slate-400 cursor-default';
                                    letterStyle = 'bg-slate-100 border-slate-200 text-slate-400';
                                }
                            }

                            return (
                                <button
                                    key={idx}
                                    disabled={isAnswered}
                                    onClick={() => handleAnswer(answerVal)}
                                    className={cn(
                                        'w-full flex items-center gap-3.5 px-4 py-3.5 rounded-2xl border-2 text-left transition-all duration-200 font-bold',
                                        style
                                    )}
                                >
                                    <span className={cn('flex-shrink-0 w-8 h-8 rounded-xl border-2 flex items-center justify-center text-xs font-black transition-all', letterStyle)}>
                                        {currentQuestion?.type === 'Doğru/Yanlış' ? (opt === 'Doğru' ? '✓' : '✗') : OPTION_LETTERS[idx]}
                                    </span>
                                    <span className="flex-1 min-w-0 break-words text-sm md:text-base leading-snug">{opt.toString()}</span>
                                    {icon}
                                </button>
                            );
                        })}
                    </div>

                    {isAnswered && (() => {
                        const q = currentQuestion;
                        const expected = q.type === 'Doğru/Yanlış' ? (q.correctAnswer === 'Doğru') : q.correctAnswer;
                        const isCorrect = answers[currentIndex] === expected;
                        const exp = (q as any).explanation || (q as any).aciklama || (q as any).cozum;
                        const expectedText = q.type === 'Doğru/Yanlış'
                            ? (q.correctAnswer === 'Doğru' ? 'Doğru' : 'Yanlış')
                            : String(q.correctAnswer ?? '');
                        return (
                            <div
                                ref={feedbackRef}
                                role="status"
                                className={cn(
                                    "rounded-2xl border-2 border-b-[4px] p-4 flex items-start gap-3",
                                    isCorrect
                                        ? "bg-emerald-50 border-emerald-200 border-b-emerald-300"
                                        : "bg-rose-50 border-rose-200 border-b-rose-300"
                                )}
                            >
                                {isCorrect
                                    ? <CheckCircle2 className="w-5 h-5 text-emerald-600 shrink-0 mt-0.5" />
                                    : <XCircle className="w-5 h-5 text-rose-600 shrink-0 mt-0.5" />}
                                <div className="min-w-0 flex-1">
                                    <p className={cn("text-sm font-black", isCorrect ? "text-emerald-900" : "text-rose-900")}>
                                        {isCorrect ? 'Doğru cevap! Harika gidiyorsun.' : 'Bu soruda yanlış yaptın.'}
                                    </p>
                                    <p className={cn("text-xs font-semibold mt-0.5 leading-snug break-words", isCorrect ? "text-emerald-800/80" : "text-rose-800/80")}>
                                        {isCorrect
                                            ? 'Bilgini pekiştirmek için sonraki soruya geçebilirsin.'
                                            : `Doğru cevap: ${expectedText}. Soruyu dikkatlice inceleyip not al.`}
                                    </p>
                                    {exp && (
                                        <p className="mt-2 text-xs font-semibold text-slate-700 leading-relaxed break-words">{exp}</p>
                                    )}
                                </div>
                            </div>
                        );
                    })()}
                </div>
            </div>

            {/* STICKY NEXT BUTTON — küçük ekranlarda her zaman görünür */}
            <div className="relative z-10 flex-shrink-0 bg-white/92 backdrop-blur-xl border-t border-slate-200/80 px-4 py-3 pb-[max(0.75rem,env(safe-area-inset-bottom))]">
                <div className="max-w-3xl mx-auto">
                    <button
                        onClick={() => currentIndex < questions.length - 1 ? setCurrentIndex(prev => prev + 1) : setIsFinished(true)}
                        disabled={!isAnswered}
                        className={cn(
                            'w-full flex items-center justify-center gap-2 py-4 rounded-2xl font-black text-sm uppercase tracking-wider transition-all duration-200',
                            isAnswered
                                ? 'bg-gradient-to-r from-sky-500 to-indigo-600 border-b-[4px] border-b-indigo-800/70 text-white shadow-md hover:brightness-105 active:translate-y-[1px]'
                                : 'bg-slate-200/80 text-slate-400 cursor-not-allowed'
                        )}
                    >
                        {currentIndex === questions.length - 1
                            ? <><Trophy className="w-4 h-4" /> Sonucu Gör</>
                            : <>Sonraki Soru <ArrowRight className="w-4 h-4" /></>
                        }
                    </button>
                </div>
            </div>

            {/* ÇIKIŞ ONAYI */}
            {showExitConfirm && (
                <div className="fixed inset-0 z-[120] flex items-center justify-center bg-slate-900/45 backdrop-blur-sm p-4" role="dialog" aria-modal="true" aria-labelledby="exit-test-title">
                    <div className="w-full max-w-sm rounded-3xl bg-white border-2 border-slate-200 border-b-[5px] border-b-slate-300 p-5 shadow-xl">
                        <div className="w-12 h-12 rounded-2xl bg-amber-50 border-2 border-amber-200 text-amber-600 flex items-center justify-center mx-auto mb-3">
                            <XCircle className="w-6 h-6" />
                        </div>
                        <h2 id="exit-test-title" className="text-center text-lg font-headline font-black text-slate-900">Testten çıkılsın mı?</h2>
                        <p className="mt-1 text-center text-sm font-semibold text-slate-500">Bu testteki cevapların kaydedilmeyecek.</p>
                        <div className="mt-4 grid grid-cols-2 gap-2.5">
                            <button
                                onClick={() => setShowExitConfirm(false)}
                                className="h-12 rounded-2xl border-2 border-slate-200 border-b-[4px] border-b-slate-300 bg-white hover:bg-slate-50 active:translate-y-[1px] font-extrabold text-sm text-slate-700 transition-all"
                            >
                                Devam Et
                            </button>
                            <button
                                onClick={onBack}
                                className="h-12 rounded-2xl bg-gradient-to-r from-rose-500 to-pink-600 border-b-[4px] border-b-rose-800 hover:brightness-105 active:translate-y-[1px] font-extrabold text-sm text-white transition-all"
                            >
                                Çık
                            </button>
                        </div>
                    </div>
                </div>
            )}
        </div>
    );
}

// =================================================================
// 2. KONU LİSTESİ — Açık Oyun Uygulaması Tasarımı
// =================================================================
function QuestionBankCoursePageComponent() {
    const params = useParams();
    const { user } = useAuth();
    const courseId = params.courseId as string;

    const [course, setCourse] = useState<Course | null>(null);
    const [isLoading, setIsLoading] = useState(true);
    const [loadError, setLoadError] = useState<string | null>(null);
    const [topicProgress, setTopicProgress] = useState<QuestionBankProgress>({});
    const [testCounts, setTestCounts] = useState<{ [topicId: string]: { easy: number; medium: number; hard: number; } }>({});
    const [classRank, setClassRank] = useState<{rank: number; total: number} | null>(null);
    const [rankLoading, setRankLoading] = useState(false);

    const [selectedTopic, setSelectedTopic] = useState<Topic | null>(null);
    const [activeTest, setActiveTest] = useState<{ topic: Topic, difficulty: 'Kolay' | 'Orta' | 'Zor', testIndex: number } | null>(null);
    const [completionNotice, setCompletionNotice] = useState<string | null>(null);

    useEffect(() => {
        if (!user?.uid || !courseId) return;
        const cacheKey = `soru_bankasi_course_page_v1_${user.uid}_${courseId}`;
        try {
            const raw = sessionStorage.getItem(cacheKey);
            if (raw) {
                const parsed = JSON.parse(raw);
                if (parsed && Date.now() - Number(parsed.at || 0) < 2 * 60 * 1000 && parsed.course) {
                    setCourse(parsed.course);
                    setTopicProgress(parsed.progress || {});
                    setTestCounts(parsed.testCounts || {});
                    setIsLoading(false);
                    return;
                }
            }
        } catch {}

        const fetchInitialData = async () => {
            setIsLoading(true);
            try {
                // Tek sunucu çağrısı: ders + ilerleme + soru sayıları (0 istemci Firestore okuması)
                const result = await getSoruBankasiCoursePageAction(courseId, user.uid);
                if (!result.success || !result.course) {
                    setLoadError(result.error || 'Ders bulunamadı.');
                    return;
                }
                const nextCourse = result.course;
                const nextProgress = result.progress || {};
                const nextCounts = result.testCounts || {};
                setCourse(nextCourse);
                setTopicProgress(nextProgress);
                setTestCounts(nextCounts);
                try {
                    sessionStorage.setItem(cacheKey, JSON.stringify({
                        at: Date.now(),
                        course: nextCourse,
                        progress: nextProgress,
                        testCounts: nextCounts,
                    }));
                } catch {}
            } catch (e: any) {
                console.error(e);
                setLoadError('Ders bilgileri yüklenirken bir hata oluştu.');
            } finally { setIsLoading(false); }
        };
        fetchInitialData();
    }, [user?.uid, courseId]);

    // Sınıf sıralaması yalnızca kullanıcı istediğinde yüklenir (gereksiz toplu okuma yapılmaz)
    const handleLoadRank = useCallback(async () => {
        if (!user?.uid || !user?.class || !courseId || rankLoading) return;
        setRankLoading(true);
        try {
            const rankResult = await getCourseLeaderboard(courseId, user.class, user.uid);
            if (rankResult && !rankResult.error) {
                setClassRank({ rank: rankResult.rank, total: rankResult.total });
            }
        } catch {}
        finally { setRankLoading(false); }
    }, [user?.uid, user?.class, courseId, rankLoading]);

    const sortedUnits = useMemo(() => {
        if (!course?.units) return [];
        const getOrderValue = (item: any) => {
            if (typeof item.order === 'number' && item.order !== 0) return item.order;
            if (item.order && !isNaN(Number(item.order)) && Number(item.order) !== 0) return Number(item.order);
            const match = item.title?.match(/^(\d+)/);
            if (match) return parseInt(match[1], 10);
            return 9999;
        };
        const unitsCopy = [...course.units];
        unitsCopy.sort((a, b) => getOrderValue(a) - getOrderValue(b));
        return unitsCopy.map(unit => {
            const topicsCopy = [...(unit.topics || [])];
            topicsCopy.sort((a, b) => getOrderValue(a) - getOrderValue(b));
            return { ...unit, topics: topicsCopy };
        });
    }, [course]);

    const allSortedTopics = useMemo(() => sortedUnits.flatMap(u => u.topics || []), [sortedUnits]);

    const hasTopicQuestions = useCallback((topicId: string) => {
        const c = testCounts[topicId];
        return !!c && (c.easy + c.medium + c.hard) > 0;
    }, [testCounts]);

    const isLevelCompleted = useCallback((topicId: string, key: 'easy' | 'medium' | 'hard') => {
        const progress = topicProgress[topicId];
        const counts = testCounts[topicId];
        if (!counts) return false;
        const total = Math.ceil((counts[key] || 0) / 10);
        if (total === 0) return false;
        return Object.values(progress?.[key] || {}).filter(res => res.status === 'passed').length >= total;
    }, [topicProgress, testCounts]);

    const isTopicCompleted = useCallback((topicId: string) => {
        const counts = testCounts[topicId];
        if (!counts || (counts.easy + counts.medium + counts.hard) === 0) return false;
        return (['easy', 'medium', 'hard'] as const).every(key => {
            const total = Math.ceil((counts[key] || 0) / 10);
            if (total === 0) return true;
            return Object.values(topicProgress[topicId]?.[key] || {}).filter(res => res.status === 'passed').length >= total;
        });
    }, [topicProgress, testCounts]);

    const isTopicUnlocked = useCallback((topicId: string): boolean => {
        const idx = allSortedTopics.findIndex(t => t.id === topicId);
        if (idx <= 0) return true;
        // Soru içermeyen konuları atlayarak bir önceki sorulu konuya bak
        for (let j = idx - 1; j >= 0; j--) {
            const prevTopic = allSortedTopics[j];
            const c = testCounts[prevTopic.id];
            if (!c || (c.easy + c.medium + c.hard) === 0) continue;
            if (isTopicCompleted(prevTopic.id)) return true;
            if ((c.easy || 0) > 0) return isLevelCompleted(prevTopic.id, 'easy');
            return false;
        }
        return true;
    }, [isTopicCompleted, isLevelCompleted, allSortedTopics, testCounts]);

    // Konu özeti: toplam soru/test, tamamlanan testler ve sıradaki adım
    const getTopicSummary = useCallback((topicId: string) => {
        const counts = testCounts[topicId] || { easy: 0, medium: 0, hard: 0 };
        const totalQ = counts.easy + counts.medium + counts.hard;
        const totalTests = Math.ceil(counts.easy / 10) + Math.ceil(counts.medium / 10) + Math.ceil(counts.hard / 10);
        let passedTests = 0;
        let attemptedTests = 0;
        let next: { difficulty: 'Kolay' | 'Orta' | 'Zor'; testIndex: number } | null = null;
        const levelStats: Record<'easy' | 'medium' | 'hard', { total: number; passed: number; attempted: number }> = {
            easy: { total: 0, passed: 0, attempted: 0 },
            medium: { total: 0, passed: 0, attempted: 0 },
            hard: { total: 0, passed: 0, attempted: 0 },
        };
        for (const lvl of LEVELS) {
            const count = counts[lvl.key] || 0;
            const total = Math.ceil(count / 10);
            const prog = topicProgress[topicId]?.[lvl.key] || {};
            levelStats[lvl.key].total = total;
            for (let i = 0; i < total; i++) {
                const res = prog[i];
                if (res) {
                    attemptedTests++;
                    levelStats[lvl.key].attempted++;
                }
                if (res?.status === 'passed') {
                    passedTests++;
                    levelStats[lvl.key].passed++;
                } else if (!next) {
                    next = { difficulty: lvl.label, testIndex: i };
                }
            }
        }
        return { counts, totalQ, totalTests, passedTests, attemptedTests, next, levelStats };
    }, [testCounts, topicProgress]);

    // Kaldığın yerden devam: ilk tamamlanmamış konudaki ilk geçilmemiş test
    const resumeTarget = useMemo(() => {
        const levels: Array<{ label: 'Kolay' | 'Orta' | 'Zor'; key: 'easy' | 'medium' | 'hard' }> = [
            { label: 'Kolay', key: 'easy' },
            { label: 'Orta', key: 'medium' },
            { label: 'Zor', key: 'hard' },
        ];
        for (const topic of allSortedTopics) {
            const counts = testCounts[topic.id];
            if (!counts || (counts.easy + counts.medium + counts.hard) === 0) continue;
            if (isTopicCompleted(topic.id)) continue;
            if (!isTopicUnlocked(topic.id)) continue;
            for (const lvl of levels) {
                const total = Math.ceil((counts[lvl.key] || 0) / 10);
                if (total === 0) continue;
                const passed = topicProgress[topic.id]?.[lvl.key] || {};
                for (let i = 0; i < total; i++) {
                    if (passed[i]?.status !== 'passed') {
                        return { topic, difficulty: lvl.label, testIndex: i };
                    }
                }
            }
        }
        return null;
    }, [allSortedTopics, testCounts, topicProgress, isTopicCompleted, isTopicUnlocked]);

    const defaultOpenUnitId = useMemo(() => {
        if (resumeTarget) {
            const unit = sortedUnits.find(u => (u.topics || []).some(t => t.id === resumeTarget.topic.id));
            if (unit) return unit.id;
        }
        return sortedUnits.find(u => (u.topics || []).some(t => hasTopicQuestions(t.id)))?.id;
    }, [resumeTarget, sortedUnits, hasTopicQuestions]);

    const selectedTopicUnit = useMemo(
        () => sortedUnits.find(u => (u.topics || []).some(t => t.id === selectedTopic?.id)) || null,
        [sortedUnits, selectedTopic]
    );

    const selectedTopicSummary = useMemo(
        () => (selectedTopic ? getTopicSummary(selectedTopic.id) : null),
        [selectedTopic, getTopicSummary]
    );

    const launchTest = useCallback((topic: Topic, difficulty: 'Kolay' | 'Orta' | 'Zor', testIndex: number) => {
        setActiveTest({ topic, difficulty, testIndex });
        setSelectedTopic(null);
    }, []);

    const topicsWithQuestions = useMemo(
        () => allSortedTopics.filter(t => hasTopicQuestions(t.id)),
        [allSortedTopics, hasTopicQuestions]
    );

    const allQuestionsCompleted = topicsWithQuestions.length > 0 && resumeTarget === null;

    const handleTestComplete = async (
        difficulty: 'Kolay' | 'Orta' | 'Zor', testIndex: number, score: number,
        passed: boolean, correctCount: number, totalQuestions: number, action: 'next' | 'close' = 'close'
    ): Promise<{ success: boolean; error?: string }> => {
        if (!user || !activeTest) return { success: false, error: 'Oturum bilgisi bulunamadı. Lütfen tekrar giriş yap.' };

        const currentProgress = topicProgress[activeTest.topic.id];
        const wasAlreadyPassed = currentProgress?.[difficultyMap[difficulty]]?.[testIndex]?.status === 'passed';

        let testScore = 0;
        if (passed && !wasAlreadyPassed) {
            testScore = score;
        }

        let isTopicCompletedNow = false;
        const alreadyTopicCompleted = (user as any).completedTopics?.includes(activeTest.topic.id) || isTopicCompleted(activeTest.topic.id);

        if (passed && !alreadyTopicCompleted) {
            const counts = testCounts[activeTest.topic.id];
            const totalTestsNeeded = Math.ceil((counts?.easy || 0) / 10) + Math.ceil((counts?.medium || 0) / 10) + Math.ceil((counts?.hard || 0) / 10);
            let passedCountSoFar = 0;
            if (currentProgress) {
                ['easy', 'medium', 'hard'].forEach(d => {
                    const diffKey = d as 'easy' | 'medium' | 'hard';
                    passedCountSoFar += Object.values(currentProgress[diffKey] || {}).filter(r => r.status === 'passed').length;
                });
            }
            isTopicCompletedNow = totalTestsNeeded > 0 && !wasAlreadyPassed && (passedCountSoFar + 1) >= totalTestsNeeded;
        }

        const finalStatus = (passed || wasAlreadyPassed) ? 'passed' : 'failed';
        const result: TestResult = {
            status: finalStatus,
            correct: correctCount,
            total: totalQuestions,
            score: testScore
        };

        const saveResult = await updateTopicTestProgress(
            user.uid,
            courseId,
            activeTest.topic.id,
            difficultyMap[difficulty],
            testIndex,
            result,
            undefined,
            {
                isTopicCompleted: isTopicCompletedNow,
                topicTitle: activeTest.topic.title,
                courseTitle: course?.title
            }
        );

        if (!saveResult.success) {
            return { success: false, error: saveResult.error || 'İlerleme kaydedilemedi. Lütfen tekrar dene.' };
        }

        const nextProgress = {
            ...topicProgress,
            [activeTest.topic.id]: {
                ...(topicProgress[activeTest.topic.id] || {}),
                [difficultyMap[difficulty]]: {
                    ...(topicProgress[activeTest.topic.id]?.[difficultyMap[difficulty]] || {}),
                    [testIndex]: result
                }
            }
        } as QuestionBankProgress;
        setTopicProgress(nextProgress);
        try {
            const cacheKey = `soru_bankasi_course_page_v1_${user.uid}_${courseId}`;
            sessionStorage.setItem(cacheKey, JSON.stringify({
                at: Date.now(),
                course,
                progress: nextProgress,
                testCounts,
            }));
        } catch {}

        if (isTopicCompletedNow) {
            playSound('win');
            setCompletionNotice(`🎉 "${activeTest.topic.title}" konusunu tamamladın! +10.000 XP hesabına eklendi.`);
        }

        if (action === 'next' && passed) {
            const diffKey = difficultyMap[difficulty];
            const counts = testCounts[activeTest.topic.id] || { easy: 0, medium: 0, hard: 0 };
            const totalInCurDiff = Math.max(1, Math.ceil((counts[diffKey] || 0) / 10));
            if (testIndex + 1 < totalInCurDiff) {
                setActiveTest({ topic: activeTest.topic, difficulty, testIndex: testIndex + 1 });
            } else {
                const order: Array<{ label: 'Kolay' | 'Orta' | 'Zor'; key: 'easy' | 'medium' | 'hard' }> = [
                    { label: 'Kolay', key: 'easy' },
                    { label: 'Orta', key: 'medium' },
                    { label: 'Zor', key: 'hard' },
                ];
                const curIdx = order.findIndex(o => o.label === difficulty);
                const next = order.slice(curIdx + 1).find(o => (counts[o.key] || 0) > 0);
                if (next) {
                    setActiveTest({ topic: activeTest.topic, difficulty: next.label, testIndex: 0 });
                } else {
                    setActiveTest(null);
                }
            }
        } else {
            setActiveTest(null);
        }

        return { success: true };
    };

    if (isLoading) return (
        <div className="flex h-[100dvh] items-center justify-center bg-[#f2f7ff]">
            <div className="w-14 h-14 rounded-2xl bg-gradient-to-br from-sky-500 to-indigo-500 flex items-center justify-center shadow-lg">
                <Loader2 className="w-6 h-6 text-white animate-spin" />
            </div>
        </div>
    );

    if (loadError) return (
        <div className="min-h-[100dvh] bg-gradient-to-b from-[#eff6ff] via-[#f7faff] to-[#eef2ff] flex flex-col items-center justify-center p-6 text-center gap-3">
            <div className="w-16 h-16 rounded-2xl bg-rose-50 border-2 border-rose-200 text-rose-500 flex items-center justify-center">
                <BookOpen className="w-7 h-7" />
            </div>
            <h1 className="text-lg font-headline font-black text-slate-900">{loadError}</h1>
            <p className="text-sm text-slate-500 font-semibold max-w-xs">
                Aradığın ders bulunamadı. Macera haritasından başka bir ders seçebilirsin.
            </p>
            <Link href="/student/soru-bankasi" className="mt-2 inline-flex items-center gap-2 h-12 px-6 rounded-2xl bg-gradient-to-r from-sky-500 to-indigo-600 border-b-[4px] border-b-indigo-800/70 text-white font-black text-sm uppercase tracking-wider shadow-md hover:brightness-105 active:translate-y-[1px] transition-all touch-manipulation">
                <ChevronLeft className="w-4 h-4" /> Macera Haritasına Dön
            </Link>
        </div>
    );

    if (activeTest) {
        const isAlreadyPassed = topicProgress[activeTest.topic.id]?.[difficultyMap[activeTest.difficulty]]?.[activeTest.testIndex]?.status === 'passed';
        return (
            <QuestionTestOverlay
                key={`${activeTest.topic.id}-${activeTest.difficulty}-${activeTest.testIndex}`}
                topic={activeTest.topic}
                difficulty={activeTest.difficulty}
                testIndex={activeTest.testIndex}
                isAlreadyPassed={isAlreadyPassed}
                onComplete={handleTestComplete}
                onBack={() => setActiveTest(null)}
            />
        );
    }

    return (
        <div className="min-h-[100dvh] bg-gradient-to-b from-[#eff6ff] via-[#f7faff] to-[#eef2ff] text-slate-900 font-sans relative overflow-x-hidden">
            {/* HEADER */}
            <div className="sticky top-0 z-30 bg-white/85 backdrop-blur-2xl border-b border-slate-200/80 px-3.5 sm:px-6 h-16 flex items-center">
                <div className="flex items-center gap-2.5 sm:gap-3 max-w-6xl mx-auto w-full">
                    <Link href="/student/soru-bankasi" aria-label="Macera haritasına dön" className="w-11 h-11 rounded-xl bg-white border-2 border-slate-200 border-b-[3px] border-b-slate-300 text-slate-600 hover:text-slate-900 hover:bg-slate-50 flex items-center justify-center transition-colors shrink-0 touch-manipulation">
                        <ChevronLeft className="w-5 h-5" />
                    </Link>
                    <div className="flex-1 min-w-0">
                        <h1 className="text-sm sm:text-lg font-headline font-black text-slate-900 truncate">
                            {course?.title || 'Yükleniyor...'}
                        </h1>
                        {classRank ? (
                            <button
                                type="button"
                                onClick={handleLoadRank}
                                className="flex items-center gap-1 mt-0.5 hover:opacity-80 transition-opacity touch-manipulation"
                                title="Sınıf sıralamasını yenile"
                            >
                                <Trophy className="w-3 h-3 text-amber-500 shrink-0" />
                                <span className="text-[11px] font-bold text-amber-600 truncate">Sınıf Sıralaması: #{classRank.rank}</span>
                            </button>
                        ) : user?.class ? (
                            <button
                                type="button"
                                onClick={handleLoadRank}
                                disabled={rankLoading}
                                className="flex items-center gap-1 mt-0.5 text-[11px] font-bold text-amber-600 hover:text-amber-700 disabled:opacity-60 transition-colors touch-manipulation"
                            >
                                {rankLoading ? <Loader2 className="w-3 h-3 animate-spin shrink-0" /> : <Trophy className="w-3 h-3 text-amber-500 shrink-0" />}
                                <span className="truncate">{rankLoading ? 'Sıralama yükleniyor...' : 'Sınıf sıralamamı gör'}</span>
                            </button>
                        ) : null}
                    </div>
                    <div className="flex items-center gap-1.5 bg-amber-50 border-2 border-amber-200 rounded-xl px-2.5 sm:px-3 py-1.5 shrink-0">
                        <Star className="w-3.5 h-3.5 text-amber-500 fill-amber-400 shrink-0" />
                        <span className="text-[11px] sm:text-xs font-black text-amber-800 whitespace-nowrap"><span className="hidden sm:inline">Ünite başı </span>10.000 XP</span>
                    </div>
                </div>
            </div>

            {/* CONTENT */}
            <div className="px-3.5 sm:px-6 lg:px-8 pb-32 pt-5 max-w-6xl mx-auto space-y-5">
                {completionNotice && (
                    <div role="status" className="flex items-center gap-3 rounded-2xl border-2 border-emerald-200 border-b-[4px] border-b-emerald-300 bg-emerald-50 px-4 py-3">
                        <Sparkles className="w-5 h-5 text-emerald-600 shrink-0" />
                        <p className="flex-1 min-w-0 text-xs sm:text-sm font-extrabold text-emerald-900 break-words">{completionNotice}</p>
                        <button
                            onClick={() => setCompletionNotice(null)}
                            aria-label="Bildirimi kapat"
                            className="w-9 h-9 -mr-1 rounded-xl flex items-center justify-center text-emerald-700 hover:bg-emerald-100 transition-colors shrink-0 touch-manipulation"
                        >
                            <X className="w-4 h-4" />
                        </button>
                    </div>
                )}

                {sortedUnits.length === 0 || allSortedTopics.length === 0 ? (
                    <div className="flex flex-col items-center justify-center p-8 sm:p-12 text-center rounded-3xl bg-white border-2 border-slate-200 border-b-[4px] border-b-slate-300 shadow-sm">
                        <div className="w-16 h-16 bg-sky-50 border-2 border-sky-200 rounded-2xl flex items-center justify-center mb-4">
                            <BookOpen className="h-8 w-8 text-sky-500" />
                        </div>
                        <h3 className="text-lg font-headline font-black text-slate-900 mb-1">Bu ders için henüz konu eklenmemiş</h3>
                        <p className="text-slate-500 max-w-sm text-sm font-medium">
                            Konular eklendiğinde burada görünecek. Şimdilik ders anlatımına göz atabilirsin.
                        </p>
                        <Link href={`/student/ders/${courseId}`} className="mt-4 inline-flex items-center gap-2 h-11 px-5 rounded-2xl bg-white border-2 border-slate-200 border-b-[4px] border-b-slate-300 hover:bg-slate-50 text-slate-700 font-extrabold text-sm touch-manipulation">
                            <BookOpen className="w-4 h-4 text-violet-500" />
                            Derse Git
                        </Link>
                    </div>
                ) : (
                    <>
                        {topicsWithQuestions.length === 0 && (
                            <div className="flex items-start gap-3 rounded-2xl border-2 border-amber-200 border-b-[4px] border-b-amber-300 bg-amber-50 px-4 py-3">
                                <Clock className="w-5 h-5 text-amber-600 shrink-0 mt-0.5" />
                                <p className="text-xs sm:text-sm font-bold text-amber-900 leading-snug">
                                    Bu dersteki konuların soruları henüz hazırlanıyor. Hazır olduğunda burada test çözebilirsin.
                                </p>
                            </div>
                        )}

                        {resumeTarget && (
                            <div className="relative overflow-hidden rounded-3xl border-2 border-sky-200 border-b-[5px] border-b-sky-300 bg-gradient-to-r from-sky-50 via-white to-indigo-50 p-4 sm:p-5 shadow-sm">
                                <div className="flex flex-col sm:flex-row sm:items-center gap-3 sm:gap-4">
                                    <div className="w-12 h-12 rounded-2xl bg-gradient-to-br from-sky-500 to-indigo-600 text-white flex items-center justify-center shadow-md shrink-0">
                                        <PlayCircle className="w-6 h-6" />
                                    </div>
                                    <div className="flex-1 min-w-0">
                                        <p className="text-[10px] sm:text-[11px] font-extrabold uppercase tracking-widest text-sky-600">Kaldığın Yerden Devam Et</p>
                                        <p className="text-sm sm:text-base font-headline font-black text-slate-900 line-clamp-2 break-words leading-snug">{resumeTarget.topic.title}</p>
                                        <p className="text-xs font-bold text-slate-500 mt-0.5">
                                            {resumeTarget.difficulty} seviye · Test {resumeTarget.testIndex + 1}
                                        </p>
                                    </div>
                                    <button
                                        onClick={() => setActiveTest(resumeTarget)}
                                        className="w-full sm:w-auto h-12 px-6 rounded-2xl bg-gradient-to-r from-sky-500 to-indigo-600 border-b-[4px] border-b-indigo-800/70 text-white font-black text-sm uppercase tracking-wider shadow-md hover:brightness-105 active:translate-y-[1px] transition-all flex items-center justify-center gap-2 shrink-0 touch-manipulation"
                                    >
                                        Devam Et <ArrowRight className="w-4 h-4" />
                                    </button>
                                </div>
                            </div>
                        )}

                        {allQuestionsCompleted && (
                            <div className="flex items-center gap-3 rounded-2xl border-2 border-emerald-200 border-b-[4px] border-b-emerald-300 bg-emerald-50 px-4 py-3">
                                <Trophy className="w-5 h-5 text-amber-500 shrink-0" />
                                <p className="text-xs sm:text-sm font-extrabold text-emerald-900">
                                    Bu dersteki tüm konuları tamamladın! İstediğin testi tekrar çözerek pratik yapabilirsin.
                                </p>
                            </div>
                        )}

                        <Accordion type="multiple" defaultValue={defaultOpenUnitId ? [defaultOpenUnitId] : []} className="w-full space-y-4">
                    {sortedUnits.map((unit) => {
                        const unitTopics = unit.topics || [];
                        const allUnitTopicsCompleted = unitTopics.length > 0 && unitTopics.every(t => isTopicCompleted(t.id));
                        const completedTopicsCount = unitTopics.filter(t => isTopicCompleted(t.id)).length;
                        const unitProgressPct = unitTopics.length > 0 ? Math.round((completedTopicsCount / unitTopics.length) * 100) : 0;

                        return (
                            <AccordionItem key={unit.id} value={unit.id} className="border-0 bg-transparent p-0 m-0">
                                <AccordionTrigger className="hover:no-underline p-0 m-0 w-full group focus:outline-none [&>svg]:hidden">
                                    <div className={cn(
                                        "relative rounded-3xl border-2 border-b-[5px] overflow-hidden mb-3 p-4 w-full text-left shadow-sm transition-all",
                                        allUnitTopicsCompleted
                                            ? "bg-gradient-to-r from-amber-50 to-orange-50 border-amber-300 border-b-amber-400"
                                            : "bg-white border-slate-200/90 border-b-slate-300/80 hover:border-sky-300"
                                    )}>
                                        <div className="flex items-center justify-between gap-3">
                                            <div className="flex items-center gap-3 min-w-0">
                                                <div className={cn(
                                                    "w-11 h-11 rounded-2xl flex items-center justify-center flex-shrink-0 text-white shadow-md",
                                                    allUnitTopicsCompleted
                                                        ? "bg-gradient-to-br from-amber-400 to-orange-500"
                                                        : "bg-gradient-to-br from-sky-500 to-indigo-600"
                                                )}>
                                                    {allUnitTopicsCompleted
                                                        ? <Trophy className="w-5 h-5" />
                                                        : <BookOpen className="w-5 h-5" />}
                                                </div>
                                                <div className="min-w-0 flex-1">
                                                    <h2 className="text-xs sm:text-sm font-headline font-black uppercase tracking-wide line-clamp-2 break-words leading-snug text-slate-900">{unit.title}</h2>
                                                    <p className="text-[11px] font-bold mt-0.5 text-slate-500">
                                                        {allUnitTopicsCompleted
                                                            ? '✓ Ünite tamamlandı!'
                                                            : `${completedTopicsCount}/${unitTopics.length} konu tamamlandı`}
                                                    </p>
                                                </div>
                                            </div>

                                            <div className="flex items-center gap-2 flex-shrink-0">
                                                <div className={cn(
                                                    "flex flex-col items-center justify-center rounded-2xl border-2 px-2.5 sm:px-3 py-1.5",
                                                    allUnitTopicsCompleted
                                                        ? "bg-amber-100 border-amber-300"
                                                        : "bg-sky-50 border-sky-200"
                                                )}>
                                                    <div className="flex items-center gap-1">
                                                        <Star className={cn("w-3.5 h-3.5 fill-current", allUnitTopicsCompleted ? "text-amber-500" : "text-sky-500")} />
                                                        <span className={cn("text-sm sm:text-base font-black tabular-nums", allUnitTopicsCompleted ? "text-amber-900" : "text-sky-900")}>
                                                            10.000
                                                        </span>
                                                    </div>
                                                    <span className={cn("text-[8px] sm:text-[9px] font-extrabold uppercase tracking-wider mt-0.5", allUnitTopicsCompleted ? "text-amber-700" : "text-sky-600")}>
                                                        {allUnitTopicsCompleted ? 'XP Kazanıldı' : 'XP Ödülü'}
                                                    </span>
                                                </div>
                                                <div className="w-8 h-8 rounded-xl bg-slate-50 border-2 border-slate-200/80 flex items-center justify-center text-slate-400 shrink-0">
                                                    <ChevronDown className="w-4 h-4 transition-transform duration-200 group-data-[state=open]:rotate-180" />
                                                </div>
                                            </div>
                                        </div>

                                        {!allUnitTopicsCompleted && unitTopics.length > 0 && (
                                            <div className="mt-3">
                                                <div className="h-2 bg-slate-100 rounded-full overflow-hidden border border-slate-200/80 p-[1px]">
                                                    <div
                                                        className="h-full bg-gradient-to-r from-sky-400 to-indigo-500 rounded-full transition-all duration-700"
                                                        style={{ width: `${unitProgressPct}%` }}
                                                    />
                                                </div>
                                            </div>
                                        )}
                                    </div>
                                </AccordionTrigger>
                                <AccordionContent className="pt-1 pb-5 px-0.5">
                                    <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-3 md:gap-4">
                                        {unit.topics.map((topic) => {
                                            const unlocked = isTopicUnlocked(topic.id);
                                            const completed = isTopicCompleted(topic.id);
                                            const counts = testCounts[topic.id];
                                            const totalQ = counts ? (counts.easy + counts.medium + counts.hard) : 0;

                                            const totalTests = counts
                                                ? Math.ceil(counts.easy / 10) + Math.ceil(counts.medium / 10) + Math.ceil(counts.hard / 10)
                                                : 0;
                                            const hasQuestions = totalQ > 0;
                                            const clickable = unlocked && hasQuestions;
                                            let passedTests = 0;
                                            const prog = topicProgress[topic.id];
                                            if (prog) {
                                                ['easy', 'medium', 'hard'].forEach(d => {
                                                    passedTests += Object.values(prog[d as 'easy' | 'medium' | 'hard'] || {}).filter(r => r.status === 'passed').length;
                                                });
                                            }
                                            const progressPct = totalTests > 0 ? Math.round((passedTests / totalTests) * 100) : 0;

                                            return (
                                                <button
                                                    key={topic.id}
                                                    onClick={() => clickable && setSelectedTopic(topic)}
                                                    disabled={!clickable}
                                                    className={cn(
                                                        "w-full text-left rounded-3xl border-2 border-b-[4px] p-4 transition-all duration-200 relative overflow-hidden shadow-sm touch-manipulation",
                                                        completed
                                                            ? "border-emerald-300 border-b-emerald-400 bg-emerald-50/70 hover:-translate-y-0.5 active:translate-y-[1px]"
                                                            : clickable
                                                            ? "border-slate-200/90 border-b-slate-300/80 bg-white hover:border-sky-300 hover:-translate-y-0.5 active:translate-y-[1px]"
                                                            : unlocked && !hasQuestions
                                                            ? "border-slate-200/70 bg-slate-50/80 opacity-85 cursor-not-allowed"
                                                            : "border-slate-200/60 bg-slate-100/80 opacity-65 cursor-not-allowed"
                                                    )}
                                                >
                                                    <div className="flex items-center gap-3.5">
                                                        <div className={cn(
                                                            "w-12 h-12 rounded-2xl flex items-center justify-center flex-shrink-0 border-2",
                                                            completed ? "bg-emerald-500 border-emerald-400 text-white shadow-sm" :
                                                            !hasQuestions ? "bg-slate-100 border-slate-200 text-slate-400" :
                                                            unlocked ? "bg-sky-50 border-sky-200 text-sky-600" :
                                                            "bg-slate-200/80 border-slate-300/60 text-slate-400"
                                                        )}>
                                                            {completed ? (
                                                                <CheckCircle2 className="w-6 h-6" />
                                                            ) : !hasQuestions ? (
                                                                <Clock className="w-5 h-5" />
                                                            ) : unlocked ? (
                                                                <BookOpen className="w-6 h-6" />
                                                            ) : (
                                                                <Lock className="w-5 h-5" />
                                                            )}
                                                        </div>

                                                        <div className="flex-1 min-w-0">
                                                            <p className={cn(
                                                                "text-sm sm:text-base font-extrabold line-clamp-2 break-words leading-snug mb-1",
                                                                completed ? "text-emerald-950" : clickable ? "text-slate-900" : "text-slate-500"
                                                            )}>
                                                                {topic.title}
                                                            </p>
                                                            <p className="text-xs text-slate-500 font-semibold tabular-nums">
                                                                {hasQuestions ? `${totalQ} soru · ${passedTests}/${totalTests} test` : 'Sorular hazırlanıyor'}
                                                            </p>
                                                            {!unlocked && (
                                                                <p className="mt-1 flex items-center gap-1 text-[11px] font-bold text-amber-700/90">
                                                                    <Lock className="w-3 h-3 shrink-0" /> Önceki konuyu tamamla
                                                                </p>
                                                            )}
                                                            {unlocked && !hasQuestions && (
                                                                <p className="mt-1 text-[11px] font-bold text-slate-400">
                                                                    Bu konu için sorular henüz eklenmedi
                                                                </p>
                                                            )}
                                                            {clickable && totalTests > 0 && (
                                                                <div className="mt-2 h-1.5 bg-slate-100 rounded-full overflow-hidden border border-slate-200/60">
                                                                    <div
                                                                        className={cn("h-full rounded-full transition-all duration-500",
                                                                            completed ? "bg-emerald-500" : "bg-gradient-to-r from-sky-400 to-indigo-500"
                                                                        )}
                                                                        style={{ width: `${progressPct}%` }}
                                                                    />
                                                                </div>
                                                            )}
                                                        </div>

                                                        <div className="flex-shrink-0">
                                                            {clickable ? (
                                                                <div className={cn(
                                                                    "w-9 h-9 rounded-xl flex items-center justify-center border",
                                                                    completed ? "bg-emerald-100 border-emerald-200 text-emerald-700" : "bg-sky-50 border-sky-200 text-sky-600"
                                                                )}>
                                                                    <ArrowRight className="w-4 h-4" />
                                                                </div>
                                                            ) : !hasQuestions ? (
                                                                <Clock className="w-4 h-4 text-slate-300" />
                                                            ) : (
                                                                <Lock className="w-4 h-4 text-slate-400" />
                                                            )}
                                                        </div>
                                                    </div>
                                                </button>
                                            );
                                        })}
                                    </div>
                                </AccordionContent>
                            </AccordionItem>
                        );
                    })}
                </Accordion>
                    </>
                )}
            </div>

            {/* TOPIC DETAIL DIALOG */}
            <Dialog open={!!selectedTopic} onOpenChange={(open) => !open && setSelectedTopic(null)}>
                <DialogContent hideClose className="bg-white border-2 border-slate-200 text-slate-900 max-w-lg max-h-[85dvh] w-[calc(100%-1.5rem)] sm:w-full overflow-hidden flex flex-col p-0 shadow-2xl rounded-3xl">
                    <DialogHeader className="relative px-4 sm:px-5 pt-4 sm:pt-5 pb-3.5 pr-14 border-b border-slate-100 bg-sky-50/50 shrink-0">
                        <DialogTitle className="text-base sm:text-lg font-headline font-black flex items-center gap-2.5 sm:gap-3 min-w-0 text-slate-900">
                            <div className="w-9 h-9 rounded-xl bg-gradient-to-br from-sky-500 to-indigo-600 text-white flex items-center justify-center flex-shrink-0 shadow-sm">
                                <BookOpen className="h-4 w-4" />
                            </div>
                            <span className="truncate min-w-0">{selectedTopic?.title}</span>
                        </DialogTitle>
                        <p className="text-slate-500 text-xs font-semibold mt-1 pl-11">Seviyeleri sırasıyla tamamla</p>
                        <DialogClose asChild>
                            <button
                                aria-label="Konu penceresini kapat"
                                className="absolute right-2.5 top-2.5 w-11 h-11 rounded-2xl flex items-center justify-center text-slate-500 hover:text-slate-900 hover:bg-slate-100 border-2 border-transparent hover:border-slate-200 transition-colors touch-manipulation"
                            >
                                <X className="w-5 h-5" />
                            </button>
                        </DialogClose>
                    </DialogHeader>

                    <div className="flex-1 overflow-y-auto w-full p-4 space-y-3 pb-6 bg-[#f8fbff]">
                        {selectedTopic && selectedTopicUnit && (
                            <Link
                                href={`/student/ders/${courseId}/${selectedTopicUnit.id}?topicId=${selectedTopic.id}`}
                                className="flex items-center justify-between gap-3 rounded-2xl border-2 border-violet-200 border-b-[4px] border-b-violet-300 bg-violet-50/70 px-4 py-3 hover:bg-violet-50 transition-colors touch-manipulation"
                            >
                                <span className="flex items-center gap-2.5 min-w-0">
                                    <span className="w-9 h-9 rounded-xl bg-white border-2 border-violet-200 text-violet-600 flex items-center justify-center shrink-0">
                                        <BookOpen className="w-4 h-4" />
                                    </span>
                                    <span className="min-w-0">
                                        <span className="block text-sm font-extrabold text-violet-950">Konuyu Çalış</span>
                                        <span className="block text-[11px] font-semibold text-violet-700/80">Önce anlatımı oku, sonra test çöz</span>
                                    </span>
                                </span>
                                <ArrowRight className="w-4 h-4 text-violet-500 shrink-0" />
                            </Link>
                        )}
                        {selectedTopic && (['Kolay', 'Orta', 'Zor'] as const).map(level => {
                            const levelKey = difficultyMap[level];
                            const counts = testCounts[selectedTopic.id]?.[levelKey] || 0;
                            const numTests = counts > 0 ? Math.ceil(counts / 10) : 0;

                            const isLevelUnlocked = () => {
                                if (level === 'Kolay') return true;
                                const prevDiff = level === 'Orta' ? 'easy' : 'medium';
                                const prevCounts = testCounts[selectedTopic.id]?.[prevDiff] || 0;
                                if (prevCounts <= 0) return true;
                                const totalPrev = Math.ceil(prevCounts / 10);
                                const passedPrev = Object.values(topicProgress[selectedTopic.id]?.[prevDiff] || {}).filter(r => r.status === 'passed').length;
                                return passedPrev >= totalPrev;
                            };
                            const levelLocked = !isLevelUnlocked();

                            const levelConfig = {
                                'Kolay': { icon: <ShieldCheck className="w-5 h-5" />, color: 'text-emerald-600', bg: 'bg-emerald-50 border-emerald-200', pillColor: 'bg-emerald-100 border-emerald-200 text-emerald-800' },
                                'Orta':  { icon: <Shield className="w-5 h-5" />, color: 'text-amber-600', bg: 'bg-amber-50 border-amber-200', pillColor: 'bg-amber-100 border-amber-200 text-amber-800' },
                                'Zor':   { icon: <ShieldAlert className="w-5 h-5" />, color: 'text-rose-600', bg: 'bg-rose-50 border-rose-200', pillColor: 'bg-rose-100 border-rose-200 text-rose-800' },
                            }[level];

                            const noQuestions = numTests === 0;
                            return (
                                <div key={level} className={cn(
                                    "rounded-2xl border-2 p-4 transition-all",
                                    (levelLocked || noQuestions) ? "bg-slate-100/80 border-slate-200/70 opacity-70" : "bg-white border-slate-200/90 shadow-sm"
                                )}>
                                    <div className="flex items-center gap-3 mb-3">
                                        <div className={cn("w-9 h-9 rounded-xl border-2 flex items-center justify-center", levelConfig.bg, levelConfig.color)}>
                                            {(levelLocked || noQuestions) ? <Lock className="w-4 h-4" /> : levelConfig.icon}
                                        </div>
                                        <div className="flex-1">
                                            <p className="font-extrabold text-sm text-slate-900">{level} Seviye</p>
                                            <p className="text-[11px] font-semibold text-slate-500">
                                                {noQuestions ? 'Bu seviyede henüz soru yok' : levelLocked ? 'Önceki seviyeyi tamamla' : `${numTests} test mevcut`}
                                            </p>
                                        </div>
                                        {!levelLocked && !noQuestions && (
                                            <div className={cn("px-2.5 py-0.5 rounded-full border text-[10px] font-extrabold", levelConfig.pillColor)}>
                                                {level}
                                            </div>
                                        )}
                                    </div>

                                    {!noQuestions && (
                                        <div className="grid grid-cols-4 sm:grid-cols-5 gap-2">
                                            {Array.from({ length: numTests }).map((_, i) => {
                                                const res = topicProgress[selectedTopic.id]?.[levelKey]?.[i];
                                                const tLocked = levelLocked || (i > 0 && topicProgress[selectedTopic.id]?.[levelKey]?.[i - 1]?.status !== 'passed');

                                                return (
                                                    <button
                                                        key={i}
                                                        disabled={tLocked}
                                                        onClick={() => { setActiveTest({ topic: selectedTopic, difficulty: level, testIndex: i }); setSelectedTopic(null); }}
                                                        aria-label={`${level} seviye ${i + 1}. test`}
                                                        className={cn(
                                                            "h-11 rounded-xl border-2 font-black text-sm transition-all active:translate-y-[1px] touch-manipulation",
                                                            res?.status === 'passed'
                                                                ? "bg-emerald-50 border-emerald-300 border-b-[3px] border-b-emerald-400 text-emerald-700"
                                                                : tLocked
                                                                ? "bg-slate-100 border-slate-200 text-slate-400 cursor-not-allowed"
                                                                : "bg-white border-sky-200 border-b-[3px] border-b-sky-300 text-sky-700 hover:bg-sky-50"
                                                        )}
                                                    >
                                                        {tLocked ? <Lock className="w-3.5 h-3.5 mx-auto text-slate-400" /> :
                                                         res?.status === 'passed' ? <CheckCheck className="w-4 h-4 mx-auto" /> :
                                                         i + 1}
                                                    </button>
                                                );
                                            })}
                                        </div>
                                    )}
                                </div>
                            );
                        })}
                    </div>
                </DialogContent>
            </Dialog>
        </div>
    );
}

export default function Page() {
    return (
        <Suspense fallback={
            <div className="flex h-[100dvh] items-center justify-center bg-[#f2f7ff]">
                <Loader2 className="animate-spin text-sky-500 w-8 h-8" />
            </div>
        }>
            <QuestionBankCoursePageComponent />
        </Suspense>
    );
}
