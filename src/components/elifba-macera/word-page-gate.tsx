'use client';

import React, { useState, useEffect, useMemo, useRef, useCallback } from 'react';
import confetti from 'canvas-confetti';
import {
    AdventureItem,
    AdventureStage,
    playAdventureTone
} from '@/lib/elifba-adventure-data';
import { PhaseStepper, StageItemMedia } from '@/components/elifba-macera/stage-phases';
import {
    Volume2,
    ChevronLeft,
    Star,
    Unlock,
    ArrowRight,
    Headphones
} from 'lucide-react';
import { cn } from '@/lib/utils';
import {
    readActivitySessionLocal,
    useActivitySessionPersistence,
    type StoredActivitySession
} from '@/lib/elifba-macera-session';

// Her kelime/harf en az bu kadar kez bulunmalı (tüm kelimeler tek sayfada)
const REQUIRED_FINDS = 3;

function shuffleArray<T>(arr: T[]): T[] {
    const copy = [...arr];
    for (let i = copy.length - 1; i > 0; i--) {
        const j = Math.floor(Math.random() * (i + 1));
        [copy[i], copy[j]] = [copy[j], copy[i]];
    }
    return copy;
}

function shuffleDifferent<T extends { id: string }>(items: T[]): T[] {
    if (items.length <= 1) return items;
    const originalKey = items.map(i => i.id).join('|');
    let next = shuffleArray(items);
    for (let attempt = 0; attempt < 6 && next.map(i => i.id).join('|') === originalKey; attempt++) {
        next = shuffleArray(items);
    }
    if (next.map(i => i.id).join('|') === originalKey) {
        next = [...next.slice(1), next[0]];
    }
    return next;
}

function buildTargetQueue(items: AdventureItem[]): string[] {
    const queue = items.flatMap(it =>
        Array.from({ length: REQUIRED_FINDS }, () => it.id)
    );
    const shuffled = shuffleArray(queue);
    // Mümkünse aynı kelimeyi art arda sormamaya çalış
    for (let i = 1; i < shuffled.length; i++) {
        if (shuffled[i] === shuffled[i - 1]) {
            const j = shuffled.findIndex((id, idx) => idx > i && id !== shuffled[i]);
            if (j !== -1) {
                [shuffled[i], shuffled[j]] = [shuffled[j], shuffled[i]];
            }
        }
    }
    return shuffled;
}

interface GateResult {
    stars: number;
    accuracy: number;
    correct: number;
    wrong: number;
}

type WordGateSessionState = {
    phase: 'intro' | 'play' | 'finished';
    pageOrderIds: string[];
    targetQueue: string[];
    queueIdx: number;
    foundCounts: Record<string, number>;
    correctCount: number;
    wrongCount: number;
    combo: number;
    pendingCorrect: boolean;
    result: GateResult | null;
    progressEpoch: string;
};

function validateWordGateSession(raw: unknown, progressEpoch: string = ''): WordGateSessionState | null {
    if (!raw || typeof raw !== 'object' || Array.isArray(raw)) return null;
    const data = raw as Record<string, any>;
    if (String(data.progressEpoch ?? '') !== String(progressEpoch ?? '')) return null;
    const phase = data.phase === 'play' || data.phase === 'finished' ? data.phase : 'intro';
    const toStringArray = (value: unknown): string[] =>
        Array.isArray(value) ? value.filter((item): item is string => typeof item === 'string') : [];
    const foundCounts: Record<string, number> = {};
    if (data.foundCounts && typeof data.foundCounts === 'object' && !Array.isArray(data.foundCounts)) {
        for (const [key, val] of Object.entries(data.foundCounts)) {
            const num = Number(val);
            if (Number.isFinite(num) && num >= 0) foundCounts[key] = Math.min(REQUIRED_FINDS, Math.floor(num));
        }
    }
    let result: GateResult | null = null;
    if (data.result && typeof data.result === 'object' && !Array.isArray(data.result)) {
        const r = data.result as Record<string, any>;
        const stars = Number(r.stars);
        const accuracy = Number(r.accuracy);
        const correct = Number(r.correct);
        const wrong = Number(r.wrong);
        if ([stars, accuracy, correct, wrong].every(Number.isFinite)) {
            result = {
                stars: Math.max(0, Math.floor(stars)),
                accuracy: Math.max(0, Math.floor(accuracy)),
                correct: Math.max(0, Math.floor(correct)),
                wrong: Math.max(0, Math.floor(wrong)),
            };
        }
    }
    return {
        phase,
        pageOrderIds: toStringArray(data.pageOrderIds),
        targetQueue: toStringArray(data.targetQueue),
        queueIdx: Math.max(0, Math.floor(Number(data.queueIdx) || 0)),
        foundCounts,
        correctCount: Math.max(0, Math.floor(Number(data.correctCount) || 0)),
        wrongCount: Math.max(0, Math.floor(Number(data.wrongCount) || 0)),
        combo: Math.max(0, Math.floor(Number(data.combo) || 0)),
        pendingCorrect: phase === 'play' && Boolean(data.pendingCorrect),
        result,
        progressEpoch
    };
}

