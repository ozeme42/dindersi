'use client';

import React, { useState, useEffect, useRef, useMemo, useCallback } from 'react';
import {
    Dialog,
    DialogContent,
    DialogHeader,
    DialogTitle,
    DialogDescription
} from "@/components/ui/dialog";
import { Button } from "@/components/ui/button";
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
            ? visibleItemIndices.map(n => getStageItemMeta(currentStage.id, n)?.name || `#${n}`).join(' | ')
            : (letterMeta?.name || `${currentStage.shortTitle} #${currentItemIndex}`);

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
    ]);

    if (!student) return null;

    return (
        <Dialog open={isOpen} onOpenChange={(open) => !open && onClose()}>
            <DialogContent
                ref={modalRef}
                className={cn(
                    "p-0 gap-0 overflow-hidden flex flex-col shadow-2xl transition-all duration-300 select-none [&>button:last-child]:hidden",
                    isLight
                        ? "bg-[#f8fafc] text-slate-900 border-slate-200"
                        : "bg-gradient-to-br from-violet-950 via-indigo-950 to-slate-900 text-slate-100",
                    isFullscreen
                        ? "fixed inset-0 w-screen h-screen max-w-none max-h-none rounded-none border-none z-[100]"
                        : isLight
                            ? "w-[98vw] max-w-[1700px] h-[96vh] max-h-[96vh] rounded-[2rem] border border-slate-200"
                            : "w-[98vw] max-w-[1700px] h-[96vh] max-h-[96vh] rounded-[2rem] border border-white/15"
                )}
            >
                {/* Erişilebilirlik ve Radix UI gereksinimi için DialogTitle & Description */}
                <DialogHeader className="sr-only">
                    <DialogTitle>Canlı Kur&apos;an &amp; Harf Testi - {student.displayName}</DialogTitle>
                    <DialogDescription>
                        Öğrencinin Kur&apos;an-ı Kerim ve Elifba harf/kaide canlı sözlü okuma değerlendirmesi
                    </DialogDescription>
                </DialogHeader>

                {/* Canlı Çok Renkli Ambient Glow Efektleri (Yalnızca Karanlık Modda) */}
                {!isLight && (
                    <div className="absolute inset-0 pointer-events-none z-0 overflow-hidden">
                        <div className="absolute top-[-20%] left-[-10%] w-[700px] h-[700px] bg-violet-600/25 rounded-full blur-[160px]" />
                        <div className="absolute top-[-10%] right-[-5%] w-[500px] h-[500px] bg-pink-600/15 rounded-full blur-[140px]" />
                        <div className="absolute bottom-[-20%] right-[-10%] w-[600px] h-[600px] bg-cyan-600/15 rounded-full blur-[150px]" />
                        <div className="absolute bottom-[10%] left-[-5%] w-[400px] h-[400px] bg-emerald-600/10 rounded-full blur-[130px]" />
                        <div className="absolute top-1/2 left-1/2 -translate-x-1/2 -translate-y-1/2 w-[500px] h-[500px] bg-indigo-500/8 rounded-full blur-[120px]" />
                    </div>
                )}

                {/* ════════════════════════════════════════════════════════════ */}
                {/* HEADER & AKILLI TAHTA ÖĞRENCİ SPOTLIGHT ÇUBUĞU               */}
                {/* ════════════════════════════════════════════════════════════ */}
                <div className={cn(
                    "relative z-10 shrink-0 backdrop-blur-2xl transition-colors",
                    isLight ? "bg-white/95 text-slate-900 shadow-sm" : "bg-white/8 text-white"
                )}>
                    {/* 1. ÜST ARAÇ ÇUBUĞU: Aşama Seçici + Yan Yana + Görünüm + Tahta Araçları */}
                    <div className={cn(
                        "flex items-center justify-between px-3 sm:px-5 py-1.5 gap-2 border-b flex-wrap",
                        isLight ? "border-slate-200/80" : "border-white/10"
                    )}>
                        {/* Sol: Aşama / Adım Seçici Butonu (Tam Ekran Uyumlu) */}
                        <div className="flex items-center gap-2 min-w-[200px] flex-1">
                            <button
                                type="button"
                                onClick={() => setIsStagePickerOpen(true)}
                                title="Müfredat aşamasını değiştir"
                                className={cn(
                                    "flex items-center gap-2 px-3 py-1 rounded-xl border font-bold text-xs sm:text-sm transition-all cursor-pointer min-w-0 max-w-full hover:scale-[1.01]",
                                    isLight
                                        ? "bg-emerald-50 hover:bg-emerald-100 border-emerald-300 text-emerald-950"
                                        : "bg-emerald-500/15 hover:bg-emerald-500/25 border-emerald-400/30 text-emerald-100"
                                )}
                            >
                                <GraduationCap className={cn("w-4 h-4 shrink-0", isLight ? "text-emerald-700" : "text-emerald-400")} />
                                <span className="font-mono font-black shrink-0 whitespace-nowrap">
                                    Adım {currentStage.stepNumber || 1}/30
                                </span>
                                <span className="opacity-40 shrink-0">•</span>
                                <span className="truncate font-black">{currentStage.title}</span>
                                <ChevronDown className="w-4 h-4 shrink-0 opacity-70" />
                            </button>

                            {className && (
                                <Badge
                                    variant="outline"
                                    className={cn(
                                        "hidden sm:inline-flex font-mono font-bold text-xs shrink-0",
                                        isLight ? "border-slate-300 text-slate-700 bg-slate-50" : "border-white/15 text-slate-300"
                                    )}
                                >
                                    {className}
                                </Badge>
                            )}
                        </div>

                        {/* Sağ: Yan Yana Seçici (1..4) + Görünüm Modu + Tahta Kontrol İkonları */}
                        <div className="flex items-center justify-between sm:justify-end flex-wrap w-full sm:w-auto gap-1.5 shrink-0">
                            {/* Hızlı Okuyucular İçin Yan Yana 1 / 2 / 3 / 4 Kelime Seçicisi */}
                            {mode === 'flashcard' && (
                                <div
                                    className={cn(
                                        "flex items-center p-0.5 rounded-xl border text-xs",
                                        isLight ? "bg-indigo-50/90 border-indigo-200" : "bg-white/5 border-white/10"
                                    )}
                                    title="Hızlı okuyan öğrenciler için yan yana gösterilecek kelime sayısı"
                                >
                                    <span className={cn("hidden md:inline text-[11px] font-black px-2 select-none", isLight ? "text-indigo-800" : "text-indigo-300")}>
                                        Yan yana:
                                    </span>
                                    {([1, 2, 3, 4] as const).map(cnt => (
                                        <button
                                            key={cnt}
                                            type="button"
                                            onClick={() => handleChangeCardsPerView(cnt)}
                                            className={cn(
                                                "px-2.5 py-1 rounded-lg font-black transition-all cursor-pointer text-xs",
                                                cardsPerView === cnt
                                                    ? "bg-gradient-to-r from-indigo-600 to-violet-600 text-white shadow-sm"
                                                    : isLight ? "text-slate-600 hover:text-slate-900 hover:bg-white/80" : "text-slate-300 hover:text-white"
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
                                                "ml-0.5 px-2 py-1 rounded-lg font-black text-[11px] flex items-center gap-1 transition-all cursor-pointer border",
                                                isLight
                                                    ? "bg-white border-indigo-200 text-indigo-800 hover:bg-indigo-100"
                                                    : "bg-white/10 border-white/15 text-indigo-200 hover:bg-white/20"
                                            )}
                                            title="Okuma yönünü değiştir: Sağdan Sola (Kur'an) / Soldan Sağa"
                                        >
                                            <ArrowLeftRight className="w-3 h-3" />
                                            <span>{readingDirection === 'rtl' ? 'Sağ←Sol' : 'Sol→Sağ'}</span>
                                        </button>
                                    )}
                                </div>
                            )}

                            <div className={cn(
                                "flex items-center p-0.5 rounded-xl border text-xs",
                                isLight ? "bg-slate-100 border-slate-200" : "bg-white/5 border-white/8"
                            )}>
                                <button
                                    type="button"
                                    onClick={() => setMode('flashcard')}
                                    className={cn(
                                        "px-2.5 py-1 rounded-lg font-bold transition-all flex items-center gap-1.5 cursor-pointer whitespace-nowrap",
                                        mode === 'flashcard'
                                            ? "bg-gradient-to-r from-emerald-600 to-teal-600 text-white shadow-sm"
                                            : isLight ? "text-slate-600 hover:text-slate-900" : "text-slate-400 hover:text-white"
                                    )}
                                    title="Flaş Kart Modu [P]"
                                >
                                    <BookOpen className="w-3.5 h-3.5" />
                                    <span className="hidden sm:inline">Kart</span>
                                </button>
                                <button
                                    type="button"
                                    onClick={() => setMode('grid')}
                                    className={cn(
                                        "px-2.5 py-1 rounded-lg font-bold transition-all flex items-center gap-1.5 cursor-pointer whitespace-nowrap",
                                        mode === 'grid'
                                            ? "bg-gradient-to-r from-cyan-600 to-blue-600 text-white shadow-sm"
                                            : isLight ? "text-slate-600 hover:text-slate-900" : "text-slate-400 hover:text-white"
                                    )}
                                    title="Pano Modu [G]"
                                >
                                    <LayoutGrid className="w-3.5 h-3.5" />
                                    <span className="hidden sm:inline">Pano</span>
                                </button>
                            </div>

                            <div className={cn("w-px h-5 hidden sm:block", isLight ? "bg-slate-200" : "bg-white/10")} />

                            {onOpenRemote && (
                                <button
                                    type="button"
                                    onClick={onOpenRemote}
                                    className={cn(
                                        "h-8 px-2.5 rounded-xl border text-xs font-bold transition-all cursor-pointer flex items-center gap-1.5",
                                        isPhoneConnected
                                            ? "bg-emerald-600 text-white border-emerald-500 shadow-sm"
                                            : isLight
                                                ? "bg-indigo-50 text-indigo-700 border-indigo-200 hover:bg-indigo-100"
                                                : "bg-indigo-500/20 text-indigo-200 border-indigo-400/30 hover:bg-indigo-500/30"
                                    )}
                                    title="Telefon Kumandası (QR)"
                                >
                                    <Smartphone className="w-3.5 h-3.5" />
                                    <span className="hidden md:inline">{isPhoneConnected ? 'Kumanda Bağlı' : 'Kumanda'}</span>
                                </button>
                            )}

                            <button
                                type="button"
                                onClick={() => setCardTheme(prev => prev === 'dark' ? 'light' : 'dark')}
                                className={cn(
                                    "h-8 w-8 rounded-xl border transition-all cursor-pointer flex items-center justify-center",
                                    isLight
                                        ? "bg-amber-100 text-amber-900 border-amber-300 hover:bg-amber-200"
                                        : "bg-indigo-500/15 text-indigo-300 border-indigo-500/30 hover:bg-indigo-500/25"
                                )}
                                title="Temayı Değiştir [T]"
                            >
                                {isLight ? <Sun className="w-4 h-4" /> : <Moon className="w-4 h-4" />}
                            </button>

                            <button
                                type="button"
                                onClick={toggleHideHints}
                                className={cn(
                                    "h-8 w-8 rounded-xl border transition-all cursor-pointer flex items-center justify-center",
                                    hideHints
                                        ? (isLight ? "bg-rose-100 text-rose-800 border-rose-300 hover:bg-rose-200" : "bg-rose-500/15 text-rose-300 border-rose-500/30 hover:bg-rose-500/25")
                                        : (isLight ? "bg-emerald-100 text-emerald-800 border-emerald-300 hover:bg-emerald-200" : "bg-emerald-500/10 text-emerald-400 border-emerald-500/20 hover:bg-emerald-500/20")
                                )}
                                title="İpuçları Gizle / Göster [H]"
                            >
                                {hideHints ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
                            </button>

                            <button
                                type="button"
                                onClick={() => setSoundEnabled(prev => !prev)}
                                className={cn(
                                    "h-8 w-8 rounded-xl border transition-all cursor-pointer flex items-center justify-center",
                                    soundEnabled
                                        ? (isLight ? "bg-cyan-100 text-cyan-800 border-cyan-300 hover:bg-cyan-200" : "bg-cyan-500/10 text-cyan-400 border-cyan-500/20 hover:bg-cyan-500/20")
                                        : (isLight ? "bg-slate-100 text-slate-500 border-slate-200 hover:bg-slate-200" : "bg-white/5 text-slate-500 border-white/10 hover:bg-white/10")
                                )}
                                title="Zil Sesleri [M]"
                            >
                                {soundEnabled ? <Volume2 className="w-4 h-4" /> : <VolumeX className="w-4 h-4" />}
                            </button>

                            <button
                                type="button"
                                onClick={toggleFullscreen}
                                className={cn(
                                    "h-8 w-8 rounded-xl border transition-all cursor-pointer flex items-center justify-center",
                                    isFullscreen
                                        ? (isLight ? "bg-indigo-100 text-indigo-800 border-indigo-300" : "bg-indigo-500/20 text-indigo-300 border-indigo-500/40")
                                        : (isLight ? "bg-slate-100 text-slate-600 border-slate-200 hover:bg-slate-200 hover:text-slate-900" : "bg-white/5 text-slate-400 border-white/10 hover:bg-white/10 hover:text-white")
                                )}
                                title="Tam Ekran [F]"
                            >
                                {isFullscreen ? <Minimize2 className="w-4 h-4" /> : <Maximize2 className="w-4 h-4" />}
                            </button>

                            <button
                                type="button"
                                onClick={onClose}
                                className={cn(
                                    "h-8 w-8 rounded-xl border cursor-pointer flex items-center justify-center transition-all",
                                    isLight
                                        ? "bg-slate-100 text-slate-600 hover:text-rose-600 hover:bg-rose-100 hover:border-rose-300 border-slate-200"
                                        : "bg-white/5 text-slate-400 hover:text-white hover:bg-rose-500/20 hover:border-rose-500/40 border-white/10"
                                )}
                                title="Kapat [ESC]"
                            >
                                <X className="w-4 h-4" />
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
                <div className="relative z-10 flex-1 flex flex-col min-h-0 overflow-hidden">
                    {mode === 'flashcard' ? (

                        /* ── FLAŞ KART MODU (ODAK KELİME & YAN YANA 1-4 KELİME OKUMA) ── */
                        <div className="flex-1 min-h-0 flex flex-col px-3 sm:px-5 pt-2 pb-1.5 gap-2">

                            {/* İlerleme İstatistik Çubuğu (Kompakt) */}
                            <div className="shrink-0 space-y-1">
                                <div className="flex items-center justify-between text-xs flex-wrap gap-2">
                                    <div className="flex items-center gap-3 font-extrabold">
                                        <span className={cn("flex items-center gap-1", isLight ? "text-emerald-700" : "text-emerald-400")}>
                                            <CheckCircle2 className="w-3.5 h-3.5" />
                                            {stats.correct} Doğru
                                        </span>
                                        <span className={cn("flex items-center gap-1", isLight ? "text-amber-700" : "text-amber-400")}>
                                            <HelpCircle className="w-3.5 h-3.5" />
                                            {stats.help} Yardımla
                                        </span>
                                        <span className={cn("flex items-center gap-1", isLight ? "text-rose-700" : "text-rose-400")}>
                                            <XCircle className="w-3.5 h-3.5" />
                                            {stats.wrong} Tekrar
                                        </span>
                                    </div>
                                    <div className="flex items-center gap-2">
                                        <span className={cn("font-mono font-bold text-xs", isLight ? "text-slate-600" : "text-slate-400")}>
                                            {cardsPerView === 1
                                                ? `Kart ${currentItemIndex} / ${currentStage.itemCount}`
                                                : `Kart ${visibleItemIndices[0]}-${visibleItemIndices[visibleItemIndices.length - 1]} / ${currentStage.itemCount}`}
                                        </span>
                                        <span className={cn(
                                            "font-black text-xs sm:text-sm px-2.5 py-0.5 rounded-lg font-mono border",
                                            stats.score >= 70
                                                ? (isLight ? "text-emerald-800 bg-emerald-100 border-emerald-300" : "text-emerald-300 bg-emerald-500/15 border-emerald-500/30")
                                                : (isLight ? "text-indigo-800 bg-indigo-100 border-indigo-300" : "text-indigo-300 bg-indigo-500/15 border-indigo-500/30")
                                        )}>
                                            %{stats.score}
                                        </span>
                                    </div>
                                </div>
                                {/* Segmentli Renkli Progress Bar */}
                                <div className={cn(
                                    "h-1.5 w-full rounded-full overflow-hidden flex gap-px",
                                    isLight ? "bg-slate-200" : "bg-white/8"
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
                                                    isLight ? "bg-slate-200" : "bg-white/10"
                                                )}
                                            />
                                        );
                                    })}
                                </div>
                            </div>

                            {/* MERKEZ ODAK ALANI: TEK DEV KELİME veya YAN YANA 2/3/4 KELİME */}
                            {cardsPerView === 1 ? (
                                <div
                                    key={currentItemIndex}
                                    className={cn(
                                        "flex-1 min-h-0 w-full max-w-5xl mx-auto rounded-2xl border-2 flex flex-col overflow-hidden shadow-2xl animate-in fade-in-0 slide-in-from-right-3 duration-200 border-b-[6px]",
                                        cardTheme === 'light'
                                            ? `bg-white ${currentCardTheme.border} ${currentCardTheme.glow}`
                                            : "bg-slate-900 border-slate-700/80 border-b-slate-950 shadow-2xl"
                                    )}
                                >
                                    {/* Kompakt Kart Üst Şeridi */}
                                    <div className={cn(
                                        "w-full h-8 px-4 flex items-center justify-between shadow-sm shrink-0 font-black text-xs sm:text-sm",
                                        cardTheme === 'light'
                                            ? currentCardTheme.headerGradient
                                            : "bg-gradient-to-r from-violet-800 to-indigo-800 text-white"
                                    )}>
                                        <div className="flex items-center gap-2 min-w-0">
                                            <span className="text-xs opacity-75 font-mono shrink-0">#{currentItemIndex}</span>
                                            <span className="font-black truncate">
                                                {hideHints
                                                    ? `${currentStage.shortTitle} #${currentItemIndex}`
                                                    : (letterMeta ? (letterMeta.arabic ? `${letterMeta.name} (${letterMeta.arabic})` : letterMeta.name) : `${currentStage.shortTitle} #${currentItemIndex}`)
                                                }
                                            </span>
                                        </div>

                                        {currentAsset?.audio ? (
                                            <button
                                                type="button"
                                                onClick={() => playStageAudio()}
                                                className="flex items-center gap-1.5 px-3 py-0.5 rounded-full bg-white/25 hover:bg-white/35 text-white font-black text-xs transition-all cursor-pointer hover:scale-105 active:scale-95 shrink-0"
                                                title="Sesi Dinle [Boşluk]"
                                            >
                                                <Volume2 className="w-3.5 h-3.5" />
                                                <span>Dinle</span>
                                            </button>
                                        ) : (
                                            <span className="text-[11px] opacity-75 truncate">{currentStage.title}</span>
                                        )}
                                    </div>

                                    {/* DEVASA ARAPÇA KELİME ODAK TUVALİ */}
                                    <div
                                        onClick={() => playStageAudio()}
                                        className={cn(
                                            "flex-1 min-h-0 w-full flex items-center justify-center px-12 sm:px-20 py-1 sm:py-2 relative overflow-hidden cursor-pointer",
                                            cardTheme === 'light' ? "bg-gradient-to-b from-white to-slate-50/70" : "bg-slate-950/70"
                                        )}
                                    >
                                        <div className={cn(
                                            "absolute inset-0 pointer-events-none",
                                            cardTheme === 'light'
                                                ? "bg-radial from-amber-100/25 via-transparent to-transparent"
                                                : "bg-radial from-indigo-900/20 via-transparent to-transparent"
                                        )} />

                                        {/* Yüzen Sol Buton */}
                                        <button
                                            type="button"
                                            onClick={(e) => {
                                                e.stopPropagation();
                                                handlePrevGroup();
                                            }}
                                            disabled={currentItemIndex <= 1}
                                            className="absolute left-2 sm:left-3 top-1/2 -translate-y-1/2 z-20 w-10 h-16 sm:w-12 sm:h-24 rounded-2xl bg-black/6 hover:bg-black/15 active:scale-95 flex items-center justify-center backdrop-blur-sm border border-black/8 shadow-sm transition-all cursor-pointer group/nav disabled:opacity-0"
                                            title="Önceki [←]"
                                        >
                                            <ChevronLeft className="w-6 h-6 sm:w-7 sm:h-7 text-slate-500 group-hover/nav:text-amber-600 transition-colors" />
                                        </button>

                                        {currentAsset?.img ? (
                                            <div className={cn(
                                                "w-full h-full flex items-center justify-center rounded-2xl overflow-hidden transition-all duration-200",
                                                cardTheme === 'light' ? "bg-white/90" : "bg-white shadow-[0_8px_30px_rgba(0,0,0,0.4)] ring-4 ring-white/10"
                                            )}>
                                                <img
                                                    src={currentAsset.img}
                                                    alt={`Kart ${currentItemIndex}`}
                                                    style={{
                                                        filter: 'contrast(1.1) brightness(1.0)',
                                                        imageRendering: isFullscreen ? 'auto' : '-webkit-optimize-contrast'
                                                    }}
                                                    className="h-full max-h-full w-auto max-w-full object-contain pointer-events-none select-none p-1 sm:p-2"
                                                />
                                            </div>
                                        ) : (
                                            <div className="text-center p-6 text-slate-500">
                                                <BookOpen className="w-16 h-16 mx-auto mb-2 opacity-30 text-emerald-400" />
                                                <p className="text-xl font-black text-slate-300">{currentStage.title} - #{currentItemIndex}</p>
                                            </div>
                                        )}

                                        {/* Yüzen Sağ Buton */}
                                        <button
                                            type="button"
                                            onClick={(e) => {
                                                e.stopPropagation();
                                                handleNextGroup();
                                            }}
                                            disabled={currentItemIndex >= currentStage.itemCount}
                                            className="absolute right-2 sm:right-3 top-1/2 -translate-y-1/2 z-20 w-10 h-16 sm:w-12 sm:h-24 rounded-2xl bg-black/6 hover:bg-black/15 active:scale-95 flex items-center justify-center backdrop-blur-sm border border-black/8 shadow-sm transition-all cursor-pointer group/nav disabled:opacity-0"
                                            title="Sonraki [→]"
                                        >
                                            <ChevronRight className="w-6 h-6 sm:w-7 sm:h-7 text-slate-500 group-hover/nav:text-emerald-600 transition-colors" />
                                        </button>

                                        {/* Değerlendirme Rozeti */}
                                        {cardStatuses[currentItemIndex] && (
                                            <div className="absolute top-2.5 right-3 z-20 animate-in zoom-in-75 duration-200">
                                                {cardStatuses[currentItemIndex] === '+' && (
                                                    <div className="flex items-center gap-1 bg-emerald-500 text-white font-black px-2.5 py-0.5 rounded-full text-xs shadow-md">
                                                        <CheckCircle2 className="w-3.5 h-3.5" /> Doğru
                                                    </div>
                                                )}
                                                {cardStatuses[currentItemIndex] === 'o' && (
                                                    <div className="flex items-center gap-1 bg-amber-500 text-slate-900 font-black px-2.5 py-0.5 rounded-full text-xs shadow-md">
                                                        <HelpCircle className="w-3.5 h-3.5" /> Yardımla
                                                    </div>
                                                )}
                                                {cardStatuses[currentItemIndex] === '-' && (
                                                    <div className="flex items-center gap-1 bg-rose-500 text-white font-black px-2.5 py-0.5 rounded-full text-xs shadow-md">
                                                        <XCircle className="w-3.5 h-3.5" /> Tekrar
                                                    </div>
                                                )}
                                            </div>
                                        )}
                                    </div>

                                    {/* Kompakt Kart Alt Şeridi */}
                                    <div
                                        onClick={toggleHideHints}
                                        className={cn(
                                            "px-4 py-1.5 flex items-center justify-between shrink-0 border-t text-xs font-bold transition-all cursor-pointer",
                                            cardTheme === 'light'
                                                ? `${currentCardTheme.footerBg} border-slate-200 text-slate-700`
                                                : "bg-violet-950/50 border-violet-500/20 text-violet-200"
                                        )}
                                        title="İpucunu gizlemek veya açmak için tıklayın [H]"
                                    >
                                        <div className="flex items-center gap-2 truncate min-w-0">
                                            {hideHints ? (
                                                <div className="flex items-center gap-2 text-rose-500 font-extrabold">
                                                    <EyeOff className="w-3.5 h-3.5 shrink-0" />
                                                    <span className="text-xs tracking-wide truncate">Okunuş Gizlendi — Öğrenci Okuyor</span>
                                                </div>
                                            ) : (
                                                <span className="font-black text-xs sm:text-sm truncate" style={{ color: cardTheme === 'light' ? '#0f172a' : '#e2e8f0' }}>
                                                    {letterMeta?.desc ? `${letterMeta.name} — ${letterMeta.desc}` : (letterMeta?.name || `${currentStage.title} · #${currentItemIndex}`)}
                                                </span>
                                            )}
                                        </div>
                                        <span className="text-[10px] font-mono text-slate-500 hidden md:inline shrink-0 ml-2">
                                            {hideHints ? 'GİZLİ [H]' : '[H] gizle • [Boşluk] ses'}
                                        </span>
                                    </div>
                                </div>
                            ) : (
                                /* YAN YANA 2 / 3 / 4 KELİME HIZLI OKUMA SAHNESİ */
                                <div className="flex-1 min-h-0 w-full max-w-[1600px] mx-auto relative flex items-center gap-2">
                                    {/* Grup Önceki Butonu */}
                                    <button
                                        type="button"
                                        onClick={handlePrevGroup}
                                        disabled={currentItemIndex <= 1}
                                        className={cn(
                                            "h-24 sm:h-32 w-9 sm:w-11 rounded-2xl border flex items-center justify-center shrink-0 transition-all cursor-pointer active:scale-95 disabled:opacity-25 disabled:cursor-not-allowed",
                                            isLight ? "bg-white border-slate-200 hover:bg-slate-100 text-slate-700 shadow-sm" : "bg-white/8 border-white/15 hover:bg-white/15 text-white"
                                        )}
                                        title={`Önceki ${cardsPerView} kelime [←]`}
                                    >
                                        <ChevronLeft className="w-6 h-6" />
                                    </button>

                                    <div
                                        key={`${currentItemIndex}-${cardsPerView}-${readingDirection}`}
                                        dir={readingDirection}
                                        className={cn(
                                            "flex-1 min-w-0 h-full grid gap-2 sm:gap-3 animate-in fade-in-0 duration-200",
                                            cardsPerView === 2 && "grid-cols-1 sm:grid-cols-2",
                                            cardsPerView === 3 && "grid-cols-1 sm:grid-cols-3",
                                            cardsPerView === 4 && "grid-cols-2 grid-rows-2"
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
                                                        "h-full min-h-0 rounded-2xl border-2 flex flex-col overflow-hidden shadow-xl border-b-[4px] transition-all",
                                                        st === '+'
                                                            ? (isLight ? "bg-emerald-50/70 border-emerald-500 ring-2 ring-emerald-300" : "bg-emerald-950/40 border-emerald-400")
                                                            : st === 'o'
                                                            ? (isLight ? "bg-amber-50/70 border-amber-500 ring-2 ring-amber-300" : "bg-amber-950/40 border-amber-400")
                                                            : st === '-'
                                                            ? (isLight ? "bg-rose-50/70 border-rose-500 ring-2 ring-rose-300" : "bg-rose-950/40 border-rose-400")
                                                            : cardTheme === 'light'
                                                                ? `bg-white ${themeColor.border}`
                                                                : "bg-slate-900 border-slate-700"
                                                    )}
                                                >
                                                    {/* Kart Mini Başlık + Dinle */}
                                                    <div className={cn(
                                                        "px-3 flex items-center justify-between gap-2 shrink-0 text-xs font-black",
                                                        cardsPerView === 4 ? "h-7" : "h-8",
                                                        cardTheme === 'light' ? themeColor.headerGradient : "bg-indigo-800 text-white"
                                                    )}>
                                                        <span className="truncate">
                                                            #{itemNum} {!hideHints && meta?.name ? `• ${meta.name}` : ''}
                                                        </span>
                                                        {asset?.audio && (
                                                            <button
                                                                type="button"
                                                                onClick={() => playStageAudio(itemNum)}
                                                                className="h-5 px-2 rounded-full bg-white/25 hover:bg-white/35 text-white flex items-center gap-1 cursor-pointer shrink-0 text-[11px]"
                                                                title="Sesi Dinle"
                                                            >
                                                                <Volume2 className="w-3 h-3" />
                                                            </button>
                                                        )}
                                                    </div>

                                                    {/* Büyük Odak Arapça Kelime */}
                                                    <div
                                                        onClick={() => playStageAudio(itemNum)}
                                                        className={cn(
                                                            "flex-1 min-h-0 w-full flex items-center justify-center cursor-pointer overflow-hidden",
                                                            cardsPerView === 4 ? "p-1 sm:p-1.5" : "p-2",
                                                            cardTheme === 'light' ? "bg-white" : "bg-white m-1.5 rounded-xl"
                                                        )}
                                                    >
                                                        {asset?.img ? (
                                                            <img
                                                                src={asset.img}
                                                                alt={`Kart ${itemNum}`}
                                                                style={{ filter: 'contrast(1.1) brightness(1.0)' }}
                                                                className="h-full max-h-full w-auto max-w-full object-contain pointer-events-none select-none"
                                                            />
                                                        ) : (
                                                            <span className="text-2xl font-black text-slate-400">#{itemNum}</span>
                                                        )}
                                                    </div>

                                                    {/* Her Kelime İçin Hızlı Bireysel İşaret Çubuğu */}
                                                    <div className={cn(
                                                        "px-2 border-t flex items-center justify-center gap-1.5 shrink-0",
                                                        cardsPerView === 4 ? "py-1" : "py-1.5",
                                                        isLight ? "bg-slate-50 border-slate-200" : "bg-slate-950/60 border-white/10"
                                                    )}>
                                                        <button
                                                            type="button"
                                                            onClick={() => handleMarkSingleCard(itemNum, '+')}
                                                            className={cn(
                                                                "flex-1 rounded-xl font-black text-xs flex items-center justify-center gap-1 transition-all cursor-pointer border",
                                                                cardsPerView === 4 ? "h-7" : "h-8",
                                                                st === '+'
                                                                    ? "bg-emerald-600 border-emerald-500 text-white shadow-sm"
                                                                    : isLight ? "bg-white border-emerald-200 text-emerald-700 hover:bg-emerald-50" : "bg-white/5 border-white/10 text-emerald-300 hover:bg-emerald-500/20"
                                                            )}
                                                            title={`#${itemNum} Doğru`}
                                                        >
                                                            <Check className="w-3.5 h-3.5" />
                                                        </button>
                                                        <button
                                                            type="button"
                                                            onClick={() => handleMarkSingleCard(itemNum, 'o')}
                                                            className={cn(
                                                                "flex-1 rounded-xl font-black text-xs flex items-center justify-center gap-1 transition-all cursor-pointer border",
                                                                cardsPerView === 4 ? "h-7" : "h-8",
                                                                st === 'o'
                                                                    ? "bg-amber-500 border-amber-400 text-slate-950 shadow-sm"
                                                                    : isLight ? "bg-white border-amber-200 text-amber-700 hover:bg-amber-50" : "bg-white/5 border-white/10 text-amber-300 hover:bg-amber-500/20"
                                                            )}
                                                            title={`#${itemNum} Yardımla`}
                                                        >
                                                            <HelpCircle className="w-3.5 h-3.5" />
                                                        </button>
                                                        <button
                                                            type="button"
                                                            onClick={() => handleMarkSingleCard(itemNum, '-')}
                                                            className={cn(
                                                                "flex-1 rounded-xl font-black text-xs flex items-center justify-center gap-1 transition-all cursor-pointer border",
                                                                cardsPerView === 4 ? "h-7" : "h-8",
                                                                st === '-'
                                                                    ? "bg-rose-600 border-rose-500 text-white shadow-sm"
                                                                    : isLight ? "bg-white border-rose-200 text-rose-700 hover:bg-rose-50" : "bg-white/5 border-white/10 text-rose-300 hover:bg-rose-500/20"
                                                            )}
                                                            title={`#${itemNum} Tekrar`}
                                                        >
                                                            <X className="w-3.5 h-3.5" />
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
                                            "h-24 sm:h-32 w-9 sm:w-11 rounded-2xl border flex items-center justify-center shrink-0 transition-all cursor-pointer active:scale-95 disabled:opacity-25 disabled:cursor-not-allowed",
                                            isLight ? "bg-white border-slate-200 hover:bg-slate-100 text-slate-700 shadow-sm" : "bg-white/8 border-white/15 hover:bg-white/15 text-white"
                                        )}
                                        title={`Sonraki ${cardsPerView} kelime [→]`}
                                    >
                                        <ChevronRight className="w-6 h-6" />
                                    </button>
                                </div>
                            )}

                            {/* KOMPAKT YATAY DEĞERLENDİRME BUTONLARI */}
                            <div className="flex items-stretch gap-2 sm:gap-3 shrink-0 max-w-5xl w-full mx-auto">
                                {/* DOĞRU */}
                                <button
                                    type="button"
                                    onClick={() => handleMark('+')}
                                    className={cn(
                                        "flex-1 py-2 sm:py-2.5 px-3 rounded-xl font-black flex items-center justify-center gap-2 transition-all duration-150 active:translate-y-0.5 cursor-pointer select-none text-white",
                                        cardsPerView === 1 && cardStatuses[currentItemIndex] === '+'
                                            ? "bg-gradient-to-b from-emerald-400 via-emerald-500 to-green-600 border-2 border-emerald-300 border-b-[4px] border-b-emerald-900 shadow-lg ring-2 ring-emerald-300/80"
                                            : "bg-gradient-to-b from-emerald-500 to-emerald-600 hover:from-emerald-400 hover:to-emerald-500 border-2 border-emerald-400 border-b-[4px] border-b-emerald-800 shadow-md"
                                    )}
                                >
                                    <CheckCircle2 className="w-5 h-5 shrink-0 drop-shadow" />
                                    <span className="text-sm sm:text-base tracking-wide font-black">
                                        {cardsPerView > 1 ? `HEPSİ DOĞRU (${visibleItemIndices.length})` : 'DOĞRU'}
                                    </span>
                                    <kbd className="hidden sm:inline-block text-[11px] font-black font-mono px-2 py-0.5 rounded bg-black/25 text-emerald-100 border border-emerald-300/40">1</kbd>
                                </button>

                                {/* YARDIMLA */}
                                <button
                                    type="button"
                                    onClick={() => handleMark('o')}
                                    className={cn(
                                        "flex-1 py-2 sm:py-2.5 px-3 rounded-xl font-black flex items-center justify-center gap-2 transition-all duration-150 active:translate-y-0.5 cursor-pointer select-none text-slate-950",
                                        cardsPerView === 1 && cardStatuses[currentItemIndex] === 'o'
                                            ? "bg-gradient-to-b from-yellow-300 via-amber-400 to-amber-500 border-2 border-yellow-200 border-b-[4px] border-b-amber-800 shadow-lg ring-2 ring-amber-300/90"
                                            : "bg-gradient-to-b from-amber-400 to-amber-500 hover:from-amber-300 hover:to-amber-400 border-2 border-amber-300 border-b-[4px] border-b-amber-700 shadow-md"
                                    )}
                                >
                                    <HelpCircle className="w-5 h-5 shrink-0" />
                                    <span className="text-sm sm:text-base tracking-wide font-black">YARDIMLA</span>
                                    <kbd className="hidden sm:inline-block text-[11px] font-black font-mono px-2 py-0.5 rounded bg-black/15 text-slate-950 border border-amber-600/30">2</kbd>
                                </button>

                                {/* TEKRAR */}
                                <button
                                    type="button"
                                    onClick={() => handleMark('-')}
                                    className={cn(
                                        "flex-1 py-2 sm:py-2.5 px-3 rounded-xl font-black flex items-center justify-center gap-2 transition-all duration-150 active:translate-y-0.5 cursor-pointer select-none text-white",
                                        cardsPerView === 1 && cardStatuses[currentItemIndex] === '-'
                                            ? "bg-gradient-to-b from-rose-400 via-rose-500 to-red-600 border-2 border-rose-300 border-b-[4px] border-b-rose-900 shadow-lg ring-2 ring-rose-300/80"
                                            : "bg-gradient-to-b from-rose-500 to-rose-600 hover:from-rose-400 hover:to-rose-500 border-2 border-rose-400 border-b-[4px] border-b-rose-800 shadow-md"
                                    )}
                                >
                                    <XCircle className="w-5 h-5 shrink-0 drop-shadow" />
                                    <span className="text-sm sm:text-base tracking-wide font-black">TEKRAR</span>
                                    <kbd className="hidden sm:inline-block text-[11px] font-black font-mono px-2 py-0.5 rounded bg-black/25 text-rose-100 border border-rose-300/40">3</kbd>
                                </button>
                            </div>
                        </div>

                    ) : (

                        /* ── PANO / IZGARA MODU ── */
                        <div className="space-y-3 w-full flex-1 flex flex-col min-h-0 px-3 sm:px-5 pt-3 pb-2">

                            {/* Filtre ve Toplu İşlem Çubuğu */}
                            <div className="flex flex-wrap items-center justify-between gap-2.5 shrink-0 w-full">
                                <div className="flex items-center gap-1.5 overflow-x-auto custom-scrollbar text-xs">
                                    {([
                                        { val: 'all' as const, label: `Tümü (${currentStage.itemCount})`, active: 'bg-indigo-600 text-white border-indigo-500' },
                                        { val: '+' as const, label: `✓ Doğru (${stats.correct})`, active: 'bg-emerald-600 text-white border-emerald-500' },
                                        { val: 'o' as const, label: `◎ Yardım (${stats.help})`, active: 'bg-amber-600 text-white border-amber-500' },
                                        { val: '-' as const, label: `✗ Tekrar (${stats.wrong})`, active: 'bg-rose-600 text-white border-rose-500' },
                                        { val: 'empty' as const, label: `Kalan (${currentStage.itemCount - stats.evaluated})`, active: 'bg-slate-700 text-white border-slate-600' },
                                    ] as { val: typeof gridFilter; label: string; active: string }[]).map(f => (
                                        <button
                                            key={f.val}
                                            type="button"
                                            onClick={() => setGridFilter(f.val)}
                                            className={cn(
                                                "px-3 py-1 rounded-xl font-bold transition-all cursor-pointer shrink-0 text-xs border",
                                                gridFilter === f.val
                                                    ? f.active + " shadow-sm"
                                                    : isLight
                                                        ? "bg-slate-100 border-slate-200 text-slate-700 hover:text-slate-900 hover:bg-slate-200"
                                                        : "bg-white/5 border-white/10 text-slate-400 hover:text-white hover:bg-white/10"
                                            )}
                                        >
                                            {f.label}
                                        </button>
                                    ))}
                                </div>

                                {/* Toplu Eylemler */}
                                <div className="flex items-center gap-2 shrink-0 ml-auto">
                                    <Button
                                        size="sm"
                                        variant="outline"
                                        onClick={() => {
                                            const newMap: { [index: number]: '+' } = {};
                                            for (let i = 1; i <= currentStage.itemCount; i++) {
                                                newMap[i] = '+';
                                            }
                                            setCardStatuses(newMap);
                                            if (soundEnabled) playFeedbackChime('correct');
                                        }}
                                        className={cn(
                                            "h-7 text-xs font-bold cursor-pointer border",
                                            isLight
                                                ? "border-emerald-300 text-emerald-800 bg-emerald-50 hover:bg-emerald-600 hover:text-white"
                                                : "border-emerald-500/40 text-emerald-300 hover:bg-emerald-600 hover:text-white"
                                        )}
                                    >
                                        <Check className="w-3 h-3 mr-1" /> Tümünü Doğru
                                    </Button>
                                    <Button
                                        size="sm"
                                        variant="ghost"
                                        onClick={() => setCardStatuses({})}
                                        className={cn(
                                            "h-7 text-xs cursor-pointer",
                                            isLight ? "text-slate-600 hover:text-red-600 hover:bg-red-50" : "text-slate-400 hover:text-red-400 hover:bg-red-500/10"
                                        )}
                                    >
                                        <Trash2 className="w-3 h-3 mr-1" /> Temizle
                                    </Button>
                                </div>
                            </div>

                            {/* Pano Harf Izgarası */}
                            <div className={cn(
                                "grid grid-cols-2 sm:grid-cols-3 md:grid-cols-4 lg:grid-cols-6 xl:grid-cols-7 2xl:grid-cols-8 gap-2.5 overflow-y-auto pr-1 custom-scrollbar flex-1 min-h-0 w-full",
                                isFullscreen ? "max-h-none py-1" : "max-h-[60vh]"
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
                                                "border-2 rounded-2xl transition-all flex flex-col items-center justify-between p-2.5 sm:p-3 select-none hover:scale-[1.04] active:scale-[0.97] shadow-md hover:shadow-xl group cursor-pointer border-b-4",
                                                isFullscreen ? "min-h-[160px] sm:min-h-[190px]" : "min-h-[125px] sm:min-h-[140px]",
                                                st === '+'
                                                    ? (cardTheme === 'light'
                                                        ? "bg-emerald-50/95 border-emerald-500 shadow-md ring-2 ring-emerald-400/50 text-emerald-950 border-b-emerald-600"
                                                        : "bg-emerald-950/60 border-emerald-400 shadow-[0_4px_16px_rgba(16,185,129,0.3)] ring-2 ring-emerald-400/50 text-emerald-100 border-b-emerald-500")
                                                    : st === '-'
                                                    ? (cardTheme === 'light'
                                                        ? "bg-rose-50/95 border-rose-500 shadow-md ring-2 ring-rose-400/50 text-rose-950 border-b-rose-600"
                                                        : "bg-rose-950/60 border-rose-400 shadow-[0_4px_16px_rgba(244,63,94,0.3)] ring-2 ring-rose-400/50 text-rose-100 border-b-rose-500")
                                                    : st === 'o'
                                                    ? (cardTheme === 'light'
                                                        ? "bg-amber-50/95 border-amber-500 shadow-md ring-2 ring-amber-400/50 text-amber-950 border-b-amber-600"
                                                        : "bg-amber-950/60 border-amber-400 shadow-[0_4px_16px_rgba(245,158,11,0.3)] ring-2 ring-amber-400/50 text-amber-100 border-b-amber-500")
                                                    : cardTheme === 'light'
                                                    ? "bg-white border-slate-200 text-slate-800 hover:border-indigo-400"
                                                    : "bg-slate-800/90 border-slate-700 text-slate-200 hover:border-indigo-500/40 hover:bg-slate-800"
                                            )}
                                        >
                                            {/* Üst Satır: Numara & Durum */}
                                            <div className="w-full flex items-center justify-between text-[11px] font-mono font-bold">
                                                <span className={cn(
                                                    "px-1.5 py-0.5 rounded-md text-[10px]",
                                                    st === '+' ? (cardTheme === 'light' ? "bg-emerald-100 text-emerald-800 font-black" : "bg-emerald-500/20 text-emerald-300") :
                                                    st === '-' ? (cardTheme === 'light' ? "bg-rose-100 text-rose-800 font-black" : "bg-rose-500/20 text-rose-300") :
                                                    st === 'o' ? (cardTheme === 'light' ? "bg-amber-100 text-amber-800 font-black" : "bg-amber-500/20 text-amber-300") :
                                                    (cardTheme === 'light' ? "bg-slate-100 text-slate-600" : "bg-white/10 text-slate-400")
                                                )}>#{num}</span>
                                                <span>
                                                    {st === '+' && <CheckCircle2 className="w-3.5 h-3.5 text-emerald-400" />}
                                                    {st === '-' && <XCircle className="w-3.5 h-3.5 text-rose-400" />}
                                                    {st === 'o' && <HelpCircle className="w-3.5 h-3.5 text-amber-400" />}
                                                    {!st && <span className="text-[9px] text-slate-400 font-normal">tıkla</span>}
                                                </span>
                                            </div>

                                            {/* Harf Görseli — Temiz Beyaz Kartta Asla Kararmaz */}
                                            {asset?.img ? (
                                                <div className="w-full flex items-center justify-center p-1.5 my-auto min-h-0 bg-white rounded-xl shadow-sm border border-slate-100">
                                                    <img
                                                        src={asset.img}
                                                        alt={`Harf ${num}`}
                                                        className="max-h-full max-w-full object-contain pointer-events-none transition-transform group-hover:scale-105"
                                                        style={{
                                                            filter: 'contrast(1.08) brightness(1.0)',
                                                            imageRendering: isFullscreen ? 'auto' : '-webkit-optimize-contrast'
                                                        }}
                                                    />
                                                </div>
                                            ) : (
                                                <div className="w-full flex items-center justify-center font-black my-auto text-2xl">
                                                    #{num}
                                                </div>
                                            )}

                                            {/* Alt Satır */}
                                            <div className={cn("w-full flex items-center justify-between pt-1.5 border-t", cardTheme === 'light' ? "border-slate-200/80" : "border-white/10")}>
                                                <div className={cn(
                                                    "w-1.5 h-1.5 rounded-full",
                                                    st === '+' ? "bg-emerald-400 shadow-[0_0_6px_rgba(52,211,153,0.8)]" :
                                                    st === '-' ? "bg-rose-400 shadow-[0_0_6px_rgba(251,113,133,0.8)]" :
                                                    st === 'o' ? "bg-amber-400 shadow-[0_0_6px_rgba(251,191,36,0.8)]" :
                                                    "bg-white/15"
                                                )} />

                                                {asset?.audio && (
                                                    <button
                                                        type="button"
                                                        onClick={(e) => {
                                                            e.stopPropagation();
                                                            playStageAudio(num);
                                                        }}
                                                        className={cn(
                                                            "h-5 w-5 rounded-md flex items-center justify-center transition-all cursor-pointer",
                                                            cardTheme === 'light'
                                                                ? "bg-slate-100 text-slate-700 hover:bg-cyan-600 hover:text-white"
                                                                : "bg-white/10 text-slate-300 hover:bg-cyan-600 hover:text-white"
                                                        )}
                                                        title="Sesi Dinle"
                                                    >
                                                        <Volume2 className="w-3 h-3" />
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
                    "relative z-10 px-3 sm:px-5 pt-1.5 pb-2 border-t shrink-0 space-y-1.5 transition-colors",
                    isLight ? "border-slate-200 bg-white text-slate-900 shadow-sm" : "border-white/10 bg-white/6 backdrop-blur-2xl text-slate-100"
                )}>

                    {/* İlerleme Rayı (yalnızca flaş kart modunda) */}
                    {mode === 'flashcard' && (
                        <div className="flex items-center gap-1 overflow-x-auto custom-scrollbar pb-0.5">
                            {Array.from({ length: currentStage.itemCount }, (_, i) => i + 1).map(num => {
                                const st = cardStatuses[num];
                                const isCurrent = visibleItemIndices.includes(num);
                                return (
                                    <button
                                        key={num}
                                        onClick={() => setCurrentItemIndex(num)}
                                        title={`Kart ${num}`}
                                        className={cn(
                                            "h-4 flex-shrink-0 rounded-full font-black text-[10px] flex items-center justify-center transition-all cursor-pointer border",
                                            isCurrent
                                                ? (isLight ? "w-6 border-cyan-500 bg-cyan-100 text-cyan-900" : "w-6 border-cyan-400 bg-cyan-500/25 text-cyan-200")
                                                : "w-4 border-transparent",
                                            !isCurrent && st === '+' && "bg-emerald-500/80 text-white",
                                            !isCurrent && st === 'o' && "bg-amber-500/80 text-white",
                                            !isCurrent && st === '-' && "bg-rose-500/80 text-white",
                                            !isCurrent && !st && (isLight ? "bg-slate-100 text-slate-600 hover:bg-slate-200 border-slate-200" : "bg-white/10 hover:bg-white/20")
                                        )}
                                    >
                                        {isCurrent && <span>{num}</span>}
                                    </button>
                                );
                            })}
                        </div>
                    )}

                    {/* Aksiyon Çubuğu (Her zaman tek satır) */}
                    <div className="flex flex-nowrap items-center justify-between gap-1.5 sm:gap-2 overflow-x-auto custom-scrollbar">
                        {/* Sol Yardımcı Butonlar */}
                        <div className="flex flex-nowrap items-center gap-1.5 shrink-0">
                            <Button variant="ghost" size="sm"
                                onClick={() => setCardStatuses({})}
                                className={cn(
                                    "h-9 px-2.5 text-xs font-bold cursor-pointer whitespace-nowrap shrink-0",
                                    isLight ? "text-slate-600 hover:text-slate-900 hover:bg-slate-100" : "text-slate-400 hover:text-white"
                                )}
                            >
                                <RotateCcw className="w-3.5 h-3.5 mr-1 shrink-0" /> Sıfırla
                            </Button>

                            {/* Otomatik Ses (flaş kart modunda) */}
                            {mode === 'flashcard' && (
                                <button
                                    type="button"
                                    onClick={() => setAutoPlayAudio(prev => !prev)}
                                    className={cn(
                                        "h-9 px-2.5 sm:px-3 rounded-xl border text-xs font-bold transition-all cursor-pointer flex items-center gap-1.5 whitespace-nowrap shrink-0",
                                        autoPlayAudio
                                            ? (isLight ? "bg-cyan-100 text-cyan-900 border-cyan-300" : "bg-cyan-500/15 text-cyan-300 border-cyan-500/30")
                                            : (isLight ? "bg-slate-100 text-slate-600 border-slate-200 hover:bg-slate-200 hover:text-slate-900" : "bg-white/5 text-slate-400 border-white/10 hover:text-white hover:bg-white/10")
                                    )}
                                    title="Her yeni harfte telaffuz sesini otomatik çal"
                                >
                                    <Volume2 className="w-3.5 h-3.5 shrink-0" />
                                    <span>{autoPlayAudio ? 'Oto Ses: Açık' : 'Oto Ses'}</span>
                                </button>
                            )}
                        </div>

                        {/* Sağ Ana Kaydet / Geç Aksiyonları */}
                        <div className="flex flex-nowrap items-center gap-1.5 sm:gap-2 ml-auto shrink-0">
                            {/* Sonraki Adıma Terfi Butonu */}
                            {nextStage && stats.score >= 70 && (
                                <Button
                                    type="button"
                                    onClick={handlePromoteToNextStage}
                                    disabled={isSaving}
                                    className="h-9 px-2.5 sm:px-3.5 font-black text-xs rounded-xl shadow-md cursor-pointer bg-gradient-to-r from-amber-500 to-orange-500 hover:from-amber-400 hover:to-orange-400 text-white border-0 flex items-center gap-1.5 shadow-amber-900/30 whitespace-nowrap shrink-0"
                                    title={`Öğrenciyi sonraki aşamaya geçir: ${nextStage.title}`}
                                >
                                    <Sparkles className="w-3.5 h-3.5 shrink-0" />
                                    <span>Sonraki Adım ({nextStage.shortTitle}) ➔</span>
                                </Button>
                            )}

                            {/* Kaydet Butonu */}
                            <Button
                                type="button"
                                onClick={handleSaveProgress}
                                disabled={isSaving}
                                className={cn(
                                    "h-9 px-3 sm:px-3.5 font-black text-xs sm:text-sm rounded-xl shadow-md transition-all cursor-pointer border-0 whitespace-nowrap shrink-0",
                                    stats.score >= 70
                                        ? "bg-gradient-to-r from-emerald-600 to-teal-600 hover:from-emerald-500 hover:to-teal-500 text-white shadow-emerald-900/40"
                                        : "bg-indigo-600 hover:bg-indigo-500 text-white"
                                )}
                                title={stats.score >= 70 ? `Geçti — Kaydet (%${stats.score})` : `Kaydet (%${stats.score})`}
                            >
                                {isSaving ? (
                                    <Loader2 className="w-4 h-4 mr-1.5 animate-spin shrink-0" />
                                ) : (
                                    <Save className="w-4 h-4 mr-1.5 shrink-0" />
                                )}
                                {isSaving ? 'Kaydediliyor...' : `Kaydet (%${stats.score})`}
                            </Button>

                            {/* Kaydet & Sıradaki Öğrenciye Geç (Sınıfta Hızlı Akış) */}
                            {currentStudentIndex < allStudents.length - 1 && (
                                <Button
                                    type="button"
                                    onClick={handleSaveAndNextStudent}
                                    disabled={isSaving}
                                    className="h-9 px-3 sm:px-3.5 font-black text-xs sm:text-sm rounded-xl shadow-md transition-all cursor-pointer border-0 bg-gradient-to-r from-violet-600 to-indigo-600 hover:from-violet-500 hover:to-indigo-500 text-white flex items-center gap-1.5 whitespace-nowrap shrink-0"
                                    title="Bu öğrencinin puanını kaydet ve sıradaki öğrenciye geç"
                                >
                                    <span>Kaydet &amp; Geç</span>
                                    <ArrowRight className="w-4 h-4 shrink-0" />
                                </Button>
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
