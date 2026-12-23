'use client';

import React, { useEffect, useMemo, useRef, useState } from 'react';
import { createPortal } from 'react-dom';
import {
  AlignJustify,
  ChevronDown,
  ChevronUp,
  Edit3,
  List,
  Maximize2,
  Minus,
  Plus,
  Printer,
  Save,
  Search,
  Sparkles,
  StickyNote,
  Table2,
  X,
} from 'lucide-react';
import { cn } from '@/lib/utils';
import { Button } from '@/components/ui/button';
import {
  type ConceptColor,
  type SectionThemeColor,
  type StructuredSummaryV2,
  toSmartboardSections,
} from '@/lib/structured-summary';
import {
  SmartboardPresentationModal,
  type SmartboardSectionItem,
} from '@/components/smartboard-presentation-modal';

interface StructuredSummaryViewerProps {
  summary: StructuredSummaryV2;
  className?: string;
  showToolbar?: boolean;
  enablePrintPortal?: boolean;
  onOpenSmartboardSection?: (sections: SmartboardSectionItem[], index: number) => void;
  isEditing?: boolean;
  onToggleEdit?: () => void;
  onSaveEdit?: (updated: StructuredSummaryV2) => Promise<void> | void;
  isSaving?: boolean;
}

const CONCEPT_BADGE_STYLES: Record<ConceptColor, string> = {
  amber: 'bg-[#fef08a] text-[#854d0e] border-[#ca8a04]',
  emerald: 'bg-[#bbf7d0] text-[#166534] border-[#16a34a]',
  sky: 'bg-[#bae6fd] text-[#075985] border-[#0284c7]',
  rose: 'bg-[#fbcfe8] text-[#9d174d] border-[#db2777]',
  violet: 'bg-[#e9d5ff] text-[#6b21a8] border-[#9333ea]',
  orange: 'bg-[#fed7aa] text-[#9a3412] border-[#ea580c]',
};

const SKETCH_BOX_THEMES: Record<
  SectionThemeColor,
  { box: string; titleColor: string; numBg: string; pillBg: string }
> = {
  sky: {
    box: 'bg-[#f0f9ff] border-[#0284c7] shadow-[3px_3px_0_#0284c7]',
    titleColor: 'text-[#0369a1]',
    numBg: 'bg-[#0284c7]',
    pillBg: 'bg-[#e0f2fe] text-[#0369a1] border-[#7dd3fc]',
  },
  rose: {
    box: 'bg-[#fdf2f8] border-[#ec4899] shadow-[3px_3px_0_#ec4899]',
    titleColor: 'text-[#be185d]',
    numBg: 'bg-[#ec4899]',
    pillBg: 'bg-[#fce7f3] text-[#be185d] border-[#f9a8d4]',
  },
  violet: {
    box: 'bg-[#faf5ff] border-[#9333ea] shadow-[3px_3px_0_#9333ea]',
    titleColor: 'text-[#7e22ce]',
    numBg: 'bg-[#9333ea]',
    pillBg: 'bg-[#f3e8ff] text-[#7e22ce] border-[#d8b4fe]',
  },
  amber: {
    box: 'bg-[#fff7ed] border-[#ea580c] shadow-[3px_3px_0_#ea580c]',
    titleColor: 'text-[#c2410c]',
    numBg: 'bg-[#ea580c]',
    pillBg: 'bg-[#ffedd5] text-[#c2410c] border-[#fdba74]',
  },
  emerald: {
    box: 'bg-[#f0fdf4] border-[#16a34a] shadow-[3px_3px_0_#16a34a]',
    titleColor: 'text-[#15803d]',
    numBg: 'bg-[#16a34a]',
    pillBg: 'bg-[#dcfce7] text-[#15803d] border-[#86efac]',
  },
  indigo: {
    box: 'bg-[#f0f9ff] border-[#0284c7] shadow-[3px_3px_0_#0284c7]',
    titleColor: 'text-[#0369a1]',
    numBg: 'bg-[#0284c7]',
    pillBg: 'bg-[#e0f2fe] text-[#0369a1] border-[#7dd3fc]',
  },
};

type HighlightPart = { text: string; kind?: 'keyword' | 'search' };

function splitByNeedles(
  text: string,
  needles: Array<{ value: string; kind: 'keyword' | 'search' }>
): HighlightPart[] {
  const lowerText = text.toLocaleLowerCase('tr');
  const prepared = needles
    .map((n) => ({ ...n, lower: n.value.toLocaleLowerCase('tr') }))
    .filter((n) => n.lower.length > 0);
  if (prepared.length === 0) return [{ text }];

  const parts: HighlightPart[] = [];
  let cursor = 0;
  while (cursor < text.length) {
    let bestIndex = -1;
    let bestNeedle: (typeof prepared)[number] | null = null;
    for (const needle of prepared) {
      const idx = lowerText.indexOf(needle.lower, cursor);
      if (idx === -1) continue;
      if (
        bestIndex === -1 ||
        idx < bestIndex ||
        (idx === bestIndex && needle.lower.length > (bestNeedle?.lower.length ?? 0))
      ) {
        bestIndex = idx;
        bestNeedle = needle;
      }
    }
    if (bestIndex === -1 || !bestNeedle) {
      parts.push({ text: text.slice(cursor) });
      break;
    }
    if (bestIndex > cursor) parts.push({ text: text.slice(cursor, bestIndex) });
    parts.push({
      text: text.slice(bestIndex, bestIndex + bestNeedle.lower.length),
      kind: bestNeedle.kind,
    });
    cursor = bestIndex + bestNeedle.lower.length;
  }
  return parts;
}

function HighlightedText({
  text,
  keywords,
  searchQuery,
}: {
  text: string;
  keywords?: string[];
  searchQuery?: string;
}) {
  const parts = useMemo(() => {
    const needles: Array<{ value: string; kind: 'keyword' | 'search' }> = [];
    const q = searchQuery?.trim();
    if (q) needles.push({ value: q, kind: 'search' });
    const valid = (keywords || [])
      .map((k) => k?.trim())
      .filter((k): k is string => !!k && k.length >= 2)
      .sort((a, b) => b.length - a.length);
    for (const k of valid) needles.push({ value: k, kind: 'keyword' });
    return splitByNeedles(text, needles);
  }, [text, keywords, searchQuery]);

  if (parts.length === 1 && !parts[0].kind) return <>{text}</>;

  return (
    <>
      {parts.map((part, idx) => {
        if (part.kind === 'search') {
          return (
            <mark
              key={idx}
              className="rounded bg-sky-200 px-0.5 font-bold text-sky-950 ring-1 ring-sky-300"
            >
              {part.text}
            </mark>
          );
        }
        if (part.kind === 'keyword') {
          return (
            <mark
              key={idx}
              className="bg-[#fef08a] text-[#854d0e] px-0.5 rounded font-bold"
            >
              {part.text}
            </mark>
          );
        }
        return <React.Fragment key={idx}>{part.text}</React.Fragment>;
      })}
    </>
  );
}

interface SummarySearchResult {
  id: string;
  targetKey: string;
  group: string;
  label: string;
  snippet: string;
  sectionIndex?: number;
}

function makeSearchSnippet(text: string, maxLen = 150): string {
  const clean = String(text || '')
    .replace(/\s+/g, ' ')
    .trim();
  if (clean.length <= maxLen) return clean;
  return `${clean.slice(0, maxLen).trimEnd()}…`;
}

