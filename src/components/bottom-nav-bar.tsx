'use client';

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

export function BottomNavBar() {
    const { user } = useAuth();
    const pathname = usePathname();
    const searchParams = useSearchParams();

    if (!user || pathname === '/login' || pathname === '/register') {
        return null;
    }

    const isEmbedded = searchParams.get('embedded') === 'true';

    const distractionFreePaths = [
        '/student/ders/',
        '/oyunlar/',
        '/student/deneme/',
        '/student/soru-bankasi/coz',
        '/student/yarismalar/bireysel/oyun',
        '/student/yarismalar/duello/oyun',
        '/student/yarismalar/takim/oyun',
        '/teacher/presentation',
        '/teacher/smartboard/',
        '/teacher/quran-tracker',
    ];

    if (isEmbedded || distractionFreePaths.some((p) => pathname.startsWith(p))) {
        return null;
    }

    const isLightTheme = pathname.startsWith('/student');

    const studentLinks = [
        { href: '/student', icon: Home, label: 'Panel' },
        { href: '/student/soru-bankasi', icon: BookOpen, label: 'Çalışmalar' },
        { href: '/oyunlar', icon: Gamepad2, label: 'Etkinlikler' },
        { href: '/leaderboard', icon: Trophy, label: 'Sıralama' },
        { href: '/student/profile', icon: User, label: 'Profil' },
    ];

    const teacherLinks = [
        { href: '/', icon: Home, label: 'Panel' },
        { href: '/teacher/students', icon: Users, label: 'Öğrenciler' },
        { href: '/teacher/activities', icon: Gamepad2, label: 'Etkinlikler' },
        { href: '/leaderboard', icon: Trophy, label: 'Liderlik' },
        { href: '/teacher/scales', icon: Scale, label: 'Ölçekler' },
    ];

    const links =
        user.role === 'teacher' || user.role === 'superadmin'
            ? teacherLinks
            : studentLinks;

    return (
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
            </div>
        </nav>
    );
}
