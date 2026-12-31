'use client';

import React, { useState, useEffect, useMemo } from 'react';
import {
    Loader2,
    Layers,
    Gamepad2,
    Play,
    ArrowLeft,
    BookOpen,
    Search,
    X,
    Zap,
    GraduationCap,
    Check,
    ChevronRight,
    Sparkles,
} from 'lucide-react';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { cn } from '@/lib/utils';
import { useAuth } from '@/context/auth-context';
import { getCurriculumForSelection, EnrichedCourse } from '@/components/actions/get-curriculum-for-selection';
import { getUserGamePlayCounts } from '@/app/student/actions';
import { getCourseDisplayInfo, sortCoursesByPriority } from '@/lib/course-order';
import { isStudentGameUser } from '@/lib/game-role';
import { getCachedData, setCachedData } from '@/lib/lesson-cache';

const UNIT_THEMES = [
    {
        headerFrom: 'from-emerald-500',
        headerTo: 'to-teal-600',
        topicText: 'text-emerald-600',
        topicIconBg: 'bg-emerald-50 border-emerald-200',
        topicHover: 'hover:bg-emerald-50/70 hover:border-emerald-300',
        arrowBg: 'bg-emerald-50 border-emerald-200 text-emerald-600 group-hover/card:bg-emerald-500 group-hover/card:border-emerald-500 group-hover/card:text-white',
    },
    {
        headerFrom: 'from-indigo-500',
        headerTo: 'to-blue-600',
        topicText: 'text-indigo-600',
        topicIconBg: 'bg-indigo-50 border-indigo-200',
        topicHover: 'hover:bg-indigo-50/70 hover:border-indigo-300',
        arrowBg: 'bg-indigo-50 border-indigo-200 text-indigo-600 group-hover/card:bg-indigo-500 group-hover/card:border-indigo-500 group-hover/card:text-white',
    },
    {
        headerFrom: 'from-amber-400',
        headerTo: 'to-orange-500',
        topicText: 'text-amber-600',
        topicIconBg: 'bg-amber-50 border-amber-200',
        topicHover: 'hover:bg-amber-50/70 hover:border-amber-300',
        arrowBg: 'bg-amber-50 border-amber-200 text-amber-600 group-hover/card:bg-amber-500 group-hover/card:border-amber-500 group-hover/card:text-white',
    },
    {
        headerFrom: 'from-violet-500',
        headerTo: 'to-purple-600',
        topicText: 'text-violet-600',
        topicIconBg: 'bg-violet-50 border-violet-200',
        topicHover: 'hover:bg-violet-50/70 hover:border-violet-300',
        arrowBg: 'bg-violet-50 border-violet-200 text-violet-600 group-hover/card:bg-violet-500 group-hover/card:border-violet-500 group-hover/card:text-white',
    },
    {
        headerFrom: 'from-cyan-500',
        headerTo: 'to-sky-600',
        topicText: 'text-cyan-600',
        topicIconBg: 'bg-cyan-50 border-cyan-200',
        topicHover: 'hover:bg-cyan-50/70 hover:border-cyan-300',
        arrowBg: 'bg-cyan-50 border-cyan-200 text-cyan-600 group-hover/card:bg-cyan-500 group-hover/card:border-cyan-500 group-hover/card:text-white',
    },
];

const getUnitTheme = (index: number) => UNIT_THEMES[index % UNIT_THEMES.length];

type StudentOyunKurulumProps = {
    pageTitle?: string;
    gameName?: string;
    gamePath?: string;
    pageIcon?: React.ElementType;
    gameIcon?: React.ElementType;
    isStatic?: boolean;
    studentClassId?: string | null;
};

