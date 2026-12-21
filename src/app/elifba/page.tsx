'use client';

import React, { useState, useEffect, useRef, useMemo, useCallback } from 'react';
import Link from 'next/link';
import {
    ELIFBA_UNITS,
    CUZ_LESSONS,
    NAMAZ_DUALARI,
    ELIFBA_CATEGORY_META,
    ElifbaUnit,
} from '@/lib/elifba-data';
import { getStageItemMeta } from '@/lib/elifba-curriculum';
import {
    BookOpen,
    Volume2,
    Play,
    Pause,
    ChevronLeft,
    ChevronRight,
    ChevronDown,
    ChevronUp,
    Maximize2,
    Minimize2,
    Sparkles,
    ExternalLink,
    Info,
    ListFilter,
    CheckCircle2,
    GraduationCap,
    ArrowLeft,
    LayoutGrid,
    SquareChevronRight,
    FastForward,
    Sun,
    Moon,
    ZoomIn,
    ZoomOut,
    Printer,
    Gamepad2,
    Search,
    X,
    Compass,
    Gauge,
    Check,
} from 'lucide-react';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { cn } from '@/lib/utils';
import { useAuth } from '@/context/auth-context';
import { QuranWorksheetPrintDialog } from '@/components/quran-worksheet-print-dialog';
import { ElifbaStepPracticeDialog } from '@/components/elifba-step-practice-dialog';

// Yumuşak Pastel & Akıllı Tahta Uyumlu Kart Aksan Paleti
const CARD_ACCENTS = [
    {
        pill: 'bg-sky-100 text-sky-800 border-sky-200',
        activeBorder: 'border-sky-500 ring-4 ring-sky-400/35 bg-sky-50/40',
        footerBg: 'bg-sky-50/70 border-sky-100',
        btnBg: 'bg-sky-600 hover:bg-sky-700 text-white',
    },
    {
        pill: 'bg-emerald-100 text-emerald-800 border-emerald-200',
        activeBorder: 'border-emerald-500 ring-4 ring-emerald-400/35 bg-emerald-50/40',
        footerBg: 'bg-emerald-50/70 border-emerald-100',
        btnBg: 'bg-emerald-600 hover:bg-emerald-700 text-white',
    },
    {
        pill: 'bg-indigo-100 text-indigo-800 border-indigo-200',
        activeBorder: 'border-indigo-500 ring-4 ring-indigo-400/35 bg-indigo-50/40',
        footerBg: 'bg-indigo-50/70 border-indigo-100',
        btnBg: 'bg-indigo-600 hover:bg-indigo-700 text-white',
    },
    {
        pill: 'bg-amber-100 text-amber-800 border-amber-200',
        activeBorder: 'border-amber-500 ring-4 ring-amber-400/35 bg-amber-50/40',
        footerBg: 'bg-amber-50/70 border-amber-100',
        btnBg: 'bg-amber-600 hover:bg-amber-700 text-white',
    },
    {
        pill: 'bg-violet-100 text-violet-800 border-violet-200',
        activeBorder: 'border-violet-500 ring-4 ring-violet-400/35 bg-violet-50/40',
        footerBg: 'bg-violet-50/70 border-violet-100',
        btnBg: 'bg-violet-600 hover:bg-violet-700 text-white',
    },
    {
        pill: 'bg-rose-100 text-rose-800 border-rose-200',
        activeBorder: 'border-rose-500 ring-4 ring-rose-400/35 bg-rose-50/40',
        footerBg: 'bg-rose-50/70 border-rose-100',
        btnBg: 'bg-rose-600 hover:bg-rose-700 text-white',
    },
];

const LISTENED_STORAGE_KEY = 'elifba-listened-progress-v1';

