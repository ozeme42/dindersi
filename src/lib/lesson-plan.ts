import type { LessonStep } from '@/lib/types';
import {
    formatLessonMinutes,
    getStepPlannedMinutes,
    getStepTypeLabel,
} from '@/lib/lesson-step-validation';

/**
 * Ders Planı: editördeki adımlardan öğretmenin ders öncesi hazırlığı için
 * zaman çizelgesi, süre dökümü ve öğretmen notlarını çıkarır.
 * Yalnızca öğretmen tarafında kullanılır; öğrenci ekranına veri sağlamaz.
 */

export type LessonPlanStep = {
    index: number;
    order: number;
    id?: string;
    type: string;
    typeLabel: string;
    title: string;
    minutes: number;
    isCustomDuration: boolean;
    startMinute: number;
    endMinute: number;
    isPublished: boolean;
    teacherNote: string;
    summary: string;
};

export type LessonPlan = {
    title: string;
    steps: LessonPlanStep[];
    totalSteps: number;
    publishedSteps: number;
    hiddenSteps: number;
    totalMinutes: number;
    customDurationSteps: number;
    estimatedOnlySteps: number;
    noteCount: number;
};

export type LessonPlanPrintMeta = {
    courseTitle?: string;
    unitTitle?: string;
    targetMinutes?: number;
    generatedAt?: Date;
};

const MAX_SUMMARY_LENGTH = 260;

const asText = (value: unknown): string => (typeof value === 'string' ? value : '');
const asArray = (value: unknown): any[] => (Array.isArray(value) ? value : []);

function normalizeText(value: string): string {
    return value.replace(/\s+/g, ' ').trim();
}

