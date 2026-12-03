'use client';

import React, { useEffect } from 'react';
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
} from 'lucide-react';

type ManagementTile = {
    key: string;
    href: string;
    title: string;
    icon: React.ReactElement<any>;
    color: string;
};

const ManagementButton = ({
    href,
    title,
    icon,
    gradient,
}: {
    href: string;
    title: string;
    icon: React.ReactElement<any>;
    gradient: string;
}) => {
    return (
        <Link
            href={href}
            className="block group h-full focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-indigo-500 rounded-2xl"
        >
            <div className="h-full w-full rounded-2xl p-4 flex flex-col items-center justify-center text-center transition-all duration-200 bg-white border border-slate-100 hover:border-slate-300 hover:shadow-md hover:-translate-y-0.5">
                <div className={cn('p-3 rounded-xl mb-3 shadow-sm text-white bg-gradient-to-br', gradient)}>
                    {React.cloneElement(icon, { className: 'h-6 w-6' })}
                </div>
                <h3 className="font-semibold text-sm text-slate-700 group-hover:text-slate-900 transition-colors">
                    {title}
                </h3>
            </div>
        </Link>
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
        superAdmin: { key: 'superAdmin', href: '/teacher/superadmin', title: 'Süper Admin', icon: <Shield />, color: 'from-slate-700 to-slate-900' },
        activitiesTeacher: { key: 'activitiesTeacher', href: '/teacher/activities', title: 'Etkinlik Merkezi', icon: <Gamepad2 />, color: 'from-rose-500 to-pink-600' },
        elifba: { key: 'elifba', href: '/elifba', title: 'İnteraktif Elifba & Dualar', icon: <Sparkles />, color: 'from-emerald-500 to-teal-600' },
        quranTracker: { key: 'quranTracker', href: '/teacher/quran-tracker', title: "Kur'an & Elifba Takip", icon: <BookCheck />, color: 'from-amber-500 to-orange-500' },
        contentTeacher: { key: 'contentTeacher', href: '/teacher/content-creation', title: 'İçerik Yönetimi', icon: <PenSquare />, color: 'from-indigo-500 to-blue-600' },
        studioTeacher: { key: 'studioTeacher', href: '/teacher/ozetler', title: 'Ders Kitabı & Özet Stüdyosu', icon: <BookOpen />, color: 'from-purple-600 to-emerald-600' },
        kavramPanosu: { key: 'kavramPanosu', href: '/teacher/smartboard/yazilacaklar', title: 'Kavram & Notlar Stüdyosu', icon: <Columns />, color: 'from-amber-500 to-orange-600' },
        presentation: { key: 'presentation', href: '/teacher/presentation', title: 'Sunum Stüdyosu', icon: <Presentation />, color: 'from-sky-500 to-blue-600' },
        extraPages: { key: 'extraPages', href: '/teacher/extra-pages', title: 'Ekstra Sayfalar', icon: <Globe />, color: 'from-cyan-500 to-blue-600' },
        studentsTeacher: { key: 'studentsTeacher', href: '/teacher/students', title: 'Öğrenci Yönetimi', icon: <UserCog />, color: 'from-emerald-500 to-teal-600' },
        guestStudents: { key: 'guestStudents', href: '/teacher/guest-students', title: 'Sanal Öğrenciler', icon: <Users />, color: 'from-cyan-500 to-sky-600' },
        questionsTeacher: { key: 'questionsTeacher', href: '/teacher/questions', title: 'Soru Bankası', icon: <FileCog />, color: 'from-amber-500 to-orange-600' },
        examQuestions: { key: 'examQuestions', href: '/teacher/exam-questions', title: 'Deneme Havuzu', icon: <FileQuestion />, color: 'from-violet-500 to-purple-600' },
        activityDataBank: { key: 'activityDataBank', href: '/teacher/activity-data', title: 'Etkinlik Verileri', icon: <ClipboardList />, color: 'from-cyan-500 to-sky-600' },
        exams: { key: 'exams', href: '/teacher/exams', title: 'Deneme Oluştur', icon: <ClipboardCheck />, color: 'from-emerald-600 to-green-600' },
        evaluationScales: { key: 'evaluationScales', href: '/teacher/scales', title: 'Ölçekler', icon: <Scale />, color: 'from-indigo-400 to-blue-500' },
        leaderboard: { key: 'leaderboard', href: '/leaderboard', title: 'Liderlik', icon: <Trophy />, color: 'from-yellow-400 to-amber-500' },
        statsTeacher: { key: 'statsTeacher', href: '/teacher/stats', title: 'İstatistikler', icon: <BarChart3 />, color: 'from-amber-400 to-orange-500' },
        imageLibrary: { key: 'imageLibrary', href: '/teacher/image-library', title: 'Görsel Arşivi', icon: <ImageIcon />, color: 'from-rose-500 to-pink-600' },
        videoLibrary: { key: 'videoLibrary', href: '/teacher/video-library', title: 'Video Arşivi', icon: <Video />, color: 'from-red-500 to-rose-600' },
        gameSettingsTeacher: { key: 'gameSettingsTeacher', href: '/teacher/game-settings', title: 'Oyun Ayarları', icon: <Settings />, color: 'from-slate-500 to-gray-600' },
        scoreEvents: { key: 'scoreEvents', href: '/teacher/score-events', title: 'Puan Hareketleri', icon: <DollarSign />, color: 'from-teal-400 to-emerald-500' },
        seasons: { key: 'seasons', href: '/teacher/seasons', title: 'Sezon Yönetimi', icon: <CalendarRange />, color: 'from-amber-600 to-orange-700' },
        veriEditoru: { key: 'veriEditoru', href: '/teacher/veri-editoru', title: 'Veri Editörü', icon: <Settings />, color: 'from-slate-600 to-slate-800' },
    };

    const getManagementButtons = (): ManagementTile[] => {
        if (user.role === 'teacher') {
            return [
                managementButtons.activitiesTeacher,
                managementButtons.elifba,
                managementButtons.quranTracker,
                managementButtons.studioTeacher,
                managementButtons.kavramPanosu,
                managementButtons.studentsTeacher,
                managementButtons.leaderboard,
                managementButtons.evaluationScales,
            ];
        }
        const buttons: ManagementTile[] = [
            managementButtons.activitiesTeacher,
            managementButtons.elifba,
            managementButtons.quranTracker,
            managementButtons.contentTeacher,
            managementButtons.studioTeacher,
            managementButtons.kavramPanosu,
            managementButtons.presentation,
            managementButtons.extraPages,
            managementButtons.studentsTeacher,
            managementButtons.guestStudents,
            managementButtons.questionsTeacher,
            managementButtons.examQuestions,
            managementButtons.activityDataBank,
            managementButtons.exams,
            managementButtons.evaluationScales,
            managementButtons.leaderboard,
            managementButtons.statsTeacher,
            managementButtons.imageLibrary,
            managementButtons.videoLibrary,
            managementButtons.gameSettingsTeacher,
            managementButtons.scoreEvents,
            managementButtons.seasons,
            managementButtons.veriEditoru,
        ];
        if (isSuperadmin) {
            buttons.unshift(managementButtons.superAdmin);
        }
        return buttons;
    };

    return (
        <div className="flex flex-col min-h-screen bg-slate-50 font-sans text-slate-900 selection:bg-indigo-100 relative">
            <main className="flex-1 container mx-auto p-4 sm:p-6 md:p-8 space-y-12 relative z-10">
                <div className="bg-white rounded-[2rem] p-6 sm:p-8 border border-slate-200 shadow-sm relative overflow-hidden group">
                    <div className="flex items-center gap-4 mb-6 relative z-10">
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
                    <div className="relative z-10">
                        <TeacherMainButtons />
                    </div>
                </div>

                <div className="space-y-6">
                    <div className="flex items-center gap-3 px-2">
                        <LayoutGrid className="text-indigo-500 h-6 w-6" />
                        <h2 className="text-xl font-bold text-slate-800 tracking-tight">Araçlar</h2>
                    </div>
                    <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-4 xl:grid-cols-5 gap-4 md:gap-6">
                        {getManagementButtons().map(({ key, href, title, icon, color }) => (
                            <ManagementButton key={key} href={href} title={title} icon={icon} gradient={color} />
                        ))}
                        <AlertDialog>
                            <AlertDialogTrigger asChild>
                                <button
                                    type="button"
                                    className="block group h-full w-full focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-red-500 rounded-2xl cursor-pointer"
                                >
                                    <div className="h-full w-full rounded-2xl p-4 flex flex-col items-center justify-center text-center transition-all duration-300 border border-red-100 bg-red-50 hover:bg-red-100 hover:border-red-200">
                                        <div className="p-3 rounded-xl mb-3 transition-colors bg-red-500 shadow-sm text-white">
                                            <LogOut className="h-6 w-6" />
                                        </div>
                                        <h3 className="font-semibold text-sm text-red-800">Çıkış Yap</h3>
                                    </div>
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
            </main>
        </div>
    );
}
