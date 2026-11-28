'use client';

import { useState, useEffect, Suspense, useCallback, useRef } from 'react';
import { Button } from '@/components/ui/button';
import { Loader2, ArrowLeft, Download, Plus, Minus, BookOpen, StickyNote } from 'lucide-react';
import type { YazilacaklarContent } from '@/lib/types';
import Link from 'next/link';
import { useParams } from 'next/navigation';
import { cn } from '@/lib/utils';
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { FullscreenToggle } from '@/components/fullscreen-toggle';
import { getYazilacaklarContent } from '../actions';

function YazilacaklarDisplayPage() {
    const params = useParams();
    const slug = params.slug as string[];
    const [courseId, unitId, topicId] = slug || [];

    const [content, setContent] = useState<YazilacaklarContent | null>(null);
    const [topicTitle, setTopicTitle] = useState<string>('');
    const [isLoading, setIsLoading] = useState(true);
    const [error, setError] = useState<string | null>(null);
    const [isDownloading, setIsDownloading] = useState(false);
    const mainContentRef = useRef<HTMLDivElement>(null);
    const [isFullscreen, setIsFullscreen] = useState(false);
    const [fontSize, setFontSize] = useState(1);

    useEffect(() => {
        const handleFullscreenChange = () => {
            setIsFullscreen(!!document.fullscreenElement);
            if (!document.fullscreenElement) {
                setFontSize(1);
            }
        };
        document.addEventListener('fullscreenchange', handleFullscreenChange);
        return () => document.removeEventListener('fullscreenchange', handleFullscreenChange);
    }, []);

    const fetchContent = useCallback(async () => {
        if (!topicId || !courseId || !unitId) {
            setError("Eksik konu bilgisi.");
            setIsLoading(false);
            return;
        }
        setIsLoading(true);
        setError(null);
        try {
            const res = await getYazilacaklarContent(courseId, unitId, topicId);
            if (res.data) {
                setContent(res.data);
                if (res.title) {
                    setTopicTitle(res.title);
                }
            } else {
                throw new Error(res.error || 'İçerik bulunamadı.');
            }
        } catch (e: any) {
            setError(e.message || 'İçerik alınırken bir hata oluştu.');
        } finally {
            setIsLoading(false);
        }
    }, [topicId, courseId, unitId]);

    useEffect(() => {
        fetchContent();
    }, [fetchContent]);

    const handleDownloadPDF = async () => {
        if (!content || !topicTitle) return;
        setIsDownloading(true);

        try {
            const html2pdf = (await import('html2pdf.js')).default;
            const element = document.createElement('div');
            element.style.padding = '20px';
            element.style.fontFamily = 'Arial, sans-serif';
            element.style.color = '#000';

            let htmlContent = `<h1 style="color: #333; border-bottom: 2px solid #333; padding-bottom: 10px; margin-bottom: 20px;">${topicTitle}</h1>`;

            if (content.conceptDefinitions.length > 0) {
                htmlContent += `<h3 style="color: #0056b3; margin-top: 20px; background: #f0f0f0; padding: 8px;">Kavramlar ve Tanımları</h3>`;
                content.conceptDefinitions.forEach((item, i) => {
                    htmlContent += `<div style="margin-bottom: 12px; border-bottom: 1px solid #eee; padding-bottom: 8px;"><strong style="color: #000; font-size: 14px;">${i + 1}. ${item.concept}</strong><div style="color: #444; font-size: 12px; margin-top: 4px;">${item.definition}</div></div>`;
                });
            }

            if (content.notes.length > 0) {
                htmlContent += `<h3 style="color: #d97706; margin-top: 20px; background: #fff7ed; padding: 8px;">Önemli Notlar</h3>`;
                content.notes.forEach((note, i) => {
                    htmlContent += `<div style="margin-bottom: 10px; display: flex;"><span style="font-weight: bold; color: #d97706; margin-right: 10px;">${i + 1}.</span><div style="color: #333; font-size: 12px;">${note}</div></div>`;
                });
            }

            htmlContent += `<div style="margin-top: 40px; font-size: 10px; color: #999; text-align: center; border-top: 1px solid #eee; padding-top: 10px;">Bu döküman Değerler Oyunu platformundan oluşturulmuştur.</div>`;
            element.innerHTML = htmlContent;

            const opt: any = { margin: 10, filename: `${topicTitle.replace(/\s+/g, '_')}_Yazilacaklar.pdf`, image: { type: 'jpeg', quality: 0.98 }, html2canvas:  { scale: 2, useCORS: true }, jsPDF: { unit: 'mm', format: 'a4', orientation: 'portrait' } };
            await html2pdf().set(opt).from(element).save();

        } catch (err) {
            console.error("PDF Oluşturma Hatası:", err);
            alert("PDF oluşturulurken bir hata meydana geldi.");
        } finally {
            setIsDownloading(false);
        }
    };

    const backUrl = `/student/yazilacaklar`;

    const increaseFontSize = () => setFontSize(fs => Math.min(fs + 0.1, 2.5));
    const decreaseFontSize = () => setFontSize(fs => Math.max(0.8, fs - 0.1));

    if (isLoading) {
        return (
            <div className="min-h-[100dvh] bg-[#f2f7ff] flex flex-col items-center justify-center gap-4">
                <Loader2 className="h-10 w-10 animate-spin text-sky-500"/>
                <p className="text-slate-500 font-bold animate-pulse">İçerik Yükleniyor...</p>
            </div>
        );
    }

    if (error || !content) {
         return (
            <div className="min-h-[100dvh] bg-[#f2f7ff] flex flex-col items-center justify-center p-4 sm:p-8 text-center">
                <div className="bg-white p-6 sm:p-8 rounded-3xl border-2 border-rose-200 border-b-[4px] border-b-rose-300 max-w-md w-full shadow-sm">
                    <p className="text-rose-600 mb-6 font-bold text-base sm:text-lg break-words">{error || "Bu konu için içerik bulunmuyor."}</p>
                    <Button asChild className="bg-sky-600 hover:bg-sky-500 text-white w-full rounded-2xl h-11 font-extrabold">
                        <Link href={backUrl}><ArrowLeft className="mr-2 h-4 w-4"/> Geri Dön</Link>
                    </Button>
                </div>
            </div>
        );
    }

    const KavramlarContent = (
        <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-3 gap-3.5 sm:gap-4 pb-6">
            {content.conceptDefinitions.length > 0 ? content.conceptDefinitions.map((item, index) => (
                <div key={index} className="group relative bg-white border-2 border-sky-200/80 border-b-[4px] border-b-sky-300/80 rounded-3xl p-4 sm:p-5 shadow-sm hover:-translate-y-0.5 transition-all duration-200 flex flex-col min-w-0">
                    <div className="flex items-center gap-3 mb-3 border-b border-slate-100 pb-3 min-w-0">
                        <div className="flex-shrink-0 w-8 h-8 rounded-xl bg-gradient-to-br from-sky-400 to-blue-500 flex items-center justify-center text-white font-black text-sm shadow-sm">{index + 1}</div>
                        <h3 style={{ fontSize: `clamp(0.95rem, ${fontSize * 1.1}rem, 2rem)` }} className="font-headline font-black text-slate-900 leading-tight break-words min-w-0">{item.concept}</h3>
                    </div>
                    <p style={{ fontSize: `clamp(0.9rem, ${fontSize}rem, 1.85rem)` }} className="text-slate-700 font-medium leading-relaxed break-words">{item.definition}</p>
                </div>
            )) : <div className="col-span-full text-center py-12 text-slate-500 bg-white rounded-3xl border-2 border-dashed border-slate-300 font-semibold">Bu konu için kayıtlı tanım bulunamadı.</div>}
        </div>
    );

    const NotlarContent = (
        <div className="space-y-3 pb-6">
             {content.notes.length > 0 ? content.notes.map((note, index) => (
                <div key={index} className="flex gap-3 sm:gap-4 p-4 sm:p-5 rounded-3xl bg-white border-2 border-amber-200/80 border-b-[4px] border-b-amber-300/80 shadow-sm items-start min-w-0">
                    <div className="flex-shrink-0 mt-0.5"><div className="w-8 h-8 rounded-xl bg-gradient-to-br from-amber-400 to-orange-500 flex items-center justify-center text-white font-black text-sm shadow-sm">{index + 1}</div></div>
                    <p style={{ fontSize: `clamp(0.9rem, ${fontSize}rem, 1.85rem)` }} className="text-slate-800 font-medium leading-relaxed pt-0.5 min-w-0 flex-1 break-words">{note}</p>
                </div>
            )) : <div className="text-center py-12 text-slate-500 bg-white rounded-3xl border-2 border-dashed border-slate-300 font-semibold">Kayıtlı not bulunamadı.</div>}
        </div>
    );

    return (
        <div
            ref={mainContentRef}
            className={cn(
                "w-full min-h-[100dvh] bg-gradient-to-b from-[#eff6ff] via-[#f7faff] to-[#eef2ff] text-slate-900 flex flex-col relative overflow-x-hidden",
                isFullscreen ? "p-3 sm:p-4" : "pb-28 md:pb-12"
            )}
        >
            <div className="sticky top-0 z-30 w-full border-b border-slate-200/80 bg-white/85 backdrop-blur-xl transition-all pt-3 sm:pt-3.5 shadow-sm">
                <div className="max-w-7xl mx-auto px-3 sm:px-6 pb-3 sm:pb-3.5">
                    <div className="flex flex-col md:flex-row items-stretch md:items-center justify-between gap-3 sm:gap-4">
                        <div className="flex items-center gap-2.5 w-full md:w-auto min-w-0">
                             <Button variant="outline" size="icon" asChild className="h-10 w-10 bg-white border-2 border-slate-200 border-b-[3px] border-b-slate-300 text-slate-700 hover:bg-slate-50 rounded-xl flex-shrink-0">
                                <Link href={backUrl}><ArrowLeft className="h-5 w-5"/></Link>
                             </Button>
                             <h1 className="text-base sm:text-xl md:text-2xl font-headline font-black text-slate-900 truncate min-w-0 flex-1">{topicTitle || 'Yazılacaklar'}</h1>
                        </div>
                        <div className="w-full md:w-auto overflow-x-auto pb-0.5 md:pb-0 scrollbar-hide">
                            <div className="flex items-center justify-between sm:justify-start gap-2 w-full md:w-auto min-w-max px-0.5">
                                <div className="flex items-center bg-white border-2 border-slate-200 rounded-xl p-1 shadow-sm">
                                    <Button variant="ghost" size="icon" onClick={decreaseFontSize} className="h-8 w-8 hover:bg-slate-100 text-slate-700 rounded-lg"><Minus className="h-4 w-4"/></Button>
                                    <span className="text-xs font-extrabold text-slate-600 w-10 text-center tabular-nums">{Math.round(fontSize * 100)}%</span>
                                    <Button variant="ghost" size="icon" onClick={increaseFontSize} className="h-8 w-8 hover:bg-slate-100 text-slate-700 rounded-lg"><Plus className="h-4 w-4"/></Button>
                                </div>
                                <div className="flex items-center gap-2">
                                    <Button variant="outline" size="sm" onClick={handleDownloadPDF} disabled={isDownloading} className="bg-white border-2 border-slate-200 border-b-[3px] border-b-slate-300 text-slate-700 hover:text-sky-700 hover:bg-sky-50 font-extrabold transition-colors h-10 px-3 sm:px-4 rounded-xl gap-2">{isDownloading ? <Loader2 className="h-4 w-4 animate-spin"/> : <Download className="h-4 w-4 text-sky-500" />}<span className="hidden sm:inline">PDF İndir</span></Button>
                                    <div className="[&_button]:!bg-white [&_button]:!border-2 [&_button]:!border-slate-200 [&_button]:!text-slate-700 [&_button]:!h-10 [&_button]:!w-10 [&_button]:!rounded-xl [&_button:hover]:!bg-slate-50">
                                        <FullscreenToggle elementRef={mainContentRef} />
                                    </div>
                                </div>
                            </div>
                        </div>
                    </div>
                </div>
            </div>
            <main className="flex-grow max-w-7xl mx-auto w-full px-3 sm:px-6 pt-4 sm:pt-6 relative z-10 overflow-y-auto">
                <Tabs defaultValue="kavramlar" className="w-full h-full flex flex-col items-center">
                    <div className="flex justify-center mb-4 sm:mb-6 w-full">
                        <TabsList className="grid grid-cols-2 w-full max-w-lg bg-white border-2 border-slate-200 p-1.5 rounded-2xl sm:rounded-full h-12 sm:h-14 shadow-sm">
                            <TabsTrigger value="kavramlar" className="rounded-xl sm:rounded-full text-sm sm:text-base font-extrabold data-[state=active]:bg-gradient-to-r data-[state=active]:from-sky-500 data-[state=active]:to-indigo-600 data-[state=active]:text-white text-slate-500 transition-all"><BookOpen className="w-4 h-4 sm:w-5 sm:h-5 mr-1.5 sm:mr-2" />Kavramlar</TabsTrigger>
                            <TabsTrigger value="notlar" className="rounded-xl sm:rounded-full text-sm sm:text-base font-extrabold data-[state=active]:bg-gradient-to-r data-[state=active]:from-amber-400 data-[state=active]:to-orange-500 data-[state=active]:text-white text-slate-500 transition-all"><StickyNote className="w-4 h-4 sm:w-5 sm:h-5 mr-1.5 sm:mr-2" />Notlar</TabsTrigger>
                        </TabsList>
                    </div>
                    <TabsContent value="kavramlar" className="w-full mt-0 data-[state=inactive]:hidden animate-in fade-in zoom-in-95 duration-300 focus:outline-none">{KavramlarContent}</TabsContent>
                    <TabsContent value="notlar" className="w-full mt-0 data-[state=inactive]:hidden animate-in fade-in zoom-in-95 duration-300 focus:outline-none">{NotlarContent}</TabsContent>
                </Tabs>
            </main>
        </div>
    );
}

export default function Page() {
    return (
        <Suspense fallback={<div className="min-h-[100dvh] bg-[#f2f7ff] flex justify-center items-center"><Loader2 className="h-10 w-10 animate-spin text-sky-500"/></div>}>
            <YazilacaklarDisplayPage />
        </Suspense>
    )
}
