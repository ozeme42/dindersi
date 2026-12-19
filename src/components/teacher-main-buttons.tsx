'use client';

import React, { type ReactNode } from 'react';
import Link from 'next/link';
import { ArrowRight, MonitorPlay, Workflow, Gamepad2 } from 'lucide-react';
import { cn } from '@/lib/utils';

const FeatureButton = ({
    href,
    title,
    description,
    icon,
    gradientClass,
    glowClass,
}: {
    href: string;
    title: string;
    description: string;
    icon: ReactNode;
    gradientClass: string;
    glowClass: string;
}) => {
    return (
        <Link
            href={href}
            className="block group h-full touch-manipulation rounded-[2rem] focus-visible:outline-none focus-visible:ring-4 focus-visible:ring-amber-300/70"
        >
            <div
                className={cn(
                    'h-full w-full rounded-[2rem] p-5 lg:p-6 flex flex-col items-center justify-center text-center transition-all duration-300 transform border-b-[6px] border-white/25 ring-1 ring-white/20 group-hover:-translate-y-1 group-hover:border-b-[3px] active:translate-y-[2px] active:scale-[0.99] relative overflow-hidden',
                    gradientClass,
                    glowClass
                )}
            >
                {/* Dekoratif renkli ışıklar */}
                <div className="pointer-events-none absolute -top-16 -right-12 h-48 w-48 rounded-full bg-white/20 blur-2xl transition-opacity duration-300 group-hover:opacity-80 opacity-50" />
                <div className="pointer-events-none absolute -bottom-20 -left-14 h-56 w-56 rounded-full bg-black/20 blur-2xl" />
                <div className="pointer-events-none absolute top-1/2 left-1/2 h-40 w-40 -translate-x-1/2 -translate-y-1/2 rounded-full bg-amber-200/20 blur-3xl opacity-0 group-hover:opacity-100 transition-opacity duration-500" />

                {/* İkon plakası */}
                <div className="relative z-10 mb-4 p-4 lg:p-5 rounded-[1.4rem] bg-white/15 border border-white/35 shadow-[inset_0_1px_0_rgba(255,255,255,0.45),0_14px_28px_-10px_rgba(0,0,0,0.4)] ring-1 ring-white/10 group-hover:scale-105 group-hover:bg-white/20 transition-all duration-300">
                    {React.cloneElement(icon as React.ReactElement<any>, {
                        className: 'h-11 w-11 lg:h-14 lg:w-14 text-white drop-shadow-md',
                    })}
                </div>

                <h3 className="font-headline font-black text-2xl lg:text-3xl xl:text-4xl mt-1 text-white drop-shadow-[0_2px_10px_rgba(0,0,0,0.25)] relative z-10 uppercase tracking-tight leading-tight">
                    {title}
                </h3>
                <p className="mt-2 lg:mt-3 text-white/90 text-sm lg:text-base xl:text-lg font-medium relative z-10 leading-snug max-w-md">
                    {description}
                </p>

                <div className="flex-grow" />

                <div className="mt-4 lg:mt-5 flex items-center text-sm lg:text-base xl:text-lg font-extrabold text-slate-900 relative z-10 bg-white/95 px-5 lg:px-6 py-2.5 rounded-full border border-white shadow-[0_10px_24px_-10px_rgba(0,0,0,0.45)] group-hover:bg-gradient-to-r group-hover:from-amber-200 group-hover:to-amber-300 group-hover:shadow-[0_12px_28px_-10px_rgba(251,191,36,0.6)] transition-all duration-300">
                    BAŞLA{' '}
                    <ArrowRight className="ml-2.5 h-5 w-5 group-hover:translate-x-1.5 transition-transform" />
                </div>
            </div>
        </Link>
    );
};

export function TeacherMainButtons() {
    const mainButtons = [
        {
            key: 'smartboard',
            href: '/teacher/smartboard',
            title: 'Akıllı Tahta',
            description: 'Sınıfınızla etkileşimli yarışmalar düzenleyin.',
            icon: <MonitorPlay />,
            gradientClass: 'bg-gradient-to-br from-indigo-600 via-violet-600 to-blue-600',
            glowClass: 'shadow-[0_24px_50px_-18px_rgba(79,70,229,0.65)] group-hover:shadow-[0_30px_60px_-18px_rgba(99,102,241,0.75)]',
        },
        {
            key: 'dersAkisi',
            href: '/teacher/ders-akisi',
            title: 'Ders Akışı',
            description: 'Derslerin ve konuların akışını görselleştirin ve yönetin.',
            icon: <Workflow />,
            gradientClass: 'bg-gradient-to-br from-emerald-500 via-teal-600 to-cyan-600',
            glowClass: 'shadow-[0_24px_50px_-18px_rgba(13,148,136,0.6)] group-hover:shadow-[0_30px_60px_-18px_rgba(20,184,166,0.7)]',
        },
        {
            key: 'oyunlar',
            href: '/teacher/activities',
            title: 'Etkinlikler',
            description: 'Tüm oyun ve etkinlikleri görüntüleyin.',
            icon: <Gamepad2 />,
            gradientClass: 'bg-gradient-to-br from-rose-500 via-pink-600 to-fuchsia-600',
            glowClass: 'shadow-[0_24px_50px_-18px_rgba(219,39,119,0.6)] group-hover:shadow-[0_30px_60px_-18px_rgba(236,72,153,0.72)]',
        },
    ];

    return (
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4 sm:gap-5 lg:gap-6">
            {mainButtons.map(({ key, ...buttonProps }) => (
                <div
                    key={key}
                    className="min-h-[300px] sm:aspect-[4/5] sm:min-h-[340px] lg:aspect-auto lg:min-h-[300px] xl:min-h-[320px]"
                >
                    <FeatureButton {...buttonProps} />
                </div>
            ))}
        </div>
    );
}
