'use client';

import React, { useState, useMemo, useCallback, useEffect } from 'react';
import {
    Dialog,
    DialogContent,
    DialogHeader,
    DialogTitle,
    DialogDescription
} from '@/components/ui/dialog';
import { Button } from '@/components/ui/button';
import { Badge } from '@/components/ui/badge';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Switch } from '@/components/ui/switch';
import {
    Select,
    SelectContent,
    SelectItem,
    SelectTrigger,
    SelectValue
} from '@/components/ui/select';
import {
    Printer,
    CheckSquare,
    Square,
    Layers,
    Settings2,
    Eye,
    ChevronLeft,
    ChevronRight,
    User,
    Users,
    FileText,
    Sparkles,
    Shuffle,
    CalendarDays,
    GraduationCap,
    Search,
    Target,
    Palette
} from 'lucide-react';
import { cn } from '@/lib/utils';
import {
    ALL_ELIFBA_STAGES,
    DIYANET_ELIFBA_STAGES,
    DIYANET_SECTIONS
} from '@/lib/elifba-curriculum';
import type { QuranStudentProgress } from '@/app/teacher/quran-tracker/actions';
import {
    buildWorksheetPages,
    getStudentActiveStageId,
    renderWorksheetPrintHtml,
    type ColumnDensity,
    type PageOrientation,
    type PrintColorMode,
    type RepetitionCount,
    type WorksheetBuildConfig,
    type WorksheetItemFilter,
    type WorksheetPreset,
    type WorksheetScope,
    type WorksheetStudent
} from './quran-worksheet-builder';

export interface QuranWorksheetPrintDialogProps {
    isOpen: boolean;
    onClose: () => void;
    initialStepId?: string;
    students?: WorksheetStudent[];
    progressMap?: Record<string, QuranStudentProgress>;
    currentClass?: { name: string; branch?: string };
    ambianceTheme?: 'dark' | 'light';
}

