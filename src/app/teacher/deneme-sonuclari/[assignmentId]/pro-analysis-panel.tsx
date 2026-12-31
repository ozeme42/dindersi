'use client';

import { useMemo } from 'react';
import {
    Award,
    BarChart3,
    Brain,
    CheckCircle2,
    Clock,
    Crosshair,
    Lightbulb,
    ListChecks,
    PieChart as PieChartIcon,
    Sparkles,
    Target,
    TrendingUp,
    Users,
    Zap,
} from 'lucide-react';
import {
    Bar,
    BarChart,
    CartesianGrid,
    Cell,
    Pie,
    PieChart,
    ReferenceLine,
    ResponsiveContainer,
    Tooltip,
    XAxis,
    YAxis,
} from 'recharts';
import { Button } from '@/components/ui/button';
import { Card, CardContent } from '@/components/ui/card';
import { cn } from '@/lib/utils';
import type {
    ExamQuestionStat,
    ExamResultStudentRow,
    TeacherExamResultsDetail,
} from '../actions';

const CHART_TICK = { fontSize: 11, fontWeight: 700, fill: '#64748b' };
const TOOLTIP_STYLE = {
    borderRadius: 14,
    border: '1px solid #e2e8f0',
    boxShadow: '0 12px 30px -12px rgba(15,23,42,0.35)',
    fontSize: 12,
    fontWeight: 700,
    padding: '10px 12px',
    backgroundColor: '#ffffff',
};
const TOOLTIP_LABEL_STYLE = { fontWeight: 900, color: '#0f172a', marginBottom: 4 };
const DIFFICULTY_COLORS: Record<string, string> = {
    Kolay: '#10b981',
    Orta: '#f59e0b',
    Zor: '#f43f5e',
};
const TOP_STUDENT_COLORS = [
    '#6366f1',
    '#8b5cf6',
    '#ec4899',
    '#0ea5e9',
    '#14b8a6',
    '#f59e0b',
    '#f97316',
    '#64748b',
];

function rateColor(rate: number | null): string {
    if (rate === null) return '#94a3b8';
    if (rate >= 75) return '#10b981';
    if (rate >= 50) return '#f59e0b';
    return '#f43f5e';
}

function ChartCard({
    title,
    subtitle,
    icon,
    action,
    children,
    className,
}: {
    title: string;
    subtitle?: string;
    icon: React.ReactNode;
    action?: React.ReactNode;
    children: React.ReactNode;
    className?: string;
}) {
    return (
        <Card
            className={cn(
                'flex min-w-0 flex-col overflow-hidden rounded-3xl border-slate-200/80 bg-white shadow-[0_10px_28px_-22px_rgba(15,23,42,0.4)]',
                className
            )}
        >
            <div className="flex flex-wrap items-start justify-between gap-2 border-b border-slate-100 p-4 pb-3 sm:p-5 sm:pb-3">
                <div className="flex min-w-0 items-center gap-3">
                    <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-2xl border-2 border-indigo-100 bg-indigo-50 text-indigo-700">
                        {icon}
                    </span>
                    <div className="min-w-0">
                        <h3 className="text-sm font-black leading-tight text-slate-900 sm:text-base">
                            {title}
                        </h3>
                        {subtitle && (
                            <p className="mt-0.5 text-[11px] font-semibold text-slate-500 sm:text-xs">
                                {subtitle}
                            </p>
                        )}
                    </div>
                </div>
                {action}
            </div>
            <CardContent className="flex-1 p-3 pt-4 sm:p-5 sm:pt-4">{children}</CardContent>
        </Card>
    );
}

function DonutChart({
    data,
    centerValue,
    centerLabel,
}: {
    data: { name: string; value: number; color: string }[];
    centerValue: string;
    centerLabel: string;
}) {
    const total = data.reduce((sum, item) => sum + item.value, 0);
    if (total === 0) {
        return (
            <div className="flex h-[220px] w-full flex-col items-center justify-center gap-2 rounded-2xl border border-dashed border-slate-200 bg-slate-50/60 text-center">
                <PieChartIcon className="h-8 w-8 text-slate-300" />
                <p className="text-xs font-bold text-slate-400">Gösterilecek veri yok</p>
            </div>
        );
    }
    return (
        <div className="relative h-[220px] w-full">
            <ResponsiveContainer width="100%" height="100%">
                <PieChart>
                    <Pie
                        data={data}
                        dataKey="value"
                        nameKey="name"
                        cx="50%"
                        cy="50%"
                        innerRadius={62}
                        outerRadius={86}
                        paddingAngle={3}
                        stroke="none"
                    >
                        {data.map((entry, index) => (
                            <Cell key={`${entry.name}-${index}`} fill={entry.color} />
                        ))}
                    </Pie>
                    <Tooltip contentStyle={TOOLTIP_STYLE} labelStyle={TOOLTIP_LABEL_STYLE} />
                </PieChart>
            </ResponsiveContainer>
            <div className="pointer-events-none absolute inset-0 flex flex-col items-center justify-center">
                <span className="text-2xl font-black leading-none text-slate-900 tabular-nums">
                    {centerValue}
                </span>
                <span className="mt-1 text-[10px] font-black uppercase tracking-wider text-slate-400">
                    {centerLabel}
                </span>
            </div>
        </div>
    );
}

