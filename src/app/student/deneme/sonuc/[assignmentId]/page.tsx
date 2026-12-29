'use client';

import { useState, useEffect, Suspense, useCallback } from 'react';
import { useParams } from 'next/navigation';
import { getExamResultDetails, type ExamResultDetails } from './actions';
import type { Question } from '@/lib/types';
import { useAuth } from '@/context/auth-context';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { Loader2, ArrowLeft, CheckCircle2, XCircle, AlertTriangle, Award } from 'lucide-react';
import { useToast } from '@/hooks/use-toast';
import Link from 'next/link';
import { cn } from '@/lib/utils';
import { SkillQuestionStimulus } from '@/components/skill-question-stimulus';
import { FULL_CORRECT_BONUS_LABEL, calculateDenemeScore, isQuestionAnswerCorrect, getQuestionPointValue } from '@/lib/deneme-scoring';

function ResultCard({ question, studentAnswer, index }: { question: Question, studentAnswer: string | boolean | null, index: number }) {
    const isCorrect = isQuestionAnswerCorrect(question, studentAnswer);
    const pointValue = getQuestionPointValue(question);

    const getAnswerText = (answer: any) => {
        if (typeof answer === 'boolean') {
            return answer ? 'Doğru' : 'Yanlış';
        }
        return answer || 'Boş';
    };

    return (
        <Card className={cn("w-full bg-white rounded-3xl border-2 border-b-[4px] shadow-sm", isCorrect ? 'border-emerald-300 border-b-emerald-400' : 'border-rose-300 border-b-rose-400')}>
            <CardHeader className="p-4 sm:p-5">
                <CardTitle className="text-sm sm:text-base flex items-start gap-2.5 min-w-0 text-slate-900 font-extrabold">
                    <span className={cn("w-7 h-7 rounded-lg flex items-center justify-center text-xs shrink-0", isCorrect ? "bg-emerald-100 text-emerald-700" : "bg-rose-100 text-rose-700")}>{index + 1}</span>
                    <span className="flex-1 min-w-0 break-words leading-snug pt-0.5">{question.text}</span>
                </CardTitle>
                <div className="mt-2 flex flex-wrap items-center gap-1.5 pl-9">
                    <span className={cn(
                        "rounded-lg border px-2 py-0.5 text-[10px] font-black",
                        isCorrect ? "border-emerald-200 bg-emerald-50 text-emerald-700" : "border-slate-200 bg-slate-50 text-slate-500"
                    )}>
                        {question.difficulty || 'Orta'} · {isCorrect ? `+${pointValue}` : `0 / ${pointValue}`} XP
                    </span>
                    {question.skillArea && (
                        <span className="rounded-lg border border-violet-200 bg-violet-50 px-2 py-0.5 text-[10px] font-black text-violet-700">
                            {question.skillArea}
                        </span>
                    )}
                    {question.stimulusType && (
                        <span className="rounded-lg border border-slate-200 bg-slate-50 px-2 py-0.5 text-[10px] font-black text-slate-500">
                            {question.stimulusType} Uyarıcı
                        </span>
                    )}
                </div>
            </CardHeader>
            <CardContent className="p-4 sm:p-5 pt-0 sm:pt-0 space-y-2.5">
                <SkillQuestionStimulus question={question} className="mb-3" />
                <div className={cn("p-3 rounded-2xl border", isCorrect ? "bg-emerald-50 border-emerald-200 text-emerald-950" : "bg-rose-50 border-rose-200 text-rose-950")}>
                    <p className="text-[11px] font-extrabold uppercase tracking-wider opacity-75">Senin Cevabın</p>
                    <div className="flex items-start gap-2 mt-1 min-w-0">
                        {isCorrect ? <CheckCircle2 className="h-5 w-5 text-emerald-600 shrink-0 mt-0.5" /> : <XCircle className="h-5 w-5 text-rose-600 shrink-0 mt-0.5" />}
                        <p className="font-bold text-sm sm:text-base break-words min-w-0 flex-1">{getAnswerText(studentAnswer)}</p>
                    </div>
                </div>
                 {!isCorrect && (
                    <div className="p-3 rounded-2xl bg-slate-50 border border-slate-200 text-slate-900">
                        <p className="text-[11px] font-extrabold uppercase tracking-wider text-slate-500">Doğru Cevap</p>
                        <p className="font-bold text-sm sm:text-base mt-1 break-words text-emerald-700">{getAnswerText(question.correctAnswer ?? (question.isTrue ? 'Doğru' : 'Yanlış'))}</p>
                    </div>
                )}
                {question.explanation && (
                    <div className="p-3 rounded-2xl bg-indigo-50/70 border border-indigo-200 text-slate-900">
                        <p className="text-[11px] font-extrabold uppercase tracking-wider text-indigo-600">Çözüm / Açıklama</p>
                        <p className="mt-1 whitespace-pre-wrap break-words text-sm font-semibold leading-relaxed text-slate-700">{question.explanation}</p>
                    </div>
                )}
            </CardContent>
        </Card>
    );
}

