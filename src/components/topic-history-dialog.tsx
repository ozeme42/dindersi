'use client';

import React, { useCallback, useEffect, useState } from 'react';
import {
    History, Loader2, RotateCcw, Clock, Layers, FileText,
    Code2, User, AlertTriangle, CheckCircle2, RefreshCw
} from 'lucide-react';
import { Button } from '@/components/ui/button';
import { Dialog, DialogContent, DialogDescription, DialogHeader, DialogTitle } from '@/components/ui/dialog';
import { useToast } from '@/hooks/use-toast';
import { cn } from '@/lib/utils';
import type { LessonStep } from '@/lib/types';
import { listTopicHistory, getTopicHistoryEntry } from '@/app/teacher/content-creation/edit/actions';

export type TopicHistoryEntryMeta = {
    id: string;
    savedAt: string | null;
    archivedAt: string | null;
    stepCount: number;
    title: string;
    publishedBy: string | null;
    hasSourceText: boolean;
    hasHtmlContent: boolean;
};

function formatDateTime(iso: string | null): string {
    if (!iso) return 'Tarih bilinmiyor';
    const date = new Date(iso);
    if (Number.isNaN(date.getTime())) return 'Tarih bilinmiyor';
    try {
        return date.toLocaleString('tr-TR', {
            day: '2-digit', month: 'short', year: 'numeric',
            hour: '2-digit', minute: '2-digit',
        });
    } catch {
        return date.toISOString();
    }
}

