'use client';

import React, { useState, useEffect, useMemo, useCallback } from 'react';
import Link from 'next/link';
import { db } from '@/lib/firebase';
import { collection, getDocs, query, orderBy } from 'firebase/firestore';
import { useAuth } from '@/context/auth-context';
import { useToast } from '@/hooks/use-toast';
import {
    BookOpen,
    Scale,
    Users,
    Sparkles,
    Search,
    Printer,
    ArrowLeft,
    CheckCircle2,
    Clock,
    Minus,
    Plus,
    Flame,
    GraduationCap,
    Award,
    Edit3,
    Check,
    Loader2,
    Play,
    LayoutGrid,
    Table2,
    Sun,
    Moon,
    ChevronRight,
    Trophy,
    Star,
    Layers,
    SlidersHorizontal,
    Volume2,
    VolumeX,
    Filter,
    Trash2,
    RotateCcw,
    FilePlus2,
    Eye,
    HelpCircle,
    XCircle,
    Save,
    Share2,
    FileSpreadsheet,
    UploadCloud,
    Image as ImageIcon,
    ArrowUpDown,
    Smartphone,
    Monitor,
    Maximize2,
    Minimize2
} from 'lucide-react';
import { Card, CardHeader, CardTitle, CardDescription, CardContent } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { Badge } from '@/components/ui/badge';
import { Input } from '@/components/ui/input';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select';
import { Popover, PopoverContent, PopoverTrigger } from '@/components/ui/popover';
import { cn } from '@/lib/utils';
import { isBoardModeEnabled, setBoardMode } from '@/lib/board-mode';
import { 
    ELIFBA_STAGES, 
    DIYANET_ELIFBA_STAGES, 
    DIYANET_SECTIONS, 
    ElifbaStage, 
    getDiyanetStepNumber, 
    getDiyanetStageByStep, 
    getNextDiyanetStage, 
    mapLegacyStageIdToDiyanet, 
    isDiyanetStageCompleted,
    LEGACY_STAGE_ALIASES,
    CUZ1_LETTER_META,
    getStageItemMeta
} from '@/lib/elifba-curriculum';
import {
    getQuranTrackerData,
    getRegisteredStudentsAdventureData,
    saveStudentQuranProgress,
    batchUpdateQuranStage,
    getCustomQuranBookPages,
    saveCustomQuranBookPage,
    deleteCustomQuranBookPage,
    resetCustomQuranBookPages,
    type QuranStudentProgress
} from './actions';
import { TeacherClassAdventureTracker } from '@/components/elifba-macera/teacher-adventure-panel';
import { LiveQuranTester } from './live-quran-tester';
import { useQuranRemoteSession, QuranRemoteDialogOverlay } from './quran-remote-modal';
import { BookReadingTester } from './book-reading-tester';
import { StudentLetterReportDialog } from './student-letter-report-dialog';
import { StudentShareReportDialog } from './student-share-report-dialog';
import { ClassQuranReportDialog } from './class-quran-report-dialog';
import {
    BookPageEditorDialog,
    DeleteBookPageDialog,
    ResetBookPagesAlertDialog
} from './components/book-page-dialogs';
import { BulkBookPagesDialog } from './components/bulk-book-pages-dialog';
import { isFirebaseStorageUrl, uploadKuranPageImage } from '@/lib/upload-kuran-image';
import { QuranWorksheetPrintDialog } from '@/components/quran-worksheet-print-dialog';
import {
    KURAN_BOOK_PAGES,
    TILAVET_RUBRIC_CRITERIA,
    getPagesByGrade,
    getPageById,
    calculateRubricScore,
    getTilavetGradeBadge,
    type KuranBookPage,
    type KuranPageAyah
} from '@/lib/kuran-ders-kitabi-data';
import type { SchoolClass, UserProfile } from '@/lib/types';

