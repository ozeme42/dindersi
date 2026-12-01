'use client';

import React, { useState, useEffect, useMemo, Suspense } from 'react';
import {
    Loader2,
    ArrowRight,
    BookOpen,
    Layers,
    ArrowLeft,
    FileText,
    Search,
    X,
    ChevronDown,
    Sparkles,
    History,
    LayoutTemplate,
    StickyNote,
} from 'lucide-react';
import Link from 'next/link';
import { cn } from '@/lib/utils';
import { useAuth } from '@/context/auth-context';
import { getCurriculumForSelection, EnrichedCourse } from '@/components/actions/get-curriculum-for-selection';
import { getCourseDisplayInfo, sortCoursesByPriority } from '@/lib/course-order';

const UNIT_THEMES = [
    {
        headerFrom: 'from-emerald-500',
        headerTo: 'to-teal-600',
        topicText: 'text-emerald-600',
        topicIconBg: 'bg-emerald-50 border-emerald-200',
        topicHover: 'hover:bg-emerald-50/70 hover:border-emerald-300',
        arrowHover: 'group-hover/card:bg-emerald-500 group-hover/card:border-emerald-500 group-hover/card:text-white',
    },
    {
        headerFrom: 'from-indigo-500',
        headerTo: 'to-blue-600',
        topicText: 'text-indigo-600',
        topicIconBg: 'bg-indigo-50 border-indigo-200',
        topicHover: 'hover:bg-indigo-50/70 hover:border-indigo-300',
        arrowHover: 'group-hover/card:bg-indigo-500 group-hover/card:border-indigo-500 group-hover/card:text-white',
    },
    {
        headerFrom: 'from-amber-400',
        headerTo: 'to-orange-500',
        topicText: 'text-amber-600',
        topicIconBg: 'bg-amber-50 border-amber-200',
        topicHover: 'hover:bg-amber-50/70 hover:border-amber-300',
        arrowHover: 'group-hover/card:bg-amber-500 group-hover/card:border-amber-500 group-hover/card:text-white',
    },
    {
        headerFrom: 'from-violet-500',
        headerTo: 'to-purple-600',
        topicText: 'text-violet-600',
        topicIconBg: 'bg-violet-50 border-violet-200',
        topicHover: 'hover:bg-violet-50/70 hover:border-violet-300',
        arrowHover: 'group-hover/card:bg-violet-500 group-hover/card:border-violet-500 group-hover/card:text-white',
    },
    {
        headerFrom: 'from-cyan-500',
        headerTo: 'to-sky-600',
        topicText: 'text-cyan-600',
        topicIconBg: 'bg-cyan-50 border-cyan-200',
        topicHover: 'hover:bg-cyan-50/70 hover:border-cyan-300',
        arrowHover: 'group-hover/card:bg-cyan-500 group-hover/card:border-cyan-500 group-hover/card:text-white',
    },
];

const getUnitTheme = (index: number) => UNIT_THEMES[index % UNIT_THEMES.length];

type LastOpenedNote = {
    href: string;
    title: string;
    courseShort: string;
    unitTitle?: string;
};

