'use client';

import React, { useState, useEffect, useRef, useMemo, useCallback } from 'react';
import Link from 'next/link';
import Image from 'next/image';
import confetti from 'canvas-confetti';
import {
    Dialog,
    DialogContent,
    DialogHeader,
    DialogTitle,
} from '@/components/ui/dialog';
import { Button } from '@/components/ui/button';
import { Badge } from '@/components/ui/badge';
import { cn } from '@/lib/utils';
import { useAuth } from '@/context/auth-context';
import {
    pullElifbaPracticeSession,
    readElifbaPracticeSession,
    writeElifbaPracticeSessionLocal,
    writeElifbaPracticeSessionRemote,
    type ElifbaPracticeSessionSnapshot,
} from '@/lib/elifba-practice-session';
import {
    DIYANET_ELIFBA_STAGES,
    getStageItemAssetUrls,
    getStageItemMeta,
    getNextDiyanetStage,
} from '@/lib/elifba-curriculum';
import { ELIFBA_UNITS } from '@/lib/elifba-data';
import {
    Volume2,
    VolumeX,
    Play,
    RotateCcw,
    CheckCircle2,
    XCircle,
    Sparkles,
    Gamepad2,
    Star,
    Heart,
    Trophy,
    ArrowRight,
    ArrowLeft,
    GraduationCap,
    Check,
    ChevronRight,
    ChevronLeft,
    Lightbulb,
    BookOpen,
    Compass,
    Gauge,
} from 'lucide-react';

