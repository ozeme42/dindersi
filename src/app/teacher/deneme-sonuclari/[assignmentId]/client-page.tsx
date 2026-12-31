'use client';

import { useMemo, useState } from 'react';
import { useParams } from 'next/navigation';
import Link from 'next/link';
import { format, isValid } from 'date-fns';
import { tr } from 'date-fns/locale';
import {
    AlertTriangle,
    Award,
    BarChart3,
    BookOpen,
    CheckCircle2,
    ChevronDown,
    Clock,
    Download,
    FilePenLine,
    GraduationCap,
    ListChecks,
    Loader2,
    Medal,
    RotateCcw,
    Search,
    Sparkles,
    TrendingUp,
    Trophy,
    Users,
    X,
    XCircle,
} from 'lucide-react';
import { TeacherShell } from '@/components/teacher-shell';
import { Button } from '@/components/ui/button';
import { Badge } from '@/components/ui/badge';
import { Input } from '@/components/ui/input';
import { Card, CardContent } from '@/components/ui/card';
import {
    Dialog,
    DialogContent,
    DialogDescription,
    DialogHeader,
    DialogTitle,
} from '@/components/ui/dialog';
import { UserAvatar } from '@/components/user-avatar';
import { SkillQuestionStimulus } from '@/components/skill-question-stimulus';
import { cn } from '@/lib/utils';
import type { Question } from '@/lib/types';
import { getQuestionPointValue, isQuestionAnswerCorrect } from '@/lib/deneme-scoring';
import {
    getTeacherExamResultsDetail,
    type ExamQuestionStat,
    type ExamResultStudentRow,
    type TeacherExamResultsDetail,
} from '../actions';
import { useCachedAction } from '@/hooks/use-cached-action';
import { ProAnalysisPanel } from './pro-analysis-panel';

type StudentFilter = 'all' | 'attended' | 'absent';
type QuestionFilter = 'all' | 'low' | 'high';
type QuestionSort = 'index' | 'lowest' | 'highest';

function formatDateTime(value: string | null | undefined): string {
    if (!value) return '—';
    const date = new Date(value);
    if (!isValid(date)) return '—';
    return format(date, 'd MMM yyyy, HH:mm', { locale: tr });
}

function formatAnswer(answer: unknown): string {
    if (typeof answer === 'boolean') return answer ? 'Doğru' : 'Yanlış';
    if (answer === null || answer === undefined || String(answer).trim() === '') return 'Boş';
    const text = String(answer).trim();
    if (text.toLowerCase() === 'true') return 'Doğru';
    if (text.toLowerCase() === 'false') return 'Yanlış';
    return text;
}

function getCorrectAnswerText(question: Question): string {
    if (question.type === 'Doğru/Yanlış') {
        if (typeof question.isTrue === 'boolean') return question.isTrue ? 'Doğru' : 'Yanlış';
    }
    return formatAnswer(question.correctAnswer ?? '');
}

function isBlankAnswer(answer: unknown): boolean {
    return answer === null || answer === undefined || String(answer).trim() === '';
}

function successTone(rate: number | null) {
    if (rate === null) return 'border-slate-200 bg-slate-50 text-slate-500';
    if (rate >= 75) return 'border-emerald-200 bg-emerald-50 text-emerald-700';
    if (rate >= 50) return 'border-amber-200 bg-amber-50 text-amber-700';
    return 'border-rose-200 bg-rose-50 text-rose-700';
}

function successBarColor(rate: number | null) {
    if (rate === null) return 'bg-slate-400';
    if (rate >= 75) return 'bg-emerald-500';
    if (rate >= 50) return 'bg-amber-500';
    return 'bg-rose-500';
}

function SummaryStat({
    icon,
    label,
    value,
    hint,
    iconClass,
}: {
    icon: React.ReactNode;
    label: string;
    value: React.ReactNode;
    hint: string;
    iconClass: string;
}) {
    return (
        <div className="flex min-w-0 flex-col gap-2 rounded-2xl border border-white/80 bg-white/85 p-3.5 shadow-sm backdrop-blur-sm">
            <div className="flex items-start justify-between gap-2">
                <p className="text-[10px] font-black uppercase tracking-[0.12em] text-slate-500">{label}</p>
                <span className={cn('flex h-8 w-8 shrink-0 items-center justify-center rounded-xl border', iconClass)}>
                    {icon}
                </span>
            </div>
            <div>
                <p className="text-xl font-black leading-none tracking-tight text-slate-900 tabular-nums sm:text-2xl">{value}</p>
                <p className="mt-1.5 truncate text-[11px] font-semibold text-slate-500">{hint}</p>
            </div>
        </div>
    );
}

