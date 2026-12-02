'use client';

import React, { useState, useMemo } from 'react';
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
    LogOut,
    MonitorPlay,
    Sparkles,
    Search,
    X,
    Columns,
    Globe,
    Users,
    Video,
    Presentation,
    CalendarRange,
    FileText,
    GraduationCap,
} from 'lucide-react';

type ToolItem = {
    key: string;
    href: string;
    title: string;
    description: string;
    icon: React.ElementType;
    gradient: string;
    category: 'classroom' | 'content' | 'admin';
    superadminOnly?: boolean;
};

const ALL_TEACHER_TOOLS: ToolItem[] = [
    // Sınıf, Öğrenci & Ölçme
    {
        key: 'students',
        href: '/teacher/students',
        title: 'Öğrenci Yönetimi',
        description: 'Sınıf listesi, yeni öğrenci ekleme ve onay işlemleri',
        icon: UserCog,
        gradient: 'from-emerald-500 to-teal-600',
        category: 'classroom',
    },
    {
        key: 'guestStudents',
        href: '/teacher/guest-students',
        title: 'Sanal / Misafir Öğrenciler',
        description: 'Akıllı tahta yarışmaları için hızlı sınıf listeleri',
        icon: Users,
        gradient: 'from-cyan-500 to-sky-600',
        category: 'classroom',
    },
    {
        key: 'exams',
        href: '/teacher/exams',
        title: 'Deneme & Ödev Oluştur',
        description: 'Sınıflara online deneme ve test görevleri atayın',
        icon: ClipboardCheck,
        gradient: 'from-emerald-600 to-green-600',
        category: 'classroom',
    },
    {
        key: 'examQuestions',
        href: '/teacher/exam-questions',
        title: 'Deneme Soru Havuzu',
        description: 'Deneme sınavlarına özel soruları yönetin',
        icon: FileQuestion,
        gradient: 'from-violet-500 to-purple-600',
        category: 'classroom',
    },
    {
        key: 'scales',
        href: '/teacher/scales',
        title: 'Değerlendirme Ölçekleri',
        description: 'Kazanım, sure/dua ve performans ölçekleri',
        icon: Scale,
        gradient: 'from-indigo-500 to-blue-600',
        category: 'classroom',
    },
    {
        key: 'stats',
        href: '/teacher/stats',
        title: 'İstatistik & Raporlar',
        description: 'Öğrenci konu ilerleme ve başarı analizleri',
        icon: BarChart3,
        gradient: 'from-amber-500 to-orange-500',
        category: 'classroom',
    },
    {
        key: 'scoreEvents',
        href: '/teacher/score-events',
        title: 'Puan Hareketleri',
        description: 'Öğrencilerin kazandığı tüm XP kayıtlarını inceleyin',
        icon: DollarSign,
        gradient: 'from-teal-500 to-emerald-600',
        category: 'classroom',
    },
    {
        key: 'leaderboard',
        href: '/leaderboard',
        title: 'Liderlik Tablosu',
        description: 'Sınıf ve okul puan sıralamalarını görüntüleyin',
        icon: Trophy,
        gradient: 'from-yellow-500 to-amber-600',
        category: 'classroom',
    },

    // İçerik & Ders Stüdyoları
    {
        key: 'elifba',
        href: '/elifba',
        title: 'İnteraktif Elifba & Dualar',
        description: 'Sesli 28 ders ve 8 namaz duası çalışma ekranı',
        icon: Sparkles,
        gradient: 'from-emerald-500 to-teal-600',
        category: 'content',
    },
    {
        key: 'ozetler',
        href: '/teacher/ozetler',
        title: 'Ders Kitabı & Özet Stüdyosu',
        description: 'Konu özetleri, kaynak metinler ve AI özet üretimi',
        icon: BookOpen,
        gradient: 'from-purple-600 to-indigo-600',
        category: 'content',
    },
    {
        key: 'kavramPanosu',
        href: '/teacher/smartboard/yazilacaklar',
        title: 'Kavram & Notlar Panosu',
        description: 'Bilgi kartları, yazılacaklar ve kavram tanımları',
        icon: Columns,
        gradient: 'from-amber-500 to-orange-600',
        category: 'content',
    },
    {
        key: 'presentation',
        href: '/teacher/presentation',
        title: 'Sunum Stüdyosu',
        description: 'Ders içi tam ekran slayt ve özet sunum aracı',
        icon: Presentation,
        gradient: 'from-sky-500 to-blue-600',
        category: 'content',
    },
    {
        key: 'questions',
        href: '/teacher/questions',
        title: 'Soru Bankası',
        description: 'Oyunlar ve konular için test sorularını düzenleyin',
        icon: FileCog,
        gradient: 'from-orange-500 to-rose-500',
        category: 'content',
    },
    {
        key: 'activityData',
        href: '/teacher/activity-data',
        title: 'Etkinlik Verileri',
        description: 'Kavram eşleştirme, cümle kurma ve kelime havuzları',
        icon: ClipboardList,
        gradient: 'from-cyan-500 to-blue-600',
        category: 'content',
    },
    {
        key: 'contentCreation',
        href: '/teacher/content-creation',
        title: 'Müfredat & İçerik Yönetimi',
        description: 'Sınıf, ders, ünite ve konu yapısını yönetin',
        icon: PenSquare,
        gradient: 'from-indigo-500 to-violet-600',
        category: 'content',
    },
    {
        key: 'sourceTexts',
        href: '/teacher/ozetler?tab=source',
        title: 'Kaynak Metinler',
        description: 'Müfredat kaynak metinlerini düzenleyin',
        icon: FileText,
        gradient: 'from-teal-500 to-cyan-600',
        category: 'content',
    },
    {
        key: 'imageLibrary',
        href: '/teacher/image-library',
        title: 'Görsel Arşivi',
        description: 'Klasörlü ders ve soru görsellerini yönetin',
        icon: ImageIcon,
        gradient: 'from-rose-500 to-pink-600',
        category: 'content',
    },
    {
        key: 'videoLibrary',
        href: '/teacher/video-library',
        title: 'Video Kütüphanesi',
        description: 'Konulara bağlı ders videolarını ekleyin',
        icon: Video,
        gradient: 'from-red-500 to-rose-600',
        category: 'content',
    },
    {
        key: 'extraPages',
        href: '/teacher/extra-pages',
        title: 'Ekstra Sayfalar',
        description: 'Özel HTML çalışma ve bilgi sayfaları yayınlayın',
        icon: Globe,
        gradient: 'from-sky-600 to-indigo-600',
        category: 'content',
    },

    // Ayarlar & Sistem Yönetimi
    {
        key: 'gameSettings',
        href: '/teacher/game-settings',
        title: 'Oyun & Süre Ayarları',
        description: 'Soru süreleri ve oyun kurallarını yapılandırın',
        icon: Settings,
        gradient: 'from-slate-600 to-slate-800',
        category: 'admin',
    },
    {
        key: 'seasons',
        href: '/teacher/seasons',
        title: 'Sezon Yönetimi',
        description: 'Liderlik sezonlarını arşivleyin ve yenileyin',
        icon: CalendarRange,
        gradient: 'from-amber-600 to-orange-700',
        category: 'admin',
        superadminOnly: true,
    },
    {
        key: 'veriEditoru',
        href: '/teacher/veri-editoru',
        title: 'Statik Veri Editörü',
        description: 'JSON müfredat ve statik önbellek eşitleme',
        icon: Gamepad2,
        gradient: 'from-slate-700 to-slate-900',
        category: 'admin',
        superadminOnly: true,
    },
    {
        key: 'superadmin',
        href: '/teacher/superadmin',
        title: 'Süper Admin Konsolu',
        description: 'Okullar, öğretmenler ve platform geneli yönetim',
        icon: Shield,
        gradient: 'from-slate-800 to-slate-950',
        category: 'admin',
        superadminOnly: true,
    },
];

