'use client';

import React, { useState, useEffect } from 'react';
import {
  BookOpen,
  MessageCircle,
  Heart,
  Star,
  ChevronLeft,
  ChevronRight,
  Copy,
  Check,
  Sparkles,
} from 'lucide-react';
import { cn } from '@/lib/utils';
import { VERSES, HADITHS, DUAS, ESMA } from './daily-inspiration-data';

type InspireKey = 'ayet' | 'hadis' | 'dua' | 'esma';

const INSPIRE_TABS: {
  key: InspireKey;
  label: string;
  icon: React.ElementType;
  activeClass: string;
}[] = [
  {
    key: 'ayet',
    label: 'Ayet',
    icon: BookOpen,
    activeClass:
      'bg-gradient-to-r from-emerald-500 to-teal-600 text-white border-emerald-600 shadow-sm',
  },
  {
    key: 'hadis',
    label: 'Hadis',
    icon: MessageCircle,
    activeClass:
      'bg-gradient-to-r from-indigo-500 to-blue-600 text-white border-indigo-600 shadow-sm',
  },
  {
    key: 'dua',
    label: 'Dua',
    icon: Heart,
    activeClass:
      'bg-gradient-to-r from-amber-400 to-orange-500 text-white border-orange-500 shadow-sm',
  },
  {
    key: 'esma',
    label: 'Esma',
    icon: Star,
    activeClass:
      'bg-gradient-to-r from-cyan-500 to-sky-600 text-white border-sky-600 shadow-sm',
  },
];

type CardTheme = {
  accentBar: string;
  cardBorder: string;
  iconBox: string;
  badgePill: string;
  navBtn: string;
};

const CARD_THEMES: Record<InspireKey, CardTheme> = {
  ayet: {
    accentBar: 'from-emerald-400 via-teal-500 to-emerald-600',
    cardBorder: 'border-emerald-200/80 border-b-emerald-300/90 hover:border-emerald-300',
    iconBox: 'from-emerald-500 to-teal-600 shadow-emerald-500/25',
    badgePill: 'bg-emerald-50 border-emerald-200 text-emerald-700',
    navBtn: 'hover:bg-emerald-50 hover:text-emerald-700 hover:border-emerald-200',
  },
  hadis: {
    accentBar: 'from-indigo-400 via-blue-500 to-indigo-600',
    cardBorder: 'border-indigo-200/80 border-b-indigo-300/90 hover:border-indigo-300',
    iconBox: 'from-indigo-500 to-blue-600 shadow-indigo-500/25',
    badgePill: 'bg-indigo-50 border-indigo-200 text-indigo-700',
    navBtn: 'hover:bg-indigo-50 hover:text-indigo-700 hover:border-indigo-200',
  },
  dua: {
    accentBar: 'from-amber-400 via-orange-400 to-amber-500',
    cardBorder: 'border-amber-200/80 border-b-amber-300/90 hover:border-amber-300',
    iconBox: 'from-amber-400 to-orange-500 shadow-amber-500/25',
    badgePill: 'bg-amber-50 border-amber-200 text-amber-800',
    navBtn: 'hover:bg-amber-50 hover:text-amber-700 hover:border-amber-200',
  },
  esma: {
    accentBar: 'from-cyan-400 via-sky-500 to-cyan-600',
    cardBorder: 'border-cyan-200/80 border-b-cyan-300/90 hover:border-cyan-300',
    iconBox: 'from-cyan-500 to-sky-600 shadow-cyan-500/25',
    badgePill: 'bg-cyan-50 border-cyan-200 text-cyan-800',
    navBtn: 'hover:bg-cyan-50 hover:text-cyan-700 hover:border-cyan-200',
  },
};

