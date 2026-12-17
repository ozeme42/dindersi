'use client';

import React, { useState, useEffect, useMemo } from 'react';
import Link from 'next/link';
import { Loader2, Home, Search, X, Play, Maximize2, Minimize2 } from 'lucide-react';
import { fetchCurriculumFresh } from '@/lib/curriculum-fetch';
import type { Topic, Unit, Course, SchoolClass } from '@/lib/types';
import { cn } from '@/lib/utils';
import { getFlowData } from './actions';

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

// Her ünitenin kendi rengi var: başlık, kartlar ve ünite listesi aynı rengi kullanır.
const COLORS = [
  { solid: 'bg-sky-600', card: 'bg-sky-50 ring-sky-200 hover:ring-sky-500' },
  { solid: 'bg-emerald-600', card: 'bg-emerald-50 ring-emerald-200 hover:ring-emerald-500' },
  { solid: 'bg-violet-600', card: 'bg-violet-50 ring-violet-200 hover:ring-violet-500' },
  { solid: 'bg-orange-600', card: 'bg-orange-50 ring-orange-200 hover:ring-orange-500' },
  { solid: 'bg-rose-600', card: 'bg-rose-50 ring-rose-200 hover:ring-rose-500' },
  { solid: 'bg-teal-600', card: 'bg-teal-50 ring-teal-200 hover:ring-teal-500' },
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

function LessonCard({ lesson, note, color, onOpen }: { lesson: Lesson; note?: string; color: (typeof COLORS)[number]; onOpen: (l: Lesson) => void }) {
  return (
    <Link
      href={lesson.href}
      onClick={() => onOpen(lesson)}
      className={cn(
        'group flex min-h-[96px] items-center gap-4 rounded-2xl p-4 ring-2 transition active:scale-[0.98]',
        color.card,
        FOCUS
      )}
    >
      <span className="min-w-0 flex-1">
        <span className="line-clamp-3 text-lg font-bold leading-snug text-slate-900">{lesson.title}</span>
        {note && <span className="mt-1 block text-sm text-slate-500">{note}</span>}
      </span>
      <span className={cn('flex h-14 w-14 shrink-0 items-center justify-center rounded-full text-white', color.solid)}>
        <Play className="h-6 w-6 fill-current" />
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

  useEffect(() => {
    setTitle(read('ders_akisi_course_title'));
    setCourseId(read('ders_akisi_course_id'));
    try {
      setLast(JSON.parse(read('ders_akisi_last') || 'null'));
    } catch {}

    (async () => {
      try {
        if (process.env.NEXT_PUBLIC_STATIC_BUILD === 'true') {
          const res = await fetchCurriculumFresh('/curriculum/manifest.json');
          if (!res.ok) throw new Error('Manifest not found');
          setCurriculum((await res.json()).classGroups || []);
        } else {
          setCurriculum(await getFlowData());
        }
      } catch (error) {
        console.error('Ders akışı verisi yüklenemedi:', error);
        setFailed(true);
      } finally {
        setIsLoading(false);
      }
    })();
  }, []);

  // Tam ekran tüm belgeye uygulanır; böylece sunuma geçince kapanmaz.
  useEffect(() => {
    const sync = () => setIsFullscreen(!!document.fullscreenElement);
    sync();
    document.addEventListener('fullscreenchange', sync);
    return () => document.removeEventListener('fullscreenchange', sync);
  }, []);

  const toggleFullscreen = async () => {
    try {
      if (document.fullscreenElement) await document.exitFullscreen();
      else await document.documentElement.requestFullscreen();
    } catch {}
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
    const rank = (t: string) => (t.includes('Din Kültürü') ? 0 : 1);
    return Object.entries(map)
      .map(([name, courses]) => ({
        title: name,
        courses: courses.sort((a, b) => byTitle(a.className, b.className)),
      }))
      .sort((a, b) => rank(a.title) - rank(b.title) || byTitle(a.title, b.title));
  }, [curriculum]);

  const group = groups.find((g) => g.title === title) || groups[0];
  const course = group?.courses.find((c) => c.id === courseId) || group?.courses[0];
  const units = flowUnits(course);
  const shownUnits = unitId === 'all' ? units : units.filter((u) => u.id === unitId);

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

  const open = (lesson: Lesson) => save('ders_akisi_last', JSON.stringify(lesson));

  const pickCourse = (groupTitle: string, id: string) => {
    setTitle(groupTitle);
    setCourseId(id);
    setUnitId('all');
    save('ders_akisi_course_title', groupTitle);
    save('ders_akisi_course_id', id);
  };

  const iconButton = cn('flex h-14 w-14 shrink-0 items-center justify-center rounded-2xl bg-white/10 hover:bg-white/20', FOCUS);
  const grid = 'grid gap-3 md:grid-cols-2 2xl:grid-cols-3';

  return (
    <div className="flex min-h-[100dvh] flex-col bg-[#EEF1F6] text-slate-900">
      <header className="sticky top-0 z-30 bg-gradient-to-r from-indigo-700 via-blue-700 to-teal-600 text-white">
        <div className="mx-auto flex max-w-[1600px] flex-wrap items-center gap-3 px-4 py-3 lg:px-8">
          <Link href="/teacher" className={iconButton} aria-label="Öğretmen paneline dön">
            <Home className="h-6 w-6" />
          </Link>
          <h1 className="mr-auto font-headline text-2xl font-black">Ders Akışı</h1>
          <button type="button" onClick={toggleFullscreen} className={cn(iconButton, 'md:order-last')} aria-label={isFullscreen ? 'Tam ekrandan çık' : 'Tam ekran yap'}>
            {isFullscreen ? <Minimize2 className="h-6 w-6" /> : <Maximize2 className="h-6 w-6" />}
          </button>
          <div className="relative w-full md:w-96">
            <Search className="pointer-events-none absolute left-4 top-1/2 h-5 w-5 -translate-y-1/2 text-slate-400" />
            <input
              value={query}
              onChange={(e) => setQuery(e.target.value)}
              placeholder="Konu veya ünite ara"
              aria-label="Konu veya ünite ara"
              className={cn('h-14 w-full rounded-2xl bg-white pl-12 pr-14 text-lg text-slate-900', FOCUS)}
            />
            {query && (
              <button type="button" onClick={() => setQuery('')} aria-label="Aramayı temizle" className={cn('absolute right-1 top-1 flex h-12 w-12 items-center justify-center rounded-xl text-slate-500', FOCUS)}>
                <X className="h-5 w-5" />
              </button>
            )}
          </div>
        </div>

        {!q && group && (
          <nav aria-label="Dersler" className="mx-auto flex max-w-[1600px] gap-2 overflow-x-auto px-4 lg:px-8">
            {groups.map((g) => (
              <button
                key={g.title}
                type="button"
                onClick={() => pickCourse(g.title, g.courses[0].id)}
                aria-pressed={g === group}
                className={cn(
                  'h-14 shrink-0 rounded-t-2xl px-6 text-base font-bold',
                  g === group ? 'bg-[#EEF1F6] text-[#13294B]' : 'text-white/75 hover:bg-white/10',
                  FOCUS
                )}
              >
                {g.title}
              </button>
            ))}
          </nav>
        )}
      </header>

      <main className="mx-auto w-full max-w-[1600px] flex-1 space-y-6 px-4 py-6 lg:px-8">
        {isLoading ? (
          <div className="flex h-[50vh] flex-col items-center justify-center gap-4">
            <Loader2 className="h-12 w-12 animate-spin text-[#13294B]" />
            <p className="text-lg text-slate-600">Ders akışları hazırlanıyor</p>
          </div>
        ) : !group || !course ? (
          <p className="py-24 text-center text-xl text-slate-600">
            {failed ? 'Dersler yüklenemedi. İnternet bağlantısını kontrol edip sayfayı yenileyin.' : 'Henüz hazır ders akışı yok.'}
          </p>
        ) : q ? (
          <section className="space-y-4">
            <h2 className="text-xl font-bold">
              {results.length ? `${results.length} sonuç` : 'Sonuç bulunamadı. Daha kısa bir kelime deneyin.'}
            </h2>
            <div className={grid}>
              {results.map((r, i) => (
                <LessonCard key={r.href} lesson={r} note={r.meta} color={colorAt(i)} onOpen={open} />
              ))}
            </div>
          </section>
        ) : (
          <>
            {last && (
              <Link
                href={last.href}
                onClick={() => open(last)}
                className={cn('flex items-center gap-5 rounded-3xl bg-amber-400 p-5 text-[#13294B] active:scale-[0.99]', FOCUS)}
              >
                <span className="flex h-16 w-16 shrink-0 items-center justify-center rounded-full bg-[#13294B] text-white">
                  <Play className="h-7 w-7 fill-current" />
                </span>
                <span className="min-w-0">
                  <span className="block text-sm font-semibold">Son açılan dersi yeniden aç</span>
                  <span className="block truncate font-headline text-2xl font-black">{last.title}</span>
                  <span className="block text-sm">{last.meta}</span>
                </span>
              </Link>
            )}

            <div className="flex flex-wrap gap-3" role="group" aria-label="Sınıf seçimi">
              {group.courses.map((c, i) => (
                <button
                  key={c.id}
                  type="button"
                  onClick={() => pickCourse(group.title, c.id)}
                  aria-pressed={c === course}
                  className={cn(
                    'h-16 min-w-[128px] rounded-2xl px-6 text-xl font-black',
                    c === course ? cn(colorAt(i).solid, 'text-white shadow-lg') : cn(colorAt(i).card, 'ring-2'),
                    FOCUS
                  )}
                >
                  {classLabel(c.className)}
                </button>
              ))}
            </div>

            <div className="grid items-start gap-6 lg:grid-cols-[300px_minmax(0,1fr)]">
              <aside aria-label="Üniteler" className="flex gap-2 overflow-x-auto p-1 lg:sticky lg:top-40 lg:max-h-[calc(100dvh-11rem)] lg:flex-col lg:overflow-y-auto">
                {[{ id: 'all', title: 'Tüm üniteler' }, ...units].map((u, i) => (
                  <button
                    key={u.id}
                    type="button"
                    onClick={() => setUnitId(u.id)}
                    aria-pressed={unitId === u.id}
                    className={cn(
                      'min-h-[56px] w-64 shrink-0 rounded-2xl px-4 py-3 text-left text-base font-semibold lg:w-full',
                      unitId === u.id
                        ? cn(i ? colorAt(i - 1).solid : 'bg-indigo-700', 'text-white')
                        : cn('ring-2 ring-inset', i ? colorAt(i - 1).card : 'bg-white ring-slate-200'),
                      FOCUS
                    )}
                  >
                    {u.title}
                  </button>
                ))}
              </aside>

              <div className="min-w-0 space-y-8">
                {shownUnits.map((unit) => (
                  <section key={unit.id} className="space-y-3">
                    <div className="flex flex-wrap items-center justify-between gap-3">
                      <h2 className={cn('rounded-2xl px-5 py-3 font-headline text-2xl font-black text-white', colorAt(units.indexOf(unit)).solid)}>
                        {unit.title}
                      </h2>
                      {unit.hasFlowContent && (
                        <Link
                          href={lessonOf(course, unit).href}
                          onClick={() => open(lessonOf(course, unit))}
                          className={cn('flex h-14 items-center gap-2 rounded-2xl bg-white px-5 font-bold text-[#13294B] ring-2 ring-[#13294B]', FOCUS)}
                        >
                          <Play className="h-5 w-5 fill-current" />
                          Ünite akışını başlat
                        </Link>
                      )}
                    </div>
                    <div className={grid}>
                      {flowTopics(unit).map((t) => (
                        <LessonCard key={t.id} lesson={lessonOf(course, unit, t)} color={colorAt(units.indexOf(unit))} onOpen={open} />
                      ))}
                    </div>
                  </section>
                ))}
              </div>
            </div>
          </>
        )}
      </main>
    </div>
  );
}