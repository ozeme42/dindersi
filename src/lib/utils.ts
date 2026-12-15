import { clsx, type ClassValue } from "clsx"
import { twMerge } from "tailwind-merge"

export function cn(...inputs: ClassValue[]) {
  return twMerge(clsx(inputs))
}

export function normalizeNameToEmailLocalPart(name: string): string {
  if (!name) return '';
  return name
    .trim()
    .toLocaleLowerCase('tr-TR')
    .replace(/\s+/g, '.') // handle one or more spaces
    .replace(/ğ/g, 'g')
    .replace(/ü/g, 'u')
    .replace(/ş/g, 's')
    .replace(/ı/g, 'i')
    .replace(/ö/g, 'o')
    .replace(/ç/g, 'c')
    .replace(/[^a-z0-9.-]/g, '');
}

/**
 * Giriş ve kayıt akışlarında kullanıcı adını standartlaştırmak için baştaki '@' işaretini
 * kaldırır ve Türkçe 'İ'/'I' karakterlerini güvenli biçimde küçük ASCII formuna çevirir.
 */
export function normalizeUsernameInput(raw: string): string {
  if (!raw) return '';
  return raw
    .trim()
    .replace(/^@+/, '')
    .replace(/İ/g, 'i')
    .replace(/I/g, 'i')
    .replace(/\u0307/g, '')
    .toLowerCase();
}

// GÜNCELLENMİŞ FONKSİYON: Türkçe karakterleri korur.
export const cleanForAnagram = (text: string): string => {
  if (!text) return '';
  // Metni tamamen büyük harfe çevir (Türkçe karakterlere duyarlı)
  const upperCaseText = text.toLocaleUpperCase('tr-TR');
  // Sadece izin verilen Türkçe alfabe harfleri, rakamlar, boşluklar ve şapkalı harfler dışındaki her şeyi sil
  const cleanedText = upperCaseText.replace(/[^A-ZĞÜŞİÖÇÂÎÛ0-9\s]/g, '');
  return cleanedText;
};

// Tek bir kelimenin harflerini kendi içinde karıştırır (aynı kalmaması için dener)
export function scrambleSingleWord(word: string): string {
  const letters = word.split('');
  if (letters.length <= 1) return word;
  if (letters.length === 2) return letters.reverse().join('');
  
  let scrambled = word;
  let attempts = 0;
  while (scrambled === word && attempts < 15) {
    scrambled = letters.slice().sort(() => Math.random() - 0.5).join('');
    attempts++;
  }
  return scrambled;
}

// İki veya daha fazla kelimelik ifadelerde her kelimeyi kendi içinde ayrı ayrı karıştırır
export function scrambleAnagramWord(text: string): string {
  if (!text) return '';
  const cleaned = cleanForAnagram(text);
  const words = cleaned.trim().split(/\s+/).filter(Boolean);
  return words.map(w => scrambleSingleWord(w)).join(' ');
}

/**
 * Cümle kelimelerini yer değiştirerek orijinal sıradan farklı karışık bir kelime dizilimi üretir.
 */
export function scrambleSentenceWords(sentence: string): string {
  const words = (sentence || '').trim().split(/\s+/).filter(Boolean);
  if (words.length <= 1) return words.join(' ');
  const shuffled = [...words];
  for (let i = shuffled.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1));
    [shuffled[i], shuffled[j]] = [shuffled[j], shuffled[i]];
  }
  if (shuffled.join(' ') === words.join(' ')) {
    // Sıra aynı kaldıysa ilk iki farklı kelimeyi veya uçları kaydır
    const first = shuffled.shift()!;
    shuffled.push(first);
  }
  return shuffled.join(' ');
}

// Türkiye saatine göre tarih stringi (YYYY-MM-DD)
export function getTurkeyDateString(date: Date = new Date()): string {
    return new Date(date.toLocaleString('en-US', { timeZone: 'Europe/Istanbul' })).toISOString().split('T')[0];
}

/**
 * Deduplicates an array of students by:
 * 1. uid (if present)
 * 2. normalized displayName + class (if displayName is present)
 */
