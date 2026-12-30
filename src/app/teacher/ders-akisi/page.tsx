'use client';

import React, { useState, useEffect, useMemo, useRef } from 'react';
import Link from 'next/link';
import {
  Loader2,
  Home,
  Search,
  X,
  Play,
  Maximize2,
  Minimize2,
  Workflow,
  Monitor,
  Sparkles,
  ArrowRight,
  BookOpen,
  Layers,
  GraduationCap,
} from 'lucide-react';
import { fetchCurriculumFresh } from '@/lib/curriculum-fetch';
import { useCurriculumAutoRefresh } from '@/hooks/use-curriculum-auto-refresh';
import type { Topic, Unit, Course, SchoolClass } from '@/lib/types';
import { cn } from '@/lib/utils';
import { getFlowData } from './actions';
import { isBoardModeEnabled, setBoardMode } from '@/lib/board-mode';
import { getCourseSortPriority } from '@/lib/course-order';
import { enterDocumentFullscreen } from '@/lib/fullscreen';

type FlowTopic = Topic & { hasFlowContent?: boolean };
type FlowUnit = Omit<Unit, 'topics'> & { topics?: FlowTopic[]; hasFlowContent?: boolean };
type FlowCourse = Omit<Course, 'units'> & { units?: FlowUnit[]; className?: string };
type FlowClass = Omit<SchoolClass, 'courses'> & { courses?: FlowCourse[] };
type Lesson = { href: string; title: string; meta: string };

const FOCUS = 'outline-none focus-visible:ring-4 focus-visible:ring-amber-400';
const TITLES: Record<string, string> = {
  DKAB: 'Din Kültürü ve Ahlak Bilgisi',
  'SİYER': 'Peygamberimizin Hayatı (Siyer)',
};

// Her ünitenin kendi renk paleti var: başlık, kartlar ve ünite listesi aynı rengi kullanır.
const COLORS = [
  {
    gradient: 'from-sky-500 to-cyan-500',
    bar: 'from-sky-400 to-cyan-500',
    border: 'hover:border-sky-300',
    shadow: 'hover:shadow-[0_20px_40px_-20px_rgba(14,165,233,0.55)]',
    chip: 'bg-sky-50 text-sky-700 border-sky-200',
    dot: 'bg-sky-500',
  },
  {
    gradient: 'from-emerald-500 to-teal-500',
    bar: 'from-emerald-400 to-teal-500',
    border: 'hover:border-emerald-300',
    shadow: 'hover:shadow-[0_20px_40px_-20px_rgba(16,185,129,0.55)]',
    chip: 'bg-emerald-50 text-emerald-700 border-emerald-200',
    dot: 'bg-emerald-500',
  },
  {
    gradient: 'from-violet-500 to-purple-600',
    bar: 'from-violet-400 to-purple-500',
    border: 'hover:border-violet-300',
    shadow: 'hover:shadow-[0_20px_40px_-20px_rgba(139,92,246,0.55)]',
    chip: 'bg-violet-50 text-violet-700 border-violet-200',
    dot: 'bg-violet-500',
  },
  {
    gradient: 'from-orange-500 to-amber-500',
    bar: 'from-orange-400 to-amber-400',
    border: 'hover:border-orange-300',
    shadow: 'hover:shadow-[0_20px_40px_-20px_rgba(249,115,22,0.55)]',
    chip: 'bg-orange-50 text-orange-700 border-orange-200',
    dot: 'bg-orange-500',
  },
  {
    gradient: 'from-rose-500 to-pink-500',
    bar: 'from-rose-400 to-pink-500',
    border: 'hover:border-rose-300',
    shadow: 'hover:shadow-[0_20px_40px_-20px_rgba(244,63,94,0.55)]',
    chip: 'bg-rose-50 text-rose-700 border-rose-200',
    dot: 'bg-rose-500',
  },
  {
    gradient: 'from-teal-500 to-emerald-500',
    bar: 'from-teal-400 to-emerald-500',
    border: 'hover:border-teal-300',
    shadow: 'hover:shadow-[0_20px_40px_-20px_rgba(20,184,166,0.55)]',
    chip: 'bg-teal-50 text-teal-700 border-teal-200',
    dot: 'bg-teal-500',
  },
];
const colorAt = (i: number) => COLORS[Math.max(i, 0) % COLORS.length];

