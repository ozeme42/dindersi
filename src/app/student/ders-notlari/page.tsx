'use client';

import React, { useState, useEffect, useMemo, Suspense } from 'react';
import { Loader2, ArrowRight, BookOpen, Layers, ArrowLeft, FileText } from 'lucide-react';
import Link from 'next/link';
import { cn } from '@/lib/utils';
import { useAuth } from '@/context/auth-context';
import { Button } from '@/components/ui/button';
import { getCurriculumForSelection, EnrichedCourse } from '@/components/actions/get-curriculum-for-selection';

// --- YARDIMCI FONKSİYONLAR ---
const getCourseDisplayInfo = (name: string) => {
    if (!name) return { full: "", short: "" };
    const lowerName = name.toLocaleLowerCase('tr');

    if (lowerName.includes('dkab') || lowerName === 'din' || lowerName.includes('din kültürü')) {
        return { full: "Din Kültürü ve Ahlak Bilgisi", short: "DKAB" };
    }
    if (lowerName.includes('siyer') || lowerName.includes('peygamber') || lowerName === 'siyer-i nebi') {
        return { full: "Peygamberimizin Hayatı", short: "SİYER" };
    }
    return { full: name, short: name };
};

const getUnitTheme = (index: number) => {
    const themes = [
        {
            headerFrom: 'from-emerald-500', headerTo: 'to-teal-600',
            topicText: 'text-emerald-600', topicIconBg: 'bg-emerald-50 border-emerald-200',
            topicHover: 'hover:bg-emerald-50/70 hover:border-emerald-300',
            arrowHover: 'group-hover/card:bg-emerald-500 group-hover/card:border-emerald-500 group-hover/card:text-white',
        },
        {
            headerFrom: 'from-indigo-500', headerTo: 'to-blue-600',
            topicText: 'text-indigo-600', topicIconBg: 'bg-indigo-50 border-indigo-200',
            topicHover: 'hover:bg-indigo-50/70 hover:border-indigo-300',
            arrowHover: 'group-hover/card:bg-indigo-500 group-hover/card:border-indigo-500 group-hover/card:text-white',
        },
        {
            headerFrom: 'from-amber-400', headerTo: 'to-orange-500',
            topicText: 'text-amber-600', topicIconBg: 'bg-amber-50 border-amber-200',
            topicHover: 'hover:bg-amber-50/70 hover:border-amber-300',
            arrowHover: 'group-hover/card:bg-amber-500 group-hover/card:border-amber-500 group-hover/card:text-white',
        },
        {
            headerFrom: 'from-violet-500', headerTo: 'to-purple-600',
            topicText: 'text-violet-600', topicIconBg: 'bg-violet-50 border-violet-200',
            topicHover: 'hover:bg-violet-50/70 hover:border-violet-300',
            arrowHover: 'group-hover/card:bg-violet-500 group-hover/card:border-violet-500 group-hover/card:text-white',
        },
        {
            headerFrom: 'from-cyan-500', headerTo: 'to-sky-600',
            topicText: 'text-cyan-600', topicIconBg: 'bg-cyan-50 border-cyan-200',
            topicHover: 'hover:bg-cyan-50/70 hover:border-cyan-300',
            arrowHover: 'group-hover/card:bg-cyan-500 group-hover/card:border-cyan-500 group-hover/card:text-white',
        },
    ];
    return themes[index % themes.length];
};

