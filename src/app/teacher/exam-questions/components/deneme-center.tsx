'use client';

import { useCallback, useEffect, useState } from 'react';
import { useRouter, useSearchParams } from 'next/navigation';
import type { Assignment, SchoolClass, UserProfile } from '@/lib/types';
import type { CenterCourse, DenemeTab, SkillPoolStats } from '../types';
import { getDenemeCenterData, getSkillPoolStatsAction } from '../actions';
import { getTeacherExams } from '@/app/teacher/exams/actions';
import { cn } from '@/lib/utils';
import { TeacherShell } from '@/components/teacher-shell';
import { PoolTab } from './pool-tab';
import { ExamBuilderTab } from './exam-builder-tab';
import { ExamsTab } from './exams-tab';
import { Button } from '@/components/ui/button';
import {
    FileQuestion,
    FilePenLine,
    ClipboardCheck,
    Loader2,
    AlertTriangle,
    Layers,
    Sparkles,
} from 'lucide-react';

const EMPTY_STATS: SkillPoolStats = {
    total: 0,
    difficultyCounts: { Kolay: 0, Orta: 0, Zor: 0 },
    skillAreas: [],
    classCounts: {},
    courseCounts: {},
};

function parseTab(value: string | null, hasEdit: boolean): DenemeTab {
    if (value === 'create' || value === 'exams' || value === 'pool') return value;
    return hasEdit ? 'create' : 'pool';
}

