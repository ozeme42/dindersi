'use client';

import React, { useCallback, useEffect, useMemo, useState } from 'react';
import {
    ChevronRight,
    ClipboardList,
    Clock,
    Copy,
    Layers,
    Printer,
    RotateCcw,
    StickyNote,
    Target,
    Wand2,
} from 'lucide-react';
import { Button } from '@/components/ui/button';
import {
    Dialog,
    DialogContent,
    DialogDescription,
    DialogHeader,
    DialogTitle,
} from '@/components/ui/dialog';
import { useToast } from '@/hooks/use-toast';
import { cn } from '@/lib/utils';
import type { LessonStep } from '@/lib/types';
import {
    buildLessonPlan,
    distributeLessonMinutes,
    formatLessonPlanHtml,
    formatLessonPlanText,
    formatPlanMinutes,
    formatTimelineClock,
} from '@/lib/lesson-plan';

const TARGET_OPTIONS = [30, 40, 45, 60];
const MIN_TARGET_MINUTES = 15;
const MAX_TARGET_MINUTES = 180;
const TARGET_STORAGE_KEY = 'dindersi_lesson_plan_target_minutes';
const DEFAULT_TARGET_MINUTES = 40;

function readStoredTarget(): number {
    if (typeof window === 'undefined') return DEFAULT_TARGET_MINUTES;
    try {
        const stored = Number(window.localStorage.getItem(TARGET_STORAGE_KEY));
        if (Number.isFinite(stored) && stored >= MIN_TARGET_MINUTES && stored <= MAX_TARGET_MINUTES) {
            return Math.round(stored);
        }
    } catch {}
    return DEFAULT_TARGET_MINUTES;
}

async function copyTextToClipboard(text: string): Promise<boolean> {
    try {
        if (typeof navigator !== 'undefined' && navigator.clipboard?.writeText) {
            await navigator.clipboard.writeText(text);
            return true;
        }
    } catch {}

    try {
        const textarea = document.createElement('textarea');
        textarea.value = text;
        textarea.setAttribute('readonly', 'true');
        textarea.style.position = 'fixed';
        textarea.style.top = '-1000px';
        textarea.style.opacity = '0';
        document.body.appendChild(textarea);
        textarea.select();
        const ok = document.execCommand('copy');
        document.body.removeChild(textarea);
        return ok;
    } catch {
        return false;
    }
}

function printHtmlDocument(html: string) {
    const previous = document.getElementById('dindersi-lesson-plan-print-frame');
    if (previous) previous.remove();

    const iframe = document.createElement('iframe');
    iframe.id = 'dindersi-lesson-plan-print-frame';
    iframe.setAttribute('aria-hidden', 'true');
    iframe.tabIndex = -1;
    iframe.style.position = 'fixed';
    iframe.style.right = '0';
    iframe.style.bottom = '0';
    iframe.style.width = '0';
    iframe.style.height = '0';
    iframe.style.border = '0';
    document.body.appendChild(iframe);

    const win = iframe.contentWindow;
    const doc = win?.document;
    if (!win || !doc) {
        iframe.remove();
        throw new Error('Yazdırma çerçevesi oluşturulamadı.');
    }

    doc.open();
    doc.write(html);
    doc.close();

    const cleanup = () => {
        window.setTimeout(() => {
            try {
                iframe.remove();
            } catch {}
        }, 400);
    };
    win.addEventListener('afterprint', cleanup, { once: true });

    window.setTimeout(() => {
        try {
            win.focus();
            win.print();
        } catch {
            cleanup();
        }
    }, 80);

    // Güvenlik ağı: afterprint bazı tarayıcılarda tetiklenmezse iframe birikmesin.
    window.setTimeout(() => {
        try {
            if (iframe.isConnected) iframe.remove();
        } catch {}
    }, 90000);
}

export type LessonPlanDialogProps = {
    open: boolean;
    onOpenChange: (open: boolean) => void;
    topicTitle: string;
    steps: LessonStep[];
    courseTitle?: string;
    unitTitle?: string;
    onSelectStep?: (index: number) => void;
    /** Verilirse hedef süreye göre adım sürelerini dağıtma düğmesi gösterilir. */
    onApplyDurations?: (durations: number[]) => void;
    /** Verilirse özel süreleri temizleyip otomatik tahminlere dönme düğmesi gösterilir. */
    onResetDurations?: () => void;
};

