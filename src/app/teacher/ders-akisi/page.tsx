'use client';

import React, { useState, useEffect, useMemo, useRef } from 'react';
import Link from 'next/link';
import {
  Workflow,
  Loader2,
  Layers,
  GraduationCap,
  BookOpen,
  Home,
  FileText,
  Search,
  X,
  Play,
  Maximize2,
  Minimize2,
  Sparkles,
  ArrowUpRight,
} from 'lucide-react';
import { Button } from '@/components/ui/button';
import type { Topic, Unit, Course, SchoolClass } from '@/lib/types';
import { cn } from '@/lib/utils';
import { getFlowData } from './actions';

type EnrichedTopic = Topic & { questionCount?: number; hasFlowContent?: boolean };
type EnrichedUnit = Unit & {
  topics: EnrichedTopic[];
  questionCount?: number;
  htmlContent?: string;
  steps?: any[];
  hasFlowContent?: boolean;
};
type EnrichedCourse = Course & { units: EnrichedUnit[]; className?: string };
type EnrichedClass = SchoolClass & { courses: EnrichedCourse[] };
type CourseGroup = { title: string; courses: EnrichedCourse[] };

const CARD_ACCENTS = [
  {
    bar: 'from-cyan-400 via-sky-500 to-blue-600',
    badge: 'from-cyan-500 to-blue-600 shadow-cyan-500/25',
    hoverBorder: 'hover:border-cyan-400/50 hover:shadow-cyan-500/15',
    pill: 'text-cyan-300 bg-cyan-500/10 border-cyan-400/25',
  },
  {
    bar: 'from-emerald-400 via-teal-500 to-emerald-600',
    badge: 'from-emerald-500 to-teal-600 shadow-emerald-500/25',
    hoverBorder: 'hover:border-emerald-400/50 hover:shadow-emerald-500/15',
    pill: 'text-emerald-300 bg-emerald-500/10 border-emerald-400/25',
  },
  {
    bar: 'from-violet-400 via-purple-500 to-indigo-600',
    badge: 'from-violet-500 to-indigo-600 shadow-violet-500/25',
    hoverBorder: 'hover:border-violet-400/50 hover:shadow-violet-500/15',
    pill: 'text-violet-300 bg-violet-500/10 border-violet-400/25',
  },
  {
    bar: 'from-amber-400 via-orange-500 to-rose-500',
    badge: 'from-amber-500 to-orange-600 shadow-amber-500/25',
    hoverBorder: 'hover:border-amber-400/50 hover:shadow-amber-500/15',
    pill: 'text-amber-300 bg-amber-500/10 border-amber-400/25',
  },
  {
    bar: 'from-rose-400 via-pink-500 to-fuchsia-600',
    badge: 'from-rose-500 to-pink-600 shadow-rose-500/25',
    hoverBorder: 'hover:border-rose-400/50 hover:shadow-rose-500/15',
    pill: 'text-rose-300 bg-rose-500/10 border-rose-400/25',
  },
  {
    bar: 'from-indigo-400 via-blue-500 to-cyan-500',
    badge: 'from-indigo-500 to-blue-600 shadow-indigo-500/25',
    hoverBorder: 'hover:border-indigo-400/50 hover:shadow-indigo-500/15',
    pill: 'text-indigo-300 bg-indigo-500/10 border-indigo-400/25',
  },
];

function extractLeadingNumbers(title: string): number[] {
  if (!title) return [];
  const clean = title.trim();
  const uniteMatch = clean.match(/^Ünite\s+(\d+)/i);
  if (uniteMatch) return [parseInt(uniteMatch[1], 10)];
  const match = clean.match(/^(\d+(?:[\.\-]\d+)*)/);
  if (match) return match[1].split(/[\.\-]/).filter(Boolean).map((n) => parseInt(n, 10));
  return [];
}

function compareTitlesByLeadingNumber(titleA = '', titleB = ''): number {
  const numsA = extractLeadingNumbers(titleA);
  const numsB = extractLeadingNumbers(titleB);
  if (numsA.length > 0 && numsB.length > 0) {
    for (let i = 0; i < Math.max(numsA.length, numsB.length); i++) {
      const a = numsA[i] ?? 0;
      const b = numsB[i] ?? 0;
      if (a !== b) return a - b;
    }
  } else if (numsA.length > 0) return -1;
  else if (numsB.length > 0) return 1;
  return titleA.localeCompare(titleB, 'tr', { numeric: true, sensitivity: 'base' });
}