export function StudentOyunKurulum({
    pageTitle: initialPageTitle,
    gameName,
    gamePath,
    pageIcon: PageIconProp,
    gameIcon,
    isStatic = false,
    studentClassId,
}: StudentOyunKurulumProps) {
    const { user, loading } = useAuth();
    const isStudent = isStudentGameUser(user);
    const [classGroups, setClassGroups] = useState<{ name: string; courses: EnrichedCourse[] }[]>([]);
    const [selectedClassName, setSelectedClassName] = useState<string>('');
    const [courses, setCourses] = useState<EnrichedCourse[]>([]);
    const [activeCourseId, setActiveCourseId] = useState<string | null>(null);
    const [searchQuery, setSearchQuery] = useState('');
    const [isLoadingData, setIsLoadingData] = useState(true);
    const [playCounts, setPlayCounts] = useState<Record<string, number>>({});
    const router = useRouter();

    const title = initialPageTitle || gameName || 'Oyun';
    const finalGamePath = (gamePath || '').replace(/^\/+/, '');
    const IconComponent = PageIconProp || gameIcon || Gamepad2;

    const studentGradeLabel = useMemo(() => {
        if (!isStudent) {
            return selectedClassName
                ? (/^\d+$/.test(selectedClassName) ? `${selectedClassName}. Sınıf` : selectedClassName)
                : '';
        }
        if (studentClassId) {
            return /^\d+$/.test(studentClassId) ? `${studentClassId}. Sınıf` : studentClassId;
        }
        if (user?.class) {
            const gradeMatch = user.class.match(/\d+/);
            if (gradeMatch) return `${gradeMatch[0]}. Sınıf`;
            return user.class.split(' - ')[0].trim();
        }
        return '7. Sınıf';
    }, [isStudent, selectedClassName, studentClassId, user?.class]);

    const applyClassSelection = (group: { name: string; courses: EnrichedCourse[] } | undefined) => {
        if (!group) {
            setCourses([]);
            setActiveCourseId(null);
            return;
        }
        setSelectedClassName(group.name);
        const orderedCourses = sortCoursesByPriority(group.courses || []);
        setCourses(orderedCourses);
        setActiveCourseId(orderedCourses[0]?.id ?? null);
        setSearchQuery('');
    };

    useEffect(() => {
        const fetchData = async () => {
            if (loading) return;
            setIsLoadingData(true);
            try {
                let targetClassStr = studentClassId || '7';
                if (isStudent && !studentClassId && user?.class) {
                    const gradeMatch = user.class.match(/\d+/);
                    targetClassStr = gradeMatch ? gradeMatch[0] : user.class.split(' - ')[0].trim();
                }

                const curriculumCacheKey = `curriculum_selection_v1_games_${String(isStatic)}_guest`;
                let fetchedGroups = getCachedData<{ name: string; courses: EnrichedCourse[] }[]>(curriculumCacheKey);
                let error: string | undefined;
                if (!fetchedGroups) {
                    const response = await getCurriculumForSelection('games', isStatic);
                    fetchedGroups = response.classGroups;
                    error = response.error;
                    if (!error && fetchedGroups) {
                        setCachedData(curriculumCacheKey, fetchedGroups, 2 * 60 * 1000);
                    }
                }
                if (!error && fetchedGroups && fetchedGroups.length > 0) {
                    const sortedGroups = [...fetchedGroups].sort((a, b) =>
                        String(a.name).localeCompare(String(b.name), 'tr', { numeric: true })
                    );
                    setClassGroups(sortedGroups);

                    const initialGroup =
                        sortedGroups.find(
                            (g) => String(g.name) === targetClassStr || String(g.name).includes(targetClassStr)
                        ) || sortedGroups[0];

                    applyClassSelection(initialGroup);
                } else {
                    setClassGroups([]);
                    setCourses([]);
                }

                if (isStudent && user?.uid) {
                    const counts = await getUserGamePlayCounts(user.uid, title, finalGamePath);
                    setPlayCounts(counts);
                } else {
                    setPlayCounts({});
                }
            } catch (err) {
                console.error(err);
                setClassGroups([]);
                setCourses([]);
            } finally {
                setIsLoadingData(false);
            }
        };

        fetchData();
    }, [user?.uid, user?.class, loading, isStudent, studentClassId, isStatic, title, finalGamePath]);

    const activeCourseData = useMemo(() => {
        return courses.find((c) => c.id === activeCourseId) || courses[0];
    }, [courses, activeCourseId]);

    const normalizedQuery = searchQuery.trim().toLocaleLowerCase('tr');

    const sortedUnits = useMemo(() => {
        const rawUnits = [...(activeCourseData?.units || [])].sort((a, b) =>
            (a.title || '').localeCompare(b.title || '', 'tr', { numeric: true })
        );

        if (!normalizedQuery) return rawUnits;

        return rawUnits
            .map((unit) => {
                const unitMatches = (unit.title || '').toLocaleLowerCase('tr').includes(normalizedQuery);
                const matchingTopics = (unit.topics || []).filter((t) =>
                    (t.title || '').toLocaleLowerCase('tr').includes(normalizedQuery)
                );
                if (unitMatches) return unit;
                if (matchingTopics.length > 0) return { ...unit, topics: matchingTopics };
                return null;
            })
            .filter((u): u is NonNullable<typeof u> => u !== null);
    }, [activeCourseData, normalizedQuery]);

    const handleBack = () => {
        if (typeof window !== 'undefined' && document.referrer.includes(window.location.origin) && window.history.length > 1) {
            router.back();
        } else {
            router.push('/oyunlar');
        }
    };

    if (loading || isLoadingData) {
        return (
            <div className="relative flex min-h-[100dvh] w-full items-center justify-center overflow-hidden bg-[#f6f7fb]">
                <div className="pointer-events-none absolute inset-0">
                    <div className="absolute -top-32 left-1/2 h-[360px] w-[560px] -translate-x-1/2 rounded-full bg-sky-200/50 blur-[110px]" />
                    <div className="absolute bottom-0 right-0 h-[300px] w-[300px] rounded-full bg-violet-200/35 blur-[100px]" />
                </div>
                <div className="relative flex flex-col items-center gap-4">
                    <div className="relative">
                        <div className="flex h-16 w-16 items-center justify-center rounded-3xl bg-gradient-to-br from-sky-500 to-indigo-600 text-white shadow-lg shadow-sky-500/25">
                            <IconComponent className="h-8 w-8" />
                        </div>
                        <span className="absolute -bottom-1.5 -right-1.5 flex h-7 w-7 items-center justify-center rounded-full border border-slate-200 bg-white shadow-sm">
                            <Loader2 className="h-4 w-4 animate-spin text-sky-500" />
                        </span>
                    </div>
                    <div className="space-y-1 text-center">
                        <p className="font-headline text-base font-black text-slate-900">{title} hazırlanıyor</p>
                        <p className="text-xs font-bold text-slate-500">Ders ve konular yükleniyor...</p>
                    </div>
                </div>
            </div>
        );
    }

    if (!courses || courses.length === 0) {
        return (
            <div className="relative flex min-h-[100dvh] w-full flex-col items-center justify-center gap-4 overflow-hidden bg-[#f6f7fb] p-4 text-center">
                <div className="pointer-events-none absolute -top-32 left-1/2 h-[340px] w-[520px] -translate-x-1/2 rounded-full bg-sky-200/50 blur-[110px]" />
                <div className="relative flex h-16 w-16 items-center justify-center rounded-3xl bg-white text-slate-400 shadow-[0_12px_30px_-18px_rgba(15,23,42,0.45)] ring-1 ring-slate-200">
                    <IconComponent className="h-8 w-8" />
                </div>
                <div className="relative space-y-1">
                    <h2 className="font-headline text-lg font-black text-slate-900">Sınıfınıza ait konu bulunamadı</h2>
                    <p className="text-xs font-semibold text-slate-500 sm:text-sm">Etkinlikler sayfasına dönüp başka bir etkinlik seçebilirsiniz.</p>
                </div>
                <Link
                    href="/oyunlar"
                    className="relative inline-flex items-center gap-2 rounded-2xl bg-gradient-to-r from-sky-500 to-blue-600 px-5 py-2.5 text-sm font-extrabold text-white shadow-md shadow-sky-500/25 transition-all hover:brightness-105 active:translate-y-[1px]"
                >
                    <ArrowLeft className="h-4 w-4" />
                    Etkinliklere Dön
                </Link>
            </div>
        );
    }

    return (
        <div className="min-h-[100dvh] bg-[#f6f7fb] text-slate-900 w-full pb-28 md:pb-12 font-sans overflow-x-hidden relative">
            {/* Yumuşak Pastel Arka Plan */}
            <div className="fixed inset-0 pointer-events-none z-0 overflow-hidden">
                <div className="absolute -top-44 left-1/2 -translate-x-1/2 w-[680px] h-[420px] bg-sky-200/45 rounded-full blur-[120px]" />
                <div className="absolute top-1/3 -right-32 w-[420px] h-[420px] bg-violet-200/35 rounded-full blur-[120px]" />
                <div className="absolute bottom-0 -left-28 w-[400px] h-[340px] bg-emerald-200/30 rounded-full blur-[110px]" />
                <div className="absolute inset-0 opacity-[0.35] [background-image:radial-gradient(circle_at_1px_1px,rgba(148,163,184,0.28)_1px,transparent_0)] [background-size:22px_22px]" />
            </div>

            {/* ════════ STICKY ÜST BAR ════════ */}
            <header className="sticky top-0 z-40 w-full bg-white/80 backdrop-blur-2xl border-b border-slate-200/70 shadow-[0_2px_16px_-6px_rgba(15,23,42,0.08)]">
                <div className="w-full max-w-6xl mx-auto px-3.5 sm:px-6 lg:px-8 h-14 sm:h-16 flex items-center justify-between gap-2">
                    <div className="flex items-center gap-2.5 sm:gap-3 min-w-0">
                        <button
                            type="button"
                            onClick={handleBack}
                            aria-label="Geri Dön"
                            className="w-9 h-9 sm:w-10 sm:h-10 rounded-2xl bg-white hover:bg-slate-50 border border-slate-200 shadow-sm text-slate-600 hover:text-slate-900 flex items-center justify-center shrink-0 transition-all active:translate-y-[1px]"
                        >
                            <ArrowLeft className="h-4 w-4 sm:h-5 sm:w-5" />
                        </button>
                        <div className="relative shrink-0">
                            <div className="w-9 h-9 sm:w-10 sm:h-10 rounded-2xl bg-gradient-to-br from-sky-500 to-indigo-600 flex items-center justify-center shadow-md shadow-sky-500/25 text-white">
                                <IconComponent className="w-4 h-4 sm:w-5 sm:h-5" />
                            </div>
                            <span className="absolute -bottom-1 -right-1 w-4 h-4 rounded-full bg-emerald-500 border-2 border-white flex items-center justify-center">
                                <Check className="w-2.5 h-2.5 text-white" strokeWidth={3.5} />
                            </span>
                        </div>
                        <div className="min-w-0">
                            <h1 className="font-headline font-black text-sm sm:text-lg text-slate-900 truncate leading-tight">
                                {title}
                            </h1>
                            <p className="text-[11px] font-semibold text-slate-500 truncate hidden sm:block">
                                Ders ve konu seç, hemen oynamaya başla!
                            </p>
                        </div>
                    </div>

                    <div className="flex items-center gap-1.5 sm:gap-2 shrink-0">
                        {studentGradeLabel && (
                            <span className="inline-flex items-center px-2.5 h-8 sm:h-9 rounded-xl bg-white border border-slate-200 text-slate-600 font-extrabold text-[11px] sm:text-xs shadow-sm whitespace-nowrap">
                                {studentGradeLabel}
                            </span>
                        )}
                        {isStudent && typeof (user as any)?.score === 'number' && (
                            <Link
                                href="/student/shop"
                                title="Toplam XP"
                                className="flex items-center gap-1 bg-amber-50 hover:bg-amber-100/80 border border-amber-200/90 rounded-xl px-2.5 h-8 sm:h-9 transition-colors shadow-sm"
                            >
                                <Zap className="h-3.5 w-3.5 text-amber-500 fill-amber-400 shrink-0" />
                                <span className="font-black text-amber-800 text-xs sm:text-sm tabular-nums leading-none">
                                    {((user as any).score as number).toLocaleString()}
                                </span>
                            </Link>
                        )}
                    </div>
                </div>
            </header>

            {/* ════════ ANA İÇERİK ════════ */}
            <main className="w-full max-w-6xl mx-auto px-3.5 sm:px-6 lg:px-8 pt-4 sm:pt-6 space-y-4 sm:space-y-5 relative z-10">
                {/* OYUN HERO */}
                <section className="relative overflow-hidden rounded-[28px] bg-gradient-to-br from-slate-900 via-slate-900 to-sky-950 p-4 sm:p-6 text-white shadow-[0_22px_45px_-28px_rgba(15,23,42,0.8)]">
                    <div className="pointer-events-none absolute -right-16 -top-20 w-56 h-56 rounded-full bg-sky-500/25 blur-2xl" />
                    <div className="pointer-events-none absolute -left-10 -bottom-24 w-48 h-48 rounded-full bg-indigo-500/20 blur-2xl" />
                    <div className="relative flex items-start gap-3.5 sm:gap-4">
                        <div className="w-12 h-12 sm:w-14 sm:h-14 rounded-2xl bg-white/10 border border-white/15 backdrop-blur flex items-center justify-center shrink-0">
                            <IconComponent className="w-6 h-6 sm:w-7 sm:h-7 text-sky-300" />
                        </div>
                        <div className="min-w-0">
                            <p className="text-[10px] sm:text-[11px] font-black uppercase tracking-[0.18em] text-sky-300">
                                {title} · Konu Seçimi
                            </p>
                            <h2 className="mt-0.5 font-headline font-black text-lg sm:text-2xl leading-tight">
                                Hangi konuda oynamak istersin?
                            </h2>
                            <p className="mt-1 text-[11px] sm:text-sm font-semibold text-slate-300">
                                Dersini ve üniteni seç, konuya dokunup hemen oyuna başla.
                            </p>
                        </div>
                    </div>

                    <div className="relative mt-4 sm:mt-5 flex items-center gap-1.5 sm:gap-2 text-[10px] sm:text-[11px] font-extrabold">
                        <span className="inline-flex items-center gap-1 rounded-full bg-emerald-400/15 border border-emerald-300/25 px-2.5 py-1 text-emerald-200 whitespace-nowrap">
                            <Check className="w-3 h-3" strokeWidth={3} />
                            Oyun seçildi
                        </span>
                        <span className="flex-1 h-[2px] rounded-full bg-white/15" />
                        <span className="inline-flex items-center gap-1 rounded-full bg-white text-slate-900 px-2.5 py-1 shadow-sm whitespace-nowrap">
                            <Sparkles className="w-3 h-3 text-sky-500" />
                            Ders &amp; Konu
                        </span>
                        <span className="flex-1 h-[2px] rounded-full bg-white/15" />
                        <span className="inline-flex items-center rounded-full bg-white/10 border border-white/10 px-2.5 py-1 text-slate-300 whitespace-nowrap">
                            Oyna
                        </span>
                    </div>
                </section>

                {/* DERS SEÇİMİ + ARAMA KARTI */}
                <section className="rounded-[26px] bg-white border border-slate-200/80 shadow-[0_14px_34px_-26px_rgba(15,23,42,0.55)] p-3 sm:p-5 space-y-4">
                    {/* Ziyaretçiler için tek ekranda Sınıf Seçimi */}
                    {!isStudent && classGroups.length > 1 && (
                        <div className="space-y-2">
                            <p className="text-[10px] font-black uppercase tracking-[0.14em] text-slate-400">Sınıf Seç</p>
                            <div className="flex flex-wrap items-center gap-1.5">
                                {classGroups.map((group) => {
                                    const isClassActive = selectedClassName === group.name;
                                    const label = /^\d+$/.test(group.name) ? `${group.name}. Sınıf` : group.name;
                                    return (
                                        <button
                                            key={group.name}
                                            type="button"
                                            onClick={() => applyClassSelection(group)}
                                            className={cn(
                                                'inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl font-extrabold text-xs sm:text-sm transition-all duration-150 border whitespace-nowrap cursor-pointer active:translate-y-[1px]',
                                                isClassActive
                                                    ? 'bg-slate-900 border-slate-900 text-white shadow-sm'
                                                    : 'bg-slate-50 text-slate-600 hover:bg-slate-100 hover:text-slate-900 border-slate-200'
                                            )}
                                        >
                                            <GraduationCap className="w-3.5 h-3.5 shrink-0" />
                                            <span>{label}</span>
                                        </button>
                                    );
                                })}
                            </div>
                        </div>
                    )}

                    {/* Ders Sekmeleri */}
                    <div className="space-y-2">
                        <div className="flex items-center justify-between gap-2">
                            <p className="text-[10px] font-black uppercase tracking-[0.14em] text-slate-400">Ders Seç</p>
                            <span className="text-[10px] font-bold text-slate-400">{courses.length} ders</span>
                        </div>
                        <div className="flex items-center gap-1.5 sm:gap-2 overflow-x-auto pb-1 -mx-1 px-1 [scrollbar-width:none] [&::-webkit-scrollbar]:hidden">
                            {courses.map((course) => {
                                const isCourseActive = activeCourseData?.id === course.id;
                                const { short, full } = getCourseDisplayInfo(course.title);
                                return (
                                    <button
                                        key={course.id}
                                        type="button"
                                        onClick={() => {
                                            setActiveCourseId(course.id);
                                            setSearchQuery('');
                                        }}
                                        title={full || course.title}
                                        className={cn(
                                            'inline-flex items-center gap-2 px-3 sm:px-4 py-2 sm:py-2.5 rounded-2xl font-extrabold text-[11px] sm:text-sm transition-all duration-150 border whitespace-nowrap focus-visible:outline-none active:translate-y-[1px] shrink-0',
                                            isCourseActive
                                                ? 'bg-gradient-to-r from-sky-500 to-blue-600 border-sky-500 text-white shadow-md shadow-sky-500/25'
                                                : 'bg-slate-50/80 text-slate-600 hover:bg-white hover:text-slate-900 border-slate-200 hover:border-slate-300 hover:shadow-sm'
                                        )}
                                    >
                                        <span
                                            className={cn(
                                                'w-6 h-6 rounded-lg flex items-center justify-center shrink-0',
                                                isCourseActive ? 'bg-white/20 text-white' : 'bg-white text-sky-500 border border-slate-200'
                                            )}
                                        >
                                            <BookOpen className="w-3.5 h-3.5" />
                                        </span>
                                        <span>{short}</span>
                                    </button>
                                );
                            })}
                        </div>
                    </div>

                    {/* Konu / Ünite Arama */}
                    <div className="space-y-2.5">
                        <div className="relative flex items-center gap-2.5 bg-slate-50/90 border border-slate-200 focus-within:border-sky-400 focus-within:bg-white focus-within:shadow-[0_0_0_4px_rgba(14,165,233,0.08)] rounded-2xl px-3 py-2 sm:px-4 sm:py-2.5 transition-all">
                            <span className="w-8 h-8 rounded-xl bg-white border border-slate-200 text-sky-500 flex items-center justify-center shrink-0 shadow-sm">
                                <Search className="h-4 w-4" />
                            </span>
                            <input
                                type="text"
                                value={searchQuery}
                                onChange={(e) => setSearchQuery(e.target.value)}
                                placeholder={`${getCourseDisplayInfo(activeCourseData?.title).short || 'Ders'} içinde ünite veya konu ara...`}
                                className="bg-transparent border-none outline-none w-full text-xs sm:text-sm font-semibold text-slate-900 placeholder-slate-400"
                            />
                            {searchQuery && (
                                <button
                                    type="button"
                                    onClick={() => setSearchQuery('')}
                                    aria-label="Aramayı temizle"
                                    className="ml-1 p-1.5 rounded-full text-slate-400 hover:text-slate-700 hover:bg-slate-200 transition-colors shrink-0"
                                >
                                    <X className="h-3.5 w-3.5" />
                                </button>
                            )}
                        </div>

                        <div className="flex flex-wrap items-center justify-between gap-1.5 px-1 text-[11px] font-bold text-slate-500">
                            <span className="inline-flex items-center gap-1.5">
                                <span className="w-1.5 h-1.5 rounded-full bg-sky-500" />
                                {getCourseDisplayInfo(activeCourseData?.title).full || activeCourseData?.title}
                            </span>
                            <span className="text-slate-400">
                                {sortedUnits.length} ünite ·{' '}
                                {(activeCourseData?.units || []).reduce((total, unit) => total + (unit.topics?.length || 0), 0)} konu
                            </span>
                        </div>
                    </div>
                </section>

                {/* ÜNİTELER VE KONULAR */}
                <div className="flex items-end justify-between gap-3 px-1 pt-1">
                    <div>
                        <p className="text-[10px] font-black uppercase tracking-[0.16em] text-sky-600">
                            {normalizedQuery ? 'Arama Sonucu' : 'Konu Seçimi'}
                        </p>
                        <h2 className="font-headline font-black text-lg sm:text-xl text-slate-900 leading-tight">
                            {normalizedQuery ? 'Eşleşen Konular' : 'Üniteler'}
                        </h2>
                    </div>
                    <span className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full bg-white border border-slate-200 text-[11px] font-extrabold text-slate-500 shadow-sm whitespace-nowrap">
                        <Layers className="w-3.5 h-3.5 text-sky-500" />
                        {sortedUnits.length} ünite
                    </span>
                </div>

                {sortedUnits.length === 0 ? (
                    <div className="py-12 px-4 text-center rounded-[26px] border border-dashed border-slate-300 bg-white/80">
                        <div className="w-14 h-14 rounded-2xl bg-sky-50 border border-sky-100 text-sky-500 flex items-center justify-center mx-auto mb-3">
                            <Search className="h-6 w-6" />
                        </div>
                        <p className="text-slate-800 font-extrabold text-sm sm:text-base">Aramanızla eşleşen ünite veya konu bulunamadı.</p>
                        <p className="mt-1 text-xs font-semibold text-slate-500">Farklı bir kelime deneyebilir veya aramayı temizleyebilirsiniz.</p>
                        {searchQuery && (
                            <button
                                type="button"
                                onClick={() => setSearchQuery('')}
                                className="mt-4 inline-flex items-center gap-1.5 px-4 py-2 rounded-xl bg-slate-900 hover:bg-slate-800 text-white text-xs font-extrabold transition-colors"
                            >
                                <X className="h-3.5 w-3.5" />
                                Aramayı Temizle
                            </button>
                        )}
                    </div>
                ) : (
                    <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-3 gap-4 sm:gap-5 items-start">
                        {sortedUnits.map((unit, index) => {
                            const theme = getUnitTheme(index);
                            const sortedTopics = [...(unit.topics || [])].sort((a, b) =>
                                (a.title || '').localeCompare(b.title || '', 'tr', { numeric: true })
                            );

                            const otherUnitTitles = (activeCourseData?.units || [])
                                .filter((u) => u.id !== unit.id)
                                .map((u) => u.title)
                                .filter(Boolean);

                            const karmaCount = isStudent
                                ? Object.entries(playCounts).reduce((acc, [contextStr, c]) => {
                                    const isKarmaContext = contextStr.includes('Karma') || contextStr.includes('Genel');
                                    if (!isKarmaContext) return acc;
                                    const matchesThisUnit = contextStr.includes(unit.title) || contextStr.includes(unit.id);
                                    const mentionsOtherUnit = otherUnitTitles.some((t) => contextStr.includes(t));
                                    if (matchesThisUnit || !mentionsOtherUnit) {
                                        return acc + c;
                                    }
                                    return acc;
                                }, 0)
                                : 0;
                            const isKarmaLimitReached = isStudent && karmaCount >= 10;

                            return (
                                <div
                                    key={unit.id}
                                    className="group/unit bg-white rounded-[26px] border border-slate-200/80 shadow-[0_14px_32px_-28px_rgba(15,23,42,0.6)] overflow-hidden flex flex-col transition-all duration-200 hover:shadow-[0_20px_40px_-26px_rgba(15,23,42,0.55)]"
                                >
                                    {/* ÜNİTE BAŞLIĞI */}
                                    <div className={cn('relative p-4 sm:p-5 bg-gradient-to-br text-white overflow-hidden', theme.headerFrom, theme.headerTo)}>
                                        <div className="pointer-events-none absolute -right-10 -top-12 w-32 h-32 rounded-full bg-white/10" />
                                        <div className="pointer-events-none absolute right-8 -bottom-16 w-28 h-28 rounded-full bg-white/10" />
                                        <div className="relative flex items-start justify-between gap-3">
                                            <div className="min-w-0">
                                                <span className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg text-[10px] font-black uppercase tracking-wider bg-white/20 text-white border border-white/25 backdrop-blur-sm">
                                                    <Sparkles className="w-3 h-3" />
                                                    {index + 1}. Ünite
                                                </span>
                                                <h3 className="mt-2 text-base sm:text-lg font-headline font-black text-white leading-snug">
                                                    {unit.title}
                                                </h3>
                                            </div>
                                            <span className="shrink-0 inline-flex items-center px-2.5 py-1 rounded-xl text-[11px] font-black bg-white/20 text-white border border-white/25 backdrop-blur-sm whitespace-nowrap">
                                                {sortedTopics.length} konu
                                            </span>
                                        </div>
                                    </div>

                                    {/* KONULAR LİSTESİ */}
                                    <div className="p-3 sm:p-3.5 flex flex-col gap-2 bg-[#fbfcff] flex-1">
                                        {sortedTopics.length > 0 ? (
                                            <>
                                                {/* KARMA: TÜM ÜNİTE KONULARI */}
                                                {!normalizedQuery && (
                                                    <Link
                                                        href={`/oyunlar/${finalGamePath}/oyun?${new URLSearchParams({
                                                            gameName: title,
                                                            gamePath: finalGamePath,
                                                            classId: activeCourseData?.classId || '',
                                                            className: activeCourseData?.className || '',
                                                            courseId: activeCourseData?.id || '',
                                                            courseName: activeCourseData?.title || '',
                                                            unitId: unit.id,
                                                            unitName: unit.title,
                                                            topicId: 'all',
                                                            topicName: 'Karma',
                                                            from: isStudent ? 'student' : 'oyunlar',
                                                            isStatic: String(isStatic),
                                                        }).toString()}`}
                                                        className={cn(
                                                            'group/card relative flex items-center justify-between p-2.5 sm:p-3 rounded-2xl border transition-all duration-200 active:translate-y-[1px] overflow-hidden',
                                                            isKarmaLimitReached
                                                                ? 'bg-slate-100 border-slate-200 opacity-75 hover:opacity-100'
                                                                : 'bg-gradient-to-r from-violet-50 via-indigo-50/70 to-white border-violet-200/80 hover:border-violet-300 hover:shadow-[0_10px_22px_-16px_rgba(139,92,246,0.7)]'
                                                        )}
                                                    >
                                                        <div className="flex-1 min-w-0 pr-2 flex items-center gap-2.5">
                                                            <div
                                                                className={cn(
                                                                    'w-10 h-10 rounded-xl flex items-center justify-center shrink-0 shadow-sm',
                                                                    isKarmaLimitReached
                                                                        ? 'bg-slate-300 text-slate-600'
                                                                        : 'bg-gradient-to-br from-violet-500 to-indigo-500 text-white shadow-violet-500/30'
                                                                )}
                                                            >
                                                                <Layers className="w-4 h-4" />
                                                            </div>
                                                            <div className="min-w-0">
                                                                <h4
                                                                    className={cn(
                                                                        'text-xs sm:text-sm font-black tracking-tight break-words min-w-0',
                                                                        isKarmaLimitReached ? 'text-slate-600' : 'text-violet-950'
                                                                    )}
                                                                >
                                                                    Tüm Ünite Konuları
                                                                </h4>
                                                                <p className={cn('text-[10px] font-bold', isKarmaLimitReached ? 'text-slate-400' : 'text-violet-500/80')}>
                                                                    Karma · Ünitenin tamamı
                                                                </p>
                                                            </div>
                                                        </div>
                                                        <div className="flex items-center gap-1.5 shrink-0">
                                                            {isStudent && finalGamePath !== 'milyoner-yarismasi' && (
                                                                <span
                                                                    className={cn(
                                                                        'px-2 py-1 rounded-lg text-[10px] sm:text-xs font-black border tabular-nums',
                                                                        isKarmaLimitReached
                                                                            ? 'bg-rose-50 text-rose-600 border-rose-200'
                                                                            : 'bg-white text-violet-700 border-violet-200'
                                                                    )}
                                                                >
                                                                    {karmaCount}/10
                                                                </span>
                                                            )}
                                                            <div
                                                                className={cn(
                                                                    'w-8 h-8 rounded-xl border flex items-center justify-center transition-colors',
                                                                    isKarmaLimitReached
                                                                        ? 'bg-white border-slate-200 text-slate-400'
                                                                        : 'bg-white border-violet-200 text-violet-600 group-hover/card:bg-violet-500 group-hover/card:border-violet-500 group-hover/card:text-white'
                                                                )}
                                                            >
                                                                <Play className="h-3.5 w-3.5 ml-0.5 fill-current" />
                                                            </div>
                                                        </div>
                                                    </Link>
                                                )}

                                                {/* BİREYSEL KONULAR */}
                                                {sortedTopics.map((topic) => {
                                                    const count = isStudent
                                                        ? Object.entries(playCounts).reduce((acc, [contextStr, c]) => {
                                                            if (contextStr.includes(topic.title)) {
                                                                return acc + c;
                                                            }
                                                            return acc;
                                                        }, 0)
                                                        : 0;
                                                    const limitReached = isStudent && count >= 10;

                                                    const params = new URLSearchParams({
                                                        gameName: title,
                                                        gamePath: finalGamePath,
                                                        classId: activeCourseData?.classId || '',
                                                        className: activeCourseData?.className || '',
                                                        courseId: activeCourseData?.id || '',
                                                        courseName: activeCourseData?.title || '',
                                                        unitId: unit.id,
                                                        unitName: unit.title,
                                                        topicId: topic.id,
                                                        topicName: topic.title,
                                                        from: isStudent ? 'student' : 'oyunlar',
                                                        isStatic: String(isStatic),
                                                    });
                                                    const finalUrl = `/oyunlar/${finalGamePath}/oyun?${params.toString()}`;

                                                    return (
                                                        <Link
                                                            key={topic.id}
                                                            href={finalUrl}
                                                            className={cn(
                                                                'group/card flex items-center justify-between p-2.5 sm:p-3 rounded-2xl border transition-all duration-200 active:translate-y-[1px] hover:-translate-y-[1px] hover:shadow-[0_10px_22px_-18px_rgba(15,23,42,0.6)]',
                                                                limitReached
                                                                    ? 'bg-slate-100 border-slate-200 opacity-75 hover:opacity-100 hover:translate-y-0'
                                                                    : cn('bg-white border-slate-200/80', theme.topicHover)
                                                            )}
                                                        >
                                                            <div className="flex-1 min-w-0 pr-2 flex items-center gap-2.5">
                                                                <div
                                                                    className={cn(
                                                                        'w-10 h-10 rounded-xl border flex items-center justify-center shrink-0 transition-colors',
                                                                        limitReached
                                                                            ? 'bg-slate-200 border-slate-300 text-slate-500'
                                                                            : theme.topicIconBg
                                                                    )}
                                                                >
                                                                    <Play className={cn('w-4 h-4 ml-0.5 fill-current', limitReached ? 'text-slate-500' : theme.topicText)} />
                                                                </div>
                                                                <h4
                                                                    className={cn(
                                                                        'text-xs sm:text-sm font-bold leading-snug break-words min-w-0',
                                                                        limitReached ? 'text-slate-500' : 'text-slate-800 group-hover/card:text-slate-950'
                                                                    )}
                                                                >
                                                                    {topic.title}
                                                                </h4>
                                                            </div>

                                                            <div className="flex items-center gap-1.5 shrink-0">
                                                                {isStudent && finalGamePath !== 'milyoner-yarismasi' && (
                                                                    <span
                                                                        className={cn(
                                                                            'px-2 py-1 rounded-lg text-[10px] sm:text-xs font-black border tabular-nums',
                                                                            limitReached
                                                                                ? 'bg-rose-50 text-rose-600 border-rose-200'
                                                                                : 'bg-slate-50 text-slate-500 border-slate-200'
                                                                        )}
                                                                    >
                                                                        {count}/10
                                                                    </span>
                                                                )}
                                                                <div
                                                                    className={cn(
                                                                        'w-8 h-8 rounded-xl border flex items-center justify-center transition-colors',
                                                                        limitReached
                                                                            ? 'bg-white border-slate-200 text-slate-400'
                                                                            : theme.arrowBg
                                                                    )}
                                                                >
                                                                    <ChevronRight className="h-4 w-4 transition-transform group-hover/card:translate-x-0.5" />
                                                                </div>
                                                            </div>
                                                        </Link>
                                                    );
                                                })}
                                            </>
                                        ) : (
                                            <div className="py-5 rounded-2xl border-2 border-dashed border-slate-200 bg-white text-slate-400 text-xs font-semibold text-center">
                                                Bu üniteye henüz konu eklenmemiş.
                                            </div>
                                        )}
                                    </div>
                                </div>
                            );
                        })}
                    </div>
                )}
            </main>
        </div>
    );
}
