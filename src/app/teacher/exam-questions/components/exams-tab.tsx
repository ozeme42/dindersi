'use client';

import { useMemo, useState } from 'react';
import Link from 'next/link';
import type { Assignment } from '@/lib/types';
import { deleteExam } from '@/app/teacher/exams/actions';
import { invalidateCachedAction } from '@/hooks/use-cached-action';
import { generateAutoExamsAction } from '../actions';
import { useToast } from '@/hooks/use-toast';
import { Button } from '@/components/ui/button';
import { Badge } from '@/components/ui/badge';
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
    FilePenLine,
    Trash2,
    Loader2,
    BarChart3,
    ClipboardCheck,
    Calendar as CalendarIcon,
    Clock,
    Users,
    ListChecks,
    GraduationCap,
    BookOpen,
    Sparkles,
    Wand2,
    ShieldCheck,
    Layers,
} from 'lucide-react';
import { format, isValid } from 'date-fns';
import { tr } from 'date-fns/locale';

type ExamsTabProps = {
    exams: Assignment[];
    onEdit: (exam: Assignment) => void;
    onGoCreate: () => void;
    onChanged: () => void | Promise<void>;
};

const safeFormat = (date: any, fallback = '—') => {
    if (!date) return fallback;
    try {
        const d = date instanceof Date ? date : (date?.toDate ? date.toDate() : new Date(date));
        if (!isValid(d)) return fallback;
        return format(d, 'd MMM yyyy', { locale: tr });
    } catch {
        return fallback;
    }
};

type AutoUnitGroup = {
    unitName: string;
    topics: { topicName: string; exams: Assignment[] }[];
};

