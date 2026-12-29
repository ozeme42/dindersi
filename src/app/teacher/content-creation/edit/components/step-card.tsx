'use client';

import type { LessonStep } from '@/lib/types';
import { Button } from '@/components/ui/button';
import { Card } from '@/components/ui/card';
import { Badge } from '@/components/ui/badge';
import {
    BookOpen,
    Boxes,
    Brain,
    ChevronDown,
    ChevronUp,
    Clock,
    Copy,
    Eye,
    EyeOff,
    FilePenLine,
    FileText,
    Gamepad2,
    GraduationCap,
    Grip,
    HelpCircle,
    Image as ImageIcon,
    Layers,
    MessageSquare,
    Puzzle,
    Shuffle,
    Sparkles,
    StickyNote,
    Trash2,
    Video
} from 'lucide-react';
import { useSortable } from '@dnd-kit/sortable';
import { CSS } from '@dnd-kit/utilities';
import { cn, transformGoogleDriveImageUrl } from '@/lib/utils';

export interface StepCardProps {
    step: LessonStep;
    order: number;
    id: string;
    isFirst: boolean;
    isLast: boolean;
    onEdit: () => void;
    onDelete: () => void;
    onDuplicate: () => void;
    onMoveUp: () => void;
    onMoveDown: () => void;
    onTogglePublish: () => void;
}

/**
 * Sortable list card representing a single lesson flow step in List View.
 */