export function deduplicateStudents<T extends { uid?: string; displayName?: string; class?: string }>(students: T[]): T[] {
  if (!Array.isArray(students)) return [];
  const seenUids = new Set<string>();
  const seenNameClass = new Set<string>();
  
  return students.filter(student => {
    if (!student) return false;
    
    // Check UID
    if (student.uid) {
      if (seenUids.has(student.uid)) return false;
      seenUids.add(student.uid);
    }
    
    // Check normalized displayName + class
    const name = (student.displayName || '').trim().toLocaleLowerCase('tr-TR');
    const className = (student.class || '').trim().toLocaleLowerCase('tr-TR');
    
    if (name) {
      const key = `${name}___${className}`;
      if (seenNameClass.has(key)) return false;
      seenNameClass.add(key);
    }
    
    return true;
  });
}

/**
 * Deduplicates an array of students by normalized displayName (for wheel or single-pool views)
 */
export function deduplicateByWheelName<T extends { uid?: string; displayName?: string }>(students: T[]): T[] {
  if (!Array.isArray(students)) return [];
  const seenUids = new Set<string>();
  const seenNames = new Set<string>();
  
  return students.filter(student => {
    if (!student) return false;
    if (student.uid) {
      if (seenUids.has(student.uid)) return false;
      seenUids.add(student.uid);
    }
    const name = (student.displayName || '').trim().toLocaleLowerCase('tr-TR');
    if (name) {
      if (seenNames.has(name)) return false;
      seenNames.add(name);
    }
    return true;
  });
}

/**
 * Automatically converts Google Drive share URLs, view links, and export links
 * into direct image embedding URLs that work in standard <img> and next/image tags.
 *
 * Supported Google Drive input formats:
 * - https://drive.google.com/file/d/FILE_ID/view?usp=sharing
 * - https://drive.google.com/file/d/FILE_ID/view
 * - https://drive.google.com/file/d/FILE_ID/edit
 * - https://drive.google.com/open?id=FILE_ID
 * - https://drive.google.com/uc?id=FILE_ID
 * - https://drive.google.com/uc?export=view&id=FILE_ID
 *
 * Output format:
 * - https://lh3.googleusercontent.com/d/FILE_ID (Google's direct CDN for Drive images)
 */
export function transformGoogleDriveImageUrl(url: string | null | undefined): string {
  if (!url || typeof url !== 'string') return '';
  const trimmed = url.trim();

  if (trimmed.includes('drive.google.com') || trimmed.includes('docs.google.com')) {
    const fileIdMatch = trimmed.match(/\/file\/d\/([a-zA-Z0-9_-]+)/) ||
                        trimmed.match(/[?&]id=([a-zA-Z0-9_-]+)/);
    if (fileIdMatch && fileIdMatch[1]) {
      return `https://lh3.googleusercontent.com/d/${fileIdMatch[1]}`;
    }
  }

  return trimmed;
}

/**
 * Checks whether a given URL is a Google Drive URL
 */
export function isGoogleDriveUrl(url: string | null | undefined): boolean {
  if (!url || typeof url !== 'string') return false;
  return url.includes('drive.google.com') || url.includes('docs.google.com') || url.includes('googleusercontent.com');
}

/**
 * Sorulardaki "Metne göre", "Yukarıdaki metne göre", "Parçaya göre", "Metinden hareketle",
 * "Bu konuda...", "Bu konuya göre...", "Bu konudan hareketle..." gibi metin bağımlılığı
 * veya muğlaklık bildiren kalıpları temizler.
 * Soruyu akıllı tahtada tek başına ekrana geldiğinde tam, bağımsız ve dilbilgisel
 * olarak doğru bir soru cümlesine dönüştürür.
 */