export function ExamsTab({ exams, onEdit, onGoCreate, onChanged }: ExamsTabProps) {
    const { toast } = useToast();
    const [deletingId, setDeletingId] = useState<string | null>(null);
    const [isGenerating, setIsGenerating] = useState(false);

    const manualExams = useMemo(
        () => exams.filter(exam => !exam.isAutoExam),
        [exams]
    );

    const autoUnits = useMemo<AutoUnitGroup[]>(() => {
        const unitMap = new Map<string, Map<string, Assignment[]>>();
        exams
            .filter(exam => exam.isAutoExam)
            .slice()
            .sort((a, b) => {
                const orderDiff = Number(a.autoExamSortOrder || 0) - Number(b.autoExamSortOrder || 0);
                if (orderDiff !== 0) return orderDiff;
                return Number(a.autoExamSetNumber || 0) - Number(b.autoExamSetNumber || 0);
            })
            .forEach(exam => {
                const unitName = exam.unitName || exam.courseName || 'Konular';
                const topicName = exam.topicName || exam.topicNames?.[0] || exam.title;
                if (!unitMap.has(unitName)) unitMap.set(unitName, new Map());
                const topicMap = unitMap.get(unitName)!;
                if (!topicMap.has(topicName)) topicMap.set(topicName, []);
                topicMap.get(topicName)!.push(exam);
            });

        return Array.from(unitMap.entries()).map(([unitName, topicMap]) => ({
            unitName,
            topics: Array.from(topicMap.entries()).map(([topicName, topicExams]) => ({
                topicName,
                exams: topicExams.sort(
                    (a, b) => Number(a.autoExamSetNumber || 0) - Number(b.autoExamSetNumber || 0)
                ),
            })),
        }));
    }, [exams]);

    const autoExamCount = exams.filter(exam => exam.isAutoExam).length;

    const handleGenerateAutoExams = async () => {
        setIsGenerating(true);
        try {
            const result = await generateAutoExamsAction();
            if (result.success) {
                invalidateCachedAction('teacher-exam-overview');
                const created = result.created || 0;
                const skipped = result.skipped || 0;
                toast({
                    title: created > 0 ? 'Otomatik Denemeler Oluşturuldu' : 'Denemeler Güncel',
                    description: created > 0
                        ? `${created} yeni konu denemesi oluşturuldu${skipped > 0 ? `, ${skipped} mevcut deneme korundu` : ''}. Öğrenciler sınıf seviyesine göre denemeleri otomatik görür.`
                        : 'Tüm konular için otomatik denemeler zaten mevcut.',
                });
                await onChanged();
            } else {
                toast({ title: 'Hata', description: result.error || 'Otomatik denemeler oluşturulamadı.', variant: 'destructive' });
            }
        } catch (err: any) {
            toast({ title: 'Hata', description: err?.message || 'Otomatik denemeler oluşturulamadı.', variant: 'destructive' });
        } finally {
            setIsGenerating(false);
        }
    };

    const handleDelete = async (id: string) => {
        setDeletingId(id);
        try {
            const result = await deleteExam(id);
            if (result.success) {
                invalidateCachedAction('teacher-exam-overview');
                invalidateCachedAction(`teacher-exam-detail:${id}`);
                toast({ title: 'Silindi', description: 'Deneme sınavı kaldırıldı.' });
                await onChanged();
            } else {
                toast({ title: 'Hata', description: result.error || 'Deneme silinemedi.', variant: 'destructive' });
            }
        } catch (err: any) {
            toast({ title: 'Hata', description: err?.message || 'Deneme silinemedi.', variant: 'destructive' });
        } finally {
            setDeletingId(null);
        }
    };

    const renderDeleteButton = (exam: Assignment) => {
        const isDeleting = deletingId === exam.id;
        return (
            <AlertDialog>
                <AlertDialogTrigger asChild>
                    <Button
                        type="button"
                        variant="outline"
                        size="icon"
                        disabled={isDeleting}
                        aria-label="Denemeyi sil"
                        className="h-10 w-10 shrink-0 rounded-xl border-rose-200 bg-white text-rose-600 hover:bg-rose-50"
                    >
                        {isDeleting ? <Loader2 className="h-4 w-4 animate-spin" /> : <Trash2 className="h-4 w-4" />}
                    </Button>
                </AlertDialogTrigger>
                <AlertDialogContent className="rounded-3xl border-slate-200 bg-white text-slate-900">
                    <AlertDialogHeader>
                        <AlertDialogTitle className="font-black">Denemeyi silmek istiyor musunuz?</AlertDialogTitle>
                        <AlertDialogDescription className="font-medium text-slate-500">
                            &quot;{exam.title}&quot; denemesi kalıcı olarak silinecek. Öğrenci sonuç kayıtları etkilenmez ancak deneme artık görüntülenemez.
                        </AlertDialogDescription>
                    </AlertDialogHeader>
                    <AlertDialogFooter>
                        <AlertDialogCancel className="rounded-xl border-slate-200 font-bold">Vazgeç</AlertDialogCancel>
                        <AlertDialogAction
                            onClick={() => handleDelete(exam.id)}
                            className="rounded-xl bg-rose-600 font-bold text-white hover:bg-rose-700"
                        >
                            Evet, Sil
                        </AlertDialogAction>
                    </AlertDialogFooter>
                </AlertDialogContent>
            </AlertDialog>
        );
    };

    return (
        <div className="space-y-6">
            <section className="relative overflow-hidden rounded-3xl border border-indigo-200/70 bg-gradient-to-br from-white via-indigo-50/50 to-emerald-50/60 p-4 shadow-[0_18px_45px_-28px_rgba(79,70,229,0.45)] sm:p-5">
                <span aria-hidden className="pointer-events-none absolute inset-x-0 top-0 h-1.5 bg-gradient-to-r from-indigo-500 via-violet-500 to-emerald-500" />
                <div className="relative flex flex-wrap items-center justify-between gap-3">
                    <div className="flex min-w-0 items-center gap-3">
                        <span className="flex h-12 w-12 shrink-0 items-center justify-center rounded-2xl bg-gradient-to-br from-indigo-500 via-violet-600 to-fuchsia-600 text-white shadow-lg shadow-indigo-500/25 ring-1 ring-white/30">
                            <ClipboardCheck className="h-6 w-6" />
                        </span>
                        <div className="min-w-0">
                            <h2 className="font-headline text-lg font-black tracking-tight text-slate-900 sm:text-xl">
                                Denemelerim
                            </h2>
                            <p className="text-xs font-semibold text-slate-500 sm:text-sm">
                                Otomatik konu denemeleri ve sizin oluşturduğunuz denemeler tek yerde.
                            </p>
                        </div>
                    </div>
                    <div className="flex flex-wrap items-center gap-2">
                        <span className="inline-flex h-11 items-center gap-1.5 rounded-xl border border-violet-200 bg-white px-3 text-xs font-black text-violet-700">
                            <ShieldCheck className="h-4 w-4" /> {autoExamCount} otomatik
                        </span>
                        <Button
                            type="button"
                            variant="outline"
                            onClick={handleGenerateAutoExams}
                            disabled={isGenerating}
                            className="h-11 touch-manipulation rounded-xl border-violet-200 bg-white px-4 text-xs font-bold text-violet-700 hover:bg-violet-50"
                        >
                            {isGenerating ? <Loader2 className="mr-2 h-4 w-4 animate-spin" /> : <Wand2 className="mr-2 h-4 w-4" />}
                            Otomatik Denemeleri Oluştur
                        </Button>
                        <Button
                            type="button"
                            onClick={onGoCreate}
                            className="h-11 touch-manipulation rounded-xl bg-gradient-to-r from-indigo-500 via-violet-600 to-fuchsia-600 px-5 text-xs font-bold text-white shadow-md shadow-indigo-500/20 hover:brightness-105"
                        >
                            <Plus className="mr-2 h-4 w-4" /> Yeni Deneme Oluştur
                        </Button>
                    </div>
                </div>
            </section>

            {/* OTOMATİK KONU DENEMELERİ */}
            {autoUnits.length > 0 && (
                <section className="space-y-4">
                    <div className="flex flex-wrap items-center justify-between gap-2 rounded-2xl border border-violet-200/80 bg-gradient-to-r from-violet-50 via-white to-indigo-50 px-4 py-3">
                        <div className="flex items-center gap-2.5">
                            <span className="flex h-9 w-9 items-center justify-center rounded-xl bg-gradient-to-br from-violet-500 to-indigo-600 text-white shadow-sm">
                                <Layers className="h-4 w-4" />
                            </span>
                            <div>
                                <p className="text-sm font-black text-slate-900">Otomatik Konu Denemeleri</p>
                                <p className="text-[11px] font-semibold text-slate-500">
                                    Her konu için 1., 2. ve 3. deneme · 10 soru · 20 dk · Kolay 300 / Orta 400 / Zor 500 XP · Tümü doğru +500 XP · tek seferlik
                                </p>
                            </div>
                        </div>
                        <Badge className="rounded-lg border border-violet-200 bg-white text-[11px] font-black text-violet-700">
                            {autoExamCount} deneme
                        </Badge>
                    </div>

                    {autoUnits.map(unit => (
                        <div key={unit.unitName} className="space-y-3 rounded-3xl border border-slate-200/80 bg-white p-4 shadow-sm sm:p-5">
                            <h3 className="flex items-center gap-2 border-b border-slate-100 pb-2.5 text-sm font-black text-indigo-800">
                                <BookOpen className="h-4 w-4 text-indigo-500" /> {unit.unitName}
                            </h3>
                            <div className="space-y-4">
                                {unit.topics.map(topic => (
                                    <div key={topic.topicName} className="space-y-2">
                                        <p className="text-xs font-black text-slate-600">{topic.topicName}</p>
                                        <div className="grid grid-cols-1 gap-2.5 sm:grid-cols-2 lg:grid-cols-3">
                                            {topic.exams.map(exam => {
                                                const questionCount = Array.isArray(exam.questionIds) ? exam.questionIds.length : 0;
                                                const setNumber = exam.autoExamSetNumber || 1;
                                                return (
                                                    <div
                                                        key={exam.id}
                                                        className="flex flex-col gap-2.5 rounded-2xl border-2 border-b-4 border-violet-200 border-b-violet-300 bg-violet-50/40 p-3 transition-colors hover:bg-violet-50/70"
                                                    >
                                                        <div className="flex items-start justify-between gap-2">
                                                            <div className="min-w-0">
                                                                <p className="text-sm font-black text-slate-900">{setNumber}. Deneme</p>
                                                                <p className="mt-0.5 flex flex-wrap items-center gap-x-2 gap-y-0.5 text-[10px] font-bold text-slate-500">
                                                                    <span className="inline-flex items-center gap-1"><ListChecks className="h-3 w-3 text-violet-500" /> {questionCount} soru</span>
                                                                    <span className="inline-flex items-center gap-1"><Clock className="h-3 w-3 text-emerald-500" /> {exam.duration || 20} dk</span>
                                                                    <span className="inline-flex items-center gap-1"><Sparkles className="h-3 w-3 text-amber-500" /> 300/400/500 XP · Tam +500</span>
                                                                </p>
                                                            </div>
                                                            <Badge className="shrink-0 rounded-lg border border-violet-200 bg-white text-[10px] font-black text-violet-700">
                                                                {exam.className || 'Sınıf'}
                                                            </Badge>
                                                        </div>
                                                        <div className="flex items-center gap-2">
                                                            <Button
                                                                asChild
                                                                className="h-9 flex-1 rounded-xl bg-gradient-to-r from-emerald-500 to-teal-600 text-xs font-bold text-white shadow-sm hover:brightness-105"
                                                            >
                                                                <Link href={`/teacher/deneme-sonuclari/${exam.id}`}>
                                                                    <BarChart3 className="mr-1.5 h-3.5 w-3.5" /> Sonuçlar
                                                                </Link>
                                                            </Button>
                                                            <Button
                                                                type="button"
                                                                variant="outline"
                                                                size="icon"
                                                                onClick={() => onEdit(exam)}
                                                                aria-label={`${exam.title} denemesini düzenle`}
                                                                title="Denemeyi düzenle"
                                                                className="h-9 w-9 shrink-0 rounded-xl border-violet-200 bg-white text-violet-700 hover:bg-violet-50"
                                                            >
                                                                <FilePenLine className="h-3.5 w-3.5" />
                                                            </Button>
                                                            {renderDeleteButton(exam)}
                                                        </div>
                                                    </div>
                                                );
                                            })}
                                        </div>
                                    </div>
                                ))}
                            </div>
                        </div>
                    ))}
                </section>
            )}

            {/* ÖĞRETMENİN OLUŞTURDUĞU DENEMELER */}
            <section className="space-y-4">
                <div className="flex flex-wrap items-center justify-between gap-2">
                    <h3 className="flex items-center gap-2 text-sm font-black text-slate-700">
                        <FilePenLine className="h-4 w-4 text-indigo-500" />
                        Seçerek Oluşturduğunuz Denemeler
                        <span className="rounded-lg border border-slate-200 bg-white px-2 py-0.5 text-[11px] font-black text-slate-600">
                            {manualExams.length}
                        </span>
                    </h3>
                </div>

                {manualExams.length === 0 ? (
                    <div className="flex flex-col items-center justify-center gap-4 rounded-3xl border-2 border-dashed border-slate-200 bg-white px-6 py-12 text-center shadow-sm">
                        <span className="flex h-14 w-14 items-center justify-center rounded-2xl bg-indigo-50 text-indigo-400">
                            <Sparkles className="h-7 w-7" />
                        </span>
                        <div>
                            <p className="text-base font-black text-slate-700">Henüz kendi denemenizi oluşturmadınız</p>
                            <p className="mx-auto mt-1 max-w-md text-sm font-medium text-slate-500">
                                Soruları kendiniz seçip öğrencilere atamak isterseniz &quot;Yeni Deneme Oluştur&quot; ile başlayın.
                            </p>
                        </div>
                        <Button
                            type="button"
                            onClick={onGoCreate}
                            className="h-11 rounded-xl bg-gradient-to-r from-indigo-500 via-violet-600 to-fuchsia-600 px-5 text-xs font-bold text-white"
                        >
                            <Plus className="mr-2 h-4 w-4" /> Deneme Oluştur
                        </Button>
                    </div>
                ) : (
                    <div className="grid grid-cols-1 gap-4 md:grid-cols-2 xl:grid-cols-3">
                        {manualExams.map(exam => {
                            const questionCount = Array.isArray(exam.questionIds) ? exam.questionIds.length : 0;
                            const studentCount = Array.isArray(exam.assignedTo) ? exam.assignedTo.length : 0;
                            const thresholdCount = Array.isArray(exam.rewardThresholds) ? exam.rewardThresholds.length : 0;
                            return (
                                <article
                                    key={exam.id}
                                    className="relative flex flex-col overflow-hidden rounded-3xl border-2 border-b-4 border-slate-200 border-b-slate-300 bg-white p-4 shadow-sm transition-all hover:border-indigo-300 hover:shadow-md sm:p-5"
                                >
                                    <span aria-hidden className="absolute inset-x-0 top-0 h-1.5 bg-gradient-to-r from-indigo-500 via-violet-500 to-emerald-500" />
                                    <div className="mb-3 flex items-start justify-between gap-2">
                                        <div className="min-w-0">
                                            <h3 className="break-words text-base font-black leading-snug text-slate-900 line-clamp-2">
                                                {exam.title}
                                            </h3>
                                            <p className="mt-1 flex flex-wrap items-center gap-1.5 text-[11px] font-bold text-slate-500">
                                                {exam.className && (
                                                    <span className="inline-flex items-center gap-1 rounded-lg bg-slate-100 px-2 py-0.5">
                                                        <GraduationCap className="h-3 w-3 text-indigo-500" /> {exam.className}
                                                    </span>
                                                )}
                                                {exam.courseName && (
                                                    <span className="inline-flex items-center gap-1 rounded-lg bg-slate-100 px-2 py-0.5">
                                                        <BookOpen className="h-3 w-3 text-violet-500" /> {exam.courseName}
                                                    </span>
                                                )}
                                            </p>
                                        </div>
                                        <Badge className="shrink-0 rounded-lg bg-indigo-600 text-[10px] font-black text-white">
                                            Deneme
                                        </Badge>
                                    </div>

                                    <div className="mb-4 grid grid-cols-2 gap-2">
                                        <div className="rounded-xl border border-indigo-100 bg-indigo-50/70 px-2.5 py-2">
                                            <p className="text-[10px] font-black uppercase tracking-wider text-indigo-500">Soru</p>
                                            <p className="mt-0.5 flex items-center gap-1.5 text-sm font-black text-indigo-900">
                                                <ListChecks className="h-3.5 w-3.5" /> {questionCount}
                                            </p>
                                        </div>
                                        <div className="rounded-xl border border-violet-100 bg-violet-50/70 px-2.5 py-2">
                                            <p className="text-[10px] font-black uppercase tracking-wider text-violet-500">Öğrenci</p>
                                            <p className="mt-0.5 flex items-center gap-1.5 text-sm font-black text-violet-900">
                                                <Users className="h-3.5 w-3.5" /> {studentCount}
                                            </p>
                                        </div>
                                        <div className="rounded-xl border border-emerald-100 bg-emerald-50/70 px-2.5 py-2">
                                            <p className="text-[10px] font-black uppercase tracking-wider text-emerald-500">Süre</p>
                                            <p className="mt-0.5 flex items-center gap-1.5 text-sm font-black text-emerald-900">
                                                <Clock className="h-3.5 w-3.5" /> {exam.duration ? `${exam.duration} dk` : 'Sınırsız'}
                                            </p>
                                        </div>
                                        <div className="rounded-xl border border-amber-100 bg-amber-50/70 px-2.5 py-2">
                                            <p className="text-[10px] font-black uppercase tracking-wider text-amber-500">Ödül Baremi</p>
                                            <p className="mt-0.5 text-sm font-black text-amber-900">{thresholdCount}</p>
                                        </div>
                                    </div>

                                    <div className="mb-4 space-y-1 text-[11px] font-semibold text-slate-500">
                                        <p className="flex items-center gap-1.5">
                                            <CalendarIcon className="h-3.5 w-3.5 text-slate-400" />
                                            {safeFormat(exam.startDate)} – {safeFormat(exam.dueDate)}
                                        </p>
                                    </div>

                                    <div className="mt-auto flex items-center gap-2 border-t border-slate-100 pt-3">
                                        <Button
                                            asChild
                                            className="h-10 flex-1 rounded-xl bg-gradient-to-r from-emerald-500 to-teal-600 text-xs font-bold text-white shadow-sm hover:brightness-105"
                                        >
                                            <Link href={`/teacher/deneme-sonuclari/${exam.id}`}>
                                                <BarChart3 className="mr-1.5 h-3.5 w-3.5" /> Sonuçlar
                                            </Link>
                                        </Button>
                                        <Button
                                            type="button"
                                            variant="outline"
                                            size="icon"
                                            onClick={() => onEdit(exam)}
                                            aria-label={`${exam.title} denemesini düzenle`}
                                            title="Denemeyi düzenle"
                                            className="h-10 w-10 shrink-0 rounded-xl border-indigo-200 bg-white text-indigo-700 hover:bg-indigo-50"
                                        >
                                            <FilePenLine className="h-4 w-4" />
                                        </Button>
                                        {renderDeleteButton(exam)}
                                    </div>
                                </article>
                            );
                        })}
                    </div>
                )}
            </section>
        </div>
    );
}
