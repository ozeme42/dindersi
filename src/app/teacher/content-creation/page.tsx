'use client';

import React, { useState, useEffect, useMemo, useCallback, useRef } from 'react';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import {
    Users,
    Book,
    Library,
    ListTodo,
    Check,
    PlusCircle,
    FilePenLine,
    Trash2,
    Loader2,
    Layers,
    ArrowLeft,
    Sparkles,
    FolderPlus,
    Eye,
    EyeOff,
    FileText,
    Workflow,
    GraduationCap,
    BookOpen,
    Search,
    ChevronDown,
    Plus,
    Presentation,
    RefreshCw,
    X,
    ExternalLink,
    ChevronRight,
    Play,
    Settings,
    MoreVertical,
    ShieldCheck,
    Clock,
} from 'lucide-react';
import {
    saveCurriculumItem,
    deleteCurriculumItem,
    bulkAddCurriculumItems,
    togglePublishState,
} from './actions';
import {
    ContentHealthBadge,
    CurriculumHealthDialog,
    type HealthTopicEntry,
} from '@/components/content-health-panel';
import { validateLessonSteps, formatLessonMinutes } from '@/lib/lesson-step-validation';
import { Button } from '@/components/ui/button';
import {
    Dialog,
    DialogContent,
    DialogHeader,
    DialogTitle,
    DialogDescription,
    DialogFooter,
} from '@/components/ui/dialog';
import {
    AlertDialog,
    AlertDialogAction,
    AlertDialogCancel,
    AlertDialogContent,
    AlertDialogDescription,
    AlertDialogFooter,
    AlertDialogHeader,
    AlertDialogTitle,
} from '@/components/ui/alert-dialog';
import {
    Accordion,
    AccordionContent,
    AccordionItem,
    AccordionTrigger,
} from '@/components/ui/accordion';
import {
    DropdownMenu,
    DropdownMenuContent,
    DropdownMenuItem,
    DropdownMenuLabel,
    DropdownMenuSeparator,
    DropdownMenuTrigger,
} from '@/components/ui/dropdown-menu';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Textarea } from '@/components/ui/textarea';
import { useToast } from '@/hooks/use-toast';
import { db } from '@/lib/firebase';
import { collection, getDocs, query, orderBy } from 'firebase/firestore';
import type { SchoolClass, Course, Unit, Topic, LessonStep } from '@/lib/types';
import { cn } from '@/lib/utils';
import { invalidateClientCurriculumVersion } from '@/lib/curriculum-fetch';
import { useCurriculumAutoRefresh } from '@/hooks/use-curriculum-auto-refresh';
import { Badge } from '@/components/ui/badge';
import { AiLessonStepGenerationDialog } from '@/components/ai-lesson-step-generation-dialog';
import { LessonPlanDialog } from '@/components/lesson-plan-dialog';
import { TeacherShell } from '@/components/teacher-shell';

type EnrichedTopic = Topic & { questionCount?: number; steps?: any[] };
type EnrichedUnit = Unit & { topics: EnrichedTopic[]; questionCount?: number; hasFlowContent?: boolean };
type EnrichedCourse = Course & { units: EnrichedUnit[] };
type EnrichedClass = SchoolClass & { courses: EnrichedCourse[] };

type DialogState = {
    isOpen: boolean;
    mode: 'add' | 'edit';
    type: 'Sınıf' | 'Ders' | 'Ünite' | 'Konu' | null;
    parentId?: string;
    courseId?: string;
    currentItem?: { id: string; name?: string; title?: string; branches?: string[]; externalLink?: string; sourceText?: string; isPublished?: boolean };
};

type BulkAddDialogState = {
    isOpen: boolean;
    type: 'Sınıf' | 'Ders' | 'Ünite' | 'Konu' | null;
    parentId?: string;
    parentName?: string;
    courseId?: string;
};

type DeleteDialogState = {
    isOpen: boolean;
    type: 'Sınıf' | 'Ders' | 'Ünite' | 'Konu' | null;
    item: { id: string; name: string; path: string };
};

type TopicQuickFilter = 'all' | 'draft' | 'issues' | 'hidden' | 'empty';

const CREATION_STATE_STORAGE_KEY = 'dindersi_content_creation_state_v1';
const QUICK_FILTERS: TopicQuickFilter[] = ['all', 'draft', 'issues', 'hidden', 'empty'];

type StoredCreationState = {
    classId?: string;
    courseId?: string;
    topicFilter?: TopicQuickFilter;
    searchQuery?: string;
    expandedUnitIds?: string[];
};

/** Son kaldığı sınıf/ders/filtre durumunu localStorage'dan güvenli biçimde okur. */
function readStoredCreationState(): StoredCreationState {
    if (typeof window === 'undefined') return {};
    try {
        const raw = window.localStorage.getItem(CREATION_STATE_STORAGE_KEY);
        if (!raw) return {};
        const parsed = JSON.parse(raw);
        if (!parsed || typeof parsed !== 'object') return {};
        return {
            classId: typeof parsed.classId === 'string' ? parsed.classId : undefined,
            courseId: typeof parsed.courseId === 'string' ? parsed.courseId : undefined,
            topicFilter: QUICK_FILTERS.includes(parsed.topicFilter) ? parsed.topicFilter : undefined,
            searchQuery: typeof parsed.searchQuery === 'string' ? parsed.searchQuery : undefined,
            expandedUnitIds: Array.isArray(parsed.expandedUnitIds)
                ? parsed.expandedUnitIds.filter((value: unknown): value is string => typeof value === 'string')
                : undefined,
        };
    } catch {
        return {};
    }
}

function topicPassesQuickFilter(topic: EnrichedTopic, filter: TopicQuickFilter): boolean {
    if (filter === 'all') return true;
    if (filter === 'draft') return Boolean(topic.hasDraft);
    if (filter === 'hidden') return (topic.isPublished ?? true) === false;
    if (filter === 'empty') return (topic.steps || []).length === 0;
    if (filter === 'issues') {
        const steps = topic.steps || [];
        if (steps.length === 0) return false;
        const report = validateLessonSteps(steps as any);
        return report.errorCount > 0 || report.warningCount > 0;
    }
    return true;
}

// Ders Seçici Açık Tema Renkleri
const courseGradients = [
    { active: 'bg-gradient-to-r from-purple-600 to-indigo-600 text-white shadow-sm border-purple-600', idle: 'bg-purple-50/80 text-purple-800 border-purple-200 hover:bg-purple-100/80 hover:border-purple-300' },
    { active: 'bg-gradient-to-r from-teal-600 to-emerald-600 text-white shadow-sm border-teal-600', idle: 'bg-teal-50/80 text-teal-800 border-teal-200 hover:bg-teal-100/80 hover:border-teal-300' },
    { active: 'bg-gradient-to-r from-rose-600 to-pink-600 text-white shadow-sm border-rose-600', idle: 'bg-rose-50/80 text-rose-800 border-rose-200 hover:bg-rose-100/80 hover:border-rose-300' },
    { active: 'bg-gradient-to-r from-amber-500 to-orange-500 text-white shadow-sm border-amber-500', idle: 'bg-amber-50/80 text-amber-800 border-amber-200 hover:bg-amber-100/80 hover:border-amber-300' },
];

function extractLeadingNumbers(title: string): number[] {
    if (!title) return [];
    const clean = title.trim();
    const uniteMatch = clean.match(/^Ünite\s+(\d+)/i);
    if (uniteMatch) return [parseInt(uniteMatch[1], 10)];
    const match = clean.match(/^(\d+(?:[\.\-]\d+)*)/);
    if (match) return match[1].split(/[\.\-]/).filter(Boolean).map(n => parseInt(n, 10));
    return [];
}

function compareTitles(titleA: string = '', titleB: string = ''): number {
    const numsA = extractLeadingNumbers(titleA);
    const numsB = extractLeadingNumbers(titleB);
    if (numsA.length > 0 && numsB.length > 0) {
        for (let i = 0; i < Math.max(numsA.length, numsB.length); i++) {
            const a = numsA[i] ?? 0;
            const b = numsB[i] ?? 0;
            if (a !== b) return a - b;
        }
    } else if (numsA.length > 0) return -1;
    else if (numsB.length > 0) return 1;
    return titleA.localeCompare(titleB, 'tr', { numeric: true, sensitivity: 'base' });
}

// ══ MODÜL SEVİYESİNDE ÖNBELLEK (Sayfalar arası geçişte anında açılma) ══
let cachedCurriculumData: EnrichedClass[] | null = null;

