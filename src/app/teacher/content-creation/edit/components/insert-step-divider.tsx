'use client';

import type { LessonStep } from '@/lib/types';
import {
    DropdownMenu,
    DropdownMenuContent,
    DropdownMenuItem,
    DropdownMenuLabel,
    DropdownMenuSeparator,
    DropdownMenuTrigger
} from '@/components/ui/dropdown-menu';
import { BookOpen, Gamepad2, Image as ImageIcon, Plus, Puzzle, Shuffle, Sparkles } from 'lucide-react';

export interface InsertStepDividerProps {
    onAddStep: (type: LessonStep['type'], title: string, atIndex?: number) => void;
    onOpenLibrary: (filter: any, multiSelect: boolean, stepType: any, atIndex?: number) => void;
    onOpenAi?: (atIndex: number) => void;
    onOpenGameSelector?: (atIndex: number) => void;
    onOpenRegisteredAssets?: () => void;
    onImportSavedTopicNotes?: (atIndex?: number) => void;
    insertIndex: number;
}

/**
 * Touch-accessible divider row rendered between lesson step cards to insert narration or evaluation steps.
 */
export function InsertStepDivider({
    onAddStep,
    onOpenLibrary,
    onOpenAi,
    onOpenGameSelector,
    onImportSavedTopicNotes,
    insertIndex
}: InsertStepDividerProps) {
    return (
        <div className="relative py-2 group flex items-center justify-center">
            <div className="absolute inset-x-0 h-px bg-white/10 md:bg-white/5 group-hover:bg-gradient-to-r group-hover:from-transparent group-hover:via-indigo-500/50 group-hover:to-transparent transition-all duration-300" />

            <div className="relative z-10 opacity-100 md:opacity-0 md:group-hover:opacity-100 transition-all duration-200 transform md:scale-95 md:group-hover:scale-100 flex flex-wrap justify-center items-center gap-2">
                {/* 1. Anlatım Ekle */}
                <DropdownMenu>
                    <DropdownMenuTrigger asChild>
                        <button
                            type="button"
                            className="flex items-center gap-1.5 px-3 py-1 rounded-full bg-slate-900 border border-indigo-500/40 text-indigo-300 hover:text-white hover:bg-indigo-600 hover:border-indigo-400 text-xs font-bold shadow-lg shadow-indigo-950/80 cursor-pointer transition-all"
                        >
                            <Plus className="h-3.5 w-3.5" /> Anlatım Ekle
                        </button>
                    </DropdownMenuTrigger>
                    <DropdownMenuContent className="bg-slate-950 border border-white/15 text-white w-64 max-h-[80vh] overflow-y-auto rounded-2xl shadow-2xl p-2 z-50 scrollbar-thin scrollbar-thumb-white/20">
                        <DropdownMenuItem
                            onClick={() => onOpenAi?.(insertIndex)}
                            className="text-xs font-black text-yellow-300 focus:bg-indigo-600 focus:text-white rounded-lg cursor-pointer px-2.5 py-2 mb-1 bg-indigo-950/50 border border-indigo-500/30"
                        >
                            <Sparkles className="w-4 h-4 mr-2 text-yellow-400 animate-pulse" /> ✨ AI Stüdyosu ile Üret...
                        </DropdownMenuItem>
                        <DropdownMenuSeparator className="bg-white/10 my-1" />
                        <DropdownMenuLabel className="text-[11px] font-black uppercase text-indigo-400 tracking-wider px-2 py-1">
                            Anlatım Adımları
                        </DropdownMenuLabel>
                        {[
                            { label: '📑 Konu Başlıkları Kartları', type: 'topicOutline' as LessonStep['type'], title: '📑 Konu Başlıkları' },
                            { label: '🤔 Giriş Sorusu (Dikkat Çekme)', type: 'hookQuestion' as LessonStep['type'], title: 'Derse Başlarken: Bir Düşünelim!' },
                            { label: '💭 Açık Uçlu Düşün & Tartış (3 Soru)', type: 'openEndedQuestions' as LessonStep['type'], title: '💭 Düşün, Tartış, Keşfet!' },
                            { label: '🧩 Paragraf Boşluk Doldurma (Cloze)', type: 'clozeParagraph' as LessonStep['type'], title: '🧩 Paragraf Boşluk Doldurma' },
                            { label: '📁 Kategorilere Yerleştirme (Oyun)', type: 'categorySort' as LessonStep['type'], title: '📁 Kategorilere Yerleştirme Oyunu' },
                            { label: '📊 Kategori & Tablo', type: 'categoryTable' as LessonStep['type'], title: 'Konu Sınıflandırma Tablosu' },
                            { label: '🪜 Adım Adım Süreç & Yol', type: 'processFlow' as LessonStep['type'], title: 'Adım Adım Yol Haritası' },
                            { label: '✏️ Defterimize Yazalım', type: 'notebookNote' as LessonStep['type'], title: 'Defterimize Yazalım' },
                            { label: '💡 Kavram Açıklamaları', type: 'conceptExplanation' as LessonStep['type'], title: 'Kavram Açıklamaları' },
                            { label: '🔲 4 Boyut Konu Matrisi', type: 'conceptMatrix' as LessonStep['type'], title: '4 Boyutta Konu Analizi' },
                            { label: '🎯 Öğrenme Hedefleri', type: 'objectiveList' as LessonStep['type'], title: 'Öğrenme Hedefleri' },
                            { label: '📑 Akordiyon Özet', type: 'accordion' as LessonStep['type'], title: 'Akordiyon Özet' },
                            { label: '📄 Metin & Cümleler', type: 'content' as LessonStep['type'], title: 'Metin İçeriği' },
                            { label: '🎬 Video Slaytı (YouTube)', type: 'video' as LessonStep['type'], title: 'Video Anlatım' },
                            { label: '🖼️ Görsel / Resim (Drive Linki, URL)', type: 'visual' as LessonStep['type'], title: 'Görsel İnceleme' },
                            { label: '🌐 Web Simülasyonu (iFrame)', type: 'iframe' as LessonStep['type'], title: 'İnteraktif Simülasyon' },
                            { label: '💻 İnteraktif HTML Slayt', type: 'htmlSlide' as LessonStep['type'], title: 'İnteraktif Sunum' },
                            { label: '📑 PDF / Sunu Slaytı (Drive, Canva, Link)', type: 'pdfSlide' as LessonStep['type'], title: 'PDF / Sunu Slaytı' }
                        ].map(opt => (
                            <DropdownMenuItem
                                key={opt.label}
                                onClick={() => onAddStep(opt.type!, opt.title!, insertIndex)}
                                className="text-xs font-semibold focus:bg-indigo-600 focus:text-white rounded-lg cursor-pointer px-2.5 py-1.5"
                            >
                                {opt.label}
                            </DropdownMenuItem>
                        ))}
                        {onOpenLibrary && (
                            <>
                                <DropdownMenuSeparator className="bg-white/10 my-1" />
                                <DropdownMenuLabel className="text-[11px] font-black uppercase text-amber-400 tracking-wider px-2 py-1">
                                    📚 Veri Bankasından
                                </DropdownMenuLabel>
                                <DropdownMenuItem
                                    onClick={() => onOpenLibrary(['concept'], true, 'conceptExplanation', insertIndex)}
                                    className="text-xs font-semibold text-cyan-300 focus:bg-cyan-600/20 focus:text-white rounded-lg cursor-pointer px-2.5 py-1.5"
                                >
                                    <BookOpen className="w-3.5 h-3.5 mr-2 text-cyan-400" /> Veri Bankasından Kavram Kartları
                                </DropdownMenuItem>
                                <DropdownMenuItem
                                    onClick={() => onOpenLibrary(['definition'], true, 'flashcard', insertIndex)}
                                    className="text-xs font-semibold text-emerald-300 focus:bg-emerald-600/20 focus:text-white rounded-lg cursor-pointer px-2.5 py-1.5"
                                >
                                    <BookOpen className="w-3.5 h-3.5 mr-2 text-emerald-400" /> Veri Bankasından Bilgi Kartları
                                </DropdownMenuItem>
                                <DropdownMenuItem
                                    onClick={() => onOpenLibrary(['images'], true, 'visual', insertIndex)}
                                    className="text-xs font-semibold text-teal-300 focus:bg-teal-600/20 focus:text-white rounded-lg cursor-pointer px-2.5 py-1.5"
                                >
                                    <ImageIcon className="w-3.5 h-3.5 mr-2 text-teal-400" /> Arşivden Görsel Ekle...
                                </DropdownMenuItem>
                                {onImportSavedTopicNotes && (
                                    <DropdownMenuItem
                                        onClick={() => onImportSavedTopicNotes(insertIndex)}
                                        className="text-xs font-semibold text-violet-300 focus:bg-violet-600/20 focus:text-white rounded-lg cursor-pointer px-2.5 py-1.5"
                                    >
                                        <BookOpen className="w-3.5 h-3.5 mr-2 text-violet-400" /> Veri Bankasından Defter Notu & Kavramlar
                                    </DropdownMenuItem>
                                )}
                            </>
                        )}
                    </DropdownMenuContent>
                </DropdownMenu>

                {/* 2. Değerlendirme Ekle */}
                <DropdownMenu>
                    <DropdownMenuTrigger asChild>
                        <button
                            type="button"
                            className="flex items-center gap-1.5 px-3 py-1 rounded-full bg-slate-900 border border-purple-500/40 text-purple-300 hover:text-white hover:bg-purple-600 hover:border-purple-400 text-xs font-bold shadow-lg shadow-purple-950/80 cursor-pointer transition-all"
                        >
                            <Plus className="h-3.5 w-3.5" /> Değerlendirme Ekle
                        </button>
                    </DropdownMenuTrigger>
                    <DropdownMenuContent className="bg-slate-950 border border-white/15 text-white w-64 max-h-[80vh] overflow-y-auto rounded-2xl shadow-2xl p-2 z-50 scrollbar-thin scrollbar-thumb-white/20">
                        <DropdownMenuLabel className="text-[11px] font-black uppercase text-purple-400 tracking-wider px-2 py-1">
                            🎮 Toplu Oyun & Değerlendirme
                        </DropdownMenuLabel>
                        {[
                            { label: '🎮 Toplu Test Arenası (Yarışma & Test Oyunu)', type: 'miniGame' as LessonStep['type'], title: '🎮 Değerlendirme & Test Oyunu' },
                            { label: '🧩 Paragraf Boşluk Doldurma (Cloze Oyunu)', type: 'clozeParagraph' as LessonStep['type'], title: '🧩 Paragraf Boşluk Doldurma' },
                            { label: '📁 Kategorilere Yerleştirme (3D Sandık Oyunu)', type: 'categorySort' as LessonStep['type'], title: '📁 Kategorilere Yerleştirme Oyunu' },
                            { label: '💭 Açık Uçlu Düşün & Tartış (Spiralli Defter)', type: 'openEndedQuestions' as LessonStep['type'], title: '💭 Düşün, Tartış, Keşfet!' },
                            { label: '✅/❌ Doğru / Yanlış Listesi (Toplu Ekran)', type: 'trueFalseList' as LessonStep['type'], title: 'Doğru/Yanlış Alıştırması' }
                        ].map(opt => (
                            <DropdownMenuItem
                                key={opt.label}
                                onClick={() => onAddStep(opt.type!, opt.title!, insertIndex)}
                                className="text-xs font-semibold focus:bg-purple-600 focus:text-white rounded-lg cursor-pointer px-2.5 py-1.5"
                            >
                                {opt.label}
                            </DropdownMenuItem>
                        ))}
                        {onOpenLibrary && (
                            <>
                                <DropdownMenuSeparator className="bg-white/10 my-1" />
                                <DropdownMenuLabel className="text-[11px] font-black uppercase text-amber-400 tracking-wider px-2 py-1">
                                    📚 Veri Bankasından
                                </DropdownMenuLabel>
                                <DropdownMenuItem
                                    onClick={() => onOpenLibrary(['definition'], true, 'matching', insertIndex)}
                                    className="text-xs font-bold text-amber-300 focus:bg-amber-600/20 focus:text-white rounded-lg cursor-pointer px-2.5 py-1.5"
                                >
                                    <BookOpen className="w-3.5 h-3.5 mr-2 text-amber-400" /> Veri Bankasından Tanım Eşleştirme
                                </DropdownMenuItem>
                                <DropdownMenuItem
                                    onClick={() => onOpenLibrary(['concept'], true, 'anagramFlashcard', insertIndex)}
                                    className="text-xs font-bold text-fuchsia-300 focus:bg-fuchsia-600/20 focus:text-white rounded-lg cursor-pointer px-2.5 py-1.5"
                                >
                                    <Puzzle className="w-3.5 h-3.5 mr-2 text-fuchsia-400" /> 🔤 Veri Bankasından Anagram Kartları
                                </DropdownMenuItem>
                                <DropdownMenuItem
                                    onClick={() => onOpenLibrary(['concept'], true, 'anagramGame', insertIndex)}
                                    className="text-xs font-semibold text-purple-300 focus:bg-purple-600/20 focus:text-white rounded-lg cursor-pointer px-2.5 py-1.5"
                                >
                                    <Gamepad2 className="w-3.5 h-3.5 mr-2 text-purple-400" /> 🎮 Veri Bankasından Kelime Dehası
                                </DropdownMenuItem>
                                <DropdownMenuItem
                                    onClick={() => onOpenLibrary(['sentence'], true, 'sentenceScramble', insertIndex)}
                                    className="text-xs font-semibold text-cyan-300 focus:bg-cyan-600/20 focus:text-white rounded-lg cursor-pointer px-2.5 py-1.5"
                                >
                                    <Shuffle className="w-3.5 h-3.5 mr-2 text-cyan-400" /> Veri Bankasından Cümle Sıralama
                                </DropdownMenuItem>
                                <DropdownMenuItem
                                    onClick={() => onOpenLibrary(['questions'], true, 'questions', insertIndex)}
                                    className="text-xs font-semibold text-indigo-300 focus:bg-indigo-600/20 focus:text-white rounded-lg cursor-pointer px-2.5 py-1.5"
                                >
                                    <BookOpen className="w-3.5 h-3.5 mr-2 text-indigo-400" /> Soru Bankasından Soru Seç...
                                </DropdownMenuItem>
                            </>
                        )}
                        {onOpenGameSelector && (
                            <>
                                <DropdownMenuSeparator className="bg-white/10 my-1" />
                                <DropdownMenuItem
                                    onClick={() => onOpenGameSelector?.(insertIndex)}
                                    className="text-xs font-bold text-orange-300 focus:bg-orange-600 focus:text-white rounded-lg cursor-pointer px-2.5 py-2"
                                >
                                    <Gamepad2 className="w-4 h-4 mr-2 text-orange-400" /> 🎮 İnteraktif Oyun Ekle...
                                </DropdownMenuItem>
                            </>
                        )}
                    </DropdownMenuContent>
                </DropdownMenu>
            </div>
        </div>
    );
}