function LegendRow({
    color,
    label,
    value,
    percent,
}: {
    color: string;
    label: string;
    value: string;
    percent?: string;
}) {
    return (
        <div className="flex items-center justify-between gap-2 rounded-xl border border-slate-100 bg-slate-50/70 px-2.5 py-1.5">
            <span className="flex min-w-0 items-center gap-2 text-[11px] font-bold text-slate-600">
                <span className="h-2.5 w-2.5 shrink-0 rounded-full" style={{ backgroundColor: color }} />
                <span className="truncate">{label}</span>
            </span>
            <span className="shrink-0 text-[11px] font-black text-slate-800 tabular-nums">
                {value}
                {percent ? <span className="ml-1 font-bold text-slate-400">%{percent}</span> : null}
            </span>
        </div>
    );
}

function InsightCard({
    icon,
    label,
    value,
    hint,
    iconClass,
}: {
    icon: React.ReactNode;
    label: string;
    value: React.ReactNode;
    hint: string;
    iconClass: string;
}) {
    return (
        <div className="flex min-w-0 flex-col gap-2 rounded-2xl border border-slate-200/80 bg-white p-3.5 shadow-sm">
            <div className="flex items-start justify-between gap-2">
                <p className="text-[10px] font-black uppercase tracking-[0.12em] text-slate-500">
                    {label}
                </p>
                <span
                    className={cn(
                        'flex h-8 w-8 shrink-0 items-center justify-center rounded-xl border',
                        iconClass
                    )}
                >
                    {icon}
                </span>
            </div>
            <div className="min-w-0">
                <p className="truncate text-lg font-black leading-tight text-slate-900" title={typeof value === 'string' ? value : undefined}>
                    {value}
                </p>
                <p className="mt-1 line-clamp-2 text-[11px] font-semibold leading-snug text-slate-500" title={hint}>
                    {hint}
                </p>
            </div>
        </div>
    );
}

type TopicGroup = {
    questions: number;
    correct: number;
    wrong: number;
    blank: number;
};

function groupByLabel(
    stats: ExamQuestionStat[],
    pickLabel: (stat: ExamQuestionStat) => string
): { name: string; fullName: string; soru: number; basari: number; dogru: number; yanlis: number; bos: number }[] {
    const groups = new Map<string, TopicGroup>();
    stats.forEach(stat => {
        const rawLabel = pickLabel(stat).trim();
        const label = rawLabel || 'Genel';
        const entry = groups.get(label) || { questions: 0, correct: 0, wrong: 0, blank: 0 };
        entry.questions += 1;
        entry.correct += stat.correctCount;
        entry.wrong += stat.wrongCount;
        entry.blank += stat.blankCount;
        groups.set(label, entry);
    });
    return Array.from(groups.entries())
        .map(([fullName, entry]) => {
            const total = entry.correct + entry.wrong + entry.blank;
            return {
                name: fullName.length > 24 ? `${fullName.slice(0, 23)}…` : fullName,
                fullName,
                soru: entry.questions,
                basari: total > 0 ? Math.round((entry.correct / total) * 100) : 0,
                dogru: entry.correct,
                yanlis: entry.wrong,
                bos: entry.blank,
            };
        })
        .sort((a, b) => b.basari - a.basari || b.soru - a.soru)
        .slice(0, 10);
}

