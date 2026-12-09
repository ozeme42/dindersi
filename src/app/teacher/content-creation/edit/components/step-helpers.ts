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
        case 'objectiveList':
            return (step.items || []).join('\n');
        case 'accordion':
            return (step.items || []).map(i => `${i.title}: ${(i.content || '').replace(/<[^>]*>/g, ' ').trim()}`).join('\n');
        case 'clozeParagraph': {
            let txt = step.paragraphWithBlanks || '';
            (step.blanks || []).forEach(b => {
                txt = txt.replace(`[${b.id}]`, b.targetWord);
            });
            return txt;
        }
        case 'openEndedQuestions':
            return (step.questions || []).map(q => `${q.question} ${q.modelAnswer || ''}`).join('\n');
        case 'mcq':
            return `${step.question} Doğru cevap: ${step.correctAnswer}`;
        case 'fitb':
            return (step.sentenceWithBlank || '').replace(/_+/g, step.correctAnswer || '');
        case 'tf':
            return step.statement || '';
        case 'sentenceScramble':
            return step.correctSentence || '';
        default:
            return (step as any).description || (step as any).title || '';
    }
}
