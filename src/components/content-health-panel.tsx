'use client';

import React, { useEffect, useMemo, useState } from 'react';
import Link from 'next/link';
import {
    ShieldCheck, ShieldAlert, ShieldX, AlertTriangle, Info,
    ArrowRight, CheckCircle2, XCircle, ChevronLeft, Clock,
    Layers, Sparkles, ExternalLink, Filter, Search, X
} from 'lucide-react';
import { Button } from '@/components/ui/button';
import { Dialog, DialogContent, DialogTitle, DialogDescription } from '@/components/ui/dialog';
import { cn } from '@/lib/utils';
import type { LessonStep } from '@/lib/types';
import {
    validateLessonSteps,
    formatLessonMinutes,
    getStepTypeName,
    type LessonHealthReport,
    type StepIssue,
    type StepIssueSeverity,
} from '@/lib/lesson-step-validation';

/* ------------------------------------------------------------------ */
/* Ortak görsel yardımcıları                                          */
/* ------------------------------------------------------------------ */

const SEVERITY_META: Record<StepIssueSeverity, { label: string; icon: React.ElementType; chip: string; dot: string; text: string }> = {
    error: {
        label: 'Hata',
        icon: XCircle,
        chip: 'bg-rose-50 text-rose-700 border-rose-200',
        dot: 'bg-rose-500',
        text: 'text-rose-600',
    },
    warning: {
        label: 'Uyarı',
        icon: AlertTriangle,
        chip: 'bg-amber-50 text-amber-700 border-amber-200',
        dot: 'bg-amber-500',
        text: 'text-amber-600',
    },
    info: {
        label: 'Öneri',
        icon: Info,
        chip: 'bg-sky-50 text-sky-700 border-sky-200',
        dot: 'bg-sky-500',
        text: 'text-sky-600',
    },
};

function scoreTone(score: number) {
    if (score >= 90) {
        return {
            label: 'Mükemmel',
            ring: 'stroke-emerald-400',
            text: 'text-emerald-300',
            chip: 'bg-emerald-50 text-emerald-700 border-emerald-200',
            bar: 'from-emerald-400 to-teal-400',
        };
    }
    if (score >= 75) {
        return {
            label: 'İyi',
            ring: 'stroke-sky-400',
            text: 'text-sky-300',
            chip: 'bg-sky-50 text-sky-700 border-sky-200',
            bar: 'from-sky-400 to-indigo-400',
        };
    }
    if (score >= 55) {
        return {
            label: 'Geliştirilmeli',
            ring: 'stroke-amber-400',
            text: 'text-amber-300',
            chip: 'bg-amber-50 text-amber-700 border-amber-200',
            bar: 'from-amber-400 to-orange-400',
        };
    }
    return {
        label: 'Riskli',
        ring: 'stroke-rose-400',
        text: 'text-rose-300',
        chip: 'bg-rose-50 text-rose-700 border-rose-200',
        bar: 'from-rose-400 to-fuchsia-400',
    };
}

function ScoreRing({ score, size = 104 }: { score: number; size?: number }) {
    const tone = scoreTone(score);
    const radius = (size - 14) / 2;
    const circumference = 2 * Math.PI * radius;
    const dash = (Math.max(0, Math.min(100, score)) / 100) * circumference;

    return (
        <div className="relative shrink-0" style={{ width: size, height: size }}>
            <svg width={size} height={size} className="-rotate-90">
                <circle
                    cx={size / 2}
                    cy={size / 2}
                    r={radius}
                    strokeWidth={9}
                    className="fill-none stroke-white/15"
                />
                <circle
                    cx={size / 2}
                    cy={size / 2}
                    r={radius}
                    strokeWidth={9}
                    strokeLinecap="round"
                    strokeDasharray={`${dash} ${circumference}`}
                    className={cn('fill-none transition-all duration-700', tone.ring)}
                />
            </svg>
            <div className="absolute inset-0 flex flex-col items-center justify-center">
                <span className="text-2xl font-black text-white leading-none">{score}</span>
                <span className="text-[9px] font-bold uppercase tracking-wider text-white/60 mt-1">puan</span>
            </div>
        </div>
    );
}

/* ------------------------------------------------------------------ */
/* Kompakt rozet                                                      */
/* ------------------------------------------------------------------ */

