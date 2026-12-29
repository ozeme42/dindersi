'use client';

import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import type { Question, SchoolClass } from '@/lib/types';
import type { CenterCourse, SkillPoolStats } from '../types';
import { deleteSkillQuestions, getSkillPoolQuestions } from '../actions';
import { useToast } from '@/hooks/use-toast';
import { cn } from '@/lib/utils';
import { SkillQuestionStimulus } from '@/components/skill-question-stimulus';
import { SkillQuestionEditor } from './skill-question-editor';
import { SkillAIDialog } from './skill-ai-dialog';
import { SkillBulkImportDialog } from './skill-bulk-import-dialog';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Badge } from '@/components/ui/badge';
import { Checkbox } from '@/components/ui/checkbox';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select';
import {
    AlertDialog,
    AlertDialogAction,
    AlertDialogCancel,
    AlertDialogContent,
    AlertDialogDescription,
    AlertDialogFooter,
    AlertDialogHeader,
    AlertDialogTitle,
    AlertDialogTrigger,
} from '@/components/ui/alert-dialog';
import {
    Plus,
    Sparkles,
    Upload,
    Search,
    X,
    RotateCcw,
    Loader2,
    GraduationCap,
    BookOpen,
    Layers,
    Pencil,
    Trash2,
    CheckCircle2,
    FileQuestion,
    ChevronLeft,
    ChevronRight,
    Filter,
    Lightbulb,
} from 'lucide-react';

type PoolTabProps = {
    classes: SchoolClass[];
    courses: CenterCourse[];
    stats: SkillPoolStats;
    onDataChanged: () => void | Promise<void>;
};

const DIFFICULTY_STYLES: Record<string, string> = {
    Kolay: 'border-emerald-200 bg-emerald-50 text-emerald-700',
    Orta: 'border-amber-200 bg-amber-50 text-amber-700',
    Zor: 'border-rose-200 bg-rose-50 text-rose-700',
};

const PAGE_SIZE = 12;

