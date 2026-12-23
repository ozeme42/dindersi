import type {
  StructuredSummaryConcept,
  StructuredSummarySection,
  StructuredSummaryV2,
} from '@/lib/structured-summary';

export const STRUCTURED_SUMMARY_STANDARD_VERSION = '2026.1';

export interface SummaryStandardProfile {
  label: string;
  minConcepts: number;
  maxConcepts: number;
  minSections: number;
  maxSections: number;
  minItemsPerSection: number;
  maxItemsPerSection: number;
  minCriticalPoints: number;
  maxCriticalPoints: number;
  minNotebookGroups: number;
  maxNotebookGroups: number;
  minPointsPerGroup: number;
  maxPointsPerGroup: number;
  minNotebookPointsTotal: number;
  minTableColumns: number;
  maxTableColumns: number;
  minTableRows: number;
  maxTableRows: number;
  minWordCount: number;
}

export const SUMMARY_STANDARD_PROFILES: Record<'topic' | 'unit', SummaryStandardProfile> = {
  topic: {
    label: 'Konu Özeti',
    minConcepts: 10,
    maxConcepts: 20,
    minSections: 4,
    maxSections: 6,
    minItemsPerSection: 4,
    maxItemsPerSection: 8,
    minCriticalPoints: 4,
    maxCriticalPoints: 6,
    minNotebookGroups: 3,
    maxNotebookGroups: 5,
    minPointsPerGroup: 2,
    maxPointsPerGroup: 5,
    minNotebookPointsTotal: 8,
    minTableColumns: 2,
    maxTableColumns: 4,
    minTableRows: 3,
    maxTableRows: 6,
    minWordCount: 450,
  },
  unit: {
    label: 'Ünite Özeti',
    minConcepts: 12,
    maxConcepts: 24,
    minSections: 4,
    maxSections: 7,
    minItemsPerSection: 4,
    maxItemsPerSection: 7,
    minCriticalPoints: 4,
    maxCriticalPoints: 6,
    minNotebookGroups: 3,
    maxNotebookGroups: 5,
    minPointsPerGroup: 2,
    maxPointsPerGroup: 5,
    minNotebookPointsTotal: 9,
    minTableColumns: 2,
    maxTableColumns: 4,
    minTableRows: 3,
    maxTableRows: 7,
    minWordCount: 550,
  },
};

export type SummaryStandardSeverity = 'error' | 'warning';

export interface SummaryStandardIssue {
  code: string;
  path: string;
  message: string;
  severity: SummaryStandardSeverity;
}

export interface SummaryStandardStats {
  concepts: number;
  sections: number;
  sectionItems: number;
  tableRows: number;
  criticalPoints: number;
  noteGroups: number;
  notePoints: number;
  wordCount: number;
}

export interface SummaryStandardReport {
  standardVersion: string;
  type: 'topic' | 'unit';
  score: number;
  ok: boolean;
  errorCount: number;
  warningCount: number;
  issues: SummaryStandardIssue[];
  stats: SummaryStandardStats;
}

export interface ValidateSummaryStandardOptions {
  type?: 'topic' | 'unit';
  grade?: string;
}

const TR_LOCALE = 'tr';

