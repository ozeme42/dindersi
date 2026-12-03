'use client';

import React, { useMemo, useState } from 'react';
import type { LessonStep, Topic } from '@/lib/types';
import { Button } from '@/components/ui/button';
import { Badge } from '@/components/ui/badge';
import { 
    ChevronLeft, ChevronRight, Play, Maximize2, Sparkles, 
    Layers, Wand2, Eye, PanelLeftClose, PanelLeftOpen, PanelRightClose, PanelRightOpen,
    Tv, Monitor, Sun, Moon
} from 'lucide-react';
import { cn } from '@/lib/utils';
import { LessonContentViewer } from '@/components/lesson-content-viewer';
import { getStepTypeMeta } from './slide-filmstrip';

export type SlideCanvasProps = {
    steps: (LessonStep & { id: string })[];
    selectedIndex: number;
    onSelectIndex: (index: number) => void;
    topicTitle: string;
    courseTitle?: string;
    unitTitle?: string;
    courseId?: string;
    unitId?: string;
    topicId?: string;
    onOpenFullscreenPreview: () => void;
    onOpenAi?: () => void;
    isLeftCollapsed?: boolean;
    onToggleLeftCollapse?: () => void;
    isRightCollapsed?: boolean;
    onToggleRightCollapse?: () => void;
};

