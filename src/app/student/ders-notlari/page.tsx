'use client';

import React, { useState, useEffect, useMemo, useCallback, useRef, Suspense } from 'react';
import {
    Loader2,
    ArrowRight,
    ArrowLeft,
    BookOpen,
    Layers,
    FileText,
    Search,
    X,
    ChevronDown,
    Sparkles,
    History,
    LayoutTemplate,
    StickyNote,
    Star,
    CheckCircle2,
    Circle,
    Clock,
    PlayCircle,
    RotateCcw,
    Filter,
    TriangleAlert,
} from 'lucide-react';
import Link from 'next/link';
import { useRouter, useSearchParams } from 'next/navigation';
import { cn } from '@/lib/utils';
import { useAuth } from '@/context/auth-context';
import { getCurriculumForSelection, EnrichedCourse } from '@/components/actions/get-curriculum-for-selection';
import { getCourseDisplayInfo, sortCoursesByPriority } from '@/lib/course-order';
import {
    readTopicStudyState,
    pullTopicStudyState,
    subscribeTopicStudyState,
    toggleTopicRead,
    toggleTopicFavorite,
    recordLastOpenedTopic,
    createEmptyTopicStudyState,
    type TopicStudyState,
} from '@/lib/topic-study-progress';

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

type UnitTheme = (typeof UNIT_THEMES)[number];
type EnrichedUnit = EnrichedCourse['units'][number];
type EnrichedTopic = EnrichedUnit['topics'][number];
type StatusFilter = 'all' | 'unread' | 'read' | 'favorite';
type SearchScope = 'all' | 'course';

type DisplayUnit = {
    unit: EnrichedUnit;
    topics: EnrichedTopic[];
    originalIndex: number;
};

type DisplaySection = {
    course: EnrichedCourse;
    units: DisplayUnit[];
};

const getUnitTheme = (index: number): UnitTheme => UNIT_THEMES[index % UNIT_THEMES.length];

const TURKISH_CHAR_MAP: Record<string, string> = {
    ç: 'c',
    ğ: 'g',
    ı: 'i',
    ö: 'o',
    ş: 's',
    ü: 'u',
    â: 'a',
    î: 'i',
    û: 'u',
    ô: 'o',
};

