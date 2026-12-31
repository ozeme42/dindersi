'use client';

import React, { Suspense, useEffect, useMemo, useState } from 'react';
import Link from 'next/link';
import {
    ArrowLeft,
    Award,
    BarChart3,
    BookOpen,
    CheckCircle2,
    ChevronDown,
    ChevronUp,
    Clock,
    Compass,
    FileText,
    Gamepad2,
    HelpCircle,
    PlayCircle,
    Search,
    Sparkles,
    Star,
    Target,
    Trophy,
    Zap,
} from 'lucide-react';
import { useAuth } from '@/context/auth-context';
import {
    getStudentLearningMatrix,
    type StudentCourseProgressReport,
    type StudentTopicProgressRow,
} from './actions';
import { Button } from '@/components/ui/button';
import { Badge } from '@/components/ui/badge';
import { Input } from '@/components/ui/input';
import {
    Select,
    SelectContent,
    SelectItem,
    SelectTrigger,
    SelectValue,
} from '@/components/ui/select';
import { cn } from '@/lib/utils';

type StatusFilter = 'all' | 'master' | 'pending_lesson' | 'pending_qb' | 'active_games';

const MASTERY_META: Record<
    StudentTopicProgressRow['masteryLevel'],
    { label: string; badgeCls: string; barCls: string }
> = {
    master: {
        label: 'Usta',
        badgeCls: 'bg-emerald-100 text-emerald-800 border-emerald-300',
        barCls: 'from-emerald-400 to-teal-500',
    },
    good: {
        label: 'Çok İyi',
        badgeCls: 'bg-sky-100 text-sky-800 border-sky-300',
        barCls: 'from-sky-400 to-indigo-500',
    },
    developing: {
        label: 'Gelişiyor',
        badgeCls: 'bg-amber-100 text-amber-800 border-amber-300',
        barCls: 'from-amber-400 to-orange-500',
    },
    not_started: {
        label: 'Başlanmadı',
        badgeCls: 'bg-slate-100 text-slate-600 border-slate-200',
        barCls: 'from-slate-300 to-slate-400',
    },
};

function DifficultyMiniPills({ row }: { row: StudentTopicProgressRow }) {
    const levels = [
        { key: 'Kolay', data: row.questionBank.easy, cls: 'bg-emerald-50 border-emerald-200 text-emerald-800' },
        { key: 'Orta', data: row.questionBank.medium, cls: 'bg-sky-50 border-sky-200 text-sky-800' },
        { key: 'Zor', data: row.questionBank.hard, cls: 'bg-violet-50 border-violet-200 text-violet-800' },
    ];

    return (
        <div className="flex flex-wrap items-center gap-2">
            {levels.map((lvl) => (
                <div
                    key={lvl.key}
                    className={cn(
                        'px-2.5 py-1.5 rounded-xl border text-xs font-bold flex items-center gap-2',
                        lvl.cls
                    )}
                >
                    <span>{lvl.key}:</span>
                    <span className="font-black tabular-nums">
                        {lvl.data.passed}/{lvl.data.total} Test
                    </span>
                    {lvl.data.attempted > 0 && (
                        <span className="opacity-80 tabular-nums">(%{lvl.data.accuracyPct})</span>
                    )}
                </div>
            ))}
        </div>
    );
}