function InspirationCardShell({
  themeKey,
  label,
  counter,
  icon: Icon,
  sourceText,
  onPrev,
  onNext,
  onCopy,
  isCopied,
  children,
}: {
  themeKey: InspireKey;
  label: string;
  counter: string;
  icon: React.ElementType;
  sourceText?: string;
  onPrev: () => void;
  onNext: () => void;
  onCopy: () => void;
  isCopied: boolean;
  children: React.ReactNode;
}) {
  const theme = CARD_THEMES[themeKey];

  return (
    <article
      className={cn(
        'relative bg-white rounded-3xl border-2 border-b-[5px] shadow-sm hover:-translate-y-0.5 transition-all duration-200 overflow-hidden flex flex-col justify-between h-full min-h-[270px] sm:min-h-[290px]',
        theme.cardBorder
      )}
    >
      {/* Üst Renkli Çizgi */}
      <div className={cn('h-1.5 w-full bg-gradient-to-r', theme.accentBar)} />

      {/* Kart Başlığı */}
      <div className="px-4 sm:px-5 pt-3.5 pb-2 flex items-center justify-between gap-2">
        <div className="flex items-center gap-2 min-w-0">
          <div
            className={cn(
              'w-8 h-8 rounded-xl bg-gradient-to-br text-white flex items-center justify-center shadow-sm shrink-0',
              theme.iconBox
            )}
          >
            <Icon className="w-4 h-4" />
          </div>
          <span
            className={cn(
              'px-2.5 py-0.5 rounded-full border text-[10px] font-black uppercase tracking-wider truncate',
              theme.badgePill
            )}
          >
            {label}
          </span>
        </div>

        <span className="text-[11px] font-extrabold text-slate-400 tabular-nums shrink-0">
          {counter}
        </span>
      </div>

      {/* Orta İçerik */}
      <div className="px-4 sm:px-5 py-2 flex-1 flex flex-col justify-center items-center text-center">
        {children}
      </div>

      {/* Alt Kontrol Çubuğu */}
      <div className="px-4 sm:px-5 py-3 bg-slate-50/80 border-t border-slate-100 flex items-center justify-between gap-2">
        <p
          className="text-[11px] font-bold text-slate-500 truncate min-w-0 flex-1"
          title={sourceText}
        >
          {sourceText}
        </p>

        <div className="flex items-center gap-1 shrink-0">
          <button
            type="button"
            onClick={onCopy}
            aria-label="Kopyala"
            title="Metni Kopyala"
            className={cn(
              'w-7 h-7 rounded-lg bg-white border border-slate-200 text-slate-500 flex items-center justify-center transition-colors',
              isCopied
                ? 'bg-emerald-50 border-emerald-300 text-emerald-600'
                : theme.navBtn
            )}
          >
            {isCopied ? <Check className="w-3.5 h-3.5" /> : <Copy className="w-3.5 h-3.5" />}
          </button>
          <button
            type="button"
            onClick={onPrev}
            aria-label="Önceki"
            className={cn(
              'w-7 h-7 rounded-lg bg-white border border-slate-200 text-slate-500 flex items-center justify-center transition-colors',
              theme.navBtn
            )}
          >
            <ChevronLeft className="w-4 h-4" />
          </button>
          <button
            type="button"
            onClick={onNext}
            aria-label="Sonraki"
            className={cn(
              'w-7 h-7 rounded-lg bg-white border border-slate-200 text-slate-500 flex items-center justify-center transition-colors',
              theme.navBtn
            )}
          >
            <ChevronRight className="w-4 h-4" />
          </button>
        </div>
      </div>
    </article>
  );
}

