'use client';

import React, { useCallback, useEffect, useMemo, useState } from 'react';
import Link from 'next/link';
import {
    ArrowLeft,
    ArrowRight,
    BookOpen,
    Brain,
    Check,
    CheckCircle2,
    ChevronRight,
    Clock,
    Crown,
    Eye,
    Gamepad2,
    Layers,
    Lightbulb,
    Loader2,
    Map as MapIcon,
    RefreshCw,
    RotateCcw,
    Sparkles,
    Target,
    Trophy,
} from 'lucide-react';
import { useAuth } from '@/context/auth-context';
import { useToast } from '@/hooks/use-toast';
import { cn } from '@/lib/utils';
import {
    createEmptyMasteryOverview,
    formatMasteryDueLabel,
    getMasteryStepInfo,
    MASTERY_STEPS,
    type MasteryCard,
    type MasteryLevel,
    type MasteryOverviewData,
    type MasteryTopicProgress,
} from '@/lib/mastery';
import { getMasteryOverviewAction, reviewMasteryCardAction } from './actions';

const LEVEL_STYLES: Record<
    MasteryLevel,
    {
        icon: React.ElementType;
        tile: string;
        badge: string;
        bar: string;
        soft: string;
        text: string;
        border: string;
        number: string;
    }
> = {
    1: {
        icon: Eye,
        tile: 'bg-gradient-to-br from-sky-400 to-cyan-500',
        badge: 'bg-sky-50 text-sky-700 border-sky-200',
        bar: 'bg-gradient-to-r from-sky-400 to-cyan-400',
        soft: 'bg-sky-50/70 border-sky-100',
        text: 'text-sky-600',
        border: 'border-sky-100',
        number: 'bg-sky-50 text-sky-600 border-sky-200',
    },
    2: {
        icon: Brain,
        tile: 'bg-gradient-to-br from-indigo-500 to-blue-600',
        badge: 'bg-indigo-50 text-indigo-700 border-indigo-200',
        bar: 'bg-gradient-to-r from-indigo-500 to-blue-500',
        soft: 'bg-indigo-50/70 border-indigo-100',
        text: 'text-indigo-600',
        border: 'border-indigo-100',
        number: 'bg-indigo-50 text-indigo-600 border-indigo-200',
    },
    3: {
        icon: Target,
        tile: 'bg-gradient-to-br from-amber-400 to-orange-500',
        badge: 'bg-amber-50 text-amber-700 border-amber-200',
        bar: 'bg-gradient-to-r from-amber-400 to-orange-500',
        soft: 'bg-amber-50/70 border-amber-100',
        text: 'text-amber-600',
        border: 'border-amber-100',
        number: 'bg-amber-50 text-amber-600 border-amber-200',
    },
    4: {
        icon: Crown,
        tile: 'bg-gradient-to-br from-emerald-500 to-teal-500',
        badge: 'bg-emerald-50 text-emerald-700 border-emerald-200',
        bar: 'bg-gradient-to-r from-emerald-500 to-teal-400',
        soft: 'bg-emerald-50/70 border-emerald-100',
        text: 'text-emerald-600',
        border: 'border-emerald-100',
        number: 'bg-emerald-50 text-emerald-600 border-emerald-200',
    },
};

const LADDER_OFFSETS = ['lg:mt-0', 'lg:mt-3', 'lg:mt-6', 'lg:mt-9'];