function StudentProgressMatrixContent() {
    const { user, loading } = useAuth();
    const [isLoading, setIsLoading] = useState(true);
    const [error, setError] = useState<string | null>(null);
    const [gradeName, setGradeName] = useState('');
    const [courses, setCourses] = useState<StudentCourseProgressReport[]>([]);
    const [selectedCourseId, setSelectedCourseId] = useState<string>('');
    const [selectedUnitId, setSelectedUnitId] = useState<string>('all');
    const [statusFilter, setStatusFilter] = useState<StatusFilter>('all');
    const [searchQuery, setSearchQuery] = useState('');
    const [expandedTopics, setExpandedTopics] = useState<Record<string, boolean>>({});
    const [showFormulaInfo, setShowFormulaInfo] = useState(false);

    useEffect(() => {
        if (loading) return;
        if (!user?.uid) {
            setIsLoading(false);
            return;
        }

        let cancelled = false;
        const cacheKey = `learning_matrix_v1_${user.uid}`;

        const applyMatrix = (grade: string, matrixCourses: StudentCourseProgressReport[]) => {
            setGradeName(grade);
            setCourses(matrixCourses);
            if (matrixCourses.length > 0) {
                setSelectedCourseId((prev) =>
                    prev && matrixCourses.some((c) => c.courseId === prev)
                        ? prev
                        : matrixCourses[0].courseId
                );
            }
        };

        async function loadMatrix() {
            try {
                const cachedRaw = sessionStorage.getItem(cacheKey);
                if (cachedRaw) {
                    const parsed = JSON.parse(cachedRaw);
                    if (parsed?.timestamp && Date.now() - parsed.timestamp < 2 * 60 * 1000 && Array.isArray(parsed.courses)) {
                        if (cancelled) return;
                        applyMatrix(parsed.gradeName || '', parsed.courses);
                        setIsLoading(false);
                        return;
                    }
                }
            } catch {}

            setIsLoading(true);
            setError(null);
            const authUser = user as any;
            const res = await getStudentLearningMatrix(user!.uid, user!.class, {
                completedTopics: Array.isArray(authUser?.completedTopics) ? authUser.completedTopics : [],
                topicCompletionCounts: authUser?.topicCompletionCounts || {},
            });
            if (cancelled) return;

            if (!res.success) {
                setError(res.error || 'Veriler alınamadı.');
                setCourses([]);
            } else {
                applyMatrix(res.gradeName, res.courses);
                try {
                    sessionStorage.setItem(cacheKey, JSON.stringify({
                        gradeName: res.gradeName,
                        courses: res.courses,
                        timestamp: Date.now(),
                    }));
                } catch {}
            }
            setIsLoading(false);
        }

        loadMatrix();
        return () => {
            cancelled = true;
        };
    }, [user?.uid, user?.class, loading]);

    const activeCourse = useMemo(
        () => courses.find((c) => c.courseId === selectedCourseId) || courses[0] || null,
        [courses, selectedCourseId]
    );

    useEffect(() => {
        setSelectedUnitId('all');
        setExpandedTopics({});
    }, [selectedCourseId]);

    const filteredUnits = useMemo(() => {
        if (!activeCourse) return [];
        const q = searchQuery.trim().toLocaleLowerCase('tr-TR');

        return activeCourse.units
            .filter((u) => selectedUnitId === 'all' || u.unitId === selectedUnitId)
            .map((unit) => {
                const topics = unit.topics.filter((t) => {
                    if (q) {
                        const matchesTitle =
                            t.topicTitle.toLocaleLowerCase('tr-TR').includes(q) ||
                            unit.unitTitle.toLocaleLowerCase('tr-TR').includes(q);
                        if (!matchesTitle) return false;
                    }
                    if (statusFilter === 'master') return t.successScore >= 80;
                    if (statusFilter === 'pending_lesson') return !t.lesson.studied;
                    if (statusFilter === 'pending_qb')
                        return t.questionBank.totalTests > 0 && t.questionBank.passedTests < t.questionBank.totalTests;
                    if (statusFilter === 'active_games') return t.activities.playsCount > 0;
                    return true;
                });
                return { ...unit, topics };
            })
            .filter((u) => u.topics.length > 0);
    }, [activeCourse, selectedUnitId, statusFilter, searchQuery]);

    const toggleExpand = (topicId: string) => {
        setExpandedTopics((prev) => ({ ...prev, [topicId]: !prev[topicId] }));
    };

    if (loading || isLoading) {
        return (
            <div className="flex min-h-[100dvh] w-full items-center justify-center bg-gradient-to-b from-[#eff6ff] via-[#f7faff] to-[#eef2ff]">
                <div className="flex flex-col items-center gap-3">
                    <div className="w-14 h-14 rounded-2xl bg-gradient-to-br from-sky-500 to-indigo-600 flex items-center justify-center shadow-lg">
                        <BarChart3 className="h-6 w-6 text-white animate-pulse" />
                    </div>
                    <p className="text-slate-500 font-extrabold text-xs tracking-[0.16em] uppercase">
                        Başarı Tablon Hazırlanıyor
                    </p>
                </div>
            </div>
        );
    }

    if (!user) {
        return (
            <div className="flex min-h-[100dvh] items-center justify-center flex-col gap-4 bg-[#f2f7ff] p-4 text-center">
                <p className="text-slate-600 font-semibold">Başarı tablonu görmek için giriş yapmalısın.</p>
                <Button asChild className="bg-sky-500 hover:bg-sky-600 text-white rounded-xl font-bold">
                    <Link href="/login">Giriş Yap</Link>
                </Button>
            </div>
        );
    }

    const totalStudiedPct =
        activeCourse && activeCourse.totalTopics > 0
            ? Math.round((activeCourse.studiedTopics / activeCourse.totalTopics) * 100)
            : 0;
    const totalQbPct =
        activeCourse && activeCourse.totalTests > 0
            ? Math.round((activeCourse.passedTests / activeCourse.totalTests) * 100)
            : 0;

    return (
        <div className="min-h-[100dvh] bg-gradient-to-b from-[#eff6ff] via-[#f7faff] to-[#eef2ff] text-slate-900 pb-28 md:pb-12 relative overflow-x-hidden font-sans">
            {/* Arka Plan Işıkları */}
            <div className="fixed inset-0 pointer-events-none z-0 overflow-hidden">
                <div className="absolute -top-36 left-1/3 w-[520px] h-[360px] bg-sky-200/45 rounded-full blur-[110px]" />
                <div className="absolute top-1/3 -right-28 w-[380px] h-[380px] bg-emerald-200/35 rounded-full blur-[110px]" />
                <div className="absolute bottom-0 -left-24 w-[360px] h-[320px] bg-violet-200/30 rounded-full blur-[100px]" />
            </div>

            <div className="relative z-10 max-w-6xl mx-auto px-3.5 sm:px-6 lg:px-8 pt-4 sm:pt-6 space-y-5">
                {/* ══ 1. ÜST BAŞLIK BAR ══ */}
                <div className="flex flex-wrap items-center justify-between gap-3">
                    <div className="flex items-center gap-3 min-w-0">
                        <Button
                            variant="outline"
                            size="icon"
                            asChild
                            className="bg-white border-2 border-slate-200 border-b-[3px] border-b-slate-300 text-slate-600 hover:text-slate-900 hover:bg-slate-50 rounded-xl shrink-0"
                        >
                            <Link href="/student" aria-label="Ana Sayfaya Dön">
                                <ArrowLeft className="h-5 w-5" />
                            </Link>
                        </Button>
                        <div className="min-w-0">
                            <div className="flex flex-wrap items-center gap-2">
                                <h1 className="text-xl sm:text-3xl font-headline font-black tracking-tight text-slate-900">
                                    Başarı &amp; Gelişim Tablom
                                </h1>
                                {gradeName && (
                                    <Badge className="bg-sky-100 text-sky-800 border border-sky-200 font-extrabold text-[11px] px-2.5 py-0.5 rounded-full">
                                        {gradeName}
                                    </Badge>
                                )}
                            </div>
                            <p className="text-slate-500 text-xs sm:text-sm font-semibold mt-0.5">
                                Konu çalışma, soru bankası ve etkinlik başarılarını tek tabloda gör.
                            </p>
                        </div>
                    </div>

                    <button
                        type="button"
                        onClick={() => setShowFormulaInfo((v) => !v)}
                        className="inline-flex items-center gap-1.5 px-3 py-2 rounded-xl bg-white border-2 border-slate-200 hover:border-sky-300 text-slate-700 font-bold text-xs shadow-xs cursor-pointer transition-colors"
                    >
                        <HelpCircle className="w-4 h-4 text-sky-500" />
                        <span>Başarı Puanı Nasıl Hesaplanır?</span>
                    </button>
                </div>

                {showFormulaInfo && (
                    <div className="rounded-2xl bg-white/95 border-2 border-sky-200 p-4 shadow-sm text-xs sm:text-sm text-slate-700 space-y-2 animate-in fade-in slide-in-from-top-2 duration-200">
                        <p className="font-black text-slate-900 flex items-center gap-2">
                            <Sparkles className="w-4 h-4 text-amber-500" />
                            Konu Başarı Puanı (%0 – %100) Formülü
                        </p>
                        <div className="grid grid-cols-1 sm:grid-cols-3 gap-2.5">
                            <div className="p-2.5 rounded-xl bg-emerald-50 border border-emerald-200">
                                <span className="font-black text-emerald-800 block">📖 %30 Konu Çalışma</span>
                                <span className="text-xs text-emerald-700">Konu anlatım akışını tamamladığında tam puan alırsın.</span>
                            </div>
                            <div className="p-2.5 rounded-xl bg-sky-50 border border-sky-200">
                                <span className="font-black text-sky-800 block">🎯 %45 Soru Bankası</span>
                                <span className="text-xs text-sky-700">Geçilen test oranı (%30) ve doğru cevap yüzdesinden (%15) gelir.</span>
                            </div>
                            <div className="p-2.5 rounded-xl bg-violet-50 border border-violet-200">
                                <span className="font-black text-violet-800 block">🎮 %25 Etkinlik &amp; Oyun</span>
                                <span className="text-xs text-violet-700">O konuda oynadığın farklı oyun/etkinlik sayısına göre artar (3+ oyun tam puan).</span>
                            </div>
                        </div>
                        <p className="text-[11px] text-slate-500 font-medium">
                            * Soru bankası testi henüz eklenmemiş konularda %55 Konu Çalışma + %45 Etkinlik ağırlığı kullanılır.
                        </p>
                    </div>
                )}

                {error && (
                    <div className="rounded-2xl bg-rose-50 border-2 border-rose-200 p-4 text-rose-700 font-bold text-sm">
                        {error}
                    </div>
                )}

                {/* ══ 2. DERS SEÇİM SEKMELERİ ══ */}
                {courses.length > 0 && (
                    <div className="flex flex-wrap items-center gap-2">
                        {courses.map((course) => {
                            const isSelected = activeCourse?.courseId === course.courseId;
                            return (
                                <button
                                    key={course.courseId}
                                    type="button"
                                    onClick={() => setSelectedCourseId(course.courseId)}
                                    className={cn(
                                        'px-4 py-2.5 rounded-2xl border-2 text-xs sm:text-sm font-black transition-all cursor-pointer flex items-center gap-2 shadow-xs',
                                        isSelected
                                            ? 'bg-gradient-to-r from-sky-500 to-indigo-600 text-white border-sky-400 border-b-[4px] border-b-indigo-800 shadow-md'
                                            : 'bg-white hover:bg-slate-50 text-slate-700 border-slate-200 border-b-[3px] border-b-slate-300'
                                    )}
                                >
                                    <BookOpen className={cn('w-4 h-4 shrink-0', isSelected ? 'text-white' : 'text-sky-500')} />
                                    <span>{course.courseTitle}</span>
                                    <span
                                        className={cn(
                                            'px-2 py-0.5 rounded-full text-[11px] font-black tabular-nums',
                                            isSelected ? 'bg-white/20 text-white' : 'bg-slate-100 text-slate-600'
                                        )}
                                    >
                                        %{course.avgSuccessScore}
                                    </span>
                                </button>
                            );
                        })}
                    </div>
                )}

                {activeCourse ? (
                    <>
                        {/* ══ 3. ÖZET KPI BENTO KARTLARI ══ */}
                        <div className="grid grid-cols-2 lg:grid-cols-4 gap-3 sm:gap-4">
                            <div className="rounded-3xl bg-white border-2 border-emerald-200/80 border-b-[4px] border-b-emerald-300/80 p-3.5 sm:p-4 shadow-sm">
                                <div className="flex items-center justify-between mb-2">
                                    <span className="text-[11px] font-extrabold uppercase tracking-wider text-emerald-700">
                                        Konu Çalışma
                                    </span>
                                    <div className="w-8 h-8 rounded-xl bg-emerald-100 text-emerald-600 flex items-center justify-center">
                                        <BookOpen className="w-4 h-4" />
                                    </div>
                                </div>
                                <div className="flex items-baseline gap-1.5">
                                    <span className="text-2xl font-black text-slate-900 tabular-nums">
                                        {activeCourse.studiedTopics}
                                    </span>
                                    <span className="text-xs font-bold text-slate-400 tabular-nums">
                                        / {activeCourse.totalTopics} Konu
                                    </span>
                                </div>
                                <div className="mt-2.5 h-2 rounded-full bg-emerald-50 border border-emerald-200/70 overflow-hidden">
                                    <div
                                        className="h-full bg-gradient-to-r from-emerald-400 to-teal-500 rounded-full transition-all duration-500"
                                        style={{ width: `${totalStudiedPct}%` }}
                                    />
                                </div>
                            </div>

                            <div className="rounded-3xl bg-white border-2 border-sky-200/80 border-b-[4px] border-b-sky-300/80 p-3.5 sm:p-4 shadow-sm">
                                <div className="flex items-center justify-between mb-2">
                                    <span className="text-[11px] font-extrabold uppercase tracking-wider text-sky-700">
                                        Soru Bankası
                                    </span>
                                    <div className="w-8 h-8 rounded-xl bg-sky-100 text-sky-600 flex items-center justify-center">
                                        <Target className="w-4 h-4" />
                                    </div>
                                </div>
                                <div className="flex items-baseline justify-between gap-1">
                                    <div>
                                        <span className="text-2xl font-black text-slate-900 tabular-nums">
                                            {activeCourse.passedTests}
                                        </span>
                                        <span className="text-xs font-bold text-slate-400 tabular-nums ml-1">
                                            / {activeCourse.totalTests} Test
                                        </span>
                                    </div>
                                    <Badge className="bg-sky-50 text-sky-700 border border-sky-200 text-[10px] font-black tabular-nums">
                                        %{activeCourse.accuracyPct} Doğru
                                    </Badge>
                                </div>
                                <div className="mt-2.5 h-2 rounded-full bg-sky-50 border border-sky-200/70 overflow-hidden">
                                    <div
                                        className="h-full bg-gradient-to-r from-sky-400 to-indigo-500 rounded-full transition-all duration-500"
                                        style={{ width: `${totalQbPct}%` }}
                                    />
                                </div>
                            </div>

                            <div className="rounded-3xl bg-white border-2 border-violet-200/80 border-b-[4px] border-b-violet-300/80 p-3.5 sm:p-4 shadow-sm">
                                <div className="flex items-center justify-between mb-2">
                                    <span className="text-[11px] font-extrabold uppercase tracking-wider text-violet-700">
                                        Etkinlik &amp; Oyun
                                    </span>
                                    <div className="w-8 h-8 rounded-xl bg-violet-100 text-violet-600 flex items-center justify-center">
                                        <Gamepad2 className="w-4 h-4" />
                                    </div>
                                </div>
                                <div className="flex items-baseline gap-1.5">
                                    <span className="text-2xl font-black text-slate-900 tabular-nums">
                                        {activeCourse.totalActivityPlays}
                                    </span>
                                    <span className="text-xs font-bold text-slate-400">Oyun Oynandı</span>
                                </div>
                                <p className="text-[11px] font-bold text-violet-700 mt-2 truncate">
                                    {activeCourse.topicsWithActivity} / {activeCourse.totalTopics} konuda etkinlik yapıldı
                                </p>
                            </div>

                            <div className="rounded-3xl bg-white border-2 border-amber-200/80 border-b-[4px] border-b-amber-300/80 p-3.5 sm:p-4 shadow-sm">
                                <div className="flex items-center justify-between mb-2">
                                    <span className="text-[11px] font-extrabold uppercase tracking-wider text-amber-700">
                                        Genel Başarı
                                    </span>
                                    <div className="w-8 h-8 rounded-xl bg-amber-100 text-amber-600 flex items-center justify-center">
                                        <Trophy className="w-4 h-4" />
                                    </div>
                                </div>
                                <div className="flex items-baseline justify-between gap-1">
                                    <span className="text-2xl font-black text-slate-900 tabular-nums">
                                        %{activeCourse.avgSuccessScore}
                                    </span>
                                    <Badge
                                        className={cn(
                                            'border text-[10px] font-black',
                                            activeCourse.avgSuccessScore >= 80
                                                ? 'bg-emerald-100 text-emerald-800 border-emerald-300'
                                                : activeCourse.avgSuccessScore >= 50
                                                  ? 'bg-sky-100 text-sky-800 border-sky-300'
                                                  : 'bg-amber-100 text-amber-800 border-amber-300'
                                        )}
                                    >
                                        {activeCourse.avgSuccessScore >= 80
                                            ? 'Harika Gidişat'
                                            : activeCourse.avgSuccessScore >= 50
                                              ? 'Güzel İlerleme'
                                              : 'Gelişime Açık'}
                                    </Badge>
                                </div>
                                <div className="mt-2.5 h-2 rounded-full bg-amber-50 border border-amber-200/70 overflow-hidden">
                                    <div
                                        className="h-full bg-gradient-to-r from-amber-400 to-orange-500 rounded-full transition-all duration-500"
                                        style={{ width: `${activeCourse.avgSuccessScore}%` }}
                                    />
                                </div>
                            </div>
                        </div>

                        {/* ══ 4. FİLTRE VE ARAMA BARI ══ */}
                        <div className="rounded-3xl bg-white border-2 border-slate-200/90 p-3.5 sm:p-4 shadow-xs space-y-3">
                            <div className="grid grid-cols-1 sm:grid-cols-12 gap-2.5">
                                <div className="sm:col-span-6 relative">
                                    <Search className="w-4 h-4 text-slate-400 absolute left-3.5 top-1/2 -translate-y-1/2 pointer-events-none" />
                                    <Input
                                        value={searchQuery}
                                        onChange={(e) => setSearchQuery(e.target.value)}
                                        placeholder="Konu veya ünite ara..."
                                        className="pl-10 h-10 rounded-xl bg-slate-50 border-2 border-slate-200 text-sm font-semibold focus-visible:border-sky-400"
                                    />
                                </div>
                                <div className="sm:col-span-6">
                                    <Select value={selectedUnitId} onValueChange={setSelectedUnitId}>
                                        <SelectTrigger className="h-10 rounded-xl bg-slate-50 border-2 border-slate-200 text-sm font-bold text-slate-800">
                                            <SelectValue placeholder="Ünite Filtrele" />
                                        </SelectTrigger>
                                        <SelectContent className="bg-white border-slate-200 text-slate-900">
                                            <SelectItem value="all">Tüm Üniteler ({activeCourse.units.length})</SelectItem>
                                            {activeCourse.units.map((u) => (
                                                <SelectItem key={u.unitId} value={u.unitId}>
                                                    {u.unitTitle}
                                                </SelectItem>
                                            ))}
                                        </SelectContent>
                                    </Select>
                                </div>
                            </div>

                            <div className="flex flex-wrap items-center gap-1.5">
                                {(
                                    [
                                        { id: 'all', label: 'Tümü' },
                                        { id: 'pending_lesson', label: 'Çalışılmayan Konular' },
                                        { id: 'pending_qb', label: 'Eksik Testler' },
                                        { id: 'active_games', label: 'Oyun Oynananlar' },
                                        { id: 'master', label: 'Usta (%80+)' },
                                    ] as { id: StatusFilter; label: string }[]
                                ).map((chip) => (
                                    <button
                                        key={chip.id}
                                        type="button"
                                        onClick={() => setStatusFilter(chip.id)}
                                        className={cn(
                                            'px-3 py-1.5 rounded-xl text-xs font-extrabold border transition-all cursor-pointer',
                                            statusFilter === chip.id
                                                ? 'bg-sky-600 text-white border-sky-600 shadow-xs'
                                                : 'bg-slate-50 hover:bg-slate-100 text-slate-600 border-slate-200'
                                        )}
                                    >
                                        {chip.label}
                                    </button>
                                ))}
                            </div>
                        </div>

                        {/* ══ 5. KONU İLERLEME & BAŞARI TABLOSU ══ */}
                        {filteredUnits.length === 0 ? (
                            <div className="rounded-3xl bg-white border-2 border-slate-200 p-10 text-center space-y-2 shadow-sm">
                                <Search className="w-10 h-10 text-slate-300 mx-auto" />
                                <p className="font-black text-slate-800 text-base">
                                    Bu filtreye uyan konu bulunamadı.
                                </p>
                                <p className="text-xs font-semibold text-slate-500">
                                    Arama kelimesini temizleyebilir veya &quot;Tümü&quot; filtresini seçebilirsin.
                                </p>
                            </div>
                        ) : (
                            <div className="space-y-5">
                                {filteredUnits.map((unit) => {
                                    const unitAvg =
                                        unit.topics.length > 0
                                            ? Math.round(
                                                  unit.topics.reduce((s, t) => s + t.successScore, 0) /
                                                      unit.topics.length
                                              )
                                            : 0;
                                    const unitStudiedCount = unit.topics.filter((t) => t.lesson.studied).length;

                                    return (
                                        <section
                                            key={unit.unitId}
                                            className="rounded-3xl bg-white border-2 border-slate-200/90 border-b-[5px] border-b-slate-300/80 shadow-[0_12px_30px_-14px_rgba(37,99,235,0.12)] overflow-hidden"
                                        >
                                            {/* Ünite Başlık Şeridi */}
                                            <div className="bg-gradient-to-r from-slate-50 via-sky-50/60 to-indigo-50/50 border-b border-slate-200/80 px-4 py-3 sm:px-6 sm:py-3.5 flex flex-wrap items-center justify-between gap-2">
                                                <div className="flex items-center gap-2.5 min-w-0">
                                                    <span className="w-8 h-8 rounded-xl bg-gradient-to-br from-sky-500 to-indigo-600 text-white flex items-center justify-center shrink-0 shadow-xs">
                                                        <Award className="w-4 h-4" />
                                                    </span>
                                                    <h2 className="font-headline font-black text-slate-900 text-sm sm:text-base truncate">
                                                        {unit.unitTitle}
                                                    </h2>
                                                </div>
                                                <div className="flex items-center gap-2 shrink-0">
                                                    <span className="text-[11px] font-extrabold text-slate-600 bg-white px-2.5 py-1 rounded-full border border-slate-200 tabular-nums">
                                                        {unitStudiedCount}/{unit.topics.length} Çalışıldı
                                                    </span>
                                                    <span className="text-[11px] font-black text-indigo-700 bg-indigo-50 px-2.5 py-1 rounded-full border border-indigo-200 tabular-nums">
                                                        Ünite Başarısı: %{unitAvg}
                                                    </span>
                                                </div>
                                            </div>

                                            {/* MASAÜSTÜ TABLO GÖRÜNÜMÜ */}
                                            <div className="hidden lg:block overflow-x-auto">
                                                <table className="w-full text-left border-collapse">
                                                    <thead>
                                                        <tr className="border-b border-slate-200/80 bg-slate-50/70 text-[11px] font-extrabold uppercase tracking-wider text-slate-500">
                                                            <th className="py-3 pl-6 pr-3 w-[28%]">Konu</th>
                                                            <th className="py-3 px-3 w-[18%]">Konu Çalışma</th>
                                                            <th className="py-3 px-3 w-[20%]">Soru Bankası</th>
                                                            <th className="py-3 px-3 w-[18%]">Etkinlik / Oyunlar</th>
                                                            <th className="py-3 pl-3 pr-6 w-[16%]">Başarı Durumu</th>
                                                        </tr>
                                                    </thead>
                                                    <tbody className="divide-y divide-slate-100 text-sm">
                                                        {unit.topics.map((row) => {
                                                            const mastery = MASTERY_META[row.masteryLevel];
                                                            const isExpanded = Boolean(expandedTopics[row.topicId]);
                                                            const konuHref = `/konu/${row.courseId}/${row.unitId}/${row.topicId}?courseName=${encodeURIComponent(row.courseTitle)}&unitName=${encodeURIComponent(row.unitTitle)}&topicName=${encodeURIComponent(row.topicTitle)}`;
                                                            const lessonHref = `/student/ders/${row.courseId}/${row.unitId}?topicId=${row.topicId}`;
                                                            const qbHref = `/student/soru-bankasi/${row.courseId}`;

                                                            return (
                                                                <React.Fragment key={row.topicId}>
                                                                    <tr className="hover:bg-sky-50/35 transition-colors align-middle">
                                                                        {/* 1. Konu */}
                                                                        <td className="py-3.5 pl-6 pr-3">
                                                                            <div className="space-y-1.5">
                                                                                <p className="font-extrabold text-slate-900 leading-snug">
                                                                                    {row.topicTitle}
                                                                                </p>
                                                                                <div className="flex flex-wrap items-center gap-1.5">
                                                                                    {row.hasOzetContent && (
                                                                                        <Link
                                                                                            href={konuHref}
                                                                                            className="inline-flex items-center gap-1 px-2 py-0.5 rounded-lg bg-indigo-50 hover:bg-indigo-100 text-indigo-700 border border-indigo-200 text-[11px] font-bold transition-colors"
                                                                                        >
                                                                                            <FileText className="w-3 h-3" />
                                                                                            <span>Özet &amp; Notlar</span>
                                                                                        </Link>
                                                                                    )}
                                                                                    <button
                                                                                        type="button"
                                                                                        onClick={() => toggleExpand(row.topicId)}
                                                                                        className="inline-flex items-center gap-0.5 px-2 py-0.5 rounded-lg bg-slate-100 hover:bg-slate-200 text-slate-600 text-[11px] font-bold cursor-pointer transition-colors"
                                                                                    >
                                                                                        <span>Detay</span>
                                                                                        {isExpanded ? (
                                                                                            <ChevronUp className="w-3 h-3" />
                                                                                        ) : (
                                                                                            <ChevronDown className="w-3 h-3" />
                                                                                        )}
                                                                                    </button>
                                                                                </div>
                                                                            </div>
                                                                        </td>

                                                                        {/* 2. Konu Çalışma */}
                                                                        <td className="py-3.5 px-3">
                                                                            <div className="flex flex-col items-start gap-1.5">
                                                                                {row.lesson.studied ? (
                                                                                    <span className="inline-flex items-center gap-1 px-2.5 py-1 rounded-full bg-emerald-100 text-emerald-800 border border-emerald-200 text-xs font-black whitespace-nowrap">
                                                                                        <CheckCircle2 className="w-3.5 h-3.5 text-emerald-600 shrink-0" />
                                                                                        <span>
                                                                                            Tamamlandı
                                                                                            {row.lesson.completionCount > 1
                                                                                                ? ` (${row.lesson.completionCount}x)`
                                                                                                : ''}
                                                                                        </span>
                                                                                    </span>
                                                                                ) : (
                                                                                    <span className="inline-flex items-center gap-1 px-2.5 py-1 rounded-full bg-slate-100 text-slate-600 border border-slate-200 text-xs font-bold">
                                                                                        <Clock className="w-3.5 h-3.5 text-slate-400 shrink-0" />
                                                                                        <span>Çalışılmadı</span>
                                                                                    </span>
                                                                                )}
                                                                                <Link
                                                                                    href={lessonHref}
                                                                                    className="inline-flex items-center gap-1 text-[11px] font-extrabold text-sky-600 hover:text-sky-800"
                                                                                >
                                                                                    <PlayCircle className="w-3.5 h-3.5" />
                                                                                    <span>
                                                                                        {row.lesson.studied ? 'Tekrar Çalış' : 'Dersi Başlat'}
                                                                                    </span>
                                                                                </Link>
                                                                            </div>
                                                                        </td>

                                                                        {/* 3. Soru Bankası */}
                                                                        <td className="py-3.5 px-3">
                                                                            {row.questionBank.totalTests > 0 ? (
                                                                                <div className="space-y-1.5">
                                                                                    <div className="flex items-center justify-between gap-2 text-xs">
                                                                                        <span className="font-black text-slate-900 tabular-nums">
                                                                                            {row.questionBank.passedTests} / {row.questionBank.totalTests} Test
                                                                                        </span>
                                                                                        {row.questionBank.attemptedTests > 0 && (
                                                                                            <span className="px-1.5 py-0.5 rounded-md bg-sky-50 border border-sky-200 text-sky-700 font-black text-[11px] tabular-nums">
                                                                                                %{row.questionBank.accuracyPct} Doğru
                                                                                            </span>
                                                                                        )}
                                                                                    </div>
                                                                                    <div className="h-1.5 w-full bg-slate-100 rounded-full overflow-hidden border border-slate-200/70">
                                                                                        <div
                                                                                            className="h-full bg-gradient-to-r from-sky-400 to-indigo-500 rounded-full"
                                                                                            style={{ width: `${row.questionBank.qbCompletionPct}%` }}
                                                                                        />
                                                                                    </div>
                                                                                    <Link
                                                                                        href={qbHref}
                                                                                        className="inline-flex items-center gap-1 text-[11px] font-extrabold text-indigo-600 hover:text-indigo-800"
                                                                                    >
                                                                                        <Target className="w-3.5 h-3.5" />
                                                                                        <span>Test Çöz</span>
                                                                                    </Link>
                                                                                </div>
                                                                            ) : (
                                                                                <span className="text-xs font-semibold text-slate-400">
                                                                                    Test eklenmemiş
                                                                                </span>
                                                                            )}
                                                                        </td>

                                                                        {/* 4. Etkinlik / Oyunlar */}
                                                                        <td className="py-3.5 px-3">
                                                                            <div className="space-y-1.5">
                                                                                {row.activities.playsCount > 0 ? (
                                                                                    <>
                                                                                        <div className="flex flex-wrap items-center gap-1.5">
                                                                                            <span className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full bg-violet-100 text-violet-800 border border-violet-200 text-xs font-black tabular-nums">
                                                                                                <Gamepad2 className="w-3.5 h-3.5" />
                                                                                                {row.activities.distinctGames.length} Oyun ({row.activities.playsCount}x)
                                                                                            </span>
                                                                                            {row.activities.totalPoints > 0 && (
                                                                                                <span className="text-[11px] font-black text-amber-700 inline-flex items-center gap-0.5 tabular-nums">
                                                                                                    <Zap className="w-3 h-3 text-amber-500 fill-amber-400" />
                                                                                                    +{row.activities.totalPoints}
                                                                                                </span>
                                                                                            )}
                                                                                        </div>
                                                                                        <p className="text-[11px] text-slate-500 font-semibold truncate max-w-[190px]">
                                                                                            {row.activities.distinctGames.join(', ')}
                                                                                        </p>
                                                                                    </>
                                                                                ) : (
                                                                                    <span className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full bg-slate-100 text-slate-500 border border-slate-200 text-xs font-bold">
                                                                                        Henüz Oynanmadı
                                                                                    </span>
                                                                                )}
                                                                                <div>
                                                                                    <Link
                                                                                        href="/student/gorevler"
                                                                                        className="inline-flex items-center gap-1 text-[11px] font-extrabold text-violet-600 hover:text-violet-800"
                                                                                    >
                                                                                        <Compass className="w-3.5 h-3.5" />
                                                                                        <span>Etkinlik Oyna</span>
                                                                                    </Link>
                                                                                </div>
                                                                            </div>
                                                                        </td>

                                                                        {/* 5. Genel Başarı */}
                                                                        <td className="py-3.5 pl-3 pr-6">
                                                                            <div className="space-y-1.5">
                                                                                <div className="flex items-center justify-between gap-2">
                                                                                    <span className="font-black text-slate-900 tabular-nums">
                                                                                        %{row.successScore}
                                                                                    </span>
                                                                                    <span
                                                                                        className={cn(
                                                                                            'px-2 py-0.5 rounded-full border text-[11px] font-black inline-flex items-center gap-1',
                                                                                            mastery.badgeCls
                                                                                        )}
                                                                                    >
                                                                                        {row.masteryLevel === 'master' && (
                                                                                            <Star className="w-3 h-3 fill-amber-400 text-amber-500" />
                                                                                        )}
                                                                                        {mastery.label}
                                                                                    </span>
                                                                                </div>
                                                                                <div className="h-2 w-full bg-slate-100 rounded-full overflow-hidden border border-slate-200/70">
                                                                                    <div
                                                                                        className={cn('h-full rounded-full bg-gradient-to-r transition-all duration-500', mastery.barCls)}
                                                                                        style={{ width: `${row.successScore}%` }}
                                                                                    />
                                                                                </div>
                                                                            </div>
                                                                        </td>
                                                                    </tr>

                                                                    {isExpanded && (
                                                                        <tr className="bg-slate-50/80">
                                                                            <td colSpan={5} className="px-6 py-3.5">
                                                                                <div className="flex flex-col gap-3">
                                                                                    {row.questionBank.totalTests > 0 && (
                                                                                        <div className="space-y-1.5">
                                                                                            <p className="text-[11px] font-extrabold uppercase tracking-wider text-slate-500">
                                                                                                Soru Bankası Zorluk Dağılımı ({row.questionBank.totalCorrect}/{row.questionBank.totalQuestions} Doğru Cevap)
                                                                                            </p>
                                                                                            <DifficultyMiniPills row={row} />
                                                                                        </div>
                                                                                    )}
                                                                                    <div className="space-y-1.5">
                                                                                        <p className="text-[11px] font-extrabold uppercase tracking-wider text-slate-500">
                                                                                            Oynanan Etkinlikler
                                                                                        </p>
                                                                                        {row.activities.distinctGames.length > 0 ? (
                                                                                            <div className="flex flex-wrap gap-1.5">
                                                                                                {row.activities.distinctGames.map((g) => (
                                                                                                    <Badge
                                                                                                        key={g}
                                                                                                        className="bg-violet-100 text-violet-800 border border-violet-200 font-bold text-xs"
                                                                                                    >
                                                                                                        🎮 {g}
                                                                                                    </Badge>
                                                                                                ))}
                                                                                            </div>
                                                                                        ) : (
                                                                                            <p className="text-xs text-slate-500 font-semibold">
                                                                                                Bu konuda henüz kayıtlı bir oyun veya görev etkinliği yok.
                                                                                            </p>
                                                                                        )}
                                                                                    </div>
                                                                                </div>
                                                                            </td>
                                                                        </tr>
                                                                    )}
                                                                </React.Fragment>
                                                            );
                                                        })}
                                                    </tbody>
                                                </table>
                                            </div>

                                            {/* MOBİL KART-TABLO GÖRÜNÜMÜ */}
                                            <div className="lg:hidden divide-y divide-slate-100">
                                                {unit.topics.map((row) => {
                                                    const mastery = MASTERY_META[row.masteryLevel];
                                                    const isExpanded = Boolean(expandedTopics[row.topicId]);
                                                    const konuHref = `/konu/${row.courseId}/${row.unitId}/${row.topicId}?courseName=${encodeURIComponent(row.courseTitle)}&unitName=${encodeURIComponent(row.unitTitle)}&topicName=${encodeURIComponent(row.topicTitle)}`;
                                                    const lessonHref = `/student/ders/${row.courseId}/${row.unitId}?topicId=${row.topicId}`;
                                                    const qbHref = `/student/soru-bankasi/${row.courseId}`;

                                                    return (
                                                        <div key={row.topicId} className="p-3.5 space-y-3">
                                                            {/* Üst Başlık & Başarı Rozeti */}
                                                            <div className="flex items-start justify-between gap-2">
                                                                <h3 className="font-extrabold text-slate-900 text-sm leading-snug flex-1 min-w-0 break-words">
                                                                    {row.topicTitle}
                                                                </h3>
                                                                <span
                                                                    className={cn(
                                                                        'px-2.5 py-0.5 rounded-full border text-[11px] font-black shrink-0 inline-flex items-center gap-1 tabular-nums',
                                                                        mastery.badgeCls
                                                                    )}
                                                                >
                                                                    {row.masteryLevel === 'master' && (
                                                                        <Star className="w-3 h-3 fill-amber-400 text-amber-500" />
                                                                    )}
                                                                    %{row.successScore} • {mastery.label}
                                                                </span>
                                                            </div>

                                                            {/* Genel Başarı Çubuğu */}
                                                            <div className="h-2 w-full bg-slate-100 rounded-full overflow-hidden border border-slate-200/70">
                                                                <div
                                                                    className={cn('h-full rounded-full bg-gradient-to-r transition-all duration-500', mastery.barCls)}
                                                                    style={{ width: `${row.successScore}%` }}
                                                                />
                                                            </div>

                                                            {/* 3'lü Durum Kartları */}
                                                            <div className="grid grid-cols-3 gap-2">
                                                                <div
                                                                    className={cn(
                                                                        'p-2 rounded-xl border text-center',
                                                                        row.lesson.studied
                                                                            ? 'bg-emerald-50 border-emerald-200 text-emerald-800'
                                                                            : 'bg-slate-50 border-slate-200 text-slate-600'
                                                                    )}
                                                                >
                                                                    <span className="text-[10px] font-extrabold uppercase block opacity-75">
                                                                        📖 Konu
                                                                    </span>
                                                                    <span className="text-xs font-black block mt-0.5 truncate">
                                                                        {row.lesson.studied ? 'Tamam' : 'Bekliyor'}
                                                                    </span>
                                                                </div>

                                                                <div className="p-2 rounded-xl border bg-sky-50/70 border-sky-200 text-sky-900 text-center">
                                                                    <span className="text-[10px] font-extrabold uppercase block opacity-75">
                                                                        🎯 Test
                                                                    </span>
                                                                    <span className="text-xs font-black block mt-0.5 tabular-nums truncate">
                                                                        {row.questionBank.totalTests > 0
                                                                            ? `${row.questionBank.passedTests}/${row.questionBank.totalTests}`
                                                                            : '-'}
                                                                    </span>
                                                                </div>

                                                                <div className="p-2 rounded-xl border bg-violet-50/70 border-violet-200 text-violet-900 text-center">
                                                                    <span className="text-[10px] font-extrabold uppercase block opacity-75">
                                                                        🎮 Oyun
                                                                    </span>
                                                                    <span className="text-xs font-black block mt-0.5 tabular-nums truncate">
                                                                        {row.activities.distinctGames.length > 0
                                                                            ? `${row.activities.distinctGames.length} Oyun`
                                                                            : '0 Oyun'}
                                                                    </span>
                                                                </div>
                                                            </div>

                                                            {/* Hızlı Aksiyon Butonları */}
                                                            <div className="flex flex-wrap items-center gap-1.5">
                                                                <Link
                                                                    href={lessonHref}
                                                                    className="flex-1 min-w-[88px] h-9 px-2.5 rounded-xl bg-sky-50 hover:bg-sky-100 border border-sky-200 text-sky-800 font-extrabold text-xs flex items-center justify-center gap-1"
                                                                >
                                                                    <PlayCircle className="w-3.5 h-3.5 shrink-0" />
                                                                    <span>Çalış</span>
                                                                </Link>
                                                                {row.questionBank.totalTests > 0 && (
                                                                    <Link
                                                                        href={qbHref}
                                                                        className="flex-1 min-w-[88px] h-9 px-2.5 rounded-xl bg-indigo-50 hover:bg-indigo-100 border border-indigo-200 text-indigo-800 font-extrabold text-xs flex items-center justify-center gap-1"
                                                                    >
                                                                        <Target className="w-3.5 h-3.5 shrink-0" />
                                                                        <span>Test Çöz</span>
                                                                    </Link>
                                                                )}
                                                                <Link
                                                                    href="/student/gorevler"
                                                                    className="flex-1 min-w-[88px] h-9 px-2.5 rounded-xl bg-violet-50 hover:bg-violet-100 border border-violet-200 text-violet-800 font-extrabold text-xs flex items-center justify-center gap-1"
                                                                >
                                                                    <Gamepad2 className="w-3.5 h-3.5 shrink-0" />
                                                                    <span>Oyna</span>
                                                                </Link>
                                                                {row.hasOzetContent && (
                                                                    <Link
                                                                        href={konuHref}
                                                                        className="h-9 px-2.5 rounded-xl bg-amber-50 hover:bg-amber-100 border border-amber-200 text-amber-800 font-extrabold text-xs flex items-center justify-center gap-1"
                                                                        aria-label="Özet ve Notlar"
                                                                    >
                                                                        <FileText className="w-3.5 h-3.5 shrink-0" />
                                                                    </Link>
                                                                )}
                                                                <button
                                                                    type="button"
                                                                    onClick={() => toggleExpand(row.topicId)}
                                                                    className="h-9 px-2.5 rounded-xl bg-slate-100 hover:bg-slate-200 border border-slate-200 text-slate-700 font-bold text-xs flex items-center justify-center cursor-pointer"
                                                                    aria-label="Detayları Aç"
                                                                >
                                                                    {isExpanded ? (
                                                                        <ChevronUp className="w-4 h-4" />
                                                                    ) : (
                                                                        <ChevronDown className="w-4 h-4" />
                                                                    )}
                                                                </button>
                                                            </div>

                                                            {isExpanded && (
                                                                <div className="p-3 rounded-2xl bg-slate-50 border border-slate-200 space-y-2.5">
                                                                    {row.questionBank.totalTests > 0 && (
                                                                        <div className="space-y-1.5">
                                                                            <p className="text-[11px] font-extrabold text-slate-500 uppercase">
                                                                                Test Zorlukları ({row.questionBank.accuracyPct}% Doğruluk)
                                                                            </p>
                                                                            <DifficultyMiniPills row={row} />
                                                                        </div>
                                                                    )}
                                                                    <div className="space-y-1">
                                                                        <p className="text-[11px] font-extrabold text-slate-500 uppercase">
                                                                            Oynanan Etkinlikler
                                                                        </p>
                                                                        {row.activities.distinctGames.length > 0 ? (
                                                                            <div className="flex flex-wrap gap-1.5">
                                                                                {row.activities.distinctGames.map((g) => (
                                                                                    <Badge
                                                                                        key={g}
                                                                                        className="bg-violet-100 text-violet-800 border border-violet-200 font-bold text-[11px]"
                                                                                    >
                                                                                        🎮 {g}
                                                                                    </Badge>
                                                                                ))}
                                                                            </div>
                                                                        ) : (
                                                                            <p className="text-xs text-slate-500 font-semibold">
                                                                                Henüz oyun/etkinlik oynanmadı.
                                                                            </p>
                                                                        )}
                                                                    </div>
                                                                </div>
                                                            )}
                                                        </div>
                                                    );
                                                })}
                                            </div>
                                        </section>
                                    );
                                })}
                            </div>
                        )}
                    </>
                ) : (
                    !error && (
                        <div className="rounded-3xl bg-white border-2 border-slate-200 p-10 text-center space-y-2 shadow-sm">
                            <BookOpen className="w-10 h-10 text-slate-300 mx-auto" />
                            <p className="font-black text-slate-800 text-base">
                                Sınıfına tanımlı ders bulunamadı.
                            </p>
                            <p className="text-xs font-semibold text-slate-500">
                                Profil ayarlarından sınıf bilgini kontrol edebilirsin.
                            </p>
                        </div>
                    )
                )}
            </div>
        </div>
    );
}

export default function StudentProgressPage() {
    return (
        <Suspense
            fallback={
                <div className="flex min-h-[100dvh] w-full items-center justify-center bg-[#f2f7ff]">
                    <div className="w-14 h-14 rounded-2xl bg-gradient-to-br from-sky-500 to-indigo-600 flex items-center justify-center shadow-lg">
                        <BarChart3 className="h-6 w-6 text-white animate-pulse" />
                    </div>
                </div>
            }
        >
            <StudentProgressMatrixContent />
        </Suspense>
    );
}
