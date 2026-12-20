'use client';

import { useCallback, useEffect, useState } from 'react';
import {
    ArrowRight,
    ChevronDown,
    ChevronUp,
    Clock,
    StickyNote,
    Timer,
    Lightbulb,
    Layers,
} from 'lucide-react';
import type { LessonStep } from '@/lib/types';
import type { PresentationThemeId } from '@/lib/presentation-themes';
import { getStepPlannedMinutes, getStepTypeLabel } from '@/lib/lesson-step-validation';
import { cn } from '@/lib/utils';

type HudStep = (LessonStep & { teacherNote?: string; durationMinutes?: number }) | null | undefined;

export type PresentationTeacherHudProps = {
    step: HudStep;
    nextStep?: HudStep;
    stepIndex: number;
    totalSteps: number;
    presentationTheme?: PresentationThemeId;
    /** Kapak/blackout gibi tam ekran perdelerinde HUD'u gizle. */
    hidden?: boolean;
};

function formatElapsed(totalSeconds: number): string {
    const safe = Math.max(0, Math.floor(totalSeconds));
    const m = Math.floor(safe / 60);
    const s = safe % 60;
    return `${String(m).padStart(2, '0')}:${String(s).padStart(2, '0')}`;
}

/**
 * Öğretmen sunum ekranında yalnızca öğretmenin göreceği yüzen HUD:
 * - Adımın öğretmen notu (`teacherNote`)
 * - Planlanan süre (`durationMinutes`) veya tür tahmini
 * - Bu adımda geçen süre + kalan süre çubuğu
 * - Sonraki adım başlığı
 * Sol altta, alt araç çubuğunun üzerinde durur. "N" tuşu ile aç/kapat.
 */
