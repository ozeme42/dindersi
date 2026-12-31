'use client';

import { useCallback, useEffect, useMemo, useRef, useState, type ReactNode } from 'react';
import type { Assignment, Question, SchoolClass, UserProfile } from '@/lib/types';
import type { CenterCourse, SkillPoolStats } from '../types';
import { createExam, getExamPoolQuestions, updateExam } from '@/app/teacher/exams/actions';
import { invalidateCachedAction } from '@/hooks/use-cached-action';
import { getSkillQuestionsByIds } from '../actions';
import { useToast } from '@/hooks/use-toast';
import { cn } from '@/lib/utils';
import { SkillQuestionStimulus } from '@/components/skill-question-stimulus';
import { UserAvatar } from '@/components/user-avatar';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Badge } from '@/components/ui/badge';
import { Checkbox } from '@/components/ui/checkbox';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select';
import { ScrollArea } from '@/components/ui/scroll-area';
import { Popover, PopoverContent, PopoverTrigger } from '@/components/ui/popover';
import { Calendar } from '@/components/ui/calendar';
import { format, isValid } from 'date-fns';
import { tr } from 'date-fns/locale';
import {
    Save,
    Search,
    X,
    RotateCcw,
    Loader2,
    GraduationCap,
    BookOpen,
    Layers,
    Filter,
    Users,
    Clock,
    Calendar as CalendarIcon,
    FilePenLine,
    Plus,
    Trash2,
    Zap,
    ListChecks,
    CheckCircle2,
    XCircle,
    Sparkles,
    ChevronLeft,
    ChevronRight,
    FileQuestion,
    Timer,
    ArrowLeft,
} from 'lucide-react';

type ExamBuilderTabProps = {
    classes: SchoolClass[];
    courses: CenterCourse[];
    students: UserProfile[];
    stats: SkillPoolStats;
    editingExam: Assignment | null;
    onSaved: () => void;
    onCancelEdit: () => void;
};

const DIFFICULTY_META: Record<string, { badge: string; bar: string }> = {
    Kolay: { badge: 'bg-emerald-50 text-emerald-700 border-emerald-200', bar: 'from-emerald-500 via-teal-500 to-cyan-500' },
    Orta: { badge: 'bg-amber-50 text-amber-700 border-amber-200', bar: 'from-amber-500 via-orange-500 to-rose-500' },
    Zor: { badge: 'bg-rose-50 text-rose-700 border-rose-200', bar: 'from-rose-500 via-red-500 to-rose-600' },
};

const PAGE_SIZE = 12;

const safeFormat = (date: any, label: string) => {
    if (!date) return label;
    try {
        const d = date instanceof Date ? date : (date?.toDate ? date.toDate() : new Date(date));
        if (!isValid(d)) return label;
        return format(d, 'PPP', { locale: tr });
    } catch {
        return label;
    }
};