export function DailyInspiration() {
  const [inspireTab, setInspireTab] = useState<InspireKey>('ayet');
  const [verseIdx, setVerseIdx] = useState(0);
  const [hadithIdx, setHadithIdx] = useState(0);
  const [duaIdx, setDuaIdx] = useState(0);
  const [esmaIdx, setEsmaIdx] = useState(0);
  const [todayLabel, setTodayLabel] = useState('');
  const [copiedKey, setCopiedKey] = useState<InspireKey | null>(null);
  const [ready, setReady] = useState(false);

  useEffect(() => {
    const now = new Date();
    const dayIdx = Math.floor(now.getTime() / (1000 * 60 * 60 * 24));
    setVerseIdx(dayIdx % VERSES.length);
    setHadithIdx(dayIdx % HADITHS.length);
    setDuaIdx(dayIdx % DUAS.length);
    setEsmaIdx(dayIdx % ESMA.length);
    setTodayLabel(
      now.toLocaleDateString('tr-TR', { day: 'numeric', month: 'long' })
    );
    setReady(true);
  }, []);

  if (!ready) return null;

  const currentVerse = VERSES[verseIdx];
  const currentHadith = HADITHS[hadithIdx];
  const currentDua = DUAS[duaIdx];
  const currentEsma = ESMA[esmaIdx];

  const handleCopy = async (key: InspireKey, text: string) => {
    try {
      await navigator.clipboard.writeText(text);
      setCopiedKey(key);
      setTimeout(() => {
        setCopiedKey((prev) => (prev === key ? null : prev));
      }, 1600);
    } catch {
      // ignore clipboard restrictions
    }
  };

  const ayetCard = (
    <InspirationCardShell
      themeKey="ayet"
      label="Günün Ayeti"
      counter={`${verseIdx + 1}/${VERSES.length}`}
      icon={BookOpen}
      sourceText={currentVerse.source}
      onPrev={() => setVerseIdx((i) => (i - 1 + VERSES.length) % VERSES.length)}
      onNext={() => setVerseIdx((i) => (i + 1) % VERSES.length)}
      onCopy={() => handleCopy('ayet', `"${currentVerse.text}" — ${currentVerse.source}`)}
      isCopied={copiedKey === 'ayet'}
    >
      <div className="space-y-2.5 animate-in fade-in duration-300">
        <span className="inline-block text-3xl leading-none font-serif text-emerald-300 select-none">
          “
        </span>
        <p className="text-slate-800 text-sm sm:text-base font-semibold leading-relaxed">
          {currentVerse.text}
        </p>
      </div>
    </InspirationCardShell>
  );

  const hadisCard = (
    <InspirationCardShell
      themeKey="hadis"
      label="Günün Hadisi"
      counter={`${hadithIdx + 1}/${HADITHS.length}`}
      icon={MessageCircle}
      sourceText={currentHadith.source}
      onPrev={() => setHadithIdx((i) => (i - 1 + HADITHS.length) % HADITHS.length)}
      onNext={() => setHadithIdx((i) => (i + 1) % HADITHS.length)}
      onCopy={() => handleCopy('hadis', `"${currentHadith.text}" — ${currentHadith.source}`)}
      isCopied={copiedKey === 'hadis'}
    >
      <div className="space-y-2.5 animate-in fade-in duration-300">
        <span className="inline-block text-3xl leading-none font-serif text-indigo-300 select-none">
          “
        </span>
        <p className="text-slate-800 text-sm sm:text-base font-semibold leading-relaxed">
          {currentHadith.text}
        </p>
      </div>
    </InspirationCardShell>
  );

  const duaCard = (
    <InspirationCardShell
      themeKey="dua"
      label={currentDua.name || 'Günün Duası'}
      counter={`${duaIdx + 1}/${DUAS.length}`}
      icon={Heart}
      sourceText={currentDua.source}
      onPrev={() => setDuaIdx((i) => (i - 1 + DUAS.length) % DUAS.length)}
      onNext={() => setDuaIdx((i) => (i + 1) % DUAS.length)}
      onCopy={() =>
        handleCopy(
          'dua',
          `${currentDua.name}\n${currentDua.arabic}\n"${currentDua.text}" — ${currentDua.source}`
        )
      }
      isCopied={copiedKey === 'dua'}
    >
      <div className="w-full space-y-2.5 animate-in fade-in duration-300">
        <div className="w-full rounded-2xl bg-gradient-to-br from-amber-50 to-orange-50/70 border border-amber-200/80 px-3 py-2.5">
          <p
            className="text-amber-900 text-xl sm:text-2xl font-bold leading-loose font-serif"
            dir="rtl"
          >
            {currentDua.arabic}
          </p>
        </div>
        <p className="text-slate-700 text-xs sm:text-sm font-semibold leading-relaxed">
          &ldquo;{currentDua.text}&rdquo;
        </p>
      </div>
    </InspirationCardShell>
  );

  const esmaCard = (
    <InspirationCardShell
      themeKey="esma"
      label="Esmâü'l-Hüsnâ"
      counter={`${esmaIdx + 1}/${ESMA.length}`}
      icon={Star}
      sourceText={currentEsma?.name}
      onPrev={() => setEsmaIdx((i) => (i - 1 + ESMA.length) % ESMA.length)}
      onNext={() => setEsmaIdx((i) => (i + 1) % ESMA.length)}
      onCopy={() =>
        currentEsma &&
        handleCopy(
          'esma',
          `${currentEsma.arabic} — ${currentEsma.name}: ${currentEsma.meaning}`
        )
      }
      isCopied={copiedKey === 'esma'}
    >
      {currentEsma && (
        <div className="w-full space-y-2.5 animate-in fade-in duration-300">
          <div className="w-full rounded-2xl bg-gradient-to-br from-cyan-50 to-sky-50 border border-cyan-200/80 px-3 py-2.5">
            <p className="text-cyan-900 text-3xl sm:text-4xl font-bold font-serif" dir="rtl">
              {currentEsma.arabic}
            </p>
            <p className="text-slate-900 text-base sm:text-lg font-headline font-black mt-1">
              {currentEsma.name}
            </p>
          </div>
          <p className="text-slate-600 text-xs sm:text-sm font-medium leading-relaxed">
            {currentEsma.meaning}
          </p>
        </div>
      )}
    </InspirationCardShell>
  );

  return (
    <section className="w-full space-y-4">
      {/* Başlık Şeridi */}
      <div className="flex items-center justify-between gap-2 px-0.5">
        <div className="flex items-center gap-2.5 min-w-0">
          <div className="w-8 h-8 rounded-xl bg-gradient-to-br from-emerald-500 to-teal-600 text-white flex items-center justify-center shadow-sm shrink-0">
            <Sparkles className="w-4 h-4" />
          </div>
          <div className="min-w-0">
            <h2 className="text-slate-900 font-headline font-black text-base sm:text-lg leading-tight truncate">
              Günün İlhamı
            </h2>
            <p className="text-[11px] font-semibold text-slate-500 hidden sm:block">
              Her gün yenilenen ayet, hadis, dua ve Esmâü&apos;l-Hüsnâ
            </p>
          </div>
        </div>

        {todayLabel && (
          <span className="inline-flex items-center px-2.5 py-1 rounded-xl bg-white border-2 border-slate-200/90 text-slate-600 text-[11px] font-extrabold shadow-xs shrink-0">
            {todayLabel}
          </span>
        )}
      </div>

      {/* MOBİL SEKME GÖRÜNÜMÜ */}
      <div className="lg:hidden space-y-3">
        <div className="grid grid-cols-4 gap-1.5 bg-white border-2 border-slate-200/90 border-b-[4px] border-b-slate-300/80 p-1.5 rounded-2xl shadow-sm">
          {INSPIRE_TABS.map((tab) => {
            const isActive = inspireTab === tab.key;
            const Icon = tab.icon;
            return (
              <button
                key={tab.key}
                type="button"
                onClick={() => setInspireTab(tab.key)}
                className={cn(
                  'flex flex-col items-center justify-center py-2 px-1 rounded-xl transition-all duration-150 border border-transparent min-h-[48px]',
                  isActive
                    ? tab.activeClass
                    : 'text-slate-500 hover:bg-slate-50 hover:text-slate-800'
                )}
              >
                <Icon className="w-4 h-4 mb-0.5 shrink-0" />
                <span className="text-[10px] font-extrabold tracking-wide leading-none">
                  {tab.label}
                </span>
              </button>
            );
          })}
        </div>

        <div>
          {inspireTab === 'ayet' && ayetCard}
          {inspireTab === 'hadis' && hadisCard}
          {inspireTab === 'dua' && duaCard}
          {inspireTab === 'esma' && esmaCard}
        </div>
      </div>

      {/* TABLET & MASAÜSTÜ GRID */}
      <div className="hidden lg:grid lg:grid-cols-2 xl:grid-cols-4 gap-4 sm:gap-5 items-stretch">
        {ayetCard}
        {hadisCard}
        {duaCard}
        {esmaCard}
      </div>
    </section>
  );
}
