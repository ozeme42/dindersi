'use client';

import { useEffect, useState } from 'react';
import Link from 'next/link';
import { History, Play, X } from 'lucide-react';
import { cn } from '@/lib/utils';
import {
  clearLastSmartboardLaunch,
  formatSmartboardLaunchSummary,
  readLastSmartboardLaunch,
  type SmartboardLastLaunch,
} from '@/lib/smartboard-launch-history';

type SmartboardQuickLaunchProps = {
  gameKey: string;
  variant?: 'dark' | 'light';
  className?: string;
};

export function SmartboardQuickLaunch({ gameKey, variant = 'dark', className }: SmartboardQuickLaunchProps) {
  const [lastLaunch, setLastLaunch] = useState<SmartboardLastLaunch | null>(null);
  const isLight = variant === 'light';

  useEffect(() => {
    setLastLaunch(readLastSmartboardLaunch(gameKey));
  }, [gameKey]);

  if (!lastLaunch) return null;

  const summary = formatSmartboardLaunchSummary(lastLaunch.selection) || 'Önceki seçim';

  const handleClear = () => {
    clearLastSmartboardLaunch(gameKey);
    setLastLaunch(null);
  };

  return (
    <div
      className={cn(
        'flex flex-col gap-3 rounded-2xl border-2 p-3 shadow-sm sm:flex-row sm:items-center sm:justify-between sm:p-4',
        isLight
          ? 'border-amber-200 bg-amber-50/80'
          : 'border-amber-400/25 bg-slate-900/70 shadow-lg backdrop-blur-xl',
        className
      )}
    >
      <div className="flex min-w-0 items-center gap-3">
        <div
          className={cn(
            'flex h-10 w-10 shrink-0 items-center justify-center rounded-xl border',
            isLight
              ? 'border-amber-200 bg-amber-100 text-amber-700'
              : 'border-amber-400/30 bg-amber-500/15 text-amber-300'
          )}
        >
          <History className="h-5 w-5" />
        </div>
        <div className="min-w-0">
          <p
            className={cn(
              'text-[10px] font-black uppercase tracking-wider',
              isLight ? 'text-amber-700' : 'text-amber-300'
            )}
          >
            Son kurulum
          </p>
          <p
            className={cn(
              'truncate text-xs font-bold sm:text-sm',
              isLight ? 'text-slate-900' : 'text-white'
            )}
            title={summary}
          >
            {summary}
          </p>
          {lastLaunch.label && (
            <p
              className={cn(
                'truncate text-[10px] font-semibold',
                isLight ? 'text-slate-500' : 'text-slate-400'
              )}
              title={lastLaunch.label}
            >
              {lastLaunch.label}
            </p>
          )}
        </div>
      </div>
      <div className="flex shrink-0 items-center gap-2">
        <Link
          href={lastLaunch.href}
          className={cn(
            'inline-flex h-10 items-center justify-center rounded-xl bg-gradient-to-r from-emerald-600 to-teal-600 px-4 text-xs font-black text-white shadow-sm transition-all hover:from-emerald-500 hover:to-teal-500 active:scale-95 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-emerald-400',
            isLight ? 'focus-visible:ring-offset-2' : 'focus-visible:ring-offset-2 focus-visible:ring-offset-slate-900'
          )}
        >
          <Play className="mr-1.5 h-3.5 w-3.5 fill-current" />
          Hızlı Başlat
        </Link>
        <button
          type="button"
          onClick={handleClear}
          aria-label="Son kurulumu temizle"
          title="Son kurulumu temizle"
          className={cn(
            'inline-flex h-10 w-10 cursor-pointer items-center justify-center rounded-xl border transition-all active:scale-90 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-amber-400',
            isLight
              ? 'border-amber-200 bg-white text-slate-500 hover:bg-amber-50 hover:text-slate-800'
              : 'border-white/10 bg-white/5 text-slate-400 hover:bg-white/10 hover:text-white'
          )}
        >
          <X className="h-4 w-4" />
        </button>
      </div>
    </div>
  );
}
