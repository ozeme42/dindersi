'use client';

import { useState, useEffect, useCallback, Suspense, useRef } from 'react';
import { useSearchParams, useRouter } from 'next/navigation';
import { getKelimeAviAction, submitKelimeAviScoreAction } from '../actions';
import { Button } from '@/components/ui/button';
import { Loader2, Search, Trophy, XOctagon, ChevronDown, ChevronUp, Settings2, Plus, Minus, Type, Scan, GripHorizontal, MousePointerClick, CheckCircle, RotateCcw, Home, ArrowLeft } from 'lucide-react';
import { cn } from '@/lib/utils';
import { useAuth } from '@/context/auth-context';
import { useToast } from '@/hooks/use-toast';
import { GameEndScreen } from '@/components/game-end-screen';
import { playSound } from '@/lib/audio-service';
import { GENERIC_TURKISH_WORDS } from '@/lib/generic-words';
import { FullscreenToggle } from '@/components/fullscreen-toggle';
import { db } from '@/lib/firebase';
import { collection, serverTimestamp, writeBatch, doc, increment } from 'firebase/firestore';
import { WordwallShell, useWordwall } from '@/components/wordwall/wordwall-shell';
import { getGameBackUrl } from '@/lib/game-navigation';
import confetti from 'canvas-confetti';

// --- OYUN MANTIĞI ---
const DIRECTIONS = [{ x: 1, y: 0 }, { x: 0, y: 1 }, { x: 1, y: 1 }, { x: -1, y: 1 }];

const generateGridWithSize = (words: string[], size: number) => {
    let grid = Array(size).fill(null).map(() => Array(size).fill(''));
    let placedWords = new Set<string>();

    // Önce uzun kelimeleri yerleştir (yerleşme başarısını maksimize eder)
    const sortedWords = [...words].sort((a, b) => b.length - a.length);

    for (const word of sortedWords) {
        if (word.length > size) continue;
        let placed = false;
        let attempts = 0;
        while (!placed && attempts < 150) {
            const direction = DIRECTIONS[Math.floor(Math.random() * DIRECTIONS.length)];
            const row = Math.floor(Math.random() * size);
            const col = Math.floor(Math.random() * size);

            let canPlace = true;
            for (let i = 0; i < word.length; i++) {
                const newRow = row + i * direction.y;
                const newCol = col + i * direction.x;
                if (newRow < 0 || newRow >= size || newCol < 0 || newCol >= size ||
                    (grid[newRow][newCol] !== '' && grid[newRow][newCol] !== word[i])) {
                    canPlace = false;
                    break;
                }
            }

            if (canPlace) {
                for (let i = 0; i < word.length; i++) {
                    const newRow = row + i * direction.y;
                    const newCol = col + i * direction.x;
                    grid[newRow][newCol] = word[i];
                }
                placed = true;
                placedWords.add(word);
            }
            attempts++;
        }
    }

    for (let r = 0; r < size; r++) {
        for (let c = 0; c < size; c++) {
            if (grid[r][c] === '') {
                 grid[r][c] = GENERIC_TURKISH_WORDS[Math.floor(Math.random() * GENERIC_TURKISH_WORDS.length)].charAt(0).toLocaleUpperCase('tr-TR');
            }
        }
    }
    return { grid, placedWords: Array.from(placedWords) };
};

// Akıllı Tahta & Ekran Boyutuna Uyumlu Dinamik Izgara Üretici
const generateAdaptiveGrid = (words: string[]) => {
    if (!words || words.length === 0) {
        return generateGridWithSize([], 12);
    }
    const maxWordLen = words.reduce((max, w) => Math.max(max, w.length), 0);
    // En uzun kelimeden en az 1 fazla olsun, 10 ile 14 arası başlasın
    let targetSize = Math.min(14, Math.max(10, maxWordLen + 1));
    
    let result = generateGridWithSize(words, targetSize);
    
    // Eğer tüm kelimeler sığmadıysa ve boyut 14'e ulaşmadıysa boyutu büyüt
    while (result.placedWords.length < Math.min(words.length, 10) && targetSize < 14) {
        targetSize++;
        result = generateGridWithSize(words, targetSize);
    }
    return result;
};

