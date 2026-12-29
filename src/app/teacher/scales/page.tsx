'use client';

import { useCallback, useEffect, useMemo, useRef, useState, type ReactNode } from 'react';
import Link from 'next/link';
import { Alert, AlertDescription, AlertTitle } from '@/components/ui/alert';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { Input } from '@/components/ui/input';
import { Progress } from '@/components/ui/progress';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select';
import { useToast } from '@/hooks/use-toast';
import { collection, getDocs, orderBy, query } from 'firebase/firestore';
import { db } from '@/lib/firebase';
import { useAuth } from '@/context/auth-context';
import { cn } from '@/lib/utils';
import { TeacherShell } from '@/components/teacher-shell';
import type { ScaleTemplate } from '@/lib/scale-templates';
import type { Course, EvaluationScale, SchoolClass, Unit } from '@/lib/types';
import {
  createScalesForBranches,
  deleteScale,
  deleteScaleTemplate,
  getBranchScaleScores,
  getScaleTemplates,
  getTeacherScales,
  saveScaleTemplate,
  updateScale,
  type BranchScore,
} from './actions';
import {
  SCALE_TYPES,
  SCALE_TYPE_META,
  parseScaleNameParts,
} from './scale-utils';
import {
  ScaleBuilderDialog,
  type ScaleBuilderMode,
  type ScaleBuilderSubmitPayload,
} from './components/scale-builder-dialog';
import { TemplateManagerDialog } from './components/template-manager-dialog';
import {
  ScaleGridCard,
  ScaleListRow,
  ScaleTypeIcon,
  type ScaleViewItem,
} from './components/scale-item-views';
import {
  AlertTriangle,
  ArrowUpDown,
  BarChart3,
  BookOpen,
  BookOpenCheck,
  Check,
  ChevronDown,
  ChevronRight,
  CircleCheck,
  Crown,
  Filter,
  GraduationCap,
  Layers,
  LayoutGrid,
  LayoutTemplate,
  List,
  ListChecks,
  Loader2,
  Medal,
  PlusCircle,
  RefreshCw,
  Rocket,
  RotateCcw,
  Scale as ScaleIcon,
  Search,
  Settings,
  Sparkles,
  Star,
  TrendingUp,
  Trophy,
  UserCheck,
  UserCog,
  Users,
  X,
} from 'lucide-react';

export const dynamic = 'force-dynamic';

type EnrichedCourse = Course & { units: Unit[] };
type EnrichedClass = SchoolClass & { courses: EnrichedCourse[] };
type ActiveTab = 'manual' | 'units' | 'leaderboard';
type ViewMode = 'grid' | 'list';
type TypeFilter = 'all' | EvaluationScale['type'];
type SortOption = 'name-asc' | 'name-desc' | 'criteria-desc' | 'criteria-asc' | 'class-asc';

const WORKSPACE_STORAGE_KEY = 'teacher_scales_workspace_v2';

const SORT_OPTIONS: { value: SortOption; label: string }[] = [
  { value: 'name-asc', label: 'İsme göre (A → Z)' },
  { value: 'name-desc', label: 'İsme göre (Z → A)' },
  { value: 'criteria-desc', label: 'Kriter sayısı (çok → az)' },
  { value: 'criteria-asc', label: 'Kriter sayısı (az → çok)' },
  { value: 'class-asc', label: 'Sınıf / şube sırası' },
];

const CLASS_GRADIENTS = [
  'from-indigo-500 via-purple-500 to-fuchsia-600 shadow-indigo-500/30',
  'from-emerald-500 via-teal-500 to-cyan-600 shadow-teal-500/30',
  'from-violet-500 via-purple-600 to-indigo-600 shadow-violet-500/30',
  'from-amber-500 via-orange-500 to-rose-500 shadow-orange-500/30',
  'from-sky-500 via-blue-500 to-indigo-600 shadow-blue-500/30',
  'from-rose-500 via-pink-500 to-fuchsia-600 shadow-pink-500/30',
];

const TAB_META: {
  id: ActiveTab;
  label: string;
  mobileLabel: string;
  icon: typeof UserCheck;
  activeClass: string;
}[] = [
  {
    id: 'manual',
    label: 'Özel Ölçeklerim',
    mobileLabel: 'Özel',
    icon: UserCheck,
    activeClass: 'bg-indigo-600 text-white shadow-sm',
  },
  {
    id: 'units',
    label: 'Müfredat Üniteleri',
    mobileLabel: 'Üniteler',
    icon: Layers,
    activeClass: 'bg-cyan-600 text-white shadow-sm',
  },
  {
    id: 'leaderboard',
    label: 'Şube Başarı Ligi',
    mobileLabel: 'Başarı Ligi',
    icon: Trophy,
    activeClass: 'bg-amber-500 text-white shadow-sm',
  },
];

