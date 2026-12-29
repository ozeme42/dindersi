'use client';

import React, { useEffect, useMemo, useState } from 'react';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { signOut } from 'firebase/auth';
import { auth } from '@/lib/firebase';
import { useToast } from '@/hooks/use-toast';
import { TeacherMainButtons } from '@/components/teacher-main-buttons';
import { cn } from '@/lib/utils';
import {
    AlertDialog,
    AlertDialogAction,
    AlertDialogCancel,
    AlertDialogContent,
    AlertDialogDescription,
    AlertDialogFooter,
    AlertDialogHeader,
    AlertDialogTitle,
    AlertDialogTrigger,
} from '@/components/ui/alert-dialog';
import {
    BookOpen,
    Shield,
    PenSquare,
    UserCog,
    FileCog,
    FileQuestion,
    ClipboardList,
    ClipboardCheck,
    Scale,
    BarChart3,
    ImageIcon,
    Settings,
    Trophy,
    DollarSign,
    Gamepad2,
    LayoutGrid,
    LogOut,
    MonitorPlay,
    Sparkles,
    Columns,
    Globe,
    Users,
    Video,
    Presentation,
    CalendarRange,
    BookCheck,
    Star,
    ChevronDown,
    FolderKanban,
    RotateCcw,
    Maximize2,
    Minimize2,
    Monitor,
} from 'lucide-react';
import { isBoardModeEnabled, setBoardMode } from '@/lib/board-mode';

type ToolCategory = 'icerik' | 'olcme' | 'yonetim';

type ManagementTile = {
    key: string;
    href: string;
    title: string;
    icon: React.ReactElement<any>;
    color: string;
    category: ToolCategory;
};

const PINNED_STORAGE_KEY = 'teacher_pinned_tools_v1';

const DEFAULT_PINNED_SUPERADMIN_KEYS = [
    'quranTracker',
    'contentTeacher',
    'questionsTeacher',
    'kavramPanosu',
    'studioTeacher',
    'activityDataBank',
    'studentsTeacher',
    'evaluationScales',
];

const DEFAULT_PINNED_TEACHER_KEYS = [
    'quranTracker',
    'elifba',
    'studioTeacher',
    'kavramPanosu',
    'studentsTeacher',
    'leaderboard',
    'evaluationScales',
    'activitiesTeacher',
];

const CATEGORY_LABELS: Record<ToolCategory, string> = {
    icerik: 'İçerik, Stüdyo & Arşiv',
    olcme: 'Ölçme, Sınav & Öğrenci',
    yonetim: 'Sistem & Yönetim',
};

const CATEGORY_ACCENTS: Record<ToolCategory, string> = {
    icerik: 'from-indigo-500 to-fuchsia-500',
    olcme: 'from-amber-400 to-orange-500',
    yonetim: 'from-slate-500 to-slate-700',
};