function formatClassLabel(name?: string): string {
  if (!name) return 'Sınıf';
  const trimmed = name.trim();
  return /^\d+$/.test(trimmed) ? `${trimmed}. Sınıf` : trimmed;
}

function getCourseTopicCount(course: EnrichedCourse): number {
  let count = 0;
  for (const unit of course.units || []) {
    if (unit.hasFlowContent) count++;
    for (const topic of unit.topics || []) {
      if (topic.hasFlowContent) count++;
    }
  }
  return count;
}

export default function DersAkisiPage() {
  const [curriculum, setCurriculum] = useState<EnrichedClass[]>([]);
  const [isLoading, setIsLoading] = useState(true);
  const [selectedCourseTitle, setSelectedCourseTitle] = useState<string>('');
  const [selectedCourseId, setSelectedCourseId] = useState<string>('');
  const [selectedUnitId, setSelectedUnitId] = useState<string>('all');
  const [searchQuery, setSearchQuery] = useState<string>('');
  const [isFullscreen, setIsFullscreen] = useState(false);

  const pageRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    const fetchData = async () => {
      setIsLoading(true);
      const isStatic = process.env.NEXT_PUBLIC_STATIC_BUILD === 'true';
      if (isStatic) {
        try {
          const res = await fetch('/curriculum/manifest.json');
          if (!res.ok) throw new Error('Manifest not found');
          const manifest = await res.json();
          setCurriculum(manifest.classGroups || []);
        } catch (error) {
          console.error('Failed to load static curriculum data:', error);
        }
      } else {
        const data = await getFlowData();
        setCurriculum(data);
      }
      setIsLoading(false);
    };
    fetchData();
  }, []);

  useEffect(() => {
    const onFsChange = () => setIsFullscreen(!!document.fullscreenElement);
    document.addEventListener('fullscreenchange', onFsChange);
    return () => document.removeEventListener('fullscreenchange', onFsChange);
  }, []);

  const toggleFullscreen = async () => {
    if (isFullscreen) {
      if (document.fullscreenElement) {
        try {
          await document.exitFullscreen();
        } catch {}
      }
      setIsFullscreen(false);
      return;
    }
    try {
      if (pageRef.current?.requestFullscreen) {
        await pageRef.current.requestFullscreen();
      }
    } catch {}
    setIsFullscreen(true);
  };

  const courseGroups: CourseGroup[] = useMemo(() => {
    if (!curriculum) return [];
    const grouped: Record<string, EnrichedCourse[]> = {};

    curriculum.forEach((cls) => {
      cls.courses?.forEach((course) => {
        const hasFlow = getCourseTopicCount(course) > 0;
        if (!hasFlow) return;

        let courseTitle = course.title;
        if (courseTitle.toUpperCase() === 'DKAB') {
          courseTitle = 'Din Kültürü ve Ahlak Bilgisi';
        } else if (courseTitle.toUpperCase() === 'SİYER') {
          courseTitle = 'Peygamberimizin Hayatı (Siyer)';
        }

        if (!grouped[courseTitle]) {
          grouped[courseTitle] = [];
        }
        grouped[courseTitle].push({ ...course, className: cls.name });
      });
    });

    return Object.keys(grouped)
      .map((title) => ({
        title,
        courses: grouped[title].sort((a, b) =>
          compareTitlesByLeadingNumber(a.className || '', b.className || '')
        ),
      }))
      .sort((a, b) => {
        if (a.title.includes('Din Kültürü')) return -1;
        if (b.title.includes('Din Kültürü')) return 1;
        return a.title.localeCompare(b.title, 'tr');
      });
  }, [curriculum]);

  // Restore saved course/class selection or default to first available
  useEffect(() => {
    if (courseGroups.length === 0) return;

    let savedTitle = '';
    let savedClass = '';
    try {
      savedTitle = localStorage.getItem('ders_akisi_course_title') || '';
      savedClass = localStorage.getItem('ders_akisi_course_id') || '';
    } catch {}

    const activeGroup =
      courseGroups.find((g) => g.title === selectedCourseTitle) ||
      courseGroups.find((g) => g.title === savedTitle) ||
      courseGroups[0];

    if (activeGroup.title !== selectedCourseTitle) {
      setSelectedCourseTitle(activeGroup.title);
    }

    const activeCourse =
      activeGroup.courses.find((c) => c.id === selectedCourseId) ||
      activeGroup.courses.find((c) => c.id === savedClass) ||
      activeGroup.courses[0];

    if (activeCourse && activeCourse.id !== selectedCourseId) {
      setSelectedCourseId(activeCourse.id);
      setSelectedUnitId('all');
    }
  }, [courseGroups, selectedCourseTitle, selectedCourseId]);

  const handleSelectCourseGroup = (title: string) => {
    setSelectedCourseTitle(title);
    setSelectedUnitId('all');
    try {
      localStorage.setItem('ders_akisi_course_title', title);
    } catch {}
    const group = courseGroups.find((g) => g.title === title);
    if (group && group.courses.length > 0) {
      const firstId = group.courses[0].id;
      setSelectedCourseId(firstId);
      try {
        localStorage.setItem('ders_akisi_course_id', firstId);
      } catch {}
    }
  };

  const handleSelectClassCourse = (courseId: string) => {
    setSelectedCourseId(courseId);
    setSelectedUnitId('all');
    try {
      localStorage.setItem('ders_akisi_course_id', courseId);
    } catch {}
  };

  const activeGroup = useMemo(
    () => courseGroups.find((g) => g.title === selectedCourseTitle) || courseGroups[0] || null,
    [courseGroups, selectedCourseTitle]
  );

  const activeCourse = useMemo(
    () => activeGroup?.courses.find((c) => c.id === selectedCourseId) || activeGroup?.courses[0] || null,
    [activeGroup, selectedCourseId]
  );

  const visibleUnits = useMemo(() => {
    if (!activeCourse) return [];
    return (activeCourse.units || [])
      .filter((u) => u.hasFlowContent || (u.topics || []).some((t) => t.hasFlowContent))
      .slice()
      .sort((a, b) => compareTitlesByLeadingNumber(a.title, b.title));
  }, [activeCourse]);

  // Search results across all classes in the active group (or all groups) when query is typed
  const normalizedQuery = searchQuery.trim().toLocaleLowerCase('tr-TR');

  const searchResults = useMemo(() => {
    if (!normalizedQuery) return [];
    const results: Array<{
      id: string;
      title: string;
      href: string;
      classLabel: string;
      courseTitle: string;
      unitTitle: string;
      isUnitFlow?: boolean;
      accentIdx: number;
    }> = [];

    courseGroups.forEach((group) => {
      group.courses.forEach((course) => {
        const cLabel = formatClassLabel(course.className);
        (course.units || []).forEach((unit, uIdx) => {
          const unitMatches = unit.title.toLocaleLowerCase('tr-TR').includes(normalizedQuery);
          if (unit.hasFlowContent && unitMatches) {
            results.push({
              id: `u-${course.id}-${unit.id}`,
              title: `${unit.title} (Ünite Akışı)`,
              href: `/teacher/presentation?courseId=${course.id}&unitId=${unit.id}&courseName=${encodeURIComponent(course.title)}&unitName=${encodeURIComponent(unit.title)}`,
              classLabel: cLabel,
              courseTitle: group.title,
              unitTitle: unit.title,
              isUnitFlow: true,
              accentIdx: uIdx,
            });
          }
          (unit.topics || []).forEach((topic, tIdx) => {
            if (!topic.hasFlowContent) return;
            const topicMatches = topic.title.toLocaleLowerCase('tr-TR').includes(normalizedQuery);
            if (topicMatches || unitMatches) {
              results.push({
                id: `t-${course.id}-${unit.id}-${topic.id}`,
                title: topic.title,
                href: `/teacher/presentation?courseId=${course.id}&unitId=${unit.id}&topicId=${topic.id}&courseName=${encodeURIComponent(course.title)}&unitName=${encodeURIComponent(unit.title)}`,
                classLabel: cLabel,
                courseTitle: group.title,
                unitTitle: unit.title,
                accentIdx: uIdx + tIdx,
              });
            }
          });
        });
      });
    });

    return results;
  }, [normalizedQuery, courseGroups]);

  const displayedUnits = useMemo(() => {
    if (selectedUnitId === 'all') return visibleUnits;
    return visibleUnits.filter((u) => u.id === selectedUnitId);
  }, [visibleUnits, selectedUnitId]);

  const totalFlowTopicsInActiveCourse = useMemo(() => {
    return activeCourse ? getCourseTopicCount(activeCourse) : 0;
  }, [activeCourse]);

  return (
    <div
      ref={pageRef}
      className={cn(
        'min-h-[100dvh] bg-slate-950 font-sans text-slate-100 relative overflow-x-hidden flex flex-col',
        isFullscreen && 'fixed inset-0 z-50 overflow-y-auto'
      )}
    >
      {/* Ambient Arka Plan Işıkları */}
      <div className="fixed inset-0 pointer-events-none z-0 overflow-hidden">
        <div className="absolute -top-40 -left-32 w-[620px] h-[620px] bg-indigo-600/15 rounded-full blur-[150px]" />
        <div className="absolute top-1/4 -right-32 w-[540px] h-[540px] bg-cyan-500/12 rounded-full blur-[150px]" />
        <div className="absolute -bottom-40 left-1/3 w-[560px] h-[560px] bg-emerald-500/10 rounded-full blur-[160px]" />
      </div>

      {/* ═══ ÜST KONTROL & BAŞLIK ÇUBUĞU ═══ */}
      <header className="sticky top-0 z-30 border-b border-white/10 bg-slate-950/80 backdrop-blur-xl">
        <div className="max-w-[1520px] mx-auto px-4 sm:px-6 lg:px-8 py-3 sm:py-4 flex flex-wrap items-center justify-between gap-3">
          {/* Sol: Marka & Başlık */}
          <div className="flex items-center gap-3 sm:gap-4 min-w-0">
            <div className="w-11 h-11 sm:w-12 sm:h-12 rounded-2xl bg-gradient-to-br from-indigo-500 via-blue-500 to-cyan-500 p-[1px] shadow-lg shadow-cyan-500/20 shrink-0">
              <div className="w-full h-full rounded-[15px] bg-slate-950/85 flex items-center justify-center">
                <Workflow className="w-5 h-5 sm:w-6 sm:h-6 text-cyan-300" />
              </div>
            </div>
            <div className="min-w-0">
              <div className="flex items-center gap-2.5 flex-wrap">
                <h1 className="text-xl sm:text-2xl md:text-3xl font-black tracking-tight text-white">
                  Ders Akışı
                </h1>
                <span className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full bg-emerald-500/15 border border-emerald-400/30 text-emerald-300 text-[11px] sm:text-xs font-bold">
                  <Sparkles className="w-3 h-3" />
                  <span>Akıllı Tahta Modu</span>
                </span>
              </div>
              <p className="text-xs sm:text-sm text-slate-400 hidden sm:block mt-0.5">
                Sınıf ve ünitenizi seçip sunuma tek dokunuşla başlayın.
              </p>
            </div>
          </div>

          {/* Sağ: Arama + Tam Ekran + Ana Panel */}
          <div className="flex items-center gap-2 sm:gap-2.5 w-full md:w-auto">
            {/* Hızlı Arama */}
            <div className="relative flex-1 md:w-72 lg:w-80">
              <Search className="w-4 h-4 text-slate-400 absolute left-3.5 top-1/2 -translate-y-1/2 pointer-events-none" />
              <input
                type="text"
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                placeholder="Konu veya ünite ara..."
                className="w-full h-11 pl-10 pr-9 rounded-xl bg-white/5 hover:bg-white/[0.07] focus:bg-slate-900 border border-white/10 focus:border-cyan-400/60 text-sm font-medium text-white placeholder:text-slate-500 outline-none transition-all"
              />
              {searchQuery && (
                <button
                  type="button"
                  onClick={() => setSearchQuery('')}
                  className="absolute right-2.5 top-1/2 -translate-y-1/2 p-1 rounded-lg text-slate-400 hover:text-white hover:bg-white/10 cursor-pointer"
                  aria-label="Aramayı temizle"
                >
                  <X className="w-4 h-4" />
                </button>
              )}
            </div>

            {/* Tam Ekran */}
            <button
              type="button"
              onClick={toggleFullscreen}
              className={cn(
                'h-11 px-3 sm:px-4 rounded-xl border font-bold text-xs sm:text-sm flex items-center gap-2 transition-all shrink-0 cursor-pointer active:scale-95',
                isFullscreen
                  ? 'bg-emerald-600/25 border-emerald-400/50 text-emerald-200 hover:bg-emerald-600/35'
                  : 'bg-white/5 hover:bg-white/10 border-white/10 text-slate-200 hover:text-white'
              )}
              title={isFullscreen ? 'Tam Ekrandan Çık' : 'Akıllı Tahta Tam Ekran'}
            >
              {isFullscreen ? (
                <Minimize2 className="w-4 h-4 text-emerald-300" />
              ) : (
                <Maximize2 className="w-4 h-4 text-cyan-300" />
              )}
              <span className="hidden sm:inline">{isFullscreen ? 'Çık' : 'Tam Ekran'}</span>
            </button>

            {/* Ana Panel */}
            <Button
              asChild
              variant="outline"
              className="h-11 px-3.5 sm:px-4 rounded-xl border-white/10 bg-white/5 hover:bg-white/10 text-slate-200 hover:text-white font-bold text-xs sm:text-sm shrink-0"
            >
              <Link href="/teacher">
                <Home className="w-4 h-4 sm:mr-2 text-indigo-300" />
                <span className="hidden sm:inline">Ana Panel</span>
              </Link>
            </Button>
          </div>
        </div>
      </header>

      {/* ═══ ANA İÇERİK ═══ */}
      <main className="flex-1 relative z-10 max-w-[1520px] w-full mx-auto px-4 sm:px-6 lg:px-8 py-5 sm:py-6 space-y-5">
        {isLoading ? (
          <div className="flex flex-col justify-center items-center h-[55vh] gap-4">
            <div className="w-16 h-16 rounded-2xl bg-cyan-500/10 border border-cyan-400/25 flex items-center justify-center">
              <Loader2 className="h-9 w-9 animate-spin text-cyan-400" />
            </div>
            <p className="text-sm sm:text-base font-semibold text-slate-400">
              Müfredat ve ders akışları hazırlanıyor...
            </p>
          </div>
        ) : courseGroups.length === 0 ? (
          <div className="text-center py-24 px-6 border border-dashed border-white/15 rounded-3xl bg-slate-900/40">
            <Layers className="h-16 w-16 mx-auto mb-4 text-slate-500 opacity-60" />
            <p className="text-xl sm:text-2xl font-bold text-slate-300">
              Gösterilecek ders materyali bulunamadı.
            </p>
          </div>
        ) : normalizedQuery ? (
          /* ═══ ARAMA SONUÇLARI GÖRÜNÜMÜ ═══ */
          <section className="space-y-4">
            <div className="flex items-center justify-between gap-3">
              <div className="flex items-center gap-2.5">
                <span className="text-sm sm:text-base font-bold text-white">
                  “{searchQuery}” için {searchResults.length} sonuç
                </span>
              </div>
              <button
                type="button"
                onClick={() => setSearchQuery('')}
                className="text-xs font-bold text-cyan-300 hover:text-cyan-200 px-3 py-1.5 rounded-lg bg-cyan-500/10 border border-cyan-400/25 cursor-pointer"
              >
                Tüm Müfredata Dön
              </button>
            </div>

            {searchResults.length === 0 ? (
              <div className="text-center py-16 px-6 rounded-3xl bg-slate-900/50 border border-white/10">
                <Search className="w-12 h-12 text-slate-500 mx-auto mb-3" />
                <p className="text-lg font-bold text-slate-300">Eşleşen konu veya ünite bulunamadı</p>
                <p className="text-sm text-slate-500 mt-1">
                  Farklı bir anahtar kelime deneyin veya aramayı temizleyin.
                </p>
              </div>
            ) : (
              <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4 gap-3.5 sm:gap-4">
                {searchResults.map((item, idx) => {
                  const accent = CARD_ACCENTS[item.accentIdx % CARD_ACCENTS.length];
                  return (
                    <Link
                      key={item.id}
                      href={item.href}
                      className={cn(
                        'group relative flex flex-col justify-between min-h-[136px] rounded-2xl p-4 sm:p-5 bg-gradient-to-br from-slate-900/95 to-slate-950/95 border border-white/10 shadow-lg transition-all duration-200 hover:-translate-y-0.5 active:scale-[0.98] overflow-hidden',
                        accent.hoverBorder
                      )}
                    >
                      <div
                        className={cn(
                          'absolute top-0 inset-x-0 h-1 bg-gradient-to-r opacity-85 group-hover:opacity-100',
                          accent.bar
                        )}
                      />
                      <div className="space-y-2.5">
                        <div className="flex items-center justify-between gap-2">
                          <span
                            className={cn(
                              'px-2.5 py-0.5 rounded-full text-[11px] font-extrabold border',
                              accent.pill
                            )}
                          >
                            {item.classLabel}
                          </span>
                          <span className="text-[11px] font-semibold text-slate-400 truncate max-w-[160px]">
                            {item.unitTitle}
                          </span>
                        </div>
                        <h3 className="text-base sm:text-lg font-extrabold text-white leading-snug line-clamp-2 group-hover:text-cyan-200 transition-colors">
                          {item.title}
                        </h3>
                      </div>

                      <div className="mt-4 pt-3 border-t border-white/5 flex items-center justify-between text-xs font-bold text-slate-400 group-hover:text-white transition-colors">
                        <span className="truncate">{item.courseTitle}</span>
                        <span className="inline-flex items-center gap-1 text-cyan-300 shrink-0">
                          <Play className="w-3.5 h-3.5 fill-current" />
                          <span>Başlat</span>
                        </span>
                      </div>
                    </Link>
                  );
                })}
              </div>
            )}
          </section>
        ) : (
          /* ═══ DERS -> SINIF -> ÜNİTE & KONU KARTLARI ═══ */
          <>
            {/* Ders Seçimi + Sınıf Seçimi Kontrol Paneli */}
            <section className="rounded-3xl bg-slate-900/70 backdrop-blur-xl border border-white/10 shadow-2xl p-3.5 sm:p-5 space-y-4">
              {/* 1. Ders Sekmeleri */}
              <div className="flex flex-wrap items-center gap-2">
                {courseGroups.map((group) => {
                  const isActive = activeGroup?.title === group.title;
                  return (
                    <button
                      key={group.title}
                      type="button"
                      onClick={() => handleSelectCourseGroup(group.title)}
                      className={cn(
                        'min-h-[44px] px-4 sm:px-5 py-2 rounded-2xl text-sm sm:text-base font-extrabold transition-all flex items-center gap-2.5 cursor-pointer active:scale-95',
                        isActive
                          ? 'bg-gradient-to-r from-indigo-600 via-blue-600 to-cyan-600 text-white shadow-lg shadow-cyan-500/20 border border-white/20'
                          : 'bg-white/5 hover:bg-white/10 text-slate-300 hover:text-white border border-white/10'
                      )}
                    >
                      <BookOpen className="w-4 h-4 shrink-0" />
                      <span>{group.title}</span>
                      <span
                        className={cn(
                          'text-xs px-2 py-0.5 rounded-full font-black',
                          isActive ? 'bg-white/20 text-white' : 'bg-black/30 text-slate-400'
                        )}
                      >
                        {group.courses.length}
                      </span>
                    </button>
                  );
                })}
              </div>

              {/* 2. Sınıf Seçimi (Büyük Dokunmatik Kartlar/Haplar) */}
              {activeGroup && (
                <div className="pt-3 border-t border-white/10 flex flex-wrap items-center gap-2 sm:gap-2.5">
                  <span className="text-xs font-extrabold uppercase tracking-wider text-slate-400 mr-1 hidden sm:inline">
                    Sınıf:
                  </span>
                  {activeGroup.courses.map((course) => {
                    const isSelected = activeCourse?.id === course.id;
                    const topicCount = getCourseTopicCount(course);
                    const rawNum = course.className?.match(/\d+/)?.[0];

                    return (
                      <button
                        key={course.id}
                        type="button"
                        onClick={() => handleSelectClassCourse(course.id)}
                        className={cn(
                          'min-h-[48px] px-3.5 sm:px-4 py-2 rounded-2xl border font-extrabold text-sm sm:text-base flex items-center gap-2.5 transition-all cursor-pointer active:scale-95',
                          isSelected
                            ? 'bg-cyan-500/20 border-cyan-400/70 text-white shadow-lg shadow-cyan-500/15 ring-1 ring-cyan-400/30'
                            : 'bg-slate-950/60 hover:bg-white/10 border-white/10 text-slate-300 hover:text-white'
                        )}
                      >
                        <span
                          className={cn(
                            'w-7 h-7 sm:w-8 sm:h-8 rounded-xl flex items-center justify-center text-xs sm:text-sm font-black shrink-0',
                            isSelected
                              ? 'bg-gradient-to-br from-cyan-400 to-blue-600 text-slate-950'
                              : 'bg-white/10 text-slate-300'
                          )}
                        >
                          {rawNum || course.className?.charAt(0) || 'S'}
                        </span>
                        <span>{formatClassLabel(course.className)}</span>
                        <span
                          className={cn(
                            'text-[11px] font-bold px-2 py-0.5 rounded-full',
                            isSelected
                              ? 'bg-cyan-400/20 text-cyan-200'
                              : 'bg-white/5 text-slate-400'
                          )}
                        >
                          {topicCount}
                        </span>
                      </button>
                    );
                  })}
                </div>
              )}

              {/* 3. Hızlı Ünite Filtre Şeridi */}
              {visibleUnits.length > 1 && (
                <div className="pt-3 border-t border-white/10 flex items-center gap-2 overflow-x-auto pb-1">
                  <button
                    type="button"
                    onClick={() => setSelectedUnitId('all')}
                    className={cn(
                      'shrink-0 h-9 px-3.5 rounded-xl text-xs sm:text-sm font-bold border transition-all cursor-pointer',
                      selectedUnitId === 'all'
                        ? 'bg-amber-500 text-slate-950 border-amber-400 shadow-sm'
                        : 'bg-white/5 hover:bg-white/10 text-slate-300 border-white/10'
                    )}
                  >
                    Tüm Üniteler ({visibleUnits.length})
                  </button>
                  {visibleUnits.map((unit) => {
                    const isUnitActive = selectedUnitId === unit.id;
                    return (
                      <button
                        key={unit.id}
                        type="button"
                        onClick={() => setSelectedUnitId(unit.id)}
                        className={cn(
                          'shrink-0 h-9 px-3.5 rounded-xl text-xs sm:text-sm font-bold border transition-all cursor-pointer max-w-[260px] truncate',
                          isUnitActive
                            ? 'bg-amber-500 text-slate-950 border-amber-400 shadow-sm'
                            : 'bg-white/5 hover:bg-white/10 text-slate-300 border-white/10'
                        )}
                        title={unit.title}
                      >
                        {unit.title}
                      </button>
                    );
                  })}
                </div>
              )}
            </section>

            {/* Aktif Sınıf Üniteleri & Konu Kartları */}
            {activeCourse && (
              <div className="space-y-5">
                <div className="flex items-center justify-between px-1">
                  <div className="flex items-center gap-2.5 text-sm sm:text-base font-bold text-slate-300">
                    <span className="w-2.5 h-2.5 rounded-full bg-cyan-400 animate-pulse" />
                    <span>
                      {activeGroup?.title} — {formatClassLabel(activeCourse.className)}
                    </span>
                  </div>
                  <span className="text-xs sm:text-sm font-bold text-slate-400">
                    {totalFlowTopicsInActiveCourse} hazır içerik
                  </span>
                </div>

                {displayedUnits.map((unit, unitIndex) => {
                  const flowTopics = (unit.topics || [])
                    .filter((t) => t.hasFlowContent)
                    .slice()
                    .sort((a, b) => compareTitlesByLeadingNumber(a.title, b.title));
                  const unitNum = extractLeadingNumbers(unit.title)[0] || unitIndex + 1;

                  return (
                    <section
                      key={unit.id}
                      className="rounded-3xl bg-slate-900/65 backdrop-blur-xl border border-white/10 shadow-2xl overflow-hidden"
                    >
                      {/* Ünite Başlığı */}
                      <div className="px-4 sm:px-6 py-4 bg-white/[0.03] border-b border-white/10 flex flex-wrap items-center justify-between gap-3">
                        <div className="flex items-center gap-3 sm:gap-4 min-w-0">
                          <div className="w-10 h-10 sm:w-11 sm:h-11 rounded-2xl bg-gradient-to-br from-indigo-500/30 to-cyan-500/30 border border-cyan-400/30 flex items-center justify-center font-black text-base sm:text-lg text-cyan-200 shrink-0">
                            {unitNum}
                          </div>
                          <div className="min-w-0">
                            <h2 className="text-lg sm:text-xl md:text-2xl font-extrabold text-white tracking-tight truncate">
                              {unit.title}
                            </h2>
                            <span className="text-xs font-semibold text-slate-400">
                              {flowTopics.length} konu akışı
                              {unit.hasFlowContent ? ' • Ünite genel akışı mevcut' : ''}
                            </span>
                          </div>
                        </div>

                        {unit.hasFlowContent && (
                          <Link
                            href={`/teacher/presentation?courseId=${activeCourse.id}&unitId=${unit.id}&courseName=${encodeURIComponent(activeCourse.title)}&unitName=${encodeURIComponent(unit.title)}`}
                            className="h-11 px-4 sm:px-5 rounded-xl bg-gradient-to-r from-amber-500 to-orange-500 hover:from-amber-400 hover:to-orange-400 text-slate-950 font-black text-xs sm:text-sm flex items-center gap-2 shadow-lg shadow-amber-500/20 transition-all active:scale-95 shrink-0"
                          >
                            <FileText className="w-4 h-4" />
                            <span>Ünite Akışını Başlat</span>
                            <ArrowUpRight className="w-4 h-4" />
                          </Link>
                        )}
                      </div>

                      {/* Konu Kartları Grid */}
                      <div className="p-4 sm:p-6">
                        {flowTopics.length > 0 ? (
                          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4 gap-3.5 sm:gap-4">
                            {flowTopics.map((topic, topicIndex) => {
                              const presentationUrl = `/teacher/presentation?courseId=${activeCourse.id}&unitId=${unit.id}&topicId=${topic.id}&courseName=${encodeURIComponent(activeCourse.title)}&unitName=${encodeURIComponent(unit.title)}`;
                              const accent =
                                CARD_ACCENTS[(topicIndex + unitIndex) % CARD_ACCENTS.length];
                              const topicNum = extractLeadingNumbers(topic.title)[0];

                              return (
                                <Link
                                  key={topic.id}
                                  href={presentationUrl}
                                  className={cn(
                                    'group relative flex flex-col justify-between min-h-[128px] sm:min-h-[140px] rounded-2xl p-4 sm:p-5 bg-gradient-to-br from-slate-800/80 via-slate-900/95 to-slate-950 border border-white/10 shadow-lg transition-all duration-200 hover:-translate-y-1 hover:shadow-2xl active:scale-[0.98] overflow-hidden',
                                    accent.hoverBorder
                                  )}
                                >
                                  {/* Üst İnce Parlak Şerit */}
                                  <div
                                    className={cn(
                                      'absolute top-0 inset-x-0 h-1 bg-gradient-to-r opacity-75 group-hover:opacity-100 transition-opacity',
                                      accent.bar
                                    )}
                                  />

                                  <div className="space-y-3">
                                    <div className="flex items-center justify-between gap-2">
                                      <div
                                        className={cn(
                                          'w-9 h-9 rounded-xl bg-gradient-to-br flex items-center justify-center text-white font-black text-sm shadow-md group-hover:scale-105 transition-transform',
                                          accent.badge
                                        )}
                                      >
                                        {topicNum ? (
                                          <span>{topicNum}</span>
                                        ) : (
                                          <GraduationCap className="w-4 h-4" />
                                        )}
                                      </div>

                                      <span
                                        className={cn(
                                          'inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full text-[11px] font-bold border',
                                          accent.pill
                                        )}
                                      >
                                        <span className="w-1.5 h-1.5 rounded-full bg-current" />
                                        <span>Sunum Hazır</span>
                                      </span>
                                    </div>

                                    <h3 className="text-base sm:text-lg font-extrabold text-white leading-snug line-clamp-2 group-hover:text-cyan-100 transition-colors">
                                      {topic.title}
                                    </h3>
                                  </div>

                                  <div className="mt-4 pt-3 border-t border-white/5 flex items-center justify-between text-xs font-bold text-slate-400 group-hover:text-white transition-colors">
                                    <span>Ders Sunumunu Aç</span>
                                    <span className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg bg-white/5 group-hover:bg-white/15 text-cyan-300 transition-all">
                                      <Play className="w-3.5 h-3.5 fill-current" />
                                      <span>Başlat</span>
                                    </span>
                                  </div>
                                </Link>
                              );
                            })}
                          </div>
                        ) : (
                          <div className="text-sm sm:text-base text-slate-400 italic py-6 text-center rounded-2xl border border-dashed border-white/10 bg-black/20">
                            {unit.hasFlowContent
                              ? 'Bu ünitenin genel ünite akışını yukarıdaki "Ünite Akışını Başlat" butonundan açabilirsiniz.'
                              : 'Bu ünitede henüz konu akışı bulunmuyor.'}
                          </div>
                        )}
                      </div>
                    </section>
                  );
                })}
              </div>
            )}
          </>
        )}
      </main>
    </div>
  );
}
