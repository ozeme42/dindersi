'use client';

import { useState, useEffect, useCallback, Suspense } from 'react';
import { useSearchParams, useRouter } from 'next/navigation';
import { getQuestionsFromBank } from '@/lib/quiz-actions';
import { submitSoruBankasiScore, updateTopicTestProgress } from '@/app/student/soru-bankasi/actions';
import type { Question, GetQuizInput } from '@/lib/types';
import {
    Loader2, ArrowRight, ArrowLeft, BrainCircuit, Repeat,
    Home, FastForward, CheckCircle2, XCircle, ChevronLeft, Zap, Target,
    Trophy, Flame
} from 'lucide-react';
import { cn } from '@/lib/utils';
import Link from 'next/link';
import { playSound } from '@/lib/audio-service';
import { useToast } from '@/hooks/use-toast';
import { addQuestionToReviewList } from '@/app/student/tekrar-et/actions';
import { useAuth } from '@/context/auth-context';

const OPTION_LETTERS = ['A', 'B', 'C', 'D', 'E'];

function QuizGame() {
    const { user, loading: authLoading } = useAuth();
    const router = useRouter();
    const searchParams = useSearchParams();
    const { toast } = useToast();

    const courseId = searchParams.get('courseId');
    const topicId = searchParams.get('topicId');
    const difficulty = searchParams.get('difficulty')?.split(',');
    const testIndex = parseInt(searchParams.get('testIndex') || '0');

    const [isLoading, setIsLoading] = useState(true);
    const [questions, setQuestions] = useState<Question[]>([]);
    const [error, setError] = useState<string | null>(null);

    const [currentQuestionIndex, setCurrentQuestionIndex] = useState(0);
    const [answers, setAnswers] = useState<(string | boolean | null)[]>([]);
    const [isFinished, setIsFinished] = useState(false);
    const [isSubmitting, setIsSubmitting] = useState(false);

    const [score, setScore] = useState(0);
    const [correctCount, setCorrectCount] = useState(0);
    const [correctQuestionIds, setCorrectQuestionIds] = useState<string[]>([]);
    const [streak, setStreak] = useState(0);
    const [maxStreak, setMaxStreak] = useState(0);

    const fetchQuestions = useCallback(async () => {
        if (authLoading) return;
        if (!topicId || !difficulty) {
            setError("Geçersiz test parametreleri.");
            setIsLoading(false);
            return;
        }
        setIsLoading(true);
        setError(null);
        setQuestions([]);
        const params: GetQuizInput = {
            courseId: courseId || undefined,
            unitId: searchParams.get('unitId') || undefined,
            topicId: topicId || undefined,
            questionCount: parseInt(searchParams.get('questionCount') || '10'),
            difficulty: difficulty,
            questionTypes: searchParams.get('questionTypes')?.split(','),
            excludeSolvedByUserId: user?.uid,
            isStatic: true,
        };
        const result = await getQuestionsFromBank(params as any);
        if (result.error) {
            setError(result.error);
        } else {
            setQuestions(result.questions as Question[]);
        }
        setIsLoading(false);
    }, [searchParams, difficulty, topicId, courseId, user, authLoading]);

    useEffect(() => {
        fetchQuestions();
    }, [fetchQuestions]);

    const handleAnswer = (answer: string | boolean) => {
        if (answers[currentQuestionIndex] !== undefined && answers[currentQuestionIndex] !== null) return;

        const newAnswers = [...answers];
        newAnswers[currentQuestionIndex] = answer;
        setAnswers(newAnswers);

        const question = questions[currentQuestionIndex];
        const isCorrect = answer === question.correctAnswer || (question.type === 'Doğru/Yanlış' && (answer ? "Doğru" : "Yanlış") === question.correctAnswer);

        if (isCorrect) {
            playSound('correct');
            setScore(s => s + 10);
            setCorrectCount(c => c + 1);
            const newStreak = streak + 1;
            setStreak(newStreak);
            setMaxStreak(m => Math.max(m, newStreak));
            if (question.id) {
                setCorrectQuestionIds(prev => [...prev, question.id]);
            }
        } else {
            playSound('incorrect');
            setStreak(0);
            if (user?.role === 'student' && question) {
                addQuestionToReviewList(user.uid, question as Question);
            }
        }
    };

    const handleNext = () => {
        if (currentQuestionIndex < questions.length - 1) {
            setCurrentQuestionIndex(currentQuestionIndex + 1);
        } else {
            setIsFinished(true);
        }
    };

    const getBackLink = () => {
        return courseId ? `/student/soru-bankasi/${courseId}` : '/student/soru-bankasi';
    };

    const saveProgressAndScore = async () => {
        if (!user) return false;
        try {
            const isPassed = (correctCount / questions.length) >= 0.5;
            if (courseId && topicId && difficulty) {
                const diffString = difficulty[0]?.toLowerCase() || '';
                let difficultyKey: 'easy' | 'medium' | 'hard' = 'easy';
                if (diffString === 'orta') difficultyKey = 'medium';
                if (diffString === 'zor') difficultyKey = 'hard';

                await updateTopicTestProgress(
                    user.uid, courseId, topicId, difficultyKey, testIndex,
                    { score: isPassed ? score : 0, status: isPassed ? 'passed' : 'failed', correct: correctCount, total: questions.length, date: new Date().toISOString() } as any,
                    correctQuestionIds
                );
            } else if (score > 0 && isPassed) {
                const contextName = `${searchParams.get('courseName') || 'Test'} - ${searchParams.get('topicName') || 'Genel'}`;
                await submitSoruBankasiScore(user.uid, score, contextName);
            }
            return true;
        } catch (err) {
            console.error("Kayıt sırasında hata:", err);
            return false;
        }
    };

    const handleSaveAndExit = async () => {
        if (!user || isSubmitting) return;
        setIsSubmitting(true);
        const success = await saveProgressAndScore();
        if (success) {
            const isPassed = (correctCount / questions.length) >= 0.5;
            toast({
                title: isPassed ? "Tebrikler!" : "Test Tamamlandı",
                description: isPassed ? `Sonuçlar kaydedildi. ${score} puan kazandın.` : "Testi geçmek için en az %50 başarı gereklidir. Puan kazanılamadı."
            });
        } else {
            toast({ title: "Hata", description: "İşlem sırasında bir hata oluştu.", variant: "destructive" });
        }
        setIsSubmitting(false);
        router.push(getBackLink());
    };

    const handleSaveAndContinue = async () => {
        if (!user || isSubmitting) return;
        setIsSubmitting(true);
        const success = await saveProgressAndScore();
        if (success) {
            toast({ title: "Kaydedildi!", description: `${score} puan eklendi. Sıradaki teste geçiliyor...` });
            const nextIndex = testIndex + 1;
            const currentParams = new URLSearchParams(searchParams.toString());
            currentParams.set('testIndex', nextIndex.toString());
            setIsFinished(false);
            setCurrentQuestionIndex(0);
            setScore(0);
            setCorrectCount(0);
            setCorrectQuestionIds([]);
            setAnswers([]);
            setStreak(0);
            setMaxStreak(0);
            router.push(`?${currentParams.toString()}`);
        } else {
            toast({ title: "Hata", description: "Veriler kaydedilemedi.", variant: "destructive" });
        }
        setIsSubmitting(false);
    };

    const handleRestart = () => {
        setIsFinished(false);
        setCurrentQuestionIndex(0);
        setScore(0);
        setCorrectCount(0);
        setCorrectQuestionIds([]);
        setAnswers([]);
        setStreak(0);
        setMaxStreak(0);
        fetchQuestions();
    };

    if (isLoading) {
        return (
            <div className="flex h-[100dvh] w-full flex-col items-center justify-center gap-4 bg-[#f2f7ff]">
                <div className="w-16 h-16 rounded-2xl bg-gradient-to-br from-sky-500 to-indigo-600 flex items-center justify-center shadow-lg">
                    <BrainCircuit className="w-8 h-8 text-white animate-pulse" />
                </div>
                <p className="text-slate-500 font-bold text-xs uppercase tracking-widest animate-pulse">Test Yükleniyor...</p>
            </div>
        );
    }

    if (error) {
        return (
            <div className="min-h-[100dvh] flex items-center justify-center p-4 bg-[#f2f7ff]">
                <div className="w-full max-w-sm bg-white border-2 border-rose-200 border-b-[5px] border-b-rose-300 rounded-3xl p-8 text-center shadow-lg">
                    <XCircle className="w-16 h-16 text-rose-500 mx-auto mb-4" />
                    <h2 className="text-xl font-headline font-black text-slate-900 mb-2">Bir Hata Oluştu</h2>
                    <p className="text-slate-600 mb-6 text-sm font-medium">{error}</p>
                    <Link href={getBackLink()} className="flex items-center justify-center gap-2 w-full py-3.5 bg-rose-500 hover:bg-rose-600 border-b-[4px] border-b-rose-700 text-white font-extrabold rounded-2xl transition-all active:translate-y-[1px]">
                        <ArrowLeft className="w-4 h-4" /> Geri Dön
                    </Link>
                </div>
            </div>
        );
    }

    if (questions.length === 0) {
        return (
            <div className="min-h-[100dvh] flex items-center justify-center p-4 bg-[#f2f7ff]">
                <div className="w-full max-w-sm bg-white border-2 border-slate-200 border-b-[5px] border-b-slate-300 rounded-3xl p-8 text-center shadow-lg">
                    <Target className="w-16 h-16 text-sky-500 mx-auto mb-4" />
                    <h2 className="text-xl font-headline font-black text-slate-900 mb-2">Soru Bulunamadı</h2>
                    <p className="text-slate-500 mb-6 text-sm font-medium">Tüm soruları çözdün veya yeterli soru yok.</p>
                    <Link href={getBackLink()} className="flex items-center justify-center gap-2 w-full py-3.5 bg-sky-500 hover:bg-sky-600 border-b-[4px] border-b-sky-700 text-white font-extrabold rounded-2xl transition-all active:translate-y-[1px]">
                        <ArrowLeft className="w-4 h-4" /> Listeye Dön
                    </Link>
                </div>
            </div>
        );
    }

    if (isFinished) {
        const percentage = Math.round((correctCount / questions.length) * 100);
        const isPassed = percentage >= 50;
        const grade = percentage >= 85 ? { label: 'Mükemmel!', emoji: '🏆', color: 'from-amber-500 to-orange-500' }
            : percentage >= 70 ? { label: 'Harika!', emoji: '⭐', color: 'from-emerald-500 to-teal-500' }
            : percentage >= 50 ? { label: 'İyi İş!', emoji: '👍', color: 'from-sky-500 to-indigo-500' }
            : { label: 'Tekrar Dene', emoji: '💪', color: 'from-rose-500 to-pink-500' };

        return (
            <div className="min-h-[100dvh] flex flex-col items-center justify-center p-4 bg-gradient-to-b from-[#eff6ff] via-[#f7faff] to-[#eef2ff] relative overflow-hidden">
                <div className="relative w-full max-w-sm flex flex-col gap-3 sm:gap-4 animate-in fade-in slide-in-from-bottom-4 duration-500">
                    <div className="w-full rounded-3xl p-6 text-center bg-white border-2 border-slate-200 border-b-[5px] border-b-slate-300 relative overflow-hidden shadow-lg">
                        <div className={cn("absolute top-0 left-0 right-0 h-1.5 bg-gradient-to-r", grade.color)} style={{ width: `${percentage}%` }} />
                        <div className="text-4xl sm:text-5xl mb-2.5">{grade.emoji}</div>
                        <h2 className={cn("text-2xl sm:text-3xl font-headline font-black text-transparent bg-clip-text bg-gradient-to-r mb-1", grade.color)}>{grade.label}</h2>
                        <p className="text-slate-500 text-xs font-extrabold uppercase tracking-widest mb-4">Test Tamamlandı</p>
                        <div className="flex items-end justify-center gap-1 mb-1">
                            <span className={cn("text-5xl sm:text-6xl font-black text-transparent bg-clip-text bg-gradient-to-r tabular-nums", grade.color)}>{percentage}</span>
                            <span className="text-2xl font-black text-slate-400 mb-1.5">%</span>
                        </div>
                        <p className="text-slate-500 text-sm font-semibold">{correctCount} doğru / {questions.length - correctCount} yanlış</p>
                    </div>

                    <div className="grid grid-cols-3 gap-2.5">
                        <div className="bg-amber-50 border-2 border-amber-200 rounded-2xl p-3 text-center">
                            <Zap className="w-4 h-4 text-amber-500 fill-amber-400 mx-auto mb-1" />
                            <p className="text-lg font-black text-amber-900 tabular-nums">+{score}</p>
                            <p className="text-[10px] font-extrabold text-amber-700 uppercase tracking-wider">Puan</p>
                        </div>
                        <div className="bg-orange-50 border-2 border-orange-200 rounded-2xl p-3 text-center">
                            <Flame className="w-4 h-4 text-orange-500 fill-orange-500 mx-auto mb-1" />
                            <p className="text-lg font-black text-orange-900 tabular-nums">{maxStreak}</p>
                            <p className="text-[10px] font-extrabold text-orange-700 uppercase tracking-wider">Seri</p>
                        </div>
                        <div className={cn("rounded-2xl p-3 text-center border-2", isPassed ? "bg-emerald-50 border-emerald-200" : "bg-rose-50 border-rose-200")}>
                            <Trophy className={cn("w-4 h-4 mx-auto mb-1", isPassed ? "text-emerald-500" : "text-rose-500")} />
                            <p className={cn("text-lg font-black", isPassed ? "text-emerald-900" : "text-rose-900")}>{isPassed ? '✓' : '✗'}</p>
                            <p className={cn("text-[10px] font-extrabold uppercase tracking-wider", isPassed ? "text-emerald-700" : "text-rose-700")}>{isPassed ? 'Geçti' : 'Kaldı'}</p>
                        </div>
                    </div>

                    <div className="flex flex-col gap-2.5">
                        <button
                            onClick={handleSaveAndContinue}
                            disabled={isSubmitting}
                            className="w-full flex items-center justify-center gap-2 py-4 bg-gradient-to-r from-sky-500 to-indigo-600 border-b-[4px] border-b-indigo-800/70 text-white font-black rounded-2xl shadow-md hover:brightness-105 active:translate-y-[1px] transition-all disabled:opacity-50 text-sm uppercase tracking-wider"
                        >
                            {isSubmitting ? <Loader2 className="w-5 h-5 animate-spin" /> : <FastForward className="w-5 h-5" />}
                            {isSubmitting ? 'Kaydediliyor...' : 'Kaydet & Sonraki Test'}
                        </button>
                        <div className="grid grid-cols-2 gap-2.5">
                            <button
                                onClick={handleRestart}
                                className="flex items-center justify-center gap-2 py-3.5 bg-white border-2 border-slate-200 border-b-[4px] border-b-slate-300 hover:bg-slate-50 text-slate-700 font-extrabold rounded-2xl transition-all active:translate-y-[1px] text-sm"
                            >
                                <Repeat className="w-4 h-4" /> Tekrar
                            </button>
                            <button
                                onClick={handleSaveAndExit}
                                disabled={isSubmitting}
                                className="flex items-center justify-center gap-2 py-3.5 bg-white border-2 border-rose-200 border-b-[4px] border-b-rose-300 hover:bg-rose-50 text-rose-700 font-extrabold rounded-2xl transition-all active:translate-y-[1px] disabled:opacity-50 text-sm"
                            >
                                {isSubmitting ? <Loader2 className="w-4 h-4 animate-spin" /> : <Home className="w-4 h-4" />}
                                Çık
                            </button>
                        </div>
                    </div>
                </div>
            </div>
        );
    }

    const currentQuestion = questions[currentQuestionIndex];
    const currentAnswer = answers[currentQuestionIndex];
    const isAnswered = currentAnswer !== undefined && currentAnswer !== null;
    const progress = ((currentQuestionIndex + 1) / questions.length) * 100;

    return (
        <div className="min-h-[100dvh] flex flex-col bg-gradient-to-b from-[#eff6ff] via-[#f7faff] to-[#eef2ff] text-slate-900 relative overflow-x-hidden">
            {/* TOP BAR */}
            <div className="relative z-10 flex-shrink-0 bg-white/90 backdrop-blur-xl border-b border-slate-200/80 px-4 pt-[max(0.85rem,env(safe-area-inset-top))] pb-3">
                <div className="max-w-3xl mx-auto">
                    <div className="flex items-center justify-between mb-2.5 gap-2">
                        <Link href={getBackLink()} className="flex items-center gap-1.5 text-slate-600 hover:text-slate-900 transition-colors group min-h-[38px] px-2.5 -ml-2 rounded-xl hover:bg-slate-100">
                            <ChevronLeft className="w-5 h-5 group-hover:-translate-x-0.5 transition-transform" />
                            <span className="text-sm font-extrabold">Geri</span>
                        </Link>

                        <div className="flex items-center gap-2">
                            {streak >= 3 && (
                                <div className="flex items-center gap-1 bg-orange-50 border-2 border-orange-200 rounded-xl px-3 py-1">
                                    <Flame className="w-3.5 h-3.5 text-orange-500 fill-orange-500" />
                                    <span className="text-xs font-black text-orange-700 tabular-nums">{streak}</span>
                                </div>
                            )}
                            <div className="flex items-center gap-1 bg-amber-50 border-2 border-amber-200 rounded-xl px-3 py-1">
                                <Zap className="w-3.5 h-3.5 text-amber-500 fill-amber-400" />
                                <span className="text-sm font-black text-amber-800 tabular-nums">{score}</span>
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
                        <span className="text-xs font-black text-slate-500 tabular-nums flex-shrink-0">
                            {currentQuestionIndex + 1}/{questions.length}
                        </span>
                    </div>
                </div>
            </div>

            {/* QUESTION CARD */}
            <div className="relative z-10 flex-1 overflow-y-auto px-4 pb-[max(1.5rem,env(safe-area-inset-bottom))] pt-4">
                <div className="max-w-3xl mx-auto flex flex-col gap-4 min-h-full">
                    <div className="flex items-center gap-2">
                        <div className="px-2.5 py-1 rounded-xl bg-sky-100 border border-sky-200 flex items-center justify-center flex-shrink-0">
                            <span className="text-[11px] font-black text-sky-700">Soru {currentQuestionIndex + 1}</span>
                        </div>
                        <div className="h-px flex-1 bg-slate-200" />
                    </div>

                    <div className="bg-white border-2 border-slate-200/90 border-b-[4px] border-b-slate-300/80 rounded-3xl p-4 sm:p-6 shadow-sm">
                        <p className="text-base md:text-xl font-bold text-slate-900 leading-relaxed break-words">
                            {currentQuestion.text}
                        </p>
                    </div>

                    <div className="flex flex-col gap-2.5">
                        {currentQuestion.type === 'Çoktan Seçmeli' && (currentQuestion.options || []).map((option, i) => {
                            const isSelected = currentAnswer === option;
                            const isCorrect = currentQuestion.correctAnswer === option;

                            let style = 'border-slate-200 border-b-[4px] border-b-slate-300 bg-white text-slate-800 hover:border-sky-300 hover:bg-sky-50/50 active:translate-y-[1px]';
                            let letterStyle = 'bg-slate-100 border-slate-200 text-slate-600';
                            let icon = null;

                            if (isAnswered) {
                                if (isCorrect) {
                                    style = 'border-emerald-400 border-b-[4px] border-b-emerald-600 bg-emerald-50 text-emerald-950';
                                    letterStyle = 'bg-emerald-500 border-emerald-600 text-white';
                                    icon = <CheckCircle2 className="w-5 h-5 text-emerald-600 flex-shrink-0" />;
                                } else if (isSelected) {
                                    style = 'border-rose-400 border-b-[4px] border-b-rose-600 bg-rose-50 text-rose-950';
                                    letterStyle = 'bg-rose-500 border-rose-600 text-white';
                                    icon = <XCircle className="w-5 h-5 text-rose-600 flex-shrink-0" />;
                                } else {
                                    style = 'border-slate-200 bg-slate-50/80 text-slate-400';
                                    letterStyle = 'bg-slate-100 border-slate-200 text-slate-400';
                                }
                            }

                            return (
                                <button
                                    key={option}
                                    onClick={() => handleAnswer(option)}
                                    disabled={isAnswered}
                                    className={cn(
                                        'w-full flex items-center gap-3.5 px-4 py-3.5 rounded-2xl border-2 text-left transition-all duration-200 font-bold',
                                        isAnswered ? 'cursor-default' : 'cursor-pointer',
                                        style
                                    )}
                                >
                                    <span className={cn('flex-shrink-0 w-8 h-8 rounded-xl border-2 flex items-center justify-center text-xs font-black transition-all', letterStyle)}>
                                        {OPTION_LETTERS[i]}
                                    </span>
                                    <span className="flex-1 min-w-0 break-words text-sm md:text-base leading-snug">{option}</span>
                                    {icon}
                                </button>
                            );
                        })}

                        {currentQuestion.type === 'Doğru/Yanlış' && (
                            <div className="grid grid-cols-2 gap-3">
                                {["Doğru", "Yanlış"].map((option) => {
                                    const answerValue = option === 'Doğru';
                                    const isSelected = currentAnswer === answerValue;
                                    const isCorrect = (currentQuestion.isTrue ?? (currentQuestion.correctAnswer === 'Doğru')) === answerValue;

                                    let style = 'border-slate-200 border-b-[4px] border-b-slate-300 bg-white text-slate-800 hover:border-sky-300 hover:bg-sky-50/50 active:translate-y-[1px]';
                                    let icon = null;

                                    if (isAnswered) {
                                        if (isCorrect) {
                                            style = 'border-emerald-400 border-b-[4px] border-b-emerald-600 bg-emerald-50 text-emerald-950';
                                            icon = <CheckCircle2 className="w-5 h-5 text-emerald-600" />;
                                        } else if (isSelected) {
                                            style = 'border-rose-400 border-b-[4px] border-b-rose-600 bg-rose-50 text-rose-950';
                                            icon = <XCircle className="w-5 h-5 text-rose-600" />;
                                        } else {
                                            style = 'border-slate-200 bg-slate-50/80 text-slate-400';
                                        }
                                    }

                                    return (
                                        <button
                                            key={option}
                                            onClick={() => handleAnswer(answerValue)}
                                            disabled={isAnswered}
                                            className={cn(
                                                'flex flex-col items-center justify-center gap-2 py-6 rounded-2xl border-2 transition-all duration-200 font-black',
                                                isAnswered ? 'cursor-default' : 'cursor-pointer',
                                                style
                                            )}
                                        >
                                            {icon}
                                            <span className="text-lg">{option}</span>
                                        </button>
                                    );
                                })}
                            </div>
                        )}
                    </div>

                    <div className="mt-auto pt-2">
                        <button
                            onClick={handleNext}
                            disabled={!isAnswered}
                            className={cn(
                                'w-full flex items-center justify-center gap-2 py-4 rounded-2xl font-black text-sm uppercase tracking-wider transition-all duration-200',
                                isAnswered
                                    ? 'bg-gradient-to-r from-sky-500 to-indigo-600 border-b-[4px] border-b-indigo-800/70 text-white shadow-md hover:brightness-105 active:translate-y-[1px]'
                                    : 'bg-slate-200/80 text-slate-400 cursor-not-allowed'
                            )}
                        >
                            {currentQuestionIndex === questions.length - 1 ? (
                                <>Testi Bitir <Trophy className="w-4 h-4" /></>
                            ) : (
                                <>Sonraki Soru <ArrowRight className="w-4 h-4" /></>
                            )}
                        </button>
                    </div>
                </div>
            </div>
        </div>
    );
}

export default function SoruCozOyunPage() {
    return (
        <Suspense fallback={
            <div className="flex h-[100dvh] items-center justify-center bg-[#f2f7ff]">
                <Loader2 className="h-10 w-10 animate-spin text-sky-500" />
            </div>
        }>
            <QuizGame />
        </Suspense>
    );
}
