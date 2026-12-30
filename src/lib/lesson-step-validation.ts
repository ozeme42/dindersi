import type { LessonStep } from '@/lib/types';

/**
 * Ders adımları için ortak içerik doğrulama katmanı.
 *
 * Amaç: Konuya özel değil, TÜM konularda aynı kalite kurallarını uygulamak.
 * - Editörde canlı "İçerik Sağlığı" uyarıları
 * - İçerik yönetiminde tüm konuları tarayan rapor
 *
 * Not: Adımlar Firestore'dan serbest biçimde gelebildiği için alanlar
 * savunmacı şekilde (`any`) okunur; hiçbir kural veri şekline güvenmez.
 */

export type StepIssueSeverity = 'error' | 'warning' | 'info';

export type StepIssue = {
    stepIndex: number;
    stepType: string;
    stepTitle: string;
    severity: StepIssueSeverity;
    code: string;
    message: string;
    hint?: string;
};

export type LessonHealthReport = {
    totalSteps: number;
    publishedSteps: number;
    hiddenSteps: number;
    estimatedMinutes: number;
    issues: StepIssue[];
    errorCount: number;
    warningCount: number;
    infoCount: number;
    /** 0–100 arası hızlı sağlık puanı (bilgi notları puanı düşürmez). */
    score: number;
    externalLinks: string[];
    typeCounts: Record<string, number>;
};

type TypeMeta = { label: string; emoji: string };

const STEP_TYPE_META: Record<string, TypeMeta> = {
    topicOutline: { label: 'Konu Başlıkları', emoji: '🗂️' },
    summaryOverview: { label: 'Özet', emoji: '🧾' },
    hookQuestion: { label: 'Merak Sorusu', emoji: '💭' },
    content: { label: 'Anlatım', emoji: '📖' },
    objectiveList: { label: 'Hedefler', emoji: '🎯' },
    accordion: { label: 'Açılır Liste', emoji: '🪗' },
    conceptExplanation: { label: 'Kavramlar', emoji: '💡' },
    notebookNote: { label: 'Defter Notu', emoji: '📝' },
    processFlow: { label: 'Süreç', emoji: '🔄' },
    conceptMatrix: { label: 'Konu Matrisi', emoji: '🧩' },
    categoryTable: { label: 'Tablo', emoji: '📊' },
    conceptMap: { label: 'Kavram Haritası', emoji: '🕸️' },
    flashcard: { label: 'Kavram Kartları', emoji: '🃏' },
    anagramFlashcard: { label: 'Anagram Kart', emoji: '🔀' },
    mcq: { label: 'Çoktan Seçmeli', emoji: '✅' },
    tf: { label: 'Doğru / Yanlış', emoji: '⚖️' },
    trueFalseList: { label: 'D/Y Listesi', emoji: '📋' },
    fitb: { label: 'Boşluk Doldurma', emoji: '🧩' },
    clozeParagraph: { label: 'Paragraf', emoji: '📄' },
    sentenceScramble: { label: 'Cümle Kur', emoji: '🔤' },
    anagram: { label: 'Anagram', emoji: '🔀' },
    anagramGame: { label: 'Anagram Oyunu', emoji: '🎮' },
    kelimeDahasi: { label: 'Kelime Oyunu', emoji: '🎮' },
    matching: { label: 'Eşleştirme', emoji: '🔗' },
    conceptMatching: { label: 'Eşleştirme', emoji: '🔗' },
    categorySort: { label: 'Sınıflandırma', emoji: '🗃️' },
    openEndedQuestions: { label: 'Açık Uçlu', emoji: '✍️' },
    miniGame: { label: 'Mini Oyun', emoji: '🎮' },
    activityLink: { label: 'Etkinlik', emoji: '🎯' },
    video: { label: 'Video', emoji: '🎬' },
    visual: { label: 'Görsel', emoji: '🖼️' },
    htmlSlide: { label: 'İnteraktif Sunum', emoji: '🖥️' },
    pdfSlide: { label: 'PDF Sunu', emoji: '📑' },
    iframe: { label: 'Gömülü Sayfa', emoji: '🌐' },
};

/** Varsayılan (tip) başlıkları: aynı başlık tekrarı uyarısında gürültü yapmamak için. */
const DEFAULT_TITLES = new Set([
    'çoktan seçmeli', 'boşluk doldurma', 'doğru/yanlış alıştırması', 'doğru yanlış',
    'cümle düzeltme', 'video', 'görsel inceleme', 'bilgi kartları', 'anagram kartları',
    'pdf / sunu slaytı', 'i̇nteraktif sunum', 'interaktif sunum', 'defterimize yazalım',
    'anahtar kavramlar', 'bu konuda öğreneceklerimiz', 'eşleştirme',
]);

