'use client';

import React from 'react';
import { useRouter, useSearchParams } from 'next/navigation';
import {
  ArrowLeft,
  Gamepad2,
  ListTodo,
  Loader2,
  Play,
  RotateCcw,
  Sparkles,
  AlertTriangle,
} from 'lucide-react';
import { Button } from '@/components/ui/button';
import { cn } from '@/lib/utils';
import { useAuth } from '@/context/auth-context';
import { getGameRoleMode } from '@/lib/game-role';
import { getGameBackUrl } from '@/lib/game-navigation';

export interface GameStartModeOption {
  id: string;
  title: string;
  subtitle?: string;
  badge?: string;
  icon?: React.ReactNode;
  onClick?: () => void;
}

export interface GameStartStatItem {
  label: string;
  value: string;
  icon?: React.ReactNode;
}

export interface GameStartScreenProps {
  title: string;
  subtitle?: string;
  description?: string;
  icon?: React.ReactNode;
  accentGradient?: string;
  backUrl?: string;
  onBack?: () => void;
  isMission?: boolean;
  stats?: GameStartStatItem[];
  controlsHint?: string;
  rules?: string[];
  modes?: GameStartModeOption[];
  selectedModeId?: string;
  onSelectMode?: (id: string) => void;
  modeContent?: React.ReactNode;
  primaryActionLabel?: string;
  onStart?: () => void;
  startDisabled?: boolean;
}