const byTitle = (a = '', b = '') => a.localeCompare(b, 'tr', { numeric: true, sensitivity: 'base' });
const lower = (s: string) => s.toLocaleLowerCase('tr-TR');
const classLabel = (n?: string) => (!n ? 'Sınıf' : /^\d+$/.test(n.trim()) ? `${n.trim()}. Sınıf` : n.trim());
const flowUnits = (c?: FlowCourse) =>
  (c?.units || [])
    .filter((u) => u.hasFlowContent || u.topics?.some((t) => t.hasFlowContent))
    .sort((a, b) => byTitle(a.title, b.title));
const flowTopics = (u: FlowUnit) =>
  (u.topics || []).filter((t) => t.hasFlowContent).sort((a, b) => byTitle(a.title, b.title));

function lessonOf(course: FlowCourse, unit: FlowUnit, topic?: FlowTopic): Lesson {
  const params = new URLSearchParams({
    courseId: course.id,
    unitId: unit.id,
    ...(topic ? { topicId: topic.id } : {}),
    courseName: course.title,
    unitName: unit.title,
  });
  return {
    href: `/teacher/presentation?${params}`,
    title: topic ? topic.title : `${unit.title} (Ünite akışı)`,
    meta: `${classLabel(course.className)}, ${TITLES[course.title.toLocaleUpperCase('tr-TR')] || course.title}`,
  };
}

function save(key: string, value: string) {
  try {
    localStorage.setItem(key, value);
  } catch {}
}

function read(key: string) {
  try {
    return localStorage.getItem(key) || '';
  } catch {
    return '';
  }
}

function LessonCard({
  lesson,
  note,
  color,
  onOpen,
}: {
  lesson: Lesson;
  note?: string;
  color: (typeof COLORS)[number];
  onOpen: (l: Lesson) => void;
}) {
  return (
    <Link
      href={lesson.href}
      onClick={() => onOpen(lesson)}
      className={cn(
        'group relative flex min-h-[108px] touch-manipulation items-center gap-4 overflow-hidden rounded-2xl bg-white p-4 pl-6 text-left shadow-[0_8px_24px_-16px_rgba(15,23,42,0.35)] ring-1 ring-slate-200/90 transition-all duration-200 hover:-translate-y-1 active:translate-y-0 active:scale-[0.99]',
        color.border,
        color.shadow,
        FOCUS
      )}
    >
      {/* Sol renkli aksan şeridi */}
      <span aria-hidden className={cn('absolute inset-y-0 left-0 w-1.5 bg-gradient-to-b', color.bar)} />

      <span className="min-w-0 flex-1">
        <span className="line-clamp-3 text-base font-bold leading-snug text-slate-900 transition-colors group-hover:text-indigo-700 sm:text-lg xl:text-xl">
          {lesson.title}
        </span>
        {note && (
          <span className="mt-2 inline-flex max-w-full items-center gap-1.5 text-xs font-semibold text-slate-500 sm:text-sm">
            <span className={cn('h-1.5 w-1.5 shrink-0 rounded-full', color.dot)} />
            <span className="truncate">{note}</span>
          </span>
        )}
      </span>

      <span
        className={cn(
          'flex h-12 w-12 shrink-0 items-center justify-center rounded-2xl bg-gradient-to-br text-white shadow-lg transition-transform duration-200 group-hover:scale-105 sm:h-14 sm:w-14',
          color.gradient
        )}
      >
        <Play className="h-5 w-5 fill-current sm:h-6 sm:w-6" />
      </span>
    </Link>
  );
}

