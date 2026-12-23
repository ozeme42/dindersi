'use server';

/**
 * @fileOverview A flow for generating structured topic/unit summaries in JSON (v2)
 * serialized cleanly into standalone A4 HTML with embedded structured JSON.
 */

import { resolveActiveGeminiConfig } from '@/ai/ai-config-service';
import { generateStructuredSummaryWithQuality } from '@/ai/structured-summary-generator';
import { formatNotebookSheetHtml } from '@/lib/notebook-sheet-template';
import {
  type StructuredSummaryV2,
  serializeStructuredSummaryToHtml,
} from '@/lib/structured-summary';
import type { OzetQualitySummary } from '@/lib/structured-summary-standard';
import { toOzetQualitySummary } from '@/lib/structured-summary-standard';

export interface GenerateInfographicInput {
  topicSummary: string;
  title?: string;
  grade?: string;
  courseTitle?: string;
  apiKey?: string;
  modelName?: string;
}

export interface GenerateInfographicOutput {
  htmlContent: string;
  structuredData?: StructuredSummaryV2;
  quality?: OzetQualitySummary;
}

export async function generateInfographic(
  input: GenerateInfographicInput
): Promise<GenerateInfographicOutput> {
  const resolved = await resolveActiveGeminiConfig({
    apiKey: input.apiKey,
    modelName: input.modelName,
  });

  if (!resolved.apiKey) {
    throw new Error(
      'Google Gemini API anahtarı bulunamadı. Lütfen sağ üstteki Ayarlar menüsünden Google Gemini API anahtarınızı ekleyin.'
    );
  }

  const generated = await generateStructuredSummaryWithQuality({
    apiKey: resolved.apiKey,
    modelName: resolved.modelName || 'gemini-3.6-flash',
    promptParams: {
      title: input.title || 'Konu Özeti',
      type: 'topic',
      sourceText: input.topicSummary,
      grade: input.grade,
      courseTitle: input.courseTitle,
    },
  });

  if (generated.summary) {
    return {
      htmlContent: serializeStructuredSummaryToHtml(generated.summary),
      structuredData: generated.summary,
      quality: generated.quality ? toOzetQualitySummary(generated.quality) : undefined,
    };
  }

  const htmlContent = formatNotebookSheetHtml(generated.rawText, {
    title: input.title || 'Konu Özeti',
    grade: input.grade,
    courseTitle: input.courseTitle,
  });
  return { htmlContent, quality: generated.quality ? toOzetQualitySummary(generated.quality) : undefined };
}
