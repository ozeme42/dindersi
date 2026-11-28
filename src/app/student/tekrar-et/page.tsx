'use client';

import { useState, useEffect, useCallback, Suspense } from 'react';
import { getReviewQuestions, removeQuestionFromReviewList } from './actions';
import type { Question } from '@/lib/types';
import { Card, CardContent, CardFooter, CardHeader, CardTitle } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { Loader2, Repeat, Check, Home, PartyPopper } from 'lucide-react';
import { cn } from '@/lib/utils';
import { Alert, AlertDescription, AlertTitle } from '@/components/ui/alert';
import Link from 'next/link';
import { playSound } from '@/lib/audio-service';
import { useToast } from '@/hooks/use-toast';
import { FullscreenToggle } from '@/components/fullscreen-toggle';
import { useAuth } from '@/context/auth-context';

function ReviewQuiz() {
    const { user } = useAuth();
    const [isLoading, setIsLoading] = useState(true);
    const [questions, setQuestions] = useState<Question[]>([]);
    const [error, setError] = useState<string | null>(null);
    const { toast } = useToast();

    const [currentQuestionIndex, setCurrentQuestionIndex] = useState(0);
    const [answers, setAnswers] = useState<(string | null)[]>([]);
    const [isFinished, setIsFinished] = useState(false);

    const [correctCount, setCorrectCount] = useState(0);

    const [isFullscreen, setIsFullscreen] = useState(false);

    useEffect(() => {
        const handleFullscreenChange = () => {
          setIsFullscreen(!!document.fullscreenElement);
        };
        document.addEventListener('fullscreenchange', handleFullscreenChange);
        return () => document.removeEventListener('fullscreenchange', handleFullscreenChange);
    }, []);

    const fetchQuest = useCallback(async () => {
        if (!user) return;
        setIsLoading(true);
        setError(null);
        setQuestions([]);
        const result = await getReviewQuestions(user.uid);
        if (result.error) {
            setError(result.error);
        } else {
            setQuestions(result.questions || []);
        }
        setIsLoading(false);
    }, [user]);

    useEffect(() => {
        fetchQuest();
    }, [fetchQuest]);

    const handleAnswer = (answer: string) => {
        if (answers[currentQuestionIndex] !== undefined && answers[currentQuestionIndex] !== null) return;
        if (!user) return;

        const newAnswers = [...answers];
        newAnswers[currentQuestionIndex] = answer;
        setAnswers(newAnswers);

        const question = questions[currentQuestionIndex];
        const isCorrect = answer === question.correctAnswer;

        if (isCorrect) {
            playSound('correct');
            setCorrectCount(c => c + 1);
            removeQuestionFromReviewList(user.uid, question.id).catch(err => {
                console.error("Failed to remove question from review list", err);
                toast({ title: "Hata", description: "Soru tekrar listesinden kaldırılamadı.", variant: "destructive" });
            });
        } else {
            playSound('incorrect');
        }

        setTimeout(() => {
            if (currentQuestionIndex < questions.length - 1) {
                setCurrentQuestionIndex(currentQuestionIndex + 1);
            } else {
                setIsFinished(true);
            }
        }, 1000);
    };

    const handleRestart = () => {
        setIsFinished(false);
        setCurrentQuestionIndex(0);
        setCorrectCount(0);
        setAnswers([]);
        fetchQuest();
    };

    if (isLoading) {
        return <div className="flex min-h-[100dvh] items-center justify-center p-4 bg-[#f2f7ff] text-slate-700 font-bold"><Loader2 className="h-8 w-8 animate-spin text-emerald-500 mr-2" /> Tekrar Testi Yükleniyor...</div>;
    }

    if (error) {
        return (
            <div className={cn("w-full h-full min-h-[100dvh] flex items-center justify-center bg-gradient-to-b from-[#eff6ff] via-[#f7faff] to-[#eef2ff]", !isFullscreen && "p-4 pb-28 md:pb-8")}>
                <Alert variant="destructive" className="max-w-lg bg-white border-2 border-rose-200 rounded-3xl">
                    <AlertTitle>Hata!</AlertTitle>
                    <AlertDescription>{error}</AlertDescription>
                </Alert>
            </div>
        );
    }

    if (questions.length === 0) {
        return (
             <div className={cn("w-full h-full min-h-[100dvh] flex items-center justify-center bg-gradient-to-b from-[#eff6ff] via-[#f7faff] to-[#eef2ff]", !isFullscreen && "p-4 pb-28 md:pb-8")}>
                <Card className={cn("w-full text-center bg-white border-2 border-slate-200 border-b-[5px] border-b-slate-300 rounded-3xl shadow-sm", isFullscreen ? "min-h-[100dvh] rounded-none border-none flex flex-col justify-center" : "max-w-md")}>
                    <CardHeader>
                        <div className="mx-auto bg-emerald-100 border-2 border-emerald-200 rounded-2xl p-3 w-fit"><Check className="h-10 w-10 text-emerald-600"/></div>
                        <CardTitle className={cn("font-headline font-black text-slate-900 text-2xl md:text-3xl mt-4", isFullscreen && "text-3xl sm:text-5xl")}>Harika!</CardTitle>
                    </CardHeader>
                    <CardContent>
                        <p className={cn("text-slate-600 font-medium text-base sm:text-lg", isFullscreen && "text-xl sm:text-2xl")}>Tekrar edilecek hiç sorun kalmadı.</p>
                    </CardContent>
                    <CardFooter>
                         <Button asChild size="lg" className="w-full h-12 rounded-2xl bg-gradient-to-r from-emerald-500 to-teal-600 border-b-[4px] border-b-teal-800 text-white font-black">
                            <Link href="/student"><Home className="mr-2 h-4 w-4"/> Panele Dön</Link>
                        </Button>
                    </CardFooter>
                </Card>
            </div>
        )
    }

    if (isFinished) {
        return (
             <div className={cn(
                "w-full h-full min-h-[100dvh] flex items-center justify-center bg-gradient-to-b from-[#eff6ff] via-[#f7faff] to-[#eef2ff]",
                !isFullscreen && "p-4 pb-28 md:pb-8"
             )}>
                <Card className={cn(
                    "w-full text-center bg-white border-2 border-slate-200 border-b-[5px] border-b-slate-300 rounded-3xl shadow-sm",
                    isFullscreen ? "min-h-[100dvh] rounded-none border-none flex flex-col justify-center" : "max-w-md"
                )}>
                    <CardHeader>
                        <div className="mx-auto bg-amber-100 border-2 border-amber-200 rounded-2xl p-3 w-fit"><PartyPopper className={cn("h-10 w-10 text-amber-500", isFullscreen && "h-12 w-12 sm:h-16 sm:w-16")}/></div>
                        <CardTitle className={cn("font-headline font-black text-slate-900 text-2xl md:text-3xl mt-4", isFullscreen && "text-3xl sm:text-5xl")}>Tekrar Tamamlandı!</CardTitle>
                    </CardHeader>
                    <CardContent className="space-y-3">
                        <p className={cn("text-slate-500 font-bold text-base sm:text-lg", isFullscreen && "text-2xl sm:text-3xl")}>Sonucun</p>
                        <p className={cn("text-4xl md:text-5xl font-black text-emerald-600 tabular-nums", isFullscreen && "text-5xl sm:text-7xl")}>{correctCount} / {questions.length}</p>
                    </CardContent>
                    <CardFooter className="flex-col sm:flex-row gap-2.5">
                        <Button onClick={handleRestart} className="w-full h-11 rounded-2xl bg-gradient-to-r from-emerald-500 to-teal-600 border-b-[4px] border-b-teal-800 text-white font-black">
                           <Repeat className="mr-2 h-4 w-4" /> Tekrar Başla
                        </Button>
                        <Button asChild variant="outline" className="w-full h-11 rounded-2xl bg-white border-2 border-slate-200 border-b-[3px] border-b-slate-300 text-slate-700 font-extrabold">
                             <Link href="/student"><Home className="mr-2 h-4 w-4"/> Panele Dön</Link>
                        </Button>
                    </CardFooter>
                </Card>
            </div>
        )
    }

    const currentQuestion = questions[currentQuestionIndex];
    const currentAnswer = answers[currentQuestionIndex];
    const progress = ((currentQuestionIndex + 1) / questions.length) * 100;

    return (
        <div className={cn(
            "w-full h-full min-h-[100dvh] flex items-center justify-center bg-gradient-to-b from-[#eff6ff] via-[#f7faff] to-[#eef2ff]",
            !isFullscreen && "p-3.5 sm:p-6 md:p-8 pb-28 md:pb-8"
        )}>
            <Card className={cn(
                "w-full bg-white border-2 border-slate-200 border-b-[5px] border-b-slate-300 rounded-3xl shadow-sm",
                isFullscreen ? "min-h-[100dvh] rounded-none border-none flex flex-col" : "max-w-2xl"
            )}>
                <CardHeader className="p-4 sm:p-6 border-b border-slate-100">
                     <div className="flex justify-between items-center gap-2 min-w-0">
                        <CardTitle className="flex items-center gap-2.5 font-headline font-black text-slate-900 text-xl sm:text-2xl min-w-0 truncate">
                            <span className="w-9 h-9 rounded-xl bg-emerald-100 border border-emerald-200 text-emerald-600 flex items-center justify-center shrink-0">
                                <Repeat className="h-5 w-5" />
                            </span>
                            <span className="truncate">Tekrar Testi</span>
                        </CardTitle>
                        <div className="shrink-0"><FullscreenToggle className="bg-white border-slate-200 text-slate-600" /></div>
                    </div>
                    <div className="flex items-center gap-3 sm:gap-4 pt-3">
                        <span className="text-xs font-extrabold text-slate-500 shrink-0 tabular-nums">Soru {currentQuestionIndex + 1} / {questions.length}</span>
                        <div className="flex-1 h-2.5 bg-slate-100 rounded-full overflow-hidden border border-slate-200 p-[1px]">
                            <div className="h-full bg-gradient-to-r from-emerald-400 to-teal-500 rounded-full transition-all duration-300" style={{ width: `${progress}%` }} />
                        </div>
                    </div>
                </CardHeader>
                <CardContent className="p-4 sm:p-6 flex-grow flex flex-col justify-center">
                    <div className="text-center bg-sky-50/70 border-2 border-sky-200/80 p-4 sm:p-6 rounded-2xl">
                        <p className="text-base sm:text-xl font-bold text-slate-900 break-words">{currentQuestion.text}</p>
                    </div>
                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 mt-5 sm:mt-6">
                    {currentQuestion.type === 'Çoktan Seçmeli' && currentQuestion.options?.map(option => {
                        const isSelected = currentAnswer === option;
                        const isCorrect = currentQuestion.correctAnswer === option;
                        return (
                            <Button key={option} variant="outline" className={cn("h-auto min-h-[52px] py-3 sm:py-4 whitespace-normal break-words justify-start text-left text-sm sm:text-base rounded-2xl border-2 border-b-[4px] font-bold transition-all", currentAnswer && isCorrect ? "bg-emerald-50 border-emerald-400 border-b-emerald-600 text-emerald-900" : currentAnswer && isSelected && !isCorrect ? "bg-rose-50 border-rose-400 border-b-rose-600 text-rose-900" : "bg-white border-slate-200 border-b-slate-300 text-slate-800 hover:bg-sky-50/60 hover:border-sky-300")} onClick={() => handleAnswer(option)} disabled={!!currentAnswer}>
                                {option}
                            </Button>
                        );
                    })}
                    {currentQuestion.type === 'Doğru/Yanlış' && ["Doğru", "Yanlış"].map(option => {
                        const isSelected = currentAnswer === option;
                        const isCorrect = currentQuestion.correctAnswer === option;
                        return (
                            <Button key={option} variant="outline" className={cn("h-auto min-h-[56px] py-3.5 sm:py-4 text-base sm:text-lg rounded-2xl border-2 border-b-[4px] font-extrabold transition-all", currentAnswer && isCorrect ? "bg-emerald-50 border-emerald-400 border-b-emerald-600 text-emerald-900" : currentAnswer && isSelected && !isCorrect ? "bg-rose-50 border-rose-400 border-b-rose-600 text-rose-900" : "bg-white border-slate-200 border-b-slate-300 text-slate-800 hover:bg-sky-50/60 hover:border-sky-300")} onClick={() => handleAnswer(option)} disabled={!!currentAnswer}>
                                {option}
                            </Button>
                        );
                    })}
                    </div>
                </CardContent>
            </Card>
        </div>
    );
}

export default function TekrarEtPage() {
    return (
        <Suspense fallback={<div className="flex h-[100dvh] items-center justify-center bg-[#f2f7ff]"><Loader2 className="h-10 w-10 animate-spin text-emerald-500" /></div>}>
            <ReviewQuiz />
        </Suspense>
    )
}
