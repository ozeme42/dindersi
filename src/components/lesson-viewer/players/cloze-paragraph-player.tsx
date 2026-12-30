'use client';

import React, { useState, useEffect, useMemo, useRef } from 'react';
import { motion, AnimatePresence } from 'framer-motion';
import { 
    Sparkles, CheckCircle2, XCircle, RotateCcw, 
    Lightbulb, Eye, Trophy, Maximize2, Minimize2, 
    MousePointerClick, Check, X, Award
} from 'lucide-react';
import { Button } from '@/components/ui/button';
import { Badge } from '@/components/ui/badge';
import { cn, splitTurkishClozeLines } from '@/lib/utils';
import { playSound } from '@/lib/audio-service';
import type { ClozeParagraphStep, ClozeBlankItem } from '@/lib/types';
import { useAuth } from '@/context/auth-context';

const useTeacherMode = () => {
    const { user } = useAuth();
    return user?.role === 'teacher' || user?.role === 'superadmin';
};

// 🎨 Oyun Atölyesi Canlı Kelime Taşı Paleti
const WORD_COLORS = [
    'bg-[#2f6b45] hover:bg-[#3f8a58] border-[#173a24] text-white',
    'bg-[#ff8a3d] hover:bg-[#ff9c5c] border-[#b84c0b] text-[#1f2a24]',
    'bg-[#2563eb] hover:bg-[#3b82f6] border-[#1e40af] text-white',
    'bg-[#f0b429] hover:bg-[#f7c44b] border-[#a87507] text-[#1f2a24]',
    'bg-[#e11d48] hover:bg-[#f43f5e] border-[#9f1239] text-white',
    'bg-[#0d9488] hover:bg-[#14b8a6] border-[#115e59] text-white',
    'bg-[#7c3aed] hover:bg-[#8b5cf6] border-[#5b21b6] text-white',
    'bg-[#0284c7] hover:bg-[#0ea5e9] border-[#075985] text-white',
];

type WordTile = {
    id: string;
    word: string;
    isDistractor?: boolean;
    colorClass: string;
};