const CATEGORY_LABELS: { id: 'all' | 'classroom' | 'content' | 'admin'; label: string }[] = [
    { id: 'all', label: 'Tüm Araçlar' },
    { id: 'classroom', label: 'Sınıf, Öğrenci & Ölçme' },
    { id: 'content', label: 'Ders & İçerik Stüdyoları' },
    { id: 'admin', label: 'Ayarlar & Yönetim' },
];

export function TeacherDashboardView({ user }: { user: { displayName?: string | null; role?: string; schoolName?: string } }) {
    const router = useRouter();
    const { toast } = useToast();
    const [searchQuery, setSearchQuery] = useState('');
    const [activeCategory, setActiveCategory] = useState<'all' | 'classroom' | 'content' | 'admin'>('all');

    const isSuperadmin = user?.role === 'superadmin';
    const isAuthorizedTeacher = user?.role === 'teacher' || isSuperadmin;

    React.useEffect(() => {
        if (!isAuthorizedTeacher && process.env.NEXT_PUBLIC_STATIC_BUILD !== 'true') {
            router.replace(user?.role === 'student' ? '/student' : '/');
        }
    }, [isAuthorizedTeacher, user?.role, router]);

    if (!isAuthorizedTeacher && process.env.NEXT_PUBLIC_STATIC_BUILD !== 'true') {
        return null;
    }

    const visibleTools = useMemo(() => {
        const normalized = searchQuery.trim().toLocaleLowerCase('tr');
        return ALL_TEACHER_TOOLS.filter((tool) => {
            if (tool.superadminOnly && !isSuperadmin) return false;
            if (activeCategory !== 'all' && tool.category !== activeCategory) return false;
            if (!normalized) return true;
            return (
                tool.title.toLocaleLowerCase('tr').includes(normalized) ||
                tool.description.toLocaleLowerCase('tr').includes(normalized)
            );
        });
    }, [isSuperadmin, activeCategory, searchQuery]);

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

    return (
        <div className="flex flex-col min-h-[100dvh] bg-gradient-to-b from-[#eff6ff] via-[#f7faff] to-[#eef2ff] font-sans text-slate-900 relative overflow-x-clip">
            {/* Ferah Pastel Arka Plan Işıkları */}
            <div className="fixed inset-0 pointer-events-none z-0 overflow-hidden">
                <div className="absolute -top-36 left-1/3 w-[520px] h-[360px] bg-sky-200/45 rounded-full blur-[110px]" />
                <div className="absolute top-1/3 -right-28 w-[380px] h-[380px] bg-indigo-200/35 rounded-full blur-[110px]" />
                <div className="absolute bottom-0 -left-24 w-[360px] h-[320px] bg-emerald-200/30 rounded-full blur-[100px]" />
            </div>

            {/* Sticky Üst Bar */}
            <header className="sticky top-0 z-40 w-full bg-white/85 backdrop-blur-2xl border-b border-slate-200/80 shadow-[0_2px_12px_-4px_rgba(15,23,42,0.06)]">
                <div className="w-full max-w-7xl mx-auto px-3.5 sm:px-6 lg:px-8 h-16 flex items-center justify-between gap-3">
                    <div className="flex items-center gap-3 min-w-0">
                        <div className="w-10 h-10 rounded-xl bg-gradient-to-br from-sky-500 to-indigo-600 flex items-center justify-center text-white shadow-sm shrink-0">
                            <MonitorPlay className="h-5 w-5" />
                        </div>
                        <div className="min-w-0">
                            <div className="flex items-center gap-2">
                                <h1 className="font-headline font-black text-base sm:text-lg text-slate-900 truncate">
                                    Öğretmen Çalışma Merkezi
                                </h1>
                                <span className="hidden sm:inline-flex items-center gap-1 px-2 py-0.5 rounded-lg text-[10px] font-black bg-sky-50 text-sky-700 border border-sky-200 uppercase">
                                    <GraduationCap className="w-3 h-3" />
                                    {isSuperadmin ? 'Süper Admin' : 'Öğretmen'}
                                </span>
                            </div>
                            <p className="text-xs font-semibold text-slate-500 truncate">
                                Hoş geldiniz, {user?.displayName || 'Öğretmen'}
                                {user?.schoolName ? ` • ${user.schoolName}` : ''}
                            </p>
                        </div>
                    </div>

                    <div className="flex items-center gap-2 shrink-0">
                        <Link
                            href="/oyunlar"
                            className="hidden sm:inline-flex items-center gap-1.5 h-9 px-3.5 rounded-xl bg-white hover:bg-slate-50 border-2 border-slate-200 border-b-[3px] border-b-slate-300 text-slate-700 font-extrabold text-xs transition-all"
                        >
                            <Gamepad2 className="w-3.5 h-3.5 text-sky-600" />
                            <span>Oyun Vitrini</span>
                        </Link>

                        <AlertDialog>
                            <AlertDialogTrigger asChild>
                                <button
                                    type="button"
                                    className="inline-flex items-center gap-1.5 h-9 px-3.5 rounded-xl bg-rose-50 hover:bg-rose-100 border-2 border-rose-200 border-b-[3px] border-b-rose-300 text-rose-700 font-extrabold text-xs transition-all cursor-pointer active:translate-y-[1px]"
                                >
                                    <LogOut className="w-3.5 h-3.5" />
                                    <span className="hidden sm:inline">Çıkış Yap</span>
                                </button>
                            </AlertDialogTrigger>
                            <AlertDialogContent className="bg-white border-slate-200 text-slate-900 rounded-3xl">
                                <AlertDialogHeader>
                                    <AlertDialogTitle>Oturumu Kapat</AlertDialogTitle>
                                    <AlertDialogDescription>
                                        Öğretmen panelinden çıkış yapmak istediğinize emin misiniz?
                                    </AlertDialogDescription>
                                </AlertDialogHeader>
                                <AlertDialogFooter>
                                    <AlertDialogCancel className="rounded-xl font-bold">İptal</AlertDialogCancel>
                                    <AlertDialogAction
                                        onClick={handleLogout}
                                        className="bg-rose-600 hover:bg-rose-700 text-white rounded-xl font-bold"
                                    >
                                        Çıkış Yap
                                    </AlertDialogAction>
                                </AlertDialogFooter>
                            </AlertDialogContent>
                        </AlertDialog>
                    </div>
                </div>
            </header>

            <main className="flex-1 w-full max-w-7xl mx-auto px-3.5 sm:px-6 lg:px-8 py-5 sm:py-7 space-y-7 relative z-10">
                {/* 1. Hızlı Ders & Sınıf Başlatıcıları */}
                <section className="space-y-3">
                    <div className="flex items-center justify-between">
                        <h2 className="font-headline font-black text-base sm:text-lg text-slate-800">
                            Hızlı Başlat
                        </h2>
                        <span className="text-xs font-semibold text-slate-500">
                            Sınıf içi aktif ders araçları
                        </span>
                    </div>
                    <TeacherMainButtons />
                </section>

                {/* 2. Tüm Yönetim & İçerik Araçları */}
                <section className="space-y-4">
                    <div className="rounded-3xl bg-white border-2 border-slate-200/90 border-b-[5px] border-b-slate-300/80 p-3.5 sm:p-4 shadow-sm flex flex-col md:flex-row md:items-center justify-between gap-3">
                        <div className="flex items-center gap-1.5 overflow-x-auto pb-1 md:pb-0 no-scrollbar">
                            {CATEGORY_LABELS.map((cat) => (
                                <button
                                    key={cat.id}
                                    type="button"
                                    onClick={() => setActiveCategory(cat.id)}
                                    className={cn(
                                        'px-3 py-1.5 rounded-xl text-xs font-extrabold whitespace-nowrap border-2 border-b-[3px] transition-all cursor-pointer shrink-0',
                                        activeCategory === cat.id
                                            ? 'bg-gradient-to-r from-sky-500 to-indigo-600 border-sky-600 border-b-blue-800 text-white shadow-sm'
                                            : 'bg-white border-slate-200 border-b-slate-300 text-slate-600 hover:bg-slate-50 hover:text-slate-900'
                                    )}
                                >
                                    {cat.label}
                                </button>
                            ))}
                        </div>

                        <div className="relative w-full md:w-64 flex items-center bg-slate-50 border-2 border-slate-200 focus-within:border-sky-400 focus-within:bg-white rounded-xl px-3 py-1.5 transition-colors">
                            <Search className="h-4 w-4 text-slate-400 mr-2 shrink-0" />
                            <input
                                type="text"
                                value={searchQuery}
                                onChange={(e) => setSearchQuery(e.target.value)}
                                placeholder="Araç veya modül ara..."
                                className="bg-transparent border-none outline-none w-full text-xs font-semibold text-slate-900 placeholder-slate-400"
                            />
                            {searchQuery && (
                                <button
                                    type="button"
                                    onClick={() => setSearchQuery('')}
                                    aria-label="Aramayı temizle"
                                    className="ml-1 text-slate-400 hover:text-slate-700 cursor-pointer"
                                >
                                    <X className="h-3.5 w-3.5" />
                                </button>
                            )}
                        </div>
                    </div>

                    {visibleTools.length === 0 ? (
                        <div className="py-12 px-4 text-center rounded-3xl border-2 border-dashed border-slate-300 bg-white">
                            <p className="text-sm font-extrabold text-slate-700">
                                Aramanızla eşleşen öğretmen aracı bulunamadı.
                            </p>
                        </div>
                    ) : (
                        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4 gap-3 sm:gap-4">
                            {visibleTools.map((tool) => {
                                const Icon = tool.icon;
                                return (
                                    <Link
                                        key={tool.key}
                                        href={tool.href}
                                        className="group bg-white rounded-2xl border-2 border-slate-200/90 border-b-[4px] border-b-slate-300/80 p-4 flex items-start gap-3.5 shadow-sm hover:border-sky-300 hover:-translate-y-0.5 active:translate-y-[1px] transition-all duration-150"
                                    >
                                        <div
                                            className={cn(
                                                'w-11 h-11 rounded-xl bg-gradient-to-br text-white flex items-center justify-center shadow-sm shrink-0 group-hover:scale-105 transition-transform',
                                                tool.gradient
                                            )}
                                        >
                                            <Icon className="h-5 w-5" />
                                        </div>
                                        <div className="min-w-0 flex-1">
                                            <h3 className="font-extrabold text-sm text-slate-900 group-hover:text-sky-700 transition-colors leading-snug">
                                                {tool.title}
                                            </h3>
                                            <p className="text-xs font-medium text-slate-500 mt-1 line-clamp-2 leading-relaxed">
                                                {tool.description}
                                            </p>
                                        </div>
                                    </Link>
                                );
                            })}
                        </div>
                    )}
                </section>
            </main>
        </div>
    );
}
