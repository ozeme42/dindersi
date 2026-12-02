'use client';

import Link from 'next/link';
import React, { useState } from 'react';
import {
    MonitorPlay,
    User,
    Users,
    Swords,
    ArrowRight,
    BrainCircuit,
    Settings,
    Trophy,
    GitBranch,
    Columns,
    LayoutTemplate,
    Package,
    Wind,
    UserCog,
    Lightbulb,
    Zap,
    Megaphone,
    Puzzle,
    Database,
    Loader2,
    FileText,
    Bomb,
} from 'lucide-react';
import { cn } from '@/lib/utils';
import { useToast } from '@/hooks/use-toast';
import { syncSmartboardDataToFilesAction } from './sync-actions';
import { TeacherShell } from '@/components/teacher-shell';
import { Button } from '@/components/ui/button';

type SmartboardToolCard = {
    key: string;
    href: string;
    title: string;
    description: string;
    icon: React.ElementType;
    gradient: string;
};

const COMPETITIONS: SmartboardToolCard[] = [
    {
        key: 'smartboard_bireysel',
        href: '/teacher/smartboard/bireysel',
        title: 'Bireysel Yarışma',
        description: 'Sanal öğrencilerin bireysel yarıştığı klasik tahta modu.',
        icon: User,
        gradient: 'from-indigo-500 to-blue-600',
    },
    {
        key: 'smartboard_takim',
        href: '/teacher/smartboard/takim',
        title: 'Takım Yarışması',
        description: 'Öğrencileri takımlara ayırıp grup halinde yarıştırın.',
        icon: Users,
        gradient: 'from-teal-500 to-emerald-600',
    },
    {
        key: 'smartboard_duello',
        href: '/teacher/smartboard/duello',
        title: 'Düello Yarışı',
        description: 'İki öğrenciyi veya takımı karşı karşıya yarıştırın.',
        icon: Swords,
        gradient: 'from-rose-500 to-red-600',
    },
    {
        key: 'saatli_bomba',
        href: '/oyunlar/saatli-bomba?from=smartboard&returnUrl=/teacher/smartboard',
        title: 'Saatli Bomba',
        description: 'Doğru kabloyu kes, bombayı patlamadan imha et.',
        icon: Bomb,
        gradient: 'from-red-500 to-orange-600',
    },
    {
        key: 'kavram_duellosu',
        href: '/teacher/smartboard/kavram-duellosu',
        title: 'Kavram Düellosu',
        description: 'Hızlı tempolu kavram ve refleks yarışması.',
        icon: BrainCircuit,
        gradient: 'from-fuchsia-500 to-purple-600',
    },
    {
        key: 'hizli_buton',
        href: '/teacher/smartboard/hizli-buton',
        title: 'Hızlı Buton',
        description: 'Butona ilk basan sözlü cevap hakkı kazanır.',
        icon: Zap,
        gradient: 'from-sky-500 to-blue-600',
    },
    {
        key: 'fetih_oyunu',
        href: '/teacher/smartboard/fetih-oyunu',
        title: 'Fetih Oyunu',
        description: 'Sorularla haritada ilerleyip kaleleri fethedin.',
        icon: GitBranch,
        gradient: 'from-emerald-500 to-teal-600',
    },
    {
        key: 'tornado',
        href: '/teacher/smartboard/tornado',
        title: 'Tornado',
        description: 'Rastgele puanlar, sürpriz kutular ve sorular.',
        icon: Wind,
        gradient: 'from-cyan-500 to-sky-600',
    },
    {
        key: 'kutu_ac',
        href: '/teacher/smartboard/kutu-ac',
        title: 'Kutu Aç',
        description: 'Kutuları açarak puan toplayın ve zirveye çıkın.',
        icon: Package,
        gradient: 'from-violet-500 to-purple-600',
    },
    {
        key: 'anlat_bakalim',
        href: '/teacher/smartboard/anlat-bakalim',
        title: 'Anlat Bakalım',
        description: 'Yasaklı kelimelere takılmadan kavramı anlatın.',
        icon: Megaphone,
        gradient: 'from-amber-500 to-orange-600',
    },
    {
        key: 'anagram_duvari',
        href: '/teacher/smartboard/anagram-duvari',
        title: 'Anagram Duvarı',
        description: 'Karışık harflerden doğru kavramları bulun.',
        icon: Puzzle,
        gradient: 'from-pink-500 to-rose-600',
    },
];

