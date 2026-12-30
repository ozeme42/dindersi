'use client';

import React, { useState, useEffect, useCallback, useRef, useMemo } from 'react';
import {
  Search,
  ChevronDown,
  ChevronUp,
  Plus,
  Minus,
  MousePointerClick,
  RotateCcw,
  Volume2,
  VolumeX,
  Trophy,
  Clock,
  Sparkles,
  Users,
  Maximize2,
  Minimize2,
  Expand,
  Shrink,
} from 'lucide-react';
import { cn } from '@/lib/utils';
import { playSound } from '@/lib/audio-service';
import { GENERIC_TURKISH_WORDS } from '@/lib/generic-words';
import { useAuth } from '@/context/auth-context';
import { isStudentGameUser } from '@/lib/game-role';
import confetti from 'canvas-confetti';

const DIRECTIONS = [
  { x: 1, y: 0 },
  { x: 0, y: 1 },
  { x: 1, y: 1 },
  { x: -1, y: 1 },
];

const HIGHLIGHT_COLORS = [
  { stroke: '#10b981', pill: 'bg-emerald-500/20 border-emerald-400/50 text-emerald-200', dot: 'bg-emerald-400' },
  { stroke: '#f59e0b', pill: 'bg-amber-500/20 border-amber-400/50 text-amber-200', dot: 'bg-amber-400' },
  { stroke: '#06b6d4', pill: 'bg-cyan-500/20 border-cyan-400/50 text-cyan-200', dot: 'bg-cyan-400' },
  { stroke: '#ec4899', pill: 'bg-pink-500/20 border-pink-400/50 text-pink-200', dot: 'bg-pink-400' },
  { stroke: '#8b5cf6', pill: 'bg-violet-500/20 border-violet-400/50 text-violet-200', dot: 'bg-violet-400' },
  { stroke: '#3b82f6', pill: 'bg-blue-500/20 border-blue-400/50 text-blue-200', dot: 'bg-blue-400' },
];

export type Cell = { r: number; c: number };

