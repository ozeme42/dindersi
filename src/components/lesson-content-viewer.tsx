'use client';

import { useState, useEffect, useMemo, useCallback, useRef } from "react";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle, CardFooter, CardDescription } from "@/components/ui/card";
import { 
    ArrowLeft, ArrowRight, PartyPopper, Repeat, Gamepad2, Lightbulb, 
    CheckCircle2, XCircle, Link as LinkIcon, Layers, Star, 
    Check, Target, Zap, Sparkles, Feather, Leaf, Sun, Moon, Puzzle, Skull, Crosshair, 
    Shuffle, FolderKanban, MousePointerClick, Trophy, BrainCircuit, Video, Loader2, 
    CheckCircle, ArrowDownUp, Search, Coins, ClipboardCheck, Minus, Plus, X, History,
    Maximize2, Maximize, Minimize, AlertTriangle, FastForward, Lock, Crown, Gem, Flame, Quote,
    PenTool, Eraser, Highlighter, Undo, Trash2, ChevronUp, ChevronDown, ChevronLeft, ChevronRight, EyeOff, Palette, Pencil,
    RotateCw, RotateCcw, ZoomIn, ZoomOut, Grid2X2, Grid3X3, HelpCircle, MessageSquare,
    Play, Pause, Timer, Clock, Compass, BookOpen, FileText, ExternalLink,
    Volume2, VolumeX
} from 'lucide-react';
import type { 
    LessonStep, AnagramStep, SentenceScrambleStep, FitbStep, AccordionStep, IframeStep, 
    Topic, ActivityLinkStep, VisualStep, McqStep, TfStep, FlashcardStep, TrueFalseListStep, 
    HtmlSlideStep, PdfSlideStep, ContentStep, ConceptMapStep, ConceptMapData, AnagramFlashcardStep, 
    ConceptExplanationStep, ObjectiveListStep, VideoStep, Question, AnagramGameStep, HookQuestionStep,
    NotebookNoteStep, ProcessFlowStep, ConceptMatrixStep, CategoryTableStep, CategoryTableColumn,
    TopicOutlineStep, TopicOutlineItem
} from "@/lib/types";
import { useToast } from "@/hooks/use-toast";
import { useAutoFullscreen } from "@/hooks/use-auto-fullscreen";
import { cn, transformGoogleDriveImageUrl, shuffleQuestionOptionsBalanced } from "@/lib/utils";
import { AnimatePresence, motion } from "framer-motion";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import Image from "next/image";
import Link from 'next/link';
import { playSound } from "@/lib/audio-service";
import { useAuth } from "@/context/auth-context";
import { PresentationDrawingBoard } from "@/components/presentation-drawing-board";
import { PdfSlidePlayer } from "@/components/pdf-slide-player";
import { splitHtmlIntoSentences } from "./lesson-viewer/tts-helper";
import {
    isEditorialPresentationTheme,
    isLightPresentationTheme,
    type PresentationThemeId,
    type SlideLayoutMode,
} from "@/lib/presentation-themes";
import {
    LESSON_REWARDS,
    getAutoStudyStepReward,
    getGameFlowXP,
    getStudyStepReward,
    isDirectScoredLessonStep,
} from "@/lib/lesson-rewards";
import {
    clearLessonSession,
    clearLessonSessionLocal,
    pullLessonSession,
    readLegacyLessonStep,
    readLessonSession,
    writeLessonSessionLocal,
    writeLessonSessionRemote,
    type LessonSessionSnapshot,
} from "@/lib/lesson-session-progress";

// --- TİP TANIMLAMALARI ---
type LocalProgress = {
    answers: { [stepIndex: number]: any };
    score: number;
}

export type LessonContentViewerProps = {
    topic: Topic | null;
    courseId: string;
    unitId: string;
    courseTitle: string;
    unitTitle: string;
    onTopicComplete: (topicId: string, score: number) => void | Promise<unknown>;
    progress: LocalProgress | undefined;
    onProgressUpdate: (topicId: string, newProgress: LocalProgress) => void;
    isFullscreen: boolean;
    completeButtonText?: string; 
    onMultiAnswer?: (stepIndex: number, questionIndex: number, selectedAnswer: boolean) => void;
    onAllTfAnswered?: (stepIndex?: number) => void;
    isSingleCardMode?: boolean;
    animationSpeed?: 'off' | 'slow' | 'normal' | 'fast';
    fontSizeScale?: 'xs' | 'sm' | 'md' | 'lg' | 'xl' | 'normal' | 'huge';
    jumpToStep?: number | null;
    onJumpDone?: () => void;
    onStepIndexChange?: (index: number, total: number) => void;
    onOpenTools?: () => void;
    onOpenWheel?: () => void;
    showWheelButton?: boolean;
    onCloseWheelButton?: () => void;
    isTeacherMode?: boolean;
    isPerfMode?: boolean;
    presentationTheme?: PresentationThemeId;
    presentationFont?: 'sketchnote' | 'outfit' | 'poppins' | 'jakarta' | 'playfair';
    isAutoReadEnabled?: boolean;
    slideLayoutMode?: SlideLayoutMode;
    autoFullscreen?: boolean;
};

const useTeacherMode = () => {
    const { user } = useAuth();
    return user?.role === 'teacher' || user?.role === 'superadmin';
};

// --- MODÜLER BİLEŞEN VE YARDIMCI İÇERİKLER (src/components/lesson-viewer/) ---
export * from './lesson-viewer';
import { StepContent, DrawingCanvas } from './lesson-viewer';
import { StepShell } from './lesson-viewer/step-shell';
import { PresentationWoodenTray } from './presentation-wooden-tray';

export function getStepTypeBadge(type?: string): string {
    switch (type) {
        case 'topicOutline': return '📑 Konu Başlıkları';
        case 'hookQuestion': return '💭 Merak Sorusu';
        case 'content': return '📖 Anlatım';
        case 'objectiveList': return '🎯 Hedefler';
        case 'accordion': return '📚 Açılır Liste';
        case 'conceptExplanation': return '💡 Kavramlar';
        case 'notebookNote': return '✏️ Defter Notu';
        case 'processFlow': return '🪜 Süreç';
        case 'conceptMatrix': return '🔲 Konu Matrisi';
        case 'categoryTable': return '📊 Tablo';
        case 'conceptMap': return '🗺️ Kavram Haritası';
        case 'flashcard': return '🃏 Kavram Kartları';
        case 'anagramFlashcard': return '🔤 Anagram Kart';
        case 'mcq': return '❓ Çoktan Seçmeli';
        case 'tf': return '⚖️ Doğru / Yanlış';
        case 'trueFalseList': return '✅ D/Y Listesi';
        case 'fitb': return '🧩 Boşluk Doldurma';
        case 'clozeParagraph': return '📝 Paragraf';
        case 'sentenceScramble': return '🔀 Cümle Kur';
        case 'anagram':
        case 'anagramGame':
        case 'kelimeDahasi': return '🔠 Anagram';
        case 'matching':
        case 'conceptMatching': return '🔗 Eşleştirme';
        case 'categorySort': return '🗂️ Sınıflandırma';
        case 'openEndedQuestions': return '🗣️ Açık Uçlu';
        case 'miniGame':
        case 'activityLink': return '🎮 Etkinlik';
        case 'video': return '🎬 Video';
        case 'visual': return '🖼️ Görsel';
        case 'htmlSlide':
        case 'pdfSlide': return '📄 Sunu';
        default: return '📌 Slayt';
    }
}
/**
 * Tamamlanmadan sonraki adıma geçişi kilitlenecek oyun/etkinlik adımları.
 * (Akışta gizlenmezler; yalnızca öğrenci tamamlayınca ilerleme açılır.)
 */
export function isCompletionGatedGameStep(step: any): boolean {
    const type = String(step?.type || '');
    return ['activityLink', 'miniGame', 'anagramGame', 'kelimeDahasi', 'game', 'wordSearch'].includes(type);
}

// --- ANA EKRAN: LessonContentViewer ---

