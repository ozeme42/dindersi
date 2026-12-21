'use client';

import React, { useState, useEffect, useRef, useMemo, useCallback } from 'react';
import {
    Dialog,
    DialogContent,
    DialogHeader,
    DialogTitle,
    DialogDescription
} from "@/components/ui/dialog";
import { Badge } from "@/components/ui/badge";
import {
    Volume2,
    VolumeX,
    ChevronDown,
    ChevronLeft,
    ChevronRight,
    CheckCircle2,
    XCircle,
    HelpCircle,
    Save,
    Loader2,
    RotateCcw,
    Sparkles,
    BookOpen,
    Sun,
    Moon,
    Maximize2,
    Minimize2,
    LayoutGrid,
    Check,
    X,
    Trash2,
    GraduationCap,
    Eye,
    EyeOff,
    ArrowRight,
    ArrowLeftRight,
    Smartphone
} from "lucide-react";
import type { QuranRemoteState, QuranRemoteActionHandlers } from "./quran-remote-modal";
import { SmartboardStudentBar, SmartboardStudentRosterOverlay } from "./components/smartboard-student-bar";
import { StagePickerOverlay } from "./components/stage-picker-overlay";
import { cn } from "@/lib/utils";
import { 
    ELIFBA_STAGES, 
    ALL_ELIFBA_STAGES, 
    DIYANET_ELIFBA_STAGES, 
    DIYANET_SECTIONS, 
    ElifbaStage, 
    getStageItemAssetUrls,
    getNextDiyanetStage,
    getDiyanetStepNumber,
    isDiyanetStageCompleted,
    mapLegacyStageIdToDiyanet,
    LEGACY_STAGE_ALIASES,
    CUZ1_LETTER_META,
    getStageItemMeta
} from "@/lib/elifba-curriculum";
import { saveStudentQuranProgress, type QuranStudentProgress } from "./actions";
import { useToast } from "@/hooks/use-toast";
import type { UserProfile } from "@/lib/types";

// Fiziksel Kart Tema Renkleri
const CARD_COLOR_THEMES = [
    { border: 'border-amber-400', glow: 'shadow-amber-500/20', headerGradient: 'bg-gradient-to-r from-amber-500 to-orange-500 text-white', footerBg: 'bg-amber-50/70', badgeBg: 'bg-amber-500 text-slate-950' },
    { border: 'border-emerald-400', glow: 'shadow-emerald-500/20', headerGradient: 'bg-gradient-to-r from-emerald-500 to-teal-500 text-white', footerBg: 'bg-emerald-50/70', badgeBg: 'bg-emerald-500 text-white' },
    { border: 'border-cyan-400', glow: 'shadow-cyan-500/20', headerGradient: 'bg-gradient-to-r from-cyan-500 to-blue-500 text-white', footerBg: 'bg-cyan-50/70', badgeBg: 'bg-cyan-500 text-white' },
    { border: 'border-rose-400', glow: 'shadow-rose-500/20', headerGradient: 'bg-gradient-to-r from-rose-500 to-pink-500 text-white', footerBg: 'bg-rose-50/70', badgeBg: 'bg-rose-500 text-white' },
    { border: 'border-violet-400', glow: 'shadow-violet-500/20', headerGradient: 'bg-gradient-to-r from-violet-500 to-purple-500 text-white', footerBg: 'bg-violet-50/70', badgeBg: 'bg-violet-500 text-white' },
];

interface LiveQuranTesterProps {
    isOpen: boolean;
    onClose: () => void;
    student: UserProfile | null;
    allStudents: UserProfile[];
    onSelectStudent: (student: UserProfile) => void;
    currentProgress?: QuranStudentProgress;
    initialStageId?: string;
    classId: string;
    className: string;
    branch: string;
    onProgressSaved?: () => void;
    ambianceTheme?: 'dark' | 'light';
    onOpenRemote?: () => void;
    isPhoneConnected?: boolean;
    onRemoteStateChange?: (state: QuranRemoteState, handlers: QuranRemoteActionHandlers) => void;
    remoteOverlayNode?: React.ReactNode;
}

// Ses Sentezleyici (Doğru / Yanlış / Yardım Efektleri)
const playFeedbackChime = (type: 'correct' | 'wrong' | 'help') => {
    try {
        const AudioCtx = window.AudioContext || (window as any).webkitAudioContext;
        if (!AudioCtx) return;
        const ctx = new AudioCtx();

        if (type === 'correct') {
            const osc1 = ctx.createOscillator();
            const osc2 = ctx.createOscillator();
            const gain = ctx.createGain();

            osc1.type = 'triangle';
            osc2.type = 'sine';

            osc1.frequency.setValueAtTime(523.25, ctx.currentTime); // C5
            osc1.frequency.exponentialRampToValueAtTime(783.99, ctx.currentTime + 0.15); // G5

            osc2.frequency.setValueAtTime(659.25, ctx.currentTime + 0.05); // E5
            osc2.frequency.exponentialRampToValueAtTime(1046.50, ctx.currentTime + 0.25); // C6

            gain.gain.setValueAtTime(0.15, ctx.currentTime);
            gain.gain.exponentialRampToValueAtTime(0.001, ctx.currentTime + 0.35);

            osc1.connect(gain);
            osc2.connect(gain);
            gain.connect(ctx.destination);

            osc1.start();
            osc2.start(ctx.currentTime + 0.05);
            osc1.stop(ctx.currentTime + 0.35);
            osc2.stop(ctx.currentTime + 0.35);
        } else if (type === 'wrong') {
            const osc = ctx.createOscillator();
            const gain = ctx.createGain();
            osc.type = 'sawtooth';
            osc.frequency.setValueAtTime(180, ctx.currentTime);
            osc.frequency.linearRampToValueAtTime(130, ctx.currentTime + 0.2);

            gain.gain.setValueAtTime(0.12, ctx.currentTime);
            gain.gain.exponentialRampToValueAtTime(0.001, ctx.currentTime + 0.25);

            osc.connect(gain);
            gain.connect(ctx.destination);
            osc.start();
            osc.stop(ctx.currentTime + 0.25);
        } else {
            const osc = ctx.createOscillator();
            const gain = ctx.createGain();
            osc.type = 'sine';
            osc.frequency.setValueAtTime(440, ctx.currentTime);
            gain.gain.setValueAtTime(0.1, ctx.currentTime);
            gain.gain.exponentialRampToValueAtTime(0.001, ctx.currentTime + 0.2);
            osc.connect(gain);
            gain.connect(ctx.destination);
            osc.start();
            osc.stop(ctx.currentTime + 0.2);
        }
    } catch {
        // AudioContext engellenirse sessiz kal
    }
};

