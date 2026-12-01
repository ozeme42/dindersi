'use client';

import { useState, useEffect, Suspense, useCallback, useRef } from 'react';
import { Button } from '@/components/ui/button';
import { Loader2, ArrowLeft, BookOpen, StickyNote, LayoutTemplate, Plus, Minus } from 'lucide-react';
import Link from 'next/link';
import { useParams } from 'next/navigation';
import { cn } from '@/lib/utils';
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { doc, getDoc, collection, query, where, getDocs } from 'firebase/firestore';
import { db } from '@/lib/firebase';
import { getCachedData, setCachedData } from '@/lib/lesson-cache';
import { ConceptExplanationPlayer } from '@/components/lesson-content-viewer';
import { FullscreenToggle } from '@/components/fullscreen-toggle';
import { getLiveTopicYazilacaklarAction } from '@/app/teacher/smartboard/yazilacaklar/actions';

async function getAllDefinitionsForTopic(topicId: string, topicData?: any): Promise<{ concept: string; definition: string }[]> {
    if (!topicId) return [];
    const cacheKey = `defs_all_v2_${topicId}`;
    const cached = getCachedData<{ concept: string; definition: string }[]>(cacheKey);
    if (cached && cached.length > 0) return cached;

    const defsMap = new Map<string, { concept: string; definition: string }>();

    const addDef = (concept?: string, definition?: string) => {
        const cleanConcept = (concept || '').replace(/<[^>]*>/g, '').trim();
        const cleanDef = (definition || '').replace(/<[^>]*>/g, '').trim();
        if (!cleanConcept || !cleanDef) return;
        const key = cleanConcept.toLocaleLowerCase('tr');
        if (!defsMap.has(key)) {
            defsMap.set(key, { concept: cleanConcept, definition: cleanDef });
        }
    };

    if (topicData) {
        if (Array.isArray(topicData.writingContent?.conceptDefinitions)) {
            topicData.writingContent.conceptDefinitions.forEach((d: any) => addDef(d.concept || d.term, d.definition));
        }
        if (Array.isArray(topicData.conceptDefinitions)) {
            topicData.conceptDefinitions.forEach((d: any) => addDef(d.concept || d.term, d.definition));
        }
    }

    try {
        const yRes = await fetch(`/curriculum/yazilacaklar/${topicId}.json`);
        if (yRes.ok) {
            const yData = await yRes.json();
            if (Array.isArray(yData.conceptDefinitions)) {
                yData.conceptDefinitions.forEach((d: any) => addDef(d.concept || d.term, d.definition));
            }
        }
    } catch (e) {}

    try {
        const actRes = await fetch(`/curriculum/activities/${topicId}.json`);
        if (actRes.ok) {
            const items = await actRes.json();
            (items || []).forEach((item: any) => {
                if (item.type === 'definition' || (item.content?.term && item.content?.definition)) {
                    addDef(item.content?.term || item.concept || item.term, item.content?.definition || item.definition);
                }
            });
        }
    } catch (e) {}

    try {
        const flowRes = await fetch(`/curriculum/flows/${topicId}.json?v=${Date.now()}`, { cache: 'no-cache' });
        if (flowRes.ok) {
            const steps = await flowRes.json();
            for (const step of steps || []) {
                if (step.type === 'conceptExplanation' && Array.isArray(step.items)) {
                    step.items.forEach((itm: any) => addDef(itm.concept || itm.term, itm.definition));
                } else if (step.type === 'notebookNote' && Array.isArray(step.conceptDefinitions)) {
                    step.conceptDefinitions.forEach((itm: any) => addDef(itm.concept || itm.term, itm.definition));
                }
            }
        }
    } catch (e) {}

    if (defsMap.size === 0) {
        try {
            const q = query(collection(db, "activityItems"), where("topicId", "==", topicId), where("type", "==", "definition"));
            const querySnapshot = await getDocs(q);
            querySnapshot.docs.forEach(doc => {
                const item = doc.data();
                addDef(item.content?.term || item.concept || item.term, item.content?.definition || item.definition);
            });
        } catch (error) {
            console.warn("Firestore activityItems okuma uyarısı:", error);
        }
    }

    const results = Array.from(defsMap.values());
    if (results.length > 0) {
        setCachedData(cacheKey, results);
    }
    return results;
}

