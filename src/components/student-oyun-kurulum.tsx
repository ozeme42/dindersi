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
} from 'lucide-react';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { cn } from '@/lib/utils';
import { useAuth } from '@/context/auth-context';
import { getCurriculumForSelection, EnrichedCourse } from '@/components/actions/get-curriculum-for-selection';
import { getUserGamePlayCounts } from '@/app/student/actions';
import { getCourseDisplayInfo, sortCoursesByPriority } from '@/lib/course-order';
import { isStudentGameUser } from '@/lib/game-role';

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

                const { classGroups: fetchedGroups, error } = await getCurriculumForSelection('games', isStatic);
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
    }, [user, loading, isStudent, studentClassId, isStatic, title, finalGamePath]);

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
            <div className="flex min-h-[100dvh] w-full bg-gradient-to-b from-[#eff6ff] via-[#f7faff] to-[#eef2ff] items-center justify-center">
                <div className="flex flex-col items-center gap-3">
                    <Loader2 className="h-10 w-10 animate-spin text-sky-500" />
                    <p className="text-sm font-bold text-slate-500">Ders ve konular hazırlanıyor...</p>
                </div>
            </div>
        );
    }

    if (!courses || courses.length === 0) {
        return (
            <div className="flex min-h-[100dvh] w-full bg-gradient-to-b from-[#eff6ff] via-[#f7faff] to-[#eef2ff] items-center justify-center flex-col gap-4 p-4 text-center">
                <div className="w-16 h-16 rounded-2xl bg-white border-2 border-slate-200 border-b-[4px] flex items-center justify-center shadow-sm">
                    <IconComponent className="w-8 h-8 text-slate-400" />
                </div>
                <div className="space-y-1">
                    <h2 className="text-lg font-headline font-black text-slate-900">Sınıfınıza ait konu bulunamadı</h2>
                    <p className="text-xs sm:text-sm font-semibold text-slate-500">Etkinlikler sayfasına dönüp başka bir etkinlik seçebilirsiniz.</p>
                </div>
                <Link
                    href="/oyunlar"
                    className="px-5 py-2.5 rounded-2xl bg-sky-500 hover:bg-sky-600 text-white text-sm font-extrabold border-2 border-sky-600 border-b-[4px] border-b-sky-800 transition-all shadow-sm"
                >
                    Etkinliklere Dön
                </Link>
            </div>
        );
    }

    return (
        <div className="min-h-[100dvh] bg-gradient-to-b from-[#eff6ff] via-[#f7faff] to-[#eef2ff] text-slate-900 w-full pb-28 md:pb-12 font-sans overflow-x-hidden relative">
            {/* Ferah Pastel Arka Plan Işıkları */}
            <div className="fixed inset-0 pointer-events-none z-0 overflow-hidden">
                <div className="absolute -top-36 left-1/3 w-[520px] h-[360px] bg-sky-200/45 rounded-full blur-[110px]" />
                <div className="absolute top-1/3 -right-28 w-[380px] h-[380px] bg-violet-200/35 rounded-full blur-[110px]" />
                <div className="absolute bottom-0 -left-24 w-[360px] h-[320px] bg-emerald-200/30 rounded-full blur-[100px]" />
            </div>

            {/* ════════ STICKY ÜST BAR ════════ */}
            <header className="sticky top-0 z-40 w-full bg-white/85 backdrop-blur-2xl border-b border-slate-200/80 shadow-[0_2px_12px_-4px_rgba(15,23,42,0.06)]">
                <div className="w-full max-w-6xl mx-auto px-3.5 sm:px-6 lg:px-8 h-14 sm:h-16 flex items-center justify-between gap-2">
                    <div className="flex items-center gap-2.5 sm:gap-3 min-w-0">
                        <button
                            type="button"
                            onClick={handleBack}
                            aria-label="Geri Dön"
                            className="w-9 h-9 sm:w-10 sm:h-10 rounded-xl bg-white hover:bg-slate-50 border-2 border-slate-200 border-b-[3px] border-b-slate-300 text-slate-600 hover:text-slate-900 flex items-center justify-center shrink-0 transition-all active:translate-y-[1px]"
                        >
                            <ArrowLeft className="h-4 w-4 sm:h-5 sm:w-5" />
                        </button>
                        <div className="w-9 h-9 sm:w-10 sm:h-10 rounded-xl bg-gradient-to-br from-sky-500 to-indigo-600 flex items-center justify-center shadow-sm shadow-sky-500/25 shrink-0 text-white">
                            <IconComponent className="w-4 h-4 sm:w-5 sm:h-5" />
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
                            <span className="inline-flex items-center px-2.5 h-8 sm:h-9 rounded-xl bg-sky-50 border-2 border-sky-200/80 text-sky-700 font-extrabold text-[11px] sm:text-xs shadow-sm whitespace-nowrap">
                                {studentGradeLabel}
                            </span>
                        )}
                        {isStudent && typeof (user as any)?.score === 'number' && (
                            <Link
                                href="/student/shop"
                                title="Toplam XP"
                                className="flex items-center gap-1 bg-amber-50 hover:bg-amber-100/80 border-2 border-amber-200/90 rounded-xl px-2.5 h-8 sm:h-9 transition-colors shadow-sm"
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
            <main className="w-full max-w-6xl mx-auto px-3.5 sm:px-6 lg:px-8 pt-4 sm:pt-5 space-y-4 sm:space-y-5 relative z-10">
                {/* DERS SEÇİMİ + ARAMA KARTI */}
                <section className="rounded-3xl bg-white border-2 border-slate-200/90 border-b-[5px] border-b-slate-300/80 p-3 sm:p-4 shadow-sm space-y-3">
                    {/* Ziyaretçiler için tek ekranda Sınıf Seçimi */}
                    {!isStudent && classGroups.length > 1 && (
                        <div className="flex flex-wrap items-center gap-1.5 pb-2.5 border-b border-slate-100">
                            {classGroups.map((group) => {
                                const isClassActive = selectedClassName === group.name;
                                const label = /^\d+$/.test(group.name) ? `${group.name}. Sınıf` : group.name;
                                return (
                                    <button
                                        key={group.name}
                                        type="button"
                                        onClick={() => applyClassSelection(group)}
                                        className={cn(
                                            'inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl font-extrabold text-xs sm:text-sm transition-all duration-150 border-2 border-b-[3px] whitespace-nowrap cursor-pointer active:translate-y-[1px]',
                                            isClassActive
                                                ? 'bg-slate-900 border-slate-900 border-b-slate-950 text-white shadow-sm'
                                                : 'bg-slate-50 text-slate-600 hover:bg-slate-100 hover:text-slate-900 border-slate-200 border-b-slate-300'
                                        )}
                                    >
                                        <GraduationCap className="w-3.5 h-3.5 shrink-0" />
                                        <span>{label}</span>
                                    </button>
                                );
                            })}
                        </div>
                    )}
                    {/* Ders Sekmeleri (Her zaman: 1. Din Kültürü, 2. Siyer, 3. Kur'an-ı Kerim, diğerleri) */}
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
                                        setSearchQuery('');
                                    }}
                                    title={full || course.title}
                                    className={cn(
                                        'inline-flex items-center gap-1.5 px-2.5 sm:px-3.5 py-1.5 sm:py-2 rounded-xl sm:rounded-2xl font-extrabold text-[11px] sm:text-sm transition-all duration-150 border-2 border-b-[3px] sm:border-b-[4px] whitespace-nowrap focus-visible:outline-none active:translate-y-[1px]',
                                        isCourseActive
                                            ? 'bg-gradient-to-r from-sky-500 to-blue-600 border-sky-600 border-b-blue-800 text-white shadow-sm'
                                            : 'bg-white text-slate-600 hover:bg-slate-50 hover:text-slate-900 border-slate-200 border-b-slate-300'
                                    )}
                                >
                                    <BookOpen className="w-3.5 h-3.5 sm:w-4 sm:h-4 shrink-0" />
                                    <span>{short}</span>
                                </button>
                            );
                        })}
                    </div>

                    {/* Konu / Ünite Arama + Seçili Ders Bilgisi */}
                    <div className="flex items-center gap-2">
                        <div className="relative flex-1 flex items-center bg-slate-50 border-2 border-slate-200 focus-within:border-sky-400 focus-within:bg-white rounded-2xl px-3.5 py-2 transition-colors">
                            <Search className="h-4 w-4 text-slate-400 mr-2.5 shrink-0" />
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
                                    className="ml-1.5 p-1 rounded-full text-slate-400 hover:text-slate-700 hover:bg-slate-200 transition-colors"
                                >
                                    <X className="h-3.5 w-3.5" />
                                </button>
                            )}
                        </div>
                    </div>
                </section>

                {/* ÜNİTELER VE KONULAR */}
                {sortedUnits.length === 0 ? (
                    <div className="py-12 px-4 text-center rounded-3xl border-2 border-dashed border-slate-300 bg-white">
                        <Layers className="h-10 w-10 text-sky-400 mx-auto mb-2.5" />
                        <p className="text-slate-800 font-extrabold text-sm sm:text-base">Aramanızla eşleşen ünite veya konu bulunamadı.</p>
                    </div>
                ) : (
                    <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4 sm:gap-5 items-start">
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
                                    className="bg-white rounded-3xl border-2 border-slate-200/90 border-b-[5px] border-b-slate-300/80 shadow-sm overflow-hidden flex flex-col transition-all duration-200"
                                >
                                    {/* ÜNİTE BAŞLIĞI */}
                                    <div className={cn('relative p-4 sm:p-5 bg-gradient-to-br text-white', theme.headerFrom, theme.headerTo)}>
                                        <div className="flex items-center justify-between mb-1.5">
                                            <span className="px-2.5 py-0.5 rounded-lg text-[10px] font-black uppercase tracking-wider bg-white/25 text-white border border-white/30">
                                                {index + 1}. ÜNİTE
                                            </span>
                                            <span className="text-[11px] font-bold text-white/90">
                                                {sortedTopics.length} Konu
                                            </span>
                                        </div>
                                        <h3 className="text-base sm:text-lg font-headline font-black text-white leading-snug">
                                            {unit.title}
                                        </h3>
                                    </div>

                                    {/* KONULAR LİSTESİ */}
                                    <div className="p-3 sm:p-3.5 flex flex-col gap-2 bg-[#f9fbff]">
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
                                                            'group/card flex items-center justify-between p-2.5 sm:p-3 rounded-2xl border-2 border-b-[3px] transition-all duration-200 active:translate-y-[1px]',
                                                            isKarmaLimitReached
                                                                ? 'bg-slate-100 border-slate-200 border-b-slate-300 opacity-75 hover:opacity-100'
                                                                : 'bg-violet-50/90 border-violet-200 border-b-violet-300 hover:bg-violet-100/80'
                                                        )}
                                                    >
                                                        <div className="flex-1 min-w-0 pr-2 flex items-center gap-2.5">
                                                            <div
                                                                className={cn(
                                                                    'w-9 h-9 rounded-xl flex items-center justify-center shrink-0 shadow-sm',
                                                                    isKarmaLimitReached
                                                                        ? 'bg-slate-300 text-slate-600'
                                                                        : 'bg-violet-500 text-white'
                                                                )}
                                                            >
                                                                <Layers className="w-4 h-4" />
                                                            </div>
                                                            <h4
                                                                className={cn(
                                                                    'text-xs sm:text-sm font-black tracking-tight break-words min-w-0',
                                                                    isKarmaLimitReached ? 'text-slate-600' : 'text-violet-950'
                                                                )}
                                                            >
                                                                Tüm Ünite Konuları (Karma)
                                                            </h4>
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
                                                                <Play className="h-4 w-4 ml-0.5" />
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
                                                                'group/card flex items-center justify-between p-2.5 sm:p-3 rounded-2xl border-2 border-b-[3px] transition-all duration-200 active:translate-y-[1px]',
                                                                limitReached
                                                                    ? 'bg-slate-100 border-slate-200 border-b-slate-300 opacity-75 hover:opacity-100'
                                                                    : cn('bg-white border-slate-200/80 border-b-slate-300/70', theme.topicHover)
                                                            )}
                                                        >
                                                            <div className="flex-1 min-w-0 pr-2 flex items-center gap-2.5">
                                                                <div
                                                                    className={cn(
                                                                        'w-9 h-9 rounded-xl border flex items-center justify-center shrink-0',
                                                                        limitReached
                                                                            ? 'bg-slate-200 border-slate-300 text-slate-500'
                                                                            : theme.topicIconBg
                                                                    )}
                                                                >
                                                                    <Play className={cn('w-4 h-4 ml-0.5', limitReached ? 'text-slate-500' : theme.topicText)} />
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
                                                                    <Gamepad2 className="h-4 w-4" />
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
