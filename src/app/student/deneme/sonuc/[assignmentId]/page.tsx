'use client';

import { useState, Suspense } from 'react';
import { useParams } from 'next/navigation';
import { getExamResultDetails, type ExamResultDetails } from './actions';
import type { Question } from '@/lib/types';
import { useAuth } from '@/context/auth-context';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { Loader2, ArrowLeft, CheckCircle2, XCircle, AlertTriangle, Award, Trophy, Medal, ChevronDown, RotateCcw } from 'lucide-react';
import { useCachedAction } from '@/hooks/use-cached-action';
import Link from 'next/link';
import { cn } from '@/lib/utils';
import { SkillQuestionStimulus } from '@/components/skill-question-stimulus';
import { UserAvatar } from '@/components/user-avatar';
import { FULL_CORRECT_BONUS_LABEL, calculateDenemeScore, isQuestionAnswerCorrect, getQuestionPointValue } from '@/lib/deneme-scoring';

function getAnswerText(answer: any) {
    if (typeof answer === 'boolean') {
        return answer ? 'Doğru' : 'Yanlış';
    }
    return answer || 'Boş';
}

function ResultCard({
    question,
    studentAnswer,
    index,
    isExpanded,
    onToggle,
}: {
    question: Question;
    studentAnswer: string | boolean | null;
    index: number;
    isExpanded: boolean;
    onToggle: () => void;
}) {
    const isCorrect = isQuestionAnswerCorrect(question, studentAnswer);
    const pointValue = getQuestionPointValue(question);

    return (
        <Card className={cn(
            "w-full overflow-hidden rounded-3xl border-2 border-b-[4px] bg-white shadow-sm transition-colors",
            isCorrect ? 'border-emerald-300 border-b-emerald-400' : 'border-rose-300 border-b-rose-400'
        )}>
            <button
                type="button"
                onClick={onToggle}
                aria-expanded={isExpanded}
                className="w-full touch-manipulation p-4 text-left transition-colors hover:bg-slate-50/80 sm:p-5"
            >
                <span className="flex min-w-0 items-start gap-2.5">
                    <span className={cn(
                        "flex h-7 w-7 shrink-0 items-center justify-center rounded-lg text-xs font-black",
                        isCorrect ? "bg-emerald-100 text-emerald-700" : "bg-rose-100 text-rose-700"
                    )}>
                        {index + 1}
                    </span>
                    <span className="min-w-0 flex-1">
                        <span className="block break-words text-sm font-extrabold leading-snug text-slate-900 sm:text-base">
                            {question.text}
                        </span>
                        <span className="mt-2 flex flex-wrap items-center gap-1.5">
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
                            <span className={cn(
                                "inline-flex items-center gap-1 rounded-lg border px-2 py-0.5 text-[10px] font-black",
                                isExpanded
                                    ? "border-violet-200 bg-violet-50 text-violet-700"
                                    : "border-sky-200 bg-sky-50 text-sky-700"
                            )}>
                                {isExpanded ? 'Çözümü Kapat' : 'Çözümü Gör'}
                                <ChevronDown className={cn('h-3.5 w-3.5 transition-transform', isExpanded && 'rotate-180')} />
                            </span>
                        </span>
                    </span>
                    {isCorrect
                        ? <CheckCircle2 className="mt-0.5 h-5 w-5 shrink-0 text-emerald-600" />
                        : <XCircle className="mt-0.5 h-5 w-5 shrink-0 text-rose-600" />}
                </span>
            </button>

            {isExpanded && (
                <div className="space-y-2.5 border-t border-slate-100 p-4 pt-3 sm:p-5 sm:pt-3">
                    <SkillQuestionStimulus question={question} className="mb-3" />
                    <div className={cn("rounded-2xl border p-3", isCorrect ? "border-emerald-200 bg-emerald-50 text-emerald-950" : "border-rose-200 bg-rose-50 text-rose-950")}>
                        <p className="text-[11px] font-extrabold uppercase tracking-wider opacity-75">Senin Cevabın</p>
                        <div className="mt-1 flex min-w-0 items-start gap-2">
                            {isCorrect ? <CheckCircle2 className="mt-0.5 h-5 w-5 shrink-0 text-emerald-600" /> : <XCircle className="mt-0.5 h-5 w-5 shrink-0 text-rose-600" />}
                            <p className="min-w-0 flex-1 break-words text-sm font-bold sm:text-base">{getAnswerText(studentAnswer)}</p>
                        </div>
                    </div>
                    {!isCorrect && (
                        <div className="rounded-2xl border border-slate-200 bg-slate-50 p-3 text-slate-900">
                            <p className="text-[11px] font-extrabold uppercase tracking-wider text-slate-500">Doğru Cevap</p>
                            <p className="mt-1 break-words text-sm font-bold text-emerald-700 sm:text-base">{getAnswerText(question.correctAnswer ?? (question.isTrue ? 'Doğru' : 'Yanlış'))}</p>
                        </div>
                    )}
                    {question.explanation && (
                        <div className="rounded-2xl border border-indigo-200 bg-indigo-50/70 p-3 text-slate-900">
                            <p className="text-[11px] font-extrabold uppercase tracking-wider text-indigo-600">Çözüm / Açıklama</p>
                            <p className="mt-1 whitespace-pre-wrap break-words text-sm font-semibold leading-relaxed text-slate-700">{question.explanation}</p>
                        </div>
                    )}
                </div>
            )}
        </Card>
    );
}