export function TopicHistoryDialog({
    open,
    onOpenChange,
    courseId,
    unitId,
    topicId,
    onRestore,
}: {
    open: boolean;
    onOpenChange: (open: boolean) => void;
    courseId?: string;
    unitId?: string;
    topicId?: string;
    onRestore: (entry: { steps: LessonStep[]; sourceText: string; htmlContent: string }) => void;
}) {
    const { toast } = useToast();
    const [isLoading, setIsLoading] = useState(false);
    const [entries, setEntries] = useState<TopicHistoryEntryMeta[]>([]);
    const [loadError, setLoadError] = useState<string | null>(null);
    const [restoringId, setRestoringId] = useState<string | null>(null);
    const [confirmingId, setConfirmingId] = useState<string | null>(null);

    const loadHistory = useCallback(async () => {
        if (!courseId || !unitId || !topicId) return;
        setIsLoading(true);
        setLoadError(null);
        setConfirmingId(null);
        try {
            const result = await listTopicHistory({ courseId, unitId, topicId });
            if (result.success) {
                setEntries((result.entries || []) as TopicHistoryEntryMeta[]);
            } else {
                setEntries([]);
                setLoadError(result.error || 'Sürüm geçmişi yüklenemedi.');
            }
        } catch (err: any) {
            setEntries([]);
            setLoadError(err?.message || 'Sürüm geçmişi yüklenemedi.');
        } finally {
            setIsLoading(false);
        }
    }, [courseId, unitId, topicId]);

    useEffect(() => {
        if (open) {
            void loadHistory();
        } else {
            setConfirmingId(null);
        }
    }, [open, loadHistory]);

    const handleRestore = async (entry: TopicHistoryEntryMeta) => {
        if (!courseId || !unitId || !topicId) return;
        setRestoringId(entry.id);
        try {
            const result = await getTopicHistoryEntry({ courseId, unitId, topicId, entryId: entry.id });
            if (result.success && result.entry) {
                onRestore({
                    steps: (result.entry.steps || []) as LessonStep[],
                    sourceText: result.entry.sourceText || '',
                    htmlContent: result.entry.htmlContent || '',
                });
                toast({
                    title: 'Sürüm taslağa yüklendi',
                    description: `${formatDateTime(entry.savedAt)} tarihli sürüm taslak olarak yüklendi. Yayınlamak için "Yayınla"ya bas.`,
                });
                onOpenChange(false);
            } else {
                toast({
                    title: 'Hata',
                    description: result.error || 'Sürüm yüklenemedi.',
                    variant: 'destructive',
                });
            }
        } catch (err: any) {
            toast({
                title: 'Hata',
                description: err?.message || 'Sürüm yüklenirken bir hata oluştu.',
                variant: 'destructive',
            });
        } finally {
            setRestoringId(null);
            setConfirmingId(null);
        }
    };

    return (
        <Dialog open={open} onOpenChange={onOpenChange}>
            <DialogContent className="max-h-[90vh] w-[calc(100vw-1rem)] overflow-hidden rounded-3xl border-0 bg-white p-0 sm:max-w-2xl [&>button]:text-white/80 [&>button]:hover:bg-white/10 [&>button]:hover:text-white [&>button]:rounded-xl">
                <div className="relative overflow-hidden bg-gradient-to-br from-indigo-950 via-indigo-800 to-fuchsia-900 px-5 pb-5 pt-6 sm:px-7">
                    <div className="pointer-events-none absolute -right-10 -top-16 h-40 w-40 rounded-full bg-amber-300/20 blur-2xl" />
                    <div className="pointer-events-none absolute -bottom-16 left-10 h-36 w-36 rounded-full bg-fuchsia-400/20 blur-2xl" />
                    <div className="relative">
                        <div className="inline-flex items-center gap-1.5 rounded-full border border-white/20 bg-white/10 px-2.5 py-1 text-[10px] font-black uppercase tracking-widest text-amber-200 backdrop-blur">
                            <History className="h-3 w-3" /> Sürüm Geçmişi
                        </div>
                        <DialogHeader className="mt-2 space-y-1 text-left">
                            <DialogTitle className="text-lg font-black text-white sm:text-xl">
                                Yayınlanan Sürümler
                            </DialogTitle>
                            <DialogDescription className="text-xs font-medium text-indigo-100/80">
                                Her yayınlamada önceki içerik buraya kaydedilir (son 10 sürüm). Bir sürümü taslağa yükleyip inceleyebilir, sonra yayınlayabilirsin.
                            </DialogDescription>
                        </DialogHeader>
                    </div>
                </div>

                <div className="flex max-h-[calc(90vh-11rem)] flex-col">
                    <div className="flex items-center justify-between gap-2 border-b border-slate-100 bg-slate-50/70 px-4 py-2.5 sm:px-5">
                        <span className="inline-flex items-center gap-1.5 text-[11px] font-bold text-slate-600">
                            <Clock className="h-3.5 w-3.5 text-indigo-500" />
                            {isLoading ? 'Yükleniyor...' : `${entries.length} sürüm`}
                        </span>
                        <Button
                            type="button"
                            size="sm"
                            variant="outline"
                            onClick={() => void loadHistory()}
                            disabled={isLoading}
                            className="h-8 rounded-xl border-slate-200 bg-white px-2.5 text-[11px] font-black text-slate-700 hover:bg-slate-50"
                        >
                            <RefreshCw className={cn('mr-1 h-3 w-3', isLoading && 'animate-spin')} /> Yenile
                        </Button>
                    </div>

                    <div className="flex-1 overflow-y-auto px-4 py-3 sm:px-5">
                        {isLoading ? (
                            <div className="flex flex-col items-center justify-center gap-2 py-12 text-slate-500">
                                <Loader2 className="h-7 w-7 animate-spin text-indigo-600" />
                                <p className="text-xs font-bold">Sürüm geçmişi yükleniyor...</p>
                            </div>
                        ) : loadError ? (
                            <div className="flex flex-col items-center justify-center gap-2 rounded-2xl border border-dashed border-rose-200 bg-rose-50/50 py-10 text-center">
                                <AlertTriangle className="h-7 w-7 text-rose-500" />
                                <p className="text-xs font-bold text-rose-700">{loadError}</p>
                                <Button
                                    type="button"
                                    size="sm"
                                    variant="outline"
                                    onClick={() => void loadHistory()}
                                    className="mt-1 h-8 rounded-xl border-rose-200 bg-white text-[11px] font-black text-rose-700 hover:bg-rose-50"
                                >
                                    Tekrar Dene
                                </Button>
                            </div>
                        ) : entries.length === 0 ? (
                            <div className="flex flex-col items-center justify-center gap-2 rounded-2xl border border-dashed border-slate-200 bg-slate-50/70 py-12 text-center">
                                <CheckCircle2 className="h-8 w-8 text-emerald-500" />
                                <p className="text-xs font-bold text-slate-700">Henüz arşivlenmiş sürüm yok.</p>
                                <p className="max-w-xs text-[11px] font-medium text-slate-500">
                                    İlk kez yayınladığında mevcut içerik arşive alınır; sonraki yayınlarda önceki sürümler burada listelenir.
                                </p>
                            </div>
                        ) : (
                            <div className="space-y-2">
                                {entries.map((entry, index) => (
                                    <div
                                        key={entry.id}
                                        className="flex flex-col gap-2 rounded-2xl border border-slate-200 bg-white p-3 transition-colors hover:border-indigo-200 hover:bg-indigo-50/30 sm:flex-row sm:items-center sm:justify-between"
                                    >
                                        <div className="min-w-0">
                                            <div className="flex flex-wrap items-center gap-1.5">
                                                <span className="rounded-md bg-slate-900 px-1.5 py-0.5 text-[10px] font-black text-white">
                                                    {index === 0 ? 'En son arşiv' : `${index + 1}. sürüm`}
                                                </span>
                                                <span className="inline-flex items-center gap-1 text-[11px] font-bold text-slate-700">
                                                    <Clock className="h-3 w-3 text-indigo-500" />
                                                    {formatDateTime(entry.savedAt)}
                                                </span>
                                            </div>
                                            {entry.title && (
                                                <p
                                                    className="mt-1 truncate text-xs font-bold text-slate-800"
                                                    title={entry.title}
                                                >
                                                    {entry.title}
                                                </p>
                                            )}
                                            <div className="mt-1.5 flex flex-wrap items-center gap-1.5 text-[10px] font-bold">
                                                <span className="inline-flex items-center gap-1 rounded-md border border-indigo-200 bg-indigo-50 px-1.5 py-0.5 text-indigo-700">
                                                    <Layers className="h-3 w-3" /> {entry.stepCount} adım
                                                </span>
                                                {entry.hasSourceText && (
                                                    <span className="inline-flex items-center gap-1 rounded-md border border-slate-200 bg-slate-50 px-1.5 py-0.5 text-slate-600">
                                                        <FileText className="h-3 w-3" /> Kaynak metin
                                                    </span>
                                                )}
                                                {entry.hasHtmlContent && (
                                                    <span className="inline-flex items-center gap-1 rounded-md border border-slate-200 bg-slate-50 px-1.5 py-0.5 text-slate-600">
                                                        <Code2 className="h-3 w-3" /> Özet HTML
                                                    </span>
                                                )}
                                                {entry.publishedBy && (
                                                    <span className="inline-flex items-center gap-1 rounded-md border border-slate-200 bg-slate-50 px-1.5 py-0.5 text-slate-600">
                                                        <User className="h-3 w-3" /> {entry.publishedBy}
                                                    </span>
                                                )}
                                            </div>
                                        </div>
                                        {confirmingId === entry.id ? (
                                            <div className="flex shrink-0 flex-col gap-1.5 rounded-xl border border-amber-200 bg-amber-50/80 p-2 sm:w-56">
                                                <p className="flex items-start gap-1.5 text-[10px] font-bold leading-snug text-amber-900">
                                                    <AlertTriangle className="mt-0.5 h-3.5 w-3.5 shrink-0 text-amber-600" />
                                                    Mevcut taslağın üzerine yazılacak. Yayınlanan içerik değişmez.
                                                </p>
                                                <div className="flex gap-1.5">
                                                    <Button
                                                        type="button"
                                                        size="sm"
                                                        variant="outline"
                                                        disabled={restoringId !== null}
                                                        onClick={() => setConfirmingId(null)}
                                                        className="h-8 flex-1 rounded-xl border-slate-200 bg-white px-2 text-[11px] font-black text-slate-700 hover:bg-slate-50"
                                                    >
                                                        Vazgeç
                                                    </Button>
                                                    <Button
                                                        type="button"
                                                        size="sm"
                                                        disabled={restoringId !== null}
                                                        onClick={() => void handleRestore(entry)}
                                                        className="h-8 flex-1 rounded-xl bg-amber-500 px-2 text-[11px] font-black text-white hover:bg-amber-600"
                                                    >
                                                        {restoringId === entry.id ? (
                                                            <Loader2 className="mr-1 h-3.5 w-3.5 animate-spin" />
                                                        ) : (
                                                            <RotateCcw className="mr-1 h-3.5 w-3.5" />
                                                        )}
                                                        Yükle
                                                    </Button>
                                                </div>
                                            </div>
                                        ) : (
                                            <Button
                                                type="button"
                                                size="sm"
                                                variant="outline"
                                                disabled={restoringId !== null}
                                                onClick={() => setConfirmingId(entry.id)}
                                                className="h-9 shrink-0 rounded-xl border-indigo-200 bg-white px-3 text-[11px] font-black text-indigo-700 hover:bg-indigo-50"
                                            >
                                                <RotateCcw className="mr-1.5 h-3.5 w-3.5" />
                                                Taslağa Yükle
                                            </Button>
                                        )}
                                    </div>
                                ))}
                            </div>
                        )}
                    </div>

                    <div className="flex items-center justify-between gap-2 border-t border-slate-100 bg-slate-50/70 px-4 py-3 sm:px-5">
                        <p className="text-[10px] font-medium text-slate-500">
                            Yükleme yalnızca taslağı değiştirir; içerik "Yayınla" denene kadar canlıya çıkmaz.
                        </p>
                        <Button
                            type="button"
                            onClick={() => onOpenChange(false)}
                            className="h-9 rounded-xl bg-slate-900 px-4 text-xs font-black text-white hover:bg-slate-800"
                        >
                            Kapat
                        </Button>
                    </div>
                </div>
            </DialogContent>
        </Dialog>
    );
}