export default function ContentCreationPage() {
    const router = useRouter();
    const { toast } = useToast();

    const [curriculum, setCurriculum] = useState<EnrichedClass[]>(cachedCurriculumData || []);
    const [isLoading, setIsLoading] = useState(!cachedCurriculumData);
    const [isRefreshing, setIsRefreshing] = useState(false);

    // Seçimler
    const [selectedClassId, setSelectedClassId] = useState<string>('');
    const [selectedCourseId, setSelectedCourseId] = useState<string>('');
    const [expandedUnitIds, setExpandedUnitIds] = useState<string[]>([]);
    const [searchQuery, setSearchQuery] = useState<string>('');
    const [topicFilter, setTopicFilter] = useState<TopicQuickFilter>('all');

    // Diyalog Durumları
    const [dialogState, setDialogState] = useState<DialogState>({
        isOpen: false,
        mode: 'add',
        type: null,
    });
    const [deleteDialogState, setDeleteDialogState] = useState<DeleteDialogState | null>(null);
    const [bulkAddDialogState, setBulkAddDialogState] = useState<BulkAddDialogState>({ isOpen: false, type: null });

    const [isSaving, setIsSaving] = useState(false);
    const [newItemName, setNewItemName] = useState('');
    const [branches, setBranches] = useState<string[]>([]);
    const [newBranchName, setNewBranchName] = useState('');
    const [externalLink, setExternalLink] = useState('');
    const [sourceText, setSourceText] = useState('');
    const [bulkText, setBulkText] = useState('');
    const [isAIGenOpen, setIsAIGenOpen] = useState(false);
    const [isHealthOpen, setIsHealthOpen] = useState(false);
    const [healthTopicFocusId, setHealthTopicFocusId] = useState<string | null>(null);
    const [planTopic, setPlanTopic] = useState<{ title: string; unitTitle: string; steps: LessonStep[] } | null>(null);
    const searchInputRef = useRef<HTMLInputElement>(null);

    // "/" kısayolu arama alanına odaklanır, Escape odaktan çıkarır
    useEffect(() => {
        const onKeyDown = (e: KeyboardEvent) => {
            const target = e.target as HTMLElement | null;
            const typing =
                !!target &&
                (target.tagName === 'INPUT' || target.tagName === 'TEXTAREA' || target.isContentEditable);
            if (e.key === '/' && !typing && !e.ctrlKey && !e.metaKey && !e.altKey) {
                if (document.querySelector('[role="dialog"]')) return;
                e.preventDefault();
                searchInputRef.current?.focus();
                searchInputRef.current?.select();
            }
            if (e.key === 'Escape' && document.activeElement === searchInputRef.current) {
                searchInputRef.current?.blur();
            }
        };
        window.addEventListener('keydown', onKeyDown);
        return () => window.removeEventListener('keydown', onKeyDown);
    }, []);

    // Müfredat Verisini Çek
    const fetchCurriculum = async (forceRefresh = false) => {
        if (!forceRefresh && cachedCurriculumData && cachedCurriculumData.length > 0) {
            setCurriculum(cachedCurriculumData);
            setIsLoading(false);
            return;
        }

        if (forceRefresh) {
            setIsRefreshing(true);
        } else if (!cachedCurriculumData) {
            setIsLoading(true);
        }

        try {
            const classesQuery = query(collection(db, 'classes'), orderBy('createdAt', 'asc'));
            const [classesSnapshot, allCoursesSnapshot] = await Promise.all([
                getDocs(classesQuery),
                getDocs(collection(db, 'courses')),
            ]);

            const allCourses = allCoursesSnapshot.docs.map(
                (doc) => ({ id: doc.id, ...doc.data() } as Course)
            );

            // 1. AŞAMA: Sınıfları ve Dersleri anında ekranda göster
            const initialClasses: EnrichedClass[] = classesSnapshot.docs.map(classDoc => {
                const classData = { id: classDoc.id, ...classDoc.data() } as SchoolClass;
                const classCourses = allCourses
                    .filter(course => course.classId === classDoc.id)
                    .map(course => ({ ...course, units: [] } as EnrichedCourse));
                return { ...classData, courses: classCourses };
            });

            const generalCourses = allCourses
                .filter(course => !course.classId)
                .map(course => ({ ...course, units: [] } as EnrichedCourse));

            if (generalCourses.length > 0) {
                initialClasses.unshift({
                    id: 'general',
                    name: 'Genel',
                    courses: generalCourses,
                    createdAt: new Date()
                } as EnrichedClass);
            }

            setCurriculum(initialClasses);
            setIsLoading(false);

            // 2. AŞAMA: Tüm Üniteleri ve Konuları paralel çek
            const enrichCourseUnits = async (course: Course): Promise<EnrichedCourse> => {
                try {
                    const unitsSnapshot = await getDocs(
                        query(collection(db, `courses/${course.id}/units`), orderBy('title'))
                    );
                    const units = await Promise.all(unitsSnapshot.docs.map(async (unitDoc) => {
                        const unitData = { id: unitDoc.id, ...unitDoc.data() } as Unit;
                        try {
                            const topicsSnapshot = await getDocs(
                                query(collection(db, `courses/${course.id}/units/${unitDoc.id}/topics`), orderBy('title'))
                            );
                            const topics = topicsSnapshot.docs.map(tDoc => ({ id: tDoc.id, ...tDoc.data() } as Topic));
                            return {
                                ...unitData,
                                topics,
                                hasFlowContent: (unitData.steps || []).length > 0
                            } as EnrichedUnit;
                        } catch (e) {
                            return { ...unitData, topics: [], hasFlowContent: (unitData.steps || []).length > 0 } as EnrichedUnit;
                        }
                    }));
                    return { ...course, units };
                } catch (e) {
                    return { ...course, units: [] };
                }
            };

            const enrichedClasses: EnrichedClass[] = await Promise.all(initialClasses.map(async (cls) => {
                const coursesWithUnits = await Promise.all(cls.courses.map(enrichCourseUnits));
                return { ...cls, courses: coursesWithUnits };
            }));

            cachedCurriculumData = enrichedClasses;
            setCurriculum(enrichedClasses);
        } catch (error) {
            console.error('Error fetching curriculum: ', error);
            toast({ title: 'Hata', description: 'Müfredat yüklenirken hata oluştu.', variant: 'destructive' });
        } finally {
            setIsLoading(false);
            setIsRefreshing(false);
        }
    };

    useEffect(() => {
        fetchCurriculum();
    }, []);

    // Başka sekmede müfredat/ünite/konu değişince ağacı sessizce yenile.
    useCurriculumAutoRefresh(
        () => fetchCurriculum(true),
        { enabled: !isSaving }
    );

    // Sınıf ve Ders Varsayılan Seçimi (Sayfa açıldığında 5. Sınıf doğrudan seçili gelir)
    // Stüdyodan dönüldüğünde son kaldığı sınıf/ders/filtre durumu geri yüklenir.
    const pendingExpandedRef = useRef<{ courseId: string; unitIds: string[] } | null>(null);

    useEffect(() => {
        if (curriculum.length === 0) return;

        // Seçili sınıf geçerli mi?
        const currentClassExists = curriculum.some(c => c.id === selectedClassId);
        if (!selectedClassId || !currentClassExists) {
            const stored = readStoredCreationState();
            const storedClass = stored.classId ? curriculum.find(c => c.id === stored.classId) : undefined;
            const storedCourse = storedClass && stored.courseId
                ? storedClass.courses?.find(c => c.id === stored.courseId)
                : undefined;

            // Öncelik: kayıtlı sınıf → 5. sınıf → ilk sınıf
            const grade5 = curriculum.find(c => c.name.includes('5'));
            const initialClass = storedClass || grade5 || curriculum[0];
            setSelectedClassId(initialClass.id);

            if (storedCourse) {
                setSelectedCourseId(storedCourse.id);
                if (stored.topicFilter) setTopicFilter(stored.topicFilter);
                if (stored.searchQuery) setSearchQuery(stored.searchQuery);
                if (stored.expandedUnitIds && stored.expandedUnitIds.length > 0) {
                    pendingExpandedRef.current = { courseId: storedCourse.id, unitIds: stored.expandedUnitIds };
                }
            } else if (initialClass.courses && initialClass.courses.length > 0) {
                setSelectedCourseId(initialClass.courses[0].id);
            } else {
                setSelectedCourseId('');
            }
        }
    }, [curriculum, selectedClassId]);

    // Seçili Sınıf Nesnesi
    const selectedClass = useMemo(
        () => curriculum.find(c => c.id === selectedClassId),
        [curriculum, selectedClassId]
    );

    // Seçili Ders Nesnesi
    const selectedCourse = useMemo(
        () => selectedClass?.courses?.find(c => c.id === selectedCourseId) || selectedClass?.courses?.[0],
        [selectedClass, selectedCourseId]
    );

    // Sınıf değişince ilgili sınıfın ilk dersini otomatik seç
    const handleSelectClass = (cls: EnrichedClass) => {
        setSelectedClassId(cls.id);
        if (cls.courses && cls.courses.length > 0) {
            setSelectedCourseId(cls.courses[0].id);
        } else {
            setSelectedCourseId('');
        }
    };

    // Ders değiştikçe veya sayfa açıldığında üniteler varsayılan olarak kapalı gelsin
    useEffect(() => {
        const pending = pendingExpandedRef.current;
        if (pending) {
            if (selectedCourse?.id && pending.courseId === selectedCourse.id) {
                pendingExpandedRef.current = null;
                setExpandedUnitIds(pending.unitIds);
                return;
            }
            if (!selectedCourse?.id) return; // ders henüz seçilmedi
            pendingExpandedRef.current = null;
        }
        setExpandedUnitIds([]);
        setTopicFilter('all');
    }, [selectedCourse?.id]);

    // Seçili sınıf/ders/filtreleri hatırla (stüdyodan dönüşte kaldığın yerden devam)
    useEffect(() => {
        if (isLoading || !selectedCourse) return;
        try {
            window.localStorage.setItem(
                CREATION_STATE_STORAGE_KEY,
                JSON.stringify({
                    classId: selectedClassId,
                    courseId: selectedCourse.id,
                    topicFilter,
                    searchQuery,
                    expandedUnitIds,
                })
            );
        } catch {}
    }, [isLoading, selectedClassId, selectedCourse, topicFilter, searchQuery, expandedUnitIds]);

    // Sıralı ve Arama + Hızlı Filtre Uygulanmış Üniteler & Konular
    const displayedUnits = useMemo(() => {
        if (!selectedCourse?.units) return [];

        const sortedUnits = [...selectedCourse.units].sort((a, b) => compareTitles(a.title, b.title));
        const queryClean = searchQuery.trim().toLowerCase();

        return sortedUnits
            .map(unit => {
                const unitMatchesQuery = Boolean(queryClean) && unit.title.toLowerCase().includes(queryClean);
                const allTopics = unit.topics || [];
                const matchedTopics = allTopics
                    .filter(topic => {
                        if (!topicPassesQuickFilter(topic, topicFilter)) return false;
                        if (!queryClean) return true;
                        return unitMatchesQuery || topic.title.toLowerCase().includes(queryClean);
                    })
                    .sort((a, b) => compareTitles(a.title, b.title));

                if (matchedTopics.length > 0) {
                    return { ...unit, topics: matchedTopics };
                }

                // Hiç filtre yokken boş üniteler de görünmeye devam etsin
                if (!queryClean && topicFilter === 'all') {
                    return { ...unit, topics: [] };
                }

                // Ünite başlığı eşleştiyse ve konu filtresi yoksa üniteyi boş/olduğu gibi göster
                if (unitMatchesQuery && topicFilter === 'all') {
                    return {
                        ...unit,
                        topics: [...allTopics].sort((a, b) => compareTitles(a.title, b.title))
                    };
                }

                return null;
            })
            .filter(Boolean) as EnrichedUnit[];
    }, [selectedCourse, searchQuery, topicFilter]);

    // Arama veya hızlı filtre aktifken eşleşen üniteleri otomatik aç
    useEffect(() => {
        if (!searchQuery.trim() && topicFilter === 'all') return;
        setExpandedUnitIds(displayedUnits.map(unit => unit.id));
    }, [searchQuery, topicFilter, displayedUnits]);

    const topicFilterCounts = useMemo(() => {
        const counts = { all: 0, draft: 0, issues: 0, hidden: 0, empty: 0 };
        for (const unit of selectedCourse?.units || []) {
            for (const topic of unit.topics || []) {
                counts.all += 1;
                if (topic.hasDraft) counts.draft += 1;
                if ((topic.isPublished ?? true) === false) counts.hidden += 1;
                const steps = topic.steps || [];
                if (steps.length === 0) counts.empty += 1;
                if (steps.length > 0) {
                    const report = validateLessonSteps(steps as any);
                    if (report.errorCount > 0 || report.warningCount > 0) counts.issues += 1;
                }
            }
        }
        return counts;
    }, [selectedCourse]);

    const allUnitsExpanded = Boolean(selectedCourse?.units?.length) &&
        selectedCourse!.units.every(unit => expandedUnitIds.includes(unit.id));

    // Tümünü Aç / Kapat Toggle
    // Seçili dersteki tüm konuların içerik sağlığı taraması
    const healthTopics = useMemo<HealthTopicEntry[]>(() => {
        if (!selectedCourse?.units) return [];
        const entries: HealthTopicEntry[] = [];
        for (const unit of selectedCourse.units) {
            for (const topic of (unit.topics || [])) {
                entries.push({
                    id: `${unit.id}:${topic.id}`,
                    title: topic.title,
                    unitTitle: unit.title,
                    courseTitle: selectedCourse.title,
                    steps: (topic.steps || []) as HealthTopicEntry['steps'],
                    editHref: `/teacher/content-creation/edit?courseId=${selectedCourse.id}&unitId=${unit.id}&topicId=${topic.id}`,
                });
            }
        }
        return entries;
    }, [selectedCourse]);

    const healthOverview = useMemo(() => {
        let errors = 0;
        let warnings = 0;
        let riskyTopics = 0;
        for (const topic of healthTopics) {
            const report = validateLessonSteps(topic.steps);
            errors += report.errorCount;
            warnings += report.warningCount;
            if (report.errorCount > 0 || report.warningCount > 0) riskyTopics += 1;
        }
        return { errors, warnings, riskyTopics, total: healthTopics.length };
    }, [healthTopics]);

    const handleToggleExpandAll = () => {
        if (!selectedCourse?.units) return;
        if (allUnitsExpanded) {
            setExpandedUnitIds([]);
        } else {
            setExpandedUnitIds(selectedCourse.units.map(u => u.id));
        }
    };

    // Dialog Açma
    const openDialog = (
        mode: 'add' | 'edit',
        type: DialogState['type'],
        currentItem?: { id: string; name?: string; title?: string; branches?: string[]; externalLink?: string; sourceText?: string; isPublished?: boolean },
        parentId?: string,
        courseId?: string
    ) => {
        setDialogState({ isOpen: true, mode, type, parentId, courseId, currentItem });
        setNewItemName(mode === 'edit' && currentItem ? (currentItem.name || currentItem.title || '') : '');
        setBranches(
            type === 'Sınıf' && mode === 'edit' && currentItem
                ? currentItem.branches || []
                : []
        );
        setExternalLink(
            type === 'Konu' && mode === 'edit' && currentItem ? currentItem.externalLink || '' : ''
        );
        setSourceText(
            type === 'Konu' && mode === 'edit' && currentItem ? currentItem.sourceText || '' : ''
        );
    };

    const openDeleteDialog = (
        type: DeleteDialogState['type'],
        item: DeleteDialogState['item']
    ) => {
        setDeleteDialogState({ isOpen: true, type, item });
    };

    const openBulkAddDialog = (
        type: BulkAddDialogState['type'],
        parentId?: string,
        parentName?: string,
        courseId?: string
    ) => {
        setBulkAddDialogState({ isOpen: true, type, parentId, parentName, courseId });
        setBulkText('');
    };

    // Kayıt İşlemi
    const handleSave = async () => {
        if (!dialogState.type) return;
        setIsSaving(true);
        const { type, mode, currentItem, parentId, courseId } = dialogState;

        const result = await saveCurriculumItem(type, mode, {
            name: newItemName,
            id: currentItem?.id,
            parentId: parentId,
            courseId: courseId || selectedCourse?.id,
            branches: branches,
            externalLink: externalLink,
            sourceText: sourceText,
        });

        if (result.success) {
            invalidateClientCurriculumVersion();
            toast({ title: 'Başarılı', description: `${type} kaydedildi.` });
            cachedCurriculumData = null;
            await fetchCurriculum(true);
            setDialogState({ isOpen: false, mode: 'add', type: null });
        } else {
            toast({ title: 'Hata', description: result.error, variant: "destructive" });
        }
        setIsSaving(false);
    };

    // Silme İşlemi
    const handleDelete = async () => {
        if (!deleteDialogState) return;
        setIsSaving(true);
        const result = await deleteCurriculumItem(deleteDialogState.item.path);
        if (result.success) {
            invalidateClientCurriculumVersion();
            toast({
                title: 'Başarılı',
                description: `${deleteDialogState.type} silindi.`,
            });
            cachedCurriculumData = null;
            await fetchCurriculum(true);
            setDeleteDialogState(null);
        } else {
            toast({ title: 'Hata', description: result.error, variant: "destructive" });
        }
        setIsSaving(false);
    };

    // Yayınlama Durumu Değiştirme
    const handleTogglePublish = async (path: string, currentState: boolean) => {
        setIsSaving(true);
        const result = await togglePublishState(path, currentState);
        if (result.success) {
            invalidateClientCurriculumVersion();
            toast({ title: 'Başarılı', description: currentState ? 'Öğe gizlendi.' : 'Öğe yayınlandı.' });
            cachedCurriculumData = null;
            await fetchCurriculum(true);
        } else {
            toast({ title: "Hata", description: result.error, variant: "destructive" });
        }
        setIsSaving(false);
    };

    // Toplu Ekleme
    const handleBulkSave = async () => {
        if (!bulkAddDialogState.type) return;
        setIsSaving(true);
        const names = bulkText.split('\n').map(n => n.trim()).filter(Boolean);
        const { type, parentId, courseId } = bulkAddDialogState;
        const result = await bulkAddCurriculumItems(
            type,
            names,
            parentId,
            type === 'Konu' ? (courseId || selectedCourse?.id) : undefined
        );
        if (result.success) {
            invalidateClientCurriculumVersion();
            toast({ title: "Başarılı", description: `${result.count} öğe eklendi.` });
            cachedCurriculumData = null;
            await fetchCurriculum(true);
            setBulkAddDialogState({ isOpen: false, type: null });
        } else {
            toast({ title: "Hata", description: result.error, variant: "destructive" });
        }
        setIsSaving(false);
    };

    return (
        <TeacherShell
            title="İçerik & Müfredat Yönetimi"
            subtitle="Sınıf, ders, ünite ve konu sunumlarını tek ekrandan düzenleyin ve yayınlayın."
            badge="Stüdyo"
            icon={<Layers className="h-5 w-5 text-white" />}
            rightActions={
                <div className="flex items-center gap-2 flex-wrap w-full sm:w-auto">
                    <Button
                        size="sm"
                        variant="outline"
                        onClick={() => fetchCurriculum(true)}
                        disabled={isRefreshing}
                        className="border-2 border-slate-200 border-b-[3px] text-slate-700 hover:text-slate-900 bg-white hover:bg-slate-50 rounded-xl text-xs font-bold cursor-pointer"
                    >
                        <RefreshCw className={cn("h-3.5 w-3.5 mr-1.5", isRefreshing && "animate-spin text-indigo-600")} />
                        Yenile
                    </Button>

                    <Button
                        size="sm"
                        variant="outline"
                        onClick={() => openDialog('add', 'Sınıf')}
                        className="border-2 border-slate-200 border-b-[3px] text-slate-700 hover:text-slate-900 bg-white hover:bg-slate-50 rounded-xl text-xs font-bold cursor-pointer"
                    >
                        <Plus className="h-3.5 w-3.5 mr-1 text-indigo-600" />
                        Yeni Sınıf
                    </Button>

                    {selectedClassId && (
                        <Button
                            size="sm"
                            variant="outline"
                            onClick={() => openDialog('add', 'Ders', undefined, selectedClassId)}
                            className="border-2 border-slate-200 border-b-[3px] text-slate-700 hover:text-slate-900 bg-white hover:bg-slate-50 rounded-xl text-xs font-bold cursor-pointer"
                        >
                            <Plus className="h-3.5 w-3.5 mr-1 text-purple-600" />
                            Yeni Ders
                        </Button>
                    )}

                    {selectedCourse && (
                        <Button
                            size="sm"
                            onClick={() => openDialog('add', 'Ünite', undefined, selectedCourse.id)}
                            className="bg-purple-600 hover:bg-purple-500 border-b-[3px] border-purple-800 text-white font-bold px-4 rounded-xl text-xs shadow-sm cursor-pointer"
                        >
                            <PlusCircle className="h-4 w-4 mr-1.5" />
                            Yeni Ünite Ekle
                        </Button>
                    )}
                </div>
            }
        >
            <div className="space-y-6">
                {/* ══ SEÇİM KOKPİTİ: SINIF VE DERS SEÇİCİ ══ */}
                <div className="rounded-2xl border-2 border-slate-200 border-b-[4px] bg-white p-4 shadow-sm space-y-3.5">
                    {/* 1. SATIR: SINIF SEÇİMİ */}
                    <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                        <div className="flex items-center gap-2 flex-wrap">
                            <span className="text-xs font-black tracking-wider uppercase text-slate-500 px-1 flex items-center gap-1.5">
                                <GraduationCap className="w-4 h-4 text-indigo-600" /> Sınıf:
                            </span>
                            <div className="flex items-center gap-1.5 flex-wrap bg-slate-100/90 p-1.5 rounded-xl border border-slate-200">
                                {curriculum.map((schoolClass) => {
                                    const isSelected = schoolClass.id === selectedClassId;

                                    return (
                                        <div key={schoolClass.id} className="relative group/pill flex items-center">
                                            <button
                                                type="button"
                                                onClick={() => handleSelectClass(schoolClass)}
                                                className={cn(
                                                    "h-9 px-4 rounded-lg text-xs font-black transition-all flex items-center gap-1.5 border cursor-pointer",
                                                    isSelected ? "bg-indigo-600 text-white border-indigo-600 shadow-sm" : "bg-white text-slate-700 border-slate-200 hover:bg-slate-50"
                                                )}
                                            >
                                                <span>{schoolClass.name}</span>
                                                {isSelected && <Check className="w-3.5 h-3.5 ml-0.5" />}
                                            </button>

                                            {/* Sınıf düzenleme menüsü */}
                                            {isSelected && schoolClass.id !== 'general' && (
                                                <div className="ml-1 opacity-80 hover:opacity-100 transition-opacity">
                                                    <DropdownMenu>
                                                        <DropdownMenuTrigger asChild>
                                                            <button type="button" className="p-1.5 rounded-lg hover:bg-white text-slate-600 hover:text-slate-900">
                                                                <MoreVertical className="h-3.5 w-3.5" />
                                                            </button>
                                                        </DropdownMenuTrigger>
                                                        <DropdownMenuContent className="bg-white border-slate-200 text-slate-900 shadow-lg">
                                                            <DropdownMenuItem onClick={() => openDialog('edit', 'Sınıf', schoolClass)} className="cursor-pointer focus:bg-slate-100">
                                                                <FilePenLine className="h-3.5 w-3.5 mr-2 text-indigo-600" /> Sınıfı Düzenle
                                                            </DropdownMenuItem>
                                                            <DropdownMenuItem
                                                                onClick={() => openDeleteDialog('Sınıf', { id: schoolClass.id, name: schoolClass.name, path: `classes/${schoolClass.id}` })}
                                                                className="text-rose-600 focus:text-rose-700 focus:bg-rose-50 cursor-pointer"
                                                            >
                                                                <Trash2 className="h-3.5 w-3.5 mr-2" /> Sınıfı Sil
                                                            </DropdownMenuItem>
                                                        </DropdownMenuContent>
                                                    </DropdownMenu>
                                                </div>
                                            )}
                                        </div>
                                    );
                                })}
                            </div>
                        </div>

                        {/* Toplu Ekleme Butonu */}
                        {selectedCourse && (
                            <div className="flex items-center gap-2 flex-wrap">
                                <Button
                                    size="sm"
                                    variant="outline"
                                    onClick={() => openBulkAddDialog('Ünite', selectedCourse.id, selectedCourse.title, selectedCourse.id)}
                                    className="border-indigo-200 text-indigo-700 hover:bg-indigo-50 hover:border-indigo-300 bg-white text-xs font-bold h-9 px-3 rounded-xl"
                                >
                                    <Layers className="h-3.5 w-3.5 mr-1.5 text-indigo-600" />
                                    Toplu Ünite Ekle
                                </Button>
                                <Button
                                    size="sm"
                                    variant="outline"
                                    onClick={() => {
                                        const activeUnitId = expandedUnitIds.find(id => selectedCourse.units?.some(u => u.id === id)) || selectedCourse.units?.[0]?.id;
                                        const activeUnit = selectedCourse.units?.find(u => u.id === activeUnitId) || selectedCourse.units?.[0];
                                        openBulkAddDialog('Konu', activeUnit?.id, activeUnit?.title, selectedCourse.id);
                                    }}
                                    disabled={!selectedCourse.units || selectedCourse.units.length === 0}
                                    className="border-teal-200 text-teal-700 hover:bg-teal-50 hover:border-teal-300 bg-white text-xs font-bold h-9 px-3 rounded-xl disabled:opacity-40"
                                >
                                    <ListTodo className="h-3.5 w-3.5 mr-1.5 text-teal-600" />
                                    Toplu Konu Ekle
                                </Button>
                            </div>
                        )}
                    </div>

                    {/* 2. SATIR: DERS SEÇİMİ (SEÇİLİ SINIFIN DERSLERİ) */}
                    {selectedClass && selectedClass.courses && selectedClass.courses.length > 0 && (
                        <div className="flex flex-col sm:flex-row sm:items-center gap-2 pt-3 border-t border-slate-100">
                            <span className="text-xs font-black tracking-wider uppercase text-slate-500 px-1 flex-shrink-0 flex items-center gap-1.5">
                                <Book className="w-4 h-4 text-purple-600" /> Ders:
                            </span>
                            <div className="flex flex-wrap items-center gap-2 py-0.5 flex-1">
                                {selectedClass.courses.map((course, idx) => {
                                    const isSelected = course.id === selectedCourseId;
                                    const theme = courseGradients[idx % courseGradients.length];

                                    return (
                                        <div key={course.id} className="flex items-center flex-shrink-0">
                                            <button
                                                type="button"
                                                onClick={() => setSelectedCourseId(course.id)}
                                                className={cn(
                                                    "h-8 px-3.5 rounded-lg text-xs font-bold whitespace-nowrap transition-all border flex items-center gap-1.5 cursor-pointer",
                                                    isSelected ? theme.active : theme.idle
                                                )}
                                            >
                                                <span>{course.title}</span>
                                                {isSelected && <Check className="w-3 h-3" />}
                                            </button>

                                            {isSelected && (
                                                <DropdownMenu>
                                                    <DropdownMenuTrigger asChild>
                                                        <button type="button" className="ml-1 p-1 rounded-md hover:bg-slate-100 text-slate-500 hover:text-slate-900">
                                                            <MoreVertical className="h-3.5 w-3.5" />
                                                        </button>
                                                    </DropdownMenuTrigger>
                                                    <DropdownMenuContent className="bg-white border-slate-200 text-slate-900 shadow-lg">
                                                        <DropdownMenuItem onClick={() => openDialog('edit', 'Ders', course, selectedClass.id)} className="cursor-pointer focus:bg-slate-100">
                                                            <FilePenLine className="h-3.5 w-3.5 mr-2 text-indigo-600" /> Dersi Düzenle
                                                        </DropdownMenuItem>
                                                        <DropdownMenuItem
                                                            onClick={() => openDeleteDialog('Ders', { id: course.id, name: course.title, path: `courses/${course.id}` })}
                                                            className="text-rose-600 focus:text-rose-700 focus:bg-rose-50 cursor-pointer"
                                                        >
                                                            <Trash2 className="h-3.5 w-3.5 mr-2" /> Dersi Sil
                                                        </DropdownMenuItem>
                                                    </DropdownMenuContent>
                                                </DropdownMenu>
                                            )}
                                        </div>
                                    );
                                })}

                                <button
                                    type="button"
                                    onClick={() => openDialog('add', 'Ders', undefined, selectedClass.id)}
                                    className="h-8 px-3 rounded-lg text-xs font-bold border border-dashed border-slate-300 text-slate-600 hover:text-indigo-700 hover:border-indigo-300 hover:bg-indigo-50/50 transition-colors flex items-center gap-1 flex-shrink-0 cursor-pointer"
                                >
                                    <Plus className="w-3 h-3" /> Ders Ekle
                                </button>
                            </div>
                        </div>
                    )}
                </div>

                {/* ══ MÜFREDAT AKORDİYON ALANI: ÜNİTELER VE DOĞRUDAN KONULAR ══ */}
                <div className="space-y-4">
                    {/* Arama & Hızlı Araç Çubuğu */}
                    <div className="p-3.5 rounded-2xl bg-white border-2 border-slate-200 shadow-sm flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                        <div className="flex flex-col sm:flex-row sm:items-center gap-2 flex-1 max-w-2xl">
                            <div className="relative flex-1 max-w-md">
                                <Search className="absolute left-3.5 top-1/2 -translate-y-1/2 h-4 w-4 text-slate-400" />
                                <Input
                                    ref={searchInputRef}
                                    value={searchQuery}
                                    onChange={(e) => setSearchQuery(e.target.value)}
                                    placeholder="Ünite veya konu adı ile filtrele..."
                                    aria-label="Ünite veya konu ara"
                                    className="pl-10 pr-10 h-10 bg-slate-50 border-slate-200 text-xs text-slate-900 rounded-xl placeholder:text-slate-400 focus:bg-white focus:border-purple-400"
                                />
                                {searchQuery ? (
                                    <button
                                        type="button"
                                        onClick={() => setSearchQuery('')}
                                        aria-label="Aramayı temizle"
                                        title="Aramayı temizle"
                                        className="absolute right-2.5 top-1/2 -translate-y-1/2 cursor-pointer rounded-lg p-1 text-slate-400 transition-colors hover:bg-slate-100 hover:text-slate-700 active:scale-90"
                                    >
                                        <X className="h-4 w-4" />
                                    </button>
                                ) : (
                                    <kbd className="pointer-events-none absolute right-3 top-1/2 hidden -translate-y-1/2 rounded-md border border-slate-200 bg-white px-1.5 py-0.5 text-[10px] font-bold text-slate-400 sm:block">
                                        /
                                    </kbd>
                                )}
                            </div>

                            {/* Hızlı Konu Filtreleri */}
                            <div className="flex items-center gap-1 flex-wrap">
                                {([
                                    { key: 'all' as const, label: 'Tümü', count: topicFilterCounts.all },
                                    { key: 'draft' as const, label: 'Taslaklı', count: topicFilterCounts.draft },
                                    { key: 'issues' as const, label: 'Sorunlu', count: topicFilterCounts.issues },
                                    { key: 'hidden' as const, label: 'Gizli', count: topicFilterCounts.hidden },
                                    { key: 'empty' as const, label: 'İçeriksiz', count: topicFilterCounts.empty },
                                ]).map(option => {
                                    const active = topicFilter === option.key;
                                    const activeTone = option.key === 'draft'
                                        ? 'bg-amber-500 border-amber-500 text-white shadow-xs'
                                        : option.key === 'issues'
                                            ? 'bg-rose-600 border-rose-600 text-white shadow-xs'
                                            : option.key === 'hidden'
                                                ? 'bg-slate-700 border-slate-700 text-white shadow-xs'
                                                : option.key === 'empty'
                                                    ? 'bg-sky-600 border-sky-600 text-white shadow-xs'
                                                    : 'bg-indigo-600 border-indigo-600 text-white shadow-xs';
                                    return (
                                        <button
                                            key={option.key}
                                            type="button"
                                            onClick={() => setTopicFilter(option.key)}
                                            className={cn(
                                                'inline-flex h-8 cursor-pointer items-center gap-1 rounded-xl border px-2.5 text-[11px] font-black transition-all active:scale-95',
                                                active
                                                    ? activeTone
                                                    : 'border-slate-200 bg-white text-slate-600 hover:border-slate-300 hover:bg-slate-50'
                                            )}
                                        >
                                            {option.label}
                                            <span className={cn(
                                                'rounded-md px-1 text-[10px] tabular-nums',
                                                active ? 'bg-white/20 text-white' : 'bg-slate-100 text-slate-500'
                                            )}>
                                                {option.count}
                                            </span>
                                        </button>
                                    );
                                })}
                            </div>
                        </div>

                        <div className="flex items-center gap-2 flex-wrap">
                            {selectedCourse?.units && selectedCourse.units.length > 0 && (
                                <Button
                                    size="sm"
                                    variant="outline"
                                    onClick={handleToggleExpandAll}
                                    className="text-xs font-bold text-slate-700 hover:text-slate-900 bg-white border-slate-200 hover:bg-slate-50 h-9 px-3 rounded-xl"
                                >
                                    <Layers className="w-3.5 h-3.5 mr-1.5 text-purple-600" />
                                    {allUnitsExpanded ? 'Tümünü Kapat' : 'Tümünü Aç'}
                                </Button>
                            )}
                            
                            <span className="text-xs font-bold text-slate-700 bg-slate-100 px-3 py-2 rounded-xl border border-slate-200">
                                Toplam {selectedCourse?.units?.length || 0} Ünite • {selectedCourse?.units?.reduce((acc, u) => acc + (u.topics?.length || 0), 0) || 0} Konu
                                {topicFilterCounts.draft > 0 && (
                                    <span className="ml-1.5 text-amber-700"> • {topicFilterCounts.draft} taslak</span>
                                )}
                            </span>

                            {healthTopics.length > 0 && (
                                <Button
                                    size="sm"
                                    variant="outline"
                                    onClick={() => {
                                        setHealthTopicFocusId(null);
                                        setIsHealthOpen(true);
                                    }}
                                    className={cn(
                                        "text-xs font-black h-9 px-3 rounded-xl bg-white shadow-xs cursor-pointer",
                                        healthOverview.errors > 0
                                            ? "border-rose-200 text-rose-700 hover:bg-rose-50 hover:border-rose-300"
                                            : healthOverview.warnings > 0
                                                ? "border-amber-200 text-amber-700 hover:bg-amber-50 hover:border-amber-300"
                                                : "border-emerald-200 text-emerald-700 hover:bg-emerald-50 hover:border-emerald-300"
                                    )}
                                    title="Seçili dersteki tüm konuların içerik sağlığını tara"
                                >
                                    <ShieldCheck className="w-3.5 h-3.5 mr-1.5" />
                                    İçerik Sağlığı
                                    <span className={cn(
                                        "ml-1.5 rounded-md px-1.5 py-0.5 text-[10px] font-black",
                                        healthOverview.errors > 0
                                            ? "bg-rose-100 text-rose-700"
                                            : healthOverview.warnings > 0
                                                ? "bg-amber-100 text-amber-700"
                                                : "bg-emerald-100 text-emerald-700"
                                    )}>
                                        {healthOverview.errors > 0
                                            ? `${healthOverview.errors} hata`
                                            : healthOverview.warnings > 0
                                                ? `${healthOverview.warnings} uyarı`
                                                : "Temiz"}
                                    </span>
                                </Button>
                            )}
                        </div>
                    </div>

                    {/* Yükleme Durumu */}
                    {isLoading ? (
                        <div className="flex flex-col items-center justify-center py-24 rounded-3xl border-2 border-slate-200 bg-white shadow-sm">
                            <Loader2 className="h-10 w-10 animate-spin text-purple-600 mb-3" />
                            <p className="text-sm text-slate-600 font-semibold">Müfredat ve ders akışları yükleniyor...</p>
                        </div>
                    ) : !selectedCourse ? (
                        /* Ders Bulunamadı Durumu */
                        <div className="text-center py-20 border-2 border-dashed border-slate-300 rounded-3xl bg-white p-6">
                            <FolderPlus className="h-14 w-14 mx-auto mb-3 text-slate-300" />
                            <p className="text-lg font-bold text-slate-900 mb-1">Bu sınıfta henüz ders bulunmuyor.</p>
                            <p className="text-xs text-slate-500 mb-5">Ders ekleyerek müfredatı oluşturmaya başlayın.</p>
                            {selectedClassId && (
                                <Button
                                    onClick={() => openDialog('add', 'Ders', undefined, selectedClassId)}
                                    className="bg-purple-600 hover:bg-purple-700 text-white font-bold text-xs rounded-xl"
                                >
                                    <Plus className="h-4 w-4 mr-1" /> İlk Dersi Ekle
                                </Button>
                            )}
                        </div>
                    ) : displayedUnits.length === 0 ? (
                        /* Ünite Bulunamadı Durumu */
                        <div className="text-center py-20 border-2 border-dashed border-slate-300 rounded-3xl bg-white p-6">
                            <Library className="h-14 w-14 mx-auto mb-3 text-slate-300" />
                            <p className="text-lg font-bold text-slate-900 mb-1">
                                {searchQuery.trim() || topicFilter !== 'all'
                                    ? 'Seçili arama veya filtreyle eşleşen konu bulunamadı.'
                                    : 'Bu derste henüz ünite bulunmuyor.'}
                            </p>
                            <p className="text-xs text-slate-500 mb-5">
                                {searchQuery.trim() || topicFilter !== 'all'
                                    ? 'Farklı bir arama yapabilir veya filtreleri temizleyebilirsin.'
                                    : 'Yeni ünite ekleyerek ders akışlarını yapılandırabilirsiniz.'}
                            </p>
                            {searchQuery.trim() || topicFilter !== 'all' ? (
                                <Button
                                    onClick={() => { setSearchQuery(''); setTopicFilter('all'); }}
                                    className="bg-indigo-600 hover:bg-indigo-700 text-white font-bold text-xs rounded-xl cursor-pointer"
                                >
                                    <X className="h-4 w-4 mr-1" /> Filtreleri Temizle
                                </Button>
                            ) : (
                                <Button
                                    onClick={() => openDialog('add', 'Ünite', undefined, selectedCourse.id)}
                                    className="bg-purple-600 hover:bg-purple-700 text-white font-bold text-xs rounded-xl cursor-pointer"
                                >
                                    <Plus className="h-4 w-4 mr-1" /> Yeni Ünite Ekle
                                </Button>
                            )}
                        </div>
                    ) : (
                        /* Üniteler ve Konular Akordiyonu */
                        <Accordion
                            type="multiple"
                            value={expandedUnitIds}
                            onValueChange={setExpandedUnitIds}
                            className="space-y-4"
                        >
                            {displayedUnits.map((unit, unitIdx) => {
                                const unitPath = `courses/${selectedCourse.id}/units/${unit.id}`;
                                const isUnitPublished = unit.isPublished ?? true;
                                const unitTopics = unit.topics || [];
                                const unitDraftCount = unitTopics.filter(topic => topic.hasDraft).length;
                                const unitIssueCount = unitTopics.reduce((count, topic) => {
                                    const steps = topic.steps || [];
                                    if (steps.length === 0) return count;
                                    const report = validateLessonSteps(steps as any);
                                    return report.errorCount > 0 || report.warningCount > 0 ? count + 1 : count;
                                }, 0);

                                return (
                                    <AccordionItem
                                        key={unit.id}
                                        value={unit.id}
                                        className={cn(
                                            "rounded-2xl border-2 border-b-[4px] bg-white overflow-hidden shadow-sm transition-all duration-300",
                                            isUnitPublished ? "border-slate-200" : "border-amber-300 bg-amber-50/40"
                                        )}
                                    >
                                        {/* ── ÜNİTE BAŞLIK ÇUBUĞU ── */}
                                        <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-2.5 px-4 sm:px-5 py-3.5 bg-slate-50/90 border-b border-slate-100">
                                            {/* Sol: Akordiyon Açma Tetikleyicisi & Ünite Adı */}
                                            <AccordionTrigger className="flex-1 py-1 hover:no-underline text-left text-slate-600 hover:text-slate-900 cursor-pointer [&[data-state=open]>svg]:rotate-180">
                                                <div className="flex items-center gap-3 w-full pr-3">
                                                    <div className="p-2 rounded-xl bg-purple-50 border border-purple-200 text-purple-600 flex-shrink-0">
                                                        <BookOpen className="h-4 w-4" />
                                                    </div>
                                                    <div className="flex-1 min-w-0">
                                                        <div className="flex items-center gap-2 flex-wrap">
                                                            <span className="text-base sm:text-lg font-black text-slate-900 truncate">
                                                                {unit.title}
                                                            </span>
                                                            <Badge variant="outline" className="bg-purple-50 text-purple-700 border-purple-200 text-[10px] px-2 py-0">
                                                                {unit.topics?.length || 0} Konu
                                                            </Badge>
                                                            {unit.hasFlowContent && (
                                                                <Badge variant="outline" className="bg-amber-50 text-amber-700 border-amber-200 text-[10px] px-2 py-0">
                                                                    Ünite Akışı
                                                                </Badge>
                                                            )}
                                                            {unitDraftCount > 0 && (
                                                                <Badge
                                                                    variant="outline"
                                                                    className="bg-amber-50 text-amber-700 border-amber-200 text-[10px] px-2 py-0"
                                                                    title={`${unitDraftCount} konuda yayınlanmamış taslak var`}
                                                                >
                                                                    {unitDraftCount} Taslak
                                                                </Badge>
                                                            )}
                                                            {unitIssueCount > 0 && (
                                                                <Badge
                                                                    variant="outline"
                                                                    className="bg-rose-50 text-rose-700 border-rose-200 text-[10px] px-2 py-0"
                                                                    title={`${unitIssueCount} konuda içerik sağlığı sorunu var`}
                                                                >
                                                                    {unitIssueCount} Sorun
                                                                </Badge>
                                                            )}
                                                            {!isUnitPublished && (
                                                                <Badge variant="outline" className="bg-rose-50 text-rose-700 border-rose-200 text-[10px] px-2 py-0">
                                                                    Gizli
                                                                </Badge>
                                                            )}
                                                        </div>
                                                    </div>
                                                </div>
                                            </AccordionTrigger>

                                            {/* Sağ: Ünite İşlem Butonları */}
                                            <div
                                                className="flex items-center gap-1.5 flex-wrap flex-shrink-0 self-end lg:self-center"
                                                onClick={(e) => e.stopPropagation()}
                                            >
                                                <Button
                                                    size="sm"
                                                    onClick={() => openDialog('add', 'Konu', undefined, unit.id, selectedCourse.id)}
                                                    className="bg-indigo-600 hover:bg-indigo-500 text-white font-bold text-xs h-8 px-3 rounded-xl shadow-sm cursor-pointer"
                                                >
                                                    <Plus className="h-3.5 w-3.5 mr-1" /> Konu Ekle
                                                </Button>

                                                <Button
                                                    size="sm"
                                                    variant="outline"
                                                    onClick={() => openBulkAddDialog('Konu', unit.id, unit.title, selectedCourse.id)}
                                                    className="border-teal-200 text-teal-700 hover:bg-teal-50 bg-white text-xs font-bold h-8 px-2.5 rounded-xl cursor-pointer"
                                                    title="Bu üniteye toplu konu ekle"
                                                >
                                                    <ListTodo className="h-3.5 w-3.5 mr-1 text-teal-600" /> Toplu Konu
                                                </Button>

                                                <Button
                                                    size="sm"
                                                    variant="outline"
                                                    onClick={() => router.push(`/teacher/content-creation/edit-unit/${unit.id}?courseId=${selectedCourse.id}`)}
                                                    className="border-purple-200 text-purple-700 hover:bg-purple-50 bg-white text-xs font-bold h-8 px-3 rounded-xl cursor-pointer"
                                                    title="Ünite Akışı ve Özetini Düzenle"
                                                >
                                                    <Workflow className="h-3.5 w-3.5 mr-1 text-purple-600" /> Ünite Akışı
                                                </Button>

                                                {unit.htmlContent && (
                                                    <Button
                                                        size="icon"
                                                        variant="ghost"
                                                        asChild
                                                        className="h-8 w-8 text-rose-600 hover:bg-rose-50 rounded-xl"
                                                        title="Ünite Özeti"
                                                    >
                                                        <Link href={`/teacher/smartboard/ozetler/goruntule/${selectedCourse.id}/${unit.id}`} target="_blank">
                                                            <FileText className="h-3.5 w-3.5 text-rose-600" />
                                                        </Link>
                                                    </Button>
                                                )}

                                                <Button
                                                    size="icon"
                                                    variant="ghost"
                                                    onClick={() => handleTogglePublish(unitPath, isUnitPublished)}
                                                    className="h-8 w-8 text-slate-500 hover:text-slate-900 hover:bg-slate-100 rounded-xl cursor-pointer"
                                                    title={isUnitPublished ? "Üniteyi Gizle" : "Üniteyi Yayınla"}
                                                >
                                                    {isUnitPublished ? <Eye className="h-3.5 w-3.5" /> : <EyeOff className="h-3.5 w-3.5 text-amber-600" />}
                                                </Button>

                                                <Button
                                                    size="icon"
                                                    variant="ghost"
                                                    onClick={() => openDialog('edit', 'Ünite', unit, selectedCourse.id)}
                                                    className="h-8 w-8 text-slate-500 hover:text-slate-900 hover:bg-slate-100 rounded-xl cursor-pointer"
                                                    title="Üniteyi Düzenle"
                                                >
                                                    <FilePenLine className="h-3.5 w-3.5" />
                                                </Button>

                                                <Button
                                                    size="icon"
                                                    variant="ghost"
                                                    onClick={() => openDeleteDialog('Ünite', { id: unit.id, name: unit.title, path: unitPath })}
                                                    className="h-8 w-8 text-rose-500 hover:text-rose-700 hover:bg-rose-50 rounded-xl cursor-pointer"
                                                    title="Üniteyi Sil"
                                                >
                                                    <Trash2 className="h-3.5 w-3.5" />
                                                </Button>
                                            </div>
                                        </div>

                                        {/* ── ÜNİTE İÇERİĞİ: KONU KARTLARI IZGARASI ── */}
                                        <AccordionContent className="p-4 sm:p-5 bg-slate-50/50 border-t border-slate-100">
                                            {unit.topics && unit.topics.length > 0 ? (
                                                <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4 gap-3.5">
                                                    {unit.topics.map((topic, topicIdx) => {
                                                        const topicPath = `courses/${selectedCourse.id}/units/${unit.id}/topics/${topic.id}`;
                                                        const isTopicPublished = topic.isPublished ?? true;
                                                        const stepCount = (topic.steps || []).length;
                                                        const editUrl = `/teacher/content-creation/edit?courseId=${selectedCourse.id}&unitId=${unit.id}&topicId=${topic.id}`;
                                                        const presentationUrl = `/teacher/presentation?courseId=${selectedCourse.id}&unitId=${unit.id}&topicId=${topic.id}&courseName=${encodeURIComponent(selectedCourse.title)}&unitName=${encodeURIComponent(unit.title)}&topicName=${encodeURIComponent(topic.title)}`;
                                                        const topicHealth = stepCount > 0 ? validateLessonSteps(topic.steps || []) : null;
                                                        const draftMeta = [
                                                            typeof topic.draftStepCount === 'number' ? `${topic.draftStepCount} adım` : null,
                                                            topic.draftUpdatedBy?.name ? `Düzenleyen: ${topic.draftUpdatedBy.name}` : null,
                                                            topic.draftSavedAt ? new Date(topic.draftSavedAt).toLocaleString('tr-TR') : null,
                                                        ].filter(Boolean).join(' • ');

                                                        return (
                                                            <div
                                                                key={topic.id}
                                                                className={cn(
                                                                    "group relative rounded-2xl border-2 border-b-[4px] transition-all duration-200 p-4 flex flex-col justify-between shadow-sm hover:-translate-y-0.5",
                                                                    isTopicPublished
                                                                        ? "bg-white hover:border-indigo-300 border-slate-200"
                                                                        : "bg-amber-50/40 border-dashed border-amber-300 opacity-90 hover:opacity-100"
                                                                )}
                                                            >
                                                                {/* Kart Üst Bilgisi */}
                                                                <div>
                                                                    <div className="flex items-center justify-between gap-2 mb-2.5">
                                                                        <span className="text-[10px] font-black tracking-wider uppercase text-slate-500">
                                                                            {topicIdx + 1}. Konu
                                                                        </span>
                                                                        <div className="flex items-center gap-1.5">
                                                                            {stepCount > 0 && (
                                                                                <span className="text-[10px] font-bold text-indigo-700 bg-indigo-50 border border-indigo-200 px-2 py-0.5 rounded-md">
                                                                                    {stepCount} Slayt
                                                                                </span>
                                                                            )}
                                                                            {topicHealth && topicHealth.estimatedMinutes > 0 && (
                                                                                <button
                                                                                    type="button"
                                                                                    onClick={() => setPlanTopic({
                                                                                        title: topic.title,
                                                                                        unitTitle: unit.title,
                                                                                        steps: (topic.steps || []) as LessonStep[],
                                                                                    })}
                                                                                    title="Ders planı & zaman çizelgesini aç"
                                                                                    className="inline-flex cursor-pointer items-center gap-1 rounded-md border border-slate-200 bg-slate-50 px-1.5 py-0.5 text-[10px] font-bold text-slate-600 transition-colors hover:border-indigo-200 hover:bg-indigo-50 hover:text-indigo-700 active:scale-95"
                                                                                >
                                                                                    <Clock className="w-2.5 h-2.5 text-slate-400" />
                                                                                    ~{formatLessonMinutes(topicHealth.estimatedMinutes)}
                                                                                </button>
                                                                            )}
                                                                            {topicHealth && (
                                                                                <ContentHealthBadge
                                                                                    report={topicHealth}
                                                                                    onClick={() => {
                                                                                        setHealthTopicFocusId(`${unit.id}:${topic.id}`);
                                                                                        setIsHealthOpen(true);
                                                                                    }}
                                                                                />
                                                                            )}
                                                                            {topic.hasDraft && (
                                                                                <span
                                                                                    title={draftMeta ? `Yayınlanmamış taslak • ${draftMeta}` : 'Yayınlanmamış taslak var'}
                                                                                    className="inline-flex items-center gap-1 rounded-md border border-amber-300 bg-amber-100 px-1.5 py-0.5 text-[10px] font-black text-amber-800"
                                                                                >
                                                                                    <span className="h-1.5 w-1.5 rounded-full bg-amber-500" />
                                                                                    Taslak{typeof topic.draftStepCount === 'number' && topic.draftStepCount > 0 ? ` (${topic.draftStepCount})` : ''}
                                                                                </span>
                                                                            )}
                                                                            {!isTopicPublished && (
                                                                                <span className="text-[10px] font-bold text-amber-700 bg-amber-50 border border-amber-200 px-1.5 py-0.5 rounded-md">
                                                                                    Gizli
                                                                                </span>
                                                                            )}
                                                                        </div>
                                                                    </div>

                                                                    {/* Konu Başlığı */}
                                                                    <Link
                                                                        href={editUrl}
                                                                        className="block group/link"
                                                                    >
                                                                        <h3 className="text-sm sm:text-base font-bold text-slate-900 group-hover/link:text-indigo-600 transition-colors line-clamp-2 min-h-[44px]">
                                                                            {topic.title}
                                                                        </h3>
                                                                    </Link>
                                                                </div>

                                                                {/* Kart Alt Çubuğu & Aksiyonlar */}
                                                                <div className="pt-3 mt-3 border-t border-slate-100 flex items-center justify-between gap-2">
                                                                    <Button
                                                                        size="sm"
                                                                        asChild
                                                                        className="bg-indigo-600 hover:bg-indigo-500 text-white font-bold text-xs h-8 px-3 rounded-xl flex-1 transition-all cursor-pointer"
                                                                    >
                                                                        <Link href={editUrl}>
                                                                            <Sparkles className="h-3 w-3 mr-1 text-amber-200" />
                                                                            Stüdyo
                                                                        </Link>
                                                                    </Button>

                                                                    {stepCount > 0 && (
                                                                        <Button
                                                                            size="icon"
                                                                            variant="outline"
                                                                            asChild
                                                                            className="h-8 w-8 border-emerald-200 bg-emerald-50 text-emerald-700 hover:bg-emerald-100 hover:text-emerald-800 rounded-xl cursor-pointer"
                                                                            title="Sunumu Başlat (yeni sekme)"
                                                                        >
                                                                            <Link
                                                                                href={presentationUrl}
                                                                                target="_blank"
                                                                                rel="noopener noreferrer"
                                                                                aria-label={`${topic.title} sunumunu başlat`}
                                                                            >
                                                                                <Play className="h-3.5 w-3.5 fill-current" />
                                                                            </Link>
                                                                        </Button>
                                                                    )}

                                                                    <div className="flex items-center gap-1">
                                                                        <Button
                                                                            size="icon"
                                                                            variant="ghost"
                                                                            onClick={() => handleTogglePublish(topicPath, isTopicPublished)}
                                                                            className="h-8 w-8 text-slate-500 hover:text-slate-900 hover:bg-slate-100 rounded-xl cursor-pointer"
                                                                            title={isTopicPublished ? "Gizle" : "Yayınla"}
                                                                        >
                                                                            {isTopicPublished ? <Eye className="h-3.5 w-3.5" /> : <EyeOff className="h-3.5 w-3.5 text-amber-600" />}
                                                                        </Button>

                                                                        <Button
                                                                            size="icon"
                                                                            variant="ghost"
                                                                            onClick={() => openDialog('edit', 'Konu', topic, unit.id, selectedCourse.id)}
                                                                            className="h-8 w-8 text-slate-500 hover:text-slate-900 hover:bg-slate-100 rounded-xl cursor-pointer"
                                                                            title="Konu Bilgilerini Düzenle"
                                                                        >
                                                                            <FilePenLine className="h-3.5 w-3.5" />
                                                                        </Button>

                                                                        <Button
                                                                            size="icon"
                                                                            variant="ghost"
                                                                            onClick={() => openDeleteDialog('Konu', { id: topic.id, name: topic.title, path: topicPath })}
                                                                            className="h-8 w-8 text-rose-500 hover:text-rose-700 hover:bg-rose-50 rounded-xl cursor-pointer"
                                                                            title="Konuyu Sil"
                                                                        >
                                                                            <Trash2 className="h-3.5 w-3.5" />
                                                                        </Button>
                                                                    </div>
                                                                </div>
                                                            </div>
                                                        );
                                                    })}
                                                </div>
                                            ) : (
                                                <div className="flex flex-col sm:flex-row items-center justify-between gap-3 p-4 rounded-xl border border-dashed border-slate-300 bg-white text-center sm:text-left">
                                                    <div>
                                                        <p className="text-xs font-bold text-slate-700">Bu ünitede henüz konu bulunmuyor.</p>
                                                        <p className="text-[11px] text-slate-500">Konu ekleyerek sunum slaytlarınızı oluşturun.</p>
                                                    </div>
                                                    <Button
                                                        size="sm"
                                                        onClick={() => openDialog('add', 'Konu', undefined, unit.id, selectedCourse.id)}
                                                        className="bg-purple-600 hover:bg-purple-500 text-white text-xs font-bold h-8 px-3 rounded-xl cursor-pointer"
                                                    >
                                                        <Plus className="h-3.5 w-3.5 mr-1" /> İlk Konuyu Ekle
                                                    </Button>
                                                </div>
                                            )}
                                        </AccordionContent>
                                    </AccordionItem>
                                );
                            })}
                        </Accordion>
                    )}

                    {/* ══ ALT: YENİ ÜNİTE EKLE KARTI ══ */}
                    {selectedCourse && displayedUnits.length > 0 && (
                        <button
                            type="button"
                            onClick={() => openDialog('add', 'Ünite', undefined, selectedCourse.id)}
                            className="w-full py-5 border-2 border-dashed border-slate-300 hover:border-purple-400 rounded-2xl bg-white/80 hover:bg-purple-50/70 text-slate-600 hover:text-purple-700 transition-all flex items-center justify-center gap-2 group cursor-pointer"
                        >
                            <PlusCircle className="h-5 w-5 text-purple-600 group-hover:scale-110 transition-transform" />
                            <span className="text-sm font-bold">Bu Derse Yeni Ünite Ekle</span>
                        </button>
                    )}
                </div>
            </div>

            {/* ══ 1. EKLE / DÜZENLE MODAL DIALOG ══ */}
            <Dialog open={dialogState.isOpen} onOpenChange={() => setDialogState({ isOpen: false, mode: 'add', type: null })}>
                <DialogContent className="bg-white border-2 border-slate-200 text-slate-900 sm:max-w-lg rounded-2xl shadow-xl">
                    <DialogHeader>
                        <DialogTitle className="text-2xl font-black text-slate-900">
                            {dialogState.mode === 'add' ? 'Yeni Ekle' : 'Düzenle'}: <span className="text-purple-600">{dialogState.type}</span>
                        </DialogTitle>
                        <DialogDescription className="sr-only">
                            Müfredat öğesi ekleme veya düzenleme formu
                        </DialogDescription>
                    </DialogHeader>
                    <div className="grid gap-5 py-4">
                        <div className="grid gap-2">
                            <Label htmlFor="name" className="text-slate-700 text-xs font-bold">Ad / Başlık</Label>
                            <Input
                                id="name"
                                value={newItemName}
                                onChange={(e) => setNewItemName(e.target.value)}
                                className="bg-slate-50 border-slate-200 text-slate-900 h-11 text-sm rounded-xl focus:bg-white focus:border-purple-400"
                                placeholder={dialogState.type === 'Sınıf' ? 'Örn: 5. Sınıf' : dialogState.type === 'Ders' ? 'Örn: Din Kültürü ve Ahlak Bilgisi' : dialogState.type === 'Ünite' ? 'Örn: 1. Ünite: Allah İnancı' : 'Örn: 1. Konu: Allah Vardır ve Birdir'}
                            />
                        </div>

                        {dialogState.type === 'Konu' && (
                            <>
                                <div className="grid gap-2">
                                    <Label htmlFor="external-link" className="text-slate-700 text-xs font-bold">Dış Bağlantı (Opsiyonel)</Label>
                                    <Input
                                        id="external-link"
                                        value={externalLink}
                                        onChange={(e) => setExternalLink(e.target.value)}
                                        className="bg-slate-50 border-slate-200 text-slate-900 h-11 text-sm rounded-xl focus:bg-white focus:border-purple-400"
                                        placeholder="https://..."
                                    />
                                </div>
                                <div className="grid gap-2">
                                    <Label htmlFor="source-text" className="text-slate-700 text-xs font-bold">Kaynak Metin (AI İçin)</Label>
                                    <Textarea
                                        id="source-text"
                                        value={sourceText}
                                        onChange={(e) => setSourceText(e.target.value)}
                                        className="bg-slate-50 border-slate-200 text-slate-900 min-h-[110px] text-xs leading-relaxed rounded-xl focus:bg-white focus:border-purple-400"
                                        placeholder="Ders kitabı özeti veya konu hakkında metin..."
                                    />
                                </div>
                            </>
                        )}
                        
                        {dialogState.type === 'Sınıf' && dialogState.mode === 'edit' && (
                            <div className="grid gap-3 pt-3 border-t border-slate-200">
                                <Label className="text-slate-700 text-xs font-bold">Şubeler</Label>
                                <div className="space-y-3 p-3 bg-slate-50 rounded-xl border border-slate-200">
                                    <div className="flex gap-2">
                                        <Input
                                            placeholder="Yeni Şube (A, B...)"
                                            value={newBranchName}
                                            onChange={(e) => setNewBranchName(e.target.value)}
                                            className="bg-white border-slate-200 text-slate-900 h-9 text-xs rounded-lg"
                                        />
                                        <Button
                                            type="button"
                                            size="sm"
                                            onClick={() => {
                                                if (newBranchName.trim() && !branches.includes(newBranchName.trim())) {
                                                    setBranches([...branches, newBranchName.trim()]);
                                                    setNewBranchName("");
                                                }
                                            }}
                                            className="bg-indigo-600 hover:bg-indigo-700 text-white text-xs h-9 px-3 rounded-lg font-bold"
                                        >
                                            Ekle
                                        </Button>
                                    </div>
                                    <div className="flex flex-wrap gap-1.5 mt-2">
                                        {branches.map((branch, index) => (
                                            <div key={index} className="flex items-center gap-1 bg-white px-2.5 py-1 rounded-full border border-slate-200 shadow-xs">
                                                <span className="font-bold text-xs text-slate-800">{branch}</span>
                                                <button
                                                    type="button"
                                                    onClick={() => setBranches(branches.filter((_, i) => i !== index))}
                                                    className="text-slate-400 hover:text-rose-600 ml-0.5"
                                                >
                                                    <Trash2 className="h-3 w-3" />
                                                </button>
                                            </div>
                                        ))}
                                        {branches.length === 0 && <span className="text-xs text-slate-500 italic">Şube eklenmedi.</span>}
                                    </div>
                                </div>
                            </div>
                        )}
                    </div>
                    <DialogFooter className="border-t border-slate-100 pt-3">
                        <Button variant="outline" onClick={() => setDialogState({ ...dialogState, isOpen: false })} className="bg-white border-slate-200 text-slate-700 hover:bg-slate-50 rounded-xl">İptal</Button>
                        <Button onClick={handleSave} disabled={isSaving || !newItemName.trim()} className="bg-purple-600 hover:bg-purple-700 text-white font-bold px-6 rounded-xl">
                            {isSaving ? <Loader2 className="mr-2 h-4 w-4 animate-spin" /> : <Check className="mr-2 h-4 w-4" />} Kaydet
                        </Button>
                    </DialogFooter>
                </DialogContent>
            </Dialog>

            {/* ══ 2. TOPLU EKLEME MODAL DIALOG ══ */}
            <Dialog open={bulkAddDialogState.isOpen} onOpenChange={() => setBulkAddDialogState({ isOpen: false, type: null })}>
                <DialogContent className="bg-white border-2 border-slate-200 text-slate-900 sm:max-w-lg rounded-2xl shadow-xl">
                    <DialogHeader>
                        <DialogTitle className="text-xl font-black text-slate-900">
                            Toplu {bulkAddDialogState.type} Ekle
                            {bulkAddDialogState.parentName && <span className="text-purple-600 text-sm block mt-1 font-bold">({bulkAddDialogState.parentName})</span>}
                        </DialogTitle>
                        <DialogDescription className="text-slate-500 text-xs">
                            Her satıra bir {bulkAddDialogState.type} ismi gelecek şekilde yapıştırın.
                        </DialogDescription>
                    </DialogHeader>
                    <div className="py-3 space-y-3">
                        {bulkAddDialogState.type === 'Konu' && selectedCourse?.units && selectedCourse.units.length > 0 && (
                            <div>
                                <label className="text-xs font-bold text-slate-700 mb-1.5 flex items-center gap-1.5">
                                    <BookOpen className="w-3.5 h-3.5 text-purple-600" /> Hangi Üniteye Eklensin?
                                </label>
                                <select
                                    value={bulkAddDialogState.parentId || selectedCourse.units[0]?.id}
                                    onChange={(e) => {
                                        const targetUnit = selectedCourse.units?.find(u => u.id === e.target.value);
                                        setBulkAddDialogState(prev => ({
                                            ...prev,
                                            parentId: e.target.value,
                                            parentName: targetUnit?.title || ''
                                        }));
                                    }}
                                    className="w-full bg-slate-50 border border-slate-200 rounded-xl px-3 py-2 text-xs font-bold text-slate-900 focus:outline-none focus:bg-white focus:border-indigo-400 cursor-pointer"
                                >
                                    {selectedCourse.units.map(u => (
                                        <option key={u.id} value={u.id} className="bg-white text-slate-900">
                                            {u.title}
                                        </option>
                                    ))}
                                </select>
                            </div>
                        )}
                        <Textarea
                            className="min-h-[240px] font-mono bg-slate-50 border-slate-200 text-slate-900 text-xs leading-relaxed rounded-xl focus:bg-white focus:border-indigo-400"
                            value={bulkText}
                            onChange={(e) => setBulkText(e.target.value)}
                            placeholder={bulkAddDialogState.type === 'Konu'
                                ? `Örnek:\n1. İslam İnanç Esasları\n2. İmanın Şartları\n3. Tevhid İnancı`
                                : `Örnek:\n1. Ünite: Allah İnancı\n2. Ünite: Ramazan ve Oruç\n3. Ünite: Ahlaki Davranışlar`
                            }
                        />
                    </div>
                    <DialogFooter className="border-t border-slate-100 pt-3">
                        <Button variant="outline" onClick={() => setBulkAddDialogState({ isOpen: false, type: null })} className="bg-white border-slate-200 text-slate-700 hover:bg-slate-50 rounded-xl">İptal</Button>
                        <Button onClick={handleBulkSave} disabled={isSaving || !bulkText.trim()} className="bg-indigo-600 hover:bg-indigo-700 text-white font-bold px-6 rounded-xl">
                            {isSaving ? <Loader2 className="mr-2 h-4 w-4 animate-spin" /> : <Layers className="mr-2 h-4 w-4" />} Toplu Ekle
                        </Button>
                    </DialogFooter>
                </DialogContent>
            </Dialog>

            {/* ══ 3. SİLME ONAY MODAL DIALOG ══ */}
            {deleteDialogState && (
                <AlertDialog open={deleteDialogState.isOpen} onOpenChange={(open) => !open && setDeleteDialogState(null)}>
                    <AlertDialogContent className="bg-white border-2 border-slate-200 text-slate-900 rounded-2xl shadow-xl">
                        <AlertDialogHeader>
                            <AlertDialogTitle className="text-rose-600 text-xl font-black">Silmek İstediğinize Emin misiniz?</AlertDialogTitle>
                            <AlertDialogDescription className="text-slate-600 text-xs leading-relaxed">
                                "{deleteDialogState.item.name}" adlı {deleteDialogState.type} ve altındaki tüm içerikler kalıcı olarak silinecektir. Bu işlem geri alınamaz.
                            </AlertDialogDescription>
                        </AlertDialogHeader>
                        <AlertDialogFooter>
                            <AlertDialogCancel className="bg-white border-slate-200 text-slate-700 hover:bg-slate-50 rounded-xl">İptal</AlertDialogCancel>
                            <AlertDialogAction onClick={handleDelete} className="bg-rose-600 hover:bg-rose-700 text-white border-none rounded-xl font-bold" disabled={isSaving}>
                                {isSaving ? <Loader2 className="mr-2 h-4 w-4 animate-spin"/> : <Trash2 className="mr-2 h-4 w-4" />} Kalıcı Olarak Sil
                            </AlertDialogAction>
                        </AlertDialogFooter>
                    </AlertDialogContent>
                </AlertDialog>
            )}

            {/* ══ 4. AI STEP GENERATION DIALOG ══ */}
            <AiLessonStepGenerationDialog
                isOpen={isAIGenOpen}
                onOpenChange={setIsAIGenOpen}
                context={null}
                onStepsGenerated={() => {}}
                generationType={'anlatim'}
            />

            <CurriculumHealthDialog
                open={isHealthOpen}
                onOpenChange={(open) => {
                    setIsHealthOpen(open);
                    if (!open) setHealthTopicFocusId(null);
                }}
                topics={healthTopics}
                initialTopicId={healthTopicFocusId}
            />

            <LessonPlanDialog
                open={Boolean(planTopic)}
                onOpenChange={(open) => {
                    if (!open) setPlanTopic(null);
                }}
                topicTitle={planTopic?.title || ''}
                steps={planTopic?.steps || []}
                courseTitle={selectedCourse?.title || ''}
                unitTitle={planTopic?.unitTitle || ''}
            />
        </TeacherShell>
    );
}
