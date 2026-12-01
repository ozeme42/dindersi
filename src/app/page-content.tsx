
'use client';

import React, { useState, useEffect, useMemo } from 'react';
import { 
    Loader2, BookOpen, Shield, PenSquare, UserCog, 
    FileCog, FileQuestion, ClipboardList, ClipboardCheck, Scale, BarChart3, 
    ImageIcon, Settings, Trophy, DollarSign,  
    Gamepad2, LayoutGrid, Library, ArrowRight, LogOut, MonitorPlay,
    CheckCircle2, Layers, Sparkles, Search, X, ChevronDown,
    LogIn, UserPlus, Download, Youtube,
    MoreHorizontal, Globe, LayoutTemplate, Columns,
    Volume2, GraduationCap
} from 'lucide-react';
import { getCourseDisplayInfo, sortCoursesByPriority } from '@/lib/course-order';
import { useAuth } from '@/context/auth-context';
import { useRouter } from 'next/navigation';
import Link from 'next/link';
import Image from 'next/image';

// --- ELIFBA CURRICULUM ---
import { 
    DIYANET_SECTIONS, 
    DIYANET_ELIFBA_STAGES, 
    DiyanetSection, 
    ElifbaStage 
} from '@/lib/elifba-curriculum';
import { ElifbaStepPracticeDialog } from '@/components/elifba-step-practice-dialog';

// --- UTILS ---
import { cn } from '@/lib/utils';
// --- UI COMPONENTS ---
import { TeacherMainButtons } from '@/components/teacher-main-buttons';
import { DailyInspiration } from '@/components/daily-inspiration';
import { signOut } from 'firebase/auth';
import { auth } from '@/lib/firebase';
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
} from "@/components/ui/alert-dialog";
import { useToast } from '@/hooks/use-toast';

// --- TYPES ---
type PublicTopic = { id: string; title: string; hasYazilacaklarContent: boolean; hasOzetContent: boolean; hasFlowContent?: boolean };
type PublicUnit = { id: string; title: string; topics: PublicTopic[]; hasUnitOzet: boolean };
type PublicTopicWithOzet = PublicTopic & { hasOzetContent: boolean };
type PublicCourse = { id: string; title: string; units: PublicUnit[] };
export type PublicClass = { name: string; courses: PublicCourse[] };

// --- YARDIMCI FONKSİYONLAR ---
const formatGroupName = (name: string) => {
    if (!isNaN(parseInt(name))) {
        return `${name}. Sınıf`;
    }
    return name;
}

const getUnitTheme = (index: number) => {
    const themes = [
        { 
            name: 'emerald',
            headerFrom: 'from-emerald-500', headerTo: 'to-teal-600',
            ozetBg: 'bg-emerald-50', ozetBorder: 'border border-emerald-200', ozetText: 'text-emerald-700', ozetHoverBg: 'hover:bg-emerald-100', ozetHoverBorder: 'hover:border-emerald-300', ozetIconBg: 'bg-white', ozetIconText: 'text-emerald-600',
            topicBorder: 'border-2 border-emerald-200', topicText: 'text-emerald-800', topicHoverBg: 'hover:bg-emerald-50', topicHoverBorder: 'hover:border-emerald-400', topicIconHoverAccent: 'group-hover/card:bg-emerald-500 group-hover/card:border-emerald-500'
        },
        { 
            name: 'indigo',
            headerFrom: 'from-indigo-500', headerTo: 'to-blue-600',
            ozetBg: 'bg-indigo-50', ozetBorder: 'border border-indigo-200', ozetText: 'text-indigo-700', ozetHoverBg: 'hover:bg-indigo-100', ozetHoverBorder: 'hover:border-indigo-300', ozetIconBg: 'bg-white', ozetIconText: 'text-indigo-600',
            topicBorder: 'border-2 border-indigo-200', topicText: 'text-indigo-800', topicHoverBg: 'hover:bg-indigo-50', topicHoverBorder: 'hover:border-indigo-400', topicIconHoverAccent: 'group-hover/card:bg-indigo-500 group-hover/card:border-indigo-500'
        },
        { 
            name: 'amber',
            headerFrom: 'from-amber-400', headerTo: 'to-orange-500',
            ozetBg: 'bg-amber-50', ozetBorder: 'border border-amber-200', ozetText: 'text-amber-800', ozetHoverBg: 'hover:bg-amber-100', ozetHoverBorder: 'hover:border-amber-300', ozetIconBg: 'bg-white', ozetIconText: 'text-amber-600',
            topicBorder: 'border-2 border-amber-200', topicText: 'text-amber-800', topicHoverBg: 'hover:bg-amber-50', topicHoverBorder: 'hover:border-amber-400', topicIconHoverAccent: 'group-hover/card:bg-amber-500 group-hover/card:border-amber-500'
        },
        { 
            name: 'violet',
            headerFrom: 'from-violet-500', headerTo: 'to-purple-600',
            ozetBg: 'bg-violet-50', ozetBorder: 'border border-violet-200', ozetText: 'text-violet-700', ozetHoverBg: 'hover:bg-violet-100', ozetHoverBorder: 'hover:border-violet-300', ozetIconBg: 'bg-white', ozetIconText: 'text-violet-600',
            topicBorder: 'border-2 border-violet-200', topicText: 'text-violet-800', topicHoverBg: 'hover:bg-violet-50', topicHoverBorder: 'hover:border-violet-400', topicIconHoverAccent: 'group-hover/card:bg-violet-500 group-hover/card:border-violet-500'
        },
        { 
            name: 'cyan',
            headerFrom: 'from-cyan-500', headerTo: 'to-sky-600',
            ozetBg: 'bg-cyan-50', ozetBorder: 'border border-cyan-200', ozetText: 'text-cyan-700', ozetHoverBg: 'hover:bg-cyan-100', ozetHoverBorder: 'hover:border-cyan-300', ozetIconBg: 'bg-white', ozetIconText: 'text-cyan-600',
            topicBorder: 'border-2 border-cyan-200', topicText: 'text-cyan-800', topicHoverBg: 'hover:bg-cyan-50', topicHoverBorder: 'hover:border-cyan-400', topicIconHoverAccent: 'group-hover/card:bg-cyan-500 group-hover/card:border-cyan-500'
        },
    ];
    return themes[index % themes.length];
};

const MagnificentLightBackground = () => (
    <div className="fixed inset-0 z-0 pointer-events-none overflow-hidden bg-slate-50">
        <div className="absolute top-[-10%] left-[-10%] w-[800px] h-[800px] bg-emerald-50/40 rounded-full blur-[100px]" />
        <div className="absolute bottom-[-20%] right-[-10%] w-[600px] h-[600px] bg-indigo-50/40 rounded-full blur-[100px]" />
    </div>
);