export function PresentationTeacherHud({
    step,
    nextStep,
    stepIndex,
    totalSteps,
    presentationTheme,
    hidden = false,
}: PresentationTeacherHudProps) {
    const [isCollapsed, setIsCollapsed] = useState(false);
    const [elapsedSeconds, setElapsedSeconds] = useState(0);

    // Kullanıcının son tercihini yükle
    useEffect(() => {
        try {
            const saved = window.localStorage.getItem('presentation_teacher_hud_collapsed');
            if (saved === 'true') setIsCollapsed(true);
        } catch {}
    }, []);

    // Adım değişince adım süresi sıfırlansın ve saniye sayacı işlesin
    useEffect(() => {
        setElapsedSeconds(0);
        const startedAt = Date.now();
        const interval = window.setInterval(() => {
            setElapsedSeconds(Math.floor((Date.now() - startedAt) / 1000));
        }, 1000);
        return () => window.clearInterval(interval);
    }, [stepIndex]);

    const toggleCollapsed = useCallback(() => {
        setIsCollapsed(prev => {
            const next = !prev;
            try {
                window.localStorage.setItem('presentation_teacher_hud_collapsed', String(next));
            } catch {}
            return next;
        });
    }, []);

    // N tuşu: öğretmen HUD'unu aç/kapat
    useEffect(() => {
        if (hidden) return;
        const onKeyDown = (e: KeyboardEvent) => {
            const target = e.target as HTMLElement | null;
            if (target && ['INPUT', 'TEXTAREA', 'SELECT'].includes(target.tagName)) return;
            if (target?.isContentEditable) return;
            if (e.ctrlKey || e.metaKey || e.altKey) return;
            if (e.key === 'n' || e.key === 'N') {
                e.preventDefault();
                toggleCollapsed();
            }
        };
        window.addEventListener('keydown', onKeyDown);
        return () => window.removeEventListener('keydown', onKeyDown);
    }, [hidden, toggleCollapsed]);

    if (hidden || !step) return null;

    const teacherNote = typeof step.teacherNote === 'string' ? step.teacherNote.trim() : '';
    const rawDuration = (step as any).durationMinutes;
    const hasCustomDuration = rawDuration !== undefined && rawDuration !== null && rawDuration !== ''
        && Number.isFinite(Number(rawDuration)) && Number(rawDuration) > 0;
    const plannedMinutes = getStepPlannedMinutes(step);
    const plannedSeconds = plannedMinutes * 60;
    const remainingSeconds = plannedSeconds - elapsedSeconds;
    const isOverTime = remainingSeconds < 0;
    const progressPct = plannedSeconds > 0
        ? Math.max(0, Math.min(100, Math.round((elapsedSeconds / plannedSeconds) * 100)))
        : 0;

    const isSketchnote = presentationTheme === 'sketchnote';
    const isEditorialGold = presentationTheme === 'editorial-gold';
    const isLight = presentationTheme === 'clean-light' || isSketchnote || isEditorialGold;

    const cardTheme = isSketchnote
        ? 'bg-[#fffdf7] border-[#1e293b] text-[#1e293b] shadow-[4px_5px_0_#1e293b]'
        : isEditorialGold
            ? 'bg-[#fffdf8] border-[#c8a24a]/55 text-slate-900 shadow-[0_18px_48px_rgba(120,85,20,0.18)]'
            : isLight
                ? 'bg-white/95 border-slate-200 text-slate-900 shadow-[0_18px_48px_rgba(15,23,42,0.16)]'
                : 'bg-slate-950/92 border-white/15 text-white shadow-[0_18px_52px_rgba(0,0,0,0.72)]';

    const mutedText = isLight ? 'text-slate-500' : 'text-slate-400';
    const subtleCard = isSketchnote
        ? 'bg-white border-2 border-[#1e293b]/25 text-[#1e293b]'
        : isEditorialGold
            ? 'bg-[#faf4e7] border border-[#c8a24a]/35 text-slate-900'
            : isLight
                ? 'bg-slate-50 border-slate-200 text-slate-900'
                : 'bg-white/[0.04] border-white/10 text-white';

    /* ── Kapalı (kompakt) görünüm ── */
    if (isCollapsed) {
        return (
            <button
                type="button"
                onClick={toggleCollapsed}
                title="Öğretmen HUD'unu Aç (N)"
                className={cn(
                    'fixed left-3 sm:left-5 bottom-20 sm:bottom-24 z-[45] flex items-center gap-2 rounded-2xl border-2 border-amber-300/50 bg-gradient-to-r from-indigo-950 via-indigo-800 to-fuchsia-900 px-3 py-2 text-white shadow-xl ring-1 ring-white/10 backdrop-blur-xl transition-all hover:brightness-110 active:scale-[0.98] cursor-pointer',
                    teacherNote && 'ring-2 ring-amber-300/40'
                )}
            >
                <span className="flex h-7 w-7 items-center justify-center rounded-xl bg-amber-400/20 text-amber-200">
                    <StickyNote className="h-3.5 w-3.5" />
                </span>
                <span className="text-[11px] font-black tracking-wide">Öğretmen HUD</span>
                <span className="rounded-lg bg-white/10 px-1.5 py-0.5 text-[10px] font-bold tabular-nums text-slate-100">
                    {stepIndex + 1}/{Math.max(totalSteps, 1)}
                </span>
                <span className="flex items-center gap-1 rounded-lg bg-white/10 px-1.5 py-0.5 text-[10px] font-bold tabular-nums text-amber-100">
                    <Timer className="h-3 w-3" /> {formatElapsed(elapsedSeconds)}
                </span>
                {teacherNote && <span className="h-2 w-2 rounded-full bg-amber-300 shadow-[0_0_8px_rgba(252,211,77,0.9)]" />}
                <ChevronUp className="h-3.5 w-3.5 text-white/70" />
            </button>
        );
    }

    /* ── Açık HUD kartı ── */
    return (
        <aside
            className={cn(
                'fixed left-3 sm:left-5 bottom-20 sm:bottom-24 z-[45] w-[min(360px,calc(100vw-1.5rem))] overflow-hidden rounded-3xl border-2 border-b-4 backdrop-blur-2xl transition-all',
                cardTheme
            )}
            aria-label="Öğretmen HUD"
        >
            {/* Gradyan başlık */}
            <div className="relative overflow-hidden bg-gradient-to-br from-indigo-950 via-indigo-800 to-fuchsia-900 px-4 pb-3.5 pt-3 text-white">
                <div className="pointer-events-none absolute -right-8 -top-10 h-24 w-24 rounded-full bg-amber-300/20 blur-2xl" />
                <div className="pointer-events-none absolute -bottom-10 left-10 h-24 w-24 rounded-full bg-fuchsia-400/20 blur-2xl" />
                <div className="relative flex items-start justify-between gap-2">
                    <div className="min-w-0">
                        <div className="flex flex-wrap items-center gap-1.5">
                            <span className="inline-flex items-center gap-1 rounded-full border border-amber-300/35 bg-amber-400/15 px-2 py-0.5 text-[9px] font-black uppercase tracking-widest text-amber-200">
                                <Lightbulb className="h-3 w-3" /> Öğretmen HUD
                            </span>
                            <span className="inline-flex items-center gap-1 rounded-full border border-white/15 bg-white/10 px-2 py-0.5 text-[9px] font-black tabular-nums text-white/90">
                                <Layers className="h-2.5 w-2.5" /> Adım {stepIndex + 1}/{Math.max(totalSteps, 1)}
                            </span>
                        </div>
                        <p className="mt-1.5 truncate text-sm font-black leading-tight text-white">
                            {step.title || 'Başlıksız Adım'}
                        </p>
                    </div>
                    <button
                        type="button"
                        onClick={toggleCollapsed}
                        title="HUD'u Küçült (N)"
                        className="flex h-8 w-8 shrink-0 items-center justify-center rounded-xl border border-white/15 bg-white/10 text-white/80 transition-all hover:bg-white/20 hover:text-white active:scale-95 cursor-pointer"
                    >
                        <ChevronDown className="h-4 w-4" />
                    </button>
                </div>
            </div>

            <div className="space-y-3 p-3.5">
                {/* Planlanan süre & geçen süre */}
                <div className="grid grid-cols-2 gap-2">
                    <div className={cn('rounded-2xl border p-2.5', subtleCard)}>
                        <div className={cn('flex items-center gap-1 text-[9px] font-black uppercase tracking-wider', mutedText)}>
                            <Clock className="h-3 w-3 text-amber-500" /> Planlanan
                        </div>
                        <div className="mt-0.5 flex items-baseline gap-1">
                            <span className="text-lg font-black tabular-nums leading-none">{plannedMinutes}</span>
                            <span className="text-[10px] font-bold opacity-70">dk</span>
                            {!hasCustomDuration && (
                                <span className={cn('ml-auto text-[8px] font-bold uppercase', mutedText)}>tahmini</span>
                            )}
                        </div>
                    </div>
                    <div className={cn('rounded-2xl border p-2.5', isOverTime ? 'border-rose-300 bg-rose-50 text-rose-900' : subtleCard)}>
                        <div className={cn('flex items-center gap-1 text-[9px] font-black uppercase tracking-wider', isOverTime ? 'text-rose-600' : mutedText)}>
                            <Timer className={cn('h-3 w-3', isOverTime ? 'text-rose-500' : 'text-indigo-500')} /> Geçen
                        </div>
                        <div className="mt-0.5 flex items-baseline gap-1">
                            <span className="text-lg font-black tabular-nums leading-none">{formatElapsed(elapsedSeconds)}</span>
                            {isOverTime && (
                                <span className="ml-auto text-[8px] font-black uppercase text-rose-600">süre doldu</span>
                            )}
                        </div>
                    </div>
                </div>

                {/* Süre ilerleme çubuğu */}
                <div className="space-y-1">
                    <div className={cn('h-1.5 w-full overflow-hidden rounded-full', isLight ? 'bg-slate-200' : 'bg-white/10')}>
                        <div
                            className={cn(
                                'h-full rounded-full transition-all duration-700',
                                isOverTime
                                    ? 'bg-gradient-to-r from-rose-500 to-amber-500'
                                    : 'bg-gradient-to-r from-emerald-500 via-teal-500 to-indigo-500'
                            )}
                            style={{ width: `${progressPct}%` }}
                        />
                    </div>
                    <div className={cn('flex items-center justify-between text-[9px] font-bold tabular-nums', isOverTime ? 'text-rose-600' : mutedText)}>
                        <span>%{progressPct}</span>
                        <span>
                            {isOverTime
                                ? `+${formatElapsed(Math.abs(remainingSeconds))} aşım`
                                : `${formatElapsed(Math.max(0, remainingSeconds))} kaldı`}
                        </span>
                    </div>
                </div>

                {/* Öğretmen notu */}
                <div className={cn(
                    'rounded-2xl border p-3',
                    isSketchnote
                        ? 'bg-[#fefce8] border-2 border-[#1e293b]/25'
                        : isEditorialGold
                            ? 'bg-amber-50/80 border-amber-200/80'
                            : isLight
                                ? 'bg-amber-50/80 border-amber-200'
                                : 'bg-amber-400/[0.08] border-amber-300/25'
                )}>
                    <div className={cn(
                        'mb-1.5 flex items-center gap-1.5 text-[10px] font-black uppercase tracking-wider',
                        isLight ? 'text-amber-800' : 'text-amber-200'
                    )}>
                        <StickyNote className="h-3.5 w-3.5 shrink-0" /> Öğretmen Notu
                    </div>
                    {teacherNote ? (
                        <p className={cn(
                            'max-h-36 overflow-y-auto whitespace-pre-wrap text-xs font-medium leading-relaxed [scrollbar-width:thin]',
                            isLight ? 'text-slate-800' : 'text-amber-50/95'
                        )}>
                            {teacherNote}
                        </p>
                    ) : (
                        <p className={cn('text-[11px] font-medium italic leading-snug', mutedText)}>
                            Bu adım için not eklenmemiş. Düzenleyicide adımın "Öğretmen Notu" alanından ekleyebilirsin.
                        </p>
                    )}
                </div>

                {/* Sıradaki adım */}
                {nextStep && (
                    <div className={cn(
                        'flex items-center gap-2 rounded-2xl border px-2.5 py-2 text-[11px]',
                        subtleCard
                    )}>
                        <ArrowRight className="h-3.5 w-3.5 shrink-0 text-indigo-500" />
                        <div className="min-w-0">
                            <span className={cn('block text-[8px] font-black uppercase tracking-wider', mutedText)}>Sıradaki Adım</span>
                            <span className="block truncate text-[11px] font-bold">{nextStep.title || 'Başlıksız Adım'}</span>
                        </div>
                    </div>
                )}

                <div className={cn('flex items-center justify-between text-[9px] font-bold', mutedText)}>
                    <span>N: HUD aç / kapat</span>
                    <span>{getStepTypeLabel(step.type)}</span>
                </div>
            </div>
        </aside>
    );
}
