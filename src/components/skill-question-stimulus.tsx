import { FileText, ImageIcon } from 'lucide-react';
import type { Question } from '@/lib/types';
import { cn, transformGoogleDriveImageUrl } from '@/lib/utils';

type SkillQuestionStimulusProps = {
    question: Question;
    className?: string;
    compact?: boolean;
    showLabel?: boolean;
};

/**
 * Beceri temelli soruların uyarıcı (metin / görsel / tablo / grafik / senaryo)
 * bölümünü öğretmen ve öğrenci ekranlarında ortak biçimde gösterir.
 */
export function SkillQuestionStimulus({ question, className, compact = false, showLabel = true }: SkillQuestionStimulusProps) {
    const hasText = Boolean(question.stimulusText && String(question.stimulusText).trim());
    const hasImage = Boolean(question.stimulusImageUrl && String(question.stimulusImageUrl).trim());
    if (!hasText && !hasImage) return null;

    const title = String(question.stimulusTitle || '').trim();
    const typeLabel = String(question.stimulusType || (hasImage ? 'Görsel' : 'Metin')).trim();

    return (
        <div
            className={cn(
                'overflow-hidden rounded-2xl border border-indigo-200/80 bg-gradient-to-br from-indigo-50/85 via-white to-sky-50/70',
                compact ? 'p-3' : 'p-4 sm:p-5',
                className
            )}
        >
            {showLabel && (
                <div className="mb-2 flex flex-wrap items-center gap-2">
                    <span className="inline-flex items-center gap-1.5 rounded-lg border border-indigo-200 bg-white/90 px-2 py-0.5 text-[10px] font-black uppercase tracking-wider text-indigo-700">
                        {hasImage && !hasText ? <ImageIcon className="h-3 w-3" /> : <FileText className="h-3 w-3" />}
                        {typeLabel} Uyarıcı
                    </span>
                    {title && <span className="text-xs font-black text-slate-700">{title}</span>}
                </div>
            )}

            {hasImage && (
                <div className={cn('overflow-hidden rounded-xl border border-indigo-100 bg-white', hasText && 'mb-3')}>
                    {/* eslint-disable-next-line @next/next/no-img-element */}
                    <img
                        src={transformGoogleDriveImageUrl(question.stimulusImageUrl)}
                        alt={title || 'Soru uyarıcısı'}
                        className={cn('mx-auto w-full object-contain', compact ? 'max-h-40' : 'max-h-[460px]')}
                        loading="lazy"
                    />
                </div>
            )}

            {hasText && (
                <div
                    className={cn(
                        'whitespace-pre-wrap break-words font-medium text-slate-800',
                        compact ? 'line-clamp-4 text-xs leading-relaxed' : 'text-sm leading-relaxed sm:text-[15px]'
                    )}
                >
                    {question.stimulusText}
                </div>
            )}
        </div>
    );
}