function normalizeForCompare(value: string): string {
  return value
    .toLocaleLowerCase(TR_LOCALE)
    .replace(/[’‘`´]/g, "'")
    .replace(/\s+/g, ' ')
    .trim();
}

function words(value: string): string[] {
  return value
    .toLocaleLowerCase(TR_LOCALE)
    .replace(/[’‘`´]/g, "'")
    .replace(/[^a-zçğıöşü0-9'\s-]/gi, ' ')
    .split(/\s+/)
    .filter(Boolean);
}

function countWords(value: string): number {
  return value.trim() ? value.trim().split(/\s+/).filter(Boolean).length : 0;
}

function stripTrailingClosers(value: string): string {
  return value.trim().replace(/["'”’»)\]\s]+$/g, '');
}

function hasTerminalPunctuation(value: string): boolean {
  const trimmed = stripTrailingClosers(value);
  return /[.!?…]$/.test(trimmed);
}

function hasDanglingEnding(value: string): boolean {
  const stripped = stripTrailingClosers(value).replace(/[.!?…:]+$/g, '').trim();
  if (!stripped) return false;
  const last = stripped.split(/\s+/).pop()?.toLocaleLowerCase(TR_LOCALE) || '';
  return ['ve', 'veya', 'ya', 'ama', 'fakat', 'ancak', 'çünkü', 'için', 'ile', 'olan', 'bir', 'ki', 'de', 'da'].includes(last);
}

function looksTruncated(value: string): boolean {
  return /(\.\.\.|…)\s*$/.test(value.trim());
}

const PLACEHOLDER_EXACT = /^(kavram adı|ana başlık|alt madde başlığı|alt madde|alt başlık|defter alt başlığı|grup başlığı|sütun\s*\d+|değer\s*\d+|açıklama\s*\d+|örnek\s*\d+|kısa alt açıklama)$/i;
const PLACEHOLDER_PHRASE = /(buraya\s+.*(yaz|gir)|yazılacak|eklenecek|örnek\s+madde|ikinci\s+özet)/i;
const BANNED_EXPRESSIONS = ['sınav', 'tüyo', 'sınav tüzağı', 'sınav tuzağı', 'sınavda çıkar', 'yazılıda çıkar'];
const MARKUP_PATTERN = /(<\/?[a-z][^>]*>|\*\*|__|`{1,3})/i;

function hasBannedExpression(value: string): string | null {
  const lower = normalizeForCompare(value);
  for (const banned of BANNED_EXPRESSIONS) {
    if (lower.includes(banned)) return banned;
  }
  return null;
}

function isPlaceholder(value: string): boolean {
  const trimmed = value.trim();
  if (!trimmed) return true;
  if (PLACEHOLDER_EXACT.test(trimmed)) return true;
  return PLACEHOLDER_PHRASE.test(trimmed);
}

function jaccardSimilarity(a: string, b: string): number {
  const setA = new Set(words(a).filter((w) => w.length > 2));
  const setB = new Set(words(b).filter((w) => w.length > 2));
  if (setA.size < 4 || setB.size < 4) return 0;
  let intersection = 0;
  for (const w of setA) {
    if (setB.has(w)) intersection++;
  }
  const union = setA.size + setB.size - intersection;
  return union > 0 ? intersection / union : 0;
}

function highlightFound(keyword: string, text: string): boolean {
  const needle = normalizeForCompare(keyword);
  if (!needle) return false;
  return normalizeForCompare(text).includes(needle);
}

function collectWordCount(summary: StructuredSummaryV2): number {
  const parts: string[] = [
    summary.header.title,
    summary.header.subtitle,
    summary.header.mottoOrQuote?.text || '',
    ...summary.concepts.flatMap((c) => [c.term, c.definition]),
    ...summary.sections.flatMap((s) => [s.title, s.subtitle || '', ...s.items.flatMap((it) => [it.label, it.text])]),
    ...(summary.comparisonTable
      ? [summary.comparisonTable.title, ...summary.comparisonTable.headers, ...summary.comparisonTable.rows.flat()]
      : []),
    ...summary.criticalPoints.flatMap((p) => [p.title, p.description]),
    ...summary.notebookNotes.flatMap((g) => [g.groupTitle, ...g.points]),
    summary.footerQuote || '',
  ];
  return countWords(parts.join(' '));
}

export function getSummaryStandardStats(summary: StructuredSummaryV2): SummaryStandardStats {
  return {
    concepts: summary.concepts.length,
    sections: summary.sections.length,
    sectionItems: summary.sections.reduce((total, s) => total + s.items.length, 0),
    tableRows: summary.comparisonTable?.rows.length || 0,
    criticalPoints: summary.criticalPoints.length,
    noteGroups: summary.notebookNotes.length,
    notePoints: summary.notebookNotes.reduce((total, g) => total + g.points.length, 0),
    wordCount: collectWordCount(summary),
  };
}

/**
 * Validates a StructuredSummaryV2 against the DinDersi Atölyesi Summary Standard.
 * The validator is deterministic and side-effect free so it can run on both
 * server (AI generation quality gate) and client (teacher quality report).
 */
export function validateStructuredSummaryStandard(
  summary: StructuredSummaryV2,
  options: ValidateSummaryStandardOptions = {}
): SummaryStandardReport {
  const type: 'topic' | 'unit' = options.type || summary.type || 'topic';
  const profile = SUMMARY_STANDARD_PROFILES[type];
  const issues: SummaryStandardIssue[] = [];

  const add = (
    severity: SummaryStandardSeverity,
    code: string,
    path: string,
    message: string
  ) => {
    issues.push({ severity, code, path, message });
  };

  // ── Global text checks ────────────────────────────────────────────────
  const longTextRegistry = new Map<string, string>();

  const checkText = (
    value: string,
    path: string,
    opts: {
      sentence?: boolean;
      minChars?: number;
      maxChars?: number;
      allowEmpty?: boolean;
      allowShortUnpunctuated?: boolean;
    } = {}
  ) => {
    const text = (value || '').trim();
    if (!text) {
      if (!opts.allowEmpty) add('error', 'EMPTY_TEXT', path, 'Metin alanı boş bırakılamaz.');
      return;
    }
    if (isPlaceholder(text)) {
      add('error', 'PLACEHOLDER_TEXT', path, 'Şablondan kalan yer tutucu ifade kullanılmış.');
    }
    const banned = hasBannedExpression(text);
    if (banned) {
      add('error', 'BANNED_EXPRESSION', path, `Yasaklı ifade kullanılmış: "${banned}".`);
    }
    if (MARKUP_PATTERN.test(text)) {
      add('error', 'MARKUP_IN_TEXT', path, 'Düz metin alanında HTML/Markdown işaretlemesi var.');
    }
    if (looksTruncated(text)) {
      add('error', 'TRUNCATED_TEXT', path, 'Cümle "..." ile yarım bırakılmış.');
    }
    const chars = text.length;
    if (opts.minChars && chars < opts.minChars) {
      add('error', 'TOO_SHORT', path, `Metin çok kısa (${chars} karakter; en az ${opts.minChars}).`);
    } else if (opts.minChars && chars < Math.round(opts.minChars * 1.5)) {
      add('warning', 'SHORT_TEXT', path, `Metin beklenenden kısa (${chars} karakter).`);
    }
    if (opts.maxChars && chars > opts.maxChars) {
      add('warning', 'TOO_LONG', path, `Metin çok uzun (${chars} karakter; en fazla ${opts.maxChars}).`);
    }
    if (opts.sentence) {
      if (hasDanglingEnding(text)) {
        add('error', 'DANGLING_ENDING', path, 'Cümle bağlaç/eksik ifadeyle yarım kalmış.');
      } else if (!hasTerminalPunctuation(text) && !opts.allowShortUnpunctuated) {
        add('error', 'INCOMPLETE_SENTENCE', path, 'Cümle noktalama işaretiyle (. ! ?) bitirilmeli.');
      }
    }
    if (text.length >= 70) {
      const key = normalizeForCompare(text);
      const existing = longTextRegistry.get(key);
      if (existing) {
        add('warning', 'DUPLICATE_TEXT', path, `Aynı uzun metin tekrar ediyor (${existing}).`);
      } else {
        longTextRegistry.set(key, path);
      }
    }
  };

  // ── Header ────────────────────────────────────────────────────────────
  checkText(summary.header.title, 'header.title', { minChars: 3, maxChars: 140 });
  checkText(summary.header.subtitle, 'header.subtitle', { minChars: 15, maxChars: 180 });

  if (
    normalizeForCompare(summary.header.subtitle).startsWith('kapsamlı konu özeti, temel kavramlar') ||
    isPlaceholder(summary.header.subtitle)
  ) {
    add('warning', 'GENERIC_SUBTITLE', 'header.subtitle', 'Alt başlık konuya özgü olmalı, genel şablon cümlesi olmamalı.');
  }

  if (!summary.header.grade || summary.header.grade === 'Ortaokul') {
    add('warning', 'MISSING_GRADE', 'header.grade', 'Sınıf bilgisi belirtilmemiş.');
  } else if (options.grade && !normalizeForCompare(summary.header.grade).includes(normalizeForCompare(options.grade))) {
    add('warning', 'GRADE_MISMATCH', 'header.grade', `Sınıf bilgisi hedefle uyuşmuyor (${options.grade}).`);
  }

  if (!summary.header.courseTitle) {
    add('error', 'MISSING_COURSE', 'header.courseTitle', 'Ders adı boş olamaz.');
  }

  if (!summary.header.mottoOrQuote?.text) {
    add('warning', 'MISSING_MOTTO', 'header.mottoOrQuote', 'Altın kural / ayet-hadis kutusu eklenmeli.');
  } else {
    checkText(summary.header.mottoOrQuote.text, 'header.mottoOrQuote.text', { maxChars: 320 });
    if (!summary.header.mottoOrQuote.source?.trim()) {
      add('warning', 'MISSING_MOTTO_SOURCE', 'header.mottoOrQuote.source', 'Altın kuralın kaynağı belirtilmeli.');
    } else {
      checkText(summary.header.mottoOrQuote.source, 'header.mottoOrQuote.source', { maxChars: 120 });
    }
  }

  if (!summary.footerQuote?.trim()) {
    add('warning', 'MISSING_FOOTER_QUOTE', 'footerQuote', 'Kapanış vecizesi eklenmeli.');
  } else {
    checkText(summary.footerQuote, 'footerQuote', { maxChars: 220 });
  }

  // ── Concepts ──────────────────────────────────────────────────────────
  if (summary.concepts.length < profile.minConcepts) {
    add(
      'error',
      'CONCEPTS_TOO_FEW',
      'concepts',
      `${profile.minConcepts}-${profile.maxConcepts} arası kavram gerekli; şu an ${summary.concepts.length}.`
    );
  } else if (summary.concepts.length > profile.maxConcepts) {
    add(
      'warning',
      'CONCEPTS_TOO_MANY',
      'concepts',
      `Kavram sayısı fazla (${summary.concepts.length}); ${profile.maxConcepts} civarına indirilmeli.`
    );
  }

  const seenConceptTerms = new Map<string, number>();
  summary.concepts.forEach((concept: StructuredSummaryConcept, idx: number) => {
    const path = `concepts[${idx}]`;
    checkText(concept.term, `${path}.term`, { minChars: 2, maxChars: 60 });
    checkText(concept.definition, `${path}.definition`, {
      sentence: true,
      minChars: 35,
      maxChars: 320,
    });

    const termKey = normalizeForCompare(concept.term);
    const prevTermIdx = seenConceptTerms.get(termKey);
    if (prevTermIdx !== undefined) {
      add('error', 'DUPLICATE_CONCEPT', `${path}.term`, `Kavram tekrar ediyor (concepts[${prevTermIdx}]).`);
    } else {
      seenConceptTerms.set(termKey, idx);
    }

    if (!concept.highlightKeyword?.trim()) {
      add('warning', 'MISSING_HIGHLIGHT_KEYWORD', `${path}.highlightKeyword`, 'Kavram için vurgu kelimesi yok.');
    } else {
      if (!highlightFound(concept.highlightKeyword, concept.definition)) {
        add(
          'warning',
          'HIGHLIGHT_NOT_IN_DEFINITION',
          `${path}.highlightKeyword`,
          `Vurgu ifadesi ("${concept.highlightKeyword}") tanımda birebir geçmiyor.`
        );
      }
      if (countWords(concept.highlightKeyword) > 5) {
        add('warning', 'HIGHLIGHT_TOO_LONG', `${path}.highlightKeyword`, 'Vurgu ifadesi 1-4 kelime olmalı.');
      }
    }
  });

  // ── Sections ──────────────────────────────────────────────────────────
  if (summary.sections.length < profile.minSections) {
    add(
      'error',
      'SECTIONS_TOO_FEW',
      'sections',
      `${profile.minSections}-${profile.maxSections} arası ana bölüm gerekli; şu an ${summary.sections.length}.`
    );
  } else if (summary.sections.length > profile.maxSections) {
    add(
      'warning',
      'SECTIONS_TOO_MANY',
      'sections',
      `Ana bölüm sayısı fazla (${summary.sections.length}); ${profile.maxSections} civarına indirilmeli.`
    );
  }

  const seenSectionTitles = new Map<string, number>();
  const allItemTexts: Array<{ path: string; text: string; label: string }> = [];

  summary.sections.forEach((section: StructuredSummarySection, sIdx: number) => {
    const path = `sections[${sIdx}]`;
    checkText(section.title, `${path}.title`, { minChars: 3, maxChars: 110 });
    const titleKey = normalizeForCompare(section.title);
    const prevTitleIdx = seenSectionTitles.get(titleKey);
    if (prevTitleIdx !== undefined) {
      add('error', 'DUPLICATE_SECTION', `${path}.title`, `Bölüm başlığı tekrar ediyor (sections[${prevTitleIdx}]).`);
    } else {
      seenSectionTitles.set(titleKey, sIdx);
    }

    if (!section.subtitle?.trim()) {
      add('warning', 'MISSING_SECTION_SUBTITLE', `${path}.subtitle`, 'Bölüm için kısa açıklayıcı alt başlık eklenmeli.');
    } else {
      checkText(section.subtitle, `${path}.subtitle`, { maxChars: 160 });
    }

    if (section.items.length < profile.minItemsPerSection) {
      add(
        'error',
        'ITEMS_TOO_FEW',
        `${path}.items`,
        `Bu bölümde en az ${profile.minItemsPerSection} madde olmalı; şu an ${section.items.length}.`
      );
    } else if (section.items.length > profile.maxItemsPerSection) {
      add(
        'warning',
        'ITEMS_TOO_MANY',
        `${path}.items`,
        `Bu bölümde madde sayısı fazla (${section.items.length}); en fazla ${profile.maxItemsPerSection} önerilir.`
      );
    }

    const seenItemTexts = new Map<string, number>();
    section.items.forEach((item, iIdx) => {
      const itemPath = `${path}.items[${iIdx}]`;
      checkText(item.label, `${itemPath}.label`, { minChars: 2, maxChars: 80 });
      checkText(item.text, `${itemPath}.text`, {
        sentence: true,
        minChars: 45,
        maxChars: 460,
      });

      if (normalizeForCompare(item.label) === normalizeForCompare(item.text)) {
        add('error', 'LABEL_EQUALS_TEXT', `${itemPath}.label`, 'Madde başlığı ve açıklaması aynı olamaz.');
      }

      const textKey = normalizeForCompare(item.text);
      const prevItemIdx = seenItemTexts.get(textKey);
      if (prevItemIdx !== undefined) {
        add('error', 'DUPLICATE_SECTION_ITEM', `${itemPath}.text`, `Madde metni bölüm içinde tekrar ediyor (items[${prevItemIdx}]).`);
      } else {
        seenItemTexts.set(textKey, iIdx);
      }

      if (!item.highlightWords || item.highlightWords.length === 0) {
        add('warning', 'MISSING_HIGHLIGHT_WORDS', `${itemPath}.highlightWords`, 'Madde için vurgu kelimeleri yok.');
      } else {
        if (item.highlightWords.length > 4) {
          add('warning', 'TOO_MANY_HIGHLIGHT_WORDS', `${itemPath}.highlightWords`, 'En fazla 4 vurgu kelimesi kullanılmalı.');
        }
        for (const hw of item.highlightWords) {
          if (!highlightFound(hw, item.text)) {
            add(
              'warning',
              'HIGHLIGHT_WORD_NOT_IN_TEXT',
              `${itemPath}.highlightWords`,
              `Vurgu kelimesi ("${hw}") metinde birebir geçmiyor.`
            );
          }
        }
      }

      allItemTexts.push({ path: itemPath, text: item.text, label: item.label });
    });
  });

  // Concept vs section-item duplication (same info repeated in two places)
  summary.concepts.forEach((concept, cIdx) => {
    for (const item of allItemTexts) {
      const similarity = jaccardSimilarity(concept.definition, item.text);
      if (similarity >= 0.72) {
        add(
          'warning',
          'CONCEPT_SECTION_OVERLAP',
          `concepts[${cIdx}]`,
          `Kavram tanımı "${item.path}" maddesiyle neredeyse aynı; tekrarı azaltın.`
        );
        break;
      }
    }
  });

  // ── Comparison table ──────────────────────────────────────────────────
  if (summary.comparisonTable) {
    const table = summary.comparisonTable;
    checkText(table.title, 'comparisonTable.title', { minChars: 5, maxChars: 120 });
    if (table.headers.length < profile.minTableColumns || table.headers.length > profile.maxTableColumns) {
      add(
        'error',
        'TABLE_COLUMNS',
        'comparisonTable.headers',
        `Karşılaştırma tablosu ${profile.minTableColumns}-${profile.maxTableColumns} sütun olmalı (şu an ${table.headers.length}).`
      );
    }
    table.headers.forEach((header, hIdx) => {
      checkText(header, `comparisonTable.headers[${hIdx}]`, { minChars: 2, maxChars: 80 });
    });
    if (table.rows.length < profile.minTableRows) {
      add(
        'warning',
        'TABLE_TOO_FEW_ROWS',
        'comparisonTable.rows',
        `Karşılaştırma tablosunda en az ${profile.minTableRows} satır önerilir (şu an ${table.rows.length}).`
      );
    } else if (table.rows.length > profile.maxTableRows) {
      add(
        'warning',
        'TABLE_TOO_MANY_ROWS',
        'comparisonTable.rows',
        `Karşılaştırma tablosu satır sayısı fazla (${table.rows.length}).`
      );
    }
    table.rows.forEach((row, rIdx) => {
      if (row.length !== table.headers.length) {
        add(
          'error',
          'TABLE_ROW_LENGTH',
          `comparisonTable.rows[${rIdx}]`,
          `Satırdaki hücre sayısı (${row.length}) sütun sayısıyla (${table.headers.length}) uyuşmuyor.`
        );
      }
      row.forEach((cell, cIdx) => {
        const cellPath = `comparisonTable.rows[${rIdx}][${cIdx}]`;
        checkText(cell, cellPath, { minChars: 2, maxChars: 220 });
        // First column is the criterion label and may be a short term (e.g. "Amaç").
        if (cIdx > 0 && cell.trim() && countWords(cell) < 2) {
          add('warning', 'TABLE_CELL_TOO_SHORT', cellPath, 'Tablo hücresi tek kelime yerine anlamlı ifade/cümle olmalı.');
        } else if (cIdx > 0 && cell.trim() && !hasTerminalPunctuation(cell) && cell.trim().length > 24) {
          add('warning', 'TABLE_CELL_UNPUNCTUATED', cellPath, 'Uzun tablo hücresi tam cümle olarak bitirilmeli.');
        }
      });
    });
  }

  // ── Critical points ───────────────────────────────────────────────────
  if (summary.criticalPoints.length < profile.minCriticalPoints) {
    add(
      'error',
      'CRITICAL_TOO_FEW',
      'criticalPoints',
      `En az ${profile.minCriticalPoints} kritik nokta gerekli; şu an ${summary.criticalPoints.length}.`
    );
  } else if (summary.criticalPoints.length > profile.maxCriticalPoints) {
    add(
      'warning',
      'CRITICAL_TOO_MANY',
      'criticalPoints',
      `Kritik nokta sayısı fazla (${summary.criticalPoints.length}); en fazla ${profile.maxCriticalPoints} önerilir.`
    );
  }
  const seenCriticalTitles = new Map<string, number>();
  summary.criticalPoints.forEach((point, pIdx) => {
    const path = `criticalPoints[${pIdx}]`;
    checkText(point.title, `${path}.title`, { minChars: 3, maxChars: 90 });
    checkText(point.description, `${path}.description`, {
      sentence: true,
      minChars: 40,
      maxChars: 320,
    });
    const key = normalizeForCompare(point.title);
    const prev = seenCriticalTitles.get(key);
    if (prev !== undefined) {
      add('error', 'DUPLICATE_CRITICAL', `${path}.title`, `Kritik nokta başlığı tekrar ediyor (criticalPoints[${prev}]).`);
    } else {
      seenCriticalTitles.set(key, pIdx);
    }
  });

  // ── Notebook notes ────────────────────────────────────────────────────
  if (summary.notebookNotes.length < profile.minNotebookGroups) {
    add(
      'error',
      'NOTE_GROUPS_TOO_FEW',
      'notebookNotes',
      `En az ${profile.minNotebookGroups} defter notu grubu gerekli; şu an ${summary.notebookNotes.length}.`
    );
  } else if (summary.notebookNotes.length > profile.maxNotebookGroups) {
    add(
      'warning',
      'NOTE_GROUPS_TOO_MANY',
      'notebookNotes',
      `Defter notu grubu sayısı fazla (${summary.notebookNotes.length}).`
    );
  }

  let totalNotePoints = 0;
  const seenNotePoints = new Map<string, string>();
  summary.notebookNotes.forEach((group, gIdx) => {
    const path = `notebookNotes[${gIdx}]`;
    checkText(group.groupTitle, `${path}.groupTitle`, { minChars: 3, maxChars: 100 });
    totalNotePoints += group.points.length;
    if (group.points.length < profile.minPointsPerGroup) {
      add(
        'warning',
        'NOTE_GROUP_TOO_FEW_POINTS',
        `${path}.points`,
        `Bu grupta en az ${profile.minPointsPerGroup} madde önerilir (şu an ${group.points.length}).`
      );
    } else if (group.points.length > profile.maxPointsPerGroup) {
      add(
        'warning',
        'NOTE_GROUP_TOO_MANY_POINTS',
        `${path}.points`,
        `Bu grupta madde sayısı fazla (${group.points.length}); en fazla ${profile.maxPointsPerGroup}.`
      );
    }
    group.points.forEach((point, pIdx) => {
      const pointPath = `${path}.points[${pIdx}]`;
      checkText(point, pointPath, { sentence: true, minChars: 25, maxChars: 260 });
      const key = normalizeForCompare(point);
      const prevPath = seenNotePoints.get(key);
      if (prevPath) {
        add('error', 'DUPLICATE_NOTE_POINT', pointPath, `Defter notu tekrar ediyor (${prevPath}).`);
      } else {
        seenNotePoints.set(key, pointPath);
      }
    });
  });

  if (totalNotePoints < profile.minNotebookPointsTotal) {
    add(
      'error',
      'NOTES_TOTAL_TOO_FEW',
      'notebookNotes',
      `Toplam defter notu maddesi en az ${profile.minNotebookPointsTotal} olmalı (şu an ${totalNotePoints}).`
    );
  }

  // ── Overall volume ────────────────────────────────────────────────────
  const stats = getSummaryStandardStats(summary);
  if (stats.wordCount < profile.minWordCount) {
    add(
      'warning',
      'SUMMARY_TOO_SHORT',
      'summary',
      `Özet genel olarak kısa (${stats.wordCount} kelime; hedef en az ${profile.minWordCount}).`
    );
  }

  const errorCount = issues.filter((i) => i.severity === 'error').length;
  const warningCount = issues.filter((i) => i.severity === 'warning').length;
  const score = Math.max(0, Math.min(100, 100 - errorCount * 7 - warningCount * 2));
  const ok = errorCount === 0 && score >= 85;

  return {
    standardVersion: STRUCTURED_SUMMARY_STANDARD_VERSION,
    type,
    score,
    ok,
    errorCount,
    warningCount,
    issues,
    stats,
  };
}

/**
 * Returns true when an AI result should go through the single automatic repair pass.
 */
export function shouldRepairSummary(report: SummaryStandardReport): boolean {
  return report.errorCount > 0 || report.score < 88;
}

export function formatSummaryStandardIssues(issues: SummaryStandardIssue[], max = 30): string {
  return issues
    .slice(0, max)
    .map(
      (issue, idx) =>
        `${idx + 1}. [${issue.severity === 'error' ? 'KRİTİK' : 'ÖNERİ'}] ${issue.path}: ${issue.message}`
    )
    .join('\n');
}

export function summarizeIssuesForUi(issues: SummaryStandardIssue[], max = 3): string {
  return issues
    .slice(0, max)
    .map((issue) => `• ${issue.message}`)
    .join('\n');
}

export interface OzetQualitySummary {
  standardVersion: string;
  score: number;
  ok: boolean;
  errorCount: number;
  warningCount: number;
  topIssues: string[];
  stats: SummaryStandardStats;
}

export function toOzetQualitySummary(report: SummaryStandardReport): OzetQualitySummary {
  return {
    standardVersion: report.standardVersion,
    score: report.score,
    ok: report.ok,
    errorCount: report.errorCount,
    warningCount: report.warningCount,
    topIssues: report.issues.slice(0, 4).map((i) => i.message),
    stats: report.stats,
  };
}