export function GameStartScreen({
  title,
  subtitle,
  description,
  icon,
  accentGradient = 'from-sky-500 to-indigo-600',
  backUrl,
  onBack,
  isMission,
  stats,
  controlsHint,
  rules,
  modes,
  selectedModeId,
  onSelectMode,
  modeContent,
  primaryActionLabel = 'Oyuna Başla',
  onStart,
  startDisabled = false,
}: GameStartScreenProps) {
  const { user } = useAuth();
  const router = useRouter();
  const searchParams = useSearchParams();
  const roleMode = getGameRoleMode(user);
  const isMissionMode = isMission ?? searchParams?.get('mode') === 'mission';
  const isEmbedded = searchParams?.get('embedded') === 'true';

  const resolvedBackUrl = getGameBackUrl({
    user,
    searchParams,
    defaultBackUrl: backUrl || '/oyunlar',
  });

  const handleBack = () => {
    if (onBack) {
      onBack();
    } else {
      router.push(resolvedBackUrl);
    }
  };

  return (
    <div className="min-h-[100dvh] w-full bg-gradient-to-b from-[#eff6ff] via-[#f7faff] to-[#eef2ff] text-slate-900 flex items-center justify-center p-3 sm:p-5 md:p-6 relative overflow-x-hidden overflow-y-auto font-sans">
      {/* Genel Tema Pastel Dekoratif Arka Plan */}
      <div className="fixed inset-0 pointer-events-none z-0 overflow-hidden">
        <div className="absolute -top-32 left-1/3 w-[520px] h-[360px] bg-sky-200/45 rounded-full blur-[110px]" />
        <div className="absolute top-1/3 -right-24 w-[380px] h-[380px] bg-violet-200/35 rounded-full blur-[110px]" />
        <div className="absolute bottom-0 -left-24 w-[360px] h-[320px] bg-emerald-200/30 rounded-full blur-[100px]" />
      </div>

      <div className="relative z-10 w-full max-w-xl animate-in zoom-in-95 fade-in duration-300 my-auto">
        <div className="w-full rounded-3xl bg-white border-2 border-slate-200/90 border-b-[5px] border-b-slate-300/80 shadow-[0_24px_60px_-15px_rgba(79,70,229,0.2)] overflow-hidden">
          {isMissionMode ? (
            <div className="relative bg-gradient-to-br from-violet-600 via-purple-600 to-indigo-700 px-5 sm:px-7 pt-4 sm:pt-5 pb-6 text-white overflow-hidden">
              <div className="absolute -top-16 -right-12 w-52 h-52 rounded-full bg-fuchsia-400/25 blur-3xl pointer-events-none" />
              <div className="absolute -bottom-16 -left-12 w-48 h-48 rounded-full bg-sky-400/20 blur-3xl pointer-events-none" />
              <div className="relative z-10 flex items-center justify-between gap-2 mb-5">
                {!isEmbedded && (
                  <button
                    type="button"
                    onClick={handleBack}
                    className="h-9 px-3 rounded-xl bg-white/15 hover:bg-white/25 border border-white/25 text-white font-bold text-xs flex items-center gap-1.5 transition-all active:translate-y-[1px] cursor-pointer backdrop-blur-sm"
                  >
                    <ArrowLeft className="w-3.5 h-3.5" />
                    <span>Geri</span>
                  </button>
                )}
                <span className={`${isEmbedded ? 'ml-auto' : ''} px-3 py-1 rounded-full text-[11px] font-black tracking-wide bg-emerald-400/20 text-emerald-100 border border-emerald-300/40 flex items-center gap-1.5 backdrop-blur-sm`}>
                  <ListTodo className="w-3.5 h-3.5 text-emerald-200" />
                  GÖREV MODU
                </span>
              </div>

              <div className="relative z-10 text-center flex flex-col items-center">
                <div className="w-16 h-16 sm:w-18 sm:h-18 rounded-2xl bg-white/15 backdrop-blur-md border border-white/30 text-white flex items-center justify-center shadow-inner mb-3.5">
                  {icon || <Gamepad2 className="w-8 h-8" />}
                </div>
                <h1 className="font-headline text-2xl sm:text-3xl font-black tracking-tight text-white">
                  {title}
                </h1>
                {subtitle && (
                  <div className="mt-1.5 inline-flex items-center px-3 py-0.5 rounded-full bg-white/15 border border-white/25 text-purple-100 font-bold text-xs max-w-full backdrop-blur-sm">
                    <span className="truncate">{subtitle}</span>
                  </div>
                )}
                {description && (
                  <p className="mt-3 text-xs sm:text-sm text-purple-100/95 font-semibold leading-relaxed max-w-md">
                    {description}
                  </p>
                )}
              </div>
            </div>
          ) : (
            <>
              {/* Üst Navigasyon ve Rol Bilgisi */}
              <div className={`flex items-center justify-between gap-2 px-4 sm:px-6 ${isEmbedded ? 'pt-3 sm:pt-4' : 'pt-4 sm:pt-5'}`}>
                {!isEmbedded && (
                  <button
                    type="button"
                    onClick={handleBack}
                    className="h-9 px-3 rounded-xl bg-slate-50 hover:bg-slate-100 border-2 border-slate-200 border-b-[3px] border-b-slate-300 text-slate-600 hover:text-slate-900 font-bold text-xs flex items-center gap-1.5 transition-all active:translate-y-[1px] cursor-pointer"
                  >
                    <ArrowLeft className="w-3.5 h-3.5" />
                    <span>Geri</span>
                  </button>
                )}

                {roleMode === 'student' ? (
                  <span className={`${isEmbedded ? 'ml-auto' : ''} px-3 py-1 rounded-full text-[11px] font-black tracking-wide bg-sky-50 text-sky-700 border border-sky-200 flex items-center gap-1.5`}>
                    <Sparkles className="w-3.5 h-3.5 text-sky-500" />
                    ÖĞRENCİ • XP KAZANILIR
                  </span>
                ) : roleMode === 'guest' ? (
                  <span className={`${isEmbedded ? 'ml-auto' : ''} px-3 py-1 rounded-full text-[11px] font-black tracking-wide bg-slate-100 text-slate-600 border border-slate-200 flex items-center gap-1.5`}>
                    <Gamepad2 className="w-3.5 h-3.5 text-slate-500" />
                    SERBEST OYUN
                  </span>
                ) : null}
              </div>

              {/* Başlık & Oyun İkonu */}
              <div className="px-5 sm:px-7 pt-5 pb-4 text-center flex flex-col items-center">
                <div
                  className={cn(
                    'w-16 h-16 sm:w-18 sm:h-18 rounded-2xl bg-gradient-to-br text-white flex items-center justify-center shadow-lg mb-3.5',
                    accentGradient
                  )}
                >
                  {icon || <Gamepad2 className="w-8 h-8" />}
                </div>

                <h1 className="font-headline text-2xl sm:text-3xl font-black tracking-tight text-slate-900">
                  {title}
                </h1>

                {subtitle && (
                  <div className="mt-1.5 inline-flex items-center px-3 py-0.5 rounded-full bg-slate-100 border border-slate-200 text-slate-600 font-bold text-xs max-w-full">
                    <span className="truncate">{subtitle}</span>
                  </div>
                )}

                {description && (
                  <p className="mt-3 text-xs sm:text-sm text-slate-500 font-medium leading-relaxed max-w-md">
                    {description}
                  </p>
                )}
              </div>
            </>
          )}

          {/* Gövde İçerikleri */}
          <div className={cn('px-5 sm:px-7 pb-6 space-y-4', isMissionMode && 'pt-5')}>
            {/* Hızlı Bilgiler (Can / Süre vb.) */}
            {stats && stats.length > 0 && (
              <div
                className={cn(
                  'grid gap-2.5 bg-slate-50/90 border border-slate-200/80 rounded-2xl p-3',
                  stats.length === 2 ? 'grid-cols-2' : 'grid-cols-3'
                )}
              >
                {stats.map((item, idx) => (
                  <div key={idx} className="flex flex-col items-center justify-center text-center gap-0.5">
                    {item.icon && <div className="text-sky-600 mb-0.5">{item.icon}</div>}
                    <span className="text-[10px] font-bold uppercase tracking-wider text-slate-400">
                      {item.label}
                    </span>
                    <span className="text-xs sm:text-sm font-black text-slate-800">{item.value}</span>
                  </div>
                ))}
              </div>
            )}

            {/* Kurallar (Varsa) */}
            {rules && rules.length > 0 && (
              <div className="bg-slate-50/90 border border-slate-200/80 rounded-2xl p-3.5 text-left">
                <p className="text-xs font-extrabold uppercase tracking-wider text-slate-500 mb-2">
                  Nasıl Oynanır?
                </p>
                <ul className="space-y-1.5 text-xs sm:text-sm text-slate-600 font-medium">
                  {rules.map((rule, idx) => (
                    <li key={idx} className="flex items-start gap-2">
                      <span className="w-4 h-4 rounded-full bg-sky-100 text-sky-700 font-black text-[10px] flex items-center justify-center shrink-0 mt-0.5">
                        {idx + 1}
                      </span>
                      <span>{rule}</span>
                    </li>
                  ))}
                </ul>
              </div>
            )}

            {/* Mod Seçenekleri */}
            {modes && modes.length > 0 && (
              <div
                className={cn(
                  'grid gap-2.5',
                  modes.length === 1
                    ? 'grid-cols-1'
                    : modes.length === 3
                      ? 'grid-cols-1 sm:grid-cols-3'
                      : 'grid-cols-1 sm:grid-cols-2'
                )}
              >
                {modes.map((mode) => {
                  const isSelected = selectedModeId === mode.id;
                  return (
                    <button
                      key={mode.id}
                      type="button"
                      onClick={() => {
                        if (mode.onClick) {
                          mode.onClick();
                        } else if (onSelectMode) {
                          onSelectMode(mode.id);
                        }
                      }}
                      className={cn(
                        'relative rounded-2xl p-3.5 sm:p-4 text-left transition-all duration-150 border-2 border-b-[4px] flex flex-col justify-between gap-2 cursor-pointer active:translate-y-[1px]',
                        isSelected
                          ? 'bg-sky-50/90 border-sky-500 border-b-sky-700 shadow-sm'
                          : 'bg-white hover:bg-slate-50 border-slate-200 border-b-slate-300 hover:border-sky-300'
                      )}
                    >
                      {mode.badge && (
                        <span
                          className={cn(
                            'self-end text-[10px] font-black uppercase tracking-wider px-2 py-0.5 rounded-full border',
                            isSelected
                              ? 'bg-sky-500 text-white border-sky-600'
                              : 'bg-slate-100 text-slate-500 border-slate-200'
                          )}
                        >
                          {mode.badge}
                        </span>
                      )}
                      <div className="flex items-center gap-3">
                        {mode.icon && (
                          <div
                            className={cn(
                              'w-10 h-10 rounded-xl flex items-center justify-center shrink-0',
                              isSelected ? 'bg-sky-500 text-white' : 'bg-slate-100 text-slate-600'
                            )}
                          >
                            {mode.icon}
                          </div>
                        )}
                        <div className="min-w-0">
                          <div className="font-extrabold text-sm sm:text-base text-slate-900 leading-tight">
                            {mode.title}
                          </div>
                          {mode.subtitle && (
                            <p className="text-[11px] sm:text-xs text-slate-500 font-medium mt-0.5 leading-snug">
                              {mode.subtitle}
                            </p>
                          )}
                        </div>
                      </div>
                    </button>
                  );
                })}
              </div>
            )}

            {/* Ek Mod İçeriği (örn. Takım Sayısı Seçici) */}
            {modeContent}

            {/* Başlat Butonu */}
            {onStart && (
              <Button
                type="button"
                onClick={onStart}
                disabled={startDisabled}
                className="w-full h-12 sm:h-14 text-base sm:text-lg font-black rounded-2xl bg-gradient-to-r from-sky-500 to-indigo-600 hover:from-sky-600 hover:to-indigo-700 text-white border-2 border-sky-600 border-b-[4px] border-b-blue-800 shadow-md shadow-sky-200/70 transition-all active:translate-y-[1px] gap-2 cursor-pointer"
              >
                <Play className="w-5 h-5 fill-white" />
                <span>{primaryActionLabel}</span>
              </Button>
            )}

            {/* Kontroller / İpucu */}
            {controlsHint && (
              <div className="text-center text-[11px] sm:text-xs font-semibold text-slate-500 bg-slate-50 border border-slate-200/80 rounded-xl px-3 py-2">
                {controlsHint}
              </div>
            )}
          </div>
        </div>
      </div>
    </div>
  );
}

