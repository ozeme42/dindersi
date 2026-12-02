
"use client";

import { useState, useEffect, Suspense, useMemo, useRef, useCallback } from "react";
import { useSearchParams } from "next/navigation";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle, CardFooter } from "@/components/ui/card";
import { ArrowLeft, Crown, AlertTriangle, Repeat, Home, Check, Clock, Send } from "lucide-react";
import Link from "next/link";
import { getQuestionsFromBank, type GetQuizOutput } from "@/lib/quiz-actions";
import { Alert, AlertTitle, AlertDescription as AlertDesc } from "@/components/ui/alert";
import { cn } from "@/lib/utils";
import { Badge } from "@/components/ui/badge";
import { Input } from "@/components/ui/input";
import { playSound } from "@/lib/audio-service";
import {
  AlertDialog,
  AlertDialogContent,
  AlertDialogHeader,
  AlertDialogTitle,
} from "@/components/ui/alert-dialog"

type GameQuestion = GetQuizOutput['questions'][0];

type GameCompetitor = {
    name: string;
    score: number;
};

function CompetitionLoadingSkeleton() {
    return (
      <div className="container mx-auto p-4 sm:p-6 md:p-8">
        <div className="flex justify-between items-center mb-6">
            <div className="h-8 w-64 bg-muted rounded-md animate-pulse" />
            <div className="h-10 w-32 bg-muted rounded-md animate-pulse" />
        </div>
        <Card className="p-6">
             <div className="flex justify-between items-center mb-4">
                <div className="h-6 w-32 bg-muted rounded-md animate-pulse" />
                <div className="h-10 w-24 bg-muted rounded-md animate-pulse" />
            </div>
             <div className="h-4 w-full bg-muted rounded-full animate-pulse mb-8" />
             <div className="grid grid-cols-4 sm:grid-cols-5 md:grid-cols-6 lg:grid-cols-8 xl:grid-cols-10 gap-4">
                {Array.from({ length: 20 }).map((_, i) => (
                    <div key={i} className="aspect-square bg-muted rounded-md animate-pulse" />
                ))}
             </div>
        </Card>
      </div>
    );
}

