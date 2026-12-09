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