function StudentAnswerReview({
    student,
    questions,
}: {
    student: ExamResultStudentRow;
    questions: Question[];
}) {
    return (
        <div className="space-y-3">
            {questions.map((question, index) => {
                const answer = student.answers[index];
                const isCorrect = isQuestionAnswerCorrect(question, answer);
                const blank = isBlankAnswer(answer);
                const pointValue = getQuestionPointValue(question);
                const options = Array.isArray(question.options) ? question.options : [];
                const isTrueFalse = question.type === 'Doğru/Yanlış';
                const optionValues = options.length > 0 ? options : (isTrueFalse ? ['Doğru', 'Yanlış'] : []);
                const studentComparable = formatAnswer(answer);
                const correctComparable = getCorrectAnswerText(question);

                return (
                    <div
                        key={question.id || index}
                        className={cn(
                            'overflow-hidden rounded-2xl border-2 border-b-4 bg-white',
                            isCorrect ? 'border-emerald-200 border-b-emerald-300' : 'border-rose-200 border-b-rose-300'
                        )}
                    >
                        <div className="flex items-start gap-2.5 p-3.5 sm:p-4">
                            <span
                                className={cn(
                                    'flex h-7 w-7 shrink-0 items-center justify-center rounded-lg text-xs font-black',
                                    isCorrect ? 'bg-emerald-100 text-emerald-700' : 'bg-rose-100 text-rose-700'
                                )}
                            >
                                {index + 1}
                            </span>
                            <div className="min-w-0 flex-1">
                                <div className="flex flex-wrap items-center gap-1.5">
                                    <span className={cn(
                                        'rounded-lg border px-2 py-0.5 text-[10px] font-black',
                                        isCorrect ? 'border-emerald-200 bg-emerald-50 text-emerald-700' : 'border-rose-200 bg-rose-50 text-rose-700'
                                    )}>
                                        {isCorrect ? `Doğru +${pointValue} XP` : blank ? 'Boş' : `Yanlış / ${pointValue} XP`}
                                    </span>
                                    {question.difficulty && (
                                        <span className="rounded-lg border border-slate-200 bg-slate-50 px-2 py-0.5 text-[10px] font-black text-slate-500">
                                            {question.difficulty}
                                        </span>
                                    )}
                                    {question.skillArea && (
                                        <span className="rounded-lg border border-violet-200 bg-violet-50 px-2 py-0.5 text-[10px] font-black text-violet-700">
                                            {question.skillArea}
                                        </span>
                                    )}
                                </div>
                                <p className="mt-1.5 break-words text-sm font-extrabold leading-snug text-slate-900">
                                    {question.text}
                                </p>
                            </div>
                            {isCorrect
                                ? <CheckCircle2 className="mt-0.5 h-5 w-5 shrink-0 text-emerald-600" />
                                : <XCircle className="mt-0.5 h-5 w-5 shrink-0 text-rose-600" />}
                        </div>

                        <div className="space-y-2.5 border-t border-slate-100 p-3.5 pt-3 sm:p-4 sm:pt-3">
                            <SkillQuestionStimulus question={question} className="mb-2" />

                            {optionValues.length > 0 && (
                                <div className="space-y-1.5">
                                    {optionValues.map((option, optionIndex) => {
                                        const isSelected = !blank && studentComparable === formatAnswer(option);
                                        const isRightOption = correctComparable === formatAnswer(option);
                                        return (
                                            <div
                                                key={`${option}-${optionIndex}`}
                                                className={cn(
                                                    'flex items-start gap-2 rounded-xl border px-3 py-2 text-xs font-bold',
                                                    isRightOption
                                                        ? 'border-emerald-200 bg-emerald-50 text-emerald-900'
                                                        : isSelected
                                                            ? 'border-rose-300 bg-rose-50 text-rose-900'
                                                            : 'border-slate-200 bg-slate-50/70 text-slate-600'
                                                )}
                                            >
                                                <span className="mt-0.5 flex h-5 w-5 shrink-0 items-center justify-center rounded-md border border-current/20 bg-white text-[10px] font-black">
                                                    {String.fromCharCode(65 + optionIndex)}
                                                </span>
                                                <span className="min-w-0 flex-1 break-words">{option}</span>
                                                <span className="flex shrink-0 flex-wrap items-center gap-1">
                                                    {isSelected && (
                                                        <span className="rounded-md bg-slate-900 px-1.5 py-0.5 text-[9px] font-black text-white">
                                                            Öğrenci
                                                        </span>
                                                    )}
                                                    {isRightOption && (
                                                        <span className="rounded-md bg-emerald-600 px-1.5 py-0.5 text-[9px] font-black text-white">
                                                            Doğru
                                                        </span>
                                                    )}
                                                </span>
                                            </div>
                                        );
                                    })}
                                </div>
                            )}

                            <div className="grid gap-2 sm:grid-cols-2">
                                <div className={cn(
                                    'rounded-xl border p-2.5',
                                    isCorrect ? 'border-emerald-200 bg-emerald-50' : 'border-rose-200 bg-rose-50'
                                )}>
                                    <p className="text-[10px] font-black uppercase tracking-wider opacity-70">Öğrenci Cevabı</p>
                                    <p className="mt-0.5 break-words text-sm font-black">{formatAnswer(answer)}</p>
                                </div>
                                {!isCorrect && (
                                    <div className="rounded-xl border border-emerald-200 bg-emerald-50 p-2.5">
                                        <p className="text-[10px] font-black uppercase tracking-wider text-emerald-700">Doğru Cevap</p>
                                        <p className="mt-0.5 break-words text-sm font-black text-emerald-900">{correctComparable}</p>
                                    </div>
                                )}
                            </div>

                            {question.explanation && (
                                <div className="rounded-xl border border-indigo-200 bg-indigo-50/70 p-2.5">
                                    <p className="text-[10px] font-black uppercase tracking-wider text-indigo-600">Çözüm / Açıklama</p>
                                    <p className="mt-1 whitespace-pre-wrap break-words text-xs font-semibold leading-relaxed text-slate-700">
                                        {question.explanation}
                                    </p>
                                </div>
                            )}
                        </div>
                    </div>
                );
            })}
        </div>
    );
}