export default function QuranTrackerPage() {
    const { user } = useAuth();
    const { toast } = useToast();

    // Sınıf & Şube State
    const [allClasses, setAllClasses] = useState<SchoolClass[]>([]);
    const [selectedClassId, setSelectedClassId] = useState<string>('');
    const [selectedBranch, setSelectedBranch] = useState<string>('');
    const [isLoadingClasses, setIsLoadingClasses] = useState<boolean>(true);

    // Öğrenci & İlerleme Verileri
    const [students, setStudents] = useState<UserProfile[]>([]);
    const [progressMap, setProgressMap] = useState<{ [uid: string]: QuranStudentProgress }>({});
    const [isLoadingData, setIsLoadingData] = useState<boolean>(false);
    const [className, setClassName] = useState<string>('');

    // Görünüm & Tema Modları (Varsayılan olarak Açık, Ferah ve Canlı Renkli)
    const [viewMode, setViewMode] = useState<'cards' | 'groups' | 'matrix'>('cards');
    const [sortBy, setSortBy] = useState<'name' | 'stale_first' | 'step_asc' | 'step_desc'>('name');
    const [ambianceTheme, setAmbianceTheme] = useState<'dark' | 'light'>(() => {
        if (typeof window === 'undefined') return 'light';
        try {
            return (localStorage.getItem('quran-tracker-ambiance') as 'dark' | 'light') || 'light';
        } catch {
            return 'light';
        }
    });

    const toggleAmbianceTheme = useCallback(() => {
        setAmbianceTheme(prev => {
            const next = prev === 'dark' ? 'light' : 'dark';
            try {
                localStorage.setItem('quran-tracker-ambiance', next);
            } catch {}
            return next;
        });
    }, []);

    // Akıllı Tahta Modu + Tam Ekran + "/" arama kısayolu
    const [boardMode, setBoardModeState] = useState<boolean>(false);
    const [isFullscreen, setIsFullscreen] = useState<boolean>(false);
    const studentSearchRef = React.useRef<HTMLInputElement | null>(null);

    useEffect(() => {
        setBoardModeState(isBoardModeEnabled());

        const syncFullscreen = () => setIsFullscreen(!!document.fullscreenElement);
        syncFullscreen();
        document.addEventListener('fullscreenchange', syncFullscreen);

        const onKey = (e: KeyboardEvent) => {
            const target = e.target as HTMLElement | null;
            const typing = !!target && (
                target.tagName === 'INPUT' ||
                target.tagName === 'TEXTAREA' ||
                target.tagName === 'SELECT' ||
                target.isContentEditable
            );
            if (e.key === '/' && !typing) {
                e.preventDefault();
                studentSearchRef.current?.focus();
            }
            if (e.key === 'Escape' && document.activeElement === studentSearchRef.current) {
                studentSearchRef.current?.blur();
            }
        };
        window.addEventListener('keydown', onKey);

        return () => {
            document.removeEventListener('fullscreenchange', syncFullscreen);
            window.removeEventListener('keydown', onKey);
        };
    }, []);

    const toggleBoardMode = () => {
        const next = !boardMode;
        setBoardModeState(next);
        setBoardMode(next);
    };

    const toggleFullscreen = async () => {
        try {
            if (document.fullscreenElement) await document.exitFullscreen();
            else await document.documentElement.requestFullscreen();
        } catch {}
    };

    // Akıllı tahta için hızlı sınıf seçimi: şube tek ise otomatik seçilir.
    const selectClass = (classId: string) => {
        setSelectedClassId(classId);
        const cls = allClasses.find(c => c.id === classId);
        const branches = cls?.branches || [];
        if (branches.length === 1) {
            setSelectedBranch(branches[0]);
        } else if (branches.length > 1) {
            setSelectedBranch('');
        } else {
            setSelectedBranch('all');
        }
    };

    // Filtre & Arama
    const [searchTerm, setSearchTerm] = useState<string>('');
    const [statusFilter, setStatusFilter] = useState<'all' | 'quran' | 'advanced' | 'cezm_med' | 'letters'>('all');
    const [matrixSection, setMatrixSection] = useState<'all' | 'section1' | 'section2' | 'section3' | 'section4'>('all');
    const [stepFilter, setStepFilter] = useState<'all' | number>('all');

    // Canlı Test Modalı State
    const [isLiveTestOpen, setIsLiveTestOpen] = useState<boolean>(false);
    const [testingStudent, setTestingStudent] = useState<UserProfile | null>(null);
    const [testingStageId, setTestingStageId] = useState<string>('cuz1');
    const [isRemoteModalOpen, setIsRemoteModalOpen] = useState<boolean>(false);
    const quranRemote = useQuranRemoteSession(className);

    // Cüz Sayfası Hızlı Düzenleme
    const [editingCuzStudentUid, setEditingCuzStudentUid] = useState<string | null>(null);
    const [tempCuzPage, setTempCuzPage] = useState<string>('');

    // MEB Kur'an Ders Kitabı Okuma Sayfaları & Elifba Macerası (Kayıtlı Öğrenci) Modülü State
    const [activeModule, setActiveModule] = useState<'elifba' | 'book_readings' | 'elifba_macera'>('elifba');
    const [registeredStudents, setRegisteredStudents] = useState<UserProfile[]>([]);
    const [isLoadingRegistered, setIsLoadingRegistered] = useState<boolean>(false);
    const [isBookTesterOpen, setIsBookTesterOpen] = useState<boolean>(false);
    const [testingBookStudent, setTestingBookStudent] = useState<UserProfile | null>(null);
    const [testingBookPageId, setTestingBookPageId] = useState<string>('p5-1');
    const [selectedBookGrade, setSelectedBookGrade] = useState<number>(5);

    // Dinamik Ders Kitabı Okuma Sayfaları (Firestore Kayıtlı Liste)
    const [bookPages, setBookPages] = useState<KuranBookPage[]>(KURAN_BOOK_PAGES);
    const [isLoadingBookPages, setIsLoadingBookPages] = useState<boolean>(true);
    const [uploadingCardPageId, setUploadingCardPageId] = useState<string | null>(null);
    const quickPageImageInputRef = React.useRef<HTMLInputElement | null>(null);
    const quickUploadTargetPageRef = React.useRef<KuranBookPage | null>(null);

    // Sayfa Ekleme / Düzenleme Dialog State'leri
    const [isPageDialogOpen, setIsPageDialogOpen] = useState<boolean>(false);
    const [editingPageId, setEditingPageId] = useState<string | null>(null); // null => yeni sayfa ekleme
    const [formGrade, setFormGrade] = useState<5 | 6 | 7 | 8>(5);
    const [formPageNumber, setFormPageNumber] = useState<number>(1);
    const [formTitle, setFormTitle] = useState<string>('');
    const [formSurahInfo, setFormSurahInfo] = useState<string>('');
    const [formDescription, setFormDescription] = useState<string>('');
    const [formImageSrc, setFormImageSrc] = useState<string>('');
    const [formArabicPreview, setFormArabicPreview] = useState<string>('');
    const [formAyahs, setFormAyahs] = useState<KuranPageAyah[]>([]);
    const [isSavingPage, setIsSavingPage] = useState<boolean>(false);

    // Sayfa Silme & Sıfırlama Onay Dialog State'leri
    const [pageToDelete, setPageToDelete] = useState<KuranBookPage | null>(null);
    const [isDeletingPage, setIsDeletingPage] = useState<boolean>(false);
    const [isResetBooksDialogOpen, setIsResetBooksDialogOpen] = useState<boolean>(false);
    const [isResettingBooks, setIsResettingBooks] = useState<boolean>(false);
    const [isBulkBookImportOpen, setIsBulkBookImportOpen] = useState<boolean>(false);

    // Seçili Sınıfın Sayfaları (Dinamik)
    const currentGradePages = useMemo(() => {
        return bookPages.filter(p => p.grade === selectedBookGrade).sort((a, b) => a.pageNumber - b.pageNumber);
    }, [bookPages, selectedBookGrade]);

    // 0. Firestore'daki Özel / Düzenlenmiş MEB Okuma Sayfalarını Yükle
    const loadBookPages = useCallback(async () => {
        setIsLoadingBookPages(true);
        try {
            const pages = await getCustomQuranBookPages();
            setBookPages(pages);
        } catch (err) {
            console.error("Kitap sayfaları yüklenemedi:", err);
        } finally {
            setIsLoadingBookPages(false);
        }
    }, []);

    useEffect(() => {
        loadBookPages();
    }, [loadBookPages]);

    // 1. Sınıfları Yükle
    useEffect(() => {
        const fetchClasses = async () => {
            setIsLoadingClasses(true);
            try {
                const snap = await getDocs(query(collection(db, 'classes'), orderBy('name')));
                const cls = snap.docs.map(d => ({ id: d.id, ...d.data() }) as SchoolClass);
                setAllClasses(cls);

                // Sınıf ve şube ilk başta seçili gelmeyecek; öğretmen kendisi seçecek
            } catch (err) {
                console.error("Sınıflar yüklenemedi:", err);
            } finally {
                setIsLoadingClasses(false);
            }
        };
        fetchClasses();
    }, []);

    // Seçili Sınıf Nesnesi
    const currentClass = useMemo(() => {
        return allClasses.find(c => c.id === selectedClassId) || null;
    }, [allClasses, selectedClassId]);

    // 2. Sınıf veya Şube Değiştiğinde Verileri Getir
    const loadTrackerData = useCallback(async () => {
        if (!selectedClassId || !selectedBranch) {
            setStudents([]);
            setProgressMap({});
            setRegisteredStudents([]);
            setClassName('');
            return;
        }
        setIsLoadingData(true);
        setIsLoadingRegistered(true);

        const [res, regRes] = await Promise.all([
            getQuranTrackerData(selectedClassId, selectedBranch, user?.uid),
            getRegisteredStudentsAdventureData(selectedClassId, selectedBranch, user?.uid)
        ]);

        if (res.success && res.students) {
            setStudents(res.students);
            setProgressMap(res.progress || {});
            setClassName(res.className || '');
        } else {
            toast({
                title: "Veri Hatası",
                description: res.error || "Öğrenci listesi alınamadı.",
                variant: "destructive"
            });
            setStudents([]);
            setProgressMap({});
        }

        if (regRes.success && regRes.students) {
            setRegisteredStudents(regRes.students);
        } else {
            setRegisteredStudents([]);
        }

        setIsLoadingData(false);
        setIsLoadingRegistered(false);
    }, [selectedClassId, selectedBranch, user?.uid, toast]);

    useEffect(() => {
        loadTrackerData();
    }, [loadTrackerData]);

    // Özet İstatistikler (Diyanet 30 Adım Esaslı)
    const stats = useMemo(() => {
        const total = students.length;
        let quranCount = 0;      // Adım 30
        let advancedCount = 0;   // Adım 20-29 (Tenvin, İleri Kaideler, Dualar)
        let cezmMedCount = 0;    // Adım 9-19 (Cezm, Med, Şedde)
        let lettersCount = 0;    // Adım 1-8 (Harfler ve Harekeler)

        students.forEach(s => {
            const prog = progressMap[s.uid];
            if (!prog) {
                lettersCount++;
                return;
            }

            if ((prog.cuzPage && prog.cuzPage > 0) || isDiyanetStageCompleted(prog.stages, 'cuz')) {
                quranCount++;
            } else {
                const stepNum = getDiyanetStepNumber(prog.currentStageId || 'cuz1', prog.cuzPage);
                if (stepNum >= 20) {
                    advancedCount++;
                } else if (stepNum >= 9) {
                    cezmMedCount++;
                } else {
                    lettersCount++;
                }
            }
        });

        const quranPercent = total > 0 ? Math.round((quranCount / total) * 100) : 0;
        return { total, quranCount, advancedCount, cezmMedCount, lettersCount, quranPercent };
    }, [students, progressMap]);

    // Hızlı Aşama Durumu Değiştirme
    const handleSetStageStatus = async (
        student: UserProfile,
        stageId: string,
        newStatus: 'completed' | 'in_progress' | 'not_started'
    ) => {
        const resolvedId = mapLegacyStageIdToDiyanet(stageId);
        const res = await saveStudentQuranProgress({
            studentUid: student.uid,
            studentName: student.displayName || '',
            studentNumber: student.studentNumber,
            classId: selectedClassId,
            className,
            branch: selectedBranch,
            stageId: resolvedId,
            status: newStatus,
            score: newStatus === 'completed' ? 100 : undefined
        });

        if (res.success) {
            setProgressMap(prev => {
                const current = prev[student.uid] || {
                    id: student.uid,
                    studentUid: student.uid,
                    studentName: student.displayName || '',
                    classId: selectedClassId,
                    className,
                    branch: selectedBranch,
                    currentStageId: resolvedId,
                    stages: {}
                };
                const prevStage = current.stages?.[resolvedId] || {};
                return {
                    ...prev,
                    [student.uid]: {
                        ...current,
                        lastAssessedAt: new Date().toISOString(),
                        stages: {
                            ...current.stages,
                            [resolvedId]: {
                                ...prevStage,
                                status: newStatus,
                                completedAt: newStatus === 'completed' ? (prevStage.completedAt || new Date().toISOString()) : undefined,
                                score: newStatus === 'completed' ? (prevStage.score ?? 100) : undefined
                            }
                        }
                    }
                };
            });
            toast({ title: "Güncellendi", description: `${student.displayName} için aşama durumu güncellendi.` });
        } else {
            toast({ title: "Hata", description: res.error, variant: "destructive" });
        }
    };

    // Harf Değerlendirme Karnesi / Rapor Modalı State'leri
    const [reportStudent, setReportStudent] = useState<UserProfile | null>(null);
    const [reportStageId, setReportStageId] = useState<string>('cuz1');
    const [isReportOpen, setIsReportOpen] = useState(false);

    const handleOpenLetterReport = (student: UserProfile, stageId?: string) => {
        setReportStudent(student);
        const resolved = stageId ? mapLegacyStageIdToDiyanet(stageId) : 'cuz1';
        setReportStageId(resolved);
        setIsReportOpen(true);
    };

    // WhatsApp Paylaşım & Detaylı Gelişim Raporu Modalı State'leri
    const [shareStudent, setShareStudent] = useState<UserProfile | null>(null);
    const [shareStageId, setShareStageId] = useState<string>('cuz1');
    const [isShareReportOpen, setIsShareReportOpen] = useState(false);

    const handleOpenShareReport = (student: UserProfile, stageId?: string) => {
        setShareStudent(student);
        const resolved = stageId ? mapLegacyStageIdToDiyanet(stageId) : 'cuz1';
        setShareStageId(resolved);
        setIsShareReportOpen(true);
    };

    // Toplu Sınıf Raporu / Çizelgesi Modalı State'i
    const [isClassReportOpen, setIsClassReportOpen] = useState(false);

    // Kur'an & Elifba Adım Çalışma Kağıdı Yazdırma Modalı State'i
    const [isWorksheetPrintOpen, setIsWorksheetPrintOpen] = useState(false);

    // Cüz Sayfasını Doğrudan Kaydet
    const handleSaveCuzPage = async (student: UserProfile, explicitPage?: number) => {
        const pageNum = explicitPage !== undefined ? explicitPage : parseInt(tempCuzPage, 10);
        if (isNaN(pageNum) || pageNum < 0) {
            setEditingCuzStudentUid(null);
            return;
        }

        const res = await saveStudentQuranProgress({
            studentUid: student.uid,
            studentName: student.displayName || '',
            studentNumber: student.studentNumber,
            classId: selectedClassId,
            className,
            branch: selectedBranch,
            stageId: 'cuz',
            status: pageNum > 0 ? 'completed' : 'not_started',
            cuzPage: pageNum
        });

        if (res.success) {
            setProgressMap(prev => ({
                ...prev,
                [student.uid]: {
                    ...(prev[student.uid] || {} as any),
                    cuzPage: pageNum,
                    lastAssessedAt: new Date().toISOString()
                }
            }));
            toast({ title: "Kaydedildi", description: `${student.displayName} Cüz Sayfa ${pageNum} olarak güncellendi.` });
        }
        setEditingCuzStudentUid(null);
    };

    // Sayfa Hızlı Artır / Azalt (+ / -)
    const handleQuickChangeCuzPage = async (student: UserProfile, delta: number) => {
        const prog = progressMap[student.uid];
        const currentPage = prog?.cuzPage || 1;
        const newPage = Math.max(1, Math.min(604, currentPage + delta));
        await handleSaveCuzPage(student, newPage);
    };

    // Canlı Test Modunu Başlat (Öğrencinin kaldığı aşamadan devam eder)
    const handleStartLiveTest = (student: UserProfile, stageId?: string) => {
        const info = getStudentStageInfo(student.uid);
        let targetStageId = stageId;
        if (!targetStageId) {
            targetStageId = info.currentStageId;
        }
        const resolvedId = mapLegacyStageIdToDiyanet(targetStageId);
        setTestingStudent(student);
        setTestingStageId(resolvedId);
        setIsLiveTestOpen(true);
    };

    // Canlı Test kapalıyken uzaktan kumanda durumunu senkronize et ve "Testi Başlat" komutunu destekle
    useEffect(() => {
        if (isLiveTestOpen) return;
        const firstCandidate = testingStudent || students[0] || null;
        quranRemote.updateRemoteContext(
            {
                testerOpen: false,
                studentName: firstCandidate?.displayName || '',
                studentIndex: 0,
                totalStudents: students.length,
                className,
                stageId: 'harfler',
                stageNumber: 1,
                stageTitle: 'Elifba & Kur\'an Takibi',
                currentItemIndex: 1,
                itemCount: 28,
                currentItemLabel: '',
                currentItemLatin: '',
                currentStatus: null,
                stats: { total: 0, correct: 0, help: 0, wrong: 0, evaluated: 0, score: 0 },
                canSaveAndNext: false,
                canPromoteStage: false,
                nextStageTitle: '',
                cardsPerView: 1,
                mode: 'flashcard',
            },
            {
                onOpenTester: () => {
                    if (firstCandidate) {
                        const info = getStudentStageInfo(firstCandidate.uid);
                        setTestingStudent(firstCandidate);
                        setTestingStageId(mapLegacyStageIdToDiyanet(info.currentStageId));
                        setIsLiveTestOpen(true);
                    }
                },
            }
        );
    }, [isLiveTestOpen, testingStudent, students, className, quranRemote.updateRemoteContext]);

    // Sınıf adına göre otomatik kitap seviyesi belirleme (örn: 5-A ise 5. sınıf)
    useEffect(() => {
        if (className) {
            const match = className.match(/^([5-8])/);
            if (match) {
                const gr = parseInt(match[1], 10);
                setSelectedBookGrade(gr);
                const pages = bookPages.filter(p => p.grade === gr).sort((a, b) => a.pageNumber - b.pageNumber);
                if (pages.length > 0) {
                    setTestingBookPageId(pages[0].id);
                }
            }
        }
    }, [className, bookPages]);

    // MEB Kitap Okuma Canlı Testini Başlat (Öğrencinin kaldığı sayfadan devam eder; öğrenci seçili değilse önizleme/görsel modunda açar)
    const handleOpenBookTester = (pageId?: string, student?: UserProfile) => {
        const activeStudent = student || (filteredStudents.length > 0 ? filteredStudents[0] : students[0]) || null;
        setTestingBookStudent(activeStudent);

        let targetPageId = pageId;
        if (!targetPageId) {
            const pages = bookPages.filter(p => p.grade === selectedBookGrade).sort((a, b) => a.pageNumber - b.pageNumber);
            if (activeStudent) {
                const prog = progressMap[activeStudent.uid];
                const readings = prog?.bookReadings || {};
                const inProgressPage = pages.find(p => readings[p.id]?.status === 'in_progress');
                const unreadPage = pages.find(p => !readings[p.id] || readings[p.id]?.status === 'needs_practice');
                targetPageId = (inProgressPage || unreadPage || pages[0])?.id || 'p5-1';
            } else {
                targetPageId = pages[0]?.id || 'p5-1';
            }
        }

        if (targetPageId) {
            setTestingBookPageId(targetPageId);
        }
        setIsBookTesterOpen(true);
    };

    // Yeni Okuma Sayfası Ekleme Dialogunu Aç
    const handleOpenAddPage = (grade?: number) => {
        const targetGrade = (grade || selectedBookGrade || 5) as 5 | 6 | 7 | 8;
        const existingInGrade = bookPages.filter(p => p.grade === targetGrade);
        const nextNum = existingInGrade.length > 0 
            ? Math.max(...existingInGrade.map(p => p.pageNumber)) + 1 
            : 1;

        setEditingPageId(null);
        setFormGrade(targetGrade);
        setFormPageNumber(nextNum);
        setFormTitle(`${targetGrade}. Sınıf Okuma Sayfası ${nextNum}`);
        setFormSurahInfo('');
        setFormDescription(`${targetGrade}. Sınıf MEB Kur'an Ders Kitabı Sayfa ${nextNum}`);
        setFormImageSrc(`/kuran/${targetGrade}/sayfa${nextNum}.jpg`);
        setFormArabicPreview('');
        setFormAyahs([]);
        setIsPageDialogOpen(true);
    };

    // Mevcut Okuma Sayfasını Düzenleme Dialogunu Aç
    const handleOpenEditPage = (page: KuranBookPage) => {
        setEditingPageId(page.id);
        setFormGrade(page.grade as 5 | 6 | 7 | 8);
        setFormPageNumber(page.pageNumber);
        setFormTitle(page.title);
        setFormSurahInfo(page.surahInfo || '');
        setFormDescription(page.description || '');
        setFormImageSrc(page.imageSrc || '');
        setFormArabicPreview(page.arabicPreview || '');
        setFormAyahs(page.ayahs ? [...page.ayahs] : []);
        setIsPageDialogOpen(true);
    };

    // Arapça Metni Âyetlere Otomatik Böl
    const handleAutoSplitAyahs = () => {
        if (!formArabicPreview.trim()) {
            toast({ title: "Uyarı", description: "Lütfen önce Arapça metin alanına âyetleri yapıştırın.", variant: "destructive" });
            return;
        }
        const raw = formArabicPreview.trim();
        const lines = raw.split(/\n+/).map(l => l.trim()).filter(Boolean);
        const newAyahs: KuranPageAyah[] = [];

        if (lines.length > 1) {
            lines.forEach((line, idx) => {
                newAyahs.push({
                    number: idx + 1,
                    arabic: line,
                    surahName: formSurahInfo.split(' ')[0] || undefined
                });
            });
        } else {
            // Âyet numaralandırıcı sembollerle veya parantezlerle böl
            const chunks = raw.split(/(?<=[\u06DD\uFD3E\uFD3F\u06D6-\u06ED]|\([0-9٠-٩]+\)|﴿[0-9٠-٩]+﴾)/u).map(s => s.trim()).filter(Boolean);
            if (chunks.length > 1) {
                chunks.forEach((chunk, idx) => {
                    newAyahs.push({
                        number: idx + 1,
                        arabic: chunk,
                        surahName: formSurahInfo.split(' ')[0] || undefined
                    });
                });
            } else {
                newAyahs.push({
                    number: 1,
                    arabic: raw,
                    surahName: formSurahInfo.split(' ')[0] || undefined
                });
            }
        }

        setFormAyahs(newAyahs);
        toast({ title: "Âyetler Ayrıştırıldı", description: `${newAyahs.length} adet okuma bölümü / âyet oluşturuldu.` });
    };

    // Tekil Âyet Ekle / Güncelle / Sil
    const handleAddEmptyAyah = () => {
        setFormAyahs(prev => [
            ...prev,
            {
                number: prev.length + 1,
                arabic: '',
                surahName: formSurahInfo.split(' ')[0] || undefined
            }
        ]);
    };

    const handleUpdateAyahText = (index: number, text: string) => {
        setFormAyahs(prev => {
            const copy = [...prev];
            copy[index] = { ...copy[index], arabic: text };
            return copy;
        });
    };

    const handleRemoveAyah = (index: number) => {
        setFormAyahs(prev => {
            const filtered = prev.filter((_, i) => i !== index);
            return filtered.map((a, i) => ({ ...a, number: i + 1 }));
        });
    };

    // Sayfayı Kaydet
    const handleSavePage = async () => {
        if (!formTitle.trim()) {
            toast({ title: "Eksik Alan", description: "Lütfen sayfa başlığını giriniz.", variant: "destructive" });
            return;
        }
        setIsSavingPage(true);
        try {
            const pageId = editingPageId || `p${formGrade}-${formPageNumber}-${Date.now().toString(36)}`;
            const pageObj: KuranBookPage = {
                id: pageId,
                grade: formGrade,
                pageNumber: Number(formPageNumber) || 1,
                title: formTitle.trim(),
                surahInfo: formSurahInfo.trim() || `${formGrade}. Sınıf MEB`,
                description: formDescription.trim() || `${formGrade}. Sınıf MEB Ders Kitabı Sayfa ${formPageNumber}`,
                imageSrc: formImageSrc.trim() || `/kuran/${formGrade}/sayfa${formPageNumber}.jpg`,
                arabicPreview: formArabicPreview.trim() || undefined,
                ayahs: formAyahs.length > 0 ? formAyahs : undefined
            };

            const res = await saveCustomQuranBookPage(pageObj);
            if (res.success) {
                toast({ title: "Başarılı", description: "Okuma sayfası başarıyla kaydedildi." });
                setIsPageDialogOpen(false);
                await loadBookPages();
            } else {
                toast({ title: "Hata", description: res.error || "Sayfa kaydedilemedi.", variant: "destructive" });
            }
        } catch (e: any) {
            toast({ title: "Hata", description: e?.message || "Sayfa kaydedilirken sorun oluştu.", variant: "destructive" });
        } finally {
            setIsSavingPage(false);
        }
    };

    // Sayfa Kartından Doğrudan Görsel Yükle ve Firebase'e Kaydet
    const handleQuickUploadPageImage = async (page: KuranBookPage, file: File) => {
        setUploadingCardPageId(page.id);
        try {
            const { url } = await uploadKuranPageImage(file, {
                grade: page.grade,
                pageId: page.id,
                pageNumber: page.pageNumber
            });
            const res = await saveCustomQuranBookPage({ ...page, imageSrc: url });
            if (!res.success) {
                throw new Error(res.error || 'Görsel bağlantısı kaydedilemedi.');
            }
            if (res.pages) {
                setBookPages(res.pages);
            } else {
                await loadBookPages();
            }
            toast({
                title: "Görsel Firebase'e Kaydedildi!",
                description: `${page.grade}. Sınıf Sayfa ${page.pageNumber} görseli canlı veritabanına işlendi.`
            });
        } catch (err: any) {
            toast({
                title: 'Görsel Yükleme Hatası',
                description: err?.message || 'Görsel yüklenirken bir hata oluştu.',
                variant: 'destructive'
            });
        } finally {
            setUploadingCardPageId(null);
            if (quickPageImageInputRef.current) quickPageImageInputRef.current.value = '';
        }
    };

    // Sayfayı Sil Onayı
    const handleConfirmDeletePage = async () => {
        if (!pageToDelete) return;
        setIsDeletingPage(true);
        try {
            const res = await deleteCustomQuranBookPage(pageToDelete.id);
            if (res.success) {
                toast({ title: "Silindi", description: `Sayfa ${pageToDelete.pageNumber} (${pageToDelete.title}) kaldırıldı.` });
                setPageToDelete(null);
                await loadBookPages();
            } else {
                toast({ title: "Hata", description: res.error || "Sayfa silinemedi.", variant: "destructive" });
            }
        } catch (e: any) {
            toast({ title: "Hata", description: e?.message || "Sayfa silinemedi.", variant: "destructive" });
        } finally {
            setIsDeletingPage(false);
        }
    };

    // Tüm Sayfaları Varsayılana Sıfırla
    const handleResetPagesToDefault = () => {
        setIsResetBooksDialogOpen(true);
    };

    const handleConfirmResetPagesToDefault = async () => {
        setIsResettingBooks(true);
        setIsLoadingBookPages(true);
        try {
            const res = await resetCustomQuranBookPages();
            if (res.success) {
                toast({ title: "Sıfırlandı", description: "Ders kitabı sayfaları MEB varsayılanlarına döndürüldü." });
                setIsResetBooksDialogOpen(false);
                await loadBookPages();
            } else {
                toast({ title: "Hata", description: res.error, variant: "destructive" });
            }
        } catch (e: any) {
            toast({ title: "Hata", description: e?.message, variant: "destructive" });
        } finally {
            setIsResettingBooks(false);
            setIsLoadingBookPages(false);
        }
    };

    // MEB Ders Kitabı İstatistikleri (Seçili Sınıf İçin)
    const bookStats = useMemo(() => {
        const pagesForGrade = currentGradePages;
        const totalStudents = students.length;
        let studentsWithReadings = 0;
        let totalScoreSum = 0;
        let totalAssessments = 0;

        students.forEach(s => {
            const prog = progressMap[s.uid];
            const readings = prog?.bookReadings || {};
            let studentHasGradeReading = false;

            pagesForGrade.forEach(p => {
                const rec = readings[p.id];
                if (rec && rec.score !== undefined) {
                    totalScoreSum += rec.score;
                    totalAssessments++;
                    studentHasGradeReading = true;
                }
            });

            if (studentHasGradeReading) {
                studentsWithReadings++;
            }
        });

        const averageScore = totalAssessments > 0 ? Math.round(totalScoreSum / totalAssessments) : 0;
        const completionPercent = totalStudents > 0 ? Math.round((studentsWithReadings / totalStudents) * 100) : 0;

        return {
            pagesCount: pagesForGrade.length,
            totalStudents,
            studentsWithReadings,
            averageScore,
            totalAssessments,
            completionPercent
        };
    }, [students, progressMap, currentGradePages]);

    // Diyanet 30 Aşamalı Öğrenci İlerleme Bilgisi
    const getStudentStageInfo = useCallback((studentUid: string) => {
        const prog = progressMap[studentUid];
        if (!prog) {
            const stage1 = DIYANET_ELIFBA_STAGES[0];
            return {
                stepNumber: 1,
                level: 'letters' as const,
                currentTitle: stage1.shortTitle,
                fullTitle: stage1.title,
                completedCount: 0,
                percent: 0,
                badgeColor: 'bg-emerald-500/20 text-emerald-300 border-emerald-500/40',
                sectionTitle: stage1.sectionTitle,
                currentStageId: stage1.id
            };
        }

        if (prog.cuzPage && prog.cuzPage > 0) {
            return {
                stepNumber: 30,
                level: 'quran' as const,
                currentTitle: `Kur'an (Sayfa ${prog.cuzPage})`,
                fullTitle: `Adım 30: Kur'an-ı Kerim / Cüz (Sayfa ${prog.cuzPage})`,
                completedCount: 30,
                percent: 100,
                badgeColor: 'bg-emerald-500/20 text-emerald-300 border-emerald-500/40',
                sectionTitle: "IV. Bölüm: Dualar ve Kur'an-ı Kerim",
                currentStageId: 'cuz'
            };
        }

        let completedCount = 0;
        let highestCompletedStep = 0;

        for (const stage of DIYANET_ELIFBA_STAGES) {
            if (stage.category === 'quran') continue;
            if (isDiyanetStageCompleted(prog.stages, stage.id)) {
                completedCount++;
                if (stage.stepNumber > highestCompletedStep) {
                    highestCompletedStep = stage.stepNumber;
                }
            }
        }

        let activeStep = 1;

        // 1. Öğrencinin aktif olarak devam ettiği (in_progress) ve HENÜZ GEÇMEDİĞİ bir aşama var mı?
        const inProgressNotCompleted = DIYANET_ELIFBA_STAGES.find(s => {
            if (s.category === 'quran') return false;
            // Zaten geçilmiş / tamamlanmışsa in_progress olamaz
            if (isDiyanetStageCompleted(prog.stages, s.id)) return false;

            const stageData = prog.stages?.[s.id];
            if (stageData?.status === 'in_progress') return true;
            for (const [legacyId, mappedId] of Object.entries(LEGACY_STAGE_ALIASES)) {
                if (mappedId === s.id && prog.stages?.[legacyId]?.status === 'in_progress') {
                    return true;
                }
            }
            return false;
        });

        // 2. Sıradaki henüz geçilmemiş İLK Diyanet aşaması (Öğrencinin geçmediği ilk adım)
        const firstUncompletedStage = DIYANET_ELIFBA_STAGES.find(s => {
            if (s.category === 'quran') return false;
            return !isDiyanetStageCompleted(prog.stages, s.id);
        });

        if (inProgressNotCompleted) {
            activeStep = inProgressNotCompleted.stepNumber;
        } else if (firstUncompletedStage) {
            activeStep = firstUncompletedStage.stepNumber;
        } else if (highestCompletedStep > 0) {
            // Tüm aşamalar geçildiyse en son adımdan bir sonrakine geç (en fazla 30)
            activeStep = Math.min(30, highestCompletedStep + 1);
        } else if (prog.currentStageId) {
            activeStep = getDiyanetStepNumber(prog.currentStageId, prog.cuzPage);
        }

        const activeStage = getDiyanetStageByStep(activeStep) || DIYANET_ELIFBA_STAGES[0];
        const percent = Math.min(100, Math.round((completedCount / 30) * 100));

        let level: 'letters' | 'cezm_med' | 'advanced' | 'dualar' | 'quran' = 'letters';
        let badgeColor = 'bg-teal-500/20 text-teal-300 border-teal-500/40';

        if (activeStep >= 30) {
            level = 'quran';
            badgeColor = 'bg-emerald-500/20 text-emerald-300 border-emerald-500/40';
        } else if (activeStep === 29) {
            level = 'dualar';
            badgeColor = 'bg-rose-500/20 text-rose-300 border-rose-500/40';
        } else if (activeStep >= 20) {
            level = 'advanced';
            badgeColor = 'bg-amber-500/20 text-amber-300 border-amber-500/40';
        } else if (activeStep >= 9) {
            level = 'cezm_med';
            badgeColor = 'bg-sky-500/20 text-sky-300 border-sky-500/40';
        } else {
            level = 'letters';
            badgeColor = 'bg-emerald-500/20 text-emerald-300 border-emerald-500/40';
        }

        return {
            stepNumber: activeStep,
            level,
            currentTitle: activeStage.shortTitle,
            fullTitle: activeStage.title,
            completedCount,
            percent,
            badgeColor,
            sectionTitle: activeStage.sectionTitle,
            currentStageId: activeStage.id
        };
    }, [progressMap]);

    // Son Değerlendirme / Okutma Zamanı Bilgisi
    const getLastAssessedInfo = useCallback((studentUid: string) => {
        const prog = progressMap[studentUid];
        let latestMs: number | null = null;

        const considerDate = (val?: string) => {
            if (!val) return;
            const parsed = Date.parse(val);
            if (!isNaN(parsed) && (latestMs === null || parsed > latestMs)) {
                latestMs = parsed;
            }
        };

        if (prog) {
            considerDate(prog.lastAssessedAt);
            Object.values(prog.stages || {}).forEach((st: any) => considerDate(st?.completedAt));
            Object.values(prog.bookReadings || {}).forEach((br: any) => considerDate(br?.completedAt));
        }

        if (latestMs === null) {
            return {
                timestampMs: null as number | null,
                daysAgo: null as number | null,
                label: 'Hiç okutulmadı',
                tone: 'never' as const,
            };
        }

        const now = new Date();
        const todayMidnight = new Date(now.getFullYear(), now.getMonth(), now.getDate()).getTime();
        const d = new Date(latestMs);
        const assessedMidnight = new Date(d.getFullYear(), d.getMonth(), d.getDate()).getTime();
        const daysAgo = Math.max(0, Math.round((todayMidnight - assessedMidnight) / 86400000));

        const label =
            daysAgo === 0 ? 'Bugün okudu' :
            daysAgo === 1 ? 'Dün okudu' :
            `${daysAgo} gün önce`;

        const tone: 'fresh' | 'warm' | 'stale' =
            daysAgo <= 3 ? 'fresh' :
            daysAgo <= 6 ? 'warm' :
            'stale';

        return {
            timestampMs: latestMs,
            daysAgo,
            label,
            tone,
        };
    }, [progressMap]);

    // Filtrelenmiş ve Sıralanmış Öğrenci Listesi
    const filteredStudents = useMemo(() => {
        const filtered = students.filter(s => {
            const matchesSearch = !searchTerm.trim() ||
                (s.displayName || '').toLocaleLowerCase('tr').includes(searchTerm.toLocaleLowerCase('tr')) ||
                (s.studentNumber || '').includes(searchTerm);

            if (!matchesSearch) return false;

            const prog = progressMap[s.uid];
            const isQuran = (prog?.cuzPage && prog.cuzPage > 0) || isDiyanetStageCompleted(prog?.stages, 'cuz');
            const stepNum = getStudentStageInfo(s.uid).stepNumber;

            if (statusFilter === 'quran') return isQuran;
            if (statusFilter === 'advanced') return !isQuran && stepNum >= 20;
            if (statusFilter === 'cezm_med') return !isQuran && stepNum >= 9 && stepNum < 20;
            if (statusFilter === 'letters') return !isQuran && stepNum < 9;
            return true;
        });

        const sorted = [...filtered];
        if (sortBy === 'stale_first') {
            sorted.sort((a, b) => {
                const aMs = getLastAssessedInfo(a.uid).timestampMs ?? 0;
                const bMs = getLastAssessedInfo(b.uid).timestampMs ?? 0;
                if (aMs !== bMs) return aMs - bMs;
                const aStep = getStudentStageInfo(a.uid).stepNumber;
                const bStep = getStudentStageInfo(b.uid).stepNumber;
                if (aStep !== bStep) return aStep - bStep;
                return (a.displayName || '').localeCompare(b.displayName || '', 'tr', { sensitivity: 'base' });
            });
        } else if (sortBy === 'step_asc') {
            sorted.sort((a, b) => {
                const aStep = getStudentStageInfo(a.uid).stepNumber;
                const bStep = getStudentStageInfo(b.uid).stepNumber;
                if (aStep !== bStep) return aStep - bStep;
                const aCuz = progressMap[a.uid]?.cuzPage || 0;
                const bCuz = progressMap[b.uid]?.cuzPage || 0;
                if (aCuz !== bCuz) return aCuz - bCuz;
                const aMs = getLastAssessedInfo(a.uid).timestampMs ?? 0;
                const bMs = getLastAssessedInfo(b.uid).timestampMs ?? 0;
                if (aMs !== bMs) return aMs - bMs;
                return (a.displayName || '').localeCompare(b.displayName || '', 'tr', { sensitivity: 'base' });
            });
        } else if (sortBy === 'step_desc') {
            sorted.sort((a, b) => {
                const aStep = getStudentStageInfo(a.uid).stepNumber;
                const bStep = getStudentStageInfo(b.uid).stepNumber;
                if (aStep !== bStep) return bStep - aStep;
                const aCuz = progressMap[a.uid]?.cuzPage || 0;
                const bCuz = progressMap[b.uid]?.cuzPage || 0;
                if (aCuz !== bCuz) return bCuz - aCuz;
                return (a.displayName || '').localeCompare(b.displayName || '', 'tr', { sensitivity: 'base' });
            });
        } else {
            sorted.sort((a, b) => (a.displayName || '').localeCompare(b.displayName || '', 'tr', { sensitivity: 'base' }));
        }

        return sorted;
    }, [students, searchTerm, statusFilter, sortBy, progressMap, getStudentStageInfo, getLastAssessedInfo]);

    // Adım Grupları Görünümü için Öğrencileri Aktif Adıma Göre Grupla
    const stepGroups = useMemo(() => {
        const map = new Map<number, {
            stepNumber: number;
            stageId: string;
            title: string;
            shortTitle: string;
            sectionTitle: string;
            level: 'letters' | 'cezm_med' | 'advanced' | 'dualar' | 'quran';
            items: Array<{
                student: UserProfile;
                stageInfo: ReturnType<typeof getStudentStageInfo>;
                lastInfo: ReturnType<typeof getLastAssessedInfo>;
                cuzPage?: number;
            }>;
        }>();

        filteredStudents.forEach(student => {
            const stageInfo = getStudentStageInfo(student.uid);
            const lastInfo = getLastAssessedInfo(student.uid);
            const prog = progressMap[student.uid];
            const cuzPage = prog?.cuzPage;
            const stageDef = getDiyanetStageByStep(stageInfo.stepNumber);

            let group = map.get(stageInfo.stepNumber);
            if (!group) {
                group = {
                    stepNumber: stageInfo.stepNumber,
                    stageId: stageInfo.currentStageId,
                    title: stageInfo.stepNumber >= 30 ? "Adım 30: Kur'an-ı Kerim / Cüz" : (stageDef?.title || stageInfo.fullTitle),
                    shortTitle: stageInfo.stepNumber >= 30 ? "Kur'an / Cüz" : (stageDef?.shortTitle || stageInfo.currentTitle),
                    sectionTitle: stageInfo.sectionTitle,
                    level: stageInfo.level,
                    items: [],
                };
                map.set(stageInfo.stepNumber, group);
            }
            group.items.push({ student, stageInfo, lastInfo, cuzPage });
        });

        const groups = Array.from(map.values());
        groups.sort((a, b) => sortBy === 'step_desc' ? b.stepNumber - a.stepNumber : a.stepNumber - b.stepNumber);
        return groups;
    }, [filteredStudents, getStudentStageInfo, getLastAssessedInfo, progressMap, sortBy]);

    // 30 Adımlı Yol Haritası: her adımda kaç öğrenci var?
    const stepBuckets = useMemo(() => {
        const occupied = new Map(stepGroups.map(g => [g.stepNumber, g]));
        return [...DIYANET_ELIFBA_STAGES]
            .sort((a, b) => a.stepNumber - b.stepNumber)
            .map(stage => {
                const group = occupied.get(stage.stepNumber);
                const level: 'letters' | 'cezm_med' | 'advanced' | 'dualar' | 'quran' = group?.level || (
                    stage.category === 'quran' ? 'quran'
                        : stage.category === 'tanwin' || stage.category === 'advanced' || stage.category === 'dualar' ? 'advanced'
                            : stage.category === 'med' || stage.category === 'rules' ? 'cezm_med'
                                : 'letters'
                );
                return {
                    stepNumber: stage.stepNumber,
                    stageId: stage.id,
                    shortTitle: (stage.shortTitle || stage.title || '').replace(/^Adım\s+\d+:\s*/i, ''),
                    title: group?.title || stage.title,
                    sectionTitle: stage.sectionTitle,
                    level,
                    count: group?.items.length || 0,
                };
            });
    }, [stepGroups]);

    const visibleStepGroups = useMemo(
        () => (stepFilter === 'all' ? stepGroups : stepGroups.filter(g => g.stepNumber === stepFilter)),
        [stepGroups, stepFilter]
    );

    // Matris için filtrelenmiş aşama sütunları
    const matrixStages = useMemo(() => {
        if (matrixSection === 'all') {
            return DIYANET_ELIFBA_STAGES.filter(s => s.category !== 'quran');
        }
        return DIYANET_ELIFBA_STAGES.filter(s => s.section === matrixSection && s.category !== 'quran');
    }, [matrixSection]);

    const hasBranches = !!(currentClass && currentClass.branches && currentClass.branches.length > 0);
    const selectionReady = !!selectedClassId && !!selectedBranch;
    const selectionLabel = !selectedClassId
        ? 'Sınıf bekleniyor'
        : hasBranches && !selectedBranch
            ? 'Şube bekleniyor'
            : `${currentClass?.name || 'Sınıf'}${selectedBranch === 'all' ? ' • Tüm Şubeler' : selectedBranch ? ` • ${selectedBranch} Şubesi` : ''}`;

    const stepLevelGradient = (level: string) =>
        level === 'quran' ? 'from-emerald-500 via-teal-500 to-cyan-600'
            : level === 'advanced' || level === 'dualar' ? 'from-amber-500 via-orange-500 to-rose-500'
                : level === 'cezm_med' ? 'from-sky-500 via-blue-500 to-indigo-600'
                    : 'from-violet-500 via-purple-500 to-fuchsia-600';

    // Yol haritasından adım seç: o adımdaki öğrencilere odaklan
    const handleSelectStepFilter = (stepNumber: number) => {
        const next = stepFilter === stepNumber ? 'all' : stepNumber;
        setStepFilter(next);
        if (next !== 'all') {
            requestAnimationFrame(() => {
                document.getElementById('step-groups-list')?.scrollIntoView({ behavior: 'smooth', block: 'start' });
            });
        }
    };

    const handleBackToRoadmap = () => {
        setStepFilter('all');
        requestAnimationFrame(() => {
            document.getElementById('step-roadmap')?.scrollIntoView({ behavior: 'smooth', block: 'start' });
        });
    };

    return (
        <div className={cn(
            "min-h-screen font-sans transition-colors duration-300 relative overflow-hidden",
            ambianceTheme === 'dark'
                ? "bg-gradient-to-br from-indigo-950 via-[#150a30] to-fuchsia-950/90 text-slate-100"
                : "bg-[#F3F4FB] text-slate-900"
        )}>
            
            {/* SAF TABLO YAZDIRMA CSS */}
            <style media="print">{`
                @page { size: landscape; margin: 10mm; }
                body { background: white !important; color: black !important; }
                .print-hide { display: none !important; }
                .print-show { display: block !important; }
                table { width: 100% !important; border-collapse: collapse !important; border: 1px solid black !important; }
                th, td { border: 1px solid black !important; padding: 4px !important; color: black !important; font-size: 8pt !important; text-align: center !important; }
                th:first-child, td:first-child { text-align: left !important; }
            `}</style>

            {/* Premium renkli zemin ışıkları */}
            <div aria-hidden className="fixed inset-0 z-0 print-hide overflow-hidden pointer-events-none">
                {ambianceTheme === 'dark' ? (
                    <>
                        <div className="absolute top-[-20%] left-[-10%] w-[800px] h-[800px] rounded-full blur-[160px] bg-violet-600/25" />
                        <div className="absolute top-[-10%] right-[-5%] w-[600px] h-[600px] rounded-full blur-[140px] bg-fuchsia-600/20" />
                        <div className="absolute bottom-[-15%] right-[-10%] w-[700px] h-[700px] rounded-full blur-[150px] bg-cyan-600/15" />
                        <div className="absolute bottom-[0%] left-[-5%] w-[600px] h-[600px] rounded-full blur-[140px] bg-emerald-600/10" />
                        <div className="absolute top-[40%] left-[35%] w-[500px] h-[500px] rounded-full blur-[130px] bg-indigo-500/10" />
                        <div className="absolute inset-0 bg-[radial-gradient(circle_at_1px_1px,rgba(255,255,255,0.06)_1px,transparent_0)] bg-[size:28px_28px] opacity-30" />
                    </>
                ) : (
                    <>
                        <div className="absolute -top-40 right-[-8rem] h-[560px] w-[560px] rounded-full bg-fuchsia-300/30 blur-3xl" />
                        <div className="absolute top-1/4 left-[-10rem] h-[520px] w-[520px] rounded-full bg-indigo-300/30 blur-3xl" />
                        <div className="absolute bottom-[-12rem] left-1/3 h-[520px] w-[520px] rounded-full bg-amber-200/35 blur-3xl" />
                        <div className="absolute top-[45%] right-1/4 h-[420px] w-[420px] rounded-full bg-cyan-200/25 blur-3xl" />
                    </>
                )}
            </div>

            <div className="max-w-[1750px] mx-auto p-3 sm:p-6 md:p-8 relative z-10 space-y-6">

                {/* ──────────────────────────────────────────────────────────── */}
                {/* 1. ÜST GEZİNME, BAŞLIK VE KONTROLLER */}
                {/* ──────────────────────────────────────────────────────────── */}
                <header className="relative overflow-hidden rounded-[1.75rem] bg-gradient-to-br from-indigo-950 via-indigo-800 to-fuchsia-900 text-white shadow-[0_22px_50px_-24px_rgba(49,46,129,0.75)] ring-1 ring-white/10 print-hide">
                    <div aria-hidden className="pointer-events-none absolute -top-24 right-10 h-64 w-64 rounded-full bg-fuchsia-500/35 blur-3xl" />
                    <div aria-hidden className="pointer-events-none absolute -bottom-28 left-1/4 h-64 w-64 rounded-full bg-cyan-400/25 blur-3xl" />
                    <div aria-hidden className="pointer-events-none absolute top-0 left-1/3 h-40 w-40 rounded-full bg-amber-300/20 blur-3xl" />
                    <div aria-hidden className="pointer-events-none absolute inset-x-0 top-0 h-px bg-gradient-to-r from-transparent via-amber-200/70 to-transparent" />

                    <div className="relative z-10 flex flex-col gap-4 p-4 sm:p-5">
                        <div className="flex flex-wrap items-start justify-between gap-4">
                            {/* Sol: Geri Butonu + Logo + Başlık */}
                            <div className="flex min-w-0 items-center gap-3.5">
                                <Link
                                    href="/teacher/scales"
                                    title="Ölçekler Paneline Dön"
                                    aria-label="Ölçekler Paneline Dön"
                                    className="flex h-12 w-12 shrink-0 touch-manipulation items-center justify-center rounded-2xl border border-white/15 bg-white/10 text-white transition-all hover:bg-white/20 active:scale-95 focus-visible:outline-none focus-visible:ring-4 focus-visible:ring-amber-400"
                                >
                                    <ArrowLeft className="h-6 w-6" />
                                </Link>

                                <div className="hidden h-12 w-12 shrink-0 items-center justify-center rounded-2xl bg-gradient-to-br from-emerald-400 via-teal-500 to-indigo-500 text-white shadow-lg shadow-teal-500/30 ring-1 ring-white/30 sm:flex">
                                    <BookOpen className="h-6 w-6" />
                                </div>

                                <div className="min-w-0">
                                    <div className="flex flex-wrap items-center gap-2">
                                        <h1 className="font-headline text-xl font-black leading-tight tracking-tight text-white sm:text-2xl md:text-3xl">
                                            Kur&apos;an-ı Kerim &amp; Elifba Takip Merkezi
                                        </h1>
                                        <Badge className="border-0 bg-gradient-to-r from-emerald-400 to-teal-500 px-2.5 py-0.5 text-[11px] font-black text-emerald-950 shadow-sm">
                                            Diyanet 30 Adım Müfredatı
                                        </Badge>
                                        <Badge className={cn(
                                            "border-0 px-2.5 py-0.5 text-[11px] font-black text-white shadow-sm",
                                            activeModule === 'elifba_macera'
                                                ? "bg-gradient-to-r from-sky-500 to-indigo-600"
                                                : "bg-gradient-to-r from-fuchsia-500 to-purple-600"
                                        )}>
                                            {activeModule === 'elifba_macera' ? 'Kayıtlı Öğrenciler' : 'Sanal Öğrenciler'}
                                        </Badge>
                                        {className && (
                                            <Badge variant="outline" className="border-white/25 bg-white/10 font-mono text-xs font-bold text-amber-200">
                                                {className}
                                            </Badge>
                                        )}
                                    </div>
                                    <p className="mt-1 max-w-3xl text-xs font-medium text-indigo-100/85 sm:text-sm">
                                        Diyanet İşleri Başkanlığı Elifba basamakları ile sanal öğrencilerin adım adım canlı sözlü test ve gelişim takibi
                                    </p>
                                </div>
                            </div>

                            {/* Sağ üst: Tahta Modu + Tam Ekran + Tema */}
                            <div className="flex flex-wrap items-center gap-2">
                                <button
                                    type="button"
                                    onClick={toggleBoardMode}
                                    title="Akıllı Tahta Modu: yazıları büyütür ve animasyonları azaltır"
                                    aria-label="Akıllı Tahta Modu"
                                    aria-pressed={boardMode}
                                    className={cn(
                                        "inline-flex h-12 touch-manipulation items-center gap-2 rounded-2xl border-2 border-b-[3px] px-3.5 text-xs font-extrabold transition-all active:translate-y-[1px] sm:px-4 sm:text-sm focus-visible:outline-none focus-visible:ring-4 focus-visible:ring-amber-400",
                                        boardMode
                                            ? "border-amber-500/70 border-b-amber-600 bg-gradient-to-b from-amber-300 to-amber-400 text-amber-950 shadow-lg shadow-amber-500/25"
                                            : "border-white/15 border-b-white/25 bg-white/10 text-white hover:bg-white/20"
                                    )}
                                >
                                    <Monitor className="h-5 w-5" />
                                    <span className="hidden sm:inline">Tahta Modu</span>
                                </button>

                                <button
                                    type="button"
                                    onClick={toggleFullscreen}
                                    aria-label={isFullscreen ? 'Tam ekrandan çık' : 'Tam ekran yap'}
                                    title={isFullscreen ? 'Tam Ekrandan Çık' : 'Tam Ekran (Akıllı Tahta)'}
                                    className="flex h-12 w-12 touch-manipulation items-center justify-center rounded-2xl border border-white/15 bg-white/10 text-white transition-all hover:bg-white/20 active:scale-95 focus-visible:outline-none focus-visible:ring-4 focus-visible:ring-amber-400"
                                >
                                    {isFullscreen ? <Minimize2 className="h-5 w-5" /> : <Maximize2 className="h-5 w-5" />}
                                </button>

                                <button
                                    type="button"
                                    onClick={toggleAmbianceTheme}
                                    aria-label="Aydınlık / Karanlık Tema"
                                    title="Akıllı Tahta / Aydınlık Sınıf Teması"
                                    className="flex h-12 w-12 touch-manipulation items-center justify-center rounded-2xl border border-white/15 bg-white/10 text-amber-300 transition-all hover:bg-white/20 active:scale-95 focus-visible:outline-none focus-visible:ring-4 focus-visible:ring-amber-400"
                                >
                                    {ambianceTheme === 'dark' ? <Sun className="h-5 w-5" /> : <Moon className="h-5 w-5" />}
                                </button>
                            </div>
                        </div>

                        {/* Kontrol çubuğu: sınıf/şube, görünüm, kumanda ve yazdırma */}
                        <div className="flex flex-wrap items-center gap-2.5 rounded-2xl border border-white/10 bg-white/[0.07] p-2.5 backdrop-blur-sm">
                            {/* Görünüm Modu Değiştirici: Pano vs Adım Grupları vs Matris */}
                            <div className="flex items-center gap-1 rounded-2xl border border-white/10 bg-white/[0.06] p-1">
                                <button
                                    type="button"
                                    onClick={() => setViewMode('cards')}
                                    aria-pressed={viewMode === 'cards'}
                                    className={cn(
                                        "inline-flex min-h-[40px] touch-manipulation items-center gap-1.5 rounded-xl px-3 py-1.5 text-xs font-bold transition-all active:scale-[0.98] focus-visible:outline-none focus-visible:ring-4 focus-visible:ring-amber-400",
                                        viewMode === 'cards'
                                            ? "bg-gradient-to-r from-violet-500 to-indigo-600 text-white shadow-md shadow-violet-900/40"
                                            : "text-indigo-100/80 hover:bg-white/10 hover:text-white"
                                    )}
                                    title="Kart / Pano Görünümü"
                                >
                                    <LayoutGrid className="w-3.5 h-3.5" />
                                    <span className="hidden sm:inline">Pano</span>
                                </button>
                                <button
                                    type="button"
                                    onClick={() => setViewMode('groups')}
                                    aria-pressed={viewMode === 'groups'}
                                    className={cn(
                                        "inline-flex min-h-[40px] touch-manipulation items-center gap-1.5 rounded-xl px-3 py-1.5 text-xs font-bold transition-all active:scale-[0.98] focus-visible:outline-none focus-visible:ring-4 focus-visible:ring-amber-400",
                                        viewMode === 'groups'
                                            ? "bg-gradient-to-r from-emerald-500 to-teal-600 text-white shadow-md shadow-emerald-900/40"
                                            : "text-indigo-100/80 hover:bg-white/10 hover:text-white"
                                    )}
                                    title="Kimin hangi adımda kaldığını gruplar halinde gör"
                                >
                                    <Layers className="w-3.5 h-3.5" />
                                    <span className="hidden sm:inline">Adımlara Göre</span>
                                </button>
                                <button
                                    type="button"
                                    onClick={() => setViewMode('matrix')}
                                    aria-pressed={viewMode === 'matrix'}
                                    className={cn(
                                        "inline-flex min-h-[40px] touch-manipulation items-center gap-1.5 rounded-xl px-3 py-1.5 text-xs font-bold transition-all active:scale-[0.98] focus-visible:outline-none focus-visible:ring-4 focus-visible:ring-amber-400",
                                        viewMode === 'matrix'
                                            ? "bg-gradient-to-r from-cyan-500 to-blue-600 text-white shadow-md shadow-cyan-900/40"
                                            : "text-indigo-100/80 hover:bg-white/10 hover:text-white"
                                    )}
                                    title="Kuşbakışı Detaylı Tablo Görünümü"
                                >
                                    <Table2 className="w-3.5 h-3.5" />
                                    <span className="hidden sm:inline">Matris (30 Adım)</span>
                                </button>
                            </div>

                            {/* Telefon QR Kumandası */}
                            <button
                                type="button"
                                onClick={() => setIsRemoteModalOpen(true)}
                                className={cn(
                                    "inline-flex h-11 touch-manipulation items-center gap-1.5 rounded-2xl border px-3 text-xs font-bold transition-all active:scale-[0.98] focus-visible:outline-none focus-visible:ring-4 focus-visible:ring-amber-400",
                                    quranRemote.isPhoneConnected
                                        ? "border-emerald-400/60 bg-emerald-500 text-white shadow-md shadow-emerald-900/30"
                                        : "border-white/15 bg-white/10 text-indigo-100 hover:bg-white/20"
                                )}
                                title="Telefonla uzaktan Doğru / Yardımla / Yanlış işaretlemek için QR Kumanda aç"
                            >
                                <Smartphone className="h-4 w-4" />
                                <span>{quranRemote.isPhoneConnected ? 'Kumanda Bağlı' : 'Kumanda (QR)'}</span>
                            </button>

                            {/* Toplu Sınıf Listesi & Raporu Butonu */}
                            <button
                                type="button"
                                onClick={() => setIsClassReportOpen(true)}
                                className="inline-flex h-11 touch-manipulation items-center gap-1.5 rounded-2xl bg-gradient-to-r from-emerald-500 via-teal-500 to-indigo-500 px-3.5 text-xs font-black text-white shadow-lg shadow-emerald-900/30 transition-all hover:-translate-y-0.5 hover:brightness-110 active:translate-y-0 active:scale-[0.98] focus-visible:outline-none focus-visible:ring-4 focus-visible:ring-amber-400"
                                title="Tüm sınıfın takip çizelgesini, harf hatalarını, Excel çıktısını ve A4 resmi belgesini aç"
                            >
                                <FileSpreadsheet className="h-4 w-4" />
                                <span>Toplu Sınıf Listesi &amp; Raporu</span>
                            </button>

                            {/* Kur'an / Elifba Adım Çalışma Kağıdı Yazdırma Butonu */}
                            <button
                                type="button"
                                onClick={() => setIsWorksheetPrintOpen(true)}
                                className="inline-flex h-11 touch-manipulation items-center gap-1.5 rounded-2xl bg-gradient-to-r from-amber-400 via-orange-400 to-rose-500 px-3.5 text-xs font-black text-slate-950 shadow-lg shadow-amber-900/30 transition-all hover:-translate-y-0.5 hover:brightness-110 active:translate-y-0 active:scale-[0.98] focus-visible:outline-none focus-visible:ring-4 focus-visible:ring-amber-400"
                                title="Öğrencilerin evde veya derste çalışması için tekli veya çoklu Kur'an / Elifba adımlarını A4 çalışma kağıdı olarak yazdır"
                            >
                                <Printer className="h-4 w-4" />
                                <span>Çalışma Kağıdı Yazdır</span>
                            </button>
                        </div>
                    </div>
                </header>

                {/* ──────────────────────────────────────────────────────────── */}
                {/* 1.B AKILLI TAHTA SINIF & ŞUBE HIZLI SEÇİM PANELİ */}
                {/* ──────────────────────────────────────────────────────────── */}
                <section
                    aria-label="Sınıf ve şube seçimi"
                    className={cn(
                        "relative overflow-hidden rounded-3xl border p-4 shadow-[0_18px_45px_-30px_rgba(79,70,229,0.45)] backdrop-blur-sm sm:p-5 print-hide",
                        ambianceTheme === 'dark'
                            ? "border-white/10 bg-white/[0.06] ring-1 ring-white/5"
                            : "border-slate-200/80 bg-white/90"
                    )}
                >
                    <span aria-hidden className="absolute inset-x-0 top-0 h-1.5 bg-gradient-to-r from-indigo-500 via-fuchsia-500 to-amber-400" />

                    <div className="space-y-4">
                        <div className="flex flex-wrap items-center justify-between gap-3">
                            <div className="flex items-center gap-3">
                                <span className="flex h-11 w-11 shrink-0 items-center justify-center rounded-2xl bg-gradient-to-br from-indigo-500 via-purple-500 to-fuchsia-600 text-white shadow-lg shadow-indigo-500/30 ring-1 ring-white/25">
                                    <GraduationCap className="h-5 w-5" />
                                </span>
                                <div>
                                    <h2 className={cn("font-headline text-base font-black tracking-tight sm:text-lg", ambianceTheme === 'dark' ? "text-white" : "text-slate-900")}>
                                        Sınıf &amp; Şube Seçimi
                                    </h2>
                                    <p className={cn("text-xs font-medium sm:text-sm", ambianceTheme === 'dark' ? "text-slate-400" : "text-slate-500")}>
                                        Akıllı tahtada tek dokunuşla sınıf ve şube seçin
                                    </p>
                                </div>
                            </div>

                            <div
                                aria-live="polite"
                                className={cn(
                                    "inline-flex min-h-[44px] max-w-full items-center gap-2 rounded-2xl border px-4 text-xs font-extrabold sm:text-sm",
                                    selectionReady
                                        ? "border-emerald-400/40 bg-gradient-to-r from-emerald-500 to-teal-500 text-white shadow-md shadow-emerald-900/20"
                                        : ambianceTheme === 'dark'
                                            ? "border-amber-400/40 bg-amber-400/15 text-amber-200"
                                            : "border-amber-300 bg-amber-50 text-amber-800"
                                )}
                            >
                                {selectionReady ? <Check className="h-4 w-4 shrink-0" /> : <Sparkles className="h-4 w-4 shrink-0" />}
                                <span className="truncate">{selectionLabel}</span>
                            </div>
                        </div>

                        <div className="space-y-4">
                            {/* 1. Sınıf */}
                            <div className="space-y-2.5">
                                <div className="flex items-center gap-2">
                                    <span className="flex h-6 w-6 items-center justify-center rounded-full bg-indigo-600 text-[11px] font-black text-white shadow-sm">1</span>
                                    <span className={cn("text-xs font-extrabold uppercase tracking-wider", ambianceTheme === 'dark' ? "text-indigo-200" : "text-indigo-700")}>
                                        Sınıf Seçin
                                    </span>
                                </div>

                                {isLoadingClasses ? (
                                    <div className={cn(
                                        "flex min-h-[64px] items-center justify-center gap-2 rounded-2xl border-2 border-dashed text-sm font-bold",
                                        ambianceTheme === 'dark' ? "border-white/10 text-slate-400" : "border-slate-200 text-slate-400"
                                    )}>
                                        <Loader2 className="h-4 w-4 animate-spin" /> Sınıflar yükleniyor...
                                    </div>
                                ) : allClasses.length === 0 ? (
                                    <div className={cn(
                                        "flex min-h-[64px] items-center justify-center rounded-2xl border-2 border-dashed px-4 text-center text-sm font-bold",
                                        ambianceTheme === 'dark' ? "border-white/10 text-slate-400" : "border-slate-200 text-slate-400"
                                    )}>
                                        Kayıtlı sınıf bulunamadı
                                    </div>
                                ) : (
                                    <div className="grid grid-cols-2 gap-2.5 sm:grid-cols-4">
                                        {allClasses.map((c, i) => {
                                            const active = selectedClassId === c.id;
                                            const gradients = [
                                                'from-indigo-500 via-purple-500 to-fuchsia-600 shadow-indigo-500/30',
                                                'from-emerald-500 via-teal-500 to-cyan-600 shadow-teal-500/30',
                                                'from-violet-500 via-purple-600 to-indigo-600 shadow-violet-500/30',
                                                'from-amber-500 via-orange-500 to-rose-500 shadow-orange-500/30',
                                                'from-sky-500 via-blue-500 to-indigo-600 shadow-blue-500/30',
                                                'from-rose-500 via-pink-500 to-fuchsia-600 shadow-pink-500/30',
                                            ];
                                            return (
                                                <button
                                                    key={c.id}
                                                    type="button"
                                                    onClick={() => selectClass(c.id)}
                                                    aria-pressed={active}
                                                    className={cn(
                                                        "inline-flex min-h-[64px] w-full touch-manipulation items-center justify-center gap-2.5 rounded-2xl border-2 border-b-4 px-4 text-lg font-black transition-all duration-200 active:translate-y-[2px] active:scale-[0.98] focus-visible:outline-none focus-visible:ring-4 focus-visible:ring-amber-400 sm:text-xl",
                                                        active
                                                            ? cn("border-transparent border-b-black/20 bg-gradient-to-br text-white shadow-lg", gradients[i % gradients.length])
                                                            : ambianceTheme === 'dark'
                                                                ? "border-white/10 border-b-white/5 bg-white/[0.06] text-slate-100 hover:border-indigo-400/50 hover:bg-white/10"
                                                                : "border-slate-200 border-b-slate-300 bg-white text-slate-800 hover:border-indigo-300 hover:bg-indigo-50/70"
                                                    )}
                                                >
                                                    {active && (
                                                        <span className="flex h-7 w-7 items-center justify-center rounded-lg bg-white/25">
                                                            <Check className="h-4 w-4" />
                                                        </span>
                                                    )}
                                                    {c.name}
                                                </button>
                                            );
                                        })}
                                    </div>
                                )}
                            </div>

                            {/* 2. Şube */}
                            <div className={cn("space-y-2.5 border-t pt-4", ambianceTheme === 'dark' ? "border-white/10" : "border-slate-200/70")}>
                                <div className="flex items-center gap-2">
                                    <span className="flex h-6 w-6 items-center justify-center rounded-full bg-fuchsia-600 text-[11px] font-black text-white shadow-sm">2</span>
                                    <span className={cn("text-xs font-extrabold uppercase tracking-wider", ambianceTheme === 'dark' ? "text-fuchsia-200" : "text-fuchsia-700")}>
                                        Şube Seçin
                                    </span>
                                </div>

                                {!currentClass ? (
                                    <div className={cn(
                                        "flex min-h-[64px] items-center justify-center rounded-2xl border-2 border-dashed px-4 text-center text-sm font-bold",
                                        ambianceTheme === 'dark' ? "border-white/10 text-slate-400" : "border-slate-200 text-slate-400"
                                    )}>
                                        Önce yukarıdan bir sınıf seçin
                                    </div>
                                ) : hasBranches ? (
                                    <div className="grid grid-cols-2 gap-2.5 sm:grid-cols-3 lg:grid-cols-5">
                                        <button
                                            type="button"
                                            onClick={() => setSelectedBranch('all')}
                                            aria-pressed={selectedBranch === 'all'}
                                            className={cn(
                                                "inline-flex min-h-[60px] w-full touch-manipulation items-center justify-center gap-2 rounded-2xl border-2 border-b-4 px-3 text-base font-black transition-all duration-200 active:translate-y-[2px] active:scale-[0.98] focus-visible:outline-none focus-visible:ring-4 focus-visible:ring-amber-400",
                                                selectedBranch === 'all'
                                                    ? "border-transparent border-b-black/20 bg-gradient-to-r from-indigo-600 via-fuchsia-600 to-fuchsia-500 text-white shadow-lg shadow-fuchsia-500/25"
                                                    : ambianceTheme === 'dark'
                                                        ? "border-white/10 border-b-white/5 bg-white/[0.06] text-slate-100 hover:border-fuchsia-400/50 hover:bg-white/10"
                                                        : "border-slate-200 border-b-slate-300 bg-white text-slate-800 hover:border-fuchsia-300 hover:bg-fuchsia-50/70"
                                            )}
                                        >
                                            <Users className="h-5 w-5" />
                                            Tüm Şubeler
                                        </button>

                                        {(currentClass.branches || []).map((b) => {
                                            const active = selectedBranch === b;
                                            return (
                                                <button
                                                    key={b}
                                                    type="button"
                                                    onClick={() => setSelectedBranch(b)}
                                                    aria-pressed={active}
                                                    className={cn(
                                                        "inline-flex min-h-[60px] w-full touch-manipulation items-center justify-center gap-2 rounded-2xl border-2 border-b-4 px-3 text-base font-black transition-all duration-200 active:translate-y-[2px] active:scale-[0.98] focus-visible:outline-none focus-visible:ring-4 focus-visible:ring-amber-400",
                                                        active
                                                            ? "border-transparent border-b-black/20 bg-gradient-to-r from-indigo-600 via-fuchsia-600 to-fuchsia-500 text-white shadow-lg shadow-fuchsia-500/25"
                                                            : ambianceTheme === 'dark'
                                                                ? "border-white/10 border-b-white/5 bg-white/[0.06] text-slate-100 hover:border-fuchsia-400/50 hover:bg-white/10"
                                                                : "border-slate-200 border-b-slate-300 bg-white text-slate-800 hover:border-fuchsia-300 hover:bg-fuchsia-50/70"
                                                    )}
                                                >
                                                    {active && <Check className="h-5 w-5" />}
                                                    {b} Şubesi
                                                </button>
                                            );
                                        })}
                                    </div>
                                ) : (
                                    <div className={cn(
                                        "flex min-h-[64px] items-center justify-center gap-2 rounded-2xl border-2 border-dashed px-4 text-center text-sm font-bold",
                                        ambianceTheme === 'dark' ? "border-emerald-400/30 text-emerald-300" : "border-emerald-300 bg-emerald-50/60 text-emerald-700"
                                    )}>
                                        <Check className="h-4 w-4 shrink-0" /> Bu sınıfta şube ayrımı yok — tüm öğrenciler seçildi
                                    </div>
                                )}
                            </div>
                        </div>
                    </div>
                </section>

                {/* ──────────────────────────────────────────────────────────── */}
                {/* MODÜL GEÇİŞ SEKMELERİ: ELİFBA & DİYANET vs MEB vs MACERA */}
                {/* ──────────────────────────────────────────────────────────── */}
                <div className="flex flex-col gap-3 print-hide">
                    <div className="flex flex-col gap-3 xl:flex-row xl:items-center xl:justify-between">
                        <div className={cn(
                            "inline-flex w-full flex-wrap items-center gap-1.5 rounded-2xl border p-1.5 shadow-[0_18px_45px_-30px_rgba(79,70,229,0.45)] backdrop-blur-sm xl:w-auto",
                            ambianceTheme === 'dark' ? "border-white/10 bg-white/5" : "border-slate-200/80 bg-white/85"
                        )}>
                            <button
                                type="button"
                                onClick={() => setActiveModule('elifba')}
                                aria-pressed={activeModule === 'elifba'}
                                className={cn(
                                    "inline-flex min-h-[52px] touch-manipulation items-center gap-2 rounded-xl px-4 py-2.5 text-xs font-black transition-all active:scale-[0.98] focus-visible:outline-none focus-visible:ring-4 focus-visible:ring-amber-400 sm:text-sm",
                                    activeModule === 'elifba'
                                        ? "bg-gradient-to-r from-emerald-600 to-teal-600 text-white shadow-lg shadow-emerald-900/40 ring-1 ring-white/20"
                                        : ambianceTheme === 'dark' ? "text-slate-300 hover:bg-white/10 hover:text-white" : "text-slate-600 hover:bg-slate-100 hover:text-slate-900"
                                )}
                            >
                                <Sparkles className="h-4 w-4 text-emerald-300" />
                                <span>Elifba &amp; Diyanet Takibi (30 Adım)</span>
                            </button>

                            <button
                                type="button"
                                onClick={() => setActiveModule('elifba_macera')}
                                aria-pressed={activeModule === 'elifba_macera'}
                                className={cn(
                                    "inline-flex min-h-[52px] touch-manipulation items-center gap-2 rounded-xl px-4 py-2.5 text-xs font-black transition-all active:scale-[0.98] focus-visible:outline-none focus-visible:ring-4 focus-visible:ring-amber-400 sm:text-sm",
                                    activeModule === 'elifba_macera'
                                        ? "bg-gradient-to-r from-sky-500 via-blue-600 to-indigo-600 text-white shadow-lg shadow-sky-900/40 ring-1 ring-white/20"
                                        : ambianceTheme === 'dark' ? "text-slate-300 hover:bg-white/10 hover:text-white" : "text-slate-600 hover:bg-slate-100 hover:text-slate-900"
                                )}
                            >
                                <span>🗺️</span>
                                <span>Elifba Macerası (Kayıtlı Öğrenciler)</span>
                                <Badge className={cn(
                                    "border font-mono text-[10px] px-1.5 py-0",
                                    activeModule === 'elifba_macera'
                                        ? "border-white/30 bg-white/20 text-white"
                                        : ambianceTheme === 'dark' ? "border-sky-400/40 bg-sky-400/20 text-sky-300" : "border-sky-200 bg-sky-100 text-sky-800"
                                )}>
                                    30 Diyanet Adımı
                                </Badge>
                            </button>

                            <button
                                type="button"
                                onClick={() => setActiveModule('book_readings')}
                                aria-pressed={activeModule === 'book_readings'}
                                className={cn(
                                    "inline-flex min-h-[52px] touch-manipulation items-center gap-2 rounded-xl px-4 py-2.5 text-xs font-black transition-all active:scale-[0.98] focus-visible:outline-none focus-visible:ring-4 focus-visible:ring-amber-400 sm:text-sm",
                                    activeModule === 'book_readings'
                                        ? "bg-gradient-to-r from-violet-600 via-purple-600 to-pink-600 text-white shadow-lg shadow-purple-900/40 ring-1 ring-white/20"
                                        : ambianceTheme === 'dark' ? "text-slate-300 hover:bg-white/10 hover:text-white" : "text-slate-600 hover:bg-slate-100 hover:text-slate-900"
                                )}
                            >
                                <BookOpen className="h-4 w-4 text-purple-300" />
                                <span>Ders Kitabı Okuma Sayfaları (MEB)</span>
                                <Badge className={cn(
                                    "border font-mono text-[10px] px-1.5 py-0",
                                    activeModule === 'book_readings'
                                        ? "border-white/30 bg-white/20 text-white"
                                        : ambianceTheme === 'dark' ? "border-amber-400/40 bg-amber-400/20 text-amber-300" : "border-amber-200 bg-amber-100 text-amber-800"
                                )}>
                                    10 Kriterli Rubrik
                                </Badge>
                            </button>
                        </div>

                        {/* Hızlı Bilgi Rozeti */}
                        <div className={cn(
                            "flex items-center gap-2 self-start rounded-2xl border px-3.5 py-2 text-xs font-semibold xl:self-auto",
                            ambianceTheme === 'dark' ? "border-white/10 bg-white/5 text-slate-300" : "border-slate-200/80 bg-white/85 text-slate-600"
                        )}>
                            {activeModule === 'elifba' ? (
                                <span className="flex items-center gap-1.5">
                                    <span className="h-2 w-2 rounded-full bg-emerald-400" />
                                    30 basamaklı Diyanet müfredatı üzerinden harf, tecvid ve cüz takibi
                                </span>
                            ) : activeModule === 'elifba_macera' ? (
                                <span className="flex items-center gap-1.5">
                                    <span className="h-2 w-2 rounded-full bg-sky-400" />
                                    Kayıtlı öğrencilerin Diyanet 30 Adım Macerası (bağımsız + tek tıkla eşitleme)
                                </span>
                            ) : (
                                <span className="flex items-center gap-1.5">
                                    <span className="h-2 w-2 rounded-full bg-purple-400" />
                                    5, 6, 7 ve 8. Sınıf Kur&apos;an ders kitabı okuma sayfaları &amp; akıllı tahta tilavet sınavı
                                </span>
                            )}
                        </div>
                    </div>
                </div>

                {activeModule === 'elifba' ? (
                    <>
                        {/* ──────────────────────────────────────────────────────────── */}
                        {/* 2. DİYANET 30 ADIM İSTATİSTİK ŞERİDİ */}
                        {/* ──────────────────────────────────────────────────────────── */}
                        <div className="grid grid-cols-2 gap-3 sm:gap-4 lg:grid-cols-5 print-hide">
                            {([
                                { key: 'total', label: 'Toplam Öğrenci', icon: Users, grad: 'from-violet-500 to-purple-600', bar: 'from-violet-400 via-purple-500 to-fuchsia-500', value: stats.total },
                                { key: 'letters', label: 'Harf & Harekeler (1-8)', icon: Award, grad: 'from-emerald-500 to-teal-600', bar: 'from-emerald-400 via-teal-500 to-cyan-500', value: stats.lettersCount },
                                { key: 'cezm', label: 'Cezm/Med/Şedde (9-19)', icon: GraduationCap, grad: 'from-sky-500 to-blue-600', bar: 'from-sky-400 via-blue-500 to-indigo-500', value: stats.cezmMedCount },
                                { key: 'advanced', label: 'Tenvin/Kaideler (20-29)', icon: Sparkles, grad: 'from-amber-500 to-orange-600', bar: 'from-amber-400 via-orange-500 to-rose-500', value: stats.advancedCount },
                                {
                                    key: 'quran',
                                    label: "Kur'an / Cüz (30)",
                                    icon: BookOpen,
                                    grad: 'from-cyan-500 to-teal-600',
                                    bar: 'from-cyan-400 via-teal-500 to-emerald-500',
                                    value: (
                                        <>
                                            {stats.quranCount}{' '}
                                            <span className="font-mono text-xs font-bold opacity-80">({stats.quranPercent}%)</span>
                                        </>
                                    ),
                                },
                            ] as { key: string; label: string; icon: React.ComponentType<{ className?: string }>; grad: string; bar: string; value: React.ReactNode }[]).map((s) => {
                                const Icon = s.icon;
                                return (
                                    <div
                                        key={s.key}
                                        className={cn(
                                            "group relative overflow-hidden rounded-3xl border p-4 shadow-[0_16px_40px_-28px_rgba(79,70,229,0.5)] transition-all duration-200 hover:-translate-y-1 hover:shadow-[0_22px_45px_-24px_rgba(79,70,229,0.55)] active:translate-y-0",
                                            s.key === 'quran' && "col-span-2 lg:col-span-1",
                                            ambianceTheme === 'dark'
                                                ? "border-white/12 bg-white/[0.06] text-white ring-1 ring-white/5 backdrop-blur-sm"
                                                : "border-slate-200/80 bg-white text-slate-900"
                                        )}
                                    >
                                        <span aria-hidden className={cn("absolute inset-x-0 top-0 h-1.5 bg-gradient-to-r", s.bar)} />
                                        <span aria-hidden className={cn("pointer-events-none absolute -right-8 -top-8 h-24 w-24 rounded-full bg-gradient-to-br opacity-15 blur-2xl transition-opacity group-hover:opacity-25", s.grad)} />
                                        <div className="flex items-center gap-3.5">
                                            <div className={cn(
                                                "flex h-12 w-12 shrink-0 items-center justify-center rounded-2xl bg-gradient-to-br text-white shadow-lg ring-1 ring-white/25 transition-transform group-hover:scale-105",
                                                s.grad
                                            )}>
                                                <Icon className="h-5 w-5" />
                                            </div>
                                            <div className="min-w-0">
                                                <div className={cn(
                                                    "text-[11px] font-extrabold uppercase tracking-wide",
                                                    ambianceTheme === 'dark' ? "text-slate-300" : "text-slate-500"
                                                )}>
                                                    {s.label}
                                                </div>
                                                <div className="text-xl font-black sm:text-2xl">{s.value}</div>
                                            </div>
                                        </div>
                                    </div>
                                );
                            })}
                        </div>

                {/* ──────────────────────────────────────────────────────────── */}
                {/* 3. ARAMA VE SEVİYE FİLTRELERİ */}
                {/* ──────────────────────────────────────────────────────────── */}
                <div className={cn(
                    "space-y-3 rounded-3xl border p-3 shadow-[0_18px_45px_-30px_rgba(79,70,229,0.45)] backdrop-blur-sm transition-all sm:p-4 print-hide",
                    ambianceTheme === 'dark'
                        ? "border-white/10 bg-white/5 ring-1 ring-white/5"
                        : "border-slate-200/80 bg-white/85"
                )}>
                    <div className="flex flex-col gap-3 xl:flex-row xl:items-center xl:justify-between">
                        {/* Sol: İsim / No Arama + Akıllı Sıralama */}
                        <div className="flex max-w-2xl flex-1 flex-col gap-2 sm:flex-row sm:items-center">
                            <div className="relative w-full sm:flex-1">
                                <Search className="pointer-events-none absolute left-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-indigo-500" />
                                <Input
                                    ref={studentSearchRef}
                                    placeholder="Öğrenci adı veya okul no ile ara..."
                                    aria-label="Öğrenci ara"
                                    value={searchTerm}
                                    onChange={(e) => setSearchTerm(e.target.value)}
                                    className={cn(
                                        "h-11 rounded-2xl border pl-10 pr-10 text-sm font-medium shadow-sm transition-shadow focus-visible:outline-none focus-visible:ring-4 focus-visible:ring-indigo-500/25",
                                        ambianceTheme === 'dark'
                                            ? "border-white/15 bg-white/8 text-white placeholder:text-slate-400"
                                            : "border-slate-200 bg-slate-50 text-slate-900 placeholder:text-slate-400 focus:bg-white"
                                    )}
                                />
                                {searchTerm ? (
                                    <button
                                        type="button"
                                        onClick={() => setSearchTerm('')}
                                        aria-label="Aramayı temizle"
                                        className="absolute right-1.5 top-1/2 flex h-8 w-8 -translate-y-1/2 touch-manipulation items-center justify-center rounded-xl text-sm font-bold text-slate-400 transition-colors hover:bg-slate-200/70 hover:text-slate-700"
                                    >
                                        ✕
                                    </button>
                                ) : (
                                    <kbd className="pointer-events-none absolute right-3 top-1/2 hidden -translate-y-1/2 rounded-lg border border-slate-200 bg-white px-2 py-0.5 text-[10px] font-bold text-slate-400 lg:block">
                                        /
                                    </kbd>
                                )}
                            </div>

                            <Select value={sortBy} onValueChange={(v) => setSortBy(v as any)}>
                                <SelectTrigger
                                    className={cn(
                                        "h-11 w-full shrink-0 rounded-2xl border text-xs font-bold transition-all sm:w-[235px]",
                                        sortBy !== 'name'
                                            ? (ambianceTheme === 'dark'
                                                ? "border-amber-400/50 bg-amber-500/20 text-amber-200"
                                                : "border-amber-400 bg-amber-50 text-amber-900")
                                            : (ambianceTheme === 'dark'
                                                ? "border-white/15 bg-white/8 text-white"
                                                : "border-slate-200 bg-slate-50 text-slate-800")
                                    )}
                                >
                                    <div className="flex items-center gap-1.5 truncate">
                                        <ArrowUpDown className="h-3.5 w-3.5 shrink-0 opacity-80" />
                                        <SelectValue placeholder="Sıralama" />
                                    </div>
                                </SelectTrigger>
                                <SelectContent
                                    className={
                                        ambianceTheme === 'dark'
                                            ? "border-white/15 bg-indigo-950 text-white"
                                            : "border-slate-200 bg-white text-slate-900 shadow-xl"
                                    }
                                >
                                    <SelectItem value="name" className="cursor-pointer text-xs font-bold">
                                        🔤 İsme Göre (A → Z)
                                    </SelectItem>
                                    <SelectItem value="stale_first" className="cursor-pointer text-xs font-bold">
                                        🕒 En Uzun Okutulmayan Üstte
                                    </SelectItem>
                                    <SelectItem value="step_asc" className="cursor-pointer text-xs font-bold">
                                        🐢 En Gerideki Adım Üstte
                                    </SelectItem>
                                    <SelectItem value="step_desc" className="cursor-pointer text-xs font-bold">
                                        🚀 En İleri Adım Üstte
                                    </SelectItem>
                                </SelectContent>
                            </Select>
                        </div>

                        {/* Orta: Seviye Filtre Butonları */}
                        <div className="flex items-center gap-1.5 overflow-x-auto custom-scrollbar pb-0.5 text-xs">
                            {([
                                { val: 'all', label: `Tümü (${stats.total})`, active: 'from-violet-600 to-indigo-600' },
                                { val: 'quran', label: `📖 Kur'an (${stats.quranCount})`, active: 'from-cyan-600 to-teal-600' },
                                { val: 'advanced', label: `🌟 Tenvin (${stats.advancedCount})`, active: 'from-amber-600 to-orange-600' },
                                { val: 'cezm_med', label: `⚡ Cezm/Med (${stats.cezmMedCount})`, active: 'from-sky-600 to-blue-600' },
                                { val: 'letters', label: `🔤 Harfler (${stats.lettersCount})`, active: 'from-emerald-600 to-teal-600' },
                            ] as { val: typeof statusFilter; label: string; active: string }[]).map(f => (
                                <button
                                    key={f.val}
                                    type="button"
                                    onClick={() => setStatusFilter(f.val)}
                                    aria-pressed={statusFilter === f.val}
                                    className={cn(
                                        "inline-flex min-h-[44px] shrink-0 touch-manipulation items-center rounded-2xl border px-3.5 py-2 text-xs font-bold transition-all active:scale-[0.98] focus-visible:outline-none focus-visible:ring-4 focus-visible:ring-amber-400",
                                        statusFilter === f.val
                                            ? "border-transparent bg-gradient-to-r text-white shadow-md " + f.active
                                            : ambianceTheme === 'dark'
                                                ? "border-white/10 bg-white/5 text-slate-400 hover:bg-white/10 hover:text-white"
                                                : "border-slate-200 bg-slate-50 text-slate-700 hover:bg-slate-100 hover:text-slate-900"
                                    )}
                                >
                                    {f.label}
                                </button>
                            ))}
                        </div>
                    </div>

                    {/* Lejant Rozetleri */}
                    <div className={cn(
                        "flex flex-wrap items-center gap-3 border-t pt-2.5 text-[11px] font-semibold sm:text-xs",
                        ambianceTheme === 'dark' ? "border-white/10 text-slate-400" : "border-slate-100 text-slate-600"
                    )}>
                        <span className="flex items-center gap-1.5"><span className="h-2.5 w-2.5 rounded-full bg-emerald-500 shadow-sm" /> Tamamlandı</span>
                        <span className="flex items-center gap-1.5"><span className="h-2.5 w-2.5 animate-pulse rounded-full bg-amber-500 shadow-sm" /> Çalışıyor</span>
                        <span className="flex items-center gap-1.5"><span className="h-2.5 w-2.5 rounded-full bg-slate-400" /> Bekliyor</span>
                    </div>
                </div>

                {/* ──────────────────────────────────────────────────────────── */}
                {/* 4. GÖRÜNÜM ALANI (KARTLAR VEYA MATRİS) */}
                {/* ──────────────────────────────────────────────────────────── */}
                {isLoadingData ? (
                    <div className="flex flex-col items-center justify-center gap-4 py-28">
                        <div className="flex h-16 w-16 items-center justify-center rounded-3xl bg-gradient-to-br from-indigo-500 to-fuchsia-600 text-white shadow-lg shadow-indigo-500/30">
                            <Loader2 className="h-8 w-8 animate-spin" />
                        </div>
                        <span className={cn("text-sm font-bold", ambianceTheme === 'dark' ? "text-slate-300" : "text-slate-500")}>
                            Öğrenci okuma kayıtları yükleniyor...
                        </span>
                    </div>
                ) : !selectedClassId ? (
                    <div className={cn(
                        "text-center py-20 px-6 rounded-3xl border max-w-xl mx-auto shadow-xl my-6",
                        ambianceTheme === 'dark' ? "border-white/10 bg-white/5 text-white backdrop-blur-xl" : "border-slate-200 bg-white text-slate-900 shadow-sm"
                    )}>
                        <div className="w-16 h-16 rounded-3xl bg-gradient-to-br from-violet-500 to-indigo-600 text-white flex items-center justify-center mx-auto mb-4 shadow-lg shadow-violet-500/30">
                            <GraduationCap className="w-8 h-8" />
                        </div>
                        <h3 className={cn("text-xl font-black", ambianceTheme === 'dark' ? "text-white" : "text-slate-900")}>
                            Lütfen Bir Sınıf Seçiniz
                        </h3>
                        <p className={cn("text-sm mt-2 leading-relaxed max-w-md mx-auto", ambianceTheme === 'dark' ? "text-slate-400" : "text-slate-600")}>
                            Kur&apos;an-ı Kerim ve Elifba takip kayıtlarını görüntülemek için lütfen yukarıdaki menüden bir sınıf seçiniz.
                        </p>
                    </div>
                ) : !selectedBranch ? (
                    <div className={cn(
                        "text-center py-20 px-6 rounded-3xl border max-w-xl mx-auto shadow-xl my-6",
                        ambianceTheme === 'dark' ? "border-white/10 bg-white/5 text-white backdrop-blur-xl" : "border-slate-200 bg-white text-slate-900 shadow-sm"
                    )}>
                        <div className="w-16 h-16 rounded-3xl bg-gradient-to-br from-emerald-500 to-teal-600 text-white flex items-center justify-center mx-auto mb-4 shadow-lg shadow-emerald-500/30">
                            <Users className="w-8 h-8" />
                        </div>
                        <h3 className={cn("text-xl font-black", ambianceTheme === 'dark' ? "text-white" : "text-slate-900")}>
                            Lütfen Bir Şube Seçiniz
                        </h3>
                        <p className={cn("text-sm mt-2 leading-relaxed max-w-md mx-auto", ambianceTheme === 'dark' ? "text-slate-400" : "text-slate-600")}>
                            Seçili sınıfa ait sanal öğrencileri listelemek için lütfen yukarıdaki menüden bir şube veya <strong>Tüm Şubeler</strong> seçiniz.
                        </p>
                    </div>
                ) : filteredStudents.length === 0 ? (
                    <div className={cn(
                        "text-center py-20 px-6 rounded-3xl border max-w-xl mx-auto shadow-xl my-6",
                        ambianceTheme === 'dark' ? "border-white/10 bg-white/5 text-white backdrop-blur-xl" : "border-slate-200 bg-white text-slate-900 shadow-sm"
                    )}>
                        <div className="w-16 h-16 rounded-3xl bg-gradient-to-br from-amber-500 to-orange-600 text-white flex items-center justify-center mx-auto mb-4 shadow-lg shadow-amber-500/30">
                            <BookOpen className="w-8 h-8" />
                        </div>
                        <h3 className={cn("text-xl font-black", ambianceTheme === 'dark' ? "text-white" : "text-slate-900")}>
                            Kayıtlı Sanal Öğrenci Bulunamadı
                        </h3>
                        <p className={cn("text-sm mt-2 leading-relaxed max-w-md mx-auto", ambianceTheme === 'dark' ? "text-slate-400" : "text-slate-600")}>
                            Bu şubede henüz kayıtlı sanal öğrenci bulunamadı. Kur&apos;an takip sistemi yalnızca sanal öğrenciler (misafir öğrenci) ile çalışmaktadır.
                        </p>
                        <div className="mt-5">
                            <Button asChild variant="outline" className={cn(
                                "rounded-2xl font-bold text-xs gap-2",
                                ambianceTheme === 'dark' ? "border-white/20 bg-white/10 text-white hover:bg-white/20" : "border-slate-300 bg-slate-50 text-slate-800 hover:bg-slate-100"
                            )}>
                                <Link href="/teacher/guest-students">
                                    <Users className="w-4 h-4" />
                                    Sanal Öğrenci Yönetimine Git
                                </Link>
                            </Button>
                        </div>
                    </div>
                ) : viewMode === 'cards' ? (

                    /* ──────────────────────────────────────────────────────────── */
                    /* 4.A İNTERAKTİF ÖĞRENCİ KARTLARI (PANO MODU) */
                    /* ──────────────────────────────────────────────────────────── */
                    <div className={cn(
                        "grid grid-cols-1 gap-4 sm:gap-5 md:grid-cols-2",
                        boardMode ? "xl:grid-cols-3" : "lg:grid-cols-3 xl:grid-cols-4"
                    )}>
                        {filteredStudents.map((student, idx) => {
                            const prog = progressMap[student.uid];
                            const cuzPage = prog?.cuzPage;
                            const stageInfo = getStudentStageInfo(student.uid);
                            const lastInfo = getLastAssessedInfo(student.uid);
                            const isQuranStage = !!(cuzPage && cuzPage > 0);
                            const level = isQuranStage ? 'quran' : stageInfo.level;

                            const stageGrad =
                                level === 'quran'
                                    ? {
                                        bar: 'from-emerald-500 via-teal-500 to-cyan-500',
                                        avatar: 'from-emerald-500 via-teal-500 to-cyan-600',
                                        strong: ambianceTheme === 'dark' ? 'text-emerald-300' : 'text-emerald-700',
                                        panel: ambianceTheme === 'dark'
                                            ? "border-emerald-400/25 bg-emerald-500/[0.08]"
                                            : "border-emerald-200 bg-emerald-50/80",
                                    }
                                    : level === 'advanced' || level === 'dualar'
                                        ? {
                                            bar: 'from-amber-500 via-orange-500 to-rose-500',
                                            avatar: 'from-amber-500 via-orange-500 to-rose-500',
                                            strong: ambianceTheme === 'dark' ? 'text-amber-300' : 'text-amber-700',
                                            panel: ambianceTheme === 'dark'
                                                ? "border-amber-400/25 bg-amber-500/[0.08]"
                                                : "border-amber-200 bg-amber-50/80",
                                        }
                                        : level === 'cezm_med'
                                            ? {
                                                bar: 'from-sky-500 via-blue-500 to-indigo-500',
                                                avatar: 'from-sky-500 via-blue-500 to-indigo-600',
                                                strong: ambianceTheme === 'dark' ? 'text-sky-300' : 'text-sky-700',
                                                panel: ambianceTheme === 'dark'
                                                    ? "border-sky-400/25 bg-sky-500/[0.08]"
                                                    : "border-sky-200 bg-sky-50/80",
                                            }
                                            : {
                                                bar: 'from-violet-500 via-purple-500 to-fuchsia-500',
                                                avatar: 'from-indigo-500 via-violet-500 to-fuchsia-600',
                                                strong: ambianceTheme === 'dark' ? 'text-violet-200' : 'text-violet-700',
                                                panel: ambianceTheme === 'dark'
                                                    ? "border-violet-400/25 bg-violet-500/[0.08]"
                                                    : "border-violet-200 bg-violet-50/80",
                                            };

                            const currentStageProg = prog?.stages?.[stageInfo.currentStageId];
                            const statuses = currentStageProg?.itemStatuses || {};
                            const correctCount = Object.values(statuses).filter(s => s === '+').length;
                            const helpCount = Object.values(statuses).filter(s => s === 'o').length;
                            const repeatCount = Object.values(statuses).filter(s => s === '-').length;
                            const totalEvaluated = Object.keys(statuses).length;

                            const secondaryBtn = cn(
                                "inline-flex touch-manipulation items-center justify-center gap-1.5 rounded-2xl border-2 border-b-[3px] px-2 font-extrabold transition-all active:translate-y-[1px] active:scale-[0.98] focus-visible:outline-none focus-visible:ring-4 focus-visible:ring-amber-400",
                                boardMode ? "min-h-[56px] text-sm" : "min-h-[48px] text-xs"
                            );

                            return (
                                <Card
                                    key={student.uid}
                                    className={cn(
                                        "group relative flex select-none flex-col overflow-hidden rounded-[1.75rem] border transition-all duration-300 hover:-translate-y-1",
                                        boardMode ? "p-5 sm:p-6" : "p-4 sm:p-5",
                                        ambianceTheme === 'dark'
                                            ? "border-white/10 bg-white/[0.06] text-white shadow-[0_20px_50px_-32px_rgba(139,92,246,0.65)] ring-1 ring-white/5 hover:border-violet-400/45 hover:bg-white/[0.09] hover:shadow-[0_26px_60px_-30px_rgba(139,92,246,0.7)]"
                                            : "border-slate-200/90 bg-white text-slate-900 shadow-[0_18px_40px_-30px_rgba(79,70,229,0.45)] hover:border-violet-300 hover:shadow-[0_24px_48px_-28px_rgba(79,70,229,0.5)]"
                                    )}
                                >
                                    {/* Üst seviye renk şeridi */}
                                    <span aria-hidden className={cn("absolute inset-x-0 top-0 h-1.5 bg-gradient-to-r", stageGrad.bar)} />

                                    {/* 1. KİMLİK: Avatar + İsim + No + Son Değerlendirme */}
                                    <div className="flex items-start justify-between gap-3">
                                        <div className="flex min-w-0 items-center gap-3">
                                            <div className={cn(
                                                "flex shrink-0 items-center justify-center rounded-2xl bg-gradient-to-br font-black text-white shadow-lg ring-1 ring-white/25",
                                                stageGrad.avatar,
                                                boardMode ? "h-14 w-14 text-xl" : "h-12 w-12 text-lg"
                                            )}>
                                                {student.displayName?.charAt(0) || 'Ö'}
                                            </div>

                                            <div className="min-w-0">
                                                <h3 className={cn(
                                                    "truncate font-black leading-tight",
                                                    boardMode ? "text-lg sm:text-xl" : "text-base sm:text-lg",
                                                    ambianceTheme === 'dark' ? "text-white" : "text-slate-900"
                                                )}>
                                                    {student.displayName}
                                                </h3>
                                                <div className={cn(
                                                    "mt-1 flex flex-wrap items-center gap-x-2 gap-y-1 text-[11px] font-semibold sm:text-xs",
                                                    ambianceTheme === 'dark' ? "text-slate-400" : "text-slate-500"
                                                )}>
                                                    <span className="font-mono font-bold">No: {student.studentNumber || '-'}</span>
                                                    <span className={cn(
                                                        "inline-flex items-center gap-1 rounded-lg border px-1.5 py-0.5 text-[10px] font-extrabold",
                                                        lastInfo.tone === 'fresh'
                                                            ? (ambianceTheme === 'dark' ? "border-emerald-500/30 bg-emerald-500/15 text-emerald-300" : "border-emerald-200 bg-emerald-50 text-emerald-700")
                                                            : lastInfo.tone === 'warm'
                                                                ? (ambianceTheme === 'dark' ? "border-amber-500/30 bg-amber-500/15 text-amber-300" : "border-amber-200 bg-amber-50 text-amber-800")
                                                                : (ambianceTheme === 'dark' ? "border-rose-500/35 bg-rose-500/15 text-rose-300" : "border-rose-200 bg-rose-50 text-rose-700")
                                                    )}>
                                                        <Clock className="h-3 w-3" />
                                                        {lastInfo.label}
                                                    </span>
                                                </div>
                                            </div>
                                        </div>

                                        <span className={cn(
                                            "shrink-0 rounded-xl border px-2 py-1 font-mono text-[10px] font-black",
                                            ambianceTheme === 'dark' ? "border-white/10 bg-white/5 text-slate-400" : "border-slate-200 bg-slate-50 text-slate-400"
                                        )} title="Liste sırası">
                                            #{idx + 1}
                                        </span>
                                    </div>

                                    {/* 2. ODAK ALANI: Güncel Adım / Kur'an Sayfası + İlerleme */}
                                    <div className={cn(
                                        "relative mt-4 flex-1 overflow-hidden rounded-2xl border",
                                        boardMode ? "p-4 sm:p-5" : "p-4",
                                        stageGrad.panel
                                    )}>
                                        <span aria-hidden className={cn("pointer-events-none absolute -right-10 -top-10 h-32 w-32 rounded-full bg-gradient-to-br opacity-20 blur-2xl", stageGrad.avatar)} />

                                        <div className="relative flex items-center justify-between gap-2">
                                            <span className={cn("inline-flex items-center gap-1.5 text-[11px] font-extrabold uppercase tracking-wider", stageGrad.strong)}>
                                                {isQuranStage ? <BookOpen className="h-4 w-4" /> : <Award className="h-4 w-4" />}
                                                {isQuranStage ? "Kur'an-ı Kerim" : `Diyanet Adım ${stageInfo.stepNumber} / 30`}
                                            </span>
                                            <span className={cn(
                                                "rounded-lg border px-2 py-0.5 font-mono text-[11px] font-black",
                                                ambianceTheme === 'dark' ? "border-white/10 bg-black/20 text-slate-200" : "border-black/5 bg-white/70 text-slate-700"
                                            )}>
                                                {stageInfo.completedCount} / 30
                                            </span>
                                        </div>

                                        {isQuranStage ? (
                                            <div className="relative mt-3 flex items-end justify-between gap-3">
                                                <div className="min-w-0">
                                                    <div className={cn("font-black leading-none tracking-tight", boardMode ? "text-4xl" : "text-3xl", stageGrad.strong)}>
                                                        {cuzPage}. <span className={cn("font-extrabold", boardMode ? "text-lg" : "text-base")}>Sayfa</span>
                                                    </div>
                                                    <p className={cn("mt-1.5 text-[11px] font-bold sm:text-xs", ambianceTheme === 'dark' ? "text-slate-300" : "text-slate-600")}>
                                                        Kur&apos;an-ı Kerim okuma sayfası
                                                    </p>
                                                </div>

                                                {/* Hızlı Sayfa Butonları [-] [+] */}
                                                <div className={cn(
                                                    "flex shrink-0 items-center gap-1.5 rounded-2xl border p-1.5",
                                                    ambianceTheme === 'dark' ? "bg-black/30 border-emerald-500/25" : "bg-white/80 border-emerald-200"
                                                )}>
                                                    <button
                                                        type="button"
                                                        onClick={() => handleQuickChangeCuzPage(student, -1)}
                                                        className={cn(
                                                            "flex touch-manipulation items-center justify-center rounded-xl border-2 border-b-[3px] font-black transition-all active:translate-y-[1px] active:scale-[0.96] focus-visible:outline-none focus-visible:ring-4 focus-visible:ring-amber-400",
                                                            boardMode ? "h-12 w-12" : "h-11 w-11",
                                                            ambianceTheme === 'dark'
                                                                ? "border-emerald-400/25 border-b-emerald-500/40 bg-emerald-500/15 text-emerald-200 hover:bg-emerald-500/25"
                                                                : "border-emerald-200 border-b-emerald-300 bg-white text-emerald-800 hover:bg-emerald-100"
                                                        )}
                                                        title="Önceki Sayfa [-1]"
                                                        aria-label="Önceki sayfa"
                                                    >
                                                        <Minus className={boardMode ? "h-5 w-5" : "h-4 w-4"} />
                                                    </button>
                                                    <button
                                                        type="button"
                                                        onClick={() => handleQuickChangeCuzPage(student, +1)}
                                                        className={cn(
                                                            "flex touch-manipulation items-center justify-center rounded-xl border-2 border-b-[3px] font-black text-white transition-all active:translate-y-[1px] active:scale-[0.96] focus-visible:outline-none focus-visible:ring-4 focus-visible:ring-amber-400",
                                                            boardMode ? "h-12 w-12" : "h-11 w-11",
                                                            "border-emerald-300 border-b-emerald-700 bg-gradient-to-br from-emerald-500 to-teal-600 shadow-md shadow-emerald-900/25 hover:brightness-110"
                                                        )}
                                                        title="Sonraki Sayfa [+1]"
                                                        aria-label="Sonraki sayfa"
                                                    >
                                                        <Plus className={boardMode ? "h-5 w-5" : "h-4 w-4"} />
                                                    </button>
                                                </div>
                                            </div>
                                        ) : (
                                            <>
                                                <div className="relative mt-2 flex items-end justify-between gap-3">
                                                    <div className="min-w-0">
                                                        <div className={cn("font-black leading-none tracking-tight", boardMode ? "text-4xl" : "text-3xl", stageGrad.strong)}>
                                                            {stageInfo.stepNumber}
                                                            <span className={cn("ml-1 font-extrabold opacity-60", boardMode ? "text-lg" : "text-base")}>/ 30</span>
                                                        </div>
                                                        <p
                                                            className={cn("mt-1.5 truncate text-sm font-extrabold sm:text-base", ambianceTheme === 'dark' ? "text-white" : "text-slate-900")}
                                                            title={stageInfo.currentTitle}
                                                        >
                                                            {stageInfo.currentTitle}
                                                        </p>
                                                    </div>
                                                    <div className="flex shrink-0 flex-col items-end">
                                                        <span className={cn("font-mono font-black leading-none", boardMode ? "text-2xl" : "text-xl", stageGrad.strong)}>
                                                            %{stageInfo.percent}
                                                        </span>
                                                        <span className={cn("mt-1 text-[9px] font-extrabold uppercase tracking-wide", ambianceTheme === 'dark' ? "text-slate-400" : "text-slate-500")}>
                                                            Tamamlandı
                                                        </span>
                                                    </div>
                                                </div>

                                                {/* 30 Adımlı İlerleme Çubuğu */}
                                                <div className={cn("relative mt-3 flex items-center gap-[3px]", boardMode && "mt-4 gap-1")}>
                                                    {Array.from({ length: 30 }, (_, i) => i + 1).map(step => {
                                                        const isCompleted = step <= stageInfo.completedCount;
                                                        const isCurrent = step === stageInfo.stepNumber;
                                                        return (
                                                            <div
                                                                key={step}
                                                                className={cn(
                                                                    "flex-1 rounded-sm transition-all",
                                                                    boardMode ? "h-2" : "h-1.5",
                                                                    isCompleted
                                                                        ? "bg-emerald-500"
                                                                        : isCurrent
                                                                            ? "bg-amber-400"
                                                                            : ambianceTheme === 'dark' ? "bg-white/10" : "bg-slate-300"
                                                                )}
                                                                title={`Adım ${step}`}
                                                            />
                                                        );
                                                    })}
                                                </div>
                                            </>
                                        )}

                                        {/* Aktif Aşama Harf Değerlendirme Özeti */}
                                        {totalEvaluated > 0 && (
                                            <div className={cn(
                                                "relative mt-3 flex flex-wrap items-center justify-between gap-2 border-t pt-3",
                                                ambianceTheme === 'dark' ? "border-white/10" : "border-black/5"
                                            )}>
                                                <span className={cn(
                                                    "inline-flex items-center gap-1 text-[10px] font-extrabold uppercase tracking-wider",
                                                    ambianceTheme === 'dark' ? "text-slate-400" : "text-slate-500"
                                                )}>
                                                    <GraduationCap className="h-3.5 w-3.5" />
                                                    Harf Analizi
                                                </span>
                                                <div className="flex items-center gap-1.5 font-mono text-[11px] font-black">
                                                    <span
                                                        className={cn(
                                                            "inline-flex items-center gap-1 rounded-lg border px-1.5 py-0.5",
                                                            ambianceTheme === 'dark' ? "border-emerald-500/30 bg-emerald-500/15 text-emerald-300" : "border-emerald-200 bg-emerald-50 text-emerald-700"
                                                        )}
                                                        title="Doğru"
                                                    >
                                                        ✓ {correctCount}
                                                    </span>
                                                    <span
                                                        className={cn(
                                                            "inline-flex items-center gap-1 rounded-lg border px-1.5 py-0.5",
                                                            ambianceTheme === 'dark' ? "border-amber-500/30 bg-amber-500/15 text-amber-300" : "border-amber-200 bg-amber-50 text-amber-800"
                                                        )}
                                                        title="Yardımla"
                                                    >
                                                        ◎ {helpCount}
                                                    </span>
                                                    <span
                                                        className={cn(
                                                            "inline-flex items-center gap-1 rounded-lg border px-1.5 py-0.5",
                                                            repeatCount > 0
                                                                ? (ambianceTheme === 'dark' ? "border-rose-500/35 bg-rose-500/15 text-rose-300" : "border-rose-200 bg-rose-50 text-rose-700")
                                                                : (ambianceTheme === 'dark' ? "border-white/10 bg-white/5 text-slate-400" : "border-slate-200 bg-slate-50 text-slate-500")
                                                        )}
                                                        title="Tekrar Gereken"
                                                    >
                                                        ✗ {repeatCount}
                                                    </span>
                                                </div>
                                            </div>
                                        )}
                                    </div>

                                    {/* 3. EYLEMLER: Ana CTA + Adımlar / Karne / Cüz */}
                                    <div className="mt-4 space-y-2.5">
                                        <Button
                                            onClick={() => handleStartLiveTest(student)}
                                            className={cn(
                                                "w-full touch-manipulation rounded-2xl bg-gradient-to-r from-violet-600 via-purple-600 to-pink-600 font-black text-white shadow-lg shadow-violet-900/35 transition-all hover:from-violet-500 hover:to-pink-500 hover:brightness-110 active:scale-[0.98] focus-visible:outline-none focus-visible:ring-4 focus-visible:ring-amber-400",
                                                boardMode ? "h-14 gap-2 text-base sm:text-lg" : "h-12 gap-2 text-sm sm:text-base"
                                            )}
                                        >
                                            <Play className={cn("fill-white", boardMode ? "h-5 w-5" : "h-4 w-4")} />
                                            <span>Canlı Test Et</span>
                                        </Button>

                                        <div className="grid grid-cols-3 gap-2">
                                            {/* Adım Yönetimi Popover Tetikleyici (Diyanet 4 Bölüm) */}
                                            <Popover>
                                                <PopoverTrigger asChild>
                                                    <button
                                                        type="button"
                                                        className={cn(
                                                            secondaryBtn,
                                                            ambianceTheme === 'dark'
                                                                ? "border-white/10 border-b-white/5 bg-white/[0.05] text-slate-200 hover:bg-white/10"
                                                                : "border-slate-200 border-b-slate-300 bg-slate-50 text-slate-700 hover:bg-slate-100"
                                                        )}
                                                        title="30 Diyanet Adımını Doğrudan İşaretle"
                                                    >
                                                        <SlidersHorizontal className="h-4 w-4 shrink-0" />
                                                        <span className="truncate">Adımlar</span>
                                                    </button>
                                                </PopoverTrigger>
                                                <PopoverContent className={cn(
                                                    "w-80 p-3 rounded-2xl border shadow-2xl space-y-2",
                                                    ambianceTheme === 'dark'
                                                        ? "bg-indigo-950/95 border-white/15 text-white backdrop-blur-xl"
                                                        : "bg-white border-slate-200 text-slate-900 shadow-xl"
                                                )}>
                                                    <div className={cn("pb-2 border-b", ambianceTheme === 'dark' ? "border-white/10" : "border-slate-100")}>
                                                        <h4 className={cn("font-bold text-xs", ambianceTheme === 'dark' ? "text-violet-200" : "text-slate-900")}>{student.displayName}</h4>
                                                        <p className={cn("text-[10px]", ambianceTheme === 'dark' ? "text-slate-400" : "text-slate-500")}>Diyanet basamaklarını doğrudan işaretleyin:</p>
                                                    </div>
                                                    <div className="max-h-72 overflow-y-auto custom-scrollbar space-y-2 pr-1">
                                                        {DIYANET_SECTIONS.map(sec => {
                                                            const stagesInSec = DIYANET_ELIFBA_STAGES.filter(s => s.section === sec.id && s.category !== 'quran');
                                                            return (
                                                                <div key={sec.id} className="space-y-1">
                                                                    <div className={cn("text-[10px] font-black uppercase tracking-wider px-1 pt-1", ambianceTheme === 'dark' ? "text-violet-400" : "text-violet-700")}>
                                                                        {sec.title}
                                                                    </div>
                                                                    {stagesInSec.map(stg => {
                                                                        const isComp = isDiyanetStageCompleted(prog?.stages, stg.id);
                                                                        const isInProg = prog?.stages[stg.id]?.status === 'in_progress';
                                                                        return (
                                                                            <div key={stg.id} className={cn("flex items-center justify-between p-1.5 rounded-xl text-xs", ambianceTheme === 'dark' ? "bg-white/5" : "bg-slate-50 border border-slate-100")}>
                                                                                <span className={cn("truncate max-w-[140px] font-medium text-[11px]", ambianceTheme === 'dark' ? "text-slate-200" : "text-slate-800")}>
                                                                                    {stg.shortTitle}
                                                                                </span>
                                                                                <div className="flex items-center gap-1">
                                                                                    <button
                                                                                        onClick={() => handleSetStageStatus(student, stg.id, 'completed')}
                                                                                        className={cn("px-1.5 py-0.5 rounded text-[10px] font-bold cursor-pointer", isComp ? "bg-emerald-600 text-white font-black" : ambianceTheme === 'dark' ? "text-slate-400 hover:text-white" : "text-slate-500 hover:text-slate-900 hover:bg-slate-200")}
                                                                                        title="Tamamlandı"
                                                                                    >
                                                                                        ✓
                                                                                    </button>
                                                                                    <button
                                                                                        onClick={() => handleSetStageStatus(student, stg.id, 'in_progress')}
                                                                                        className={cn("px-1.5 py-0.5 rounded text-[10px] font-bold cursor-pointer", isInProg ? "bg-amber-500 text-slate-950 font-black" : ambianceTheme === 'dark' ? "text-slate-400 hover:text-white" : "text-slate-500 hover:text-slate-900 hover:bg-slate-200")}
                                                                                        title="Çalışıyor"
                                                                                    >
                                                                                        ⏳
                                                                                    </button>
                                                                                    <button
                                                                                        onClick={() => handleSetStageStatus(student, stg.id, 'not_started')}
                                                                                        className={cn("px-1.5 py-0.5 rounded text-[10px] font-bold cursor-pointer", !isComp && !isInProg ? (ambianceTheme === 'dark' ? "bg-slate-700 text-white" : "bg-slate-300 text-slate-700") : (ambianceTheme === 'dark' ? "text-slate-500 hover:text-white" : "text-slate-400 hover:text-slate-700"))}
                                                                                        title="Sıfırla"
                                                                                    >
                                                                                        -
                                                                                    </button>
                                                                                </div>
                                                                            </div>
                                                                        );
                                                                    })}
                                                                </div>
                                                            );
                                                        })}
                                                    </div>
                                                </PopoverContent>
                                            </Popover>

                                            {/* Harf Değerlendirme Karnesi */}
                                            <button
                                                type="button"
                                                onClick={() => handleOpenLetterReport(student, stageInfo.currentStageId)}
                                                className={cn(
                                                    secondaryBtn,
                                                    ambianceTheme === 'dark'
                                                        ? "border-violet-400/25 border-b-violet-500/40 bg-violet-500/10 text-violet-200 hover:bg-violet-500/20"
                                                        : "border-violet-200 border-b-violet-300 bg-violet-50 text-violet-700 hover:bg-violet-100"
                                                )}
                                                title="Detaylı Harf Değerlendirme Karnesini Aç"
                                            >
                                                <Eye className="h-4 w-4 shrink-0" />
                                                <span className="truncate">Karne</span>
                                            </button>

                                            {/* Hızlı Cüz Sayfası Belirle */}
                                            <Popover
                                                open={editingCuzStudentUid === student.uid}
                                                onOpenChange={(open) => {
                                                    if (open) {
                                                        setEditingCuzStudentUid(student.uid);
                                                        setTempCuzPage(cuzPage ? cuzPage.toString() : '');
                                                    } else if (editingCuzStudentUid === student.uid) {
                                                        setEditingCuzStudentUid(null);
                                                    }
                                                }}
                                            >
                                                <PopoverTrigger asChild>
                                                    <button
                                                        type="button"
                                                        className={cn(
                                                            secondaryBtn,
                                                            cuzPage && cuzPage > 0
                                                                ? (ambianceTheme === 'dark'
                                                                    ? "border-emerald-400/30 border-b-emerald-500/45 bg-emerald-500/15 text-emerald-200 hover:bg-emerald-500/25"
                                                                    : "border-emerald-200 border-b-emerald-300 bg-emerald-50 text-emerald-800 hover:bg-emerald-100")
                                                                : (ambianceTheme === 'dark'
                                                                    ? "border-white/10 border-b-white/5 bg-white/[0.05] text-slate-200 hover:bg-white/10"
                                                                    : "border-slate-200 border-b-slate-300 bg-slate-50 text-slate-700 hover:bg-slate-100")
                                                        )}
                                                        title="Kur'an-ı Kerim Sayfasını Belirle"
                                                    >
                                                        <BookOpen className="h-4 w-4 shrink-0" />
                                                        <span className="truncate">{cuzPage && cuzPage > 0 ? `${cuzPage}. Sayfa` : 'Cüz'}</span>
                                                    </button>
                                                </PopoverTrigger>
                                                <PopoverContent className={cn(
                                                    "w-52 p-3 rounded-2xl border shadow-xl space-y-2",
                                                    ambianceTheme === 'dark'
                                                        ? "bg-indigo-950/95 border-white/15 text-white backdrop-blur-xl"
                                                        : "bg-white border-slate-200 text-slate-900 shadow-xl"
                                                )}>
                                                    <span className="text-xs font-bold block">Kur&apos;an Sayfası Ata (1-604)</span>
                                                    <div className="flex items-center gap-1.5">
                                                        <Input
                                                            type="number"
                                                            min={0}
                                                            max={604}
                                                            value={editingCuzStudentUid === student.uid ? tempCuzPage : (cuzPage ? cuzPage.toString() : '')}
                                                            onChange={(e) => setTempCuzPage(e.target.value)}
                                                            onKeyDown={(e) => e.key === 'Enter' && handleSaveCuzPage(student)}
                                                            placeholder="Sayfa No (1-604)"
                                                            className={cn(
                                                                "h-9 text-xs font-bold rounded-xl border",
                                                                ambianceTheme === 'dark'
                                                                    ? "bg-white/8 border-white/15 text-white"
                                                                    : "bg-slate-50 border-slate-300 text-slate-900"
                                                            )}
                                                        />
                                                        <Button
                                                            size="sm"
                                                            onClick={() => handleSaveCuzPage(student)}
                                                            className="h-9 px-3 rounded-xl bg-emerald-600 hover:bg-emerald-500 text-white text-xs font-bold cursor-pointer"
                                                        >
                                                            Kaydet
                                                        </Button>
                                                    </div>
                                                </PopoverContent>
                                            </Popover>
                                        </div>
                                    </div>
                                </Card>
                            );
                        })}
                    </div>

                ) : viewMode === 'groups' ? (

                    /* ──────────────────────────────────────────────────────────── */
                    /* 4.A2 ADIMLARA GÖRE GÖRÜNÜM (ADIM YOL HARİTASI + ÖĞRENCİLER)  */
                    /* ──────────────────────────────────────────────────────────── */
                    <div className="space-y-4">
                        {/* ÜST: 30 Adım Yol Haritası — her adımda kaç öğrenci var */}
                        <div
                            id="step-roadmap"
                            className={cn(
                                "relative scroll-mt-6 overflow-hidden rounded-3xl border p-4 shadow-[0_18px_45px_-30px_rgba(79,70,229,0.45)] sm:p-5",
                                ambianceTheme === 'dark'
                                    ? "border-white/10 bg-white/[0.05] ring-1 ring-white/5"
                                    : "border-slate-200/80 bg-white"
                            )}
                        >
                            <span aria-hidden className="absolute inset-x-0 top-0 h-1.5 bg-gradient-to-r from-indigo-500 via-fuchsia-500 to-amber-400" />

                            <div className="flex flex-wrap items-start justify-between gap-3">
                                <div className="flex min-w-0 items-center gap-3">
                                    <span className="flex h-12 w-12 shrink-0 items-center justify-center rounded-2xl bg-gradient-to-br from-indigo-500 via-violet-500 to-fuchsia-600 text-white shadow-lg shadow-indigo-500/30 ring-1 ring-white/25">
                                        <Layers className="h-6 w-6" />
                                    </span>
                                    <div className="min-w-0">
                                        <div className="flex flex-wrap items-center gap-2">
                                            <h2 className={cn("font-headline text-base font-black tracking-tight sm:text-lg", ambianceTheme === 'dark' ? "text-white" : "text-slate-900")}>
                                                Adım Yol Haritası
                                            </h2>
                                            <Badge className="border-0 bg-gradient-to-r from-indigo-500 to-fuchsia-600 px-2 py-0.5 text-[10px] font-black text-white">
                                                30 Adım
                                            </Badge>
                                        </div>
                                        <p className={cn("mt-0.5 text-[11px] font-medium sm:text-xs", ambianceTheme === 'dark' ? "text-slate-400" : "text-slate-500")}>
                                            Öğrenciler ilerlemelerine göre adımların içinde yer alır. Bir adıma dokunun, o adımdaki öğrencileri görün.
                                        </p>
                                    </div>
                                </div>

                                <div className="flex flex-wrap items-center gap-2">
                                    <span className={cn(
                                        "inline-flex min-h-[40px] items-center gap-1.5 rounded-2xl border px-3 text-xs font-extrabold",
                                        ambianceTheme === 'dark' ? "border-white/10 bg-white/5 text-slate-200" : "border-slate-200 bg-slate-50 text-slate-700"
                                    )}>
                                        <Users className="h-3.5 w-3.5 text-indigo-500" />
                                        {filteredStudents.length} öğrenci
                                        <span className="opacity-40">•</span>
                                        {stepBuckets.filter(b => b.count > 0).length} adımda dağılım
                                    </span>
                                    {stepFilter !== 'all' && (
                                        <button
                                            type="button"
                                            onClick={() => setStepFilter('all')}
                                            className="inline-flex min-h-[40px] touch-manipulation items-center gap-1.5 rounded-2xl border-2 border-b-[3px] border-amber-300 border-b-amber-400 bg-amber-50 px-3 text-xs font-black text-amber-900 transition-all hover:bg-amber-100 active:translate-y-[1px] active:scale-[0.98] focus-visible:outline-none focus-visible:ring-4 focus-visible:ring-amber-400"
                                        >
                                            <RotateCcw className="h-3.5 w-3.5" />
                                            Tüm Adımlar
                                        </button>
                                    )}
                                </div>
                            </div>

                            <div className="mt-4 space-y-3.5">
                                {DIYANET_SECTIONS.map(sec => {
                                    const tiles = stepBuckets.filter(b => b.stepNumber >= sec.stepRange[0] && b.stepNumber <= sec.stepRange[1]);
                                    if (tiles.length === 0) return null;
                                    const sectionTotal = tiles.reduce((sum, t) => sum + t.count, 0);
                                    return (
                                        <div key={sec.id} className="space-y-1.5">
                                            <div className="flex flex-wrap items-center justify-between gap-2">
                                                <div className="flex min-w-0 items-center gap-2">
                                                    <span className={cn("h-2.5 w-2.5 shrink-0 rounded-full bg-gradient-to-r", sec.badgeColor)} />
                                                    <span className={cn("truncate text-[11px] font-black uppercase tracking-wider sm:text-xs", ambianceTheme === 'dark' ? "text-slate-200" : "text-slate-700")}>
                                                        {sec.title}
                                                    </span>
                                                    <span className={cn("hidden truncate text-[11px] font-semibold sm:inline", ambianceTheme === 'dark' ? "text-slate-500" : "text-slate-400")}>
                                                        · {sec.subtitle}
                                                    </span>
                                                </div>
                                                <span className={cn(
                                                    "shrink-0 rounded-lg px-2 py-0.5 font-mono text-[11px] font-black",
                                                    sectionTotal > 0
                                                        ? (ambianceTheme === 'dark' ? "bg-white/10 text-slate-200" : "bg-slate-100 text-slate-700")
                                                        : (ambianceTheme === 'dark' ? "text-slate-500" : "text-slate-400")
                                                )}>
                                                    {sectionTotal} öğrenci
                                                </span>
                                            </div>

                                            <div className="grid grid-cols-2 gap-2 sm:grid-cols-4 md:grid-cols-6 lg:grid-cols-8 xl:grid-cols-11">
                                                {tiles.map(tile => {
                                                    const isSelected = stepFilter === tile.stepNumber;
                                                    const hasStudents = tile.count > 0;
                                                    return (
                                                        <button
                                                            key={tile.stepNumber}
                                                            type="button"
                                                            onClick={() => handleSelectStepFilter(tile.stepNumber)}
                                                            aria-pressed={isSelected}
                                                            title={`${tile.title} — ${tile.count} öğrenci`}
                                                            className={cn(
                                                                "group/tile relative flex min-h-[92px] touch-manipulation flex-col items-start justify-between gap-2 rounded-2xl border-2 border-b-4 p-2.5 text-left transition-all duration-150 active:translate-y-[1px] active:scale-[0.98] focus-visible:outline-none focus-visible:ring-4 focus-visible:ring-amber-400",
                                                                boardMode && "min-h-[104px] p-3",
                                                                isSelected
                                                                    ? "border-transparent bg-gradient-to-br from-indigo-600 via-violet-600 to-fuchsia-600 text-white shadow-lg shadow-violet-900/35 ring-4 ring-amber-400"
                                                                    : hasStudents
                                                                        ? (ambianceTheme === 'dark'
                                                                            ? "border-white/10 border-b-white/5 bg-white/[0.06] text-white hover:border-indigo-400/50 hover:bg-white/10"
                                                                            : "border-slate-200 border-b-slate-300 bg-white text-slate-900 hover:border-violet-300 hover:bg-violet-50/70")
                                                                        : (ambianceTheme === 'dark'
                                                                            ? "border-white/[0.06] border-b-white/[0.03] bg-white/[0.02] text-slate-400 hover:border-white/15 hover:bg-white/[0.05]"
                                                                            : "border-slate-200/70 border-b-slate-200 bg-slate-50/70 text-slate-500 hover:border-slate-300 hover:bg-slate-100/70")
                                                            )}
                                                        >
                                                            <span className={cn(
                                                                "flex h-8 w-8 shrink-0 items-center justify-center rounded-xl bg-gradient-to-br text-sm font-black text-white shadow-sm ring-1 ring-white/20",
                                                                stepLevelGradient(tile.level),
                                                                isSelected && "bg-none bg-white/20 shadow-none",
                                                                !hasStudents && !isSelected && "opacity-60 saturate-50"
                                                            )}>
                                                                {tile.stepNumber}
                                                            </span>

                                                            <span className="block w-full min-w-0">
                                                                <span className={cn(
                                                                    "flex items-center gap-1 text-[11px] font-black leading-none sm:text-xs",
                                                                    isSelected
                                                                        ? "text-white"
                                                                        : hasStudents
                                                                            ? (ambianceTheme === 'dark' ? "text-emerald-300" : "text-emerald-700")
                                                                            : (ambianceTheme === 'dark' ? "text-slate-500" : "text-slate-400")
                                                                )}>
                                                                    <Users className="h-3 w-3 shrink-0" />
                                                                    {tile.count} öğrenci
                                                                </span>
                                                                <span className={cn(
                                                                    "mt-1 block truncate text-[10px] font-bold leading-tight sm:text-[11px]",
                                                                    isSelected
                                                                        ? "text-white/90"
                                                                        : hasStudents
                                                                            ? (ambianceTheme === 'dark' ? "text-slate-300" : "text-slate-600")
                                                                            : (ambianceTheme === 'dark' ? "text-slate-500" : "text-slate-400")
                                                                )}>
                                                                    {tile.shortTitle}
                                                                </span>
                                                            </span>
                                                        </button>
                                                    );
                                                })}
                                            </div>
                                        </div>
                                    );
                                })}
                            </div>
                        </div>

                        {/* ALT: Seçili adıma (veya tüm adımlara) göre öğrenci listesi */}
                        <div id="step-groups-list" className="scroll-mt-4 space-y-4">
                            {stepFilter !== 'all' && (
                                <div className={cn(
                                    "flex flex-wrap items-center justify-between gap-2 rounded-2xl border px-4 py-3",
                                    ambianceTheme === 'dark' ? "border-indigo-400/25 bg-indigo-500/10" : "border-indigo-200 bg-indigo-50/70"
                                )}>
                                    <span className={cn("text-xs font-black sm:text-sm", ambianceTheme === 'dark' ? "text-indigo-100" : "text-indigo-900")}>
                                        Adım {stepFilter} gösteriliyor
                                        <span className="ml-1.5 font-bold opacity-70">
                                            ({stepBuckets.find(b => b.stepNumber === stepFilter)?.count ?? 0} öğrenci)
                                        </span>
                                    </span>
                                    <button
                                        type="button"
                                        onClick={handleBackToRoadmap}
                                        className={cn(
                                            "inline-flex min-h-[40px] touch-manipulation items-center gap-1.5 rounded-xl border px-3 text-xs font-extrabold transition-all active:scale-[0.98] focus-visible:outline-none focus-visible:ring-4 focus-visible:ring-amber-400",
                                            ambianceTheme === 'dark'
                                                ? "border-white/15 bg-white/10 text-white hover:bg-white/20"
                                                : "border-indigo-200 bg-white text-indigo-800 hover:bg-indigo-100"
                                        )}
                                    >
                                        <RotateCcw className="h-3.5 w-3.5" />
                                        Tüm Adımlara Dön
                                    </button>
                                </div>
                            )}

                            {visibleStepGroups.length === 0 ? (
                                <div className={cn(
                                    "rounded-3xl border px-6 py-12 text-center",
                                    ambianceTheme === 'dark' ? "border-white/10 bg-white/5" : "border-slate-200 bg-white"
                                )}>
                                    <div className="mx-auto mb-4 flex h-16 w-16 items-center justify-center rounded-3xl bg-gradient-to-br from-indigo-500 via-violet-500 to-fuchsia-600 text-white shadow-lg shadow-indigo-500/30">
                                        <Layers className="h-8 w-8" />
                                    </div>
                                    <h3 className={cn("text-lg font-black sm:text-xl", ambianceTheme === 'dark' ? "text-white" : "text-slate-900")}>
                                        Adım {typeof stepFilter === 'number' ? stepFilter : ''}: Henüz öğrenci yok
                                    </h3>
                                    <p className={cn("mx-auto mt-2 max-w-md text-sm font-medium leading-relaxed", ambianceTheme === 'dark' ? "text-slate-400" : "text-slate-500")}>
                                        Bu adımda henüz öğrenci bulunmuyor. Öğrenciler adımı tamamladıkça otomatik olarak buraya yerleşir; geride kalmamaları için onları Canlı Test Et ile ilerletebilirsiniz.
                                    </p>
                                    <button
                                        type="button"
                                        onClick={handleBackToRoadmap}
                                        className="mt-5 inline-flex min-h-[48px] touch-manipulation items-center gap-2 rounded-2xl bg-gradient-to-r from-indigo-600 via-violet-600 to-fuchsia-600 px-5 text-sm font-black text-white shadow-lg shadow-violet-900/30 transition-all hover:brightness-110 active:scale-[0.98] focus-visible:outline-none focus-visible:ring-4 focus-visible:ring-amber-400"
                                    >
                                        <RotateCcw className="h-4 w-4" />
                                        Tüm Adımları Göster
                                    </button>
                                </div>
                            ) : (
                                visibleStepGroups.map(group => {
                                    const nextStage = group.stepNumber < 30 ? getDiyanetStageByStep(group.stepNumber + 1) : null;
                                    const nextShort = nextStage
                                        ? (nextStage.shortTitle || nextStage.title || '').replace(/^Adım\s+\d+:\s*/i, '')
                                        : '';
                                    const groupBadgeBg =
                                        group.level === 'quran' ? "bg-emerald-600 text-white" :
                                        group.level === 'advanced' || group.level === 'dualar' ? "bg-amber-600 text-white" :
                                        group.level === 'cezm_med' ? "bg-sky-600 text-white" : "bg-violet-600 text-white";
                                    const groupNumBg =
                                        group.level === 'quran' ? "bg-emerald-600" :
                                        group.level === 'advanced' || group.level === 'dualar' ? "bg-amber-600" :
                                        group.level === 'cezm_med' ? "bg-sky-600" : "bg-violet-600";
                                    return (
                                        <div
                                            key={group.stepNumber}
                                            id={`step-group-${group.stepNumber}`}
                                            className={cn(
                                                "overflow-hidden rounded-3xl border shadow-lg transition-all",
                                                ambianceTheme === 'dark'
                                                    ? "border-white/12 bg-white/5 text-white backdrop-blur-sm"
                                                    : "border-slate-200 bg-white text-slate-900 shadow-sm"
                                            )}
                                        >
                                            {/* Grup Başlığı */}
                                            <div
                                                className={cn(
                                                    "flex flex-wrap items-center justify-between gap-2 border-b px-4 py-3.5 sm:px-5",
                                                    group.level === 'quran'
                                                        ? (ambianceTheme === 'dark' ? "border-emerald-500/30 bg-emerald-950/50" : "border-emerald-200 bg-emerald-50/90")
                                                        : group.level === 'advanced' || group.level === 'dualar'
                                                            ? (ambianceTheme === 'dark' ? "border-amber-500/30 bg-amber-950/40" : "border-amber-200 bg-amber-50/90")
                                                            : group.level === 'cezm_med'
                                                                ? (ambianceTheme === 'dark' ? "border-sky-500/30 bg-sky-950/40" : "border-sky-200 bg-sky-50/90")
                                                                : (ambianceTheme === 'dark' ? "border-violet-500/30 bg-violet-950/40" : "border-violet-200 bg-violet-50/90")
                                                )}
                                            >
                                                <div className="flex min-w-0 items-center gap-3">
                                                    <div
                                                        className={cn(
                                                            "flex h-10 w-10 shrink-0 items-center justify-center rounded-2xl text-sm font-black text-white shadow-sm",
                                                            groupNumBg
                                                        )}
                                                    >
                                                        {group.stepNumber}
                                                    </div>
                                                    <div className="min-w-0">
                                                        <h3 className={cn("truncate text-sm font-black sm:text-base", ambianceTheme === 'dark' ? "text-white" : "text-slate-900")}>
                                                            {group.title}
                                                        </h3>
                                                        <p className={cn("truncate text-[11px] font-semibold", ambianceTheme === 'dark' ? "text-slate-300" : "text-slate-600")}>
                                                            {group.sectionTitle}
                                                        </p>
                                                    </div>
                                                </div>

                                                <div className="flex flex-wrap items-center gap-2">
                                                    <span className={cn(
                                                        "hidden items-center gap-1 rounded-xl border px-2.5 py-1.5 text-[11px] font-bold lg:inline-flex",
                                                        ambianceTheme === 'dark' ? "border-white/10 bg-white/5 text-slate-300" : "border-slate-200 bg-white/70 text-slate-600"
                                                    )}>
                                                        {group.stepNumber < 30 ? (
                                                            <>
                                                                <ChevronRight className="h-3 w-3" />
                                                                Sıradaki: Adım {group.stepNumber + 1} · {nextShort}
                                                            </>
                                                        ) : (
                                                            <>🎉 Son adım</>
                                                        )}
                                                    </span>
                                                    <Badge className={cn("border-0 px-3.5 py-1.5 text-xs font-black sm:text-sm", groupBadgeBg)}>
                                                        {group.items.length} Öğrenci Bu Adımda
                                                    </Badge>
                                                </div>
                                            </div>

                                            {/* Bu Adımdaki Öğrenciler Izgarası */}
                                            <div className={cn(
                                                "grid grid-cols-1 gap-2.5 p-3 sm:gap-3 sm:p-4 md:grid-cols-2",
                                                boardMode ? "xl:grid-cols-2" : "xl:grid-cols-3"
                                            )}>
                                                {group.items.map(({ student, lastInfo, cuzPage }) => {
                                                    const currentStageProg = progressMap[student.uid]?.stages?.[group.stageId];
                                                    const statuses = currentStageProg?.itemStatuses || {};
                                                    const repeatCount = Object.values(statuses).filter(s => s === '-').length;

                                                    return (
                                                        <div
                                                            key={student.uid}
                                                            className={cn(
                                                                "flex min-h-[76px] flex-wrap items-center justify-between gap-3 rounded-2xl border p-3.5 transition-all sm:flex-nowrap sm:p-4",
                                                                ambianceTheme === 'dark'
                                                                    ? "border-white/10 bg-white/[0.04] hover:bg-white/[0.08]"
                                                                    : "border-slate-200 bg-slate-50/90 hover:border-violet-300 hover:bg-white hover:shadow-sm"
                                                            )}
                                                        >
                                                            <div className="flex min-w-0 items-center gap-2.5">
                                                                <div className="flex h-11 w-11 shrink-0 items-center justify-center rounded-2xl bg-gradient-to-br from-indigo-600 via-violet-600 to-fuchsia-600 text-sm font-black text-white shadow-md shadow-indigo-900/25 ring-1 ring-white/20">
                                                                    {student.displayName?.charAt(0) || 'Ö'}
                                                                </div>
                                                                <div className="min-w-0">
                                                                    <div className={cn("truncate text-sm font-black sm:text-base", ambianceTheme === 'dark' ? "text-white" : "text-slate-900")}>
                                                                        {student.displayName}
                                                                    </div>
                                                                    <div className="mt-1 flex flex-wrap items-center gap-1.5 text-[11px]">
                                                                        <span className={cn("font-mono font-bold", ambianceTheme === 'dark' ? "text-slate-400" : "text-slate-500")}>
                                                                            #{student.studentNumber || '-'}
                                                                        </span>
                                                                        {cuzPage && cuzPage > 0 && (
                                                                            <span className="rounded bg-emerald-600 px-1.5 py-0.2 font-black text-white">
                                                                                Sayfa {cuzPage}
                                                                            </span>
                                                                        )}
                                                                        <span
                                                                            className={cn(
                                                                                "inline-flex items-center gap-1 rounded border px-1.5 py-0.2 font-extrabold",
                                                                                lastInfo.tone === 'fresh'
                                                                                    ? (ambianceTheme === 'dark' ? "border-emerald-500/30 bg-emerald-500/15 text-emerald-300" : "border-emerald-200 bg-emerald-50 text-emerald-700")
                                                                                    : lastInfo.tone === 'warm'
                                                                                        ? (ambianceTheme === 'dark' ? "border-amber-500/30 bg-amber-500/15 text-amber-300" : "border-amber-200 bg-amber-50 text-amber-800")
                                                                                        : (ambianceTheme === 'dark' ? "border-rose-500/35 bg-rose-500/15 text-rose-300" : "border-rose-200 bg-rose-50 text-rose-700")
                                                                            )}
                                                                        >
                                                                            <Clock className="h-2.5 w-2.5" />
                                                                            {lastInfo.label}
                                                                        </span>
                                                                        {repeatCount > 0 && (
                                                                            <span className="font-black text-rose-500">
                                                                                ✗{repeatCount}
                                                                            </span>
                                                                        )}
                                                                    </div>
                                                                </div>
                                                            </div>

                                                            {/* Hızlı Eylemler: Test Et, Karne, Adımı Geçti ✓ */}
                                                            <div className="flex shrink-0 items-center gap-1.5">
                                                                {group.stepNumber < 30 && (
                                                                    <button
                                                                        type="button"
                                                                        onClick={() => handleSetStageStatus(student, group.stageId, 'completed')}
                                                                        className="flex h-11 w-11 shrink-0 touch-manipulation cursor-pointer items-center justify-center rounded-2xl border-2 border-b-[3px] border-emerald-700 bg-emerald-600 text-white shadow-md shadow-emerald-900/25 transition-all hover:bg-emerald-500 active:translate-y-[1px] active:scale-95"
                                                                        title={`Adım ${group.stepNumber} tamamlandı olarak işaretle`}
                                                                    >
                                                                        <Check className="h-4 w-4" />
                                                                    </button>
                                                                )}
                                                                <button
                                                                    type="button"
                                                                    onClick={() => handleOpenLetterReport(student, group.stageId)}
                                                                    className={cn(
                                                                        "flex h-11 w-11 shrink-0 touch-manipulation cursor-pointer items-center justify-center rounded-2xl border-2 border-b-[3px] transition-all active:translate-y-[1px] active:scale-95",
                                                                        ambianceTheme === 'dark'
                                                                            ? "border-white/15 bg-white/6 text-violet-300 hover:bg-white/12"
                                                                            : "border-violet-200 bg-violet-50 text-violet-700 hover:bg-violet-100"
                                                                    )}
                                                                    title="Harf Karnesini Aç"
                                                                >
                                                                    <Eye className="h-3.5 w-3.5" />
                                                                </button>
                                                                <Button
                                                                    size="sm"
                                                                    onClick={() => handleStartLiveTest(student, group.stageId)}
                                                                    className="flex h-11 shrink-0 touch-manipulation cursor-pointer items-center gap-1.5 rounded-2xl bg-gradient-to-r from-violet-600 via-purple-600 to-pink-600 px-4 text-sm font-black text-white shadow-md shadow-violet-900/30 transition-all hover:from-violet-500 hover:to-pink-500 active:scale-95"
                                                                >
                                                                    <Play className="h-3 w-3 fill-white" />
                                                                    <span>Test Et</span>
                                                                </Button>
                                                            </div>
                                                        </div>
                                                    );
                                                })}
                                            </div>
                                        </div>
                                    );
                                })
                            )}
                        </div>
                    </div>

                ) : (

                    /* ──────────────────────────────────────────────────────────── */
                    /* 4.B KUŞBAKIŞI MATRİS TABLO GÖRÜNÜMÜ (30 DİYANET ADIMI) */
                    /* ──────────────────────────────────────────────────────────── */
                    <Card className={cn(
                        "rounded-3xl border transition-all shadow-2xl overflow-hidden",
                        ambianceTheme === 'dark'
                            ? "bg-white/5 border-white/12 shadow-black/40 ring-1 ring-white/5 backdrop-blur-sm text-white"
                            : "bg-white border-slate-200 shadow-sm text-slate-900"
                    )}>
                        {/* Matris Bölüm Filtre Sekmeleri */}
                        <div className={cn(
                            "flex flex-wrap items-center justify-between gap-2 border-b p-3 sm:p-4",
                            ambianceTheme === 'dark' ? "border-white/10 bg-white/5" : "border-slate-200 bg-slate-50"
                        )}>
                            <div className="flex items-center gap-1.5 overflow-x-auto custom-scrollbar text-xs">
                                <button
                                    type="button"
                                    onClick={() => setMatrixSection('all')}
                                    className={cn(
                                        "inline-flex min-h-[44px] shrink-0 touch-manipulation items-center rounded-xl px-4 py-2 text-xs font-black transition-all active:scale-[0.98] cursor-pointer sm:text-sm",
                                        matrixSection === 'all'
                                            ? "bg-gradient-to-r from-violet-600 to-indigo-600 text-white shadow-sm"
                                            : ambianceTheme === 'dark' ? "bg-white/6 border border-white/10 text-slate-400 hover:text-white" : "bg-white border border-slate-200 text-slate-700 hover:bg-slate-100 hover:text-slate-900"
                                    )}
                                >
                                    Tüm 30 Adım
                                </button>
                                {DIYANET_SECTIONS.map(sec => (
                                    <button
                                        key={sec.id}
                                        type="button"
                                        onClick={() => setMatrixSection(sec.id)}
                                        className={cn(
                                            "inline-flex min-h-[44px] shrink-0 touch-manipulation items-center rounded-xl px-4 py-2 text-xs font-bold transition-all active:scale-[0.98] cursor-pointer sm:text-sm",
                                            matrixSection === sec.id
                                                ? "bg-gradient-to-r from-cyan-600 to-blue-600 text-white shadow-sm"
                                                : ambianceTheme === 'dark' ? "bg-white/6 border border-white/10 text-slate-400 hover:text-white" : "bg-white border border-slate-200 text-slate-700 hover:bg-slate-100 hover:text-slate-900"
                                        )}
                                    >
                                        {sec.title}
                                    </button>
                                ))}
                            </div>
                            <div className="flex items-center gap-2">
                                <Button
                                    size="sm"
                                    variant="outline"
                                    onClick={() => setIsClassReportOpen(true)}
                                    className={cn(
                                        "h-8 px-2.5 rounded-xl text-xs font-bold border transition-all cursor-pointer flex items-center gap-1.5",
                                        ambianceTheme === 'dark' ? "bg-white/6 border-white/12 text-emerald-300 hover:text-white hover:bg-white/12" : "bg-white border-slate-300 text-emerald-800 hover:bg-slate-50"
                                    )}
                                    title="Tüm sınıfın listesini, harf hatalarını ve Excel çıktısını aç"
                                >
                                    <FileSpreadsheet className="w-3.5 h-3.5 text-emerald-500" />
                                    <span>Toplu Liste &amp; Rapor</span>
                                </Button>
                                <span className={cn("text-[11px] font-mono", ambianceTheme === 'dark' ? "text-slate-400" : "text-slate-600 font-semibold")}>
                                    {matrixStages.length} Sütun Görüntüleniyor
                                </span>
                            </div>
                        </div>

                        <div className="relative max-h-[72vh] overflow-auto custom-scrollbar">
                            <table className="w-full border-separate border-spacing-0 text-left">
                                <thead>
                                    <tr>
                                        {/* Sabit Sol Sütun: Öğrenci Adı */}
                                        <th className={cn(
                                            "sticky top-0 left-0 z-40 min-w-[260px] border-b border-r px-4 py-4 text-sm font-black shadow-sm",
                                            ambianceTheme === 'dark'
                                                ? "bg-indigo-950 text-white border-white/15"
                                                : "bg-slate-100 text-slate-900 border-slate-200"
                                        )}>
                                            Öğrenci Adı &amp; No
                                        </th>

                                        {/* Kur'an / Cüz Sayfa Sütunu (Adım 30) */}
                                        <th className={cn(
                                            "sticky top-0 z-30 font-black text-xs px-3 py-3.5 border-b border-r text-center min-w-[130px]",
                                            ambianceTheme === 'dark'
                                                ? "bg-emerald-900/80 text-emerald-200 border-emerald-500/30"
                                                : "bg-emerald-100/90 text-emerald-900 border-emerald-300"
                                        )}>
                                            📖 Adım 30: Kur&apos;an
                                        </th>

                                        {/* Diyanet Aşamaları Sütun Başlıkları */}
                                        {matrixStages.map((stage) => (
                                            <th
                                                key={stage.id}
                                                className={cn(
                                                    "sticky top-0 z-20 font-black text-[11px] px-2 py-3 border-b border-r text-center min-w-[90px] whitespace-nowrap",
                                                    ambianceTheme === 'dark'
                                                        ? "bg-indigo-950/95 text-violet-200 border-white/10"
                                                        : "bg-slate-100/95 text-slate-700 border-slate-200"
                                                )}
                                                title={`${stage.title} (${stage.itemCount} kart)`}
                                            >
                                                <span className="block font-black">{stage.shortTitle}</span>
                                                <span className={cn("text-[9px] font-mono font-normal", ambianceTheme === 'dark' ? "opacity-60" : "text-slate-500")}>{stage.itemCount} kart</span>
                                            </th>
                                        ))}

                                        {/* Hızlı Aksiyon Sütunu */}
                                        <th className={cn(
                                            "sticky top-0 right-0 z-30 font-black text-xs px-3 py-3 border-b text-center min-w-[130px] print-hide",
                                            ambianceTheme === 'dark'
                                                ? "bg-indigo-950 text-white border-white/15"
                                                : "bg-slate-100 text-slate-900 border-slate-200"
                                        )}>
                                            İşlem
                                        </th>
                                    </tr>
                                </thead>
                                    <tbody className={cn("divide-y", ambianceTheme === 'dark' ? "divide-white/5" : "divide-slate-200")}>
                                    {filteredStudents.map((student, sIdx) => {
                                        const prog = progressMap[student.uid];
                                        const cuzPage = prog?.cuzPage;
                                        const stageInfo = getStudentStageInfo(student.uid);
                                        const lastInfo = getLastAssessedInfo(student.uid);

                                        return (
                                            <tr
                                                key={student.uid}
                                                className={cn(
                                                    "transition-colors group",
                                                    ambianceTheme === 'dark' ? "hover:bg-white/[0.03]" : "hover:bg-slate-50"
                                                )}
                                            >
                                                {/* Sabit Öğrenci İsmi */}
                                                <td className={cn(
                                                    "sticky left-0 z-20 flex items-center gap-3 border-r px-4 py-3.5 text-sm font-black",
                                                    ambianceTheme === 'dark'
                                                        ? "bg-indigo-950/90 group-hover:bg-indigo-900/70 text-white border-white/10"
                                                        : "bg-white group-hover:bg-slate-50 text-slate-900 border-slate-200"
                                                )}>
                                                    <span className={cn("w-6 text-right font-mono text-[11px]", ambianceTheme === 'dark' ? "text-slate-400" : "text-slate-500")}>{sIdx + 1}.</span>
                                                    <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-gradient-to-br from-violet-500 to-pink-600 text-sm font-black text-white shadow-md shadow-violet-900/30 ring-1 ring-white/20">
                                                        {student.displayName?.charAt(0) || 'Ö'}
                                                    </div>
                                                    <div className="truncate min-w-0">
                                                        <span className="block max-w-[200px] truncate">{student.displayName}</span>
                                                        <div className="mt-0.5 flex items-center gap-1.5 text-[11px] font-semibold">
                                                            <span className={cn("font-mono", ambianceTheme === 'dark' ? "text-slate-400" : "text-slate-500")}>#{student.studentNumber || '-'}</span>
                                                            <span className={cn(
                                                                "font-bold",
                                                                lastInfo.tone === 'fresh' ? "text-emerald-500" : lastInfo.tone === 'warm' ? "text-amber-500" : "text-rose-500"
                                                            )}>
                                                                · {lastInfo.label}
                                                            </span>
                                                        </div>
                                                    </div>
                                                </td>

                                                {/* Cüz / Sayfa Hücresi */}
                                                <td className={cn(
                                                    "text-center px-2 py-2 border-r",
                                                    ambianceTheme === 'dark' ? "bg-emerald-900/15 border-white/10" : "bg-emerald-50/40 border-slate-200"
                                                )}>
                                                    {editingCuzStudentUid === student.uid ? (
                                                        <div className="flex items-center justify-center gap-1">
                                                            <Input
                                                                type="number"
                                                                min={0}
                                                                max={604}
                                                                value={tempCuzPage}
                                                                onChange={(e) => setTempCuzPage(e.target.value)}
                                                                onKeyDown={(e) => e.key === 'Enter' && handleSaveCuzPage(student)}
                                                                className={cn(
                                                                    "w-16 h-7 text-xs text-center font-black p-0 rounded-lg",
                                                                    ambianceTheme === 'dark'
                                                                        ? "bg-slate-950 border-emerald-500/50 text-emerald-300"
                                                                        : "bg-white border-emerald-400 text-emerald-900"
                                                                )}
                                                                autoFocus
                                                            />
                                                            <Button
                                                                size="icon"
                                                                variant="ghost"
                                                                onClick={() => handleSaveCuzPage(student)}
                                                                className="h-7 w-7 text-emerald-600 hover:text-emerald-700 cursor-pointer"
                                                            >
                                                                <Check className="w-3.5 h-3.5" />
                                                            </Button>
                                                        </div>
                                                    ) : (
                                                        <button
                                                            onClick={() => {
                                                                setEditingCuzStudentUid(student.uid);
                                                                setTempCuzPage(cuzPage ? cuzPage.toString() : '');
                                                            }}
                                                            className={cn(
                                                                "px-2.5 py-1 rounded-xl text-xs font-black transition-all border inline-flex items-center gap-1 cursor-pointer",
                                                                cuzPage && cuzPage > 0
                                                                    ? (ambianceTheme === 'dark' ? "bg-emerald-500/20 border-emerald-500/40 text-emerald-400 hover:bg-emerald-500/30" : "bg-emerald-100 border-emerald-300 text-emerald-800 hover:bg-emerald-200")
                                                                    : (ambianceTheme === 'dark' ? "bg-slate-900 border-white/5 text-slate-500 hover:text-white" : "bg-slate-100 border-slate-200 text-slate-600 hover:text-slate-900 hover:bg-slate-200")
                                                            )}
                                                            title="Cüz sayfasını düzenle"
                                                        >
                                                            {cuzPage && cuzPage > 0 ? (
                                                                <><span>{cuzPage}. Sayfa</span><Edit3 className="w-2.5 h-2.5 opacity-60" /></>
                                                            ) : (
                                                                <><span>-</span><Edit3 className="w-2.5 h-2.5 opacity-60" /></>
                                                            )}
                                                        </button>
                                                    )}
                                                </td>

                                                {/* Diyanet Aşama Hücreleri */}
                                                {matrixStages.map((stage) => {
                                                    const isComp = isDiyanetStageCompleted(prog?.stages, stage.id);
                                                    const isInProg = prog?.stages[stage.id]?.status === 'in_progress';
                                                    const score = prog?.stages[stage.id]?.score;

                                                    return (
                                                        <td key={stage.id} className={cn("text-center px-1 py-2 border-r", ambianceTheme === 'dark' ? "border-white/5" : "border-slate-200")}>
                                                            <Popover>
                                                                <PopoverTrigger asChild>
                                                                    <button
                                                                        type="button"
                                                                        className={cn(
                                                                            "inline-flex h-10 w-12 touch-manipulation flex-col items-center justify-center rounded-xl border text-xs font-black shadow-sm transition-all active:scale-95 cursor-pointer",
                                                                            isComp
                                                                                ? (ambianceTheme === 'dark'
                                                                                    ? "bg-emerald-500/20 border-emerald-500/40 text-emerald-400 hover:bg-emerald-500/30 shadow-emerald-950/20"
                                                                                    : "bg-emerald-100 border-emerald-300 text-emerald-800 hover:bg-emerald-200 shadow-sm")
                                                                                : isInProg
                                                                                ? (ambianceTheme === 'dark'
                                                                                    ? "bg-amber-500/20 border-amber-500/40 text-amber-300 hover:bg-amber-500/30 animate-pulse"
                                                                                    : "bg-amber-100 border-amber-300 text-amber-800 hover:bg-amber-200 animate-pulse shadow-sm")
                                                                                : (ambianceTheme === 'dark'
                                                                                    ? "bg-slate-900/50 border-white/5 text-slate-600 hover:text-white"
                                                                                    : "bg-slate-100 border-slate-200 text-slate-400 hover:text-slate-800 hover:bg-slate-200")
                                                                        )}
                                                                        title={`${stage.title} durumunu değiştir`}
                                                                    >
                                                                        {isComp ? (
                                                                            <>
                                                                                <span className="text-[11px] font-black leading-none">✓</span>
                                                                                {score !== undefined && <span className="text-[8px] font-mono leading-none opacity-80 mt-0.5">%{score}</span>}
                                                                            </>
                                                                        ) : isInProg ? (
                                                                            <span className="text-[10px]">⏳</span>
                                                                        ) : (
                                                                            <span className={cn("text-xs", ambianceTheme === 'dark' ? "text-slate-600" : "text-slate-400")}>-</span>
                                                                        )}
                                                                    </button>
                                                                </PopoverTrigger>
                                                                <PopoverContent className={cn(
                                                                    "w-64 sm:w-72 p-3.5 rounded-2xl border shadow-xl space-y-2.5",
                                                                    ambianceTheme === 'dark' ? "bg-slate-900 border-white/15 text-white" : "bg-white border-slate-200 text-slate-900 shadow-xl"
                                                                )}>
                                                                    <div className={cn("border-b pb-2", ambianceTheme === 'dark' ? "border-white/10" : "border-slate-100")}>
                                                                        <div className="flex items-center justify-between">
                                                                            <span className="text-xs font-bold block truncate">{stage.title}</span>
                                                                            {score !== undefined && (
                                                                                <Badge className="text-[10px] font-mono font-bold bg-emerald-500/20 text-emerald-400 border border-emerald-500/30">
                                                                                    %{score}
                                                                                </Badge>
                                                                            )}
                                                                        </div>
                                                                        <span className={cn("text-[11px] font-medium block", ambianceTheme === 'dark' ? "text-slate-400" : "text-slate-500")}>
                                                                            {student.displayName}
                                                                        </span>
                                                                    </div>

                                                                    {/* Harf Değerlendirme Özeti ve Mini Gösterim */}
                                                                    {(() => {
                                                                        const stageData = prog?.stages?.[stage.id];
                                                                        const itemStatuses = stageData?.itemStatuses || {};
                                                                        const evaluatedCount = Object.keys(itemStatuses).length;
                                                                        const correctCount = Object.values(itemStatuses).filter(s => s === '+').length;
                                                                        const helpCount = Object.values(itemStatuses).filter(s => s === 'o').length;
                                                                        const repeatCount = Object.values(itemStatuses).filter(s => s === '-').length;

                                                                        return (
                                                                            <div className="space-y-2">
                                                                                {evaluatedCount > 0 ? (
                                                                                    <>
                                                                                        <div className="grid grid-cols-3 gap-1">
                                                                                            <div className="px-1.5 py-1 rounded-lg bg-emerald-500/15 border border-emerald-500/30 text-emerald-400 text-center">
                                                                                                <span className="text-[11px] font-mono font-black block">✓ {correctCount}</span>
                                                                                                <span className="text-[8px] block opacity-80 uppercase">Doğru</span>
                                                                                            </div>
                                                                                            <div className="px-1.5 py-1 rounded-lg bg-amber-500/15 border border-amber-500/30 text-amber-400 text-center">
                                                                                                <span className="text-[11px] font-mono font-black block">◎ {helpCount}</span>
                                                                                                <span className="text-[8px] block opacity-80 uppercase">Yardım</span>
                                                                                            </div>
                                                                                            <div className="px-1.5 py-1 rounded-lg bg-rose-500/15 border border-rose-500/30 text-rose-400 text-center">
                                                                                                <span className="text-[11px] font-mono font-black block">✗ {repeatCount}</span>
                                                                                                <span className="text-[8px] block opacity-80 uppercase">Tekrar</span>
                                                                                            </div>
                                                                                        </div>

                                                                                        {/* Mini Harf Rozetleri */}
                                                                                        <div className="max-h-20 overflow-y-auto custom-scrollbar p-1.5 rounded-xl bg-black/20 border border-white/5 flex flex-wrap gap-1">
                                                                                            {Array.from({ length: stage.itemCount }, (_, i) => i + 1).map(num => {
                                                                                                const st = itemStatuses[num] || itemStatuses[String(num)];
                                                                                                const meta = getStageItemMeta(stage.id, num);
                                                                                                const label = meta.arabic || String(num);
                                                                                                return (
                                                                                                    <span
                                                                                                        key={num}
                                                                                                        title={`${meta.reading || meta.name}: ${st === '+' ? 'Doğru' : st === 'o' ? 'Yardımla' : st === '-' ? 'Tekrar Gerekiyor' : 'Bakılmadı'}`}
                                                                                                        className={cn(
                                                                                                            "w-5 h-5 rounded-md text-[10px] font-bold flex items-center justify-center border",
                                                                                                            st === '+' ? "bg-emerald-500/25 border-emerald-500/50 text-emerald-300 font-bold" :
                                                                                                            st === 'o' ? "bg-amber-500/25 border-amber-500/50 text-amber-300 font-bold" :
                                                                                                            st === '-' ? "bg-rose-500/30 border-rose-500/60 text-rose-300 font-black animate-pulse" :
                                                                                                            "bg-white/5 border-white/10 text-slate-500 opacity-40"
                                                                                                        )}
                                                                                                    >
                                                                                                        {label}
                                                                                                    </span>
                                                                                                );
                                                                                            })}
                                                                                        </div>
                                                                                    </>
                                                                                ) : (
                                                                                    <div className="text-[10px] text-center text-slate-400 py-1 bg-white/5 rounded-lg border border-white/5">
                                                                                        Detaylı harf testi henüz yapılmadı.
                                                                                    </div>
                                                                                )}

                                                                                <div className="flex items-center gap-1.5 w-full">
                                                                                    <Button
                                                                                        size="sm"
                                                                                        variant="outline"
                                                                                        onClick={() => handleOpenLetterReport(student, stage.id)}
                                                                                        className={cn(
                                                                                            "flex-1 h-7 text-[11px] font-bold rounded-lg cursor-pointer flex items-center justify-center gap-1",
                                                                                            ambianceTheme === 'dark' ? "border-violet-500/40 text-violet-300 hover:bg-violet-500/20" : "border-violet-300 text-violet-700 hover:bg-violet-50"
                                                                                        )}
                                                                                    >
                                                                                        <Eye className="w-3 h-3" /> Karne
                                                                                    </Button>
                                                                                    <Button
                                                                                        size="sm"
                                                                                        variant="outline"
                                                                                        onClick={() => handleOpenShareReport(student, stage.id)}
                                                                                        className={cn(
                                                                                            "h-7 px-2 text-[11px] font-bold rounded-lg cursor-pointer flex items-center justify-center gap-1 border",
                                                                                            ambianceTheme === 'dark' ? "border-emerald-500/40 text-emerald-300 hover:bg-emerald-500/20" : "border-emerald-300 text-emerald-700 hover:bg-emerald-50"
                                                                                        )}
                                                                                        title="WhatsApp Raporu Gönder & PDF/Görsel İndir"
                                                                                    >
                                                                                        <Share2 className="w-3 h-3 text-emerald-500" />
                                                                                        <span>Paylaş</span>
                                                                                    </Button>
                                                                                </div>
                                                                            </div>
                                                                        );
                                                                    })()}

                                                                    {/* Durum Değiştirme Butonları */}
                                                                    <div className="grid grid-cols-3 gap-1 pt-1 border-t border-white/10">
                                                                        <Button
                                                                            size="sm"
                                                                            onClick={() => handleSetStageStatus(student, stage.id, 'completed')}
                                                                            className="h-7 text-[10px] bg-emerald-600 hover:bg-emerald-500 text-white font-black rounded-lg cursor-pointer"
                                                                        >
                                                                            ✓ Geçti
                                                                        </Button>
                                                                        <Button
                                                                            size="sm"
                                                                            onClick={() => handleSetStageStatus(student, stage.id, 'in_progress')}
                                                                            className="h-7 text-[10px] bg-amber-600 hover:bg-amber-500 text-white font-black rounded-lg cursor-pointer"
                                                                        >
                                                                            ⏳ Çalışıyor
                                                                        </Button>
                                                                        <Button
                                                                            size="sm"
                                                                            variant="outline"
                                                                            onClick={() => handleSetStageStatus(student, stage.id, 'not_started')}
                                                                            className={cn(
                                                                                "h-7 text-[10px] rounded-lg cursor-pointer",
                                                                                ambianceTheme === 'dark'
                                                                                    ? "border-white/10 text-slate-400 hover:text-white"
                                                                                    : "border-slate-300 text-slate-600 hover:bg-slate-100 hover:text-slate-900"
                                                                            )}
                                                                        >
                                                                            Sıfırla
                                                                        </Button>
                                                                    </div>
                                                                    <Button
                                                                        size="sm"
                                                                        onClick={() => handleStartLiveTest(student, stage.id)}
                                                                        className="w-full h-8 text-xs bg-gradient-to-r from-violet-600 to-pink-600 hover:from-violet-500 hover:to-pink-500 text-white font-bold rounded-lg cursor-pointer"
                                                                    >
                                                                        <Play className="w-3 h-3 mr-1 fill-white" /> Canlı Test Başlat
                                                                    </Button>
                                                                </PopoverContent>
                                                            </Popover>
                                                        </td>
                                                    );
                                                })}

                                                {/* Hızlı Aksiyon Sütunu */}
                                                <td className="text-center px-3 py-2 print-hide">
                                                    <Button
                                                        size="sm"
                                                        onClick={() => handleStartLiveTest(student)}
                                                        className="h-11 touch-manipulation rounded-2xl bg-gradient-to-r from-violet-600 via-purple-600 to-pink-600 px-4 text-sm font-black text-white shadow-md shadow-violet-900/40 transition-all hover:from-violet-500 hover:to-pink-500 active:scale-95 cursor-pointer"
                                                    >
                                                        <Play className="w-4 h-4 mr-1.5 fill-white" /> Test Et
                                                    </Button>
                                                </td>
                                            </tr>
                                        );
                                    })}
                                </tbody>
                            </table>
                        </div>
                    </Card>
                )}
                    </>
                ) : activeModule === 'elifba_macera' ? (
                    <TeacherClassAdventureTracker
                        students={registeredStudents}
                        guestStudents={students}
                        guestProgressMap={progressMap}
                        isLoading={isLoadingRegistered}
                        className={className}
                        selectedClassId={selectedClassId}
                        selectedBranch={selectedBranch}
                        ambianceTheme={ambianceTheme}
                        onGuestProgressUpdated={loadTrackerData}
                        onRefresh={loadTrackerData}
                        onStudentUpdated={(uid, nextAdv) => {
                            setRegisteredStudents(prev =>
                                prev.map(s => (s.uid === uid ? { ...s, elifbaAdventure: nextAdv } : s))
                            );
                        }}
                    />
                ) : (
                    /* ──────────────────────────────────────────────────────────── */
                    /* MEB KUR'AN-I KERİM DERS KİTABI OKUMA SAYFALARI & TİLAVET MODÜLÜ */
                    /* ──────────────────────────────────────────────────────────── */
                    <div className="space-y-6">
                        
                        {/* 1. Sınıf Seviye Seçimi (5, 6, 7, 8. Sınıf) + Bilgilendirme */}
                        <div className={cn(
                            "p-4 sm:p-5 rounded-3xl border transition-all shadow-xl flex flex-col md:flex-row md:items-center justify-between gap-4 print-hide",
                            ambianceTheme === 'dark' ? "bg-white/6 border-white/12 backdrop-blur-2xl" : "bg-white border-slate-200 shadow-sm"
                        )}>
                            <div className="space-y-1">
                                <div className="flex items-center gap-2">
                                    <h2 className={cn("text-base sm:text-lg font-black", ambianceTheme === 'dark' ? "text-white" : "text-slate-900")}>
                                        Ders Kitabı Sınıf Seviyesi
                                    </h2>
                                    <Badge className={cn(
                                        "text-[11px] font-bold border",
                                        ambianceTheme === 'dark'
                                            ? "bg-purple-500/20 text-purple-300 border-purple-500/40"
                                            : "bg-purple-100 text-purple-800 border-purple-200"
                                    )}>
                                        MEB Müfredatı
                                    </Badge>
                                </div>
                                <p className={cn("text-xs", ambianceTheme === 'dark' ? "text-slate-400" : "text-slate-600")}>
                                    Sınıf Kur&apos;an ders kitabında yer alan okuma sayfalarını seçin ve tahtada canlı okutun.
                                </p>
                            </div>

                            {/* Sınıf Düğmeleri (5, 6, 7, 8) */}
                            <div className="flex items-center gap-2 overflow-x-auto pb-1 sm:pb-0">
                                {([5, 6, 7, 8] as const).map(gr => {
                                    const count = bookPages.filter(p => p.grade === gr).length;
                                    const isSelected = selectedBookGrade === gr;
                                    return (
                                        <button
                                            key={gr}
                                            type="button"
                                            onClick={() => {
                                                setSelectedBookGrade(gr);
                                                const pages = bookPages.filter(p => p.grade === gr).sort((a, b) => a.pageNumber - b.pageNumber);
                                                if (pages.length > 0) {
                                                    setTestingBookPageId(pages[0].id);
                                                }
                                            }}
                                            className={cn(
                                                "flex items-center gap-2 px-4 py-2 rounded-2xl font-black text-xs transition-all cursor-pointer border shrink-0",
                                                isSelected
                                                    ? "bg-gradient-to-r from-violet-600 to-pink-600 text-white shadow-lg shadow-purple-900/40 border-pink-500/40 scale-105"
                                                    : ambianceTheme === 'dark'
                                                        ? "bg-white/5 border-white/10 text-slate-400 hover:text-white hover:bg-white/10"
                                                        : "bg-white border-slate-200 text-slate-700 hover:bg-slate-100"
                                            )}
                                        >
                                            <span>{gr}. Sınıf</span>
                                            <span className={cn(
                                                "text-[10px] px-1.5 py-0.2 rounded-full font-mono",
                                                isSelected ? "bg-white/25 text-white" : ambianceTheme === 'dark' ? "bg-white/10 text-slate-400" : "bg-slate-100 text-slate-600"
                                            )}>
                                                {count} Sayfa
                                            </span>
                                        </button>
                                    );
                                })}
                            </div>
                        </div>

                        {/* 2. Ders Kitabı İstatistik Şeridi */}
                        <div className="grid grid-cols-2 lg:grid-cols-4 gap-3 sm:gap-4 print-hide">
                            {/* 1. Seçili Sınıf Sayfaları */}
                            <div className={cn(
                                "p-4 rounded-3xl border shadow-xl flex items-center gap-3.5",
                                ambianceTheme === 'dark'
                                    ? "border-white/15 bg-gradient-to-br from-violet-600/25 via-purple-600/15 to-violet-900/20 ring-1 ring-violet-500/20 backdrop-blur-sm"
                                    : "border-violet-100 bg-white shadow-sm ring-1 ring-violet-200/50"
                            )}>
                                <div className="w-11 h-11 rounded-2xl bg-gradient-to-br from-violet-500 to-purple-600 text-white flex items-center justify-center shrink-0 shadow-lg shadow-violet-500/40">
                                    <BookOpen className="w-5 h-5" />
                                </div>
                                <div className="min-w-0">
                                    <div className={cn("text-[11px] font-bold", ambianceTheme === 'dark' ? "text-violet-300" : "text-violet-700")}>{selectedBookGrade}. Sınıf Müfredatı</div>
                                    <div className={cn("text-xl sm:text-2xl font-black", ambianceTheme === 'dark' ? "text-white" : "text-slate-900")}>{bookStats.pagesCount} Okuma Sayfası</div>
                                </div>
                            </div>

                            {/* 2. Okuma Yapan Öğrenciler */}
                            <div className={cn(
                                "p-4 rounded-3xl border shadow-xl flex items-center gap-3.5",
                                ambianceTheme === 'dark'
                                    ? "border-white/15 bg-gradient-to-br from-emerald-600/25 via-teal-600/15 to-emerald-900/20 ring-1 ring-emerald-500/20 backdrop-blur-sm"
                                    : "border-emerald-100 bg-white shadow-sm ring-1 ring-emerald-200/50"
                            )}>
                                <div className="w-11 h-11 rounded-2xl bg-gradient-to-br from-emerald-500 to-teal-600 text-white flex items-center justify-center shrink-0 shadow-lg shadow-emerald-500/40">
                                    <Users className="w-5 h-5" />
                                </div>
                                <div className="min-w-0">
                                    <div className={cn("text-[11px] font-bold", ambianceTheme === 'dark' ? "text-emerald-300" : "text-emerald-700")}>Okuyan Öğrenci</div>
                                    <div className={cn("text-xl sm:text-2xl font-black", ambianceTheme === 'dark' ? "text-emerald-100" : "text-slate-900")}>
                                        {bookStats.studentsWithReadings} / {bookStats.totalStudents}
                                        <span className={cn(
                                            "text-xs font-mono font-bold ml-1.5",
                                            ambianceTheme === 'dark' ? "text-emerald-400" : "text-emerald-700"
                                        )}>
                                            (%{bookStats.completionPercent})
                                        </span>
                                    </div>
                                </div>
                            </div>

                            {/* 3. Sınıf Tilavet & Tecvid Ortalaması */}
                            <div className={cn(
                                "p-4 rounded-3xl border shadow-xl flex items-center gap-3.5",
                                ambianceTheme === 'dark'
                                    ? "border-white/15 bg-gradient-to-br from-amber-600/25 via-orange-600/15 to-amber-900/20 ring-1 ring-amber-500/20 backdrop-blur-sm"
                                    : "border-amber-100 bg-white shadow-sm ring-1 ring-amber-200/50"
                            )}>
                                <div className="w-11 h-11 rounded-2xl bg-gradient-to-br from-amber-500 to-orange-600 text-white flex items-center justify-center shrink-0 shadow-lg shadow-amber-500/40">
                                    <Trophy className="w-5 h-5" />
                                </div>
                                <div className="min-w-0">
                                    <div className={cn("text-[11px] font-bold", ambianceTheme === 'dark' ? "text-amber-300" : "text-amber-700")}>Sınıf Tilavet Ortalaması</div>
                                    <div className={cn("text-xl sm:text-2xl font-black flex items-center gap-2", ambianceTheme === 'dark' ? "text-amber-100" : "text-slate-900")}>
                                        <span>{bookStats.averageScore} / 100</span>
                                        {bookStats.totalAssessments > 0 && (
                                            <Badge className={cn(
                                                "border text-[10px] px-1.5 py-0 font-bold",
                                                getTilavetGradeBadge(bookStats.averageScore, ambianceTheme).bg,
                                                getTilavetGradeBadge(bookStats.averageScore, ambianceTheme).color
                                            )}>
                                                {getTilavetGradeBadge(bookStats.averageScore, ambianceTheme).label.split(' ')[0]}
                                            </Badge>
                                        )}
                                    </div>
                                </div>
                            </div>

                            {/* 4. Toplam Okuma Oturumu */}
                            <div className={cn(
                                "p-4 rounded-3xl border shadow-xl flex items-center gap-3.5",
                                ambianceTheme === 'dark'
                                    ? "border-white/15 bg-gradient-to-br from-cyan-600/25 via-blue-600/15 to-cyan-900/20 ring-1 ring-cyan-500/20"
                                    : "border-cyan-100 bg-white shadow-sm ring-1 ring-cyan-200/50"
                            )}>
                                <div className="w-11 h-11 rounded-2xl bg-gradient-to-br from-cyan-500 to-blue-600 text-white flex items-center justify-center shrink-0 shadow-lg shadow-cyan-500/40">
                                    <Award className="w-5 h-5" />
                                </div>
                                <div className="min-w-0">
                                    <div className={cn("text-[11px] font-bold", ambianceTheme === 'dark' ? "text-cyan-300" : "text-cyan-700")}>Tamamlanan Oturum</div>
                                    <div className={cn("text-xl sm:text-2xl font-black", ambianceTheme === 'dark' ? "text-cyan-100" : "text-slate-900")}>
                                        {bookStats.totalAssessments} Değerlendirme
                                    </div>
                                </div>
                            </div>
                        </div>

                        {/* 3. İpucu & Bilgilendirme Şeridi */}
                        <input
                            ref={quickPageImageInputRef}
                            type="file"
                            accept="image/png,image/jpeg,image/webp,image/gif,application/pdf,.pdf"
                            className="hidden"
                            onChange={(e) => {
                                const file = e.target.files?.[0];
                                const targetPage = quickUploadTargetPageRef.current;
                                if (file && targetPage) {
                                    handleQuickUploadPageImage(targetPage, file);
                                }
                            }}
                        />
                        <div className={cn(
                            "p-3.5 rounded-2xl border flex items-start gap-3 text-xs",
                            ambianceTheme === 'dark'
                                ? "border-violet-500/20 bg-violet-950/30 text-violet-200"
                                : "border-violet-200 bg-violet-50/80 text-violet-950 shadow-sm"
                        )}>
                            <Sparkles className="w-4 h-4 text-violet-500 shrink-0 mt-0.5" />
                            <div className="leading-relaxed">
                                <span className={cn("font-bold", ambianceTheme === 'dark' ? "text-white" : "text-violet-950")}>Canlı Firebase Görsel &amp; PDF Kaydı:</span> 4–5 sayfalık ders kitabı bölümlerini{' '}
                                <span className="font-bold text-purple-600 dark:text-purple-300">Toplu Görsel / PDF Yükle</span> butonuyla tek seferde aktarabilir; tekil kartlardan görsel/PDF seçebilir veya{' '}
                                <span className="font-bold text-emerald-700 dark:text-emerald-300">Canlı Okut</span> ekranında <kbd className="px-1.5 py-0.5 rounded bg-black/10 dark:bg-white/10 font-mono text-[10px]">Ctrl+V</kbd> ile ekran görüntüsü yapıştırabilirsiniz.
                            </div>
                        </div>

                        {/* 4. Seçili Sınıfın Okuma Sayfaları Galerisi */}
                        <div>
                            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 mb-4 px-1">
                                <div className="flex items-center gap-2">
                                    <h3 className={cn("text-base font-black", ambianceTheme === 'dark' ? "text-white" : "text-slate-900")}>
                                        {selectedBookGrade}. Sınıf Okuma Sayfaları &amp; Sureler
                                    </h3>
                                    <Badge variant="outline" className={cn(
                                        "text-xs",
                                        ambianceTheme === 'dark' ? "border-white/15 text-slate-400" : "border-slate-300 text-slate-700 bg-white"
                                    )}>
                                        {currentGradePages.length} Sayfa
                                    </Badge>
                                </div>
                                <div className="flex items-center gap-2 shrink-0 flex-wrap">
                                    <Button
                                        onClick={() => setIsBulkBookImportOpen(true)}
                                        className="h-9 px-3.5 rounded-xl font-black text-xs bg-gradient-to-r from-violet-600 via-purple-600 to-pink-600 hover:from-violet-500 hover:to-pink-500 text-white shadow-md shadow-purple-900/30 hover:scale-[1.02] transition-all cursor-pointer flex items-center gap-1.5"
                                        title="Birden fazla görseli veya 4–5 sayfalık PDF bölümünü tek seferde Firebase'e kaydet"
                                    >
                                        <Layers className="w-4 h-4" />
                                        <span>Toplu Görsel / PDF Yükle</span>
                                    </Button>
                                    <Button
                                        onClick={() => handleOpenAddPage(selectedBookGrade)}
                                        className="h-9 px-3.5 rounded-xl font-black text-xs bg-gradient-to-r from-emerald-600 to-teal-600 hover:from-emerald-500 hover:to-teal-500 text-white shadow-md shadow-emerald-900/30 hover:scale-[1.02] transition-all cursor-pointer flex items-center gap-1.5"
                                    >
                                        <FilePlus2 className="w-4 h-4" />
                                        <span>Yeni Sayfa Ekle</span>
                                    </Button>
                                    <Button
                                        variant="outline"
                                        size="sm"
                                        onClick={handleResetPagesToDefault}
                                        className={cn(
                                            "h-9 px-3 rounded-xl font-bold text-xs border transition-all cursor-pointer flex items-center gap-1.5",
                                            ambianceTheme === 'dark'
                                                ? "border-white/12 text-slate-400 hover:text-white bg-white/5 hover:bg-white/10"
                                                : "border-slate-300 text-slate-700 hover:bg-slate-100 bg-white"
                                        )}
                                        title="MEB Varsayılan Sayfalarına Sıfırla"
                                    >
                                        <RotateCcw className="w-3.5 h-3.5" />
                                        <span>Sıfırla</span>
                                    </Button>
                                </div>
                            </div>

                            {currentGradePages.length === 0 ? (
                                <div className={cn(
                                    "text-center py-16 px-6 rounded-3xl border border-dashed flex flex-col items-center justify-center gap-3",
                                    ambianceTheme === 'dark' ? "border-white/15 bg-white/5 backdrop-blur-sm" : "border-slate-300 bg-white"
                                )}>
                                    <BookOpen className="w-12 h-12 text-slate-400 opacity-40" />
                                    <h4 className={cn("font-black text-base", ambianceTheme === 'dark' ? "text-white" : "text-slate-900")}>
                                        {selectedBookGrade}. Sınıf İçin Okuma Sayfası Bulunamadı
                                    </h4>
                                    <p className={cn("text-xs max-w-md", ambianceTheme === 'dark' ? "text-slate-400" : "text-slate-600")}>
                                        Bu sınıf seviyesine ait henüz bir sayfa tanımlanmamış. Dilediğiniz sayfa numarası, sûre bilgisi ve âyet metinleriyle hemen yeni bir sayfa ekleyin.
                                    </p>
                                    <div className="flex flex-wrap items-center justify-center gap-2 mt-2">
                                        <Button
                                            onClick={() => setIsBulkBookImportOpen(true)}
                                            className="h-9 px-4 rounded-xl font-black text-xs bg-gradient-to-r from-violet-600 to-purple-600 text-white shadow-lg cursor-pointer"
                                        >
                                            <Layers className="w-4 h-4 mr-1.5" /> Toplu Görsel / PDF Yükle
                                        </Button>
                                        <Button
                                            onClick={() => handleOpenAddPage(selectedBookGrade)}
                                            className="h-9 px-4 rounded-xl font-bold text-xs bg-gradient-to-r from-emerald-600 to-teal-600 text-white shadow-lg cursor-pointer"
                                        >
                                            <FilePlus2 className="w-4 h-4 mr-1.5" /> Yeni Okuma Sayfası Ekle
                                        </Button>
                                    </div>
                                </div>
                            ) : (
                                <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4 gap-4">
                                    {currentGradePages.map((page) => {
                                        // Bu sayfayı kaç öğrenci okumuş
                                        let completedThisPage = 0;
                                        students.forEach(s => {
                                            const rec = progressMap[s.uid]?.bookReadings?.[page.id];
                                            if (rec && rec.score !== undefined) {
                                                completedThisPage++;
                                            }
                                        });
                                        const compPercent = students.length > 0 ? Math.round((completedThisPage / students.length) * 100) : 0;

                                        return (
                                            <div
                                                key={page.id}
                                                className={cn(
                                                    "rounded-3xl border transition-all duration-300 p-4 sm:p-5 flex flex-col justify-between shadow-xl hover:shadow-2xl hover:-translate-y-1 relative group",
                                                    ambianceTheme === 'dark'
                                                        ? "bg-white/5 border-white/10 hover:border-pink-500/40 ring-1 ring-white/5 backdrop-blur-sm text-white"
                                                        : "bg-white border-slate-200/90 shadow-md hover:border-violet-300 text-slate-900"
                                                )}
                                            >
                                                <div className="space-y-3">
                                                    {/* Üst Rozetler: Sınıf & Sayfa No & Eylemler (Düzenle / Sil) */}
                                                    <div className="flex items-center justify-between gap-2">
                                                        <Badge className="bg-gradient-to-r from-violet-600 to-purple-600 text-white font-bold text-xs border-0 px-2.5 py-0.5">
                                                            Sayfa {page.pageNumber}
                                                        </Badge>
                                                        <div className="flex items-center gap-1">
                                                            <Button
                                                                size="icon"
                                                                variant="ghost"
                                                                disabled={uploadingCardPageId === page.id}
                                                                onClick={(e) => {
                                                                    e.stopPropagation();
                                                                    quickUploadTargetPageRef.current = page;
                                                                    quickPageImageInputRef.current?.click();
                                                                }}
                                                                className={cn(
                                                                    "h-7 w-7 rounded-lg transition-all cursor-pointer",
                                                                    isFirebaseStorageUrl(page.imageSrc)
                                                                        ? "text-emerald-500 hover:text-emerald-600 hover:bg-emerald-500/10"
                                                                        : ambianceTheme === 'dark'
                                                                            ? "text-violet-300 hover:text-white hover:bg-violet-500/20"
                                                                            : "text-violet-600 hover:text-violet-800 hover:bg-violet-50"
                                                                )}
                                                                title="Sayfa görselini seçip doğrudan Firebase'e kaydet"
                                                            >
                                                                {uploadingCardPageId === page.id ? (
                                                                    <Loader2 className="w-3.5 h-3.5 animate-spin" />
                                                                ) : (
                                                                    <UploadCloud className="w-3.5 h-3.5" />
                                                                )}
                                                            </Button>
                                                            <Button
                                                                size="icon"
                                                                variant="ghost"
                                                                onClick={(e) => { e.stopPropagation(); handleOpenEditPage(page); }}
                                                                className={cn(
                                                                    "h-7 w-7 rounded-lg transition-all cursor-pointer",
                                                                    ambianceTheme === 'dark'
                                                                        ? "text-slate-400 hover:text-white hover:bg-white/10"
                                                                        : "text-slate-500 hover:text-slate-900 hover:bg-slate-100"
                                                                )}
                                                                title="Sayfayı Düzenle"
                                                            >
                                                                <Edit3 className="w-3.5 h-3.5" />
                                                            </Button>
                                                            <Button
                                                                size="icon"
                                                                variant="ghost"
                                                                onClick={(e) => { e.stopPropagation(); setPageToDelete(page); }}
                                                                className={cn(
                                                                    "h-7 w-7 rounded-lg transition-all cursor-pointer",
                                                                    ambianceTheme === 'dark'
                                                                        ? "text-rose-400/80 hover:text-rose-300 hover:bg-rose-500/15"
                                                                        : "text-rose-500 hover:text-rose-700 hover:bg-rose-50"
                                                                )}
                                                                title="Sayfayı Sil"
                                                            >
                                                                <Trash2 className="w-3.5 h-3.5" />
                                                            </Button>
                                                        </div>
                                                    </div>

                                                    <div className={cn(
                                                        "text-[11px] font-mono font-semibold truncate",
                                                        ambianceTheme === 'dark' ? "text-purple-300" : "text-purple-700"
                                                    )}>
                                                        {page.surahInfo}
                                                    </div>

                                                    {/* Başlık & Açıklama */}
                                                    <div>
                                                        <h4 className={cn(
                                                            "font-black text-sm sm:text-base transition-colors line-clamp-1",
                                                            ambianceTheme === 'dark'
                                                                ? "text-white group-hover:text-pink-300"
                                                                : "text-slate-900 group-hover:text-purple-600"
                                                        )}>
                                                            {page.title}
                                                        </h4>
                                                        <p className={cn("text-xs mt-1 line-clamp-2 leading-relaxed", ambianceTheme === 'dark' ? "text-slate-400" : "text-slate-600")}>
                                                            {page.description}
                                                        </p>
                                                    </div>

                                                    {/* Arapça Önizleme Kutucuğu */}
                                                    {page.arabicPreview && (
                                                        <div
                                                            dir="rtl"
                                                            className={cn(
                                                                "p-3 rounded-2xl border text-sm leading-loose font-serif select-none line-clamp-2 text-right",
                                                                ambianceTheme === 'dark'
                                                                    ? "bg-black/40 border-white/10 text-amber-200"
                                                                    : "bg-amber-50/70 border-amber-200 text-amber-950"
                                                            )}
                                                        >
                                                            {page.arabicPreview}
                                                        </div>
                                                    )}

                                                    {/* Sayfa Görseli Hızlı Yükleme / Durum Şeridi */}
                                                    <div
                                                        onDragOver={(e) => e.preventDefault()}
                                                        onDrop={(e) => {
                                                            e.preventDefault();
                                                            e.stopPropagation();
                                                            const dropped = e.dataTransfer.files?.[0];
                                                            if (dropped && uploadingCardPageId !== page.id) {
                                                                handleQuickUploadPageImage(page, dropped);
                                                            }
                                                        }}
                                                        onClick={(e) => {
                                                            e.stopPropagation();
                                                            if (uploadingCardPageId === page.id) return;
                                                            quickUploadTargetPageRef.current = page;
                                                            quickPageImageInputRef.current?.click();
                                                        }}
                                                        className={cn(
                                                            "flex items-center justify-between gap-2 px-2.5 py-2 rounded-2xl border border-dashed cursor-pointer transition-all",
                                                            isFirebaseStorageUrl(page.imageSrc)
                                                                ? ambianceTheme === 'dark'
                                                                    ? "bg-emerald-500/10 border-emerald-500/35 hover:bg-emerald-500/15"
                                                                    : "bg-emerald-50/80 border-emerald-300 hover:bg-emerald-100/70"
                                                                : ambianceTheme === 'dark'
                                                                    ? "bg-white/5 border-white/15 hover:border-purple-400/50 hover:bg-white/8"
                                                                    : "bg-slate-50 border-slate-300 hover:border-purple-400 hover:bg-purple-50/40"
                                                        )}
                                                        title="Tıklayıp seçin veya görseli sürükleyip bırakın"
                                                    >
                                                        <div className="flex items-center gap-2 min-w-0">
                                                            {uploadingCardPageId === page.id ? (
                                                                <Loader2 className="w-4 h-4 animate-spin text-purple-500 shrink-0" />
                                                            ) : isFirebaseStorageUrl(page.imageSrc) ? (
                                                                <img
                                                                    src={page.imageSrc}
                                                                    alt={page.title}
                                                                    className="w-7 h-9 rounded-md object-cover border border-emerald-400/40 shrink-0"
                                                                />
                                                            ) : (
                                                                <ImageIcon className="w-4 h-4 text-slate-400 shrink-0" />
                                                            )}
                                                            <div className="min-w-0">
                                                                <div className={cn(
                                                                    "text-[11px] font-bold truncate",
                                                                    isFirebaseStorageUrl(page.imageSrc)
                                                                        ? ambianceTheme === 'dark' ? "text-emerald-300" : "text-emerald-800"
                                                                        : ambianceTheme === 'dark' ? "text-slate-300" : "text-slate-700"
                                                                )}>
                                                                    {uploadingCardPageId === page.id
                                                                        ? "Firebase'e yükleniyor..."
                                                                        : isFirebaseStorageUrl(page.imageSrc)
                                                                            ? "Firebase Görseli Kayıtlı"
                                                                            : "Görsel Yükle (Sürükle / Seç)"}
                                                                </div>
                                                            </div>
                                                        </div>
                                                        <Badge className={cn(
                                                            "text-[10px] font-bold shrink-0 border-0",
                                                            isFirebaseStorageUrl(page.imageSrc)
                                                                ? "bg-emerald-600 text-white"
                                                                : "bg-violet-600 text-white"
                                                        )}>
                                                            {isFirebaseStorageUrl(page.imageSrc) ? "Değiştir" : "Yükle"}
                                                        </Badge>
                                                    </div>

                                                    {/* Sınıf İlerleme Çubuğu */}
                                                    <div className="space-y-1 pt-1">
                                                        <div className={cn(
                                                            "flex items-center justify-between text-[11px] font-semibold",
                                                            ambianceTheme === 'dark' ? "text-slate-400" : "text-slate-600"
                                                        )}>
                                                            <span>Okuyan: {completedThisPage} / {students.length}</span>
                                                            <span className={cn(
                                                                "font-mono font-bold",
                                                                ambianceTheme === 'dark' ? "text-emerald-400" : "text-emerald-700"
                                                            )}>
                                                                %{compPercent}
                                                            </span>
                                                        </div>
                                                        <div className={cn("w-full h-1.5 rounded-full overflow-hidden", ambianceTheme === 'dark' ? "bg-white/10" : "bg-slate-200")}>
                                                            <div
                                                                className="h-full rounded-full bg-gradient-to-r from-emerald-500 to-teal-400 transition-all duration-500"
                                                                style={{ width: `${compPercent}%` }}
                                                            />
                                                        </div>
                                                    </div>
                                                </div>

                                                {/* Aksiyon Butonu: Canlı Okut */}
                                                <Button
                                                    onClick={() => handleOpenBookTester(page.id)}
                                                    className="w-full mt-4 h-10 rounded-2xl font-black text-xs bg-gradient-to-r from-violet-600 via-purple-600 to-pink-600 hover:from-violet-500 hover:to-pink-500 text-white shadow-lg shadow-purple-900/40 hover:scale-[1.02] transition-all cursor-pointer"
                                                >
                                                    <Play className="w-3.5 h-3.5 mr-1.5 fill-white" />
                                                    <span>Canlı Okut &amp; Değerlendir</span>
                                                </Button>
                                            </div>
                                        );
                                    })}
                                </div>
                            )}
                        </div>

                        {/* 5. Öğrenci Bazlı Okuma Değerlendirme Çizelgesi */}
                        <Card className={cn(
                            "rounded-3xl border shadow-2xl overflow-hidden",
                            ambianceTheme === 'dark' ? "bg-white/5 border-white/12 ring-1 ring-white/5 backdrop-blur-xl text-white" : "bg-white border-slate-200 shadow-md text-slate-900"
                        )}>
                            <div className={cn(
                                "p-4 sm:p-5 border-b flex flex-col md:flex-row md:items-center justify-between gap-3",
                                ambianceTheme === 'dark' ? "border-white/10" : "border-slate-200 bg-slate-50/50"
                            )}>
                                <div>
                                    <h3 className={cn("text-base sm:text-lg font-black flex items-center gap-2", ambianceTheme === 'dark' ? "text-white" : "text-slate-900")}>
                                        <Users className="w-5 h-5 text-purple-500" />
                                        <span>{selectedBookGrade}. Sınıf Öğrenci Okuma &amp; Tilavet Çizelgesi</span>
                                    </h3>
                                    <p className={cn("text-xs mt-0.5", ambianceTheme === 'dark' ? "text-slate-400" : "text-slate-600")}>
                                        Öğrencinin okuduğu sayfaları, aldığı puanları inceleyin ya da ilgili sayfaya tıklayarak doğrudan teste başlayın.
                                    </p>
                                </div>

                                {/* Tablo İçi Öğrenci Arama & Sıralama */}
                                <div className="flex flex-wrap sm:flex-nowrap items-center gap-2 w-full md:w-auto">
                                    <div className="relative w-full sm:w-56">
                                        <Search className="absolute left-3 top-2.5 h-3.5 w-3.5 text-purple-400" />
                                        <Input
                                            placeholder="Öğrenci ara..."
                                            value={searchTerm}
                                            onChange={(e) => setSearchTerm(e.target.value)}
                                            className={cn(
                                                "h-8.5 pl-8 text-xs rounded-xl border",
                                                ambianceTheme === 'dark'
                                                    ? "bg-white/8 border-white/15 text-white placeholder:text-slate-400"
                                                    : "bg-white border-slate-300 text-slate-900 placeholder:text-slate-400"
                                            )}
                                        />
                                    </div>
                                    <Select value={sortBy} onValueChange={(v) => setSortBy(v as any)}>
                                        <SelectTrigger className={cn(
                                            "w-full sm:w-[210px] h-8.5 rounded-xl font-bold text-xs border shrink-0",
                                            ambianceTheme === 'dark'
                                                ? "bg-white/8 border-white/15 text-white"
                                                : "bg-white border-slate-300 text-slate-800"
                                        )}>
                                            <SelectValue placeholder="Sıralama" />
                                        </SelectTrigger>
                                        <SelectContent className={ambianceTheme === 'dark' ? "bg-indigo-950 border-white/15 text-white" : "bg-white border-slate-200 text-slate-900 shadow-xl"}>
                                            <SelectItem value="name" className="font-bold text-xs cursor-pointer">🔤 İsme Göre (A → Z)</SelectItem>
                                            <SelectItem value="stale_first" className="font-bold text-xs cursor-pointer">🕒 En Uzun Okutulmayan Üstte</SelectItem>
                                            <SelectItem value="step_asc" className="font-bold text-xs cursor-pointer">🐢 En Gerideki Adım Üstte</SelectItem>
                                            <SelectItem value="step_desc" className="font-bold text-xs cursor-pointer">🚀 En İleri Adım Üstte</SelectItem>
                                        </SelectContent>
                                    </Select>
                                </div>
                            </div>

                            <div className="overflow-x-auto custom-scrollbar">
                                <table className="w-full text-left border-collapse min-w-[700px]">
                                    <thead>
                                        <tr className={cn(
                                            "border-b text-[11px] font-black uppercase tracking-wider",
                                            ambianceTheme === 'dark' ? "border-white/10 bg-white/5 text-slate-300" : "border-slate-200 bg-slate-100/80 text-slate-700"
                                        )}>
                                            <th className="py-3 px-4 w-12 text-center">#</th>
                                            <th className="py-3 px-4">Öğrenci</th>
                                            <th className="py-3 px-4 text-center">Tamamlanan</th>
                                            <th className="py-3 px-4 text-center">Ort. Tilavet Puanı</th>
                                            {currentGradePages.map(p => (
                                                <th key={p.id} className="py-3 px-2 text-center min-w-[100px]">
                                                    <div className={cn("text-[10px] font-bold", ambianceTheme === 'dark' ? "text-purple-300" : "text-purple-700")}>Sayfa {p.pageNumber}</div>
                                                    <div className={cn("text-[9px] font-normal truncate max-w-[90px] mx-auto", ambianceTheme === 'dark' ? "text-slate-400" : "text-slate-600")}>
                                                        {p.surahInfo.split(' ')[0]}
                                                    </div>
                                                </th>
                                            ))}
                                            <th className="py-3 px-4 text-center">İşlem</th>
                                        </tr>
                                    </thead>
                                    <tbody className={cn("divide-y text-xs font-medium", ambianceTheme === 'dark' ? "divide-white/5" : "divide-slate-200")}>
                                        {!selectedClassId ? (
                                            <tr>
                                                <td colSpan={5 + currentGradePages.length} className="text-center py-12 text-slate-400 font-semibold">
                                                    Lütfen yukarıdaki menüden bir sınıf seçiniz.
                                                </td>
                                            </tr>
                                        ) : !selectedBranch ? (
                                            <tr>
                                                <td colSpan={5 + currentGradePages.length} className="text-center py-12 text-slate-400 font-semibold">
                                                    Lütfen yukarıdaki menüden bir şube seçiniz.
                                                </td>
                                            </tr>
                                        ) : filteredStudents.length === 0 ? (
                                            <tr>
                                                <td colSpan={5 + currentGradePages.length} className="text-center py-12 text-slate-400 font-semibold">
                                                    Bu şubede kayıtlı sanal öğrenci bulunamadı.
                                                </td>
                                            </tr>
                                        ) : (
                                            filteredStudents.map((student, idx) => {
                                                const prog = progressMap[student.uid];
                                                const readings = prog?.bookReadings || {};
                                                const pages = currentGradePages;
                                                
                                                let completedCount = 0;
                                                let scoreSum = 0;
                                                pages.forEach(p => {
                                                    const rec = readings[p.id];
                                                    if (rec && rec.score !== undefined) {
                                                        completedCount++;
                                                        scoreSum += rec.score;
                                                    }
                                                });
                                                const avgScore = completedCount > 0 ? Math.round(scoreSum / completedCount) : null;
                                                const badge = avgScore !== null ? getTilavetGradeBadge(avgScore, ambianceTheme) : null;
                                                const lastInfo = getLastAssessedInfo(student.uid);

                                                return (
                                                    <tr
                                                        key={student.uid}
                                                        className={cn(
                                                            "transition-colors group",
                                                            ambianceTheme === 'dark' ? "hover:bg-white/5" : "hover:bg-slate-50"
                                                        )}
                                                    >
                                                        {/* Sıra No */}
                                                        <td className={cn("py-2.5 px-4 text-center font-mono text-[11px]", ambianceTheme === 'dark' ? "text-slate-400" : "text-slate-600 font-semibold")}>
                                                            {idx + 1}
                                                        </td>

                                                        {/* Öğrenci İsim ve No */}
                                                        <td className="py-2.5 px-4">
                                                            <div className="flex items-center gap-2.5">
                                                                <div className="w-8 h-8 rounded-xl bg-gradient-to-br from-violet-600 to-pink-600 text-white font-black text-xs flex items-center justify-center shrink-0 shadow-sm">
                                                                    {student.displayName?.charAt(0) || 'Ö'}
                                                                </div>
                                                                <div className="min-w-0">
                                                                    <div className={cn(
                                                                        "font-bold transition-colors truncate",
                                                                        ambianceTheme === 'dark' ? "text-white group-hover:text-pink-300" : "text-slate-900 group-hover:text-purple-600"
                                                                    )}>
                                                                        {student.displayName}
                                                                    </div>
                                                                    <div className={cn("flex items-center gap-1.5 text-[10px] font-mono", ambianceTheme === 'dark' ? "text-slate-400" : "text-slate-600 font-semibold")}>
                                                                        <span>No: {student.studentNumber || '-'}</span>
                                                                        <span className={cn(
                                                                            "font-sans font-extrabold",
                                                                            lastInfo.tone === 'fresh' ? "text-emerald-500" : lastInfo.tone === 'warm' ? "text-amber-500" : "text-rose-500"
                                                                        )}>
                                                                            · {lastInfo.label}
                                                                        </span>
                                                                    </div>
                                                                </div>
                                                            </div>
                                                        </td>

                                                        {/* Tamamlanan */}
                                                        <td className="py-2.5 px-4 text-center">
                                                            <Badge variant="outline" className={cn(
                                                                "font-mono text-[11px] px-2 py-0.5",
                                                                completedCount === pages.length && pages.length > 0
                                                                    ? (ambianceTheme === 'dark' ? "border-emerald-500/50 text-emerald-300 bg-emerald-500/10" : "border-emerald-300 text-emerald-800 bg-emerald-50 font-bold")
                                                                    : completedCount > 0
                                                                        ? (ambianceTheme === 'dark' ? "border-amber-500/50 text-amber-300 bg-amber-500/10" : "border-amber-300 text-amber-900 bg-amber-50 font-bold")
                                                                        : (ambianceTheme === 'dark' ? "border-white/10 text-slate-400" : "border-slate-300 text-slate-600 bg-slate-50")
                                                            )}>
                                                                {completedCount} / {pages.length} Sayfa
                                                            </Badge>
                                                        </td>

                                                        {/* Ortalama Tilavet Puanı */}
                                                        <td className="py-2.5 px-4 text-center">
                                                            {avgScore !== null ? (
                                                                <Badge className={cn("font-bold text-xs px-2.5 py-0.5 border", badge?.bg, badge?.color)}>
                                                                    {avgScore} Puan
                                                                </Badge>
                                                            ) : (
                                                                <span className={cn("text-[11px]", ambianceTheme === 'dark' ? "text-slate-400" : "text-slate-500 font-bold")}>-</span>
                                                            )}
                                                        </td>

                                                        {/* Her Bir Sayfa İçin Buton */}
                                                        {pages.map(p => {
                                                            const rec = readings[p.id];
                                                            return (
                                                                <td key={p.id} className="py-2.5 px-2 text-center">
                                                                    {rec && rec.score !== undefined ? (
                                                                        <button
                                                                            type="button"
                                                                            onClick={() => handleOpenBookTester(p.id, student)}
                                                                            className={cn(
                                                                                "px-2 py-1 rounded-xl text-[11px] font-black border transition-all hover:scale-105 cursor-pointer shadow-sm",
                                                                                rec.score >= 85
                                                                                    ? (ambianceTheme === 'dark'
                                                                                        ? "bg-emerald-500/20 border-emerald-500/50 text-emerald-300 hover:bg-emerald-500/30"
                                                                                        : "bg-emerald-100 border-emerald-300 text-emerald-800 hover:bg-emerald-200")
                                                                                    : rec.score >= 60
                                                                                        ? (ambianceTheme === 'dark'
                                                                                            ? "bg-amber-500/20 border-amber-500/50 text-amber-300 hover:bg-amber-500/30"
                                                                                            : "bg-amber-100 border-amber-300 text-amber-900 hover:bg-amber-200")
                                                                                        : (ambianceTheme === 'dark'
                                                                                            ? "bg-rose-500/20 border-rose-500/50 text-rose-300 hover:bg-rose-500/30"
                                                                                            : "bg-rose-100 border-rose-300 text-rose-900 hover:bg-rose-200")
                                                                            )}
                                                                            title={`Sayfa ${p.pageNumber}: ${rec.score} Puan - Yeniden Test Etmek İçin Tıklayın`}
                                                                        >
                                                                            {rec.score}p
                                                                        </button>
                                                                    ) : (
                                                                        <button
                                                                            type="button"
                                                                            onClick={() => handleOpenBookTester(p.id, student)}
                                                                            className={cn(
                                                                                "px-2 py-1 rounded-xl text-[10px] font-bold border transition-all cursor-pointer",
                                                                                ambianceTheme === 'dark'
                                                                                    ? "border-white/10 text-slate-400 hover:text-white hover:bg-white/10 hover:border-purple-400/40"
                                                                                    : "border-slate-300 text-slate-600 hover:text-purple-600 hover:bg-purple-50 hover:border-purple-300 bg-white"
                                                                            )}
                                                                            title={`Sayfa ${p.pageNumber} için Okuma Başlat`}
                                                                        >
                                                                            + Okut
                                                                        </button>
                                                                    )}
                                                                </td>
                                                            );
                                                        })}

                                                        {/* Hızlı Aksiyon */}
                                                         <td className="py-2.5 px-4 text-center">
                                                            <Button
                                                                size="sm"
                                                                onClick={() => {
                                                                    const inProgressPage = pages.find(p => readings[p.id]?.status === 'in_progress');
                                                                    const unreadPage = pages.find(p => !readings[p.id] || readings[p.id]?.status === 'needs_practice');
                                                                    const target = inProgressPage || unreadPage || pages[0];
                                                                    handleOpenBookTester(target ? target.id : 'p5-1', student);
                                                                }}
                                                                className="h-7 px-2.5 rounded-xl font-bold text-[11px] bg-gradient-to-r from-violet-600 to-pink-600 hover:from-violet-500 hover:to-pink-500 text-white shadow-md shadow-purple-900/30 cursor-pointer"
                                                            >
                                                                <Play className="w-2.5 h-2.5 mr-1 fill-white" /> Oku
                                                            </Button>
                                                        </td>
                                                    </tr>
                                                );
                                            })
                                        )}
                                    </tbody>
                                </table>
                            </div>
                        </Card>
                    </div>
                )}

            </div>

            {/* ──────────────────────────────────────────────────────────── */}
            {/* 5. CANLI KUR'AN / ELİFBA TEST MODALI (30 ADIM DİYANET ENTEGRASYONU) */}
            {/* ──────────────────────────────────────────────────────────── */}
            <LiveQuranTester
                isOpen={isLiveTestOpen}
                onClose={() => setIsLiveTestOpen(false)}
                student={testingStudent}
                allStudents={students}
                onSelectStudent={(s) => {
                    setTestingStudent(s);
                    const info = getStudentStageInfo(s.uid);
                    setTestingStageId(info.currentStageId);
                }}
                currentProgress={testingStudent ? progressMap[testingStudent.uid] : undefined}
                initialStageId={testingStageId}
                classId={selectedClassId}
                className={className}
                branch={selectedBranch}
                onProgressSaved={loadTrackerData}
                ambianceTheme={ambianceTheme}
                onOpenRemote={() => setIsRemoteModalOpen(true)}
                isPhoneConnected={quranRemote.isPhoneConnected}
                onRemoteStateChange={quranRemote.updateRemoteContext}
                remoteOverlayNode={
                    <QuranRemoteDialogOverlay
                        isOpen={isRemoteModalOpen}
                        onClose={() => setIsRemoteModalOpen(false)}
                        isLight={ambianceTheme === 'light'}
                        sessionCode={quranRemote.sessionCode}
                        qrDataUrl={quranRemote.qrDataUrl}
                        remoteUrl={quranRemote.remoteUrl}
                        isPhoneConnected={quranRemote.isPhoneConnected}
                        lastActionName={quranRemote.lastActionName}
                        quranState={quranRemote.quranState}
                        onRegenerateCode={quranRemote.regenerateCode}
                    />
                }
            />

            {!isLiveTestOpen && (
                <QuranRemoteDialogOverlay
                    isOpen={isRemoteModalOpen}
                    onClose={() => setIsRemoteModalOpen(false)}
                    isLight={ambianceTheme === 'light'}
                    sessionCode={quranRemote.sessionCode}
                    qrDataUrl={quranRemote.qrDataUrl}
                    remoteUrl={quranRemote.remoteUrl}
                    isPhoneConnected={quranRemote.isPhoneConnected}
                    lastActionName={quranRemote.lastActionName}
                    quranState={quranRemote.quranState}
                    onRegenerateCode={quranRemote.regenerateCode}
                />
            )}

            {quranRemote.cursorPortal}

            {/* 5.B DETAYLI HARF & AŞAMA DEĞERLENDİRME KARNESİ MODALI */}
            <StudentLetterReportDialog
                isOpen={isReportOpen}
                onClose={() => setIsReportOpen(false)}
                student={reportStudent}
                initialStageId={reportStageId}
                classId={selectedClassId}
                className={className}
                branch={selectedBranch}
                progress={reportStudent ? progressMap[reportStudent.uid] : undefined}
                onStartLiveTest={(st, stageId) => {
                    handleStartLiveTest(st, stageId);
                }}
                onProgressSaved={loadTrackerData}
                ambianceTheme={ambianceTheme}
            />

            {/* 5.C WHATSAPP PAYLAŞIM & DETAYLI GELİŞİM RAPORU MODALI */}
            <StudentShareReportDialog
                isOpen={isShareReportOpen}
                onClose={() => setIsShareReportOpen(false)}
                student={shareStudent}
                initialStageId={shareStageId}
                classId={selectedClassId}
                className={className}
                branch={selectedBranch}
                progress={shareStudent ? progressMap[shareStudent.uid] : undefined}
                ambianceTheme={ambianceTheme}
            />

            {/* 5.D TOPLU SINIF KUR'AN & ELİFBA TAKİP ÇİZELGESİ MODALI */}
            <ClassQuranReportDialog
                isOpen={isClassReportOpen}
                onClose={() => setIsClassReportOpen(false)}
                students={students}
                progressMap={progressMap}
                classId={selectedClassId}
                className={className}
                branch={selectedBranch}
                ambianceTheme={ambianceTheme}
                onOpenStudentShare={(st, stageId) => {
                    handleOpenShareReport(st, stageId);
                }}
            />

            {/* 5.E KUR'AN & ELİFBA ADIM ÇALIŞMA KAĞIDI YAZDIRMA MODALI */}
            <QuranWorksheetPrintDialog
                isOpen={isWorksheetPrintOpen}
                onClose={() => setIsWorksheetPrintOpen(false)}
                students={students.map(s => ({
                    uid: s.uid,
                    displayName: s.displayName,
                    studentNo: s.studentNumber,
                    branch: s.class || (selectedBranch !== 'all' ? selectedBranch : '')
                }))}
                progressMap={progressMap}
                currentClass={{
                    name: className || currentClass?.name || '',
                    branch: selectedBranch !== 'all' ? selectedBranch : ''
                }}
                ambianceTheme={ambianceTheme}
            />

            {/* ──────────────────────────────────────────────────────────── */}
            {/* 6. MEB KUR'AN DERS KİTABI CANLI OKUMA & 10 KRİTERLİ RUBRİK MODALI */}
            {/* ──────────────────────────────────────────────────────────── */}
            {isBookTesterOpen && (
                <BookReadingTester
                    isOpen={isBookTesterOpen}
                    onClose={() => setIsBookTesterOpen(false)}
                    student={testingBookStudent}
                    allStudents={students}
                    onSelectStudent={(s) => {
                        setTestingBookStudent(s);
                        const prog = progressMap[s.uid];
                        const readings = prog?.bookReadings || {};
                        const pages = bookPages.filter(p => p.grade === selectedBookGrade).sort((a, b) => a.pageNumber - b.pageNumber);
                        const inProgressPage = pages.find(p => readings[p.id]?.status === 'in_progress');
                        const unreadPage = pages.find(p => !readings[p.id] || readings[p.id]?.status === 'needs_practice');
                        const target = inProgressPage || unreadPage || pages[0];
                        if (target) setTestingBookPageId(target.id);
                    }}
                    initialPageId={testingBookPageId}
                    initialGrade={selectedBookGrade}
                    classId={selectedClassId}
                    className={className}
                    branch={selectedBranch}
                    currentProgress={testingBookStudent ? progressMap[testingBookStudent.uid] : undefined}
                    onProgressSaved={loadTrackerData}
                    allPages={bookPages}
                    onPagesUpdated={(updatedPages) => setBookPages(updatedPages)}
                    ambianceTheme={ambianceTheme}
                />
            )}

            {/* 7. OKUMA SAYFASI EKLEME / DÜZENLEME MODALI */}
            <BookPageEditorDialog
                open={isPageDialogOpen}
                onOpenChange={setIsPageDialogOpen}
                ambianceTheme={ambianceTheme}
                editingPageId={editingPageId}
                formGrade={formGrade}
                onFormGradeChange={setFormGrade}
                formPageNumber={formPageNumber}
                onFormPageNumberChange={setFormPageNumber}
                formTitle={formTitle}
                onFormTitleChange={setFormTitle}
                formSurahInfo={formSurahInfo}
                onFormSurahInfoChange={setFormSurahInfo}
                formDescription={formDescription}
                onFormDescriptionChange={setFormDescription}
                formImageSrc={formImageSrc}
                onFormImageSrcChange={setFormImageSrc}
                formArabicPreview={formArabicPreview}
                onFormArabicPreviewChange={setFormArabicPreview}
                formAyahs={formAyahs}
                isSavingPage={isSavingPage}
                onAutoSplitAyahs={handleAutoSplitAyahs}
                onAddEmptyAyah={handleAddEmptyAyah}
                onUpdateAyahText={handleUpdateAyahText}
                onRemoveAyah={handleRemoveAyah}
                onSavePage={handleSavePage}
            />

            {/* 8. SAYFA SİLME & SIFIRLAMA ONAY MODALLARI */}
            <DeleteBookPageDialog
                pageToDelete={pageToDelete}
                onClose={() => setPageToDelete(null)}
                onConfirmDelete={handleConfirmDeletePage}
                isDeletingPage={isDeletingPage}
                ambianceTheme={ambianceTheme}
            />

            <ResetBookPagesAlertDialog
                open={isResetBooksDialogOpen}
                onOpenChange={setIsResetBooksDialogOpen}
                onConfirmReset={handleConfirmResetPagesToDefault}
                isResetting={isResettingBooks}
                ambianceTheme={ambianceTheme}
            />

            {/* 9. TOPLU GÖRSEL & PDF SAYFA AKTARMA MODALI */}
            <BulkBookPagesDialog
                open={isBulkBookImportOpen}
                onOpenChange={setIsBulkBookImportOpen}
                ambianceTheme={ambianceTheme}
                defaultGrade={selectedBookGrade}
                existingPages={bookPages}
                onSaved={(updatedPages) => setBookPages(updatedPages)}
            />

        </div>
    );
}
