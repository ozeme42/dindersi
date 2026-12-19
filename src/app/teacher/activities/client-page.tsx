"use client";

import React, { useState, useMemo, useEffect, useRef } from 'react';
import Link from 'next/link';
import { useSearchParams } from 'next/navigation';
import {
  Search, Crosshair, Shuffle, Lightbulb, Puzzle, Skull, Layers, MousePointerClick, Trophy, Pencil,
  BookOpen, Coins, Wind, Star, Milestone, Lock, Target, Grid3x3, Swords, Castle, Users,
  ChevronRight, ChevronLeft, Sparkles, X, FolderOpen, Flame, Home, Bomb,
  Monitor, Maximize2, Minimize2, Gamepad2, Globe, ArrowRight, GraduationCap, ChevronDown,
} from 'lucide-react';
import type { EnrichedClass } from './actions';
import { cn } from '@/lib/utils';
import { WordwallTab } from '@/components/wordwall';
import { isBoardModeEnabled, setBoardMode } from '@/lib/board-mode';
import { sortCoursesByPriority } from '@/lib/course-order';

export interface ActivityGame {
  href: string;
  label: string;
  icon: React.ComponentType<{ className?: string }>;
  color: string;
  badge?: string;
  isTeam?: boolean;
  description: string;
}
export interface FlatTopicItem {
  classId: string; className: string; grade: string; courseId: string; courseTitle: string;
  unitId: string; unitTitle: string; topicId: string; topicTitle: string;
}
type Selection = { classId?: string; courseId?: string; unitId?: string; topicId?: string };

const RED = 'from-red-500 to-rose-700', PURPLE = 'from-purple-500 to-indigo-700', AMBER = 'from-amber-600 to-orange-700',
  PINK = 'from-pink-500 to-fuchsia-700', GREEN = 'from-emerald-600 to-teal-800', ORANGE = 'from-orange-500 to-red-700',
  CYAN = 'from-cyan-600 to-blue-700', BLUE = 'from-blue-500 to-indigo-800', SLATE = 'from-slate-600 to-slate-800';

// [adres, ad, simge, renk, açıklama, takım oyunu, rozet]
const GAMES: [string, string, ActivityGame['icon'], string, string, boolean?, string?][] = [
  ['saatli-bomba', 'Saatli Bomba', Bomb, RED, 'Doğru kabloyu kes, bombayı patlamadan imha et', true, 'Yeni'],
  ['milyoner-yarismasi', 'Kim 1000 Puan İster?', Trophy, PURPLE, 'Klasik bilgi yarışması formatı', false, 'Popüler'],
  ['yazi-tura', 'Gol Kralı (Yazı Tura)', Coins, AMBER, 'Şans ve bilgi mücadelesi', false, 'Yeni'],
  ['carkifelek', 'Çarkıfelek', Star, PINK, 'Çarkı çevir, puanları topla', true, 'Yeni'],
  ['kavram-yarismasi', 'Kavram Yarışması', Sparkles, PINK, 'Gruplar arası kavram düellosu', true],
  ['kutu-ac', 'Kutu Aç', FolderOpen, BLUE, 'Şanslı kutuyu seç, soruyu yanıtla', true],
  ['siber-sifre-kirici', 'Siber Şifre Kırıcı', Lock, GREEN, 'Gizli şifreyi çöz', false, 'Yeni'],
  ['fetih-oyunu', 'Fetih Oyunu', Castle, ORANGE, 'Bölgeleri fethet, kaleyi ele geçir', true, 'Yeni'],
  ['tirmanma-yarisi', 'Tırmanma Yarışı', Swords, GREEN, 'Zirveye ilk ulaşan takım kazanır', true, 'Yeni'],
  ['tornado', 'Tornado', Wind, CYAN, 'Hızlı tempolu soru fırtınası', true],
  ['anagram-duvari', 'Anagram Duvarı', Grid3x3, PURPLE, 'Harfleri çöz, duvarı aş', true, 'Yeni'],
  ['kelime-avi', 'Kelime Avı', Search, GREEN, 'Tablodaki gizli kavramları bul'],
  ['kavram-avi', 'Kavram Avı', Crosshair, CYAN, 'Uçan doğru kavramları hedef al'],
  ['eslestirme', 'Eşleştirme', Puzzle, BLUE, 'Kavramları tanımlarla eşleştir'],
  ['cumle-olusturma', 'Cümle Ustası', Shuffle, ORANGE, 'Karışık sözcüklerden cümle kur'],
  ['adam-asmaca', 'Adam Asmaca', Skull, RED, 'Kelimeleri tahmin et'],
  ['hafiza-kartlari', 'Hafıza Kartları', Layers, GREEN, 'Aynı kavram çiftlerini bul ve eşleştir'],
  ['hedefi-vur', 'Hedefi Vur', MousePointerClick, RED, 'Doğru şıkka isabetli atış yap'],
  ['bil-bakalim', 'Bil Bakalım', Lightbulb, AMBER, 'İpuçlarından kavramı çıkar'],
  ['dogru-yanlis-zinciri', 'Seri', Flame, AMBER, 'Kesintisiz doğru cevap serisi yakala', false, 'Yeni'],
  ['dogru-yol-kosucusu', 'Doğru Kapı', Milestone, BLUE, 'Doğru kapıyı seç, engelleri aş'],
  ['balon-avcisi', 'Balon Avcısı', Target, CYAN, 'Doğru balonları patlat'],
  ['acik-uclu-cevapla', 'Açık Uçlu', Pencil, SLATE, 'Klasik açık uçlu değerlendirme'],
  ['ilim-hazinesi', 'İlim Hazinesi', BookOpen, PURPLE, 'Bilgi sandığını aç'],
  ['labirent', 'Labirent', Puzzle, SLATE, 'Soruları bilerek labirenti tamamla'],
];

