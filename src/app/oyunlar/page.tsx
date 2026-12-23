'use client';

import React, { useState, useMemo, useEffect, useCallback } from 'react';
import Link from 'next/link';
import {
  Gamepad2,
  ArrowLeft,
  Search,
  Crosshair,
  Shuffle,
  Lightbulb,
  Puzzle,
  Skull,
  Layers,
  MousePointerClick,
  Trophy,
  Pencil,
  BookOpen,
  Star,
  Footprints,
  Target,
  Sparkles,
  Lock,
  Flame,
  Bomb,
  Package,
  Wind,
  BrainCircuit,
  Milestone,
  ChevronRight,
  Zap,
  X,
  Clock,
  Compass,
  Trash2,
} from 'lucide-react';
import { cn } from '@/lib/utils';
import { useAuth } from '@/context/auth-context';
import { isGameVisibleForUser } from '@/lib/game-visibility';

type ActivityCategory = 'test' | 'kavram';

interface ActivityItem {
  href: string;
  label: string;
  sub: string;
  icon: React.ElementType;
  gradient: string;
  hoverBorder: string;
  category: ActivityCategory;
  badge?: 'POPÜLER' | 'YENİ';
}

const activityTypes: ActivityItem[] = [
  {
    href: '/oyunlar/saatli-bomba',
    label: 'Saatli Bomba',
    sub: 'Süre dolmadan bil',
    icon: Bomb,
    gradient: 'from-rose-500 to-red-600 shadow-rose-500/35',
    hoverBorder: 'hover:border-rose-300',
    category: 'test',
    badge: 'YENİ',
  },
  {
    href: '/oyunlar/milyoner-yarismasi',
    label: '1000 Puan İster?',
    sub: 'Basamakları tırman',
    icon: Trophy,
    gradient: 'from-violet-500 to-purple-600 shadow-purple-500/35',
    hoverBorder: 'hover:border-purple-300',
    category: 'test',
    badge: 'POPÜLER',
  },
  {
    href: '/oyunlar/yazi-tura',
    label: 'Gol Kralı',
    sub: "Penaltıyla 90'a at",
    icon: Trophy,
    gradient: 'from-amber-400 to-orange-500 shadow-amber-500/35',
    hoverBorder: 'hover:border-amber-300',
    category: 'test',
    badge: 'YENİ',
  },
  {
    href: '/oyunlar/carkifelek',
    label: 'Çarkıfelek',
    sub: 'Çevir, puanı kap',
    icon: Star,
    gradient: 'from-fuchsia-500 to-pink-600 shadow-fuchsia-500/35',
    hoverBorder: 'hover:border-fuchsia-300',
    category: 'test',
    badge: 'YENİ',
  },
  {
    href: '/oyunlar/siber-sifre-kirici',
    label: 'Siber Şifre Kırıcı',
    sub: 'Şifreleri çöz',
    icon: Lock,
    gradient: 'from-emerald-500 to-teal-600 shadow-emerald-500/35',
    hoverBorder: 'hover:border-emerald-300',
    category: 'test',
    badge: 'YENİ',
  },
  {
    href: '/oyunlar/kavram-yarismasi',
    label: 'Kavram Yarışması',
    sub: 'Hızlı bilgi düellosu',
    icon: BrainCircuit,
    gradient: 'from-pink-500 to-rose-500 shadow-pink-500/35',
    hoverBorder: 'hover:border-pink-300',
    category: 'kavram',
  },
  {
    href: '/oyunlar/kelime-avi',
    label: 'Kelime Avı',
    sub: 'Gizli kelimeleri bul',
    icon: Search,
    gradient: 'from-teal-400 to-emerald-600 shadow-teal-500/35',
    hoverBorder: 'hover:border-teal-300',
    category: 'kavram',
  },
  {
    href: '/oyunlar/kutu-ac',
    label: 'Kutu Aç',
    sub: 'Gizemli kutular',
    icon: Package,
    gradient: 'from-indigo-500 to-blue-600 shadow-indigo-500/35',
    hoverBorder: 'hover:border-indigo-300',
    category: 'test',
  },
  {
    href: '/oyunlar/kavram-avi',
    label: 'Karışık Harfler',
    sub: 'Harfleri sırala',
    icon: Crosshair,
    gradient: 'from-cyan-400 to-sky-600 shadow-cyan-500/35',
    hoverBorder: 'hover:border-cyan-300',
    category: 'kavram',
  },
  {
    href: '/oyunlar/eslestirme',
    label: 'Eşleştirme',
    sub: 'Kavram & tanım eşle',
    icon: Puzzle,
    gradient: 'from-blue-500 to-indigo-600 shadow-blue-500/35',
    hoverBorder: 'hover:border-blue-300',
    category: 'kavram',
  },
  {
    href: '/oyunlar/cumle-olusturma',
    label: 'Cümle Ustası',
    sub: 'Anlamlı cümle kur',
    icon: Shuffle,
    gradient: 'from-orange-400 to-red-500 shadow-orange-500/35',
    hoverBorder: 'hover:border-orange-300',
    category: 'kavram',
  },
  {
    href: '/oyunlar/adam-asmaca',
    label: 'Adam Asmaca',
    sub: 'Harf tahmin oyunu',
    icon: Skull,
    gradient: 'from-rose-400 to-red-600 shadow-rose-500/35',
    hoverBorder: 'hover:border-rose-300',
    category: 'kavram',
  },
  {
    href: '/oyunlar/hafiza-kartlari',
    label: 'Hafıza Kartları',
    sub: 'Çiftleri yakala',
    icon: Layers,
    gradient: 'from-emerald-400 to-green-600 shadow-emerald-500/35',
    hoverBorder: 'hover:border-emerald-300',
    category: 'kavram',
  },
  {
    href: '/oyunlar/hedefi-vur',
    label: 'Hedefi Vur',
    sub: 'Doğru hedefe tıkla',
    icon: MousePointerClick,
    gradient: 'from-red-500 to-rose-600 shadow-red-500/35',
    hoverBorder: 'hover:border-red-300',
    category: 'test',
  },
  {
    href: '/oyunlar/bil-bakalim',
    label: 'Bil Bakalım',
    sub: 'İpuçlarıyla tahmin',
    icon: Lightbulb,
    gradient: 'from-yellow-400 to-amber-500 shadow-amber-500/35',
    hoverBorder: 'hover:border-amber-300',
    category: 'test',
  },
  {
    href: '/oyunlar/dogru-yanlis-zinciri',
    label: 'Seri (D/Y)',
    sub: 'Hızlı doğru-yanlış',
    icon: Flame,
    gradient: 'from-amber-500 to-orange-600 shadow-amber-500/35',
    hoverBorder: 'hover:border-amber-300',
    category: 'test',
    badge: 'YENİ',
  },
  {
    href: '/oyunlar/acik-uclu-cevapla',
    label: 'Açık Uçlu',
    sub: 'Yazarak cevapla',
    icon: Pencil,
    gradient: 'from-slate-500 to-slate-700 shadow-slate-500/35',
    hoverBorder: 'hover:border-slate-300',
    category: 'test',
  },
  {
    href: '/oyunlar/ilim-hazinesi',
    label: 'İlim Hazinesi',
    sub: 'Sandıkları topla',
    icon: BookOpen,
    gradient: 'from-violet-500 to-indigo-600 shadow-violet-500/35',
    hoverBorder: 'hover:border-violet-300',
    category: 'test',
  },
  {
    href: '/oyunlar/labirent',
    label: 'Labirent',
    sub: 'Doğru cevaba koş',
    icon: Milestone,
    gradient: 'from-sky-500 to-indigo-600 shadow-sky-500/35',
    hoverBorder: 'hover:border-sky-300',
    category: 'kavram',
  },
  {
    href: '/oyunlar/tornado',
    label: 'Tornado',
    sub: 'Fırtına puanları',
    icon: Wind,
    gradient: 'from-cyan-500 to-blue-600 shadow-cyan-500/35',
    hoverBorder: 'hover:border-cyan-300',
    category: 'test',
  },
  {
    href: '/oyunlar/dogru-yol-kosucusu',
    label: 'Doğru Kapı',
    sub: 'Doğru kapıdan geç',
    icon: Footprints,
    gradient: 'from-blue-500 to-sky-600 shadow-blue-500/35',
    hoverBorder: 'hover:border-blue-300',
    category: 'test',
  },
  {
    href: '/oyunlar/fetih-oyunu',
    label: 'Fetih Oyunu',
    sub: 'Kaleleri fethet',
    icon: Trophy,
    gradient: 'from-orange-500 to-amber-600 shadow-orange-500/35',
    hoverBorder: 'hover:border-orange-300',
    category: 'test',
    badge: 'YENİ',
  },
  {
    href: '/oyunlar/tirmanma-yarisi',
    label: 'Tırmanma Yarışı',
    sub: 'Zirveye ilk ulaş',
    icon: Milestone,
    gradient: 'from-lime-500 to-emerald-600 shadow-lime-500/35',
    hoverBorder: 'hover:border-lime-300',
    category: 'test',
    badge: 'YENİ',
  },
  {
    href: '/oyunlar/anagram-duvari',
    label: 'Anagram Duvarı',
    sub: 'Duvarları çöz',
    icon: Shuffle,
    gradient: 'from-purple-500 to-violet-600 shadow-purple-500/35',
    hoverBorder: 'hover:border-purple-300',
    category: 'kavram',
    badge: 'YENİ',
  },
  {
    href: '/oyunlar/balon-avcisi',
    label: 'Balon Avcısı',
    sub: 'Doğru balonu patlat',
    icon: Target,
    gradient: 'from-sky-400 to-blue-500 shadow-sky-500/35',
    hoverBorder: 'hover:border-sky-300',
    category: 'test',
  },
];

