'use client';

import React from 'react';
import { 
    Lock, ArrowRight, Gamepad2, HelpCircle, 
    CheckCircle2, XCircle, CheckCircle, Sparkles, AlertTriangle,
    RotateCcw
} from 'lucide-react';
import { playSound } from '@/lib/audio-service';
import { Button } from '@/components/ui/button';
import { motion } from 'framer-motion';
import { cn } from '@/lib/utils';
import { useAuth } from '@/context/auth-context';
import { getEvaluationStepTheme, type EvaluationThemeStyles } from '@/lib/presentation-themes';
import { getGameFlowXP } from '@/lib/lesson-rewards';
import { recordGameMasteryAction } from '@/app/student/ustalik/actions';
import type { 
    VisualStep, IframeStep, HtmlSlideStep, PdfSlideStep, ActivityLinkStep, 
    FlashcardStep, AnagramFlashcardStep, TrueFalseListStep, ConceptMapStep, 
    VideoStep, McqStep, TfStep, FitbStep, AnagramStep, AnagramGameStep, 
    SentenceScrambleStep, HookQuestionStep, NotebookNoteStep, ProcessFlowStep, 
    ConceptMatrixStep, CategoryTableStep, TopicOutlineStep, MiniGameStep,
    OpenEndedQuestionsStep, ClozeParagraphStep, CategorySortStep
} from '@/lib/types';

import { MiniGamePlayer } from './players/mini-game-player';
import { OpenEndedQuestionsPlayer } from './players/open-ended-player';
import { ClozeParagraphPlayer } from './players/cloze-paragraph-player';
import { CategorySortingPlayer } from './players/category-sorting-player';
import { ContentListPlayer } from './players/content-list-player';
import { ConceptExplanationPlayer } from './players/concept-player';
import { FlashcardPlayer, AnagramFlashcardPlayer } from './players/flashcard-player';
import { 
    VisualPlayer, 
    HtmlSlidePlayer, 
    InteractiveTrueFalseList, 
    ConceptMapPlayer, 
    AnagramGame, 
    AnagramGamePlayer, 
    SentenceScrambleGame, 
    MatchingPlayer 
} from './players/interactive-players';
import { 
    HookQuestionPlayer, 
    NotebookNotePlayer, 
    ProcessFlowPlayer, 
    ConceptMatrixPlayer, 
    CategoryTablePlayer, 
    TopicOutlinePlayer 
} from './players/text-players';
import { PdfSlidePlayer } from '@/components/pdf-slide-player';

const useTeacherMode = () => {
    const { user } = useAuth();
    return user?.role === 'teacher' || user?.role === 'superadmin';
};

function EvaluationThemeArena({
    themeStyles,
    badgeIcon,
    badgeLabel,
    isTeacher,
    isRevealed,
    onRetry,
    headerExtra,
    cardContent,
    explanation,
    children,
}: {
    themeStyles: EvaluationThemeStyles;
    badgeIcon: string;
    badgeLabel: string;
    isTeacher: boolean;
    isRevealed: boolean;
    onRetry: () => void;
    headerExtra?: React.ReactNode;
    cardContent: React.ReactNode;
    explanation?: string;
    children: React.ReactNode;
}) {
    return (
        <div
            className={cn(
                "w-full h-auto lg:h-full lg:min-h-[72vh] flex flex-col justify-between gap-2 sm:gap-6 p-2 sm:p-6 md:p-8 rounded-2xl sm:rounded-3xl overflow-visible lg:overflow-hidden transition-colors duration-500",
                themeStyles.arenaClass
            )}
            style={themeStyles.arenaGlow ? { backgroundImage: `radial-gradient(circle at 18% 12%, ${themeStyles.arenaGlow}, transparent 55%)` } : undefined}
        >
            {/* Üst Bilgi Çubuğu */}
            <div className={cn(
                "flex flex-wrap items-center justify-between gap-1.5 sm:gap-2 px-2 py-1 sm:px-4 sm:py-2.5 rounded-xl sm:rounded-2xl border-2 backdrop-blur-md shrink-0",
                themeStyles.headerBarClass
            )}>
                <div className={cn(
                    "inline-flex items-center gap-1 sm:gap-2 px-2 py-0.5 sm:px-4 sm:py-1.5 rounded-lg sm:rounded-full border-2 border-b-[3px] text-[11px] sm:text-sm font-black uppercase tracking-wide sm:tracking-wider shadow",
                    themeStyles.headerPillClass
                )}>
                    <span>{badgeIcon}</span>
                    <span>{badgeLabel}</span>
                </div>
                <div className="flex items-center gap-2">
                    {headerExtra}
                    {isTeacher && isRevealed && (
                        <button
                            type="button"
                            onClick={onRetry}
                            className={cn(
                                "px-2.5 py-1 sm:px-4 sm:py-1.5 rounded-lg sm:rounded-xl text-[10px] sm:text-sm font-black border-2 border-b-[3px] flex items-center gap-1 sm:gap-1.5 shadow cursor-pointer active:translate-y-0.5 transition-all",
                                themeStyles.retryBtnClass
                            )}
                        >
                            <RotateCcw className="w-3.5 h-3.5" /> Tekrar Sor
                        </button>
                    )}
                </div>
            </div>

            {/* Soru / İfade Kartı */}
            <div className={cn(
                "relative rounded-[26px] text-center transition-all flex items-center justify-center",
                themeStyles.questionCardClass,
                isTeacher ? "p-6 sm:p-8 md:p-11 min-h-[9rem] md:min-h-[12rem]" : "p-2.5 sm:p-7 min-h-[3.75rem] sm:min-h-[7rem]"
            )}>
                {cardContent}
            </div>

            {/* Etkileşim / Şıklar Alanı */}
            <div className="flex-1 flex flex-col justify-center">
                {children}
            </div>

            {/* Açıklama Bandı (Cevap Açıldığında) */}
            {isRevealed && explanation && (
                <div className={cn(
                    "p-4 sm:p-5 rounded-2xl border-2 text-left animate-in fade-in slide-in-from-bottom-2 duration-300 shrink-0",
                    themeStyles.explanationBoxClass
                )}>
                    <p className={cn("text-xs font-black uppercase tracking-wider mb-1", themeStyles.explanationLabelClass)}>💡 Açıklama</p>
                    <p className="text-sm sm:text-base md:text-xl font-bold leading-relaxed">{explanation}</p>
                </div>
            )}
        </div>
    );
}