export function StepCard({
    step,
    order,
    id,
    isFirst,
    isLast,
    onEdit,
    onDelete,
    onDuplicate,
    onMoveUp,
    onMoveDown,
    onTogglePublish
}: StepCardProps) {
    const { attributes, listeners, setNodeRef, transform, transition, isDragging } = useSortable({ id });

    const style = {
        transform: CSS.Transform.toString(transform),
        transition,
        opacity: isDragging ? 0.35 : 1,
        zIndex: isDragging ? 50 : 1
    };

    const getTypeMeta = () => {
        switch (step.type) {
            case 'hookQuestion':
                return { label: 'Giriş Sorusu', color: 'text-amber-700 border-amber-200 bg-amber-50', icon: <HelpCircle className="w-4 h-4 text-amber-600" /> };
            case 'openEndedQuestions':
                return { label: 'Açık Uçlu (3 Soru)', color: 'text-amber-700 border-amber-200 bg-amber-50', icon: <MessageSquare className="w-4 h-4 text-amber-600" /> };
            case 'clozeParagraph':
                return { label: 'Paragraf Boşluk', color: 'text-emerald-700 border-emerald-200 bg-emerald-50', icon: <FileText className="w-4 h-4 text-emerald-600" /> };
            case 'categorySort':
                return { label: 'Kategori Oyunu', color: 'text-purple-700 border-purple-200 bg-purple-50', icon: <Boxes className="w-4 h-4 text-purple-600" /> };
            case 'topicOutline':
                return { label: 'Konu Başlıkları', color: 'text-blue-700 border-blue-200 bg-blue-50', icon: <Layers className="w-4 h-4 text-blue-600" /> };
            case 'notebookNote':
                return { label: 'Defter Notu', color: 'text-emerald-700 border-emerald-200 bg-emerald-50', icon: <FileText className="w-4 h-4 text-emerald-600" /> };
            case 'processFlow':
                return { label: 'Süreç / Yol', color: 'text-blue-700 border-blue-200 bg-blue-50', icon: <Layers className="w-4 h-4 text-blue-600" /> };
            case 'conceptMatrix':
                return { label: '4 Boyut Matris', color: 'text-purple-700 border-purple-200 bg-purple-50', icon: <Brain className="w-4 h-4 text-purple-600" /> };
            case 'categoryTable':
                return { label: 'Kategori Tablosu', color: 'text-emerald-700 border-emerald-200 bg-emerald-50', icon: <Layers className="w-4 h-4 text-emerald-600" /> };
            case 'content':
                return { label: 'Metin', color: 'text-blue-700 border-blue-200 bg-blue-50', icon: <FileText className="w-4 h-4 text-blue-600" /> };
            case 'objectiveList':
                return { label: 'Hedefler', color: 'text-amber-700 border-amber-200 bg-amber-50', icon: <GraduationCap className="w-4 h-4 text-amber-600" /> };
            case 'conceptExplanation':
                return { label: 'Kavramlar', color: 'text-indigo-700 border-indigo-200 bg-indigo-50', icon: <Brain className="w-4 h-4 text-indigo-600" /> };
            case 'flashcard':
                return { label: 'Bilgi Kartı', color: 'text-emerald-700 border-emerald-200 bg-emerald-50', icon: <BookOpen className="w-4 h-4 text-emerald-600" /> };
            case 'trueFalseList':
                return { label: 'D/Y Listesi', color: 'text-purple-700 border-purple-200 bg-purple-50', icon: <HelpCircle className="w-4 h-4 text-purple-600" /> };
            case 'mcq':
                return { label: 'Çoktan Seçmeli', color: 'text-violet-700 border-violet-200 bg-violet-50', icon: <HelpCircle className="w-4 h-4 text-violet-600" /> };
            case 'tf':
                return { label: 'Doğru/Yanlış', color: 'text-rose-700 border-rose-200 bg-rose-50', icon: <HelpCircle className="w-4 h-4 text-rose-600" /> };
            case 'fitb':
                return { label: 'Boşluk Doldurma', color: 'text-amber-700 border-amber-200 bg-amber-50', icon: <HelpCircle className="w-4 h-4 text-amber-600" /> };
            case 'sentenceScramble':
                return { label: 'Cümle Düzeltme', color: 'text-cyan-700 border-cyan-200 bg-cyan-50', icon: <Shuffle className="w-4 h-4 text-cyan-600" /> };
            case 'anagramGame':
            case 'anagramFlashcard':
                return { label: 'Anagram', color: 'text-fuchsia-700 border-fuchsia-200 bg-fuchsia-50', icon: <Puzzle className="w-4 h-4 text-fuchsia-600" /> };
            case 'visual':
                return { label: 'Görsel', color: 'text-teal-700 border-teal-200 bg-teal-50', icon: <ImageIcon className="w-4 h-4 text-teal-600" /> };
            case 'video':
                return { label: 'Video', color: 'text-red-700 border-red-200 bg-red-50', icon: <Video className="w-4 h-4 text-red-600" /> };
            case 'activityLink':
                return { label: 'Oyun', color: 'text-orange-700 border-orange-200 bg-orange-50', icon: <Gamepad2 className="w-4 h-4 text-orange-600" /> };
            case 'miniGame':
                return { label: 'İnteraktif Oyun', color: 'text-amber-700 border-amber-200 bg-amber-50', icon: <Gamepad2 className="w-4 h-4 text-amber-600" /> };
            case 'htmlSlide':
                return { label: 'HTML Slayt', color: 'text-sky-700 border-sky-200 bg-sky-50', icon: <FileText className="w-4 h-4 text-sky-600" /> };
            case 'pdfSlide':
                return { label: 'PDF / Sunum', color: 'text-rose-700 border-rose-200 bg-rose-50', icon: <FileText className="w-4 h-4 text-rose-600" /> };
            case 'matching':
            case 'conceptMatching':
                return { label: 'Eşleştirme', color: 'text-indigo-700 border-indigo-200 bg-indigo-50', icon: <Shuffle className="w-4 h-4 text-indigo-600" /> };
            case 'accordion':
                return { label: 'Özet', color: 'text-emerald-700 border-emerald-200 bg-emerald-50', icon: <Layers className="w-4 h-4 text-emerald-600" /> };
            default:
                return { label: step.type, color: 'text-slate-700 border-slate-200 bg-slate-100', icon: <BookOpen className="w-4 h-4 text-slate-600" /> };
        }
    };

    const renderContentPreview = () => {
        switch (step.type) {
            case 'hookQuestion':
                return <span className="text-xs font-semibold text-amber-700">🤔 {(step as any).question || 'Merak & Giriş Sorusu'}</span>;
            case 'openEndedQuestions': {
                const oQuestions = (step as any).questions || [];
                return <span className="text-xs font-semibold text-amber-700">💭 {oQuestions.length} Açık Uçlu Düşünme Sorusu</span>;
            }
            case 'clozeParagraph': {
                const bCount = ((step as any).blanks || []).length;
                return <span className="text-xs font-semibold text-emerald-700">🧩 {bCount} Boşluklu Paragraf Doldurma</span>;
            }
            case 'categorySort': {
                const cCount = ((step as any).categories || []).length;
                const iCount = ((step as any).items || []).length;
                return <span className="text-xs font-semibold text-purple-700">📁 {cCount} Kategori • {iCount} Yerleştirilecek Madde</span>;
            }
            case 'topicOutline': {
                const outlineItems = (step as any).items || [];
                return <span className="text-xs font-semibold text-blue-700">📑 {outlineItems.length} Başlık Kartı</span>;
            }
            case 'notebookNote': {
                const notesList = (step as any).notes || [];
                return <span className="text-xs font-semibold text-emerald-700">✏️ {notesList.length} Defter Maddesi (⏱️ {(step as any).suggestedMinutes || 3} dk)</span>;
            }
            case 'processFlow': {
                const flowSteps = (step as any).steps || [];
                return <span className="text-xs font-semibold text-blue-700">🪜 {flowSteps.length} Aşamalı Süreç</span>;
            }
            case 'conceptMatrix': {
                const matrixQuads = (step as any).quadrants || [];
                return <span className="text-xs font-semibold text-purple-700">🔲 {matrixQuads.length} Boyutlu Analiz</span>;
            }
            case 'categoryTable': {
                const categoriesList = (step as any).categories || [];
                return (
                    <div className="flex flex-wrap items-center gap-1.5 text-xs text-slate-600">
                        <span className="font-bold text-emerald-700">📊 {categoriesList.length} Kategori:</span>
                        {categoriesList.slice(0, 3).map((cat: any, i: number) => (
                            <span key={i} className="text-[10px] px-1.5 py-0.5 rounded bg-slate-100 border border-slate-200 text-slate-800 font-semibold">
                                {cat.name} ({cat.items?.length || 0})
                            </span>
                        ))}
                    </div>
                );
            }
            case 'content':
                return <div className="line-clamp-2 text-xs text-slate-600" dangerouslySetInnerHTML={{ __html: (step as any).content || 'Metin içeriği girilmemiş.' }} />;
            case 'objectiveList': {
                const objItems = (step as any).items || [];
                return <span className="text-xs font-semibold text-amber-700">{objItems.length} Öğrenme Hedefi</span>;
            }
            case 'conceptExplanation': {
                const concItems = (step as any).items || (step as any).content?.items || [];
                const isKeyConceptsOnly = typeof step.title === 'string'
                    ? !/açıklama|tanım/i.test(step.title)
                    : true;
                return (
                    <span className="text-xs font-semibold text-indigo-700">
                        {concItems.length} {isKeyConceptsOnly ? 'Anahtar Kavram' : 'Kavram ve Tanım'}
                    </span>
                );
            }
            case 'matching':
            case 'conceptMatching': {
                const matchPairs = (step as any).pairs || [];
                return <span className="text-xs font-semibold text-indigo-700">{matchPairs.length} Kavram - Tanım Eşleşmesi</span>;
            }
            case 'flashcard': {
                const cards = (step as any).cards || [];
                return <span className="text-xs font-semibold text-emerald-700">{cards.length} Bilgi Kartı</span>;
            }
            case 'trueFalseList': {
                const tfQuestions = (step as any).questions || [];
                return (
                    <div className="flex flex-wrap items-center gap-1.5 text-xs text-slate-600">
                        <span className="font-semibold text-purple-700">{tfQuestions.length} İfade</span>
                        {tfQuestions.slice(0, 2).map((q: any, idx: number) => (
                            <span key={idx} className="text-[10px] px-1.5 py-0.5 rounded bg-slate-100 border border-slate-200 text-slate-700 truncate max-w-[140px]">
                                {q.isTrue ? '✓' : '✗'} {q.statement}
                            </span>
                        ))}
                    </div>
                );
            }
            case 'mcq':
                return (
                    <div className="flex flex-col gap-1 text-xs">
                        <div className="text-slate-700 font-medium line-clamp-1">{(step as any).question}</div>
                        <div className="flex flex-wrap gap-1">
                            {(step as any).options?.slice(0, 4).map((opt: string, i: number) => (
                                <span
                                    key={i}
                                    className={cn(
                                        'px-1.5 py-0.5 rounded text-[10px] border',
                                        opt === (step as any).correctAnswer
                                            ? 'bg-emerald-50 border-emerald-200 text-emerald-700 font-bold'
                                            : 'bg-slate-100 border-slate-200 text-slate-600'
                                    )}
                                >
                                    {opt}
                                </span>
                            ))}
                        </div>
                    </div>
                );
            case 'tf':
                return (
                    <div className="flex items-center gap-2 text-xs text-slate-700">
                        <span className="truncate max-w-[280px]">{(step as any).statement}</span>
                        <Badge
                            variant="outline"
                            className={cn('text-[9px] px-1.5 py-0', (step as any).isTrue ? 'border-emerald-200 bg-emerald-50 text-emerald-700' : 'border-rose-200 bg-rose-50 text-rose-700')}
                        >
                            {(step as any).isTrue ? 'Doğru' : 'Yanlış'}
                        </Badge>
                    </div>
                );
            case 'fitb':
                return (
                    <div className="flex items-center gap-2 text-xs text-slate-700">
                        <span className="truncate max-w-[240px]">{(step as any).sentenceWithBlank}</span>
                        <span className="text-amber-700 font-bold text-[10px]">Cevap: {(step as any).correctAnswer}</span>
                    </div>
                );
            case 'sentenceScramble':
                return <span className="text-xs text-cyan-700 truncate block max-w-[280px]">Düzgün Cümle: {(step as any).correctSentence}</span>;
            case 'anagramGame':
            case 'anagramFlashcard': {
                const anagCards = (step as any).cards || [];
                return <span className="text-xs font-semibold text-fuchsia-700">{anagCards.length} Kelime Kartı</span>;
            }
            case 'visual':
                return (step as any).imageUrl ? (
                    <div className="relative h-10 w-16 rounded-lg overflow-hidden border border-slate-200 bg-slate-100">
                        <img src={transformGoogleDriveImageUrl((step as any).imageUrl)} alt={step.title} className="w-full h-full object-cover" />
                    </div>
                ) : (
                    <span className="text-xs text-slate-500">Görsel URL eklenmemiş</span>
                );
            case 'video':
                return <span className="text-xs text-rose-600 truncate block max-w-[240px]">{(step as any).url || 'Video bağlantısı eklenmemiş'}</span>;
            case 'activityLink':
                return (
                    <div className="flex items-center gap-2">
                        <Badge variant="outline" className="text-[10px] bg-orange-50 text-orange-700 border-orange-200">
                            🎮 {(step as any).activityLabel || (step as any).title}
                        </Badge>
                        <span className="text-slate-500 font-mono text-[10px]">{(step as any).activityType}</span>
                    </div>
                );
            case 'miniGame': {
                const gameStep = step as any;
                const qCount = gameStep.questions?.length || 0;
                const tpl = gameStep.gameTemplate || 'carkifelek';
                const tplNames: Record<string, string> = {
                    carkifelek: '🎡 Çarkıfelek',
                    'kutuyu-ac': '🎁 Kutuyu Aç',
                    penalti: '⚽ Penaltı',
                    balon: '🎈 Balon Patlatma',
                    kostebek: '🦔 Köstebek Vurmaca',
                    milyoner: '💰 Milyoner',
                    'dogru-yanlis': '⚡ Doğru/Yanlış',
                    yarisma: '🏆 Bilgi Yarışması'
                };
                return (
                    <div className="flex items-center gap-2 text-xs">
                        <Badge variant="outline" className="text-[10px] bg-amber-50 text-amber-700 border-amber-200">
                            {tplNames[tpl] || '🎮 Mini Oyun'}
                        </Badge>
                        <span className="text-slate-700 font-semibold">{qCount} Soru</span>
                        <span className="text-slate-500 text-[10px]">({gameStep.timeLimit || 30} sn)</span>
                    </div>
                );
            }
            default:
                return null;
        }
    };

    const isPublished = step.isPublished ?? true;
    const meta = getTypeMeta();

    return (
        <div ref={setNodeRef} style={style} className="group">
            <Card
                className={cn(
                    'border-2 border-b-[4px] transition-all duration-200 rounded-2xl overflow-hidden shadow-sm',
                    isPublished
                        ? 'bg-white hover:border-indigo-300 border-slate-200'
                        : 'bg-amber-50/40 border-dashed border-amber-300 opacity-85 hover:opacity-100'
                )}
            >
                <div className="flex flex-wrap sm:flex-nowrap items-center p-3 sm:p-4 gap-3">
                    {/* Sıralama Taşıma Çubuğu */}
                    <div className="flex flex-col items-center gap-1 flex-shrink-0">
                        <button
                            className="touch-none p-1.5 hover:bg-slate-100 rounded-lg text-slate-400 hover:text-slate-700 cursor-grab active:cursor-grabbing transition-colors"
                            {...listeners}
                            {...attributes}
                            title="Sürükleyip Bırak"
                        >
                            <Grip className="h-4 w-4" />
                        </button>
                    </div>

                    {/* Sıra Numarası ve İkon */}
                    <div className="flex items-center gap-2.5 flex-shrink-0">
                        <span className="flex h-7 w-7 items-center justify-center rounded-xl bg-slate-100 text-slate-700 text-xs font-black font-mono border border-slate-200">
                            {order}
                        </span>
                        <div className="p-2 rounded-xl bg-slate-50 border border-slate-200">{meta.icon}</div>
                    </div>

                    {/* İçerik ve Başlık */}
                    <div className="flex-1 min-w-0 pr-2">
                        <div className="flex items-center gap-2 mb-1 flex-wrap">
                            <h4 className={cn('text-sm font-black truncate transition-colors', isPublished ? 'text-slate-900' : 'text-slate-600')}>
                                {step.title || 'Başlıksız Adım'}
                            </h4>
                            <Badge variant="outline" className={cn('text-[10px] font-bold px-2 py-0 border', meta.color)}>
                                {meta.label}
                            </Badge>
                            {typeof step.durationMinutes === 'number' && step.durationMinutes > 0 && (
                                <Badge variant="outline" className="text-[10px] font-bold px-2 py-0 border-amber-200 bg-amber-50 text-amber-800 gap-1">
                                    <Clock className="w-2.5 h-2.5" /> {step.durationMinutes} dk
                                </Badge>
                            )}
                            {step.teacherNote?.trim() && (
                                <Badge
                                    variant="outline"
                                    title={step.teacherNote.trim()}
                                    className="text-[10px] font-bold px-2 py-0 border-indigo-200 bg-indigo-50 text-indigo-700 gap-1 max-w-[140px]"
                                >
                                    <StickyNote className="w-2.5 h-2.5 shrink-0" />
                                    <span className="truncate">Öğretmen Notu</span>
                                </Badge>
                            )}
                            {!isPublished && (
                                <Badge className="text-[10px] font-bold px-2 py-0 bg-amber-100 border border-amber-300 text-amber-800 gap-1 flex items-center">
                                    <EyeOff className="w-2.5 h-2.5" /> Öğrencide Gizli
                                </Badge>
                            )}
                        </div>
                        <div>{renderContentPreview()}</div>
                    </div>

                    {/* Hızlı Yukarı/Aşağı Butonları */}
                    <div className="flex sm:flex-col gap-0.5 flex-shrink-0">
                        <Button
                            variant="ghost"
                            size="icon"
                            disabled={isFirst}
                            onClick={onMoveUp}
                            className="h-6 w-6 text-slate-500 hover:text-slate-900 hover:bg-slate-100 disabled:opacity-25 cursor-pointer"
                            title="Yukarı Taşı"
                        >
                            <ChevronUp className="h-3.5 w-3.5" />
                        </Button>
                        <Button
                            variant="ghost"
                            size="icon"
                            disabled={isLast}
                            onClick={onMoveDown}
                            className="h-6 w-6 text-slate-500 hover:text-slate-900 hover:bg-slate-100 disabled:opacity-25 cursor-pointer"
                            title="Aşağı Taşı"
                        >
                            <ChevronDown className="h-3.5 w-3.5" />
                        </Button>
                    </div>

                    {/* Eylem Butonları */}
                    <div className="flex items-center gap-1 flex-shrink-0">
                        <Button
                            variant="ghost"
                            size="icon"
                            className={cn(
                                'h-8 w-8 rounded-lg transition-all cursor-pointer',
                                isPublished
                                    ? 'text-slate-500 hover:bg-slate-100 hover:text-slate-900'
                                    : 'text-amber-700 bg-amber-100 border border-amber-300 hover:bg-amber-200'
                            )}
                            onClick={onTogglePublish}
                            title={isPublished ? 'Öğrencide Gizle (Sadece Öğretmene Göster)' : 'Öğrenciye Aç (Herkes Görsün)'}
                        >
                            {isPublished ? <Eye className="h-4 w-4 text-emerald-600" /> : <EyeOff className="h-4 w-4 text-amber-700" />}
                        </Button>

                        <Button
                            variant="ghost"
                            size="icon"
                            className="h-8 w-8 text-slate-500 hover:bg-slate-100 hover:text-slate-900 rounded-lg cursor-pointer"
                            onClick={onDuplicate}
                            title="Klonla (Çoğalt)"
                        >
                            <Copy className="h-4 w-4" />
                        </Button>

                        <Button
                            variant="ghost"
                            size="icon"
                            className="h-8 w-8 text-indigo-600 hover:bg-indigo-50 hover:text-indigo-700 rounded-lg cursor-pointer"
                            onClick={onEdit}
                            title="Düzenle"
                        >
                            <FilePenLine className="h-4 w-4" />
                        </Button>

                        <Button
                            variant="ghost"
                            size="icon"
                            className="h-8 w-8 text-slate-400 hover:bg-rose-50 hover:text-rose-600 rounded-lg cursor-pointer"
                            onClick={onDelete}
                            title="Sil"
                        >
                            <Trash2 className="h-4 w-4" />
                        </Button>
                    </div>
                </div>
            </Card>
        </div>
    );
}
