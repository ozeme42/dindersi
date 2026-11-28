'use client';

import Link from 'next/link';
import React from 'react';
import { Button } from '@/components/ui/button';
import { User, Users, Swords, Settings, ArrowLeft, Trophy, Gamepad2 } from 'lucide-react';
import { cn } from '@/lib/utils';

// --- ÖZEL KART BİLEŞENİ ---
const CompetitionCard = ({
    href,
    title,
    description,
    icon,
    iconBg,
    borderHover,
    btnGradient
}: {
    href: string;
    title: string;
    description: string;
    icon: React.ReactNode;
    iconBg: string;
    borderHover: string;
    btnGradient: string;
}) => {
    return (
        <Link href={href} className="group relative w-full h-full">
            <div className={cn(
                "relative h-full flex flex-col items-center text-center p-5 sm:p-7 bg-white rounded-3xl border-2 border-slate-200/90 border-b-[5px] border-b-slate-300/80 transition-all duration-200 hover:-translate-y-1 active:translate-y-[1px] shadow-sm",
                borderHover
            )}>
                <div className={cn(
                    "h-16 w-16 sm:h-18 sm:w-18 rounded-2xl flex items-center justify-center mb-4 sm:mb-5 shadow-lg transition-transform duration-300 group-hover:scale-105 text-white",
                    iconBg
                )}>
                    {React.cloneElement(icon as React.ReactElement, { className: "h-8 w-8 sm:h-9 sm:w-9 text-white" })}
                </div>

                <h3 className="text-xl sm:text-2xl font-headline font-black text-slate-900 tracking-tight mb-2">
                    {title}
                </h3>

                <p className="text-slate-500 text-sm font-semibold leading-relaxed mb-6">
                    {description}
                </p>

                <div className={cn(
                    "mt-auto w-full py-3 rounded-2xl font-black text-sm uppercase tracking-wider text-white border-b-[4px] flex items-center justify-center gap-2 shadow-sm",
                    btnGradient
                )}>
                    Oyna <Gamepad2 className="h-4 w-4" />
                </div>
            </div>
        </Link>
    );
};