// --- FOOTER ---
export const SiteFooter = () => {
  return (
    <footer className="w-full border-t border-slate-200 bg-white/90 backdrop-blur-md py-3 mt-auto relative z-20">
      <div className="container mx-auto px-4 flex flex-col md:flex-row items-center justify-between gap-4">
        <div className="flex flex-col md:flex-row md:items-center gap-0.5 md:gap-3 text-left">
          <span className="text-sm font-bold text-slate-700 tracking-tight whitespace-nowrap">
            Din Dersi Atölyesi
          </span>
          <span className="hidden md:inline text-slate-300">|</span>
          <span className="hidden sm:inline text-xs text-slate-500 font-medium whitespace-nowrap">
            © {new Date().getFullYear()} Tüm hakları saklıdır.
          </span>
        </div>

        <div className="flex flex-wrap items-center justify-center gap-2">
            <Link 
                href="/extra"
                className="group flex items-center gap-2 px-3 py-1.5 rounded-full bg-indigo-50 border border-indigo-100 hover:border-indigo-300 hover:bg-indigo-100 transition-all duration-300 shadow-sm focus-visible:ring-2 focus-visible:ring-indigo-500 focus-visible:outline-none"
            >
                <div className="flex items-center justify-center w-5 h-5 rounded-full bg-indigo-600 text-white group-hover:scale-110 transition-transform">
                    <MoreHorizontal className="w-3 h-3" />
                </div>
                <span className="text-xs font-bold text-indigo-800 whitespace-nowrap">
                    Diğer
                </span>
            </Link>

            <a 
                href="/dindersiatolyesi.apk"
                download="dindersiatolyesi.apk"
                className="group flex items-center gap-2 px-3 py-1.5 rounded-full bg-emerald-50 border border-emerald-100 hover:border-indigo-300 hover:bg-emerald-100 transition-all duration-300 shadow-sm focus-visible:ring-2 focus-visible:ring-emerald-500 focus-visible:outline-none"
                title="Android Uygulamasını İndir (APK)"
            >
                <div className="flex items-center justify-center w-5 h-5 rounded-full bg-emerald-600 text-white group-hover:scale-110 transition-transform">
                    <Download className="w-3 h-3" />
                </div>
                <span className="hidden md:inline text-xs font-bold text-emerald-800 whitespace-nowrap">
                    İndir
                </span>
            </a>

            <Link 
                href="https://t.me/dindersiatolyesi" 
                target="_blank" 
                rel="noopener noreferrer"
                className="group flex items-center gap-2 px-3 py-1.5 rounded-full bg-slate-50 border border-slate-200 hover:border-blue-300 hover:bg-blue-50 transition-all duration-300 shadow-sm focus-visible:ring-2 focus-visible:ring-blue-500 focus-visible:outline-none"
            >
                <div className="relative flex items-center justify-center w-5 h-5 rounded-full bg-[#24A1DE] text-white group-hover:scale-110 transition-transform">
                    <svg viewBox="0 0 24 24" fill="currentColor" className="w-2.5 h-2.5 ml-[-1px] mt-[0.5px]">
                        <path d="M11.944 0A12 12 0 0 0 0 12a12 12 0 0 0 12 12 12 12 0 0 0 12-12A12 12 0 0 0 11.944 0zm4.962 7.224c.1-.002.321.023.465.14a.506.506 0 0 1 .171.325c.016.093.036.306.02.472-.18 1.898-.962 6.502-1.36 8.627-.168.9-.499 1.201-.82 1.23-.696.065-1.225-.46-1.9-.902-1.056-.693-1.653-1.124-2.678-1.8-1.185-.78-.417-1.21.258-1.91.177-.184 3.247-2.977 3.307-3.23.007-.032.014-.15-.056-.212s-.174-.041-.249-.024c-.106.024-1.793 1.14-5.061 3.345-.48.33-.913.49-1.302.48-.428-.008-1.252-.241-1.865-.44-.752-.245-1.349-.374-1.297-.789.027-.216.325-.437.893-.663 3.498-1.524 5.83-2.529 6.998-3.014 3.332-1.386 4.025-1.627 4.476-1.635z"/>
                    </svg>
                </div>
                <span className="hidden md:inline text-xs font-bold text-slate-600 group-hover:text-[#24A1DE] transition-colors">
                    Telegram
                </span>
            </Link>

            <Link 
                href="https://youtube.com/@dindersiatolyesi?si=WGt1I87skOUh2X3x" 
                target="_blank" 
                rel="noopener noreferrer"
                className="group flex items-center gap-2 px-3 py-1.5 rounded-full bg-red-50 border border-red-100 hover:border-red-300 hover:bg-red-100 transition-all duration-300 shadow-sm focus-visible:ring-2 focus-visible:ring-red-500 focus-visible:outline-none"
            >
                <div className="flex items-center justify-center w-5 h-5 rounded-full bg-red-600 text-white group-hover:scale-110 transition-transform">
                    <Youtube className="w-3 h-3" />
                </div>
                <span className="hidden md:inline text-xs font-bold text-red-700 transition-colors">
                    YouTube
                </span>
            </Link>
        </div>
      </div>
    </footer>
  );
}

