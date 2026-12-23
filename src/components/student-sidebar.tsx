'use client';

import React, { useState, useEffect } from 'react';
import Link from 'next/link';
import Image from 'next/image';
import { usePathname, useRouter } from 'next/navigation';
import {
    Home,
    Map,
    MapPin,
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
    Layers,
} from 'lucide-react';
import { useAuth } from '@/context/auth-context';
import { UserAvatar } from '@/components/user-avatar';
import { cn } from '@/lib/utils';

type NavItem = {
    href: string;
    icon: React.ElementType;
    label: string;
    badge?: number;
};

export function StudentSidebar() {
    const pathname = usePathname();
    const router = useRouter();
    const { user, logout } = useAuth();
    const [pendingExams, setPendingExams] = useState(0);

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
        { href: '/student', icon: Home, label: 'Ana Sayfa' },
        { href: '/student/soru-bankasi', icon: Map, label: 'Macera Haritası' },
        { href: '/student/harita', icon: MapPin, label: 'Ünite Haritası' },
        { href: '/student/gorevler', icon: Compass, label: 'Görev Yolculuğu' },
        { href: '/student/ustalik', icon: Layers, label: 'Ustalık Merdiveni' },
        { href: '/elifba/macera', icon: Sparkles, label: 'Elifba Macerası' },
        { href: '/student/ders-notlari', icon: BookOpen, label: 'Ders Notları' },
        { href: '/student/gelisim', icon: BarChart3, label: 'Başarı Tablom' },
    ];

    const arenaTabs: NavItem[] = [
        { href: '/student/deneme', icon: FileCog, label: 'Denemeler', badge: pendingExams },
        { href: '/oyunlar', icon: Gamepad2, label: 'Etkinlikler' },
        { href: '/leaderboard', icon: Trophy, label: 'Liderlik' },
        { href: '/student/shop', icon: ShoppingCart, label: 'Mağaza' },
        { href: '/student/profile', icon: User, label: 'Profilim' },
    ];

    const renderNavSection = (title: string, items: NavItem[]) => (
        <div>
            <div className="mb-2 px-3 text-[10px] font-extrabold uppercase tracking-[0.16em] text-slate-400">
                {title}
            </div>
            <nav className="flex flex-col gap-0.5">
                {items.map((tab) => {
                    const isActive =
                        tab.href === '/student'
                            ? pathname === '/student'
                            : pathname.startsWith(tab.href) &&
                              !items.some(
                                  (other) =>
                                      other.href !== tab.href &&
                                      other.href.startsWith(`${tab.href}/`) &&
                                      pathname.startsWith(other.href)
                              );
                    const Icon = tab.icon;

                    return (
                        <Link
                            key={tab.href}
                            href={tab.href}
                            className={cn(
                                'flex items-center justify-between gap-3 rounded-xl px-3 py-2.5 text-sm font-bold transition-colors',
                                isActive
                                    ? 'bg-indigo-600 text-white shadow-sm shadow-indigo-500/20'
                                    : 'text-slate-600 hover:bg-slate-100 hover:text-slate-900'
                            )}
                        >
                            <span className="flex min-w-0 items-center gap-3">
                                <Icon
                                    className={cn(
                                        'h-[18px] w-[18px] shrink-0',
                                        isActive ? 'text-white' : 'text-slate-400'
                                    )}
                                />
                                <span className="truncate">{tab.label}</span>
                            </span>
                            {tab.badge && tab.badge > 0 ? (
                                <span className="flex h-5 min-w-[20px] items-center justify-center rounded-full bg-rose-500 px-1.5 text-[10px] font-extrabold text-white tabular-nums">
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
        <aside className="hidden md:flex flex-col fixed top-0 left-0 w-72 h-screen bg-white border-r border-slate-200/70 z-50 px-4 py-5 overflow-y-auto no-scrollbar">
            {/* Marka Başlığı */}
            <Link href="/student" className="flex items-center gap-3 px-1.5 mb-7 group">
                <div className="relative w-10 h-10 rounded-xl overflow-hidden bg-white shrink-0 ring-1 ring-slate-900/5 group-hover:scale-105 transition-transform duration-300">
                    <Image
                        src="/logo.png"
                        alt="Din Dersi Atölyesi Logo"
                        fill
                        priority
                        className="object-cover"
                    />
                </div>
                <div className="min-w-0">
                    <h1 className="font-headline text-[16px] font-black tracking-tight leading-tight text-slate-900">
                        Din Dersi{' '}
                        <span className="text-emerald-600">Atölyesi</span>
                    </h1>
                    <p className="text-[10px] font-bold uppercase tracking-[0.14em] text-slate-400 mt-0.5">
                        Öğrenci Akademisi
                    </p>
                </div>
            </Link>

            {/* Navigasyon Bölümleri */}
            <div className="flex-1 space-y-6">
                {renderNavSection('Öğrenme Yolu', learningTabs)}
                {renderNavSection('Sınav & Ödül', arenaTabs)}
            </div>

            {/* Alt Kullanıcı Kartı */}
            <div className="mt-5 pt-4 border-t border-slate-200/70">
                <div className="flex items-center justify-between gap-2 rounded-2xl border border-slate-200/70 bg-slate-50 p-2.5">
                    <Link
                        href="/student/profile"
                        className="flex min-w-0 flex-1 items-center gap-2.5 group"
                    >
                        <UserAvatar
                            user={user}
                            className="h-9 w-9 shrink-0 border border-slate-200"
                        />
                        <div className="min-w-0">
                            <p className="truncate text-xs font-extrabold text-slate-900 transition-colors group-hover:text-indigo-600">
                                {user?.displayName || 'Öğrenci'}
                            </p>
                            <p className="mt-0.5 flex items-center gap-1 text-[11px] font-bold tabular-nums text-slate-500">
                                <span>Sv.{level}</span>
                                <span className="text-slate-300">•</span>
                                <span className="inline-flex items-center gap-0.5 text-amber-600">
                                    <Zap className="h-3 w-3 fill-amber-400 text-amber-500" />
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
                        className="flex h-8 w-8 shrink-0 items-center justify-center rounded-xl text-slate-400 transition-colors hover:bg-rose-50 hover:text-rose-600"
                    >
                        <LogOut className="h-4 w-4" />
                    </button>
                </div>
            </div>
        </aside>
    );
}
