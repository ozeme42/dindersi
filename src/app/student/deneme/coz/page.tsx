'use client';

import { useState, useEffect, useCallback, Suspense, useRef } from 'react';
import { useSearchParams, useRouter } from 'next/navigation';
import { getDenemeQuestionsAction, submitDenemeScoreAction } from '../actions';
import type { Question } from '@/lib/types';
import { Button } from '@/components/ui/button';
import {
    Dialog,
    DialogContent,
    DialogDescription,
    DialogHeader,
    DialogTitle,
} from '@/components/ui/dialog';
import {
    Loader2,
    ArrowRight,
    ArrowLeft,
    CheckCircle2,
    Timer,
    Flag,
    Grid3X3,
    AlertTriangle,
    Send,
    ChevronLeft,
    ListChecks,
    Check,
} from 'lucide-react';
import { cn } from '@/lib/utils';
import { useToast } from '@/hooks/use-toast';
import { useAuth } from '@/context/auth-context';
import { FullscreenToggle } from '@/components/fullscreen-toggle';
import { SkillQuestionStimulus } from '@/components/skill-question-stimulus';
import { collection, doc, getDoc, getDocs, query, where } from 'firebase/firestore';
import { db } from '@/lib/firebase';
import {
    FULL_CORRECT_BONUS,
    SKILL_POINTS_BY_DIFFICULTY,
    buildDenemeContext,
    buildDenemeMainEventId,
    getQuestionPointValue,
} from '@/lib/deneme-scoring';

function isAnswered(answer: string | boolean | null | undefined): boolean {
    return answer !== null && answer !== undefined && answer !== '';
}

function getDifficultyChipClass(difficulty?: string): string {
    if (difficulty === 'Kolay') return 'border-emerald-200 bg-emerald-50 text-emerald-700';
    if (difficulty === 'Zor') return 'border-rose-200 bg-rose-50 text-rose-700';
    return 'border-sky-200 bg-sky-50 text-sky-700';
}

function getOptionLetter(index: number): string {
    return ['A', 'B', 'C', 'D', 'E'][index] || String(index + 1);
}

function QuestionPalette({
    total,
    answers,
    flagged,
    currentIndex,
    answeredCount,
    onSelect,
    onFinish,
    isSubmitting,
    embedded = false,
}: {
    total: number;
    answers: (string | boolean | null)[];
    flagged: Set<number>;
    currentIndex: number;
    answeredCount: number;
    onSelect: (index: number) => void;
    onFinish: () => void;
    isSubmitting: boolean;
    embedded?: boolean;
}) {
    return (
        <div className={cn(
            'space-y-3',
            !embedded && 'rounded-3xl border-2 border-slate-200/90 border-b-4 border-b-slate-300/80 bg-white p-4 shadow-sm'
        )}>
            {!embedded && (
                <div className="flex items-center justify-between gap-2">
                    <h3 className="flex items-center gap-2 text-[11px] font-black uppercase tracking-wider text-slate-700">
                        <ListChecks className="h-4 w-4 text-violet-600" /> Soru Haritası
                    </h3>
                    <span className="rounded-lg border border-emerald-200 bg-emerald-50 px-2 py-0.5 text-[10px] font-black tabular-nums text-emerald-700">
                        {answeredCount}/{total}
                    </span>
                </div>
            )}

            <div className="grid grid-cols-5 gap-2">
                {Array.from({ length: total }, (_, index) => {
                    const answered = isAnswered(answers[index]);
                    const isFlagged = flagged.has(index);
                    const isCurrent = index === currentIndex;
                    return (
                        <button
                            key={index}
                            type="button"
                            onClick={() => onSelect(index)}
                            aria-label={`Soru ${index + 1}${answered ? ' cevaplandı' : ' boş'}${isFlagged ? ' işaretli' : ''}`}
                            aria-current={isCurrent ? 'true' : undefined}
                            className={cn(
                                'relative flex h-11 w-full touch-manipulation items-center justify-center rounded-xl border-2 text-sm font-black tabular-nums transition-all active:scale-95',
                                isCurrent
                                    ? 'border-violet-600 bg-violet-600 text-white shadow-md ring-2 ring-violet-200'
                                    : answered
                                        ? 'border-emerald-300 bg-emerald-50 text-emerald-700 hover:bg-emerald-100'
                                        : 'border-slate-200 bg-white text-slate-600 hover:border-violet-200 hover:bg-violet-50/50'
                            )}
                        >
                            {index + 1}
                            {answered && !isCurrent && (
                                <Check className="absolute right-0.5 top-0.5 h-2.5 w-2.5 text-emerald-600" />
                            )}
                            {isFlagged && (
                                <span className="absolute -right-1 -top-1 flex h-4 w-4 items-center justify-center rounded-full bg-amber-400 text-white shadow-sm ring-2 ring-white">
                                    <Flag className="h-2.5 w-2.5 fill-current" />
                                </span>
                            )}
                        </button>
                    );
                })}
            </div>

            <div className="flex flex-wrap items-center gap-x-3 gap-y-1.5 text-[10px] font-bold text-slate-500">
                <span className="inline-flex items-center gap-1"><span className="h-2.5 w-2.5 rounded-full bg-violet-600" /> Şu an</span>
                <span className="inline-flex items-center gap-1"><span className="h-2.5 w-2.5 rounded-full bg-emerald-500" /> Cevaplandı</span>
                <span className="inline-flex items-center gap-1"><span className="h-2.5 w-2.5 rounded-full border-2 border-slate-300 bg-white" /> Boş</span>
                <span className="inline-flex items-center gap-1"><Flag className="h-3 w-3 fill-amber-400 text-amber-400" /> İşaretli</span>
            </div>

            <Button
                type="button"
                onClick={onFinish}
                disabled={isSubmitting}
                className="h-12 w-full touch-manipulation rounded-2xl border-b-4 border-emerald-700 bg-emerald-500 text-sm font-black text-white hover:bg-emerald-600"
            >
                <Send className="mr-2 h-4 w-4" /> Sınavı Bitir
            </Button>
        </div>
    );
}