function DersNotlariPage() {
    const { user, loading } = useAuth();
    const [courses, setCourses] = useState<EnrichedCourse[]>([]);
    const [activeCourseId, setActiveCourseId] = useState<string | null>(null);
    const [isLoadingData, setIsLoadingData] = useState(true);

    useEffect(() => {
        const fetchData = async () => {
            if (loading) return;
            setIsLoadingData(true);
            try {
                let gradeStr = '5';
                if (user?.class) {
                    const gradeMatch = user.class.match(/\d+/);
                    if (gradeMatch) gradeStr = gradeMatch[0];
                    else gradeStr = user.class.split(' - ')[0].trim();
                }

                const { classGroups, error } = await getCurriculumForSelection('yazilacaklar', true);
                if (!error && classGroups) {
                    const myClassGroup = classGroups.find(g => String(g.name) === gradeStr || String(g.name).includes(gradeStr)) || classGroups[0];
                    if (myClassGroup && myClassGroup.courses.length > 0) {
                        setCourses(myClassGroup.courses);
                        setActiveCourseId(myClassGroup.courses[0].id);
                    } else {
                        setCourses([]);
                    }
                } else {
                    setCourses([]);
                }
            } catch (err) {
                console.error(err);
                setCourses([]);
            } finally {
                setIsLoadingData(false);
            }
        };

        fetchData();
    }, [user, loading]);

    const activeCourseData = useMemo(() => {
        return courses.find(c => c.id === activeCourseId) || courses[0];
    }, [courses, activeCourseId]);

    const stats = useMemo(() => {
        const totalUnits = activeCourseData?.units?.length || 0;
        const totalTopics = activeCourseData?.units?.reduce((acc, u) => acc + (u.topics?.length || 0), 0) || 0;
        return { totalUnits, totalTopics };
    }, [activeCourseData]);

    if (loading) {
        return <div className="flex h-[100dvh] w-full items-center justify-center bg-[#f2f7ff]"><Loader2 className="h-10 w-10 animate-spin text-indigo-500" /></div>;
    }

    return (
        <div className="min-h-[100dvh] bg-gradient-to-b from-[#eff6ff] via-[#f7faff] to-[#eef2ff] text-slate-900 w-full pb-28 md:pb-12 pt-4 md:pt-6 relative overflow-x-hidden font-sans">
            <div className="fixed inset-0 pointer-events-none z-0 overflow-hidden">
                <div className="absolute -top-36 left-1/4 w-[480px] h-[340px] bg-indigo-200/40 rounded-full blur-[110px]" />
                <div className="absolute bottom-0 right-1/4 w-[400px] h-[320px] bg-sky-200/35 rounded-full blur-[100px]" />
            </div>

            <div className="max-w-6xl mx-auto px-3.5 sm:px-6 lg:px-8 relative z-10 space-y-5 sm:space-y-6">
                {/* Üst Bar (Mobil Geri + Breadcrumb) */}
                <div className="flex items-center gap-3 md:hidden">
                    <Button asChild variant="outline" size="icon" className="w-10 h-10 rounded-xl bg-white border-2 border-slate-200 border-b-[3px] border-b-slate-300 text-slate-600 shrink-0">
                        <Link href="/student"><ArrowLeft className="w-5 h-5" /></Link>
                    </Button>
                    <div className="min-w-0">
                        <p className="text-[11px] font-extrabold text-indigo-600 uppercase tracking-widest">Çalışma Panosu</p>
                        <h1 className="text-xl font-headline font-black text-slate-900 truncate">Ders Notları</h1>
                    </div>
                </div>

                {/* HERO BANNER */}
                <div className="relative rounded-3xl overflow-hidden border-2 border-indigo-300/40 border-b-[5px] border-b-indigo-800/60 bg-gradient-to-r from-indigo-500 via-blue-500 to-sky-500 p-4 sm:p-6 shadow-[0_14px_34px_-12px_rgba(79,70,229,0.38)] text-white">
                    <div className="absolute inset-x-0 top-0 h-px bg-gradient-to-r from-transparent via-white/50 to-transparent" />
                    <div className="relative flex flex-col lg:flex-row lg:items-center lg:justify-between gap-4 sm:gap-6">
                        <div className="flex items-start sm:items-center gap-3.5 min-w-0">
                            <div className="w-12 h-12 sm:w-14 sm:h-14 rounded-2xl bg-white/20 backdrop-blur-sm border border-white/35 flex items-center justify-center shadow-inner shrink-0">
                                <BookOpen className="w-6 h-6 sm:w-7 sm:h-7 text-white" />
                            </div>
                            <div className="min-w-0">
                                <h2 className="text-lg sm:text-2xl font-headline font-black text-white leading-tight">
                                    Ders Notları & Özetler
                                </h2>
                                <p className="text-indigo-50/90 text-xs sm:text-sm mt-1 max-w-xl font-semibold">
                                    Konu özetleri, kavram haritaları ve önemli notlarla derslere eksiksiz hazırlan!
                                </p>
                            </div>
                        </div>

                        <div className="grid grid-cols-3 sm:flex sm:flex-nowrap items-stretch sm:items-center gap-2 sm:gap-3 shrink-0 w-full lg:w-auto">
                            <div className="bg-white/15 backdrop-blur-md border border-white/25 rounded-2xl p-2.5 sm:px-4 sm:py-3 text-center min-w-0 sm:min-w-[95px]">
                                <BookOpen className="w-4 h-4 text-white mx-auto mb-1" />
                                <span className="text-lg sm:text-xl font-black text-white tabular-nums block leading-none">{courses.length}</span>
                                <span className="text-[9px] sm:text-[10px] font-bold uppercase tracking-wider text-indigo-100 mt-1 block truncate">Ders</span>
                            </div>
                            <div className="bg-white/15 backdrop-blur-md border border-white/25 rounded-2xl p-2.5 sm:px-4 sm:py-3 text-center min-w-0 sm:min-w-[95px]">
                                <Layers className="w-4 h-4 text-amber-200 mx-auto mb-1" />
                                <span className="text-lg sm:text-xl font-black text-white tabular-nums block leading-none">{stats.totalUnits}</span>
                                <span className="text-[9px] sm:text-[10px] font-bold uppercase tracking-wider text-indigo-100 mt-1 block truncate">Ünite</span>
                            </div>
                            <div className="bg-white/15 backdrop-blur-md border border-white/25 rounded-2xl p-2.5 sm:px-4 sm:py-3 text-center min-w-0 sm:min-w-[95px]">
                                <FileText className="w-4 h-4 text-cyan-200 mx-auto mb-1" />
                                <span className="text-lg sm:text-xl font-black text-white tabular-nums block leading-none">{stats.totalTopics}</span>
                                <span className="text-[9px] sm:text-[10px] font-bold uppercase tracking-wider text-indigo-100 mt-1 block truncate">Konu</span>
                            </div>
                        </div>
                    </div>
                </div>

            {isLoadingData ? (
                <div className="flex py-20 w-full items-center justify-center"><Loader2 className="h-10 w-10 animate-spin text-indigo-500" /></div>
            ) : (
                <>
                    {/* DERS SEÇİM TABS */}
                    {courses.length > 1 && (
                        <div className="flex flex-wrap items-center gap-2">
                            {courses.map((course) => {
                                const isCourseActive = activeCourseId === course.id;
                                const { short, full } = getCourseDisplayInfo(course.title);
                                return (
                                    <button
                                        key={course.id}
                                        onClick={() => setActiveCourseId(course.id)}
                                        className={cn(
                                            "flex items-center gap-2 px-4 py-2.5 rounded-2xl font-extrabold text-xs sm:text-sm transition-all duration-200 border-2 border-b-[4px] text-left",
                                            isCourseActive
                                                ? "bg-gradient-to-r from-indigo-500 to-blue-600 border-indigo-700 text-white shadow-sm"
                                                : "bg-white text-slate-600 hover:bg-slate-50 hover:text-slate-900 border-slate-200 border-b-slate-300"
                                        )}
                                    >
                                        <BookOpen className="w-4 h-4 shrink-0" />
                                        <span>{full || short}</span>
                                    </button>
                                );
                            })}
                        </div>
                    )}

                    {courses.length === 0 && (
                        <div className="py-14 text-center rounded-3xl border-2 border-dashed border-slate-300 bg-white">
                            <Layers className="h-12 w-12 text-indigo-400 mx-auto mb-3" />
                            <p className="text-slate-800 font-extrabold text-base">Bu sınıfa ait henüz içerik bulunamadı.</p>
                        </div>
                    )}

                    {/* ÜNİTELER VE KONULAR */}
                    <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-3 gap-5 items-start">
                        {activeCourseData && (activeCourseData.units || []).sort((a, b) => (a.title || '').localeCompare(b.title || '', 'tr', { numeric: true })).map((unit, index) => {
                            const theme = getUnitTheme(index);

                            return (
                                <div key={unit.id} className="bg-white rounded-3xl border-2 border-slate-200/90 border-b-[5px] border-b-slate-300/80 shadow-sm overflow-hidden flex flex-col hover:-translate-y-0.5 transition-all duration-200">
                                    {/* ÜNİTE BAŞLIĞI */}
                                    <div className={cn("relative p-4 sm:p-5 bg-gradient-to-br text-white", theme.headerFrom, theme.headerTo)}>
                                        <div className="flex items-center justify-between mb-2">
                                            <div className="px-2.5 py-0.5 rounded-lg text-[10px] font-black uppercase tracking-wider bg-white/25 text-white border border-white/30">
                                                {index + 1}. ÜNİTE
                                            </div>
                                            <span className="text-[11px] font-bold text-white/90">
                                                {(unit.topics?.length || 0)} Konu
                                            </span>
                                        </div>
                                        <h3 className="text-base sm:text-lg font-headline font-black text-white leading-snug">
                                            {unit.title}
                                        </h3>
                                    </div>

                                    {/* KONULAR LİSTESİ */}
                                    <div className="p-3 sm:p-3.5 flex flex-col gap-2 bg-[#f9fbff]">
                                        {(unit as any).hasUnitOzet && (
                                            <Link
                                                href={`/student/ders-notlari/${activeCourseData.id}/${unit.id}/unit-summary`}
                                                className="group/card flex items-center justify-between p-3 rounded-2xl bg-cyan-50 border-2 border-cyan-200 border-b-[3px] border-b-cyan-300 transition-all duration-200 hover:bg-cyan-100/70"
                                            >
                                                <div className="flex-1 min-w-0 pr-2 flex items-center gap-2.5">
                                                    <div className="w-9 h-9 rounded-xl bg-cyan-500 text-white flex items-center justify-center shrink-0 shadow-sm">
                                                        <BookOpen className="w-4 h-4" />
                                                    </div>
                                                    <h4 className="text-xs sm:text-sm font-black text-cyan-900 uppercase tracking-wide break-words min-w-0">
                                                        Ünite Özeti
                                                    </h4>
                                                </div>
                                                <div className="flex-shrink-0 w-8 h-8 rounded-xl bg-white border border-cyan-200 text-cyan-600 flex items-center justify-center group-hover/card:bg-cyan-500 group-hover/card:text-white transition-colors">
                                                    <ArrowRight className="h-4 w-4" />
                                                </div>
                                            </Link>
                                        )}
                                        {unit.topics && unit.topics.length > 0 ? (
                                            [...unit.topics].sort((a, b) => (a.title || '').localeCompare(b.title || '', 'tr', { numeric: true })).map((topic) => (
                                                <Link
                                                    key={topic.id}
                                                    href={`/student/ders-notlari/${activeCourseData.id}/${unit.id}/${topic.id}`}
                                                    className={cn(
                                                        "group/card flex items-center justify-between p-3 rounded-2xl bg-white border-2 border-slate-200/80 border-b-[3px] border-b-slate-300/70 transition-all duration-200",
                                                        theme.topicHover
                                                    )}
                                                >
                                                    <div className="flex-1 min-w-0 pr-2 flex items-center gap-2.5">
                                                        <div className={cn("w-9 h-9 rounded-xl border flex items-center justify-center shrink-0", theme.topicIconBg)}>
                                                            <Layers className={cn("w-4 h-4", theme.topicText)} />
                                                        </div>
                                                        <h4 className="text-xs sm:text-sm font-bold leading-snug text-slate-800 group-hover/card:text-slate-950 break-words min-w-0">
                                                            {topic.title}
                                                        </h4>
                                                    </div>
                                                    <div className={cn("flex-shrink-0 w-8 h-8 rounded-xl bg-slate-50 border border-slate-200 text-slate-400 flex items-center justify-center transition-all", theme.arrowHover)}>
                                                        <ArrowRight className="h-4 w-4" />
                                                    </div>
                                                </Link>
                                            ))
                                        ) : (
                                            !(unit as any).hasUnitOzet && (
                                                <div className="py-5 rounded-2xl border-2 border-dashed border-slate-200 bg-white text-slate-400 text-xs font-semibold text-center">
                                                    Bu üniteye henüz içerik eklenmemiş.
                                                </div>
                                            )
                                        )}
                                    </div>
                                </div>
                            );
                        })}
                    </div>
                </>
            )}
            </div>
        </div>
    );
}

export default function DersNotlariSuspense() {
    return (
        <Suspense fallback={<div className="flex h-[100dvh] w-full items-center justify-center bg-[#f2f7ff]"><Loader2 className="h-10 w-10 animate-spin text-indigo-500" /></div>}>
            <DersNotlariPage />
        </Suspense>
    );
}