export default function MasteryPage() {
    const { user, loading } = useAuth();
    const { toast } = useToast();

    const [overview, setOverview] = useState<MasteryOverviewData | null>(null);
    const [isLoading, setIsLoading] = useState(true);
    const [reviewingId, setReviewingId] = useState<string | null>(null);
    const [revealed, setRevealed] = useState<Record<string, boolean>>({});
    const [selectedCourse, setSelectedCourse] = useState<string>('all');

    const loadOverview = useCallback(
        async (showSpinner = false) => {
            if (!user?.uid) return;
            if (showSpinner) setIsLoading(true);
            try {
                const res = await getMasteryOverviewAction(user.uid);
                if (res.success) {
                    setOverview({
                        cards: res.cards,
                        dueCards: res.dueCards,
                        topics: res.topics,
                        stats: res.stats,
                    });
                } else {
                    setOverview(createEmptyMasteryOverview());
                    if (showSpinner) {
                        toast({
                            title: 'Uyarı',
                            description: res.error || 'Ustalık verileri yüklenemedi.',
                            variant: 'destructive',
                        });
                    }
                }
            } catch (error) {
                console.error('Mastery overview fetch error:', error);
                setOverview(createEmptyMasteryOverview());
            } finally {
                if (showSpinner) setIsLoading(false);
            }
        },
        [user?.uid, toast]
    );

    useEffect(() => {
        if (loading) return;
        if (!user?.uid) {
            setIsLoading(false);
            return;
        }
        void loadOverview(true);
    }, [loading, user?.uid, loadOverview]);

    const data = overview || createEmptyMasteryOverview();
    const dueCards = data.dueCards;
    const cards = data.cards;
    const topics = data.topics;

    const courses = useMemo(() => {
        const names = new Set<string>();
        topics.forEach((topic) => names.add(topic.courseName || 'Diğer Ders'));
        return Array.from(names);
    }, [topics]);

    useEffect(() => {
        if (selectedCourse !== 'all' && !courses.includes(selectedCourse)) {
            setSelectedCourse('all');
        }
    }, [courses, selectedCourse]);

    const filteredTopics = useMemo(
        () =>
            selectedCourse === 'all'
                ? topics
                : topics.filter((topic) => (topic.courseName || 'Diğer Ders') === selectedCourse),
        [topics, selectedCourse]
    );

    const groupedTopics = useMemo(() => {
        const map = new Map<string, MasteryTopicProgress[]>();
        for (const topic of filteredTopics) {
            const key = topic.courseName || 'Diğer Ders';
            const list = map.get(key) || [];
            list.push(topic);
            map.set(key, list);
        }
        return Array.from(map.entries());
    }, [filteredTopics]);

    const handleReveal = (cardId: string) => {
        setRevealed((prev) => ({ ...prev, [cardId]: true }));
    };

    const handleReview = async (card: MasteryCard, remembered: boolean) => {
        if (!user?.uid || reviewingId) return;
        setReviewingId(card.id);
        try {
            const res = await reviewMasteryCardAction(user.uid, card.id, remembered);
            if (!res.success) {
                toast({
                    title: 'Hata',
                    description: res.error || 'Tekrar kaydedilemedi.',
                    variant: 'destructive',
                });
                return;
            }

            const newLevel = res.level || card.level;
            const stepInfo = getMasteryStepInfo(newLevel);

            if (remembered) {
                toast({
                    title: res.mastered ? 'Ustalaştın!' : 'Harika, hatırladın!',
                    description: res.mastered
                        ? `${card.concept} artık Ustalık basamağında. ${res.intervalDays} gün sonra tekrar edilecek.`
                        : `${card.concept} ${stepInfo.title} basamağına yükseldi. ${res.intervalDays} gün sonra tekrar edilecek.`,
                    className: res.mastered ? 'bg-emerald-600 text-white' : undefined,
                });
            } else {
                toast({
                    title: 'Tekrar listesine alındı',
                    description: `${card.concept} yarın tekrar gösterilecek. Tanımını bir kez daha okuyabilirsin.`,
                });
            }

            setRevealed((prev) => {
                const next = { ...prev };
                delete next[card.id];
                return next;
            });
            await loadOverview(false);
        } catch (error) {
            console.error('Review mastery error:', error);
            toast({
                title: 'Hata',
                description: 'Değerlendirme kaydedilirken bir hata oluştu.',
                variant: 'destructive',
            });
        } finally {
            setReviewingId(null);
        }
    };

    if (loading || (isLoading && !overview)) {
        return (
            <div className="relative flex min-h-[100dvh] w-full items-center justify-center overflow-hidden bg-[#f6f7fb]">
                <div className="pointer-events-none absolute inset-0">
                    <div className="absolute -top-32 left-1/2 h-[360px] w-[560px] -translate-x-1/2 rounded-full bg-violet-200/50 blur-[110px]" />
                    <div className="absolute bottom-0 right-0 h-[300px] w-[300px] rounded-full bg-sky-200/40 blur-[100px]" />
                </div>
                <div className="relative flex flex-col items-center gap-4">
                    <div className="flex h-16 w-16 items-center justify-center rounded-3xl bg-gradient-to-br from-violet-600 to-fuchsia-500 text-white shadow-lg shadow-violet-500/25">
                        <Layers className="h-8 w-8" />
                    </div>
                    <div className="space-y-1 text-center">
                        <p className="font-headline text-base font-black text-slate-900">Ustalık Merdiveni hazırlanıyor</p>
                        <p className="text-xs font-bold text-slate-500">Tekrar kartların ve konu basamakların yükleniyor...</p>
                    </div>
                    <Loader2 className="h-5 w-5 animate-spin text-violet-500" />
                </div>
            </div>
        );
    }

    const dueCount = data.stats.dueCount;
    const nextDueAt = data.stats.nextDueAt;

    return (
        <div className="relative min-h-[100dvh] w-full overflow-x-hidden bg-[#f6f7fb] pb-28 font-sans text-slate-900 md:pb-12">
            <div className="pointer-events-none fixed inset-0 z-0 overflow-hidden">
                <div className="absolute -top-44 left-1/2 h-[420px] w-[680px] -translate-x-1/2 rounded-full bg-violet-200/40 blur-[120px]" />
                <div className="absolute right-[-10%] top-1/3 h-[380px] w-[380px] rounded-full bg-sky-200/35 blur-[110px]" />
                <div className="absolute bottom-[-10%] left-[-10%] h-[360px] w-[360px] rounded-full bg-emerald-200/30 blur-[110px]" />
                <div className="absolute inset-0 opacity-[0.3] [background-image:radial-gradient(circle_at_1px_1px,rgba(148,163,184,0.28)_1px,transparent_0)] [background-size:22px_22px]" />
            </div>

            <main className="relative z-10 mx-auto w-full max-w-5xl space-y-5 px-3.5 pt-4 sm:px-6 sm:pt-6">
                {/* Mobil Üst Başlık */}
                <div className="flex items-center gap-3 md:hidden">
                    <Link
                        href="/student"
                        aria-label="Öğrenci paneline dön"
                        className="flex h-10 w-10 shrink-0 items-center justify-center rounded-2xl border border-slate-200 bg-white text-slate-600 shadow-sm transition-colors hover:bg-slate-50"
                    >
                        <ArrowLeft className="h-5 w-5" />
                    </Link>
                    <div className="min-w-0 flex-1">
                        <p className="text-[10px] font-black uppercase tracking-[0.16em] text-violet-600">Kalıcı Öğrenme</p>
                        <h1 className="truncate font-headline text-lg font-black text-slate-900">Ustalık Merdiveni</h1>
                    </div>
                    <Link
                        href="/oyunlar"
                        className="flex h-10 shrink-0 items-center gap-1.5 rounded-2xl border border-slate-200 bg-white px-3 text-xs font-extrabold text-slate-600 shadow-sm transition-colors hover:bg-slate-50"
                    >
                        <Gamepad2 className="h-4 w-4 text-violet-500" />
                        Oyunlar
                    </Link>
                </div>

                {/* HERO */}
                <section className="relative overflow-hidden rounded-[30px] bg-gradient-to-br from-[#1b1040] via-[#2a145c] to-[#101433] p-4 text-white shadow-[0_26px_60px_-34px_rgba(76,29,149,0.8)] ring-1 ring-white/10 sm:p-6">
                    <div className="pointer-events-none absolute inset-0 overflow-hidden">
                        <div className="absolute -right-16 -top-24 h-64 w-64 rounded-full bg-fuchsia-500/25 blur-3xl" />
                        <div className="absolute -bottom-24 -left-16 h-56 w-56 rounded-full bg-sky-400/20 blur-3xl" />
                        <div className="absolute inset-x-0 top-0 h-px bg-gradient-to-r from-transparent via-white/50 to-transparent" />
                    </div>

                    <div className="relative">
                        <div className="flex items-start gap-3.5 sm:gap-4">
                            <div className="flex h-12 w-12 shrink-0 items-center justify-center rounded-2xl border border-white/20 bg-white/10 text-white shadow-inner backdrop-blur sm:h-14 sm:w-14">
                                <Layers className="h-6 w-6 sm:h-7 sm:w-7" />
                            </div>
                            <div className="min-w-0">
                                <p className="flex items-center gap-1.5 text-[10px] font-bold uppercase tracking-[0.2em] text-fuchsia-200/80">
                                    <Sparkles className="h-3.5 w-3.5 text-amber-300" />
                                    Kalıcı Öğrenme Sistemi
                                </p>
                                <h2 className="mt-1 font-headline text-xl font-black leading-tight sm:text-2xl">
                                    Ustalık Merdiveni
                                </h2>
                                <p className="mt-1 max-w-2xl text-[11px] font-medium text-violet-100/70 sm:text-sm">
                                    Yanlış yaptığın kavramlar otomatik olarak tekrar havuzuna düşer. Tekrar ettikçe
                                    4 basamakta yükselir, öğrendiklerin kalıcı hale gelir.
                                </p>
                            </div>
                        </div>

                        <div className="mt-4 grid grid-cols-2 gap-2.5 sm:grid-cols-4 sm:gap-3">
                            <div className="rounded-2xl border border-white/10 bg-white/[0.07] px-3 py-2.5 backdrop-blur-md">
                                <div className="flex items-center gap-1.5 text-[10px] font-bold uppercase tracking-wider text-violet-100/60">
                                    <BookOpen className="h-3.5 w-3.5 text-sky-300" />
                                    Takipte
                                </div>
                                <p className="mt-1 text-xl font-black tabular-nums leading-none text-white">
                                    {data.stats.trackedConcepts}
                                    <span className="ml-1 text-[11px] font-bold text-violet-100/60">kavram</span>
                                </p>
                            </div>
                            <div className="rounded-2xl border border-white/10 bg-white/[0.07] px-3 py-2.5 backdrop-blur-md">
                                <div className="flex items-center gap-1.5 text-[10px] font-bold uppercase tracking-wider text-violet-100/60">
                                    <Clock className="h-3.5 w-3.5 text-amber-300" />
                                    Bugün Tekrar
                                </div>
                                <p className="mt-1 text-xl font-black tabular-nums leading-none text-amber-200">
                                    {dueCount}
                                    <span className="ml-1 text-[11px] font-bold text-violet-100/60">kavram</span>
                                </p>
                            </div>
                            <div className="rounded-2xl border border-white/10 bg-white/[0.07] px-3 py-2.5 backdrop-blur-md">
                                <div className="flex items-center gap-1.5 text-[10px] font-bold uppercase tracking-wider text-violet-100/60">
                                    <Crown className="h-3.5 w-3.5 text-emerald-300" />
                                    Ustalaşan
                                </div>
                                <p className="mt-1 text-xl font-black tabular-nums leading-none text-emerald-300">
                                    {data.stats.masteredConcepts}
                                    <span className="ml-1 text-[11px] font-bold text-violet-100/60">kavram</span>
                                </p>
                            </div>
                            <div className="rounded-2xl border border-white/10 bg-white/[0.07] px-3 py-2.5 backdrop-blur-md">
                                <div className="flex items-center gap-1.5 text-[10px] font-bold uppercase tracking-wider text-violet-100/60">
                                    <Trophy className="h-3.5 w-3.5 text-fuchsia-300" />
                                    Konu Basamağı
                                </div>
                                <p className="mt-1 text-xl font-black tabular-nums leading-none text-white">
                                    {data.stats.masteredTopics}
                                    <span className="ml-1 text-[11px] font-bold text-violet-100/60">
                                        / {data.stats.totalTopics} konu
                                    </span>
                                </p>
                            </div>
                        </div>
                    </div>
                </section>

                {/* 4 BASAMAK */}
                <section className="space-y-3">
                    <div className="flex items-end justify-between gap-3 px-1">
                        <div>
                            <p className="text-[10px] font-black uppercase tracking-[0.16em] text-violet-600">Basamaklar</p>
                            <h2 className="font-headline text-lg font-black leading-tight text-slate-900 sm:text-xl">
                                4 Basamaklı Ustalık
                            </h2>
                        </div>
                        <span className="hidden rounded-full border border-slate-200 bg-white px-3 py-1 text-[11px] font-extrabold text-slate-500 shadow-sm sm:inline-flex">
                            1 → 3 → 7 → 14 gün tekrar aralığı
                        </span>
                    </div>

                    <div className="grid grid-cols-2 items-start gap-3 pb-2 lg:grid-cols-4 lg:gap-4">
                        {MASTERY_STEPS.map((step, index) => {
                            const style = LEVEL_STYLES[step.level];
                            const StepIcon = style.icon;
                            const count = data.stats.levelCounts[step.level] || 0;
                            return (
                                <div
                                    key={step.level}
                                    className={cn(
                                        'relative overflow-hidden rounded-[24px] border bg-white p-3.5 shadow-[0_14px_32px_-28px_rgba(15,23,42,0.55)] sm:p-4',
                                        style.border,
                                        LADDER_OFFSETS[index]
                                    )}
                                >
                                    <div className="flex items-center justify-between gap-2">
                                        <span className={cn('inline-flex h-7 w-7 items-center justify-center rounded-xl border text-xs font-black tabular-nums', style.number)}>
                                            {step.level}
                                        </span>
                                        <span className={cn('rounded-full border px-2 py-0.5 text-[10px] font-black tabular-nums', style.badge)}>
                                            {count} kavram
                                        </span>
                                    </div>
                                    <div className={cn('mt-3 flex h-10 w-10 items-center justify-center rounded-2xl text-white shadow-sm', style.tile)}>
                                        <StepIcon className="h-5 w-5" />
                                    </div>
                                    <h3 className="mt-2.5 font-headline text-sm font-black text-slate-900 sm:text-base">
                                        {step.title}
                                    </h3>
                                    <p className="mt-1 text-[11px] font-semibold leading-snug text-slate-500">
                                        {step.description}
                                    </p>
                                </div>
                            );
                        })}
                    </div>
                </section>

                {/* ÜNİTE HARİTASI */}
                <section>
                    <Link
                        href="/student/ustalik/harita"
                        className="group relative flex flex-col gap-3 overflow-hidden rounded-[26px] bg-gradient-to-r from-sky-600 via-indigo-600 to-violet-600 p-4 text-white shadow-[0_24px_55px_-34px_rgba(79,70,229,0.7)] transition-all hover:brightness-105 sm:flex-row sm:items-center sm:justify-between sm:p-5"
                    >
                        <div className="pointer-events-none absolute -right-10 -top-12 h-40 w-40 rounded-full bg-white/15 blur-2xl" />
                        <div className="pointer-events-none absolute -bottom-14 left-1/4 h-36 w-36 rounded-full bg-fuchsia-300/20 blur-2xl" />
                        <div className="relative flex items-start gap-3">
                            <span className="flex h-11 w-11 shrink-0 items-center justify-center rounded-2xl border border-white/20 bg-white/15 text-white shadow-inner backdrop-blur">
                                <MapIcon className="h-5 w-5" />
                            </span>
                            <div className="min-w-0">
                                <p className="flex items-center gap-1.5 text-[10px] font-black uppercase tracking-[0.18em] text-sky-100/80">
                                    <Sparkles className="h-3.5 w-3.5 text-amber-300" />
                                    Görsel Öğrenme Haritası
                                </p>
                                <h2 className="mt-1 font-headline text-base font-black leading-tight sm:text-lg">
                                    Ünite Haritası
                                </h2>
                                <p className="mt-1 max-w-xl text-[11px] font-semibold leading-snug text-sky-50/80 sm:text-xs">
                                    Derslerindeki tüm ünite ve konuları harita üzerinde gör; hangi konuda hangi
                                    basamakta olduğunu ve tekrar bekleyen kavramları tek bakışta takip et.
                                </p>
                            </div>
                        </div>
                        <span className="relative inline-flex h-10 shrink-0 items-center justify-center gap-1.5 self-start rounded-2xl bg-white px-4 text-xs font-black text-indigo-700 shadow-sm transition-transform group-hover:translate-x-0.5 sm:self-center">
                            Haritayı Aç
                            <ChevronRight className="h-4 w-4" />
                        </span>
                    </Link>
                </section>

                {/* BUGÜNÜN TEKRARI */}
                <section className="space-y-3">
                    <div className="flex items-end justify-between gap-3 px-1">
                        <div>
                            <p className="text-[10px] font-black uppercase tracking-[0.16em] text-amber-600">Aralıklı Tekrar</p>
                            <h2 className="font-headline text-lg font-black leading-tight text-slate-900 sm:text-xl">
                                Bugünün Tekrarı
                            </h2>
                            <p className="mt-0.5 text-[11px] font-semibold text-slate-500">
                                Önce kendin hatırlamayı dene, sonra tanımı açıp değerlendir.
                            </p>
                        </div>
                        <button
                            type="button"
                            onClick={() => void loadOverview(false)}
                            className="flex h-9 shrink-0 items-center gap-1.5 rounded-xl border border-slate-200 bg-white px-3 text-[11px] font-extrabold text-slate-600 shadow-sm transition-colors hover:bg-slate-50"
                        >
                            <RefreshCw className="h-3.5 w-3.5" />
                            Yenile
                        </button>
                    </div>

                    {dueCards.length === 0 ? (
                        <div className="relative overflow-hidden rounded-[26px] border border-emerald-200/80 bg-gradient-to-r from-emerald-50/90 via-white to-teal-50/80 p-4 sm:p-5 shadow-[0_16px_36px_-30px_rgba(16,185,129,0.6)]">
                            <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
                                <div className="flex items-center gap-3.5">
                                    <div className="flex h-11 w-11 shrink-0 items-center justify-center rounded-2xl bg-gradient-to-br from-emerald-500 to-teal-500 text-white shadow-md shadow-emerald-500/25">
                                        <CheckCircle2 className="h-5 w-5" />
                                    </div>
                                    <div className="min-w-0">
                                        <p className="font-headline text-sm font-black text-emerald-950 sm:text-base">
                                            {data.stats.trackedConcepts > 0
                                                ? 'Bugün tekrar bekleyen kavram yok!'
                                                : 'Henüz tekrar havuzunda kavram yok.'}
                                        </p>
                                        <p className="mt-0.5 text-[11px] font-semibold leading-snug text-emerald-800/75 sm:text-xs">
                                            {data.stats.trackedConcepts > 0
                                                ? nextDueAt
                                                    ? `Sıradaki tekrar: ${formatMasteryDueLabel(nextDueAt)}.`
                                                    : 'Harika gidiyorsun, oyunlarda pratik yapmaya devam et.'
                                                : 'Oyunlarda yanlış yaptığın kavramlar otomatik olarak buraya eklenir.'}
                                        </p>
                                    </div>
                                </div>
                                <Link
                                    href="/oyunlar"
                                    className="inline-flex h-10 shrink-0 items-center justify-center gap-1.5 rounded-2xl bg-slate-900 px-4 text-xs font-extrabold text-white shadow-sm transition-colors hover:bg-slate-800"
                                >
                                    <Gamepad2 className="h-4 w-4" />
                                    Oyun Oyna
                                    <ChevronRight className="h-3.5 w-3.5" />
                                </Link>
                            </div>
                        </div>
                    ) : (
                        <div className="space-y-3">
                            <div className="flex items-center justify-between gap-2 px-1">
                                <span className="inline-flex items-center gap-1.5 rounded-full border border-amber-200 bg-amber-50 px-2.5 py-1 text-[11px] font-black text-amber-700">
                                    <Clock className="h-3.5 w-3.5" />
                                    {dueCards.length} kavram seni bekliyor
                                </span>
                                <span className="text-[11px] font-bold text-slate-400">Bugün</span>
                            </div>

                            <div className="grid gap-3 lg:grid-cols-2">
                                {dueCards.map((card) => {
                                    const style = LEVEL_STYLES[card.level];
                                    const CardIcon = style.icon;
                                    const isRevealed = Boolean(revealed[card.id]);
                                    const isBusy = reviewingId === card.id;
                                    const topicLine = [card.courseName, card.unitName, card.topicTitle]
                                        .filter(Boolean)
                                        .join(' • ');

                                    return (
                                        <div
                                            key={card.id}
                                            className="relative overflow-hidden rounded-[24px] border border-slate-200/80 bg-white p-3.5 shadow-[0_14px_32px_-28px_rgba(15,23,42,0.55)] sm:p-4"
                                        >
                                            <div className="flex items-start justify-between gap-3">
                                                <div className="flex min-w-0 items-start gap-3">
                                                    <div className={cn('flex h-11 w-11 shrink-0 items-center justify-center rounded-2xl text-white shadow-sm', style.tile)}>
                                                        <CardIcon className="h-5 w-5" />
                                                    </div>
                                                    <div className="min-w-0">
                                                        <h3 className="break-words font-headline text-base font-black leading-tight text-slate-900">
                                                            {card.concept}
                                                        </h3>
                                                        {topicLine ? (
                                                            <p className="mt-0.5 line-clamp-1 text-[10px] font-semibold text-slate-400">
                                                                {topicLine}
                                                            </p>
                                                        ) : null}
                                                    </div>
                                                </div>
                                                <span className={cn('shrink-0 rounded-lg border px-2 py-1 text-[10px] font-black', style.badge)}>
                                                    {getMasteryStepInfo(card.level).title}
                                                </span>
                                            </div>

                                            {!isRevealed ? (
                                                <button
                                                    type="button"
                                                    onClick={() => handleReveal(card.id)}
                                                    className="mt-3 flex w-full items-center justify-between gap-2 rounded-2xl border border-dashed border-violet-200 bg-violet-50/60 px-3.5 py-3 text-left transition-colors hover:border-violet-300 hover:bg-violet-50"
                                                >
                                                    <span className="flex min-w-0 items-center gap-2 text-xs font-extrabold text-violet-700">
                                                        <Lightbulb className="h-4 w-4 shrink-0 text-violet-500" />
                                                        Tanımı göster
                                                    </span>
                                                    <Eye className="h-4 w-4 shrink-0 text-violet-400" />
                                                </button>
                                            ) : (
                                                <div className="mt-3 space-y-3">
                                                    <div className="rounded-2xl border border-slate-200 bg-slate-50/80 px-3.5 py-3">
                                                        <p className="text-[10px] font-black uppercase tracking-wider text-slate-400">Tanım</p>
                                                        <p className="mt-1 text-xs font-semibold leading-relaxed text-slate-700 sm:text-sm">
                                                            {card.definition || 'Bu kavramı kendi cümlelerinle hatırlamaya çalış.'}
                                                        </p>
                                                    </div>
                                                    <div className="grid grid-cols-2 gap-2">
                                                        <button
                                                            type="button"
                                                            disabled={isBusy}
                                                            onClick={() => void handleReview(card, false)}
                                                            className="flex h-10 items-center justify-center gap-1.5 rounded-xl border border-rose-200 bg-white text-xs font-extrabold text-rose-600 transition-colors hover:bg-rose-50 disabled:cursor-not-allowed disabled:opacity-60"
                                                        >
                                                            {isBusy ? <Loader2 className="h-3.5 w-3.5 animate-spin" /> : <RotateCcw className="h-3.5 w-3.5" />}
                                                            Zorlandım
                                                        </button>
                                                        <button
                                                            type="button"
                                                            disabled={isBusy}
                                                            onClick={() => void handleReview(card, true)}
                                                            className="flex h-10 items-center justify-center gap-1.5 rounded-xl bg-gradient-to-r from-emerald-500 to-teal-500 text-xs font-black text-white shadow-sm shadow-emerald-500/20 transition-all hover:brightness-105 disabled:cursor-not-allowed disabled:opacity-60"
                                                        >
                                                            {isBusy ? <Loader2 className="h-3.5 w-3.5 animate-spin" /> : <Check className="h-3.5 w-3.5" strokeWidth={3} />}
                                                            Hatırladım
                                                        </button>
                                                    </div>
                                                </div>
                                            )}
                                        </div>
                                    );
                                })}
                            </div>
                        </div>
                    )}
                </section>

                {/* KONU MERDİVENİ */}
                <section className="space-y-3">
                    <div className="flex flex-wrap items-end justify-between gap-3 px-1">
                        <div>
                            <p className="text-[10px] font-black uppercase tracking-[0.16em] text-sky-600">Konu İlerlemesi</p>
                            <h2 className="font-headline text-lg font-black leading-tight text-slate-900 sm:text-xl">
                                Konu Merdivenin
                            </h2>
                            <p className="mt-0.5 text-[11px] font-semibold text-slate-500">
                                Oynadıkça konuların basamağı yükselir, doğruluk oranın arttıkça daha hızlı ustalaşırsın.
                            </p>
                        </div>
                        {courses.length > 1 ? (
                            <div className="flex items-center gap-1.5 overflow-x-auto pb-1 [scrollbar-width:none] [&::-webkit-scrollbar]:hidden">
                                <button
                                    type="button"
                                    onClick={() => setSelectedCourse('all')}
                                    className={cn(
                                        'h-8 shrink-0 rounded-xl border px-3 text-[11px] font-extrabold transition-colors',
                                        selectedCourse === 'all'
                                            ? 'border-slate-900 bg-slate-900 text-white'
                                            : 'border-slate-200 bg-white text-slate-600 hover:bg-slate-50'
                                    )}
                                >
                                    Tümü
                                </button>
                                {courses.map((course) => (
                                    <button
                                        key={course}
                                        type="button"
                                        onClick={() => setSelectedCourse(course)}
                                        className={cn(
                                            'h-8 max-w-[150px] shrink-0 truncate rounded-xl border px-3 text-[11px] font-extrabold transition-colors',
                                            selectedCourse === course
                                                ? 'border-slate-900 bg-slate-900 text-white'
                                                : 'border-slate-200 bg-white text-slate-600 hover:bg-slate-50'
                                        )}
                                        title={course}
                                    >
                                        {course}
                                    </button>
                                ))}
                            </div>
                        ) : null}
                    </div>

                    {groupedTopics.length === 0 ? (
                        <div className="rounded-[26px] border border-dashed border-slate-300 bg-white/80 px-4 py-10 text-center">
                            <div className="mx-auto mb-3 flex h-14 w-14 items-center justify-center rounded-2xl border border-violet-100 bg-violet-50 text-violet-500">
                                <Layers className="h-6 w-6" />
                            </div>
                            <p className="font-headline text-sm font-black text-slate-900 sm:text-base">
                                Merdivenin ilk basamağı seni bekliyor
                            </p>
                            <p className="mx-auto mt-1 max-w-md text-xs font-semibold leading-relaxed text-slate-500">
                                Bir oyun oynayıp puanını kaydettiğinde konu ilerlemen burada basamak basamak görünecek.
                                Yanlış yaptığın kavramlar da tekrar havuzuna eklenecek.
                            </p>
                            <div className="mt-4 flex flex-wrap items-center justify-center gap-2">
                                <Link
                                    href="/oyunlar"
                                    className="inline-flex h-10 items-center gap-1.5 rounded-2xl bg-gradient-to-r from-violet-600 to-fuchsia-600 px-4 text-xs font-extrabold text-white shadow-sm shadow-violet-500/20 transition-all hover:brightness-105"
                                >
                                    <Gamepad2 className="h-4 w-4" />
                                    Oyun Seç
                                </Link>
                                <Link
                                    href="/student/gorevler"
                                    className="inline-flex h-10 items-center gap-1.5 rounded-2xl border border-slate-200 bg-white px-4 text-xs font-extrabold text-slate-600 shadow-sm transition-colors hover:bg-slate-50"
                                >
                                    <BookOpen className="h-4 w-4 text-violet-500" />
                                    Görev Yolculuğu
                                </Link>
                            </div>
                        </div>
                    ) : (
                        <div className="space-y-5">
                            {groupedTopics.map(([courseName, courseTopics]) => (
                                <div key={courseName} className="space-y-2.5">
                                    <div className="flex items-center gap-2 px-1">
                                        <span className="flex h-7 w-7 items-center justify-center rounded-lg bg-slate-900 text-white">
                                            <BookOpen className="h-3.5 w-3.5" />
                                        </span>
                                        <h3 className="font-headline text-sm font-black text-slate-900">{courseName}</h3>
                                        <span className="rounded-full border border-slate-200 bg-white px-2 py-0.5 text-[10px] font-black text-slate-500">
                                            {courseTopics.length} konu
                                        </span>
                                    </div>

                                    <div className="grid gap-3 lg:grid-cols-2">
                                        {courseTopics.map((topic) => {
                                            const style = LEVEL_STYLES[topic.level];
                                            const TopicIcon = style.icon;
                                            const stepInfo = getMasteryStepInfo(topic.level);
                                            const missionHref = `/student/gorevler?${new URLSearchParams({
                                                courseId: topic.courseId || '',
                                                topicId: topic.topicId || '',
                                            }).toString()}`;

                                            return (
                                                <div
                                                    key={topic.id}
                                                    className="rounded-[24px] border border-slate-200/80 bg-white p-3.5 shadow-[0_14px_32px_-28px_rgba(15,23,42,0.55)] sm:p-4"
                                                >
                                                    <div className="flex items-start justify-between gap-3">
                                                        <div className="flex min-w-0 items-start gap-3">
                                                            <div className={cn('flex h-11 w-11 shrink-0 items-center justify-center rounded-2xl text-white shadow-sm', style.tile)}>
                                                                <TopicIcon className="h-5 w-5" />
                                                            </div>
                                                            <div className="min-w-0">
                                                                <h4 className="break-words font-headline text-sm font-black leading-tight text-slate-900 sm:text-base">
                                                                    {topic.topicTitle}
                                                                </h4>
                                                                <p className="mt-0.5 line-clamp-1 text-[10px] font-semibold text-slate-400">
                                                                    {topic.unitName || 'Ünite bilgisi yok'}
                                                                </p>
                                                            </div>
                                                        </div>
                                                        <span className={cn('shrink-0 rounded-lg border px-2 py-1 text-[10px] font-black', style.badge)}>
                                                            {topic.level}. {stepInfo.title}
                                                        </span>
                                                    </div>

                                                    <div className="mt-3.5 grid grid-cols-4 gap-1.5">
                                                        {MASTERY_STEPS.map((step) => {
                                                            const reached = step.level <= topic.level;
                                                            return (
                                                                <div key={step.level} className="space-y-1">
                                                                    <div
                                                                        className={cn(
                                                                            'h-1.5 rounded-full transition-colors',
                                                                            reached ? LEVEL_STYLES[step.level].bar : 'bg-slate-100'
                                                                        )}
                                                                    />
                                                                    <p
                                                                        className={cn(
                                                                            'truncate text-[9px] font-extrabold',
                                                                            reached ? style.text : 'text-slate-300'
                                                                        )}
                                                                    >
                                                                        {step.title}
                                                                    </p>
                                                                </div>
                                                            );
                                                        })}
                                                    </div>

                                                    <div className="mt-3 flex flex-wrap items-center justify-between gap-2 border-t border-slate-100 pt-3">
                                                        <div className="flex items-center gap-2 text-[10px] font-bold text-slate-500">
                                                            <span className="inline-flex items-center gap-1 rounded-lg bg-slate-50 px-2 py-1">
                                                                <Gamepad2 className="h-3 w-3 text-slate-400" />
                                                                {topic.sessions} oyun
                                                            </span>
                                                            <span className="inline-flex items-center gap-1 rounded-lg bg-slate-50 px-2 py-1">
                                                                <Target className="h-3 w-3 text-slate-400" />
                                                                %{topic.accuracyPct} doğruluk
                                                            </span>
                                                        </div>
                                                        <Link
                                                            href={missionHref}
                                                            className="inline-flex items-center gap-1 text-[11px] font-extrabold text-violet-600 transition-colors hover:text-violet-800"
                                                        >
                                                            Görev Yolculuğu
                                                            <ChevronRight className="h-3.5 w-3.5" />
                                                        </Link>
                                                    </div>
                                                </div>
                                            );
                                        })}
                                    </div>
                                </div>
                            ))}
                        </div>
                    )}
                </section>

                {/* NASIL ÇALIŞIR */}
                <section className="rounded-[26px] border border-slate-200/80 bg-white/85 p-4 shadow-[0_16px_36px_-32px_rgba(15,23,42,0.45)] backdrop-blur-sm sm:p-5">
                    <div className="flex items-center gap-2.5">
                        <span className="flex h-9 w-9 items-center justify-center rounded-xl bg-gradient-to-br from-violet-500 to-fuchsia-500 text-white shadow-sm">
                            <Lightbulb className="h-4 w-4" />
                        </span>
                        <div>
                            <p className="text-[10px] font-black uppercase tracking-[0.16em] text-violet-600">Nasıl Çalışır?</p>
                            <h2 className="font-headline text-sm font-black text-slate-900 sm:text-base">
                                Öğren → Tekrar Et → Ustalaş
                            </h2>
                        </div>
                    </div>
                    <div className="mt-3.5 grid gap-2.5 sm:grid-cols-3">
                        <div className="rounded-2xl border border-slate-100 bg-slate-50/70 p-3">
                            <span className="inline-flex h-6 w-6 items-center justify-center rounded-lg bg-white text-[11px] font-black text-violet-600 shadow-sm ring-1 ring-slate-200">
                                1
                            </span>
                            <p className="mt-2 text-xs font-extrabold text-slate-800">Oyun oyna ve kaydet</p>
                            <p className="mt-0.5 text-[11px] font-semibold leading-snug text-slate-500">
                                Her oyun sonunda doğru ve yanlışların konu ilerlemene işlenir.
                            </p>
                        </div>
                        <div className="rounded-2xl border border-slate-100 bg-slate-50/70 p-3">
                            <span className="inline-flex h-6 w-6 items-center justify-center rounded-lg bg-white text-[11px] font-black text-violet-600 shadow-sm ring-1 ring-slate-200">
                                2
                            </span>
                            <p className="mt-2 text-xs font-extrabold text-slate-800">Kaçırdıkların havuza düşer</p>
                            <p className="mt-0.5 text-[11px] font-semibold leading-snug text-slate-500">
                                Yanlış yaptığın kavramlar otomatik olarak Bugünün Tekrarı listesine eklenir.
                            </p>
                        </div>
                        <div className="rounded-2xl border border-slate-100 bg-slate-50/70 p-3">
                            <span className="inline-flex h-6 w-6 items-center justify-center rounded-lg bg-white text-[11px] font-black text-violet-600 shadow-sm ring-1 ring-slate-200">
                                3
                            </span>
                            <p className="mt-2 text-xs font-extrabold text-slate-800">Tekrar ettikçe yüksel</p>
                            <p className="mt-0.5 text-[11px] font-semibold leading-snug text-slate-500">
                                Hatırladıkça basamak atlarsın; tekrar aralığı 1, 3, 7 ve 14 güne uzar.
                            </p>
                        </div>
                    </div>
                </section>
            </main>
        </div>
    );
}