function decodeBasicEntities(value: string): string {
    return value
        .replace(/&nbsp;/gi, ' ')
        .replace(/&amp;/gi, '&')
        .replace(/&quot;/gi, '"')
        .replace(/&#39;|&apos;/gi, "'")
        .replace(/&lt;/gi, '<')
        .replace(/&gt;/gi, '>');
}

function stripHtml(value: unknown): string {
    const raw = asText(value);
    if (!raw) return '';
    const withoutBlocks = raw
        .replace(/<style[\s\S]*?<\/style>/gi, ' ')
        .replace(/<script[\s\S]*?<\/script>/gi, ' ')
        .replace(/<iframe[\s\S]*?<\/iframe>/gi, ' ')
        .replace(/<br\s*\/?>/gi, ' ')
        .replace(/<\/(p|li|div|h[1-6]|tr)>/gi, ' ');
    return normalizeText(decodeBasicEntities(withoutBlocks.replace(/<[^>]+>/g, ' ')));
}

function truncate(value: string, maxLength = MAX_SUMMARY_LENGTH): string {
    const text = normalizeText(value);
    if (text.length <= maxLength) return text;
    return `${text.slice(0, Math.max(0, maxLength - 1)).trimEnd()}…`;
}

function joinParts(parts: string[], separator = ' • '): string {
    return normalizeText(parts.filter(Boolean).join(separator));
}

/** Adımın türüne göre kısa, güvenli düz metin özeti üretir. */
export function getStepSummary(stepInput: unknown): string {
    if (!stepInput || typeof stepInput !== 'object') return '';
    const step = stepInput as any;
    const type = String(step.type || '');
    let summary = '';

    switch (type) {
        case 'content':
        case 'summaryOverview':
            summary = stripHtml(step.content ?? step.summary ?? step.description);
            break;
        case 'hookQuestion':
            summary = joinParts([asText(step.question), asText(step.thoughtStarter)], ' — ');
            break;
        case 'objectiveList':
            summary = joinParts(asArray(step.items).map(String));
            break;
        case 'conceptExplanation': {
            const isKeyConceptsOnly = typeof step.title === 'string'
                ? !/açıklama|tanım/i.test(step.title)
                : true;
            summary = joinParts(asArray(step.items).map((item: any) => {
                const concept = asText(item?.concept) || asText(item?.term);
                if (isKeyConceptsOnly) return concept;
                const definition = asText(item?.definition);
                return concept ? `${concept}: ${definition}` : definition;
            }));
            break;
        }
        case 'flashcard':
            summary = joinParts(asArray(step.cards).map((card: any) => {
                const term = asText(card?.term) || asText(card?.front);
                const definition = asText(card?.definition) || asText(card?.back);
                return term ? `${term}: ${definition}` : definition;
            }));
            break;
        case 'anagramGame':
        case 'anagramFlashcard':
        case 'anagram':
            summary = joinParts(asArray(step.cards).map((card: any) =>
                asText(card?.correctAnswer) || asText(card?.definition)
            ));
            break;
        case 'notebookNote':
            summary = joinParts([
                asText(step.noteTitle),
                ...asArray(step.notes).map(String),
            ]);
            break;
        case 'processFlow':
            summary = joinParts(asArray(step.steps).map((item: any) => {
                const title = asText(item?.title);
                const description = asText(item?.description);
                return title && description ? `${title}: ${description}` : title || description;
            }));
            break;
        case 'categoryTable':
            summary = joinParts(asArray(step.categories).map((category: any) => {
                const name = asText(category?.name);
                const items = asArray(category?.items).map(String).filter(Boolean).join(', ');
                return name ? `${name}: ${items}` : items;
            }));
            break;
        case 'categorySort':
            summary = joinParts([
                asText(step.description),
                ...asArray(step.categories).map((category: any) => asText(category?.name)),
            ]);
            break;
        case 'conceptMatrix':
            summary = joinParts(asArray(step.quadrants).map((quadrant: any) => {
                const label = asText(quadrant?.label);
                const content = stripHtml(quadrant?.content);
                return label ? `${label}: ${content}` : content;
            }));
            break;
        case 'conceptMap':
            summary = joinParts([
                asText(step.description),
                asText(step.centralConcept),
                ...asArray(step.nodes).map((node: any) => asText(node?.label) || asText(node?.concept)),
            ]);
            break;
        case 'topicOutline':
            summary = joinParts(asArray(step.items).map((item: any) =>
                typeof item === 'string' ? item : (asText(item?.title) || asText(item?.description))
            ));
            break;
        case 'accordion':
            summary = joinParts(asArray(step.items).map((item: any) =>
                asText(item?.title) || stripHtml(item?.content)
            ));
            break;
        case 'mcq':
            summary = joinParts([
                cleanQuestion(asText(step.question) || asText(step.questionText)),
                asArray(step.options).length > 0 ? `${asArray(step.options).length} seçenek` : '',
            ], ' — ');
            break;
        case 'tf':
            summary = joinParts([asText(step.statement) || asText(step.question)]);
            break;
        case 'trueFalseList':
            summary = joinParts(asArray(step.questions).map((q: any) =>
                asText(q?.statement) || asText(q?.question)
            ));
            break;
        case 'fitb':
            summary = joinParts([
                asText(step.sentenceWithBlank) || asText(step.question),
                asText(step.correctAnswer) ? `Cevap: ${asText(step.correctAnswer)}` : '',
            ], ' — ');
            break;
        case 'clozeParagraph':
            summary = joinParts([
                step.paragraphWithBlanks
                    ? normalizeText(String(step.paragraphWithBlanks).replace(/\[[^\]]+\]/g, ' ____ '))
                    : '',
                ...asArray(step.blanks).map((blank: any) =>
                    asText(blank?.targetWord) || asText(blank?.correctWord)
                ),
            ]);
            break;
        case 'sentenceScramble':
            summary = joinParts([asText(step.correctSentence)]);
            break;
        case 'openEndedQuestions':
            summary = joinParts(asArray(step.questions).map((q: any) => asText(q?.question)));
            break;
        case 'matching':
        case 'conceptMatching':
            summary = joinParts(asArray(step.pairs).map((pair: any) => {
                const concept = asText(pair?.concept) || asText(pair?.term);
                const definition = asText(pair?.definition);
                return concept ? `${concept} ↔ ${definition}` : definition;
            }));
            break;
        case 'miniGame':
            summary = joinParts(asArray(step.questions).slice(0, 3).map((q: any) => asText(q?.question)));
            break;
        case 'visual':
            summary = joinParts([asText(step.description), asText(step.caption) || asText(step.imageUrl)]);
            break;
        case 'video':
            summary = joinParts([asText(step.title), asText(step.url)]);
            break;
        case 'iframe':
            summary = joinParts([asText(step.description), asText(step.url)]);
            break;
        case 'htmlSlide':
            summary = joinParts([asText(step.description), stripHtml(step.htmlContent)]);
            break;
        case 'pdfSlide':
            summary = joinParts([asText(step.description), asText(step.pdfUrl)]);
            break;
        case 'activityLink':
            summary = joinParts([asText(step.description), asText(step.activityLabel), asText(step.activityType)]);
            break;
        default:
            summary = joinParts([
                stripHtml(step.content),
                asText(step.description),
                asText(step.question),
                asText(step.statement),
            ]);
            break;
    }

    return truncate(summary || stripHtml(step.description) || asText(step.title));
}