export default function CompetitionsPage() {
  return (
    <div className="min-h-[100dvh] bg-gradient-to-b from-[#eff6ff] via-[#f7faff] to-[#eef2ff] font-sans text-slate-900 px-3.5 sm:px-6 lg:px-8 pt-4 sm:pt-6 pb-28 md:pb-12 relative overflow-x-hidden flex flex-col">
      <div className="fixed inset-0 pointer-events-none z-0 overflow-hidden">
         <div className="absolute -top-36 left-1/4 w-[480px] h-[340px] bg-purple-200/40 rounded-full blur-[110px]" />
         <div className="absolute bottom-0 right-1/4 w-[420px] h-[340px] bg-sky-200/35 rounded-full blur-[110px]" />
      </div>

      <div className="max-w-6xl mx-auto w-full relative z-10 flex-grow flex flex-col space-y-6">
        {/* Mobil Geri */}
        <div className="flex items-center gap-3 md:hidden">
            <Button asChild variant="outline" size="icon" className="w-10 h-10 rounded-xl bg-white border-2 border-slate-200 border-b-[3px] border-b-slate-300 text-slate-600 shrink-0">
                <Link href="/student"><ArrowLeft className="w-5 h-5" /></Link>
            </Button>
            <div className="min-w-0">
                <p className="text-[11px] font-extrabold text-purple-600 uppercase tracking-widest">Çok Oyunculu</p>
                <h1 className="text-xl font-headline font-black text-slate-900 truncate">Yarışma Arenası</h1>
            </div>
        </div>

        {/* HERO BANNER */}
        <div className="relative rounded-3xl overflow-hidden border-2 border-purple-300/40 border-b-[5px] border-b-purple-900/60 bg-gradient-to-r from-purple-500 via-fuchsia-500 to-rose-500 p-4 sm:p-6 shadow-[0_14px_34px_-12px_rgba(168,85,247,0.4)] text-white">
            <div className="absolute inset-x-0 top-0 h-px bg-gradient-to-r from-transparent via-white/50 to-transparent" />
            <div className="flex flex-col lg:flex-row lg:items-center lg:justify-between gap-4 sm:gap-6">
                <div className="flex items-start sm:items-center gap-3.5 min-w-0">
                    <div className="w-12 h-12 sm:w-14 sm:h-14 rounded-2xl bg-white/20 backdrop-blur-sm border border-white/35 flex items-center justify-center shadow-inner shrink-0">
                        <Trophy className="w-6 h-6 sm:w-7 sm:h-7 text-white" />
                    </div>
                    <div className="min-w-0">
                        <h2 className="text-lg sm:text-2xl font-headline font-black text-white leading-tight">
                            Çok Oyunculu Arena
                        </h2>
                        <p className="text-purple-50/95 text-xs sm:text-sm mt-1 max-w-xl font-semibold">
                            Arkadaşlarınla bireysel yarış, takımını kur veya teke tek bilgi düellosuna meydan oku!
                        </p>
                    </div>
                </div>

                <div className="grid grid-cols-2 sm:flex sm:flex-nowrap items-stretch sm:items-center gap-2.5 sm:gap-3 shrink-0 w-full lg:w-auto">
                    <div className="bg-white/15 backdrop-blur-md border border-white/25 rounded-2xl p-3 flex items-center gap-2.5 min-w-0">
                        <Gamepad2 className="w-5 h-5 text-white shrink-0" />
                        <div className="min-w-0">
                            <span className="text-[10px] font-bold uppercase tracking-wider text-purple-100 block">3 Mod</span>
                            <span className="text-xs sm:text-sm font-black text-white leading-tight block">Bireysel / Takım</span>
                        </div>
                    </div>

                    <div className="bg-white/15 backdrop-blur-md border border-white/25 rounded-2xl p-3 flex items-center gap-2.5 min-w-0">
                        <Swords className="w-5 h-5 text-amber-200 shrink-0" />
                        <div className="min-w-0">
                            <span className="text-[10px] font-bold uppercase tracking-wider text-purple-100 block truncate">Canlı Düello</span>
                            <span className="text-xs sm:text-sm font-black text-white leading-tight block">1v1 Mücadele</span>
                        </div>
                    </div>
                </div>
            </div>
        </div>

        {/* Oyun Modları Grid */}
        <div className="grid grid-cols-1 md:grid-cols-3 gap-4 sm:gap-6 items-stretch">
            <CompetitionCard
                href="/student/yarismalar/bireysel"
                title="Bireysel Yarışma"
                description="Herkesin tek başına olduğu klasik mod. En hızlı ve doğru cevaplayan zirveye çıkar."
                icon={<User />}
                iconBg="bg-gradient-to-br from-sky-400 to-blue-600"
                borderHover="hover:border-sky-300"
                btnGradient="bg-gradient-to-r from-sky-500 to-blue-600 border-b-blue-800"
            />

            <CompetitionCard
                href="/student/yarismalar/takim"
                title="Takım Savaşı"
                description="Güçlerinizi birleştirin! Takımınızla birlikte strateji kurun ve rakip grupları yenin."
                icon={<Users />}
                iconBg="bg-gradient-to-br from-violet-400 to-purple-600"
                borderHover="hover:border-violet-300"
                btnGradient="bg-gradient-to-r from-violet-500 to-purple-600 border-b-purple-800"
            />

            <CompetitionCard
                href="/student/yarismalar/duello"
                title="Bilgi Düellosu"
                description="Teke tek kıyasıya mücadele. Rakibini seç ve bilgi gücünle onu alt et."
                icon={<Swords />}
                iconBg="bg-gradient-to-br from-rose-400 to-red-600"
                borderHover="hover:border-rose-300"
                btnGradient="bg-gradient-to-r from-rose-500 to-red-600 border-b-red-800"
            />
        </div>

        {/* Alt Ayarlar */}
        <div className="mt-auto flex justify-center pb-4">
            <Button asChild variant="outline" className="bg-white border-2 border-slate-200 border-b-[3px] border-b-slate-300 text-slate-700 hover:bg-slate-50 rounded-2xl px-5 h-11 font-extrabold">
                <Link href="/student/yarismalar/ayarlar" className="flex items-center gap-2">
                    <Settings className="h-4 w-4 text-slate-500" />
                    <span>Misafir Oyuncuları Yönet</span>
                </Link>
            </Button>
        </div>
      </div>
    </div>
  );
}
