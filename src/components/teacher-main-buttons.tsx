'use client';

import React from 'react';
import Link from 'next/link';
import { ArrowRight, MonitorPlay, Workflow, Gamepad2, BookCheck } from 'lucide-react';
import { cn } from '@/lib/utils';

type HeroCardItem = {
    key: string;
    href: string;
    title: string;
    description: string;
    badge: string;
    icon: React.ElementType;
    gradient: string;
    softBg: string;
    border: string;
};

const HERO_CARDS: HeroCardItem[] = [
    {
        key: 'smartboard',
        href: '/teacher/smartboard',
        title: 'Akıllı Tahta',
        description: 'Sınıfta bireysel, takım veya düello yarışmaları başlatın.',
        badge: 'Sınıf İçi',
        icon: MonitorPlay,
        gradient: 'from-indigo-500 to-blue-600',
        softBg: 'hover:border-indigo-300',
        border: 'border-b-indigo-200',
    },
    {
        key: 'activities',
        href: '/teacher/activities',
        title: 'Etkinlik Merkezi',
        description: 'Sınıf ve konuya göre tüm eğitsel oyunları anında açın.',
        badge: '25+ Oyun',
        icon: Gamepad2,
        gradient: 'from-rose-500 to-pink-600',
        softBg: 'hover:border-rose-300',
        border: 'border-b-rose-200',
    },
    {
        key: 'dersAkisi',
        href: '/teacher/ders-akisi',
        title: 'Ders Akışı',
        description: 'Konu anlatım adımlarını ve sunum akışlarını yönetin.',
        badge: 'Sunum & Akış',
        icon: Workflow,
        gradient: 'from-teal-500 to-emerald-600',
        softBg: 'hover:border-teal-300',
        border: 'border-b-teal-200',
    },
    {
        key: 'quranTracker',
        href: '/teacher/quran-tracker',
        title: "Kur'an & Elifba Takip",
        description: 'Öğrencilerin Elifba, cüz ve okuma ilerlemelerini izleyin.',
        badge: 'Canlı Takip',
        icon: BookCheck,
        gradient: 'from-amber-500 to-orange-500',
        softBg: 'hover:border-amber-300',
        border: 'border-b-amber-200',
    },
];

export function TeacherMainButtons() {
    return (
        <div className="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-4 gap-3.5 sm:gap-4">
            {HERO_CARDS.map((card) => {
                const Icon = card.icon;
                return (
                    <Link
                        key={card.key}
                        href={card.href}
                        className={cn(
                            'group bg-white rounded-3xl border-2 border-slate-200/90 border-b-[5px] p-5 flex flex-col justify-between gap-4 shadow-sm hover:-translate-y-0.5 active:translate-y-[1px] transition-all duration-150',
                            card.softBg
                        )}
                    >
                        <div className="space-y-3">
                            <div className="flex items-center justify-between gap-2">
                                <div
                                    className={cn(
                                        'w-12 h-12 rounded-2xl bg-gradient-to-br text-white flex items-center justify-center shadow-sm group-hover:scale-105 transition-transform',
                                        card.gradient
                                    )}
                                >
                                    <Icon className="h-6 w-6" />
                                </div>
                                <span className="px-2.5 py-1 rounded-xl text-[10px] font-black uppercase tracking-wider bg-slate-100 text-slate-600 border border-slate-200">
                                    {card.badge}
                                </span>
                            </div>

                            <div className="space-y-1">
                                <h3 className="font-headline font-black text-lg text-slate-900 group-hover:text-sky-700 transition-colors">
                                    {card.title}
                                </h3>
                                <p className="text-xs sm:text-sm font-medium text-slate-500 leading-relaxed">
                                    {card.description}
                                </p>
                            </div>
                        </div>

                        <div className="flex items-center justify-between pt-2 border-t border-slate-100 text-xs font-black text-sky-600">
                            <span>Başlat</span>
                            <span className="w-7 h-7 rounded-xl bg-sky-50 border border-sky-200 flex items-center justify-center group-hover:bg-sky-600 group-hover:text-white transition-colors">
                                <ArrowRight className="h-3.5 w-3.5" />
                            </span>
                        </div>
                    </Link>
                );
            })}
        </div>
    );
}
