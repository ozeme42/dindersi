import { runGeminiWithFallback } from '@/ai/gemini-fallback-runner';
import {
  buildRepairStructuredSummaryPrompt,
  buildStructuredSummaryPrompt,
} from '@/ai/flows/structured-summary-prompt';
import {
  parseStructuredSummary,
  type StructuredSummaryV2,
} from '@/lib/structured-summary';
import {
  shouldRepairSummary,
  STRUCTURED_SUMMARY_STANDARD_VERSION,
  validateStructuredSummaryStandard,
  type SummaryStandardIssue,
  type SummaryStandardReport,
} from '@/lib/structured-summary-standard';

export interface EvaluateAndRepairParams {
  apiKey: string;
  modelName: string;
  summary: StructuredSummaryV2;
  type: 'topic' | 'unit';
  grade?: string;
  courseTitle?: string;
  sourceText?: string;
  instruction?: string;
  temperature?: number;
  /** Disable the repair pass (used for lightweight flows). */
  skipRepair?: boolean;
}

export interface EvaluateAndRepairResult {
  summary: StructuredSummaryV2;
  quality: SummaryStandardReport;
  usedRepair: boolean;
  repairAttempts: number;
}

function withStandardVersion(summary: StructuredSummaryV2): StructuredSummaryV2 {
  return {
    ...summary,
    standardVersion: STRUCTURED_SUMMARY_STANDARD_VERSION,
  };
}

/**
 * Validates a structured summary and, only when needed, runs a single focused
 * repair pass with Gemini. The original high-quality content is preserved if
 * the repair output is not better.
 */
export async function evaluateAndRepairStructuredSummary(
  params: EvaluateAndRepairParams
): Promise<EvaluateAndRepairResult> {
  const {
    apiKey,
    modelName,
    type,
    grade,
    courseTitle,
    sourceText,
    instruction,
    temperature = 0.25,
    skipRepair = false,
  } = params;

  const initial = withStandardVersion(params.summary);
  let best = initial;
  let bestReport = validateStructuredSummaryStandard(initial, { type, grade });
  let repairAttempts = 0;

  if (!skipRepair && shouldRepairSummary(bestReport)) {
    repairAttempts++;
    try {
      const repairPrompt = buildRepairStructuredSummaryPrompt({
        summary: initial,
        issues: bestReport.issues,
        type,
        grade,
        courseTitle,
        sourceText,
        instruction,
      });
      const repairedRaw = await runGeminiWithFallback({
        apiKey,
        primaryModel: modelName,
        prompt: repairPrompt,
        generationConfig: {
          responseMimeType: 'application/json',
          temperature,
        },
      });
      const parsedRepaired = parseStructuredSummary(repairedRaw);
      if (parsedRepaired) {
        const candidate = withStandardVersion(parsedRepaired);
        const candidateReport = validateStructuredSummaryStandard(candidate, { type, grade });
        const isBetter =
          candidateReport.score > bestReport.score ||
          (candidateReport.score === bestReport.score &&
            candidateReport.errorCount <= bestReport.errorCount);
        if (isBetter) {
          best = candidate;
          bestReport = candidateReport;
        }
      }
    } catch (repairError: any) {
      console.warn('[StructuredSummary] Repair pass skipped:', repairError?.message || repairError);
    }
  }

  return {
    summary: best,
    quality: bestReport,
    usedRepair: repairAttempts > 0,
    repairAttempts,
  };
}

export interface GenerateStructuredSummaryParams {
  apiKey: string;
  modelName: string;
  promptParams: Parameters<typeof buildStructuredSummaryPrompt>[0];
  temperature?: number;
  skipRepair?: boolean;
}

export interface GenerateStructuredSummaryResult {
  summary: StructuredSummaryV2 | null;
  rawText: string;
  quality: SummaryStandardReport | null;
  usedRepair: boolean;
  repairAttempts: number;
}

/**
 * Generates a structured summary from textbook source text with JSON recovery
 * and the standard quality gate (validate → single repair pass if needed).
 */
export async function generateStructuredSummaryWithQuality(
  params: GenerateStructuredSummaryParams
): Promise<GenerateStructuredSummaryResult> {
  const { apiKey, modelName, promptParams, temperature = 0.35, skipRepair = false } = params;
  const basePrompt = buildStructuredSummaryPrompt(promptParams);

  let rawText = await runGeminiWithFallback({
    apiKey,
    primaryModel: modelName,
    prompt: basePrompt,
    generationConfig: {
      responseMimeType: 'application/json',
      temperature,
    },
  });

  let parsed = parseStructuredSummary(rawText);

  // JSON recovery: one strict retry only if the first response was not valid JSON.
  if (!parsed) {
    const recoveryPrompt = `${basePrompt}

ÖNEMLİ: Önceki yanıtın geçerli bir JSON olarak ayrıştırılamadı. Bu kez YALNIZCA yukarıdaki şemaya uygun, geçerli ve eksiksiz tek bir JSON nesnesi döndür. Markdown, backtick veya açıklama ekleme.`;
    rawText = await runGeminiWithFallback({
      apiKey,
      primaryModel: modelName,
      prompt: recoveryPrompt,
      generationConfig: {
        responseMimeType: 'application/json',
        temperature: 0.2,
      },
    });
    parsed = parseStructuredSummary(rawText);
  }

  if (!parsed) {
    return {
      summary: null,
      rawText,
      quality: null,
      usedRepair: false,
      repairAttempts: 0,
    };
  }

  const evaluated = await evaluateAndRepairStructuredSummary({
    apiKey,
    modelName,
    summary: parsed,
    type: promptParams.type,
    grade: promptParams.grade,
    courseTitle: promptParams.courseTitle,
    sourceText: promptParams.sourceText,
    temperature,
    skipRepair,
  });

  return {
    summary: evaluated.summary,
    rawText,
    quality: evaluated.quality,
    usedRepair: evaluated.usedRepair,
    repairAttempts: evaluated.repairAttempts,
  };
}

export function createSyntheticIssue(
  code: string,
  path: string,
  message: string
): SummaryStandardIssue {
  return { code, path, message, severity: 'error' };
}
