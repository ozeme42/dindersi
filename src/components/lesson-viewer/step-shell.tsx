'use client';

import React from 'react';
import { AlertTriangle, ArrowRight, RotateCcw } from 'lucide-react';
import { cn } from '@/lib/utils';
import { isLightPresentationTheme, type PresentationThemeId } from '@/lib/presentation-themes';

export type StepShellProps = {
    stepIndex: number;
    totalSteps: number;
    stepTitle?: string;
    isTeacher?: boolean;
    presentationTheme?: PresentationThemeId;
    onNextStep?: () => void;
    children: React.ReactNode;
};

type StepShellState = {
    hasError: boolean;
    errorMessage: string;
};

/**
 * Adım sarmalı (StepShell): her sunum/ders adımını hata sınırıyla sarar.
 * Tek bir adımdaki render/veri hatası tüm dersi beyaz ekrana düşürmez;
 * öğretmen ya da öğrenci adımı tekrar deneyebilir veya sonraki adıma geçebilir.
 */
export class StepShell extends React.Component<StepShellProps, StepShellState> {
    state: StepShellState = { hasError: false, errorMessage: '' };

    static getDerivedStateFromError(error: unknown): StepShellState {
        return {
            hasError: true,
            errorMessage: error instanceof Error ? error.message : String(error || 'Bilinmeyen hata'),
        };
    }

    componentDidCatch(error: unknown) {
        // Hata konsolda kalsın; kullanıcıya sade bir kurtarma ekranı gösteriyoruz.
        if (typeof console !== 'undefined') {
            console.error('[StepShell] Adım render hatası:', error);
        }
    }

    private handleRetry = () => {
        this.setState({ hasError: false, errorMessage: '' });
    };

    render() {
        if (!this.state.hasError) {
            return this.props.children;
        }

        const {
            stepIndex,
            totalSteps,
            stepTitle,
            isTeacher,
            presentationTheme,
            onNextStep,
        } = this.props;
        const isLight = isLightPresentationTheme(presentationTheme);
        const isLast = totalSteps > 0 && stepIndex >= totalSteps - 1;

        return (
            <div className={cn(
                'w-full h-full min-h-[60vh] flex items-center justify-center p-4 sm:p-6',
                isLight ? 'text-slate-900' : 'text-white'
            )}>
                <div className={cn(
                    'relative w-full max-w-lg overflow-hidden rounded-3xl border-2 p-5 sm:p-7 text-center shadow-2xl',
                    isLight
                        ? 'border-amber-200 bg-white shadow-slate-200/70'
                        : 'border-amber-500/30 bg-slate-900/90 shadow-black/50'
                )}>
                    <div className={cn(
                        'mx-auto mb-3 flex h-14 w-14 items-center justify-center rounded-2xl border-2',
                        isLight
                            ? 'border-amber-300 bg-amber-50 text-amber-600'
                            : 'border-amber-400/40 bg-amber-500/15 text-amber-300'
                    )}>
                        <AlertTriangle className="h-7 w-7" />
                    </div>

                    <div className={cn(
                        'mb-1 text-[10px] font-black uppercase tracking-[0.18em]',
                        isLight ? 'text-amber-700' : 'text-amber-300'
                    )}>
                        Adım {stepIndex + 1}{totalSteps > 0 ? ` / ${totalSteps}` : ''}
                    </div>
                    <h3 className={cn('text-lg sm:text-xl font-black leading-tight', isLight ? 'text-slate-900' : 'text-white')}>
                        Bu adım görüntülenemedi
                    </h3>
                    {stepTitle && (
                        <p className={cn('mt-1 truncate text-xs font-bold', isLight ? 'text-slate-600' : 'text-slate-300')}>
                            {stepTitle}
                        </p>
                    )}
                    <p className={cn('mx-auto mt-2 max-w-sm text-xs leading-relaxed', isLight ? 'text-slate-500' : 'text-slate-400')}>
                        Adım içeriğinde beklenmeyen bir sorun oluştu. Dersi kaybetmeden bu adımı tekrar deneyebilir veya sonraki adıma geçebilirsin.
                    </p>

                    {!isTeacher && this.state.errorMessage && (
                        <p className={cn(
                            'mt-3 truncate rounded-xl border px-3 py-1.5 text-[10px] font-mono',
                            isLight
                                ? 'border-slate-200 bg-slate-50 text-slate-500'
                                : 'border-white/10 bg-white/5 text-slate-400'
                        )}>
                            {this.state.errorMessage.slice(0, 120)}
                        </p>
                    )}

                    <div className="mt-5 flex flex-col gap-2 sm:flex-row sm:justify-center">
                        <button
                            type="button"
                            onClick={this.handleRetry}
                            className={cn(
                                'inline-flex h-11 cursor-pointer items-center justify-center gap-2 rounded-2xl border-2 px-4 text-xs font-black transition-all active:scale-95',
                                isLight
                                    ? 'border-slate-200 bg-slate-100 text-slate-800 hover:bg-slate-200'
                                    : 'border-white/15 bg-white/10 text-white hover:bg-white/20'
                            )}
                        >
                            <RotateCcw className="h-4 w-4" />
                            Tekrar Dene
                        </button>
                        {onNextStep && !isLast && (
                            <button
                                type="button"
                                onClick={onNextStep}
                                className="inline-flex h-11 cursor-pointer items-center justify-center gap-2 rounded-2xl border-2 border-indigo-500 bg-gradient-to-r from-indigo-600 via-purple-600 to-fuchsia-600 px-4 text-xs font-black text-white shadow-lg shadow-indigo-600/25 transition-all hover:brightness-110 active:scale-95"
                            >
                                Sonraki Adıma Geç
                                <ArrowRight className="h-4 w-4" />
                            </button>
                        )}
                    </div>
                </div>
            </div>
        );
    }
}