const MINUTE_ESTIMATES: Record<string, number> = {
    hookQuestion: 3,
    content: 2,
    objectiveList: 2,
    topicOutline: 2,
    summaryOverview: 2,
    accordion: 3,
    conceptExplanation: 3,
    processFlow: 3,
    conceptMatrix: 3,
    categoryTable: 4,
    conceptMap: 4,
    flashcard: 4,
    anagramFlashcard: 4,
    mcq: 1,
    tf: 1,
    trueFalseList: 4,
    fitb: 1,
    clozeParagraph: 3,
    sentenceScramble: 2,
    anagram: 1,
    anagramGame: 4,
    matching: 3,
    categorySort: 3,
    openEndedQuestions: 4,
    miniGame: 5,
    activityLink: 5,
    video: 5,
    visual: 2,
    htmlSlide: 4,
    pdfSlide: 4,
    iframe: 3,
};

export function getStepTypeLabel(type?: string): string {
    const meta = STEP_TYPE_META[String(type || '')];
    return meta ? `${meta.emoji} ${meta.label}` : String(type || 'Bilinmeyen');
}

export function getStepTypeName(type?: string): string {
    return STEP_TYPE_META[String(type || '')]?.label || String(type || 'Bilinmeyen');
}

export function formatLessonMinutes(minutes: number): string {
    const total = Math.max(0, Math.round(minutes));
    if (total < 60) return `${total} dk`;
    const h = Math.floor(total / 60);
    const m = total % 60;
    return m > 0 ? `${h} sa ${m} dk` : `${h} sa`;
}

/* ------------------------------------------------------------------ */
/* Yardımcılar                                                         */
/* ------------------------------------------------------------------ */

const asText = (value: unknown): string => (typeof value === 'string' ? value.trim() : '');
const asArray = (value: unknown): any[] => (Array.isArray(value) ? value : []);