function McqStepView({
    step,
    onAnswer,
    answer,
    isTeacher,
    isFullscreen,
    fontSizeScale,
    presentationTheme,
    stepIndex = 0,
}: {
    step: McqStep;
    onAnswer: (answer: any) => void;
    answer: any;
    isTeacher: boolean;
    isFullscreen: boolean;
    fontSizeScale: string;
    presentationTheme?: string;
    stepIndex?: number;
}) {
    const [localRetry, setLocalRetry] = React.useState<boolean>(false);
    const [retryAnswer, setRetryAnswer] = React.useState<string | null>(null);

    React.useEffect(() => {
        setLocalRetry(false);
        setRetryAnswer(null);
    }, [step]);

    const effectiveAnswer = localRetry ? retryAnswer : answer?.answer;
    const isRevealed = Boolean(effectiveAnswer);
    const themeStyles = getEvaluationStepTheme(presentationTheme, stepIndex);

    const getMcqQuestionFont = () => {
        if (!isTeacher) return isFullscreen ? "text-xl md:text-3xl" : "text-lg md:text-2xl";
        if (fontSizeScale === 'xl' || fontSizeScale === 'huge') return "text-4xl sm:text-5xl md:text-6xl";
        if (fontSizeScale === 'lg') return "text-3xl sm:text-4xl md:text-5xl";
        if (fontSizeScale === 'xs') return "text-2xl md:text-3xl";
        return "text-2xl sm:text-4xl md:text-[2.75rem]";
    };

    const getMcqOptionFont = () => {
        if (!isTeacher) return "p-2.5 sm:p-5 text-[15px] sm:text-lg min-h-[3.25rem] sm:min-h-[4.25rem]";
        if (fontSizeScale === 'xl' || fontSizeScale === 'huge') return "text-2xl sm:text-3xl md:text-4xl lg:text-5xl p-6 sm:p-8 md:p-10 min-h-[6rem] md:min-h-[7.5rem]";
        if (fontSizeScale === 'lg') return "text-xl sm:text-2xl md:text-3xl lg:text-4xl p-5 sm:p-7 md:p-8 min-h-[5.5rem] md:min-h-[7rem]";
        if (fontSizeScale === 'xs') return "text-lg md:text-xl p-4 min-h-[4rem]";
        return "text-xl sm:text-2xl md:text-3xl p-5 sm:p-6 md:p-7 min-h-[5rem] md:min-h-[6rem]";
    };

    const getMcqBadgeSize = () => {
        if (!isTeacher) return "h-8 w-8 text-xs sm:h-10 sm:w-10 sm:text-base mr-2.5 sm:mr-3";
        if (fontSizeScale === 'xl' || fontSizeScale === 'huge') return "h-14 w-14 sm:h-16 sm:w-16 md:h-20 md:w-20 text-2xl sm:text-3xl md:text-4xl mr-4 md:mr-6";
        if (fontSizeScale === 'lg') return "h-12 w-12 sm:h-14 sm:w-14 md:h-16 md:w-16 text-xl sm:text-2xl md:text-3xl mr-4 md:mr-5";
        if (fontSizeScale === 'xs') return "h-10 w-10 text-lg mr-3";
        return "h-12 w-12 sm:h-14 sm:w-14 text-xl sm:text-2xl mr-4";
    };

    const handleOptionClick = (option: string) => {
        if (isRevealed) return;
        if (localRetry) {
            setRetryAnswer(option);
            playSound(option === step.correctAnswer ? 'correct' : 'incorrect');
        }
        onAnswer(option);
    };

    const handleResetQuestion = () => {
        setRetryAnswer(null);
        setLocalRetry(true);
    };

    return (
        <EvaluationThemeArena
            themeStyles={themeStyles}
            badgeIcon="🎯"
            badgeLabel="Çoktan Seçmeli Soru"
            isTeacher={isTeacher}
            isRevealed={isRevealed}
            onRetry={handleResetQuestion}
            explanation={step.explanation}
            cardContent={
                <h3 className={cn("font-black leading-snug tracking-tight", themeStyles.questionTextClass, getMcqQuestionFont())}>
                    {step.question}
                </h3>
            }
        >
            <div className={cn("grid gap-2 sm:gap-4 md:gap-5", "grid-cols-1 sm:grid-cols-2")}>
                {step.options.map((option, index) => {
                    const isCorrect = option === step.correctAnswer;
                    const isSelected = effectiveAnswer === option;
                    const tileTheme = themeStyles.optionTiles[index % themeStyles.optionTiles.length];

                    return (
                        <motion.div
                            key={index}
                            whileHover={!isRevealed ? { scale: 1.015, y: -2 } : {}}
                            whileTap={!isRevealed ? { scale: 0.985 } : {}}
                            className={cn("w-full h-full", isRevealed && isSelected && !isCorrect && "animate-shake")}
                        >
                            <button
                                type="button"
                                className={cn(
                                    "w-full h-full flex items-center justify-start text-left whitespace-normal rounded-2xl md:rounded-[22px] border-2 border-b-[6px] transition-all duration-200 font-black",
                                    !isRevealed ? "cursor-pointer active:translate-y-0.5" : "cursor-default",
                                    getMcqOptionFont(),
                                    !isRevealed && tileTheme.card,
                                    isRevealed && isCorrect && themeStyles.revealedCorrectClass,
                                    isRevealed && isSelected && !isCorrect && themeStyles.revealedWrongClass,
                                    isRevealed && !isSelected && !isCorrect && themeStyles.revealedDimmedClass
                                )}
                                onClick={() => handleOptionClick(option)}
                                disabled={isRevealed}
                            >
                                <span className={cn(
                                    "flex shrink-0 items-center justify-center rounded-xl md:rounded-2xl font-black border-2",
                                    getMcqBadgeSize(),
                                    !isRevealed ? tileTheme.badge : (isSelected || isCorrect) ? themeStyles.revealedBadgeClass : "bg-black/10 text-current border-current/25"
                                )}>
                                    {String.fromCharCode(65 + index)}
                                </span>
                                <span className="flex-1 min-w-0 break-words [overflow-wrap:anywhere] leading-snug">{option}</span>
                                {isRevealed && isCorrect && <CheckCircle2 className="w-7 h-7 text-white flex-shrink-0 ml-2" />}
                                {isRevealed && isSelected && !isCorrect && <XCircle className="w-7 h-7 text-white flex-shrink-0 ml-2" />}
                            </button>
                        </motion.div>
                    );
                })}
            </div>
        </EvaluationThemeArena>
    );
}