const LoggedInDashboard = ({ user }: { user: any }) => {
    const router = useRouter();
    const { toast } = useToast();

    if (user.role === 'student' && process.env.NEXT_PUBLIC_STATIC_BUILD !== 'true') {
        return null;
    }

    useEffect(() => {
        if (user.role === 'student' && process.env.NEXT_PUBLIC_STATIC_BUILD !== 'true') {
            router.replace('/student');
        }
    }, [user, router]);

    const handleLogout = async () => {
        try {
            await signOut(auth);
            toast({ title: "Başarılı", description: "Oturumunuz güvenli bir şekilde kapatıldı." });
            router.push('/login');
        } catch (error) {
            toast({ title: "Hata", description: "Çıkış yapılırken bir hata oluştu.", variant: "destructive" });
        }
    };

    const managementButtons = {
        superAdmin: { key: 'superAdmin', href: '/teacher/superadmin', title: 'Süper Admin', icon: <Shield />, color: "from-slate-700 to-slate-900" },
        activitiesTeacher: { key: 'activitiesTeacher', href: '/teacher/activities', title: 'Etkinlik Merkezi', icon: <Gamepad2 />, color: "from-rose-500 to-pink-600" },
        contentTeacher: { key: 'contentTeacher', href: "/teacher/content-creation", title: "İçerik Yönetimi", icon: <PenSquare />, color: "from-indigo-500 to-blue-600" },
        studioTeacher: { key: 'studioTeacher', href: '/teacher/ozetler', title: 'Ders Kitabı & Özet Stüdyosu', icon: <BookOpen />, color: "from-purple-600 to-emerald-600" },
        summariesTeacher: { key: 'summariesTeacher', href: '/teacher/ozetler', title: 'Ders Kitabı & Özet Stüdyosu', icon: <LayoutTemplate />, color: "from-purple-600 to-rose-600" },
        sourceTexts: { key: 'sourceTexts', href: '/teacher/ozetler?tab=source', title: 'Kaynak Metinler', icon: <BookOpen />, color: "from-teal-500 to-emerald-600" },
        extraPages: { key: 'extraPages', href: "/teacher/extra-pages", title: "Ekstra Sayfalar", icon: <Globe />, color: "from-cyan-500 to-blue-600" },
        studentsTeacher: { key: 'studentsTeacher', href: '/teacher/students', title: 'Öğrenci Yönetimi', icon: <UserCog />, color: "from-emerald-500 to-teal-600" },
        questionsTeacher: { key: 'questionsTeacher', href: '/teacher/questions', title: 'Soru Bankası', icon: <FileCog />, color: "from-amber-500 to-orange-600" },
        examQuestions: { key: 'examQuestions', href: '/teacher/exam-questions', title: 'Deneme Havuzu', icon: <FileQuestion />, color: "from-violet-500 to-purple-600" },
        activityDataBank: { key: 'activityDataBank', href: '/teacher/activity-data', title: 'Etkinlik Verileri', icon: <ClipboardList />, color: "from-cyan-500 to-sky-600" },
        exams: { key: 'exams', href: '/teacher/exams', title: 'Deneme Oluştur', icon: <ClipboardCheck />, color: "from-emerald-600 to-green-600" },
        evaluationScales: { key: 'evaluationScales', href: '/teacher/scales', title: 'Ölçekler', icon: <Scale />, color: "from-indigo-400 to-blue-500" },
        statsTeacher: { key: 'statsTeacher', href: '/teacher/stats', title: 'İstatistikler', icon: <BarChart3 />, color: "from-amber-400 to-orange-500" },
        imageLibrary: { key: 'imageLibrary', href: '/teacher/image-library', title: 'Görsel Arşivi', icon: <ImageIcon />, color: "from-rose-500 to-pink-600" },
        gameSettingsTeacher: { key: 'gameSettingsTeacher', href: '/teacher/game-settings', title: 'Oyun Ayarları', icon: <Settings />, color: "from-slate-500 to-gray-600" },
        leaderboard: { key: 'leaderboard', href: "/leaderboard", title: "Liderlik", icon: <Trophy />, color: "from-yellow-400 to-amber-500" },
        scoreEvents: { key: 'scoreEvents', href: '/teacher/score-events', title: 'Puan Hareketleri', icon: <DollarSign />, color: "from-teal-400 to-emerald-500" },
        veriEditoru: { key: 'veriEditoru', href: '/teacher/veri-editoru', title: 'Veri Editörü', icon: <Settings />, color: "from-slate-600 to-slate-800" },
        kavramPanosu: { key: 'kavramPanosu', href: '/teacher/smartboard/yazilacaklar', title: 'Kavram & Notlar Stüdyosu', icon: <Columns />, color: "from-amber-500 to-orange-600" },
        elifba: { key: 'elifba', href: '/elifba', title: 'İnteraktif Elifba & Dualar', icon: <Sparkles />, color: "from-emerald-500 to-teal-600" },
    };

    const getManagementButtons = () => {
        if (user.role === 'teacher') {
            return [managementButtons.activitiesTeacher, managementButtons.elifba, managementButtons.studioTeacher, managementButtons.kavramPanosu, managementButtons.studentsTeacher, managementButtons.leaderboard, managementButtons.evaluationScales];
        }
        const buttons = [
            managementButtons.activitiesTeacher, managementButtons.elifba, managementButtons.contentTeacher, managementButtons.studioTeacher, managementButtons.kavramPanosu, managementButtons.extraPages, managementButtons.studentsTeacher, managementButtons.questionsTeacher,
            managementButtons.examQuestions, managementButtons.activityDataBank, managementButtons.exams,
            managementButtons.evaluationScales, managementButtons.leaderboard, managementButtons.statsTeacher,
            managementButtons.imageLibrary, managementButtons.gameSettingsTeacher, managementButtons.scoreEvents,
            managementButtons.veriEditoru,
        ];
        if(user.role === 'superadmin') buttons.unshift(managementButtons.superAdmin);
        return buttons;
    }
  
  return (
    <div className="flex flex-col min-h-screen bg-slate-50 font-sans text-slate-900 selection:bg-indigo-100 relative">
      <main className="flex-1 container mx-auto p-4 sm:p-6 md:p-8 space-y-12 relative z-10">
         <div className="bg-white rounded-[2rem] p-8 border border-slate-200 shadow-sm relative overflow-hidden group">
             <div className="flex items-center gap-4 mb-6 relative z-10">
                 <div className="p-3 bg-indigo-100 rounded-2xl text-indigo-600">
                    <MonitorPlay className="h-6 w-6"/>
                 </div>
                 <div>
                    <h2 className="text-2xl font-bold text-slate-900 tracking-tight">Öğretmen Paneli</h2>
                    <p className="text-slate-500 text-sm font-medium">Hoşgeldiniz, {user.displayName}</p>
                 </div>
             </div>
             <div className="relative z-10"><TeacherMainButtons /></div>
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
                          <button className="block group h-full w-full focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-red-500 rounded-2xl">
                             <div className="h-full w-full rounded-2xl p-4 flex flex-col items-center justify-center text-center transition-all duration-300 border border-red-100 bg-red-50 hover:bg-red-100 hover:border-red-200">
                                 <div className="p-3 rounded-xl mb-3 transition-colors bg-red-500 shadow-sm text-white">
                                     <LogOut className="h-6 w-6" />
                                 </div>
                                 <h3 className="font-semibold text-sm text-red-800">Çıkış Yap</h3>
                             </div>
                          </button>
                    </AlertDialogTrigger>
                    <AlertDialogContent className="bg-white border-slate-200 text-slate-900 rounded-2xl">
                        <AlertDialogHeader><AlertDialogTitle>Oturumu Kapat</AlertDialogTitle><AlertDialogDescription>Çıkış yapmak istediğinize emin misiniz?</AlertDialogDescription></AlertDialogHeader>
                        <AlertDialogFooter>
                            <AlertDialogCancel className="rounded-lg font-medium">İptal</AlertDialogCancel>
                            <AlertDialogAction onClick={handleLogout} className="bg-red-600 hover:bg-red-700 text-white rounded-lg font-semibold">Çıkış Yap</AlertDialogAction>
                        </AlertDialogFooter>
                    </AlertDialogContent>
                </AlertDialog>
            </div>
        </div>
      </main>
      <SiteFooter />
    </div>
  );
};

const ManagementButton = ({ href, title, icon, gradient, onClick }: any) => {
    const content = (
        <div className="h-full w-full rounded-2xl p-4 flex flex-col items-center justify-center text-center transition-all duration-200 bg-white border border-slate-100 hover:border-slate-300 hover:shadow-md">
            <div className={cn("p-3 rounded-xl mb-3 shadow-sm text-white bg-gradient-to-br", gradient)}>
                {React.cloneElement(icon as React.ReactElement, { className: "h-6 w-6" })}
            </div>
            <h3 className="font-semibold text-sm text-slate-700 group-hover:text-slate-900 transition-colors">{title}</h3>
        </div>
    );
    return href ? 
        <Link href={href} className="block group h-full focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-indigo-500 rounded-2xl">{content}</Link> : 
        <button className="block group h-full w-full focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-indigo-500 rounded-2xl" onClick={onClick}>{content}</button>;
};