export function ContentHealthBadge({
    report,
    onClick,
    className,
}: {
    report: LessonHealthReport;
    onClick?: () => void;
    className?: string;
}) {
    const tone = scoreTone(report.score);
    const total = report.errorCount + report.warningCount;
    const Icon = report.errorCount > 0 ? ShieldX : report.warningCount > 0 ? ShieldAlert : ShieldCheck;

    const content = (
        <>
            <Icon className="h-3 w-3" />
            <span>{report.score}</span>
            {total > 0 && (
                <span className="ml-0.5 text-[9px] font-black opacity-80">
                    {report.errorCount > 0 ? `${report.errorCount} hata` : `${report.warningCount} uyarı`}
                </span>
            )}
        </>
    );

    if (!onClick) {
        return (
            <span className={cn('inline-flex items-center gap-1 rounded-md border px-1.5 py-0.5 text-[10px] font-black', tone.chip, className)}>
                {content}
            </span>
        );
    }

    return (
        <button
            type="button"
            onClick={(event) => {
                event.preventDefault();
                event.stopPropagation();
                onClick();
            }}
            title={`İçerik sağlığı: ${tone.label} (${report.score}/100) · ${report.errorCount} hata, ${report.warningCount} uyarı · Ayrıntılar için tıkla`}
            className={cn(
                'inline-flex items-center gap-1 rounded-md border px-1.5 py-0.5 text-[10px] font-black cursor-pointer transition-transform hover:scale-105 active:scale-95',
                tone.chip,
                className
            )}
        >
            {content}
        </button>
    );
}

/* ------------------------------------------------------------------ */
/* Sorun listesi                                                      */
/* ------------------------------------------------------------------ */

function IssueRow({
    issue,
    onJumpToStep,
    onAfterJump,
}: {
    issue: StepIssue;
    onJumpToStep?: (index: number) => void;
    onAfterJump?: () => void;
}) {
    const meta = SEVERITY_META[issue.severity];
    const Icon = meta.icon;

    return (
        <div className="flex items-start gap-3 rounded-2xl border border-slate-200 bg-white p-3 transition-colors hover:border-indigo-200 hover:bg-indigo-50/30">
            <div className={cn('mt-0.5 flex h-7 w-7 shrink-0 items-center justify-center rounded-xl border', meta.chip)}>
                <Icon className="h-3.5 w-3.5" />
            </div>
            <div className="min-w-0 flex-1">
                <div className="flex flex-wrap items-center gap-1.5">
                    <span className="rounded-md bg-slate-900 px-1.5 py-0.5 text-[10px] font-black text-white">
                        {issue.stepIndex + 1}. adım
                    </span>
                    <span className="rounded-md bg-slate-100 px-1.5 py-0.5 text-[10px] font-bold text-slate-600">
                        {getStepTypeName(issue.stepType)}
                    </span>
                    <span className={cn('text-[10px] font-black uppercase tracking-wide', meta.text)}>{meta.label}</span>
                </div>
                <p className="mt-1 text-xs font-bold leading-snug text-slate-800">{issue.stepTitle}</p>
                <p className="mt-0.5 text-xs font-medium leading-snug text-slate-600">{issue.message}</p>
                {issue.hint && (
                    <p className="mt-1 flex items-start gap-1 text-[11px] font-medium leading-snug text-slate-500">
                        <Sparkles className="mt-0.5 h-3 w-3 shrink-0 text-amber-500" />
                        {issue.hint}
                    </p>
                )}
            </div>
            {onJumpToStep && (
                <Button
                    type="button"
                    size="sm"
                    variant="outline"
                    onClick={() => {
                        onJumpToStep(issue.stepIndex);
                        onAfterJump?.();
                    }}
                    className="h-8 shrink-0 rounded-xl border-slate-200 bg-white px-2.5 text-[11px] font-black text-indigo-700 hover:bg-indigo-50"
                >
                    Düzelt
                    <ArrowRight className="ml-1 h-3 w-3" />
                </Button>
            )}
        </div>
    );
}

function IssueList({
    issues,
    onJumpToStep,
    onAfterJump,
    emptyMessage = 'Bu filtrede sorun yok.',
}: {
    issues: StepIssue[];
    onJumpToStep?: (index: number) => void;
    onAfterJump?: () => void;
    emptyMessage?: string;
}) {
    if (issues.length === 0) {
        return (
            <div className="flex flex-col items-center justify-center gap-2 rounded-2xl border border-dashed border-emerald-200 bg-emerald-50/50 py-10 text-center">
                <CheckCircle2 className="h-8 w-8 text-emerald-500" />
                <p className="text-xs font-bold text-emerald-800">{emptyMessage}</p>
            </div>
        );
    }

    return (
        <div className="space-y-2">
            {issues.map((issue, index) => (
                <IssueRow
                    key={`${issue.code}-${issue.stepIndex}-${index}`}
                    issue={issue}
                    onJumpToStep={onJumpToStep}
                    onAfterJump={onAfterJump}
                />
            ))}
        </div>
    );
}