function ErrorWithLink({ message }: { message: string }) {
  const urlRegex = /(https?:\/\/[^\s]+)/g;
  const parts = message.split(urlRegex);

  return (
    <Alert variant="destructive" className="whitespace-pre-wrap rounded-2xl border-rose-200 bg-rose-50 text-rose-800">
      <AlertTriangle className="h-4 w-4" />
      <AlertTitle>Hata!</AlertTitle>
      <AlertDescription className="text-rose-700">
        {parts.map((part, index) =>
          urlRegex.test(part) ? (
            <a key={index} href={part} target="_blank" rel="noopener noreferrer" className="font-bold break-all underline">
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

function HeroStat({
  icon,
  label,
  value,
  hint,
  iconClass,
}: {
  icon: ReactNode;
  label: string;
  value: ReactNode;
  hint: string;
  iconClass: string;
}) {
  return (
    <div className="flex min-w-0 flex-col gap-3 rounded-2xl border border-white/80 bg-white/80 p-3.5 shadow-sm backdrop-blur-sm">
      <div className="flex items-start justify-between gap-2">
        <p className="text-[10px] font-black uppercase tracking-[0.12em] text-slate-500">{label}</p>
        <span className={cn('flex h-8 w-8 shrink-0 items-center justify-center rounded-xl border', iconClass)}>
          {icon}
        </span>
      </div>
      <div>
        <p className="text-2xl font-black leading-none tracking-tight text-slate-900">{value}</p>
        <p className="mt-1.5 truncate text-[11px] font-semibold text-slate-500">{hint}</p>
      </div>
    </div>
  );
}

function scoreTone(score: number) {
  if (score >= 85) return { text: 'text-emerald-600', bar: 'bg-emerald-500', soft: 'bg-emerald-50 text-emerald-700 border-emerald-200' };
  if (score >= 70) return { text: 'text-sky-600', bar: 'bg-sky-500', soft: 'bg-sky-50 text-sky-700 border-sky-200' };
  if (score >= 50) return { text: 'text-amber-600', bar: 'bg-amber-500', soft: 'bg-amber-50 text-amber-700 border-amber-200' };
  return { text: 'text-rose-600', bar: 'bg-rose-500', soft: 'bg-rose-50 text-rose-700 border-rose-200' };
}

export default function ScalesPage() {
  const { user } = useAuth();
  const { toast } = useToast();
  const searchInputRef = useRef<HTMLInputElement>(null);

  // Ana veriler
  const [unitBasedData, setUnitBasedData] = useState<EnrichedClass[]>([]);
  const [manualScales, setManualScales] = useState<EvaluationScale[]>([]);
  const [allCourses, setAllCourses] = useState<Course[]>([]);
  const [allClasses, setAllClasses] = useState<SchoolClass[]>([]);
  const [templates, setTemplates] = useState<ScaleTemplate[]>([]);
  const [branchScores, setBranchScores] = useState<BranchScore[]>([]);

  // Durumlar
  const [isLoading, setIsLoading] = useState(true);
  const [isRefreshing, setIsRefreshing] = useState(false);
  const [isLoadingScores, setIsLoadingScores] = useState(true);
  const [isSaving, setIsSaving] = useState(false);
  const [fetchError, setFetchError] = useState<string | null>(null);

  // Çalışma alanı filtreleri
  const [activeTab, setActiveTab] = useState<ActiveTab>('manual');
  const [selectedClassId, setSelectedClassId] = useState<string>('all');
  const [selectedBranch, setSelectedBranch] = useState<string>('all');
  const [typeFilter, setTypeFilter] = useState<TypeFilter>('all');
  const [searchQuery, setSearchQuery] = useState('');
  const [sortBy, setSortBy] = useState<SortOption>('name-asc');
  const [viewMode, setViewMode] = useState<ViewMode>('grid');
  const [onlyPinned, setOnlyPinned] = useState(false);
  const [pinnedIds, setPinnedIds] = useState<string[]>([]);
  const [collapsedClassIds, setCollapsedClassIds] = useState<string[]>([]);
  const [hasLoadedPrefs, setHasLoadedPrefs] = useState(false);

  // Açılan pencereler
  const [isBuilderOpen, setIsBuilderOpen] = useState(false);
  const [builderMode, setBuilderMode] = useState<ScaleBuilderMode>('create');
  const [builderTargetScale, setBuilderTargetScale] = useState<EvaluationScale | null>(null);
  const [builderInitialTemplate, setBuilderInitialTemplate] = useState<ScaleTemplate | null>(null);
  const [isTemplateManagerOpen, setIsTemplateManagerOpen] = useState(false);

  // Kayıtlı çalışma alanı tercihlerini yükle
  useEffect(() => {
    try {
      const raw = localStorage.getItem(WORKSPACE_STORAGE_KEY);
      if (raw) {
        const parsed = JSON.parse(raw);
        if (['manual', 'units', 'leaderboard'].includes(parsed?.activeTab)) setActiveTab(parsed.activeTab);
        if (typeof parsed?.classId === 'string') setSelectedClassId(parsed.classId);
        if (typeof parsed?.branch === 'string') setSelectedBranch(parsed.branch);
        if (parsed?.typeFilter === 'all' || SCALE_TYPES.includes(parsed?.typeFilter)) setTypeFilter(parsed.typeFilter);
        if (SORT_OPTIONS.some((o) => o.value === parsed?.sortBy)) setSortBy(parsed.sortBy);
        if (parsed?.viewMode === 'grid' || parsed?.viewMode === 'list') setViewMode(parsed.viewMode);
        if (typeof parsed?.onlyPinned === 'boolean') setOnlyPinned(parsed.onlyPinned);
        if (Array.isArray(parsed?.pinnedIds)) {
          setPinnedIds(parsed.pinnedIds.filter((id: unknown): id is string => typeof id === 'string'));
        }
      }
    } catch {
      // Yoksay
    }
    setHasLoadedPrefs(true);
  }, []);

  // Tercihleri kaydet
  useEffect(() => {
    if (!hasLoadedPrefs) return;
    try {
      localStorage.setItem(
        WORKSPACE_STORAGE_KEY,
        JSON.stringify({
          activeTab,
          classId: selectedClassId,
          branch: selectedBranch,
          typeFilter,
          sortBy,
          viewMode,
          onlyPinned,
          pinnedIds,
        })
      );
    } catch {
      // Yoksay
    }
  }, [hasLoadedPrefs, activeTab, selectedClassId, selectedBranch, typeFilter, sortBy, viewMode, onlyPinned, pinnedIds]);

  const selectedClass = useMemo(
    () => (selectedClassId === 'all' ? undefined : allClasses.find((c) => c.id === selectedClassId)),
    [allClasses, selectedClassId]
  );

  // Seçili sınıf/şube verileri yüklendikten sonra geçersizse sıfırla
  useEffect(() => {
    if (isLoading) return;
    if (selectedClassId !== 'all' && !allClasses.some((c) => c.id === selectedClassId)) {
      setSelectedClassId('all');
      setSelectedBranch('all');
      return;
    }
    if (selectedClass && selectedBranch !== 'all' && !(selectedClass.branches || []).includes(selectedBranch)) {
      setSelectedBranch('all');
    }
  }, [isLoading, allClasses, selectedClassId, selectedClass, selectedBranch]);

  const courseTitleMap = useMemo(() => {
    const map = new Map<string, string>();
    for (const c of allCourses) map.set(c.id, c.title);
    return map;
  }, [allCourses]);

  const fetchData = useCallback(
    async (options?: { silent?: boolean }) => {
      if (!user) return;
      if (options?.silent) {
        setIsRefreshing(true);
      } else {
        setIsLoading(true);
      }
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
      } finally {
        setIsLoading(false);
        setIsRefreshing(false);
      }
    },
    [user]
  );

  const refreshScores = useCallback(async () => {
    if (!user) return;
    setIsLoadingScores(true);
    try {
      const scores = await getBranchScaleScores();
      setBranchScores(scores || []);
    } catch (error) {
      console.error('Error fetching branch scores:', error);
      setBranchScores([]);
    } finally {
      setIsLoadingScores(false);
    }
  }, [user]);

  useEffect(() => {
    if (!user) return;
    fetchData();
    refreshScores();
  }, [user, fetchData, refreshScores]);

  // Arama kısayolu: "/"
  useEffect(() => {
    const handleKeyDown = (event: KeyboardEvent) => {
      if (event.key !== '/' || event.metaKey || event.ctrlKey || event.altKey) return;
      const target = event.target as HTMLElement | null;
      if (
        target &&
        (target.tagName === 'INPUT' ||
          target.tagName === 'TEXTAREA' ||
          target.tagName === 'SELECT' ||
          target.isContentEditable)
      ) {
        return;
      }
      if (activeTab === 'leaderboard') return;
      event.preventDefault();
      searchInputRef.current?.focus();
    };
    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [activeTab]);

  // Arama yapılırken tüm sınıfları açık tut
  useEffect(() => {
    if (searchQuery.trim()) setCollapsedClassIds([]);
  }, [searchQuery]);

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
          await Promise.all([fetchData({ silent: true }), refreshScores()]);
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
          await Promise.all([fetchData({ silent: true }), refreshScores()]);
          setIsBuilderOpen(false);
          setActiveTab('manual');
          setSelectedClassId(payload.classId);
          setSelectedBranch(payload.branches.length === 1 ? payload.branches[0] : 'all');
          setTypeFilter('all');
          setOnlyPinned(false);
          setSearchQuery('');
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
      setPinnedIds((prev) => prev.filter((id) => id !== scaleId));
      await Promise.all([fetchData({ silent: true }), refreshScores()]);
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

  const togglePin = useCallback((scaleId: string) => {
    setPinnedIds((prev) => (prev.includes(scaleId) ? prev.filter((id) => id !== scaleId) : [...prev, scaleId]));
  }, []);

  // Ölçekleri görünüm için hazırla
  const preparedScales = useMemo<ScaleViewItem[]>(() => {
    const pinnedSet = new Set(pinnedIds);
    return manualScales.map((scale) => ({
      scale,
      parsed: parseScaleNameParts(scale.name),
      courseName: courseTitleMap.get(scale.courseId) || 'Genel Ders',
      isPinned: pinnedSet.has(scale.id),
    }));
  }, [manualScales, courseTitleMap, pinnedIds]);

  // Özet istatistikler
  const stats = useMemo(() => {
    const total = preparedScales.length;
    const totalCriteria = preparedScales.reduce((sum, item) => sum + (item.scale.columns?.length || 0), 0);
    const averageCriteria = total > 0 ? Math.round((totalCriteria / total) * 10) / 10 : 0;
    const classKeys = new Set<string>();
    const branchKeys = new Set<string>();
    const typeCounts: Record<EvaluationScale['type'], number> = { checklist: 0, points: 0, tally: 0 };
    let pinnedCount = 0;

    for (const item of preparedScales) {
      if (typeCounts[item.scale.type] !== undefined) typeCounts[item.scale.type] += 1;
      if (item.isPinned) pinnedCount += 1;
      classKeys.add(item.scale.classId || item.parsed.className || 'genel');
      if (item.parsed.classBranch) branchKeys.add(item.parsed.classBranch);
    }

    const totalStudents = branchScores.reduce((sum, branch) => sum + branch.studentCount, 0);
    const weightedAverage =
      branchScores.length > 0 && totalStudents > 0
        ? Math.round(branchScores.reduce((sum, branch) => sum + branch.averageSuccess * branch.studentCount, 0) / totalStudents)
        : null;

    return {
      total,
      totalCriteria,
      averageCriteria,
      classCount: classKeys.size,
      branchCount: branchKeys.size,
      typeCounts,
      pinnedCount,
      totalStudents,
      weightedAverage,
    };
  }, [preparedScales, branchScores]);

  // Özel ölçekleri filtrele ve sırala
  const filteredScales = useMemo(() => {
    const q = searchQuery.trim().toLocaleLowerCase('tr-TR');
    const filtered = preparedScales.filter((item) => {
      const { scale, parsed, courseName, isPinned } = item;

      if (onlyPinned && !isPinned) return false;

      if (selectedClass) {
        const classMatches = scale.classId === selectedClass.id || parsed.className === selectedClass.name;
        if (!classMatches) return false;
        if (selectedBranch !== 'all' && parsed.branchName !== selectedBranch) return false;
      }
      if (typeFilter !== 'all' && scale.type !== typeFilter) return false;

      if (q) {
        const meta = SCALE_TYPE_META[scale.type] || SCALE_TYPE_META.checklist;
        const haystack = `${scale.name} ${parsed.baseName} ${parsed.classBranch || ''} ${courseName} ${meta.label} ${(scale.columns || [])
          .map((col) => col.name)
          .join(' ')}`.toLocaleLowerCase('tr-TR');
        if (!haystack.includes(q)) return false;
      }
      return true;
    });

    return filtered.sort((a, b) => {
      if (a.isPinned !== b.isPinned) return a.isPinned ? -1 : 1;

      switch (sortBy) {
        case 'name-desc':
          return b.parsed.baseName.localeCompare(a.parsed.baseName, 'tr', { numeric: true });
        case 'criteria-desc': {
          const diff = (b.scale.columns?.length || 0) - (a.scale.columns?.length || 0);
          return diff !== 0 ? diff : a.parsed.baseName.localeCompare(b.parsed.baseName, 'tr', { numeric: true });
        }
        case 'criteria-asc': {
          const diff = (a.scale.columns?.length || 0) - (b.scale.columns?.length || 0);
          return diff !== 0 ? diff : a.parsed.baseName.localeCompare(b.parsed.baseName, 'tr', { numeric: true });
        }
        case 'class-asc': {
          const diff = (a.parsed.classBranch || '').localeCompare(b.parsed.classBranch || '', 'tr', { numeric: true });
          return diff !== 0 ? diff : a.parsed.baseName.localeCompare(b.parsed.baseName, 'tr', { numeric: true });
        }
        default:
          return (
            a.parsed.baseName.localeCompare(b.parsed.baseName, 'tr', { numeric: true }) ||
            (a.parsed.classBranch || '').localeCompare(b.parsed.classBranch || '', 'tr', { numeric: true })
          );
      }
    });
  }, [preparedScales, selectedClass, selectedBranch, typeFilter, onlyPinned, searchQuery, sortBy]);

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
              : course.units.filter((unit) => unit.title.toLocaleLowerCase('tr-TR').includes(q));
            return { ...course, units: matchingUnits };
          })
          .filter((course) => course.units.length > 0),
      }))
      .filter((cls) => cls.courses.length > 0);
  }, [unitBasedData, selectedClass, searchQuery]);

  const totalVisibleUnits = useMemo(
    () =>
      filteredUnitClasses.reduce(
        (acc, cls) => acc + cls.courses.reduce((courseAcc, course) => courseAcc + course.units.length, 0),
        0
      ),
    [filteredUnitClasses]
  );

  const collapsedSet = useMemo(() => new Set(collapsedClassIds), [collapsedClassIds]);
  const allVisibleCollapsed =
    filteredUnitClasses.length > 0 && filteredUnitClasses.every((cls) => collapsedSet.has(cls.id));

  const toggleClassCollapsed = (classId: string) => {
    setCollapsedClassIds((prev) =>
      prev.includes(classId) ? prev.filter((id) => id !== classId) : [...prev, classId]
    );
  };

  const toggleAllClasses = () => {
    if (allVisibleCollapsed) {
      setCollapsedClassIds((prev) => prev.filter((id) => !filteredUnitClasses.some((cls) => cls.id === id)));
    } else {
      setCollapsedClassIds((prev) => Array.from(new Set([...prev, ...filteredUnitClasses.map((cls) => cls.id)])));
    }
  };

  const hasActiveFilter =
    selectedClassId !== 'all' ||
    selectedBranch !== 'all' ||
    typeFilter !== 'all' ||
    onlyPinned ||
    searchQuery.trim() !== '';

  const resetFilters = () => {
    setSelectedClassId('all');
    setSelectedBranch('all');
    setTypeFilter('all');
    setOnlyPinned(false);
    setSearchQuery('');
  };

  const tabCount = (tab: ActiveTab) => {
    if (tab === 'manual') return filteredScales.length;
    if (tab === 'units') return totalVisibleUnits;
    return branchScores.length;
  };

  if (isLoading) {
    return (
      <TeacherShell
        title="Değerlendirme Ölçekleri"
        subtitle="Ölçme ve değerlendirme çalışma alanınız hazırlanıyor..."
        icon={<ScaleIcon className="h-5 w-5 text-white" />}
      >
        <div className="space-y-5">
          <div className="h-64 animate-pulse rounded-3xl border border-indigo-100 bg-white/80" />
          <div className="h-28 animate-pulse rounded-2xl border border-slate-200 bg-white/80" />
          <div className="h-20 animate-pulse rounded-2xl border border-slate-200 bg-white/80" />
          <div className="grid grid-cols-1 gap-4 md:grid-cols-2 xl:grid-cols-3">
            {[0, 1, 2, 3, 4, 5].map((item) => (
              <div key={item} className="h-56 animate-pulse rounded-2xl border border-slate-200 bg-white/80" />
            ))}
          </div>
        </div>
      </TeacherShell>
    );
  }

  return (
    <TeacherShell
      title="Değerlendirme Ölçekleri"
      subtitle="Ölçeklerinizi yönetin, kriterleri düzenleyin ve öğrencileri tek ekrandan değerlendirin."
      badge={`${manualScales.length} Özel Ölçek`}
      icon={<ScaleIcon className="h-5 w-5 text-white" />}
      rightActions={
        <div className="flex flex-wrap items-center gap-2">
          <Button
            size="sm"
            onClick={() => openCreateModal(null)}
            className="h-10 touch-manipulation rounded-xl bg-gradient-to-r from-indigo-600 via-violet-600 to-fuchsia-600 px-3.5 font-bold text-white shadow-md shadow-indigo-500/20 hover:brightness-105 cursor-pointer focus-visible:outline-none focus-visible:ring-4 focus-visible:ring-amber-400"
          >
            <PlusCircle className="mr-1.5 h-4 w-4" /> Yeni Ölçek
          </Button>
          <Button
            size="sm"
            variant="outline"
            onClick={() => setIsTemplateManagerOpen(true)}
            className="h-10 touch-manipulation rounded-xl border-slate-200 bg-white font-semibold text-slate-700 hover:bg-slate-50 cursor-pointer focus-visible:outline-none focus-visible:ring-4 focus-visible:ring-amber-400"
          >
            <Settings className="mr-1.5 h-4 w-4 text-indigo-600" /> Şablonlar ({templates.length})
          </Button>
          <Button
            asChild
            size="sm"
            variant="outline"
            className="h-10 touch-manipulation rounded-xl border-slate-200 bg-white font-semibold text-slate-700 hover:bg-slate-50 focus-visible:outline-none focus-visible:ring-4 focus-visible:ring-amber-400"
          >
            <Link href="/teacher/scales/students">
              <BarChart3 className="mr-1.5 h-4 w-4 text-emerald-600" /> Öğrenci Analizi
            </Link>
          </Button>
          <Button
            asChild
            size="sm"
            variant="outline"
            className="h-10 touch-manipulation rounded-xl border-slate-200 bg-white font-semibold text-slate-700 hover:bg-slate-50 focus-visible:outline-none focus-visible:ring-4 focus-visible:ring-amber-400"
          >
            <Link href="/teacher/quran-tracker">
              <BookOpen className="mr-1.5 h-4 w-4 text-teal-600" /> Kur&apos;an Takibi
            </Link>
          </Button>
          <Button
            asChild
            size="sm"
            variant="outline"
            className="h-10 touch-manipulation rounded-xl border-slate-200 bg-white font-semibold text-slate-700 hover:bg-slate-50 focus-visible:outline-none focus-visible:ring-4 focus-visible:ring-amber-400"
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

        {/* ÖLÇME & DEĞERLENDİRME ÖZET PANOSU */}
        <section className="relative overflow-hidden rounded-3xl border border-indigo-200/70 bg-white shadow-sm">
          <div className="pointer-events-none absolute inset-0 bg-[radial-gradient(circle_at_top_left,rgba(99,102,241,0.16),transparent_42%),radial-gradient(circle_at_bottom_right,rgba(14,165,233,0.14),transparent_42%)]" />
          <div className="relative grid gap-6 p-5 sm:p-6 xl:grid-cols-[minmax(0,1.05fr)_minmax(0,1fr)] xl:p-7">
            <div className="flex flex-col justify-between gap-5">
              <div className="space-y-3">
                <div className="inline-flex items-center gap-2 rounded-full border border-indigo-200 bg-white/80 px-3 py-1 text-[10px] font-black uppercase tracking-[0.14em] text-indigo-700">
                  <Sparkles className="h-3.5 w-3.5" /> Ölçme & Değerlendirme Merkezi
                </div>
                <h2 className="max-w-xl text-xl font-black leading-tight tracking-tight text-slate-900 sm:text-2xl">
                  Ölçekleriniz tek panelde, değerlendirme bir tık uzağınızda.
                </h2>
                <p className="max-w-xl text-xs font-medium leading-relaxed text-slate-600 sm:text-sm">
                  Kriterleri yönetin, hazır şablonlarla hızlı başlayın, müfredat ünitelerini takip edin ve öğrenci
                  sonuçlarını anında görün.
                </p>
              </div>

              <div className="flex flex-wrap items-center gap-2">
                <Button
                  type="button"
                  onClick={() => openCreateModal(null)}
                  className="h-10 rounded-xl bg-indigo-600 px-4 text-xs font-bold text-white shadow-sm hover:bg-indigo-500 cursor-pointer sm:text-sm"
                >
                  <PlusCircle className="mr-1.5 h-4 w-4" /> Yeni Ölçek Oluştur
                </Button>
                <Button
                  type="button"
                  variant="outline"
                  onClick={() => setIsTemplateManagerOpen(true)}
                  className="h-10 rounded-xl border-slate-200 bg-white/90 px-4 text-xs font-bold text-slate-700 hover:bg-white cursor-pointer sm:text-sm"
                >
                  <LayoutTemplate className="mr-1.5 h-4 w-4 text-indigo-600" /> Şablon Kütüphanesi
                </Button>
                <Button
                  asChild
                  variant="ghost"
                  className="h-10 rounded-xl px-3 text-xs font-bold text-slate-600 hover:bg-white/80 hover:text-slate-900 sm:text-sm"
                >
                  <Link href="/teacher/scales/students">
                    <BarChart3 className="mr-1.5 h-4 w-4 text-emerald-600" /> Analizler
                  </Link>
                </Button>
              </div>
            </div>

            <div className="grid grid-cols-2 gap-2.5 sm:gap-3">
              <HeroStat
                icon={<ScaleIcon className="h-4 w-4" />}
                label="Özel Ölçek"
                value={stats.total}
                hint={stats.total > 0 ? `${stats.classCount} sınıf / grupta aktif` : 'Henüz ölçek oluşturulmadı'}
                iconClass="border-indigo-100 bg-indigo-50 text-indigo-700"
              />
              <HeroStat
                icon={<ListChecks className="h-4 w-4" />}
                label="Toplam Kriter"
                value={stats.totalCriteria}
                hint={stats.total > 0 ? `Ölçek başına ort. ${stats.averageCriteria}` : 'Kriterler burada sayılır'}
                iconClass="border-emerald-100 bg-emerald-50 text-emerald-700"
              />
              <HeroStat
                icon={<Users className="h-4 w-4" />}
                label="Kapsanan Şube"
                value={stats.branchCount}
                hint={`${allClasses.length} sınıf tanımlı`}
                iconClass="border-sky-100 bg-sky-50 text-sky-700"
              />
              <HeroStat
                icon={<TrendingUp className="h-4 w-4" />}
                label="Lig Ortalaması"
                value={stats.weightedAverage !== null ? `%${stats.weightedAverage}` : '—'}
                hint={
                  stats.totalStudents > 0
                    ? `${stats.totalStudents} öğrenci değerlendirmesi`
                    : 'Kontrol listeleriyle oluşur'
                }
                iconClass="border-amber-100 bg-amber-50 text-amber-700"
              />
            </div>
          </div>

          <div className="relative flex flex-col gap-3 border-t border-indigo-100/80 bg-white/70 px-5 py-3.5 backdrop-blur sm:px-6 xl:flex-row xl:items-center xl:justify-between xl:px-7">
            <div className="flex flex-wrap items-center gap-2">
              <span className="text-[10px] font-black uppercase tracking-[0.12em] text-slate-500">Tür Dağılımı</span>
              {SCALE_TYPES.map((typeKey) => {
                const meta = SCALE_TYPE_META[typeKey];
                return (
                  <span
                    key={typeKey}
                    className={cn(
                      'inline-flex items-center gap-1.5 rounded-lg border px-2 py-0.5 text-[11px] font-bold',
                      meta.badgeClass
                    )}
                  >
                    <span className={cn('h-1.5 w-1.5 rounded-full', meta.accentDotClass)} />
                    {meta.label}
                    <span className="font-black">{stats.typeCounts[typeKey]}</span>
                  </span>
                );
              })}
            </div>
            <div className="flex h-2 min-w-[180px] flex-1 overflow-hidden rounded-full bg-slate-100">
              {stats.total > 0 ? (
                SCALE_TYPES.map((typeKey) => {
                  const count = stats.typeCounts[typeKey];
                  if (count === 0) return null;
                  const meta = SCALE_TYPE_META[typeKey];
                  return (
                    <div
                      key={typeKey}
                      className={cn('h-full bg-gradient-to-r transition-all', meta.gradientClass)}
                      style={{ width: `${(count / stats.total) * 100}%` }}
                      title={`${meta.label}: ${count}`}
                    />
                  );
                })
              ) : (
                <div className="h-full w-full bg-slate-100" />
              )}
            </div>
          </div>
        </section>

        {/* HIZLI ŞABLONLAR */}
        {templates.length > 0 && (
          <section className="rounded-2xl border border-slate-200 bg-white/95 p-4 shadow-sm">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div className="flex items-center gap-2.5">
                <span className="flex h-9 w-9 items-center justify-center rounded-xl border border-violet-200 bg-violet-50 text-violet-700">
                  <Rocket className="h-4 w-4" />
                </span>
                <div>
                  <p className="text-sm font-black text-slate-900">Hızlı Başla</p>
                  <p className="text-[11px] font-semibold text-slate-500">
                    Hazır şablonlardan birini seçin, sınıf ve şubeyi belirleyip saniyeler içinde ölçeği açın.
                  </p>
                </div>
              </div>
              <Button
                type="button"
                size="sm"
                variant="ghost"
                onClick={() => setIsTemplateManagerOpen(true)}
                className="h-8 rounded-xl text-xs font-bold text-indigo-700 hover:bg-indigo-50 cursor-pointer"
              >
                Şablonları Yönet <ChevronRight className="ml-1 h-3.5 w-3.5" />
              </Button>
            </div>

            <div className="mt-3 flex gap-2.5 overflow-x-auto pb-1 [scrollbar-width:thin]">
              {templates.slice(0, 6).map((tpl) => {
                const meta = SCALE_TYPE_META[tpl.type];
                return (
                  <button
                    key={tpl.id}
                    type="button"
                    onClick={() => openCreateModal(tpl)}
                    className="group min-w-[230px] max-w-[290px] flex-1 rounded-2xl border border-slate-200 bg-slate-50/70 p-3 text-left transition-all hover:-translate-y-0.5 hover:border-indigo-300 hover:bg-white hover:shadow-sm cursor-pointer"
                    title={`${tpl.name} şablonuyla yeni ölçek oluştur`}
                  >
                    <div className="flex items-start justify-between gap-2">
                      <span className={cn('flex h-8 w-8 items-center justify-center rounded-xl border', meta.iconBoxClass)}>
                        <ScaleTypeIcon type={tpl.type} className="h-4 w-4" />
                      </span>
                      <Badge variant="outline" className="rounded-lg border-slate-200 bg-white px-1.5 py-0 text-[10px] font-bold text-slate-600">
                        {tpl.columns?.length || 0} kriter
                      </Badge>
                    </div>
                    <p className="mt-2 line-clamp-2 text-xs font-black leading-snug text-slate-900 transition-colors group-hover:text-indigo-700">
                      {tpl.name.split(' (')[0]}
                    </p>
                    <p className="mt-1 line-clamp-1 text-[11px] font-medium text-slate-500">
                      {meta.label}
                      {tpl.description ? ` · ${tpl.description}` : ''}
                    </p>
                  </button>
                );
              })}
              {templates.length > 6 && (
                <button
                  type="button"
                  onClick={() => setIsTemplateManagerOpen(true)}
                  className="flex min-w-[150px] items-center justify-center rounded-2xl border border-dashed border-indigo-200 bg-indigo-50/40 p-3 text-xs font-black text-indigo-700 transition-colors hover:bg-indigo-50 cursor-pointer"
                >
                  Tüm Şablonlar ({templates.length}) <ChevronRight className="ml-1 h-3.5 w-3.5" />
                </button>
              )}
            </div>
          </section>
        )}

        {/* ÇALIŞMA ALANI: SEKMELER + FİLTRELER */}
        <Card className="overflow-hidden rounded-2xl border-slate-200 bg-white/95 shadow-sm">
          <CardContent className="p-0">
            <div className="flex flex-col gap-3 border-b border-slate-100 p-4 xl:flex-row xl:items-center xl:justify-between">
              <div className="inline-flex w-fit flex-wrap items-center gap-1.5 rounded-2xl border border-slate-200 bg-slate-50 p-1.5">
                {TAB_META.map((tab) => {
                  const Icon = tab.icon;
                  const active = activeTab === tab.id;
                  const count = tabCount(tab.id);
                  return (
                    <button
                      key={tab.id}
                      type="button"
                      onClick={() => setActiveTab(tab.id)}
                      aria-pressed={active}
                      className={cn(
                        'flex min-h-[48px] touch-manipulation items-center gap-1.5 rounded-xl px-3 py-2 text-xs font-black transition-all cursor-pointer active:scale-[0.98] focus-visible:outline-none focus-visible:ring-4 focus-visible:ring-amber-400 sm:gap-2 sm:px-4 sm:text-sm',
                        active ? tab.activeClass : 'text-slate-600 hover:bg-white hover:text-slate-900'
                      )}
                    >
                      <Icon className="h-4 w-4 shrink-0" />
                      <span className="hidden sm:inline">{tab.label}</span>
                      <span className="sm:hidden">{tab.mobileLabel}</span>
                      <span
                        className={cn(
                          'rounded-md px-1.5 py-0 text-[10px] font-black',
                          active ? 'bg-white/20 text-white' : 'bg-slate-200 text-slate-700'
                        )}
                      >
                        {count}
                      </span>
                    </button>
                  );
                })}
              </div>

              {activeTab !== 'leaderboard' && (
                <div className="relative w-full xl:w-80">
                  <Search className="absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400" />
                  <Input
                    ref={searchInputRef}
                    value={searchQuery}
                    onChange={(e) => setSearchQuery(e.target.value)}
                    placeholder={
                      activeTab === 'manual' ? 'Ölçek, ders veya kriter ara...' : 'Ders veya ünite ara...'
                    }
                    className="h-11 touch-manipulation rounded-xl border-slate-200 bg-slate-50 pl-9 pr-10 text-xs font-semibold focus-visible:bg-white sm:text-sm"
                    aria-label={activeTab === 'manual' ? 'Ölçek ara' : 'Ünite ara'}
                  />
                  {searchQuery ? (
                    <button
                      type="button"
                      onClick={() => setSearchQuery('')}
                      className="absolute right-2 top-1/2 flex h-8 w-8 -translate-y-1/2 touch-manipulation items-center justify-center rounded-lg text-slate-400 hover:bg-slate-100 hover:text-slate-700 cursor-pointer"
                      aria-label="Aramayı temizle"
                    >
                      <X className="h-3.5 w-3.5" />
                    </button>
                  ) : (
                    <kbd className="pointer-events-none absolute right-2.5 top-1/2 hidden -translate-y-1/2 rounded-md border border-slate-200 bg-white px-1.5 py-0.5 text-[10px] font-bold text-slate-400 sm:inline-flex">
                      /
                    </kbd>
                  )}
                </div>
              )}
            </div>

            {activeTab !== 'leaderboard' && (
              <section
                aria-label="Sınıf ve şube seçimi"
                className="relative overflow-hidden border-b border-slate-100 bg-gradient-to-br from-white via-slate-50/70 to-indigo-50/40 p-4 sm:p-5"
              >
                <span
                  aria-hidden
                  className="pointer-events-none absolute inset-x-0 top-0 h-1.5 bg-gradient-to-r from-indigo-500 via-fuchsia-500 to-amber-400"
                />

                <div className="space-y-4">
                  <div className="flex flex-wrap items-center justify-between gap-3">
                    <div className="flex items-center gap-3">
                      <span className="flex h-11 w-11 shrink-0 items-center justify-center rounded-2xl bg-gradient-to-br from-indigo-500 via-purple-500 to-fuchsia-600 text-white shadow-lg shadow-indigo-500/30 ring-1 ring-white/25">
                        <GraduationCap className="h-5 w-5" />
                      </span>
                      <div>
                        <h2 className="font-headline text-base font-black tracking-tight text-slate-900 sm:text-lg">
                          Sınıf &amp; Şube Hızlı Seçimi
                        </h2>
                        <p className="text-xs font-medium text-slate-500 sm:text-sm">
                          Akıllı tahtada tek dokunuşla sınıf ve şube seçin; ölçekler ve üniteler anında filtrelensin.
                        </p>
                      </div>
                    </div>

                    <div
                      aria-live="polite"
                      className="inline-flex min-h-[44px] max-w-full items-center gap-2 rounded-2xl border border-emerald-300 bg-gradient-to-r from-emerald-500 to-teal-500 px-4 text-xs font-extrabold text-white shadow-md shadow-emerald-900/15 sm:text-sm"
                    >
                      <Check className="h-4 w-4 shrink-0" />
                      <span className="truncate">
                        {selectedClass
                          ? `${selectedClass.name}${selectedBranch !== 'all' ? ` · ${selectedBranch} Şubesi` : ' · Tüm Şubeler'}`
                          : 'Tüm Sınıflar · Tüm Şubeler'}
                      </span>
                    </div>
                  </div>

                  <div className="space-y-4">
                    {/* 1. Sınıf */}
                    <div className="space-y-2.5">
                      <div className="flex flex-wrap items-center justify-between gap-2">
                        <div className="flex items-center gap-2">
                          <span className="flex h-6 w-6 items-center justify-center rounded-full bg-indigo-600 text-[11px] font-black text-white shadow-sm">
                            1
                          </span>
                          <span className="text-xs font-extrabold uppercase tracking-wider text-indigo-700">
                            Sınıf Seçin
                          </span>
                        </div>
                        <span className="text-[11px] font-bold text-slate-500">{allClasses.length} sınıf tanımlı</span>
                      </div>

                      {allClasses.length === 0 ? (
                        <div className="flex min-h-[64px] items-center justify-center rounded-2xl border-2 border-dashed border-slate-200 px-4 text-center text-sm font-bold text-slate-400">
                          Kayıtlı sınıf bulunamadı
                        </div>
                      ) : (
                        <div
                          role="group"
                          aria-label="Sınıf seçimi"
                          className="grid grid-cols-2 gap-2.5 sm:grid-cols-4 xl:grid-cols-6"
                        >
                          <button
                            type="button"
                            onClick={() => {
                              setSelectedClassId('all');
                              setSelectedBranch('all');
                            }}
                            aria-pressed={selectedClassId === 'all'}
                            className={cn(
                              'inline-flex min-h-[64px] w-full touch-manipulation items-center justify-center gap-2.5 rounded-2xl border-2 border-b-4 px-4 text-base font-black transition-all duration-200 active:translate-y-[2px] active:scale-[0.98] focus-visible:outline-none focus-visible:ring-4 focus-visible:ring-amber-400 sm:text-lg',
                              selectedClassId === 'all'
                                ? 'border-transparent border-b-black/20 bg-gradient-to-br from-slate-800 via-slate-900 to-indigo-950 text-white shadow-lg shadow-slate-900/25'
                                : 'border-slate-200 border-b-slate-300 bg-white text-slate-800 hover:border-indigo-300 hover:bg-indigo-50/70'
                            )}
                          >
                            {selectedClassId === 'all' && (
                              <span className="flex h-7 w-7 items-center justify-center rounded-lg bg-white/20">
                                <Check className="h-4 w-4" />
                              </span>
                            )}
                            Tüm Sınıflar
                          </button>

                          {allClasses.map((cls, index) => {
                            const active = selectedClassId === cls.id;
                            return (
                              <button
                                key={cls.id}
                                type="button"
                                onClick={() => {
                                  setSelectedClassId(cls.id);
                                  setSelectedBranch('all');
                                }}
                                aria-pressed={active}
                                className={cn(
                                  'inline-flex min-h-[64px] w-full touch-manipulation items-center justify-center gap-2.5 rounded-2xl border-2 border-b-4 px-4 text-lg font-black transition-all duration-200 active:translate-y-[2px] active:scale-[0.98] focus-visible:outline-none focus-visible:ring-4 focus-visible:ring-amber-400 sm:text-xl',
                                  active
                                    ? cn(
                                        'border-transparent border-b-black/20 bg-gradient-to-br text-white shadow-lg',
                                        CLASS_GRADIENTS[index % CLASS_GRADIENTS.length]
                                      )
                                    : 'border-slate-200 border-b-slate-300 bg-white text-slate-800 hover:border-indigo-300 hover:bg-indigo-50/70'
                                )}
                              >
                                {active && (
                                  <span className="flex h-7 w-7 items-center justify-center rounded-lg bg-white/25">
                                    <Check className="h-4 w-4" />
                                  </span>
                                )}
                                {cls.name}
                              </button>
                            );
                          })}
                        </div>
                      )}
                    </div>

                    {/* 2. Şube */}
                    <div className="space-y-2.5 border-t border-slate-200/70 pt-4">
                      <div className="flex flex-wrap items-center justify-between gap-2">
                        <div className="flex items-center gap-2">
                          <span className="flex h-6 w-6 items-center justify-center rounded-full bg-fuchsia-600 text-[11px] font-black text-white shadow-sm">
                            2
                          </span>
                          <span className="text-xs font-extrabold uppercase tracking-wider text-fuchsia-700">
                            Şube Seçin
                          </span>
                        </div>
                        {selectedClass && (selectedClass.branches || []).length > 0 && (
                          <span className="text-[11px] font-bold text-slate-500">
                            {(selectedClass.branches || []).length} şube
                          </span>
                        )}
                      </div>

                      {!selectedClass ? (
                        <div className="flex min-h-[60px] items-center justify-center gap-2 rounded-2xl border-2 border-dashed border-slate-200 px-4 text-center text-sm font-bold text-slate-400">
                          <Layers className="h-4 w-4 shrink-0" />
                          Şube filtresi için yukarıdan bir sınıf seçin
                        </div>
                      ) : (selectedClass.branches || []).length > 0 ? (
                        <div
                          role="group"
                          aria-label="Şube seçimi"
                          className="grid grid-cols-2 gap-2.5 sm:grid-cols-3 lg:grid-cols-5"
                        >
                          <button
                            type="button"
                            onClick={() => setSelectedBranch('all')}
                            aria-pressed={selectedBranch === 'all'}
                            className={cn(
                              'inline-flex min-h-[60px] w-full touch-manipulation items-center justify-center gap-2 rounded-2xl border-2 border-b-4 px-3 text-base font-black transition-all duration-200 active:translate-y-[2px] active:scale-[0.98] focus-visible:outline-none focus-visible:ring-4 focus-visible:ring-amber-400',
                              selectedBranch === 'all'
                                ? 'border-transparent border-b-black/20 bg-gradient-to-r from-indigo-600 via-fuchsia-600 to-fuchsia-500 text-white shadow-lg shadow-fuchsia-500/25'
                                : 'border-slate-200 border-b-slate-300 bg-white text-slate-800 hover:border-fuchsia-300 hover:bg-fuchsia-50/70'
                            )}
                          >
                            <Users className="h-5 w-5" />
                            Tüm Şubeler
                          </button>

                          {(selectedClass.branches || []).map((branch) => {
                            const active = selectedBranch === branch;
                            return (
                              <button
                                key={branch}
                                type="button"
                                onClick={() => setSelectedBranch(branch)}
                                aria-pressed={active}
                                className={cn(
                                  'inline-flex min-h-[60px] w-full touch-manipulation items-center justify-center gap-2 rounded-2xl border-2 border-b-4 px-3 text-base font-black transition-all duration-200 active:translate-y-[2px] active:scale-[0.98] focus-visible:outline-none focus-visible:ring-4 focus-visible:ring-amber-400',
                                  active
                                    ? 'border-transparent border-b-black/20 bg-gradient-to-r from-indigo-600 via-fuchsia-600 to-fuchsia-500 text-white shadow-lg shadow-fuchsia-500/25'
                                    : 'border-slate-200 border-b-slate-300 bg-white text-slate-800 hover:border-fuchsia-300 hover:bg-fuchsia-50/70'
                                )}
                              >
                                {active && <Check className="h-5 w-5" />}
                                {branch} Şubesi
                              </button>
                            );
                          })}
                        </div>
                      ) : (
                        <div className="flex min-h-[60px] items-center justify-center gap-2 rounded-2xl border-2 border-dashed border-emerald-300 bg-emerald-50/60 px-4 text-center text-sm font-bold text-emerald-700">
                          <Check className="h-4 w-4 shrink-0" /> Bu sınıfta şube ayrımı yok — tüm öğrenciler seçildi
                        </div>
                      )}
                    </div>
                  </div>

                  {/* Gelişmiş filtreler */}
                  {activeTab === 'manual' && (
                    <div className="flex flex-wrap items-center justify-between gap-3 border-t border-slate-200/70 pt-3.5">
                      <div className="flex flex-wrap items-center gap-2">
                        <span className="flex shrink-0 items-center gap-1.5 text-[10px] font-black uppercase tracking-wider text-slate-500">
                          <Filter className="h-3.5 w-3.5" /> Tür
                        </span>
                        <div className="flex flex-wrap items-center gap-1.5" role="group" aria-label="Ölçek türü">
                          <button
                            type="button"
                            onClick={() => setTypeFilter('all')}
                            aria-pressed={typeFilter === 'all'}
                            className={cn(
                              'inline-flex min-h-[44px] touch-manipulation items-center rounded-xl border px-3.5 text-xs font-bold transition-colors cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-amber-400',
                              typeFilter === 'all'
                                ? 'border-indigo-300 bg-indigo-50 text-indigo-700'
                                : 'border-slate-200 bg-white text-slate-600 hover:bg-slate-50'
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
                                aria-pressed={active}
                                className={cn(
                                  'inline-flex min-h-[44px] touch-manipulation items-center rounded-xl border px-3.5 text-xs font-bold transition-colors cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-amber-400',
                                  active
                                    ? meta.activeButtonClass
                                    : 'border-slate-200 bg-white text-slate-600 hover:bg-slate-50'
                                )}
                              >
                                {meta.label}
                              </button>
                            );
                          })}
                        </div>
                      </div>

                      <div className="flex flex-wrap items-center gap-2">
                        <button
                          type="button"
                          onClick={() => setOnlyPinned((prev) => !prev)}
                          className={cn(
                            'inline-flex h-10 touch-manipulation items-center gap-1.5 rounded-xl border px-3 text-xs font-bold transition-all cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-amber-400',
                            onlyPinned
                              ? 'border-amber-300 bg-amber-50 text-amber-700 shadow-xs'
                              : 'border-slate-200 bg-white text-slate-600 hover:bg-amber-50/60 hover:text-amber-700'
                          )}
                          title="Yalnızca sık kullanılan ölçekleri göster"
                          aria-pressed={onlyPinned}
                        >
                          <Star className={cn('h-3.5 w-3.5', onlyPinned && 'fill-amber-400 text-amber-500')} />
                          Sık Kullanılan
                          {stats.pinnedCount > 0 && (
                            <span className="rounded-md bg-amber-100 px-1.5 text-[10px] font-black text-amber-800">
                              {stats.pinnedCount}
                            </span>
                          )}
                        </button>

                        <Select value={sortBy} onValueChange={(value) => setSortBy(value as SortOption)}>
                          <SelectTrigger className="h-10 w-[190px] rounded-xl border-slate-200 bg-white text-xs font-bold text-slate-700">
                            <ArrowUpDown className="mr-1.5 h-3.5 w-3.5 text-slate-400" />
                            <SelectValue placeholder="Sıralama" />
                          </SelectTrigger>
                          <SelectContent className="rounded-xl border-slate-200 bg-white text-slate-900">
                            {SORT_OPTIONS.map((option) => (
                              <SelectItem key={option.value} value={option.value} className="text-xs font-semibold">
                                {option.label}
                              </SelectItem>
                            ))}
                          </SelectContent>
                        </Select>

                        <div className="inline-flex items-center gap-0.5 rounded-xl border border-slate-200 bg-white p-1">
                          <button
                            type="button"
                            onClick={() => setViewMode('grid')}
                            className={cn(
                              'flex h-8 w-9 touch-manipulation items-center justify-center rounded-lg transition-colors cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-amber-400',
                              viewMode === 'grid'
                                ? 'bg-indigo-600 text-white shadow-xs'
                                : 'text-slate-400 hover:bg-slate-100 hover:text-slate-700'
                            )}
                            title="Kart görünümü"
                            aria-label="Kart görünümü"
                            aria-pressed={viewMode === 'grid'}
                          >
                            <LayoutGrid className="h-4 w-4" />
                          </button>
                          <button
                            type="button"
                            onClick={() => setViewMode('list')}
                            className={cn(
                              'flex h-8 w-9 touch-manipulation items-center justify-center rounded-lg transition-colors cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-amber-400',
                              viewMode === 'list'
                                ? 'bg-indigo-600 text-white shadow-xs'
                                : 'text-slate-400 hover:bg-slate-100 hover:text-slate-700'
                            )}
                            title="Liste görünümü"
                            aria-label="Liste görünümü"
                            aria-pressed={viewMode === 'list'}
                          >
                            <List className="h-4 w-4" />
                          </button>
                        </div>

                        {hasActiveFilter && (
                          <Button
                            type="button"
                            size="sm"
                            variant="ghost"
                            onClick={resetFilters}
                            className="h-10 rounded-xl px-3 text-xs font-bold text-slate-500 hover:text-slate-900 cursor-pointer"
                          >
                            <RotateCcw className="mr-1.5 h-3.5 w-3.5" /> Sıfırla
                          </Button>
                        )}
                      </div>
                    </div>
                  )}
                </div>
              </section>
            )}
          </CardContent>
        </Card>

        {/* SEKME 1: ÖZEL ÖLÇEKLERİM */}
        {activeTab === 'manual' && (
          <div className="space-y-3">
            <div className="flex flex-wrap items-center justify-between gap-2 px-1">
              <p className="text-xs font-bold text-slate-500">
                <span className="text-slate-900">{filteredScales.length}</span> ölçek gösteriliyor
                {filteredScales.length !== manualScales.length && (
                  <span> · toplam {manualScales.length}</span>
                )}
                {stats.pinnedCount > 0 && (
                  <span className="ml-2 inline-flex items-center gap-1 text-amber-700">
                    <Star className="h-3 w-3 fill-amber-400 text-amber-500" /> {stats.pinnedCount} sık kullanılan
                  </span>
                )}
              </p>
              {isRefreshing && (
                <span className="inline-flex items-center gap-1.5 text-[11px] font-bold text-indigo-600">
                  <RefreshCw className="h-3.5 w-3.5 animate-spin" /> Güncelleniyor...
                </span>
              )}
            </div>

            {filteredScales.length > 0 ? (
              viewMode === 'grid' ? (
                <div className="grid grid-cols-1 gap-4 md:grid-cols-2 xl:grid-cols-3">
                  {filteredScales.map((item) => (
                    <ScaleGridCard
                      key={item.scale.id}
                      item={item}
                      onEdit={openEditModal}
                      onDuplicate={openDuplicateModal}
                      onDelete={handleDeleteScale}
                      onTogglePin={togglePin}
                    />
                  ))}
                </div>
              ) : (
                <div className="space-y-2.5">
                  {filteredScales.map((item) => (
                    <ScaleListRow
                      key={item.scale.id}
                      item={item}
                      onEdit={openEditModal}
                      onDuplicate={openDuplicateModal}
                      onDelete={handleDeleteScale}
                      onTogglePin={togglePin}
                    />
                  ))}
                </div>
              )
            ) : preparedScales.length === 0 ? (
              <Card className="overflow-hidden rounded-3xl border-2 border-dashed border-indigo-200 bg-white/95">
                <CardContent className="space-y-6 p-6 text-center sm:p-9">
                  <div className="mx-auto flex h-16 w-16 items-center justify-center rounded-2xl border border-indigo-200 bg-indigo-50 text-indigo-600">
                    <ScaleIcon className="h-8 w-8" />
                  </div>
                  <div className="mx-auto max-w-lg space-y-1.5">
                    <h3 className="text-lg font-black text-slate-900">İlk ölçeğinizi birkaç adımda hazırlayın</h3>
                    <p className="text-xs font-medium text-slate-500 sm:text-sm">
                      Hazır bir şablonla başlayın ya da kendi kriterlerinizi oluşturup sınıfınıza ve şubelerinize
                      saniyeler içinde tanımlayın.
                    </p>
                  </div>

                  <div className="mx-auto grid max-w-3xl grid-cols-1 gap-3 text-left sm:grid-cols-3">
                    {[
                      {
                        step: '1',
                        title: 'Şablon seçin',
                        text: 'Hazır şablonlardan başlayın veya boş bir ölçek açın.',
                        icon: LayoutTemplate,
                      },
                      {
                        step: '2',
                        title: 'Sınıfı belirleyin',
                        text: 'Sınıf, şube, ders ve kriterleri tek ekranda düzenleyin.',
                        icon: GraduationCap,
                      },
                      {
                        step: '3',
                        title: 'Değerlendirin',
                        text: '+ / - veya puanlayın; sonuçları anında takip edin.',
                        icon: CircleCheck,
                      },
                    ].map(({ step, title, text, icon: Icon }) => (
                      <div key={step} className="rounded-2xl border border-slate-200 bg-slate-50/70 p-4">
                        <div className="flex items-center gap-2">
                          <span className="flex h-8 w-8 items-center justify-center rounded-xl border border-indigo-200 bg-white text-indigo-600">
                            <Icon className="h-4 w-4" />
                          </span>
                          <span className="text-[10px] font-black uppercase tracking-wider text-slate-400">
                            Adım {step}
                          </span>
                        </div>
                        <p className="mt-2.5 text-sm font-black text-slate-900">{title}</p>
                        <p className="mt-0.5 text-xs font-medium leading-relaxed text-slate-500">{text}</p>
                      </div>
                    ))}
                  </div>

                  <div className="flex flex-wrap items-center justify-center gap-2">
                    <Button
                      type="button"
                      onClick={() => openCreateModal(null)}
                      className="h-10 rounded-xl bg-indigo-600 px-4 text-sm font-bold text-white hover:bg-indigo-500 cursor-pointer"
                    >
                      <PlusCircle className="mr-1.5 h-4 w-4" /> Yeni Ölçek Oluştur
                    </Button>
                    <Button
                      type="button"
                      variant="outline"
                      onClick={() => setIsTemplateManagerOpen(true)}
                      className="h-10 rounded-xl border-slate-200 bg-white text-sm font-bold text-slate-700 cursor-pointer"
                    >
                      <LayoutTemplate className="mr-1.5 h-4 w-4 text-indigo-600" /> Şablonları İncele
                    </Button>
                  </div>
                </CardContent>
              </Card>
            ) : (
              <Card className="rounded-3xl border-2 border-dashed border-slate-300 bg-white/95">
                <CardContent className="space-y-4 p-7 text-center sm:p-10">
                  <div className="mx-auto flex h-14 w-14 items-center justify-center rounded-2xl border border-slate-200 bg-slate-50 text-slate-400">
                    <Search className="h-6 w-6" />
                  </div>
                  <div className="space-y-1">
                    <h3 className="text-base font-black text-slate-900">Bu filtrelerle ölçek bulunamadı</h3>
                    <p className="mx-auto max-w-md text-xs font-medium text-slate-500 sm:text-sm">
                      {onlyPinned && stats.pinnedCount === 0
                        ? 'Henüz sık kullanılanlara ölçek eklemediniz. Kartlardaki yıldıza tıklayarak favorilerinizi belirleyebilirsiniz.'
                        : 'Farklı bir sınıf, şube, tür veya arama kelimesi deneyebilir ya da mevcut filtreyle hemen yeni bir ölçek açabilirsiniz.'}
                    </p>
                  </div>
                  <div className="flex flex-wrap items-center justify-center gap-2">
                    <Button
                      type="button"
                      onClick={() => openCreateModal(null)}
                      className="h-10 rounded-xl bg-indigo-600 px-4 text-sm font-bold text-white hover:bg-indigo-500 cursor-pointer"
                    >
                      <PlusCircle className="mr-1.5 h-4 w-4" /> Yeni Ölçek Oluştur
                    </Button>
                    <Button
                      type="button"
                      variant="outline"
                      onClick={resetFilters}
                      className="h-10 rounded-xl border-slate-200 bg-white text-sm font-bold text-slate-700 cursor-pointer"
                    >
                      <RotateCcw className="mr-1.5 h-4 w-4" /> Filtreleri Temizle
                    </Button>
                  </div>
                </CardContent>
              </Card>
            )}
          </div>
        )}

        {/* SEKME 2: MÜFREDAT ÜNİTE ÖLÇEKLERİ */}
        {activeTab === 'units' && (
          <div className="space-y-4">
            <div className="flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-cyan-200 bg-cyan-50/75 px-4 py-3.5">
              <div className="flex min-w-0 items-start gap-2.5">
                <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl border border-cyan-200 bg-white text-cyan-700">
                  <Layers className="h-4 w-4" />
                </span>
                <div className="min-w-0">
                  <p className="text-sm font-black text-cyan-950">Müfredat Ünite Ölçekleri</p>
                  <p className="mt-0.5 text-xs font-medium leading-relaxed text-cyan-900">
                    Müfredattaki her ünite otomatik olarak konu/kazanım takip ölçeği gibi açılır.{' '}
                    <strong>
                      {selectedClass
                        ? selectedBranch !== 'all'
                          ? `${selectedClass.name} - ${selectedBranch} şubesi için açılacak.`
                          : `${selectedClass.name} tüm şubeler için açılacak.`
                        : 'Üstten sınıf ve şube seçerek doğrudan ilgili şubeye gidebilirsiniz.'}
                    </strong>
                  </p>
                </div>
              </div>
              <div className="flex flex-wrap items-center gap-2">
                <Badge variant="outline" className="rounded-lg border-cyan-200 bg-white text-[11px] font-black text-cyan-800">
                  {filteredUnitClasses.length} sınıf · {totalVisibleUnits} ünite
                </Badge>
                <Button
                  type="button"
                  size="sm"
                  variant="outline"
                  onClick={toggleAllClasses}
                  disabled={filteredUnitClasses.length === 0}
                  className="h-9 rounded-xl border-cyan-200 bg-white text-xs font-bold text-cyan-800 hover:bg-cyan-50 cursor-pointer disabled:opacity-40"
                >
                  {allVisibleCollapsed ? (
                    <>
                      <ChevronDown className="mr-1.5 h-3.5 w-3.5" /> Tümünü Aç
                    </>
                  ) : (
                    <>
                      <ChevronDown className="mr-1.5 h-3.5 w-3.5 rotate-180" /> Tümünü Kapat
                    </>
                  )}
                </Button>
                {hasActiveFilter && (
                  <Button
                    type="button"
                    size="sm"
                    variant="ghost"
                    onClick={resetFilters}
                    className="h-9 rounded-xl text-xs font-bold text-cyan-800 hover:bg-white/70 cursor-pointer"
                  >
                    <RotateCcw className="mr-1.5 h-3.5 w-3.5" /> Sıfırla
                  </Button>
                )}
              </div>
            </div>

            {filteredUnitClasses.length > 0 ? (
              <div className="space-y-3">
                {filteredUnitClasses.map((cls) => {
                  const expanded = !collapsedSet.has(cls.id);
                  const classUnitCount = cls.courses.reduce((sum, course) => sum + course.units.length, 0);

                  return (
                    <Card key={cls.id} className="overflow-hidden rounded-2xl border-slate-200 bg-white/95 shadow-sm">
                      <button
                        type="button"
                        onClick={() => toggleClassCollapsed(cls.id)}
                        className="flex w-full items-center gap-3 bg-slate-50/70 p-4 text-left transition-colors hover:bg-cyan-50/50 cursor-pointer"
                        aria-expanded={expanded}
                      >
                        <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl border border-slate-200 bg-white text-slate-700">
                          <GraduationCap className="h-5 w-5" />
                        </span>
                        <div className="min-w-0 flex-1">
                          <div className="flex flex-wrap items-center gap-2">
                            <p className="text-sm font-black text-slate-900">{cls.name}</p>
                            {selectedClass?.id === cls.id && (
                              <Badge
                                variant="outline"
                                className="rounded-lg border-cyan-200 bg-white text-[10px] font-bold text-cyan-800"
                              >
                                {selectedBranch === 'all' ? 'Tüm şubeler' : selectedBranch}
                              </Badge>
                            )}
                          </div>
                          <p className="mt-0.5 text-[11px] font-semibold text-slate-500">
                            {cls.courses.length} ders · {classUnitCount} ünite
                          </p>
                        </div>
                        <ChevronDown
                          className={cn(
                            'h-4 w-4 shrink-0 text-slate-400 transition-transform duration-200',
                            expanded && 'rotate-180'
                          )}
                        />
                      </button>

                      {expanded && (
                        <CardContent className="space-y-3 p-4">
                          {cls.courses.map((course) => {
                            const branchParam = selectedClass?.id === cls.id ? selectedBranch : 'all';
                            return (
                              <div key={`${cls.id}_${course.id}`} className="rounded-2xl border border-slate-200 bg-white p-3.5">
                                <div className="mb-3 flex flex-wrap items-center justify-between gap-2">
                                  <p className="flex items-center gap-2 text-sm font-black text-slate-900">
                                    <span className="flex h-7 w-7 items-center justify-center rounded-lg border border-cyan-100 bg-cyan-50 text-cyan-700">
                                      <BookOpen className="h-3.5 w-3.5" />
                                    </span>
                                    {course.title}
                                  </p>
                                  <span className="rounded-lg bg-slate-100 px-2 py-0.5 text-[11px] font-bold text-slate-500">
                                    {course.units.length} ünite
                                  </span>
                                </div>

                                {course.units.length > 0 ? (
                                  <div className="grid grid-cols-1 gap-2 sm:grid-cols-2 lg:grid-cols-3">
                                    {course.units.map((unit, unitIndex) => (
                                      <Link
                                        key={unit.id}
                                        href={`/teacher/scales/${unit.id}?type=unit&courseId=${course.id}&branch=${encodeURIComponent(branchParam)}`}
                                        className="group flex items-center gap-2.5 rounded-xl border border-slate-200 bg-slate-50/70 p-2.5 transition-all hover:border-cyan-300 hover:bg-cyan-50/70 hover:shadow-xs"
                                      >
                                        <span className="flex h-7 w-7 shrink-0 items-center justify-center rounded-lg border border-slate-200 bg-white text-[10px] font-black text-slate-500 transition-colors group-hover:border-cyan-200 group-hover:text-cyan-700">
                                          {String(unitIndex + 1).padStart(2, '0')}
                                        </span>
                                        <span className="line-clamp-2 min-w-0 flex-1 text-xs font-bold leading-snug text-slate-800 transition-colors group-hover:text-cyan-900">
                                          {unit.title}
                                        </span>
                                        <ChevronRight className="h-4 w-4 shrink-0 text-slate-300 transition-all group-hover:translate-x-0.5 group-hover:text-cyan-700" />
                                      </Link>
                                    ))}
                                  </div>
                                ) : (
                                  <p className="py-2 text-center text-xs font-medium text-slate-500">
                                    Bu derse henüz ünite eklenmemiş.
                                  </p>
                                )}
                              </div>
                            );
                          })}
                        </CardContent>
                      )}
                    </Card>
                  );
                })}
              </div>
            ) : (
              <Card className="rounded-3xl border-2 border-dashed border-slate-300 bg-white/95">
                <CardContent className="space-y-4 p-8 text-center">
                  <div className="mx-auto flex h-14 w-14 items-center justify-center rounded-2xl border border-slate-200 bg-slate-50 text-slate-400">
                    <BookOpenCheck className="h-6 w-6" />
                  </div>
                  <div className="space-y-1">
                    <h3 className="text-base font-black text-slate-900">Aramanıza uygun ünite bulunamadı</h3>
                    <p className="text-xs font-medium text-slate-500 sm:text-sm">
                      Farklı bir sınıf veya arama kelimesi deneyebilirsiniz.
                    </p>
                  </div>
                  {hasActiveFilter && (
                    <Button
                      type="button"
                      variant="outline"
                      onClick={resetFilters}
                      className="h-10 rounded-xl border-slate-200 bg-white text-sm font-bold text-slate-700 cursor-pointer"
                    >
                      <RotateCcw className="mr-1.5 h-4 w-4" /> Filtreleri Temizle
                    </Button>
                  )}
                </CardContent>
              </Card>
            )}
          </div>
        )}

        {/* SEKME 3: ŞUBE BAŞARI LİGİ */}
        {activeTab === 'leaderboard' && (
          <div className="space-y-4">
            <div className="flex flex-wrap items-center justify-between gap-3 px-1">
              <div>
                <h3 className="flex items-center gap-2 text-base font-black text-slate-900">
                  <Trophy className="h-5 w-5 text-amber-500" /> Şube Başarı Ligi
                </h3>
                <p className="mt-0.5 text-xs font-medium text-slate-500">
                  Kontrol listesi türü ölçeklerde değerlendirilen öğrencilerin sınıf düzeyindeki ortalama başarıları.
                </p>
              </div>
              <Button
                asChild
                size="sm"
                className="h-9 rounded-xl bg-emerald-600 px-3.5 text-xs font-bold text-white hover:bg-emerald-500"
              >
                <Link href="/teacher/scales/students">
                  <BarChart3 className="mr-1.5 h-4 w-4" /> Öğrenci Bazlı Detaylı Analiz
                </Link>
              </Button>
            </div>

            {isLoadingScores ? (
              <div className="grid gap-3 sm:grid-cols-3">
                {[0, 1, 2].map((item) => (
                  <div key={item} className="h-36 animate-pulse rounded-2xl border border-slate-200 bg-white/80" />
                ))}
              </div>
            ) : branchScores.length > 0 ? (
              <>
                <div className="grid gap-3 sm:grid-cols-3">
                  <Card className="rounded-2xl border-amber-200 bg-gradient-to-br from-amber-50 via-white to-orange-50 shadow-sm">
                    <CardContent className="flex items-center gap-3 p-4">
                      <span className="flex h-10 w-10 items-center justify-center rounded-xl border border-amber-200 bg-white text-amber-600">
                        <Crown className="h-5 w-5" />
                      </span>
                      <div className="min-w-0">
                        <p className="text-[10px] font-black uppercase tracking-wider text-amber-700">Lider Sınıf</p>
                        <p className="truncate text-sm font-black text-slate-900">{branchScores[0].branchName}</p>
                        <p className="text-[11px] font-bold text-amber-700">%{branchScores[0].averageSuccess} ortalama</p>
                      </div>
                    </CardContent>
                  </Card>

                  <Card className="rounded-2xl border-slate-200 bg-white shadow-sm">
                    <CardContent className="flex items-center gap-3 p-4">
                      <span className="flex h-10 w-10 items-center justify-center rounded-xl border border-emerald-100 bg-emerald-50 text-emerald-600">
                        <TrendingUp className="h-5 w-5" />
                      </span>
                      <div>
                        <p className="text-[10px] font-black uppercase tracking-wider text-slate-500">Genel Ortalama</p>
                        <p className="text-lg font-black leading-tight text-slate-900">
                          {stats.weightedAverage !== null ? `%${stats.weightedAverage}` : '—'}
                        </p>
                        <p className="text-[11px] font-semibold text-slate-500">Tüm değerlendirmelerin ortalaması</p>
                      </div>
                    </CardContent>
                  </Card>

                  <Card className="rounded-2xl border-slate-200 bg-white shadow-sm">
                    <CardContent className="flex items-center gap-3 p-4">
                      <span className="flex h-10 w-10 items-center justify-center rounded-xl border border-sky-100 bg-sky-50 text-sky-600">
                        <Users className="h-5 w-5" />
                      </span>
                      <div>
                        <p className="text-[10px] font-black uppercase tracking-wider text-slate-500">
                          Değerlendirilen Öğrenci
                        </p>
                        <p className="text-lg font-black leading-tight text-slate-900">{stats.totalStudents}</p>
                        <p className="text-[11px] font-semibold text-slate-500">Ligde yer alan öğrenciler</p>
                      </div>
                    </CardContent>
                  </Card>
                </div>

                <div className="grid gap-3 md:grid-cols-3">
                  {branchScores.slice(0, 3).map((branch, index) => {
                    const tone = scoreTone(branch.averageSuccess);
                    const podiumStyles =
                      index === 0
                        ? {
                            card: 'border-amber-300 bg-gradient-to-br from-amber-50 via-white to-orange-50',
                            rank: 'border-amber-300 bg-amber-100 text-amber-800',
                            icon: <Crown className="h-5 w-5 text-amber-500" />,
                          }
                        : index === 1
                        ? {
                            card: 'border-slate-300 bg-gradient-to-br from-slate-50 via-white to-slate-100',
                            rank: 'border-slate-300 bg-slate-200 text-slate-700',
                            icon: <Medal className="h-5 w-5 text-slate-400" />,
                          }
                        : {
                            card: 'border-orange-200 bg-gradient-to-br from-orange-50 via-white to-amber-50',
                            rank: 'border-orange-300 bg-orange-100 text-orange-800',
                            icon: <Medal className="h-5 w-5 text-orange-500" />,
                          };

                    return (
                      <Card key={branch.branchName} className={cn('relative overflow-hidden rounded-2xl shadow-sm', podiumStyles.card)}>
                        <CardContent className="space-y-4 p-4">
                          <div className="flex items-center justify-between gap-2">
                            <span className={cn('flex h-9 w-9 items-center justify-center rounded-xl border text-sm font-black', podiumStyles.rank)}>
                              {index + 1}
                            </span>
                            <span className="flex items-center gap-1.5">{podiumStyles.icon}</span>
                          </div>
                          <div>
                            <p className="text-base font-black text-slate-900">{branch.branchName}</p>
                            <p className="mt-0.5 flex items-center gap-1 text-[11px] font-semibold text-slate-500">
                              <Users className="h-3 w-3" /> {branch.studentCount} öğrenci
                            </p>
                          </div>
                          <div className="space-y-2">
                            <div className="flex items-end justify-between gap-2">
                              <span className="text-[10px] font-black uppercase tracking-wider text-slate-500">
                                Ortalama Başarı
                              </span>
                              <span className={cn('text-xl font-black leading-none', tone.text)}>
                                %{branch.averageSuccess}
                              </span>
                            </div>
                            <Progress
                              value={branch.averageSuccess}
                              className="h-2 bg-white/80"
                              indicatorClassName={tone.bar}
                            />
                          </div>
                        </CardContent>
                      </Card>
                    );
                  })}
                </div>

                {branchScores.length > 3 && (
                  <Card className="overflow-hidden rounded-2xl border-slate-200 bg-white/95 shadow-sm">
                    <CardHeader className="border-b border-slate-100 bg-slate-50/70 px-5 py-3.5">
                      <CardTitle className="text-sm font-black text-slate-900">Diğer Sınıf Düzeyleri</CardTitle>
                      <CardDescription className="text-xs font-medium text-slate-500">
                        Sıralamanın devamı ve ortalama başarı yüzdeleri.
                      </CardDescription>
                    </CardHeader>
                    <CardContent className="divide-y divide-slate-100 p-0">
                      {branchScores.slice(3).map((branch, index) => {
                        const rank = index + 4;
                        const tone = scoreTone(branch.averageSuccess);
                        return (
                          <div key={branch.branchName} className="flex items-center gap-3.5 p-4 transition-colors hover:bg-slate-50/80 sm:px-5">
                            <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl border border-slate-200 bg-slate-50 text-xs font-black text-slate-600">
                              {rank}
                            </div>
                            <div className="min-w-0 flex-1 space-y-1.5">
                              <div className="flex items-center justify-between gap-2">
                                <div className="flex min-w-0 items-center gap-2">
                                  <span className="truncate text-sm font-bold text-slate-900">{branch.branchName}</span>
                                  <span className="flex shrink-0 items-center gap-1 text-[11px] font-semibold text-slate-500">
                                    <Users className="h-3 w-3" /> {branch.studentCount} öğrenci
                                  </span>
                                </div>
                                <span className={cn('text-sm font-black', tone.text)}>%{branch.averageSuccess}</span>
                              </div>
                              <Progress
                                value={branch.averageSuccess}
                                className="h-2 bg-slate-100"
                                indicatorClassName={tone.bar}
                              />
                            </div>
                          </div>
                        );
                      })}
                    </CardContent>
                  </Card>
                )}
              </>
            ) : (
              <Card className="rounded-3xl border-2 border-dashed border-slate-300 bg-white/95">
                <CardContent className="space-y-4 p-8 text-center sm:p-10">
                  <div className="mx-auto flex h-16 w-16 items-center justify-center rounded-2xl border border-amber-200 bg-amber-50 text-amber-500">
                    <Trophy className="h-8 w-8" />
                  </div>
                  <div className="space-y-1">
                    <h3 className="text-base font-black text-slate-900">Henüz sıralama hesaplanacak veri oluşmadı</h3>
                    <p className="mx-auto max-w-md text-xs font-medium text-slate-500 sm:text-sm">
                      Kontrol listesi türü ölçeklerde öğrencilere + / - verdikçe sınıf düzeyi başarı sıralaması burada
                      otomatik olarak oluşur.
                    </p>
                  </div>
                  <div className="flex flex-wrap items-center justify-center gap-2">
                    <Button
                      type="button"
                      onClick={() => setActiveTab('manual')}
                      className="h-10 rounded-xl bg-indigo-600 px-4 text-sm font-bold text-white hover:bg-indigo-500 cursor-pointer"
                    >
                      <ListChecks className="mr-1.5 h-4 w-4" /> Özel Ölçeklerime Git
                    </Button>
                    <Button
                      asChild
                      variant="outline"
                      className="h-10 rounded-xl border-slate-200 bg-white text-sm font-bold text-slate-700"
                    >
                      <Link href="/teacher/scales/students">
                        <BarChart3 className="mr-1.5 h-4 w-4 text-emerald-600" /> Öğrenci Analizi
                      </Link>
                    </Button>
                  </div>
                </CardContent>
              </Card>
            )}
          </div>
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