export function LessonContentViewer({
    topic,
    courseId,
    unitId,
    courseTitle,
    unitTitle,
    onTopicComplete,
    progress,
    onProgressUpdate,
    isFullscreen,
    completeButtonText, 
    onMultiAnswer,
    onAllTfAnswered,
    isSingleCardMode,
    animationSpeed = 'off',
    fontSizeScale = 'normal',
    jumpToStep,
    onJumpDone,
    onStepIndexChange,
    onOpenTools,
    onOpenWheel,
    showWheelButton,
    onCloseWheelButton,
    isTeacherMode,
    isPerfMode = (animationSpeed === 'off'),
    presentationTheme = 'editorial-gold',
    presentationFont = 'jakarta',
    isAutoReadEnabled = false,
    slideLayoutMode = 'auto',
    autoFullscreen = false
}: LessonContentViewerProps) {
    useAutoFullscreen(autoFullscreen);
    const { user } = useAuth();
    const authIsTeacher = useTeacherMode();
    const isTeacher = typeof isTeacherMode === 'boolean' ? isTeacherMode : authIsTeacher;
    const isGame3D = presentationTheme === 'game-3d';
    const isSketchnote = presentationTheme === 'sketchnote';
    const isEditorialGold = isEditorialPresentationTheme(presentationTheme);
    const isLightBoard = isLightPresentationTheme(presentationTheme) && !isGame3D;
    const isVibrantStudio = presentationTheme === 'vibrant-studio';
    const isCosmicDark = presentationTheme === 'cosmic-dark' || (!isLightBoard && !isVibrantStudio && !isGame3D);
    const { toast } = useToast();
      
    const [isAnimating, setIsAnimating] = useState(false);
    const [revealedSentencesCount, setRevealedSentencesCount] = useState(1);
    const [flippedCards, setFlippedCards] = useState<Set<number>>(new Set());
    const [flippedAnagramCards, setFlippedAnagramCards] = useState<Set<number>>(new Set());
    const [exploredCards, setExploredCards] = useState<Set<number>>(new Set());
    const [internalProgress, setInternalProgress] = useState<LocalProgress>(() => ({ answers: {}, score: 0 }));
    const internalProgressRef = useRef(internalProgress);
    internalProgressRef.current = internalProgress;
    const completionBonusAwardedRef = useRef(false);
    
    const [currentStepIndex, setCurrentStepIndex] = useState(0);
    const [direction, setDirection] = useState(1);
    const [isFinished, setIsFinished] = useState(false);
    const [completionStatus, setCompletionStatus] = useState<'idle' | 'saving' | 'saved' | 'error'>('idle');
    
    const [isVisualMaximized, setIsVisualMaximized] = useState(false);
      
    const [showResumeDialog, setShowResumeDialog] = useState(false);
    const [savedStepIndex, setSavedStepIndex] = useState<number | null>(null);
    const [playerStates, setPlayerStates] = useState<Record<number, any>>({});
    const [sessionReady, setSessionReady] = useState(false);
    const [hydrationVersion, setHydrationVersion] = useState(0);
    const sessionUpdatedAtRef = useRef(0);
    const lastSavedSessionCoreRef = useRef<string | null>(null);
    const skipPersistUntilRef = useRef(false);
    const sessionClearedRef = useRef(false);
    const sessionGenerationRef = useRef(0);
    const remoteSaveTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);
    const remoteSavePayloadRef = useRef<{ uid: string; topicId: string; snapshot: LessonSessionSnapshot | null } | null>(null);
    const [hideUI, setHideUI] = useState(false); // UI Gizleme State'i
    const userDockHiddenRef = useRef(false);
    const [isPdfSlideBarCollapsed, setIsPdfSlideBarCollapsed] = useState(true);
    const [isDockIdle, setIsDockIdle] = useState(false);
    const [isDockHovered, setIsDockHovered] = useState(false);

    // Sunum modunda hareketsiz kalınca alt dock'u yumuşakça süzerek sahneyi öne çıkar
    useEffect(() => {
        if (!isTeacher || hideUI || isDockHovered) {
            setIsDockIdle(false);
            return;
        }
        let timer = setTimeout(() => setIsDockIdle(true), 4500);
        const wakeDock = () => {
            setIsDockIdle(false);
            clearTimeout(timer);
            timer = setTimeout(() => setIsDockIdle(true), 4500);
        };
        window.addEventListener('pointermove', wakeDock, { passive: true });
        window.addEventListener('keydown', wakeDock);
        window.addEventListener('touchstart', wakeDock, { passive: true });
        return () => {
            clearTimeout(timer);
            window.removeEventListener('pointermove', wakeDock);
            window.removeEventListener('keydown', wakeDock);
            window.removeEventListener('touchstart', wakeDock);
        };
    }, [isTeacher, hideUI, isDockHovered]);

    // Mobil / tablet ekran tespiti (oyunlu adımları mobilde gizlemek için)
    const checkIsMobileScreen = () => {
        if (typeof window === 'undefined') return false;
        const isNarrow = window.innerWidth < 1024;
        const isMobileUA = /Android|webOS|iPhone|iPad|iPod|BlackBerry|IEMobile|Opera Mini/i.test(navigator.userAgent || '');
        const isTouch = ('ontouchstart' in window) || (navigator.maxTouchPoints > 0);
        return isNarrow || (isMobileUA && isTouch);
    };

    const [isMobile, setIsMobile] = useState<boolean>(() => checkIsMobileScreen());

    useEffect(() => {
        const handleResize = () => {
            setIsMobile(checkIsMobileScreen());
        };
        handleResize();
        window.addEventListener('resize', handleResize);
        return () => window.removeEventListener('resize', handleResize);
    }, []);

    // Mobil dokunmatik kaydırma (swipe) referansları
    const touchStartX = useRef<number | null>(null);
    const touchStartY = useRef<number | null>(null);

    // Tam ekran durumu takibi
    const [isDocFullscreen, setIsDocFullscreen] = useState(false);
    useEffect(() => {
        const handleFs = () => {
            setIsDocFullscreen(!!document.fullscreenElement);
        };
        handleFs();
        document.addEventListener('fullscreenchange', handleFs);
        return () => document.removeEventListener('fullscreenchange', handleFs);
    }, []);

    const toggleDocFullscreen = () => {
        if (!document.fullscreenElement) {
            if (document.documentElement.requestFullscreen) {
                document.documentElement.requestFullscreen().catch(() => {});
            }
        } else {
            if (document.exitFullscreen) {
                document.exitFullscreen().catch(() => {});
            }
        }
    };

    // Steps ve CurrentStep tanımları (öğrencilere yalnızca yayında olmayan adımlar gizlenir)
    const rawSteps = useMemo(() => {
        if (!topic?.steps) return [];
        const visible = topic.steps.filter(s => {
            const isPublished = (s.isPublished ?? true) || isTeacher;
            if (!isPublished) return false;
            return true;
        });
        // Öğretmen alanları (teacherNote / durationMinutes) öğrenci tarafına asla taşınmaz
        if (isTeacher) return visible;
        return visible.map(s => {
            if ((s as any).teacherNote === undefined && (s as any).durationMinutes === undefined) return s;
            const { teacherNote: _teacherNote, durationMinutes: _durationMinutes, ...rest } = s as any;
            return rest as LessonStep;
        });
    }, [topic, isTeacher]);

    // Ardışık mcq/fitb adımlarında şıkları dengeli ve üst üste aynı harf (A/B/C/D) gelmeyecek şekilde karıştır
    const [shuffledStepOptions, setShuffledStepOptions] = useState<Record<number, string[]>>({});
    useEffect(() => {
        const quizEntries = rawSteps
            .map((s, idx) => ({ s, idx }))
            .filter(({ s }) => (s.type === 'mcq' || s.type === 'fitb') && Array.isArray((s as any).options) && (s as any).options.length >= 2);
        if (quizEntries.length === 0) {
            setShuffledStepOptions({});
            return;
        }
        const balanced = shuffleQuestionOptionsBalanced(
            quizEntries.map(({ s }) => ({
                options: (s as any).options as string[],
                correctAnswer: (s as any).correctAnswer as string,
            }))
        );
        const nextMap: Record<number, string[]> = {};
        quizEntries.forEach(({ idx }, i) => {
            if (balanced[i]?.options) nextMap[idx] = balanced[i].options!;
        });
        setShuffledStepOptions(nextMap);
    }, [rawSteps]);

    const steps = useMemo(() => {
        if (Object.keys(shuffledStepOptions).length === 0) return rawSteps;
        return rawSteps.map((s, idx) =>
            shuffledStepOptions[idx] ? { ...s, options: shuffledStepOptions[idx] } : s
        );
    }, [rawSteps, shuffledStepOptions]);

    // Adım sayısı değiştiğinde veya oyunlar filtrelendiğinde taşmayı önle
    useEffect(() => {
        if (steps.length > 0 && currentStepIndex >= steps.length) {
            setCurrentStepIndex(Math.max(0, steps.length - 1));
        }
    }, [steps.length, currentStepIndex]);

    const onStepIndexChangeRef = useRef(onStepIndexChange);
    useEffect(() => {
        onStepIndexChangeRef.current = onStepIndexChange;
    }, [onStepIndexChange]);

    // Jump to Step command from parent
    useEffect(() => {
        if (typeof jumpToStep === 'number' && jumpToStep >= 0 && jumpToStep < steps.length && jumpToStep !== currentStepIndex) {
            setDirection(jumpToStep > currentStepIndex ? 1 : -1);
            setCurrentStepIndex(jumpToStep);
            setRevealedSentencesCount(1);
            setFlippedCards(new Set());
            setFlippedAnagramCards(new Set());
            setExploredCards(new Set());
            onJumpDone?.();
        }
    }, [jumpToStep, steps.length, currentStepIndex, onJumpDone]);

    // Notify parent only when step index or total steps count actually change
    const prevNotifiedRef = useRef<{ index: number; total: number }>({ index: -1, total: -1 });
    useEffect(() => {
        if (prevNotifiedRef.current.index !== currentStepIndex || prevNotifiedRef.current.total !== steps.length) {
            prevNotifiedRef.current = { index: currentStepIndex, total: steps.length };
            onStepIndexChangeRef.current?.(currentStepIndex, steps.length);
        }
    }, [currentStepIndex, steps.length]);

    const currentStep = useMemo(() => steps[currentStepIndex], [steps, currentStepIndex]);

    const hasStepMedia = (Array.isArray((currentStep as any)?.images) && (currentStep as any).images.some(Boolean)) || Boolean((currentStep as any)?.imageUrl);
    const isVisualContentStep = isTeacher && currentStep?.type === 'content' && hasStepMedia;

    // Görsel veya HTML Slide adımı mı?
    const isGameSlideStep = isTeacher && ['activityLink', 'miniGame', 'anagram', 'anagramGame', 'kelimeDahasi', 'sentenceScramble', 'matching', 'conceptMatching'].includes(currentStep?.type || '');
    const isImmersiveStep = ['visual', 'htmlSlide', 'pdfSlide'].includes(currentStep?.type || '') || isGameSlideStep || isVisualContentStep;
    const isHtmlSlideStep = currentStep?.type === 'htmlSlide';
    const isPdfStep = currentStep?.type === 'pdfSlide';

    useEffect(() => {
        setIsVisualMaximized(currentStep?.type === 'visual' && !isMobile);
    }, [currentStep?.type, currentStepIndex, isMobile]);

    const topicId = topic?.id || '';
    const stepsLengthRef = useRef(steps.length);
    stepsLengthRef.current = steps.length;

    const applySessionSnapshot = useCallback((snapshot: LessonSessionSnapshot, totalSteps: number) => {
        const maxIndex = totalSteps > 0 ? totalSteps - 1 : snapshot.currentStepIndex;
        const clampedIndex = Math.max(0, Math.min(snapshot.currentStepIndex, Math.max(0, maxIndex)));
        const answers = snapshot.answers || {};
        const nextPlayerStates = snapshot.playerStates || {};
        const core = {
            currentStepIndex: clampedIndex,
            answers,
            score: snapshot.score || 0,
            revealedSentencesCount: Math.max(1, snapshot.revealedSentencesCount || 1),
            flippedCards: snapshot.flippedCards || [],
            flippedAnagramCards: snapshot.flippedAnagramCards || [],
            exploredCards: snapshot.exploredCards || [],
            playerStates: nextPlayerStates,
            isFinished: Boolean(snapshot.isFinished),
        };
        lastSavedSessionCoreRef.current = JSON.stringify(core);
        sessionUpdatedAtRef.current = snapshot.updatedAt || 0;
        setCurrentStepIndex(clampedIndex);
        setInternalProgress({ answers, score: core.score });
        completionBonusAwardedRef.current = core.isFinished;
        setRevealedSentencesCount(core.revealedSentencesCount);
        setFlippedCards(new Set(core.flippedCards));
        setFlippedAnagramCards(new Set(core.flippedAnagramCards));
        setExploredCards(new Set(core.exploredCards));
        setPlayerStates(nextPlayerStates);
        setIsFinished(core.isFinished);
        setCompletionStatus('idle');
        setIsAnimating(false);
        setIsVisualMaximized(false);
    }, []);

    // Oturum Geri Yükleme Mantığı (yerel anında + Firestore'dan cihazlar arası)
    useEffect(() => {
        if (!topicId) return;
        let cancelled = false;
        const generation = ++sessionGenerationRef.current;
        skipPersistUntilRef.current = true;

        if (isTeacher) {
            setShowResumeDialog(false);
            setSavedStepIndex(null);
            setCompletionStatus('idle');
            setCurrentStepIndex(0);
            setInternalProgress({ answers: {}, score: 0 });
            completionBonusAwardedRef.current = false;
            setIsFinished(false);
            setRevealedSentencesCount(1);
            setFlippedCards(new Set());
            setFlippedAnagramCards(new Set());
            setExploredCards(new Set());
            setPlayerStates({});
            setIsAnimating(false);
            setIsVisualMaximized(false);
            lastSavedSessionCoreRef.current = null;
            sessionUpdatedAtRef.current = 0;
            setSessionReady(true);
            return;
        }

        const localSnapshot = readLessonSession(user?.uid, topicId);
        if (localSnapshot) {
            applySessionSnapshot(localSnapshot, stepsLengthRef.current);
            setHydrationVersion(prev => prev + 1);
            const clamped = stepsLengthRef.current > 0
                ? Math.min(localSnapshot.currentStepIndex, Math.max(0, stepsLengthRef.current - 1))
                : localSnapshot.currentStepIndex;
            if (clamped > 0 && !localSnapshot.isFinished) {
                setSavedStepIndex(clamped);
                setShowResumeDialog(true);
            } else {
                setSavedStepIndex(null);
                setShowResumeDialog(false);
            }
        } else {
            const legacyStep = readLegacyLessonStep(user?.uid, topicId);
            setShowResumeDialog(false);
            setSavedStepIndex(null);
            setCompletionStatus('idle');
            setCurrentStepIndex(0);
            setInternalProgress({ answers: {}, score: 0 });
            completionBonusAwardedRef.current = false;
            setIsFinished(false);
            setRevealedSentencesCount(1);
            setFlippedCards(new Set());
            setFlippedAnagramCards(new Set());
            setExploredCards(new Set());
            setPlayerStates({});
            setIsAnimating(false);
            setIsVisualMaximized(false);
            lastSavedSessionCoreRef.current = JSON.stringify({
                currentStepIndex: 0,
                answers: {},
                score: 0,
                revealedSentencesCount: 1,
                flippedCards: [],
                flippedAnagramCards: [],
                exploredCards: [],
                playerStates: {},
                isFinished: false,
            });
            sessionUpdatedAtRef.current = 0;
            if (legacyStep !== null && legacyStep > 0 && (stepsLengthRef.current === 0 || legacyStep < stepsLengthRef.current)) {
                setSavedStepIndex(legacyStep);
                setShowResumeDialog(true);
            }
        }
        setSessionReady(true);

        if (user?.uid) {
            const uid = user.uid;
            pullLessonSession(uid, topicId).then((remote) => {
                if (cancelled || sessionGenerationRef.current !== generation || !remote) return;
                if (remote.updatedAt <= sessionUpdatedAtRef.current) return;
                applySessionSnapshot(remote, stepsLengthRef.current);
                const clamped = stepsLengthRef.current > 0
                    ? Math.min(remote.currentStepIndex, Math.max(0, stepsLengthRef.current - 1))
                    : remote.currentStepIndex;
                if (clamped > 0 && !remote.isFinished) {
                    setSavedStepIndex(clamped);
                    setShowResumeDialog(true);
                } else {
                    setSavedStepIndex(null);
                    setShowResumeDialog(false);
                }
                setHydrationVersion(prev => prev + 1);
            }).catch(() => {
                // Çevrimdışıysa yerel oturumla devam edilir
            });
        }

        return () => { cancelled = true; };
    }, [topicId, user?.uid, isTeacher, applySessionSnapshot]);

    const flushRemoteSessionSave = useCallback(() => {
        const payload = remoteSavePayloadRef.current;
        remoteSavePayloadRef.current = null;
        if (remoteSaveTimerRef.current) {
            clearTimeout(remoteSaveTimerRef.current);
            remoteSaveTimerRef.current = null;
        }
        if (payload && payload.snapshot) {
            void writeLessonSessionRemote(payload.uid, payload.topicId, payload.snapshot);
        }
    }, []);

    const scheduleRemoteSessionSave = useCallback((uid: string, targetTopicId: string, snapshot: LessonSessionSnapshot) => {
        if (!uid || uid === 'guest') return;
        remoteSavePayloadRef.current = { uid, topicId: targetTopicId, snapshot };
        if (remoteSaveTimerRef.current) clearTimeout(remoteSaveTimerRef.current);
        remoteSaveTimerRef.current = setTimeout(() => {
            flushRemoteSessionSave();
        }, 500);
    }, [flushRemoteSessionSave]);

    useEffect(() => {
        const handlePageHide = () => flushRemoteSessionSave();
        const handleVisibility = () => {
            if (document.visibilityState === 'hidden') flushRemoteSessionSave();
        };
        window.addEventListener('pagehide', handlePageHide);
        document.addEventListener('visibilitychange', handleVisibility);
        return () => {
            window.removeEventListener('pagehide', handlePageHide);
            document.removeEventListener('visibilitychange', handleVisibility);
            flushRemoteSessionSave();
        };
    }, [flushRemoteSessionSave]);

    // Oturumdaki her değişikliği (cevap, seçim, adım, okuma ilerlemesi) kalıcı yaz
    useEffect(() => {
        if (skipPersistUntilRef.current) {
            skipPersistUntilRef.current = false;
            return;
        }
        if (sessionClearedRef.current) return;
        if (!sessionReady || isTeacher || !topicId) return;
        const core = {
            currentStepIndex,
            answers: internalProgress.answers || {},
            score: internalProgress.score || 0,
            revealedSentencesCount,
            flippedCards: Array.from(flippedCards),
            flippedAnagramCards: Array.from(flippedAnagramCards),
            exploredCards: Array.from(exploredCards),
            playerStates,
            isFinished,
        };
        const serialized = JSON.stringify(core);
        if (serialized === lastSavedSessionCoreRef.current) return;
        lastSavedSessionCoreRef.current = serialized;
        let updatedAt = Date.now();
        if (updatedAt <= sessionUpdatedAtRef.current) updatedAt = sessionUpdatedAtRef.current + 1;
        sessionUpdatedAtRef.current = updatedAt;
        const snapshot: LessonSessionSnapshot = { version: 1, ...core, updatedAt };
        writeLessonSessionLocal(user?.uid, topicId, snapshot);
        if (user?.uid && user.uid !== 'guest') {
            scheduleRemoteSessionSave(user.uid, topicId, snapshot);
        }
    }, [
        sessionReady,
        isTeacher,
        topicId,
        user?.uid,
        currentStepIndex,
        internalProgress,
        revealedSentencesCount,
        flippedCards,
        flippedAnagramCards,
        exploredCards,
        playerStates,
        isFinished,
        scheduleRemoteSessionSave,
    ]);

    // UI Gizleme/Gösterme Efekti: Kullanıcı dock'u gizlediyse sonraki sayfalarda da gizli kalsın; PDF adımlarında otomatik gizle
    useEffect(() => {
        if (currentStep?.type === 'pdfSlide') {
            setHideUI(true);
        } else {
            setHideUI(userDockHiddenRef.current);
        }
    }, [currentStepIndex, currentStep?.type]);

    // PDF adımına girildiğinde slayt çubuğu tek simge (kapalı) başlar
    useEffect(() => {
        setIsPdfSlideBarCollapsed(true);
    }, [currentStepIndex, currentStep?.type]);

    const handleResume = () => {
        if (savedStepIndex !== null) {
            setCurrentStepIndex(savedStepIndex);
        }
        setShowResumeDialog(false);
    };

    const handleRestart = () => {
        sessionGenerationRef.current += 1;
        sessionClearedRef.current = false;
        setCurrentStepIndex(0);
        setInternalProgress({ answers: {}, score: 0 });
        completionBonusAwardedRef.current = false;
        setRevealedSentencesCount(1);
        setFlippedCards(new Set());
        setFlippedAnagramCards(new Set());
        setExploredCards(new Set());
        setPlayerStates({});
        setIsFinished(false);
        setCompletionStatus('idle');
        setSavedStepIndex(null);
        if (remoteSaveTimerRef.current) {
            clearTimeout(remoteSaveTimerRef.current);
            remoteSaveTimerRef.current = null;
        }
        remoteSavePayloadRef.current = null;
        const previousUpdatedAt = sessionUpdatedAtRef.current;
        const updatedAt = Math.max(Date.now(), previousUpdatedAt + 1);
        sessionUpdatedAtRef.current = updatedAt;
        const resetCore = {
            currentStepIndex: 0,
            answers: {},
            score: 0,
            revealedSentencesCount: 1,
            flippedCards: [],
            flippedAnagramCards: [],
            exploredCards: [],
            playerStates: {},
            isFinished: false,
        };
        lastSavedSessionCoreRef.current = JSON.stringify(resetCore);
        const resetSnapshot: LessonSessionSnapshot = {
            version: 1,
            ...resetCore,
            updatedAt,
        };
        if (topic) {
            writeLessonSessionLocal(user?.uid, topic.id, resetSnapshot);
            if (user?.uid) void writeLessonSessionRemote(user.uid, topic.id, resetSnapshot);
        }
        setShowResumeDialog(false);
    };

    useEffect(() => {
        const handleMessage = (event: MessageEvent) => {
            if (event.data?.type === 'ACTIVITY_COMPLETED') {
                const rawScore = Number(event.data.score);
                const passed = Boolean(event.data.passed);
                if (passed) {
                    const flowXP = getGameFlowXP(rawScore);
                    const wasAlreadyCompleted = !!internalProgressRef.current.answers?.[currentStepIndex]?.completed;
                    setInternalProgress(prev => {
                        if (prev.answers?.[currentStepIndex]?.completed) return prev;
                        return {
                            score: prev.score + flowXP,
                            answers: {
                                ...prev.answers,
                                [currentStepIndex]: { completed: true, score: flowXP, rawScore: Number.isFinite(rawScore) ? rawScore : 0 },
                            },
                        };
                    });
                    if (!wasAlreadyCompleted) {
                        toast({
                            title: "Tebrikler! 🎉",
                            description: `+${flowXP} XP kazandın! Oyun ödülü ders akışına eklendi.`,
                            className: "bg-green-500 border-none text-slate-900 dark:text-white",
                        });
                        playSound('win');
                    }
                } else {
                    toast({ title: "Tekrar Dene", description: `Etkinliği tamamlamadan sonraki adıma geçemezsin.`, variant: "destructive" });
                }
            }
        };
        window.addEventListener('message', handleMessage);
        return () => window.removeEventListener('message', handleMessage);
    }, [currentStepIndex, toast]);

    useEffect(() => { if (topic) onProgressUpdate(topic.id, internalProgress); }, [internalProgress, onProgressUpdate, topic]);

    // --- KONTROL MANTIĞI ---
    const isActivityStep = currentStep?.type === 'activityLink';
    
    const isFullWidthStep = isActivityStep || isHtmlSlideStep || isVisualContentStep || currentStep?.type === 'pdfSlide' || (currentStep?.type === 'visual' && isVisualMaximized) || currentStep?.type === 'notebookNote' || currentStep?.type === 'categoryTable' || currentStep?.type === 'topicOutline' || (currentStep?.type as string) === 'summaryOverview' || currentStep?.type === 'hookQuestion' || currentStep?.type === 'openEndedQuestions' || currentStep?.type === 'clozeParagraph' || currentStep?.type === 'trueFalseList' || currentStep?.type === 'categorySort' || currentStep?.type === 'miniGame' || currentStep?.type === 'mcq' || currentStep?.type === 'tf' || currentStep?.type === 'fitb' || currentStep?.type === 'anagram' || currentStep?.type === 'anagramGame' || (currentStep?.type as string) === 'kelimeDahasi' || currentStep?.type === 'sentenceScramble' || currentStep?.type === 'processFlow' || currentStep?.type === 'conceptMatrix';
      
    const isStepCompleted = internalProgress.answers[currentStepIndex]?.completed;

    const isNextButtonEnabled = useMemo(() => {
        if (!currentStep) return false;
        
        if (isTeacher) return true;

        if (isHtmlSlideStep) return true;
        // Oyun/etkinlik adımlarında öğrenci etkinliği tamamlamadan sonraki adıma geçemez
        if (isCompletionGatedGameStep(currentStep)) {
            return !!internalProgress.answers[currentStepIndex]?.completed;
        }

        // Yayında olmayan bir adım denk gelirse geçiş asla kilitlenmez
        if (currentStep.isPublished === false) return true;

        if (currentStep.type === 'pdfSlide') {
            if (isTeacher) return true;
            return !!internalProgress.answers[currentStepIndex]?.completed;
        }

        const isPassiveStep = ['visual', 'iframe', 'conceptMap', 'video', 'conceptExplanation', 'hookQuestion', 'notebookNote', 'processFlow', 'conceptMatrix', 'categoryTable', 'topicOutline', 'summaryOverview', 'miniGame', 'openEndedQuestions'].includes(currentStep.type);
        if (isPassiveStep) return true;

        if (['content', 'objectiveList', 'accordion'].includes(currentStep.type)) {
            return !isAnimating;
        }

        const isCardStep = ['flashcard', 'anagramFlashcard'].includes(currentStep.type);
        if (isCardStep) {
            const cards = (currentStep as FlashcardStep | AnagramFlashcardStep).cards || [];
            if (cards.length === 0) return true;
            if (isTeacher) return true;
            if (internalProgress.answers[currentStepIndex]?.completed) return true;
            return exploredCards.size >= cards.length;
        }

        const answer = internalProgress.answers[currentStepIndex];

        if (currentStep.type === 'clozeParagraph' || currentStep.type === 'categorySort') {
            if (isTeacher) return true;
            return !!answer?.completed;
        }

        if (currentStep.type === 'trueFalseList') {
            if (isTeacher) return true;
            const qCount = (currentStep as TrueFalseListStep).questions?.length || 0;
            if (qCount === 0) return true;
            const answersForStep = internalProgress.answers[currentStepIndex] || {};
            const answeredCount = Object.keys(answersForStep).filter(k => !isNaN(Number(k))).length;
            return !!answersForStep.completed || answeredCount >= qCount;
        }

        if (currentStep.type === 'matching' || (currentStep as any).type === 'conceptMatching') {
            if (isTeacher) return true;
            return !!answer?.completed || answer === 'completed';
        }

        if (currentStep.type === 'anagramGame' || (currentStep as any).type === 'kelimeDahasi') {
            return !!answer?.completed;
        }

        if (currentStep.type === 'sentenceScramble') {
            if (isTeacher) return true;
            return !!answer?.completed || answer !== undefined;
        }

        const isQuizStep = ['mcq', 'fitb', 'tf', 'anagram'].includes(currentStep.type);
        if (isQuizStep) {
            return answer !== undefined && answer !== null;
        }

        // Soru veya özel kart/alıştırma olmayan tüm adımlarda geçiş varsayılan olarak açıktır
        return true;

    }, [currentStep, internalProgress.answers, currentStepIndex, exploredCards, isTeacher, isActivityStep, isHtmlSlideStep, isStepCompleted, isAnimating]);

    const handleAnimationStart = useCallback(() => setIsAnimating(true), []);
    const handleAnimationEnd = useCallback(() => setIsAnimating(false), []);

    const [slideViewProgress, setSlideViewProgress] = useState<{ viewed: number; total: number }>({ viewed: 0, total: 0 });
    const resetStepLocalState = useCallback(() => {
        setRevealedSentencesCount(1);
        setFlippedCards(new Set());
        setFlippedAnagramCards(new Set());
        setExploredCards(new Set());
        setSlideViewProgress({ viewed: 0, total: 0 });
    }, []);

    const handleNext = useCallback(() => {
        if (!currentStep) return;
        if (isFinished) return;

        const isLastStep = currentStepIndex === steps.length - 1;

        if (!isTeacher) {
            // Doğrudan puanı olmayan çalışma adımları (okuma, video, kavram, kart, pdf vb.)
            // ilk kez tamamlandığında akış XP'si kazandırır. Doğrudan puanlı adımlar
            // (soru, eşleştirme, oyun vb.) kendi ödüllerini ayrıca ekler.
            const studyReward = getAutoStudyStepReward(currentStep);
            const shouldAddCompletionBonus = isLastStep && !completionBonusAwardedRef.current;
            if (shouldAddCompletionBonus) completionBonusAwardedRef.current = true;

            if (studyReward > 0 || shouldAddCompletionBonus) {
                setInternalProgress(prev => {
                    const prevAnswer = prev.answers?.[currentStepIndex];
                    const shouldAwardStudy = studyReward > 0 && !prevAnswer?.completed;
                    const extra = (shouldAwardStudy ? studyReward : 0)
                        + (shouldAddCompletionBonus ? LESSON_REWARDS.topicCompleteBonus : 0);
                    if (extra <= 0) return prev;
                    return {
                        score: prev.score + extra,
                        answers: shouldAwardStudy
                            ? {
                                ...prev.answers,
                                [currentStepIndex]: {
                                    ...(prevAnswer || {}),
                                    completed: true,
                                    isCorrect: prevAnswer?.isCorrect ?? true,
                                    awardedXP: (Number(prevAnswer?.awardedXP) || 0) + studyReward,
                                },
                            }
                            : prev.answers,
                    };
                });
            }
        }

        if (currentStepIndex < steps.length - 1) {
            setDirection(1);
            setCurrentStepIndex(currentStepIndex + 1);
            resetStepLocalState();
            setIsAnimating(false);
            setIsVisualMaximized(false); 
        } else {
            // Tamamlama kaydı yalnızca bitiş ekranındaki butonla, tek seferde yapılır.
            setCompletionStatus('idle');
            setIsFinished(true);
            playSound('win');
        }
    }, [currentStep, currentStepIndex, steps.length, topic, user?.uid, isFinished, isTeacher, resetStepLocalState]);

    const handleNextRef = useRef(handleNext);
    useEffect(() => {
        handleNextRef.current = handleNext;
    }, [handleNext]);

    const currentStepIndexRef = useRef(currentStepIndex);
    useEffect(() => {
        currentStepIndexRef.current = currentStepIndex;
    }, [currentStepIndex]);

    const isFinishedRef = useRef(isFinished);
    useEffect(() => {
        isFinishedRef.current = isFinished;
    }, [isFinished]);

    const handleFinish = useCallback(async () => {
        if (!topic) return;
        if (completionStatus === 'saving' || completionStatus === 'saved') return;
        setCompletionStatus('saving');
        try {
            await onTopicComplete(topic.id, internalProgress.score);
            sessionGenerationRef.current += 1;
            sessionClearedRef.current = true;
            if (remoteSaveTimerRef.current) {
                clearTimeout(remoteSaveTimerRef.current);
                remoteSaveTimerRef.current = null;
            }
            remoteSavePayloadRef.current = null;
            lastSavedSessionCoreRef.current = null;
            clearLessonSessionLocal(user?.uid, topic.id);
            if (user?.uid) void clearLessonSession(user.uid, topic.id);
            setCompletionStatus('saved');
        } catch (error) {
            console.error('Ders tamamlama işlemi kaydedilemedi:', error);
            setCompletionStatus('error');
        }
    }, [topic, completionStatus, onTopicComplete, internalProgress.score, user?.uid]);

    const handleAnswer = (answer: string | boolean) => {
        if (internalProgress.answers[currentStepIndex] !== undefined) return;
        let isCorrect = false;
        let points = 0;
        
        if (currentStep.type === 'mcq' || currentStep.type === 'fitb') {
            isCorrect = answer === (currentStep as McqStep).correctAnswer;
            points = isCorrect ? LESSON_REWARDS.question : 0;
        } else if (currentStep.type === 'tf') {
            isCorrect = (answer === "Doğru") === (currentStep as TfStep).isTrue;
            points = isCorrect ? LESSON_REWARDS.question : 0;
        } else if (currentStep.type === 'anagram') {
            isCorrect = (answer as string).toLocaleUpperCase('tr-TR') === (currentStep as AnagramStep).correctAnswer.toLocaleUpperCase('tr-TR');
            points = isCorrect ? LESSON_REWARDS.question : 0;
        } else if (currentStep.type === 'anagramGame' || (currentStep as any).type === 'kelimeDahasi') {
            isCorrect = true;
            points = LESSON_REWARDS.activityStep;
        } else if (currentStep.type === 'sentenceScramble') {
             isCorrect = (answer as string) === (currentStep as SentenceScrambleStep).correctSentence;
             points = isCorrect ? LESSON_REWARDS.question : 0;
        } else if (currentStep.type === 'matching' || (currentStep as any).type === 'conceptMatching') {
             isCorrect = true;
             points = LESSON_REWARDS.activityStep;
        }

        if (isCorrect) {
            playSound('correct');
            import('canvas-confetti').then((confettiModule) => {
                const confetti = confettiModule.default;
                confetti({
                    particleCount: 150,
                    spread: 80,
                    origin: { y: 0.6 },
                    colors: ['#10B981', '#FBBF24', '#3B82F6', '#8B5CF6'],
                    zIndex: 9999
                });
            }).catch(err => console.error("Confetti error:", err));
        } else {
            playSound('incorrect');
        }
        const newAnswers = { ...internalProgress.answers, [currentStepIndex]: { answer, isCorrect, completed: true, awardedXP: points } };
        const newScore = internalProgress.score + points;
        setInternalProgress({ answers: newAnswers, score: newScore });
    };

    const handleCardFlip = useCallback((cardIndex: number, type: 'flashcard' | 'anagramFlashcard') => {
        playSound('pop'); 
        const cardSet = type === 'flashcard' ? flippedCards : flippedAnagramCards;
        const setCardSet = type === 'flashcard' ? setFlippedCards : setFlippedAnagramCards;
        const currentStepTyped = currentStep as FlashcardStep | AnagramFlashcardStep;
        const totalCards = currentStepTyped.cards?.length || 0;
        
        const newSet = new Set(cardSet);
        if (newSet.has(cardIndex)) newSet.delete(cardIndex);
        else newSet.add(cardIndex);
        setCardSet(newSet);

        setExploredCards(prev => {
            const next = new Set(prev);
            next.add(cardIndex);
            if (next.size >= totalCards) {
                const reward = isTeacher ? 0 : getStudyStepReward(currentStep);
                setInternalProgress(p => {
                    if (p.answers?.[currentStepIndex]?.completed) return p;
                    const prevAnswer = p.answers?.[currentStepIndex] || {};
                    return {
                        score: p.score + reward,
                        answers: {
                            ...p.answers,
                            [currentStepIndex]: {
                                ...prevAnswer,
                                completed: true,
                                isCorrect: prevAnswer.isCorrect ?? true,
                                awardedXP: (Number(prevAnswer.awardedXP) || 0) + reward,
                            },
                        },
                    };
                });
            }
            return next;
        });
    }, [currentStep, flippedCards, flippedAnagramCards, currentStepIndex, isTeacher]);

    const handleSlideScrolledToEnd = useCallback(() => {
        const reward = isTeacher ? 0 : getStudyStepReward(currentStep);
        setInternalProgress(prev => {
            if (prev.answers?.[currentStepIndex]?.completed) return prev;
            const prevAnswer = prev.answers?.[currentStepIndex] || {};
            return {
                ...prev,
                score: prev.score + reward,
                answers: {
                    ...prev.answers,
                    [currentStepIndex]: {
                        ...prevAnswer,
                        completed: true,
                        isCorrect: prevAnswer.isCorrect ?? true,
                        awardedXP: (Number(prevAnswer.awardedXP) || 0) + reward,
                    },
                },
            };
        });
    }, [currentStep, currentStepIndex, isTeacher]);

    const handleSlideProgress = useCallback((viewed: number, total: number) => {
        setSlideViewProgress(prev => (prev.viewed === viewed && prev.total === total ? prev : { viewed, total }));
    }, []);

    const handleAllSlidesViewed = useCallback(() => {
        const reward = isTeacher ? 0 : getStudyStepReward(currentStep);
        setInternalProgress(prev => {
            if (prev.answers?.[currentStepIndex]?.completed) return prev;
            const prevAnswer = prev.answers?.[currentStepIndex] || {};
            return {
                ...prev,
                score: prev.score + reward,
                answers: {
                    ...prev.answers,
                    [currentStepIndex]: {
                        ...prevAnswer,
                        completed: true,
                        isCorrect: prevAnswer.isCorrect ?? true,
                        awardedXP: (Number(prevAnswer.awardedXP) || 0) + reward,
                    },
                },
            };
        });
    }, [currentStep, currentStepIndex, isTeacher]);

    const handleStepCompleted = useCallback((bonusPoints = LESSON_REWARDS.activityStep) => {
        setInternalProgress(prev => {
            if (prev.answers?.[currentStepIndex]?.completed) return prev;
            playSound('win');
            const prevAnswer = prev.answers?.[currentStepIndex] || {};
            const newAnswers = {
                ...prev.answers,
                [currentStepIndex]: {
                    ...prevAnswer,
                    completed: true,
                    isCorrect: true,
                    awardedXP: (Number(prevAnswer.awardedXP) || 0) + bonusPoints,
                },
            };
            return { score: prev.score + bonusPoints, answers: newAnswers };
        });
    }, [currentStepIndex]);

    const handlePrev = () => { 
        if(currentStepIndex > 0) {
            setDirection(-1);
            setCurrentStepIndex(prev => prev - 1); 
            resetStepLocalState();
            setIsAnimating(false);
        }
    };

    const handleLocalMultiAnswer = (questionIndex: number, selectedAnswer: boolean) => {
        if (!currentStep || currentStep.type !== 'trueFalseList') return;
        const existingAnswers = internalProgress.answers[currentStepIndex] || {};
        if (existingAnswers[questionIndex] !== undefined) return;
        const question = (currentStep as any).questions[questionIndex];
        const isCorrect = selectedAnswer === question.isTrue;
        if (isCorrect) playSound('correct'); else playSound('incorrect');
        const newAnswersForStep = { ...existingAnswers, [questionIndex]: { answer: selectedAnswer, isCorrect } };
        setInternalProgress(prev => ({ ...prev, answers: { ...prev.answers, [currentStepIndex]: newAnswersForStep }}));
    };
      
    const handleLocalAllTfAnswered = () => {
        if (!currentStep || currentStep.type !== 'trueFalseList') return;
        const answersForStep = internalProgress.answers[currentStepIndex];
        if (!answersForStep || answersForStep.completed) return;
        const correctCount = Object.values(answersForStep).filter((a: any) => a.isCorrect).length;
        const points = correctCount * LESSON_REWARDS.trueFalseQuestion;
        const newAnswers = { ...internalProgress.answers, [currentStepIndex]: { ...answersForStep, completed: true, awardedXP: points } };
        setInternalProgress(prev => ({ ...prev, score: prev.score + points, answers: newAnswers }));
        if (correctCount > 0) {
            import('canvas-confetti').then(m => m.default({ particleCount: 150, spread: 80, origin: { y: 0.6 } })).catch(() => {});
            playSound('win');
        }
    };

    const handlePlayerStateChange = useCallback((stepIndex: number, state: any) => {
        setPlayerStates(prev => {
            if (state === null || state === undefined) {
                if (!(stepIndex in prev)) return prev;
                const next = { ...prev };
                delete next[stepIndex];
                return next;
            }
            if (prev[stepIndex] && JSON.stringify(prev[stepIndex]) === JSON.stringify(state)) return prev;
            return { ...prev, [stepIndex]: state };
        });
    }, []);

    // Mevcut sayfa içinde henüz açılmamış parça/cümle/kavram var mı kontrolü
    const getStepRevealStatus = useCallback(() => {
        if (!currentStep) return { hasUnrevealedItems: false, totalItems: 1, currentCount: 1 };

        // 1. Anahtar Kavramlar
        const isConcept = currentStep.type === 'conceptExplanation' || 
                          (typeof currentStep.title === 'string' && /kavram|anahtar/i.test(currentStep.title) && currentStep.type !== 'anagramFlashcard' && currentStep.type !== 'conceptMap' && !/hedef|kazan/i.test(currentStep.title) && currentStep.type !== 'objectiveList');

        if (isConcept) {
            const raw = (currentStep as any).items || (currentStep as any).cards || [];
            let totalItems = 1;
            if (Array.isArray(raw) && raw.length > 0) {
                totalItems = raw.filter((it: any) => {
                    const t = typeof it === 'string' ? it : (it?.concept || it?.term || it?.title || it?.word || it?.name || '');
                    return t.replace(/<[^>]*>/g, '').trim().length > 0;
                }).length;
            } else if (typeof (currentStep as any).content === 'string') {
                const rawContent = (currentStep as any).content;
                if (typeof window !== 'undefined') {
                    const doc = new DOMParser().parseFromString(`<div>${rawContent}</div>`, 'text/html');
                    const listItems = doc.querySelectorAll('li');
                    const pItems = doc.querySelectorAll('p');
                    if (listItems.length > 0) {
                        totalItems = Array.from(listItems).filter(li => (li.textContent || '').trim().length > 0).length;
                    } else if (pItems.length > 0) {
                        totalItems = Array.from(pItems).filter(p => (p.textContent || '').trim().length > 0).length;
                    } else {
                        totalItems = rawContent.split('\n').filter((s: string) => s.replace(/<[^>]*>/g, '').trim().length > 0).length;
                    }
                } else {
                    const listItems = rawContent.match(/<li>/g) || [];
                    totalItems = listItems.length > 0 ? listItems.length : rawContent.split('\n').filter((s: string) => s.trim().length > 0).length;
                }
            }
            if (totalItems <= 0) totalItems = 1;
            return {
                hasUnrevealedItems: revealedSentencesCount < totalItems,
                totalItems,
                currentCount: Math.min(revealedSentencesCount, totalItems)
            };
        }

        // 2. Metin / Öğrenme Hedefleri / Akordeon Listesi
        const isContentList = ['content', 'objectiveList', 'accordion'].includes(currentStep.type);
        if (isContentList) {
            let totalItems = 0;
            if (currentStep.type === 'objectiveList') totalItems = (currentStep as ObjectiveListStep).items?.length || 0;
            else if (currentStep.type === 'accordion') totalItems = (currentStep as AccordionStep).items?.length || 0;
            else if (currentStep.type === 'content') {
                const stepContent = (currentStep as ContentStep).content || '';
                totalItems = splitHtmlIntoSentences(stepContent).length;
            }
            if (totalItems <= 0) totalItems = 1;
            return {
                hasUnrevealedItems: revealedSentencesCount < totalItems,
                totalItems,
                currentCount: Math.min(revealedSentencesCount, totalItems)
            };
        }

        // 3. Diğer tekil sayfalar
        return {
            hasUnrevealedItems: false,
            totalItems: 1,
            currentCount: 1
        };
    }, [currentStep, revealedSentencesCount]);

    const handleContinueOrNext = (e?: React.MouseEvent) => {
        if (e) e.stopPropagation();

        if (!currentStep) return;

        const { hasUnrevealedItems } = getStepRevealStatus();

        if (hasUnrevealedItems) {
            setRevealedSentencesCount(prev => prev + 1);
            playSound('pop');
        } else {
            handleNext();
        }
    };

    const handleTouchStart = (e: React.TouchEvent) => {
        touchStartX.current = e.touches[0].clientX;
        touchStartY.current = e.touches[0].clientY;
    };

    const handleTouchEnd = (e: React.TouchEvent) => {
        if (touchStartX.current === null || touchStartY.current === null) return;
        const diffX = e.changedTouches[0].clientX - touchStartX.current;
        const diffY = e.changedTouches[0].clientY - touchStartY.current;
        touchStartX.current = null;
        touchStartY.current = null;

        if (showResumeDialog || isFinished) return;

        if (Math.abs(diffX) > 60 && Math.abs(diffX) > Math.abs(diffY) * 1.5) {
            if (diffX < 0) {
                // Sola kaydırma -> Sonraki adım
                if (isNextButtonEnabled) {
                    handleContinueOrNext();
                }
            } else {
                // Sağa kaydırma -> Önceki adım
                handlePrev();
            }
        }
    };

    // Klavye Kısayolları ile Sunum & Ders İlerleme (Sağ/Sol Ok, Boşluk, PageUp/Down)
    useEffect(() => {
        const handleKeyDown = (e: KeyboardEvent) => {
            if (showResumeDialog || isFinished) return;
            const activeEl = document.activeElement;
            if (activeEl && ['INPUT', 'TEXTAREA', 'SELECT'].includes(activeEl.tagName)) return;
            if ((activeEl as HTMLElement)?.isContentEditable) return;

            if (e.key === 'ArrowRight' || e.key === 'PageDown') {
                if (currentStep?.type === 'pdfSlide') {
                    // PDF slaytı kendi iç sayfa geçişini yönetir
                    return;
                }
                if (isNextButtonEnabled) {
                    e.preventDefault();
                    handleContinueOrNext();
                }
            } else if (e.key === 'ArrowLeft' || e.key === 'PageUp') {
                if (currentStep?.type === 'pdfSlide') {
                    // PDF slaytı kendi iç sayfa geçişini yönetir
                    return;
                }
                e.preventDefault();
                handlePrev();
            } else if (e.key === ' ' && !['BUTTON', 'A'].includes(activeEl?.tagName || '')) {
                if (currentStep?.type === 'pdfSlide') {
                    return;
                }
                if (isNextButtonEnabled) {
                    e.preventDefault();
                    handleContinueOrNext();
                }
            } else if ((e.key === 'v' || e.key === 'V') && !['INPUT', 'TEXTAREA'].includes(activeEl?.tagName || '')) {
                e.preventDefault();
                setHideUI(prev => {
                    const next = !prev;
                    userDockHiddenRef.current = next;
                    return next;
                });
            }
        };

        window.addEventListener('keydown', handleKeyDown);
        return () => window.removeEventListener('keydown', handleKeyDown);
    }, [isNextButtonEnabled, currentStep, getStepRevealStatus, handleNext, showResumeDialog, isFinished]);

    if (!sessionReady) {
        return (
            <div className="h-full w-full flex items-center justify-center">
                <Loader2 className="w-7 h-7 animate-spin text-indigo-500" />
            </div>
        );
    }

    if (isFinished) {
        return (
            <div className={cn(
                "h-full flex flex-col items-center justify-center p-5 sm:p-6 gap-6 relative overflow-hidden",
                isLightBoard
                    ? "bg-gradient-to-b from-[#eff6ff] via-[#f7faff] to-emerald-50/70 text-slate-900"
                    : "bg-[#09071a] text-white"
            )}>
                {/* Arka plan efektleri */}
                <div className="absolute inset-0 pointer-events-none">
                    <div className="absolute top-1/4 left-1/2 -translate-x-1/2 w-[500px] h-[500px] bg-emerald-400/15 rounded-full blur-[140px]" />
                    <div className="absolute bottom-0 right-0 w-[300px] h-[300px] bg-indigo-400/15 rounded-full blur-[120px]" />
                </div>
                <div className="relative flex flex-col items-center gap-5 max-w-md w-full text-center z-10">
                    {/* Tamamlandı ikonu */}
                    <div className="relative">
                        <div className="absolute inset-0 bg-emerald-500/30 blur-2xl rounded-full animate-pulse" />
                        <div className="relative w-24 h-24 sm:w-28 sm:h-28 rounded-3xl bg-gradient-to-br from-emerald-500 to-teal-600 border-2 border-emerald-400 flex items-center justify-center shadow-xl shadow-emerald-500/30 rotate-3">
                            <PartyPopper className="h-12 w-12 sm:h-14 sm:w-14 text-white" />
                        </div>
                    </div>
                    <div className="text-center">
                        <p className={cn("text-xs font-black uppercase tracking-[0.3em] mb-1.5", isLightBoard ? "text-emerald-600" : "text-emerald-400")}>Harika İş!</p>
                        <h1 className={cn("text-3xl sm:text-4xl font-black leading-tight", isLightBoard ? "text-slate-900" : "text-white")}>Ders Tamamlandı!</h1>
                    </div>
                    {/* Puan kartı */}
                    <div className={cn(
                        "relative rounded-3xl overflow-hidden border-2 shadow-xl w-full",
                        isLightBoard ? "border-amber-300 border-b-[4px] border-b-amber-400 bg-white shadow-amber-100/70" : "border-amber-500/40 bg-amber-950/20 backdrop-blur-xl shadow-black/50"
                    )}>
                        <div className="relative px-8 py-5 flex flex-col items-center gap-1">
                            <div className="flex items-center gap-2 mb-1">
                                <Trophy className="w-5 h-5 text-amber-500" />
                                <span className={cn("text-xs font-black uppercase tracking-widest", isLightBoard ? "text-amber-700" : "text-amber-400")}>Toplam Puan</span>
                            </div>
                            <span className={cn("text-4xl sm:text-5xl font-black tabular-nums", isLightBoard ? "text-slate-900" : "text-amber-200")}>{internalProgress.score}</span>
                            {!isTeacher && (
                                <span className={cn("text-[11px] font-bold text-center leading-snug", isLightBoard ? "text-emerald-700" : "text-emerald-300")}>
                                    Oyun ve çalışma adımı ödülleri + {LESSON_REWARDS.topicCompleteBonus} XP konu bitirme bonusu dahil
                                </span>
                            )}
                        </div>
                    </div>
                    {/* Başarı Rozeti */}
                    <div className={cn(
                        "relative overflow-hidden border-2 rounded-2xl px-5 py-3 shadow-sm flex items-center justify-center gap-2 w-full",
                        isLightBoard
                            ? "border-emerald-200 bg-emerald-50 text-emerald-800"
                            : "border-emerald-500/40 bg-emerald-950/30 backdrop-blur-xl text-emerald-300"
                    )}>
                        <Sparkles className={cn("w-5 h-5", isLightBoard ? "text-emerald-600" : "text-emerald-400")} />
                        <span className="font-black text-xs sm:text-sm tracking-wide uppercase">Adımların Tamamlandı · Tebrikler!</span>
                    </div>
                    <Button
                        onClick={handleFinish}
                        disabled={completionStatus === 'saving' || completionStatus === 'saved'}
                        className={cn(
                            "w-full relative h-13 sm:h-14 px-8 rounded-2xl bg-gradient-to-r from-emerald-500 via-green-500 to-teal-600 hover:brightness-105 text-white font-black text-base sm:text-lg border-2 border-emerald-600 border-b-[4px] border-b-emerald-800 shadow-lg shadow-emerald-500/25 active:translate-y-[1px] transition-all duration-200 overflow-hidden cursor-pointer disabled:cursor-default disabled:opacity-100",
                            completionStatus === 'saved' && "from-emerald-600 via-teal-600 to-teal-700",
                            completionStatus === 'error' && "from-amber-500 via-orange-500 to-rose-500 border-amber-600 border-b-amber-800"
                        )}
                    >
                        <span className="relative flex items-center justify-center gap-2">
                            {completionStatus === 'saving' && <Loader2 className="w-5 h-5 animate-spin" />}
                            {completionStatus === 'saved' && <CheckCircle className="w-5 h-5" />}
                            {completionStatus === 'error' && <RotateCcw className="w-5 h-5" />}
                            <span>
                                {completionStatus === 'saving'
                                    ? 'Kaydediliyor...'
                                    : completionStatus === 'saved'
                                        ? 'Tamamlandı!'
                                        : completionStatus === 'error'
                                            ? 'Tekrar Dene'
                                            : (completeButtonText || 'Bitir & Sıradaki Konuya Geç')}
                            </span>
                        </span>
                    </Button>
                    {completionStatus === 'error' && (
                        <p className={cn(
                            "text-xs font-bold -mt-2",
                            isLightBoard ? "text-rose-600" : "text-rose-300"
                        )}>
                            İlerleme kaydedilemedi. Lütfen tekrar dene.
                        </p>
                    )}
                    <a href={isTeacher ? "/" : "/student"} className={cn(
                        "px-6 py-2 rounded-xl font-bold transition-all flex items-center justify-center gap-2 text-sm",
                        isLightBoard ? "text-slate-600 hover:text-slate-900 hover:bg-slate-200/70" : "text-slate-400 hover:text-white hover:bg-white/5"
                    )}>
                        <ArrowLeft className="w-4 h-4" />
                        {isTeacher ? "Ana Sayfaya Dön" : "Öğrenci Paneline Dön"}
                    </a>
                </div>
            </div>
        );
    }
      
    if (steps.length === 0) {
        return (
            <div className={cn(
                "flex h-full items-center justify-center p-6 sm:p-8 text-center",
                isLightBoard ? "bg-gradient-to-b from-[#eff6ff] via-[#f7faff] to-[#eef2ff]" : "bg-[#09071a]"
            )}>
                <div className={cn(
                    "max-w-md w-full p-7 sm:p-8 rounded-3xl border-2 space-y-4 shadow-sm",
                    isLightBoard
                        ? "border-slate-200 border-b-[4px] border-b-slate-300 bg-white text-slate-900"
                        : "border-white/10 bg-white/5 backdrop-blur-xl text-white"
                )}>
                    <div className={cn("w-16 h-16 rounded-2xl mx-auto flex items-center justify-center", isLightBoard ? "bg-indigo-50 text-indigo-600 border border-indigo-200" : "bg-indigo-500/15 text-indigo-400")}>
                        <BookOpen className="h-8 w-8" />
                    </div>
                    <h3 className={cn("text-xl font-black", isLightBoard ? "text-slate-900" : "text-white")}>İçerik Hazırlanıyor</h3>
                    <p className={cn("text-sm leading-relaxed", isLightBoard ? "text-slate-600" : "text-slate-400")}>
                        Bu ders konusunun etkileşimli akış adımları yakında eklenecektir. Bu sırada sol menüden diğer konuları veya konu özetlerini inceleyebilirsin.
                    </p>
                </div>
            </div>
        );
    }
      
    if (!currentStep) return <div className="text-slate-500 flex justify-center items-center h-full"><Loader2 className="animate-spin mr-2"/> Yükleniyor...</div>;

    const isContentList = ['content', 'objectiveList', 'accordion'].includes(currentStep.type);
    let showContinueButton = false;
    if (isContentList) {
         let totalItems = 0;
         if (currentStep.type === 'objectiveList') totalItems = (currentStep as ObjectiveListStep).items.length;
         else if (currentStep.type === 'accordion') totalItems = (currentStep as AccordionStep).items.length;
         else if (currentStep.type === 'content') {
             const stepContent = (currentStep as ContentStep).content || '';
             const listItems = stepContent.match(/<li>/g) || [];
             totalItems = listItems.length > 0 ? listItems.length : (stepContent.match(/[^.!?]+[.!?]+/g) || [stepContent]).length;
         }
        showContinueButton = revealedSentencesCount < totalItems;
    }
    
    // YÜZEN BUTON MANTIĞI KALDIRILDI

    return (
      <div className={cn(
          "h-full w-full flex flex-col overflow-hidden relative select-none",
          isTeacher
              ? (isLightBoard ? "bg-transparent text-slate-950 presentation-mode" : "bg-transparent text-slate-100 presentation-mode")
              : (isLightBoard ? "bg-gradient-to-b from-[#eff6ff] via-[#f7faff] to-[#eef2ff] text-slate-900" : "bg-[#09071a] text-white"),
          (isPerfMode || animationSpeed === 'off') && "perf-mode"
      )}>
        
        {isTeacher && <DrawingCanvas stepIndex={currentStepIndex} presentationTheme={presentationTheme} hideHandle={isPdfStep} />}

        {/* ══ ÖĞRENCİ MODU ÜST BARI (ADIM ADIM İLERLEME GÖSTERGESİ - ADIM ATLAMA YOK) ══ */}
        {!isTeacher && (
            <div className={cn(
                "w-full flex-shrink-0 z-30 px-3 py-2 sm:px-6 sm:py-2.5 backdrop-blur-xl border-b transition-colors",
                isActivityStep && "max-md:hidden",
                isLightBoard
                    ? "bg-white/95 border-slate-200/90 text-slate-900 shadow-[0_2px_10px_-4px_rgba(15,23,42,0.06)]"
                    : "bg-slate-950/80 border-white/10 text-white"
            )}>
                <div className="max-w-4xl mx-auto flex items-center justify-between gap-2 sm:gap-3">
                    <div className="flex items-center gap-2 min-w-0">
                        <span className={cn(
                            "h-8 px-2.5 inline-flex items-center rounded-xl border text-[11px] sm:text-xs font-black tracking-wide flex-shrink-0 tabular-nums",
                            isLightBoard
                                ? "bg-indigo-50 border-indigo-200 text-indigo-700"
                                : "bg-indigo-500/15 border-indigo-500/30 text-indigo-300"
                        )}>
                            Adım {currentStepIndex + 1} / {steps.length}
                        </span>
                        <span className={cn("text-xs sm:text-sm font-bold truncate hidden md:inline", isLightBoard ? "text-slate-600" : "text-slate-300")}>
                            {currentStep?.title || getStepTypeBadge(currentStep?.type)}
                        </span>
                    </div>

                    <div className="flex-1 max-w-xs mx-1 sm:mx-2">
                        <div className={cn("w-full h-2.5 rounded-full overflow-hidden relative", isLightBoard ? "bg-slate-200/80" : "bg-white/10")}>
                            <motion.div 
                                className="h-full rounded-full bg-gradient-to-r from-emerald-500 via-teal-500 to-indigo-500"
                                initial={{ width: 0 }}
                                animate={{ width: `${Math.round(((currentStepIndex + 1) / steps.length) * 100)}%` }}
                                transition={{ duration: 0.3 }}
                            />
                        </div>
                    </div>

                    <div className={cn(
                        "flex items-center gap-1.5 px-2.5 py-1 rounded-xl border flex-shrink-0",
                        isLightBoard
                            ? "bg-amber-50 border-amber-200 text-amber-800 shadow-xs"
                            : "bg-amber-500/10 border-amber-500/30 text-amber-300"
                    )}>
                        <Sparkles className={cn("w-3.5 h-3.5 animate-pulse", isLightBoard ? "text-amber-500" : "text-amber-400")} />
                        <span className="text-xs font-black tabular-nums">{internalProgress.score} XP</span>
                    </div>
                </div>
            </div>
        )}

        {showResumeDialog && (
            <div className="absolute inset-0 z-[60] bg-slate-900/40 backdrop-blur-xl flex items-center justify-center p-4" onClick={(e) => e.stopPropagation()}>
                <div className="relative w-full max-w-sm animate-in zoom-in-95 duration-300">
                    {/* Glow */}
                    <div className="absolute inset-0 bg-indigo-300/40 blur-2xl rounded-3xl" />
                    <div className="relative rounded-3xl border-2 border-indigo-200 bg-white/95 backdrop-blur-2xl overflow-hidden shadow-2xl">
                        <div className="absolute top-0 left-0 right-0 h-px bg-gradient-to-r from-transparent via-indigo-500/40 to-transparent" />
                        <div className="p-6 flex flex-col gap-5">
                            <div className="flex items-center gap-3">
                                <div className="w-12 h-12 rounded-2xl bg-indigo-100 border border-indigo-200 flex items-center justify-center">
                                    <History className="h-6 w-6 text-indigo-600" />
                                </div>
                                <div>
                                    <h3 className="font-black text-slate-900 text-lg leading-tight">Kaldığın Yerden Devam Et</h3>
                                    <p className="text-slate-500 text-sm mt-0.5">{savedStepIndex! + 1}. adıma kadar gelmişsin.</p>
                                </div>
                            </div>
                            <div className="flex flex-col gap-2">
                                <button onClick={handleResume} className="w-full h-12 rounded-2xl bg-gradient-to-r from-indigo-600 via-purple-600 to-pink-600 text-white font-black text-base shadow-md hover:opacity-90 active:scale-[0.98] transition-all">
                                    Devam Et
                                </button>
                                <button onClick={handleRestart} className="w-full h-11 rounded-2xl bg-slate-100 border border-slate-200 text-slate-700 hover:text-slate-900 hover:bg-slate-200 font-bold text-sm transition-all active:scale-[0.98]">
                                    Baştan Başla
                                </button>
                            </div>
                        </div>
                    </div>
                </div>
            </div>
        )}

        {/* --- İÇERİK ALANI --- */}
        <div 
            onTouchStart={handleTouchStart}
            onTouchEnd={handleTouchEnd}
            className={cn(
                "flex-1 relative w-full", 
                (isFullWidthStep && !isMobile) ? "overflow-hidden" : `overflow-y-auto overflow-x-hidden scrollbar-thin scrollbar-thumb-indigo-500/20 scrollbar-track-transparent ${isImmersiveStep ? 'pb-0' : (isTeacher && isFullscreen ? 'pb-20' : (isTeacher ? 'pb-24' : (isFullWidthStep ? 'pb-0' : 'pb-16')))}`
            )}
        >
             {!isTeacher && !isFullWidthStep && animationSpeed !== 'off' && !isPerfMode && (
                 <div className="absolute top-0 left-0 w-full h-full pointer-events-none z-0">
                     <div className="absolute top-[10%] left-[10%] w-72 h-72 bg-indigo-500/10 rounded-full blur-[100px]" />
                     <div className="absolute bottom-[10%] right-[10%] w-72 h-72 bg-violet-500/10 rounded-full blur-[100px]" />
                 </div>
             )}

           <div className={cn(
               "relative z-10 w-full flex flex-col justify-start",
               (isTeacher || isFullWidthStep) ? "h-full" : "min-h-full",
               !isFullWidthStep && (isTeacher ? "py-2 px-3 md:px-6" : ((['conceptExplanation', 'flashcard', 'anagramFlashcard'].includes(currentStep?.type || '') || (/kavram|anahtar/i.test(currentStep?.title || '') && !/hedef|kazan/i.test(currentStep?.title || ''))) ? "py-3 sm:py-5 px-3 sm:px-6 md:px-8 max-w-5xl mx-auto" : "py-3 sm:py-5 px-3 sm:px-6 md:px-8 max-w-4xl mx-auto"))
           )}>
              <AnimatePresence mode="wait" custom={direction}>
                {(() => {
                    const dur = animationSpeed === 'slow' ? 0.45 : animationSpeed === 'fast' ? 0.18 : 0.30;
                    const stepKind = currentStep?.type;
                    const isCardReveal = stepKind === 'flashcard' || stepKind === 'anagramFlashcard';
                    const isQuizZoom = stepKind === 'hookQuestion' || stepKind === 'mcq' || stepKind === 'tf' || stepKind === 'fitb';
                    const motionInitial = animationSpeed === 'off'
                        ? false
                        : isCardReveal
                            ? { opacity: 0, scale: 0.95, y: 14 }
                            : isQuizZoom
                                ? { opacity: 0, scale: 0.94 }
                                : { opacity: 0, x: direction * 44, scale: 0.988 };
                    const motionExit = animationSpeed === 'off'
                        ? undefined
                        : isCardReveal
                            ? { opacity: 0, scale: 0.96, y: -10 }
                            : isQuizZoom
                                ? { opacity: 0, scale: 1.02 }
                                : { opacity: 0, x: direction * -44, scale: 0.988 };

                    return (
                <motion.div
                    key={`${currentStepIndex}-${hydrationVersion}`}
                    custom={direction}
                    initial={motionInitial}
                    animate={{ opacity: 1, x: 0, y: 0, scale: 1 }}
                    exit={motionExit}
                    transition={animationSpeed === 'off' ? { duration: 0 } : { duration: dur, ease: [0.22, 1, 0.36, 1] }}
                    className={cn(
                        "w-full flex flex-col items-center justify-start relative",
                        (isTeacher || isFullWidthStep) ? "h-full" : "min-h-full flex-1"
                    )}
                >
                  <StepShell
                    key={`step-shell-${currentStepIndex}-${hydrationVersion}`}
                    stepIndex={currentStepIndex}
                    totalSteps={steps.length}
                    stepTitle={currentStep?.title}
                    isTeacher={isTeacher}
                    presentationTheme={presentationTheme}
                    onNextStep={handleNext}
                  >
                  <StepContent 
                    step={currentStep}
                    answer={internalProgress.answers[currentStepIndex]}
                    onAnswer={handleAnswer}
                    onCorrectAndNext={() => {
                        if (isTeacher) return;
                        const originIndex = currentStepIndex;
                        window.setTimeout(() => {
                            if (isFinishedRef.current) return;
                            if (currentStepIndexRef.current !== originIndex) return;
                            handleNextRef.current();
                        }, 1000);
                    }}
                    stepAnswers={internalProgress.answers[currentStepIndex]}
                    playerState={playerStates[currentStepIndex]}
                    onPlayerStateChange={(state: any) => handlePlayerStateChange(currentStepIndex, state)}
                    topic={topic}
                    courseId={courseId}
                    unitId={unitId}
                    courseTitle={courseTitle}
                    unitTitle={unitTitle}
                    isFullscreen={isFullscreen}
                    revealedSentencesCount={revealedSentencesCount}
                    flippedCards={flippedCards}
                    flippedAnagramCards={flippedAnagramCards}
                    onCardFlip={handleCardFlip}
                    onSlideScrolledToEnd={handleSlideScrolledToEnd}
                    onAllSlidesViewed={handleAllSlidesViewed}
                    onSlideProgress={handleSlideProgress}
                    onMultiAnswer={handleLocalMultiAnswer}
                    onAllTfAnswered={handleLocalAllTfAnswered}
                    onAnimationStart={handleAnimationStart}
                    onAnimationEnd={handleAnimationEnd}
                    isVisualMaximized={isVisualMaximized}
                    onToggleVisualMaximize={() => setIsVisualMaximized(prev => !prev)}
                    isSingleCardMode={isSingleCardMode}
                    animationSpeed={animationSpeed}
                    fontSizeScale={fontSizeScale}
                    hideUI={hideUI}
                    isPdfSlideBarCollapsed={isPdfSlideBarCollapsed}
                    onPdfSlideBarCollapsedChange={setIsPdfSlideBarCollapsed}
                    onNextStep={handleNext}
                    onPrevStep={handlePrev}
                    currentStepIndex={currentStepIndex}
                    isTeacher={isTeacher}
                    presentationTheme={presentationTheme}
                    presentationFont={presentationFont}
                    isAutoReadEnabled={isAutoReadEnabled}
                    slideLayoutMode={slideLayoutMode}
                    onStepCompleted={handleStepCompleted}
                    onJumpToStep={isTeacher ? (stepIdx: number) => {
                        setDirection(stepIdx > currentStepIndex ? 1 : -1);
                        setCurrentStepIndex(stepIdx);
                        resetStepLocalState();
                    } : undefined}
                  />
                  </StepShell>
                </motion.div>
                    );
                })()}
              </AnimatePresence>
           </div>
        </div>
        
        {/* AÇMA TUŞU (Öğretmen modunda bar gizliyken görünür - HİÇBİR KOŞULDA KAYBOLMAZ) */}
        {isTeacher && hideUI && (
            <>
                <div 
                    onClick={() => {
                        userDockHiddenRef.current = false;
                        setHideUI(false);
                    }} 
                    className={cn(
                        "absolute bottom-0 left-0 right-0 h-3 cursor-pointer z-[99] pointer-events-auto transition-colors",
                        isLightBoard ? "hover:bg-indigo-500/15" : isVibrantStudio ? "hover:bg-purple-500/25" : "hover:bg-indigo-500/20"
                    )} 
                    title="Alt Menüyü Aç"
                />
                {(!isPdfStep || isPdfSlideBarCollapsed) && (
                <div className="absolute bottom-0 left-1/2 -translate-x-1/2 z-[100] animate-in fade-in pointer-events-auto select-none flex items-end gap-0.5">
                     <button 
                        type="button"
                        onClick={(e) => {
                             e.stopPropagation();
                             userDockHiddenRef.current = false;
                             setHideUI(false);
                        }}
                        className={cn(
                            "w-9 h-9 rounded-t-xl rounded-b-none flex items-center justify-center transition-all cursor-pointer hover:opacity-100 active:scale-95 group bg-transparent border-0 shadow-none opacity-55",
                            isGame3D
                                ? "text-amber-300"
                                : isLightBoard
                                ? "text-slate-700"
                                : isVibrantStudio
                                    ? "text-purple-200"
                                    : "text-white"
                        )}
                        title="Alt Menüyü Aç"
                     >
                        <ChevronUp className="w-5 h-5 transition-transform group-hover:-translate-y-0.5" />
                     </button>
                     <button
                        type="button"
                        onClick={(e) => {
                            e.stopPropagation();
                            handleContinueOrNext();
                        }}
                        disabled={!isNextButtonEnabled || (currentStepIndex === steps.length - 1 && isFinished)}
                        className={cn(
                            "w-9 h-9 rounded-t-xl rounded-b-none flex items-center justify-center transition-all cursor-pointer hover:opacity-100 active:scale-95 disabled:opacity-20 disabled:cursor-not-allowed bg-transparent border-0 shadow-none opacity-55",
                            isGame3D
                                ? "text-amber-300"
                                : isLightBoard
                                ? "text-slate-700"
                                : isVibrantStudio
                                    ? "text-purple-200"
                                    : "text-white"
                        )}
                        title={currentStepIndex === steps.length - 1 ? "Dersi Bitir" : "Sonraki Sayfaya Geç"}
                        aria-label={currentStepIndex === steps.length - 1 ? "Dersi Bitir" : "Sonraki Sayfaya Geç"}
                     >
                        <ArrowRight className="w-5 h-5 stroke-[2.5]" />
                     </button>
                     {isPdfStep && (
                          <button
                             type="button"
                             onClick={(e) => {
                                 e.stopPropagation();
                                 setIsPdfSlideBarCollapsed(prev => !prev);
                             }}
                             className={cn(
                                "w-9 h-9 rounded-t-xl rounded-b-none flex items-center justify-center transition-all cursor-pointer hover:opacity-100 active:scale-95 bg-transparent border-0 shadow-none opacity-55",
                                isGame3D
                                    ? "text-rose-300"
                                    : isLightBoard
                                    ? "text-rose-600"
                                    : "text-rose-400"
                             )}
                             title={isPdfSlideBarCollapsed ? "Slayt Çubuğunu Göster" : "Slayt Çubuğunu Gizle"}
                             aria-label={isPdfSlideBarCollapsed ? "Slayt Çubuğunu Göster" : "Slayt Çubuğunu Gizle"}
                          >
                             <Layers className="w-5 h-5" />
                          </button>
                     )}
                     {showWheelButton && onOpenWheel && (
                          <button
                             type="button"
                             onClick={(e) => {
                                 e.stopPropagation();
                                 onOpenWheel();
                             }}
                             className={cn(
                                "h-9 px-3 rounded-t-xl rounded-b-none text-xs font-black flex items-center gap-1 transition-all cursor-pointer hover:opacity-100 active:scale-95 bg-transparent border-0 shadow-none opacity-55",
                                isGame3D
                                    ? "text-amber-300"
                                    : isLightBoard
                                    ? "text-slate-700"
                                    : isVibrantStudio
                                        ? "text-purple-200"
                                        : "text-white"
                             )}
                             title="Öğrenci Kura Çarkı (R)"
                          >
                             <span className="text-base">🎡</span>
                             <span>Çark (R)</span>
                          </button>
                     )}
                </div>
                )}
            </>
        )}

        {/* ══ 3D OYUN MODUNDA: ASIL 3D AHŞAP VE ALTIN RAF DOCK KONSOLU ══ */}
        {isGame3D ? (() => {
            const { hasUnrevealedItems, currentCount, totalItems } = getStepRevealStatus();
            return (
                <div
                    className={cn(
                        "z-30 transition-all duration-300 ease-in-out px-2 pb-1 pt-0.5 w-full flex-shrink-0 relative pointer-events-auto",
                        hideUI ? "h-0 p-0 overflow-hidden opacity-0 pointer-events-none" : "opacity-100"
                    )}
                    onClick={(e) => e.stopPropagation()}
                >
                    {/* Alt Menüyü Gizle Butonu */}
                    {!hideUI && (
                        <div className="absolute -top-3.5 left-1/2 -translate-x-1/2 z-40 pointer-events-auto">
                            <button
                                type="button"
                                onClick={(e) => {
                                    e.stopPropagation();
                                    userDockHiddenRef.current = true;
                                    setHideUI(true);
                                }}
                                className="h-4.5 px-3 rounded-t-xl text-[10px] font-black border-t border-x shadow-md backdrop-blur-md transition-all flex items-center justify-center cursor-pointer bg-[#290e02] hover:bg-[#451a03] text-amber-300 border-amber-500/40 shadow-black/80"
                                title="Alt Menüyü Gizle"
                            >
                                <ChevronDown className="h-3 w-3" />
                            </button>
                        </div>
                    )}
                    <PresentationWoodenTray
                        currentStepIndex={currentStepIndex}
                        totalSteps={steps.length}
                        score={internalProgress.score || 250 + currentStepIndex * 50}
                        onPrev={handlePrev}
                        onNext={handleContinueOrNext}
                        onSkip={handleNext}
                        isNextButtonEnabled={isNextButtonEnabled}
                        hasUnrevealedItems={hasUnrevealedItems}
                        currentRevealCount={currentCount}
                        totalRevealCount={totalItems}
                        completeButtonText={completeButtonText}
                    />
                </div>
            );
        })() : isTeacher ? (() => {
            const dockBtnBaseClass = isSketchnote
                ? "bg-white hover:bg-[#fefce8] text-[#1e293b] font-black border-2 border-[#1e293b]/35 shadow-[1.5px_1.5px_0_rgba(30,41,59,0.2)]"
                : isEditorialGold
                    ? "bg-[#f6efe0] hover:bg-[#ede1c7] text-[#5c4212] font-black border border-[#c8a24a]/45 shadow-xs"
                    : isLightBoard
                        ? "bg-slate-100 hover:bg-slate-200 text-slate-950 font-black border border-slate-300 shadow-xs"
                        : isVibrantStudio
                            ? "bg-[#131635] hover:bg-[#1f2452] text-white font-black border border-purple-400/40 shadow-xs"
                            : "bg-slate-900/90 hover:bg-slate-800 text-white font-black border border-white/20 shadow-xs";

            return (
                <div
                    onMouseEnter={() => { setIsDockHovered(true); setIsDockIdle(false); }}
                    onMouseLeave={() => setIsDockHovered(false)}
                    className={cn(
                        "z-30 transition-all duration-300 ease-in-out px-3 pb-2.5 pt-1 w-full",
                        isImmersiveStep ? "absolute bottom-0 left-0 right-0 pointer-events-none" : "flex-shrink-0 relative",
                        hideUI ? "h-0 p-0 overflow-hidden opacity-0 pointer-events-none" : (isDockIdle ? "opacity-30 hover:opacity-100" : "opacity-100")
                    )}
                    onClick={(e) => e.stopPropagation()}
                >
                    {/* Alt Menüyü Gizle Butonu */}
                    {!hideUI && (
                        <div className="absolute -top-4 left-1/2 -translate-x-1/2 z-40 pointer-events-auto">
                            <button
                                type="button"
                                onClick={(e) => {
                                    e.stopPropagation();
                                    userDockHiddenRef.current = true;
                                    setHideUI(true);
                                }}
                                className={cn(
                                    "h-5 px-3 rounded-t-xl text-xs font-black border-t border-x shadow-md backdrop-blur-md transition-all flex items-center justify-center cursor-pointer",
                                    isSketchnote
                                        ? "bg-[#fffdf7] hover:bg-[#fefce8] text-[#1e293b] border-[#1e293b]/40"
                                        : isEditorialGold
                                            ? "bg-[#fffdf8] hover:bg-[#f6efe0] text-[#785315] border-[#c8a24a]/50"
                                            : isLightBoard
                                                ? "bg-white hover:bg-slate-100 text-slate-950 border-slate-300 shadow-slate-200/50"
                                                : isVibrantStudio
                                                    ? "bg-[#0b0e22] hover:bg-[#141836] text-white border-purple-500/40 shadow-[0_4px_15px_rgba(168,85,247,0.2)]"
                                                    : "bg-slate-950 hover:bg-slate-900 text-white border-white/20 shadow-black/60"
                                )}
                                title="Alt Menüyü Gizle (V)"
                            >
                                <ChevronDown className="h-3.5 w-3.5" />
                            </button>
                        </div>
                    )}
                    <div className={cn(
                        "presentation-dock w-full max-w-4xl mx-auto rounded-2xl sm:rounded-full backdrop-blur-2xl flex items-center justify-between gap-2 px-3 sm:px-4 py-1.5 pointer-events-auto transition-all duration-300",
                        isSketchnote
                            ? "bg-[#fffdf7]/98 border-[2.5px] border-[#1e293b] shadow-[4px_4px_0_#1e293b] text-[#1e293b]"
                            : isEditorialGold
                                ? "bg-[#fffdf8]/95 border border-[#c8a24a]/50 shadow-[0_14px_42px_rgba(120,85,20,0.16)] text-slate-900"
                                : isLightBoard
                                    ? "bg-white/95 border border-slate-300 shadow-[0_10px_30px_rgba(15,23,42,0.1)] text-slate-950"
                                    : isVibrantStudio
                                        ? "bg-[#090b1c]/95 border-2 border-purple-500/40 shadow-[0_14px_45px_rgba(168,85,247,0.35)] text-white"
                                        : "bg-slate-950/92 border border-white/15 shadow-[0_14px_45px_rgba(0,0,0,0.9)] text-white"
                    )}>

                        {/* SOL: Geri + Araçlar + Çark + Tam Ekran */}
                        <div className="flex items-center gap-1.5 shrink-0">
                            <button
                                onClick={handlePrev}
                                disabled={currentStepIndex === 0}
                                className={cn(
                                    "w-8 h-8 rounded-xl disabled:opacity-25 disabled:cursor-not-allowed flex items-center justify-center transition-all active:scale-95 cursor-pointer",
                                    dockBtnBaseClass
                                )}
                                title="Önceki Sayfa"
                            >
                                <ArrowLeft className="w-4 h-4" />
                            </button>

                            {/* Sunum Araçları Butonu (Araçlar) */}
                            {onOpenTools && (
                                <button
                                    onClick={onOpenTools}
                                    className={cn(
                                        "h-8 px-3 rounded-xl flex items-center gap-1.5 text-xs font-black transition-all active:scale-95 cursor-pointer",
                                        isSketchnote
                                            ? "border-2 border-[#1e293b] bg-[#fef08a] hover:bg-[#fde047] text-[#1e293b] shadow-[2px_2px_0_#1e293b]"
                                            : isLightBoard
                                            ? "border border-indigo-300 bg-indigo-50 hover:bg-indigo-100 text-indigo-900"
                                            : isVibrantStudio
                                                ? "border border-purple-300 bg-purple-900/80 hover:bg-purple-800 text-white"
                                                : "border border-indigo-400/50 bg-indigo-950/80 hover:bg-indigo-900 text-white"
                                    )}
                                    title="Sunum Araçları ve Ayarlar"
                                >
                                    <Sparkles className={cn(
                                        "w-3.5 h-3.5", 
                                        isSketchnote ? "text-[#854d0e]" : isLightBoard ? "text-indigo-700" : isVibrantStudio ? "text-cyan-300" : "text-indigo-300"
                                    )} />
                                    <span>Araçlar</span>
                                </button>
                            )}

                            {/* Kolay Açma Çark Butonu (Hızlı Kura / Çark) */}
                            {showWheelButton && onOpenWheel && (
                                <div className="relative flex items-center group/wheel">
                                    <button
                                        onClick={onOpenWheel}
                                        className={cn(
                                            "h-8 px-3 rounded-xl flex items-center gap-1.5 text-xs font-black transition-all active:scale-95 cursor-pointer",
                                            isSketchnote
                                                ? "border-2 border-[#1e293b] bg-[#fbcfe8] hover:bg-[#f9a8d4] text-[#831843] shadow-[2px_2px_0_#1e293b]"
                                                : isLightBoard
                                                ? "border border-amber-400 bg-amber-100 hover:bg-amber-200 text-amber-950"
                                                : "border border-amber-300 bg-amber-400 hover:bg-amber-300 text-slate-950"
                                        )}
                                        title="Öğrenci Kura Çarkı (R)"
                                    >
                                        <span className="text-sm">🎡</span>
                                        <span className="hidden md:inline">Çark</span>
                                    </button>
                                    {onCloseWheelButton && (
                                        <button
                                            type="button"
                                            onClick={(e) => {
                                                e.stopPropagation();
                                                onCloseWheelButton();
                                            }}
                                            className={cn(
                                                "opacity-0 group-hover/wheel:opacity-100 -ml-2 -mt-3.5 z-10 w-4 h-4 rounded-full flex items-center justify-center text-[10px] font-bold transition-opacity cursor-pointer shadow-sm",
                                                isLightBoard ? "bg-slate-300 text-slate-950" : "bg-slate-800 text-white"
                                            )}
                                            title="Kısayolu kaldır"
                                        >
                                            ×
                                        </button>
                                    )}
                                </div>
                            )}

                            {/* Tam Ekran / Küçült Butonu */}
                            <button
                                type="button"
                                data-fullscreen-skip="true"
                                onClick={toggleDocFullscreen}
                                className={cn(
                                    "h-8 px-2.5 rounded-xl flex items-center gap-1 text-xs font-black transition-all active:scale-95 cursor-pointer",
                                    isDocFullscreen
                                        ? (isLightBoard 
                                            ? "bg-rose-100 border border-rose-400 text-rose-900 hover:bg-rose-200" 
                                            : "bg-rose-600/35 border border-rose-400 text-white hover:bg-rose-600/50")
                                        : dockBtnBaseClass
                                )}
                                title={isDocFullscreen ? "Tam Ekrandan Çık (F)" : "Tam Ekran Yap (F)"}
                            >
                                {isDocFullscreen ? (
                                    <>
                                        <Minimize className="w-3.5 h-3.5" />
                                        <span className="hidden lg:inline">Küçült</span>
                                    </>
                                ) : (
                                    <>
                                        <Maximize className="w-3.5 h-3.5" />
                                        <span className="hidden lg:inline">Tam Ekran</span>
                                    </>
                                )}
                            </button>

                            {/* Alt Menüyü Gizle Butonu */}
                            <button
                                onClick={() => {
                                    userDockHiddenRef.current = true;
                                    setHideUI(true);
                                }}
                                className={cn(
                                    "h-8 w-8 rounded-xl flex items-center justify-center text-xs font-black transition-all active:scale-95 cursor-pointer",
                                    dockBtnBaseClass
                                )}
                                title="Alt Menüyü Gizle"
                            >
                                <EyeOff className="w-3.5 h-3.5" />
                            </button>
                        </div>

                        {/* ORTA: Tıklanabilir Segmentli İlerleme Çubuğu + Başlıklı Sayfa Seçici */}
                        <div className="flex-1 flex flex-col items-center gap-1 max-w-md min-w-0 px-1">
                            {/* Segmentli Çubuk (Tıklanabilir) */}
                            <div className="w-full flex items-center gap-1 h-2 px-1">
                                {steps.length <= 24 ? (
                                    steps.map((s, idx) => (
                                        <button
                                            key={idx}
                                            type="button"
                                            onClick={() => {
                                                if (idx === currentStepIndex) return;
                                                setDirection(idx > currentStepIndex ? 1 : -1);
                                                setCurrentStepIndex(idx);
                                                resetStepLocalState();
                                            }}
                                            title={`${idx + 1}. ${s.title || getStepTypeBadge(s.type)}`}
                                            className={cn(
                                                "h-1.5 flex-1 rounded-full transition-all duration-200 cursor-pointer hover:h-2",
                                                idx === currentStepIndex
                                                    ? (isSketchnote ? "bg-[#ca8a04] h-2" : isEditorialGold ? "bg-[#0f5132] h-2" : isLightBoard ? "bg-indigo-600 h-2" : isVibrantStudio ? "bg-fuchsia-400 h-2" : "bg-indigo-400 h-2")
                                                    : idx < currentStepIndex
                                                        ? (isSketchnote ? "bg-[#1e293b]/50" : isEditorialGold ? "bg-[#c8a24a]/70" : isLightBoard ? "bg-indigo-300" : "bg-indigo-400/50")
                                                        : (isSketchnote ? "bg-slate-300" : isEditorialGold ? "bg-[#c8a24a]/25" : isLightBoard ? "bg-slate-200" : "bg-white/15")
                                            )}
                                        />
                                    ))
                                ) : (
                                    <div className={cn("w-full h-1.5 rounded-full overflow-hidden", isLightBoard ? "bg-slate-200" : "bg-white/15")}>
                                        <div
                                            className={cn("h-full rounded-full transition-all duration-300", isSketchnote ? "bg-[#ca8a04]" : isEditorialGold ? "bg-[#0f5132]" : "bg-indigo-500")}
                                            style={{ width: `${((currentStepIndex + 1) / Math.max(steps.length, 1)) * 100}%` }}
                                        />
                                    </div>
                                )}
                            </div>
                            {/* Başlıklı Sayfa Seçici */}
                            <Select value={currentStepIndex.toString()} onValueChange={(val) => {
                                const targetIndex = parseInt(val, 10);
                                if (!isNaN(targetIndex) && targetIndex !== currentStepIndex) {
                                    setDirection(targetIndex > currentStepIndex ? 1 : -1);
                                    setCurrentStepIndex(targetIndex);
                                    resetStepLocalState();
                                }
                            }}>
                                <SelectTrigger className={cn(
                                    "h-6 px-2.5 py-0 rounded-lg border text-[11px] font-black tracking-wide focus:ring-0 focus:ring-offset-0 w-auto max-w-full gap-1.5 cursor-pointer transition-all",
                                    isSketchnote
                                        ? "bg-[#fefce8] hover:bg-[#fef08a] text-[#1e293b] border-[#1e293b]/30"
                                        : isLightBoard 
                                        ? "bg-slate-100 hover:bg-slate-200 text-slate-900 border-slate-300" 
                                        : isVibrantStudio 
                                            ? "bg-[#131635] hover:bg-[#1e2350] text-white border-purple-400/50" 
                                            : "bg-slate-900/90 hover:bg-slate-800 text-white border-white/20"
                                )}>
                                    <span className="truncate max-w-[200px] sm:max-w-[260px]">
                                        {currentStepIndex + 1}/{steps.length} • {currentStep?.title || getStepTypeBadge(currentStep?.type)}
                                    </span>
                                </SelectTrigger>
                                <SelectContent className={cn(
                                    "backdrop-blur-xl border-2 shadow-2xl max-h-72",
                                    isLightBoard 
                                        ? "bg-white border-indigo-200 text-slate-950" 
                                        : isVibrantStudio 
                                            ? "bg-[#0b0d22] border-purple-500/50 text-white" 
                                            : "bg-slate-950 border-white/20 text-white"
                                )}>
                                    {steps.map((s, i) => (
                                        <SelectItem 
                                            key={i} 
                                            value={i.toString()} 
                                            className={cn(
                                                "text-xs font-bold cursor-pointer py-1.5",
                                                isLightBoard 
                                                    ? "text-slate-900 focus:bg-indigo-50 focus:text-indigo-950" 
                                                    : isVibrantStudio 
                                                        ? "text-white focus:bg-purple-600 focus:text-white" 
                                                        : "text-white focus:bg-slate-800 focus:text-white"
                                            )}
                                        >
                                            {i + 1}. {getStepTypeBadge(s.type)}{s.title ? ` — ${s.title}` : ''}
                                        </SelectItem>
                                    ))}
                                </SelectContent>
                            </Select>
                        </div>

                        {/* SAĞ: Bölüm Türü Rozeti + Atla + Devam */}
                        <div className="flex items-center gap-1.5 shrink-0">
                            <span className={cn(
                                "hidden lg:inline-flex items-center px-2.5 py-1 rounded-xl text-[11px] font-bold border",
                                isSketchnote
                                    ? "bg-[#f0f9ff] border-[#0284c7]/40 text-[#0369a1]"
                                    : isLightBoard
                                        ? "bg-slate-100 border-slate-300 text-slate-700"
                                        : "bg-white/5 border-white/15 text-slate-300"
                            )}>
                                {getStepTypeBadge(currentStep?.type)}
                            </span>

                            <button
                                onClick={handleNext}
                                className={cn(
                                    "h-8 px-2.5 rounded-xl text-xs font-black transition-all active:scale-95 cursor-pointer",
                                    dockBtnBaseClass
                                )}
                            >
                                Atla
                            </button>

                            {(() => {
                                const { hasUnrevealedItems, currentCount, totalItems } = getStepRevealStatus();
                                const isLastStep = currentStepIndex === steps.length - 1;

                                return (
                                    <button
                                        onClick={handleContinueOrNext}
                                        disabled={!isNextButtonEnabled || (isLastStep && isFinished)}
                                        className={cn(
                                            "h-8 px-3.5 rounded-xl text-xs font-black transition-all duration-200 active:scale-95 relative overflow-hidden flex items-center gap-1.5 shadow-sm cursor-pointer",
                                            !isNextButtonEnabled
                                                ? (isLightBoard 
                                                    ? "bg-slate-200 text-slate-700 border border-slate-300 cursor-not-allowed font-extrabold" 
                                                    : "bg-white/10 text-slate-300 border border-white/15 cursor-not-allowed font-extrabold")
                                                : isSketchnote
                                                    ? (isLastStep
                                                        ? "bg-[#22c55e] hover:bg-[#16a34a] text-white border-2 border-[#1e293b] shadow-[2px_2px_0_#1e293b]"
                                                        : "bg-[#38bdf8] hover:bg-[#0ea5e9] text-[#0f172a] border-2 border-[#1e293b] shadow-[2px_2px_0_#1e293b]")
                                                    : isEditorialGold
                                                        ? "bg-gradient-to-r from-[#0f5132] via-[#146c43] to-[#0f766e] hover:brightness-110 text-amber-50 border border-[#c8a24a]/60 shadow-sm"
                                                        : hasUnrevealedItems
                                                    ? (isLightBoard
                                                        ? "bg-gradient-to-r from-indigo-600 to-purple-600 text-white border border-indigo-400/50 shadow-sm"
                                                        : isVibrantStudio
                                                            ? "bg-gradient-to-r from-fuchsia-600 via-purple-600 to-cyan-500 text-white border border-fuchsia-400/50"
                                                            : "bg-gradient-to-r from-indigo-600 to-purple-600 text-white border border-indigo-400/40")
                                                    : isLastStep
                                                        ? "bg-gradient-to-r from-emerald-500 to-teal-600 text-white border border-emerald-400/40 shadow-sm"
                                                        : "bg-gradient-to-r from-indigo-600 to-blue-600 text-white border border-indigo-400/40 shadow-sm"
                                        )}
                                        title={!isNextButtonEnabled ? "Bu sayfadaki içeriği tamamlamadan sonraki adıma geçemezsin." : (hasUnrevealedItems ? "Sayfadaki sonraki içeriği göster" : (isLastStep ? "Dersi Bitir" : "Sonraki Sayfaya Geç"))}
                                    >
                                        <span className="relative flex items-center gap-1.5">
                                            {!isNextButtonEnabled ? (
                                                <>
                                                    <span>Kilitli</span>
                                                    <Lock className="w-3.5 h-3.5" />
                                                </>
                                            ) : hasUnrevealedItems ? (
                                                <>
                                                    <span>{totalItems > 1 ? `Devam Et (${currentCount}/${totalItems})` : "Devam Et"}</span>
                                                    <Sparkles className="w-3.5 h-3.5" />
                                                </>
                                            ) : isLastStep ? (
                                                <>
                                                    <span>{completeButtonText || 'Bitir'}</span>
                                                    <PartyPopper className="w-3.5 h-3.5" />
                                                </>
                                            ) : (
                                                <>
                                                    <span>İleri</span>
                                                    <ArrowRight className="w-3.5 h-3.5 stroke-[2.5]" />
                                                </>
                                            )}
                                        </span>
                                    </button>
                                );
                            })()}
                        </div>
                    </div>
                </div>
            );
        })() : (
            /* ══ ÖĞRENCİ MODU ALT AKSİYON BARI (MOBİL UYUMLU & BAŞPARMAK DOSTU) ══ */
            <div 
                className={cn(
                    "z-30 flex-shrink-0 relative w-full backdrop-blur-2xl px-3 py-2.5 sm:px-6 sm:py-3.5 shadow-2xl transition-all",
                    isLightBoard
                        ? "bg-white/95 border-t border-slate-300 text-slate-950"
                        : isVibrantStudio
                            ? "bg-[#090b1c]/95 border-t border-purple-500/30 text-white"
                            : "bg-slate-950/90 border-t border-white/10 text-white"
                )}
                onClick={(e) => e.stopPropagation()}
            >
                <div className="max-w-2xl mx-auto flex flex-col gap-2">
                    {/* Cevap Geri Bildirim Banner'ı (yalnızca gerçekten cevaplanan soru adımlarında) */}
                    {(() => {
                        const currentAnswer = internalProgress.answers[currentStepIndex];
                        const showAnswerBanner =
                            currentStep?.type !== 'trueFalseList' &&
                            currentAnswer &&
                            typeof currentAnswer.isCorrect === 'boolean';
                        if (!showAnswerBanner) return null;
                        return (
                        <motion.div 
                            initial={{ opacity: 0, y: 10 }}
                            animate={{ opacity: 1, y: 0 }}
                            className={cn(
                                "flex items-center justify-between px-3.5 py-2 rounded-xl border text-xs sm:text-sm font-bold backdrop-blur-md shadow-sm",
                                currentAnswer.isCorrect
                                    ? (isLightBoard
                                        ? "bg-emerald-50 border-emerald-300 text-emerald-800"
                                        : "bg-emerald-500/15 border-emerald-500/40 text-emerald-300 shadow-[0_0_15px_rgba(16,185,129,0.15)]")
                                    : (isLightBoard
                                        ? "bg-rose-50 border-rose-300 text-rose-800"
                                        : "bg-rose-500/15 border-rose-500/40 text-rose-300 shadow-[0_0_15px_rgba(244,63,94,0.15)]")
                            )}
                        >
                            <div className="flex items-center gap-2">
                                {currentAnswer.isCorrect ? (
                                    <>
                                        <CheckCircle2 className={cn("w-4 h-4 flex-shrink-0", isLightBoard ? "text-emerald-600" : "text-emerald-400")} />
                                        <span>Harika! Doğru cevap 🎉 (+{currentAnswer.awardedXP ?? (['mcq', 'fitb', 'tf', 'anagram', 'sentenceScramble'].includes(currentStep?.type || '') ? LESSON_REWARDS.question : LESSON_REWARDS.activityStep)} XP)</span>
                                    </>
                                ) : (
                                    <>
                                        <XCircle className={cn("w-4 h-4 flex-shrink-0", isLightBoard ? "text-rose-600" : "text-rose-400")} />
                                        <span>Farklı bir cevap seçtin, inceleyip devam et!</span>
                                    </>
                                )}
                            </div>
                        </motion.div>
                        );
                    })()}

                    {/* Butonlar Satırı */}
                    <div className="flex items-center gap-2.5 w-full">
                        {currentStepIndex > 0 && (
                            <button
                                type="button"
                                onClick={handlePrev}
                                className={cn(
                                    "h-12 w-12 sm:h-13 sm:w-13 rounded-2xl flex items-center justify-center transition-all active:scale-95 flex-shrink-0 shadow-sm cursor-pointer",
                                    isLightBoard
                                        ? "bg-slate-100 hover:bg-slate-200 border-2 border-slate-300 text-slate-950"
                                        : isVibrantStudio
                                            ? "bg-[#131635] hover:bg-[#1e2350] border border-purple-400/40 text-white"
                                            : "bg-white/5 hover:bg-white/10 border border-white/10 text-slate-300 hover:text-white"
                                )}
                                title="Önceki Adım"
                            >
                                <ChevronLeft className="w-5 h-5" />
                            </button>
                        )}

                        {(() => {
                            const { hasUnrevealedItems, currentCount, totalItems } = getStepRevealStatus();
                            const isLastStep = currentStepIndex === steps.length - 1;
                            const isCardStep = ['flashcard', 'anagramFlashcard'].includes(currentStep?.type || '');
                            const isGame = isCompletionGatedGameStep(currentStep);
                            const isQuizStep = ['mcq', 'fitb', 'tf'].includes(currentStep?.type || '');

                            let buttonLabel = "Sonraki Adım";
                            let buttonIcon = <ArrowRight className="w-4 h-4 stroke-[2.5]" />;

                            if (!isNextButtonEnabled) {
                                if (isCardStep) {
                                    const totalCards = (currentStep as any)?.cards?.length || 0;
                                    buttonLabel = `Kartları İncele (${exploredCards.size}/${totalCards})`;
                                    buttonIcon = <Layers className="w-4 h-4" />;
                                } else if (currentStep?.type === 'trueFalseList') {
                                    buttonLabel = "Tüm Soruları Cevapla";
                                    buttonIcon = <HelpCircle className="w-4 h-4" />;
                                } else if (currentStep?.type === 'matching' || (currentStep as any)?.type === 'conceptMatching') {
                                    buttonLabel = "Tüm Çiftleri Eşleştir";
                                    buttonIcon = <Shuffle className="w-4 h-4" />;
                                } else if (currentStep?.type === 'clozeParagraph') {
                                    buttonLabel = "Tüm Boşlukları Tamamla";
                                    buttonIcon = <HelpCircle className="w-4 h-4" />;
                                } else if (currentStep?.type === 'categorySort') {
                                    buttonLabel = "Tüm Kartları Sınıflandır";
                                    buttonIcon = <Layers className="w-4 h-4" />;
                                } else if (currentStep?.type === 'sentenceScramble') {
                                    buttonLabel = "Cümleyi Oluştur";
                                    buttonIcon = <Lock className="w-4 h-4" />;
                                } else if (currentStep?.type === 'pdfSlide') {
                                    const totalPages = slideViewProgress.total;
                                    buttonLabel = totalPages > 0
                                        ? `Sayfaları İncele (${Math.min(slideViewProgress.viewed, totalPages)}/${totalPages})`
                                        : "Sayfaları İncele";
                                    buttonIcon = <Lock className="w-4 h-4" />;
                                } else if (isGame) {
                                    buttonLabel = "Etkinliği Tamamla";
                                    buttonIcon = <Lock className="w-4 h-4" />;
                                } else if (isQuizStep || currentStep?.type === 'anagram') {
                                    buttonLabel = "Cevabını Seç";
                                    buttonIcon = <Lock className="w-4 h-4" />;
                                } else if (['content', 'objectiveList', 'accordion'].includes(currentStep?.type || '')) {
                                    if (hasUnrevealedItems) {
                                        buttonLabel = totalItems > 1 ? `Devam Et (${currentCount}/${totalItems})` : "Devam Et";
                                        buttonIcon = <Sparkles className="w-4 h-4 opacity-60" />;
                                    } else if (isLastStep) {
                                        buttonLabel = completeButtonText || "Dersi Tamamla";
                                        buttonIcon = <PartyPopper className="w-4 h-4 opacity-60" />;
                                    } else {
                                        buttonLabel = "Sonraki Adım";
                                        buttonIcon = <ArrowRight className="w-4 h-4 stroke-[2.5] opacity-60" />;
                                    }
                                } else {
                                    buttonLabel = "Sonraki Adım";
                                    buttonIcon = <ArrowRight className="w-4 h-4 stroke-[2.5]" />;
                                }
                            } else if (hasUnrevealedItems) {
                                buttonLabel = totalItems > 1 ? `Devam Et (${currentCount}/${totalItems})` : "Devam Et";
                                buttonIcon = <Sparkles className="w-4 h-4 text-amber-300" />;
                            } else if (isLastStep) {
                                buttonLabel = completeButtonText || "Dersi Tamamla";
                                buttonIcon = <PartyPopper className="w-4 h-4" />;
                            } else if (isGame) {
                                buttonLabel = "Sonraki Adım";
                                buttonIcon = <ArrowRight className="w-4 h-4 stroke-[2.5]" />;
                            }

                            return (
                                <button
                                    type="button"
                                    onClick={handleContinueOrNext}
                                    disabled={!isNextButtonEnabled || (isLastStep && isFinished)}
                                    className={cn(
                                        "flex-1 min-h-12 sm:min-h-[3.25rem] h-auto py-2 px-3 sm:px-4 rounded-2xl font-black text-sm sm:text-base transition-all duration-200 active:scale-[0.98] relative overflow-hidden flex items-center justify-center gap-2 shadow-lg cursor-pointer",
                                        !isNextButtonEnabled
                                            ? (isLightBoard 
                                                ? "bg-slate-200 border-2 border-slate-300 text-slate-700 cursor-not-allowed font-extrabold"
                                                : isVibrantStudio
                                                    ? "bg-[#131635] border border-purple-400/20 text-slate-400 cursor-not-allowed font-extrabold"
                                                    : "bg-slate-900/80 border border-white/10 text-slate-400 cursor-not-allowed font-extrabold")
                                            : hasUnrevealedItems
                                                ? (isLightBoard
                                                    ? "bg-gradient-to-r from-indigo-600 via-purple-600 to-pink-600 text-white border border-indigo-400/50 shadow-indigo-300/40 hover:shadow-indigo-400/50"
                                                    : isVibrantStudio
                                                        ? "bg-gradient-to-r from-fuchsia-600 via-purple-600 to-cyan-500 text-white border border-fuchsia-400/50 shadow-purple-500/35 hover:shadow-purple-500/50"
                                                        : "bg-gradient-to-r from-purple-600 via-indigo-600 to-pink-600 text-white border border-purple-400/40 shadow-purple-500/25 hover:shadow-purple-500/40")
                                                : isLastStep
                                                    ? "bg-gradient-to-r from-emerald-500 via-green-500 to-teal-500 text-white border border-emerald-400/50 shadow-emerald-500/30 hover:shadow-emerald-500/50"
                                                    : (isLightBoard
                                                        ? "bg-gradient-to-r from-indigo-600 to-blue-600 text-white border border-indigo-400/50 shadow-indigo-300/40 hover:shadow-indigo-400/50"
                                                        : isVibrantStudio
                                                            ? "bg-gradient-to-r from-purple-600 via-indigo-600 to-cyan-500 text-white border border-purple-400/50 shadow-purple-500/35 hover:shadow-purple-500/50"
                                                            : "bg-gradient-to-r from-indigo-600 via-purple-600 to-pink-600 text-white border border-indigo-400/40 shadow-indigo-500/25 hover:shadow-indigo-500/40")
                                    )}
                                >
                                    {isNextButtonEnabled && (
                                        <div className="absolute inset-0 bg-[radial-gradient(circle_at_30%_50%,rgba(255,255,255,0.2),transparent_60%)]" />
                                    )}
                                    <span className="relative flex items-center justify-center gap-2">
                                        <span>{buttonLabel}</span>
                                        {buttonIcon}
                                    </span>
                                </button>
                            );
                        })()}
                    </div>
                </div>
            </div>
        )}
      </div>
    );
}