export function PoolTab({ classes, courses, stats, onDataChanged }: PoolTabProps) {
    const { toast } = useToast();
    const [classId, setClassId] = useState('all');
    const [courseId, setCourseId] = useState('all');
    const [difficulty, setDifficulty] = useState('all');
    const [skillArea, setSkillArea] = useState('all');
    const [search, setSearch] = useState('');
    const [page, setPage] = useState(1);
    const [refreshTick, setRefreshTick] = useState(0);

    const [questions, setQuestions] = useState<Question[]>([]);
    const [total, setTotal] = useState(0);
    const [isLoading, setIsLoading] = useState(true);
    const [error, setError] = useState<string | null>(null);
    const requestIdRef = useRef(0);

    const [selectedIds, setSelectedIds] = useState<Set<string>>(new Set());
    const [isDeleting, setIsDeleting] = useState(false);

    const [editorOpen, setEditorOpen] = useState(false);
    const [editingQuestion, setEditingQuestion] = useState<Question | null>(null);
    const [aiOpen, setAiOpen] = useState(false);
    const [importOpen, setImportOpen] = useState(false);

    const filteredCourses = useMemo(() => {
        if (classId === 'all') return courses;
        return courses.filter(course => course.classId === classId || !course.classId);
    }, [classId, courses]);

    useEffect(() => {
        setPage(1);
    }, [classId, courseId, difficulty, skillArea, search]);

    useEffect(() => {
        if (courseId !== 'all' && classId !== 'all') {
            const course = courses.find(c => c.id === courseId);
            if (course && course.classId && course.classId !== classId) {
                setCourseId('all');
            }
        }
    }, [classId, courseId, courses]);

    useEffect(() => {
        let cancelled = false;
        const requestId = ++requestIdRef.current;
        setIsLoading(true);
        setError(null);

        const timer = setTimeout(async () => {
            try {
                const result = await getSkillPoolQuestions({
                    classId,
                    courseId,
                    difficulty,
                    skillArea,
                    search,
                    page,
                    pageSize: PAGE_SIZE,
                });
                if (cancelled || requestId !== requestIdRef.current) return;
                if (result.success) {
                    setQuestions(result.questions || []);
                    setTotal(result.total || 0);
                } else {
                    setQuestions([]);
                    setTotal(0);
                    setError(result.error || 'Sorular getirilemedi.');
                }
            } catch (err: any) {
                if (cancelled || requestId !== requestIdRef.current) return;
                setQuestions([]);
                setTotal(0);
                setError(err?.message || 'Sorular getirilemedi.');
            } finally {
                if (!cancelled && requestId === requestIdRef.current) {
                    setIsLoading(false);
                }
            }
        }, search ? 250 : 0);

        return () => {
            cancelled = true;
            clearTimeout(timer);
        };
    }, [classId, courseId, difficulty, skillArea, search, page, refreshTick]);

    const refreshAll = useCallback(() => {
        setSelectedIds(new Set());
        setRefreshTick(t => t + 1);
        onDataChanged();
    }, [onDataChanged]);

    const totalPages = Math.max(1, Math.ceil(total / PAGE_SIZE));
    const hasFilters = classId !== 'all' || courseId !== 'all' || difficulty !== 'all' || skillArea !== 'all' || search.trim().length > 0;
    const allOnPageSelected = questions.length > 0 && questions.every(q => selectedIds.has(q.id));

    const clearFilters = () => {
        setClassId('all');
        setCourseId('all');
        setDifficulty('all');
        setSkillArea('all');
        setSearch('');
        setPage(1);
    };

    const toggleSelect = (id: string) => {
        setSelectedIds(prev => {
            const next = new Set(prev);
            if (next.has(id)) next.delete(id); else next.add(id);
            return next;
        });
    };

    const toggleSelectAllOnPage = () => {
        setSelectedIds(prev => {
            const next = new Set(prev);
            const allSelected = questions.length > 0 && questions.every(q => prev.has(q.id));
            questions.forEach(q => {
                if (allSelected) next.delete(q.id); else next.add(q.id);
            });
            return next;
        });
    };

    const handleDeleteIds = async (ids: string[]) => {
        if (ids.length === 0) return;
        setIsDeleting(true);
        try {
            const result = await deleteSkillQuestions(ids);
            if (result.success) {
                toast({ title: 'Silindi', description: `${result.count || ids.length} soru havuzdan kaldırıldı.` });
                if (questions.length > 0 && ids.length >= questions.length && page > 1) {
                    setPage(p => Math.max(1, p - 1));
                }
                refreshAll();
            } else {
                toast({ title: 'Hata', description: result.error || 'Sorular silinemedi.', variant: 'destructive' });
            }
        } catch (err: any) {
            toast({ title: 'Hata', description: err?.message || 'Sorular silinemedi.', variant: 'destructive' });
        } finally {
            setIsDeleting(false);
        }
    };

    const openNew = () => {
        setEditingQuestion(null);
        setEditorOpen(true);
    };

    const openEdit = (question: Question) => {
        setEditingQuestion(question);
        setEditorOpen(true);
    };

    return (
        <div className="space-y-5">
            {/* ÜST ARAÇ ÇUBUĞU */}
            <section className="relative overflow-hidden rounded-3xl border border-indigo-200/70 bg-gradient-to-br from-white via-indigo-50/50 to-violet-50/60 p-4 shadow-[0_18px_45px_-28px_rgba(79,70,229,0.45)] sm:p-5">
                <span aria-hidden className="pointer-events-none absolute inset-x-0 top-0 h-1.5 bg-gradient-to-r from-indigo-500 via-violet-500 to-fuchsia-500" />
                <div className="relative flex flex-wrap items-start justify-between gap-3">
                    <div className="flex min-w-0 items-center gap-3">
                        <span className="flex h-12 w-12 shrink-0 items-center justify-center rounded-2xl bg-gradient-to-br from-indigo-500 via-violet-600 to-fuchsia-600 text-white shadow-lg shadow-indigo-500/25 ring-1 ring-white/30">
                            <Lightbulb className="h-6 w-6" />
                        </span>
                        <div className="min-w-0">
                            <h2 className="font-headline text-lg font-black tracking-tight text-slate-900 sm:text-xl">
                                Beceri Temelli Soru Havuzu
                            </h2>
                            <p className="text-xs font-semibold text-slate-500 sm:text-sm">
                                Deneme sınavlarında kullanacağınız uyarıcılı, yeni nesil soruları buradan yönetin.
                            </p>
                        </div>
                    </div>
                    <div className="flex flex-wrap items-center gap-2">
                        <Button
                            type="button"
                            variant="outline"
                            onClick={() => setAiOpen(true)}
                            className="h-11 touch-manipulation rounded-xl border-violet-200 bg-white px-4 text-xs font-bold text-violet-700 shadow-sm hover:bg-violet-50"
                        >
                            <Sparkles className="mr-2 h-4 w-4" /> AI ile Üret
                        </Button>
                        <Button
                            type="button"
                            variant="outline"
                            onClick={() => setImportOpen(true)}
                            className="h-11 touch-manipulation rounded-xl border-sky-200 bg-white px-4 text-xs font-bold text-sky-700 shadow-sm hover:bg-sky-50"
                        >
                            <Upload className="mr-2 h-4 w-4" /> Toplu İçe Aktar
                        </Button>
                        <Button
                            type="button"
                            onClick={openNew}
                            className="h-11 touch-manipulation rounded-xl bg-gradient-to-r from-indigo-500 via-violet-600 to-fuchsia-600 px-5 text-xs font-bold text-white shadow-md shadow-indigo-500/20 hover:brightness-105"
                        >
                            <Plus className="mr-2 h-4 w-4" /> Yeni Beceri Sorusu
                        </Button>
                    </div>
                </div>

                <div className="relative mt-4 grid grid-cols-2 gap-2.5 sm:grid-cols-4">
                    <div className="rounded-2xl border border-white/80 bg-white/80 p-3 shadow-sm backdrop-blur-sm">
                        <p className="text-[10px] font-black uppercase tracking-[0.12em] text-slate-500">Havuzdaki Soru</p>
                        <p className="mt-1 text-2xl font-black leading-none text-slate-900">{stats.total}</p>
                    </div>
                    <div className="rounded-2xl border border-white/80 bg-white/80 p-3 shadow-sm backdrop-blur-sm">
                        <p className="text-[10px] font-black uppercase tracking-[0.12em] text-slate-500">Kolay / Orta / Zor</p>
                        <p className="mt-1 text-sm font-black leading-tight text-slate-900">
                            <span className="text-emerald-600">{stats.difficultyCounts?.Kolay || 0}</span>
                            <span className="mx-1 text-slate-300">/</span>
                            <span className="text-amber-600">{stats.difficultyCounts?.Orta || 0}</span>
                            <span className="mx-1 text-slate-300">/</span>
                            <span className="text-rose-600">{stats.difficultyCounts?.Zor || 0}</span>
                        </p>
                    </div>
                    <div className="rounded-2xl border border-white/80 bg-white/80 p-3 shadow-sm backdrop-blur-sm">
                        <p className="text-[10px] font-black uppercase tracking-[0.12em] text-slate-500">Beceri Alanı</p>
                        <p className="mt-1 text-2xl font-black leading-none text-slate-900">{stats.skillAreas?.length || 0}</p>
                    </div>
                    <div className="rounded-2xl border border-white/80 bg-white/80 p-3 shadow-sm backdrop-blur-sm">
                        <p className="text-[10px] font-black uppercase tracking-[0.12em] text-slate-500">Sınıf / Ders</p>
                        <p className="mt-1 text-sm font-black leading-tight text-slate-900">
                            {Object.keys(stats.classCounts || {}).length} sınıf · {Object.keys(stats.courseCounts || {}).length} ders
                        </p>
                    </div>
                </div>
            </section>

            {/* FİLTRELER + LİSTE */}
            <section className="overflow-hidden rounded-3xl border border-slate-200/80 bg-white shadow-[0_18px_45px_-30px_rgba(15,23,42,0.4)]">
                <div className="border-b border-slate-100 bg-gradient-to-r from-slate-50 via-white to-indigo-50/50 p-4 sm:p-5">
                    <div className="flex flex-col gap-3 lg:flex-row lg:items-center">
                        <div className="relative flex-1">
                            <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400" />
                            <Input
                                placeholder="Uyarıcı metni, soru kökü, seçenek veya beceri alanı ara..."
                                value={search}
                                onChange={e => setSearch(e.target.value)}
                                className="h-11 rounded-xl border-slate-200 bg-white pl-9 pr-9 text-sm font-semibold text-slate-900"
                            />
                            {search && (
                                <button
                                    type="button"
                                    onClick={() => setSearch('')}
                                    aria-label="Aramayı temizle"
                                    className="absolute right-2 top-1/2 flex h-8 w-8 -translate-y-1/2 items-center justify-center rounded-lg text-slate-400 hover:bg-slate-100 hover:text-slate-700"
                                >
                                    <X className="h-4 w-4" />
                                </button>
                            )}
                        </div>
                        <div className="grid grid-cols-2 gap-2 sm:grid-cols-4 lg:w-auto">
                            <Select value={classId} onValueChange={setClassId}>
                                <SelectTrigger className="h-11 rounded-xl border-slate-200 bg-white text-sm font-bold text-slate-800">
                                    <GraduationCap className="mr-1.5 h-4 w-4 shrink-0 text-indigo-500" />
                                    <SelectValue placeholder="Sınıf" />
                                </SelectTrigger>
                                <SelectContent className="border-slate-200 bg-white text-slate-900">
                                    <SelectItem value="all">Tüm Sınıflar</SelectItem>
                                    {classes.map(cls => <SelectItem key={cls.id} value={cls.id}>{cls.name}</SelectItem>)}
                                </SelectContent>
                            </Select>
                            <Select value={courseId} onValueChange={setCourseId}>
                                <SelectTrigger className="h-11 rounded-xl border-slate-200 bg-white text-sm font-bold text-slate-800">
                                    <BookOpen className="mr-1.5 h-4 w-4 shrink-0 text-violet-500" />
                                    <SelectValue placeholder="Ders" />
                                </SelectTrigger>
                                <SelectContent className="border-slate-200 bg-white text-slate-900">
                                    <SelectItem value="all">Tüm Dersler</SelectItem>
                                    {filteredCourses.map(course => (
                                        <SelectItem key={course.id} value={course.id}>{course.title}</SelectItem>
                                    ))}
                                </SelectContent>
                            </Select>
                            <Select value={difficulty} onValueChange={setDifficulty}>
                                <SelectTrigger className="h-11 rounded-xl border-slate-200 bg-white text-sm font-bold text-slate-800">
                                    <Filter className="mr-1.5 h-4 w-4 shrink-0 text-amber-500" />
                                    <SelectValue placeholder="Zorluk" />
                                </SelectTrigger>
                                <SelectContent className="border-slate-200 bg-white text-slate-900">
                                    <SelectItem value="all">Tüm Zorluklar</SelectItem>
                                    <SelectItem value="Kolay">Kolay</SelectItem>
                                    <SelectItem value="Orta">Orta</SelectItem>
                                    <SelectItem value="Zor">Zor</SelectItem>
                                </SelectContent>
                            </Select>
                            <Select value={skillArea} onValueChange={setSkillArea}>
                                <SelectTrigger className="h-11 rounded-xl border-slate-200 bg-white text-sm font-bold text-slate-800">
                                    <Layers className="mr-1.5 h-4 w-4 shrink-0 text-fuchsia-500" />
                                    <SelectValue placeholder="Beceri" />
                                </SelectTrigger>
                                <SelectContent className="border-slate-200 bg-white text-slate-900">
                                    <SelectItem value="all">Tüm Beceriler</SelectItem>
                                    {(stats.skillAreas || []).map(area => (
                                        <SelectItem key={area} value={area}>{area}</SelectItem>
                                    ))}
                                </SelectContent>
                            </Select>
                        </div>
                    </div>

                    <div className="mt-3 flex flex-wrap items-center justify-between gap-2 rounded-2xl border border-slate-100 bg-slate-50/70 px-3 py-2 text-[11px] font-bold text-slate-500">
                        <span className="inline-flex items-center gap-1.5 rounded-lg bg-white px-2.5 py-1.5 text-slate-700 ring-1 ring-slate-200/70">
                            {isLoading ? <Loader2 className="h-3.5 w-3.5 animate-spin text-indigo-500" /> : <FileQuestion className="h-3.5 w-3.5 text-indigo-500" />}
                            {total} beceri sorusu listeleniyor
                        </span>
                        <div className="flex flex-wrap items-center gap-1.5">
                            <button
                                type="button"
                                onClick={toggleSelectAllOnPage}
                                disabled={questions.length === 0}
                                className="inline-flex min-h-[34px] touch-manipulation items-center gap-1.5 rounded-lg px-2.5 text-[11px] font-black text-slate-600 hover:bg-white hover:text-slate-900 disabled:opacity-40"
                            >
                                <CheckCircle2 className="h-3.5 w-3.5" />
                                {allOnPageSelected ? 'Bu sayfadaki seçimi kaldır' : 'Bu sayfadakileri seç'}
                            </button>
                            {hasFilters && (
                                <button
                                    type="button"
                                    onClick={clearFilters}
                                    className="inline-flex min-h-[34px] touch-manipulation items-center gap-1 rounded-lg px-2 text-[11px] font-black text-slate-500 hover:bg-white hover:text-slate-900"
                                >
                                    <RotateCcw className="h-3.5 w-3.5" /> Filtreleri temizle
                                </button>
                            )}
                        </div>
                    </div>
                </div>

                <div className="p-4 sm:p-5">
                    {selectedIds.size > 0 && (
                        <div className="mb-4 flex flex-wrap items-center justify-between gap-2 rounded-2xl border border-indigo-200 bg-indigo-50 px-3.5 py-2.5">
                            <span className="text-xs font-black text-indigo-800">{selectedIds.size} soru seçildi</span>
                            <div className="flex items-center gap-2">
                                <Button
                                    type="button"
                                    variant="ghost"
                                    size="sm"
                                    onClick={() => setSelectedIds(new Set())}
                                    className="h-9 rounded-xl text-xs font-bold text-indigo-700 hover:bg-white/70"
                                >
                                    Seçimi kaldır
                                </Button>
                                <AlertDialog>
                                    <AlertDialogTrigger asChild>
                                        <Button
                                            type="button"
                                            variant="destructive"
                                            size="sm"
                                            disabled={isDeleting}
                                            className="h-9 rounded-xl px-3 text-xs font-bold"
                                        >
                                            {isDeleting ? <Loader2 className="mr-1.5 h-3.5 w-3.5 animate-spin" /> : <Trash2 className="mr-1.5 h-3.5 w-3.5" />}
                                            Seçilenleri Sil
                                        </Button>
                                    </AlertDialogTrigger>
                                    <AlertDialogContent className="rounded-3xl border-slate-200 bg-white text-slate-900">
                                        <AlertDialogHeader>
                                            <AlertDialogTitle className="font-black">Seçili soruları silmek istiyor musunuz?</AlertDialogTitle>
                                            <AlertDialogDescription className="font-medium text-slate-500">
                                                {selectedIds.size} beceri temelli soru deneme havuzundan kalıcı olarak silinecek. Bu işlem geri alınamaz.
                                            </AlertDialogDescription>
                                        </AlertDialogHeader>
                                        <AlertDialogFooter>
                                            <AlertDialogCancel className="rounded-xl border-slate-200 font-bold">Vazgeç</AlertDialogCancel>
                                            <AlertDialogAction
                                                onClick={() => handleDeleteIds(Array.from(selectedIds))}
                                                className="rounded-xl bg-rose-600 font-bold text-white hover:bg-rose-700"
                                            >
                                                Evet, Sil
                                            </AlertDialogAction>
                                        </AlertDialogFooter>
                                    </AlertDialogContent>
                                </AlertDialog>
                            </div>
                        </div>
                    )}

                    {isLoading && questions.length === 0 ? (
                        <div className="flex flex-col items-center justify-center gap-3 rounded-3xl border border-slate-200 bg-slate-50/70 px-6 py-16 text-center">
                            <Loader2 className="h-8 w-8 animate-spin text-indigo-600" />
                            <p className="text-sm font-bold text-slate-500">Beceri temelli sorular yükleniyor...</p>
                        </div>
                    ) : questions.length > 0 ? (
                        <div className="grid grid-cols-1 gap-3 md:grid-cols-2 xl:grid-cols-3">
                            {questions.map(q => {
                                const isSelected = selectedIds.has(q.id);
                                const metaClass = DIFFICULTY_STYLES[q.difficulty || 'Orta'] || DIFFICULTY_STYLES.Orta;
                                return (
                                    <article
                                        key={q.id}
                                        className={cn(
                                            'group relative flex flex-col overflow-hidden rounded-2xl border-2 border-b-4 bg-white p-4 transition-all',
                                            isSelected
                                                ? 'border-indigo-400 border-b-indigo-600 bg-indigo-50/40 shadow-md'
                                                : 'border-slate-200 border-b-slate-300 hover:border-indigo-300 hover:shadow-md'
                                        )}
                                    >
                                        <div className="mb-2.5 flex items-start justify-between gap-2">
                                            <div className="flex flex-wrap items-center gap-1.5">
                                                <Badge variant="outline" className={cn('rounded-lg text-[10px] font-black', metaClass)}>
                                                    {q.difficulty || 'Orta'}
                                                </Badge>
                                                {q.skillArea && (
                                                    <Badge variant="outline" className="rounded-lg border-violet-200 bg-violet-50 text-[10px] font-black text-violet-700">
                                                        {q.skillArea}
                                                    </Badge>
                                                )}
                                                {q.stimulusType && (
                                                    <Badge variant="outline" className="rounded-lg border-slate-200 bg-slate-50 text-[10px] font-bold text-slate-500">
                                                        {q.stimulusType}
                                                    </Badge>
                                                )}
                                            </div>
                                            <span onClick={(e) => e.stopPropagation()} className="shrink-0">
                                                <Checkbox
                                                    checked={isSelected}
                                                    onCheckedChange={() => toggleSelect(q.id)}
                                                    aria-label="Soruyu seç"
                                                    className="h-5 w-5 rounded-md border-2 border-slate-300 data-[state=checked]:border-indigo-600 data-[state=checked]:bg-indigo-600"
                                                />
                                            </span>
                                        </div>

                                        <SkillQuestionStimulus question={q} compact className="mb-3" />

                                        <p className="mb-3 flex-grow text-sm font-extrabold leading-snug text-slate-900 line-clamp-3">
                                            {q.text}
                                        </p>

                                        {Array.isArray(q.options) && q.options.length > 0 && (
                                            <ul className="mb-3 space-y-1">
                                                {q.options.slice(0, 2).map((opt, idx) => (
                                                    <li key={idx} className="flex items-start gap-1.5 text-[11px] font-semibold text-slate-500">
                                                        <span className="font-black text-slate-400">{['A', 'B', 'C', 'D', 'E'][idx]})</span>
                                                        <span className="line-clamp-1">{opt}</span>
                                                    </li>
                                                ))}
                                                {q.options.length > 2 && (
                                                    <li className="text-[10px] font-bold text-slate-400">+{q.options.length - 2} seçenek daha</li>
                                                )}
                                            </ul>
                                        )}

                                        <div className="mt-auto flex items-center justify-between gap-2 border-t border-slate-100 pt-3">
                                            <div className="min-w-0">
                                                <p className="truncate text-[10px] font-black uppercase tracking-wider text-slate-400">
                                                    {[q.className, q.courseName].filter(Boolean).join(' · ') || 'Genel'}
                                                </p>
                                            </div>
                                            <div className="flex shrink-0 items-center gap-1">
                                                <Button
                                                    type="button"
                                                    variant="ghost"
                                                    size="icon"
                                                    aria-label="Soruyu düzenle"
                                                    onClick={() => openEdit(q)}
                                                    className="h-9 w-9 rounded-lg text-slate-500 hover:bg-indigo-50 hover:text-indigo-700"
                                                >
                                                    <Pencil className="h-4 w-4" />
                                                </Button>
                                                <AlertDialog>
                                                    <AlertDialogTrigger asChild>
                                                        <Button
                                                            type="button"
                                                            variant="ghost"
                                                            size="icon"
                                                            aria-label="Soruyu sil"
                                                            className="h-9 w-9 rounded-lg text-slate-500 hover:bg-rose-50 hover:text-rose-600"
                                                        >
                                                            <Trash2 className="h-4 w-4" />
                                                        </Button>
                                                    </AlertDialogTrigger>
                                                    <AlertDialogContent className="rounded-3xl border-slate-200 bg-white text-slate-900">
                                                        <AlertDialogHeader>
                                                            <AlertDialogTitle className="font-black">Soruyu silmek istiyor musunuz?</AlertDialogTitle>
                                                            <AlertDialogDescription className="font-medium text-slate-500">
                                                                Bu beceri temelli soru deneme havuzundan kalıcı olarak silinecek.
                                                            </AlertDialogDescription>
                                                        </AlertDialogHeader>
                                                        <AlertDialogFooter>
                                                            <AlertDialogCancel className="rounded-xl border-slate-200 font-bold">Vazgeç</AlertDialogCancel>
                                                            <AlertDialogAction
                                                                onClick={() => handleDeleteIds([q.id])}
                                                                className="rounded-xl bg-rose-600 font-bold text-white hover:bg-rose-700"
                                                            >
                                                                Evet, Sil
                                                            </AlertDialogAction>
                                                        </AlertDialogFooter>
                                                    </AlertDialogContent>
                                                </AlertDialog>
                                            </div>
                                        </div>
                                    </article>
                                );
                            })}
                        </div>
                    ) : (
                        <div className="flex flex-col items-center justify-center gap-4 rounded-3xl border-2 border-dashed border-slate-200 bg-slate-50/70 px-6 py-16 text-center">
                            <span className="flex h-16 w-16 items-center justify-center rounded-2xl bg-white text-indigo-400 shadow-sm">
                                <FileQuestion className="h-8 w-8" />
                            </span>
                            <div>
                                <p className="text-base font-black text-slate-700">
                                    {error ? 'Sorular yüklenemedi' : hasFilters ? 'Bu filtrelerle soru bulunamadı' : 'Havuzda henüz beceri temelli soru yok'}
                                </p>
                                <p className="mx-auto mt-1 max-w-md text-sm font-medium text-slate-500">
                                    {error || (hasFilters
                                        ? 'Filtreleri değiştirin veya filtreleri temizleyip tüm havuza göz atın.'
                                        : 'Uyarıcı metni/görseli ve soru köküyle yeni bir beceri sorusu ekleyin veya AI ile üretin.')}
                                </p>
                            </div>
                            {!hasFilters && (
                                <div className="flex flex-wrap items-center justify-center gap-2">
                                    <Button
                                        type="button"
                                        onClick={openNew}
                                        className="h-11 rounded-xl bg-gradient-to-r from-indigo-500 via-violet-600 to-fuchsia-600 px-5 text-xs font-bold text-white"
                                    >
                                        <Plus className="mr-2 h-4 w-4" /> İlk Soruyu Ekle
                                    </Button>
                                    <Button
                                        type="button"
                                        variant="outline"
                                        onClick={() => setAiOpen(true)}
                                        className="h-11 rounded-xl border-violet-200 bg-white px-5 text-xs font-bold text-violet-700 hover:bg-violet-50"
                                    >
                                        <Sparkles className="mr-2 h-4 w-4" /> AI ile Üret
                                    </Button>
                                </div>
                            )}
                        </div>
                    )}
                </div>

                {totalPages > 1 && (
                    <div className="flex flex-wrap items-center justify-between gap-3 border-t border-slate-100 bg-slate-50/70 px-4 py-4 sm:px-5">
                        <span className="text-xs font-bold text-slate-500">
                            Toplam {total} soru · Sayfa {page} / {totalPages}
                        </span>
                        <div className="flex items-center gap-2">
                            <Button
                                type="button"
                                variant="outline"
                                onClick={() => setPage(p => Math.max(1, p - 1))}
                                disabled={page === 1}
                                className="h-10 rounded-xl border-slate-200 bg-white px-3 text-xs font-bold text-slate-700 hover:bg-slate-50"
                            >
                                <ChevronLeft className="mr-1 h-4 w-4" /> Önceki
                            </Button>
                            <Badge className="h-8 rounded-lg border-slate-200 bg-white px-3 text-xs font-black text-slate-700">
                                {page} / {totalPages}
                            </Badge>
                            <Button
                                type="button"
                                variant="outline"
                                onClick={() => setPage(p => Math.min(totalPages, p + 1))}
                                disabled={page >= totalPages}
                                className="h-10 rounded-xl border-slate-200 bg-white px-3 text-xs font-bold text-slate-700 hover:bg-slate-50"
                            >
                                Sonraki <ChevronRight className="ml-1 h-4 w-4" />
                            </Button>
                        </div>
                    </div>
                )}
            </section>

            <SkillQuestionEditor
                open={editorOpen}
                onOpenChange={(next) => {
                    setEditorOpen(next);
                    if (!next) setEditingQuestion(null);
                }}
                question={editingQuestion}
                classes={classes}
                courses={courses}
                defaultClassId={classId}
                defaultCourseId={courseId}
                onSaved={() => {
                    setEditorOpen(false);
                    setEditingQuestion(null);
                    refreshAll();
                }}
            />

            <SkillAIDialog
                open={aiOpen}
                onOpenChange={setAiOpen}
                classes={classes}
                courses={courses}
                defaultClassId={classId}
                defaultCourseId={courseId}
                onSaved={() => {
                    setAiOpen(false);
                    refreshAll();
                }}
            />

            <SkillBulkImportDialog
                open={importOpen}
                onOpenChange={setImportOpen}
                classes={classes}
                courses={courses}
                defaultClassId={classId}
                defaultCourseId={courseId}
                onSaved={() => {
                    setImportOpen(false);
                    refreshAll();
                }}
            />
        </div>
    );
}