export default function DersAkisiPage() {
  const [curriculum, setCurriculum] = useState<FlowClass[]>([]);
  const [isLoading, setIsLoading] = useState(true);
  const [failed, setFailed] = useState(false);
  const [title, setTitle] = useState('');
  const [courseId, setCourseId] = useState('');
  const [unitId, setUnitId] = useState('all');
  const [query, setQuery] = useState('');
  const [last, setLast] = useState<Lesson | null>(null);
  const [isFullscreen, setIsFullscreen] = useState(false);
  const [boardMode, setBoardModeState] = useState(false);
  const searchRef = useRef<HTMLInputElement>(null);

  const loadCurriculum = async (silent = false) => {
    try {
      if (process.env.NEXT_PUBLIC_STATIC_BUILD === 'true') {
        const res = await fetchCurriculumFresh('/curriculum/manifest.json');
        if (!res.ok) throw new Error('Manifest not found');
        setCurriculum((await res.json()).classGroups || []);
      } else {
        setCurriculum(await getFlowData());
      }
      setFailed(false);
    } catch (error) {
      console.error('Ders akışı verisi yüklenemedi:', error);
      if (!silent) setFailed(true);
    } finally {
      if (!silent) setIsLoading(false);
    }
  };

  useEffect(() => {
    setTitle(read('ders_akisi_course_title'));
    setCourseId(read('ders_akisi_course_id'));
    try {
      setLast(JSON.parse(read('ders_akisi_last') || 'null'));
    } catch {}

    loadCurriculum();
  }, []);

  // Başka sekmede ders akışı/içerik değişince listeyi sessizce yenile.
  useCurriculumAutoRefresh(() => loadCurriculum(true));

  // Tam ekran tüm belgeye uygulanır; böylece sunuma geçince kapanmaz.
  useEffect(() => {
    const sync = () => setIsFullscreen(!!document.fullscreenElement);
    sync();
    document.addEventListener('fullscreenchange', sync);
    return () => document.removeEventListener('fullscreenchange', sync);
  }, []);

  // Tahta modu durumu + "/" ile aramaya odaklan, Escape ile odaktan çık
  useEffect(() => {
    setBoardModeState(isBoardModeEnabled());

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
    return () => window.removeEventListener('keydown', onKey);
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

  const groups = useMemo(() => {
    const map: Record<string, FlowCourse[]> = {};
    curriculum.forEach((cls) =>
      cls.courses?.forEach((course) => {
        if (!flowUnits(course).length) return;
        const name = TITLES[course.title.toLocaleUpperCase('tr-TR')] || course.title;
        (map[name] ||= []).push({ ...course, className: cls.name });
      })
    );
    return Object.entries(map)
      .map(([name, courses]) => ({
        title: name,
        courses: courses.sort((a, b) => byTitle(a.className, b.className)),
      }))
      .sort(
        (a, b) =>
          getCourseSortPriority(a.title) - getCourseSortPriority(b.title) || byTitle(a.title, b.title)
      );
  }, [curriculum]);

  const group = groups.find((g) => g.title === title) || groups[0];
  const course = group?.courses.find((c) => c.id === courseId) || group?.courses[0];
  const units = flowUnits(course);
  const shownUnits = unitId === 'all' ? units : units.filter((u) => u.id === unitId);
  const totalTopics = units.reduce((n, u) => n + flowTopics(u).length, 0);

  const q = lower(query.trim());
  const results = q
    ? groups.flatMap((g) =>
        g.courses.flatMap((c) =>
          flowUnits(c).flatMap((u) => {
            const unitHit = lower(u.title).includes(q);
            const list = flowTopics(u)
              .filter((t) => unitHit || lower(t.title).includes(q))
              .map((t) => lessonOf(c, u, t));
            return unitHit && u.hasFlowContent ? [lessonOf(c, u), ...list] : list;
          })
        )
      )
    : [];

  const open = (lesson: Lesson) => {
    // Akışı başlatan tıklama tam ekran izni sayesinde sunum tam ekranda açılır.
    void enterDocumentFullscreen();
    save('ders_akisi_last', JSON.stringify(lesson));
  };

  const pickCourse = (groupTitle: string, id: string) => {
    setTitle(groupTitle);
    setCourseId(id);
    setUnitId('all');
    save('ders_akisi_course_title', groupTitle);
    save('ders_akisi_course_id', id);
  };

  const iconButton = cn(
    'flex h-14 w-14 shrink-0 touch-manipulation items-center justify-center rounded-2xl border border-white/15 bg-white/10 text-white transition-all hover:bg-white/20 active:scale-95',
    FOCUS
  );
  const grid = 'grid gap-3 xl:grid-cols-2 2xl:grid-cols-3';

  return (
    <div className="relative flex min-h-[100dvh] flex-col text-slate-900">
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

        <div className="relative mx-auto max-w-[1700px] space-y-3 px-4 py-3 sm:px-6 lg:px-8">
          <div className="flex flex-wrap items-center gap-2.5 sm:gap-3">
            <Link href="/teacher" className={iconButton} aria-label="Öğretmen paneline dön" title="Öğretmen Paneli">
              <Home className="h-6 w-6" />
            </Link>

            <div className="mr-auto flex min-w-0 items-center gap-3">
              <div className="hidden p-2.5 rounded-2xl bg-gradient-to-br from-amber-300 via-orange-400 to-fuchsia-500 text-white shadow-lg shadow-fuchsia-500/30 ring-1 ring-white/30 sm:flex">
                <Workflow className="h-6 w-6" />
              </div>
              <div className="min-w-0">
                <h1 className="font-headline text-2xl font-black tracking-tight leading-tight sm:text-3xl">
                  Ders Akışı
                </h1>
                <p className="hidden text-xs font-medium text-indigo-100/80 md:block">
                  Sınıf ve ünite seçin, konu akışını tek dokunuşla başlatın
                </p>
              </div>
            </div>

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
              className={iconButton}
              aria-label={isFullscreen ? 'Tam ekrandan çık' : 'Tam ekran yap'}
              title={isFullscreen ? 'Tam Ekrandan Çık' : 'Tam Ekran (Akıllı Tahta)'}
            >
              {isFullscreen ? <Minimize2 className="h-6 w-6" /> : <Maximize2 className="h-6 w-6" />}
            </button>

            <div className="relative order-last w-full lg:order-none lg:w-[340px] xl:w-[420px]">
              <Search className="pointer-events-none absolute left-4 top-1/2 h-5 w-5 -translate-y-1/2 text-indigo-400" />
              <input
                ref={searchRef}
                value={query}
                onChange={(e) => setQuery(e.target.value)}
                placeholder="Konu veya ünite ara"
                aria-label="Konu veya ünite ara"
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

          {!q && group && (
            <nav aria-label="Dersler" className="flex items-center gap-2 overflow-x-auto pb-1 no-scrollbar">
              {groups.map((g) => {
                const active = g === group;
                return (
                  <button
                    key={g.title}
                    type="button"
                    onClick={() => pickCourse(g.title, g.courses[0].id)}
                    aria-pressed={active}
                    className={cn(
                      'inline-flex h-12 shrink-0 touch-manipulation items-center gap-2 rounded-xl px-4 text-sm font-bold transition-all active:scale-[0.98] sm:px-5 sm:text-base',
                      active
                        ? 'bg-white text-indigo-900 shadow-lg shadow-indigo-950/30'
                        : 'border border-white/10 bg-white/10 text-white/85 hover:bg-white/20 hover:text-white',
                      FOCUS
                    )}
                  >
                    <BookOpen className="h-4 w-4" />
                    <span>{g.title}</span>
                    <span
                      className={cn(
                        'rounded-full px-2 py-0.5 text-[11px] font-extrabold',
                        active ? 'bg-indigo-100 text-indigo-700' : 'bg-white/15 text-white/80'
                      )}
                    >
                      {g.courses.length} sınıf
                    </span>
                  </button>
                );
              })}
            </nav>
          )}
        </div>
      </header>

      <main className="relative mx-auto w-full max-w-[1700px] flex-1 space-y-6 px-4 py-6 sm:px-6 lg:px-8">
        {isLoading ? (
          <div className="flex min-h-[55vh] flex-col items-center justify-center gap-4">
            <div className="flex h-20 w-20 items-center justify-center rounded-3xl bg-gradient-to-br from-indigo-500 to-fuchsia-500 shadow-xl shadow-indigo-500/30">
              <Loader2 className="h-10 w-10 animate-spin text-white" />
            </div>
            <p className="font-headline text-xl font-bold text-slate-700">Ders akışları hazırlanıyor</p>
          </div>
        ) : !group || !course ? (
          <div className="mx-auto max-w-2xl rounded-3xl border-2 border-slate-200/80 bg-white p-10 text-center shadow-[0_20px_45px_-28px_rgba(79,70,229,0.4)]">
            <div className="mx-auto mb-4 flex h-16 w-16 items-center justify-center rounded-2xl bg-gradient-to-br from-indigo-500 to-fuchsia-500 text-white shadow-lg shadow-indigo-500/25">
              <BookOpen className="h-8 w-8" />
            </div>
            <p className="text-lg font-semibold text-slate-700">
              {failed
                ? 'Dersler yüklenemedi. İnternet bağlantısını kontrol edip sayfayı yenileyin.'
                : 'Henüz hazır ders akışı yok.'}
            </p>
          </div>
        ) : q ? (
          <section className="space-y-5">
            <div className="flex flex-wrap items-center justify-between gap-3">
              <div className="flex items-center gap-3">
                <span className="flex h-12 w-12 items-center justify-center rounded-2xl bg-gradient-to-br from-indigo-500 to-fuchsia-500 text-white shadow-lg shadow-fuchsia-500/25">
                  <Search className="h-5 w-5" />
                </span>
                <div>
                  <h2 className="font-headline text-xl font-black tracking-tight text-slate-900 sm:text-2xl">
                    {results.length ? `${results.length} sonuç` : 'Sonuç bulunamadı'}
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
              <div className={grid}>
                {results.map((r, i) => (
                  <LessonCard key={r.href} lesson={r} note={r.meta} color={colorAt(i)} onOpen={open} />
                ))}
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
            {last && (
              <Link
                href={last.href}
                onClick={() => open(last)}
                className={cn(
                  'group relative flex touch-manipulation items-center gap-4 overflow-hidden rounded-3xl bg-gradient-to-r from-amber-300 via-amber-400 to-orange-400 p-4 pr-5 text-[#13294B] shadow-[0_22px_45px_-24px_rgba(245,158,11,0.8)] ring-1 ring-white/50 transition-all hover:-translate-y-0.5 active:translate-y-0 active:scale-[0.995] sm:gap-5 sm:p-5',
                  FOCUS
                )}
              >
                <div aria-hidden className="pointer-events-none absolute -right-10 -top-16 h-44 w-44 rounded-full bg-white/25" />
                <div aria-hidden className="pointer-events-none absolute -bottom-20 left-1/3 h-40 w-40 rounded-full bg-orange-500/20 blur-2xl" />
                <span className="relative flex h-14 w-14 shrink-0 items-center justify-center rounded-2xl bg-gradient-to-br from-indigo-900 to-slate-900 text-amber-300 shadow-lg ring-1 ring-white/20 sm:h-16 sm:w-16">
                  <Play className="h-6 w-6 fill-current sm:h-7 sm:w-7" />
                </span>
                <span className="relative min-w-0 flex-1">
                  <span className="flex items-center gap-1.5 text-[11px] font-extrabold uppercase tracking-wider text-amber-950/70 sm:text-xs">
                    <Sparkles className="h-3.5 w-3.5" /> Kaldığın yerden devam et
                  </span>
                  <span className="mt-0.5 block truncate font-headline text-lg font-black leading-tight sm:text-2xl">
                    {last.title}
                  </span>
                  <span className="mt-1 block truncate text-xs font-semibold text-amber-950/70 sm:text-sm">
                    {last.meta}
                  </span>
                </span>
                <span className="relative hidden shrink-0 items-center gap-1.5 rounded-full bg-[#13294B] px-4 py-2 text-sm font-bold text-white transition-transform group-hover:translate-x-1 sm:inline-flex">
                  Devam Et <ArrowRight className="h-4 w-4" />
                </span>
              </Link>
            )}

            <div className="space-y-2.5">
              <div className="flex flex-wrap items-center justify-between gap-2 px-1">
                <h2 className="flex items-center gap-2 text-xs font-extrabold uppercase tracking-wider text-slate-500 sm:text-sm">
                  <GraduationCap className="h-4 w-4 text-indigo-500" /> Sınıf Seçimi
                </h2>
                <span className="text-xs font-semibold text-slate-500 sm:text-sm">
                  Toplam {units.length} ünite • {totalTopics} konu
                </span>
              </div>
              <div className="flex flex-wrap gap-2.5 sm:gap-3" role="group" aria-label="Sınıf seçimi">
                {group.courses.map((c, i) => {
                  const color = colorAt(i);
                  const active = c === course;
                  const unitCount = flowUnits(c).length;
                  return (
                    <button
                      key={c.id}
                      type="button"
                      onClick={() => pickCourse(group.title, c.id)}
                      aria-pressed={active}
                      className={cn(
                        'flex min-h-[64px] touch-manipulation items-center gap-2.5 rounded-2xl px-4 py-2.5 text-left transition-all duration-200 active:scale-[0.98] sm:px-5',
                        active
                          ? cn('bg-gradient-to-br text-white shadow-lg scale-[1.02]', color.gradient)
                          : 'bg-white text-slate-700 ring-1 ring-slate-200 hover:-translate-y-0.5 hover:shadow-md hover:ring-indigo-300',
                        FOCUS
                      )}
                    >
                      <span className="font-headline text-lg font-black leading-tight sm:text-xl">
                        {classLabel(c.className)}
                      </span>
                      <span
                        className={cn(
                          'rounded-full px-2 py-0.5 text-[11px] font-extrabold',
                          active ? 'bg-white/20 text-white' : 'bg-slate-100 text-slate-500'
                        )}
                      >
                        {unitCount} ünite
                      </span>
                    </button>
                  );
                })}
              </div>
            </div>

            <div className="grid items-start gap-5 lg:grid-cols-[300px_minmax(0,1fr)] lg:gap-6">
              <aside
                aria-label="Üniteler"
                className="flex gap-2 overflow-x-auto p-1 no-scrollbar lg:sticky lg:top-40 lg:max-h-[calc(100dvh-11rem)] lg:flex-col lg:gap-1.5 lg:overflow-x-hidden lg:overflow-y-auto lg:rounded-3xl lg:border lg:border-slate-200/80 lg:bg-white/85 lg:p-3 lg:shadow-[0_18px_40px_-28px_rgba(79,70,229,0.45)]"
              >
                {[{ id: 'all', title: 'Tüm üniteler' }, ...units].map((u, i) => {
                  const color = i ? colorAt(i - 1) : null;
                  const active = unitId === u.id;
                  const count = i ? flowTopics(u as FlowUnit).length : units.length;
                  return (
                    <button
                      key={u.id}
                      type="button"
                      onClick={() => setUnitId(u.id)}
                      aria-pressed={active}
                      className={cn(
                        'flex min-h-[56px] w-64 shrink-0 touch-manipulation items-center justify-between gap-3 rounded-2xl px-4 py-3 text-left text-sm font-bold transition-all duration-200 active:scale-[0.98] sm:text-base lg:w-full',
                        active
                          ? cn(
                              'bg-gradient-to-r text-white shadow-lg',
                              color ? color.gradient : 'from-indigo-600 to-fuchsia-600'
                            )
                          : cn(
                              'bg-white text-slate-700 ring-1 ring-slate-200 hover:-translate-y-0.5 hover:bg-slate-50 hover:ring-indigo-300 lg:bg-transparent lg:ring-transparent lg:hover:bg-white lg:hover:shadow-sm lg:hover:ring-indigo-200'
                            ),
                        FOCUS
                      )}
                    >
                      <span className="flex min-w-0 items-center gap-2.5">
                        {color ? (
                          <span
                            className={cn(
                              'h-2.5 w-2.5 shrink-0 rounded-full bg-gradient-to-br',
                              color.gradient,
                              active && 'ring-2 ring-white/60'
                            )}
                          />
                        ) : (
                          <Layers className="h-4 w-4 shrink-0" />
                        )}
                        <span className="line-clamp-2">{u.title}</span>
                      </span>
                      <span
                        className={cn(
                          'shrink-0 rounded-full px-2 py-0.5 text-[11px] font-extrabold',
                          active ? 'bg-white/20 text-white' : 'bg-slate-100 text-slate-500'
                        )}
                      >
                        {count}
                      </span>
                    </button>
                  );
                })}
              </aside>

              <div className="min-w-0 space-y-8">
                {shownUnits.map((unit) => {
                  const color = colorAt(units.indexOf(unit));
                  const unitTopics = flowTopics(unit);
                  return (
                    <section key={unit.id} className="space-y-3">
                      <div className="flex flex-wrap items-center justify-between gap-3">
                        <div
                          className={cn(
                            'flex items-center gap-2.5 rounded-2xl bg-gradient-to-r px-5 py-3 text-white shadow-lg',
                            color.gradient
                          )}
                        >
                          <h2 className="font-headline text-xl font-black leading-tight tracking-tight sm:text-2xl">
                            {unit.title}
                          </h2>
                          <span className="rounded-full bg-white/20 px-2.5 py-0.5 text-xs font-extrabold">
                            {unitTopics.length} konu
                          </span>
                        </div>
                        {unit.hasFlowContent && (
                          <Link
                            href={lessonOf(course, unit).href}
                            onClick={() => open(lessonOf(course, unit))}
                            className={cn(
                              'flex min-h-[52px] touch-manipulation items-center gap-2 rounded-2xl bg-gradient-to-r from-indigo-600 to-fuchsia-600 px-5 text-sm font-bold text-white shadow-lg shadow-indigo-500/25 transition-all hover:-translate-y-0.5 hover:brightness-110 active:translate-y-0 active:scale-[0.98] sm:text-base',
                              FOCUS
                            )}
                          >
                            <Play className="h-5 w-5 fill-current" />
                            Ünite akışını başlat
                          </Link>
                        )}
                      </div>
                      <div className={grid}>
                        {unitTopics.map((t) => (
                          <LessonCard
                            key={t.id}
                            lesson={lessonOf(course, unit, t)}
                            color={color}
                            onOpen={open}
                          />
                        ))}
                      </div>
                    </section>
                  );
                })}
              </div>
            </div>
          </>
        )}
      </main>
    </div>
  );
}
