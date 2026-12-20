'use client';

import React, { useMemo, useState } from 'react';
import Link from 'next/link';
import {
    AlertTriangle,
    ArrowRight,
    CheckCircle2,
    ClipboardCheck,
    Clock,
    EyeOff,
    FilePenLine,
    Info,
    Layers,
    ShieldAlert,
    ShieldCheck,
    Sparkles,
    XCircle,
} from 'lucide-react';
import { Button } from '@/components/ui/button';
import {
    Dialog,
    DialogContent,
    DialogDescription,
    DialogHeader,
    DialogTitle,
} from '@/components/ui/dialog';
import { cn } from '@/lib/utils';
import type { LessonStep } from '@/lib/types';
import {
    formatLessonMinutes,
    getStepTypeLabel,
    validateLessonSteps,
    type StepIssue,
    type StepIssueSeverity,
} from '@/lib/lesson-step-validation';

export type PresentationPreflightDialogProps = {
    open: boolean;
    onOpenChange: (open: boolean) => void;
    title: string;
    steps: LessonStep[];
    courseTitle?: string;
    unitTitle?: string;
    onJumpToStep?: (index: number) => void;
    /** Verilirse her sorun satırından ilgili adımı stüdyoda açan bağlantı gösterilir. */
    editHref?: string;
};

function withStepParam(href: string, stepIndex: number): string {
    const separator = href.includes('?') ? '&' : '?';
    return `${href}${separator}step=${stepIndex}`;
}

type SeverityFilter = 'all' | StepIssueSeverity;

const SEVERITY_META: Record<StepIssueSeverity, {
    label: string;
    chip: string;
    badge: string;
    icon: React.ReactNode;
}> = {
    error: {
        label: 'Hata',
        chip: 'border-rose-200 bg-rose-50 text-rose-700',
        badge: 'border-rose-200 bg-rose-100 text-rose-700',
        icon: <XCircle className="h-3.5 w-3.5" />,
    },
    warning: {
        label: 'Uyarı',
        chip: 'border-amber-200 bg-amber-50 text-amber-800',
        badge: 'border-amber-200 bg-amber-100 text-amber-800',
        icon: <AlertTriangle className="h-3.5 w-3.5" />,
    },
    info: {
        label: 'Bilgi',
        chip: 'border-sky-200 bg-sky-50 text-sky-700',
        badge: 'border-sky-200 bg-sky-100 text-sky-700',
        icon: <Info className="h-3.5 w-3.5" />,
    },
};

/**
 * Sunum Öncesi Kontrol: konu adımlarını sunuma başlamadan önce doğrular.
 * Eksik içerik, bozuk bağlantı, gizli adım ve süre dengesi gibi konuları
 * tek ekranda gösterir; sorunlu adıma tek tıkla atlanabilir.
 */
