'use client';

import React, { useState, useEffect } from 'react';
import Link from 'next/link';
import Image from 'next/image';
import { usePathname, useRouter } from 'next/navigation';
import {
    Home,
    Map,
    Compass,
    Trophy,
    ShoppingCart,
    User,
    LogOut,
    FileCog,
    BookOpen,
    Sparkles,
    Zap,
    BarChart3,
    Gamepad2,
} from 'lucide-react';
import { useAuth } from '@/context/auth-context';
import { UserAvatar } from '@/components/user-avatar';
import { cn } from '@/lib/utils';

type NavItem = {
    href: string;
    icon: React.ElementType;
    label: string;
    badge?: number;
    accentBg?: string;
    accentText?: string;
};

export function StudentSidebar() {
    const pathname = usePathname();
    const router = useRouter();
    const { user, logout } = useAuth();
    const [pendingExams, setPendingExams] = useState(0);

    const isLightTheme = true;

    // Sınav bildirim rozetini önbellekten çek (ekstra Firestore okuması yapmaz)
    useEffect(() => {
        if (!user?.uid) return;
        try {
            const cached = sessionStorage.getItem(`student_dashboard_stats_${user.uid}`);
            if (cached) {
                const parsed = JSON.parse(cached);
                if (parsed.examStats?.pending) {
                    setPendingExams(parsed.examStats.pending);
                }
            }
        } catch (e) {}
    }, [user?.uid]);

    const handleLogout = async () => {
        try {
            if (logout) {
                await logout();
            } else {
                const { getAuth, signOut } = await import('firebase/auth');
                await signOut(getAuth());
            }
            router.push('/login');
        } catch (e) {
            console.error('Logout error:', e);
        }
    };

    const learningTabs: NavItem[] = [
        {
            href: '/student',
            icon: Home,
            label: 'Ana Sayfa',
            accentBg: 'bg-sky-500 text-white shadow-sm shadow-sky-500/30',
            accentText: 'bg-sky-100 text-sky-600',
        },
        {
            href: '/student/soru-bankasi',
            icon: Map,
            label: 'Macera Haritası',
            accentBg: 'bg-blue-500 text-white shadow-sm shadow-blue-500/30',
            accentText: 'bg-blue-50 text-blue-600',
        },
        {
            href: '/student/gorevler',
            icon: Compass,
            label: 'Görev Yolculuğu',
            accentBg: 'bg-violet-500 text-white shadow-sm shadow-violet-500/30',
            accentText: 'bg-violet-50 text-violet-600',
        },
        {
            href: '/elifba/macera',
            icon: Sparkles,
            label: 'Elifba Macerası',
            accentBg: 'bg-emerald-500 text-white shadow-sm shadow-emerald-500/30',
            accentText: 'bg-emerald-50 text-emerald-600',
        },
        {
            href: '/student/ders-notlari',
            icon: BookOpen,
            label: 'Ders Notları',
            accentBg: 'bg-indigo-500 text-white shadow-sm shadow-indigo-500/30',
            accentText: 'bg-indigo-50 text-indigo-600',
        },
        {
            href: '/student/gelisim',
            icon: BarChart3,
            label: 'Başarı Tablom',
            accentBg: 'bg-teal-500 text-white shadow-sm shadow-teal-500/30',
            accentText: 'bg-teal-50 text-teal-600',
        },
    ];

    const arenaTabs: NavItem[] = [
        {
            href: '/student/deneme',
            icon: FileCog,
            label: 'Denemeler',
            badge: pendingExams,
            accentBg: 'bg-purple-500 text-white shadow-sm shadow-purple-500/30',
            accentText: 'bg-purple-50 text-purple-600',
        },
        {
            href: '/oyunlar',
            icon: Gamepad2,
            label: 'Etkinlikler',
            accentBg: 'bg-cyan-500 text-white shadow-sm shadow-cyan-500/30',
            accentText: 'bg-cyan-50 text-cyan-600',
        },
        {
            href: '/leaderboard',
            icon: Trophy,
            label: 'Liderlik',
            accentBg: 'bg-amber-500 text-white shadow-sm shadow-amber-500/30',
            accentText: 'bg-amber-50 text-amber-600',
        },
        {
            href: '/student/shop',
            icon: ShoppingCart,
            label: 'Mağaza',
            accentBg: 'bg-teal-500 text-white shadow-sm shadow-teal-500/30',
            accentText: 'bg-teal-50 text-teal-600',
        },
        {
            href: '/student/profile',
            icon: User,
            label: 'Profilim',
            accentBg: 'bg-rose-500 text-white shadow-sm shadow-rose-500/30',
            accentText: 'bg-rose-50 text-rose-600',
        },
    ];

    const renderNavSection = (title: string, items: NavItem[]) => (
        <div>
            <div
                className={cn(
                    'text-[10px] font-extrabold uppercase tracking-[0.16em] mb-2 px-3',
                    isLightTheme ? 'text-slate-400' : 'text-slate-500'
                )}
            >
                {title}
            </div>
            <nav className="flex flex-col gap-1">
                {items.map((tab) => {
                    const isActive =
                        tab.href === '/student'
                            ? pathname === '/student'
                            : pathname.startsWith(tab.href);
                    const Icon = tab.icon;

                    return (
                        <Link
                            key={tab.href}
                            href={tab.href}
                            className={cn(
                                'relative flex items-center justify-between gap-3 px-3 py-2.5 rounded-2xl transition-all duration-200 font-bold text-sm group',
                                isLightTheme
                                    ? isActive
                                        ? 'bg-sky-50 text-sky-900 border-2 border-sky-200/90 shadow-sm'
                                        : 'text-slate-600 hover:bg-slate-100/80 hover:text-slate-900 border-2 border-transparent'
                                    : isActive
                                      ? 'bg-white/[0.08] text-white border border-white/[0.09] shadow-[inset_0_1px_0_rgba(255,255,255,0.06)]'
                                      : 'text-slate-400 hover:bg-white/[0.04] hover:text-slate-100 border border-transparent'
                            )}
                        >
                            {!isLightTheme && isActive && (
                                <span className="absolute left-0 top-2.5 bottom-2.5 w-[3px] rounded-r-full bg-emerald-400" />
                            )}
                            <div className="flex items-center gap-3 min-w-0">
                                <div
                                    className={cn(
                                        'w-8 h-8 rounded-xl flex items-center justify-center shrink-0 transition-transform duration-200 group-hover:scale-105',
                                        isLightTheme
                                            ? isActive
                                                ? tab.accentBg
                                                : tab.accentText
                                            : isActive
                                              ? 'bg-emerald-500/15 text-emerald-400'
                                              : 'bg-white/[0.03] text-slate-400 group-hover:text-white group-hover:bg-white/[0.06]'
                                    )}
                                >
                                    <Icon className="w-4 h-4" />
                                </div>
                                <span className="truncate">{tab.label}</span>
                            </div>
                            {tab.badge && tab.badge > 0 ? (
                                <span className="bg-rose-500 text-white text-[10px] font-extrabold min-w-[20px] h-5 px-1.5 rounded-full flex items-center justify-center tabular-nums shadow-sm">
                                    {tab.badge}
                                </span>
                            ) : null}
                        </Link>
                    );
                })}
            </nav>
        </div>
    );

    const score = user?.score || 0;
    const level = Math.floor(score / 1000) + 1;

    return (
        <aside
            className={cn(
                'hidden md:flex flex-col fixed top-0 left-0 w-72 h-screen backdrop-blur-2xl z-50 px-4 py-5 overflow-y-auto no-scrollbar transition-colors duration-200',
                isLightTheme
                    ? 'bg-white/95 border-r border-slate-200/80 shadow-[4px_0_24px_-12px_rgba(15,23,42,0.06)]'
                    : 'bg-[#0a0d18]/95 border-r border-white/[0.07]'
            )}
        >
            {/* Marka Başlığı */}
            <Link href="/student" className="flex items-center gap-3 px-2 mb-6 group">
                <div
                    className={cn(
                        'relative w-10 h-10 rounded-xl overflow-hidden bg-white shrink-0 shadow-sm group-hover:scale-105 transition-transform duration-300',
                        isLightTheme ? 'border-2 border-emerald-200' : 'border border-white/15'
                    )}
                >
                    <Image
                        src="/logo.png"
                        alt="Din Dersi Atölyesi Logo"
                        fill
                        priority
                        className="object-cover"
                    />
                </div>
                <div className="min-w-0">
                    <h1
                        className={cn(
                            'text-base font-black tracking-tight leading-tight',
                            isLightTheme ? 'text-slate-900' : 'text-white'
                        )}
                    >
                        Din Dersi{' '}
                        <span className={isLightTheme ? 'text-emerald-600' : 'text-emerald-400'}>
                            Atölyesi
                        </span>
                    </h1>
                    <p
                        className={cn(
                            'text-[11px] font-semibold mt-0.5',
                            isLightTheme ? 'text-slate-400' : 'text-slate-500'
                        )}
                    >
                        Öğrenci Akademisi
                    </p>
                </div>
            </Link>

            {/* Navigasyon Bölümleri */}
            <div className="flex-1 space-y-5">
                {renderNavSection('Öğrenme Yolu', learningTabs)}
                {renderNavSection('Sınav & Ödül', arenaTabs)}
            </div>

            {/* Alt Kullanıcı Mini Kartı */}
            <div
                className={cn(
                    'mt-5 pt-4 border-t',
                    isLightTheme ? 'border-slate-200/80' : 'border-white/[0.07]'
                )}
            >
                <div
                    className={cn(
                        'flex items-center justify-between gap-2 p-2.5 rounded-2xl border',
                        isLightTheme
                            ? 'bg-slate-50/90 border-slate-200/90'
                            : 'bg-white/[0.03] border-white/[0.07]'
                    )}
                >
                    <Link
                        href="/student/profile"
                        className="flex items-center gap-2.5 min-w-0 flex-1 group"
                    >
                        <UserAvatar
                            user={user}
                            className={cn(
                                'w-9 h-9 border shrink-0',
                                isLightTheme ? 'border-slate-200' : 'border-white/15'
                            )}
                        />
                        <div className="min-w-0">
                            <p
                                className={cn(
                                    'text-xs font-extrabold truncate transition-colors',
                                    isLightTheme
                                        ? 'text-slate-900 group-hover:text-sky-600'
                                        : 'text-white group-hover:text-emerald-300'
                                )}
                            >
                                {user?.displayName || 'Öğrenci'}
                            </p>
                            <p
                                className={cn(
                                    'text-[11px] font-bold flex items-center gap-1 tabular-nums',
                                    isLightTheme ? 'text-slate-500' : 'text-slate-400'
                                )}
                            >
                                <span>Sv.{level}</span>
                                <span className={isLightTheme ? 'text-slate-300' : 'text-slate-600'}>
                                    •
                                </span>
                                <span
                                    className={cn(
                                        'inline-flex items-center gap-0.5',
                                        isLightTheme ? 'text-amber-600' : 'text-amber-300/90'
                                    )}
                                >
                                    <Zap className="w-3 h-3 fill-amber-400 text-amber-500" />
                                    {score.toLocaleString()}
                                </span>
                            </p>
                        </div>
                    </Link>
                    <button
                        type="button"
                        onClick={handleLogout}
                        title="Çıkış Yap"
                        aria-label="Çıkış Yap"
                        className={cn(
                            'w-8 h-8 rounded-xl flex items-center justify-center transition-colors shrink-0',
                            isLightTheme
                                ? 'text-slate-400 hover:text-rose-600 hover:bg-rose-50'
                                : 'text-slate-400 hover:text-rose-400 hover:bg-rose-500/10'
                        )}
                    >
                        <LogOut className="w-4 h-4" />
                    </button>
                </div>
            </div>
        </aside>
    );
}