const PRESENTATIONS: SmartboardToolCard[] = [
    {
        key: 'toplu_test',
        href: '/teacher/smartboard/toplu-test',
        title: 'Toplu Soru Çözümü',
        description: 'Soruları tahtaya sırayla yansıtıp sınıfta çözün.',
        icon: FileText,
        gradient: 'from-indigo-500 to-blue-600',
    },
    {
        key: 'ozetler',
        href: '/teacher/ozetler',
        title: 'Özetler & İçerik',
        description: 'Konu özetlerini ve ders notlarını sınıfta sunun.',
        icon: LayoutTemplate,
        gradient: 'from-rose-500 to-pink-600',
    },
    {
        key: 'yazilacaklar',
        href: '/teacher/smartboard/yazilacaklar',
        title: 'Kavram Panosu',
        description: 'Kavramları ve ders notlarını sütunlara ayırın.',
        icon: Columns,
        gradient: 'from-amber-500 to-orange-600',
    },
    {
        key: 'sanal_tahta',
        href: '/teacher/smartboard/sanal-tahta',
        title: 'Sanal Tahta',
        description: 'Ders anlatımı için dijital beyaz tahta aracı.',
        icon: Lightbulb,
        gradient: 'from-sky-500 to-indigo-600',
    },
    {
        key: 'anlik_geri_bildirim',
        href: '/teacher/smartboard/anlik-geri-bildirim',
        title: 'Anlık Geri Bildirim',
        description: 'Sınıfın nabzını ölçmek için hızlı oylama başlatın.',
        icon: Zap,
        gradient: 'from-slate-600 to-slate-800',
    },
    {
        key: 'carkifelek',
        href: '/teacher/smartboard/carkifelek',
        title: 'Öğrenci Seçim Çarkı',
        description: 'Sanal öğrenci havuzundan rastgele seçim yapın.',
        icon: Trophy,
        gradient: 'from-amber-400 to-orange-500',
    },
];

function SmartboardCard({ card }: { card: SmartboardToolCard }) {
    const Icon = card.icon;
    return (
        <Link
            href={card.href}
            className="group bg-white rounded-3xl border-2 border-slate-200/90 border-b-[5px] border-b-slate-300/80 p-4 sm:p-5 flex flex-col justify-between gap-3 shadow-sm hover:border-sky-300 hover:-translate-y-0.5 active:translate-y-[1px] transition-all duration-150"
        >
            <div className="space-y-3">
                <div className="flex items-center justify-between">
                    <div
                        className={cn(
                            'w-11 h-11 rounded-2xl bg-gradient-to-br text-white flex items-center justify-center shadow-sm group-hover:scale-105 transition-transform',
                            card.gradient
                        )}
                    >
                        <Icon className="h-5 w-5" />
                    </div>
                    <span className="w-8 h-8 rounded-xl bg-slate-50 border border-slate-200 text-slate-400 group-hover:bg-sky-600 group-hover:border-sky-600 group-hover:text-white flex items-center justify-center transition-colors">
                        <ArrowRight className="h-4 w-4" />
                    </span>
                </div>
                <div>
                    <h3 className="font-headline font-black text-base text-slate-900 group-hover:text-sky-700 transition-colors">
                        {card.title}
                    </h3>
                    <p className="text-xs font-medium text-slate-500 mt-1 leading-relaxed line-clamp-2">
                        {card.description}
                    </p>
                </div>
            </div>
        </Link>
    );
}