/** Türkçe uyumlu normalize: karşılaştırma ve tekrar tespiti için. */
function normalize(value: unknown): string {
    return String(value ?? '')
        .toLocaleLowerCase('tr')
        .replace(/[’'`"“”‘’]/g, '')
        .replace(/[^\p{L}\p{N}]+/gu, ' ')
        .replace(/\s+/g, ' ')
        .trim();
}

function stripHtml(value: unknown): string {
    return String(value ?? '')
        .replace(/<br\s*\/?>/gi, ' ')
        .replace(/<\/(p|li|div|tr|h[1-6])>/gi, ' ')
        .replace(/<[^>]*>/g, ' ')
        .replace(/&nbsp;/gi, ' ')
        .replace(/&amp;/gi, '&')
        .replace(/&lt;/gi, '<')
        .replace(/&gt;/gi, '>')
        .replace(/&quot;/gi, '"')
        .replace(/\s+/g, ' ')
        .trim();
}

function countOccurrences(haystack: string, needle: RegExp): number {
    return (haystack.match(needle) || []).length;
}

/** Kaba HTML denge kontrolü: kapanmayan etiketler slaytı bozabilir. */
function findUnbalancedTags(html: string): string[] {
    if (!html || html.indexOf('<') === -1) return [];
    const tags = ['ul', 'ol', 'li', 'p', 'strong', 'em', 'b', 'i', 'table', 'tr', 'td', 'div', 'span'];
    const problems: string[] = [];
    for (const tag of tags) {
        const open = countOccurrences(html, new RegExp(`<${tag}(\\s|>)`, 'gi'));
        const close = countOccurrences(html, new RegExp(`</${tag}\\s*>`, 'gi'));
        if (open !== close) {
            problems.push(`<${tag}> ${open} açık / ${close} kapalı`);
        }
    }
    return problems;
}

function hasOddDoubleQuotes(html: string): boolean {
    if (!html || html.indexOf('"') === -1) return false;
    return ((html.match(/"/g) || []).length % 2) === 1;
}

function collectExternalLinks(step: any): string[] {
    const links: string[] = [];
    const push = (value: unknown) => {
        const text = asText(value);
        if (/^https?:\/\//i.test(text)) links.push(text);
    };

    push(step?.imageUrl);
    push(step?.url);
    push(step?.pdfUrl);

    const html = `${asText(step?.htmlContent)} ${asText(step?.content)}`;
    if (html) {
        const re = /(?:src|href)=["'](https?:\/\/[^"']+)["']/gi;
        let match: RegExpExecArray | null;
        while ((match = re.exec(html)) !== null) {
            links.push(match[1]);
        }
    }
    return links;
}

/** Adımın türüne göre varsayılan süre tahmini (dk). */
export function getDefaultStepMinutes(step: any): number {
    const type = String(step?.type || '');
    if (type === 'notebookNote') {
        const suggested = Number(step?.suggestedMinutes);
        return Number.isFinite(suggested) && suggested > 0 ? Math.min(suggested, 15) : 4;
    }
    return MINUTE_ESTIMATES[type] ?? 2;
}

/**
 * Adım için kullanılacak planlanan süre (dk):
 * Öğretmen özel süre girdiyse (`durationMinutes`) o kullanılır, yoksa tür varsayılanı.
 */
export function getStepPlannedMinutes(step: any): number {
    const raw = step?.durationMinutes;
    if (raw !== undefined && raw !== null && raw !== '') {
        const custom = Number(raw);
        if (Number.isFinite(custom) && custom > 0) return Math.min(custom, 240);
    }
    return getDefaultStepMinutes(step);
}

/* ------------------------------------------------------------------ */
/* Ana doğrulama                                                       */
/* ------------------------------------------------------------------ */

export function validateLessonSteps(steps: LessonStep[] | null | undefined): LessonHealthReport {
    const list = Array.isArray(steps) ? steps : [];
    const issues: StepIssue[] = [];
    const externalLinks = new Set<string>();
    const typeCounts: Record<string, number> = {};
    const titleUsage = new Map<string, { count: number; indexes: number[]; raw: string }>();
    const seenQuestions = new Map<string, number>();
    const seenStatements = new Map<string, number>();
    const seenSentences = new Map<string, number>();
    const seenAnswers = new Map<string, number>();

    let estimatedMinutes = 0;
    let hiddenSteps = 0;

    const push = (
        index: number,
        step: any,
        severity: StepIssueSeverity,
        code: string,
        message: string,
        hint?: string,
    ) => {
        issues.push({
            stepIndex: index,
            stepType: String(step?.type || 'unknown'),
            stepTitle: asText(step?.title) || `Adım ${index + 1}`,
            severity,
            code,
            message,
            hint,
        });
    };

    list.forEach((rawStep, index) => {
        const step: any = rawStep || {};
        const type = String(step.type || 'unknown');
        typeCounts[type] = (typeCounts[type] || 0) + 1;
        estimatedMinutes += getStepPlannedMinutes(step);
        if (step.isPublished === false) hiddenSteps += 1;

        collectExternalLinks(step).forEach(link => externalLinks.add(link));

        // ---- Genel kurallar ----
        const title = asText(step.title);
        if (!title) {
            push(index, step, 'warning', 'missing-title', 'Adım başlığı boş.', 'Başlık; slayt çekmecesinde ve mobil kumandada görünür.');
        } else {
            const key = normalize(title);
            const entry = titleUsage.get(key);
            if (entry) {
                entry.count += 1;
                entry.indexes.push(index);
            } else {
                titleUsage.set(key, { count: 1, indexes: [index], raw: title });
            }
        }

        if (!STEP_TYPE_META[type]) {
            push(index, step, 'warning', 'unknown-type', `Tanınmayan adım tipi: "${type}".`, 'Bu adım sunumda beklenmedik şekilde görünebilir.');
        }

        if (step.isPublished === false) {
            push(index, step, 'info', 'hidden-step', 'Bu adım yayınlanmamış (gizli); öğrenci ekranında görünmez.');
        }

        // ---- Öğretmen alanları (öğretmen notu & planlanan süre) ----
        if (step.teacherNote !== undefined && step.teacherNote !== null && typeof step.teacherNote !== 'string') {
            push(index, step, 'warning', 'invalid-teacher-note', 'Öğretmen notu metin biçiminde değil.', 'Adım düzenleyiciden notu yeniden yaz.');
        } else if (typeof step.teacherNote === 'string' && step.teacherNote.trim().length > 600) {
            push(index, step, 'info', 'long-teacher-note', `Öğretmen notu çok uzun (${step.teacherNote.trim().length} karakter).`, 'Ders planında okumayı kolaylaştırmak için kısalt.');
        }
        if (step.durationMinutes !== undefined && step.durationMinutes !== null && step.durationMinutes !== '') {
            const customDuration = Number(step.durationMinutes);
            if (!Number.isFinite(customDuration) || customDuration <= 0) {
                push(index, step, 'warning', 'invalid-duration', 'Planlanan süre geçersiz; pozitif bir dakika değeri gir.', 'Örn: 3, 5 veya 8.');
            } else if (customDuration > 45) {
                push(index, step, 'warning', 'long-duration', `Bu adım için ${customDuration} dk planlanmış; tek slayt için oldukça uzun.`, 'Adımı ikiye bölmeyi veya süreyi kısaltmayı dene.');
            }
        }

        // ---- Tipe özel kurallar ----
        switch (type) {
            case 'content': {
                const html = String(step.content ?? '');
                const text = stripHtml(html);
                if (!text) {
                    push(index, step, 'error', 'empty-content', 'Anlatım metni boş.');
                } else {
                    if (text.length > 1100) {
                        push(index, step, 'warning', 'dense-content', `Slayt çok yoğun (${text.length} karakter).`, 'Metni 2 adıma bölmeyi veya maddeleri kısaltmayı dene.');
                    }
                    const bullets = countOccurrences(html, /<li(\s|>)/gi);
                    if (bullets > 8) {
                        push(index, step, 'warning', 'too-many-bullets', `${bullets} madde var; tahtada okunması zor.`, '4–6 maddeye indir veya slaytı böl.');
                    }
                    const unbalanced = findUnbalancedTags(html);
                    if (unbalanced.length > 0) {
                        push(index, step, 'warning', 'broken-html', `HTML etiketleri dengesiz: ${unbalanced.join(', ')}.`, 'Kapanmayan etiketler slaytın görünümünü bozabilir.');
                    }
                    if (hasOddDoubleQuotes(html)) {
                        push(index, step, 'warning', 'broken-quotes', 'HTML içinde kapanmayan tırnak (") olabilir.', 'İçerik HTML\'indeki tırnak işaretlerini kontrol et.');
                    }
                }
                break;
            }

            case 'objectiveList':
            case 'accordion': {
                const items = asArray(step.items);
                if (items.length === 0) {
                    push(index, step, 'error', 'empty-list', 'Liste boş.');
                } else {
                    const emptyItems = items.filter(item => {
                        if (typeof item === 'string') return !item.trim();
                        return !asText(item?.title) && !stripHtml(item?.content);
                    }).length;
                    if (emptyItems > 0) {
                        push(index, step, 'warning', 'empty-list-item', `${emptyItems} maddede içerik yok.`);
                    }
                }
                break;
            }

            case 'topicOutline': {
                const items = asArray(step.items);
                if (items.length === 0) {
                    push(index, step, 'error', 'empty-outline', 'Konu başlığı listesi boş.');
                } else if (items.length > 10) {
                    push(index, step, 'warning', 'long-outline', `${items.length} başlık var; ajanda için çok uzun.`, 'En fazla 6–8 başlık önerilir.');
                }
                break;
            }

            case 'hookQuestion': {
                if (!asText(step.question)) {
                    push(index, step, 'error', 'empty-question', 'Merak sorusu boş.');
                }
                if (!asText(step.thoughtStarter)) {
                    push(index, step, 'info', 'missing-thought-starter', 'Düşünme ipucu (thoughtStarter) yok.', 'Öğrenciyi yönlendiren kısa bir cümle ekle.');
                }
                break;
            }

            case 'notebookNote': {
                const notes = asArray(step.notes).map(asText).filter(Boolean);
                const definitions = asArray(step.conceptDefinitions);
                if (notes.length === 0 && definitions.length === 0) {
                    push(index, step, 'error', 'empty-notebook', 'Defter notu boş (not ve kavram tanımı yok).');
                }
                if (notes.length > 12) {
                    push(index, step, 'warning', 'long-notebook', `${notes.length} not var; defter için çok uzun.`, 'En kritik 6–8 maddeyi bırak.');
                }
                if (definitions.length > 0) {
                    const emptyDefs = definitions.filter(item => !asText(item?.concept) || !asText(item?.definition)).length;
                    if (emptyDefs > 0) {
                        push(index, step, 'warning', 'empty-concept-definition', `${emptyDefs} kavram tanımında eksik alan var.`);
                    }
                    const seen = new Set<string>();
                    const duplicates: string[] = [];
                    definitions.forEach(item => {
                        const key = normalize(item?.concept);
                        if (!key) return;
                        if (seen.has(key)) duplicates.push(asText(item?.concept));
                        else seen.add(key);
                    });
                    if (duplicates.length > 0) {
                        push(index, step, 'warning', 'duplicate-concept', `Tekrar eden kavram: ${Array.from(new Set(duplicates)).join(', ')}.`, 'Aynı kavramı tek tanımla bırak.');
                    }
                }
                if (Number(step.suggestedMinutes) > 10) {
                    push(index, step, 'info', 'notebook-too-long', `Defter süresi ${step.suggestedMinutes} dk; ders akışını sıkıştırabilir.`);
                }
                break;
            }

            case 'conceptExplanation':
            case 'flashcard': {
                const cards = type === 'flashcard' ? asArray(step.cards) : asArray(step.items);
                if (cards.length < 2) {
                    push(index, step, 'warning', 'few-cards', `Yalnızca ${cards.length} kart var; en az 2 önerilir.`);
                }
                const empty = cards.filter(card => !asText(card?.term ?? card?.concept) || !asText(card?.definition)).length;
                if (empty > 0) {
                    push(index, step, 'warning', 'empty-card', `${empty} kartta terim/tanım eksik.`);
                }
                const seen = new Set<string>();
                const duplicates: string[] = [];
                cards.forEach(card => {
                    const key = normalize(card?.term ?? card?.concept);
                    if (!key) return;
                    if (seen.has(key)) duplicates.push(asText(card?.term ?? card?.concept));
                    else seen.add(key);
                });
                if (duplicates.length > 0) {
                    push(index, step, 'warning', 'duplicate-card', `Tekrar eden kart: ${Array.from(new Set(duplicates)).join(', ')}.`, 'Aynı kavramı tek kartla bırak.');
                }
                break;
            }

            case 'mcq': {
                const question = asText(step.question);
                const options = asArray(step.options).map(asText).filter(Boolean);
                const answer = asText(step.correctAnswer);
                if (!question) {
                    push(index, step, 'error', 'empty-question', 'Soru metni boş.');
                } else {
                    const key = normalize(question);
                    if (seenQuestions.has(key)) {
                        push(index, step, 'warning', 'duplicate-question', `Aynı soru ${seenQuestions.get(key)! + 1}. adımda da var.`, 'Tekrar eden soruyu çıkar veya farklı kazanıma yönel.');
                    } else {
                        seenQuestions.set(key, index);
                    }
                }
                if (options.length < 3) {
                    push(index, step, 'warning', 'few-options', `Yalnızca ${options.length} seçenek var; en az 3 önerilir.`);
                }
                if (!answer) {
                    push(index, step, 'error', 'missing-answer', 'Doğru cevap tanımlı değil.');
                } else if (options.length > 0 && !options.some(option => normalize(option) === normalize(answer))) {
                    push(index, step, 'error', 'answer-not-in-options', `Doğru cevap ("${answer}") seçenekler arasında yok.`, 'Cevap metni seçeneklerden biriyle birebir aynı olmalı.');
                }
                if (new Set(options.map(normalize)).size !== options.length) {
                    push(index, step, 'warning', 'duplicate-options', 'Seçeneklerde tekrar var.');
                }
                if (answer) {
                    const akey = normalize(answer);
                    const prev = seenAnswers.get(akey);
                    if (prev !== undefined) {
                        push(index, step, 'warning', 'duplicate-answer', `"${answer}" cevabı ${prev + 1}. adımda da doğru cevap.`, 'Aynı cevabı ölçen birden fazla soru tekrar hissi verir; farklı bir kazanıma yönelmeyi dene.');
                    } else {
                        seenAnswers.set(akey, index);
                    }
                }
                if (!asText(step.explanation)) {
                    push(index, step, 'info', 'missing-explanation', 'Cevap açıklaması yok.', 'Yanlış cevapta öğrenciye kısa bir açıklama gösterilir.');
                }
                break;
            }

            case 'tf': {
                const statement = asText(step.statement);
                if (!statement) {
                    push(index, step, 'error', 'empty-statement', 'İfade metni boş.');
                } else {
                    const key = normalize(statement);
                    if (seenStatements.has(key)) {
                        push(index, step, 'warning', 'duplicate-statement', `Aynı ifade ${seenStatements.get(key)! + 1}. adımda da var.`);
                    } else {
                        seenStatements.set(key, index);
                    }
                }
                if (!asText(step.explanation)) {
                    push(index, step, 'info', 'missing-explanation', 'Doğru/Yanlış açıklaması yok.');
                }
                break;
            }

            case 'trueFalseList': {
                const questions = asArray(step.questions);
                if (questions.length === 0) {
                    push(index, step, 'error', 'empty-tf-list', 'Doğru/Yanlış listesi boş.');
                    break;
                }
                const empty = questions.filter(item => !asText(item?.statement)).length;
                if (empty > 0) {
                    push(index, step, 'warning', 'empty-statement', `${empty} ifade boş.`);
                }
                const missingExplanation = questions.filter(item => !asText(item?.explanation)).length;
                if (missingExplanation > 0) {
                    push(index, step, 'info', 'missing-explanation', `${missingExplanation} ifadede açıklama yok.`, 'Özellikle yanlış ifadelerde kısa açıklama ekle.');
                }
                if (questions.length >= 3 && questions.every(item => item?.isTrue === true)) {
                    push(index, step, 'warning', 'all-true', 'Tüm ifadeler "doğru"; öğrenci cevabı tahmin edebilir.');
                }
                if (questions.length >= 3 && questions.every(item => item?.isTrue === false)) {
                    push(index, step, 'warning', 'all-false', 'Tüm ifadeler "yanlış"; öğrenci cevabı tahmin edebilir.');
                }
                break;
            }

            case 'fitb': {
                const sentence = asText(step.sentenceWithBlank);
                const options = asArray(step.options).map(asText).filter(Boolean);
                const answer = asText(step.correctAnswer);
                if (!sentence) {
                    push(index, step, 'error', 'empty-sentence', 'Cümle boş.');
                } else if (!/_{2,}/.test(sentence)) {
                    push(index, step, 'warning', 'no-blank', 'Cümlede boşluk işareti (___) bulunamadı.', 'Cümleye en az iki alt çizgi ekle.');
                } else {
                    const key = normalize(sentence);
                    if (seenSentences.has(key)) {
                        push(index, step, 'warning', 'duplicate-sentence', `Aynı cümle ${seenSentences.get(key)! + 1}. adımda da var.`);
                    } else {
                        seenSentences.set(key, index);
                    }
                }
                if (options.length < 3) {
                    push(index, step, 'warning', 'few-options', `Yalnızca ${options.length} seçenek var.`);
                }
                if (!answer) {
                    push(index, step, 'error', 'missing-answer', 'Doğru cevap tanımlı değil.');
                } else if (options.length > 0 && !options.some(option => normalize(option) === normalize(answer))) {
                    push(index, step, 'error', 'answer-not-in-options', `Doğru cevap ("${answer}") seçenekler arasında yok.`);
                }
                if (!asText(step.explanation)) {
                    push(index, step, 'info', 'missing-explanation', 'Cevap açıklaması yok.');
                }
                break;
            }

            case 'sentenceScramble': {
                const scrambled = asText(step.scrambledSentence);
                const correct = asText(step.correctSentence);
                if (!scrambled || !correct) {
                    push(index, step, 'error', 'empty-sentence', 'Cümle kurma adımında eksik metin var.');
                } else {
                    if (normalize(scrambled) === normalize(correct)) {
                        push(index, step, 'warning', 'not-scrambled', 'Karışık cümle ile doğru cümle aynı görünüyor.');
                    }
                    if (correct.split(/\s+/).filter(Boolean).length < 2) {
                        push(index, step, 'warning', 'short-sentence', 'Doğru cümle çok kısa.');
                    }
                }
                if (!asText(step.explanation)) {
                    push(index, step, 'info', 'missing-explanation', 'Cevap açıklaması yok.', 'Yanlış cevapta öğrenciye kısa bir açıklama gösterilir.');
                }
                break;
            }

            case 'anagram': {
                const answer = asText(step.correctAnswer);
                const definition = asText(step.definition);
                if (!answer) {
                    push(index, step, 'error', 'missing-answer', 'Anagram cevabı tanımlı değil.');
                }
                if (!asText(step.scrambledWord)) {
                    push(index, step, 'error', 'missing-scramble', 'Karışık kelime tanımlı değil.');
                }
                if (answer && definition && normalize(definition).includes(normalize(answer))) {
                    push(index, step, 'warning', 'answer-leak', `İpucu cevabı veriyor ("${answer}").`, 'İpucunu kelimeyi söylemeden gerçek bir tanımla değiştir.');
                }
                break;
            }

            case 'anagramFlashcard':
            case 'anagramGame': {
                const cards = asArray(step.cards);
                if (cards.length < 3) {
                    push(index, step, 'warning', 'few-cards', `Yalnızca ${cards.length} kart var; en az 3 önerilir.`);
                }
                const leaks = cards.filter(card => {
                    const answer = asText(card?.correctAnswer);
                    const definition = asText(card?.definition);
                    return answer && definition && normalize(definition).includes(normalize(answer));
                });
                if (leaks.length > 0) {
                    push(index, step, 'warning', 'answer-leak', `${leaks.length} kartta ipucu cevabı veriyor.`, 'İpuçlarını tanım cümlesiyle değiştir.');
                }
                const empty = cards.filter(card => !asText(card?.correctAnswer) || !asText(card?.scrambledWord)).length;
                if (empty > 0) {
                    push(index, step, 'warning', 'empty-card', `${empty} kartta cevap/karışık kelime eksik.`);
                }
                const seen = new Set<string>();
                const duplicates: string[] = [];
                cards.forEach(card => {
                    const key = normalize(card?.correctAnswer);
                    if (!key) return;
                    if (seen.has(key)) duplicates.push(asText(card?.correctAnswer));
                    else seen.add(key);
                });
                if (duplicates.length > 0) {
                    push(index, step, 'warning', 'duplicate-card', `Tekrar eden kelime: ${Array.from(new Set(duplicates)).join(', ')}.`);
                }
                break;
            }

            case 'matching':
            case 'conceptMatching': {
                const pairs = asArray(step.pairs);
                if (pairs.length < 2) {
                    push(index, step, 'error', 'few-pairs', `Yalnızca ${pairs.length} eşleştirme çifti var; en az 2 gerekli.`);
                }
                const empty = pairs.filter(pair => !asText(pair?.concept) || !asText(pair?.definition)).length;
                if (empty > 0) {
                    push(index, step, 'warning', 'empty-pair', `${empty} çiftte kavram/tanım eksik.`);
                }
                const seen = new Set<string>();
                const duplicates: string[] = [];
                pairs.forEach(pair => {
                    const key = normalize(pair?.concept);
                    if (!key) return;
                    if (seen.has(key)) duplicates.push(asText(pair?.concept));
                    else seen.add(key);
                });
                if (duplicates.length > 0) {
                    push(index, step, 'warning', 'duplicate-pair', `Tekrar eden kavram: ${Array.from(new Set(duplicates)).join(', ')}.`);
                }
                break;
            }

            case 'conceptMap': {
                const mapData = step.mapData || {};
                const nodes = asArray(mapData.nodes);
                const edges = asArray(mapData.edges);
                if (nodes.length < 2) {
                    push(index, step, 'error', 'few-nodes', 'Kavram haritasında en az 2 düğüm gerekli.');
                }
                const nodeIds = new Set(nodes.map(node => String(node?.id ?? '')));
                const brokenEdges = edges.filter(edge => !nodeIds.has(String(edge?.from ?? '')) || !nodeIds.has(String(edge?.to ?? '')));
                if (brokenEdges.length > 0) {
                    push(index, step, 'warning', 'broken-edge', `${brokenEdges.length} bağlantı tanımsız düğüme işaret ediyor.`);
                }
                if (nodes.length > 0 && edges.length === 0) {
                    push(index, step, 'info', 'no-edges', 'Haritada bağlantı (edge) yok.');
                }
                break;
            }

            case 'categoryTable': {
                const categories = asArray(step.categories);
                if (categories.length < 2) {
                    push(index, step, 'warning', 'few-categories', `Yalnızca ${categories.length} kategori var; en az 2 önerilir.`);
                }
                const emptyCategories = categories.filter(category => asArray(category?.items).length === 0).length;
                if (emptyCategories > 0) {
                    push(index, step, 'warning', 'empty-category', `${emptyCategories} kategoride madde yok.`);
                }
                break;
            }

            case 'categorySort': {
                const categories = asArray(step.categories);
                const items = asArray(step.items);
                if (categories.length < 2) {
                    push(index, step, 'warning', 'few-categories', `Yalnızca ${categories.length} kategori var.`);
                }
                if (items.length < 2) {
                    push(index, step, 'error', 'few-items', `Yalnızca ${items.length} madde var; sınıflandırma için en az 2 gerekli.`);
                }
                const categoryIds = new Set(categories.map(category => String(category?.id ?? '')));
                const categoryNames = new Set(categories.map(category => normalize(category?.name)));
                const unknown = items.filter(item => {
                    const target = String(item?.categoryId ?? '');
                    return !categoryIds.has(target) && !categoryNames.has(normalize(target));
                }).length;
                if (unknown > 0) {
                    push(index, step, 'warning', 'unknown-category', `${unknown} maddenin kategorisi tanımlı değil.`);
                }
                break;
            }

            case 'clozeParagraph': {
                const paragraph = String(step.paragraphWithBlanks ?? '');
                const blanks = asArray(step.blanks);
                if (!paragraph.trim()) {
                    push(index, step, 'error', 'empty-paragraph', 'Paragraf boş.');
                }
                if (blanks.length === 0) {
                    push(index, step, 'error', 'no-blanks', 'Paragrafta boşluk tanımı yok.');
                } else {
                    const missingPlaceholders = blanks.filter(blank => {
                        const id = String(blank?.id ?? '');
                        return id && !paragraph.includes(`[${id}]`);
                    }).length;
                    if (missingPlaceholders > 0) {
                        push(index, step, 'warning', 'missing-placeholder', `${missingPlaceholders} boşluğun yer tutucusu ([id]) paragrafta yok.`);
                    }
                    const emptyWords = blanks.filter(blank => !asText(blank?.targetWord)).length;
                    if (emptyWords > 0) {
                        push(index, step, 'warning', 'empty-blank', `${emptyWords} boşlukta hedef kelime yok.`);
                    }
                }
                break;
            }

            case 'openEndedQuestions': {
                const questions = asArray(step.questions);
                if (questions.length === 0) {
                    push(index, step, 'error', 'empty-questions', 'Açık uçlu soru listesi boş.');
                }
                const empty = questions.filter(item => !asText(item?.question)).length;
                if (empty > 0) {
                    push(index, step, 'warning', 'empty-question', `${empty} soru metni boş.`);
                }
                const missingModel = questions.filter(item => !asText(item?.modelAnswer)).length;
                if (missingModel > 0) {
                    push(index, step, 'info', 'missing-model-answer', `${missingModel} soruda model cevap yok.`);
                }
                break;
            }

            case 'processFlow': {
                const flowSteps = asArray(step.steps);
                if (flowSteps.length < 2) {
                    push(index, step, 'warning', 'few-flow-steps', `Yalnızca ${flowSteps.length} süreç adımı var.`);
                }
                const empty = flowSteps.filter(item => !asText(item?.title) || !asText(item?.description)).length;
                if (empty > 0) {
                    push(index, step, 'warning', 'empty-flow-step', `${empty} süreç adımında başlık/açıklama eksik.`);
                }
                break;
            }

            case 'conceptMatrix': {
                const quadrants = asArray(step.quadrants);
                if (quadrants.length < 2) {
                    push(index, step, 'warning', 'few-quadrants', `Yalnızca ${quadrants.length} bölüm var.`);
                }
                const empty = quadrants.filter(item => !asText(item?.label) || !asText(item?.content)).length;
                if (empty > 0) {
                    push(index, step, 'warning', 'empty-quadrant', `${empty} bölümde etiket/içerik eksik.`);
                }
                break;
            }

            case 'visual': {
                if (!asText(step.imageUrl)) {
                    push(index, step, 'error', 'missing-image', 'Görsel adresi boş.');
                }
                if (!asText(step.prompt) && !asText(step.caption)) {
                    push(index, step, 'info', 'missing-caption', 'Görsel için yönlendirme/açıklama yok.', 'Öğrenciye "ne bakmalı?" sorusu ekle.');
                }
                break;
            }

            case 'video': {
                if (!asText(step.url)) {
                    push(index, step, 'error', 'missing-video-url', 'Video adresi boş.');
                }
                if (!asText(step.description)) {
                    push(index, step, 'info', 'missing-description', 'Video açıklaması/izleme sorusu yok.');
                }
                break;
            }

            case 'htmlSlide': {
                const html = String(step.htmlContent ?? '');
                if (!html.trim()) {
                    push(index, step, 'error', 'empty-html', 'İnteraktif sunum içeriği boş.');
                } else {
                    if (html.length > 45000) {
                        push(index, step, 'warning', 'large-html', `İnteraktif sunum çok büyük (${Math.round(html.length / 1024)} KB).`, 'Büyük HTML dosyaları tahtada yavaş açılabilir; parçalara bölmeyi düşün.');
                    }
                    if (/<iframe/i.test(html)) {
                        push(index, step, 'info', 'embedded-iframe', 'İçerik gömülü çerçeve (iframe) kullanıyor.', 'Dış bağlantı yoksa/engelliyse slayt açılmaz; yerleşik adım tipine çevirmeyi düşün.');
                    }
                    if (hasOddDoubleQuotes(html)) {
                        push(index, step, 'warning', 'broken-quotes', 'İnteraktif sunumda kapanmayan tırnak (") olabilir.', 'HTML içindeki tırnak işaretlerini kontrol et.');
                    }
                    const unbalancedSlide = findUnbalancedTags(html);
                    if (unbalancedSlide.length > 0) {
                        push(index, step, 'warning', 'broken-html', `HTML etiketleri dengesiz: ${unbalancedSlide.join(', ')}.`, 'Kapanmayan etiketler slaytın görünümünü bozabilir.');
                    }
                }
                break;
            }

            case 'pdfSlide': {
                if (!asText(step.pdfUrl)) {
                    push(index, step, 'error', 'missing-pdf', 'PDF adresi boş.');
                }
                if (step.isPublished === false) {
                    push(index, step, 'info', 'unpublished-pdf', 'PDF adımı yayınlanmamış.');
                }
                break;
            }

            case 'iframe': {
                if (!asText(step.url)) {
                    push(index, step, 'error', 'missing-url', 'Gömülü sayfa adresi boş.');
                }
                break;
            }

            case 'activityLink': {
                if (!asText(step.activityType)) {
                    push(index, step, 'error', 'missing-activity-type', 'Etkinlik türü tanımlı değil.');
                }
                if (!asText(step.courseId) || !asText(step.unitId) || !asText(step.topicId)) {
                    push(index, step, 'warning', 'missing-context', 'Etkinlik için ders/ünite/konu bağlantısı eksik.');
                }
                break;
            }

            case 'miniGame': {
                const questions = asArray(step.questions);
                if (questions.length < 3) {
                    push(index, step, 'warning', 'few-questions', `Yalnızca ${questions.length} soru var; en az 3 önerilir.`);
                }
                const invalidIndex = questions.filter(item => {
                    const indexValue = Number(item?.correctAnswerIndex);
                    return !Number.isInteger(indexValue) || indexValue < 0 || indexValue >= asArray(item?.options).length;
                }).length;
                if (invalidIndex > 0) {
                    push(index, step, 'error', 'invalid-answer-index', `${invalidIndex} soruda doğru cevap indeksi geçersiz.`);
                }
                break;
            }

            case 'unknown':
            default:
                break;
        }
    });

    // ---- Adımlar arası tekrar eden başlıklar ----
    titleUsage.forEach(entry => {
        if (entry.count < 2) return;
        const normalized = normalize(entry.raw);
        if (DEFAULT_TITLES.has(normalized)) return;
        issues.push({
            stepIndex: entry.indexes[0],
            stepType: 'title',
            stepTitle: entry.raw,
            severity: 'info',
            code: 'duplicate-title',
            message: `"${entry.raw}" başlığı ${entry.count} adımda kullanılıyor.`,
            hint: 'Slayt çekmecesinde ayırt edilebilmesi için başlıkları özelleştir.',
        });
    });

    // ---- Sıralama: önce adım, sonra önem ----
    const severityWeight: Record<StepIssueSeverity, number> = { error: 0, warning: 1, info: 2 };
    issues.sort((a, b) => a.stepIndex - b.stepIndex || severityWeight[a.severity] - severityWeight[b.severity]);

    const errorCount = issues.filter(issue => issue.severity === 'error').length;
    const warningCount = issues.filter(issue => issue.severity === 'warning').length;
    const infoCount = issues.filter(issue => issue.severity === 'info').length;
    const score = Math.max(0, Math.min(100, Math.round(100 - errorCount * 10 - warningCount * 3)));

    return {
        totalSteps: list.length,
        publishedSteps: Math.max(0, list.length - hiddenSteps),
        hiddenSteps,
        estimatedMinutes: Math.round(estimatedMinutes),
        issues,
        errorCount,
        warningCount,
        infoCount,
        score,
        externalLinks: Array.from(externalLinks),
        typeCounts,
    };
}

/** Tek adım için hızlı doğrulama (editörde alan bazlı göstermek için). */
export function validateSingleStep(step: LessonStep | null | undefined, index = 0): StepIssue[] {
    return validateLessonSteps(step ? [step] : []).issues.map(issue => ({ ...issue, stepIndex: index }));
}
