'use client';

import Link from 'next/link';
import React, { useEffect, useRef, useState } from 'react';
import {
    MonitorPlay,
    User,
    Users,
    Swords,
    ArrowRight,
    BrainCircuit,
    Settings,
    Trophy,
    GitBranch,
    Columns,
    LayoutTemplate,
    Package,
    Wind,
    UserCog,
    Lightbulb,
    Zap,
    Megaphone,
    Puzzle,
    Database,
    Loader2,
    FileText,
    Bomb,
    Sparkles,
    Search,
    X,
    Monitor,
    Maximize2,
    Minimize2,
    History,
    Trash2,
} from 'lucide-react';
import { cn } from '@/lib/utils';
import { useToast } from '@/hooks/use-toast';
import { syncSmartboardDataToFilesAction } from './sync-actions';
import { TeacherShell } from '@/components/teacher-shell';
import { isBoardModeEnabled, setBoardMode } from '@/lib/board-mode';

type ToolCategory = 'all' | 'competitions' | 'presentations';

type SmartboardToolCard = {
    key: string;
    href: string;
    title: string;
    description: string;
    icon: React.ElementType;
    gradient: string;
};

const COMPETITIONS: SmartboardToolCard[] = [
    {
        key: 'smartboard_bireysel',
        href: '/teacher/smartboard/bireysel',
        title: 'Bireysel Yarışma',
        description: 'Sanal öğrencilerin bireysel yarıştığı klasik tahta modu.',
        icon: User,
        gradient: 'from-indigo-500 to-blue-600',
    },
    {
        key: 'smartboard_takim',
        href: '/teacher/smartboard/takim',
        title: 'Takım Yarışması',
        description: 'Öğrencileri takımlara ayırıp grup halinde yarıştırın.',
        icon: Users,
        gradient: 'from-teal-500 to-emerald-600',
    },
    {
        key: 'smartboard_duello',
        href: '/teacher/smartboard/duello',
        title: 'Düello Yarışı',
        description: 'İki öğrenciyi veya takımı karşı karşıya yarıştırın.',
        icon: Swords,
        gradient: 'from-rose-500 to-red-600',
    },
    {
        key: 'saatli_bomba',
        href: '/oyunlar/saatli-bomba?from=smartboard&returnUrl=/teacher/smartboard',
        title: 'Saatli Bomba',
        description: 'Doğru kabloyu kes, bombayı patlamadan imha et.',
        icon: Bomb,
        gradient: 'from-red-500 to-orange-600',
    },
    {
        key: 'kavram_duellosu',
        href: '/teacher/smartboard/kavram-duellosu',
        title: 'Kavram Düellosu',
        description: 'Hızlı tempolu kavram ve refleks yarışması.',
        icon: BrainCircuit,
        gradient: 'from-fuchsia-500 to-purple-600',
    },
    {
        key: 'hizli_buton',
        href: '/teacher/smartboard/hizli-buton',
        title: 'Hızlı Buton',
        description: 'Butona ilk basan sözlü cevap hakkı kazanır.',
        icon: Zap,
        gradient: 'from-sky-500 to-blue-600',
    },
    {
        key: 'fetih_oyunu',
        href: '/teacher/smartboard/fetih-oyunu',
        title: 'Fetih Oyunu',
        description: 'Sorularla haritada ilerleyip kaleleri fethedin.',
        icon: GitBranch,
        gradient: 'from-emerald-500 to-teal-600',
    },
    {
        key: 'tornado',
        href: '/teacher/smartboard/tornado',
        title: 'Tornado',
        description: 'Rastgele puanlar, sürpriz kutular ve sorular.',
        icon: Wind,
        gradient: 'from-cyan-500 to-sky-600',
    },
    {
        key: 'kutu_ac',
        href: '/teacher/smartboard/kutu-ac',
        title: 'Kutu Aç',
        description: 'Kutuları açarak puan toplayın ve zirveye çıkın.',
        icon: Package,
        gradient: 'from-violet-500 to-purple-600',
    },
    {
        key: 'anlat_bakalim',
        href: '/teacher/smartboard/anlat-bakalim',
        title: 'Anlat Bakalım',
        description: 'Yasaklı kelimelere takılmadan kavramı anlatın.',
        icon: Megaphone,
        gradient: 'from-amber-500 to-orange-600',
    },
    {
        key: 'anagram_duvari',
        href: '/teacher/smartboard/anagram-duvari',
        title: 'Anagram Duvarı',
        description: 'Karışık harflerden doğru kavramları bulun.',
        icon: Puzzle,
        gradient: 'from-pink-500 to-rose-600',
    },
];