function CompetitionComponent() {
    const searchParams = useSearchParams();

    const [questions, setQuestions] = useState<GameQuestion[]>([]);
    const [isLoading, setIsLoading] = useState(true);
    const [error, setError] = useState<string | null>(null);

    const [competitors, setCompetitors] = useState<GameCompetitor[]>([]);
    const [activeCompetitorIndex, setActiveCompetitorIndex] = useState(0);

    const [answeredQuestions, setAnsweredQuestions] = useState<number[]>([]);
    const [openedQuestion, setOpenedQuestion] = useState<{ number: number, question: GameQuestion } | null>(null);

    const [gameState, setGameState] = useState<'playing' | 'finished'>('playing');

    const questionTimer = parseInt(searchParams.get('questionTimer') || '0');
    const pointsConfig = useMemo(() => {
        const pointsParam = searchParams.get('points');
        try {
            return pointsParam ? JSON.parse(pointsParam) : { mcq: { Kolay: 10, Orta: 15, Zor: 20 }, tf: { Kolay: 5, Orta: 10, Zor: 15 }, fitb: { Kolay: 10, Orta: 15, Zor: 20 }};
        } catch {
            return { mcq: { Kolay: 10, Orta: 15, Zor: 20 }, tf: { Kolay: 5, Orta: 10, Zor: 15 }, fitb: { Kolay: 10, Orta: 15, Zor: 20 }};
        }
    }, [searchParams]);

    useEffect(() => {
        const playerNames = searchParams.get('players')?.split(',').filter(Boolean) || ['Oyuncu 1'];
        setCompetitors(playerNames.map(name => ({ name, score: 0 })));

        const fetchQuestions = async () => {
            setIsLoading(true);
            setError(null);
            const params = {
                courseId: searchParams.get('courseId') || undefined,
                unitId: searchParams.get('unitId') || undefined,
                topicId: searchParams.get('topicId') || undefined,
                questionCount: parseInt(searchParams.get('questionCount') || '20'),
                difficulty: searchParams.get('difficulty')?.split(','),
                questionTypes: searchParams.get('questionTypes')?.split(','),
            };
            const questionResult = await getQuestionsFromBank(params as any);

            if ('error' in questionResult) setError(questionResult.error || null);
            else if (questionResult.questions) setQuestions(questionResult.questions);
            else setError("Uygun soru bulunamadı.");
            setIsLoading(false);
        };
        fetchQuestions();
    }, [searchParams]);
    
    const handleAnswerQuestion = (questionNumber: number, isCorrect: boolean) => {
        if (gameState === 'finished') return;
        
        const question = questions[questionNumber - 1];
        if (!question) return;
        
        const scoreChange = isCorrect ? (pointsConfig[question.type as keyof typeof pointsConfig]?.[question.difficulty as keyof typeof pointsConfig.mcq] || 10) : 0;
        
        setCompetitors(prev => prev.map((c, index) => index === activeCompetitorIndex ? { ...c, score: c.score + scoreChange } : c));
        
        setAnsweredQuestions(prev => [...prev, questionNumber]);
        setOpenedQuestion(null);
        
        if (answeredQuestions.length + 1 === questions.length) {
            setGameState('finished');
        } else {
            setActiveCompetitorIndex(prev => (prev + 1) % Math.max(1, competitors.length));
        }
    };
    
    const sortedCompetitors = useMemo(() => [...competitors].sort((a, b) => b.score - a.score), [competitors]);
    const activeCompetitorName = competitors[activeCompetitorIndex]?.name;

    if (isLoading) return <CompetitionLoadingSkeleton />;
    if (error) return (
        <div className="container mx-auto p-4 sm:p-6 md:p-8 flex items-center justify-center min-h-screen bg-gradient-to-br from-[#eff6ff] via-[#f7faff] to-[#eef2ff]">
            <Alert variant="destructive" className="max-w-lg bg-white border-rose-200 text-rose-800">
                <AlertTriangle className="h-4 w-4" />
                <AlertTitle>Hata!</AlertTitle>
                <AlertDesc>{error}</AlertDesc>
                 <div className="mt-4">
                    <Button asChild variant="outline">
                        <Link href="/teacher/smartboard/bireysel"><ArrowLeft className="mr-2 h-4 w-4" /> Kuruluma Geri Dön</Link>
                    </Button>
                </div>
            </Alert>
        </div>
    );

    if (gameState === 'finished') {
        return (
             <div className="p-4 sm:p-6 md:p-8 flex items-center justify-center min-h-screen bg-gradient-to-br from-[#eff6ff] via-[#f7faff] to-[#eef2ff]">
                <Card className="w-full max-w-xl text-center bg-white/95 border-slate-200 shadow-lg">
                    <CardHeader>
                        <CardTitle className="font-headline text-3xl text-slate-900">Yarışma Bitti!</CardTitle>
                    </CardHeader>
                    <CardContent>
                        <div className="flex flex-col items-center gap-4">
                            <Crown className="h-24 w-24 text-amber-400"/>
                            <p className="text-2xl text-slate-800">Kazanan: <span className="font-bold text-indigo-600">{sortedCompetitors[0]?.name || ''}</span></p>
                            <p className="text-lg text-slate-600">Skor: <span className="font-bold text-slate-900">{sortedCompetitors[0]?.score || 0}</span></p>
                            <div className="w-full mt-4 space-y-2">
                                {sortedCompetitors.map((c, i) => (
                                    <div key={c.name} className="flex justify-between p-2.5 rounded-lg bg-slate-50 border border-slate-200 text-slate-800">
                                        <span>{i + 1}. {c.name}</span>
                                        <span className="font-semibold text-indigo-600">{c.score}</span>
                                    </div>
                                ))}
                            </div>
                        </div>
                    </CardContent>
                    <CardFooter className="flex-col sm:flex-row justify-center gap-4">
                         <Button onClick={() => window.location.reload()} className="bg-indigo-600 hover:bg-indigo-500 text-white"><Repeat className="mr-2 h-4 w-4" /> Tekrar Oyna</Button>
                         <Button asChild variant="outline"><Link href="/teacher"><Home className="mr-2 h-4 w-4" /> Öğretmen Paneli</Link></Button>
                    </CardFooter>
                </Card>
            </div>
        )
    }

    return (
        <div className="min-h-screen bg-gradient-to-br from-[#eff6ff] via-[#f7faff] to-[#eef2ff] p-4 sm:p-6 md:p-8 text-slate-900">
            <div className="flex flex-wrap justify-between items-center gap-3 mb-6">
                <h1 className="text-2xl sm:text-3xl font-bold font-headline text-slate-900">Bireysel Yarışma</h1>
                <Button asChild variant="outline" className="bg-white border-slate-200"><Link href="/teacher/smartboard/bireysel"><ArrowLeft className="mr-2 h-4 w-4" /> Kurulumu Değiştir</Link></Button>
            </div>
            <div className="grid grid-cols-1 lg:grid-cols-4 gap-8">
                <div className="lg:col-span-1 space-y-4">
                     <Card className="bg-white/95 border-slate-200 shadow-sm">
                        <CardHeader><CardTitle className="text-slate-900">Skor Tablosu</CardTitle></CardHeader>
                        <CardContent className="space-y-2">
                            {sortedCompetitors.map((c) => {
                                const isActive = c.name === activeCompetitorName;
                                return (
                                    <div key={c.name} className={cn("flex justify-between p-2.5 rounded-lg border transition-colors", isActive ? "bg-indigo-50 border-indigo-200 text-indigo-900" : "bg-slate-50/70 border-slate-100 text-slate-700")}>
                                        <span className="font-medium">{c.name}</span>
                                        <span className="font-semibold">{c.score}</span>
                                    </div>
                                );
                            })}
                        </CardContent>
                    </Card>
                </div>
                <div className="lg:col-span-3">
                    <Card className="bg-white/95 border-slate-200 shadow-sm">
                        <CardHeader>
                             <CardTitle className="flex flex-wrap items-center justify-between gap-2 text-slate-900">
                                <span>Sorular ({questions.length - answeredQuestions.length} kaldı)</span>
                                <Badge variant="secondary" className="bg-indigo-50 text-indigo-700 border border-indigo-200">Sıradaki: {activeCompetitorName}</Badge>
                            </CardTitle>
                        </CardHeader>
                        <CardContent className="grid grid-cols-4 sm:grid-cols-6 md:grid-cols-8 lg:grid-cols-10 gap-2">
                             {questions.map((q, i) => {
                                const qNum = i + 1;
                                const isAnswered = answeredQuestions.includes(qNum);
                                return (
                                    <Button key={i} className={cn("aspect-square h-auto w-auto text-xl font-bold", isAnswered ? "bg-slate-100 text-slate-400" : "bg-indigo-600 hover:bg-indigo-500 text-white")} disabled={isAnswered} onClick={() => setOpenedQuestion({ number: qNum, question: q })}>
                                        {isAnswered ? <Check/> : qNum}
                                    </Button>
                                )
                             })}
                        </CardContent>
                    </Card>
                </div>
            </div>
             {openedQuestion && (
                <QuestionDialog
                    isOpen={!!openedQuestion}
                    onClose={() => setOpenedQuestion(null)}
                    questionData={openedQuestion}
                    onAnswer={handleAnswerQuestion}
                    timerDuration={questionTimer}
                    pointsConfig={pointsConfig}
                />
            )}
        </div>
    );
}