function ExamResultsPage() {
    const { user, loading: authLoading } = useAuth();
    const params = useParams();

    const assignmentId = params.assignmentId as string;

    const { data: details, error, isLoading: isFetching, isRefreshing, refresh } = useCachedAction<ExamResultDetails>({
        cacheKey: user?.uid && assignmentId ? `student-exam-result:${user.uid}:${assignmentId}` : null,
        enabled: Boolean(user?.uid && assignmentId) && !authLoading,
        fetcher: () => getExamResultDetails(assignmentId, user!.uid),
    });
    const isLoading = authLoading || isFetching;
    const [expandedQuestions, setExpandedQuestions] = useState<Set<number>>(new Set());

    const toggleQuestion = (index: number) => {
        setExpandedQuestions(prev => {
            const next = new Set(prev);
            if (next.has(index)) next.delete(index);
            else next.add(index);
            return next;
        });
    };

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

    const { assignment, questions, studentAnswers, scoreEvent, bonusPoints = 0, ranking = [], rank, totalParticipants = 0 } = details;
    const calculated = calculateDenemeScore(questions, studentAnswers);
    const correctCount = calculated.correctCount;
    const totalPoints = (Number(scoreEvent.points) || 0) + (Number(bonusPoints) || 0);
    const participantCount = totalParticipants || ranking.length;
    const allExpanded = questions.length > 0 && expandedQuestions.size >= questions.length;
    const expandAll = () => setExpandedQuestions(new Set(questions.map((_, index) => index)));
    const collapseAll = () => setExpandedQuestions(new Set());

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

                {ranking.length > 0 && (
                    <Card className="mb-6 bg-white border-2 border-amber-200/90 border-b-[5px] border-b-amber-300/80 rounded-3xl shadow-sm">
                        <CardHeader className="p-4 sm:p-5 pb-3">
                            <div className="flex flex-wrap items-center justify-between gap-2">
                                <CardTitle className="flex items-center gap-2 font-headline font-black text-slate-900">
                                    <span className="flex h-8 w-8 items-center justify-center rounded-xl bg-amber-100 text-amber-600">
                                        <Trophy className="h-4 w-4" />
                                    </span>
                                    Sıralama
                                </CardTitle>
                                {typeof rank === 'number' && participantCount > 0 && (
                                    <span className="inline-flex items-center gap-1.5 rounded-xl border-2 border-amber-200 bg-amber-50 px-3 py-1.5 text-xs font-black text-amber-800 tabular-nums">
                                        Sıralaman: #{rank} / {participantCount}
                                    </span>
                                )}
                            </div>
                        </CardHeader>
                        <CardContent className="p-4 sm:p-5 pt-0">
                            <div className="space-y-2">
                                {ranking.map((entry) => (
                                    <div
                                        key={entry.userId}
                                        className={cn(
                                            "flex items-center gap-2.5 rounded-2xl border-2 px-2.5 py-2 sm:gap-3 sm:px-3",
                                            entry.isCurrentUser
                                                ? "border-violet-300 bg-violet-50"
                                                : "border-slate-200 bg-slate-50/70"
                                        )}
                                    >
                                        <span className="flex h-8 w-8 shrink-0 items-center justify-center rounded-xl border border-slate-200 bg-white text-xs font-black text-slate-600 tabular-nums">
                                            {entry.rank === 1 ? <Medal className="h-4 w-4 text-amber-500" /> :
                                                entry.rank === 2 ? <Medal className="h-4 w-4 text-slate-400" /> :
                                                    entry.rank === 3 ? <Medal className="h-4 w-4 text-orange-500" /> :
                                                        entry.rank}
                                        </span>
                                        <UserAvatar user={entry} className="h-8 w-8 border border-slate-200 shrink-0" />
                                        <div className="min-w-0 flex-1">
                                            <div className="flex items-center gap-1.5">
                                                <span className="truncate text-xs font-black text-slate-900 sm:text-sm">{entry.displayName}</span>
                                                {entry.isCurrentUser && (
                                                    <span className="shrink-0 rounded-md bg-violet-600 px-1.5 py-0.5 text-[9px] font-black text-white">SEN</span>
                                                )}
                                            </div>
                                            {typeof entry.correctCount === 'number' && typeof entry.totalCount === 'number' && (
                                                <p className="text-[10px] font-bold text-slate-500">{entry.correctCount}/{entry.totalCount} doğru</p>
                                            )}
                                        </div>
                                        <span className="shrink-0 text-xs font-black text-violet-600 tabular-nums sm:text-sm">{entry.totalPoints} XP</span>
                                    </div>
                                ))}
                            </div>
                        </CardContent>
                    </Card>
                )}

                <div className="mb-3 flex flex-wrap items-center justify-between gap-2">
                    <h2 className="flex items-center gap-2 font-headline text-lg font-black text-slate-900">
                        Sorular ve Çözümler
                        <span className="rounded-lg border border-slate-200 bg-white px-2 py-0.5 text-[11px] font-black text-slate-600 tabular-nums">
                            {questions.length}
                        </span>
                    </h2>
                    <div className="flex items-center gap-2">
                        <Button
                            type="button"
                            variant="outline"
                            size="sm"
                            onClick={() => void refresh()}
                            disabled={isRefreshing}
                            className="h-9 rounded-xl border-2 border-slate-200 bg-white text-[11px] font-black text-slate-700 hover:bg-slate-50"
                        >
                            <RotateCcw className={cn('mr-1.5 h-3.5 w-3.5', isRefreshing && 'animate-spin')} /> Yenile
                        </Button>
                        <Button
                            type="button"
                            variant="outline"
                            size="sm"
                            onClick={allExpanded ? collapseAll : expandAll}
                            className="h-9 rounded-xl border-2 border-slate-200 bg-white text-[11px] font-black text-slate-700 hover:bg-slate-50"
                        >
                            {allExpanded ? 'Tümünü Kapat' : 'Tümünü Aç'}
                        </Button>
                    </div>
                </div>

                <div className="space-y-3">
                    {questions.map((q, index) => (
                        <ResultCard
                            key={q.id}
                            question={q}
                            studentAnswer={studentAnswers[index]}
                            index={index}
                            isExpanded={expandedQuestions.has(index)}
                            onToggle={() => toggleQuestion(index)}
                        />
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