export function cleanQuestionText(text: string | null | undefined, topicTitle?: string): string {
  if (!text || typeof text !== 'string') return '';
  let cleaned = text.trim();

  // 1. Cümle başındaki "metne göre / konuya göre" kalıplarını temizle
  const prefixRegex = /^(?:(?:Yukarıdaki|Aşağıdaki|Verilen|Bu|Okuduğunuz|İlgili)\s+)?(?:metne|parçaya|paragrafa|metindeki\s+bilgilere|metne\s+ve\s+bilgilere|bilgilere|konuya|derse|(?:metinde|parçada|konuda|derste)\s+(?:anlatılanlara|geçen\s+bilgilere|öğrendiklerimize))\s+göre[,:\s-]*/i;
  cleaned = cleaned.replace(prefixRegex, '');

  const fromTextPrefixRegex = /^(?:(?:Yukarıdaki|Aşağıdaki|Verilen|Bu|Okuduğunuz|İlgili)\s+)?(?:metinden|parçadan|metindeki\s+ifadelerden|bilgilerden|konudan|dersten|(?:metinde|parçada|konuda)\s+anlatılanlardan)\s+(?:hareketle|yola\s+çıkarak|anlaşıldığı\s+üzere|çıkarılabileceği\s+üzere)[,:\s-]*/i;
  cleaned = cleaned.replace(fromTextPrefixRegex, '');

  const basedOnTextPrefixRegex = /^(?:(?:Yukarıdaki|Aşağıdaki|Verilen|Bu)\s+)?(?:metne|parçaya|konuya)\s+dayanarak[,:\s-]*/i;
  cleaned = cleaned.replace(basedOnTextPrefixRegex, '');

  const topicScopePrefixRegex = /^(?:(?:Bu|İlgili)\s+)?konu\s+kapsamında[,:\s-]*/i;
  cleaned = cleaned.replace(topicScopePrefixRegex, '');

  const topicAlsoPrefixRegex = /^(?:(?:Bu|İlgili)\s+)?konu\s+da\s+(?:bize\s+)?/i;
  cleaned = cleaned.replace(topicAlsoPrefixRegex, '');

  const topicPrefix = topicTitle ? `${topicTitle} konusunda ` : '';
  cleaned = cleaned.replace(/^(?:Bu|İlgili)\s+konuda\s+(?:geçen|anlatılan)\s+/i, topicPrefix);
  cleaned = cleaned.replace(/^(?:Bu|İlgili)\s+konuda\s+öğrendiğiniz\s+/i, 'Öğrendiğiniz ');

  // 2. Cümlenin içindeki kalıpları temizle
  cleaned = cleaned.replace(/\s+(?:(?:yukarıdaki|verilen|bu)\s+)?(?:metne|parçaya|paragrafa|konuya)\s+göre\s+/gi, ' ');
  cleaned = cleaned.replace(/\s+(?:metne|parçaya|paragrafa|konuya)\s+göre\b/gi, '');
  cleaned = cleaned.replace(/\s+(?:metinden|parçadan|konudan)\s+hareketle\s+/gi, ' ');
  cleaned = cleaned.replace(/\s+(?:metne|parçaya)\s+dayanarak\s+/gi, ' ');

  // Fazla boşlukları toparla
  cleaned = cleaned.replace(/\s{2,}/g, ' ').trim();

  // 3. İlk harfi büyük harf yap (Türkçe karakter duyarlı)
  if (cleaned.length > 0) {
    cleaned = cleaned.charAt(0).toLocaleUpperCase('tr-TR') + cleaned.slice(1);
  }

  return cleaned;
}

const TURKISH_ABBREVIATIONS = new Set([
  'hz', 'dr', 'prof', 'doç', 'yrd', 'av', 'alb', 'bnb', 'yzb', 'öğr', 'gör', 'arş', 'uzm', 'müh',
  'vb', 'vd', 'vs', 'bkz', 'örn', 'ör', 'yy', 'sf', 'ss', 'mad', 'no', 'krş', 'çev', 'haz', 'der',
  'sav', 's.a.v', 'as', 'a.s', 'ra', 'r.a', 'cc', 'c.c', 'ks', 'k.s', 'r.anh', 'r.anha',
  'mö', 'm.ö', 'ms', 'm.s', 'c', 's', 'b', 'öl', 'ö', 'd', 'v', 'st', 'mah', 'cad', 'sok', 'apt',
]);