function DenemeGame() {
    const { user, loading: authLoading } = useAuth();
    const router = useRouter();
    const searchParams = useSearchParams();
    const [isLoading, setIsLoading] = useState(true);
    const [questions, setQuestions] = useState<Question[]>([]);
    const [error, setError] = useState<string | null>(null);
    const [alreadySolved, setAlreadySolved] = useState(false);
    const { toast } = useToast();

    const [currentQuestionIndex, setCurrentQuestionIndex] = useState(0);
    const [answers, setAnswers] = useState<(string | boolean | null)[]>([]);
    const [flagged, setFlagged] = useState<Set<number>>(new Set());
    const [isFinished, setIsFinished] = useState(false);
    const [isSubmitting, setIsSubmitting] = useState(false);
    const [showPalette, setShowPalette] = useState(false);
    const [showFinishConfirm, setShowFinishConfirm] = useState(false);

    const assignmentId = searchParams.get('assignmentId');
    const assignmentTitle = searchParams.get('assignmentTitle') || 'Deneme';
    const durationParam = parseInt(searchParams.get('duration') || '0');
    const duration = durationParam > 0 ? durationParam * 60 : 0;

    const [timeLeft, setTimeLeft] = useState(duration);
    const timerRef = useRef<NodeJS.Timeout>();
    const mainContentRef = useRef<HTMLDivElement>(null);

    const fetchQuest = useCallback(async () => {
        setIsLoading(true);
        if (!user) {
            setError("Kullanıcı girişi yapılmamış.");
            setIsLoading(false);
            return;
        }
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

            // Tek seferlik çözüm: daha önce sonuç kaydı varsa tekrar çözmeye izin verme.
            const context = buildDenemeContext(assignmentId);
            const mainEventSnap = await getDoc(doc(db, 'scoreEvents', buildDenemeMainEventId(assignmentId, user.uid)));
            let solvedBefore = mainEventSnap.exists();
            if (!solvedBefore) {
                const solvedSnap = await getDocs(
                    query(
                        collection(db, 'scoreEvents'),
                        where('gameType', '==', 'Deneme'),
                        where('context', '==', context)
                    )
                );
                solvedBefore = solvedSnap.docs.some(d => (d.data() as any)?.userId === user.uid);
            }
            if (solvedBefore) {
                setAlreadySolved(true);
                setIsLoading(false);
                return;
            }

            const result = await getDenemeQuestionsAction({ questionIds });
            if (result.error) {
                setError(result.error);
            } else if (result.questions.length === 0) {
                setError("Deneme soruları bulunamadı.");
            } else {
                setQuestions(result.questions);
                setAnswers(new Array(result.questions.length).fill(null));
                setFlagged(new Set());
                setCurrentQuestionIndex(0);
            }
        } catch (e) {
            setError("Veri alınırken bir hata oluştu.");
        } finally {
            setIsLoading(false);
        }
    }, [assignmentId, searchParams, user]);

    useEffect(() => {
        if (!authLoading) {
            fetchQuest();
        }
    }, [authLoading, fetchQuest]);

    useEffect(() => {
        if (!isLoading && questions.length > 0 && !isFinished && !alreadySolved && duration > 0) {
            timerRef.current = setInterval(() => {
                setTimeLeft(prev => (prev <= 1 ? 0 : prev - 1));
            }, 1000);
        }
        return () => clearInterval(timerRef.current);
    }, [isLoading, questions.length, isFinished, alreadySolved, duration]);

    useEffect(() => {
        if (!isLoading && questions.length > 0 && duration > 0 && timeLeft === 0 && !isFinished && !alreadySolved) {
            setShowPalette(false);
            setShowFinishConfirm(false);
            setIsFinished(true);
        }
    }, [timeLeft, isLoading, questions.length, duration, isFinished, alreadySolved]);

    const handleAnswer = (answer: string | boolean) => {
        setAnswers(prev => {
            const next = [...prev];
            next[currentQuestionIndex] = answer;
            return next;
        });
    };

    const goToQuestion = (index: number) => {
        if (index < 0 || index >= questions.length) return;
        setCurrentQuestionIndex(index);
        setShowPalette(false);
        window.scrollTo({ top: 0, behavior: 'smooth' });
    };

    const handleNext = () => {
        if (currentQuestionIndex < questions.length - 1) {
            goToQuestion(currentQuestionIndex + 1);
        } else {
            setShowPalette(false);
            setShowFinishConfirm(true);
        }
    };

    const handlePrev = () => {
        if (currentQuestionIndex > 0) {
            goToQuestion(currentQuestionIndex - 1);
        }
    };

    const toggleFlag = (index: number) => {
        setFlagged(prev => {
            const next = new Set(prev);
            if (next.has(index)) next.delete(index);
            else next.add(index);
            return next;
        });
    };

    const requestFinish = () => {
        if (isSubmitting) return;
        setShowPalette(false);
        setShowFinishConfirm(true);
    };

    const confirmFinish = () => {
        if (isSubmitting) return;
        setShowFinishConfirm(false);
        setShowPalette(false);
        setIsFinished(true);
    };

    const handleSaveAndExit = async () => {
        if (isSubmitting || !user || !assignmentId) return;
        setIsSubmitting(true);

        try {
            const result = await submitDenemeScoreAction(
                user.uid,
                buildDenemeContext(assignmentId),
                answers
            );
            if (result.success) {
                const bonusText = result.awardedBonus ? ` (+${result.awardedBonus} Tam Çözüm Ödülü)` : '';
                toast({
                    title: "Sınav Başarıyla Kaydedildi!",
                    description: `Kazandığın puan: +${result.totalPoints ?? result.points ?? 0} XP${bonusText}`,
                });
                router.replace(`/student/deneme/sonuc/${assignmentId}`);
            } else if (result.alreadySolved) {
                toast({
                    title: "Bu denemeyi zaten çözdünüz",
                    description: "Her deneme yalnızca bir kez çözülebilir.",
                    variant: "destructive",
                });
                router.replace(`/student/deneme/sonuc/${assignmentId}`);
            } else {
                toast({ title: "Hata", description: result.error || "Sınav kaydedilemedi.", variant: "destructive" });
                setIsFinished(false);
                setIsSubmitting(false);
            }
        } catch (err) {
            toast({ title: "Hata oluştu", variant: "destructive" });
            setIsFinished(false);
            setIsSubmitting(false);
        }
    };

    useEffect(() => {
        if (isFinished) {
            void handleSaveAndExit();
        }
        // eslint-disable-next-line react-hooks/exhaustive-deps
    }, [isFinished]);

    const formatTime = (s: number) => `${Math.floor(s / 60)}:${String(s % 60).padStart(2, '0')}`;

    if (isLoading) return (
        <div className="flex h-[100dvh] items-center justify-center bg-[#f2f7ff]">
            <Loader2 className="h-10 w-10 animate-spin text-violet-500" />
        </div>
    );

    if (alreadySolved) return (
        <div className="flex h-[100dvh] flex-col items-center justify-center gap-4 bg-[#f2f7ff] p-6 text-center">
            <div className="flex h-16 w-16 items-center justify-center rounded-2xl border-2 border-emerald-200 bg-emerald-50">
                <CheckCircle2 className="h-8 w-8 text-emerald-600" />
            </div>
            <div>
                <p className="text-lg font-black text-slate-900">Bu denemeyi zaten çözdünüz</p>
                <p className="mt-1 text-sm font-semibold text-slate-500">Her deneme yalnızca bir kez çözülebilir ve bir kez puan kazandırır.</p>
            </div>
            <div className="flex flex-wrap items-center justify-center gap-2">
                <Button onClick={() => router.push(`/student/deneme/sonuc/${assignmentId}`)} className="rounded-2xl bg-violet-600 font-bold text-white hover:bg-violet-700">Sonuçları İncele</Button>
                <Button onClick={() => router.push('/student/deneme')} variant="outline" className="rounded-2xl border-2 border-slate-200 bg-white">Denemelere Dön</Button>
            </div>
        </div>
    );

    if (error) return (
        <div className="flex h-[100dvh] flex-col items-center justify-center gap-4 bg-[#f2f7ff] p-6 text-center">
            <p className="font-bold text-rose-600">{error}</p>
            <Button onClick={() => router.push('/student/deneme')} variant="outline" className="rounded-2xl border-2 border-slate-200 bg-white">Denemelere Dön</Button>
        </div>
    );

    const currentQuestion = questions[currentQuestionIndex];
    if (!currentQuestion) {
        return (
            <div className="flex h-[100dvh] flex-col items-center justify-center gap-4 bg-[#f2f7ff] p-6 text-center">
                <p className="font-bold text-rose-600">Deneme soruları bulunamadı.</p>
                <Button onClick={() => router.push('/student/deneme')} variant="outline" className="rounded-2xl border-2 border-slate-200 bg-white">Denemelere Dön</Button>
            </div>
        );
    }

    const isLastQuestion = currentQuestionIndex === questions.length - 1;
    const currentQuestionPoints = getQuestionPointValue(currentQuestion);
    const currentAnswer = answers[currentQuestionIndex];
    const currentFlagged = flagged.has(currentQuestionIndex);
    const answeredCount = answers.filter(isAnswered).length;
    const unansweredCount = questions.length - answeredCount;
    const flaggedCount = flagged.size;
    const progressPercent = questions.length > 0 ? (answeredCount / questions.length) * 100 : 0;
    const remainingLabel = answeredCount === questions.length ? 'Tüm sorular cevaplandı' : `${unansweredCount} soru boş`;

    return (
        <div ref={mainContentRef} className="flex min-h-[100dvh] flex-col overflow-x-hidden bg-gradient-to-b from-[#eff6ff] via-[#f7faff] to-[#eef2ff] text-slate-900">
            {/* ÜST HUD */}
            <header className="sticky top-0 z-40 w-full shrink-0 border-b border-slate-200/80 bg-white/90 backdrop-blur-xl">
                <div className="mx-auto max-w-6xl space-y-2 px-3 py-2.5 sm:px-6 sm:py-3">
                    <div className="flex items-center justify-between gap-2">
                        <div className="flex min-w-0 flex-1 items-center gap-2">
                            <button
                                type="button"
                                onClick={() => router.push('/student/deneme')}
                                aria-label="Denemelere dön"
                                className="flex h-10 w-10 shrink-0 touch-manipulation items-center justify-center rounded-xl border-2 border-slate-200 bg-white text-slate-600 transition-colors hover:bg-slate-50"
                            >
                                <ChevronLeft className="h-5 w-5" />
                            </button>
                            <div className="min-w-0 flex-1">
                                <div className="flex flex-wrap items-center gap-1.5">
                                    <span className="rounded-lg bg-violet-50 px-1.5 py-0.5 text-[10px] font-black text-violet-700 border border-violet-200">
                                        Soru {currentQuestionIndex + 1}/{questions.length}
                                    </span>
                                    <span className={cn('rounded-lg border px-1.5 py-0.5 text-[10px] font-black', getDifficultyChipClass(currentQuestion.difficulty))}>
                                        {currentQuestion.difficulty || 'Orta'}
                                    </span>
                                    <span className="rounded-lg border border-amber-200 bg-amber-50 px-1.5 py-0.5 text-[10px] font-black text-amber-700">
                                        +{currentQuestionPoints} XP
                                    </span>
                                </div>
                                <h1 className="mt-0.5 truncate text-xs font-black text-slate-900 sm:text-sm">
                                    {assignmentTitle}
                                </h1>
                            </div>
                        </div>

                        <div className="flex shrink-0 items-center gap-1.5 sm:gap-2">
                            {duration > 0 && (
                                <div className={cn(
                                    'flex h-10 items-center gap-1.5 rounded-xl border-2 px-2.5 font-mono text-xs font-black shadow-sm sm:text-sm',
                                    timeLeft < 60
                                        ? 'animate-pulse border-rose-300 bg-rose-50 text-rose-600'
                                        : 'border-sky-200 bg-sky-50 text-sky-700'
                                )}>
                                    <Timer className="h-4 w-4 shrink-0" />
                                    {formatTime(timeLeft)}
                                </div>
                            )}
                            <button
                                type="button"
                                onClick={() => setShowPalette(true)}
                                aria-label="Soru haritasını aç"
                                className="relative flex h-10 touch-manipulation items-center gap-1.5 rounded-xl border-2 border-slate-200 bg-white px-2.5 text-slate-700 transition-colors hover:bg-slate-50 lg:hidden"
                            >
                                <Grid3X3 className="h-4 w-4" />
                                <span className="text-[11px] font-black tabular-nums">{answeredCount}/{questions.length}</span>
                                {flaggedCount > 0 && (
                                    <span className="absolute -right-1 -top-1 flex h-4 min-w-4 items-center justify-center rounded-full bg-amber-400 px-1 text-[9px] font-black text-white shadow-sm ring-2 ring-white">
                                        {flaggedCount}
                                    </span>
                                )}
                            </button>
                            <FullscreenToggle
                                elementRef={mainContentRef}
                                className="h-10 w-10 border-2 border-slate-200 bg-white text-slate-600 hover:bg-slate-50"
                            />
                        </div>
                    </div>

                    <div className="flex items-center gap-2.5">
                        <div className="h-2 flex-1 overflow-hidden rounded-full border border-slate-200/80 bg-slate-100 p-[1px]">
                            <div
                                className="h-full rounded-full bg-gradient-to-r from-violet-500 via-purple-500 to-sky-500 transition-all duration-300"
                                style={{ width: `${progressPercent}%` }}
                            />
                        </div>
                        <span className="whitespace-nowrap text-[10px] font-black text-slate-500 tabular-nums">
                            {answeredCount}/{questions.length} cevaplandı
                        </span>
                    </div>
                </div>
            </header>

            {/* ANA İÇERİK */}
            <main className="mx-auto w-full max-w-6xl flex-1 px-3 pb-32 pt-4 sm:px-6 sm:pt-6 lg:pb-36">
                <div className="grid gap-5 lg:grid-cols-[minmax(0,1fr)_320px] lg:items-start">
                    <section className="min-w-0 space-y-4">
                        {currentQuestion && (
                            <SkillQuestionStimulus question={currentQuestion} />
                        )}

                        <div className="rounded-3xl border-2 border-slate-200/90 border-b-4 border-b-slate-300/80 bg-white p-4 shadow-sm sm:p-6">
                            <div className="mb-3 flex flex-wrap items-center gap-2">
                                <span className="rounded-xl bg-violet-600 px-2.5 py-1 text-[11px] font-black text-white">
                                    Soru {currentQuestionIndex + 1}
                                </span>
                                {currentQuestion.skillArea && (
                                    <span className="rounded-lg border border-violet-200 bg-violet-50 px-2 py-0.5 text-[10px] font-black text-violet-700">
                                        {currentQuestion.skillArea}
                                    </span>
                                )}
                                {isAnswered(currentAnswer) && (
                                    <span className="inline-flex items-center gap-1 rounded-lg border border-emerald-200 bg-emerald-50 px-2 py-0.5 text-[10px] font-black text-emerald-700">
                                        <CheckCircle2 className="h-3 w-3" /> Cevaplandı
                                    </span>
                                )}
                                <button
                                    type="button"
                                    onClick={() => toggleFlag(currentQuestionIndex)}
                                    aria-pressed={currentFlagged}
                                    className={cn(
                                        'ml-auto inline-flex h-9 touch-manipulation items-center gap-1.5 rounded-xl border-2 px-3 text-[11px] font-black transition-colors',
                                        currentFlagged
                                            ? 'border-amber-300 bg-amber-50 text-amber-700'
                                            : 'border-slate-200 bg-white text-slate-600 hover:bg-slate-50'
                                    )}
                                >
                                    <Flag className={cn('h-3.5 w-3.5', currentFlagged && 'fill-current')} />
                                    {currentFlagged ? 'İşaretli' : 'İşaretle'}
                                </button>
                            </div>

                            <p className="break-words text-base font-bold leading-relaxed text-slate-900 sm:text-lg md:text-xl">
                                {currentQuestion.text}
                            </p>
                        </div>

                        <div className="space-y-2.5">
                            {currentQuestion.type === 'Doğru/Yanlış' ? (
                                <div className="grid grid-cols-2 gap-2.5">
                                    {['Doğru', 'Yanlış'].map((opt) => {
                                        const optionValue = opt === 'Doğru';
                                        const selected = currentAnswer === optionValue;
                                        return (
                                            <Button
                                                key={opt}
                                                type="button"
                                                variant="outline"
                                                onClick={() => handleAnswer(optionValue)}
                                                className={cn(
                                                    'h-14 touch-manipulation rounded-2xl border-2 border-b-4 text-base font-extrabold transition-all active:translate-y-[1px] sm:h-16 sm:text-lg',
                                                    selected
                                                        ? 'border-violet-700 border-b-violet-900 bg-violet-600 text-white hover:bg-violet-600 hover:text-white'
                                                        : 'border-slate-200 border-b-slate-300 bg-white text-slate-800 hover:border-violet-300 hover:bg-violet-50/60'
                                                )}
                                            >
                                                {opt}
                                                {selected && <CheckCircle2 className="ml-2 h-5 w-5" />}
                                            </Button>
                                        );
                                    })}
                                </div>
                            ) : (
                                currentQuestion.options?.map((opt, index) => {
                                    const selected = currentAnswer === opt;
                                    return (
                                        <Button
                                            key={index}
                                            type="button"
                                            variant="outline"
                                            onClick={() => handleAnswer(opt)}
                                            className={cn(
                                                'flex h-auto min-h-[3.25rem] w-full touch-manipulation items-center justify-start gap-3 whitespace-normal rounded-2xl border-2 border-b-4 px-3.5 py-3 text-left transition-all active:translate-y-[1px] sm:min-h-[3.5rem] sm:px-4 sm:py-3.5',
                                                selected
                                                    ? 'border-violet-700 border-b-violet-900 bg-violet-600 text-white hover:bg-violet-600 hover:text-white'
                                                    : 'border-slate-200 border-b-slate-300 bg-white text-slate-800 hover:border-violet-300 hover:bg-violet-50/60'
                                            )}
                                        >
                                            <span className={cn(
                                                'flex h-9 w-9 shrink-0 items-center justify-center rounded-xl border-2 text-xs font-black sm:h-10 sm:w-10 sm:text-sm',
                                                selected
                                                    ? 'border-white bg-white text-violet-700'
                                                    : 'border-slate-200 bg-slate-100 text-slate-600'
                                            )}>
                                                {getOptionLetter(index)}
                                            </span>
                                            <span className="min-w-0 flex-1 break-words text-sm font-bold leading-snug sm:text-base">
                                                {opt}
                                            </span>
                                            {selected && <CheckCircle2 className="h-5 w-5 shrink-0" />}
                                        </Button>
                                    );
                                })
                            )}
                        </div>

                        <div className="flex flex-wrap items-center justify-center gap-x-3 gap-y-1 rounded-2xl border border-violet-200 bg-violet-50/70 px-3 py-2 text-[10px] font-bold text-violet-800 sm:text-[11px]">
                            <span>Kolay {SKILL_POINTS_BY_DIFFICULTY.Kolay} XP</span>
                            <span>·</span>
                            <span>Orta {SKILL_POINTS_BY_DIFFICULTY.Orta} XP</span>
                            <span>·</span>
                            <span>Zor {SKILL_POINTS_BY_DIFFICULTY.Zor} XP</span>
                            <span>·</span>
                            <span>Tümü doğru <span className="font-black">+{FULL_CORRECT_BONUS} XP</span></span>
                            <span>·</span>
                            <span>Tek seferlik</span>
                        </div>
                    </section>

                    <aside className="hidden lg:sticky lg:top-28 lg:block">
                        <QuestionPalette
                            total={questions.length}
                            answers={answers}
                            flagged={flagged}
                            currentIndex={currentQuestionIndex}
                            answeredCount={answeredCount}
                            onSelect={goToQuestion}
                            onFinish={requestFinish}
                            isSubmitting={isSubmitting}
                        />
                    </aside>
                </div>
            </main>

            {/* ALT NAVİGASYON */}
            <footer className="fixed inset-x-0 bottom-0 z-40 w-full border-t border-slate-200/80 bg-white/95 p-3 pb-[max(0.75rem,env(safe-area-inset-bottom))] shadow-[0_-8px_24px_rgba(15,23,42,0.06)] backdrop-blur-xl">
                <div className="mx-auto flex max-w-6xl items-center gap-2">
                    <Button
                        type="button"
                        variant="outline"
                        onClick={handlePrev}
                        disabled={currentQuestionIndex === 0}
                        className="h-12 w-12 shrink-0 touch-manipulation rounded-2xl border-2 border-b-[3px] border-slate-200 border-b-slate-300 bg-white p-0 text-slate-700 hover:bg-slate-50 sm:w-auto sm:px-4"
                    >
                        <ArrowLeft className="h-5 w-5 sm:mr-1.5" />
                        <span className="hidden text-sm font-extrabold sm:inline">Geri</span>
                    </Button>

                    <Button
                        type="button"
                        variant="outline"
                        onClick={() => toggleFlag(currentQuestionIndex)}
                        aria-pressed={currentFlagged}
                        className={cn(
                            'h-12 flex-1 touch-manipulation rounded-2xl border-2 border-b-[3px] px-3 text-xs font-extrabold sm:text-sm',
                            currentFlagged
                                ? 'border-amber-300 border-b-amber-400 bg-amber-50 text-amber-700 hover:bg-amber-100'
                                : 'border-slate-200 border-b-slate-300 bg-white text-slate-700 hover:bg-slate-50'
                        )}
                    >
                        <Flag className={cn('mr-1.5 h-4 w-4', currentFlagged && 'fill-current')} />
                        {currentFlagged ? 'İşaretli' : 'İşaretle'}
                    </Button>

                    <Button
                        type="button"
                        onClick={handleNext}
                        disabled={isSubmitting}
                        className={cn(
                            'h-12 flex-[1.5] touch-manipulation rounded-2xl border-b-4 text-sm font-black text-white transition-all active:translate-y-[1px] sm:text-base',
                            isLastQuestion
                                ? 'border-emerald-700 bg-emerald-500 hover:bg-emerald-600'
                                : 'border-purple-800 bg-gradient-to-r from-violet-500 to-purple-600 hover:brightness-105'
                        )}
                    >
                        {isLastQuestion ? (
                            <span className="flex items-center justify-center gap-2">Sınavı Bitir <CheckCircle2 className="h-5 w-5 shrink-0" /></span>
                        ) : (
                            <span className="flex items-center justify-center gap-2">Sonraki Soru <ArrowRight className="h-5 w-5 shrink-0" /></span>
                        )}
                    </Button>
                </div>
            </footer>

            {/* MOBİL SORU HARİTASI */}
            <Dialog open={showPalette} onOpenChange={setShowPalette}>
                <DialogContent className="w-[calc(100%-1.5rem)] max-w-md gap-3 rounded-3xl border-2 border-slate-200 bg-white p-4 text-slate-900 sm:p-5">
                    <DialogHeader className="pr-8 text-left">
                        <DialogTitle className="flex items-center gap-2 text-base font-black text-slate-900">
                            <ListChecks className="h-5 w-5 text-violet-600" /> Soru Haritası
                        </DialogTitle>
                        <DialogDescription className="text-xs font-semibold text-slate-500">
                            {answeredCount}/{questions.length} cevaplandı · {unansweredCount} boş · {flaggedCount} işaretli
                        </DialogDescription>
                    </DialogHeader>
                    <QuestionPalette
                        total={questions.length}
                        answers={answers}
                        flagged={flagged}
                        currentIndex={currentQuestionIndex}
                        answeredCount={answeredCount}
                        onSelect={goToQuestion}
                        onFinish={requestFinish}
                        isSubmitting={isSubmitting}
                        embedded
                    />
                </DialogContent>
            </Dialog>

            {/* SINAVI BİTİRME ONAYI */}
            <Dialog open={showFinishConfirm} onOpenChange={(open) => { if (!isSubmitting) setShowFinishConfirm(open); }}>
                <DialogContent className="w-[calc(100%-1.5rem)] max-w-md gap-4 rounded-3xl border-2 border-slate-200 bg-white p-5 text-slate-900">
                    <DialogHeader className="text-left">
                        <DialogTitle className="flex items-center gap-2 pr-6 text-lg font-black text-slate-900">
                            <AlertTriangle className="h-5 w-5 shrink-0 text-amber-500" /> Sınavı bitirmek istiyor musun?
                        </DialogTitle>
                        <DialogDescription className="text-xs font-semibold leading-relaxed text-slate-500 sm:text-sm">
                            Deneme yalnızca bir kez çözülebilir. Sınavı gönderdikten sonra cevaplarını değiştiremez ve tekrar puan alamazsın.
                        </DialogDescription>
                    </DialogHeader>

                    <div className="grid grid-cols-3 gap-2">
                        <div className="rounded-2xl border-2 border-emerald-200 bg-emerald-50 px-2 py-2.5 text-center">
                            <p className="text-lg font-black tabular-nums text-emerald-700">{answeredCount}</p>
                            <p className="text-[10px] font-extrabold uppercase tracking-wider text-emerald-600">Cevaplandı</p>
                        </div>
                        <div className="rounded-2xl border-2 border-sky-200 bg-sky-50 px-2 py-2.5 text-center">
                            <p className="text-lg font-black tabular-nums text-sky-700">{unansweredCount}</p>
                            <p className="text-[10px] font-extrabold uppercase tracking-wider text-sky-600">Boş</p>
                        </div>
                        <div className="rounded-2xl border-2 border-amber-200 bg-amber-50 px-2 py-2.5 text-center">
                            <p className="text-lg font-black tabular-nums text-amber-700">{flaggedCount}</p>
                            <p className="text-[10px] font-extrabold uppercase tracking-wider text-amber-600">İşaretli</p>
                        </div>
                    </div>

                    {unansweredCount > 0 ? (
                        <div className="flex items-start gap-2.5 rounded-2xl border-2 border-amber-200 bg-amber-50 px-3 py-2.5">
                            <AlertTriangle className="mt-0.5 h-4 w-4 shrink-0 text-amber-500" />
                            <p className="text-[11px] font-bold leading-snug text-amber-800">
                                {unansweredCount} soru boş kaldı. Boş sorular yanlış sayılır ve puan kazandırmaz. Soru haritasından boş sorulara dönebilirsin.
                            </p>
                        </div>
                    ) : (
                        <div className="flex items-start gap-2.5 rounded-2xl border-2 border-emerald-200 bg-emerald-50 px-3 py-2.5">
                            <CheckCircle2 className="mt-0.5 h-4 w-4 shrink-0 text-emerald-600" />
                            <p className="text-[11px] font-bold leading-snug text-emerald-800">
                                {remainingLabel}. Tüm soruları doğru cevaplarsan +{FULL_CORRECT_BONUS} XP tam çözüm ödülü kazanırsın.
                            </p>
                        </div>
                    )}

                    <div className="flex flex-col-reverse gap-2 sm:flex-row">
                        <Button
                            type="button"
                            variant="outline"
                            onClick={() => setShowFinishConfirm(false)}
                            disabled={isSubmitting}
                            className="h-12 flex-1 rounded-2xl border-2 border-slate-200 bg-white text-sm font-extrabold text-slate-700 hover:bg-slate-50"
                        >
                            Sınava Dön
                        </Button>
                        <Button
                            type="button"
                            onClick={confirmFinish}
                            disabled={isSubmitting}
                            className="h-12 flex-1 rounded-2xl border-b-4 border-emerald-700 bg-emerald-500 text-sm font-black text-white hover:bg-emerald-600"
                        >
                            {isSubmitting ? <Loader2 className="mr-2 h-4 w-4 animate-spin" /> : <Send className="mr-2 h-4 w-4" />}
                            Bitir ve Gönder
                        </Button>
                    </div>
                </DialogContent>
            </Dialog>

            {/* GÖNDERİM EKRANI */}
            {isSubmitting && (
                <div className="fixed inset-0 z-[80] flex items-center justify-center bg-slate-950/45 p-6 backdrop-blur-sm">
                    <div className="flex flex-col items-center gap-3 rounded-3xl border-2 border-slate-200 bg-white px-6 py-5 text-center shadow-xl">
                        <Loader2 className="h-8 w-8 animate-spin text-violet-600" />
                        <p className="text-sm font-black text-slate-900">Sınavın kaydediliyor...</p>
                        <p className="text-xs font-semibold text-slate-500">Puanın hesaplanıyor, lütfen bekle.</p>
                    </div>
                </div>
            )}
        </div>
    );
}

export default function DenemeOyunPage() {
    return (
        <Suspense fallback={<div className="flex h-[100dvh] items-center justify-center bg-[#f2f7ff]"><Loader2 className="h-10 w-10 animate-spin text-violet-500" /></div>}>
            <DenemeGame />
        </Suspense>
    );
}