type Cell = { r: number, c: number };

// --- BİLEŞENLER ---

const WordList = ({ 
    words, 
    foundWords, 
    fontSize, 
    setFontSize, 
    gridScale, 
    setGridScale 
}: { 
    words: string[], 
    foundWords: Set<string>, 
    fontSize: number,
    setFontSize: (updater: number | ((prev: number) => number)) => void,
    gridScale: number,
    setGridScale: (updater: number | ((prev: number) => number)) => void
}) => {
    const { theme } = useWordwall();
    const [isOpen, setIsOpen] = useState(false);

    const firstColumnWords = words.slice(0, 10);
    const secondColumnWords = words.length > 10 ? words.slice(10) : [];
    const hasSecondColumn = secondColumnWords.length > 0;
    const isDense = words.length >= 8;

    // Font büyütme tuşuna göre ölçeklenir; kelimeler kesilmez
    const dynamicStyle = {
        fontSize: isDense
            ? `clamp(0.95rem, calc(${fontSize} * 1.0rem), 2.8rem)`
            : `clamp(1.05rem, calc(${fontSize} * 1.1rem), 2.8rem)`,
        lineHeight: '1.25',
        wordBreak: 'break-word' as const,
        overflowWrap: 'break-word' as const,
    };

    const renderWordPill = (word: string) => {
        const isFound = foundWords.has(word);
        return (
            <div 
                key={word} 
                style={dynamicStyle}
                title={word.toLocaleUpperCase('tr-TR')}
                className={cn(
                    "transition-all duration-300 font-black rounded-lg xl:rounded-xl border flex items-center gap-1.5 justify-between uppercase tracking-tight shadow-sm select-none min-w-0 w-full",
                    isDense ? "px-2 py-1.5" : "px-2.5 py-2",
                    isFound 
                        ? "bg-emerald-500/25 border-emerald-500/50 text-emerald-400 line-through opacity-75 shadow-inner" 
                        : cn(theme.themePillIdle, "hover:scale-[1.02] border-white/20")
                )}
            >
                <span className="break-words leading-tight flex-1 min-w-0">{word.toLocaleUpperCase('tr-TR')}</span>
                {isFound && (
                    <span className="bg-emerald-500 text-white rounded-full w-4 h-4 xl:w-5 xl:h-5 flex items-center justify-center text-[10px] xl:text-xs font-black flex-shrink-0 shadow-xs">
                        ✓
                    </span>
                )}
            </div>
        );
    };

    const DesktopView = (
        <div className={cn(
            "hidden lg:flex flex-shrink-0 border-2 backdrop-blur-md rounded-2xl h-full max-h-full min-h-0 overflow-hidden flex-col transition-all duration-300 shadow-2xl",
            theme.cardBg,
            theme.cardBorder,
            theme.cardShadow,
            hasSecondColumn ? "w-[305px] xl:w-[370px] 2xl:w-[420px]" : "w-[235px] xl:w-[270px] 2xl:w-[300px]"
        )}>
            <h3 className={cn("font-black text-sm xl:text-base px-3 py-2 xl:px-3.5 xl:py-2.5 flex items-center justify-between border-b flex-shrink-0", theme.subPanelBg, theme.cardDivider, theme.accentText)}>
                <span className="flex items-center gap-1.5">
                    <Search className="h-4 w-4 xl:h-5 xl:w-5"/> Kelimeler
                </span>
                <span className="bg-emerald-500/20 text-emerald-400 border border-emerald-500/40 px-2 py-0.5 rounded-full text-xs font-black">
                    {foundWords.size} / {words.length}
                </span>
            </h3>
            
            <div className="flex-1 min-h-0 overflow-y-auto p-2 xl:p-2.5 custom-scrollbar">
                <div className={cn("grid gap-1.5 xl:gap-2 items-start", hasSecondColumn ? "grid-cols-2" : "grid-cols-1")}>
                    <div className="flex flex-col gap-1.5 min-w-0">
                        {firstColumnWords.map(renderWordPill)}
                    </div>
                    {hasSecondColumn && (
                        <div className="flex flex-col gap-1.5 min-w-0">
                            {secondColumnWords.map(renderWordPill)}
                        </div>
                    )}
                </div>
            </div>

            {/* ALT KISIM: KELİMELERİN ALTINDA BÜYÜTME & ÖLÇEK ARAÇLARI */}
            <div className={cn("p-2 xl:p-2.5 border-t flex-shrink-0 space-y-1.5 select-none", theme.subPanelBg, theme.cardDivider)}>
                <div className={cn("flex items-center gap-1.5 text-[11px] font-black leading-tight", theme.subText)}>
                    <MousePointerClick className="h-3.5 w-3.5 flex-shrink-0 text-amber-400" />
                    <span>İlk ve son harfe dokunarak seçin.</span>
                </div>

                <div className="flex flex-wrap items-center justify-between gap-1 pt-1 border-t border-white/10">
                    {/* Yazı Boyutu (A- / A+) */}
                    <div className="flex items-center gap-0.5 bg-black/25 rounded-lg px-1.5 py-0.5 border border-white/10 shadow-xs">
                        <span className="text-[10px] font-black opacity-80 mr-0.5">Yazı:</span>
                        <button
                            type="button"
                            onClick={() => setFontSize((s: number) => Math.max(0.7, s - 0.1))}
                            className="w-6 h-6 rounded hover:bg-white/20 active:scale-95 flex items-center justify-center font-black text-[11px] cursor-pointer transition-all"
                            title="Yazıyı Küçült"
                        >
                            A-
                        </button>
                        <span className="text-[11px] font-black min-w-7 text-center text-amber-300">
                            %{Math.round(fontSize * 100)}
                        </span>
                        <button
                            type="button"
                            onClick={() => setFontSize((s: number) => Math.min(2.5, s + 0.1))}
                            className="w-6 h-6 rounded hover:bg-white/20 active:scale-95 flex items-center justify-center font-black text-[11px] cursor-pointer transition-all"
                            title="Yazıyı Büyüt"
                        >
                            A+
                        </button>
                    </div>

                    {/* Izgara Ölçeği (- / +) */}
                    <div className="flex items-center gap-0.5 bg-black/25 rounded-lg px-1.5 py-0.5 border border-white/10 shadow-xs">
                        <span className="text-[10px] font-black opacity-80 mr-0.5">Izgara:</span>
                        <button
                            type="button"
                            onClick={() => setGridScale((s: number) => Math.max(0.7, s - 0.1))}
                            className="w-6 h-6 rounded hover:bg-white/20 active:scale-95 flex items-center justify-center font-black text-[11px] cursor-pointer transition-all"
                            title="Izgarayı Küçült"
                        >
                            <Minus className="h-3 w-3" />
                        </button>
                        <span className="text-[11px] font-black min-w-7 text-center text-sky-300">
                            %{Math.round(gridScale * 100)}
                        </span>
                        <button
                            type="button"
                            onClick={() => setGridScale((s: number) => Math.min(1.5, s + 0.1))}
                            className="w-6 h-6 rounded hover:bg-white/20 active:scale-95 flex items-center justify-center font-black text-[11px] cursor-pointer transition-all"
                            title="Izgarayı Büyüt"
                        >
                            <Plus className="h-3 w-3" />
                        </button>
                    </div>

                    {/* Sıfırla Butonu */}
                    <button
                        type="button"
                        onClick={() => { setFontSize(1.25); setGridScale(1.0); }}
                        className="w-7 h-7 rounded-lg bg-black/25 hover:bg-white/20 active:scale-95 border border-white/10 flex items-center justify-center opacity-80 hover:opacity-100 cursor-pointer transition-all"
                        title="Varsayılan Boyutlara Dön"
                    >
                        <RotateCcw className="h-3.5 w-3.5" />
                    </button>
                </div>
            </div>
        </div>
    );

    const MobileView = (
        <div className="lg:hidden relative w-full flex-shrink-0 z-20 px-2 mt-1 space-y-1">
            <button 
                type="button"
                onClick={() => setIsOpen(!isOpen)}
                className={cn("w-full border-2 shadow-md rounded-xl p-2.5 sm:p-3 flex items-center justify-between font-black text-sm sm:text-base cursor-pointer", theme.themePillIdle)}
            >
                <div className="flex items-center gap-2">
                    <Search className="h-5 w-5"/>
                    <span>Kelimeler ({foundWords.size}/{words.length})</span>
                </div>
                {isOpen ? <ChevronUp className="h-5 w-5"/> : <ChevronDown className="h-5 w-5"/>}
            </button>

            {/* Mobilde Kelimelerin Altındaki Hızlı Boyutlandırma */}
            <div className={cn("flex items-center justify-between gap-1.5 p-1.5 px-2.5 rounded-xl border shadow-xs select-none", theme.subPanelBg, theme.cardBorder)}>
                <div className="flex items-center gap-1">
                    <span className="text-[10px] font-black opacity-80 mr-0.5">Yazı:</span>
                    <button
                        type="button"
                        onClick={() => setFontSize((s: number) => Math.max(0.7, s - 0.1))}
                        className="w-6 h-6 rounded-lg bg-black/20 hover:bg-white/15 active:scale-95 font-black text-xs flex items-center justify-center"
                    >
                        A-
                    </button>
                    <span className="text-xs font-black min-w-7 text-center text-amber-300">
                        %{Math.round(fontSize * 100)}
                    </span>
                    <button
                        type="button"
                        onClick={() => setFontSize((s: number) => Math.min(2.5, s + 0.1))}
                        className="w-6 h-6 rounded-lg bg-black/20 hover:bg-white/15 active:scale-95 font-black text-xs flex items-center justify-center"
                    >
                        A+
                    </button>
                </div>

                <div className="flex items-center gap-1">
                    <span className="text-[10px] font-black opacity-80 mr-0.5">Izgara:</span>
                    <button
                        type="button"
                        onClick={() => setGridScale((s: number) => Math.max(0.7, s - 0.1))}
                        className="w-6 h-6 rounded-lg bg-black/20 hover:bg-white/15 active:scale-95 font-black text-xs flex items-center justify-center"
                    >
                        <Minus className="h-3 w-3" />
                    </button>
                    <span className="text-xs font-black min-w-7 text-center text-sky-300">
                        %{Math.round(gridScale * 100)}
                    </span>
                    <button
                        type="button"
                        onClick={() => setGridScale((s: number) => Math.min(1.5, s + 0.1))}
                        className="w-6 h-6 rounded-lg bg-black/20 hover:bg-white/15 active:scale-95 font-black text-xs flex items-center justify-center"
                    >
                        <Plus className="h-3 w-3" />
                    </button>
                </div>

                <button
                    type="button"
                    onClick={() => { setFontSize(1.25); setGridScale(1.0); }}
                    className="w-6 h-6 rounded-lg bg-black/20 hover:bg-white/15 active:scale-95 flex items-center justify-center opacity-80"
                    title="Sıfırla"
                >
                    <RotateCcw className="h-3 w-3" />
                </button>
            </div>
            
            {isOpen && (
                <div className={cn("absolute top-12 left-2 right-2 border-2 shadow-2xl p-3 animate-in slide-in-from-top-2 z-50 rounded-2xl max-h-[55dvh] flex flex-col overflow-hidden backdrop-blur-xl", theme.cardBg, theme.cardBorder, theme.cardShadow)}>
                    <div className="min-h-0 flex-1 overflow-y-auto custom-scrollbar pr-0.5 pb-1">
                        <div className="grid grid-cols-2 gap-2 auto-rows-max">
                            {words.map(word => {
                                const isFound = foundWords.has(word);
                                return (
                                    <div 
                                        key={word} 
                                        style={{ fontSize: `clamp(0.95rem, calc(${fontSize} * 1.0rem), 2.8rem)` }}
                                        className={cn(
                                            "transition-all duration-300 font-black px-2 py-2.5 min-h-[40px] flex items-center justify-center rounded-xl border-2 text-center truncate uppercase shadow-xs",
                                            isFound 
                                                ? "bg-emerald-500/25 border-emerald-500/50 text-emerald-400 line-through opacity-75" 
                                                : theme.themePillIdle
                                        )}
                                    >
                                        <span className="truncate w-full">{word.toLocaleUpperCase('tr-TR')}</span>
                                    </div>
                                );
                            })}
                        </div>
                    </div>
                </div>
            )}
        </div>
    );

    return <>{DesktopView}{MobileView}</>;
};

