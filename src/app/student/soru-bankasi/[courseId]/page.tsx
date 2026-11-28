'use client';

import { Suspense, useState, useEffect, useMemo, useCallback } from 'react';
import { useParams } from 'next/navigation';
import Link from 'next/link';

import {
  getCourseForSoruBankasi,
  getQuestionBankProgress,
  getQuestionCounts,
  updateTopicTestProgress,
  getCourseLeaderboard,
  getQuestionsForTest
} from '@/app/student/soru-bankasi/actions';
import { addQuestionToReviewList } from '@/app/student/tekrar-et/actions';

import type { Course, Topic, Question, QuestionBankProgress, TestResult } from '@/lib/types';
import { useAuth } from '@/context/auth-context';
import { cn } from '@/lib/utils';
import { playSound } from '@/lib/audio-service';

import { Button } from '@/components/ui/button';
import { Dialog, DialogContent, DialogHeader, DialogTitle } from '@/components/ui/dialog';
import { Accordion, AccordionContent, AccordionItem, AccordionTrigger } from "@/components/ui/accordion";
import {
    Loader2, CheckCircle2, Lock, Trophy,
    ShieldCheck, Shield, ShieldAlert, CheckCheck,
    BookOpen, ChevronLeft, Star, Bug, X, Zap,
    ArrowRight, Sparkles, Flame, XCircle
} from 'lucide-react';

const difficultyMap = { 'Kolay': 'easy', 'Orta': 'medium', 'Zor': 'hard' } as const;
const OPTION_LETTERS = ['A', 'B', 'C', 'D', 'E'];

