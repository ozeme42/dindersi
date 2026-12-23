import type { SmartboardSectionItem } from '@/components/smartboard-presentation-modal';

export type ConceptColor = 'amber' | 'emerald' | 'sky' | 'rose' | 'violet' | 'orange';
export type SectionThemeColor = 'sky' | 'rose' | 'violet' | 'amber' | 'emerald' | 'indigo';

export interface StructuredSummaryConcept {
  term: string;
  definition: string;
  highlightKeyword?: string;
  color?: ConceptColor;
}

export interface StructuredSummarySectionItem {
  label: string;
  text: string;
  highlightWords?: string[];
}

export interface StructuredSummarySection {
  title: string;
  subtitle?: string;
  themeColor?: SectionThemeColor;
  items: StructuredSummarySectionItem[];
}

export interface StructuredSummaryTable {
  title: string;
  headers: string[];
  rows: string[][];
}

export interface StructuredSummaryCriticalPoint {
  title: string;
  description: string;
}

export interface StructuredSummaryNoteGroup {
  groupTitle: string;
  points: string[];
}

export interface StructuredSummaryV2 {
  schema: 'dindersi-structured-summary-v2';
  version: 2;
  standardVersion?: string;
  type?: 'topic' | 'unit';
  header: {
    grade: string;
    courseTitle: string;
    unitTitle?: string;
    title: string;
    subtitle: string;
    mottoOrQuote?: {
      label?: string;
      text: string;
      source?: string;
    };
  };
  concepts: StructuredSummaryConcept[];
  sections: StructuredSummarySection[];
  comparisonTable?: StructuredSummaryTable | null;
  criticalPoints: StructuredSummaryCriticalPoint[];
  notebookNotes: StructuredSummaryNoteGroup[];
  footerQuote?: string;
}

const SCRIPT_ID = 'structured-summary-v2';

const CONCEPT_CYCLE: ConceptColor[] = ['amber', 'emerald', 'sky', 'rose', 'violet', 'orange'];
const SECTION_CYCLE: SectionThemeColor[] = ['sky', 'rose', 'violet', 'amber', 'emerald', 'indigo'];

const SUMMARY_TYPO_FIXES: Array<[RegExp, string]> = [
  [/İndirilüş/g, 'İndiriliş'],
  [/indirilüş/g, 'indiriliş'],
  [/İNDİRİLÜŞ/g, 'İNDİRİLİŞ'],
  [/Ayetelkkürsi/g, 'Ayetelkürsi'],
  [/ayetelkkürsi/g, 'ayetelkürsi'],
  [/Ayetel Kürsi/g, 'Ayetelkürsi'],
  [/ayetel kürsi/g, 'ayetelkürsi'],
  [/AYETEL\s*K?KÜRSİ/g, 'AYETELKÜRSİ'],
];

function cleanSummaryText(value: unknown): string {
  let text = String(value ?? '')
    .replace(/[\u200B-\u200D\uFEFF]/g, '')
    .replace(/\*\*([^*]+)\*\*/g, '$1')
    .replace(/__([^_]+)__/g, '$1')
    .replace(/[ \t]+/g, ' ')
    .replace(/\s*\n\s*/g, ' ')
    .trim();
  for (const [pattern, replacement] of SUMMARY_TYPO_FIXES) {
    text = text.replace(pattern, replacement);
  }
  return text;
}

