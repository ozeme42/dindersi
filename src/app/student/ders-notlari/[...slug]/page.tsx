'use client';

import { useState, useEffect, Suspense, useCallback, useRef, useMemo } from 'react';
import { Button } from '@/components/ui/button';
import {
    Loader2,
    ArrowLeft,
    BookOpen,
    StickyNote,
    LayoutTemplate,
    Plus,
    Minus,
    CheckCircle2,
    Circle,
    Star,
    PlayCircle,
    ChevronLeft,
    ChevronRight,
    Home,
    Clock,
    TriangleAlert,
} from 'lucide-react';
import Link from 'next/link';
import { useParams } from 'next/navigation';
import { cn } from '@/lib/utils';
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { doc, getDoc, collection, query, getDocs } from 'firebase/firestore';
import { db } from '@/lib/firebase';
import { getCachedData, setCachedData } from '@/lib/lesson-cache';
import { getAllDefinitionsForTopic, getAllNotesForTopic } from '@/lib/topic-notes-loader';
import { ConceptExplanationPlayer } from '@/components/lesson-content-viewer';
import { FullscreenToggle } from '@/components/fullscreen-toggle';
import { getLiveTopicYazilacaklarAction } from '@/app/teacher/smartboard/yazilacaklar/actions';
import { StructuredSummaryViewer } from '@/components/structured-summary-viewer';
import { parseStructuredSummary } from '@/lib/structured-summary';
import { fetchCurriculumFresh } from '@/lib/curriculum-fetch';
import { useAuth } from '@/context/auth-context';
import { getCourseDisplayInfo } from '@/lib/course-order';
import {
    createEmptyTopicStudyState,
    pullTopicStudyState,
    readTopicStudyState,
    recordLastOpenedTopic,
    subscribeTopicStudyState,
    toggleTopicFavorite,
    toggleTopicRead,
    type TopicStudyState,
} from '@/lib/topic-study-progress';

async function getHtmlContentForTopic(topicId: string, topicData?: any): Promise<string> {
    if (topicData?.htmlContent && typeof topicData.htmlContent === 'string' && topicData.htmlContent.trim()) {
        return topicData.htmlContent;
    }
    try {
        const ozRes = await fetchCurriculumFresh(`/curriculum/ozetler/${topicId}.html`);
        if (ozRes.ok) {
            return await ozRes.text();
        }
    } catch (e) {}
    return '';
}

interface TopicContent {
    title: string;
    courseName: string;
    conceptDefinitions: { concept: string, definition: string }[];
    notes: string[];
    htmlContent: string;
}

type NavTopic = {
    id: string;
    title: string;
    unitId: string;
    unitTitle: string;
    hasOzetContent: boolean;
    hasYazilacaklarContent: boolean;
    hasFlowContent: boolean;
};

type NavUnit = {
    id: string;
    title: string;
    hasUnitOzet: boolean;
    topics: NavTopic[];
};

function sortByTitle<T extends { title?: string }>(items: T[]): T[] {
    return [...items].sort((a, b) =>
        (a.title || '').localeCompare(b.title || '', 'tr', { numeric: true })
    );
}

