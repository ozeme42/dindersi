'use client';

import { Suspense, useEffect, useState, useRef } from 'react';
import { useParams } from 'next/navigation';
import { Loader2, ArrowLeft, LayoutTemplate, Plus, Minus } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { cn } from '@/lib/utils';
import { FullscreenToggle } from '@/components/fullscreen-toggle';
import Link from 'next/link';
import { getSingleOzet } from '../actions';

function OzetDisplayPage() {
    const params = useParams();
    const slug = params.slug as string[];
    const [courseId, unitId, topicId] = slug || [];

    const [content, setContent] = useState<{title: string, htmlContent: string, courseName: string} | null>(null);
    const [isLoading, setIsLoading] = useState(true);
    const [error, setError] = useState<string | null>(null);
    const mainContentRef = useRef<HTMLDivElement>(null);
    const [isFullscreen, setIsFullscreen] = useState(false);
    const [zoomLevel, setZoomLevel] = useState(1.0);

    const backUrl = `/student/ozetler`;

    useEffect(() => {
        const handleFullscreenChange = () => {
            setIsFullscreen(!!document.fullscreenElement);
        };
        document.addEventListener('fullscreenchange', handleFullscreenChange);
        return () => document.removeEventListener('fullscreenchange', handleFullscreenChange);
    }, []);

    useEffect(() => {
        if (!courseId || !unitId) {
            setError("Geçersiz URL.");
            setIsLoading(false);
            return;
        }

        const fetchData = async () => {
            setIsLoading(true);
            try {
                const res = await getSingleOzet(courseId, unitId, topicId);
                if (res.data) {
                    setContent(res.data);
                } else {
                    setError(res.error || "İçerik bulunamadı.");
                }
            } catch (e: any) {
                console.error(e);
                setError("Veri çekilirken bir hata oluştu.");
            } finally {
                setIsLoading(false);
            }
        };
        fetchData();
    }, [courseId, unitId, topicId]);

    if (isLoading) {
        return (
            <div className="min-h-[100dvh] bg-[#f2f7ff] flex justify-center items-center">
                <Loader2 className="h-10 w-10 animate-spin text-sky-500"/>
            </div>
        );
    }

    if (error || !content) {
        return (
            <div className="min-h-[100dvh] bg-[#f2f7ff] flex flex-col items-center justify-center p-4 sm:p-8 text-center">
                <div className="bg-white p-6 sm:p-8 rounded-3xl border-2 border-rose-200 border-b-[4px] border-b-rose-300 max-w-md w-full shadow-sm">
                    <p className="text-rose-600 mb-6 font-bold text-base sm:text-lg break-words">{error || "Bu içerik bulunamadı."}</p>
                    <Button asChild className="bg-sky-600 hover:bg-sky-500 text-white w-full font-extrabold rounded-2xl h-11">
                        <Link href={backUrl}><ArrowLeft className="mr-2 h-4 w-4"/> Geri Dön</Link>
                    </Button>
                </div>
            </div>
        )
    }

    return (
        <div
            ref={mainContentRef}
            className={cn(
                "w-full min-h-[100dvh] bg-gradient-to-b from-[#eff6ff] via-[#f7faff] to-[#eef2ff] text-slate-900 flex flex-col relative overflow-x-hidden transition-all",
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
                                {content?.title || 'Özet'}
                            </h1>
                        </div>
                        <div className="flex items-center gap-1.5 sm:gap-2 shrink-0">
                             <div className="flex items-center bg-white rounded-xl p-1 border-2 border-slate-200 shadow-sm">
                                <Button variant="ghost" size="icon" onClick={() => setZoomLevel(z => Math.max(0.5, z - 0.1))} className="h-8 w-8 text-slate-700 hover:bg-slate-100 rounded-lg"><Minus className="h-4 w-4"/></Button>
                                <span className="hidden sm:inline text-[10px] font-extrabold text-slate-500 w-10 text-center">ZOOM</span>
                                <Button variant="ghost" size="icon" onClick={() => setZoomLevel(z => Math.min(2.5, z + 0.1))} className="h-8 w-8 text-slate-700 hover:bg-slate-100 rounded-lg"><Plus className="h-4 w-4"/></Button>
                            </div>
                            <div className="[&_button]:!bg-sky-500 [&_button]:!text-white [&_button]:!border-2 [&_button]:!border-sky-600 [&_button]:!h-10 [&_button]:!w-10 [&_button]:!rounded-xl [&_button:hover]:!bg-sky-600">
                                <FullscreenToggle elementRef={mainContentRef} />
                            </div>
                        </div>
                    </div>
                 </div>
            </div>

            <div className={cn(
                "flex-grow flex flex-col min-h-0 relative z-10 transition-all duration-300 w-full",
                !isFullscreen ? "max-w-7xl mx-auto px-3 sm:px-6 pt-4 sm:pt-6" : "p-0"
            )}>
                <div className={cn(
                    "w-full transition-all duration-300 flex flex-col bg-white",
                    !isFullscreen ? "h-[72dvh] sm:h-[80vh] rounded-3xl border-2 border-slate-200 border-b-[5px] border-b-slate-300 shadow-md overflow-hidden" : "h-full rounded-none"
                )}>
                    {!isFullscreen && (
                        <div className="h-10 bg-slate-100 border-b border-slate-200 flex items-center px-3 sm:px-4 gap-2 shrink-0">
                            <div className="flex gap-1.5 sm:gap-2 shrink-0">
                                <div className="w-3 h-3 rounded-full bg-rose-400" />
                                <div className="w-3 h-3 rounded-full bg-amber-400" />
                                <div className="w-3 h-3 rounded-full bg-emerald-400" />
                            </div>
                            <div className="ml-2 sm:ml-4 flex-1 min-w-0 flex justify-center">
                                <div className="bg-white border border-slate-200 rounded-lg px-3 sm:px-6 py-1 text-xs text-slate-600 font-bold flex items-center gap-2 shadow-sm truncate">
                                    <LayoutTemplate className="w-3.5 h-3.5 text-sky-600 shrink-0" />
                                    <span className="truncate">Özet Modülü</span>
                                </div>
                            </div>
                        </div>
                    )}
                    <iframe
                        srcDoc={content.htmlContent + `<style>* { box-sizing: border-box !important; } html, body { max-width: 100% !important; width: 100% !important; overflow-x: hidden !important; margin: 0 !important; } body { zoom: ${zoomLevel}; transform-origin: top center; padding: 12px !important; font-family: sans-serif; overflow-wrap: break-word; } img, video, svg, canvas, iframe { max-width: 100% !important; height: auto !important; } table { display: block; overflow-x: auto; max-width: 100% !important; } @media (max-width: 639px) { [style*="width:"] { max-width: 100% !important; } h1 { font-size: clamp(1.15rem, 5.2vw, 1.75rem) !important; } h2 { font-size: clamp(1.05rem, 4.5vw, 1.45rem) !important; } } @media (min-width: 640px) { body { padding: 20px !important; } }</style>`}
                        className="w-full flex-grow border-0 bg-white"
                        title={content.title}
                        sandbox="allow-scripts allow-same-origin"
                    />
                </div>
            </div>
        </div>
    );
}

export default function Page() {
    return (
        <Suspense fallback={<div className="min-h-[100dvh] bg-[#f2f7ff] flex justify-center items-center"><Loader2 className="h-10 w-10 animate-spin text-sky-500"/></div>}>
            <OzetDisplayPage />
        </Suspense>
    );
}