export function ProAnalysisPanel({
    details,
    onShowStudents,
    onShowQuestions,
    onOpenStudent,
}: {
    details: TeacherExamResultsDetail;
    onShowStudents: () => void;
    onShowQuestions: () => void;
    onOpenStudent: (student: ExamResultStudentRow) => void;
}) {
    const analysis = useMemo(() => {
        const { students, questionStats, summary } = details;
        const attended = students.filter(student => student.attended);
        const participantCountRaw = summary.participantCount;

        const totalCorrect = questionStats.reduce((sum, stat) => sum + stat.correctCount, 0);
        const totalWrong = questionStats.reduce((sum, stat) => sum + stat.wrongCount, 0);
        const totalBlank = questionStats.reduce((sum, stat) => sum + stat.blankCount, 0);
        const totalAnswers = totalCorrect + totalWrong + totalBlank;

        const answerData = [
            { name: 'Doğru', value: totalCorrect, color: '#10b981' },
            { name: 'Yanlış', value: totalWrong, color: '#f43f5e' },
            { name: 'Boş', value: totalBlank, color: '#cbd5e1' },
        ].filter(item => item.value > 0);

        const nonParticipant = Math.max(
            summary.nonParticipantCount,
            summary.assignedCount - participantCountRaw,
            0
        );
        const participationData = participantCountRaw + nonParticipant > 0
            ? [
                { name: 'Katıldı', value: participantCountRaw, color: '#6366f1' },
                { name: 'Girmedi', value: nonParticipant, color: '#e2e8f0' },
            ].filter(item => item.value > 0)
            : [];

        const buckets = [
            { name: '0-20%', min: 0, max: 20, count: 0, fill: '#f43f5e' },
            { name: '21-40%', min: 21, max: 40, count: 0, fill: '#fb923c' },
            { name: '41-60%', min: 41, max: 60, count: 0, fill: '#f59e0b' },
            { name: '61-80%', min: 61, max: 80, count: 0, fill: '#34d399' },
            { name: '81-100%', min: 81, max: 100, count: 0, fill: '#10b981' },
        ];
        attended.forEach(student => {
            if (student.successRate === null) return;
            const rate = Math.max(0, Math.min(100, student.successRate));
            const bucket = buckets.find(item => rate >= item.min && rate <= item.max) || buckets[4];
            bucket.count += 1;
        });

        const difficultyOrder = ['Kolay', 'Orta', 'Zor'];
        const difficultyAcc = new Map<string, TopicGroup>();
        questionStats.forEach(stat => {
            const rawDifficulty = (stat.difficulty || '').trim();
            const key = difficultyOrder.includes(rawDifficulty) ? rawDifficulty : 'Orta';
            const entry = difficultyAcc.get(key) || { questions: 0, correct: 0, wrong: 0, blank: 0 };
            entry.questions += 1;
            entry.correct += stat.correctCount;
            entry.wrong += stat.wrongCount;
            entry.blank += stat.blankCount;
            difficultyAcc.set(key, entry);
        });
        const difficultyData = difficultyOrder
            .map(name => {
                const entry = difficultyAcc.get(name);
                if (!entry) return null;
                const total = entry.correct + entry.wrong + entry.blank;
                return {
                    name,
                    soru: entry.questions,
                    basari: total > 0 ? Math.round((entry.correct / total) * 100) : 0,
                    dogru: entry.correct,
                    yanlis: entry.wrong,
                    bos: entry.blank,
                    fill: DIFFICULTY_COLORS[name] || '#6366f1',
                };
            })
            .filter((item): item is NonNullable<typeof item> => Boolean(item));

        const hasSkillArea = questionStats.some(stat => (stat.skillArea || '').trim().length > 0);
        const categoryData = groupByLabel(questionStats, stat =>
            hasSkillArea ? (stat.skillArea || 'Genel') : (stat.type || 'Genel')
        );

        const topStudents = [...attended]
            .sort((a, b) => b.totalPoints - a.totalPoints || a.displayName.localeCompare(b.displayName, 'tr'))
            .slice(0, 8)
            .map((student, index) => ({
                name: student.displayName.length > 16
                    ? `${student.displayName.slice(0, 15)}…`
                    : student.displayName,
                fullName: student.displayName,
                userId: student.userId,
                puan: student.totalPoints,
                basari: student.successRate ?? 0,
                rank: student.rank ?? index + 1,
                fill: TOP_STUDENT_COLORS[index % TOP_STUDENT_COLORS.length],
            }));

        const questionBars = questionStats.map(stat => ({
            name: `S${stat.index + 1}`,
            soruNo: stat.index + 1,
            basari: stat.successRate ?? 0,
            dogru: stat.correctCount,
            yanlis: stat.wrongCount,
            bos: stat.blankCount,
            fill: rateColor(stat.successRate),
            fullText: stat.text,
        }));

        const ratedQuestions = questionStats.filter(stat => stat.successRate !== null);
        const hardest = [...ratedQuestions].sort(
            (a, b) => (a.successRate ?? 101) - (b.successRate ?? 101)
        )[0] || null;
        const easiest = [...ratedQuestions].sort(
            (a, b) => (b.successRate ?? -1) - (a.successRate ?? -1)
        )[0] || null;
        const leader = topStudents.length > 0
            ? [...attended].sort((a, b) => b.totalPoints - a.totalPoints)[0]
            : null;
        const aboveAverageCount = attended.filter(
            student => student.totalPoints >= summary.averagePoints
        ).length;
        const lateCount = attended.filter(student => student.isLateSubmission).length;
        const fullBonusCount = attended.filter(student => student.fullBonus > 0).length;

        return {
            attended,
            totalCorrect,
            totalWrong,
            totalBlank,
            totalAnswers,
            answerData,
            participationData,
            nonParticipant,
            buckets,
            difficultyData,
            categoryData,
            categoryLabel: hasSkillArea ? 'Beceri Alanı' : 'Soru Tipi',
            topStudents,
            questionBars,
            hardest,
            easiest,
            leader,
            aboveAverageCount,
            lateCount,
            fullBonusCount,
        };
    }, [details]);

    const { summary } = details;
    const {
        totalCorrect,
        totalWrong,
        totalBlank,
        totalAnswers,
        answerData,
        participationData,
        nonParticipant,
        buckets,
        difficultyData,
        categoryData,
        categoryLabel,
        topStudents,
        questionBars,
        hardest,
        easiest,
        leader,
        aboveAverageCount,
        lateCount,
        fullBonusCount,
    } = analysis;

    if (summary.participantCount === 0) {
        return (
            <div className="flex flex-col items-center justify-center gap-4 rounded-3xl border-2 border-dashed border-slate-200 bg-white/85 px-6 py-16 text-center">
                <span className="flex h-16 w-16 items-center justify-center rounded-3xl bg-gradient-to-br from-amber-50 to-orange-100 text-amber-500">
                    <BarChart3 className="h-8 w-8" />
                </span>
                <div>
                    <h3 className="text-lg font-black text-slate-800">
                        Analiz için henüz veri yok
                    </h3>
                    <p className="mt-1 max-w-md text-sm font-medium text-slate-500">
                        Öğrenciler bu denemeyi çözdükçe katılım, başarı dağılımı, soru analizi ve
                        öğrenci karşılaştırmaları burada grafiklerle gösterilecek.
                    </p>
                </div>
                <div className="flex flex-wrap items-center justify-center gap-2">
                    <Button
                        type="button"
                        variant="outline"
                        onClick={onShowStudents}
                        className="h-11 touch-manipulation rounded-xl border-indigo-200 bg-white px-4 text-xs font-black text-indigo-700 hover:bg-indigo-50 cursor-pointer"
                    >
                        <Users className="mr-1.5 h-4 w-4" /> Öğrenci Listesi
                    </Button>
                    <Button
                        type="button"
                        onClick={onShowQuestions}
                        className="h-11 touch-manipulation rounded-xl bg-gradient-to-r from-emerald-500 to-cyan-600 px-4 text-xs font-black text-white shadow-sm hover:brightness-105 cursor-pointer"
                    >
                        <ListChecks className="mr-1.5 h-4 w-4" /> Soruları İncele
                    </Button>
                </div>
            </div>
        );
    }

    const correctPercent = totalAnswers > 0 ? Math.round((totalCorrect / totalAnswers) * 100) : 0;
    const wrongPercent = totalAnswers > 0 ? Math.round((totalWrong / totalAnswers) * 100) : 0;
    const blankPercent = totalAnswers > 0 ? Math.max(0, 100 - correctPercent - wrongPercent) : 0;
    const participatedPercent = summary.assignedCount > 0
        ? Math.round((summary.participantCount / Math.max(summary.assignedCount, summary.participantCount)) * 100)
        : summary.participationRate;

    return (
        <div className="space-y-4">
            {/* Yönetici Özeti / Öne Çıkanlar */}
            <section className="relative overflow-hidden rounded-3xl border border-amber-200/70 bg-gradient-to-br from-amber-50/80 via-white to-rose-50/70 p-4 shadow-sm sm:p-5">
                <span
                    aria-hidden
                    className="pointer-events-none absolute inset-x-0 top-0 h-1.5 bg-gradient-to-r from-amber-400 via-orange-500 to-rose-500"
                />
                <div className="relative flex flex-wrap items-center justify-between gap-3">
                    <div className="flex min-w-0 items-center gap-3">
                        <span className="flex h-11 w-11 shrink-0 items-center justify-center rounded-2xl bg-gradient-to-br from-amber-400 via-orange-500 to-rose-500 text-white shadow-lg shadow-orange-500/25">
                            <Sparkles className="h-5 w-5" />
                        </span>
                        <div className="min-w-0">
                            <h2 className="text-base font-black tracking-tight text-slate-900 sm:text-lg">
                                Pro Deneme Analizi
                            </h2>
                            <p className="text-xs font-semibold text-slate-500">
                                Katılım, başarı dağılımı, soru zorluğu ve öğrenci performansı tek bakışta.
                            </p>
                        </div>
                    </div>
                    <div className="flex flex-wrap items-center gap-2">
                        <Button
                            type="button"
                            variant="outline"
                            size="sm"
                            onClick={onShowStudents}
                            className="h-10 touch-manipulation rounded-xl border-indigo-200 bg-white px-3 text-xs font-black text-indigo-700 hover:bg-indigo-50 cursor-pointer"
                        >
                            <Users className="mr-1.5 h-4 w-4" /> Öğrenciler
                        </Button>
                        <Button
                            type="button"
                            variant="outline"
                            size="sm"
                            onClick={onShowQuestions}
                            className="h-10 touch-manipulation rounded-xl border-emerald-200 bg-white px-3 text-xs font-black text-emerald-700 hover:bg-emerald-50 cursor-pointer"
                        >
                            <ListChecks className="mr-1.5 h-4 w-4" /> Soru Analizi
                        </Button>
                    </div>
                </div>

                <div className="relative mt-4 grid grid-cols-1 gap-3 sm:grid-cols-2 xl:grid-cols-4">
                    <InsightCard
                        icon={<Crosshair className="h-4 w-4" />}
                        label="En Zor Soru"
                        value={hardest ? `Soru ${hardest.index + 1} • %${hardest.successRate}` : '—'}
                        hint={hardest ? hardest.text : 'Soru verisi bulunamadı'}
                        iconClass="border-rose-200 bg-rose-50 text-rose-600"
                    />
                    <InsightCard
                        icon={<Zap className="h-4 w-4" />}
                        label="En Kolay Soru"
                        value={easiest ? `Soru ${easiest.index + 1} • %${easiest.successRate}` : '—'}
                        hint={easiest ? easiest.text : 'Soru verisi bulunamadı'}
                        iconClass="border-emerald-200 bg-emerald-50 text-emerald-600"
                    />
                    <InsightCard
                        icon={<Award className="h-4 w-4" />}
                        label="Lider Öğrenci"
                        value={leader ? leader.displayName : '—'}
                        hint={leader
                            ? `${leader.totalPoints} XP • ${leader.correctCount ?? 0}/${leader.totalCount} doğru`
                            : 'Katılım yok'}
                        iconClass="border-amber-200 bg-amber-50 text-amber-600"
                    />
                    <InsightCard
                        icon={<TrendingUp className="h-4 w-4" />}
                        label="Ortalama Üstü"
                        value={`${aboveAverageCount}/${summary.participantCount}`}
                        hint={`Sınıf ortalaması ${summary.averagePoints} XP • ${fullBonusCount} tam çözüm bonusu`}
                        iconClass="border-sky-200 bg-sky-50 text-sky-600"
                    />
                </div>
            </section>

            {/* Katılım, Cevap Kalitesi ve Başarı Dağılımı */}
            <section className="grid grid-cols-1 gap-4 xl:grid-cols-12">
                <ChartCard
                    title="Katılım Oranı"
                    subtitle={`${summary.participantCount} katılım • ${nonParticipant} girmeyen`}
                    icon={<Users className="h-5 w-5" />}
                    className="xl:col-span-3"
                >
                    <DonutChart
                        data={participationData}
                        centerValue={`%${participatedPercent}`}
                        centerLabel="Katılım"
                    />
                    <div className="mt-2 space-y-1.5">
                        <LegendRow
                            color="#6366f1"
                            label="Katılan öğrenci"
                            value={String(summary.participantCount)}
                            percent={String(participatedPercent)}
                        />
                        <LegendRow
                            color="#e2e8f0"
                            label="Girmeyen öğrenci"
                            value={String(nonParticipant)}
                            percent={String(Math.max(0, 100 - participatedPercent))}
                        />
                    </div>
                </ChartCard>

                <ChartCard
                    title="Cevap Kalitesi"
                    subtitle={`${totalAnswers} toplam cevap • ${summary.totalQuestions} soru`}
                    icon={<CheckCircle2 className="h-5 w-5" />}
                    className="xl:col-span-3"
                >
                    <DonutChart
                        data={answerData}
                        centerValue={`%${correctPercent}`}
                        centerLabel="Doğru"
                    />
                    <div className="mt-2 space-y-1.5">
                        <LegendRow
                            color="#10b981"
                            label="Doğru"
                            value={String(totalCorrect)}
                            percent={String(correctPercent)}
                        />
                        <LegendRow
                            color="#f43f5e"
                            label="Yanlış"
                            value={String(totalWrong)}
                            percent={String(wrongPercent)}
                        />
                        <LegendRow
                            color="#cbd5e1"
                            label="Boş"
                            value={String(totalBlank)}
                            percent={String(blankPercent)}
                        />
                    </div>
                </ChartCard>

                <ChartCard
                    title="Başarı Dağılımı"
                    subtitle="Öğrencilerin deneme başarı yüzdelerine göre dağılımı"
                    icon={<BarChart3 className="h-5 w-5" />}
                    className="xl:col-span-6"
                >
                    <div className="h-[270px] w-full">
                        <ResponsiveContainer width="100%" height="100%">
                            <BarChart
                                data={buckets}
                                margin={{ top: 12, right: 8, left: -16, bottom: 0 }}
                            >
                                <CartesianGrid strokeDasharray="4 4" vertical={false} stroke="#e2e8f0" />
                                <XAxis
                                    dataKey="name"
                                    tickLine={false}
                                    axisLine={false}
                                    tick={CHART_TICK}
                                />
                                <YAxis
                                    allowDecimals={false}
                                    tickLine={false}
                                    axisLine={false}
                                    tick={CHART_TICK}
                                />
                                <Tooltip
                                    contentStyle={TOOLTIP_STYLE}
                                    labelStyle={TOOLTIP_LABEL_STYLE}
                                    cursor={{ fill: 'rgba(99,102,241,0.06)' }}
                                />
                                <Bar dataKey="count" name="Öğrenci" radius={[8, 8, 0, 0]} maxBarSize={56}>
                                    {buckets.map((entry, index) => (
                                        <Cell key={entry.name} fill={entry.fill} />
                                    ))}
                                </Bar>
                            </BarChart>
                        </ResponsiveContainer>
                    </div>
                    <div className="mt-1 flex flex-wrap items-center justify-center gap-x-4 gap-y-1.5">
                        <span className="inline-flex items-center gap-1.5 text-[10px] font-bold text-slate-500">
                            <span className="h-2.5 w-2.5 rounded-full bg-rose-500" /> Kritik (0-40%)
                        </span>
                        <span className="inline-flex items-center gap-1.5 text-[10px] font-bold text-slate-500">
                            <span className="h-2.5 w-2.5 rounded-full bg-amber-500" /> Gelişime açık (41-60%)
                        </span>
                        <span className="inline-flex items-center gap-1.5 text-[10px] font-bold text-slate-500">
                            <span className="h-2.5 w-2.5 rounded-full bg-emerald-500" /> İyi (61-100%)
                        </span>
                    </div>
                </ChartCard>
            </section>

            {/* Zorluk, Kategori ve Lider Öğrenciler */}
            <section className="grid grid-cols-1 gap-4 xl:grid-cols-12">
                <ChartCard
                    title="Zorluk Seviyesine Göre Başarı"
                    subtitle="Kolay, orta ve zor sorulardaki doğru cevap oranları"
                    icon={<Target className="h-5 w-5" />}
                    className="xl:col-span-4"
                >
                    {difficultyData.length > 0 ? (
                        <>
                            <div className="h-[240px] w-full">
                                <ResponsiveContainer width="100%" height="100%">
                                    <BarChart
                                        data={difficultyData}
                                        margin={{ top: 12, right: 8, left: -16, bottom: 0 }}
                                    >
                                        <CartesianGrid strokeDasharray="4 4" vertical={false} stroke="#e2e8f0" />
                                        <XAxis
                                            dataKey="name"
                                            tickLine={false}
                                            axisLine={false}
                                            tick={CHART_TICK}
                                        />
                                        <YAxis
                                            domain={[0, 100]}
                                            tickLine={false}
                                            axisLine={false}
                                            tick={CHART_TICK}
                                            tickFormatter={(value: any) => `%${value}`}
                                        />
                                        <Tooltip
                                            contentStyle={TOOLTIP_STYLE}
                                            labelStyle={TOOLTIP_LABEL_STYLE}
                                            cursor={{ fill: 'rgba(99,102,241,0.06)' }}
                                        />
                                        <Bar
                                            dataKey="basari"
                                            name="Başarı (%)"
                                            radius={[8, 8, 0, 0]}
                                            maxBarSize={58}
                                        >
                                            {difficultyData.map(entry => (
                                                <Cell key={entry.name} fill={entry.fill} />
                                            ))}
                                        </Bar>
                                    </BarChart>
                                </ResponsiveContainer>
                            </div>
                            <div className="mt-2 grid grid-cols-3 gap-1.5">
                                {difficultyData.map(entry => (
                                    <div
                                        key={entry.name}
                                        className="rounded-xl border border-slate-100 bg-slate-50/70 px-2 py-1.5 text-center"
                                    >
                                        <p className="text-[10px] font-black uppercase tracking-wider text-slate-400">
                                            {entry.name}
                                        </p>
                                        <p className="text-sm font-black text-slate-800 tabular-nums">
                                            %{entry.basari}
                                        </p>
                                        <p className="text-[10px] font-bold text-slate-500">
                                            {entry.soru} soru
                                        </p>
                                    </div>
                                ))}
                            </div>
                        </>
                    ) : (
                        <div className="flex h-[240px] items-center justify-center text-xs font-bold text-slate-400">
                            Zorluk verisi bulunamadı
                        </div>
                    )}
                </ChartCard>

                <ChartCard
                    title={`${categoryLabel} Performansı`}
                    subtitle={
                        categoryLabel === 'Beceri Alanı'
                            ? 'Beceri alanlarına göre doğru cevap oranları'
                            : 'Soru tiplerine göre doğru cevap oranları'
                    }
                    icon={<Brain className="h-5 w-5" />}
                    className="xl:col-span-4"
                >
                    {categoryData.length > 0 ? (
                        <div className="w-full overflow-x-auto pb-1">
                            <div
                                style={{
                                    height: Math.max(240, categoryData.length * 42 + 28),
                                    minWidth: 280,
                                }}
                            >
                                <ResponsiveContainer width="100%" height="100%">
                                    <BarChart
                                        data={categoryData}
                                        layout="vertical"
                                        margin={{ top: 4, right: 28, left: 4, bottom: 4 }}
                                    >
                                        <CartesianGrid
                                            strokeDasharray="4 4"
                                            horizontal={false}
                                            stroke="#e2e8f0"
                                        />
                                        <XAxis
                                            type="number"
                                            domain={[0, 100]}
                                            tickLine={false}
                                            axisLine={false}
                                            tick={CHART_TICK}
                                            tickFormatter={(value: any) => `%${value}`}
                                        />
                                        <YAxis
                                            type="category"
                                            dataKey="name"
                                            width={112}
                                            tickLine={false}
                                            axisLine={false}
                                            tick={{ fontSize: 10, fontWeight: 800, fill: '#334155' }}
                                        />
                                        <Tooltip
                                            contentStyle={TOOLTIP_STYLE}
                                            labelStyle={TOOLTIP_LABEL_STYLE}
                                            cursor={{ fill: 'rgba(99,102,241,0.06)' }}
                                        />
                                        <Bar
                                            dataKey="basari"
                                            name="Başarı (%)"
                                            radius={[0, 8, 8, 0]}
                                            maxBarSize={24}
                                        >
                                            {categoryData.map(entry => (
                                                <Cell key={entry.fullName} fill={rateColor(entry.basari)} />
                                            ))}
                                        </Bar>
                                    </BarChart>
                                </ResponsiveContainer>
                            </div>
                        </div>
                    ) : (
                        <div className="flex h-[240px] items-center justify-center text-xs font-bold text-slate-400">
                            Kategori verisi bulunamadı
                        </div>
                    )}
                </ChartCard>

                <ChartCard
                    title="En Yüksek Puanlı Öğrenciler"
                    subtitle="İlk 8 öğrencinin toplam XP karşılaştırması"
                    icon={<Award className="h-5 w-5" />}
                    className="xl:col-span-4"
                    action={
                        <Button
                            type="button"
                            variant="outline"
                            size="sm"
                            onClick={onShowStudents}
                            className="h-9 shrink-0 touch-manipulation rounded-xl border-indigo-200 bg-white px-2.5 text-[11px] font-black text-indigo-700 hover:bg-indigo-50 cursor-pointer"
                        >
                            Tümü
                        </Button>
                    }
                >
                    {topStudents.length > 0 ? (
                        <>
                            <div className="w-full overflow-x-auto pb-1">
                                <div
                                    style={{
                                        height: Math.max(240, topStudents.length * 40 + 28),
                                        minWidth: 280,
                                    }}
                                >
                                    <ResponsiveContainer width="100%" height="100%">
                                        <BarChart
                                            data={topStudents}
                                            layout="vertical"
                                            margin={{ top: 4, right: 36, left: 4, bottom: 4 }}
                                        >
                                            <CartesianGrid
                                                strokeDasharray="4 4"
                                                horizontal={false}
                                                stroke="#e2e8f0"
                                            />
                                            <XAxis
                                                type="number"
                                                tickLine={false}
                                                axisLine={false}
                                                tick={CHART_TICK}
                                            />
                                            <YAxis
                                                type="category"
                                                dataKey="name"
                                                width={108}
                                                tickLine={false}
                                                axisLine={false}
                                                tick={{ fontSize: 10, fontWeight: 800, fill: '#334155' }}
                                            />
                                            <Tooltip
                                                contentStyle={TOOLTIP_STYLE}
                                                labelStyle={TOOLTIP_LABEL_STYLE}
                                                cursor={{ fill: 'rgba(99,102,241,0.06)' }}
                                            />
                                            <Bar
                                                dataKey="puan"
                                                name="Puan (XP)"
                                                radius={[0, 8, 8, 0]}
                                                maxBarSize={22}
                                            >
                                                {topStudents.map(entry => (
                                                    <Cell key={entry.fullName} fill={entry.fill} />
                                                ))}
                                            </Bar>
                                        </BarChart>
                                    </ResponsiveContainer>
                                </div>
                            </div>
                            <div className="mt-2 grid grid-cols-1 gap-1.5">
                                {topStudents.slice(0, 4).map(student => (
                                    <button
                                        key={student.userId}
                                        type="button"
                                        onClick={() => {
                                            const match = details.students.find(
                                                item => item.userId === student.userId && item.attended
                                            );
                                            if (match) onOpenStudent(match);
                                        }}
                                        className="flex touch-manipulation items-center justify-between gap-2 rounded-xl border border-slate-100 bg-slate-50/70 px-2.5 py-1.5 text-left transition-colors hover:border-indigo-200 hover:bg-indigo-50/60 cursor-pointer"
                                    >
                                        <span className="flex min-w-0 items-center gap-2">
                                            <span className="flex h-6 w-6 shrink-0 items-center justify-center rounded-lg bg-white text-[10px] font-black text-indigo-700 ring-1 ring-indigo-100 tabular-nums">
                                                #{student.rank}
                                            </span>
                                            <span className="truncate text-[11px] font-black text-slate-700">
                                                {student.fullName}
                                            </span>
                                        </span>
                                        <span className="shrink-0 text-[11px] font-black text-indigo-700 tabular-nums">
                                            {student.puan} XP
                                        </span>
                                    </button>
                                ))}
                            </div>
                        </>
                    ) : (
                        <div className="flex h-[240px] items-center justify-center text-xs font-bold text-slate-400">
                            Öğrenci verisi bulunamadı
                        </div>
                    )}
                </ChartCard>
            </section>

            {/* Soru Bazlı Grafikler */}
            <section className="grid grid-cols-1 gap-4 xl:grid-cols-12">
                <ChartCard
                    title="Soru Bazlı Başarı Oranı"
                    subtitle="Her soruda öğrencilerin doğru cevap yüzdesi (hedef çizgisi %50)"
                    icon={<ListChecks className="h-5 w-5" />}
                    className="xl:col-span-12"
                    action={
                        <div className="flex flex-wrap items-center gap-1.5">
                            {[
                                { label: 'Zor (<%50)', color: '#f43f5e' },
                                { label: 'Orta (50-74%)', color: '#f59e0b' },
                                { label: 'Kolay (≥%75)', color: '#10b981' },
                            ].map(item => (
                                <span
                                    key={item.label}
                                    className="inline-flex items-center gap-1 rounded-lg border border-slate-200 bg-slate-50 px-2 py-1 text-[10px] font-black text-slate-600"
                                >
                                    <span
                                        className="h-2 w-2 rounded-full"
                                        style={{ backgroundColor: item.color }}
                                    />
                                    {item.label}
                                </span>
                            ))}
                        </div>
                    }
                >
                    {questionBars.length > 0 ? (
                        <div className="w-full overflow-x-auto pb-1">
                            <div
                                style={{
                                    minWidth: Math.max(560, questionBars.length * 46),
                                    height: 280,
                                }}
                            >
                                <ResponsiveContainer width="100%" height="100%">
                                    <BarChart
                                        data={questionBars}
                                        margin={{ top: 18, right: 12, left: -12, bottom: 0 }}
                                    >
                                        <CartesianGrid strokeDasharray="4 4" vertical={false} stroke="#e2e8f0" />
                                        <XAxis
                                            dataKey="name"
                                            tickLine={false}
                                            axisLine={false}
                                            tick={CHART_TICK}
                                        />
                                        <YAxis
                                            domain={[0, 100]}
                                            tickLine={false}
                                            axisLine={false}
                                            tick={CHART_TICK}
                                            tickFormatter={(value: any) => `%${value}`}
                                        />
                                        <Tooltip
                                            contentStyle={TOOLTIP_STYLE}
                                            labelStyle={TOOLTIP_LABEL_STYLE}
                                            cursor={{ fill: 'rgba(99,102,241,0.06)' }}
                                        />
                                        <ReferenceLine
                                            y={50}
                                            stroke="#94a3b8"
                                            strokeDasharray="6 4"
                                            label={{
                                                value: 'Hedef %50',
                                                position: 'insideTopRight',
                                                fontSize: 10,
                                                fontWeight: 800,
                                                fill: '#64748b',
                                            }}
                                        />
                                        <Bar
                                            dataKey="basari"
                                            name="Başarı (%)"
                                            radius={[8, 8, 0, 0]}
                                            maxBarSize={34}
                                        >
                                            {questionBars.map(entry => (
                                                <Cell key={entry.name} fill={entry.fill} />
                                            ))}
                                        </Bar>
                                    </BarChart>
                                </ResponsiveContainer>
                            </div>
                        </div>
                    ) : (
                        <div className="flex h-[240px] items-center justify-center text-xs font-bold text-slate-400">
                            Soru verisi bulunamadı
                        </div>
                    )}
                </ChartCard>

                <ChartCard
                    title="Soru Bazlı Cevap Dağılımı"
                    subtitle="Her soruda doğru, yanlış ve boş cevap sayıları"
                    icon={<PieChartIcon className="h-5 w-5" />}
                    className="xl:col-span-12"
                    action={
                        <Button
                            type="button"
                            variant="outline"
                            size="sm"
                            onClick={onShowQuestions}
                            className="h-9 shrink-0 touch-manipulation rounded-xl border-emerald-200 bg-white px-2.5 text-[11px] font-black text-emerald-700 hover:bg-emerald-50 cursor-pointer"
                        >
                            <Lightbulb className="mr-1.5 h-3.5 w-3.5" /> Detaylı Soru Analizi
                        </Button>
                    }
                >
                    {questionBars.length > 0 ? (
                        <>
                            <div className="w-full overflow-x-auto pb-1">
                                <div
                                    style={{
                                        minWidth: Math.max(560, questionBars.length * 46),
                                        height: 280,
                                    }}
                                >
                                    <ResponsiveContainer width="100%" height="100%">
                                        <BarChart
                                            data={questionBars}
                                            margin={{ top: 8, right: 12, left: -12, bottom: 0 }}
                                        >
                                            <CartesianGrid strokeDasharray="4 4" vertical={false} stroke="#e2e8f0" />
                                            <XAxis
                                                dataKey="name"
                                                tickLine={false}
                                                axisLine={false}
                                                tick={CHART_TICK}
                                            />
                                            <YAxis
                                                allowDecimals={false}
                                                tickLine={false}
                                                axisLine={false}
                                                tick={CHART_TICK}
                                            />
                                            <Tooltip
                                                contentStyle={TOOLTIP_STYLE}
                                                labelStyle={TOOLTIP_LABEL_STYLE}
                                                cursor={{ fill: 'rgba(99,102,241,0.06)' }}
                                            />
                                            <Bar
                                                dataKey="dogru"
                                                name="Doğru"
                                                stackId="cevap"
                                                fill="#10b981"
                                                maxBarSize={34}
                                            />
                                            <Bar
                                                dataKey="yanlis"
                                                name="Yanlış"
                                                stackId="cevap"
                                                fill="#f43f5e"
                                                maxBarSize={34}
                                            />
                                            <Bar
                                                dataKey="bos"
                                                name="Boş"
                                                stackId="cevap"
                                                fill="#cbd5e1"
                                                radius={[6, 6, 0, 0]}
                                                maxBarSize={34}
                                            />
                                        </BarChart>
                                    </ResponsiveContainer>
                                </div>
                            </div>
                            <div className="mt-1 flex flex-wrap items-center justify-center gap-4">
                                <span className="inline-flex items-center gap-1.5 text-[10px] font-bold text-slate-500">
                                    <span className="h-2.5 w-2.5 rounded-full bg-emerald-500" /> Doğru ({totalCorrect})
                                </span>
                                <span className="inline-flex items-center gap-1.5 text-[10px] font-bold text-slate-500">
                                    <span className="h-2.5 w-2.5 rounded-full bg-rose-500" /> Yanlış ({totalWrong})
                                </span>
                                <span className="inline-flex items-center gap-1.5 text-[10px] font-bold text-slate-500">
                                    <span className="h-2.5 w-2.5 rounded-full bg-slate-300" /> Boş ({totalBlank})
                                </span>
                            </div>
                        </>
                    ) : (
                        <div className="flex h-[240px] items-center justify-center text-xs font-bold text-slate-400">
                            Soru verisi bulunamadı
                        </div>
                    )}
                </ChartCard>
            </section>

            {/* Öğretmen İçin Otomatik Çıkarımlar */}
            <section className="rounded-3xl border border-indigo-200/70 bg-gradient-to-br from-indigo-50/70 via-white to-sky-50/60 p-4 shadow-sm sm:p-5">
                <div className="flex items-center gap-2.5">
                    <span className="flex h-9 w-9 items-center justify-center rounded-xl border border-indigo-200 bg-white text-indigo-600">
                        <Lightbulb className="h-4 w-4" />
                    </span>
                    <div>
                        <h3 className="text-sm font-black text-slate-900 sm:text-base">
                            Öğretmen İçin Öne Çıkan Çıkarımlar
                        </h3>
                        <p className="text-[11px] font-semibold text-slate-500">
                            Sonuçlara göre otomatik oluşturulan kısa değerlendirmeler
                        </p>
                    </div>
                </div>
                <div className="mt-3 grid grid-cols-1 gap-2.5 md:grid-cols-2 xl:grid-cols-4">
                    {[
                        {
                            icon: <Target className="h-4 w-4" />,
                            title: 'Zorlanılan nokta',
                            text: hardest
                                ? `Soru ${hardest.index + 1} en düşük başarıya sahip (%${hardest.successRate}). Çözümü derste tekrar etmek faydalı olur.`
                                : 'Soru bazlı veri bulunamadı.',
                            tone: 'border-rose-200 bg-rose-50 text-rose-700',
                        },
                        {
                            icon: <CheckCircle2 className="h-4 w-4" />,
                            title: 'Güçlü nokta',
                            text: easiest
                                ? `Soru ${easiest.index + 1} en yüksek başarıya sahip (%${easiest.successRate}). Konu büyük ölçüde anlaşılmış görünüyor.`
                                : 'Soru bazlı veri bulunamadı.',
                            tone: 'border-emerald-200 bg-emerald-50 text-emerald-700',
                        },
                        {
                            icon: <TrendingUp className="h-4 w-4" />,
                            title: 'Sınıf performansı',
                            text: `Ortalama başarı ${summary.averageSuccessRate !== null ? `%${summary.averageSuccessRate}` : '—'}, ortalama puan ${summary.averagePoints} XP. Öğrencilerin ${aboveAverageCount} tanesi sınıf ortalamasının üzerinde.`,
                            tone: 'border-indigo-200 bg-indigo-50 text-indigo-700',
                        },
                        {
                            icon: <Clock className="h-4 w-4" />,
                            title: 'Katılım ve süre',
                            text: lateCount > 0
                                ? `${lateCount} öğrenci süre sonunda gönderim yaptı. Katılım oranı %${participatedPercent}.`
                                : `Tüm katılımlar süresinde tamamlandı. Katılım oranı %${participatedPercent}.`,
                            tone: 'border-amber-200 bg-amber-50 text-amber-700',
                        },
                    ].map(item => (
                        <div
                            key={item.title}
                            className={cn(
                                'flex gap-2.5 rounded-2xl border p-3',
                                item.tone
                            )}
                        >
                            <span className="mt-0.5 flex h-7 w-7 shrink-0 items-center justify-center rounded-lg bg-white/80">
                                {item.icon}
                            </span>
                            <div className="min-w-0">
                                <p className="text-[11px] font-black uppercase tracking-wider">
                                    {item.title}
                                </p>
                                <p className="mt-1 text-xs font-semibold leading-relaxed text-slate-700">
                                    {item.text}
                                </p>
                            </div>
                        </div>
                    ))}
                </div>
            </section>
        </div>
    );
}