function summaryCompareKey(value: string): string {
  return cleanSummaryText(value)
    .toLocaleLowerCase('tr')
    .replace(/[’‘`´]/g, "'")
    .replace(/\s+/g, ' ')
    .trim();
}

function summaryHighlightPresent(keyword: string, text: string): boolean {
  const needle = summaryCompareKey(keyword);
  if (!needle) return false;
  return summaryCompareKey(text).includes(needle);
}

function cleanHighlightWords(rawWords: unknown, text: string): string[] | undefined {
  if (!Array.isArray(rawWords)) return undefined;
  const seen = new Set<string>();
  const result: string[] = [];
  for (const raw of rawWords) {
    const word = cleanSummaryText(raw);
    if (!word || word.length < 2) continue;
    const key = summaryCompareKey(word);
    if (seen.has(key)) continue;
    if (!summaryHighlightPresent(word, text)) continue;
    seen.add(key);
    result.push(word);
    if (result.length >= 4) break;
  }
  return result.length > 0 ? result : undefined;
}

function escapeHtml(text: string): string {
  return String(text || '')
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#39;');
}

function escapeRegExp(str: string): string {
  return str.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
}

function highlightToHtml(text: string, keywords?: string[]): string {
  let out = escapeHtml(text);
  const valid = (keywords || [])
    .map((k) => k?.trim())
    .filter((k): k is string => !!k && k.length >= 2)
    .sort((a, b) => b.length - a.length);

  if (valid.length === 0) return out;
  const pattern = new RegExp(`(${valid.map((k) => escapeRegExp(escapeHtml(k))).join('|')})`, 'gi');
  out = out.replace(pattern, '<mark>$1</mark>');
  return out;
}

/**
 * Normalizes and fills missing optional fields of a candidate v2 summary object.
 */
export function normalizeStructuredSummary(raw: any): StructuredSummaryV2 | null {
  if (!raw || typeof raw !== 'object') return null;

  const headerObj = raw.header && typeof raw.header === 'object' ? raw.header : {};
  const title = cleanSummaryText(headerObj.title || raw.title || '');
  if (!title) return null;

  const seenConceptKeys = new Set<string>();
  const concepts: StructuredSummaryConcept[] = Array.isArray(raw.concepts)
    ? raw.concepts
        .map((c: any): StructuredSummaryConcept | null => {
          if (!c || typeof c !== 'object') return null;
          const term = cleanSummaryText(c.term || c.concept || '');
          const definition = cleanSummaryText(c.definition || c.desc || c.description || '');
          if (!term || !definition) return null;
          const key = summaryCompareKey(term);
          if (seenConceptKeys.has(key)) return null;
          seenConceptKeys.add(key);
          return {
            term,
            definition,
            highlightKeyword: c.highlightKeyword ? cleanSummaryText(c.highlightKeyword) : undefined,
            color: CONCEPT_CYCLE.includes(c.color) ? c.color : undefined,
          };
        })
        .filter((x: StructuredSummaryConcept | null): x is StructuredSummaryConcept => x !== null)
        .map((c: StructuredSummaryConcept, idx: number) => ({
          ...c,
          color: (c.color || CONCEPT_CYCLE[idx % CONCEPT_CYCLE.length]) as ConceptColor,
        }))
    : [];

  const seenSectionKeys = new Set<string>();
  const sections: StructuredSummarySection[] = Array.isArray(raw.sections)
    ? raw.sections
        .map((s: any): StructuredSummarySection | null => {
          if (!s || typeof s !== 'object') return null;
          const sTitle = cleanSummaryText(s.title || '');
          if (!sTitle) return null;
          const sectionKey = summaryCompareKey(sTitle);
          if (seenSectionKeys.has(sectionKey)) return null;
          seenSectionKeys.add(sectionKey);

          const seenItemKeys = new Set<string>();
          const items: StructuredSummarySectionItem[] = Array.isArray(s.items)
            ? s.items
                .map((it: any): StructuredSummarySectionItem | null => {
                  if (!it || typeof it !== 'object') return null;
                  const label = cleanSummaryText(it.label || it.title || '');
                  const text = cleanSummaryText(it.text || it.description || '');
                  if (!text && !label) return null;
                  const resolvedText = text || label;
                  const itemKey = summaryCompareKey(resolvedText);
                  if (seenItemKeys.has(itemKey)) return null;
                  seenItemKeys.add(itemKey);
                  return {
                    label: label || 'Bilgi',
                    text: resolvedText,
                    highlightWords: cleanHighlightWords(it.highlightWords, resolvedText),
                  };
                })
                .filter((x: StructuredSummarySectionItem | null): x is StructuredSummarySectionItem => x !== null)
            : [];
          if (items.length === 0) return null;
          return {
            title: sTitle,
            subtitle: s.subtitle ? cleanSummaryText(s.subtitle) : undefined,
            themeColor: SECTION_CYCLE.includes(s.themeColor) ? s.themeColor : undefined,
            items,
          };
        })
        .filter((x: StructuredSummarySection | null): x is StructuredSummarySection => x !== null)
        .map((s: StructuredSummarySection, idx: number) => ({
          ...s,
          themeColor: (s.themeColor || SECTION_CYCLE[idx % SECTION_CYCLE.length]) as SectionThemeColor,
        }))
    : [];

  if (concepts.length === 0 && sections.length === 0) return null;

  let comparisonTable: StructuredSummaryTable | null = null;
  if (raw.comparisonTable && typeof raw.comparisonTable === 'object') {
    const headers = Array.isArray(raw.comparisonTable.headers)
      ? raw.comparisonTable.headers.map((h: any) => cleanSummaryText(h)).filter(Boolean)
      : [];
    const rawRows = Array.isArray(raw.comparisonTable.rows)
      ? raw.comparisonTable.rows
          .filter((r: any) => Array.isArray(r) && r.length > 0)
          .map((r: any[]) => r.map((cell) => cleanSummaryText(cell)))
          .filter((r: string[]) => r.some((cell) => cell.length > 0))
      : [];
    if (headers.length >= 2 && rawRows.length > 0) {
      const rows = rawRows.map((row: string[]) => {
        const normalizedRow = row.slice(0, headers.length);
        while (normalizedRow.length < headers.length) normalizedRow.push('');
        return normalizedRow;
      });
      comparisonTable = {
        title: cleanSummaryText(raw.comparisonTable.title) || 'Karşılaştırma ve Özet Tablosu',
        headers,
        rows,
      };
    }
  }

  const seenCriticalKeys = new Set<string>();
  const criticalPoints: StructuredSummaryCriticalPoint[] = Array.isArray(raw.criticalPoints)
    ? raw.criticalPoints
        .map((p: any): StructuredSummaryCriticalPoint | null => {
          if (!p || typeof p !== 'object') return null;
          const pTitle = cleanSummaryText(p.title || 'Dikkat Edelim');
          const description = cleanSummaryText(p.description || p.text || '');
          if (!description) return null;
          const key = `${summaryCompareKey(pTitle)}::${summaryCompareKey(description)}`;
          if (seenCriticalKeys.has(key)) return null;
          seenCriticalKeys.add(key);
          return { title: pTitle, description };
        })
        .filter((x: StructuredSummaryCriticalPoint | null): x is StructuredSummaryCriticalPoint => x !== null)
    : [];

  const seenNotePointKeys = new Set<string>();
  const notebookNotes: StructuredSummaryNoteGroup[] = Array.isArray(raw.notebookNotes)
    ? raw.notebookNotes
        .map((g: any): StructuredSummaryNoteGroup | null => {
          if (!g || typeof g !== 'object') return null;
          const groupTitle = cleanSummaryText(g.groupTitle || g.title || 'Defter Notları');
          const points = Array.isArray(g.points)
            ? g.points
                .map((pt: any) => cleanSummaryText(pt))
                .filter((pt: string) => {
                  if (!pt) return false;
                  const key = summaryCompareKey(pt);
                  if (seenNotePointKeys.has(key)) return false;
                  seenNotePointKeys.add(key);
                  return true;
                })
            : [];
          if (points.length === 0) return null;
          return { groupTitle, points };
        })
        .filter((x: StructuredSummaryNoteGroup | null): x is StructuredSummaryNoteGroup => x !== null)
    : [];

  const mottoRaw = headerObj.mottoOrQuote;
  const mottoText = mottoRaw && typeof mottoRaw === 'object' ? cleanSummaryText(mottoRaw.text) : '';
  const mottoOrQuote = mottoText
    ? {
        label: cleanSummaryText(mottoRaw.label) || 'Altın Kural',
        text: mottoText,
        source: mottoRaw.source ? cleanSummaryText(mottoRaw.source) : undefined,
      }
    : undefined;

  const rawStandardVersion = raw.standardVersion ? cleanSummaryText(raw.standardVersion) : '';

  return {
    schema: 'dindersi-structured-summary-v2',
    version: 2,
    ...(rawStandardVersion ? { standardVersion: rawStandardVersion } : {}),
    type: raw.type === 'unit' ? 'unit' : 'topic',
    header: {
      grade: cleanSummaryText(headerObj.grade) || 'Ortaokul',
      courseTitle: cleanSummaryText(headerObj.courseTitle) || 'Din Kültürü ve Ahlak Bilgisi',
      unitTitle: headerObj.unitTitle ? cleanSummaryText(headerObj.unitTitle) : undefined,
      title,
      subtitle:
        cleanSummaryText(headerObj.subtitle) ||
        'Kapsamlı Konu Özeti, Temel Kavramlar ve Önemli Noktalar',
      mottoOrQuote,
    },
    concepts,
    sections,
    comparisonTable,
    criticalPoints,
    notebookNotes,
    footerQuote: cleanSummaryText(raw.footerQuote) || 'İlim rütbesi rütbelerin en yücesidir.',
  };
}

/**
 * Safely parses a StructuredSummaryV2 object from either:
 *  - A raw JSON string / object
 *  - An HTML string containing `<script id="structured-summary-v2" type="application/json">...</script>`
 * Returns null for legacy notebook-sheet HTML files so callers fall back smoothly.
 */
export function parseStructuredSummary(input: unknown): StructuredSummaryV2 | null {
  if (!input) return null;

  if (typeof input === 'object') {
    const candidate = normalizeStructuredSummary(input);
    if (candidate && ((input as any).version === 2 || (input as any).schema === SCRIPT_ID)) {
      return candidate;
    }
    return null;
  }

  if (typeof input !== 'string') return null;
  const trimmed = input.trim();
  if (!trimmed) return null;

  // 1. Direct JSON payload
  if (trimmed.startsWith('{') || trimmed.startsWith('```')) {
    try {
      const cleaned = trimmed
        .replace(/^```json\s*/i, '')
        .replace(/^```\s*/i, '')
        .replace(/```\s*$/i, '')
        .trim();
      const parsed = JSON.parse(cleaned);
      if (parsed && (parsed.version === 2 || parsed.schema === SCRIPT_ID || (parsed.header && (parsed.concepts || parsed.sections)))) {
        return normalizeStructuredSummary(parsed);
      }
    } catch {
      // Not pure JSON
    }
  }

  // 1b. Stray explanation text around a JSON object
  const firstBrace = trimmed.indexOf('{');
  const lastBrace = trimmed.lastIndexOf('}');
  if (firstBrace >= 0 && lastBrace > firstBrace) {
    try {
      const candidate = trimmed.slice(firstBrace, lastBrace + 1);
      const parsed = JSON.parse(candidate);
      if (parsed && (parsed.version === 2 || parsed.schema === SCRIPT_ID || (parsed.header && (parsed.concepts || parsed.sections)))) {
        return normalizeStructuredSummary(parsed);
      }
    } catch {
      // Not a recoverable JSON object
    }
  }

  // 2. Embedded JSON marker inside stored HTML
  const regex = new RegExp(
    `<script[^>]*id=["']${SCRIPT_ID}["'][^>]*>([\\s\\S]*?)<\\/script>`,
    'i'
  );
  const match = trimmed.match(regex);
  if (match && match[1]) {
    try {
      const rawJson = match[1].replace(/<\\\//g, '</').trim();
      const parsed = JSON.parse(rawJson);
      return normalizeStructuredSummary(parsed);
    } catch {
      return null;
    }
  }

  return null;
}

/**
 * Returns total human-readable word count of a structured summary.
 */
export function countStructuredSummaryWords(summary: StructuredSummaryV2): number {
  const parts: string[] = [
    summary.header.title,
    summary.header.subtitle,
    summary.header.mottoOrQuote?.text || '',
    ...summary.concepts.flatMap((c) => [c.term, c.definition]),
    ...summary.sections.flatMap((s) => [s.title, ...s.items.flatMap((it) => [it.label, it.text])]),
    ...(summary.comparisonTable
      ? [
          summary.comparisonTable.title,
          ...summary.comparisonTable.headers,
          ...summary.comparisonTable.rows.flat(),
        ]
      : []),
    ...summary.criticalPoints.flatMap((p) => [p.title, p.description]),
    ...summary.notebookNotes.flatMap((g) => [g.groupTitle, ...g.points]),
  ];
  return parts.join(' ').trim().split(/\s+/).filter(Boolean).length;
}

/**
 * Converts StructuredSummaryV2 into section items compatible with SmartboardPresentationModal.
 */
export function toSmartboardSections(summary: StructuredSummaryV2): SmartboardSectionItem[] {
  const result: SmartboardSectionItem[] = [];
  let idx = 0;

  if (summary.concepts.length > 0) {
    const cardsHtml = summary.concepts
      .map(
        (c) => `
        <div class="concept-card" style="background:#fffbeb;border:1.5px solid #fde68a;border-radius:14px;padding:12px 14px;break-inside:avoid;">
          <div style="margin-bottom:6px;"><span class="concept-badge badge-c-${escapeHtml(c.color || 'amber')}" style="display:inline-block;padding:3px 10px;border-radius:999px;font-weight:800;font-size:14px;background:#fef3c7;color:#92400e;">${escapeHtml(c.term)}</span></div>
          <div style="font-size:15px;line-height:1.5;color:#1e293b;">${highlightToHtml(c.definition, c.highlightKeyword ? [c.highlightKeyword] : undefined)}</div>
        </div>`
      )
      .join('');
    result.push({
      index: idx++,
      title: 'Temel Kavramlar',
      colorClass: 'box-yellow',
      html: `<div style="display:grid;grid-template-columns:repeat(auto-fit,minmax(240px,1fr));gap:12px;">${cardsHtml}</div>`,
    });
  }

  for (const sec of summary.sections) {
    const colorMap: Record<SectionThemeColor, string> = {
      sky: 'box-cyan',
      rose: 'box-pink',
      violet: 'box-purple',
      amber: 'box-yellow',
      emerald: 'box-green',
      indigo: 'box-cyan',
    };
    const itemsHtml = sec.items
      .map(
        (item, i) => `
        <div style="display:flex;gap:10px;align-items:flex-start;background:#ffffff;border:1.5px solid #e2e8f0;border-radius:14px;padding:12px 14px;break-inside:avoid;">
          <div style="flex-shrink:0;width:28px;height:28px;border-radius:9px;background:#0284c7;color:#fff;font-weight:800;font-size:14px;display:flex;align-items:center;justify-content:center;">${i + 1}</div>
          <div style="font-size:16px;line-height:1.55;color:#0f172a;">
            <strong>${escapeHtml(item.label)}:</strong> ${highlightToHtml(item.text, item.highlightWords)}
          </div>
        </div>`
      )
      .join('');

    result.push({
      index: idx++,
      title: sec.title,
      colorClass: colorMap[sec.themeColor || 'sky'] || 'box-cyan',
      html: `<div style="display:grid;grid-template-columns:repeat(auto-fit,minmax(260px,1fr));gap:12px;">${itemsHtml}</div>`,
    });
  }

  if (summary.comparisonTable && summary.comparisonTable.rows.length > 0) {
    const ths = summary.comparisonTable.headers
      .map((h) => `<th style="text-align:left;padding:10px 12px;background:#eef2ff;color:#312e81;font-weight:800;border-bottom:2px solid #c7d2fe;">${escapeHtml(h)}</th>`)
      .join('');
    const trs = summary.comparisonTable.rows
      .map(
        (row) =>
          `<tr>${row.map((cell) => `<td style="padding:9px 12px;border-bottom:1px solid #e2e8f0;color:#1e293b;">${escapeHtml(cell)}</td>`).join('')}</tr>`
      )
      .join('');
    result.push({
      index: idx++,
      title: summary.comparisonTable.title,
      colorClass: 'box-purple',
      html: `<div style="overflow-x:auto;border:1.5px solid #c7d2fe;border-radius:14px;background:#fff;"><table style="width:100%;border-collapse:collapse;font-size:15px;"><thead><tr>${ths}</tr></thead><tbody>${trs}</tbody></table></div>`,
    });
  }

  if (summary.criticalPoints.length > 0) {
    const ptsHtml = summary.criticalPoints
      .map(
        (pt) => `
        <div style="background:#ecfdf5;border:1.5px solid #a7f3d0;border-radius:14px;padding:12px 14px;break-inside:avoid;">
          <div style="font-weight:800;color:#065f46;margin-bottom:4px;font-size:15px;">${escapeHtml(pt.title)}</div>
          <div style="font-size:15px;line-height:1.5;color:#1e293b;">${escapeHtml(pt.description)}</div>
        </div>`
      )
      .join('');
    result.push({
      index: idx++,
      title: 'Kritik Noktalar & Dikkat Edilecekler',
      colorClass: 'box-green',
      html: `<div style="display:grid;grid-template-columns:repeat(auto-fit,minmax(240px,1fr));gap:12px;">${ptsHtml}</div>`,
    });
  }

  return result;
}

/**
 * Extracts flattened notes and concept definitions so `yazilacaklar` stays 100% synced with v2 summaries.
 */
export function toYazilacaklarData(summary: StructuredSummaryV2): {
  notes: string[];
  conceptDefinitions: { concept: string; definition: string }[];
} {
  const conceptDefinitions = summary.concepts.map((c) => ({
    concept: c.term,
    definition: c.definition,
  }));

  const notes: string[] = [];
  if (summary.notebookNotes.length > 0) {
    let counter = 1;
    for (const group of summary.notebookNotes) {
      if (group.groupTitle) {
        notes.push(`[BAŞLIK] ${group.groupTitle.toLocaleUpperCase('tr')}`);
      }
      for (const pt of group.points) {
        const cleanPt = pt.replace(/^\d+[\.\)]\s*/, '').trim();
        notes.push(`${counter++}. ${cleanPt}`);
      }
    }
  } else {
    let counter = 1;
    for (const sec of summary.sections) {
      notes.push(`[BAŞLIK] ${sec.title.toLocaleUpperCase('tr')}`);
      for (const item of sec.items) {
        notes.push(`${counter++}. ${item.label}: ${item.text}`);
      }
    }
  }

  return { notes, conceptDefinitions };
}

/**
 * Serializes a StructuredSummaryV2 object into a clean standalone A4-printable HTML document
 * embedding the canonical JSON inside `<script id="structured-summary-v2" type="application/json">`.
 * Native React viewers extract that JSON directly; standalone HTML viewers render crisp vector A4 HTML.
 */
export function serializeStructuredSummaryToHtml(summary: StructuredSummaryV2): string {
  const safeJson = JSON.stringify(summary).replace(/<\/script/gi, '<\\/script');

  const badgeClassMap: Record<ConceptColor, string> = {
    amber: 'badge-c-yellow',
    emerald: 'badge-c-green',
    sky: 'badge-c-cyan',
    rose: 'badge-c-pink',
    violet: 'badge-c-purple',
    orange: 'badge-c-orange',
  };

  const sectionBoxClassMap: Record<SectionThemeColor, { box: string; bullet: string }> = {
    sky: { box: 'box-cyan', bullet: '' },
    rose: { box: 'box-pink', bullet: 'bullet-num-pink' },
    violet: { box: 'box-purple', bullet: 'bullet-num-purple' },
    amber: { box: 'box-orange', bullet: 'bullet-num-orange' },
    emerald: { box: 'box-green', bullet: 'bullet-num-green' },
    indigo: { box: 'box-cyan', bullet: '' },
  };

  const conceptsHtml = summary.concepts.length
    ? `<section class="box box-yellow">
        <div class="box-title">⭐ KAVRAMLAR KUTUSU <span class="tag-highlight">${summary.concepts.length} Temel Kavram 🎯</span></div>
        <div class="concepts-grid">
          ${summary.concepts
            .map(
              (c) => `<div class="concept-card">
                <span class="concept-badge ${badgeClassMap[c.color || 'amber'] || 'badge-c-yellow'}">${escapeHtml(c.term)}</span>
                <div>${highlightToHtml(c.definition, c.highlightKeyword ? [c.highlightKeyword] : undefined)}</div>
              </div>`
            )
            .join('')}
        </div>
      </section>`
    : '';

  const sectionsHtml = summary.sections
    .map((sec) => {
      const style = sectionBoxClassMap[sec.themeColor || 'sky'] || sectionBoxClassMap.sky;
      return `<section class="box ${style.box}">
        <div class="box-title">📌 ${escapeHtml(sec.title)}</div>
        ${sec.subtitle ? `<p class="sec-sub">${escapeHtml(sec.subtitle)}</p>` : ''}
        <div class="columns-2">
          ${sec.items
            .map(
              (item, idx) => `<div class="list-item">
                <div class="bullet-num ${style.bullet}">${idx + 1}</div>
                <div class="list-content"><strong>${escapeHtml(item.label)}:</strong> ${highlightToHtml(item.text, item.highlightWords)}</div>
              </div>`
            )
            .join('')}
        </div>
      </section>`;
    })
    .join('');

  const tableHtml =
    summary.comparisonTable && summary.comparisonTable.rows.length > 0
      ? `<section class="box box-purple">
          <div class="box-title">📊 ${escapeHtml(summary.comparisonTable.title)}</div>
          <div class="table-wrap">
            <table>
              <thead><tr>${summary.comparisonTable.headers.map((h) => `<th>${escapeHtml(h)}</th>`).join('')}</tr></thead>
              <tbody>${summary.comparisonTable.rows
                .map((row) => `<tr>${row.map((cell) => `<td>${escapeHtml(cell)}</td>`).join('')}</tr>`)
                .join('')}</tbody>
            </table>
          </div>
        </section>`
      : '';

  const criticalHtml = summary.criticalPoints.length
    ? `<section class="box box-green">
        <div class="box-title">⚡ EN ÇOK KARIŞTIRILANLAR & KRİTİK NOKTALAR ⚠️</div>
        <div class="traps-grid">
          ${summary.criticalPoints
            .map(
              (p) => `<div class="trap-card"><strong>${escapeHtml(p.title)}:</strong> ${escapeHtml(p.description)}</div>`
            )
            .join('')}
        </div>
      </section>`
    : '';

  return `<!DOCTYPE html>
<html lang="tr">
<head>
  <meta charset="UTF-8" />
  <meta name="viewport" content="width=device-width, initial-scale=1.0" />
  <title>${escapeHtml(summary.header.title)} — DinDersi Atölyesi</title>
  <link rel="stylesheet" href="https://fonts.googleapis.com/css2?family=Caveat:wght@600;700&family=Patrick+Hand&display=swap" />
  <style>
    @page { size: A4 portrait; margin: 9mm 10mm; }
    * { box-sizing: border-box; margin: 0; padding: 0; }
    body {
      font-family: 'Patrick Hand', 'Neucha', cursive, sans-serif;
      color: #1e293b;
      background: #ffffff;
      line-height: 1.45;
      padding: 16px;
      -webkit-print-color-adjust: exact;
      print-color-adjust: exact;
    }
    .notebook-sheet {
      max-width: 1120px;
      margin: 0 auto;
      background: #ffffff;
      background-image: radial-gradient(#cbd5e1 1.15px, transparent 1.15px);
      background-size: 22px 22px;
      border-radius: 20px;
      padding: 20px 24px 28px;
    }
    .sheet-brand-bar {
      display: flex;
      justify-content: space-between;
      align-items: center;
      border-bottom: 1.5px dashed #cbd5e1;
      padding-bottom: 10px;
      margin-bottom: 16px;
      gap: 8px;
      flex-wrap: wrap;
    }
    .brand-pill {
      display: inline-flex;
      align-items: center;
      gap: 6px;
      background: #f0f9ff;
      border: 2px solid #0284c7;
      border-radius: 999px;
      padding: 4px 12px;
      box-shadow: 2px 2px 0 #0284c7;
      color: #0284c7;
      font-size: 16px;
      font-weight: 700;
    }
    .brand-motto { font-size: 13.5px; color: #64748b; font-style: italic; font-weight: 600; }
    .header {
      display: grid;
      grid-template-columns: minmax(140px, 195px) 1fr minmax(140px, 200px);
      align-items: center;
      gap: 14px;
      border-bottom: 2.5px dashed #94a3b8;
      padding-bottom: 16px;
      margin-bottom: 18px;
      break-inside: avoid;
    }
    .badge-grade {
      background: #fde047;
      color: #1e293b;
      font-size: 15.5px;
      font-weight: bold;
      padding: 6px 12px;
      border: 2.5px solid #1e293b;
      border-radius: 255px 15px 225px 15px / 15px 225px 15px 255px;
      transform: rotate(-2deg);
      box-shadow: 3px 3px 0 #1e293b;
      text-align: center;
    }
    .title-area { text-align: center; display: flex; flex-direction: column; align-items: center; }
    .title-banner {
      font-family: 'Caveat', cursive;
      font-size: 31px;
      font-weight: 700;
      color: #0f172a;
      border: 2.5px solid #0284c7;
      background: #e0f2fe;
      display: inline-block;
      padding: 4px 20px;
      border-radius: 14px;
      box-shadow: 3px 3px 0 #0284c7;
      line-height: 1.25;
    }
    .subtitle-banner {
      margin-top: 8px;
      background: #f472b6;
      color: #fff;
      font-size: 15.5px;
      font-weight: bold;
      padding: 3px 16px;
      border-radius: 20px;
      box-shadow: 2px 2px 0 #be185d;
      transform: rotate(0.7deg);
    }
    .quote-box {
      font-size: 14px;
      color: #475569;
      background: #f8fafc;
      padding: 8px 10px;
      border: 1.5px dashed #94a3b8;
      border-radius: 10px;
      text-align: right;
    }
    .quote-box strong { color: #0369a1; display: block; font-size: 14.5px; }
    .box {
      border: 2.5px solid;
      border-radius: 255px 15px 225px 15px / 15px 225px 15px 255px;
      padding: 16px 20px;
      margin-bottom: 18px;
    }
    .box-yellow { background: #fefce8; border-color: #eab308; box-shadow: 3px 3px 0 #eab308; }
    .box-cyan { background: #f0f9ff; border-color: #0284c7; box-shadow: 3px 3px 0 #0284c7; }
    .box-pink { background: #fdf2f8; border-color: #ec4899; box-shadow: 3px 3px 0 #ec4899; }
    .box-purple { background: #faf5ff; border-color: #9333ea; box-shadow: 3px 3px 0 #9333ea; }
    .box-orange { background: #fff7ed; border-color: #ea580c; box-shadow: 3px 3px 0 #ea580c; }
    .box-green { background: #f0fdf4; border-color: #16a34a; box-shadow: 3px 3px 0 #16a34a; }
    .box-title {
      font-family: 'Caveat', cursive;
      font-size: 25px;
      font-weight: 700;
      display: flex;
      align-items: center;
      flex-wrap: wrap;
      gap: 8px;
      margin-bottom: 12px;
      break-after: avoid;
    }
    .box-yellow .box-title { color: #a16207; }
    .box-cyan .box-title { color: #0369a1; }
    .box-pink .box-title { color: #be185d; }
    .box-purple .box-title { color: #7e22ce; }
    .box-orange .box-title { color: #c2410c; }
    .box-green .box-title { color: #15803d; }
    .tag-highlight {
      background: #ef4444;
      color: #fff;
      font-size: 13px;
      padding: 2px 10px;
      border-radius: 12px;
      font-family: 'Patrick Hand', cursive;
      box-shadow: 1px 1px 0 #991b1b;
    }
    .sec-sub { font-size: 14.5px; color: #475569; margin-bottom: 10px; font-style: italic; }
    .concepts-grid { display: grid; grid-template-columns: repeat(3, minmax(0, 1fr)); gap: 12px; }
    .concept-card {
      background: rgba(255, 255, 255, 0.85);
      border: 1.5px solid #fde047;
      border-radius: 12px;
      padding: 10px 12px;
      font-size: 16px;
      line-height: 1.38;
      break-inside: avoid;
      page-break-inside: avoid;
    }
    .concept-badge {
      display: inline-block;
      font-weight: bold;
      padding: 1px 10px;
      border-radius: 20px;
      font-size: 14.5px;
      border: 1.5px solid;
      margin-bottom: 5px;
    }
    .badge-c-yellow { background: #fef08a; color: #854d0e; border-color: #ca8a04; }
    .badge-c-green { background: #bbf7d0; color: #166534; border-color: #16a34a; }
    .badge-c-cyan { background: #bae6fd; color: #075985; border-color: #0284c7; }
    .badge-c-pink { background: #fbcfe8; color: #9d174d; border-color: #db2777; }
    .badge-c-purple { background: #e9d5ff; color: #6b21a8; border-color: #9333ea; }
    .badge-c-orange { background: #fed7aa; color: #9a3412; border-color: #ea580c; }
    .columns-2 { display: grid; grid-template-columns: repeat(2, minmax(0, 1fr)); gap: 12px 16px; }
    .list-item {
      display: flex;
      align-items: flex-start;
      gap: 9px;
      background: rgba(255, 255, 255, 0.72);
      border: 1px solid rgba(15, 23, 42, 0.08);
      border-radius: 10px;
      padding: 8px 10px;
      font-size: 16.5px;
      line-height: 1.4;
      break-inside: avoid;
      page-break-inside: avoid;
    }
    .bullet-num {
      width: 24px;
      height: 24px;
      min-width: 24px;
      border-radius: 50%;
      background: #0284c7;
      color: #fff;
      font-weight: bold;
      display: flex;
      align-items: center;
      justify-content: center;
      font-size: 13.5px;
      margin-top: 2px;
      box-shadow: 1px 1px 0 rgba(0, 0, 0, 0.2);
    }
    .bullet-num-pink { background: #ec4899; }
    .bullet-num-purple { background: #9333ea; }
    .bullet-num-orange { background: #ea580c; }
    .bullet-num-green { background: #16a34a; }
    mark { background: #fef08a; padding: 1px 5px; border-radius: 4px; font-weight: bold; color: #854d0e; }
    .table-wrap { overflow-x: auto; border-radius: 12px; border: 1.5px solid #d8b4fe; background: #fff; }
    table { width: 100%; border-collapse: collapse; font-size: 15px; }
    th, td { border: 1px solid #e9d5ff; padding: 7px 10px; text-align: left; }
    th { background: #f3e8ff; color: #581c87; font-weight: bold; }
    tr { break-inside: avoid; }
    .traps-grid { display: grid; grid-template-columns: repeat(2, minmax(0, 1fr)); gap: 10px; }
    .trap-card {
      background: rgba(255, 255, 255, 0.85);
      border: 1.5px solid #86efac;
      border-radius: 12px;
      padding: 9px 12px;
      font-size: 15.5px;
      break-inside: avoid;
      page-break-inside: avoid;
    }
    .trap-card strong { color: #166534; }
    .footer {
      border-top: 2px dashed #cbd5e1;
      padding-top: 10px;
      display: flex;
      justify-content: space-between;
      font-size: 13.5px;
      color: #64748b;
      flex-wrap: wrap;
      gap: 8px;
    }
    @media (max-width: 768px) {
      body { padding: 8px; }
      .notebook-sheet { padding: 14px 12px 24px; }
      .header { grid-template-columns: 1fr; text-align: center; justify-items: center; }
      .quote-box { text-align: center; }
      .concepts-grid, .columns-2, .traps-grid { grid-template-columns: 1fr; }
    }
    @media print {
      body { padding: 0; }
      .notebook-sheet { padding: 0; border-radius: 0; }
      .concepts-grid { grid-template-columns: repeat(3, minmax(0, 1fr)); }
      .columns-2, .traps-grid { grid-template-columns: repeat(2, minmax(0, 1fr)); }
    }
  </style>
</head>
<body>
  <div class="notebook-sheet" id="summaryCard">
    <div class="sheet-brand-bar">
      <div class="brand-pill"><span>🕌</span> <strong>DinDersi Atölyesi</strong></div>
      <div class="brand-motto">MEB Müfredatına Tam Uyumlu Özgün Ders Notu</div>
    </div>
    <header class="header">
      <div class="badge-grade">★ ${escapeHtml(summary.header.grade)}<br/>${escapeHtml(summary.header.courseTitle)}</div>
      <div class="title-area">
        <div class="title-banner">${escapeHtml(summary.header.title)}</div>
        <div class="subtitle-banner">✨ ${escapeHtml(summary.header.subtitle)}</div>
      </div>
      ${summary.header.mottoOrQuote ? `<div class="quote-box"><strong>🌙 ${escapeHtml(summary.header.mottoOrQuote.label || 'Altın Kural')}:</strong> “${escapeHtml(summary.header.mottoOrQuote.text)}”${summary.header.mottoOrQuote.source ? ` <em>(${escapeHtml(summary.header.mottoOrQuote.source)})</em>` : ''}</div>` : '<div></div>'}
    </header>
    ${conceptsHtml}
    ${sectionsHtml}
    ${tableHtml}
    ${criticalHtml}
    <footer class="footer">
      <div>🕌 <strong>DinDersi Atölyesi</strong> | MEB Müfredatına Tam Uyumlu Özgün Ders Notu</div>
      <div>🌱 <em>“${escapeHtml(summary.footerQuote || 'İlim rütbesi rütbelerin en yücesidir.')}”</em></div>
    </footer>
  </div>
  <script id="${SCRIPT_ID}" type="application/json">${safeJson}</script>
</body>
</html>`;
}
