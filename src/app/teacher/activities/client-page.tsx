"use client";

import React, { useState, useMemo, useEffect } from 'react';
import Link from 'next/link';
import { useSearchParams } from 'next/navigation';
import {
  Search, Crosshair, Shuffle, Lightbulb, Puzzle, Skull, Layers, MousePointerClick, Trophy, Pencil,
  BookOpen, Coins, Wind, Star, Milestone, Lock, Target, Grid3x3, Swords, Castle, Users,
  ChevronRight, ChevronLeft, Sparkles, X, FolderOpen, Flame, Home, Bomb,
} from 'lucide-react';
import type { EnrichedClass } from './actions';
import { cn } from '@/lib/utils';
import { WordwallTab } from '@/components/wordwall';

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

const COLORS = ['bg-sky-600', 'bg-emerald-600', 'bg-violet-600', 'bg-orange-600', 'bg-rose-600', 'bg-teal-600'];
const FOCUS = 'outline-none focus-visible:ring-4 focus-visible:ring-amber-400';
const CHIP = cn('min-h-[56px] rounded-2xl px-5 py-2 text-base font-bold', FOCUS);
const IDLE = 'bg-white text-slate-700 ring-1 ring-slate-200';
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

  useEffect(() => {
    if (['classId', 'courseId', 'unitId', 'topicId'].some((k) => searchParams.get(k))) setSelection(fromUrl());
  }, [searchParams, flat]);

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

  const q = lower(query.trim());
  const results = q
    ? flat.filter((i) => lower(`${i.className} ${i.courseTitle} ${i.unitTitle} ${i.topicTitle}`).includes(q))
    : [];

  const gq = lower(gameQuery.trim());
  const games = GAMES.filter(([, label, , , description, team]) =>
    (category === 'all' || (category === 'team') === !!team) && lower(`${label} ${description}`).includes(gq));

  const gameUrl = (slug: string) =>
    unit ? `/oyunlar/${slug}/oyun?${new URLSearchParams({ ...params({ cls, course, unit, topic }), isStatic: 'false' })}` : '#';

  const arrow = cn('flex h-14 w-14 shrink-0 items-center justify-center rounded-2xl bg-white/15 disabled:opacity-30', FOCUS);
  const input = cn('h-14 rounded-2xl bg-white px-5 text-lg text-slate-900 ring-1 ring-slate-200', FOCUS);

  return (
    <div className="min-h-[100dvh] bg-[#EEF1F6] pb-10 text-slate-900">
      <header className="sticky top-0 z-30 bg-gradient-to-r from-indigo-700 via-blue-700 to-teal-600 text-white">
        <div className="mx-auto flex max-w-[1600px] flex-wrap items-center gap-3 px-4 py-3 lg:px-8">
          <Link href="/teacher" className={arrow} aria-label="Öğretmen paneline dön">
            <Home className="h-6 w-6" />
          </Link>
          <div className="mr-auto min-w-0">
            <h1 className="font-headline text-2xl font-black">Etkinlik Merkezi</h1>
            <p className="max-w-[60vw] truncate text-sm lg:max-w-xl">{topic?.title || unit?.title || 'İçerik yok'}</p>
          </div>
          <button type="button" className={arrow} disabled={index <= 0} aria-label="Önceki konu"
            onClick={() => choose({ ...selection, ...params({ cls, course, unit, topic: topics[index - 1] }) })}>
            <ChevronLeft className="h-7 w-7" />
          </button>
          <button type="button" className={arrow} disabled={index < 0 || index >= topics.length - 1} aria-label="Sonraki konu"
            onClick={() => choose({ ...selection, ...params({ cls, course, unit, topic: topics[index + 1] }) })}>
            <ChevronRight className="h-7 w-7" />
          </button>
          <div className="relative w-full md:w-80">
            <input value={query} onChange={(e) => setQuery(e.target.value)} placeholder="Konu ara" aria-label="Konu ara" className={cn(input, 'w-full pr-14')} />
            {query && (
              <button type="button" onClick={() => setQuery('')} aria-label="Aramayı temizle" className="absolute right-1 top-1 flex h-12 w-12 items-center justify-center text-slate-500">
                <X className="h-5 w-5" />
              </button>
            )}
          </div>
        </div>
      </header>

      <main className="mx-auto max-w-[1600px] space-y-5 px-4 py-5 lg:px-8">
        {q ? (
          <section className="space-y-3">
            <h2 className="text-xl font-bold">{results.length ? `${results.length} konu` : 'Konu bulunamadı. Daha kısa bir kelime deneyin.'}</h2>
            <div className="grid gap-3 md:grid-cols-2 xl:grid-cols-3">
              {results.map((i) => (
                <button key={`${i.classId}-${i.courseId}-${i.unitId}-${i.topicId}`} type="button"
                  onClick={() => { choose(i); setQuery(''); }} className={cn(CHIP, IDLE, 'p-4 text-left')}>
                  {i.topicTitle}
                  <span className="block text-sm font-normal text-slate-500">{i.className}, {i.courseTitle}, {i.unitTitle}</span>
                </button>
              ))}
            </div>
          </section>
        ) : (
          <>
            <div className="flex flex-wrap gap-3">
              {data.map((c, i) => (
                <button key={c.id} type="button" aria-pressed={c === cls} onClick={() => choose({ classId: c.id })}
                  className={cn(CHIP, 'min-w-[112px] text-xl font-black', c === cls ? cn(COLORS[i % 6], 'text-white shadow-lg') : IDLE)}>
                  {c.name}
                </button>
              ))}
              <span className="mx-1 hidden w-px bg-slate-300 md:block" />
              {cls?.courses?.map((c) => (
                <button key={c.id} type="button" aria-pressed={c === course} onClick={() => choose({ classId: cls.id, courseId: c.id })}
                  className={cn(CHIP, c === course ? 'bg-indigo-700 text-white' : IDLE)}>
                  {c.title}
                </button>
              ))}
            </div>

            <div className="grid items-start gap-5 lg:grid-cols-[340px_minmax(0,1fr)]">
              <aside aria-label="Üniteler ve konular" className="max-h-[45dvh] space-y-2 overflow-y-auto p-1 lg:sticky lg:top-28 lg:max-h-[calc(100dvh-8rem)]">
                {course?.units?.map((u, i) => (
                  <div key={u.id} className="space-y-2">
                    <button type="button" aria-expanded={u === unit}
                      onClick={() => choose({ classId: cls.id, courseId: course.id, unitId: u.id })}
                      className={cn(CHIP, 'w-full text-left', u === unit ? cn(COLORS[i % 6], 'text-white') : IDLE)}>
                      {u.title}
                    </button>
                    {u === unit && (
                      <div className="space-y-2 pl-3">
                        {[{ id: 'all', title: 'Tüm ünite (karma)' }, ...topics].map((t) => {
                          const active = t.id === (topic?.id || 'all');
                          return (
                            <button key={t.id} type="button" aria-pressed={active}
                              onClick={() => choose({ classId: cls.id, courseId: course.id, unitId: u.id, topicId: t.id })}
                              className={cn(CHIP, 'w-full text-left font-semibold', active ? 'bg-amber-300 text-slate-900' : IDLE)}>
                              {t.title}
                            </button>
                          );
                        })}
                      </div>
                    )}
                  </div>
                ))}
              </aside>

              <div className="min-w-0 space-y-4">
                <div className="flex gap-2 rounded-3xl bg-white p-2">
                  {(['games', 'wordwall'] as const).map((key) => (
                    <button key={key} type="button" aria-pressed={tab === key} onClick={() => switchTab(key)}
                      className={cn(CHIP, 'flex-1 text-lg', tab === key ? 'bg-indigo-700 text-white' : 'text-slate-600')}>
                      {key === 'games' ? 'Ders oyunları' : 'Wordwall (canlı)'}
                    </button>
                  ))}
                </div>

                {tab === 'wordwall' ? (
                  <>
                    {!topic && topics.length > 0 && <p className="text-slate-600">Ünitenin ilk konusunun Wordwall etkinlikleri gösteriliyor.</p>}
                    <WordwallTab topicId={topic?.id || topics[0]?.id || ''} topicName={topic?.title || topics[0]?.title || 'Seçili Konu'}
                      courseName={course?.title} unitName={unit?.title} grade={cls?.name.replace(/\D/g, '') || '5'} darkMode={false} />
                  </>
                ) : (
                  <>
                    <div className="flex flex-wrap items-center gap-2">
                      {([['all', 'Tümü'], ['team', 'Takım'], ['solo', 'Bireysel']] as const).map(([key, label]) => (
                        <button key={key} type="button" aria-pressed={category === key} onClick={() => setCategory(key)}
                          className={cn(CHIP, category === key ? 'bg-slate-900 text-white' : IDLE)}>
                          {label}
                        </button>
                      ))}
                      <input value={gameQuery} onChange={(e) => setGameQuery(e.target.value)} placeholder="Oyun ara" aria-label="Oyun ara" className={cn(input, 'min-w-0 flex-1')} />
                    </div>

                    <div className="grid grid-cols-2 gap-4 md:grid-cols-3 2xl:grid-cols-4">
                      {games.map(([slug, label, Icon, color, description, team, badge]) => (
                        <Link key={slug} href={gameUrl(slug)}
                          className={cn('relative flex min-h-[190px] flex-col justify-end overflow-hidden rounded-3xl bg-gradient-to-br p-5 text-white shadow-md active:scale-[0.97]', color, FOCUS)}>
                          <Icon className="absolute left-5 top-5 h-12 w-12" />
                          {badge && <span className="absolute right-4 top-4 rounded-full bg-white px-3 py-1 text-xs font-bold text-slate-900">{badge}</span>}
                          <h3 className="mt-16 text-xl font-black leading-tight">{label}</h3>
                          <p className="mt-1 text-sm">{description}</p>
                          {team && (
                            <span className="mt-2 flex items-center gap-1 text-sm font-bold text-amber-200">
                              <Users className="h-4 w-4" /> Takım oyunu
                            </span>
                          )}
                        </Link>
                      ))}
                    </div>
                    {!games.length && <p className="py-10 text-center text-lg text-slate-600">Oyun bulunamadı. Aramayı veya filtreyi değiştirin.</p>}
                  </>
                )}
              </div>
            </div>
          </>
        )}
      </main>
    </div>
  );
}