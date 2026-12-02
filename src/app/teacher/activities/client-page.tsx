"use client";

import React, { useState, useMemo, useEffect, useCallback } from 'react';
import Link from 'next/link';
import { useRouter, useSearchParams } from 'next/navigation';
import { 
  Gamepad2, Search, Crosshair, Shuffle, Lightbulb, Puzzle, Skull, 
  Layers, MousePointerClick, Trophy, Link2, Pencil, BookOpen, Coins, 
  Wind, Star, Milestone, Lock, Rocket, Target, 
  Grid3x3, Swords, Castle, Users, Check, ChevronRight, 
  ChevronLeft, Sparkles, X, Play, FolderOpen, BookMarked,
  GraduationCap, Book, Layers3, Flame, Compass, ArrowLeft, Home,
  Globe, Bomb
} from 'lucide-react';
import type { EnrichedClass } from './actions';
import { cn } from '@/lib/utils';
import { Button } from '@/components/ui/button';
import { Badge } from '@/components/ui/badge';
import { Input } from '@/components/ui/input';
import { WordwallTab } from '@/components/wordwall';

// --- PASTEL ARKA PLAN IŞIKLARI ---
const PastelAmbientBackground = () => (
  <div className="fixed inset-0 pointer-events-none z-0 overflow-hidden">
    <div className="absolute -top-36 left-1/3 w-[520px] h-[360px] bg-sky-200/45 rounded-full blur-[110px]" />
    <div className="absolute top-1/3 -right-28 w-[380px] h-[380px] bg-indigo-200/35 rounded-full blur-[110px]" />
    <div className="absolute bottom-0 -left-24 w-[360px] h-[320px] bg-emerald-200/30 rounded-full blur-[100px]" />
  </div>
);

// --- OYUN TANIMLARI ---
export interface ActivityGame {
  href: string;
  label: string;
  icon: React.ComponentType<{ className?: string }>;
  color: string;
  badge?: string;
  isTeam?: boolean;
  description: string;
}

const activityTypes: ActivityGame[] = [
  { href: '/oyunlar/saatli-bomba', label: 'Saatli Bomba', icon: Bomb, color: 'red', badge: 'YENİ', isTeam: true, description: 'Doğru kabloyu kes, bombayı patlamadan imha et' },
  { href: '/oyunlar/milyoner-yarismasi', label: 'Kim 1000 Puan İster?', icon: Trophy, color: 'purple', badge: 'POPÜLER', description: 'Klasik bilgi yarışması formatı' },
  { href: '/oyunlar/yazi-tura', label: 'Gol Kralı (Yazı Tura)', icon: Coins, color: 'amber', badge: 'YENİ', description: 'Şans ve bilgi mücadelesi' },
  { href: '/oyunlar/carkifelek', label: 'Çarkıfelek', icon: Star, color: 'fuchsia', badge: 'YENİ', isTeam: true, description: 'Çarkı çevir, puanları topla' },
  { href: '/oyunlar/kavram-yarismasi', label: 'Kavram Yarışması', icon: Sparkles, color: 'pink', isTeam: true, description: 'Gruplar arası kavram düellosu' },
  { href: '/oyunlar/kutu-ac', label: 'Kutu Aç', icon: FolderOpen, color: 'indigo', isTeam: true, description: 'Şanslı kutuyu seç, soruyu yanıtla' },
  { href: '/oyunlar/siber-sifre-kirici', label: 'Siber Şifre Kırıcı', icon: Lock, color: 'emerald', badge: 'YENİ', description: 'Gizli şifreyi çöz' },
  { href: '/oyunlar/fetih-oyunu', label: 'Fetih Oyunu', icon: Castle, color: 'orange', badge: 'YENİ', isTeam: true, description: 'Bölgeleri fethet, kaleyi ele geçir' },
  { href: '/oyunlar/tirmanma-yarisi', label: 'Tırmanma Yarışı', icon: Swords, color: 'lime', badge: 'YENİ', isTeam: true, description: 'Zirveye ilk ulaşan takım kazanır' },
  { href: '/oyunlar/tornado', label: 'Tornado', icon: Wind, color: 'cyan', isTeam: true, description: 'Hızlı tempolu soru fırtınası' },
  { href: '/oyunlar/anagram-duvari', label: 'Anagram Duvarı', icon: Grid3x3, color: 'violet', badge: 'YENİ', isTeam: true, description: 'Harfleri çöz, duvarı aş' },
  { href: '/oyunlar/kelime-avi', label: 'Kelime Avı', icon: Search, color: 'teal', description: 'Tablodaki gizli kavramları bul' },
  { href: '/oyunlar/kavram-avi', label: 'Kavram Avı', icon: Crosshair, color: 'cyan', description: 'Uçan doğru kavramları hedef al' },
  { href: '/oyunlar/eslestirme', label: 'Eşleştirme', icon: Puzzle, color: 'blue', description: 'Kavramları tanımlarla eşleştir' },
  { href: '/oyunlar/cumle-olusturma', label: 'Cümle Ustası', icon: Shuffle, color: 'orange', description: 'Karışık sözcüklerden cümle kur' },
  { href: '/oyunlar/adam-asmaca', label: 'Adam Asmaca', icon: Skull, color: 'rose', description: 'Kelimeleri tahmin et' },
  { href: '/oyunlar/hafiza-kartlari', label: 'Hafıza Kartları', icon: Layers, color: 'emerald', description: 'Aynı kavram çiftlerini bul ve eşleştir' },
  { href: '/oyunlar/hedefi-vur', label: 'Hedefi Vur', icon: MousePointerClick, color: 'red', description: 'Doğru şıkka isabetli atış yap' },
  { href: '/oyunlar/bil-bakalim', label: 'Bil Bakalım', icon: Lightbulb, color: 'yellow', description: 'İpuçlarından kavramı çıkar' },
  { href: '/oyunlar/dogru-yanlis-zinciri', label: 'Seri', icon: Flame, color: 'amber', badge: 'YENİ', description: 'Kesintisiz doğru cevap serisi yakala' },
  { href: '/oyunlar/dogru-yol-kosucusu', label: 'Doğru Kapı', icon: Milestone, color: 'blue', description: 'Doğru kapıyı seç, engelleri aş' },
  { href: '/oyunlar/balon-avcisi', label: 'Balon Avcısı', icon: Target, color: 'sky', description: 'Doğru balonları patlat' },
  { href: '/oyunlar/acik-uclu-cevapla', label: 'Açık Uçlu', icon: Pencil, color: 'slate', description: 'Klasik açık uçlu değerlendirme' },
  { href: '/oyunlar/ilim-hazinesi', label: 'İlim Hazinesi', icon: BookOpen, color: 'violet', description: 'Bilgi sandığını aç' },
  { href: '/oyunlar/labirent', label: 'Labirent', icon: Puzzle, color: 'zinc', description: 'Soruları bilerek labirenti tamamla' },
];