const Grid = ({ grid, onSelectCell, selection, foundPaths, fontSize, gridScale }: any) => {
    const { theme } = useWordwall();
    const gridSize = grid.length || 14;
    const stageRef = useRef<HTMLDivElement>(null);
    const [stageSize, setStageSize] = useState<{ width: number; height: number } | null>(null);

    useEffect(() => {
        const el = stageRef.current;
        if (!el) return;

        const updateSize = () => {
            const w = el.clientWidth;
            const h = el.clientHeight;
            if (w > 0 && h > 0) {
                setStageSize(prev => (prev && prev.width === w && prev.height === h) ? prev : { width: w, height: h });
            }
        };

        updateSize();
        const observer = new ResizeObserver(updateSize);
        observer.observe(el);
        return () => observer.disconnect();
    }, []);

    const maxSquare = stageSize
        ? Math.max(160, Math.floor(Math.min(stageSize.width - 8, stageSize.height - 8)))
        : null;
    const squarePx = maxSquare !== null
        ? Math.min(maxSquare, Math.max(140, Math.floor(maxSquare * 0.96 * gridScale)))
        : null;
    const cellGapPx = squarePx && (squarePx / gridSize < 26 || gridScale > 1.1) ? 2 : (gridSize >= 13 ? 3 : 4);
    const estimatedCellPx = squarePx
        ? Math.max(14, (squarePx - 14 - (gridSize - 1) * cellGapPx) / gridSize)
        : 32;
    const dynamicCellFontPx = Math.max(
        10,
        Math.min(
            estimatedCellPx * 0.72,
            estimatedCellPx * 0.56 * (fontSize / 1.25) * (gridScale > 1 ? Math.min(1.12, gridScale) : 1)
        )
    );

    return (
        <div ref={stageRef} className="flex items-center justify-center w-full h-full min-w-0 min-h-0 overflow-hidden p-1 relative select-none">
            <div 
                className={cn(
                    "relative border-2 rounded-2xl lg:rounded-3xl shadow-2xl overflow-hidden p-1 sm:p-2 transition-all duration-150 ease-out backdrop-blur-xl flex items-center justify-center",
                    !squarePx && "aspect-square w-full max-w-[min(92vw,54dvh)] lg:max-w-[min(60vw,74dvh)] max-h-full",
                    theme.cardBg,
                    theme.cardBorder,
                    theme.cardShadow
                )}
                style={squarePx ? { width: `${squarePx}px`, height: `${squarePx}px` } : { aspectRatio: '1 / 1' }}
            >
                <div 
                    className="grid h-full w-full select-none" 
                    style={{ 
                        gap: `${cellGapPx}px`,
                        gridTemplateColumns: `repeat(${gridSize}, minmax(0, 1fr))`, 
                        gridTemplateRows: `repeat(${gridSize}, minmax(0, 1fr))` 
                    }}
                >
                    {grid.flat().map((letter: string, i: number) => {
                        const r = Math.floor(i / gridSize);
                        const c = i % gridSize;
                        const isSelected = selection.some((cell:any) => cell.r === r && cell.c === c);
                        const isFound = foundPaths.some((path:any) => path.some((cell:any) => cell.r === r && cell.c === c));
                        const pathColors = [
                            "bg-teal-600 border-teal-400 shadow-teal-700/50", 
                            "bg-rose-600 border-rose-400 shadow-rose-700/50", 
                            "bg-indigo-600 border-indigo-400 shadow-indigo-700/50", 
                            "bg-amber-600 border-amber-400 shadow-amber-700/50", 
                            "bg-emerald-600 border-emerald-400 shadow-emerald-700/50", 
                            "bg-purple-600 border-purple-400 shadow-purple-700/50"
                        ];
                        let foundColorClass = "";
                        if (isFound) {
                            const foundPathIndex = foundPaths.findIndex((path:any) => path.some((cell:any) => cell.r === r && cell.c === c));
                            foundColorClass = pathColors[foundPathIndex % pathColors.length];
                        }
                        return (
                            <button 
                                key={`${r}-${c}`} 
                                type="button"
                                onClick={() => onSelectCell({ r, c })} 
                                className={cn(
                                    "flex items-center justify-center rounded-md sm:rounded-lg font-black transition-all duration-150 touch-manipulation active:scale-90 border cursor-pointer shadow-xs min-w-0 min-h-0",
                                    isSelected 
                                        ? "bg-amber-400 text-slate-950 border-amber-300 scale-105 z-10 shadow-lg ring-2 sm:ring-4 ring-yellow-300 animate-pulse font-black" 
                                        : isFound 
                                            ? cn(foundColorClass, "text-white scale-100 border-white/30 shadow-md font-black") 
                                            : cn(theme.themePillIdle, "hover:scale-105 active:scale-95 hover:brightness-110")
                                )} 
                                style={{ 
                                    fontSize: squarePx
                                        ? `${dynamicCellFontPx.toFixed(1)}px`
                                        : `calc(${fontSize} * clamp(0.72rem, ${gridSize <= 11 ? '3.8vmin' : '2.8vmin'}, 2.8rem))`
                                }}
                            >
                                <span className="leading-none drop-shadow-xs">{letter}</span>
                            </button>
                        );
                    })}
                </div>
            </div>
        </div>
    );
};