function QuestionDialog({ isOpen, onClose, questionData, onAnswer, timerDuration }: any) {
    const { number, question } = questionData;
    const [userAnswer, setUserAnswer] = useState<string | null>(null);
    const [fitbInput, setFitbInput] = useState('');
    const [isRevealed, setIsRevealed] = useState(false);
    const [timeLeft, setTimeLeft] = useState(timerDuration);
    const isRevealedRef = useRef(false);

    const handleAnswerClick = useCallback((selectedOption: string) => {
        if (isRevealedRef.current) return;
        isRevealedRef.current = true;
        const isCorrect = (question.type === 'tf')
            ? (selectedOption === 'Doğru') === (question.correctAnswer === 'Doğru')
            : selectedOption.trim().toLowerCase() === (question.correctAnswer || '').trim().toLowerCase();
        
        playSound(isCorrect ? 'correct' : 'incorrect');
        setIsRevealed(true);
        setUserAnswer(selectedOption);
        
        setTimeout(() => {
            onAnswer(number, isCorrect);
            onClose();
        }, 1500);
    }, [number, onAnswer, onClose, question]);

    const handleAnswerRef = useRef(handleAnswerClick);
    handleAnswerRef.current = handleAnswerClick;
    
    useEffect(() => {
        if (!isOpen) return;
        isRevealedRef.current = false;
        setIsRevealed(false);
        setUserAnswer(null);
        setFitbInput('');
        setTimeLeft(timerDuration);

        if (timerDuration > 0) {
            const interval = setInterval(() => {
                setTimeLeft((prev: number) => {
                    if (prev <= 1) {
                        clearInterval(interval);
                        handleAnswerRef.current("");
                        return 0;
                    }
                    return prev - 1;
                });
            }, 1000);
            return () => clearInterval(interval);
        }
    }, [isOpen, questionData, timerDuration]);

    return (
        <AlertDialog open={isOpen} onOpenChange={(open) => !open && onClose()}>
            <AlertDialogContent className="max-w-3xl bg-white border-slate-200 text-slate-900">
                <AlertDialogHeader>
                    <div className="flex items-center justify-between gap-2">
                        <AlertDialogTitle>Soru {number}</AlertDialogTitle>
                        {timerDuration > 0 && (
                            <Badge variant="outline" className="bg-amber-50 text-amber-700 border-amber-200">
                                <Clock className="w-3.5 h-3.5 mr-1" /> {timeLeft} sn
                            </Badge>
                        )}
                    </div>
                </AlertDialogHeader>
                <div className="space-y-6">
                    <p className="text-xl font-semibold text-center p-4 bg-slate-50 border border-slate-200 rounded-xl text-slate-900">{question.question}</p>
                    {question.type === 'mcq' && (
                         <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                            {(question.options || []).map((opt: string) => {
                                const isChosen = userAnswer === opt;
                                const isRightOpt = opt.trim().toLowerCase() === (question.correctAnswer || '').trim().toLowerCase();
                                return (
                                    <Button
                                        key={opt}
                                        variant="outline"
                                        className={cn(
                                            "h-auto min-h-[4.5rem] py-3 px-4 text-base sm:text-lg whitespace-normal",
                                            isRevealed && isRightOpt && "bg-emerald-50 border-emerald-500 text-emerald-800",
                                            isRevealed && isChosen && !isRightOpt && "bg-rose-50 border-rose-500 text-rose-800"
                                        )}
                                        onClick={() => handleAnswerClick(opt)}
                                        disabled={isRevealed}
                                    >
                                        {opt}
                                    </Button>
                                );
                            })}
                         </div>
                    )}
                    {question.type === 'tf' && (
                         <div className="grid grid-cols-2 gap-4">
                            {(['Doğru', 'Yanlış'] as const).map((opt) => {
                                const isChosen = userAnswer === opt;
                                const isRightOpt = opt === question.correctAnswer;
                                return (
                                    <Button
                                        key={opt}
                                        variant="outline"
                                        className={cn(
                                            "h-20 text-lg",
                                            isRevealed && isRightOpt && "bg-emerald-50 border-emerald-500 text-emerald-800",
                                            isRevealed && isChosen && !isRightOpt && "bg-rose-50 border-rose-500 text-rose-800"
                                        )}
                                        onClick={() => handleAnswerClick(opt)}
                                        disabled={isRevealed}
                                    >
                                        {opt}
                                    </Button>
                                );
                            })}
                         </div>
                    )}
                    {question.type === 'fitb' && (
                        <form
                            onSubmit={(e) => {
                                e.preventDefault();
                                if (fitbInput.trim() && !isRevealed) handleAnswerClick(fitbInput);
                            }}
                            className="flex flex-col sm:flex-row gap-3"
                        >
                            <Input
                                value={fitbInput}
                                onChange={(e) => setFitbInput(e.target.value)}
                                placeholder="Cevabı yazınız..."
                                disabled={isRevealed}
                                className="h-12 text-lg bg-white border-slate-200 flex-1"
                            />
                            <Button
                                type="submit"
                                disabled={isRevealed || !fitbInput.trim()}
                                className="h-12 px-6 bg-indigo-600 hover:bg-indigo-500 text-white font-bold"
                            >
                                <Send className="w-4 h-4 mr-2" /> Cevapla
                            </Button>
                        </form>
                    )}
                    {isRevealed && (
                        <div className="p-3 rounded-xl bg-emerald-50 border border-emerald-200 text-center text-sm font-semibold text-emerald-800">
                            Doğru Cevap: {question.correctAnswer}
                        </div>
                    )}
                </div>
            </AlertDialogContent>
        </AlertDialog>
    );
}

export default function StudentBireyselOyunPage() {
    return <Suspense fallback={<CompetitionLoadingSkeleton />}><CompetitionComponent /></Suspense>
}
