'use client';

import React, { useState, useEffect } from "react";
import { useAuth } from "@/context/auth-context";
import { fetchCurriculumFresh } from "@/lib/curriculum-fetch";
import { db } from "@/lib/firebase";
import { collection, getDocs, doc, getDoc, query, orderBy } from "firebase/firestore";
import type { Course, SchoolClass, UserProgress } from "@/lib/types";
import { getCourseQuestionBankStats } from '@/app/student/soru-bankasi/actions';

import { Button } from "@/components/ui/button";
import Link from "next/link";
import { BookOpen, GraduationCap, PlayCircle, Target, BrainCircuit, Sparkles, ChevronRight, Map, Trophy, ArrowLeft, BarChart3, Clock } from "lucide-react";
import { Skeleton } from "@/components/ui/skeleton";
import { Badge } from "@/components/ui/badge";
import { cn } from "@/lib/utils";

// --- TİP TANIMLARI ---
type EnrichedCourse = Course & {
    className?: string;
    lessonProgress?: number;
    questionBankProgress?: number;
    topicsCount?: number;
    completedTopicsCount?: number;
    passedTests?: number;
    totalQuestionBankTests?: number;
    displayTitle?: string;
};

const CARD_THEMES = [
    {
        iconBox: 'from-sky-400 to-blue-600 shadow-sky-500/30',
        hoverBorder: 'hover:border-sky-300',
        accentText: 'group-hover:text-sky-600',
        cta: 'from-sky-500 to-indigo-600 border-b-indigo-800/70 shadow-sky-500/25',
    },
    {
        iconBox: 'from-violet-400 to-purple-600 shadow-purple-500/30',
        hoverBorder: 'hover:border-violet-300',
        accentText: 'group-hover:text-violet-600',
        cta: 'from-violet-500 to-purple-600 border-b-purple-800/70 shadow-purple-500/25',
    },
    {
        iconBox: 'from-emerald-400 to-teal-600 shadow-emerald-500/30',
        hoverBorder: 'hover:border-emerald-300',
        accentText: 'group-hover:text-emerald-600',
        cta: 'from-emerald-500 to-teal-600 border-b-teal-800/70 shadow-emerald-500/25',
    },
];

