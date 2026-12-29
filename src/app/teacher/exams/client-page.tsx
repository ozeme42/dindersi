'use client';

import { useState, useEffect, useMemo, useCallback } from 'react';
import { Card, CardContent, CardFooter, CardHeader } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { useToast } from '@/hooks/use-toast';
import {
    Loader2, PlusCircle, Trash2, ArrowRight, FileQuestion, FilePenLine,
    Calendar as CalendarIcon, Clock, Users, BookOpen, CheckCircle2,
    Search, X, Layers, GraduationCap, RotateCcw, ClipboardCheck, Sparkles, Timer,
} from 'lucide-react';
import { getTeacherExams, deleteExam } from './actions';
import type { Assignment } from '@/lib/types';
import Link from 'next/link';
import { format, isValid } from 'date-fns';
import { tr } from 'date-fns/locale';
import {
    AlertDialog,
    AlertDialogAction,
    AlertDialogCancel,
    AlertDialogContent,
    AlertDialogDescription,
    AlertDialogFooter,
    AlertDialogHeader,
    AlertDialogTitle,
    AlertDialogTrigger,
} from '@/components/ui/alert-dialog';
import { Badge } from '@/components/ui/badge';
import { Input } from '@/components/ui/input';
import { useAuth } from '@/context/auth-context';
import { TeacherShell } from '@/components/teacher-shell';
import { cn } from '@/lib/utils';

type SortKey = 'newest' | 'oldest' | 'title' | 'questions';

const CARD_GRADIENTS = [
    'from-violet-500 via-purple-500 to-fuchsia-500',
    'from-indigo-500 via-blue-500 to-sky-500',
    'from-emerald-500 via-teal-500 to-cyan-500',
    'from-amber-500 via-orange-500 to-rose-500',
    'from-fuchsia-500 via-pink-500 to-rose-500',
];

const CARD_ICON_BOXES = [
    'border-violet-200 bg-violet-50 text-violet-700',
    'border-indigo-200 bg-indigo-50 text-indigo-700',
    'border-emerald-200 bg-emerald-50 text-emerald-700',
    'border-amber-200 bg-amber-50 text-amber-700',
    'border-fuchsia-200 bg-fuchsia-50 text-fuchsia-700',
];

function toDateSafe(value: any): Date | null {
    if (!value) return null;
    try {
        if (typeof value?.toDate === 'function') {
            const d = value.toDate();
            return isValid(d) ? d : null;
        }
        const d = value instanceof Date ? value : new Date(value);
        return isValid(d) ? d : null;
    } catch {
        return null;
    }
}

function ExamStat({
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
                <p className="text-2xl font-black leading-none tracking-tight text-slate-900">{value}</p>
                <p className="mt-1.5 truncate text-[11px] font-semibold text-slate-500">{hint}</p>
            </div>
        </div>
    );
}

