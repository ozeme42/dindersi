'use client';

import { cn } from "@/lib/utils";
import { Check, Loader2, Sparkles, Star, Trophy } from "lucide-react";

export interface SelectionGridProps<T> {
  items: T[];
  selectedId?: string;
  onSelect: (id: string, name: string) => void;
  titleKey: keyof T;
  isLoading?: boolean;
  disabled?: boolean;
  specialOptions?: { id: string; name: string }[];
  // Konu ID'sine göre başarı yüzdesi: { "topic_1": 85, "topic_2": 40 }
  progressMap?: Record<string, number>;
  subtitleKey?: keyof T | string;
  countKey?: keyof T | string;
  countLabel?: string;
  variant?: 'default' | 'light';
}

const colorThemes = [
  {
    base: "border-indigo-500/40 bg-indigo-500/10 text-indigo-100 hover:border-indigo-400 hover:shadow-[0_0_20px_rgba(99,102,241,0.2)]",
    selected: "bg-gradient-to-br from-indigo-600/60 to-blue-600/60 border-indigo-400 shadow-[0_0_30px_rgba(99,102,241,0.4)] text-white",
    icon: "bg-indigo-500 border-indigo-400",
    bar: "bg-indigo-400"
  },
  {
    base: "border-emerald-500/40 bg-emerald-500/10 text-emerald-100 hover:border-emerald-400 hover:shadow-[0_0_20px_rgba(16,185,129,0.2)]",
    selected: "bg-gradient-to-br from-emerald-600/60 to-teal-600/60 border-emerald-400 shadow-[0_0_30px_rgba(16,185,129,0.4)] text-white",
    icon: "bg-emerald-500 border-emerald-400",
    bar: "bg-emerald-400"
  },
  {
    base: "border-amber-500/40 bg-amber-500/10 text-amber-100 hover:border-amber-400 hover:shadow-[0_0_20px_rgba(245,158,11,0.2)]",
    selected: "bg-gradient-to-br from-amber-600/60 to-orange-600/60 border-amber-400 shadow-[0_0_30px_rgba(245,158,11,0.4)] text-white",
    icon: "bg-amber-500 border-amber-400",
    bar: "bg-amber-400"
  },
  {
    base: "border-rose-500/40 bg-rose-500/10 text-rose-100 hover:border-rose-400 hover:shadow-[0_0_20px_rgba(244,63,94,0.2)]",
    selected: "bg-gradient-to-br from-rose-600/60 to-red-600/60 border-rose-400 shadow-[0_0_30px_rgba(244,63,94,0.4)] text-white",
    icon: "bg-rose-500 border-rose-400",
    bar: "bg-rose-400"
  }
];

const lightColorThemes = [
  {
    base: "border-slate-200/90 border-b-[4px] border-b-indigo-200/90 bg-white text-slate-900 hover:border-indigo-400 hover:bg-indigo-50/40 shadow-sm",
    selected: "bg-gradient-to-br from-indigo-500 to-blue-600 border-indigo-700 border-b-[4px] border-b-indigo-800 shadow-lg shadow-indigo-500/25 text-white",
    icon: "bg-white/25 border-white/60 text-white",
    bar: "bg-indigo-500"
  },
  {
    base: "border-slate-200/90 border-b-[4px] border-b-emerald-200/90 bg-white text-slate-900 hover:border-emerald-400 hover:bg-emerald-50/40 shadow-sm",
    selected: "bg-gradient-to-br from-emerald-500 to-teal-600 border-emerald-700 border-b-[4px] border-b-emerald-800 shadow-lg shadow-emerald-500/25 text-white",
    icon: "bg-white/25 border-white/60 text-white",
    bar: "bg-emerald-500"
  },
  {
    base: "border-slate-200/90 border-b-[4px] border-b-amber-200/90 bg-white text-slate-900 hover:border-amber-400 hover:bg-amber-50/40 shadow-sm",
    selected: "bg-gradient-to-br from-amber-500 to-orange-500 border-orange-600 border-b-[4px] border-b-orange-700 shadow-lg shadow-amber-500/25 text-white",
    icon: "bg-white/25 border-white/60 text-white",
    bar: "bg-amber-500"
  },
  {
    base: "border-slate-200/90 border-b-[4px] border-b-rose-200/90 bg-white text-slate-900 hover:border-rose-400 hover:bg-rose-50/40 shadow-sm",
    selected: "bg-gradient-to-br from-rose-500 to-pink-600 border-rose-700 border-b-[4px] border-b-rose-800 shadow-lg shadow-rose-500/25 text-white",
    icon: "bg-white/25 border-white/60 text-white",
    bar: "bg-rose-500"
  }
];