function cleanQuestion(value: string): string {
    return normalizeText(value.replace(/^\s*\d+\s*[-.)]\s*/, ''));
}

/** Süreyi insan okur biçimde yazar (ondalıklı süreleri korur). */
export function formatPlanMinutes(minutes: number): string {
    const safe = Number.isFinite(minutes) ? Math.max(0, minutes) : 0;
    if (Math.abs(safe - Math.round(safe)) < 0.05) {
        return formatLessonMinutes(Math.round(safe));
    }
    const rounded = Math.round(safe * 10) / 10;
    return `${rounded} dk`;
}

/** Zaman çizelgesi için dakika değerini mm:ss (gerekirse h:mm:ss) biçimine çevirir. */
export function formatTimelineClock(minutes: number): string {
    const totalSeconds = Math.max(0, Math.round((Number.isFinite(minutes) ? minutes : 0) * 60));
    const h = Math.floor(totalSeconds / 3600);
    const m = Math.floor((totalSeconds % 3600) / 60);
    const s = totalSeconds % 60;
    const mm = String(m).padStart(2, '0');
    const ss = String(s).padStart(2, '0');
    return h > 0 ? `${h}:${mm}:${ss}` : `${mm}:${ss}`;
}

function hasCustomDuration(step: any): boolean {
    const raw = step?.durationMinutes;
    if (raw === undefined || raw === null || raw === '') return false;
    const value = Number(raw);
    return Number.isFinite(value) && value > 0;
}

export function buildLessonPlan(
    stepsInput: LessonStep[] | null | undefined,
    options: { title?: string } = {}
): LessonPlan {
    const list = Array.isArray(stepsInput) ? stepsInput : [];
    let runningMinutes = 0;
    let customDurationSteps = 0;
    let noteCount = 0;
    let publishedSteps = 0;
    let hiddenSteps = 0;

    const steps: LessonPlanStep[] = list.map((raw, index) => {
        const step: any = raw || {};
        const minutes = getStepPlannedMinutes(step);
        const isCustomDuration = hasCustomDuration(step);
        const teacherNote = asText(step.teacherNote).trim();
        const isPublished = step.isPublished !== false;
        const title = normalizeText(asText(step.title)) || `Adım ${index + 1}`;
        const startMinute = runningMinutes;
        runningMinutes += minutes;

        if (isCustomDuration) customDurationSteps += 1;
        if (teacherNote) noteCount += 1;
        if (isPublished) publishedSteps += 1;
        else hiddenSteps += 1;

        return {
            index,
            order: index + 1,
            id: typeof step.id === 'string' ? step.id : undefined,
            type: String(step.type || 'unknown'),
            typeLabel: getStepTypeLabel(step.type),
            title,
            minutes,
            isCustomDuration,
            startMinute,
            endMinute: runningMinutes,
            isPublished,
            teacherNote,
            summary: getStepSummary(step),
        };
    });

    const title = normalizeText(asText(options.title)) || 'Ders Planı';

    return {
        title,
        steps,
        totalSteps: steps.length,
        publishedSteps,
        hiddenSteps,
        totalMinutes: runningMinutes,
        customDurationSteps,
        estimatedOnlySteps: steps.length - customDurationSteps,
        noteCount,
    };
}