function MiniStat({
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
        <div className="flex min-w-0 flex-col gap-2 rounded-2xl border border-white/80 bg-white/80 p-3.5 shadow-sm backdrop-blur-sm">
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

function QuestionSelectionCard({
    question,
    isSelected,
    onToggle,
}: {
    question: Question;
    isSelected: boolean;
    onToggle: () => void;
}) {
    const meta = DIFFICULTY_META[question.difficulty || 'Orta'] || DIFFICULTY_META.Orta;

    return (
        <div
            role="button"
            tabIndex={0}
            aria-pressed={isSelected}
            onClick={onToggle}
            onKeyDown={(e) => {
                if (e.key === 'Enter' || e.key === ' ') {
                    e.preventDefault();
                    onToggle();
                }
            }}
            className={cn(
                'group relative flex cursor-pointer flex-col overflow-hidden rounded-2xl border-2 border-b-4 bg-white p-4 text-left transition-all duration-200 active:translate-y-[2px] active:scale-[0.99] focus-visible:outline-none focus-visible:ring-4 focus-visible:ring-amber-400',
                isSelected
                    ? 'border-indigo-400 border-b-indigo-600 bg-indigo-50/60 shadow-lg shadow-indigo-500/15'
                    : 'border-slate-200 border-b-slate-300 hover:border-indigo-300 hover:bg-indigo-50/30 hover:shadow-md'
            )}
        >
            <span aria-hidden className={cn('absolute inset-x-0 top-0 h-1 bg-gradient-to-r transition-opacity', meta.bar, isSelected ? 'opacity-100' : 'opacity-60')} />

            <div className="mb-2.5 flex items-start justify-between gap-3">
                <div className="flex flex-wrap items-center gap-1.5">
                    <Badge variant="outline" className={cn('rounded-lg text-[10px] font-black', meta.badge)}>
                        {question.difficulty || 'Orta'}
                    </Badge>
                    {question.skillArea && (
                        <Badge variant="outline" className="rounded-lg border-violet-200 bg-violet-50 text-[10px] font-black text-violet-700">
                            {question.skillArea}
                        </Badge>
                    )}
                    {question.stimulusType && (
                        <Badge variant="outline" className="rounded-lg border-slate-200 bg-slate-50 text-[10px] font-bold text-slate-500">
                            {question.stimulusType}
                        </Badge>
                    )}
                </div>
                <span
                    onClick={(e) => e.stopPropagation()}
                    onKeyDown={(e) => e.stopPropagation()}
                    className="shrink-0"
                >
                    <Checkbox
                        checked={isSelected}
                        onCheckedChange={() => onToggle()}
                        aria-label="Soruyu seç"
                        className="h-6 w-6 rounded-md border-2 border-slate-300 data-[state=checked]:border-indigo-600 data-[state=checked]:bg-indigo-600"
                    />
                </span>
            </div>

            <SkillQuestionStimulus question={question} compact className="mb-3" />

            <p className="mb-3 flex-grow text-sm font-extrabold leading-snug text-slate-900 line-clamp-3">
                {question.text}
            </p>

            <div className="mt-auto flex items-center justify-between gap-2 border-t border-slate-100 pt-3">
                <span className="flex min-w-0 items-center gap-1.5 text-[11px] font-bold text-slate-500">
                    <BookOpen className="h-3.5 w-3.5 shrink-0 text-indigo-400" />
                    <span className="truncate">{[question.className, question.courseName].filter(Boolean).join(' · ') || 'Genel'}</span>
                </span>
                {isSelected ? (
                    <span className="inline-flex shrink-0 items-center gap-1 rounded-lg bg-indigo-600 px-2 py-0.5 text-[10px] font-black text-white">
                        <CheckCircle2 className="h-3 w-3" /> Seçildi
                    </span>
                ) : (
                    <span className="shrink-0 text-[10px] font-bold text-slate-400">Seçmek için dokun</span>
                )}
            </div>
        </div>
    );
}

export function ExamBuilderTab({
    classes,
    courses,
    students,
    stats,
    editingExam,
    onSaved,
    onCancelEdit,
}: ExamBuilderTabProps) {
    const { toast } = useToast();
    const isEditMode = Boolean(editingExam?.id);
    // Otomatik konu denemeleri öğrenciye atanmadan sınıf seviyesine görünür; düzenlerken öğrenci seçimi zorunlu değildir.
    const isAutoExamEdit = Boolean(editingExam?.isAutoExam);
    const requiresStudents = !isAutoExamEdit;

    const [title, setTitle] = useState('');
    const [selectedClassId, setSelectedClassId] = useState('all');
    const [selectedBranch, setSelectedBranch] = useState('all');
    const [studentSearchTerm, setStudentSearchTerm] = useState('');

    const [poolClassId, setPoolClassId] = useState('all');
    const [poolCourseId, setPoolCourseId] = useState('all');
    const [poolDifficulty, setPoolDifficulty] = useState('all');
    const [poolSkillArea, setPoolSkillArea] = useState('all');
    const [questionSearchTerm, setQuestionSearchTerm] = useState('');
    const [questionsCurrentPage, setQuestionsCurrentPage] = useState(1);

    const [poolQuestions, setPoolQuestions] = useState<Question[]>([]);
    const [poolTotal, setPoolTotal] = useState(0);
    const [isPoolLoading, setIsPoolLoading] = useState(false);
    const [poolError, setPoolError] = useState<string | null>(null);
    const poolRequestId = useRef(0);

    const [selectedStudentUids, setSelectedStudentUids] = useState<Set<string>>(new Set());
    const [selectedQuestionIds, setSelectedQuestionIds] = useState<string[]>([]);
    const [knownQuestions, setKnownQuestions] = useState<Map<string, Question>>(new Map());

    const [duration, setDuration] = useState<number | undefined>(undefined);
    const [startDate, setStartDate] = useState<Date | undefined>();
    const [dueDate, setDueDate] = useState<Date | undefined>();
    const [isSaving, setIsSaving] = useState(false);

    // Düzenleme modu veya yeni deneme geçişinde formu hazırla.
    useEffect(() => {
        if (editingExam) {
            setTitle(editingExam.title || '');
            setSelectedClassId(editingExam.classId || 'all');
            setSelectedBranch('all');
            setSelectedStudentUids(new Set(editingExam.assignedTo || []));
            const ids = Array.isArray(editingExam.questionIds) ? editingExam.questionIds : [];
            setSelectedQuestionIds(ids);
            const editCourseId = editingExam.courseId && editingExam.courseId !== 'all' ? editingExam.courseId : 'all';
            const editCourse = editCourseId !== 'all' ? courses.find(c => c.id === editCourseId) : null;
            setPoolCourseId(editCourseId);
            setPoolClassId(editCourse?.classId || (editingExam.classId && editingExam.classId !== 'all' ? editingExam.classId : 'all'));
            setPoolDifficulty('all');
            setPoolSkillArea('all');
            setDuration(editingExam.duration);
            if (editingExam.startDate) {
                const sd = new Date(editingExam.startDate);
                if (isValid(sd)) setStartDate(sd); else setStartDate(undefined);
            } else setStartDate(undefined);
            if (editingExam.dueDate) {
                const dd = new Date(editingExam.dueDate);
                if (isValid(dd)) setDueDate(dd); else setDueDate(undefined);
            } else setDueDate(undefined);
            setKnownQuestions(new Map());
            if (ids.length > 0) {
                getSkillQuestionsByIds(ids)
                    .then(res => {
                        if (res.success && res.questions) {
                            setKnownQuestions(prev => {
                                const next = new Map(prev);
                                res.questions!.forEach(q => next.set(q.id, q));
                                return next;
                            });
                        }
                    })
                    .catch(() => null);
            }
        } else {
            setTitle('');
            setSelectedClassId('all');
            setSelectedBranch('all');
            setSelectedStudentUids(new Set());
            setSelectedQuestionIds([]);
            setPoolClassId('all');
            setPoolCourseId('all');
            setPoolDifficulty('all');
            setPoolSkillArea('all');
            setDuration(undefined);
            setStartDate(undefined);
            setDueDate(undefined);
            setKnownQuestions(new Map());
        }
        setQuestionsCurrentPage(1);
        setQuestionSearchTerm('');
    }, [editingExam?.id]);

    useEffect(() => {
        setQuestionsCurrentPage(1);
    }, [poolClassId, poolCourseId, poolDifficulty, poolSkillArea, questionSearchTerm]);

    const filteredCourses = useMemo(() => {
        if (poolClassId === 'all') return courses;
        return courses.filter(c => c.classId === poolClassId || !c.classId);
    }, [poolClassId, courses]);

    const selectedClassObj = useMemo(
        () => classes.find(c => c.id === selectedClassId),
        [classes, selectedClassId]
    );

    const filteredStudents = useMemo(() => {
        let list = students;
        if (selectedClassId !== 'all' && selectedClassObj) {
            if (selectedBranch !== 'all') {
                list = list.filter(s =>
                    s.class === `${selectedClassObj.name} - ${selectedBranch}` ||
                    s.class === `${selectedClassObj.name}/${selectedBranch}` ||
                    s.class === `${selectedClassObj.name}${selectedBranch}`
                );
            } else {
                list = list.filter(s => s.class?.startsWith(selectedClassObj.name));
            }
        }
        if (studentSearchTerm.trim()) {
            const q = studentSearchTerm.toLocaleLowerCase('tr');
            list = list.filter(s => (s.displayName || '').toLocaleLowerCase('tr').includes(q));
        }
        return list;
    }, [selectedClassId, selectedBranch, studentSearchTerm, selectedClassObj, students]);

    // Beceri temelli soru havuzunu sunucudan sayfalı çek.
    useEffect(() => {
        let cancelled = false;
        const requestId = ++poolRequestId.current;
        setIsPoolLoading(true);
        setPoolError(null);

        const timer = setTimeout(async () => {
            try {
                const result = await getExamPoolQuestions({
                    classId: poolClassId,
                    courseId: poolCourseId,
                    difficulty: poolDifficulty,
                    skillArea: poolSkillArea,
                    search: questionSearchTerm,
                    page: questionsCurrentPage,
                    pageSize: PAGE_SIZE,
                });
                if (cancelled || requestId !== poolRequestId.current) return;
                if (result.success) {
                    setPoolQuestions(result.questions || []);
                    setPoolTotal(result.total || 0);
                } else {
                    setPoolQuestions([]);
                    setPoolTotal(0);
                    setPoolError(result.error || 'Sorular getirilemedi.');
                }
            } catch (err: any) {
                if (cancelled || requestId !== poolRequestId.current) return;
                setPoolQuestions([]);
                setPoolTotal(0);
                setPoolError(err?.message || 'Sorular getirilemedi.');
            } finally {
                if (!cancelled && requestId === poolRequestId.current) {
                    setIsPoolLoading(false);
                }
            }
        }, questionSearchTerm ? 250 : 0);

        return () => {
            cancelled = true;
            clearTimeout(timer);
        };
    }, [poolClassId, poolCourseId, poolDifficulty, poolSkillArea, questionSearchTerm, questionsCurrentPage]);

    const totalQuestionPages = Math.max(1, Math.ceil(poolTotal / PAGE_SIZE));
    const selectedQuestionSet = useMemo(() => new Set(selectedQuestionIds), [selectedQuestionIds]);

    const toggleQuestion = (question: Question) => {
        setSelectedQuestionIds(prev => {
            if (prev.includes(question.id)) return prev.filter(id => id !== question.id);
            return [...prev, question.id];
        });
        setKnownQuestions(prev => {
            if (prev.has(question.id)) return prev;
            const next = new Map(prev);
            next.set(question.id, question);
            return next;
        });
    };

    const removeSelectedQuestion = (id: string) => {
        setSelectedQuestionIds(prev => prev.filter(qId => qId !== id));
    };

    const toggleAllQuestions = () => {
        const allOnPageIds = poolQuestions.map(q => q.id);
        const allSelected = allOnPageIds.length > 0 && allOnPageIds.every(id => selectedQuestionSet.has(id));
        if (allSelected) {
            setSelectedQuestionIds(prev => prev.filter(id => !allOnPageIds.includes(id)));
        } else {
            setSelectedQuestionIds(prev => {
                const next = [...prev];
                allOnPageIds.forEach(id => { if (!next.includes(id)) next.push(id); });
                return next;
            });
            setKnownQuestions(prev => {
                const next = new Map(prev);
                poolQuestions.forEach(q => { if (!next.has(q.id)) next.set(q.id, q); });
                return next;
            });
        }
    };

    const toggleStudent = (uid: string) => {
        setSelectedStudentUids(prev => {
            const next = new Set(prev);
            if (next.has(uid)) next.delete(uid); else next.add(uid);
            return next;
        });
    };

    const toggleAllStudents = () => {
        const filteredUids = filteredStudents.map(s => s.uid);
        setSelectedStudentUids(prev => {
            const next = new Set(prev);
            const allSelected = filteredUids.length > 0 && filteredUids.every(uid => next.has(uid));
            filteredUids.forEach(uid => allSelected ? next.delete(uid) : next.add(uid));
            return next;
        });
    };

    const clearPoolFilters = () => {
        setPoolClassId('all');
        setPoolCourseId('all');
        setPoolDifficulty('all');
        setPoolSkillArea('all');
        setQuestionSearchTerm('');
        setQuestionsCurrentPage(1);
    };

    const handleSave = async () => {
        if (!title.trim() || selectedQuestionIds.length === 0 || (requiresStudents && selectedStudentUids.size === 0)) {
            toast({
                title: 'Eksik Bilgi',
                description: requiresStudents
                    ? 'Başlık, öğrenciler ve en az bir beceri temelli soru gereklidir.'
                    : 'Başlık ve en az bir beceri temelli soru gereklidir.',
                variant: 'destructive',
            });
            return;
        }
        setIsSaving(true);
        try {
            const firstSelectedQuestion = selectedQuestionIds
                .map(id => knownQuestions.get(id))
                .find(Boolean);
            const resolvedCourseId =
                poolCourseId !== 'all'
                    ? poolCourseId
                    : firstSelectedQuestion?.courseId || 'all';
            const resolvedClassId =
                selectedClassId !== 'all'
                    ? selectedClassId
                    : poolClassId !== 'all'
                        ? poolClassId
                        : firstSelectedQuestion?.classId || 'all';
            const cls = classes.find(c => c.id === resolvedClassId);
            const course = courses.find(c => c.id === resolvedCourseId);

            const payload: any = {
                title: title.trim(),
                teacherId: editingExam?.teacherId || '',
                assignmentType: 'deneme',
                classId: resolvedClassId || 'all',
                className: cls?.name || 'Tümü',
                courseId: resolvedCourseId || 'all',
                courseName: course?.title || 'Tümü',
                questionIds: selectedQuestionIds,
                assignedTo: Array.from(selectedStudentUids),
                duration: duration && duration > 0 ? duration : null,
                startDate: startDate ? startDate.toISOString() : null,
                dueDate: dueDate ? dueDate.toISOString() : null,
                topicIds: isAutoExamEdit && editingExam?.topicIds?.length ? editingExam.topicIds : [],
                topicNames: isAutoExamEdit && editingExam?.topicNames?.length ? editingExam.topicNames : [],
                // Beceri temelli denemelerde puanlama zorluk bazlıdır:
                // Kolay 300 / Orta 400 / Zor 500 XP + tümü doğruysa 500 XP bonus (tek seferlik).
                scoringMode: 'difficulty',
                rewardThresholds: [],
            };

            const result = isEditMode && editingExam
                ? await updateExam(editingExam.id, payload)
                : await createExam(payload);

            if (result.success) {
                invalidateCachedAction('teacher-exam-overview');
                if (editingExam?.id) invalidateCachedAction(`teacher-exam-detail:${editingExam.id}`);
                toast({
                    title: 'Başarılı',
                    description: isEditMode ? 'Deneme sınavı güncellendi.' : 'Deneme sınavı oluşturuldu ve öğrencilere atandı.',
                });
                onSaved();
            } else {
                toast({ title: 'Hata', description: result.error || 'Deneme kaydedilemedi.', variant: 'destructive' });
            }
        } catch (err: any) {
            toast({ title: 'Hata', description: err?.message || 'Deneme kaydedilirken bir hata oluştu.', variant: 'destructive' });
        } finally {
            setIsSaving(false);
        }
    };

    const allOnPageSelected = poolQuestions.length > 0 && poolQuestions.every(q => selectedQuestionSet.has(q.id));
    const allFilteredStudentsSelected = filteredStudents.length > 0 && filteredStudents.every(s => selectedStudentUids.has(s.uid));
    const hasPoolFilters = poolClassId !== 'all' || poolCourseId !== 'all' || poolDifficulty !== 'all' || poolSkillArea !== 'all' || questionSearchTerm.trim().length > 0;
    const canSave = title.trim().length > 0 && selectedQuestionIds.length > 0 && (!requiresStudents || selectedStudentUids.size > 0);
    const checklist = [
        { label: 'Başlık girildi', ok: title.trim().length > 0 },
        ...(requiresStudents ? [{ label: `${selectedStudentUids.size} öğrenci seçildi`, ok: selectedStudentUids.size > 0 }] : []),
        { label: `${selectedQuestionIds.length} soru seçildi`, ok: selectedQuestionIds.length > 0 },
    ];

    return (
        <div className="space-y-5">
            {isEditMode && (
                <div className="flex flex-wrap items-center justify-between gap-2 rounded-2xl border border-amber-200 bg-amber-50 px-4 py-3">
                    <p className="flex items-center gap-2 text-xs font-black text-amber-800 sm:text-sm">
                        <FilePenLine className="h-4 w-4" /> Düzenleme modundasınız: {editingExam?.title}
                    </p>
                    <Button
                        type="button"
                        variant="outline"
                        size="sm"
                        onClick={onCancelEdit}
                        className="h-9 rounded-xl border-amber-200 bg-white text-xs font-bold text-amber-800 hover:bg-amber-50"
                    >
                        <ArrowLeft className="mr-1.5 h-3.5 w-3.5" /> Yeni Denemeye Dön
                    </Button>
                </div>
            )}

            {/* ÖZET & HAZIRLIK PANOSU */}
            <section className="relative overflow-hidden rounded-3xl border border-indigo-200/70 bg-gradient-to-br from-white via-indigo-50/50 to-emerald-50/60 p-4 shadow-[0_18px_45px_-28px_rgba(79,70,229,0.45)] sm:p-5">
                <span aria-hidden className="pointer-events-none absolute inset-x-0 top-0 h-1.5 bg-gradient-to-r from-indigo-500 via-violet-500 to-emerald-500" />
                <div className="relative flex flex-wrap items-start justify-between gap-3">
                    <div className="flex min-w-0 items-center gap-3">
                        <span className="flex h-12 w-12 shrink-0 items-center justify-center rounded-2xl bg-gradient-to-br from-indigo-500 via-violet-600 to-fuchsia-600 text-white shadow-lg shadow-indigo-500/25 ring-1 ring-white/30">
                            <Sparkles className="h-6 w-6" />
                        </span>
                        <div>
                            <h2 className="font-headline text-lg font-black tracking-tight text-slate-900 sm:text-xl">
                                {isEditMode ? 'Deneme Sınavını Düzenle' : 'Beceri Temelli Deneme Oluştur'}
                            </h2>
                            <p className="text-xs font-semibold text-slate-500 sm:text-sm">
                                Soldan sınav ayarlarını yapın, sağdaki beceri havuzundan soruları seçip öğrencilere atayın.
                            </p>
                        </div>
                    </div>
                    <div className="flex flex-wrap items-center gap-1.5">
                        {checklist.map(item => (
                            <span
                                key={item.label}
                                className={cn(
                                    'inline-flex min-h-[38px] items-center gap-1.5 rounded-xl border px-2.5 text-[11px] font-black',
                                    item.ok
                                        ? 'border-emerald-200 bg-emerald-50 text-emerald-700'
                                        : 'border-slate-200 bg-white text-slate-500'
                                )}
                            >
                                {item.ok ? <CheckCircle2 className="h-3.5 w-3.5" /> : <XCircle className="h-3.5 w-3.5" />}
                                {item.label}
                            </span>
                        ))}
                    </div>
                </div>

                <div className="relative mt-4 grid grid-cols-2 gap-2.5 lg:grid-cols-4">
                    <MiniStat
                        icon={<ListChecks className="h-4 w-4" />}
                        label="Seçili Soru"
                        value={selectedQuestionIds.length}
                        hint={`${stats.total} beceri sorusu havuzda`}
                        iconClass="border-indigo-200 bg-indigo-50 text-indigo-700"
                    />
                    <MiniStat
                        icon={<Users className="h-4 w-4" />}
                        label="Seçili Öğrenci"
                        value={selectedStudentUids.size}
                        hint={`${filteredStudents.length} öğrenci listeleniyor`}
                        iconClass="border-violet-200 bg-violet-50 text-violet-700"
                    />
                    <MiniStat
                        icon={<Clock className="h-4 w-4" />}
                        label="Süre"
                        value={duration ? `${duration} dk` : '—'}
                        hint={duration ? 'Sınav süresi belirlendi' : 'Süre sınırı yok'}
                        iconClass="border-emerald-200 bg-emerald-50 text-emerald-700"
                    />
                    <MiniStat
                        icon={<Zap className="h-4 w-4" />}
                        label="Tam Çözüm Ödülü"
                        value="+500 XP"
                        hint="Kolay 300 · Orta 400 · Zor 500 XP"
                        iconClass="border-amber-200 bg-amber-50 text-amber-700"
                    />
                </div>
            </section>

            <div className="grid grid-cols-1 gap-5 lg:grid-cols-12">
                {/* SOL: AYARLAR */}
                <div className="space-y-4 lg:sticky lg:top-32 lg:col-span-4 lg:self-start xl:col-span-3">
                    <Card className="relative overflow-hidden rounded-3xl border-slate-200/80 bg-white shadow-sm">
                        <span aria-hidden className="pointer-events-none absolute inset-x-0 top-0 h-1.5 bg-gradient-to-r from-indigo-500 via-violet-500 to-fuchsia-500" />
                        <CardHeader className="pb-3 pt-5">
                            <CardTitle className="flex items-center gap-2.5 text-xs font-black uppercase tracking-wider text-indigo-700">
                                <span className="flex h-9 w-9 items-center justify-center rounded-xl bg-gradient-to-br from-indigo-500 to-violet-600 text-white shadow-md shadow-indigo-500/20">
                                    <FilePenLine className="h-4 w-4" />
                                </span>
                                Sınav Yapılandırması
                            </CardTitle>
                        </CardHeader>
                        <CardContent className="space-y-4">
                            <div className="space-y-1.5">
                                <Label htmlFor="exam-title" className="text-xs font-black uppercase tracking-wider text-slate-500">Başlık</Label>
                                <Input
                                    id="exam-title"
                                    value={title}
                                    onChange={e => setTitle(e.target.value)}
                                    placeholder="Örn: 7. Sınıf 1. Beceri Temelli Deneme"
                                    className="h-11 rounded-xl border-slate-200 bg-slate-50 font-semibold text-slate-900 focus-visible:bg-white"
                                />
                            </div>
                            <div className="grid grid-cols-2 gap-3">
                                <div className="space-y-1.5">
                                    <Label htmlFor="exam-duration" className="text-xs font-black uppercase tracking-wider text-slate-500">Süre (Dk)</Label>
                                    <Input
                                        id="exam-duration"
                                        type="number"
                                        min="0"
                                        value={duration || ''}
                                        onChange={e => setDuration(parseInt(e.target.value, 10) || undefined)}
                                        placeholder="Örn: 40"
                                        className="h-11 rounded-xl border-slate-200 bg-slate-50 font-semibold text-slate-900 focus-visible:bg-white"
                                    />
                                </div>
                                <div className="space-y-1.5">
                                    <Label className="text-xs font-black uppercase tracking-wider text-slate-500">Soru</Label>
                                    <div className="flex h-11 items-center justify-center rounded-xl border border-indigo-200 bg-indigo-50 text-base font-black text-indigo-700">
                                        {selectedQuestionIds.length}
                                    </div>
                                </div>
                            </div>
                            <div className="space-y-2.5 border-t border-slate-100 pt-3">
                                <div className="flex items-center gap-2">
                                    <div className="flex-1">
                                        <Popover>
                                            <PopoverTrigger asChild>
                                                <Button
                                                    variant="outline"
                                                    className={cn(
                                                        'h-11 w-full touch-manipulation justify-start rounded-xl border-slate-200 bg-white text-left text-xs font-bold text-slate-700 hover:bg-slate-50',
                                                        !startDate && 'text-slate-400'
                                                    )}
                                                >
                                                    <CalendarIcon className="mr-2 h-4 w-4 shrink-0 text-indigo-600" />
                                                    <span className="truncate">{safeFormat(startDate, 'Başlangıç Tarihi')}</span>
                                                </Button>
                                            </PopoverTrigger>
                                            <PopoverContent className="w-auto border-slate-200 bg-white p-0">
                                                <Calendar mode="single" selected={startDate} onSelect={setStartDate} initialFocus />
                                            </PopoverContent>
                                        </Popover>
                                    </div>
                                    {startDate && (
                                        <Button
                                            type="button"
                                            variant="ghost"
                                            size="icon"
                                            title="Başlangıç tarihini temizle"
                                            aria-label="Başlangıç tarihini temizle"
                                            onClick={() => setStartDate(undefined)}
                                            className="h-11 w-11 shrink-0 rounded-xl text-slate-400 hover:bg-slate-100 hover:text-slate-700"
                                        >
                                            <X className="h-4 w-4" />
                                        </Button>
                                    )}
                                </div>
                                <div className="flex items-center gap-2">
                                    <div className="flex-1">
                                        <Popover>
                                            <PopoverTrigger asChild>
                                                <Button
                                                    variant="outline"
                                                    className={cn(
                                                        'h-11 w-full touch-manipulation justify-start rounded-xl border-slate-200 bg-white text-left text-xs font-bold text-slate-700 hover:bg-slate-50',
                                                        !dueDate && 'text-slate-400'
                                                    )}
                                                >
                                                    <CalendarIcon className="mr-2 h-4 w-4 shrink-0 text-rose-600" />
                                                    <span className="truncate">{safeFormat(dueDate, 'Bitiş Tarihi')}</span>
                                                </Button>
                                            </PopoverTrigger>
                                            <PopoverContent className="w-auto border-slate-200 bg-white p-0">
                                                <Calendar mode="single" selected={dueDate} onSelect={setDueDate} initialFocus />
                                            </PopoverContent>
                                        </Popover>
                                    </div>
                                    {dueDate && (
                                        <Button
                                            type="button"
                                            variant="ghost"
                                            size="icon"
                                            title="Bitiş tarihini temizle"
                                            aria-label="Bitiş tarihini temizle"
                                            onClick={() => setDueDate(undefined)}
                                            className="h-11 w-11 shrink-0 rounded-xl text-slate-400 hover:bg-slate-100 hover:text-slate-700"
                                        >
                                            <X className="h-4 w-4" />
                                        </Button>
                                    )}
                                </div>
                            </div>
                        </CardContent>
                    </Card>

                    <Card className="relative overflow-hidden rounded-3xl border-amber-200/80 bg-white shadow-sm">
                        <span aria-hidden className="pointer-events-none absolute inset-x-0 top-0 h-1.5 bg-gradient-to-r from-amber-400 via-orange-500 to-rose-500" />
                        <div className="flex items-center justify-between gap-2 border-b border-amber-100 bg-amber-50/70 px-4 pb-3 pt-5">
                            <CardTitle className="flex items-center gap-2 text-xs font-black uppercase tracking-wider text-amber-800">
                                <Zap className="h-4 w-4 fill-amber-400 text-amber-500" /> Puanlama Sistemi
                            </CardTitle>
                        </div>
                        <CardContent className="space-y-2.5 p-4">
                            <div className="grid grid-cols-3 gap-2">
                                <div className="rounded-xl border border-emerald-200 bg-emerald-50 px-2 py-2.5 text-center">
                                    <p className="text-[10px] font-black uppercase tracking-wider text-emerald-600">Kolay</p>
                                    <p className="mt-0.5 text-sm font-black text-emerald-800 tabular-nums">300 XP</p>
                                </div>
                                <div className="rounded-xl border border-sky-200 bg-sky-50 px-2 py-2.5 text-center">
                                    <p className="text-[10px] font-black uppercase tracking-wider text-sky-600">Orta</p>
                                    <p className="mt-0.5 text-sm font-black text-sky-800 tabular-nums">400 XP</p>
                                </div>
                                <div className="rounded-xl border border-rose-200 bg-rose-50 px-2 py-2.5 text-center">
                                    <p className="text-[10px] font-black uppercase tracking-wider text-rose-600">Zor</p>
                                    <p className="mt-0.5 text-sm font-black text-rose-800 tabular-nums">500 XP</p>
                                </div>
                            </div>
                            <p className="rounded-xl border border-amber-200 bg-amber-50/70 px-3 py-2.5 text-[11px] font-bold leading-snug text-amber-800">
                                Her doğru cevap sorunun zorluğuna göre puan kazandırır. Tüm sorular doğruysa ekstra <span className="font-black">+500 XP Tam Çözüm Ödülü</span> verilir. Her deneme yalnızca <span className="font-black">bir kez</span> çözülebilir.
                            </p>
                        </CardContent>
                    </Card>

                    <Card className="relative overflow-hidden rounded-3xl border-slate-200/80 bg-white shadow-sm">
                        <span aria-hidden className="pointer-events-none absolute inset-x-0 top-0 h-1.5 bg-gradient-to-r from-violet-500 via-purple-500 to-fuchsia-500" />
                        <CardHeader className="pb-3 pt-5">
                            <CardTitle className="flex items-center justify-between gap-2 text-xs font-black uppercase tracking-wider text-violet-700">
                                <span className="flex items-center gap-2">
                                    <span className="flex h-9 w-9 items-center justify-center rounded-xl bg-gradient-to-br from-violet-500 to-fuchsia-600 text-white shadow-md shadow-violet-500/20">
                                        <Users className="h-4 w-4" />
                                    </span>
                                    Öğrenciler
                                </span>
                                <span className="rounded-lg border border-violet-200 bg-violet-50 px-2 py-1 text-[11px] font-black text-violet-700">
                                    {selectedStudentUids.size} seçili
                                </span>
                            </CardTitle>
                        </CardHeader>
                        <CardContent className="space-y-3">
                            <div className="grid grid-cols-2 gap-2">
                                <Select value={selectedClassId} onValueChange={v => { setSelectedClassId(v); setSelectedBranch('all'); }}>
                                    <SelectTrigger className="h-11 touch-manipulation rounded-xl border-slate-200 bg-slate-50 text-sm font-bold text-slate-900">
                                        <GraduationCap className="mr-1.5 h-4 w-4 shrink-0 text-indigo-500" />
                                        <SelectValue placeholder="Sınıf" />
                                    </SelectTrigger>
                                    <SelectContent className="border-slate-200 bg-white text-slate-900">
                                        <SelectItem value="all">Tüm Sınıflar</SelectItem>
                                        {classes.map(c => <SelectItem key={c.id} value={c.id}>{c.name}</SelectItem>)}
                                    </SelectContent>
                                </Select>
                                <Select value={selectedBranch} onValueChange={setSelectedBranch} disabled={selectedClassId === 'all'}>
                                    <SelectTrigger className="h-11 touch-manipulation rounded-xl border-slate-200 bg-slate-50 text-sm font-bold text-slate-900 disabled:opacity-50">
                                        <Layers className="mr-1.5 h-4 w-4 shrink-0 text-fuchsia-500" />
                                        <SelectValue placeholder="Şube" />
                                    </SelectTrigger>
                                    <SelectContent className="border-slate-200 bg-white text-slate-900">
                                        <SelectItem value="all">Tüm Şubeler</SelectItem>
                                        {selectedClassObj?.branches?.map(b => <SelectItem key={b} value={b}>{b}</SelectItem>)}
                                    </SelectContent>
                                </Select>
                            </div>
                            <div className="relative">
                                <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400" />
                                <Input
                                    placeholder="Öğrenci ara..."
                                    value={studentSearchTerm}
                                    onChange={e => setStudentSearchTerm(e.target.value)}
                                    className="h-11 rounded-xl border-slate-200 bg-slate-50 pl-9 text-sm font-semibold text-slate-900 focus-visible:bg-white"
                                />
                                {studentSearchTerm && (
                                    <button
                                        type="button"
                                        onClick={() => setStudentSearchTerm('')}
                                        aria-label="Öğrenci aramasını temizle"
                                        className="absolute right-2 top-1/2 flex h-8 w-8 -translate-y-1/2 items-center justify-center rounded-lg text-slate-400 hover:bg-slate-200 hover:text-slate-700"
                                    >
                                        <X className="h-4 w-4" />
                                    </button>
                                )}
                            </div>
                            <div className="overflow-hidden rounded-2xl border border-slate-200 bg-slate-50/70">
                                <div className="flex items-center justify-between gap-2 border-b border-slate-200 bg-white px-3 py-2">
                                    <span className="text-[10px] font-black uppercase tracking-wider text-slate-500">
                                        Öğrenci Listesi ({filteredStudents.length})
                                    </span>
                                    <button
                                        type="button"
                                        onClick={toggleAllStudents}
                                        className="inline-flex min-h-[36px] touch-manipulation items-center rounded-lg px-2 text-[11px] font-black text-indigo-700 transition-colors hover:bg-indigo-50"
                                    >
                                        {allFilteredStudentsSelected ? 'Seçimi Kaldır' : 'Tümünü Seç'}
                                    </button>
                                </div>
                                <ScrollArea className="h-52 p-1.5">
                                    {filteredStudents.length === 0 ? (
                                        <p className="px-3 py-8 text-center text-xs font-semibold text-slate-400">Öğrenci bulunamadı.</p>
                                    ) : (
                                        <div className="space-y-0.5">
                                            {filteredStudents.map(student => {
                                                const selected = selectedStudentUids.has(student.uid);
                                                return (
                                                    <div
                                                        key={student.uid}
                                                        role="button"
                                                        tabIndex={0}
                                                        onClick={() => toggleStudent(student.uid)}
                                                        onKeyDown={(e) => {
                                                            if (e.key === 'Enter' || e.key === ' ') {
                                                                e.preventDefault();
                                                                toggleStudent(student.uid);
                                                            }
                                                        }}
                                                        className={cn(
                                                            'flex min-h-[44px] cursor-pointer items-center gap-2.5 rounded-xl px-2.5 py-1.5 transition-colors',
                                                            selected ? 'bg-indigo-50 ring-1 ring-indigo-200' : 'hover:bg-white'
                                                        )}
                                                    >
                                                        <span onClick={(e) => e.stopPropagation()} onKeyDown={(e) => e.stopPropagation()} className="shrink-0">
                                                            <Checkbox
                                                                checked={selected}
                                                                onCheckedChange={() => toggleStudent(student.uid)}
                                                                aria-label={`${student.displayName} öğrencisini seç`}
                                                                className="border-slate-300 data-[state=checked]:border-indigo-600 data-[state=checked]:bg-indigo-600"
                                                            />
                                                        </span>
                                                        <UserAvatar user={student} className="h-7 w-7 shrink-0" />
                                                        <span className={cn('min-w-0 flex-1 truncate text-xs font-bold', selected ? 'text-indigo-900' : 'text-slate-700')}>
                                                            {student.displayName}
                                                        </span>
                                                    </div>
                                                );
                                            })}
                                        </div>
                                    )}
                                </ScrollArea>
                            </div>
                        </CardContent>
                    </Card>
                </div>

                {/* SAĞ: BECERİ TEMELLİ SORU HAVUZU */}
                <div className="space-y-4 lg:col-span-8 xl:col-span-9">
                    {selectedQuestionIds.length > 0 && (
                        <div className="rounded-3xl border border-indigo-200/80 bg-white p-3.5 shadow-sm">
                            <div className="mb-2 flex flex-wrap items-center justify-between gap-2">
                                <p className="flex items-center gap-2 text-xs font-black text-indigo-800">
                                    <ListChecks className="h-4 w-4" /> Sınava Seçilen Sorular ({selectedQuestionIds.length})
                                </p>
                                <Button
                                    type="button"
                                    variant="ghost"
                                    size="sm"
                                    onClick={() => setSelectedQuestionIds([])}
                                    className="h-8 rounded-lg text-[11px] font-bold text-slate-500 hover:bg-rose-50 hover:text-rose-600"
                                >
                                    Tümünü Kaldır
                                </Button>
                            </div>
                            <div className="flex flex-wrap gap-1.5">
                                {selectedQuestionIds.map((id, index) => {
                                    const q = knownQuestions.get(id);
                                    return (
                                        <span
                                            key={id}
                                            className="inline-flex max-w-full items-center gap-1.5 rounded-xl border border-indigo-200 bg-indigo-50 px-2 py-1 text-[11px] font-bold text-indigo-800"
                                        >
                                            <span className="flex h-5 w-5 shrink-0 items-center justify-center rounded-md bg-indigo-600 text-[10px] font-black text-white">
                                                {index + 1}
                                            </span>
                                            <span className="max-w-[230px] truncate">{q?.text || 'Soru'}</span>
                                            <button
                                                type="button"
                                                onClick={() => removeSelectedQuestion(id)}
                                                aria-label="Soruyu sınavdan çıkar"
                                                className="flex h-5 w-5 shrink-0 items-center justify-center rounded-md text-indigo-500 hover:bg-white hover:text-rose-600"
                                            >
                                                <X className="h-3.5 w-3.5" />
                                            </button>
                                        </span>
                                    );
                                })}
                            </div>
                        </div>
                    )}

                    <Card className="relative overflow-hidden rounded-3xl border-slate-200/80 bg-white shadow-[0_18px_45px_-30px_rgba(15,23,42,0.4)]">
                        <span aria-hidden className="pointer-events-none absolute inset-x-0 top-0 h-1.5 bg-gradient-to-r from-indigo-500 via-violet-500 to-fuchsia-500" />
                        <CardHeader className="space-y-4 border-b border-slate-100 bg-gradient-to-r from-slate-50 via-white to-indigo-50/50 px-4 pb-4 pt-5 sm:px-6">
                            <div className="flex flex-col gap-3 md:flex-row md:items-center md:justify-between">
                                <CardTitle className="flex items-center gap-2.5 text-base font-black text-slate-900">
                                    <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-2xl bg-gradient-to-br from-indigo-500 to-violet-600 text-white shadow-md shadow-indigo-500/20">
                                        <BookOpen className="h-5 w-5" />
                                    </span>
                                    <span>
                                        Beceri Soruları Havuzu
                                        <span className="ml-2 rounded-lg border border-indigo-200 bg-indigo-50 px-2 py-0.5 text-[11px] font-black text-indigo-700">
                                            {selectedQuestionIds.length} seçili
                                        </span>
                                    </span>
                                </CardTitle>

                                <div className="flex w-full flex-col gap-2 sm:flex-row md:w-auto">
                                    <div className="relative flex-grow md:w-64">
                                        <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400" />
                                        <Input
                                            placeholder="Uyarıcı veya soru ara..."
                                            value={questionSearchTerm}
                                            onChange={e => setQuestionSearchTerm(e.target.value)}
                                            className="h-11 rounded-xl border-slate-200 bg-white pl-9 pr-9 text-sm font-semibold text-slate-900"
                                        />
                                        {questionSearchTerm && (
                                            <button
                                                type="button"
                                                onClick={() => setQuestionSearchTerm('')}
                                                aria-label="Soru aramasını temizle"
                                                className="absolute right-2 top-1/2 flex h-8 w-8 -translate-y-1/2 items-center justify-center rounded-lg text-slate-400 hover:bg-slate-100 hover:text-slate-700"
                                            >
                                                <X className="h-4 w-4" />
                                            </button>
                                        )}
                                    </div>
                                    <Button
                                        type="button"
                                        variant="outline"
                                        onClick={toggleAllQuestions}
                                        disabled={poolQuestions.length === 0}
                                        className={cn(
                                            'h-11 touch-manipulation rounded-xl px-4 text-xs font-bold',
                                            allOnPageSelected
                                                ? 'border-indigo-300 bg-indigo-50 text-indigo-700 hover:bg-indigo-100'
                                                : 'border-slate-200 bg-white text-slate-700 hover:bg-slate-50'
                                        )}
                                    >
                                        {allOnPageSelected ? <><X className="mr-1.5 h-4 w-4" /> Bırak</> : <><CheckCircle2 className="mr-1.5 h-4 w-4" /> Hepsini Seç</>}
                                    </Button>
                                </div>
                            </div>

                            <div className="grid grid-cols-1 gap-2 sm:grid-cols-2 lg:grid-cols-4">
                                <Select value={poolClassId} onValueChange={v => { setPoolClassId(v); setPoolCourseId('all'); }}>
                                    <SelectTrigger className="h-11 touch-manipulation rounded-xl border-slate-200 bg-white text-sm font-bold text-slate-800">
                                        <GraduationCap className="mr-1.5 h-4 w-4 shrink-0 text-indigo-500" />
                                        <SelectValue placeholder="Sınıf" />
                                    </SelectTrigger>
                                    <SelectContent className="border-slate-200 bg-white text-slate-900">
                                        <SelectItem value="all">Tüm Sınıflar</SelectItem>
                                        {classes.map(c => <SelectItem key={c.id} value={c.id}>{c.name}</SelectItem>)}
                                    </SelectContent>
                                </Select>
                                <Select value={poolCourseId} onValueChange={setPoolCourseId}>
                                    <SelectTrigger className="h-11 touch-manipulation rounded-xl border-slate-200 bg-white text-sm font-bold text-slate-800">
                                        <BookOpen className="mr-1.5 h-4 w-4 shrink-0 text-violet-500" />
                                        <SelectValue placeholder="Ders" />
                                    </SelectTrigger>
                                    <SelectContent className="border-slate-200 bg-white text-slate-900">
                                        <SelectItem value="all">Tüm Dersler</SelectItem>
                                        {filteredCourses.map(c => (
                                            <SelectItem key={c.id} value={c.id}>
                                                {c.title}{poolClassId === 'all' && c.className ? ` · ${c.className}` : ''}
                                            </SelectItem>
                                        ))}
                                    </SelectContent>
                                </Select>
                                <Select value={poolDifficulty} onValueChange={setPoolDifficulty}>
                                    <SelectTrigger className="h-11 touch-manipulation rounded-xl border-slate-200 bg-white text-sm font-bold text-slate-800">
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
                                <Select value={poolSkillArea} onValueChange={setPoolSkillArea}>
                                    <SelectTrigger className="h-11 touch-manipulation rounded-xl border-slate-200 bg-white text-sm font-bold text-slate-800">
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
                        </CardHeader>

                        <CardContent className="p-4 sm:p-6">
                            <div className="mb-4 flex flex-wrap items-center justify-between gap-2 rounded-2xl border border-slate-100 bg-slate-50/70 px-3 py-2 text-[11px] font-bold text-slate-500">
                                <span className="inline-flex items-center gap-1.5 rounded-lg bg-white px-2.5 py-1.5 text-slate-700 ring-1 ring-slate-200/70">
                                    {isPoolLoading ? <Loader2 className="h-3.5 w-3.5 animate-spin text-indigo-500" /> : <FileQuestion className="h-3.5 w-3.5 text-indigo-500" />}
                                    {poolTotal} beceri sorusu listeleniyor
                                </span>
                                <div className="flex flex-wrap items-center gap-1.5">
                                    {selectedQuestionIds.length > 0 && (
                                        <span className="inline-flex items-center gap-1.5 rounded-lg bg-indigo-50 px-2.5 py-1.5 text-indigo-700 ring-1 ring-indigo-200/70">
                                            <CheckCircle2 className="h-3.5 w-3.5" />
                                            {selectedQuestionIds.length} soru sınava eklendi
                                        </span>
                                    )}
                                    {hasPoolFilters && (
                                        <button
                                            type="button"
                                            onClick={clearPoolFilters}
                                            className="inline-flex min-h-[34px] touch-manipulation items-center gap-1 rounded-lg px-2 text-[11px] font-black text-slate-500 hover:bg-white hover:text-slate-900"
                                        >
                                            <RotateCcw className="h-3.5 w-3.5" /> Filtreleri temizle
                                        </button>
                                    )}
                                </div>
                            </div>

                            <div className="grid grid-cols-1 gap-3 md:grid-cols-2 xl:grid-cols-3">
                                {isPoolLoading && poolQuestions.length === 0 ? (
                                    <div className="col-span-full flex flex-col items-center justify-center gap-3 rounded-3xl border border-slate-200 bg-slate-50/70 px-6 py-16 text-center">
                                        <Loader2 className="h-8 w-8 animate-spin text-indigo-600" />
                                        <p className="text-sm font-bold text-slate-500">Beceri temelli sorular yükleniyor...</p>
                                    </div>
                                ) : poolQuestions.length > 0 ? (
                                    poolQuestions.map(q => (
                                        <QuestionSelectionCard
                                            key={q.id}
                                            question={q}
                                            isSelected={selectedQuestionSet.has(q.id)}
                                            onToggle={() => toggleQuestion(q)}
                                        />
                                    ))
                                ) : (
                                    <div className="col-span-full flex flex-col items-center justify-center gap-3 rounded-3xl border-2 border-dashed border-slate-200 bg-slate-50/70 px-6 py-16 text-center">
                                        <span className="flex h-14 w-14 items-center justify-center rounded-2xl bg-white text-slate-400 shadow-sm">
                                            <FileQuestion className="h-7 w-7" />
                                        </span>
                                        <div>
                                            <p className="text-base font-black text-slate-700">{poolError ? 'Sorular yüklenemedi' : 'Soru bulunamadı'}</p>
                                            <p className="mt-1 text-sm font-medium text-slate-500">
                                                {poolError || 'Filtreleri değiştirin veya "Beceri Havuzu" sekmesinden yeni soru ekleyin / AI ile üretin.'}
                                            </p>
                                        </div>
                                    </div>
                                )}
                            </div>
                        </CardContent>

                        {totalQuestionPages > 1 && (
                            <div className="flex flex-wrap items-center justify-between gap-3 border-t border-slate-100 bg-slate-50/70 px-4 py-4 sm:px-6">
                                <span className="text-xs font-bold text-slate-500">
                                    Toplam {poolTotal} soru · Sayfa {questionsCurrentPage} / {totalQuestionPages}
                                </span>
                                <div className="flex items-center gap-2">
                                    <Button
                                        type="button"
                                        variant="outline"
                                        onClick={() => setQuestionsCurrentPage(p => Math.max(1, p - 1))}
                                        disabled={questionsCurrentPage === 1}
                                        className="h-11 touch-manipulation rounded-xl border-slate-200 bg-white px-4 text-xs font-bold text-slate-700 hover:bg-slate-50"
                                    >
                                        <ChevronLeft className="mr-1 h-4 w-4" /> Önceki
                                    </Button>
                                    <Badge className="h-8 rounded-lg border-slate-200 bg-white px-3 text-xs font-black text-slate-700">
                                        {questionsCurrentPage} / {totalQuestionPages}
                                    </Badge>
                                    <Button
                                        type="button"
                                        variant="outline"
                                        onClick={() => setQuestionsCurrentPage(p => Math.min(totalQuestionPages, p + 1))}
                                        disabled={questionsCurrentPage >= totalQuestionPages}
                                        className="h-11 touch-manipulation rounded-xl border-slate-200 bg-white px-4 text-xs font-bold text-slate-700 hover:bg-slate-50"
                                    >
                                        Sonraki <ChevronRight className="ml-1 h-4 w-4" />
                                    </Button>
                                </div>
                            </div>
                        )}
                    </Card>
                </div>
            </div>

            {/* ALT KAYDETME ÇUBUĞU */}
            <div className="flex flex-col gap-3 rounded-3xl border border-slate-200/80 bg-white/90 p-4 shadow-sm backdrop-blur sm:flex-row sm:items-center sm:justify-between">
                <div className="flex flex-wrap items-center gap-2 text-xs font-bold text-slate-600">
                    <span className="inline-flex items-center gap-1.5 rounded-xl bg-indigo-50 px-3 py-2 text-indigo-700 ring-1 ring-indigo-100">
                        <ListChecks className="h-4 w-4" /> {selectedQuestionIds.length} soru
                    </span>
                    <span className="inline-flex items-center gap-1.5 rounded-xl bg-violet-50 px-3 py-2 text-violet-700 ring-1 ring-violet-100">
                        <Users className="h-4 w-4" /> {selectedStudentUids.size} öğrenci
                    </span>
                    <span className={cn(
                        'inline-flex items-center gap-1.5 rounded-xl px-3 py-2 ring-1',
                        canSave ? 'bg-emerald-50 text-emerald-700 ring-emerald-100' : 'bg-amber-50 text-amber-700 ring-amber-100'
                    )}>
                        {canSave ? <CheckCircle2 className="h-4 w-4" /> : <XCircle className="h-4 w-4" />}
                        {canSave ? 'Kaydetmeye hazır' : 'Başlık, öğrenci ve soru seçimi gerekli'}
                    </span>
                </div>
                <Button
                    onClick={handleSave}
                    disabled={isSaving}
                    className="h-12 w-full touch-manipulation rounded-xl bg-gradient-to-r from-emerald-500 via-teal-600 to-cyan-600 px-6 font-bold text-white shadow-md shadow-emerald-500/20 hover:brightness-105 focus-visible:outline-none focus-visible:ring-4 focus-visible:ring-amber-400 sm:w-auto"
                >
                    {isSaving ? <Loader2 className="mr-2 h-4 w-4 animate-spin" /> : <Save className="mr-2 h-4 w-4" />}
                    {isEditMode ? 'Değişiklikleri Kaydet' : 'Denemeyi Oluştur ve Ata'}
                </Button>
            </div>
        </div>
    );
}