export function SelectionGrid<T extends { id: string; [key: string]: any }>({
  items,
  selectedId,
  onSelect,
  titleKey,
  isLoading,
  disabled,
  specialOptions = [],
  progressMap = {},
  subtitleKey,
  countKey,
  countLabel = 'Öğe',
  variant = 'default'
}: SelectionGridProps<T>) {
  const isLight = variant === 'light';

  if (isLoading) {
    return (
      <div className="grid grid-cols-2 md:grid-cols-3 lg:grid-cols-4 gap-4 w-full animate-pulse">
        {[1, 2, 3, 4].map((i) => (
          <div
            key={i}
            className={cn(
              "h-40 rounded-2xl",
              isLight ? "bg-slate-100 border-2 border-slate-200/80" : "bg-slate-800/40 border border-white/5"
            )}
          />
        ))}
      </div>
    );
  }

  const allItems = [
    ...specialOptions.map(opt => ({ ...opt, isSpecial: true } as any)),
    ...items
  ];

  const activeThemes = isLight ? lightColorThemes : colorThemes;

  return (
    <div className="grid grid-cols-1 sm:grid-cols-2 md:grid-cols-3 lg:grid-cols-4 gap-3 sm:gap-4 w-full">
      {allItems.map((item, index) => {
        const isSelected = selectedId === item.id;
        const displayName = String(item[titleKey] || item.name);
        const progress = progressMap[item.id] || 0;
        const isCompleted = progress >= 100;
        
        const theme = activeThemes[index % activeThemes.length];
        const isSpecial = item.isSpecial;

        return (
          <button
            key={item.id}
            onClick={() => onSelect(item.id, displayName)}
            disabled={disabled}
            className={cn(
              "relative group flex flex-col items-center justify-center p-4 pt-10 sm:p-6 sm:pt-11 min-h-[115px] sm:min-h-[160px] rounded-2xl border-2 transition-all duration-300 outline-none overflow-hidden",
              isLight ? "shadow-sm" : "backdrop-blur-sm shadow-lg",
              disabled && (isLight ? "opacity-45 cursor-not-allowed grayscale border-slate-200 bg-slate-100 text-slate-400" : "opacity-30 cursor-not-allowed grayscale border-white/5 bg-slate-900/40"),
              !disabled && isSelected && (
                isSpecial
                  ? (isLight
                      ? "bg-gradient-to-br from-violet-500 to-fuchsia-600 border-violet-700 border-b-[4px] border-b-violet-800 shadow-lg shadow-violet-500/25 text-white"
                      : "bg-gradient-to-br from-purple-600/40 to-fuchsia-600/40 border-purple-400 shadow-[0_0_30px_rgba(168,85,247,0.4)] text-white")
                  : theme.selected
              ),
              !disabled && !isSelected && (
                isSpecial
                  ? (isLight
                      ? "border-violet-200 border-b-[4px] border-b-violet-300 bg-violet-50/90 text-violet-900 hover:border-violet-400 hover:bg-violet-100/80 shadow-sm"
                      : "border-purple-500/40 bg-purple-500/10 text-purple-200 hover:border-purple-400")
                  : theme.base
              )
            )}
          >
            {/* İlerleme Bilgisi (Sol Üst) */}
            {!isSpecial && progress > 0 && (
              <div className="absolute top-3 left-3 flex items-center gap-1">
                <div className={cn(
                  "text-[10px] font-black px-1.5 py-0.5 rounded-md border",
                  isLight
                    ? (isSelected
                        ? "bg-white/25 border-white/40 text-white"
                        : isCompleted
                          ? "bg-amber-100 border-amber-300 text-amber-800"
                          : "bg-slate-100 border-slate-200 text-slate-600")
                    : (isCompleted ? "bg-yellow-500/20 border-yellow-500/40 text-yellow-400" : "bg-white/10 border-white/10 text-white/60")
                )}>
                  %{progress}
                </div>
                {isCompleted && <Trophy className={cn("w-3 h-3 animate-pulse", isSelected ? "text-amber-200" : "text-amber-500")} />}
              </div>
            )}

            {/* Seçim İkonu (Sağ Üst) */}
            <div className={cn(
              "absolute top-3 right-3 w-7 h-7 rounded-full border-2 flex items-center justify-center transition-all duration-300",
              isSelected
                ? (isSpecial ? (isLight ? "bg-white/25 border-white/60 text-white" : "bg-purple-500 border-purple-400") : theme.icon)
                : (isLight ? "border-slate-200 bg-slate-50" : "border-white/10 bg-black/20")
            )}>
              {isSelected ? <Check className="w-4 h-4 text-white stroke-[3] animate-in zoom-in" /> : isCompleted && <Star className="w-4 h-4 text-amber-500 fill-amber-500" />}
            </div>

            <span className={cn("relative z-10 text-center font-bold text-base sm:text-lg leading-tight break-words w-full", (!isLight || isSelected) && "drop-shadow-md")}>
              {displayName}
            </span>

            {subtitleKey && (item as any)[subtitleKey] && (
              <span className={cn(
                "relative z-10 text-xs text-center mt-1 font-medium",
                isLight ? (isSelected ? "text-white/85" : "text-slate-500") : "text-white/60"
              )}>
                {String((item as any)[subtitleKey])}
              </span>
            )}

            {countKey && (item as any)[countKey] !== undefined && (
              <span className={cn(
                "relative z-10 inline-flex items-center px-2 py-0.5 rounded-full text-[11px] font-bold border mt-2",
                isLight
                  ? (isSelected ? "bg-white/20 text-white border-white/30" : "bg-slate-100 text-slate-700 border-slate-200")
                  : "bg-white/10 text-white/80 border-white/10"
              )}>
                {(item as any)[countKey]} {countLabel}
              </span>
            )}

            {/* Dinamik İlerleme Çubuğu (Taban) */}
            <div className={cn(
              "absolute bottom-0 left-0 w-full h-1.5 overflow-hidden",
              isLight ? (isSelected ? "bg-black/15" : "bg-slate-100") : "bg-white/5"
            )}>
               <div 
                className={cn(
                  "h-full transition-all duration-700 ease-in-out",
                  isSelected ? "bg-white" : (isSpecial ? "bg-violet-400" : theme.bar)
                )}
                style={{ width: isSelected ? '100%' : `${progress}%` }}
               />
            </div>
          </button>
        );
      })}
    </div>
  );
}