const generateGridWithSize = (words: string[], size: number) => {
  const grid = Array(size)
    .fill(null)
    .map(() => Array(size).fill(''));
  const placedWords = new Set<string>();

  const sortedWords = [...words].sort((a, b) => b.length - a.length);

  for (const word of sortedWords) {
    if (word.length > size) continue;
    let placed = false;
    let attempts = 0;
    while (!placed && attempts < 220) {
      const direction = DIRECTIONS[Math.floor(Math.random() * DIRECTIONS.length)];
      const minR = direction.y < 0 ? word.length - 1 : 0;
      const maxR = direction.y > 0 ? size - word.length : size - 1;
      const minC = direction.x < 0 ? word.length - 1 : 0;
      const maxC = direction.x > 0 ? size - word.length : size - 1;
      if (maxR < minR || maxC < minC) {
        attempts++;
        continue;
      }
      const row = minR + Math.floor(Math.random() * (maxR - minR + 1));
      const col = minC + Math.floor(Math.random() * (maxC - minC + 1));

      let canPlace = true;
      for (let i = 0; i < word.length; i++) {
        const newRow = row + i * direction.y;
        const newCol = col + i * direction.x;
        if (
          newRow < 0 ||
          newRow >= size ||
          newCol < 0 ||
          newCol >= size ||
          (grid[newRow][newCol] !== '' && grid[newRow][newCol] !== word[i])
        ) {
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
        grid[r][c] = GENERIC_TURKISH_WORDS[
          Math.floor(Math.random() * GENERIC_TURKISH_WORDS.length)
        ]
          .charAt(0)
          .toLocaleUpperCase('tr-TR');
      }
    }
  }
  return { grid, placedWords: Array.from(placedWords) };
};

const generateAdaptiveGrid = (words: string[]) => {
  if (!words || words.length === 0) {
    return generateGridWithSize([], 12);
  }
  const maxWordLen = words.reduce((max, w) => Math.max(max, w.length), 0);
  let targetSize = Math.min(14, Math.max(10, maxWordLen + 1));
  let result = generateGridWithSize(words, targetSize);

  while (result.placedWords.length < Math.min(words.length, 10) && targetSize < 14) {
    targetSize++;
    result = generateGridWithSize(words, targetSize);
  }
  return result;
};

export interface KelimeAviBoardProps {
  words: string[];
  wordDefinitions?: Record<string, string>;
  title?: string;
  gameMode?: 'solo' | 'takim';
  onComplete?: (result: {
    score: number;
    foundCount: number;
    totalCount: number;
    elapsedSeconds: number;
    isAllFound: boolean;
    foundWords: string[];
    missedWords: string[];
  }) => void;
  renderEndScreen?: (result: {
    score: number;
    isAllFound: boolean;
    elapsedSeconds: number;
    onRestart: () => void;
    foundWords: string[];
    missedWords: string[];
    getDefinition: (word: string) => string;
  }) => React.ReactNode;
  onRequestNewRound?: () => void;
  hasBottomOverlayDock?: boolean;
}

type KelimeAviFeedback = {
  type: 'success' | 'error' | 'info';
  title: string;
  detail?: string;
};

export function KelimeAviBoard({
  words: incomingWords,
  wordDefinitions,
  title = 'Kelime Avı',
  gameMode = 'solo',
  onComplete,
  renderEndScreen,
  onRequestNewRound,
  hasBottomOverlayDock = false,
}: KelimeAviBoardProps) {
  const { user } = useAuth();
  const isStudent = isStudentGameUser(user);
  const [roundNonce, setRoundNonce] = useState(0);
  const [selection, setSelection] = useState<Cell[]>([]);
  const [foundWords, setFoundWords] = useState<Set<string>>(new Set());
  const [foundPaths, setFoundPaths] = useState<{ word: string; path: Cell[]; colorIdx: number }[]>([]);
  const [score, setScore] = useState(0);
  const [teamScores, setTeamScores] = useState<[number, number]>([0, 0]);
  const [activeTeam, setActiveTeam] = useState<0 | 1>(0);
  const [elapsedSeconds, setElapsedSeconds] = useState(0);
  const [isFinished, setIsFinished] = useState(false);
  const [soundOn, setSoundOn] = useState(true);
  const [isMobileListOpen, setIsMobileListOpen] = useState(false);
  const [wrongFlash, setWrongFlash] = useState(false);
  const [isBoardFullscreen, setIsBoardFullscreen] = useState(false);
  const [isPuzzleFocused, setIsPuzzleFocused] = useState(false);
  const [feedback, setFeedback] = useState<KelimeAviFeedback | null>(null);
  const feedbackTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);

  const boardRootRef = useRef<HTMLDivElement>(null);
  const arenaRef = useRef<HTMLDivElement>(null);
  const panelRef = useRef<HTMLDivElement>(null);
  const [layoutMetrics, setLayoutMetrics] = useState<{
    arenaW: number;
    arenaH: number;
    panelW: number;
  } | null>(null);

  const [fontSize, setFontSizeState] = useState<number>(() => {
    if (typeof window !== 'undefined') {
      const saved = localStorage.getItem('kelime_avi_font_size');
      if (saved) {
        const parsed = parseFloat(saved);
        if (!isNaN(parsed) && parsed >= 0.7 && parsed <= 3.0) return parsed;
      }
      return window.innerWidth >= 1024 ? 1.55 : 1.35;
    }
    return 1.5;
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
    setFontSizeState((prev) => {
      const val = typeof updater === 'function' ? updater(prev) : updater;
      const clamped = Math.max(0.7, Math.min(3.0, Number(val.toFixed(2))));
      try {
        localStorage.setItem('kelime_avi_font_size', String(clamped));
      } catch {}
      return clamped;
    });
  }, []);

  const setGridScale = useCallback((updater: number | ((prev: number) => number)) => {
    setGridScaleState((prev) => {
      const val = typeof updater === 'function' ? updater(prev) : updater;
      const clamped = Math.max(0.7, Math.min(1.5, Number(val.toFixed(2))));
      try {
        localStorage.setItem('kelime_avi_grid_scale', String(clamped));
      } catch {}
      return clamped;
    });
  }, []);

  const wordsKey = useMemo(
    () => incomingWords.map((w) => w.trim().toLocaleUpperCase('tr-TR')).join('|'),
    [incomingWords]
  );

  const showFeedback = useCallback((next: KelimeAviFeedback, durationMs = 2600) => {
    setFeedback(next);
    if (feedbackTimerRef.current) clearTimeout(feedbackTimerRef.current);
    feedbackTimerRef.current = setTimeout(() => {
      setFeedback(null);
      feedbackTimerRef.current = null;
    }, durationMs);
  }, []);

  useEffect(() => {
    return () => {
      if (feedbackTimerRef.current) clearTimeout(feedbackTimerRef.current);
    };
  }, []);

  const getDefinition = useCallback(
    (word: string) => {
      if (!wordDefinitions) return '';
      const key = String(word || '').trim().toLocaleUpperCase('tr-TR');
      if (!key) return '';
      return (
        wordDefinitions[key] ||
        wordDefinitions[key.replace(/\s+/g, '')] ||
        wordDefinitions[String(word || '').trim()] ||
        ''
      );
    },
    [wordDefinitions]
  );

  // Her tur en fazla 12 kelime alıp adaptive ızgaraya yerleştir
  const { grid, wordsToFind } = useMemo(() => {
    const clean = incomingWords
      .map((w) => w.trim().toLocaleUpperCase('tr-TR'))
      .filter((w) => w.length >= 2 && w.length <= 14);
    const unique = Array.from(new Set(clean)).slice(0, 12);
    const { grid: g, placedWords } = generateAdaptiveGrid(unique);
    return {
      grid: g,
      wordsToFind: placedWords.sort((a, b) => a.localeCompare(b, 'tr-TR')),
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [wordsKey, roundNonce]);

  useEffect(() => {
    setSelection([]);
    setFoundWords(new Set());
    setFoundPaths([]);
    setScore(0);
    setTeamScores([0, 0]);
    setActiveTeam(0);
    setElapsedSeconds(0);
    setIsFinished(false);
    setIsMobileListOpen(false);
    setFeedback(null);
    if (feedbackTimerRef.current) {
      clearTimeout(feedbackTimerRef.current);
      feedbackTimerRef.current = null;
    }
  }, [wordsKey, roundNonce]);

  useEffect(() => {
    if (isFinished || wordsToFind.length === 0) return;
    const t = setInterval(() => {
      setElapsedSeconds((s) => s + 1);
    }, 1000);
    return () => clearInterval(t);
  }, [isFinished, wordsToFind.length]);

  // Listen to native fullscreen changes on boardRootRef
  useEffect(() => {
    const onFsChange = () => {
      if (!document.fullscreenElement) {
        setIsBoardFullscreen(false);
      } else if (document.fullscreenElement === boardRootRef.current) {
        setIsBoardFullscreen(true);
      }
    };
    document.addEventListener('fullscreenchange', onFsChange);
    return () => document.removeEventListener('fullscreenchange', onFsChange);
  }, []);

  const toggleBoardFullscreen = async () => {
    if (isBoardFullscreen) {
      if (typeof document !== 'undefined' && document.fullscreenElement === boardRootRef.current) {
        try {
          await document.exitFullscreen();
        } catch {}
      }
      setIsBoardFullscreen(false);
      return;
    }
    try {
      if (boardRootRef.current?.requestFullscreen) {
        await boardRootRef.current.requestFullscreen();
      }
    } catch {}
    setIsBoardFullscreen(true);
  };

  // Measure arena + word panel so puzzle square and word panel sit tightly together with zero wasted gap
  useEffect(() => {
    const arenaEl = arenaRef.current;
    if (!arenaEl) return;

    const updateMetrics = () => {
      const arenaW = arenaEl.clientWidth;
      const arenaH = arenaEl.clientHeight;
      const panelW = !isPuzzleFocused && panelRef.current ? panelRef.current.offsetWidth : 0;
      if (arenaW > 0 && arenaH > 0) {
        setLayoutMetrics((prev) =>
          prev && prev.arenaW === arenaW && prev.arenaH === arenaH && prev.panelW === panelW
            ? prev
            : { arenaW, arenaH, panelW }
        );
      }
    };

    updateMetrics();
    const observer = new ResizeObserver(updateMetrics);
    observer.observe(arenaEl);
    if (panelRef.current) observer.observe(panelRef.current);
    return () => observer.disconnect();
  }, [isFinished, isPuzzleFocused, fontSize, wordsToFind.length]);

  const triggerRestart = useCallback(() => {
    if (onRequestNewRound) {
      onRequestNewRound();
    }
    setRoundNonce((n) => n + 1);
  }, [onRequestNewRound]);

  const handleSelectCell = (cell: Cell) => {
    if (isFinished) return;
    if (selection.length === 0) {
      if (soundOn) playSound('click');
      setSelection([cell]);
      return;
    }

    const start = selection[0];
    if (start.r === cell.r && start.c === cell.c) {
      setSelection([]);
      return;
    }

    const dx = Math.sign(cell.c - start.c);
    const dy = Math.sign(cell.r - start.r);
    const isValidLine =
      Math.abs(cell.c - start.c) === Math.abs(cell.r - start.r) ||
      start.c === cell.c ||
      start.r === cell.r;

    if (isValidLine) {
      const line: Cell[] = [];
      let r = start.r;
      let c = start.c;
      while (true) {
        line.push({ r, c });
        if (r === cell.r && c === cell.c) break;
        r += dy;
        c += dx;
        if (line.length > grid.length) break;
      }
      const word = line.map((p) => grid[p.r][p.c]).join('');
      const rev = word.split('').reverse().join('');
      const found = wordsToFind.find((w) => (w === word || w === rev) && !foundWords.has(w));

      if (found) {
        if (soundOn) playSound('correct');
        const nextColorIdx = foundPaths.length % HIGHLIGHT_COLORS.length;
        const nextFound = new Set(foundWords).add(found);
        const nextScore = score + 10;
        const foundDefinition = getDefinition(found);

        setFoundWords(nextFound);
        setFoundPaths((prev) => [...prev, { word: found, path: line, colorIdx: nextColorIdx }]);
        setScore(nextScore);
        showFeedback(
          {
            type: 'success',
            title: found,
            detail: foundDefinition || 'Kavramı buldun! Şimdi tanımını zihninde pekiştir.',
          },
          3200
        );

        if (gameMode === 'takim') {
          setTeamScores((prev) => {
            const copy: [number, number] = [prev[0], prev[1]];
            copy[activeTeam] += 10;
            return copy;
          });
          setActiveTeam((t) => (t === 0 ? 1 : 0));
        }

        if (nextFound.size === wordsToFind.length) {
          if (soundOn) playSound('win');
          confetti({ particleCount: 140, spread: 85, origin: { y: 0.6 } });
          setTimeout(() => {
            setIsFinished(true);
            onComplete?.({
              score: nextScore,
              foundCount: nextFound.size,
              totalCount: wordsToFind.length,
              elapsedSeconds,
              isAllFound: true,
              foundWords: Array.from(nextFound),
              missedWords: wordsToFind.filter((w) => !nextFound.has(w)),
            });
          }, 480);
        }
      } else {
        if (soundOn) playSound('incorrect');
        setWrongFlash(true);
        showFeedback(
          {
            type: 'error',
            title: 'Bu harfler bir kavram oluşturmuyor',
            detail: 'İpucu: Kavramların tanımlarını düşün ve ilk-son harf seçimini kontrol et.',
          },
          2200
        );
        setTimeout(() => setWrongFlash(false), 320);
        if (gameMode === 'takim') {
          setActiveTeam((t) => (t === 0 ? 1 : 0));
        }
      }
    } else {
      if (soundOn) playSound('click');
    }

    setSelection([]);
  };

  const gridSize = grid.length || 12;
  const maxSquare = useMemo(() => {
    if (!layoutMetrics) return null;
    const { arenaW, arenaH, panelW } = layoutMetrics;
    const horizontalReserve = panelW > 0 ? panelW + 44 : 20;
    const availW = Math.max(180, arenaW - horizontalReserve);
    const availH = Math.max(180, arenaH - (hasBottomOverlayDock ? 82 : 20));
    return Math.floor(Math.min(availW, availH));
  }, [layoutMetrics, hasBottomOverlayDock]);

  const squarePx =
    maxSquare !== null
      ? Math.min(maxSquare, Math.max(150, Math.floor(maxSquare * 0.98 * gridScale)))
      : null;
  const cellGapPx = squarePx && (squarePx / gridSize < 28 || gridScale > 1.15) ? 2 : 3;
  const estimatedCellPx = squarePx
    ? Math.max(14, (squarePx - 20 - (gridSize - 1) * cellGapPx) / gridSize)
    : 32;
  const isDesktopArena = layoutMetrics ? layoutMetrics.arenaW >= 900 : false;
  const dynamicCellFontPx = Math.max(
    12,
    Math.min(
      estimatedCellPx * (isDesktopArena ? 0.84 : 0.76),
      estimatedCellPx *
        (isDesktopArena ? 0.68 : 0.58) *
        (fontSize / 1.35) *
        (gridScale > 1 ? Math.min(1.15, gridScale) : 1)
    )
  );

  // Word list columns (1 column up to 8 words, 2 columns if > 8 words)
  const firstColumnWords = wordsToFind.slice(0, 8);
  const secondColumnWords = wordsToFind.length > 8 ? wordsToFind.slice(8) : [];
  const hasSecondColumn = secondColumnWords.length > 0;
  const isDense = wordsToFind.length >= 7;

  const pillFontStyle = {
    fontSize: isDesktopArena
      ? isDense
        ? `clamp(1.12rem, calc(${fontSize} * 1.24rem), 2.75rem)`
        : `clamp(1.25rem, calc(${fontSize} * 1.42rem), 3.1rem)`
      : isDense
        ? `clamp(0.84rem, calc(${fontSize} * 0.94rem), 1.9rem)`
        : `clamp(0.92rem, calc(${fontSize} * 1.08rem), 2.15rem)`,
    lineHeight: '1.22',
  };

  const progressPct =
    wordsToFind.length > 0 ? Math.round((foundWords.size / wordsToFind.length) * 100) : 0;

  const foundColorMap = useMemo(() => {
    const map = new Map<string, number>();
    for (const fp of foundPaths) {
      map.set(fp.word, fp.colorIdx);
    }
    return map;
  }, [foundPaths]);

  const cellFoundMap = useMemo(() => {
    const map = new Map<string, number>();
    for (const fp of foundPaths) {
      for (const c of fp.path) {
        map.set(`${c.r}-${c.c}`, fp.colorIdx);
      }
    }
    return map;
  }, [foundPaths]);

  const renderWordPill = (word: string) => {
    const isFound = foundWords.has(word);
    const colorIdx = foundColorMap.get(word);
    const hl = colorIdx !== undefined ? HIGHLIGHT_COLORS[colorIdx] : HIGHLIGHT_COLORS[0];

    return (
      <div
        key={word}
        style={pillFontStyle}
        title={word}
        className={cn(
          'transition-all duration-200 font-black rounded-xl border flex items-center justify-between gap-2.5 uppercase tracking-tight select-none whitespace-nowrap',
          isDense ? 'px-3.5 py-2 lg:px-4 lg:py-2.5' : 'px-4 py-2.5 lg:px-5 lg:py-3',
          isFound
            ? cn(hl.pill, 'line-through opacity-85 shadow-none')
            : 'bg-gradient-to-b from-[#fffef8] to-[#f3ead4] text-[#1d2a30] border-[#d6c7a5] shadow-[0_3px_0_#bfae87] hover:-translate-y-0.5'
        )}
      >
        <span className="flex items-center gap-1.5 whitespace-nowrap">
          {isFound && <span className={cn('w-2 h-2 rounded-full shrink-0', hl.dot)} />}
          <span>{word}</span>
        </span>
        {isFound && (
          <span className="bg-emerald-500 text-white rounded-full w-4 h-4 xl:w-5 xl:h-5 flex items-center justify-center text-[10px] xl:text-xs font-black shrink-0 shadow-xs">
            ✓
          </span>
        )}
      </div>
    );
  };

  if (isFinished) {
    if (renderEndScreen) {
      const foundList = wordsToFind.filter((w) => foundWords.has(w));
      const missedList = wordsToFind.filter((w) => !foundWords.has(w));
      return (
        <>
          {renderEndScreen({
            score,
            isAllFound: foundWords.size === wordsToFind.length,
            elapsedSeconds,
            onRestart: triggerRestart,
            foundWords: foundList,
            missedWords: missedList,
            getDefinition,
          })}
        </>
      );
    }

    const winningTeamText =
      gameMode === 'takim'
        ? teamScores[0] === teamScores[1]
          ? 'Berabere!'
          : teamScores[0] > teamScores[1]
            ? 'A Takımı Kazandı!'
            : 'B Takımı Kazandı!'
        : 'Harika İş Çıkardın!';

    return (
      <div
        ref={boardRootRef}
        className="w-full h-full flex-1 flex items-center justify-center p-4 overflow-y-auto bg-[radial-gradient(ellipse_at_top,#24544a_0%,#163830_55%,#0e231e_100%)]"
      >
        <div className="w-full max-w-md rounded-3xl bg-gradient-to-b from-[#fffdf7] to-[#f4ead2] text-[#1d2a30] border-2 border-[#d9cbb0] shadow-[0_24px_60px_rgba(0,0,0,0.6),0_4px_0_#c6b793] p-6 sm:p-8 text-center space-y-5 animate-in zoom-in-95 duration-200">
          <div className="w-16 h-16 mx-auto rounded-2xl bg-gradient-to-br from-amber-400 to-orange-500 text-white flex items-center justify-center shadow-lg">
            <Trophy className="w-9 h-9" />
          </div>
          <div className="space-y-1">
            <h2 className="text-2xl sm:text-3xl font-black tracking-tight text-[#143028]">
              {winningTeamText}
            </h2>
            <p className="text-sm font-bold text-[#4a635a]">
              Tüm {wordsToFind.length} kavram başarıyla bulundu!
            </p>
          </div>

          {gameMode === 'takim' ? (
            <div className="grid grid-cols-2 gap-3">
              <div className="rounded-2xl bg-amber-500/15 border border-amber-500/35 p-3">
                <div className="text-xs font-extrabold uppercase text-amber-800">A Takımı</div>
                <div className="text-2xl font-black text-amber-950">{teamScores[0]}</div>
              </div>
              <div className="rounded-2xl bg-indigo-500/15 border border-indigo-500/35 p-3">
                <div className="text-xs font-extrabold uppercase text-indigo-800">B Takımı</div>
                <div className="text-2xl font-black text-indigo-950">{teamScores[1]}</div>
              </div>
            </div>
          ) : (
            <div className={cn("grid gap-3", isStudent ? "grid-cols-2" : "grid-cols-1")}>
              {isStudent && (
                <div className="rounded-2xl bg-[#183830]/10 border border-[#183830]/15 p-3">
                  <div className="text-xs font-extrabold uppercase text-[#4a635a]">Puan</div>
                  <div className="text-2xl font-black text-[#143028]">{score}</div>
                </div>
              )}
              <div className="rounded-2xl bg-[#183830]/10 border border-[#183830]/15 p-3">
                <div className="text-xs font-extrabold uppercase text-[#4a635a]">Süre</div>
                <div className="text-2xl font-black text-[#143028]">{elapsedSeconds} sn</div>
              </div>
            </div>
          )}

          <button
            type="button"
            onClick={triggerRestart}
            className="w-full py-3.5 px-5 rounded-2xl bg-gradient-to-b from-emerald-500 to-emerald-600 hover:from-emerald-400 hover:to-emerald-500 active:translate-y-0.5 text-white font-black text-base shadow-[0_4px_0_#136948] flex items-center justify-center gap-2 transition-all cursor-pointer"
          >
            <RotateCcw className="w-5 h-5" />
            <span>Tekrar Oyna</span>
          </button>
        </div>
      </div>
    );
  }

  return (
    <div
      ref={boardRootRef}
      className={cn(
        'w-full h-full flex-1 flex flex-col min-h-0 overflow-hidden bg-[radial-gradient(ellipse_at_top,#24544a_0%,#163830_55%,#0e231e_100%)] text-[#f4ecd8] select-none',
        isBoardFullscreen ? 'fixed inset-0 z-50' : 'relative'
      )}
    >
      {/* ═══ OYUN İÇİ ÜST DURUM ÇUBUĞU ═══ */}
      <div className="relative z-20 flex items-center justify-between gap-2 sm:gap-3 px-3 sm:px-4 py-1.5 bg-[#080e0b]/65 backdrop-blur-md border-b border-white/10 shadow-md shrink-0">
        {/* Sol: Başlık + İlerleme Rozeti */}
        <div className="flex items-center gap-2 min-w-0">
          <span className="font-black text-sm sm:text-base text-white tracking-tight truncate hidden sm:inline">
            {title}
          </span>
          <span className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full bg-white/10 border border-white/15 text-xs font-extrabold text-emerald-200 shrink-0">
            <Sparkles className="w-3 h-3 text-amber-300" />
            <span>
              {foundWords.size} / {wordsToFind.length}
            </span>
          </span>
          {gameMode === 'takim' && (
            <span
              className={cn(
                'inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full text-xs font-black shrink-0 border',
                activeTeam === 0
                  ? 'bg-amber-500/25 border-amber-400 text-amber-200'
                  : 'bg-indigo-500/25 border-indigo-400 text-indigo-200'
              )}
            >
              <Users className="w-3 h-3" />
              <span>Sıra: {activeTeam === 0 ? 'A Takımı' : 'B Takımı'}</span>
            </span>
          )}
        </div>

        {/* Orta: Altın İlerleme Çubuğu + Süre + Puan */}
        <div className="flex items-center gap-2 sm:gap-3 flex-1 max-w-md justify-end sm:justify-center">
          <div className="hidden md:block flex-1 h-2.5 rounded-full bg-black/45 shadow-inner overflow-hidden border border-white/10">
            <div
              className="h-full rounded-full bg-gradient-to-r from-[#ffe08a] via-[#f0b429] to-[#d99513] transition-all duration-300"
              style={{ width: `${progressPct}%` }}
            />
          </div>

          <div className="inline-flex items-center gap-1 px-2.5 py-1 rounded-xl bg-black/35 border border-white/10 text-xs sm:text-sm font-black text-[#fff7dc] tabular-nums shrink-0">
            <Clock className="w-3.5 h-3.5 text-amber-300" />
            <span>{elapsedSeconds} sn</span>
          </div>

          {gameMode === 'takim' ? (
            <div className="flex items-center gap-1 shrink-0">
              <span
                className={cn(
                  'px-2 py-1 rounded-lg text-xs font-black tabular-nums border',
                  activeTeam === 0
                    ? 'bg-amber-500/25 border-amber-400 text-amber-200'
                    : 'bg-black/35 border-white/10 text-slate-300'
                )}
              >
                A: {teamScores[0]}
              </span>
              <span
                className={cn(
                  'px-2 py-1 rounded-lg text-xs font-black tabular-nums border',
                  activeTeam === 1
                    ? 'bg-indigo-500/25 border-indigo-400 text-indigo-200'
                    : 'bg-black/35 border-white/10 text-slate-300'
                )}
              >
                B: {teamScores[1]}
              </span>
            </div>
          ) : isStudent ? (
            <div className="inline-flex items-center gap-1 px-2.5 py-1 rounded-xl bg-black/35 border border-white/15 text-xs sm:text-sm font-black text-[#ffd166] tabular-nums shrink-0">
              <Trophy className="w-3.5 h-3.5" />
              <span>{score}</span>
            </div>
          ) : null}
        </div>

        {/* Sağ: Ses + Karıştır + Bulmacayı Genişlet + Tam Ekran */}
        <div className="flex items-center gap-1 p-1 rounded-xl bg-black/30 border border-white/10 shrink-0">
          <button
            type="button"
            onClick={() => setSoundOn((s) => !s)}
            className={cn(
              'h-8 px-2.5 rounded-lg flex items-center gap-1.5 text-xs font-extrabold transition-all cursor-pointer border',
              soundOn
                ? 'bg-emerald-500/20 border-emerald-400/40 text-emerald-200'
                : 'bg-white/5 border-white/10 text-slate-400'
            )}
            title={soundOn ? 'Sesi Kapat' : 'Sesi Aç'}
          >
            {soundOn ? <Volume2 className="w-4 h-4" /> : <VolumeX className="w-4 h-4" />}
            <span className="hidden md:inline">Ses</span>
          </button>

          <button
            type="button"
            onClick={triggerRestart}
            className="h-8 px-2.5 rounded-lg flex items-center gap-1.5 text-xs font-extrabold bg-white/10 hover:bg-white/20 border border-white/15 text-white transition-all cursor-pointer"
            title="Kelimeleri Yeniden Yerleştir"
          >
            <RotateCcw className="w-3.5 h-3.5 text-amber-300" />
            <span className="hidden xl:inline">Karıştır</span>
          </button>

          <button
            type="button"
            onClick={() => setIsPuzzleFocused((f) => !f)}
            className={cn(
              'hidden lg:flex h-8 px-2.5 rounded-lg items-center gap-1.5 text-xs font-extrabold border transition-all cursor-pointer',
              isPuzzleFocused
                ? 'bg-amber-500/25 border-amber-400 text-amber-200'
                : 'bg-white/10 hover:bg-white/20 border-white/15 text-white'
            )}
            title={isPuzzleFocused ? 'Kelime Listesini Göster' : 'Sadece Bulmacayı Büyüt'}
          >
            {isPuzzleFocused ? <Shrink className="w-3.5 h-3.5" /> : <Expand className="w-3.5 h-3.5" />}
            <span className="hidden xl:inline">{isPuzzleFocused ? 'Listeyi Aç' : 'Genişlet'}</span>
          </button>

          <button
            type="button"
            onClick={toggleBoardFullscreen}
            className={cn(
              'h-8 px-2.5 rounded-lg flex items-center gap-1.5 text-xs font-extrabold border transition-all cursor-pointer',
              isBoardFullscreen
                ? 'bg-emerald-600 border-emerald-400 text-white'
                : 'bg-white/10 hover:bg-white/20 border-white/15 text-white'
            )}
            title={isBoardFullscreen ? 'Bulmaca Tam Ekrandan Çık' : 'Bulmaca Alanını Tam Ekran Yap'}
          >
            {isBoardFullscreen ? (
              <Minimize2 className="w-3.5 h-3.5" />
            ) : (
              <Maximize2 className="w-3.5 h-3.5 text-emerald-300" />
            )}
            <span className="hidden md:inline">
              {isBoardFullscreen ? 'Çık' : 'Tam Ekran'}
            </span>
          </button>
        </div>
      </div>

      {/* ═══ MOBİL KELİME ÇEKMECESİ VE HIZLI BOYUT ARAÇLARI ═══ */}
      <div className="lg:hidden relative z-30 px-2 pt-2 space-y-1.5 shrink-0">
        <div className="flex items-center gap-1.5">
          <button
            type="button"
            onClick={() => setIsMobileListOpen((o) => !o)}
            className="flex-1 h-9 px-3 rounded-xl bg-[#0d211c]/90 border border-white/15 flex items-center justify-between text-xs sm:text-sm font-black text-white shadow-md cursor-pointer"
          >
            <span className="flex items-center gap-1.5">
              <Search className="w-4 h-4 text-amber-300" />
              <span>
                Kelimeler ({foundWords.size}/{wordsToFind.length})
              </span>
            </span>
            {isMobileListOpen ? (
              <ChevronUp className="w-4 h-4 text-amber-300" />
            ) : (
              <ChevronDown className="w-4 h-4 text-amber-300" />
            )}
          </button>

          <div className="flex items-center gap-0.5 h-9 px-1.5 rounded-xl bg-[#0d211c]/90 border border-white/15 text-xs font-black">
            <button
              type="button"
              onClick={() => setFontSize((s) => Math.max(0.7, s - 0.1))}
              className="w-6 h-6 rounded-md bg-white/10 hover:bg-white/20 flex items-center justify-center cursor-pointer"
              title="Yazıyı Küçült"
            >
              A-
            </button>
            <span className="px-1 text-amber-300 text-[11px]">%{Math.round(fontSize * 100)}</span>
            <button
              type="button"
              onClick={() => setFontSize((s) => Math.min(3.0, s + 0.1))}
              className="w-6 h-6 rounded-md bg-white/10 hover:bg-white/20 flex items-center justify-center cursor-pointer"
              title="Yazıyı Büyüt"
            >
              A+
            </button>
          </div>

          <div className="flex items-center gap-0.5 h-9 px-1.5 rounded-xl bg-[#0d211c]/90 border border-white/15 text-xs font-black">
            <button
              type="button"
              onClick={() => setGridScale((s) => Math.max(0.7, s - 0.1))}
              className="w-6 h-6 rounded-md bg-white/10 hover:bg-white/20 flex items-center justify-center cursor-pointer"
              title="Izgarayı Küçült"
            >
              <Minus className="w-3 h-3" />
            </button>
            <span className="px-1 text-sky-300 text-[11px]">%{Math.round(gridScale * 100)}</span>
            <button
              type="button"
              onClick={() => setGridScale((s) => Math.min(1.5, s + 0.1))}
              className="w-6 h-6 rounded-md bg-white/10 hover:bg-white/20 flex items-center justify-center cursor-pointer"
              title="Izgarayı Büyüt"
            >
              <Plus className="w-3 h-3" />
            </button>
          </div>
        </div>

        {isMobileListOpen && (
          <div className="absolute left-2 right-2 top-12 rounded-2xl bg-[#0b1c17]/95 backdrop-blur-xl border border-white/20 shadow-2xl p-2.5 max-h-[52dvh] overflow-y-auto z-40">
            <div className="flex flex-wrap justify-center gap-1.5">
              {wordsToFind.map((word) => {
                const isFound = foundWords.has(word);
                return (
                  <div
                    key={word}
                    style={{ fontSize: `clamp(0.72rem, calc(${fontSize} * 0.78rem), 1.15rem)` }}
                    className={cn(
                      'font-black px-2.5 py-1.5 rounded-lg border text-center uppercase leading-tight flex items-center justify-center gap-1 whitespace-nowrap',
                      isFound
                        ? 'bg-emerald-500/20 border-emerald-400/50 text-emerald-300 line-through'
                        : 'bg-gradient-to-b from-[#fffef8] to-[#f3ead4] text-[#1d2a30] border-[#d6c7a5]'
                    )}
                  >
                    <span>{word}</span>
                  </div>
                );
              })}
            </div>
          </div>
        )}
      </div>

      {/* ═══ PEDAGOJİK GERİ BİLDİRİM BANDI ═══ */}
      {feedback && (
        <div className="pointer-events-none absolute left-1/2 -translate-x-1/2 bottom-3 z-40 w-[min(92%,560px)]">
          <div
            className={cn(
              'rounded-2xl border-2 px-4 py-2.5 shadow-2xl backdrop-blur-md animate-in slide-in-from-bottom-3 fade-in duration-200',
              feedback.type === 'success'
                ? 'bg-emerald-950/95 border-emerald-400/70 text-emerald-50'
                : feedback.type === 'error'
                  ? 'bg-rose-950/95 border-rose-400/70 text-rose-50'
                  : 'bg-slate-900/95 border-white/25 text-slate-100'
            )}
          >
            <div className="flex items-start gap-2">
              <span className="text-base leading-none mt-0.5 shrink-0">
                {feedback.type === 'success' ? '✅' : feedback.type === 'error' ? '🔁' : '💡'}
              </span>
              <div className="min-w-0">
                <p className="font-black text-sm uppercase tracking-wide leading-tight">{feedback.title}</p>
                {feedback.detail && (
                  <p className="text-xs font-semibold leading-snug opacity-90 mt-0.5">{feedback.detail}</p>
                )}
              </div>
            </div>
          </div>
        </div>
      )}

      {/* ═══ ANA OYUN SAHNESİ: BULMACA SOL/ORTA ALANDA + KELİMELER SAĞ KENARA YASLI ═══ */}
      <div
        ref={arenaRef}
        className={cn(
          "flex-1 min-h-0 w-full flex flex-col lg:flex-row items-center lg:items-stretch justify-center gap-3 lg:gap-4 overflow-hidden",
          hasBottomOverlayDock ? "p-2 sm:p-3 pb-16 sm:pb-[74px]" : "p-2 sm:p-3"
        )}
      >
        {/* Sol/Orta: Kâğıt Tablo (Kalan alanın tamamında ortalanır) */}
        <div className="flex-none lg:flex-1 min-w-0 min-h-0 flex items-center justify-center relative">
          <div
            className={cn(
              'relative rounded-2xl lg:rounded-3xl bg-gradient-to-b from-[#fffdf7] to-[#f4ead2] border-[3px] border-[#d9cbb0] shadow-[0_16px_38px_rgba(0,0,0,0.48),0_3px_0_#bfae87,inset_0_1px_0_#ffffff] p-2 sm:p-3 transition-all duration-150 flex items-center justify-center',
              !squarePx && 'aspect-square w-[min(92vw,60dvh)] lg:w-[min(56vw,74dvh)]',
              wrongFlash && 'ring-4 ring-rose-500/70'
            )}
            style={
              squarePx
                ? { width: `${squarePx}px`, height: `${squarePx}px` }
                : { aspectRatio: '1 / 1' }
            }
          >
            <div className="relative h-full w-full">
              {/* SVG Highlighter Capsule Layer */}
              <svg
                viewBox="0 0 100 100"
                preserveAspectRatio="none"
                className="pointer-events-none absolute inset-0 w-full h-full z-0"
              >
                {foundPaths.map((fp, idx) => {
                  if (fp.path.length === 0) return null;
                  const first = fp.path[0];
                  const last = fp.path[fp.path.length - 1];
                  const x1 = ((first.c + 0.5) / gridSize) * 100;
                  const y1 = ((first.r + 0.5) / gridSize) * 100;
                  const x2 = ((last.c + 0.5) / gridSize) * 100;
                  const y2 = ((last.r + 0.5) / gridSize) * 100;
                  const color = HIGHLIGHT_COLORS[fp.colorIdx].stroke;
                  const strokeW = (100 / gridSize) * 0.68;
                  return (
                    <line
                      key={`${fp.word}-${idx}`}
                      x1={x1}
                      y1={y1}
                      x2={x2}
                      y2={y2}
                      stroke={color}
                      strokeWidth={strokeW}
                      strokeLinecap="round"
                      strokeOpacity={0.34}
                    />
                  );
                })}
              </svg>

              {/* Harf Hücreleri */}
              <div
                className="relative z-10 grid h-full w-full"
                style={{
                  gap: `${cellGapPx}px`,
                  gridTemplateColumns: `repeat(${gridSize}, minmax(0, 1fr))`,
                  gridTemplateRows: `repeat(${gridSize}, minmax(0, 1fr))`,
                }}
              >
                {grid.flat().map((letter, i) => {
                  const r = Math.floor(i / gridSize);
                  const c = i % gridSize;
                  const isSelected = selection.some((cell) => cell.r === r && cell.c === c);
                  const isFoundCell = cellFoundMap.has(`${r}-${c}`);

                  return (
                    <button
                      key={`${r}-${c}`}
                      type="button"
                      onClick={() => handleSelectCell({ r, c })}
                      className={cn(
                        'flex items-center justify-center rounded-md sm:rounded-lg font-black transition-all duration-100 touch-manipulation cursor-pointer min-w-0 min-h-0 border',
                        isSelected
                          ? 'bg-amber-400 text-slate-950 border-amber-600 ring-2 ring-amber-300 shadow-md scale-105 z-20'
                          : isFoundCell
                            ? 'bg-transparent border-transparent text-[#0f2920] hover:bg-white/35'
                            : 'bg-white/45 border-[#e3d7bb]/80 text-[#1d2a30] hover:bg-amber-200/65 hover:border-amber-400/70 active:scale-95'
                      )}
                      style={{
                        fontSize: squarePx
                          ? `${dynamicCellFontPx.toFixed(1)}px`
                          : `calc(${fontSize} * clamp(0.75rem, ${gridSize <= 11 ? '3.5vmin' : '2.7vmin'}, 2.6rem))`,
                      }}
                    >
                      <span className="leading-none">{letter}</span>
                    </button>
                  );
                })}
              </div>
            </div>
          </div>
        </div>

        {/* Sağ: Sağ Kenara Yaslı Masaüstü Kelime Paneli (Kelime içeriğine göre sola doğru genişler) */}
        {!isPuzzleFocused && (
          <div
            ref={panelRef}
            className="hidden lg:flex flex-shrink-0 flex-col w-fit min-w-[300px] xl:min-w-[340px] max-w-[50vw] h-full max-h-full min-h-0 rounded-2xl bg-[#0d211c]/88 backdrop-blur-md border border-white/15 shadow-2xl overflow-hidden transition-all"
          >
            <div className="px-4 py-2.5 bg-black/25 border-b border-white/10 flex items-center justify-between gap-4 shrink-0">
              <span className="flex items-center gap-2 font-black text-base xl:text-lg text-amber-300">
                <Search className="w-4 h-4 xl:w-5 xl:h-5" />
                <span>Kelimeler</span>
              </span>
              <span className="bg-emerald-500/20 text-emerald-300 border border-emerald-400/40 px-2.5 py-0.5 rounded-full text-xs xl:text-sm font-black">
                {foundWords.size} / {wordsToFind.length}
              </span>
            </div>

            <div className="flex-1 min-h-0 overflow-y-auto overflow-x-auto p-2.5 xl:p-3">
              <div className="flex gap-2 items-start w-max min-w-full">
                <div className="flex flex-col gap-2 min-w-max flex-1">
                  {firstColumnWords.map(renderWordPill)}
                </div>
                {hasSecondColumn && (
                  <div className="flex flex-col gap-2 min-w-max flex-1">
                    {secondColumnWords.map(renderWordPill)}
                  </div>
                )}
              </div>
            </div>

            {/* Alt Kontroller: Yazı & Izgara Boyutu */}
            <div className="p-2.5 border-t border-white/10 bg-black/30 shrink-0 space-y-2">
              <div className="flex items-center gap-1.5 text-[11px] font-bold text-emerald-200/80 whitespace-nowrap">
                <MousePointerClick className="w-3.5 h-3.5 text-amber-400 shrink-0" />
                <span>İlk ve son harfe dokunarak seçin.</span>
              </div>

              <div className="flex items-center justify-between gap-1.5 pt-1.5 border-t border-white/10">
                <div className="flex items-center gap-0.5 bg-black/35 rounded-lg px-1.5 py-1 border border-white/10">
                  <span className="text-[10px] font-extrabold text-slate-300 mr-1">Yazı:</span>
                  <button
                    type="button"
                    onClick={() => setFontSize((s) => Math.max(0.7, s - 0.1))}
                    className="w-6 h-6 rounded hover:bg-white/15 active:scale-95 flex items-center justify-center font-black text-[11px] cursor-pointer"
                    title="Yazıyı Küçült"
                  >
                    A-
                  </button>
                  <span className="text-[11px] font-black min-w-8 text-center text-amber-300">
                    %{Math.round(fontSize * 100)}
                  </span>
                  <button
                    type="button"
                    onClick={() => setFontSize((s) => Math.min(3.0, s + 0.1))}
                    className="w-6 h-6 rounded hover:bg-white/15 active:scale-95 flex items-center justify-center font-black text-[11px] cursor-pointer"
                    title="Yazıyı Büyüt"
                  >
                    A+
                  </button>
                </div>

                <div className="flex items-center gap-0.5 bg-black/35 rounded-lg px-1.5 py-1 border border-white/10">
                  <span className="text-[10px] font-extrabold text-slate-300 mr-1">Izgara:</span>
                  <button
                    type="button"
                    onClick={() => setGridScale((s) => Math.max(0.7, s - 0.1))}
                    className="w-6 h-6 rounded hover:bg-white/15 active:scale-95 flex items-center justify-center cursor-pointer"
                    title="Izgarayı Küçült"
                  >
                    <Minus className="w-3 h-3" />
                  </button>
                  <span className="text-[11px] font-black min-w-8 text-center text-sky-300">
                    %{Math.round(gridScale * 100)}
                  </span>
                  <button
                    type="button"
                    onClick={() => setGridScale((s) => Math.min(1.5, s + 0.1))}
                    className="w-6 h-6 rounded hover:bg-white/15 active:scale-95 flex items-center justify-center cursor-pointer"
                    title="Izgarayı Büyüt"
                  >
                    <Plus className="w-3 h-3" />
                  </button>
                </div>

                <button
                  type="button"
                  onClick={() => {
                    setFontSize(typeof window !== 'undefined' && window.innerWidth >= 1024 ? 1.55 : 1.35);
                    setGridScale(1.0);
                  }}
                  className="w-7 h-7 rounded-lg bg-black/35 hover:bg-white/15 active:scale-95 border border-white/10 flex items-center justify-center text-slate-300 hover:text-white cursor-pointer"
                  title="Varsayılan Boyutlara Dön"
                >
                  <RotateCcw className="w-3.5 h-3.5" />
                </button>
              </div>
            </div>
          </div>
        )}
      </div>
    </div>
  );
}