// --- KART TASARIMI ---
const ModernCourseCard = ({ course, index }: { course: EnrichedCourse; index: number }) => {
    const theme = CARD_THEMES[index % CARD_THEMES.length];
    const hasTests = (course.totalQuestionBankTests || 0) > 0;

    return (
        <div className="group relative h-full">
            <div className={cn(
                "relative h-full flex flex-col bg-white border-2 border-slate-200/90 border-b-[5px] border-b-slate-300/80 rounded-3xl overflow-hidden transition-all duration-200 shadow-[0_12px_30px_-14px_rgba(37,99,235,0.12)] hover:-translate-y-1",
                theme.hoverBorder
            )}>
                <div className="p-4 sm:p-6 flex-1 flex flex-col gap-4 sm:gap-5">
                    {/* Header: İkon & Sınıf */}
                    <div className="flex justify-between items-start gap-2">
                        <div className={cn(
                            "w-12 h-12 sm:w-14 sm:h-14 rounded-2xl bg-gradient-to-br flex items-center justify-center shadow-lg group-hover:scale-105 transition-transform duration-300 shrink-0 text-white",
                            theme.iconBox
                        )}>
                            <BrainCircuit className="w-6 h-6 sm:w-7 sm:h-7" />
                        </div>
                        <Badge variant="outline" className="bg-slate-50 border-2 border-slate-200 text-slate-600 font-bold px-2.5 sm:px-3 py-1 text-xs rounded-xl max-w-[60%] truncate">
                            <GraduationCap className="w-3.5 h-3.5 mr-1.5 text-sky-500 shrink-0" />
                            <span className="truncate">{course.className}</span>
                        </Badge>
                    </div>

                    {/* Başlık */}
                    <div className="min-w-0">
                        <h3 className={cn("text-lg sm:text-xl font-headline font-black text-slate-900 leading-tight mb-1 transition-colors break-words", theme.accentText)}>
                            {course.displayTitle || course.title}
                        </h3>
                        <p className="text-xs text-slate-500 font-bold flex items-center gap-1.5">
                            {hasTests ? (
                                <Sparkles className="w-3.5 h-3.5 text-amber-500 shrink-0" />
                            ) : (
                                <Clock className="w-3.5 h-3.5 text-slate-400 shrink-0" />
                            )}
                            {hasTests ? `${course.totalQuestionBankTests} Test Mevcut` : 'Sorular hazırlanıyor'}
                        </p>
                    </div>

                    {/* İstatistikler (Konular & Testler) */}
                    <div className="grid grid-cols-2 gap-2.5 sm:gap-3 mt-auto">
                        {/* Konu İlerlemesi */}
                        <div className="bg-violet-50/75 p-3 rounded-2xl border-2 border-violet-100 min-w-0">
                            <div className="flex items-center gap-1.5 mb-1.5 text-violet-600">
                                <BookOpen className="w-4 h-4 shrink-0" />
                                <span className="text-[10px] font-extrabold uppercase tracking-wider truncate">Konular</span>
                            </div>
                            <div className="flex items-baseline justify-between mb-1.5">
                                <span className="text-lg sm:text-xl font-black text-slate-900 tabular-nums">{course.completedTopicsCount || 0}</span>
                                <span className="text-[11px] font-bold text-slate-400 tabular-nums">/ {course.topicsCount || 0}</span>
                            </div>
                            <div className="h-2 w-full bg-white rounded-full overflow-hidden border border-violet-200/70 p-[1px]">
                                <div
                                    className="h-full bg-gradient-to-r from-violet-400 to-purple-500 rounded-full transition-all duration-500"
                                    style={{ width: `${course.lessonProgress || 0}%` }}
                                />
                            </div>
                        </div>

                        {/* Test İlerlemesi */}
                        <div className="bg-sky-50/80 p-3 rounded-2xl border-2 border-sky-100 min-w-0">
                            <div className="flex items-center gap-1.5 mb-1.5 text-sky-600">
                                <Target className="w-4 h-4 shrink-0" />
                                <span className="text-[10px] font-extrabold uppercase tracking-wider truncate">Testler</span>
                            </div>
                            <div className="flex items-baseline justify-between mb-1.5">
                                <span className="text-lg sm:text-xl font-black text-slate-900 tabular-nums">{course.passedTests || 0}</span>
                                <span className="text-[11px] font-bold text-slate-400 tabular-nums">/ {course.totalQuestionBankTests || 0}</span>
                            </div>
                            <div className="h-2 w-full bg-white rounded-full overflow-hidden border border-sky-200/70 p-[1px]">
                                <div
                                    className="h-full bg-gradient-to-r from-sky-400 to-blue-500 rounded-full transition-all duration-500"
                                    style={{ width: `${course.questionBankProgress || 0}%` }}
                                />
                            </div>
                        </div>
                    </div>

                    {/* Aksiyon Butonları */}
                    <div className="grid grid-cols-5 gap-2 sm:gap-2.5 pt-1">
                        <Button asChild variant="outline" className="col-span-2 h-11 sm:h-12 px-2 sm:px-3 rounded-2xl bg-slate-50 border-2 border-slate-200 border-b-[4px] border-b-slate-300 text-slate-700 hover:bg-slate-100 hover:text-slate-900 font-extrabold text-xs active:translate-y-[1px]">
                            <Link href={`/student/ders/${course.id}`}>
                                <PlayCircle className="w-4 h-4 mr-1 sm:mr-1.5 text-violet-500 shrink-0" />
                                <span>DERS</span>
                            </Link>
                        </Button>

                        {hasTests ? (
                            <Button asChild className={cn(
                                "col-span-3 h-11 sm:h-12 px-2 sm:px-4 rounded-2xl bg-gradient-to-r border-0 border-b-[4px] text-white font-black text-xs tracking-wider shadow-md hover:brightness-105 active:translate-y-[1px] touch-manipulation",
                                theme.cta
                            )}>
                                <Link href={`/student/soru-bankasi/${course.id}`}>
                                    <span className="flex items-center justify-center">
                                        TEST ÇÖZ <ChevronRight className="w-4 h-4 ml-1 shrink-0" />
                                    </span>
                                </Link>
                            </Button>
                        ) : (
                            <div className="col-span-3 h-11 sm:h-12 px-2 sm:px-4 rounded-2xl bg-slate-100 border-2 border-slate-200 text-slate-400 font-extrabold text-xs tracking-wider flex items-center justify-center gap-1.5 select-none">
                                <Clock className="w-4 h-4 shrink-0" />
                                HAZIRLANIYOR
                            </div>
                        )}
                    </div>
                </div>
            </div>
        </div>
    );
};

