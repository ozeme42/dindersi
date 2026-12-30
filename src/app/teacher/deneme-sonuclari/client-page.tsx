'use client';

import { useCallback, useEffect, useMemo, useState } from 'react';
import Link from 'next/link';
import { format, isValid } from 'date-fns';
import { tr } from 'date-fns/locale';
import {
    AlertTriangle,
    ArrowRight,
    BarChart3,
    BookOpen,
    Calendar as CalendarIcon,
    CheckCircle2,
    ClipboardCheck,
    Clock,
    GraduationCap,
    ListChecks,
    Loader2,
    PlusCircle,
    RotateCcw,
    Search,
    Sparkles,
    TrendingUp,
    Trophy,
    Users,
    X,
} from 'lucide-react';
import { TeacherShell } from '@/components/teacher-shell';
import { Card, CardContent, CardFooter, CardHeader } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { Badge } from '@/components/ui/badge';
import { Input } from '@/components/ui/input';
import { cn } from '@/lib/utils';
import {
    getTeacherExamResultsOverview,
    type ExamResultOverviewItem,
    type ExamResultsOverviewData,
} from './actions';

type SortKey = 'recent' | 'title' | 'participation' | 'success';

function toDateSafe(value: string | null | undefined): Date | null {
    if (!value) return null;
    const date = new Date(value);
    return isValid(date) ? date : null;
}

function formatDateTime(value: string | null | undefined): string {
    const date = toDateSafe(value);
    if (!date) return '—';
    return format(date, 'd MMM yyyy, HH:mm', { locale: tr });
}

function OverviewStat({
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
        <div className="flex min-w-0 flex-col gap-2.5 rounded-2xl border border-white/80 bg-white/80 p-3.5 shadow-sm backdrop-blur-sm">
            <div className="flex items-start justify-between gap-2">
                <p className="text-[10px] font-black uppercase tracking-[0.12em] text-slate-500">{label}</p>
                <span className={cn('flex h-8 w-8 shrink-0 items-center justify-center rounded-xl border', iconClass)}>
                    {icon}
                </span>
            </div>
            <div>
                <p className="text-2xl font-black leading-none tracking-tight text-slate-900 tabular-nums">{value}</p>
                <p className="mt-1.5 truncate text-[11px] font-semibold text-slate-500">{hint}</p>
            </div>
        </div>
    );
}

function successTone(rate: number | null) {
    if (rate === null) return 'border-slate-200 bg-slate-50 text-slate-500';
    if (rate >= 75) return 'border-emerald-200 bg-emerald-50 text-emerald-700';
    if (rate >= 50) return 'border-amber-200 bg-amber-50 text-amber-700';
    return 'border-rose-200 bg-rose-50 text-rose-700';
}

