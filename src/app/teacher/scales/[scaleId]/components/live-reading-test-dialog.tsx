'use client';

import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  Dialog,
  DialogClose,
  DialogContent,
  DialogDescription,
  DialogTitle,
} from '@/components/ui/dialog';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Badge } from '@/components/ui/badge';
import { ScrollArea } from '@/components/ui/scroll-area';
import { UserAvatar } from '@/components/user-avatar';
import { cn } from '@/lib/utils';
import type { EvaluationScale, ScaleEntry, UserProfile } from '@/lib/types';
import {
  ArrowRight,
  BookOpen,
  Check,
  ChevronDown,
  ChevronLeft,
  ChevronRight,
  ClipboardList,
  LayoutGrid,
  Loader2,
  Maximize2,
  Minimize2,
  RotateCcw,
  Save,
  Search,
  Shuffle,
  Sparkles,
  Trash2,
  Users,
  Volume2,
  VolumeX,
  X,
} from 'lucide-react';

export const isArabicText = (text?: string): boolean => {
  if (!text) return false;
  return /[\u0600-\u06FF\u0750-\u077F\u08A0-\u08FF\uFB50-\uFDFF\uFE70-\uFEFF]/.test(text);
};

const playTone = (type: 'correct' | 'help' | 'wrong') => {
  try {
    const AudioCtx = window.AudioContext || (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext;
    if (!AudioCtx) return;
    const ctx = new AudioCtx();
    const osc = ctx.createOscillator();
    const gain = ctx.createGain();
    osc.connect(gain);
    gain.connect(ctx.destination);

    const now = ctx.currentTime;
    if (type === 'correct') {
      osc.type = 'sine';
      osc.frequency.setValueAtTime(523.25, now);
      osc.frequency.exponentialRampToValueAtTime(783.99, now + 0.12);
      gain.gain.setValueAtTime(0.11, now);
      gain.gain.exponentialRampToValueAtTime(0.001, now + 0.2);
      osc.start(now);
      osc.stop(now + 0.2);
    } else if (type === 'help') {
      osc.type = 'triangle';
      osc.frequency.setValueAtTime(440, now);
      gain.gain.setValueAtTime(0.09, now);
      gain.gain.exponentialRampToValueAtTime(0.001, now + 0.16);
      osc.start(now);
      osc.stop(now + 0.16);
    } else {
      osc.type = 'sawtooth';
      osc.frequency.setValueAtTime(261.63, now);
      osc.frequency.setValueAtTime(196.0, now + 0.08);
      gain.gain.setValueAtTime(0.1, now);
      gain.gain.exponentialRampToValueAtTime(0.001, now + 0.24);
      osc.start(now);
      osc.stop(now + 0.24);
    }
  } catch {
    // Audio policy ignore
  }
};

function getSessionStatuses(
  entry: ScaleEntry | undefined,
  activeSessionId: string
): Record<string, '+' | '-' | 'o' | null> {
  const sessionData = entry?.history?.[activeSessionId];
  if (sessionData?.statuses) return sessionData.statuses;
  if (activeSessionId === '1' && entry?.statuses) return entry.statuses;
  return {};
}

export type LiveReadingTestDialogProps = {
  isOpen: boolean;
  onOpenChange: (open: boolean) => void;
  scale: EvaluationScale;
  students: UserProfile[];
  activeSessionId: string;
  entries: { [studentId: string]: ScaleEntry };
  onStatusChange: (studentId: string, columnId: string, status: ('+' | '-' | 'o') | null) => void;
  onBatchStatusChange: (studentId: string, statusMap: { [columnId: string]: ('+' | '-' | 'o') | null }) => void;
  onSave: () => Promise<void>;
  isSaving: boolean;
  isDirty?: boolean;
};

/**
 * Kontrol listesi ölçekleri için açık temalı, akıllı tahta ve birebir okuma/test modu penceresi.
 */
export function LiveReadingTestDialog({
  isOpen,
  onOpenChange,
  scale,
  students,
  activeSessionId,
  entries,
  onStatusChange,
  onBatchStatusChange,
  onSave,
  isSaving,
  isDirty = false,
}: LiveReadingTestDialogProps) {
  const [studentIndex, setStudentIndex] = useState(0);
  const [columnIndex, setColumnIndex] = useState(0);
  const [mode, setMode] = useState<'flashcard' | 'grid'>('flashcard');
  const [isShuffled, setIsShuffled] = useState(false);
  const [autoAdvance, setAutoAdvance] = useState(true);
  const [soundEnabled, setSoundEnabled] = useState(true);
  const [gridFilter, setGridFilter] = useState<'all' | '+' | '-' | 'o' | 'empty'>('all');
  const [shuffledIndices, setShuffledIndices] = useState<number[]>([]);
  const [isStudentDrawerOpen, setIsStudentDrawerOpen] = useState(false);
  const [studentSearch, setStudentSearch] = useState('');

  const [isFullscreen, setIsFullscreen] = useState(false);
  const modalRef = useRef<HTMLDivElement | null>(null);

  const toggleFullscreen = useCallback(() => {
    if (!document.fullscreenElement) {
      modalRef.current?.requestFullscreen?.().catch(() => {});
      setIsFullscreen(true);
    } else {
      document.exitFullscreen?.().catch(() => {});
      setIsFullscreen(false);
    }
  }, []);

  useEffect(() => {
    const handleFullscreenChange = () => {
      setIsFullscreen(Boolean(document.fullscreenElement));
    };
    document.addEventListener('fullscreenchange', handleFullscreenChange);
    document.addEventListener('webkitfullscreenchange', handleFullscreenChange);
    return () => {
      document.removeEventListener('fullscreenchange', handleFullscreenChange);
      document.removeEventListener('webkitfullscreenchange', handleFullscreenChange);
    };
  }, []);

  const columns = useMemo(() => scale.columns || [], [scale.columns]);

  useEffect(() => {
    if (studentIndex >= students.length && students.length > 0) {
      setStudentIndex(students.length - 1);
    }
  }, [students.length, studentIndex]);

  useEffect(() => {
    if (columns.length > 0) {
      const indices = columns.map((_, i) => i);
      if (isShuffled) {
        for (let i = indices.length - 1; i > 0; i--) {
          const j = Math.floor(Math.random() * (i + 1));
          [indices[i], indices[j]] = [indices[j], indices[i]];
        }
      }
      setShuffledIndices(indices);
      setColumnIndex(0);
    }
  }, [isShuffled, columns]);

  useEffect(() => {
    if (!isOpen) {
      setIsStudentDrawerOpen(false);
      setStudentSearch('');
    }
  }, [isOpen]);

  const currentStudent = students[studentIndex];

  const actualColumnIndex = useMemo(() => {
    if (!columns.length) return 0;
    if (isShuffled && shuffledIndices.length === columns.length) {
      return shuffledIndices[columnIndex] ?? 0;
    }
    return columnIndex;
  }, [columns.length, isShuffled, shuffledIndices, columnIndex]);

  const currentColumn = columns[actualColumnIndex];

  const studentStatuses = useMemo(
    () => (currentStudent ? getSessionStatuses(entries[currentStudent.uid], activeSessionId) : {}),
    [entries, currentStudent, activeSessionId]
  );

  const currentStatus = currentColumn ? studentStatuses[currentColumn.id] || null : null;

  const stats = useMemo(() => {
    let plus = 0;
    let minus = 0;
    let help = 0;
    const total = columns.length;
    columns.forEach((col) => {
      const st = studentStatuses[col.id];
      if (st === '+') plus++;
      else if (st === '-') minus++;
      else if (st === 'o') help++;
    });
    const completed = plus + minus + help;
    const percent = total > 0 ? Math.round((plus / total) * 100) : 0;
    return { plus, minus, help, total, completed, percent };
  }, [columns, studentStatuses]);

  const handleMarkColumn = useCallback(
    (columnId: string, status: ('+' | '-' | 'o') | null, advanceCard = false) => {
      if (!currentStudent) return;
      onStatusChange(currentStudent.uid, columnId, status);

      if (soundEnabled && status) {
        if (status === '+') playTone('correct');
        else if (status === 'o') playTone('help');
        else playTone('wrong');
      }

      if (advanceCard && autoAdvance && status !== null && columns.length > 0) {
        setColumnIndex((prev) => (prev + 1) % columns.length);
      }
    },
    [currentStudent, onStatusChange, soundEnabled, autoAdvance, columns.length]
  );

  const handleMarkCurrent = useCallback(
    (status: ('+' | '-' | 'o') | null) => {
      if (!currentColumn) return;
      handleMarkColumn(currentColumn.id, status, true);
    },
    [currentColumn, handleMarkColumn]
  );

  const goToNextStudent = useCallback(() => {
    setStudentIndex((prev) => Math.min(students.length - 1, prev + 1));
    setColumnIndex(0);
  }, [students.length]);

  const goToNextPendingStudent = useCallback(() => {
    if (students.length <= 1 || columns.length === 0) return;
    for (let offset = 1; offset <= students.length; offset++) {
      const idx = (studentIndex + offset) % students.length;
      const st = getSessionStatuses(entries[students[idx].uid], activeSessionId);
      const done = Object.values(st).filter((v) => v !== null && v !== undefined).length;
      if (done < columns.length) {
        setStudentIndex(idx);
        setColumnIndex(0);
        return;
      }
    }
    // Hepsi tamamlandıysa sıradaki öğrenciye geç
    goToNextStudent();
  }, [students, columns.length, studentIndex, entries, activeSessionId, goToNextStudent]);

  useEffect(() => {
    if (!isOpen) return;

    const handleKeyDown = (e: KeyboardEvent) => {
      if (['INPUT', 'TEXTAREA', 'SELECT'].includes((e.target as HTMLElement)?.tagName)) {
        return;
      }

      if (e.key === 'm' || e.key === 'M') {
        e.preventDefault();
        setSoundEnabled((prev) => !prev);
        return;
      }

      if (e.key === 'f' || e.key === 'F') {
        e.preventDefault();
        toggleFullscreen();
        return;
      }

      if (e.key === '[') {
        e.preventDefault();
        setStudentIndex((prev) => Math.max(0, prev - 1));
        setColumnIndex(0);
        return;
      }

      if (e.key === ']') {
        e.preventDefault();
        goToNextStudent();
        return;
      }

      if (mode === 'flashcard') {
        if (e.key === '1' || e.key === 'ArrowRight') {
          e.preventDefault();
          handleMarkCurrent('+');
        } else if (e.key === '2' || e.key === 'ArrowDown') {
          e.preventDefault();
          handleMarkCurrent('o');
        } else if (e.key === '3' || e.key === 'ArrowLeft') {
          e.preventDefault();
          handleMarkCurrent('-');
        } else if (e.key === ' ' || e.key === 'Enter') {
          e.preventDefault();
          setColumnIndex((prev) => (prev + 1) % columns.length);
        } else if (e.key === 'Backspace') {
          e.preventDefault();
          setColumnIndex((prev) => (prev - 1 + columns.length) % columns.length);
        } else if (e.key === '0') {
          e.preventDefault();
          handleMarkCurrent(null);
        }
      }
    };

    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [isOpen, mode, handleMarkCurrent, toggleFullscreen, goToNextStudent, columns.length]);

  const filteredStudents = useMemo(() => {
    const q = studentSearch.trim().toLocaleLowerCase('tr-TR');
    if (!q) return students;
    return students.filter(
      (s) =>
        s.displayName?.toLocaleLowerCase('tr-TR').includes(q) ||
        s.class?.toLocaleLowerCase('tr-TR').includes(q)
    );
  }, [students, studentSearch]);

  const filteredGridColumns = useMemo(() => {
    if (gridFilter === 'all') return columns;
    return columns.filter((col) => {
      const st = studentStatuses[col.id] || null;
      if (gridFilter === 'empty') return st === null;
      return st === gridFilter;
    });
  }, [columns, studentStatuses, gridFilter]);

  if (!currentStudent || columns.length === 0) {
    return (
      <Dialog open={isOpen} onOpenChange={onOpenChange}>
        <DialogContent className="max-w-md bg-white border-slate-200 text-slate-900 text-center p-8 rounded-3xl">
          <DialogTitle className="text-lg font-black">Canlı Test Modu</DialogTitle>
          <DialogDescription className="text-slate-500 mt-2 text-sm">
            Test edilecek öğrenci veya kriter bulunamadı.
          </DialogDescription>
          <DialogClose asChild>
            <Button className="mt-4 bg-indigo-600 hover:bg-indigo-500 text-white rounded-xl cursor-pointer">
              Kapat
            </Button>
          </DialogClose>
        </DialogContent>
      </Dialog>
    );
  }

  const isArabic = isArabicText(currentColumn?.name);
  const progressRatio = stats.total > 0 ? Math.round((stats.completed / stats.total) * 100) : 0;

  return (
    <Dialog open={isOpen} onOpenChange={onOpenChange}>
      <DialogContent
        ref={modalRef}
        className={cn(
          'bg-slate-50 border border-slate-200 text-slate-900 p-0 overflow-hidden flex flex-col shadow-2xl',
          isFullscreen
            ? 'fixed inset-0 w-screen h-screen max-w-none max-h-none rounded-none border-none z-[100]'
            : 'w-[98vw] max-w-[1440px] h-[94vh] rounded-3xl'
        )}
      >
        {/* 1. ÜST ARAÇ ÇUBUĞU */}
        <div className="bg-white border-b border-slate-200 px-4 sm:px-6 py-3 flex flex-wrap items-center justify-between gap-3 shrink-0">
          <div className="flex items-center gap-3 min-w-0">
            <span className="w-9 h-9 rounded-xl bg-teal-600 text-white flex items-center justify-center shadow-xs shrink-0">
              <Sparkles className="w-4 h-4" />
            </span>
            <div className="min-w-0">
              <div className="flex items-center gap-2">
                <DialogTitle className="text-sm sm:text-base font-black text-slate-900 truncate">
                  Canlı Test Modu
                </DialogTitle>
                <Badge className="bg-indigo-50 text-indigo-700 border border-indigo-200 text-[11px] font-bold">
                  {activeSessionId}. Oturum
                </Badge>
                {isDirty && (
                  <Badge variant="outline" className="bg-amber-50 text-amber-700 border-amber-300 text-[11px] font-bold hidden sm:inline-flex">
                    Kaydedilmedi
                  </Badge>
                )}
              </div>
              <DialogDescription className="text-xs text-slate-500 truncate">
                {scale.name.split(' (')[0]?.trim()}
              </DialogDescription>
            </div>
          </div>

          {/* Mod Geçişi */}
          <div className="flex items-center bg-slate-100 p-1 rounded-2xl border border-slate-200">
            <button
              type="button"
              onClick={() => setMode('flashcard')}
              className={cn(
                'px-3.5 py-1.5 rounded-xl text-xs font-bold transition-all flex items-center gap-1.5 cursor-pointer',
                mode === 'flashcard'
                  ? 'bg-indigo-600 text-white shadow-xs'
                  : 'text-slate-600 hover:text-slate-900'
              )}
            >
              <BookOpen className="w-3.5 h-3.5" /> Kart Modu
            </button>
            <button
              type="button"
              onClick={() => setMode('grid')}
              className={cn(
                'px-3.5 py-1.5 rounded-xl text-xs font-bold transition-all flex items-center gap-1.5 cursor-pointer',
                mode === 'grid'
                  ? 'bg-indigo-600 text-white shadow-xs'
                  : 'text-slate-600 hover:text-slate-900'
              )}
            >
              <LayoutGrid className="w-3.5 h-3.5" /> Tüm Liste ({columns.length})
            </button>
          </div>

          {/* Sağ Araçlar */}
          <div className="flex items-center gap-1.5 sm:gap-2">
            <Button
              type="button"
              size="icon"
              variant="outline"
              onClick={() => setSoundEnabled((prev) => !prev)}
              className={cn(
                'h-9 w-9 rounded-xl cursor-pointer',
                soundEnabled
                  ? 'border-emerald-200 bg-emerald-50 text-emerald-700 hover:bg-emerald-100'
                  : 'border-slate-200 bg-white text-slate-400 hover:text-slate-700'
              )}
              title={soundEnabled ? 'Ses Açık [M]' : 'Ses Kapalı [M]'}
            >
              {soundEnabled ? <Volume2 className="w-4 h-4" /> : <VolumeX className="w-4 h-4" />}
            </Button>

            <Button
              type="button"
              size="icon"
              variant="outline"
              onClick={toggleFullscreen}
              className={cn(
                'h-9 w-9 rounded-xl cursor-pointer',
                isFullscreen
                  ? 'border-indigo-300 bg-indigo-50 text-indigo-700'
                  : 'border-slate-200 bg-white text-slate-600 hover:bg-slate-50'
              )}
              title={isFullscreen ? 'Tam Ekrandan Çık [F]' : 'Tam Ekran [F]'}
            >
              {isFullscreen ? <Minimize2 className="w-4 h-4" /> : <Maximize2 className="w-4 h-4" />}
            </Button>

            <Button
              type="button"
              size="sm"
              onClick={() => onSave()}
              disabled={isSaving}
              className={cn(
                'font-bold h-9 px-3.5 text-xs rounded-xl cursor-pointer shadow-xs',
                isDirty
                  ? 'bg-amber-500 hover:bg-amber-600 text-white'
                  : 'bg-emerald-600 hover:bg-emerald-500 text-white'
              )}
            >
              {isSaving ? <Loader2 className="w-3.5 h-3.5 animate-spin mr-1.5" /> : <Save className="w-3.5 h-3.5 mr-1.5" />}
              Kaydet
            </Button>

            <DialogClose asChild>
              <Button
                type="button"
                size="icon"
                variant="ghost"
                className="h-9 w-9 text-slate-500 hover:text-slate-900 hover:bg-slate-100 rounded-xl cursor-pointer"
                title="Kapat"
              >
                <X className="w-4 h-4" />
              </Button>
            </DialogClose>
          </div>
        </div>

        {/* 2. ÖĞRENCİ SEÇİMİ VE ÖZET BARI */}
        <div className="bg-white/90 border-b border-slate-200 px-4 sm:px-6 py-2.5 flex flex-wrap items-center justify-between gap-3 shrink-0 relative">
          <div className="flex flex-wrap items-center gap-2">
            <Button
              type="button"
              variant="outline"
              size="sm"
              onClick={() => {
                setStudentIndex((prev) => Math.max(0, prev - 1));
                setColumnIndex(0);
              }}
              disabled={studentIndex === 0}
              className="h-9 px-2.5 rounded-xl border-slate-200 bg-white text-slate-700 cursor-pointer disabled:opacity-35 text-xs font-bold"
              title="Önceki Öğrenci [ [ ]"
            >
              <ChevronLeft className="w-4 h-4 sm:mr-1" />
              <span className="hidden sm:inline">Önceki</span>
            </Button>

            {/* Dahili Öğrenci Seçici (Fullscreen uyumlu!) */}
            <button
              type="button"
              onClick={() => setIsStudentDrawerOpen((prev) => !prev)}
              className={cn(
                'flex items-center gap-2.5 px-3 py-1.5 rounded-2xl border transition-all text-left cursor-pointer',
                isStudentDrawerOpen
                  ? 'bg-indigo-50 border-indigo-400 ring-1 ring-indigo-200'
                  : 'bg-slate-50 hover:bg-white border-slate-200 hover:border-indigo-300'
              )}
              title="Öğrenci listesini aç"
            >
              <div className="relative shrink-0">
                <UserAvatar user={currentStudent} className="h-8 w-8 border border-indigo-200" />
                <span className="absolute -bottom-1 -right-1 w-4 h-4 rounded-full bg-indigo-600 text-white text-[9px] font-black flex items-center justify-center">
                  {studentIndex + 1}
                </span>
              </div>
              <div className="min-w-0">
                <div className="flex items-center gap-1.5">
                  <span className="font-black text-xs sm:text-sm text-slate-900 truncate max-w-[160px] sm:max-w-[220px]">
                    {currentStudent.displayName}
                  </span>
                  <ChevronDown className="w-3.5 h-3.5 text-slate-400 shrink-0" />
                </div>
                <p className="text-[11px] font-semibold text-slate-500">
                  {stats.completed}/{stats.total} değerlendirildi ({students.length} öğrenci)
                </p>
              </div>
            </button>

            <Button
              type="button"
              variant="outline"
              size="sm"
              onClick={goToNextStudent}
              disabled={studentIndex >= students.length - 1}
              className="h-9 px-2.5 rounded-xl border-slate-200 bg-white text-slate-700 cursor-pointer disabled:opacity-35 text-xs font-bold"
              title="Sonraki Öğrenci [ ] ]"
            >
              <span className="hidden sm:inline">Sonraki</span>
              <ChevronRight className="w-4 h-4 sm:ml-1" />
            </Button>

            {students.length > 1 && (
              <Button
                type="button"
                variant="outline"
                size="sm"
                onClick={goToNextPendingStudent}
                className="h-9 px-3 rounded-xl border-indigo-200 bg-indigo-50 text-indigo-700 hover:bg-indigo-100 cursor-pointer text-xs font-bold hidden md:inline-flex"
                title="Henüz tamamlanmamış sıradaki öğrenciye geç"
              >
                Sıradaki Bekleyen <ArrowRight className="w-3.5 h-3.5 ml-1" />
              </Button>
            )}
          </div>

          {/* Anlık Başarı Rozetleri */}
          <div className="flex items-center gap-2 ml-auto">
            <div className="flex items-center gap-2 bg-slate-100 border border-slate-200 px-3 py-1.5 rounded-xl text-xs font-bold">
              <span className="text-emerald-700 flex items-center gap-1">
                <Check className="w-3.5 h-3.5 stroke-[3]" /> {stats.plus}
              </span>
              <span className="text-slate-300">•</span>
              <span className="text-amber-700 flex items-center gap-1">
                <ClipboardList className="w-3.5 h-3.5" /> {stats.help}
              </span>
              <span className="text-slate-300">•</span>
              <span className="text-rose-700 flex items-center gap-1">
                <X className="w-3.5 h-3.5 stroke-[3]" /> {stats.minus}
              </span>
            </div>

            <Badge
              className={cn(
                'text-xs font-black px-3 py-1 rounded-xl border-0',
                stats.percent >= 85
                  ? 'bg-emerald-600 text-white'
                  : stats.percent >= 70
                  ? 'bg-amber-500 text-white'
                  : stats.percent >= 50
                  ? 'bg-orange-500 text-white'
                  : 'bg-rose-600 text-white'
              )}
            >
              %{stats.percent} Başarı
            </Badge>
          </div>

          {/* DAHİLİ ÖĞRENCİ SEÇİM PANELİ (Tam Ekranda da Kesintisiz Çalışır) */}
          {isStudentDrawerOpen && (
            <div className="absolute left-4 sm:left-6 top-full mt-1.5 w-[calc(100%-2rem)] sm:w-96 bg-white border-2 border-indigo-200 rounded-2xl shadow-xl p-3 z-50 space-y-2.5 animate-in fade-in slide-in-from-top-1 duration-150">
              <div className="flex items-center justify-between border-b border-slate-100 pb-2">
                <span className="text-xs font-black text-indigo-700 flex items-center gap-1.5">
                  <Users className="w-3.5 h-3.5" /> Öğrenci Seç ({students.length})
                </span>
                <button
                  type="button"
                  onClick={() => setIsStudentDrawerOpen(false)}
                  className="text-slate-400 hover:text-slate-700 p-1 rounded-lg cursor-pointer"
                >
                  <X className="w-4 h-4" />
                </button>
              </div>

              <div className="relative">
                <Search className="w-3.5 h-3.5 absolute left-2.5 top-1/2 -translate-y-1/2 text-slate-400" />
                <Input
                  value={studentSearch}
                  onChange={(e) => setStudentSearch(e.target.value)}
                  placeholder="Öğrenci adı ara..."
                  className="h-9 pl-8 text-xs bg-slate-50 border-slate-200 rounded-xl"
                />
              </div>

              <ScrollArea className="h-60 pr-1">
                <div className="space-y-1">
                  {filteredStudents.map((student) => {
                    const originalIdx = students.findIndex((s) => s.uid === student.uid);
                    const stMap = getSessionStatuses(entries[student.uid], activeSessionId);
                    const doneCount = Object.values(stMap).filter((v) => v !== null && v !== undefined).length;
                    const isCurrent = originalIdx === studentIndex;

                    return (
                      <button
                        key={student.uid}
                        type="button"
                        onClick={() => {
                          setStudentIndex(originalIdx);
                          setColumnIndex(0);
                          setIsStudentDrawerOpen(false);
                        }}
                        className={cn(
                          'w-full flex items-center justify-between p-2 rounded-xl text-left text-xs transition-all cursor-pointer',
                          isCurrent
                            ? 'bg-indigo-600 text-white font-bold shadow-xs'
                            : 'hover:bg-slate-100 text-slate-700'
                        )}
                      >
                        <div className="flex items-center gap-2 min-w-0">
                          <span className={cn('text-[11px] font-mono w-5 text-right', isCurrent ? 'text-indigo-100' : 'text-slate-400')}>
                            {originalIdx + 1}.
                          </span>
                          <UserAvatar user={student} className="h-6 w-6 shrink-0" />
                          <span className="truncate">{student.displayName}</span>
                        </div>
                        <Badge
                          variant="outline"
                          className={cn(
                            'text-[10px] px-1.5 py-0 h-5 shrink-0',
                            isCurrent
                              ? 'border-white/30 bg-white/15 text-white'
                              : doneCount === columns.length
                              ? 'border-emerald-200 bg-emerald-50 text-emerald-700'
                              : 'border-slate-200 bg-white text-slate-600'
                          )}
                        >
                          {doneCount}/{columns.length}
                        </Badge>
                      </button>
                    );
                  })}
                </div>
              </ScrollArea>
            </div>
          )}
        </div>

        {/* 3. ANA ÇALIŞMA ALANI */}
        <div
          className="flex-1 overflow-hidden p-3 sm:p-5 flex flex-col min-h-0"
          onClick={() => {
            if (isStudentDrawerOpen) setIsStudentDrawerOpen(false);
          }}
        >
          {mode === 'flashcard' ? (
            <div className="flex-1 flex flex-col justify-between max-w-4xl mx-auto w-full gap-3 min-h-0">
              {/* Kart Ayar & İlerleme Satırı */}
              <div className="flex flex-wrap items-center justify-between gap-2 px-1 shrink-0">
                <div className="flex items-center gap-2 text-xs">
                  <span className="font-black text-indigo-700">
                    Kriter {columnIndex + 1} / {columns.length}
                  </span>
                  <div className="w-24 sm:w-32 h-2 bg-slate-200 rounded-full overflow-hidden">
                    <div
                      className="h-full bg-indigo-600 transition-all duration-300"
                      style={{ width: `${progressRatio}%` }}
                    />
                  </div>
                  {isShuffled && (
                    <Badge variant="outline" className="text-[10px] bg-purple-50 text-purple-700 border-purple-200">
                      Karışık
                    </Badge>
                  )}
                </div>

                <div className="flex items-center gap-4 text-xs text-slate-600">
                  <label className="flex items-center gap-1.5 cursor-pointer select-none font-semibold hover:text-slate-900">
                    <input
                      type="checkbox"
                      checked={isShuffled}
                      onChange={(e) => setIsShuffled(e.target.checked)}
                      className="rounded border-slate-300 text-purple-600 h-4 w-4"
                    />
                    <Shuffle className="w-3.5 h-3.5 text-purple-600" />
                    <span>Karışık Sıra</span>
                  </label>
                  <label className="flex items-center gap-1.5 cursor-pointer select-none font-semibold hover:text-slate-900">
                    <input
                      type="checkbox"
                      checked={autoAdvance}
                      onChange={(e) => setAutoAdvance(e.target.checked)}
                      className="rounded border-slate-300 text-emerald-600 h-4 w-4"
                    />
                    <span>Otomatik İlerle</span>
                  </label>
                </div>
              </div>

              {/* Sahne Kartı */}
              <div
                className={cn(
                  'flex-1 rounded-3xl border-2 bg-white flex flex-col items-center justify-center relative p-6 sm:p-8 shadow-sm transition-all min-h-[210px] overflow-hidden',
                  currentStatus === '+'
                    ? 'border-emerald-400 bg-emerald-50/40'
                    : currentStatus === '-'
                    ? 'border-rose-400 bg-rose-50/40'
                    : currentStatus === 'o'
                    ? 'border-amber-400 bg-amber-50/40'
                    : 'border-slate-200'
                )}
              >
                <div className="absolute top-4 left-4">
                  <Badge variant="outline" className="bg-slate-100 border-slate-200 text-slate-600 font-mono text-xs">
                    #{actualColumnIndex + 1}
                  </Badge>
                </div>

                <div className="absolute top-4 right-4">
                  {currentStatus === '+' && (
                    <Badge className="bg-emerald-600 text-white font-black px-3 py-1 text-xs flex items-center gap-1 border-0">
                      <Check className="w-3.5 h-3.5 stroke-[3]" /> DOĞRU
                    </Badge>
                  )}
                  {currentStatus === '-' && (
                    <Badge className="bg-rose-600 text-white font-black px-3 py-1 text-xs flex items-center gap-1 border-0">
                      <X className="w-3.5 h-3.5 stroke-[3]" /> TEKRAR
                    </Badge>
                  )}
                  {currentStatus === 'o' && (
                    <Badge className="bg-amber-500 text-white font-black px-3 py-1 text-xs flex items-center gap-1 border-0">
                      <ClipboardList className="w-3.5 h-3.5" /> YARDIMLA
                    </Badge>
                  )}
                  {!currentStatus && (
                    <Badge variant="outline" className="text-slate-500 border-slate-200 bg-slate-50 text-xs">
                      Bekliyor
                    </Badge>
                  )}
                </div>

                <button
                  type="button"
                  onClick={() => setColumnIndex((prev) => (prev - 1 + columns.length) % columns.length)}
                  className="absolute left-3 top-1/2 -translate-y-1/2 w-10 h-10 rounded-xl bg-slate-100 hover:bg-slate-200 border border-slate-200 flex items-center justify-center text-slate-600 hover:text-slate-900 transition-colors cursor-pointer"
                  title="Önceki [Backspace]"
                >
                  <ChevronLeft className="w-5 h-5" />
                </button>

                <button
                  type="button"
                  onClick={() => setColumnIndex((prev) => (prev + 1) % columns.length)}
                  className="absolute right-3 top-1/2 -translate-y-1/2 w-10 h-10 rounded-xl bg-slate-100 hover:bg-slate-200 border border-slate-200 flex items-center justify-center text-slate-600 hover:text-slate-900 transition-colors cursor-pointer"
                  title="Sonraki [Space]"
                >
                  <ChevronRight className="w-5 h-5" />
                </button>

                <div className="text-center select-none px-10 z-10">
                  <div
                    className={cn(
                      'font-bold text-slate-900',
                      isArabic
                        ? 'text-8xl sm:text-9xl md:text-[10rem] font-serif leading-none py-1'
                        : 'text-2xl sm:text-4xl md:text-5xl font-black leading-snug'
                    )}
                  >
                    {currentColumn?.name}
                  </div>
                </div>

                <div className="absolute bottom-3 inset-x-4 flex items-center justify-between text-xs">
                  <button
                    type="button"
                    onClick={() => handleMarkCurrent(null)}
                    className="inline-flex items-center gap-1 text-slate-500 hover:text-slate-800 font-semibold px-2 py-1 rounded-lg hover:bg-slate-100 cursor-pointer"
                  >
                    <RotateCcw className="w-3.5 h-3.5" /> Sıfırla [0]
                  </button>
                  <span className="text-[11px] text-slate-400 hidden sm:inline">
                    [Space]: Geç • [ [ / ] ]: Öğrenci Değiştir • [F]: Tam Ekran
                  </span>
                  <button
                    type="button"
                    onClick={() => setColumnIndex((prev) => (prev + 1) % columns.length)}
                    className="inline-flex items-center gap-1 text-indigo-600 hover:text-indigo-800 font-bold px-2 py-1 rounded-lg hover:bg-indigo-50 cursor-pointer"
                  >
                    Pas Geç <ChevronRight className="w-3.5 h-3.5" />
                  </button>
                </div>
              </div>

              {/* 3 Ergonomik Puanlama Butonu */}
              <div className="grid grid-cols-3 gap-2.5 sm:gap-3 shrink-0">
                <Button
                  type="button"
                  onClick={() => handleMarkCurrent('+')}
                  className={cn(
                    'h-14 sm:h-16 rounded-2xl font-black transition-all flex flex-col items-center justify-center gap-0.5 cursor-pointer border-2 border-b-[4px]',
                    currentStatus === '+'
                      ? 'bg-emerald-600 hover:bg-emerald-500 text-white border-emerald-700 shadow-md'
                      : 'bg-white hover:bg-emerald-50 text-emerald-700 border-emerald-200 border-b-emerald-300'
                  )}
                >
                  <span className="flex items-center gap-1.5 text-sm sm:text-lg font-black">
                    <Check className="w-5 h-5 stroke-[3]" /> DOĞRU
                  </span>
                  <span className={cn('text-[10px] font-mono', currentStatus === '+' ? 'text-emerald-100' : 'text-emerald-600/80')}>
                    [ 1 ] veya Sağ Ok
                  </span>
                </Button>

                <Button
                  type="button"
                  onClick={() => handleMarkCurrent('o')}
                  className={cn(
                    'h-14 sm:h-16 rounded-2xl font-black transition-all flex flex-col items-center justify-center gap-0.5 cursor-pointer border-2 border-b-[4px]',
                    currentStatus === 'o'
                      ? 'bg-amber-500 hover:bg-amber-400 text-white border-amber-600 shadow-md'
                      : 'bg-white hover:bg-amber-50 text-amber-700 border-amber-200 border-b-amber-300'
                  )}
                >
                  <span className="flex items-center gap-1.5 text-sm sm:text-lg font-black">
                    <ClipboardList className="w-4 h-4" /> YARDIMLA
                  </span>
                  <span className={cn('text-[10px] font-mono', currentStatus === 'o' ? 'text-amber-100' : 'text-amber-600/80')}>
                    [ 2 ] veya Aşağı Ok
                  </span>
                </Button>

                <Button
                  type="button"
                  onClick={() => handleMarkCurrent('-')}
                  className={cn(
                    'h-14 sm:h-16 rounded-2xl font-black transition-all flex flex-col items-center justify-center gap-0.5 cursor-pointer border-2 border-b-[4px]',
                    currentStatus === '-'
                      ? 'bg-rose-600 hover:bg-rose-500 text-white border-rose-700 shadow-md'
                      : 'bg-white hover:bg-rose-50 text-rose-700 border-rose-200 border-b-rose-300'
                  )}
                >
                  <span className="flex items-center gap-1.5 text-sm sm:text-lg font-black">
                    <X className="w-5 h-5 stroke-[3]" /> TEKRAR
                  </span>
                  <span className={cn('text-[10px] font-mono', currentStatus === '-' ? 'text-rose-100' : 'text-rose-600/80')}>
                    [ 3 ] veya Sol Ok
                  </span>
                </Button>
              </div>

              {/* Hızlı Kriter / Harf Atlama Şeridi */}
              <div className="bg-white border border-slate-200 rounded-2xl p-2 shrink-0">
                <div className="flex items-center gap-1.5 overflow-x-auto pb-0.5">
                  {columns.map((col, idx) => {
                    const st = studentStatuses[col.id] || null;
                    const isActive = idx === actualColumnIndex;
                    const isColArabic = isArabicText(col.name);

                    return (
                      <button
                        key={col.id}
                        type="button"
                        onClick={() => {
                          if (isShuffled) {
                            const pos = shuffledIndices.indexOf(idx);
                            setColumnIndex(pos !== -1 ? pos : idx);
                          } else {
                            setColumnIndex(idx);
                          }
                        }}
                        className={cn(
                          'h-9 min-w-[36px] px-2.5 rounded-xl flex items-center justify-center font-bold transition-all relative shrink-0 cursor-pointer border',
                          isActive
                            ? 'bg-indigo-600 text-white border-indigo-600 shadow-xs scale-105'
                            : st === '+'
                            ? 'bg-emerald-50 border-emerald-300 text-emerald-800 hover:bg-emerald-100'
                            : st === '-'
                            ? 'bg-rose-50 border-rose-300 text-rose-800 hover:bg-rose-100'
                            : st === 'o'
                            ? 'bg-amber-50 border-amber-300 text-amber-800 hover:bg-amber-100'
                            : 'bg-slate-50 border-slate-200 text-slate-600 hover:bg-slate-100'
                        )}
                        title={`${idx + 1}. ${col.name}`}
                      >
                        <span className={cn(isColArabic ? 'text-base font-serif' : 'text-[11px] truncate max-w-[110px]')}>
                          {col.name}
                        </span>
                      </button>
                    );
                  })}
                </div>
              </div>
            </div>
          ) : (
            /* PANO MODU: TÜM KRİTERLER TEK BAKIŞTA + TEK TIKLA + / o / - BUTONLARI */
            <div className="flex-1 flex flex-col min-h-0 gap-3">
              <div className="bg-white border border-slate-200 rounded-2xl p-2.5 flex flex-wrap items-center justify-between gap-2 shrink-0">
                <div className="flex items-center gap-1.5 overflow-x-auto">
                  {[
                    { key: 'all', label: `Tümü (${columns.length})` },
                    { key: '+', label: `Doğru (${stats.plus})` },
                    { key: 'o', label: `Yardımla (${stats.help})` },
                    { key: '-', label: `Tekrar (${stats.minus})` },
                    { key: 'empty', label: `Bekleyen (${columns.length - stats.completed})` },
                  ].map((item) => (
                    <button
                      key={item.key}
                      type="button"
                      onClick={() => setGridFilter(item.key as typeof gridFilter)}
                      className={cn(
                        'px-3 py-1.5 rounded-xl text-xs font-bold border transition-colors shrink-0 cursor-pointer',
                        gridFilter === item.key
                          ? 'bg-indigo-600 text-white border-indigo-600'
                          : 'bg-slate-50 text-slate-600 border-slate-200 hover:bg-slate-100'
                      )}
                    >
                      {item.label}
                    </button>
                  ))}
                </div>

                <div className="flex items-center gap-2 ml-auto">
                  <Button
                    type="button"
                    size="sm"
                    variant="outline"
                    onClick={() => {
                      const map: { [colId: string]: '+' } = {};
                      columns.forEach((c) => {
                        map[c.id] = '+';
                      });
                      onBatchStatusChange(currentStudent.uid, map);
                      if (soundEnabled) playTone('correct');
                    }}
                    className="h-8 text-xs font-bold border-emerald-200 bg-emerald-50 text-emerald-700 hover:bg-emerald-600 hover:text-white rounded-xl cursor-pointer"
                  >
                    <Check className="w-3.5 h-3.5 mr-1" /> Tümünü Doğru Yap
                  </Button>
                  <Button
                    type="button"
                    size="sm"
                    variant="ghost"
                    onClick={() => {
                      const map: { [colId: string]: null } = {};
                      columns.forEach((c) => {
                        map[c.id] = null;
                      });
                      onBatchStatusChange(currentStudent.uid, map);
                    }}
                    className="h-8 text-xs font-semibold text-slate-500 hover:text-rose-600 hover:bg-rose-50 rounded-xl cursor-pointer"
                  >
                    <Trash2 className="w-3.5 h-3.5 mr-1" /> Temizle
                  </Button>
                </div>
              </div>

              <div className="grid grid-cols-2 sm:grid-cols-3 md:grid-cols-4 lg:grid-cols-5 xl:grid-cols-6 gap-3 overflow-y-auto pr-1 flex-1 min-h-0 content-start">
                {filteredGridColumns.map((col) => {
                  const st = studentStatuses[col.id] || null;
                  const isColArabic = isArabicText(col.name);
                  const originalIdx = columns.findIndex((c) => c.id === col.id);

                  return (
                    <div
                      key={col.id}
                      className={cn(
                        'rounded-2xl border-2 p-3 flex flex-col justify-between gap-2 bg-white transition-all',
                        isFullscreen ? 'min-h-[170px]' : 'min-h-[140px]',
                        st === '+'
                          ? 'border-emerald-400 bg-emerald-50/40'
                          : st === '-'
                          ? 'border-rose-400 bg-rose-50/40'
                          : st === 'o'
                          ? 'border-amber-400 bg-amber-50/40'
                          : 'border-slate-200 hover:border-indigo-300'
                      )}
                    >
                      <div className="flex items-center justify-between text-[11px]">
                        <span className="font-mono font-bold text-slate-400">#{originalIdx + 1}</span>
                        <span
                          className={cn(
                            'font-bold',
                            st === '+'
                              ? 'text-emerald-700'
                              : st === '-'
                              ? 'text-rose-700'
                              : st === 'o'
                              ? 'text-amber-700'
                              : 'text-slate-400'
                          )}
                        >
                          {st === '+' ? 'Doğru' : st === '-' ? 'Tekrar' : st === 'o' ? 'Yardımla' : 'Bekliyor'}
                        </span>
                      </div>

                      <div
                        className={cn(
                          'text-center font-bold text-slate-900 my-auto select-none',
                          isColArabic
                            ? isFullscreen
                              ? 'text-6xl font-serif leading-none'
                              : 'text-4xl font-serif leading-none'
                            : 'text-xs sm:text-sm leading-snug line-clamp-2'
                        )}
                      >
                        {col.name}
                      </div>

                      {/* Tek Tıkla Doğrudan İşaretleme Butonları */}
                      <div className="grid grid-cols-3 gap-1 pt-1 border-t border-slate-100">
                        <button
                          type="button"
                          onClick={() => handleMarkColumn(col.id, st === '+' ? null : '+', false)}
                          className={cn(
                            'h-7 rounded-lg text-xs font-black flex items-center justify-center transition-colors cursor-pointer',
                            st === '+'
                              ? 'bg-emerald-600 text-white'
                              : 'bg-slate-100 text-slate-600 hover:bg-emerald-100 hover:text-emerald-700'
                          )}
                          title="Doğru (+)"
                        >
                          <Check className="w-3.5 h-3.5 stroke-[3]" />
                        </button>
                        <button
                          type="button"
                          onClick={() => handleMarkColumn(col.id, st === 'o' ? null : 'o', false)}
                          className={cn(
                            'h-7 rounded-lg text-xs font-black flex items-center justify-center transition-colors cursor-pointer',
                            st === 'o'
                              ? 'bg-amber-500 text-white'
                              : 'bg-slate-100 text-slate-600 hover:bg-amber-100 hover:text-amber-700'
                          )}
                          title="Yardımla (O)"
                        >
                          O
                        </button>
                        <button
                          type="button"
                          onClick={() => handleMarkColumn(col.id, st === '-' ? null : '-', false)}
                          className={cn(
                            'h-7 rounded-lg text-xs font-black flex items-center justify-center transition-colors cursor-pointer',
                            st === '-'
                              ? 'bg-rose-600 text-white'
                              : 'bg-slate-100 text-slate-600 hover:bg-rose-100 hover:text-rose-700'
                          )}
                          title="Tekrar (-)"
                        >
                          <X className="w-3.5 h-3.5 stroke-[3]" />
                        </button>
                      </div>
                    </div>
                  );
                })}
              </div>
            </div>
          )}
        </div>
      </DialogContent>
    </Dialog>
  );
}
