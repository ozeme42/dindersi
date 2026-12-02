'use client';

import { motion, AnimatePresence } from 'framer-motion';
import { BookOpen, Check, Copy, Loader2, Search, Volume2, VolumeX, X } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { Textarea } from '@/components/ui/textarea';
import { isLightPresentationTheme, type PresentationThemeId } from '@/lib/presentation-themes';
import { cn } from '@/lib/utils';

export interface SourceTextDrawerProps {
    isOpen: boolean;
    onClose: () => void;
    presentationTheme: PresentationThemeId;
    topicTitle: string;
    sourceText: string;
    editableSourceText: string;
    onEditableSourceTextChange: (value: string) => void;
    isEditingSourceText: boolean;
    onToggleEditingSourceText: () => void;
    onStartAddingSourceText: () => void;
    isSavingSourceText: boolean;
    onSaveSourceText: () => void;
    sourceTextSize: 'sm' | 'md' | 'lg' | 'xl';
    onSourceTextSizeChange: (size: 'sm' | 'md' | 'lg' | 'xl') => void;
    sourceSearchQuery: string;
    onSourceSearchQueryChange: (query: string) => void;
    isSpeakingSource: boolean;
    onToggleSpeakSourceText: () => void;
    onCopySourceText: () => void;
}

const SIZE_CLASS_MAP: Record<'sm' | 'md' | 'lg' | 'xl', string> = {
    sm: 'text-sm leading-relaxed',
    md: 'text-base md:text-lg leading-relaxed',
    lg: 'text-lg md:text-xl leading-relaxed',
    xl: 'text-xl md:text-2xl leading-loose'
};

const SIZE_ORDER: ('sm' | 'md' | 'lg' | 'xl')[] = ['sm', 'md', 'lg', 'xl'];

function renderHighlightedSource(text: string, queryStr: string) {
    const qTrim = queryStr.trim();
    if (!qTrim) return text;
    const escaped = qTrim.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
    const parts = text.split(new RegExp(`(${escaped})`, 'gi'));
    return parts.map((part, idx) =>
        part.toLowerCase() === qTrim.toLowerCase() ? (
            <mark key={idx} className="bg-amber-300 text-slate-950 px-1 rounded font-bold">
                {part}
            </mark>
        ) : (
            <span key={idx}>{part}</span>
        )
    );
}

/**
 * Slide-over Source Text & Summary drawer for Smartboard Presentation mode (shortcut: K).
 */