async function getAllNotesForTopic(topicId: string, topicData?: any): Promise<string[]> {
    const notesSet = new Set<string>();

    if (topicData?.writingContent?.notes && Array.isArray(topicData.writingContent.notes)) {
        topicData.writingContent.notes.forEach((n: string) => {
            const trimmed = (n || '').trim();
            if (trimmed) notesSet.add(trimmed);
        });
    }

    if (notesSet.size === 0) {
        try {
            const yRes = await fetch(`/curriculum/yazilacaklar/${topicId}.json`);
            if (yRes.ok) {
                const yData = await yRes.json();
                if (Array.isArray(yData.notes)) {
                    yData.notes.forEach((n: string) => {
                        const trimmed = (n || '').trim();
                        if (trimmed) notesSet.add(trimmed);
                    });
                }
            }
        } catch (e) {}
    }

    if (notesSet.size === 0) {
        try {
            const flowRes = await fetch(`/curriculum/flows/${topicId}.json?v=${Date.now()}`, { cache: 'no-cache' });
            if (flowRes.ok) {
                const steps = await flowRes.json();
                for (const step of steps || []) {
                    if (step.type === 'content' && step.content) {
                        const trimmed = step.content.trim();
                        if (trimmed) notesSet.add(trimmed);
                    } else if (step.type === 'contentList' && Array.isArray(step.sentences)) {
                        step.sentences.forEach((s: string) => {
                            const trimmed = (s || '').trim();
                            if (trimmed) notesSet.add(trimmed);
                        });
                    } else if (step.type === 'notebookNote' && Array.isArray(step.notes)) {
                        step.notes.forEach((n: string) => {
                            const trimmed = (n || '').trim();
                            if (trimmed) notesSet.add(trimmed);
                        });
                    }
                }
            }
        } catch (e) {}
    }

    return Array.from(notesSet);
}