// --- ANA SAYFA (LOGGED OUT) ---
const LoggedOutPage = ({ classGroups }: { classGroups: PublicClass[] }) => {
    const [activeTab, setActiveTab] = useState<string>(classGroups && classGroups.length > 0 ? classGroups[0].name : "");
    const [activeCourseId, setActiveCourseId] = useState<string>("");
    const [selectedUnitId, setSelectedUnitId] = useState<string>("all");
    const [searchQuery, setSearchQuery] = useState<string>("");
    const [collapsedUnits, setCollapsedUnits] = useState<Record<string, boolean>>({});
    const [elifbaSectionId, setElifbaSectionId] = useState<'section1' | 'section2' | 'section3' | 'section4'>('section1');
    const [isPracticeDialogOpen, setIsPracticeDialogOpen] = useState<boolean>(false);
    const [selectedPracticeStageId, setSelectedPracticeStageId] = useState<string>('cuz1');

    useEffect(() => {
        if (typeof window !== 'undefined') {
            const params = new URLSearchParams(window.location.search);
            const tabParam = params.get('tab');
            const secParam = params.get('section');
            const practiceParam = params.get('practice');
            if (tabParam === 'elifba' || practiceParam) {
                setActiveTab('elifba');
            }
            if (secParam && ['section1', 'section2', 'section3', 'section4'].includes(secParam)) {
                setElifbaSectionId(secParam as any);
            }
            if (practiceParam) {
                setSelectedPracticeStageId(practiceParam);
                setIsPracticeDialogOpen(true);
            }
        }
    }, []);

    const activeClassData = useMemo(() => {
        if (activeTab === 'elifba') return null;
        return (classGroups || []).find(g => g.name === activeTab);
    }, [classGroups, activeTab]);

    const sortedCourses = useMemo(() => {
        if (!activeClassData || !activeClassData.courses) return [];
        return sortCoursesByPriority(activeClassData.courses);
    }, [activeClassData]);

    useEffect(() => {
        if (activeTab === 'elifba') return;
        setSelectedUnitId('all');
        setSearchQuery('');
        setCollapsedUnits({});
        if (sortedCourses.length > 0) {
            setActiveCourseId(sortedCourses[0].id);
        } else {
            setActiveCourseId("");
        }
    }, [sortedCourses, activeTab]);

    const activeCourseData = useMemo(() => {
        if (activeTab === 'elifba') return null;
        if (!activeClassData) return null;
        return activeClassData.courses.find(c => c.id === activeCourseId) || sortedCourses[0] || null;
    }, [activeClassData, activeCourseId, activeTab, sortedCourses]);

    const allSortedUnits = useMemo(() => {
        if (!activeCourseData?.units) return [];
        return [...activeCourseData.units].sort((a: PublicUnit, b: PublicUnit) =>
            (a.title || '').localeCompare(b.title || '', 'tr', { numeric: true })
        );
    }, [activeCourseData]);

    const normalizedQuery = searchQuery.trim().toLocaleLowerCase('tr');

    const visibleUnits = useMemo(() => {
        const base =
            selectedUnitId === 'all' || normalizedQuery
                ? allSortedUnits
                : allSortedUnits.filter((u) => u.id === selectedUnitId);

        if (!normalizedQuery) return base;

        return base
            .map((unit) => {
                const unitMatch = (unit.title || '').toLocaleLowerCase('tr').includes(normalizedQuery);
                const matchingTopics = (unit.topics || []).filter((t) =>
                    (t.title || '').toLocaleLowerCase('tr').includes(normalizedQuery)
                );
                if (unitMatch) return unit;
                if (matchingTopics.length > 0) return { ...unit, topics: matchingTopics };
                return null;
            })
            .filter((u): u is PublicUnit => u !== null);
    }, [allSortedUnits, selectedUnitId, normalizedQuery]);

    const elifbaStages = useMemo(() => {
        return DIYANET_ELIFBA_STAGES.filter(s => s.section === elifbaSectionId);
    }, [elifbaSectionId]);

    const currentElifbaSection = useMemo(() => {
        return DIYANET_SECTIONS.find(s => s.id === elifbaSectionId) || DIYANET_SECTIONS[0];
    }, [elifbaSectionId]);

    const toggleUnitCollapse = (unitId: string) => {
        setCollapsedUnits((prev) => ({ ...prev, [unitId]: !prev[unitId] }));
    };

    const activeCourseFull = getCourseDisplayInfo(activeCourseData?.title || '').full;
    const activeCourseShort = getCourseDisplayInfo(activeCourseData?.title || '').short || 'Ders';

    return (
        <div className="flex flex-col min-h-[100dvh] bg-gradient-to-b from-[#eff6ff] via-[#f7faff] to-[#eef2ff] font-sans text-slate-900 relative selection:bg-emerald-100 overflow-x-clip">
            {/* Ferah Pastel Arka Plan Işıkları */}
            <div className="fixed inset-0 pointer-events-none z-0 overflow-hidden">
                <div className="absolute -top-36 left-1/3 w-[520px] h-[360px] bg-emerald-200/35 rounded-full blur-[110px]" />
                <div className="absolute top-1/3 -right-28 w-[380px] h-[380px] bg-sky-200/35 rounded-full blur-[110px]" />
                <div className="absolute bottom-0 -left-24 w-[360px] h-[320px] bg-indigo-200/30 rounded-full blur-[100px]" />
            </div>

            {/* ════════ YAPIŞKAN ÜST BAR ════════ */}
            <header className="sticky top-0 z-40 w-full bg-white/85 backdrop-blur-2xl border-b border-slate-200/80 shadow-[0_2px_12px_-4px_rgba(15,23,42,0.06)]">
                <div className="w-full max-w-7xl mx-auto px-3.5 sm:px-6 lg:px-8 h-14 sm:h-16 flex items-center justify-between gap-2">
                    <Link href="/" className="flex items-center gap-2.5 sm:gap-3 min-w-0 group">
                        <div className="relative h-9 w-9 sm:h-11 sm:w-11 overflow-hidden rounded-xl sm:rounded-2xl shadow-sm border-2 border-slate-200/80 bg-white shrink-0">
                            <Image
                                src="/logo.png"
                                alt="Din Dersi Atölyesi Logo"
                                fill
                                priority
                                className="object-cover group-hover:scale-105 transition-transform duration-300"
                            />
                        </div>
                        <div className="min-w-0">
                            <h1 className="text-sm sm:text-xl font-headline font-black tracking-tight leading-tight truncate bg-clip-text text-transparent bg-gradient-to-r from-emerald-600 via-teal-600 to-indigo-700">
                                Din Dersi Atölyesi
                            </h1>
                            <p className="text-[10px] font-bold text-slate-500 uppercase tracking-widest hidden sm:block leading-tight">
                                Dijital Öğrenme Platformu
                            </p>
                        </div>
                    </Link>

                    <div className="flex items-center gap-1.5 sm:gap-2.5 shrink-0">
                        <Link
                            href="/login"
                            className="inline-flex items-center gap-1.5 px-3 sm:px-4 h-9 sm:h-10 rounded-xl bg-white hover:bg-slate-50 border-2 border-slate-200 border-b-[3px] border-b-slate-300 text-slate-700 font-extrabold text-xs sm:text-sm transition-all active:translate-y-[1px]"
                        >
                            <LogIn className="w-3.5 h-3.5 sm:w-4 sm:h-4 text-emerald-600 shrink-0" />
                            <span>Giriş</span>
                        </Link>
                        <Link
                            href="/register"
                            className="inline-flex items-center gap-1.5 px-3 sm:px-4 h-9 sm:h-10 rounded-xl bg-gradient-to-r from-emerald-500 to-teal-600 hover:brightness-105 border-2 border-emerald-600 border-b-[3px] border-b-emerald-800 text-white font-extrabold text-xs sm:text-sm shadow-sm transition-all active:translate-y-[1px]"
                        >
                            <UserPlus className="w-3.5 h-3.5 sm:w-4 sm:h-4 shrink-0" />
                            <span>Kayıt Ol</span>
                        </Link>
                    </div>
                </div>
            </header>

            <main className="flex-1 w-full max-w-7xl mx-auto px-3.5 sm:px-6 lg:px-8 pt-4 sm:pt-6 pb-16 space-y-4 sm:space-y-6 relative z-10">
                {/* ════════ KOMPAKT PREMİUM VİTRİN (HERO) ════════ */}
                <section className="relative rounded-3xl overflow-hidden border-2 border-emerald-300/40 border-b-[5px] border-b-indigo-950/50 bg-gradient-to-br from-emerald-600 via-teal-600 to-indigo-700 p-4 sm:p-6 shadow-[0_14px_34px_-12px_rgba(16,185,129,0.38)] text-white">
                    <div className="absolute -right-12 -top-12 w-56 h-56 rounded-full bg-white/10 blur-2xl pointer-events-none" />
                    <div className="absolute -left-10 -bottom-14 w-56 h-56 rounded-full bg-sky-300/15 blur-2xl pointer-events-none" />
                    <div className="relative z-10 flex flex-col lg:flex-row lg:items-center lg:justify-between gap-4 sm:gap-6">
                        <div className="space-y-1.5 sm:space-y-2 max-w-2xl">
                            <div className="inline-flex items-center gap-1.5 px-2.5 py-0.5 rounded-full bg-white/15 backdrop-blur-sm border border-white/25 text-[10px] sm:text-xs font-extrabold uppercase tracking-wider text-emerald-50">
                                <Sparkles className="w-3 h-3 text-amber-300" />
                                <span>5–8. Sınıf &amp; Diyanet Elifba</span>
                            </div>
                            <h2 className="text-lg sm:text-2xl lg:text-3xl font-headline font-black tracking-tight leading-snug">
                                Konu Özetleri, Eğitsel Oyunlar ve Adım Adım Kur&apos;an Tek Yerde
                            </h2>
                            <p className="text-emerald-50/90 text-xs sm:text-sm font-medium leading-relaxed">
                                Aşağıdan sınıfını ve dersini seçerek hemen özetlere ulaşabilir veya etkileşimli oyunlara katılabilirsin.
                            </p>
                        </div>

                        {/* Hızlı Aksiyon Kısayolları (Mobilde 2x2, Masaüstünde 4'lü) */}
                        <div className="grid grid-cols-2 sm:grid-cols-4 lg:grid-cols-2 xl:grid-cols-4 gap-2 sm:gap-2.5 shrink-0">
                            <Link
                                href="/oyunlar"
                                className="flex items-center gap-2 p-2.5 sm:px-3.5 sm:py-2.5 rounded-2xl bg-white/15 hover:bg-white/25 backdrop-blur-md border border-white/25 transition-all active:scale-95"
                            >
                                <div className="w-8 h-8 rounded-xl bg-amber-400 text-amber-950 flex items-center justify-center shrink-0 shadow-xs">
                                    <Gamepad2 className="w-4 h-4" />
                                </div>
                                <div className="min-w-0">
                                    <span className="text-xs font-black text-white block truncate leading-tight">Oyunlar</span>
                                    <span className="text-[10px] font-semibold text-emerald-100 block truncate">25+ Etkinlik</span>
                                </div>
                            </Link>

                            <button
                                type="button"
                                onClick={() => {
                                    setActiveTab('elifba');
                                    setElifbaSectionId('section1');
                                }}
                                className={cn(
                                    "flex items-center gap-2 p-2.5 sm:px-3.5 sm:py-2.5 rounded-2xl text-left backdrop-blur-md border transition-all active:scale-95",
                                    activeTab === 'elifba'
                                        ? "bg-white text-emerald-800 border-white shadow-md"
                                        : "bg-white/15 hover:bg-white/25 text-white border-white/25"
                                )}
                            >
                                <div className={cn("w-8 h-8 rounded-xl flex items-center justify-center shrink-0 shadow-xs", activeTab === 'elifba' ? "bg-emerald-500 text-white" : "bg-sky-400 text-sky-950")}>
                                    <GraduationCap className="w-4 h-4" />
                                </div>
                                <div className="min-w-0">
                                    <span className="text-xs font-black block truncate leading-tight">Elifba</span>
                                    <span className={cn("text-[10px] font-semibold block truncate", activeTab === 'elifba' ? "text-emerald-600" : "text-emerald-100")}>30 Adım</span>
                                </div>
                            </button>

                            <Link
                                href="/login"
                                className="flex items-center gap-2 p-2.5 sm:px-3.5 sm:py-2.5 rounded-2xl bg-white/15 hover:bg-white/25 backdrop-blur-md border border-white/25 transition-all active:scale-95"
                            >
                                <div className="w-8 h-8 rounded-xl bg-white text-indigo-700 flex items-center justify-center shrink-0 shadow-xs">
                                    <LogIn className="w-4 h-4" />
                                </div>
                                <div className="min-w-0">
                                    <span className="text-xs font-black text-white block truncate leading-tight">Öğrenci</span>
                                    <span className="text-[10px] font-semibold text-emerald-100 block truncate">Panele Gir</span>
                                </div>
                            </Link>

                            <Link
                                href="/extra"
                                className="flex items-center gap-2 p-2.5 sm:px-3.5 sm:py-2.5 rounded-2xl bg-white/15 hover:bg-white/25 backdrop-blur-md border border-white/25 transition-all active:scale-95"
                            >
                                <div className="w-8 h-8 rounded-xl bg-violet-400 text-violet-950 flex items-center justify-center shrink-0 shadow-xs">
                                    <BookOpen className="w-4 h-4" />
                                </div>
                                <div className="min-w-0">
                                    <span className="text-xs font-black text-white block truncate leading-tight">Diğer</span>
                                    <span className="text-[10px] font-semibold text-emerald-100 block truncate">Kaynaklar</span>
                                </div>
                            </Link>
                        </div>
                    </div>
                </section>

                {(!classGroups || classGroups.length === 0) ? (
                    <div className="text-center py-16 bg-white rounded-3xl border-2 border-dashed border-slate-300">
                        <div className="w-14 h-14 bg-slate-100 rounded-2xl flex items-center justify-center mx-auto mb-3">
                            <BookOpen className="h-7 w-7 text-slate-400" />
                        </div>
                        <p className="text-slate-800 font-extrabold text-base">Henüz içerik eklenmemiş.</p>
                        <p className="text-slate-500 text-xs sm:text-sm mt-1">Daha sonra tekrar kontrol edin.</p>
                    </div>
                ) : (
                    <>
                        {/* ════════ BİRLEŞİK DOKUNSAL FİLTRE KARTI ════════ */}
                        <section className="rounded-3xl bg-white border-2 border-slate-200/90 border-b-[5px] border-b-slate-300/80 p-3 sm:p-4 shadow-sm space-y-3">
                            {/* 1. Satır: Sınıf + Elifba Seçimi */}
                            <div className="flex items-center gap-1.5 sm:gap-2 overflow-x-auto no-scrollbar pb-0.5 sm:flex-wrap">
                                {classGroups.map((group) => {
                                    const isActive = activeTab === group.name;
                                    return (
                                        <button
                                            key={group.name}
                                            type="button"
                                            onClick={() => setActiveTab(group.name)}
                                            className={cn(
                                                "flex-shrink-0 inline-flex items-center gap-1.5 px-3 sm:px-4 py-2 rounded-xl sm:rounded-2xl font-extrabold text-xs sm:text-sm transition-all duration-150 border-2 border-b-[3px] sm:border-b-[4px] whitespace-nowrap active:translate-y-[1px]",
                                                isActive
                                                    ? "bg-gradient-to-r from-indigo-500 to-blue-600 border-indigo-600 border-b-blue-800 text-white shadow-sm"
                                                    : "bg-slate-50 text-slate-600 hover:bg-slate-100 hover:text-slate-900 border-slate-200 border-b-slate-300"
                                            )}
                                        >
                                            <Layers className="w-3.5 h-3.5 shrink-0" />
                                            <span>{formatGroupName(group.name)}</span>
                                        </button>
                                    );
                                })}
                                <button
                                    type="button"
                                    onClick={() => setActiveTab('elifba')}
                                    className={cn(
                                        "flex-shrink-0 inline-flex items-center gap-1.5 px-3 sm:px-4 py-2 rounded-xl sm:rounded-2xl font-extrabold text-xs sm:text-sm transition-all duration-150 border-2 border-b-[3px] sm:border-b-[4px] whitespace-nowrap active:translate-y-[1px]",
                                        activeTab === 'elifba'
                                            ? "bg-gradient-to-r from-emerald-500 to-teal-600 border-emerald-600 border-b-emerald-800 text-white shadow-sm"
                                            : "bg-emerald-50 text-emerald-700 hover:bg-emerald-100 border-emerald-200 border-b-emerald-300"
                                    )}
                                >
                                    <Sparkles className="w-3.5 h-3.5 shrink-0 text-amber-300" />
                                    <span>Elifba &amp; Kur&apos;an</span>
                                </button>
                            </div>

                            {/* 2. Satır: Ders (Din Kültürü -> Siyer -> Kur'an) veya Elifba Bölüm Sekmeleri */}
                            <div className="flex flex-wrap items-center gap-1.5 sm:gap-2 pt-1 border-t border-slate-100">
                                {activeTab === 'elifba' ? (
                                    DIYANET_SECTIONS.map((sec) => {
                                        const isSecActive = elifbaSectionId === sec.id;
                                        return (
                                            <button
                                                key={sec.id}
                                                type="button"
                                                onClick={() => setElifbaSectionId(sec.id)}
                                                className={cn(
                                                    "inline-flex items-center gap-1.5 px-2.5 sm:px-3.5 py-1.5 sm:py-2 rounded-xl sm:rounded-2xl font-extrabold text-[11px] sm:text-sm transition-all border-2 whitespace-nowrap",
                                                    isSecActive
                                                        ? "bg-emerald-50 border-emerald-400 text-emerald-800 shadow-xs"
                                                        : "bg-white border-slate-200 text-slate-600 hover:bg-slate-50"
                                                )}
                                            >
                                                <span>{sec.number}. Bölüm ({sec.stepRange[0]}-{sec.stepRange[1]})</span>
                                            </button>
                                        );
                                    })
                                ) : (
                                    sortedCourses.map((course) => {
                                        const isCourseActive = activeCourseData?.id === course.id;
                                        const { short, full } = getCourseDisplayInfo(course.title);
                                        return (
                                            <button
                                                key={course.id}
                                                type="button"
                                                onClick={() => {
                                                    setActiveCourseId(course.id);
                                                    setSelectedUnitId('all');
                                                    setSearchQuery('');
                                                    setCollapsedUnits({});
                                                }}
                                                title={full || course.title}
                                                className={cn(
                                                    "inline-flex items-center gap-1.5 px-2.5 sm:px-3.5 py-1.5 sm:py-2 rounded-xl sm:rounded-2xl font-extrabold text-[11px] sm:text-sm transition-all border-2 whitespace-nowrap",
                                                    isCourseActive
                                                        ? "bg-sky-50 border-sky-400 text-sky-800 shadow-xs"
                                                        : "bg-white border-slate-200 text-slate-600 hover:bg-slate-50"
                                                )}
                                            >
                                                <BookOpen className="w-3.5 h-3.5 shrink-0" />
                                                <span className="md:hidden">{short}</span>
                                                <span className="hidden md:inline">{full}</span>
                                            </button>
                                        );
                                    })
                                )}
                            </div>

                            {/* 3. Satır: Konu Arama + Hızlı Ünite Atlama Hapları */}
                            {activeTab !== 'elifba' && allSortedUnits.length > 0 && (
                                <div className="space-y-2.5 pt-1 border-t border-slate-100">
                                    <div className="relative flex items-center bg-slate-50 border-2 border-slate-200 focus-within:border-sky-400 focus-within:bg-white rounded-2xl px-3.5 py-2 transition-colors">
                                        <Search className="h-4 w-4 text-slate-400 mr-2.5 shrink-0" />
                                        <input
                                            type="text"
                                            value={searchQuery}
                                            onChange={(e) => setSearchQuery(e.target.value)}
                                            placeholder={`${activeCourseShort} içinde ünite veya konu ara...`}
                                            className="bg-transparent border-none outline-none w-full text-xs sm:text-sm font-semibold text-slate-900 placeholder-slate-400"
                                        />
                                        {searchQuery && (
                                            <button
                                                type="button"
                                                onClick={() => setSearchQuery('')}
                                                aria-label="Aramayı temizle"
                                                className="ml-1.5 p-1 rounded-full text-slate-400 hover:text-slate-700 hover:bg-slate-200 transition-colors"
                                            >
                                                <X className="h-3.5 w-3.5" />
                                            </button>
                                        )}
                                    </div>

                                    {!normalizedQuery && allSortedUnits.length > 1 && (
                                        <div className="flex items-center gap-1.5 overflow-x-auto no-scrollbar pb-0.5">
                                            <button
                                                type="button"
                                                onClick={() => setSelectedUnitId('all')}
                                                className={cn(
                                                    "flex-shrink-0 px-3 py-1.5 rounded-xl font-extrabold text-[11px] sm:text-xs border-2 transition-all whitespace-nowrap",
                                                    selectedUnitId === 'all'
                                                        ? "bg-sky-50 border-sky-400 text-sky-700"
                                                        : "bg-slate-50 border-slate-200 text-slate-600 hover:bg-slate-100"
                                                )}
                                            >
                                                Tümü ({allSortedUnits.length})
                                            </button>
                                            {allSortedUnits.map((unit, idx) => {
                                                const isSelected = selectedUnitId === unit.id;
                                                return (
                                                    <button
                                                        key={unit.id}
                                                        type="button"
                                                        onClick={() => {
                                                            setSelectedUnitId(unit.id);
                                                            setCollapsedUnits((prev) => ({ ...prev, [unit.id]: false }));
                                                        }}
                                                        className={cn(
                                                            "flex-shrink-0 px-3 py-1.5 rounded-xl font-extrabold text-[11px] sm:text-xs border-2 transition-all whitespace-nowrap",
                                                            isSelected
                                                                ? "bg-indigo-50 border-indigo-400 text-indigo-700"
                                                                : "bg-slate-50 border-slate-200 text-slate-600 hover:bg-slate-100"
                                                        )}
                                                    >
                                                        {idx + 1}. Ünite
                                                    </button>
                                                );
                                            })}
                                        </div>
                                    )}
                                </div>
                            )}
                        </section>

                        {/* ════════ İÇERİK ALANI ════════ */}
                        {activeTab === 'elifba' ? (
                            <div className="space-y-4 sm:space-y-5">
                                {/* Bölüm Tanıtım Kartı */}
                                <div className="p-4 sm:p-6 rounded-3xl bg-gradient-to-r from-emerald-600 via-teal-600 to-indigo-700 text-white shadow-md border-2 border-emerald-400/25 border-b-[5px] border-b-indigo-950/50 relative overflow-hidden">
                                    <div className="flex flex-col md:flex-row items-start md:items-center justify-between gap-4 relative z-10">
                                        <div className="flex items-start sm:items-center gap-3.5">
                                            <div className="w-11 h-11 sm:w-13 sm:h-13 rounded-2xl bg-white/20 backdrop-blur-md flex items-center justify-center border border-white/30 shrink-0">
                                                <GraduationCap className="w-6 h-6 text-amber-300" />
                                            </div>
                                            <div>
                                                <div className="flex flex-wrap items-center gap-2 mb-1">
                                                    <span className="px-2 py-0.5 rounded-full text-[10px] font-black uppercase tracking-wider bg-amber-400 text-amber-950">
                                                        Evde Kur&apos;an Öğreniyorum
                                                    </span>
                                                    <span className="text-emerald-100 text-[11px] font-bold">
                                                        Diyanet 30 Adım
                                                    </span>
                                                </div>
                                                <h3 className="text-lg sm:text-2xl font-headline font-black leading-tight">
                                                    {currentElifbaSection.title}
                                                </h3>
                                                <p className="text-emerald-50/90 text-xs sm:text-sm font-medium mt-0.5">
                                                    {currentElifbaSection.subtitle}
                                                </p>
                                            </div>
                                        </div>

                                        <div className="grid grid-cols-1 sm:grid-cols-3 gap-2 w-full md:w-auto shrink-0">
                                            <Link
                                                href="/elifba/macera"
                                                className="px-3.5 py-2.5 rounded-2xl bg-sky-400 hover:bg-sky-300 text-slate-950 font-black text-xs sm:text-sm shadow-sm flex items-center justify-center gap-1.5 transition-all active:scale-95"
                                            >
                                                <span>🗺️ Elifba Macerası</span>
                                            </Link>
                                            <button
                                                type="button"
                                                onClick={() => {
                                                    setSelectedPracticeStageId(elifbaStages[0]?.id || 'cuz1');
                                                    setIsPracticeDialogOpen(true);
                                                }}
                                                className="px-3.5 py-2.5 rounded-2xl bg-amber-400 hover:bg-amber-300 text-slate-950 font-black text-xs sm:text-sm shadow-sm flex items-center justify-center gap-1.5 transition-all active:scale-95"
                                            >
                                                <Gamepad2 className="w-4 h-4" />
                                                <span>Adım Çalışması</span>
                                            </button>
                                            <Link
                                                href="/elifba"
                                                className="px-3.5 py-2.5 rounded-2xl bg-white/15 hover:bg-white/25 text-white font-bold text-xs sm:text-sm border border-white/25 flex items-center justify-center gap-1.5 transition-all"
                                            >
                                                <Volume2 className="w-4 h-4 text-emerald-200" />
                                                <span>Elifba Portalı</span>
                                            </Link>
                                        </div>
                                    </div>
                                </div>

                                {/* Elifba Adım Kartları (Responsive Grid — Mobilde Tam Uyumlu) */}
                                <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4 sm:gap-5 items-start">
                                    {elifbaStages.map((stage, index) => {
                                        const theme = getUnitTheme(index);
                                        const cleanTitle = stage.title.replace(/^Adım \d+:\s*/, '');
                                        const isDualar = stage.id === 'dualar';
                                        const isQuran = stage.id === 'cuz';

                                        return (
                                            <div
                                                key={stage.id}
                                                className="bg-white rounded-3xl border-2 border-slate-200/90 border-b-[5px] border-b-slate-300/80 shadow-sm overflow-hidden flex flex-col transition-all duration-200"
                                            >
                                                <div className={cn("relative p-4 sm:p-5 bg-gradient-to-br text-white", theme.headerFrom, theme.headerTo)}>
                                                    <div className="flex items-center justify-between mb-1.5">
                                                        <span className="px-2.5 py-0.5 rounded-lg text-[10px] font-black uppercase tracking-wider bg-white/25 text-white border border-white/30">
                                                            ADIM {stage.stepNumber}
                                                        </span>
                                                        <span className="text-[11px] font-bold text-white/90">
                                                            {stage.itemCount > 0 ? `${stage.itemCount} Sesli Örnek` : 'Sure & Cüz'}
                                                        </span>
                                                    </div>
                                                    <h4 className="text-base sm:text-lg font-headline font-black leading-snug">
                                                        {cleanTitle}
                                                    </h4>
                                                </div>

                                                <div className="p-3 sm:p-4 flex flex-col gap-2 bg-[#f9fbff]">
                                                    <p className="text-xs sm:text-sm text-slate-600 font-medium leading-relaxed px-0.5">
                                                        {stage.description}
                                                    </p>

                                                    {!isQuran && (
                                                        <button
                                                            type="button"
                                                            onClick={() => {
                                                                setSelectedPracticeStageId(stage.id);
                                                                setIsPracticeDialogOpen(true);
                                                            }}
                                                            className="w-full py-2.5 px-3.5 rounded-2xl font-extrabold text-xs sm:text-sm bg-gradient-to-r from-amber-400 to-orange-500 hover:brightness-105 border-2 border-orange-500 border-b-[3px] border-b-orange-700 text-white shadow-xs flex items-center justify-between transition-all active:translate-y-[1px]"
                                                        >
                                                            <span className="flex items-center gap-2">
                                                                <Gamepad2 className="w-4 h-4 shrink-0" />
                                                                <span>Oyunla Çalış &amp; Pekiştir</span>
                                                            </span>
                                                            <Sparkles className="w-4 h-4 shrink-0" />
                                                        </button>
                                                    )}

                                                    <Link
                                                        href={
                                                            isDualar
                                                                ? "/elifba?tab=dua&mode=single"
                                                                : isQuran
                                                                    ? "/elifba?tab=classic"
                                                                    : `/elifba?unit=${stage.id}&mode=single`
                                                        }
                                                        className={cn(
                                                            "group/ozet flex items-center justify-between w-full py-2.5 px-3.5 rounded-2xl font-bold text-xs sm:text-sm transition-all",
                                                            theme.ozetBg, theme.ozetBorder, theme.ozetText, theme.ozetHoverBg
                                                        )}
                                                    >
                                                        <span className="flex items-center gap-2">
                                                            <Volume2 className="w-4 h-4 shrink-0" />
                                                            <span>Sesli Çalış &amp; Dinle</span>
                                                        </span>
                                                        <ArrowRight className="w-4 h-4 shrink-0" />
                                                    </Link>

                                                    <Link
                                                        href={
                                                            isDualar
                                                                ? "/elifba?tab=dua&mode=grid"
                                                                : isQuran
                                                                    ? "/elifba?tab=classic"
                                                                    : `/elifba?unit=${stage.id}&mode=grid`
                                                        }
                                                        className="group/card flex items-center justify-between p-2.5 px-3.5 rounded-2xl bg-white border-2 border-slate-200/80 border-b-[3px] border-b-slate-300/70 hover:bg-slate-50 transition-all"
                                                    >
                                                        <span className="flex items-center gap-2 text-xs sm:text-sm font-bold text-slate-700">
                                                            <LayoutGrid className="w-4 h-4 text-slate-500 shrink-0" />
                                                            <span>{isDualar ? "Tüm Namaz Duaları" : isQuran ? "Kur'an Okuma Portalı" : "Harf & Kelime Panosu"}</span>
                                                        </span>
                                                        <ArrowRight className="w-4 h-4 text-slate-400 group-hover/card:text-slate-700 shrink-0" />
                                                    </Link>
                                                </div>
                                            </div>
                                        );
                                    })}
                                </div>
                            </div>
                        ) : visibleUnits.length === 0 ? (
                            <div className="py-12 px-4 text-center rounded-3xl border-2 border-dashed border-slate-300 bg-white space-y-2">
                                <Search className="h-10 w-10 text-sky-400 mx-auto" />
                                <p className="text-slate-800 font-extrabold text-sm sm:text-base">
                                    Aramanızla eşleşen ünite veya konu bulunamadı.
                                </p>
                                {searchQuery && (
                                    <button
                                        type="button"
                                        onClick={() => setSearchQuery('')}
                                        className="px-4 py-1.5 rounded-xl bg-sky-50 text-sky-700 border border-sky-200 text-xs font-extrabold hover:bg-sky-100 transition-colors"
                                    >
                                        Aramayı Temizle
                                    </button>
                                )}
                            </div>
                        ) : (
                            <div
                                className={cn(
                                    "grid gap-4 sm:gap-5 items-start",
                                    visibleUnits.length === 1
                                        ? "grid-cols-1 max-w-2xl mx-auto"
                                        : visibleUnits.length === 2
                                            ? "grid-cols-1 md:grid-cols-2 max-w-5xl mx-auto"
                                            : "grid-cols-1 md:grid-cols-2 lg:grid-cols-3"
                                )}
                            >
                                {visibleUnits.map((unit) => {
                                    const originalIdx = allSortedUnits.findIndex((u) => u.id === unit.id);
                                    const displayIdx = originalIdx >= 0 ? originalIdx : 0;
                                    const theme = getUnitTheme(displayIdx);
                                    const sortedTopics = [...(unit.topics || [])].sort((a, b) =>
                                        (a.title || '').localeCompare(b.title || '', 'tr', { numeric: true })
                                    );
                                    const isCollapsed = !normalizedQuery && selectedUnitId === 'all' && !!collapsedUnits[unit.id];

                                    return (
                                        <div
                                            key={unit.id}
                                            className="bg-white rounded-3xl border-2 border-slate-200/90 border-b-[5px] border-b-slate-300/80 shadow-sm overflow-hidden flex flex-col transition-all duration-200"
                                        >
                                            <button
                                                type="button"
                                                onClick={() => {
                                                    if (selectedUnitId === 'all' && !normalizedQuery) {
                                                        toggleUnitCollapse(unit.id);
                                                    }
                                                }}
                                                className={cn(
                                                    "relative p-4 sm:p-5 bg-gradient-to-br text-white text-left w-full",
                                                    theme.headerFrom,
                                                    theme.headerTo
                                                )}
                                            >
                                                <div className="flex items-center justify-between mb-1.5 gap-2">
                                                    <span className="px-2.5 py-0.5 rounded-lg text-[10px] font-black uppercase tracking-wider bg-white/25 text-white border border-white/30">
                                                        {displayIdx + 1}. ÜNİTE
                                                    </span>
                                                    <div className="flex items-center gap-1.5">
                                                        <span className="text-[11px] font-bold text-white/90">
                                                            {sortedTopics.length} Konu
                                                        </span>
                                                        {selectedUnitId === 'all' && !normalizedQuery && (
                                                            <ChevronDown
                                                                className={cn(
                                                                    "w-4 h-4 text-white/90 transition-transform duration-200",
                                                                    isCollapsed && "-rotate-90"
                                                                )}
                                                            />
                                                        )}
                                                    </div>
                                                </div>
                                                <h3 className="text-base sm:text-lg font-headline font-black text-white leading-snug">
                                                    {unit.title}
                                                </h3>
                                            </button>

                                            {!isCollapsed && (
                                                <div className="p-2.5 sm:p-3.5 flex flex-col gap-2 bg-[#f9fbff]">
                                                    {unit.hasUnitOzet && !normalizedQuery && activeCourseData && (
                                                        <Link
                                                            href={`/ozetler/${activeCourseData.id}/${unit.id}`}
                                                            className={cn(
                                                                "group/ozet flex items-center justify-between p-3 rounded-2xl border-2 transition-all active:translate-y-[1px] min-h-[52px]",
                                                                theme.ozetBg, theme.ozetBorder, theme.ozetText, theme.ozetHoverBg
                                                            )}
                                                        >
                                                            <div className="flex items-center gap-2.5 min-w-0">
                                                                <div className={cn("w-9 h-9 rounded-xl flex items-center justify-center shrink-0 shadow-xs", theme.ozetIconBg, theme.ozetIconText)}>
                                                                    <BookOpen className="w-4 h-4" />
                                                                </div>
                                                                <span className="text-xs sm:text-sm font-black truncate">Ünite Özeti</span>
                                                            </div>
                                                            <ArrowRight className="w-4 h-4 shrink-0" />
                                                        </Link>
                                                    )}

                                                    {sortedTopics.length > 0 && activeCourseData ? (
                                                        sortedTopics.map((topic) => (
                                                            <Link
                                                                key={topic.id}
                                                                href={`/konu/${activeCourseData.id}/${unit.id}/${topic.id}?courseName=${encodeURIComponent(activeCourseFull)}&unitName=${encodeURIComponent(unit.title)}&topicName=${encodeURIComponent(topic.title)}`}
                                                                className="group/card flex items-center justify-between p-3 rounded-2xl bg-white border-2 border-slate-200/80 border-b-[3px] border-b-slate-300/70 hover:bg-slate-50 transition-all active:translate-y-[1px] min-h-[52px]"
                                                            >
                                                                <div className="flex-1 pr-2 min-w-0">
                                                                    <h4 className="text-xs sm:text-sm font-bold leading-snug text-slate-800 group-hover/card:text-slate-950 break-words">
                                                                        {topic.title}
                                                                    </h4>
                                                                    <div className="flex items-center gap-1.5 mt-0.5">
                                                                        {topic.hasOzetContent && (
                                                                            <span className="text-[10px] font-extrabold text-sky-600 bg-sky-50 border border-sky-200/80 px-1.5 rounded-md">
                                                                                Özet
                                                                            </span>
                                                                        )}
                                                                        {topic.hasYazilacaklarContent && (
                                                                            <span className="text-[10px] font-bold text-slate-500">
                                                                                Not &amp; Etkinlik
                                                                            </span>
                                                                        )}
                                                                    </div>
                                                                </div>
                                                                <div className={cn("flex-shrink-0 w-8 h-8 rounded-xl bg-slate-50 border border-slate-200 text-slate-400 flex items-center justify-center transition-colors group-hover/card:text-white", theme.topicIconHoverAccent)}>
                                                                    <ArrowRight className="h-4 w-4" />
                                                                </div>
                                                            </Link>
                                                        ))
                                                    ) : (
                                                        <div className="py-5 rounded-2xl border-2 border-dashed border-slate-200 bg-white text-slate-400 text-xs font-semibold text-center">
                                                            Bu üniteye henüz konu eklenmemiş.
                                                        </div>
                                                    )}
                                                </div>
                                            )}
                                        </div>
                                    );
                                })}
                            </div>
                        )}
                    </>
                )}

                {/* ════════ GÜNÜN İLHAMI ════════ */}
                <div className="pt-4 sm:pt-6 border-t border-slate-200/70 w-full relative z-10">
                    <DailyInspiration />
                </div>
            </main>

            {/* ══ ELİFBA İNTERAKTİF ADIM ÇALIŞMA & OYUN MODALI ══ */}
            <ElifbaStepPracticeDialog
                open={isPracticeDialogOpen}
                onOpenChange={setIsPracticeDialogOpen}
                initialStageId={selectedPracticeStageId}
                onSelectNextStage={(nextId) => setSelectedPracticeStageId(nextId)}
            />

            <SiteFooter />
        </div>
    );
};

export function PageContent({ classGroups }: { classGroups: PublicClass[] }) {
    const { user, loading } = useAuth();
    const router = useRouter();

    if (loading) {
        return (
            <div className="flex min-h-[100dvh] items-center justify-center bg-gradient-to-b from-[#eff6ff] via-[#f7faff] to-[#eef2ff]">
                <Loader2 className="h-10 w-10 animate-spin text-emerald-600" />
            </div>
        );
    }
    
    if (process.env.NEXT_PUBLIC_STATIC_BUILD === 'true') return <LoggedOutPage classGroups={classGroups || []} />;
    
    if (user) {
        return <LoggedInDashboard user={user} />;
    }
    
    return <LoggedOutPage classGroups={classGroups || []} />;
}