const colorStyles: Record<string, { bg: string; border: string; glow: string; text: string; iconBg: string }> = {
  purple:  { bg: "from-purple-600 via-indigo-700 to-purple-900", border: "border-purple-400/50 hover:border-purple-300", glow: "shadow-[0_8px_25px_rgba(168,85,247,0.3)]", text: "text-purple-300", iconBg: "bg-purple-500/25 text-purple-200 border-purple-400/40" },
  amber:   { bg: "from-amber-500 via-orange-600 to-amber-800", border: "border-amber-400/50 hover:border-amber-300", glow: "shadow-[0_8px_25px_rgba(245,158,11,0.3)]", text: "text-amber-300", iconBg: "bg-amber-500/25 text-amber-200 border-amber-400/40" },
  fuchsia: { bg: "from-fuchsia-600 via-pink-600 to-purple-900", border: "border-fuchsia-400/50 hover:border-fuchsia-300", glow: "shadow-[0_8px_25px_rgba(217,70,239,0.3)]", text: "text-fuchsia-300", iconBg: "bg-fuchsia-500/25 text-fuchsia-200 border-fuchsia-400/40" },
  pink:    { bg: "from-pink-600 via-rose-600 to-pink-900", border: "border-pink-400/50 hover:border-pink-300", glow: "shadow-[0_8px_25px_rgba(244,63,94,0.3)]", text: "text-pink-300", iconBg: "bg-pink-500/25 text-pink-200 border-pink-400/40" },
  indigo:  { bg: "from-indigo-600 via-blue-700 to-indigo-950", border: "border-indigo-400/50 hover:border-indigo-300", glow: "shadow-[0_8px_25px_rgba(99,102,241,0.3)]", text: "text-indigo-300", iconBg: "bg-indigo-500/25 text-indigo-200 border-indigo-400/40" },
  emerald: { bg: "from-emerald-600 via-teal-700 to-emerald-950", border: "border-emerald-400/50 hover:border-emerald-300", glow: "shadow-[0_8px_25px_rgba(16,185,129,0.3)]", text: "text-emerald-300", iconBg: "bg-emerald-500/25 text-emerald-200 border-emerald-400/40" },
  blue:    { bg: "from-blue-600 via-cyan-700 to-blue-950", border: "border-blue-400/50 hover:border-blue-300", glow: "shadow-[0_8px_25px_rgba(59,130,246,0.3)]", text: "text-blue-300", iconBg: "bg-blue-500/25 text-blue-200 border-blue-400/40" },
  orange:  { bg: "from-orange-600 via-red-600 to-orange-950", border: "border-orange-400/50 hover:border-orange-300", glow: "shadow-[0_8px_25px_rgba(249,115,22,0.3)]", text: "text-orange-300", iconBg: "bg-orange-500/25 text-orange-200 border-orange-400/40" },
  lime:    { bg: "from-lime-600 via-emerald-700 to-lime-950", border: "border-lime-400/50 hover:border-lime-300", glow: "shadow-[0_8px_25px_rgba(132,204,22,0.3)]", text: "text-lime-300", iconBg: "bg-lime-500/25 text-lime-200 border-lime-400/40" },
  cyan:    { bg: "from-cyan-600 via-blue-600 to-cyan-950", border: "border-cyan-400/50 hover:border-cyan-300", glow: "shadow-[0_8px_25px_rgba(6,182,212,0.3)]", text: "text-cyan-300", iconBg: "bg-cyan-500/25 text-cyan-200 border-cyan-400/40" },
  violet:  { bg: "from-violet-600 via-purple-700 to-violet-950", border: "border-violet-400/50 hover:border-violet-300", glow: "shadow-[0_8px_25px_rgba(139,92,246,0.3)]", text: "text-violet-300", iconBg: "bg-violet-500/25 text-violet-200 border-violet-400/40" },
  teal:    { bg: "from-teal-600 via-emerald-700 to-teal-950", border: "border-teal-400/50 hover:border-teal-300", glow: "shadow-[0_8px_25px_rgba(20,184,166,0.3)]", text: "text-teal-300", iconBg: "bg-teal-500/25 text-teal-200 border-teal-400/40" },
  rose:    { bg: "from-rose-600 via-red-700 to-rose-950", border: "border-rose-400/50 hover:border-rose-300", glow: "shadow-[0_8px_25px_rgba(244,63,94,0.3)]", text: "text-rose-300", iconBg: "bg-rose-500/25 text-rose-200 border-rose-400/40" },
  red:     { bg: "from-red-600 via-rose-700 to-red-950", border: "border-red-400/50 hover:border-red-300", glow: "shadow-[0_8px_25px_rgba(239,68,68,0.3)]", text: "text-red-300", iconBg: "bg-red-500/25 text-red-200 border-red-400/40" },
  yellow:  { bg: "from-amber-600 via-yellow-600 to-amber-900", border: "border-amber-400/50 hover:border-amber-300", glow: "shadow-[0_8px_25px_rgba(234,179,8,0.3)]", text: "text-yellow-300", iconBg: "bg-amber-500/25 text-yellow-200 border-amber-400/40" },
  green:   { bg: "from-green-600 via-emerald-700 to-green-950", border: "border-green-400/50 hover:border-green-300", glow: "shadow-[0_8px_25px_rgba(34,197,94,0.3)]", text: "text-green-300", iconBg: "bg-green-500/25 text-green-200 border-green-400/40" },
  sky:     { bg: "from-sky-600 via-blue-600 to-sky-950", border: "border-sky-400/50 hover:border-sky-300", glow: "shadow-[0_8px_25px_rgba(14,165,233,0.3)]", text: "text-sky-300", iconBg: "bg-sky-500/25 text-sky-200 border-sky-400/40" },
  slate:   { bg: "from-slate-700 via-slate-800 to-slate-950", border: "border-slate-500/50 hover:border-slate-400", glow: "shadow-[0_8px_25px_rgba(100,116,139,0.3)]", text: "text-slate-300", iconBg: "bg-slate-600/25 text-slate-200 border-slate-500/40" },
  zinc:    { bg: "from-zinc-700 via-neutral-800 to-zinc-950", border: "border-zinc-500/50 hover:border-zinc-400", glow: "shadow-[0_8px_25px_rgba(113,113,122,0.3)]", text: "text-zinc-300", iconBg: "bg-zinc-600/25 text-zinc-200 border-zinc-500/40" },
};

const classBadgeThemes: Record<string, { active: string; idle: string; border: string }> = {
  '5': {
    active: 'bg-gradient-to-r from-sky-500 to-blue-600 text-white border-sky-600 shadow-sm',
    idle: 'bg-white text-slate-600 border-slate-200 hover:bg-sky-50 hover:text-sky-700 hover:border-sky-300',
    border: 'border-sky-200'
  },
  '6': {
    active: 'bg-gradient-to-r from-emerald-500 to-teal-600 text-white border-emerald-600 shadow-sm',
    idle: 'bg-white text-slate-600 border-slate-200 hover:bg-emerald-50 hover:text-emerald-700 hover:border-emerald-300',
    border: 'border-emerald-200'
  },
  '7': {
    active: 'bg-gradient-to-r from-violet-500 to-purple-600 text-white border-violet-600 shadow-sm',
    idle: 'bg-white text-slate-600 border-slate-200 hover:bg-violet-50 hover:text-violet-700 hover:border-violet-300',
    border: 'border-violet-200'
  },
  '8': {
    active: 'bg-gradient-to-r from-amber-500 to-orange-500 text-white border-amber-600 shadow-sm',
    idle: 'bg-white text-slate-600 border-slate-200 hover:bg-amber-50 hover:text-amber-700 hover:border-amber-300',
    border: 'border-amber-200'
  },
};

