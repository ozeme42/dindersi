/**
 * Client-side IndexedDB Textbook PDF Store + Smart TOC/Heading Matcher.
 * Stores uploaded MEB textbook PDFs per course in the browser so teachers
 * only need to upload each book once, and detects topic page ranges automatically.
 */

export interface PdfTocEntry {
  title: string;
  /** 1-based PDF page number (for outline/heading) or printed page number (for text TOC) */
  page: number;
  kind: 'outline' | 'toc';
}

export interface PdfBookRecord {
  courseId: string;
  fileName: string;
  numPages: number;
  pageOffset: number;
  buffer: ArrayBuffer;
  toc: PdfTocEntry[];
  updatedAt: number;
}

export interface PdfBookMeta {
  courseId: string;
  fileName: string;
  numPages: number;
  pageOffset: number;
  toc: PdfTocEntry[];
  updatedAt: number;
}

export interface DetectedTopicRange {
  topicId: string;
  title: string;
  startPage: number;
  endPage: number;
  confidence: 'outline' | 'toc' | 'heading' | 'fallback';
}

const DB_NAME = 'dindersi_pdf_library';
const DB_VERSION = 1;
const STORE_NAME = 'books';

function openPdfDb(): Promise<IDBDatabase> {
  return new Promise((resolve, reject) => {
    if (typeof window === 'undefined' || !window.indexedDB) {
      reject(new Error('Tarayıcı IndexedDB desteklemiyor.'));
      return;
    }
    const req = window.indexedDB.open(DB_NAME, DB_VERSION);
    req.onupgradeneeded = () => {
      const db = req.result;
      if (!db.objectStoreNames.contains(STORE_NAME)) {
        db.createObjectStore(STORE_NAME, { keyPath: 'courseId' });
      }
    };
    req.onsuccess = () => resolve(req.result);
    req.onerror = () => reject(req.error || new Error('IndexedDB açılamadı.'));
  });
}

export async function savePdfBook(record: PdfBookRecord): Promise<void> {
  const db = await openPdfDb();
  await new Promise<void>((resolve, reject) => {
    const tx = db.transaction(STORE_NAME, 'readwrite');
    tx.objectStore(STORE_NAME).put(record);
    tx.oncomplete = () => resolve();
    tx.onerror = () => reject(tx.error || new Error('PDF kaydedilemedi.'));
  });
  db.close();
}

export async function getPdfBook(courseId: string): Promise<PdfBookRecord | null> {
  if (!courseId || typeof window === 'undefined') return null;
  try {
    const db = await openPdfDb();
    const res = await new Promise<PdfBookRecord | null>((resolve, reject) => {
      const tx = db.transaction(STORE_NAME, 'readonly');
      const req = tx.objectStore(STORE_NAME).get(courseId);
      req.onsuccess = () => resolve((req.result as PdfBookRecord) || null);
      req.onerror = () => reject(req.error);
    });
    db.close();
    return res;
  } catch {
    return null;
  }
}

export async function listPdfBooks(): Promise<PdfBookMeta[]> {
  if (typeof window === 'undefined') return [];
  try {
    const db = await openPdfDb();
    const res = await new Promise<PdfBookMeta[]>((resolve, reject) => {
      const tx = db.transaction(STORE_NAME, 'readonly');
      const req = tx.objectStore(STORE_NAME).getAll();
      req.onsuccess = () => {
        const list = ((req.result as PdfBookRecord[]) || []).map(
          ({ buffer: _buf, ...meta }) => meta
        );
        resolve(list.sort((a, b) => b.updatedAt - a.updatedAt));
      };
      req.onerror = () => reject(req.error);
    });
    db.close();
    return res;
  } catch {
    return [];
  }
}

export async function updatePdfBookOffset(courseId: string, pageOffset: number): Promise<void> {
  const existing = await getPdfBook(courseId);
  if (!existing) return;
  await savePdfBook({
    ...existing,
    pageOffset,
    updatedAt: Date.now(),
  });
}

export async function deletePdfBook(courseId: string): Promise<void> {
  if (!courseId || typeof window === 'undefined') return;
  const db = await openPdfDb();
  await new Promise<void>((resolve, reject) => {
    const tx = db.transaction(STORE_NAME, 'readwrite');
    tx.objectStore(STORE_NAME).delete(courseId);
    tx.oncomplete = () => resolve();
    tx.onerror = () => reject(tx.error);
  });
  db.close();
}