const COLORS = [
  'bg-gradient-to-br from-sky-500 to-cyan-600',
  'bg-gradient-to-br from-emerald-500 to-teal-600',
  'bg-gradient-to-br from-violet-500 to-purple-600',
  'bg-gradient-to-br from-orange-500 to-amber-600',
  'bg-gradient-to-br from-rose-500 to-pink-600',
  'bg-gradient-to-br from-teal-500 to-emerald-600',
];

const RESULT_COLORS = [
  { bar: 'from-sky-400 to-cyan-500', dot: 'bg-sky-500', border: 'hover:border-sky-300 hover:shadow-[0_20px_40px_-20px_rgba(14,165,233,0.55)]' },
  { bar: 'from-emerald-400 to-teal-500', dot: 'bg-emerald-500', border: 'hover:border-emerald-300 hover:shadow-[0_20px_40px_-20px_rgba(16,185,129,0.55)]' },
  { bar: 'from-violet-400 to-purple-500', dot: 'bg-violet-500', border: 'hover:border-violet-300 hover:shadow-[0_20px_40px_-20px_rgba(139,92,246,0.55)]' },
  { bar: 'from-orange-400 to-amber-400', dot: 'bg-orange-500', border: 'hover:border-orange-300 hover:shadow-[0_20px_40px_-20px_rgba(249,115,22,0.55)]' },
  { bar: 'from-rose-400 to-pink-500', dot: 'bg-rose-500', border: 'hover:border-rose-300 hover:shadow-[0_20px_40px_-20px_rgba(244,63,94,0.55)]' },
  { bar: 'from-teal-400 to-emerald-500', dot: 'bg-teal-500', border: 'hover:border-teal-300 hover:shadow-[0_20px_40px_-20px_rgba(20,184,166,0.55)]' },
];

const FOCUS = 'outline-none focus-visible:ring-4 focus-visible:ring-amber-400';
const CHIP = cn(
  'touch-manipulation rounded-2xl px-5 py-2 text-base font-bold transition-all duration-200 active:scale-[0.98] min-h-[56px]',
  FOCUS
);
const IDLE = 'bg-white text-slate-700 ring-1 ring-slate-200 hover:-translate-y-0.5 hover:shadow-md hover:ring-indigo-300';
const lower = (s: string) => s.toLocaleLowerCase('tr-TR');

