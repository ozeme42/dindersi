'use server';

import fs from 'fs/promises';
import path from 'path';
import { getAdminDb } from '@/lib/firebase-admin';
import { requireTeacher, sanitizePathSegment } from '@/lib/server-auth';
import { syncCurriculumManifest } from '@/app/teacher/content-creation/actions';
import { resolveActiveGeminiConfig } from '@/ai/ai-config-service';
import { runGeminiWithFallback } from '@/ai/gemini-fallback-runner';
import { invalidateAllCurriculumCaches } from '@/lib/cache-invalidation';
import { recordCurriculumUpdate, ensureContainerCurriculumFresh } from '@/lib/live-curriculum-sync';
import { formatNotebookSheetHtml } from '@/lib/notebook-sheet-template';
import {
    countStructuredSummaryWords,
    parseStructuredSummary,
    serializeStructuredSummaryToHtml,
    toYazilacaklarData,
} from '@/lib/structured-summary';
import {
    buildRefineStructuredSummaryPrompt,
    buildRepairStructuredSummaryPrompt,
} from '@/ai/flows/structured-summary-prompt';
import {
    createSyntheticIssue,
    evaluateAndRepairStructuredSummary,
    generateStructuredSummaryWithQuality,
} from '@/ai/structured-summary-generator';
import {
    toOzetQualitySummary,
    validateStructuredSummaryStandard,
    type OzetQualitySummary,
} from '@/lib/structured-summary-standard';

export interface OzetItem {
    id: string;
    targetId: string;
    courseId: string;
    unitId: string;
    topicId?: string | null;
    type: 'unit' | 'topic';
    title: string;
    htmlContent: string;
    sourceText?: string;
    sourceWordCount: number;
    className: string;
    grade: string;
    unitTitle: string;
    courseTitle: string;
    wordCount: number;
    charCount: number;
    hasOzet: boolean;
    topicsCountInUnit?: number;
    topicsWithSourceCountInUnit?: number;
}

const OZETLER_DIR = path.join(process.cwd(), 'public', 'curriculum', 'ozetler');
const YAZILACAKLAR_DIR = path.join(process.cwd(), 'public', 'curriculum', 'yazilacaklar');
const MANIFEST_PATH = path.join(process.cwd(), 'public', 'curriculum', 'manifest.json');
const SOURCE_TEXTS_PATH = path.join(process.cwd(), 'public', 'curriculum', 'source-texts.json');

const formatCourseTitle = (title: string): string => {
    if (!title) return '';
    const cleanTitle = title.trim();
    const lower = cleanTitle.toLocaleLowerCase('tr');

    // Sonda veya metin içinde 1 veya 2 (veya Roma rakamı I, II) sayı eki varsa tespit et
    let suffix = '';
    const numMatch = cleanTitle.match(/(?:[\s\-\(\_]+)(1|2|I{1,2})[\)]?$/i) || cleanTitle.match(/\b(1|2)\b/);
    if (numMatch) {
        const val = numMatch[1].toUpperCase();
        suffix = ` ${val === 'I' ? '1' : (val === 'II' ? '2' : val)}`;
    }

    if (lower.includes('temel dini') || lower === 'tdb' || lower.startsWith('tdb') || lower.includes('temel dinî')) {
        return `Temel Dini Bilgiler${suffix}`;
    }
    if (lower === 'dkab' || lower.includes('dkab') || lower === 'din' || lower.includes('din kültürü')) {
        return `Din Kültürü ve Ahlak Bilgisi${suffix}`;
    }
    if (lower === 'siyer' || lower.includes('siyer') || lower.includes('peygamber')) {
        return `Peygamberimizin Hayatı${suffix}`;
    }
    if (lower.includes('kuran') || lower.includes('kur’an') || lower.includes('kur-an')) {
        return `Kur'an-ı Kerim${suffix}`;
    }
    return cleanTitle;
};

function getHtmlWordCount(html: string): number {
    if (!html) return 0;
    const cleanText = html.replace(/<[^>]*>/g, ' ').replace(/&[a-z]+;/gi, ' ').trim();
    return cleanText ? cleanText.split(/\s+/).filter(Boolean).length : 0;
}

function getTextWordCount(text: string): number {
    if (!text) return 0;
    return text.trim().split(/\s+/).filter(Boolean).length;
}

/**
 * Loads all unit and topic summaries with their associated textbook source texts.
 */