/**
 * Normalizes Turkish titles for fuzzy matching between curriculum topic titles and PDF text.
 */
export function normalizeForPdfMatch(raw: string): string {
  return String(raw || '')
    .toLocaleLowerCase('tr-TR')
    .replace(/^(\d+[\.\-\)]\s*)+/, '')
    .replace(/^(ünite|tema|konu|bölüm)\s*\d*[:\.\-\s]*/i, '')
    .replace(/[^\p{L}\p{N}\s]/gu, ' ')
    .replace(/\s+/g, ' ')
    .trim();
}

function titleSimilarityScore(topicTitle: string, candidateTitle: string): number {
  const a = normalizeForPdfMatch(topicTitle);
  const b = normalizeForPdfMatch(candidateTitle);
  if (!a || !b) return 0;
  if (a === b) return 1.0;
  if (b.includes(a) && a.length >= 5) return 0.92;
  if (a.includes(b) && b.length >= 6) return 0.85;

  const wordsA = a.split(' ').filter((w) => w.length >= 3);
  const wordsB = new Set(b.split(' ').filter((w) => w.length >= 3));
  if (wordsA.length === 0) return 0;

  let hits = 0;
  for (const w of wordsA) {
    if (wordsB.has(w)) hits++;
  }
  const ratio = hits / wordsA.length;
  return ratio >= 0.7 ? ratio * 0.8 : 0;
}

async function resolveOutlinePageNumber(pdfDoc: any, dest: any): Promise<number | null> {
  try {
    let explicitDest = dest;
    if (typeof dest === 'string') {
      explicitDest = await pdfDoc.getDestination(dest);
    }
    if (Array.isArray(explicitDest) && explicitDest[0]) {
      const ref = explicitDest[0];
      const pageIndex =
        typeof ref === 'number' ? ref : await pdfDoc.getPageIndex(ref);
      return pageIndex + 1;
    }
  } catch {
    return null;
  }
  return null;
}

/**
 * Extracts outline bookmarks (and if scarce, text-based İçindekiler lines from first 12 pages).
 */
export async function extractPdfToc(pdfDoc: any): Promise<PdfTocEntry[]> {
  const entries: PdfTocEntry[] = [];

  try {
    const outline = await pdfDoc.getOutline();
    if (Array.isArray(outline) && outline.length > 0) {
      const walk = async (nodes: any[]) => {
        for (const node of nodes) {
          if (node.title) {
            const page = await resolveOutlinePageNumber(pdfDoc, node.dest);
            if (page && page >= 1 && page <= pdfDoc.numPages) {
              entries.push({ title: String(node.title).trim(), page, kind: 'outline' });
            }
          }
          if (Array.isArray(node.items) && node.items.length > 0) {
            await walk(node.items);
          }
        }
      };
      await walk(outline);
    }
  } catch {
    // Outline optional
  }

  // Also scan first ~12 pages for printed "İçindekiler" lines like "1. Evrendeki Mükemmel Düzen .... 14"
  if (entries.length < 5) {
    const scanLimit = Math.min(12, pdfDoc.numPages);
    for (let p = 1; p <= scanLimit; p++) {
      try {
        const page = await pdfDoc.getPage(p);
        const tc = await page.getTextContent();
        const lineText = (tc.items || [])
          .map((it: any) => ('str' in it ? it.str : ''))
          .join(' ');
        if (
          p <= 2 ||
          /içindekiler/i.test(lineText) ||
          /(\.{2,}|…|\s)\d{1,3}\b/.test(lineText)
        ) {
          // Group items roughly by Y coordinate so each TOC row is one string
          const rows = new Map<number, { x: number; str: string }[]>();
          for (const it of tc.items || []) {
            if (!('str' in it) || !it.str?.trim()) continue;
            const yKey = Math.round((it.transform?.[5] || 0) / 4) * 4;
            if (!rows.has(yKey)) rows.set(yKey, []);
            rows.get(yKey)!.push({ x: it.transform?.[4] || 0, str: it.str });
          }
          const sortedY = Array.from(rows.keys()).sort((a, b) => b - a);
          for (const y of sortedY) {
            const rowStr = rows
              .get(y)!
              .sort((a, b) => a.x - b.x)
              .map((x) => x.str)
              .join(' ')
              .replace(/\s+/g, ' ')
              .trim();
            const m = rowStr.match(/^(.{4,}?)[\.\s…·\-]+(\d{1,3})$/);
            if (m) {
              const title = m[1].trim();
              const pageNum = parseInt(m[2], 10);
              if (pageNum >= 1 && pageNum <= pdfDoc.numPages + 20 && !/^sayfa$/i.test(title)) {
                entries.push({ title, page: pageNum, kind: 'toc' });
              }
            }
          }
        }
      } catch {
        // Ignore single page error
      }
    }
  }

  return entries;
}