export function LiveQuranTester({
    isOpen,
    onClose,
    student,
    allStudents,
    onSelectStudent,
    currentProgress,
    initialStageId,
    classId,
    className,
    branch,
    onProgressSaved,
    ambianceTheme = 'light',
    onOpenRemote,
    isPhoneConnected = false,
    onRemoteStateChange,
    remoteOverlayNode
}: LiveQuranTesterProps) {
    const { toast } = useToast();
    
    // Aktif Aşama
    const [selectedStageId, setSelectedStageId] = useState<string>(initialStageId || 'harfler');
    const [currentItemIndex, setCurrentItemIndex] = useState<number>(1);
    
    // Kart Görünümü: 'light' (Temiz Beyaz Hat Kartı - Varsayılan) | 'dark' (Karanlık Stüdyo Tablet)
    const [cardTheme, setCardTheme] = useState<'light' | 'dark'>(ambianceTheme || 'light');

    // Dışarıdan gelen ambianceTheme prop'u ile senkronize et
    useEffect(() => {
        if (ambianceTheme) {
            setCardTheme(ambianceTheme);
        }
    }, [ambianceTheme]);

    const isLight = cardTheme === 'light';

    // Görünüm Modu: 'flashcard' (Büyük Kart) | 'grid' (Tüm Harfler / Pano)
    const [mode, setMode] = useState<'flashcard' | 'grid'>('flashcard');
    const [gridFilter, setGridFilter] = useState<'all' | '+' | '-' | 'o' | 'empty'>('all');

    // Hızlı Okuyucular İçin Yan Yana Kart Sayısı (1..4) & Okuma Yönü (Sağdan Sola / Soldan Sağa)
    const [cardsPerView, setCardsPerView] = useState<1 | 2 | 3 | 4>(() => {
        if (typeof window !== 'undefined') {
            const saved = Number(localStorage.getItem('quran_tracker_cards_per_view'));
            if (saved === 1 || saved === 2 || saved === 3 || saved === 4) return saved;
        }
        return 1;
    });
    const [readingDirection, setReadingDirection] = useState<'rtl' | 'ltr'>(() => {
        if (typeof window !== 'undefined') {
            const saved = localStorage.getItem('quran_tracker_reading_dir');
            if (saved === 'ltr' || saved === 'rtl') return saved;
        }
        return 'rtl';
    });

    const handleChangeCardsPerView = useCallback((count: 1 | 2 | 3 | 4) => {
        setCardsPerView(count);
        setMode('flashcard');
        try {
            localStorage.setItem('quran_tracker_cards_per_view', String(count));
        } catch {}
    }, []);

    const toggleReadingDirection = useCallback(() => {
        setReadingDirection(prev => {
            const next = prev === 'rtl' ? 'ltr' : 'rtl';
            try {
                localStorage.setItem('quran_tracker_reading_dir', next);
            } catch {}
            return next;
        });
    }, []);

    // Tam Ekran Durumu
    const [isFullscreen, setIsFullscreen] = useState(false);
    const modalRef = useRef<HTMLDivElement | null>(null);

    // Akıllı Tahta Modu (html.board-mode) — dokunmatik hedefleri ve yerleşimi uyarlar
    const [boardMode, setBoardMode] = useState(false);
    useEffect(() => {
        const syncBoardMode = () => setBoardMode(document.documentElement.classList.contains('board-mode'));
        syncBoardMode();
        const observer = new MutationObserver(syncBoardMode);
        observer.observe(document.documentElement, { attributes: true, attributeFilter: ['class'] });
        return () => observer.disconnect();
    }, []);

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
            const isDocFs = !!document.fullscreenElement;
            const isWinFs = typeof window !== 'undefined' && (
                window.innerHeight === window.screen.height && window.innerWidth === window.screen.width
            );
            setIsFullscreen(isDocFs || isWinFs);
        };
        document.addEventListener('fullscreenchange', handleFullscreenChange);
        window.addEventListener('resize', handleFullscreenChange);
        return () => {
            document.removeEventListener('fullscreenchange', handleFullscreenChange);
            window.removeEventListener('resize', handleFullscreenChange);
        };
    }, []);

    // Öğrenci & Aşama Tam Ekran Uyumlu Seçici Overlay State'leri
    const [isStudentPickerOpen, setIsStudentPickerOpen] = useState(false);
    const [isStagePickerOpen, setIsStagePickerOpen] = useState(false);

    // Ayarlar
    const [soundEnabled, setSoundEnabled] = useState(true);
    const [autoPlayAudio, setAutoPlayAudio] = useState(false);
    const [isSaving, setIsSaving] = useState(false);

    // Harf Okunuş & İpucu Gizleme Seçeneği (Öğrenci okurken ipucunu gizleme)
    const [hideHints, setHideHints] = useState<boolean>(() => {
        if (typeof window !== 'undefined') {
            return localStorage.getItem('quran_tracker_hide_hints') === 'true';
        }
        return false;
    });

    const toggleHideHints = useCallback(() => {
        setHideHints(prev => {
            const next = !prev;
            if (typeof window !== 'undefined') {
                localStorage.setItem('quran_tracker_hide_hints', String(next));
            }
            return next;
        });
    }, []);

    // Kart Değerlendirmeleri (1..itemCount => '+' | 'o' | '-')
    const [cardStatuses, setCardStatuses] = useState<{ [index: number]: '+' | 'o' | '-' }>({});

    // Ses Çalıcı Ref
    const audioRef = useRef<HTMLAudioElement | null>(null);

    const currentStage = useMemo(() => {
        return ALL_ELIFBA_STAGES.find(s => s.id === selectedStageId) || ALL_ELIFBA_STAGES[0];
    }, [selectedStageId]);

    // Başlangıç aşaması güncellendiğinde, öğrenci değiştiğinde veya modal açıldığında
    // Öğrencinin sıradaki henüz geçmediği (veya devam ettiği) aşamayı otomatik belirle
    useEffect(() => {
        if (!isOpen || !student) return;

        const stages = currentProgress?.stages;

        // 1. Eğer açıkça bir initialStageId verilmişse ve öğrenci bu aşamayı HENÜZ GEÇMEMİŞSE, o aşamayı aç
        if (initialStageId) {
            const mappedInitial = mapLegacyStageIdToDiyanet(initialStageId);
            const isInitialPassed = isDiyanetStageCompleted(stages, mappedInitial);
            if (!isInitialPassed) {
                setSelectedStageId(mappedInitial);
                return;
            }
        }

        // 2. initialStageId verilmediyse veya zaten geçilmişse:
        // Öğrencinin aktif çalıştığı (in_progress) VE henüz geçmediği bir aşama var mı?
        const inProgressStage = DIYANET_ELIFBA_STAGES.find(s => {
            if (s.category === 'quran') return false;
            if (isDiyanetStageCompleted(stages, s.id)) return false;
            return stages?.[s.id]?.status === 'in_progress';
        });

        if (inProgressStage) {
            setSelectedStageId(inProgressStage.id);
            return;
        }

        // 3. Sıradaki henüz geçilmemiş İLK Diyanet aşaması (Adım 1..30)
        const firstUncompletedStage = DIYANET_ELIFBA_STAGES.find(s => {
            if (s.category === 'quran') return false;
            return !isDiyanetStageCompleted(stages, s.id);
        });

        if (firstUncompletedStage) {
            setSelectedStageId(firstUncompletedStage.id);
            return;
        }

        // 4. Tüm aşamalar geçildiyse Kur'an / Cüz aşaması
        setSelectedStageId('cuz');
    }, [isOpen, initialStageId, student?.uid, currentProgress]);

    // Aşama veya öğrenci değiştiğinde kart indexini 1'e al ve kayıtlı harf durumlarını yükle
    useEffect(() => {
        setCurrentItemIndex(1);
        if (!student?.uid) {
            setCardStatuses({});
            return;
        }

        const stages = currentProgress?.stages || {};
        let savedStatuses = stages[selectedStageId]?.itemStatuses;

        if (!savedStatuses) {
            // Eski ID eşleştirmesi kontrolü (harfler -> cuz1 vb.)
            for (const [legacyId, mappedId] of Object.entries(LEGACY_STAGE_ALIASES)) {
                if (mappedId === selectedStageId && stages[legacyId]?.itemStatuses) {
                    savedStatuses = stages[legacyId].itemStatuses;
                    break;
                }
            }
        }

        if (savedStatuses && typeof savedStatuses === 'object') {
            const parsed: Record<number, '+' | 'o' | '-'> = {};
            for (const [key, val] of Object.entries(savedStatuses)) {
                const num = Number(key);
                if (!isNaN(num) && (val === '+' || val === 'o' || val === '-')) {
                    parsed[num] = val;
                }
            }
            setCardStatuses(parsed);
        } else {
            setCardStatuses({});
        }
    }, [selectedStageId, student?.uid, isOpen, currentProgress]);

    // Mevcut kartın varlık URL'leri
    const currentAsset = useMemo(() => {
        return getStageItemAssetUrls(currentStage.id, currentItemIndex);
    }, [currentStage.id, currentItemIndex]);

    // Kart tema rengi
    const currentCardTheme = useMemo(() => {
        return CARD_COLOR_THEMES[currentItemIndex % CARD_COLOR_THEMES.length];
    }, [currentItemIndex]);

    // Orijinal Sesi Çal
    const playStageAudio = useCallback((itemIndex?: number) => {
        const targetIndex = itemIndex ?? currentItemIndex;
        const asset = getStageItemAssetUrls(currentStage.id, targetIndex);
        if (!asset?.audio) return;
        try {
            if (audioRef.current) {
                audioRef.current.pause();
                audioRef.current.currentTime = 0;
            }
            const audio = new Audio(asset.audio);
            audioRef.current = audio;
            audio.play().catch(e => console.log("Ses oynatılamadı:", e));
        } catch (e) {
            console.error("Audio error:", e);
        }
    }, [currentStage.id, currentItemIndex]);

    // Otomatik ses çal
    useEffect(() => {
        if (mode === 'flashcard' && autoPlayAudio && currentAsset?.audio) {
            playStageAudio();
        }
    }, [mode, currentItemIndex, autoPlayAudio, currentAsset?.audio, playStageAudio]);

    // İlerleme ve İstatistikler
    const stats = useMemo(() => {
        const total = currentStage.itemCount;
        const correct = Object.values(cardStatuses).filter(s => s === '+').length;
        const help = Object.values(cardStatuses).filter(s => s === 'o').length;
        const wrong = Object.values(cardStatuses).filter(s => s === '-').length;
        const evaluated = Object.keys(cardStatuses).length;
        const score = total > 0 ? Math.round(((correct + help * 0.5) / total) * 100) : 0;
        return { total, correct, help, wrong, evaluated, score };
    }, [cardStatuses, currentStage.itemCount]);

    // Ekranda Yan Yana Gösterilen Kart İndeksleri (1'li veya 2-4'lü hızlı okuma)
    const visibleItemIndices = useMemo(() => {
        const count = Math.min(cardsPerView, Math.max(1, currentStage.itemCount - currentItemIndex + 1));
        return Array.from({ length: count }, (_, i) => currentItemIndex + i).filter(n => n <= currentStage.itemCount);
    }, [cardsPerView, currentItemIndex, currentStage.itemCount]);

    const handlePrevGroup = useCallback(() => {
        setCurrentItemIndex(prev => Math.max(1, prev - cardsPerView));
    }, [cardsPerView]);

    const handleNextGroup = useCallback(() => {
        setCurrentItemIndex(prev => (prev + cardsPerView <= currentStage.itemCount ? prev + cardsPerView : prev));
    }, [cardsPerView, currentStage.itemCount]);

    // Tekil kart durumu değiştirme (Çoklu kart modunda tek bir kelimeyi işaretlemek için)
    const handleMarkSingleCard = useCallback((itemNum: number, status: '+' | 'o' | '-') => {
        setCardStatuses(prev => {
            const updated = { ...prev };
            if (updated[itemNum] === status) {
                delete updated[itemNum];
            } else {
                updated[itemNum] = status;
            }
            return updated;
        });

        if (soundEnabled) {
            if (status === '+') playFeedbackChime('correct');
            else if (status === 'o') playFeedbackChime('help');
            else playFeedbackChime('wrong');
        }
    }, [soundEnabled]);

    // Kart Değerlendirme (Tekli veya yan yana gruptaki kartları işaretle ve sıradaki gruba geç)
    const handleMark = useCallback((status: '+' | 'o' | '-') => {
        if (cardsPerView === 1) {
            setCardStatuses(prev => ({ ...prev, [currentItemIndex]: status }));
        } else {
            setCardStatuses(prev => {
                const updated = { ...prev };
                const hasUnmarked = visibleItemIndices.some(num => !updated[num]);
                visibleItemIndices.forEach(num => {
                    if (!hasUnmarked || !updated[num]) {
                        updated[num] = status;
                    }
                });
                return updated;
            });
        }

        if (soundEnabled) {
            if (status === '+') playFeedbackChime('correct');
            else if (status === 'o') playFeedbackChime('help');
            else playFeedbackChime('wrong');
        }

        // Sonraki gruba geç (eğer son grup değilse)
        if (currentItemIndex + cardsPerView <= currentStage.itemCount) {
            setCurrentItemIndex(prev => prev + cardsPerView);
        }
    }, [cardsPerView, currentItemIndex, currentStage.itemCount, soundEnabled, visibleItemIndices]);

    // Pano / Izgara Filtrelenmiş Harf Listesi
    const filteredGridItems = useMemo(() => {
        const items = Array.from({ length: currentStage.itemCount }, (_, i) => i + 1);
        if (gridFilter === 'all') return items;
        return items.filter(num => {
            const st = cardStatuses[num] || null;
            if (gridFilter === 'empty') return st === null;
            return st === gridFilter;
        });
    }, [currentStage.itemCount, cardStatuses, gridFilter]);

    // Klavye Kısayolları
    useEffect(() => {
        if (!isOpen) return;

        const handleKeyDown = (e: KeyboardEvent) => {
            if (
                e.altKey ||
                e.ctrlKey ||
                e.metaKey ||
                isStudentPickerOpen ||
                isStagePickerOpen ||
                document.activeElement?.tagName === 'INPUT' ||
                document.activeElement?.tagName === 'TEXTAREA'
            ) {
                return;
            }

            if (e.key.toLowerCase() === 'p' || e.key.toLowerCase() === 'g') {
                e.preventDefault();
                setMode(prev => prev === 'flashcard' ? 'grid' : 'flashcard');
                return;
            }

            if (e.key.toLowerCase() === 'f') {
                e.preventDefault();
                toggleFullscreen();
                return;
            }

            if (e.key.toLowerCase() === 't') {
                e.preventDefault();
                setCardTheme(prev => prev === 'dark' ? 'light' : 'dark');
                return;
            }

            if (e.key.toLowerCase() === 'm') {
                e.preventDefault();
                setSoundEnabled(prev => !prev);
                return;
            }

            if (e.key.toLowerCase() === 'h') {
                e.preventDefault();
                toggleHideHints();
                return;
            }

            if (mode === 'flashcard') {
                if (e.key === '1' || e.key === 'q' || e.key === 'Q') {
                    e.preventDefault();
                    handleMark('+');
                } else if (e.key === '2' || e.key === 'w' || e.key === 'W') {
                    e.preventDefault();
                    handleMark('o');
                } else if (e.key === '3' || e.key === 'e' || e.key === 'E') {
                    e.preventDefault();
                    handleMark('-');
                } else if (e.key === 'ArrowRight' || e.key === 'd' || e.key === 'D') {
                    e.preventDefault();
                    handleNextGroup();
                } else if (e.key === 'ArrowLeft' || e.key === 'a' || e.key === 'A') {
                    e.preventDefault();
                    handlePrevGroup();
                } else if (e.key === ' ' || e.key === 'Spacebar') {
                    e.preventDefault();
                    playStageAudio();
                }
            }
        };

        window.addEventListener('keydown', handleKeyDown);
        return () => window.removeEventListener('keydown', handleKeyDown);
    }, [isOpen, mode, isStudentPickerOpen, isStagePickerOpen, handleMark, handleNextGroup, handlePrevGroup, playStageAudio, toggleFullscreen, toggleHideHints]);

    // Sonuçları Kaydet
    const handleSaveProgress = async () => {
        if (!student) return;
        setIsSaving(true);

        const isPassed = stats.score >= 70;
        const status = isPassed ? 'completed' : 'in_progress';

        const res = await saveStudentQuranProgress({
            studentUid: student.uid,
            studentName: student.displayName || 'İsimsiz Öğrenci',
            studentNumber: student.studentNumber,
            classId,
            className,
            branch,
            stageId: currentStage.id,
            status,
            score: stats.score,
            passedCount: stats.correct,
            totalCount: stats.total,
            itemStatuses: cardStatuses,
            notes: `${stats.correct} doğru, ${stats.help} yardımla, ${stats.wrong} tekrar.`
        });

        if (res.success) {
            toast({
                title: isPassed ? "Tebrikler! Aşama Geçildi 🎉" : "İlerleme Kaydedildi",
                description: `${student.displayName} için ${currentStage.title} değerlendirmesi kaydedildi (Başarı: %${stats.score}).`
            });
            if (isPassed && nextStage) {
                setSelectedStageId(nextStage.id);
                setCurrentItemIndex(1);
                setCardStatuses({});
            }
            onProgressSaved?.();
        } else {
            toast({
                title: "Kayıt Hatası",
                description: res.error || "İlerleme kaydedilemedi.",
                variant: "destructive"
            });
        }
        setIsSaving(false);
    };

    // Sıradaki Diyanet Aşaması
    const nextStage = useMemo(() => {
        return getNextDiyanetStage(currentStage.id);
    }, [currentStage.id]);

    // Sonraki Aşamaya Terfi Ettir (Tek Tıkla Geçiş)
    const handlePromoteToNextStage = async () => {
        if (!student || !nextStage) return;
        setIsSaving(true);
        try {
            // 1. Mevcut aşamayı tamamlandı olarak kaydet
            await saveStudentQuranProgress({
                studentUid: student.uid,
                studentName: student.displayName || 'İsimsiz Öğrenci',
                studentNumber: student.studentNumber,
                classId,
                className,
                branch,
                stageId: currentStage.id,
                status: 'completed',
                score: Math.max(stats.score, 85),
                passedCount: stats.correct,
                totalCount: stats.total,
                itemStatuses: cardStatuses,
                notes: `Diyanet Adım ${currentStage.stepNumber} (${currentStage.shortTitle}) başarıyla geçildi.`
            });

            // 2. Bir sonraki aşamaya terfi et
            await saveStudentQuranProgress({
                studentUid: student.uid,
                studentName: student.displayName || 'İsimsiz Öğrenci',
                studentNumber: student.studentNumber,
                classId,
                className,
                branch,
                stageId: nextStage.id,
                status: 'in_progress'
            });

            toast({
                title: "Tebrikler! Sonraki Adıma Geçildi 🎉",
                description: `${student.displayName} başarıyla ${nextStage.title} aşamasına terfi ettirildi!`
            });

            setSelectedStageId(nextStage.id);
            setCurrentItemIndex(1);
            setCardStatuses({});
            onProgressSaved?.();
        } catch (err) {
            console.error("Aşama ilerletme hatası:", err);
            toast({
                title: "Hata",
                description: "Sonraki aşamaya geçilirken bir sorun oluştu.",
                variant: "destructive"
            });
        } finally {
            setIsSaving(false);
        }
    };

    const currentStudentIndex = useMemo(() => {
        if (!student) return 0;
        return allStudents.findIndex(s => s.uid === student.uid);
    }, [allStudents, student]);

    const handlePrevStudent = useCallback(() => {
        if (currentStudentIndex > 0) {
            onSelectStudent(allStudents[currentStudentIndex - 1]);
        }
    }, [currentStudentIndex, allStudents, onSelectStudent]);

    const handleNextStudent = useCallback(() => {
        if (currentStudentIndex < allStudents.length - 1) {
            onSelectStudent(allStudents[currentStudentIndex + 1]);
        }
    }, [currentStudentIndex, allStudents, onSelectStudent]);

    const handlePickRandomStudent = useCallback(() => {
        if (allStudents.length <= 1) return;
        const candidates = allStudents.filter(s => s.uid !== student?.uid);
        if (candidates.length === 0) return;
        const picked = candidates[Math.floor(Math.random() * candidates.length)];
        onSelectStudent(picked);
        toast({
            title: "Kura Çekildi 🎲",
            description: `Sıradaki öğrenci: ${picked.displayName}`
        });
    }, [allStudents, student?.uid, onSelectStudent, toast]);

    const handleSaveAndNextStudent = async () => {
        if (!student || currentStudentIndex >= allStudents.length - 1) return;
        setIsSaving(true);
        const isPassed = stats.score >= 70;
        const res = await saveStudentQuranProgress({
            studentUid: student.uid,
            studentName: student.displayName || 'İsimsiz Öğrenci',
            studentNumber: student.studentNumber,
            classId,
            className,
            branch,
            stageId: currentStage.id,
            status: isPassed ? 'completed' : 'in_progress',
            score: stats.score,
            passedCount: stats.correct,
            totalCount: stats.total,
            itemStatuses: cardStatuses,
            notes: `${stats.correct} doğru, ${stats.help} yardımla, ${stats.wrong} tekrar.`
        });

        setIsSaving(false);
        if (res.success) {
            const nextStudent = allStudents[currentStudentIndex + 1];
            toast({
                title: isPassed ? "Kaydedildi & Sıradaki Öğrenci 🎉" : "Kaydedildi & Sıradaki Öğrenci",
                description: `${student.displayName} (%${stats.score}) kaydedildi → ${nextStudent.displayName} açıldı.`
            });
            onProgressSaved?.();
            onSelectStudent(nextStudent);
        } else {
            toast({
                title: "Kayıt Hatası",
                description: res.error || "İlerleme kaydedilemedi.",
                variant: "destructive"
            });
        }
    };

    // Alt+← / Alt+→ ile hızlı öğrenci değiştirme & ESC ile açık liste kapatma
    useEffect(() => {
        if (!isOpen) return;
        const onAltNav = (e: KeyboardEvent) => {
            if (e.key === 'Escape' && (isStudentPickerOpen || isStagePickerOpen)) {
                e.stopPropagation();
                setIsStudentPickerOpen(false);
                setIsStagePickerOpen(false);
                return;
            }
            if (e.altKey && e.key === 'ArrowLeft') {
                e.preventDefault();
                handlePrevStudent();
            } else if (e.altKey && e.key === 'ArrowRight') {
                e.preventDefault();
                handleNextStudent();
            }
        };
        window.addEventListener('keydown', onAltNav, true);
        return () => window.removeEventListener('keydown', onAltNav, true);
    }, [isOpen, isStudentPickerOpen, isStagePickerOpen, handlePrevStudent, handleNextStudent]);

    // Aşama / Harf Bilgisi (Zengin Karakter & Mahreç Meta Verisi)
    const letterMeta = getStageItemMeta(currentStage.id, currentItemIndex);
    const letterReading = letterMeta?.reading || letterMeta?.name || '';
    const letterLabel = letterMeta
        ? letterMeta.reading && letterMeta.reading !== letterMeta.name
            ? `${letterMeta.name} • ${letterMeta.reading}${letterMeta.arabic ? ` (${letterMeta.arabic})` : ''}`
            : letterMeta.arabic
            ? `${letterMeta.name} (${letterMeta.arabic})`
            : letterMeta.name
        : '';
    const letterHint = letterMeta
        ? letterMeta.reading && letterMeta.reading !== letterMeta.name
            ? `${letterMeta.name}: ${letterMeta.reading}`
            : letterMeta.desc
            ? `${letterMeta.name} — ${letterMeta.desc}`
            : letterMeta.name
        : '';

    const latestHandlersRef = useRef<QuranRemoteActionHandlers>({});
    latestHandlersRef.current = {
        onMark: handleMark,
        onPrevItem: handlePrevGroup,
        onNextItem: handleNextGroup,
        onPlayAudio: () => playStageAudio(),
        onSave: handleSaveProgress,
        onSaveAndNext: handleSaveAndNextStudent,
        onPromote: handlePromoteToNextStage,
        onPrevStudent: handlePrevStudent,
        onNextStudent: handleNextStudent,
        onRandomStudent: handlePickRandomStudent,
        onToggleMode: () => setMode(prev => prev === 'flashcard' ? 'grid' : 'flashcard'),
        onResetCards: () => setCardStatuses({}),
    };

    const currentItemStatus = cardStatuses[currentItemIndex] || null;
    useEffect(() => {
        if (!isOpen || !onRemoteStateChange || !student) return;
        const label = cardsPerView > 1
            ? visibleItemIndices.map(n => getStageItemMeta(currentStage.id, n)?.arabic || `#${n}`).join('  •  ')
            : (letterMeta?.arabic || `#${currentItemIndex}`);
        const latin = cardsPerView > 1
            ? visibleItemIndices.map(n => {
                const m = getStageItemMeta(currentStage.id, n);
                return m?.reading || m?.name || `#${n}`;
            }).join(' | ')
            : (letterReading || `${currentStage.shortTitle} #${currentItemIndex}`);

        onRemoteStateChange(
            {
                testerOpen: true,
                studentName: student.displayName || 'İsimsiz Öğrenci',
                studentIndex: currentStudentIndex,
                totalStudents: allStudents.length,
                className,
                stageId: currentStage.id,
                stageNumber: currentStage.stepNumber || 1,
                stageTitle: currentStage.shortTitle || currentStage.title,
                currentItemIndex,
                itemCount: currentStage.itemCount,
                currentItemLabel: label,
                currentItemLatin: latin,
                currentStatus: currentItemStatus,
                stats,
                canSaveAndNext: currentStudentIndex < allStudents.length - 1,
                canPromoteStage: Boolean(nextStage && stats.score >= 70),
                nextStageTitle: nextStage?.shortTitle || '',
                cardsPerView,
                mode,
            },
            {
                onMark: (s) => latestHandlersRef.current.onMark?.(s),
                onPrevItem: () => latestHandlersRef.current.onPrevItem?.(),
                onNextItem: () => latestHandlersRef.current.onNextItem?.(),
                onPlayAudio: () => latestHandlersRef.current.onPlayAudio?.(),
                onSave: () => latestHandlersRef.current.onSave?.(),
                onSaveAndNext: () => latestHandlersRef.current.onSaveAndNext?.(),
                onPromote: () => latestHandlersRef.current.onPromote?.(),
                onPrevStudent: () => latestHandlersRef.current.onPrevStudent?.(),
                onNextStudent: () => latestHandlersRef.current.onNextStudent?.(),
                onRandomStudent: () => latestHandlersRef.current.onRandomStudent?.(),
                onToggleMode: () => latestHandlersRef.current.onToggleMode?.(),
                onResetCards: () => latestHandlersRef.current.onResetCards?.(),
            }
        );
    }, [
        isOpen,
        onRemoteStateChange,
        student,
        currentStudentIndex,
        allStudents.length,
        className,
        currentStage.id,
        currentStage.stepNumber,
        currentStage.shortTitle,
        currentStage.title,
        currentStage.itemCount,
        currentItemIndex,
        currentItemStatus,
        stats,
        nextStage,
        cardsPerView,
        mode,
        visibleItemIndices,
        letterMeta?.arabic,
        letterMeta?.name,
        letterMeta?.reading,
        letterReading,
        letterLabel,
        letterHint,
    ]);

    if (!student) return null;

    return (
        <Dialog open={isOpen} onOpenChange={(open) => !open && onClose()}>
            <DialogContent
                ref={modalRef}
                overlayClassName="bg-slate-950/80"
                className={cn(
                    "p-0 gap-0 overflow-hidden flex flex-col shadow-2xl transition-all duration-300 select-none [&>button:last-child]:hidden",
                    isLight
                        ? "bg-gradient-to-br from-[#f7f8ff] via-white to-[#eef2ff] text-slate-900 border-slate-200"
                        : "bg-gradient-to-br from-indigo-950 via-[#150a30] to-fuchsia-950/95 text-slate-100 border-white/15",
                    isFullscreen || boardMode
                        ? "fixed inset-0 left-0 top-0 w-screen h-screen max-w-none max-h-none translate-x-0 translate-y-0 rounded-none border-none z-[100]"
                        : "w-[99vw] max-w-[1800px] h-[calc(100dvh-8px)] max-h-[calc(100dvh-8px)] rounded-[2rem] border"
                )}
            >
                {/* Üst Premium Aksan Çizgisi */}
                <span
                    aria-hidden
                    className="pointer-events-none absolute inset-x-0 top-0 z-30 h-1.5 bg-gradient-to-r from-indigo-500 via-fuchsia-500 to-amber-400"
                />

                {/* Erişilebilirlik ve Radix UI gereksinimi için DialogTitle & Description */}
                <DialogHeader className="sr-only">
                    <DialogTitle>Canlı Kur&apos;an &amp; Harf Testi - {student.displayName}</DialogTitle>
                    <DialogDescription>
                        Öğrencinin Kur&apos;an-ı Kerim ve Elifba harf/kaide canlı sözlü okuma değerlendirmesi
                    </DialogDescription>
                </DialogHeader>

                {/* Premium Ambient Işık Küreleri (Tahta Modunda GPU Dostu Olarak Kapatılır) */}
                {!boardMode && (
                    <div className="pointer-events-none absolute inset-0 z-0 overflow-hidden">
                        {isLight ? (
                            <>
                                <div className="absolute -left-[10%] -top-[22%] h-[520px] w-[520px] rounded-full bg-indigo-300/30 blur-3xl" />
                                <div className="absolute -right-[8%] -top-[12%] h-[420px] w-[420px] rounded-full bg-fuchsia-300/25 blur-3xl" />
                                <div className="absolute -bottom-[24%] left-[22%] h-[460px] w-[460px] rounded-full bg-cyan-200/30 blur-3xl" />
                            </>
                        ) : (
                            <>
                                <div className="absolute left-[-10%] top-[-20%] h-[700px] w-[700px] rounded-full bg-violet-600/25 blur-[160px]" />
                                <div className="absolute right-[-5%] top-[-10%] h-[500px] w-[500px] rounded-full bg-pink-600/15 blur-[140px]" />
                                <div className="absolute bottom-[-20%] right-[-10%] h-[600px] w-[600px] rounded-full bg-cyan-600/15 blur-[150px]" />
                                <div className="absolute bottom-[10%] left-[-5%] h-[400px] w-[400px] rounded-full bg-emerald-600/10 blur-[130px]" />
                            </>
                        )}
                    </div>
                )}

                {/* ════════════════════════════════════════════════════════════ */}
                {/* HEADER & AKILLI TAHTA ÖĞRENCİ SPOTLIGHT ÇUBUĞU               */}
                {/* ════════════════════════════════════════════════════════════ */}
                <div
                    className={cn(
                        "relative z-10 shrink-0 border-b backdrop-blur-2xl transition-colors",
                        isLight
                            ? "border-slate-200/80 bg-white/90 text-slate-900 shadow-sm"
                            : "border-white/10 bg-[#140a2e]/75 text-white"
                    )}
                >
                    {/* 1. ÜST ARAÇ ÇUBUĞU: Aşama Seçici + Yan Yana + Görünüm + Tahta Araçları */}
                    <div className="flex flex-wrap items-center justify-between gap-1.5 px-3 py-1 sm:px-5">
                        {/* Sol: Aşama / Adım Seçici Butonu (Tam Ekran Uyumlu) */}
                        <div className="flex min-w-[150px] flex-1 items-center gap-2">
                            <button
                                type="button"
                                onClick={() => setIsStagePickerOpen(true)}
                                title="Müfredat aşamasını değiştir"
                                className={cn(
                                    "flex min-h-[44px] min-w-0 max-w-full touch-manipulation cursor-pointer items-center gap-2 rounded-2xl border-2 border-b-[3px] px-2.5 py-[4px] text-left font-bold transition-all active:translate-y-[1px] active:scale-[0.99] focus-visible:outline-none focus-visible:ring-4 focus-visible:ring-amber-400 sm:px-3",
                                    boardMode && "min-h-[48px]",
                                    isLight
                                        ? "border-slate-200 border-b-slate-300 bg-white text-slate-900 shadow-sm hover:border-indigo-300 hover:bg-indigo-50/70"
                                        : "border-white/10 border-b-white/5 bg-white/[0.07] text-white hover:border-indigo-400/50 hover:bg-white/[0.12]"
                                )}
                            >
                                <span className="flex h-[32px] w-[32px] shrink-0 items-center justify-center rounded-xl bg-gradient-to-br from-indigo-500 via-violet-500 to-fuchsia-600 text-white shadow-md shadow-indigo-900/30 ring-1 ring-white/25 sm:h-[36px] sm:w-[36px]">
                                    <GraduationCap className="h-4 w-4 sm:h-5 sm:w-5" />
                                </span>
                                <span className="hidden shrink-0 whitespace-nowrap font-mono text-xs font-black xl:inline sm:text-sm">
                                    Adım {currentStage.stepNumber || 1}/30
                                </span>
                                <span className="hidden shrink-0 opacity-40 xl:inline">•</span>
                                <span className="truncate text-xs font-black sm:text-sm">{currentStage.title}</span>
                                <ChevronDown className="h-4 w-4 shrink-0 opacity-70" />
                            </button>

                            {className && (
                                <Badge
                                    variant="outline"
                                    className={cn(
                                        "hidden shrink-0 border-2 font-mono text-xs font-black xl:inline-flex",
                                        isLight
                                            ? "border-slate-200 bg-slate-50 text-slate-700"
                                            : "border-white/15 bg-white/5 text-slate-200"
                                    )}
                                >
                                    {className}
                                </Badge>
                            )}
                        </div>

                        {/* Sağ: Yan Yana Seçici (1..4) + Görünüm Modu + Tahta Kontrol İkonları */}
                        <div className="flex w-full flex-wrap items-center justify-between gap-1.5 sm:w-auto sm:justify-end">
                            {/* Hızlı Okuyucular İçin Yan Yana 1 / 2 / 3 / 4 Kelime Seçicisi */}
                            {mode === 'flashcard' && (
                                <div
                                    className={cn(
                                        "flex items-center gap-0.5 rounded-2xl border p-0.5 text-xs",
                                        isLight ? "border-indigo-200 bg-indigo-50/90" : "border-white/10 bg-white/[0.06]"
                                    )}
                                    title="Hızlı okuyan öğrenciler için yan yana gösterilecek kelime sayısı"
                                >
                                    <span className={cn(
                                        "hidden select-none px-1.5 text-[11px] font-black xl:inline",
                                        isLight ? "text-indigo-800" : "text-indigo-300"
                                    )}>
                                        Yan yana
                                    </span>
                                    {([1, 2, 3, 4] as const).map(cnt => (
                                        <button
                                            key={cnt}
                                            type="button"
                                            onClick={() => handleChangeCardsPerView(cnt)}
                                            className={cn(
                                                "flex h-[40px] min-w-[40px] touch-manipulation cursor-pointer items-center justify-center rounded-xl px-2 text-xs font-black transition-all active:scale-95 sm:text-sm",
                                                boardMode && "h-[44px] min-w-[44px]",
                                                cardsPerView === cnt
                                                    ? "bg-gradient-to-br from-indigo-600 via-violet-600 to-fuchsia-600 text-white shadow-md shadow-indigo-900/30"
                                                    : isLight
                                                        ? "text-slate-600 hover:bg-white hover:text-slate-900"
                                                        : "text-slate-300 hover:bg-white/10 hover:text-white"
                                            )}
                                            title={`${cnt} kelime yan yana göster`}
                                        >
                                            {cnt}
                                        </button>
                                    ))}
                                    {cardsPerView > 1 && (
                                        <button
                                            type="button"
                                            onClick={toggleReadingDirection}
                                            className={cn(
                                                "flex h-[40px] touch-manipulation cursor-pointer items-center gap-1 rounded-xl border px-2 text-[11px] font-black transition-all active:scale-95",
                                                boardMode && "h-[44px]",
                                                isLight
                                                    ? "border-indigo-200 bg-white text-indigo-800 hover:bg-indigo-100"
                                                    : "border-white/15 bg-white/10 text-indigo-200 hover:bg-white/20"
                                            )}
                                            title="Okuma yönünü değiştir: Sağdan Sola (Kur'an) / Soldan Sağa"
                                        >
                                            <ArrowLeftRight className="h-3.5 w-3.5" />
                                            <span className="hidden xl:inline">
                                                {readingDirection === 'rtl' ? 'Sağ←Sol' : 'Sol→Sağ'}
                                            </span>
                                        </button>
                                    )}
                                </div>
                            )}

                            <div className={cn(
                                "flex items-center gap-0.5 rounded-2xl border p-0.5 text-xs",
                                isLight ? "border-slate-200 bg-slate-100" : "border-white/10 bg-white/[0.06]"
                            )}>
                                <button
                                    type="button"
                                    onClick={() => setMode('flashcard')}
                                    className={cn(
                                        "flex h-[40px] touch-manipulation cursor-pointer items-center gap-1.5 whitespace-nowrap rounded-xl px-2.5 text-xs font-black transition-all active:scale-95 sm:px-3 sm:text-sm",
                                        boardMode && "h-[44px]",
                                        mode === 'flashcard'
                                            ? "bg-gradient-to-r from-emerald-600 to-teal-600 text-white shadow-md shadow-emerald-900/25"
                                            : isLight
                                                ? "text-slate-600 hover:bg-white hover:text-slate-900"
                                                : "text-slate-400 hover:bg-white/10 hover:text-white"
                                    )}
                                    title="Flaş Kart Modu [P]"
                                >
                                    <BookOpen className="h-4 w-4" />
                                    <span className="hidden sm:inline">Kart</span>
                                </button>
                                <button
                                    type="button"
                                    onClick={() => setMode('grid')}
                                    className={cn(
                                        "flex h-[40px] touch-manipulation cursor-pointer items-center gap-1.5 whitespace-nowrap rounded-xl px-2.5 text-xs font-black transition-all active:scale-95 sm:px-3 sm:text-sm",
                                        boardMode && "h-[44px]",
                                        mode === 'grid'
                                            ? "bg-gradient-to-r from-cyan-600 to-blue-600 text-white shadow-md shadow-cyan-900/25"
                                            : isLight
                                                ? "text-slate-600 hover:bg-white hover:text-slate-900"
                                                : "text-slate-400 hover:bg-white/10 hover:text-white"
                                    )}
                                    title="Pano Modu [G]"
                                >
                                    <LayoutGrid className="h-4 w-4" />
                                    <span className="hidden sm:inline">Pano</span>
                                </button>
                            </div>

                            <div className={cn("hidden h-6 w-px sm:block", isLight ? "bg-slate-200" : "bg-white/10")} />

                            {onOpenRemote && (
                                <button
                                    type="button"
                                    onClick={onOpenRemote}
                                    className={cn(
                                        "flex h-[44px] touch-manipulation cursor-pointer items-center gap-1.5 rounded-2xl border-2 border-b-[3px] px-3 text-xs font-black transition-all active:translate-y-[1px] active:scale-95 focus-visible:outline-none focus-visible:ring-4 focus-visible:ring-amber-400",
                                        boardMode && "h-[48px]",
                                        isPhoneConnected
                                            ? "border-emerald-400 border-b-emerald-700 bg-gradient-to-r from-emerald-600 to-teal-600 text-white shadow-md shadow-emerald-900/25"
                                            : isLight
                                                ? "border-indigo-200 border-b-indigo-300 bg-indigo-50 text-indigo-800 hover:bg-indigo-100"
                                                : "border-indigo-400/30 border-b-indigo-500/40 bg-indigo-500/20 text-indigo-200 hover:bg-indigo-500/30"
                                    )}
                                    title="Telefon Kumandası (QR)"
                                >
                                    <Smartphone className="h-4 w-4 shrink-0" />
                                    <span className="hidden md:inline">
                                        {isPhoneConnected ? 'Kumanda Bağlı' : 'Kumanda'}
                                    </span>
                                </button>
                            )}

                            <button
                                type="button"
                                onClick={() => setCardTheme(prev => prev === 'dark' ? 'light' : 'dark')}
                                className={cn(
                                    "flex h-[44px] w-[44px] shrink-0 touch-manipulation cursor-pointer items-center justify-center rounded-2xl border-2 border-b-[3px] transition-all active:translate-y-[1px] active:scale-95 focus-visible:outline-none focus-visible:ring-4 focus-visible:ring-amber-400",
                                    boardMode && "h-[46px] w-[46px]",
                                    isLight
                                        ? "border-amber-300 border-b-amber-400 bg-amber-100 text-amber-900 hover:bg-amber-200"
                                        : "border-indigo-400/30 border-b-indigo-500/40 bg-indigo-500/15 text-indigo-200 hover:bg-indigo-500/25"
                                )}
                                title="Temayı Değiştir [T]"
                            >
                                {isLight ? <Sun className="h-4 w-4 sm:h-5 sm:w-5" /> : <Moon className="h-4 w-4 sm:h-5 sm:w-5" />}
                            </button>

                            <button
                                type="button"
                                onClick={toggleHideHints}
                                className={cn(
                                    "flex h-[44px] w-[44px] shrink-0 touch-manipulation cursor-pointer items-center justify-center rounded-2xl border-2 border-b-[3px] transition-all active:translate-y-[1px] active:scale-95 focus-visible:outline-none focus-visible:ring-4 focus-visible:ring-amber-400",
                                    boardMode && "h-[46px] w-[46px]",
                                    hideHints
                                        ? (isLight
                                            ? "border-rose-300 border-b-rose-400 bg-rose-100 text-rose-800 hover:bg-rose-200"
                                            : "border-rose-400/30 border-b-rose-500/40 bg-rose-500/15 text-rose-300 hover:bg-rose-500/25")
                                        : (isLight
                                            ? "border-emerald-300 border-b-emerald-400 bg-emerald-100 text-emerald-800 hover:bg-emerald-200"
                                            : "border-emerald-400/25 border-b-emerald-500/35 bg-emerald-500/10 text-emerald-300 hover:bg-emerald-500/20")
                                )}
                                title="İpuçları Gizle / Göster [H]"
                            >
                                {hideHints ? <EyeOff className="h-4 w-4 sm:h-5 sm:w-5" /> : <Eye className="h-4 w-4 sm:h-5 sm:w-5" />}
                            </button>

                            <button
                                type="button"
                                onClick={() => setSoundEnabled(prev => !prev)}
                                className={cn(
                                    "flex h-[44px] w-[44px] shrink-0 touch-manipulation cursor-pointer items-center justify-center rounded-2xl border-2 border-b-[3px] transition-all active:translate-y-[1px] active:scale-95 focus-visible:outline-none focus-visible:ring-4 focus-visible:ring-amber-400",
                                    boardMode && "h-[46px] w-[46px]",
                                    soundEnabled
                                        ? (isLight
                                            ? "border-cyan-300 border-b-cyan-400 bg-cyan-100 text-cyan-800 hover:bg-cyan-200"
                                            : "border-cyan-400/30 border-b-cyan-500/40 bg-cyan-500/15 text-cyan-300 hover:bg-cyan-500/25")
                                        : (isLight
                                            ? "border-slate-200 border-b-slate-300 bg-slate-100 text-slate-500 hover:bg-slate-200"
                                            : "border-white/10 border-b-white/5 bg-white/5 text-slate-400 hover:bg-white/10")
                                )}
                                title="Zil Sesleri [M]"
                            >
                                {soundEnabled ? <Volume2 className="h-4 w-4 sm:h-5 sm:w-5" /> : <VolumeX className="h-4 w-4 sm:h-5 sm:w-5" />}
                            </button>

                            <button
                                type="button"
                                onClick={toggleFullscreen}
                                className={cn(
                                    "flex h-[44px] w-[44px] shrink-0 touch-manipulation cursor-pointer items-center justify-center rounded-2xl border-2 border-b-[3px] transition-all active:translate-y-[1px] active:scale-95 focus-visible:outline-none focus-visible:ring-4 focus-visible:ring-amber-400",
                                    boardMode && "h-[46px] w-[46px]",
                                    isFullscreen
                                        ? (isLight
                                            ? "border-indigo-300 border-b-indigo-400 bg-indigo-100 text-indigo-800"
                                            : "border-indigo-400/50 border-b-indigo-500/60 bg-indigo-500/25 text-indigo-200")
                                        : (isLight
                                            ? "border-slate-200 border-b-slate-300 bg-slate-100 text-slate-600 hover:bg-slate-200 hover:text-slate-900"
                                            : "border-white/10 border-b-white/5 bg-white/5 text-slate-300 hover:bg-white/10 hover:text-white")
                                )}
                                title="Tam Ekran [F]"
                            >
                                {isFullscreen ? <Minimize2 className="h-4 w-4 sm:h-5 sm:w-5" /> : <Maximize2 className="h-4 w-4 sm:h-5 sm:w-5" />}
                            </button>

                            <button
                                type="button"
                                onClick={onClose}
                                className={cn(
                                    "flex h-[44px] w-[44px] shrink-0 touch-manipulation cursor-pointer items-center justify-center rounded-2xl border-2 border-b-[3px] transition-all active:translate-y-[1px] active:scale-95 focus-visible:outline-none focus-visible:ring-4 focus-visible:ring-rose-400",
                                    boardMode && "h-[46px] w-[46px]",
                                    isLight
                                        ? "border-slate-200 border-b-slate-300 bg-slate-100 text-slate-600 hover:border-rose-300 hover:bg-rose-100 hover:text-rose-700"
                                        : "border-white/10 border-b-white/5 bg-white/5 text-slate-300 hover:border-rose-500/40 hover:bg-rose-500/20 hover:text-rose-200"
                                )}
                                title="Kapat [ESC]"
                            >
                                <X className="h-4 w-4 sm:h-5 sm:w-5" />
                            </button>
                        </div>
                    </div>

                    {/* 2. AKILLI TAHTA ÖĞRENCİ SPOTLIGHT & HIZLI DEĞİŞTİRME ÇUBUĞU */}
                    <SmartboardStudentBar
                        student={student}
                        allStudents={allStudents}
                        currentStudentIndex={currentStudentIndex}
                        onPrevStudent={handlePrevStudent}
                        onNextStudent={handleNextStudent}
                        onOpenPicker={() => setIsStudentPickerOpen(true)}
                        onPickRandom={handlePickRandomStudent}
                        isLight={isLight}
                    />
                </div>

                {/* ════════════════════════════════════════════════════════════ */}
                {/* ANA İÇERİK                                                   */}
                {/* ════════════════════════════════════════════════════════════ */}
                <div className="relative z-10 flex min-h-0 flex-1 flex-col overflow-hidden">
                    {mode === 'flashcard' ? (

                        /* ── FLAŞ KART MODU (DEV OKUMA SAHNESİ & YAN YANA 1-4 KELİME) ── */
                        <div className="flex min-h-0 flex-1 flex-col gap-1.5 px-2.5 pb-1 pt-1 sm:gap-1.5 sm:px-4">

                            {/* Kompakt Premium İstatistik Şeridi */}
                            <div className="flex shrink-0 flex-wrap items-center gap-x-3 gap-y-1">
                                <div className="flex flex-wrap items-center gap-1.5">
                                    <span className={cn(
                                        "inline-flex items-center gap-1.5 rounded-xl border px-2.5 py-0.5 text-[11px] font-black sm:text-xs",
                                        isLight
                                            ? "border-emerald-200 bg-emerald-50 text-emerald-800"
                                            : "border-emerald-400/25 bg-emerald-500/15 text-emerald-200"
                                    )}>
                                        <CheckCircle2 className="h-3.5 w-3.5 sm:h-4 sm:w-4" />
                                        {stats.correct} Doğru
                                    </span>
                                    <span className={cn(
                                        "inline-flex items-center gap-1.5 rounded-xl border px-2.5 py-0.5 text-[11px] font-black sm:text-xs",
                                        isLight
                                            ? "border-amber-200 bg-amber-50 text-amber-800"
                                            : "border-amber-400/25 bg-amber-500/15 text-amber-200"
                                    )}>
                                        <HelpCircle className="h-3.5 w-3.5 sm:h-4 sm:w-4" />
                                        {stats.help} Yardımla
                                    </span>
                                    <span className={cn(
                                        "inline-flex items-center gap-1.5 rounded-xl border px-2.5 py-0.5 text-[11px] font-black sm:text-xs",
                                        isLight
                                            ? "border-rose-200 bg-rose-50 text-rose-800"
                                            : "border-rose-400/25 bg-rose-500/15 text-rose-200"
                                    )}>
                                        <XCircle className="h-3.5 w-3.5 sm:h-4 sm:w-4" />
                                        {stats.wrong} Tekrar
                                    </span>
                                </div>

                                <div className={cn(
                                    "flex h-2 min-w-[110px] flex-1 basis-32 gap-px overflow-hidden rounded-full sm:h-2.5",
                                    isLight ? "bg-slate-200" : "bg-white/10"
                                )}>
                                    {Array.from({ length: currentStage.itemCount }, (_, i) => {
                                        const st = cardStatuses[i + 1];
                                        const inVisibleGroup = visibleItemIndices.includes(i + 1);
                                        return (
                                            <div
                                                key={i}
                                                className={cn(
                                                    "h-full flex-1 transition-all duration-300",
                                                    st === '+' ? "bg-emerald-500" :
                                                    st === 'o' ? "bg-amber-500" :
                                                    st === '-' ? "bg-rose-500" :
                                                    inVisibleGroup ? (isLight ? "bg-cyan-500" : "bg-cyan-400/80") :
                                                    isLight ? "bg-slate-300/70" : "bg-white/10"
                                                )}
                                            />
                                        );
                                    })}
                                </div>

                                <div className="flex shrink-0 items-center gap-1.5">
                                    <span className={cn(
                                        "rounded-xl border px-2.5 py-0.5 font-mono text-[11px] font-black sm:text-xs",
                                        isLight
                                            ? "border-slate-200 bg-white text-slate-600"
                                            : "border-white/10 bg-white/[0.06] text-slate-300"
                                    )}>
                                        {cardsPerView === 1
                                            ? `Kart ${currentItemIndex} / ${currentStage.itemCount}`
                                            : `Kart ${visibleItemIndices[0]}-${visibleItemIndices[visibleItemIndices.length - 1]} / ${currentStage.itemCount}`}
                                    </span>
                                    <span className={cn(
                                        "rounded-xl border px-2.5 py-0.5 font-mono text-xs font-black sm:text-sm",
                                        stats.score >= 70
                                            ? (isLight
                                                ? "border-emerald-300 bg-emerald-100 text-emerald-800"
                                                : "border-emerald-400/30 bg-emerald-500/15 text-emerald-300")
                                            : (isLight
                                                ? "border-indigo-300 bg-indigo-100 text-indigo-800"
                                                : "border-indigo-400/30 bg-indigo-500/15 text-indigo-300")
                                    )}>
                                        %{stats.score}
                                    </span>
                                </div>
                            </div>

                            {/* MERKEZ OKUMA SAHNESİ: TEK DEV KELİME veya YAN YANA 2/3/4 KELİME */}
                            {cardsPerView === 1 ? (
                                <div
                                    key={currentItemIndex}
                                    className={cn(
                                        "relative mx-auto flex min-h-0 w-full flex-1 flex-col overflow-hidden rounded-[1.75rem] border-2 border-b-[6px] shadow-2xl animate-in fade-in-0 slide-in-from-right-3 duration-200",
                                        (isFullscreen || boardMode) ? "max-w-[1700px]" : "max-w-[1500px]",
                                        cardTheme === 'light'
                                            ? `bg-white ${currentCardTheme.border} ${currentCardTheme.glow}`
                                            : "border-slate-700/80 border-b-slate-950 bg-slate-900 shadow-2xl"
                                    )}
                                >
                                    {/* Üst Renk Aksanı */}
                                    <span
                                        aria-hidden
                                        className={cn(
                                            "pointer-events-none absolute inset-x-0 top-0 z-20 h-1.5",
                                            cardTheme === 'light'
                                                ? currentCardTheme.headerGradient
                                                : "bg-gradient-to-r from-violet-600 via-indigo-500 to-cyan-500"
                                        )}
                                    />

                                    {/* TAM ALANI KAPLAYAN OKUMA TUVALİ */}
                                    <div
                                        onClick={() => playStageAudio()}
                                        className={cn(
                                            "relative flex h-full min-h-0 w-full flex-1 cursor-pointer items-center justify-center overflow-hidden p-0.5 sm:p-1",
                                            cardTheme === 'light'
                                                ? "bg-gradient-to-b from-white via-white to-slate-50/80"
                                                : "bg-slate-950/70"
                                        )}
                                    >
                                        <div className={cn(
                                            "pointer-events-none absolute inset-0",
                                            cardTheme === 'light'
                                                ? "bg-radial from-amber-100/30 via-transparent to-transparent"
                                                : "bg-radial from-indigo-900/25 via-transparent to-transparent"
                                        )} />

                                        <div className={cn(
                                            "flex h-full w-full items-center justify-center overflow-hidden rounded-2xl transition-all duration-200",
                                            cardTheme === 'light'
                                                ? "bg-white"
                                                : "bg-white shadow-[0_8px_30px_rgba(0,0,0,0.45)] ring-4 ring-white/10"
                                        )}>
                                            {currentAsset?.img ? (
                                                <img
                                                    src={currentAsset.img}
                                                    alt={`Kart ${currentItemIndex}`}
                                                    style={{
                                                        filter: 'contrast(1.1) brightness(1.0)',
                                                        imageRendering: isFullscreen ? 'auto' : '-webkit-optimize-contrast'
                                                    }}
                                                    className="h-full max-h-full w-full max-w-full object-contain pointer-events-none select-none p-0.5"
                                                />
                                            ) : (
                                                <div className="p-6 text-center text-slate-500">
                                                    <BookOpen className="mx-auto mb-2 h-16 w-16 text-emerald-400 opacity-30" />
                                                    <p className="text-xl font-black text-slate-300">
                                                        {currentStage.title} - #{currentItemIndex}
                                                    </p>
                                                </div>
                                            )}
                                        </div>

                                        {/* Sol Üst: Kart Bilgisi Rozeti */}
                                        <div className="pointer-events-none absolute left-2.5 top-3 z-20 flex max-w-[calc(100%-11rem)] items-center gap-1.5 sm:left-4 sm:top-4">
                                            <span className="flex h-8 shrink-0 items-center rounded-xl bg-gradient-to-r from-indigo-600 via-violet-600 to-fuchsia-600 px-2.5 font-mono text-xs font-black text-white shadow-md ring-1 ring-white/25 sm:h-9 sm:px-3 sm:text-sm">
                                                #{currentItemIndex}
                                            </span>
                                            <span className="truncate rounded-xl border border-slate-200/90 bg-white/95 px-2.5 py-1.5 text-xs font-black text-slate-800 shadow-md backdrop-blur-sm sm:px-3 sm:py-2 sm:text-sm">
                                                {hideHints
                                                    ? `${currentStage.shortTitle} #${currentItemIndex}`
                                                    : (letterLabel || `${currentStage.shortTitle} #${currentItemIndex}`)}
                                            </span>
                                        </div>

                                        {/* Sağ Üst: Dinle Butonu */}
                                        {currentAsset?.audio ? (
                                            <button
                                                type="button"
                                                onClick={(e) => {
                                                    e.stopPropagation();
                                                    playStageAudio();
                                                }}
                                                className="absolute right-2.5 top-3 z-20 flex h-10 touch-manipulation cursor-pointer items-center gap-1.5 rounded-2xl border-2 border-b-[3px] border-cyan-300 border-b-cyan-500 bg-white/95 px-3 text-xs font-black text-cyan-800 shadow-md backdrop-blur-sm transition-all hover:bg-cyan-50 active:translate-y-[1px] active:scale-95 sm:right-4 sm:top-4 sm:h-11 sm:px-4 sm:text-sm"
                                                title="Sesi Dinle [Boşluk]"
                                            >
                                                <Volume2 className="h-4 w-4 shrink-0 sm:h-5 sm:w-5" />
                                                <span>Dinle</span>
                                            </button>
                                        ) : (
                                            <span className="absolute right-3 top-4 z-20 hidden text-[11px] font-bold text-slate-400 sm:right-4 sm:inline">
                                                {currentStage.title}
                                            </span>
                                        )}

                                        {/* Yüzen Sol Buton */}
                                        <button
                                            type="button"
                                            onClick={(e) => {
                                                e.stopPropagation();
                                                handlePrevGroup();
                                            }}
                                            disabled={currentItemIndex <= 1}
                                            className={cn(
                                                "absolute left-2 top-1/2 z-20 flex h-20 w-11 -translate-y-1/2 touch-manipulation cursor-pointer items-center justify-center rounded-2xl border-2 border-b-4 shadow-md backdrop-blur-sm transition-all active:scale-95 disabled:pointer-events-none disabled:opacity-0 sm:left-3 sm:h-24 sm:w-14",
                                                cardTheme === 'light'
                                                    ? "border-slate-200 border-b-slate-300 bg-white/90 text-slate-600 hover:border-indigo-300 hover:bg-indigo-50 hover:text-indigo-700"
                                                    : "border-white/10 border-b-white/5 bg-white/10 text-white/80 hover:bg-white/20 hover:text-white"
                                            )}
                                            title="Önceki [←]"
                                        >
                                            <ChevronLeft className="h-7 w-7 sm:h-8 sm:w-8" />
                                        </button>

                                        {/* Yüzen Sağ Buton */}
                                        <button
                                            type="button"
                                            onClick={(e) => {
                                                e.stopPropagation();
                                                handleNextGroup();
                                            }}
                                            disabled={currentItemIndex >= currentStage.itemCount}
                                            className={cn(
                                                "absolute right-2 top-1/2 z-20 flex h-20 w-11 -translate-y-1/2 touch-manipulation cursor-pointer items-center justify-center rounded-2xl border-2 border-b-4 shadow-md backdrop-blur-sm transition-all active:scale-95 disabled:pointer-events-none disabled:opacity-0 sm:right-3 sm:h-24 sm:w-14",
                                                cardTheme === 'light'
                                                    ? "border-slate-200 border-b-slate-300 bg-white/90 text-slate-600 hover:border-emerald-300 hover:bg-emerald-50 hover:text-emerald-700"
                                                    : "border-white/10 border-b-white/5 bg-white/10 text-white/80 hover:bg-white/20 hover:text-white"
                                            )}
                                            title="Sonraki [→]"
                                        >
                                            <ChevronRight className="h-7 w-7 sm:h-8 sm:w-8" />
                                        </button>

                                        {/* Sol Alt: İpucu / Gizle Rozeti */}
                                        <button
                                            type="button"
                                            onClick={(e) => {
                                                e.stopPropagation();
                                                toggleHideHints();
                                            }}
                                            title={`${hideHints
                                                ? 'Okunuş ipucu gizli — göstermek için dokunun [H]'
                                                : (letterHint || `${currentStage.title} · #${currentItemIndex}`) + ' — gizlemek için dokunun [H]'}`}
                                            className={cn(
                                                "absolute bottom-2.5 left-2.5 z-20 flex h-10 max-w-[calc(100%-7rem)] touch-manipulation cursor-pointer items-center gap-2 rounded-2xl border-2 border-b-[3px] px-3 text-xs font-black shadow-md backdrop-blur-sm transition-all active:translate-y-[1px] active:scale-[0.98] sm:bottom-4 sm:left-4 sm:h-11 sm:px-4 sm:text-sm",
                                                hideHints
                                                    ? "border-rose-300 border-b-rose-400 bg-rose-50/95 text-rose-800 hover:bg-rose-100"
                                                    : "border-slate-200 border-b-slate-300 bg-white/95 text-slate-700 hover:border-indigo-300 hover:bg-indigo-50"
                                            )}
                                        >
                                            {hideHints
                                                ? <EyeOff className="h-4 w-4 shrink-0 text-rose-500 sm:h-5 sm:w-5" />
                                                : <Eye className="h-4 w-4 shrink-0 text-indigo-500 sm:h-5 sm:w-5" />}
                                            <span className="truncate">
                                                {hideHints
                                                    ? 'Okunuş Gizlendi — Öğrenci Okuyor'
                                                    : (letterHint || `${currentStage.title} · #${currentItemIndex}`)}
                                            </span>
                                            <span className="hidden shrink-0 rounded-lg border border-slate-200 bg-white/80 px-1.5 py-0.5 font-mono text-[10px] text-slate-500 sm:inline">
                                                [H]
                                            </span>
                                        </button>

                                        {/* Sağ Alt: Değerlendirme Rozeti */}
                                        {cardStatuses[currentItemIndex] && (
                                            <div className="pointer-events-none absolute bottom-2.5 right-2.5 z-20 animate-in zoom-in-75 duration-200 sm:bottom-4 sm:right-4">
                                                {cardStatuses[currentItemIndex] === '+' && (
                                                    <div className="flex h-10 items-center gap-1.5 rounded-2xl border-2 border-b-[3px] border-emerald-300 border-b-emerald-500 bg-emerald-50/95 px-3 text-xs font-black text-emerald-800 shadow-md backdrop-blur-sm sm:h-11 sm:px-4 sm:text-sm">
                                                        <CheckCircle2 className="h-4 w-4 sm:h-5 sm:w-5" /> Doğru
                                                    </div>
                                                )}
                                                {cardStatuses[currentItemIndex] === 'o' && (
                                                    <div className="flex h-10 items-center gap-1.5 rounded-2xl border-2 border-b-[3px] border-amber-300 border-b-amber-500 bg-amber-50/95 px-3 text-xs font-black text-amber-900 shadow-md backdrop-blur-sm sm:h-11 sm:px-4 sm:text-sm">
                                                        <HelpCircle className="h-4 w-4 sm:h-5 sm:w-5" /> Yardımla
                                                    </div>
                                                )}
                                                {cardStatuses[currentItemIndex] === '-' && (
                                                    <div className="flex h-10 items-center gap-1.5 rounded-2xl border-2 border-b-[3px] border-rose-300 border-b-rose-500 bg-rose-50/95 px-3 text-xs font-black text-rose-800 shadow-md backdrop-blur-sm sm:h-11 sm:px-4 sm:text-sm">
                                                        <XCircle className="h-4 w-4 sm:h-5 sm:w-5" /> Tekrar
                                                    </div>
                                                )}
                                            </div>
                                        )}
                                    </div>
                                </div>
                            ) : (
                                /* YAN YANA 2 / 3 / 4 KELİME HIZLI OKUMA SAHNESİ */
                                <div className="relative mx-auto flex min-h-0 w-full max-w-[1700px] flex-1 items-center gap-2 sm:gap-3">
                                    {/* Grup Önceki Butonu */}
                                    <button
                                        type="button"
                                        onClick={handlePrevGroup}
                                        disabled={currentItemIndex <= 1}
                                        className={cn(
                                            "flex h-24 w-11 shrink-0 touch-manipulation cursor-pointer items-center justify-center rounded-2xl border-2 border-b-4 shadow-md transition-all active:scale-95 disabled:cursor-not-allowed disabled:opacity-25 sm:h-32 sm:w-14",
                                            isLight
                                                ? "border-slate-200 border-b-slate-300 bg-white text-slate-700 hover:border-indigo-300 hover:bg-indigo-50 hover:text-indigo-700"
                                                : "border-white/15 border-b-white/5 bg-white/[0.08] text-white hover:bg-white/15"
                                        )}
                                        title={`Önceki ${cardsPerView} kelime [←]`}
                                    >
                                        <ChevronLeft className="h-7 w-7 sm:h-8 sm:w-8" />
                                    </button>

                                    <div
                                        key={`${currentItemIndex}-${cardsPerView}-${readingDirection}`}
                                        dir={readingDirection}
                                        className={cn(
                                            "grid h-full min-w-0 flex-1 gap-2.5 animate-in fade-in-0 duration-200 sm:gap-3",
                                            cardsPerView === 2 && "grid-cols-1 sm:grid-cols-2",
                                            cardsPerView === 3 && "grid-cols-1 sm:grid-cols-3",
                                            cardsPerView === 4 && "grid-cols-2 grid-rows-2 gap-2 sm:gap-2.5"
                                        )}
                                    >
                                        {visibleItemIndices.map(itemNum => {
                                            const asset = getStageItemAssetUrls(currentStage.id, itemNum);
                                            const meta = getStageItemMeta(currentStage.id, itemNum);
                                            const st = cardStatuses[itemNum] || null;
                                            const themeColor = CARD_COLOR_THEMES[itemNum % CARD_COLOR_THEMES.length];

                                            return (
                                                <div
                                                    key={itemNum}
                                                    dir="ltr"
                                                    className={cn(
                                                        "relative flex h-full min-h-0 flex-col overflow-hidden rounded-2xl border-2 border-b-4 shadow-xl transition-all sm:rounded-3xl",
                                                        st === '+'
                                                            ? (isLight
                                                                ? "border-emerald-500 border-b-emerald-600 bg-emerald-50/70 ring-2 ring-emerald-300"
                                                                : "border-emerald-400 border-b-emerald-600 bg-emerald-950/40")
                                                            : st === 'o'
                                                            ? (isLight
                                                                ? "border-amber-500 border-b-amber-600 bg-amber-50/70 ring-2 ring-amber-300"
                                                                : "border-amber-400 border-b-amber-600 bg-amber-950/40")
                                                            : st === '-'
                                                            ? (isLight
                                                                ? "border-rose-500 border-b-rose-600 bg-rose-50/70 ring-2 ring-rose-300"
                                                                : "border-rose-400 border-b-rose-600 bg-rose-950/40")
                                                            : cardTheme === 'light'
                                                                ? `bg-white ${themeColor.border}`
                                                                : "border-slate-700 bg-slate-900"
                                                    )}
                                                >
                                                    {/* Kart Mini Başlık + Dinle (4'lü düzende görselin üstünde yüzen rozetler) */}
                                                    <div className={cn(
                                                        "flex items-center justify-between gap-2 font-black",
                                                        cardsPerView === 4
                                                            ? "pointer-events-none absolute inset-x-0 top-0 z-10 p-1.5 text-[10px]"
                                                            : cn(
                                                                "min-h-9 shrink-0 px-2.5 py-1 text-xs sm:px-3",
                                                                cardTheme === 'light'
                                                                    ? themeColor.headerGradient
                                                                    : "bg-gradient-to-r from-indigo-800 to-violet-800 text-white"
                                                            )
                                                    )}>
                                                        <span className={cn(
                                                            "truncate",
                                                            cardsPerView === 4 &&
                                                                "rounded-lg bg-gradient-to-r from-indigo-600 via-violet-600 to-fuchsia-600 px-2 py-[3px] text-[10px] text-white shadow-md ring-1 ring-white/30"
                                                        )}>
                                                            #{itemNum}{!hideHints && (meta?.reading || meta?.name) && cardsPerView !== 4 ? ` • ${meta?.reading || meta?.name}` : ''}
                                                        </span>
                                                        {asset?.audio && (
                                                            <button
                                                                type="button"
                                                                onClick={(e) => {
                                                                    e.stopPropagation();
                                                                    playStageAudio(itemNum);
                                                                }}
                                                                className={cn(
                                                                    "flex shrink-0 touch-manipulation cursor-pointer items-center justify-center transition-all active:scale-95",
                                                                    cardsPerView === 4
                                                                        ? "pointer-events-auto h-[30px] w-[30px] rounded-xl bg-indigo-600/90 text-white shadow-md ring-1 ring-white/40 hover:bg-indigo-700"
                                                                        : "h-7 w-7 rounded-lg bg-white/25 text-white hover:bg-white/40"
                                                                )}
                                                                title="Sesi Dinle"
                                                            >
                                                                <Volume2 className="h-3.5 w-3.5" />
                                                            </button>
                                                        )}
                                                    </div>

                                                    {/* Büyük Odak Arapça Kelime */}
                                                    <div
                                                        onClick={() => playStageAudio(itemNum)}
                                                        className={cn(
                                                            "flex min-h-0 w-full flex-1 cursor-pointer items-center justify-center overflow-hidden",
                                                            cardsPerView === 4 ? "p-1" : "p-2",
                                                            cardTheme === 'light'
                                                                ? "bg-white"
                                                                : cardsPerView === 4
                                                                    ? "m-1 rounded-xl bg-white"
                                                                    : "m-1.5 rounded-xl bg-white"
                                                        )}
                                                    >
                                                        {asset?.img ? (
                                                            <img
                                                                src={asset.img}
                                                                alt={`Kart ${itemNum}`}
                                                                style={{ filter: 'contrast(1.1) brightness(1.0)' }}
                                                                className="h-full max-h-full w-full max-w-full object-contain pointer-events-none select-none"
                                                            />
                                                        ) : (
                                                            <span className="text-2xl font-black text-slate-400">#{itemNum}</span>
                                                        )}
                                                    </div>

                                                    {/* Her Kelime İçin Hızlı Bireysel İşaret Çubuğu */}
                                                    <div className={cn(
                                                        "flex shrink-0 items-center justify-center gap-1.5 border-t px-2",
                                                        cardsPerView === 4 ? "py-[3px]" : "py-1.5",
                                                        isLight ? "border-slate-200 bg-slate-50" : "border-white/10 bg-slate-950/60"
                                                    )}>
                                                        <button
                                                            type="button"
                                                            onClick={() => handleMarkSingleCard(itemNum, '+')}
                                                            className={cn(
                                                                "flex flex-1 touch-manipulation cursor-pointer items-center justify-center gap-1 rounded-xl border text-xs font-black transition-all active:scale-95",
                                                                cardsPerView === 4 ? "h-[40px]" : boardMode ? "h-[44px]" : "h-[40px]",
                                                                st === '+'
                                                                    ? "border-emerald-500 bg-emerald-600 text-white shadow-sm"
                                                                    : isLight
                                                                        ? "border-emerald-200 bg-white text-emerald-700 hover:bg-emerald-50"
                                                                        : "border-white/10 bg-white/5 text-emerald-300 hover:bg-emerald-500/20"
                                                            )}
                                                            title={`#${itemNum} Doğru`}
                                                        >
                                                            <Check className="h-4 w-4" />
                                                        </button>
                                                        <button
                                                            type="button"
                                                            onClick={() => handleMarkSingleCard(itemNum, 'o')}
                                                            className={cn(
                                                                "flex flex-1 touch-manipulation cursor-pointer items-center justify-center gap-1 rounded-xl border text-xs font-black transition-all active:scale-95",
                                                                cardsPerView === 4 ? "h-[40px]" : boardMode ? "h-[44px]" : "h-[40px]",
                                                                st === 'o'
                                                                    ? "border-amber-400 bg-amber-500 text-slate-950 shadow-sm"
                                                                    : isLight
                                                                        ? "border-amber-200 bg-white text-amber-700 hover:bg-amber-50"
                                                                        : "border-white/10 bg-white/5 text-amber-300 hover:bg-amber-500/20"
                                                            )}
                                                            title={`#${itemNum} Yardımla`}
                                                        >
                                                            <HelpCircle className="h-4 w-4" />
                                                        </button>
                                                        <button
                                                            type="button"
                                                            onClick={() => handleMarkSingleCard(itemNum, '-')}
                                                            className={cn(
                                                                "flex flex-1 touch-manipulation cursor-pointer items-center justify-center gap-1 rounded-xl border text-xs font-black transition-all active:scale-95",
                                                                cardsPerView === 4 ? "h-[40px]" : boardMode ? "h-[44px]" : "h-[40px]",
                                                                st === '-'
                                                                    ? "border-rose-500 bg-rose-600 text-white shadow-sm"
                                                                    : isLight
                                                                        ? "border-rose-200 bg-white text-rose-700 hover:bg-rose-50"
                                                                        : "border-white/10 bg-white/5 text-rose-300 hover:bg-rose-500/20"
                                                            )}
                                                            title={`#${itemNum} Tekrar`}
                                                        >
                                                            <X className="h-4 w-4" />
                                                        </button>
                                                    </div>
                                                </div>
                                            );
                                        })}
                                    </div>

                                    {/* Grup Sonraki Butonu */}
                                    <button
                                        type="button"
                                        onClick={handleNextGroup}
                                        disabled={currentItemIndex + cardsPerView > currentStage.itemCount}
                                        className={cn(
                                            "flex h-24 w-11 shrink-0 touch-manipulation cursor-pointer items-center justify-center rounded-2xl border-2 border-b-4 shadow-md transition-all active:scale-95 disabled:cursor-not-allowed disabled:opacity-25 sm:h-32 sm:w-14",
                                            isLight
                                                ? "border-slate-200 border-b-slate-300 bg-white text-slate-700 hover:border-emerald-300 hover:bg-emerald-50 hover:text-emerald-700"
                                                : "border-white/15 border-b-white/5 bg-white/[0.08] text-white hover:bg-white/15"
                                        )}
                                        title={`Sonraki ${cardsPerView} kelime [→]`}
                                    >
                                        <ChevronRight className="h-7 w-7 sm:h-8 sm:w-8" />
                                    </button>
                                </div>
                            )}

                            {/* BÜYÜK DOKUNMATİK DEĞERLENDİRME BUTONLARI */}
                            <div className="mx-auto flex w-full max-w-[1500px] shrink-0 items-stretch gap-2 sm:gap-3">
                                {/* DOĞRU */}
                                <button
                                    type="button"
                                    onClick={() => handleMark('+')}
                                    className={cn(
                                        "relative flex flex-1 touch-manipulation select-none cursor-pointer items-center justify-center gap-2 overflow-hidden rounded-2xl border-2 border-b-4 px-3 py-1.5 text-white transition-all duration-150 active:translate-y-[2px] active:border-b-2 sm:gap-2.5 sm:py-2.5",
                                        boardMode ? "min-h-[52px]" : "min-h-[44px] sm:min-h-[48px]",
                                        cardsPerView === 1 && cardStatuses[currentItemIndex] === '+'
                                            ? "border-emerald-300 border-b-emerald-800 bg-gradient-to-b from-emerald-400 via-emerald-500 to-green-600 shadow-lg shadow-emerald-900/25 ring-4 ring-emerald-300/60"
                                            : "border-emerald-400 border-b-emerald-800 bg-gradient-to-b from-emerald-500 to-emerald-600 shadow-md shadow-emerald-900/25 hover:from-emerald-400 hover:to-emerald-500"
                                    )}
                                >
                                    <span className="pointer-events-none absolute inset-x-0 top-0 h-1/2 bg-gradient-to-b from-white/25 to-transparent" />
                                    <CheckCircle2 className="relative h-5 w-5 shrink-0 drop-shadow sm:h-6 sm:w-6" />
                                    <span className="relative text-sm font-black tracking-wide sm:text-base">
                                        {cardsPerView > 1 ? `HEPSİ DOĞRU (${visibleItemIndices.length})` : 'DOĞRU'}
                                    </span>
                                    <kbd className="relative hidden rounded-md border border-white/30 bg-black/20 px-2 py-0.5 font-mono text-[11px] font-black text-white/90 sm:inline-block">1</kbd>
                                </button>

                                {/* YARDIMLA */}
                                <button
                                    type="button"
                                    onClick={() => handleMark('o')}
                                    className={cn(
                                        "relative flex flex-1 touch-manipulation select-none cursor-pointer items-center justify-center gap-2 overflow-hidden rounded-2xl border-2 border-b-4 px-3 py-1.5 text-slate-950 transition-all duration-150 active:translate-y-[2px] active:border-b-2 sm:gap-2.5 sm:py-2.5",
                                        boardMode ? "min-h-[52px]" : "min-h-[44px] sm:min-h-[48px]",
                                        cardsPerView === 1 && cardStatuses[currentItemIndex] === 'o'
                                            ? "border-yellow-200 border-b-amber-800 bg-gradient-to-b from-yellow-300 via-amber-400 to-amber-500 shadow-lg shadow-amber-900/20 ring-4 ring-amber-300/70"
                                            : "border-amber-300 border-b-amber-700 bg-gradient-to-b from-amber-400 to-amber-500 shadow-md shadow-amber-900/20 hover:from-amber-300 hover:to-amber-400"
                                    )}
                                >
                                    <span className="pointer-events-none absolute inset-x-0 top-0 h-1/2 bg-gradient-to-b from-white/30 to-transparent" />
                                    <HelpCircle className="relative h-5 w-5 shrink-0 sm:h-6 sm:w-6" />
                                    <span className="relative text-sm font-black tracking-wide sm:text-base">YARDIMLA</span>
                                    <kbd className="relative hidden rounded-md border border-amber-700/30 bg-black/10 px-2 py-0.5 font-mono text-[11px] font-black text-slate-900 sm:inline-block">2</kbd>
                                </button>

                                {/* TEKRAR */}
                                <button
                                    type="button"
                                    onClick={() => handleMark('-')}
                                    className={cn(
                                        "relative flex flex-1 touch-manipulation select-none cursor-pointer items-center justify-center gap-2 overflow-hidden rounded-2xl border-2 border-b-4 px-3 py-1.5 text-white transition-all duration-150 active:translate-y-[2px] active:border-b-2 sm:gap-2.5 sm:py-2.5",
                                        boardMode ? "min-h-[52px]" : "min-h-[44px] sm:min-h-[48px]",
                                        cardsPerView === 1 && cardStatuses[currentItemIndex] === '-'
                                            ? "border-rose-300 border-b-rose-900 bg-gradient-to-b from-rose-400 via-rose-500 to-red-600 shadow-lg shadow-rose-900/25 ring-4 ring-rose-300/60"
                                            : "border-rose-400 border-b-rose-800 bg-gradient-to-b from-rose-500 to-rose-600 shadow-md shadow-rose-900/25 hover:from-rose-400 hover:to-rose-500"
                                    )}
                                >
                                    <span className="pointer-events-none absolute inset-x-0 top-0 h-1/2 bg-gradient-to-b from-white/25 to-transparent" />
                                    <XCircle className="relative h-5 w-5 shrink-0 drop-shadow sm:h-6 sm:w-6" />
                                    <span className="relative text-sm font-black tracking-wide sm:text-base">TEKRAR</span>
                                    <kbd className="relative hidden rounded-md border border-white/30 bg-black/20 px-2 py-0.5 font-mono text-[11px] font-black text-white/90 sm:inline-block">3</kbd>
                                </button>
                            </div>
                        </div>

                    ) : (

                        /* ── PANO / IZGARA MODU ── */
                        <div className="flex min-h-0 w-full flex-1 flex-col gap-2 px-3 pb-1.5 pt-1.5 sm:gap-2.5 sm:px-5">

                            {/* Filtre ve Toplu İşlem Çubuğu */}
                            <div className="flex w-full shrink-0 flex-wrap items-center justify-between gap-2">
                                <div className="custom-scrollbar flex items-center gap-1.5 overflow-x-auto pb-0.5 text-xs">
                                    {([
                                        { val: 'all' as const, label: `Tümü (${currentStage.itemCount})`, active: "border-indigo-500 border-b-indigo-700 bg-gradient-to-b from-indigo-500 to-indigo-600 text-white" },
                                        { val: '+' as const, label: `✓ Doğru (${stats.correct})`, active: "border-emerald-500 border-b-emerald-700 bg-gradient-to-b from-emerald-500 to-emerald-600 text-white" },
                                        { val: 'o' as const, label: `◎ Yardım (${stats.help})`, active: "border-amber-500 border-b-amber-700 bg-gradient-to-b from-amber-500 to-amber-600 text-white" },
                                        { val: '-' as const, label: `✗ Tekrar (${stats.wrong})`, active: "border-rose-500 border-b-rose-700 bg-gradient-to-b from-rose-500 to-rose-600 text-white" },
                                        { val: 'empty' as const, label: `Kalan (${currentStage.itemCount - stats.evaluated})`, active: "border-slate-600 border-b-slate-800 bg-gradient-to-b from-slate-600 to-slate-700 text-white" },
                                    ] as { val: typeof gridFilter; label: string; active: string }[]).map(f => (
                                        <button
                                            key={f.val}
                                            type="button"
                                            onClick={() => setGridFilter(f.val)}
                                            className={cn(
                                                "inline-flex h-10 shrink-0 touch-manipulation cursor-pointer items-center rounded-xl border-2 border-b-[3px] px-3 text-xs font-black transition-all active:translate-y-[1px] active:scale-[0.98] sm:text-sm",
                                                boardMode && "h-11",
                                                gridFilter === f.val
                                                    ? f.active + " shadow-md"
                                                    : isLight
                                                        ? "border-slate-200 border-b-slate-300 bg-white text-slate-700 hover:bg-slate-100 hover:text-slate-900"
                                                        : "border-white/10 border-b-white/5 bg-white/[0.05] text-slate-300 hover:bg-white/10 hover:text-white"
                                            )}
                                        >
                                            {f.label}
                                        </button>
                                    ))}
                                </div>

                                {/* Toplu Eylemler */}
                                <div className="ml-auto flex shrink-0 items-center gap-1.5">
                                    <button
                                        type="button"
                                        onClick={() => {
                                            const newMap: { [index: number]: '+' } = {};
                                            for (let i = 1; i <= currentStage.itemCount; i++) {
                                                newMap[i] = '+';
                                            }
                                            setCardStatuses(newMap);
                                            if (soundEnabled) playFeedbackChime('correct');
                                        }}
                                        className={cn(
                                            "inline-flex h-10 touch-manipulation cursor-pointer items-center gap-1.5 rounded-xl border-2 border-b-[3px] px-3 text-xs font-black transition-all active:translate-y-[1px] active:scale-[0.98] sm:text-sm",
                                            boardMode && "h-11",
                                            isLight
                                                ? "border-emerald-300 border-b-emerald-400 bg-emerald-50 text-emerald-800 hover:bg-emerald-100"
                                                : "border-emerald-400/35 border-b-emerald-500/45 bg-emerald-500/10 text-emerald-300 hover:bg-emerald-500/20"
                                        )}
                                    >
                                        <Check className="h-4 w-4" /> Tümünü Doğru
                                    </button>
                                    <button
                                        type="button"
                                        onClick={() => setCardStatuses({})}
                                        className={cn(
                                            "inline-flex h-10 touch-manipulation cursor-pointer items-center gap-1.5 rounded-xl border-2 border-b-[3px] px-3 text-xs font-black transition-all active:translate-y-[1px] active:scale-[0.98] sm:text-sm",
                                            boardMode && "h-11",
                                            isLight
                                                ? "border-rose-200 border-b-rose-300 bg-white text-rose-700 hover:bg-rose-50"
                                                : "border-white/10 border-b-white/5 bg-white/[0.05] text-rose-300 hover:bg-rose-500/15"
                                        )}
                                    >
                                        <Trash2 className="h-4 w-4" /> Temizle
                                    </button>
                                </div>
                            </div>

                            {/* Pano Harf Izgarası */}
                            <div className={cn(
                                "custom-scrollbar grid min-h-0 w-full flex-1 grid-cols-2 gap-2.5 overflow-y-auto pb-1 pr-1 sm:grid-cols-3 md:grid-cols-4 lg:grid-cols-6 xl:grid-cols-7 2xl:grid-cols-8",
                                isFullscreen && "py-1"
                            )}>
                                {filteredGridItems.map(num => {
                                    const asset = getStageItemAssetUrls(currentStage.id, num);
                                    const st = cardStatuses[num] || null;

                                    return (
                                        <div
                                            key={num}
                                            onClick={() => {
                                                const next = st === null ? '+' : st === '+' ? '-' : st === '-' ? 'o' : null;
                                                setCardStatuses(prev => {
                                                    const updated = { ...prev };
                                                    if (next === null) {
                                                        delete updated[num];
                                                    } else {
                                                        updated[num] = next;
                                                    }
                                                    return updated;
                                                });
                                                if (soundEnabled && next) {
                                                    if (next === '+') playFeedbackChime('correct');
                                                    else if (next === 'o') playFeedbackChime('help');
                                                    else if (next === '-') playFeedbackChime('wrong');
                                                }
                                            }}
                                            className={cn(
                                                "group flex cursor-pointer select-none flex-col items-center justify-between gap-1.5 rounded-2xl border-2 border-b-4 p-2.5 shadow-md transition-all hover:-translate-y-0.5 hover:shadow-xl active:scale-[0.97] sm:rounded-3xl sm:p-3",
                                                boardMode ? "min-h-[150px] sm:min-h-[172px]" : "min-h-[132px] sm:min-h-[150px]",
                                                isFullscreen && "min-h-[160px] sm:min-h-[180px]",
                                                st === '+'
                                                    ? (cardTheme === 'light'
                                                        ? "border-emerald-500 border-b-emerald-600 bg-emerald-50/95 text-emerald-950 ring-2 ring-emerald-400/50 shadow-md"
                                                        : "border-emerald-400 border-b-emerald-500 bg-emerald-950/60 text-emerald-100 shadow-[0_4px_16px_rgba(16,185,129,0.3)] ring-2 ring-emerald-400/50")
                                                    : st === '-'
                                                    ? (cardTheme === 'light'
                                                        ? "border-rose-500 border-b-rose-600 bg-rose-50/95 text-rose-950 ring-2 ring-rose-400/50 shadow-md"
                                                        : "border-rose-400 border-b-rose-500 bg-rose-950/60 text-rose-100 shadow-[0_4px_16px_rgba(244,63,94,0.3)] ring-2 ring-rose-400/50")
                                                    : st === 'o'
                                                    ? (cardTheme === 'light'
                                                        ? "border-amber-500 border-b-amber-600 bg-amber-50/95 text-amber-950 ring-2 ring-amber-400/50 shadow-md"
                                                        : "border-amber-400 border-b-amber-500 bg-amber-950/60 text-amber-100 shadow-[0_4px_16px_rgba(245,158,11,0.3)] ring-2 ring-amber-400/50")
                                                    : cardTheme === 'light'
                                                    ? "border-slate-200 border-b-slate-300 bg-white text-slate-800 hover:border-indigo-400"
                                                    : "border-slate-700 border-b-slate-900 bg-slate-800/90 text-slate-200 hover:border-indigo-500/40 hover:bg-slate-800"
                                            )}
                                        >
                                            {/* Üst Satır: Numara & Durum */}
                                            <div className="flex w-full items-center justify-between font-mono text-[11px] font-bold">
                                                <span className={cn(
                                                    "rounded-lg px-2 py-0.5 text-[10px] font-black",
                                                    st === '+' ? (cardTheme === 'light' ? "bg-emerald-100 text-emerald-800" : "bg-emerald-500/20 text-emerald-300") :
                                                    st === '-' ? (cardTheme === 'light' ? "bg-rose-100 text-rose-800" : "bg-rose-500/20 text-rose-300") :
                                                    st === 'o' ? (cardTheme === 'light' ? "bg-amber-100 text-amber-800" : "bg-amber-500/20 text-amber-300") :
                                                    (cardTheme === 'light' ? "bg-slate-100 text-slate-600" : "bg-white/10 text-slate-400")
                                                )}>
                                                    #{num}
                                                </span>
                                                <span>
                                                    {st === '+' && <CheckCircle2 className="h-4 w-4 text-emerald-500" />}
                                                    {st === '-' && <XCircle className="h-4 w-4 text-rose-500" />}
                                                    {st === 'o' && <HelpCircle className="h-4 w-4 text-amber-500" />}
                                                    {!st && (
                                                        <span className="text-[9px] font-normal text-slate-400">
                                                            {cardTheme === 'light' ? 'tıkla' : 'dokun'}
                                                        </span>
                                                    )}
                                                </span>
                                            </div>

                                            {/* Harf Görseli — Her Temada Temiz Beyaz Kart */}
                                            {asset?.img ? (
                                                <div className="flex w-full items-center justify-center rounded-2xl border border-slate-100 bg-white p-1.5 shadow-sm">
                                                    <img
                                                        src={asset.img}
                                                        alt={`Harf ${num}`}
                                                        className="h-auto max-h-full w-full max-w-full object-contain pointer-events-none transition-transform duration-200 group-hover:scale-105"
                                                        style={{
                                                            filter: 'contrast(1.08) brightness(1.0)',
                                                            imageRendering: isFullscreen ? 'auto' : '-webkit-optimize-contrast'
                                                        }}
                                                    />
                                                </div>
                                            ) : (
                                                <div className="flex w-full items-center justify-center text-2xl font-black">
                                                    #{num}
                                                </div>
                                            )}

                                            {/* Alt Satır */}
                                            <div className={cn(
                                                "flex w-full items-center justify-between border-t pt-1.5",
                                                cardTheme === 'light' ? "border-slate-200/80" : "border-white/10"
                                            )}>
                                                <div className={cn(
                                                    "h-2 w-2 rounded-full",
                                                    st === '+' ? "bg-emerald-400 shadow-[0_0_6px_rgba(52,211,153,0.8)]" :
                                                    st === '-' ? "bg-rose-400 shadow-[0_0_6px_rgba(251,113,133,0.8)]" :
                                                    st === 'o' ? "bg-amber-400 shadow-[0_0_6px_rgba(251,191,36,0.8)]" :
                                                    cardTheme === 'light' ? "bg-slate-300" : "bg-white/15"
                                                )} />

                                                {asset?.audio && (
                                                    <button
                                                        type="button"
                                                        onClick={(e) => {
                                                            e.stopPropagation();
                                                            playStageAudio(num);
                                                        }}
                                                        className={cn(
                                                            "flex h-9 w-9 touch-manipulation cursor-pointer items-center justify-center rounded-xl border-2 border-b-[3px] transition-all active:translate-y-[1px] active:scale-95",
                                                            boardMode && "h-10 w-10",
                                                            cardTheme === 'light'
                                                                ? "border-slate-200 border-b-slate-300 bg-slate-50 text-slate-700 hover:border-cyan-300 hover:bg-cyan-100 hover:text-cyan-800"
                                                                : "border-white/10 border-b-white/5 bg-white/10 text-slate-300 hover:border-cyan-400/40 hover:bg-cyan-500/25 hover:text-white"
                                                        )}
                                                        title="Sesi Dinle"
                                                    >
                                                        <Volume2 className="h-4 w-4" />
                                                    </button>
                                                )}
                                            </div>
                                        </div>
                                    );
                                })}
                            </div>
                        </div>
                    )}
                </div>

                {/* ════════════════════════════════════════════════════════════ */}
                {/* FOOTER                                                       */}
                {/* ════════════════════════════════════════════════════════════ */}
                <div className={cn(
                    "relative z-10 shrink-0 space-y-1 border-t px-3 pb-[5px] pt-[4px] transition-colors sm:px-5",
                    isLight
                        ? "border-slate-200 bg-white/95 text-slate-900 shadow-[0_-8px_30px_-22px_rgba(15,23,42,0.35)]"
                        : "border-white/10 bg-[#12082b]/80 text-slate-100 backdrop-blur-2xl"
                )}>

                    {/* İlerleme Rayı (yalnızca flaş kart modunda) */}
                    {mode === 'flashcard' && (
                        <div className="custom-scrollbar flex items-center gap-1 overflow-x-auto">
                            {Array.from({ length: currentStage.itemCount }, (_, i) => i + 1).map(num => {
                                const st = cardStatuses[num];
                                const isCurrent = visibleItemIndices.includes(num);
                                return (
                                    <button
                                        key={num}
                                        type="button"
                                        onClick={() => setCurrentItemIndex(num)}
                                        title={`Kart ${num}`}
                                        className={cn(
                                            "flex h-[18px] min-w-[18px] shrink-0 touch-manipulation cursor-pointer items-center justify-center rounded-full border font-mono text-[10px] font-black transition-all active:scale-95",
                                            isCurrent
                                                ? (isLight
                                                    ? "min-w-[28px] border-cyan-500 bg-cyan-100 text-cyan-900 shadow-sm"
                                                    : "min-w-[28px] border-cyan-400 bg-cyan-500/30 text-cyan-100 shadow-[0_0_12px_rgba(34,211,238,0.35)]")
                                                : "border-transparent",
                                            !isCurrent && st === '+' && "border-emerald-400/40 bg-emerald-500/80 text-white",
                                            !isCurrent && st === 'o' && "border-amber-400/40 bg-amber-500/80 text-white",
                                            !isCurrent && st === '-' && "border-rose-400/40 bg-rose-500/80 text-white",
                                            !isCurrent && !st && (isLight
                                                ? "border-slate-200 bg-slate-100 text-slate-500 hover:bg-slate-200"
                                                : "border-white/10 bg-white/10 text-slate-400 hover:bg-white/20")
                                        )}
                                    >
                                        <span className={isCurrent ? "" : "opacity-75"}>{num}</span>
                                    </button>
                                );
                            })}
                        </div>
                    )}

                    {/* Aksiyon Çubuğu (Her zaman tek satır) */}
                    <div className="custom-scrollbar flex flex-nowrap items-center justify-between gap-2 overflow-x-auto">
                        {/* Sol Yardımcı Butonlar */}
                        <div className="flex shrink-0 flex-nowrap items-center gap-1.5">
                            <button
                                type="button"
                                onClick={() => setCardStatuses({})}
                                className={cn(
                                    "inline-flex h-[44px] shrink-0 touch-manipulation cursor-pointer items-center gap-1.5 whitespace-nowrap rounded-xl border-2 border-b-[3px] px-3 text-xs font-black transition-all active:translate-y-[1px] active:scale-95 sm:text-sm",
                                    isLight
                                        ? "border-slate-200 border-b-slate-300 bg-white text-slate-600 hover:bg-slate-100 hover:text-slate-900"
                                        : "border-white/10 border-b-white/5 bg-white/[0.06] text-slate-300 hover:bg-white/10 hover:text-white"
                                )}
                                title="Tüm değerlendirmeleri sıfırla"
                            >
                                <RotateCcw className="h-4 w-4 shrink-0" /> Sıfırla
                            </button>

                            {/* Otomatik Ses (flaş kart modunda) */}
                            {mode === 'flashcard' && (
                                <button
                                    type="button"
                                    onClick={() => setAutoPlayAudio(prev => !prev)}
                                    className={cn(
                                        "inline-flex h-[44px] shrink-0 touch-manipulation cursor-pointer items-center gap-1.5 whitespace-nowrap rounded-xl border-2 border-b-[3px] px-3 text-xs font-black transition-all active:translate-y-[1px] active:scale-95 sm:text-sm",
                                        autoPlayAudio
                                            ? (isLight
                                                ? "border-cyan-300 border-b-cyan-400 bg-cyan-100 text-cyan-900"
                                                : "border-cyan-400/35 border-b-cyan-500/45 bg-cyan-500/15 text-cyan-200")
                                            : (isLight
                                                ? "border-slate-200 border-b-slate-300 bg-white text-slate-600 hover:bg-slate-100 hover:text-slate-900"
                                                : "border-white/10 border-b-white/5 bg-white/[0.06] text-slate-300 hover:bg-white/10 hover:text-white")
                                    )}
                                    title="Her yeni harfte telaffuz sesini otomatik çal"
                                >
                                    <Volume2 className="h-4 w-4 shrink-0" />
                                    <span>{autoPlayAudio ? 'Oto Ses: Açık' : 'Oto Ses'}</span>
                                </button>
                            )}
                        </div>

                        {/* Sağ Ana Kaydet / Geç Aksiyonları */}
                        <div className="ml-auto flex shrink-0 flex-nowrap items-center gap-2">
                            {/* Sonraki Adıma Terfi Butonu */}
                            {nextStage && stats.score >= 70 && (
                                <button
                                    type="button"
                                    onClick={handlePromoteToNextStage}
                                    disabled={isSaving}
                                    className={cn(
                                        "inline-flex min-h-[44px] shrink-0 touch-manipulation cursor-pointer items-center gap-1.5 whitespace-nowrap rounded-2xl border-2 border-amber-300 border-b-4 border-b-amber-600 bg-gradient-to-r from-amber-500 to-orange-500 px-3.5 text-xs font-black text-white shadow-md shadow-amber-900/25 transition-all hover:from-amber-400 hover:to-orange-400 active:translate-y-[1px] active:scale-95 disabled:cursor-not-allowed disabled:opacity-60 sm:text-sm",
                                        boardMode && "min-h-[48px]"
                                    )}
                                    title={`Öğrenciyi sonraki aşamaya geçir: ${nextStage.title}`}
                                >
                                    <Sparkles className="h-4 w-4 shrink-0" />
                                    <span>Sonraki Adım ({nextStage.shortTitle}) ➔</span>
                                </button>
                            )}

                            {/* Kaydet Butonu */}
                            <button
                                type="button"
                                onClick={handleSaveProgress}
                                disabled={isSaving}
                                className={cn(
                                    "inline-flex min-h-[44px] shrink-0 touch-manipulation cursor-pointer items-center gap-2 whitespace-nowrap rounded-2xl border-2 border-b-4 px-4 text-sm font-black text-white shadow-md transition-all active:translate-y-[1px] active:scale-95 disabled:cursor-not-allowed disabled:opacity-60 sm:px-5 sm:text-base",
                                    boardMode && "min-h-[48px]",
                                    stats.score >= 70
                                        ? "border-emerald-300 border-b-emerald-700 bg-gradient-to-r from-emerald-600 via-teal-600 to-cyan-600 shadow-emerald-900/30 hover:brightness-110"
                                        : "border-indigo-400 border-b-indigo-800 bg-gradient-to-r from-indigo-600 via-violet-600 to-fuchsia-600 shadow-indigo-900/30 hover:brightness-110"
                                )}
                                title={stats.score >= 70 ? `Geçti — Kaydet (%${stats.score})` : `Kaydet (%${stats.score})`}
                            >
                                {isSaving
                                    ? <Loader2 className="h-4 w-4 shrink-0 animate-spin" />
                                    : <Save className="h-4 w-4 shrink-0" />}
                                {isSaving ? 'Kaydediliyor...' : `Kaydet (%${stats.score})`}
                            </button>

                            {/* Kaydet & Sıradaki Öğrenciye Geç (Sınıfta Hızlı Akış) */}
                            {currentStudentIndex < allStudents.length - 1 && (
                                <button
                                    type="button"
                                    onClick={handleSaveAndNextStudent}
                                    disabled={isSaving}
                                    className={cn(
                                        "inline-flex min-h-[44px] shrink-0 touch-manipulation cursor-pointer items-center gap-1.5 whitespace-nowrap rounded-2xl border-2 border-violet-300 border-b-4 border-b-violet-800 bg-gradient-to-r from-violet-600 to-indigo-600 px-4 text-sm font-black text-white shadow-md shadow-violet-900/30 transition-all hover:brightness-110 active:translate-y-[1px] active:scale-95 disabled:cursor-not-allowed disabled:opacity-60 sm:text-base",
                                        boardMode && "min-h-[48px]"
                                    )}
                                    title="Bu öğrencinin puanını kaydet ve sıradaki öğrenciye geç"
                                >
                                    <span>Kaydet &amp; Geç</span>
                                    <ArrowRight className="h-4 w-4 shrink-0" />
                                </button>
                            )}
                        </div>
                    </div>
                </div>

                {/* TAM EKRAN UYUMLU ÖĞRENCİ & AŞAMA SEÇİCİ OVERLAY'LERİ */}
                <SmartboardStudentRosterOverlay
                    isOpen={isStudentPickerOpen}
                    onClose={() => setIsStudentPickerOpen(false)}
                    allStudents={allStudents}
                    currentStudentUid={student.uid}
                    onSelectStudent={onSelectStudent}
                    onPickRandom={handlePickRandomStudent}
                    isLight={isLight}
                    className={className}
                />

                <StagePickerOverlay
                    isOpen={isStagePickerOpen}
                    onClose={() => setIsStagePickerOpen(false)}
                    selectedStageId={selectedStageId}
                    onSelectStage={setSelectedStageId}
                    currentProgress={currentProgress}
                    studentName={student.displayName}
                    isLight={isLight}
                />

                {remoteOverlayNode}

            </DialogContent>
        </Dialog>
    );
}
