'use client';

import React from 'react';
import Link from 'next/link';
import { usePathname } from 'next/navigation';
import {
    ArrowLeft,
    MonitorPlay,
    Gamepad2,
    Workflow,
    Users,
    BookCheck,
    ClipboardCheck,
    LayoutDashboard,
    BarChart3,
} from 'lucide-react';
import { cn } from '@/lib/utils';

const QUICK_NAV_ITEMS = [
    { href: '/teacher', label: 'Ana Panel', icon: LayoutDashboard, exact: true },
    { href: '/teacher/smartboard', label: 'Akıllı Tahta', icon: MonitorPlay },
    { href: '/teacher/activities', label: 'Etkinlikler', icon: Gamepad2 },
    { href: '/teacher/ders-akisi', label: 'Ders Akışı', icon: Workflow },
    { href: '/teacher/students', label: 'Öğrenciler', icon: Users },
    { href: '/teacher/quran-tracker', label: "Kur'an Takip", icon: BookCheck },
    { href: '/teacher/exams', label: 'Denemeler', icon: ClipboardCheck },
    { href: '/teacher/deneme-sonuclari', label: 'Deneme Sonuçları', icon: BarChart3 },
];

export type TeacherShellProps = {
    title: string;
    subtitle?: string;
    badge?: string;
    icon?: React.ReactNode;
    backHref?: string;
    backLabel?: string;
    rightActions?: React.ReactNode;
    showQuickNav?: boolean;
    maxWidthClass?: string;
    children: React.ReactNode;
};

/**
 * Öğretmen paneli sayfaları için birleşik açık pastel temalı yerleşim kabuğu.
 */
export function TeacherShell({
    title,
    subtitle,
    badge,
    icon,
    backHref = '/teacher',
    backLabel = 'Panele Dön',
    rightActions,
    showQuickNav = true,
    maxWidthClass = 'max-w-7xl',
    children,
}: TeacherShellProps) {
    const pathname = usePathname();

    return (
        <div className="min-h-[100dvh] bg-gradient-to-b from-[#eff6ff] via-[#f7faff] to-[#eef2ff] text-slate-900 font-sans relative overflow-x-clip">
            {/* Ferah Pastel Arka Plan Işıkları */}
            <div className="fixed inset-0 pointer-events-none z-0 overflow-hidden">
                <div className="absolute -top-36 left-1/3 w-[520px] h-[360px] bg-sky-200/45 rounded-full blur-[110px]" />
                <div className="absolute top-1/3 -right-28 w-[380px] h-[380px] bg-indigo-200/35 rounded-full blur-[110px]" />
                <div className="absolute bottom-0 -left-24 w-[360px] h-[320px] bg-emerald-200/30 rounded-full blur-[100px]" />
            </div>

            {/* Sticky Üst Çubuk */}
            <header className="sticky top-0 z-40 w-full bg-white/85 backdrop-blur-2xl border-b border-slate-200/80 shadow-[0_2px_12px_-4px_rgba(15,23,42,0.06)]">
                <div className={cn('w-full mx-auto px-3.5 sm:px-6 lg:px-8 py-2.5 flex flex-wrap items-center justify-between gap-2.5', maxWidthClass)}>
                    <div className="flex items-center gap-2.5 sm:gap-3 min-w-0">
                        <Link
                            href={backHref}
                            aria-label={backLabel}
                            title={backLabel}
                            className="w-9 h-9 sm:w-10 sm:h-10 rounded-xl bg-white hover:bg-slate-50 border-2 border-slate-200 border-b-[3px] border-b-slate-300 text-slate-600 hover:text-slate-900 flex items-center justify-center shrink-0 transition-all active:translate-y-[1px]"
                        >
                            <ArrowLeft className="h-4 w-4 sm:h-5 sm:w-5" />
                        </Link>
                        {icon && (
                            <div className="w-9 h-9 sm:w-10 sm:h-10 rounded-xl bg-gradient-to-br from-sky-500 to-indigo-600 flex items-center justify-center shadow-sm shadow-sky-500/20 shrink-0 text-white">
                                {icon}
                            </div>
                        )}
                        <div className="min-w-0">
                            <div className="flex items-center gap-2">
                                <h1 className="font-headline font-black text-sm sm:text-lg text-slate-900 truncate leading-tight">
                                    {title}
                                </h1>
                                {badge && (
                                    <span className="hidden sm:inline-flex items-center px-2 py-0.5 rounded-lg text-[10px] font-black bg-sky-50 text-sky-700 border border-sky-200 shrink-0">
                                        {badge}
                                    </span>
                                )}
                            </div>
                            {subtitle && (
                                <p className="text-[11px] font-semibold text-slate-500 truncate">
                                    {subtitle}
                                </p>
                            )}
                        </div>
                    </div>

                    {rightActions && (
                        <div className="flex flex-wrap items-center gap-2 w-full sm:w-auto min-w-0">
                            {rightActions}
                        </div>
                    )}
                </div>

                {showQuickNav && (
                    <div className="border-t border-slate-100/90 bg-white/60">
                        <nav
                            aria-label="Öğretmen hızlı menüsü"
                            className={cn('w-full mx-auto px-3.5 sm:px-6 lg:px-8 py-1.5 flex items-center gap-1.5 overflow-x-auto no-scrollbar', maxWidthClass)}
                        >
                            {QUICK_NAV_ITEMS.map((item) => {
                                const Icon = item.icon;
                                const isActive = item.exact
                                    ? pathname === item.href
                                    : pathname?.startsWith(item.href);
                                return (
                                    <Link
                                        key={item.href}
                                        href={item.href}
                                        className={cn(
                                            'inline-flex items-center gap-1.5 px-2.5 py-1 rounded-xl text-xs font-extrabold whitespace-nowrap transition-all border shrink-0',
                                            isActive
                                                ? 'bg-sky-600 text-white border-sky-600 shadow-sm'
                                                : 'bg-white/90 text-slate-600 border-slate-200/80 hover:bg-slate-50 hover:text-slate-900'
                                        )}
                                    >
                                        <Icon className="w-3.5 h-3.5 shrink-0" />
                                        <span>{item.label}</span>
                                    </Link>
                                );
                            })}
                        </nav>
                    </div>
                )}
            </header>

            <main className={cn('w-full mx-auto px-3.5 sm:px-6 lg:px-8 py-5 sm:py-6 relative z-10', maxWidthClass)}>
                {children}
            </main>
        </div>
    );
}