function TfStepView({
    step,
    onAnswer,
    answer,
    isTeacher,
    isFullscreen,
    fontSizeScale,
    presentationTheme,
    stepIndex = 0,
}: {
    step: TfStep;
    onAnswer: (answer: any) => void;
    answer: any;
    isTeacher: boolean;
    isFullscreen: boolean;
    fontSizeScale: string;
    presentationTheme?: string;
    stepIndex?: number;
}) {
    const correctOption = step.isTrue ? "Doğru" : "Yanlış";
    const [localRetry, setLocalRetry] = React.useState<boolean>(false);
    const [retryAnswer, setRetryAnswer] = React.useState<string | null>(null);

    React.useEffect(() => {
        setLocalRetry(false);
        setRetryAnswer(null);
    }, [step]);

    const effectiveAnswer = localRetry ? retryAnswer : answer?.answer;
    const isRevealed = Boolean(effectiveAnswer);
    const themeStyles = getEvaluationStepTheme(presentationTheme, stepIndex + 1);

    const getTfQuestionFont = () => {
        if (!isTeacher) return isFullscreen ? "text-xl md:text-3xl" : "text-lg md:text-2xl";
        if (fontSizeScale === 'xl' || fontSizeScale === 'huge') return "text-4xl sm:text-5xl md:text-6xl lg:text-7xl";
        if (fontSizeScale === 'lg') return "text-3xl sm:text-4xl md:text-5xl lg:text-6xl";
        if (fontSizeScale === 'xs') return "text-2xl md:text-3xl";
        return "text-3xl sm:text-4xl md:text-5xl";
    };

    const getTfButtonSize = () => {
        if (!isTeacher) return "h-16 sm:h-24 w-full text-lg sm:text-2xl rounded-xl sm:rounded-2xl border-b-[6px]";
        if (fontSizeScale === 'xl' || fontSizeScale === 'huge') {
            return "h-40 sm:h-48 md:h-56 w-full text-4xl sm:text-5xl md:text-6xl border-b-[10px] md:border-b-[12px] rounded-3xl";
        }
        if (fontSizeScale === 'lg') {
            return "h-36 sm:h-44 md:h-48 w-full text-3xl sm:text-4xl md:text-5xl border-b-[8px] md:border-b-[10px] rounded-3xl";
        }
        if (fontSizeScale === 'xs') {
            return "h-28 w-full text-2xl border-b-[6px] rounded-2xl";
        }
        return "h-32 sm:h-40 md:h-44 w-full text-3xl sm:text-4xl border-b-[8px] rounded-3xl";
    };

    const getTfIconSize = () => {
        if (!isTeacher) return "h-7 w-7 sm:h-8 sm:w-8";
        if (fontSizeScale === 'xl' || fontSizeScale === 'huge') return "h-14 w-14 md:h-20 md:w-20";
        if (fontSizeScale === 'lg') return "h-12 w-12 md:h-16 md:w-16";
        if (fontSizeScale === 'xs') return "h-9 w-9";
        return "h-11 w-11 md:h-14 md:w-14";
    };

    const handleChoice = (option: string) => {
        if (isRevealed) return;
        if (localRetry) {
            setRetryAnswer(option);
            playSound(option === correctOption ? 'correct' : 'incorrect');
        }
        onAnswer(option);
    };

    return (
        <EvaluationThemeArena
            themeStyles={themeStyles}
            badgeIcon="⚖️"
            badgeLabel="Doğru mu? Yanlış mı?"
            isTeacher={isTeacher}
            isRevealed={isRevealed}
            onRetry={() => { setRetryAnswer(null); setLocalRetry(true); }}
            explanation={step.explanation}
            cardContent={
                <h3 className={cn("font-black leading-snug tracking-tight", themeStyles.questionTextClass, getTfQuestionFont())}>
                    {step.statement}
                </h3>
            }
        >
            <div className="grid grid-cols-2 gap-4 sm:gap-6 max-w-4xl mx-auto w-full">
                {["Doğru", "Yanlış"].map((option) => {
                    const isSelected = effectiveAnswer === option;
                    const isCorrect = option === correctOption;
                    const isTrue = option === "Doğru";
                    return (
                        <motion.div
                            key={option}
                            whileHover={!isRevealed ? { scale: 1.03, y: -2 } : {}}
                            whileTap={!isRevealed ? { scale: 0.97 } : {}}
                            className={cn("w-full", isRevealed && isSelected && !isCorrect && "animate-shake")}
                        >
                            <button
                                type="button"
                                className={cn(
                                    "font-black transition-all duration-200 shadow-xl w-full border-2 flex items-center justify-center",
                                    !isRevealed ? "cursor-pointer active:translate-y-1" : "cursor-default",
                                    getTfButtonSize(),
                                    !isRevealed && isTrue && themeStyles.tfTrueClass,
                                    !isRevealed && !isTrue && themeStyles.tfFalseClass,
                                    isRevealed && isCorrect && themeStyles.revealedCorrectClass,
                                    isRevealed && isSelected && !isCorrect && themeStyles.revealedWrongClass,
                                    isRevealed && !isSelected && !isCorrect && themeStyles.revealedDimmedClass
                                )}
                                onClick={() => handleChoice(option)}
                                disabled={isRevealed}
                            >
                                <div className="flex items-center justify-center gap-3 sm:gap-4">
                                    {isTrue ? <CheckCircle className={getTfIconSize()} /> : <XCircle className={getTfIconSize()} />}
                                    <span>{option}</span>
                                </div>
                            </button>
                        </motion.div>
                    );
                })}
            </div>
        </EvaluationThemeArena>
    );
}