export async function loadAllOzetlerData(): Promise<{ success: boolean; items: OzetItem[]; error?: string }> {
    try {
        await requireTeacher();
        await ensureContainerCurriculumFresh();
        await fs.mkdir(OZETLER_DIR, { recursive: true }).catch(() => {});

        // 1. Manifest
        let manifest: any = { classGroups: [] };
        try {
            const manifestRaw = await fs.readFile(MANIFEST_PATH, 'utf-8');
            manifest = JSON.parse(manifestRaw);
        } catch (e) {
            console.warn('Manifest read error in loadAllOzetlerData:', e);
        }

        // 2. Local Source Texts (public/curriculum/source-texts.json)
        let sourceTextsMap: { topics: Record<string, string>; units: Record<string, string> } = { topics: {}, units: {} };
        try {
            const sourceRaw = await fs.readFile(SOURCE_TEXTS_PATH, 'utf-8');
            sourceTextsMap = JSON.parse(sourceRaw);
        } catch (e) {
            console.warn('source-texts.json read warning:', e);
        }

        // 3. Available HTML files in public/curriculum/ozetler
        let existingFiles: Set<string> = new Set();
        try {
            const fileList = await fs.readdir(OZETLER_DIR);
            existingFiles = new Set(fileList.map(f => f.toLowerCase()));
        } catch (e) {
            console.warn('Error reading ozetler dir:', e);
        }

        const items: OzetItem[] = [];

        for (const cg of manifest.classGroups || []) {
            const grade = cg.name;
            const className = `${grade}. Sınıf`;

            for (const course of cg.courses || []) {
                const fullCourseTitle = formatCourseTitle(course.title);

                for (const unit of course.units || []) {
                    // Konu kaynak metinlerini topla (Ünite özeti sentezi için)
                    const unitTopics = unit.topics || [];
                    let topicsWithSourceCount = 0;
                    const compositeTopicTexts: string[] = [];

                    for (let idx = 0; idx < unitTopics.length; idx++) {
                        const t = unitTopics[idx];
                        const tSource = (sourceTextsMap.topics[t.id] || t.sourceText || '').trim();
                        if (tSource) {
                            topicsWithSourceCount++;
                            compositeTopicTexts.push(`=== ${idx + 1}. KONU: ${t.title} ===\n${tSource}`);
                        }
                    }

                    const unitDirectSource = (sourceTextsMap.units[unit.id] || unit.sourceText || '').trim();
                    const combinedUnitSourceText = unitDirectSource 
                        ? (unitDirectSource + (compositeTopicTexts.length > 0 ? '\n\n' + compositeTopicTexts.join('\n\n') : ''))
                        : compositeTopicTexts.join('\n\n');

                    // 1. ÜNİTE ÖZETİ (Unit Summary)
                    const unitFile = `${unit.id}.html`.toLowerCase();
                    let unitHtml = '';
                    if (existingFiles.has(unitFile)) {
                        try {
                            unitHtml = await fs.readFile(path.join(OZETLER_DIR, `${unit.id}.html`), 'utf-8');
                        } catch (err) {
                            console.warn(`Error reading unit summary file ${unit.id}:`, err);
                        }
                    }

                    const unitTrimmed = (unitHtml || '').trim();
                    const unitStructured = parseStructuredSummary(unitTrimmed);
                    const unitWordCount = unitStructured
                        ? countStructuredSummaryWords(unitStructured)
                        : getHtmlWordCount(unitTrimmed);

                    items.push({
                        id: `unit_${unit.id}`,
                        targetId: unit.id,
                        courseId: course.id,
                        unitId: unit.id,
                        topicId: null,
                        type: 'unit',
                        title: `${unit.title} (Ünite Özeti)`,
                        htmlContent: unitTrimmed,
                        sourceText: combinedUnitSourceText,
                        sourceWordCount: getTextWordCount(combinedUnitSourceText),
                        className,
                        grade,
                        unitTitle: unit.title,
                        courseTitle: fullCourseTitle,
                        wordCount: unitWordCount,
                        charCount: unitTrimmed.length,
                        hasOzet: unitWordCount > 0 || !!unit.hasUnitOzet,
                        topicsCountInUnit: unitTopics.length,
                        topicsWithSourceCountInUnit: topicsWithSourceCount
                    });

                    // 2. KONU ÖZETLERİ (Topic Summaries)
                    for (const topic of unitTopics) {
                        const topicFile = `${topic.id}.html`.toLowerCase();
                        let topicHtml = '';
                        if (existingFiles.has(topicFile)) {
                            try {
                                topicHtml = await fs.readFile(path.join(OZETLER_DIR, `${topic.id}.html`), 'utf-8');
                            } catch (err) {
                                console.warn(`Error reading topic summary file ${topic.id}:`, err);
                            }
                        }

                        const topicTrimmed = (topicHtml || '').trim();
                        const topicStructured = parseStructuredSummary(topicTrimmed);
                        const topicWordCount = topicStructured
                            ? countStructuredSummaryWords(topicStructured)
                            : getHtmlWordCount(topicTrimmed);
                        const topicSource = (sourceTextsMap.topics[topic.id] || topic.sourceText || '').trim();

                        items.push({
                            id: `topic_${topic.id}`,
                            targetId: topic.id,
                            courseId: course.id,
                            unitId: unit.id,
                            topicId: topic.id,
                            type: 'topic',
                            title: topic.title,
                            htmlContent: topicTrimmed,
                            sourceText: topicSource,
                            sourceWordCount: getTextWordCount(topicSource),
                            className,
                            grade,
                            unitTitle: unit.title,
                            courseTitle: fullCourseTitle,
                            wordCount: topicWordCount,
                            charCount: topicTrimmed.length,
                            hasOzet: topicWordCount > 0 || !!topic.hasOzetContent
                        });
                    }
                }
            }
        }

        return { success: true, items };
    } catch (error: any) {
        console.error('Error in loadAllOzetlerData:', error);
        return { success: false, items: [], error: error.message || 'Özet verileri yüklenirken bir hata oluştu.' };
    }
}

