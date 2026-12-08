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
    Select,
    SelectContent,
    SelectItem,
    SelectTrigger,
    SelectValue
} from "@/components/ui/select";
import {
    ChevronLeft,
    ChevronRight,
    CheckCircle2,
    XCircle,
    HelpCircle,
    Save,
    Loader2,
    Sparkles,
    BookOpen,
    Sun,
    Moon,
    Maximize2,
    Minimize2,
    X,
    Award,
    Flame,
    GraduationCap,
    ZoomIn,
    ZoomOut,
    RotateCcw,
    Layers,
    AlignJustify,
    Sliders,
    Check,
    Volume2,
    VolumeX,
    Plus,
    Minus,
    UploadCloud,
    Image as ImageIcon,
    CheckCircle2 as CheckCircleIcon,
    Info,
    Columns2
} from "lucide-react";
import { Textarea } from "@/components/ui/textarea";
import { SmartboardStudentBar, SmartboardStudentRosterOverlay } from "./components/smartboard-student-bar";
import { cn } from "@/lib/utils";
import { useToast } from "@/hooks/use-toast";
import type { UserProfile } from "@/lib/types";
import {
    KURAN_BOOK_PAGES,
    TILAVET_RUBRIC_CRITERIA,
    getPagesByGrade,
    getPageById,
    calculateRubricScore,
    getTilavetGradeBadge,
    getPageAyahs,
    calculateAyahScore,
    calculateOverallAyahAverage,
    type KuranBookPage,
    type KuranPageAyah
} from "@/lib/kuran-ders-kitabi-data";
import {
    saveStudentBookReadingProgress,
    saveCustomQuranBookPage,
    type QuranStudentProgress,
    type BookReadingRecord,
    type AyahScoreRecord
} from "./actions";
import {
    extractImageFromClipboard,
    isFirebaseStorageUrl,
    uploadKuranPageImage
} from "@/lib/upload-kuran-image";

interface BookReadingTesterProps {
    isOpen: boolean;
    onClose: () => void;
    student: UserProfile | null;
    allStudents: UserProfile[];
    onSelectStudent: (student: UserProfile) => void;
    initialPageId?: string;
    initialGrade?: number;
    classId: string;
    className: string;
    branch: string;
    currentProgress?: QuranStudentProgress;
    onProgressSaved?: () => void;
    allPages?: KuranBookPage[];
    onPagesUpdated?: (pages: KuranBookPage[]) => void;
    ambianceTheme?: 'dark' | 'light';
}

// Ses Sentezleyici
const playChime = (type: 'correct' | 'wrong' | 'save') => {
    try {
        const AudioCtx = window.AudioContext || (window as any).webkitAudioContext;
        if (!AudioCtx) return;
        const ctx = new AudioCtx();
        const osc = ctx.createOscillator();
        const gain = ctx.createGain();

        if (type === 'save') {
            osc.type = 'triangle';
            osc.frequency.setValueAtTime(523.25, ctx.currentTime);
            osc.frequency.exponentialRampToValueAtTime(1046.50, ctx.currentTime + 0.25);
            gain.gain.setValueAtTime(0.15, ctx.currentTime);
            gain.gain.exponentialRampToValueAtTime(0.001, ctx.currentTime + 0.35);
        } else if (type === 'correct') {
            osc.type = 'sine';
            osc.frequency.setValueAtTime(587.33, ctx.currentTime);
            osc.frequency.exponentialRampToValueAtTime(880.00, ctx.currentTime + 0.15);
            gain.gain.setValueAtTime(0.12, ctx.currentTime);
            gain.gain.exponentialRampToValueAtTime(0.001, ctx.currentTime + 0.25);
        } else {
            osc.type = 'sawtooth';
            osc.frequency.setValueAtTime(160, ctx.currentTime);
            osc.frequency.linearRampToValueAtTime(110, ctx.currentTime + 0.2);
            gain.gain.setValueAtTime(0.1, ctx.currentTime);
            gain.gain.exponentialRampToValueAtTime(0.001, ctx.currentTime + 0.25);
        }

        osc.connect(gain);
        gain.connect(ctx.destination);
        osc.start();
        osc.stop(ctx.currentTime + 0.35);
    } catch {
        // Sessiz devam et
    }
};

const QUICK_TAGS = [
    "Mahreçler Temiz",
    "Uzatmalara Dikkat Edilmeli",
    "Cezmde Harf Sektirdi",
    "Şeddeler Başarılı",
    "Tenvinler Tam",
    "Durak Kuralı Hatası",
    "Nefes Kontrolü Eksik",
    "Son Derece Akıcı Okudu"
];