/* ------------------------------------------------------------------ */
/* Sağlık özet şeridi                                                 */
/* ------------------------------------------------------------------ */

function HealthStat({
    label,
    value,
    tone,
    icon: Icon,
}: {
    label: string;
    value: string | number;
    tone: 'rose' | 'amber' | 'sky' | 'slate';
    icon: React.ElementType;
}) {
    const tones = {
        rose: 'border-rose-200 bg-rose-50 text-rose-700',
        amber: 'border-amber-200 bg-amber-50 text-amber-700',
        sky: 'border-sky-200 bg-sky-50 text-sky-700',
        slate: 'border-slate-200 bg-slate-50 text-slate-700',
    } as const;

    return (
        <div className={cn('flex items-center gap-2 rounded-xl border px-2.5 py-2', tones[tone])}>
            <Icon className="h-3.5 w-3.5" />
            <div className="leading-none">
                <div className="text-sm font-black">{value}</div>
                <div className="mt-0.5 text-[9px] font-bold uppercase tracking-wide opacity-70">{label}</div>
            </div>
        </div>
    );
}

/* ------------------------------------------------------------------ */
/* Ana panel (tek konu)                                               */
/* ------------------------------------------------------------------ */

export function ContentHealthPanel({
    open,
    onOpenChange,
    steps,
    title,
    subtitle,
    onJumpToStep,
    extraActions,
}: {
    open: boolean;
    onOpenChange: (open: boolean) => void;
    steps: LessonStep[];
    title?: string;
    subtitle?: string;
    onJumpToStep?: (index: number) => void;
    extraActions?: React.ReactNode;
}) {
    const report = useMemo(() => validateLessonSteps(steps), [steps]);
    const [filter, setFilter] = useState<'all' | StepIssueSeverity>('all');
    const tone = scoreTone(report.score);

    const filtered = useMemo(
        () => (filter === 'all' ? report.issues : report.issues.filter(issue => issue.severity === filter)),
        [report.issues, filter]
    );

    const filters: { key: 'all' | StepIssueSeverity; label: string; count: number }[] = [
        { key: 'all', label: 'Tümü', count: report.issues.length },
        { key: 'error', label: 'Hatalar', count: report.errorCount },
        { key: 'warning', label: 'Uyarılar', count: report.warningCount },
        { key: 'info', label: 'Öneriler', count: report.infoCount },
    ];

    return (
        <Dialog open={open} onOpenChange={onOpenChange}>
            <DialogContent className="max-h-[92vh] w-[calc(100vw-1rem)] overflow-hidden rounded-3xl border-0 bg-white p-0 sm:max-w-3xl [&>button]:text-white/80 [&>button]:hover:text-white [&>button]:hover:bg-white/10 [&>button]:rounded-xl">
                <DialogTitle className="sr-only">İçerik Sağlığı Raporu</DialogTitle>
                <DialogDescription className="sr-only">
                    Ders adımlarındaki eksik, hatalı ve riskli içerikleri listeler.
                </DialogDescription>

                {/* Gradyan başlık */}
                <div className="relative overflow-hidden bg-gradient-to-br from-indigo-950 via-indigo-800 to-fuchsia-900 px-5 pb-5 pt-6 sm:px-7">
                    <div className="pointer-events-none absolute -right-10 -top-16 h-40 w-40 rounded-full bg-amber-300/20 blur-2xl" />
                    <div className="pointer-events-none absolute -bottom-16 left-10 h-36 w-36 rounded-full bg-fuchsia-400/20 blur-2xl" />
                    <div className="relative flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
                        <div className="min-w-0">
                            <div className="inline-flex items-center gap-1.5 rounded-full border border-white/20 bg-white/10 px-2.5 py-1 text-[10px] font-black uppercase tracking-widest text-amber-200 backdrop-blur">
                                <ShieldCheck className="h-3 w-3" /> İçerik Sağlığı
                            </div>
                            <h2 className="mt-2 truncate text-lg font-black text-white sm:text-xl">
                                {title || 'Ders içeriği'}
                            </h2>
                            <p className="mt-0.5 text-xs font-medium text-indigo-100/80">
                                {subtitle || 'Yayın öncesi otomatik içerik kontrolü'}
                            </p>
                            <div className="mt-3 flex flex-wrap items-center gap-1.5">
                                <span className="inline-flex items-center gap-1 rounded-lg bg-white/10 px-2 py-1 text-[10px] font-bold text-white/90">
                                    <Layers className="h-3 w-3" /> {report.totalSteps} adım
                                </span>
                                <span className="inline-flex items-center gap-1 rounded-lg bg-white/10 px-2 py-1 text-[10px] font-bold text-white/90">
                                    <Clock className="h-3 w-3" /> ~{formatLessonMinutes(report.estimatedMinutes)}
                                </span>
                                {report.hiddenSteps > 0 && (
                                    <span className="inline-flex items-center gap-1 rounded-lg bg-amber-400/20 px-2 py-1 text-[10px] font-bold text-amber-100">
                                        {report.hiddenSteps} gizli adım
                                    </span>
                                )}
                                {report.externalLinks.length > 0 && (
                                    <span className="inline-flex items-center gap-1 rounded-lg bg-white/10 px-2 py-1 text-[10px] font-bold text-white/90">
                                        <ExternalLink className="h-3 w-3" /> {report.externalLinks.length} dış bağlantı
                                    </span>
                                )}
                            </div>
                        </div>

                        <div className="flex items-center gap-4">
                            <div className="text-right">
                                <div className={cn('text-sm font-black', tone.text)}>{tone.label}</div>
                                <div className="mt-1 space-y-0.5 text-[10px] font-bold text-white/70">
                                    <div className="flex items-center justify-end gap-1">
                                        <span className="h-1.5 w-1.5 rounded-full bg-rose-400" /> {report.errorCount} hata
                                    </div>
                                    <div className="flex items-center justify-end gap-1">
                                        <span className="h-1.5 w-1.5 rounded-full bg-amber-300" /> {report.warningCount} uyarı
                                    </div>
                                    <div className="flex items-center justify-end gap-1">
                                        <span className="h-1.5 w-1.5 rounded-full bg-sky-300" /> {report.infoCount} öneri
                                    </div>
                                </div>
                            </div>
                            <ScoreRing score={report.score} />
                        </div>
                    </div>
                </div>

                {/* Gövde */}
                <div className="flex max-h-[calc(92vh-13rem)] flex-col">
                    <div className="flex flex-wrap items-center justify-between gap-2 border-b border-slate-100 bg-slate-50/70 px-4 py-3 sm:px-5">
                        <div className="flex flex-wrap items-center gap-1.5">
                            {filters.map(item => (
                                <button
                                    key={item.key}
                                    type="button"
                                    onClick={() => setFilter(item.key)}
                                    className={cn(
                                        'inline-flex items-center gap-1.5 rounded-xl border px-2.5 py-1.5 text-[11px] font-black transition-colors cursor-pointer',
                                        filter === item.key
                                            ? 'border-indigo-600 bg-indigo-600 text-white shadow-sm'
                                            : 'border-slate-200 bg-white text-slate-600 hover:bg-slate-100'
                                    )}
                                >
                                    {item.label}
                                    <span className={cn(
                                        'rounded-md px-1 py-0.5 text-[10px]',
                                        filter === item.key ? 'bg-white/20 text-white' : 'bg-slate-100 text-slate-600'
                                    )}>
                                        {item.count}
                                    </span>
                                </button>
                            ))}
                        </div>
                        <div className="flex items-center gap-1.5 text-[10px] font-bold text-slate-500">
                            <Filter className="h-3 w-3" />
                            Adım sırasına göre
                        </div>
                    </div>

                    <div className="flex-1 overflow-y-auto px-4 py-3 sm:px-5">
                        <IssueList
                            issues={filtered}
                            onJumpToStep={onJumpToStep}
                            onAfterJump={() => onOpenChange(false)}
                            emptyMessage={
                                filter === 'all'
                                    ? 'Harika! Bu derste sorun bulunmadı.'
                                    : 'Bu kategoride sorun yok.'
                            }
                        />
                    </div>

                    <div className="flex flex-wrap items-center justify-between gap-2 border-t border-slate-100 bg-slate-50/70 px-4 py-3 sm:px-5">
                        <div className="flex flex-wrap items-center gap-1.5">
                            <HealthStat label="Adım" value={report.totalSteps} tone="slate" icon={Layers} />
                            <HealthStat label="Yayında" value={report.publishedSteps} tone="sky" icon={CheckCircle2} />
                            <HealthStat label="Hata" value={report.errorCount} tone="rose" icon={XCircle} />
                            <HealthStat label="Uyarı" value={report.warningCount} tone="amber" icon={AlertTriangle} />
                        </div>
                        <div className="flex items-center gap-2">
                            {extraActions}
                            <Button
                                type="button"
                                onClick={() => onOpenChange(false)}
                                className="h-9 rounded-xl bg-slate-900 px-4 text-xs font-black text-white hover:bg-slate-800"
                            >
                                Kapat
                            </Button>
                        </div>
                    </div>
                </div>
            </DialogContent>
        </Dialog>
    );
}

