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
                return { label: 'Giriş Sorusu', color: 'text-amber-400 border-amber-500/30 bg-amber-500/10', icon: <HelpCircle className="w-4 h-4 text-amber-400" /> };
            case 'openEndedQuestions':
                return { label: 'Açık Uçlu (3 Soru)', color: 'text-amber-400 border-amber-500/30 bg-amber-500/10', icon: <MessageSquare className="w-4 h-4 text-amber-400" /> };
            case 'clozeParagraph':
                return { label: 'Paragraf Boşluk', color: 'text-emerald-400 border-emerald-500/30 bg-emerald-500/10', icon: <FileText className="w-4 h-4 text-emerald-400" /> };
            case 'categorySort':
                return { label: 'Kategori Oyunu', color: 'text-purple-400 border-purple-500/30 bg-purple-500/10', icon: <Boxes className="w-4 h-4 text-purple-400" /> };
            case 'topicOutline':
                return { label: 'Konu Başlıkları', color: 'text-blue-400 border-blue-500/30 bg-blue-500/10', icon: <Layers className="w-4 h-4 text-blue-400" /> };
            case 'notebookNote':
                return { label: 'Defter Notu', color: 'text-emerald-400 border-emerald-500/30 bg-emerald-500/10', icon: <FileText className="w-4 h-4 text-emerald-400" /> };
            case 'processFlow':
                return { label: 'Süreç / Yol', color: 'text-blue-400 border-blue-500/30 bg-blue-500/10', icon: <Layers className="w-4 h-4 text-blue-400" /> };
            case 'conceptMatrix':
                return { label: '4 Boyut Matris', color: 'text-purple-400 border-purple-500/30 bg-purple-500/10', icon: <Brain className="w-4 h-4 text-purple-400" /> };
            case 'categoryTable':
                return { label: 'Kategori Tablosu', color: 'text-emerald-400 border-emerald-500/30 bg-emerald-500/10', icon: <Layers className="w-4 h-4 text-emerald-400" /> };
            case 'content':
                return { label: 'Metin', color: 'text-blue-400 border-blue-500/30 bg-blue-500/10', icon: <FileText className="w-4 h-4 text-blue-400" /> };
            case 'objectiveList':
                return { label: 'Hedefler', color: 'text-yellow-400 border-yellow-500/30 bg-yellow-500/10', icon: <GraduationCap className="w-4 h-4 text-yellow-400" /> };
            case 'conceptExplanation':
                return { label: 'Kavramlar', color: 'text-indigo-400 border-indigo-500/30 bg-indigo-500/10', icon: <Brain className="w-4 h-4 text-indigo-400" /> };
            case 'flashcard':
                return { label: 'Bilgi Kartı', color: 'text-emerald-400 border-emerald-500/30 bg-emerald-500/10', icon: <BookOpen className="w-4 h-4 text-emerald-400" /> };
            case 'trueFalseList':
                return { label: 'D/Y Listesi', color: 'text-purple-400 border-purple-500/30 bg-purple-500/10', icon: <HelpCircle className="w-4 h-4 text-purple-400" /> };
            case 'mcq':
                return { label: 'Çoktan Seçmeli', color: 'text-violet-400 border-violet-500/30 bg-violet-500/10', icon: <HelpCircle className="w-4 h-4 text-violet-400" /> };
            case 'tf':
                return { label: 'Doğru/Yanlış', color: 'text-rose-400 border-rose-500/30 bg-rose-500/10', icon: <HelpCircle className="w-4 h-4 text-rose-400" /> };
            case 'fitb':
                return { label: 'Boşluk Doldurma', color: 'text-amber-400 border-amber-500/30 bg-amber-500/10', icon: <HelpCircle className="w-4 h-4 text-amber-400" /> };
            case 'sentenceScramble':
                return { label: 'Cümle Düzeltme', color: 'text-cyan-400 border-cyan-500/30 bg-cyan-500/10', icon: <Shuffle className="w-4 h-4 text-cyan-400" /> };
            case 'anagramGame':
            case 'anagramFlashcard':
                return { label: 'Anagram', color: 'text-fuchsia-400 border-fuchsia-500/30 bg-fuchsia-500/10', icon: <Puzzle className="w-4 h-4 text-fuchsia-400" /> };
            case 'visual':
                return { label: 'Görsel', color: 'text-teal-400 border-teal-500/30 bg-teal-500/10', icon: <ImageIcon className="w-4 h-4 text-teal-400" /> };
            case 'video':
                return { label: 'Video', color: 'text-red-400 border-red-500/30 bg-red-500/10', icon: <Video className="w-4 h-4 text-red-400" /> };
            case 'activityLink':
                return { label: 'Oyun', color: 'text-orange-400 border-orange-500/30 bg-orange-500/10', icon: <Gamepad2 className="w-4 h-4 text-orange-400" /> };
            case 'miniGame':
                return { label: 'İnteraktif Oyun', color: 'text-amber-400 border-amber-500/30 bg-amber-500/10', icon: <Gamepad2 className="w-4 h-4 text-amber-400" /> };
            case 'htmlSlide':
                return { label: 'HTML Slayt', color: 'text-sky-400 border-sky-500/30 bg-sky-500/10', icon: <FileText className="w-4 h-4 text-sky-400" /> };
            case 'pdfSlide':
                return { label: 'PDF / Sunum', color: 'text-rose-400 border-rose-500/30 bg-rose-500/10', icon: <FileText className="w-4 h-4 text-rose-400" /> };
            case 'matching':
            case 'conceptMatching':
                return { label: 'Eşleştirme', color: 'text-indigo-400 border-indigo-500/30 bg-indigo-500/10', icon: <Shuffle className="w-4 h-4 text-indigo-400" /> };
            case 'accordion':
                return { label: 'Özet', color: 'text-emerald-400 border-emerald-500/30 bg-emerald-500/10', icon: <Layers className="w-4 h-4 text-emerald-400" /> };
            default:
                return { label: step.type, color: 'text-slate-400 border-white/10 bg-white/5', icon: <BookOpen className="w-4 h-4 text-slate-400" /> };
        }
    };

    const renderContentPreview = () => {
        switch (step.type) {
            case 'hookQuestion':
                return <span className="text-xs font-semibold text-amber-300">🤔 {(step as any).question || 'Merak & Giriş Sorusu'}</span>;
            case 'openEndedQuestions': {
                const oQuestions = (step as any).questions || [];
                return <span className="text-xs font-semibold text-amber-300">💭 {oQuestions.length} Açık Uçlu Düşünme Sorusu</span>;
            }
            case 'clozeParagraph': {
                const bCount = ((step as any).blanks || []).length;
                return <span className="text-xs font-semibold text-emerald-300">🧩 {bCount} Boşluklu Paragraf Doldurma</span>;
            }
            case 'categorySort': {
                const cCount = ((step as any).categories || []).length;
                const iCount = ((step as any).items || []).length;
                return <span className="text-xs font-semibold text-purple-300">📁 {cCount} Kategori • {iCount} Yerleştirilecek Madde</span>;
            }
            case 'topicOutline': {
                const outlineItems = (step as any).items || [];
                return <span className="text-xs font-semibold text-blue-300">📑 {outlineItems.length} Başlık Kartı</span>;
            }
            case 'notebookNote': {
                const notesList = (step as any).notes || [];
                return <span className="text-xs font-semibold text-emerald-300">✏️ {notesList.length} Defter Maddesi (⏱️ {(step as any).suggestedMinutes || 3} dk)</span>;
            }
            case 'processFlow': {
                const flowSteps = (step as any).steps || [];
                return <span className="text-xs font-semibold text-blue-300">🪜 {flowSteps.length} Aşamalı Süreç</span>;
            }
            case 'conceptMatrix': {
                const matrixQuads = (step as any).quadrants || [];
                return <span className="text-xs font-semibold text-purple-300">🔲 {matrixQuads.length} Boyutlu Analiz</span>;
            }
            case 'categoryTable': {
                const categoriesList = (step as any).categories || [];
                return (
                    <div className="flex flex-wrap items-center gap-1.5 text-xs text-slate-300">
                        <span className="font-bold text-emerald-400">📊 {categoriesList.length} Kategori:</span>
                        {categoriesList.slice(0, 3).map((cat: any, i: number) => (
                            <span key={i} className="text-[10px] px-1.5 py-0.5 rounded bg-slate-950 border border-white/10 text-white font-semibold">
                                {cat.name} ({cat.items?.length || 0})
                            </span>
                        ))}
                    </div>
                );
            }
            case 'content':
                return <div className="line-clamp-2 text-xs text-slate-400" dangerouslySetInnerHTML={{ __html: (step as any).content || 'Metin içeriği girilmemiş.' }} />;
            case 'objectiveList': {
                const objItems = (step as any).items || [];
                return <span className="text-xs font-semibold text-yellow-400/80">{objItems.length} Öğrenme Hedefi</span>;
            }
            case 'conceptExplanation': {
                const concItems = (step as any).items || (step as any).content?.items || [];
                return <span className="text-xs font-semibold text-indigo-300">{concItems.length} Kavram ve Tanım</span>;
            }
            case 'matching':
            case 'conceptMatching': {
                const matchPairs = (step as any).pairs || [];
                return <span className="text-xs font-semibold text-indigo-300">{matchPairs.length} Kavram - Tanım Eşleşmesi</span>;
            }
            case 'flashcard': {
                const cards = (step as any).cards || [];
                return <span className="text-xs font-semibold text-emerald-300">{cards.length} Bilgi Kartı</span>;
            }
            case 'trueFalseList': {
                const tfQuestions = (step as any).questions || [];
                return (
                    <div className="flex flex-wrap items-center gap-1.5 text-xs text-slate-400">
                        <span className="font-semibold text-purple-300">{tfQuestions.length} İfade</span>
                        {tfQuestions.slice(0, 2).map((q: any, idx: number) => (
                            <span key={idx} className="text-[10px] px-1.5 py-0.5 rounded bg-slate-950 border border-white/5 text-slate-400 truncate max-w-[140px]">
                                {q.isTrue ? '✓' : '✗'} {q.statement}
                            </span>
                        ))}
                    </div>
                );
            }
            case 'mcq':
                return (
                    <div className="flex flex-col gap-1 text-xs">
                        <div className="text-slate-300 font-medium line-clamp-1">{(step as any).question}</div>
                        <div className="flex flex-wrap gap-1">
                            {(step as any).options?.slice(0, 4).map((opt: string, i: number) => (
                                <span
                                    key={i}
                                    className={cn(
                                        'px-1.5 py-0.5 rounded text-[10px] border',
                                        opt === (step as any).correctAnswer
                                            ? 'bg-emerald-500/10 border-emerald-500/30 text-emerald-400 font-bold'
                                            : 'bg-slate-950 border-white/5 text-slate-500'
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
                    <div className="flex items-center gap-2 text-xs text-slate-300">
                        <span className="truncate max-w-[280px]">{(step as any).statement}</span>
                        <Badge
                            variant="outline"
                            className={cn('text-[9px] px-1.5 py-0', (step as any).isTrue ? 'border-emerald-500/40 text-emerald-400' : 'border-rose-500/40 text-rose-400')}
                        >
                            {(step as any).isTrue ? 'Doğru' : 'Yanlış'}
                        </Badge>
                    </div>
                );
            case 'fitb':
                return (
                    <div className="flex items-center gap-2 text-xs text-slate-300">
                        <span className="truncate max-w-[240px]">{(step as any).sentenceWithBlank}</span>
                        <span className="text-amber-400 font-bold text-[10px]">Cevap: {(step as any).correctAnswer}</span>
                    </div>
                );
            case 'sentenceScramble':
                return <span className="text-xs text-cyan-300 truncate block max-w-[280px]">Düzgün Cümle: {(step as any).correctSentence}</span>;
            case 'anagramGame':
            case 'anagramFlashcard': {
                const anagCards = (step as any).cards || [];
                return <span className="text-xs font-semibold text-fuchsia-300">{anagCards.length} Kelime Kartı</span>;
            }
            case 'visual':
                return (step as any).imageUrl ? (
                    <div className="relative h-10 w-16 rounded-lg overflow-hidden border border-white/10 bg-slate-950">
                        <img src={transformGoogleDriveImageUrl((step as any).imageUrl)} alt={step.title} className="w-full h-full object-cover" />
                    </div>
                ) : (
                    <span className="text-xs text-slate-500">Görsel URL eklenmemiş</span>
                );
            case 'video':
                return <span className="text-xs text-rose-400/80 truncate block max-w-[240px]">{(step as any).url || 'Video bağlantısı eklenmemiş'}</span>;
            case 'activityLink':
                return (
                    <div className="flex items-center gap-2">
                        <Badge variant="outline" className="text-[10px] bg-orange-500/20 text-orange-300 border-orange-500/40">
                            🎮 {(step as any).activityLabel || (step as any).title}
                        </Badge>
                        <span className="text-slate-400 font-mono text-[10px]">{(step as any).activityType}</span>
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
                        <Badge variant="outline" className="text-[10px] bg-amber-500/20 text-amber-300 border-amber-500/40">
                            {tplNames[tpl] || '🎮 Mini Oyun'}
                        </Badge>
                        <span className="text-slate-300 font-semibold">{qCount} Soru</span>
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
                    'backdrop-blur-xl border transition-all duration-200 rounded-2xl overflow-hidden shadow-lg',
                    isPublished
                        ? 'bg-slate-900/80 hover:bg-slate-900 border-white/10 hover:border-indigo-500/40 hover:shadow-indigo-950/30'
                        : 'bg-slate-950/40 border-slate-800/40 opacity-50 hover:opacity-100'
                )}
            >
                <div className="flex flex-wrap sm:flex-nowrap items-center p-3 sm:p-4 gap-3">
                    {/* Sıralama Taşıma Çubuğu */}
                    <div className="flex flex-col items-center gap-1 flex-shrink-0">
                        <button
                            className="touch-none p-1.5 hover:bg-white/10 rounded-lg text-slate-500 hover:text-white cursor-grab active:cursor-grabbing transition-colors"
                            {...listeners}
                            {...attributes}
                            title="Sürükleyip Bırak"
                        >
                            <Grip className="h-4 w-4" />
                        </button>
                    </div>

                    {/* Sıra Numarası ve İkon */}
                    <div className="flex items-center gap-2.5 flex-shrink-0">
                        <span className="flex h-7 w-7 items-center justify-center rounded-xl bg-slate-950 text-slate-400 text-xs font-black font-mono border border-white/10 shadow-inner">
                            {order}
                        </span>
                        <div className="p-2 rounded-xl bg-slate-950 border border-white/10">{meta.icon}</div>
                    </div>

                    {/* İçerik ve Başlık */}
                    <div className="flex-1 min-w-0 pr-2">
                        <div className="flex items-center gap-2 mb-1 flex-wrap">
                            <h4 className={cn('text-sm font-black truncate transition-colors', isPublished ? 'text-white' : 'text-slate-400')}>
                                {step.title || 'Başlıksız Adım'}
                            </h4>
                            <Badge variant="outline" className={cn('text-[10px] font-bold px-2 py-0 border', meta.color)}>
                                {meta.label}
                            </Badge>
                            {!isPublished && (
                                <Badge className="text-[10px] font-bold px-2 py-0 bg-amber-500/15 border-amber-500/30 text-amber-400 gap-1 flex items-center">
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
                            className="h-6 w-6 text-slate-500 hover:text-white hover:bg-white/10 disabled:opacity-20"
                            title="Yukarı Taşı"
                        >
                            <ChevronUp className="h-3.5 w-3.5" />
                        </Button>
                        <Button
                            variant="ghost"
                            size="icon"
                            disabled={isLast}
                            onClick={onMoveDown}
                            className="h-6 w-6 text-slate-500 hover:text-white hover:bg-white/10 disabled:opacity-20"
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
                                'h-8 w-8 rounded-lg transition-all',
                                isPublished
                                    ? 'text-slate-400 hover:bg-white/10 hover:text-white'
                                    : 'text-amber-400 bg-amber-500/10 border border-amber-500/25 hover:bg-amber-500/20'
                            )}
                            onClick={onTogglePublish}
                            title={isPublished ? 'Öğrencide Gizle (Sadece Öğretmene Göster)' : 'Öğrenciye Aç (Herkes Görsün)'}
                        >
                            {isPublished ? <Eye className="h-4 w-4 text-emerald-400" /> : <EyeOff className="h-4 w-4 text-amber-400" />}
                        </Button>

                        <Button
                            variant="ghost"
                            size="icon"
                            className="h-8 w-8 text-slate-400 hover:bg-white/10 hover:text-white rounded-lg"
                            onClick={onDuplicate}
                            title="Klonla (Çoğalt)"
                        >
                            <Copy className="h-4 w-4" />
                        </Button>

                        <Button
                            variant="ghost"
                            size="icon"
                            className="h-8 w-8 text-amber-400 hover:bg-amber-500/20 hover:text-amber-300 rounded-lg"
                            onClick={onEdit}
                            title="Yapay Zekâ ile Düzenle / İyileştir"
                        >
                            <Sparkles className="h-4 w-4 text-yellow-300 animate-pulse" />
                        </Button>

                        <Button
                            variant="ghost"
                            size="icon"
                            className="h-8 w-8 text-slate-400 hover:bg-white/10 hover:text-white rounded-lg"
                            onClick={onEdit}
                            title="Düzenle"
                        >
                            <FilePenLine className="h-4 w-4" />
                        </Button>

                        <Button
                            variant="ghost"
                            size="icon"
                            className="h-8 w-8 text-slate-400 hover:bg-rose-500/20 hover:text-rose-400 rounded-lg"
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