const ManagementButton = ({
    href,
    title,
    icon,
    gradient,
    isPinned,
    onTogglePin,
    compact = false,
}: {
    href: string;
    title: string;
    icon: React.ReactElement<any>;
    gradient: string;
    isPinned?: boolean;
    onTogglePin?: () => void;
    compact?: boolean;
}) => {
    return (
        <div className="relative group h-full">
            <Link
                href={href}
                className="block h-full touch-manipulation focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-indigo-500 rounded-2xl"
            >
                <div
                    className={cn(
                        'relative overflow-hidden h-full w-full rounded-2xl flex transition-all duration-200 bg-gradient-to-b from-white to-slate-50/80 border-2 border-slate-200/80 shadow-[0_8px_20px_-14px_rgba(15,23,42,0.35)] hover:border-indigo-300 hover:shadow-[0_18px_36px_-16px_rgba(99,102,241,0.45)] hover:-translate-y-1 active:translate-y-[1px] active:scale-[0.99]',
                        compact
                            ? 'p-4 flex-row items-center gap-4 text-left'
                            : 'p-5 flex-col items-center justify-center text-center'
                    )}
                >
                    {/* Renkli üst aksan şeridi */}
                    <span
                        aria-hidden
                        className={cn(
                            'pointer-events-none absolute left-0 right-0 top-0 h-1.5 bg-gradient-to-r opacity-90',
                            gradient
                        )}
                    />
                    <div
                        className={cn(
                            'rounded-2xl text-white bg-gradient-to-br shrink-0 ring-1 ring-white/25 shadow-[0_10px_20px_-8px_rgba(15,23,42,0.45)] transition-transform duration-200 group-hover:scale-105',
                            gradient,
                            compact ? 'p-3' : 'p-3.5 mb-3'
                        )}
                    >
                        {React.cloneElement(icon, {
                            className: compact ? 'h-6 w-6' : 'h-7 w-7 xl:h-8 xl:w-8',
                        })}
                    </div>
                    <h3
                        className={cn(
                            'font-bold text-slate-700 group-hover:text-indigo-700 transition-colors leading-snug',
                            compact ? 'text-sm xl:text-base pr-10' : 'text-sm lg:text-base xl:text-lg'
                        )}
                    >
                        {title}
                    </h3>
                </div>
            </Link>
            {onTogglePin && (
                <button
                    type="button"
                    onClick={(e) => {
                        e.preventDefault();
                        e.stopPropagation();
                        onTogglePin();
                    }}
                    title={isPinned ? 'Sık Kullanılanlardan Çıkar' : 'Sık Kullanılanlara Ekle'}
                    aria-label={isPinned ? 'Sık Kullanılanlardan Çıkar' : 'Sık Kullanılanlara Ekle'}
                    aria-pressed={Boolean(isPinned)}
                    className={cn(
                        'absolute top-2 right-2 p-2 rounded-xl border transition-all cursor-pointer z-10 touch-manipulation active:scale-90',
                        isPinned
                            ? 'text-white bg-gradient-to-br from-amber-300 to-orange-400 border-amber-300 shadow-md shadow-amber-400/40'
                            : 'text-slate-400 bg-white/90 border-slate-200 hover:text-amber-500 hover:border-amber-300 hover:bg-amber-50'
                    )}
                >
                    <Star className={cn('h-4 w-4', isPinned && 'fill-white')} />
                </button>
            )}
        </div>
    );
};