export function BookReadingTester({
    isOpen,
    onClose,
    student,
    allStudents,
    onSelectStudent,
    initialPageId,
    initialGrade = 5,
    classId,
    className,
    branch,
    currentProgress,
    allPages,
    onProgressSaved,
    onPagesUpdated,
    ambianceTheme = 'light'
}: BookReadingTesterProps) {
    const { toast } = useToast();

    // Dinamik Sayfa Listesi (Props ile gelen veya varsayılanlar)
    const pagesList = useMemo(() => {
        return (allPages && allPages.length > 0) ? allPages : KURAN_BOOK_PAGES;
    }, [allPages]);

    // Sınıf ve Sayfa Seçimi
    const [selectedGrade, setSelectedGrade] = useState<number>(initialGrade);
    const [selectedPageId, setSelectedPageId] = useState<string>(initialPageId || 'p5-1');

    // Aktif Sayfa Nesnesi
    const currentPage = useMemo(() => {
        return pagesList.find(p => p.id === selectedPageId) || pagesList.filter(p => p.grade === selectedGrade)[0] || pagesList[0] || KURAN_BOOK_PAGES[0];
    }, [pagesList, selectedPageId, selectedGrade]);

    // Seçili sınıfa ait sayfalar
    const availablePagesForGrade = useMemo(() => {
        return pagesList.filter(p => p.grade === selectedGrade);
    }, [pagesList, selectedGrade]);

    const isLightUI = ambianceTheme === 'light';

    // Sayfa değiştiğinde veya sınıf değiştiğinde
    useEffect(() => {
        if (initialPageId) {
            setSelectedPageId(initialPageId);
            const page = pagesList.find(p => p.id === initialPageId);
            if (page) setSelectedGrade(page.grade);
        }
    }, [initialPageId, pagesList, student?.uid]);

    // Öğrenci değiştiğinde öğrencinin kaldığı sayfaya (devam eden veya ilk okunmamış) otomatik geçiş
    useEffect(() => {
        if (student && currentProgress?.bookReadings) {
            const pagesForGrade = pagesList.filter(p => p.grade === selectedGrade).sort((a, b) => a.pageNumber - b.pageNumber);
            const readings = currentProgress.bookReadings;
            const inProgressPage = pagesForGrade.find(p => readings[p.id]?.status === 'in_progress');
            const unreadPage = pagesForGrade.find(p => !readings[p.id] || readings[p.id]?.status === 'needs_practice');
            const resumePage = inProgressPage || unreadPage;
            if (resumePage && resumePage.id !== selectedPageId) {
                setSelectedPageId(resumePage.id);
            }
        }
    }, [student?.uid, selectedGrade, currentProgress, pagesList]);

    // Değerlendirme Modu: 'ayah' (Âyet Âyet 10 Kriterli Ayrı Rubrik) veya 'page' (Tüm Sayfa Tek Rubrik)
    const [evaluationMode, setEvaluationMode] = useState<'ayah' | 'page'>('ayah');

    // Aktif Âyet Numarası (1'den başlar)
    const [activeAyahNumber, setActiveAyahNumber] = useState<number>(1);

    // İsteğe bağlı âyet sayısı override (Öğretmen âyet ekleyip çıkarabilir)
    const [customAyahCount, setCustomAyahCount] = useState<number | null>(null);

    // Aktif Sayfanın Âyet Listesi
    const activeAyahsList: KuranPageAyah[] = useMemo(() => {
        return getPageAyahs(currentPage, customAyahCount || undefined);
    }, [currentPage, customAyahCount]);

    // Âyet Bazlı 10 Kriter Puanları Haritası: Record<number, AyahScoreRecord>
    const [ayahScores, setAyahScores] = useState<Record<number, AyahScoreRecord>>({});

    // Tüm Sayfa Tek Rubrik Kriter Puanları (Sayfa modu / geriye dönük uyum için)
    const [pageCriteriaScores, setPageCriteriaScores] = useState<Record<string, number>>({});

    const [teacherNotes, setTeacherNotes] = useState<string>('');
    const [isSaving, setIsSaving] = useState<boolean>(false);

    // Öğrenci veya sayfa değiştiğinde mevcut kaydı yükle
    useEffect(() => {
        if (student && currentProgress?.bookReadings && currentProgress.bookReadings[selectedPageId]) {
            const record = currentProgress.bookReadings[selectedPageId];
            if (record.ayahScores && Object.keys(record.ayahScores).length > 0) {
                setAyahScores(record.ayahScores);
                setEvaluationMode(record.evaluationMode || 'ayah');
            } else {
                setAyahScores({});
                setPageCriteriaScores(record.criteriaScores || {});
                if (record.evaluationMode === 'page') {
                    setEvaluationMode('page');
                }
            }
            if (record.totalAyahCount && record.totalAyahCount > 0) {
                setCustomAyahCount(record.totalAyahCount);
            } else {
                setCustomAyahCount(null);
            }
            setTeacherNotes(record.teacherNotes || '');
        } else {
            // Varsayılan sıfırla
            setAyahScores({});
            setPageCriteriaScores({});
            setCustomAyahCount(null);
            setTeacherNotes('');
            setEvaluationMode('ayah');
        }
        setActiveAyahNumber(1);
    }, [student, selectedPageId, currentProgress]);

    // Sayfa değiştiğinde aktif âyeti 1'e al
    useEffect(() => {
        setActiveAyahNumber(1);
    }, [selectedPageId]);

    // Görünüm & Yakınlaştırma State'leri
    const [zoomLevel, setZoomLevel] = useState<number>(1.0);
    const [isFullscreen, setIsFullscreen] = useState<boolean>(false);
    const [isImageFullscreen, setIsImageFullscreen] = useState<boolean>(false);
    const [themeMode, setThemeMode] = useState<'paper' | 'dark' | 'light'>('paper');
    const [showRuler, setShowRuler] = useState<boolean>(false);
    const [rulerTopPercent, setRulerTopPercent] = useState<number>(25);
    const [panelLayout, setPanelLayout] = useState<'balanced' | 'rubric' | 'book'>('balanced');
    const [showCriteriaDetails, setShowCriteriaDetails] = useState<boolean>(false);
    const [expandedCriterionId, setExpandedCriterionId] = useState<string | null>(null);

    // Görünüm Formatı: Kitap Görseli veya Kristal Netlikte Hat / Vektör Metin
    const [displayMode, setDisplayMode] = useState<'image' | 'vector'>('image');
    const [imgSrc, setImgSrc] = useState<string>(currentPage.imageSrc);
    const [imgLoadFailed, setImgLoadFailed] = useState<boolean>(!currentPage.imageSrc?.trim());
    const [isUploadingPageImage, setIsUploadingPageImage] = useState<boolean>(false);
    const [isDraggingPageImage, setIsDraggingPageImage] = useState<boolean>(false);
    const pageImageInputRef = useRef<HTMLInputElement | null>(null);
    const [vectorFontSize, setVectorFontSize] = useState<number>(36);

    useEffect(() => {
        const nextSrc = (currentPage.imageSrc || '').trim();
        setImgSrc(nextSrc);
        setImgLoadFailed(!nextSrc);
    }, [currentPage]);

    const handleImageError = () => {
        if (imgSrc.endsWith('.jpg')) {
            setImgSrc(imgSrc.replace(/\.jpg$/, '.png'));
        } else if (imgSrc.endsWith('.png')) {
            setImgSrc(imgSrc.replace(/\.png$/, '.jpg'));
        } else {
            setImgLoadFailed(true);
        }
    };

    const handleUploadAndSavePageImage = useCallback(async (file: File) => {
        if (!currentPage) return;
        setIsUploadingPageImage(true);
        try {
            const { url } = await uploadKuranPageImage(file, {
                grade: currentPage.grade,
                pageId: currentPage.id,
                pageNumber: currentPage.pageNumber
            });

            const updatedPage: KuranBookPage = {
                ...currentPage,
                imageSrc: url
            };
            const saveRes = await saveCustomQuranBookPage(updatedPage);
            if (!saveRes.success) {
                throw new Error(saveRes.error || 'Görsel bağlantısı Firestore\'a kaydedilemedi.');
            }

            setImgSrc(url);
            setImgLoadFailed(false);
            setDisplayMode('image');
            if (saveRes.pages) {
                onPagesUpdated?.(saveRes.pages);
            }

            playChime('save');
            toast({
                title: "Görsel Firebase'e Kaydedildi!",
                description: `${currentPage.grade}. Sınıf Sayfa ${currentPage.pageNumber} görseli canlı veritabanına işlendi.`
            });
        } catch (err: any) {
            toast({
                title: 'Görsel Yükleme Hatası',
                description: err?.message || 'Görsel Firebase\'e kaydedilemedi.',
                variant: 'destructive'
            });
        } finally {
            setIsUploadingPageImage(false);
            if (pageImageInputRef.current) pageImageInputRef.current.value = '';
        }
    }, [currentPage, onPagesUpdated, toast]);

    // Tam Ekran Uyumlu Öğrenci Listesi Overlay
    const [isStudentPickerOpen, setIsStudentPickerOpen] = useState<boolean>(false);

    // Tam Ekran Kontrolü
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

    // Aktif Âyet Nesnesi
    const currentAyah = useMemo(() => {
        return activeAyahsList.find(a => a.number === activeAyahNumber) || activeAyahsList[0] || {
            number: 1,
            arabic: `${currentPage.title} - 1. Âyet`,
            surahName: currentPage.title
        };
    }, [activeAyahsList, activeAyahNumber, currentPage]);

    // Aktif Değerlendirilen Kriter Puanları (Âyet Modunda seçili âyetin, Sayfa Modunda genel sayfanın)
    const currentCriteriaScores: Record<string, number> = useMemo(() => {
        if (evaluationMode === 'ayah') {
            return ayahScores[activeAyahNumber]?.criteriaScores || {};
        }
        return pageCriteriaScores;
    }, [evaluationMode, ayahScores, activeAyahNumber, pageCriteriaScores]);

    // Aktif Âyetin Bireysel Puanı (0 - 100)
    const activeAyahScore = useMemo(() => {
        return calculateAyahScore(currentCriteriaScores);
    }, [currentCriteriaScores]);

    const activeAyahGradeBadge = useMemo(() => {
        return getTilavetGradeBadge(activeAyahScore);
    }, [activeAyahScore]);

    // Genel Sayfa İstatistikleri ve Tüm Âyetlerin Aritmetik Ortalaması
    const overallStats = useMemo(() => {
        if (evaluationMode === 'ayah') {
            return calculateOverallAyahAverage(ayahScores);
        }
        const pageScore = calculateRubricScore(pageCriteriaScores);
        return {
            average: pageScore,
            evaluatedCount: Object.keys(pageCriteriaScores).length > 0 ? 1 : 0,
            totalAssigned: 1
        };
    }, [evaluationMode, ayahScores, pageCriteriaScores]);

    // Genel Sayfa Puanı (Aritmetik Ortalama) ve Rozeti
    const currentScore = overallStats.average;
    const gradeBadge = useMemo(() => {
        return getTilavetGradeBadge(currentScore);
    }, [currentScore]);

    // Tek Kriter Güncelleme (0 - 10 Puan)
    const handleSetCriterion = (criterionId: string, points: number) => {
        const clamped = Math.max(0, Math.min(10, Math.round(points)));

        if (evaluationMode === 'ayah') {
            setAyahScores(prev => {
                const existingAyah = prev[activeAyahNumber] || {
                    ayahNumber: activeAyahNumber,
                    ayahText: currentAyah.arabic,
                    score: 0,
                    criteriaScores: {}
                };
                const updatedCriteria = {
                    ...(existingAyah.criteriaScores || {}),
                    [criterionId]: clamped
                };
                const newAyahScore = calculateAyahScore(updatedCriteria);
                return {
                    ...prev,
                    [activeAyahNumber]: {
                        ...existingAyah,
                        ayahNumber: activeAyahNumber,
                        ayahText: currentAyah.arabic,
                        score: newAyahScore,
                        criteriaScores: updatedCriteria
                    }
                };
            });
        } else {
            setPageCriteriaScores(prev => ({
                ...prev,
                [criterionId]: clamped
            }));
        }

        if (clamped >= 8) playChime('correct');
        else if (clamped === 0) playChime('wrong');
    };

    // Kriter Puanını +/- ile Artır / Azalt
    const handleAdjustCriterion = (criterionId: string, delta: number) => {
        const current = currentCriteriaScores[criterionId] ?? 0;
        const newScore = Math.max(0, Math.min(10, current + delta));
        handleSetCriterion(criterionId, newScore);
    };

    // Aktif Âyeti Tam Yap (100 Puan) Sihirli Butonu
    const handleSetCurrentAyahFull = () => {
        const fullScores: Record<string, number> = {};
        TILAVET_RUBRIC_CRITERIA.forEach(c => {
            fullScores[c.id] = 10;
        });

        if (evaluationMode === 'ayah') {
            setAyahScores(prev => ({
                ...prev,
                [activeAyahNumber]: {
                    ayahNumber: activeAyahNumber,
                    ayahText: currentAyah.arabic,
                    score: 100,
                    criteriaScores: fullScores
                }
            }));
            playChime('save');
            toast({
                title: `${activeAyahNumber}. Âyet Tamamlandı ✨`,
                description: "Bu âyetin 10 kriterinin tamamı 10 puan (100 Puan) yapıldı."
            });
        } else {
            setPageCriteriaScores(fullScores);
            playChime('save');
            toast({
                title: "Tüm Kriterler Tamamlandı ✨",
                description: "10 kriterin tamamı 10 puan (100 Puan) olarak işaretlendi."
            });
        }
    };

    // Sayfadaki TÜM Âyetleri Tam Yap (100 Puan) Sihirli Butonu
    const handleSetAllAyahsFull = () => {
        const fullScores: Record<string, number> = {};
        TILAVET_RUBRIC_CRITERIA.forEach(c => {
            fullScores[c.id] = 10;
        });

        if (evaluationMode === 'ayah') {
            const allFull: Record<number, AyahScoreRecord> = {};
            activeAyahsList.forEach(ay => {
                allFull[ay.number] = {
                    ayahNumber: ay.number,
                    ayahText: ay.arabic,
                    score: 100,
                    criteriaScores: { ...fullScores }
                };
            });
            setAyahScores(allFull);
            playChime('save');
            toast({
                title: "Tüm Âyetler Tamamlandı 🌟",
                description: `${activeAyahsList.length} âyetin tamamı 100 puan yapıldı (Sayfa Ortalaması: 100).`
            });
        } else {
            setPageCriteriaScores(fullScores);
            playChime('save');
            toast({
                title: "Tüm Kriterler Tamamlandı ✨",
                description: "10 kriterin tamamı 10 puan (100 Puan) olarak işaretlendi."
            });
        }
    };

    // Âyet Navigasyonu (Önceki / Sıradaki)
    const handlePrevAyah = () => {
        setActiveAyahNumber(prev => Math.max(1, prev - 1));
    };

    const handleNextAyah = () => {
        setActiveAyahNumber(prev => Math.min(activeAyahsList.length, prev + 1));
    };

    // Dinamik Âyet Ekle / Çıkar
    const handleAddAyah = () => {
        const newCount = activeAyahsList.length + 1;
        setCustomAyahCount(newCount);
        setActiveAyahNumber(newCount);
        toast({
            title: "Yeni Âyet Eklendi",
            description: `${newCount}. Âyet listeye eklendi.`
        });
    };

    const handleRemoveAyah = () => {
        if (activeAyahsList.length <= 1) return;
        const newCount = activeAyahsList.length - 1;
        setCustomAyahCount(newCount);
        if (activeAyahNumber > newCount) {
            setActiveAyahNumber(newCount);
        }
        setAyahScores(prev => {
            const copy = { ...prev };
            delete copy[activeAyahsList.length];
            return copy;
        });
    };

    // Hızlı Not Etiketi Ekle
    const handleAddQuickTag = (tag: string) => {
        setTeacherNotes(prev => {
            if (prev.includes(tag)) return prev;
            return prev ? `${prev} • ${tag}` : tag;
        });
    };

    // Değerlendirmeyi Kaydet
    const handleSaveProgress = async (advanceNextStudent = false) => {
        if (!student) {
            toast({
                title: "Öğrenci Seçilmedi",
                description: "Puan kaydetmek için üstteki ekrandan bir sınıf ve şube seçin. Sayfa görselini şimdi yükleyip Firebase'e kaydedebilirsiniz.",
                variant: "destructive"
            });
            return;
        }
        setIsSaving(true);

        const status = currentScore >= 70 ? 'completed' : (currentScore >= 40 ? 'in_progress' : 'needs_practice');

        try {
            const res = await saveStudentBookReadingProgress({
                studentUid: student.uid,
                studentName: student.displayName || 'İsimsiz Öğrenci',
                studentNumber: student.studentNumber,
                classId,
                className,
                branch,
                readingId: currentPage.id,
                grade: currentPage.grade,
                pageNumber: currentPage.pageNumber,
                status,
                score: currentScore, // Genel Sayfa Ortalaması!
                criteriaScores: currentCriteriaScores,
                ayahScores,
                evaluationMode,
                evaluatedAyahCount: overallStats.evaluatedCount,
                totalAyahCount: activeAyahsList.length,
                teacherNotes
            });

            if (res.success) {
                playChime('save');
                toast({
                    title: "Tilavet Değerlendirmesi Kaydedildi ✔",
                    description: `${student.displayName} - ${currentPage.title} (Ortalama: %${currentScore} - ${gradeBadge.label})`,
                    className: "bg-emerald-600 text-white"
                });

                onProgressSaved?.();

                if (advanceNextStudent && currentStudentIndex < allStudents.length - 1) {
                    onSelectStudent(allStudents[currentStudentIndex + 1]);
                }
            } else {
                toast({
                    title: "Kayıt Hatası",
                    description: res.error || "Değerlendirme kaydedilemedi.",
                    variant: "destructive"
                });
            }
        } catch (err) {
            console.error("Save error:", err);
            toast({
                title: "Hata",
                description: "Bir sorun oluştu.",
                variant: "destructive"
            });
        } finally {
            setIsSaving(false);
        }
    };

    // Öğrenci Navigasyonu
    const currentStudentIndex = useMemo(() => {
        if (!student) return 0;
        return allStudents.findIndex(s => s.uid === student.uid);
    }, [allStudents, student]);

    const handlePrevStudent = () => {
        if (currentStudentIndex > 0) {
            onSelectStudent(allStudents[currentStudentIndex - 1]);
        }
    };

    const handleNextStudent = () => {
        if (currentStudentIndex < allStudents.length - 1) {
            onSelectStudent(allStudents[currentStudentIndex + 1]);
        }
    };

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

    // Klavye Kısayolları (Ok tuşları ile cetvel veya öğrenci değiştirme)
    useEffect(() => {
        if (!isOpen) return;

        const handleKeyDown = (e: KeyboardEvent) => {
            if (e.key === 'Escape' && isImageFullscreen) {
                e.preventDefault();
                e.stopPropagation();
                setIsImageFullscreen(false);
                return;
            }
            if (e.key === 'Escape' && isStudentPickerOpen) {
                e.stopPropagation();
                setIsStudentPickerOpen(false);
                return;
            }
            if (document.activeElement?.tagName === 'INPUT' || document.activeElement?.tagName === 'TEXTAREA') {
                return;
            }

            if (e.key === 'ArrowUp' && showRuler) {
                e.preventDefault();
                setRulerTopPercent(prev => Math.max(5, prev - 4));
            } else if (e.key === 'ArrowDown' && showRuler) {
                e.preventDefault();
                setRulerTopPercent(prev => Math.min(95, prev + 4));
            } else if (e.key === 'ArrowLeft' && e.altKey) {
                e.preventDefault();
                handlePrevStudent();
            } else if (e.key === 'ArrowRight' && e.altKey) {
                e.preventDefault();
                handleNextStudent();
            }
        };

        window.addEventListener('keydown', handleKeyDown, true);
        return () => window.removeEventListener('keydown', handleKeyDown, true);
    }, [isOpen, showRuler, isStudentPickerOpen, isImageFullscreen, currentStudentIndex, allStudents]);

    return (
        <Dialog
            open={isOpen}
            onOpenChange={(open) => {
                if (!open) {
                    if (isImageFullscreen) {
                        setIsImageFullscreen(false);
                        return;
                    }
                    onClose();
                }
            }}
        >
            <DialogContent
                ref={modalRef}
                className={cn(
                    "p-0 gap-0 overflow-hidden flex flex-col shadow-2xl transition-all duration-300 select-none [&>button:last-child]:hidden",
                    isLightUI ? "bg-[#f8fafc] text-slate-900" : "bg-[#0a0f1d] text-slate-100",
                    isFullscreen
                        ? "fixed inset-0 w-screen h-screen max-w-none max-h-none rounded-none border-none z-[100]"
                        : cn("w-[98vw] max-w-[1720px] h-[96vh] max-h-[96vh] rounded-[2rem] border", isLightUI ? "border-slate-200" : "border-white/15")
                )}
            >
                <DialogHeader className="sr-only">
                    <DialogTitle>MEB Kur&apos;an Ders Kitabı Okuma &amp; Tilavet Değerlendirmesi{student ? ` - ${student.displayName}` : ' (Önizleme Modu)'}</DialogTitle>
                    <DialogDescription>
                        Ders kitabı okuma sayfası ve 10 kriterli tecvid/tilavet canlı değerlendirme rubriği
                    </DialogDescription>
                </DialogHeader>

                {/* ════════════════════════════════════════════════════════════ */}
                {/* 1. ÜST HEADER & AKILLI TAHTA ÖĞRENCİ SPOTLIGHT ÇUBUĞU        */}
                {/* ════════════════════════════════════════════════════════════ */}
                <div className={cn(
                    "relative z-20 shrink-0 backdrop-blur-2xl",
                    isLightUI ? "bg-white/95 shadow-xs" : "bg-white/6"
                )}>
                    <div className={cn(
                        "px-3 sm:px-5 py-2 border-b flex items-center justify-between gap-2 flex-wrap",
                        isLightUI ? "border-slate-200/80" : "border-white/10"
                    )}>
                        {/* SOL: Sınıf & Sayfa Seçici */}
                        <div className="flex items-center gap-2 flex-wrap min-w-0">
                        {/* Sınıf Seçimi */}
                        <div className={cn("flex items-center p-0.5 rounded-xl border", isLightUI ? "bg-slate-100 border-slate-200" : "bg-white/8 border-white/12")}>
                            {[5, 6, 7, 8].map(g => (
                                <button
                                    key={g}
                                    type="button"
                                    onClick={() => {
                                        setSelectedGrade(g);
                                        const firstPage = pagesList.filter(p => p.grade === g)[0];
                                        if (firstPage) setSelectedPageId(firstPage.id);
                                    }}
                                    className={cn(
                                        "px-2.5 py-1 rounded-lg text-xs font-black transition-all",
                                        selectedGrade === g
                                            ? "bg-gradient-to-r from-emerald-500 to-teal-500 text-slate-950 shadow-sm"
                                            : isLightUI ? "text-slate-600 hover:text-slate-900" : "text-slate-400 hover:text-white"
                                    )}
                                >
                                    {g}. Sınıf
                                </button>
                            ))}
                        </div>

                        {/* Sayfa Seçici Dropdown */}
                        <Select
                            value={selectedPageId}
                            onValueChange={(val) => setSelectedPageId(val)}
                        >
                            <SelectTrigger className={cn(
                                "text-xs font-bold h-9 rounded-xl w-[200px] sm:w-[260px] truncate border",
                                isLightUI ? "bg-slate-100 border-slate-200 text-slate-900" : "bg-white/8 border-white/15 text-white"
                            )}>
                                <SelectValue placeholder="Sayfa Seçin" />
                            </SelectTrigger>
                            <SelectContent className={cn(
                                "max-h-80 overflow-y-auto rounded-2xl",
                                isLightUI ? "bg-white border-slate-200 text-slate-900 shadow-xl" : "bg-[#0d1424] border-white/15 text-white"
                            )}>
                                {availablePagesForGrade.map(p => (
                                    <SelectItem key={p.id} value={p.id} className="text-xs font-semibold py-2">
                                        <div className="flex flex-col">
                                            <span className="font-bold">{p.pageNumber}. Sayfa: {p.title}</span>
                                            <span className={cn("text-[10px]", isLightUI ? "text-slate-500" : "text-slate-400")}>{p.surahInfo}</span>
                                        </div>
                                    </SelectItem>
                                ))}
                            </SelectContent>
                        </Select>
                    </div>

                    {/* SAĞ: Araçlar & Kapat */}
                    <div className="flex items-center gap-1.5 sm:gap-2">
                        {/* Yerleşim Oranı Seçici (Kitap Odaklı / Dengeli / Rubrik Odaklı) */}
                        <div className={cn("hidden lg:flex items-center p-0.5 rounded-xl border", isLightUI ? "bg-slate-100 border-slate-200" : "bg-white/8 border-white/10")} title="Ekran bölünme oranını değiştir">
                            <Columns2 className={cn("w-3.5 h-3.5 mx-1.5 shrink-0", isLightUI ? "text-slate-500" : "text-slate-400")} />
                            {([
                                { id: 'book', label: 'Kitap' },
                                { id: 'balanced', label: 'Dengeli' },
                                { id: 'rubric', label: 'Rubrik' }
                            ] as const).map((opt) => (
                                <button
                                    key={opt.id}
                                    type="button"
                                    onClick={() => setPanelLayout(opt.id)}
                                    className={cn(
                                        "px-2 py-1 rounded-lg text-[10px] font-bold transition-all cursor-pointer",
                                        panelLayout === opt.id
                                            ? "bg-violet-600 text-white font-black shadow-xs"
                                            : isLightUI ? "text-slate-600 hover:text-slate-900" : "text-slate-400 hover:text-white"
                                    )}
                                >
                                    {opt.label}
                                </button>
                            ))}
                        </div>

                        {/* Satır Kılavuz Cetveli Aç/Kapat */}
                        <Button
                            variant="ghost"
                            size="icon"
                            onClick={() => setShowRuler(prev => !prev)}
                            className={cn(
                                "h-8 w-8 rounded-xl border transition-all",
                                showRuler
                                    ? "bg-amber-500/20 text-amber-600 dark:text-amber-300 border-amber-500/40"
                                    : isLightUI ? "bg-slate-100 hover:bg-slate-200 text-slate-600 border-slate-200" : "bg-white/5 text-slate-400 border-white/10"
                            )}
                            title="Satır Takip Cetveli (Yukarı/Aşağı Ok tuşlarıyla kaydırın)"
                        >
                            <AlignJustify className="w-3.5 h-3.5" />
                        </Button>

                        {/* Kağıt / Aydınlık / Karanlık Tema Modu */}
                        <div className={cn("hidden sm:flex items-center p-0.5 rounded-xl border", isLightUI ? "bg-slate-100 border-slate-200" : "bg-white/8 border-white/10")}>
                            <button
                                type="button"
                                onClick={() => setThemeMode('paper')}
                                className={cn(
                                    "px-2 py-1 rounded-lg text-[10px] font-bold transition-all",
                                    themeMode === 'paper' ? "bg-amber-200 text-amber-950 font-black shadow-sm" : isLightUI ? "text-slate-600 hover:text-slate-900" : "text-slate-400 hover:text-white"
                                )}
                                title="Kitap Kağıdı Görünümü (Klasik Sarı/Parchment)"
                            >
                                Kağıt
                            </button>
                            <button
                                type="button"
                                onClick={() => setThemeMode('light')}
                                className={cn(
                                    "px-2 py-1 rounded-lg text-[10px] font-bold transition-all",
                                    themeMode === 'light' ? isLightUI ? "bg-white text-slate-900 font-black shadow-xs border border-slate-200/80" : "bg-white text-slate-900 font-black shadow-sm" : isLightUI ? "text-slate-600 hover:text-slate-900" : "text-slate-400 hover:text-white"
                                )}
                                title="Beyaz Zemin"
                            >
                                Aydınlık
                            </button>
                            <button
                                type="button"
                                onClick={() => setThemeMode('dark')}
                                className={cn(
                                    "px-2 py-1 rounded-lg text-[10px] font-bold transition-all",
                                    themeMode === 'dark' ? "bg-indigo-900 text-cyan-300 font-black shadow-sm" : isLightUI ? "text-slate-600 hover:text-slate-900" : "text-slate-400 hover:text-white"
                                )}
                                title="Gece / Koyu Mod"
                            >
                                Koyu
                            </button>
                        </div>

                        {/* Tam Ekran */}
                        <Button
                            variant="ghost"
                            size="icon"
                            onClick={toggleFullscreen}
                            className={cn(
                                "h-8 w-8 rounded-xl border",
                                isLightUI ? "bg-slate-100 hover:bg-slate-200 text-slate-600 border-slate-200" : "bg-white/5 text-slate-400 hover:text-white border-white/10"
                            )}
                            title="Tam Ekran"
                        >
                            {isFullscreen ? <Minimize2 className="w-3.5 h-3.5" /> : <Maximize2 className="w-3.5 h-3.5" />}
                        </Button>

                        {/* Kapat */}
                        <Button
                            variant="ghost"
                            size="icon"
                            onClick={onClose}
                            className={cn(
                                "h-8 w-8 rounded-xl border",
                                isLightUI
                                    ? "bg-slate-100 hover:bg-rose-100 hover:text-rose-600 border-slate-200 text-slate-600"
                                    : "bg-white/5 hover:bg-rose-500/20 hover:text-rose-300 border-white/10"
                            )}
                            title="Kapat [ESC]"
                        >
                            <X className="w-4 h-4" />
                        </Button>
                    </div>
                    </div>

                    {/* 2. AKILLI TAHTA ÖĞRENCİ SPOTLIGHT & HIZLI DEĞİŞTİRME ÇUBUĞU */}
                    {student ? (
                        <SmartboardStudentBar
                            student={student}
                            allStudents={allStudents}
                            currentStudentIndex={currentStudentIndex}
                            onPrevStudent={handlePrevStudent}
                            onNextStudent={handleNextStudent}
                            onOpenPicker={() => setIsStudentPickerOpen(true)}
                            onPickRandom={handlePickRandomStudent}
                            isLight={isLightUI}
                            subtitle={`${currentPage.grade}. Sınıf · ${currentPage.pageNumber}. Sayfa: ${currentPage.title}`}
                        />
                    ) : (
                        <div className={cn(
                            "px-4 py-2 border-b flex items-center justify-between flex-wrap gap-2 text-xs font-semibold",
                            isLightUI
                                ? "bg-amber-50/90 border-amber-200 text-amber-900"
                                : "bg-amber-500/10 border-amber-500/20 text-amber-200"
                        )}>
                            <div className="flex items-center gap-2">
                                <Badge className="bg-amber-500 text-slate-950 font-black text-[10px]">
                                    Önizleme &amp; Görsel Modu
                                </Badge>
                                <span>
                                    Henüz sınıf/öğrenci seçilmedi — sayfaları inceleyip doğrudan görsel yükleyebilirsiniz. Puan kaydetmek için ana ekrandan sınıf ve şube seçin.
                                </span>
                            </div>
                        </div>
                    )}
                </div>

                {/* ════════════════════════════════════════════════════════════ */}
                {/* 2. ANA BÖLÜNMÜŞ ÇALIŞMA ALANI                                */}
                {/* ════════════════════════════════════════════════════════════ */}
                <div className="relative z-10 flex-1 flex flex-col lg:flex-row min-h-0 overflow-hidden">

                    {/* ──────────────────────────────────────────────────────── */}
                    {/* SOL TARAF: KİTAP OKUMA SAYFASI TUVALİ                    */}
                    {/* ──────────────────────────────────────────────────────── */}
                    <div
                        onPaste={(e) => {
                            if (displayMode !== 'image' || isUploadingPageImage) return;
                            const pasted = extractImageFromClipboard(e.clipboardData);
                            if (pasted) {
                                e.preventDefault();
                                handleUploadAndSavePageImage(pasted);
                            }
                        }}
                        className={cn(
                            "flex-1 min-h-0 flex flex-col relative overflow-hidden border-b lg:border-b-0 lg:border-r",
                            isLightUI ? "border-slate-200 bg-slate-100/60" : "border-white/10 bg-[#080d19]"
                        )}
                    >
                        <input
                            ref={pageImageInputRef}
                            type="file"
                            accept="image/png,image/jpeg,image/webp,image/gif,application/pdf,.pdf"
                            className="hidden"
                            onChange={(e) => {
                                const file = e.target.files?.[0];
                                if (file) handleUploadAndSavePageImage(file);
                            }}
                        />
                        
                        {/* Sayfa Üst Bilgi Barı & Görünüm Seçici */}
                        <div className={cn(
                            "px-4 py-2 border-b flex items-center justify-between flex-wrap gap-2 text-xs",
                            isLightUI ? "border-slate-200 bg-white/90 shadow-xs" : "border-white/8 bg-black/20"
                        )}>
                            <div className="flex items-center gap-2 min-w-0">
                                {(() => {
                                    const currentIdx = availablePagesForGrade.findIndex(p => p.id === currentPage.id);
                                    const prevPage = currentIdx > 0 ? availablePagesForGrade[currentIdx - 1] : null;
                                    const nextPage = currentIdx >= 0 && currentIdx < availablePagesForGrade.length - 1 ? availablePagesForGrade[currentIdx + 1] : null;
                                    return (
                                        <div className={cn("flex items-center gap-0.5 p-0.5 rounded-xl border shrink-0", isLightUI ? "bg-slate-100 border-slate-200" : "bg-white/5 border-white/10")}>
                                            <button
                                                type="button"
                                                disabled={!prevPage}
                                                onClick={() => prevPage && setSelectedPageId(prevPage.id)}
                                                className={cn("p-1 rounded-lg cursor-pointer disabled:opacity-30", isLightUI ? "hover:bg-white text-slate-700" : "hover:bg-white/10 text-slate-300")}
                                                title={prevPage ? `Önceki Sayfa: ${prevPage.pageNumber}` : 'İlk Sayfa'}
                                            >
                                                <ChevronLeft className="w-3.5 h-3.5" />
                                            </button>
                                            <button
                                                type="button"
                                                disabled={!nextPage}
                                                onClick={() => nextPage && setSelectedPageId(nextPage.id)}
                                                className={cn("p-1 rounded-lg cursor-pointer disabled:opacity-30", isLightUI ? "hover:bg-white text-slate-700" : "hover:bg-white/10 text-slate-300")}
                                                title={nextPage ? `Sonraki Sayfa: ${nextPage.pageNumber}` : 'Son Sayfa'}
                                            >
                                                <ChevronRight className="w-3.5 h-3.5" />
                                            </button>
                                        </div>
                                    );
                                })()}
                                <Badge className={cn(
                                    "text-[10px] font-black shrink-0",
                                    isLightUI ? "bg-emerald-100 text-emerald-800 border-emerald-300" : "bg-emerald-500/20 text-emerald-300 border-emerald-500/30"
                                )}>
                                    {currentPage.grade}. Sınıf Kitabı
                                </Badge>
                                <span className={cn("font-bold truncate", isLightUI ? "text-slate-900" : "text-white")}>{currentPage.pageNumber}. Sayfa: {currentPage.title}</span>
                                <span className={cn("hidden xl:inline truncate", isLightUI ? "text-slate-500" : "text-slate-400")}>({currentPage.surahInfo})</span>
                            </div>

                            <div className="flex items-center gap-2">
                                {/* Görünüm Formatı: Kitap Görseli vs Kristal Hat Vektörel Metin */}
                                <div className={cn("flex items-center gap-0.5 p-0.5 rounded-xl border", isLightUI ? "bg-slate-100 border-slate-200" : "bg-white/5 border-white/10")}>
                                    <button
                                        type="button"
                                        onClick={() => setDisplayMode('image')}
                                        className={cn(
                                            "px-2.5 py-1 rounded-lg text-[10px] font-bold transition-all flex items-center gap-1 cursor-pointer",
                                            displayMode === 'image'
                                                ? "bg-violet-600 text-white shadow-sm"
                                                : isLightUI ? "text-slate-600 hover:text-slate-900" : "text-slate-400 hover:text-white"
                                        )}
                                        title="Kitap Sayfa Fotoğrafı Görünümü"
                                    >
                                        <span>🖼️ Kitap Görseli</span>
                                    </button>
                                    <button
                                        type="button"
                                        onClick={() => setDisplayMode('vector')}
                                        className={cn(
                                            "px-2.5 py-1 rounded-lg text-[10px] font-bold transition-all flex items-center gap-1 cursor-pointer",
                                            displayMode === 'vector'
                                                ? "bg-emerald-600 text-white shadow-sm"
                                                : isLightUI ? "text-slate-600 hover:text-slate-900" : "text-slate-400 hover:text-white"
                                        )}
                                        title="Akıllı Tahtada Sıfır Bozulma: Vektörel Dijital Hat Metni"
                                    >
                                        <span>📜 Kristal Hat (Bozulmaz)</span>
                                    </button>
                                </div>

                                {/* Görünüme Göre Büyütme / Punto Kontrolleri */}
                                {displayMode === 'image' ? (
                                    <div className="flex items-center gap-1.5 flex-wrap">
                                        <Button
                                            type="button"
                                            size="sm"
                                            disabled={isUploadingPageImage}
                                            onClick={() => pageImageInputRef.current?.click()}
                                            className={cn(
                                                "h-7 px-2.5 rounded-xl font-bold text-[10px] flex items-center gap-1 cursor-pointer transition-all shadow-xs",
                                                isFirebaseStorageUrl(imgSrc)
                                                    ? "bg-emerald-600 hover:bg-emerald-500 text-white"
                                                    : "bg-violet-600 hover:bg-violet-500 text-white"
                                            )}
                                            title="Bu sayfa için bilgisayardan veya panodan (Ctrl+V) görsel yükleyip Firebase'e kaydet"
                                        >
                                            {isUploadingPageImage ? (
                                                <Loader2 className="w-3 h-3 animate-spin" />
                                            ) : (
                                                <UploadCloud className="w-3 h-3" />
                                            )}
                                            <span>{isUploadingPageImage ? 'Kaydediliyor...' : imgLoadFailed ? 'Görsel Yükle' : 'Görseli Değiştir'}</span>
                                        </Button>
                                        <div className={cn("flex items-center gap-1 px-2 py-0.5 rounded-xl border", isLightUI ? "bg-slate-100 border-slate-200 text-slate-700" : "bg-white/5 border-white/10")}>
                                        <button
                                            type="button"
                                            onClick={() => setZoomLevel(prev => Math.max(0.7, prev - 0.15))}
                                            className={cn("p-1 cursor-pointer", isLightUI ? "hover:text-slate-900 text-slate-500" : "hover:text-white text-slate-400")}
                                            title="Uzaklaştır"
                                        >
                                            <ZoomOut className="w-3.5 h-3.5" />
                                        </button>
                                        <span className={cn("text-[10px] font-mono font-bold w-9 text-center", isLightUI ? "text-indigo-600 font-bold" : "text-indigo-300 font-bold")}>
                                            %{Math.round(zoomLevel * 100)}
                                        </span>
                                        <button
                                            type="button"
                                            onClick={() => setZoomLevel(prev => Math.min(2.5, prev + 0.15))}
                                            className={cn("p-1 cursor-pointer", isLightUI ? "hover:text-slate-900 text-slate-500" : "hover:text-white text-slate-400")}
                                            title="Yakınlaştır"
                                        >
                                            <ZoomIn className="w-3.5 h-3.5" />
                                        </button>
                                        <button
                                            type="button"
                                            onClick={() => setZoomLevel(1.0)}
                                            className={cn("p-1 text-[10px] cursor-pointer", isLightUI ? "hover:text-slate-900 text-slate-400" : "hover:text-white text-slate-500 hover:text-slate-300")}
                                            title="Sıfırla"
                                        >
                                            <RotateCcw className="w-3 h-3" />
                                        </button>
                                        </div>
                                        {!imgLoadFailed && (
                                            <Button
                                                type="button"
                                                size="sm"
                                                onClick={() => setIsImageFullscreen(true)}
                                                className="h-7 px-2.5 rounded-xl font-bold text-[10px] bg-indigo-600 hover:bg-indigo-500 text-white flex items-center gap-1 cursor-pointer shadow-xs"
                                                title="Sayfa görselini tam ekranda büyüt (veya görsele çift tıklayın)"
                                            >
                                                <Maximize2 className="w-3 h-3" />
                                                <span>Görseli Tam Ekran Yap</span>
                                            </Button>
                                        )}
                                    </div>
                                ) : (
                                    <div className={cn("flex items-center gap-1 px-2 py-0.5 rounded-xl border", isLightUI ? "bg-slate-100 border-slate-200 text-slate-700" : "bg-white/5 border-white/10")}>
                                        <button
                                            type="button"
                                            onClick={() => setVectorFontSize(prev => Math.max(22, prev - 4))}
                                            className={cn("px-1.5 py-0.5 font-bold text-[11px] cursor-pointer", isLightUI ? "hover:text-slate-900 text-slate-500" : "hover:text-white text-slate-400")}
                                            title="Yazıyı Küçült"
                                        >
                                            A-
                                        </button>
                                        <span className={cn("text-[10px] font-mono font-bold w-8 text-center", isLightUI ? "text-emerald-700 font-bold" : "text-emerald-300 font-bold")}>
                                            {vectorFontSize}px
                                        </span>
                                        <button
                                            type="button"
                                            onClick={() => setVectorFontSize(prev => Math.min(64, prev + 4))}
                                            className={cn("px-1.5 py-0.5 font-bold text-[11px] cursor-pointer", isLightUI ? "hover:text-slate-900 text-slate-500" : "hover:text-white text-slate-400")}
                                            title="Yazıyı Büyüt"
                                        >
                                            A+
                                        </button>
                                    </div>
                                )}
                            </div>
                        </div>

                        {/* GÖRÜNTÜLEME ALANI (GÖRSEL VEYA VEKTÖREL METİN) */}
                        <div className={cn(
                            "flex-1 min-h-0 overflow-auto p-4 sm:p-6 flex items-center justify-center relative transition-colors duration-300",
                            themeMode === 'paper' ? "bg-[#f9f5ea]" :
                            themeMode === 'light' ? "bg-white" : "bg-[#090e1a]"
                        )}>
                            {/* Satır Takip Cetveli (Reader Line Guide) */}
                            {showRuler && (
                                <div
                                    className="absolute left-0 right-0 z-30 pointer-events-none transition-all duration-150"
                                    style={{ top: `${rulerTopPercent}%` }}
                                >
                                    <div className="h-14 sm:h-16 w-full bg-amber-400/25 border-y-2 border-amber-500 shadow-[0_0_25px_rgba(245,158,11,0.3)] backdrop-blur-[0.5px]" />
                                    <div className="absolute right-3 -top-6 bg-amber-500 text-slate-950 font-black text-[9px] px-2 py-0.5 rounded-full shadow-md uppercase tracking-wider">
                                        Satır Kılavuzu (Ok Tuşları: ↑ / ↓)
                                    </div>
                                </div>
                            )}

                            {/* 1. SEÇENEK: KRİSTAL NETLİKTE VEKTÖREL HAT METNİ */}
                            {displayMode === 'vector' ? (
                                <div className="w-full max-w-4xl py-6 px-4 sm:px-8 flex flex-col items-center justify-center text-center select-none">
                                    <div className="mb-4 text-center">
                                        <Badge className="bg-emerald-600/20 text-emerald-700 dark:text-emerald-300 border-emerald-500/30 text-xs px-3 py-1 font-bold mb-2">
                                            {currentPage.surahInfo}
                                        </Badge>
                                        <h3 className={cn(
                                            "text-lg sm:text-xl font-black",
                                            themeMode === 'paper' ? "text-slate-800" :
                                            themeMode === 'light' ? "text-slate-900" : "text-white"
                                        )}>
                                            {currentPage.title}
                                        </h3>
                                    </div>

                                    {/* Kristal Vektör Arapça Metin (Sonsuz Netlik, Akıllı Tahtada Asla Bozulmaz) */}
                                    {activeAyahsList.length > 0 ? (
                                        <div className="w-full space-y-3">
                                            {activeAyahsList.map((ay) => {
                                                const isSelected = evaluationMode === 'ayah' && activeAyahNumber === ay.number;
                                                const ayScoreRec = ayahScores[ay.number];
                                                const ayScore = ayScoreRec ? ayScoreRec.score : null;

                                                return (
                                                    <div
                                                        key={ay.number}
                                                        onClick={() => {
                                                            if (evaluationMode === 'ayah') {
                                                                setActiveAyahNumber(ay.number);
                                                            }
                                                        }}
                                                        className={cn(
                                                            "p-4 sm:p-5 rounded-3xl border-2 transition-all cursor-pointer relative text-right",
                                                            isSelected
                                                                ? "border-amber-400 bg-amber-500/15 shadow-[0_0_30px_rgba(245,158,11,0.25)] ring-2 ring-amber-400/40 scale-[1.01]"
                                                                : themeMode === 'paper'
                                                                    ? "bg-amber-100/50 border-amber-300/50 hover:bg-amber-100 hover:border-amber-400"
                                                                    : themeMode === 'light'
                                                                        ? "bg-slate-50 border-slate-200 hover:bg-slate-100 hover:border-slate-300"
                                                                        : "bg-black/30 border-white/10 hover:bg-white/5 hover:border-white/20"
                                                        )}
                                                    >
                                                        <div className="flex items-center justify-between gap-3 mb-2 flex-row-reverse">
                                                            <div className="flex items-center gap-2 flex-row-reverse">
                                                                <span className={cn(
                                                                    "w-7 h-7 rounded-xl font-black text-xs flex items-center justify-center border",
                                                                    isSelected
                                                                        ? "bg-amber-400 text-slate-950 border-amber-300 shadow-sm"
                                                                        : "bg-white/10 text-slate-400 border-white/15"
                                                                )}>
                                                                    {ay.number}
                                                                </span>
                                                                <span className="text-xs font-bold text-slate-400">
                                                                    {ay.surahName || currentPage.title} • {ay.number}. Âyet
                                                                </span>
                                                            </div>

                                                            {/* Âyet Puanı Rozeti */}
                                                            <div>
                                                                {ayScore !== null ? (
                                                                    <Badge className={cn(
                                                                        "font-mono font-bold text-xs px-2.5 py-0.5",
                                                                        ayScore >= 90 ? "bg-emerald-500/20 text-emerald-300 border-emerald-500/40" :
                                                                        ayScore >= 70 ? "bg-teal-500/20 text-teal-300 border-teal-500/40" :
                                                                        ayScore >= 50 ? "bg-amber-500/20 text-amber-300 border-amber-500/40" :
                                                                        "bg-rose-500/20 text-rose-300 border-rose-500/40"
                                                                    )}>
                                                                        {ayScore} Puan
                                                                    </Badge>
                                                                ) : (
                                                                    <span className="text-[11px] text-slate-400">Puanlanmadı</span>
                                                                )}
                                                            </div>
                                                        </div>

                                                        {/* Âyet Metni */}
                                                        <div
                                                            dir="rtl"
                                                            style={{ fontSize: `${vectorFontSize}px` }}
                                                            className={cn(
                                                                "font-serif leading-[2.5] font-medium transition-colors text-right",
                                                                themeMode === 'paper' ? "text-[#1a2e1c]" :
                                                                themeMode === 'light' ? "text-slate-900" :
                                                                isSelected ? "text-amber-200" : "text-emerald-300"
                                                            )}
                                                        >
                                                            {ay.arabic}
                                                        </div>

                                                        {ay.turkish && (
                                                            <p className={cn(
                                                                "text-left text-xs mt-2 italic font-sans",
                                                                themeMode === 'paper' ? "text-slate-700" :
                                                                themeMode === 'light' ? "text-slate-600" : "text-slate-400"
                                                            )}>
                                                                {ay.turkish}
                                                            </p>
                                                        )}
                                                    </div>
                                                );
                                            })}
                                        </div>
                                    ) : (
                                        <div
                                            dir="rtl"
                                            style={{ fontSize: `${vectorFontSize}px` }}
                                            className={cn(
                                                "w-full font-serif leading-[2.6] text-center sm:text-right p-6 rounded-3xl border shadow-xl transition-all",
                                                themeMode === 'paper'
                                                    ? "bg-amber-100/60 border-amber-300/60 text-[#1a2e1c] shadow-amber-900/10"
                                                    : themeMode === 'light'
                                                        ? "bg-slate-50 border-slate-200 text-slate-900 shadow-slate-200"
                                                        : "bg-black/40 border-white/10 text-emerald-300 shadow-black/60"
                                            )}
                                        >
                                            {currentPage.arabicPreview}
                                        </div>
                                    )}

                                    <div className="mt-4 flex items-center gap-2 text-xs text-slate-500 dark:text-slate-400">
                                        <Sparkles className="w-3.5 h-3.5 text-emerald-500" />
                                        <span>Vektörel dijital font akıllı tahtada dev ekranda dahi sıfır piksellenme ile %100 keskin okunur.</span>
                                    </div>
                                </div>
                            ) : (
                                /* 2. SEÇENEK: KİTAP SAYFA GÖRSELİ */
                                <div 
                                    className="relative max-h-full max-w-full flex items-center justify-center transition-transform duration-200"
                                    style={{ transform: `scale(${zoomLevel})`, transformOrigin: 'top center' }}
                                >
                                    {!imgLoadFailed ? (
                                        <div
                                            className="relative group/img cursor-zoom-in"
                                            onDoubleClick={() => setIsImageFullscreen(true)}
                                            title="Tam ekranda açmak için çift tıklayın veya sağ üstteki butona basın"
                                        >
                                            <img
                                                src={imgSrc}
                                                alt={currentPage.title}
                                                onError={handleImageError}
                                                className={cn(
                                                    "h-auto max-h-[82vh] w-auto max-w-full object-contain rounded-xl shadow-2xl border-2 select-none transition-all",
                                                    themeMode === 'paper' ? "border-amber-900/10 shadow-amber-950/20" :
                                                    themeMode === 'light' ? "border-slate-200 shadow-slate-900/10" :
                                                    "border-white/10 shadow-black/80 invert-[0.92] hue-rotate-180 contrast-125"
                                                )}
                                            />
                                            <button
                                                type="button"
                                                onClick={(e) => {
                                                    e.stopPropagation();
                                                    setIsImageFullscreen(true);
                                                }}
                                                className="absolute top-3 right-3 px-2.5 py-1.5 rounded-xl bg-slate-950/75 hover:bg-slate-950 text-white text-[11px] font-bold flex items-center gap-1.5 shadow-lg backdrop-blur-md opacity-85 group-hover/img:opacity-100 transition-all cursor-pointer border border-white/20"
                                                title="Görseli Tam Ekran Aç"
                                            >
                                                <Maximize2 className="w-3.5 h-3.5" />
                                                <span>Tam Ekran</span>
                                            </button>
                                        </div>
                                    ) : null}

                                    {/* Resim Yüklenemezse veya Yoksa Gösterilen Doğrudan Firebase Yükleme Paneli */}
                                    {imgLoadFailed && (
                                        <div
                                            onDragOver={(e) => {
                                                e.preventDefault();
                                                setIsDraggingPageImage(true);
                                            }}
                                            onDragLeave={() => setIsDraggingPageImage(false)}
                                            onDrop={(e) => {
                                                e.preventDefault();
                                                setIsDraggingPageImage(false);
                                                const dropped = e.dataTransfer.files?.[0];
                                                if (dropped && !isUploadingPageImage) {
                                                    handleUploadAndSavePageImage(dropped);
                                                }
                                            }}
                                            className={cn(
                                                "w-[520px] max-w-full min-h-[460px] p-6 sm:p-8 rounded-3xl border-4 border-dashed flex flex-col items-center justify-center text-center shadow-xl transition-all",
                                                isDraggingPageImage
                                                    ? "border-emerald-500 bg-emerald-500/15 scale-[1.01]"
                                                    : themeMode === 'paper'
                                                        ? "bg-amber-50/90 border-amber-400/50 text-slate-800"
                                                        : themeMode === 'light'
                                                            ? "bg-slate-50 border-slate-300 text-slate-800"
                                                            : "bg-slate-900/90 border-violet-500/40 text-slate-100"
                                            )}
                                        >
                                            <div className="w-16 h-16 rounded-3xl bg-violet-500/15 border-2 border-violet-500/30 flex items-center justify-center text-violet-600 dark:text-violet-300 mb-4 shadow-inner">
                                                {isUploadingPageImage ? (
                                                    <Loader2 className="w-8 h-8 animate-spin" />
                                                ) : (
                                                    <UploadCloud className="w-8 h-8" />
                                                )}
                                            </div>
                                            <Badge className="mb-2 bg-emerald-600 text-white font-black text-xs px-3 py-1">
                                                {currentPage.grade}. Sınıf • Sayfa {currentPage.pageNumber}
                                            </Badge>
                                            <h3 className="text-xl font-black mb-1">{currentPage.title}</h3>
                                            <p className="text-xs text-slate-500 dark:text-slate-400 mb-5 font-semibold">{currentPage.surahInfo}</p>

                                            <div className="flex flex-wrap items-center justify-center gap-2.5 mb-5">
                                                <Button
                                                    type="button"
                                                    disabled={isUploadingPageImage}
                                                    onClick={() => pageImageInputRef.current?.click()}
                                                    className="bg-gradient-to-r from-violet-600 to-purple-600 hover:from-violet-500 hover:to-purple-500 text-white font-black text-xs rounded-xl shadow-lg cursor-pointer h-10 px-4"
                                                >
                                                    {isUploadingPageImage ? (
                                                        <Loader2 className="w-4 h-4 mr-1.5 animate-spin" />
                                                    ) : (
                                                        <UploadCloud className="w-4 h-4 mr-1.5" />
                                                    )}
                                                    <span>
                                                        {isUploadingPageImage
                                                            ? "Firebase'e Kaydediliyor..."
                                                            : "Görsel Seç & Firebase'e Kaydet"}
                                                    </span>
                                                </Button>

                                                <Button
                                                    type="button"
                                                    variant="outline"
                                                    onClick={() => setDisplayMode('vector')}
                                                    className="font-bold text-xs rounded-xl shadow-xs cursor-pointer h-10 border-emerald-500/40 text-emerald-700 dark:text-emerald-300 hover:bg-emerald-500/10"
                                                >
                                                    <Sparkles className="w-3.5 h-3.5 mr-1.5" />
                                                    Kristal Hat Metnine Geç
                                                </Button>
                                            </div>

                                            <div className="p-3.5 rounded-2xl bg-violet-500/10 border border-violet-500/25 text-xs text-left w-full space-y-1">
                                                <p className="font-bold flex items-center gap-1.5 text-violet-700 dark:text-violet-300">
                                                    <ImageIcon className="w-4 h-4 shrink-0" />
                                                    Hızlı Kaydetme (Canlı Firebase)
                                                </p>
                                                <p className="text-[11px] opacity-90 leading-relaxed">
                                                    Sayfa görselini buraya <b>sürükleyip bırakabilir</b>, yukarıdaki butondan seçebilir veya ekran görüntüsü alıp doğrudan <b>Ctrl+V</b> ile yapıştırabilirsiniz. Görsel otomatik olarak Firebase Storage&apos;a ve Firestore&apos;a kaydedilir.
                                                </p>
                                            </div>
                                        </div>
                                    )}
                                </div>
                            )}
                        </div>
                    </div>

                    {/* ──────────────────────────────────────────────────────── */}
                    {/* SAĞ TARAF: GENİŞ & FERAH 10 KRİTERLİ TİLAVET STÜDYOSU     */}
                    {/* ──────────────────────────────────────────────────────── */}
                    <div className={cn(
                        "shrink-0 flex flex-col min-h-0 border-t lg:border-t-0 lg:border-l transition-all duration-300",
                        panelLayout === 'rubric'
                            ? "w-full lg:w-[580px] xl:w-[56%] max-w-[820px]"
                            : panelLayout === 'book'
                                ? "w-full lg:w-[440px] xl:w-[460px]"
                                : "w-full lg:w-[520px] xl:w-[600px] 2xl:w-[660px]",
                        isLightUI ? "bg-[#f8fafc] border-slate-200 text-slate-900" : "bg-[#0d1322] border-white/10 text-white"
                    )}>

                        {/* 1. BİRLEŞİK ÜST BAR: RUBRİK BAŞLIĞI + MOD SEÇİMİ + HIZLI 100p + ORTALAMA */}
                        <div className={cn(
                            "px-3.5 sm:px-4 py-2.5 border-b shrink-0 flex items-center justify-between gap-2.5 flex-wrap",
                            isLightUI ? "border-slate-200 bg-white shadow-xs" : "border-white/10 bg-white/5"
                        )}>
                            <div className="flex items-center gap-2.5 min-w-0">
                                <div className="w-9 h-9 rounded-xl bg-gradient-to-tr from-emerald-500 to-teal-400 text-slate-950 flex items-center justify-center font-black shadow-sm shrink-0">
                                    <Award className="w-4.5 h-4.5" />
                                </div>
                                <div className="min-w-0">
                                    <div className="flex items-center gap-2 flex-wrap">
                                        <h4 className={cn("font-black text-sm leading-none", isLightUI ? "text-slate-900" : "text-white")}>
                                            Tilavet Rubriği
                                        </h4>
                                        {/* Kompakt Mod Geçişi */}
                                        <div className={cn("flex items-center gap-0.5 p-0.5 rounded-lg border", isLightUI ? "bg-slate-100 border-slate-200" : "bg-white/5 border-white/10")}>
                                            <button
                                                type="button"
                                                onClick={() => setEvaluationMode('ayah')}
                                                className={cn(
                                                    "px-2 py-0.5 rounded-md text-[11px] font-bold transition-all cursor-pointer flex items-center gap-1",
                                                    evaluationMode === 'ayah'
                                                        ? "bg-emerald-600 text-white shadow-xs font-black"
                                                        : isLightUI ? "text-slate-600 hover:text-slate-900" : "text-slate-400 hover:text-white"
                                                )}
                                                title="Her âyeti ayrı ayrı 10 kriterle değerlendirip sayfa ortalamasını hesaplar"
                                            >
                                                <Sparkles className="w-2.5 h-2.5" />
                                                <span>Âyet Âyet</span>
                                            </button>
                                            <button
                                                type="button"
                                                onClick={() => setEvaluationMode('page')}
                                                className={cn(
                                                    "px-2 py-0.5 rounded-md text-[11px] font-bold transition-all cursor-pointer flex items-center gap-1",
                                                    evaluationMode === 'page'
                                                        ? "bg-indigo-600 text-white shadow-xs font-black"
                                                        : isLightUI ? "text-slate-600 hover:text-slate-900" : "text-slate-400 hover:text-white"
                                                )}
                                                title="Tüm sayfayı tek bir 10 kriterli rubrikle değerlendirir"
                                            >
                                                <BookOpen className="w-2.5 h-2.5" />
                                                <span>Tüm Sayfa</span>
                                            </button>
                                        </div>
                                    </div>
                                    <div className={cn("flex items-center gap-1.5 text-[11px] font-semibold mt-1", isLightUI ? "text-slate-500" : "text-slate-400")}>
                                        {evaluationMode === 'ayah' ? (
                                            <span>{overallStats.evaluatedCount} / {activeAyahsList.length} Âyet Puanlandı</span>
                                        ) : (
                                            <span>10 Kriterli Tek Değerlendirme</span>
                                        )}
                                        <span>•</span>
                                        <button
                                            type="button"
                                            onClick={() => setShowCriteriaDetails(prev => !prev)}
                                            className={cn(
                                                "inline-flex items-center gap-1 font-bold underline-offset-2 hover:underline cursor-pointer",
                                                showCriteriaDetails
                                                    ? isLightUI ? "text-violet-700" : "text-violet-300"
                                                    : isLightUI ? "text-slate-600" : "text-slate-400"
                                            )}
                                            title="Tüm kriterlerin açıklamalarını ve ölçüt metinlerini aç/kapat"
                                        >
                                            <Info className="w-3 h-3" />
                                            <span>{showCriteriaDetails ? 'Kılavuzu Gizle' : 'Ölçüt Kılavuzu'}</span>
                                        </button>
                                    </div>
                                </div>
                            </div>

                            {/* Sağ: Hızlı 100p + Sayfa Ortalaması Rozeti */}
                            <div className="flex items-center gap-2 shrink-0">
                                <div className="flex items-center gap-1">
                                    {evaluationMode === 'ayah' ? (
                                        <>
                                            <Button
                                                type="button"
                                                size="sm"
                                                onClick={handleSetCurrentAyahFull}
                                                className={cn(
                                                    "h-8 px-2.5 rounded-xl font-bold text-[11px] border cursor-pointer",
                                                    isLightUI
                                                        ? "bg-emerald-50 hover:bg-emerald-100 text-emerald-800 border-emerald-300"
                                                        : "bg-white/10 hover:bg-white/15 text-emerald-300 border-emerald-500/30"
                                                )}
                                                title="Seçili âyetin 10 kriterini 100 puan yapar"
                                            >
                                                ✨ Âyet 100p
                                            </Button>
                                            <Button
                                                type="button"
                                                size="sm"
                                                onClick={handleSetAllAyahsFull}
                                                className="h-8 px-2.5 rounded-xl bg-gradient-to-r from-emerald-500 to-teal-500 hover:from-emerald-400 hover:to-teal-400 text-slate-950 font-black text-[11px] shadow-sm cursor-pointer"
                                                title="Sayfadaki tüm âyetleri 100 puan yapar"
                                            >
                                                🌟 Tümü 100p
                                            </Button>
                                        </>
                                    ) : (
                                        <Button
                                            type="button"
                                            size="sm"
                                            onClick={handleSetCurrentAyahFull}
                                            className="h-8 px-3 rounded-xl bg-gradient-to-r from-emerald-500 to-teal-500 hover:from-emerald-400 hover:to-teal-400 text-slate-950 font-black text-[11px] shadow-sm cursor-pointer"
                                        >
                                            ✨ Tümünü 100p Yap
                                        </Button>
                                    )}
                                </div>

                                <div className={cn(
                                    "px-3 py-1 rounded-xl border text-center font-mono font-black shadow-xs min-w-[78px]",
                                    gradeBadge.bg, gradeBadge.color
                                )} style={isLightUI ? { textShadow: 'none' } : undefined}>
                                    <div className="text-lg leading-none font-black">{currentScore}<span className="text-[10px] opacity-75">/100</span></div>
                                    <div className="text-[9px] uppercase tracking-wider font-sans font-bold mt-0.5">{gradeBadge.label}</div>
                                </div>
                            </div>
                        </div>

                        {/* 2. KOMPAKT ÂYET SEÇİM & ÖNİZLEME ŞERİDİ (Yalnızca Âyet Modunda) */}
                        {evaluationMode === 'ayah' && (
                            <div className={cn(
                                "px-3.5 sm:px-4 py-2 border-b shrink-0 space-y-1.5",
                                isLightUI ? "bg-slate-100/80 border-slate-200" : "bg-black/30 border-white/10"
                            )}>
                                <div className="flex items-center gap-1.5">
                                    <button
                                        type="button"
                                        onClick={handlePrevAyah}
                                        disabled={activeAyahNumber <= 1}
                                        className={cn(
                                            "w-7 h-7 rounded-lg flex items-center justify-center shrink-0 disabled:opacity-25 cursor-pointer border",
                                            isLightUI ? "bg-white hover:bg-slate-50 text-slate-700 border-slate-200" : "bg-white/8 hover:bg-white/15 text-slate-300 border-white/10"
                                        )}
                                        title="Önceki Âyet"
                                    >
                                        <ChevronLeft className="w-4 h-4" />
                                    </button>

                                    <div className="flex-1 flex items-center gap-1.5 overflow-x-auto scrollbar-thin py-0.5">
                                        {activeAyahsList.map((ay) => {
                                            const isSelected = activeAyahNumber === ay.number;
                                            const ayRec = ayahScores[ay.number];
                                            const hasScore = ayRec && typeof ayRec.score === 'number' && (ayRec.score > 0 || (ayRec.criteriaScores && Object.keys(ayRec.criteriaScores).length > 0));
                                            const pillScore = ayRec?.score ?? 0;

                                            return (
                                                <button
                                                    key={ay.number}
                                                    type="button"
                                                    onClick={() => setActiveAyahNumber(ay.number)}
                                                    className={cn(
                                                        "shrink-0 px-2.5 py-1 rounded-lg text-[11px] font-bold transition-all flex items-center gap-1.5 border cursor-pointer",
                                                        isSelected
                                                            ? "bg-gradient-to-r from-emerald-500 to-teal-500 text-slate-950 border-emerald-300 shadow-xs font-black"
                                                            : hasScore
                                                                ? pillScore >= 80
                                                                    ? isLightUI ? "bg-emerald-50 border-emerald-300 text-emerald-800 hover:bg-emerald-100" : "bg-emerald-950/60 border-emerald-500/40 text-emerald-300"
                                                                    : pillScore >= 50
                                                                        ? isLightUI ? "bg-amber-50 border-amber-300 text-amber-800 hover:bg-amber-100" : "bg-amber-950/60 border-amber-500/40 text-amber-300"
                                                                        : isLightUI ? "bg-rose-50 border-rose-300 text-rose-800 hover:bg-rose-100" : "bg-rose-950/60 border-rose-500/40 text-rose-300"
                                                                : isLightUI ? "bg-white border-slate-200 text-slate-600 hover:bg-slate-50" : "bg-white/5 border-white/10 text-slate-400 hover:text-white"
                                                    )}
                                                >
                                                    <span>{ay.number}.</span>
                                                    <span className={cn(
                                                        "text-[10px] font-mono font-black",
                                                        isSelected ? "text-slate-950" : hasScore ? "" : "opacity-50"
                                                    )}>
                                                        {hasScore ? `${pillScore}p` : '-'}
                                                    </span>
                                                </button>
                                            );
                                        })}
                                    </div>

                                    <button
                                        type="button"
                                        onClick={handleNextAyah}
                                        disabled={activeAyahNumber >= activeAyahsList.length}
                                        className={cn(
                                            "w-7 h-7 rounded-lg flex items-center justify-center shrink-0 disabled:opacity-25 cursor-pointer border",
                                            isLightUI ? "bg-white hover:bg-slate-50 text-slate-700 border-slate-200" : "bg-white/8 hover:bg-white/15 text-slate-300 border-white/10"
                                        )}
                                        title="Sıradaki Âyet"
                                    >
                                        <ChevronRight className="w-4 h-4" />
                                    </button>

                                    <div className={cn("flex items-center gap-0.5 pl-1 border-l shrink-0", isLightUI ? "border-slate-300" : "border-white/15")}>
                                        <button
                                            type="button"
                                            onClick={handleRemoveAyah}
                                            disabled={activeAyahsList.length <= 1}
                                            className={cn(
                                                "w-6 h-6 rounded-md flex items-center justify-center disabled:opacity-25 cursor-pointer",
                                                isLightUI ? "hover:bg-slate-200 text-slate-600" : "hover:bg-white/10 text-slate-400"
                                            )}
                                            title="Son Âyeti Çıkar"
                                        >
                                            <Minus className="w-3 h-3" />
                                        </button>
                                        <button
                                            type="button"
                                            onClick={handleAddAyah}
                                            className={cn(
                                                "w-6 h-6 rounded-md flex items-center justify-center cursor-pointer",
                                                isLightUI ? "hover:bg-slate-200 text-slate-600" : "hover:bg-white/10 text-slate-400"
                                            )}
                                            title="Ekstra Âyet Ekle"
                                        >
                                            <Plus className="w-3 h-3" />
                                        </button>
                                    </div>
                                </div>

                                {/* Aktif Âyet Tek Satır Özeti */}
                                <div className={cn(
                                    "px-2.5 py-1.5 rounded-xl border flex items-center justify-between gap-3",
                                    isLightUI ? "bg-white border-slate-200" : "bg-white/5 border-white/10"
                                )}>
                                    <div className="flex items-center gap-2 shrink-0">
                                        <Badge className={cn("text-[10px] font-black px-2 py-0.5", isLightUI ? "bg-amber-100 text-amber-900 border-amber-300" : "bg-amber-500/20 text-amber-300 border-amber-500/30")}>
                                            {activeAyahNumber}. Âyet
                                        </Badge>
                                        <span className={cn(
                                            "text-xs font-mono font-black",
                                            activeAyahScore >= 80 ? isLightUI ? "text-emerald-700" : "text-emerald-400" :
                                            activeAyahScore >= 50 ? isLightUI ? "text-amber-700" : "text-amber-400" :
                                            isLightUI ? "text-rose-700" : "text-rose-400"
                                        )}>
                                            {activeAyahScore}/100
                                        </span>
                                    </div>
                                    <div
                                        dir="rtl"
                                        className={cn("font-serif text-sm truncate flex-1 text-right font-semibold", isLightUI ? "text-emerald-950" : "text-amber-100")}
                                    >
                                        {currentAyah.arabic}
                                    </div>
                                </div>
                            </div>
                        )}

                        {/* 3. FERAH 2 SÜTUNLU 10 KRİTER ALANI */}
                        <div className="flex-1 min-h-0 overflow-y-auto p-3 sm:p-4 space-y-3 custom-scrollbar">
                            <div className={cn(
                                "grid gap-2.5",
                                panelLayout === 'book'
                                    ? "grid-cols-1"
                                    : panelLayout === 'rubric'
                                        ? "grid-cols-1 sm:grid-cols-2"
                                        : "grid-cols-1 xl:grid-cols-2"
                            )}>
                                {TILAVET_RUBRIC_CRITERIA.map((criterion) => {
                                    const currentPoint = currentCriteriaScores[criterion.id] ?? null;
                                    const isDetailOpen = showCriteriaDetails || expandedCriterionId === criterion.id;
                                    const fillPercent = currentPoint !== null ? currentPoint * 10 : 0;

                                    return (
                                        <div
                                            key={criterion.id}
                                            className={cn(
                                                "relative overflow-hidden p-3 rounded-2xl border transition-all duration-200 flex flex-col justify-between gap-2.5",
                                                isLightUI
                                                    ? currentPoint === 10 ? "bg-emerald-50/75 border-emerald-300 shadow-xs" :
                                                      currentPoint !== null && currentPoint >= 8 ? "bg-teal-50/75 border-teal-300 shadow-xs" :
                                                      currentPoint !== null && currentPoint >= 5 ? "bg-amber-50/75 border-amber-300 shadow-xs" :
                                                      currentPoint !== null && currentPoint >= 1 ? "bg-orange-50/75 border-orange-300 shadow-xs" :
                                                      currentPoint === 0 ? "bg-rose-50/90 border-rose-300 shadow-xs" :
                                                      "bg-white border-slate-200/90 hover:border-slate-300 shadow-xs"
                                                    : currentPoint === 10 ? "bg-emerald-950/40 border-emerald-500/45" :
                                                      currentPoint !== null && currentPoint >= 8 ? "bg-teal-950/40 border-teal-500/45" :
                                                      currentPoint !== null && currentPoint >= 5 ? "bg-amber-950/40 border-amber-500/45" :
                                                      currentPoint !== null && currentPoint >= 1 ? "bg-orange-950/40 border-orange-500/45" :
                                                      currentPoint === 0 ? "bg-rose-950/55 border-rose-500/55" :
                                                      "bg-white/4 border-white/10 hover:bg-white/7"
                                            )}
                                        >
                                            {/* Üst Satır: Numara + Kriter Adı + Bilgi Toggle + Stepper */}
                                            <div className="flex items-start justify-between gap-2">
                                                <div className="flex items-center gap-1.5 min-w-0 pt-0.5">
                                                    <span className={cn(
                                                        "w-5 h-5 rounded-md text-[10px] font-mono font-black flex items-center justify-center shrink-0",
                                                        currentPoint === 10 ? "bg-emerald-500 text-white" :
                                                        currentPoint !== null && currentPoint >= 8 ? "bg-teal-500 text-slate-950" :
                                                        currentPoint !== null && currentPoint >= 5 ? "bg-amber-500 text-slate-950" :
                                                        currentPoint !== null ? "bg-rose-500 text-white" :
                                                        isLightUI ? "bg-slate-100 text-slate-700" : "bg-white/10 text-slate-300"
                                                    )}>
                                                        {criterion.number}
                                                    </span>
                                                    <span className={cn(
                                                        "font-black text-xs leading-tight truncate",
                                                        isLightUI ? "text-slate-900" : "text-white"
                                                    )} title={criterion.description}>
                                                        {criterion.name}
                                                    </span>
                                                    <button
                                                        type="button"
                                                        onClick={() => setExpandedCriterionId(prev => prev === criterion.id ? null : criterion.id)}
                                                        className={cn(
                                                            "p-0.5 rounded-full shrink-0 transition-colors cursor-pointer",
                                                            isDetailOpen
                                                                ? isLightUI ? "text-violet-600 bg-violet-100" : "text-violet-300 bg-violet-500/20"
                                                                : isLightUI ? "text-slate-400 hover:text-slate-700" : "text-slate-500 hover:text-slate-300"
                                                        )}
                                                        title={criterion.description}
                                                    >
                                                        <Info className="w-3.5 h-3.5" />
                                                    </button>
                                                </div>

                                                {/* Hassas +/- Stepper */}
                                                <div className={cn(
                                                    "flex items-center gap-0.5 shrink-0 border rounded-lg p-0.5",
                                                    isLightUI ? "bg-white border-slate-200" : "bg-black/40 border-white/10"
                                                )}>
                                                    <button
                                                        type="button"
                                                        onClick={() => handleAdjustCriterion(criterion.id, -1)}
                                                        className={cn(
                                                            "w-5.5 h-5.5 rounded-md font-black text-xs flex items-center justify-center transition-colors cursor-pointer",
                                                            isLightUI ? "text-slate-600 hover:text-slate-900 hover:bg-slate-100" : "text-slate-400 hover:text-white hover:bg-white/10"
                                                        )}
                                                        title="1 Puan Düşür"
                                                    >
                                                        -
                                                    </button>
                                                    <span className={cn(
                                                        "min-w-[34px] text-center font-mono font-black text-xs",
                                                        currentPoint === null ? (isLightUI ? "text-slate-400" : "text-slate-500") :
                                                        currentPoint === 10 ? (isLightUI ? "text-emerald-700" : "text-emerald-400") :
                                                        currentPoint >= 8 ? (isLightUI ? "text-teal-700" : "text-teal-400") :
                                                        currentPoint >= 5 ? (isLightUI ? "text-amber-700" : "text-amber-400") :
                                                        (isLightUI ? "text-rose-700" : "text-rose-400")
                                                    )}>
                                                        {currentPoint !== null ? currentPoint : '-'}
                                                        <span className="text-[9px] opacity-60">/10</span>
                                                    </span>
                                                    <button
                                                        type="button"
                                                        onClick={() => handleAdjustCriterion(criterion.id, 1)}
                                                        className={cn(
                                                            "w-5.5 h-5.5 rounded-md font-black text-xs flex items-center justify-center transition-colors cursor-pointer",
                                                            isLightUI ? "text-slate-600 hover:text-slate-900 hover:bg-slate-100" : "text-slate-400 hover:text-white hover:bg-white/10"
                                                        )}
                                                        title="1 Puan Arttır"
                                                    >
                                                        +
                                                    </button>
                                                </div>
                                            </div>

                                            {/* Hızlı Dokunmatik Puan Düğmeleri (Tam 10 / İyi 8 / Orta 5 / Eksik 0) */}
                                            <div className="grid grid-cols-4 gap-1.5">
                                                {[
                                                    { pt: 10, label: 'Tam', activeCls: 'bg-emerald-600 text-white border-emerald-500 shadow-xs', idleCls: isLightUI ? 'bg-slate-50 hover:bg-emerald-50 text-slate-700 hover:text-emerald-800 border-slate-200' : 'bg-white/5 hover:bg-emerald-500/15 text-slate-300 border-white/10' },
                                                    { pt: 8, label: 'İyi', activeCls: 'bg-teal-600 text-white border-teal-500 shadow-xs', idleCls: isLightUI ? 'bg-slate-50 hover:bg-teal-50 text-slate-700 hover:text-teal-800 border-slate-200' : 'bg-white/5 hover:bg-teal-500/15 text-slate-300 border-white/10' },
                                                    { pt: 5, label: 'Orta', activeCls: 'bg-amber-500 text-slate-950 border-amber-400 shadow-xs', idleCls: isLightUI ? 'bg-slate-50 hover:bg-amber-50 text-slate-700 hover:text-amber-800 border-slate-200' : 'bg-white/5 hover:bg-amber-500/15 text-slate-300 border-white/10' },
                                                    { pt: 0, label: 'Sıfır', activeCls: 'bg-rose-600 text-white border-rose-500 shadow-xs', idleCls: isLightUI ? 'bg-slate-50 hover:bg-rose-50 text-slate-700 hover:text-rose-800 border-slate-200' : 'bg-white/5 hover:bg-rose-500/15 text-slate-300 border-white/10' }
                                                ].map((btn) => {
                                                    const isSelected = currentPoint === btn.pt;
                                                    return (
                                                        <button
                                                            key={btn.pt}
                                                            type="button"
                                                            onClick={() => handleSetCriterion(criterion.id, btn.pt)}
                                                            className={cn(
                                                                "h-8 rounded-xl border text-[11px] font-bold transition-all cursor-pointer flex items-center justify-center gap-1 active:scale-95",
                                                                isSelected ? `${btn.activeCls} font-black` : btn.idleCls
                                                            )}
                                                        >
                                                            <span className="font-mono font-black">{btn.pt}</span>
                                                            <span className="opacity-85">{btn.label}</span>
                                                        </button>
                                                    );
                                                })}
                                            </div>

                                            {/* İsteğe Bağlı Detay & Kılavuz Açıklaması */}
                                            {isDetailOpen && (
                                                <div className={cn(
                                                    "p-2 rounded-xl text-[10px] leading-snug border space-y-1",
                                                    isLightUI ? "bg-white/90 border-slate-200 text-slate-700" : "bg-black/30 border-white/10 text-slate-300"
                                                )}>
                                                    <p className="opacity-90">{criterion.description}</p>
                                                    {currentPoint !== null && (
                                                        <p className={cn(
                                                            "font-semibold pt-0.5 border-t",
                                                            isLightUI ? "border-slate-100" : "border-white/8",
                                                            currentPoint === 10 ? "text-emerald-600 dark:text-emerald-300" :
                                                            currentPoint >= 5 ? "text-amber-600 dark:text-amber-300" :
                                                            "text-rose-600 dark:text-rose-300"
                                                        )}>
                                                            Ölçüt:{' '}
                                                            {currentPoint === 10 ? criterion.guidelines.full :
                                                             currentPoint >= 5 ? criterion.guidelines.partial :
                                                             criterion.guidelines.failed}
                                                        </p>
                                                    )}
                                                </div>
                                            )}

                                            {/* Alt Kenar Görsel Puan Çubuğu */}
                                            <div className={cn("w-full h-1 rounded-full overflow-hidden", isLightUI ? "bg-slate-200/80" : "bg-white/8")}>
                                                <div
                                                    className={cn(
                                                        "h-full rounded-full transition-all duration-300",
                                                        currentPoint === 10 ? "bg-emerald-500" :
                                                        currentPoint !== null && currentPoint >= 8 ? "bg-teal-500" :
                                                        currentPoint !== null && currentPoint >= 5 ? "bg-amber-500" :
                                                        currentPoint !== null ? "bg-rose-500" : "bg-transparent"
                                                    )}
                                                    style={{ width: `${fillPercent}%` }}
                                                />
                                            </div>
                                        </div>
                                    );
                                })}
                            </div>

                            {/* Âyet Değiştirme Alt Butonları (Yalnızca Âyet Modunda) */}
                            {evaluationMode === 'ayah' && (
                                <div className="flex items-center justify-between gap-2 pt-2 pb-1">
                                    <Button
                                        type="button"
                                        variant="outline"
                                        size="sm"
                                        onClick={handlePrevAyah}
                                        disabled={activeAyahNumber <= 1}
                                        className={cn(
                                            "flex-1 h-9 rounded-xl font-bold text-xs disabled:opacity-20 cursor-pointer border",
                                            isLightUI ? "bg-slate-100 hover:bg-slate-200 border-slate-200 text-slate-700" : "bg-white/5 hover:bg-white/10 border-white/15 text-slate-300"
                                        )}
                                    >
                                        <ChevronLeft className="w-3.5 h-3.5 mr-1" />
                                        Önceki Âyete Geç
                                    </Button>

                                    <Button
                                        type="button"
                                        variant="outline"
                                        size="sm"
                                        onClick={handleNextAyah}
                                        disabled={activeAyahNumber >= activeAyahsList.length}
                                        className={cn(
                                            "flex-1 h-9 rounded-xl font-bold text-xs disabled:opacity-20 cursor-pointer border",
                                            isLightUI
                                                ? "bg-emerald-50 hover:bg-emerald-100 border-emerald-300 text-emerald-800"
                                                : "bg-gradient-to-r from-emerald-500/20 to-teal-500/20 hover:from-emerald-500/30 hover:to-teal-500/30 border-emerald-500/40 text-emerald-300"
                                        )}
                                    >
                                        Sıradaki Âyete Geç
                                        <ChevronRight className="w-3.5 h-3.5 ml-1" />
                                    </Button>
                                </div>
                            )}

                            {/* Öğretmen Geri Bildirim Notu & Hızlı Etiketler */}
                            <div className={cn(
                                "p-3 rounded-2xl border space-y-2",
                                isLightUI ? "bg-white border-slate-200 shadow-xs" : "bg-white/4 border-white/10"
                            )}>
                                <div className="flex items-center justify-between gap-2">
                                    <label className={cn("text-xs font-black", isLightUI ? "text-slate-800" : "text-slate-200")}>
                                        Öğretmen Değerlendirme Notu
                                    </label>
                                    {teacherNotes.trim() && (
                                        <button
                                            type="button"
                                            onClick={() => setTeacherNotes('')}
                                            className="text-[10px] font-bold text-rose-500 hover:underline cursor-pointer"
                                        >
                                            Notu Temizle
                                        </button>
                                    )}
                                </div>

                                {/* Hızlı Etiket Butonları */}
                                <div className="flex flex-wrap gap-1">
                                    {QUICK_TAGS.map(tag => (
                                        <button
                                            key={tag}
                                            type="button"
                                            onClick={() => handleAddQuickTag(tag)}
                                            className={cn(
                                                "px-2 py-0.5 rounded-lg text-[10px] font-semibold border transition-all cursor-pointer",
                                                teacherNotes.includes(tag)
                                                    ? "bg-emerald-500/15 border-emerald-500/40 text-emerald-700 dark:text-emerald-300 font-bold"
                                                    : isLightUI
                                                        ? "bg-slate-50 hover:bg-slate-100 text-slate-600 border-slate-200"
                                                        : "bg-white/5 hover:bg-white/10 text-slate-400 hover:text-slate-200 border-white/10"
                                            )}
                                        >
                                            + {tag}
                                        </button>
                                    ))}
                                </div>

                                <Textarea
                                    value={teacherNotes}
                                    onChange={(e) => setTeacherNotes(e.target.value)}
                                    placeholder="Öğrencinin okuması hakkında bireysel not..."
                                    className={cn(
                                        "h-14 text-xs rounded-xl resize-none",
                                        isLightUI ? "bg-slate-50/70 border-slate-200 text-slate-900 placeholder:text-slate-400 focus:border-emerald-500" : "bg-black/30 border-white/15 text-white"
                                    )}
                                />
                            </div>
                        </div>

                        {/* ALT ŞERİT: KAYDETME BUTONLARI (TEK SATIR) */}
                        <div className={cn(
                            "px-3.5 sm:px-4 py-2.5 border-t shrink-0 flex flex-row flex-nowrap items-center gap-2",
                            isLightUI ? "border-slate-200 bg-white shadow-xs" : "border-white/10 bg-white/5"
                        )}>
                            <Button
                                type="button"
                                disabled={isSaving}
                                onClick={() => handleSaveProgress(false)}
                                variant="outline"
                                className={cn(
                                    "flex-1 min-w-0 h-10 rounded-xl font-bold text-xs border cursor-pointer whitespace-nowrap",
                                    isLightUI ? "bg-slate-100 hover:bg-slate-200 border-slate-300 text-slate-800 shadow-xs" : "bg-white/10 hover:bg-white/15 border-white/20 text-white"
                                )}
                            >
                                {isSaving ? <Loader2 className="w-4 h-4 animate-spin mr-1.5 shrink-0" /> : <Save className="w-4 h-4 mr-1.5 shrink-0" />}
                                Sadece Kaydet
                            </Button>

                            <Button
                                type="button"
                                disabled={isSaving}
                                onClick={() => handleSaveProgress(true)}
                                className="flex-1 min-w-0 h-10 rounded-xl bg-gradient-to-r from-emerald-500 to-teal-500 hover:from-emerald-400 hover:to-teal-400 text-slate-950 font-black text-xs shadow-md cursor-pointer whitespace-nowrap"
                            >
                                {isSaving ? <Loader2 className="w-4 h-4 animate-spin mr-1.5 shrink-0" /> : <Check className="w-4 h-4 mr-1.5 shrink-0" />}
                                Kaydet &amp; Sıradaki →
                            </Button>
                        </div>
                    </div>
                </div>

                {/* TAM EKRAN UYUMLU ÖĞRENCİ SEÇİCİ OVERLAY */}
                {student && (
                    <SmartboardStudentRosterOverlay
                        isOpen={isStudentPickerOpen}
                        onClose={() => setIsStudentPickerOpen(false)}
                        allStudents={allStudents}
                        currentStudentUid={student.uid}
                        onSelectStudent={onSelectStudent}
                        onPickRandom={handlePickRandomStudent}
                        isLight={isLightUI}
                        className={className}
                    />
                )}

                {/* GÖRSEL TAM EKRAN MODU (LIGHTBOX / AKILLI TAHTA SUNUMU) */}
                {isImageFullscreen && !imgLoadFailed && imgSrc && (
                    <div
                        className={cn(
                            "fixed inset-0 z-[150] flex flex-col overflow-hidden select-none",
                            themeMode === 'paper'
                                ? "bg-[#f9f5ea] text-slate-900"
                                : themeMode === 'light'
                                    ? "bg-white text-slate-900"
                                    : "bg-[#060913] text-white"
                        )}
                    >
                        {/* Üst Kontrol Çubuğu */}
                        <div className={cn(
                            "px-4 py-2.5 border-b flex items-center justify-between gap-2 flex-wrap shrink-0 backdrop-blur-xl",
                            themeMode === 'dark'
                                ? "bg-slate-950/85 border-white/10"
                                : "bg-white/90 border-slate-200 shadow-xs"
                        )}>
                            <div className="flex items-center gap-2 min-w-0">
                                {(() => {
                                    const currentIdx = availablePagesForGrade.findIndex(p => p.id === currentPage.id);
                                    const prevPage = currentIdx > 0 ? availablePagesForGrade[currentIdx - 1] : null;
                                    const nextPage = currentIdx >= 0 && currentIdx < availablePagesForGrade.length - 1 ? availablePagesForGrade[currentIdx + 1] : null;
                                    return (
                                        <div className={cn("flex items-center gap-1 p-0.5 rounded-xl border shrink-0", themeMode === 'dark' ? "bg-white/5 border-white/10" : "bg-slate-100 border-slate-200")}>
                                            <button
                                                type="button"
                                                disabled={!prevPage}
                                                onClick={() => prevPage && setSelectedPageId(prevPage.id)}
                                                className="p-1.5 rounded-lg cursor-pointer disabled:opacity-30 hover:bg-black/5 dark:hover:bg-white/10"
                                                title="Önceki Sayfa"
                                            >
                                                <ChevronLeft className="w-4 h-4" />
                                            </button>
                                            <button
                                                type="button"
                                                disabled={!nextPage}
                                                onClick={() => nextPage && setSelectedPageId(nextPage.id)}
                                                className="p-1.5 rounded-lg cursor-pointer disabled:opacity-30 hover:bg-black/5 dark:hover:bg-white/10"
                                                title="Sonraki Sayfa"
                                            >
                                                <ChevronRight className="w-4 h-4" />
                                            </button>
                                        </div>
                                    );
                                })()}
                                <Badge className="bg-emerald-600 text-white font-black text-xs px-2.5 py-0.5 shrink-0">
                                    {currentPage.grade}. Sınıf • Sayfa {currentPage.pageNumber}
                                </Badge>
                                <span className="font-black text-sm truncate">{currentPage.title}</span>
                            </div>

                            <div className="flex items-center gap-1.5 sm:gap-2 flex-wrap">
                                <Button
                                    type="button"
                                    size="sm"
                                    variant="outline"
                                    onClick={() => setShowRuler(prev => !prev)}
                                    className={cn(
                                        "h-8 px-2.5 rounded-xl text-xs font-bold cursor-pointer",
                                        showRuler ? "bg-amber-500/20 border-amber-500 text-amber-700 dark:text-amber-300" : ""
                                    )}
                                    title="Satır Takip Cetveli (↑ / ↓)"
                                >
                                    <AlignJustify className="w-3.5 h-3.5 mr-1" />
                                    Cetvel
                                </Button>

                                <div className={cn("flex items-center p-0.5 rounded-xl border", themeMode === 'dark' ? "bg-white/5 border-white/10" : "bg-slate-100 border-slate-200")}>
                                    {([
                                        { id: 'paper', label: 'Kağıt' },
                                        { id: 'light', label: 'Aydınlık' },
                                        { id: 'dark', label: 'Koyu' }
                                    ] as const).map((t) => (
                                        <button
                                            key={t.id}
                                            type="button"
                                            onClick={() => setThemeMode(t.id)}
                                            className={cn(
                                                "px-2 py-1 rounded-lg text-[11px] font-bold cursor-pointer transition-all",
                                                themeMode === t.id
                                                    ? "bg-emerald-600 text-white shadow-xs"
                                                    : "opacity-70 hover:opacity-100"
                                            )}
                                        >
                                            {t.label}
                                        </button>
                                    ))}
                                </div>

                                <div className={cn("flex items-center gap-1 px-2 py-0.5 rounded-xl border", themeMode === 'dark' ? "bg-white/5 border-white/10" : "bg-slate-100 border-slate-200")}>
                                    <button
                                        type="button"
                                        onClick={() => setZoomLevel(prev => Math.max(0.7, prev - 0.15))}
                                        className="p-1 cursor-pointer hover:opacity-80"
                                        title="Uzaklaştır"
                                    >
                                        <ZoomOut className="w-4 h-4" />
                                    </button>
                                    <span className="text-xs font-mono font-black w-11 text-center">
                                        %{Math.round(zoomLevel * 100)}
                                    </span>
                                    <button
                                        type="button"
                                        onClick={() => setZoomLevel(prev => Math.min(2.8, prev + 0.15))}
                                        className="p-1 cursor-pointer hover:opacity-80"
                                        title="Yakınlaştır"
                                    >
                                        <ZoomIn className="w-4 h-4" />
                                    </button>
                                    <button
                                        type="button"
                                        onClick={() => setZoomLevel(1.0)}
                                        className="p-1 cursor-pointer hover:opacity-80"
                                        title="Sıfırla"
                                    >
                                        <RotateCcw className="w-3.5 h-3.5" />
                                    </button>
                                </div>

                                <Button
                                    type="button"
                                    size="sm"
                                    variant="outline"
                                    onClick={toggleFullscreen}
                                    className="h-8 px-2.5 rounded-xl text-xs font-bold cursor-pointer"
                                    title="Tarayıcıyı tam ekran yap / çık"
                                >
                                    {isFullscreen ? <Minimize2 className="w-3.5 h-3.5 mr-1" /> : <Maximize2 className="w-3.5 h-3.5 mr-1" />}
                                    <span>{isFullscreen ? 'Pencere' : 'Ekranı Kapla'}</span>
                                </Button>

                                <Button
                                    type="button"
                                    size="sm"
                                    onClick={() => setIsImageFullscreen(false)}
                                    className="h-8 px-3 rounded-xl bg-rose-600 hover:bg-rose-500 text-white font-black text-xs cursor-pointer shadow-sm"
                                >
                                    <X className="w-4 h-4 mr-1" />
                                    Kapat (ESC)
                                </Button>
                            </div>
                        </div>

                        {/* Tam Ekran Görsel Alanı */}
                        <div className="relative flex-1 min-h-0 overflow-auto p-3 sm:p-5 flex items-center justify-center">
                            {showRuler && (
                                <div
                                    className="absolute left-0 right-0 z-30 pointer-events-none transition-all duration-150"
                                    style={{ top: `${rulerTopPercent}%` }}
                                >
                                    <div className="h-16 sm:h-20 w-full bg-amber-400/25 border-y-2 border-amber-500 shadow-[0_0_25px_rgba(245,158,11,0.3)]" />
                                </div>
                            )}

                            <div
                                className="flex items-center justify-center transition-transform duration-200"
                                style={{ transform: `scale(${zoomLevel})`, transformOrigin: 'top center' }}
                            >
                                <img
                                    src={imgSrc}
                                    alt={currentPage.title}
                                    className={cn(
                                        "max-h-[calc(100vh-88px)] w-auto max-w-full object-contain rounded-xl shadow-2xl border-2 select-none",
                                        themeMode === 'paper' ? "border-amber-900/15" :
                                        themeMode === 'light' ? "border-slate-200" :
                                        "border-white/15 invert-[0.92] hue-rotate-180 contrast-125"
                                    )}
                                />
                            </div>
                        </div>
                    </div>
                )}
            </DialogContent>
        </Dialog>
    );
}