function DersNotlariDisplayPage() {
    const params = useParams();
    const { user } = useAuth();
    const slug = params.slug as string[];
    const [courseId, unitId, topicId] = slug || [];
    const isUnitSummary = topicId === 'unit-summary';

    const [content, setContent] = useState<TopicContent | null>(null);
    const [isLoading, setIsLoading] = useState(true);
    const [error, setError] = useState<string | null>(null);
    const [emptyMessage, setEmptyMessage] = useState<string | null>(null);
    const [courseTitle, setCourseTitle] = useState('');
    const [unitTitle, setUnitTitle] = useState('');
    const [topicTitle, setTopicTitle] = useState('');
    const [navUnits, setNavUnits] = useState<NavUnit[]>([]);
    const [topicHasFlow, setTopicHasFlow] = useState(false);
    const [studyState, setStudyState] = useState<TopicStudyState>(() => createEmptyTopicStudyState());
    const mainContentRef = useRef<HTMLDivElement>(null);
    const ozetContainerRef = useRef<HTMLDivElement>(null);
    const requestIdRef = useRef(0);
    const lastRecordedRef = useRef('');
    const [isFullscreen, setIsFullscreen] = useState(false);
    const [zoomLevel, setZoomLevel] = useState(1.0);

    const uid = user?.uid || null;

    const safeBackUrl = courseId
        ? `/student/ders-notlari?course=${encodeURIComponent(courseId)}${
              unitId ? `&unit=${encodeURIComponent(unitId)}` : ''
          }`
        : '/student/ders-notlari';

    useEffect(() => {
        const handleFullscreenChange = () => {
            setIsFullscreen(!!document.fullscreenElement);
        };
        document.addEventListener('fullscreenchange', handleFullscreenChange);
        return () => document.removeEventListener('fullscreenchange', handleFullscreenChange);
    }, []);

    /* ── Çalışma durumu (okundu / favori / son açılan) ── */
    useEffect(() => {
        let cancelled = false;
        setStudyState(readTopicStudyState(uid));

        const unsubscribe = subscribeTopicStudyState(uid, (next) => {
            if (!cancelled) setStudyState(next);
        });

        pullTopicStudyState(uid)
            .then((merged) => {
                if (!cancelled) setStudyState(merged);
            })
            .catch(() => {
                // Uzak senkron başarısız olsa da yerel durum yeterli
            });

        return () => {
            cancelled = true;
            unsubscribe();
        };
    }, [uid]);

    const fetchContent = useCallback(async () => {
        const requestId = ++requestIdRef.current;
        const isCurrent = () => requestId === requestIdRef.current;

        if (!topicId || !courseId || !unitId) {
            setError("Geçersiz URL.");
            setContent(null);
            setEmptyMessage(null);
            setIsLoading(false);
            return;
        }

        const cacheKey = `ders_notlari_${courseId}_${unitId}_${topicId}`;
        const cached = getCachedData<TopicContent>(cacheKey);

        setError(null);
        setEmptyMessage(null);
        setCourseTitle('');
        setUnitTitle('');
        setTopicTitle('');
        setNavUnits([]);
        setTopicHasFlow(false);

        if (cached) {
            setContent(cached);
            if (cached.courseName) setCourseTitle(cached.courseName);
            setIsLoading(false);
        } else {
            setContent(null);
            setIsLoading(true);
        }

        try {
            let courseData: any = null;
            let unitData: any = null;
            let topicData: any = null;
            let sortedTopics: any[] = [];
            let topicTitle = '';
            let topicFlowFlag = false;
            let builtNavUnits: NavUnit[] = [];

            try {
                const manifestRes = await fetchCurriculumFresh('/curriculum/manifest.json');
                if (!isCurrent()) return;
                if (manifestRes.ok) {
                    const manifest = await manifestRes.json();
                    if (!isCurrent()) return;
                    for (const g of manifest.classGroups || []) {
                        for (const c of g.courses || []) {
                            if (c.id === courseId) {
                                courseData = c;
                                const sortedUnits = sortByTitle<any>(c.units || []);
                                builtNavUnits = sortedUnits.map((un: any) => ({
                                    id: un.id,
                                    title: un.title || 'Ünite',
                                    hasUnitOzet: Boolean(un.hasUnitOzet),
                                    topics: sortByTitle<any>(un.topics || []).map((top: any) => ({
                                        id: top.id,
                                        title: top.title || 'Konu',
                                        unitId: un.id,
                                        unitTitle: un.title || 'Ünite',
                                        hasOzetContent: Boolean(top.hasOzetContent),
                                        hasYazilacaklarContent: Boolean(top.hasYazilacaklarContent),
                                        hasFlowContent: Boolean(top.hasFlowContent),
                                    })),
                                }));
                                const u = (c.units || []).find((un: any) => un.id === unitId);
                                if (u) {
                                    unitData = u;
                                    sortedTopics = sortByTitle<any>(u.topics || []);
                                    const t = (u.topics || []).find((top: any) => top.id === topicId);
                                    if (t) {
                                        topicTitle = t.title || '';
                                        topicData = t;
                                        topicFlowFlag = Boolean(t.hasFlowContent);
                                    }
                                }
                            }
                        }
                    }
                }
            } catch (e) {}

            if (!isCurrent()) return;

            if (!courseData && courseId) {
                try {
                    const courseSnap = await getDoc(doc(db, 'courses', courseId));
                    if (!isCurrent()) return;
                    if (courseSnap.exists()) {
                        courseData = { id: courseSnap.id, ...courseSnap.data() };
                    }
                } catch (e) {}
            }

            if (courseData?.title) setCourseTitle(courseData.title);
            if (unitData?.title) setUnitTitle(unitData.title);
            if (topicTitle) setTopicTitle(topicTitle);
            if (topicData) setTopicHasFlow(topicFlowFlag);
            setNavUnits(builtNavUnits);

            if (topicId === 'unit-summary') {
                if (cached) return;

                if (sortedTopics.length === 0) {
                    try {
                        const unitRef = doc(db, 'courses', courseId, 'units', unitId);
                        const unitSnap = await getDoc(unitRef);
                        if (!isCurrent()) return;
                        if (unitSnap.exists()) {
                            unitData = { id: unitSnap.id, ...unitSnap.data() } as any;
                            if (unitData?.title) setUnitTitle(unitData.title);
                            const topicsSnap = await getDocs(query(collection(db, 'courses', courseId, 'units', unitId, 'topics')));
                            if (!isCurrent()) return;
                            sortedTopics = topicsSnap.docs
                                .map(d => ({ id: d.id, ...d.data() as any }))
                                .sort((a, b) => (a.title || '').localeCompare(b.title || '', 'tr', { numeric: true }));
                        }
                    } catch (e) {}
                }

                let allDefinitions: { concept: string; definition: string }[] = [];
                let allNotes: string[] = [];

                for (const tData of sortedTopics) {
                    const tTitle = tData.title || 'Konu';

                    const defs = await getAllDefinitionsForTopic(tData.id, tData);
                    if (!isCurrent()) return;
                    if (defs.length > 0) {
                        allDefinitions.push({ concept: '[BAŞLIK]', definition: tTitle });
                        allDefinitions = [...allDefinitions, ...defs];
                    }

                    const tNotes = await getAllNotesForTopic(tData.id, tData);
                    if (!isCurrent()) return;
                    if (tNotes.length > 0) {
                        allNotes.push(`[BAŞLIK] ${tTitle.toUpperCase()}`);
                        allNotes = [...allNotes, ...tNotes];
                    }
                }

                let unitHtmlContent = unitData?.htmlContent || '';
                if (!unitHtmlContent) {
                    try {
                        const ozRes = await fetchCurriculumFresh(`/curriculum/ozetler/${unitId}.html`);
                        if (!isCurrent()) return;
                        if (ozRes.ok) unitHtmlContent = await ozRes.text();
                    } catch (e) {}
                }

                if (!isCurrent()) return;

                if (allDefinitions.length === 0 && allNotes.length === 0 && !unitHtmlContent) {
                    setEmptyMessage('Bu ünite için henüz özet veya ders notu eklenmemiş.');
                    return;
                }

                const unitContent: TopicContent = {
                    title: `${unitData?.title || 'Ünite'} Özeti`,
                    courseName: courseData?.title || 'Ders',
                    conceptDefinitions: allDefinitions,
                    notes: allNotes,
                    htmlContent: unitHtmlContent
                };
                setCachedData(cacheKey, unitContent, 30 * 1000);
                setContent(unitContent);
            } else {
                const liveStudio = await getLiveTopicYazilacaklarAction({ courseId, unitId, topicId }).catch(() => null);
                if (!isCurrent()) return;

                if (!topicTitle && liveStudio?.title) {
                    topicTitle = liveStudio.title;
                }
                if (!topicTitle) {
                    try {
                        const topicRef = doc(db, 'courses', courseId, 'units', unitId, 'topics', topicId);
                        const topicSnap = await getDoc(topicRef);
                        if (!isCurrent()) return;
                        if (topicSnap.exists()) {
                            const liveTopic = topicSnap.data() as any;
                            topicData = { id: topicSnap.id, ...liveTopic };
                            topicTitle = topicData?.title || '';
                            if (liveTopic?.hasFlowContent) setTopicHasFlow(true);
                        }
                    } catch (e) {}
                }
                if (topicTitle) setTopicTitle(topicTitle);

                const isLiveAuthoritative = Boolean(liveStudio?.success && liveStudio.source === 'live');
                let definitions = (liveStudio?.success && liveStudio.conceptDefinitions.length > 0)
                    ? liveStudio.conceptDefinitions.filter(cd => cd.concept && cd.definition)
                    : [];
                let notes = (liveStudio?.success && liveStudio.notes.length > 0)
                    ? liveStudio.notes
                    : [];
                let htmlContent = (liveStudio?.success && liveStudio.htmlContent)
                    ? liveStudio.htmlContent
                    : '';

                if (definitions.length === 0 && !isLiveAuthoritative) {
                    definitions = await getAllDefinitionsForTopic(topicId, topicData);
                    if (!isCurrent()) return;
                }
                if (notes.length === 0 && !isLiveAuthoritative) {
                    notes = await getAllNotesForTopic(topicId, topicData);
                    if (!isCurrent()) return;
                }
                if (!htmlContent) {
                    htmlContent = await getHtmlContentForTopic(topicId, topicData);
                    if (!isCurrent()) return;
                }

                if (!topicTitle) topicTitle = 'Ders Notu';
                if (!topicTitle) setTopicTitle('Ders Notu');

                if (definitions.length === 0 && notes.length === 0 && !htmlContent) {
                    if (!cached) {
                        setEmptyMessage('Bu konu için henüz özet veya ders notu eklenmemiş.');
                        return;
                    }
                    return;
                }

                const topicContent: TopicContent = {
                    title: topicTitle,
                    courseName: courseData?.title || 'Ders',
                    conceptDefinitions: definitions,
                    notes: notes,
                    htmlContent: htmlContent
                };
                setCachedData(cacheKey, topicContent);
                setContent(topicContent);
            }

        } catch (e: any) {
            if (!isCurrent()) return;
            if (!cached) {
                setError(e?.message || 'İçerik alınırken bir hata oluştu.');
            }
        } finally {
            if (isCurrent()) setIsLoading(false);
        }
    }, [topicId, courseId, unitId]);

    useEffect(() => {
        fetchContent();
    }, [fetchContent]);

    /* ── Son açılan içeriği kaydet (kaldığın yerden devam et) ── */
    useEffect(() => {
        if (!content || !courseId || !unitId || !topicId) return;

        const href = isUnitSummary
            ? `/student/ders-notlari/${courseId}/${unitId}/unit-summary`
            : `/student/ders-notlari/${courseId}/${unitId}/${topicId}`;
        const rawCourseName = courseTitle || content.courseName || 'Ders';
        const rawUnitTitle = unitTitle || (isUnitSummary ? content.title.replace(/\s*Özeti\s*$/i, '') : '');
        const title = isUnitSummary
            ? `${rawUnitTitle || 'Ünite'} · Ünite Özeti`
            : (content.title || topicTitle || 'Ders Notu');

        const recordKey = `${uid || 'guest'}|${href}|${title}`;
        if (lastRecordedRef.current === recordKey) return;
        lastRecordedRef.current = recordKey;

        const nextState = recordLastOpenedTopic(uid, {
            href,
            title,
            courseId,
            courseShort: getCourseDisplayInfo(rawCourseName).short || rawCourseName,
            unitId,
            unitTitle: rawUnitTitle || undefined,
            topicId: isUnitSummary ? undefined : topicId,
        });
        setStudyState(nextState);
    }, [content, courseId, unitId, topicId, isUnitSummary, uid, courseTitle, unitTitle, topicTitle]);

    /* ── Önceki / sonraki konu gezinmesi ── */
    const topicNavigation = useMemo(() => {
        if (isUnitSummary) return { prev: null as NavTopic | null, next: null as NavTopic | null };
        const allTopics = navUnits.flatMap(u => u.topics);
        let idx = allTopics.findIndex(t => t.id === topicId && t.unitId === unitId);
        if (idx < 0) idx = allTopics.findIndex(t => t.id === topicId);
        const current = idx >= 0 ? allTopics[idx] : null;
        const readyTopics = allTopics.filter(
            t =>
                t === current ||
                t.hasOzetContent ||
                t.hasYazilacaklarContent ||
                t.hasFlowContent
        );
        const readyIdx = current ? readyTopics.indexOf(current) : -1;
        return {
            prev: readyIdx > 0 ? readyTopics[readyIdx - 1] : null,
            next:
                readyIdx >= 0 && readyIdx < readyTopics.length - 1
                    ? readyTopics[readyIdx + 1]
                    : null,
        };
    }, [navUnits, isUnitSummary, topicId, unitId]);

    const summaryNavigation = useMemo(() => {
        if (!isUnitSummary) return { prev: null as NavUnit | null, next: null as NavUnit | null };
        const summaries = navUnits.filter(u => u.hasUnitOzet || u.id === unitId);
        const idx = summaries.findIndex(u => u.id === unitId);
        if (idx < 0) return { prev: null, next: null };
        return {
            prev: idx > 0 ? summaries[idx - 1] : null,
            next: idx < summaries.length - 1 ? summaries[idx + 1] : null,
        };
    }, [navUnits, isUnitSummary, unitId]);

    const isRead = !isUnitSummary && Boolean(topicId) && studyState.readTopicIds.includes(topicId);
    const isFavorite = !isUnitSummary && Boolean(topicId) && studyState.favoriteTopicIds.includes(topicId);

    const handleToggleRead = () => {
        if (isUnitSummary || !topicId) return;
        setStudyState(toggleTopicRead(uid, topicId));
    };

    const handleToggleFavorite = () => {
        if (isUnitSummary || !topicId) return;
        setStudyState(toggleTopicFavorite(uid, topicId));
    };

    const displayTitle = content?.title
        || (isUnitSummary
            ? (unitTitle ? `${unitTitle} Özeti` : 'Ünite Özeti')
            : (topicTitle || 'Ders Notu'));
    const rawCourseName = courseTitle || content?.courseName || '';
    const courseDisplay = getCourseDisplayInfo(rawCourseName);
    const courseShortLabel = courseDisplay.short || rawCourseName || 'Ders';
    const courseFullLabel = courseDisplay.full || rawCourseName || 'Ders';
    const interactiveLessonHref =
        !isUnitSummary && courseId && unitId && topicId
            ? `/student/ders/${courseId}/${unitId}?topicId=${topicId}`
            : null;
    const showInteractiveLink = Boolean(interactiveLessonHref && topicHasFlow);

    if (isLoading) {
        return (
            <div className="min-h-[100dvh] bg-[#f2f7ff] flex flex-col items-center justify-center gap-4">
                <Loader2 className="h-10 w-10 animate-spin text-indigo-500"/>
                <p className="text-slate-500 font-bold animate-pulse">İçerik Yükleniyor...</p>
            </div>
        );
    }

    const hasAnyLoadedContent = Boolean(
        content &&
            (content.htmlContent ||
                content.conceptDefinitions.length > 0 ||
                content.notes.length > 0)
    );

    if (error || emptyMessage || !content || !hasAnyLoadedContent) {
        const isError = Boolean(error);
        const message = error || emptyMessage || 'Bu içerik bulunamadı.';
        return (
            <div className="min-h-[100dvh] w-full bg-gradient-to-b from-[#eff6ff] via-[#f7faff] to-[#eef2ff] flex flex-col items-center justify-center p-4 sm:p-8">
                <div className="w-full max-w-lg space-y-3">
                    <Link
                        href={safeBackUrl}
                        className="inline-flex items-center gap-2 text-xs sm:text-sm font-extrabold text-slate-600 hover:text-indigo-700 px-1.5 py-1 rounded-lg hover:bg-white/70 transition-colors"
                    >
                        <ArrowLeft className="h-4 w-4" />
                        Ders Notlarına Dön
                    </Link>

                    <div
                        className={cn(
                            "bg-white p-6 sm:p-8 rounded-3xl border-2 border-b-[4px] text-center shadow-sm",
                            isError
                                ? "border-rose-200 border-b-rose-300"
                                : "border-amber-200 border-b-amber-300"
                        )}
                    >
                        <div
                            className={cn(
                                "w-14 h-14 mx-auto mb-4 rounded-2xl border-2 flex items-center justify-center",
                                isError
                                    ? "bg-rose-50 border-rose-200 text-rose-500"
                                    : "bg-amber-50 border-amber-200 text-amber-500"
                            )}
                        >
                            {isError ? <TriangleAlert className="h-7 w-7" /> : <Clock className="h-7 w-7" />}
                        </div>

                        {(unitTitle || topicTitle || rawCourseName) && (
                            <p className="text-[11px] font-extrabold uppercase tracking-wider text-slate-400 mb-1 truncate">
                                {[unitTitle || rawCourseName, !isUnitSummary ? topicTitle : '']
                                    .filter(Boolean)
                                    .join(' · ')}
                            </p>
                        )}

                        <h1 className="font-headline font-black text-slate-900 text-base sm:text-lg mb-2 break-words">
                            {isError ? 'İçerik açılamadı' : 'İçerik hazırlanıyor'}
                        </h1>
                        <p className={cn("font-bold text-sm break-words", isError ? "text-rose-600" : "text-amber-700")}>
                            {message}
                        </p>
                        <p className="text-xs font-semibold text-slate-500 mt-2 leading-relaxed">
                            {isError
                                ? 'Bağlantıyı kontrol edip tekrar deneyebilir veya ders notlarına dönebilirsin.'
                                : 'Bu içerik eklendiğinde burada görünecek. Bu sırada diğer konulara göz atabilirsin.'}
                        </p>

                        <div className="mt-5 flex flex-col sm:flex-row gap-2">
                            <Button
                                asChild
                                className="bg-indigo-600 hover:bg-indigo-500 text-white font-extrabold rounded-2xl w-full h-11"
                            >
                                <Link href={safeBackUrl}>
                                    <ArrowLeft className="mr-2 h-4 w-4"/> Ders Notlarına Dön
                                </Link>
                            </Button>
                            {isError && (
                                <Button
                                    type="button"
                                    variant="outline"
                                    onClick={() => fetchContent()}
                                    className="border-2 border-slate-200 border-b-[3px] border-b-slate-300 text-slate-700 hover:bg-slate-50 font-extrabold rounded-2xl w-full h-11"
                                >
                                    Tekrar Dene
                                </Button>
                            )}
                        </div>
                    </div>
                </div>
            </div>
        );
    }

    const hasKavramlar = content.conceptDefinitions.length > 0;
    const hasNotlar = content.notes.length > 0;
    const hasOzet = !!content.htmlContent;

    const defaultTab = hasOzet ? 'ozet' : (hasKavramlar ? 'kavramlar' : 'notlar');

    return (
        <div
            ref={mainContentRef}
            className={cn(
                "w-full min-h-[100dvh] bg-gradient-to-b from-[#eff6ff] via-[#f7faff] to-[#eef2ff] text-slate-900 flex flex-col relative overflow-x-clip transition-all",
                !isFullscreen ? "pb-28 md:pb-8" : "pb-0"
            )}
        >
            <div className={cn(
                "sticky top-0 z-30 w-full border-b border-slate-200/80 bg-white/85 backdrop-blur-xl transition-all shadow-sm",
                !isFullscreen && "pt-3 sm:pt-3.5"
            )}>
                 <div className="max-w-7xl mx-auto px-3 sm:px-6 pb-3 sm:pb-3.5">
                    <div className="flex items-center justify-between gap-2 sm:gap-4">
                        <div className="flex items-center gap-2 sm:gap-3 min-w-0 flex-1 overflow-hidden">
                            {!isFullscreen && (
                                <Button asChild size="sm" variant="outline" className="shrink-0 bg-white border-2 border-slate-200 border-b-[3px] border-b-slate-300 text-slate-700 hover:bg-slate-50 font-extrabold rounded-xl h-10 px-3 sm:px-4">
                                    <Link href={safeBackUrl} className="flex items-center gap-1.5">
                                        <ArrowLeft className="h-4 w-4 stroke-[2.5px]"/>
                                        <span className="hidden sm:inline">Geri</span>
                                    </Link>
                                </Button>
                            )}
                            <h1 className="text-sm sm:text-lg md:text-xl font-headline font-black text-slate-900 truncate tracking-tight min-w-0">
                                {displayTitle}
                            </h1>
                        </div>
                        <div className="flex items-center gap-1.5 sm:gap-2 shrink-0">
                            {!isUnitSummary && content && (
                                <>
                                    <button
                                        type="button"
                                        onClick={handleToggleFavorite}
                                        aria-label={isFavorite ? 'Favorilerden çıkar' : 'Favorilere ekle'}
                                        aria-pressed={isFavorite}
                                        title={isFavorite ? 'Favorilerden çıkar' : 'Favorilere ekle'}
                                        className={cn(
                                            "h-10 w-10 rounded-xl border-2 flex items-center justify-center transition-all active:translate-y-[1px]",
                                            isFavorite
                                                ? "bg-amber-50 border-amber-300 text-amber-500"
                                                : "bg-white border-slate-200 text-slate-500 hover:border-amber-300 hover:text-amber-500"
                                        )}
                                    >
                                        <Star className={cn("h-4 w-4 sm:h-5 sm:w-5", isFavorite && "fill-amber-400")} />
                                    </button>
                                    <button
                                        type="button"
                                        onClick={handleToggleRead}
                                        aria-label={isRead ? 'Okunmadı olarak işaretle' : 'Okudum olarak işaretle'}
                                        aria-pressed={isRead}
                                        title={isRead ? 'Okunmadı olarak işaretle' : 'Okudum olarak işaretle'}
                                        className={cn(
                                            "h-10 w-10 sm:w-auto sm:px-3 rounded-xl border-2 flex items-center justify-center gap-1.5 font-extrabold text-xs transition-all active:translate-y-[1px]",
                                            isRead
                                                ? "bg-emerald-500 border-emerald-500 text-white"
                                                : "bg-white border-slate-200 text-slate-600 hover:border-emerald-300 hover:text-emerald-600"
                                        )}
                                    >
                                        {isRead ? <CheckCircle2 className="h-4 w-4" /> : <Circle className="h-4 w-4" />}
                                        <span className="hidden sm:inline">{isRead ? 'Okundu' : 'Okudum'}</span>
                                    </button>
                                </>
                            )}
                            <div className="[&_button]:!bg-white [&_button]:!text-slate-700 [&_button]:!border-2 [&_button]:!border-slate-200 [&_button]:!h-10 [&_button]:!w-10 [&_button]:!rounded-xl [&_button:hover]:!bg-slate-50">
                                <FullscreenToggle elementRef={mainContentRef} />
                            </div>
                        </div>
                    </div>
                 </div>
            </div>

            <main className={cn(
                "flex-grow flex flex-col min-h-0 relative z-10 transition-all duration-300 w-full",
                !isFullscreen ? "max-w-7xl mx-auto px-3 sm:px-6 pt-4 sm:pt-5" : "p-0"
            )}>
                {!isFullscreen && (
                    <section className="w-full mb-3 sm:mb-4 rounded-2xl bg-white/90 border-2 border-slate-200/90 border-b-[4px] border-b-slate-300/70 px-3 py-2.5 sm:px-4 shadow-sm flex flex-wrap items-center justify-between gap-2">
                        <nav
                            aria-label="Sayfa yolu"
                            className="flex items-center flex-wrap gap-1 min-w-0 text-[11px] sm:text-xs font-bold text-slate-500"
                        >
                            <Link
                                href="/student/ders-notlari"
                                className="inline-flex items-center gap-1 hover:text-indigo-700 transition-colors shrink-0"
                            >
                                <Home className="w-3.5 h-3.5" />
                                <span>Ders Notları</span>
                            </Link>
                            {(courseShortLabel || courseTitle) && (
                                <>
                                    <ChevronRight className="w-3.5 h-3.5 text-slate-300 shrink-0" />
                                    <Link
                                        href={`/student/ders-notlari?course=${encodeURIComponent(courseId)}`}
                                        title={courseFullLabel}
                                        className="hover:text-indigo-700 transition-colors truncate max-w-[140px] sm:max-w-[220px]"
                                    >
                                        {courseShortLabel}
                                    </Link>
                                </>
                            )}
                            {unitTitle && (
                                <>
                                    <ChevronRight className="w-3.5 h-3.5 text-slate-300 shrink-0" />
                                    <Link
                                        href={`/student/ders-notlari?course=${encodeURIComponent(courseId)}&unit=${encodeURIComponent(unitId)}`}
                                        title={unitTitle}
                                        className="hover:text-indigo-700 transition-colors truncate max-w-[140px] sm:max-w-[240px]"
                                    >
                                        {unitTitle}
                                    </Link>
                                </>
                            )}
                            {!isUnitSummary && (content.title || topicTitle) && (
                                <>
                                    <ChevronRight className="w-3.5 h-3.5 text-slate-300 shrink-0" />
                                    <span
                                        aria-current="page"
                                        className="text-slate-800 font-extrabold truncate max-w-[150px] sm:max-w-[280px]"
                                    >
                                        {content.title || topicTitle}
                                    </span>
                                </>
                            )}
                        </nav>

                        <div className="flex items-center gap-1.5 flex-wrap">
                            {showInteractiveLink && interactiveLessonHref && (
                                <Link
                                    href={interactiveLessonHref}
                                    className="inline-flex items-center gap-1.5 h-8 px-3 rounded-xl bg-violet-50 border-2 border-violet-200 text-violet-700 hover:bg-violet-100 text-[11px] font-extrabold transition-colors active:translate-y-[1px]"
                                >
                                    <PlayCircle className="w-3.5 h-3.5" />
                                    İnteraktif Ders
                                </Link>
                            )}
                            {!isUnitSummary && (
                                <>
                                    {isRead && (
                                        <span className="hidden sm:inline-flex items-center gap-1 h-8 px-2.5 rounded-xl bg-emerald-50 border border-emerald-200 text-emerald-700 text-[10px] font-extrabold">
                                            <CheckCircle2 className="w-3 h-3" />
                                            Okundu
                                        </span>
                                    )}
                                    {isFavorite && (
                                        <span className="hidden sm:inline-flex items-center gap-1 h-8 px-2.5 rounded-xl bg-amber-50 border border-amber-200 text-amber-700 text-[10px] font-extrabold">
                                            <Star className="w-3 h-3 fill-amber-400" />
                                            Favori
                                        </span>
                                    )}
                                </>
                            )}
                        </div>
                    </section>
                )}

                <Tabs
                    key={`${courseId}_${unitId}_${topicId}_${defaultTab}`}
                    defaultValue={defaultTab}
                    className="w-full h-full flex flex-col items-center"
                >
                    <div className="flex justify-center mb-4 sm:mb-5 w-full">
                        <TabsList className="flex flex-wrap w-full max-w-2xl bg-white border-2 border-slate-200/90 p-1.5 rounded-2xl sm:rounded-full h-auto min-h-[3.25rem] sm:min-h-[3.75rem] shadow-sm gap-1">
                            {hasOzet && (
                                <TabsTrigger value="ozet" className="flex-1 rounded-full text-xs sm:text-sm md:text-base font-extrabold data-[state=active]:bg-gradient-to-r data-[state=active]:from-sky-500 data-[state=active]:to-cyan-500 data-[state=active]:text-white text-slate-500 transition-all min-h-[2.6rem] sm:min-h-[2.9rem] px-2.5 sm:px-4">
                                    <LayoutTemplate className="w-4 h-4 mr-1.5 shrink-0" />
                                    <span>Özet</span>
                                </TabsTrigger>
                            )}
                            {hasKavramlar && (
                                <TabsTrigger value="kavramlar" className="flex-1 rounded-full text-xs sm:text-sm md:text-base font-extrabold data-[state=active]:bg-gradient-to-r data-[state=active]:from-indigo-500 data-[state=active]:to-violet-600 data-[state=active]:text-white text-slate-500 transition-all min-h-[2.6rem] sm:min-h-[2.9rem] px-2.5 sm:px-4">
                                    <BookOpen className="w-4 h-4 mr-1.5 shrink-0" />
                                    <span>Kavramlar</span>
                                </TabsTrigger>
                            )}
                            {hasNotlar && (
                                <TabsTrigger value="notlar" className="flex-1 rounded-full text-xs sm:text-sm md:text-base font-extrabold data-[state=active]:bg-gradient-to-r data-[state=active]:from-amber-400 data-[state=active]:to-orange-500 data-[state=active]:text-white text-slate-500 transition-all min-h-[2.6rem] sm:min-h-[2.9rem] px-2.5 sm:px-4">
                                    <StickyNote className="w-4 h-4 mr-1.5 shrink-0" />
                                    <span>Notlar</span>
                                </TabsTrigger>
                            )}
                        </TabsList>
                    </div>

                    {hasOzet && (
                        <TabsContent value="ozet" className="w-full mt-0 h-full flex-grow flex flex-col data-[state=inactive]:hidden animate-in fade-in zoom-in-95 duration-300 focus:outline-none">
                            {(() => {
                                const structuredOzet = parseStructuredSummary(content.htmlContent);
                                if (structuredOzet) {
                                    return (
                                        <div
                                            ref={ozetContainerRef}
                                            className={cn(
                                                "flex flex-col flex-grow transition-all duration-300",
                                                isFullscreen ? "fixed inset-0 z-[100] bg-[#f2f7ff] p-3 sm:p-5 overflow-y-auto" : "w-full pb-8"
                                            )}
                                        >
                                            <StructuredSummaryViewer
                                                summary={structuredOzet}
                                                showToolbar={true}
                                                enablePrintPortal={true}
                                            />
                                        </div>
                                    );
                                }
                                return (
                                    <div
                                        ref={ozetContainerRef}
                                        className={cn(
                                            "flex flex-col flex-grow transition-all duration-300",
                                            isFullscreen ? "fixed inset-0 z-[100] bg-[#f2f7ff] p-3 sm:p-4" : "w-full"
                                        )}
                                    >
                                        <div className={cn("flex flex-wrap items-center justify-between gap-2 mb-2.5 w-full mx-auto px-0.5 sm:px-1", !isFullscreen ? "sm:max-w-[98%]" : "")}>
                                            <div className="text-sky-700 font-extrabold text-xs sm:text-sm flex items-center">
                                                <LayoutTemplate className="w-4 h-4 mr-1.5 shrink-0 text-sky-500" />
                                                Etkileşimli Özet
                                            </div>
                                            <div className="flex items-center gap-2">
                                                <div className="flex items-center bg-white rounded-xl p-1 border-2 border-slate-200 shadow-sm">
                                                    <Button variant="ghost" size="icon" aria-label="Küçült" onClick={() => setZoomLevel(z => Math.max(0.6, Number((z - 0.1).toFixed(1))))} className="h-8 w-8 text-slate-700 hover:bg-slate-100 rounded-lg"><Minus className="h-4 w-4"/></Button>
                                                    <button type="button" onClick={() => setZoomLevel(1)} title="Yakınlaştırmayı sıfırla" className="text-[11px] font-extrabold text-slate-600 hover:text-sky-600 px-1.5 tabular-nums min-w-[2.75rem] text-center">{Math.round(zoomLevel * 100)}%</button>
                                                    <Button variant="ghost" size="icon" aria-label="Büyüt" onClick={() => setZoomLevel(z => Math.min(2.2, Number((z + 0.1).toFixed(1))))} className="h-8 w-8 text-slate-700 hover:bg-slate-100 rounded-lg"><Plus className="h-4 w-4"/></Button>
                                                </div>
                                                <div className="[&_button]:!bg-sky-500 [&_button]:!text-white [&_button]:!border-2 [&_button]:!border-sky-600 [&_button]:!h-10 [&_button]:!px-3 [&_button]:!w-auto [&_button]:!rounded-xl [&_button:hover]:!bg-sky-600 shadow-sm">
                                                    <FullscreenToggle elementRef={ozetContainerRef} />
                                                </div>
                                            </div>
                                        </div>
                                        <div className={cn(
                                            "mx-auto flex-grow flex flex-col bg-white overflow-hidden",
                                            !isFullscreen ? "w-full sm:max-w-[98%] rounded-2xl sm:rounded-3xl border-2 border-slate-200 border-b-[5px] border-b-slate-300 shadow-md mb-6 sm:mb-10 min-h-[70dvh] sm:min-h-[75vh]" : "w-full h-full rounded-2xl border border-slate-200 shadow-none"
                                        )}>
                                            <iframe
                                                srcDoc={content.htmlContent + `<style>* { box-sizing: border-box !important; } html, body { max-width: 100% !important; width: 100% !important; overflow-x: hidden !important; margin: 0 !important; } body { zoom: ${zoomLevel}; transform-origin: top center; padding: 12px !important; font-family: sans-serif; overflow-wrap: break-word; } img, video, svg, canvas, iframe { max-width: 100% !important; height: auto !important; } table { display: block; overflow-x: auto; max-width: 100% !important; } @media (max-width: 639px) { [style*="width:"] { max-width: 100% !important; } h1 { font-size: clamp(1.15rem, 5.2vw, 1.75rem) !important; } h2 { font-size: clamp(1.05rem, 4.5vw, 1.45rem) !important; } } @media (min-width: 640px) { body { padding: 20px !important; } }</style>`}
                                                className="w-full h-full flex-grow border-0 bg-white"
                                                title={content.title}
                                                sandbox="allow-scripts allow-same-origin"
                                            />
                                        </div>
                                    </div>
                                );
                            })()}
                        </TabsContent>
                    )}

                    {hasKavramlar && (
                        <TabsContent value="kavramlar" className="w-full mt-0 flex-grow data-[state=inactive]:hidden animate-in fade-in zoom-in-95 duration-300 focus:outline-none">
                            <ConceptExplanationPlayer
                                title="Kavramlar ve Tanımları"
                                items={content.conceptDefinitions}
                                revealedSentencesCount={content.conceptDefinitions.length}
                                isFullscreen={isFullscreen}
                                presentationTheme="clean-light"
                            />
                        </TabsContent>
                    )}

                    {hasNotlar && (
                        <TabsContent value="notlar" className="w-full mt-0 flex-grow data-[state=inactive]:hidden animate-in fade-in zoom-in-95 duration-300 focus:outline-none">
                            <div className="w-full max-w-6xl mx-auto px-1 sm:px-2 mt-2 pb-8">
                                <div className="relative p-3.5 sm:p-4 rounded-2xl border-2 border-amber-200 border-b-[4px] border-b-amber-300 bg-gradient-to-r from-amber-50 to-orange-50 flex-shrink-0 mb-5 sm:mb-6 w-full text-center shadow-sm">
                                    <h2 className="font-headline font-black text-amber-900 text-lg sm:text-xl md:text-2xl uppercase tracking-wide">Önemli Notlar</h2>
                                </div>
                                <div className="grid grid-cols-1 md:grid-cols-2 gap-4 sm:gap-5 p-1">
                                    {content.notes.length > 0 ? (() => {
                                        let noteIndex = 1;
                                        return content.notes.map((note, index) => {
                                            if (note.startsWith('[BAŞLIK]')) {
                                                const title = note.replace('[BAŞLIK]', '').trim();
                                                return (
                                                    <div key={index} className="col-span-1 md:col-span-2 mt-5 mb-1 flex items-center gap-3 w-full min-w-0">
                                                        <div className="h-px bg-amber-200 flex-1" />
                                                        <h3 className="text-sm sm:text-base md:text-lg font-headline font-black text-amber-700 tracking-wider uppercase text-center px-2 break-words">{title}</h3>
                                                        <div className="h-px bg-amber-200 flex-1" />
                                                    </div>
                                                );
                                            }

                                            const cardStyles = [
                                                { bg: 'bg-white hover:bg-sky-50/40', border: 'border-sky-200 border-b-[4px] border-b-sky-300', circle: 'bg-gradient-to-br from-sky-400 to-blue-500' },
                                                { bg: 'bg-white hover:bg-rose-50/40', border: 'border-rose-200 border-b-[4px] border-b-rose-300', circle: 'bg-gradient-to-br from-rose-400 to-pink-500' },
                                                { bg: 'bg-white hover:bg-amber-50/40', border: 'border-amber-200 border-b-[4px] border-b-amber-300', circle: 'bg-gradient-to-br from-amber-400 to-orange-500' },
                                                { bg: 'bg-white hover:bg-emerald-50/40', border: 'border-emerald-200 border-b-[4px] border-b-emerald-300', circle: 'bg-gradient-to-br from-emerald-400 to-teal-500' },
                                                { bg: 'bg-white hover:bg-violet-50/40', border: 'border-violet-200 border-b-[4px] border-b-violet-300', circle: 'bg-gradient-to-br from-violet-400 to-purple-500' },
                                                { bg: 'bg-white hover:bg-indigo-50/40', border: 'border-indigo-200 border-b-[4px] border-b-indigo-300', circle: 'bg-gradient-to-br from-indigo-400 to-blue-500' },
                                            ];
                                            const style = cardStyles[(noteIndex - 1) % cardStyles.length];
                                            const currentNoteNum = noteIndex++;

                                            return (
                                                <div key={index} className={cn("flex items-start gap-3 sm:gap-4 p-4 sm:p-5 rounded-3xl border-2 shadow-sm transition-all duration-200 min-w-0", style.bg, style.border)}>
                                                    <div className={cn("flex-shrink-0 flex items-center justify-center w-10 h-10 sm:w-11 sm:h-11 rounded-2xl text-white font-black text-lg sm:text-xl shadow-sm mt-0.5", style.circle)}>
                                                        {currentNoteNum}
                                                    </div>
                                                    <p className="font-semibold text-slate-800 leading-relaxed pt-0.5 text-sm sm:text-base min-w-0 flex-1 break-words">
                                                        {note}
                                                    </p>
                                                </div>
                                            );
                                        });
                                    })() : (
                                        <div className="col-span-full flex items-center justify-center h-64 text-slate-500 font-semibold text-base sm:text-lg">
                                            Bu konu için not bulunamadı.
                                        </div>
                                    )}
                                </div>
                            </div>
                        </TabsContent>
                    )}
                </Tabs>

                {!isFullscreen && (
                    <div className="w-full pb-6 sm:pb-8 mt-2">
                        {!isUnitSummary && (topicNavigation.prev || topicNavigation.next) && (
                            <nav
                                aria-label="Konu gezinme"
                                className="grid grid-cols-1 sm:grid-cols-2 gap-2.5 sm:gap-3 max-w-4xl mx-auto w-full"
                            >
                                {topicNavigation.prev ? (
                                    <Link
                                        href={`/student/ders-notlari/${courseId}/${topicNavigation.prev.unitId}/${topicNavigation.prev.id}`}
                                        className="group flex items-center gap-3 p-3.5 rounded-2xl bg-white border-2 border-slate-200 border-b-[4px] border-b-slate-300 hover:border-indigo-300 hover:bg-indigo-50/30 shadow-sm transition-all active:translate-y-[1px] min-w-0"
                                    >
                                        <div className="w-10 h-10 rounded-xl bg-slate-100 border border-slate-200 text-slate-600 flex items-center justify-center shrink-0 group-hover:bg-indigo-500 group-hover:border-indigo-500 group-hover:text-white transition-colors">
                                            <ChevronLeft className="w-5 h-5" />
                                        </div>
                                        <div className="min-w-0">
                                            <span className="block text-[10px] font-extrabold uppercase tracking-wider text-slate-400">
                                                Önceki Konu
                                            </span>
                                            <span className="block text-xs sm:text-sm font-black text-slate-800 truncate">
                                                {topicNavigation.prev.title}
                                            </span>
                                            <span className="block text-[10px] font-bold text-slate-400 truncate">
                                                {topicNavigation.prev.unitTitle}
                                            </span>
                                        </div>
                                    </Link>
                                ) : (
                                    <div className="hidden sm:block" aria-hidden="true" />
                                )}

                                {topicNavigation.next && (
                                    <Link
                                        href={`/student/ders-notlari/${courseId}/${topicNavigation.next.unitId}/${topicNavigation.next.id}`}
                                        className="group flex items-center justify-between gap-3 p-3.5 rounded-2xl bg-white border-2 border-slate-200 border-b-[4px] border-b-slate-300 hover:border-indigo-300 hover:bg-indigo-50/30 shadow-sm transition-all active:translate-y-[1px] min-w-0"
                                    >
                                        <div className="min-w-0">
                                            <span className="block text-[10px] font-extrabold uppercase tracking-wider text-slate-400">
                                                Sonraki Konu
                                            </span>
                                            <span className="block text-xs sm:text-sm font-black text-slate-800 truncate">
                                                {topicNavigation.next.title}
                                            </span>
                                            <span className="block text-[10px] font-bold text-slate-400 truncate">
                                                {topicNavigation.next.unitTitle}
                                            </span>
                                        </div>
                                        <div className="w-10 h-10 rounded-xl bg-slate-100 border border-slate-200 text-slate-600 flex items-center justify-center shrink-0 group-hover:bg-indigo-500 group-hover:border-indigo-500 group-hover:text-white transition-colors">
                                            <ChevronRight className="w-5 h-5" />
                                        </div>
                                    </Link>
                                )}
                            </nav>
                        )}

                        {isUnitSummary && (summaryNavigation.prev || summaryNavigation.next) && (
                            <nav
                                aria-label="Ünite özeti gezinme"
                                className="grid grid-cols-1 sm:grid-cols-2 gap-2.5 sm:gap-3 max-w-4xl mx-auto w-full"
                            >
                                {summaryNavigation.prev ? (
                                    <Link
                                        href={`/student/ders-notlari/${courseId}/${summaryNavigation.prev.id}/unit-summary`}
                                        className="group flex items-center gap-3 p-3.5 rounded-2xl bg-white border-2 border-cyan-200 border-b-[4px] border-b-cyan-300 hover:bg-cyan-50/50 shadow-sm transition-all active:translate-y-[1px] min-w-0"
                                    >
                                        <div className="w-10 h-10 rounded-xl bg-cyan-50 border border-cyan-200 text-cyan-600 flex items-center justify-center shrink-0 group-hover:bg-cyan-500 group-hover:border-cyan-500 group-hover:text-white transition-colors">
                                            <ChevronLeft className="w-5 h-5" />
                                        </div>
                                        <div className="min-w-0">
                                            <span className="block text-[10px] font-extrabold uppercase tracking-wider text-cyan-600/80">
                                                Önceki Ünite Özeti
                                            </span>
                                            <span className="block text-xs sm:text-sm font-black text-slate-800 truncate">
                                                {summaryNavigation.prev.title} Özeti
                                            </span>
                                        </div>
                                    </Link>
                                ) : (
                                    <div className="hidden sm:block" aria-hidden="true" />
                                )}

                                {summaryNavigation.next && (
                                    <Link
                                        href={`/student/ders-notlari/${courseId}/${summaryNavigation.next.id}/unit-summary`}
                                        className="group flex items-center justify-between gap-3 p-3.5 rounded-2xl bg-white border-2 border-cyan-200 border-b-[4px] border-b-cyan-300 hover:bg-cyan-50/50 shadow-sm transition-all active:translate-y-[1px] min-w-0"
                                    >
                                        <div className="min-w-0">
                                            <span className="block text-[10px] font-extrabold uppercase tracking-wider text-cyan-600/80">
                                                Sonraki Ünite Özeti
                                            </span>
                                            <span className="block text-xs sm:text-sm font-black text-slate-800 truncate">
                                                {summaryNavigation.next.title} Özeti
                                            </span>
                                        </div>
                                        <div className="w-10 h-10 rounded-xl bg-cyan-50 border border-cyan-200 text-cyan-600 flex items-center justify-center shrink-0 group-hover:bg-cyan-500 group-hover:border-cyan-500 group-hover:text-white transition-colors">
                                            <ChevronRight className="w-5 h-5" />
                                        </div>
                                    </Link>
                                )}
                            </nav>
                        )}
                    </div>
                )}
            </main>
        </div>
    );
}

export default function Page() {
    return (
        <Suspense fallback={<div className="min-h-[100dvh] bg-[#f2f7ff] flex justify-center items-center"><Loader2 className="h-10 w-10 animate-spin text-indigo-500"/></div>}>
            <DersNotlariDisplayPage />
        </Suspense>
    )
}