export function TeacherDashboardView({
    user,
}: {
    user: { displayName?: string | null; role?: string; schoolName?: string };
}) {
    const router = useRouter();
    const { toast } = useToast();

    const isSuperadmin = user?.role === 'superadmin';
    const isAuthorizedTeacher = user?.role === 'teacher' || isSuperadmin;
    const defaultPinned = useMemo(
        () => (isSuperadmin ? DEFAULT_PINNED_SUPERADMIN_KEYS : DEFAULT_PINNED_TEACHER_KEYS),
        [isSuperadmin]
    );

    const storageKey = isSuperadmin ? `${PINNED_STORAGE_KEY}_superadmin` : `${PINNED_STORAGE_KEY}_teacher`;

    const [pinnedKeys, setPinnedKeys] = useState<string[]>(defaultPinned);
    const [showOtherTools, setShowOtherTools] = useState(false);
    const [boardMode, setBoardModeState] = useState(false);
    const [isFullscreen, setIsFullscreen] = useState(false);
    const [now, setNow] = useState<Date | null>(null);

    // Akıllı tahta modu + tam ekran durumu + canlı saat
    useEffect(() => {
        setBoardModeState(isBoardModeEnabled());

        const handleFullscreenChange = () => setIsFullscreen(Boolean(document.fullscreenElement));
        document.addEventListener('fullscreenchange', handleFullscreenChange);
        handleFullscreenChange();

        setNow(new Date());
        const timer = setInterval(() => setNow(new Date()), 30000);
        return () => {
            document.removeEventListener('fullscreenchange', handleFullscreenChange);
            clearInterval(timer);
        };
    }, []);

    const toggleBoardMode = () => {
        const next = !boardMode;
        setBoardModeState(next);
        setBoardMode(next);
    };

    const toggleFullscreen = () => {
        try {
            if (!document.fullscreenElement) {
                document.documentElement.requestFullscreen?.().catch(() => {});
            } else {
                document.exitFullscreen?.().catch(() => {});
            }
        } catch {
            // Tam ekran desteklenmiyorsa sessizce yoksay
        }
    };

    const timeLabel = now
        ? now.toLocaleTimeString('tr-TR', { hour: '2-digit', minute: '2-digit' })
        : '';
    const dateLabel = now
        ? now.toLocaleDateString('tr-TR', { day: 'numeric', month: 'long', weekday: 'long' })
        : '';

    useEffect(() => {
        try {
            const raw = localStorage.getItem(storageKey);
            if (raw) {
                const parsed = JSON.parse(raw);
                if (Array.isArray(parsed) && parsed.length > 0) {
                    setPinnedKeys(parsed);
                    return;
                }
            }
        } catch {}
        setPinnedKeys(defaultPinned);
    }, [defaultPinned, storageKey]);

    const savePinnedKeys = (next: string[]) => {
        setPinnedKeys(next);
        try {
            localStorage.setItem(storageKey, JSON.stringify(next));
        } catch {}
    };

    const togglePinTool = (key: string) => {
        if (pinnedKeys.includes(key)) {
            if (pinnedKeys.length <= 1) {
                toast({ title: 'En az 1 araç kalmalı', description: 'Sık kullanılanlar tamamen boş bırakılamaz.' });
                return;
            }
            savePinnedKeys(pinnedKeys.filter((k) => k !== key));
        } else {
            savePinnedKeys([...pinnedKeys, key]);
        }
    };

    const resetPinnedDefaults = () => {
        savePinnedKeys(defaultPinned);
        toast({ title: 'Sıfırlandı', description: 'Sık kullanılan araçlar varsayılan düzene döndü.' });
    };

    useEffect(() => {
        if (!isAuthorizedTeacher && process.env.NEXT_PUBLIC_STATIC_BUILD !== 'true') {
            router.replace(user?.role === 'student' ? '/student' : '/');
        }
    }, [isAuthorizedTeacher, user?.role, router]);

    if (!isAuthorizedTeacher && process.env.NEXT_PUBLIC_STATIC_BUILD !== 'true') {
        return null;
    }

    const handleLogout = async () => {
        try {
            await fetch('/api/auth/session', { method: 'DELETE' }).catch(() => {});
            await signOut(auth);
            toast({ title: 'Başarılı', description: 'Oturumunuz güvenli bir şekilde kapatıldı.' });
            router.push('/login');
        } catch {
            toast({ title: 'Hata', description: 'Çıkış yapılırken bir hata oluştu.', variant: 'destructive' });
        }
    };

    const managementButtons: Record<string, ManagementTile> = {
        superAdmin: { key: 'superAdmin', href: '/teacher/superadmin', title: 'Süper Admin', icon: <Shield />, color: 'from-slate-700 to-slate-900', category: 'yonetim' },
        activitiesTeacher: { key: 'activitiesTeacher', href: '/teacher/activities', title: 'Etkinlik Merkezi', icon: <Gamepad2 />, color: 'from-rose-500 to-pink-600', category: 'icerik' },
        elifba: { key: 'elifba', href: '/elifba', title: 'İnteraktif Elifba & Dualar', icon: <Sparkles />, color: 'from-emerald-500 to-teal-600', category: 'icerik' },
        quranTracker: { key: 'quranTracker', href: '/teacher/quran-tracker', title: "Kur'an & Elifba Takip", icon: <BookCheck />, color: 'from-amber-500 to-orange-500', category: 'olcme' },
        contentTeacher: { key: 'contentTeacher', href: '/teacher/content-creation', title: 'İçerik Yönetimi', icon: <PenSquare />, color: 'from-indigo-500 to-blue-600', category: 'icerik' },
        studioTeacher: { key: 'studioTeacher', href: '/teacher/ozetler', title: 'Ders Kitabı & Özet Stüdyosu', icon: <BookOpen />, color: 'from-purple-600 to-emerald-600', category: 'icerik' },
        kavramPanosu: { key: 'kavramPanosu', href: '/teacher/smartboard/yazilacaklar', title: 'Kavram & Notlar Stüdyosu', icon: <Columns />, color: 'from-amber-500 to-orange-600', category: 'icerik' },
        presentation: { key: 'presentation', href: '/teacher/presentation', title: 'Sunum Stüdyosu', icon: <Presentation />, color: 'from-sky-500 to-blue-600', category: 'icerik' },
        extraPages: { key: 'extraPages', href: '/teacher/extra-pages', title: 'Ekstra Sayfalar', icon: <Globe />, color: 'from-cyan-500 to-blue-600', category: 'icerik' },
        studentsTeacher: { key: 'studentsTeacher', href: '/teacher/students', title: 'Öğrenci Yönetimi', icon: <UserCog />, color: 'from-emerald-500 to-teal-600', category: 'olcme' },
        guestStudents: { key: 'guestStudents', href: '/teacher/guest-students', title: 'Sanal Öğrenciler', icon: <Users />, color: 'from-cyan-500 to-sky-600', category: 'olcme' },
        questionsTeacher: { key: 'questionsTeacher', href: '/teacher/questions', title: 'Soru Bankası', icon: <FileCog />, color: 'from-amber-500 to-orange-600', category: 'olcme' },
        examQuestions: { key: 'examQuestions', href: '/teacher/exam-questions?tab=pool', title: 'Beceri Soruları Havuzu', icon: <FileQuestion />, color: 'from-violet-500 to-purple-600', category: 'olcme' },
        activityDataBank: { key: 'activityDataBank', href: '/teacher/activity-data', title: 'Etkinlik Verileri', icon: <ClipboardList />, color: 'from-cyan-500 to-sky-600', category: 'icerik' },
        exams: { key: 'exams', href: '/teacher/exam-questions?tab=create', title: 'Deneme Oluştur', icon: <ClipboardCheck />, color: 'from-emerald-600 to-green-600', category: 'olcme' },
        evaluationScales: { key: 'evaluationScales', href: '/teacher/scales', title: 'Ölçekler', icon: <Scale />, color: 'from-indigo-400 to-blue-500', category: 'olcme' },
        leaderboard: { key: 'leaderboard', href: '/leaderboard', title: 'Liderlik', icon: <Trophy />, color: 'from-yellow-400 to-amber-500', category: 'olcme' },
        statsTeacher: { key: 'statsTeacher', href: '/teacher/stats', title: 'İstatistikler', icon: <BarChart3 />, color: 'from-amber-400 to-orange-500', category: 'olcme' },
        imageLibrary: { key: 'imageLibrary', href: '/teacher/image-library', title: 'Görsel Arşivi', icon: <ImageIcon />, color: 'from-rose-500 to-pink-600', category: 'icerik' },
        videoLibrary: { key: 'videoLibrary', href: '/teacher/video-library', title: 'Video Arşivi', icon: <Video />, color: 'from-red-500 to-rose-600', category: 'icerik' },
        gameSettingsTeacher: { key: 'gameSettingsTeacher', href: '/teacher/game-settings', title: 'Oyun Ayarları', icon: <Settings />, color: 'from-slate-500 to-gray-600', category: 'yonetim' },
        scoreEvents: { key: 'scoreEvents', href: '/teacher/score-events', title: 'Puan Hareketleri', icon: <DollarSign />, color: 'from-teal-400 to-emerald-500', category: 'yonetim' },
        seasons: { key: 'seasons', href: '/teacher/seasons', title: 'Sezon Yönetimi', icon: <CalendarRange />, color: 'from-amber-600 to-orange-700', category: 'yonetim' },
        veriEditoru: { key: 'veriEditoru', href: '/teacher/veri-editoru', title: 'Veri Editörü', icon: <Settings />, color: 'from-slate-600 to-slate-800', category: 'yonetim' },
    };

    const allAvailableTools: ManagementTile[] =
        user.role === 'teacher'
            ? [
                  managementButtons.quranTracker,
                  managementButtons.elifba,
                  managementButtons.studioTeacher,
                  managementButtons.kavramPanosu,
                  managementButtons.studentsTeacher,
                  managementButtons.leaderboard,
                  managementButtons.evaluationScales,
                  managementButtons.activitiesTeacher,
              ]
            : [
                  ...(isSuperadmin ? [managementButtons.superAdmin] : []),
                  managementButtons.quranTracker,
                  managementButtons.contentTeacher,
                  managementButtons.questionsTeacher,
                  managementButtons.kavramPanosu,
                  managementButtons.studioTeacher,
                  managementButtons.activityDataBank,
                  managementButtons.studentsTeacher,
                  managementButtons.evaluationScales,
                  managementButtons.activitiesTeacher,
                  managementButtons.elifba,
                  managementButtons.presentation,
                  managementButtons.extraPages,
                  managementButtons.guestStudents,
                  managementButtons.examQuestions,
                  managementButtons.exams,
                  managementButtons.leaderboard,
                  managementButtons.statsTeacher,
                  managementButtons.imageLibrary,
                  managementButtons.videoLibrary,
                  managementButtons.gameSettingsTeacher,
                  managementButtons.scoreEvents,
                  managementButtons.seasons,
                  managementButtons.veriEditoru,
              ];

    const availableMap = new Map(allAvailableTools.map((t) => [t.key, t]));
    const pinnedSet = new Set(pinnedKeys);
    const frequentTools = pinnedKeys
        .map((k) => availableMap.get(k))
        .filter((t): t is ManagementTile => Boolean(t));
    const secondaryTools = allAvailableTools.filter((t) => !pinnedSet.has(t.key));
    const groupedSecondaryTools = (['icerik', 'olcme', 'yonetim'] as ToolCategory[])
        .map((cat) => ({
            category: cat,
            label: CATEGORY_LABELS[cat],
            items: secondaryTools.filter((t) => t.category === cat),
        }))
        .filter((g) => g.items.length > 0);

    return (
        <div className="relative flex flex-col min-h-screen overflow-hidden font-sans text-slate-900 selection:bg-fuchsia-200/60">
            {/* Premium renkli zemin: indigo / fuşya / amber ışık geçişleri */}
            <div aria-hidden className="pointer-events-none absolute inset-0 -z-10 bg-slate-50" />
            <div
                aria-hidden
                className="pointer-events-none absolute inset-0 -z-10"
                style={{
                    background:
                        'radial-gradient(1100px 520px at 8% -8%, rgba(99,102,241,0.20), transparent 60%), radial-gradient(900px 480px at 94% 2%, rgba(217,70,239,0.16), transparent 60%), radial-gradient(900px 600px at 55% 112%, rgba(251,191,36,0.16), transparent 60%)',
                }}
            />

            <main className="flex-1 w-full max-w-[1700px] mx-auto px-4 sm:px-6 lg:px-8 xl:px-10 py-4 sm:py-6 space-y-5 sm:space-y-7 relative z-10">
                <div className="relative rounded-[2.25rem] p-5 sm:p-6 lg:p-7 overflow-hidden bg-gradient-to-br from-indigo-950 via-indigo-800 to-fuchsia-900 ring-1 ring-white/10 shadow-[0_28px_70px_-24px_rgba(79,70,229,0.65)]">
                    {/* Dekoratif renkli ışıklar */}
                    <div aria-hidden className="pointer-events-none absolute -top-24 -right-16 h-72 w-72 rounded-full bg-fuchsia-500/35 blur-3xl" />
                    <div aria-hidden className="pointer-events-none absolute -bottom-28 -left-10 h-72 w-72 rounded-full bg-cyan-400/25 blur-3xl" />
                    <div aria-hidden className="pointer-events-none absolute top-1/3 left-1/2 h-56 w-56 rounded-full bg-amber-300/25 blur-3xl" />
                    <div
                        aria-hidden
                        className="pointer-events-none absolute inset-0 opacity-[0.07]"
                        style={{
                            backgroundImage: 'radial-gradient(rgba(255,255,255,0.9) 1px, transparent 1px)',
                            backgroundSize: '22px 22px',
                        }}
                    />
                    <div aria-hidden className="pointer-events-none absolute inset-x-0 top-0 h-px bg-gradient-to-r from-transparent via-amber-200/70 to-transparent" />

                    <div className="flex items-center justify-between gap-3 sm:gap-4 mb-5 sm:mb-6 relative z-10 flex-wrap">
                        <div className="flex items-center gap-3.5 sm:gap-4 min-w-0">
                            <div className="p-3 sm:p-3.5 rounded-2xl bg-gradient-to-br from-amber-300 via-orange-400 to-fuchsia-500 text-white shadow-lg shadow-fuchsia-500/30 ring-1 ring-white/30 shrink-0">
                                <MonitorPlay className="h-6 w-6 sm:h-7 sm:w-7" />
                            </div>
                            <div className="min-w-0">
                                <div className="flex items-center gap-2 flex-wrap">
                                    <h1 className="text-2xl sm:text-3xl lg:text-[2rem] font-headline font-black text-white tracking-tight leading-tight drop-shadow">
                                        Öğretmen Paneli
                                    </h1>
                                    <span className="inline-flex items-center gap-1.5 px-2.5 py-0.5 rounded-full bg-white/10 border border-white/15 text-amber-200 text-[11px] font-extrabold tracking-wide">
                                        <Sparkles className="h-3 w-3" /> Premium
                                    </span>
                                </div>
                                <p className="text-indigo-100/85 text-sm sm:text-base font-medium truncate">
                                    Hoşgeldiniz, {user?.displayName || 'Öğretmen'}
                                    {user?.schoolName ? ` • ${user.schoolName}` : ''}
                                </p>
                            </div>
                        </div>

                        <div className="flex items-center gap-2 sm:gap-2.5 flex-wrap ml-auto">
                            {now && (
                                <div className="hidden xl:flex flex-col items-end leading-tight px-3 py-1.5 rounded-2xl bg-white/10 border border-white/10">
                                    <span className="text-xl font-headline font-black text-white tabular-nums">
                                        {timeLabel}
                                    </span>
                                    <span className="text-xs font-semibold text-indigo-200">
                                        {dateLabel}
                                    </span>
                                </div>
                            )}

                            <button
                                type="button"
                                onClick={toggleBoardMode}
                                title="Akıllı Tahta Modu: yazıları büyütür ve animasyonları azaltır"
                                aria-pressed={boardMode}
                                className={cn(
                                    'inline-flex items-center gap-2 px-3 sm:px-4 h-11 rounded-xl border-2 border-b-[3px] font-extrabold text-xs sm:text-sm transition-all cursor-pointer touch-manipulation active:translate-y-[1px]',
                                    boardMode
                                        ? 'bg-gradient-to-b from-amber-300 to-amber-400 hover:from-amber-200 hover:to-amber-300 text-amber-950 border-amber-500/70 border-b-amber-600 shadow-lg shadow-amber-500/25'
                                        : 'bg-white/10 hover:bg-white/20 text-white border-white/15 border-b-white/25'
                                )}
                            >
                                <Monitor className="h-4 w-4 sm:h-[18px] sm:w-[18px]" />
                                <span>Tahta Modu</span>
                            </button>

                            <button
                                type="button"
                                onClick={toggleFullscreen}
                                title={isFullscreen ? 'Tam Ekrandan Çık' : 'Tam Ekran (Akıllı Tahta)'}
                                aria-label={isFullscreen ? 'Tam Ekrandan Çık' : 'Tam Ekran'}
                                className="inline-flex items-center justify-center w-11 h-11 rounded-xl border-2 border-b-[3px] bg-white/10 hover:bg-white/20 text-white border-white/15 border-b-white/25 transition-all cursor-pointer touch-manipulation active:translate-y-[1px]"
                            >
                                {isFullscreen ? (
                                    <Minimize2 className="h-4 w-4 sm:h-[18px] sm:w-[18px]" />
                                ) : (
                                    <Maximize2 className="h-4 w-4 sm:h-[18px] sm:w-[18px]" />
                                )}
                            </button>

                            <AlertDialog>
                                <AlertDialogTrigger asChild>
                                    <button
                                        type="button"
                                        className="inline-flex items-center gap-2 px-3.5 sm:px-4 h-11 rounded-xl border-2 border-rose-300/30 border-b-[3px] border-b-rose-400/40 bg-rose-500/20 hover:bg-rose-500/30 text-rose-100 font-extrabold text-xs sm:text-sm transition-all cursor-pointer touch-manipulation active:translate-y-[1px]"
                                    >
                                        <LogOut className="h-4 w-4 sm:h-[18px] sm:w-[18px]" />
                                        <span>Çıkış Yap</span>
                                    </button>
                                </AlertDialogTrigger>
                                <AlertDialogContent className="bg-white border-slate-200 text-slate-900 rounded-2xl">
                                    <AlertDialogHeader>
                                        <AlertDialogTitle>Oturumu Kapat</AlertDialogTitle>
                                        <AlertDialogDescription>
                                            Çıkış yapmak istediğinize emin misiniz?
                                        </AlertDialogDescription>
                                    </AlertDialogHeader>
                                    <AlertDialogFooter>
                                        <AlertDialogCancel className="bg-white border-slate-200 text-slate-700 hover:bg-slate-50 rounded-lg font-medium">
                                            İptal
                                        </AlertDialogCancel>
                                        <AlertDialogAction
                                            onClick={handleLogout}
                                            className="bg-red-600 hover:bg-red-700 text-white rounded-lg font-semibold"
                                        >
                                            Çıkış Yap
                                        </AlertDialogAction>
                                    </AlertDialogFooter>
                                </AlertDialogContent>
                            </AlertDialog>
                        </div>
                    </div>
                    <div className="relative z-10">
                        <TeacherMainButtons />
                    </div>
                </div>

                {/* Sık Kullanılan Araçlar */}
                <div className="space-y-3 sm:space-y-4">
                    <div className="flex items-center justify-between gap-3 px-1 flex-wrap">
                        <div className="flex items-center gap-2.5">
                            <div className="p-2 rounded-xl bg-gradient-to-br from-indigo-500 via-violet-500 to-fuchsia-500 text-white shadow-md shadow-fuchsia-500/30">
                                <LayoutGrid className="h-4 w-4 sm:h-5 sm:w-5" />
                            </div>
                            <h2 className="text-lg sm:text-xl lg:text-2xl font-headline font-black tracking-tight bg-gradient-to-r from-indigo-700 via-violet-700 to-fuchsia-700 bg-clip-text text-transparent">
                                Sık Kullanılan Araçlar
                            </h2>
                            <span className="text-xs sm:text-sm font-extrabold px-2.5 py-0.5 rounded-full bg-gradient-to-r from-indigo-500 to-fuchsia-500 text-white shadow-sm shadow-fuchsia-500/30">
                                {frequentTools.length}
                            </span>
                        </div>
                        <span className="text-xs sm:text-sm font-medium text-slate-600 hidden sm:inline">
                            Kartların üzerindeki yıldızla sık kullanılanları özelleştirebilirsiniz
                        </span>
                    </div>

                    <div className="teacher-frequent-grid grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-4 gap-3 sm:gap-4 lg:gap-5">
                        {frequentTools.map(({ key, href, title, icon, color }) => (
                            <ManagementButton
                                key={key}
                                href={href}
                                title={title}
                                icon={icon}
                                gradient={color}
                                isPinned={true}
                                onTogglePin={() => togglePinTool(key)}
                            />
                        ))}
                    </div>
                </div>

                {/* Diğer Araçlar (Açılır/Kapanır) */}
                {secondaryTools.length > 0 && (
                    <div className="rounded-3xl bg-gradient-to-br from-white via-white to-indigo-50/70 border-2 border-indigo-100 border-b-[5px] border-b-indigo-200/70 shadow-[0_20px_45px_-28px_rgba(79,70,229,0.45)] overflow-hidden">
                        <button
                            type="button"
                            onClick={() => setShowOtherTools((v) => !v)}
                            className="w-full flex items-center justify-between gap-3 px-5 sm:px-6 py-4 text-left hover:bg-indigo-50/40 transition-colors cursor-pointer touch-manipulation"
                        >
                            <div className="flex items-center gap-3 sm:gap-4 min-w-0">
                                <div className="p-2.5 rounded-xl bg-gradient-to-br from-indigo-500 via-violet-500 to-fuchsia-500 text-white shadow-md shadow-indigo-500/25 shrink-0">
                                    <FolderKanban className="h-5 w-5 sm:h-6 sm:w-6" />
                                </div>
                                <div className="min-w-0">
                                    <div className="flex items-center gap-2 flex-wrap">
                                        <span className="font-headline font-black text-base sm:text-lg bg-gradient-to-r from-slate-800 to-indigo-800 bg-clip-text text-transparent">
                                            Diğer Araçlar &amp; Yönetim
                                        </span>
                                        <span className="text-xs font-bold px-2.5 py-0.5 rounded-full bg-indigo-50 text-indigo-700 border border-indigo-200">
                                            {secondaryTools.length} araç
                                        </span>
                                    </div>
                                    <p className="text-xs sm:text-sm text-slate-600 truncate">
                                        Deneme havuzu, sunum/medya arşivleri, ayarlar ve daha az kullanılan araçlar
                                    </p>
                                </div>
                            </div>

                            <div className="flex items-center gap-2 shrink-0">
                                <span className="text-xs sm:text-sm font-extrabold text-indigo-600 hidden sm:inline">
                                    {showOtherTools ? 'Gizle' : 'Tümünü Gör'}
                                </span>
                                <ChevronDown
                                    className={cn(
                                        'h-5 w-5 sm:h-6 sm:w-6 text-indigo-500 transition-transform duration-200',
                                        showOtherTools && 'rotate-180 text-fuchsia-600'
                                    )}
                                />
                            </div>
                        </button>

                        {showOtherTools && (
                            <div className="px-5 sm:px-6 pb-6 pt-4 border-t border-indigo-100 bg-gradient-to-b from-slate-50/80 to-indigo-50/40 space-y-6">
                                <div className="flex items-center justify-end">
                                    <button
                                        type="button"
                                        onClick={resetPinnedDefaults}
                                        className="inline-flex items-center gap-1.5 text-xs sm:text-sm font-semibold text-slate-600 hover:text-indigo-600 transition-colors cursor-pointer py-1.5"
                                    >
                                        <RotateCcw className="h-4 w-4" />
                                        Varsayılan düzene sıfırla
                                    </button>
                                </div>

                                {groupedSecondaryTools.map((group) => (
                                    <div key={group.category} className="space-y-3">
                                        <h3 className="flex items-center gap-2 text-xs sm:text-sm font-black uppercase tracking-wider text-slate-600 px-1">
                                            <span
                                                aria-hidden
                                                className={cn(
                                                    'h-1.5 w-6 rounded-full bg-gradient-to-r',
                                                    CATEGORY_ACCENTS[group.category]
                                                )}
                                            />
                                            {group.label}
                                        </h3>
                                        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4 gap-3 sm:gap-4">
                                            {group.items.map(({ key, href, title, icon, color }) => (
                                                <ManagementButton
                                                    key={key}
                                                    href={href}
                                                    title={title}
                                                    icon={icon}
                                                    gradient={color}
                                                    isPinned={false}
                                                    onTogglePin={() => togglePinTool(key)}
                                                    compact={true}
                                                />
                                            ))}
                                        </div>
                                    </div>
                                ))}
                            </div>
                        )}
                    </div>
                )}
            </main>
        </div>
    );
}