export default function ElifbaPortalPage() {
    const { user } = useAuth();
    const isTeacher = user?.role === 'teacher' || user?.role === 'superadmin';

    // Aktif Sekme: 'cuz' (28 Ders), 'dua' (8 Dua), 'classic' (Orijinal HTML)
    const [activeTab, setActiveTab] = useState<'cuz' | 'dua' | 'classic'>('cuz');

    // Görünüm Modu: 'grid' (Tüm Liste) veya 'single' (Tek Tek Sırayla Okuma)
    const [viewMode, setViewMode] = useState<'grid' | 'single'>('grid');

    // Tekli Mod Harf Boyutu: 'normal' | 'large' | 'huge' | 'max'
    const [sizePreset, setSizePreset] = useState<'normal' | 'large' | 'huge' | 'max'>('large');
    const [fineTune, setFineTune] = useState<number>(0);

    // Arka Plan Teması: Site genel temasıyla uyumlu olarak varsayılan 'light', Akıllı Tahta için opsiyonel 'dark'
    const [ambianceTheme, setAmbianceTheme] = useState<'dark' | 'light'>('light');
    const isDark = ambianceTheme === 'dark';

    // Seçili Ders / Dua
    const [selectedUnitId, setSelectedUnitId] = useState<string>('cuz1');
    const [selectedItemIndex, setSelectedItemIndex] = useState<number>(0);

    // Filtre & Arama & Tüm Dersler Paneli
    const [categoryFilter, setCategoryFilter] = useState<string>('all');
    const [lessonSearch, setLessonSearch] = useState<string>('');
    const [showAllUnitsPanel, setShowAllUnitsPanel] = useState<boolean>(false);
    const [showAllNotes, setShowAllNotes] = useState<boolean>(false);

    // Ses ve Oynatma Durumu
    const [isPlayingAll, setIsPlayingAll] = useState<boolean>(false);
    const [currentlyPlayingAudio, setCurrentlyPlayingAudio] = useState<string | null>(null);
    const [isAutoAdvance, setIsAutoAdvance] = useState<boolean>(false);
    const [autoDelay] = useState<number>(1700);
    const [playbackRate, setPlaybackRate] = useState<number>(1);

    // Dinlenen Öğe Takibi (localStorage)
    const [listenedMap, setListenedMap] = useState<Record<string, number[]>>({});

    // Tam Ekran & Modallar
    const [isFullscreen, setIsFullscreen] = useState<boolean>(false);
    const [isWorksheetPrintOpen, setIsWorksheetPrintOpen] = useState<boolean>(false);
    const [isPracticeOpen, setIsPracticeOpen] = useState<boolean>(false);
    const playerContainerRef = useRef<HTMLDivElement | null>(null);
    const audioRef = useRef<HTMLAudioElement | null>(null);
    const autoTimerRef = useRef<NodeJS.Timeout | null>(null);

    // Dinlenen öğe geçmişini yükle
    useEffect(() => {
        try {
            const raw = localStorage.getItem(LISTENED_STORAGE_KEY);
            if (raw) {
                const parsed = JSON.parse(raw);
                if (parsed && typeof parsed === 'object') {
                    setListenedMap(parsed);
                }
            }
        } catch {
            // Depolama erişim hatası sessizce geçilir
        }
    }, []);

    const markItemListened = useCallback((unitId: string, itemIdx: number) => {
        setListenedMap((prev) => {
            const existing = prev[unitId] || [];
            if (existing.includes(itemIdx)) return prev;
            const next = { ...prev, [unitId]: [...existing, itemIdx] };
            try {
                localStorage.setItem(LISTENED_STORAGE_KEY, JSON.stringify(next));
            } catch {
                // Depolama kotası aşımı yok sayılır
            }
            return next;
        });
    }, []);

    // Mevcut Ünite
    const currentUnit: ElifbaUnit = useMemo(() => {
        return ELIFBA_UNITS.find((u) => u.id === selectedUnitId) || CUZ_LESSONS[0];
    }, [selectedUnitId]);

    // Ünite değiştiğinde not açılımını sıfırla
    useEffect(() => {
        setShowAllNotes(false);
    }, [currentUnit.id]);

    // URL parametreleri ile doğrudan ders ve mod açma (?unit=cuz5&mode=single)
    useEffect(() => {
        if (typeof window === 'undefined') return;
        const params = new URLSearchParams(window.location.search);
        const unitParam = params.get('unit');
        const modeParam = params.get('mode');
        const tabParam = params.get('tab');
        const itemParam = params.get('item');
        const practiceParam = params.get('practice');

        if (practiceParam) {
            setSelectedUnitId(practiceParam);
            setIsPracticeOpen(true);
        }

        if (unitParam) {
            setSelectedUnitId(unitParam);
            const isDua = NAMAZ_DUALARI.some((d) => d.id === unitParam);
            if (isDua) {
                setActiveTab('dua');
            } else if (unitParam === 'classic') {
                setActiveTab('classic');
            } else {
                setActiveTab('cuz');
            }
        }
        if (tabParam === 'cuz' || tabParam === 'dua' || tabParam === 'classic') {
            setActiveTab(tabParam);
        }
        if (modeParam === 'single' || modeParam === 'grid') {
            setViewMode(modeParam);
        }
        if (itemParam && !isNaN(parseInt(itemParam, 10))) {
            setSelectedItemIndex(Math.max(0, parseInt(itemParam, 10)));
        }
    }, []);

    // Filtrelenmiş Üniteler
    const filteredUnits = useMemo(() => {
        const pool = activeTab === 'dua' ? NAMAZ_DUALARI : CUZ_LESSONS;
        const normalized = lessonSearch.trim().toLocaleLowerCase('tr');

        return pool.filter((u) => {
            const matchesCategory = categoryFilter === 'all' || u.category === categoryFilter;
            if (!matchesCategory) return false;
            if (!normalized) return true;
            return (
                u.title.toLocaleLowerCase('tr').includes(normalized) ||
                u.description.toLocaleLowerCase('tr').includes(normalized) ||
                String(u.number).includes(normalized)
            );
        });
    }, [activeTab, categoryFilter, lessonSearch]);

    // Geçerli aktif öğe
    const currentItem = useMemo(() => {
        if (!currentUnit.items || currentUnit.items.length === 0) return null;
        const idx = Math.min(Math.max(0, selectedItemIndex), currentUnit.items.length - 1);
        return currentUnit.items[idx];
    }, [currentUnit, selectedItemIndex]);

    const currentListenedCount = (listenedMap[currentUnit.id] || []).length;

    // Tekli harf (cuz1) ve Kelimeler (cuz2+) için taşmayan güvenli çarpan
    const isSingleLetter = currentUnit.id === 'cuz1';
    const effectiveScale = useMemo(() => {
        if (isFullscreen) {
            if (isSingleLetter) {
                const base = { normal: 0.98, large: 1.1, huge: 1.18, max: 1.25 }[sizePreset];
                return Math.min(Math.max(base + fineTune * 0.04, 0.85), 1.26);
            }
            const base = { normal: 0.82, large: 0.92, huge: 1.02, max: 1.12 }[sizePreset];
            return Math.min(Math.max(base + fineTune * 0.03, 0.7), 1.15);
        }

        if (isSingleLetter) {
            const base = { normal: 1.55, large: 1.9, huge: 2.15, max: 2.35 }[sizePreset];
            return Math.min(Math.max(base + fineTune * 0.08, 1.2), 2.4);
        }
        const base = { normal: 0.92, large: 1.05, huge: 1.18, max: 1.3 }[sizePreset];
        return Math.min(Math.max(base + fineTune * 0.05, 0.78), 1.35);
    }, [isFullscreen, isSingleLetter, sizePreset, fineTune]);

    const getItemAccent = useCallback((index: number) => {
        return CARD_ACCENTS[index % CARD_ACCENTS.length];
    }, []);

    // Sekme değişimi
    const handleTabChange = (tab: 'cuz' | 'dua' | 'classic') => {
        setActiveTab(tab);
        setCategoryFilter('all');
        setLessonSearch('');
        setShowAllUnitsPanel(false);
        setIsPlayingAll(false);
        setIsAutoAdvance(false);
        if (tab === 'cuz') {
            setSelectedUnitId('cuz1');
            setSelectedItemIndex(0);
        } else if (tab === 'dua') {
            setSelectedUnitId('dua1');
            setSelectedItemIndex(0);
        }
    };

    const selectUnit = useCallback((unitId: string) => {
        setSelectedUnitId(unitId);
        setSelectedItemIndex(0);
        setIsPlayingAll(false);
        setIsAutoAdvance(false);
        setShowAllUnitsPanel(false);
    }, []);

    // Ses Çalma Fonksiyonu
    const playAudio = useCallback(
        (audioUrl: string, itemIdx?: number, onEndCallback?: () => void) => {
            if (!audioUrl) return;

            if (audioRef.current) {
                audioRef.current.pause();
                audioRef.current.currentTime = 0;
            }

            const audio = new Audio(audioUrl);
            audio.playbackRate = playbackRate;
            audioRef.current = audio;
            setCurrentlyPlayingAudio(audioUrl);

            if (itemIdx !== undefined) {
                setSelectedItemIndex(itemIdx);
                markItemListened(currentUnit.id, itemIdx);
            }

            audio.play().catch((e) => {
                console.warn('Ses çalma hatası:', e);
            });

            audio.onended = () => {
                setCurrentlyPlayingAudio(null);
                if (onEndCallback) {
                    onEndCallback();
                }
            };
        },
        [playbackRate, currentUnit.id, markItemListened]
    );

    // Tek Tek Okuma Modunda Önceki / Sonraki Harfe Geçiş
    const handleNextItem = useCallback(() => {
        if (!currentUnit.items.length) return;
        const nextIdx = (selectedItemIndex + 1) % currentUnit.items.length;
        setSelectedItemIndex(nextIdx);
        const nextItem = currentUnit.items[nextIdx];
        if (nextItem) playAudio(nextItem.audio, nextIdx);
    }, [currentUnit.items, selectedItemIndex, playAudio]);

    const handlePrevItem = useCallback(() => {
        if (!currentUnit.items.length) return;
        const prevIdx = (selectedItemIndex - 1 + currentUnit.items.length) % currentUnit.items.length;
        setSelectedItemIndex(prevIdx);
        const prevItem = currentUnit.items[prevIdx];
        if (prevItem) playAudio(prevItem.audio, prevIdx);
    }, [currentUnit.items, selectedItemIndex, playAudio]);

    // Otomatik İlerleme (Tek Tek Okuma Modu)
    useEffect(() => {
        if (!isAutoAdvance || viewMode !== 'single') {
            if (autoTimerRef.current) clearTimeout(autoTimerRef.current);
            return;
        }

        if (!currentItem) return;

        playAudio(currentItem.audio, selectedItemIndex, () => {
            if (!isAutoAdvance) return;
            autoTimerRef.current = setTimeout(() => {
                if (selectedItemIndex < currentUnit.items.length - 1) {
                    setSelectedItemIndex((prev) => prev + 1);
                } else {
                    setIsAutoAdvance(false);
                }
            }, autoDelay);
        });

        return () => {
            if (autoTimerRef.current) clearTimeout(autoTimerRef.current);
        };
    }, [isAutoAdvance, viewMode, selectedItemIndex, currentUnit.items.length, autoDelay, currentItem, playAudio]);

    // Izgara Modu Sırayla Otomatik Çalma
    useEffect(() => {
        if (!isPlayingAll || viewMode === 'single') {
            return;
        }

        let isCancelled = false;
        let currentIndex = selectedItemIndex;

        const playNext = () => {
            if (isCancelled || !isPlayingAll) return;
            if (currentIndex >= currentUnit.items.length) {
                setIsPlayingAll(false);
                setCurrentlyPlayingAudio(null);
                return;
            }

            const item = currentUnit.items[currentIndex];
            setSelectedItemIndex(currentIndex);
            setCurrentlyPlayingAudio(item.audio);
            markItemListened(currentUnit.id, currentIndex);

            const audio = new Audio(item.audio);
            audio.playbackRate = playbackRate;
            audioRef.current = audio;

            audio.play().catch(() => {
                if (!isCancelled) {
                    currentIndex++;
                    setTimeout(playNext, 400);
                }
            });

            audio.onended = () => {
                if (!isCancelled && isPlayingAll) {
                    currentIndex++;
                    setTimeout(playNext, 350);
                }
            };
        };

        playNext();

        return () => {
            isCancelled = true;
            if (audioRef.current) {
                audioRef.current.pause();
                audioRef.current.currentTime = 0;
            }
        };
    }, [isPlayingAll, viewMode, currentUnit, playbackRate, markItemListened]);

    // Tam Ekran Aç / Kapa
    const toggleFullscreen = useCallback(() => {
        if (!document.fullscreenElement) {
            playerContainerRef.current?.requestFullscreen?.().catch(() => {});
            setIsFullscreen(true);
        } else {
            document.exitFullscreen?.().catch(() => {});
            setIsFullscreen(false);
        }
    }, []);

    useEffect(() => {
        const handleFullscreenChange = () => {
            const isDocFs = !!document.fullscreenElement;
            const isWinFs =
                typeof window !== 'undefined' &&
                window.innerHeight === window.screen.height &&
                window.innerWidth === window.screen.width;
            setIsFullscreen(isDocFs || isWinFs);
            setFineTune(0);
        };
        document.addEventListener('fullscreenchange', handleFullscreenChange);
        window.addEventListener('resize', handleFullscreenChange);
        return () => {
            document.removeEventListener('fullscreenchange', handleFullscreenChange);
            window.removeEventListener('resize', handleFullscreenChange);
        };
    }, []);

    // Klavye Kısayolları
    useEffect(() => {
        const handleKeyDown = (e: KeyboardEvent) => {
            if (['INPUT', 'TEXTAREA', 'SELECT'].includes((e.target as HTMLElement)?.tagName)) return;

            if (e.key === ' ' || e.code === 'Space') {
                e.preventDefault();
                const item = currentUnit.items[selectedItemIndex];
                if (item) playAudio(item.audio, selectedItemIndex);
            } else if (e.key === 'ArrowRight') {
                e.preventDefault();
                handleNextItem();
            } else if (e.key === 'ArrowLeft') {
                e.preventDefault();
                handlePrevItem();
            } else if (e.key === 'f' || e.key === 'F') {
                e.preventDefault();
                toggleFullscreen();
            } else if (e.key === 'm' || e.key === 'M') {
                e.preventDefault();
                setViewMode((prev) => (prev === 'grid' ? 'single' : 'grid'));
            } else if (e.key === 'o' || e.key === 'O' || e.key === 'a' || e.key === 'A') {
                e.preventDefault();
                if (viewMode === 'single') {
                    setIsAutoAdvance((prev) => !prev);
                }
            } else if (e.key === '+' || e.key === '=') {
                e.preventDefault();
                setFineTune((prev) => Math.min(prev + 1, 2));
            } else if (e.key === '-' || e.key === '_') {
                e.preventDefault();
                setFineTune((prev) => Math.max(prev - 1, -2));
            } else if (e.key === '0') {
                e.preventDefault();
                setSizePreset('large');
                setFineTune(0);
            }
        };

        window.addEventListener('keydown', handleKeyDown);
        return () => window.removeEventListener('keydown', handleKeyDown);
    }, [currentUnit, selectedItemIndex, playAudio, toggleFullscreen, handleNextItem, handlePrevItem, viewMode]);

    // Sonraki / Önceki Ders
    const currentUnitIndex = useMemo(() => {
        const list = activeTab === 'dua' ? NAMAZ_DUALARI : CUZ_LESSONS;
        return list.findIndex((u) => u.id === currentUnit.id);
    }, [activeTab, currentUnit.id]);

    const handlePrevUnit = () => {
        const list = activeTab === 'dua' ? NAMAZ_DUALARI : CUZ_LESSONS;
        if (currentUnitIndex > 0) {
            selectUnit(list[currentUnitIndex - 1].id);
        }
    };

    const handleNextUnit = () => {
        const list = activeTab === 'dua' ? NAMAZ_DUALARI : CUZ_LESSONS;
        if (currentUnitIndex < list.length - 1) {
            selectUnit(list[currentUnitIndex + 1].id);
        }
    };

    const cyclePlaybackRate = () => {
        setPlaybackRate((prev) => (prev === 1 ? 0.8 : prev === 0.8 ? 1.2 : 1));
    };

    const currentSingleAccent = getItemAccent(selectedItemIndex);
    const notesToShow = showAllNotes ? currentUnit.notes || [] : (currentUnit.notes || []).slice(0, 4);

    return (
        <div
            className={cn(
                'min-h-[100dvh] flex flex-col font-sans overflow-x-hidden relative transition-colors duration-300',
                isDark
                    ? 'bg-gradient-to-b from-[#0b1220] via-[#101b30] to-[#090e18] text-slate-100'
                    : 'bg-gradient-to-b from-[#eff6ff] via-[#f7faff] to-[#eef2ff] text-slate-900'
            )}
        >
            {/* Ferah Pastel Arka Plan Işıkları */}
            {!isDark && (
                <div className="fixed inset-0 pointer-events-none z-0 overflow-hidden">
                    <div className="absolute -top-36 left-1/3 w-[520px] h-[360px] bg-sky-200/45 rounded-full blur-[110px]" />
                    <div className="absolute top-1/3 -right-28 w-[380px] h-[380px] bg-violet-200/35 rounded-full blur-[110px]" />
                    <div className="absolute bottom-0 -left-24 w-[360px] h-[320px] bg-emerald-200/30 rounded-full blur-[100px]" />
                </div>
            )}

            {/* ════════ STICKY ÜST BAR ════════ */}
            <header
                className={cn(
                    'sticky top-0 z-40 w-full backdrop-blur-2xl border-b transition-colors',
                    isDark
                        ? 'bg-[#0b1220]/90 border-white/10'
                        : 'bg-white/85 border-slate-200/80 shadow-[0_2px_12px_-4px_rgba(15,23,42,0.06)]'
                )}
            >
                <div className="w-full max-w-7xl mx-auto px-3 sm:px-6 lg:px-8 py-2.5 flex flex-wrap items-center justify-between gap-2.5">
                    {/* Sol: Geri + İkon + Başlık */}
                    <div className="flex items-center gap-2 sm:gap-3 min-w-0">
                        <Link
                            href="/"
                            aria-label="Ana Sayfaya Dön"
                            className={cn(
                                'w-9 h-9 sm:w-10 sm:h-10 rounded-xl border-2 border-b-[3px] flex items-center justify-center shrink-0 transition-all active:translate-y-[1px]',
                                isDark
                                    ? 'bg-slate-900 border-white/15 border-b-black text-slate-200 hover:bg-slate-800'
                                    : 'bg-white border-slate-200 border-b-slate-300 text-slate-600 hover:text-slate-900 hover:bg-slate-50'
                            )}
                        >
                            <ArrowLeft className="h-4 w-4 sm:h-5 sm:w-5" />
                        </Link>
                        <div className="w-9 h-9 sm:w-10 sm:h-10 rounded-xl bg-gradient-to-br from-sky-500 to-indigo-600 flex items-center justify-center shadow-sm shadow-sky-500/25 shrink-0 text-white">
                            <BookOpen className="w-4 h-4 sm:w-5 sm:h-5" />
                        </div>
                        <div className="min-w-0">
                            <div className="flex items-center gap-1.5">
                                <h1 className={cn('font-headline font-black text-sm sm:text-lg truncate leading-tight', isDark ? 'text-white' : 'text-slate-900')}>
                                    İnteraktif Elifba &amp; Dualar
                                </h1>
                                <span className="hidden sm:inline-flex items-center px-2 py-0.5 rounded-lg text-[10px] font-black bg-emerald-100 text-emerald-700 border border-emerald-200">
                                    36 Adım
                                </span>
                            </div>
                            <p className={cn('text-[11px] font-semibold truncate', isDark ? 'text-slate-400' : 'text-slate-500')}>
                                28 Cüz Dersi • 8 Namaz Duası • Sesli Okuma
                            </p>
                        </div>
                    </div>

                    {/* Orta: Kompakt Sekme Seçici */}
                    <div
                        className={cn(
                            'flex items-center gap-1 p-1 rounded-2xl border-2 order-3 lg:order-2 w-full lg:w-auto justify-center',
                            isDark ? 'bg-slate-900 border-white/10' : 'bg-slate-100/90 border-slate-200'
                        )}
                    >
                        <button
                            type="button"
                            onClick={() => handleTabChange('cuz')}
                            className={cn(
                                'flex-1 lg:flex-none justify-center px-3 sm:px-4 py-1.5 rounded-xl text-xs font-extrabold transition-all flex items-center gap-1.5 cursor-pointer whitespace-nowrap',
                                activeTab === 'cuz'
                                    ? 'bg-gradient-to-r from-sky-500 to-indigo-600 text-white shadow-sm'
                                    : isDark
                                    ? 'text-slate-400 hover:text-white'
                                    : 'text-slate-600 hover:text-slate-900'
                            )}
                        >
                            <BookOpen className="w-3.5 h-3.5 shrink-0" />
                            <span>Elifba (28)</span>
                        </button>
                        <button
                            type="button"
                            onClick={() => handleTabChange('dua')}
                            className={cn(
                                'flex-1 lg:flex-none justify-center px-3 sm:px-4 py-1.5 rounded-xl text-xs font-extrabold transition-all flex items-center gap-1.5 cursor-pointer whitespace-nowrap',
                                activeTab === 'dua'
                                    ? 'bg-gradient-to-r from-rose-500 to-pink-600 text-white shadow-sm'
                                    : isDark
                                    ? 'text-slate-400 hover:text-white'
                                    : 'text-slate-600 hover:text-slate-900'
                            )}
                        >
                            <Sparkles className="w-3.5 h-3.5 shrink-0" />
                            <span>Dualar (8)</span>
                        </button>
                        <button
                            type="button"
                            onClick={() => handleTabChange('classic')}
                            className={cn(
                                'flex-1 lg:flex-none justify-center px-3 sm:px-3.5 py-1.5 rounded-xl text-xs font-extrabold transition-all flex items-center gap-1.5 cursor-pointer whitespace-nowrap',
                                activeTab === 'classic'
                                    ? 'bg-slate-800 text-white shadow-sm'
                                    : isDark
                                    ? 'text-slate-400 hover:text-white'
                                    : 'text-slate-600 hover:text-slate-900'
                            )}
                            title="Klasik Etkileşimli Sürüm"
                        >
                            <ExternalLink className="w-3 h-3 shrink-0" />
                            <span>Klasik</span>
                        </button>
                    </div>

                    {/* Sağ: Macera + Tema + Öğretmen Takip */}
                    <div className="flex items-center gap-1.5 sm:gap-2 order-2 lg:order-3 shrink-0">
                        <Link
                            href="/elifba/macera"
                            className="inline-flex items-center gap-1.5 h-9 px-3 rounded-xl bg-gradient-to-r from-amber-400 to-orange-500 hover:from-amber-500 hover:to-orange-600 text-slate-950 font-black text-xs border-2 border-amber-500 border-b-[3px] border-b-amber-700 shadow-sm transition-all active:translate-y-[1px] whitespace-nowrap"
                            title="19 Aşamalı Elifba Macerası"
                        >
                            <Compass className="w-3.5 h-3.5 shrink-0" />
                            <span className="hidden sm:inline">Elifba Macerası</span>
                            <span className="sm:hidden">Macera</span>
                        </Link>

                        {isTeacher && (
                            <Link
                                href="/teacher/quran-tracker"
                                className="inline-flex items-center gap-1.5 h-9 px-3 rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white font-extrabold text-xs border-2 border-emerald-700 border-b-[3px] border-b-emerald-900 shadow-sm transition-all active:translate-y-[1px] whitespace-nowrap"
                            >
                                <GraduationCap className="w-3.5 h-3.5 shrink-0" />
                                <span className="hidden md:inline">Takip Tablosu</span>
                            </Link>
                        )}

                        <button
                            type="button"
                            onClick={() => setAmbianceTheme((prev) => (prev === 'dark' ? 'light' : 'dark'))}
                            className={cn(
                                'w-9 h-9 rounded-xl border-2 border-b-[3px] flex items-center justify-center transition-all cursor-pointer active:translate-y-[1px]',
                                isDark
                                    ? 'bg-slate-900 border-white/15 border-b-black text-amber-300 hover:bg-slate-800'
                                    : 'bg-white border-slate-200 border-b-slate-300 text-slate-600 hover:text-slate-900 hover:bg-slate-50'
                            )}
                            title={isDark ? 'Aydınlık Tema' : 'Akıllı Tahta Koyu Modu'}
                            aria-label={isDark ? 'Aydınlık Tema' : 'Akıllı Tahta Koyu Modu'}
                        >
                            {isDark ? <Sun className="w-4 h-4" /> : <Moon className="w-4 h-4" />}
                        </button>
                    </div>
                </div>
            </header>

            {/* ════════ KLASİK SÜRÜM MODU ════════ */}
            {activeTab === 'classic' ? (
                <main className="flex-1 flex flex-col p-3.5 sm:p-6 max-w-7xl mx-auto w-full relative z-10 gap-3">
                    <div
                        className={cn(
                            'p-3 sm:p-4 rounded-2xl border-2 flex flex-wrap items-center justify-between gap-2 shadow-sm',
                            isDark ? 'bg-slate-900/80 border-white/10 text-slate-300' : 'bg-white border-slate-200 text-slate-600'
                        )}
                    >
                        <div className="flex items-center gap-2 text-xs sm:text-sm font-semibold">
                            <Info className="w-4 h-4 text-sky-500 shrink-0" />
                            <span>Klasik web sürümü orijinal formatında sunulmaktadır.</span>
                        </div>
                        <a
                            href="/elifba/elifba.htm"
                            target="_blank"
                            rel="noreferrer"
                            className="text-xs font-extrabold text-sky-600 hover:underline flex items-center gap-1"
                        >
                            Yeni Sekmede Aç <ExternalLink className="w-3.5 h-3.5" />
                        </a>
                    </div>
                    <div
                        className={cn(
                            'flex-1 rounded-3xl overflow-hidden border-2 shadow-sm bg-white min-h-[75vh]',
                            isDark ? 'border-white/10' : 'border-slate-200'
                        )}
                    >
                        <iframe
                            src="/elifba/elifba.htm"
                            title="Orijinal Elifba Web Uygulaması"
                            className="w-full h-full border-none min-h-[75vh]"
                        />
                    </div>
                </main>
            ) : (
                /* ════════ MODERN İNTERAKTİF ELİFBA & DUALAR PORTALI ════════ */
                <main
                    className={cn(
                        'flex-1 flex flex-col mx-auto w-full relative z-10 transition-all',
                        viewMode === 'single'
                            ? 'max-w-7xl px-2.5 sm:px-6 py-2.5 sm:py-3 h-[calc(100dvh-4.25rem)] min-h-[480px] overflow-hidden justify-between'
                            : 'max-w-7xl px-3.5 sm:px-6 lg:px-8 pt-4 sm:pt-5 pb-12 gap-4 sm:gap-5'
                    )}
                >
                    {/* 1. ÜNİTE / DERS SEÇİM KARTI (IZGARA MODU) */}
                    {viewMode === 'grid' && (
                        <section
                            className={cn(
                                'rounded-3xl border-2 border-b-[5px] p-3.5 sm:p-4 shadow-sm space-y-3',
                                isDark
                                    ? 'bg-slate-900/80 border-white/10 border-b-black/60'
                                    : 'bg-white border-slate-200/90 border-b-slate-300/80'
                            )}
                        >
                            {/* Üst Satır: Kategori Filtreleri (Elifba) + Arama + Tüm Dersler Aç/Kapa */}
                            <div className="flex flex-col md:flex-row md:items-center justify-between gap-2.5">
                                {activeTab === 'cuz' ? (
                                    <div className="flex items-center gap-1.5 overflow-x-auto pb-1 md:pb-0 no-scrollbar">
                                        <button
                                            type="button"
                                            onClick={() => setCategoryFilter('all')}
                                            className={cn(
                                                'px-3 py-1.5 rounded-xl text-xs font-extrabold transition-all shrink-0 cursor-pointer border-2 border-b-[3px]',
                                                categoryFilter === 'all'
                                                    ? 'bg-gradient-to-r from-sky-500 to-blue-600 border-sky-600 border-b-blue-800 text-white shadow-sm'
                                                    : isDark
                                                    ? 'bg-slate-950 border-white/10 text-slate-400 hover:text-white'
                                                    : 'bg-white border-slate-200 border-b-slate-300 text-slate-600 hover:bg-slate-50'
                                            )}
                                        >
                                            Tümü (28)
                                        </button>
                                        {Object.entries(ELIFBA_CATEGORY_META)
                                            .filter(([cat]) => cat !== 'dualar')
                                            .map(([cat, meta]) => (
                                                <button
                                                    key={cat}
                                                    type="button"
                                                    onClick={() => setCategoryFilter(cat)}
                                                    className={cn(
                                                        'px-3 py-1.5 rounded-xl text-xs font-extrabold transition-all shrink-0 cursor-pointer border-2 border-b-[3px]',
                                                        categoryFilter === cat
                                                            ? 'bg-gradient-to-r from-emerald-500 to-teal-600 border-emerald-600 border-b-teal-800 text-white shadow-sm'
                                                            : isDark
                                                            ? 'bg-slate-950 border-white/10 text-slate-400 hover:text-white'
                                                            : 'bg-white border-slate-200 border-b-slate-300 text-slate-600 hover:bg-slate-50'
                                                    )}
                                                >
                                                    {meta.label}
                                                </button>
                                            ))}
                                    </div>
                                ) : (
                                    <div className="flex items-center gap-2 text-xs sm:text-sm font-black text-rose-600">
                                        <Sparkles className="w-4 h-4" />
                                        <span>Namaz Duaları ve Sureler (8 Bölüm)</span>
                                    </div>
                                )}

                                <div className="flex items-center gap-2">
                                    <div
                                        className={cn(
                                            'relative flex-1 sm:w-56 flex items-center rounded-xl border-2 px-3 py-1.5 transition-colors',
                                            isDark
                                                ? 'bg-slate-950 border-white/10 focus-within:border-sky-500'
                                                : 'bg-slate-50 border-slate-200 focus-within:border-sky-400 focus-within:bg-white'
                                        )}
                                    >
                                        <Search className="w-3.5 h-3.5 text-slate-400 mr-2 shrink-0" />
                                        <input
                                            type="text"
                                            value={lessonSearch}
                                            onChange={(e) => setLessonSearch(e.target.value)}
                                            placeholder={activeTab === 'dua' ? 'Dua ara...' : 'Ders ara (cezm, med...)'}
                                            className={cn(
                                                'bg-transparent border-none outline-none w-full text-xs font-semibold',
                                                isDark ? 'text-white placeholder-slate-500' : 'text-slate-900 placeholder-slate-400'
                                            )}
                                        />
                                        {lessonSearch && (
                                            <button
                                                type="button"
                                                onClick={() => setLessonSearch('')}
                                                aria-label="Aramayı temizle"
                                                className="ml-1 text-slate-400 hover:text-slate-700 cursor-pointer"
                                            >
                                                <X className="w-3.5 h-3.5" />
                                            </button>
                                        )}
                                    </div>

                                    <button
                                        type="button"
                                        onClick={() => setShowAllUnitsPanel((prev) => !prev)}
                                        className={cn(
                                            'inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl text-xs font-extrabold border-2 border-b-[3px] shrink-0 transition-all cursor-pointer',
                                            showAllUnitsPanel
                                                ? 'bg-slate-900 border-slate-900 border-b-slate-950 text-white'
                                                : isDark
                                                ? 'bg-slate-950 border-white/15 border-b-black text-slate-200 hover:bg-slate-800'
                                                : 'bg-white border-slate-200 border-b-slate-300 text-slate-700 hover:bg-slate-50'
                                        )}
                                    >
                                        <LayoutGrid className="w-3.5 h-3.5" />
                                        <span>{showAllUnitsPanel ? 'Listeyi Gizle' : `Tüm Liste (${filteredUnits.length})`}</span>
                                        {showAllUnitsPanel ? <ChevronUp className="w-3.5 h-3.5" /> : <ChevronDown className="w-3.5 h-3.5" />}
                                    </button>
                                </div>
                            </div>

                            {/* Genişletilebilir Tüm Dersler Grid Seçici veya Kompakt Yatay Şerit */}
                            {showAllUnitsPanel ? (
                                <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-2 pt-1 max-h-72 overflow-y-auto pr-1">
                                    {filteredUnits.map((u) => {
                                        const isCurrent = u.id === currentUnit.id;
                                        const listened = (listenedMap[u.id] || []).length;
                                        return (
                                            <button
                                                key={u.id}
                                                type="button"
                                                onClick={() => selectUnit(u.id)}
                                                className={cn(
                                                    'flex items-center justify-between p-2.5 rounded-2xl border-2 text-left transition-all cursor-pointer',
                                                    isCurrent
                                                        ? activeTab === 'dua'
                                                            ? 'bg-rose-50 border-rose-400 text-rose-950 shadow-sm'
                                                            : 'bg-sky-50 border-sky-400 text-sky-950 shadow-sm'
                                                        : isDark
                                                        ? 'bg-slate-950/70 border-white/10 text-slate-300 hover:border-white/25'
                                                        : 'bg-slate-50/70 border-slate-200 text-slate-700 hover:bg-white hover:border-slate-300'
                                                )}
                                            >
                                                <div className="min-w-0 pr-2">
                                                    <div className="text-[10px] font-black uppercase tracking-wider opacity-65">
                                                        {activeTab === 'dua' ? `${u.number}. Dua` : `${u.number}. Ders`}
                                                    </div>
                                                    <div className="text-xs font-extrabold truncate">
                                                        {u.title.replace(/^Ders \d+:\s*/, '')}
                                                    </div>
                                                </div>
                                                <div className="flex items-center gap-1 shrink-0">
                                                    {listened > 0 && (
                                                        <span className="px-1.5 py-0.5 rounded-md text-[10px] font-black bg-emerald-100 text-emerald-700">
                                                            {listened}/{u.itemCount}
                                                        </span>
                                                    )}
                                                    <span className="px-1.5 py-0.5 rounded-md text-[10px] font-bold bg-white/80 text-slate-600 border border-slate-200">
                                                        {u.itemCount}
                                                    </span>
                                                </div>
                                            </button>
                                        );
                                    })}
                                </div>
                            ) : (
                                <div className="flex items-center gap-1.5 overflow-x-auto pb-1 no-scrollbar">
                                    {filteredUnits.length === 0 ? (
                                        <p className="text-xs font-semibold text-slate-500 py-1">
                                            Aramanızla eşleşen ders bulunamadı.
                                        </p>
                                    ) : (
                                        filteredUnits.map((u) => {
                                            const isCurrent = u.id === currentUnit.id;
                                            const unitDone = (listenedMap[u.id] || []).length >= u.itemCount && u.itemCount > 0;
                                            return (
                                                <button
                                                    key={u.id}
                                                    type="button"
                                                    onClick={() => selectUnit(u.id)}
                                                    className={cn(
                                                        'px-3 py-1.5 rounded-xl flex items-center gap-1.5 text-xs font-extrabold transition-all shrink-0 border-2 cursor-pointer select-none',
                                                        isCurrent
                                                            ? activeTab === 'dua'
                                                                ? 'bg-gradient-to-r from-rose-500 to-pink-600 text-white border-rose-600 shadow-sm'
                                                                : 'bg-gradient-to-r from-sky-500 to-indigo-600 text-white border-sky-600 shadow-sm'
                                                            : isDark
                                                            ? 'bg-slate-950/80 border-white/10 text-slate-300 hover:border-white/30 hover:text-white'
                                                            : 'bg-slate-50 border-slate-200 text-slate-700 hover:bg-white hover:border-slate-300'
                                                    )}
                                                >
                                                    <span className="font-mono text-[10px] opacity-80">#{u.number}</span>
                                                    <span className="truncate max-w-[155px]">{u.title.replace(/^Ders \d+:\s*/, '')}</span>
                                                    {unitDone && <Check className="w-3 h-3 text-emerald-400 shrink-0" />}
                                                    <span
                                                        className={cn(
                                                            'text-[10px] px-1.5 py-0.2 rounded-md font-bold',
                                                            isCurrent
                                                                ? 'bg-white/20 text-white'
                                                                : isDark
                                                                ? 'bg-white/10 text-slate-300'
                                                                : 'bg-white text-slate-500 border border-slate-200'
                                                        )}
                                                    >
                                                        {u.itemCount}
                                                    </span>
                                                </button>
                                            );
                                        })
                                    )}
                                </div>
                            )}
                        </section>
                    )}

                    {/* 2. AKTİF DERS OYNATICI SAHNESİ */}
                    <section
                        ref={playerContainerRef}
                        className={cn(
                            'transition-all duration-300 relative flex flex-col justify-between',
                            viewMode === 'single'
                                ? 'flex-1 min-h-0 h-full p-2.5 sm:p-4 rounded-3xl border-2 border-b-[5px] shadow-md overflow-hidden gap-2.5'
                                : 'rounded-3xl border-2 border-b-[5px] p-3.5 sm:p-5 shadow-sm gap-4',
                            isDark
                                ? isFullscreen
                                    ? 'bg-[#0f172a] border-white/15'
                                    : 'bg-[#0f172a]/95 border-white/15 border-b-black/70'
                                : isFullscreen
                                ? 'bg-[#f4f8ff] border-slate-200'
                                : 'bg-white border-slate-200/90 border-b-slate-300/80',
                            isFullscreen && 'fixed inset-0 z-50 rounded-none max-w-none max-h-none h-[100dvh] w-screen p-3 sm:p-5 overflow-hidden'
                        )}
                    >
                        {/* IZGARA MODU ÜST BAŞLIK VE KONTROLLER */}
                        {viewMode === 'grid' && (
                            <div
                                className={cn(
                                    'flex flex-col xl:flex-row xl:items-center justify-between gap-3 border-b pb-3.5 shrink-0',
                                    isDark ? 'border-white/10' : 'border-slate-100'
                                )}
                            >
                                {/* Sol: Önceki/Sonraki + Ders Başlığı */}
                                <div className="flex items-start sm:items-center gap-2.5 min-w-0">
                                    <div className="flex items-center gap-1 shrink-0">
                                        <Button
                                            variant="outline"
                                            size="sm"
                                            onClick={handlePrevUnit}
                                            disabled={currentUnitIndex <= 0}
                                            className={cn(
                                                'h-9 w-9 p-0 rounded-xl border-2 border-b-[3px] disabled:opacity-35',
                                                isDark
                                                    ? 'border-white/15 bg-white/5 text-slate-200 hover:bg-white/10'
                                                    : 'border-slate-200 border-b-slate-300 bg-white text-slate-700 hover:bg-slate-50'
                                            )}
                                            title="Önceki Ders"
                                            aria-label="Önceki Ders"
                                        >
                                            <ChevronLeft className="w-4 h-4" />
                                        </Button>
                                        <Button
                                            variant="outline"
                                            size="sm"
                                            onClick={handleNextUnit}
                                            disabled={currentUnitIndex >= (activeTab === 'dua' ? NAMAZ_DUALARI.length - 1 : CUZ_LESSONS.length - 1)}
                                            className={cn(
                                                'h-9 w-9 p-0 rounded-xl border-2 border-b-[3px] disabled:opacity-35',
                                                isDark
                                                    ? 'border-white/15 bg-white/5 text-slate-200 hover:bg-white/10'
                                                    : 'border-slate-200 border-b-slate-300 bg-white text-slate-700 hover:bg-slate-50'
                                            )}
                                            title="Sonraki Ders"
                                            aria-label="Sonraki Ders"
                                        >
                                            <ChevronRight className="w-4 h-4" />
                                        </Button>
                                    </div>

                                    <div className="min-w-0 flex-1">
                                        <div className="flex flex-wrap items-center gap-2">
                                            <h2 className={cn('text-base sm:text-xl font-headline font-black truncate', isDark ? 'text-white' : 'text-slate-900')}>
                                                {currentUnit.title}
                                            </h2>
                                            <Badge
                                                className={cn(
                                                    'text-[11px] font-extrabold px-2 py-0.5 rounded-lg border',
                                                    currentUnit.type === 'dua'
                                                        ? 'bg-rose-50 text-rose-700 border-rose-200'
                                                        : 'bg-sky-50 text-sky-700 border-sky-200'
                                                )}
                                            >
                                                {currentUnit.itemCount} Öğe
                                            </Badge>
                                            {currentListenedCount > 0 && (
                                                <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-lg text-[11px] font-extrabold bg-emerald-50 text-emerald-700 border border-emerald-200">
                                                    <CheckCircle2 className="w-3 h-3" />
                                                    {currentListenedCount}/{currentUnit.itemCount} Dinlendi
                                                </span>
                                            )}
                                        </div>
                                        <p className={cn('text-xs mt-0.5 line-clamp-2 max-w-2xl font-medium', isDark ? 'text-slate-400' : 'text-slate-500')}>
                                            {currentUnit.description}
                                        </p>
                                    </div>
                                </div>

                                {/* Sağ: Ana Eylem Butonları */}
                                <div className="flex flex-wrap items-center gap-1.5 sm:gap-2 shrink-0">
                                    <button
                                        type="button"
                                        onClick={cyclePlaybackRate}
                                        className={cn(
                                            'h-9 px-2.5 rounded-xl border-2 border-b-[3px] text-xs font-extrabold inline-flex items-center gap-1 cursor-pointer transition-all active:translate-y-[1px]',
                                            isDark
                                                ? 'bg-slate-800 border-white/15 border-b-black text-slate-200'
                                                : 'bg-white border-slate-200 border-b-slate-300 text-slate-700 hover:bg-slate-50'
                                        )}
                                        title="Ses Okuma Hızını Değiştir"
                                    >
                                        <Gauge className="w-3.5 h-3.5 text-sky-500" />
                                        <span>{playbackRate}x</span>
                                    </button>

                                    <Button
                                        size="sm"
                                        onClick={() => setIsPlayingAll((prev) => !prev)}
                                        className={cn(
                                            'h-9 px-3.5 font-extrabold text-xs rounded-xl border-2 border-b-[3px] transition-all cursor-pointer active:translate-y-[1px]',
                                            isPlayingAll
                                                ? 'bg-amber-400 hover:bg-amber-500 border-amber-500 border-b-amber-700 text-slate-950 animate-pulse'
                                                : 'bg-emerald-600 hover:bg-emerald-700 border-emerald-700 border-b-emerald-900 text-white'
                                        )}
                                    >
                                        {isPlayingAll ? (
                                            <>
                                                <Pause className="w-3.5 h-3.5 mr-1.5" /> Durdur
                                            </>
                                        ) : (
                                            <>
                                                <Play className="w-3.5 h-3.5 mr-1.5 fill-current" /> Sırayla Dinle
                                            </>
                                        )}
                                    </Button>

                                    <button
                                        type="button"
                                        onClick={() => {
                                            setViewMode('single');
                                            setIsPlayingAll(false);
                                            if (currentItem) playAudio(currentItem.audio, selectedItemIndex);
                                        }}
                                        className="h-9 px-3.5 rounded-xl text-xs font-extrabold transition-all flex items-center gap-1.5 cursor-pointer bg-gradient-to-r from-sky-500 to-indigo-600 hover:from-sky-600 hover:to-indigo-700 text-white border-2 border-sky-600 border-b-[3px] border-b-blue-800 active:translate-y-[1px]"
                                        title="Büyük kartta tek tek oku [M]"
                                    >
                                        <SquareChevronRight className="w-3.5 h-3.5" />
                                        <span>Tek Tek Oku</span>
                                    </button>

                                    <Button
                                        size="sm"
                                        onClick={() => setIsPracticeOpen(true)}
                                        className="h-9 px-3.5 rounded-xl bg-violet-600 hover:bg-violet-700 border-2 border-violet-700 border-b-[3px] border-b-violet-900 text-white text-xs font-extrabold transition-all flex items-center gap-1.5 cursor-pointer active:translate-y-[1px]"
                                        title="Bu adımı oyun ve alıştırma ile pekiştir"
                                    >
                                        <Gamepad2 className="w-3.5 h-3.5 shrink-0" />
                                        <span>Oyunla Pekiştir</span>
                                    </Button>

                                    <Button
                                        size="sm"
                                        variant="outline"
                                        onClick={() => setIsWorksheetPrintOpen(true)}
                                        className={cn(
                                            'h-9 px-3 rounded-xl border-2 border-b-[3px] text-xs font-extrabold transition-all flex items-center gap-1.5 cursor-pointer active:translate-y-[1px]',
                                            isDark
                                                ? 'border-amber-400/40 bg-amber-500/15 hover:bg-amber-500/25 text-amber-300'
                                                : 'border-amber-300 border-b-amber-400 bg-amber-50 hover:bg-amber-100 text-amber-900'
                                        )}
                                        title="A4 Çalışma Kağıdı Yazdır"
                                    >
                                        <Printer className="w-3.5 h-3.5" />
                                        <span className="hidden sm:inline">Yazdır</span>
                                    </Button>

                                    <Button
                                        variant="ghost"
                                        size="icon"
                                        onClick={toggleFullscreen}
                                        className={cn(
                                            'h-9 w-9 rounded-xl border-2 border-b-[3px] transition-colors',
                                            isDark
                                                ? 'border-white/15 bg-white/5 hover:bg-white/10 text-slate-300'
                                                : 'border-slate-200 border-b-slate-300 bg-white hover:bg-slate-50 text-slate-700'
                                        )}
                                        title="Tam Ekran / Akıllı Tahta Modu [F]"
                                        aria-label="Tam Ekran Modu"
                                    >
                                        {isFullscreen ? <Minimize2 className="w-4 h-4" /> : <Maximize2 className="w-4 h-4" />}
                                    </Button>
                                </div>
                            </div>
                        )}

                        {/* DUA ÖZEL BÖLÜMÜ: OKUNUŞ VE ANLAM KARTLARI */}
                        {viewMode === 'grid' && currentUnit.type === 'dua' && (currentUnit.meaning || currentUnit.pronunciation) && (
                            <div className="grid grid-cols-1 md:grid-cols-2 gap-3 shrink-0">
                                {currentUnit.pronunciation && (
                                    <div
                                        className={cn(
                                            'p-3.5 rounded-2xl border-2 space-y-1',
                                            isDark ? 'bg-slate-950/70 border-white/10' : 'bg-rose-50/60 border-rose-200/80'
                                        )}
                                    >
                                        <span className="text-[11px] font-black text-rose-600 uppercase tracking-wider flex items-center gap-1.5">
                                            <Sparkles className="w-3.5 h-3.5" /> Türkçe Okunuşu
                                        </span>
                                        <p className={cn('text-xs sm:text-sm font-semibold leading-relaxed italic', isDark ? 'text-slate-200' : 'text-slate-800')}>
                                            {currentUnit.pronunciation}
                                        </p>
                                    </div>
                                )}
                                {currentUnit.meaning && (
                                    <div
                                        className={cn(
                                            'p-3.5 rounded-2xl border-2 space-y-1',
                                            isDark ? 'bg-slate-950/70 border-white/10' : 'bg-emerald-50/60 border-emerald-200/80'
                                        )}
                                    >
                                        <span className="text-[11px] font-black text-emerald-700 uppercase tracking-wider flex items-center gap-1.5">
                                            <CheckCircle2 className="w-3.5 h-3.5" /> Türkçe Anlamı
                                        </span>
                                        <p className={cn('text-xs sm:text-sm leading-relaxed font-medium', isDark ? 'text-slate-300' : 'text-slate-700')}>
                                            {currentUnit.meaning}
                                        </p>
                                    </div>
                                )}
                            </div>
                        )}

                        {/* ──────────────────────────────────────────────────────────── */}
                        {/* 1. TEK TEK ODAK OKUMA MODU                                   */}
                        {/* ──────────────────────────────────────────────────────────── */}
                        {viewMode === 'single' && currentItem && (
                            <div className="flex-1 min-h-0 w-full flex flex-col justify-between gap-2.5 select-none">
                                {/* Üst Kontrol Çubuğu */}
                                <div
                                    className={cn(
                                        'w-full max-w-5xl mx-auto px-3 py-2 rounded-2xl border-2 flex flex-wrap items-center justify-between gap-2 shrink-0 shadow-sm',
                                        isDark ? 'bg-slate-900/90 border-white/10' : 'bg-slate-50/90 border-slate-200'
                                    )}
                                >
                                    {/* Sol: Ders Gezintisi & Sayaç */}
                                    <div className="flex items-center gap-1.5">
                                        <Button
                                            variant="outline"
                                            size="sm"
                                            onClick={handlePrevUnit}
                                            disabled={currentUnitIndex <= 0}
                                            className={cn(
                                                'h-8 w-8 p-0 rounded-xl border-2',
                                                isDark ? 'border-white/15 bg-white/5 text-slate-200' : 'border-slate-200 bg-white text-slate-700'
                                            )}
                                            title="Önceki Ders"
                                        >
                                            <ChevronLeft className="w-4 h-4" />
                                        </Button>

                                        <span className={cn('font-black text-xs sm:text-sm truncate max-w-[130px] sm:max-w-[220px]', isDark ? 'text-white' : 'text-slate-900')}>
                                            {currentUnit.shortTitle || currentUnit.title}
                                        </span>

                                        <span className="px-2 py-0.5 rounded-lg text-[11px] font-mono font-black bg-amber-100 text-amber-800 border border-amber-200">
                                            {selectedItemIndex + 1} / {currentUnit.items.length}
                                        </span>

                                        <Button
                                            variant="outline"
                                            size="sm"
                                            onClick={handleNextUnit}
                                            disabled={currentUnitIndex >= (activeTab === 'dua' ? NAMAZ_DUALARI.length - 1 : CUZ_LESSONS.length - 1)}
                                            className={cn(
                                                'h-8 w-8 p-0 rounded-xl border-2',
                                                isDark ? 'border-white/15 bg-white/5 text-slate-200' : 'border-slate-200 bg-white text-slate-700'
                                            )}
                                            title="Sonraki Ders"
                                        >
                                            <ChevronRight className="w-4 h-4" />
                                        </Button>
                                    </div>

                                    {/* Orta: Harf Boyutu Ayarları */}
                                    <div
                                        className={cn(
                                            'flex items-center gap-1 p-1 rounded-xl border',
                                            isDark ? 'bg-slate-950 border-white/10' : 'bg-white border-slate-200'
                                        )}
                                    >
                                        {(
                                            [
                                                { id: 'normal', label: 'Normal' },
                                                { id: 'large', label: 'Büyük' },
                                                { id: 'huge', label: 'Devasa' },
                                                { id: 'max', label: 'Max' },
                                            ] as const
                                        ).map((preset) => {
                                            const active = sizePreset === preset.id && fineTune === 0;
                                            return (
                                                <button
                                                    key={preset.id}
                                                    type="button"
                                                    onClick={() => {
                                                        setSizePreset(preset.id);
                                                        setFineTune(0);
                                                    }}
                                                    className={cn(
                                                        'px-2 py-1 rounded-lg font-extrabold transition-all cursor-pointer text-[11px]',
                                                        active
                                                            ? 'bg-sky-600 text-white shadow-sm'
                                                            : isDark
                                                            ? 'text-slate-400 hover:text-white'
                                                            : 'text-slate-600 hover:bg-slate-100 hover:text-slate-900'
                                                    )}
                                                >
                                                    {preset.label}
                                                </button>
                                            );
                                        })}

                                        <div className={cn('hidden sm:flex items-center border-l pl-1 ml-0.5 gap-0.5', isDark ? 'border-white/15' : 'border-slate-200')}>
                                            <button
                                                type="button"
                                                onClick={() => setFineTune((prev) => Math.max(prev - 1, -2))}
                                                className={cn('p-1 rounded transition-colors cursor-pointer', isDark ? 'text-slate-400 hover:text-white' : 'text-slate-500 hover:bg-slate-100 hover:text-slate-900')}
                                                title="Küçült [-]"
                                            >
                                                <ZoomOut className="w-3.5 h-3.5" />
                                            </button>
                                            <span className="font-mono text-[10px] font-black text-sky-600 min-w-[34px] text-center">
                                                %{Math.round(effectiveScale * 100)}
                                            </span>
                                            <button
                                                type="button"
                                                onClick={() => setFineTune((prev) => Math.min(prev + 1, 2))}
                                                className={cn('p-1 rounded transition-colors cursor-pointer', isDark ? 'text-slate-400 hover:text-white' : 'text-slate-500 hover:bg-slate-100 hover:text-slate-900')}
                                                title="Büyüt [+]"
                                            >
                                                <ZoomIn className="w-3.5 h-3.5" />
                                            </button>
                                        </div>
                                    </div>

                                    {/* Sağ: Oto Oku, Hız, Izgara & Tam Ekran */}
                                    <div className="flex items-center gap-1.5">
                                        <button
                                            type="button"
                                            onClick={cyclePlaybackRate}
                                            className={cn(
                                                'h-8 px-2 rounded-xl border text-xs font-extrabold cursor-pointer',
                                                isDark ? 'bg-white/10 border-white/15 text-slate-200' : 'bg-white border-slate-200 text-slate-700 hover:bg-slate-100'
                                            )}
                                            title="Ses Hızı"
                                        >
                                            {playbackRate}x
                                        </button>

                                        <Button
                                            size="sm"
                                            onClick={() => setIsAutoAdvance((prev) => !prev)}
                                            className={cn(
                                                'h-8 px-2.5 rounded-xl font-extrabold text-xs transition-all cursor-pointer border-2',
                                                isAutoAdvance
                                                    ? 'bg-amber-400 hover:bg-amber-500 border-amber-500 text-slate-950 animate-pulse'
                                                    : isDark
                                                    ? 'bg-white/10 border-white/15 text-slate-200'
                                                    : 'bg-white border-slate-200 text-slate-700 hover:bg-slate-100'
                                            )}
                                            title="Ses bittiğinde sonraki öğeye otomatik geçer [O]"
                                        >
                                            <FastForward className="w-3.5 h-3.5 mr-1" />
                                            {isAutoAdvance ? 'Oto: Açık' : 'Oto Oku'}
                                        </Button>

                                        <Button
                                            size="sm"
                                            onClick={() => setViewMode('grid')}
                                            className="h-8 px-3 rounded-xl text-xs font-extrabold bg-slate-800 hover:bg-slate-900 text-white cursor-pointer"
                                            title="Izgara Moduna Dön [M]"
                                        >
                                            <LayoutGrid className="w-3.5 h-3.5 mr-1" /> Izgara
                                        </Button>

                                        <Button
                                            variant="ghost"
                                            size="icon"
                                            onClick={toggleFullscreen}
                                            className={cn(
                                                'h-8 w-8 rounded-xl border transition-colors',
                                                isDark ? 'border-white/15 text-slate-300 hover:bg-white/10' : 'border-slate-200 bg-white text-slate-700 hover:bg-slate-100'
                                            )}
                                            title="Tam Ekran [F]"
                                        >
                                            {isFullscreen ? <Minimize2 className="w-3.5 h-3.5" /> : <Maximize2 className="w-3.5 h-3.5" />}
                                        </Button>
                                    </div>
                                </div>

                                {/* MERKEZ DEVASA ODAK KARTI */}
                                <div
                                    onClick={() => playAudio(currentItem.audio, selectedItemIndex)}
                                    className={cn(
                                        'flex-1 min-h-0 w-full max-w-5xl mx-auto rounded-3xl border-2 border-b-[5px] flex flex-col justify-between transition-all duration-200 shadow-sm relative select-none cursor-pointer bg-white overflow-hidden',
                                        currentlyPlayingAudio === currentItem.audio
                                            ? currentSingleAccent.activeBorder
                                            : 'border-slate-200 border-b-slate-300'
                                    )}
                                >
                                    {/* Üst İnce Bilgi Çubuğu */}
                                    <div className={cn('w-full h-9 px-4 flex items-center justify-between shrink-0 border-b', currentSingleAccent.footerBg)}>
                                        <span className="text-xs font-black tracking-wide text-slate-800 truncate">
                                            #{currentItem.index} •{' '}
                                            {(() => {
                                                const meta = getStageItemMeta(currentUnit.id, currentItem.index);
                                                if (meta?.reading && meta.reading !== meta.name) {
                                                    return `${meta.name} • ${meta.reading}${meta.arabic ? ` (${meta.arabic})` : ''}`;
                                                }
                                                return meta?.arabic
                                                    ? `${meta.name} (${meta.arabic})`
                                                    : meta?.name || currentItem.alt || `Öğe ${currentItem.index}`;
                                            })()}
                                        </span>

                                        {currentlyPlayingAudio === currentItem.audio ? (
                                            <span className="inline-flex items-center gap-1.5 px-2.5 py-0.5 rounded-full bg-sky-600 text-white font-black text-[11px] animate-pulse">
                                                <Volume2 className="w-3 h-3" /> Dinleniyor...
                                            </span>
                                        ) : (
                                            <span className="text-[11px] font-bold text-slate-600 flex items-center gap-1">
                                                <Volume2 className="w-3.5 h-3.5 text-sky-600" /> Dokun &amp; Dinle
                                            </span>
                                        )}
                                    </div>

                                    {/* Orta Harf / Kelime Tuvali */}
                                    <div className="flex-1 min-h-0 w-full flex items-center justify-center p-3 relative overflow-hidden bg-white">
                                        <button
                                            type="button"
                                            onClick={(e) => {
                                                e.stopPropagation();
                                                handlePrevItem();
                                            }}
                                            className="absolute left-2 sm:left-4 top-1/2 -translate-y-1/2 z-20 w-10 h-14 sm:w-12 sm:h-20 rounded-2xl bg-slate-100/90 hover:bg-slate-200 active:scale-95 text-slate-700 flex items-center justify-center border-2 border-slate-200 shadow-sm transition-all cursor-pointer"
                                            title="Önceki [←]"
                                            aria-label="Önceki Öğe"
                                        >
                                            <ChevronLeft className="w-6 h-6 sm:w-7 sm:h-7" />
                                        </button>

                                        <img
                                            src={currentItem.img}
                                            alt={currentItem.alt}
                                            style={{
                                                transform: `scale(${effectiveScale})`,
                                                transformOrigin: 'center center',
                                            }}
                                            className="h-full max-h-full w-auto max-w-full object-contain pointer-events-none transition-transform duration-200 select-none"
                                        />

                                        <button
                                            type="button"
                                            onClick={(e) => {
                                                e.stopPropagation();
                                                handleNextItem();
                                            }}
                                            className="absolute right-2 sm:right-4 top-1/2 -translate-y-1/2 z-20 w-10 h-14 sm:w-12 sm:h-20 rounded-2xl bg-slate-100/90 hover:bg-slate-200 active:scale-95 text-slate-700 flex items-center justify-center border-2 border-slate-200 shadow-sm transition-all cursor-pointer"
                                            title="Sonraki [→]"
                                            aria-label="Sonraki Öğe"
                                        >
                                            <ChevronRight className="w-6 h-6 sm:w-7 sm:h-7" />
                                        </button>
                                    </div>

                                    {/* Alt Bilgi & Ses Çal Çubuğu */}
                                    <div className={cn('w-full min-h-12 px-3 sm:px-5 py-2 flex items-center justify-between gap-2 shrink-0 border-t', currentSingleAccent.footerBg)}>
                                        {(() => {
                                            const meta = getStageItemMeta(currentUnit.id, currentItem.index);
                                            const primaryLabel = meta?.reading || meta?.name || currentItem.alt || `Öğe ${currentItem.index}`;
                                            const showSecondaryName = Boolean(meta?.reading && meta.reading !== meta.name);
                                            return (
                                                <div className="flex items-center gap-2 min-w-0">
                                                    <span className="text-sm sm:text-lg font-black text-slate-900 truncate">
                                                        {primaryLabel}
                                                    </span>
                                                    {showSecondaryName && (
                                                        <span className="hidden sm:inline text-xs font-bold text-slate-500 truncate">
                                                            {meta?.name}
                                                        </span>
                                                    )}
                                                    {(meta?.arabic || meta?.desc) && (
                                                        <span className="text-xs font-semibold text-slate-600 bg-white px-2 py-0.5 rounded-lg border border-slate-200 truncate max-w-[160px] sm:max-w-md hidden xs:inline-block sm:inline-block">
                                                            {meta.arabic ? `${meta.arabic} • ` : ''}
                                                            {meta.desc || currentUnit.title}
                                                        </span>
                                                    )}
                                                </div>
                                            );
                                        })()}

                                        <Button
                                            size="sm"
                                            onClick={(e) => {
                                                e.stopPropagation();
                                                playAudio(currentItem.audio, selectedItemIndex);
                                            }}
                                            className={cn(
                                                'h-8 px-3.5 rounded-xl font-extrabold text-xs transition-all shadow-sm flex items-center gap-1.5 cursor-pointer active:scale-95 shrink-0',
                                                currentSingleAccent.btnBg
                                            )}
                                        >
                                            <Volume2 className="w-3.5 h-3.5" />
                                            <span>Sesi Çal</span>
                                        </Button>
                                    </div>
                                </div>

                                {/* Hızlı Atlama Şeridi */}
                                <div
                                    className={cn(
                                        'w-full max-w-5xl mx-auto h-10 px-2.5 rounded-2xl border overflow-x-auto no-scrollbar flex items-center gap-1.5 shrink-0',
                                        isDark ? 'bg-slate-900/90 border-white/10' : 'bg-white border-slate-200'
                                    )}
                                >
                                    <span className="text-[11px] font-bold text-slate-400 shrink-0 flex items-center gap-1 mr-1">
                                        <ListFilter className="w-3 h-3 text-sky-500" /> Hızlı:
                                    </span>
                                    {currentUnit.items.map((it, idx) => {
                                        const isCurrent = selectedItemIndex === idx;
                                        return (
                                            <button
                                                key={idx}
                                                type="button"
                                                onClick={() => {
                                                    setSelectedItemIndex(idx);
                                                    playAudio(it.audio, idx);
                                                }}
                                                className={cn(
                                                    'h-7 min-w-[34px] px-2 rounded-lg flex items-center justify-center border transition-all text-xs font-extrabold shrink-0 cursor-pointer',
                                                    isCurrent
                                                        ? 'bg-sky-600 border-sky-600 text-white shadow-sm'
                                                        : isDark
                                                        ? 'bg-white/10 border-white/10 text-slate-300 hover:bg-white/20'
                                                        : 'bg-slate-50 border-slate-200 text-slate-700 hover:bg-slate-100'
                                                )}
                                                title={it.alt}
                                            >
                                                #{it.index}
                                            </button>
                                        );
                                    })}
                                </div>
                            </div>
                        )}

                        {/* ──────────────────────────────────────────────────────────── */}
                        {/* 2. IZGARA ÇALIŞMA KARTLARI MODU                              */}
                        {/* ──────────────────────────────────────────────────────────── */}
                        {viewMode === 'grid' && (
                            <div
                                className={cn(
                                    'grid gap-2.5 sm:gap-3.5 w-full',
                                    currentUnit.type === 'dua'
                                        ? 'grid-cols-1 sm:grid-cols-2 lg:grid-cols-3'
                                        : 'grid-cols-2 sm:grid-cols-3 md:grid-cols-4 lg:grid-cols-6 xl:grid-cols-7'
                                )}
                            >
                                {currentUnit.items.map((item, idx) => {
                                    const isSelected = selectedItemIndex === idx;
                                    const isCurrentAudio = currentlyPlayingAudio === item.audio;
                                    const isListened = (listenedMap[currentUnit.id] || []).includes(idx);
                                    const accent = getItemAccent(idx);
                                    const meta = getStageItemMeta(currentUnit.id, item.index);
                                    const label =
                                        meta?.reading ||
                                        (meta?.arabic
                                            ? `${meta.name} (${meta.arabic})`
                                            : meta?.name || item.alt || `Öğe ${item.index}`);

                                    return (
                                        <div
                                            key={idx}
                                            onClick={() => playAudio(item.audio, idx)}
                                            onDoubleClick={() => {
                                                setSelectedItemIndex(idx);
                                                setViewMode('single');
                                            }}
                                            className={cn(
                                                'rounded-2xl border-2 border-b-[4px] overflow-hidden flex flex-col justify-between transition-all duration-150 select-none bg-white group cursor-pointer active:translate-y-[1px]',
                                                isFullscreen ? 'min-h-[185px] sm:min-h-[225px]' : 'min-h-[145px] sm:min-h-[168px]',
                                                isCurrentAudio
                                                    ? `${accent.activeBorder} scale-[1.03] z-10 shadow-md`
                                                    : isSelected
                                                    ? 'border-sky-400 border-b-sky-500 shadow-sm'
                                                    : 'border-slate-200/90 border-b-slate-300/80 hover:border-sky-300 hover:-translate-y-0.5 shadow-sm'
                                            )}
                                        >
                                            {/* Üst Minimal Şerit */}
                                            <div className="px-2.5 pt-2 pb-1 flex items-center justify-between gap-1">
                                                <span className={cn('px-2 py-0.5 rounded-lg text-[10px] font-black border', accent.pill)}>
                                                    #{item.index}
                                                </span>

                                                <div className="flex items-center gap-1">
                                                    {isCurrentAudio ? (
                                                        <span className="inline-flex items-center gap-1 px-1.5 py-0.5 rounded-md bg-sky-600 text-white text-[10px] font-extrabold animate-pulse">
                                                            <Volume2 className="w-2.5 h-2.5" /> Çalıyor
                                                        </span>
                                                    ) : isListened ? (
                                                        <span
                                                            className="w-5 h-5 rounded-full bg-emerald-100 text-emerald-700 flex items-center justify-center"
                                                            title="Dinlendi"
                                                        >
                                                            <Check className="w-3 h-3" />
                                                        </span>
                                                    ) : null}

                                                    <button
                                                        type="button"
                                                        onClick={(e) => {
                                                            e.stopPropagation();
                                                            setSelectedItemIndex(idx);
                                                            setViewMode('single');
                                                            playAudio(item.audio, idx);
                                                        }}
                                                        className="w-6 h-6 rounded-lg bg-slate-100 hover:bg-sky-100 text-slate-500 hover:text-sky-700 flex items-center justify-center transition-colors"
                                                        title="Büyüt ve Tek Tek Oku"
                                                        aria-label={`${label} büyüt`}
                                                    >
                                                        <Maximize2 className="w-3 h-3" />
                                                    </button>
                                                </div>
                                            </div>

                                            {/* Harf / Dua Görseli */}
                                            <div
                                                className={cn(
                                                    'w-full flex items-center justify-center px-3 py-2 my-auto min-h-0 bg-white transition-transform group-hover:scale-105',
                                                    isFullscreen ? 'h-28 sm:h-36' : 'h-20 sm:h-24'
                                                )}
                                            >
                                                <img
                                                    src={item.img}
                                                    alt={item.alt}
                                                    className={cn(
                                                        'max-h-full max-w-full object-contain pointer-events-none',
                                                        currentUnit.id === 'cuz1' ? 'scale-115 sm:scale-125' : 'scale-100'
                                                    )}
                                                />
                                            </div>

                                            {/* Alt İsim & Ses Çal Çubuğu */}
                                            <div className={cn('w-full px-2.5 py-1.5 flex items-center justify-between gap-1 border-t text-[11px]', accent.footerBg)}>
                                                <span className="truncate font-extrabold text-slate-800">{label}</span>
                                                <span
                                                    className={cn(
                                                        'w-6 h-6 rounded-lg flex items-center justify-center shrink-0 transition-colors',
                                                        isCurrentAudio ? 'bg-sky-600 text-white' : 'bg-white text-slate-600 border border-slate-200'
                                                    )}
                                                >
                                                    <Volume2 className="w-3 h-3" />
                                                </span>
                                            </div>
                                        </div>
                                    );
                                })}
                            </div>
                        )}

                        {/* Alt İpucu Satırı */}
                        <div
                            className={cn(
                                'hidden sm:flex flex-wrap items-center justify-between text-[11px] border-t pt-2.5 shrink-0 gap-2 font-semibold',
                                isDark ? 'border-white/10 text-slate-400' : 'border-slate-100 text-slate-400'
                            )}
                        >
                            <div className="flex items-center flex-wrap gap-2">
                                <span>[Boşluk]: Dinle</span>
                                <span>•</span>
                                <span>[←/→]: Önceki/Sonraki</span>
                                <span>•</span>
                                <span>[M]: Izgara/Tekli Geçiş</span>
                                <span>•</span>
                                <span>[F]: Tam Ekran</span>
                            </div>
                            <span>
                                {currentUnit.itemCount} içerik • Kartlara tıklayarak dinleyebilirsiniz
                            </span>
                        </div>
                    </section>

                    {/* 3. DERS AÇIKLAMA VE KAİDELER KARTI (IZGARA MODU) */}
                    {viewMode === 'grid' && currentUnit.notes && currentUnit.notes.length > 0 && (
                        <section
                            className={cn(
                                'p-4 sm:p-5 rounded-3xl border-2 border-b-[5px] shadow-sm space-y-3',
                                isDark
                                    ? 'bg-slate-900/80 border-white/10 border-b-black/60'
                                    : 'bg-white border-slate-200/90 border-b-slate-300/80'
                            )}
                        >
                            <div className="flex flex-wrap items-center justify-between gap-2 border-b border-slate-100 dark:border-white/10 pb-2.5">
                                <div className="flex items-center gap-2 text-sm font-black text-sky-700 dark:text-sky-300">
                                    <Info className="w-4 h-4 text-sky-500" />
                                    <span>{currentUnit.title} — Kaideler ve Açıklamalar</span>
                                </div>
                                {currentUnit.notes.length > 4 && (
                                    <button
                                        type="button"
                                        onClick={() => setShowAllNotes((prev) => !prev)}
                                        className="text-xs font-extrabold text-sky-600 hover:text-sky-700 inline-flex items-center gap-1 cursor-pointer"
                                    >
                                        <span>{showAllNotes ? 'Daha Az Göster' : `Tüm Notları Gör (${currentUnit.notes.length})`}</span>
                                        {showAllNotes ? <ChevronUp className="w-3.5 h-3.5" /> : <ChevronDown className="w-3.5 h-3.5" />}
                                    </button>
                                )}
                            </div>
                            <div className="grid grid-cols-1 md:grid-cols-2 gap-2.5 text-xs sm:text-sm leading-relaxed font-medium">
                                {notesToShow.map((note, idx) => (
                                    <p
                                        key={idx}
                                        className={cn(
                                            'p-3 rounded-2xl border',
                                            isDark
                                                ? 'bg-white/5 border-white/10 text-slate-300'
                                                : 'bg-slate-50/80 border-slate-200/80 text-slate-700'
                                        )}
                                    >
                                        {note}
                                    </p>
                                ))}
                            </div>
                        </section>
                    )}
                </main>
            )}

            {/* ÇALIŞMA KAĞIDI YAZDIRMA MODALI */}
            <QuranWorksheetPrintDialog
                isOpen={isWorksheetPrintOpen}
                onClose={() => setIsWorksheetPrintOpen(false)}
                initialStepId={currentUnit.id}
                ambianceTheme={ambianceTheme}
            />

            {/* ELİFBA İNTERAKTİF OYUN & ALIŞTIRMA MODALI */}
            <ElifbaStepPracticeDialog
                open={isPracticeOpen}
                onOpenChange={setIsPracticeOpen}
                initialStageId={selectedUnitId}
                onSelectNextStage={(nextId) => setSelectedUnitId(nextId)}
            />
        </div>
    );
}
