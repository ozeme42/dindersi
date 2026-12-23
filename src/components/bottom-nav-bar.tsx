'use client';

import { useEffect, useState } from 'react';
import Link from 'next/link';
import { usePathname, useSearchParams } from 'next/navigation';
import {
    Home,
    Trophy,
    User,
    Users,
    Gamepad2,
    Scale,
    BookOpen,
    Menu,
    X,
    ChevronRight,
    Compass,
    Sparkles,
    BarChart3,
    FileCog,
    ShoppingCart,
} from 'lucide-react';
import { useAuth } from '@/context/auth-context';
import { cn } from '@/lib/utils';

const NavLink = ({
    href,
    icon: Icon,
    label,
    isLightTheme,
}: {
    href: string;
    icon: React.ElementType;
    label: string;
    isLightTheme: boolean;
}) => {
    const pathname = usePathname();
    const isActive =
        href === '/' || href === '/student'
            ? pathname === href
            : pathname.startsWith(href);

    return (
        <Link
            href={href}
            className="group flex flex-col items-center justify-center flex-1 min-w-0 h-full px-1 py-1 relative"
        >
            <div
                className={cn(
                    'relative flex items-center justify-center w-11 h-8 rounded-full transition-all duration-200 group-active:scale-90',
                    isLightTheme
                        ? isActive
                            ? 'bg-gradient-to-r from-sky-500 to-indigo-500 shadow-sm shadow-sky-500/30'
                            : 'hover:bg-slate-100'
                        : isActive
                          ? 'bg-emerald-500/15 ring-1 ring-emerald-400/25'
                          : 'hover:bg-white/[0.04]'
                )}
            >
                <Icon
                    className={cn(
                        'h-[19px] w-[19px] transition-colors duration-200',
                        isLightTheme
                            ? isActive
                                ? 'text-white'
                                : 'text-slate-400 group-hover:text-slate-700'
                            : isActive
                              ? 'text-emerald-400'
                              : 'text-slate-400 group-hover:text-slate-200'
                    )}
                />
            </div>

            <span
                className={cn(
                    'text-[10px] mt-1 max-w-full truncate px-0.5 transition-colors duration-200 leading-none',
                    isLightTheme
                        ? isActive
                            ? 'font-extrabold text-sky-700'
                            : 'font-semibold text-slate-500 group-hover:text-slate-800'
                        : isActive
                          ? 'font-bold text-white'
                          : 'font-medium text-slate-400 group-hover:text-slate-200'
                )}
            >
                {label}
            </span>
        </Link>
    );
};

type StudentMenuItem = {
    href: string;
    label: string;
    sub: string;
    icon: React.ElementType;
    iconBg: string;
};

const STUDENT_LEARNING_MENU: StudentMenuItem[] = [
    {
        href: '/student/ders-notlari',
        label: 'Ders Notları',
        sub: 'Özet & Kavramlar',
        icon: BookOpen,
        iconBg: 'from-indigo-500 to-blue-600',
    },
    {
        href: '/student/gorevler',
        label: 'Görev Yolculuğu',
        sub: 'Adım adım görevler',
        icon: Compass,
        iconBg: 'from-violet-500 to-purple-600',
    },
    {
        href: '/student/deneme',
        label: 'Denemeler',
        sub: 'Sınav merkezi',
        icon: FileCog,
        iconBg: 'from-purple-500 to-indigo-600',
    },
    {
        href: '/student/gelisim',
        label: 'Başarı Tablom',
        sub: 'Konu ilerlemen',
        icon: BarChart3,
        iconBg: 'from-teal-500 to-emerald-600',
    },
];

const STUDENT_PLAY_MENU: StudentMenuItem[] = [
    {
        href: '/oyunlar',
        label: 'Etkinlikler',
        sub: 'Arcade oyunlar',
        icon: Gamepad2,
        iconBg: 'from-cyan-400 to-blue-500',
    },
    {
        href: '/elifba/macera',
        label: 'Elifba Macerası',
        sub: "Kur'an okuma",
        icon: Sparkles,
        iconBg: 'from-emerald-500 to-teal-500',
    },
    {
        href: '/student/shop',
        label: 'Mağaza',
        sub: 'Puan harca',
        icon: ShoppingCart,
        iconBg: 'from-amber-400 to-orange-500',
    },
    {
        href: '/student/profile',
        label: 'Profilim',
        sub: 'Hesap & ayarlar',
        icon: User,
        iconBg: 'from-rose-500 to-pink-500',
    },
];

const MENU_ONLY_PATHS = [
    '/student/ders-notlari',
    '/student/gorevler',
    '/student/deneme',
    '/student/gelisim',
    '/student/shop',
    '/student/profile',
    '/elifba',
];

