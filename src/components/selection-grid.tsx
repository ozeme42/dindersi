'use client';

import { useMemo, useState } from "react";
import { cn } from "@/lib/utils";
import { Check, Inbox, Loader2, Search, Sparkles, Star, Trophy, X } from "lucide-react";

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
  /** Arama alanını zorla aç/kapat. Belirtilmezse 8'den fazla öğede otomatik açılır. */
  searchable?: boolean;
  searchPlaceholder?: string;
  emptyMessage?: string;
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
  specialOptions,
  progressMap = {},
  subtitleKey,
  countKey,
  countLabel = 'Öğe',
  variant = 'default',
  searchable,
  searchPlaceholder = 'Listede ara...',
  emptyMessage
}: SelectionGridProps<T>) {
  const isLight = variant === 'light';

  const allItems = useMemo(
    () => [
      ...(specialOptions || []).map(opt => ({ ...opt, isSpecial: true } as any)),
      ...items
    ],
    [items, specialOptions]
  );

  // Adım/liste değişince önceki adımın arama metni taşınmasın (imza bazlı, effect'siz)
  const itemsSignature = useMemo(
    () => allItems.map((item: any) => String(item.id)).join('|'),
    [allItems]
  );
  const [queryState, setQueryState] = useState<{ key: string; value: string }>({ key: '', value: '' });
  const query = queryState.key === itemsSignature ? queryState.value : '';
  const setQuery = (value: string) => setQueryState({ key: itemsSignature, value });
  const deferredQuery = query.trim();

  const showSearch = searchable ?? allItems.length > 8;

  const filteredItems = useMemo(() => {
    if (!deferredQuery) return allItems;
    const needle = deferredQuery.toLocaleLowerCase('tr-TR');
    return allItems.filter((item: any) => {
      const displayName = String(item[titleKey] || item.name || '');
      return displayName.toLocaleLowerCase('tr-TR').includes(needle);
    });
  }, [allItems, deferredQuery, titleKey]);

  const activeThemes = isLight ? lightColorThemes : colorThemes;
  const totalCount = allItems.length;
  const hasItems = totalCount > 0;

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

  return (
    <div className="flex w-full flex-col items-center gap-4">
      {showSearch && hasItems && (
        <div className="relative w-full max-w-md">
          <Search
            className={cn(
              "pointer-events-none absolute left-3.5 top-1/2 h-4 w-4 -translate-y-1/2",
              isLight ? "text-slate-400" : "text-slate-500"
            )}
          />
          <input
            type="text"
            inputMode="search"
            enterKeyHint="search"
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            placeholder={searchPlaceholder}
            aria-label={searchPlaceholder}
            className={cn(
              "h-11 w-full rounded-xl border pl-10 pr-10 text-sm font-bold outline-none transition-colors",
              isLight
                ? "border-slate-200 bg-white text-slate-900 placeholder:text-slate-400 focus:border-indigo-400 focus-visible:ring-2 focus-visible:ring-indigo-200"
                : "border-white/10 bg-slate-900/70 text-white placeholder:text-slate-500 focus:border-cyan-400/60 focus-visible:ring-2 focus-visible:ring-cyan-400/30"
            )}
          />
          {query && (
            <button
              type="button"
              onClick={() => setQuery('')}
              aria-label="Aramayı temizle"
              title="Aramayı temizle"
              className={cn(
                "absolute right-2.5 top-1/2 -translate-y-1/2 cursor-pointer rounded-lg p-1.5 transition-colors active:scale-90",
                isLight
                  ? "text-slate-400 hover:bg-slate-100 hover:text-slate-700"
                  : "text-slate-400 hover:bg-white/10 hover:text-white"
              )}
            >
              <X className="h-4 w-4" />
            </button>
          )}
        </div>
      )}

      {!hasItems ? (
        <div
          className={cn(
            "flex w-full flex-col items-center justify-center gap-3 rounded-2xl border-2 border-dashed px-6 py-12 text-center",
            isLight
              ? "border-slate-200 bg-slate-50 text-slate-500"
              : "border-white/10 bg-slate-900/40 text-slate-400"
          )}
        >
          <Inbox className="h-8 w-8 opacity-60" />
          <p className="text-sm font-bold">
            {disabled
              ? 'Bu adım için önce önceki seçimi tamamlayın.'
              : emptyMessage || 'Burada listelenecek öğe bulunamadı.'}
          </p>
        </div>
      ) : filteredItems.length === 0 ? (
        <div
          className={cn(
            "flex w-full flex-col items-center justify-center gap-3 rounded-2xl border-2 border-dashed px-6 py-12 text-center",
            isLight
              ? "border-slate-200 bg-slate-50 text-slate-500"
              : "border-white/10 bg-slate-900/40 text-slate-400"
          )}
        >
          <Search className="h-8 w-8 opacity-60" />
          <p className="text-sm font-bold">
            "{deferredQuery}" için eşleşen öğe bulunamadı.
          </p>
          <button
            type="button"
            onClick={() => setQuery('')}
            className={cn(
              "cursor-pointer rounded-xl px-4 py-2 text-xs font-black transition-all active:scale-95",
              isLight
                ? "bg-indigo-500 text-white hover:bg-indigo-600"
                : "bg-white/10 text-white hover:bg-white/20"
            )}
          >
            Aramayı Temizle
          </button>
        </div>
      ) : (
        <div className="grid grid-cols-1 sm:grid-cols-2 md:grid-cols-3 lg:grid-cols-4 gap-3 sm:gap-4 w-full">
          {filteredItems.map((item: any, index: number) => {
            const isSelected = selectedId === item.id;
            const displayName = String(item[titleKey] || item.name);
            const progress = progressMap[item.id] || 0;
            const isCompleted = progress >= 100;

            const theme = activeThemes[index % activeThemes.length];
            const isSpecial = item.isSpecial;

            return (
              <button
                key={item.id}
                type="button"
                aria-pressed={isSelected}
                onClick={() => onSelect(item.id, displayName)}
                disabled={disabled}
                className={cn(
                  "relative group flex flex-col items-center justify-center p-4 pt-10 sm:p-6 sm:pt-11 min-h-[115px] sm:min-h-[160px] rounded-2xl border-2 transition-all duration-300 outline-none overflow-hidden",
                  isLight ? "shadow-sm" : "backdrop-blur-sm shadow-lg",
                  !disabled && "cursor-pointer active:scale-[0.98]",
                  !disabled && (isLight
                    ? "focus-visible:ring-2 focus-visible:ring-indigo-500 focus-visible:ring-offset-2"
                    : "focus-visible:ring-2 focus-visible:ring-white/70 focus-visible:ring-offset-2 focus-visible:ring-offset-slate-950"),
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
      )}
    </div>
  );
}