// =================================================================
// 1. TEST ÇÖZME EKRANI (OVERLAY) — Açık Oyun Uygulaması Tasarımı
// =================================================================
function QuestionTestOverlay({ topic, difficulty, testIndex, onComplete, onBack, isAlreadyPassed }: any) {
    const [questions, setQuestions] = useState<Question[]>([]);
    const [isLoading, setIsLoading] = useState(true);
    const [error, setError] = useState<string | null>(null);
    const { user } = useAuth();

    const [currentIndex, setCurrentIndex] = useState(0);
    const [answers, setAnswers] = useState<(string | boolean | null)[]>([]);
    const [isFinished, setIsFinished] = useState(false);
    const [isSaving, setIsSaving] = useState(false);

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
            if (user?.uid) addQuestionToReviewList(user.uid, q);
        }
    };

    const handleFinish = async (action: 'next' | 'close') => {
        if (isSaving) return;
        setIsSaving(true);
        const hasPassed = (correctCount / questions.length) >= PASS_THRESHOLD;
        await onComplete(difficulty, testIndex, score, hasPassed, correctCount, questions.length, action);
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
        const successRate = Math.round((correctCount / questions.length) * 100);
        const grade = successRate >= 90
            ? { label: 'Mükemmel!', emoji: '🏆', color: 'from-amber-500 to-orange-500', bar: 'from-amber-400 to-orange-500' }
            : successRate >= 70
            ? { label: 'Geçtin!', emoji: '⭐', color: 'from-emerald-500 to-teal-500', bar: 'from-emerald-400 to-teal-500' }
            : { label: 'Tekrar Dene', emoji: '💪', color: 'from-rose-500 to-pink-500', bar: 'from-rose-400 to-pink-500' };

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
                        <div className={cn("rounded-2xl p-3 text-center border-2", hasPassed ? "bg-emerald-50 border-emerald-200" : "bg-rose-50 border-rose-200")}>
                            <Trophy className={cn("w-4 h-4 mx-auto mb-1", hasPassed ? "text-emerald-500" : "text-rose-500")} />
                            <p className={cn("text-lg font-black", hasPassed ? "text-emerald-900" : "text-rose-900")}>{hasPassed ? '✓' : '✗'}</p>
                            <p className={cn("text-[10px] font-extrabold uppercase tracking-wider", hasPassed ? "text-emerald-700" : "text-rose-700")}>{hasPassed ? 'Geçti' : 'Kaldı'}</p>
                        </div>
                    </div>

                    <div className="flex flex-col gap-2.5 mt-1">
                        {hasPassed && (
                            <button
                                onClick={() => handleFinish('next')}
                                disabled={isSaving}
                                className="w-full flex items-center justify-center gap-2 py-4 bg-gradient-to-r from-sky-500 to-indigo-600 border-b-[4px] border-b-indigo-800/70 text-white font-black rounded-2xl shadow-md hover:brightness-105 active:translate-y-[1px] transition-all disabled:opacity-50 text-sm uppercase tracking-wider"
                            >
                                {isSaving ? <Loader2 className="w-4 h-4 animate-spin" /> : <ArrowRight className="w-4 h-4" />}
                                {isSaving ? 'Kaydediliyor...' : 'Sonraki Test'}
                            </button>
                        )}
                        <button
                            onClick={() => handleFinish('close')}
                            disabled={isSaving}
                            className="w-full flex items-center justify-center gap-2 py-3.5 bg-white border-2 border-slate-200 border-b-[4px] border-b-slate-300 hover:bg-slate-50 text-slate-700 font-extrabold rounded-2xl transition-all active:translate-y-[1px] disabled:opacity-50 text-sm"
                        >
                            {isSaving ? <Loader2 className="w-4 h-4 animate-spin" /> : <X className="w-4 h-4" />}
                            {hasPassed ? 'Listeye Dön' : 'Sonucu Kaydet & Çık'}
                        </button>
                    </div>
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
                        <button onClick={onBack} className="flex items-center gap-1.5 text-slate-600 hover:text-slate-900 transition-colors group min-h-[38px] px-2.5 -ml-2 rounded-xl hover:bg-slate-100">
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
            <div className="relative z-10 flex-1 overflow-y-auto px-4 pb-[max(1.5rem,env(safe-area-inset-bottom))] pt-4">
                <div className="max-w-3xl mx-auto flex flex-col gap-4 min-h-full">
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

                    <div className="mt-auto pt-2">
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
            </div>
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
    const [topicProgress, setTopicProgress] = useState<QuestionBankProgress>({});
    const [testCounts, setTestCounts] = useState<{ [topicId: string]: { easy: number; medium: number; hard: number; } }>({});
    const [classRank, setClassRank] = useState<{rank: number; total: number} | null>(null);

    const [selectedTopic, setSelectedTopic] = useState<Topic | null>(null);
    const [activeTest, setActiveTest] = useState<{ topic: Topic, difficulty: 'Kolay' | 'Orta' | 'Zor', testIndex: number } | null>(null);

    useEffect(() => {
        if (!user?.uid || !courseId) return;
        const fetchInitialData = async () => {
            setIsLoading(true);
            try {
                const [courseResult, progressResult, rankResult] = await Promise.all([
                    getCourseForSoruBankasi(courseId),
                    getQuestionBankProgress(courseId, user.uid),
                    user.class ? getCourseLeaderboard(courseId, user.class, user.uid) : Promise.resolve(null)
                ]);
                if (courseResult.course) setCourse(courseResult.course);
                setTopicProgress(progressResult);
                if (rankResult) setClassRank({ rank: rankResult.rank, total: rankResult.total });

                const allTopics = courseResult.course?.units?.flatMap(u => u.topics || []) || [];
                const counts = await Promise.all(allTopics.map(t => getQuestionCounts(t.id)));

                const newCounts: any = {};
                allTopics.forEach((t, i) => {
                    newCounts[t.id] = (counts[i] && (counts[i].easy > 0 || counts[i].medium > 0 || counts[i].hard > 0))
                        ? counts[i]
                        : { easy: 50, medium: 50, hard: 50 };
                });
                setTestCounts(newCounts);
            } catch (e: any) { console.error(e); } finally { setIsLoading(false); }
        };
        fetchInitialData();
    }, [user, courseId]);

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

    const isLevelCompleted = useCallback((topicId: string, key: 'easy' | 'medium' | 'hard') => {
        const progress = topicProgress[topicId];
        const counts = testCounts[topicId];
        if (!counts) return false;
        const total = Math.ceil((counts[key] || 0) / 10);
        if (total === 0) return true;
        return Object.values(progress?.[key] || {}).filter(res => res.status === 'passed').length >= total;
    }, [topicProgress, testCounts]);

    const isTopicCompleted = useCallback((topicId: string) => {
        return isLevelCompleted(topicId, 'easy') && isLevelCompleted(topicId, 'medium') && isLevelCompleted(topicId, 'hard');
    }, [isLevelCompleted]);

    const isTopicUnlocked = useCallback((topicId: string): boolean => {
        const idx = allSortedTopics.findIndex(t => t.id === topicId);
        if (idx <= 0) return true;
        const prevTopic = allSortedTopics[idx - 1];
        return isTopicCompleted(prevTopic.id) || isLevelCompleted(prevTopic.id, 'easy');
    }, [isTopicCompleted, isLevelCompleted, allSortedTopics]);

    const handleTestComplete = async (
        difficulty: 'Kolay' | 'Orta' | 'Zor', testIndex: number, score: number,
        passed: boolean, correctCount: number, totalQuestions: number, action: 'next' | 'close' = 'close'
    ) => {
        if (!user || !activeTest) return;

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
            isTopicCompletedNow = !wasAlreadyPassed && (passedCountSoFar + 1) >= totalTestsNeeded;

            if (isTopicCompletedNow) {
                playSound('win');
            }
        }

        const finalStatus = (passed || wasAlreadyPassed) ? 'passed' : 'failed';
        const result: TestResult = {
            status: finalStatus,
            correct: correctCount,
            total: totalQuestions,
            score: testScore
        };

        setTopicProgress(prev => ({
            ...prev,
            [activeTest.topic.id]: {
                ...(prev[activeTest.topic.id] || {}),
                [difficultyMap[difficulty]]: {
                    ...(prev[activeTest.topic.id]?.[difficultyMap[difficulty]] || {}),
                    [testIndex]: result
                }
            }
        }));

        await updateTopicTestProgress(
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

        if (action === 'next' && passed) {
            const diffKey = difficultyMap[difficulty];
            const counts = testCounts[activeTest.topic.id];
            const totalInCurDiff = Math.max(1, Math.ceil((counts?.[diffKey] || 0) / 10));
            if (testIndex + 1 < totalInCurDiff) {
                setActiveTest({ topic: activeTest.topic, difficulty, testIndex: testIndex + 1 });
            } else if (difficulty === 'Kolay') {
                setActiveTest({ topic: activeTest.topic, difficulty: 'Orta', testIndex: 0 });
            } else if (difficulty === 'Orta') {
                setActiveTest({ topic: activeTest.topic, difficulty: 'Zor', testIndex: 0 });
            } else {
                setActiveTest(null);
            }
        } else {
            setActiveTest(null);
        }
    };

    if (isLoading) return (
        <div className="flex h-[100dvh] items-center justify-center bg-[#f2f7ff]">
            <div className="w-14 h-14 rounded-2xl bg-gradient-to-br from-sky-500 to-indigo-500 flex items-center justify-center shadow-lg">
                <Loader2 className="w-6 h-6 text-white animate-spin" />
            </div>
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
                    <Link href="/student/soru-bankasi" className="w-9 h-9 rounded-xl bg-white border-2 border-slate-200 border-b-[3px] border-b-slate-300 text-slate-600 hover:text-slate-900 hover:bg-slate-50 flex items-center justify-center transition-colors shrink-0">
                        <ChevronLeft className="w-5 h-5" />
                    </Link>
                    <div className="flex-1 min-w-0">
                        <h1 className="text-sm sm:text-lg font-headline font-black text-slate-900 truncate">
                            {course?.title || 'Yükleniyor...'}
                        </h1>
                        {classRank && (
                            <div className="flex items-center gap-1 mt-0.5">
                                <Trophy className="w-3 h-3 text-amber-500 shrink-0" />
                                <span className="text-[11px] font-bold text-amber-600 truncate">Sınıf Sıralaması: #{classRank.rank}</span>
                            </div>
                        )}
                    </div>
                    <div className="flex items-center gap-1.5 bg-amber-50 border-2 border-amber-200 rounded-xl px-2.5 sm:px-3 py-1.5 shrink-0">
                        <Star className="w-3.5 h-3.5 text-amber-500 fill-amber-400 shrink-0" />
                        <span className="text-[11px] sm:text-xs font-black text-amber-800 whitespace-nowrap"><span className="hidden sm:inline">Ünite başı </span>10.000 XP</span>
                    </div>
                </div>
            </div>

            {/* CONTENT */}
            <div className="px-3.5 sm:px-6 lg:px-8 pb-32 pt-5 max-w-6xl mx-auto space-y-5">
                <Accordion type="multiple" className="w-full space-y-4">
                    {sortedUnits.map((unit) => {
                        const unitTopics = unit.topics || [];
                        const allUnitTopicsCompleted = unitTopics.length > 0 && unitTopics.every(t => isTopicCompleted(t.id));
                        const completedTopicsCount = unitTopics.filter(t => isTopicCompleted(t.id)).length;
                        const unitProgressPct = unitTopics.length > 0 ? Math.round((completedTopicsCount / unitTopics.length) * 100) : 0;

                        return (
                            <AccordionItem key={unit.id} value={unit.id} className="border-0 bg-transparent p-0 m-0">
                                <AccordionTrigger className="hover:no-underline p-0 m-0 w-full block focus:outline-none">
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

                                            <div className={cn(
                                                "flex flex-col items-center justify-center rounded-2xl border-2 px-2.5 sm:px-3 py-1.5 flex-shrink-0",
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
                                            const totalQ = counts ? (counts.easy + counts.medium + counts.hard) : 150;

                                            const totalTests = counts
                                                ? Math.ceil(counts.easy / 10) + Math.ceil(counts.medium / 10) + Math.ceil(counts.hard / 10)
                                                : 15;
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
                                                    onClick={() => unlocked && setSelectedTopic(topic)}
                                                    disabled={!unlocked}
                                                    className={cn(
                                                        "w-full text-left rounded-3xl border-2 border-b-[4px] p-4 transition-all duration-200 relative overflow-hidden shadow-sm",
                                                        completed
                                                            ? "border-emerald-300 border-b-emerald-400 bg-emerald-50/70 hover:-translate-y-0.5 active:translate-y-[1px]"
                                                            : unlocked
                                                            ? "border-slate-200/90 border-b-slate-300/80 bg-white hover:border-sky-300 hover:-translate-y-0.5 active:translate-y-[1px]"
                                                            : "border-slate-200/60 bg-slate-100/80 opacity-65 cursor-not-allowed"
                                                    )}
                                                >
                                                    <div className="flex items-center gap-3.5">
                                                        <div className={cn(
                                                            "w-12 h-12 rounded-2xl flex items-center justify-center flex-shrink-0 border-2",
                                                            completed ? "bg-emerald-500 border-emerald-400 text-white shadow-sm" :
                                                            unlocked ? "bg-sky-50 border-sky-200 text-sky-600" :
                                                            "bg-slate-200/80 border-slate-300/60 text-slate-400"
                                                        )}>
                                                            {completed ? (
                                                                <CheckCircle2 className="w-6 h-6" />
                                                            ) : unlocked ? (
                                                                <BookOpen className="w-6 h-6" />
                                                            ) : (
                                                                <Lock className="w-5 h-5" />
                                                            )}
                                                        </div>

                                                        <div className="flex-1 min-w-0">
                                                            <p className={cn(
                                                                "text-sm sm:text-base font-extrabold line-clamp-2 break-words leading-snug mb-1",
                                                                completed ? "text-emerald-950" : unlocked ? "text-slate-900" : "text-slate-500"
                                                            )}>
                                                                {topic.title}
                                                            </p>
                                                            <p className="text-xs text-slate-500 font-semibold tabular-nums">
                                                                {totalQ} soru · {passedTests}/{totalTests} test
                                                            </p>
                                                            {unlocked && totalTests > 0 && (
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
                                                            {unlocked ? (
                                                                <div className={cn(
                                                                    "w-9 h-9 rounded-xl flex items-center justify-center border",
                                                                    completed ? "bg-emerald-100 border-emerald-200 text-emerald-700" : "bg-sky-50 border-sky-200 text-sky-600"
                                                                )}>
                                                                    <ArrowRight className="w-4 h-4" />
                                                                </div>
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
            </div>

            {/* TOPIC DETAIL DIALOG */}
            <Dialog open={!!selectedTopic} onOpenChange={(open) => !open && setSelectedTopic(null)}>
                <DialogContent className="bg-white border-2 border-slate-200 text-slate-900 max-w-lg max-h-[85dvh] w-[calc(100%-1.5rem)] sm:w-full overflow-hidden flex flex-col p-0 shadow-2xl rounded-3xl">
                    <DialogHeader className="px-4 sm:px-5 pt-4 sm:pt-5 pb-3.5 pr-10 sm:pr-12 border-b border-slate-100 bg-sky-50/50 shrink-0">
                        <DialogTitle className="text-base sm:text-lg font-headline font-black flex items-center gap-2.5 sm:gap-3 min-w-0 text-slate-900">
                            <div className="w-9 h-9 rounded-xl bg-gradient-to-br from-sky-500 to-indigo-600 text-white flex items-center justify-center flex-shrink-0 shadow-sm">
                                <BookOpen className="h-4 w-4" />
                            </div>
                            <span className="truncate min-w-0">{selectedTopic?.title}</span>
                        </DialogTitle>
                        <p className="text-slate-500 text-xs font-semibold mt-1 pl-11">Seviyeleri sırasıyla tamamla</p>
                    </DialogHeader>

                    <div className="flex-1 overflow-y-auto w-full p-4 space-y-3 pb-6 bg-[#f8fbff]">
                        {selectedTopic && (['Kolay', 'Orta', 'Zor'] as const).map(level => {
                            const levelKey = difficultyMap[level];
                            const counts = testCounts[selectedTopic.id]?.[levelKey] || 0;
                            const safeCounts = counts > 0 ? counts : 10;
                            const numTests = Math.max(1, Math.ceil(safeCounts / 10));

                            const isLevelUnlocked = () => {
                                if (level === 'Kolay') return true;
                                const prevDiff = level === 'Orta' ? 'easy' : 'medium';
                                const prevCounts = testCounts[selectedTopic.id]?.[prevDiff] || 0;
                                const safePrevCounts = prevCounts > 0 ? prevCounts : 10;
                                const totalPrev = Math.max(1, Math.ceil(safePrevCounts / 10));
                                const passedPrev = Object.values(topicProgress[selectedTopic.id]?.[prevDiff] || {}).filter(r => r.status === 'passed').length;
                                return passedPrev >= totalPrev;
                            };
                            const levelLocked = !isLevelUnlocked();

                            const levelConfig = {
                                'Kolay': { icon: <ShieldCheck className="w-5 h-5" />, color: 'text-emerald-600', bg: 'bg-emerald-50 border-emerald-200', pillColor: 'bg-emerald-100 border-emerald-200 text-emerald-800' },
                                'Orta':  { icon: <Shield className="w-5 h-5" />, color: 'text-amber-600', bg: 'bg-amber-50 border-amber-200', pillColor: 'bg-amber-100 border-amber-200 text-amber-800' },
                                'Zor':   { icon: <ShieldAlert className="w-5 h-5" />, color: 'text-rose-600', bg: 'bg-rose-50 border-rose-200', pillColor: 'bg-rose-100 border-rose-200 text-rose-800' },
                            }[level];

                            return (
                                <div key={level} className={cn(
                                    "rounded-2xl border-2 p-4 transition-all",
                                    levelLocked ? "bg-slate-100/80 border-slate-200/70 opacity-65" : "bg-white border-slate-200/90 shadow-sm"
                                )}>
                                    <div className="flex items-center gap-3 mb-3">
                                        <div className={cn("w-9 h-9 rounded-xl border-2 flex items-center justify-center", levelConfig.bg, levelConfig.color)}>
                                            {levelLocked ? <Lock className="w-4 h-4" /> : levelConfig.icon}
                                        </div>
                                        <div className="flex-1">
                                            <p className="font-extrabold text-sm text-slate-900">{level} Seviye</p>
                                            <p className="text-[11px] font-semibold text-slate-500">{levelLocked ? 'Önceki seviyeyi tamamla' : `${numTests} test mevcut`}</p>
                                        </div>
                                        {!levelLocked && (
                                            <div className={cn("px-2.5 py-0.5 rounded-full border text-[10px] font-extrabold", levelConfig.pillColor)}>
                                                {level}
                                            </div>
                                        )}
                                    </div>

                                    <div className="grid grid-cols-4 sm:grid-cols-5 gap-2">
                                        {Array.from({ length: numTests }).map((_, i) => {
                                            const res = topicProgress[selectedTopic.id]?.[levelKey]?.[i];
                                            const tLocked = levelLocked || (i > 0 && topicProgress[selectedTopic.id]?.[levelKey]?.[i - 1]?.status !== 'passed');

                                            return (
                                                <button
                                                    key={i}
                                                    disabled={tLocked}
                                                    onClick={() => { setActiveTest({ topic: selectedTopic, difficulty: level, testIndex: i }); setSelectedTopic(null); }}
                                                    className={cn(
                                                        "h-11 rounded-xl border-2 font-black text-sm transition-all active:translate-y-[1px]",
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