/* ------------------------------------------------------------------ */
/* Müfredat geneli rapor                                              */
/* ------------------------------------------------------------------ */

function withStepParam(href: string, stepIndex?: number | null): string {
    if (typeof stepIndex !== 'number' || stepIndex < 0) return href;
    const separator = href.includes('?') ? '&' : '?';
    return `${href}${separator}step=${stepIndex}`;
}

export type HealthTopicEntry = {
    id: string;
    title: string;
    unitTitle?: string;
    courseTitle?: string;
    steps: LessonStep[];
    editHref: string;
    presentationHref?: string;
};

export function CurriculumHealthDialog({
    open,
    onOpenChange,
    topics,
    initialTopicId,
}: {
    open: boolean;
    onOpenChange: (open: boolean) => void;
    topics: HealthTopicEntry[];
    /** Dialog açıldığında doğrudan bu konunun detayını gösterir. */
    initialTopicId?: string | null;
}) {
    const [selectedId, setSelectedId] = useState<string | null>(null);
    const [topicQuery, setTopicQuery] = useState('');
    const [topicFilter, setTopicFilter] = useState<'all' | 'issues' | 'errors' | 'clean'>('all');

    useEffect(() => {
        if (open) {
            setSelectedId(initialTopicId || null);
            setTopicQuery('');
            setTopicFilter('all');
        }
    }, [open, initialTopicId]);

    const rows = useMemo(
        () =>
            topics
                .map(topic => ({ topic, report: validateLessonSteps(topic.steps) }))
                .sort((a, b) =>
                    b.report.errorCount - a.report.errorCount ||
                    b.report.warningCount - a.report.warningCount ||
                    a.report.score - b.report.score
                ),
        [topics]
    );

    const selected = rows.find(row => row.topic.id === selectedId) || null;

    const filterCounts = useMemo(
        () => ({
            all: rows.length,
            issues: rows.filter(row => row.report.errorCount > 0 || row.report.warningCount > 0 || row.report.infoCount > 0).length,
            errors: rows.filter(row => row.report.errorCount > 0).length,
            clean: rows.filter(row => row.report.errorCount === 0 && row.report.warningCount === 0).length,
        }),
        [rows]
    );

    const normalizedQuery = topicQuery.trim().toLocaleLowerCase('tr-TR');
    const visibleRows = useMemo(
        () =>
            rows.filter(({ topic, report }) => {
                if (topicFilter === 'issues' && !(report.errorCount > 0 || report.warningCount > 0 || report.infoCount > 0)) {
                    return false;
                }
                if (topicFilter === 'errors' && report.errorCount === 0) return false;
                if (topicFilter === 'clean' && (report.errorCount > 0 || report.warningCount > 0)) return false;
                if (!normalizedQuery) return true;
                const haystack = `${topic.title} ${topic.unitTitle || ''}`.toLocaleLowerCase('tr-TR');
                return haystack.includes(normalizedQuery);
            }),
        [rows, topicFilter, normalizedQuery]
    );

    const topicFilterOptions: { key: typeof topicFilter; label: string; count: number; activeTone: string }[] = [
        { key: 'all', label: 'Tümü', count: filterCounts.all, activeTone: 'border-slate-900 bg-slate-900 text-white' },
        { key: 'issues', label: 'Sorunlu', count: filterCounts.issues, activeTone: 'border-amber-500 bg-amber-500 text-white' },
        { key: 'errors', label: 'Hatalı', count: filterCounts.errors, activeTone: 'border-rose-600 bg-rose-600 text-white' },
        { key: 'clean', label: 'Temiz', count: filterCounts.clean, activeTone: 'border-emerald-600 bg-emerald-600 text-white' },
    ];

    const resetTopicFilters = () => {
        setTopicQuery('');
        setTopicFilter('all');
    };

    const totals = useMemo(
        () => ({
            topics: rows.length,
            risky: rows.filter(row => row.report.errorCount > 0 || row.report.warningCount > 0).length,
            errors: rows.reduce((sum, row) => sum + row.report.errorCount, 0),
            warnings: rows.reduce((sum, row) => sum + row.report.warningCount, 0),
            steps: rows.reduce((sum, row) => sum + row.report.totalSteps, 0),
        }),
        [rows]
    );

    const avgScore = rows.length
        ? Math.round(rows.reduce((sum, row) => sum + row.report.score, 0) / rows.length)
        : 100;
    const tone = scoreTone(avgScore);

    return (
        <Dialog
            open={open}
            onOpenChange={(next) => {
                if (!next) {
                    setSelectedId(null);
                    setTopicQuery('');
                    setTopicFilter('all');
                }
                onOpenChange(next);
            }}
        >
            <DialogContent className="max-h-[92vh] w-[calc(100vw-1rem)] overflow-hidden rounded-3xl border-0 bg-white p-0 sm:max-w-4xl [&>button]:text-white/80 [&>button]:hover:text-white [&>button]:hover:bg-white/10 [&>button]:rounded-xl">
                <DialogTitle className="sr-only">Müfredat İçerik Sağlığı Raporu</DialogTitle>
                <DialogDescription className="sr-only">
                    Seçili dersteki tüm konuların içerik kalitesini tarar.
                </DialogDescription>

                <div className="relative overflow-hidden bg-gradient-to-br from-indigo-950 via-indigo-800 to-fuchsia-900 px-5 pb-5 pt-6 sm:px-7">
                    <div className="pointer-events-none absolute -right-10 -top-16 h-40 w-40 rounded-full bg-amber-300/20 blur-2xl" />
                    <div className="pointer-events-none absolute -bottom-16 left-10 h-36 w-36 rounded-full bg-fuchsia-400/20 blur-2xl" />
                    <div className="relative flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
                        <div className="min-w-0">
                            <div className="inline-flex items-center gap-1.5 rounded-full border border-white/20 bg-white/10 px-2.5 py-1 text-[10px] font-black uppercase tracking-widest text-amber-200 backdrop-blur">
                                <ShieldCheck className="h-3 w-3" /> Müfredat Taraması
                            </div>
                            <h2 className="mt-2 text-lg font-black text-white sm:text-xl">
                                {selected ? selected.topic.title : 'Tüm Konuların İçerik Sağlığı'}
                            </h2>
                            <p className="mt-0.5 text-xs font-medium text-indigo-100/80">
                                {selected
                                    ? `${selected.topic.unitTitle ? selected.topic.unitTitle + ' · ' : ''}${selected.report.totalSteps} adım tarandı`
                                    : `${totals.topics} konu · ${totals.steps} adım · ortalama ${avgScore}/100`}
                            </p>
                            {!selected && (
                                <div className="mt-3 flex flex-wrap items-center gap-1.5">
                                    <span className="inline-flex items-center gap-1 rounded-lg bg-rose-400/20 px-2 py-1 text-[10px] font-bold text-rose-100">
                                        <XCircle className="h-3 w-3" /> {totals.errors} hata
                                    </span>
                                    <span className="inline-flex items-center gap-1 rounded-lg bg-amber-400/20 px-2 py-1 text-[10px] font-bold text-amber-100">
                                        <AlertTriangle className="h-3 w-3" /> {totals.warnings} uyarı
                                    </span>
                                    <span className="inline-flex items-center gap-1 rounded-lg bg-white/10 px-2 py-1 text-[10px] font-bold text-white/90">
                                        {totals.risky} konu dikkat istiyor
                                    </span>
                                </div>
                            )}
                        </div>

                        <div className="flex items-center gap-3">
                            {selected && (
                                <div className="text-right">
                                    <div className={cn('text-sm font-black', scoreTone(selected.report.score).text)}>
                                        {scoreTone(selected.report.score).label}
                                    </div>
                                    <div className="mt-1 text-[10px] font-bold text-white/70">
                                        {selected.report.errorCount} hata · {selected.report.warningCount} uyarı
                                    </div>
                                </div>
                            )}
                            <ScoreRing score={selected ? selected.report.score : avgScore} />
                        </div>
                    </div>
                </div>

                <div className="flex max-h-[calc(92vh-13rem)] flex-col">
                    <div className="flex-1 overflow-y-auto px-4 py-3 sm:px-5">
                        {selected ? (
                            <div className="space-y-3">
                                <div className="flex flex-wrap items-center justify-between gap-2">
                                    <button
                                        type="button"
                                        onClick={() => setSelectedId(null)}
                                        className="inline-flex items-center gap-1 rounded-xl border border-slate-200 bg-white px-2.5 py-1.5 text-[11px] font-black text-slate-700 hover:bg-slate-50 cursor-pointer"
                                    >
                                        <ChevronLeft className="h-3.5 w-3.5" /> Tüm konular
                                    </button>
                                    <div className="flex flex-wrap items-center gap-1.5">
                                        {selected.topic.presentationHref && (
                                            <Link
                                                href={selected.topic.presentationHref}
                                                className="inline-flex items-center gap-1 rounded-xl border border-slate-200 bg-white px-2.5 py-1.5 text-[11px] font-black text-slate-700 transition-colors hover:border-indigo-200 hover:bg-indigo-50 hover:text-indigo-700"
                                            >
                                                <ExternalLink className="h-3.5 w-3.5" /> Sunumu Aç
                                            </Link>
                                        )}
                                        <Link
                                            href={withStepParam(selected.topic.editHref, selected.report.issues[0]?.stepIndex)}
                                            className="inline-flex items-center gap-1 rounded-xl bg-indigo-600 px-2.5 py-1.5 text-[11px] font-black text-white transition-colors hover:bg-indigo-500"
                                        >
                                            Konuyu Düzenle
                                            <ArrowRight className="h-3.5 w-3.5" />
                                        </Link>
                                    </div>
                                </div>
                                <IssueList
                                    issues={selected.report.issues}
                                    emptyMessage="Bu konuda sorun bulunmadı. Harika!"
                                />
                            </div>
                        ) : rows.length === 0 ? (
                            <div className="flex flex-col items-center justify-center gap-2 rounded-2xl border border-dashed border-slate-300 bg-slate-50 py-12 text-center">
                                <Layers className="h-8 w-8 text-slate-300" />
                                <p className="text-xs font-bold text-slate-600">Taranacak konu bulunamadı.</p>
                            </div>
                        ) : (
                            <div className="space-y-3">
                                <div className="flex flex-col gap-2 sm:flex-row sm:items-center sm:justify-between">
                                    <div className="relative min-w-0 flex-1 sm:max-w-xs">
                                        <Search className="pointer-events-none absolute left-3 top-1/2 h-3.5 w-3.5 -translate-y-1/2 text-slate-400" />
                                        <input
                                            type="search"
                                            value={topicQuery}
                                            onChange={(e) => setTopicQuery(e.target.value)}
                                            placeholder="Konu veya ünite ara"
                                            aria-label="Konu veya ünite ara"
                                            className="h-9 w-full rounded-xl border border-slate-200 bg-white pl-9 pr-8 text-xs font-semibold text-slate-900 outline-none transition-colors placeholder:font-medium placeholder:text-slate-400 focus:border-indigo-300 focus:ring-2 focus:ring-indigo-100"
                                        />
                                        {topicQuery && (
                                            <button
                                                type="button"
                                                onClick={() => setTopicQuery('')}
                                                aria-label="Aramayı temizle"
                                                className="absolute right-2 top-1/2 flex h-6 w-6 -translate-y-1/2 cursor-pointer items-center justify-center rounded-lg text-slate-400 transition-colors hover:bg-slate-100 hover:text-slate-700"
                                            >
                                                <X className="h-3.5 w-3.5" />
                                            </button>
                                        )}
                                    </div>
                                    <div className="flex flex-wrap items-center gap-1.5">
                                        {topicFilterOptions.map(option => {
                                            const active = topicFilter === option.key;
                                            return (
                                                <button
                                                    key={option.key}
                                                    type="button"
                                                    onClick={() => setTopicFilter(option.key)}
                                                    aria-pressed={active}
                                                    className={cn(
                                                        'inline-flex h-8 cursor-pointer items-center gap-1 rounded-xl border px-2.5 text-[11px] font-black transition-colors active:scale-95',
                                                        active
                                                            ? option.activeTone
                                                            : 'border-slate-200 bg-white text-slate-600 hover:bg-slate-50'
                                                    )}
                                                >
                                                    {option.label}
                                                    <span
                                                        className={cn(
                                                            'rounded-md px-1 py-0.5 text-[10px]',
                                                            active ? 'bg-white/20 text-white' : 'bg-slate-100 text-slate-600'
                                                        )}
                                                    >
                                                        {option.count}
                                                    </span>
                                                </button>
                                            );
                                        })}
                                    </div>
                                </div>

                                {visibleRows.length === 0 ? (
                                    <div className="flex flex-col items-center justify-center gap-2 rounded-2xl border border-dashed border-slate-300 bg-slate-50 py-10 text-center">
                                        <Search className="h-7 w-7 text-slate-300" />
                                        <p className="text-xs font-bold text-slate-600">
                                            Bu filtrede konu bulunamadı.
                                        </p>
                                        <button
                                            type="button"
                                            onClick={resetTopicFilters}
                                            className="mt-1 inline-flex h-8 cursor-pointer items-center gap-1 rounded-xl border border-indigo-200 bg-white px-3 text-[11px] font-black text-indigo-700 transition-colors hover:bg-indigo-50"
                                        >
                                            Filtreleri Temizle
                                        </button>
                                    </div>
                                ) : (
                                    <div className="space-y-2">
                                        {visibleRows.map(({ topic, report }) => {
                                            const rowTone = scoreTone(report.score);
                                    return (
                                        <div
                                            key={topic.id}
                                            className="rounded-2xl border border-slate-200 bg-white p-3 transition-colors hover:border-indigo-200 hover:bg-indigo-50/30"
                                        >
                                            <div className="flex flex-col gap-2 sm:flex-row sm:items-center sm:justify-between">
                                                <button
                                                    type="button"
                                                    onClick={() => setSelectedId(topic.id)}
                                                    className="min-w-0 flex-1 text-left cursor-pointer"
                                                >
                                                    <div className="flex flex-wrap items-center gap-1.5">
                                                        <span className={cn('rounded-md border px-1.5 py-0.5 text-[10px] font-black', rowTone.chip)}>
                                                            {report.score}/100
                                                        </span>
                                                        <span className="text-[10px] font-bold text-slate-500">{report.totalSteps} adım</span>
                                                        {report.errorCount > 0 && (
                                                            <span className="rounded-md bg-rose-50 px-1.5 py-0.5 text-[10px] font-black text-rose-700">
                                                                {report.errorCount} hata
                                                            </span>
                                                        )}
                                                        {report.warningCount > 0 && (
                                                            <span className="rounded-md bg-amber-50 px-1.5 py-0.5 text-[10px] font-black text-amber-700">
                                                                {report.warningCount} uyarı
                                                            </span>
                                                        )}
                                                    </div>
                                                    <p className="mt-1 truncate text-sm font-bold text-slate-900">{topic.title}</p>
                                                    {topic.unitTitle && (
                                                        <p className="truncate text-[10px] font-medium text-slate-500">{topic.unitTitle}</p>
                                                    )}
                                                    {report.issues.length > 0 && (
                                                        <p className="mt-1 line-clamp-1 text-[11px] font-medium text-slate-600">
                                                            {report.issues[0].message}
                                                        </p>
                                                    )}
                                                </button>
                                                <div className="flex shrink-0 items-center gap-1.5">
                                                    <Button
                                                        type="button"
                                                        size="sm"
                                                        variant="outline"
                                                        onClick={() => setSelectedId(topic.id)}
                                                        className="h-8 rounded-xl border-slate-200 bg-white px-2.5 text-[11px] font-black text-slate-700 hover:bg-slate-50"
                                                    >
                                                        Detay
                                                    </Button>
                                                    <Button
                                                        type="button"
                                                        size="sm"
                                                        asChild
                                                        className="h-8 rounded-xl bg-indigo-600 px-2.5 text-[11px] font-black text-white hover:bg-indigo-500"
                                                    >
                                                        <Link href={withStepParam(topic.editHref, report.issues[0]?.stepIndex)}>
                                                            Düzelt
                                                            <ArrowRight className="ml-1 h-3 w-3" />
                                                        </Link>
                                                    </Button>
                                                </div>
                                            </div>
                                        </div>
                                    );
                                        })}
                                    </div>
                                )}
                            </div>
                        )}
                    </div>

                    <div className="flex flex-wrap items-center justify-between gap-2 border-t border-slate-100 bg-slate-50/70 px-4 py-3 sm:px-5">
                        <div className="flex flex-wrap items-center gap-1.5">
                            <HealthStat label="Konu" value={totals.topics} tone="slate" icon={Layers} />
                            <HealthStat label="Hata" value={totals.errors} tone="rose" icon={XCircle} />
                            <HealthStat label="Uyarı" value={totals.warnings} tone="amber" icon={AlertTriangle} />
                        </div>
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
