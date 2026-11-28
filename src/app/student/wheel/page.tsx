'use client';

import { useState, useEffect } from 'react';
import { useRouter } from 'next/navigation';
import { useAuth } from '@/context/auth-context';
import { Button } from '@/components/ui/button';
import { Loader2, Trophy, ArrowLeft, Star, Sparkles } from 'lucide-react';
import Link from 'next/link';
import { cn } from '@/lib/utils';
import { WheelOfFortune } from '@/components/wheel-of-fortune';
import { claimWheelPrize } from './actions';
import { useToast } from '@/hooks/use-toast';
import confetti from 'canvas-confetti';
import { playSound } from '@/lib/audio-service';

const prizes = [
  { value: 1000,  label: '1.000 XP',  color: '#3b82f6' },
  { value: 5000,  label: '5.000 XP',  color: '#a855f7' },
  { value: 10000, label: '10.000 XP', color: '#ef4444' },
  { value: 20000, label: '20.000 XP', color: '#eab308' },
  { value: 30000, label: '30.000 XP', color: '#22c55e' },
  { value: 40000, label: '40.000 XP', color: '#ec4899' },
  { value: 50000, label: '50.000 XP', color: '#f97316' },
];

export default function WheelPage() {
    const { user, loading } = useAuth();
    const router = useRouter();
    const { toast } = useToast();

    const [isSpinning, setIsSpinning] = useState(false);
    const [winner, setWinner] = useState<{ value: number; label: string, color: string } | null>(null);
    const [isClaiming, setIsClaiming] = useState(false);

    useEffect(() => {
        if (!loading && !user) router.replace('/login');
    }, [user, loading, router]);

    const triggerConfetti = (isBigWin: boolean) => {
        const duration = isBigWin ? 5000 : 3000;
        const animationEnd = Date.now() + duration;
        const defaults = { startVelocity: 30, spread: 360, ticks: 60, zIndex: 50 };
        const random = (min: number, max: number) => Math.random() * (max - min) + min;

        const interval: any = setInterval(function() {
            const timeLeft = animationEnd - Date.now();
            if (timeLeft <= 0) return clearInterval(interval);

            const particleCount = 50 * (timeLeft / duration);
            confetti({ ...defaults, particleCount, origin: { x: random(0.1, 0.3), y: Math.random() - 0.2 } });
            confetti({ ...defaults, particleCount, origin: { x: random(0.7, 0.9), y: Math.random() - 0.2 } });
        }, 250);
    };

    const handleSpinEnd = async (selectedPrize: any) => {
        setWinner(selectedPrize);

        const isBigWin = selectedPrize.value >= 10000;
        playSound(isBigWin ? 'win' : 'level-up');
        triggerConfetti(isBigWin);

        setIsClaiming(true);
        if (user) {
            try {
                const result = await claimWheelPrize(user.uid, selectedPrize.value);
                if (!result.success) {
                    toast({
                        title: 'Bir sorun oluştu',
                        description: result.error || 'Ödül kaydedilemedi. Lütfen sayfayı yenile.',
                        variant: 'destructive',
                    });
                }
            } catch (error) {
                console.error(error);
                toast({
                    title: 'Hata',
                    description: 'Bağlantı hatası oluştu.',
                    variant: 'destructive',
                });
            }
        }
        setIsClaiming(false);
    };

    if (loading || !user) {
        return <div className="flex h-[100dvh] items-center justify-center bg-[#f2f7ff]"><Loader2 className="h-12 w-12 animate-spin text-amber-500" /></div>;
    }

    return (
        <div className="min-h-[100dvh] bg-gradient-to-b from-[#fffbeb] via-[#f7faff] to-[#eef2ff] text-slate-900 p-3.5 sm:p-6 md:p-8 pb-28 md:pb-12 overflow-x-hidden relative font-sans flex flex-col justify-center">
            <div className="fixed inset-0 pointer-events-none z-0 overflow-hidden">
                <div className="absolute -top-36 left-1/4 w-[480px] h-[340px] bg-amber-200/45 rounded-full blur-[110px]" />
                <div className="absolute bottom-0 right-1/4 w-[400px] h-[320px] bg-sky-200/35 rounded-full blur-[100px]" />
            </div>

            {/* Top Navigation Bar */}
            <div className="w-full max-w-6xl mx-auto flex flex-wrap items-center justify-between gap-2 relative z-20 mb-5 sm:mb-8">
                <Button asChild variant="outline" className="bg-white border-2 border-slate-200 border-b-[3px] border-b-slate-300 text-slate-700 hover:bg-slate-50 rounded-xl px-3 sm:px-4 h-10 text-xs sm:text-sm font-extrabold group shrink-0">
                    <Link href="/student" className="flex items-center gap-1.5">
                        <ArrowLeft className="h-4 w-4 group-hover:-translate-x-0.5 transition-transform"/>
                        <span>Panele Dön</span>
                    </Link>
                </Button>

                <div className="flex items-center gap-1.5 sm:gap-2 bg-amber-100 border-2 border-amber-300 px-3 sm:px-3.5 py-1.5 rounded-2xl shadow-sm shrink-0">
                    <Sparkles className="w-4 h-4 text-amber-600 shrink-0" />
                    <span className="text-[11px] sm:text-xs font-black text-amber-900">Büyük Ödül: 50.000 XP</span>
                </div>
            </div>

            {/* Main Stage Grid */}
            <div className="w-full max-w-6xl mx-auto relative z-10 grid grid-cols-1 lg:grid-cols-12 gap-6 sm:gap-8 lg:gap-12 items-center">
                <div className="lg:col-span-5 flex flex-col items-center lg:items-start text-center lg:text-left space-y-4 sm:space-y-5">
                    <div className="inline-flex items-center py-1.5 px-3.5 bg-amber-100 rounded-full border-2 border-amber-200">
                        <Trophy className="h-4 w-4 text-amber-600 mr-2 shrink-0" />
                        <span className="text-amber-900 text-[11px] sm:text-xs font-extrabold uppercase tracking-wider">Haftalık Seri Bonus Çarkı</span>
                    </div>

                    <h1 className="text-3xl sm:text-5xl font-headline font-black text-transparent bg-clip-text bg-gradient-to-r from-amber-500 via-orange-500 to-rose-500 leading-none">
                        ŞANS ÇARKI
                    </h1>

                    <p className="text-slate-600 text-sm sm:text-base leading-relaxed max-w-md font-semibold">
                        Çarkı çevir, şansını dene ve kazanacağın binlerce XP ile liderlik tablosunda üst basamaklara tırman!
                    </p>

                    <div className="w-full bg-white border-2 border-slate-200/90 border-b-[5px] border-b-slate-300/80 rounded-3xl p-4 sm:p-5 shadow-sm space-y-3">
                        <div className="flex items-center justify-between pb-2 border-b border-slate-100">
                            <span className="text-xs font-extrabold uppercase tracking-wider text-slate-500">Çarktaki Ödüller</span>
                            <span className="text-xs font-extrabold text-emerald-600">Garantili XP</span>
                        </div>
                        <div className="grid grid-cols-2 gap-2">
                            {prizes.map((p, idx) => (
                                <div key={idx} className="flex items-center gap-2 p-2.5 rounded-xl bg-slate-50 border border-slate-200/80">
                                    <div className="w-3 h-3 rounded-full shrink-0 shadow-sm" style={{ backgroundColor: p.color }} />
                                    <span className="text-xs font-black text-slate-800">{p.label}</span>
                                </div>
                            ))}
                        </div>
                    </div>
                </div>

                <div className="lg:col-span-7 flex flex-col items-center justify-center relative">
                    <div className="relative group w-full max-w-[460px] sm:max-w-[500px] aspect-square flex items-center justify-center">
                        <div className={cn(
                            "absolute top-1/2 left-1/2 -translate-x-1/2 -translate-y-1/2 w-[105%] h-[105%] bg-amber-300/25 rounded-full blur-[60px] transition-all duration-1000 pointer-events-none",
                            isSpinning && "scale-110 bg-amber-400/35"
                        )} />

                        <div className="relative w-full h-full drop-shadow-xl">
                             <WheelOfFortune
                                segments={prizes}
                                spinDuration={12}
                                onSpinStart={() => {
                                    setIsSpinning(true);
                                    setWinner(null);
                                }}
                                onSpinEnd={handleSpinEnd}
                              />
                        </div>
                    </div>

                    <p className="text-xs text-slate-600 font-extrabold mt-4 flex items-center gap-1.5">
                        <Sparkles className="w-4 h-4 text-amber-500" />
                        Çarkın ortasındaki butona basarak şansını dene!
                    </p>
                </div>
            </div>

            {/* KAZANMA POP-UP EKRANI */}
            {winner && (
                 <div className="fixed inset-0 z-50 flex items-center justify-center p-4 overflow-y-auto">
                    <div className="absolute inset-0 bg-slate-900/45 backdrop-blur-md animate-in fade-in duration-300" />

                    <div className="relative bg-white border-2 border-amber-300 border-b-[6px] border-b-amber-400 rounded-3xl p-6 sm:p-10 mt-10 text-center max-w-sm w-full shadow-2xl animate-in zoom-in-95 slide-in-from-bottom-6 duration-300 overflow-visible">
                        <div className="absolute -top-10 sm:-top-12 left-1/2 -translate-x-1/2 z-10">
                            <Star className="h-20 w-20 sm:h-24 sm:w-24 text-amber-400 fill-amber-400 animate-[spin_4s_linear_infinite] drop-shadow-md" />
                        </div>

                        <h2 className="relative text-3xl sm:text-4xl font-headline font-black text-slate-900 mt-6 sm:mt-8 mb-1 tracking-tight">TEBRİKLER!</h2>
                        <p className="relative text-slate-500 text-sm mb-5 font-semibold">Hesabına yatan ödül:</p>

                        <div className="py-5 sm:py-6 bg-amber-50 rounded-2xl border-2 border-amber-200 mb-6 relative">
                            <span
                                className="relative text-4xl sm:text-5xl font-black tracking-tight"
                                style={{ color: winner.color }}
                            >
                                {winner.label}
                            </span>
                        </div>

                        <Button
                            onClick={() => router.push('/student')}
                            size="lg"
                            disabled={isClaiming}
                            className="relative w-full h-12 sm:h-14 bg-gradient-to-r from-emerald-500 to-teal-600 border-b-[4px] border-b-teal-800 hover:brightness-105 text-white font-black text-base rounded-2xl shadow-md transition-all active:translate-y-[1px]"
                        >
                            {isClaiming ? (
                                <>
                                    <Loader2 className="mr-2 h-5 w-5 animate-spin" />
                                    Kaydediliyor...
                                </>
                            ) : (
                                <>
                                    <Sparkles className="mr-2 h-5 w-5 fill-white" />
                                    Ödülü Al ve Çık
                                </>
                            )}
                        </Button>
                    </div>
                </div>
            )}
        </div>
    );
}