export function ActivitiesClientPage({ data }: { data: EnrichedClass[] }) {
  const searchParams = useSearchParams();

  const flat = useMemo<FlatTopicItem[]>(() => data.flatMap((c) =>
    (c.courses || []).flatMap((crs) => (crs.units || []).flatMap((u) => (u.topics || []).map((t) => ({
      classId: c.id, className: c.name, grade: c.name.replace(/\D/g, ''),
      courseId: crs.id, courseTitle: crs.title, unitId: u.id, unitTitle: u.title,
      topicId: t.id, topicTitle: t.title,
    }))))), [data]);

  // Adresteki eksik bilgileri (ör. yalnızca topicId) müfredattan tamamlar.
  const fromUrl = (): Selection => {
    const get = (k: string) => searchParams.get(k) || undefined;
    const [classId, courseId, unitId, topicId] = ['classId', 'courseId', 'unitId', 'topicId'].map(get);
    const m = flat.find((t) => t.topicId === topicId)
      || flat.find((t) => t.unitId === unitId)
      || flat.find((t) => t.courseId === courseId);
    return {
      classId: classId || m?.classId,
      courseId: courseId || m?.courseId,
      unitId: unitId || m?.unitId,
      topicId,
    };
  };

  const resolve = (s: Selection) => {
    const cls = data.find((c) => c.id === s.classId) || data[0];
    const course = cls?.courses?.find((c) => c.id === s.courseId) || cls?.courses?.[0];
    const unit = course?.units?.find((u) => u.id === s.unitId) || course?.units?.[0];
    const topic = s.topicId === 'all' ? undefined : unit?.topics?.find((t) => t.id === s.topicId) || unit?.topics?.[0];
    return { cls, course, unit, topic };
  };

  const [selection, setSelection] = useState<Selection>(fromUrl);
  const [tab, setTab] = useState<'games' | 'wordwall'>(searchParams.get('tab') === 'wordwall' ? 'wordwall' : 'games');
  const [query, setQuery] = useState('');
  const [gameQuery, setGameQuery] = useState('');
  const [category, setCategory] = useState<'all' | 'team' | 'solo'>('all');
  const [boardMode, setBoardModeState] = useState(false);
  const [isFullscreen, setIsFullscreen] = useState(false);
  const [openUnitId, setOpenUnitId] = useState<string | null>(null);
  const searchRef = useRef<HTMLInputElement>(null);

  useEffect(() => {
    if (['classId', 'courseId', 'unitId', 'topicId'].some((k) => searchParams.get(k))) setSelection(fromUrl());
  }, [searchParams, flat]);

  // Tahta modu + tam ekran durumu + "/" kısayoluyla aramaya odaklan
  useEffect(() => {
    setBoardModeState(isBoardModeEnabled());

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

  const toggleFullscreen = async () => {
    try {
      if (document.fullscreenElement) await document.exitFullscreen();
      else await document.documentElement.requestFullscreen();
    } catch {}
  };

  const toggleBoardMode = () => {
    const next = !boardMode;
    setBoardModeState(next);
    setBoardMode(next);
  };

  const { cls, course, unit, topic } = resolve(selection);
  const topics = unit?.topics || [];
  const index = topics.findIndex((t) => t.id === topic?.id);

  const params = (r: ReturnType<typeof resolve>) => ({
    classId: r.cls?.id || '',
    courseId: r.course?.id || '',
    unitId: r.unit?.id || '',
    topicId: r.topic?.id || 'all',
    courseName: r.course?.title || '',
    unitName: r.unit?.title || '',
    topicName: r.topic?.title || 'Tüm Konular',
  });

  const writeUrl = (values: Record<string, string>) => {
    const p = new URLSearchParams(window.location.search);
    Object.entries(values).forEach(([k, v]) => p.set(k, v));
    window.history.replaceState(null, '', `?${p}`);
  };

  const choose = (next: Selection) => {
    const r = resolve(next);
    const values = params(r);
    setSelection(values);
    writeUrl({ ...values, tab });
  };

  const switchTab = (next: 'games' | 'wordwall') => {
    setTab(next);
    writeUrl({ tab: next });
  };

  // Üniteler varsayılan olarak kapalıdır; başlığa tıklanınca açılır/kapanır.
  const toggleUnit = (unitId: string) => {
    if (openUnitId === unitId) {
      setOpenUnitId(null);
      return;
    }
    setOpenUnitId(unitId);
    if (unit?.id !== unitId) {
      choose({ classId: cls?.id, courseId: course?.id, unitId });
    }
  };

  const q = lower(query.trim());
  const results = q
    ? flat.filter((i) => lower(`${i.className} ${i.courseTitle} ${i.unitTitle} ${i.topicTitle}`).includes(q))
    : [];

  const gq = lower(gameQuery.trim());
  const games = GAMES.filter(([, label, , , description, team]) =>
    (category === 'all' || (category === 'team') === !!team) && lower(`${label} ${description}`).includes(gq));

  const gameUrl = (slug: string) =>
    unit ? `/oyunlar/${slug}/oyun?${new URLSearchParams({ ...params({ cls, course, unit, topic }), isStatic: 'false' })}` : '#';

  const arrow = cn(
    'flex h-14 w-14 shrink-0 touch-manipulation items-center justify-center rounded-2xl border border-white/15 bg-white/10 text-white transition-all hover:bg-white/20 active:scale-95 disabled:cursor-not-allowed disabled:opacity-30 disabled:hover:bg-white/10',
    FOCUS
  );
  const input = cn(
    'h-14 rounded-2xl border-0 bg-white px-5 text-base font-medium text-slate-900 shadow-sm ring-1 ring-slate-200 transition-shadow placeholder:text-slate-400 sm:text-lg',
    FOCUS
  );

  return (
    <div className="relative min-h-[100dvh] pb-10 text-slate-900">
      {/* Premium renkli zemin */}
      <div aria-hidden className="pointer-events-none fixed inset-0 -z-10 overflow-hidden bg-[#F3F4FB]">
        <div className="absolute -top-32 right-[-6rem] h-[520px] w-[520px] rounded-full bg-fuchsia-300/25 blur-3xl" />
        <div className="absolute top-1/3 left-[-8rem] h-[460px] w-[460px] rounded-full bg-indigo-300/25 blur-3xl" />
        <div className="absolute bottom-[-10rem] left-1/3 h-[480px] w-[480px] rounded-full bg-amber-200/30 blur-3xl" />
      </div>

      <header className="sticky top-0 z-40 overflow-hidden rounded-b-[1.75rem] bg-gradient-to-br from-indigo-950 via-indigo-800 to-fuchsia-900 text-white shadow-[0_22px_50px_-24px_rgba(49,46,129,0.75)] ring-1 ring-white/10">
        {/* Dekoratif ışıklar */}
        <div aria-hidden className="pointer-events-none absolute -top-24 right-10 h-64 w-64 rounded-full bg-fuchsia-500/35 blur-3xl" />
        <div aria-hidden className="pointer-events-none absolute -bottom-28 left-1/4 h-64 w-64 rounded-full bg-cyan-400/25 blur-3xl" />
        <div aria-hidden className="pointer-events-none absolute top-0 left-1/3 h-40 w-40 rounded-full bg-amber-300/20 blur-3xl" />
        <div aria-hidden className="pointer-events-none absolute inset-x-0 top-0 h-px bg-gradient-to-r from-transparent via-amber-200/70 to-transparent" />

        <div className="relative mx-auto flex max-w-[1700px] flex-wrap items-center gap-2.5 px-4 py-3 sm:gap-3 sm:px-6 lg:px-8">
          <Link href="/teacher" className={arrow} aria-label="Öğretmen paneline dön" title="Öğretmen Paneli">
            <Home className="h-6 w-6" />
          </Link>

          <div className="mr-auto flex min-w-0 items-center gap-3">
            <div className="hidden rounded-2xl bg-gradient-to-br from-amber-300 via-orange-400 to-fuchsia-500 p-2.5 text-white shadow-lg shadow-fuchsia-500/30 ring-1 ring-white/30 sm:flex">
              <Gamepad2 className="h-6 w-6" />
            </div>
            <div className="min-w-0">
              <h1 className="font-headline text-2xl font-black tracking-tight leading-tight sm:text-3xl">
                Etkinlik Merkezi
              </h1>
              <p className="max-w-[55vw] truncate text-xs font-medium text-indigo-100/85 sm:text-sm lg:max-w-xl">
                {[cls?.name, course?.title, topic?.title || unit?.title].filter(Boolean).join(' • ') || 'İçerik yok'}
              </p>
            </div>
          </div>

          <button
            type="button"
            className={arrow}
            disabled={index <= 0}
            aria-label="Önceki konu"
            title="Önceki konu"
            onClick={() => choose({ ...selection, ...params({ cls, course, unit, topic: topics[index - 1] }) })}
          >
            <ChevronLeft className="h-7 w-7" />
          </button>
          <button
            type="button"
            className={arrow}
            disabled={index < 0 || index >= topics.length - 1}
            aria-label="Sonraki konu"
            title="Sonraki konu"
            onClick={() => choose({ ...selection, ...params({ cls, course, unit, topic: topics[index + 1] }) })}
          >
            <ChevronRight className="h-7 w-7" />
          </button>

          <button
            type="button"
            onClick={toggleBoardMode}
            title="Akıllı Tahta Modu: yazıları büyütür ve animasyonları azaltır"
            aria-label="Akıllı Tahta Modu"
            aria-pressed={boardMode}
            className={cn(
              'inline-flex h-14 touch-manipulation items-center gap-2 rounded-2xl border-2 border-b-[3px] px-3.5 text-xs font-extrabold transition-all active:translate-y-[1px] sm:px-4 sm:text-sm',
              boardMode
                ? 'border-amber-500/70 border-b-amber-600 bg-gradient-to-b from-amber-300 to-amber-400 text-amber-950 shadow-lg shadow-amber-500/25'
                : 'border-white/15 border-b-white/25 bg-white/10 text-white hover:bg-white/20',
              FOCUS
            )}
          >
            <Monitor className="h-5 w-5" />
            <span className="hidden sm:inline">Tahta Modu</span>
          </button>

          <button
            type="button"
            onClick={toggleFullscreen}
            className={arrow}
            aria-label={isFullscreen ? 'Tam ekrandan çık' : 'Tam ekran yap'}
            title={isFullscreen ? 'Tam Ekrandan Çık' : 'Tam Ekran (Akıllı Tahta)'}
          >
            {isFullscreen ? <Minimize2 className="h-6 w-6" /> : <Maximize2 className="h-6 w-6" />}
          </button>

          <div className="relative order-last w-full lg:order-none lg:w-[300px] xl:w-[360px]">
            <Search className="pointer-events-none absolute left-4 top-1/2 h-5 w-5 -translate-y-1/2 text-indigo-400" />
            <input
              ref={searchRef}
              value={query}
              onChange={(e) => setQuery(e.target.value)}
              placeholder="Konu ara"
              aria-label="Konu ara"
              className={cn(
                'h-14 w-full rounded-2xl border-2 border-white/60 bg-white/95 pl-12 pr-12 text-base font-medium text-slate-900 shadow-inner placeholder:text-slate-400 transition-colors focus:border-amber-300 sm:text-lg',
                FOCUS
              )}
            />
            {query ? (
              <button
                type="button"
                onClick={() => setQuery('')}
                aria-label="Aramayı temizle"
                className={cn(
                  'absolute right-1 top-1 flex h-12 w-12 touch-manipulation items-center justify-center rounded-xl text-slate-500 transition-colors hover:bg-slate-100 hover:text-slate-800',
                  FOCUS
                )}
              >
                <X className="h-5 w-5" />
              </button>
            ) : (
              <kbd className="pointer-events-none absolute right-3 top-1/2 hidden -translate-y-1/2 rounded-lg border border-slate-200 bg-slate-50 px-2 py-1 text-xs font-bold text-slate-400 lg:block">
                /
              </kbd>
            )}
          </div>
        </div>
      </header>

      <main className="mx-auto w-full max-w-[1700px] space-y-5 px-4 py-6 sm:px-6 lg:px-8">
        {q ? (
          <section className="space-y-5">
            <div className="flex flex-wrap items-center justify-between gap-3">
              <div className="flex items-center gap-3">
                <span className="flex h-12 w-12 items-center justify-center rounded-2xl bg-gradient-to-br from-indigo-500 to-fuchsia-500 text-white shadow-lg shadow-fuchsia-500/25">
                  <Search className="h-5 w-5" />
                </span>
                <div>
                  <h2 className="font-headline text-xl font-black tracking-tight text-slate-900 sm:text-2xl">
                    {results.length ? `${results.length} konu bulundu` : 'Konu bulunamadı'}
                  </h2>
                  <p className="text-xs font-medium text-slate-500 sm:text-sm">
                    &ldquo;{query.trim()}&rdquo; için arama sonuçları
                  </p>
                </div>
              </div>
              <button
                type="button"
                onClick={() => setQuery('')}
                className={cn(
                  'inline-flex min-h-[48px] touch-manipulation items-center gap-2 rounded-2xl bg-white px-4 text-sm font-bold text-indigo-700 shadow-sm ring-1 ring-slate-200 transition-all hover:-translate-y-0.5 hover:ring-indigo-300 active:translate-y-0',
                  FOCUS
                )}
              >
                <X className="h-4 w-4" /> Aramayı temizle
              </button>
            </div>

            {results.length ? (
              <div className="grid gap-3 md:grid-cols-2 2xl:grid-cols-3">
                {results.map((i, idx) => {
                  const color = RESULT_COLORS[idx % RESULT_COLORS.length];
                  return (
                    <button
                      key={`${i.classId}-${i.courseId}-${i.unitId}-${i.topicId}`}
                      type="button"
                      onClick={() => { choose(i); setOpenUnitId(null); setQuery(''); }}
                      className={cn(
                        'group relative flex min-h-[104px] touch-manipulation flex-col items-start justify-center overflow-hidden rounded-2xl bg-white p-4 pl-6 text-left shadow-[0_8px_24px_-16px_rgba(15,23,42,0.35)] ring-1 ring-slate-200/90 transition-all duration-200 hover:-translate-y-1 active:translate-y-0 active:scale-[0.99]',
                        color.border,
                        FOCUS
                      )}
                    >
                      <span aria-hidden className={cn('absolute inset-y-0 left-0 w-1.5 bg-gradient-to-b', color.bar)} />
                      <span className="text-base font-bold leading-snug text-slate-900 transition-colors group-hover:text-indigo-700 sm:text-lg">
                        {i.topicTitle}
                      </span>
                      <span className="mt-1.5 flex flex-wrap items-center gap-x-2 gap-y-1 text-xs font-semibold text-slate-500 sm:text-sm">
                        <span className="inline-flex items-center gap-1.5">
                          <span className={cn('h-1.5 w-1.5 rounded-full', color.dot)} />
                          {i.className}
                        </span>
                        <span className="text-slate-300">•</span>
                        <span>{i.courseTitle}</span>
                        <span className="text-slate-300">•</span>
                        <span>{i.unitTitle}</span>
                      </span>
                    </button>
                  );
                })}
              </div>
            ) : (
              <div className="rounded-3xl border-2 border-dashed border-slate-200 bg-white/70 px-6 py-14 text-center">
                <div className="mx-auto mb-4 flex h-16 w-16 items-center justify-center rounded-2xl bg-slate-100 text-slate-400">
                  <Search className="h-7 w-7" />
                </div>
                <p className="font-headline text-lg font-bold text-slate-700">Aradığınız konu bulunamadı</p>
                <p className="mt-1 text-sm text-slate-500">Daha kısa bir kelime deneyin veya farklı bir yazım kullanın.</p>
              </div>
            )}
          </section>
        ) : (
          <>
            {/* Sınıf & Ders seçici — geniş ekranda yan yana */}
            <div className="rounded-3xl border border-slate-200/80 bg-white/85 p-3.5 shadow-[0_18px_45px_-30px_rgba(79,70,229,0.45)] backdrop-blur-sm sm:p-4">
              <div className="grid gap-3.5 md:grid-cols-2 md:divide-x md:divide-slate-200/80">
                <div className="space-y-2 md:pr-4">
                  <span className="flex items-center gap-1.5 text-xs font-extrabold uppercase tracking-wider text-slate-500">
                    <GraduationCap className="h-4 w-4 text-indigo-500" /> Sınıf
                  </span>
                  <div className="flex flex-wrap gap-2">
                    {data.map((c, i) => (
                      <button
                        key={c.id}
                        type="button"
                        aria-pressed={c === cls}
                        onClick={() => {
                          setOpenUnitId(null);
                          choose({ classId: c.id });
                        }}
                        className={cn(
                          CHIP,
                          'min-w-[104px] text-lg font-black sm:text-xl',
                          c === cls ? cn(COLORS[i % 6], 'scale-[1.02] text-white shadow-lg') : IDLE
                        )}
                      >
                        {c.name}
                      </button>
                    ))}
                  </div>
                </div>

                <div className="space-y-2 md:pl-4">
                  <span className="flex items-center gap-1.5 text-xs font-extrabold uppercase tracking-wider text-slate-500">
                    <BookOpen className="h-4 w-4 text-fuchsia-500" /> Ders
                  </span>
                  <div className="flex flex-wrap gap-2">
                    {sortCoursesByPriority(cls?.courses || []).map((c) => (
                      <button
                        key={c.id}
                        type="button"
                        aria-pressed={c === course}
                        onClick={() => {
                          setOpenUnitId(null);
                          choose({ classId: cls?.id, courseId: c.id });
                        }}
                        className={cn(
                          CHIP,
                          c === course
                            ? 'scale-[1.02] bg-gradient-to-r from-indigo-600 to-fuchsia-600 text-white shadow-lg shadow-indigo-500/25'
                            : IDLE
                        )}
                      >
                        {c.title}
                      </button>
                    ))}
                  </div>
                </div>
              </div>
            </div>

            <div className="grid items-start gap-5 lg:grid-cols-[340px_minmax(0,1fr)]">
              {/* Üniteler ve konular */}
              <aside
                aria-label="Üniteler ve konular"
                className="max-h-[45dvh] space-y-1.5 overflow-y-auto rounded-3xl border border-slate-200/80 bg-white/85 p-3 shadow-[0_18px_40px_-28px_rgba(79,70,229,0.45)] backdrop-blur-sm lg:sticky lg:top-40 lg:max-h-[calc(100dvh-11rem)]"
              >
                <div className="flex items-center gap-2 px-2 pb-1 pt-1">
                  <Layers className="h-4 w-4 text-indigo-500" />
                  <span className="text-xs font-extrabold uppercase tracking-wider text-slate-500">
                    Üniteler &amp; Konular
                  </span>
                </div>

                {course?.units?.map((u, i) => (
                  <div key={u.id} className="space-y-1.5">
                    <button
                      type="button"
                      aria-expanded={openUnitId === u.id}
                      onClick={() => toggleUnit(u.id)}
                      className={cn(
                        CHIP,
                        'flex w-full items-center justify-between gap-2 text-left',
                        u === unit ? cn(COLORS[i % 6], 'text-white shadow-md') : IDLE
                      )}
                    >
                      <span className="min-w-0">{u.title}</span>
                      <ChevronDown
                        className={cn(
                          'h-4 w-4 shrink-0 transition-transform duration-200',
                          openUnitId === u.id && 'rotate-180'
                        )}
                      />
                    </button>

                    {openUnitId === u.id && (
                      <div className="ml-2 space-y-1.5 border-l-2 border-indigo-100 pl-3">
                        {[{ id: 'all', title: 'Tüm ünite (karma)' }, ...topics].map((t) => {
                          const active = t.id === (topic?.id || 'all');
                          return (
                            <button
                              key={t.id}
                              type="button"
                              aria-pressed={active}
                              onClick={() => choose({ classId: cls.id, courseId: course.id, unitId: u.id, topicId: t.id })}
                              className={cn(
                                'flex min-h-[50px] w-full touch-manipulation items-center gap-2 rounded-2xl px-4 py-2 text-left text-sm font-semibold transition-all duration-200 active:scale-[0.98] sm:text-base',
                                active
                                  ? 'bg-gradient-to-r from-amber-300 to-orange-400 text-slate-900 shadow-md'
                                  : 'bg-white text-slate-600 ring-1 ring-slate-200 hover:bg-slate-50 hover:ring-indigo-200',
                                FOCUS
                              )}
                            >
                              <span
                                className={cn(
                                  'h-1.5 w-1.5 shrink-0 rounded-full',
                                  active ? 'bg-slate-900' : 'bg-slate-300'
                                )}
                              />
                              <span className="min-w-0">{t.title}</span>
                            </button>
                          );
                        })}
                      </div>
                    )}
                  </div>
                ))}
              </aside>

              <div className="min-w-0 space-y-4">
                {/* Sekmeler: Ders Oyunları / Wordwall */}
                <div className="inline-flex w-full gap-1.5 rounded-2xl bg-white p-1.5 shadow-sm ring-1 ring-slate-200/80 sm:w-auto">
                  {(['games', 'wordwall'] as const).map((key) => (
                    <button
                      key={key}
                      type="button"
                      aria-pressed={tab === key}
                      onClick={() => switchTab(key)}
                      className={cn(
                        'flex min-h-[54px] flex-1 touch-manipulation items-center justify-center gap-2 rounded-xl px-4 text-sm font-extrabold transition-all duration-200 active:scale-[0.98] sm:flex-none sm:px-6 sm:text-base',
                        tab === key
                          ? 'bg-gradient-to-r from-indigo-600 to-fuchsia-600 text-white shadow-lg shadow-indigo-500/25'
                          : 'text-slate-600 hover:bg-slate-100 hover:text-slate-900',
                        FOCUS
                      )}
                    >
                      {key === 'games' ? (
                        <>
                          <Gamepad2 className="h-5 w-5" /> Ders Oyunları
                        </>
                      ) : (
                        <>
                          <Globe className="h-5 w-5" /> Wordwall (Canlı)
                        </>
                      )}
                    </button>
                  ))}
                </div>

                {tab === 'wordwall' ? (
                  <div className="space-y-3">
                    {!topic && topics.length > 0 && (
                      <p className="flex items-center gap-2 rounded-2xl border border-amber-200 bg-amber-50 px-4 py-3 text-sm font-semibold text-amber-800">
                        <Sparkles className="h-4 w-4 shrink-0" />
                        Ünitenin ilk konusunun Wordwall etkinlikleri gösteriliyor.
                      </p>
                    )}
                    <WordwallTab
                      topicId={topic?.id || topics[0]?.id || ''}
                      topicName={topic?.title || topics[0]?.title || 'Seçili Konu'}
                      courseName={course?.title}
                      unitName={unit?.title}
                      grade={cls?.name.replace(/\D/g, '') || '5'}
                      darkMode={false}
                    />
                  </div>
                ) : (
                  <div className="space-y-4">
                    {/* Seçili içerik özeti */}
                    <div className="flex flex-wrap items-center justify-between gap-3 rounded-3xl border border-slate-200/80 bg-white/85 px-4 py-3.5 shadow-[0_18px_45px_-30px_rgba(79,70,229,0.45)] backdrop-blur-sm sm:px-5">
                      <div className="min-w-0">
                        <p className="flex items-center gap-1.5 text-[11px] font-extrabold uppercase tracking-wider text-indigo-500">
                          <Sparkles className="h-3.5 w-3.5" /> Seçili İçerik
                        </p>
                        <h2 className="truncate font-headline text-lg font-black tracking-tight text-slate-900 sm:text-xl">
                          {topic?.title || unit?.title || 'Tüm Konular'}
                        </h2>
                        <p className="truncate text-xs font-medium text-slate-500 sm:text-sm">
                          {[unit?.title, cls?.name, course?.title].filter(Boolean).join(' • ')}
                        </p>
                      </div>
                      <span className="shrink-0 rounded-full bg-gradient-to-r from-indigo-500 to-fuchsia-500 px-3.5 py-1.5 text-xs font-extrabold text-white shadow-md shadow-fuchsia-500/25">
                        {games.length} oyun
                      </span>
                    </div>

                    {/* Kategori filtresi + oyun arama */}
                    <div className="flex flex-wrap items-center gap-2.5">
                      {([['all', 'Tümü'], ['team', 'Takım'], ['solo', 'Bireysel']] as const).map(([key, label]) => (
                        <button
                          key={key}
                          type="button"
                          aria-pressed={category === key}
                          onClick={() => setCategory(key)}
                          className={cn(
                            CHIP,
                            category === key
                              ? 'bg-gradient-to-br from-slate-800 to-slate-950 text-white shadow-md'
                              : IDLE
                          )}
                        >
                          {label}
                        </button>
                      ))}
                      <div className="relative min-w-[220px] flex-1">
                        <Search className="pointer-events-none absolute left-4 top-1/2 h-5 w-5 -translate-y-1/2 text-slate-400" />
                        <input
                          value={gameQuery}
                          onChange={(e) => setGameQuery(e.target.value)}
                          placeholder="Oyun ara"
                          aria-label="Oyun ara"
                          className={cn(input, 'w-full pl-12 pr-12')}
                        />
                        {gameQuery && (
                          <button
                            type="button"
                            onClick={() => setGameQuery('')}
                            aria-label="Oyun aramasını temizle"
                            className={cn(
                              'absolute right-1 top-1 flex h-12 w-12 touch-manipulation items-center justify-center rounded-xl text-slate-500 transition-colors hover:bg-slate-100 hover:text-slate-800',
                              FOCUS
                            )}
                          >
                            <X className="h-5 w-5" />
                          </button>
                        )}
                      </div>
                    </div>

                    <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 xl:grid-cols-3 2xl:grid-cols-4">
                      {games.map(([slug, label, Icon, color, description, team, badge]) => (
                        <Link
                          key={slug}
                          href={gameUrl(slug)}
                          className={cn(
                            'group relative flex min-h-[212px] touch-manipulation flex-col overflow-hidden rounded-3xl bg-gradient-to-br p-5 text-white shadow-[0_18px_40px_-22px_rgba(15,23,42,0.6)] ring-1 ring-white/15 transition-all duration-200 hover:-translate-y-1 hover:shadow-[0_26px_50px_-22px_rgba(15,23,42,0.65)] active:translate-y-0 active:scale-[0.98]',
                            color,
                            FOCUS
                          )}
                        >
                          {/* Dekoratif ışıklar */}
                          <span aria-hidden className="pointer-events-none absolute -right-10 -top-10 h-36 w-36 rounded-full bg-white/20 blur-2xl transition-opacity duration-300 group-hover:bg-white/30" />
                          <span aria-hidden className="pointer-events-none absolute -bottom-14 -left-10 h-36 w-36 rounded-full bg-black/15 blur-2xl" />

                          <div className="relative z-10 flex items-start justify-between gap-2">
                            <span className="flex h-12 w-12 shrink-0 items-center justify-center rounded-2xl bg-white/15 ring-1 ring-white/25 shadow-[inset_0_1px_0_rgba(255,255,255,0.35)] transition-transform duration-200 group-hover:scale-105">
                              <Icon className="h-6 w-6 text-white drop-shadow-sm" />
                            </span>
                            <div className="flex flex-wrap items-center justify-end gap-1.5">
                              {badge && (
                                <span className="rounded-full bg-white/95 px-2.5 py-0.5 text-[11px] font-extrabold text-slate-900 shadow-sm">
                                  {badge}
                                </span>
                              )}
                              {team && (
                                <span className="inline-flex items-center gap-1 rounded-full border border-white/10 bg-black/20 px-2.5 py-0.5 text-[11px] font-bold text-amber-200">
                                  <Users className="h-3.5 w-3.5" /> Takım
                                </span>
                              )}
                            </div>
                          </div>

                          <div className="relative z-10 mt-auto pt-6">
                            <h3 className="font-headline text-xl font-black leading-tight drop-shadow-sm">
                              {label}
                            </h3>
                            <p className="mt-1 text-sm leading-snug text-white/85">{description}</p>
                            <span className="mt-3 inline-flex items-center gap-1 text-xs font-extrabold uppercase tracking-wider text-white/90 transition-transform group-hover:translate-x-1">
                              Oyna <ArrowRight className="h-3.5 w-3.5" />
                            </span>
                          </div>
                        </Link>
                      ))}
                    </div>

                    {!games.length && (
                      <div className="rounded-3xl border-2 border-dashed border-slate-200 bg-white/70 px-6 py-14 text-center">
                        <div className="mx-auto mb-4 flex h-16 w-16 items-center justify-center rounded-2xl bg-slate-100 text-slate-400">
                          <Gamepad2 className="h-7 w-7" />
                        </div>
                        <p className="font-headline text-lg font-bold text-slate-700">Oyun bulunamadı</p>
                        <p className="mt-1 text-sm text-slate-500">Aramayı veya filtreyi değiştirin.</p>
                      </div>
                    )}
                  </div>
                )}
              </div>
            </div>
          </>
        )}
      </main>
    </div>
  );
}