function buildSummarySearchResults(
  data: StructuredSummaryV2,
  query: string
): SummarySearchResult[] {
  const q = query.trim().toLocaleLowerCase('tr');
  if (!q) return [];
  const has = (text: string | undefined | null) =>
    !!text && text.toLocaleLowerCase('tr').includes(q);
  const results: SummarySearchResult[] = [];

  data.concepts.forEach((concept, idx) => {
    if (has(concept.term) || has(concept.definition)) {
      results.push({
        id: `concept-${idx}`,
        targetKey: 'concepts',
        group: 'Kavramlar Kutusu',
        label: concept.term,
        snippet: makeSearchSnippet(concept.definition),
      });
    }
  });

  data.sections.forEach((sec, sIdx) => {
    const targetKey = `section-${sIdx}`;
    if (has(sec.title) || has(sec.subtitle)) {
      results.push({
        id: `section-${sIdx}-head`,
        targetKey,
        group: `Bölüm ${sIdx + 1}`,
        label: sec.title,
        snippet: makeSearchSnippet(sec.subtitle || sec.items[0]?.text || ''),
        sectionIndex: sIdx,
      });
    }
    sec.items.forEach((item, iIdx) => {
      if (has(item.label) || has(item.text)) {
        results.push({
          id: `section-${sIdx}-item-${iIdx}`,
          targetKey,
          group: `Bölüm ${sIdx + 1} · ${sec.title}`,
          label: item.label,
          snippet: makeSearchSnippet(item.text),
          sectionIndex: sIdx,
        });
      }
    });
  });

  const table = data.comparisonTable;
  if (table && table.rows.length > 0) {
    const matchingRow = table.rows.find((row) => row.some((cell) => has(cell)));
    const matchingHeader = table.headers.find((h) => has(h));
    if (has(table.title) || matchingHeader || matchingRow) {
      results.push({
        id: 'comparison',
        targetKey: 'comparison',
        group: 'Karşılaştırma Tablosu',
        label: table.title,
        snippet: makeSearchSnippet(
          matchingRow ? matchingRow.join(' · ') : table.headers.join(' · ')
        ),
      });
    }
  }

  data.criticalPoints.forEach((pt, idx) => {
    if (has(pt.title) || has(pt.description)) {
      results.push({
        id: `critical-${idx}`,
        targetKey: 'critical',
        group: 'Kritik Noktalar',
        label: pt.title,
        snippet: makeSearchSnippet(pt.description),
      });
    }
  });

  data.notebookNotes.forEach((group, gIdx) => {
    const matchingPoint = group.points.find((pt) => has(pt));
    if (has(group.groupTitle) || matchingPoint) {
      results.push({
        id: `notes-${gIdx}`,
        targetKey: 'notes',
        group: 'Defter Notları',
        label: group.groupTitle,
        snippet: makeSearchSnippet(matchingPoint || group.points[0] || ''),
      });
    }
  });

  return results;
}

/**
 * Vector A4 Print Portal keeping the authentic Sketchnote colors, fonts, badges & zero mid-card splits.
 */