export function WordPageGateView({
    stage,
    hasNextStage,
    soundEnabled,
    playAudio,
    onAddXp,
    onBackToMap,
    onGatePassed,
    onProceedNextStage,
    onOpenCertificate,
    onMascotMessage,
    sessionUid,
    progressEpoch = ''
}: {
    stage: AdventureStage;
    hasNextStage: boolean;
    soundEnabled: boolean;
    playAudio: (url: string, rate?: number) => void;
    onAddXp: (amount: number) => void;
    onBackToMap: () => void;
    onGatePassed: (stars: number, accuracy: number, xpEarned: number) => void;
    onProceedNextStage: () => void;
    onOpenCertificate: () => void;
    onMascotMessage: (msg: string) => void;
    sessionUid?: string | null;
    progressEpoch?: string;
}) {
    const itemById = useMemo(
        () => new Map(stage.items.map(it => [it.id, it])),
        [stage.items]
    );

    const sessionKey = `wordpage_${stage.id}`;
    const validateSession = useCallback(
        (raw: unknown) => validateWordGateSession(raw, progressEpoch),
        [progressEpoch]
    );
    const initialSessionRef = useRef<StoredActivitySession<WordGateSessionState> | null | undefined>(undefined);
    if (initialSessionRef.current === undefined) {
        initialSessionRef.current = readActivitySessionLocal(sessionUid, sessionKey, validateSession);
    }
    const savedGate = initialSessionRef.current?.data ?? null;
    const initialPageOrder = savedGate
        ? savedGate.pageOrderIds.map(id => itemById.get(id)).filter((item): item is AdventureItem => Boolean(item))
        : [];
    const initialTargetQueue = savedGate
        ? savedGate.targetQueue.filter(id => itemById.has(id))
        : [];
    const initialQueueIdx = savedGate
        ? Math.max(0, Math.min(savedGate.queueIdx, Math.max(0, initialTargetQueue.length - 1)))
        : 0;
    const initialFoundCounts = savedGate
        ? Object.fromEntries(
              Object.entries(savedGate.foundCounts).filter(([id]) => itemById.has(id))
          )
        : {};
    const initialPhase: 'intro' | 'play' | 'finished' =
        savedGate?.phase === 'finished' && savedGate.result
            ? 'finished'
            : savedGate?.phase === 'play' && initialTargetQueue.length > 0
            ? 'play'
            : 'intro';

    const [phase, setPhase] = useState<'intro' | 'play' | 'finished'>(initialPhase);
    const [pageOrder, setPageOrder] = useState<AdventureItem[]>(initialPageOrder);
    const [targetQueue, setTargetQueue] = useState<string[]>(initialTargetQueue);
    const [queueIdx, setQueueIdx] = useState(initialQueueIdx);
    const [foundCounts, setFoundCounts] = useState<Record<string, number>>(initialFoundCounts);
    const [correctCount, setCorrectCount] = useState(savedGate?.correctCount ?? 0);
    const [wrongCount, setWrongCount] = useState(savedGate?.wrongCount ?? 0);
    const [combo, setCombo] = useState(savedGate?.combo ?? 0);
    const [pendingCorrect, setPendingCorrect] = useState(savedGate?.pendingCorrect ?? false);
    const [feedback, setFeedback] = useState<'correct' | 'wrong' | null>(
        savedGate?.pendingCorrect ? 'correct' : null
    );
    const [selectedWrongId, setSelectedWrongId] = useState<string | null>(null);
    const [lastFoundName, setLastFoundName] = useState<string | null>(null);
    const [result, setResult] = useState<GateResult | null>(savedGate?.result ?? null);
    const passedRef = useRef(initialPhase === 'finished');
    const feedbackTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);
    const previousStageIdRef = useRef(stage.id);

    // Aşama değişirse her şeyi sıfırla (ilk açılışta kayıtlı oturum korunur)
    useEffect(() => {
        if (previousStageIdRef.current === stage.id) return;
        previousStageIdRef.current = stage.id;
        if (feedbackTimerRef.current) {
            clearTimeout(feedbackTimerRef.current);
            feedbackTimerRef.current = null;
        }
        setPhase('intro');
        setPageOrder([]);
        setTargetQueue([]);
        setQueueIdx(0);
        setFoundCounts({});
        setCorrectCount(0);
        setWrongCount(0);
        setCombo(0);
        setPendingCorrect(false);
        setFeedback(null);
        setSelectedWrongId(null);
        setLastFoundName(null);
        setResult(null);
        passedRef.current = false;
    }, [stage.id]);

    useActivitySessionPersistence<WordGateSessionState>({
        uid: sessionUid,
        sessionKey,
        validate: validateSession,
        snapshot: {
            phase,
            pageOrderIds: pageOrder.map(item => item.id),
            targetQueue,
            queueIdx,
            foundCounts,
            correctCount,
            wrongCount,
            combo,
            pendingCorrect,
            result,
            progressEpoch
        },
        applyRemote: data => {
            const nextOrder = data.pageOrderIds
                .map(id => itemById.get(id))
                .filter((item): item is AdventureItem => Boolean(item));
            const nextQueue = data.targetQueue.filter(id => itemById.has(id));
            const nextFound = Object.fromEntries(
                Object.entries(data.foundCounts).filter(([id]) => itemById.has(id))
            );
            const nextPhase: 'intro' | 'play' | 'finished' =
                data.phase === 'finished' && data.result
                    ? 'finished'
                    : data.phase === 'play' && nextQueue.length > 0
                    ? 'play'
                    : 'intro';
            setPageOrder(nextOrder);
            setTargetQueue(nextQueue);
            setQueueIdx(Math.max(0, Math.min(data.queueIdx, Math.max(0, nextQueue.length - 1))));
            setFoundCounts(nextFound);
            setCorrectCount(data.correctCount);
            setWrongCount(data.wrongCount);
            setCombo(data.combo);
            setPendingCorrect(nextPhase === 'play' && data.pendingCorrect);
            setResult(data.result);
            setPhase(nextPhase);
            setFeedback(nextPhase === 'play' && data.pendingCorrect ? 'correct' : null);
            setSelectedWrongId(null);
            setLastFoundName(null);
            passedRef.current = nextPhase === 'finished';
        },
    });

    useEffect(() => {
        return () => {
            if (feedbackTimerRef.current) clearTimeout(feedbackTimerRef.current);
        };
    }, []);

    const targetId = phase === 'play' ? targetQueue[queueIdx] : undefined;
    const targetItem = targetId ? itemById.get(targetId) : undefined;
    const targetFound = targetId ? foundCounts[targetId] || 0 : 0;

    const totalRequired = stage.items.length * REQUIRED_FINDS;
    const totalFound = useMemo(
        () => Object.values(foundCounts).reduce((sum, n) => sum + n, 0),
        [foundCounts]
    );

    // Hedef değişince sesi otomatik çal
    useEffect(() => {
        if (phase !== 'play' || !targetItem) return;
        const timer = setTimeout(() => {
            playAudio(targetItem.audSrc);
        }, 220);
        return () => clearTimeout(timer);
    }, [phase, queueIdx, targetItem, playAudio]);

    const handleStart = () => {
        if (stage.items.length === 0) return;
        setPageOrder(shuffleDifferent(stage.items));
        setTargetQueue(buildTargetQueue(stage.items));
        setQueueIdx(0);
        setFoundCounts({});
        setCorrectCount(0);
        setWrongCount(0);
        setCombo(0);
        setPendingCorrect(false);
        setFeedback(null);
        setSelectedWrongId(null);
        setLastFoundName(null);
        setResult(null);
        passedRef.current = false;
        setPhase('play');
        if (soundEnabled) playAdventureTone('unlock');
        onMascotMessage(
            `Sayfa başladı! Sesi dinle ve doğru kelimeyi/harfi sayfada bul. Her kelimeyi en az ${REQUIRED_FINDS} kez bulmalısın! 🎧`
        );
    };

    const finishGate = (finalCorrect: number, finalWrong: number) => {
        if (passedRef.current) return;
        passedRef.current = true;

        const accuracy = Math.round(
            (finalCorrect / Math.max(1, finalCorrect + finalWrong)) * 100
        );
        const stars = finalWrong === 0 ? 3 : accuracy >= 90 ? 2 : 1;
        const xpEarned = Math.min(240, 25 + stage.items.length * 3 + stars * 20);

        setResult({ stars, accuracy, correct: finalCorrect, wrong: finalWrong });
        setPhase('finished');
        if (soundEnabled) playAdventureTone('fanfare');
        confetti({ particleCount: 130, spread: 95, origin: { y: 0.5 } });
        onGatePassed(stars, accuracy, xpEarned);
        onMascotMessage(
            `Muhteşemsin! Adım ${stage.id} içindeki tüm kelimeleri sayfada en az ${REQUIRED_FINDS} kez buldun ve adımı geçtin! 🎉`
        );
    };

    const handleCardTap = (item: AdventureItem) => {
        if (phase !== 'play' || feedback !== null || pendingCorrect || !targetItem) return;

        if (item.id === targetItem.id) {
            const currentFound = foundCounts[item.id] || 0;
            const nextFound = Math.min(REQUIRED_FINDS, currentFound + 1);
            const nextCombo = combo + 1;
            const nextCorrect = correctCount + 1;

            setFoundCounts(prev => ({ ...prev, [item.id]: nextFound }));
            setCorrectCount(nextCorrect);
            setCombo(nextCombo);
            setPendingCorrect(true);
            setFeedback('correct');
            setSelectedWrongId(null);
            setLastFoundName(item.name);

            if (soundEnabled) playAdventureTone('correct', nextCombo);
            onAddXp(3);

            if (nextFound === REQUIRED_FINDS) {
                confetti({ particleCount: 22, spread: 45, origin: { y: 0.65 } });
            }

            // Her doğru buluşta kelimelerin yeri değişsin
            if (queueIdx + 1 < targetQueue.length) {
                setPageOrder(prev => shuffleDifferent(prev));
            }
        } else {
            setWrongCount(prev => prev + 1);
            setCombo(0);
            setFeedback('wrong');
            setSelectedWrongId(item.id);
            setLastFoundName(null);
            if (soundEnabled) playAdventureTone('wrong');

            if (feedbackTimerRef.current) clearTimeout(feedbackTimerRef.current);
            feedbackTimerRef.current = setTimeout(() => {
                setFeedback(null);
                setSelectedWrongId(null);
                playAudio(targetItem.audSrc);
            }, 720);
        }
    };

    const finishGateRef = useRef(finishGate);
    finishGateRef.current = finishGate;

    // Doğru buluş sonrası geçiş (sayfa yenilense bile kaldığı yerden tamamlanır)
    useEffect(() => {
        if (phase !== 'play' || !pendingCorrect) return;
        const timer = setTimeout(() => {
            setFeedback(null);
            setPendingCorrect(false);
            if (queueIdx + 1 < targetQueue.length) {
                setQueueIdx(q => q + 1);
                setLastFoundName(null);
            } else {
                finishGateRef.current(correctCount, wrongCount);
            }
        }, 520);
        return () => clearTimeout(timer);
    }, [phase, pendingCorrect, queueIdx, targetQueue.length, correctCount, wrongCount]);

    const manyItems = stage.items.length > 20;
    // Tam genişlik ve büyük kart düzeni yalnızca son adımın (30. Adım) Sayfada Bul ekranında uygulanır
    const isFinalStageWordPage = phase === 'play' && stage.id === 30;
    const gridClass = manyItems
        ? isFinalStageWordPage
            ? 'grid-cols-3 sm:grid-cols-4 md:grid-cols-5 lg:grid-cols-6 xl:grid-cols-8'
            : 'grid-cols-3 sm:grid-cols-5 md:grid-cols-6'
        : isFinalStageWordPage
        ? 'grid-cols-2 sm:grid-cols-3 md:grid-cols-4 lg:grid-cols-5 xl:grid-cols-6'
        : 'grid-cols-2 sm:grid-cols-4';
    const cardSizeClass = isFinalStageWordPage
        ? manyItems
            ? 'min-h-[108px] sm:min-h-[140px] lg:min-h-[165px]'
            : 'min-h-[132px] sm:min-h-[168px] lg:min-h-[190px]'
        : manyItems
        ? 'min-h-[76px] sm:min-h-[92px]'
        : 'min-h-[92px] sm:min-h-[112px]';
    const mediaHeightClass = isFinalStageWordPage
        ? manyItems
            ? 'h-16 sm:h-24 lg:h-28'
            : 'h-20 sm:h-28 lg:h-32'
        : manyItems
        ? 'h-10 sm:h-12'
        : 'h-14 sm:h-16';
    const mediaTextClass = isFinalStageWordPage
        ? manyItems
            ? 'text-2xl sm:text-4xl lg:text-5xl'
            : 'text-3xl sm:text-5xl lg:text-6xl'
        : manyItems
        ? 'text-xl sm:text-2xl'
        : 'text-2xl sm:text-3xl';

    return (
        <div
            className={cn(
                'w-full pb-10',
                isFinalStageWordPage
                    ? 'max-w-none mx-auto px-0'
                    : 'max-w-2xl lg:max-w-4xl mx-auto px-3 sm:px-4'
            )}
        >
            <PhaseStepper currentPhase="wordpage" fluid={isFinalStageWordPage} />

            <div
                className={cn(
                    'bg-white border-amber-300 shadow-[0_14px_40px_rgba(245,158,11,0.18)] relative em-pop-in',
                    isFinalStageWordPage
                        ? 'rounded-none border-x-0 border-y-[3px] sm:border-y-4 p-2 sm:p-3.5 lg:p-4'
                        : 'rounded-[1.75rem] sm:rounded-[2rem] border-[3px] sm:border-4 p-3.5 sm:p-8'
                )}
            >
                {/* ── GİRİŞ EKRANI ── */}
                {phase === 'intro' && (
                    <div className="text-center space-y-4 sm:space-y-5">
                        <div className="flex items-center justify-between gap-2">
                            <button
                                type="button"
                                onClick={onBackToMap}
                                className="inline-flex items-center gap-1 px-2.5 sm:px-3 py-2 rounded-xl sm:rounded-2xl bg-slate-100 hover:bg-slate-200 text-slate-700 font-extrabold text-[11px] sm:text-xs border-2 border-b-4 border-slate-300 active:border-b-2 active:translate-y-[2px] transition-all cursor-pointer shrink-0"
                            >
                                <ChevronLeft className="w-4 h-4" />
                                <span>Harita</span>
                            </button>
                            <span className="px-2.5 sm:px-3 py-1 rounded-full bg-amber-100 text-amber-900 border border-amber-300 text-[10px] sm:text-xs font-black">
                                Adım {stage.id}: {stage.shortTitle}
                            </span>
                        </div>

                        <div className="w-16 h-16 sm:w-20 sm:h-20 mx-auto rounded-3xl bg-gradient-to-br from-amber-400 to-orange-500 text-white flex items-center justify-center text-3xl sm:text-4xl shadow-lg shadow-amber-200 em-bounce-soft">
                            📖
                        </div>

                        <div>
                            <h2 className="text-xl sm:text-3xl font-black text-slate-900 leading-tight">
                                🎯 Sayfada Bul: Adımı Geçme Kuralı
                            </h2>
                            <p className="text-xs sm:text-sm font-bold text-slate-600 mt-2 max-w-lg mx-auto leading-relaxed">
                                Adım {stage.id} içindeki <strong>{stage.items.length} kelime/harf</strong> tek
                                sayfada yer alıyor. Sesi dinle, sayfadaki doğru kelimeyi bul ve her kelimeyi en az{' '}
                                <strong>{REQUIRED_FINDS} kez</strong> yakala. Kelimeler her doğru buluşta sürekli
                                yer değiştirir!
                            </p>
                        </div>

                        <div className="grid grid-cols-2 sm:grid-cols-4 gap-2 max-w-xl mx-auto">
                            <div className="rounded-2xl bg-sky-50 border-2 border-sky-200 p-2.5 text-center">
                                <div className="text-lg">📄</div>
                                <div className="text-[11px] sm:text-xs font-black text-sky-900">
                                    Tek Sayfa
                                </div>
                            </div>
                            <div className="rounded-2xl bg-emerald-50 border-2 border-emerald-200 p-2.5 text-center">
                                <div className="text-lg">🔁</div>
                                <div className="text-[11px] sm:text-xs font-black text-emerald-900">
                                    Her Kelime {REQUIRED_FINDS} Kez
                                </div>
                            </div>
                            <div className="rounded-2xl bg-amber-50 border-2 border-amber-200 p-2.5 text-center">
                                <div className="text-lg">🔀</div>
                                <div className="text-[11px] sm:text-xs font-black text-amber-900">
                                    Sürekli Yer Değiştirir
                                </div>
                            </div>
                            <div className="rounded-2xl bg-purple-50 border-2 border-purple-200 p-2.5 text-center">
                                <div className="text-lg">🏆</div>
                                <div className="text-[11px] sm:text-xs font-black text-purple-900">
                                    Adım Geçişi
                                </div>
                            </div>
                        </div>

                        <button
                            type="button"
                            onClick={handleStart}
                            className="w-full max-w-md mx-auto py-4 px-5 rounded-2xl bg-gradient-to-r from-amber-500 via-orange-500 to-rose-500 hover:from-amber-400 hover:to-rose-400 text-white font-black text-sm sm:text-lg border-b-4 border-rose-800 active:border-b-0 active:translate-y-1 transition-all cursor-pointer shadow-xl flex items-center justify-center gap-2"
                        >
                            <Headphones className="w-5 h-5 sm:w-6 sm:h-6 shrink-0" />
                            <span>Sayfada Bulmaya Başla!</span>
                        </button>
                    </div>
                )}

                {/* ── OYUN EKRANI ── */}
                {phase === 'play' && targetItem && (
                    <>
                        {/* Üst HUD */}
                        <div className="flex flex-wrap items-center justify-between gap-2 mb-3 sm:mb-4">
                            <button
                                type="button"
                                onClick={onBackToMap}
                                className="inline-flex items-center gap-1 px-2.5 sm:px-3 py-2 sm:py-1.5 rounded-xl sm:rounded-2xl bg-slate-100 hover:bg-slate-200 text-slate-700 font-extrabold text-[11px] sm:text-xs border-2 border-b-4 border-slate-300 active:border-b-2 active:translate-y-[2px] transition-all cursor-pointer shrink-0"
                            >
                                <ChevronLeft className="w-4 h-4" />
                                <span>Çık</span>
                            </button>

                            <div className="flex items-center gap-1.5 sm:gap-2 flex-wrap justify-center">
                                <span className="px-2.5 sm:px-3 py-1 rounded-full bg-amber-100 text-amber-900 border border-amber-300 text-[11px] sm:text-xs font-black whitespace-nowrap">
                                    📄 Tek Sayfa
                                </span>
                                <span className="px-2.5 sm:px-3 py-1 rounded-full bg-emerald-100 text-emerald-800 border border-emerald-200 text-[11px] sm:text-xs font-black whitespace-nowrap">
                                    ✅ Bulunan: {totalFound}/{totalRequired}
                                </span>
                            </div>

                            <span className="px-2.5 sm:px-3 py-1 rounded-full bg-sky-50 text-sky-800 border border-sky-200 text-[11px] sm:text-xs font-black whitespace-nowrap">
                                {stage.items.length} Kelime
                            </span>
                        </div>

                        {/* Hedef Dinleme Paneli */}
                        <div className="bg-gradient-to-r from-amber-50 to-orange-50 border-2 border-amber-200 rounded-2xl p-3 sm:p-4 mb-3.5 sm:mb-4 text-center shadow-sm">
                            <div className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full bg-white border border-amber-200 text-amber-900 text-[10px] sm:text-xs font-black mb-2">
                                <Headphones className="w-3.5 h-3.5" />
                                <span>DİNLE & SAYFADA BUL</span>
                            </div>
                            <h2 className="text-base sm:text-xl font-black text-slate-900 leading-tight mb-2.5">
                                🎧 Okunan kelimeyi/harfi sayfada bul!
                            </h2>
                            <div className="flex flex-col sm:flex-row items-center justify-center gap-2">
                                <button
                                    type="button"
                                    onClick={() => playAudio(targetItem.audSrc)}
                                    className="inline-flex items-center justify-center gap-2 px-5 py-2.5 sm:py-3 rounded-2xl bg-gradient-to-r from-sky-500 to-indigo-600 hover:from-sky-400 hover:to-indigo-500 text-white font-black text-xs sm:text-sm border-b-4 border-indigo-800 active:border-b-0 active:translate-y-1 transition-all cursor-pointer shadow-md"
                                >
                                    <Volume2 className="w-5 h-5" />
                                    <span>Sesi Tekrar Dinle</span>
                                </button>
                                <div className="inline-flex items-center gap-1.5 bg-white px-3 py-2 rounded-2xl border-2 border-amber-200">
                                    <span className="text-[10px] sm:text-[11px] font-black text-slate-500 uppercase">
                                        Hedef:
                                    </span>
                                    {Array.from({ length: REQUIRED_FINDS }).map((_, i) => (
                                        <span
                                            key={i}
                                            className={cn(
                                                'w-4 h-4 rounded-full flex items-center justify-center text-[9px] font-black transition-all',
                                                i < targetFound
                                                    ? 'bg-emerald-500 text-white scale-110'
                                                    : 'bg-slate-200 border border-slate-300'
                                            )}
                                        >
                                            {i < targetFound ? '✓' : ''}
                                        </span>
                                    ))}
                                    <span className="text-[11px] sm:text-xs font-black text-amber-900 ml-0.5">
                                        {targetFound}/{REQUIRED_FINDS}
                                    </span>
                                </div>
                            </div>

                            {feedback && (
                                <div
                                    className={cn(
                                        'mt-2.5 rounded-xl px-3 py-2 text-[11px] sm:text-sm font-black border-2 animate-in fade-in',
                                        feedback === 'correct'
                                            ? 'bg-emerald-50 border-emerald-300 text-emerald-800'
                                            : 'bg-rose-50 border-rose-300 text-rose-800'
                                    )}
                                >
                                    {feedback === 'correct'
                                        ? `✅ Doğru! ${lastFoundName ? `"${lastFoundName}"` : ''} bulundu. Kelimelerin yeri değişti!`
                                        : '❌ Yanlış kelime. Sesi tekrar dinleyip doğrusunu bul!'}
                                </div>
                            )}
                        </div>

                        {/* Kelime Sayfası (Tüm kelimeler tek sayfada) */}
                        <div
                            className={cn(
                                'bg-gradient-to-b from-amber-50/60 via-white to-white border-2 border-amber-100 shadow-inner',
                                isFinalStageWordPage
                                    ? 'rounded-xl sm:rounded-[1.5rem] p-1.5 sm:p-3'
                                    : 'rounded-[1.5rem] p-2.5 sm:p-4'
                            )}
                        >
                            <div
                                className={cn(
                                    'grid',
                                    isFinalStageWordPage
                                        ? 'gap-2 sm:gap-2.5 lg:gap-3'
                                        : 'gap-2 sm:gap-2.5',
                                    gridClass
                                )}
                            >
                                {pageOrder.map(item => {
                                    const count = foundCounts[item.id] || 0;
                                    const isDone = count >= REQUIRED_FINDS;
                                    const isWrongCard =
                                        feedback === 'wrong' && selectedWrongId === item.id;
                                    const isCorrectCard =
                                        feedback === 'correct' && targetId === item.id;

                                    return (
                                        <button
                                            key={item.id}
                                            type="button"
                                            disabled={feedback !== null || pendingCorrect}
                                            onClick={() => handleCardTap(item)}
                                            aria-label={`${item.name} — ${count}/${REQUIRED_FINDS}`}
                                            className={cn(
                                                'relative bg-white flex flex-col items-center justify-center transition-all cursor-pointer active:scale-95 shadow-sm disabled:cursor-default',
                                                isFinalStageWordPage
                                                    ? 'rounded-2xl sm:rounded-3xl border-[3px] border-b-[5px] p-2 sm:p-3 gap-1.5'
                                                    : 'rounded-2xl border-2 border-b-4 p-1.5 sm:p-2 gap-1',
                                                cardSizeClass,
                                                isWrongCard
                                                    ? 'border-rose-500 bg-rose-50 animate-shake'
                                                    : isCorrectCard
                                                    ? 'border-emerald-500 bg-emerald-50 ring-4 ring-emerald-200 scale-[1.03]'
                                                    : isDone
                                                    ? 'border-emerald-300 bg-emerald-50/60'
                                                    : 'border-slate-200 hover:border-amber-400'
                                            )}
                                        >
                                            {isDone && (
                                                <span
                                                    className={cn(
                                                        'absolute rounded-full bg-emerald-500 text-white flex items-center justify-center font-black shadow-sm',
                                                        isFinalStageWordPage
                                                            ? 'top-1.5 right-1.5 w-5 h-5 sm:w-6 sm:h-6 text-[10px] sm:text-xs'
                                                            : 'top-1 right-1 w-4 h-4 sm:w-5 sm:h-5 text-[9px] sm:text-[10px]'
                                                    )}
                                                >
                                                    ✓
                                                </span>
                                            )}

                                            <div
                                                className={cn(
                                                    'w-full flex items-center justify-center',
                                                    mediaHeightClass
                                                )}
                                            >
                                                <StageItemMedia
                                                    src={item.imgSrc}
                                                    alt={item.name}
                                                    fallbackText={item.arabic || item.name}
                                                    className="max-h-full max-w-full object-contain"
                                                    textClassName={mediaTextClass}
                                                />
                                            </div>

                                            <div
                                                className={cn(
                                                    'flex items-center',
                                                    isFinalStageWordPage ? 'gap-1' : 'gap-0.5'
                                                )}
                                            >
                                                {Array.from({ length: REQUIRED_FINDS }).map(
                                                    (_, i) => (
                                                        <span
                                                            key={i}
                                                            className={cn(
                                                                'rounded-full',
                                                                isFinalStageWordPage
                                                                    ? 'w-2 h-2 sm:w-2.5 sm:h-2.5'
                                                                    : 'w-1.5 h-1.5',
                                                                i < count
                                                                    ? 'bg-emerald-500'
                                                                    : 'bg-slate-200'
                                                            )}
                                                        />
                                                    )
                                                )}
                                            </div>
                                        </button>
                                    );
                                })}
                            </div>

                            <p className="mt-3 text-center text-[10px] sm:text-xs font-bold text-slate-500 leading-snug">
                                Tüm kelimeler tek sayfada! Her doğru dokunuşta kelimelerin yeri karışır.
                                Kutunun altındaki 3 nokta, o kelimeyi kaç kez bulduğunu gösterir.
                            </p>
                        </div>

                        {combo >= 2 && (
                            <div className="mt-3 flex justify-center">
                                <span className="inline-flex items-center gap-1 px-3 py-1 rounded-full bg-orange-100 border border-orange-200 text-orange-800 text-[11px] sm:text-xs font-black animate-pulse">
                                    🔥 {combo}x Seri
                                </span>
                            </div>
                        )}
                    </>
                )}

                {/* ── ADIM TAMAMLANDI (GEÇİŞ) ── */}
                {phase === 'finished' && result && (
                    <div className="text-center py-2 sm:py-4 space-y-5">
                        <div className="text-5xl sm:text-6xl em-bounce-soft">🏆</div>
                        <div>
                            <h2 className="text-xl sm:text-3xl font-black text-emerald-600 leading-tight">
                                Adım {stage.id} Tamamlandı!
                            </h2>
                            <p className="text-xs sm:text-sm font-bold text-slate-600 mt-1 max-w-md mx-auto leading-relaxed">
                                Tek sayfadaki tüm kelimeleri en az <strong>{REQUIRED_FINDS} kez</strong> buldun ve
                                adımı geçme kuralını tamamladın!
                            </p>
                        </div>

                        <div className="flex items-center justify-center gap-3 text-4xl sm:text-5xl">
                            {[1, 2, 3].map(starNum => (
                                <Star
                                    key={starNum}
                                    className={cn(
                                        'w-10 h-10 sm:w-11 sm:h-11 transition-all',
                                        starNum <= result.stars
                                            ? 'fill-amber-400 text-amber-500 drop-shadow-md scale-110'
                                            : 'text-slate-200 fill-slate-100'
                                    )}
                                />
                            ))}
                        </div>

                        <div className="grid grid-cols-3 gap-2 sm:gap-2.5 max-w-md mx-auto">
                            <div className="bg-emerald-50 border-2 border-emerald-200 rounded-2xl p-2.5 sm:p-3">
                                <div className="text-[10px] sm:text-[11px] font-bold text-emerald-700">
                                    Başarı
                                </div>
                                <div className="text-lg sm:text-xl font-black text-emerald-900">
                                    %{result.accuracy}
                                </div>
                            </div>
                            <div className="bg-amber-50 border-2 border-amber-200 rounded-2xl p-2.5 sm:p-3">
                                <div className="text-[10px] sm:text-[11px] font-bold text-amber-700">
                                    Doğru Bulma
                                </div>
                                <div className="text-lg sm:text-xl font-black text-amber-900">
                                    {result.correct}
                                </div>
                            </div>
                            <div className="bg-purple-50 border-2 border-purple-200 rounded-2xl p-2.5 sm:p-3">
                                <div className="text-[10px] sm:text-[11px] font-bold text-purple-700">
                                    Yeni Rozet
                                </div>
                                <div className="text-lg sm:text-xl font-black">{stage.badgeIcon}</div>
                            </div>
                        </div>

                        <div className="bg-gradient-to-r from-purple-50 to-indigo-50 border-2 border-purple-200 rounded-2xl p-3 max-w-md mx-auto text-[11px] sm:text-sm font-black text-purple-900 flex items-center justify-center gap-2 leading-snug">
                            <Unlock className="w-4 h-4 text-emerald-600 shrink-0" />
                            <span>
                                {hasNextStage
                                    ? `Diyanet Adım ${stage.id + 1} Kilidi Açıldı & "${stage.badgeName}" Rozeti Eklendi!`
                                    : "30 Diyanet Adımı'nın Tamamı Bitti! Sertifikan Hazır! 👑"}
                            </span>
                        </div>

                        <div className="flex flex-col sm:flex-row gap-3 max-w-md mx-auto pt-2">
                            {hasNextStage ? (
                                <button
                                    type="button"
                                    onClick={onProceedNextStage}
                                    className="flex-1 py-3.5 px-5 rounded-2xl bg-gradient-to-r from-emerald-500 to-teal-600 hover:from-emerald-400 hover:to-teal-500 text-white font-black text-sm sm:text-base border-b-4 border-emerald-800 active:border-b-0 active:translate-y-1 transition-all cursor-pointer shadow-lg flex items-center justify-center gap-2"
                                >
                                    <span>Sonraki Adıma Geç</span>
                                    <ArrowRight className="w-5 h-5 shrink-0" />
                                </button>
                            ) : (
                                <button
                                    type="button"
                                    onClick={onOpenCertificate}
                                    className="flex-1 py-3.5 px-5 rounded-2xl bg-gradient-to-r from-amber-500 to-orange-600 hover:from-amber-400 hover:to-orange-500 text-white font-black text-sm sm:text-base border-b-4 border-orange-800 active:border-b-0 active:translate-y-1 transition-all cursor-pointer shadow-lg flex items-center justify-center gap-2"
                                >
                                    <span>🎓 Sertifikamı Aç!</span>
                                </button>
                            )}
                            <button
                                type="button"
                                onClick={onBackToMap}
                                className="py-3.5 px-5 rounded-2xl bg-slate-100 hover:bg-slate-200 text-slate-700 font-black text-sm border-b-4 border-slate-300 active:border-b-0 active:translate-y-1 transition-all cursor-pointer"
                            >
                                🗺️ Harita
                            </button>
                        </div>
                    </div>
                )}
            </div>
        </div>
    );
}