/** Türkçe karakter ve kesme işareti farklarını yok sayarak arama yapmayı sağlar. */
function normalizeSearchText(value: string): string {
    return (value || '')
        .toLocaleLowerCase('tr')
        .replace(/['’`´]/g, '')
        .replace(/[çğıöşüâîûô]/g, (ch) => TURKISH_CHAR_MAP[ch] || ch)
        .normalize('NFD')
        .replace(/[\u0300-\u036f]/g, '')
        .replace(/[^a-z0-9]+/g, ' ')
        .trim();
}

function hasTopicContent(topic: EnrichedTopic): boolean {
    return Boolean(topic.hasOzetContent || topic.hasYazilacaklarContent || topic.hasFlowContent);
}

function prepareCourses(rawCourses: EnrichedCourse[]): EnrichedCourse[] {
    return sortCoursesByPriority(rawCourses || [])
        .filter((course) => course.isPublished !== false)
        .map((course) => ({
            ...course,
            units: [...(course.units || [])]
                .filter((unit) => unit.isPublished !== false)
                .map((unit) => ({
                    ...unit,
                    topics: [...(unit.topics || [])]
                        .filter((topic) => topic.isPublished !== false)
                        .sort((a, b) => (a.title || '').localeCompare(b.title || '', 'tr', { numeric: true })),
                }))
                .sort((a, b) => (a.title || '').localeCompare(b.title || '', 'tr', { numeric: true })),
        }));
}

type CourseStats = {
    totalUnits: number;
    totalTopics: number;
    readyTopics: number;
    readReady: number;
    favoriteCount: number;
    progressPct: number;
};

function getCourseStats(
    course: EnrichedCourse | null | undefined,
    readSet: Set<string>,
    favoriteSet: Set<string>
): CourseStats {
    let totalTopics = 0;
    let readyTopics = 0;
    let readReady = 0;
    let favoriteCount = 0;
    const units = course?.units || [];

    for (const unit of units) {
        for (const topic of unit.topics || []) {
            totalTopics++;
            if (hasTopicContent(topic)) {
                readyTopics++;
                if (readSet.has(topic.id)) readReady++;
                if (favoriteSet.has(topic.id)) favoriteCount++;
            }
        }
    }

    return {
        totalUnits: units.length,
        totalTopics,
        readyTopics,
        readReady,
        favoriteCount,
        progressPct: readyTopics > 0 ? Math.round((readReady / readyTopics) * 100) : 0,
    };
}

function buildTopicHref(courseId: string, unitId: string, topicId: string): string {
    return `/student/ders-notlari/${courseId}/${unitId}/${topicId}`;
}

function buildUnitSummaryHref(courseId: string, unitId: string): string {
    return `/student/ders-notlari/${courseId}/${unitId}/unit-summary`;
}

/* ───────────────────────── KONU SATIRI ───────────────────────── */

function TopicRow({
    topic,
    href,
    theme,
    isRead,
    isFavorite,
    onOpen,
    onToggleRead,
    onToggleFavorite,
}: {
    topic: EnrichedTopic;
    href: string;
    theme: UnitTheme;
    isRead: boolean;
    isFavorite: boolean;
    onOpen: () => void;
    onToggleRead: () => void;
    onToggleFavorite: () => void;
}) {
    const hasOzet = Boolean(topic.hasOzetContent);
    const hasYazilacaklar = Boolean(topic.hasYazilacaklarContent);
    const hasFlow = Boolean(topic.hasFlowContent);
    const isReady = hasOzet || hasYazilacaklar || hasFlow;

    if (!isReady) {
        return (
            <div
                aria-disabled="true"
                className="flex items-center justify-between gap-2 p-3 rounded-2xl bg-slate-50/80 border-2 border-dashed border-slate-200 min-h-[54px]"
            >
                <div className="flex items-center gap-2.5 min-w-0">
                    <div className="w-9 h-9 rounded-xl bg-slate-100 border border-slate-200 flex items-center justify-center shrink-0 text-slate-400">
                        <Clock className="w-4 h-4" />
                    </div>
                    <div className="min-w-0">
                        <h4 className="text-xs sm:text-sm font-bold leading-snug text-slate-500 break-words">
                            {topic.title}
                        </h4>
                        <span className="text-[10px] font-bold text-slate-400">İçerik hazırlanıyor</span>
                    </div>
                </div>
            </div>
        );
    }

    return (
        <div
            className={cn(
                'group/card flex items-stretch rounded-2xl border-2 border-b-[3px] transition-all duration-150 min-h-[54px]',
                isRead
                    ? 'bg-emerald-50/45 border-emerald-200/90 border-b-emerald-300/80 hover:bg-emerald-50/80'
                    : 'bg-white border-slate-200/80 border-b-slate-300/70',
                !isRead && theme.topicHover
            )}
        >
            <Link
                href={href}
                onClick={onOpen}
                className="flex-1 min-w-0 flex items-center gap-2.5 p-3 pr-1.5 rounded-l-2xl focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-indigo-400 active:translate-y-[1px]"
            >
                <div
                    className={cn(
                        'w-9 h-9 rounded-xl border flex items-center justify-center shrink-0 transition-colors',
                        isRead ? 'bg-emerald-100 border-emerald-200' : theme.topicIconBg
                    )}
                >
                    {isRead ? (
                        <CheckCircle2 className="w-4 h-4 text-emerald-600" />
                    ) : hasOzet ? (
                        <LayoutTemplate className={cn('w-4 h-4', theme.topicText)} />
                    ) : hasYazilacaklar ? (
                        <StickyNote className={cn('w-4 h-4', theme.topicText)} />
                    ) : (
                        <PlayCircle className={cn('w-4 h-4', theme.topicText)} />
                    )}
                </div>
                <div className="min-w-0 flex-1">
                    <h4
                        className={cn(
                            'text-xs sm:text-sm font-bold leading-snug break-words',
                            isRead ? 'text-emerald-950' : 'text-slate-800 group-hover/card:text-slate-950'
                        )}
                    >
                        {topic.title}
                    </h4>
                    <div className="flex items-center flex-wrap gap-1 mt-1">
                        {hasOzet && (
                            <span className="text-[10px] font-extrabold text-sky-700 bg-sky-50 border border-sky-200/80 px-1.5 py-0.5 rounded-md leading-none">
                                Özet
                            </span>
                        )}
                        {hasYazilacaklar && (
                            <span className="text-[10px] font-extrabold text-amber-700 bg-amber-50 border border-amber-200/80 px-1.5 py-0.5 rounded-md leading-none">
                                Kavram &amp; Not
                            </span>
                        )}
                        {hasFlow && (
                            <span className="text-[10px] font-extrabold text-violet-700 bg-violet-50 border border-violet-200/80 px-1.5 py-0.5 rounded-md leading-none">
                                Ders Akışı
                            </span>
                        )}
                    </div>
                </div>
            </Link>

            <div className="flex items-center gap-1 pr-2 pl-0.5 shrink-0">
                <button
                    type="button"
                    onClick={onToggleFavorite}
                    aria-label={isFavorite ? `${topic.title} favorilerden çıkar` : `${topic.title} favorilere ekle`}
                    aria-pressed={isFavorite}
                    title={isFavorite ? 'Favorilerden çıkar' : 'Favorilere ekle'}
                    className={cn(
                        'w-8 h-8 sm:w-9 sm:h-9 rounded-xl border-2 flex items-center justify-center transition-all active:translate-y-[1px] touch-manipulation',
                        isFavorite
                            ? 'bg-amber-50 border-amber-300 text-amber-500'
                            : 'bg-white border-slate-200 text-slate-400 hover:text-amber-500 hover:border-amber-300 hover:bg-amber-50/60'
                    )}
                >
                    <Star className={cn('w-4 h-4', isFavorite && 'fill-amber-400')} />
                </button>
                <button
                    type="button"
                    onClick={onToggleRead}
                    aria-label={isRead ? `${topic.title} okunmadı olarak işaretle` : `${topic.title} okundu olarak işaretle`}
                    aria-pressed={isRead}
                    title={isRead ? 'Okunmadı olarak işaretle' : 'Okudum olarak işaretle'}
                    className={cn(
                        'w-8 h-8 sm:w-9 sm:h-9 rounded-xl border-2 flex items-center justify-center transition-all active:translate-y-[1px] touch-manipulation',
                        isRead
                            ? 'bg-emerald-500 border-emerald-500 text-white'
                            : 'bg-white border-slate-200 text-slate-400 hover:text-emerald-600 hover:border-emerald-300 hover:bg-emerald-50/60'
                    )}
                >
                    {isRead ? <CheckCircle2 className="w-4 h-4" /> : <Circle className="w-4 h-4" />}
                </button>
            </div>
        </div>
    );
}

/* ───────────────────────── ANA SAYFA ───────────────────────── */

function DersNotlariPage() {
    const { user, loading } = useAuth();
    const router = useRouter();
    const searchParams = useSearchParams();

    const initialCourseParamRef = useRef<string | null>(searchParams.get('course'));
    const initialUnitParamRef = useRef<string | null>(searchParams.get('unit'));
    const unitParamAppliedRef = useRef(false);

    const [courses, setCourses] = useState<EnrichedCourse[]>([]);
    const [activeCourseId, setActiveCourseId] = useState<string | null>(null);
    const [selectedUnitId, setSelectedUnitId] = useState<string>('all');
    const [searchQuery, setSearchQuery] = useState('');
    const [searchScope, setSearchScope] = useState<SearchScope>('all');
    const [statusFilter, setStatusFilter] = useState<StatusFilter>('all');
    const [onlyReady, setOnlyReady] = useState(false);
    const [collapsedUnits, setCollapsedUnits] = useState<Record<string, boolean>>({});
    const [studyState, setStudyState] = useState<TopicStudyState>(() => createEmptyTopicStudyState());
    const [isLoadingData, setIsLoadingData] = useState(true);
    const [loadError, setLoadError] = useState<string | null>(null);
    const [reloadTick, setReloadTick] = useState(0);

    const studentGrade = useMemo(() => {
        if (user?.class) {
            const gradeMatch = user.class.match(/\d+/);
            if (gradeMatch) return gradeMatch[0];
            return user.class.split(' - ')[0].trim();
        }
        return '5';
    }, [user?.class]);

    const uid = user?.uid || null;

    /* ── Çalışma durumu (okundu / favori / son açılan) ── */
    useEffect(() => {
        let cancelled = false;
        const local = readTopicStudyState(uid);
        setStudyState(local);

        // Eski sürümdeki "son açılan" kaydını yeni çalışma durumuna taşı
        if (!local.lastOpened && typeof window !== 'undefined') {
            try {
                const raw = window.localStorage.getItem(`last_ders_notu_${uid || 'guest'}`);
                if (raw) {
                    const parsed = JSON.parse(raw);
                    if (parsed?.href && parsed?.title) {
                        const migrated = recordLastOpenedTopic(uid, {
                            href: parsed.href,
                            title: parsed.title,
                            courseShort: parsed.courseShort || 'Ders',
                            unitTitle: parsed.unitTitle,
                        });
                        if (!cancelled) setStudyState(migrated);
                    }
                }
            } catch {
                // eski kayıt okunamadıysa göz ardı et
            }
        }

        const unsubscribe = subscribeTopicStudyState(uid, (next) => {
            if (!cancelled) setStudyState(next);
        });

        pullTopicStudyState(uid)
            .then((merged) => {
                if (!cancelled) setStudyState(merged);
            })
            .catch(() => {
                // uzak senkron başarısız olsa da yerel durum yeterli
            });

        return () => {
            cancelled = true;
            unsubscribe();
        };
    }, [uid]);

    /* ── Müfredatı yükle (tüm dersler, üniteler ve konular) ── */
    useEffect(() => {
        let cancelled = false;

        const fetchData = async () => {
            if (loading) return;
            setIsLoadingData(true);
            setLoadError(null);
            try {
                const { classGroups, error } = await getCurriculumForSelection('portal', true);
                if (cancelled) return;

                if (error) {
                    setLoadError(error);
                    setCourses([]);
                    return;
                }

                if (!classGroups || classGroups.length === 0) {
                    setCourses([]);
                    return;
                }

                const myClassGroup =
                    classGroups.find((g) => String(g.name).trim() === studentGrade) ||
                    classGroups.find((g) => String(g.name).trim().includes(studentGrade)) ||
                    classGroups[0];

                const orderedCourses = prepareCourses(myClassGroup?.courses || []);
                setCourses(orderedCourses);

                setActiveCourseId((prev) => {
                    if (prev && orderedCourses.some((c) => c.id === prev)) return prev;
                    const fromUrl = initialCourseParamRef.current;
                    if (fromUrl && orderedCourses.some((c) => c.id === fromUrl)) return fromUrl;
                    // İçeriği olan ilk dersi varsayılan seç (boş dersler sekmelerde kalır)
                    const preferred =
                        orderedCourses.find((c) => (c.units || []).length > 0) || orderedCourses[0];
                    return preferred?.id ?? null;
                });

                if (!unitParamAppliedRef.current) {
                    unitParamAppliedRef.current = true;
                    const fromUrlUnit = initialUnitParamRef.current;
                    if (
                        fromUrlUnit &&
                        orderedCourses.some((c) => (c.units || []).some((u) => u.id === fromUrlUnit))
                    ) {
                        setSelectedUnitId(fromUrlUnit);
                    }
                }
            } catch (err) {
                console.error(err);
                if (!cancelled) {
                    setCourses([]);
                    setLoadError('Ders notları yüklenirken bir hata oluştu. Lütfen tekrar deneyin.');
                }
            } finally {
                if (!cancelled) setIsLoadingData(false);
            }
        };

        fetchData();
        return () => {
            cancelled = true;
        };
    }, [user, loading, studentGrade, reloadTick]);

    const activeCourseData = useMemo(() => {
        return courses.find((c) => c.id === activeCourseId) || courses[0] || null;
    }, [courses, activeCourseId]);

    const allSortedUnits = useMemo(() => {
        return [...(activeCourseData?.units || [])].sort((a, b) =>
            (a.title || '').localeCompare(b.title || '', 'tr', { numeric: true })
        );
    }, [activeCourseData]);

    const effectiveSelectedUnitId = useMemo(() => {
        if (selectedUnitId === 'all') return 'all';
        return allSortedUnits.some((u) => u.id === selectedUnitId) ? selectedUnitId : 'all';
    }, [selectedUnitId, allSortedUnits]);

    /* ── Adres çubuğunu ders/ünite seçimiyle senkron tut (geri dönüşte bağlam korunur) ── */
    useEffect(() => {
        if (isLoadingData || !activeCourseData?.id) return;
        const params = new URLSearchParams();
        params.set('course', activeCourseData.id);
        if (effectiveSelectedUnitId !== 'all') params.set('unit', effectiveSelectedUnitId);
        const next = `/student/ders-notlari?${params.toString()}`;
        if (typeof window !== 'undefined') {
            const current = `${window.location.pathname}${window.location.search}`;
            if (current !== next) {
                router.replace(next, { scroll: false });
            }
        }
    }, [activeCourseData?.id, effectiveSelectedUnitId, isLoadingData, router]);

    const readSet = useMemo(() => new Set(studyState.readTopicIds), [studyState.readTopicIds]);
    const favoriteSet = useMemo(() => new Set(studyState.favoriteTopicIds), [studyState.favoriteTopicIds]);

    const activeStats = useMemo(
        () => getCourseStats(activeCourseData, readSet, favoriteSet),
        [activeCourseData, readSet, favoriteSet]
    );

    const normalizedQuery = useMemo(() => normalizeSearchText(searchQuery), [searchQuery]);
    const queryTerms = useMemo(() => normalizedQuery.split(' ').filter(Boolean), [normalizedQuery]);

    const matchesQuery = useCallback(
        (text: string) => {
            if (queryTerms.length === 0) return true;
            const haystack = normalizeSearchText(text);
            return queryTerms.every((term) => haystack.includes(term));
        },
        [queryTerms]
    );

    const filterScopeCourses = useMemo(() => {
        if (!normalizedQuery || searchScope === 'course') {
            return activeCourseData ? [activeCourseData] : [];
        }
        return courses;
    }, [normalizedQuery, searchScope, activeCourseData, courses]);

    const filterScopeStats = useMemo(() => {
        const totals: CourseStats = {
            totalUnits: 0,
            totalTopics: 0,
            readyTopics: 0,
            readReady: 0,
            favoriteCount: 0,
            progressPct: 0,
        };
        for (const course of filterScopeCourses) {
            const stats = getCourseStats(course, readSet, favoriteSet);
            totals.totalUnits += stats.totalUnits;
            totals.totalTopics += stats.totalTopics;
            totals.readyTopics += stats.readyTopics;
            totals.readReady += stats.readReady;
            totals.favoriteCount += stats.favoriteCount;
        }
        totals.progressPct =
            totals.readyTopics > 0 ? Math.round((totals.readReady / totals.readyTopics) * 100) : 0;
        return totals;
    }, [filterScopeCourses, readSet, favoriteSet]);

    const sections = useMemo<DisplaySection[]>(() => {
        const isSearching = normalizedQuery.length > 0;
        const requiresReady = onlyReady || statusFilter !== 'all';

        const topicPassesFilters = (topic: EnrichedTopic): boolean => {
            const ready = hasTopicContent(topic);
            if (requiresReady && !ready) return false;
            if (statusFilter === 'read') return readSet.has(topic.id);
            if (statusFilter === 'unread') return !readSet.has(topic.id);
            if (statusFilter === 'favorite') return favoriteSet.has(topic.id);
            return true;
        };

        const scopeCourses = !isSearching
            ? activeCourseData
                ? [activeCourseData]
                : []
            : searchScope === 'course'
              ? activeCourseData
                  ? [activeCourseData]
                  : []
              : courses;

        const result: DisplaySection[] = [];

        for (const course of scopeCourses) {
            const sortedUnits = [...(course.units || [])].sort((a, b) =>
                (a.title || '').localeCompare(b.title || '', 'tr', { numeric: true })
            );
            const unitEntries: DisplayUnit[] = [];

            sortedUnits.forEach((unit, originalIndex) => {
                if (
                    !isSearching &&
                    effectiveSelectedUnitId !== 'all' &&
                    unit.id !== effectiveSelectedUnitId
                ) {
                    return;
                }

                const unitTopics = unit.topics || [];

                let filteredTopics: EnrichedTopic[];
                if (!isSearching) {
                    filteredTopics = unitTopics.filter(topicPassesFilters);
                } else {
                    const courseTitle = course.title || '';
                    const unitTitle = unit.title || '';
                    filteredTopics = unitTopics.filter(
                        (topic) =>
                            topicPassesFilters(topic) &&
                            matchesQuery(`${courseTitle} ${unitTitle} ${topic.title || ''}`)
                    );
                }

                if (isSearching) {
                    if (filteredTopics.length === 0) return;
                } else {
                    const hasUnitSummary = Boolean(unit.hasUnitOzet);
                    const showSummaryOnly =
                        statusFilter === 'all' && !onlyReady && hasUnitSummary;
                    if (filteredTopics.length === 0 && !showSummaryOnly) return;
                    if (unitTopics.length === 0 && !hasUnitSummary) return;
                }

                unitEntries.push({ unit, topics: filteredTopics, originalIndex });
            });

            if (unitEntries.length > 0) {
                result.push({ course, units: unitEntries });
            }
        }

        return result;
    }, [
        normalizedQuery,
        onlyReady,
        statusFilter,
        readSet,
        favoriteSet,
        activeCourseData,
        searchScope,
        courses,
        effectiveSelectedUnitId,
        matchesQuery,
    ]);

    const totalMatchedTopics = useMemo(
        () => sections.reduce((acc, section) => acc + section.units.reduce((s, u) => s + u.topics.length, 0), 0),
        [sections]
    );

    const displayedUnitIds = useMemo(
        () => sections.flatMap((section) => section.units.map((entry) => entry.unit.id)),
        [sections]
    );

    const canCollapseUnits = !normalizedQuery && effectiveSelectedUnitId === 'all' && statusFilter === 'all' && !onlyReady;
    const allUnitsCollapsed =
        displayedUnitIds.length > 0 && displayedUnitIds.every((unitId) => Boolean(collapsedUnits[unitId]));

    const activeCourseShort =
        getCourseDisplayInfo(activeCourseData?.title || '').short || 'Ders';
    const activeCourseFull =
        getCourseDisplayInfo(activeCourseData?.title || '').full || activeCourseData?.title || 'Ders';

    const lastOpened = studyState.lastOpened;
    const isLastOpenedRelevant = Boolean(
        lastOpened && (!lastOpened.courseId || courses.some((c) => c.id === lastOpened.courseId))
    );
    const showLastOpened =
        isLastOpenedRelevant &&
        !normalizedQuery &&
        statusFilter === 'all' &&
        !onlyReady &&
        effectiveSelectedUnitId === 'all';

    const showCourseBadgeInResults =
        normalizedQuery.length > 0 && searchScope === 'all' && courses.length > 1;

    /* ── Eylemler ── */
    const handleCourseSelect = (courseId: string) => {
        setActiveCourseId(courseId);
        setSelectedUnitId('all');
        setCollapsedUnits({});
        if (normalizedQuery) {
            setSearchScope('course');
        } else {
            setSearchQuery('');
        }
    };

    const handleUnitSelect = (unitId: string) => {
        setSelectedUnitId(unitId);
        setCollapsedUnits((prev) => ({ ...prev, [unitId]: false }));
    };

    const resetFilters = () => {
        setSearchQuery('');
        setSearchScope('all');
        setStatusFilter('all');
        setOnlyReady(false);
        setSelectedUnitId('all');
    };

    const toggleUnitCollapse = (unitId: string) => {
        setCollapsedUnits((prev) => ({ ...prev, [unitId]: !prev[unitId] }));
    };

    const toggleAllUnits = () => {
        if (allUnitsCollapsed) {
            setCollapsedUnits({});
        } else {
            const next: Record<string, boolean> = {};
            displayedUnitIds.forEach((unitId) => {
                next[unitId] = true;
            });
            setCollapsedUnits(next);
        }
    };

    const handleToggleRead = (topicId: string) => {
        const next = toggleTopicRead(uid, topicId);
        setStudyState(next);
    };

    const handleToggleFavorite = (topicId: string) => {
        const next = toggleTopicFavorite(uid, topicId);
        setStudyState(next);
    };

    const handleRememberNote = (note: {
        href: string;
        title: string;
        courseId: string;
        courseShort: string;
        unitId: string;
        unitTitle: string;
        topicId?: string;
    }) => {
        const next = recordLastOpenedTopic(uid, note);
        setStudyState(next);
    };

    const statusOptions: { id: StatusFilter; label: string; count: number; icon: React.ReactNode }[] = [
        {
            id: 'all',
            label: 'Tümü',
            count: filterScopeStats.totalTopics,
            icon: <Layers className="w-3.5 h-3.5" />,
        },
        {
            id: 'unread',
            label: 'Okunmadı',
            count: Math.max(0, filterScopeStats.readyTopics - filterScopeStats.readReady),
            icon: <Circle className="w-3.5 h-3.5" />,
        },
        {
            id: 'read',
            label: 'Okundu',
            count: filterScopeStats.readReady,
            icon: <CheckCircle2 className="w-3.5 h-3.5" />,
        },
        {
            id: 'favorite',
            label: 'Favoriler',
            count: filterScopeStats.favoriteCount,
            icon: <Star className="w-3.5 h-3.5" />,
        },
    ];

    if (loading) {
        return (
            <div className="flex h-[100dvh] w-full items-center justify-center bg-gradient-to-b from-[#eff6ff] via-[#f7faff] to-[#eef2ff]">
                <Loader2 className="h-10 w-10 animate-spin text-indigo-500" />
            </div>
        );
    }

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
                                Konu özetleri, kavramlar, notlar ve çalışma takibi
                            </p>
                        </div>
                    </div>

                    <div className="flex items-center gap-1.5 sm:gap-2 shrink-0">
                        <span className="inline-flex items-center px-2.5 h-8 sm:h-9 rounded-xl bg-indigo-50 border-2 border-indigo-200/80 text-indigo-700 font-extrabold text-[11px] sm:text-xs shadow-sm whitespace-nowrap">
                            {/^\d+$/.test(studentGrade) ? `${studentGrade}. Sınıf` : studentGrade}
                        </span>
                        {!isLoadingData && !loadError && activeStats.readyTopics > 0 && (
                            <span className="hidden sm:inline-flex items-center gap-1 px-2.5 h-8 sm:h-9 rounded-xl bg-sky-50 border-2 border-sky-200/80 text-sky-700 font-extrabold text-[11px] sm:text-xs tabular-nums whitespace-nowrap">
                                <FileText className="w-3.5 h-3.5 text-sky-500" />
                                {activeStats.readyTopics} Konu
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
                ) : loadError ? (
                    <div className="py-12 px-4 text-center rounded-3xl border-2 border-rose-200 border-b-[4px] border-b-rose-300 bg-white space-y-3">
                        <div className="w-14 h-14 mx-auto rounded-2xl bg-rose-50 border-2 border-rose-200 flex items-center justify-center text-rose-500">
                            <TriangleAlert className="h-7 w-7" />
                        </div>
                        <p className="text-slate-900 font-extrabold text-sm sm:text-base">{loadError}</p>
                        <button
                            type="button"
                            onClick={() => setReloadTick((t) => t + 1)}
                            className="inline-flex items-center gap-1.5 px-4 py-2 rounded-xl bg-indigo-600 hover:bg-indigo-500 text-white text-xs font-extrabold transition-colors active:translate-y-[1px]"
                        >
                            <RotateCcw className="w-3.5 h-3.5" />
                            Tekrar Dene
                        </button>
                    </div>
                ) : courses.length === 0 ? (
                    <div className="py-14 px-4 text-center rounded-3xl border-2 border-dashed border-slate-300 bg-white">
                        <Layers className="h-11 w-11 text-indigo-400 mx-auto mb-3" />
                        <p className="text-slate-800 font-extrabold text-sm sm:text-base">
                            Bu sınıfa ait henüz ders bulunamadı.
                        </p>
                    </div>
                ) : (
                    <>
                        {/* DERS SEKMELERİ + ARAMA + ÜNİTE FİLTRE KONTROLÜ */}
                        <section className="rounded-3xl bg-white border-2 border-slate-200/90 border-b-[5px] border-b-slate-300/80 p-3 sm:p-4 shadow-sm space-y-3">
                            {/* Ders Sekmeleri (Sabit sıra: Din Kültürü → Siyer → TDB → Kur'an-ı Kerim) */}
                            <div className="flex flex-wrap items-center gap-1.5 sm:gap-2">
                                {courses.map((course) => {
                                    const isCourseActive = activeCourseData?.id === course.id;
                                    const { short, full } = getCourseDisplayInfo(course.title);
                                    const courseStats = getCourseStats(course, readSet, favoriteSet);
                                    return (
                                        <button
                                            key={course.id}
                                            type="button"
                                            onClick={() => handleCourseSelect(course.id)}
                                            title={`${full || course.title} · ${courseStats.readyTopics}/${courseStats.totalTopics} konu hazır`}
                                            aria-pressed={isCourseActive}
                                            className={cn(
                                                'inline-flex items-center gap-1.5 px-2.5 sm:px-3.5 py-1.5 sm:py-2 rounded-xl sm:rounded-2xl font-extrabold text-[11px] sm:text-sm transition-all duration-150 border-2 border-b-[3px] sm:border-b-[4px] whitespace-nowrap active:translate-y-[1px]',
                                                isCourseActive
                                                    ? 'bg-gradient-to-r from-indigo-500 to-blue-600 border-indigo-600 border-b-blue-800 text-white shadow-sm'
                                                    : 'bg-white text-slate-600 hover:bg-slate-50 hover:text-slate-900 border-slate-200 border-b-slate-300'
                                            )}
                                        >
                                            <BookOpen className="w-3.5 h-3.5 sm:w-4 sm:h-4 shrink-0" />
                                            <span>{short}</span>
                                            {courseStats.readyTopics === 0 && (
                                                <span
                                                    className={cn(
                                                        'w-1.5 h-1.5 rounded-full',
                                                        isCourseActive ? 'bg-white/70' : 'bg-slate-300'
                                                    )}
                                                    aria-hidden="true"
                                                />
                                            )}
                                        </button>
                                    );
                                })}
                            </div>

                            {/* Hızlı Konu Arama (Türkçe karakter/kesme işareti duyarsız) */}
                            <div className="relative flex items-center bg-slate-50 border-2 border-slate-200 focus-within:border-indigo-400 focus-within:bg-white rounded-2xl px-3.5 py-2.5 transition-colors">
                                <Search className="h-4 w-4 text-slate-400 mr-2.5 shrink-0" />
                                <input
                                    type="text"
                                    value={searchQuery}
                                    onChange={(e) => setSearchQuery(e.target.value)}
                                    placeholder={
                                        courses.length > 1
                                            ? 'Tüm derslerde ünite veya konu ara... (örn: kuran, namaz, hicret)'
                                            : `${activeCourseShort} içinde ünite veya konu ara...`
                                    }
                                    aria-label="Ünite veya konu ara"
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

                            {/* Arama sonucu bilgisi + kapsam seçimi */}
                            {normalizedQuery && (
                                <div className="flex flex-wrap items-center justify-between gap-2 px-1">
                                    <p className="text-[11px] sm:text-xs font-bold text-slate-500">
                                        {totalMatchedTopics > 0
                                            ? `${totalMatchedTopics} konu bulundu`
                                            : 'Eşleşen konu bulunamadı'}
                                    </p>
                                    {courses.length > 1 && (
                                        <div className="inline-flex items-center gap-1 p-1 rounded-xl bg-slate-100 border-2 border-slate-200">
                                            <button
                                                type="button"
                                                onClick={() => setSearchScope('all')}
                                                aria-pressed={searchScope === 'all'}
                                                className={cn(
                                                    'px-2.5 py-1 rounded-lg font-extrabold text-[10px] sm:text-[11px] transition-all',
                                                    searchScope === 'all'
                                                        ? 'bg-white text-indigo-700 border border-indigo-200 shadow-sm'
                                                        : 'text-slate-500 hover:text-slate-800 border border-transparent'
                                                )}
                                            >
                                                Tüm Dersler
                                            </button>
                                            <button
                                                type="button"
                                                onClick={() => setSearchScope('course')}
                                                aria-pressed={searchScope === 'course'}
                                                className={cn(
                                                    'px-2.5 py-1 rounded-lg font-extrabold text-[10px] sm:text-[11px] transition-all whitespace-nowrap',
                                                    searchScope === 'course'
                                                        ? 'bg-white text-indigo-700 border border-indigo-200 shadow-sm'
                                                        : 'text-slate-500 hover:text-slate-800 border border-transparent'
                                                )}
                                            >
                                                {activeCourseShort}
                                            </button>
                                        </div>
                                    )}
                                </div>
                            )}

                            {/* Ünite Hızlı Seçim Hapları */}
                            {!normalizedQuery && allSortedUnits.length > 1 && (
                                <div className="flex items-center gap-1.5 overflow-x-auto no-scrollbar pb-0.5">
                                    <button
                                        type="button"
                                        onClick={() => setSelectedUnitId('all')}
                                        aria-pressed={effectiveSelectedUnitId === 'all'}
                                        className={cn(
                                            'flex-shrink-0 px-3 py-1.5 rounded-xl font-extrabold text-[11px] sm:text-xs border-2 transition-all whitespace-nowrap',
                                            effectiveSelectedUnitId === 'all'
                                                ? 'bg-sky-50 border-sky-400 text-sky-700'
                                                : 'bg-slate-50 border-slate-200 text-slate-600 hover:bg-slate-100'
                                        )}
                                    >
                                        Tümü ({allSortedUnits.length})
                                    </button>
                                    {allSortedUnits.map((unit, idx) => {
                                        const isSelected = effectiveSelectedUnitId === unit.id;
                                        return (
                                            <button
                                                key={unit.id}
                                                type="button"
                                                onClick={() => handleUnitSelect(unit.id)}
                                                aria-pressed={isSelected}
                                                title={unit.title}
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

                        {/* DERS ÇALIŞMA ÖZETİ */}
                        {!normalizedQuery && activeCourseData && (
                            <section className="rounded-3xl bg-white border-2 border-slate-200/90 border-b-[5px] border-b-slate-300/80 p-4 shadow-sm space-y-3">
                                <div className="flex items-start justify-between gap-3">
                                    <div className="flex items-center gap-3 min-w-0">
                                        <div className="w-11 h-11 rounded-2xl bg-gradient-to-br from-indigo-500 to-blue-600 text-white flex items-center justify-center shadow-sm shrink-0">
                                            <BookOpen className="w-5 h-5" />
                                        </div>
                                        <div className="min-w-0">
                                            <p className="text-[10px] font-extrabold uppercase tracking-widest text-indigo-500">
                                                {activeCourseShort} · Çalışma Durumu
                                            </p>
                                            <h2 className="text-sm sm:text-base font-headline font-black text-slate-900 break-words leading-snug">
                                                {activeCourseFull}
                                            </h2>
                                        </div>
                                    </div>
                                    <span className="inline-flex items-center justify-center min-w-[52px] px-2.5 h-9 rounded-xl bg-indigo-50 border-2 border-indigo-200/80 text-indigo-700 font-black text-xs sm:text-sm tabular-nums shrink-0">
                                        %{activeStats.progressPct}
                                    </span>
                                </div>

                                <div>
                                    <div className="flex items-center justify-between gap-2 mb-1.5 text-[11px] font-bold text-slate-500">
                                        <span>
                                            {activeStats.readyTopics > 0
                                                ? `${activeStats.readReady} / ${activeStats.readyTopics} hazır konu okundu`
                                                : 'Bu ders için içerikler hazırlanıyor'}
                                        </span>
                                        <span className="tabular-nums text-indigo-600 font-extrabold shrink-0">
                                            {activeStats.totalUnits} ünite
                                        </span>
                                    </div>
                                    <div className="h-2.5 w-full rounded-full bg-slate-100 border border-slate-200 overflow-hidden">
                                        <div
                                            className="h-full rounded-full bg-gradient-to-r from-indigo-500 via-blue-500 to-sky-400 transition-all duration-500"
                                            style={{ width: `${activeStats.progressPct}%` }}
                                        />
                                    </div>
                                </div>

                                <div className="flex flex-wrap items-center gap-1.5">
                                    <span className="inline-flex items-center gap-1 px-2.5 py-1 rounded-xl bg-emerald-50 border border-emerald-200 text-emerald-700 text-[10px] font-extrabold tabular-nums">
                                        <CheckCircle2 className="w-3 h-3" />
                                        {activeStats.readReady} okundu
                                    </span>
                                    <span className="inline-flex items-center gap-1 px-2.5 py-1 rounded-xl bg-amber-50 border border-amber-200 text-amber-700 text-[10px] font-extrabold tabular-nums">
                                        <Star className="w-3 h-3" />
                                        {activeStats.favoriteCount} favori
                                    </span>
                                    <span className="inline-flex items-center gap-1 px-2.5 py-1 rounded-xl bg-sky-50 border border-sky-200 text-sky-700 text-[10px] font-extrabold tabular-nums">
                                        <FileText className="w-3 h-3" />
                                        {activeStats.readyTopics}/{activeStats.totalTopics} konu hazır
                                    </span>
                                    {activeStats.totalTopics > activeStats.readyTopics && (
                                        <span className="inline-flex items-center gap-1 px-2.5 py-1 rounded-xl bg-slate-50 border border-slate-200 text-slate-500 text-[10px] font-extrabold tabular-nums">
                                            <Clock className="w-3 h-3" />
                                            {activeStats.totalTopics - activeStats.readyTopics} hazırlanıyor
                                        </span>
                                    )}
                                </div>
                            </section>
                        )}

                        {/* KALDIĞIN YERDEN DEVAM ET */}
                        {showLastOpened && lastOpened && (
                            <Link
                                href={lastOpened.href}
                                className="flex items-center justify-between gap-3 p-3 sm:p-3.5 rounded-2xl bg-white border-2 border-sky-200/90 border-b-[4px] border-b-sky-300 hover:border-sky-400 shadow-sm transition-all active:translate-y-[1px] group"
                            >
                                <div className="flex items-center gap-2.5 min-w-0">
                                    <div className="w-9 h-9 rounded-xl bg-gradient-to-br from-sky-500 to-indigo-500 text-white flex items-center justify-center shrink-0 shadow-xs">
                                        <History className="w-4 h-4" />
                                    </div>
                                    <div className="min-w-0">
                                        <span className="text-[10px] font-extrabold uppercase tracking-wider text-sky-600 block leading-none mb-0.5 truncate">
                                            Son Çalışılan · {lastOpened.courseShort}
                                            {lastOpened.unitTitle ? ` · ${lastOpened.unitTitle}` : ''}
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

                        {/* FİLTRE ÇUBUĞU */}
                        {allSortedUnits.length > 0 && (
                            <section className="rounded-2xl bg-white border-2 border-slate-200/90 border-b-[4px] border-b-slate-300/70 p-2.5 sm:p-3 shadow-sm space-y-2">
                                <div className="flex items-center gap-1.5 overflow-x-auto no-scrollbar pb-0.5">
                                    <span className="inline-flex items-center gap-1 text-[10px] font-extrabold uppercase tracking-wider text-slate-400 pl-1 pr-1.5 shrink-0">
                                        <Filter className="w-3.5 h-3.5" />
                                        Durum
                                    </span>
                                    {statusOptions.map((option) => {
                                        const isActive = statusFilter === option.id;
                                        return (
                                            <button
                                                key={option.id}
                                                type="button"
                                                onClick={() => setStatusFilter(option.id)}
                                                aria-pressed={isActive}
                                                className={cn(
                                                    'flex-shrink-0 inline-flex items-center gap-1 px-2.5 py-1.5 rounded-xl font-extrabold text-[11px] border-2 transition-all whitespace-nowrap tabular-nums',
                                                    isActive
                                                        ? option.id === 'favorite'
                                                            ? 'bg-amber-50 border-amber-400 text-amber-700'
                                                            : option.id === 'read'
                                                              ? 'bg-emerald-50 border-emerald-400 text-emerald-700'
                                                              : option.id === 'unread'
                                                                ? 'bg-rose-50 border-rose-300 text-rose-700'
                                                                : 'bg-indigo-50 border-indigo-400 text-indigo-700'
                                                        : 'bg-slate-50 border-slate-200 text-slate-600 hover:bg-slate-100'
                                                )}
                                            >
                                                {option.icon}
                                                <span>{option.label}</span>
                                                <span className="opacity-70">({option.count})</span>
                                            </button>
                                        );
                                    })}
                                    <span className="w-px h-5 bg-slate-200 mx-0.5 shrink-0" aria-hidden="true" />
                                    <button
                                        type="button"
                                        onClick={() => setOnlyReady((prev) => !prev)}
                                        aria-pressed={onlyReady}
                                        className={cn(
                                            'flex-shrink-0 inline-flex items-center gap-1 px-2.5 py-1.5 rounded-xl font-extrabold text-[11px] border-2 transition-all whitespace-nowrap',
                                            onlyReady
                                                ? 'bg-sky-50 border-sky-400 text-sky-700'
                                                : 'bg-slate-50 border-slate-200 text-slate-600 hover:bg-slate-100'
                                        )}
                                    >
                                        <Sparkles className="w-3.5 h-3.5" />
                                        <span>Sadece Hazır</span>
                                    </button>
                                </div>

                                {canCollapseUnits && allSortedUnits.length > 1 && (
                                    <div className="flex items-center justify-between gap-2 px-1 pt-0.5">
                                        <p className="text-[11px] font-bold text-slate-500 tabular-nums">
                                            {activeStats.totalUnits} ünite · {activeStats.readyTopics} hazır konu
                                            {activeStats.totalTopics > activeStats.readyTopics
                                                ? ` · ${activeStats.totalTopics - activeStats.readyTopics} hazırlanıyor`
                                                : ''}
                                        </p>
                                        <button
                                            type="button"
                                            onClick={toggleAllUnits}
                                            className="text-[11px] font-extrabold text-indigo-600 hover:text-indigo-800 px-2 py-1 rounded-lg hover:bg-indigo-50 transition-colors shrink-0"
                                        >
                                            {allUnitsCollapsed ? 'Tümünü Aç' : 'Tümünü Kapat'}
                                        </button>
                                    </div>
                                )}
                            </section>
                        )}

                        {/* BOŞ DURUMLAR VE LİSTE */}
                        {!normalizedQuery && activeCourseData && allSortedUnits.length === 0 ? (
                            <div className="py-12 px-4 text-center rounded-3xl border-2 border-dashed border-slate-300 bg-white space-y-2">
                                <Layers className="h-10 w-10 text-indigo-400 mx-auto" />
                                <p className="text-slate-800 font-extrabold text-sm sm:text-base">
                                    Bu dersin üniteleri henüz eklenmemiş.
                                </p>
                                <p className="text-xs font-semibold text-slate-500 max-w-md mx-auto">
                                    İçerikler eklendiğinde burada görünecek. Üstteki ders sekmelerinden diğer
                                    derslerine geçebilirsin.
                                </p>
                            </div>
                        ) : sections.length === 0 ? (
                            <div className="py-12 px-4 text-center rounded-3xl border-2 border-dashed border-slate-300 bg-white space-y-2.5">
                                <Search className="h-10 w-10 text-indigo-400 mx-auto" />
                                <p className="text-slate-800 font-extrabold text-sm sm:text-base">
                                    {normalizedQuery
                                        ? `"${searchQuery.trim()}" için eşleşen ünite veya konu bulunamadı.`
                                        : 'Bu filtreye uygun konu bulunamadı.'}
                                </p>
                                <button
                                    type="button"
                                    onClick={resetFilters}
                                    className="inline-flex items-center gap-1.5 px-4 py-2 rounded-xl bg-indigo-50 text-indigo-700 border-2 border-indigo-200 text-xs font-extrabold hover:bg-indigo-100 transition-colors"
                                >
                                    <RotateCcw className="w-3.5 h-3.5" />
                                    Aramayı ve Filtreleri Temizle
                                </button>
                            </div>
                        ) : (
                            /* ÜNİTELER VE KONULAR LİSTESİ */
                            <div
                                className={cn(
                                    'grid gap-4 sm:gap-5 items-start',
                                    displayedUnitIds.length === 1
                                        ? 'grid-cols-1 max-w-2xl mx-auto w-full'
                                        : 'grid-cols-1 md:grid-cols-2 xl:grid-cols-3'
                                )}
                            >
                                {sections.flatMap((section) =>
                                    section.units.map(({ unit, topics, originalIndex }) => {
                                        const theme = getUnitTheme(originalIndex);
                                        const sortedTopics = [...topics].sort((a, b) =>
                                            (a.title || '').localeCompare(b.title || '', 'tr', { numeric: true })
                                        );
                                        const isCollapsed = canCollapseUnits && Boolean(collapsedUnits[unit.id]);
                                        const allUnitTopics = unit.topics || [];
                                        const unitReadyCount = allUnitTopics.filter(hasTopicContent).length;
                                        const unitReadCount = allUnitTopics.filter(
                                            (t) => hasTopicContent(t) && readSet.has(t.id)
                                        ).length;
                                        const unitProgressPct =
                                            unitReadyCount > 0
                                                ? Math.round((unitReadCount / unitReadyCount) * 100)
                                                : 0;
                                        const hasUnitSummary = Boolean(unit.hasUnitOzet);
                                        const unitSummaryHref = buildUnitSummaryHref(
                                            section.course.id,
                                            unit.id
                                        );
                                        const sectionCourseShort =
                                            getCourseDisplayInfo(section.course.title).short ||
                                            section.course.title;

                                        return (
                                            <div
                                                key={`${section.course.id}_${unit.id}`}
                                                className="bg-white rounded-3xl border-2 border-slate-200/90 border-b-[5px] border-b-slate-300/80 shadow-sm overflow-hidden flex flex-col transition-all duration-200"
                                            >
                                                {/* ÜNİTE BAŞLIĞI */}
                                                <button
                                                    type="button"
                                                    onClick={() => {
                                                        if (canCollapseUnits) toggleUnitCollapse(unit.id);
                                                    }}
                                                    aria-expanded={canCollapseUnits ? !isCollapsed : undefined}
                                                    title={canCollapseUnits ? (isCollapsed ? 'Üniteyi aç' : 'Üniteyi kapat') : undefined}
                                                    className={cn(
                                                        'relative p-4 sm:p-5 bg-gradient-to-br text-white text-left w-full transition-opacity',
                                                        theme.headerFrom,
                                                        theme.headerTo,
                                                        canCollapseUnits
                                                            ? 'active:opacity-95 cursor-pointer'
                                                            : 'cursor-default'
                                                    )}
                                                >
                                                    <div className="flex items-center justify-between mb-1.5 gap-2">
                                                        <div className="flex items-center gap-1.5 min-w-0">
                                                            {showCourseBadgeInResults && (
                                                                <span className="px-2 py-0.5 rounded-lg text-[10px] font-black uppercase tracking-wider bg-slate-900/25 text-white border border-white/25 whitespace-nowrap">
                                                                    {sectionCourseShort}
                                                                </span>
                                                            )}
                                                            <span className="px-2.5 py-0.5 rounded-lg text-[10px] font-black uppercase tracking-wider bg-white/25 text-white border border-white/30 whitespace-nowrap">
                                                                {originalIndex + 1}. ÜNİTE
                                                            </span>
                                                        </div>
                                                        <div className="flex items-center gap-1.5 shrink-0">
                                                            {unitReadyCount > 0 && (
                                                                <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-lg bg-white/20 border border-white/25 text-[10px] font-extrabold text-white tabular-nums whitespace-nowrap">
                                                                    <CheckCircle2 className="w-3 h-3" />
                                                                    {unitReadCount}/{unitReadyCount}
                                                                </span>
                                                            )}
                                                            <span className="text-[11px] font-bold text-white/90 whitespace-nowrap">
                                                                {allUnitTopics.length} Konu
                                                            </span>
                                                            {canCollapseUnits && (
                                                                <ChevronDown
                                                                    className={cn(
                                                                        'w-4 h-4 text-white/90 transition-transform duration-200',
                                                                        isCollapsed && '-rotate-90'
                                                                    )}
                                                                />
                                                            )}
                                                        </div>
                                                    </div>
                                                    <h3 className="text-base sm:text-lg font-headline font-black text-white leading-snug break-words">
                                                        {unit.title}
                                                    </h3>
                                                    {unitReadyCount > 0 && (
                                                        <div className="mt-2.5 h-1.5 w-full rounded-full bg-white/25 overflow-hidden">
                                                            <div
                                                                className="h-full rounded-full bg-white/90 transition-all duration-500"
                                                                style={{ width: `${unitProgressPct}%` }}
                                                            />
                                                        </div>
                                                    )}
                                                </button>

                                                {/* KONULAR LİSTESİ */}
                                                {!isCollapsed && (
                                                    <div className="p-2.5 sm:p-3.5 flex flex-col gap-2 bg-[#f9fbff]">
                                                        {hasUnitSummary && !normalizedQuery && (
                                                            <Link
                                                                href={unitSummaryHref}
                                                                onClick={() =>
                                                                    handleRememberNote({
                                                                        href: unitSummaryHref,
                                                                        title: `${unit.title} · Ünite Özeti`,
                                                                        courseId: section.course.id,
                                                                        courseShort: sectionCourseShort,
                                                                        unitId: unit.id,
                                                                        unitTitle: unit.title,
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
                                                                    <ArrowRight className="w-4 h-4" />
                                                                </div>
                                                            </Link>
                                                        )}

                                                        {sortedTopics.length > 0 ? (
                                                            sortedTopics.map((topic) => {
                                                                const topicHref = buildTopicHref(
                                                                    section.course.id,
                                                                    unit.id,
                                                                    topic.id
                                                                );
                                                                return (
                                                                    <TopicRow
                                                                        key={topic.id}
                                                                        topic={topic}
                                                                        href={topicHref}
                                                                        theme={theme}
                                                                        isRead={readSet.has(topic.id)}
                                                                        isFavorite={favoriteSet.has(topic.id)}
                                                                        onOpen={() =>
                                                                            handleRememberNote({
                                                                                href: topicHref,
                                                                                title: topic.title,
                                                                                courseId: section.course.id,
                                                                                courseShort: sectionCourseShort,
                                                                                unitId: unit.id,
                                                                                unitTitle: unit.title,
                                                                                topicId: topic.id,
                                                                            })
                                                                        }
                                                                        onToggleRead={() => handleToggleRead(topic.id)}
                                                                        onToggleFavorite={() =>
                                                                            handleToggleFavorite(topic.id)
                                                                        }
                                                                    />
                                                                );
                                                            })
                                                        ) : (
                                                            !hasUnitSummary && (
                                                                <div className="py-5 rounded-2xl border-2 border-dashed border-slate-200 bg-white text-slate-400 text-xs font-semibold text-center">
                                                                    Bu üniteye henüz içerik eklenmemiş.
                                                                </div>
                                                            )
                                                        )}
                                                    </div>
                                                )}
                                            </div>
                                        );
                                    })
                                )}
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
