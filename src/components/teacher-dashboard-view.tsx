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
} from 'lucide-react';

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
                className="block h-full focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-indigo-500 rounded-2xl"
            >
                <div
                    className={cn(
                        'h-full w-full rounded-2xl flex transition-all duration-200 bg-white border-2 border-slate-200/80 border-b-[4px] border-b-slate-300/80 hover:border-indigo-300 hover:shadow-md hover:-translate-y-0.5 active:translate-y-[1px]',
                        compact
                            ? 'p-3.5 flex-row items-center gap-3 text-left'
                            : 'p-4 flex-col items-center justify-center text-center'
                    )}
                >
                    <div
                        className={cn(
                            'rounded-xl shadow-sm text-white bg-gradient-to-br shrink-0',
                            gradient,
                            compact ? 'p-2.5' : 'p-3 mb-2.5'
                        )}
                    >
                        {React.cloneElement(icon, { className: compact ? 'h-5 w-5' : 'h-6 w-6' })}
                    </div>
                    <h3
                        className={cn(
                            'font-bold text-slate-700 group-hover:text-slate-900 transition-colors leading-snug',
                            compact ? 'text-xs sm:text-sm pr-6' : 'text-sm'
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
                    className={cn(
                        'absolute top-2 right-2 p-1.5 rounded-lg transition-all cursor-pointer z-10',
                        isPinned
                            ? 'text-amber-500 bg-amber-50/90 opacity-80 sm:opacity-0 sm:group-hover:opacity-100 hover:bg-amber-100'
                            : 'text-slate-400 bg-slate-100/90 opacity-80 sm:opacity-0 sm:group-hover:opacity-100 hover:text-amber-500 hover:bg-amber-50'
                    )}
                >
                    <Star className={cn('h-3.5 w-3.5', isPinned && 'fill-amber-400')} />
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
        examQuestions: { key: 'examQuestions', href: '/teacher/exam-questions', title: 'Deneme Havuzu', icon: <FileQuestion />, color: 'from-violet-500 to-purple-600', category: 'olcme' },
        activityDataBank: { key: 'activityDataBank', href: '/teacher/activity-data', title: 'Etkinlik Verileri', icon: <ClipboardList />, color: 'from-cyan-500 to-sky-600', category: 'icerik' },
        exams: { key: 'exams', href: '/teacher/exams', title: 'Deneme Oluştur', icon: <ClipboardCheck />, color: 'from-emerald-600 to-green-600', category: 'olcme' },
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
        <div className="flex flex-col min-h-screen bg-slate-50 font-sans text-slate-900 selection:bg-indigo-100 relative">
            <main className="flex-1 container mx-auto p-4 sm:p-6 md:p-8 space-y-8 relative z-10">
                <div className="bg-white rounded-[2rem] p-6 sm:p-8 border border-slate-200 shadow-sm relative overflow-hidden group">
                    <div className="flex items-center justify-between gap-4 mb-6 relative z-10 flex-wrap">
                        <div className="flex items-center gap-4">
                            <div className="p-3 bg-indigo-100 rounded-2xl text-indigo-600">
                                <MonitorPlay className="h-6 w-6" />
                            </div>
                            <div>
                                <h2 className="text-2xl font-bold text-slate-900 tracking-tight">Öğretmen Paneli</h2>
                                <p className="text-slate-500 text-sm font-medium">
                                    Hoşgeldiniz, {user?.displayName || 'Öğretmen'}
                                    {user?.schoolName ? ` • ${user.schoolName}` : ''}
                                </p>
                            </div>
                        </div>

                        <AlertDialog>
                            <AlertDialogTrigger asChild>
                                <button
                                    type="button"
                                    className="inline-flex items-center gap-2 px-3.5 py-2 rounded-xl border-2 border-rose-200 border-b-[3px] bg-rose-50 hover:bg-rose-100 text-rose-700 font-bold text-xs transition-all cursor-pointer active:translate-y-[1px]"
                                >
                                    <LogOut className="h-4 w-4" />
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
                    <div className="relative z-10">
                        <TeacherMainButtons />
                    </div>
                </div>

                {/* Sık Kullanılan Araçlar */}
                <div className="space-y-4">
                    <div className="flex items-center justify-between gap-3 px-1 flex-wrap">
                        <div className="flex items-center gap-2.5">
                            <LayoutGrid className="text-indigo-500 h-5 w-5" />
                            <h2 className="text-lg sm:text-xl font-bold text-slate-800 tracking-tight">
                                Sık Kullanılan Araçlar
                            </h2>
                            <span className="text-[11px] font-bold px-2 py-0.5 rounded-full bg-indigo-50 text-indigo-700 border border-indigo-200">
                                {frequentTools.length}
                            </span>
                        </div>
                        <span className="text-xs font-medium text-slate-500 hidden sm:inline">
                            Kartların üzerindeki yıldızla sık kullanılanları özelleştirebilirsiniz
                        </span>
                    </div>

                    <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-4 gap-3.5 sm:gap-4">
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
                    <div className="rounded-3xl bg-white border-2 border-slate-200/90 shadow-sm overflow-hidden">
                        <button
                            type="button"
                            onClick={() => setShowOtherTools((v) => !v)}
                            className="w-full flex items-center justify-between gap-3 px-5 py-4 text-left hover:bg-slate-50/80 transition-colors cursor-pointer"
                        >
                            <div className="flex items-center gap-3 min-w-0">
                                <div className="p-2 rounded-xl bg-slate-100 text-slate-600 shrink-0">
                                    <FolderKanban className="h-5 w-5" />
                                </div>
                                <div className="min-w-0">
                                    <div className="flex items-center gap-2">
                                        <span className="font-bold text-sm sm:text-base text-slate-800">
                                            Diğer Araçlar & Yönetim
                                        </span>
                                        <span className="text-[11px] font-bold px-2 py-0.5 rounded-full bg-slate-100 text-slate-600 border border-slate-200">
                                            {secondaryTools.length} araç
                                        </span>
                                    </div>
                                    <p className="text-xs text-slate-500 truncate">
                                        Deneme havuzu, sunum/medya arşivleri, ayarlar ve daha az kullanılan araçlar
                                    </p>
                                </div>
                            </div>

                            <div className="flex items-center gap-2 shrink-0">
                                <span className="text-xs font-bold text-indigo-600 hidden sm:inline">
                                    {showOtherTools ? 'Gizle' : 'Tümünü Gör'}
                                </span>
                                <ChevronDown
                                    className={cn(
                                        'h-5 w-5 text-slate-500 transition-transform duration-200',
                                        showOtherTools && 'rotate-180 text-indigo-600'
                                    )}
                                />
                            </div>
                        </button>

                        {showOtherTools && (
                            <div className="px-5 pb-6 pt-3 border-t border-slate-100 bg-slate-50/60 space-y-6">
                                <div className="flex items-center justify-end">
                                    <button
                                        type="button"
                                        onClick={resetPinnedDefaults}
                                        className="inline-flex items-center gap-1.5 text-xs font-semibold text-slate-500 hover:text-indigo-600 transition-colors cursor-pointer"
                                    >
                                        <RotateCcw className="h-3.5 w-3.5" />
                                        Varsayılan düzene sıfırla
                                    </button>
                                </div>

                                {groupedSecondaryTools.map((group) => (
                                    <div key={group.category} className="space-y-3">
                                        <h3 className="text-xs font-black uppercase tracking-wider text-slate-500 px-1">
                                            {group.label}
                                        </h3>
                                        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4 gap-3">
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