function DersNotlariPage() {
    const { user, loading } = useAuth();
    const [courses, setCourses] = useState<EnrichedCourse[]>([]);
    const [activeCourseId, setActiveCourseId] = useState<string | null>(null);
    const [selectedUnitId, setSelectedUnitId] = useState<string>('all');
    const [searchQuery, setSearchQuery] = useState('');
    const [collapsedUnits, setCollapsedUnits] = useState<Record<string, boolean>>({});
    const [lastOpened, setLastOpened] = useState<LastOpenedNote | null>(null);
    const [isLoadingData, setIsLoadingData] = useState(true);

    const studentGrade = useMemo(() => {
        if (user?.class) {
            const gradeMatch = user.class.match(/\d+/);
            if (gradeMatch) return gradeMatch[0];
            return user.class.split(' - ')[0].trim();
        }
        return '5';
    }, [user?.class]);

    const lastOpenedStorageKey = `last_ders_notu_${user?.uid || 'guest'}`;

    useEffect(() => {
        try {
            const raw = localStorage.getItem(lastOpenedStorageKey);
            if (raw) {
                const parsed = JSON.parse(raw);
                if (parsed?.href && parsed?.title) {
                    setLastOpened(parsed);
                }
            }
        } catch {
            // ignore storage errors
        }
    }, [lastOpenedStorageKey]);

    useEffect(() => {
        const fetchData = async () => {
            if (loading) return;
            setIsLoadingData(true);
            try {
                const { classGroups, error } = await getCurriculumForSelection('yazilacaklar', true);
                if (!error && classGroups) {
                    const myClassGroup =
                        classGroups.find(
                            (g) => String(g.name) === studentGrade || String(g.name).includes(studentGrade)
                        ) || classGroups[0];

                    if (myClassGroup && myClassGroup.courses.length > 0) {
                        const orderedCourses = sortCoursesByPriority(myClassGroup.courses);
                        setCourses(orderedCourses);
                        setActiveCourseId(orderedCourses[0].id);
                    } else {
                        setCourses([]);
                    }
                } else {
                    setCourses([]);
                }
            } catch (err) {
                console.error(err);
                setCourses([]);
            } finally {
                setIsLoadingData(false);
            }
        };

        fetchData();
    }, [user, loading, studentGrade]);

    const activeCourseData = useMemo(() => {
        return courses.find((c) => c.id === activeCourseId) || courses[0];
    }, [courses, activeCourseId]);

    const allSortedUnits = useMemo(() => {
        return [...(activeCourseData?.units || [])].sort((a, b) =>
            (a.title || '').localeCompare(b.title || '', 'tr', { numeric: true })
        );
    }, [activeCourseData]);

    const normalizedQuery = searchQuery.trim().toLocaleLowerCase('tr');

    const visibleUnits = useMemo(() => {
        const baseUnits =
            selectedUnitId === 'all' || normalizedQuery
                ? allSortedUnits
                : allSortedUnits.filter((u) => u.id === selectedUnitId);

        if (!normalizedQuery) return baseUnits;

        return baseUnits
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
    }, [allSortedUnits, selectedUnitId, normalizedQuery]);

    const stats = useMemo(() => {
        const totalUnits = allSortedUnits.length;
        const totalTopics = allSortedUnits.reduce((acc, u) => acc + (u.topics?.length || 0), 0);
        return { totalUnits, totalTopics };
    }, [allSortedUnits]);

    const handleRememberNote = (note: LastOpenedNote) => {
        setLastOpened(note);
        try {
            localStorage.setItem(lastOpenedStorageKey, JSON.stringify(note));
        } catch {
            // ignore storage errors
        }
    };

    const toggleUnitCollapse = (unitId: string) => {
        setCollapsedUnits((prev) => ({ ...prev, [unitId]: !prev[unitId] }));
    };

    if (loading) {
        return (
            <div className="flex h-[100dvh] w-full items-center justify-center bg-gradient-to-b from-[#eff6ff] via-[#f7faff] to-[#eef2ff]">
                <Loader2 className="h-10 w-10 animate-spin text-indigo-500" />
            </div>
        );
    }

    const activeCourseShort = getCourseDisplayInfo(activeCourseData?.title || '').short || 'Ders';

    return (
        <div className="min-h-[100dvh] bg-gradient-to-b from-[#eff6ff] via-[#f7faff] to-[#eef2ff] text-slate-900 w-full pb-28 md:pb-12 relative overflow-x-clip font-sans">
            {/* Pastel Arka Plan Işıkları */}
            <div className="fixed inset-0 pointer-events-none z-0 overflow-hidden">
                <div className="absolute -top-36 left-1/4 w-[480px] h-[340px] bg-indigo-200/40 rounded-full blur-[110px]" />
                <div className="absolute bottom-0 right-1/4 w-[400px] h-[320px] bg-sky-200/35 rounded-full blur-[100px]" />
            </div>

            {/* ════════ YAPIŞKAN ÜST BAR ════════ */}
            <header className="sticky top-0 z-40 w-full bg-white/85 backdrop-blur-2xl border-b border-slate-200/80 shadow-[0_2px_12px_-4px_rgba(15,23,42,0.06)]">
                <div className="w-full max-w-6xl mx-auto px-3.5 sm:px-6 lg:px-8 h-14 sm:h-16 flex items-center justify-between gap-2">
                    <div className="flex items-center gap-2.5 sm:gap-3 min-w-0">
                        <Link
                            href="/student"
                            aria-label="Öğrenci Paneline Dön"
                            className="w-9 h-9 sm:w-10 sm:h-10 rounded-xl bg-white hover:bg-slate-50 border-2 border-slate-200 border-b-[3px] border-b-slate-300 text-slate-600 hover:text-slate-900 flex items-center justify-center shrink-0 transition-all active:translate-y-[1px]"
                        >
                            <ArrowLeft className="h-4 w-4 sm:h-5 sm:w-5" />
                        </Link>
                        <div className="w-9 h-9 sm:w-10 sm:h-10 rounded-xl bg-gradient-to-br from-indigo-500 to-blue-600 flex items-center justify-center shadow-sm shadow-indigo-500/25 shrink-0 text-white">
                            <BookOpen className="w-4 h-4 sm:w-5 sm:h-5" />
                        </div>
                        <div className="min-w-0">
                            <h1 className="font-headline font-black text-sm sm:text-lg text-slate-900 truncate leading-tight">
                                Ders Notları
                            </h1>
                            <p className="text-[11px] font-semibold text-slate-500 truncate hidden sm:block">
                                Konu özetleri, kavramlar ve önemli notlar
                            </p>
                        </div>
                    </div>

                    <div className="flex items-center gap-1.5 sm:gap-2 shrink-0">
                        <span className="inline-flex items-center px-2.5 h-8 sm:h-9 rounded-xl bg-indigo-50 border-2 border-indigo-200/80 text-indigo-700 font-extrabold text-[11px] sm:text-xs shadow-sm whitespace-nowrap">
                            {/^\d+$/.test(studentGrade) ? `${studentGrade}. Sınıf` : studentGrade}
                        </span>
                        {!isLoadingData && stats.totalTopics > 0 && (
                            <span className="hidden xs:inline-flex sm:inline-flex items-center gap-1 px-2.5 h-8 sm:h-9 rounded-xl bg-sky-50 border-2 border-sky-200/80 text-sky-700 font-extrabold text-[11px] sm:text-xs tabular-nums whitespace-nowrap">
                                <FileText className="w-3.5 h-3.5 text-sky-500" />
                                {stats.totalTopics} Konu
                            </span>
                        )}
                    </div>
                </div>
            </header>

            {/* ════════ ANA İÇERİK ════════ */}
            <main className="max-w-6xl mx-auto px-3.5 sm:px-6 lg:px-8 pt-4 sm:pt-5 relative z-10 space-y-4">
                {isLoadingData ? (
                    <div className="flex flex-col items-center justify-center py-24 gap-3">
                        <Loader2 className="h-10 w-10 animate-spin text-indigo-500" />
                        <p className="text-xs sm:text-sm font-bold text-slate-500">Ders notları yükleniyor...</p>
                    </div>
                ) : (
                    <>
                        {/* DERS SEKMELERİ + ARAMA + ÜNİTE FİLTRE KONTROLÜ */}
                        <section className="rounded-3xl bg-white border-2 border-slate-200/90 border-b-[5px] border-b-slate-300/80 p-3 sm:p-4 shadow-sm space-y-3">
                            {/* Ders Sekmeleri (Sabit sıra: Din Kültürü → Siyer → Kur'an-ı Kerim) */}
                            {courses.length > 0 && (
                                <div className="flex flex-wrap items-center gap-1.5 sm:gap-2">
                                    {courses.map((course) => {
                                        const isCourseActive = activeCourseData?.id === course.id;
                                        const { short, full } = getCourseDisplayInfo(course.title);
                                        return (
                                            <button
                                                key={course.id}
                                                type="button"
                                                onClick={() => {
                                                    setActiveCourseId(course.id);
                                                    setSelectedUnitId('all');
                                                    setSearchQuery('');
                                                    setCollapsedUnits({});
                                                }}
                                                title={full || course.title}
                                                className={cn(
                                                    'inline-flex items-center gap-1.5 px-2.5 sm:px-3.5 py-1.5 sm:py-2 rounded-xl sm:rounded-2xl font-extrabold text-[11px] sm:text-sm transition-all duration-150 border-2 border-b-[3px] sm:border-b-[4px] whitespace-nowrap active:translate-y-[1px]',
                                                    isCourseActive
                                                        ? 'bg-gradient-to-r from-indigo-500 to-blue-600 border-indigo-600 border-b-blue-800 text-white shadow-sm'
                                                        : 'bg-white text-slate-600 hover:bg-slate-50 hover:text-slate-900 border-slate-200 border-b-slate-300'
                                                )}
                                            >
                                                <BookOpen className="w-3.5 h-3.5 sm:w-4 sm:h-4 shrink-0" />
                                                <span>{short}</span>
                                            </button>
                                        );
                                    })}
                                </div>
                            )}

                            {/* Hızlı Konu Arama */}
                            <div className="relative flex items-center bg-slate-50 border-2 border-slate-200 focus-within:border-indigo-400 focus-within:bg-white rounded-2xl px-3.5 py-2.5 transition-colors">
                                <Search className="h-4 w-4 text-slate-400 mr-2.5 shrink-0" />
                                <input
                                    type="text"
                                    value={searchQuery}
                                    onChange={(e) => setSearchQuery(e.target.value)}
                                    placeholder={`${activeCourseShort} içinde ünite veya konu ara...`}
                                    className="bg-transparent border-none outline-none w-full text-xs sm:text-sm font-semibold text-slate-900 placeholder-slate-400"
                                />
                                {searchQuery && (
                                    <button
                                        type="button"
                                        onClick={() => setSearchQuery('')}
                                        aria-label="Aramayı temizle"
                                        className="ml-1.5 p-1 rounded-full text-slate-400 hover:text-slate-700 hover:bg-slate-200 transition-colors"
                                    >
                                        <X className="h-3.5 w-3.5" />
                                    </button>
                                )}
                            </div>

                            {/* Ünite Hızlı Seçim Hapları (Mobilde Tek Dokunuşla Üniteye Atla) */}
                            {!normalizedQuery && allSortedUnits.length > 1 && (
                                <div className="flex items-center gap-1.5 overflow-x-auto no-scrollbar pb-0.5">
                                    <button
                                        type="button"
                                        onClick={() => setSelectedUnitId('all')}
                                        className={cn(
                                            'flex-shrink-0 px-3 py-1.5 rounded-xl font-extrabold text-[11px] sm:text-xs border-2 transition-all whitespace-nowrap',
                                            selectedUnitId === 'all'
                                                ? 'bg-sky-50 border-sky-400 text-sky-700'
                                                : 'bg-slate-50 border-slate-200 text-slate-600 hover:bg-slate-100'
                                        )}
                                    >
                                        Tümü ({allSortedUnits.length})
                                    </button>
                                    {allSortedUnits.map((unit, idx) => {
                                        const isSelected = selectedUnitId === unit.id;
                                        return (
                                            <button
                                                key={unit.id}
                                                type="button"
                                                onClick={() => {
                                                    setSelectedUnitId(unit.id);
                                                    setCollapsedUnits((prev) => ({ ...prev, [unit.id]: false }));
                                                }}
                                                className={cn(
                                                    'flex-shrink-0 px-3 py-1.5 rounded-xl font-extrabold text-[11px] sm:text-xs border-2 transition-all whitespace-nowrap',
                                                    isSelected
                                                        ? 'bg-indigo-50 border-indigo-400 text-indigo-700'
                                                        : 'bg-slate-50 border-slate-200 text-slate-600 hover:bg-slate-100'
                                                )}
                                            >
                                                {idx + 1}. Ünite
                                            </button>
                                        );
                                    })}
                                </div>
                            )}
                        </section>

                        {/* KALDIĞIN YERDEN DEVAM ET (Varsa) */}
                        {lastOpened && !normalizedQuery && selectedUnitId === 'all' && (
                            <Link
                                href={lastOpened.href}
                                className="flex items-center justify-between gap-3 p-3 sm:p-3.5 rounded-2xl bg-white border-2 border-sky-200/90 border-b-[4px] border-b-sky-300 hover:border-sky-400 shadow-sm transition-all active:translate-y-[1px] group"
                            >
                                <div className="flex items-center gap-2.5 min-w-0">
                                    <div className="w-9 h-9 rounded-xl bg-gradient-to-br from-sky-500 to-indigo-500 text-white flex items-center justify-center shrink-0 shadow-xs">
                                        <History className="w-4 h-4" />
                                    </div>
                                    <div className="min-w-0">
                                        <span className="text-[10px] font-extrabold uppercase tracking-wider text-sky-600 block leading-none mb-0.5">
                                            Son Okunan · {lastOpened.courseShort}
                                        </span>
                                        <p className="text-xs sm:text-sm font-black text-slate-900 truncate">
                                            {lastOpened.title}
                                        </p>
                                    </div>
                                </div>
                                <div className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-xl bg-sky-50 border border-sky-200 text-sky-700 text-[11px] font-extrabold shrink-0 group-hover:bg-sky-500 group-hover:text-white group-hover:border-sky-500 transition-colors">
                                    <span>Devam Et</span>
                                    <ArrowRight className="w-3.5 h-3.5" />
                                </div>
                            </Link>
                        )}

                        {/* BOŞ DURUM */}
                        {courses.length === 0 ? (
                            <div className="py-14 px-4 text-center rounded-3xl border-2 border-dashed border-slate-300 bg-white">
                                <Layers className="h-11 w-11 text-indigo-400 mx-auto mb-3" />
                                <p className="text-slate-800 font-extrabold text-sm sm:text-base">
                                    Bu sınıfa ait henüz ders notu bulunamadı.
                                </p>
                            </div>
                        ) : visibleUnits.length === 0 ? (
                            <div className="py-12 px-4 text-center rounded-3xl border-2 border-dashed border-slate-300 bg-white space-y-2">
                                <Search className="h-10 w-10 text-indigo-400 mx-auto" />
                                <p className="text-slate-800 font-extrabold text-sm sm:text-base">
                                    Aramanızla eşleşen ünite veya konu bulunamadı.
                                </p>
                                <button
                                    type="button"
                                    onClick={() => setSearchQuery('')}
                                    className="px-4 py-1.5 rounded-xl bg-indigo-50 text-indigo-700 border border-indigo-200 text-xs font-extrabold hover:bg-indigo-100 transition-colors"
                                >
                                    Aramayı Temizle
                                </button>
                            </div>
                        ) : (
                            /* ÜNİTELER VE KONULAR LİSTESİ */
                            <div
                                className={cn(
                                    'grid gap-4 sm:gap-5 items-start',
                                    visibleUnits.length === 1
                                        ? 'grid-cols-1 max-w-2xl mx-auto'
                                        : 'grid-cols-1 md:grid-cols-2 xl:grid-cols-3'
                                )}
                            >
                                {visibleUnits.map((unit) => {
                                    const originalUnitIndex = allSortedUnits.findIndex((u) => u.id === unit.id);
                                    const displayIndex = originalUnitIndex >= 0 ? originalUnitIndex : 0;
                                    const theme = getUnitTheme(displayIndex);
                                    const sortedTopics = [...(unit.topics || [])].sort((a, b) =>
                                        (a.title || '').localeCompare(b.title || '', 'tr', { numeric: true })
                                    );
                                    const isCollapsed = !normalizedQuery && selectedUnitId === 'all' && !!collapsedUnits[unit.id];

                                    return (
                                        <div
                                            key={unit.id}
                                            className="bg-white rounded-3xl border-2 border-slate-200/90 border-b-[5px] border-b-slate-300/80 shadow-sm overflow-hidden flex flex-col transition-all duration-200"
                                        >
                                            {/* ÜNİTE BAŞLIĞI (Mobilde Katlanabilir) */}
                                            <button
                                                type="button"
                                                onClick={() => {
                                                    if (selectedUnitId === 'all' && !normalizedQuery) {
                                                        toggleUnitCollapse(unit.id);
                                                    }
                                                }}
                                                className={cn(
                                                    'relative p-4 sm:p-5 bg-gradient-to-br text-white text-left w-full transition-opacity',
                                                    theme.headerFrom,
                                                    theme.headerTo,
                                                    selectedUnitId === 'all' && !normalizedQuery && 'active:opacity-95'
                                                )}
                                            >
                                                <div className="flex items-center justify-between mb-1.5 gap-2">
                                                    <span className="px-2.5 py-0.5 rounded-lg text-[10px] font-black uppercase tracking-wider bg-white/25 text-white border border-white/30">
                                                        {displayIndex + 1}. ÜNİTE
                                                    </span>
                                                    <div className="flex items-center gap-1.5">
                                                        <span className="text-[11px] font-bold text-white/90">
                                                            {sortedTopics.length} Konu
                                                        </span>
                                                        {selectedUnitId === 'all' && !normalizedQuery && (
                                                            <ChevronDown
                                                                className={cn(
                                                                    'w-4 h-4 text-white/90 transition-transform duration-200',
                                                                    isCollapsed && '-rotate-90'
                                                                )}
                                                            />
                                                        )}
                                                    </div>
                                                </div>
                                                <h3 className="text-base sm:text-lg font-headline font-black text-white leading-snug">
                                                    {unit.title}
                                                </h3>
                                            </button>

                                            {/* KONULAR LİSTESİ */}
                                            {!isCollapsed && (
                                                <div className="p-2.5 sm:p-3.5 flex flex-col gap-2 bg-[#f9fbff]">
                                                    {(unit as any).hasUnitOzet && !normalizedQuery && (
                                                        <Link
                                                            href={`/student/ders-notlari/${activeCourseData.id}/${unit.id}/unit-summary`}
                                                            onClick={() =>
                                                                handleRememberNote({
                                                                    href: `/student/ders-notlari/${activeCourseData.id}/${unit.id}/unit-summary`,
                                                                    title: `${unit.title} · Ünite Özeti`,
                                                                    courseShort: activeCourseShort,
                                                                })
                                                            }
                                                            className="group/card flex items-center justify-between p-3 rounded-2xl bg-cyan-50 border-2 border-cyan-200 border-b-[3px] border-b-cyan-300 transition-all duration-150 hover:bg-cyan-100/70 active:translate-y-[1px] min-h-[54px]"
                                                        >
                                                            <div className="flex-1 min-w-0 pr-2 flex items-center gap-2.5">
                                                                <div className="w-9 h-9 rounded-xl bg-cyan-500 text-white flex items-center justify-center shrink-0 shadow-sm">
                                                                    <Sparkles className="w-4 h-4" />
                                                                </div>
                                                                <div className="min-w-0">
                                                                    <h4 className="text-xs sm:text-sm font-black text-cyan-950 tracking-tight break-words">
                                                                        Ünite Özeti
                                                                    </h4>
                                                                    <span className="text-[10px] font-bold text-cyan-700 block">
                                                                        Tüm ünitenin hızlı özeti
                                                                    </span>
                                                                </div>
                                                            </div>
                                                            <div className="flex-shrink-0 w-8 h-8 rounded-xl bg-white border border-cyan-200 text-cyan-600 flex items-center justify-center group-hover/card:bg-cyan-500 group-hover/card:text-white transition-colors">
                                                                <ArrowRight className="h-4 w-4" />
                                                            </div>
                                                        </Link>
                                                    )}

                                                    {sortedTopics.length > 0 ? (
                                                        sortedTopics.map((topic) => {
                                                            const topicHref = `/student/ders-notlari/${activeCourseData.id}/${unit.id}/${topic.id}`;
                                                            const hasOzet = !!(topic as any).hasOzetContent;
                                                            return (
                                                                <Link
                                                                    key={topic.id}
                                                                    href={topicHref}
                                                                    onClick={() =>
                                                                        handleRememberNote({
                                                                            href: topicHref,
                                                                            title: topic.title,
                                                                            courseShort: activeCourseShort,
                                                                            unitTitle: unit.title,
                                                                        })
                                                                    }
                                                                    className={cn(
                                                                        'group/card flex items-center justify-between p-3 rounded-2xl bg-white border-2 border-slate-200/80 border-b-[3px] border-b-slate-300/70 transition-all duration-150 active:translate-y-[1px] min-h-[54px]',
                                                                        theme.topicHover
                                                                    )}
                                                                >
                                                                    <div className="flex-1 min-w-0 pr-2 flex items-center gap-2.5">
                                                                        <div
                                                                            className={cn(
                                                                                'w-9 h-9 rounded-xl border flex items-center justify-center shrink-0',
                                                                                theme.topicIconBg
                                                                            )}
                                                                        >
                                                                            {hasOzet ? (
                                                                                <LayoutTemplate className={cn('w-4 h-4', theme.topicText)} />
                                                                            ) : (
                                                                                <StickyNote className={cn('w-4 h-4', theme.topicText)} />
                                                                            )}
                                                                        </div>
                                                                        <div className="min-w-0 flex-1">
                                                                            <h4 className="text-xs sm:text-sm font-bold leading-snug text-slate-800 group-hover/card:text-slate-950 break-words">
                                                                                {topic.title}
                                                                            </h4>
                                                                            <div className="flex items-center gap-1.5 mt-0.5">
                                                                                {hasOzet && (
                                                                                    <span className="text-[10px] font-extrabold text-sky-600 bg-sky-50 border border-sky-200/80 px-1.5 py-0.2 rounded-md">
                                                                                        Özet
                                                                                    </span>
                                                                                )}
                                                                                <span className="text-[10px] font-bold text-slate-500">
                                                                                    Kavram & Notlar
                                                                                </span>
                                                                            </div>
                                                                        </div>
                                                                    </div>
                                                                    <div
                                                                        className={cn(
                                                                            'flex-shrink-0 w-8 h-8 rounded-xl bg-slate-50 border border-slate-200 text-slate-400 flex items-center justify-center transition-all',
                                                                            theme.arrowHover
                                                                        )}
                                                                    >
                                                                        <ArrowRight className="h-4 w-4" />
                                                                    </div>
                                                                </Link>
                                                            );
                                                        })
                                                    ) : (
                                                        !(unit as any).hasUnitOzet && (
                                                            <div className="py-5 rounded-2xl border-2 border-dashed border-slate-200 bg-white text-slate-400 text-xs font-semibold text-center">
                                                                Bu üniteye henüz içerik eklenmemiş.
                                                            </div>
                                                        )
                                                    )}
                                                </div>
                                            )}
                                        </div>
                                    );
                                })}
                            </div>
                        )}
                    </>
                )}
            </main>
        </div>
    );
}

export default function DersNotlariSuspense() {
    return (
        <Suspense
            fallback={
                <div className="flex h-[100dvh] w-full items-center justify-center bg-gradient-to-b from-[#eff6ff] via-[#f7faff] to-[#eef2ff]">
                    <Loader2 className="h-10 w-10 animate-spin text-indigo-500" />
                </div>
            }
        >
            <DersNotlariPage />
        </Suspense>
    );
}