function GameStatusScreenError({
  message,
  backUrl,
  onRetry,
}: {
  message?: string;
  backUrl?: string;
  onRetry?: () => void;
}) {
  const { user } = useAuth();
  const router = useRouter();
  const searchParams = useSearchParams();
  const resolvedBackUrl = getGameBackUrl({
    user,
    searchParams,
    defaultBackUrl: backUrl || '/oyunlar',
  });

  return (
    <div className="min-h-[100dvh] w-full bg-gradient-to-b from-[#eff6ff] via-[#f7faff] to-[#eef2ff] flex items-center justify-center p-4 text-center font-sans">
      <div className="w-full max-w-md rounded-3xl bg-white border-2 border-slate-200/90 border-b-[5px] border-b-slate-300/80 shadow-xl p-6 sm:p-8 flex flex-col items-center gap-4">
        <div className="w-14 h-14 rounded-2xl bg-rose-50 border border-rose-200 text-rose-500 flex items-center justify-center">
          <AlertTriangle className="w-7 h-7" />
        </div>
        <div className="space-y-1.5">
          <h2 className="font-headline text-xl font-black text-slate-900">İçerik Yüklenemedi</h2>
          <p className="text-xs sm:text-sm font-medium text-slate-500 leading-relaxed">
            {message || 'Bu konu için uygun oyun verisi bulunamadı.'}
          </p>
        </div>
        <div className="flex flex-col sm:flex-row gap-2.5 w-full pt-1">
          {onRetry && (
            <Button
              type="button"
              onClick={onRetry}
              className="flex-1 h-11 rounded-2xl bg-sky-500 hover:bg-sky-600 text-white font-bold border-2 border-sky-600 border-b-[3px] border-b-blue-800"
            >
              <RotateCcw className="w-4 h-4 mr-2" />
              Tekrar Dene
            </Button>
          )}
          <Button
            type="button"
            variant="outline"
            onClick={() => router.push(resolvedBackUrl)}
            className="flex-1 h-11 rounded-2xl bg-white hover:bg-slate-50 text-slate-700 font-bold border-2 border-slate-200 border-b-[3px] border-b-slate-300"
          >
            <ArrowLeft className="w-4 h-4 mr-2" />
            Geri Dön
          </Button>
        </div>
      </div>
    </div>
  );
}

export function GameStatusScreen({
  variant,
  message,
  backUrl,
  onRetry,
}: {
  variant: 'loading' | 'error';
  message?: string;
  backUrl?: string;
  onRetry?: () => void;
}) {
  if (variant === 'loading') {
    return (
      <div className="min-h-[100dvh] w-full bg-gradient-to-b from-[#eff6ff] via-[#f7faff] to-[#eef2ff] flex flex-col items-center justify-center p-4 text-center font-sans">
        <div className="rounded-3xl bg-white border-2 border-slate-200/90 border-b-[5px] border-b-slate-300/80 shadow-lg px-8 py-7 flex flex-col items-center gap-3">
          <Loader2 className="h-10 w-10 animate-spin text-sky-500" />
          <p className="text-sm sm:text-base font-bold text-slate-700">
            {message || 'Oyun hazırlanıyor...'}
          </p>
        </div>
      </div>
    );
  }

  return <GameStatusScreenError message={message} backUrl={backUrl} onRetry={onRetry} />;
}
