'use client';

import { useState, useEffect, useRef } from 'react';
import { useRouter } from 'next/navigation';
import { useAuth } from '@/context/auth-context';
import { Button } from '@/components/ui/button';
import {
    Loader2,
    Trophy,
    ArrowLeft,
    Star,
    Sparkles,
    Lock,
    Flame,
    Gift,
    CheckCircle2,
} from 'lucide-react';
import Link from 'next/link';
import { cn } from '@/lib/utils';
import { WheelOfFortune } from '@/components/wheel-of-fortune';
import { claimWheelPrize } from './actions';
import { useToast } from '@/hooks/use-toast';
import confetti from 'canvas-confetti';
import { playSound } from '@/lib/audio-service';
import { WHEEL_PRIZES, type WheelPrize } from '@/lib/wheel-prizes';
import { forceStreakCheck } from '@/app/student/actions';

const prizes = WHEEL_PRIZES;

export default function WheelPage() {
    const { user, loading } = useAuth();
    const router = useRouter();
    const { toast } = useToast();

    const [isSpinning, setIsSpinning] = useState(false);
    const [winner, setWinner] = useState<WheelPrize | null>(null);
    const [isClaiming, setIsClaiming] = useState(false);
    const [canSpinWheel, setCanSpinWheel] = useState(false);
    const [currentStreak, setCurrentStreak] = useState(0);
    const [isCheckingEligibility, setIsCheckingEligibility] = useState(true);
    const confettiIntervalRef = useRef<ReturnType<typeof setInterval> | null>(null);

    useEffect(() => {
        if (!loading && !user) router.replace('/login');
    }, [user, loading, router]);

    useEffect(() => {
        return () => {
            if (confettiIntervalRef.current) {
                clearInterval(confettiIntervalRef.current);
            }
        };
    }, []);

    const refreshEligibility = async () => {
        if (!user?.uid) return;
        try {
            const res = await forceStreakCheck(user.uid);
            setCanSpinWheel(res.canSpinWheel);
            setCurrentStreak(res.currentStreak);
        } catch (error) {
            console.error('Wheel eligibility refresh error:', error);
        }
    };

    useEffect(() => {
        if (loading || !user?.uid) return;
        let active = true;
        setIsCheckingEligibility(true);
        forceStreakCheck(user.uid)
            .then((res) => {
                if (!active) return;
                setCanSpinWheel(res.canSpinWheel);
                setCurrentStreak(res.currentStreak);
            })
            .catch((error) => console.error('Wheel eligibility error:', error))
            .finally(() => {
                if (active) setIsCheckingEligibility(false);
            });
        return () => {
            active = false;
        };
    }, [user, loading]);

    const triggerConfetti = (isBigWin: boolean) => {
        const duration = isBigWin ? 5200 : 3200;
        const animationEnd = Date.now() + duration;
        const defaults = { startVelocity: 32, spread: 360, ticks: 60, zIndex: 60 };
        const random = (min: number, max: number) => Math.random() * (max - min) + min;

        if (confettiIntervalRef.current) {
            clearInterval(confettiIntervalRef.current);
        }

        confettiIntervalRef.current = setInterval(function () {
            const timeLeft = animationEnd - Date.now();
            if (timeLeft <= 0) {
                if (confettiIntervalRef.current) {
                    clearInterval(confettiIntervalRef.current);
                    confettiIntervalRef.current = null;
                }
                return;
            }

            const particleCount = 50 * (timeLeft / duration);
            confetti({
                ...defaults,
                particleCount,
                origin: { x: random(0.1, 0.3), y: Math.random() - 0.2 },
            });
            confetti({
                ...defaults,
                particleCount,
                origin: { x: random(0.7, 0.9), y: Math.random() - 0.2 },
            });
        }, 250);
    };

    const handleSpinEnd = async (selectedPrize: WheelPrize) => {
        setIsSpinning(false);
        setIsClaiming(true);
        setCanSpinWheel(false);

        if (!user) {
            setIsClaiming(false);
            return;
        }

        let claimSucceeded = false;
        try {
            const result = await claimWheelPrize(user.uid, selectedPrize.value);
            if (!result.success) {
                toast({
                    title: 'Bir sorun oluştu',
                    description:
                        result.error || 'Ödül kaydedilemedi. Lütfen sayfayı yenile.',
                    variant: 'destructive',
                });
            } else {
                claimSucceeded = true;
            }
        } catch (error) {
            console.error(error);
            toast({
                title: 'Hata',
                description: 'Bağlantı hatası oluştu. Lütfen tekrar dene.',
                variant: 'destructive',
            });
        }

        if (!claimSucceeded) {
            await refreshEligibility();
            setIsClaiming(false);
            return;
        }

        setIsClaiming(false);
        setWinner(selectedPrize);

        const isBigWin = selectedPrize.value >= 10000;
        playSound(isBigWin ? 'win' : 'level-up');
        triggerConfetti(isBigWin);
    };

    const streakRemainder = currentStreak % 7;
    const daysToWheel =
        currentStreak > 0 && streakRemainder !== 0 ? 7 - streakRemainder : 7;
    const filledDays =
        currentStreak <= 0
            ? 0
            : canSpinWheel || streakRemainder === 0
              ? 7
              : streakRemainder;

    const wheelLockMessage =
        currentStreak > 0 && streakRemainder === 0
            ? 'Bu haftanın çeviri hakkını kullandın. Yeni hak için yarın tekrar gel!'
            : currentStreak <= 0
              ? 'Çarkı açmak için 7 günlük seriye ulaşmalısın. Bugün 500 XP kazanarak seriye başla!'
              : `Çarkı açmak için ${daysToWheel} gün daha seri yapmalısın. (${currentStreak} günlük seri)`;

    if (loading || !user) {
        return (
            <div className="flex h-[100dvh] items-center justify-center bg-[#f4f6fb]">
                <div className="flex flex-col items-center gap-4">
                    <div className="flex h-14 w-14 items-center justify-center rounded-2xl bg-gradient-to-br from-amber-400 to-orange-500 shadow-lg shadow-amber-500/25">
                        <Loader2 className="h-6 w-6 animate-spin text-white" />
                    </div>
                    <p className="text-xs font-bold uppercase tracking-[0.2em] text-slate-400">
                        Yükleniyor
                    </p>
                </div>
            </div>
        );
    }

    return (
        <div className="relative min-h-[100dvh] flex flex-col overflow-x-hidden bg-[#f4f6fb] text-slate-900 font-sans">
            {/* Arka plan ışıkları */}
            <div className="pointer-events-none fixed inset-0 z-0 overflow-hidden">
                <div className="absolute -top-40 left-1/4 h-[380px] w-[560px] rounded-full bg-amber-200/45 blur-[120px]" />
                <div className="absolute bottom-0 right-1/4 h-[340px] w-[460px] rounded-full bg-indigo-200/40 blur-[120px]" />
                <div className="absolute top-1/3 -left-24 h-[300px] w-[300px] rounded-full bg-rose-200/30 blur-[110px]" />
                <div
                    className="absolute inset-0 opacity-[0.3]"
                    style={{
                        backgroundImage:
                            'linear-gradient(to right, rgba(148,163,184,0.14) 1px, transparent 1px), linear-gradient(to bottom, rgba(148,163,184,0.14) 1px, transparent 1px)',
                        backgroundSize: '48px 48px',
                        maskImage:
                            'radial-gradient(ellipse 85% 60% at 50% 0%, black 15%, transparent 75%)',
                        WebkitMaskImage:
                            'radial-gradient(ellipse 85% 60% at 50% 0%, black 15%, transparent 75%)',
                    }}
                />
            </div>

            <div className="relative z-10 mx-auto flex w-full max-w-6xl flex-1 flex-col px-4 pb-28 pt-5 sm:px-6 md:pb-12">
                {/* ÜST BAR */}
                <div className="mb-5 flex flex-wrap items-center justify-between gap-3 sm:mb-7">
                    <Link
                        href="/student"
                        className="group inline-flex h-10 items-center gap-1.5 rounded-full border border-white/80 bg-white/85 px-3.5 text-xs font-extrabold text-slate-700 shadow-[0_14px_30px_-20px_rgba(15,23,42,0.45)] backdrop-blur-xl transition-all hover:-translate-y-0.5 hover:bg-white sm:px-4 sm:text-sm"
                    >
                        <ArrowLeft className="h-4 w-4 transition-transform group-hover:-translate-x-0.5" />
                        Panele Dön
                    </Link>

                    <div className="inline-flex items-center gap-1.5 rounded-full border border-amber-300/70 bg-gradient-to-r from-amber-100 via-yellow-50 to-orange-100 px-3.5 py-2 shadow-[0_14px_30px_-18px_rgba(245,158,11,0.65)]">
                        <Sparkles className="h-4 w-4 shrink-0 text-amber-600" />
                        <span className="text-[11px] font-black text-amber-900 sm:text-xs">
                            Büyük Ödül: 50.000 XP
                        </span>
                    </div>
                </div>

                {/* ANA ALAN */}
                <div className="grid flex-1 grid-cols-1 items-start gap-6 lg:grid-cols-12 lg:gap-8">
                    {/* SOL: BİLGİ */}
                    <div className="order-2 space-y-4 lg:order-1 lg:col-span-5">
                        <div>
                            <span className="inline-flex items-center gap-1.5 rounded-full border border-amber-200/80 bg-amber-50/90 px-3 py-1.5 text-[10px] font-black uppercase tracking-[0.14em] text-amber-800">
                                <Trophy className="h-3.5 w-3.5 text-amber-600" />
                                Haftalık Seri Bonusu
                            </span>
                            <h1 className="mt-3 font-headline text-3xl font-black leading-none tracking-tight sm:text-5xl">
                                <span className="bg-gradient-to-r from-amber-500 via-orange-500 to-rose-500 bg-clip-text text-transparent">
                                    ŞANS ÇARKI
                                </span>
                            </h1>
                            <p className="mt-2.5 max-w-md text-sm font-medium leading-relaxed text-slate-600 sm:text-base">
                                Çarkı çevir, şansını dene ve kazandığın binlerce XP ile
                                liderlik tablosunda üst basamaklara tırman!
                            </p>
                        </div>

                        {/* Durum kartı */}
                        <div
                            className={cn(
                                'rounded-3xl border p-4 shadow-[0_20px_45px_-32px_rgba(15,23,42,0.35)] backdrop-blur-xl',
                                canSpinWheel
                                    ? 'border-emerald-200/80 bg-gradient-to-br from-emerald-50 via-white to-teal-50'
                                    : 'border-amber-200/80 bg-gradient-to-br from-amber-50 via-white to-orange-50'
                            )}
                        >
                            {isCheckingEligibility ? (
                                <div className="flex items-center gap-3">
                                    <Loader2 className="h-5 w-5 animate-spin text-amber-600" />
                                    <p className="text-xs font-bold text-slate-600">
                                        Çeviri hakkın kontrol ediliyor...
                                    </p>
                                </div>
                            ) : canSpinWheel ? (
                                <div className="flex items-start gap-3">
                                    <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-2xl bg-gradient-to-br from-emerald-400 to-teal-500 text-white shadow-[0_10px_20px_-10px_rgba(16,185,129,0.9)]">
                                        <CheckCircle2 className="h-5 w-5" />
                                    </span>
                                    <div>
                                        <p className="text-sm font-black text-emerald-900">
                                            Çeviri hakkın hazır!
                                        </p>
                                        <p className="mt-0.5 text-xs font-medium text-emerald-700/80">
                                            Çarkı çevir ve ödülünü hemen hesabına ekle.
                                        </p>
                                    </div>
                                </div>
                            ) : (
                                <div className="flex items-start gap-3">
                                    <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-2xl bg-gradient-to-br from-amber-400 to-orange-500 text-white shadow-[0_10px_20px_-10px_rgba(245,158,11,0.9)]">
                                        <Lock className="h-5 w-5" />
                                    </span>
                                    <div>
                                        <p className="text-sm font-black text-amber-950">
                                            Çark şu an kilitli
                                        </p>
                                        <p className="mt-0.5 text-xs font-semibold leading-relaxed text-amber-800/80">
                                            {wheelLockMessage}
                                        </p>
                                    </div>
                                </div>
                            )}
                        </div>

                        {/* Haftalık seri ilerlemesi */}
                        <div className="rounded-2xl border border-white/80 bg-white/85 px-3.5 py-2.5 shadow-[0_18px_40px_-30px_rgba(15,23,42,0.35)] ring-1 ring-slate-900/[0.03] backdrop-blur-xl">
                            <div className="mb-2 flex items-center justify-between gap-2">
                                <span className="flex items-center gap-1.5 text-[11px] font-extrabold text-slate-700">
                                    <Flame className="h-3.5 w-3.5 fill-orange-400 text-orange-500" />
                                    Haftalık Seri
                                    <span className="font-medium text-slate-400">
                                        · 7 günde 1 hak
                                    </span>
                                </span>
                                <span className="rounded-full border border-orange-200/70 bg-orange-50 px-2 py-0.5 text-[10px] font-black text-orange-700 tabular-nums">
                                    {currentStreak} gün
                                </span>
                            </div>
                            <div className="grid grid-cols-7 gap-1">
                                {Array.from({ length: 7 }, (_, i) => {
                                    const done = i < filledDays;
                                    return (
                                        <div
                                            key={i}
                                            className={cn(
                                                'flex h-7 items-center justify-center rounded-lg border text-[9px] font-black tabular-nums transition-all',
                                                done
                                                    ? 'border-amber-300/70 bg-gradient-to-br from-amber-300 to-orange-400 text-amber-950 shadow-[0_6px_12px_-8px_rgba(245,158,11,0.9)]'
                                                    : 'border-slate-200/80 bg-slate-50 text-slate-400'
                                            )}
                                        >
                                            {done ? <Sparkles className="h-3 w-3" /> : i + 1}
                                        </div>
                                    );
                                })}
                            </div>
                        </div>

                        {/* Ödül listesi */}
                        <div className="rounded-3xl border border-white/80 bg-white/85 p-4 shadow-[0_20px_45px_-32px_rgba(15,23,42,0.35)] ring-1 ring-slate-900/[0.03] backdrop-blur-xl">
                            <div className="mb-3 flex items-center justify-between gap-2 border-b border-slate-100 pb-3">
                                <span className="text-[10px] font-extrabold uppercase tracking-[0.16em] text-slate-500">
                                    Çarktaki Ödüller
                                </span>
                                <span className="rounded-full bg-emerald-50 px-2.5 py-1 text-[10px] font-extrabold text-emerald-700">
                                    Garantili XP
                                </span>
                            </div>
                            <div className="grid grid-cols-2 gap-2">
                                {prizes.map((prize, index) => {
                                    const isTopPrize = index === prizes.length - 1;
                                    return (
                                        <div
                                            key={prize.value}
                                            className={cn(
                                                'flex items-center gap-2 rounded-2xl border px-3 py-2.5',
                                                isTopPrize && 'col-span-2'
                                            )}
                                            style={{
                                                backgroundColor: `${prize.color}12`,
                                                borderColor: `${prize.color}38`,
                                            }}
                                        >
                                            <span
                                                className="h-3 w-3 shrink-0 rounded-full shadow-sm"
                                                style={{ backgroundColor: prize.color }}
                                            />
                                            <span className="text-xs font-black text-slate-800 tabular-nums">
                                                {prize.label}
                                            </span>
                                            {isTopPrize && (
                                                <span className="ml-auto inline-flex items-center gap-1 rounded-full bg-amber-100 px-2 py-0.5 text-[10px] font-black text-amber-800">
                                                    <Star className="h-3 w-3 fill-amber-500 text-amber-500" />
                                                    Büyük Ödül
                                                </span>
                                            )}
                                        </div>
                                    );
                                })}
                            </div>
                        </div>
                    </div>

                    {/* SAĞ: ÇARK SAHNESİ */}
                    <div className="order-1 lg:order-2 lg:col-span-7">
                        <div className="relative overflow-hidden rounded-[34px] bg-gradient-to-br from-[#0b1535] via-[#111d48] to-[#070d20] p-4 text-white shadow-[0_34px_80px_-36px_rgba(15,23,42,0.75)] ring-1 ring-white/10 sm:p-6">
                            <div className="pointer-events-none absolute inset-0 overflow-hidden">
                                <div
                                    className={cn(
                                        'absolute left-1/2 top-1/2 h-[82%] w-[82%] -translate-x-1/2 -translate-y-1/2 rounded-full bg-amber-400/25 blur-[70px] transition-all duration-1000',
                                        isSpinning && 'scale-110 bg-amber-300/40'
                                    )}
                                />
                                <div className="absolute -right-16 -top-20 h-56 w-56 rounded-full bg-sky-400/20 blur-3xl" />
                                <div className="absolute -bottom-20 -left-16 h-56 w-56 rounded-full bg-violet-500/20 blur-3xl" />
                                <div
                                    className="absolute inset-0 opacity-[0.06]"
                                    style={{
                                        backgroundImage:
                                            'radial-gradient(circle at 2px 2px, white 1px, transparent 0)',
                                        backgroundSize: '28px 28px',
                                    }}
                                />
                                <div className="absolute inset-x-0 top-0 h-px bg-gradient-to-r from-transparent via-white/50 to-transparent" />
                            </div>

                            <div className="relative mb-2 flex items-center justify-between gap-3 px-1">
                                <span className="inline-flex items-center gap-1.5 rounded-full border border-emerald-300/20 bg-emerald-400/10 px-2.5 py-1 text-[10px] font-bold text-emerald-200">
                                    <span className="h-1.5 w-1.5 rounded-full bg-emerald-400 shadow-[0_0_8px_rgba(52,211,153,0.9)]" />
                                    Canlı Çekiliş
                                </span>
                                <span className="inline-flex items-center gap-1 rounded-full border border-white/10 bg-white/[0.06] px-2.5 py-1 text-[10px] font-bold text-amber-100/80 tabular-nums">
                                    <Flame className="h-3 w-3 text-orange-300" />
                                    {currentStreak} günlük seri
                                </span>
                            </div>

                            <div className="relative z-10 py-2 sm:py-4">
                                <WheelOfFortune
                                    segments={prizes}
                                    spinDuration={12}
                                    disabled={
                                        isCheckingEligibility || !canSpinWheel || isClaiming
                                    }
                                    onSpinStart={() => {
                                        setIsSpinning(true);
                                        setWinner(null);
                                    }}
                                    onSpinEnd={handleSpinEnd}
                                />
                            </div>

                            <div className="relative z-10 flex items-center justify-center gap-2 rounded-2xl border border-white/10 bg-white/[0.06] px-4 py-3 text-center backdrop-blur-md">
                                {isCheckingEligibility ? (
                                    <Loader2 className="h-4 w-4 shrink-0 animate-spin text-amber-300" />
                                ) : isSpinning ? (
                                    <Loader2 className="h-4 w-4 shrink-0 animate-spin text-amber-300" />
                                ) : canSpinWheel ? (
                                    <Sparkles className="h-4 w-4 shrink-0 text-amber-300" />
                                ) : (
                                    <Lock className="h-4 w-4 shrink-0 text-amber-300/70" />
                                )}
                                <p className="text-[11px] font-bold text-sky-100/80 sm:text-xs">
                                    {isCheckingEligibility
                                        ? 'Çeviri hakkın kontrol ediliyor...'
                                        : isSpinning
                                          ? 'Çark dönüyor, şansın belirleniyor...'
                                          : canSpinWheel
                                            ? 'Çarkın ortasındaki butona basarak şansını dene!'
                                            : 'Çark şu an kilitli. Seri hedefini tamamlayınca açılır.'}
                                </p>
                            </div>

                            {isClaiming && (
                                <div className="absolute inset-0 z-50 flex items-center justify-center rounded-[34px] bg-slate-950/55 backdrop-blur-sm">
                                    <div className="flex items-center gap-2.5 rounded-2xl border border-amber-300/25 bg-slate-950/80 px-4 py-3 text-xs font-extrabold text-amber-100 shadow-xl">
                                        <Loader2 className="h-4 w-4 animate-spin text-amber-300" />
                                        Ödülün hesabına ekleniyor...
                                    </div>
                                </div>
                            )}
                        </div>
                    </div>
                </div>
            </div>

            {/* KAZANMA MODALI */}
            {winner && (
                <div
                    className="fixed inset-0 z-[70] flex items-center justify-center overflow-y-auto p-4"
                    role="dialog"
                    aria-modal="true"
                    aria-label="Kazandığın ödül"
                >
                    <div className="absolute inset-0 bg-slate-950/60 backdrop-blur-md animate-in fade-in duration-300" />

                    <div className="relative my-8 w-full max-w-sm overflow-hidden rounded-[32px] border border-amber-200/70 bg-gradient-to-b from-white via-amber-50/60 to-white p-6 text-center shadow-[0_40px_90px_-30px_rgba(15,23,42,0.7)] animate-in zoom-in-95 slide-in-from-bottom-6 duration-300 sm:p-8">
                        <div className="pointer-events-none absolute -top-24 left-1/2 h-56 w-56 -translate-x-1/2 rounded-full bg-amber-300/40 blur-3xl" />
                        <div className="pointer-events-none absolute inset-x-0 top-0 h-px bg-gradient-to-r from-transparent via-amber-300 to-transparent" />

                        <div className="relative mx-auto mb-4 flex h-20 w-20 items-center justify-center rounded-[26px] bg-gradient-to-br from-amber-300 via-yellow-300 to-orange-500 shadow-[0_18px_36px_-14px_rgba(245,158,11,0.9)]">
                            <Trophy className="h-9 w-9 text-amber-950" />
                        </div>

                        <p className="relative flex items-center justify-center gap-1.5 text-[10px] font-black uppercase tracking-[0.22em] text-amber-600">
                            <Star className="h-3.5 w-3.5 fill-amber-500 text-amber-500" />
                            Tebrikler
                            <Star className="h-3.5 w-3.5 fill-amber-500 text-amber-500" />
                        </p>
                        <h2 className="relative mt-1 font-headline text-3xl font-black tracking-tight text-slate-900">
                            Harika Ödül!
                        </h2>
                        <p className="relative mt-1 text-sm font-medium text-slate-500">
                            Hesabına yatan ödül:
                        </p>

                        <div className="relative my-5 rounded-2xl border border-amber-200/80 bg-white/85 py-5 shadow-inner">
                            <span
                                className="font-headline text-4xl font-black tracking-tight tabular-nums sm:text-5xl"
                                style={{ color: winner.color }}
                            >
                                {winner.label}
                            </span>
                            <div className="mt-2 flex items-center justify-center gap-1.5 text-[11px] font-bold text-emerald-600">
                                <CheckCircle2 className="h-3.5 w-3.5" />
                                XP hesabına eklendi
                            </div>
                        </div>

                        <Button
                            onClick={() => router.push('/student')}
                            size="lg"
                            className="relative h-12 w-full rounded-2xl bg-gradient-to-r from-slate-900 to-slate-800 text-sm font-black text-white shadow-[0_16px_32px_-16px_rgba(15,23,42,0.8)] transition-all hover:brightness-110 active:translate-y-[1px]"
                        >
                            <Gift className="mr-2 h-4 w-4 text-amber-300" />
                            Ödülü Al ve Panele Dön
                        </Button>
                    </div>
                </div>
            )}
        </div>
    );
}