function FitbStepView({
    step,
    onAnswer,
    answer,
    isTeacher,
    isFullscreen,
    fontSizeScale,
    presentationTheme,
    stepIndex = 0,
}: {
    step: FitbStep;
    onAnswer: (answer: any) => void;
    answer: any;
    isTeacher: boolean;
    isFullscreen: boolean;
    fontSizeScale: string;
    presentationTheme?: string;
    stepIndex?: number;
}) {
    const [localRetry, setLocalRetry] = React.useState<boolean>(false);
    const [retryAnswer, setRetryAnswer] = React.useState<string | null>(null);

    React.useEffect(() => {
        setLocalRetry(false);
        setRetryAnswer(null);
    }, [step]);

    const effectiveAnswer = localRetry ? retryAnswer : answer?.answer;
    const isRevealed = Boolean(effectiveAnswer);
    const themeStyles = getEvaluationStepTheme(presentationTheme, stepIndex + 2);

    const getFitbSentenceFont = () => {
        if (!isTeacher) return isFullscreen ? "text-xl md:text-3xl" : "text-lg md:text-2xl";
        if (fontSizeScale === 'xl' || fontSizeScale === 'huge') return "text-4xl sm:text-5xl md:text-6xl";
        if (fontSizeScale === 'lg') return "text-3xl sm:text-4xl md:text-5xl";
        if (fontSizeScale === 'xs') return "text-2xl md:text-3xl";
        return "text-2xl sm:text-4xl md:text-[2.75rem]";
    };

    const getFitbOptionFont = () => {
        if (!isTeacher) return "p-2.5 sm:p-5 text-[15px] sm:text-lg min-h-[3.25rem] sm:min-h-[4.25rem]";
        if (fontSizeScale === 'xl' || fontSizeScale === 'huge') return "text-2xl sm:text-3xl md:text-4xl lg:text-5xl p-6 sm:p-8 md:p-10 min-h-[6rem] md:min-h-[7.5rem]";
        if (fontSizeScale === 'lg') return "text-xl sm:text-2xl md:text-3xl lg:text-4xl p-5 sm:p-7 md:p-8 min-h-[5.5rem] md:min-h-[7rem]";
        if (fontSizeScale === 'xs') return "text-lg md:text-xl p-4 min-h-[4rem]";
        return "text-xl sm:text-2xl md:text-3xl p-5 sm:p-6 md:p-7 min-h-[5rem] md:min-h-[6rem]";
    };

    const getFitbBadgeSize = () => {
        if (!isTeacher) return "h-8 w-8 text-xs sm:h-10 sm:w-10 sm:text-base mr-2.5 sm:mr-3";
        if (fontSizeScale === 'xl' || fontSizeScale === 'huge') return "h-14 w-14 sm:h-16 sm:w-16 md:h-20 md:w-20 text-2xl sm:text-3xl md:text-4xl mr-4 md:mr-6";
        if (fontSizeScale === 'lg') return "h-12 w-12 sm:h-14 sm:w-14 md:h-16 md:w-16 text-xl sm:text-2xl md:text-3xl mr-4 md:mr-5";
        if (fontSizeScale === 'xs') return "h-10 w-10 text-lg mr-3";
        return "h-12 w-12 sm:h-14 sm:w-14 text-xl sm:text-2xl mr-4";
    };

    const handleOptionClick = (option: string) => {
        if (isRevealed) return;
        if (localRetry) {
            setRetryAnswer(option);
            playSound(option === step.correctAnswer ? 'correct' : 'incorrect');
        }
        onAnswer(option);
    };

    const sentenceParts = (step.sentenceWithBlank || '').split('___');
    const filledWord = isRevealed ? step.correctAnswer : (effectiveAnswer || '________');

    return (
        <EvaluationThemeArena
            themeStyles={themeStyles}
            badgeIcon="🧩"
            badgeLabel="Boşluk Doldurma"
            isTeacher={isTeacher}
            isRevealed={isRevealed}
            onRetry={() => { setRetryAnswer(null); setLocalRetry(true); }}
            explanation={step.explanation}
            cardContent={
                <h3 className={cn("font-black leading-relaxed tracking-wide", themeStyles.questionTextClass, getFitbSentenceFont())}>
                    {sentenceParts.length > 1 ? (
                        <>
                            {sentenceParts[0]}
                            <span className={cn(
                                "inline-block mx-1 sm:mx-2 px-2.5 sm:px-4 py-0.5 max-w-full break-words align-middle rounded-xl border-2 border-b-4 transition-all",
                                isRevealed
                                    ? "bg-[#22a866] text-white border-[#12663d]"
                                    : themeStyles.blankUnfilledClass
                            )}>
                                {filledWord}
                            </span>
                            {sentenceParts.slice(1).join('___')}
                        </>
                    ) : (
                        step.sentenceWithBlank
                    )}
                </h3>
            }
        >
            <div className="grid gap-2 sm:gap-4 md:gap-5 grid-cols-1 sm:grid-cols-2">
                {(step.options || []).map((option, index) => {
                    const isCorrect = option === step.correctAnswer;
                    const isSelected = effectiveAnswer === option;
                    const tileTheme = themeStyles.optionTiles[index % themeStyles.optionTiles.length];

                    return (
                        <motion.div
                            key={index}
                            whileHover={!isRevealed ? { scale: 1.015, y: -2 } : {}}
                            whileTap={!isRevealed ? { scale: 0.985 } : {}}
                            className={cn("w-full h-full", isRevealed && isSelected && !isCorrect && "animate-shake")}
                        >
                            <button
                                type="button"
                                className={cn(
                                    "w-full h-full flex items-center justify-start text-left whitespace-normal rounded-2xl md:rounded-[22px] border-2 border-b-[6px] transition-all duration-200 font-black",
                                    !isRevealed ? "cursor-pointer active:translate-y-0.5" : "cursor-default",
                                    getFitbOptionFont(),
                                    !isRevealed && tileTheme.card,
                                    isRevealed && isCorrect && themeStyles.revealedCorrectClass,
                                    isRevealed && isSelected && !isCorrect && themeStyles.revealedWrongClass,
                                    isRevealed && !isSelected && !isCorrect && themeStyles.revealedDimmedClass
                                )}
                                onClick={() => handleOptionClick(option)}
                                disabled={isRevealed}
                            >
                                <span className={cn(
                                    "flex shrink-0 items-center justify-center rounded-xl md:rounded-2xl font-black border-2",
                                    getFitbBadgeSize(),
                                    !isRevealed ? tileTheme.badge : (isSelected || isCorrect) ? themeStyles.revealedBadgeClass : "bg-black/10 text-current border-current/25"
                                )}>
                                    {String.fromCharCode(65 + index)}
                                </span>
                                <span className="flex-1 min-w-0 break-words [overflow-wrap:anywhere] leading-snug">{option}</span>
                                {isRevealed && isCorrect && <CheckCircle2 className="w-7 h-7 text-white flex-shrink-0 ml-2" />}
                                {isRevealed && isSelected && !isCorrect && <XCircle className="w-7 h-7 text-white flex-shrink-0 ml-2" />}
                            </button>
                        </motion.div>
                    );
                })}
            </div>
        </EvaluationThemeArena>
    );
}