// Web Audio API Sentezleyicisi (Sıfır gecikmeli ses efektleri)
const playToneSound = (type: 'correct' | 'wrong' | 'celebrate' | 'click') => {
    try {
        const AudioCtx = window.AudioContext || (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext;
        if (!AudioCtx) return;
        const ctx = new AudioCtx();

        if (type === 'correct') {
            const osc1 = ctx.createOscillator();
            const osc2 = ctx.createOscillator();
            const gain = ctx.createGain();
            osc1.type = 'triangle';
            osc2.type = 'sine';
            osc1.frequency.setValueAtTime(523.25, ctx.currentTime);
            osc1.frequency.exponentialRampToValueAtTime(783.99, ctx.currentTime + 0.12);
            osc2.frequency.setValueAtTime(659.25, ctx.currentTime + 0.05);
            osc2.frequency.exponentialRampToValueAtTime(1046.5, ctx.currentTime + 0.22);
            gain.gain.setValueAtTime(0.14, ctx.currentTime);
            gain.gain.exponentialRampToValueAtTime(0.001, ctx.currentTime + 0.32);
            osc1.connect(gain);
            osc2.connect(gain);
            gain.connect(ctx.destination);
            osc1.start();
            osc2.start(ctx.currentTime + 0.04);
            osc1.stop(ctx.currentTime + 0.32);
            osc2.stop(ctx.currentTime + 0.32);
        } else if (type === 'wrong') {
            const osc = ctx.createOscillator();
            const gain = ctx.createGain();
            osc.type = 'sawtooth';
            osc.frequency.setValueAtTime(260, ctx.currentTime);
            osc.frequency.exponentialRampToValueAtTime(160, ctx.currentTime + 0.25);
            gain.gain.setValueAtTime(0.11, ctx.currentTime);
            gain.gain.exponentialRampToValueAtTime(0.001, ctx.currentTime + 0.28);
            osc.connect(gain);
            gain.connect(ctx.destination);
            osc.start();
            osc.stop(ctx.currentTime + 0.28);
        } else if (type === 'celebrate') {
            const notes = [523.25, 659.25, 783.99, 1046.5];
            notes.forEach((freq, idx) => {
                const osc = ctx.createOscillator();
                const gain = ctx.createGain();
                osc.type = 'triangle';
                osc.frequency.setValueAtTime(freq, ctx.currentTime + idx * 0.1);
                gain.gain.setValueAtTime(0.14, ctx.currentTime + idx * 0.1);
                gain.gain.exponentialRampToValueAtTime(0.001, ctx.currentTime + idx * 0.1 + 0.3);
                osc.connect(gain);
                gain.connect(ctx.destination);
                osc.start(ctx.currentTime + idx * 0.1);
                osc.stop(ctx.currentTime + idx * 0.1 + 0.3);
            });
        } else if (type === 'click') {
            const osc = ctx.createOscillator();
            const gain = ctx.createGain();
            osc.type = 'sine';
            osc.frequency.setValueAtTime(800, ctx.currentTime);
            gain.gain.setValueAtTime(0.04, ctx.currentTime);
            gain.gain.exponentialRampToValueAtTime(0.001, ctx.currentTime + 0.05);
            osc.connect(gain);
            gain.connect(ctx.destination);
            osc.start();
            osc.stop(ctx.currentTime + 0.05);
        }
    } catch {
        // Ses sentezi desteklenmiyorsa sessizce geç
    }
};

export type ElifbaStepPracticeDialogProps = {
    open: boolean;
    onOpenChange: (open: boolean) => void;
    initialStageId?: string;
    onSelectNextStage?: (nextStageId: string) => void;
};

type QuizQuestion = {
    id: string;
    type: 'audio_to_card' | 'true_false';
    targetIndex: number;
    promptText: string;
    audioUrl?: string;
    correctAudioUrl?: string;
    options: {
        index: number;
        img: string;
        name: string;
        reading?: string;
        isCorrect: boolean;
    }[];
    tfData?: {
        isMatch: boolean;
    };
};

type ResolvedStage = {
    id: string;
    stepNumber: number;
    title: string;
    shortTitle: string;
    sectionTitle: string;
    itemCount: number;
    isDua: boolean;
};

function getPracticeSignature(s: {
    stageId: string;
    activeTab: 'exercise' | 'quiz' | 'result';
    exerciseIndex: number;
    completedItems: Record<string, boolean> | Record<number, boolean>;
    questions: any[];
    currentQuestionIndex: number;
    score: number;
    streak: number;
    maxStreak: number;
    lives: number;
    selectedOptionIndex: number | null;
    answerFeedback: 'correct' | 'wrong' | null;
    mistakes: number[];
}): string {
    const completed = Object.keys(s.completedItems || {})
        .filter((key) => Boolean((s.completedItems as Record<string, boolean>)[key]))
        .map((key) => Number(key))
        .filter((num) => Number.isFinite(num))
        .sort((a, b) => a - b);
    return JSON.stringify([
        s.stageId,
        s.activeTab,
        s.exerciseIndex,
        completed,
        s.questions,
        s.currentQuestionIndex,
        s.score,
        s.streak,
        s.maxStreak,
        s.lives,
        s.selectedOptionIndex,
        s.answerFeedback,
        s.mistakes,
    ]);
}

export function ElifbaStepPracticeDialog({
    open,
    onOpenChange,
    initialStageId = 'cuz1',
    onSelectNextStage,
}: ElifbaStepPracticeDialogProps) {
    const { user } = useAuth();
    const sessionUid = user?.uid ?? null;
    const sessionUserKey = sessionUid || 'guest';
    const [currentStageId, setCurrentStageId] = useState<string>(initialStageId);
    const [activeTab, setActiveTab] = useState<'exercise' | 'quiz' | 'result'>('exercise');

    // Ses Kontrolleri
    const [soundEnabled, setSoundEnabled] = useState<boolean>(true);
    const [isPlayingAudio, setIsPlayingAudio] = useState<boolean>(false);
    const [playbackRate, setPlaybackRate] = useState<number>(1.0);
    const audioRef = useRef<HTMLAudioElement | null>(null);
    const advanceTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);
    const quizAdvanceTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);
    const contentScrollRef = useRef<HTMLDivElement | null>(null);

    // Egzersiz Modu State'leri
    const [exerciseIndex, setExerciseIndex] = useState<number>(1);
    const [completedItems, setCompletedItems] = useState<Record<number, boolean>>({});

    // Oyun & Test (Quiz) State'leri
    const [questions, setQuestions] = useState<QuizQuestion[]>([]);
    const [currentQuestionIndex, setCurrentQuestionIndex] = useState<number>(0);
    const [score, setScore] = useState<number>(0);
    const [streak, setStreak] = useState<number>(0);
    const [maxStreak, setMaxStreak] = useState<number>(0);
    const [lives, setLives] = useState<number>(3);
    const [selectedOptionIndex, setSelectedOptionIndex] = useState<number | null>(null);
    const [answerFeedback, setAnswerFeedback] = useState<'correct' | 'wrong' | null>(null);
    const [mistakes, setMistakes] = useState<number[]>([]);

    // Oturum kalıcılığı referansları
    const practiceHydratedKeyRef = useRef<string | null>(null);
    const practiceLastInitialStageRef = useRef<string | null>(null);
    const practiceSessionUpdatedAtRef = useRef<number>(0);
    const practiceLastSavedRef = useRef<string | null>(null);
    const practicePendingHydrationSignatureRef = useRef<string | null>(null);
    const practiceRemoteTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);
    const practiceRemotePayloadRef = useRef<{ uid: string; snapshot: ElifbaPracticeSessionSnapshot } | null>(null);

    const flushPracticeRemoteSave = useCallback(() => {
        const payload = practiceRemotePayloadRef.current;
        practiceRemotePayloadRef.current = null;
        if (practiceRemoteTimerRef.current) {
            clearTimeout(practiceRemoteTimerRef.current);
            practiceRemoteTimerRef.current = null;
        }
        if (payload) {
            void writeElifbaPracticeSessionRemote(payload.uid, payload.snapshot);
        }
    }, []);

    const applyPracticeSnapshot = useCallback((snapshot: ElifbaPracticeSessionSnapshot) => {
        setCurrentStageId(snapshot.stageId);
        setActiveTab(snapshot.activeTab);
        setExerciseIndex(snapshot.exerciseIndex);
        setCompletedItems(
            Object.fromEntries(
                Object.entries(snapshot.completedItems || {}).map(([key, val]) => [Number(key), Boolean(val)])
            )
        );
        setQuestions((snapshot.questions || []) as QuizQuestion[]);
        setCurrentQuestionIndex(snapshot.currentQuestionIndex);
        setScore(snapshot.score);
        setStreak(snapshot.streak);
        setMaxStreak(snapshot.maxStreak);
        setLives(snapshot.lives);
        setSelectedOptionIndex(snapshot.selectedOptionIndex);
        setAnswerFeedback(snapshot.answerFeedback);
        setMistakes(snapshot.mistakes || []);
        practicePendingHydrationSignatureRef.current = getPracticeSignature(snapshot);
        practiceSessionUpdatedAtRef.current = snapshot.updatedAt;
    }, []);

    const resetStageState = useCallback((stageId: string) => {
        setCurrentStageId(stageId);
        setExerciseIndex(1);
        setCompletedItems({});
        setQuestions([]);
        setCurrentQuestionIndex(0);
        setScore(0);
        setStreak(0);
        setMaxStreak(0);
        setLives(3);
        setSelectedOptionIndex(null);
        setAnswerFeedback(null);
        setMistakes([]);
        setActiveTab('exercise');
    }, []);

    useEffect(() => {
        contentScrollRef.current?.scrollTo({ top: 0 });
    }, [activeTab, currentQuestionIndex]);

    // Aşama veya Namaz Duası Çözümleme
    const matchedUnit = useMemo(() => {
        return ELIFBA_UNITS.find((u) => u.id === currentStageId);
    }, [currentStageId]);

    const currentStage: ResolvedStage = useMemo(() => {
        const diyanetStage =
            DIYANET_ELIFBA_STAGES.find((s) => s.id === currentStageId) ||
            DIYANET_ELIFBA_STAGES.find((s) => String(s.stepNumber) === currentStageId);

        if (diyanetStage) {
            return {
                id: diyanetStage.id,
                stepNumber: diyanetStage.stepNumber,
                title: diyanetStage.title,
                shortTitle: diyanetStage.shortTitle || diyanetStage.sectionTitle,
                sectionTitle: diyanetStage.sectionTitle,
                itemCount: diyanetStage.itemCount,
                isDua: false,
            };
        }

        if (matchedUnit) {
            return {
                id: matchedUnit.id,
                stepNumber: matchedUnit.number,
                title: matchedUnit.title,
                shortTitle: matchedUnit.shortTitle,
                sectionTitle: matchedUnit.type === 'dua' ? 'Namaz Duaları' : 'Elifba Cüzü',
                itemCount: matchedUnit.itemCount,
                isDua: matchedUnit.type === 'dua',
            };
        }

        const fallback = DIYANET_ELIFBA_STAGES[0];
        return {
            id: fallback.id,
            stepNumber: fallback.stepNumber,
            title: fallback.title,
            shortTitle: fallback.shortTitle || fallback.sectionTitle,
            sectionTitle: fallback.sectionTitle,
            itemCount: fallback.itemCount,
            isDua: false,
        };
    }, [currentStageId, matchedUnit]);

    const nextStage = useMemo(() => {
        if (currentStage.isDua) {
            const duaIdx = ELIFBA_UNITS.findIndex((u) => u.id === currentStage.id);
            const candidate = duaIdx >= 0 ? ELIFBA_UNITS[duaIdx + 1] : undefined;
            if (candidate && candidate.type === 'dua') {
                return { id: candidate.id, stepNumber: candidate.number, title: candidate.title, isDua: true };
            }
            return null;
        }
        const diyanetNext = getNextDiyanetStage(currentStage.id);
        return diyanetNext ? { id: diyanetNext.id, stepNumber: diyanetNext.stepNumber, title: diyanetNext.title, isDua: false } : null;
    }, [currentStage.id, currentStage.isDua]);

    // Görsel / Ses / Meta Çözümleyici (Cüz + Dua ortak)
    const resolveStageItem = useCallback(
        (stageId: string, itemIdx: number) => {
            const unit = ELIFBA_UNITS.find((u) => u.id === stageId);
            const unitItem = unit?.items.find((it) => it.index === itemIdx) || unit?.items[itemIdx - 1];
            const asset = getStageItemAssetUrls(stageId, itemIdx);
            const meta = getStageItemMeta(stageId, itemIdx);

            const name =
                (meta?.name && !meta.name.startsWith('Öğe ') ? meta.name : '') ||
                (asset?.name && !asset.name.startsWith('Örnek ') ? asset.name : '') ||
                unitItem?.alt ||
                (unit?.type === 'dua' ? `${itemIdx}. Bölüm` : `Örnek #${itemIdx}`);

            return {
                img: unitItem?.img || asset?.img || '',
                audio: unitItem?.audio || asset?.audio || '',
                name,
                reading: meta?.reading,
                arabic: meta?.arabic,
                desc: meta?.desc,
            };
        },
        []
    );

    const clearPendingTimersAndAudio = useCallback(() => {
        if (advanceTimerRef.current) {
            clearTimeout(advanceTimerRef.current);
            advanceTimerRef.current = null;
        }
        if (quizAdvanceTimerRef.current) {
            clearTimeout(quizAdvanceTimerRef.current);
            quizAdvanceTimerRef.current = null;
        }
        if (audioRef.current) {
            audioRef.current.pause();
            audioRef.current.currentTime = 0;
        }
        setIsPlayingAudio(false);
    }, []);

    // Modal kapanınca sesi ve bekleyen zamanlayıcıları durdur
    useEffect(() => {
        if (!open) {
            clearPendingTimersAndAudio();
            flushPracticeRemoteSave();
        }
        return () => {
            clearPendingTimersAndAudio();
        };
    }, [open, clearPendingTimersAndAudio, flushPracticeRemoteSave]);

    useEffect(() => {
        const handlePageHide = () => flushPracticeRemoteSave();
        const handleVisibility = () => {
            if (document.visibilityState === 'hidden') flushPracticeRemoteSave();
        };
        window.addEventListener('pagehide', handlePageHide);
        document.addEventListener('visibilitychange', handleVisibility);
        return () => {
            window.removeEventListener('pagehide', handlePageHide);
            document.removeEventListener('visibilitychange', handleVisibility);
            flushPracticeRemoteSave();
        };
    }, [flushPracticeRemoteSave]);

    // Kayıtlı oturumu geri yükle (yerel anında + Firestore'dan cihazlar arası)
    useEffect(() => {
        let cancelled = false;
        const local = readElifbaPracticeSession(sessionUid);
        if (local) {
            applyPracticeSnapshot(local);
        } else {
            resetStageState(initialStageId);
            practiceLastSavedRef.current = getPracticeSignature({
                stageId: initialStageId,
                activeTab: 'exercise',
                exerciseIndex: 1,
                completedItems: {},
                questions: [],
                currentQuestionIndex: 0,
                score: 0,
                streak: 0,
                maxStreak: 0,
                lives: 3,
                selectedOptionIndex: null,
                answerFeedback: null,
                mistakes: [],
            });
            practiceSessionUpdatedAtRef.current = 0;
        }
        practiceHydratedKeyRef.current = sessionUserKey;
        practiceLastInitialStageRef.current = initialStageId;

        if (sessionUid) {
            const uid = sessionUid;
            pullElifbaPracticeSession(uid)
                .then((remote) => {
                    if (cancelled || !remote) return;
                    if (remote.updatedAt <= practiceSessionUpdatedAtRef.current) return;
                    applyPracticeSnapshot(remote);
                })
                .catch(() => {
                    // Çevrimdışıysa yerel oturumla devam edilir
                });
        }
        return () => {
            cancelled = true;
        };
        // eslint-disable-next-line react-hooks/exhaustive-deps
    }, [sessionUserKey]);

    // Dışarıdan farklı bir adım seçilirse o adım için sıfırdan başla
    useEffect(() => {
        if (practiceLastInitialStageRef.current === null) {
            practiceLastInitialStageRef.current = initialStageId;
            return;
        }
        if (practiceLastInitialStageRef.current === initialStageId) return;
        practiceLastInitialStageRef.current = initialStageId;
        if (practiceHydratedKeyRef.current === null) return;
        clearPendingTimersAndAudio();
        resetStageState(initialStageId);
    }, [initialStageId, resetStageState, clearPendingTimersAndAudio]);

    // Oturumdaki her değişikliği (kart, soru, puan, can, sekme) kalıcı yaz
    useEffect(() => {
        if (practiceHydratedKeyRef.current === null) return;
        const core = {
            stageId: currentStageId,
            activeTab,
            exerciseIndex,
            completedItems,
            questions,
            currentQuestionIndex,
            score,
            streak,
            maxStreak,
            lives,
            selectedOptionIndex,
            answerFeedback,
            mistakes,
        };
        const signature = getPracticeSignature(core);
        if (practicePendingHydrationSignatureRef.current !== null) {
            if (signature === practicePendingHydrationSignatureRef.current) {
                practicePendingHydrationSignatureRef.current = null;
                practiceLastSavedRef.current = signature;
                return;
            }
            // Geri yükleme sırasında kullanıcı bir değişiklik yaptıysa kayıt engellenmemeli
            practicePendingHydrationSignatureRef.current = null;
        }
        if (signature === practiceLastSavedRef.current) return;
        practiceLastSavedRef.current = signature;
        let updatedAt = Date.now();
        if (updatedAt <= practiceSessionUpdatedAtRef.current) {
            updatedAt = practiceSessionUpdatedAtRef.current + 1;
        }
        practiceSessionUpdatedAtRef.current = updatedAt;
        const snapshot: ElifbaPracticeSessionSnapshot = {
            version: 1,
            ...core,
            updatedAt,
        };
        writeElifbaPracticeSessionLocal(sessionUid, snapshot);
        if (sessionUid) {
            practiceRemotePayloadRef.current = { uid: sessionUid, snapshot };
            if (practiceRemoteTimerRef.current) clearTimeout(practiceRemoteTimerRef.current);
            practiceRemoteTimerRef.current = setTimeout(() => {
                flushPracticeRemoteSave();
            }, 500);
        }
    }, [
        sessionUid,
        currentStageId,
        activeTab,
        exerciseIndex,
        completedItems,
        questions,
        currentQuestionIndex,
        score,
        streak,
        maxStreak,
        lives,
        selectedOptionIndex,
        answerFeedback,
        mistakes,
        flushPracticeRemoteSave,
    ]);

    const currentItem = useMemo(() => {
        return resolveStageItem(currentStage.id, exerciseIndex);
    }, [resolveStageItem, currentStage.id, exerciseIndex]);

    // Orijinal Sesi Çal
    const playStageAudio = useCallback(
        (customAudioUrl?: string, customRate?: number) => {
            if (!soundEnabled) return;
            const targetUrl = customAudioUrl || currentItem.audio;
            if (!targetUrl) return;

            try {
                if (audioRef.current) {
                    audioRef.current.pause();
                    audioRef.current.currentTime = 0;
                }
                const audio = new Audio(targetUrl);
                audio.playbackRate = customRate ?? playbackRate;
                audioRef.current = audio;

                setIsPlayingAudio(true);
                audio.play().catch((e) => console.log('Ses oynatma uyarısı:', e));

                audio.onended = () => setIsPlayingAudio(false);
                audio.onerror = () => setIsPlayingAudio(false);
            } catch (e) {
                console.error('Audio error:', e);
                setIsPlayingAudio(false);
            }
        },
        [soundEnabled, currentItem.audio, playbackRate]
    );

    // Egzersizde kart değiştikçe sesi otomatik çal
    useEffect(() => {
        if (open && activeTab === 'exercise' && currentItem.audio) {
            const timer = setTimeout(() => {
                playStageAudio(currentItem.audio);
            }, 150);
            return () => clearTimeout(timer);
        }
    }, [open, activeTab, exerciseIndex, currentItem.audio, playStageAudio]);

    // Egzersiz Tamamlama Yüzdesi
    const exercisePercent = useMemo(() => {
        const total = currentStage.itemCount;
        if (total === 0) return 0;
        const done = Object.keys(completedItems).length;
        return Math.round((done / total) * 100);
    }, [currentStage.itemCount, completedItems]);

    const handleMarkItemDone = () => {
        if (soundEnabled) playToneSound('click');
        setCompletedItems((prev) => ({ ...prev, [exerciseIndex]: true }));
        if (exerciseIndex < currentStage.itemCount) {
            setExerciseIndex((prev) => prev + 1);
        }
    };

    // Dinamik Soru Üretici
    const generateQuizQuestions = useCallback(() => {
        const totalItems = currentStage.itemCount;
        if (totalItems <= 1) return [];

        const indices = Array.from({ length: totalItems }, (_, i) => i + 1);
        const shuffledIndices = [...indices].sort(() => 0.5 - Math.random());
        const questionCount = Math.min(Math.max(Math.min(6, totalItems), Math.floor(totalItems * 0.5)), 10);
        const selectedTargets = shuffledIndices.slice(0, questionCount);

        return selectedTargets.map((targetIdx, qNum) => {
            const targetItem = resolveStageItem(currentStage.id, targetIdx);
            const otherIndices = indices.filter((idx) => idx !== targetIdx).sort(() => 0.5 - Math.random());
            const distractorIndices = otherIndices.slice(0, Math.min(3, otherIndices.length));

            const allOptionIndices = [targetIdx, ...distractorIndices].sort(() => 0.5 - Math.random());
            const options = allOptionIndices.map((optIdx) => {
                const resolved = resolveStageItem(currentStage.id, optIdx);
                return {
                    index: optIdx,
                    img: resolved.img,
                    name: resolved.name,
                    reading: resolved.reading,
                    isCorrect: optIdx === targetIdx,
                };
            });

            const typeModulo = qNum % 3;
            if (typeModulo === 2 && otherIndices.length > 0) {
                const isMatch = Math.random() > 0.5;
                const wrongItem = resolveStageItem(currentStage.id, otherIndices[0]);
                const playedAudio = isMatch ? targetItem.audio : (wrongItem.audio || targetItem.audio);
                const actualMatch = isMatch || !wrongItem.audio;

                return {
                    id: `q-${qNum + 1}`,
                    type: 'true_false' as const,
                    targetIndex: targetIdx,
                    promptText: 'Çalan ses ekrandaki kart ile eşleşiyor mu?',
                    audioUrl: playedAudio,
                    correctAudioUrl: targetItem.audio,
                    options: [],
                    tfData: {
                        isMatch: actualMatch,
                    },
                };
            }

            return {
                id: `q-${qNum + 1}`,
                type: 'audio_to_card' as const,
                targetIndex: targetIdx,
                promptText: 'Dinlediğin ses hangi karta aittir?',
                audioUrl: targetItem.audio,
                correctAudioUrl: targetItem.audio,
                options,
            };
        });
    }, [currentStage.id, currentStage.itemCount, resolveStageItem]);

    // Oyunu Başlat
    const handleStartQuiz = () => {
        clearPendingTimersAndAudio();
        const generated = generateQuizQuestions();
        setQuestions(generated);
        setCurrentQuestionIndex(0);
        setScore(0);
        setStreak(0);
        setMaxStreak(0);
        setLives(3);
        setMistakes([]);
        setSelectedOptionIndex(null);
        setAnswerFeedback(null);
        setActiveTab('quiz');

        if (generated.length > 0 && generated[0].audioUrl) {
            advanceTimerRef.current = setTimeout(() => {
                playStageAudio(generated[0].audioUrl);
            }, 250);
        }
    };

    const currentQuestion = questions[currentQuestionIndex];

    const playCurrentQuestionAudio = () => {
        if (currentQuestion?.audioUrl) {
            playStageAudio(currentQuestion.audioUrl);
        }
    };

    const advanceQuestion = (nextLives: number, nextScore: number) => {
        setSelectedOptionIndex(null);
        setAnswerFeedback(null);

        if (nextLives <= 0) {
            // Can bittiğinde sonuç ekranına sıçrama yerine tekrar deneme kartını açık bırak
            return;
        }

        if (currentQuestionIndex + 1 < questions.length) {
            const nextIdx = currentQuestionIndex + 1;
            setCurrentQuestionIndex(nextIdx);
            const nextQ = questions[nextIdx];
            if (nextQ?.audioUrl) {
                advanceTimerRef.current = setTimeout(() => playStageAudio(nextQ.audioUrl), 180);
            }
        } else {
            setActiveTab('result');
            if (soundEnabled) playToneSound('celebrate');
            confetti({
                particleCount: 130,
                spread: 75,
                origin: { y: 0.6 },
            });

            try {
                const storageKey = `elifba_practice_${currentStage.id}`;
                const prevBest = localStorage.getItem(storageKey);
                if (!prevBest || Number(prevBest) < nextScore) {
                    localStorage.setItem(storageKey, String(nextScore));
                }
            } catch {
                // Depolama hatası yok sayılır
            }
        }
    };

    const handleQuizAnswer = (isRight: boolean, selectionValue: number) => {
        if (selectedOptionIndex !== null || !currentQuestion) return;

        setSelectedOptionIndex(selectionValue);
        let nextScore = score;
        let nextLives = lives;

        if (isRight) {
            if (soundEnabled) playToneSound('correct');
            setAnswerFeedback('correct');
            const newStreak = streak + 1;
            setStreak(newStreak);
            if (newStreak > maxStreak) setMaxStreak(newStreak);
            nextScore = score + 100 + (newStreak > 1 ? newStreak * 20 : 0);
            setScore(nextScore);
        } else {
            if (soundEnabled) playToneSound('wrong');
            setAnswerFeedback('wrong');
            setStreak(0);
            nextLives = Math.max(0, lives - 1);
            setLives(nextLives);
            setMistakes((prev) => Array.from(new Set([...prev, currentQuestion.targetIndex])));
            const correctionAudio = currentQuestion.correctAudioUrl || currentQuestion.audioUrl;
            if (correctionAudio) {
                setTimeout(() => playStageAudio(correctionAudio), 400);
            }
        }

    };

    // Cevap verildikten sonra bir sonraki soruya geçiş (modal kapansa bile kaldığı yerden sürer)
    useEffect(() => {
        if (!open || activeTab !== 'quiz' || selectedOptionIndex === null || answerFeedback === null) {
            return;
        }
        if (quizAdvanceTimerRef.current) clearTimeout(quizAdvanceTimerRef.current);
        const nextLives = lives;
        const nextScore = score;
        quizAdvanceTimerRef.current = setTimeout(() => {
            quizAdvanceTimerRef.current = null;
            advanceQuestion(nextLives, nextScore);
        }, 1250);
        return () => {
            if (quizAdvanceTimerRef.current) {
                clearTimeout(quizAdvanceTimerRef.current);
                quizAdvanceTimerRef.current = null;
            }
        };
        // eslint-disable-next-line react-hooks/exhaustive-deps
    }, [open, activeTab, selectedOptionIndex, answerFeedback, currentQuestionIndex]);

    const handleGoToNextStage = () => {
        if (!nextStage) return;
        clearPendingTimersAndAudio();
        practiceLastInitialStageRef.current = nextStage.id;
        resetStageState(nextStage.id);
        onSelectNextStage?.(nextStage.id);
    };

    const starsCount = useMemo(() => {
        if (questions.length === 0) return 3;
        const ratio = score / (questions.length * 100);
        if (ratio >= 0.8) return 3;
        if (ratio >= 0.5) return 2;
        return 1;
    }, [score, questions.length]);

    return (
        <Dialog open={open} onOpenChange={onOpenChange}>
            <DialogContent className="w-[96vw] sm:w-[94vw] max-w-4xl h-[92dvh] max-h-[92dvh] p-0 rounded-3xl bg-gradient-to-b from-[#eff6ff] via-[#f7faff] to-[#eef2ff] text-slate-900 border-2 border-slate-200 shadow-2xl overflow-hidden flex flex-col touch-manipulation">
                {/* ══ 1. ÜST HEADER ══ */}
                <DialogHeader className="px-3.5 sm:px-5 py-3 pr-12 sm:pr-14 border-b border-slate-200/80 bg-white/90 backdrop-blur-md flex flex-col sm:flex-row sm:items-center justify-between gap-2.5 space-y-0 shrink-0 text-left">
                    <div className="flex items-center gap-2.5 min-w-0">
                        <div className="w-9 h-9 sm:w-10 sm:h-10 rounded-xl bg-gradient-to-br from-sky-500 to-indigo-600 flex items-center justify-center text-white shadow-sm shrink-0">
                            <Sparkles className="w-4 h-4 sm:w-5 sm:h-5" />
                        </div>
                        <div className="min-w-0">
                            <div className="flex items-center gap-1.5">
                                <span className="inline-flex items-center px-2 py-0.5 rounded-lg text-[10px] font-black bg-sky-50 text-sky-700 border border-sky-200 uppercase tracking-wider">
                                    {currentStage.isDua ? `Dua ${currentStage.stepNumber}` : `Adım ${currentStage.stepNumber}`}
                                </span>
                                <span className="text-[11px] text-slate-500 font-semibold truncate hidden sm:inline">
                                    {currentStage.shortTitle || currentStage.sectionTitle}
                                </span>
                            </div>
                            <DialogTitle className="text-sm sm:text-base font-headline font-black text-slate-900 truncate mt-0.5">
                                {currentStage.title}
                            </DialogTitle>
                        </div>
                    </div>

                    {/* Sekmeler & Ses Kontrolleri */}
                    <div className="flex items-center justify-between sm:justify-end gap-1.5 sm:gap-2 shrink-0">
                        <div className="flex items-center p-1 rounded-2xl bg-slate-100 border-2 border-slate-200 text-xs">
                            <button
                                type="button"
                                onClick={() => {
                                    clearPendingTimersAndAudio();
                                    setActiveTab('exercise');
                                }}
                                className={cn(
                                    'px-2.5 sm:px-3 py-1 rounded-xl font-extrabold transition-all cursor-pointer flex items-center gap-1 text-[11px] sm:text-xs',
                                    activeTab === 'exercise'
                                        ? 'bg-gradient-to-r from-emerald-500 to-teal-600 text-white shadow-sm'
                                        : 'text-slate-600 hover:text-slate-900'
                                )}
                            >
                                <BookOpen className="w-3.5 h-3.5" />
                                <span>1. Egzersiz</span>
                            </button>
                            <button
                                type="button"
                                onClick={handleStartQuiz}
                                className={cn(
                                    'px-2.5 sm:px-3 py-1 rounded-xl font-extrabold transition-all cursor-pointer flex items-center gap-1 text-[11px] sm:text-xs',
                                    activeTab === 'quiz'
                                        ? 'bg-gradient-to-r from-sky-500 to-indigo-600 text-white shadow-sm'
                                        : 'text-slate-600 hover:text-slate-900'
                                )}
                            >
                                <Gamepad2 className="w-3.5 h-3.5" />
                                <span>2. Oyun</span>
                            </button>
                            {activeTab === 'result' && (
                                <span className="px-2.5 sm:px-3 py-1 rounded-xl font-extrabold bg-amber-400 text-slate-950 shadow-sm flex items-center gap-1 text-[11px] sm:text-xs">
                                    <Trophy className="w-3.5 h-3.5" />
                                    <span>Sonuç</span>
                                </span>
                            )}
                        </div>

                        <button
                            type="button"
                            onClick={() => setSoundEnabled((prev) => !prev)}
                            className={cn(
                                'w-9 h-9 rounded-xl border-2 border-b-[3px] flex items-center justify-center transition-all cursor-pointer shrink-0 active:translate-y-[1px]',
                                soundEnabled
                                    ? 'bg-emerald-50 border-emerald-200 border-b-emerald-300 text-emerald-700 hover:bg-emerald-100'
                                    : 'bg-rose-50 border-rose-200 border-b-rose-300 text-rose-600 hover:bg-rose-100'
                            )}
                            title={soundEnabled ? 'Sesi Kapat' : 'Sesi Aç'}
                            aria-label={soundEnabled ? 'Sesi Kapat' : 'Sesi Aç'}
                        >
                            {soundEnabled ? <Volume2 className="w-4 h-4" /> : <VolumeX className="w-4 h-4" />}
                        </button>
                    </div>
                </DialogHeader>

                {/* ══ 2. İÇERİK ALANI ══ */}
                <div ref={contentScrollRef} className="flex-1 overflow-y-auto p-3.5 sm:p-5 flex flex-col justify-between min-h-0">
                    {/* ───────────────────────────────────────────────────────────── */}
                    {/* AŞAMA 1: SESLİ EGZERSİZ                                      */}
                    {/* ───────────────────────────────────────────────────────────── */}
                    {activeTab === 'exercise' && (
                        <div className="flex flex-col items-center justify-between h-full gap-3.5 max-w-2xl mx-auto w-full">
                            {/* İlerleme Çubuğu */}
                            <div className="w-full flex items-center justify-between gap-3 px-3.5 py-2 rounded-2xl bg-white border-2 border-slate-200 text-xs shadow-sm">
                                <div className="flex items-center gap-2">
                                    <span className="font-extrabold text-slate-700">
                                        Kart {exerciseIndex} / {currentStage.itemCount}
                                    </span>
                                    {completedItems[exerciseIndex] && (
                                        <Badge className="bg-emerald-100 text-emerald-700 border-emerald-200 text-[10px] font-black">
                                            ✓ Çalışıldı
                                        </Badge>
                                    )}
                                </div>
                                <div className="flex items-center gap-2">
                                    <span className="text-[11px] text-slate-500 font-bold tabular-nums">
                                        %{exercisePercent} Hazır
                                    </span>
                                    <div className="w-24 sm:w-32 h-2.5 rounded-full bg-slate-100 border border-slate-200 overflow-hidden">
                                        <div
                                            className="h-full bg-gradient-to-r from-emerald-500 to-teal-500 transition-all duration-300"
                                            style={{ width: `${exercisePercent}%` }}
                                        />
                                    </div>
                                </div>
                            </div>

                            {/* Ana Beyaz Dokunsal Kart */}
                            <div
                                onClick={() => playStageAudio()}
                                className={cn(
                                    'w-full p-5 sm:p-6 rounded-3xl border-2 border-b-[5px] transition-all duration-200 flex flex-col items-center justify-center cursor-pointer relative group bg-white shadow-sm',
                                    isPlayingAudio
                                        ? 'border-sky-500 border-b-sky-600 ring-4 ring-sky-400/30 bg-sky-50/30'
                                        : 'border-slate-200 border-b-slate-300 hover:border-sky-300'
                                )}
                            >
                                <div className="absolute top-3.5 left-3.5 px-2.5 py-0.5 rounded-lg bg-sky-50 border border-sky-200 text-xs font-mono font-black text-sky-700">
                                    #{exerciseIndex}
                                </div>

                                <div
                                    className={cn(
                                        'absolute top-3.5 right-3.5 p-2 rounded-xl border transition-all',
                                        isPlayingAudio
                                            ? 'bg-sky-600 text-white border-sky-600 animate-pulse'
                                            : 'bg-slate-50 border-slate-200 text-slate-500'
                                    )}
                                >
                                    <Volume2 className="w-4 h-4" />
                                </div>

                                {/* Arapça Görsel */}
                                <div className="my-2 flex items-center justify-center min-h-[140px] sm:min-h-[175px] w-full">
                                    {currentItem.img ? (
                                        <div className="relative w-48 h-28 sm:w-64 sm:h-36 flex items-center justify-center transition-transform group-hover:scale-105 duration-200">
                                            <Image
                                                src={currentItem.img}
                                                alt={currentItem.name}
                                                fill
                                                className="object-contain"
                                                priority
                                            />
                                        </div>
                                    ) : (
                                        <div className="font-arabic text-6xl sm:text-7xl font-bold text-slate-900">
                                            {currentItem.arabic || '؟'}
                                        </div>
                                    )}
                                </div>

                                {/* Okunuş & Mahreç İpucu */}
                                <div className="text-center space-y-1.5 mt-1">
                                    <h3 className="text-xl sm:text-2xl font-headline font-black text-slate-900">
                                        {currentItem.reading || currentItem.name}
                                    </h3>
                                    {currentItem.reading && currentItem.reading !== currentItem.name && (
                                        <p className="text-xs sm:text-sm font-extrabold text-slate-600">
                                            {currentItem.name}
                                        </p>
                                    )}
                                    {currentItem.desc && (
                                        <p className="text-xs sm:text-sm text-amber-800 bg-amber-50 border border-amber-200 rounded-xl px-3 py-1 font-semibold max-w-md mx-auto">
                                            💡 {currentItem.desc}
                                        </p>
                                    )}
                                    <p className="text-[11px] font-semibold text-slate-400">
                                        Dinlemek için karta dokunabilirsiniz
                                    </p>
                                </div>

                                {/* Hızlı Ses Butonları */}
                                <div
                                    className="flex flex-wrap items-center gap-2 mt-4 pt-3 border-t border-slate-100 w-full justify-center"
                                    onClick={(e) => e.stopPropagation()}
                                >
                                    <Button
                                        size="sm"
                                        onClick={() => playStageAudio()}
                                        className="h-9 px-3.5 rounded-xl bg-sky-600 hover:bg-sky-700 text-white text-xs font-extrabold gap-1.5 cursor-pointer"
                                    >
                                        <Play className="w-3.5 h-3.5 fill-current" /> Tekrar Dinle
                                    </Button>
                                    <Button
                                        size="sm"
                                        variant="outline"
                                        onClick={() => {
                                            const newRate = playbackRate === 1.0 ? 0.75 : 1.0;
                                            setPlaybackRate(newRate);
                                            playStageAudio(undefined, newRate);
                                        }}
                                        className={cn(
                                            'h-9 px-3.5 rounded-xl text-xs font-extrabold gap-1.5 cursor-pointer border-2',
                                            playbackRate < 1.0
                                                ? 'bg-violet-600 hover:bg-violet-700 text-white border-violet-700'
                                                : 'bg-white border-slate-200 text-slate-700 hover:bg-slate-50'
                                        )}
                                    >
                                        <Gauge className="w-3.5 h-3.5" />
                                        <span>{playbackRate < 1.0 ? '0.75x (Yavaş Açık)' : 'Yavaş Dinle'}</span>
                                    </Button>
                                </div>
                            </div>

                            {/* Gezinti Butonları */}
                            <div className="w-full flex items-center justify-between gap-2 sm:gap-3">
                                <Button
                                    variant="outline"
                                    disabled={exerciseIndex <= 1}
                                    onClick={() => setExerciseIndex((prev) => Math.max(1, prev - 1))}
                                    className="rounded-2xl border-2 border-slate-200 border-b-[3px] border-b-slate-300 bg-white text-slate-700 hover:bg-slate-50 h-10 px-3 sm:px-4 text-xs font-extrabold gap-1 cursor-pointer shrink-0"
                                >
                                    <ChevronLeft className="w-4 h-4" />
                                    <span className="hidden sm:inline">Önceki</span>
                                </Button>

                                <Button
                                    onClick={handleMarkItemDone}
                                    className="flex-1 max-w-xs h-10 rounded-2xl font-black text-xs sm:text-sm bg-emerald-600 hover:bg-emerald-700 border-2 border-emerald-700 border-b-[4px] border-b-emerald-900 text-white shadow-sm gap-1.5 cursor-pointer active:translate-y-[1px] px-3"
                                >
                                    <CheckCircle2 className="w-4 h-4 shrink-0" />
                                    <span className="truncate">Okudum &amp; Sonraki</span>
                                </Button>

                                <Button
                                    variant="outline"
                                    disabled={exerciseIndex >= currentStage.itemCount}
                                    onClick={() => setExerciseIndex((prev) => Math.min(currentStage.itemCount, prev + 1))}
                                    className="rounded-2xl border-2 border-slate-200 border-b-[3px] border-b-slate-300 bg-white text-slate-700 hover:bg-slate-50 h-10 px-3 sm:px-4 text-xs font-extrabold gap-1 cursor-pointer shrink-0"
                                >
                                    <span className="hidden sm:inline">Sonraki</span>
                                    <ChevronRight className="w-4 h-4" />
                                </Button>
                            </div>

                            {/* Numara Şeridi */}
                            <div className="w-full">
                                <div className="flex items-center gap-1.5 overflow-x-auto no-scrollbar p-2 rounded-2xl bg-white border-2 border-slate-200">
                                    {Array.from({ length: currentStage.itemCount }, (_, i) => i + 1).map((num) => {
                                        const isCurrent = num === exerciseIndex;
                                        const isDone = completedItems[num];
                                        return (
                                            <button
                                                key={num}
                                                type="button"
                                                onClick={() => setExerciseIndex(num)}
                                                className={cn(
                                                    'w-8 h-8 rounded-xl font-mono text-xs font-extrabold flex items-center justify-center shrink-0 transition-all cursor-pointer border',
                                                    isCurrent
                                                        ? 'bg-sky-600 text-white border-sky-600 shadow-sm scale-105'
                                                        : isDone
                                                        ? 'bg-emerald-50 text-emerald-700 border-emerald-300'
                                                        : 'bg-slate-50 text-slate-600 border-slate-200 hover:bg-slate-100'
                                                )}
                                                title={`Kart ${num}`}
                                            >
                                                {num}
                                            </button>
                                        );
                                    })}
                                </div>
                            </div>

                            {/* Pekiştirme Oyununu Başlat CTA */}
                            <Button
                                onClick={handleStartQuiz}
                                className="w-full h-12 rounded-2xl font-black text-sm sm:text-base bg-gradient-to-r from-sky-500 to-indigo-600 hover:from-sky-600 hover:to-indigo-700 text-white border-2 border-sky-600 border-b-[4px] border-b-blue-800 shadow-sm flex items-center justify-center gap-2 cursor-pointer active:translate-y-[1px]"
                            >
                                <Gamepad2 className="w-5 h-5" />
                                <span>Hazırım! Pekiştirme Oyununu Başlat</span>
                                <ArrowRight className="w-4 h-4" />
                            </Button>
                        </div>
                    )}

                    {/* ───────────────────────────────────────────────────────────── */}
                    {/* AŞAMA 2: PEKİŞTİRME OYUNU (QUIZ)                             */}
                    {/* ───────────────────────────────────────────────────────────── */}
                    {activeTab === 'quiz' && currentQuestion && (
                        <div className="flex flex-col justify-between h-full gap-3.5 max-w-2xl mx-auto w-full">
                            {/* Durum Çubuğu */}
                            <div className="w-full px-3.5 py-2.5 rounded-2xl bg-white border-2 border-slate-200 flex items-center justify-between gap-3 text-xs shadow-sm">
                                <div className="flex items-center gap-1">
                                    {Array.from({ length: 3 }).map((_, i) => (
                                        <Heart
                                            key={i}
                                            className={cn(
                                                'w-5 h-5 transition-transform',
                                                i < lives ? 'fill-rose-500 text-rose-500 scale-100' : 'text-slate-300 scale-90'
                                            )}
                                        />
                                    ))}
                                </div>

                                <div className="font-extrabold text-slate-700">
                                    Soru {currentQuestionIndex + 1} / {questions.length}
                                </div>

                                <div className="flex items-center gap-2">
                                    {streak > 1 && (
                                        <Badge className="bg-amber-400 text-slate-950 font-black text-[10px] border border-amber-500">
                                            🔥 x{streak}
                                        </Badge>
                                    )}
                                    <span className="font-mono font-black text-emerald-700 bg-emerald-50 border border-emerald-200 px-2.5 py-0.5 rounded-lg text-xs">
                                        ⭐ {score} Puan
                                    </span>
                                </div>
                            </div>

                            {lives === 0 && answerFeedback === null ? (
                                /* Canlar bittiğinde net yeniden deneme ekranı */
                                <div className="my-auto p-6 rounded-3xl bg-white border-2 border-rose-200 border-b-[5px] border-b-rose-300 text-center space-y-3 shadow-sm">
                                    <div className="w-14 h-14 mx-auto rounded-2xl bg-rose-50 border border-rose-200 flex items-center justify-center text-rose-500">
                                        <Heart className="w-7 h-7" />
                                    </div>
                                    <h3 className="text-lg sm:text-xl font-headline font-black text-slate-900">
                                        Canların Bitti! Ama Sorun Değil
                                    </h3>
                                    <p className="text-xs sm:text-sm text-slate-600 max-w-sm mx-auto">
                                        Kartlara kısaca göz atıp yeniden deneyerek bu adımı kolayca tamamlayabilirsin.
                                    </p>
                                    <div className="flex flex-col sm:flex-row items-center justify-center gap-2.5 pt-2">
                                        <Button
                                            onClick={handleStartQuiz}
                                            className="w-full sm:w-auto h-10 px-5 rounded-2xl bg-gradient-to-r from-sky-500 to-indigo-600 hover:from-sky-600 hover:to-indigo-700 text-white font-extrabold text-xs sm:text-sm cursor-pointer"
                                        >
                                            <RotateCcw className="w-4 h-4 mr-1.5" /> Tekrar Oyna
                                        </Button>
                                        <Button
                                            variant="outline"
                                            onClick={() => setActiveTab('exercise')}
                                            className="w-full sm:w-auto h-10 px-5 rounded-2xl border-2 border-slate-200 bg-white text-slate-700 hover:bg-slate-50 font-extrabold text-xs sm:text-sm cursor-pointer"
                                        >
                                            <BookOpen className="w-4 h-4 mr-1.5" /> Egzersize Dön
                                        </Button>
                                    </div>
                                </div>
                            ) : (
                                /* Soru Gövdesi */
                                <div className="flex-1 flex flex-col items-center justify-center gap-4 py-1">
                                    <div className="text-center space-y-1.5">
                                        <Badge className="bg-violet-50 text-violet-700 border-violet-200 text-[10px] font-black uppercase">
                                            {currentQuestion.type === 'audio_to_card'
                                                ? '🎧 Dinle & Kartı Bul'
                                                : '⚡ Ses & Kart Eşleşiyor mu?'}
                                        </Badge>
                                        <h4 className="text-base sm:text-lg font-headline font-black text-slate-900 max-w-lg mx-auto">
                                            {currentQuestion.promptText}
                                        </h4>
                                    </div>

                                    {/* Tip 1: Sesli Soru */}
                                    {currentQuestion.type === 'audio_to_card' && (
                                        <button
                                            type="button"
                                            onClick={playCurrentQuestionAudio}
                                            className={cn(
                                                'w-20 h-20 sm:w-24 sm:h-24 rounded-full flex flex-col items-center justify-center border-4 transition-all cursor-pointer shadow-md',
                                                isPlayingAudio
                                                    ? 'bg-amber-400 border-amber-300 text-slate-950 scale-105 animate-pulse'
                                                    : 'bg-gradient-to-br from-sky-500 to-indigo-600 border-sky-200 text-white hover:scale-105'
                                            )}
                                        >
                                            <Volume2 className="w-8 h-8 sm:w-9 sm:h-9" />
                                            <span className="text-[10px] font-black mt-0.5 uppercase tracking-wider">
                                                {isPlayingAudio ? 'Dinleniyor' : 'Dinle'}
                                            </span>
                                        </button>
                                    )}

                                    {/* Tip 2: Ses + Kart Doğru / Yanlış Eşleştirme */}
                                    {currentQuestion.type === 'true_false' && currentQuestion.tfData && (
                                        <div className="p-4 sm:p-5 rounded-3xl bg-white border-2 border-slate-200 border-b-[4px] flex flex-col items-center justify-center gap-3 min-w-[220px] shadow-sm">
                                            {(() => {
                                                const item = resolveStageItem(currentStage.id, currentQuestion.targetIndex);
                                                return (
                                                    <>
                                                        {item.img ? (
                                                            <div className="relative w-40 h-24">
                                                                <Image src={item.img} alt="Soru Kartı" fill className="object-contain" />
                                                            </div>
                                                        ) : (
                                                            <span className="text-4xl font-arabic text-slate-900">
                                                                {item.arabic || '؟'}
                                                            </span>
                                                        )}
                                                        <button
                                                            type="button"
                                                            onClick={playCurrentQuestionAudio}
                                                            className={cn(
                                                                'inline-flex items-center gap-1.5 px-4 py-1.5 rounded-xl font-extrabold text-xs border-2 transition-all cursor-pointer',
                                                                isPlayingAudio
                                                                    ? 'bg-amber-400 border-amber-500 text-slate-950 animate-pulse'
                                                                    : 'bg-sky-600 hover:bg-sky-700 border-sky-700 text-white'
                                                            )}
                                                        >
                                                            <Volume2 className="w-3.5 h-3.5" />
                                                            <span>{isPlayingAudio ? 'Dinleniyor...' : 'Sesi Tekrar Dinle'}</span>
                                                        </button>
                                                    </>
                                                );
                                            })()}
                                        </div>
                                    )}

                                    {/* Görsel Seçenekler (Tip 1: Dinle & Kartı Bul) */}
                                    {currentQuestion.type === 'audio_to_card' && (
                                        <div className="grid grid-cols-2 gap-2.5 sm:gap-3 w-full max-w-lg">
                                            {currentQuestion.options.map((opt) => {
                                                const isSelected = selectedOptionIndex === opt.index;
                                                const isCorrect = opt.isCorrect;
                                                const showStatus = selectedOptionIndex !== null;

                                                return (
                                                    <button
                                                        key={opt.index}
                                                        type="button"
                                                        disabled={selectedOptionIndex !== null}
                                                        onClick={() => handleQuizAnswer(opt.isCorrect, opt.index)}
                                                        className={cn(
                                                            'p-3 sm:p-4 rounded-2xl border-2 border-b-[4px] transition-all flex flex-col items-center justify-center min-h-[82px] sm:min-h-[96px] cursor-pointer shadow-sm active:translate-y-[1px]',
                                                            showStatus && isCorrect
                                                                ? 'bg-emerald-50 border-emerald-500 border-b-emerald-600 text-emerald-900 font-black ring-2 ring-emerald-400/40'
                                                                : showStatus && isSelected && !isCorrect
                                                                ? 'bg-rose-50 border-rose-500 border-b-rose-600 text-rose-900 ring-2 ring-rose-400/40'
                                                                : 'bg-white border-slate-200 border-b-slate-300 text-slate-800 hover:border-sky-300 hover:bg-sky-50/40'
                                                        )}
                                                    >
                                                        {opt.img ? (
                                                            <div className="relative w-full max-w-[130px] h-14 sm:h-16 flex items-center justify-center">
                                                                <Image src={opt.img} alt={`Seçenek ${opt.index}`} fill className="object-contain" />
                                                            </div>
                                                        ) : (
                                                            <span className="text-xl sm:text-2xl font-bold font-arabic">{opt.reading || opt.name}</span>
                                                        )}
                                                    </button>
                                                );
                                            })}
                                        </div>
                                    )}

                                    {/* Doğru / Yanlış Butonları (Tip 3) */}
                                    {currentQuestion.type === 'true_false' && (
                                        <div className="grid grid-cols-2 gap-3 w-full max-w-md pt-1">
                                            <button
                                                type="button"
                                                disabled={selectedOptionIndex !== null}
                                                onClick={() =>
                                                    handleQuizAnswer(Boolean(currentQuestion.tfData?.isMatch), 1)
                                                }
                                                className={cn(
                                                    'p-3.5 sm:p-4 rounded-2xl border-2 border-b-[4px] font-black text-sm sm:text-base flex items-center justify-center gap-2 transition-all cursor-pointer shadow-sm',
                                                    selectedOptionIndex !== null && currentQuestion.tfData?.isMatch
                                                        ? 'bg-emerald-600 text-white border-emerald-700'
                                                        : selectedOptionIndex === 1 && !currentQuestion.tfData?.isMatch
                                                        ? 'bg-rose-600 text-white border-rose-700'
                                                        : 'bg-white border-emerald-300 border-b-emerald-400 text-emerald-700 hover:bg-emerald-50'
                                                )}
                                            >
                                                <Check className="w-5 h-5" /> DOĞRU
                                            </button>
                                            <button
                                                type="button"
                                                disabled={selectedOptionIndex !== null}
                                                onClick={() =>
                                                    handleQuizAnswer(!currentQuestion.tfData?.isMatch, 0)
                                                }
                                                className={cn(
                                                    'p-3.5 sm:p-4 rounded-2xl border-2 border-b-[4px] font-black text-sm sm:text-base flex items-center justify-center gap-2 transition-all cursor-pointer shadow-sm',
                                                    selectedOptionIndex !== null && !currentQuestion.tfData?.isMatch
                                                        ? 'bg-emerald-600 text-white border-emerald-700'
                                                        : selectedOptionIndex === 0 && currentQuestion.tfData?.isMatch
                                                        ? 'bg-rose-600 text-white border-rose-700'
                                                        : 'bg-white border-rose-300 border-b-rose-400 text-rose-700 hover:bg-rose-50'
                                                )}
                                            >
                                                <XCircle className="w-5 h-5" /> YANLIŞ
                                            </button>
                                        </div>
                                    )}
                                </div>
                            )}

                            {/* Geri Bildirim Şeridi */}
                            {answerFeedback && (
                                <div
                                    className={cn(
                                        'p-3 rounded-2xl text-center font-extrabold text-xs sm:text-sm border-2',
                                        answerFeedback === 'correct'
                                            ? 'bg-emerald-50 border-emerald-200 text-emerald-700'
                                            : 'bg-rose-50 border-rose-200 text-rose-700'
                                    )}
                                >
                                    {answerFeedback === 'correct'
                                        ? 'Harika! Doğru Cevap 🎉'
                                        : 'Yanlış oldu, doğrusu sesli olarak tekrar çalınıyor...'}
                                </div>
                            )}
                        </div>
                    )}

                    {/* ───────────────────────────────────────────────────────────── */}
                    {/* AŞAMA 3: BAŞARI & ÖZET EKRANI                                */}
                    {/* ───────────────────────────────────────────────────────────── */}
                    {activeTab === 'result' && (
                        <div className="flex flex-col items-center justify-center gap-4 max-w-lg mx-auto w-full py-3 text-center my-auto">
                            <div className="relative">
                                <div className="w-20 h-20 sm:w-24 sm:h-24 rounded-full bg-gradient-to-tr from-amber-400 to-orange-500 flex items-center justify-center text-white shadow-lg border-4 border-amber-100">
                                    <Trophy className="w-10 h-10 sm:w-12 sm:h-12" />
                                </div>
                                <span className="absolute -bottom-1.5 -right-2 px-2.5 py-0.5 rounded-full bg-emerald-600 text-white font-black text-[11px] border-2 border-white shadow-sm">
                                    ✓ Hazır
                                </span>
                            </div>

                            <div className="flex items-center gap-1.5">
                                {Array.from({ length: 3 }).map((_, i) => (
                                    <Star
                                        key={i}
                                        className={cn(
                                            'w-7 h-7 transition-transform',
                                            i < starsCount ? 'fill-amber-400 text-amber-400 scale-110' : 'text-slate-300 scale-95'
                                        )}
                                    />
                                ))}
                            </div>

                            <div className="space-y-1">
                                <h3 className="text-2xl font-headline font-black text-slate-900">
                                    Tebrikler! Adımı Tamamladın
                                </h3>
                                <p className="text-xs sm:text-sm text-slate-600 max-w-md mx-auto leading-relaxed">
                                    <strong>{currentStage.title}</strong> egzersiz ve oyun alıştırmalarını tamamladın.
                                </p>
                            </div>

                            {/* İstatistikler */}
                            <div className="grid grid-cols-3 gap-2.5 w-full">
                                <div className="p-3 rounded-2xl bg-white border-2 border-slate-200 shadow-sm">
                                    <div className="text-[10px] text-slate-500 font-bold uppercase">Oyun Puanı</div>
                                    <div className="text-lg font-black text-sky-600 font-mono mt-0.5">{score}</div>
                                </div>
                                <div className="p-3 rounded-2xl bg-white border-2 border-slate-200 shadow-sm">
                                    <div className="text-[10px] text-slate-500 font-bold uppercase">Maks Seri</div>
                                    <div className="text-lg font-black text-amber-600 font-mono mt-0.5">🔥 x{maxStreak || 1}</div>
                                </div>
                                <div className="p-3 rounded-2xl bg-white border-2 border-slate-200 shadow-sm">
                                    <div className="text-[10px] text-slate-500 font-bold uppercase">Egzersiz</div>
                                    <div className="text-lg font-black text-emerald-600 font-mono mt-0.5">%{exercisePercent}</div>
                                </div>
                            </div>

                            {mistakes.length > 0 && (
                                <div className="w-full p-3.5 rounded-2xl bg-amber-50 border-2 border-amber-200 text-left space-y-2">
                                    <div className="flex items-center gap-1.5 text-xs font-extrabold text-amber-800">
                                        <Lightbulb className="w-4 h-4 text-amber-600 shrink-0" />
                                        <span>Tekrar dinlemek istediğin kartlar:</span>
                                    </div>
                                    <div className="flex items-center gap-2 overflow-x-auto no-scrollbar pb-0.5">
                                        {mistakes.map((mIdx) => {
                                            const item = resolveStageItem(currentStage.id, mIdx);
                                            return (
                                                <button
                                                    key={mIdx}
                                                    type="button"
                                                    onClick={() => playStageAudio(item.audio)}
                                                    className="px-2.5 py-1.5 rounded-xl bg-white border border-amber-300 text-xs font-bold text-slate-800 hover:bg-amber-100 flex items-center gap-1.5 shrink-0 cursor-pointer"
                                                >
                                                    <Volume2 className="w-3.5 h-3.5 text-amber-600 shrink-0" />
                                                    {item.img ? (
                                                        <span className="relative w-10 h-6 inline-block">
                                                            <Image src={item.img} alt={`Kart #${mIdx}`} fill className="object-contain" />
                                                        </span>
                                                    ) : (
                                                        <span>{item.reading || item.name}</span>
                                                    )}
                                                </button>
                                            );
                                        })}
                                    </div>
                                </div>
                            )}

                            {/* Aksiyon Butonları */}
                            <div className="flex flex-col sm:flex-row items-center gap-2.5 w-full pt-1">
                                <Link
                                    href="/elifba/macera"
                                    onClick={() => onOpenChange(false)}
                                    className="w-full sm:w-auto h-11 px-4 rounded-2xl bg-amber-400 hover:bg-amber-500 text-slate-950 font-black text-xs sm:text-sm border-2 border-amber-500 border-b-[4px] border-b-amber-700 flex items-center justify-center gap-1.5 cursor-pointer"
                                >
                                    <Compass className="w-4 h-4" />
                                    <span>Macera Haritası</span>
                                </Link>

                                <Button
                                    variant="outline"
                                    onClick={handleStartQuiz}
                                    className="w-full sm:flex-1 h-11 rounded-2xl border-2 border-slate-200 border-b-[3px] border-b-slate-300 bg-white text-slate-700 hover:bg-slate-50 text-xs sm:text-sm font-extrabold gap-1.5 cursor-pointer"
                                >
                                    <RotateCcw className="w-4 h-4" /> Yeniden Oyna
                                </Button>

                                {nextStage ? (
                                    <Button
                                        onClick={handleGoToNextStage}
                                        className="w-full sm:flex-1 h-11 rounded-2xl bg-emerald-600 hover:bg-emerald-700 border-2 border-emerald-700 border-b-[4px] border-b-emerald-900 text-white font-black text-xs sm:text-sm gap-1.5 cursor-pointer"
                                    >
                                        <span>
                                            {nextStage.isDua ? `Sonraki Dua (${nextStage.stepNumber})` : `Sonraki Adım (${nextStage.stepNumber})`}
                                        </span>
                                        <ArrowRight className="w-4 h-4" />
                                    </Button>
                                ) : (
                                    <Button
                                        onClick={() => onOpenChange(false)}
                                        className="w-full sm:flex-1 h-11 rounded-2xl bg-gradient-to-r from-sky-500 to-indigo-600 text-white font-black text-xs sm:text-sm gap-1.5 cursor-pointer"
                                    >
                                        <Check className="w-4 h-4" />
                                        <span>Tamamla &amp; Kapat</span>
                                    </Button>
                                )}
                            </div>
                        </div>
                    )}
                </div>

                {/* ══ 3. ALT BİLGİ ÇUBUĞU ══ */}
                <div className="py-2.5 px-4 sm:px-5 border-t border-slate-200/80 bg-white/90 flex items-center justify-between text-xs text-slate-500 shrink-0">
                    <div className="flex items-center gap-1.5 font-semibold">
                        <GraduationCap className="w-4 h-4 text-sky-600" />
                        <span className="text-[11px] hidden sm:inline">
                            Diyanet Elifba Müfredatı ile Uyumlu Sesli Alıştırma
                        </span>
                        <span className="text-[11px] sm:hidden">Diyanet Elifba Müfredatı</span>
                    </div>

                    <div className="flex items-center gap-2">
                        {activeTab === 'exercise' && (
                            <button
                                type="button"
                                onClick={handleStartQuiz}
                                className="text-sky-600 hover:text-sky-700 font-extrabold text-xs flex items-center gap-1 cursor-pointer"
                            >
                                <span>Oyuna Geç</span>
                                <ArrowRight className="w-3.5 h-3.5" />
                            </button>
                        )}
                        {activeTab === 'quiz' && (
                            <button
                                type="button"
                                onClick={() => {
                                    clearPendingTimersAndAudio();
                                    setActiveTab('exercise');
                                }}
                                className="text-slate-600 hover:text-slate-900 font-extrabold text-xs flex items-center gap-1 cursor-pointer"
                            >
                                <ArrowLeft className="w-3.5 h-3.5" />
                                <span>Egzersize Dön</span>
                            </button>
                        )}
                    </div>
                </div>
            </DialogContent>
        </Dialog>
    );
}