export function ClozeParagraphPlayer({
    step,
    isFullscreen: propIsFullscreen,
    isTeacher: propIsTeacher,
    fontSizeScale = 'normal',
    presentationTheme = 'clean-light',
    onCompleted,
    savedState,
    onStateChange,
}: {
    step: ClozeParagraphStep;
    isFullscreen?: boolean;
    isTeacher?: boolean;
    fontSizeScale?: string;
    presentationTheme?: string;
    onCompleted?: () => void;
    savedState?: any;
    onStateChange?: (state: any) => void;
}) {
    const authIsTeacher = useTeacherMode();
    const isTeacher = typeof propIsTeacher === 'boolean' ? propIsTeacher : authIsTeacher;
    const containerRef = useRef<HTMLDivElement>(null);

    // Bağımsız Tam Ekran State'i
    const [isFullscreen, setIsFullscreen] = useState(Boolean(propIsFullscreen));

    // Canlı Font Büyütme/Küçültme Seviyesi (0: Normal, 1: Büyük, 2: Çok Büyük, 3: Dev Tahta)
    const initialLevel = fontSizeScale === 'huge' || fontSizeScale === 'xl' ? 3 :
                         fontSizeScale === 'lg' ? 2 : (!isTeacher ? 0 : 1);
    const [fontLevel, setFontLevel] = useState<number>(initialLevel);

    useEffect(() => {
        if (typeof propIsFullscreen === 'boolean') {
            setIsFullscreen(propIsFullscreen);
        }
    }, [propIsFullscreen]);

    // Tarayıcı Tam Ekran Toggle
    const toggleFullscreen = async () => {
        try {
            if (!isFullscreen) {
                if (containerRef.current?.requestFullscreen) {
                    await containerRef.current.requestFullscreen();
                }
                setIsFullscreen(true);
            } else {
                if (document.fullscreenElement && document.exitFullscreen) {
                    await document.exitFullscreen();
                }
                setIsFullscreen(false);
            }
        } catch (err) {
            console.error('Tam ekran hatası:', err);
            setIsFullscreen(!isFullscreen);
        }
    };

    useEffect(() => {
        const onFsChange = () => {
            setIsFullscreen(!!document.fullscreenElement);
        };
        document.addEventListener('fullscreenchange', onFsChange);
        return () => document.removeEventListener('fullscreenchange', onFsChange);
    }, []);

    const blanks: ClozeBlankItem[] = useMemo(() => {
        if (Array.isArray(step.blanks) && step.blanks.length > 0) {
            return step.blanks;
        }
        return [
            { id: '1', targetWord: 'zekât', hint: 'İslamın 5 temel şartından biri' },
            { id: '2', targetWord: 'farz', hint: 'Kesin hüküm' },
            { id: '3', targetWord: 'nisap', hint: 'Zenginlik ölçüsü' },
        ];
    }, [step.blanks]);

    const distractors: string[] = useMemo(() => {
        return Array.isArray(step.distractors) ? step.distractors : ['sadaka', 'vacip'];
    }, [step.distractors]);

    const paragraphText = step.paragraphWithBlanks || 
        'İslam dininde [1], zengin Müslümanların yılda bir kez yerine getirmesi gereken önemli bir ibadettir.\nBu ibadet dinen [2] hükmünde olup toplumsal dayanışmayı güçlendirir.\nKişinin bu ibadetle yükümlü olması için [3] miktarı mala sahip olması şarttır.';

    // Paragrafı veya satırları numaralı cümle satırlarına ayır (kısaltmaları bölmeden ve aynı satırdaki birden çok boşluklu cümleyi ayırarak)
    const sentenceLines = useMemo(() => {
        return splitTurkishClozeLines(paragraphText);
    }, [paragraphText]);

    // Kelime havuzunu karıştır ve renklendir
    const initialPool: WordTile[] = useMemo(() => {
        const list: { word: string; isDistractor?: boolean }[] = [];
        blanks.forEach(b => list.push({ word: b.targetWord, isDistractor: false }));
        distractors.forEach(d => list.push({ word: d, isDistractor: true }));

        const shuffled = [...list].sort(() => Math.random() - 0.5);

        return shuffled.map((item, idx) => ({
            id: `tile-${idx}-${item.word}`,
            word: item.word,
            isDistractor: item.isDistractor,
            colorClass: WORD_COLORS[idx % WORD_COLORS.length],
        }));
    }, [blanks, distractors]);

    const buildRestoredPlacements = (): { [slotId: string]: WordTile | null } => {
        const saved = savedState?.placements;
        if (!saved || typeof saved !== 'object') return {};
        const next: { [slotId: string]: WordTile | null } = {};
        const usedIds = new Set<string>();
        for (const [slotId, rawTile] of Object.entries(saved)) {
            const tile = rawTile as any;
            if (!tile || typeof tile !== 'object' || typeof tile.word !== 'string' || !tile.word) continue;
            const match = initialPool.find(t => !usedIds.has(t.id) && t.word === tile.word);
            if (match) {
                next[slotId] = match;
                usedIds.add(match.id);
            } else {
                const syntheticId = `restored-${slotId}-${tile.word}`;
                next[slotId] = {
                    id: syntheticId,
                    word: tile.word,
                    isDistractor: Boolean(tile.isDistractor),
                    colorClass: typeof tile.colorClass === 'string' ? tile.colorClass : WORD_COLORS[0],
                };
                usedIds.add(syntheticId);
            }
        }
        return next;
    };

    // State'ler
    const [selectedTileId, setSelectedTileId] = useState<string | null>(null);
    const [selectedSlotId, setSelectedSlotId] = useState<string | null>(null);
    const [placements, setPlacements] = useState<{ [slotId: string]: WordTile | null }>(() => buildRestoredPlacements());
    const [showHints, setShowHints] = useState<boolean>(() => Boolean(savedState?.showHints));
    const [wrongAttemptSlotId, setWrongAttemptSlotId] = useState<string | null>(null);
    const [shakingTileId, setShakingTileId] = useState<string | null>(null);
    const [batchMode, setBatchMode] = useState<boolean>(() => Boolean(savedState?.batchMode));
    const [checkedResults, setCheckedResults] = useState<Record<string, boolean> | null>(() => {
        const saved = savedState?.checkedResults;
        if (!saved || typeof saved !== 'object' || Array.isArray(saved)) return null;
        return saved as Record<string, boolean>;
    });

    const isSketchnote = presentationTheme === 'sketchnote';
    const isLightBoard = presentationTheme === 'clean-light' || presentationTheme === 'editorial-gold';
    const isLightMode = isSketchnote || isLightBoard;

    // Yeni adıma geçildiğinde sıfırla (aynı adımda geri yüklenen durumu koru)
    const previousStepRef = useRef(step);
    useEffect(() => {
        if (previousStepRef.current === step) return;
        previousStepRef.current = step;
        setPlacements({});
        setSelectedTileId(null);
        setSelectedSlotId(null);
        setWrongAttemptSlotId(null);
        setShakingTileId(null);
        setCheckedResults(null);
    }, [step]);

    // Seçilen kelimeleri / yerleşimleri kalıcı oturuma bildir
    const persistableState = { placements, batchMode, checkedResults, showHints };
    const serializedPersistableState = JSON.stringify(persistableState);
    const lastSentStateRef = useRef(serializedPersistableState);
    useEffect(() => {
        if (lastSentStateRef.current === serializedPersistableState) return;
        lastSentStateRef.current = serializedPersistableState;
        onStateChange?.(persistableState);
        // eslint-disable-next-line react-hooks/exhaustive-deps
    }, [serializedPersistableState]);

    // Kullanılmayan taşlar
    const availableTiles = useMemo(() => {
        const usedTileIds = new Set(
            Object.values(placements)
                .filter((t): t is WordTile => Boolean(t))
                .map(t => t.id)
        );
        return initialPool.filter(t => !usedTileIds.has(t.id));
    }, [initialPool, placements]);

    const tryPlaceWordInSlot = (slotId: string, tile: WordTile) => {
        const blank = blanks.find(b => b.id === slotId);
        if (!blank) return;

        if (batchMode) {
            playSound('pop');
            setCheckedResults(null);
            setPlacements(prev => ({ ...prev, [slotId]: tile }));
            setSelectedTileId(null);
            setSelectedSlotId(null);
            return;
        }

        const isMatch = tile.word.trim().toLowerCase() === blank.targetWord.trim().toLowerCase();

        if (isMatch) {
            // ✅ DOĞRU: Boşluğa yerleşir, başarı sesi
            playSound('pop');
            const newPlacements = {
                ...placements,
                [slotId]: tile
            };
            setPlacements(newPlacements);
            setSelectedTileId(null);
            setSelectedSlotId(null);
            setWrongAttemptSlotId(null);
            setShakingTileId(null);

            // Tüm boşluklar doldu mu?
            if (Object.values(newPlacements).filter(Boolean).length >= blanks.length) {
                playSound('win');
                onCompleted?.();
                import('canvas-confetti').then(m => {
                    m.default({
                        particleCount: 150,
                        spread: 100,
                        origin: { y: 0.6 }
                    });
                }).catch(() => {});
            }
        } else {
            // ❌ YANLIŞ: Boşluğa YERLEŞMEZ! Hata sesi ve kırmızı sarsıntı
            playSound('incorrect');
            setWrongAttemptSlotId(slotId);
            setShakingTileId(tile.id);
            setTimeout(() => {
                setWrongAttemptSlotId(null);
                setShakingTileId(null);
            }, 800);
        }
    };

    const handleCheckBatch = () => {
        const nextResults: Record<string, boolean> = {};
        let allOk = blanks.length > 0;
        blanks.forEach(b => {
            const tile = placements[b.id];
            const ok = Boolean(tile && tile.word.trim().toLowerCase() === b.targetWord.trim().toLowerCase());
            nextResults[b.id] = ok;
            if (!ok) allOk = false;
        });
        setCheckedResults(nextResults);
        if (allOk) {
            playSound('win');
            onCompleted?.();
            import('canvas-confetti').then(m => {
                m.default({ particleCount: 120, spread: 90, origin: { y: 0.6 } });
            }).catch(() => {});
        } else {
            playSound('pop');
        }
    };

    // Kelime taşına tıklandığında
    const handleTileClick = (tile: WordTile) => {
        playSound('pop');
        setWrongAttemptSlotId(null);
        setShakingTileId(null);

        if (selectedSlotId) {
            // Önceden seçilmiş bir boşluk varsa doğrudan oraya dene
            tryPlaceWordInSlot(selectedSlotId, tile);
        } else {
            // Taşı seç veya seçimi kaldır
            setSelectedTileId(prev => (prev === tile.id ? null : tile.id));
        }
    };

    // Paragraftaki bir boşluğa tıklandığında
    const handleSlotClick = (slotId: string) => {
        playSound('pop');
        if (placements[slotId]) {
            if (batchMode) {
                // Toplu modda doğru olmayan veya henüz kontrol edilmemiş kelime geri alınabilir
                if (!checkedResults || !checkedResults[slotId]) {
                    setPlacements(prev => ({ ...prev, [slotId]: null }));
                    setCheckedResults(null);
                }
            }
            return;
        }

        if (selectedTileId) {
            const tile = initialPool.find(t => t.id === selectedTileId);
            if (tile) {
                tryPlaceWordInSlot(slotId, tile);
            }
        } else {
            setSelectedSlotId(prev => (prev === slotId ? null : slotId));
        }
    };

    // Sıfırla
    const handleReset = () => {
        playSound('pop');
        setPlacements({});
        setSelectedTileId(null);
        setSelectedSlotId(null);
        setWrongAttemptSlotId(null);
        setShakingTileId(null);
        setCheckedResults(null);
    };

    // Çözümü Göster (Öğretmen Modu)
    const handleRevealSolution = () => {
        playSound('pop');
        const solvedPlacements: { [slotId: string]: WordTile } = {};
        const okResults: Record<string, boolean> = {};
        blanks.forEach(b => {
            okResults[b.id] = true;
            const foundTile = initialPool.find(t => t.word.toLowerCase() === b.targetWord.toLowerCase());
            if (foundTile) {
                solvedPlacements[b.id] = foundTile;
            } else {
                solvedPlacements[b.id] = {
                    id: `solved-${b.id}`,
                    word: b.targetWord,
                    colorClass: 'bg-emerald-500 border-emerald-700 text-white'
                };
            }
        });
        setPlacements(solvedPlacements);
        setCheckedResults(batchMode ? okResults : null);
        setSelectedTileId(null);
        setSelectedSlotId(null);
        setWrongAttemptSlotId(null);
        setShakingTileId(null);
    };

    const totalBlanks = blanks.length;
    const filledCount = blanks.filter(b => Boolean(placements[b.id])).length;
    const isCompleted = batchMode
        ? (totalBlanks > 0 && checkedResults !== null && blanks.every(b => checkedResults[b.id] === true))
        : (filledCount >= totalBlanks && totalBlanks > 0);
    const progressPercentage = (filledCount / Math.max(totalBlanks, 1)) * 100;

    // Dinamik Font Boyutu Hesaplayıcıları
    const getParagraphTextClass = () => {
        switch (fontLevel) {
            case 0: return "text-base sm:text-xl md:text-2xl lg:text-[1.7rem] leading-[1.75]";
            case 1: return "text-lg sm:text-2xl md:text-[1.8rem] lg:text-[2.2rem] xl:text-[2.4rem] leading-[1.75]";
            case 2: return "text-xl sm:text-3xl md:text-[2.25rem] lg:text-[2.75rem] xl:text-[3rem] leading-[1.8]";
            case 3: return "text-2xl sm:text-4xl md:text-[2.7rem] lg:text-[3.25rem] xl:text-[3.5rem] leading-[1.85]";
            default: return "text-lg sm:text-2xl md:text-[1.8rem] lg:text-[2.2rem] xl:text-[2.4rem] leading-[1.75]";
        }
    };

    const getPlacedWordTextClass = () => {
        switch (fontLevel) {
            case 0: return "text-sm sm:text-lg md:text-xl lg:text-2xl px-3.5 py-1 md:px-4 md:py-1.5";
            case 1: return "text-base sm:text-xl md:text-2xl lg:text-[1.85rem] px-4 py-1 sm:px-5 sm:py-1.5 md:px-6 md:py-2";
            case 2: return "text-lg sm:text-2xl md:text-[1.9rem] lg:text-[2.35rem] px-5 py-1.5 sm:px-6 sm:py-2 md:px-7 md:py-2.5";
            case 3: return "text-xl sm:text-3xl md:text-[2.3rem] lg:text-[2.8rem] px-6 py-2 sm:px-7 sm:py-2.5 md:px-8 md:py-3";
            default: return "text-base sm:text-xl md:text-2xl lg:text-[1.85rem] px-4 py-1 sm:px-5 sm:py-1.5 md:px-6 md:py-2";
        }
    };

    const getAvailableTileClass = () => {
        switch (fontLevel) {
            case 0: return "px-4 py-1.5 sm:px-5 sm:py-2 md:px-6 md:py-2.5 text-sm sm:text-base md:text-xl";
            case 1: return "px-5 py-2 sm:px-7 sm:py-2.5 md:px-8 md:py-3 text-base sm:text-lg md:text-2xl lg:text-[1.6rem]";
            case 2: return "px-6 py-2.5 sm:px-8 sm:py-3 md:px-9 md:py-3.5 text-lg sm:text-xl md:text-[1.7rem] lg:text-[1.95rem]";
            case 3: return "px-7 py-3 sm:px-9 sm:py-3.5 md:px-10 md:py-4 text-xl sm:text-2xl md:text-[2rem] lg:text-[2.25rem]";
            default: return "px-5 py-2 sm:px-7 sm:py-2.5 md:px-8 md:py-3 text-base sm:text-lg md:text-2xl lg:text-[1.6rem]";
        }
    };

    // Oyun Atölyesi Temalı Tam Genişlikte Numaralı Cümle Kartları
    const renderParagraphWithSlots = () => {
        return (
            <div className="w-full flex-1 min-h-0 flex flex-col gap-2.5 sm:gap-3.5">
                {sentenceLines.map((line, lineIdx) => {
                    const parts = line.split(/(\[\d+\])/g);
                    const rowSlotIds = Array.from(line.matchAll(/\[(\d+)\]/g)).map(m => m[1]);
                    const rowAllFilled = rowSlotIds.length > 0 && rowSlotIds.every(id => Boolean(placements[id]));
                    const rowHasBatchError =
                        batchMode &&
                        checkedResults !== null &&
                        rowSlotIds.some(id => checkedResults[id] === false);
                    const rowSolved =
                        rowAllFilled &&
                        (!batchMode || (checkedResults !== null && rowSlotIds.every(id => checkedResults[id] === true)));
                    const rowHasWrongAttempt = rowSlotIds.some(id => id === wrongAttemptSlotId);
                    const rowIsTargetSelected = rowSlotIds.some(id => id === selectedSlotId);
                    const rowUnfilledHints = showHints
                        ? rowSlotIds
                              .filter(id => !placements[id])
                              .map(id => {
                                  const b = blanks.find(item => item.id === id);
                                  return b?.hint ? { id, hint: b.hint } : null;
                              })
                              .filter((h): h is { id: string; hint: string } => Boolean(h))
                        : [];

                    return (
                        <motion.div
                            key={`${lineIdx}-${rowSlotIds.join('-')}`}
                            initial={{ opacity: 0, y: 8 }}
                            animate={{ opacity: 1, y: 0 }}
                            transition={{ duration: 0.2, delay: Math.min(lineIdx * 0.035, 0.22) }}
                            className={cn(
                                "w-full flex-1 min-h-[72px] rounded-2xl border-2 px-4 py-3 sm:px-6 sm:py-4 flex items-center gap-3.5 sm:gap-5 transition-all shadow-[0_5px_0_rgba(0,0,0,0.22)]",
                                rowSolved
                                    ? "bg-[#e6f4ec] border-[#3f8a58] text-[#1c3b2c]"
                                    : rowHasBatchError || rowHasWrongAttempt
                                        ? "bg-[#fdecec] border-[#c8323a] text-[#1f2a24]"
                                        : rowIsTargetSelected
                                            ? "bg-[#f1e2bf] border-[#f0b429] text-[#1f2a24] ring-4 ring-[#f0b429]/45"
                                            : "bg-[#faf4e6] border-[#d9dccf] hover:border-[#3f8a58] text-[#1f2a24]"
                            )}
                        >
                            {/* Sol Numara Rozeti */}
                            <div
                                className={cn(
                                    "w-10 h-10 sm:w-12 sm:h-12 md:w-14 md:h-14 rounded-2xl flex items-center justify-center font-black text-lg sm:text-2xl md:text-3xl shrink-0 tabular-nums transition-all shadow-[0_3px_0_rgba(0,0,0,0.18)]",
                                    rowSolved
                                        ? "bg-[#1f8a5a] text-white"
                                        : rowHasBatchError || rowHasWrongAttempt
                                            ? "bg-[#c8323a] text-white"
                                            : "bg-[#2f6b45] text-[#faf4e6]"
                                )}
                            >
                                {rowSolved ? <CheckCircle2 className="w-5 h-5 sm:w-6 sm:h-6" /> : lineIdx + 1}
                            </div>

                            {/* Sağ: İki Yana Yaslı (Sağa-Sola Yaslı) Cümle İçeriği */}
                            <div className="flex-1 min-w-0 w-full">
                                <div className={cn(
                                    "w-full font-extrabold tracking-normal text-[#1f2a24] text-justify [text-align-last:left] transition-all",
                                    getParagraphTextClass()
                                )}>
                                    {parts.map((part, index) => {
                                        const match = part.match(/\[(\d+)\]/);
                                        if (!match) {
                                            return <span key={index}>{part}</span>;
                                        }

                                        const slotId = match[1];
                                        const blankItem = blanks.find(b => b.id === slotId);
                                        const placedTile = placements[slotId];
                                        const isTargetSlot = selectedSlotId === slotId;
                                        const isTargetTileReady = Boolean(selectedTileId);
                                        const isWrongAttempt = wrongAttemptSlotId === slotId;
                                        const batchStatus = batchMode && checkedResults ? checkedResults[slotId] : undefined;

                                        return (
                                            <span
                                                key={index}
                                                onClick={() => handleSlotClick(slotId)}
                                                className="inline-flex items-center align-middle mx-1.5 my-0.5 cursor-pointer select-none"
                                            >
                                                {placedTile ? (
                                                    <motion.span
                                                        layout
                                                        initial={{ scale: 0.85 }}
                                                        animate={{ scale: 1 }}
                                                        className={cn(
                                                            "rounded-xl sm:rounded-2xl font-black shadow-[0_4px_0_rgba(0,0,0,0.18)] border-2 inline-flex items-center gap-1.5 max-w-full whitespace-normal break-words",
                                                            batchStatus === false
                                                                ? "bg-[#fdecec] text-[#c8323a] border-[#c8323a]"
                                                                : batchStatus === true || !batchMode
                                                                    ? "bg-[#2f6b45] text-white border-[#1c3b2c]"
                                                                    : "bg-[#f1e2bf] text-[#1c3b2c] border-[#d8c08a]",
                                                            getPlacedWordTextClass()
                                                        )}
                                                    >
                                                        {batchStatus === false
                                                            ? <XCircle className="w-5 h-5 text-[#c8323a] shrink-0" />
                                                            : (batchStatus === true || !batchMode)
                                                                ? <CheckCircle2 className="w-5 h-5 text-[#f0b429] shrink-0" />
                                                                : null}
                                                        <span>{placedTile.word}</span>
                                                    </motion.span>
                                                ) : (
                                                    <span
                                                        className={cn(
                                                            "inline-flex items-center justify-center min-w-[120px] sm:min-w-[165px] md:min-w-[195px] lg:min-w-[225px] h-10 sm:h-12 md:h-14 px-3.5 sm:px-4 md:px-5 rounded-xl sm:rounded-2xl border-[2.5px] border-dashed font-black text-center transition-all",
                                                            isWrongAttempt && "border-[#c8323a] bg-[#fdecec] text-[#c8323a] ring-4 ring-[#c8323a]/35 animate-shake",
                                                            !isWrongAttempt && isTargetSlot && "border-[#d97706] bg-[#f1e2bf] text-[#1c3b2c] ring-4 ring-[#f0b429]/50 scale-105",
                                                            !isWrongAttempt && !isTargetSlot && isTargetTileReady && "border-[#2f6b45] bg-[#e6f1ea] text-[#1c3b2c]",
                                                            !isWrongAttempt && !isTargetSlot && !isTargetTileReady && "border-[#2f6b45]/45 bg-white text-[#5d6b62] hover:border-[#2f6b45] hover:bg-[#f4f2ea]"
                                                        )}
                                                    >
                                                        <span className="text-xs sm:text-sm md:text-lg lg:text-xl font-extrabold tracking-wide">
                                                            [{slotId}] Boşluk
                                                        </span>
                                                        {showHints && blankItem?.hint && (
                                                            <span
                                                                className="ml-1.5 text-sm font-normal"
                                                                title={blankItem.hint}
                                                            >
                                                                💡
                                                            </span>
                                                        )}
                                                    </span>
                                                )}
                                            </span>
                                        );
                                    })}
                                </div>

                                {rowUnfilledHints.length > 0 && (
                                    <div className="mt-2 flex flex-wrap gap-1.5">
                                        {rowUnfilledHints.map(h => (
                                            <span
                                                key={h.id}
                                                className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-lg text-xs sm:text-sm font-bold border bg-[#f1e2bf]/80 border-[#d8c08a] text-[#1f2a24]"
                                            >
                                                <span>💡</span>
                                                <span>{h.hint}</span>
                                            </span>
                                        ))}
                                    </div>
                                )}
                            </div>
                        </motion.div>
                    );
                })}
            </div>
        );
    };

    return (
        <div 
            ref={containerRef}
            className={cn(
                "relative flex flex-col w-full h-full overflow-hidden select-none transition-all duration-300 bg-[#1c3b2c] text-[#f4ecd8]",
                isFullscreen 
                    ? "fixed inset-0 z-[100] p-3 sm:p-5 w-full h-full" 
                    : "w-full h-full min-h-[calc(100vh-7rem)] rounded-2xl md:rounded-3xl p-3 sm:p-4 md:p-5 border-2 border-[#2f6b45] shadow-2xl"
            )}
        >
            {/* Oyun Atölyesi Hafif İç Işıltı */}
            <div className="pointer-events-none absolute inset-0 bg-[radial-gradient(ellipse_at_top,rgba(63,138,88,0.28),transparent_65%)]" />

            <div className="relative z-10 flex flex-col w-full h-full gap-2.5 sm:gap-3.5 min-h-0">
                
                {/* ══ 1. OYUN ATÖLYESİ ÜST KONTROL ÇUBUĞU ══ */}
                <div className="px-3.5 py-2.5 sm:px-5 sm:py-3 rounded-2xl border border-[#3f8a58]/40 bg-[#142b20]/90 shadow-lg relative overflow-hidden shrink-0">
                    {/* Altta Oyun Atölyesi Altın İlerleme Çizgisi */}
                    <div className="absolute bottom-0 left-0 h-1.5 w-full bg-black/25">
                        <div 
                            className="h-full bg-[#f0b429] transition-all duration-500" 
                            style={{ width: `${progressPercentage}%` }} 
                        />
                    </div>

                    <div className="flex flex-wrap justify-between items-center gap-2">
                        {/* Sol: İkon & Başlık */}
                        <div className="flex items-center gap-2.5 sm:gap-3 min-w-0">
                            <div className="p-2 rounded-xl shrink-0 bg-[#2f6b45] border border-[#3f8a58] text-[#f0b429] shadow-xs">
                                <Sparkles className="h-5 w-5" />
                            </div>
                            <div className="min-w-0">
                                <h1 className="text-base sm:text-xl md:text-2xl font-black text-[#faf4e6] truncate">
                                    {step.title || '🧩 Boşluklu Cümleler'}
                                </h1>
                                <p className="text-xs md:text-sm hidden md:block truncate text-[#c9d6c5] font-semibold">
                                    {batchMode
                                        ? 'Üstteki kavramları boşluklara yerleştirin, sonra Kontrol Et ile doğrulayın.'
                                        : 'Üstteki kavram kartına dokun, ardından cümledeki doğru boşluğa yerleştir!'}
                                </p>
                            </div>
                        </div>

                        {/* Sağ Kontroller */}
                        <div className="flex flex-wrap items-center gap-1.5 sm:gap-2 shrink-0">
                            <Button
                                type="button"
                                size="sm"
                                variant="ghost"
                                onClick={() => {
                                    playSound('pop');
                                    setBatchMode(prev => !prev);
                                    handleReset();
                                }}
                                className={cn(
                                    "rounded-xl text-xs font-black h-9 px-2.5 sm:px-3 border cursor-pointer",
                                    batchMode
                                        ? "bg-[#f0b429] text-[#1c3b2c] border-[#d89e14] hover:bg-[#f7c44b]"
                                        : "bg-white/10 text-[#f4ecd8] border-white/15 hover:bg-white/20 hover:text-white"
                                )}
                                title="Anlık kontrol yerine önce tüm boşlukları doldurup sonra kontrol edin"
                            >
                                {batchMode ? "📝 Toplu Mod" : "⚡ Anlık Mod"}
                            </Button>

                            {batchMode && filledCount > 0 && !isCompleted && (
                                <Button
                                    type="button"
                                    size="sm"
                                    onClick={handleCheckBatch}
                                    className="rounded-xl text-xs font-black h-9 px-3 bg-[#1f8a5a] hover:bg-[#28a66e] text-white shadow cursor-pointer"
                                >
                                    <Check className="w-4 h-4 mr-1" /> Kontrol Et
                                </Button>
                            )}

                            {/* İpucu */}
                            <Button
                                type="button"
                                size="sm"
                                variant="ghost"
                                onClick={() => {
                                    playSound('pop');
                                    setShowHints(!showHints);
                                }}
                                className={cn(
                                    "rounded-xl text-xs sm:text-sm font-bold gap-1 h-9 px-2.5 sm:px-3 border cursor-pointer",
                                    showHints
                                        ? "bg-[#f0b429] text-[#1c3b2c] border-[#d89e14] hover:bg-[#f7c44b]"
                                        : "bg-white/10 text-[#f4ecd8] border-white/15 hover:bg-white/20 hover:text-white"
                                )}
                                title="İpuçlarını Göster"
                            >
                                <Lightbulb className={cn("w-4 h-4", showHints ? "text-[#1c3b2c]" : "text-[#f0b429]")} />
                                <span className="hidden md:inline">{showHints ? 'İpuçları Açık' : 'İpucu'}</span>
                            </Button>

                            {/* Çözümü Göster (Öğretmen) */}
                            {isTeacher && (
                                <Button
                                    type="button"
                                    size="sm"
                                    variant="ghost"
                                    onClick={handleRevealSolution}
                                    className="rounded-xl text-xs sm:text-sm font-bold gap-1 h-9 px-2.5 sm:px-3 border bg-white/10 text-[#f4ecd8] border-white/15 hover:bg-white/20 hover:text-white cursor-pointer"
                                    title="Öğretmen Modu: Tüm boşlukları doldur"
                                >
                                    <Eye className="w-4 h-4 text-[#f0b429]" />
                                    <span className="hidden md:inline">Çözüm</span>
                                </Button>
                            )}

                            {/* Sıfırla */}
                            <Button
                                type="button"
                                size="sm"
                                variant="ghost"
                                onClick={handleReset}
                                className="rounded-xl text-xs sm:text-sm font-bold gap-1 h-9 px-2.5 sm:px-3 border bg-white/10 text-[#f4ecd8] border-white/15 hover:bg-white/20 hover:text-white cursor-pointer"
                                title="Yeniden Başlat"
                            >
                                <RotateCcw className="w-4 h-4" />
                                <span className="hidden md:inline">Sıfırla</span>
                            </Button>

                            {/* Font Ölçekleyici */}
                            <div className="flex items-center px-1.5 py-1 rounded-xl border bg-black/25 border-white/15 gap-0.5">
                                <Button
                                    type="button"
                                    size="sm"
                                    variant="ghost"
                                    onClick={() => setFontLevel(prev => Math.max(0, prev - 1))}
                                    disabled={fontLevel <= 0}
                                    className="h-7 w-7 p-0 font-black disabled:opacity-30 text-[#f4ecd8] hover:bg-white/15 hover:text-white cursor-pointer"
                                    title="Yazıyı Küçült (A-)"
                                >
                                    A-
                                </Button>
                                <span className="text-[11px] font-mono font-black min-w-[22px] text-center select-none text-[#f0b429]">
                                    {fontLevel === 0 ? 'N' : fontLevel === 1 ? 'L' : fontLevel === 2 ? 'XL' : 'XXL'}
                                </span>
                                <Button
                                    type="button"
                                    size="sm"
                                    variant="ghost"
                                    onClick={() => setFontLevel(prev => Math.min(3, prev + 1))}
                                    disabled={fontLevel >= 3}
                                    className="h-7 w-7 p-0 font-black disabled:opacity-30 text-[#f0b429] hover:bg-white/15 hover:text-white cursor-pointer"
                                    title="Yazıyı Büyüt (A+)"
                                >
                                    A+
                                </Button>
                            </div>

                            {/* Kupa & Sayaç */}
                            <div className="flex items-center gap-1.5 px-3 py-1.5 rounded-xl border bg-[#f0b429]/15 border-[#f0b429]/45 text-[#f0b429]">
                                <Trophy className="h-4 w-4 sm:h-5 sm:w-5" />
                                <span className="font-black text-sm sm:text-base tabular-nums">
                                    {filledCount}/{totalBlanks}
                                </span>
                            </div>

                            {/* Tam Ekran */}
                            <Button
                                type="button"
                                size="sm"
                                variant="default"
                                onClick={toggleFullscreen}
                                className="bg-[#2f6b45] hover:bg-[#3f8a58] border border-[#4ca66b] text-white font-black rounded-xl h-9 px-3 sm:px-4 gap-1.5 text-xs sm:text-sm shadow cursor-pointer"
                                title={isFullscreen ? 'Tam Ekrandan Çık (Esc)' : 'Akıllı Tahta Tam Ekran'}
                            >
                                {isFullscreen ? (
                                    <>
                                        <Minimize2 className="w-4 h-4" />
                                        <span className="hidden sm:inline">Küçült</span>
                                    </>
                                ) : (
                                    <>
                                        <Maximize2 className="w-4 h-4" />
                                        <span className="hidden sm:inline">Tam Ekran</span>
                                    </>
                                )}
                            </Button>
                        </div>
                    </div>
                </div>

                {/* ══ 2. ÜST KELİME / KAVRAM KARTLARI TEPSİSİ ══ */}
                <div className="shrink-0 w-full rounded-2xl sm:rounded-3xl border-2 border-[#d8c08a] bg-[#f1e2bf] text-[#1f2a24] px-4 py-2.5 sm:px-6 sm:py-3.5 shadow-[0_5px_0_rgba(0,0,0,0.22)] flex flex-col gap-2.5">
                    <div className="flex flex-wrap items-center justify-between gap-2">
                        <span className="text-xs sm:text-sm md:text-base font-black text-[#1c3b2c] flex items-center gap-2">
                            <span className="px-2.5 py-0.5 rounded-full bg-[#2f6b45] text-white text-[11px] md:text-xs font-black">
                                YERLEŞTİRİLECEK KAVRAMLAR
                            </span>
                            <span className="text-xs md:text-sm font-extrabold text-[#5d6b62]">
                                {availableTiles.length > 0
                                    ? `(${availableTiles.length} kavram kaldı)`
                                    : '🎉 Tüm kavramlar yerleştirildi!'}
                            </span>
                        </span>

                        {wrongAttemptSlotId ? (
                            <span className="text-xs sm:text-sm font-black text-[#c8323a] animate-shake flex items-center gap-1">
                                <XCircle className="w-4 h-4" /> Yanlış Kavram! Başka bir boşluk veya kavram deneyin.
                            </span>
                        ) : selectedTileId ? (
                            <span className="text-xs sm:text-sm font-black text-[#2f6b45] bg-white/80 px-3 py-0.5 rounded-full border border-[#b7d5c2]">
                                👉 Şimdi kelimenin gideceği [?] boşluğuna dokunun!
                            </span>
                        ) : (
                            <span className="text-[11px] sm:text-xs font-bold text-[#5d6b62] hidden sm:inline">
                                👆 Üstten bir kavram seçin, alttaki numaralı cümlenin boşluğuna dokunun.
                            </span>
                        )}
                    </div>

                    {availableTiles.length > 0 && (
                        <div className="flex flex-wrap items-center justify-center gap-2.5 sm:gap-3.5 md:gap-4 max-h-[145px] sm:max-h-[175px] md:max-h-[225px] lg:max-h-[250px] overflow-y-auto py-1">
                            <AnimatePresence>
                                {availableTiles.map(tile => {
                                    const isSelected = selectedTileId === tile.id;
                                    const isShaking = shakingTileId === tile.id;

                                    return (
                                        <button
                                            key={tile.id}
                                            type="button"
                                            onClick={() => handleTileClick(tile)}
                                            className={cn(
                                                "relative group rounded-xl sm:rounded-2xl font-black transition-all duration-150 border-b-[5px] active:border-b-0 active:translate-y-1 outline-none select-none touch-manipulation cursor-pointer shadow-md",
                                                getAvailableTileClass(),
                                                isShaking && "animate-shake bg-[#c8323a] border-[#7f1d1d] !text-white",
                                                !isShaking && tile.colorClass,
                                                isSelected && !isShaking && "ring-4 ring-white -translate-y-1 scale-105 shadow-xl"
                                            )}
                                        >
                                            <span className="relative z-10">{tile.word}</span>
                                        </button>
                                    );
                                })}
                            </AnimatePresence>
                        </div>
                    )}
                </div>

                {/* ══ 3. EKRANI TAM DOLDURAN NUMARALI CÜMLELER ALANI ══ */}
                <div className="flex-1 min-h-0 w-full flex flex-col gap-3 overflow-y-auto pr-0.5 scrollbar-thin">
                    {renderParagraphWithSlots()}

                    {/* Tamamlandı Tebrik Şeridi */}
                    {isCompleted && (
                        <motion.div
                            initial={{ scale: 0.96, opacity: 0 }}
                            animate={{ scale: 1, opacity: 1 }}
                            className="shrink-0 w-full rounded-2xl border-2 border-[#3f8a58] bg-[#e6f4ec] text-[#1c3b2c] p-3.5 sm:p-4 shadow-lg flex items-center justify-between gap-4"
                        >
                            <div className="flex items-center gap-3">
                                <div className="bg-[#1f8a5a] text-white p-2 rounded-xl shrink-0">
                                    <CheckCircle2 className="h-6 w-6 sm:h-7 sm:w-7" />
                                </div>
                                <div className="text-left">
                                    <p className="text-base sm:text-xl font-black text-[#1c3b2c]">Harika Başardın!</p>
                                    <p className="text-xs sm:text-sm font-bold text-[#2f6b45]">
                                        Tüm numaralı cümlelerdeki boşluklar doğru kavramlarla tamamlandı.
                                    </p>
                                </div>
                            </div>
                        </motion.div>
                    )}
                </div>

            </div>
        </div>
    );
}