const PRESENTATIONS: SmartboardToolCard[] = [
    {
        key: 'toplu_test',
        href: '/teacher/smartboard/toplu-test',
        title: 'Toplu Soru Çözümü',
        description: 'Soruları tahtaya sırayla yansıtıp sınıfta çözün.',
        icon: FileText,
        gradient: 'from-indigo-500 to-blue-600',
    },
    {
        key: 'ozetler',
        href: '/teacher/ozetler',
        title: 'Özetler & İçerik',
        description: 'Konu özetlerini ve ders notlarını sınıfta sunun.',
        icon: LayoutTemplate,
        gradient: 'from-rose-500 to-pink-600',
    },
    {
        key: 'yazilacaklar',
        href: '/teacher/smartboard/yazilacaklar',
        title: 'Kavram Panosu',
        description: 'Kavramları ve ders notlarını sütunlara ayırın.',
        icon: Columns,
        gradient: 'from-amber-500 to-orange-600',
    },
    {
        key: 'sanal_tahta',
        href: '/teacher/smartboard/sanal-tahta',
        title: 'Sanal Tahta',
        description: 'Ders anlatımı için dijital beyaz tahta aracı.',
        icon: Lightbulb,
        gradient: 'from-sky-500 to-indigo-600',
    },
    {
        key: 'anlik_geri_bildirim',
        href: '/teacher/smartboard/anlik-geri-bildirim',
        title: 'Anlık Geri Bildirim',
        description: 'Sınıfın nabzını ölçmek için hızlı oylama başlatın.',
        icon: Zap,
        gradient: 'from-slate-600 to-slate-800',
    },
    {
        key: 'carkifelek',
        href: '/teacher/smartboard/carkifelek',
        title: 'Öğrenci Seçim Çarkı',
        description: 'Sanal öğrenci havuzundan rastgele seçim yapın.',
        icon: Trophy,
        gradient: 'from-amber-400 to-orange-500',
    },
];

const ALL_TOOLS: SmartboardToolCard[] = [...COMPETITIONS, ...PRESENTATIONS];
const RECENT_STORAGE_KEY = 'dindersi_smartboard_recent_v1';
const RECENT_LIMIT = 6;

function readRecentToolKeys(): string[] {
    if (typeof window === 'undefined') return [];
    try {
        const raw = window.localStorage.getItem(RECENT_STORAGE_KEY);
        if (!raw) return [];
        const parsed = JSON.parse(raw);
        if (!Array.isArray(parsed)) return [];
        return parsed
            .filter((value): value is string => typeof value === 'string')
            .filter(key => ALL_TOOLS.some(tool => tool.key === key))
            .slice(0, RECENT_LIMIT);
    } catch {
        return [];
    }
}

function SmartboardCard({
    card,
    onOpen,
}: {
    card: SmartboardToolCard;
    onOpen?: () => void;
}) {
    const Icon = card.icon;
    return (
        <Link
            href={card.href}
            onClick={onOpen}
            className="group relative flex touch-manipulation flex-col overflow-hidden rounded-3xl border border-slate-200/80 bg-white p-4 shadow-[0_10px_28px_-20px_rgba(15,23,42,0.4)] transition-all duration-200 hover:-translate-y-1 hover:border-indigo-200 hover:shadow-[0_22px_45px_-22px_rgba(79,70,229,0.45)] active:translate-y-0 active:scale-[0.98] focus-visible:outline-none focus-visible:ring-4 focus-visible:ring-amber-400 sm:p-5"
        >
            {/* Renkli üst aksan */}
            <span
                aria-hidden
                className={cn('absolute inset-x-0 top-0 h-1.5 bg-gradient-to-r', card.gradient)}
            />

            <div className="flex items-start justify-between gap-3">
                <span
                    className={cn(
                        'flex h-12 w-12 shrink-0 items-center justify-center rounded-2xl bg-gradient-to-br text-white shadow-lg ring-1 ring-white/25 transition-transform duration-200 group-hover:scale-105',
                        card.gradient
                    )}
                >
                    <Icon className="h-6 w-6" />
                </span>
                <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl border border-slate-200 bg-slate-50 text-slate-400 transition-colors group-hover:border-slate-900 group-hover:bg-slate-900 group-hover:text-white">
                    <ArrowRight className="h-4 w-4 transition-transform group-hover:translate-x-0.5" />
                </span>
            </div>

            <div className="mt-4">
                <h3 className="font-headline text-base font-black leading-snug tracking-tight text-slate-900 transition-colors group-hover:text-indigo-700 sm:text-lg">
                    {card.title}
                </h3>
                <p className="mt-1 line-clamp-2 text-xs font-medium leading-relaxed text-slate-600 sm:text-sm">
                    {card.description}
                </p>
            </div>
        </Link>
    );
}

