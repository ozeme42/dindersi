'use client';

import React from 'react';
import { CheckCircle2, Clock, GraduationCap, X } from 'lucide-react';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import {
    ALL_ELIFBA_STAGES,
    DIYANET_ELIFBA_STAGES,
    DIYANET_SECTIONS,
    isDiyanetStageCompleted
} from '@/lib/elifba-curriculum';
import { cn } from '@/lib/utils';
import type { QuranStudentProgress } from '../actions';

export interface StagePickerOverlayProps {
    isOpen: boolean;
    onClose: () => void;
    selectedStageId: string;
    onSelectStage: (stageId: string) => void;
    currentProgress?: QuranStudentProgress;
    studentName: string;
    isLight: boolean;
}

/**
 * Fullscreen-safe curriculum stage selector overlay grouped by Diyanet Elifba sections
 * and individual prayer modules, showing passed/in-progress status per stage.
 */
export function StagePickerOverlay({
    isOpen,
    onClose,
    selectedStageId,
    onSelectStage,
    currentProgress,
    studentName,
    isLight
}: StagePickerOverlayProps) {
    if (!isOpen) return null;

    const stages = currentProgress?.stages;
    const prayerStages = ALL_ELIFBA_STAGES.filter(s => s.category === 'dualar' && s.id !== 'dualar');

    return (
        <div
            className="absolute inset-0 z-[70] bg-slate-950/60 backdrop-blur-md flex items-center justify-center p-3 sm:p-6 animate-in fade-in-0 duration-150"
            onClick={onClose}
        >
            <div
                onClick={e => e.stopPropagation()}
                className={cn(
                    'relative w-full max-w-5xl max-h-[90vh] rounded-3xl border shadow-2xl flex flex-col overflow-hidden',
                    isLight ? 'bg-white border-slate-200 text-slate-900' : 'bg-[#0d1424] border-white/15 text-white'
                )}
            >
                <span
                    aria-hidden
                    className="pointer-events-none absolute inset-x-0 top-0 z-10 h-1.5 bg-gradient-to-r from-emerald-500 via-teal-500 to-indigo-500"
                />
                <div
                    className={cn(
                        'p-4 sm:p-5 pt-5 sm:pt-6 border-b flex items-center justify-between gap-2 shrink-0',
                        isLight ? 'bg-slate-50/90 border-slate-200' : 'bg-white/5 border-white/10'
                    )}
                >
                    <div className="flex items-center gap-2.5 min-w-0">
                        <div className="w-10 h-10 rounded-2xl bg-gradient-to-br from-emerald-500 to-teal-600 text-white flex items-center justify-center shadow-md shrink-0">
                            <GraduationCap className="w-5 h-5" />
                        </div>
                        <div className="min-w-0">
                            <h3 className="text-lg sm:text-xl font-black leading-tight truncate">
                                Aşama / Konu Seç — {studentName}
                            </h3>
                            <p className={cn('text-xs font-medium', isLight ? 'text-slate-500' : 'text-slate-400')}>
                                Diyanet 30 Adım Elifba müfredatı ve namaz duaları (yeşil: geçildi, sarı: çalışılıyor)
                            </p>
                        </div>
                    </div>

                    <Button
                        type="button"
                        variant="ghost"
                        onClick={onClose}
                        className={cn(
                            'h-11 w-11 rounded-2xl p-0 cursor-pointer shrink-0 touch-manipulation active:scale-95',
                            isLight ? 'hover:bg-slate-200 text-slate-600' : 'hover:bg-white/10 text-slate-300'
                        )}
                    >
                        <X className="w-5 h-5" />
                    </Button>
                </div>

                <div className="flex-1 overflow-y-auto p-4 sm:p-5 space-y-5 custom-scrollbar">
                    {DIYANET_SECTIONS.map(sec => {
                        const secStages = DIYANET_ELIFBA_STAGES.filter(s => s.section === sec.id && s.category !== 'quran');
                        return (
                            <div key={sec.id} className="space-y-2.5">
                                <div className="flex items-center gap-2">
                                    <Badge
                                        className={cn(
                                            'text-xs font-black uppercase tracking-wider px-2.5 py-1 border-0',
                                            isLight ? 'bg-emerald-100 text-emerald-900' : 'bg-emerald-500/20 text-emerald-300'
                                        )}
                                    >
                                        {sec.title}
                                    </Badge>
                                </div>
                                <div className="grid grid-cols-1 sm:grid-cols-2 md:grid-cols-3 gap-2">
                                    {secStages.map(stage => {
                                        const passed = isDiyanetStageCompleted(stages, stage.id);
                                        const inProg = !passed && stages?.[stage.id]?.status === 'in_progress';
                                        const isSelected = selectedStageId === stage.id;

                                        return (
                                            <button
                                                key={stage.id}
                                                type="button"
                                                onClick={() => {
                                                    onSelectStage(stage.id);
                                                    onClose();
                                                }}
                                                className={cn(
                                                    'min-h-[64px] p-3.5 rounded-2xl border-2 border-b-4 text-left transition-all flex items-center justify-between gap-2 cursor-pointer touch-manipulation active:translate-y-[1px] active:scale-[0.99] focus-visible:outline-none focus-visible:ring-4 focus-visible:ring-amber-400',
                                                    isSelected
                                                        ? 'bg-gradient-to-r from-emerald-600 to-teal-600 border-emerald-400 border-b-emerald-800 text-white shadow-md ring-2 ring-emerald-300/60'
                                                        : passed
                                                          ? isLight
                                                              ? 'bg-emerald-50/70 border-emerald-200 hover:border-emerald-400 text-emerald-950'
                                                              : 'bg-emerald-500/10 border-emerald-500/30 hover:border-emerald-400 text-emerald-100'
                                                          : inProg
                                                            ? isLight
                                                                ? 'bg-amber-50/80 border-amber-300 hover:border-amber-400 text-amber-950'
                                                                : 'bg-amber-500/10 border-amber-500/30 hover:border-amber-400 text-amber-100'
                                                            : isLight
                                                              ? 'bg-slate-50 border-slate-200 hover:border-indigo-300 text-slate-800'
                                                              : 'bg-white/5 border-white/10 hover:border-white/25 text-slate-200'
                                                )}
                                            >
                                                <div className="min-w-0">
                                                    <div className="font-black text-xs sm:text-sm truncate">{stage.title}</div>
                                                    <div
                                                        className={cn(
                                                            'text-[11px] font-semibold',
                                                            isSelected ? 'text-emerald-100' : isLight ? 'text-slate-500' : 'text-slate-400'
                                                        )}
                                                    >
                                                        {stage.itemCount} kart
                                                    </div>
                                                </div>
                                                {passed && (
                                                    <CheckCircle2
                                                        className={cn('w-5 h-5 shrink-0', isSelected ? 'text-white' : 'text-emerald-500')}
                                                    />
                                                )}
                                                {inProg && (
                                                    <Clock className={cn('w-5 h-5 shrink-0', isSelected ? 'text-white' : 'text-amber-500')} />
                                                )}
                                            </button>
                                        );
                                    })}
                                </div>
                            </div>
                        );
                    })}

                    {prayerStages.length > 0 && (
                        <div className="space-y-2.5 pt-2 border-t border-slate-200/60 dark:border-white/10">
                            <Badge
                                className={cn(
                                    'text-xs font-black uppercase tracking-wider px-2.5 py-1 border-0',
                                    isLight ? 'bg-rose-100 text-rose-900' : 'bg-rose-500/20 text-rose-300'
                                )}
                            >
                                🤲 Münferit Namaz Duaları
                            </Badge>
                            <div className="grid grid-cols-1 sm:grid-cols-2 md:grid-cols-3 gap-2">
                                {prayerStages.map(stage => {
                                    const passed = isDiyanetStageCompleted(stages, stage.id);
                                    const isSelected = selectedStageId === stage.id;
                                    return (
                                        <button
                                            key={stage.id}
                                            type="button"
                                            onClick={() => {
                                                onSelectStage(stage.id);
                                                onClose();
                                            }}
                                            className={cn(
                                                'min-h-[62px] p-3.5 rounded-2xl border-2 border-b-4 text-left transition-all flex items-center justify-between gap-2 cursor-pointer touch-manipulation active:translate-y-[1px] active:scale-[0.99] focus-visible:outline-none focus-visible:ring-4 focus-visible:ring-amber-400',
                                                isSelected
                                                    ? 'bg-gradient-to-r from-rose-600 to-pink-600 border-rose-400 border-b-rose-800 text-white shadow-md ring-2 ring-rose-300/50'
                                                    : passed
                                                      ? isLight
                                                          ? 'bg-emerald-50/70 border-emerald-200 text-emerald-950'
                                                          : 'bg-emerald-500/10 border-emerald-500/30 text-emerald-100'
                                                      : isLight
                                                        ? 'bg-slate-50 border-slate-200 hover:border-rose-300 text-slate-800'
                                                        : 'bg-white/5 border-white/10 hover:border-white/25 text-slate-200'
                                            )}
                                        >
                                            <span className="font-black text-xs sm:text-sm truncate">{stage.title}</span>
                                            {passed && (
                                                <CheckCircle2
                                                    className={cn('w-5 h-5 shrink-0', isSelected ? 'text-white' : 'text-emerald-500')}
                                                />
                                            )}
                                        </button>
                                    );
                                })}
                            </div>
                        </div>
                    )}
                </div>
            </div>
        </div>
    );
}