// --- YÜKLEME SKELETON ---
const LoadingSkeleton = () => (
    <div className="rounded-3xl bg-white border-2 border-slate-200/80 p-6 space-y-5 h-[330px] flex flex-col">
        <div className="flex justify-between">
            <Skeleton className="h-14 w-14 rounded-2xl bg-slate-100" />
            <Skeleton className="h-7 w-24 rounded-xl bg-slate-100" />
        </div>
        <div className="space-y-2.5 flex-1">
            <Skeleton className="h-7 w-3/4 bg-slate-100 rounded-lg" />
            <Skeleton className="h-4 w-1/2 bg-slate-100 rounded-lg" />
        </div>
        <div className="grid grid-cols-2 gap-3">
            <Skeleton className="h-20 rounded-2xl bg-slate-100" />
            <Skeleton className="h-20 rounded-2xl bg-slate-100" />
        </div>
        <div className="h-11 w-full rounded-2xl bg-slate-100" />
    </div>
);

// --- ANA SAYFA ---
export default function SoruBankasiPage() {
    const { user } = useAuth();
    const [courses, setCourses] = useState<EnrichedCourse[]>([]);
    const [isLoading, setIsLoading] = useState(true);

    useEffect(() => {
        async function fetchCoursesAndProgress() {
            if (!user) { setIsLoading(false); return; }

            const cacheKey = `sb_courses_${user.uid}`;
            try {
                const cached = sessionStorage.getItem(cacheKey);
                if (cached) {
                    const parsed = JSON.parse(cached);
                    if (parsed.timestamp && Date.now() - parsed.timestamp < 10 * 60 * 1000 && parsed.data) {
                        setCourses(parsed.data);
                        setIsLoading(false);
                        return;
                    }
                }
            } catch (e) {}

            setIsLoading(true);
            try {
                let studentClassName = user.class?.split(' - ')[0]?.trim();
                let studentGrade = studentClassName ? studentClassName.replace(/[^0-9]/g, '') : '';

                let candidateCourses: { id: string; title: string; totalTopics: number; className?: string }[] = [];
                try {
                    const mRes = await fetchCurriculumFresh('/curriculum/manifest.json');
                    if (mRes.ok) {
                        const mData = await mRes.json();
                        const group = mData.classGroups?.find((g: any) =>
                            (studentGrade && g.name === studentGrade) ||
                            (studentClassName && g.name === studentClassName)
                        );
                        if (group && group.courses) {
                            candidateCourses = group.courses.map((c: any) => ({
                                id: c.id,
                                title: c.title,
                                totalTopics: (c.units || []).reduce((acc: number, u: any) => acc + (u.topics?.length || 0), 0),
                                className: user.class || studentClassName || 'Genel'
                            }));
                        }
                    }
                } catch (mErr) {
                    console.warn("Manifest fetch error in soru-bankasi, falling back to Firestore:", mErr);
                }

                if (candidateCourses.length === 0) {
                    const classesQuery = query(collection(db, "classes"), orderBy("createdAt", "asc"));
                    const [classesSnapshot, allCoursesSnapshot] = await Promise.all([
                        getDocs(classesQuery),
                        getDocs(collection(db, "courses"))
                    ]);

                    const allClasses = classesSnapshot.docs.map(doc => ({ id: doc.id, ...doc.data() } as SchoolClass));
                    const allCourses = allCoursesSnapshot.docs.map(doc => ({ id: doc.id, ...doc.data() } as Course));
                    const studentClass = allClasses.find(c => studentClassName && c.name === studentClassName);

                    const filteredCourses = allCourses.filter(course =>
                        !course.isTeacherOnly && ((studentClass && course.classId === studentClass.id) || !course.classId)
                    );

                    for (const course of filteredCourses) {
                        const unitsRef = collection(db, 'courses', course.id, 'units');
                        const unitsSnap = await getDocs(unitsRef);
                        let totalTopics = 0;
                        for (const unitDoc of unitsSnap.docs) {
                            const topicsSnap = await getDocs(collection(db, `courses/${course.id}/units/${unitDoc.id}/topics`));
                            totalTopics += topicsSnap.size;
                        }
                        candidateCourses.push({
                            id: course.id,
                            title: course.title,
                            totalTopics,
                            className: studentClass?.name || 'Genel'
                        });
                    }
                }

                const coursesData = await Promise.all(candidateCourses.map(async (course) => {
                    const progressRef = doc(db, 'users', user.uid, 'progress', course.id);
                    const qbStatsPromise = getCourseQuestionBankStats(course.id, user.uid);

                    const [progressSnap, questionBankStats] = await Promise.all([
                        getDoc(progressRef),
                        qbStatsPromise
                    ]);

                    let completedTopicsCount = 0;
                    if (progressSnap.exists()) {
                        const progressData = progressSnap.data() as UserProgress;
                        completedTopicsCount = Object.values(progressData).filter(topic => topic.completionCount > 0).length;
                    }

                    const lessonProgress = course.totalTopics > 0 ? Math.round((completedTopicsCount / course.totalTopics) * 100) : 0;

                    let originalTitle = course.title || "";
                    let finalTitle = originalTitle;
                    const lower = originalTitle.toLocaleLowerCase('tr');

                    if (lower.includes("dkab") || lower.includes("din kültürü")) {
                        finalTitle = "Din Kültürü ve Ahlak Bilgisi";
                    } else if (lower.includes("siyer") || lower.includes("peygamber")) {
                        finalTitle = "Peygamberimizin Hayatı";
                    }

                    return {
                        ...course,
                        displayTitle: finalTitle,
                        className: course.className || 'Genel',
                        lessonProgress,
                        completedTopicsCount,
                        topicsCount: course.totalTopics,
                        questionBankProgress: questionBankStats.completionPercentage,
                        passedTests: questionBankStats.passedTests,
                        totalQuestionBankTests: questionBankStats.totalTests,
                    };
                }));

                coursesData.sort((a, b) => {
                    const titleA = (a.displayTitle || a.title).toLocaleLowerCase('tr');
                    const titleB = (b.displayTitle || b.title).toLocaleLowerCase('tr');

                    if (titleA.includes('din kültürü')) return -1;
                    if (titleB.includes('din kültürü')) return 1;
                    return titleA.localeCompare(titleB, 'tr');
                });

                setCourses(coursesData);
                try {
                    sessionStorage.setItem(cacheKey, JSON.stringify({ data: coursesData, timestamp: Date.now() }));
                } catch (e) {}
            } catch (error) {
                console.error("Hata:", error);
            } finally {
                setIsLoading(false);
            }
        }
        fetchCoursesAndProgress();
    }, [user]);

    const totalTests = courses.reduce((acc, c) => acc + (c.totalQuestionBankTests || 0), 0);
    const totalPassed = courses.reduce((acc, c) => acc + (c.passedTests || 0), 0);

    return (
        <div className="min-h-[100dvh] bg-gradient-to-b from-[#eff6ff] via-[#f7faff] to-[#eef2ff] text-slate-900 pb-28 md:pb-12 overflow-x-hidden relative font-sans">
            {/* Pastel Arka Plan Işıkları */}
            <div className="fixed inset-0 pointer-events-none z-0 overflow-hidden">
                <div className="absolute -top-36 right-1/4 w-[480px] h-[340px] bg-sky-200/45 rounded-full blur-[110px]" />
                <div className="absolute bottom-0 -left-24 w-[380px] h-[320px] bg-indigo-200/30 rounded-full blur-[100px]" />
            </div>

            <div className="relative z-10 max-w-6xl mx-auto px-3.5 sm:px-6 lg:px-8 pt-4 sm:pt-6 space-y-5 sm:space-y-6">
                {/* Üst Geri & Sayfa Başlığı */}
                <div className="flex flex-wrap items-center justify-between gap-3">
                    <div className="flex items-center gap-3 min-w-0 flex-1">
                        <Button asChild variant="outline" size="icon" aria-label="Öğrenci ana sayfasına dön" className="w-11 h-11 rounded-xl bg-white border-2 border-slate-200 border-b-[3px] border-b-slate-300 text-slate-600 hover:text-slate-900 hover:bg-slate-50 shrink-0 md:hidden touch-manipulation">
                            <Link href="/student"><ArrowLeft className="w-5 h-5" /></Link>
                        </Button>
                        <div className="min-w-0 flex-1">
                            <p className="text-[11px] font-extrabold text-sky-600 uppercase tracking-widest">Öğrenme Yolculuğu</p>
                            <h1 className="text-xl sm:text-2xl font-headline font-black text-slate-900 truncate">Macera Haritası</h1>
                        </div>
                    </div>
                    <Button asChild variant="outline" className="h-11 px-3.5 rounded-xl bg-white border-2 border-teal-200 border-b-[3px] border-b-teal-300 text-teal-800 hover:bg-teal-50 font-extrabold text-xs shrink-0 touch-manipulation">
                        <Link href="/student/gelisim" className="flex items-center gap-1.5">
                            <BarChart3 className="w-4 h-4 text-teal-600" />
                            <span>Başarı Tablom</span>
                        </Link>
                    </Button>
                </div>

                {/* Renkli Hero Bento Kartı */}
                <div className="relative rounded-3xl p-4 sm:p-6 bg-gradient-to-r from-sky-500 via-blue-500 to-indigo-600 border-2 border-sky-300/40 border-b-[5px] border-b-indigo-800/60 shadow-[0_14px_34px_-12px_rgba(37,99,235,0.38)] overflow-hidden text-white">
                    <div className="absolute inset-x-0 top-0 h-px bg-gradient-to-r from-transparent via-white/50 to-transparent" />
                    <div className="relative z-10 flex flex-col lg:flex-row lg:items-center justify-between gap-4 sm:gap-6">
                        <div className="flex items-start sm:items-center gap-3.5 min-w-0">
                            <div className="w-12 h-12 sm:w-14 sm:h-14 rounded-2xl bg-white/20 backdrop-blur-sm border border-white/35 flex items-center justify-center shadow-inner text-white shrink-0">
                                <Map className="w-6 h-6 sm:w-7 sm:h-7" />
                            </div>
                            <div className="min-w-0">
                                <h2 className="text-lg sm:text-2xl font-headline font-black text-white leading-tight">
                                    Dersini Seç, Yolculuğa Başla!
                                </h2>
                                <p className="text-sky-50/90 text-xs sm:text-sm font-semibold mt-1 max-w-xl">
                                    Üniteleri ve konuları tamamla, testlerle kendini dene; yanlışlarını inceleyerek öğren.
                                </p>
                            </div>
                        </div>

                        {/* İstatistik Hapları */}
                        <div className="grid grid-cols-3 gap-2 sm:gap-3 shrink-0 w-full lg:w-auto">
                            <div className="bg-white/15 backdrop-blur-md border border-white/25 rounded-2xl p-2.5 sm:px-4 sm:py-3 text-center">
                                <BookOpen className="w-4 h-4 text-white mx-auto mb-1" />
                                <p className="text-lg sm:text-xl font-black text-white tabular-nums leading-none">{courses.length}</p>
                                <p className="text-[9px] sm:text-[10px] font-bold text-sky-100 uppercase tracking-wider mt-1 truncate">Ders</p>
                            </div>
                            <div className="bg-white/15 backdrop-blur-md border border-white/25 rounded-2xl p-2.5 sm:px-4 sm:py-3 text-center">
                                <Target className="w-4 h-4 text-amber-200 mx-auto mb-1" />
                                <p className="text-lg sm:text-xl font-black text-white tabular-nums leading-none">{totalTests}</p>
                                <p className="text-[9px] sm:text-[10px] font-bold text-sky-100 uppercase tracking-wider mt-1 truncate">Test</p>
                            </div>
                            <div className="bg-white/15 backdrop-blur-md border border-white/25 rounded-2xl p-2.5 sm:px-4 sm:py-3 text-center">
                                <Trophy className="w-4 h-4 text-amber-300 mx-auto mb-1" />
                                <p className="text-lg sm:text-xl font-black text-amber-200 tabular-nums leading-none">{totalPassed}</p>
                                <p className="text-[9px] sm:text-[10px] font-bold text-sky-100 uppercase tracking-wider mt-1 truncate">Geçilen</p>
                            </div>
                        </div>
                    </div>
                </div>

                {/* Ders Kartları */}
                {isLoading ? (
                    <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4 sm:gap-6">
                        {Array.from({ length: 3 }).map((_, i) => <LoadingSkeleton key={i} />)}
                    </div>
                ) : courses.length > 0 ? (
                    <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4 sm:gap-6">
                        {courses.map((course, idx) => (
                            <ModernCourseCard key={course.id} course={course} index={idx} />
                        ))}
                    </div>
                ) : (
                    <div className="flex flex-col items-center justify-center p-8 sm:p-12 text-center rounded-3xl bg-white border-2 border-slate-200 border-b-[4px] border-b-slate-300 shadow-sm">
                        <div className="w-16 h-16 bg-sky-50 border-2 border-sky-200 rounded-2xl flex items-center justify-center mb-4">
                            <BookOpen className="h-8 w-8 text-sky-500" />
                        </div>
                        <h3 className="text-lg font-headline font-black text-slate-900 mb-1">Aktif Ders Bulunamadı</h3>
                        <p className="text-slate-500 max-w-sm text-sm font-medium">
                            Şu anda sınıfına tanımlanmış bir ders görünmüyor.
                        </p>
                    </div>
                )}
            </div>
        </div>
    );
}