function stripLeadingListPrefix(line: string): string {
  return line.replace(/^\s*\d+[\.\)\-:]\s+/, '').trim();
}

/**
 * Türkçe noktalama kurallarına ve dinî/akademik kısaltmalara (Hz., s.a.v., a.s., vb., dr. vb.)
 * saygı duyarak bir metni cümlelere ayırır.
 */
export function splitTurkishSentences(line: string): string[] {
  const input = line.trim();
  if (!input) return [];

  const sentences: string[] = [];
  let start = 0;
  let parenDepth = 0;

  for (let i = 0; i < input.length; i++) {
    const ch = input[i];
    if (ch === '(') {
      parenDepth++;
      continue;
    }
    if (ch === ')') {
      if (parenDepth > 0) parenDepth--;
      continue;
    }

    if (ch !== '.' && ch !== '!' && ch !== '?') continue;
    // Üç nokta veya ardışık nokta (örn. ...) ortasında bölme
    if (ch === '.' && (input[i - 1] === '.' || input[i + 1] === '.')) continue;
    // Parantez içi ifadelerde (bkz. ..., s.a.v. vb.) bölme
    if (parenDepth > 0) continue;

    // Noktalamadan hemen sonra en az 1 boşluk olmalı
    let wsEnd = i + 1;
    while (wsEnd < input.length && /\s/.test(input[wsEnd])) wsEnd++;
    if (wsEnd === i + 1 || wsEnd >= input.length) continue;

    const nextChar = input[wsEnd];
    // Küçük harfle devam ediyorsa cümle sınırı değildir
    if (/^[a-zçğıöşü]$/.test(nextChar)) continue;

    if (ch === '.') {
      // Noktanın hemen solundaki kelime/kısaltma parçasını çıkar
      let tokStart = i - 1;
      while (tokStart >= start && /[A-Za-zÇĞİÖŞÜçğıöşüÂÎÛâîû0-9.]/.test(input[tokStart])) {
        tokStart--;
      }
      const token = input.slice(tokStart + 1, i);
      const tokenLower = token.toLocaleLowerCase('tr-TR');

      if (
        TURKISH_ABBREVIATIONS.has(tokenLower) ||
        /^[a-zçğıöşü]{1,3}(\.[a-zçğıöşü]{1,4})+$/i.test(tokenLower) ||
        /^[A-ZÇĞİÖŞÜ]$/.test(token) ||
        /^\d{1,2}$/.test(token)
      ) {
        continue;
      }
    }

    const piece = input.slice(start, i + 1).trim();
    if (piece) sentences.push(piece);
    start = wsEnd;
    i = wsEnd - 1;
  }

  const tail = input.slice(start).trim();
  if (tail) sentences.push(tail);
  return sentences.length > 0 ? sentences : [input];
}

const POSITIONAL_OPTION_REGEX = /\b(hepsi|hiçbiri|yukarıdakilerin|aşağıdakilerin|a\s*ve\s*b|b\s*ve\s*c|a\s*ve\s*c|c\s*ve\s*d)\b/i;

export function isPositionalMcqOptions(options: string[]): boolean {
  return options.some((opt) => POSITIONAL_OPTION_REGEX.test(String(opt || '')));
}

function fisherYatesShuffle<T>(items: T[]): T[] {
  const arr = [...items];
  for (let i = arr.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1));
    [arr[i], arr[j]] = [arr[j], arr[i]];
  }
  return arr;
}

/**
 * Çoktan seçmeli sorulardaki şıkların sırasını karıştırır ve
 * doğru cevabın art arda aynı harfe (A-A, B-B, C-C, D-D) gelmesini engeller.
 * "Hepsi / Hiçbiri / Yukarıdakilerin..." gibi konuma bağlı şıkları korur.
 */
export function shuffleQuestionOptionsBalanced<
  T extends { options?: string[]; correctAnswer?: string; correctAnswerIndex?: number }