export function PresentationPreflightDialog({
    open,
    onOpenChange,
    title,
    steps,
    courseTitle,
    unitTitle,
    onJumpToStep,
    editHref,
}: PresentationPreflightDialogProps) {
    const [filter, setFilter] = useState<SeverityFilter>('all');

    const safeSteps = useMemo(() => (Array.isArray(steps) ? steps : []), [steps]);
    const report = useMemo(() => validateLessonSteps(safeSteps), [safeSteps]);

    const filteredIssues = useMemo(() => {
        if (filter === 'all') return report.issues;
        return report.issues.filter(issue => issue.severity === filter);
    }, [report.issues, filter]);

    const scopeParts = [courseTitle, unitTitle].filter(Boolean);
    const scoreTone = report.errorCount > 0
        ? { text: 'text-rose-200', ring: 'from-rose-500 to-rose-700', label: 'Dikkat gerekli' }
        : report.warningCount > 0
            ? { text: 'text-amber-200', ring: 'from-amber-400 to-orange-500', label: 'Gözden geçir' }
            : { text: 'text-emerald-200', ring: 'from-emerald-400 to-teal-500', label: 'Sunuma hazır' };

    const filterChips: { key: SeverityFilter; label: string; count: number }[] = [
        { key: 'all', label: 'Tümü', count: report.issues.length },
        { key: 'error', label: 'Hata', count: report.errorCount },
        { key: 'warning', label: 'Uyarı', count: report.warningCount },
        { key: 'info', label: 'Bilgi', count: report.infoCount },
    ];

    return (
        <Dialog open={open} onOpenChange={onOpenChange}>
            <DialogContent className="max-h-[92vh] w-[calc(100vw-1rem)] overflow-hidden rounded-3xl border-0 bg-white p-0 shadow-2xl sm:max-w-3xl [&>button]:rounded-xl [&>button]:text-white/80 [&>button]:hover:bg-white/10 [&>button]:hover:text-white">
                {/* Gradyan başlık */}
                <div className="relative overflow-hidden bg-gradient-to-br from-indigo-950 via-indigo-800 to-fuchsia-900 px-5 pb-5 pt-6 sm:px-7">
                    <div className="pointer-events-none absolute -right-10 -top-16 h-40 w-40 rounded-full bg-amber-300/20 blur-2xl" />
                    <div className="pointer-events-none absolute -bottom-16 left-10 h-36 w-36 rounded-full bg-fuchsia-400/20 blur-2xl" />
                    <div className="relative flex flex-wrap items-start justify-between gap-4">
                        <div className="min-w-0">
                            <div className="inline-flex items-center gap-1.5 rounded-full border border-white/20 bg-white/10 px-2.5 py-1 text-[10px] font-black uppercase tracking-widest text-amber-200 backdrop-blur">
                                <ClipboardCheck className="h-3 w-3" /> Sunum Öncesi Kontrol
                            </div>
                            <DialogHeader className="mt-2 space-y-1 text-left">
                                <DialogTitle className="text-lg font-black text-white sm:text-xl">
                                    Ders Kontrolü
                                </DialogTitle>
                                <DialogDescription className="text-xs font-medium text-indigo-100/80">
                                    Sunuma başlamadan önce adımları, süreyi ve olası sorunları kontrol edin.
                                </DialogDescription>
                            </DialogHeader>
                            <p className="mt-2 truncate text-sm font-black text-white">{title || 'Ders'}</p>
                            {scopeParts.length > 0 && (
                                <p className="mt-0.5 truncate text-[11px] font-semibold text-indigo-100/70">
                                    {scopeParts.join(' • ')}
                                </p>
                            )}
                        </div>

                        {/* Sağlık puanı halkası */}
                        <div className="flex items-center gap-3 rounded-2xl border border-white/15 bg-white/10 px-3 py-2 backdrop-blur">
                            <div className={cn(
                                'relative flex h-12 w-12 items-center justify-center rounded-full bg-gradient-to-br text-white shadow-inner',
                                scoreTone.ring
                            )}>
                                <span className="text-base font-black tabular-nums">{report.score}</span>
                            </div>
                            <div className="leading-tight">
                                <div className={cn('text-[10px] font-black uppercase tracking-wider', scoreTone.text)}>
                                    {scoreTone.label}
                                </div>
                                <div className="text-[10px] font-semibold text-white/70">
                                    {report.errorCount > 0
                                        ? `${report.errorCount} hata düzeltilmeli`
                                        : report.warningCount > 0
                                            ? `${report.warningCount} uyarı var`
                                            : 'Acil sorun görünmüyor'}
                                </div>
                            </div>
                        </div>
                    </div>
                </div>

                <div className="max-h-[calc(92dvh-13rem)] overflow-y-auto px-4 py-4 sm:px-5">
                    {/* Özet kartları */}
                    <div className="grid grid-cols-2 gap-2 sm:grid-cols-4">
                        <div className="rounded-2xl border border-slate-200 bg-slate-50 p-2.5">
                            <div className="flex items-center gap-1 text-[9px] font-black uppercase tracking-wider text-slate-500">
                                <Layers className="h-3 w-3 text-indigo-500" /> Adım
                            </div>
                            <div className="mt-0.5 text-lg font-black leading-tight text-slate-900 tabular-nums">
                                {report.totalSteps}
                            </div>
                            <div className="text-[10px] font-semibold text-slate-500">
                                {report.hiddenSteps > 0 ? `${report.hiddenSteps} gizli adım` : `${report.publishedSteps} yayında`}
                            </div>
                        </div>
                        <div className="rounded-2xl border border-indigo-200 bg-indigo-50 p-2.5">
                            <div className="flex items-center gap-1 text-[9px] font-black uppercase tracking-wider text-indigo-700">
                                <Clock className="h-3 w-3" /> Toplam Süre
                            </div>
                            <div className="mt-0.5 text-lg font-black leading-tight text-indigo-900 tabular-nums">
                                {formatLessonMinutes(report.estimatedMinutes)}
                            </div>
                            <div className="text-[10px] font-semibold text-indigo-700/70">
                                planlanan süre
                            </div>
                        </div>
                        <div className="rounded-2xl border border-rose-200 bg-rose-50 p-2.5">
                            <div className="flex items-center gap-1 text-[9px] font-black uppercase tracking-wider text-rose-700">
                                <ShieldAlert className="h-3 w-3" /> Hata / Uyarı
                            </div>
                            <div className="mt-0.5 text-lg font-black leading-tight text-rose-800 tabular-nums">
                                {report.errorCount} / {report.warningCount}
                            </div>
                            <div className="text-[10px] font-semibold text-rose-700/70">
                                düzeltilmeli
                            </div>
                        </div>
                        <div className="rounded-2xl border border-sky-200 bg-sky-50 p-2.5">
                            <div className="flex items-center gap-1 text-[9px] font-black uppercase tracking-wider text-sky-700">
                                <Sparkles className="h-3 w-3" /> Bilgi Notu
                            </div>
                            <div className="mt-0.5 text-lg font-black leading-tight text-sky-900 tabular-nums">
                                {report.infoCount}
                            </div>
                            <div className="text-[10px] font-semibold text-sky-700/70">
                                öneri / not
                            </div>
                        </div>
                    </div>

                    {report.hiddenSteps > 0 && (
                        <div className="mt-3 flex items-start gap-2 rounded-2xl border border-amber-200 bg-amber-50 px-3 py-2 text-[11px] font-semibold text-amber-900">
                            <EyeOff className="mt-0.5 h-3.5 w-3.5 shrink-0 text-amber-600" />
                            <span>
                                {report.hiddenSteps} adım yayınlanmamış (gizli). Sunumda slayt çekmecesinde "Gizli" etiketiyle görünür; öğrenci ekranında görünmez.
                            </span>
                        </div>
                    )}

                    {/* Filtre çipleri */}
                    {report.issues.length > 0 && (
                        <div className="mt-4 flex flex-wrap items-center gap-1.5">
                            {filterChips.map(chip => {
                                const active = filter === chip.key;
                                return (
                                    <button
                                        key={chip.key}
                                        type="button"
                                        onClick={() => setFilter(chip.key)}
                                        className={cn(
                                            'inline-flex h-7 cursor-pointer items-center gap-1 rounded-lg border px-2.5 text-[11px] font-black transition-all',
                                            active
                                                ? 'border-indigo-500 bg-indigo-600 text-white shadow-xs'
                                                : 'border-slate-200 bg-white text-slate-600 hover:bg-slate-50'
                                        )}
                                    >
                                        {chip.label}
                                        <span className={cn(
                                            'rounded-md px-1 text-[10px] tabular-nums',
                                            active ? 'bg-white/20 text-white' : 'bg-slate-100 text-slate-500'
                                        )}>
                                            {chip.count}
                                        </span>
                                    </button>
                                );
                            })}
                        </div>
                    )}

                    {/* Sorun listesi */}
                    <div className="mt-3 space-y-2">
                        {report.totalSteps === 0 ? (
                            <div className="flex flex-col items-center justify-center gap-2 rounded-2xl border-2 border-dashed border-slate-200 bg-slate-50/70 py-10 text-center">
                                <AlertTriangle className="h-8 w-8 text-amber-500" />
                                <p className="text-xs font-black text-slate-700">Bu derste hiç adım yok.</p>
                                <p className="max-w-xs text-[11px] font-medium text-slate-500">
                                    Sunum için önce içerik yönetiminden konuya adım ekleyin.
                                </p>
                            </div>
                        ) : filteredIssues.length === 0 ? (
                            <div className="flex flex-col items-center justify-center gap-2 rounded-2xl border-2 border-dashed border-emerald-200 bg-emerald-50/60 py-9 text-center">
                                <div className="flex h-12 w-12 items-center justify-center rounded-2xl bg-emerald-500 text-white shadow-md shadow-emerald-500/25">
                                    <CheckCircle2 className="h-6 w-6" />
                                </div>
                                <p className="text-xs font-black text-emerald-900">
                                    {filter === 'all' ? 'Her şey hazır — sunuma başlayabilirsin!' : 'Bu kategoride sorun yok.'}
                                </p>
                                <p className="max-w-xs text-[11px] font-medium text-emerald-700/75">
                                    {filter === 'all'
                                        ? 'İçerik sağlığı, bağlantılar ve süre dengesi kontrol edildi.'
                                        : 'Farklı bir kategori seçerek diğer notları görebilirsin.'}
                                </p>
                            </div>
                        ) : (
                            filteredIssues.map((issue: StepIssue, idx: number) => {
                                const meta = SEVERITY_META[issue.severity];
                                return (
                                    <div
                                        key={`${issue.stepIndex}-${issue.code}-${idx}`}
                                        className="flex items-start gap-2.5 rounded-2xl border border-slate-200 bg-white p-2.5 transition-colors hover:border-indigo-200 hover:bg-indigo-50/30"
                                    >
                                        <div className={cn(
                                            'mt-0.5 flex h-8 w-8 shrink-0 items-center justify-center rounded-xl border',
                                            meta.badge
                                        )}>
                                            {meta.icon}
                                        </div>
                                        <div className="min-w-0 flex-1">
                                            <div className="flex flex-wrap items-center gap-1.5">
                                                <span className="inline-flex items-center rounded-md bg-indigo-50 px-1.5 py-0.5 text-[9px] font-black text-indigo-700 tabular-nums">
                                                    Adım {issue.stepIndex + 1}
                                                </span>
                                                <span className="truncate text-xs font-black text-slate-900">
                                                    {issue.stepTitle}
                                                </span>
                                                <span className="rounded-md border border-slate-200 bg-slate-50 px-1.5 py-0.5 text-[9px] font-bold text-slate-600">
                                                    {getStepTypeLabel(issue.stepType)}
                                                </span>
                                            </div>
                                            <p className="mt-1 text-[11px] font-semibold leading-snug text-slate-700">
                                                {issue.message}
                                            </p>
                                            {issue.hint && (
                                                <p className="mt-0.5 text-[10px] font-medium leading-snug text-slate-500">
                                                    {issue.hint}
                                                </p>
                                            )}
                                        </div>
                                        {(onJumpToStep || editHref) && (
                                            <div className="mt-0.5 flex shrink-0 items-center gap-1.5">
                                                {onJumpToStep && (
                                                    <button
                                                        type="button"
                                                        onClick={() => {
                                                            onJumpToStep(issue.stepIndex);
                                                            onOpenChange(false);
                                                        }}
                                                        className="inline-flex h-8 cursor-pointer items-center gap-1 rounded-xl border border-indigo-200 bg-indigo-50 px-2 text-[10px] font-black text-indigo-700 transition-all hover:bg-indigo-100 active:scale-95"
                                                        title="Bu adımı sunumda aç"
                                                    >
                                                        Adıma Git
                                                        <ArrowRight className="h-3 w-3" />
                                                    </button>
                                                )}
                                                {editHref && (
                                                    <Link
                                                        href={withStepParam(editHref, issue.stepIndex)}
                                                        target="_blank"
                                                        rel="noopener noreferrer"
                                                        aria-label={`${issue.stepIndex + 1}. adımı stüdyoda düzenle`}
                                                        title="Stüdyoda Düzelt (yeni sekme)"
                                                        className="inline-flex h-8 w-8 items-center justify-center rounded-xl border border-slate-200 bg-white text-slate-600 transition-all hover:border-indigo-200 hover:bg-indigo-50 hover:text-indigo-700 active:scale-95"
                                                    >
                                                        <FilePenLine className="h-3.5 w-3.5" />
                                                    </Link>
                                                )}
                                            </div>
                                        )}
                                    </div>
                                );
                            })
                        )}
                    </div>
                </div>

                {/* Alt çubuk */}
                <div className="flex flex-wrap items-center justify-between gap-2 border-t border-slate-100 bg-slate-50/70 px-4 py-3 sm:px-5">
                    <span className="text-[10px] font-semibold text-slate-500">
                        {report.errorCount > 0
                            ? 'Hatalı adımlar sunumda boş veya bozuk görünebilir; yine de devam edebilirsin.'
                            : 'Kontrol tamamlandığında sunum ekranına dönebilirsin.'}
                    </span>
                    <Button
                        type="button"
                        size="sm"
                        onClick={() => onOpenChange(false)}
                        className="h-9 cursor-pointer rounded-xl border-0 bg-gradient-to-r from-indigo-600 to-fuchsia-600 px-4 text-xs font-black text-white shadow-sm transition-all hover:from-indigo-500 hover:to-fuchsia-500"
                    >
                        <ShieldCheck className="mr-1.5 h-3.5 w-3.5" /> Sunum Ekranına Dön
                    </Button>
                </div>
            </DialogContent>
        </Dialog>
    );
}