export default function SmartboardPage() {
    const [isSyncing, setIsSyncing] = useState(false);
    const { toast } = useToast();

    const handleSyncToFiles = async () => {
        setIsSyncing(true);
        try {
            const res = await syncSmartboardDataToFilesAction();
            if (res.success) {
                toast({
                    title: 'Veriler Dosyalara Aktarıldı',
                    description: `${res.studentCount || 0} sanal öğrenci ve sınıflar önbelleğe kaydedildi.`,
                });
            } else {
                toast({
                    title: 'Senkronizasyon Hatası',
                    description: res.error || 'Bilinmeyen bir hata oluştu.',
                    variant: 'destructive',
                });
            }
        } catch (e: unknown) {
            toast({
                title: 'Hata',
                description: e instanceof Error ? e.message : 'İşlem sırasında hata oluştu.',
                variant: 'destructive',
            });
        } finally {
            setIsSyncing(false);
        }
    };

    return (
        <TeacherShell
            title="Akıllı Tahta Merkezi"
            subtitle="Sınıf içi yarışmalar, sunumlar ve tahta araçları"
            badge="Sınıf İçi"
            icon={<MonitorPlay className="h-5 w-5" />}
            rightActions={
                <Link
                    href="/teacher/smartboard/leaderboard"
                    className="inline-flex items-center gap-1.5 h-9 px-3.5 rounded-xl bg-amber-400 hover:bg-amber-500 text-slate-950 font-black text-xs border-2 border-amber-500 border-b-[3px] border-b-amber-700 shadow-sm transition-all"
                >
                    <Trophy className="w-3.5 h-3.5" />
                    <span>Sanal Liderlik</span>
                </Link>
            }
        >
            <div className="space-y-8">
                {/* Yarışmalar */}
                <section className="space-y-3">
                    <div className="flex items-center gap-2">
                        <span className="inline-flex items-center gap-1.5 px-3 py-1 rounded-xl bg-sky-100 text-sky-800 border border-sky-200 text-xs font-black uppercase tracking-wider">
                            <Trophy className="w-3.5 h-3.5" /> Yarışma Modları
                        </span>
                    </div>
                    <div className="grid grid-cols-1 sm:grid-cols-2 md:grid-cols-3 lg:grid-cols-4 gap-3.5">
                        {COMPETITIONS.map((card) => (
                            <SmartboardCard key={card.key} card={card} />
                        ))}
                    </div>
                </section>

                {/* Sunumlar & Araçlar */}
                <section className="space-y-3">
                    <div className="flex items-center gap-2">
                        <span className="inline-flex items-center gap-1.5 px-3 py-1 rounded-xl bg-rose-100 text-rose-800 border border-rose-200 text-xs font-black uppercase tracking-wider">
                            <MonitorPlay className="w-3.5 h-3.5" /> Sunumlar &amp; Tahta Araçları
                        </span>
                    </div>
                    <div className="grid grid-cols-1 sm:grid-cols-2 md:grid-cols-3 lg:grid-cols-4 gap-3.5">
                        {PRESENTATIONS.map((card) => (
                            <SmartboardCard key={card.key} card={card} />
                        ))}
                    </div>
                </section>

                {/* Alt Yönetim Çubuğu */}
                <section className="rounded-3xl bg-white border-2 border-slate-200/90 border-b-[5px] border-b-slate-300/80 p-4 flex flex-wrap items-center justify-between gap-3 shadow-sm">
                    <div className="flex flex-wrap items-center gap-2">
                        <Button asChild variant="outline" className="rounded-xl border-2 font-bold text-xs h-10">
                            <Link href="/teacher/guest-students">
                                <UserCog className="mr-1.5 h-4 w-4 text-sky-600" />
                                Sanal Öğrenciler
                            </Link>
                        </Button>
                        <Button asChild variant="outline" className="rounded-xl border-2 font-bold text-xs h-10">
                            <Link href="/teacher/game-settings">
                                <Settings className="mr-1.5 h-4 w-4 text-indigo-600" />
                                Oyun Ayarları
                            </Link>
                        </Button>
                    </div>

                    <Button
                        onClick={handleSyncToFiles}
                        disabled={isSyncing}
                        variant="outline"
                        className="rounded-xl border-2 border-sky-200 bg-sky-50 hover:bg-sky-100 text-sky-800 font-extrabold text-xs h-10 cursor-pointer"
                    >
                        {isSyncing ? (
                            <Loader2 className="mr-1.5 h-4 w-4 animate-spin" />
                        ) : (
                            <Database className="mr-1.5 h-4 w-4" />
                        )}
                        {isSyncing ? 'Aktarılıyor...' : 'Sanal Öğrencileri Dosyaya Eşitle'}
                    </Button>
                </section>
            </div>
        </TeacherShell>
    );
}