export function BottomNavBar() {
    const { user } = useAuth();
    const pathname = usePathname();
    const searchParams = useSearchParams();
    const [isMenuOpen, setIsMenuOpen] = useState(false);

    const isEmbedded = searchParams.get('embedded') === 'true';

    const distractionFreePaths = [
        '/student/ders/',
        '/oyunlar/',
        '/student/deneme/',
        '/teacher/presentation',
        '/teacher/smartboard/',
        '/teacher/quran-tracker',
    ];

    const isDistractionFree = distractionFreePaths.some((p) => pathname.startsWith(p));

    // Close the mobile menu automatically after navigation
    useEffect(() => {
        setIsMenuOpen(false);
    }, [pathname]);

    // Close if the user logs out
    useEffect(() => {
        if (!user) setIsMenuOpen(false);
    }, [user]);

    // Escape to close + lock background scroll while the sheet is open
    useEffect(() => {
        if (!isMenuOpen) return;
        const previousOverflow = document.body.style.overflow;
        document.body.style.overflow = 'hidden';
        const onKeyDown = (event: KeyboardEvent) => {
            if (event.key === 'Escape') setIsMenuOpen(false);
        };
        window.addEventListener('keydown', onKeyDown);
        return () => {
            document.body.style.overflow = previousOverflow;
            window.removeEventListener('keydown', onKeyDown);
        };
    }, [isMenuOpen]);

    if (!user || pathname === '/login' || pathname === '/register') {
        return null;
    }

    if (isEmbedded || isDistractionFree) {
        return null;
    }

    const isStudent = user.role === 'student';

    // Light theme pages (both student and shared public pages with light design)
    const isLightTheme =
        pathname.startsWith('/student') ||
        pathname.startsWith('/oyunlar') ||
        pathname.startsWith('/leaderboard') ||
        pathname.startsWith('/elifba');

    const studentLinks = [
        { href: '/student', icon: Home, label: 'Panel' },
        { href: '/student/soru-bankasi', icon: BookOpen, label: 'Çalışmalar' },
        { href: '/oyunlar', icon: Gamepad2, label: 'Etkinlikler' },
        { href: '/leaderboard', icon: Trophy, label: 'Sıralama' },
    ];

    const teacherLinks = [
        { href: '/', icon: Home, label: 'Panel' },
        { href: '/teacher/students', icon: Users, label: 'Öğrenciler' },
        { href: '/teacher/activities', icon: Gamepad2, label: 'Etkinlikler' },
        { href: '/leaderboard', icon: Trophy, label: 'Liderlik' },
        { href: '/teacher/scales', icon: Scale, label: 'Ölçekler' },
    ];

    const links = isStudent ? studentLinks : teacherLinks;
    const isMenuActive = isMenuOpen || MENU_ONLY_PATHS.some((p) => pathname.startsWith(p));

    const renderMenuSection = (title: string, items: StudentMenuItem[]) => (
        <div>
            <p className="text-[10px] font-extrabold uppercase tracking-[0.16em] text-slate-400 px-1 mb-2">
                {title}
            </p>
            <div className="grid grid-cols-3 gap-2 sm:gap-2.5">
                {items.map((item) => {
                    const Icon = item.icon;
                    const isActive =
                        item.href === '/oyunlar'
                            ? pathname.startsWith('/oyunlar')
                            : pathname.startsWith(item.href);
                    return (
                        <Link
                            key={item.href}
                            href={item.href}
                            onClick={() => setIsMenuOpen(false)}
                            className={cn(
                                'flex flex-col items-center justify-center gap-1.5 rounded-2xl border-2 px-2 py-3 text-center transition-all active:scale-[0.97] touch-manipulation min-h-[92px]',
                                isActive
                                    ? 'bg-sky-50 border-sky-300 border-b-[4px] border-b-sky-400'
                                    : 'bg-white border-slate-200 border-b-[4px] border-b-slate-300 hover:bg-slate-50'
                            )}
                        >
                            <span
                                className={cn(
                                    'w-9 h-9 rounded-xl bg-gradient-to-br text-white flex items-center justify-center shadow-sm shrink-0',
                                    item.iconBg
                                )}
                            >
                                <Icon className="h-4 w-4" />
                            </span>
                            <span className="min-w-0">
                                <span className="block text-[11px] font-extrabold text-slate-900 leading-tight break-words">
                                    {item.label}
                                </span>
                                <span className="block text-[9px] sm:text-[10px] font-semibold text-slate-400 leading-tight mt-0.5 break-words">
                                    {item.sub}
                                </span>
                            </span>
                        </Link>
                    );
                })}
            </div>
        </div>
    );

    return (
        <>
            <nav className="md:hidden fixed bottom-0 left-0 right-0 z-50">
                <div
                    className={cn(
                        'absolute inset-0 backdrop-blur-2xl transition-colors duration-200',
                        isLightTheme
                            ? 'bg-white/94 border-t border-slate-200/90 shadow-[0_-10px_30px_-10px_rgba(15,23,42,0.12)]'
                            : 'bg-[#080b15]/92 border-t border-white/[0.08] shadow-[0_-12px_36px_rgba(0,0,0,0.65)]'
                    )}
                />
                <div
                    className="relative flex items-center justify-around px-1.5 pt-2"
                    style={{ paddingBottom: 'max(env(safe-area-inset-bottom), 10px)' }}
                >
                    {links.map((link) => (
                        <NavLink key={link.href} {...link} isLightTheme={isLightTheme} />
                    ))}
                    {isStudent && (
                        <button
                            type="button"
                            onClick={() => setIsMenuOpen(true)}
                            aria-label="Tüm menüyü aç"
                            aria-haspopup="dialog"
                            aria-expanded={isMenuOpen}
                            className="group flex flex-col items-center justify-center flex-1 min-w-0 h-full px-1 py-1 relative cursor-pointer touch-manipulation"
                        >
                            <div
                                className={cn(
                                    'relative flex items-center justify-center w-11 h-8 rounded-full transition-all duration-200 group-active:scale-90',
                                    isLightTheme
                                        ? isMenuActive
                                            ? 'bg-gradient-to-r from-sky-500 to-indigo-500 shadow-sm shadow-sky-500/30'
                                            : 'hover:bg-slate-100'
                                        : isMenuActive
                                          ? 'bg-emerald-500/15 ring-1 ring-emerald-400/25'
                                          : 'hover:bg-white/[0.04]'
                                )}
                            >
                                <Menu
                                    className={cn(
                                        'h-[19px] w-[19px] transition-colors duration-200',
                                        isLightTheme
                                            ? isMenuActive
                                                ? 'text-white'
                                                : 'text-slate-400 group-hover:text-slate-700'
                                            : isMenuActive
                                              ? 'text-emerald-400'
                                              : 'text-slate-400 group-hover:text-slate-200'
                                    )}
                                />
                            </div>
                            <span
                                className={cn(
                                    'text-[10px] mt-1 max-w-full truncate px-0.5 transition-colors duration-200 leading-none',
                                    isLightTheme
                                        ? isMenuActive
                                            ? 'font-extrabold text-sky-700'
                                            : 'font-semibold text-slate-500 group-hover:text-slate-800'
                                        : isMenuActive
                                          ? 'font-bold text-white'
                                          : 'font-medium text-slate-400 group-hover:text-slate-200'
                                )}
                            >
                                Menü
                            </span>
                        </button>
                    )}
                </div>
            </nav>

            {isStudent && isMenuOpen && (
                <div
                    className="fixed inset-0 z-[70] md:hidden"
                    role="dialog"
                    aria-modal="true"
                    aria-label="Öğrenci menüsü"
                >
                    <button
                        type="button"
                        aria-label="Menüyü kapat"
                        onClick={() => setIsMenuOpen(false)}
                        className="absolute inset-0 w-full h-full bg-slate-950/45 backdrop-blur-[2px] animate-in fade-in duration-200 cursor-pointer"
                    />
                    <div className="absolute inset-x-0 bottom-0 max-h-[86dvh] overflow-y-auto rounded-t-[28px] bg-white border-t-2 border-slate-200 shadow-[0_-18px_50px_-12px_rgba(15,23,42,0.35)] animate-in slide-in-from-bottom-4 duration-200">
                        <div className="sticky top-0 z-10 bg-white/95 backdrop-blur-xl px-4 pt-2.5 pb-3.5 border-b border-slate-100 rounded-t-[28px]">
                            <div className="w-10 h-1.5 rounded-full bg-slate-200 mx-auto mb-3" />
                            <div className="flex items-center justify-between gap-3">
                                <div className="min-w-0">
                                    <p className="text-[10px] font-extrabold uppercase tracking-[0.16em] text-sky-600 leading-none">
                                        Öğrenci Akademisi
                                    </p>
                                    <h2 className="font-headline font-black text-lg text-slate-900 leading-tight mt-1 truncate">
                                        {user.displayName || 'Menü'}
                                    </h2>
                                </div>
                                <button
                                    type="button"
                                    onClick={() => setIsMenuOpen(false)}
                                    aria-label="Menüyü kapat"
                                    className="w-10 h-10 rounded-xl bg-slate-50 border-2 border-slate-200 border-b-[3px] border-b-slate-300 text-slate-600 hover:text-slate-900 hover:bg-slate-100 flex items-center justify-center shrink-0 active:translate-y-[1px] transition-all cursor-pointer touch-manipulation focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-sky-400"
                                >
                                    <X className="h-5 w-5" />
                                </button>
                            </div>
                        </div>

                        <div className="px-4 pt-4 pb-[max(env(safe-area-inset-bottom),20px)] space-y-5">
                            {renderMenuSection('Öğrenme Yolu', STUDENT_LEARNING_MENU)}
                            {renderMenuSection('Oyun & Hesap', STUDENT_PLAY_MENU)}

                            <Link
                                href="/student"
                                onClick={() => setIsMenuOpen(false)}
                                className="flex items-center justify-center gap-1.5 h-11 rounded-2xl bg-slate-50 border-2 border-slate-200 border-b-[4px] border-b-slate-300 text-slate-700 font-extrabold text-xs active:translate-y-[1px] transition-all"
                            >
                                <Home className="h-4 w-4 text-sky-500" />
                                Ana Panele Dön
                                <ChevronRight className="h-3.5 w-3.5 text-slate-400" />
                            </Link>
                        </div>
                    </div>
                </div>
            )}
        </>
    );
}