const courseGradients = [
  { active: 'bg-gradient-to-r from-indigo-500 to-blue-600 text-white border-indigo-600 shadow-sm', idle: 'bg-white text-slate-600 border-slate-200 hover:bg-indigo-50 hover:text-indigo-700' },
  { active: 'bg-gradient-to-r from-teal-500 to-emerald-600 text-white border-teal-600 shadow-sm', idle: 'bg-white text-slate-600 border-slate-200 hover:bg-teal-50 hover:text-teal-700' },
  { active: 'bg-gradient-to-r from-rose-500 to-pink-600 text-white border-rose-600 shadow-sm', idle: 'bg-white text-slate-600 border-slate-200 hover:bg-rose-50 hover:text-rose-700' },
  { active: 'bg-gradient-to-r from-amber-500 to-orange-500 text-white border-amber-600 shadow-sm', idle: 'bg-white text-slate-600 border-slate-200 hover:bg-amber-50 hover:text-amber-700' },
];

export interface FlatTopicItem {
  classId: string;
  className: string;
  grade: string;
  courseId: string;
  courseTitle: string;
  unitId: string;
  unitTitle: string;
  topicId: string;
  topicTitle: string;
}

export function ActivitiesClientPage({ data }: { data: EnrichedClass[] }) {
  const router = useRouter();
  const searchParams = useSearchParams();

  // 1. Düzleştirilmiş konular listesi
  const allFlatTopics = useMemo<FlatTopicItem[]>(() => {
    const list: FlatTopicItem[] = [];
    data.forEach(schoolClass => {
      const grade = (schoolClass as any).grade || schoolClass.name.replace(/[^0-9]/g, '');
      (schoolClass.courses || []).forEach(course => {
        (course.units || []).forEach(unit => {
          (unit.topics || []).forEach(topic => {
            list.push({
              classId: schoolClass.id,
              className: schoolClass.name,
              grade,
              courseId: course.id,
              courseTitle: course.title,
              unitId: unit.id,
              unitTitle: unit.title,
              topicId: topic.id,
              topicTitle: topic.title,
            });
          });
        });
      });
    });
    return list;
  }, [data]);

  // URL parametrelerinden konu, ünite veya derse göre otomatik eşleşen öğeyi bul
  const matchedFlatItem = useMemo(() => {
    const topicParam = searchParams.get('topicId');
    if (topicParam && topicParam !== 'all') {
      const match = allFlatTopics.find(t => t.topicId === topicParam);
      if (match) return match;
    }
    const unitParam = searchParams.get('unitId');
    if (unitParam) {
      const match = allFlatTopics.find(t => t.unitId === unitParam);
      if (match) return match;
    }
    const courseParam = searchParams.get('courseId');
    if (courseParam) {
      const match = allFlatTopics.find(t => t.courseId === courseParam);
      if (match) return match;
    }
    return null;
  }, [allFlatTopics, searchParams]);

  // --- SEÇİM STATE'LERİ ---
  const [selectedClassId, setSelectedClassId] = useState<string>(() => {
    const p = searchParams.get('classId');
    if (p && data.some(c => c.id === p)) return p;
    if (matchedFlatItem && data.some(c => c.id === matchedFlatItem.classId)) return matchedFlatItem.classId;
    return data.length > 0 ? data[0].id : "";
  });

  const selectedClass = useMemo(() => {
    return data.find(c => c.id === selectedClassId) || data[0] || null;
  }, [data, selectedClassId]);

  const courses = useMemo(() => {
    return selectedClass?.courses || [];
  }, [selectedClass]);

  const [selectedCourseId, setSelectedCourseId] = useState<string>(() => {
    const p = searchParams.get('courseId');
    if (p && courses.some(c => c.id === p)) return p;
    return courses.length > 0 ? courses[0].id : "";
  });

  useEffect(() => {
    if (courses.length > 0 && !courses.some(c => c.id === selectedCourseId)) {
      setSelectedCourseId(courses[0].id);
    }
  }, [courses, selectedCourseId]);

  const selectedCourse = useMemo(() => {
    return courses.find(c => c.id === selectedCourseId) || courses[0] || null;
  }, [courses, selectedCourseId]);

  const units = useMemo(() => {
    return selectedCourse?.units || [];
  }, [selectedCourse]);

  const [selectedUnitId, setSelectedUnitId] = useState<string>(() => {
    const p = searchParams.get('unitId');
    if (p && units.some(u => u.id === p)) return p;
    return units.length > 0 ? units[0].id : "";
  });

  useEffect(() => {
    if (units.length > 0 && !units.some(u => u.id === selectedUnitId)) {
      setSelectedUnitId(units[0].id);
    }
  }, [units, selectedUnitId]);

  const selectedUnit = useMemo(() => {
    return units.find(u => u.id === selectedUnitId) || units[0] || null;
  }, [units, selectedUnitId]);

  const topics = useMemo(() => {
    return selectedUnit?.topics || [];
  }, [selectedUnit]);

  const [selectedTopicId, setSelectedTopicId] = useState<string>(() => {
    const p = searchParams.get('topicId');
    if (p === 'all') return 'all';
    if (p && topics.some(t => t.id === p)) return p;
    return topics.length > 0 ? topics[0].id : (p === 'all' ? 'all' : (topics[0]?.id || 'all'));
  });

  useEffect(() => {
    if (selectedTopicId === 'all') return;
    if (topics.length > 0 && !topics.some(t => t.id === selectedTopicId)) {
      setSelectedTopicId(topics[0].id);
    }
  }, [topics, selectedTopicId]);

  const selectedTopic = useMemo(() => {
    if (selectedTopicId === 'all') {
      return {
        id: 'all',
        title: 'Tüm Konular (Genel Etkinlikler)',
        unitId: selectedUnit?.id || '',
      };
    }
    return topics.find(t => t.id === selectedTopicId) || topics[0] || null;
  }, [topics, selectedTopicId, selectedUnit]);

  // URL searchParams değiştiğinde seçimi otomatik olarak senkronize et
  useEffect(() => {
    const classParam = searchParams.get('classId');
    const courseParam = searchParams.get('courseId');
    const unitParam = searchParams.get('unitId');
    const topicParam = searchParams.get('topicId');

    if (!classParam && !courseParam && !unitParam && !topicParam) return;

    let targetClassId = classParam;
    let targetCourseId = courseParam;
    let targetUnitId = unitParam;
    let targetTopicId = topicParam;

    if (topicParam && topicParam !== 'all') {
      const match = allFlatTopics.find(t => t.topicId === topicParam);
      if (match) {
        targetClassId = targetClassId || match.classId;
        targetCourseId = targetCourseId || match.courseId;
        targetUnitId = targetUnitId || match.unitId;
      }
    } else if (unitParam) {
      const match = allFlatTopics.find(t => t.unitId === unitParam);
      if (match) {
        targetClassId = targetClassId || match.classId;
        targetCourseId = targetCourseId || match.courseId;
      }
    } else if (courseParam) {
      const match = allFlatTopics.find(t => t.courseId === courseParam);
      if (match) {
        targetClassId = targetClassId || match.classId;
      }
    }

    if (targetClassId && data.some(c => c.id === targetClassId)) {
      setSelectedClassId(targetClassId);
    }
    if (targetCourseId) {
      setSelectedCourseId(targetCourseId);
    }
    if (targetUnitId) {
      setSelectedUnitId(targetUnitId);
    }
    if (targetTopicId) {
      setSelectedTopicId(targetTopicId);
    }
  }, [searchParams, data, allFlatTopics]);

  // Canlı arama
  const [searchQuery, setSearchQuery] = useState("");

  const searchResults = useMemo(() => {
    const q = searchQuery.trim().toLocaleLowerCase('tr-TR');
    if (!q) return [];
    return allFlatTopics.filter(item => {
      const combined = `${item.className} ${item.courseTitle} ${item.unitTitle} ${item.topicTitle}`.toLocaleLowerCase('tr-TR');
      return combined.includes(q);
    });
  }, [allFlatTopics, searchQuery]);

  // Ana sekme seçimi: 'games' (Dersi Oyunları) veya 'wordwall' (Wordwall Canlı)
  const [activeMainTab, setActiveMainTab] = useState<'games' | 'wordwall'>(() => {
    const tabParam = searchParams.get('tab');
    return tabParam === 'wordwall' ? 'wordwall' : 'games';
  });

  const handleTabSwitch = (tab: 'games' | 'wordwall') => {
    setActiveMainTab(tab);
    if (typeof window !== 'undefined') {
      const params = new URLSearchParams(window.location.search);
      params.set('tab', tab);
      window.history.replaceState(null, '', `?${params.toString()}`);
    }
  };

  // URL senkronizasyonu
  const updateUrl = useCallback((classId: string, courseId: string, unitId: string, topicId: string, courseName: string, unitName: string, topicName: string) => {
    const params = new URLSearchParams(typeof window !== 'undefined' ? window.location.search : '');
    params.set('classId', classId);
    params.set('courseId', courseId);
    params.set('unitId', unitId);
    params.set('topicId', topicId);
    params.set('courseName', courseName);
    params.set('unitName', unitName);
    params.set('topicName', topicName);
    params.set('tab', activeMainTab);
    if (typeof window !== 'undefined') {
      window.history.replaceState(null, '', `?${params.toString()}`);
    }
  }, [activeMainTab]);

  const handleSelectClass = (cls: EnrichedClass) => {
    setSelectedClassId(cls.id);
    const firstCourse = cls.courses[0];
    if (firstCourse) {
      setSelectedCourseId(firstCourse.id);
      const firstUnit = firstCourse.units[0];
      if (firstUnit) {
        setSelectedUnitId(firstUnit.id);
        const firstTopic = firstUnit.topics[0];
        const newTopicId = firstTopic ? firstTopic.id : 'all';
        setSelectedTopicId(newTopicId);
        updateUrl(cls.id, firstCourse.id, firstUnit.id, newTopicId, firstCourse.title, firstUnit.title, firstTopic ? firstTopic.title : 'Tüm Konular');
      } else {
        setSelectedUnitId('');
        setSelectedTopicId('all');
        updateUrl(cls.id, firstCourse.id, '', 'all', firstCourse.title, '', '');
      }
    } else {
      setSelectedCourseId('');
      setSelectedUnitId('');
      setSelectedTopicId('all');
      updateUrl(cls.id, '', '', 'all', '', '', '');
    }
  };

  const handleSelectCourse = (crs: any) => {
    setSelectedCourseId(crs.id);
    const firstUnit = crs.units[0];
    if (firstUnit) {
      setSelectedUnitId(firstUnit.id);
      const firstTopic = firstUnit.topics[0];
      const newTopicId = firstTopic ? firstTopic.id : 'all';
      setSelectedTopicId(newTopicId);
      updateUrl(selectedClass?.id || '', crs.id, firstUnit.id, newTopicId, crs.title, firstUnit.title, firstTopic ? firstTopic.title : 'Tüm Konular');
    } else {
      setSelectedUnitId('');
      setSelectedTopicId('all');
      updateUrl(selectedClass?.id || '', crs.id, '', 'all', crs.title, '', '');
    }
  };

  const handleSelectUnit = (unit: any) => {
    setSelectedUnitId(unit.id);
    const firstTopic = unit.topics[0];
    const newTopicId = firstTopic ? firstTopic.id : 'all';
    setSelectedTopicId(newTopicId);
    updateUrl(selectedClass?.id || '', selectedCourse?.id || '', unit.id, newTopicId, selectedCourse?.title || '', unit.title, firstTopic ? firstTopic.title : 'Tüm Konular');
  };

  const handleSelectTopic = (topicId: string, topicTitle: string) => {
    setSelectedTopicId(topicId);
    updateUrl(selectedClass?.id || '', selectedCourse?.id || '', selectedUnit?.id || '', topicId, selectedCourse?.title || '', selectedUnit?.title || '', topicTitle);
  };

  const handleSelectFromSearch = (item: FlatTopicItem) => {
    setSelectedClassId(item.classId);
    setSelectedCourseId(item.courseId);
    setSelectedUnitId(item.unitId);
    setSelectedTopicId(item.topicId);
    setSearchQuery("");
    updateUrl(item.classId, item.courseId, item.unitId, item.topicId, item.courseTitle, item.unitTitle, item.topicTitle);
  };

  // Sıralı gezinme
  const currentTopicIndex = useMemo(() => {
    if (!selectedTopic || selectedTopicId === 'all') return -1;
    return topics.findIndex(t => t.id === selectedTopic.id);
  }, [topics, selectedTopic, selectedTopicId]);

  const prevTopic = currentTopicIndex > 0 ? topics[currentTopicIndex - 1] : null;
  const nextTopic = currentTopicIndex >= 0 && currentTopicIndex < topics.length - 1 ? topics[currentTopicIndex + 1] : null;

  const handlePrevTopic = () => {
    if (prevTopic) {
      handleSelectTopic(prevTopic.id, prevTopic.title);
    }
  };

  const handleNextTopic = () => {
    if (nextTopic) {
      handleSelectTopic(nextTopic.id, nextTopic.title);
    }
  };

  // Oyun filtresi
  const [gameCategory, setGameCategory] = useState<'all' | 'team' | 'solo'>('all');
  const [gameFilterQuery, setGameFilterQuery] = useState("");

  const filteredGames = useMemo(() => {
    return activityTypes.filter(game => {
      if (gameCategory === 'team' && !game.isTeam) return false;
      if (gameCategory === 'solo' && game.isTeam) return false;
      if (gameFilterQuery.trim()) {
        const q = gameFilterQuery.toLocaleLowerCase('tr-TR');
        return game.label.toLocaleLowerCase('tr-TR').includes(q) || game.description.toLocaleLowerCase('tr-TR').includes(q);
      }
      return true;
    });
  }, [gameCategory, gameFilterQuery]);

  const buildGameUrl = (activity: ActivityGame) => {
    if (!selectedClass || !selectedCourse || !selectedUnit) return '#';
    const isAll = selectedTopicId === 'all' || !selectedTopic;
    const topicIdVal = isAll ? 'all' : selectedTopic.id;
    const topicNameVal = isAll ? 'Tüm Konular' : selectedTopic.title;

    const params = new URLSearchParams({
      classId: selectedClass.id || '',
      courseId: selectedCourse.id || '',
      unitId: selectedUnit.id || '',
      topicId: topicIdVal,
      courseName: selectedCourse.title || '',
      unitName: selectedUnit.title || '',
      topicName: topicNameVal,
      isStatic: 'false'
    });

    return `${activity.href}/oyun?${params.toString()}`;
  };

  const isAllUnitSelected = selectedTopicId === 'all';
  const gradeKey = selectedClass?.name.replace(/[^0-9]/g, '') || '5';
  const currentGradeTheme = classBadgeThemes[gradeKey] || classBadgeThemes['5'];

  const effectiveWordwallTopicId = useMemo(() => {
    if (selectedTopicId && selectedTopicId !== 'all') return selectedTopicId;
    return topics[0]?.id || '';
  }, [selectedTopicId, topics]);

  const effectiveWordwallTopicTitle = useMemo(() => {
    if (selectedTopicId && selectedTopicId !== 'all') return selectedTopic?.title || '';
    return topics[0]?.title || 'Seçili Konu';
  }, [selectedTopicId, selectedTopic, topics]);

  return (
    <div className="min-h-[100dvh] pb-16 bg-gradient-to-b from-[#eff6ff] via-[#f7faff] to-[#eef2ff] text-slate-900 relative overflow-x-clip">
      <PastelAmbientBackground />

      {/* STICKY ÜST BAR */}
      <header className="sticky top-0 z-40 border-b border-slate-200/80 bg-white/85 backdrop-blur-2xl shadow-[0_2px_12px_-4px_rgba(15,23,42,0.06)]">
        <div className="max-w-7xl mx-auto px-3.5 sm:px-6 lg:px-8 py-2.5">
          <div className="flex flex-wrap items-center justify-between gap-2.5">
            <div className="flex items-center gap-2.5 min-w-0">
              <Link
                href="/teacher"
                className="w-9 h-9 sm:w-10 sm:h-10 rounded-xl bg-white hover:bg-slate-50 border-2 border-slate-200 border-b-[3px] border-b-slate-300 text-slate-600 hover:text-slate-900 flex items-center justify-center shrink-0 transition-all active:translate-y-[1px]"
                title="Öğretmen Paneline Dön"
                aria-label="Öğretmen Paneline Dön"
              >
                <ArrowLeft className="w-4 h-4 sm:w-5 sm:h-5" />
              </Link>

              <div className="w-9 h-9 sm:w-10 sm:h-10 rounded-xl bg-gradient-to-br from-rose-500 to-pink-600 flex items-center justify-center text-white shadow-sm shrink-0">
                <Gamepad2 className="w-5 h-5" />
              </div>

              <div className="min-w-0">
                <div className="flex items-center gap-2">
                  <span className="text-sm sm:text-lg font-headline font-black text-slate-900 truncate">
                    Etkinlik Merkezi
                  </span>
                  <span className="hidden sm:inline-flex items-center gap-1 text-[10px] font-black px-2 py-0.5 rounded-lg bg-sky-50 text-sky-700 border border-sky-200">
                    {activeMainTab === 'games' ? (
                      <>
                        <Flame className="w-3 h-3 text-sky-500" /> {activityTypes.length} OYUN
                      </>
                    ) : (
                      <>
                        <Globe className="w-3 h-3 text-sky-500" /> WORDWALL CANLI
                      </>
                    )}
                  </span>
                </div>
                <div className="text-[11px] text-slate-500 flex items-center gap-1.5 font-semibold truncate">
                  <span className="text-sky-700 font-bold">{selectedClass?.name || 'Sınıf'}</span>
                  <span>•</span>
                  <span className="truncate">{selectedCourse?.title || 'Ders'}</span>
                </div>
              </div>
            </div>

            <div className="flex flex-wrap items-center gap-2 w-full sm:w-auto justify-between sm:justify-end">
              <div className="flex items-center gap-1 bg-slate-100 p-1 rounded-xl border border-slate-200">
                <button
                  onClick={handlePrevTopic}
                  disabled={!prevTopic}
                  title={prevTopic ? `Önceki: ${prevTopic.title}` : 'İlk konu'}
                  className="h-7 px-2 rounded-lg text-xs font-bold text-slate-700 hover:bg-white disabled:opacity-35 disabled:pointer-events-none transition-all flex items-center gap-1 cursor-pointer"
                >
                  <ChevronLeft className="w-4 h-4 text-sky-600" />
                  <span className="hidden md:inline">Önceki</span>
                </button>
                <div className="w-[1px] h-4 bg-slate-300" />
                <button
                  onClick={handleNextTopic}
                  disabled={!nextTopic}
                  title={nextTopic ? `Sonraki: ${nextTopic.title}` : 'Son konu'}
                  className="h-7 px-2 rounded-lg text-xs font-bold text-slate-700 hover:bg-white disabled:opacity-35 disabled:pointer-events-none transition-all flex items-center gap-1 cursor-pointer"
                >
                  <span className="hidden md:inline">Sonraki</span>
                  <ChevronRight className="w-4 h-4 text-sky-600" />
                </button>
              </div>

              <div className="relative flex-1 sm:w-56">
                <Search className="w-3.5 h-3.5 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none" />
                <Input
                  value={searchQuery}
                  onChange={(e) => setSearchQuery(e.target.value)}
                  placeholder="Konu ara..."
                  className="pl-8 pr-7 h-9 text-xs rounded-xl bg-slate-50 border-slate-200 text-slate-900 placeholder:text-slate-400 focus-visible:ring-sky-400"
                />
                {searchQuery && (
                  <button
                    onClick={() => setSearchQuery("")}
                    className="absolute right-2.5 top-1/2 -translate-y-1/2 text-slate-400 hover:text-slate-700 cursor-pointer"
                  >
                    <X className="w-3.5 h-3.5" />
                  </button>
                )}
              </div>
            </div>
          </div>
        </div>
      </header>

      {/* ANA İÇERİK */}
      <main className="max-w-7xl mx-auto px-3.5 sm:px-6 lg:px-8 pt-5 relative z-10 space-y-4">
        {searchQuery.trim().length > 0 && (
          <div className="rounded-3xl border-2 border-sky-200 bg-white p-4 shadow-md animate-in fade-in-50 duration-200">
            <div className="flex items-center justify-between mb-3 pb-2 border-b border-slate-100">
              <div className="flex items-center gap-2 text-xs font-extrabold text-sky-700">
                <Search className="w-4 h-4" />
                <span>&ldquo;{searchQuery}&rdquo; için {searchResults.length} konu bulundu</span>
              </div>
              <button onClick={() => setSearchQuery("")} className="text-xs font-bold text-slate-500 hover:text-slate-900 px-2 py-0.5 rounded-lg hover:bg-slate-100 cursor-pointer">
                Kapat
              </button>
            </div>

            {searchResults.length > 0 ? (
              <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-2.5 max-h-64 overflow-y-auto pr-1">
                {searchResults.map((item) => (
                  <button
                    key={`${item.classId}-${item.courseId}-${item.unitId}-${item.topicId}`}
                    onClick={() => handleSelectFromSearch(item)}
                    className="text-left p-3 rounded-2xl border-2 border-slate-200 bg-slate-50/70 hover:bg-sky-50 hover:border-sky-300 transition-all flex flex-col gap-1 group cursor-pointer"
                  >
                    <div className="flex items-center gap-1.5">
                      <span className="text-[10px] font-black bg-sky-600 text-white px-2 py-0.5 rounded-md">
                        {item.className}
                      </span>
                      <span className="text-[11px] font-bold text-slate-500 truncate">
                        {item.courseTitle}
                      </span>
                    </div>
                    <div className="text-xs sm:text-sm font-extrabold text-slate-900 group-hover:text-sky-700 transition-colors">
                      {item.topicTitle}
                    </div>
                    <div className="text-[10px] text-slate-500 truncate">{item.unitTitle}</div>
                  </button>
                ))}
              </div>
            ) : (
              <div className="text-center py-6 text-xs font-semibold text-slate-500">
                Aradığınız kavramla eşleşen bir konu bulunamadı.
              </div>
            )}
          </div>
        )}

        {/* MÜFREDAT SEÇİM KARTI */}
        <div className="rounded-3xl border-2 border-slate-200/90 border-b-[5px] border-b-slate-300/80 bg-white p-3.5 sm:p-4 shadow-sm space-y-3">
          <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-2.5">
            <div className="flex items-center gap-1.5 flex-wrap">
              <span className="text-[11px] font-black tracking-wider uppercase text-slate-500 px-1 flex items-center gap-1">
                <GraduationCap className="w-3.5 h-3.5 text-sky-600" /> Sınıf:
              </span>
              <div className="flex flex-wrap items-center gap-1.5 bg-slate-100 p-1 rounded-xl border border-slate-200">
                {data.map((schoolClass) => {
                  const isSelected = schoolClass.id === selectedClassId;
                  const gradeNum = schoolClass.name.replace(/[^0-9]/g, '');
                  const theme = classBadgeThemes[gradeNum] || classBadgeThemes['5'];

                  return (
                    <button
                      key={schoolClass.id}
                      onClick={() => handleSelectClass(schoolClass)}
                      className={cn(
                        "h-8 px-3 rounded-lg text-xs font-black transition-all flex items-center gap-1.5 border",
                        isSelected
                          ? theme.active
                          : theme.idle
                      )}
                    >
                      <span>{schoolClass.name}</span>
                      {isSelected && <Check className="w-3 h-3 ml-0.5" />}
                    </button>
                  );
                })}
              </div>
            </div>

            {/* SAĞ: Ders Seçimi */}
            {courses.length > 0 && (
              <div className="flex items-center gap-1.5 overflow-x-auto custom-scrollbar flex-1 lg:justify-end">
                <span className="text-[11px] font-black tracking-wider uppercase text-slate-400 px-1 flex-shrink-0 flex items-center gap-1">
                  <Book className="w-3.5 h-3.5 text-purple-400" /> Ders:
                </span>
                <div className="flex items-center gap-1.5 overflow-x-auto custom-scrollbar py-0.5">
                  {courses.map((course, idx) => {
                    const isSelected = course.id === selectedCourseId;
                    const theme = courseGradients[idx % courseGradients.length];

                    return (
                      <button
                        key={course.id}
                        onClick={() => handleSelectCourse(course)}
                        className={cn(
                          "h-8 px-3 rounded-lg text-xs font-bold whitespace-nowrap transition-all border flex items-center gap-1.5 flex-shrink-0",
                          isSelected
                            ? theme.active
                            : theme.idle
                        )}
                      >
                        <span>{course.title}</span>
                        {isSelected && <Check className="w-3 h-3" />}
                      </button>
                    );
                  })}
                </div>
              </div>
            )}
          </div>

          {/* 2. SATIR: ÜNİTELER */}
          {units.length > 0 && (
            <div className="flex items-center gap-2 overflow-x-auto no-scrollbar pt-2.5 border-t border-slate-100">
              <span className="text-[11px] font-black tracking-wider uppercase text-slate-500 px-1 flex-shrink-0 flex items-center gap-1">
                <Layers3 className="w-3.5 h-3.5 text-emerald-600" /> Ünite:
              </span>
              <div className="flex items-center gap-1.5 overflow-x-auto no-scrollbar flex-1 py-0.5">
                {units.map((unit) => {
                  const isSelected = unit.id === selectedUnitId;
                  return (
                    <button
                      key={unit.id}
                      onClick={() => handleSelectUnit(unit)}
                      className={cn(
                        "h-8 px-3 rounded-xl text-xs font-bold whitespace-nowrap transition-all border flex items-center gap-1.5 flex-shrink-0 cursor-pointer",
                        isSelected
                          ? "bg-gradient-to-r from-emerald-500 to-teal-600 text-white border-emerald-600 shadow-sm"
                          : "bg-slate-50 text-slate-700 border-slate-200 hover:border-emerald-300 hover:bg-emerald-50/50"
                      )}
                    >
                      <span className="truncate max-w-[260px] sm:max-w-[340px]">{unit.title}</span>
                      {isSelected && <Check className="w-3 h-3 flex-shrink-0" />}
                    </button>
                  );
                })}
              </div>
            </div>
          )}

          {/* 3. SATIR: KONULAR */}
          {selectedUnit && (
            <div className="flex flex-col sm:flex-row sm:items-start justify-between gap-2.5 pt-2.5 border-t border-slate-100">
              <div className="flex items-center gap-1.5 flex-wrap flex-1 py-0.5">
                <span className="text-[11px] font-black tracking-wider uppercase text-slate-500 px-1 flex-shrink-0 flex items-center gap-1 self-center">
                  <Target className="w-3.5 h-3.5 text-amber-500" /> Konu:
                </span>

                <button
                  onClick={() => {
                    setSelectedTopicId('all');
                    updateUrl(selectedClass?.id || '', selectedCourse?.id || '', selectedUnit.id, 'all', selectedCourse?.title || '', selectedUnit.title, 'Tüm Konular');
                  }}
                  className={cn(
                    "h-8 px-3 rounded-xl text-xs font-black whitespace-nowrap transition-all flex items-center gap-1.5 border shrink-0 cursor-pointer",
                    isAllUnitSelected
                      ? "bg-amber-400 text-slate-950 border-amber-500 shadow-sm"
                      : "bg-amber-50 text-amber-800 border-amber-200 hover:bg-amber-100"
                  )}
                >
                  <Sparkles className="w-3.5 h-3.5" />
                  <span>Tüm Ünite (Karma)</span>
                  {isAllUnitSelected && <Check className="w-3.5 h-3.5 ml-0.5" />}
                </button>

                {topics.map((topic) => {
                  const isSelected = selectedTopicId === topic.id;
                  return (
                    <button
                      key={topic.id}
                      onClick={() => handleSelectTopic(topic.id, topic.title)}
                      className={cn(
                        "h-8 px-3 rounded-xl text-xs font-bold transition-all flex items-center gap-1.5 border cursor-pointer",
                        isSelected
                          ? "bg-sky-600 text-white border-sky-600 shadow-sm"
                          : "bg-slate-50 text-slate-700 border-slate-200 hover:border-sky-300 hover:bg-sky-50/50"
                      )}
                    >
                      <span className={cn("w-1.5 h-1.5 rounded-full flex-shrink-0", isSelected ? "bg-white" : "bg-slate-400")} />
                      <span className="truncate max-w-[260px] sm:max-w-[360px]">{topic.title}</span>
                      {isSelected && <Check className="w-3 h-3 flex-shrink-0" />}
                    </button>
                  );
                })}
              </div>

              <div className="flex items-center gap-1 flex-shrink-0 self-end sm:self-start pt-0.5">
                <Button
                  size="sm"
                  variant="outline"
                  onClick={handlePrevTopic}
                  disabled={!prevTopic}
                  className="h-8 px-2.5 rounded-xl text-xs font-bold bg-white border-slate-200 text-slate-700 hover:bg-slate-50"
                  title={prevTopic ? `Önceki: ${prevTopic.title}` : 'İlk konu'}
                >
                  <ChevronLeft className="w-3.5 h-3.5 mr-0.5 text-sky-600" />
                  <span className="hidden sm:inline">Önceki</span>
                </Button>
                <Button
                  size="sm"
                  variant="outline"
                  onClick={handleNextTopic}
                  disabled={!nextTopic}
                  className="h-8 px-2.5 rounded-xl text-xs font-bold bg-white border-slate-200 text-slate-700 hover:bg-slate-50"
                  title={nextTopic ? `Sonraki: ${nextTopic.title}` : 'Son konu'}
                >
                  <span className="hidden sm:inline">Sonraki</span>
                  <ChevronRight className="w-3.5 h-3.5 ml-0.5 text-sky-600" />
                </Button>
              </div>
            </div>
          )}
        </div>

        {/* ANA SEKME GEÇİŞİ */}
        <div className="flex items-center gap-2 p-1.5 rounded-2xl bg-white border-2 border-slate-200 shadow-sm">
          <button
            onClick={() => handleTabSwitch('games')}
            className={cn(
              "flex-1 flex items-center justify-center gap-2 py-2.5 px-4 rounded-xl font-black text-xs sm:text-sm transition-all cursor-pointer",
              activeMainTab === 'games'
                ? "bg-gradient-to-r from-sky-500 to-indigo-600 text-white shadow-sm"
                : "text-slate-600 hover:text-slate-900 hover:bg-slate-50"
            )}
          >
            <Gamepad2 className="w-4 h-4 sm:w-5 sm:h-5" />
            <span>DERS OYUNLARI</span>
            <span className={cn(
              "text-[10px] px-2 py-0.5 rounded-full font-black",
              activeMainTab === 'games' ? "bg-white/20 text-white" : "bg-slate-100 text-slate-600"
            )}>
              {activityTypes.length}
            </span>
          </button>

          <button
            onClick={() => handleTabSwitch('wordwall')}
            className={cn(
              "flex-1 flex items-center justify-center gap-2 py-2.5 px-4 rounded-xl font-black text-xs sm:text-sm transition-all cursor-pointer",
              activeMainTab === 'wordwall'
                ? "bg-gradient-to-r from-sky-500 to-blue-600 text-white shadow-sm"
                : "text-slate-600 hover:text-slate-900 hover:bg-slate-50"
            )}
          >
            <Globe className="w-4 h-4 sm:w-5 sm:h-5" />
            <span>WORDWALL ETKİNLİKLERİ</span>
            <span className="text-[10px] px-2 py-0.5 rounded-full font-black bg-amber-400 text-slate-950">
              CANLI
            </span>
          </button>
        </div>

        {/* SEKME İÇERİKLERİ */}
        {activeMainTab === 'wordwall' ? (
          <div className="space-y-4">
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2.5 bg-white p-3.5 rounded-2xl border-2 border-slate-200 shadow-sm">
              <div className="flex items-center gap-2 flex-wrap text-xs">
                <span className="font-black uppercase tracking-wider text-slate-500">Seçili Konu:</span>
                <span className="font-black px-2 py-0.5 rounded-lg bg-sky-50 text-sky-700 border border-sky-200">
                  {selectedClass?.name}
                </span>
                <span className="text-slate-400 font-bold">›</span>
                <span className="font-bold text-indigo-700">{selectedCourse?.title}</span>
                <span className="text-slate-400 font-bold">›</span>
                <span className="font-bold text-emerald-700">{selectedUnit?.title}</span>
                <span className="text-slate-400 font-bold">›</span>
                <span className="font-black text-slate-900">{effectiveWordwallTopicTitle}</span>
              </div>

              {selectedTopicId === 'all' && topics.length > 0 && (
                <span className="text-[11px] text-amber-800 font-bold inline-flex items-center gap-1 bg-amber-50 px-2.5 py-1 rounded-lg border border-amber-200">
                  <Sparkles className="w-3.5 h-3.5" /> Ünitenin ilk konusunun Wordwall etkinlikleri gösteriliyor
                </span>
              )}
            </div>

            <WordwallTab
              topicId={effectiveWordwallTopicId}
              topicName={effectiveWordwallTopicTitle}
              courseName={selectedCourse?.title}
              unitName={selectedUnit?.title}
              grade={gradeKey}
              darkMode={false}
            />
          </div>
        ) : (
          <div className="space-y-4">
            {/* Wordwall Geçiş Banner */}
            <button
              onClick={() => handleTabSwitch('wordwall')}
              className="w-full p-3.5 rounded-2xl bg-white border-2 border-sky-200 hover:border-sky-400 transition-all flex items-center justify-between text-left group shadow-sm cursor-pointer"
            >
              <div className="flex items-center gap-3 min-w-0">
                <div className="w-10 h-10 rounded-xl bg-gradient-to-br from-sky-500 to-indigo-600 flex items-center justify-center text-white shrink-0 shadow-sm">
                  <Globe className="w-5 h-5" />
                </div>
                <div className="min-w-0">
                  <div className="flex items-center gap-2">
                    <span className="text-xs sm:text-sm font-black text-slate-900 group-hover:text-sky-700 transition-colors truncate">
                      Wordwall Etkinliklerini Canlı Oyna
                    </span>
                    <span className="text-[9px] font-black px-1.5 py-0.5 rounded bg-sky-50 text-sky-700 border border-sky-200 shrink-0">
                      Wordwall
                    </span>
                  </div>
                  <p className="text-[11px] text-slate-500 line-clamp-1">
                    {effectiveWordwallTopicTitle} için hazırlanmış şablonları doğrudan ekranda açın.
                  </p>
                </div>
              </div>
              <div className="flex items-center gap-1 text-xs font-extrabold text-sky-600 shrink-0 pl-2">
                <span className="hidden sm:inline">Wordwall</span>
                <ChevronRight className="w-4 h-4" />
              </div>
            </button>

            {/* Aktif Konu & Oyun Filtre Barı */}
            <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-3 bg-white p-3.5 rounded-2xl border-2 border-slate-200 shadow-sm">
              <div className="flex items-center gap-2 flex-wrap text-xs">
                <span className="font-black uppercase tracking-wider text-slate-500">Seçili İçerik:</span>
                <span className="font-black px-2 py-0.5 rounded-lg bg-sky-50 text-sky-700 border border-sky-200">
                  {selectedClass?.name}
                </span>
                <span className="text-slate-400 font-bold">›</span>
                <span className="font-bold text-indigo-700">{selectedCourse?.title}</span>
                <span className="text-slate-400 font-bold">›</span>
                <span className="font-black text-slate-900">
                  {isAllUnitSelected ? (
                    <span className="text-amber-700 font-black">{selectedUnit?.title} (Tüm Ünite)</span>
                  ) : (
                    selectedTopic?.title || 'Seçili Konu'
                  )}
                </span>
              </div>

              <div className="flex flex-wrap items-center gap-2">
                <div className="relative w-full sm:w-44">
                  <Search className="w-3.5 h-3.5 text-slate-400 absolute left-2.5 top-1/2 -translate-y-1/2 pointer-events-none" />
                  <Input
                    value={gameFilterQuery}
                    onChange={(e) => setGameFilterQuery(e.target.value)}
                    placeholder="Oyun ara..."
                    className="pl-8 pr-7 h-8 text-xs rounded-xl bg-slate-50 border-slate-200 text-slate-900 placeholder:text-slate-400"
                  />
                  {gameFilterQuery && (
                    <button
                      type="button"
                      onClick={() => setGameFilterQuery('')}
                      className="absolute right-2 top-1/2 -translate-y-1/2 text-slate-400 hover:text-slate-700 cursor-pointer"
                    >
                      <X className="w-3 h-3" />
                    </button>
                  )}
                </div>

                <div className="flex items-center gap-1 bg-slate-100 p-1 rounded-xl border border-slate-200">
                  <button
                    onClick={() => setGameCategory('all')}
                    className={cn(
                      "px-2.5 py-1 rounded-lg text-xs font-extrabold transition-all cursor-pointer",
                      gameCategory === 'all' ? "bg-white text-slate-900 shadow-xs" : "text-slate-600 hover:text-slate-900"
                    )}
                  >
                    Tümü ({activityTypes.length})
                  </button>
                  <button
                    onClick={() => setGameCategory('team')}
                    className={cn(
                      "px-2.5 py-1 rounded-lg text-xs font-extrabold transition-all flex items-center gap-1 cursor-pointer",
                      gameCategory === 'team' ? "bg-amber-400 text-slate-950 shadow-xs" : "text-slate-600 hover:text-slate-900"
                    )}
                  >
                    <Users className="w-3 h-3" /> Takım
                  </button>
                  <button
                    onClick={() => setGameCategory('solo')}
                    className={cn(
                      "px-2.5 py-1 rounded-lg text-xs font-extrabold transition-all flex items-center gap-1 cursor-pointer",
                      gameCategory === 'solo' ? "bg-sky-600 text-white shadow-xs" : "text-slate-600 hover:text-slate-900"
                    )}
                  >
                    <Target className="w-3 h-3" /> Bireysel
                  </button>
                </div>
              </div>
            </div>

            {/* --- OYUN KARTLARI VİTRİNİ (KOMPAKT & KÜÇÜK TASARIM) --- */}
            <div className="grid grid-cols-2 sm:grid-cols-3 md:grid-cols-4 lg:grid-cols-5 xl:grid-cols-6 gap-2.5 sm:gap-3">
              {filteredGames.map((activity) => {
                const Icon = activity.icon;
                const style = colorStyles[activity.color] || colorStyles.indigo;
                const gameUrl = buildGameUrl(activity);

                return (
                  <Link
                    key={activity.href}
                    href={gameUrl}
                    className={cn(
                      "group relative overflow-hidden rounded-xl sm:rounded-2xl border-2 transition-all duration-300 hover:scale-[1.03] hover:-translate-y-1 flex flex-col justify-between p-2.5 sm:p-3 bg-gradient-to-br text-white shadow-lg backdrop-blur-md min-h-[140px] sm:min-h-[150px]",
                      style.bg,
                      style.border,
                      style.glow
                    )}
                  >
                    {/* Arka plan dekoratif silüet icon */}
                    <Icon className="w-20 h-20 sm:w-24 sm:h-24 absolute -right-4 -bottom-4 text-white/[0.08] group-hover:text-white/[0.18] transition-all duration-500 group-hover:rotate-12 pointer-events-none" />

                    {/* Kart Üst Kısım: İkon ve Rozetler */}
                    <div className="flex items-start justify-between gap-1.5 mb-2 relative z-10">
                      <div className={cn("w-8 h-8 sm:w-9 sm:h-9 rounded-lg sm:rounded-xl flex items-center justify-center backdrop-blur-md shadow-xs border shrink-0", style.iconBg)}>
                        <Icon className="w-4 h-4 text-white drop-shadow-xs" />
                      </div>

                      <div className="flex items-center gap-1 flex-wrap justify-end">
                        {activity.isTeam && (
                          <span className="bg-amber-400 text-amber-950 px-1.5 py-0.5 rounded text-[8px] sm:text-[9px] font-black uppercase tracking-wider flex items-center gap-0.5 shadow-xs shrink-0">
                            <Users className="w-2 h-2" /> TAKIM
                          </span>
                        )}
                        {activity.badge && (
                          <span className="bg-white/20 backdrop-blur-md border border-white/30 text-white px-1.5 py-0.5 rounded text-[8px] sm:text-[9px] font-black uppercase tracking-wider shadow-xs shrink-0">
                            {activity.badge}
                          </span>
                        )}
                      </div>
                    </div>

                    {/* Kart Orta Kısım: Başlık ve Açıklama */}
                    <div className="relative z-10 mb-2">
                      <h3 className="font-black text-xs sm:text-sm text-white tracking-tight leading-snug line-clamp-2 min-h-[2rem] sm:min-h-[2.4rem] flex items-center group-hover:text-amber-200 transition-colors drop-shadow-xs">
                        {activity.label}
                      </h3>
                      <p className="text-[10px] sm:text-[11px] text-white/75 font-medium line-clamp-2 mt-0.5 leading-snug">
                        {activity.description}
                      </p>
                    </div>

                    {/* Kart Alt Kısım: Başlat Butonu */}
                    <div className="relative z-10 pt-2 border-t border-white/15 flex items-center justify-between text-[10px] font-bold">
                      <span className="text-[9px] sm:text-[10px] text-white/80 truncate max-w-[65px] sm:max-w-none">
                        {activity.isTeam ? "Takım" : "Bireysel"}
                      </span>
                      <div className="flex items-center gap-1 bg-white text-slate-950 group-hover:bg-amber-300 transition-all px-2 py-0.5 rounded-full text-[9px] sm:text-[10px] font-black shadow-xs group-hover:shadow-[0_0_10px_rgba(252,211,77,0.5)] shrink-0">
                        <span>Oyna</span>
                        <Play className="w-2 h-2 fill-current" />
                      </div>
                    </div>
                  </Link>
                );
              })}
            </div>

            {filteredGames.length === 0 && (
              <div className="text-center py-14 rounded-3xl border-2 border-dashed border-slate-300 bg-white">
                <Gamepad2 className="w-12 h-12 text-slate-300 mx-auto mb-3" />
                <p className="text-slate-700 font-extrabold text-sm">Aramanıza uygun oyun bulunamadı.</p>
                <Button variant="outline" size="sm" onClick={() => { setGameCategory('all'); setGameFilterQuery(""); }} className="mt-3 text-xs border-slate-200 text-slate-700 font-bold">
                  Filtreleri Temizle
                </Button>
              </div>
            )}
          </div>
        )}

        {/* Sayfa Altı Panele Dönüş Barı */}
        <div className="mt-10 pt-5 border-t border-slate-200 flex flex-col sm:flex-row items-center justify-between gap-3">
          <Link
            href="/teacher"
            className="inline-flex items-center gap-2 px-4 py-2 rounded-xl bg-white hover:bg-slate-50 text-slate-700 border-2 border-slate-200 border-b-[3px] border-b-slate-300 text-xs sm:text-sm font-extrabold transition-all"
          >
            <ArrowLeft className="w-4 h-4 text-sky-600" />
            <span>Öğretmen Paneline Dön</span>
          </Link>
          <div className="text-xs text-slate-500 flex items-center gap-2">
            <span>Aktif Seçim:</span>
            <Badge variant="outline" className="border-sky-200 text-sky-700 bg-sky-50 text-[11px] font-bold">
              {selectedClass?.name} • {selectedCourse?.title}
            </Badge>
          </div>
        </div>
      </main>
    </div>
  );
}