function ExamResultsPage() {
    const { user } = useAuth();
    const params = useParams();
    const { toast } = useToast();

    const assignmentId = params.assignmentId as string;

    const [details, setDetails] = useState<ExamResultDetails | null>(null);
    const [isLoading, setIsLoading] = useState(true);
    const [error, setError] = useState<string | null>(null);

    const fetchResults = useCallback(async () => {
        if (!user || !assignmentId) return;

        setIsLoading(true);
        const result = await getExamResultDetails(assignmentId, user.uid);
        if (result.success && result.data) {
            setDetails(result.data);
        } else {
            setError(result.error || "Sonuçlar getirilemedi.");
            toast({ title: "Hata", description: result.error, variant: "destructive" });
        }
        setIsLoading(false);
    }, [assignmentId, user, toast]);

    useEffect(() => {
        fetchResults();
    }, [fetchResults]);

    if (isLoading) {
        return <div className="flex h-[100dvh] items-center justify-center bg-[#f2f7ff] text-slate-600 font-bold"><Loader2 className="h-8 w-8 animate-spin text-violet-500 mr-2" /> Yükleniyor...</div>;
    }

    if (error || !details) {
        return (
            <div className="flex h-[100dvh] items-center justify-center text-center p-4 bg-[#f2f7ff]">
                <div className="bg-white border-2 border-slate-200 rounded-3xl p-8 max-w-md shadow-sm">
                     <AlertTriangle className="mx-auto h-12 w-12 text-rose-500 mb-4" />
                    <h2 className="text-xl font-black text-slate-900">Sonuçlar Yüklenemedi</h2>
                    <p className="text-slate-500 font-medium mt-1">{error || "Bir hata oluştu."}</p>
                     <Button asChild variant="outline" className="mt-5 bg-white border-2 border-slate-200 border-b-[3px] border-b-slate-300 rounded-2xl font-extrabold">
                        <Link href="/student/deneme">
                            <ArrowLeft className="mr-2 h-4 w-4" /> Deneme Sınavlarıma Dön
                        </Link>
                    </Button>
                </div>
            </div>
        );
    }

    const { assignment, questions, studentAnswers, scoreEvent, bonusPoints = 0 } = details;
    const calculated = calculateDenemeScore(questions, studentAnswers);
    const correctCount = calculated.correctCount;
    const totalPoints = (Number(scoreEvent.points) || 0) + (Number(bonusPoints) || 0);

    return (
        <div className="min-h-[100dvh] bg-gradient-to-b from-[#eff6ff] via-[#f7faff] to-[#eef2ff] text-slate-900 overflow-x-hidden">
            <div className="max-w-4xl mx-auto px-3.5 sm:px-6 md:px-8 py-4 sm:py-6 md:py-8 pb-28 md:pb-12">
                <div className="mb-5">
                    <Button asChild variant="outline" size="sm" className="mb-3 bg-white border-2 border-slate-200 border-b-[3px] border-b-slate-300 rounded-xl font-extrabold text-slate-700">
                        <Link href="/student/deneme">
                            <ArrowLeft className="mr-1.5 h-4 w-4" /> Denemelere Dön
                        </Link>
                    </Button>
                    <h1 className="text-2xl sm:text-3xl font-black font-headline text-slate-900 break-words">{assignment.title}</h1>
                    <p className="text-slate-500 font-semibold text-sm">Sınav Sonuç Detayları</p>
                </div>

                <Card className="mb-6 bg-white border-2 border-slate-200/90 border-b-[5px] border-b-slate-300/80 rounded-3xl shadow-sm">
                    <CardHeader className="p-4 sm:p-5 pb-2">
                        <CardTitle className="font-headline font-black text-slate-900">Genel Sonuç</CardTitle>
                    </CardHeader>
                    {bonusPoints > 0 && (
                        <div className="mx-4 sm:mx-5 mt-1 flex items-center gap-3 rounded-2xl border-2 border-amber-300 bg-amber-50 px-4 py-3">
                            <Award className="h-6 w-6 shrink-0 text-amber-500" />
                            <div>
                                <p className="text-sm font-black text-amber-900">Tüm soruları doğru çözdün! +{bonusPoints} XP {FULL_CORRECT_BONUS_LABEL}</p>
                                <p className="text-[11px] font-bold text-amber-700">Soru puanı: {scoreEvent.points} XP + Tam çözüm bonusu: {bonusPoints} XP</p>
                            </div>
                        </div>
                    )}
                    <CardContent className="p-4 sm:p-5 pt-2 grid grid-cols-2 md:grid-cols-4 gap-3">
                        <div className="flex flex-col items-center justify-center p-3 bg-amber-50 border-2 border-amber-200 rounded-2xl">
                            <span className="text-2xl sm:text-3xl font-black text-amber-600 tabular-nums">{totalPoints}</span>
                            <span className="text-xs font-bold text-amber-800">Toplam Puan</span>
                        </div>
                         <div className="flex flex-col items-center justify-center p-3 bg-emerald-50 border-2 border-emerald-200 rounded-2xl">
                            <span className="text-2xl sm:text-3xl font-black text-emerald-600 tabular-nums">{correctCount}</span>
                            <span className="text-xs font-bold text-emerald-800">Doğru</span>
                        </div>
                         <div className="flex flex-col items-center justify-center p-3 bg-rose-50 border-2 border-rose-200 rounded-2xl">
                            <span className="text-2xl sm:text-3xl font-black text-rose-600 tabular-nums">{questions.length - correctCount}</span>
                            <span className="text-xs font-bold text-rose-800">Yanlış</span>
                        </div>
                        <div className="flex flex-col items-center justify-center p-3 bg-sky-50 border-2 border-sky-200 rounded-2xl">
                            <span className="text-2xl sm:text-3xl font-black text-sky-700 tabular-nums">{questions.length}</span>
                            <span className="text-xs font-bold text-sky-900">Toplam Soru</span>
                        </div>
                    </CardContent>
                </Card>

                <div className="space-y-4">
                    {questions.map((q, index) => (
                        <ResultCard key={q.id} question={q} studentAnswer={studentAnswers[index]} index={index} />
                    ))}
                </div>
            </div>
        </div>
    );
}

export default function Page() {
    return (
        <Suspense fallback={<div className="flex h-[100dvh] items-center justify-center bg-[#f2f7ff]"><Loader2 className="h-10 w-10 animate-spin text-violet-500" /></div>}>
            <ExamResultsPage />
        </Suspense>
    );
}