export function QuranWorksheetPrintDialog({
    isOpen,
    onClose,
    initialStepId = 'cuz1',
    students = [],
    progressMap = {},
    currentClass,
    ambianceTheme = 'light'
}: QuranWorksheetPrintDialogProps) {
    const isLight = ambianceTheme !== 'dark';

    // 1. Yazdırma Hedefi: Boş Şablon | Tek Öğrenci | Toplu Sınıf
    const [scope, setScope] = useState<WorksheetScope>('blank');
    const [mode, setMode] = useState<'single' | 'multi'>('single');
    const [singleStepId, setSingleStepId] = useState<string>(initialStepId);
    const [selectedStepIds, setSelectedStepIds] = useState<string[]>([initialStepId]);

    // 2. Öğrenci & Sınıf Paketi Seçimleri
    const [selectedStudentUid, setSelectedStudentUid] = useState<string>(students[0]?.uid || '');
    const [batchStudentUids, setBatchStudentUids] = useState<string[]>([]);
    const [batchStudentSearch, setBatchStudentSearch] = useState<string>('');
    const [matchStudentCurrentStep, setMatchStudentCurrentStep] = useState<boolean>(true);

    // Öğrenci listesi güncellendiğinde varsayılan seçimleri ayarla
    useEffect(() => {
        if (students.length > 0 && (!selectedStudentUid || !students.some(s => s.uid === selectedStudentUid))) {
            setSelectedStudentUid(students[0].uid);
        }
    }, [students, selectedStudentUid]);

    // 3. Telafi, Karıştırma & Şablon Ayarları
    const [preset, setPreset] = useState<WorksheetPreset>('reading');
    const [itemFilter, setItemFilter] = useState<WorksheetItemFilter>('all');
    const [highlightStruggled, setHighlightStruggled] = useState<boolean>(true);
    const [shuffleItems, setShuffleItems] = useState<boolean>(false);
    const [orientation, setOrientation] = useState<PageOrientation>('landscape');
    const [fitSinglePage, setFitSinglePage] = useState<boolean>(true);
    const [printColorMode, setPrintColorMode] = useState<PrintColorMode>('bw');
    const [columnDensity, setColumnDensity] = useState<ColumnDensity>('auto');
    const [repetitionCount, setRepetitionCount] = useState<RepetitionCount>(3);

    // 4. İçerik Anahtarları
    const [schoolTitle, setSchoolTitle] = useState<string>("KUR'AN-I KERİM VE ELİFBA DERSİ");
    const [showPronunciationHints, setShowPronunciationHints] = useState<boolean>(true);
    const [showPracticeLines, setShowPracticeLines] = useState<boolean>(false);
    const [showRuleBox, setShowRuleBox] = useState<boolean>(true);
    const [showDuaText, setShowDuaText] = useState<boolean>(true);
    const [showEvaluationRubric, setShowEvaluationRubric] = useState<boolean>(true);
    const [showParentWeeklyTracker, setShowParentWeeklyTracker] = useState<boolean>(false);
    const [pageBreakPerStep, setPageBreakPerStep] = useState<boolean>(true);
    const [customNote, setCustomNote] = useState<string>('');

    // 5. Önizleme Sayfası
    const [previewPageIndex, setPreviewPageIndex] = useState<number>(0);

    const applyPreset = (nextPreset: WorksheetPreset) => {
        setPreset(nextPreset);
        if (nextPreset === 'reading') {
            setShowPronunciationHints(true);
            setShowPracticeLines(false);
            setShowRuleBox(true);
            setShowParentWeeklyTracker(false);
            setRepetitionCount(3);
            setShuffleItems(false);
        } else if (nextPreset === 'homework') {
            setShowPronunciationHints(true);
            setShowPracticeLines(false);
            setShowRuleBox(true);
            setShowParentWeeklyTracker(true);
            setRepetitionCount(5);
            setShuffleItems(false);
        } else {
            setShowPronunciationHints(false);
            setShowRuleBox(false);
            setShowParentWeeklyTracker(false);
            setRepetitionCount(0);
            setShuffleItems(true);
        }
    };

    const singleStudent = useMemo(
        () => students.find(s => s.uid === selectedStudentUid) || null,
        [students, selectedStudentUid]
    );

    const singleStudentActiveStageId = useMemo(
        () => (singleStudent ? getStudentActiveStageId(progressMap[singleStudent.uid]) : 'cuz1'),
        [singleStudent, progressMap]
    );

    const singleStudentActiveStage = useMemo(
        () => ALL_ELIFBA_STAGES.find(s => s.id === singleStudentActiveStageId) || null,
        [singleStudentActiveStageId]
    );

    const isOnSingleStudentActiveStep = singleStepId === singleStudentActiveStageId;

    const applyStudentActiveStep = useCallback(
        (uid: string) => {
            const activeStageId = getStudentActiveStageId(progressMap[uid]);
            setMode('single');
            setSingleStepId(activeStageId);
            setPreviewPageIndex(0);
        },
        [progressMap]
    );

    const handleStudentSelect = useCallback(
        (uid: string) => {
            setSelectedStudentUid(uid);
            applyStudentActiveStep(uid);
        },
        [applyStudentActiveStep]
    );

    // Diyalog her açıldığında tek öğrenci modundaysa öğrencinin kaldığı adımı tazele
    useEffect(() => {
        if (!isOpen || scope !== 'single_student') return;
        const uid = selectedStudentUid || students[0]?.uid;
        if (uid) applyStudentActiveStep(uid);
        // eslint-disable-next-line react-hooks/exhaustive-deps
    }, [isOpen]);

    const singleStudentStageStats = useMemo(() => {
        if (!singleStudent) return null;
        const stageRec = progressMap[singleStudent.uid]?.stages?.[singleStepId];
        if (!stageRec?.itemStatuses) return null;
        let correct = 0;
        let help = 0;
        let wrong = 0;
        Object.values(stageRec.itemStatuses).forEach(v => {
            if (v === '+') correct++;
            else if (v === 'o') help++;
            else if (v === '-') wrong++;
        });
        return { correct, help, wrong, score: stageRec.score };
    }, [singleStudent, progressMap, singleStepId]);

    const classNameLabel = useMemo(() => {
        if (!currentClass?.name) return '';
        return currentClass.branch && currentClass.branch !== 'all'
            ? `${currentClass.name} / ${currentClass.branch}`
            : currentClass.name;
    }, [currentClass]);

    const filteredBatchStudents = useMemo(() => {
        const q = batchStudentSearch.trim().toLocaleLowerCase('tr');
        if (!q) return students;
        return students.filter(
            s =>
                (s.displayName || '').toLocaleLowerCase('tr').includes(q) ||
                (s.studentNo || '').toLocaleLowerCase('tr').includes(q)
        );
    }, [students, batchStudentSearch]);

    const config: WorksheetBuildConfig = useMemo(
        () => ({
            scope,
            mode,
            singleStepId,
            selectedStepIds,
            selectedStudentUid,
            batchStudentUids,
            matchStudentCurrentStep,
            itemFilter,
            highlightStruggled,
            shuffleItems,
            preset,
            printColorMode,
            orientation,
            fitSinglePage,
            columnDensity,
            repetitionCount,
            showPronunciationHints,
            showPracticeLines,
            showRuleBox,
            showDuaText,
            showEvaluationRubric,
            showParentWeeklyTracker,
            pageBreakPerStep,
            schoolTitle,
            customNote,
            classNameLabel
        }),
        [
            scope,
            mode,
            singleStepId,
            selectedStepIds,
            selectedStudentUid,
            batchStudentUids,
            matchStudentCurrentStep,
            itemFilter,
            highlightStruggled,
            shuffleItems,
            preset,
            printColorMode,
            orientation,
            fitSinglePage,
            columnDensity,
            repetitionCount,
            showPronunciationHints,
            showPracticeLines,
            showRuleBox,
            showDuaText,
            showEvaluationRubric,
            showParentWeeklyTracker,
            pageBreakPerStep,
            schoolTitle,
            customNote,
            classNameLabel
        ]
    );

    const worksheetPages = useMemo(
        () => buildWorksheetPages(config, students, progressMap),
        [config, students, progressMap]
    );

    useEffect(() => {
        if (previewPageIndex >= worksheetPages.length && worksheetPages.length > 0) {
            setPreviewPageIndex(worksheetPages.length - 1);
        }
    }, [worksheetPages.length, previewPageIndex]);

    const previewPage = worksheetPages[Math.min(previewPageIndex, Math.max(0, worksheetPages.length - 1))] || null;

    // Adım seçim yardımcıları
    const handleSelectSection = (sectionId: string) => {
        const section = DIYANET_SECTIONS.find(s => s.id === sectionId);
        if (!section) return;
        const [start, end] = section.stepRange;
        const sectionStages = DIYANET_ELIFBA_STAGES
            .filter(s => s.stepNumber >= start && s.stepNumber <= end)
            .map(s => s.id);
        setSelectedStepIds(prev => Array.from(new Set([...prev, ...sectionStages])));
    };

    const toggleStepSelection = (id: string) => {
        setSelectedStepIds(prev => (prev.includes(id) ? prev.filter(x => x !== id) : [...prev, id]));
    };

    const toggleBatchStudent = (uid: string) => {
        setBatchStudentUids(prev => {
            if (prev.length === 0) {
                // İlk tıkta tümü seçili varsayılırsa sadece bu öğrenciyi çıkar veya sadece bunu seç
                return [uid];
            }
            return prev.includes(uid) ? prev.filter(x => x !== uid) : [...prev, uid];
        });
    };

    const handlePrevSingleStep = () => {
        const currentIndex = ALL_ELIFBA_STAGES.findIndex(s => s.id === singleStepId);
        if (currentIndex > 0) setSingleStepId(ALL_ELIFBA_STAGES[currentIndex - 1].id);
    };

    const handleNextSingleStep = () => {
        const currentIndex = ALL_ELIFBA_STAGES.findIndex(s => s.id === singleStepId);
        if (currentIndex >= 0 && currentIndex < ALL_ELIFBA_STAGES.length - 1) {
            setSingleStepId(ALL_ELIFBA_STAGES[currentIndex + 1].id);
        }
    };

    // Baskı Motoru (Pop-up veya Iframe Yedekli)
    const handlePrint = useCallback(() => {
        if (worksheetPages.length === 0) return;

        const html = renderWorksheetPrintHtml(worksheetPages, config, window.location.origin);
        const printWindow = window.open('', '_blank');

        if (printWindow) {
            printWindow.document.open();
            printWindow.document.write(html);
            printWindow.document.close();
            return;
        }

        // Pop-up engelleyici aktifse gizli iframe üzerinden yazdır
        const iframe = document.createElement('iframe');
        iframe.style.position = 'fixed';
        iframe.style.right = '0';
        iframe.style.bottom = '0';
        iframe.style.width = '0';
        iframe.style.height = '0';
        iframe.style.border = '0';
        document.body.appendChild(iframe);

        const doc = iframe.contentWindow?.document;
        if (doc) {
            doc.open();
            doc.write(html);
            doc.close();
            setTimeout(() => {
                iframe.contentWindow?.focus();
                iframe.contentWindow?.print();
                setTimeout(() => {
                    if (document.body.contains(iframe)) document.body.removeChild(iframe);
                }, 4000);
            }, 600);
        }
    }, [worksheetPages, config]);

    const panelCardClass = isLight
        ? 'p-3.5 rounded-2xl border border-slate-200 bg-white shadow-xs space-y-2.5'
        : 'p-3.5 rounded-2xl border border-white/10 bg-white/5 space-y-2.5';

    const labelMutedClass = isLight
        ? 'text-xs font-black uppercase tracking-wider text-slate-600 flex items-center gap-1.5'
        : 'text-xs font-black uppercase tracking-wider text-slate-300 flex items-center gap-1.5';

    const titleTextClass = isLight ? 'text-xs font-bold text-slate-800' : 'text-xs font-bold text-slate-200';
    const descTextClass = isLight ? 'text-[10.5px] text-slate-500' : 'text-[10.5px] text-slate-400';

    const previewColor = printColorMode === 'color';
    const previewHints = preset === 'quiz' ? false : showPronunciationHints;
    const previewTracker = showParentWeeklyTracker || preset === 'homework';

    return (
        <Dialog open={isOpen} onOpenChange={(open) => !open && onClose()}>
            <DialogContent
                className={cn(
                    'max-w-7xl w-[97vw] h-[94vh] max-h-[94vh] p-0 gap-0 overflow-hidden flex flex-col rounded-3xl border shadow-2xl transition-all',
                    isLight ? 'bg-slate-50 border-slate-200 text-slate-900' : 'bg-[#0b1222] border-white/15 text-slate-100'
                )}
            >
                {/* 1. ÜST BAŞLIK ŞERİDİ */}
                <DialogHeader
                    className={cn(
                        'px-5 py-3.5 border-b flex flex-row items-center justify-between gap-3 flex-wrap shrink-0',
                        isLight ? 'border-slate-200 bg-white' : 'border-white/10 bg-white/5'
                    )}
                >
                    <div className="flex items-center gap-3 pr-8">
                        <div className="w-10 h-10 rounded-2xl bg-gradient-to-br from-amber-500 via-orange-500 to-rose-600 text-white flex items-center justify-center shadow-md shrink-0">
                            <Printer className="w-5 h-5" />
                        </div>
                        <div>
                            <DialogTitle className="text-base sm:text-lg font-black tracking-tight flex items-center gap-2 flex-wrap">
                                <span>Kur&apos;an &amp; Elifba Çalışma Kağıdı Stüdyosu</span>
                                <Badge
                                    className={cn(
                                        'text-[10px] font-black border',
                                        isLight
                                            ? 'bg-emerald-50 text-emerald-800 border-emerald-200'
                                            : 'bg-emerald-500/20 text-emerald-300 border-emerald-500/30'
                                    )}
                                >
                                    A4 Baskı &amp; PDF
                                </Badge>
                            </DialogTitle>
                            <DialogDescription className={cn('text-xs mt-0.5', isLight ? 'text-slate-600' : 'text-slate-400')}>
                                Boş dağıtım kağıdı, öğrenciye özel telafi çalışma yaprağı veya tüm sınıfa toplu çıktı oluşturun.
                            </DialogDescription>
                        </div>
                    </div>

                    <div className="flex items-center gap-2 mr-8">
                        <Button
                            onClick={handlePrint}
                            disabled={worksheetPages.length === 0}
                            className="h-10 px-5 rounded-2xl font-black text-xs sm:text-sm bg-gradient-to-r from-emerald-600 via-teal-600 to-indigo-600 hover:from-emerald-500 hover:to-indigo-500 text-white shadow-lg flex items-center gap-2 cursor-pointer transition-all hover:scale-[1.02] active:scale-95"
                        >
                            <Printer className="w-4 h-4" />
                            <span>Yazdır / PDF İndir</span>
                            <Badge className="bg-white/25 text-white font-mono text-[11px] px-2 py-0 border-0">
                                {worksheetPages.length} Sayfa
                            </Badge>
                        </Button>
                    </div>
                </DialogHeader>

                {/* 2. İKİLİ PANEL: SOL AYARLAR (5) | SAĞ CANLI A4 ÖNİZLEME (7) */}
                <div className="flex-1 min-h-0 grid grid-cols-1 lg:grid-cols-12 overflow-hidden">
                    {/* SOL PANEL */}
                    <div
                        className={cn(
                            'lg:col-span-5 p-4 overflow-y-auto custom-scrollbar border-r flex flex-col gap-3.5',
                            isLight ? 'border-slate-200 bg-slate-100/70' : 'border-white/10 bg-[#070d18]'
                        )}
                    >
                        {/* A. ÇIKTI HEDEFİ */}
                        <div className={panelCardClass}>
                            <Label className={labelMutedClass}>
                                <Users className="w-3.5 h-3.5 text-indigo-500" />
                                <span>Kime Yazdırılacak?</span>
                            </Label>
                            <div className="grid grid-cols-3 gap-1.5">
                                {([
                                    { id: 'blank', label: 'Boş Şablon', sub: 'Fotokopi', icon: FileText },
                                    { id: 'single_student', label: 'Tek Öğrenci', sub: 'Kişiye Özel', icon: User },
                                    { id: 'class_batch', label: 'Tüm Sınıf', sub: `${students.length} Kişi`, icon: Users }
                                ] as const).map(opt => {
                                    const Icon = opt.icon;
                                    const active = scope === opt.id;
                                    const disabled = opt.id !== 'blank' && students.length === 0;
                                    return (
                                        <button
                                            key={opt.id}
                                            type="button"
                                            disabled={disabled}
                                            onClick={() => {
                                                setScope(opt.id);
                                                setPreviewPageIndex(0);
                                                if (opt.id === 'single_student') {
                                                    const uid = selectedStudentUid || students[0]?.uid || '';
                                                    if (uid) {
                                                        if (uid !== selectedStudentUid) setSelectedStudentUid(uid);
                                                        applyStudentActiveStep(uid);
                                                    }
                                                }
                                            }}
                                            className={cn(
                                                'p-2 rounded-xl border-2 text-left transition-all cursor-pointer flex flex-col gap-0.5 disabled:opacity-40 disabled:cursor-not-allowed',
                                                active
                                                    ? 'bg-gradient-to-br from-indigo-600 to-violet-600 border-indigo-500 text-white shadow-sm'
                                                    : isLight
                                                      ? 'bg-slate-50 border-slate-200 hover:border-indigo-300 text-slate-800'
                                                      : 'bg-white/5 border-white/10 hover:border-white/25 text-slate-200'
                                            )}
                                        >
                                            <div className="flex items-center gap-1.5 font-black text-xs">
                                                <Icon className="w-3.5 h-3.5 shrink-0" />
                                                <span className="truncate">{opt.label}</span>
                                            </div>
                                            <span className={cn('text-[10px] font-semibold', active ? 'text-indigo-100' : 'text-slate-500')}>
                                                {opt.sub}
                                            </span>
                                        </button>
                                    );
                                })}
                            </div>

                            {/* Tek Öğrenci Seçimi + Kaldığı Adım & Telafi Özeti */}
                            {scope === 'single_student' && students.length > 0 && (
                                <div className="space-y-2 pt-1.5 border-t border-slate-200 dark:border-white/10">
                                    <div className="flex items-center gap-1.5">
                                        <Select value={selectedStudentUid} onValueChange={handleStudentSelect}>
                                            <SelectTrigger
                                                className={cn(
                                                    'flex-1 text-xs font-bold h-9 rounded-xl',
                                                    isLight ? 'bg-white border-slate-300 text-slate-900' : 'bg-slate-900 border-white/20 text-white'
                                                )}
                                            >
                                                <SelectValue placeholder="Öğrenci Seçiniz" />
                                            </SelectTrigger>
                                            <SelectContent
                                                className={cn(
                                                    'max-h-72',
                                                    isLight ? 'bg-white border-slate-200 text-slate-900' : 'bg-slate-900 border-white/20 text-white'
                                                )}
                                            >
                                                {students.map(s => (
                                                    <SelectItem key={s.uid} value={s.uid} className="text-xs font-semibold">
                                                        {s.displayName || 'İsimsiz Öğrenci'} {s.studentNo ? `(No: ${s.studentNo})` : ''}
                                                    </SelectItem>
                                                ))}
                                            </SelectContent>
                                        </Select>

                                        <Button
                                            type="button"
                                            size="sm"
                                            variant="outline"
                                            onClick={() => {
                                                setMode('single');
                                                if (singleStudent) applyStudentActiveStep(singleStudent.uid);
                                            }}
                                            className={cn(
                                                'h-9 px-2.5 rounded-xl text-[11px] font-black shrink-0 cursor-pointer',
                                                isLight
                                                    ? 'bg-emerald-50 border-emerald-300 text-emerald-800 hover:bg-emerald-100'
                                                    : 'bg-emerald-500/15 border-emerald-500/30 text-emerald-300'
                                            )}
                                            title="Bu öğrencinin kaldığı adımı otomatik seç"
                                        >
                                            <Target className="w-3.5 h-3.5 mr-1" />
                                            {isOnSingleStudentActiveStep ? 'Kaldığı Adım' : 'Kaldığı Adıma Dön'}
                                        </Button>
                                    </div>

                                    {singleStudent && (
                                        <div
                                            className={cn(
                                                'flex items-center justify-between gap-2 px-2.5 py-1.5 rounded-xl border text-[11px] font-bold',
                                                isOnSingleStudentActiveStep
                                                    ? isLight
                                                        ? 'bg-emerald-50 border-emerald-200 text-emerald-800'
                                                        : 'bg-emerald-500/10 border-emerald-500/30 text-emerald-300'
                                                    : isLight
                                                      ? 'bg-amber-50 border-amber-200 text-amber-800'
                                                      : 'bg-amber-500/10 border-amber-500/30 text-amber-300'
                                            )}
                                        >
                                            <span className="flex items-center gap-1.5 min-w-0">
                                                <Target className="w-3.5 h-3.5 shrink-0" />
                                                <span className="truncate">
                                                    Kaldığı Adım: {singleStudentActiveStage?.title || singleStudentActiveStageId}
                                                </span>
                                            </span>
                                            <span className="text-[10px] font-black shrink-0">
                                                {isOnSingleStudentActiveStep ? '✓ Otomatik Seçildi' : 'Farklı adım seçili'}
                                            </span>
                                        </div>
                                    )}

                                    {singleStudentStageStats && (
                                        <div
                                            className={cn(
                                                'p-2 rounded-xl border text-[11px] flex items-center justify-between flex-wrap gap-2',
                                                isLight ? 'bg-slate-50 border-slate-200' : 'bg-white/5 border-white/10'
                                            )}
                                        >
                                            <div className="flex items-center gap-2 font-bold">
                                                <span className="text-emerald-600">✓ {singleStudentStageStats.correct}</span>
                                                <span className="text-amber-600">? {singleStudentStageStats.help}</span>
                                                <span className="text-rose-600">✗ {singleStudentStageStats.wrong}</span>
                                            </div>
                                            {singleStudentStageStats.help + singleStudentStageStats.wrong > 0 && (
                                                <button
                                                    type="button"
                                                    onClick={() => setItemFilter(prev => (prev === 'struggled' ? 'all' : 'struggled'))}
                                                    className={cn(
                                                        'px-2 py-0.5 rounded-lg text-[10px] font-black cursor-pointer border transition-all',
                                                        itemFilter === 'struggled'
                                                            ? 'bg-rose-600 border-rose-500 text-white'
                                                            : isLight
                                                              ? 'bg-rose-50 border-rose-200 text-rose-700 hover:bg-rose-100'
                                                              : 'bg-rose-500/20 border-rose-400/30 text-rose-200'
                                                    )}
                                                >
                                                    {itemFilter === 'struggled'
                                                        ? '✓ Telafi Aktif (Sadece Takıldıkları)'
                                                        : `🎯 Sadece Takıldıkları (${singleStudentStageStats.help + singleStudentStageStats.wrong})`}
                                                </button>
                                            )}
                                        </div>
                                    )}
                                </div>
                            )}

                            {/* Toplu Sınıf Paketi Kontrolleri */}
                            {scope === 'class_batch' && students.length > 0 && (
                                <div className="space-y-2.5 pt-2 border-t border-slate-200 dark:border-white/10">
                                    <div
                                        className={cn(
                                            'flex items-center justify-between p-2 rounded-xl border',
                                            isLight ? 'bg-emerald-50/70 border-emerald-200' : 'bg-emerald-500/10 border-emerald-500/25'
                                        )}
                                    >
                                        <div className="space-y-0.5 pr-2">
                                            <Label className={titleTextClass}>Her Öğrenciye Kendi Kaldığı Adımı</Label>
                                            <p className={descTextClass}>
                                                Açıkken her öğrenci için ilerleme tablosundaki aktif adımı otomatik basılır
                                            </p>
                                        </div>
                                        <Switch checked={matchStudentCurrentStep} onCheckedChange={setMatchStudentCurrentStep} />
                                    </div>

                                    <div className="space-y-1.5">
                                        <div className="flex items-center justify-between text-[11px]">
                                            <span className={titleTextClass}>
                                                Öğrenci Filtresi ({batchStudentUids.length === 0 ? `Tümü (${students.length})` : `${batchStudentUids.length} Seçili`})
                                            </span>
                                            {batchStudentUids.length > 0 && (
                                                <button
                                                    type="button"
                                                    onClick={() => setBatchStudentUids([])}
                                                    className="text-indigo-600 dark:text-indigo-400 font-bold hover:underline cursor-pointer"
                                                >
                                                    Tümünü Dahil Et
                                                </button>
                                            )}
                                        </div>
                                        <div className="relative">
                                            <Search className="w-3.5 h-3.5 text-slate-400 absolute left-2.5 top-1/2 -translate-y-1/2" />
                                            <Input
                                                value={batchStudentSearch}
                                                onChange={e => setBatchStudentSearch(e.target.value)}
                                                placeholder="Sınıf içinde öğrenci ara..."
                                                className={cn(
                                                    'h-8 pl-8 text-xs rounded-xl',
                                                    isLight ? 'bg-slate-50 border-slate-300 text-slate-900' : 'bg-slate-900 border-white/15 text-white'
                                                )}
                                            />
                                        </div>
                                        <div className="max-h-32 overflow-y-auto custom-scrollbar grid grid-cols-1 sm:grid-cols-2 gap-1 pr-1">
                                            {filteredBatchStudents.map(s => {
                                                const activeAll = batchStudentUids.length === 0;
                                                const checked = activeAll || batchStudentUids.includes(s.uid);
                                                return (
                                                    <button
                                                        key={s.uid}
                                                        type="button"
                                                        onClick={() => toggleBatchStudent(s.uid)}
                                                        className={cn(
                                                            'px-2 py-1 rounded-lg border text-[11px] font-semibold flex items-center gap-1.5 text-left truncate cursor-pointer',
                                                            checked
                                                                ? isLight
                                                                    ? 'bg-indigo-50 border-indigo-200 text-indigo-900'
                                                                    : 'bg-indigo-500/20 border-indigo-500/35 text-indigo-200'
                                                                : isLight
                                                                  ? 'bg-white border-slate-200 text-slate-500'
                                                                  : 'bg-white/5 border-white/10 text-slate-400'
                                                        )}
                                                    >
                                                        {checked ? (
                                                            <CheckSquare className="w-3 h-3 shrink-0 text-indigo-500" />
                                                        ) : (
                                                            <Square className="w-3 h-3 shrink-0 opacity-40" />
                                                        )}
                                                        <span className="truncate">{s.displayName}</span>
                                                    </button>
                                                );
                                            })}
                                        </div>
                                    </div>
                                </div>
                            )}
                        </div>

                        {/* B. ŞABLON KİPİ SEÇİCİSİ */}
                        <div className={panelCardClass}>
                            <Label className={labelMutedClass}>
                                <Sparkles className="w-3.5 h-3.5 text-amber-500" />
                                <span>Çalışma Kağıdı Modu</span>
                            </Label>
                            <div className="grid grid-cols-3 gap-1.5">
                                {([
                                    { id: 'reading', label: 'Okuma Kartı', desc: 'Ders & tekrar' },
                                    { id: 'homework', label: 'Ev Ödevi', desc: 'Haftalık veli çizelgesi' },
                                    { id: 'quiz', label: 'Okuma Sınavı', desc: 'Karışık & ipuçsuz' }
                                ] as const).map(item => {
                                    const active = preset === item.id;
                                    return (
                                        <button
                                            key={item.id}
                                            type="button"
                                            onClick={() => applyPreset(item.id)}
                                            className={cn(
                                                'p-2 rounded-xl border-2 text-left transition-all cursor-pointer',
                                                active
                                                    ? 'bg-gradient-to-br from-amber-500 to-orange-500 border-amber-400 text-white shadow-sm'
                                                    : isLight
                                                      ? 'bg-slate-50 border-slate-200 hover:border-amber-300 text-slate-800'
                                                      : 'bg-white/5 border-white/10 hover:border-white/25 text-slate-200'
                                            )}
                                        >
                                            <div className="font-black text-xs">{item.label}</div>
                                            <div className={cn('text-[10px]', active ? 'text-amber-50' : 'text-slate-500')}>
                                                {item.desc}
                                            </div>
                                        </button>
                                    );
                                })}
                            </div>
                        </div>

                        {/* C. ADIM SEÇİMİ (Toplu Kişisel Mod Kapalıysa) */}
                        {!(scope === 'class_batch' && matchStudentCurrentStep) && (
                            <div className={panelCardClass}>
                                <div className="flex items-center justify-between gap-2">
                                    <Label className={labelMutedClass}>
                                        <Layers className="w-3.5 h-3.5 text-emerald-500" />
                                        <span>Adım / Konu Seçimi</span>
                                    </Label>
                                    <div
                                        className={cn(
                                            'flex items-center p-0.5 rounded-xl border text-[11px] font-bold',
                                            isLight ? 'bg-slate-100 border-slate-200' : 'bg-white/5 border-white/10'
                                        )}
                                    >
                                        <button
                                            type="button"
                                            onClick={() => setMode('single')}
                                            className={cn(
                                                'px-2.5 py-1 rounded-lg cursor-pointer transition-all',
                                                mode === 'single' ? 'bg-emerald-600 text-white' : isLight ? 'text-slate-600' : 'text-slate-400'
                                            )}
                                        >
                                            Tek Adım
                                        </button>
                                        <button
                                            type="button"
                                            onClick={() => setMode('multi')}
                                            className={cn(
                                                'px-2.5 py-1 rounded-lg cursor-pointer transition-all',
                                                mode === 'multi' ? 'bg-indigo-600 text-white' : isLight ? 'text-slate-600' : 'text-slate-400'
                                            )}
                                        >
                                            Çoklu Paket
                                        </button>
                                    </div>
                                </div>

                                {mode === 'single' ? (
                                    <div className="space-y-2">
                                        <div className="flex items-center gap-1.5">
                                            <Button
                                                size="icon"
                                                variant="outline"
                                                onClick={handlePrevSingleStep}
                                                disabled={ALL_ELIFBA_STAGES.findIndex(s => s.id === singleStepId) <= 0}
                                                className={cn(
                                                    'h-9 w-9 rounded-xl shrink-0 cursor-pointer',
                                                    isLight ? 'border-slate-300 bg-white' : 'border-white/15 bg-white/5'
                                                )}
                                                title="Önceki Adım"
                                            >
                                                <ChevronLeft className="w-4 h-4" />
                                            </Button>

                                            <Select value={singleStepId} onValueChange={setSingleStepId}>
                                                <SelectTrigger
                                                    className={cn(
                                                        'flex-1 text-xs font-black h-9 rounded-xl',
                                                        isLight ? 'bg-white border-slate-300 text-slate-900' : 'bg-slate-900 border-white/20 text-white'
                                                    )}
                                                >
                                                    <SelectValue placeholder="Adım seçiniz" />
                                                </SelectTrigger>
                                                <SelectContent
                                                    className={cn(
                                                        'max-h-72',
                                                        isLight ? 'bg-white border-slate-200 text-slate-900' : 'bg-slate-900 border-white/20 text-white'
                                                    )}
                                                >
                                                    {DIYANET_SECTIONS.map(sec => {
                                                        const secStages = DIYANET_ELIFBA_STAGES.filter(
                                                            s => s.stepNumber >= sec.stepRange[0] && s.stepNumber <= sec.stepRange[1]
                                                        );
                                                        return (
                                                            <div key={sec.id} className="p-1">
                                                                <div className="text-[10px] font-black uppercase text-emerald-600 dark:text-emerald-400 px-2 py-1">
                                                                    {sec.title}
                                                                </div>
                                                                {secStages.map(st => (
                                                                    <SelectItem key={st.id} value={st.id} className="text-xs font-bold cursor-pointer">
                                                                        {st.title} ({st.itemCount})
                                                                    </SelectItem>
                                                                ))}
                                                            </div>
                                                        );
                                                    })}
                                                    <div className="p-1 border-t border-slate-200 dark:border-white/10">
                                                        <div className="text-[10px] font-black uppercase text-rose-600 px-2 py-1">
                                                            🤲 Tekil Namaz Duaları
                                                        </div>
                                                        {ALL_ELIFBA_STAGES.filter(s => s.category === 'dualar' && s.id !== 'dualar').map(st => (
                                                            <SelectItem key={st.id} value={st.id} className="text-xs font-bold cursor-pointer">
                                                                {st.title}
                                                            </SelectItem>
                                                        ))}
                                                    </div>
                                                </SelectContent>
                                            </Select>

                                            <Button
                                                size="icon"
                                                variant="outline"
                                                onClick={handleNextSingleStep}
                                                disabled={
                                                    ALL_ELIFBA_STAGES.findIndex(s => s.id === singleStepId) >= ALL_ELIFBA_STAGES.length - 1
                                                }
                                                className={cn(
                                                    'h-9 w-9 rounded-xl shrink-0 cursor-pointer',
                                                    isLight ? 'border-slate-300 bg-white' : 'border-white/15 bg-white/5'
                                                )}
                                                title="Sonraki Adım"
                                            >
                                                <ChevronRight className="w-4 h-4" />
                                            </Button>
                                        </div>
                                    </div>
                                ) : (
                                    <div className="space-y-2">
                                        <div className="flex items-center justify-between text-xs">
                                            <span className={titleTextClass}>
                                                Seçili: {selectedStepIds.length} / {DIYANET_ELIFBA_STAGES.length}
                                            </span>
                                            <div className="flex items-center gap-2 text-[11px] font-bold">
                                                <button
                                                    type="button"
                                                    onClick={() => setSelectedStepIds(DIYANET_ELIFBA_STAGES.map(s => s.id))}
                                                    className="text-emerald-600 hover:underline cursor-pointer"
                                                >
                                                    Tümü
                                                </button>
                                                <button
                                                    type="button"
                                                    onClick={() => setSelectedStepIds([])}
                                                    className="text-rose-600 hover:underline cursor-pointer"
                                                >
                                                    Temizle
                                                </button>
                                            </div>
                                        </div>

                                        <div className="grid grid-cols-2 gap-1.5 text-[10px]">
                                            {DIYANET_SECTIONS.map(sec => (
                                                <button
                                                    key={sec.id}
                                                    type="button"
                                                    onClick={() => handleSelectSection(sec.id)}
                                                    className={cn(
                                                        'p-1.5 rounded-xl border text-left font-bold truncate cursor-pointer transition-colors',
                                                        isLight
                                                            ? 'bg-slate-50 border-slate-200 hover:bg-slate-100 text-slate-800'
                                                            : 'bg-white/5 border-white/10 hover:bg-white/10 text-slate-200'
                                                    )}
                                                >
                                                    + {sec.title.split(':')[0]} ({sec.stepRange[0]}-{sec.stepRange[1]})
                                                </button>
                                            ))}
                                        </div>

                                        <div className="max-h-44 overflow-y-auto custom-scrollbar space-y-1 pr-1 border-t border-slate-200 dark:border-white/10 pt-2">
                                            {DIYANET_ELIFBA_STAGES.map(st => {
                                                const isChecked = selectedStepIds.includes(st.id);
                                                return (
                                                    <div
                                                        key={st.id}
                                                        onClick={() => toggleStepSelection(st.id)}
                                                        className={cn(
                                                            'flex items-center justify-between p-1.5 rounded-xl border text-xs cursor-pointer select-none transition-all',
                                                            isChecked
                                                                ? isLight
                                                                    ? 'bg-amber-50 border-amber-300 text-amber-950 font-bold'
                                                                    : 'bg-amber-500/20 border-amber-500/40 text-amber-200 font-bold'
                                                                : isLight
                                                                  ? 'bg-slate-50 border-transparent text-slate-600 hover:bg-slate-100'
                                                                  : 'bg-white/5 border-transparent text-slate-400 hover:bg-white/10 hover:text-white'
                                                        )}
                                                    >
                                                        <div className="flex items-center gap-2 truncate">
                                                            {isChecked ? (
                                                                <CheckSquare className="w-3.5 h-3.5 text-amber-500 shrink-0" />
                                                            ) : (
                                                                <Square className="w-3.5 h-3.5 text-slate-400 shrink-0" />
                                                            )}
                                                            <span className="truncate">{st.shortTitle}</span>
                                                        </div>
                                                        <span className="text-[10px] opacity-70 shrink-0 font-mono">{st.itemCount}</span>
                                                    </div>
                                                );
                                            })}
                                        </div>
                                    </div>
                                )}
                            </div>
                        )}

                        {/* D. BASKI DÜZENİ & İÇERİK ÖZELLEŞTİRME */}
                        <div className={panelCardClass}>
                            <Label className={labelMutedClass}>
                                <Settings2 className="w-3.5 h-3.5 text-purple-500" />
                                <span>Sayfa Düzeni &amp; İçerik Ayarları</span>
                            </Label>

                            <div className="space-y-1">
                                <Label className={descTextClass}>Sayfa Yönü (Kelime Büyüklüğü İçin Yatay Önerilir)</Label>
                                <div className={cn('grid grid-cols-2 p-0.5 rounded-xl border text-[11px] font-bold', isLight ? 'bg-slate-100 border-slate-200' : 'bg-white/5 border-white/10')}>
                                    <button
                                        type="button"
                                        onClick={() => setOrientation('landscape')}
                                        className={cn(
                                            'py-1.5 rounded-lg cursor-pointer transition-all',
                                            orientation === 'landscape'
                                                ? 'bg-emerald-600 text-white font-black shadow-xs'
                                                : isLight ? 'text-slate-600' : 'text-slate-400'
                                        )}
                                    >
                                        📄 Yatay A4 (Büyük Kelime)
                                    </button>
                                    <button
                                        type="button"
                                        onClick={() => setOrientation('portrait')}
                                        className={cn(
                                            'py-1.5 rounded-lg cursor-pointer transition-all',
                                            orientation === 'portrait'
                                                ? 'bg-slate-900 text-white font-black shadow-xs'
                                                : isLight ? 'text-slate-600' : 'text-slate-400'
                                        )}
                                    >
                                        📃 Dikey A4
                                    </button>
                                </div>
                            </div>

                            <div className="flex items-center justify-between gap-2 pt-0.5">
                                <div>
                                    <Label className={titleTextClass}>Her Adım 1 Sayfaya Tam Sığsın</Label>
                                    <p className={descTextClass}>Uzun adımları ve 30 Cüz takip sayfasını taşmadan tek sayfaya sığdırır</p>
                                </div>
                                <Switch checked={fitSinglePage} onCheckedChange={setFitSinglePage} />
                            </div>

                            <div className="grid grid-cols-2 gap-2">
                                <div className="space-y-1">
                                    <Label className={descTextClass}>Baskı Rengi</Label>
                                    <div className={cn('grid grid-cols-2 p-0.5 rounded-xl border text-[11px] font-bold', isLight ? 'bg-slate-100 border-slate-200' : 'bg-white/5 border-white/10')}>
                                        <button
                                            type="button"
                                            onClick={() => setPrintColorMode('bw')}
                                            className={cn(
                                                'py-1 rounded-lg cursor-pointer',
                                                printColorMode === 'bw' ? 'bg-slate-900 text-white' : isLight ? 'text-slate-600' : 'text-slate-400'
                                            )}
                                        >
                                            Siyah-Beyaz
                                        </button>
                                        <button
                                            type="button"
                                            onClick={() => setPrintColorMode('color')}
                                            className={cn(
                                                'py-1 rounded-lg cursor-pointer flex items-center justify-center gap-1',
                                                printColorMode === 'color' ? 'bg-emerald-600 text-white' : isLight ? 'text-slate-600' : 'text-slate-400'
                                            )}
                                        >
                                            <Palette className="w-3 h-3" /> Renkli
                                        </button>
                                    </div>
                                </div>

                                <div className="space-y-1">
                                    <Label className={descTextClass}>Tekrar Kutusu</Label>
                                    <div className={cn('grid grid-cols-4 p-0.5 rounded-xl border text-[11px] font-bold', isLight ? 'bg-slate-100 border-slate-200' : 'bg-white/5 border-white/10')}>
                                        {([0, 3, 5, 7] as RepetitionCount[]).map(cnt => (
                                            <button
                                                key={cnt}
                                                type="button"
                                                onClick={() => setRepetitionCount(cnt)}
                                                className={cn(
                                                    'py-1 rounded-lg cursor-pointer',
                                                    repetitionCount === cnt ? 'bg-indigo-600 text-white' : isLight ? 'text-slate-600' : 'text-slate-400'
                                                )}
                                            >
                                                {cnt === 0 ? 'Yok' : `${cnt}x`}
                                            </button>
                                        ))}
                                    </div>
                                </div>
                            </div>

                            <div className="space-y-1">
                                <Label className={descTextClass}>Kutu Boyutu / Sütun Sayısı</Label>
                                <div className={cn('grid grid-cols-3 sm:grid-cols-6 p-0.5 rounded-xl border text-[11px] font-bold gap-0.5', isLight ? 'bg-slate-100 border-slate-200' : 'bg-white/5 border-white/10')}>
                                    {([
                                        { v: 'auto' as ColumnDensity, l: 'Oto' },
                                        { v: 3 as ColumnDensity, l: 'Dev (3)' },
                                        { v: 4 as ColumnDensity, l: 'Büyük (4)' },
                                        { v: 5 as ColumnDensity, l: 'Orta (5)' },
                                        { v: 6 as ColumnDensity, l: '6 Sütun' },
                                        { v: 8 as ColumnDensity, l: '8 Sütun' }
                                    ]).map(opt => (
                                        <button
                                            key={String(opt.v)}
                                            type="button"
                                            onClick={() => setColumnDensity(opt.v)}
                                            className={cn(
                                                'py-1 rounded-lg cursor-pointer',
                                                columnDensity === opt.v ? 'bg-amber-500 text-slate-950 font-black' : isLight ? 'text-slate-600' : 'text-slate-400'
                                            )}
                                        >
                                            {opt.l}
                                        </button>
                                    ))}
                                </div>
                            </div>

                            <div className="space-y-1">
                                <Label className={titleTextClass}>Sayfa Üst Başlığı</Label>
                                <Input
                                    value={schoolTitle}
                                    onChange={(e) => setSchoolTitle(e.target.value)}
                                    placeholder="Okul veya Ders Adı"
                                    className={cn(
                                        'h-8 text-xs font-bold',
                                        isLight ? 'bg-white border-slate-300 text-slate-900' : 'bg-slate-900 border-white/20 text-white'
                                    )}
                                />
                            </div>

                            <div className="space-y-1">
                                <Label className={titleTextClass}>Öğretmen Notu / Ödev Açıklaması (İsteğe Bağlı)</Label>
                                <Input
                                    value={customNote}
                                    onChange={(e) => setCustomNote(e.target.value)}
                                    placeholder="Örn: Cuma gününe kadar her gün 10 dk sesli tekrar ediniz."
                                    className={cn(
                                        'h-8 text-xs',
                                        isLight ? 'bg-white border-slate-300 text-slate-900' : 'bg-slate-900 border-white/20 text-white'
                                    )}
                                />
                            </div>

                            <div className="space-y-2.5 pt-1 border-t border-slate-200 dark:border-white/10">
                                <div className="flex items-center justify-between gap-2">
                                    <div>
                                        <Label className={titleTextClass}>Karışık Sıra (Ezber Boz)</Label>
                                        <p className={descTextClass}>Kartların yerini karıştırarak gerçek okuma ölçümü yap</p>
                                    </div>
                                    <Switch checked={shuffleItems} onCheckedChange={setShuffleItems} />
                                </div>

                                {scope !== 'blank' && (
                                    <div className="flex items-center justify-between gap-2">
                                        <div>
                                            <Label className={titleTextClass}>Takılan Harfleri Vurgula</Label>
                                            <p className={descTextClass}>Canlı testte Tekrar/Yardım alan öğeleri belirgin çerçevele</p>
                                        </div>
                                        <Switch checked={highlightStruggled} onCheckedChange={setHighlightStruggled} />
                                    </div>
                                )}

                                {scope !== 'blank' && (
                                    <div className="flex items-center justify-between gap-2">
                                        <div>
                                            <Label className={titleTextClass}>Yalnızca Takıldıklarını Yazdır (Telafi)</Label>
                                            <p className={descTextClass}>Varsa sadece hata/yardım aldığı öğelerden kağıt üretir</p>
                                        </div>
                                        <Switch
                                            checked={itemFilter === 'struggled'}
                                            onCheckedChange={(checked) => setItemFilter(checked ? 'struggled' : 'all')}
                                        />
                                    </div>
                                )}

                                <div className="flex items-center justify-between gap-2">
                                    <div>
                                        <Label className={titleTextClass}>Okunuş İpuçları (Türkçe Okunuş)</Label>
                                        <p className={descTextClass}>Kelime ve duaların Türkçe okunuşlarını kutunun altında göster</p>
                                    </div>
                                    <Switch
                                        checked={preset === 'quiz' ? false : showPronunciationHints}
                                        disabled={preset === 'quiz'}
                                        onCheckedChange={setShowPronunciationHints}
                                    />
                                </div>

                                <div className="flex items-center justify-between gap-2">
                                    <div>
                                        <Label className={titleTextClass}>Yazma / Çalışma Satırı</Label>
                                        <p className={descTextClass}>Kutu altına öğrencinin adını/okunuşunu yazacağı çizgi ekler</p>
                                    </div>
                                    <Switch checked={showPracticeLines} onCheckedChange={setShowPracticeLines} />
                                </div>

                                <div className="flex items-center justify-between gap-2">
                                    <div>
                                        <Label className={titleTextClass}>Haftalık Veli Takip Çizelgesi</Label>
                                        <p className={descTextClass}>Pazartesi–Pazar günlük ev okuma onay tablosu ekler</p>
                                    </div>
                                    <Switch checked={previewTracker} onCheckedChange={setShowParentWeeklyTracker} />
                                </div>

                                <div className="flex items-center justify-between gap-2">
                                    <div>
                                        <Label className={titleTextClass}>Yönerge &amp; Kural Kutusu</Label>
                                        <p className={descTextClass}>Adımın kısa kural özetini üstte göster</p>
                                    </div>
                                    <Switch checked={showRuleBox} onCheckedChange={setShowRuleBox} />
                                </div>

                                <div className="flex items-center justify-between gap-2">
                                    <div>
                                        <Label className={titleTextClass}>Dua Okunuşu &amp; Meal Kutusu</Label>
                                        <p className={descTextClass}>Namaz duası çıktılarında Latin okunuşu ve anlamı ekler</p>
                                    </div>
                                    <Switch checked={showDuaText} onCheckedChange={setShowDuaText} />
                                </div>

                                <div className="flex items-center justify-between gap-2">
                                    <div>
                                        <Label className={titleTextClass}>Öğretmen Değerlendirmesi &amp; İmza</Label>
                                        <p className={descTextClass}>Puan kutusu ve öğretmen/veli imza çizgileri</p>
                                    </div>
                                    <Switch checked={showEvaluationRubric} onCheckedChange={setShowEvaluationRubric} />
                                </div>

                                {worksheetPages.length > 1 && (
                                    <div className="flex items-center justify-between gap-2 pt-1.5 border-t border-slate-200 dark:border-white/10">
                                        <div>
                                            <Label className={titleTextClass}>Her Sayfayı Ayrı A4 Başlat</Label>
                                            <p className={descTextClass}>Adım/öğrenci başına temiz A4 sayfa sonu uygula</p>
                                        </div>
                                        <Switch checked={pageBreakPerStep} onCheckedChange={setPageBreakPerStep} />
                                    </div>
                                )}
                            </div>
                        </div>
                    </div>

                    {/* SAĞ PANEL: BİREBİR CANLI A4 ÖNİZLEME (7) */}
                    <div
                        className={cn(
                            'lg:col-span-7 flex flex-col min-h-0 p-3 sm:p-5 overflow-hidden',
                            isLight ? 'bg-slate-200/75' : 'bg-slate-900/70'
                        )}
                    >
                        {/* Önizleme Üst Bar */}
                        <div
                            className={cn(
                                'flex items-center justify-between pb-2.5 border-b shrink-0 flex-wrap gap-2',
                                isLight ? 'border-slate-300/80' : 'border-white/10'
                            )}
                        >
                            <div className="flex items-center gap-2 flex-wrap">
                                <Eye className="w-4 h-4 text-emerald-600 dark:text-emerald-400" />
                                <span className={cn('text-xs font-black', isLight ? 'text-slate-900' : 'text-white')}>
                                    Canlı A4 Baskı Önizlemesi
                                </span>
                                <Badge
                                    className={cn(
                                        'font-mono text-[10px] border-0',
                                        orientation === 'landscape'
                                            ? 'bg-emerald-600 text-white'
                                            : isLight ? 'bg-slate-300 text-slate-800' : 'bg-white/15 text-slate-200'
                                    )}
                                >
                                    {orientation === 'landscape' ? 'Yatay A4 (297×210)' : 'Dikey A4 (210×297)'}
                                </Badge>
                                {previewPage?.isRemedialFiltered && (
                                    <Badge className="bg-rose-600 text-white text-[10px] font-black border-0">
                                        Telafi Filtresi Aktif
                                    </Badge>
                                )}
                                {shuffleItems && (
                                    <Badge className="bg-indigo-600 text-white text-[10px] font-black border-0 flex items-center gap-1">
                                        <Shuffle className="w-2.5 h-2.5" /> Karışık
                                    </Badge>
                                )}
                            </div>

                            {worksheetPages.length > 1 && (
                                <div
                                    className={cn(
                                        'flex items-center gap-1.5 px-2 py-1 rounded-xl border text-xs',
                                        isLight ? 'bg-white border-slate-300 text-slate-800' : 'bg-black/40 border-white/10 text-white'
                                    )}
                                >
                                    <Button
                                        size="sm"
                                        variant="ghost"
                                        onClick={() => setPreviewPageIndex(prev => Math.max(0, prev - 1))}
                                        disabled={previewPageIndex <= 0}
                                        className="h-6 w-6 p-0 rounded cursor-pointer"
                                    >
                                        <ChevronLeft className="w-3.5 h-3.5" />
                                    </Button>
                                    <span className="font-bold text-[11px] font-mono">
                                        Sayfa {previewPageIndex + 1} / {worksheetPages.length}
                                    </span>
                                    <Button
                                        size="sm"
                                        variant="ghost"
                                        onClick={() => setPreviewPageIndex(prev => Math.min(worksheetPages.length - 1, prev + 1))}
                                        disabled={previewPageIndex >= worksheetPages.length - 1}
                                        className="h-6 w-6 p-0 rounded cursor-pointer"
                                    >
                                        <ChevronRight className="w-3.5 h-3.5" />
                                    </Button>
                                </div>
                            )}
                        </div>

                        {/* ÖNİZLEME A4 SAYFA TUVALİ */}
                        <div className="flex-1 min-h-0 overflow-y-auto custom-scrollbar p-2 sm:p-4 flex justify-center items-start">
                            {!previewPage ? (
                                <div className="text-center py-16 text-xs text-slate-500 font-bold">
                                    Önizleme için en az 1 adım veya öğrenci seçiniz.
                                </div>
                            ) : (
                                <div
                                    className={cn(
                                        'w-full bg-white text-slate-900 rounded-lg shadow-2xl border border-slate-300 p-4 sm:p-5 flex flex-col gap-2 text-left select-none transition-all',
                                        orientation === 'landscape' ? 'max-w-[920px]' : 'max-w-[650px]'
                                    )}
                                >
                                    {/* 1. Başlık */}
                                    <div className="border-b-2 border-slate-900 pb-2 flex justify-between items-center gap-2">
                                        <div className="min-w-0">
                                            <div
                                                className={cn(
                                                    'text-[9px] font-extrabold tracking-wider',
                                                    previewColor ? 'text-emerald-700' : 'text-slate-800'
                                                )}
                                            >
                                                T.C. MİLLÎ EĞİTİM BAKANLIĞI •{' '}
                                                {previewPage.isRemedialFiltered
                                                    ? 'KİŞİYE ÖZEL TELAFİ KAĞIDI'
                                                    : preset === 'quiz'
                                                      ? 'OKUMA SINAVI / YOKLAMA'
                                                      : preset === 'homework'
                                                        ? 'EV ÖDEVİ & VELİ TAKİP'
                                                        : 'ÇALIŞMA YAPRAĞI'}
                                            </div>
                                            <div className="text-xs sm:text-sm font-black text-slate-900 truncate">{schoolTitle}</div>
                                            <div className="text-[10px] font-bold text-slate-600 truncate">
                                                {previewPage.stage.title}
                                                {previewPage.isRemedialFiltered
                                                    ? ` (${previewPage.items.length}/${previewPage.totalStageItems} Öncelikli Öğe)`
                                                    : ''}
                                            </div>
                                        </div>
                                        <div className="text-right shrink-0">
                                            <span
                                                className={cn(
                                                    'text-white font-black text-[10px] px-2 py-0.5 rounded inline-block',
                                                    previewColor ? 'bg-emerald-700' : 'bg-slate-900'
                                                )}
                                            >
                                                ADIM {previewPage.stage.stepNumber}
                                            </span>
                                            <div className={cn('text-[9px] font-bold mt-0.5', previewColor ? 'text-emerald-700' : 'text-slate-600')}>
                                                {previewPage.stage.sectionTitle.split(':')[0]}
                                            </div>
                                        </div>
                                    </div>

                                    {/* 2. Öğrenci Bilgi Şeridi */}
                                    <div
                                        className={cn(
                                            'flex flex-wrap items-center justify-between gap-2 border border-slate-300 rounded px-2.5 py-1 text-[10px]',
                                            previewColor ? 'bg-emerald-50/60' : 'bg-slate-100'
                                        )}
                                    >
                                        <div>
                                            <span className="font-bold text-slate-600">Öğrenci: </span>
                                            <span className="font-extrabold text-slate-900">
                                                {previewPage.student?.displayName || '........................................'}
                                            </span>
                                        </div>
                                        <div>
                                            <span className="font-bold text-slate-600">Sınıf: </span>
                                            <span className="font-extrabold text-slate-900">{classNameLabel || '.......'}</span>
                                        </div>
                                        <div>
                                            <span className="font-bold text-slate-600">No: </span>
                                            <span className="font-extrabold text-slate-900">{previewPage.student?.studentNo || '.....'}</span>
                                        </div>
                                        <div>
                                            <span className="font-bold text-slate-600">Tarih: </span>
                                            <span className="font-extrabold text-slate-900">{new Date().toLocaleDateString('tr-TR')}</span>
                                        </div>
                                    </div>

                                    {/* 3. Yönerge */}
                                    {showRuleBox && previewPage.ruleText && (
                                        <div
                                            className={cn(
                                                'border border-slate-300 border-l-4 rounded p-1.5 text-[9.5px] leading-snug',
                                                previewColor ? 'bg-emerald-50/40 border-l-emerald-600' : 'bg-slate-50 border-l-slate-900'
                                            )}
                                        >
                                            <span
                                                className={cn(
                                                    'font-extrabold block text-[9px]',
                                                    previewColor ? 'text-emerald-700' : 'text-slate-900'
                                                )}
                                            >
                                                📖 YÖNERGE &amp; OKUMA KURALI
                                            </span>
                                            <p className="text-slate-800 font-medium line-clamp-2">{previewPage.ruleText}</p>
                                        </div>
                                    )}

                                    {/* 4. Çalışma Alanı: 30 Cüz Tablosu veya Arapça Kartlar */}
                                    {previewPage.isCuzStage ? (
                                        orientation === 'landscape' ? (
                                            <div className="space-y-1">
                                                <div className="grid grid-cols-2 gap-2">
                                                    {[0, 15].map(startIdx => (
                                                        <table key={startIdx} className="w-full border-collapse text-[8px] border border-slate-900">
                                                            <thead>
                                                                <tr className="bg-slate-100 border-b border-slate-900">
                                                                    <th className="p-0.5 border border-slate-300 text-center w-11">Cüz</th>
                                                                    <th className="p-0.5 border border-slate-300 text-left">Sayfa</th>
                                                                    <th className="p-0.5 border border-slate-300 text-center w-8">1</th>
                                                                    <th className="p-0.5 border border-slate-300 text-center w-8">2</th>
                                                                    <th className="p-0.5 border border-slate-300 text-center w-8">3</th>
                                                                    <th className="p-0.5 border border-slate-300 text-center w-11">İmza</th>
                                                                </tr>
                                                            </thead>
                                                            <tbody>
                                                                {Array.from({ length: 15 }, (_, offset) => {
                                                                    const idx = startIdx + offset;
                                                                    return (
                                                                        <tr key={idx} className="border-b border-slate-200">
                                                                            <td className="px-1 py-[1.5px] border border-slate-300 text-center font-bold">{idx + 1}.</td>
                                                                            <td className="px-1 py-[1.5px] border border-slate-300">
                                                                                {idx * 20 + 2}–{idx * 20 + 21}
                                                                            </td>
                                                                            <td className="py-[1.5px] border border-slate-300 text-center">☐</td>
                                                                            <td className="py-[1.5px] border border-slate-300 text-center">☐</td>
                                                                            <td className="py-[1.5px] border border-slate-300 text-center">☐</td>
                                                                            <td className="py-[1.5px] border border-slate-300" />
                                                                        </tr>
                                                                    );
                                                                })}
                                                            </tbody>
                                                        </table>
                                                    ))}
                                                </div>
                                            </div>
                                        ) : (
                                            <table className="w-full border-collapse text-[9px] border border-slate-900">
                                                <thead>
                                                    <tr className="bg-slate-100 border-b border-slate-900">
                                                        <th className="p-1 border border-slate-300 text-center w-12">Cüz</th>
                                                        <th className="p-1 border border-slate-300 text-left">Sayfa Aralığı</th>
                                                        <th className="p-1 border border-slate-300 text-center w-14">1. Oku</th>
                                                        <th className="p-1 border border-slate-300 text-center w-14">2. Oku</th>
                                                        <th className="p-1 border border-slate-300 text-center w-14">3. Oku</th>
                                                        <th className="p-1 border border-slate-300 text-center w-16">İmza</th>
                                                    </tr>
                                                </thead>
                                                <tbody>
                                                    {Array.from({ length: 10 }, (_, i) => (
                                                        <tr key={i} className="border-b border-slate-200">
                                                            <td className="p-0.5 border border-slate-300 text-center font-bold">{i + 1}. Cüz</td>
                                                            <td className="p-0.5 border border-slate-300">
                                                                Sayfa {i * 20 + 2} – {i * 20 + 21}
                                                            </td>
                                                            <td className="p-0.5 border border-slate-300 text-center">☐</td>
                                                            <td className="p-0.5 border border-slate-300 text-center">☐</td>
                                                            <td className="p-0.5 border border-slate-300 text-center">☐</td>
                                                            <td className="p-0.5 border border-slate-300" />
                                                        </tr>
                                                    ))}
                                                    <tr>
                                                        <td colSpan={6} className="p-1 text-center text-[8.5px] text-slate-500 italic">
                                                            ... (Çıktıda 1–30. Cüzlerin tamamı listelenir)
                                                        </td>
                                                    </tr>
                                                </tbody>
                                            </table>
                                        )
                                    ) : (
                                        <div
                                            className="grid gap-1.5"
                                            style={{
                                                direction: 'rtl',
                                                gridTemplateColumns: `repeat(${previewPage.colCount}, minmax(0, 1fr))`,
                                                ...(fitSinglePage && orientation === 'landscape'
                                                    ? {
                                                          gridTemplateRows: `repeat(${Math.max(1, Math.ceil(previewPage.items.length / previewPage.colCount))}, minmax(0, 1fr))`
                                                      }
                                                    : {})
                                            }}
                                        >
                                            {previewPage.items.map(item => {
                                                const isWrong = highlightStruggled && item.status === '-';
                                                const isHelp = highlightStruggled && item.status === 'o';
                                                const isDenseLandscape = fitSinglePage && orientation === 'landscape' && previewPage.colCount >= 6;
                                                return (
                                                    <div
                                                        key={item.index}
                                                        style={{ direction: 'ltr' }}
                                                        className={cn(
                                                            'border-[1.5px] rounded-md p-1 flex flex-col justify-between items-center overflow-hidden',
                                                            isDenseLandscape ? 'min-h-[44px]' : 'min-h-[54px]',
                                                            isWrong
                                                                ? previewColor
                                                                    ? 'border-rose-600 bg-rose-50/70 border-2'
                                                                    : 'border-slate-900 bg-slate-200/70 border-2'
                                                                : isHelp
                                                                  ? previewColor
                                                                      ? 'border-amber-500 bg-amber-50/70 border-2'
                                                                      : 'border-slate-700 bg-slate-100 border-2'
                                                                  : 'border-slate-900 bg-white'
                                                        )}
                                                    >
                                                        <div className="w-full flex items-center justify-between gap-1 text-[7.5px] border-b border-slate-200 pb-0.5">
                                                            <span className="font-extrabold text-slate-500">#{item.index}</span>
                                                            {isWrong || isHelp ? (
                                                                <span
                                                                    className={cn(
                                                                        'px-1 rounded text-[7px] font-black uppercase',
                                                                        isWrong
                                                                            ? previewColor
                                                                                ? 'bg-rose-100 text-rose-800'
                                                                                : 'bg-slate-900 text-white'
                                                                            : previewColor
                                                                              ? 'bg-amber-100 text-amber-800'
                                                                              : 'bg-slate-700 text-white'
                                                                    )}
                                                                >
                                                                    {isWrong ? 'Tekrar' : 'Yardım'}
                                                                </span>
                                                            ) : (
                                                                repetitionCount > 0 && (
                                                                    <div className="flex items-center gap-0.5 flex-wrap justify-end">
                                                                        {Array.from({ length: repetitionCount }, (_, n) => (
                                                                            <span key={n} className="inline-flex items-center">
                                                                                <i className="inline-block w-2 h-2 border border-slate-900 rounded-[1px]" />
                                                                            </span>
                                                                        ))}
                                                                    </div>
                                                                )
                                                            )}
                                                        </div>

                                                        <div
                                                            className={cn(
                                                                'w-full flex items-center justify-center my-auto p-0.5',
                                                                orientation === 'landscape'
                                                                    ? previewPage.colCount <= 4
                                                                        ? 'h-16 sm:h-20'
                                                                        : 'h-12 sm:h-14'
                                                                    : 'h-10'
                                                            )}
                                                        >
                                                            {item.img ? (
                                                                <img
                                                                    src={item.img}
                                                                    alt={item.name}
                                                                    className="w-full h-full max-h-full max-w-full object-contain pointer-events-none"
                                                                />
                                                            ) : (
                                                                <span className="text-2xl font-bold font-serif">{item.arabic}</span>
                                                            )}
                                                        </div>

                                                        {showPracticeLines ? (
                                                            <div className="w-full border-t border-dotted border-slate-400 h-3 mt-0.5" />
                                                        ) : previewHints ? (
                                                            <div className="w-full border-t border-slate-200 pt-0.5 text-center">
                                                                <span className="text-[7.5px] font-black text-slate-800 truncate block">
                                                                    {item.reading || item.name}
                                                                </span>
                                                            </div>
                                                        ) : preset === 'quiz' ? (
                                                            <div className="w-full border-t border-slate-200 pt-0.5 text-center">
                                                                <span className="text-[7px] text-slate-400 font-semibold block">
                                                                    Okunuşu: .......
                                                                </span>
                                                            </div>
                                                        ) : null}
                                                    </div>
                                                );
                                            })}
                                        </div>
                                    )}

                                    {/* Dua Metni */}
                                    {showDuaText && (previewPage.duaPronunciation || previewPage.duaMeaning) && (
                                        <div className="border border-slate-300 rounded p-2 bg-slate-50 text-[9px] leading-snug space-y-1">
                                            {previewPage.duaPronunciation && (
                                                <div>
                                                    <strong className="text-slate-800">Okunuşu: </strong>
                                                    <span className="text-slate-700">{previewPage.duaPronunciation}</span>
                                                </div>
                                            )}
                                            {previewPage.duaMeaning && (
                                                <div>
                                                    <strong className="text-slate-800">Anlamı: </strong>
                                                    <span className="text-slate-700">{previewPage.duaMeaning}</span>
                                                </div>
                                            )}
                                        </div>
                                    )}

                                    {/* Haftalık Ev Ödevi Takip Çizelgesi */}
                                    {previewTracker && (
                                        <div
                                            className={cn(
                                                'border-[1.5px] border-slate-900 rounded p-1.5 space-y-1',
                                                previewColor ? 'bg-emerald-50/40' : 'bg-slate-50'
                                            )}
                                        >
                                            <div className="text-[8.5px] font-black flex items-center gap-1 text-slate-800">
                                                <CalendarDays className="w-3 h-3" />
                                                <span>HAFTALIK EV OKUMA &amp; VELİ TAKİP ÇİZELGESİ</span>
                                            </div>
                                            <div className="grid grid-cols-7 gap-1 text-center">
                                                {['Pzt', 'Sal', 'Çar', 'Per', 'Cum', 'Cmt', 'Paz'].map(d => (
                                                    <div key={d} className="bg-white border border-slate-300 rounded p-0.5 text-[7.5px]">
                                                        <div className="font-black text-slate-800">{d}</div>
                                                        <div className="text-slate-500">☐</div>
                                                    </div>
                                                ))}
                                            </div>
                                        </div>
                                    )}

                                    {/* Alt Değerlendirme & İmza */}
                                    {showEvaluationRubric && (
                                        <div className="border-t-2 border-slate-900 pt-1.5 flex justify-between items-end gap-2 text-[9px]">
                                            <div className="space-y-0.5">
                                                <span className="font-extrabold text-slate-900 block">Öğretmen Değerlendirmesi:</span>
                                                <div className="flex flex-wrap gap-2 text-slate-700">
                                                    <span>☐ Pekiyi (100)</span>
                                                    <span>☐ İyi (85)</span>
                                                    <span>☐ Orta (70)</span>
                                                    <span>☐ Tekrar</span>
                                                </div>
                                                <div className="font-bold text-slate-600">
                                                    Puan: _____ / 100
                                                    {customNote.trim() ? ` • Not: ${customNote.trim()}` : ''}
                                                </div>
                                            </div>
                                            <div className="flex gap-4 text-center shrink-0">
                                                <div>
                                                    <span className="font-bold text-slate-600">Öğretmen</span>
                                                    <div className="w-14 border-b border-dotted border-slate-900 mt-3" />
                                                </div>
                                                <div>
                                                    <span className="font-bold text-slate-600">Veli</span>
                                                    <div className="w-14 border-b border-dotted border-slate-900 mt-3" />
                                                </div>
                                            </div>
                                        </div>
                                    )}
                                </div>
                            )}
                        </div>
                    </div>
                </div>
            </DialogContent>
        </Dialog>
    );
}