function StructuredSummaryA4PrintSheet({ summary }: { summary: StructuredSummaryV2 }) {
  return (
    <div className="dindersi-a4-print-portal hidden print:block">
      <style>{`
        @page {
          size: A4 portrait;
          margin: 9mm 10mm;
        }
        @media print {
          body > *:not(.dindersi-a4-print-portal) {
            display: none !important;
          }
          html, body {
            height: auto !important;
            overflow: visible !important;
            background: #ffffff !important;
            color: #1e293b !important;
            font-family: 'Patrick Hand', 'Neucha', 'Plus Jakarta Sans', system-ui, sans-serif !important;
            -webkit-print-color-adjust: exact !important;
            print-color-adjust: exact !important;
          }
          .dindersi-a4-print-portal {
            display: block !important;
            position: static !important;
            width: 100% !important;
            background: #ffffff !important;
            color: #1e293b !important;
          }
          .sk-a4-card, .sk-a4-item, .sk-a4-row, .sk-a4-header, .sk-a4-trap {
            break-inside: avoid !important;
            page-break-inside: avoid !important;
          }
          .sk-a4-title {
            break-after: avoid !important;
            page-break-after: avoid !important;
          }
        }
      `}</style>

      <div
        className="w-full text-[#1e293b] leading-[1.38] text-[10.8pt]"
        style={{
          fontFamily: "'Patrick Hand', 'Neucha', 'Plus Jakarta Sans', system-ui, sans-serif",
        }}
      >
        {/* Top Brand Bar */}
        <div className="flex items-center justify-between border-b border-dashed border-[#cbd5e1] pb-1.5 mb-2.5">
          <div className="inline-flex items-center gap-1.5 px-2.5 py-0.5 rounded-full bg-[#f0f9ff] border border-[#0284c7] text-[9pt] font-bold text-[#0284c7]">
            <span>🕌</span>
            <span>DinDersi Atölyesi</span>
          </div>
          <span className="text-[8.5pt] italic text-[#64748b] font-semibold">
            MEB Müfredatına Tam Uyumlu Özgün Ders Notu
          </span>
        </div>

        {/* 3-Column Sketchnote Header */}
        <div className="sk-a4-header grid grid-cols-[minmax(110px,155px)_1fr_minmax(120px,165px)] items-center gap-3 border-b-2 border-dashed border-[#94a3b8] pb-3 mb-3.5">
          <div
            className="bg-[#fde047] text-[#1e293b] text-[9.5pt] font-bold px-2.5 py-1.5 border-2 border-[#1e293b] text-center shadow-[2px_2px_0_#1e293b] leading-tight"
            style={{
              borderRadius: '255px 15px 225px 15px / 15px 225px 15px 255px',
              transform: 'rotate(-2deg)',
            }}
          >
            ★ {summary.header.grade}
            <div className="text-[8.2pt] opacity-90">{summary.header.courseTitle}</div>
          </div>

          <div className="flex flex-col items-center text-center">
            <div
              className="text-[18pt] font-bold text-[#0f172a] bg-[#e0f2fe] border-2 border-[#0284c7] px-4 py-1 rounded-xl shadow-[2px_2px_0_#0284c7] leading-tight"
              style={{ fontFamily: "'Caveat', cursive" }}
            >
              {summary.header.title}
            </div>
            {summary.header.subtitle && (
              <div className="mt-1.5 bg-[#f472b6] text-white text-[9pt] font-bold px-3 py-0.5 rounded-full shadow-[1.5px_1.5px_0_#be185d]">
                ✨ {summary.header.subtitle}
              </div>
            )}
          </div>

          {summary.header.mottoOrQuote?.text ? (
            <div className="bg-[#f8fafc] border border-dashed border-[#94a3b8] rounded-lg px-2.5 py-1.5 text-right text-[8.8pt] text-[#475569] leading-snug">
              <strong className="block text-[#0369a1] text-[9.2pt]">
                🌙 {summary.header.mottoOrQuote.label || 'Altın Kural'}
              </strong>
              <span>“{summary.header.mottoOrQuote.text}”</span>
            </div>
          ) : (
            <div />
          )}
        </div>

        {/* Sarı Kavramlar Kutusu */}
        {summary.concepts.length > 0 && (
          <div
            className="bg-[#fefce8] border-2 border-[#eab308] shadow-[2.5px_2.5px_0_#ca8a04] p-3 mb-3.5"
            style={{ borderRadius: '24px 12px 24px 12px / 12px 24px 12px 24px' }}
          >
            <div
              className="sk-a4-title text-[14.5pt] font-bold text-[#a16207] mb-2 flex items-center gap-2"
              style={{ fontFamily: "'Caveat', cursive" }}
            >
              <span>⭐ KAVRAMLAR KUTUSU</span>
              <span
                className="text-[8.5pt] bg-[#ef4444] text-white px-2 py-0.5 rounded-full shadow-[1px_1px_0_#991b1b]"
                style={{ fontFamily: "'Patrick Hand', cursive" }}
              >
                {summary.concepts.length} Temel Kavram
              </span>
            </div>
            <div className="grid grid-cols-3 gap-2">
              {summary.concepts.map((c, idx) => (
                <div
                  key={idx}
                  className="sk-a4-card bg-white/85 border border-[#fde047] rounded-lg p-2 flex flex-col gap-1"
                >
                  <div>
                    <span
                      className={cn(
                        'inline-block text-[8.8pt] font-bold px-2 py-0.5 rounded-full border',
                        CONCEPT_BADGE_STYLES[c.color || 'amber']
                      )}
                    >
                      {c.term}
                    </span>
                  </div>
                  <div className="text-[9.2pt] text-[#1e293b] leading-snug">
                    <HighlightedText
                      text={c.definition}
                      keywords={c.highlightKeyword ? [c.highlightKeyword] : undefined}
                    />
                  </div>
                </div>
              ))}
            </div>
          </div>
        )}

        {/* Renkli Bölümler */}
        {summary.sections.map((sec, sIdx) => {
          const theme = SKETCH_BOX_THEMES[sec.themeColor || 'sky'] || SKETCH_BOX_THEMES.sky;
          return (
            <div
              key={sIdx}
              className={cn('border-2 p-3 mb-3.5', theme.box)}
              style={{ borderRadius: '22px 10px 22px 10px / 10px 22px 10px 22px' }}
            >
              <div
                className={cn('sk-a4-title text-[14.5pt] font-bold mb-2', theme.titleColor)}
                style={{ fontFamily: "'Caveat', cursive" }}
              >
                📌 {sec.title}
              </div>
              <div className="grid grid-cols-2 gap-x-3 gap-y-2">
                {sec.items.map((item, iIdx) => (
                  <div
                    key={iIdx}
                    className="sk-a4-item flex items-start gap-2 bg-white/75 rounded-lg p-2 border border-black/10 text-[9.6pt]"
                  >
                    <span
                      className={cn(
                        'w-5 h-5 min-w-[20px] rounded-full text-white font-bold flex items-center justify-center text-[8.5pt] mt-0.5 shadow-[1px_1px_0_rgba(0,0,0,0.2)]',
                        theme.numBg
                      )}
                    >
                      {iIdx + 1}
                    </span>
                    <div className="leading-snug text-[#334155]">
                      <strong className="text-[#0f172a]">{item.label}: </strong>
                      <HighlightedText text={item.text} keywords={item.highlightWords} />
                    </div>
                  </div>
                ))}
              </div>
            </div>
          );
        })}

        {/* Karşılaştırma Tablosu */}
        {summary.comparisonTable && summary.comparisonTable.rows.length > 0 && (
          <div
            className="bg-[#faf5ff] border-2 border-[#9333ea] shadow-[2.5px_2.5px_0_#9333ea] p-3 mb-3.5"
            style={{ borderRadius: '20px 10px 20px 10px / 10px 20px 10px 20px' }}
          >
            <div
              className="sk-a4-title text-[14.5pt] font-bold text-[#7e22ce] mb-2"
              style={{ fontFamily: "'Caveat', cursive" }}
            >
              📊 {summary.comparisonTable.title}
            </div>
            <table className="w-full border-collapse bg-white rounded-lg overflow-hidden text-[9.2pt]">
              <thead>
                <tr className="bg-[#f3e8ff]">
                  {summary.comparisonTable.headers.map((h, idx) => (
                    <th
                      key={idx}
                      className="border border-[#d8b4fe] px-2 py-1.5 text-left font-bold text-[#581c87]"
                    >
                      {h}
                    </th>
                  ))}
                </tr>
              </thead>
              <tbody>
                {summary.comparisonTable.rows.map((row, rIdx) => (
                  <tr key={rIdx} className="sk-a4-row even:bg-[#faf5ff]/60">
                    {row.map((cell, cIdx) => (
                      <td key={cIdx} className="border border-[#e9d5ff] px-2 py-1.5 text-[#1e293b]">
                        {cell}
                      </td>
                    ))}
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}

        {/* Yeşil Kritik Noktalar Kutusu */}
        {summary.criticalPoints.length > 0 && (
          <div
            className="bg-[#f0fdf4] border-2 border-[#16a34a] shadow-[2.5px_2.5px_0_#16a34a] p-3 mb-3"
            style={{ borderRadius: '20px 10px 20px 10px / 10px 20px 10px 20px' }}
          >
            <div
              className="sk-a4-title text-[14.5pt] font-bold text-[#15803d] mb-2"
              style={{ fontFamily: "'Caveat', cursive" }}
            >
              ⚡ EN ÇOK KARIŞTIRILANLAR & KRİTİK NOKTALAR
            </div>
            <div className="grid grid-cols-2 gap-2">
              {summary.criticalPoints.map((pt, idx) => (
                <div
                  key={idx}
                  className="sk-a4-trap bg-white/85 border border-[#86efac] rounded-lg p-2 text-[9.2pt] leading-snug"
                >
                  <strong className="text-[#166534]">{pt.title}: </strong>
                  <span>{pt.description}</span>
                </div>
              ))}
            </div>
          </div>
        )}

        {/* Altbilgi */}
        <div className="flex items-center justify-between border-t border-dashed border-[#cbd5e1] pt-2 text-[8.5pt] text-[#64748b]">
          <span>
            🕌 <strong>DinDersi Atölyesi</strong> | MEB Müfredatına Tam Uyumlu Özgün Ders Notu
          </span>
          {summary.footerQuote && (
            <span>
              🌱 <em>“{summary.footerQuote}”</em>
            </span>
          )}
        </div>
      </div>
    </div>
  );
}

export function StructuredSummaryViewer({
  summary,
  className,
  showToolbar = true,
  enablePrintPortal = true,
  onOpenSmartboardSection,
  isEditing = false,
  onToggleEdit,
  onSaveEdit,
  isSaving = false,
}: StructuredSummaryViewerProps) {
  const [fontScale, setFontScale] = useState<number>(1);
  const [searchQuery, setSearchQuery] = useState('');
  const [conceptQuery, setConceptQuery] = useState('');
  const [conceptsOpen, setConceptsOpen] = useState(true);
  const [collapsedSections, setCollapsedSections] = useState<Record<number, boolean>>({});
  const [notesOpen, setNotesOpen] = useState(false);
  const [tocOpen, setTocOpen] = useState(false);
  const [lineHeightMode, setLineHeightMode] = useState<'normal' | 'relaxed'>('normal');
  const [flashKey, setFlashKey] = useState<string | null>(null);
  const [mounted, setMounted] = useState(false);
  const [hasLoadedPrefs, setHasLoadedPrefs] = useState(false);
  const [draft, setDraft] = useState<StructuredSummaryV2>(summary);
  const searchInputRef = useRef<HTMLInputElement>(null);
  const sectionRefs = useRef<Record<string, HTMLElement | null>>({});

  const [internalModal, setInternalModal] = useState<{
    isOpen: boolean;
    currentIndex: number;
    sections: SmartboardSectionItem[];
  }>({
    isOpen: false,
    currentIndex: 0,
    sections: [],
  });

  useEffect(() => {
    setMounted(true);
    try {
      const rawScale = window.localStorage.getItem('dindersi_summary_font_scale_v1');
      if (rawScale) {
        const parsed = Number(rawScale);
        if (Number.isFinite(parsed)) {
          setFontScale(Math.min(1.45, Math.max(0.85, Number(parsed.toFixed(2)))));
        }
      }
      const rawConceptsOpen = window.localStorage.getItem('dindersi_summary_concepts_open_v1');
      if (rawConceptsOpen === '0') setConceptsOpen(false);
      else if (rawConceptsOpen === '1') setConceptsOpen(true);
      const rawLineHeight = window.localStorage.getItem('dindersi_summary_line_height_v1');
      if (rawLineHeight === 'relaxed') setLineHeightMode('relaxed');
    } catch {
      // localStorage erişilemiyorsa varsayılan tercihlerle devam et.
    }
    setHasLoadedPrefs(true);
  }, []);

  useEffect(() => {
    if (!hasLoadedPrefs) return;
    try {
      window.localStorage.setItem('dindersi_summary_font_scale_v1', String(fontScale));
    } catch {}
  }, [fontScale, hasLoadedPrefs]);

  useEffect(() => {
    if (!hasLoadedPrefs) return;
    try {
      window.localStorage.setItem('dindersi_summary_concepts_open_v1', conceptsOpen ? '1' : '0');
    } catch {}
  }, [conceptsOpen, hasLoadedPrefs]);

  useEffect(() => {
    if (!hasLoadedPrefs) return;
    try {
      window.localStorage.setItem('dindersi_summary_line_height_v1', lineHeightMode);
    } catch {}
  }, [lineHeightMode, hasLoadedPrefs]);

  useEffect(() => {
    if (!flashKey) return;
    const timer = window.setTimeout(() => setFlashKey(null), 1600);
    return () => window.clearTimeout(timer);
  }, [flashKey]);

  useEffect(() => {
    setDraft(summary);
    setSearchQuery('');
    setConceptQuery('');
  }, [summary]);

  useEffect(() => {
    if (isEditing) {
      setSearchQuery('');
      setConceptQuery('');
    }
  }, [isEditing]);

  // Akıllı tahta kısayolları: + / - / 0 yazı boyutu, / arama, Esc kapat/temizle
  useEffect(() => {
    if (!mounted) return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (isEditing || e.ctrlKey || e.metaKey || e.altKey) return;
      const target = e.target as HTMLElement | null;
      if (
        target &&
        (target.tagName === 'INPUT' ||
          target.tagName === 'TEXTAREA' ||
          target.tagName === 'SELECT' ||
          target.isContentEditable)
      ) {
        return;
      }
      if (document.querySelector('[role="dialog"]:not([data-state="closed"]), [role="alertdialog"]:not([data-state="closed"])')) {
        return;
      }
      if (e.key === '/') {
        e.preventDefault();
        searchInputRef.current?.focus();
        searchInputRef.current?.select();
        return;
      }
      if (e.key === 'Escape') {
        if (tocOpen) {
          e.preventDefault();
          setTocOpen(false);
          return;
        }
        if (searchQuery) {
          e.preventDefault();
          setSearchQuery('');
          return;
        }
      }
      if (e.key === '+' || e.key === '=') {
        e.preventDefault();
        setFontScale((s) => Math.min(1.45, Number((s + 0.1).toFixed(2))));
      } else if (e.key === '-' || e.key === '_') {
        e.preventDefault();
        setFontScale((s) => Math.max(0.85, Number((s - 0.1).toFixed(2))));
      } else if (e.key === '0') {
        e.preventDefault();
        setFontScale(1);
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [mounted, isEditing, tocOpen, searchQuery]);

  const activeData = isEditing ? draft : summary;
  const smartboardSections = useMemo(() => toSmartboardSections(activeData), [activeData]);
  const lineHeightValue = lineHeightMode === 'relaxed' ? 1.72 : 1.45;
  const normalizedSearch = searchQuery.trim().toLocaleLowerCase('tr');
  const activeSearchQuery = isEditing ? '' : searchQuery.trim();
  const isSearchActive = !isEditing && normalizedSearch.length > 0;
  const searchResults = useMemo(
    () => (isSearchActive ? buildSummarySearchResults(activeData, searchQuery) : []),
    [activeData, searchQuery, isSearchActive]
  );
  const searchTargetKeys = useMemo(
    () => new Set(searchResults.map((result) => result.targetKey)),
    [searchResults]
  );
  const searchMatchesConcepts = searchTargetKeys.has('concepts');
  const searchMatchesNotes = searchTargetKeys.has('notes');
  const showConcepts = conceptsOpen || (isSearchActive && searchMatchesConcepts);
  const showNotes = notesOpen || (isSearchActive && searchMatchesNotes);

  const tocEntries = useMemo(() => {
    const entries: Array<{ key: string; label: string; count?: number; sectionIndex?: number }> = [];
    if (activeData.concepts.length > 0) {
      entries.push({
        key: 'concepts',
        label: 'Kavramlar Kutusu',
        count: activeData.concepts.length,
      });
    }
    activeData.sections.forEach((sec, idx) => {
      entries.push({
        key: `section-${idx}`,
        label: sec.title,
        count: sec.items.length,
        sectionIndex: idx,
      });
    });
    if (activeData.comparisonTable && activeData.comparisonTable.rows.length > 0) {
      entries.push({
        key: 'comparison',
        label: activeData.comparisonTable.title,
      });
    }
    if (activeData.criticalPoints.length > 0) {
      entries.push({
        key: 'critical',
        label: 'Kritik Noktalar',
        count: activeData.criticalPoints.length,
      });
    }
    if (activeData.notebookNotes.length > 0) {
      entries.push({
        key: 'notes',
        label: 'Defter Notları',
        count: activeData.notebookNotes.reduce((sum, group) => sum + group.points.length, 0),
      });
    }
    return entries;
  }, [activeData]);

  const jumpToTarget = (targetKey: string, sectionIndex?: number) => {
    if (targetKey === 'concepts') setConceptsOpen(true);
    if (targetKey === 'notes') setNotesOpen(true);
    if (typeof sectionIndex === 'number') {
      setCollapsedSections((prev) => ({ ...prev, [sectionIndex]: false }));
    }
    setFlashKey(targetKey);
    window.setTimeout(() => {
      sectionRefs.current[targetKey]?.scrollIntoView({ behavior: 'smooth', block: 'start' });
    }, 80);
  };

  const handleSearchKeyDown = (e: React.KeyboardEvent<HTMLInputElement>) => {
    if (e.key === 'Escape') {
      e.preventDefault();
      if (searchQuery) setSearchQuery('');
      else searchInputRef.current?.blur();
      return;
    }
    if (e.key === 'Enter' && searchResults.length > 0) {
      e.preventDefault();
      const first = searchResults[0];
      jumpToTarget(first.targetKey, first.sectionIndex);
    }
  };

  const openSmartboardAt = (index: number) => {
    if (onOpenSmartboardSection) {
      onOpenSmartboardSection(smartboardSections, index);
    } else {
      setInternalModal({
        isOpen: true,
        currentIndex: index,
        sections: smartboardSections,
      });
    }
  };

  const toggleSection = (idx: number) => {
    setCollapsedSections((prev) => ({ ...prev, [idx]: !prev[idx] }));
  };

  const allCollapsed = useMemo(() => {
    if (activeData.sections.length === 0) return false;
    return activeData.sections.every((_, i) => collapsedSections[i]);
  }, [activeData.sections, collapsedSections]);

  const toggleAllSections = () => {
    const nextState = !allCollapsed;
    const map: Record<number, boolean> = {};
    activeData.sections.forEach((_, idx) => {
      map[idx] = nextState;
    });
    setCollapsedSections(map);
    setConceptsOpen(!nextState);
  };

  const filteredConcepts = useMemo(() => {
    const q = conceptQuery.trim().toLocaleLowerCase('tr');
    if (!q) return activeData.concepts;
    return activeData.concepts.filter(
      (c) =>
        c.term.toLocaleLowerCase('tr').includes(q) ||
        c.definition.toLocaleLowerCase('tr').includes(q)
    );
  }, [activeData.concepts, conceptQuery]);

  const handlePrint = () => {
    if (typeof window !== 'undefined') {
      window.print();
    }
  };

  return (
    <div className={cn('w-full text-[#1e293b]', className)}>
      {/* Kontrol Çubuğu */}
      {showToolbar && (
        <div className="mb-4 rounded-2xl border-2 border-slate-200/90 bg-white/95 p-2 sm:px-3.5 shadow-sm backdrop-blur-md space-y-2">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div className="flex items-center gap-1.5 sm:gap-2 flex-wrap">
              <div className="inline-flex items-center rounded-xl border-2 border-slate-200 bg-slate-50 p-0.5">
                <Button
                  type="button"
                  variant="ghost"
                  size="icon"
                  onClick={() => setFontScale((s) => Math.max(0.85, Number((s - 0.1).toFixed(2))))}
                  className="h-8 w-8 rounded-lg text-slate-700 hover:bg-white cursor-pointer active:scale-90 focus-visible:ring-2 focus-visible:ring-amber-400"
                  title="Yazıyı Küçült (-)"
                  aria-label="Yazıyı küçült"
                >
                  <Minus className="h-3.5 w-3.5" />
                </Button>
                <button
                  type="button"
                  onClick={() => setFontScale(1)}
                  title="Yazı boyutunu sıfırla (%100)"
                  aria-label={`Yazı boyutu yüzde ${Math.round(fontScale * 100)}, sıfırlamak için tıkla`}
                  className="px-2 text-xs font-extrabold text-slate-700 tabular-nums cursor-pointer rounded-md hover:bg-white active:scale-95 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-amber-400"
                >
                  %{Math.round(fontScale * 100)}
                </button>
                <Button
                  type="button"
                  variant="ghost"
                  size="icon"
                  onClick={() => setFontScale((s) => Math.min(1.45, Number((s + 0.1).toFixed(2))))}
                  className="h-8 w-8 rounded-lg text-slate-700 hover:bg-white cursor-pointer active:scale-90 focus-visible:ring-2 focus-visible:ring-amber-400"
                  title="Yazıyı Büyüt (+)"
                  aria-label="Yazıyı büyüt"
                >
                  <Plus className="h-3.5 w-3.5" />
                </Button>
              </div>

              <Button
                type="button"
                variant="outline"
                size="sm"
                onClick={toggleAllSections}
                className="h-9 rounded-xl border-2 border-slate-200 bg-white px-3 text-xs font-extrabold text-slate-700 hover:bg-slate-50 cursor-pointer active:scale-95 focus-visible:ring-2 focus-visible:ring-amber-400"
              >
                {allCollapsed ? (
                  <>
                    <ChevronDown className="mr-1.5 h-3.5 w-3.5" /> Tümünü Aç
                  </>
                ) : (
                  <>
                    <ChevronUp className="mr-1.5 h-3.5 w-3.5" /> Tümünü Daralt
                  </>
                )}
              </Button>

              <Button
                type="button"
                variant="outline"
                size="sm"
                onClick={() => setTocOpen((v) => !v)}
                aria-expanded={tocOpen}
                aria-controls="summary-toc-panel"
                className={cn(
                  'h-9 rounded-xl border-2 px-3 text-xs font-extrabold cursor-pointer active:scale-95 focus-visible:ring-2 focus-visible:ring-amber-400',
                  tocOpen
                    ? 'border-sky-300 bg-sky-50 text-sky-800 hover:bg-sky-100'
                    : 'border-slate-200 bg-white text-slate-700 hover:bg-slate-50'
                )}
                title="İçindekiler (bölümlere hızlı git)"
              >
                <List className="mr-1.5 h-3.5 w-3.5" /> İçindekiler
              </Button>

              <Button
                type="button"
                variant="outline"
                size="sm"
                onClick={() =>
                  setLineHeightMode((v) => (v === 'relaxed' ? 'normal' : 'relaxed'))
                }
                aria-pressed={lineHeightMode === 'relaxed'}
                className={cn(
                  'h-9 rounded-xl border-2 px-3 text-xs font-extrabold cursor-pointer active:scale-95 focus-visible:ring-2 focus-visible:ring-amber-400',
                  lineHeightMode === 'relaxed'
                    ? 'border-emerald-300 bg-emerald-50 text-emerald-800 hover:bg-emerald-100'
                    : 'border-slate-200 bg-white text-slate-700 hover:bg-slate-50'
                )}
                title="Satır aralığı: Normal / Ferah"
              >
                <AlignJustify className="mr-1.5 h-3.5 w-3.5" />
                {lineHeightMode === 'relaxed' ? 'Satır: Ferah' : 'Satır: Normal'}
              </Button>
            </div>

            <div className="flex items-center gap-1.5 sm:gap-2 flex-wrap">
              {onToggleEdit && (
                <Button
                  type="button"
                  size="sm"
                  onClick={onToggleEdit}
                  className={cn(
                    'h-9 rounded-xl px-3 text-xs font-extrabold cursor-pointer border border-b-[3px] active:translate-y-[1px]',
                    isEditing
                      ? 'bg-amber-500 hover:bg-amber-600 text-white border-amber-700'
                      : 'bg-violet-600 hover:bg-violet-700 text-white border-violet-800'
                  )}
                >
                  {isEditing ? (
                    <>
                      <X className="mr-1.5 h-3.5 w-3.5" /> Düzenlemeyi Kapat
                    </>
                  ) : (
                    <>
                      <Edit3 className="mr-1.5 h-3.5 w-3.5" /> Düzenle
                    </>
                  )}
                </Button>
              )}

              {isEditing && onSaveEdit && (
                <Button
                  type="button"
                  size="sm"
                  disabled={isSaving}
                  onClick={() => onSaveEdit(draft)}
                  className="h-9 rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white px-3.5 text-xs font-extrabold cursor-pointer border border-emerald-700 border-b-[3px] border-b-emerald-900"
                >
                  <Save className="mr-1.5 h-3.5 w-3.5" />
                  {isSaving ? 'Kaydediliyor...' : 'Kaydet'}
                </Button>
              )}

              {smartboardSections.length > 0 && (
                <Button
                  type="button"
                  size="sm"
                  onClick={() => openSmartboardAt(0)}
                  className="h-9 rounded-xl bg-sky-500 hover:bg-sky-600 text-white px-3 text-xs font-extrabold shadow-xs border border-sky-600 border-b-[3px] border-b-sky-800 cursor-pointer active:translate-y-[1px]"
                >
                  <Maximize2 className="mr-1.5 h-3.5 w-3.5" />
                  <span>Odak Modu</span>
                </Button>
              )}

              <Button
                type="button"
                size="sm"
                onClick={handlePrint}
                className="h-9 rounded-xl bg-emerald-500 hover:bg-emerald-600 text-white px-3 text-xs font-extrabold shadow-xs border border-emerald-600 border-b-[3px] border-b-emerald-800 cursor-pointer active:translate-y-[1px]"
              >
                <Printer className="mr-1.5 h-3.5 w-3.5" />
                <span>A4 Yazdır / PDF</span>
              </Button>
            </div>
          </div>

          {!isEditing && (
            <div
              className="flex flex-wrap items-center gap-2 border-t border-dashed border-slate-200 pt-2"
              role="search"
            >
              <div className="relative min-w-[200px] flex-1">
                <Search className="pointer-events-none absolute left-2.5 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400" />
                <input
                  ref={searchInputRef}
                  type="text"
                  value={searchQuery}
                  onChange={(e) => setSearchQuery(e.target.value)}
                  onKeyDown={handleSearchKeyDown}
                  placeholder="Özet içinde ara: kavram, bölüm, tablo, not..."
                  aria-label="Özet içinde ara"
                  className="h-9 w-full rounded-xl border-2 border-slate-200 bg-slate-50 pl-9 pr-16 text-xs sm:text-sm font-semibold text-slate-800 placeholder:text-slate-400 focus:border-sky-400 focus:bg-white focus:outline-none focus-visible:ring-2 focus-visible:ring-sky-200"
                />
                <div className="absolute right-1.5 top-1/2 flex -translate-y-1/2 items-center gap-1">
                  {searchQuery && (
                    <button
                      type="button"
                      onClick={() => {
                        setSearchQuery('');
                        searchInputRef.current?.focus();
                      }}
                      aria-label="Aramayı temizle"
                      title="Aramayı temizle"
                      className="inline-flex h-6 w-6 items-center justify-center rounded-lg text-slate-400 hover:bg-slate-200 hover:text-slate-700 cursor-pointer active:scale-90 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-amber-400"
                    >
                      <X className="h-3.5 w-3.5" />
                    </button>
                  )}
                  <kbd className="hidden sm:inline-flex h-6 items-center rounded-md border border-slate-200 bg-white px-1.5 text-[10px] font-bold text-slate-400">
                    /
                  </kbd>
                </div>
              </div>
              {isSearchActive && (
                <span
                  className={cn(
                    'inline-flex items-center gap-1 rounded-xl border px-2.5 py-1 text-xs font-extrabold',
                    searchResults.length > 0
                      ? 'border-sky-200 bg-sky-50 text-sky-800'
                      : 'border-amber-200 bg-amber-50 text-amber-800'
                  )}
                >
                  {searchResults.length > 0 ? `${searchResults.length} sonuç` : 'Eşleşme yok'}
                </span>
              )}
            </div>
          )}
        </div>
      )}

      {/* İÇİNDEKİLER PANELİ */}
      {tocOpen && (
        <nav
          id="summary-toc-panel"
          aria-label="Özet içindekiler"
          className="mb-4 rounded-2xl border-2 border-slate-200/90 bg-white/95 p-3 shadow-sm backdrop-blur-md"
        >
          <div className="mb-2 flex items-center justify-between gap-2">
            <span className="inline-flex items-center gap-1.5 text-xs font-black uppercase tracking-wider text-slate-600">
              <List className="h-3.5 w-3.5 text-sky-600" /> İçindekiler
            </span>
            <button
              type="button"
              onClick={() => setTocOpen(false)}
              aria-label="İçindekileri kapat"
              className="inline-flex h-7 w-7 items-center justify-center rounded-lg text-slate-400 hover:bg-slate-100 hover:text-slate-700 cursor-pointer active:scale-90 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-amber-400"
            >
              <X className="h-3.5 w-3.5" />
            </button>
          </div>
          <div className="grid grid-cols-1 gap-1.5 sm:grid-cols-2 lg:grid-cols-3">
            {tocEntries.map((entry) => (
              <button
                key={entry.key}
                type="button"
                onClick={() => jumpToTarget(entry.key, entry.sectionIndex)}
                className="flex min-w-0 items-center justify-between gap-2 rounded-xl border border-slate-200 bg-slate-50 px-3 py-2 text-left text-xs font-bold text-slate-700 hover:border-sky-300 hover:bg-white active:scale-[0.98] cursor-pointer transition-all focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-amber-400"
              >
                <span className="truncate">{entry.label}</span>
                {typeof entry.count === 'number' && (
                  <span className="shrink-0 rounded-full border border-slate-200 bg-white px-1.5 py-0.5 text-[10px] font-black text-slate-500">
                    {entry.count}
                  </span>
                )}
              </button>
            ))}
          </div>
        </nav>
      )}

      {/* TAM METİN ARAMA SONUÇLARI */}
      {isSearchActive && (
        <div className="mb-4 rounded-2xl border-2 border-sky-200 bg-sky-50/80 p-3 shadow-sm">
          <div className="mb-2 flex items-center justify-between gap-2">
            <p className="text-xs font-black uppercase tracking-wider text-sky-800">
              {searchResults.length > 0
                ? `${searchResults.length} sonuç · gitmek için tıkla`
                : 'Eşleşme bulunamadı'}
            </p>
            <button
              type="button"
              onClick={() => setSearchQuery('')}
              className="inline-flex items-center gap-1 rounded-lg px-2 py-1 text-[11px] font-extrabold text-sky-700 hover:bg-sky-100 cursor-pointer active:scale-95 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-amber-400"
            >
              <X className="h-3 w-3" /> Aramayı Temizle
            </button>
          </div>
          {searchResults.length === 0 ? (
            <p className="py-2 text-center text-xs font-semibold text-slate-500">
              “{searchQuery.trim()}” için bu özette eşleşen bir bölüm, kavram veya not yok.
            </p>
          ) : (
            <div className="grid max-h-64 grid-cols-1 gap-1.5 overflow-y-auto pr-0.5 sm:grid-cols-2">
              {searchResults.map((result) => (
                <button
                  key={result.id}
                  type="button"
                  onClick={() => jumpToTarget(result.targetKey, result.sectionIndex)}
                  className="flex min-w-0 flex-col gap-0.5 rounded-xl border border-sky-200 bg-white px-3 py-2 text-left hover:border-sky-400 hover:bg-sky-50/60 active:scale-[0.99] cursor-pointer transition-all focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-amber-400"
                >
                  <span className="truncate text-[10px] font-black uppercase tracking-wider text-sky-600">
                    {result.group}
                  </span>
                  <span className="truncate text-xs font-extrabold text-slate-900">
                    <HighlightedText text={result.label} searchQuery={activeSearchQuery} />
                  </span>
                  <span className="line-clamp-2 text-[11px] font-semibold leading-snug text-slate-500">
                    <HighlightedText text={result.snippet} searchQuery={activeSearchQuery} />
                  </span>
                </button>
              ))}
            </div>
          )}
        </div>
      )}

      {/* Sketchnote Defter Kağıdı Gövdesi */}
      <div
        className="mx-auto w-full max-w-[1140px] rounded-2xl sm:rounded-3xl border-2 border-slate-200/90 bg-white px-3.5 py-5 sm:px-7 sm:py-7 shadow-sm space-y-5 sm:space-y-6"
        style={{
          fontFamily: "'Patrick Hand', 'Neucha', 'Plus Jakarta Sans', system-ui, sans-serif",
          fontSize: `${fontScale * 17.5}px`,
          lineHeight: lineHeightValue,
          backgroundImage: 'radial-gradient(#cbd5e1 1.15px, transparent 1.15px)',
          backgroundSize: '22px 22px',
        }}
      >
        {/* Marka Şeridi */}
        <div className="flex flex-col sm:flex-row items-center justify-between gap-2 border-b border-dashed border-slate-300 pb-3 text-center sm:text-left">
          <div className="inline-flex items-center gap-2 rounded-full border-2 border-[#0284c7] bg-[#f0f9ff] px-3.5 py-1 text-sm font-bold text-[#0284c7] shadow-[2px_2px_0_#0284c7]">
            <span>🕌</span>
            <strong>DinDersi Atölyesi</strong>
          </div>
          <div className="text-xs sm:text-sm font-semibold italic text-slate-500">
            MEB Müfredatına Tam Uyumlu Özgün Ders Notu
          </div>
        </div>

        {/* 3 Sütunlu Ortalanmış Sketchnote Başlık */}
        <header className="grid grid-cols-1 lg:grid-cols-[minmax(145px,205px)_1fr_minmax(150px,215px)] items-center gap-4 border-b-[2.5px] border-dashed border-[#94a3b8] pb-5">
          {/* Sol Rozet */}
          <div
            className="justify-self-center lg:justify-self-start bg-[#fde047] text-[#1e293b] font-bold px-3.5 py-2 border-[2.5px] border-[#1e293b] shadow-[3px_3px_0_#1e293b] text-center max-w-[215px] leading-snug -rotate-2"
            style={{ borderRadius: '255px 15px 225px 15px / 15px 225px 15px 255px' }}
          >
            <div className="text-base">★ {activeData.header.grade}</div>
            <div className="text-xs sm:text-sm opacity-90">{activeData.header.courseTitle}</div>
          </div>

          {/* Orta Başlık + Pembe Alt Başlık */}
          <div className="flex flex-col items-center text-center min-w-0 px-1">
            {activeData.header.unitTitle && (
              <span className="mb-1.5 inline-flex items-center rounded-full bg-indigo-50 border border-indigo-200 px-3 py-0.5 text-xs font-bold text-indigo-700 font-sans">
                {activeData.header.unitTitle}
              </span>
            )}
            {isEditing ? (
              <div className="w-full max-w-lg space-y-2 font-sans">
                <input
                  value={draft.header.title}
                  onChange={(e) =>
                    setDraft({ ...draft, header: { ...draft.header, title: e.target.value } })
                  }
                  className="w-full rounded-xl border-2 border-[#0284c7] bg-[#e0f2fe] px-3 py-1.5 text-center text-xl font-bold text-slate-900"
                  placeholder="Konu Başlığı"
                />
                <input
                  value={draft.header.subtitle}
                  onChange={(e) =>
                    setDraft({ ...draft, header: { ...draft.header, subtitle: e.target.value } })
                  }
                  className="w-full rounded-full border border-pink-400 bg-pink-50 px-3 py-1 text-center text-xs font-bold text-pink-900"
                  placeholder="Alt Başlık"
                />
              </div>
            ) : (
              <>
                <h1
                  className="text-2xl sm:text-3xl md:text-[34px] font-bold text-[#0f172a] bg-[#e0f2fe] border-[2.5px] border-[#0284c7] px-5 sm:px-7 py-1.5 rounded-2xl shadow-[3px_3px_0_#0284c7] leading-tight break-words max-w-full"
                  style={{ fontFamily: "'Caveat', cursive" }}
                >
                  {activeData.header.title}
                </h1>
                {activeData.header.subtitle && (
                  <div className="mt-2.5 bg-[#f472b6] text-white text-sm sm:text-base font-bold px-4 py-0.5 rounded-full shadow-[2px_2px_0_#be185d] rotate-[0.7deg] max-w-full">
                    ✨ {activeData.header.subtitle}
                  </div>
                )}
              </>
            )}
          </div>

          {/* Sağ Altın Kural Kutusu */}
          {activeData.header.mottoOrQuote?.text ? (
            <div className="justify-self-center lg:justify-self-end w-full max-w-[260px] lg:max-w-[215px] bg-[#f8fafc] border-[1.5px] border-dashed border-[#94a3b8] rounded-xl px-3 py-2 text-center lg:text-right text-sm text-[#475569] leading-snug">
              <strong className="block text-[#0369a1] text-[15px] mb-0.5">
                🌙 {activeData.header.mottoOrQuote.label || 'Altın Kural'}
              </strong>
              <span>“{activeData.header.mottoOrQuote.text}”</span>
              {activeData.header.mottoOrQuote.source && (
                <span className="block text-xs text-slate-500 mt-0.5">
                  ({activeData.header.mottoOrQuote.source})
                </span>
              )}
            </div>
          ) : (
            <div className="hidden lg:block" />
          )}
        </header>

        {/* ⭐ SARI KAVRAMLAR KUTUSU */}
        {activeData.concepts.length > 0 && (
          <section
            ref={(el) => {
              sectionRefs.current['concepts'] = el;
            }}
            className={cn(
              'scroll-mt-24 transition-shadow bg-[#fefce8] border-[2.5px] border-[#eab308] shadow-[3.5px_3.5px_0_#ca8a04] p-4 sm:p-5',
              flashKey === 'concepts' && 'ring-4 ring-sky-300 ring-offset-2 ring-offset-white'
            )}
            style={{ borderRadius: '28px 18px 26px 16px / 16px 26px 18px 28px' }}
          >
            <div className="flex flex-wrap items-center justify-between gap-2 mb-3.5">
              <button
                type="button"
                onClick={() => setConceptsOpen((v) => !v)}
                className="inline-flex items-center flex-wrap gap-2 text-left cursor-pointer"
              >
                <span
                  className="text-2xl sm:text-[27px] font-bold text-[#a16207] tracking-wide"
                  style={{ fontFamily: "'Caveat', cursive" }}
                >
                  ⭐ KAVRAMLAR KUTUSU
                </span>
                <span className="bg-[#ef4444] text-white text-xs sm:text-sm px-2.5 py-0.5 rounded-xl shadow-[1.5px_1.5px_0_#991b1b] font-bold">
                  {activeData.concepts.length} Temel Kavram 🎯
                </span>
                {showConcepts ? (
                  <ChevronUp className="h-4 w-4 text-[#a16207]" />
                ) : (
                  <ChevronDown className="h-4 w-4 text-[#a16207]" />
                )}
              </button>

              <div className="flex items-center gap-2">
                {activeData.concepts.length >= 6 && showConcepts && (
                  <div className="relative font-sans">
                    <Search className="pointer-events-none absolute left-2.5 top-1/2 h-3.5 w-3.5 -translate-y-1/2 text-amber-700/60" />
                    <input
                      type="text"
                      value={conceptQuery}
                      onChange={(e) => setConceptQuery(e.target.value)}
                      placeholder="Kavram ara..."
                      className="h-8 w-36 sm:w-44 rounded-xl border-2 border-[#eab308] bg-white pl-8 pr-2.5 text-xs font-semibold text-slate-800 placeholder:text-slate-400 focus:outline-none"
                    />
                  </div>
                )}
                <button
                  type="button"
                  onClick={() => openSmartboardAt(0)}
                  className="font-sans inline-flex items-center gap-1 rounded-xl border-2 border-[#eab308] bg-white hover:bg-[#fef08a] px-2.5 py-1 text-xs font-extrabold text-[#a16207] shadow-xs cursor-pointer transition-colors"
                  title="Kavramları Odak Modunda Aç"
                >
                  <Maximize2 className="h-3.5 w-3.5" />
                  <span className="hidden sm:inline">Odakla</span>
                </button>
              </div>
            </div>

            {showConcepts && (
              <>
                {filteredConcepts.length === 0 ? (
                  <p className="py-4 text-center text-sm text-amber-800/80 font-sans">
                    Aramanızla eşleşen kavram bulunamadı.
                  </p>
                ) : (
                  <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3 sm:gap-3.5">
                    {filteredConcepts.map((c, idx) => (
                      <div
                        key={`${c.term}-${idx}`}
                        className="bg-white/85 border-[1.5px] border-[#fde047] rounded-xl p-3 sm:p-3.5 flex flex-col gap-1.5 shadow-[1px_2px_4px_rgba(0,0,0,0.03)]"
                      >
                        {isEditing ? (
                          <div className="space-y-1.5 font-sans">
                            <input
                              value={c.term}
                              onChange={(e) => {
                                const next = [...draft.concepts];
                                next[idx] = { ...next[idx], term: e.target.value };
                                setDraft({ ...draft, concepts: next });
                              }}
                              className="w-full rounded-lg border border-amber-300 bg-white px-2.5 py-1 text-xs font-bold text-slate-900"
                            />
                            <textarea
                              value={c.definition}
                              onChange={(e) => {
                                const next = [...draft.concepts];
                                next[idx] = { ...next[idx], definition: e.target.value };
                                setDraft({ ...draft, concepts: next });
                              }}
                              rows={2}
                              className="w-full rounded-lg border border-amber-300 bg-white px-2.5 py-1 text-xs text-slate-700"
                            />
                          </div>
                        ) : (
                          <>
                            <div>
                              <span
                                className={cn(
                                  'inline-block font-bold px-3 py-0.5 rounded-full text-[15px] border-[1.5px] leading-snug',
                                  CONCEPT_BADGE_STYLES[c.color || 'amber']
                                )}
                              >
                                <HighlightedText text={c.term} searchQuery={activeSearchQuery} />
                              </span>
                            </div>
                            <p
                              className="text-[0.98em] text-[#1e293b]"
                              style={{ lineHeight: lineHeightValue }}
                            >
                              <HighlightedText
                                text={c.definition}
                                keywords={c.highlightKeyword ? [c.highlightKeyword] : undefined}
                                searchQuery={activeSearchQuery}
                              />
                            </p>
                          </>
                        )}
                      </div>
                    ))}
                  </div>
                )}
              </>
            )}
          </section>
        )}

        {/* 📌 RENKLİ KONU BÖLÜMLERİ */}
        {activeData.sections.map((sec, sIdx) => {
          const theme = SKETCH_BOX_THEMES[sec.themeColor || 'sky'] || SKETCH_BOX_THEMES.sky;
          const sectionKey = `section-${sIdx}`;
          const isSearchMatch = isSearchActive && searchTargetKeys.has(sectionKey);
          const isCollapsed = !!collapsedSections[sIdx] && !isEditing && !isSearchMatch;
          const sbIndex = (activeData.concepts.length > 0 ? 1 : 0) + sIdx;

          return (
            <section
              key={`${sec.title}-${sIdx}`}
              ref={(el) => {
                sectionRefs.current[sectionKey] = el;
              }}
              className={cn(
                'scroll-mt-24 transition-shadow border-[2.5px] p-4 sm:p-5',
                theme.box,
                flashKey === sectionKey && 'ring-4 ring-sky-300 ring-offset-2 ring-offset-white'
              )}
              style={{ borderRadius: '28px 18px 26px 16px / 16px 26px 18px 28px' }}
            >
              <div className="flex items-start sm:items-center justify-between gap-2 mb-3">
                <button
                  type="button"
                  onClick={() => toggleSection(sIdx)}
                  className="flex min-w-0 flex-1 items-center gap-2 text-left cursor-pointer"
                >
                  <span
                    className={cn(
                      'text-2xl sm:text-[27px] font-bold leading-tight tracking-wide',
                      theme.titleColor
                    )}
                    style={{ fontFamily: "'Caveat', cursive" }}
                  >
                    📌 <HighlightedText text={sec.title} searchQuery={activeSearchQuery} />
                  </span>
                  {isCollapsed ? (
                    <ChevronDown className={cn('h-4 w-4 flex-shrink-0', theme.titleColor)} />
                  ) : (
                    <ChevronUp className={cn('h-4 w-4 flex-shrink-0', theme.titleColor)} />
                  )}
                </button>

                <button
                  type="button"
                  onClick={() => openSmartboardAt(sbIndex)}
                  className={cn(
                    'font-sans inline-flex items-center gap-1 rounded-xl border px-2.5 py-1 text-xs font-extrabold shadow-xs cursor-pointer transition-opacity hover:opacity-85 flex-shrink-0',
                    theme.pillBg
                  )}
                  title="Bu Bölümü Akıllı Tahta Odak Modunda Aç"
                >
                  <Maximize2 className="h-3.5 w-3.5" />
                  <span className="hidden sm:inline">Odakla</span>
                </button>
              </div>

              {sec.subtitle && !isCollapsed && (
                <p className="mb-3 text-sm sm:text-base text-slate-600 font-semibold italic">
                  <HighlightedText text={sec.subtitle} searchQuery={activeSearchQuery} />
                </p>
              )}

              {!isCollapsed && (
                <div className="grid grid-cols-1 md:grid-cols-2 gap-3 sm:gap-4">
                  {sec.items.map((item, iIdx) => (
                    <article
                      key={iIdx}
                      className="flex items-start gap-2.5 rounded-xl bg-white/75 border border-black/10 p-3 sm:p-3.5 shadow-[1px_1px_3px_rgba(0,0,0,0.03)]"
                    >
                      <span
                        className={cn(
                          'w-[26px] h-[26px] min-w-[26px] rounded-full text-white font-bold flex items-center justify-center text-sm mt-0.5 shadow-[1px_1px_0_rgba(0,0,0,0.2)]',
                          theme.numBg
                        )}
                      >
                        {iIdx + 1}
                      </span>
                      {isEditing ? (
                        <div className="flex-1 space-y-1.5 font-sans">
                          <input
                            value={item.label}
                            onChange={(e) => {
                              const nextSecs = [...draft.sections];
                              const nextItems = [...nextSecs[sIdx].items];
                              nextItems[iIdx] = { ...nextItems[iIdx], label: e.target.value };
                              nextSecs[sIdx] = { ...nextSecs[sIdx], items: nextItems };
                              setDraft({ ...draft, sections: nextSecs });
                            }}
                            className="w-full rounded-lg border border-slate-300 bg-white px-2.5 py-1 text-xs font-bold text-slate-900"
                          />
                          <textarea
                            value={item.text}
                            onChange={(e) => {
                              const nextSecs = [...draft.sections];
                              const nextItems = [...nextSecs[sIdx].items];
                              nextItems[iIdx] = { ...nextItems[iIdx], text: e.target.value };
                              nextSecs[sIdx] = { ...nextSecs[sIdx], items: nextItems };
                              setDraft({ ...draft, sections: nextSecs });
                            }}
                            rows={2}
                            className="w-full rounded-lg border border-slate-300 bg-white px-2.5 py-1 text-xs text-slate-700"
                          />
                        </div>
                      ) : (
                        <div
                          className="min-w-0 text-[1em] text-[#334155]"
                          style={{ lineHeight: lineHeightValue }}
                        >
                          <strong className="text-[#0f172a] font-bold">
                            <HighlightedText text={item.label} searchQuery={activeSearchQuery} />
                            :{' '}
                          </strong>
                          <HighlightedText
                            text={item.text}
                            keywords={item.highlightWords}
                            searchQuery={activeSearchQuery}
                          />
                        </div>
                      )}
                    </article>
                  ))}
                </div>
              )}
            </section>
          );
        })}

        {/* 📊 KARŞILAŞTIRMA TABLOSU */}
        {activeData.comparisonTable && activeData.comparisonTable.rows.length > 0 && (
          <section
            ref={(el) => {
              sectionRefs.current['comparison'] = el;
            }}
            className={cn(
              'scroll-mt-24 transition-shadow bg-[#faf5ff] border-[2.5px] border-[#9333ea] shadow-[3.5px_3.5px_0_#9333ea] p-4 sm:p-5',
              flashKey === 'comparison' && 'ring-4 ring-sky-300 ring-offset-2 ring-offset-white'
            )}
            style={{ borderRadius: '26px 16px 24px 16px / 16px 24px 16px 26px' }}
          >
            <div className="flex items-center gap-2 mb-3">
              <Table2 className="h-5 w-5 text-[#7e22ce]" />
              <h2
                className="text-2xl sm:text-[27px] font-bold text-[#7e22ce] leading-tight"
                style={{ fontFamily: "'Caveat', cursive" }}
              >
                <HighlightedText
                  text={activeData.comparisonTable.title}
                  searchQuery={activeSearchQuery}
                />
              </h2>
            </div>
            <div className="overflow-x-auto rounded-xl border border-[#d8b4fe] bg-white">
              <table className="w-full min-w-[460px] border-collapse text-sm sm:text-base">
                <thead>
                  <tr className="bg-[#f3e8ff] text-left">
                    {activeData.comparisonTable.headers.map((h, idx) => (
                      <th
                        key={idx}
                        className="border-b-2 border-[#d8b4fe] px-3.5 py-2.5 font-bold text-[#581c87]"
                      >
                        <HighlightedText text={h} searchQuery={activeSearchQuery} />
                      </th>
                    ))}
                  </tr>
                </thead>
                <tbody>
                  {activeData.comparisonTable.rows.map((row, rIdx) => (
                    <tr key={rIdx} className="border-b border-[#f3e8ff] even:bg-[#faf5ff]/60">
                      {row.map((cell, cIdx) => (
                        <td
                          key={cIdx}
                          className={cn(
                            'px-3.5 py-2 text-[#1e293b] leading-snug',
                            cIdx === 0 && 'font-bold text-[#581c87]'
                          )}
                        >
                          <HighlightedText text={cell} searchQuery={activeSearchQuery} />
                        </td>
                      ))}
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </section>
        )}

        {/* ⚡ YEŞİL KUTU: KRİTİK NOKTALAR */}
        {activeData.criticalPoints.length > 0 && (
          <section
            ref={(el) => {
              sectionRefs.current['critical'] = el;
            }}
            className={cn(
              'scroll-mt-24 transition-shadow bg-[#f0fdf4] border-[2.5px] border-[#16a34a] shadow-[3.5px_3.5px_0_#16a34a] p-4 sm:p-5',
              flashKey === 'critical' && 'ring-4 ring-sky-300 ring-offset-2 ring-offset-white'
            )}
            style={{ borderRadius: '26px 16px 24px 16px / 16px 24px 16px 26px' }}
          >
            <div
              className="text-2xl sm:text-[27px] font-bold text-[#15803d] mb-3 tracking-wide"
              style={{ fontFamily: "'Caveat', cursive" }}
            >
              ⚡ EN ÇOK KARIŞTIRILANLAR &amp; KRİTİK NOKTALAR ⚠️
            </div>
            <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
              {activeData.criticalPoints.map((pt, idx) => (
                <div
                  key={idx}
                  className="bg-white/85 border-[1.5px] border-[#86efac] rounded-xl p-3 sm:p-3.5 text-[0.98em] text-[#1e293b]"
                  style={{ lineHeight: lineHeightValue }}
                >
                  <strong className="text-[#166534]">
                    <HighlightedText text={pt.title} searchQuery={activeSearchQuery} />
                    :{' '}
                  </strong>
                  <span>
                    <HighlightedText text={pt.description} searchQuery={activeSearchQuery} />
                  </span>
                </div>
              ))}
            </div>
          </section>
        )}

        {/* 📝 KISA DEFTER NOTLARI (AÇILIR KAPANIR) */}
        {activeData.notebookNotes.length > 0 && (
          <section
            ref={(el) => {
              sectionRefs.current['notes'] = el;
            }}
            className={cn(
              'scroll-mt-24 transition-shadow rounded-2xl border-2 border-dashed border-slate-300 bg-white/85 overflow-hidden',
              flashKey === 'notes' && 'ring-4 ring-sky-300 ring-offset-2 ring-offset-white'
            )}
          >
            <button
              type="button"
              onClick={() => setNotesOpen((v) => !v)}
              className="flex w-full items-center justify-between px-4 py-3 bg-slate-50/70 hover:bg-slate-100/70 transition-colors cursor-pointer"
            >
              <div className="flex items-center gap-2 text-left">
                <StickyNote className="h-5 w-5 text-amber-600" />
                <div>
                  <span
                    className="text-xl font-bold text-slate-800"
                    style={{ fontFamily: "'Caveat', cursive" }}
                  >
                    ✏️ Deftere Yazılacak Kısa Notlar
                  </span>
                  <span className="ml-2 font-sans text-xs font-bold text-slate-500">
                    ({activeData.notebookNotes.reduce((a, g) => a + g.points.length, 0)} madde)
                  </span>
                </div>
              </div>
              {showNotes ? (
                <ChevronUp className="h-4 w-4 text-slate-500" />
              ) : (
                <ChevronDown className="h-4 w-4 text-slate-500" />
              )}
            </button>
            {showNotes && (
              <div className="p-4 grid grid-cols-1 md:grid-cols-2 gap-3 border-t border-dashed border-slate-200">
                {activeData.notebookNotes.map((group, gIdx) => (
                  <div
                    key={gIdx}
                    className="rounded-xl border border-amber-200 bg-[#fefce8]/70 p-3 space-y-1.5"
                  >
                    <h4 className="font-sans text-xs font-black uppercase tracking-wider text-amber-800">
                      <HighlightedText text={group.groupTitle} searchQuery={activeSearchQuery} />
                    </h4>
                    <ul className="space-y-1 text-[0.95em] text-slate-800">
                      {group.points.map((pt, pIdx) => (
                        <li
                          key={pIdx}
                          className="flex items-start gap-2"
                          style={{ lineHeight: lineHeightValue }}
                        >
                          <span className="text-amber-600 font-bold">•</span>
                          <span>
                            <HighlightedText text={pt} searchQuery={activeSearchQuery} />
                          </span>
                        </li>
                      ))}
                    </ul>
                  </div>
                ))}
              </div>
            )}
          </section>
        )}

        {/* Sketchnote Altbilgi */}
        <footer className="flex flex-col sm:flex-row items-center justify-between gap-2 border-t-2 border-dashed border-slate-300 pt-3 text-sm text-slate-500 text-center sm:text-left">
          <div>
            🕌 <strong className="text-slate-700">DinDersi Atölyesi</strong> | MEB Müfredatına Tam Uyumlu Özgün Ders Notu
          </div>
          {activeData.footerQuote && (
            <div>
              🌱 <em>“{activeData.footerQuote}”</em>
            </div>
          )}
        </footer>
      </div>

      {/* Dahili Akıllı Tahta Odak Modalı */}
      {!onOpenSmartboardSection && (
        <SmartboardPresentationModal
          isOpen={internalModal.isOpen}
          onClose={() => setInternalModal((prev) => ({ ...prev, isOpen: false }))}
          sections={internalModal.sections}
          initialIndex={internalModal.currentIndex}
        />
      )}

      {/* A4 Baskı Portalı */}
      {mounted &&
        enablePrintPortal &&
        createPortal(<StructuredSummaryA4PrintSheet summary={activeData} />, document.body)}
    </div>
  );
}