/**
 * Ders Planı & Zaman Çizelgesi dialogu.
 * Adımların planlanan sürelerini, öğretmen notlarını ve toplam ders süresini
 * hedef süreyle karşılaştırır; kopyalama ve A4 yazdırma/PDF sunar.
 */
export function LessonPlanDialog({
    open,
    onOpenChange,
    topicTitle,
    steps,
    courseTitle,
    unitTitle,
    onSelectStep,
    onApplyDurations,
    onResetDurations,
}: LessonPlanDialogProps) {
    const { toast } = useToast();
    const [targetMinutes, setTargetMinutes] = useState<number>(DEFAULT_TARGET_MINUTES);
    const [targetDraft, setTargetDraft] = useState<string>(String(DEFAULT_TARGET_MINUTES));

    useEffect(() => {
        if (open) {
            const stored = readStoredTarget();
            setTargetMinutes(stored);
            setTargetDraft(String(stored));
        }
    }, [open]);

    const plan = useMemo(
        () => buildLessonPlan(steps, { title: topicTitle || 'Ders Planı' }),
        [steps, topicTitle]
    );

    const delta = targetMinutes - plan.totalMinutes;
    const isOverTarget = delta < -0.05;
    const isTight = !isOverTarget && delta <= 3;
    const progressPct = targetMinutes > 0
        ? Math.max(0, Math.min(100, Math.round((plan.totalMinutes / targetMinutes) * 100)))
        : 0;
    const targetStatus = isOverTarget
        ? `Hedefi ${formatPlanMinutes(Math.abs(delta))} aşıyor`
        : delta < 0.5
            ? 'Tam hedefte'
            : `${formatPlanMinutes(delta)} kaldı`;

    const stepCount = plan.steps.length;
    const canDistribute = Boolean(onApplyDurations) && stepCount > 0 && targetMinutes >= stepCount;
    const isBalancedToTarget =
        stepCount > 0 &&
        plan.customDurationSteps === stepCount &&
        Math.abs(plan.totalMinutes - targetMinutes) < 0.01;

    const persistTarget = useCallback((value: number) => {
        setTargetMinutes(value);
        setTargetDraft(String(value));
        try {
            window.localStorage.setItem(TARGET_STORAGE_KEY, String(value));
        } catch {}
    }, []);

    const handleSelectTarget = (value: number) => {
        persistTarget(value);
    };

    const handleTargetInputChange = (raw: string) => {
        setTargetDraft(raw);
        const parsed = Number(raw);
        if (raw.trim() === '' || !Number.isFinite(parsed)) return;
        if (parsed < MIN_TARGET_MINUTES || parsed > MAX_TARGET_MINUTES) return;
        const rounded = Math.round(parsed);
        if (rounded !== targetMinutes) {
            setTargetMinutes(rounded);
            try {
                window.localStorage.setItem(TARGET_STORAGE_KEY, String(rounded));
            } catch {}
        }
    };

    const commitTargetDraft = () => {
        const parsed = Number(targetDraft);
        if (targetDraft.trim() === '' || !Number.isFinite(parsed)) {
            setTargetDraft(String(targetMinutes));
            return;
        }
        const clamped = Math.min(MAX_TARGET_MINUTES, Math.max(MIN_TARGET_MINUTES, Math.round(parsed)));
        persistTarget(clamped);
    };

    const isPresetTarget = TARGET_OPTIONS.includes(targetMinutes);

    const handleDistribute = useCallback(() => {
        if (!onApplyDurations) return;
        const durations = distributeLessonMinutes(steps, targetMinutes);
        if (durations.length !== plan.steps.length) {
            toast({
                title: 'Süreler dağıtılamadı',
                description: 'Hedef süre adım sayısından az olamaz. Daha yüksek bir hedef seç.',
                variant: 'destructive',
            });
            return;
        }
        onApplyDurations(durations);
        toast({
            title: 'Süreler hedefe dağıtıldı',
            description: `${durations.length} adım ${targetMinutes} dk hedefine göre planlandı. Düzenleyicide Ctrl+Z ile geri alabilirsin.`,
        });
    }, [onApplyDurations, steps, targetMinutes, plan.steps.length, toast]);

    const handleResetDurations = useCallback(() => {
        if (!onResetDurations) return;
        onResetDurations();
        toast({
            title: 'Otomatik sürelere dönüldü',
            description: `${plan.totalSteps} adımın süresi türüne göre otomatik tahminlere bırakıldı. Düzenleyicide Ctrl+Z ile geri alabilirsin.`,
        });
    }, [onResetDurations, plan.totalSteps, toast]);

    const handleCopy = useCallback(async () => {
        const text = formatLessonPlanText(plan);
        const ok = await copyTextToClipboard(text);
        if (ok) {
            toast({
                title: 'Ders planı kopyalandı',
                description: `${plan.totalSteps} adım ve öğretmen notları panoya alındı.`,
            });
        } else {
            toast({
                title: 'Kopyalanamadı',
                description: 'Panoya erişim engellendi. "Yazdır / PDF" seçeneğini kullanabilirsin.',
                variant: 'destructive',
            });
        }
    }, [plan, toast]);

    const handlePrint = useCallback(() => {
        try {
            const html = formatLessonPlanHtml(plan, {
                courseTitle,
                unitTitle,
                targetMinutes,
                generatedAt: new Date(),
            });
            printHtmlDocument(html);
        } catch (err: any) {
            toast({
                title: 'Yazdırma başlatılamadı',
                description: err?.message || 'Tarayıcının yazdırma penceresi açılamadı.',
                variant: 'destructive',
            });
        }
    }, [plan, courseTitle, unitTitle, targetMinutes, toast]);

    return (
        <Dialog open={open} onOpenChange={onOpenChange}>
            <DialogContent className="max-h-[92vh] w-[calc(100vw-1rem)] overflow-hidden rounded-3xl border-0 bg-white p-0 shadow-2xl sm:max-w-3xl [&>button]:rounded-xl [&>button]:text-white/80 [&>button]:hover:bg-white/10 [&>button]:hover:text-white">
                {/* Gradyan başlık */}
                <div className="relative overflow-hidden bg-gradient-to-br from-indigo-950 via-indigo-800 to-fuchsia-900 px-5 pb-5 pt-6 sm:px-7">
                    <div className="pointer-events-none absolute -right-10 -top-16 h-40 w-40 rounded-full bg-amber-300/20 blur-2xl" />
                    <div className="pointer-events-none absolute -bottom-16 left-10 h-36 w-36 rounded-full bg-fuchsia-400/20 blur-2xl" />
                    <div className="relative">
                        <div className="inline-flex items-center gap-1.5 rounded-full border border-white/20 bg-white/10 px-2.5 py-1 text-[10px] font-black uppercase tracking-widest text-amber-200 backdrop-blur">
                            <ClipboardList className="h-3 w-3" /> Ders Planı &amp; Zaman Çizelgesi
                        </div>
                        <DialogHeader className="mt-2 space-y-1 text-left">
                            <DialogTitle className="text-lg font-black text-white sm:text-xl">
                                Ders Planı
                            </DialogTitle>
                            <DialogDescription className="text-xs font-medium text-indigo-100/80">
                                Adım süreleri, öğretmen notları ve toplam zaman dengesi. Öğretmen notları yalnızca bu planda ve içerik yönetiminde görünür.
                            </DialogDescription>
                        </DialogHeader>
                        <p className="mt-2.5 truncate text-sm font-black text-white">
                            {plan.title}
                        </p>
                        <div className="mt-2 flex flex-wrap items-center gap-1.5">
                            <span className="inline-flex items-center gap-1 rounded-lg bg-white/10 px-2 py-1 text-[10px] font-bold text-white/90">
                                <Layers className="h-3 w-3" /> {plan.totalSteps} adım
                            </span>
                            <span className="inline-flex items-center gap-1 rounded-lg bg-white/10 px-2 py-1 text-[10px] font-bold text-white/90">
                                <Clock className="h-3 w-3" /> {formatPlanMinutes(plan.totalMinutes)}
                            </span>
                            <span className="inline-flex items-center gap-1 rounded-lg bg-amber-400/20 px-2 py-1 text-[10px] font-bold text-amber-100">
                                <StickyNote className="h-3 w-3" /> {plan.noteCount} not
                            </span>
                            {plan.hiddenSteps > 0 && (
                                <span className="inline-flex items-center gap-1 rounded-lg bg-rose-400/20 px-2 py-1 text-[10px] font-bold text-rose-100">
                                    {plan.hiddenSteps} gizli adım
                                </span>
                            )}
                        </div>
                    </div>
                </div>

                <div className="flex max-h-[calc(92dvh-21rem)] flex-col">
                    {/* Hedef süre karşılaştırması */}
                    <div className="border-b border-slate-100 bg-slate-50/70 px-4 py-3 sm:px-5">
                        <div className="flex flex-wrap items-center justify-between gap-2">
                            <span className="inline-flex items-center gap-1.5 text-[11px] font-black uppercase tracking-wider text-slate-500">
                                <Target className="h-3.5 w-3.5 text-indigo-500" /> Ders Süresi Hedefi
                            </span>
                            <div className="flex flex-wrap items-center justify-end gap-1.5">
                                <div className="flex items-center gap-0.5 rounded-xl border border-slate-200 bg-white p-0.5" role="group" aria-label="Hedef ders süresi">
                                    {TARGET_OPTIONS.map((option) => {
                                        const active = targetMinutes === option;
                                        return (
                                            <button
                                                key={option}
                                                type="button"
                                                onClick={() => handleSelectTarget(option)}
                                                aria-pressed={active}
                                                className={cn(
                                                    'h-7 rounded-lg px-2.5 text-[11px] font-black transition-all cursor-pointer',
                                                    active
                                                        ? 'bg-gradient-to-r from-indigo-600 to-fuchsia-600 text-white shadow-xs'
                                                        : 'text-slate-600 hover:bg-slate-100 hover:text-slate-900'
                                                )}
                                            >
                                                {option} dk
                                            </button>
                                        );
                                    })}
                                </div>
                                <div
                                    className={cn(
                                        'flex items-center gap-1 rounded-xl border px-1.5 py-0.5 transition-colors',
                                        isPresetTarget
                                            ? 'border-slate-200 bg-white'
                                            : 'border-indigo-300 bg-indigo-50'
                                    )}
                                >
                                    <label
                                        htmlFor="lesson-plan-custom-target"
                                        className="pl-1 text-[10px] font-bold text-slate-500"
                                    >
                                        Özel
                                    </label>
                                    <input
                                        id="lesson-plan-custom-target"
                                        type="number"
                                        inputMode="numeric"
                                        min={MIN_TARGET_MINUTES}
                                        max={MAX_TARGET_MINUTES}
                                        step={1}
                                        value={targetDraft}
                                        onChange={(e) => handleTargetInputChange(e.target.value)}
                                        onBlur={commitTargetDraft}
                                        onKeyDown={(e) => {
                                            if (e.key === 'Enter') e.currentTarget.blur();
                                        }}
                                        aria-label={`Özel hedef süre (${MIN_TARGET_MINUTES}–${MAX_TARGET_MINUTES} dakika)`}
                                        title={`Özel hedef süre (${MIN_TARGET_MINUTES}–${MAX_TARGET_MINUTES} dk)`}
                                        className="h-7 w-11 rounded-md bg-transparent text-center text-[11px] font-black text-slate-900 outline-none tabular-nums [appearance:textfield] focus:bg-white focus:ring-2 focus:ring-indigo-200 [&::-webkit-inner-spin-button]:appearance-none [&::-webkit-outer-spin-button]:appearance-none"
                                    />
                                    <span className="pr-1 text-[10px] font-bold text-slate-500">dk</span>
                                </div>
                            </div>
                        </div>
                        <div className="mt-2.5">
                            <div
                                className="h-2 w-full overflow-hidden rounded-full bg-slate-200"
                                role="progressbar"
                                aria-valuemin={0}
                                aria-valuemax={100}
                                aria-valuenow={progressPct}
                                aria-label="Planlanan süre / hedef süre"
                            >
                                <div
                                    className={cn(
                                        'h-full rounded-full transition-all duration-500',
                                        isOverTarget
                                            ? 'bg-gradient-to-r from-rose-500 via-orange-500 to-amber-500'
                                            : isTight
                                                ? 'bg-gradient-to-r from-amber-400 to-orange-500'
                                                : 'bg-gradient-to-r from-emerald-500 via-teal-500 to-indigo-500'
                                    )}
                                    style={{ width: `${progressPct}%` }}
                                />
                            </div>
                            <div className="mt-1.5 flex flex-wrap items-center justify-between gap-1 text-[10px] font-bold">
                                <span className="text-slate-500">
                                    {formatPlanMinutes(plan.totalMinutes)} planlandı / {targetMinutes} dk hedef
                                    {plan.customDurationSteps > 0 ? ` • ${plan.customDurationSteps} özel süre` : ''}
                                </span>
                                <span
                                    className={cn(
                                        'inline-flex items-center gap-1 rounded-md border px-1.5 py-0.5',
                                        isOverTarget
                                            ? 'border-rose-200 bg-rose-50 text-rose-700'
                                            : isTight
                                                ? 'border-amber-200 bg-amber-50 text-amber-800'
                                                : 'border-emerald-200 bg-emerald-50 text-emerald-700'
                                    )}
                                >
                                    {targetStatus}
                                </span>
                                {onResetDurations && plan.customDurationSteps > 0 && (
                                    <button
                                        type="button"
                                        onClick={handleResetDurations}
                                        title="Özel süreleri temizle ve adım türüne göre otomatik tahminlere dön (Ctrl+Z ile geri alınabilir)"
                                        className="inline-flex h-7 cursor-pointer items-center gap-1 rounded-lg border border-slate-200 bg-white px-2 text-[10px] font-black text-slate-600 transition-all hover:border-slate-300 hover:bg-slate-50 active:scale-95"
                                    >
                                        <RotateCcw className="h-3 w-3" />
                                        Otomatik Süreler
                                    </button>
                                )}
                                {onApplyDurations && stepCount > 0 && (
                                    <button
                                        type="button"
                                        onClick={handleDistribute}
                                        disabled={!canDistribute || isBalancedToTarget}
                                        title={
                                            targetMinutes < stepCount
                                                ? `Hedef süre (${targetMinutes} dk) adım sayısından (${stepCount}) az; her adıma en az 1 dk gerekir.`
                                                : isBalancedToTarget
                                                    ? 'Tüm adımlar hedef süreye göre zaten planlandı.'
                                                    : `Mevcut süre oranlarını koruyarak ${targetMinutes} dk hedefine dağıt (Ctrl+Z ile geri alınabilir).`
                                        }
                                        className={cn(
                                            'inline-flex h-7 cursor-pointer items-center gap-1 rounded-lg border px-2 text-[10px] font-black transition-all active:scale-95 disabled:cursor-not-allowed disabled:opacity-50',
                                            isBalancedToTarget
                                                ? 'border-emerald-200 bg-emerald-50 text-emerald-700'
                                                : 'border-indigo-200 bg-indigo-50 text-indigo-700 hover:border-indigo-300 hover:bg-indigo-100'
                                        )}
                                    >
                                        <Wand2 className="h-3 w-3" />
                                        {isBalancedToTarget ? 'Hedefe Uygun' : 'Süreleri Hedefe Dağıt'}
                                    </button>
                                )}
                            </div>
                        </div>
                    </div>

                    {/* Adım zaman çizelgesi */}
                    <div className="flex-1 overflow-y-auto px-4 py-3 sm:px-5">
                        {plan.steps.length === 0 ? (
                            <div className="flex flex-col items-center justify-center gap-2 rounded-2xl border-2 border-dashed border-slate-200 bg-slate-50/70 py-12 text-center">
                                <ClipboardList className="h-8 w-8 text-indigo-400" />
                                <p className="text-xs font-bold text-slate-700">Planlanacak adım yok.</p>
                                <p className="max-w-xs text-[11px] font-medium text-slate-500">
                                    Ders akışına adım ekledikçe süreler, öğretmen notları ve zaman çizelgesi burada otomatik oluşur.
                                </p>
                            </div>
                        ) : (
                            <ol className="space-y-2.5">
                                {plan.steps.map((step) => (
                                    <li key={step.id || `${step.index}-${step.order}`}>
                                        <button
                                            type="button"
                                            onClick={() => onSelectStep?.(step.index)}
                                            disabled={!onSelectStep}
                                            title={onSelectStep ? 'Bu adımı düzenleyicide aç' : undefined}
                                            className={cn(
                                                'group w-full rounded-2xl border border-slate-200 bg-white p-3 text-left transition-all',
                                                onSelectStep
                                                    ? 'cursor-pointer hover:-translate-y-0.5 hover:border-indigo-300 hover:bg-indigo-50/30 hover:shadow-md active:translate-y-0 active:scale-[0.995]'
                                                    : 'cursor-default'
                                            )}
                                        >
                                            <div className="flex items-start gap-3">
                                                <div className="flex w-12 shrink-0 flex-col items-center gap-1">
                                                    <span className="flex h-7 w-7 items-center justify-center rounded-xl bg-gradient-to-br from-indigo-600 to-fuchsia-600 text-[11px] font-black text-white shadow-sm">
                                                        {step.order}
                                                    </span>
                                                    <span className="text-[9px] font-black leading-tight tabular-nums text-indigo-600">
                                                        {formatTimelineClock(step.startMinute)}
                                                    </span>
                                                    <span className="text-[8px] font-bold leading-none tabular-nums text-slate-400">
                                                        {formatTimelineClock(step.endMinute)}
                                                    </span>
                                                </div>

                                                <div className="min-w-0 flex-1">
                                                    <div className="flex flex-wrap items-center gap-1.5">
                                                        <span className="text-xs font-black leading-snug text-slate-900 transition-colors group-hover:text-indigo-700">
                                                            {step.title}
                                                        </span>
                                                        <span className="inline-flex items-center rounded-md border border-slate-200 bg-slate-50 px-1.5 py-0.5 text-[9px] font-bold text-slate-600">
                                                            {step.typeLabel}
                                                        </span>
                                                        <span
                                                            className={cn(
                                                                'inline-flex items-center gap-1 rounded-md border px-1.5 py-0.5 text-[9px] font-black tabular-nums',
                                                                step.isCustomDuration
                                                                    ? 'border-amber-200 bg-amber-50 text-amber-800'
                                                                    : 'border-slate-200 bg-white text-slate-600'
                                                            )}
                                                            title={step.isCustomDuration ? 'Öğretmenin girdiği planlanan süre' : 'Adım türüne göre otomatik tahmin'}
                                                        >
                                                            <Clock className="h-2.5 w-2.5" />
                                                            {step.isCustomDuration
                                                                ? formatPlanMinutes(step.minutes)
                                                                : `~${formatPlanMinutes(step.minutes)}`}
                                                            <span className="font-bold opacity-70">
                                                                {step.isCustomDuration ? '• planlandı' : '• tahmini'}
                                                            </span>
                                                        </span>
                                                        {!step.isPublished && (
                                                            <span className="inline-flex items-center rounded-md border border-rose-200 bg-rose-50 px-1.5 py-0.5 text-[9px] font-black text-rose-700">
                                                                Gizli
                                                            </span>
                                                        )}
                                                    </div>

                                                    {step.summary && (
                                                        <p className="mt-1 line-clamp-2 text-[11px] font-medium leading-snug text-slate-500">
                                                            {step.summary}
                                                        </p>
                                                    )}

                                                    {step.teacherNote && (
                                                        <div className="mt-1.5 flex items-start gap-1.5 rounded-xl border border-amber-200 bg-amber-50/80 px-2.5 py-1.5">
                                                            <StickyNote className="mt-0.5 h-3 w-3 shrink-0 text-amber-600" />
                                                            <p className="line-clamp-3 whitespace-pre-wrap text-[11px] font-medium leading-snug text-amber-900">
                                                                {step.teacherNote}
                                                            </p>
                                                        </div>
                                                    )}
                                                </div>

                                                {onSelectStep && (
                                                    <ChevronRight className="mt-1 h-4 w-4 shrink-0 text-slate-300 transition-colors group-hover:text-indigo-500" />
                                                )}
                                            </div>
                                        </button>
                                    </li>
                                ))}
                            </ol>
                        )}
                    </div>

                    {/* Alt eylem çubuğu */}
                    <div className="flex flex-wrap items-center justify-between gap-2 border-t border-slate-100 bg-slate-50/70 px-4 py-3 sm:px-5">
                        <span className="hidden text-[10px] font-semibold text-slate-500 sm:inline">
                            {plan.totalSteps > 0
                                ? `Bitiş: ${formatTimelineClock(plan.steps[plan.steps.length - 1].endMinute)} • Adıma tıklayarak düzenleyicide aç`
                                : 'Plan, adım ekledikçe otomatik güncellenir.'}
                        </span>
                        <div className="ml-auto flex items-center gap-2">
                            <Button
                                type="button"
                                size="sm"
                                variant="outline"
                                onClick={() => void handleCopy()}
                                disabled={plan.steps.length === 0}
                                className="h-9 cursor-pointer rounded-xl border-slate-200 bg-white px-3 text-xs font-black text-slate-700 hover:bg-slate-50 disabled:opacity-40"
                            >
                                <Copy className="mr-1.5 h-3.5 w-3.5 text-indigo-600" /> Metni Kopyala
                            </Button>
                            <Button
                                type="button"
                                size="sm"
                                onClick={handlePrint}
                                disabled={plan.steps.length === 0}
                                className="h-9 cursor-pointer rounded-xl border-0 bg-gradient-to-r from-indigo-600 via-indigo-600 to-fuchsia-600 px-3.5 text-xs font-black text-white shadow-sm transition-all hover:from-indigo-500 hover:to-fuchsia-500 disabled:opacity-40"
                            >
                                <Printer className="mr-1.5 h-3.5 w-3.5" /> Yazdır / PDF
                            </Button>
                        </div>
                    </div>
                </div>
            </DialogContent>
        </Dialog>
    );
}
