'use client';

import React, { useCallback, useEffect, useMemo, useState } from 'react';
import Link from 'next/link';
import {
    ArrowLeft,
    BookOpen,
    Brain,
    ChevronDown,
    ChevronRight,
    Clock,
    Crown,
    Eye,
    Flag,
    HelpCircle,
    Layers,
    Loader2,
    Map as MapIcon,
    MapPin,
    RefreshCw,
    Sparkles,
    Target,
    Trophy,
} from 'lucide-react';
import { useAuth } from '@/context/auth-context';
import { cn } from '@/lib/utils';
import {
    createEmptyMasteryOverview,
    getMasteryStepInfo,
    type MasteryLevel,
    type MasteryOverviewData,
    type MasteryTopicProgress,
} from '@/lib/mastery';
import {
    getCurriculumForSelection,
    type EnrichedCourse,
} from '@/components/actions/get-curriculum-for-selection';
import { sortCoursesByPriority } from '@/lib/course-order';
import { getMasteryOverviewAction } from '../actions';

type MapLevel = 0 | MasteryLevel;

type MapLevelStyle = {
    label: string;
    icon: React.ElementType;
    node: string;
    badge: string;
    text: string;
    bar: string;
    soft: string;
    border: string;
};

const MAP_LEVEL_STYLES: Record<MapLevel, MapLevelStyle> = {
    0: {
        label: 'Başlanmadı',
        icon: Flag,
        node: 'border-slate-200 bg-slate-100 text-slate-400',
        badge: 'border-slate-200 bg-slate-50 text-slate-500',
        text: 'text-slate-400',
        bar: 'bg-slate-200',
        soft: 'bg-slate-50/70 border-slate-100',
        border: 'border-slate-200',
    },
    1: {
        label: 'Tanıma',
        icon: Eye,
        node: 'border-sky-200 bg-gradient-to-br from-sky-400 to-cyan-500 text-white',
        badge: 'border-sky-200 bg-sky-50 text-sky-700',
        text: 'text-sky-600',
        bar: 'bg-sky-400',
        soft: 'bg-sky-50/70 border-sky-100',
        border: 'border-sky-100',
    },
    2: {
        label: 'Anlama',
        icon: Brain,
        node: 'border-indigo-200 bg-gradient-to-br from-indigo-500 to-blue-600 text-white',
        badge: 'border-indigo-200 bg-indigo-50 text-indigo-700',
        text: 'text-indigo-600',
        bar: 'bg-indigo-500',
        soft: 'bg-indigo-50/70 border-indigo-100',
        border: 'border-indigo-100',
    },
    3: {
        label: 'Uygulama',
        icon: Target,
        node: 'border-amber-200 bg-gradient-to-br from-amber-400 to-orange-500 text-white',
        badge: 'border-amber-200 bg-amber-50 text-amber-700',
        text: 'text-amber-600',
        bar: 'bg-amber-400',
        soft: 'bg-amber-50/70 border-amber-100',
        border: 'border-amber-100',
    },
    4: {
        label: 'Ustalık',
        icon: Crown,
        node: 'border-emerald-200 bg-gradient-to-br from-emerald-500 to-teal-500 text-white',
        badge: 'border-emerald-200 bg-emerald-50 text-emerald-700',
        text: 'text-emerald-600',
        bar: 'bg-emerald-500',
        soft: 'bg-emerald-50/70 border-emerald-100',
        border: 'border-emerald-100',
    },
};

const LEVEL_ORDER: MapLevel[] = [0, 1, 2, 3, 4];

const LEVEL_SHORT_DESCRIPTIONS: Record<MapLevel, string> = {
    0: 'Henüz başlanmadı',
    1: 'İlk kez gördün',
    2: 'Tanımla eşleştirirsin',
    3: 'Oyunlarda kullanırsın',
    4: 'Kalıcı hafızada',
};

function getStudentGrade(userClass?: string | null): string {
    if (userClass) {
        const gradeMatch = userClass.match(/\d+/);
        if (gradeMatch) return gradeMatch[0];
        return userClass.split(' - ')[0].trim();
    }
    return '5';
}

type MapTopic = {
    id: string;
    title: string;
};

type MapUnit = {
    id: string;
    title: string;
    topics: MapTopic[];
};

type MapCourse = {
    id: string;
    title: string;
    units: MapUnit[];
};

function prepareCourses(rawCourses: EnrichedCourse[]): MapCourse[] {
    const prepared: MapCourse[] = (rawCourses || [])
        .filter((course) => !course.isTeacherOnly && course.isPublished !== false)
        .map((course) => ({
            id: course.id,
            title: course.title,
            units: [...(course.units || [])]
                .filter((unit) => unit.isPublished !== false)
                .map((unit) => ({
                    id: unit.id,
                    title: unit.title,
                    topics: [...(unit.topics || [])]
                        .filter((topic) => topic.isPublished !== false)
                        .sort((a, b) =>
                            (a.title || '').localeCompare(b.title || '', 'tr', { numeric: true })
                        )
                        .map((topic) => ({ id: topic.id, title: topic.title })),
                }))
                .sort((a, b) =>
                    (a.title || '').localeCompare(b.title || '', 'tr', { numeric: true })
                ),
        }));

    return sortCoursesByPriority(prepared);
}

