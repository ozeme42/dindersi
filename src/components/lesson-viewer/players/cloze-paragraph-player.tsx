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
import { cn } from '@/lib/utils';
import { playSound } from '@/lib/audio-service';
import type { ClozeParagraphStep, ClozeBlankItem } from '@/lib/types';
import { useAuth } from '@/context/auth-context';

const useTeacherMode = () => {
    const { user } = useAuth();
    return user?.role === 'teacher' || user?.role === 'superadmin';
};

// 🎨 Cümle Oluşturma Oyunundaki Canlı Renk Paleti (WordButton)
const WORD_COLORS = [
    'bg-indigo-500 hover:bg-indigo-400 border-indigo-700 text-white',
    'bg-pink-500 hover:bg-pink-400 border-pink-700 text-white',
    'bg-cyan-500 hover:bg-cyan-400 border-cyan-700 text-slate-900',
    'bg-emerald-500 hover:bg-emerald-400 border-emerald-700 text-white',
    'bg-amber-400 hover:bg-amber-300 border-amber-600 text-slate-900',
    'bg-violet-500 hover:bg-violet-400 border-violet-700 text-white',
    'bg-rose-500 hover:bg-rose-400 border-rose-700 text-white',
    'bg-lime-500 hover:bg-lime-400 border-lime-700 text-slate-900',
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
}: {
    step: ClozeParagraphStep;
    isFullscreen?: boolean;
    isTeacher?: boolean;
    fontSizeScale?: string;
    presentationTheme?: string;
    onCompleted?: () => void;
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

    // Paragrafı veya satırları numaralı cümle satırlarına ayır (eski tek paragraf kayıtları da otomatik satır satır olur)
    const sentenceLines = useMemo(() => {
        const normalized = paragraphText.replace(/\r\n/g, '\n').trim();
        let lines = normalized
            .split('\n')
            .map(line => line.replace(/^\s*\d+[\.\)\-:]\s+/, '').trim())
            .filter(Boolean);

        if (lines.length <= 1 && normalized) {
            const sentenceSplit = normalized
                .split(/(?<=[.!?])\s+(?=[^\s])/)
                .map(s => s.replace(/^\s*\d+[\.\)\-:]\s+/, '').trim())
                .filter(Boolean);
            if (sentenceSplit.length > 1) {
                lines = sentenceSplit;
            }
        }
        return lines;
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

    // State'ler
    const [selectedTileId, setSelectedTileId] = useState<string | null>(null);
    const [selectedSlotId, setSelectedSlotId] = useState<string | null>(null);
    const [placements, setPlacements] = useState<{ [slotId: string]: WordTile | null }>({});
    const [showHints, setShowHints] = useState(false);
    const [wrongAttemptSlotId, setWrongAttemptSlotId] = useState<string | null>(null);
    const [shakingTileId, setShakingTileId] = useState<string | null>(null);
    const [batchMode, setBatchMode] = useState<boolean>(false);
    const [checkedResults, setCheckedResults] = useState<Record<string, boolean> | null>(null);

    const isSketchnote = presentationTheme === 'sketchnote';
    const isLightBoard = presentationTheme === 'clean-light' || presentationTheme === 'editorial-gold';
    const isLightMode = isSketchnote || isLightBoard;

    // Yeni adıma geçildiğinde sıfırla
    useEffect(() => {
        setPlacements({});
        setSelectedTileId(null);
        setSelectedSlotId(null);
        setWrongAttemptSlotId(null);
        setShakingTileId(null);
        setCheckedResults(null);
    }, [step]);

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
            case 0: return "text-sm sm:text-lg md:text-xl leading-[1.7]";
            case 1: return "text-base sm:text-xl md:text-2xl lg:text-[1.75rem] leading-[1.7]";
            case 2: return "text-lg sm:text-2xl md:text-3xl lg:text-4xl leading-[1.75]";
            case 3: return "text-xl sm:text-3xl md:text-4xl lg:text-[2.75rem] leading-[1.8]";
            default: return "text-base sm:text-xl md:text-2xl lg:text-[1.75rem] leading-[1.7]";
        }
    };

    const getPlacedWordTextClass = () => {
        switch (fontLevel) {
            case 0: return "text-sm sm:text-base md:text-lg px-3 py-1";
            case 1: return "text-base sm:text-xl md:text-2xl px-4 py-1.5 sm:px-5 sm:py-2";
            case 2: return "text-lg sm:text-2xl md:text-3xl px-5 py-2 sm:px-6 sm:py-2.5";
            case 3: return "text-xl sm:text-3xl md:text-4xl px-6 py-2.5 sm:px-7 sm:py-3";
            default: return "text-base sm:text-xl md:text-2xl px-4 py-1.5 sm:px-5 sm:py-2";
        }
    };

    const getAvailableTileClass = () => {
        switch (fontLevel) {
            case 0: return "px-4 py-2 sm:px-6 sm:py-3 text-base sm:text-lg";
            case 1: return "px-6 py-3 sm:px-8 sm:py-3.5 md:px-9 md:py-4 text-lg sm:text-xl md:text-2xl";
            case 2: return "px-7 py-3.5 sm:px-9 sm:py-4.5 md:px-11 md:py-5 text-xl sm:text-2xl md:text-3xl";
            case 3: return "px-8 py-4 sm:px-10 sm:py-5 md:px-12 md:py-6 text-2xl sm:text-3xl md:text-4xl";
            default: return "px-6 py-3 sm:px-8 sm:py-3.5 md:px-9 md:py-4 text-lg sm:text-xl md:text-2xl";
        }
    };

    // Numaralı satır satır cümle kartlarını render et
    const renderParagraphWithSlots = () => {
        return (
            <div className="w-full max-w-5xl mx-auto flex flex-col gap-2.5 sm:gap-3.5 my-auto">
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
                            initial={{ opacity: 0, y: 10 }}
                            animate={{ opacity: 1, y: 0 }}
                            transition={{ duration: 0.22, delay: Math.min(lineIdx * 0.04, 0.24) }}
                            className={cn(
                                "w-full rounded-2xl sm:rounded-3xl border-2 px-3.5 py-3 sm:px-5 sm:py-4 flex items-start sm:items-center gap-3 sm:gap-4 transition-all text-left shadow-sm",
                                isSketchnote
                                    ? rowSolved
                                        ? "bg-[#dcfce7] border-[#15803d] shadow-[4px_4px_0_#15803d]"
                                        : rowHasBatchError || rowHasWrongAttempt
                                            ? "bg-[#fee2e2] border-[#b91c1c] shadow-[4px_4px_0_#b91c1c]"
                                            : rowIsTargetSelected
                                                ? "bg-[#fef9c3] border-[#1e293b] shadow-[4px_4px_0_#1e293b] ring-2 ring-amber-400"
                                                : "bg-white border-[#1e293b] shadow-[4px_4px_0_#1e293b]"
                                    : isLightBoard
                                        ? rowSolved
                                            ? "bg-emerald-50/90 border-emerald-400 shadow-emerald-100"
                                            : rowHasBatchError || rowHasWrongAttempt
                                                ? "bg-rose-50/90 border-rose-400 shadow-rose-100"
                                                : rowIsTargetSelected
                                                    ? "bg-amber-50/80 border-amber-400 ring-2 ring-amber-300/60"
                                                    : "bg-slate-50/80 border-slate-200 hover:border-indigo-300 hover:bg-white"
                                        : rowSolved
                                            ? "bg-emerald-950/35 border-emerald-500/50 shadow-[0_0_20px_rgba(16,185,129,0.12)]"
                                            : rowHasBatchError || rowHasWrongAttempt
                                                ? "bg-rose-950/40 border-rose-500/50"
                                                : rowIsTargetSelected
                                                    ? "bg-amber-950/30 border-amber-400/60 ring-2 ring-amber-400/30"
                                                    : "bg-slate-800/70 border-white/10 hover:border-cyan-400/35 hover:bg-slate-800/90"
                            )}
                        >
                            {/* Sol Numara Rozeti */}
                            <div
                                className={cn(
                                    "w-9 h-9 sm:w-11 sm:h-11 rounded-xl sm:rounded-2xl flex items-center justify-center font-black text-base sm:text-xl shrink-0 tabular-nums transition-all mt-0.5 sm:mt-0 shadow-sm",
                                    rowSolved
                                        ? "bg-emerald-500 text-white shadow-emerald-500/30"
                                        : rowHasBatchError || rowHasWrongAttempt
                                            ? "bg-rose-500 text-white"
                                            : isSketchnote
                                                ? "bg-[#fde047] text-slate-900 border-2 border-[#1e293b]"
                                                : isLightBoard
                                                    ? "bg-gradient-to-br from-indigo-600 to-purple-600 text-white"
                                                    : "bg-gradient-to-br from-cyan-500/30 to-indigo-500/40 border border-cyan-400/40 text-cyan-200"
                                )}
                            >
                                {rowSolved ? <CheckCircle2 className="w-5 h-5 sm:w-6 sm:h-6" /> : lineIdx + 1}
                            </div>

                            {/* Sağ: Boşluklu Cümle ve İpucu */}
                            <div className="flex-1 min-w-0">
                                <div className={cn(
                                    "font-extrabold tracking-normal transition-all",
                                    isLightMode ? "text-slate-900" : "text-white drop-shadow-xs",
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
                                                            "rounded-xl sm:rounded-2xl font-black shadow-lg border-2 border-b-[4px] inline-flex items-center gap-1.5 max-w-full whitespace-normal break-words",
                                                            batchStatus === false
                                                                ? "bg-rose-100 text-rose-900 border-rose-500"
                                                                : batchStatus === true || !batchMode
                                                                    ? "bg-emerald-50 text-emerald-950 border-emerald-400"
                                                                    : isLightMode
                                                                        ? "bg-amber-50 text-slate-900 border-amber-400"
                                                                        : "bg-white text-slate-900 border-slate-300",
                                                            getPlacedWordTextClass()
                                                        )}
                                                    >
                                                        {batchStatus === false
                                                            ? <XCircle className="w-5 h-5 text-rose-600 shrink-0" />
                                                            : (batchStatus === true || !batchMode)
                                                                ? <CheckCircle2 className="w-5 h-5 text-emerald-600 shrink-0" />
                                                                : null}
                                                        <span>{placedTile.word}</span>
                                                    </motion.span>
                                                ) : (
                                                    <span
                                                        className={cn(
                                                            "inline-flex items-center justify-center min-w-[110px] sm:min-w-[150px] h-10 sm:h-12 px-3 sm:px-4 rounded-xl sm:rounded-2xl border-[2.5px] border-dashed font-black text-center transition-all",
                                                            isWrongAttempt && "border-red-500 bg-red-500/20 text-red-500 ring-4 ring-red-500 animate-shake",
                                                            !isWrongAttempt && isTargetSlot && "border-amber-500 bg-amber-400/20 text-amber-700 ring-4 ring-amber-400/40 scale-105",
                                                            !isWrongAttempt && !isTargetSlot && isTargetTileReady && (isLightMode ? "border-indigo-500 bg-indigo-50 text-indigo-700" : "border-cyan-400 bg-cyan-950/40 text-cyan-200"),
                                                            !isWrongAttempt && !isTargetSlot && !isTargetTileReady && (isLightMode ? "border-slate-400 bg-white text-slate-600 hover:border-indigo-400" : "border-slate-500 bg-slate-900/90 text-slate-300 hover:border-cyan-400/60")
                                                        )}
                                                    >
                                                        <span className="text-xs sm:text-sm md:text-base opacity-90 font-mono">
                                                            [{slotId}] Boşluk
                                                        </span>
                                                        {showHints && blankItem?.hint && (
                                                            <span
                                                                className="ml-1.5 text-sm text-amber-500 font-normal"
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
                                                className={cn(
                                                    "inline-flex items-center gap-1 px-2.5 py-0.5 rounded-lg text-xs sm:text-sm font-semibold border",
                                                    isLightMode
                                                        ? "bg-amber-50 border-amber-200 text-amber-900"
                                                        : "bg-amber-500/15 border-amber-400/30 text-amber-200"
                                                )}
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
                "relative flex flex-col w-full overflow-y-auto overflow-x-hidden sm:overflow-hidden select-none transition-all duration-300",
                isSketchnote
                    ? "bg-[#fffdf7] text-[#1e293b]"
                    : isLightBoard
                        ? "bg-slate-50 text-slate-900"
                        : "bg-[radial-gradient(ellipse_at_top,_var(--tw-gradient-stops))] from-slate-900 via-slate-950 to-black text-white",
                isFullscreen 
                    ? "fixed inset-0 z-[100] p-3 sm:p-6 w-full h-full" 
                    : cn(
                        "w-full h-full rounded-2xl md:rounded-3xl p-3 sm:p-5",
                        isSketchnote ? "border-[3px] border-[#1e293b] shadow-[6px_6px_0_#1e293b]" :
                        isLightBoard ? "border-2 border-indigo-200 shadow-xl" :
                        "border border-white/10 shadow-2xl"
                    )
            )}
        >
            <div className="relative z-10 flex flex-col w-full h-full gap-3 sm:gap-4 justify-between">
                
                {/* ══ 1. HUD / BAŞLIK KONTROL BARI ══ */}
                <div className={cn(
                    "p-3 sm:p-4 rounded-3xl border shadow-xl relative overflow-hidden shrink-0",
                    isSketchnote
                        ? "bg-white border-[2.5px] border-[#1e293b] shadow-[3px_3px_0_#1e293b] text-slate-900"
                        : isLightBoard
                            ? "bg-white border-2 border-indigo-200 text-slate-900"
                            : "bg-slate-900/75 backdrop-blur-md border-white/10 text-white"
                )}>
                    {/* Altta İlerleme Çizgisi */}
                    <div className={cn("absolute bottom-0 left-0 h-1.5 w-full", isLightMode ? "bg-slate-200" : "bg-slate-800")}>
                        <div 
                            className="h-full bg-gradient-to-r from-cyan-500 to-purple-500 transition-all duration-700" 
                            style={{ width: `${progressPercentage}%` }} 
                        />
                    </div>

                    <div className="flex flex-wrap justify-between items-center gap-2">
                        {/* Sol: İkon & Oyun Adı */}
                        <div className="flex items-center gap-2 sm:gap-3 overflow-hidden">
                            <div className={cn(
                                "p-2 sm:p-2.5 rounded-2xl shrink-0 border",
                                isLightMode ? "bg-indigo-50 border-indigo-200" : "bg-cyan-500/20 border-cyan-500/30"
                            )}>
                                <Sparkles className={cn("h-5 w-5 sm:h-6 sm:w-6", isLightMode ? "text-indigo-600" : "text-cyan-400")} />
                            </div>
                            <div className="min-w-0">
                                <h1 className={cn("text-base sm:text-xl md:text-2xl font-black truncate", isLightMode ? "text-slate-900" : "text-white")}>
                                    {step.title || 'Boşluk Doldurma'}
                                </h1>
                                <p className={cn("text-xs md:text-sm hidden sm:block truncate", isLightMode ? "text-slate-600" : "text-slate-400")}>
                                    {batchMode
                                        ? 'Önce tüm kelimeleri yerleştirin, sonra Kontrol Et ile sınıfça doğrulayın.'
                                        : 'Kelimeye tıkla, doğru boşluğa yerleşsin! Yanlış kelime oturmaz.'}
                                </p>
                            </div>
                        </div>

                        {/* Sağ: Toplu Mod, Kontrol Et, İpuçları, Çözüm, Sayaç ve Tam Ekran Butonları */}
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
                                        ? "bg-amber-400 text-slate-950 border-amber-500 hover:bg-amber-300"
                                        : isLightMode
                                            ? "bg-slate-100 text-slate-800 border-slate-300 hover:bg-slate-200"
                                            : "bg-white/10 text-slate-200 border-white/15 hover:bg-white/20"
                                )}
                                title="Anlık kontrol yerine önce tüm boşlukları doldurup sonra kontrol edin"
                            >
                                {batchMode ? "📝 Toplu Mod Açık" : "⚡ Anlık Mod"}
                            </Button>

                            {batchMode && filledCount > 0 && !isCompleted && (
                                <Button
                                    type="button"
                                    size="sm"
                                    onClick={handleCheckBatch}
                                    className="rounded-xl text-xs font-black h-9 px-3 bg-emerald-500 hover:bg-emerald-400 text-white shadow cursor-pointer"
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
                                        ? "bg-amber-400/25 border-amber-400 text-amber-700"
                                        : isLightMode
                                            ? "bg-slate-100 text-slate-700 border-slate-300 hover:bg-slate-200"
                                            : "text-amber-300 hover:text-white hover:bg-white/10 border-amber-500/30"
                                )}
                                title="İpuçlarını Göster"
                            >
                                <Lightbulb className="w-4 h-4 text-amber-500" />
                                <span className="hidden md:inline">{showHints ? 'İpuçları Açık' : 'İpucu'}</span>
                            </Button>

                            {/* Çözümü Göster (Öğretmen) */}
                            {isTeacher && (
                                <Button
                                    type="button"
                                    size="sm"
                                    variant="ghost"
                                    onClick={handleRevealSolution}
                                    className={cn(
                                        "rounded-xl text-xs sm:text-sm font-bold gap-1 h-9 px-2.5 sm:px-3 border cursor-pointer",
                                        isLightMode
                                            ? "bg-indigo-50 text-indigo-800 border-indigo-200 hover:bg-indigo-100"
                                            : "text-cyan-300 hover:text-white hover:bg-white/10 border-cyan-500/30"
                                    )}
                                    title="Öğretmen Modu: Tüm boşlukları doldur"
                                >
                                    <Eye className="w-4 h-4" />
                                    <span className="hidden md:inline">Çözüm</span>
                                </Button>
                            )}

                            {/* Sıfırla */}
                            <Button
                                type="button"
                                size="sm"
                                variant="ghost"
                                onClick={handleReset}
                                className={cn(
                                    "rounded-xl text-xs sm:text-sm font-bold gap-1 h-9 px-2.5 sm:px-3 border cursor-pointer",
                                    isLightMode
                                        ? "bg-slate-100 text-slate-800 border-slate-300 hover:bg-slate-200"
                                        : "text-slate-300 hover:text-white hover:bg-white/10 border-white/10"
                                )}
                                title="Yeniden Başlat"
                            >
                                <RotateCcw className="w-4 h-4" />
                                <span className="hidden md:inline">Sıfırla</span>
                            </Button>

                            {/* Canlı Font Ölçekleyici (A- / A+) */}
                            <div className={cn(
                                "flex items-center px-2 py-1 rounded-xl border gap-1",
                                isLightMode ? "bg-slate-100 border-slate-300" : "bg-slate-950/80 border-white/10"
                            )}>
                                <Button
                                    type="button"
                                    size="sm"
                                    variant="ghost"
                                    onClick={() => setFontLevel(prev => Math.max(0, prev - 1))}
                                    disabled={fontLevel <= 0}
                                    className={cn("h-7 w-7 p-0 font-black disabled:opacity-30", isLightMode ? "text-slate-800 hover:bg-slate-200" : "text-slate-300 hover:text-white hover:bg-white/10")}
                                    title="Yazıyı Küçült (A-)"
                                >
                                    A-
                                </Button>
                                <span className={cn("text-[11px] font-mono font-bold min-w-[20px] text-center select-none", isLightMode ? "text-amber-700" : "text-amber-300")}>
                                    {fontLevel === 0 ? 'N' : fontLevel === 1 ? 'L' : fontLevel === 2 ? 'XL' : 'XXL'}
                                </span>
                                <Button
                                    type="button"
                                    size="sm"
                                    variant="ghost"
                                    onClick={() => setFontLevel(prev => Math.min(3, prev + 1))}
                                    disabled={fontLevel >= 3}
                                    className={cn("h-7 w-7 p-0 font-black disabled:opacity-30", isLightMode ? "text-amber-700 hover:bg-slate-200" : "text-amber-400 hover:text-white hover:bg-white/10")}
                                    title="Yazıyı Büyüt (A+)"
                                >
                                    A+
                                </Button>
                            </div>

                            {/* Kupa & Sayaç Rozeti */}
                            <div className={cn(
                                "flex items-center gap-1.5 px-3 py-1.5 rounded-xl border",
                                isLightMode ? "bg-amber-50 border-amber-300 text-amber-900" : "bg-slate-950/60 border-yellow-500/30 text-yellow-400"
                            )}>
                                <Trophy className="h-4 w-4 sm:h-5 sm:w-5" />
                                <span className="font-black text-sm sm:text-base tabular-nums">
                                    {filledCount}/{totalBlanks}
                                </span>
                            </div>

                            {/* Tam Ekran Butonu */}
                            <Button
                                type="button"
                                size="sm"
                                variant="default"
                                onClick={toggleFullscreen}
                                className="bg-gradient-to-r from-emerald-600 to-teal-600 hover:from-emerald-500 hover:to-teal-500 text-white font-black rounded-xl h-9 px-3 sm:px-4 gap-1.5 text-xs sm:text-sm shadow-lg shadow-emerald-900/30 cursor-pointer"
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

                {/* ══ 2. OYUN ALANI: NUMARALI SATIR SATIR BOŞLUKLU CÜMLELER ══ */}
                <div className={cn(
                    "flex-1 min-h-[160px] rounded-3xl border-4 border-dashed transition-all duration-500 p-3.5 sm:p-6 md:p-7 flex flex-col items-center justify-start shadow-inner overflow-y-auto scrollbar-thin",
                    isCompleted 
                        ? (isLightMode ? "border-emerald-500 bg-emerald-50" : "border-green-500/50 bg-green-950/20 shadow-[0_0_50px_rgba(34,197,94,0.15)]")
                        : (isLightMode ? "bg-white border-indigo-200" : "bg-slate-900/50 border-slate-700 hover:border-cyan-500/30")
                )}>
                    {renderParagraphWithSlots()}

                    {/* Tebrik Kartı */}
                    {isCompleted && (
                        <motion.div 
                            initial={{ scale: 0.9, opacity: 0 }}
                            animate={{ scale: 1, opacity: 1 }}
                            className={cn(
                                "mt-6 border p-4 sm:p-6 rounded-2xl shadow-2xl flex items-center gap-4 sm:gap-6",
                                isLightMode ? "bg-white border-emerald-400 text-slate-900" : "bg-slate-900/90 border-green-500/40 text-white"
                            )}
                        >
                            <div className="bg-green-500/20 p-2.5 rounded-full shrink-0">
                                <CheckCircle2 className="h-8 w-8 sm:h-10 sm:w-10 text-green-500" />
                            </div>
                            <div className="text-left">
                                <p className="text-xl sm:text-2xl font-black text-emerald-600">Harika Başardın!</p>
                                <p className={cn("text-xs sm:text-sm font-bold", isLightMode ? "text-slate-600" : "text-slate-300")}>Metindeki tüm boşluklar doğru kelimelerle tamamlandı.</p>
                            </div>
                        </motion.div>
                    )}
                </div>

                {/* ══ 3. KELİME KARTLARI DESTESİ ══ */}
                <div className={cn(
                    "shrink-0 rounded-3xl border p-3 sm:p-5 shadow-2xl flex flex-col gap-3",
                    isSketchnote
                        ? "bg-white border-[2.5px] border-[#1e293b] shadow-[3px_3px_0_#1e293b]"
                        : isLightBoard
                            ? "bg-white border-2 border-indigo-200"
                            : "bg-slate-900/80 backdrop-blur-md border-white/10"
                )}>
                    <div className="flex items-center justify-between px-2">
                        <span className={cn("text-xs sm:text-sm font-black flex items-center gap-2", isLightMode ? "text-slate-900" : "text-white")}>
                            <span>🔤</span>
                            {availableTiles.length > 0 
                                ? `Kullanılabilir Kelimeler (${availableTiles.length})` 
                                : '🎉 Tüm kelimeler yerleştirildi!'}
                        </span>
                        {wrongAttemptSlotId ? (
                            <span className="text-xs sm:text-sm font-black text-red-500 animate-shake flex items-center gap-1">
                                <XCircle className="w-4 h-4" /> Yanlış Kelime! O boşluğa uymaz.
                            </span>
                        ) : selectedTileId ? (
                            <span className={cn("text-xs sm:text-sm font-black", isLightMode ? "text-indigo-700" : "text-cyan-300")}>
                                👉 Şimdi kelimenin gideceği [?] boşluğuna dokun!
                            </span>
                        ) : (
                            <span className={cn("text-[11px] sm:text-xs font-bold hidden sm:inline", isLightMode ? "text-slate-500" : "text-slate-400")}>
                                👆 Önce kelimeye tıkla, sonra yukarıdaki boşluğa dokun.
                            </span>
                        )}
                    </div>

                    {/* WordButton Butonları Izgarası */}
                    <div className="flex flex-wrap items-center justify-center gap-3 sm:gap-4 max-h-[160px] sm:max-h-[190px] overflow-y-auto p-1 scrollbar-thin scrollbar-thumb-white/20">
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
                                            "relative group rounded-2xl font-black transition-all duration-200 border-b-[6px] sm:border-b-[8px] active:border-b-0 active:translate-y-2 outline-none select-none touch-manipulation cursor-pointer shadow-xl",
                                            getAvailableTileClass(),
                                            isShaking && "animate-shake bg-red-500 border-red-700 !text-white",
                                            !isShaking && tile.colorClass,
                                            isSelected && !isShaking && "ring-4 ring-amber-400 -translate-y-1 scale-105"
                                        )}
                                    >
                                        <span className="relative z-10 drop-shadow-md">{tile.word}</span>
                                        <div className="absolute inset-0 rounded-2xl bg-white/20 opacity-0 group-hover:opacity-100 transition-opacity" />
                                    </button>
                                );
                            })}
                        </AnimatePresence>
                    </div>
                </div>

            </div>
        </div>
    );
}