export function DenemeCenter() {
    const router = useRouter();
    const searchParams = useSearchParams();

    const tabParam = searchParams.get('tab');
    const editParam = searchParams.get('edit');
    const [tab, setTab] = useState<DenemeTab>(() => parseTab(tabParam, Boolean(editParam)));

    const [isLoading, setIsLoading] = useState(true);
    const [loadError, setLoadError] = useState<string | null>(null);
    const [classes, setClasses] = useState<SchoolClass[]>([]);
    const [courses, setCourses] = useState<CenterCourse[]>([]);
    const [students, setStudents] = useState<UserProfile[]>([]);
    const [exams, setExams] = useState<Assignment[]>([]);
    const [stats, setStats] = useState<SkillPoolStats>(EMPTY_STATS);

    const loadData = useCallback(async () => {
        setIsLoading(true);
        setLoadError(null);
        try {
            const result = await getDenemeCenterData();
            if (result.success) {
                setClasses(result.classes || []);
                setCourses(result.courses || []);
                setStudents(result.students || []);
                setExams(result.exams || []);
                setStats(result.stats || EMPTY_STATS);
            } else {
                setLoadError(result.error || 'Deneme merkezi verileri yüklenemedi.');
            }
        } catch (err: any) {
            setLoadError(err?.message || 'Deneme merkezi verileri yüklenemedi.');
        } finally {
            setIsLoading(false);
        }
    }, []);

    useEffect(() => {
        loadData();
    }, [loadData]);

    useEffect(() => {
        const nextTab = parseTab(tabParam, Boolean(editParam));
        setTab(prev => (prev === nextTab ? prev : nextTab));
    }, [tabParam, editParam]);

    const refreshStats = useCallback(async () => {
        try {
            const result = await getSkillPoolStatsAction();
            if (result.success && result.stats) setStats(result.stats);
        } catch {
            // istatistik tazeleme başarısız olsa da havuz çalışmaya devam eder
        }
    }, []);

    const refreshExams = useCallback(async () => {
        try {
            const result = await getTeacherExams();
            if (result.success && result.data) setExams(result.data);
        } catch {
            // liste tazeleme hatası sessizce yutulur
        }
    }, []);

    const changeTab = (nextTab: DenemeTab) => {
        setTab(nextTab);
        router.replace(`/teacher/exam-questions?tab=${nextTab}`, { scroll: false });
    };

    const handleEditExam = (exam: Assignment) => {
        setTab('create');
        router.replace(`/teacher/exam-questions?tab=create&edit=${exam.id}`, { scroll: false });
        if (typeof window !== 'undefined') window.scrollTo({ top: 0, behavior: 'smooth' });
    };

    const handleCancelEdit = () => {
        router.replace('/teacher/exam-questions?tab=create', { scroll: false });
    };

    const handleExamSaved = async () => {
        await refreshExams();
        setTab('exams');
        router.replace('/teacher/exam-questions?tab=exams', { scroll: false });
    };

    const editingExam = editParam ? exams.find(exam => exam.id === editParam) || null : null;

    if (isLoading) {
        return (
            <TeacherShell
                title="Deneme Merkezi"
                subtitle="Beceri temelli soru havuzu ve deneme oluşturma"
                icon={<FileQuestion className="h-5 w-5 text-white" />}
                maxWidthClass="max-w-7xl"
            >
                <div className="flex flex-col items-center justify-center gap-4 rounded-3xl border border-slate-200/80 bg-white/80 py-24">
                    <Loader2 className="h-10 w-10 animate-spin text-indigo-600" />
                    <p className="text-sm font-bold text-slate-500">Deneme Merkezi hazırlanıyor...</p>
                </div>
            </TeacherShell>
        );
    }

    if (loadError) {
        return (
            <TeacherShell
                title="Deneme Merkezi"
                subtitle="Beceri temelli soru havuzu ve deneme oluşturma"
                icon={<FileQuestion className="h-5 w-5 text-white" />}
                maxWidthClass="max-w-7xl"
            >
                <div className="flex flex-col items-center justify-center gap-4 rounded-3xl border border-rose-200 bg-white px-6 py-16 text-center shadow-sm">
                    <span className="flex h-14 w-14 items-center justify-center rounded-2xl bg-rose-50 text-rose-500">
                        <AlertTriangle className="h-7 w-7" />
                    </span>
                    <div>
                        <p className="text-base font-black text-slate-800">Veriler yüklenemedi</p>
                        <p className="mt-1 text-sm font-medium text-slate-500">{loadError}</p>
                    </div>
                    <Button
                        type="button"
                        onClick={loadData}
                        className="h-11 rounded-xl bg-gradient-to-r from-indigo-500 to-violet-600 px-5 text-xs font-bold text-white"
                    >
                        Tekrar Dene
                    </Button>
                </div>
            </TeacherShell>
        );
    }

    const tabs: { id: DenemeTab; label: string; hint: string; icon: React.ReactNode; count?: number }[] = [
        {
            id: 'pool',
            label: 'Beceri Havuzu',
            hint: 'Uyarıcılı soruları yönet',
            icon: <Layers className="h-4 w-4" />,
            count: stats.total,
        },
        {
            id: 'create',
            label: editingExam ? 'Denemeyi Düzenle' : 'Deneme Oluştur',
            hint: 'Sorulardan sınav hazırla',
            icon: <Sparkles className="h-4 w-4" />,
        },
        {
            id: 'exams',
            label: 'Denemeler',
            hint: 'Oluşturduğun denemeler',
            icon: <ClipboardCheck className="h-4 w-4" />,
            count: exams.length,
        },
    ];

    return (
        <TeacherShell
            title="Deneme Merkezi"
            subtitle="Beceri temelli soruları yönetin ve tek ekrandan deneme oluşturun"
            badge={`${stats.total} beceri sorusu`}
            icon={<FileQuestion className="h-5 w-5 text-white" />}
            maxWidthClass="max-w-7xl"
        >
            <div className="space-y-5">
                {/* SEKMELER */}
                <nav className="grid grid-cols-1 gap-2 rounded-3xl border border-slate-200/80 bg-white/90 p-2 shadow-sm backdrop-blur sm:grid-cols-3">
                    {tabs.map(item => {
                        const active = tab === item.id;
                        return (
                            <button
                                key={item.id}
                                type="button"
                                onClick={() => changeTab(item.id)}
                                aria-current={active ? 'page' : undefined}
                                className={cn(
                                    'group flex min-h-[62px] touch-manipulation items-center gap-3 rounded-2xl border-2 px-3.5 py-2.5 text-left transition-all active:translate-y-[1px]',
                                    active
                                        ? 'border-indigo-300 bg-gradient-to-r from-indigo-500 via-violet-600 to-fuchsia-600 text-white shadow-md shadow-indigo-500/20'
                                        : 'border-transparent bg-slate-50/80 text-slate-700 hover:border-indigo-200 hover:bg-indigo-50/60'
                                )}
                            >
                                <span
                                    className={cn(
                                        'flex h-10 w-10 shrink-0 items-center justify-center rounded-xl border',
                                        active
                                            ? 'border-white/30 bg-white/15 text-white'
                                            : 'border-slate-200 bg-white text-indigo-600'
                                    )}
                                >
                                    {item.icon}
                                </span>
                                <span className="min-w-0 flex-1">
                                    <span className="flex items-center gap-2">
                                        <span className="truncate text-sm font-black">{item.label}</span>
                                        {typeof item.count === 'number' && (
                                            <span
                                                className={cn(
                                                    'rounded-lg px-1.5 py-0.5 text-[10px] font-black',
                                                    active ? 'bg-white/20 text-white' : 'bg-white text-indigo-700 ring-1 ring-indigo-100'
                                                )}
                                            >
                                                {item.count}
                                            </span>
                                        )}
                                    </span>
                                    <span className={cn('mt-0.5 block truncate text-[11px] font-semibold', active ? 'text-white/80' : 'text-slate-500')}>
                                        {item.hint}
                                    </span>
                                </span>
                            </button>
                        );
                    })}
                </nav>

                {tab === 'pool' && (
                    <PoolTab
                        classes={classes}
                        courses={courses}
                        stats={stats}
                        onDataChanged={refreshStats}
                    />
                )}

                {tab === 'create' && (
                    <ExamBuilderTab
                        classes={classes}
                        courses={courses}
                        students={students}
                        stats={stats}
                        editingExam={editingExam}
                        onSaved={handleExamSaved}
                        onCancelEdit={handleCancelEdit}
                    />
                )}

                {tab === 'exams' && (
                    <ExamsTab
                        exams={exams}
                        onEdit={handleEditExam}
                        onGoCreate={() => changeTab('create')}
                        onChanged={refreshExams}
                    />
                )}
            </div>
        </TeacherShell>
    );
}
