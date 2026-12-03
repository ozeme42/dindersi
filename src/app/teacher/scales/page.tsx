'use client';

import { useState, useEffect, useMemo, useCallback } from 'react';
import Link from 'next/link';
import { Card, CardContent, CardDescription, CardHeader, CardTitle, CardFooter } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Badge } from '@/components/ui/badge';
import { Progress } from '@/components/ui/progress';
import { Alert, AlertTitle, AlertDescription } from '@/components/ui/alert';
import {
    AlertDialog,
    AlertDialogAction,
    AlertDialogCancel,
    AlertDialogContent,
    AlertDialogDescription,
    AlertDialogFooter,
    AlertDialogHeader,
    AlertDialogTitle as RadixAlertDialogTitle,
    AlertDialogTrigger,
} from '@/components/ui/alert-dialog';
import {
    Loader2,
    Scale as ScaleIcon,
    BookOpen,
    ListChecks,
    PlusCircle,
    Trash2,
    AlertTriangle,
    UserCheck,
    Trophy,
    BarChart3,
    UserCog,
    Settings,
    Search,
    Edit3,
    Copy,
    ChevronRight,
    X,
    Users,
    Sparkles,
} from 'lucide-react';
import { useToast } from '@/hooks/use-toast';
import { collection, getDocs, query, orderBy } from 'firebase/firestore';
import { db } from '@/lib/firebase';
import { useAuth } from '@/context/auth-context';
import {
    getTeacherScales,
    createScalesForBranches,
    updateScale,
    deleteScale,
    getBranchScaleScores,
    type BranchScore,
    getScaleTemplates,
    saveScaleTemplate,
    deleteScaleTemplate,
} from './actions';
import type { ScaleTemplate } from '@/lib/scale-templates';
import type { EvaluationScale, SchoolClass, Course, Unit } from '@/lib/types';
import { cn } from '@/lib/utils';
import { TeacherShell } from '@/components/teacher-shell';
import { SCALE_TYPES, SCALE_TYPE_META, parseScaleNameParts } from './scale-utils';
import {
    ScaleBuilderDialog,
    type ScaleBuilderMode,
    type ScaleBuilderSubmitPayload,
} from './components/scale-builder-dialog';
import { TemplateManagerDialog } from './components/template-manager-dialog';

export const dynamic = 'force-dynamic';

type EnrichedCourse = Course & { units: Unit[] };
type EnrichedClass = SchoolClass & { courses: EnrichedCourse[] };
type ActiveTab = 'manual' | 'units' | 'leaderboard';

const FILTER_STORAGE_KEY = 'teacher_scales_filter_v1';

function ErrorWithLink({ message }: { message: string }) {
    const urlRegex = /(https?:\/\/[^\s]+)/g;
    const parts = message.split(urlRegex);

    return (
        <Alert variant="destructive" className="whitespace-pre-wrap bg-rose-50 border-rose-200 text-rose-800 rounded-2xl">
            <AlertTriangle className="h-4 w-4" />
            <AlertTitle>Hata!</AlertTitle>
            <AlertDescription className="text-rose-700">
                {parts.map((part, index) =>
                    urlRegex.test(part) ? (
                        <a key={index} href={part} target="_blank" rel="noopener noreferrer" className="underline font-bold break-all">
                            {part}
                        </a>
                    ) : (
                        <span key={index}>{part}</span>
                    )
                )}
            </AlertDescription>
        </Alert>
    );
}