function getMapStats(
    units: MapUnit[] | null | undefined,
    topicProgressMap: Map<string, MasteryTopicProgress>,
    dueCountByTopic: Map<string, number>
): {
    units: number;
    topics: number;
    started: number;
    mastered: number;
    due: number;
    percent: number;
} {
    const safeUnits = units || [];
    let topics = 0;
    let started = 0;
    let mastered = 0;
    let due = 0;
    let levelSum = 0;

    for (const unit of safeUnits) {
        for (const topic of unit.topics || []) {
            topics++;
            const progress = topicProgressMap.get(topic.id);
            const level = progress?.level || 0;
            if (progress) started++;
            if (level === 4) mastered++;
            levelSum += level;
            due += dueCountByTopic.get(topic.id) || 0;
        }
    }

    return {
        units: safeUnits.length,
        topics,
        started,
        mastered,
        due,
        percent: topics > 0 ? Math.round((levelSum / (topics * 4)) * 100) : 0,
    };
}

export default function UnitMapPage() {
    const { user, loading } = useAuth();

    const [courses, setCourses] = useState<MapCourse[]>([]);
    const [overview, setOverview] = useState<MasteryOverviewData>(() =>
        createEmptyMasteryOverview()
    );
    const [isLoading, setIsLoading] = useState(true);
    const [loadError, setLoadError] = useState<string | null>(null);
    const [selectedCourseId, setSelectedCourseId] = useState<string | null>(null);
    const [classLabel, setClassLabel] = useState('');
    const [isGuideOpen, setIsGuideOpen] = useState(false);

    const loadMap = useCallback(
        async (showSpinner = true) => {
            if (!user?.uid) {
                setIsLoading(false);
                return;
            }
            if (showSpinner) setIsLoading(true);
            setLoadError(null);

            try {
                const [masteryRes, curriculumRes] = await Promise.all([
                    getMasteryOverviewAction(user.uid),
                    getCurriculumForSelection('portal', true),
                ]);

                if (masteryRes.success) {
                    setOverview({
                        cards: masteryRes.cards,
                        dueCards: masteryRes.dueCards,
                        topics: masteryRes.topics,
                        stats: masteryRes.stats,
                    });
                } else {
                    console.warn('Ünite haritası ustalık verisi uyarısı:', masteryRes.error);
                    setOverview(createEmptyMasteryOverview());
                }

                const classGroups = curriculumRes.classGroups || [];
                if (curriculumRes.error && classGroups.length === 0) {
                    setLoadError(curriculumRes.error);
                    setCourses([]);
                    return;
                }

                const grade = getStudentGrade(user.class);
                const myClassGroup =
                    classGroups.find((g) => String(g.name).trim() === grade) ||
                    classGroups.find((g) => String(g.name).trim().includes(grade)) ||
                    classGroups[0];

                setClassLabel(myClassGroup?.name || (grade ? `${grade}. Sınıf` : 'Dersler'));
                const prepared = prepareCourses(myClassGroup?.courses || []);
                setCourses(prepared);
                setSelectedCourseId((prev) =>
                    prev && prepared.some((course) => course.id === prev) ? prev : null
                );
            } catch (error) {
                console.error('Unit map load error:', error);
                setLoadError('Ünite haritası yüklenirken bir hata oluştu.');
                setCourses([]);
            } finally {
                if (showSpinner) setIsLoading(false);
            }
        },
        [user?.uid, user?.class]
    );

    useEffect(() => {
        if (loading) return;
        if (!user?.uid) {
            setIsLoading(false);
            return;
        }
        void loadMap(true);
    }, [loading, user?.uid, loadMap]);

    const topicProgressMap = useMemo(() => {
        const map = new Map<string, MasteryTopicProgress>();
        overview.topics.forEach((topic) => {
            if (topic.topicId) map.set(topic.topicId, topic);
        });
        return map;
    }, [overview.topics]);

    const dueCountByTopic = useMemo(() => {
        const map = new Map<string, number>();
        overview.dueCards.forEach((card) => {
            if (!card.topicId) return;
            map.set(card.topicId, (map.get(card.topicId) || 0) + 1);
        });
        return map;
    }, [overview.dueCards]);

    useEffect(() => {
        if (courses.length === 0) {
            setSelectedCourseId(null);
            return;
        }
        if (selectedCourseId && courses.some((course) => course.id === selectedCourseId)) {
            return;
        }
        const preferred =
            courses.find((course) =>
                (course.units || []).some((unit) =>
                    (unit.topics || []).some((topic) => topicProgressMap.has(topic.id))
                )
            ) || courses[0];
        setSelectedCourseId(preferred.id);
    }, [courses, selectedCourseId, topicProgressMap]);

    const overallStats = useMemo(() => {
        let units = 0;
        let topics = 0;
        let mastered = 0;
        let due = 0;

        courses.forEach((course) => {
            const stats = getMapStats(course.units, topicProgressMap, dueCountByTopic);
            units += stats.units;
            topics += stats.topics;
            mastered += stats.mastered;
            due += stats.due;
        });

        return { courses: courses.length, units, topics, mastered, due };
    }, [courses, topicProgressMap, dueCountByTopic]);

    const activeCourse = useMemo(
        () => courses.find((course) => course.id === selectedCourseId) || courses[0] || null,
        [courses, selectedCourseId]
    );

    const activeCourseStats = useMemo(
        () => getMapStats(activeCourse?.units, topicProgressMap, dueCountByTopic),
        [activeCourse, topicProgressMap, dueCountByTopic]
    );

    if (loading || (isLoading && courses.length === 0 && !loadError)) {
        return (
            <div className="relative flex min-h-[100dvh] w-full items-center justify-center overflow-hidden bg-[#f6f7fb]">
                <div className="pointer-events-none absolute inset-0">
                    <div className="absolute -top-32 left-1/2 h-[360px] w-[560px] -translate-x-1/2 rounded-full bg-sky-200/50 blur-[110px]" />
                    <div className="absolute bottom-0 right-0 h-[300px] w-[300px] rounded-full bg-violet-200/40 blur-[100px]" />
                </div>
                <div className="relative flex flex-col items-center gap-4">
                    <div className="flex h-16 w-16 items-center justify-center rounded-3xl bg-gradient-to-br from-sky-500 to-indigo-600 text-white shadow-lg shadow-sky-500/25">
                        <MapIcon className="h-8 w-8" />
                    </div>
                    <div className="space-y-1 text-center">
                        <p className="font-headline text-base font-black text-slate-900">
                            Ünite Haritası hazırlanıyor
                        </p>
                        <p className="text-xs font-bold text-slate-500">
                            Üniteler, konular ve ustalık seviyelerin yükleniyor...
                        </p>
                    </div>
                    <Loader2 className="h-5 w-5 animate-spin text-sky-500" />
                </div>
            </div>
        );
    }

    return (
        <div className="relative min-h-[100dvh] w-full overflow-x-hidden bg-[#f6f7fb] pb-28 font-sans text-slate-900 md:pb-12">
            <div className="pointer-events-none fixed inset-0 z-0 overflow-hidden">
                <div className="absolute -top-44 left-1/2 h-[420px] w-[680px] -translate-x-1/2 rounded-full bg-sky-200/40 blur-[120px]" />
                <div className="absolute right-[-10%] top-1/3 h-[380px] w-[380px] rounded-full bg-violet-200/35 blur-[110px]" />
                <div className="absolute bottom-[-10%] left-[-10%] h-[360px] w-[360px] rounded-full bg-emerald-200/30 blur-[110px]" />
                <div className="absolute inset-0 opacity-[0.3] [background-image:radial-gradient(circle_at_1px_1px,rgba(148,163,184,0.28)_1px,transparent_0)] [background-size:22px_22px]" />
            </div>

            <main className="relative z-10 mx-auto w-full max-w-5xl space-y-5 px-3.5 pt-4 sm:px-6 sm:pt-6">
                {/* Mobil Üst Başlık */}
                <div className="flex items-center gap-3 md:hidden">
                    <Link
                        href="/student"
                        aria-label="Öğrenci paneline dön"
                        className="flex h-10 w-10 shrink-0 items-center justify-center rounded-2xl border border-slate-200 bg-white text-slate-600 shadow-sm transition-colors hover:bg-slate-50"
                    >
                        <ArrowLeft className="h-5 w-5" />
                    </Link>
                    <div className="min-w-0 flex-1">
                        <p className="text-[10px] font-black uppercase tracking-[0.16em] text-sky-600">
                            Görsel Öğrenme Haritası
                        </p>
                        <h1 className="truncate font-headline text-lg font-black text-slate-900">
                            Ünite Haritası
                        </h1>
                    </div>
                </div>

                {/* HERO */}
                <section className="relative overflow-hidden rounded-[30px] bg-gradient-to-br from-[#0b2447] via-[#123a6b] to-[#24114f] p-4 text-white shadow-[0_26px_60px_-34px_rgba(29,78,216,0.8)] ring-1 ring-white/10 sm:p-6">
                    <div className="pointer-events-none absolute inset-0 overflow-hidden">
                        <div className="absolute -right-16 -top-24 h-64 w-64 rounded-full bg-sky-400/25 blur-3xl" />
                        <div className="absolute -bottom-24 -left-16 h-56 w-56 rounded-full bg-fuchsia-500/20 blur-3xl" />
                        <div className="absolute inset-x-0 top-0 h-px bg-gradient-to-r from-transparent via-white/50 to-transparent" />
                    </div>

                    <div className="relative">
                        <div className="flex items-start gap-3.5 sm:gap-4">
                            <div className="flex h-12 w-12 shrink-0 items-center justify-center rounded-2xl border border-white/20 bg-white/10 text-white shadow-inner backdrop-blur sm:h-14 sm:w-14">
                                <MapIcon className="h-6 w-6 sm:h-7 sm:w-7" />
                            </div>
                            <div className="min-w-0">
                                <p className="flex items-center gap-1.5 text-[10px] font-bold uppercase tracking-[0.2em] text-sky-200/80">
                                    <Sparkles className="h-3.5 w-3.5 text-amber-300" />
                                    {classLabel || 'Dersler ve Üniteler'}
                                </p>
                                <h2 className="mt-1 font-headline text-xl font-black leading-tight sm:text-2xl">
                                    Ünite Haritası
                                </h2>
                                <p className="mt-1 max-w-2xl text-[11px] font-medium text-sky-100/75 sm:text-sm">
                                    Derslerindeki üniteleri ve konuları tek bir haritada gör. Her konu, ustalık
                                    seviyene göre renklenir; tıklayarak derse başlayabilirsin.
                                </p>
                            </div>
                        </div>

                        <div className="mt-4 grid grid-cols-2 gap-2.5 sm:grid-cols-4 sm:gap-3">
                            <div className="rounded-2xl border border-white/10 bg-white/[0.07] px-3 py-2.5 backdrop-blur-md">
                                <div className="flex items-center gap-1.5 text-[10px] font-bold uppercase tracking-wider text-sky-100/60">
                                    <BookOpen className="h-3.5 w-3.5 text-sky-300" />
                                    Ders
                                </div>
                                <p className="mt-1 text-xl font-black tabular-nums leading-none text-white">
                                    {overallStats.courses}
                                </p>
                            </div>
                            <div className="rounded-2xl border border-white/10 bg-white/[0.07] px-3 py-2.5 backdrop-blur-md">
                                <div className="flex items-center gap-1.5 text-[10px] font-bold uppercase tracking-wider text-sky-100/60">
                                    <Layers className="h-3.5 w-3.5 text-violet-300" />
                                    Ünite
                                </div>
                                <p className="mt-1 text-xl font-black tabular-nums leading-none text-white">
                                    {overallStats.units}
                                </p>
                            </div>
                            <div className="rounded-2xl border border-white/10 bg-white/[0.07] px-3 py-2.5 backdrop-blur-md">
                                <div className="flex items-center gap-1.5 text-[10px] font-bold uppercase tracking-wider text-sky-100/60">
                                    <MapPin className="h-3.5 w-3.5 text-cyan-300" />
                                    Konu
                                </div>
                                <p className="mt-1 text-xl font-black tabular-nums leading-none text-white">
                                    {overallStats.topics}
                                </p>
                            </div>
                            <div className="rounded-2xl border border-white/10 bg-white/[0.07] px-3 py-2.5 backdrop-blur-md">
                                <div className="flex items-center gap-1.5 text-[10px] font-bold uppercase tracking-wider text-sky-100/60">
                                    <Trophy className="h-3.5 w-3.5 text-emerald-300" />
                                    Ustalaşan
                                </div>
                                <p className="mt-1 text-xl font-black tabular-nums leading-none text-emerald-300">
                                    {overallStats.mastered}
                                    <span className="ml-1 text-[11px] font-bold text-sky-100/60">konu</span>
                                </p>
                            </div>
                        </div>

                        <div className="mt-4 flex flex-wrap items-center gap-2">
                            <Link
                                href="/student/ustalik"
                                className="inline-flex h-10 items-center gap-1.5 rounded-2xl bg-white px-4 text-xs font-black text-sky-900 shadow-sm transition-all hover:bg-sky-50"
                            >
                                <Layers className="h-4 w-4" />
                                Ustalık Merdiveni
                            </Link>
                            {overview.stats.dueCount > 0 ? (
                                <Link
                                    href="/student/ustalik"
                                    className="inline-flex h-10 items-center gap-1.5 rounded-2xl border border-amber-300/40 bg-amber-400/15 px-4 text-xs font-extrabold text-amber-100 backdrop-blur transition-colors hover:bg-amber-400/25"
                                >
                                    <Clock className="h-4 w-4" />
                                    {overview.stats.dueCount} kavram tekrar bekliyor
                                </Link>
                            ) : null}
                        </div>
                    </div>
                </section>

                {/* KULLANIM REHBERİ */}
                <section
                    id="nasil-kullanilir"
                    className="relative overflow-hidden rounded-[26px] border-2 border-sky-200/80 bg-gradient-to-br from-sky-50/90 via-white to-violet-50/70 p-4 shadow-[0_18px_40px_-32px_rgba(14,165,233,0.55)] sm:p-5"
                >
                    <div className="pointer-events-none absolute -right-12 -top-14 h-40 w-40 rounded-full bg-sky-200/50 blur-2xl" />
                    <button
                        type="button"
                        onClick={() => setIsGuideOpen((prev) => !prev)}
                        aria-expanded={isGuideOpen}
                        aria-controls="unite-haritasi-rehberi"
                        className="relative flex w-full cursor-pointer items-center justify-between gap-3 rounded-2xl text-left transition-all active:scale-[0.99]"
                    >
                        <div className="flex min-w-0 items-start gap-3">
                            <span className="flex h-11 w-11 shrink-0 items-center justify-center rounded-2xl bg-gradient-to-br from-sky-500 to-indigo-600 text-white shadow-md shadow-sky-500/25">
                                <HelpCircle className="h-5 w-5" />
                            </span>
                            <div className="min-w-0">
                                <p className="text-[10px] font-black uppercase tracking-[0.16em] text-sky-600">
                                    Kullanım Rehberi
                                </p>
                                <h2 className="mt-0.5 font-headline text-base font-black leading-tight text-slate-900 sm:text-lg">
                                    Bu harita ne işe yarar, nasıl kullanılır?
                                </h2>
                                <p className="mt-1 text-[11px] font-semibold leading-snug text-slate-500">
                                    {isGuideOpen
                                        ? 'Rehberi kapatmak için dokun.'
                                        : '4 adımlık kullanım rehberini görmek için dokun.'}
                                </p>
                            </div>
                        </div>
                        <span
                            className={cn(
                                'flex h-9 w-9 shrink-0 items-center justify-center rounded-xl border border-sky-200 bg-white text-sky-600 shadow-sm transition-transform',
                                isGuideOpen && 'rotate-180'
                            )}
                        >
                            <ChevronDown className="h-4 w-4" />
                        </span>
                    </button>

                    {isGuideOpen && (
                        <div id="unite-haritasi-rehberi" className="relative">
                            <p className="mt-3 text-[11px] font-semibold leading-relaxed text-slate-600 sm:text-xs">
                                Ünite Haritası; derslerindeki tüm üniteleri ve konuları tek bakışta gösteren
                                görsel bir ilerleme haritasıdır. Hangi konuda hangi ustalık basamağında
                                olduğunu, hangi konularda tekrar bekleyen kavram bulunduğunu ve nereye
                                çalışacağını gösterir. Ders anlatmaz; seni doğru konuya yönlendirir.
                            </p>

                            <div className="mt-4 grid gap-2.5 sm:grid-cols-2">
                        <div className="rounded-2xl border border-slate-200/80 bg-white/90 p-3 shadow-sm">
                            <div className="flex items-center gap-2">
                                <span className="flex h-6 w-6 shrink-0 items-center justify-center rounded-lg bg-sky-500 text-[11px] font-black text-white">
                                    1
                                </span>
                                <h3 className="text-xs font-black text-slate-900 sm:text-[13px]">
                                    Dersini seç
                                </h3>
                            </div>
                            <p className="mt-1.5 text-[11px] font-semibold leading-relaxed text-slate-500">
                                Üstteki ders sekmelerinden çalışmak istediğin dersi seç. Sekmenin yanındaki
                                sayı (ör. 2/5), o derste ustalaştığın konu sayısını gösterir.
                            </p>
                        </div>

                        <div className="rounded-2xl border border-slate-200/80 bg-white/90 p-3 shadow-sm">
                            <div className="flex items-center gap-2">
                                <span className="flex h-6 w-6 shrink-0 items-center justify-center rounded-lg bg-indigo-500 text-[11px] font-black text-white">
                                    2
                                </span>
                                <h3 className="text-xs font-black text-slate-900 sm:text-[13px]">
                                    Renkleri oku
                                </h3>
                            </div>
                            <p className="mt-1.5 text-[11px] font-semibold leading-relaxed text-slate-500">
                                Konu düğümünün rengi ve üzerindeki simge, o konudaki ustalık basamağını
                                gösterir: Başlanmadı, Tanıma, Anlama, Uygulama ve Ustalık. Ders kartındaki
                                yüzde, dersin genel ustalık oranıdır.
                            </p>
                        </div>

                        <div className="rounded-2xl border border-slate-200/80 bg-white/90 p-3 shadow-sm">
                            <div className="flex items-center gap-2">
                                <span className="flex h-6 w-6 shrink-0 items-center justify-center rounded-lg bg-emerald-500 text-[11px] font-black text-white">
                                    3
                                </span>
                                <h3 className="text-xs font-black text-slate-900 sm:text-[13px]">
                                    Konuya dokun
                                </h3>
                            </div>
                            <p className="mt-1.5 text-[11px] font-semibold leading-relaxed text-slate-500">
                                Bir konuya tıkladığında doğrudan o konunun ders sayfası açılır; öğren,
                                oyun oyna ve pratik yap. Konu altındaki doğruluk yüzdesi ve oyun sayısı,
                                o konudaki performansını özetler.
                            </p>
                        </div>

                        <div className="rounded-2xl border border-slate-200/80 bg-white/90 p-3 shadow-sm">
                            <div className="flex items-center gap-2">
                                <span className="flex h-6 w-6 shrink-0 items-center justify-center rounded-lg bg-amber-500 text-[11px] font-black text-white">
                                    4
                                </span>
                                <h3 className="text-xs font-black text-slate-900 sm:text-[13px]">
                                    Tekrarları takip et
                                </h3>
                            </div>
                            <p className="mt-1.5 text-[11px] font-semibold leading-relaxed text-slate-500">
                                Turuncu saat simgesi, o konuda tekrar bekleyen kavram olduğunu gösterir.
                                Tekrar kartına veya Ustalık Merdiveni&apos;ne giderek tekrar yap;
                                &quot;Yenile&quot; ile haritayı güncelle.
                            </p>
                        </div>
                    </div>

                            <div className="mt-3 rounded-2xl border border-amber-200/80 bg-amber-50/70 px-3 py-2.5">
                                <p className="text-[11px] font-semibold leading-relaxed text-amber-900">
                                    <span className="font-black">İpucu:</span> Ustalık basamağı oyunlarda doğru
                                    cevap verdikçe yükselir (Tanıma → Anlama → Uygulama → Ustalık). Zamanla tekrar
                                    etmen gereken kavramlar turuncu saatle işaretlenir; onları ihmal etme.
                                </p>
                            </div>
                        </div>
                    )}
                </section>

                {/* LEJANT */}
                <section className="rounded-[24px] border border-slate-200/80 bg-white/85 p-3 shadow-[0_16px_36px_-32px_rgba(15,23,42,0.45)] backdrop-blur-sm sm:p-4">
                    <div className="flex items-center justify-between gap-2">
                        <div className="min-w-0">
                            <p className="text-[10px] font-black uppercase tracking-[0.16em] text-slate-400">
                                Harita Lejantı
                            </p>
                            <h2 className="mt-0.5 font-headline text-sm font-black leading-tight text-slate-900 sm:text-base">
                                Renkler ve işaretler ne demek?
                            </h2>
                        </div>
                        <button
                            type="button"
                            onClick={() => void loadMap(false)}
                            className="flex h-10 shrink-0 touch-manipulation items-center gap-1.5 rounded-xl border border-slate-200 bg-white px-3.5 text-[11px] font-extrabold text-slate-600 shadow-sm transition-colors hover:bg-slate-50 active:scale-95"
                        >
                            <RefreshCw className="h-3.5 w-3.5" />
                            Yenile
                        </button>
                    </div>

                    <div className="mt-3 grid grid-cols-2 gap-2 sm:grid-cols-3">
                        {LEVEL_ORDER.map((level) => {
                            const style = MAP_LEVEL_STYLES[level];
                            const Icon = style.icon;
                            return (
                                <div
                                    key={level}
                                    className={cn(
                                        'flex min-h-[48px] min-w-0 items-center gap-2 rounded-2xl border px-2.5 py-2',
                                        style.badge
                                    )}
                                >
                                    <span
                                        className={cn(
                                            'flex h-8 w-8 shrink-0 items-center justify-center rounded-xl border shadow-sm',
                                            style.node
                                        )}
                                    >
                                        <Icon className="h-4 w-4" />
                                    </span>
                                    <span className="min-w-0">
                                        <span className="block truncate text-[11px] font-black leading-tight sm:text-xs">
                                            {style.label}
                                        </span>
                                        <span className="mt-0.5 block text-[9px] font-bold leading-tight opacity-70 sm:text-[10px]">
                                            {LEVEL_SHORT_DESCRIPTIONS[level]}
                                        </span>
                                    </span>
                                </div>
                            );
                        })}

                        <div className="col-span-2 flex min-h-[48px] min-w-0 items-center gap-2 rounded-2xl border border-amber-200 bg-amber-50 px-2.5 py-2 text-amber-800 sm:col-span-1">
                            <span className="flex h-8 w-8 shrink-0 items-center justify-center rounded-xl border border-amber-200 bg-amber-400 text-white shadow-sm">
                                <Clock className="h-4 w-4" />
                            </span>
                            <span className="min-w-0">
                                <span className="block truncate text-[11px] font-black leading-tight sm:text-xs">
                                    Tekrar Bekliyor
                                </span>
                                <span className="mt-0.5 block text-[9px] font-bold leading-tight opacity-80 sm:text-[10px]">
                                    Turuncu saat: tekrar zamanı
                                </span>
                            </span>
                        </div>
                    </div>

                    <p className="mt-3 rounded-xl bg-slate-50 px-3 py-2 text-[11px] font-semibold leading-relaxed text-slate-500">
                        Renkler konunun ustalık basamağını gösterir. Turuncu saat simgesi, o konuda tekrar
                        bekleyen kavram olduğunu belirtir. Konuya tıklayarak doğrudan derse gidebilirsin.
                    </p>
                </section>

                {loadError && courses.length === 0 ? (
                    <section className="rounded-[26px] border border-rose-200/80 bg-white/90 px-4 py-10 text-center shadow-[0_16px_36px_-32px_rgba(15,23,42,0.45)]">
                        <div className="mx-auto mb-3 flex h-14 w-14 items-center justify-center rounded-2xl border border-rose-100 bg-rose-50 text-rose-500">
                            <MapIcon className="h-6 w-6" />
                        </div>
                        <p className="font-headline text-sm font-black text-slate-900 sm:text-base">
                            Harita yüklenemedi
                        </p>
                        <p className="mx-auto mt-1 max-w-md text-xs font-semibold leading-relaxed text-slate-500">
                            {loadError}
                        </p>
                        <button
                            type="button"
                            onClick={() => void loadMap(true)}
                            className="mt-4 inline-flex h-10 items-center gap-1.5 rounded-2xl bg-slate-900 px-4 text-xs font-extrabold text-white shadow-sm transition-colors hover:bg-slate-800"
                        >
                            <RefreshCw className="h-3.5 w-3.5" />
                            Tekrar Dene
                        </button>
                    </section>
                ) : courses.length === 0 ? (
                    <section className="rounded-[26px] border border-dashed border-slate-300 bg-white/80 px-4 py-10 text-center">
                        <div className="mx-auto mb-3 flex h-14 w-14 items-center justify-center rounded-2xl border border-sky-100 bg-sky-50 text-sky-500">
                            <MapIcon className="h-6 w-6" />
                        </div>
                        <p className="font-headline text-sm font-black text-slate-900 sm:text-base">
                            Bu sınıf için ünite bulunamadı
                        </p>
                        <p className="mx-auto mt-1 max-w-md text-xs font-semibold leading-relaxed text-slate-500">
                            Ders notları sayfasından derslerini inceleyebilir, oyunlarla pratik yaparak
                            ustalık haritanı oluşturabilirsin.
                        </p>
                        <div className="mt-4 flex flex-wrap items-center justify-center gap-2">
                            <Link
                                href="/student/ders-notlari"
                                className="inline-flex h-10 items-center gap-1.5 rounded-2xl bg-gradient-to-r from-sky-500 to-indigo-600 px-4 text-xs font-extrabold text-white shadow-sm transition-all hover:brightness-105"
                            >
                                <BookOpen className="h-4 w-4" />
                                Ders Notları
                            </Link>
                            <Link
                                href="/student/ustalik"
                                className="inline-flex h-10 items-center gap-1.5 rounded-2xl border border-slate-200 bg-white px-4 text-xs font-extrabold text-slate-600 shadow-sm transition-colors hover:bg-slate-50"
                            >
                                <Layers className="h-4 w-4 text-violet-500" />
                                Ustalık Merdiveni
                            </Link>
                        </div>
                    </section>
                ) : (
                    <>
                        {/* DERS SEKMELERİ */}
                        <section className="space-y-3">
                            <div className="flex items-end justify-between gap-3 px-1">
                                <div>
                                    <p className="text-[10px] font-black uppercase tracking-[0.16em] text-sky-600">
                                        Ders Seç
                                    </p>
                                    <h2 className="font-headline text-lg font-black leading-tight text-slate-900 sm:text-xl">
                                        Hangi dersin haritası?
                                    </h2>
                                </div>
                            </div>
                            <div className="flex items-center gap-1.5 overflow-x-auto pb-1 [scrollbar-width:none] [&::-webkit-scrollbar]:hidden">
                                {courses.map((course) => {
                                    const isActive = activeCourse?.id === course.id;
                                    const stats = getMapStats(
                                        course.units,
                                        topicProgressMap,
                                        dueCountByTopic
                                    );
                                    return (
                                        <button
                                            key={course.id}
                                            type="button"
                                            onClick={() => setSelectedCourseId(course.id)}
                                            className={cn(
                                                'flex h-10 shrink-0 items-center gap-2 rounded-2xl border px-3.5 text-[11px] font-extrabold transition-colors',
                                                isActive
                                                    ? 'border-slate-900 bg-slate-900 text-white shadow-sm'
                                                    : 'border-slate-200 bg-white text-slate-600 hover:bg-slate-50'
                                            )}
                                        >
                                            <BookOpen
                                                className={cn(
                                                    'h-3.5 w-3.5',
                                                    isActive ? 'text-sky-300' : 'text-slate-400'
                                                )}
                                            />
                                            <span className="max-w-[190px] truncate">{course.title}</span>
                                            <span
                                                className={cn(
                                                    'rounded-full px-1.5 py-0.5 text-[9px] font-black tabular-nums',
                                                    isActive
                                                        ? 'bg-white/15 text-sky-100'
                                                        : 'bg-slate-100 text-slate-500'
                                                )}
                                            >
                                                {stats.mastered}/{stats.topics}
                                            </span>
                                        </button>
                                    );
                                })}
                            </div>
                        </section>

                        {activeCourse ? (
                            <section className="space-y-3">
                                {/* DERS ÖZETİ */}
                                <div className="relative overflow-hidden rounded-[26px] border border-slate-200/80 bg-white p-4 shadow-[0_16px_36px_-30px_rgba(15,23,42,0.55)] sm:p-5">
                                    <div className="pointer-events-none absolute -right-10 -top-12 h-36 w-36 rounded-full bg-sky-100/70 blur-2xl" />
                                    <div className="relative flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
                                        <div className="flex min-w-0 items-center gap-3">
                                            <span className="flex h-11 w-11 shrink-0 items-center justify-center rounded-2xl bg-gradient-to-br from-sky-500 to-indigo-600 text-white shadow-md shadow-sky-500/20">
                                                <BookOpen className="h-5 w-5" />
                                            </span>
                                            <div className="min-w-0">
                                                <p className="text-[10px] font-black uppercase tracking-[0.16em] text-sky-600">
                                                    Ders Haritası
                                                </p>
                                                <h2 className="mt-0.5 break-words font-headline text-base font-black leading-tight text-slate-900 sm:text-lg">
                                                    {activeCourse.title}
                                                </h2>
                                                <p className="mt-0.5 text-[11px] font-semibold text-slate-400">
                                                    {activeCourseStats.units} ünite •{' '}
                                                    {activeCourseStats.topics} konu
                                                </p>
                                            </div>
                                        </div>
                                        <div className="flex shrink-0 items-center gap-2">
                                            <div className="rounded-2xl border border-slate-200 bg-slate-50 px-3 py-2 text-center">
                                                <p className="text-[9px] font-black uppercase tracking-wider text-slate-400">
                                                    Ustalık
                                                </p>
                                                <p className="text-sm font-black tabular-nums leading-none text-slate-900">
                                                    %{activeCourseStats.percent}
                                                </p>
                                            </div>
                                            <div className="rounded-2xl border border-emerald-200 bg-emerald-50 px-3 py-2 text-center">
                                                <p className="text-[9px] font-black uppercase tracking-wider text-emerald-600">
                                                    Ustalaşan
                                                </p>
                                                <p className="text-sm font-black tabular-nums leading-none text-emerald-700">
                                                    {activeCourseStats.mastered}
                                                    <span className="text-[10px] font-bold text-emerald-600/70">
                                                        /{activeCourseStats.topics}
                                                    </span>
                                                </p>
                                            </div>
                                            {activeCourseStats.due > 0 ? (
                                                <Link
                                                    href="/student/ustalik"
                                                    className="rounded-2xl border border-amber-200 bg-amber-50 px-3 py-2 text-center transition-colors hover:bg-amber-100"
                                                >
                                                    <p className="text-[9px] font-black uppercase tracking-wider text-amber-600">
                                                        Tekrar
                                                    </p>
                                                    <p className="text-sm font-black tabular-nums leading-none text-amber-700">
                                                        {activeCourseStats.due}
                                                    </p>
                                                </Link>
                                            ) : null}
                                        </div>
                                    </div>
                                    <div className="relative mt-3.5">
                                        <div className="h-2 w-full overflow-hidden rounded-full bg-slate-100">
                                            <div
                                                className="h-full rounded-full bg-gradient-to-r from-sky-400 via-indigo-500 to-violet-500 transition-all duration-500"
                                                style={{
                                                    width: `${Math.max(2, activeCourseStats.percent)}%`,
                                                }}
                                            />
                                        </div>
                                    </div>
                                </div>

                                {/* ÜNİTELER */}
                                {activeCourse.units.length === 0 ? (
                                    <div className="rounded-[26px] border border-dashed border-slate-300 bg-white/80 px-4 py-10 text-center">
                                        <p className="font-headline text-sm font-black text-slate-900">
                                            Bu derste henüz ünite yok
                                        </p>
                                        <p className="mt-1 text-xs font-semibold text-slate-500">
                                            Üniteler eklendiğinde haritada otomatik olarak görünecek.
                                        </p>
                                    </div>
                                ) : (
                                    <div className="grid gap-3 lg:grid-cols-2 lg:items-start">
                                        {activeCourse.units.map((unit, unitIndex) => {
                                            const unitStats = getMapStats(
                                                [unit],
                                                topicProgressMap,
                                                dueCountByTopic
                                            );
                                            return (
                                                <div
                                                    key={unit.id}
                                                    className="overflow-hidden rounded-[26px] border border-slate-200/80 bg-white shadow-[0_16px_36px_-30px_rgba(15,23,42,0.55)]"
                                                >
                                                    <div className="border-b border-slate-100 bg-gradient-to-r from-sky-50/70 via-white to-violet-50/50 p-4">
                                                        <div className="flex items-start justify-between gap-3">
                                                            <div className="flex min-w-0 items-start gap-3">
                                                                <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-2xl bg-gradient-to-br from-sky-500 to-indigo-600 text-sm font-black tabular-nums text-white shadow-sm">
                                                                    {unitIndex + 1}
                                                                </span>
                                                                <div className="min-w-0">
                                                                    <p className="text-[10px] font-black uppercase tracking-[0.14em] text-sky-600">
                                                                        Ünite {unitIndex + 1}
                                                                    </p>
                                                                    <h3 className="mt-0.5 break-words font-headline text-sm font-black leading-tight text-slate-900 sm:text-base">
                                                                        {unit.title}
                                                                    </h3>
                                                                </div>
                                                            </div>
                                                            {unitStats.due > 0 ? (
                                                                <span className="inline-flex shrink-0 items-center gap-1 rounded-full border border-amber-200 bg-amber-50 px-2 py-1 text-[10px] font-black text-amber-700">
                                                                    <Clock className="h-3 w-3" />
                                                                    {unitStats.due} tekrar
                                                                </span>
                                                            ) : null}
                                                        </div>

                                                        <div className="mt-3 flex items-center gap-2.5">
                                                            <div className="h-1.5 flex-1 overflow-hidden rounded-full bg-slate-100">
                                                                <div
                                                                    className="h-full rounded-full bg-gradient-to-r from-sky-400 to-indigo-500 transition-all duration-500"
                                                                    style={{
                                                                        width: `${Math.max(2, unitStats.percent)}%`,
                                                                    }}
                                                                />
                                                            </div>
                                                            <span className="shrink-0 text-[10px] font-black tabular-nums text-slate-500">
                                                                %{unitStats.percent} ustalık
                                                            </span>
                                                        </div>
                                                    </div>

                                                    <div className="p-2.5 sm:p-3">
                                                        {unit.topics.length === 0 ? (
                                                            <p className="px-2 py-4 text-center text-xs font-semibold text-slate-400">
                                                                Bu ünitede henüz konu yok.
                                                            </p>
                                                        ) : (
                                                            <div className="space-y-0.5">
                                                                {unit.topics.map((topic, topicIndex) => {
                                                                    const progress = topicProgressMap.get(
                                                                        topic.id
                                                                    );
                                                                    const level: MapLevel = progress
                                                                        ? progress.level
                                                                        : 0;
                                                                    const style = MAP_LEVEL_STYLES[level];
                                                                    const Icon = style.icon;
                                                                    const due =
                                                                        dueCountByTopic.get(topic.id) ||
                                                                        0;
                                                                    const isLast =
                                                                        topicIndex ===
                                                                        unit.topics.length - 1;
                                                                    const stepInfo =
                                                                        level >= 1
                                                                            ? getMasteryStepInfo(level)
                                                                            : null;
                                                                    const href = `/student/ders/${encodeURIComponent(
                                                                        activeCourse.id
                                                                    )}/${encodeURIComponent(
                                                                        unit.id
                                                                    )}?topicId=${encodeURIComponent(
                                                                        topic.id
                                                                    )}`;

                                                                    return (
                                                                        <Link
                                                                            key={topic.id}
                                                                            href={href}
                                                                            className="group relative flex items-stretch gap-3 rounded-2xl px-1.5 py-2 transition-colors hover:bg-slate-50"
                                                                        >
                                                                            <span className="relative flex w-9 shrink-0 justify-center">
                                                                                {!isLast && (
                                                                                    <span className="absolute bottom-[-18px] left-1/2 top-9 w-0.5 -translate-x-1/2 rounded-full bg-slate-200/90" />
                                                                                )}
                                                                                <span
                                                                                    className={cn(
                                                                                        'relative z-10 flex h-9 w-9 items-center justify-center rounded-2xl border shadow-sm transition-transform group-hover:scale-105',
                                                                                        style.node
                                                                                    )}
                                                                                >
                                                                                    <Icon className="h-4 w-4" />
                                                                                </span>
                                                                            </span>

                                                                            <span className="min-w-0 flex-1 self-center">
                                                                                <span className="block break-words text-[13px] font-extrabold leading-snug text-slate-800 group-hover:text-slate-950">
                                                                                    {topic.title}
                                                                                </span>
                                                                                <span className="mt-0.5 flex flex-wrap items-center gap-x-2 gap-y-0.5 text-[10px] font-semibold text-slate-400">
                                                                                    <span
                                                                                        className={cn(
                                                                                            'font-extrabold',
                                                                                            style.text
                                                                                        )}
                                                                                    >
                                                                                        {stepInfo
                                                                                            ? `${level}. ${stepInfo.title}`
                                                                                            : style.label}
                                                                                    </span>
                                                                                    {progress ? (
                                                                                        <>
                                                                                            <span className="text-slate-300">
                                                                                                •
                                                                                            </span>
                                                                                            <span>
                                                                                                %
                                                                                                {
                                                                                                    progress.accuracyPct
                                                                                                }{' '}
                                                                                                doğruluk
                                                                                            </span>
                                                                                            <span className="text-slate-300">
                                                                                                •
                                                                                            </span>
                                                                                            <span>
                                                                                                {
                                                                                                    progress.sessions
                                                                                                }{' '}
                                                                                                oyun
                                                                                            </span>
                                                                                        </>
                                                                                    ) : (
                                                                                        <>
                                                                                            <span className="text-slate-300">
                                                                                                •
                                                                                            </span>
                                                                                            <span>
                                                                                                Henüz
                                                                                                oynanmadı
                                                                                            </span>
                                                                                        </>
                                                                                    )}
                                                                                </span>
                                                                            </span>

                                                                            <span className="flex shrink-0 items-center gap-1.5 self-center">
                                                                                {due > 0 ? (
                                                                                    <span className="inline-flex items-center gap-1 rounded-lg border border-amber-200 bg-amber-50 px-1.5 py-1 text-[9px] font-black text-amber-700">
                                                                                        <Clock className="h-2.5 w-2.5" />
                                                                                        {due}
                                                                                    </span>
                                                                                ) : null}
                                                                                <ChevronRight className="h-4 w-4 text-slate-300 transition-transform group-hover:translate-x-0.5 group-hover:text-slate-500" />
                                                                            </span>
                                                                        </Link>
                                                                    );
                                                                })}
                                                            </div>
                                                        )}
                                                    </div>
                                                </div>
                                            );
                                        })}
                                    </div>
                                )}
                            </section>
                        ) : null}
                    </>
                )}
            </main>
        </div>
    );
}