export function SlideCanvas({
    steps,
    selectedIndex,
    onSelectIndex,
    topicTitle,
    courseTitle = 'Ders',
    unitTitle = 'Ünite',
    courseId,
    unitId,
    topicId,
    onOpenFullscreenPreview,
    onOpenAi,
    isLeftCollapsed = false,
    onToggleLeftCollapse,
    isRightCollapsed = false,
    onToggleRightCollapse
}: SlideCanvasProps) {
    const currentStep = steps[selectedIndex];
    const meta = getStepTypeMeta(currentStep?.type);
    const [aspectRatioMode, setAspectRatioMode] = useState<'16-9' | 'fill'>('16-9');
    const [previewTheme, setPreviewTheme] = useState<'dark' | 'light'>('light');

    // Tek slaytlık geçici Topic nesnesi oluşturuyoruz ki LessonContentViewer sadece bu slaytı birebir tam çalışır olarak render etsin
    const singleSlideTopic: Topic = useMemo(() => {
        if (!currentStep) {
            return {
                id: 'preview-topic',
                title: topicTitle || 'Ders Sunumu',
                steps: [],
                isPublished: true,
                itemCount: 0
            };
        }
        return {
            id: 'preview-topic',
            title: topicTitle || 'Ders Sunumu',
            steps: [{ ...currentStep, isPublished: true }],
            isPublished: true,
            itemCount: 1
        };
    }, [currentStep, topicTitle]);

    const hasPrev = selectedIndex > 0;
    const hasNext = selectedIndex < steps.length - 1;

    return (
        <div className="flex flex-col h-full bg-white rounded-3xl border-2 border-slate-200 overflow-hidden shadow-sm relative">
            {/* Slayt Sahnesi Üst Çubuğu */}
            <div className="p-3 border-b border-slate-200 bg-slate-50/90 flex items-center justify-between flex-shrink-0 gap-2">
                {/* Sol: Panel aç/kapa ve Slayt bilgisi */}
                <div className="flex items-center gap-2 min-w-0">
                    {onToggleLeftCollapse && (
                        <Button
                            variant="ghost"
                            size="icon"
                            onClick={onToggleLeftCollapse}
                            className="h-8 w-8 text-slate-500 hover:text-slate-900 hover:bg-slate-200/70 rounded-xl cursor-pointer"
                            title={isLeftCollapsed ? "Sol Slayt Şeridini Göster" : "Sol Slayt Şeridini Gizle"}
                        >
                            {isLeftCollapsed ? <PanelLeftOpen className="h-4 w-4 text-indigo-600" /> : <PanelLeftClose className="h-4 w-4" />}
                        </Button>
                    )}

                    <span className="text-xs font-black text-slate-500 font-mono">
                        #{steps.length > 0 ? selectedIndex + 1 : 0}
                    </span>
                    {currentStep && (
                        <span className={cn("inline-flex items-center gap-1.5 text-xs font-black px-2.5 py-0.5 rounded-lg border", meta.color)}>
                            {meta.icon}
                            <span>{meta.label}</span>
                        </span>
                    )}
                    <h3 className="text-xs sm:text-sm font-black text-slate-900 truncate max-w-xs md:max-w-md hidden sm:block">
                        {currentStep?.title || 'Slayt Seçilmedi'}
                    </h3>
                </div>

                {/* Sağ: Tema seçici + Görünüm butonları + Sağ panel aç/kapa */}
                <div className="flex items-center gap-1.5 flex-shrink-0">
                    {/* Tema Değiştirici: Açık / Koyu Tahta */}
                    <Button
                        variant="outline"
                        size="sm"
                        onClick={() => setPreviewTheme(t => t === 'dark' ? 'light' : 'dark')}
                        className="bg-white border-slate-200 text-slate-700 hover:bg-slate-100 hover:text-slate-900 rounded-xl text-xs h-8 px-2.5 cursor-pointer"
                        title={previewTheme === 'dark' ? "Açık Tema Önizlemesine Geç" : "Koyu Akıllı Tahta Önizlemesine Geç"}
                    >
                        {previewTheme === 'dark' ? <Moon className="h-3.5 w-3.5 mr-1 text-indigo-600" /> : <Sun className="h-3.5 w-3.5 mr-1 text-amber-500" />}
                        <span className="text-[11px] font-bold hidden sm:inline">{previewTheme === 'dark' ? 'Koyu Tahta' : 'Açık'}</span>
                    </Button>

                    {/* 16:9 / Fill Toggle */}
                    <Button
                        variant="outline"
                        size="sm"
                        onClick={() => setAspectRatioMode(m => m === '16-9' ? 'fill' : '16-9')}
                        className="bg-white border-slate-200 text-slate-700 hover:bg-slate-100 hover:text-slate-900 rounded-xl text-xs h-8 px-2 hidden sm:flex cursor-pointer"
                        title={aspectRatioMode === '16-9' ? "Tam Ekrana Sığdır" : "16:9 Akıllı Tahta Oranı"}
                    >
                        {aspectRatioMode === '16-9' ? <Tv className="h-3.5 w-3.5 mr-1 text-sky-600" /> : <Monitor className="h-3.5 w-3.5 mr-1 text-purple-600" />}
                        <span className="text-[11px] font-bold">{aspectRatioMode === '16-9' ? '16:9' : 'Esnek'}</span>
                    </Button>

                    <Button
                        size="sm"
                        onClick={onOpenFullscreenPreview}
                        className="bg-gradient-to-r from-purple-600 to-indigo-600 hover:from-purple-500 hover:to-indigo-500 text-white font-black text-xs h-8 px-3 rounded-xl shadow-sm cursor-pointer"
                    >
                        <Play className="h-3.5 w-3.5 mr-1.5 fill-current" /> Önizle
                    </Button>

                    {onToggleRightCollapse && (
                        <Button
                            variant="ghost"
                            size="icon"
                            onClick={onToggleRightCollapse}
                            className="h-8 w-8 text-slate-500 hover:text-slate-900 hover:bg-slate-200/70 rounded-xl cursor-pointer"
                            title={isRightCollapsed ? "Sağ Düzenleyiciyi Göster" : "Sağ Düzenleyiciyi Gizle"}
                        >
                            {isRightCollapsed ? <PanelRightOpen className="h-4 w-4 text-indigo-600" /> : <PanelRightClose className="h-4 w-4" />}
                        </Button>
                    )}
                </div>
            </div>

            {/* Canlı Slayt Sahnesi (Viewport & Exact 1:1 Stage) */}
            <div className="flex-1 overflow-y-auto p-3 sm:p-5 flex items-center justify-center bg-slate-100/80 relative">
                {currentStep ? (
                    <div className={cn(
                        "w-full transition-all duration-300 flex items-center justify-center",
                        aspectRatioMode === '16-9' 
                            ? "max-w-5xl aspect-[16/9] min-h-[420px] max-h-[75vh]" 
                            : "w-full h-full min-h-[460px]"
                    )}>
                        {/* Akıllı Tahta Çerçevesi / Birebir Sahne */}
                        <div className={cn(
                            "w-full h-full rounded-2xl sm:rounded-3xl border-2 overflow-hidden flex flex-col relative p-1 sm:p-2 transition-all duration-300",
                            previewTheme === 'dark' 
                                ? "dark bg-[#09071a] border-indigo-500/40 text-white shadow-xl" 
                                : "bg-white border-slate-200 text-slate-900 shadow-lg"
                        )}>
                            {previewTheme === 'dark' && (
                                <div className="absolute inset-0 pointer-events-none overflow-hidden">
                                    <div className="absolute top-0 left-1/4 w-[400px] h-[400px] bg-indigo-600/10 rounded-full blur-[100px]" />
                                    <div className="absolute bottom-0 right-1/4 w-[400px] h-[400px] bg-purple-600/10 rounded-full blur-[100px]" />
                                </div>
                            )}

                            <div className={cn("w-full h-full flex-1 flex flex-col relative z-10", previewTheme === 'dark' ? "dark text-white" : "text-slate-900")}>
                                <LessonContentViewer
                                    key={`slide-viewer-${currentStep.id || selectedIndex}-${previewTheme}`}
                                    topic={singleSlideTopic}
                                    courseId={courseId || 'preview-course'}
                                    unitId={unitId || 'preview-unit'}
                                    courseTitle={courseTitle}
                                    unitTitle={unitTitle}
                                    onTopicComplete={() => {}}
                                    progress={{ answers: {}, score: 0 }}
                                    onProgressUpdate={() => {}}
                                    isFullscreen={false}
                                    animationSpeed="fast"
                                />
                            </div>
                        </div>
                    </div>
                ) : (
                    <div className="text-center py-16 text-slate-500">
                        <Wand2 className="h-14 w-14 mx-auto mb-3 text-indigo-400" />
                        <h4 className="text-lg font-black text-slate-900 mb-1">Henüz Slayt Seçilmedi</h4>
                        <p className="text-xs text-slate-500 max-w-sm mx-auto mb-4">
                            Sol şeritten bir slayt seçin veya yeni bir anlatım / etkinlik slaytı ekleyin.
                        </p>
                        {onOpenAi && (
                            <Button
                                onClick={onOpenAi}
                                className="bg-gradient-to-r from-purple-600 to-indigo-600 text-white font-bold text-xs rounded-xl cursor-pointer"
                            >
                                <Sparkles className="w-3.5 h-3.5 mr-1.5 text-yellow-300" /> AI ile Slayt Üret
                            </Button>
                        )}
                    </div>
                )}
            </div>

            {/* Sahne Alt Kontrol Çubuğu (Navigation) */}
            <div className="p-2.5 sm:p-3 border-t border-slate-200 bg-slate-50/90 flex items-center justify-between flex-shrink-0">
                {/* Sol: Önceki / Sonraki Butonları */}
                <div className="flex items-center gap-1.5">
                    <Button
                        variant="outline"
                        size="sm"
                        disabled={!hasPrev}
                        onClick={() => hasPrev && onSelectIndex(selectedIndex - 1)}
                        title="Önceki Slayt (Alt + Yukarı)"
                        className="bg-white border-slate-200 text-slate-700 hover:bg-slate-100 hover:text-slate-900 rounded-xl text-xs font-bold h-8 px-2.5 disabled:opacity-40 cursor-pointer"
                    >
                        <ChevronLeft className="h-4 w-4 mr-0.5" /> Önceki
                    </Button>
                    <Button
                        variant="outline"
                        size="sm"
                        disabled={!hasNext}
                        onClick={() => hasNext && onSelectIndex(selectedIndex + 1)}
                        title="Sonraki Slayt (Alt + Aşağı)"
                        className="bg-white border-slate-200 text-slate-700 hover:bg-slate-100 hover:text-slate-900 rounded-xl text-xs font-bold h-8 px-2.5 disabled:opacity-40 cursor-pointer"
                    >
                        Sonraki <ChevronRight className="h-4 w-4 ml-0.5" />
                    </Button>
                </div>

                {/* Orta: Slayt Sayacı */}
                <div className="flex items-center gap-2">
                    <span className="text-xs font-mono font-bold text-slate-500">
                        Slayt <strong className="text-slate-900 font-black">{steps.length > 0 ? selectedIndex + 1 : 0}</strong> / {steps.length}
                    </span>
                </div>

                {/* Sağ: Kısayol ipucu & Tam Ekran Buton */}
                <div className="flex items-center gap-2">
                    <span className="text-[11px] text-slate-500 hidden md:inline-block">
                        Ctrl+S Kaydet • Alt+↑/↓ Slayt Geç
                    </span>
                    <Button
                        variant="ghost"
                        size="sm"
                        onClick={onOpenFullscreenPreview}
                        className="text-slate-500 hover:text-slate-900 hover:bg-slate-200/70 h-8 px-2 rounded-xl text-xs cursor-pointer"
                        title="Tam Ekran Önizle"
                    >
                        <Maximize2 className="h-3.5 w-3.5" />
                    </Button>
                </div>
            </div>
        </div>
    );
}
