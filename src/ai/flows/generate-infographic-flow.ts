'use server';

/**
 * @fileOverview A flow for generating structured topic/unit summaries in JSON (v2)
 * serialized cleanly into standalone A4 HTML with embedded structured JSON.
 */

import { resolveActiveGeminiConfig } from '@/ai/ai-config-service';
import { runGeminiWithFallback } from '@/ai/gemini-fallback-runner';
import { buildStructuredSummaryPrompt } from '@/ai/flows/structured-summary-prompt';
import { formatNotebookSheetHtml } from '@/lib/notebook-sheet-template';
import {
  type StructuredSummaryV2,
  parseStructuredSummary,
  serializeStructuredSummaryToHtml,
} from '@/lib/structured-summary';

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

  const prompt = buildStructuredSummaryPrompt({
    title: input.title || 'Konu Özeti',
    type: 'topic',
    sourceText: input.topicSummary,
    grade: input.grade,
    courseTitle: input.courseTitle,
  });

  const generatedRaw = await runGeminiWithFallback({
    apiKey: resolved.apiKey,
    primaryModel: resolved.modelName,
    prompt,
    generationConfig: {
      responseMimeType: 'application/json',
      temperature: 0.35,
    },
  });

  const parsed = parseStructuredSummary(generatedRaw);
  if (parsed) {
    return {
      htmlContent: serializeStructuredSummaryToHtml(parsed),
      structuredData: parsed,
    };
  }

  const htmlContent = formatNotebookSheetHtml(generatedRaw, {
    title: input.title || 'Konu Özeti',
    grade: input.grade,
    courseTitle: input.courseTitle,
  });
  return { htmlContent };
}
