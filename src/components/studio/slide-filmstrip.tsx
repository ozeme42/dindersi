'use client';

import React, { useMemo, useState } from 'react';
import type { LessonStep } from '@/lib/types';
import { Button } from '@/components/ui/button';
import { Badge } from '@/components/ui/badge';
import { Input } from '@/components/ui/input';
import { 
    HelpCircle, FileText, Layers, Brain, BookOpen, Shuffle, Puzzle, 
    Image as ImageIcon, Video, Gamepad2, Plus, Sparkles, Copy, Trash2,
    Eye, EyeOff, ChevronUp, ChevronDown, GripVertical, Wand2, Search, X
} from 'lucide-react';
import { cn } from '@/lib/utils';
import { DndContext, closestCenter, KeyboardSensor, PointerSensor, useSensor, useSensors, type DragEndEvent } from '@dnd-kit/core';
import { SortableContext, sortableKeyboardCoordinates, useSortable, verticalListSortingStrategy } from '@dnd-kit/sortable';
import { CSS } from '@dnd-kit/utilities';
import {
    DropdownMenu, DropdownMenuContent, DropdownMenuItem, DropdownMenuTrigger, DropdownMenuSeparator, DropdownMenuLabel
} from '@/components/ui/dropdown-menu';

export function getStepTypeMeta(type?: LessonStep['type']) {
    switch (type) {
        case 'topicOutline': return { label: 'Konu Başlıkları', color: 'text-blue-700 border-blue-200 bg-blue-50', icon: <Layers className="w-3.5 h-3.5 text-blue-600" /> };
        case 'hookQuestion': return { label: 'Giriş Sorusu', color: 'text-amber-700 border-amber-200 bg-amber-50', icon: <HelpCircle className="w-3.5 h-3.5 text-amber-600" /> };
        case 'notebookNote': return { label: 'Defter Notu', color: 'text-emerald-700 border-emerald-200 bg-emerald-50', icon: <FileText className="w-3.5 h-3.5 text-emerald-600" /> };
        case 'processFlow': return { label: 'Süreç / Yol', color: 'text-blue-700 border-blue-200 bg-blue-50', icon: <Layers className="w-3.5 h-3.5 text-blue-600" /> };
        case 'conceptMatrix': return { label: '4 Boyut Matris', color: 'text-purple-700 border-purple-200 bg-purple-50', icon: <Brain className="w-3.5 h-3.5 text-purple-600" /> };
        case 'categoryTable': return { label: 'Kategori Tablosu', color: 'text-teal-700 border-teal-200 bg-teal-50', icon: <Layers className="w-3.5 h-3.5 text-teal-600" /> };
        case 'content': return { label: 'Metin', color: 'text-sky-700 border-sky-200 bg-sky-50', icon: <FileText className="w-3.5 h-3.5 text-sky-600" /> };
        case 'objectiveList': return { label: 'Hedefler', color: 'text-amber-700 border-amber-200 bg-amber-50', icon: <BookOpen className="w-3.5 h-3.5 text-amber-600" /> };
        case 'conceptExplanation': return { label: 'Kavramlar', color: 'text-indigo-700 border-indigo-200 bg-indigo-50', icon: <Brain className="w-3.5 h-3.5 text-indigo-600" /> };
        case 'flashcard': return { label: 'Bilgi Kartı', color: 'text-emerald-700 border-emerald-200 bg-emerald-50', icon: <BookOpen className="w-3.5 h-3.5 text-emerald-600" /> };
        case 'trueFalseList': return { label: 'D/Y Listesi', color: 'text-purple-700 border-purple-200 bg-purple-50', icon: <HelpCircle className="w-3.5 h-3.5 text-purple-600" /> };
        case 'mcq': return { label: 'Çoktan Seçmeli', color: 'text-violet-700 border-violet-200 bg-violet-50', icon: <HelpCircle className="w-3.5 h-3.5 text-violet-600" /> };
        case 'tf': return { label: 'Doğru/Yanlış', color: 'text-rose-700 border-rose-200 bg-rose-50', icon: <HelpCircle className="w-3.5 h-3.5 text-rose-600" /> };
        case 'fitb': return { label: 'Boşluk Doldurma', color: 'text-amber-700 border-amber-200 bg-amber-50', icon: <HelpCircle className="w-3.5 h-3.5 text-amber-600" /> };
        case 'sentenceScramble': return { label: 'Cümle Düzeltme', color: 'text-cyan-700 border-cyan-200 bg-cyan-50', icon: <Shuffle className="w-3.5 h-3.5 text-cyan-600" /> };
        case 'anagramGame': 
        case 'anagramFlashcard': return { label: 'Anagram', color: 'text-fuchsia-700 border-fuchsia-200 bg-fuchsia-50', icon: <Puzzle className="w-3.5 h-3.5 text-fuchsia-600" /> };
        case 'visual': return { label: 'Görsel', color: 'text-teal-700 border-teal-200 bg-teal-50', icon: <ImageIcon className="w-3.5 h-3.5 text-teal-600" /> };
        case 'video': return { label: 'Video', color: 'text-red-700 border-red-200 bg-red-50', icon: <Video className="w-3.5 h-3.5 text-red-600" /> };
        case 'activityLink': return { label: 'Oyun', color: 'text-orange-700 border-orange-200 bg-orange-50', icon: <Gamepad2 className="w-3.5 h-3.5 text-orange-600" /> };
        case 'miniGame': return { label: 'Mini Oyun', color: 'text-orange-700 border-orange-200 bg-orange-50', icon: <Gamepad2 className="w-3.5 h-3.5 text-orange-600" /> };
        case 'htmlSlide': return { label: 'HTML Slayt', color: 'text-sky-700 border-sky-200 bg-sky-50', icon: <FileText className="w-3.5 h-3.5 text-sky-600" /> };
        case 'pdfSlide': return { label: 'PDF / Sunum', color: 'text-rose-700 border-rose-200 bg-rose-50', icon: <FileText className="w-3.5 h-3.5 text-rose-600" /> };
        case 'openEndedQuestions': return { label: 'Açık Uçlu', color: 'text-amber-700 border-amber-200 bg-amber-50', icon: <HelpCircle className="w-3.5 h-3.5 text-amber-600" /> };
        case 'clozeParagraph': return { label: 'Boşluklu Paragraf', color: 'text-emerald-700 border-emerald-200 bg-emerald-50', icon: <FileText className="w-3.5 h-3.5 text-emerald-600" /> };
        case 'categorySort': return { label: 'Kategori Oyunu', color: 'text-purple-700 border-purple-200 bg-purple-50', icon: <Layers className="w-3.5 h-3.5 text-purple-600" /> };
        case 'matching':
        case 'conceptMatching': return { label: 'Eşleştirme', color: 'text-indigo-700 border-indigo-200 bg-indigo-50', icon: <Shuffle className="w-3.5 h-3.5 text-indigo-600" /> };
        default: return { label: 'Adım', color: 'text-slate-700 border-slate-200 bg-slate-100', icon: <Layers className="w-3.5 h-3.5 text-slate-600" /> };
    }
}