async function getHtmlContentForTopic(topicId: string, topicData?: any): Promise<string> {
    if (topicData?.htmlContent && typeof topicData.htmlContent === 'string' && topicData.htmlContent.trim()) {
        return topicData.htmlContent;
    }
    try {
        const ozRes = await fetch(`/curriculum/ozetler/${topicId}.html`);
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

function DersNotlariDisplayPage() {
    const params = useParams();
    const slug = params.slug as string[];
    const [courseId, unitId, topicId] = slug || [];

    const [content, setContent] = useState<TopicContent | null>(null);
    const [isLoading, setIsLoading] = useState(true);
    const [error, setError] = useState<string | null>(null);
    const mainContentRef = useRef<HTMLDivElement>(null);
    const ozetContainerRef = useRef<HTMLDivElement>(null);
    const [isFullscreen, setIsFullscreen] = useState(false);
    const [zoomLevel, setZoomLevel] = useState(1.0);

    const backUrl = `/student/ders-notlari`;

    useEffect(() => {
        const handleFullscreenChange = () => {
            setIsFullscreen(!!document.fullscreenElement);
        };
        document.addEventListener('fullscreenchange', handleFullscreenChange);
        return () => document.removeEventListener('fullscreenchange', handleFullscreenChange);
    }, []);

    const fetchContent = useCallback(async () => {
        if (!topicId || !courseId || !unitId) {
            setError("Geçersiz URL.");
            setIsLoading(false);
            return;
        }

        const cacheKey = `ders_notlari_${courseId}_${unitId}_${topicId}`;
        const cached = getCachedData<TopicContent>(cacheKey);
        if (cached) {
            setContent(cached);
            setIsLoading(false);
            if (topicId === 'unit-summary') return;
        } else {
            setIsLoading(true);
        }

        setError(null);
        try {
            let courseData: any = null;
            let unitData: any = null;
            let topicData: any = null;
            let sortedTopics: any[] = [];
            let topicTitle = '';

            try {
                const manifestRes = await fetch('/curriculum/manifest.json');
                if (manifestRes.ok) {
                    const manifest = await manifestRes.json();
                    for (const g of manifest.classGroups || []) {
                        for (const c of g.courses || []) {
                            if (c.id === courseId) {
                                courseData = c;
                                const u = (c.units || []).find((un: any) => un.id === unitId);
                                if (u) {
                                    unitData = u;
                                    sortedTopics = (u.topics || []).sort((a: any, b: any) => (a.title || '').localeCompare(b.title || '', 'tr', { numeric: true }));
                                    const t = (u.topics || []).find((top: any) => top.id === topicId);
                                    if (t) {
                                        topicTitle = t.title;
                                        topicData = t;
                                    }
                                }
                            }
                        }
                    }
                }
            } catch (e) {}

            if (!courseData && courseId) {
                try {
                    const courseSnap = await getDoc(doc(db, 'courses', courseId));
                    if (courseSnap.exists()) courseData = courseSnap.data();
                } catch (e) {}
            }

            if (topicId === 'unit-summary') {
                if (sortedTopics.length === 0) {
                    try {
                        const unitRef = doc(db, 'courses', courseId, 'units', unitId);
                        const unitSnap = await getDoc(unitRef);
                        if (unitSnap.exists()) {
                            unitData = unitSnap.data() as any;
                            const topicsSnap = await getDocs(query(collection(db, 'courses', courseId, 'units', unitId, 'topics')));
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
                    if (defs.length > 0) {
                        allDefinitions.push({ concept: '[BAŞLIK]', definition: tTitle });
                        allDefinitions = [...allDefinitions, ...defs];
                    }

                    const tNotes = await getAllNotesForTopic(tData.id, tData);
                    if (tNotes.length > 0) {
                        allNotes.push(`[BAŞLIK] ${tTitle.toUpperCase()}`);
                        allNotes = [...allNotes, ...tNotes];
                    }
                }

                let unitHtmlContent = unitData?.htmlContent || '';
                if (!unitHtmlContent) {
                    try {
                        const ozRes = await fetch(`/curriculum/ozetler/${unitId}.html`);
                        if (ozRes.ok) unitHtmlContent = await ozRes.text();
                    } catch (e) {}
                }

                const unitContent: TopicContent = {
                    title: `${unitData?.title || 'Ünite'} Özeti`,
                    courseName: courseData?.title || 'Ders',
                    conceptDefinitions: allDefinitions,
                    notes: allNotes,
                    htmlContent: unitHtmlContent
                };
                setCachedData(cacheKey, unitContent);
                setContent(unitContent);

            } else {
                const liveStudio = await getLiveTopicYazilacaklarAction({ courseId, unitId, topicId }).catch(() => null);
                if (!topicTitle && liveStudio?.title) {
                    topicTitle = liveStudio.title;
                }
                if (!topicTitle) {
                    try {
                        const topicRef = doc(db, 'courses', courseId, 'units', unitId, 'topics', topicId);
                        const topicSnap = await getDoc(topicRef);
                        if (topicSnap.exists()) {
                            topicData = topicSnap.data() as any;
                            topicTitle = topicData?.title || '';
                        }
                    } catch (e) {}
                }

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
                }
                if (notes.length === 0 && !isLiveAuthoritative) {
                    notes = await getAllNotesForTopic(topicId, topicData);
                }
                if (!htmlContent) {
                    htmlContent = await getHtmlContentForTopic(topicId, topicData);
                }

                if (!topicTitle) topicTitle = 'Ders Notu';

                if (definitions.length === 0 && notes.length === 0 && !htmlContent) {
                     if (!cached) {
                         throw new Error('Bu konu için henüz özet veya ders notu eklenmemiş.');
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
            if (!cached) {
                setError(e.message || 'İçerik alınırken bir hata oluştu.');
            }
        } finally {
            setIsLoading(false);
        }
    }, [topicId, courseId, unitId]);

    useEffect(() => {
        fetchContent();
    }, [fetchContent]);

    if (isLoading) {
        return (
            <div className="min-h-[100dvh] bg-[#f2f7ff] flex flex-col items-center justify-center gap-4">
                <Loader2 className="h-10 w-10 animate-spin text-indigo-500"/>
                <p className="text-slate-500 font-bold animate-pulse">İçerik Yükleniyor...</p>
            </div>
        );
    }

    if (error || !content) {
         return (
            <div className="min-h-[100dvh] bg-[#f2f7ff] flex flex-col items-center justify-center p-4 sm:p-8 text-center">
                <div className="bg-white p-6 sm:p-8 rounded-3xl border-2 border-rose-200 border-b-[4px] border-b-rose-300 max-w-md w-full shadow-sm">
                    <p className="text-rose-600 mb-6 font-bold text-base sm:text-lg break-words">{error || "Bu konu için içerik bulunmuyor."}</p>
                    <Button asChild className="bg-indigo-600 hover:bg-indigo-500 text-white font-extrabold rounded-2xl w-full h-11">
                        <Link href={backUrl}><ArrowLeft className="mr-2 h-4 w-4"/> Geri Dön</Link>
                    </Button>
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
                                    <Link href={backUrl} className="flex items-center gap-1.5">
                                        <ArrowLeft className="h-4 w-4 stroke-[2.5px]"/>
                                        <span className="hidden sm:inline">Geri</span>
                                    </Link>
                                </Button>
                            )}
                            <h1 className="text-sm sm:text-lg md:text-xl font-headline font-black text-slate-900 truncate tracking-tight min-w-0">
                                {content?.title || 'Ders Notu'}
                            </h1>
                        </div>
                        <div className="flex items-center gap-2 shrink-0">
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
                <Tabs defaultValue={defaultTab} className="w-full h-full flex flex-col items-center">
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