export default function SmartboardPage() {
    const [isSyncing, setIsSyncing] = useState(false);
    const [query, setQuery] = useState('');
    const [category, setCategory] = useState<ToolCategory>('all');
    const [boardMode, setBoardModeState] = useState(false);
    const [isFullscreen, setIsFullscreen] = useState(false);
    const [recentKeys, setRecentKeys] = useState<string[]>([]);
    const searchRef = useRef<HTMLInputElement>(null);
    const { toast } = useToast();

    useEffect(() => {
        setBoardModeState(isBoardModeEnabled());
        setRecentKeys(readRecentToolKeys());

        const sync = () => setIsFullscreen(!!document.fullscreenElement);
        sync();
        document.addEventListener('fullscreenchange', sync);

        const onKey = (e: KeyboardEvent) => {
            const target = e.target as HTMLElement | null;
            const typing =
                !!target &&
                (target.tagName === 'INPUT' || target.tagName === 'TEXTAREA' || target.isContentEditable);
            if (e.key === '/' && !typing) {
                e.preventDefault();
                searchRef.current?.focus();
            }
            if (e.key === 'Escape' && document.activeElement === searchRef.current) {
                searchRef.current?.blur();
            }
        };
        window.addEventListener('keydown', onKey);

        return () => {
            document.removeEventListener('fullscreenchange', sync);
            window.removeEventListener('keydown', onKey);
        };
    }, []);

    const toggleBoardMode = () => {
        const next = !boardMode;
        setBoardModeState(next);
        setBoardMode(next);
    };

    const recordRecentTool = (key: string) => {
        setRecentKeys((prev) => {
            const next = [key, ...prev.filter((item) => item !== key)].slice(0, RECENT_LIMIT);
            try {
                window.localStorage.setItem(RECENT_STORAGE_KEY, JSON.stringify(next));
            } catch {}
            return next;
        });
    };

    const clearRecentTools = () => {
        setRecentKeys([]);
        try {
            window.localStorage.removeItem(RECENT_STORAGE_KEY);
        } catch {}
    };

    const toggleFullscreen = async () => {
        try {
            if (document.fullscreenElement) await document.exitFullscreen();
            else await document.documentElement.requestFullscreen();
        } catch {}
    };

    const handleSyncToFiles = async () => {
        setIsSyncing(true);
        try {
            const res = await syncSmartboardDataToFilesAction();
            if (res.success) {
                toast({
                    title: 'Veriler Dosyalara Aktarıldı',
                    description: `${res.studentCount || 0} sanal öğrenci ve sınıflar önbelleğe kaydedildi.`,
                });
            } else {
                toast({
                    title: 'Senkronizasyon Hatası',
                    description: res.error || 'Bilinmeyen bir hata oluştu.',
                    variant: 'destructive',
                });
            }
        } catch (e: unknown) {
            toast({
                title: 'Hata',
                description: e instanceof Error ? e.message : 'İşlem sırasında hata oluştu.',
                variant: 'destructive',
            });
        } finally {
            setIsSyncing(false);
        }
    };

    const q = query.trim().toLocaleLowerCase('tr-TR');
    const matches = (card: SmartboardToolCard) =>
        !q || `${card.title} ${card.description}`.toLocaleLowerCase('tr-TR').includes(q);
    const filteredCompetitions = category === 'presentations' ? [] : COMPETITIONS.filter(matches);
    const filteredPresentations = category === 'competitions' ? [] : PRESENTATIONS.filter(matches);
    const hasActiveFilter = q.length > 0 || category !== 'all';
    const hasNoResult = hasActiveFilter && filteredCompetitions.length === 0 && filteredPresentations.length === 0;
    const filteredResultCount = filteredCompetitions.length + filteredPresentations.length;
    const recentTools = q
        ? []
        : recentKeys
              .map((key) => ALL_TOOLS.find((tool) => tool.key === key))
              .filter((tool): tool is SmartboardToolCard => Boolean(tool))
              .filter((tool) => {
                  if (category === 'all') return true;
                  if (category === 'competitions') return COMPETITIONS.some((item) => item.key === tool.key);
                  return PRESENTATIONS.some((item) => item.key === tool.key);
              });

    const categoryOptions: { key: ToolCategory; label: string; count: number; icon: React.ElementType }[] = [
        { key: 'all', label: 'Tümü', count: ALL_TOOLS.length, icon: Sparkles },
        { key: 'competitions', label: 'Yarışma Modları', count: COMPETITIONS.length, icon: Trophy },
        { key: 'presentations', label: 'Sunum & Tahta', count: PRESENTATIONS.length, icon: MonitorPlay },
    ];

    const clearAllFilters = () => {
        setQuery('');
        setCategory('all');
    };

    return (
        <TeacherShell
            title="Akıllı Tahta Merkezi"
            subtitle="Sınıf içi yarışmalar, sunumlar ve tahta araçları"
            badge="Sınıf İçi"
            icon={<MonitorPlay className="h-5 w-5" />}
            maxWidthClass="max-w-[1700px]"
            rightActions={
                <Link
                    href="/teacher/smartboard/leaderboard"
                    className="inline-flex h-11 items-center gap-1.5 rounded-xl border-2 border-amber-500/70 border-b-[3px] border-b-amber-600 bg-gradient-to-r from-amber-300 to-orange-400 px-4 text-xs font-black text-amber-950 shadow-md shadow-amber-500/25 transition-all hover:-translate-y-0.5 hover:brightness-105 active:translate-y-0 active:scale-[0.98] touch-manipulation focus-visible:outline-none focus-visible:ring-4 focus-visible:ring-amber-400"
                >
                    <Trophy className="h-4 w-4" />
                    <span>Sanal Liderlik</span>
                </Link>
            }
        >
            <div className="space-y-7">
                {/* Premium tanıtım / özet alanı */}
                <section className="relative overflow-hidden rounded-3xl bg-gradient-to-br from-indigo-950 via-indigo-800 to-fuchsia-900 p-5 text-white shadow-[0_26px_60px_-24px_rgba(79,70,229,0.65)] ring-1 ring-white/10 sm:p-6 lg:p-7">
                    <div aria-hidden className="pointer-events-none absolute -top-24 -right-16 h-64 w-64 rounded-full bg-fuchsia-500/35 blur-3xl" />
                    <div aria-hidden className="pointer-events-none absolute -bottom-28 -left-10 h-64 w-64 rounded-full bg-cyan-400/25 blur-3xl" />
                    <div aria-hidden className="pointer-events-none absolute top-1/3 left-1/2 h-48 w-48 rounded-full bg-amber-300/20 blur-3xl" />
                    <div aria-hidden className="pointer-events-none absolute inset-x-0 top-0 h-px bg-gradient-to-r from-transparent via-amber-200/70 to-transparent" />

                    <div className="relative z-10 flex flex-wrap items-start justify-between gap-4">
                        <div className="min-w-0 max-w-2xl">
                            <span className="inline-flex items-center gap-1.5 rounded-full border border-white/15 bg-white/10 px-3 py-1 text-[11px] font-extrabold uppercase tracking-wider text-amber-200">
                                <Sparkles className="h-3.5 w-3.5" /> Sınıf İçi Etkileşim
                            </span>
                            <h2 className="mt-3 font-headline text-2xl font-black tracking-tight sm:text-3xl xl:text-4xl">
                                Dersi tahtada canlandırın
                            </h2>
                            <p className="mt-1.5 text-sm font-medium text-indigo-100/85 sm:text-base">
                                Yarışma modları ve sunum araçlarıyla tek dokunuşta derse başlayın.
                            </p>

                            <div className="mt-4 flex flex-wrap gap-2">
                                <span className="inline-flex items-center gap-1.5 rounded-full border border-white/10 bg-white/10 px-3 py-1.5 text-xs font-bold text-white/90">
                                    <Trophy className="h-3.5 w-3.5 text-amber-300" /> {COMPETITIONS.length} yarışma modu
                                </span>
                                <span className="inline-flex items-center gap-1.5 rounded-full border border-white/10 bg-white/10 px-3 py-1.5 text-xs font-bold text-white/90">
                                    <MonitorPlay className="h-3.5 w-3.5 text-cyan-300" /> {PRESENTATIONS.length} sunum aracı
                                </span>
                                <span className="inline-flex items-center gap-1.5 rounded-full border border-white/10 bg-white/10 px-3 py-1.5 text-xs font-bold text-white/90">
                                    <Sparkles className="h-3.5 w-3.5 text-fuchsia-300" /> Dokunmatik uyumlu
                                </span>
                            </div>
                        </div>

                        <div className="flex flex-wrap items-center gap-2.5">
                            <button
                                type="button"
                                onClick={toggleBoardMode}
                                title="Akıllı Tahta Modu: yazıları büyütür ve animasyonları azaltır"
                                aria-label="Akıllı Tahta Modu"
                                aria-pressed={boardMode}
                                className={cn(
                                    'inline-flex h-14 touch-manipulation items-center gap-2 rounded-2xl border-2 border-b-[3px] px-4 text-sm font-extrabold transition-all active:translate-y-[1px]',
                                    boardMode
                                        ? 'border-amber-500/70 border-b-amber-600 bg-gradient-to-b from-amber-300 to-amber-400 text-amber-950 shadow-lg shadow-amber-500/25'
                                        : 'border-white/15 border-b-white/25 bg-white/10 text-white hover:bg-white/20',
                                    'focus-visible:outline-none focus-visible:ring-4 focus-visible:ring-amber-400'
                                )}
                            >
                                <Monitor className="h-5 w-5" />
                                <span className="hidden sm:inline">Tahta Modu</span>
                            </button>

                            <button
                                type="button"
                                onClick={toggleFullscreen}
                                aria-label={isFullscreen ? 'Tam ekrandan çık' : 'Tam ekran yap'}
                                title={isFullscreen ? 'Tam Ekrandan Çık' : 'Tam Ekran (Akıllı Tahta)'}
                                className="inline-flex h-14 w-14 touch-manipulation items-center justify-center rounded-2xl border border-white/15 bg-white/10 text-white transition-all hover:bg-white/20 active:scale-95 focus-visible:outline-none focus-visible:ring-4 focus-visible:ring-amber-400"
                            >
                                {isFullscreen ? <Minimize2 className="h-6 w-6" /> : <Maximize2 className="h-6 w-6" />}
                            </button>
                        </div>
                    </div>

                    <div className="relative z-10 mt-5 max-w-xl">
                        <Search className="pointer-events-none absolute left-4 top-1/2 h-5 w-5 -translate-y-1/2 text-indigo-400" />
                        <input
                            ref={searchRef}
                            value={query}
                            onChange={(e) => setQuery(e.target.value)}
                            placeholder="Yarışma veya araç ara"
                            aria-label="Yarışma veya araç ara"
                            className="h-14 w-full rounded-2xl border-2 border-white/60 bg-white/95 pl-12 pr-12 text-base font-medium text-slate-900 shadow-inner placeholder:text-slate-400 transition-colors focus:border-amber-300 focus-visible:outline-none focus-visible:ring-4 focus-visible:ring-amber-400"
                        />
                        {query ? (
                            <button
                                type="button"
                                onClick={() => setQuery('')}
                                aria-label="Aramayı temizle"
                                className="absolute right-1 top-1 flex h-11 w-11 touch-manipulation items-center justify-center rounded-xl text-slate-500 transition-colors hover:bg-slate-100 hover:text-slate-800"
                            >
                                <X className="h-5 w-5" />
                            </button>
                        ) : (
                            <kbd className="pointer-events-none absolute right-3 top-1/2 hidden -translate-y-1/2 rounded-lg border border-slate-200 bg-slate-50 px-2 py-1 text-xs font-bold text-slate-400 sm:block">
                                /
                            </kbd>
                        )}
                    </div>
                </section>

                {/* Kategori filtreleri */}
                <section className="flex flex-wrap items-center justify-between gap-2">
                    <div
                        className="flex flex-wrap items-center gap-1 rounded-2xl border border-slate-200 bg-white/85 p-1.5 shadow-sm backdrop-blur"
                        role="group"
                        aria-label="Araç kategorisi"
                    >
                        {categoryOptions.map((option) => {
                            const Icon = option.icon;
                            const active = category === option.key;
                            return (
                                <button
                                    key={option.key}
                                    type="button"
                                    onClick={() => setCategory(option.key)}
                                    aria-pressed={active}
                                    className={cn(
                                        'inline-flex h-10 touch-manipulation items-center gap-1.5 rounded-xl px-3 text-xs font-black transition-all active:scale-[0.98] focus-visible:outline-none focus-visible:ring-4 focus-visible:ring-amber-400',
                                        active
                                            ? 'bg-gradient-to-r from-indigo-600 to-fuchsia-600 text-white shadow-md shadow-indigo-500/25'
                                            : 'text-slate-600 hover:bg-slate-100 hover:text-slate-900'
                                    )}
                                >
                                    <Icon className={cn('h-4 w-4', active ? 'text-amber-200' : 'text-slate-400')} />
                                    {option.label}
                                    <span
                                        className={cn(
                                            'rounded-md px-1.5 py-0.5 text-[10px] font-black tabular-nums',
                                            active ? 'bg-white/20 text-white' : 'bg-slate-100 text-slate-600'
                                        )}
                                    >
                                        {option.count}
                                    </span>
                                </button>
                            );
                        })}
                    </div>
                    <span className="px-1 text-xs font-bold text-slate-500">
                        {q
                            ? `“${query.trim()}” için ${filteredResultCount} sonuç`
                            : `${filteredResultCount} araç görüntüleniyor`}
                    </span>
                </section>

                {/* Son kullanılan araçlar */}
                {recentTools.length > 0 && (
                    <section className="rounded-3xl border border-slate-200/80 bg-white/85 p-4 shadow-[0_18px_45px_-30px_rgba(79,70,229,0.45)] backdrop-blur-sm sm:p-5">
                        <div className="flex flex-wrap items-center justify-between gap-2">
                            <div className="flex items-center gap-2.5">
                                <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-2xl bg-gradient-to-br from-slate-700 to-slate-900 text-white shadow-md">
                                    <History className="h-5 w-5" />
                                </span>
                                <div>
                                    <h2 className="font-headline text-base font-black tracking-tight text-slate-900 sm:text-lg">
                                        Son Kullanılanlar
                                    </h2>
                                    <p className="text-xs font-medium text-slate-500">
                                        Kaldığın yerden hızlıca devam et
                                    </p>
                                </div>
                            </div>
                            <button
                                type="button"
                                onClick={clearRecentTools}
                                title="Son kullanılanlar listesini temizle"
                                className="inline-flex h-9 touch-manipulation items-center gap-1.5 rounded-xl border border-slate-200 bg-white px-3 text-[11px] font-black text-slate-600 transition-all hover:border-rose-200 hover:bg-rose-50 hover:text-rose-700 active:scale-95 focus-visible:outline-none focus-visible:ring-4 focus-visible:ring-amber-400"
                            >
                                <Trash2 className="h-3.5 w-3.5" />
                                Temizle
                            </button>
                        </div>
                        <div className="mt-3 grid grid-cols-1 gap-2 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-6">
                            {recentTools.map((card) => {
                                const Icon = card.icon;
                                return (
                                    <Link
                                        key={card.key}
                                        href={card.href}
                                        onClick={() => recordRecentTool(card.key)}
                                        className="group flex min-h-[56px] touch-manipulation items-center gap-2.5 rounded-2xl border border-slate-200 bg-white px-3 py-2.5 transition-all hover:-translate-y-0.5 hover:border-indigo-200 hover:shadow-[0_14px_30px_-22px_rgba(79,70,229,0.55)] active:translate-y-0 active:scale-[0.98] focus-visible:outline-none focus-visible:ring-4 focus-visible:ring-amber-400"
                                    >
                                        <span
                                            className={cn(
                                                'flex h-9 w-9 shrink-0 items-center justify-center rounded-xl bg-gradient-to-br text-white shadow-sm',
                                                card.gradient
                                            )}
                                        >
                                            <Icon className="h-4 w-4" />
                                        </span>
                                        <span className="min-w-0 flex-1">
                                            <span className="block truncate text-xs font-black text-slate-900 transition-colors group-hover:text-indigo-700">
                                                {card.title}
                                            </span>
                                            <span className="block truncate text-[10px] font-medium text-slate-500">
                                                {card.description}
                                            </span>
                                        </span>
                                        <ArrowRight className="h-3.5 w-3.5 shrink-0 text-slate-300 transition-all group-hover:translate-x-0.5 group-hover:text-indigo-600" />
                                    </Link>
                                );
                            })}
                        </div>
                    </section>
                )}

                {hasNoResult ? (
                    <div className="rounded-3xl border-2 border-dashed border-slate-200 bg-white/75 px-6 py-14 text-center">
                        <div className="mx-auto mb-4 flex h-16 w-16 items-center justify-center rounded-2xl bg-slate-100 text-slate-400">
                            <Search className="h-7 w-7" />
                        </div>
                        <p className="font-headline text-lg font-bold text-slate-700">Araç bulunamadı</p>
                        <p className="mt-1 text-sm text-slate-500">
                            {q
                                ? `“${query.trim()}” için sonuç yok. Farklı bir kelime deneyin.`
                                : 'Bu kategoride kullanılabilir araç yok.'}
                        </p>
                        <button
                            type="button"
                            onClick={clearAllFilters}
                            className="mt-4 inline-flex h-10 touch-manipulation items-center gap-1.5 rounded-xl border border-indigo-200 bg-indigo-50 px-4 text-xs font-black text-indigo-700 transition-all hover:bg-indigo-100 active:scale-95 focus-visible:outline-none focus-visible:ring-4 focus-visible:ring-amber-400"
                        >
                            <X className="h-3.5 w-3.5" />
                            Filtreleri Temizle
                        </button>
                    </div>
                ) : (
                    <>
                        {filteredCompetitions.length > 0 && (
                            <section className="space-y-3.5">
                                <div className="flex flex-wrap items-center justify-between gap-2 px-1">
                                    <div className="flex items-center gap-3">
                                        <div className="flex h-10 w-10 items-center justify-center rounded-2xl bg-gradient-to-br from-indigo-500 to-fuchsia-600 text-white shadow-md shadow-indigo-500/25">
                                            <Trophy className="h-5 w-5" />
                                        </div>
                                        <div>
                                            <h2 className="font-headline text-lg font-black tracking-tight text-slate-900 sm:text-xl">
                                                Yarışma Modları
                                            </h2>
                                            <p className="text-xs font-medium text-slate-500">
                                                Öğrencileri yarıştıracak interaktif modlar
                                            </p>
                                        </div>
                                    </div>
                                    <span className="rounded-full border border-indigo-200 bg-indigo-50 px-3 py-1 text-xs font-extrabold text-indigo-700">
                                        {filteredCompetitions.length} mod
                                    </span>
                                </div>
                                <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4">
                                    {filteredCompetitions.map((card) => (
                                        <SmartboardCard
                                            key={card.key}
                                            card={card}
                                            onOpen={() => recordRecentTool(card.key)}
                                        />
                                    ))}
                                </div>
                            </section>
                        )}

                        {filteredPresentations.length > 0 && (
                            <section className="space-y-3.5">
                                <div className="flex flex-wrap items-center justify-between gap-2 px-1">
                                    <div className="flex items-center gap-3">
                                        <div className="flex h-10 w-10 items-center justify-center rounded-2xl bg-gradient-to-br from-rose-500 to-amber-500 text-white shadow-md shadow-rose-500/25">
                                            <MonitorPlay className="h-5 w-5" />
                                        </div>
                                        <div>
                                            <h2 className="font-headline text-lg font-black tracking-tight text-slate-900 sm:text-xl">
                                                Sunumlar &amp; Tahta Araçları
                                            </h2>
                                            <p className="text-xs font-medium text-slate-500">
                                                Anlatımı destekleyen sunum ve etkileşim araçları
                                            </p>
                                        </div>
                                    </div>
                                    <span className="rounded-full border border-rose-200 bg-rose-50 px-3 py-1 text-xs font-extrabold text-rose-700">
                                        {filteredPresentations.length} araç
                                    </span>
                                </div>
                                <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4">
                                    {filteredPresentations.map((card) => (
                                        <SmartboardCard
                                            key={card.key}
                                            card={card}
                                            onOpen={() => recordRecentTool(card.key)}
                                        />
                                    ))}
                                </div>
                            </section>
                        )}
                    </>
                )}

                {/* Yönetim & Senkronizasyon */}
                <section className="rounded-3xl border border-slate-200/80 bg-white/85 p-4 shadow-[0_18px_45px_-30px_rgba(79,70,229,0.45)] backdrop-blur-sm sm:p-5">
                    <div className="flex flex-wrap items-center justify-between gap-4">
                        <div className="flex min-w-0 items-center gap-3">
                            <div className="flex h-11 w-11 shrink-0 items-center justify-center rounded-2xl bg-gradient-to-br from-slate-700 to-slate-900 text-white shadow-md">
                                <Settings className="h-5 w-5" />
                            </div>
                            <div className="min-w-0">
                                <h2 className="font-headline text-lg font-black tracking-tight text-slate-900">
                                    Yönetim &amp; Senkronizasyon
                                </h2>
                                <p className="text-xs font-medium text-slate-500 sm:text-sm">
                                    Sanal öğrencileri yönetin, oyun ayarlarını düzenleyin ve verileri dosyaya aktarın.
                                </p>
                            </div>
                        </div>

                        <div className="flex flex-wrap items-center gap-2.5">
                            <Link
                                href="/teacher/guest-students"
                                className="inline-flex min-h-[48px] touch-manipulation items-center gap-2 rounded-2xl border border-slate-200 bg-white px-4 text-sm font-bold text-slate-700 shadow-sm transition-all hover:-translate-y-0.5 hover:border-indigo-300 hover:text-indigo-700 hover:shadow-md active:translate-y-0 active:scale-[0.98] focus-visible:outline-none focus-visible:ring-4 focus-visible:ring-amber-400"
                            >
                                <UserCog className="h-4 w-4 text-indigo-600" />
                                Sanal Öğrenciler
                            </Link>
                            <Link
                                href="/teacher/game-settings"
                                className="inline-flex min-h-[48px] touch-manipulation items-center gap-2 rounded-2xl border border-slate-200 bg-white px-4 text-sm font-bold text-slate-700 shadow-sm transition-all hover:-translate-y-0.5 hover:border-fuchsia-300 hover:text-fuchsia-700 hover:shadow-md active:translate-y-0 active:scale-[0.98] focus-visible:outline-none focus-visible:ring-4 focus-visible:ring-amber-400"
                            >
                                <Settings className="h-4 w-4 text-fuchsia-600" />
                                Oyun Ayarları
                            </Link>
                            <button
                                type="button"
                                onClick={handleSyncToFiles}
                                disabled={isSyncing}
                                className="inline-flex min-h-[48px] touch-manipulation items-center gap-2 rounded-2xl bg-gradient-to-r from-indigo-600 to-fuchsia-600 px-4 text-sm font-extrabold text-white shadow-lg shadow-indigo-500/25 transition-all hover:-translate-y-0.5 hover:brightness-110 active:translate-y-0 active:scale-[0.98] disabled:cursor-not-allowed disabled:opacity-60 disabled:hover:translate-y-0 focus-visible:outline-none focus-visible:ring-4 focus-visible:ring-amber-400"
                            >
                                {isSyncing ? (
                                    <Loader2 className="h-4 w-4 animate-spin" />
                                ) : (
                                    <Database className="h-4 w-4" />
                                )}
                                {isSyncing ? 'Aktarılıyor...' : 'Sanal Öğrencileri Dosyaya Eşitle'}
                            </button>
                        </div>
                    </div>
                </section>
            </div>
        </TeacherShell>
    );
}