export const dynamic = 'force-dynamic';

type FilterTab = 'all' | 'popular' | 'new' | 'kavram' | 'test';

const RECENT_GAMES_KEY = 'dindersi:recent-games:v1';
const MAX_RECENT_GAMES = 6;

const ACTIVITY_BY_HREF = new Map(activityTypes.map((act) => [act.href, act]));

export default function StudentActivitiesPage() {
  const { user } = useAuth();
  const [searchQuery, setSearchQuery] = useState('');
  const [activeFilter, setActiveFilter] = useState<FilterTab>('all');
  const [recentHrefs, setRecentHrefs] = useState<string[]>([]);

  const visibleActivityTypes = useMemo(
    () => activityTypes.filter((act) => isGameVisibleForUser(act.href, user)),
    [user]
  );
  const activityByHref = useMemo(
    () => new Map(visibleActivityTypes.map((act) => [act.href, act])),
    [visibleActivityTypes]
  );

  const backUrl = user
    ? user.role === 'teacher' || user.role === 'superadmin'
      ? '/teacher'
      : '/student'
    : '/';

  useEffect(() => {
    try {
      const raw = window.localStorage.getItem(RECENT_GAMES_KEY);
      if (!raw) return;
      const parsed: unknown = JSON.parse(raw);
      if (Array.isArray(parsed)) {
        setRecentHrefs(
          parsed
            .filter((href): href is string => typeof href === 'string' && ACTIVITY_BY_HREF.has(href))
            .slice(0, MAX_RECENT_GAMES)
        );
      }
    } catch {
      // Bozuk veya erişilemeyen localStorage sessizce yok sayılır.
    }
  }, []);

  const rememberRecentGame = useCallback((href: string) => {
    setRecentHrefs((prev) => {
      const next = [href, ...prev.filter((item) => item !== href)].slice(0, MAX_RECENT_GAMES);
      try {
        window.localStorage.setItem(RECENT_GAMES_KEY, JSON.stringify(next));
      } catch {
        // Depolama kapalıysa geçmiş sadece bu oturumda tutulur.
      }
      return next;
    });
  }, []);

  const clearRecentGames = useCallback(() => {
    setRecentHrefs([]);
    try {
      window.localStorage.removeItem(RECENT_GAMES_KEY);
    } catch {
      // yoksay
    }
  }, []);

  const filteredActivities = useMemo(() => {
    const q = searchQuery.toLocaleLowerCase('tr-TR').trim();
    return visibleActivityTypes.filter((act) => {
      if (q) {
        const matchLabel = act.label.toLocaleLowerCase('tr-TR').includes(q);
        const matchSub = act.sub.toLocaleLowerCase('tr-TR').includes(q);
        if (!matchLabel && !matchSub) return false;
      }
      if (activeFilter === 'popular') return act.badge === 'POPÜLER';
      if (activeFilter === 'new') return act.badge === 'YENİ';
      if (activeFilter === 'kavram') return act.category === 'kavram';
      if (activeFilter === 'test') return act.category === 'test';
      return true;
    });
  }, [searchQuery, activeFilter, visibleActivityTypes]);

  const filterCounts = useMemo(
    () => ({
      all: visibleActivityTypes.length,
      kavram: visibleActivityTypes.filter((a) => a.category === 'kavram').length,
      test: visibleActivityTypes.filter((a) => a.category === 'test').length,
      new: visibleActivityTypes.filter((a) => a.badge === 'YENİ').length,
      popular: visibleActivityTypes.filter((a) => a.badge === 'POPÜLER').length,
    }),
    [visibleActivityTypes]
  );

  const recentActivities = useMemo(
    () =>
      recentHrefs
        .map((href) => activityByHref.get(href))
        .filter((act): act is ActivityItem => Boolean(act)),
    [recentHrefs, activityByHref]
  );

  const isFiltering = Boolean(searchQuery.trim()) || activeFilter !== 'all';

  const resetFilters = () => {
    setSearchQuery('');
    setActiveFilter('all');
  };

  const filterTabs: Array<{ id: FilterTab; label: string; activeCls: string }> = [
    {
      id: 'all',
      label: `Tümü (${filterCounts.all})`,
      activeCls: 'bg-sky-600 text-white border-sky-700 shadow-sm',
    },
    {
      id: 'kavram',
      label: `Kavram (${filterCounts.kavram})`,
      activeCls: 'bg-emerald-600 text-white border-emerald-700 shadow-sm',
    },
    {
      id: 'test',
      label: `Test & Yarış (${filterCounts.test})`,
      activeCls: 'bg-indigo-600 text-white border-indigo-700 shadow-sm',
    },
    {
      id: 'new',
      label: `Yeni (${filterCounts.new})`,
      activeCls: 'bg-violet-600 text-white border-violet-700 shadow-sm',
    },
    {
      id: 'popular',
      label: `Popüler (${filterCounts.popular})`,
      activeCls: 'bg-amber-500 text-white border-amber-600 shadow-sm',
    },
  ];

  return (
    <div className="min-h-[100dvh] bg-gradient-to-b from-[#eff6ff] via-[#f7faff] to-[#eef2ff] text-slate-900 font-sans overflow-x-hidden">
      {/* Ferah Pastel Arka Plan Işıkları */}
      <div className="fixed inset-0 pointer-events-none z-0 overflow-hidden">
        <div className="absolute -top-36 left-1/3 w-[520px] h-[360px] bg-sky-200/45 rounded-full blur-[110px]" />
        <div className="absolute top-1/3 -right-28 w-[380px] h-[380px] bg-violet-200/35 rounded-full blur-[110px]" />
        <div className="absolute bottom-0 -left-24 w-[360px] h-[320px] bg-emerald-200/30 rounded-full blur-[100px]" />
      </div>

      {/* ════════ ÜST UYGULAMA BARI (ÖĞRENCİ SAYFASI İLE BİREBİR) ════════ */}
      <header className="sticky top-0 z-40 w-full bg-white/85 backdrop-blur-2xl border-b border-slate-200/80 shadow-[0_2px_12px_-4px_rgba(15,23,42,0.06)]">
        <div className="w-full max-w-6xl mx-auto px-3.5 sm:px-6 lg:px-8 h-14 sm:h-16 flex items-center justify-between gap-2">
          <div className="flex items-center gap-2.5 min-w-0">
            <Link
              href={backUrl}
              className="flex items-center gap-1.5 px-2.5 sm:px-3 h-9 rounded-xl bg-slate-100 hover:bg-slate-200/80 active:scale-95 border border-slate-200 text-xs font-extrabold text-slate-700 transition-all shrink-0"
              title="Panele Dön"
            >
              <ArrowLeft className="w-4 h-4" />
              <span className="hidden sm:inline">Panele Dön</span>
            </Link>

            <div className="flex items-center gap-2 min-w-0">
              <div className="w-8 h-8 sm:w-9 sm:h-9 rounded-xl bg-gradient-to-br from-cyan-400 to-blue-500 flex items-center justify-center text-white shadow-sm shrink-0">
                <Gamepad2 className="w-4 h-4 sm:w-5 sm:h-5" />
              </div>
              <div className="min-w-0">
                <h1 className="font-headline font-black text-sm sm:text-base text-slate-900 truncate leading-tight">
                  Etkinlikler & Oyunlar
                </h1>
                <p className="text-[11px] font-semibold text-slate-500 truncate leading-tight hidden sm:block">
                  Eğlenceli oyunlarla pekiştir ve XP kazan
                </p>
              </div>
            </div>
          </div>

          <div className="flex items-center gap-2 shrink-0">
            <span className="inline-flex items-center gap-1 bg-sky-50 border-2 border-sky-200/80 text-sky-700 text-xs font-black px-2.5 h-8 sm:h-9 rounded-xl tabular-nums">
              <Sparkles className="w-3.5 h-3.5 text-sky-500" />
              <span>{visibleActivityTypes.length} Oyun</span>
            </span>

            {user?.role === 'student' && (
              <Link
                href="/student/shop"
                className="flex items-center gap-1 bg-amber-50 hover:bg-amber-100/80 border-2 border-amber-200/90 rounded-xl px-2.5 h-8 sm:h-9 transition-colors shadow-xs"
                title="Toplam XP"
              >
                <Zap className="h-3.5 w-3.5 text-amber-500 fill-amber-400 shrink-0" />
                <span className="font-black text-amber-800 text-xs sm:text-sm tabular-nums leading-none">
                  {(user.score || 0).toLocaleString()}
                </span>
              </Link>
            )}
          </div>
        </div>
      </header>

      {/* ════════ ANA İÇERİK ════════ */}
      <main className="w-full max-w-6xl mx-auto px-3.5 sm:px-6 lg:px-8 pt-4 sm:pt-5 pb-28 md:pb-10 space-y-4 sm:space-y-5 relative z-10">
        {/* Hızlı Erişim: Görev Yolculuğu */}
        {user?.role === 'student' && (
          <section className="grid grid-cols-1 gap-2.5 sm:gap-3.5" aria-label="Hızlı erişim">
            <Link
              href="/student/gorevler"
              className="group flex items-center gap-3 rounded-2xl sm:rounded-3xl border-2 border-violet-200/90 border-b-[4px] border-b-violet-300 bg-gradient-to-r from-violet-50 via-white to-fuchsia-50 p-3 sm:p-4 shadow-sm hover:-translate-y-0.5 active:translate-y-[1px] transition-all touch-manipulation focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-violet-400 focus-visible:ring-offset-2"
            >
              <span className="w-10 h-10 sm:w-11 sm:h-11 rounded-2xl bg-gradient-to-br from-violet-500 to-fuchsia-600 text-white flex items-center justify-center shadow-md shrink-0">
                <Compass className="h-5 w-5" />
              </span>
              <span className="min-w-0 flex-1">
                <span className="block text-[10px] font-black uppercase tracking-[0.14em] text-violet-600">
                  Adım Adım İlerle
                </span>
                <span className="block font-headline font-black text-sm sm:text-base text-slate-900 truncate">
                  Görev Yolculuğu
                </span>
                <span className="block text-[11px] font-semibold text-slate-500 truncate">
                  9 aşamayı tamamla, 10.000 XP kazan
                </span>
              </span>
              <ChevronRight className="w-4 h-4 text-violet-400 group-hover:text-violet-600 group-hover:translate-x-0.5 transition-all shrink-0" />
            </Link>
          </section>
        )}

        {/* Kompakt Arama + Yatay Kaydırılabilir Filtre Şeridi */}
        <section className="rounded-2xl sm:rounded-3xl border-2 border-slate-200/90 border-b-[4px] border-b-slate-300/80 bg-white p-3 sm:p-4 shadow-sm space-y-3">
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2.5">
            {/* Arama Inputu */}
            <div className="relative flex-1">
              <Search className="absolute left-3.5 top-1/2 -translate-y-1/2 w-4 h-4 text-slate-400 pointer-events-none" />
              <input
                type="text"
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                placeholder="Oyun veya konu etkinliği ara..."
                aria-label="Oyun ara"
                className="w-full h-10 pl-10 pr-9 rounded-xl bg-slate-50 focus:bg-white border-2 border-slate-200 focus:border-sky-400 focus-visible:ring-2 focus-visible:ring-sky-200 text-slate-900 text-xs sm:text-sm font-semibold placeholder:text-slate-400 outline-none transition-colors"
              />
              {searchQuery && (
                <button
                  type="button"
                  onClick={() => setSearchQuery('')}
                  className="absolute right-2.5 top-1/2 -translate-y-1/2 p-1 rounded-lg text-slate-400 hover:text-slate-700 hover:bg-slate-200/70 cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-sky-400"
                  aria-label="Aramayı temizle"
                >
                  <X className="w-3.5 h-3.5" />
                </button>
              )}
            </div>

            {/* Kategori Sekmeleri (Mobilde yatay kaydırmalı) */}
            <div className="flex items-center gap-1.5 overflow-x-auto pb-0.5 no-scrollbar">
              {filterTabs.map((tab) => {
                const isActive = activeFilter === tab.id;
                return (
                  <button
                    key={tab.id}
                    type="button"
                    onClick={() => setActiveFilter(tab.id)}
                    aria-pressed={isActive}
                    className={cn(
                      'shrink-0 h-9 px-3 rounded-xl text-xs font-extrabold border-2 transition-all cursor-pointer active:scale-95 touch-manipulation focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-sky-400 focus-visible:ring-offset-1',
                      isActive
                        ? tab.activeCls
                        : 'bg-slate-50 hover:bg-slate-100 text-slate-600 border-slate-200'
                    )}
                  >
                    {tab.label}
                  </button>
                );
              })}
            </div>
          </div>

          {isFiltering && (
            <div className="flex items-center justify-between gap-2 pt-0.5">
              <p className="text-[11px] sm:text-xs font-bold text-slate-500">
                <span className="text-sky-700 font-black">{filteredActivities.length}</span> oyun bulundu
              </p>
              <button
                type="button"
                onClick={resetFilters}
                className="inline-flex items-center gap-1 text-[11px] sm:text-xs font-extrabold text-slate-600 hover:text-sky-700 cursor-pointer touch-manipulation rounded-lg px-1.5 py-0.5 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-sky-400"
              >
                <X className="w-3 h-3" /> Filtreleri temizle
              </button>
            </div>
          )}
        </section>

        {/* Son Oynananlar (yerel geçmiş) */}
        {recentActivities.length > 0 && !isFiltering && (
          <section className="rounded-2xl sm:rounded-3xl border-2 border-slate-200/90 border-b-[4px] border-b-slate-300/80 bg-white p-3 sm:p-4 shadow-sm" aria-label="Son oynadığın oyunlar">
            <div className="flex items-center justify-between gap-2 mb-2.5">
              <div className="flex items-center gap-2 min-w-0">
                <span className="w-7 h-7 rounded-lg bg-sky-50 border border-sky-200 text-sky-600 flex items-center justify-center shrink-0">
                  <Clock className="w-3.5 h-3.5" />
                </span>
                <h2 className="text-xs sm:text-sm font-headline font-black text-slate-900 truncate">
                  Son Oynadıkların
                </h2>
              </div>
              <button
                type="button"
                onClick={clearRecentGames}
                className="inline-flex items-center gap-1 text-[10px] sm:text-[11px] font-bold text-slate-400 hover:text-rose-500 cursor-pointer touch-manipulation rounded-lg px-1.5 py-1 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-rose-300"
                aria-label="Son oynanan oyun geçmişini temizle"
              >
                <Trash2 className="w-3 h-3" /> Temizle
              </button>
            </div>
            <div className="flex items-center gap-2 overflow-x-auto no-scrollbar pb-0.5">
              {recentActivities.map((activity) => {
                const Icon = activity.icon;
                const href = `${activity.href}?gameName=${encodeURIComponent(
                  activity.label
                )}&gamePath=${encodeURIComponent(activity.href.replace('/oyunlar/', ''))}`;
                return (
                  <Link
                    key={activity.href}
                    href={href}
                    onClick={() => rememberRecentGame(activity.href)}
                    className="group shrink-0 inline-flex items-center gap-2 h-11 pl-2 pr-3.5 rounded-2xl bg-slate-50 hover:bg-white border-2 border-slate-200 hover:border-sky-300 border-b-[3px] border-b-slate-300 text-slate-800 transition-all active:translate-y-[1px] touch-manipulation focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-sky-400"
                  >
                    <span
                      className={cn(
                        'w-7 h-7 rounded-lg bg-gradient-to-br flex items-center justify-center text-white shadow-sm shrink-0',
                        activity.gradient
                      )}
                    >
                      <Icon className="w-3.5 h-3.5" />
                    </span>
                    <span className="text-xs font-extrabold whitespace-nowrap">{activity.label}</span>
                  </Link>
                );
              })}
            </div>
          </section>
        )}

        {/* Oyun Kartları Izgarası */}
        {filteredActivities.length === 0 ? (
          <div className="py-14 px-6 text-center rounded-3xl border-2 border-dashed border-slate-300 bg-white/80">
            <Gamepad2 className="h-12 w-12 text-slate-400 mx-auto mb-3" />
            <p className="text-slate-700 font-extrabold text-base">Aramana uygun oyun bulunamadı.</p>
            <p className="text-slate-500 text-xs font-semibold mt-1">Farklı bir kelime dene veya filtreleri temizle.</p>
            <button
              type="button"
              onClick={resetFilters}
              className="mt-3 px-4 py-2 rounded-xl bg-sky-600 hover:bg-sky-500 text-white text-xs font-extrabold cursor-pointer transition-colors touch-manipulation focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-sky-400 focus-visible:ring-offset-2"
            >
              Filtreleri Temizle
            </button>
          </div>
        ) : (
          <div className="grid grid-cols-2 sm:grid-cols-3 md:grid-cols-4 lg:grid-cols-5 gap-2.5 sm:gap-3.5">
            {filteredActivities.map((activity) => {
              const Icon = activity.icon;
              const href = `${activity.href}?gameName=${encodeURIComponent(
                activity.label
              )}&gamePath=${encodeURIComponent(activity.href.replace('/oyunlar/', ''))}`;

              return (
                <Link
                  key={activity.href}
                  href={href}
                  onClick={() => rememberRecentGame(activity.href)}
                  className="group block rounded-2xl touch-manipulation focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-sky-400 focus-visible:ring-offset-2"
                >
                  <div
                    className={cn(
                      'relative h-full rounded-2xl border-2 border-slate-200/90 border-b-[4px] border-b-slate-300/80 bg-white p-3 sm:p-3.5 shadow-sm hover:-translate-y-0.5 active:translate-y-[1px] transition-all duration-200 flex flex-col justify-between gap-2.5',
                      activity.hoverBorder
                    )}
                  >
                    <div className="flex items-start justify-between gap-2">
                      <div
                        className={cn(
                          'w-10 h-10 sm:w-11 sm:h-11 rounded-xl bg-gradient-to-br flex items-center justify-center shrink-0 text-white shadow-md group-hover:scale-105 transition-transform',
                          activity.gradient
                        )}
                      >
                        <Icon className="h-5 w-5" />
                      </div>

                      {activity.badge ? (
                        <span
                          className={cn(
                            'text-[9px] sm:text-[10px] font-black px-2 py-0.5 rounded-full border leading-tight',
                            activity.badge === 'POPÜLER'
                              ? 'bg-amber-50 text-amber-700 border-amber-200'
                              : 'bg-emerald-50 text-emerald-700 border-emerald-200'
                          )}
                        >
                          {activity.badge}
                        </span>
                      ) : (
                        <ChevronRight className="w-4 h-4 text-slate-300 group-hover:text-slate-600 transition-colors mt-1 shrink-0" />
                      )}
                    </div>

                    <div className="min-w-0">
                      <p className="font-headline font-extrabold text-slate-900 text-sm sm:text-[15px] leading-tight truncate group-hover:text-sky-700 transition-colors">
                        {activity.label}
                      </p>
                      <p className="text-slate-500 text-[11px] font-semibold mt-0.5 truncate">
                        {activity.sub}
                      </p>
                    </div>
                  </div>
                </Link>
              );
            })}
          </div>
        )}
      </main>
    </div>
  );
}