export default function ScalesPage() {
    const { user } = useAuth();
    const { toast } = useToast();

    // Ana veriler
    const [unitBasedData, setUnitBasedData] = useState<EnrichedClass[]>([]);
    const [manualScales, setManualScales] = useState<EvaluationScale[]>([]);
    const [allCourses, setAllCourses] = useState<Course[]>([]);
    const [allClasses, setAllClasses] = useState<SchoolClass[]>([]);
    const [templates, setTemplates] = useState<ScaleTemplate[]>([]);
    const [branchScores, setBranchScores] = useState<BranchScore[]>([]);

    // Durumlar
    const [isLoading, setIsLoading] = useState(true);
    const [isLoadingScores, setIsLoadingScores] = useState(true);
    const [isSaving, setIsSaving] = useState(false);
    const [fetchError, setFetchError] = useState<string | null>(null);

    // Filtreler & Sekme
    const [activeTab, setActiveTab] = useState<ActiveTab>('manual');
    const [selectedClassId, setSelectedClassId] = useState<string>('all');
    const [selectedBranch, setSelectedBranch] = useState<string>('all');
    const [typeFilter, setTypeFilter] = useState<'all' | EvaluationScale['type']>('all');
    const [searchQuery, setSearchQuery] = useState('');

    // Açılan pencereler
    const [isBuilderOpen, setIsBuilderOpen] = useState(false);
    const [builderMode, setBuilderMode] = useState<ScaleBuilderMode>('create');
    const [builderTargetScale, setBuilderTargetScale] = useState<EvaluationScale | null>(null);
    const [builderInitialTemplate, setBuilderInitialTemplate] = useState<ScaleTemplate | null>(null);
    const [isTemplateManagerOpen, setIsTemplateManagerOpen] = useState(false);

    // Kayıtlı sınıf/şube filtresini yükle
    useEffect(() => {
        try {
            const raw = localStorage.getItem(FILTER_STORAGE_KEY);
            if (!raw) return;
            const parsed = JSON.parse(raw);
            if (typeof parsed.classId === 'string') setSelectedClassId(parsed.classId);
            if (typeof parsed.branch === 'string') setSelectedBranch(parsed.branch);
        } catch {
            // Yoksay
        }
    }, []);

    // Filtre seçimini koru
    useEffect(() => {
        try {
            localStorage.setItem(
                FILTER_STORAGE_KEY,
                JSON.stringify({ classId: selectedClassId, branch: selectedBranch })
            );
        } catch {
            // Yoksay
        }
    }, [selectedClassId, selectedBranch]);

    const selectedClass = useMemo(
        () => (selectedClassId === 'all' ? undefined : allClasses.find((c) => c.id === selectedClassId)),
        [allClasses, selectedClassId]
    );

    const courseTitleMap = useMemo(() => {
        const map = new Map<string, string>();
        for (const c of allCourses) map.set(c.id, c.title);
        return map;
    }, [allCourses]);

    const fetchData = useCallback(async () => {
        if (!user) return;
        setIsLoading(true);
        setFetchError(null);
        try {
            const [scalesResult, classesSnap, coursesSnap, templatesData] = await Promise.all([
                getTeacherScales(user.uid),
                getDocs(query(collection(db, 'classes'), orderBy('name'))),
                getDocs(query(collection(db, 'courses'), orderBy('title'))),
                getScaleTemplates(),
            ]);

            if (scalesResult.success && scalesResult.data) {
                setManualScales(scalesResult.data);
            } else if (scalesResult.error) {
                setFetchError(scalesResult.error);
                setManualScales([]);
            }

            const classes = classesSnap.docs.map((doc) => ({ id: doc.id, ...doc.data() } as SchoolClass));
            const courses = coursesSnap.docs.map((doc) => ({ id: doc.id, ...doc.data() } as Course));
            setAllClasses(classes);
            setAllCourses(courses);
            setTemplates(templatesData);

            const enrichedClasses: EnrichedClass[] = await Promise.all(
                classes.map(async (cls) => {
                    const coursesForClass = courses.filter((course) => course.classId === cls.id || !course.classId);
                    const enrichedCourses = await Promise.all(
                        coursesForClass.map(async (course) => {
                            const unitsSnapshot = await getDocs(query(collection(db, `courses/${course.id}/units`)));
                            const units = unitsSnapshot.docs.map((doc) => ({ id: doc.id, ...doc.data() } as Unit));
                            units.sort((a, b) => (a.title || '').localeCompare(b.title || '', 'tr', { numeric: true }));
                            return { ...course, units };
                        })
                    );
                    return { ...cls, courses: enrichedCourses };
                })
            );
            setUnitBasedData(enrichedClasses);
        } catch (error) {
            console.error('Error fetching scales data:', error);
            setFetchError('Ölçek verileri alınırken bir sorun oluştu.');
        }
        setIsLoading(false);
    }, [user]);

    useEffect(() => {
        if (user) {
            fetchData();
        }
    }, [user, fetchData]);

    useEffect(() => {
        const fetchScores = async () => {
            setIsLoadingScores(true);
            const scores = await getBranchScaleScores();
            setBranchScores(scores);
            setIsLoadingScores(false);
        };
        if (user) fetchScores();
    }, [user]);

    const openCreateModal = (initialTemplate: ScaleTemplate | null = null) => {
        setBuilderMode('create');
        setBuilderTargetScale(null);
        setBuilderInitialTemplate(initialTemplate);
        setIsBuilderOpen(true);
    };

    const openEditModal = (scale: EvaluationScale) => {
        setBuilderMode('edit');
        setBuilderTargetScale(scale);
        setBuilderInitialTemplate(null);
        setIsBuilderOpen(true);
    };

    const openDuplicateModal = (scale: EvaluationScale) => {
        setBuilderMode('duplicate');
        setBuilderTargetScale(scale);
        setBuilderInitialTemplate(null);
        setIsBuilderOpen(true);
    };

    const handleBuilderSubmit = async (payload: ScaleBuilderSubmitPayload) => {
        if (!user) return;
        setIsSaving(true);
        try {
            if (payload.mode === 'edit') {
                const res = await updateScale(payload.scaleId, {
                    name: payload.fullName,
                    courseId: payload.courseId,
                    type: payload.type,
                    columns: payload.columns,
                });
                if (res.success) {
                    toast({ title: 'Güncellendi', description: 'Ölçek bilgileri ve kriterler kaydedildi.' });
                    await fetchData();
                    setIsBuilderOpen(false);
                } else {
                    toast({ title: 'Hata', description: res.error, variant: 'destructive' });
                }
            } else {
                const res = await createScalesForBranches({
                    baseName: payload.baseName,
                    branches: payload.branches,
                    classId: payload.classId,
                    className: payload.className,
                    courseId: payload.courseId,
                    type: payload.type,
                    columns: payload.columns,
                    teacherId: user.uid,
                });
                if (res.success) {
                    toast({
                        title: 'Ölçek Oluşturuldu',
                        description:
                            (res.count || 1) > 1
                                ? `${res.count} şube için ayrı ölçekler oluşturuldu.`
                                : 'Yeni değerlendirme ölçeği hazır.',
                    });
                    await fetchData();
                    setIsBuilderOpen(false);
                    setActiveTab('manual');
                } else {
                    toast({ title: 'Hata', description: res.error, variant: 'destructive' });
                }
            }
        } finally {
            setIsSaving(false);
        }
    };

    const handleDeleteScale = async (scaleId: string) => {
        const result = await deleteScale(scaleId);
        if (result.success) {
            toast({ title: 'Silindi', description: 'Ölçek ve tüm öğrenci girişleri kaldırıldı.' });
            await fetchData();
        } else {
            toast({ title: 'Hata', description: result.error, variant: 'destructive' });
        }
    };

    const handleSaveTemplate = async (template: Partial<ScaleTemplate>) => {
        setIsSaving(true);
        const result = await saveScaleTemplate(template);
        if (result.success) {
            toast({ title: 'Şablon Kaydedildi', description: 'Hazır şablon listeniz güncellendi.' });
            const updated = await getScaleTemplates();
            setTemplates(updated);
        } else {
            toast({ title: 'Hata', description: result.error, variant: 'destructive' });
        }
        setIsSaving(false);
        return { success: result.success, id: result.id };
    };

    const handleDeleteTemplate = async (id: string) => {
        const result = await deleteScaleTemplate(id);
        if (result.success) {
            toast({ title: 'Şablon Silindi' });
            const updated = await getScaleTemplates();
            setTemplates(updated);
        } else {
            toast({ title: 'Hata', description: result.error, variant: 'destructive' });
        }
    };

    // Özel ölçekleri filtrele
    const filteredManualScales = useMemo(() => {
        const q = searchQuery.trim().toLocaleLowerCase('tr-TR');
        return manualScales.filter((scale) => {
            const parsed = parseScaleNameParts(scale.name);
            if (selectedClass && parsed.className !== selectedClass.name) {
                return false;
            }
            if (selectedClass && selectedBranch !== 'all' && parsed.branchName !== selectedBranch) {
                return false;
            }
            if (typeFilter !== 'all' && scale.type !== typeFilter) {
                return false;
            }
            if (q) {
                const courseName = courseTitleMap.get(scale.courseId) || '';
                const haystack = `${scale.name} ${courseName} ${(scale.columns || []).map((c) => c.name).join(' ')}`.toLocaleLowerCase('tr-TR');
                if (!haystack.includes(q)) return false;
            }
            return true;
        });
    }, [manualScales, selectedClass, selectedBranch, typeFilter, searchQuery, courseTitleMap]);

    // Ünite ölçeklerini filtrele
    const filteredUnitClasses = useMemo(() => {
        const q = searchQuery.trim().toLocaleLowerCase('tr-TR');
        const classesToInspect = selectedClass
            ? unitBasedData.filter((c) => c.id === selectedClass.id)
            : unitBasedData;

        if (!q) return classesToInspect;

        return classesToInspect
            .map((cls) => ({
                ...cls,
                courses: cls.courses
                    .map((course) => {
                        const courseMatches = course.title.toLocaleLowerCase('tr-TR').includes(q);
                        const matchingUnits = courseMatches
                            ? course.units
                            : course.units.filter((u) => u.title.toLocaleLowerCase('tr-TR').includes(q));
                        return { ...course, units: matchingUnits };
                    })
                    .filter((course) => course.units.length > 0),
            }))
            .filter((cls) => cls.courses.length > 0);
    }, [unitBasedData, selectedClass, searchQuery]);

    const totalVisibleUnits = useMemo(
        () =>
            filteredUnitClasses.reduce(
                (acc, cls) => acc + cls.courses.reduce((cAcc, course) => cAcc + course.units.length, 0),
                0
            ),
        [filteredUnitClasses]
    );

    const hasActiveFilter = selectedClassId !== 'all' || selectedBranch !== 'all' || typeFilter !== 'all' || searchQuery.trim() !== '';

    const resetFilters = () => {
        setSelectedClassId('all');
        setSelectedBranch('all');
        setTypeFilter('all');
        setSearchQuery('');
    };

    if (isLoading) {
        return (
            <TeacherShell
                title="Değerlendirme Ölçekleri"
                subtitle="Yükleniyor..."
                icon={<ScaleIcon className="h-5 w-5 text-white" />}
            >
                <div className="flex flex-col justify-center items-center h-[50vh] gap-3">
                    <Loader2 className="h-10 w-10 animate-spin text-indigo-600" />
                    <p className="text-sm font-semibold text-slate-500">Ölçekler ve sınıflar hazırlanıyor...</p>
                </div>
            </TeacherShell>
        );
    }

    return (
        <TeacherShell
            title="Değerlendirme Ölçekleri"
            subtitle="Sınıf içi ölçeklerinizi oluşturun, kriter düzenleyin ve öğrencilerinizi tek ekrandan puanlayın."
            badge={`${manualScales.length} Özel Ölçek`}
            icon={<ScaleIcon className="h-5 w-5 text-white" />}
            rightActions={
                <div className="flex flex-wrap items-center gap-2">
                    <Button
                        size="sm"
                        onClick={() => openCreateModal(null)}
                        className="bg-indigo-600 hover:bg-indigo-500 text-white font-bold shadow-sm rounded-xl h-9 px-3.5 cursor-pointer"
                    >
                        <PlusCircle className="mr-1.5 h-4 w-4" /> Yeni Ölçek
                    </Button>
                    <Button
                        size="sm"
                        variant="outline"
                        onClick={() => setIsTemplateManagerOpen(true)}
                        className="border-slate-200 text-slate-700 hover:bg-slate-50 bg-white rounded-xl font-semibold h-9 cursor-pointer"
                    >
                        <Settings className="mr-1.5 h-4 w-4 text-indigo-600" /> Şablonlar ({templates.length})
                    </Button>
                    <Button
                        asChild
                        size="sm"
                        variant="outline"
                        className="border-slate-200 text-slate-700 hover:bg-slate-50 bg-white rounded-xl font-semibold h-9"
                    >
                        <Link href="/teacher/scales/students">
                            <BarChart3 className="mr-1.5 h-4 w-4 text-emerald-600" /> Öğrenci Analizi
                        </Link>
                    </Button>
                    <Button
                        asChild
                        size="sm"
                        variant="outline"
                        className="border-slate-200 text-slate-700 hover:bg-slate-50 bg-white rounded-xl font-semibold h-9"
                    >
                        <Link href="/teacher/quran-tracker">
                            <BookOpen className="mr-1.5 h-4 w-4 text-teal-600" /> Kur&apos;an Takibi
                        </Link>
                    </Button>
                    <Button
                        asChild
                        size="sm"
                        variant="outline"
                        className="border-slate-200 text-slate-700 hover:bg-slate-50 bg-white rounded-xl font-semibold h-9"
                    >
                        <Link href="/teacher/guest-students">
                            <UserCog className="mr-1.5 h-4 w-4 text-slate-600" /> Sanal Öğrenciler
                        </Link>
                    </Button>
                </div>
            }
        >
            <div className="space-y-5">
                {fetchError && <ErrorWithLink message={fetchError} />}

                {/* ÜST FİLTRE VE ARAMA ŞERİDİ */}
                <Card className="bg-white/95 border-slate-200 shadow-sm rounded-2xl overflow-hidden">
                    <CardContent className="p-4 space-y-3.5">
                        {/* Sınıf Seçimi + Arama */}
                        <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-3">
                            <div className="flex flex-wrap items-center gap-1.5">
                                <span className="text-[11px] font-black uppercase tracking-wider text-slate-500 mr-1">
                                    Sınıf:
                                </span>
                                <button
                                    type="button"
                                    onClick={() => {
                                        setSelectedClassId('all');
                                        setSelectedBranch('all');
                                    }}
                                    className={cn(
                                        'px-3 py-1.5 rounded-xl text-xs font-bold border transition-all cursor-pointer',
                                        selectedClassId === 'all'
                                            ? 'bg-indigo-600 text-white border-indigo-600 shadow-xs'
                                            : 'bg-slate-50 text-slate-700 border-slate-200 hover:bg-slate-100'
                                    )}
                                >
                                    Tümü
                                </button>
                                {allClasses.map((cls) => {
                                    const active = selectedClassId === cls.id;
                                    return (
                                        <button
                                            key={cls.id}
                                            type="button"
                                            onClick={() => {
                                                setSelectedClassId(cls.id);
                                                setSelectedBranch('all');
                                            }}
                                            className={cn(
                                                'px-3 py-1.5 rounded-xl text-xs font-bold border transition-all cursor-pointer',
                                                active
                                                    ? 'bg-indigo-600 text-white border-indigo-600 shadow-xs'
                                                    : 'bg-slate-50 text-slate-700 border-slate-200 hover:bg-slate-100'
                                            )}
                                        >
                                            {cls.name}
                                        </button>
                                    );
                                })}
                            </div>

                            <div className="flex flex-wrap items-center gap-2">
                                <div className="relative w-full sm:w-64">
                                    <Search className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
                                    <Input
                                        value={searchQuery}
                                        onChange={(e) => setSearchQuery(e.target.value)}
                                        placeholder="Ölçek, ders veya ünite ara..."
                                        className="pl-9 pr-8 h-9 text-xs sm:text-sm bg-slate-50 border-slate-200 rounded-xl"
                                    />
                                    {searchQuery && (
                                        <button
                                            type="button"
                                            onClick={() => setSearchQuery('')}
                                            className="absolute right-2.5 top-1/2 -translate-y-1/2 text-slate-400 hover:text-slate-700 cursor-pointer"
                                        >
                                            <X className="w-3.5 h-3.5" />
                                        </button>
                                    )}
                                </div>

                                {hasActiveFilter && (
                                    <Button
                                        type="button"
                                        size="sm"
                                        variant="ghost"
                                        onClick={resetFilters}
                                        className="h-9 text-xs font-semibold text-slate-500 hover:text-slate-900 rounded-xl cursor-pointer"
                                    >
                                        Filtreyi Sıfırla
                                    </Button>
                                )}
                            </div>
                        </div>

                        {/* Seçili Sınıfın Şubeleri + Ölçek Türü Filtresi */}
                        <div className="flex flex-wrap items-center justify-between gap-3 pt-2.5 border-t border-slate-100">
                            <div className="flex flex-wrap items-center gap-1.5">
                                <span className="text-[11px] font-black uppercase tracking-wider text-slate-500 mr-1">
                                    Şube:
                                </span>
                                {selectedClass ? (
                                    <>
                                        <button
                                            type="button"
                                            onClick={() => setSelectedBranch('all')}
                                            className={cn(
                                                'px-2.5 py-1 rounded-lg text-xs font-bold border transition-all cursor-pointer',
                                                selectedBranch === 'all'
                                                    ? 'bg-slate-900 text-white border-slate-900'
                                                    : 'bg-white text-slate-600 border-slate-200 hover:bg-slate-50'
                                            )}
                                        >
                                            Tüm Şubeler
                                        </button>
                                        {selectedClass.branches?.map((b) => (
                                            <button
                                                key={b}
                                                type="button"
                                                onClick={() => setSelectedBranch(b)}
                                                className={cn(
                                                    'px-2.5 py-1 rounded-lg text-xs font-bold border transition-all cursor-pointer',
                                                    selectedBranch === b
                                                        ? 'bg-slate-900 text-white border-slate-900'
                                                        : 'bg-white text-slate-600 border-slate-200 hover:bg-slate-50'
                                                )}
                                            >
                                                {b}
                                            </button>
                                        ))}
                                    </>
                                ) : (
                                    <span className="text-xs text-slate-500">
                                        Şube daraltmak için yukarıdan bir sınıf seçin.
                                    </span>
                                )}
                            </div>

                            {activeTab === 'manual' && (
                                <div className="flex flex-wrap items-center gap-1.5">
                                    <span className="text-[11px] font-black uppercase tracking-wider text-slate-500 mr-1">
                                        Tür:
                                    </span>
                                    <button
                                        type="button"
                                        onClick={() => setTypeFilter('all')}
                                        className={cn(
                                            'px-2.5 py-1 rounded-lg text-xs font-bold border cursor-pointer',
                                            typeFilter === 'all'
                                                ? 'bg-indigo-50 text-indigo-700 border-indigo-300'
                                                : 'bg-white text-slate-600 border-slate-200 hover:bg-slate-50'
                                        )}
                                    >
                                        Tümü
                                    </button>
                                    {SCALE_TYPES.map((typeKey) => {
                                        const meta = SCALE_TYPE_META[typeKey];
                                        const active = typeFilter === typeKey;
                                        return (
                                            <button
                                                key={typeKey}
                                                type="button"
                                                onClick={() => setTypeFilter(typeKey)}
                                                className={cn(
                                                    'px-2.5 py-1 rounded-lg text-xs font-bold border cursor-pointer transition-colors',
                                                    active
                                                        ? meta.activeButtonClass
                                                        : 'bg-white text-slate-600 border-slate-200 hover:bg-slate-50'
                                                )}
                                            >
                                                {meta.label}
                                            </button>
                                        );
                                    })}
                                </div>
                            )}
                        </div>
                    </CardContent>
                </Card>

                {/* ANA ÇALIŞMA SEKMELERİ */}
                <div className="flex flex-wrap items-center justify-between gap-3">
                    <div className="inline-flex flex-wrap items-center gap-1.5 bg-white/95 border border-slate-200 p-1.5 rounded-2xl shadow-xs">
                        <button
                            type="button"
                            onClick={() => setActiveTab('manual')}
                            className={cn(
                                'px-4 py-2 rounded-xl text-xs sm:text-sm font-black flex items-center gap-2 transition-all cursor-pointer',
                                activeTab === 'manual'
                                    ? 'bg-indigo-600 text-white shadow-sm'
                                    : 'text-slate-600 hover:text-slate-900 hover:bg-slate-100'
                            )}
                        >
                            <UserCheck className="w-4 h-4" />
                            Özel Ölçeklerim
                            <Badge
                                className={cn(
                                    'text-[11px] px-1.5 py-0 border-0',
                                    activeTab === 'manual' ? 'bg-white/20 text-white' : 'bg-slate-200 text-slate-700'
                                )}
                            >
                                {filteredManualScales.length}
                            </Badge>
                        </button>

                        <button
                            type="button"
                            onClick={() => setActiveTab('units')}
                            className={cn(
                                'px-4 py-2 rounded-xl text-xs sm:text-sm font-black flex items-center gap-2 transition-all cursor-pointer',
                                activeTab === 'units'
                                    ? 'bg-cyan-600 text-white shadow-sm'
                                    : 'text-slate-600 hover:text-slate-900 hover:bg-slate-100'
                            )}
                        >
                            <ListChecks className="w-4 h-4" />
                            Müfredat Ünite Ölçekleri
                            <Badge
                                className={cn(
                                    'text-[11px] px-1.5 py-0 border-0',
                                    activeTab === 'units' ? 'bg-white/20 text-white' : 'bg-slate-200 text-slate-700'
                                )}
                            >
                                {totalVisibleUnits}
                            </Badge>
                        </button>

                        <button
                            type="button"
                            onClick={() => setActiveTab('leaderboard')}
                            className={cn(
                                'px-4 py-2 rounded-xl text-xs sm:text-sm font-black flex items-center gap-2 transition-all cursor-pointer',
                                activeTab === 'leaderboard'
                                    ? 'bg-amber-500 text-white shadow-sm'
                                    : 'text-slate-600 hover:text-slate-900 hover:bg-slate-100'
                            )}
                        >
                            <Trophy className="w-4 h-4" />
                            Şube Başarı Ligi
                        </button>
                    </div>
                </div>

                {/* SEKME 1: ÖZEL ÖLÇEKLERİM */}
                {activeTab === 'manual' && (
                    <div className="space-y-4">
                        {filteredManualScales.length > 0 ? (
                            <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-3 gap-4">
                                {filteredManualScales.map((scale) => {
                                    const parsed = parseScaleNameParts(scale.name);
                                    const meta = SCALE_TYPE_META[scale.type] || SCALE_TYPE_META.checklist;
                                    const courseName = courseTitleMap.get(scale.courseId) || 'Genel Ders';
                                    const cols = scale.columns || [];
                                    const previewCols = cols.slice(0, 3);
                                    const remainingCount = cols.length - previewCols.length;

                                    return (
                                        <Card
                                            key={scale.id}
                                            className="bg-white/95 border-slate-200 hover:border-indigo-300 transition-all rounded-2xl shadow-sm flex flex-col justify-between overflow-hidden group"
                                        >
                                            <CardHeader className="p-4 pb-3 space-y-2.5">
                                                <div className="flex flex-wrap items-center justify-between gap-2">
                                                    <div className="flex flex-wrap items-center gap-1.5">
                                                        <Badge variant="outline" className={cn('text-[11px] font-bold rounded-lg', meta.badgeClass)}>
                                                            {meta.label}
                                                        </Badge>
                                                        {parsed.classBranch && (
                                                            <Badge variant="outline" className="text-[11px] font-bold bg-indigo-50 text-indigo-700 border-indigo-200 rounded-lg">
                                                                {parsed.classBranch}
                                                            </Badge>
                                                        )}
                                                    </div>
                                                    <span className="text-[11px] font-bold text-slate-500 bg-slate-100 px-2 py-0.5 rounded-lg">
                                                        {cols.length} Kriter
                                                    </span>
                                                </div>

                                                <div>
                                                    <CardTitle className="text-base font-black text-slate-900 group-hover:text-indigo-700 transition-colors line-clamp-1">
                                                        {parsed.baseName}
                                                    </CardTitle>
                                                    <CardDescription className="text-xs font-semibold text-slate-500 mt-0.5 line-clamp-1">
                                                        {courseName}
                                                    </CardDescription>
                                                </div>

                                                {previewCols.length > 0 && (
                                                    <div className="flex flex-wrap gap-1 pt-1">
                                                        {previewCols.map((col) => (
                                                            <span
                                                                key={col.id}
                                                                className="text-[11px] bg-slate-50 border border-slate-200 text-slate-600 px-2 py-0.5 rounded-md truncate max-w-[140px]"
                                                            >
                                                                {col.name}
                                                            </span>
                                                        ))}
                                                        {remainingCount > 0 && (
                                                            <span className="text-[11px] font-bold text-indigo-600 bg-indigo-50 px-2 py-0.5 rounded-md">
                                                                +{remainingCount} kriter
                                                            </span>
                                                        )}
                                                    </div>
                                                )}
                                            </CardHeader>

                                            <CardFooter className="p-3 bg-slate-50/80 border-t border-slate-100 flex items-center gap-1.5">
                                                <Button
                                                    asChild
                                                    size="sm"
                                                    className="bg-indigo-600 hover:bg-indigo-500 text-white flex-1 text-xs font-bold rounded-xl h-9 shadow-xs"
                                                >
                                                    <Link href={`/teacher/scales/${scale.id}?type=manual`}>
                                                        Değerlendir <ChevronRight className="w-3.5 h-3.5 ml-1" />
                                                    </Link>
                                                </Button>

                                                <Button
                                                    type="button"
                                                    size="icon"
                                                    variant="outline"
                                                    onClick={() => openEditModal(scale)}
                                                    className="h-9 w-9 border-slate-200 bg-white text-slate-600 hover:text-indigo-700 hover:border-indigo-300 rounded-xl cursor-pointer"
                                                    title="Ölçeği ve Kriterleri Düzenle"
                                                >
                                                    <Edit3 className="w-4 h-4" />
                                                </Button>

                                                <Button
                                                    type="button"
                                                    size="icon"
                                                    variant="outline"
                                                    onClick={() => openDuplicateModal(scale)}
                                                    className="h-9 w-9 border-slate-200 bg-white text-slate-600 hover:text-emerald-700 hover:border-emerald-300 rounded-xl cursor-pointer"
                                                    title="Başka Şubelere Kopyala"
                                                >
                                                    <Copy className="w-4 h-4" />
                                                </Button>

                                                <AlertDialog>
                                                    <AlertDialogTrigger asChild>
                                                        <Button
                                                            type="button"
                                                            size="icon"
                                                            variant="ghost"
                                                            className="h-9 w-9 text-slate-400 hover:text-rose-600 hover:bg-rose-50 rounded-xl cursor-pointer"
                                                            title="Ölçeği Sil"
                                                        >
                                                            <Trash2 className="w-4 h-4" />
                                                        </Button>
                                                    </AlertDialogTrigger>
                                                    <AlertDialogContent className="bg-white border-slate-200 text-slate-900 rounded-2xl">
                                                        <AlertDialogHeader>
                                                            <RadixAlertDialogTitle className="text-rose-600">Ölçeği Sil</RadixAlertDialogTitle>
                                                            <AlertDialogDescription className="text-slate-600">
                                                                &quot;{scale.name}&quot; ölçeği ve kayıtlı tüm öğrenci değerlendirmeleri kalıcı olarak silinecektir.
                                                            </AlertDialogDescription>
                                                        </AlertDialogHeader>
                                                        <AlertDialogFooter>
                                                            <AlertDialogCancel>Vazgeç</AlertDialogCancel>
                                                            <AlertDialogAction
                                                                onClick={() => handleDeleteScale(scale.id)}
                                                                className="bg-rose-600 hover:bg-rose-500 text-white rounded-xl"
                                                            >
                                                                Evet, Sil
                                                            </AlertDialogAction>
                                                        </AlertDialogFooter>
                                                    </AlertDialogContent>
                                                </AlertDialog>
                                            </CardFooter>
                                        </Card>
                                    );
                                })}
                            </div>
                        ) : (
                            <Card className="bg-white/95 border-dashed border-2 border-slate-300 rounded-3xl p-8 sm:p-10 text-center space-y-5">
                                <div className="w-16 h-16 mx-auto rounded-2xl bg-indigo-50 border border-indigo-200 flex items-center justify-center text-indigo-600">
                                    <ScaleIcon className="w-8 h-8" />
                                </div>
                                <div className="space-y-1.5 max-w-md mx-auto">
                                    <h3 className="text-lg font-black text-slate-900">
                                        {hasActiveFilter ? 'Filtreye Uygun Ölçek Bulunamadı' : 'Henüz Özel Ölçek Oluşturulmamış'}
                                    </h3>
                                    <p className="text-xs sm:text-sm text-slate-500">
                                        {hasActiveFilter
                                            ? 'Farklı bir sınıf, şube veya arama kelimesi deneyebilir ya da mevcut filtre için hemen yeni bir ölçek açabilirsiniz.'
                                            : 'Hazır şablonlardan tek tıkla başlatın veya kendi kriterlerinizle yeni bir sınıf ölçeği oluşturun.'}
                                    </p>
                                </div>
                                <div className="flex flex-wrap items-center justify-center gap-2">
                                    <Button
                                        type="button"
                                        onClick={() => openCreateModal(null)}
                                        className="bg-indigo-600 hover:bg-indigo-500 text-white font-bold rounded-xl cursor-pointer"
                                    >
                                        <PlusCircle className="w-4 h-4 mr-1.5" /> Yeni Ölçek Oluştur
                                    </Button>
                                    {hasActiveFilter && (
                                        <Button type="button" variant="outline" onClick={resetFilters} className="rounded-xl cursor-pointer">
                                            Filtreleri Temizle
                                        </Button>
                                    )}
                                </div>
                                {!hasActiveFilter && templates.length > 0 && (
                                    <div className="pt-4 border-t border-slate-100">
                                        <p className="text-[11px] font-black uppercase tracking-wider text-slate-400 mb-2.5 flex items-center justify-center gap-1">
                                            <Sparkles className="w-3.5 h-3.5 text-indigo-500" /> Hızlı Şablonla Başlat
                                        </p>
                                        <div className="flex flex-wrap justify-center gap-2">
                                            {templates.slice(0, 4).map((tpl) => (
                                                <button
                                                    key={tpl.id}
                                                    type="button"
                                                    onClick={() => openCreateModal(tpl)}
                                                    className="px-3 py-1.5 rounded-xl bg-slate-50 hover:bg-indigo-50 border border-slate-200 hover:border-indigo-300 text-xs font-bold text-slate-700 hover:text-indigo-700 transition-colors cursor-pointer"
                                                >
                                                    + {tpl.name.split(' (')[0]}
                                                </button>
                                            ))}
                                        </div>
                                    </div>
                                )}
                            </Card>
                        )}
                    </div>
                )}

                {/* SEKME 2: MÜFREDAT ÜNİTE ÖLÇEKLERİ */}
                {activeTab === 'units' && (
                    <div className="space-y-5">
                        <div className="bg-cyan-50/80 border border-cyan-200 rounded-2xl px-4 py-3 flex flex-wrap items-center justify-between gap-2 text-xs text-cyan-900">
                            <span>
                                Müfredattaki her ünite otomatik olarak konu/kazanım takip ölçeği gibi açılır.{' '}
                                <strong>
                                    {selectedClass
                                        ? selectedBranch !== 'all'
                                            ? `${selectedClass.name} - ${selectedBranch} şubesi için açılacak.`
                                            : `${selectedClass.name} tüm şubeler için açılacak (yukarıdan tek şube de seçebilirsiniz).`
                                        : 'Üstten sınıf ve şube seçerek doğrudan ilgili şubeye gidebilirsiniz.'}
                                </strong>
                            </span>
                        </div>

                        {filteredUnitClasses.length > 0 ? (
                            filteredUnitClasses.map((cls) => (
                                <div key={cls.id} className="space-y-3">
                                    <div className="flex items-center gap-2">
                                        <Badge className="bg-slate-900 text-white font-black text-xs px-3 py-1 rounded-xl">
                                            {cls.name}
                                        </Badge>
                                        <span className="text-xs font-semibold text-slate-500">
                                            {cls.courses.length} ders
                                        </span>
                                    </div>

                                    <div className="space-y-3">
                                        {cls.courses.map((course) => (
                                            <Card key={`${cls.id}_${course.id}`} className="bg-white/95 border-slate-200 rounded-2xl shadow-sm overflow-hidden">
                                                <CardHeader className="px-5 py-3.5 bg-slate-50/80 border-b border-slate-200 flex-row items-center justify-between space-y-0">
                                                    <CardTitle className="text-sm sm:text-base font-black text-slate-900 flex items-center gap-2">
                                                        <BookOpen className="w-4 h-4 text-cyan-600 shrink-0" />
                                                        {course.title}
                                                    </CardTitle>
                                                    <span className="text-xs font-bold text-slate-500">
                                                        {course.units.length} Ünite
                                                    </span>
                                                </CardHeader>
                                                <CardContent className="p-4">
                                                    {course.units.length > 0 ? (
                                                        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3">
                                                            {course.units.map((unit) => {
                                                                const branchParam = selectedClass?.id === cls.id ? selectedBranch : 'all';
                                                                return (
                                                                    <Link
                                                                        key={unit.id}
                                                                        href={`/teacher/scales/${unit.id}?type=unit&courseId=${course.id}&branch=${encodeURIComponent(branchParam)}`}
                                                                        className="p-3.5 rounded-xl border border-slate-200 bg-white hover:bg-cyan-50/60 hover:border-cyan-300 transition-all flex items-center justify-between gap-3 group"
                                                                    >
                                                                        <div className="flex items-center gap-2.5 min-w-0">
                                                                            <span className="w-8 h-8 rounded-xl bg-cyan-50 border border-cyan-200 text-cyan-700 flex items-center justify-center shrink-0">
                                                                                <ListChecks className="w-4 h-4" />
                                                                            </span>
                                                                            <span className="font-bold text-xs sm:text-sm text-slate-800 group-hover:text-cyan-800 line-clamp-2">
                                                                                {unit.title}
                                                                            </span>
                                                                        </div>
                                                                        <ChevronRight className="w-4 h-4 text-slate-400 group-hover:text-cyan-700 shrink-0" />
                                                                    </Link>
                                                                );
                                                            })}
                                                        </div>
                                                    ) : (
                                                        <p className="text-xs text-slate-500 text-center py-3">
                                                            Bu derse henüz ünite eklenmemiş.
                                                        </p>
                                                    )}
                                                </CardContent>
                                            </Card>
                                        ))}
                                    </div>
                                </div>
                            ))
                        ) : (
                            <Card className="bg-white/95 border-dashed border-2 border-slate-300 rounded-3xl p-8 text-center">
                                <p className="text-sm font-semibold text-slate-500">Aramanıza uygun ünite bulunamadı.</p>
                            </Card>
                        )}
                    </div>
                )}

                {/* SEKME 3: ŞUBE BAŞARI LİGİ */}
                {activeTab === 'leaderboard' && (
                    <Card className="bg-white/95 border-slate-200 shadow-sm rounded-2xl overflow-hidden">
                        <CardHeader className="bg-amber-50/70 border-b border-amber-100 flex flex-row flex-wrap items-center justify-between gap-3">
                            <div>
                                <CardTitle className="text-slate-900 flex items-center gap-2 text-lg font-black">
                                    <Trophy className="h-5 w-5 text-amber-500" />
                                    Sınıf Düzeyi Başarı Sıralaması
                                </CardTitle>
                                <CardDescription className="text-slate-600 text-xs">
                                    Kontrol listesi türü ölçeklerde değerlendirilen öğrencilerin sınıf bazlı ortalama başarı yüzdeleri.
                                </CardDescription>
                            </div>
                            <Button asChild size="sm" className="bg-emerald-600 hover:bg-emerald-500 text-white font-bold rounded-xl">
                                <Link href="/teacher/scales/students">
                                    <BarChart3 className="w-4 h-4 mr-1.5" /> Öğrenci Bazlı Detaylı Analiz
                                </Link>
                            </Button>
                        </CardHeader>
                        <CardContent className="p-0">
                            {isLoadingScores ? (
                                <div className="p-10 flex justify-center">
                                    <Loader2 className="h-6 w-6 animate-spin text-indigo-600" />
                                </div>
                            ) : branchScores.length > 0 ? (
                                <div className="divide-y divide-slate-100">
                                    {branchScores.map((branch, index) => (
                                        <div
                                            key={branch.branchName}
                                            className="p-4 sm:px-6 flex items-center gap-4 hover:bg-slate-50/80 transition-colors"
                                        >
                                            <div
                                                className={cn(
                                                    'w-9 h-9 rounded-xl flex items-center justify-center text-xs font-black border shrink-0',
                                                    index === 0
                                                        ? 'bg-amber-100 border-amber-300 text-amber-800'
                                                        : index === 1
                                                        ? 'bg-slate-200 border-slate-300 text-slate-700'
                                                        : index === 2
                                                        ? 'bg-orange-100 border-orange-300 text-orange-800'
                                                        : 'bg-slate-50 border-slate-200 text-slate-600'
                                                )}
                                            >
                                                {index + 1}
                                            </div>
                                            <div className="flex-1 min-w-0 space-y-1.5">
                                                <div className="flex items-center justify-between gap-2">
                                                    <div className="flex items-center gap-2 min-w-0">
                                                        <span className="font-bold text-slate-900 text-sm truncate">
                                                            {branch.branchName}
                                                        </span>
                                                        <span className="text-[11px] font-semibold text-slate-500 flex items-center gap-1 shrink-0">
                                                            <Users className="w-3 h-3" /> {branch.studentCount} öğrenci
                                                        </span>
                                                    </div>
                                                    <span className="font-black text-emerald-600 text-sm">
                                                        %{branch.averageSuccess}
                                                    </span>
                                                </div>
                                                <Progress
                                                    value={branch.averageSuccess}
                                                    className="h-2 bg-slate-200"
                                                    indicatorClassName="bg-emerald-500"
                                                />
                                            </div>
                                        </div>
                                    ))}
                                </div>
                            ) : (
                                <div className="p-10 text-center space-y-2">
                                    <p className="text-slate-600 font-semibold text-sm">Henüz sıralama hesaplanacak veri oluşmadı.</p>
                                    <p className="text-slate-400 text-xs">
                                        Kontrol listesi türü ölçeklerde öğrencilere + / - verdikçe başarı sıralaması burada görünür.
                                    </p>
                                </div>
                            )}
                        </CardContent>
                    </Card>
                )}
            </div>

            {/* ÖLÇEK OLUŞTURMA / DÜZENLEME / ÇOĞALTMA PENCERESİ */}
            <ScaleBuilderDialog
                isOpen={isBuilderOpen}
                onOpenChange={setIsBuilderOpen}
                mode={builderMode}
                targetScale={builderTargetScale}
                initialTemplate={builderInitialTemplate}
                allClasses={allClasses}
                allCourses={allCourses}
                templates={templates}
                defaultClassId={selectedClassId === 'all' ? undefined : selectedClassId}
                defaultBranch={selectedBranch}
                isSaving={isSaving}
                onOpenTemplates={() => {
                    setIsBuilderOpen(false);
                    setIsTemplateManagerOpen(true);
                }}
                onSubmit={handleBuilderSubmit}
            />

            {/* ŞABLON YÖNETİMİ PENCERESİ */}
            <TemplateManagerDialog
                isOpen={isTemplateManagerOpen}
                onOpenChange={setIsTemplateManagerOpen}
                templates={templates}
                onSave={handleSaveTemplate}
                onDelete={handleDeleteTemplate}
                onUseTemplate={(tpl) => {
                    setIsTemplateManagerOpen(false);
                    openCreateModal(tpl);
                }}
                isSaving={isSaving}
            />
        </TeacherShell>
    );
}