/**
 * Saves a unit summary or topic summary.
 */
export async function saveOzetContent(
    courseId: string,
    unitId: string,
    topicId: string | null | undefined,
    htmlContent: string
): Promise<{ success: boolean; wordCount: number; error?: string }> {
    if (!courseId || !unitId) {
        return { success: false, wordCount: 0, error: "Ders veya ünite ID'si eksik." };
    }

    const targetId = sanitizePathSegment(topicId || unitId);
    const isTopic = !!topicId;
    const rawTrimmed = (htmlContent || '').trim();
    const structured = parseStructuredSummary(rawTrimmed);
    const trimmedHtml = structured ? serializeStructuredSummaryToHtml(structured) : rawTrimmed;
    const wordCount = structured ? countStructuredSummaryWords(structured) : getHtmlWordCount(trimmedHtml);

    try {
        await requireTeacher();
        await fs.mkdir(OZETLER_DIR, { recursive: true }).catch(() => {});

        // 1. Yerel HTML dosyasına kaydet veya boşsa temizle (v2 ise gömülü JSON + A4 yazdırılabilir HTML)
        const targetHtmlPath = path.join(OZETLER_DIR, `${targetId}.html`);
        const targetJsonPath = path.join(OZETLER_DIR, `${targetId}.json`);
        if (trimmedHtml) {
            await fs.writeFile(targetHtmlPath, trimmedHtml, 'utf-8').catch(() => {});
            try {
                await fs.writeFile(targetJsonPath, JSON.stringify(
                    structured
                        ? {
                            version: 2,
                            summary: structured,
                            htmlContent: trimmedHtml,
                            updatedAt: new Date().toISOString()
                        }
                        : {
                            htmlContent: trimmedHtml,
                            updatedAt: new Date().toISOString()
                        },
                    null,
                    2
                ), 'utf-8');
            } catch {}
        } else {
            await fs.unlink(targetHtmlPath).catch(() => {});
            await fs.unlink(targetJsonPath).catch(() => {});
        }

        // v2 Konu Özetinde kavramlar ve defter notlarını yazilacaklar/{id}.json ile senkronize et
        const syncedYazilacaklar = structured && isTopic && (structured.concepts.length > 0 || structured.notebookNotes.length > 0)
            ? toYazilacaklarData(structured)
            : null;
        let syncedNotesForFirestore: string[] | null = null;
        let syncedConceptsForFirestore: Array<{ concept: string; definition: string }> | null = null;

        if (syncedYazilacaklar) {
            try {
                await fs.mkdir(YAZILACAKLAR_DIR, { recursive: true }).catch(() => {});
                const yazilacaklarPath = path.join(YAZILACAKLAR_DIR, `${targetId}.json`);
                let existingYazilacaklar: any = {};
                try {
                    const prevRaw = await fs.readFile(yazilacaklarPath, 'utf-8');
                    existingYazilacaklar = JSON.parse(prevRaw);
                } catch {}

                const nextNotes = syncedYazilacaklar.notes.length > 0
                    ? syncedYazilacaklar.notes
                    : (Array.isArray(existingYazilacaklar.notes) ? existingYazilacaklar.notes : []);
                const nextConcepts = syncedYazilacaklar.conceptDefinitions.length > 0
                    ? syncedYazilacaklar.conceptDefinitions
                    : (Array.isArray(existingYazilacaklar.conceptDefinitions) ? existingYazilacaklar.conceptDefinitions : []);

                syncedNotesForFirestore = nextNotes;
                syncedConceptsForFirestore = nextConcepts;

                await fs.writeFile(yazilacaklarPath, JSON.stringify({
                    ...existingYazilacaklar,
                    notes: nextNotes,
                    conceptDefinitions: nextConcepts,
                    updatedAt: new Date().toISOString()
                }, null, 2), 'utf-8').catch(() => {});
            } catch (ySyncErr) {
                console.warn('Yazilacaklar auto-sync warning:', ySyncErr);
            }
        }

        // 2. Firestore veritabanına kaydet
        const db = getAdminDb();
        if (isTopic) {
            const topicRef = db.collection('courses')
                .doc(courseId)
                .collection('units')
                .doc(unitId)
                .collection('topics')
                .doc(targetId);

            const topicPayload: Record<string, any> = {
                htmlContent: trimmedHtml,
                hasOzetContent: trimmedHtml.length > 0,
                summaryVersion: structured ? 2 : 1,
                updatedAt: new Date()
            };
            if (syncedNotesForFirestore && syncedNotesForFirestore.length > 0) {
                const existingSnap = await topicRef.get();
                const existingConceptDefs = existingSnap.data()?.writingContent?.conceptDefinitions;
                topicPayload.writingContent = {
                    notes: syncedNotesForFirestore,
                    conceptDefinitions:
                        syncedConceptsForFirestore && syncedConceptsForFirestore.length > 0
                            ? syncedConceptsForFirestore
                            : (Array.isArray(existingConceptDefs) ? existingConceptDefs : []),
                };
            }
            await topicRef.set(topicPayload, { merge: true });
        } else {
            await db.collection('courses')
                .doc(courseId)
                .collection('units')
                .doc(unitId)
                .set({
                    htmlContent: trimmedHtml,
                    hasUnitOzet: trimmedHtml.length > 0,
                    summaryVersion: structured ? 2 : 1,
                    updatedAt: new Date()
                }, { merge: true });
        }

        // 3. Manifest dosyasında bayrağı güncelle
        try {
            const manifestRaw = await fs.readFile(MANIFEST_PATH, 'utf-8');
            const manifest = JSON.parse(manifestRaw);
            let updated = false;

            for (const cg of manifest.classGroups || []) {
                const c = (cg.courses || []).find((x: any) => x.id === courseId);
                if (c) {
                    const u = (c.units || []).find((x: any) => x.id === unitId);
                    if (u) {
                        if (isTopic) {
                            const t = (u.topics || []).find((x: any) => x.id === topicId);
                            if (t) {
                                t.hasOzetContent = trimmedHtml.length > 0;
                                updated = true;
                            }
                        } else {
                            u.hasUnitOzet = trimmedHtml.length > 0;
                            updated = true;
                        }
                    }
                }
                if (updated) break;
            }

            if (updated) {
                await fs.writeFile(MANIFEST_PATH, JSON.stringify(manifest, null, 2), 'utf-8');
            }
        } catch (mErr) {
            console.warn('Manifest local update warning:', mErr);
        }

        await syncCurriculumManifest({ skipRecord: true }).catch(() => {});
        await recordCurriculumUpdate({
            ozetler: [targetId],
            ...(syncedYazilacaklar ? { yazilacaklar: [targetId] } : {}),
            manifest: true,
        });
        await invalidateAllCurriculumCaches();

        return { success: true, wordCount };
    } catch (error: any) {
        console.error('Error saving ozet content:', error);
        return { success: false, wordCount: 0, error: error.message || 'Özet kaydedilirken bir hata oluştu.' };
    }
}