export function ExamResultsClientPage() {
    const [data, setData] = useState<ExamResultsOverviewData | null>(null);
    const [isLoading, setIsLoading] = useState(true);
    const [error, setError] = useState<string | null>(null);
    const [searchQuery, setSearchQuery] = useState('');
    const [classFilter, setClassFilter] = useState('all');
    const [sortBy, setSortBy] = useState<SortKey>('recent');
    const [onlyWithResults, setOnlyWithResults] = useState(false);

    const fetchResults = useCallback(async () => {
        setIsLoading(true);
        setError(null);
        try {
            const result = await getTeacherExamResultsOverview();
            if (result.success && result.data) {
                setData(result.data);
            } else {
                setError(result.error || 'Deneme sonuçları yüklenemedi.');
            }
        } catch (err: any) {
            setError(err?.message || 'Deneme sonuçları yüklenemedi.');
        } finally {
            setIsLoading(false);
        }
    }, []);

    useEffect(() => {
        fetchResults();
    }, [fetchResults]);

    const exams = data?.exams || [];

    const availableClasses = useMemo(() => {
        const classes = new Set<string>();
        exams.forEach(exam => {
            if (exam.className) classes.add(exam.className);
        });
        return Array.from(classes).sort((a, b) => a.localeCompare(b, 'tr', { numeric: true }));
    }, [exams]);

    const filteredExams = useMemo(() => {
        const query = searchQuery.trim().toLocaleLowerCase('tr');
        const list = exams.filter(exam => {
            if (classFilter !== 'all' && exam.className !== classFilter) return false;
            if (onlyWithResults && exam.participantCount === 0) return false;
            if (!query) return true;
            const haystack = [
                exam.title,
                exam.className,
                exam.courseName,
                exam.unitName,
                exam.topicName,
            ]
                .join(' ')
                .toLocaleLowerCase('tr');
            return haystack.includes(query);
        });

        return [...list].sort((a, b) => {
            switch (sortBy) {
                case 'title':
                    return a.title.localeCompare(b.title, 'tr', { numeric: true });
                case 'participation':
                    return b.participantCount - a.participantCount;
                case 'success': {
                    const aRate = a.averageSuccessRate;
                    const bRate = b.averageSuccessRate;
                    if (aRate === null && bRate === null) return 0;
                    if (aRate === null) return 1;
                    if (bRate === null) return -1;
                    return bRate - aRate;
                }
                default: {
                    const aDate = toDateSafe(a.lastAttemptAt || a.createdAt)?.getTime() || 0;
                    const bDate = toDateSafe(b.lastAttemptAt || b.createdAt)?.getTime() || 0;
                    return bDate - aDate;
                }
            }
        });
    }, [exams, classFilter, onlyWithResults, searchQuery, sortBy]);

    const hasActiveFilter = searchQuery.trim().length > 0
        || classFilter !== 'all'
        || sortBy !== 'recent'
        || onlyWithResults;

    const resetFilters = () => {
        setSearchQuery('');
        setClassFilter('all');
        setSortBy('recent');
        setOnlyWithResults(false);
    };

    const totals = data?.totals;

    return (
        <TeacherShell
            title="Deneme Sonuçları"
            subtitle="Deneme sınavlarının katılım, başarı ve soru analizlerini tek ekrandan inceleyin."
            badge={`${exams.length} Deneme`}
            icon={<BarChart3 className="h-5 w-5 text-white" />}
            backHref="/teacher"
            backLabel="Panele Dön"
            maxWidthClass="max-w-7xl"
            rightActions={
                <div className="flex flex-wrap items-center gap-2">
                    <Button
                        asChild
                        variant="outline"
                        className="h-11 touch-manipulation rounded-xl border-indigo-200 bg-white px-4 font-bold text-indigo-700 hover:bg-indigo-50 cursor-pointer"
                    >
                        <Link href="/teacher/exam-questions?tab=exams">
                            <ClipboardCheck className="mr-1.5 h-4 w-4" /> Denemeleri Yönet
                        </Link>
                    </Button>
                    <Button
                        asChild
                        className="h-11 touch-manipulation rounded-xl bg-gradient-to-r from-emerald-500 via-teal-600 to-cyan-600 px-5 font-bold text-white shadow-md shadow-emerald-500/20 hover:brightness-105 cursor-pointer"
                    >
                        <Link href="/teacher/exam-questions?tab=create">
                            <PlusCircle className="mr-2 h-4 w-4" /> Yeni Deneme
                        </Link>
                    </Button>
                </div>
            }
        >
            <div className="space-y-5">
                {error && (
                    <div className="flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-rose-200 bg-rose-50 p-4 font-semibold text-rose-700">
                        <span className="flex items-center gap-2 text-sm">
                            <AlertTriangle className="h-4 w-4 shrink-0" /> {error}
                        </span>
                        <Button
                            type="button"
                            variant="outline"
                            size="sm"
                            onClick={fetchResults}
                            className="h-10 rounded-xl border-rose-200 bg-white font-bold text-rose-700 hover:bg-rose-100 cursor-pointer"
                        >
                            <RotateCcw className="mr-1.5 h-4 w-4" /> Tekrar Dene
                        </Button>
                    </div>
                )}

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
                                <BarChart3 className="h-6 w-6" />
                            </span>
                            <div className="min-w-0">
                                <h2 className="font-headline text-lg font-black tracking-tight text-slate-900 sm:text-xl">
                                    Deneme Sonuçları Merkezi
                                </h2>
                                <p className="text-xs font-semibold text-slate-500 sm:text-sm">
                                    Öğrenci sıralamalarını, cevap dökümlerini ve soru bazlı başarı oranlarını görüntüleyin.
                                </p>
                            </div>
                        </div>
                        {totals && (
                            <Badge className="rounded-xl border border-indigo-200 bg-white px-3 py-1.5 text-xs font-black text-indigo-700">
                                <Sparkles className="mr-1.5 h-3.5 w-3.5 text-amber-500" />
                                {totals.examCountWithResults} denemede sonuç var
                            </Badge>
                        )}
                    </div>

                    <div className="relative mt-4 grid grid-cols-2 gap-2.5 lg:grid-cols-4">
                        <OverviewStat
                            icon={<ClipboardCheck className="h-4 w-4" />}
                            label="Toplam Deneme"
                            value={totals?.examCount ?? 0}
                            hint={`${totals?.examCountWithResults ?? 0} tanesinde sonuç var`}
                            iconClass="border-indigo-200 bg-indigo-50 text-indigo-700"
                        />
                        <OverviewStat
                            icon={<Users className="h-4 w-4" />}
                            label="Toplam Katılım"
                            value={totals?.totalParticipants ?? 0}
                            hint="Tüm denemelerdeki çözüm sayısı"
                            iconClass="border-sky-200 bg-sky-50 text-sky-700"
                        />
                        <OverviewStat
                            icon={<TrendingUp className="h-4 w-4" />}
                            label="Ortalama Başarı"
                            value={totals?.averageSuccessRate !== null && totals?.averageSuccessRate !== undefined ? `%${totals.averageSuccessRate}` : '—'}
                            hint="Deneme ortalamalarının ortalaması"
                            iconClass="border-emerald-200 bg-emerald-50 text-emerald-700"
                        />
                        <OverviewStat
                            icon={<Trophy className="h-4 w-4" />}
                            label="En Yüksek Puan"
                            value={totals?.topScore ?? '—'}
                            hint="Tek denemede elde edilen en yüksek XP"
                            iconClass="border-amber-200 bg-amber-50 text-amber-700"
                        />
                    </div>
                </section>

                <Card className="overflow-hidden rounded-3xl border-slate-200/80 bg-white shadow-sm">
                    <CardContent className="space-y-4 p-4 sm:p-5">
                        <div className="flex flex-col gap-3 lg:flex-row lg:items-center lg:justify-between">
                            <div className="relative w-full lg:max-w-md">
                                <Search className="pointer-events-none absolute left-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400" />
                                <Input
                                    placeholder="Deneme başlığı, ders, ünite veya sınıf ara..."
                                    value={searchQuery}
                                    onChange={event => setSearchQuery(event.target.value)}
                                    aria-label="Deneme ara"
                                    className="h-12 touch-manipulation rounded-2xl border-slate-200 bg-slate-50 pl-10 pr-11 text-sm font-semibold text-slate-900 focus-visible:bg-white focus-visible:ring-2 focus-visible:ring-indigo-200"
                                />
                                {searchQuery && (
                                    <button
                                        type="button"
                                        onClick={() => setSearchQuery('')}
                                        aria-label="Aramayı temizle"
                                        className="absolute right-2.5 top-1/2 flex h-8 w-8 -translate-y-1/2 touch-manipulation items-center justify-center rounded-xl text-slate-400 transition-colors hover:bg-slate-200 hover:text-slate-700 cursor-pointer"
                                    >
                                        <X className="h-4 w-4" />
                                    </button>
                                )}
                            </div>

                            <div className="flex flex-wrap items-center gap-2">
                                <div className="inline-flex flex-wrap items-center gap-1 rounded-2xl border border-slate-200 bg-slate-50 p-1">
                                    {([
                                        { key: 'recent', label: 'Son Sonuç' },
                                        { key: 'title', label: 'A-Z' },
                                        { key: 'participation', label: 'Katılım' },
                                        { key: 'success', label: 'Başarı' },
                                    ] as { key: SortKey; label: string }[]).map(option => (
                                        <button
                                            key={option.key}
                                            type="button"
                                            onClick={() => setSortBy(option.key)}
                                            aria-pressed={sortBy === option.key}
                                            className={cn(
                                                'inline-flex h-9 touch-manipulation items-center rounded-xl px-3 text-xs font-black transition-all cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-amber-400',
                                                sortBy === option.key
                                                    ? 'bg-indigo-600 text-white shadow-sm'
                                                    : 'text-slate-500 hover:bg-white hover:text-slate-800'
                                            )}
                                        >
                                            {option.label}
                                        </button>
                                    ))}
                                </div>

                                <button
                                    type="button"
                                    onClick={() => setOnlyWithResults(prev => !prev)}
                                    aria-pressed={onlyWithResults}
                                    className={cn(
                                        'inline-flex h-11 touch-manipulation items-center gap-1.5 rounded-xl border-2 px-3 text-xs font-black transition-all cursor-pointer',
                                        onlyWithResults
                                            ? 'border-emerald-300 bg-emerald-50 text-emerald-700'
                                            : 'border-slate-200 bg-white text-slate-500 hover:border-emerald-200 hover:text-emerald-700'
                                    )}
                                >
                                    <CheckCircle2 className="h-4 w-4" />
                                    Sonuç Olanlar
                                </button>

                                {hasActiveFilter && (
                                    <Button
                                        type="button"
                                        size="sm"
                                        variant="ghost"
                                        onClick={resetFilters}
                                        className="h-11 touch-manipulation rounded-xl px-3 text-xs font-bold text-slate-500 hover:text-slate-900 cursor-pointer"
                                    >
                                        <RotateCcw className="mr-1.5 h-4 w-4" /> Sıfırla
                                    </Button>
                                )}
                            </div>
                        </div>

                        {availableClasses.length > 0 && (
                            <div className="space-y-2 border-t border-slate-100 pt-3.5">
                                <div className="flex items-center gap-2">
                                    <span className="flex h-6 w-6 items-center justify-center rounded-full bg-indigo-600 text-[11px] font-black text-white shadow-sm">
                                        <GraduationCap className="h-3.5 w-3.5" />
                                    </span>
                                    <span className="text-xs font-extrabold uppercase tracking-wider text-indigo-700">
                                        Sınıf Seçin
                                    </span>
                                    <span className="text-[11px] font-bold text-slate-400">
                                        ({filteredExams.length} deneme)
                                    </span>
                                </div>
                                <div
                                    role="group"
                                    aria-label="Sınıf filtresi"
                                    className="grid grid-cols-2 gap-2 sm:grid-cols-4 xl:grid-cols-6"
                                >
                                    <button
                                        type="button"
                                        onClick={() => setClassFilter('all')}
                                        aria-pressed={classFilter === 'all'}
                                        className={cn(
                                            'inline-flex min-h-[48px] w-full touch-manipulation items-center justify-center gap-2 rounded-2xl border-2 border-b-4 px-3 text-xs font-black transition-all active:translate-y-[2px] active:scale-[0.98] cursor-pointer focus-visible:outline-none focus-visible:ring-4 focus-visible:ring-amber-400',
                                            classFilter === 'all'
                                                ? 'border-transparent border-b-slate-900/30 bg-gradient-to-br from-slate-800 via-slate-900 to-indigo-950 text-white shadow-lg shadow-slate-900/20'
                                                : 'border-slate-200 border-b-slate-300 bg-white text-slate-700 hover:border-indigo-300 hover:bg-indigo-50/70'
                                        )}
                                    >
                                        {classFilter === 'all' && <CheckCircle2 className="h-4 w-4" />}
                                        Tüm Sınıflar
                                    </button>
                                    {availableClasses.map(className => {
                                        const active = classFilter === className;
                                        return (
                                            <button
                                                key={className}
                                                type="button"
                                                onClick={() => setClassFilter(className)}
                                                aria-pressed={active}
                                                className={cn(
                                                    'inline-flex min-h-[48px] w-full touch-manipulation items-center justify-center gap-2 rounded-2xl border-2 border-b-4 px-3 text-xs font-black transition-all active:translate-y-[2px] active:scale-[0.98] cursor-pointer focus-visible:outline-none focus-visible:ring-4 focus-visible:ring-amber-400',
                                                    active
                                                        ? 'border-transparent border-b-black/20 bg-gradient-to-br from-indigo-600 via-violet-600 to-fuchsia-600 text-white shadow-lg shadow-indigo-500/25'
                                                        : 'border-slate-200 border-b-slate-300 bg-white text-slate-700 hover:border-indigo-300 hover:bg-indigo-50/70'
                                                )}
                                            >
                                                {active && <CheckCircle2 className="h-4 w-4" />}
                                                {className}
                                            </button>
                                        );
                                    })}
                                </div>
                            </div>
                        )}
                    </CardContent>
                </Card>

                {isLoading ? (
                    <div className="grid grid-cols-1 gap-4 md:grid-cols-2 xl:grid-cols-3">
                        {[1, 2, 3, 4, 5, 6].map(index => (
                            <div key={index} className="h-80 animate-pulse rounded-3xl border border-slate-200/70 bg-white/80" />
                        ))}
                    </div>
                ) : filteredExams.length > 0 ? (
                    <div className="grid grid-cols-1 gap-4 md:grid-cols-2 xl:grid-cols-3">
                        {filteredExams.map((exam, index) => (
                            <ExamCard key={exam.id} exam={exam} index={index} />
                        ))}
                    </div>
                ) : !error ? (
                    <div className="flex flex-col items-center justify-center gap-4 rounded-3xl border-2 border-dashed border-slate-200 bg-white/80 px-6 py-16 text-center">
                        <span className="flex h-16 w-16 items-center justify-center rounded-3xl bg-gradient-to-br from-indigo-50 to-sky-50 text-indigo-400">
                            <BarChart3 className="h-8 w-8" />
                        </span>
                        <div>
                            <h3 className="text-lg font-black text-slate-800">
                                {exams.length === 0
                                    ? 'Henüz deneme sınavı oluşturulmadı'
                                    : 'Bu filtrelerle eşleşen deneme bulunamadı'}
                            </h3>
                            <p className="mt-1 text-sm font-medium text-slate-500">
                                {exams.length === 0
                                    ? 'Deneme Merkezi üzerinden yeni bir deneme oluşturduğunuzda sonuçlar burada görünür.'
                                    : 'Arama veya sınıf filtresini değiştirip tekrar deneyin.'}
                            </p>
                        </div>
                        {exams.length === 0 ? (
                            <Button
                                asChild
                                className="h-12 touch-manipulation rounded-xl bg-gradient-to-r from-indigo-500 via-violet-600 to-fuchsia-600 px-5 font-bold text-white shadow-md hover:brightness-105 cursor-pointer"
                            >
                                <Link href="/teacher/exam-questions?tab=create">
                                    <PlusCircle className="mr-2 h-4 w-4" /> Yeni Deneme Oluştur
                                </Link>
                            </Button>
                        ) : hasActiveFilter ? (
                            <Button
                                type="button"
                                variant="outline"
                                onClick={resetFilters}
                                className="h-11 touch-manipulation rounded-xl border-slate-200 bg-white px-4 font-bold text-slate-700 hover:bg-slate-50 cursor-pointer"
                            >
                                <RotateCcw className="mr-1.5 h-4 w-4" /> Filtreleri Sıfırla
                            </Button>
                        ) : null}
                    </div>
                ) : null}
            </div>
        </TeacherShell>
    );
}