function WordSearchGame() {
    const { user } = useAuth();
    const { toast } = useToast();
    const searchParams = useSearchParams();
    const router = useRouter();
    const mainContentRef = useRef<HTMLDivElement>(null);
    const [gameState, setGameState] = useState<'loading' | 'playing' | 'finished' | 'error'>('loading');
    const [grid, setGrid] = useState<string[][]>([]);
    const [wordsToFind, setWordsToFind] = useState<string[]>([]);
    const [error, setError] = useState<string | null>(null);
    const [selection, setSelection] = useState<Cell[]>([]);
    const [foundWords, setFoundWords] = useState<Set<string>>(new Set());
    const [foundPaths, setFoundPaths] = useState<Cell[][]>([]);
    const [score, setScore] = useState(0);
    const [isSaving, setIsSaving] = useState(false);
    const [isScoreSaved, setIsScoreSaved] = useState(false);

    // Akıllı tahta için varsayılan büyük font (%125) ve kalıcı localStorage hafızası
    const [fontSize, setFontSizeState] = useState<number>(() => {
        if (typeof window !== 'undefined') {
            const saved = localStorage.getItem('kelime_avi_font_size');
            if (saved) {
                const parsed = parseFloat(saved);
                if (!isNaN(parsed) && parsed >= 0.7 && parsed <= 2.5) return parsed;
            }
        }
        return 1.25; // Akıllı tahta için varsayılan büyük font (%125)
    }); 

    const [gridScale, setGridScaleState] = useState<number>(() => {
        if (typeof window !== 'undefined') {
            const saved = localStorage.getItem('kelime_avi_grid_scale');
            if (saved) {
                const parsed = parseFloat(saved);
                if (!isNaN(parsed) && parsed >= 0.7 && parsed <= 1.5) return parsed;
            }
        }
        return 1.0;
    });

    const setFontSize = useCallback((updater: number | ((prev: number) => number)) => {
        setFontSizeState(prev => {
            const val = typeof updater === 'function' ? updater(prev) : updater;
            const clamped = Math.max(0.7, Math.min(2.5, Number(val.toFixed(2))));
            try { localStorage.setItem('kelime_avi_font_size', String(clamped)); } catch (e) {}
            return clamped;
        });
    }, []);

    const setGridScale = useCallback((updater: number | ((prev: number) => number)) => {
        setGridScaleState(prev => {
            const val = typeof updater === 'function' ? updater(prev) : updater;
            const clamped = Math.max(0.7, Math.min(1.5, Number(val.toFixed(2))));
            try { localStorage.setItem('kelime_avi_grid_scale', String(clamped)); } catch (e) {}
            return clamped;
        });
    }, []);

    const mode = searchParams.get('mode');
    const topicId = searchParams.get('topicId');
    const isMission = mode === 'mission';

    const gameContext = `Kelime Avı - ${searchParams.get('courseName')} > ${searchParams.get('topicName')}`;
    const backUrl = getGameBackUrl({ user, searchParams, defaultBackUrl: '/oyunlar/kelime-avi' });

    const fetchGameData = useCallback(async () => {
        setGameState('loading');
        const params = {
            courseId: searchParams.get('courseId') || undefined,
            unitId: searchParams.get('unitId') || undefined,
            topicId: searchParams.get('topicId') || undefined,
        };
        const result = await getKelimeAviAction(params);
        if (result.error || !result.concepts) {
            setError(result.error || "Kelime bulunamadı.");
            setGameState('error');
        } else {
            const { grid: newGrid, placedWords } = generateAdaptiveGrid(result.concepts);
            setGrid(newGrid);
            setWordsToFind(placedWords.sort());
            setGameState('playing');
        }
    }, [searchParams]);

    useEffect(() => { fetchGameData(); }, [fetchGameData]);

    const handleRestart = () => {
        setScore(0);
        setFoundWords(new Set());
        setFoundPaths([]);
        setSelection([]);
        setIsScoreSaved(false);
        setGameState('playing');
        fetchGameData();
    };

    const isAllWordsFound = wordsToFind.length > 0 && foundWords.size === wordsToFind.length;

    const saveScore = async () => {
        if (!user || isSaving || isScoreSaved) return;
        setIsSaving(true);

        try {
            if (isMission && topicId) {
                // --- GÖREV MODU KAYDI (LİDERLİK TABLOSU DÜZELTİLDİ) ---
                const batch = writeBatch(db);
                
                // 1. Etkinlik Kaydı (scoreEvents)
                const eventRef = doc(collection(db, 'scoreEvents'));
                batch.set(eventRef, {
                    userId: user.uid,
                    points: score,
                    context: topicId, 
                    gameType: 'kelime-avi', 
                    timestamp: serverTimestamp(),
                    isMission: true,
                    completed: isAllWordsFound
                });

                // 2. Kullanıcı Profilini Güncelleme (users -> score)
                const userRef = doc(db, 'users', user.uid);
                batch.update(userRef, {
                    score: increment(score)
                });

                // Batch'i uygula
                await batch.commit();

                if (isAllWordsFound) {
                    toast({ title: "Görev Başarılı!", description: "Tüm kelimeleri buldun ve puanın kaydedildi.", className: "bg-green-600 text-white" });
                } else {
                    toast({ title: "Puan Kaydedildi", description: "Ancak görev tamamlanmadı.", className: "bg-yellow-600 text-white" });
                }
            } else {
                // --- NORMAL MOD ---
                await submitKelimeAviScoreAction(user!.uid, score, gameContext);
            }
            
            setIsScoreSaved(true);
        } catch (err) {
            console.error(err);
            toast({ title: "Hata", description: "Puan kaydedilemedi.", variant: "destructive" });
        } finally {
            setIsSaving(false);
        }
    };

    const handleSelectCell = (cell: Cell) => {
        if (selection.length === 0) setSelection([cell]);
        else {
            const start = selection[0];
            const dx = Math.sign(cell.c - start.c);
            const dy = Math.sign(cell.r - start.r);
            if (Math.abs(cell.c - start.c) === Math.abs(cell.r - start.r) || start.c === cell.c || start.r === cell.r) {
                const line: Cell[] = [];
                let r = start.r, c = start.c;
                while (true) {
                    line.push({ r, c });
                    if (r === cell.r && c === cell.c) break;
                    r += dy; c += dx;
                    if (line.length > grid.length) break; 
                }
                const word = line.map(c => grid[c.r][c.c]).join('');
                const rev = word.split('').reverse().join('');
                const found = wordsToFind.find(w => (w === word || w === rev) && !foundWords.has(w));
                if (found) {
                    playSound('correct');
                    setFoundWords(prev => new Set(prev).add(found));
                    setFoundPaths(prev => [...prev, line]);
                    setScore(prev => prev + 10);
                } else {
                    playSound('incorrect');
                }
            } else {
                playSound('click');
            }
            setSelection([]);
        }
    };
    
    useEffect(() => {
        if (wordsToFind.length > 0 && foundWords.size === wordsToFind.length) {
            playSound('win');
            confetti({
                particleCount: 150,
                spread: 90,
                origin: { y: 0.6 }
            });
            setTimeout(() => setGameState('finished'), 600);
        }
    }, [foundWords, wordsToFind]);

    const topicName = searchParams.get('topicName') || searchParams.get('courseName') || 'Kelime Avı';

    return (
        <WordwallShell
            title="Kelime Avı"
            subtitle={topicName}
            currentQuestionIndex={foundWords.size}
            totalQuestions={wordsToFind.length}
            score={score}
            backUrl={backUrl}
            isFinished={gameState === 'finished'}
            fitToScreen={gameState !== 'finished'}
            contentClassName={cn("w-full min-h-0 p-0.5 sm:p-1.5 flex flex-col", gameState === 'finished' ? "flex-1 overflow-y-auto" : "h-full overflow-hidden")}
        >
            {gameState === 'finished' ? (
                <div className="w-full max-w-xl mx-auto my-auto animate-in zoom-in-95 duration-300">
                    <GameEndScreen 
                        score={score} 
                        onSave={user ? saveScore : undefined} 
                        isSaving={isSaving} 
                        scoreSaved={isScoreSaved} 
                        onRestart={handleRestart} 
                        backUrl={backUrl} 
                        isSuccess={isAllWordsFound}
                        isMission={isMission}
                        customMessage={
                            isMission 
                                ? (isAllWordsFound 
                                    ? "Tebrikler! Tüm kelimeleri bularak görevi başarıyla tamamladın." 
                                    : "Maalesef tüm kelimeleri bulamadın. Görevi geçmek için tüm kelimeleri bulmalısın.")
                                : undefined
                        }
                    />
                </div>
            ) : (
                <div className="w-full h-full min-h-0 min-w-0 flex flex-col lg:flex-row items-stretch justify-center gap-2 sm:gap-3 lg:gap-5 max-w-[1700px] mx-auto overflow-hidden">
                    <div className="flex-none w-full lg:w-auto lg:h-full min-h-0">
                        <WordList 
                            words={wordsToFind} 
                            foundWords={foundWords} 
                            fontSize={fontSize} 
                            setFontSize={setFontSize} 
                            gridScale={gridScale} 
                            setGridScale={setGridScale} 
                        />
                    </div>
                    <div className="flex-1 min-w-0 min-h-0 w-full lg:h-full flex items-center justify-center overflow-hidden">
                        <Grid grid={grid} onSelectCell={handleSelectCell} selection={selection} foundPaths={foundPaths} fontSize={fontSize} gridScale={gridScale} />
                    </div>
                </div>
            )}
        </WordwallShell>
    );
}

export default function Page() {
    return (
        <Suspense fallback={<div className="flex min-h-[100dvh] w-full items-center justify-center bg-slate-50"><Loader2 className="h-12 w-12 animate-spin text-indigo-500" /></div>}>
            <WordSearchGame />
        </Suspense>
    );
}