>(questions: T[]): T[] {
  if (!Array.isArray(questions) || questions.length === 0) return questions;

  let prevIdx: number | null = null;
  let prevPrevIdx: number | null = null;
  const bagsByLen = new Map<number, number[]>();

  const drawBalancedTarget = (len: number): number => {
    let bag = bagsByLen.get(len) || [];
    if (bag.length === 0) {
      bag = fisherYatesShuffle(Array.from({ length: len }, (_, i) => i));
    }

    // Üst üste aynı harfi engelleyen adayları bul
    let candidatePos = -1;
    if (len >= 3) {
      candidatePos = bag.findIndex((idx) => idx !== prevIdx && idx !== prevPrevIdx);
    }
    if (candidatePos === -1) {
      candidatePos = bag.findIndex((idx) => idx !== prevIdx);
    }
    if (candidatePos === -1) {
      // Torbadaki kalan tüm elemanlar prevIdx ise taze torba aç
      const fresh = fisherYatesShuffle(Array.from({ length: len }, (_, i) => i));
      const picked =
        fresh.find((idx) => idx !== prevIdx && (len < 3 || idx !== prevPrevIdx)) ??
        fresh.find((idx) => idx !== prevIdx) ??
        fresh[0];
      bag.push(...fresh.filter((idx) => idx !== picked));
      bagsByLen.set(len, bag);
      return picked;
    }

    const [picked] = bag.splice(candidatePos, 1);
    bagsByLen.set(len, bag);
    return picked;
  };

  return questions.map((q) => {
    const rawOpts = Array.isArray(q.options) ? q.options.map((o) => String(o ?? '')) : [];
    if (rawOpts.length < 2) {
      return q;
    }

    let rawCorrectIdx = -1;
    if (
      typeof q.correctAnswerIndex === 'number' &&
      q.correctAnswerIndex >= 0 &&
      q.correctAnswerIndex < rawOpts.length
    ) {
      rawCorrectIdx = q.correctAnswerIndex;
    } else if (q.correctAnswer !== undefined) {
      const targetNorm = String(q.correctAnswer).trim();
      rawCorrectIdx = rawOpts.findIndex((o) => o.trim() === targetNorm);
    }

    if (rawCorrectIdx < 0 || rawCorrectIdx >= rawOpts.length) {
      return q;
    }

    if (isPositionalMcqOptions(rawOpts)) {
      prevPrevIdx = prevIdx;
      prevIdx = rawCorrectIdx;
      return q;
    }

    const correctOpt = rawOpts[rawCorrectIdx];
    const distractors = fisherYatesShuffle(rawOpts.filter((_, i) => i !== rawCorrectIdx));
    const targetIdx = drawBalancedTarget(rawOpts.length);
    const newOpts = [...distractors];
    newOpts.splice(targetIdx, 0, correctOpt);

    prevPrevIdx = prevIdx;
    prevIdx = targetIdx;

    return {
      ...q,
      options: newOpts,
      ...(typeof q.correctAnswerIndex === 'number' ? { correctAnswerIndex: targetIdx } : {}),
      ...(q.correctAnswer !== undefined ? { correctAnswer: correctOpt } : {}),
    };
  });
}

/**
 * Boşluk doldurma paragraflarını satırlara böler:
 * - Satır sonlarını (\n, \r\n, \u2028, \u2029) korur.
 * - Aynı satırda birden fazla [n] boşluğu varsa veya tüm metin tek satırsa,
 *   Hz. / s.a.v. / vb. kısaltmaları bölmeden gerçek cümle sonlarından ayırır.
 */
export function splitTurkishClozeLines(text: string): string[] {
  const normalized = (text || '').replace(/\r\n|\r|\u2028|\u2029/g, '\n').trim();
  if (!normalized) return [];

  const rawLines = normalized
    .split('\n')
    .map(stripLeadingListPrefix)
    .filter(Boolean);

  const result: string[] = [];
  for (const rawLine of rawLines) {
    const slotCount = (rawLine.match(/\[\d+\]/g) || []).length;
    if (rawLines.length <= 1 || slotCount >= 2) {
      const split = splitTurkishSentences(rawLine)
        .map(stripLeadingListPrefix)
        .filter(Boolean);
      if (split.length > 1) {
        result.push(...split);
        continue;
      }
    }
    result.push(rawLine);
  }

  return result;
}