function FilmstripSlideItem({
    step,
    index,
    totalCount,
    isSelected,
    disableDrag = false,
    onSelect,
    onMoveUp,
    onMoveDown,
    onDuplicate,
    onDelete,
    onTogglePublish,
}: {
    step: LessonStep & { id: string };
    index: number;
    totalCount: number;
    isSelected: boolean;
    disableDrag?: boolean;
    onSelect: () => void;
    onMoveUp?: () => void;
    onMoveDown?: () => void;
    onDuplicate: () => void;
    onDelete: () => void;
    onTogglePublish: () => void;
}) {
    const { attributes, listeners, setNodeRef, transform, transition, isDragging } = useSortable({ id: step.id, disabled: disableDrag });
    const meta = getStepTypeMeta(step.type);

    const style = {
        transform: CSS.Transform.toString(transform),
        transition,
        opacity: isDragging ? 0.35 : 1,
        zIndex: isDragging ? 50 : 1,
    };

    const isPublished = step.isPublished ?? true;

    return (
        <div
            ref={setNodeRef}
            style={style}
            onClick={onSelect}
            className={cn(
                "group relative flex items-start gap-2 p-2.5 rounded-2xl border-2 transition-all duration-150 cursor-pointer select-none",
                isSelected
                    ? "bg-indigo-50/90 border-indigo-500 shadow-sm ring-2 ring-indigo-500/20"
                    : "bg-white hover:bg-slate-50 border-slate-200/80 hover:border-slate-300",
                !isPublished && !isSelected && "opacity-75 bg-amber-50/40 border-dashed border-amber-300"
            )}
        >
            {/* Slayt Numarası + Sürükle */}
            <div className="flex flex-col items-center gap-1 flex-shrink-0 pt-0.5">
                <span className={cn(
                    "w-6 h-6 rounded-lg text-xs font-black flex items-center justify-center border",
                    isSelected 
                        ? "bg-indigo-600 text-white border-indigo-600 shadow-xs" 
                        : "bg-slate-100 text-slate-600 border-slate-200 group-hover:bg-slate-200"
                )}>
                    {index + 1}
                </span>

                {!disableDrag && (
                    <div
                        {...attributes}
                        {...listeners}
                        className="p-0.5 rounded text-slate-400 hover:text-slate-700 cursor-grab active:cursor-grabbing"
                        title="Sıralamak için sürükleyin"
                        onClick={(e) => e.stopPropagation()}
                    >
                        <GripVertical className="h-3.5 w-3.5" />
                    </div>
                )}
            </div>

            {/* Thumbnail / Mini Bilgi Kartı */}
            <div className="flex-1 min-w-0">
                <div className="flex items-center gap-1.5 mb-1 flex-wrap">
                    <span className={cn("inline-flex items-center gap-1 text-[10px] font-bold px-1.5 py-0.5 rounded-md border", meta.color)}>
                        {meta.icon}
                        <span className="truncate max-w-[95px]">{meta.label}</span>
                    </span>
                    {!isPublished && (
                        <span className="text-[9px] font-bold text-amber-700 bg-amber-50 border border-amber-200 px-1.5 py-0.5 rounded flex items-center gap-0.5">
                            <EyeOff className="w-2.5 h-2.5" /> Gizli
                        </span>
                    )}
                </div>

                <p className={cn(
                    "text-xs font-bold truncate leading-tight",
                    isSelected ? "text-indigo-950" : "text-slate-800 group-hover:text-slate-950"
                )}>
                    {step.title || 'Başlıksız Slayt'}
                </p>

                <p className="text-[10px] text-slate-500 truncate mt-0.5">
                    {step.type === 'topicOutline' && `${((step as any).items || []).length} başlık`}
                    {step.type === 'hookQuestion' && (step as any).question}
                    {step.type === 'notebookNote' && `${((step as any).notes || []).length} not`}
                    {step.type === 'processFlow' && `${((step as any).steps || []).length} adım`}
                    {step.type === 'categoryTable' && `${((step as any).categories || []).length} kategori`}
                    {step.type === 'mcq' && (step as any).question}
                    {step.type === 'tf' && (step as any).statement}
                    {step.type === 'content' && typeof (step as any).content === 'string' && (step as any).content.replace(/<[^>]+>/g, '').slice(0, 35)}
                    {step.type === 'flashcard' && `${((step as any).cards || []).length} kart`}
                    {step.type === 'trueFalseList' && `${((step as any).questions || []).length} soru`}
                    {step.type === 'htmlSlide' && 'İnteraktif HTML'}
                    {step.type === 'activityLink' && ((step as any).activityLabel || 'Oyun')}
                </p>
            </div>

            {/* Hızlı Aksiyonlar */}
            <div className="opacity-100 sm:opacity-0 sm:group-hover:opacity-100 flex flex-col gap-0.5 transition-opacity shrink-0" onClick={(e) => e.stopPropagation()}>
                <div className="flex items-center gap-0.5">
                    {onMoveUp && (
                        <Button
                            variant="ghost"
                            size="icon"
                            disabled={index === 0}
                            onClick={onMoveUp}
                            className="h-5 w-5 text-slate-500 hover:text-slate-900 hover:bg-slate-200/70 rounded p-0 disabled:opacity-25 cursor-pointer"
                            title="Yukarı Taşı"
                        >
                            <ChevronUp className="h-3 w-3" />
                        </Button>
                    )}
                    {onMoveDown && (
                        <Button
                            variant="ghost"
                            size="icon"
                            disabled={index >= totalCount - 1}
                            onClick={onMoveDown}
                            className="h-5 w-5 text-slate-500 hover:text-slate-900 hover:bg-slate-200/70 rounded p-0 disabled:opacity-25 cursor-pointer"
                            title="Aşağı Taşı"
                        >
                            <ChevronDown className="h-3 w-3" />
                        </Button>
                    )}
                </div>
                <div className="flex items-center gap-0.5">
                    <Button
                        variant="ghost"
                        size="icon"
                        onClick={onDuplicate}
                        className="h-5 w-5 text-slate-500 hover:text-indigo-700 hover:bg-indigo-100/70 rounded p-0 cursor-pointer"
                        title="Kopyala / Çoğalt"
                    >
                        <Copy className="h-2.5 w-2.5" />
                    </Button>
                    <Button
                        variant="ghost"
                        size="icon"
                        onClick={onTogglePublish}
                        className={cn(
                            "h-5 w-5 rounded p-0 transition-colors cursor-pointer",
                            isPublished
                                ? "text-slate-500 hover:text-slate-900 hover:bg-slate-200/70"
                                : "text-amber-700 bg-amber-100 hover:bg-amber-200"
                        )}
                        title={isPublished ? "Öğrencide Gizle" : "Öğrenciye Aç"}
                    >
                        {isPublished ? <Eye className="h-2.5 w-2.5" /> : <EyeOff className="h-2.5 w-2.5" />}
                    </Button>
                    <Button
                        variant="ghost"
                        size="icon"
                        onClick={onDelete}
                        className="h-5 w-5 text-slate-400 hover:text-rose-600 hover:bg-rose-50 rounded p-0 cursor-pointer"
                        title="Slaytı Sil"
                    >
                        <Trash2 className="h-2.5 w-2.5" />
                    </Button>
                </div>
            </div>
        </div>
    );
}