/**
 * Clears / deletes a summary.
 */
export async function clearOzetContent(
    courseId: string,
    unitId: string,
    topicId: string | null | undefined
): Promise<{ success: boolean; error?: string }> {
    return saveOzetContent(courseId, unitId, topicId, '');
}

// ══════════════════════════════════════════════════════════════════════
// NOTEBOOK-SHEET DERS NOTU ÜRETİMİ
// ══════════════════════════════════════════════════════════════════════

/**
 * AI Summary Generator (Strictly derived from Textbook Source Text in Notebook-Sheet style).
 */
export async function generateOzetWithAi(params: {
    title: string;
    type: 'unit' | 'topic';
    sourceText?: string;
    grade?: string;
    courseTitle?: string;
    unitTitle?: string;
    topicTitles?: string[];
    apiKey?: string;
    modelName?: string;
}): Promise<{ success: boolean; htmlContent?: string; error?: string; quality?: OzetQualitySummary }> {
    const { title, type, sourceText, grade, courseTitle, unitTitle, topicTitles, apiKey: customKey, modelName: customModel } = params;

    try {
        await requireTeacher();
        const resolved = await resolveActiveGeminiConfig({ apiKey: customKey, modelName: customModel });
        const cleanKey = (resolved.apiKey || '').trim().replace(/^["']|["']$/g, '');
        const modelName = resolved.modelName || 'gemini-3.6-flash';
        if (!cleanKey) {
            return {
                success: false,
                error: 'Gemini API anahtarı sistemde tanımlı değil. Lütfen Ayarlar sayfasından veya üst menüden Google AI Studio API anahtarınızı giriniz.'
            };
        }

        const isUnit = type === 'unit';
        const displayTitle = (isUnit ? (unitTitle || title) : title).toUpperCase();

        const generated = await generateStructuredSummaryWithQuality({
            apiKey: cleanKey,
            modelName,
            promptParams: {
                title,
                type,
                sourceText,
                grade,
                courseTitle,
                unitTitle,
                topicTitles,
            },
        });

        const formattedHtml = generated.summary
            ? serializeStructuredSummaryToHtml(generated.summary)
            : formatNotebookSheetHtml(generated.rawText, {
                title: isUnit ? (unitTitle || title) : title,
                grade,
                courseTitle
            });

        return {
            success: true,
            htmlContent: formattedHtml,
            quality: generated.quality ? toOzetQualitySummary(generated.quality) : undefined,
        };
    } catch (err: any) {
        console.error('Error generating summary with AI:', err);
        return { success: false, error: err.message || 'Yapay zeka ile özet üretilirken bir hata oluştu.' };
    }
}

/**
 * AI Summary Refiner / Editor.
 * Modifies a StructuredSummaryV2 (or legacy HTML) based on the teacher's instructions.
 */
export async function refineOzetWithAi(params: {
    currentHtml: string;
    instruction: string;
    title: string;
    type?: 'unit' | 'topic';
    grade?: string;
    courseTitle?: string;
    sourceText?: string;
    apiKey?: string;
    modelName?: string;
}): Promise<{ success: boolean; htmlContent?: string; error?: string; quality?: OzetQualitySummary }> {
    const { currentHtml, instruction, title, type, grade, courseTitle, sourceText, apiKey: customKey, modelName: customModel } = params;

    if (!currentHtml || !currentHtml.trim()) {
        return { success: false, error: 'Düzeltilecek mevcut özet içeriği bulunamadı.' };
    }
    if (!instruction || !instruction.trim()) {
        return { success: false, error: 'Lütfen yapay zekaya bir düzeltme talimatı verin.' };
    }

    try {
        await requireTeacher();
        const resolved = await resolveActiveGeminiConfig({ apiKey: customKey, modelName: customModel });
        const cleanKey = (resolved.apiKey || '').trim().replace(/^["']|["']$/g, '');
        const modelName = resolved.modelName || 'gemini-3.6-flash';

        if (!cleanKey) {
            return {
                success: false,
                error: 'Gemini API anahtarı sistemde tanımlı değil. Lütfen API anahtarınızı giriniz.'
            };
        }

        const existingStructured = parseStructuredSummary(currentHtml);

        if (existingStructured) {
            const effectiveType: 'topic' | 'unit' =
                existingStructured.type === 'unit' || type === 'unit' ? 'unit' : 'topic';
            const currentReport = validateStructuredSummaryStandard(existingStructured, {
                type: effectiveType,
                grade,
            });
            const structuredPrompt = buildRefineStructuredSummaryPrompt({
                currentSummary: existingStructured,
                instruction,
                sourceText,
                issues: currentReport.errorCount > 0 ? currentReport.issues : undefined,
            });
            const refinedRaw = await runGeminiWithFallback({
                apiKey: cleanKey,
                primaryModel: modelName,
                prompt: structuredPrompt,
                generationConfig: {
                    responseMimeType: 'application/json',
                    temperature: 0.3,
                },
            });
            let parsedRefined = parseStructuredSummary(refinedRaw);

            if (!parsedRefined) {
                // JSON recovery: ask the repair prompt to apply the same teacher instruction cleanly.
                try {
                    const recoveryRaw = await runGeminiWithFallback({
                        apiKey: cleanKey,
                        primaryModel: modelName,
                        prompt: buildRepairStructuredSummaryPrompt({
                            summary: existingStructured,
                            issues: [
                                createSyntheticIssue(
                                    'INVALID_REFINE_JSON',
                                    'summary',
                                    'Önceki düzenleme yanıtı geçerli JSON değildi. Öğretmen talimatını mevcut özete uygulayarak geçerli JSON döndür.'
                                ),
                            ],
                            type: effectiveType,
                            grade,
                            courseTitle,
                            sourceText,
                            instruction,
                        }),
                        generationConfig: {
                            responseMimeType: 'application/json',
                            temperature: 0.25,
                        },
                    });
                    parsedRefined = parseStructuredSummary(recoveryRaw);
                } catch (recoveryErr: any) {
                    console.warn('Structured refine recovery warning:', recoveryErr?.message || recoveryErr);
                }
            }

            if (parsedRefined) {
                const evaluated = await evaluateAndRepairStructuredSummary({
                    apiKey: cleanKey,
                    modelName,
                    summary: parsedRefined,
                    type: effectiveType,
                    grade,
                    courseTitle,
                    sourceText,
                    instruction,
                });
                return {
                    success: true,
                    htmlContent: serializeStructuredSummaryToHtml(evaluated.summary),
                    quality: toOzetQualitySummary(evaluated.quality),
                };
            }
        }

        const displayGrade = grade ? `${grade}. Sınıf` : 'Ortaokul';
        const displayCourse = courseTitle || 'Din Kültürü ve Ahlak Bilgisi';

        const prompt = `Sen uzman bir pedagojik editör, MEB Din Kültürü yazarı ve HTML web geliştiricisisin.
Öğretmen, var olan "Sketchnote / Renkli Defter Notu" tarzındaki bir ders özetinde yapay zeka ile DÜZELTME / GELİŞTİRME yapmak istiyor.

HEDEF KONU: ${title}
SINIF: ${displayGrade} | DERS: ${displayCourse}

🔴 ÖĞRETMENİN DÜZELTME TALİMATI:
"""
${instruction.trim()}
"""

MEVCUT ÖZETİN HTML KODU:
"""
${currentHtml.trim()}
"""

${sourceText ? `DERS KİTABI KAYNAK METNİ (Bilgi doğruluğu için referans):
"""
${sourceText.slice(0, 8000)}
"""` : ''}

🔴 DÜZELTME VE UYGULAMA KURALLARI:
1. ÖĞRETMENİN İSTEĞİNİ EKSİKSİZ UYGULA:
   - İstenmeyen kısımları bozma, mevcut yapıyı ve zengin içeriği koru.
2. "SKETCHNOTE / RENKLİ DEFTER NOTU" TASARIM DİLİNİ VE CLASS'LARINI KORU.
3. ÇIKTI FORMATI:
   - SADECE tam, geçerli ve tek parça HTML kodunu ver (asla markdown backtick veya açıklama ekleme).`;

        const generatedRaw = await runGeminiWithFallback({
            apiKey: cleanKey,
            primaryModel: modelName,
            prompt
        });

        const formattedHtml = formatNotebookSheetHtml(generatedRaw, {
            title,
            grade,
            courseTitle
        });

        return { success: true, htmlContent: formattedHtml };
    } catch (err: any) {
        console.error('Error refining summary with AI:', err);
        return { success: false, error: err.message || 'Yapay zeka ile özet düzeltilirken bir hata oluştu.' };
    }
}

/**
 * Batch Generates Summaries for all topics in a unit from their source texts.
 */
export async function batchGenerateUnitTopicSummaries(
    courseId: string, 
    unitId: string,
    apiKey?: string,
    modelName?: string
): Promise<{ success: boolean; generatedCount: number; errors: string[] }> {
    try {
        await requireTeacher();
        const dataRes = await loadAllOzetlerData();
        if (!dataRes.success || !dataRes.items) {
            return { success: false, generatedCount: 0, errors: ['Veriler yüklenemedi.'] };
        }

        const unitTopics = dataRes.items.filter(i => 
            i.courseId === courseId && 
            i.unitId === unitId && 
            i.type === 'topic' &&
            i.sourceText && 
            i.sourceText.trim().length > 50
        );

        if (unitTopics.length === 0) {
            return { success: false, generatedCount: 0, errors: ['Bu ünitede kaynak metni olan konu bulunamadı.'] };
        }

        let count = 0;
        const errors: string[] = [];

        for (const topic of unitTopics) {
            try {
                const aiRes = await generateOzetWithAi({
                    title: topic.title,
                    type: 'topic',
                    sourceText: topic.sourceText,
                    grade: topic.grade,
                    courseTitle: topic.courseTitle,
                    unitTitle: topic.unitTitle,
                    apiKey,
                    modelName
                });

                if (aiRes.success && aiRes.htmlContent) {
                    await saveOzetContent(courseId, unitId, topic.topicId, aiRes.htmlContent);
                    count++;
                } else if (aiRes.error) {
                    errors.push(`${topic.title}: ${aiRes.error}`);
                }
            } catch (err: any) {
                errors.push(`${topic.title}: ${err.message}`);
            }
        }

        return { success: count > 0, generatedCount: count, errors };
    } catch (err: any) {
        return { success: false, generatedCount: 0, errors: [err.message] };
    }
}

/**
 * Saves source text for a topic or unit both to Firestore and to public/curriculum/source-texts.json.
 */
export async function saveItemSourceText(
    courseId: string,
    unitId: string,
    topicId: string | null | undefined,
    sourceText: string
): Promise<{ success: boolean; wordCount: number; error?: string }> {
    if (!courseId || !unitId) {
        return { success: false, wordCount: 0, error: "Eksik parametre: ders veya ünite ID'si bulunamadı." };
    }

    try {
        await requireTeacher();
        const db = getAdminDb();
        const trimmed = (sourceText || '').trim();
        const wordCount = getTextWordCount(trimmed);
        const isTopic = !!topicId;

        // 1. Firestore güncelle
        if (isTopic) {
            await db.collection('courses')
                .doc(courseId)
                .collection('units')
                .doc(unitId)
                .collection('topics')
                .doc(topicId!)
                .update({
                    sourceText: trimmed,
                    updatedAt: new Date()
                });
        } else {
            await db.collection('courses')
                .doc(courseId)
                .collection('units')
                .doc(unitId)
                .set({
                    sourceText: trimmed,
                    updatedAt: new Date()
                }, { merge: true });
        }

        // 2. Yerel source-texts.json güncelle
        try {
            let data: { topics: Record<string, string>; units: Record<string, string> } = { topics: {}, units: {} };
            try {
                const raw = await fs.readFile(SOURCE_TEXTS_PATH, 'utf-8');
                data = JSON.parse(raw);
            } catch {}
            if (!data.topics) data.topics = {};
            if (!data.units) data.units = {};

            const targetKey = isTopic ? topicId! : unitId;
            const targetCategory = isTopic ? data.topics : data.units;

            if (trimmed) {
                targetCategory[targetKey] = trimmed;
            } else {
                delete targetCategory[targetKey];
            }

            await fs.writeFile(SOURCE_TEXTS_PATH, JSON.stringify(data, null, 2), 'utf-8');
        } catch (fErr) {
            console.warn('source-texts.json update warning:', fErr);
        }

        // 3. Manifest ve tüm önbelleklerin anlık senkronizasyonu
        await syncCurriculumManifest({ skipRecord: true }).catch(() => {});
        await recordCurriculumUpdate({ sourceTexts: true, manifest: true });
        await invalidateAllCurriculumCaches();

        return { success: true, wordCount };
    } catch (error: any) {
        console.error('Error saving item source text:', error);
        return { success: false, wordCount: 0, error: error.message || 'Kaynak metin kaydedilirken bir hata oluştu.' };
    }
}

import { cleanAndFormatSourceTextWithAi as cleanAndFormatAi } from '@/app/teacher/source-texts/actions';

export async function cleanAndFormatSourceTextWithAi(
    rawText: string, 
    topicTitle?: string,
    apiKey?: string,
    modelName?: string
) {
    return cleanAndFormatAi(rawText, topicTitle, apiKey, modelName);
}

export interface YaziliVaktiCardItem {
    term: string;
    desc: string;
    color?: string;
}

export interface YaziliVaktiNumberedItem {
    num: number;
    term: string;
    desc: string;
}

export interface YaziliVaktiTableRow {
    col1: string;
    col2: string;
    bg?: string;
}

export interface YaziliVaktiSheetData {
    gradeTag: string;          // "6. Sınıf\nDin Kültürü\nve Ahlak Bilgisi"
    unitTag: string;           // "1. ÜNİTE"
    brandTitle?: string;       // "DinDersi Atölyesi"
    topicTitle: string;        // "Peygamber ve İlahî Kitap İnancı"
    subTitle: string;          // "1. Dönem 1. Yazılıya Hazırlık Notları"

    // 1. Satır
    card1: {
        title: string;         // örn. "Peygamber Kimdir?"
        bullets: string[];     // 4 madde (pembe nokta)
    };
    card2: {
        title: string;         // örn. "Peygamberlerin Özellikleri"
        items: YaziliVaktiCardItem[]; // 5 kavram
    };

    // 2. Satır
    card3: {
        title: string;         // örn. "Peygamberlerin Görevleri"
        items: YaziliVaktiNumberedItem[]; // 6 numaralı madde (pembe rozetler ❶-❻)
    };
    card4: {
        title: string;         // örn. "Vahiy ve Vahyin Özellikleri"
        sub1Title: string;     // örn. "Vahiy Nedir?"
        sub1Text: string;      // örn. "Allah'ın seçtiği elçilere bildirdiği ilahi mesajdır."
        sub2Title: string;     // örn. "Vahyin Özellikleri"
        sub2Bullets: string[]; // 4 yeşil onaylı madde
    };

    // 3. Satır
    card5: {
        title: string;         // örn. "İlahî Kitaplar"
        bullets: string[];     // 2 yeşil onaylı madde
    };
    card6: {
        title: string;         // örn. "Dört Büyük İlahî Kitap"
        col1Header: string;    // örn. "İlahî Kitap" veya "Kavram"
        col2Header: string;    // örn. "Gönderildiği Peygamber" veya "Açıklama"
        rows: YaziliVaktiTableRow[]; // 4 satır
    };

    // 4. Satır (Unutma! Şeridi)
    unutmaBullets: string[];   // 2 altın sınav kuralı
    caption?: string;
}

/**
 * Belirli bir konuya / nota ÖZEL Instagram infografik post verisini (Yazılı Vakti 6 Kart + Tablo formatında) yapay zeka ile üretir.
 */
export async function generateInstagramPostWithAi(params: {
    title: string;
    htmlContent?: string;
    sourceText?: string;
    grade?: string;
    unitTitle?: string;
    courseTitle?: string;
    apiKey?: string;
    modelName?: string;
}): Promise<{ success: boolean; data?: YaziliVaktiSheetData; error?: string }> {
    const { title, htmlContent, sourceText, grade, unitTitle, courseTitle, apiKey: customKey, modelName: customModel } = params;

    try {
        await requireTeacher();
        const resolved = await resolveActiveGeminiConfig({ apiKey: customKey, modelName: customModel });
        const cleanKey = (resolved.apiKey || '').trim().replace(/^["']|["']$/g, '');
        const modelName = resolved.modelName || 'gemini-3.6-flash';

        if (!cleanKey) {
            return {
                success: false,
                error: 'Gemini API anahtarı tanımlı değil. Lütfen API anahtarınızı giriniz.'
            };
        }

        const displayGrade = grade ? `${grade}. Sınıf` : '6. Sınıf';
        const displayCourse = courseTitle || 'Din Kültürü ve Ahlak Bilgisi';
        const displayUnit = unitTitle ? unitTitle.replace(/^\d+[\.\-\s]+/, '') : title;

        // Metin içeriğini temizle
        let cleanContent = '';
        if (sourceText && sourceText.trim().length > 50) {
            cleanContent = sourceText.trim().slice(0, 4500);
        } else if (htmlContent && htmlContent.trim().length > 50) {
            cleanContent = htmlContent
                .replace(/<style[\s\S]*?<\/style>/gi, '')
                .replace(/<script[\s\S]*?<\/script>/gi, '')
                .replace(/<[^>]*>/g, ' ')
                .replace(/\s+/g, ' ')
                .trim()
                .slice(0, 4500);
        }

        const prompt = `Sen uzman bir MEB Din Kültürü başyazarı ve sosyal medya infografik tasarımcısısın.
Görevin, aşağıdaki konunun DERS KİTABI İÇERİĞİNE %100 SADIK, SADECE BU KONUYA ÖZEL, "DinDersi Atölyesi" Instagram infografik posteri için zengin ve eksiksiz veriyi oluşturmaktır.

🎯 HEDEF KONU: ${title}
📚 SINIF: ${displayGrade} | DERS: ${displayCourse}
📌 ÜNİTE: ${displayUnit}

DERS İÇERİĞİ / KAYNAK METİN:
"""
${cleanContent || `${displayGrade} ${displayCourse} müfredatındaki "${title}" kazanımlarını ve kilit kavramlarını temel al.`}
"""

📐 KURALLAR (KESİNLİKLE UYULACAK):
1. BAŞKA KONULARDAN ASLA VE ASLA BİLGİ KARIŞTIRMA! Sadece yukarıdaki "${title}" konusunun gerçek kavramları, kuralları, ayet/hadisleri ve bilgileri yer alacaktır.
2. CÜMLELERİN TAMAMI DİL BİLGİSİ VE ANLAM BAKIMINDAN %100 BİTMİŞ OLMALIDIR:
   - ASLA hiçbir cümleyi yarım bırakma veya '...' ile bitirme!
   - Her maddenin veya tanımın öznesi, yüklemi ve fiili tam olmalı, mutlaka nokta (.) ile bitmelidir.
   - Örn: "Varlıklar kendiliğinden veya tesadüfen meydana..." GİBİ KESİNLİKLE YARIM BIRAKMA! Doğrusu: "Varlıklar kendiliğinden veya tesadüfen meydana gelemez."
   - Tablodaki açıklamalar da tam ve bitmiş cümleler olmalıdır (Örn: "Yeryüzündeki tüm canlıların su ihtiyacını karşılar.").
3. DinDersi Atölyesi infografik formatı 6 kart + 1 tablo + 1 Unutma kutusundan oluşur:
   - "gradeTag": "${displayGrade}\\nDin Kültürü\\nve Ahlak Bilgisi"
   - "unitTag": "1. ÜNİTE" (veya ilgili ünite no)
   - "brandTitle": "DinDersi Atölyesi"
   - "topicTitle": "${title}"
   - "subTitle": "${displayGrade} 1. Dönem 1. Yazılıya Hazırlık Notları"
   - "card1": (Sol Üst) "${title} Nedir?" başlığı ve tam 4 adet kısa, vurucu madde (bullets).
   - "card2": (Sağ Üst) "${title} Kavramları" veya Özellikleri başlığı ve tam 5 adet kavram tanımı (term ve kısa desc).
   - "card3": (Sol Orta) "${title} Görevleri / İlkeleri / Şartları" başlığı ve tam 6 adet numaralı madde (num: 1..6, term ve desc).
   - "card4": (Sağ Orta) İki alt bölümlü kart:
     * sub1Title: "Kilit Soru / İlke Nedir?" ve sub1Text (tek cümlelik net tanım)
     * sub2Title: "Özellikleri / Faydaları" ve sub2Bullets (tam 4 adet yeşil onaylı kısa madde)
   - "card5": (Sol Alt) "${title} Esasları / Hükümleri" başlığı ve tam 2 adet net özet madde (bullets).
   - "card6": (Sağ Alt Tablo) 2 sütunlu eşleştirme / kavram tablosu:
     * col1Header: Sol sütun başlığı (örn: "Kavram" veya "Terim")
     * col2Header: Sağ sütun başlığı (örn: "Açıklaması" veya "Anlamı")
     * rows: Tam 4 satır (col1 ve col2)
   - "unutmaBullets": Bu konuda öğrencilerin en çok karıştırdığı 2 kritik altın sınav kuralı / püf noktası.
   - "caption": Bu post için hazır Instagram gönderi metni ve etiketler.

ÇIKTI FORMATI:
Sadece aşağıdaki JSON şemasına uyan saf JSON döndür (asla markdown backtick veya açıklama yazma):
{
  "gradeTag": "...",
  "unitTag": "...",
  "brandTitle": "DinDersi Atölyesi",
  "topicTitle": "...",
  "subTitle": "...",
  "card1": {
    "title": "...",
    "bullets": ["...", "...", "...", "..."]
  },
  "card2": {
    "title": "...",
    "items": [
      { "term": "...", "desc": "..." },
      { "term": "...", "desc": "..." },
      { "term": "...", "desc": "..." },
      { "term": "...", "desc": "..." },
      { "term": "...", "desc": "..." }
    ]
  },
  "card3": {
    "title": "...",
    "items": [
      { "num": 1, "term": "...", "desc": "..." },
      { "num": 2, "term": "...", "desc": "..." },
      { "num": 3, "term": "...", "desc": "..." },
      { "num": 4, "term": "...", "desc": "..." },
      { "num": 5, "term": "...", "desc": "..." },
      { "num": 6, "term": "...", "desc": "..." }
    ]
  },
  "card4": {
    "title": "...",
    "sub1Title": "...",
    "sub1Text": "...",
    "sub2Title": "...",
    "sub2Bullets": ["...", "...", "...", "..."]
  },
  "card5": {
    "title": "...",
    "bullets": ["...", "..."]
  },
  "card6": {
    "title": "...",
    "col1Header": "...",
    "col2Header": "...",
    "rows": [
      { "col1": "...", "col2": "..." },
      { "col1": "...", "col2": "..." },
      { "col1": "...", "col2": "..." },
      { "col1": "...", "col2": "..." }
    ]
  },
  "unutmaBullets": ["...", "..."],
  "caption": "..."
}`;

        const raw = await runGeminiWithFallback({
            apiKey: cleanKey,
            primaryModel: modelName,
            prompt
        });

        const jsonStr = raw
            .replace(/```json\s*/gi, '')
            .replace(/```\s*$/gi, '')
            .trim();

        const parsed = JSON.parse(jsonStr) as YaziliVaktiSheetData;
        return { success: true, data: parsed };
    } catch (err: any) {
        console.error('Error generating custom Instagram post with AI:', err);
        return { success: false, error: err.message || 'Instagram postu oluşturulurken bir hata oluştu.' };
    }
}