/**
 * Mevcut planlanan süreleri oran koruyarak hedef toplam süreye dağıtır.
 * Her adıma en az 1 dakika düşer; hedef adım sayısından azsa boş dizi döner.
 * Dönen dizi, girdi adımlarıyla aynı sırada `durationMinutes` değerleridir.
 */
export function distributeLessonMinutes(
    stepsInput: LessonStep[] | null | undefined,
    targetMinutes: number
): number[] {
    const list = Array.isArray(stepsInput) ? stepsInput : [];
    const total = Math.round(Number(targetMinutes));
    if (list.length === 0 || !Number.isFinite(total) || total < list.length) {
        return [];
    }

    const weights = list.map(step => Math.max(1, getStepPlannedMinutes(step)));
    const weightSum = weights.reduce((acc, value) => acc + value, 0);
    const exact = weights.map(weight => (total * weight) / weightSum);
    const result = exact.map(value => Math.max(1, Math.floor(value)));
    let allocated = result.reduce((acc, value) => acc + value, 0);

    if (allocated < total) {
        const order = exact
            .map((value, index) => ({
                index,
                fraction: value - Math.floor(value),
                weight: weights[index],
            }))
            .sort((a, b) => b.fraction - a.fraction || b.weight - a.weight);
        let cursor = 0;
        while (allocated < total) {
            result[order[cursor % order.length].index] += 1;
            allocated += 1;
            cursor += 1;
        }
    } else if (allocated > total) {
        const order = result
            .map((value, index) => ({ index, value }))
            .sort((a, b) => b.value - a.value);
        let cursor = 0;
        const maxTries = order.length * (allocated - total + 1) + order.length;
        while (allocated > total && cursor < maxTries) {
            const idx = order[cursor % order.length].index;
            if (result[idx] > 1) {
                result[idx] -= 1;
                allocated -= 1;
            }
            cursor += 1;
        }
    }

    return result;
}

/** Panoya kopyalama için düz metin ders planı. */
export function formatLessonPlanText(plan: LessonPlan): string {
    const lines: string[] = [];
    lines.push(`DERS PLANI — ${plan.title}`);
    lines.push(
        `${plan.totalSteps} adım • ${formatPlanMinutes(plan.totalMinutes)} • ` +
        `${plan.noteCount} öğretmen notu${plan.hiddenSteps > 0 ? ` • ${plan.hiddenSteps} gizli adım` : ''}`
    );
    lines.push('');

    if (plan.steps.length === 0) {
        lines.push('Henüz adım eklenmemiş.');
        return lines.join('\n');
    }

    plan.steps.forEach((step) => {
        const durationLabel = `${formatPlanMinutes(step.minutes)} (${step.isCustomDuration ? 'planlandı' : 'tahmini'})`;
        const hiddenLabel = step.isPublished ? '' : ' • GİZLİ';
        lines.push(
            `${step.order}. [${formatTimelineClock(step.startMinute)}–${formatTimelineClock(step.endMinute)}] ` +
            `${step.title} — ${step.typeLabel} • ${durationLabel}${hiddenLabel}`
        );
        if (step.summary) {
            lines.push(`   ${step.summary}`);
        }
        if (step.teacherNote) {
            lines.push('   Öğretmen Notu:');
            step.teacherNote.split(/\r?\n/).forEach((line) => {
                lines.push(`     ${line}`);
            });
        }
        lines.push('');
    });

    const lastStep = plan.steps[plan.steps.length - 1];
    lines.push(`Toplam süre: ${formatPlanMinutes(plan.totalMinutes)} (bitiş ${formatTimelineClock(lastStep.endMinute)})`);
    return lines.join('\n').trim();
}