export type SlideFilmstripProps = {
    steps: (LessonStep & { id: string })[];
    selectedIndex: number;
    onSelectIndex: (index: number) => void;
    onReorderSteps: (oldIndex: number, newIndex: number) => void;
    onMoveStep?: (index: number, direction: 'up' | 'down') => void;
    onAddStep: (type: LessonStep['type'], defaultTitle: string, atIndex?: number) => void;
    onDuplicateStep: (index: number) => void;
    onDeleteStep: (index: number) => void;
    onTogglePublishStep: (index: number) => void;
    onOpenAi?: (targetIndex?: number) => void;
    onOpenGameSelector?: (targetIndex?: number) => void;
    onOpenRegisteredAssets?: () => void;
    onOpenLibrary?: (filter: any[], multiSelect: boolean, stepType: any, atIndex?: number) => void;
};

export function SlideFilmstrip({
    steps,
    selectedIndex,
    onSelectIndex,
    onReorderSteps,
    onMoveStep,
    onAddStep,
    onDuplicateStep,
    onDeleteStep,
    onTogglePublishStep,
    onOpenAi,
    onOpenGameSelector,
    onOpenRegisteredAssets,
    onOpenLibrary
}: SlideFilmstripProps) {
    const [searchQuery, setSearchQuery] = useState('');
    const [onlyHidden, setOnlyHidden] = useState(false);

    const hiddenCount = useMemo(
        () => steps.filter((s) => s.isPublished === false).length,
        [steps]
    );

    const filteredItems = useMemo(() => {
        const q = searchQuery.trim().toLocaleLowerCase('tr-TR');
        return steps
            .map((step, idx) => ({ step, idx }))
            .filter(({ step }) => {
                if (onlyHidden && (step.isPublished ?? true)) return false;
                if (!q) return true;
                const title = String(step.title || '').toLocaleLowerCase('tr-TR');
                const meta = getStepTypeMeta(step.type).label.toLocaleLowerCase('tr-TR');
                return title.includes(q) || meta.includes(q);
            });
    }, [steps, searchQuery, onlyHidden]);

    const isFiltered = searchQuery.trim().length > 0 || onlyHidden;

    const sensors = useSensors(
        useSensor(PointerSensor, {
            activationConstraint: {
                distance: 8,
            },
        }),
        useSensor(KeyboardSensor, {
            coordinateGetter: sortableKeyboardCoordinates,
        })
    );

    const handleDragEnd = (event: DragEndEvent) => {
        const { active, over } = event;
        if (over && active.id !== over.id) {
            const oldIndex = steps.findIndex((item) => item.id === active.id);
            const newIndex = steps.findIndex((item) => item.id === over.id);
            onReorderSteps(oldIndex, newIndex);
        }
    };

    return (
        <div className="flex flex-col h-full bg-white rounded-3xl border-2 border-slate-200 overflow-hidden shadow-sm">
            {/* Filmstrip Header */}
            <div className="p-3 border-b border-slate-200 bg-slate-50/90 space-y-2.5 flex-shrink-0">
                <div className="flex items-center justify-between gap-1.5">
                    <div className="flex items-center gap-1.5">
                        <span className="text-xs font-black uppercase text-indigo-700 tracking-wider">
                            Slaytlar
                        </span>
                        <Badge variant="outline" className="text-[10px] bg-white border-slate-200 text-slate-700 px-1.5 py-0">
                            {steps.length}
                        </Badge>
                    </div>

                    {/* Anlatım & Değerlendirme Ekle Yan Yana Butonları */}
                    <div className="flex items-center gap-1">
                        {/* 1. Anlatım Ekle Dropdown */}
                        <DropdownMenu>
                            <DropdownMenuTrigger asChild>
                                <Button 
                                    size="sm" 
                                    className="bg-indigo-600 hover:bg-indigo-500 text-white font-bold text-[11px] h-7 px-2 rounded-xl shadow-xs cursor-pointer"
                                >
                                    <Plus className="h-3 w-3 mr-0.5" /> Anlatım
                                    <ChevronDown className="h-2.5 w-2.5 ml-0.5 opacity-80" />
                                </Button>
                            </DropdownMenuTrigger>
                            <DropdownMenuContent 
                                side="right" 
                                align="start" 
                                sideOffset={8}
                                className="bg-white border-2 border-slate-200 text-slate-900 w-64 max-h-[85vh] overflow-y-auto rounded-2xl shadow-xl p-2 z-50"
                            >
                                <DropdownMenuItem 
                                    onClick={() => onOpenAi?.(selectedIndex + 1)}
                                    className="text-xs font-black text-indigo-700 focus:bg-indigo-50 focus:text-indigo-900 rounded-lg cursor-pointer px-2.5 py-2 mb-1 bg-indigo-50/80 border border-indigo-200"
                                >
                                    <Sparkles className="w-4 h-4 mr-2 text-indigo-600" /> AI ile Slayt Üret...
                                </DropdownMenuItem>
                                <DropdownMenuSeparator className="bg-slate-100 my-1" />
                                <DropdownMenuLabel className="text-[10px] font-black uppercase text-indigo-600 tracking-wider px-2 py-1">Anlatım Slaytları</DropdownMenuLabel>
                                {[
                                    { label: '📑 Konu Başlıkları Kartları', type: 'topicOutline' as LessonStep['type'], title: '📑 Konu Başlıkları' },
                                    { label: '🤔 Giriş Sorusu (Dikkat Çekme)', type: 'hookQuestion' as LessonStep['type'], title: 'Derse Başlarken: Bir Düşünelim!' },
                                    { label: '📊 Kategori & Tablo', type: 'categoryTable' as LessonStep['type'], title: 'Konu Sınıflandırma Tablosu' },
                                    { label: '🪜 Adım Adım Süreç & Yol', type: 'processFlow' as LessonStep['type'], title: 'Adım Adım Yol Haritası' },
                                    { label: '✏️ Defterimize Yazalım', type: 'notebookNote' as LessonStep['type'], title: 'Defterimize Yazalım' },
                                    { label: '💡 Kavram Açıklamaları', type: 'conceptExplanation' as LessonStep['type'], title: 'Kavram Açıklamaları' },
                                    { label: '🔲 4 Boyut Konu Matrisi', type: 'conceptMatrix' as LessonStep['type'], title: '4 Boyutta Konu Analizi' },
                                    { label: '🎯 Öğrenme Hedefleri', type: 'objectiveList' as LessonStep['type'], title: 'Öğrenme Hedefleri' },
                                    { label: '📑 Akordiyon Özet', type: 'accordion' as LessonStep['type'], title: 'Akordiyon Özet' },
                                    { label: '📄 Metin & Cümleler', type: 'content' as LessonStep['type'], title: 'Metin İçeriği' },
                                    { label: '🎬 Video Slaytı (YouTube)', type: 'video' as LessonStep['type'], title: 'Video Anlatım' },
                                    { label: '🖼️ Görsel / Resim', type: 'visual' as LessonStep['type'], title: 'Görsel İnceleme' },
                                    { label: '🌐 Web Simülasyonu (iFrame)', type: 'iframe' as LessonStep['type'], title: 'İnteraktif Simülasyon' },
                                    { label: '💻 İnteraktif HTML Slayt', type: 'htmlSlide' as LessonStep['type'], title: 'İnteraktif Sunum' },
                                ].map(opt => (
                                    <DropdownMenuItem 
                                        key={opt.label} 
                                        onClick={() => onAddStep(opt.type!, opt.title!, selectedIndex + 1)}
                                        className="text-xs font-semibold text-slate-700 focus:bg-indigo-50 focus:text-indigo-900 rounded-lg cursor-pointer px-2.5 py-1.5"
                                    >
                                        {opt.label}
                                    </DropdownMenuItem>
                                ))}
                                {onOpenLibrary && (
                                    <>
                                        <DropdownMenuSeparator className="bg-slate-100 my-1" />
                                        <DropdownMenuLabel className="text-[10px] font-black uppercase text-amber-700 tracking-wider px-2 py-1">Veri Bankasından</DropdownMenuLabel>
                                        <DropdownMenuItem 
                                            onClick={() => onOpenLibrary(['concept'], true, 'conceptExplanation', selectedIndex + 1)}
                                            className="text-xs font-semibold text-sky-700 focus:bg-sky-50 focus:text-sky-900 rounded-lg cursor-pointer px-2.5 py-1.5"
                                        >
                                            <BookOpen className="w-3.5 h-3.5 mr-2 text-sky-600" /> Veri Bankasından Kavram Kartları
                                        </DropdownMenuItem>
                                        <DropdownMenuItem 
                                            onClick={() => onOpenLibrary(['definition'], true, 'flashcard', selectedIndex + 1)}
                                            className="text-xs font-semibold text-emerald-700 focus:bg-emerald-50 focus:text-emerald-900 rounded-lg cursor-pointer px-2.5 py-1.5"
                                        >
                                            <BookOpen className="w-3.5 h-3.5 mr-2 text-emerald-600" /> Veri Bankasından Bilgi Kartları
                                        </DropdownMenuItem>
                                        <DropdownMenuItem 
                                            onClick={() => onOpenLibrary(['images'], true, 'visual', selectedIndex + 1)}
                                            className="text-xs font-semibold text-teal-700 focus:bg-teal-50 focus:text-teal-900 rounded-lg cursor-pointer px-2.5 py-1.5"
                                        >
                                            <ImageIcon className="w-3.5 h-3.5 mr-2 text-teal-600" /> Arşivden Görsel Ekle...
                                        </DropdownMenuItem>
                                    </>
                                )}
                            </DropdownMenuContent>
                        </DropdownMenu>

                        {/* 2. Değerlendirme & Soru Ekle Dropdown */}
                        <DropdownMenu>
                            <DropdownMenuTrigger asChild>
                                <Button 
                                    size="sm" 
                                    className="bg-purple-600 hover:bg-purple-500 text-white font-bold text-[11px] h-7 px-2 rounded-xl shadow-xs cursor-pointer"
                                >
                                    <Plus className="h-3 w-3 mr-0.5" /> Etkinlik
                                    <ChevronDown className="h-2.5 w-2.5 ml-0.5 opacity-80" />
                                </Button>
                            </DropdownMenuTrigger>
                            <DropdownMenuContent 
                                side="right" 
                                align="start" 
                                sideOffset={8}
                                className="bg-white border-2 border-slate-200 text-slate-900 w-64 max-h-[85vh] overflow-y-auto rounded-2xl shadow-xl p-2 z-50"
                            >
                                <DropdownMenuLabel className="text-[10px] font-black uppercase text-purple-600 tracking-wider px-2 py-1">Toplu Oyun & Değerlendirme</DropdownMenuLabel>
                                {[
                                    { label: '🎮 Toplu Test Arenası (Yarışma & Test Oyunu)', type: 'miniGame' as LessonStep['type'], title: '🎮 Değerlendirme & Test Oyunu' },
                                    { label: '🧩 Paragraf Boşluk Doldurma (Cloze Oyunu)', type: 'clozeParagraph' as LessonStep['type'], title: '🧩 Paragraf Boşluk Doldurma' },
                                    { label: '📁 Kategorilere Yerleştirme (3D Sandık Oyunu)', type: 'categorySort' as LessonStep['type'], title: '📁 Kategorilere Yerleştirme Oyunu' },
                                    { label: '💭 Açık Uçlu Düşün & Tartış (Spiralli Defter)', type: 'openEndedQuestions' as LessonStep['type'], title: '💭 Düşün, Tartış, Keşfet!' },
                                    { label: '✅/❌ Doğru / Yanlış Listesi (Toplu Ekran)', type: 'trueFalseList' as LessonStep['type'], title: 'Doğru/Yanlış Alıştırması' },
                                ].map(opt => (
                                    <DropdownMenuItem 
                                        key={opt.label} 
                                        onClick={() => onAddStep(opt.type!, opt.title!, selectedIndex + 1)}
                                        className="text-xs font-semibold text-slate-700 focus:bg-purple-50 focus:text-purple-900 rounded-lg cursor-pointer px-2.5 py-1.5"
                                    >
                                        {opt.label}
                                    </DropdownMenuItem>
                                ))}
                                <DropdownMenuSeparator className="bg-slate-100 my-1" />
                                <DropdownMenuLabel className="text-[10px] font-black uppercase text-indigo-600 tracking-wider px-2 py-1">Tekli Sorular (Adım Adım)</DropdownMenuLabel>
                                {[
                                    { label: '🔘 Tekli Çoktan Seçmeli Soru', type: 'mcq' as LessonStep['type'], title: 'Kontrol Sorusu' },
                                    { label: '✏️ Tekli Boşluk Doldurma', type: 'fitb' as LessonStep['type'], title: 'Boşluk Doldurma' },
                                    { label: '❓ Tekli Doğru / Yanlış', type: 'tf' as LessonStep['type'], title: 'Doğru/Yanlış' },
                                    { label: '🧩 Cümle Düzeltme (Sıralama)', type: 'sentenceScramble' as LessonStep['type'], title: '🧩 Cümle Düzeltme' },
                                ].map(opt => (
                                    <DropdownMenuItem 
                                        key={opt.label} 
                                        onClick={() => onAddStep(opt.type!, opt.title!, selectedIndex + 1)}
                                        className="text-xs font-semibold text-slate-700 focus:bg-indigo-50 focus:text-indigo-900 rounded-lg cursor-pointer px-2.5 py-1.5"
                                    >
                                        {opt.label}
                                    </DropdownMenuItem>
                                ))}
                                {onOpenLibrary && (
                                    <>
                                        <DropdownMenuSeparator className="bg-slate-100 my-1" />
                                        <DropdownMenuLabel className="text-[10px] font-black uppercase text-amber-700 tracking-wider px-2 py-1">Veri Bankasından</DropdownMenuLabel>
                                        <DropdownMenuItem 
                                            onClick={() => onOpenLibrary(['definition'], true, 'matching', selectedIndex + 1)}
                                            className="text-xs font-semibold text-amber-700 focus:bg-amber-50 focus:text-amber-900 rounded-lg cursor-pointer px-2.5 py-1.5"
                                        >
                                            <BookOpen className="w-3.5 h-3.5 mr-2 text-amber-600" /> Veri Bankasından Tanım Eşleştirme
                                        </DropdownMenuItem>
                                        <DropdownMenuItem 
                                            onClick={() => onOpenLibrary(['concept'], true, 'anagramFlashcard', selectedIndex + 1)}
                                            className="text-xs font-semibold text-fuchsia-700 focus:bg-fuchsia-50 focus:text-fuchsia-900 rounded-lg cursor-pointer px-2.5 py-1.5"
                                        >
                                            <Puzzle className="w-3.5 h-3.5 mr-2 text-fuchsia-600" /> Veri Bankasından Anagram Kartları
                                        </DropdownMenuItem>
                                        <DropdownMenuItem 
                                            onClick={() => onOpenLibrary(['concept'], true, 'anagramGame', selectedIndex + 1)}
                                            className="text-xs font-semibold text-purple-700 focus:bg-purple-50 focus:text-purple-900 rounded-lg cursor-pointer px-2.5 py-1.5"
                                        >
                                            <Gamepad2 className="w-3.5 h-3.5 mr-2 text-purple-600" /> Veri Bankasından Kelime Dehası
                                        </DropdownMenuItem>
                                        <DropdownMenuItem 
                                            onClick={() => onOpenLibrary(['sentence'], true, 'sentenceScramble', selectedIndex + 1)}
                                            className="text-xs font-semibold text-cyan-700 focus:bg-cyan-50 focus:text-cyan-900 rounded-lg cursor-pointer px-2.5 py-1.5"
                                        >
                                            <Shuffle className="w-3.5 h-3.5 mr-2 text-cyan-600" /> Veri Bankasından Cümle Sıralama
                                        </DropdownMenuItem>
                                        <DropdownMenuItem 
                                            onClick={() => onOpenLibrary(['questions'], true, 'questions', selectedIndex + 1)}
                                            className="text-xs font-semibold text-indigo-700 focus:bg-indigo-50 focus:text-indigo-900 rounded-lg cursor-pointer px-2.5 py-1.5"
                                        >
                                            <BookOpen className="w-3.5 h-3.5 mr-2 text-indigo-600" /> Soru Bankasından Soru Seç...
                                        </DropdownMenuItem>
                                    </>
                                )}
                                {onOpenGameSelector && (
                                    <>
                                        <DropdownMenuSeparator className="bg-slate-100 my-1" />
                                        <DropdownMenuItem 
                                            onClick={() => onOpenGameSelector?.(selectedIndex + 1)}
                                            className="text-xs font-bold text-orange-700 focus:bg-orange-50 focus:text-orange-900 rounded-lg cursor-pointer px-2.5 py-2"
                                        >
                                            <Gamepad2 className="w-4 h-4 mr-2 text-orange-600" /> İnteraktif Oyun Ekle...
                                        </DropdownMenuItem>
                                    </>
                                )}
                            </DropdownMenuContent>
                        </DropdownMenu>
                    </div>
                </div>

                {/* Slayt Arama & Gizli Filtresi */}
                {steps.length > 0 && (
                    <div className="flex items-center gap-1.5">
                        <div className="relative flex-1">
                            <Search className="absolute left-2.5 top-1/2 -translate-y-1/2 w-3.5 h-3.5 text-slate-400" />
                            <Input
                                value={searchQuery}
                                onChange={(e) => setSearchQuery(e.target.value)}
                                placeholder="Slayt ara..."
                                className="pl-7 pr-6 h-7 text-[11px] bg-white border-slate-200 text-slate-800 rounded-lg placeholder:text-slate-400"
                            />
                            {searchQuery && (
                                <button
                                    type="button"
                                    onClick={() => setSearchQuery('')}
                                    className="absolute right-1.5 top-1/2 -translate-y-1/2 text-slate-400 hover:text-slate-700 cursor-pointer"
                                >
                                    <X className="w-3 h-3" />
                                </button>
                            )}
                        </div>
                        {hiddenCount > 0 && (
                            <button
                                type="button"
                                onClick={() => setOnlyHidden((v) => !v)}
                                title="Öğrencide gizli slaytları filtrele"
                                className={cn(
                                    "h-7 px-2 rounded-lg text-[10px] font-bold border flex items-center gap-1 shrink-0 cursor-pointer transition-colors",
                                    onlyHidden
                                        ? "bg-amber-100 text-amber-800 border-amber-300"
                                        : "bg-white text-slate-600 border-slate-200 hover:bg-slate-100"
                                )}
                            >
                                <EyeOff className="w-3 h-3" />
                                <span>{hiddenCount}</span>
                            </button>
                        )}
                    </div>
                )}
            </div>

            {/* Slayt Listesi */}
            <div className="flex-1 overflow-y-auto p-2.5 space-y-2 bg-slate-50/40">
                <DndContext
                    sensors={sensors}
                    collisionDetection={closestCenter}
                    onDragEnd={handleDragEnd}
                >
                    <SortableContext
                        items={filteredItems.map(({ step }) => step.id)}
                        strategy={verticalListSortingStrategy}
                    >
                        {filteredItems.map(({ step, idx }) => (
                            <FilmstripSlideItem
                                key={step.id}
                                step={step}
                                index={idx}
                                totalCount={steps.length}
                                isSelected={idx === selectedIndex}
                                disableDrag={isFiltered}
                                onSelect={() => onSelectIndex(idx)}
                                onMoveUp={!isFiltered && onMoveStep ? () => onMoveStep(idx, 'up') : undefined}
                                onMoveDown={!isFiltered && onMoveStep ? () => onMoveStep(idx, 'down') : undefined}
                                onDuplicate={() => onDuplicateStep(idx)}
                                onDelete={() => onDeleteStep(idx)}
                                onTogglePublish={() => onTogglePublishStep(idx)}
                            />
                        ))}
                    </SortableContext>
                </DndContext>

                {steps.length === 0 ? (
                    <div className="text-center py-10 px-3 text-slate-500 text-xs">
                        <Wand2 className="w-8 h-8 mx-auto mb-2 text-indigo-400" />
                        <p className="font-bold text-slate-800 mb-1">Henüz slayt yok</p>
                        <p className="text-[11px] mb-3">Yukarıdaki "+ Anlatım" veya "+ Etkinlik" butonuna ya da "AI Stüdyosu"na tıklayın.</p>
                    </div>
                ) : filteredItems.length === 0 && (
                    <div className="text-center py-8 px-3 text-slate-500 text-xs">
                        <p className="font-bold text-slate-700 mb-1">Eşleşen slayt bulunamadı</p>
                        <button
                            type="button"
                            onClick={() => { setSearchQuery(''); setOnlyHidden(false); }}
                            className="text-[11px] text-indigo-600 font-bold hover:underline cursor-pointer"
                        >
                            Filtreyi temizle
                        </button>
                    </div>
                )}
            </div>
        </div>
    );
}
