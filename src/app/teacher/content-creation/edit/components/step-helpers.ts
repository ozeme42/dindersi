import type { LessonStep } from '@/lib/types';

export type DraggableLessonStep = LessonStep & { id: string };

/**
 * Extracts plain text from supported lesson step payloads for AI rewriting or copy/paste.
 */
export function extractTextFromStep(step: LessonStep | null | undefined): string {
    if (!step) return '';
    switch (step.type) {
        case 'content':
            return (step.content || '').replace(/<[^>]*>/g, ' ').replace(/\s+/g, ' ').trim();
        case 'conceptExplanation':
            return (step.items || []).map(i => `${i.concept}: ${i.definition}`).join('\n');
        case 'notebookNote':
            return (step.notes || []).join('\n');
        case 'processFlow':
            return (step.steps || []).map(s => `${s.stepNumber}. ${s.title}: ${s.description}`).join('\n');
        case 'categoryTable':
            return (step.categories || []).map(c => `${c.name}: ${(c.items || []).join(', ')}`).join('\n');
        case 'conceptMatrix':
            return (step.quadrants || []).map(q => `${q.label}: ${q.content}`).join('\n');
        case 'hookQuestion':
            return `${step.question} ${step.thoughtStarter || ''}`.trim();
        case 'topicOutline':
            return (step.items || []).map(i => typeof i === 'string' ? i : `${i.title} - ${i.description || ''}`).join('\n');
        case 'flashcard':
            return (step.cards || []).map(c => `${c.term}: ${c.definition}`).join('\n');
        case 'trueFalseList':
            return (step.questions || []).map(q => `${q.statement} (${q.isTrue ? 'Doğru' : 'Yanlış'})`).join('\n');
        default:
            return '';
    }
}