export function getEmbedUrl(url: string): string {
    if (!url) return '';
    try {
        const urlObj = new URL(url);
        if (urlObj.hostname.includes('youtube.com')) {
            const videoId = urlObj.searchParams.get('v');
            if (videoId) return `https://www.youtube.com/embed/${videoId}`;
        }
        if (urlObj.hostname.includes('youtu.be')) {
            const videoId = urlObj.pathname.slice(1);
            if (videoId) return `https://www.youtube.com/embed/${videoId}`;
        }
        if (urlObj.hostname.includes('vimeo.com')) {
            const videoId = urlObj.pathname.split('/').pop();
            if (videoId && !isNaN(parseInt(videoId))) {
                return `https://player.vimeo.com/video/${videoId}`;
            }
        }
    } catch (e) {
        return url; 
    }
    return url; 
}

export function StepContent({ 
    step, answer, onAnswer, onCorrectAndNext, stepAnswers, topic, courseId, unitId, courseTitle, unitTitle, isFullscreen, 
    revealedSentencesCount, flippedCards, flippedAnagramCards, onCardFlip, onSlideScrolledToEnd, onAllSlidesViewed, onSlideProgress, onMultiAnswer, onAllTfAnswered,
    onAnimationStart, onAnimationEnd,
    isVisualMaximized,
    onToggleVisualMaximize,
    isSingleCardMode,
    animationSpeed = 'off',
    fontSizeScale = 'normal',
    hideUI = false,
    onNextStep,
    onPrevStep,
    onJumpToStep,
    onStepCompleted,
    currentStepIndex,
    isTeacher: propIsTeacher,
    presentationTheme = 'sketchnote',
    presentationFont = 'sketchnote',
    isAutoReadEnabled = false,
    slideLayoutMode = 'auto'
}: any) {
    const authIsTeacher = useTeacherMode();
    const { user } = useAuth();
    const isTeacher = typeof propIsTeacher === 'boolean' ? propIsTeacher : authIsTeacher;
    const isLight = presentationTheme === 'clean-light' || presentationTheme === 'sketchnote' || presentationTheme === 'editorial-gold' || presentationTheme === 'warm-paper' || presentationTheme === 'nordic-slate';

    const renderContent = () => {
        if(step.isPublished === false && !isTeacher) {
            return (
                <div className={cn(
                    "flex flex-col items-center justify-center h-full text-center p-6 sm:p-8 border-2 rounded-3xl",
                    isLight ? "bg-white border-slate-200 text-slate-900" : "bg-slate-900/60 border-white/10 text-white backdrop-blur-xl"
                )}>
                    <Lock className="h-14 w-14 text-slate-400 mb-4 animate-pulse" />
                    <h2 className="text-xl sm:text-2xl font-black mb-2">Bu İçerik Henüz Aktif Değil</h2>
                    <p className={cn("text-sm mb-6", isLight ? "text-slate-600" : "text-slate-400")}>Bu adım henüz öğretmeniniz tarafından yayınlanmadı.</p>
                    {onNextStep && (
                        <button
                            type="button"
                            onClick={onNextStep}
                            className="px-5 py-2.5 rounded-2xl bg-gradient-to-r from-indigo-600 via-purple-600 to-pink-600 hover:opacity-90 active:scale-95 text-white font-black text-sm flex items-center gap-2 shadow-lg shadow-indigo-600/30 cursor-pointer"
                        >
                            <span>Sonraki Adıma Geç</span>
                            <ArrowRight className="w-4 h-4 stroke-[2.5]" />
                        </button>
                    )}
                </div>
            );
        }

        switch (step.type) {
            case 'topicOutline':
            case 'summaryOverview':
                return (
                    <TopicOutlinePlayer 
                        step={step as TopicOutlineStep} 
                        isFullscreen={isFullscreen} 
                        fontSizeScale={fontSizeScale}
                        currentStepIndex={currentStepIndex}
                        allSteps={topic?.steps || []}
                        onJumpToStep={isTeacher ? onJumpToStep : undefined}
                        onNextStep={onNextStep}
                        isTeacher={isTeacher}
                        presentationTheme={presentationTheme}
                        presentationFont={presentationFont}
                    />
                );
            case 'hookQuestion':
                return <HookQuestionPlayer step={step as HookQuestionStep} isFullscreen={isFullscreen} fontSizeScale={fontSizeScale} isTeacher={isTeacher} presentationTheme={presentationTheme} presentationFont={presentationFont} />;
            case 'openEndedQuestions':
                return <OpenEndedQuestionsPlayer step={step as OpenEndedQuestionsStep} isFullscreen={isFullscreen} fontSizeScale={fontSizeScale} isTeacher={isTeacher} presentationTheme={presentationTheme} presentationFont={presentationFont} />;
            case 'clozeParagraph':
                return <ClozeParagraphPlayer step={step as ClozeParagraphStep} isFullscreen={isFullscreen} fontSizeScale={fontSizeScale} isTeacher={isTeacher} presentationTheme={presentationTheme} onCompleted={() => onStepCompleted?.()} />;
            case 'categorySort':
                return (
                    <CategorySortingPlayer 
                        step={step as CategorySortStep} 
                        isFullscreen={isFullscreen} 
                        fontSizeScale={fontSizeScale} 
                        isTeacher={isTeacher}
                        presentationTheme={presentationTheme} 
                        courseId={courseId}
                        unitId={unitId}
                        topicId={topic?.id}
                        onCompleted={() => onStepCompleted?.()}
                    />
                );
            case 'notebookNote':
                return (
                    <NotebookNotePlayer
                        step={step as NotebookNoteStep}
                        isFullscreen={isFullscreen}
                        fontSizeScale={fontSizeScale}
                        isTeacher={isTeacher}
                        presentationTheme={presentationTheme}
                        presentationFont={presentationFont}
                        courseName={courseTitle}
                        unitName={unitTitle}
                        topicTitle={topic?.title}
                    />
                );
            case 'processFlow':
                return <ProcessFlowPlayer step={step as ProcessFlowStep} isFullscreen={isFullscreen} fontSizeScale={fontSizeScale} isTeacher={isTeacher} presentationTheme={presentationTheme} presentationFont={presentationFont} />;
            case 'conceptMatrix':
                return <ConceptMatrixPlayer step={step as ConceptMatrixStep} isFullscreen={isFullscreen} fontSizeScale={fontSizeScale} isTeacher={isTeacher} presentationTheme={presentationTheme} presentationFont={presentationFont} />;
            case 'categoryTable':
                return <CategoryTablePlayer step={step as CategoryTableStep} isFullscreen={isFullscreen} fontSizeScale={fontSizeScale} isTeacher={isTeacher} presentationTheme={presentationTheme} presentationFont={presentationFont} />;
            case 'conceptExplanation': {
                const isKeyConceptsOnly = typeof step.title === 'string'
                    ? !/açıklama|tanım/i.test(step.title)
                    : true;
                return (
                    <ConceptExplanationPlayer 
                        items={step.items || step.cards} 
                        step={step} 
                        revealedSentencesCount={revealedSentencesCount}
                        isFullscreen={isFullscreen} 
                        title={step.title} 
                        isSingleCardMode={isSingleCardMode} 
                        fontSizeScale={fontSizeScale} 
                        isTeacher={isTeacher}
                        presentationTheme={presentationTheme}
                        presentationFont={presentationFont}
                        isAutoReadEnabled={isAutoReadEnabled}
                        conceptsOnly={isKeyConceptsOnly}
                    />
                );
            }
            case 'content':
            case 'objectiveList':
            case 'accordion': {
                // Başlıkta kavram veya anahtar geçiyorsa (örneğin "Anahtar Kavramlar (Veri Bankası)"), items, cards veya content doluysa ConceptExplanationPlayer kullanılır
                const isConceptStep = typeof step.title === 'string' && 
                    /kavram|anahtar/i.test(step.title) && 
                    !/hedef|kazan/i.test(step.title) &&
                    step.type !== 'anagramFlashcard' && 
                    step.type !== 'conceptMap' &&
                    ((step.items && step.items.length > 0) || (step.cards && step.cards.length > 0) || (typeof step.content === 'string' && step.content.trim().length > 0));

                if (isConceptStep) {
                    const isKeyConceptsOnly = /anahtar\s+kavram/i.test(step.title) && !/açıklama|tanım/i.test(step.title);
                    return (
                        <ConceptExplanationPlayer 
                            items={step.items || step.cards} 
                            step={step} 
                            revealedSentencesCount={revealedSentencesCount}
                            isFullscreen={isFullscreen} 
                            title={step.title} 
                            isSingleCardMode={isSingleCardMode} 
                            fontSizeScale={fontSizeScale} 
                            isTeacher={isTeacher}
                            presentationTheme={presentationTheme}
                            presentationFont={presentationFont}
                            isAutoReadEnabled={isAutoReadEnabled}
                            conceptsOnly={isKeyConceptsOnly}
                        />
                    );
                }
                return <ContentListPlayer step={step} revealedSentencesCount={revealedSentencesCount} isFullscreen={isFullscreen} onAnimationStart={onAnimationStart} onAnimationEnd={onAnimationEnd} isSingleCardMode={isSingleCardMode} animationSpeed={animationSpeed} fontSizeScale={fontSizeScale} isTeacher={isTeacher} presentationTheme={presentationTheme} presentationFont={presentationFont} isAutoReadEnabled={isAutoReadEnabled} slideLayoutMode={slideLayoutMode} />;
            }
            case 'visual':
                return (
                      <div className="w-full h-full p-0 md:p-2">
                        <VisualPlayer 
                            step={step as VisualStep} 
                            isMaximized={isVisualMaximized} 
                            onToggleMaximize={onToggleVisualMaximize}
                        />
                      </div>
                );
            case 'iframe':
                 return <div className="h-full p-4"><iframe src={(step as IframeStep).url} title={step.title} className={cn("w-full border-0 rounded-3xl shadow-xl bg-white border border-slate-200", "h-full")} allowFullScreen></iframe></div>
            
            case 'htmlSlide':
                 return (
                     <HtmlSlidePlayer
                         step={step}
                         onSlideScrolledToEnd={onSlideScrolledToEnd}
                         presentationTheme={presentationTheme}
                         fontSizeScale={fontSizeScale}
                         isTeacher={isTeacher}
                     />
                 );

            case 'pdfSlide':
                 return <PdfSlidePlayer 
                     step={step as PdfSlideStep} 
                     isFullscreen={isFullscreen} 
                     isTeacher={isTeacher} 
                     hasBottomDock={Boolean(!hideUI)} 
                     onNextStep={onNextStep}
                     onPrevStep={onPrevStep}
                     onAllPagesViewed={onAllSlidesViewed}
                     onSlideProgress={onSlideProgress}
                 />
            
            case 'activityLink':
                const activityStep = step as ActivityLinkStep;
                const effectiveUnitId = activityStep.unitId || unitId || '';
                const rawTopicId = activityStep.topicId || topic?.id || '';
                const cleanTopicId = (rawTopicId && rawTopicId !== effectiveUnitId && rawTopicId !== 'preview-topic' && rawTopicId !== 'unit-flow')
                    ? rawTopicId 
                    : '';

                const params = new URLSearchParams({
                    courseId: activityStep.courseId || courseId || '',
                    unitId: effectiveUnitId,
                    topicId: cleanTopicId,
                    courseName: courseTitle || '',
                    unitName: unitTitle || '',
                    topicName: topic?.title || '',
                    embedded: 'true', 
                    autoStart: 'true'
                });
                const activityUrl = `${activityStep.activityType}?${params.toString()}`;
                const isActivityCompleted = isTeacher || Boolean(answer?.completed);
                return (
                    <div className="absolute inset-0 w-full h-full z-40 bg-slate-950 flex flex-col">
                        <div className={cn(
                            "items-center justify-between gap-2 px-2.5 sm:px-4 py-1.5 sm:py-2 bg-slate-900/95 border-b border-white/10 backdrop-blur-md z-50 shrink-0",
                            isTeacher ? "flex" : "hidden md:flex"
                        )}>
                            <div className="flex-1 min-w-0 flex items-center justify-start sm:justify-center gap-2 text-center">
                                <span className="p-1.5 rounded-lg bg-orange-500/20 text-orange-400 border border-orange-500/30 shrink-0">
                                    <Gamepad2 className="w-4 h-4" />
                                </span>
                                <span className="font-bold text-xs sm:text-sm text-white truncate">
                                    {activityStep.activityLabel || activityStep.title}
                                </span>
                            </div>
                            <div className="flex items-center gap-2 sm:gap-3 shrink-0">
                                {isTeacher ? (
                                    <>
                                        <span className="text-[11px] text-slate-400 hidden md:inline">
                                            Etkinlik bittiğinde veya devam etmek için sonraki adıma geçebilirsiniz.
                                        </span>
                                        {onNextStep && (
                                            <button
                                                type="button"
                                                onClick={onNextStep}
                                                className="px-3.5 py-1.5 rounded-xl bg-gradient-to-r from-indigo-600 via-purple-600 to-pink-600 hover:opacity-90 active:scale-95 text-white font-black text-xs flex items-center gap-1.5 transition-all shadow-md shadow-indigo-600/30 cursor-pointer"
                                                title="Sonraki Adıma Geç"
                                            >
                                                <span>Sonraki Adım</span>
                                                <ArrowRight className="w-3.5 h-3.5 stroke-[2.5]" />
                                            </button>
                                        )}
                                    </>
                                ) : (
                                    <span
                                        className={cn(
                                            "inline-flex items-center gap-1 rounded-lg border px-2 py-1.5 text-[10px] sm:text-[11px] font-black whitespace-nowrap",
                                            isActivityCompleted
                                                ? "bg-emerald-500/15 border-emerald-500/35 text-emerald-300"
                                                : "bg-amber-500/10 border-amber-500/30 text-amber-300"
                                        )}
                                    >
                                        {isActivityCompleted ? (
                                            <>
                                                <CheckCircle2 className="w-3.5 h-3.5" />
                                                Tamamlandı
                                            </>
                                        ) : (
                                            <>
                                                <Lock className="w-3.5 h-3.5" />
                                                Etkinliği Tamamla
                                            </>
                                        )}
                                    </span>
                                )}
                            </div>
                        </div>
                        <iframe
                             src={activityUrl}
                             title={activityStep.activityLabel || activityStep.title}
                             className="w-full flex-1 border-0 bg-white"
                             allow="accelerometer; autoplay; clipboard-write; encrypted-media; gyroscope; picture-in-picture; web-share"
                             allowFullScreen
                             loading="lazy"
                        />
                    </div>
                );

            case 'flashcard':
                return <FlashcardPlayer step={step as FlashcardStep} flippedCards={flippedCards} onCardFlip={onCardFlip} isFullscreen={isFullscreen} fontSizeScale={fontSizeScale} isTeacher={isTeacher} presentationTheme={presentationTheme} presentationFont={presentationFont} />;
            case 'anagramFlashcard':
                return <AnagramFlashcardPlayer step={step as AnagramFlashcardStep} flippedCards={flippedAnagramCards} onCardFlip={onCardFlip} isFullscreen={isFullscreen} fontSizeScale={fontSizeScale} isTeacher={isTeacher} presentationTheme={presentationTheme} presentationFont={presentationFont} />;
            case 'trueFalseList':
                 return <InteractiveTrueFalseList step={step as TrueFalseListStep} isFullscreen={isFullscreen || false} answers={stepAnswers || {}} onAnswer={onMultiAnswer} onAllAnswered={onAllTfAnswered} fontSizeScale={fontSizeScale} isTeacher={isTeacher} presentationTheme={presentationTheme} presentationFont={presentationFont} />;
            case 'conceptMap':
                 return <ConceptMapPlayer step={step as ConceptMapStep} isFullscreen={isFullscreen} presentationTheme={presentationTheme} />; 
            case 'video': {
                const videoStep = step as VideoStep;
                const embedUrl = getEmbedUrl(videoStep.url);
                return (
                    <div className="w-full h-full flex flex-col items-center justify-center p-3 sm:p-4">
                        <div className={cn("w-full aspect-video rounded-2xl sm:rounded-3xl overflow-hidden shadow-2xl border-4 border-white bg-black", isTeacher ? "max-w-5xl" : "max-w-6xl")}>
                            <iframe 
                                src={embedUrl} 
                                title={videoStep.title} 
                                allow="accelerometer; autoplay; clipboard-write; encrypted-media; gyroscope; picture-in-picture" 
                                allowFullScreen 
                                className="w-full h-full"
                            ></iframe>
                        </div>
                         {videoStep.description && (
                             <p className={cn(
                                 "mt-4 sm:mt-6 text-center font-medium max-w-5xl px-2",
                                 isTeacher
                                     ? (isLight ? "text-2xl sm:text-3xl text-slate-700" : "text-2xl sm:text-3xl text-slate-300")
                                     : (isLight ? "text-sm sm:text-base text-slate-700" : "text-sm sm:text-base text-slate-300")
                             )}>
                                 {videoStep.description}
                             </p>
                         )}
                    </div>
                );
            }
            case 'mcq':
                return (
                    <McqStepView
                        step={step as McqStep}
                        onAnswer={onAnswer}
                        answer={answer}
                        isTeacher={isTeacher}
                        isFullscreen={isFullscreen}
                        fontSizeScale={fontSizeScale}
                        presentationTheme={presentationTheme}
                        stepIndex={currentStepIndex ?? 0}
                    />
                );
            case 'tf':
                return (
                    <TfStepView
                        step={step as TfStep}
                        onAnswer={onAnswer}
                        answer={answer}
                        isTeacher={isTeacher}
                        isFullscreen={isFullscreen}
                        fontSizeScale={fontSizeScale}
                        presentationTheme={presentationTheme}
                        stepIndex={currentStepIndex ?? 0}
                    />
                );
            case 'fitb':
                return (
                    <FitbStepView
                        step={step as FitbStep}
                        onAnswer={onAnswer}
                        answer={answer}
                        isTeacher={isTeacher}
                        isFullscreen={isFullscreen}
                        fontSizeScale={fontSizeScale}
                        presentationTheme={presentationTheme}
                        stepIndex={currentStepIndex ?? 0}
                    />
                );
            case 'anagram': 
                return <AnagramGame step={step as AnagramStep} onAnswer={onAnswer} answer={answer} isAnswerRevealed={!!answer} onCorrectAndNext={isTeacher ? () => {} : onCorrectAndNext} isTeacher={isTeacher} isFullscreen={isFullscreen} paletteIndex={currentStepIndex ?? 0} presentationTheme={presentationTheme} />;
            
            case 'anagramGame': 
            case 'kelimeDahasi': 
                 return (
                     <AnagramGamePlayer 
                         step={step as AnagramGameStep} 
                         onAnswered={() => {
                             if (onAnswer) onAnswer("completed");
                         }} 
                         isTeacher={isTeacher} 
                         isFullscreen={isFullscreen}
                         presentationTheme={presentationTheme}
                     />
                 );

            case 'sentenceScramble': 
                return <SentenceScrambleGame step={step as SentenceScrambleStep} onAnswer={onAnswer} onCorrectAndNext={onCorrectAndNext} answer={answer} isAnswerRevealed={!!answer} isTeacher={isTeacher} fontSizeScale={fontSizeScale} isFullscreen={isFullscreen} presentationTheme={presentationTheme} />;
            
            case 'matching':
            case 'conceptMatching':
                return (
                    <MatchingPlayer 
                        step={step} 
                        onCompleted={() => {
                            if (onAnswer) onAnswer("completed");
                            if (onCorrectAndNext) setTimeout(onCorrectAndNext, 1200);
                        }} 
                        topicId={topic?.id}
                        isTeacher={isTeacher} 
                        isFullscreen={isFullscreen} 
                        fontSizeScale={fontSizeScale} 
                        presentationTheme={presentationTheme}
                        presentationFont={presentationFont}
                    />
                );

            case 'miniGame':
                return (
                    <MiniGamePlayer 
                        step={step as MiniGameStep} 
                        isSmartboard={isFullscreen} 
                        courseId={courseId}
                        unitId={unitId}
                        topicId={topic?.id}
                        presentationTheme={presentationTheme}
                        onGameCompleted={(payload) => {
                            if (onStepCompleted) onStepCompleted(getGameFlowXP(payload?.score));
                            if (user?.uid && user.role === 'student') {
                                recordGameMasteryAction({
                                    userId: user.uid,
                                    gamePath: 'ders-oyunu',
                                    topicId: topic?.id,
                                    topicTitle: topic?.title,
                                    courseId,
                                    courseName: courseTitle,
                                    unitId,
                                    unitName: unitTitle,
                                    correctCount: payload?.correctCount || 0,
                                    totalCount: payload?.totalCount || 0,
                                    score: payload?.score,
                                    missedItems: payload?.missedItems,
                                }).catch((masteryError) => {
                                    console.warn('Ustalık kaydı uyarısı:', masteryError);
                                });
                            }
                        }}
                    />
                );
            
            default: 
                // Bilinmeyen tip gelirse beyaz ekran yerine uyarı basar
                return (
                    <div className={cn(
                        "flex flex-col items-center justify-center h-full text-center p-6 sm:p-8 border-2 rounded-3xl",
                        isLight ? "bg-white border-slate-200 text-slate-900" : "bg-slate-900/60 border-white/10 text-white"
                    )}>
                        <AlertTriangle className="h-14 w-14 text-amber-500 mb-4" />
                        <h2 className="text-xl sm:text-2xl font-bold mb-2">İçerik Tipi Tanınamadı</h2>
                        <div className={cn("p-4 rounded-xl border font-mono text-sm shadow-sm", isLight ? "bg-slate-50 border-slate-200 text-slate-700" : "bg-white/5 border-white/10 text-slate-300")}>
                             Gelen Tip: <span className="text-rose-500 font-bold">"{step.type}"</span>
                        </div>
                    </div>
                );
        }
    }

    const isStepFullHeight = isTeacher || ['visual', 'htmlSlide', 'pdfSlide', 'iframe', 'activityLink', 'video', 'topicOutline', 'summaryOverview', 'categoryTable', 'hookQuestion', 'notebookNote', 'miniGame', 'categorySort', 'clozeParagraph', 'openEndedQuestions', 'mcq', 'tf', 'fitb', 'anagram', 'anagramGame', 'kelimeDahasi', 'sentenceScramble', 'processFlow', 'conceptMatrix'].includes(step?.type || '');

    return (
        <div className={cn("relative w-full", isStepFullHeight ? "h-full" : "min-h-full flex flex-col justify-start")}>
            {renderContent()}
        </div>
    );
}