export function SourceTextDrawer({
    isOpen,
    onClose,
    presentationTheme,
    topicTitle,
    sourceText,
    editableSourceText,
    onEditableSourceTextChange,
    isEditingSourceText,
    onToggleEditingSourceText,
    onStartAddingSourceText,
    isSavingSourceText,
    onSaveSourceText,
    sourceTextSize,
    onSourceTextSizeChange,
    sourceSearchQuery,
    onSourceSearchQueryChange,
    isSpeakingSource,
    onToggleSpeakSourceText,
    onCopySourceText
}: SourceTextDrawerProps) {
    const isLightUi = isLightPresentationTheme(presentationTheme);
    const wordsCount = sourceText ? sourceText.trim().split(/\s+/).filter(Boolean).length : 0;
    const readMinutes = Math.max(1, Math.ceil(wordsCount / 140));

    return (
        <AnimatePresence>
            {isOpen && (
                <div className="fixed inset-0 z-50 flex items-center justify-end bg-slate-950/50 backdrop-blur-sm" onClick={onClose}>
                    <motion.div
                        initial={{ x: '100%' }}
                        animate={{ x: 0 }}
                        exit={{ x: '100%' }}
                        transition={{ type: 'spring', damping: 26, stiffness: 240 }}
                        className={cn(
                            'relative w-full max-w-xl h-full border-l p-5 sm:p-6 flex flex-col shadow-2xl overflow-hidden',
                            isLightUi ? 'bg-[#fffdf9] border-slate-200 text-slate-900' : 'bg-slate-950 border-white/15 text-slate-100'
                        )}
                        onClick={e => e.stopPropagation()}
                    >
                        <div className={cn('flex items-center justify-between pb-3.5 border-b', isLightUi ? 'border-slate-200' : 'border-white/10')}>
                            <div className="flex items-center gap-2.5 min-w-0">
                                <div
                                    className={cn(
                                        'p-2 rounded-xl border shrink-0',
                                        isLightUi ? 'bg-teal-50 text-teal-700 border-teal-200' : 'bg-teal-500/20 text-teal-400 border-teal-500/30'
                                    )}
                                >
                                    <BookOpen className="w-5 h-5" />
                                </div>
                                <div className="min-w-0">
                                    <h3 className="font-black text-base leading-tight">Kaynak Metin &amp; Özet (K)</h3>
                                    <p className={cn('text-xs line-clamp-1', isLightUi ? 'text-slate-500' : 'text-slate-400')}>{topicTitle}</p>
                                </div>
                            </div>
                            <button
                                onClick={onClose}
                                className={cn(
                                    'p-2 rounded-xl transition-colors cursor-pointer',
                                    isLightUi ? 'hover:bg-slate-100 text-slate-500' : 'hover:bg-white/10 text-slate-400 hover:text-white'
                                )}
                            >
                                <X className="w-5 h-5" />
                            </button>
                        </div>

                        {/* Okuma Kontrolleri Barı */}
                        <div
                            className={cn(
                                'flex flex-wrap items-center justify-between gap-2 py-3 border-b text-xs',
                                isLightUi ? 'border-slate-200 text-slate-600' : 'border-white/10 text-slate-400'
                            )}
                        >
                            <span className={cn('font-bold', isLightUi ? 'text-teal-700' : 'text-teal-300')}>
                                {wordsCount > 0 ? `${wordsCount} kelime • ~${readMinutes} dk okuma` : 'Metin yok'}
                            </span>

                            <div className="flex flex-wrap items-center gap-1.5">
                                {!isEditingSourceText && sourceText && (
                                    <>
                                        <div
                                            className={cn(
                                                'flex items-center rounded-lg border p-0.5',
                                                isLightUi ? 'bg-slate-100 border-slate-200' : 'bg-white/5 border-white/15'
                                            )}
                                        >
                                            <button
                                                type="button"
                                                onClick={() => {
                                                    const i = SIZE_ORDER.indexOf(sourceTextSize);
                                                    if (i > 0) onSourceTextSizeChange(SIZE_ORDER[i - 1]);
                                                }}
                                                disabled={sourceTextSize === 'sm'}
                                                className="px-2 py-0.5 font-black disabled:opacity-30 cursor-pointer"
                                                title="Küçült"
                                            >
                                                A-
                                            </button>
                                            <button
                                                type="button"
                                                onClick={() => {
                                                    const i = SIZE_ORDER.indexOf(sourceTextSize);
                                                    if (i < SIZE_ORDER.length - 1) onSourceTextSizeChange(SIZE_ORDER[i + 1]);
                                                }}
                                                disabled={sourceTextSize === 'xl'}
                                                className="px-2 py-0.5 font-black disabled:opacity-30 cursor-pointer"
                                                title="Büyüt"
                                            >
                                                A+
                                            </button>
                                        </div>

                                        <Button
                                            size="sm"
                                            variant="ghost"
                                            onClick={onToggleSpeakSourceText}
                                            className={cn(
                                                'h-7 px-2.5 text-xs font-bold rounded-lg cursor-pointer',
                                                isSpeakingSource
                                                    ? 'bg-amber-500/20 text-amber-500'
                                                    : isLightUi
                                                      ? 'hover:bg-slate-100 text-slate-700'
                                                      : 'hover:bg-white/10 text-slate-200'
                                            )}
                                        >
                                            {isSpeakingSource ? (
                                                <VolumeX className="w-3.5 h-3.5 mr-1" />
                                            ) : (
                                                <Volume2 className="w-3.5 h-3.5 mr-1 text-violet-500" />
                                            )}
                                            {isSpeakingSource ? 'Durdur' : 'Sesli Oku'}
                                        </Button>

                                        <Button
                                            size="sm"
                                            variant="ghost"
                                            onClick={onCopySourceText}
                                            className={cn(
                                                'h-7 px-2 text-xs rounded-lg cursor-pointer',
                                                isLightUi ? 'hover:bg-slate-100 text-slate-700' : 'hover:bg-white/10 text-slate-300'
                                            )}
                                        >
                                            <Copy className="w-3.5 h-3.5 mr-1 text-teal-500" /> Kopyala
                                        </Button>
                                    </>
                                )}
                                <Button
                                    size="sm"
                                    variant="outline"
                                    onClick={onToggleEditingSourceText}
                                    className={cn(
                                        'h-7 px-2.5 text-xs rounded-lg font-bold cursor-pointer',
                                        isLightUi ? 'border-teal-300 text-teal-700 hover:bg-teal-50' : 'border-white/15 text-teal-300 hover:bg-teal-500/20'
                                    )}
                                >
                                    {isEditingSourceText ? 'Okuma Modu' : 'Düzenle'}
                                </Button>
                            </div>
                        </div>

                        {/* Metin İçi Arama */}
                        {!isEditingSourceText && sourceText && (
                            <div className="pt-2.5">
                                <div className="relative">
                                    <Search className="w-3.5 h-3.5 absolute left-3 top-1/2 -translate-y-1/2 text-slate-400" />
                                    <input
                                        type="text"
                                        value={sourceSearchQuery}
                                        onChange={e => onSourceSearchQueryChange(e.target.value)}
                                        placeholder="Metin içinde kelime ara ve vurgula..."
                                        className={cn(
                                            'w-full h-8 pl-8 pr-8 rounded-xl border text-xs font-medium focus:outline-none focus:ring-2 focus:ring-teal-500/40',
                                            isLightUi
                                                ? 'bg-white border-slate-200 text-slate-900'
                                                : 'bg-white/5 border-white/15 text-white placeholder:text-slate-500'
                                        )}
                                    />
                                    {sourceSearchQuery && (
                                        <button
                                            type="button"
                                            onClick={() => onSourceSearchQueryChange('')}
                                            className="absolute right-2.5 top-1/2 -translate-y-1/2 text-slate-400 hover:text-slate-600 cursor-pointer"
                                        >
                                            <X className="w-3.5 h-3.5" />
                                        </button>
                                    )}
                                </div>
                            </div>
                        )}

                        {/* İçerik */}
                        <div className="flex-grow overflow-y-auto my-3 pr-1 scrollbar-thin">
                            {isEditingSourceText ? (
                                <div className="space-y-3 h-full flex flex-col">
                                    <Textarea
                                        value={editableSourceText}
                                        onChange={(e) => onEditableSourceTextChange(e.target.value)}
                                        placeholder="Bu konuya ait ders kitabı veya kaynak metnini buraya yapıştırın..."
                                        className={cn(
                                            'min-h-[360px] flex-grow font-sans text-sm leading-relaxed p-4 rounded-xl resize-y',
                                            isLightUi ? 'bg-white border-slate-200 text-slate-900' : 'bg-slate-900 border-white/15 text-white'
                                        )}
                                    />
                                    <Button
                                        onClick={onSaveSourceText}
                                        disabled={isSavingSourceText}
                                        className="w-full bg-teal-600 hover:bg-teal-500 text-white font-bold h-10 rounded-xl cursor-pointer"
                                    >
                                        {isSavingSourceText ? (
                                            <>
                                                <Loader2 className="w-4 h-4 animate-spin mr-2" /> Kaydediliyor...
                                            </>
                                        ) : (
                                            <>
                                                <Check className="w-4 h-4 mr-1.5" /> Kaydet ve Güncelle
                                            </>
                                        )}
                                    </Button>
                                </div>
                            ) : sourceText ? (
                                <div
                                    className={cn(
                                        'p-5 rounded-2xl border whitespace-pre-wrap font-sans selection:bg-teal-500/30',
                                        SIZE_CLASS_MAP[sourceTextSize],
                                        isLightUi ? 'bg-white border-slate-200 text-slate-800 shadow-xs' : 'bg-white/[0.03] border-white/10 text-slate-200'
                                    )}
                                >
                                    {renderHighlightedSource(sourceText, sourceSearchQuery)}
                                </div>
                            ) : (
                                <div className="flex flex-col items-center justify-center py-20 text-center space-y-3">
                                    <BookOpen className="w-12 h-12 text-slate-500" />
                                    <p className={cn('text-sm font-medium', isLightUi ? 'text-slate-600' : 'text-slate-400')}>
                                        Bu konuya ait kayıtlı kaynak metin bulunamadı.
                                    </p>
                                    <Button
                                        size="sm"
                                        onClick={onStartAddingSourceText}
                                        className="bg-teal-600 hover:bg-teal-500 text-white font-bold text-xs cursor-pointer"
                                    >
                                        + Kaynak Metin Ekle
                                    </Button>
                                </div>
                            )}
                        </div>
                    </motion.div>
                </div>
            )}
        </AnimatePresence>
    );
}