export function ExamsClientPage() {
    const { toast } = useToast();
    const { user } = useAuth();
    const [assignments, setAssignments] = useState<Assignment[]>([]);
    const [isLoading, setIsLoading] = useState(true);
    const [fetchError, setFetchError] = useState<string | null>(null);
    const [deletingId, setDeletingId] = useState<string | null>(null);
    const [searchQuery, setSearchQuery] = useState('');
    const [classFilter, setClassFilter] = useState('all');
    const [sortBy, setSortBy] = useState<SortKey>('newest');

    const title = 'Deneme Oluştur';
    const buttonLabel = 'Yeni Deneme Oluştur';

    const fetchExams = useCallback(async () => {
        if (!user) return;
        setIsLoading(true);
        setFetchError(null);
        const result = await getTeacherExams(user.uid, user.role === 'superadmin');
        if (result.success && result.data) {
            setAssignments(result.data);
        } else if (result.error) {
            setFetchError(result.error);
        }
        setIsLoading(false);
    }, [user]);

    useEffect(() => {
        if (user) {
            fetchExams();
        }
    }, [user, fetchExams]);

    const handleDelete = async (assignmentId: string) => {
        setDeletingId(assignmentId);
        const result = await deleteExam(assignmentId);
        if (result.success) {
            toast({ title: 'Başarılı', description: 'Deneme sınavı silindi.' });
            fetchExams();
        } else {
            toast({ title: 'Hata', description: result.error, variant: 'destructive' });
        }
        setDeletingId(null);
    };

    const availableClasses = useMemo(() => {
        const set = new Set<string>();
        assignments.forEach(a => { if (a.className) set.add(a.className); });
        return Array.from(set).sort((a, b) => a.localeCompare(b, 'tr', { numeric: true }));
    }, [assignments]);

    const stats = useMemo(() => {
        const uniqueStudents = new Set<string>();
        let totalQuestions = 0;
        let activeCount = 0;
        const now = new Date();
        assignments.forEach(a => {
            a.assignedTo?.forEach(uid => uniqueStudents.add(uid));
            totalQuestions += a.questionIds?.length || 0;
            const due = toDateSafe(a.dueDate);
            const start = toDateSafe(a.startDate);
            const started = !start || start <= now;
            const notEnded = !due || due >= now;
            if (started && notEnded) activeCount++;
        });
        return {
            total: assignments.length,
            totalQuestions,
            uniqueStudents: uniqueStudents.size,
            activeCount,
        };
    }, [assignments]);

    const filteredAssignments = useMemo(() => {
        const list = assignments.filter(a => {
            if (classFilter !== 'all' && a.className !== classFilter) return false;
            if (searchQuery.trim()) {
                const q = searchQuery.toLocaleLowerCase('tr');
                const matchTitle = (a.title || '').toLocaleLowerCase('tr').includes(q);
                const matchCourse = (a.courseName || '').toLocaleLowerCase('tr').includes(q);
                const matchClass = (a.className || '').toLocaleLowerCase('tr').includes(q);
                return matchTitle || matchCourse || matchClass;
            }
            return true;
        });

        return [...list].sort((a, b) => {
            switch (sortBy) {
                case 'oldest':
                    return (toDateSafe(a.createdAt)?.getTime() || 0) - (toDateSafe(b.createdAt)?.getTime() || 0);
                case 'title':
                    return (a.title || '').localeCompare(b.title || '', 'tr');
                case 'questions':
                    return (b.questionIds?.length || 0) - (a.questionIds?.length || 0);
                default:
                    return (toDateSafe(b.createdAt)?.getTime() || 0) - (toDateSafe(a.createdAt)?.getTime() || 0);
            }
        });
    }, [assignments, classFilter, searchQuery, sortBy]);

    const hasActiveFilter = searchQuery.trim().length > 0 || classFilter !== 'all' || sortBy !== 'newest';

    const resetFilters = () => {
        setSearchQuery('');
        setClassFilter('all');
        setSortBy('newest');
    };

    return (
        <TeacherShell
            title={title}
            subtitle="Deneme havuzundan seçtiğiniz sorularla sınavlar oluşturun ve öğrenci sonuçlarını izleyin."
            badge={`${filteredAssignments.length} Deneme`}
            icon={<ClipboardCheck className="h-5 w-5 text-white" />}
            maxWidthClass="max-w-7xl"
            rightActions={
                <div className="flex flex-wrap items-center gap-2">
                    <Button
                        asChild
                        variant="outline"
                        className="h-11 touch-manipulation rounded-xl border-slate-200 bg-white px-4 font-bold text-slate-700 hover:bg-slate-50 cursor-pointer focus-visible:outline-none focus-visible:ring-4 focus-visible:ring-amber-400"
                    >
                        <Link href="/teacher/exam-questions">
                            <FileQuestion className="mr-1.5 h-4 w-4 text-violet-600" /> Deneme Havuzu
                        </Link>
                    </Button>
                    <Button
                        asChild
                        className="h-11 touch-manipulation rounded-xl bg-gradient-to-r from-emerald-500 via-teal-600 to-cyan-600 px-5 font-bold text-white shadow-md shadow-emerald-500/20 hover:brightness-105 cursor-pointer focus-visible:outline-none focus-visible:ring-4 focus-visible:ring-amber-400"
                    >
                        <Link href="/teacher/exams/new">
                            <PlusCircle className="mr-2 h-4 w-4" /> {buttonLabel}
                        </Link>
                    </Button>
                </div>
            }
        >
            <div className="space-y-5">
                {fetchError && (
                    <div className="flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-rose-200 bg-rose-50 p-4 font-semibold text-rose-700">
                        <span className="flex items-center gap-2 text-sm">
                            <X className="h-4 w-4 shrink-0" /> {fetchError}
                        </span>
                        <Button
                            type="button"
                            variant="outline"
                            size="sm"
                            onClick={fetchExams}
                            className="h-10 rounded-xl border-rose-200 bg-white font-bold text-rose-700 hover:bg-rose-100 cursor-pointer"
                        >
                            <RotateCcw className="mr-1.5 h-4 w-4" /> Tekrar Dene
                        </Button>
                    </div>
                )}

                {/* ÖZET PANOSU */}
                <section className="relative overflow-hidden rounded-3xl border border-indigo-200/70 bg-gradient-to-br from-white via-emerald-50/50 to-indigo-50/60 p-4 shadow-[0_18px_45px_-28px_rgba(16,185,129,0.45)] sm:p-5">
                    <span
                        aria-hidden
                        className="pointer-events-none absolute inset-x-0 top-0 h-1.5 bg-gradient-to-r from-emerald-500 via-teal-500 to-indigo-500"
                    />
                    <div
                        aria-hidden
                        className="pointer-events-none absolute -right-16 -top-20 h-56 w-56 rounded-full bg-emerald-200/35 blur-3xl"
                    />

                    <div className="relative flex flex-wrap items-center justify-between gap-3">
                        <div className="flex min-w-0 items-center gap-3">
                            <span className="flex h-12 w-12 shrink-0 items-center justify-center rounded-2xl bg-gradient-to-br from-emerald-500 via-teal-600 to-cyan-600 text-white shadow-lg shadow-emerald-500/25 ring-1 ring-white/30">
                                <ClipboardCheck className="h-6 w-6" />
                            </span>
                            <div>
                                <h2 className="font-headline text-lg font-black tracking-tight text-slate-900 sm:text-xl">
                                    Deneme Sınavları Merkezi
                                </h2>
                                <p className="text-xs font-semibold text-slate-500 sm:text-sm">
                                    Oluşturduğunuz denemeleri yönetin, düzenleyin ve öğrenci sonuçlarını takip edin.
                                </p>
                            </div>
                        </div>
                        {stats.activeCount > 0 && (
                            <span className="inline-flex min-h-[40px] items-center gap-2 rounded-2xl border border-emerald-200 bg-emerald-50 px-3.5 text-xs font-black text-emerald-700">
                                <span className="h-2 w-2 rounded-full bg-emerald-500" />
                                {stats.activeCount} aktif deneme
                            </span>
                        )}
                    </div>

                    <div className="relative mt-4 grid grid-cols-2 gap-2.5 lg:grid-cols-4">
                        <ExamStat
                            icon={<ClipboardCheck className="h-4 w-4" />}
                            label="Toplam Deneme"
                            value={stats.total}
                            hint={`${availableClasses.length} farklı sınıf`}
                            iconClass="border-indigo-200 bg-indigo-50 text-indigo-700"
                        />
                        <ExamStat
                            icon={<CheckCircle2 className="h-4 w-4" />}
                            label="Toplam Soru"
                            value={stats.totalQuestions}
                            hint="Tüm denemelerdeki sorular"
                            iconClass="border-emerald-200 bg-emerald-50 text-emerald-700"
                        />
                        <ExamStat
                            icon={<Users className="h-4 w-4" />}
                            label="Öğrenci"
                            value={stats.uniqueStudents}
                            hint="En az bir denemeye atanan"
                            iconClass="border-violet-200 bg-violet-50 text-violet-700"
                        />
                        <ExamStat
                            icon={<Timer className="h-4 w-4" />}
                            label="Aktif Deneme"
                            value={stats.activeCount}
                            hint="Şu anda uygulanabilir"
                            iconClass="border-amber-200 bg-amber-50 text-amber-700"
                        />
                    </div>
                </section>

                {/* ARAMA & FİLTRE PANELİ */}
                <Card className="overflow-hidden rounded-3xl border-slate-200/80 bg-white shadow-sm">
                    <CardContent className="space-y-4 p-4 sm:p-5">
                        <div className="flex flex-col gap-3 lg:flex-row lg:items-center lg:justify-between">
                            <div className="relative w-full lg:max-w-md">
                                <Search className="pointer-events-none absolute left-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400" />
                                <Input
                                    placeholder="Deneme başlığı, ders veya sınıf ara..."
                                    value={searchQuery}
                                    onChange={(e) => setSearchQuery(e.target.value)}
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
                                <div className="inline-flex items-center gap-1 rounded-2xl border border-slate-200 bg-slate-50 p-1">
                                    {([
                                        { key: 'newest', label: 'Yeni' },
                                        { key: 'oldest', label: 'Eski' },
                                        { key: 'title', label: 'A-Z' },
                                        { key: 'questions', label: 'Soru' },
                                    ] as { key: SortKey; label: string }[]).map(opt => (
                                        <button
                                            key={opt.key}
                                            type="button"
                                            onClick={() => setSortBy(opt.key)}
                                            aria-pressed={sortBy === opt.key}
                                            className={cn(
                                                'inline-flex h-9 touch-manipulation items-center rounded-xl px-3 text-xs font-black transition-all cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-amber-400',
                                                sortBy === opt.key
                                                    ? 'bg-indigo-600 text-white shadow-sm'
                                                    : 'text-slate-500 hover:bg-white hover:text-slate-800'
                                            )}
                                        >
                                            {opt.label}
                                        </button>
                                    ))}
                                </div>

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
                                        ({filteredAssignments.length} deneme)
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
                                            'inline-flex min-h-[52px] w-full touch-manipulation items-center justify-center gap-2 rounded-2xl border-2 border-b-4 px-3 text-sm font-black transition-all active:translate-y-[2px] active:scale-[0.98] cursor-pointer focus-visible:outline-none focus-visible:ring-4 focus-visible:ring-amber-400',
                                            classFilter === 'all'
                                                ? 'border-transparent border-b-slate-900/30 bg-gradient-to-br from-slate-800 via-slate-900 to-indigo-950 text-white shadow-lg shadow-slate-900/20'
                                                : 'border-slate-200 border-b-slate-300 bg-white text-slate-700 hover:border-indigo-300 hover:bg-indigo-50/70'
                                        )}
                                    >
                                        {classFilter === 'all' && <CheckCircle2 className="h-4 w-4" />}
                                        Tüm Sınıflar
                                    </button>
                                    {availableClasses.map((c) => {
                                        const active = classFilter === c;
                                        return (
                                            <button
                                                key={c}
                                                type="button"
                                                onClick={() => setClassFilter(c)}
                                                aria-pressed={active}
                                                className={cn(
                                                    'inline-flex min-h-[52px] w-full touch-manipulation items-center justify-center gap-2 rounded-2xl border-2 border-b-4 px-3 text-sm font-black transition-all active:translate-y-[2px] active:scale-[0.98] cursor-pointer focus-visible:outline-none focus-visible:ring-4 focus-visible:ring-amber-400',
                                                    active
                                                        ? 'border-transparent border-b-black/20 bg-gradient-to-br from-indigo-600 via-violet-600 to-fuchsia-600 text-white shadow-lg shadow-indigo-500/25'
                                                        : 'border-slate-200 border-b-slate-300 bg-white text-slate-700 hover:border-indigo-300 hover:bg-indigo-50/70'
                                                )}
                                            >
                                                {active && <CheckCircle2 className="h-4 w-4" />}
                                                {c}
                                            </button>
                                        );
                                    })}
                                </div>
                            </div>
                        )}
                    </CardContent>
                </Card>

                {/* İÇERİK */}
                {isLoading ? (
                    <div className="grid grid-cols-1 gap-4 md:grid-cols-2 xl:grid-cols-3">
                        {[1, 2, 3, 4, 5, 6].map((i) => (
                            <div key={i} className="h-72 animate-pulse rounded-3xl border border-slate-200/70 bg-white/80" />
                        ))}
                    </div>
                ) : filteredAssignments.length > 0 ? (
                    <div className="grid grid-cols-1 gap-4 md:grid-cols-2 xl:grid-cols-3">
                        {filteredAssignments.map((assignment, index) => {
                            const gradient = CARD_GRADIENTS[index % CARD_GRADIENTS.length];
                            const iconBox = CARD_ICON_BOXES[index % CARD_ICON_BOXES.length];
                            const startDate = toDateSafe(assignment.startDate);
                            const dueDate = toDateSafe(assignment.dueDate);
                            const now = new Date();
                            const status = dueDate && dueDate < now
                                ? { label: 'Süresi Doldu', className: 'border-slate-200 bg-slate-100 text-slate-600' }
                                : startDate && startDate > now
                                    ? { label: 'Başlayacak', className: 'border-sky-200 bg-sky-50 text-sky-700' }
                                    : { label: 'Aktif', className: 'border-emerald-200 bg-emerald-50 text-emerald-700' };
                            const thresholds = (assignment.rewardThresholds || [])
                                .filter(t => t.rate > 0)
                                .sort((a, b) => a.rate - b.rate);

                            return (
                                <Card
                                    key={assignment.id}
                                    className="group relative flex flex-col overflow-hidden rounded-3xl border-slate-200/80 bg-white shadow-[0_10px_28px_-20px_rgba(15,23,42,0.4)] transition-all duration-200 hover:-translate-y-1 hover:border-indigo-200 hover:shadow-[0_22px_45px_-22px_rgba(79,70,229,0.45)]"
                                >
                                    <span aria-hidden className={cn('h-1.5 w-full bg-gradient-to-r', gradient)} />

                                    <CardHeader className="space-y-3 p-4 pb-3">
                                        <div className="flex items-start justify-between gap-2">
                                            <div className="flex min-w-0 items-center gap-3">
                                                <span className={cn('flex h-11 w-11 shrink-0 items-center justify-center rounded-2xl border-2 transition-transform duration-200 group-hover:scale-105', iconBox)}>
                                                    <FileQuestion className="h-5 w-5" />
                                                </span>
                                                <div className="flex min-w-0 flex-col gap-1">
                                                    <span className={cn('inline-flex w-fit items-center gap-1 rounded-lg border px-2 py-0.5 text-[10px] font-black uppercase tracking-wider', status.className)}>
                                                        <span className={cn(
                                                            'h-1.5 w-1.5 rounded-full',
                                                            status.label === 'Aktif' ? 'bg-emerald-500' : status.label === 'Başlayacak' ? 'bg-sky-500' : 'bg-slate-400'
                                                        )} />
                                                        {status.label}
                                                    </span>
                                                    {assignment.duration && (
                                                        <span className="inline-flex items-center gap-1 text-[11px] font-bold text-slate-500">
                                                            <Clock className="h-3 w-3" /> {assignment.duration} dakika
                                                        </span>
                                                    )}
                                                </div>
                                            </div>
                                            {assignment.duration && (
                                                <Badge variant="outline" className="shrink-0 rounded-lg border-indigo-200 bg-indigo-50 text-[11px] font-black text-indigo-700">
                                                    {assignment.duration} Dk
                                                </Badge>
                                            )}
                                        </div>

                                        <div className="space-y-1.5">
                                            <h3 className="line-clamp-2 text-base font-black leading-snug text-slate-900 transition-colors group-hover:text-indigo-700" title={assignment.title}>
                                                {assignment.title}
                                            </h3>
                                            <div className="flex flex-wrap items-center gap-1.5">
                                                {assignment.className && (
                                                    <Badge variant="outline" className="gap-1 rounded-lg border-indigo-200 bg-indigo-50 text-[11px] font-bold text-indigo-700">
                                                        <GraduationCap className="h-3 w-3" /> {assignment.className}
                                                    </Badge>
                                                )}
                                                {assignment.courseName && (
                                                    <Badge variant="outline" className="gap-1 rounded-lg border-slate-200 bg-slate-50 text-[11px] font-bold text-slate-600">
                                                        <BookOpen className="h-3 w-3" /> {assignment.courseName}
                                                    </Badge>
                                                )}
                                            </div>
                                        </div>
                                    </CardHeader>

                                    <CardContent className="flex flex-1 flex-col gap-3 px-4 pb-3 pt-0">
                                        <div className="grid grid-cols-2 gap-2">
                                            <div className="flex items-center gap-2 rounded-xl border border-emerald-100 bg-emerald-50/70 px-3 py-2">
                                                <CheckCircle2 className="h-4 w-4 shrink-0 text-emerald-600" />
                                                <div className="min-w-0">
                                                    <p className="text-sm font-black leading-none text-emerald-700">{assignment.questionIds?.length || 0}</p>
                                                    <p className="text-[10px] font-bold text-emerald-600/80">Soru</p>
                                                </div>
                                            </div>
                                            <div className="flex items-center gap-2 rounded-xl border border-violet-100 bg-violet-50/70 px-3 py-2">
                                                <Users className="h-4 w-4 shrink-0 text-violet-600" />
                                                <div className="min-w-0">
                                                    <p className="text-sm font-black leading-none text-violet-700">{assignment.assignedTo?.length || 0}</p>
                                                    <p className="text-[10px] font-bold text-violet-600/80">Öğrenci</p>
                                                </div>
                                            </div>
                                        </div>

                                        <div className="space-y-1.5 text-[11px] font-semibold text-slate-500">
                                            {startDate && (
                                                <div className="flex items-center gap-1.5">
                                                    <CalendarIcon className="h-3.5 w-3.5 shrink-0 text-indigo-500" />
                                                    Başlangıç: {format(startDate, 'd MMM yyyy', { locale: tr })}
                                                </div>
                                            )}
                                            {dueDate && (
                                                <div className="flex items-center gap-1.5">
                                                    <Clock className="h-3.5 w-3.5 shrink-0 text-rose-500" />
                                                    Bitiş: {format(dueDate, 'd MMM yyyy', { locale: tr })}
                                                </div>
                                            )}
                                        </div>

                                        {thresholds.length > 0 && (
                                            <div className="flex flex-wrap items-center gap-1.5">
                                                <Sparkles className="h-3.5 w-3.5 text-amber-500" />
                                                {thresholds.slice(0, 3).map((t, i) => (
                                                    <span
                                                        key={`${t.rate}-${i}`}
                                                        className="rounded-lg border border-amber-200 bg-amber-50 px-2 py-0.5 text-[10px] font-black text-amber-700"
                                                    >
                                                        %{t.rate} → {t.points} XP
                                                    </span>
                                                ))}
                                            </div>
                                        )}
                                    </CardContent>

                                    <CardFooter className="flex items-center gap-1.5 border-t border-slate-100 bg-slate-50/80 p-3">
                                        <Button
                                            asChild
                                            size="sm"
                                            className="h-11 flex-1 touch-manipulation rounded-xl bg-gradient-to-r from-indigo-600 via-violet-600 to-fuchsia-600 text-xs font-bold text-white shadow-sm hover:brightness-105 focus-visible:outline-none focus-visible:ring-4 focus-visible:ring-amber-400"
                                        >
                                            <Link href={`/teacher/assignments/${assignment.id}`}>
                                                Detaylar <ArrowRight className="ml-1.5 h-4 w-4" />
                                            </Link>
                                        </Button>

                                        <Button
                                            asChild
                                            variant="outline"
                                            size="icon"
                                            title="Denemeyi düzenle"
                                            aria-label={`${assignment.title} denemesini düzenle`}
                                            className="h-11 w-11 touch-manipulation rounded-xl border-slate-200 bg-white text-slate-600 hover:border-indigo-300 hover:text-indigo-700 cursor-pointer focus-visible:outline-none focus-visible:ring-4 focus-visible:ring-indigo-300"
                                        >
                                            <Link href={`/teacher/exams/edit/${assignment.id}`}>
                                                <FilePenLine className="h-4 w-4" />
                                            </Link>
                                        </Button>

                                        <AlertDialog>
                                            <AlertDialogTrigger asChild>
                                                <Button
                                                    variant="outline"
                                                    size="icon"
                                                    title="Denemeyi sil"
                                                    aria-label={`${assignment.title} denemesini sil`}
                                                    disabled={deletingId === assignment.id}
                                                    className="h-11 w-11 touch-manipulation rounded-xl border-slate-200 bg-white text-slate-500 hover:border-rose-300 hover:bg-rose-50 hover:text-rose-600 cursor-pointer focus-visible:outline-none focus-visible:ring-4 focus-visible:ring-rose-300"
                                                >
                                                    {deletingId === assignment.id ? <Loader2 className="h-4 w-4 animate-spin" /> : <Trash2 className="h-4 w-4" />}
                                                </Button>
                                            </AlertDialogTrigger>
                                            <AlertDialogContent className="overflow-hidden rounded-3xl border-slate-200 bg-white text-slate-900">
                                                <span aria-hidden className="absolute inset-x-0 top-0 h-1.5 bg-gradient-to-r from-rose-500 to-red-600" />
                                                <AlertDialogHeader>
                                                    <AlertDialogTitle className="flex items-center gap-2 text-lg font-black">
                                                        <span className="flex h-10 w-10 items-center justify-center rounded-2xl bg-rose-50 text-rose-600">
                                                            <Trash2 className="h-5 w-5" />
                                                        </span>
                                                        Emin misiniz?
                                                    </AlertDialogTitle>
                                                    <AlertDialogDescription className="text-sm font-medium text-slate-600">
                                                        &quot;{assignment.title}&quot; sınavını silmek istediğinizden emin misiniz? Bu işlem geri alınamaz.
                                                    </AlertDialogDescription>
                                                </AlertDialogHeader>
                                                <AlertDialogFooter>
                                                    <AlertDialogCancel className="h-11 rounded-xl border-slate-200 font-bold text-slate-700 cursor-pointer">İptal</AlertDialogCancel>
                                                    <AlertDialogAction
                                                        onClick={() => handleDelete(assignment.id)}
                                                        disabled={deletingId === assignment.id}
                                                        className="h-11 rounded-xl border-none bg-gradient-to-r from-rose-500 to-red-600 font-bold text-white hover:brightness-105 cursor-pointer"
                                                    >
                                                        {deletingId === assignment.id && <Loader2 className="mr-2 h-4 w-4 animate-spin" />}
                                                        Evet, Sil
                                                    </AlertDialogAction>
                                                </AlertDialogFooter>
                                            </AlertDialogContent>
                                        </AlertDialog>
                                    </CardFooter>
                                </Card>
                            );
                        })}
                    </div>
                ) : (
                    !fetchError && (
                        <div className="flex flex-col items-center justify-center gap-4 rounded-3xl border-2 border-dashed border-slate-200 bg-white/80 px-6 py-16 text-center">
                            <span className="flex h-16 w-16 items-center justify-center rounded-3xl bg-gradient-to-br from-indigo-50 to-fuchsia-50 text-indigo-400">
                                <FileQuestion className="h-8 w-8" />
                            </span>
                            <div>
                                <h3 className="text-lg font-black text-slate-800">
                                    {assignments.length === 0
                                        ? 'Henüz deneme sınavı oluşturmadınız'
                                        : 'Bu filtrelerle eşleşen deneme bulunamadı'}
                                </h3>
                                <p className="mt-1 text-sm font-medium text-slate-500">
                                    {assignments.length === 0
                                        ? 'Deneme havuzundaki sorulardan yeni bir sınav oluşturarak başlayın.'
                                        : 'Arama veya sınıf filtresini değiştirip tekrar deneyin.'}
                                </p>
                            </div>
                            {assignments.length === 0 ? (
                                <div className="flex flex-wrap items-center justify-center gap-2">
                                    <Button
                                        asChild
                                        className="h-12 touch-manipulation rounded-xl bg-gradient-to-r from-emerald-500 via-teal-600 to-cyan-600 px-5 font-bold text-white shadow-md hover:brightness-105 cursor-pointer"
                                    >
                                        <Link href="/teacher/exams/new">
                                            <PlusCircle className="mr-2 h-4 w-4" /> Yeni Deneme Oluştur
                                        </Link>
                                    </Button>
                                    <Button
                                        asChild
                                        variant="outline"
                                        className="h-12 touch-manipulation rounded-xl border-slate-200 bg-white px-5 font-bold text-slate-700 hover:bg-slate-50 cursor-pointer"
                                    >
                                        <Link href="/teacher/exam-questions">
                                            <Layers className="mr-2 h-4 w-4 text-violet-600" /> Deneme Havuzuna Git
                                        </Link>
                                    </Button>
                                </div>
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
                    )
                )}
            </div>
        </TeacherShell>
    );
}