/**
 * Matches a list of curriculum topics to PDF start/end pages using outline, TOC, or heading scan.
 */
export async function detectTopicPageRanges(params: {
  pdfDoc: any;
  toc: PdfTocEntry[];
  topics: Array<{ id: string; title: string }>;
  pageOffset: number;
  onProgress?: (msg: string) => void;
}): Promise<DetectedTopicRange[]> {
  const { pdfDoc, toc, topics, pageOffset, onProgress } = params;
  const numPages = pdfDoc.numPages || 1;
  const results: Array<{
    topicId: string;
    title: string;
    startPage: number | null;
    confidence: DetectedTopicRange['confidence'];
  }> = [];

  const outlineEntries = toc.filter((e) => e.kind === 'outline');
  const tocEntries = toc.filter((e) => e.kind === 'toc');

  // 1. Try outline and TOC matching first (instant, no full-PDF scan needed)
  for (const topic of topics) {
    let bestPage: number | null = null;
    let bestScore = 0;
    let conf: DetectedTopicRange['confidence'] = 'fallback';

    for (const entry of outlineEntries) {
      const score = titleSimilarityScore(topic.title, entry.title);
      if (score > bestScore && score >= 0.72) {
        bestScore = score;
        bestPage = entry.page;
        conf = 'outline';
      }
    }

    if (bestPage === null) {
      for (const entry of tocEntries) {
        const score = titleSimilarityScore(topic.title, entry.title);
        if (score > bestScore && score >= 0.72) {
          bestScore = score;
          bestPage = Math.max(1, Math.min(numPages, entry.page + pageOffset));
          conf = 'toc';
        }
      }
    }

    results.push({
      topicId: topic.id,
      title: topic.title,
      startPage: bestPage,
      confidence: conf,
    });
  }

  // 2. For any unmatched topics, scan page headers/top text across PDF (skips TOC pages <= 8)
  const unmatched = results.filter((r) => r.startPage === null);
  if (unmatched.length > 0) {
    onProgress?.('Kitap sayfalarındaki konu başlıkları taranıyor...');
    const scanStart = Math.min(numPages, 6);
    const pageHeadings = new Map<number, string>();

    for (let p = scanStart; p <= numPages; p++) {
      if (p % 25 === 0) {
        onProgress?.(`Sayfalar taranıyor (${p}/${numPages})...`);
      }
      try {
        const page = await pdfDoc.getPage(p);
        const tc = await page.getTextContent();
        const text = (tc.items || [])
          .slice(0, 60)
          .map((it: any) => ('str' in it ? it.str : ''))
          .join(' ');
        pageHeadings.set(p, normalizeForPdfMatch(text));
      } catch {
        // skip
      }
    }

    for (const item of unmatched) {
      const normTopic = normalizeForPdfMatch(item.title);
      if (normTopic.length < 4) continue;

      let matchedPage: number | null = null;
      for (const [p, headingNorm] of pageHeadings.entries()) {
        if (headingNorm.includes(normTopic)) {
          matchedPage = p;
          break;
        }
      }

      if (matchedPage !== null) {
        item.startPage = matchedPage;
        item.confidence = 'heading';
      }
    }
  }

  // 3. Compute endPage cleanly using the next topic's startPage
  const finalRanges: DetectedTopicRange[] = [];
  for (let i = 0; i < results.length; i++) {
    const cur = results[i];
    const prevEnd = i > 0 ? finalRanges[i - 1].endPage : 1;
    const startPage = cur.startPage ?? Math.min(numPages, prevEnd + 1);

    // Look ahead for the next matched startPage
    let nextStart: number | null = null;
    for (let j = i + 1; j < results.length; j++) {
      if (results[j].startPage !== null && results[j].startPage! > startPage) {
        nextStart = results[j].startPage!;
        break;
      }
    }

    const endPage = nextStart
      ? Math.max(startPage, Math.min(numPages, nextStart - 1))
      : Math.min(numPages, startPage + 3);

    finalRanges.push({
      topicId: cur.topicId,
      title: cur.title,
      startPage,
      endPage,
      confidence: cur.confidence,
    });
  }

  return finalRanges;
}