export function ExamResultsDetailClientPage() {
    const params = useParams();
    const assignmentId = params.assignmentId as string;

    const { data: details, error, isLoading, isRefreshing, refresh } = useCachedAction<TeacherExamResultsDetail>({
        cacheKey: assignmentId ? `teacher-exam-detail:${assignmentId}` : 'teacher-exam-detail:missing',
        fetcher: () => assignmentId
            ? getTeacherExamResultsDetail(assignmentId)
            : Promise.resolve({ success: false, error: 'Deneme sınavı kimliği bulunamadı.' }),
    });
    const [activeTab, setActiveTab] = useState<'analysis' | 'students' | 'questions'>('analysis');
    const [studentSearch, setStudentSearch] = useState('');
    const [studentFilter, setStudentFilter] = useState<StudentFilter>('all');
    const [selectedStudent, setSelectedStudent] = useState<ExamResultStudentRow | null>(null);
    const [questionFilter, setQuestionFilter] = useState<QuestionFilter>('all');
    const [questionSort, setQuestionSort] = useState<QuestionSort>('index');
    const [expandedQuestions, setExpandedQuestions] = useState<Set<number>>(new Set());

    const students = details?.students || [];
    const questionStats = details?.questionStats || [];
    const questions = details?.questions || [];

    const attendedCount = useMemo(() => students.filter(student => student.attended).length, [students]);
    const absentCount = students.length - attendedCount;

    const filteredStudents = useMemo(() => {
        const query = studentSearch.trim().toLocaleLowerCase('tr');
        return students.filter(student => {
            if (studentFilter === 'attended' && !student.attended) return false;
            if (studentFilter === 'absent' && student.attended) return false;
            if (!query) return true;
            const haystack = [student.displayName, student.username || '', student.class || '']
                .join(' ')
                .toLocaleLowerCase('tr');
            return haystack.includes(query);
        });
    }, [students, studentFilter, studentSearch]);

    const visibleQuestionStats = useMemo(() => {
        const filtered = questionStats.filter(stat => {
            if (questionFilter === 'low') return stat.successRate !== null && stat.successRate < 50;
            if (questionFilter === 'high') return stat.successRate !== null && stat.successRate >= 75;
            return true;
        });
        return [...filtered].sort((a, b) => {
            if (questionSort === 'lowest') {
                const aRate = a.successRate ?? 101;
                const bRate = b.successRate ?? 101;
                if (aRate !== bRate) return aRate - bRate;
                return a.index - b.index;
            }
            if (questionSort === 'highest') {
                const aRate = a.successRate ?? -1;
                const bRate = b.successRate ?? -1;
                if (aRate !== bRate) return bRate - aRate;
                return a.index - b.index;
            }
            return a.index - b.index;
        });
    }, [questionStats, questionFilter, questionSort]);

    const toggleQuestion = (index: number) => {
        setExpandedQuestions(prev => {
            const next = new Set(prev);
            if (next.has(index)) next.delete(index);
            else next.add(index);
            return next;
        });
    };

    const handleExportCsv = () => {
        if (!details) return;
        const header = [
            'Sıra',
            'Öğrenci',
            'Kullanıcı Adı',
            'Sınıf',
            'Durum',
            'Doğru',
            'Yanlış',
            'Boş',
            'Toplam Soru',
            'Başarı %',
            'Puan',
            'Tam Çözüm Bonusu',
            'Sınav Tarihi',
        ];
        const rows = details.students.map(student => [
            student.rank ?? '',
            student.displayName,
            student.username || '',
            student.class || '',
            student.attended ? (student.isLateSubmission ? 'Katıldı (Geç)' : 'Katıldı') : 'Girmedi',
            student.correctCount ?? '',
            student.wrongCount ?? '',
            student.blankCount ?? '',
            student.totalCount,
            student.successRate !== null ? `%${student.successRate}` : '',
            student.attended ? student.totalPoints : '',
            student.fullBonus || '',
            student.timestamp ? formatDateTime(student.timestamp) : '',
        ]);
        const escapeCell = (value: unknown) => `"${String(value ?? '').replace(/"/g, '""')}"`;
        const csvContent = '\uFEFF'
            + [header, ...rows]
                .map(row => row.map(escapeCell).join(';'))
                .join('\r\n');
        const blob = new Blob([csvContent], { type: 'text/csv;charset=utf-8;' });
        const url = URL.createObjectURL(blob);
        const link = document.createElement('a');
        const safeTitle = (details.assignment.title || 'deneme').replace(/[\\/:*?"<>|]+/g, '-').trim();
        link.href = url;
        link.download = `${safeTitle}-sonuclari.csv`;
        document.body.appendChild(link);
        link.click();
        document.body.removeChild(link);
        URL.revokeObjectURL(url);
    };

    if (isLoading) {
        return (
            <TeacherShell
                title="Deneme Sonuçları"
                subtitle="Deneme sonuçları yükleniyor..."
                backHref="/teacher/deneme-sonuclari"
                backLabel="Deneme Sonuçları"
                icon={<BarChart3 className="h-5 w-5 text-white" />}
            >
                <div className="flex flex-col items-center justify-center gap-4 rounded-3xl border border-slate-200/80 bg-white/80 py-24">
                    <Loader2 className="h-10 w-10 animate-spin text-indigo-600" />
                    <p className="text-sm font-bold text-slate-500">Deneme sonuçları hazırlanıyor...</p>
                </div>
            </TeacherShell>
        );
    }

    if (error || !details) {
        return (
            <TeacherShell
                title="Deneme Sonuçları"
                subtitle="Sonuçlar görüntülenemedi"
                backHref="/teacher/deneme-sonuclari"
                backLabel="Deneme Sonuçları"
                icon={<BarChart3 className="h-5 w-5 text-white" />}
            >
                <div className="mx-auto flex max-w-lg flex-col items-center justify-center gap-4 rounded-3xl border-2 border-rose-200 bg-white px-6 py-16 text-center shadow-sm">
                    <span className="flex h-14 w-14 items-center justify-center rounded-2xl bg-rose-50 text-rose-500">
                        <AlertTriangle className="h-7 w-7" />
                    </span>
                    <div>
                        <p className="text-base font-black text-slate-800">Sonuçlar Yüklenemedi</p>
                        <p className="mt-1 text-sm font-medium text-slate-500">{error || 'Bir hata oluştu.'}</p>
                    </div>
                    <div className="flex flex-wrap items-center justify-center gap-2">
                        <Button
                            type="button"
                            onClick={() => void refresh()}
                            className="h-11 rounded-xl bg-gradient-to-r from-indigo-500 to-violet-600 px-5 text-xs font-bold text-white"
                        >
                            <RotateCcw className="mr-1.5 h-4 w-4" /> Tekrar Dene
                        </Button>
                        <Button asChild variant="outline" className="h-11 rounded-xl border-slate-200 bg-white px-5 text-xs font-bold text-slate-700">
                            <Link href="/teacher/deneme-sonuclari">Deneme Sonuçlarına Dön</Link>
                        </Button>
                    </div>
                </div>
            </TeacherShell>
        );
    }

    const { assignment, summary } = details;
    const targetCount = Math.max(summary.assignedCount, summary.participantCount);
    const allVisibleExpanded = visibleQuestionStats.length > 0
        && visibleQuestionStats.every(stat => expandedQuestions.has(stat.index));

    const expandAllQuestions = () => {
        setExpandedQuestions(new Set(visibleQuestionStats.map(stat => stat.index)));
    };
    const collapseAllQuestions = () => {
        setExpandedQuestions(new Set());
    };

    return (
        <TeacherShell
            title={assignment.title || 'Deneme'}
            subtitle={`${assignment.className || 'Tüm Sınıflar'} • ${assignment.courseName || 'Genel'} • ${summary.totalQuestions} Soru`}
            badge={`%${summary.participationRate} Katılım`}
            icon={<BarChart3 className="h-5 w-5 text-white" />}
            backHref="/teacher/deneme-sonuclari"
            backLabel="Deneme Sonuçları"
            maxWidthClass="max-w-7xl"
            rightActions={
                <div className="flex flex-wrap items-center gap-2">
                    <Button
                        type="button"
                        variant="outline"
                        onClick={() => void refresh()}
                        disabled={isRefreshing}
                        className="h-11 touch-manipulation rounded-xl border-slate-200 bg-white px-4 font-bold text-slate-700 hover:bg-slate-50 cursor-pointer"
                    >
                        <RotateCcw className={cn('mr-1.5 h-4 w-4', isRefreshing && 'animate-spin')} /> Yenile
                    </Button>
                    <Button
                        type="button"
                        variant="outline"
                        onClick={handleExportCsv}
                        disabled={students.length === 0}
                        className="h-11 touch-manipulation rounded-xl border-indigo-200 bg-white px-4 font-bold text-indigo-700 hover:bg-indigo-50 cursor-pointer"
                    >
                        <Download className="mr-1.5 h-4 w-4" /> CSV indir
                    </Button>
                    <Button
                        asChild
                        variant="outline"
                        className="h-11 touch-manipulation rounded-xl border-slate-200 bg-white px-4 font-bold text-slate-700 hover:bg-slate-50 cursor-pointer"
                    >
                        <Link href={`/teacher/exam-questions?tab=create&edit=${assignment.id}`}>
                            <FilePenLine className="mr-1.5 h-4 w-4" /> Denemeyi Düzenle
                        </Link>
                    </Button>
                </div>
            }
        >
            <div className="space-y-5">
                <section className="relative overflow-hidden rounded-3xl border border-indigo-200/70 bg-gradient-to-br from-white via-sky-50/60 to-indigo-50/70 p-4 shadow-[0_18px_45px_-28px_rgba(79,70,229,0.45)] sm:p-5">
                    <span
                        aria-hidden
                        className="pointer-events-none absolute inset-x-0 top-0 h-1.5 bg-gradient-to-r from-sky-500 via-indigo-500 to-violet-500"
                    />
                    <div
                        aria-hidden
                        className="pointer-events-none absolute -right-16 -top-20 h-56 w-56 rounded-full bg-indigo-200/35 blur-3xl"
                    />
                    <div className="relative flex flex-wrap items-center justify-between gap-3">
                        <div className="flex min-w-0 items-center gap-3">
                            <span className="flex h-12 w-12 shrink-0 items-center justify-center rounded-2xl bg-gradient-to-br from-sky-500 via-indigo-600 to-violet-600 text-white shadow-lg shadow-indigo-500/25 ring-1 ring-white/30">
                                <Trophy className="h-6 w-6" />
                            </span>
                            <div className="min-w-0">
                                <h2 className="break-words font-headline text-lg font-black tracking-tight text-slate-900 sm:text-xl">
                                    {assignment.title}
                                </h2>
                                <p className="mt-0.5 flex flex-wrap items-center gap-1.5 text-xs font-semibold text-slate-500">
                                    {assignment.className && (
                                        <span className="inline-flex items-center gap-1 rounded-lg bg-white/80 px-2 py-0.5">
                                            <GraduationCap className="h-3 w-3 text-indigo-500" /> {assignment.className}
                                        </span>
                                    )}
                                    {assignment.courseName && (
                                        <span className="inline-flex items-center gap-1 rounded-lg bg-white/80 px-2 py-0.5">
                                            <BookOpen className="h-3 w-3 text-violet-500" /> {assignment.courseName}
                                        </span>
                                    )}
                                    {assignment.unitName && (
                                        <span className="inline-flex items-center gap-1 rounded-lg bg-white/80 px-2 py-0.5">
                                            {assignment.unitName}
                                        </span>
                                    )}
                                    {assignment.duration ? (
                                        <span className="inline-flex items-center gap-1 rounded-lg bg-white/80 px-2 py-0.5">
                                            <Clock className="h-3 w-3 text-emerald-500" /> {assignment.duration} dk
                                        </span>
                                    ) : null}
                                </p>
                            </div>
                        </div>
                        <div className="flex flex-wrap items-center gap-2">
                            {assignment.isAutoExam && (
                                <Badge className="rounded-xl border border-violet-200 bg-white px-3 py-1.5 text-xs font-black text-violet-700">
                                    <Sparkles className="mr-1.5 h-3.5 w-3.5 text-amber-500" /> Otomatik Deneme
                                </Badge>
                            )}
                            <Badge className="rounded-xl border border-slate-200 bg-white px-3 py-1.5 text-xs font-black text-slate-600">
                                <Clock className="mr-1.5 h-3.5 w-3.5 text-indigo-500" />
                                Son çözüm: {formatDateTime(summary.lastAttemptAt)}
                            </Badge>
                        </div>
                    </div>

                    <div className="relative mt-4 grid grid-cols-2 gap-2.5 sm:grid-cols-3 lg:grid-cols-5">
                        <SummaryStat
                            icon={<Users className="h-4 w-4" />}
                            label="Katılım"
                            value={(
                                <span>
                                    {summary.participantCount}
                                    <span className="text-sm font-bold text-slate-400">
                                        /{targetCount || summary.participantCount}
                                    </span>
                                </span>
                            )}
                            hint={`%${summary.participationRate} katılım oranı`}
                            iconClass="border-indigo-200 bg-indigo-50 text-indigo-700"
                        />
                        <SummaryStat
                            icon={<TrendingUp className="h-4 w-4" />}
                            label="Ortalama Puan"
                            value={summary.participantCount > 0 ? summary.averagePoints : '—'}
                            hint={summary.averageCorrectCount !== null
                                ? `Ort. ${summary.averageCorrectCount} doğru`
                                : 'Soru puanı ortalaması'}
                            iconClass="border-sky-200 bg-sky-50 text-sky-700"
                        />
                        <SummaryStat
                            icon={<Trophy className="h-4 w-4" />}
                            label="En Yüksek"
                            value={summary.participantCount > 0 ? summary.maxPoints : '—'}
                            hint="Tek denemede en yüksek XP"
                            iconClass="border-amber-200 bg-amber-50 text-amber-700"
                        />
                        <SummaryStat
                            icon={<BarChart3 className="h-4 w-4" />}
                            label="Ortalama Başarı"
                            value={summary.averageSuccessRate !== null ? `%${summary.averageSuccessRate}` : '—'}
                            hint={`${summary.totalQuestions} soru üzerinden`}
                            iconClass="border-emerald-200 bg-emerald-50 text-emerald-700"
                        />
                        <SummaryStat
                            icon={<Award className="h-4 w-4" />}
                            label="Tam Çözen"
                            value={summary.fullCorrectCount}
                            hint="Tüm soruları doğru yapan"
                            iconClass="border-violet-200 bg-violet-50 text-violet-700"
                        />
                    </div>
                </section>

                <nav className="grid grid-cols-1 gap-2 rounded-3xl border border-slate-200/80 bg-white/90 p-2 shadow-sm backdrop-blur sm:grid-cols-3">
                    <button
                        type="button"
                        onClick={() => setActiveTab('analysis')}
                        aria-current={activeTab === 'analysis' ? 'page' : undefined}
                        className={cn(
                            'flex min-h-[58px] touch-manipulation items-center gap-3 rounded-2xl border-2 px-3.5 py-2.5 text-left transition-all active:translate-y-[1px]',
                            activeTab === 'analysis'
                                ? 'border-amber-300 bg-gradient-to-r from-amber-400 via-orange-500 to-rose-500 text-white shadow-md shadow-orange-500/20'
                                : 'border-transparent bg-slate-50/80 text-slate-700 hover:border-amber-200 hover:bg-amber-50/60'
                        )}
                    >
                        <span className={cn(
                            'flex h-10 w-10 shrink-0 items-center justify-center rounded-xl border',
                            activeTab === 'analysis'
                                ? 'border-white/30 bg-white/15 text-white'
                                : 'border-slate-200 bg-white text-amber-600'
                        )}>
                            <Sparkles className="h-4 w-4" />
                        </span>
                        <span className="min-w-0 flex-1">
                            <span className="flex items-center gap-2">
                                <span className="truncate text-sm font-black">Pro Analiz</span>
                                <span className={cn(
                                    'rounded-lg px-1.5 py-0.5 text-[10px] font-black',
                                    activeTab === 'analysis' ? 'bg-white/20 text-white' : 'bg-white text-amber-700 ring-1 ring-amber-100'
                                )}>
                                    {questionStats.length}
                                </span>
                            </span>
                            <span className={cn('mt-0.5 block truncate text-[11px] font-semibold', activeTab === 'analysis' ? 'text-white/85' : 'text-slate-500')}>
                                Grafikler, dağılımlar ve çıkarımlar
                            </span>
                        </span>
                    </button>
                    <button
                        type="button"
                        onClick={() => setActiveTab('students')}
                        aria-current={activeTab === 'students' ? 'page' : undefined}
                        className={cn(
                            'flex min-h-[58px] touch-manipulation items-center gap-3 rounded-2xl border-2 px-3.5 py-2.5 text-left transition-all active:translate-y-[1px]',
                            activeTab === 'students'
                                ? 'border-indigo-300 bg-gradient-to-r from-indigo-500 via-violet-600 to-fuchsia-600 text-white shadow-md shadow-indigo-500/20'
                                : 'border-transparent bg-slate-50/80 text-slate-700 hover:border-indigo-200 hover:bg-indigo-50/60'
                        )}
                    >
                        <span className={cn(
                            'flex h-10 w-10 shrink-0 items-center justify-center rounded-xl border',
                            activeTab === 'students'
                                ? 'border-white/30 bg-white/15 text-white'
                                : 'border-slate-200 bg-white text-indigo-600'
                        )}>
                            <Users className="h-4 w-4" />
                        </span>
                        <span className="min-w-0 flex-1">
                            <span className="flex items-center gap-2">
                                <span className="truncate text-sm font-black">Öğrenci Sonuçları</span>
                                <span className={cn(
                                    'rounded-lg px-1.5 py-0.5 text-[10px] font-black',
                                    activeTab === 'students' ? 'bg-white/20 text-white' : 'bg-white text-indigo-700 ring-1 ring-indigo-100'
                                )}>
                                    {students.length}
                                </span>
                            </span>
                            <span className={cn('mt-0.5 block truncate text-[11px] font-semibold', activeTab === 'students' ? 'text-white/80' : 'text-slate-500')}>
                                Sıralama, puanlar ve cevap dökümleri
                            </span>
                        </span>
                    </button>
                    <button
                        type="button"
                        onClick={() => setActiveTab('questions')}
                        aria-current={activeTab === 'questions' ? 'page' : undefined}
                        className={cn(
                            'flex min-h-[58px] touch-manipulation items-center gap-3 rounded-2xl border-2 px-3.5 py-2.5 text-left transition-all active:translate-y-[1px]',
                            activeTab === 'questions'
                                ? 'border-emerald-300 bg-gradient-to-r from-emerald-500 via-teal-600 to-cyan-600 text-white shadow-md shadow-emerald-500/20'
                                : 'border-transparent bg-slate-50/80 text-slate-700 hover:border-emerald-200 hover:bg-emerald-50/60'
                        )}
                    >
                        <span className={cn(
                            'flex h-10 w-10 shrink-0 items-center justify-center rounded-xl border',
                            activeTab === 'questions'
                                ? 'border-white/30 bg-white/15 text-white'
                                : 'border-slate-200 bg-white text-emerald-600'
                        )}>
                            <BarChart3 className="h-4 w-4" />
                        </span>
                        <span className="min-w-0 flex-1">
                            <span className="flex items-center gap-2">
                                <span className="truncate text-sm font-black">Soru Analizi</span>
                                <span className={cn(
                                    'rounded-lg px-1.5 py-0.5 text-[10px] font-black',
                                    activeTab === 'questions' ? 'bg-white/20 text-white' : 'bg-white text-emerald-700 ring-1 ring-emerald-100'
                                )}>
                                    {questionStats.length}
                                </span>
                            </span>
                            <span className={cn('mt-0.5 block truncate text-[11px] font-semibold', activeTab === 'questions' ? 'text-white/80' : 'text-slate-500')}>
                                Soru bazlı başarı ve seçenek dağılımı
                            </span>
                        </span>
                    </button>
                </nav>

                {activeTab === 'analysis' ? (
                    <ProAnalysisPanel
                        details={details}
                        onShowStudents={() => setActiveTab('students')}
                        onShowQuestions={() => setActiveTab('questions')}
                        onOpenStudent={student => setSelectedStudent(student)}
                    />
                ) : activeTab === 'students' ? (
                    <section className="space-y-3">
                        <Card className="rounded-3xl border-slate-200/80 bg-white shadow-sm">
                            <CardContent className="space-y-3 p-4 sm:p-5">
                                <div className="flex flex-col gap-3 lg:flex-row lg:items-center lg:justify-between">
                                    <div className="relative w-full lg:max-w-md">
                                        <Search className="pointer-events-none absolute left-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400" />
                                        <Input
                                            placeholder="Öğrenci adı veya sınıf ara..."
                                            value={studentSearch}
                                            onChange={event => setStudentSearch(event.target.value)}
                                            aria-label="Öğrenci ara"
                                            className="h-12 touch-manipulation rounded-2xl border-slate-200 bg-slate-50 pl-10 pr-11 text-sm font-semibold text-slate-900 focus-visible:bg-white focus-visible:ring-2 focus-visible:ring-indigo-200"
                                        />
                                        {studentSearch && (
                                            <button
                                                type="button"
                                                onClick={() => setStudentSearch('')}
                                                aria-label="Aramayı temizle"
                                                className="absolute right-2.5 top-1/2 flex h-8 w-8 -translate-y-1/2 touch-manipulation items-center justify-center rounded-xl text-slate-400 transition-colors hover:bg-slate-200 hover:text-slate-700 cursor-pointer"
                                            >
                                                <X className="h-4 w-4" />
                                            </button>
                                        )}
                                    </div>

                                    <div className="inline-flex flex-wrap items-center gap-1 rounded-2xl border border-slate-200 bg-slate-50 p-1">
                                        {([
                                            { key: 'all', label: `Tümü (${students.length})` },
                                            { key: 'attended', label: `Çözenler (${attendedCount})` },
                                            { key: 'absent', label: `Girmeyenler (${absentCount})` },
                                        ] as { key: StudentFilter; label: string }[]).map(option => (
                                            <button
                                                key={option.key}
                                                type="button"
                                                onClick={() => setStudentFilter(option.key)}
                                                aria-pressed={studentFilter === option.key}
                                                className={cn(
                                                    'inline-flex min-h-[40px] touch-manipulation items-center rounded-xl px-3 text-xs font-black transition-all cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-amber-400',
                                                    studentFilter === option.key
                                                        ? 'bg-indigo-600 text-white shadow-sm'
                                                        : 'text-slate-500 hover:bg-white hover:text-slate-800'
                                                )}
                                            >
                                                {option.label}
                                            </button>
                                        ))}
                                    </div>
                                </div>
                            </CardContent>
                        </Card>

                        {filteredStudents.length === 0 ? (
                            <div className="flex flex-col items-center justify-center gap-3 rounded-3xl border-2 border-dashed border-slate-200 bg-white/80 px-6 py-14 text-center">
                                <span className="flex h-14 w-14 items-center justify-center rounded-2xl bg-slate-50 text-slate-400">
                                    <Users className="h-7 w-7" />
                                </span>
                                <div>
                                    <p className="text-base font-black text-slate-700">
                                        {students.length === 0 ? 'Bu denemeye henüz katılım yok' : 'Bu filtrelerle öğrenci bulunamadı'}
                                    </p>
                                    <p className="mt-1 text-sm font-medium text-slate-500">
                                        {students.length === 0
                                            ? 'Öğrenciler denemeyi çözdükçe sonuçları ve sıralamaları burada listelenir.'
                                            : 'Arama teriminizi veya katılım filtresini değiştirip tekrar deneyin.'}
                                    </p>
                                </div>
                            </div>
                        ) : (
                            <div className="space-y-2.5">
                                {filteredStudents.map(student => (
                                    <div
                                        key={student.userId}
                                        className={cn(
                                            'flex flex-col gap-3 rounded-2xl border-2 border-b-4 bg-white p-3.5 transition-all sm:flex-row sm:items-center sm:justify-between sm:p-4',
                                            student.attended
                                                ? 'border-slate-200 border-b-slate-300 hover:border-indigo-200 hover:border-b-indigo-300'
                                                : 'border-slate-200/80 border-b-slate-200 bg-slate-50/60'
                                        )}
                                    >
                                        <div className="flex min-w-0 items-center gap-3">
                                            <span className={cn(
                                                'flex h-10 w-10 shrink-0 items-center justify-center rounded-xl border text-xs font-black tabular-nums',
                                                student.rank === 1
                                                    ? 'border-amber-200 bg-amber-50 text-amber-600'
                                                    : student.rank === 2
                                                        ? 'border-slate-300 bg-slate-100 text-slate-600'
                                                        : student.rank === 3
                                                            ? 'border-orange-200 bg-orange-50 text-orange-600'
                                                            : 'border-slate-200 bg-slate-50 text-slate-500'
                                            )}>
                                                {student.rank === 1 ? <Medal className="h-5 w-5 text-amber-500" />
                                                    : student.rank === 2 ? <Medal className="h-5 w-5 text-slate-400" />
                                                        : student.rank === 3 ? <Medal className="h-5 w-5 text-orange-500" />
                                                            : student.rank !== null ? `#${student.rank}` : '—'}
                                            </span>
                                            <UserAvatar
                                                user={{
                                                    displayName: student.displayName,
                                                    avatar: student.avatar,
                                                    photoURL: student.photoURL,
                                                    equippedFrameUrl: student.equippedFrameUrl,
                                                    equippedBadgeId: student.equippedBadgeId,
                                                }}
                                                className="h-11 w-11 border-2 border-white shadow-sm"
                                            />
                                            <div className="min-w-0">
                                                <div className="flex flex-wrap items-center gap-1.5">
                                                    <Link
                                                        href={`/teacher/students/${student.userId}`}
                                                        className="truncate text-sm font-black text-slate-900 hover:text-indigo-700"
                                                    >
                                                        {student.displayName}
                                                    </Link>
                                                    {student.isLateSubmission && (
                                                        <Badge className="rounded-lg border border-amber-200 bg-amber-50 px-1.5 py-0.5 text-[9px] font-black text-amber-700">
                                                            Geç gönderim
                                                        </Badge>
                                                    )}
                                                    {student.attended && student.fullBonus > 0 && (
                                                        <Badge className="rounded-lg border border-violet-200 bg-violet-50 px-1.5 py-0.5 text-[9px] font-black text-violet-700">
                                                            Tam Çözüm +{student.fullBonus} XP
                                                        </Badge>
                                                    )}
                                                </div>
                                                <p className="mt-0.5 flex flex-wrap items-center gap-x-1.5 text-[11px] font-semibold text-slate-500">
                                                    {student.class && <span>{student.class}</span>}
                                                    <span>{student.attended ? formatDateTime(student.timestamp) : 'Sınava girmedi'}</span>
                                                </p>
                                            </div>
                                        </div>

                                        {student.attended ? (
                                            <div className="flex flex-wrap items-center gap-1.5 sm:justify-end">
                                                <span className="inline-flex items-center gap-1 rounded-lg border border-emerald-200 bg-emerald-50 px-2 py-1 text-[11px] font-black text-emerald-700 tabular-nums">
                                                    <CheckCircle2 className="h-3.5 w-3.5" />
                                                    {student.correctCount ?? 0} doğru
                                                </span>
                                                <span className="inline-flex items-center gap-1 rounded-lg border border-rose-200 bg-rose-50 px-2 py-1 text-[11px] font-black text-rose-700 tabular-nums">
                                                    <XCircle className="h-3.5 w-3.5" />
                                                    {student.wrongCount ?? 0} yanlış
                                                </span>
                                                {(student.blankCount || 0) > 0 && (
                                                    <span className="inline-flex items-center gap-1 rounded-lg border border-slate-200 bg-slate-50 px-2 py-1 text-[11px] font-black text-slate-600 tabular-nums">
                                                        {student.blankCount} boş
                                                    </span>
                                                )}
                                                <span className={cn(
                                                    'inline-flex items-center rounded-lg border px-2 py-1 text-[11px] font-black tabular-nums',
                                                    successTone(student.successRate)
                                                )}>
                                                    %{student.successRate ?? 0}
                                                </span>
                                                <span className="inline-flex items-center rounded-lg border border-indigo-200 bg-indigo-50 px-2 py-1 text-[11px] font-black text-indigo-700 tabular-nums">
                                                    {student.totalPoints} XP
                                                </span>
                                                <Button
                                                    type="button"
                                                    variant="outline"
                                                    onClick={() => setSelectedStudent(student)}
                                                    className="h-10 touch-manipulation rounded-xl border-slate-200 bg-white px-3 text-xs font-black text-slate-700 hover:border-indigo-300 hover:text-indigo-700 cursor-pointer"
                                                >
                                                    Cevapları Gör
                                                </Button>
                                            </div>
                                        ) : (
                                            <Badge className="w-fit rounded-xl border border-slate-200 bg-slate-100 px-3 py-1.5 text-[11px] font-black text-slate-500">
                                                GİRMEDİ
                                            </Badge>
                                        )}
                                    </div>
                                ))}
                            </div>
                        )}
                    </section>
                ) : (
                    <section className="space-y-3">
                        <Card className="rounded-3xl border-slate-200/80 bg-white shadow-sm">
                            <CardContent className="space-y-3 p-4 sm:p-5">
                                <div className="flex flex-col gap-3 lg:flex-row lg:items-center lg:justify-between">
                                    <div className="inline-flex flex-wrap items-center gap-1 rounded-2xl border border-slate-200 bg-slate-50 p-1">
                                        {([
                                            { key: 'all', label: `Tümü (${questionStats.length})` },
                                            {
                                                key: 'low',
                                                label: `Zorlanılanlar (${questionStats.filter(stat => stat.successRate !== null && stat.successRate < 50).length})`,
                                            },
                                            {
                                                key: 'high',
                                                label: `İyi Anlaşılanlar (${questionStats.filter(stat => stat.successRate !== null && stat.successRate >= 75).length})`,
                                            },
                                        ] as { key: QuestionFilter; label: string }[]).map(option => (
                                            <button
                                                key={option.key}
                                                type="button"
                                                onClick={() => setQuestionFilter(option.key)}
                                                aria-pressed={questionFilter === option.key}
                                                className={cn(
                                                    'inline-flex min-h-[40px] touch-manipulation items-center rounded-xl px-3 text-xs font-black transition-all cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-amber-400',
                                                    questionFilter === option.key
                                                        ? 'bg-emerald-600 text-white shadow-sm'
                                                        : 'text-slate-500 hover:bg-white hover:text-slate-800'
                                                )}
                                            >
                                                {option.label}
                                            </button>
                                        ))}
                                    </div>

                                    <div className="flex flex-wrap items-center gap-2">
                                        <div className="inline-flex flex-wrap items-center gap-1 rounded-2xl border border-slate-200 bg-slate-50 p-1">
                                            {([
                                                { key: 'index', label: 'Soru Sırası' },
                                                { key: 'lowest', label: 'Başarı Düşük' },
                                                { key: 'highest', label: 'Başarı Yüksek' },
                                            ] as { key: QuestionSort; label: string }[]).map(option => (
                                                <button
                                                    key={option.key}
                                                    type="button"
                                                    onClick={() => setQuestionSort(option.key)}
                                                    aria-pressed={questionSort === option.key}
                                                    className={cn(
                                                        'inline-flex min-h-[40px] touch-manipulation items-center rounded-xl px-3 text-xs font-black transition-all cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-amber-400',
                                                        questionSort === option.key
                                                            ? 'bg-indigo-600 text-white shadow-sm'
                                                            : 'text-slate-500 hover:bg-white hover:text-slate-800'
                                                    )}
                                                >
                                                    {option.label}
                                                </button>
                                            ))}
                                        </div>
                                        <Button
                                            type="button"
                                            variant="outline"
                                            size="sm"
                                            disabled={visibleQuestionStats.length === 0}
                                            onClick={allVisibleExpanded ? collapseAllQuestions : expandAllQuestions}
                                            className="h-10 touch-manipulation rounded-xl border-2 border-slate-200 bg-white text-[11px] font-black text-slate-700 hover:bg-slate-50 cursor-pointer"
                                        >
                                            {allVisibleExpanded ? 'Tümünü Kapat' : 'Tümünü Aç'}
                                        </Button>
                                    </div>
                                </div>
                            </CardContent>
                        </Card>

                        {visibleQuestionStats.length === 0 ? (
                            <div className="flex flex-col items-center justify-center gap-3 rounded-3xl border-2 border-dashed border-slate-200 bg-white/80 px-6 py-14 text-center">
                                <span className="flex h-14 w-14 items-center justify-center rounded-2xl bg-emerald-50 text-emerald-500">
                                    <ListChecks className="h-7 w-7" />
                                </span>
                                <div>
                                    <p className="text-base font-black text-slate-700">
                                        {questionStats.length === 0 ? 'Soru bilgisi bulunamadı' : 'Bu filtreyle eşleşen soru yok'}
                                    </p>
                                    <p className="mt-1 text-sm font-medium text-slate-500">
                                        {questionStats.length === 0
                                            ? 'Bu denemenin sorularına ulaşılamadı.'
                                            : 'Farklı bir başarı filtresi seçerek tüm soruları inceleyebilirsiniz.'}
                                    </p>
                                </div>
                            </div>
                        ) : (
                            <div className="space-y-2.5">
                                {visibleQuestionStats.map(stat => (
                                    <QuestionAnalysisCard
                                        key={stat.id || stat.index}
                                        stat={stat}
                                        question={questions[stat.index]}
                                        expanded={expandedQuestions.has(stat.index)}
                                        onToggle={() => toggleQuestion(stat.index)}
                                    />
                                ))}
                            </div>
                        )}
                    </section>
                )}
            </div>

            <Dialog
                open={Boolean(selectedStudent)}
                onOpenChange={open => {
                    if (!open) setSelectedStudent(null);
                }}
            >
                <DialogContent className="max-w-3xl gap-0 overflow-y-auto rounded-3xl border-slate-200 bg-white p-0 text-slate-900">
                    {selectedStudent && (
                        <>
                            <DialogHeader className="sticky top-0 z-10 border-b border-slate-100 bg-white/95 p-4 pr-12 backdrop-blur sm:p-5 sm:pr-14">
                                <div className="flex items-center gap-3">
                                    <UserAvatar
                                        user={{
                                            displayName: selectedStudent.displayName,
                                            avatar: selectedStudent.avatar,
                                            photoURL: selectedStudent.photoURL,
                                            equippedFrameUrl: selectedStudent.equippedFrameUrl,
                                            equippedBadgeId: selectedStudent.equippedBadgeId,
                                        }}
                                        className="h-11 w-11 border-2 border-indigo-100"
                                    />
                                    <div className="min-w-0 text-left">
                                        <DialogTitle className="break-words text-base font-black text-slate-900 sm:text-lg">
                                            {selectedStudent.displayName}
                                        </DialogTitle>
                                        <DialogDescription className="mt-0.5 text-[11px] font-semibold text-slate-500 sm:text-xs">
                                            {selectedStudent.rank !== null ? `#${selectedStudent.rank}. sıra • ` : ''}
                                            {selectedStudent.correctCount ?? 0}/{selectedStudent.totalCount} doğru • {selectedStudent.totalPoints} XP
                                            {selectedStudent.timestamp ? ` • ${formatDateTime(selectedStudent.timestamp)}` : ''}
                                        </DialogDescription>
                                    </div>
                                </div>
                            </DialogHeader>
                            <div className="p-4 sm:p-5">
                                <StudentAnswerReview student={selectedStudent} questions={questions} />
                            </div>
                        </>
                    )}
                </DialogContent>
            </Dialog>
        </TeacherShell>
    );
}

function QuestionAnalysisCard({
    stat,
    question,
    expanded,
    onToggle,
}: {
    stat: ExamQuestionStat;
    question?: Question;
    expanded: boolean;
    onToggle: () => void;
}) {
    const total = stat.correctCount + stat.wrongCount + stat.blankCount;
    const correctPercent = total > 0 ? (stat.correctCount / total) * 100 : 0;
    const wrongPercent = total > 0 ? (stat.wrongCount / total) * 100 : 0;
    const blankPercent = total > 0 ? Math.max(0, 100 - correctPercent - wrongPercent) : 0;
    const tone = successTone(stat.successRate);

    const stimulusQuestion = question || ({
        id: stat.id,
        type: stat.type,
        text: stat.text,
        options: stat.options,
        correctAnswer: stat.correctAnswer,
        explanation: stat.explanation,
        difficulty: stat.difficulty as any,
        skillArea: stat.skillArea,
        isSkillBased: stat.isSkillBased,
        stimulusType: stat.stimulusType,
        stimulusTitle: stat.stimulusTitle,
        stimulusText: stat.stimulusText,
        stimulusImageUrl: stat.stimulusImageUrl,
    } as Question);

    return (
        <div className="overflow-hidden rounded-2xl border-2 border-b-4 border-slate-200 border-b-slate-300 bg-white shadow-sm">
            <button
                type="button"
                onClick={onToggle}
                aria-expanded={expanded}
                className="w-full touch-manipulation p-3.5 text-left transition-colors hover:bg-slate-50/80 sm:p-4"
            >
                <div className="flex items-start gap-3">
                    <span className="flex h-8 w-8 shrink-0 items-center justify-center rounded-xl bg-indigo-100 text-xs font-black text-indigo-700">
                        {stat.index + 1}
                    </span>
                    <div className="min-w-0 flex-1">
                        <p className={cn(
                            'break-words text-sm font-extrabold leading-snug text-slate-900',
                            !expanded && 'line-clamp-2'
                        )}>
                            {stat.text}
                        </p>
                        <div className="mt-2 flex flex-wrap items-center gap-1.5">
                            <span className="rounded-lg border border-emerald-200 bg-emerald-50 px-2 py-0.5 text-[10px] font-black text-emerald-700">
                                {stat.correctCount} doğru
                            </span>
                            <span className="rounded-lg border border-rose-200 bg-rose-50 px-2 py-0.5 text-[10px] font-black text-rose-700">
                                {stat.wrongCount} yanlış
                            </span>
                            {stat.blankCount > 0 && (
                                <span className="rounded-lg border border-slate-200 bg-slate-50 px-2 py-0.5 text-[10px] font-black text-slate-500">
                                    {stat.blankCount} boş
                                </span>
                            )}
                            {stat.difficulty && (
                                <span className="rounded-lg border border-slate-200 bg-slate-50 px-2 py-0.5 text-[10px] font-black text-slate-500">
                                    {stat.difficulty}
                                </span>
                            )}
                            {stat.skillArea && (
                                <span className="rounded-lg border border-violet-200 bg-violet-50 px-2 py-0.5 text-[10px] font-black text-violet-700">
                                    {stat.skillArea}
                                </span>
                            )}
                        </div>
                    </div>
                    <div className="flex shrink-0 flex-col items-end gap-1.5">
                        <span className={cn('rounded-xl border px-2.5 py-1 text-xs font-black tabular-nums', tone)}>
                            {stat.successRate !== null ? `%${stat.successRate}` : '—'}
                        </span>
                        <ChevronDown className={cn('h-4 w-4 text-slate-400 transition-transform', expanded && 'rotate-180')} />
                    </div>
                </div>

                <div className="mt-3 flex h-2.5 w-full overflow-hidden rounded-full bg-slate-100">
                    {total > 0 ? (
                        <>
                            <span className="h-full bg-emerald-500" style={{ width: `${correctPercent}%` }} />
                            <span className="h-full bg-rose-400" style={{ width: `${wrongPercent}%` }} />
                            <span className="h-full bg-slate-300" style={{ width: `${blankPercent}%` }} />
                        </>
                    ) : null}
                </div>
            </button>

            {expanded && (
                <div className="space-y-3 border-t border-slate-100 p-3.5 pt-3 sm:p-4 sm:pt-3">
                    <SkillQuestionStimulus question={stimulusQuestion} className="mb-1" />

                    {stat.optionsStats.length > 0 && (
                        <div className="space-y-1.5">
                            <p className="text-[11px] font-extrabold uppercase tracking-wider text-slate-500">
                                Seçenek Dağılımı
                            </p>
                            {stat.optionsStats.map((optionStat, optionIndex) => (
                                <div
                                    key={`${optionStat.value}-${optionIndex}`}
                                    className={cn(
                                        'rounded-xl border px-3 py-2',
                                        optionStat.isCorrect
                                            ? 'border-emerald-200 bg-emerald-50'
                                            : optionStat.isBlank
                                                ? 'border-slate-200 bg-slate-50'
                                                : 'border-slate-200 bg-white'
                                    )}
                                >
                                    <div className="flex items-start justify-between gap-2">
                                        <span className={cn(
                                            'flex min-w-0 items-start gap-1.5 text-xs font-black',
                                            optionStat.isCorrect ? 'text-emerald-800' : 'text-slate-700'
                                        )}>
                                            {optionStat.isCorrect && <CheckCircle2 className="mt-0.5 h-3.5 w-3.5 shrink-0 text-emerald-600" />}
                                            {!optionStat.isBlank && (
                                                <span className="mt-0.5 shrink-0 rounded-md border border-current/20 bg-white px-1 py-0.5 text-[9px] font-black">
                                                    {String.fromCharCode(65 + optionIndex)}
                                                </span>
                                            )}
                                            <span className="break-words">{optionStat.label}</span>
                                        </span>
                                        <span className="shrink-0 text-[11px] font-black tabular-nums text-slate-500">
                                            {optionStat.count} öğrenci · %{optionStat.percent}
                                        </span>
                                    </div>
                                    <div className="mt-1.5 h-2 w-full overflow-hidden rounded-full bg-slate-200/70">
                                        <div
                                            className={cn(
                                                'h-full rounded-full',
                                                optionStat.isCorrect
                                                    ? 'bg-emerald-500'
                                                    : optionStat.isBlank
                                                        ? 'bg-slate-400'
                                                        : 'bg-rose-400'
                                            )}
                                            style={{ width: `${Math.max(optionStat.percent, optionStat.count > 0 ? 2 : 0)}%` }}
                                        />
                                    </div>
                                </div>
                            ))}
                        </div>
                    )}

                    <div className="rounded-xl border border-emerald-200 bg-emerald-50 p-3">
                        <p className="text-[10px] font-black uppercase tracking-wider text-emerald-700">Doğru Cevap</p>
                        <p className="mt-1 break-words text-sm font-black text-emerald-900">{stat.correctAnswer || '—'}</p>
                    </div>

                    {stat.explanation && (
                        <div className="rounded-xl border border-indigo-200 bg-indigo-50/70 p-3">
                            <p className="text-[10px] font-black uppercase tracking-wider text-indigo-600">Çözüm / Açıklama</p>
                            <p className="mt-1 whitespace-pre-wrap break-words text-sm font-semibold leading-relaxed text-slate-700">
                                {stat.explanation}
                            </p>
                        </div>
                    )}
                </div>
            )}
        </div>
    );
}
