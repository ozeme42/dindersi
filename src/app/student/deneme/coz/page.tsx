'use client';

import { useState, useEffect, useCallback, Suspense, useRef } from 'react';
import { useSearchParams, useRouter } from 'next/navigation';
import { getDenemeQuestionsAction, submitDenemeScoreAction } from '../actions';
import type { Question } from '@/lib/types';
import { Button } from '@/components/ui/button';
import { Loader2, ArrowRight, ArrowLeft, CheckCircle2, Timer } from 'lucide-react';
import { cn } from '@/lib/utils';
import { useToast } from '@/hooks/use-toast';
import { useAuth } from '@/context/auth-context';
import { FullscreenToggle } from '@/components/fullscreen-toggle';
import { doc, getDoc } from 'firebase/firestore';
import { db } from '@/lib/firebase';

function DenemeGame() {
    const { user } = useAuth();
    const router = useRouter();
    const searchParams = useSearchParams();
    const [isLoading, setIsLoading] = useState(true);
    const [questions, setQuestions] = useState<Question[]>([]);
    const [error, setError] = useState<string | null>(null);
    const { toast } = useToast();

    const [currentQuestionIndex, setCurrentQuestionIndex] = useState(0);
    const [answers, setAnswers] = useState<(string | boolean | null)[]>([]);
    const [isFinished, setIsFinished] = useState(false);
    const [isSubmitting, setIsSubmitting] = useState(false);

    const assignmentId = searchParams.get('assignmentId');
    const durationParam = parseInt(searchParams.get('duration') || '0');
    const duration = durationParam > 0 ? durationParam * 60 : 0;

    const [timeLeft, setTimeLeft] = useState(duration);
    const timerRef = useRef<NodeJS.Timeout>();

    const mainContentRef = useRef<HTMLDivElement>(null);

    const fetchQuest = useCallback(async () => {
        setIsLoading(true);
        const questionIdsParam = searchParams.get('questionIds');
        const questionIds = questionIdsParam ? questionIdsParam.split(',') : [];

        if (!assignmentId || questionIds.length === 0) {
             setError("Soru bilgisi bulunamadı.");
             setIsLoading(false);
             return;
        }

        try {
            const assignmentRef = doc(db, 'assignments', assignmentId);
            const assignmentSnap = await getDoc(assignmentRef);
            if (!assignmentSnap.exists()) {
                 setError("Atama bulunamadı.");
                 setIsLoading(false);
                 return;
            }
            const result = await getDenemeQuestionsAction({ questionIds });
            if (result.error) {
                setError(result.error);
            } else {
                setQuestions(result.questions);
                setAnswers(new Array(result.questions.length).fill(null));
            }
        } catch (e) {
            setError("Veri alınırken bir hata oluştu.");
        } finally {
            setIsLoading(false);
        }
    }, [assignmentId, searchParams]);

    useEffect(() => { fetchQuest(); }, [fetchQuest]);

    useEffect(() => {
        if (!isLoading && questions.length > 0 && !isFinished && duration > 0) {
            timerRef.current = setInterval(() => {
                setTimeLeft(prev => {
                    if (prev <= 1) {
                        clearInterval(timerRef.current!);
                        setIsFinished(true);
                        return 0;
                    }
                    return prev - 1;
                });
            }, 1000);
        }
        return () => clearInterval(timerRef.current);
    }, [isLoading, questions, isFinished, duration]);

    const handleAnswer = (answer: string | boolean) => {
        const newAnswers = [...answers];
        newAnswers[currentQuestionIndex] = answer;
        setAnswers(newAnswers);
    };

    const handleNext = () => {
        if (currentQuestionIndex < questions.length - 1) {
            setCurrentQuestionIndex(currentQuestionIndex + 1);
            window.scrollTo({ top: 0, behavior: 'smooth' });
        } else {
            setIsFinished(true);
        }
    };

    const handlePrev = () => {
        if (currentQuestionIndex > 0) {
            setCurrentQuestionIndex(currentQuestionIndex - 1);
            window.scrollTo({ top: 0, behavior: 'smooth' });
        }
    };

    const handleSaveAndExit = async () => {
        if (isSubmitting || !user || !assignmentId) return;
        setIsSubmitting(true);

        let correctCount = 0;
        answers.forEach((answer, index) => {
            const q = questions[index];
            if (q.type === 'Doğru/Yanlış' ? answer === (q.isTrue ?? (q.correctAnswer === 'Doğru')) : answer === q.correctAnswer) {
                correctCount++;
            }
        });

        try {
            const result = await submitDenemeScoreAction(user.uid, correctCount * 100, `Deneme ID: ${assignmentId}`, answers, correctCount, questions.length);
            if (result.success) {
                toast({ title: "Sınav Başarıyla Kaydedildi!" });
                router.push('/student/deneme');
            }
        } catch (err) {
            toast({ title: "Hata oluştu", variant: "destructive" });
            setIsSubmitting(false);
        }
    };

    useEffect(() => { if (isFinished) handleSaveAndExit(); }, [isFinished]);

    const formatTime = (s: number) => `${Math.floor(s / 60)}:${String(s % 60).padStart(2, '0')}`;

    if (isLoading) return (
        <div className="h-[100dvh] bg-[#f2f7ff] flex items-center justify-center">
            <Loader2 className="h-10 w-10 animate-spin text-violet-500" />
        </div>
    );

    if (error) return (
        <div className="h-[100dvh] bg-[#f2f7ff] flex flex-col items-center justify-center p-6 text-center gap-4">
            <p className="text-rose-600 font-bold">{error}</p>
            <Button onClick={() => router.push('/student/deneme')} variant="outline" className="bg-white border-2 border-slate-200 rounded-2xl">Denemelere Dön</Button>
        </div>
    );

    const currentQuestion = questions[currentQuestionIndex];
    const isLastQuestion = currentQuestionIndex === questions.length - 1;
    const progress = questions.length > 0 ? ((currentQuestionIndex + 1) / questions.length) * 100 : 0;

    return (
        <div ref={mainContentRef} className="flex flex-col min-h-[100dvh] bg-gradient-to-b from-[#eff6ff] via-[#f7faff] to-[#eef2ff] text-slate-900 overflow-x-hidden">
            {/* ÜST HUD */}
            <header className="sticky top-0 z-50 w-full bg-white/90 backdrop-blur-xl border-b border-slate-200/80 px-3.5 sm:px-6 py-3 shrink-0">
                <div className="max-w-4xl mx-auto space-y-2.5">
                    <div className="flex justify-between items-center gap-2">
                        <div className="min-w-0 flex-1">
                            <p className="text-[10px] text-slate-400 font-extrabold uppercase tracking-wider">Soru {currentQuestionIndex + 1} / {questions.length}</p>
                            <h2 className="text-xs sm:text-sm font-black text-violet-700 truncate uppercase">
                                {searchParams.get('assignmentTitle') || 'Deneme'}
                            </h2>
                        </div>
                        <div className="flex items-center gap-2 shrink-0">
                            {duration > 0 && (
                                <div className={cn("px-2.5 py-1.5 rounded-xl border-2 font-mono text-xs font-black", timeLeft < 60 ? "bg-rose-50 border-rose-300 text-rose-600 animate-pulse" : "bg-sky-50 border-sky-200 text-sky-700")}>
                                    <Timer className="inline h-3.5 w-3.5 mr-1" /> {formatTime(timeLeft)}
                                </div>
                            )}
                            <FullscreenToggle elementRef={mainContentRef} className="h-9 w-9 bg-white border-slate-200 text-slate-600 hover:bg-slate-50" />
                        </div>
                    </div>
                    <div className="h-2 w-full bg-slate-100 rounded-full overflow-hidden border border-slate-200/80 p-[1px]">
                        <div className="h-full bg-gradient-to-r from-violet-500 to-sky-500 rounded-full transition-all duration-300" style={{ width: `${progress}%` }} />
                    </div>
                </div>
            </header>

            {/* ANA İÇERİK */}
            <main className="flex-grow mx-auto max-w-2xl w-full p-4 pt-5 sm:pt-6 flex flex-col justify-start">
                <div className="bg-white border-2 border-slate-200/90 border-b-[4px] border-b-slate-300/80 p-4 sm:p-6 rounded-3xl mb-5 shadow-sm">
                    <p className="text-base md:text-xl font-bold leading-relaxed text-slate-900 break-words">{currentQuestion?.text}</p>
                </div>

                <div className="grid gap-2.5 mb-8">
                    {currentQuestion?.type === 'Doğru/Yanlış' ? (
                        ["Doğru", "Yanlış"].map((opt) => (
                            <Button key={opt} variant="outline" onClick={() => handleAnswer(opt === 'Doğru')} className={cn("h-14 sm:h-16 text-base sm:text-lg rounded-2xl border-2 border-b-[4px] transition-all font-extrabold", answers[currentQuestionIndex] === (opt === 'Doğru') ? "bg-violet-600 border-violet-700 border-b-violet-900 text-white hover:bg-violet-600 hover:text-white" : "bg-white border-slate-200 border-b-slate-300 text-slate-800 hover:bg-violet-50/60 hover:border-violet-300")}>
                                {opt}
                            </Button>
                        ))
                    ) : (
                        currentQuestion?.options?.map((opt, i) => (
                            <Button key={i} variant="outline" onClick={() => handleAnswer(opt)} className={cn("h-auto py-3.5 sm:py-4 px-4 text-left justify-start rounded-2xl border-2 border-b-[4px] transition-all whitespace-normal leading-snug min-w-0 font-bold", answers[currentQuestionIndex] === opt ? "bg-violet-600 border-violet-700 border-b-violet-900 text-white hover:bg-violet-600 hover:text-white" : "bg-white border-slate-200 border-b-slate-300 text-slate-800 hover:bg-violet-50/60 hover:border-violet-300")}>
                                <span className={cn("w-8 h-8 rounded-xl border-2 flex items-center justify-center shrink-0 mr-3 text-xs font-black", answers[currentQuestionIndex] === opt ? "bg-white text-violet-700 border-white" : "bg-slate-100 border-slate-200 text-slate-600")}>{['A', 'B', 'C', 'D', 'E'][i]}</span>
                                <span className="text-sm md:text-base break-words min-w-0 flex-1">{opt}</span>
                            </Button>
                        ))
                    )}
                </div>
            </main>

            {/* ALT NAVİGASYON */}
            <footer className="sticky bottom-0 z-50 w-full bg-white/95 backdrop-blur-xl border-t border-slate-200 p-3 sm:p-4 pb-[max(1rem,env(safe-area-inset-bottom))] shadow-[0_-8px_24px_rgba(15,23,42,0.06)]">
                <div className="mx-auto flex items-center justify-between gap-3 max-w-2xl">
                    <Button
                        variant="outline"
                        onClick={handlePrev}
                        disabled={currentQuestionIndex === 0}
                        className="bg-white border-2 border-slate-200 border-b-[3px] border-b-slate-300 text-slate-700 hover:bg-slate-50 h-12 px-3 sm:px-4 rounded-2xl shrink-0 font-extrabold"
                    >
                        <ArrowLeft className="h-5 w-5 mr-1" />
                        <span className="text-sm">Geri</span>
                    </Button>

                    <Button
                        onClick={handleNext}
                        disabled={answers[currentQuestionIndex] === null || isSubmitting}
                        className={cn(
                            "flex-1 h-12 sm:h-14 font-black text-sm sm:text-base rounded-2xl border-b-[4px] transition-all active:translate-y-[1px] text-white",
                            isLastQuestion
                                ? "bg-emerald-500 hover:bg-emerald-600 border-emerald-700"
                                : "bg-gradient-to-r from-violet-500 to-purple-600 hover:brightness-105 border-purple-800"
                        )}
                    >
                        {isLastQuestion ? (
                            <span className="flex items-center justify-center gap-2">SINAVI BİTİR <CheckCircle2 className="h-5 w-5" /></span>
                        ) : (
                            <span className="flex items-center justify-center gap-2">SONRAKİ SORU <ArrowRight className="h-5 w-5" /></span>
                        )}
                    </Button>
                </div>
            </footer>
        </div>
    );
}

export default function DenemeOyunPage() {
    return (
        <Suspense fallback={<div className="h-[100dvh] bg-[#f2f7ff] flex items-center justify-center"><Loader2 className="h-10 w-10 animate-spin text-violet-500" /></div>}>
            <DenemeGame />
        </Suspense>
    )
}