export function escapeHtml(value: unknown): string {
    return String(value ?? '')
        .replace(/&/g, '&amp;')
        .replace(/</g, '&lt;')
        .replace(/>/g, '&gt;')
        .replace(/"/g, '&quot;')
        .replace(/'/g, '&#39;');
}

function escapeHtmlMultiline(value: string): string {
    return escapeHtml(value).replace(/\r?\n/g, '<br/>');
}

const TIMELINE_COLORS = [
    '#4f46e5',
    '#7c3aed',
    '#0ea5e9',
    '#059669',
    '#d97706',
    '#e11d48',
    '#0891b2',
    '#9333ea',
];

function formatPrintDate(date: Date): string {
    try {
        return date.toLocaleDateString('tr-TR', { day: '2-digit', month: 'long', year: 'numeric' });
    } catch {
        return date.toISOString().slice(0, 10);
    }
}

/** Tarayıcıda yazdırma / PDF için bağımsız, A4 dostu HTML belgesi üretir. */
export function formatLessonPlanHtml(plan: LessonPlan, meta: LessonPlanPrintMeta = {}): string {
    const generatedAt = meta.generatedAt || new Date();
    const targetMinutes = Number(meta.targetMinutes);
    const hasTarget = Number.isFinite(targetMinutes) && targetMinutes > 0;
    const delta = hasTarget ? targetMinutes - plan.totalMinutes : 0;
    const isOver = hasTarget && delta < -0.05;
    const remainingText = hasTarget
        ? isOver
            ? `Hedefi ${formatPlanMinutes(Math.abs(delta))} aşıyor`
            : `${formatPlanMinutes(Math.max(0, delta))} kaldı`
        : '';

    const scopeParts = [meta.courseTitle, meta.unitTitle].filter(Boolean).map((part) => escapeHtml(part));
    const scopeLine = scopeParts.length > 0 ? `<div class="scope">${scopeParts.join(' <span>•</span> ')}</div>` : '';

    const safeTotal = plan.totalMinutes > 0 ? plan.totalMinutes : 1;
    const barSegments = plan.steps.length > 0
        ? plan.steps.map((step, index) => {
            const width = Math.max(1.5, (step.minutes / safeTotal) * 100);
            const color = TIMELINE_COLORS[index % TIMELINE_COLORS.length];
            return `<span style="width:${width.toFixed(2)}%;background:${color}" title="${escapeHtml(step.title)}"></span>`;
        }).join('')
        : '';

    const stepHtml = plan.steps.map((step, index) => {
        const color = TIMELINE_COLORS[index % TIMELINE_COLORS.length];
        const tags: string[] = [
            `<span class="tag tag-type">${escapeHtml(step.typeLabel)}</span>`,
            step.isCustomDuration
                ? `<span class="tag tag-planned">${escapeHtml(formatPlanMinutes(step.minutes))} • planlandı</span>`
                : `<span class="tag tag-est">~${escapeHtml(formatPlanMinutes(step.minutes))} • tahmini</span>`,
        ];
        if (!step.isPublished) {
            tags.push('<span class="tag tag-hidden">Gizli • öğrenciye görünmez</span>');
        }
        const summaryHtml = step.summary
            ? `<p class="summary">${escapeHtml(step.summary)}</p>`
            : '';
        const noteHtml = step.teacherNote
            ? `<div class="note"><span class="note-label">Öğretmen Notu</span><div class="note-text">${escapeHtmlMultiline(step.teacherNote)}</div></div>`
            : '';

        return `
            <article class="step" style="border-left-color:${color}">
                <div class="step-time">
                    <div class="step-order" style="background:${color}">${step.order}</div>
                    <div class="step-range">${escapeHtml(formatTimelineClock(step.startMinute))}<br/>${escapeHtml(formatTimelineClock(step.endMinute))}</div>
                    <div class="step-minutes">${escapeHtml(formatPlanMinutes(step.minutes))}</div>
                </div>
                <div class="step-body">
                    <h3>${escapeHtml(step.title)}</h3>
                    <div class="tags">${tags.join('')}</div>
                    ${summaryHtml}
                    ${noteHtml}
                </div>
            </article>`;
    }).join('');

    const emptyHtml = plan.steps.length === 0
        ? '<div class="empty">Bu konu için henüz adım eklenmemiş.</div>'
        : '';

    return `<!DOCTYPE html>
<html lang="tr">
<head>
<meta charset="utf-8"/>
<meta name="viewport" content="width=device-width, initial-scale=1"/>
<title>${escapeHtml(plan.title)} — Ders Planı</title>
<style>
    * { box-sizing: border-box; }
    html, body { margin: 0; padding: 0; }
    body {
        font-family: 'Segoe UI', 'Inter', system-ui, -apple-system, sans-serif;
        color: #0f172a;
        background: #ffffff;
        font-size: 12px;
        line-height: 1.5;
        padding: 26px 30px;
        -webkit-print-color-adjust: exact;
        print-color-adjust: exact;
    }
    @page { size: A4; margin: 12mm; }
    @media print {
        body { padding: 0; }
        .step, .stats, .header { break-inside: avoid; page-break-inside: avoid; }
    }
    .header {
        border-bottom: 3px solid #4338ca;
        padding-bottom: 14px;
        margin-bottom: 14px;
    }
    .eyebrow {
        display: inline-block;
        font-size: 9px;
        font-weight: 800;
        letter-spacing: 0.14em;
        text-transform: uppercase;
        color: #4338ca;
        background: #eef2ff;
        border: 1px solid #c7d2fe;
        border-radius: 999px;
        padding: 3px 10px;
    }
    h1 { margin: 8px 0 2px; font-size: 23px; line-height: 1.2; font-weight: 900; color: #0f172a; }
    .scope { font-size: 10.5px; font-weight: 600; color: #475569; margin-top: 4px; }
    .scope span { color: #a5b4fc; margin: 0 4px; }
    .date { font-size: 10px; font-weight: 600; color: #64748b; margin-top: 4px; }
    .stats {
        display: grid;
        grid-template-columns: repeat(4, 1fr);
        gap: 8px;
        margin: 12px 0;
    }
    .stat {
        border: 1px solid #e2e8f0;
        border-radius: 12px;
        padding: 9px 11px;
        background: #f8fafc;
    }
    .stat.accent { background: #eef2ff; border-color: #c7d2fe; }
    .stat.warn { background: #fffbeb; border-color: #fde68a; }
    .stat-label { font-size: 8.5px; font-weight: 800; letter-spacing: 0.08em; text-transform: uppercase; color: #64748b; }
    .stat-value { font-size: 17px; font-weight: 900; line-height: 1.25; color: #0f172a; margin-top: 1px; }
    .stat.accent .stat-value { color: #3730a3; }
    .stat.warn .stat-value { color: #92400e; }
    .stat-note { font-size: 9px; font-weight: 700; color: #64748b; }
    .timeline {
        display: flex;
        height: 10px;
        width: 100%;
        border-radius: 999px;
        overflow: hidden;
        background: #e2e8f0;
        margin-bottom: 14px;
    }
    .timeline span { display: block; height: 100%; border-right: 1px solid rgba(255,255,255,0.55); }
    .timeline span:last-child { border-right: 0; }
    .target {
        display: flex;
        align-items: center;
        justify-content: space-between;
        gap: 12px;
        font-size: 10px;
        font-weight: 700;
        color: #475569;
        margin: -4px 0 14px;
    }
    .target-badge {
        border-radius: 999px;
        padding: 2px 9px;
        font-size: 9.5px;
        font-weight: 800;
        border: 1px solid #cbd5e1;
        background: #f8fafc;
        color: #475569;
    }
    .target-badge.over { background: #fff1f2; border-color: #fecdd3; color: #be123c; }
    .target-badge.ok { background: #ecfdf5; border-color: #a7f3d0; color: #047857; }
    .step {
        display: flex;
        gap: 11px;
        border: 1px solid #e2e8f0;
        border-left: 4px solid #4338ca;
        border-radius: 11px;
        padding: 9px 11px;
        margin-bottom: 8px;
        background: #ffffff;
    }
    .step-time {
        flex: 0 0 62px;
        text-align: center;
        border-right: 1px solid #e2e8f0;
        padding-right: 8px;
    }
    .step-order {
        display: inline-flex;
        align-items: center;
        justify-content: center;
        width: 24px;
        height: 24px;
        border-radius: 8px;
        color: #ffffff;
        font-size: 11px;
        font-weight: 900;
    }
    .step-range { margin-top: 4px; font-size: 8.5px; font-weight: 700; color: #64748b; line-height: 1.35; }
    .step-minutes { margin-top: 2px; font-size: 10px; font-weight: 900; color: #1e293b; }
    .step-body { min-width: 0; flex: 1; }
    .step-body h3 { margin: 0; font-size: 12.5px; font-weight: 800; color: #0f172a; line-height: 1.3; }
    .tags { display: flex; flex-wrap: wrap; gap: 4px; margin-top: 4px; }
    .tag {
        display: inline-block;
        font-size: 8.5px;
        font-weight: 800;
        border-radius: 6px;
        padding: 1px 6px;
        border: 1px solid #e2e8f0;
        background: #f8fafc;
        color: #475569;
    }
    .tag-planned { background: #fffbeb; border-color: #fde68a; color: #92400e; }
    .tag-est { background: #f1f5f9; border-color: #e2e8f0; color: #475569; }
    .tag-hidden { background: #fef2f2; border-color: #fecaca; color: #b91c1c; }
    .summary { margin: 5px 0 0; font-size: 10.5px; color: #475569; line-height: 1.45; }
    .note {
        margin-top: 6px;
        background: #fffbeb;
        border: 1px solid #fde68a;
        border-left: 3px solid #f59e0b;
        border-radius: 8px;
        padding: 5px 8px;
    }
    .note-label { font-size: 8px; font-weight: 900; letter-spacing: 0.08em; text-transform: uppercase; color: #92400e; }
    .note-text { font-size: 10.5px; font-weight: 600; color: #78350f; line-height: 1.45; margin-top: 1px; }
    .empty {
        border: 1px dashed #cbd5e1;
        border-radius: 12px;
        padding: 28px;
        text-align: center;
        font-weight: 700;
        color: #64748b;
    }
    .footer {
        margin-top: 14px;
        padding-top: 8px;
        border-top: 1px solid #e2e8f0;
        display: flex;
        justify-content: space-between;
        font-size: 8.5px;
        font-weight: 600;
        color: #94a3b8;
    }
</style>
</head>
<body>
    <header class="header">
        <span class="eyebrow">Ders Planı &amp; Zaman Çizelgesi</span>
        <h1>${escapeHtml(plan.title)}</h1>
        ${scopeLine}
        <div class="date">${escapeHtml(formatPrintDate(generatedAt))}</div>
    </header>

    <section class="stats">
        <div class="stat accent">
            <div class="stat-label">Toplam Süre</div>
            <div class="stat-value">${escapeHtml(formatPlanMinutes(plan.totalMinutes))}</div>
            <div class="stat-note">${hasTarget ? escapeHtml(`Hedef ${formatPlanMinutes(targetMinutes)} • ${remainingText}`) : 'Planlanan süre'}</div>
        </div>
        <div class="stat">
            <div class="stat-label">Adım</div>
            <div class="stat-value">${plan.totalSteps}</div>
            <div class="stat-note">${plan.hiddenSteps > 0 ? `${plan.hiddenSteps} gizli adım` : `${plan.publishedSteps} yayında`}</div>
        </div>
        <div class="stat warn">
            <div class="stat-label">Öğretmen Notu</div>
            <div class="stat-value">${plan.noteCount}</div>
            <div class="stat-note">Ders planında görünür</div>
        </div>
        <div class="stat">
            <div class="stat-label">Süre Kaynağı</div>
            <div class="stat-value">${plan.customDurationSteps}/${plan.totalSteps || 0}</div>
            <div class="stat-note">özel süre girildi</div>
        </div>
    </section>

    <div class="timeline">${barSegments}</div>
    ${hasTarget ? `<div class="target"><span>Ders süresi hedefi: ${escapeHtml(formatPlanMinutes(targetMinutes))}</span><span class="target-badge ${isOver ? 'over' : 'ok'}">${escapeHtml(remainingText)}</span></div>` : ''}

    ${emptyHtml}
    ${stepHtml}

    <footer class="footer">
        <span>Dindersi • Ders Planı</span>
        <span>${plan.totalSteps} adım • ${escapeHtml(formatPlanMinutes(plan.totalMinutes))}</span>
    </footer>
</body>
</html>`;
}