function ExamCard({ exam, index }: { exam: ExamResultOverviewItem; index: number }) {
    const gradients = [
        'from-sky-500 via-indigo-500 to-violet-500',
        'from-emerald-500 via-teal-500 to-cyan-500',
        'from-violet-500 via-purple-500 to-fuchsia-500',
        'from-amber-500 via-orange-500 to-rose-500',
    ];
    const gradient = gradients[index % gradients.length];
    const hasResults = exam.participantCount > 0;
    const targetCount = Math.max(exam.assignedCount, exam.participantCount);
    const rateTone = successTone(exam.averageSuccessRate);

    return (
        <Card className="group relative flex flex-col overflow-hidden rounded-3xl border-slate-200/80 bg-white shadow-[0_10px_28px_-20px_rgba(15,23,42,0.4)] transition-all duration-200 hover:-translate-y-1 hover:border-indigo-200 hover:shadow-[0_22px_45px_-22px_rgba(79,70,229,0.45)]">
            <span aria-hidden className={cn('h-1.5 w-full bg-gradient-to-r', gradient)} />

            <CardHeader className="space-y-3 p-4 pb-3 sm:p-5 sm:pb-3">
                <div className="flex items-start justify-between gap-2">
                    <div className="flex min-w-0 items-center gap-3">
                        <span className="flex h-11 w-11 shrink-0 items-center justify-center rounded-2xl border-2 border-indigo-200 bg-indigo-50 text-indigo-700 transition-transform duration-200 group-hover:scale-105">
                            <BarChart3 className="h-5 w-5" />
                        </span>
                        <div className="flex min-w-0 flex-col gap-1">
                            <span
                                className={cn(
                                    'inline-flex w-fit items-center gap-1 rounded-lg border px-2 py-0.5 text-[10px] font-black uppercase tracking-wider',
                                    hasResults
                                        ? 'border-emerald-200 bg-emerald-50 text-emerald-700'
                                        : 'border-slate-200 bg-slate-50 text-slate-500'
                                )}
                            >
                                <span className={cn('h-1.5 w-1.5 rounded-full', hasResults ? 'bg-emerald-500' : 'bg-slate-400')} />
                                {hasResults ? 'Sonuç Var' : 'Katılım Bekleniyor'}
                            </span>
                            {exam.isAutoExam && (
                                <span className="inline-flex w-fit items-center gap-1 text-[11px] font-bold text-violet-600">
                                    <Sparkles className="h-3 w-3" /> Otomatik konu denemesi
                                </span>
                            )}
                        </div>
                    </div>
                </div>

                <div className="space-y-1.5">
                    <h3
                        className="line-clamp-2 text-base font-black leading-snug text-slate-900 transition-colors group-hover:text-indigo-700"
                        title={exam.title}
                    >
                        {exam.title}
                    </h3>
                    <div className="flex flex-wrap items-center gap-1.5">
                        {exam.className && (
                            <Badge variant="outline" className="gap-1 rounded-lg border-indigo-200 bg-indigo-50 text-[11px] font-bold text-indigo-700">
                                <GraduationCap className="h-3 w-3" /> {exam.className}
                            </Badge>
                        )}
                        {exam.courseName && (
                            <Badge variant="outline" className="gap-1 rounded-lg border-slate-200 bg-slate-50 text-[11px] font-bold text-slate-600">
                                <BookOpen className="h-3 w-3" /> {exam.courseName}
                            </Badge>
                        )}
                    </div>
                </div>
            </CardHeader>

            <CardContent className="flex flex-1 flex-col gap-3 px-4 pb-3 pt-0 sm:px-5">
                <div className="grid grid-cols-2 gap-2">
                    <div className="flex items-center gap-2 rounded-xl border border-emerald-100 bg-emerald-50/70 px-3 py-2">
                        <ListChecks className="h-4 w-4 shrink-0 text-emerald-600" />
                        <div className="min-w-0">
                            <p className="text-sm font-black leading-none text-emerald-700 tabular-nums">{exam.questionCount}</p>
                            <p className="text-[10px] font-bold text-emerald-600/80">Soru</p>
                        </div>
                    </div>
                    <div className="flex items-center gap-2 rounded-xl border border-violet-100 bg-violet-50/70 px-3 py-2">
                        <Users className="h-4 w-4 shrink-0 text-violet-600" />
                        <div className="min-w-0">
                            <p className="text-sm font-black leading-none text-violet-700 tabular-nums">
                                {exam.participantCount}
                                {targetCount > 0 ? <span className="text-[11px] font-bold text-violet-500">/{targetCount}</span> : null}
                            </p>
                            <p className="text-[10px] font-bold text-violet-600/80">Katılım</p>
                        </div>
                    </div>
                    <div className="flex items-center gap-2 rounded-xl border border-sky-100 bg-sky-50/70 px-3 py-2">
                        <TrendingUp className="h-4 w-4 shrink-0 text-sky-600" />
                        <div className="min-w-0">
                            <p className="text-sm font-black leading-none text-sky-700 tabular-nums">{hasResults ? exam.averagePoints : '—'}</p>
                            <p className="text-[10px] font-bold text-sky-600/80">Ort. Puan</p>
                        </div>
                    </div>
                    <div className={cn('flex items-center gap-2 rounded-xl border px-3 py-2', rateTone)}>
                        <Trophy className="h-4 w-4 shrink-0" />
                        <div className="min-w-0">
                            <p className="text-sm font-black leading-none tabular-nums">
                                {exam.averageSuccessRate !== null ? `%${exam.averageSuccessRate}` : '—'}
                            </p>
                            <p className="text-[10px] font-bold opacity-80">Ort. Başarı</p>
                        </div>
                    </div>
                </div>

                <div className="space-y-1.5 text-[11px] font-semibold text-slate-500">
                    <div className="flex items-center gap-1.5">
                        <CalendarIcon className="h-3.5 w-3.5 shrink-0 text-indigo-500" />
                        Oluşturma: {formatDateTime(exam.createdAt)}
                    </div>
                    <div className="flex items-center gap-1.5">
                        <Clock className="h-3.5 w-3.5 shrink-0 text-rose-500" />
                        Son çözüm: {formatDateTime(exam.lastAttemptAt)}
                    </div>
                </div>
            </CardContent>

            <CardFooter className="border-t border-slate-100 bg-slate-50/80 p-3">
                <Button
                    asChild
                    className="h-11 w-full touch-manipulation rounded-xl bg-gradient-to-r from-indigo-600 via-violet-600 to-fuchsia-600 text-xs font-bold text-white shadow-sm hover:brightness-105 focus-visible:outline-none focus-visible:ring-4 focus-visible:ring-amber-400"
                >
                    <Link href={`/teacher/deneme-sonuclari/${exam.id}`}>
                        Sonuçları ve Analizi Gör <ArrowRight className="ml-1.5 h-4 w-4" />
                    </Link>
                </Button>
            </CardFooter>
        </Card>
    );
}
