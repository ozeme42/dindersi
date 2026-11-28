'use client';

import React, { useState, useEffect } from "react";
import { useAuth } from "@/context/auth-context";
import { db } from "@/lib/firebase";
import { collection, getDocs, doc, getDoc, query, orderBy } from "firebase/firestore";
import type { Course, SchoolClass, UserProgress } from "@/lib/types";
import { getCourseQuestionBankStats } from '@/app/student/soru-bankasi/actions';

import { Button } from "@/components/ui/button";
import Link from "next/link";
import { BookOpen, GraduationCap, PlayCircle, Target, ArrowLeft, BrainCircuit, Sparkles, ChevronRight, Map, Trophy, Zap } from "lucide-react";
import { Skeleton } from "@/components/ui/skeleton";
import { Badge } from "@/components/ui/badge";
import { Progress } from "@/components/ui/progress";

// --- TİP TANIMLARI ---
type EnrichedCourse = Course & {
    className?: string;
    lessonProgress?: number;
    questionBankProgress?: number;
    topicsCount?: number;
    completedTopicsCount?: number;
    passedTests?: number;
    totalQuestionBankTests?: number;
    displayTitle?: string; // Görünen isim için yeni alan
};

// --- ARKA PLAN EFEKTLERİ ---
const CyberBackground = () => (
    <div className="fixed inset-0 pointer-events-none z-0 bg-[#020617] overflow-hidden">
        <div className="absolute inset-0 bg-[url('/grid.svg')] bg-center [mask-image:linear-gradient(180deg,white,rgba(255,255,255,0))]" style={{ opacity: 0.03 }}/>
        <div className="absolute top-[-20%] right-[-10%] w-[600px] h-[600px] bg-cyan-500/10 rounded-full blur-[120px] animate-pulse-slow" />
        <div className="absolute bottom-[-10%] left-[-10%] w-[500px] h-[500px] bg-violet-600/10 rounded-full blur-[100px] animate-pulse-slow delay-1000" />
    </div>
);

// --- YENİ NESİL KART TASARIMI ---
const ModernCourseCard = ({ course }: { course: EnrichedCourse }) => {
    return (
        <div className="group relative h-full">
            {/* Arka plan parlama efekti */}
            <div className="absolute -inset-0.5 bg-gradient-to-b from-cyan-500/20 to-violet-500/20 rounded-[2rem] opacity-0 group-hover:opacity-100 blur-md transition duration-500" />
            
            <div className="relative h-full flex flex-col bg-slate-900/60 backdrop-blur-xl border border-white/5 rounded-[2rem] overflow-hidden hover:border-cyan-500/30 transition-all duration-300 hover:shadow-2xl hover:shadow-cyan-900/10">
                
                {/* Üst Dekorasyon */}
                <div className="absolute top-0 right-0 w-32 h-32 bg-gradient-to-br from-cyan-500/10 to-transparent blur-3xl rounded-full pointer-events-none group-hover:bg-cyan-500/20 transition-colors" />

                <div className="p-4 sm:p-6 md:p-8 flex-1 flex flex-col gap-4 sm:gap-6">
                    
                    {/* Header: Sınıf & İkon */}
                    <div className="flex justify-between items-start gap-2">
                        <div className="w-12 h-12 sm:w-14 sm:h-14 rounded-2xl bg-gradient-to-br from-slate-800 to-slate-900 border border-white/10 flex items-center justify-center shadow-lg group-hover:scale-110 transition-transform duration-500 group-hover:border-cyan-500/30 shrink-0">
                            <BrainCircuit className="w-6 h-6 sm:w-7 sm:h-7 text-cyan-400" />
                        </div>
                        <Badge variant="outline" className="bg-white/5 border-white/10 text-slate-400 backdrop-blur-md px-2.5 sm:px-3 py-1 text-xs tracking-wide max-w-[60%] truncate">
                            <GraduationCap className="w-3.5 h-3.5 mr-1.5 shrink-0" />
                            <span className="truncate">{course.className}</span>
                        </Badge>
                    </div>

                    {/* Başlık */}
                    <div className="min-w-0">
                        <h3 className="text-xl sm:text-2xl font-black text-white leading-tight mb-1 group-hover:text-cyan-300 transition-colors break-words">
                            {/* displayTitle kullanıyoruz */}
                            {course.displayTitle || course.title}
                        </h3>
                        <p className="text-xs text-slate-400 font-medium flex items-center gap-1">
                            <Sparkles className="w-3 h-3 text-amber-400 shrink-0" />
                            {course.totalQuestionBankTests || 0} Test Mevcut
                        </p>
                    </div>

                    {/* İstatistikler (Grid) - KONULAR (SOL), TESTLER (SAĞ) */}
                    <div className="grid grid-cols-2 gap-2.5 sm:gap-3 mt-auto">
                        
                        {/* 1. SOL TARAFTA: Konu Anlatımı İlerlemesi */}
                        <div className="bg-slate-950/50 p-2.5 sm:p-3 rounded-2xl border border-white/5 group-hover:border-violet-500/20 transition-colors min-w-0">
                            <div className="flex items-center gap-1.5 sm:gap-2 mb-2 text-violet-400">
                                <BookOpen className="w-4 h-4 shrink-0" />
                                <span className="text-[10px] font-bold uppercase tracking-wider truncate">Konular</span>
                            </div>
                            <div className="flex items-end justify-between mb-1">
                                <span className="text-lg sm:text-xl font-black text-white">{course.completedTopicsCount || 0}</span>
                                <span className="text-[10px] text-slate-500 mb-1">/ {course.topicsCount || 0}</span>
                            </div>
                            <Progress value={course.lessonProgress || 0} className="h-1.5 bg-slate-800" indicatorClassName="bg-violet-500" />
                        </div>

                        {/* 2. SAĞ TARAFTA: Soru Bankası İlerlemesi */}
                        <div className="bg-slate-950/50 p-2.5 sm:p-3 rounded-2xl border border-white/5 group-hover:border-cyan-500/20 transition-colors min-w-0">
                            <div className="flex items-center gap-1.5 sm:gap-2 mb-2 text-cyan-400">
                                <Target className="w-4 h-4 shrink-0" />
                                <span className="text-[10px] font-bold uppercase tracking-wider truncate">Testler</span>
                            </div>
                            <div className="flex items-end justify-between mb-1">
                                <span className="text-lg sm:text-xl font-black text-white">{course.passedTests || 0}</span>
                                <span className="text-[10px] text-slate-500 mb-1">/ {course.totalQuestionBankTests || 0}</span>
                            </div>
                            <Progress value={course.questionBankProgress || 0} className="h-1.5 bg-slate-800" indicatorClassName="bg-cyan-500" />
                        </div>

                    </div>

                    {/* Aksiyon Butonları */}
                    <div className="grid grid-cols-5 gap-2 sm:gap-3 pt-1 sm:pt-2">
                        {/* Ders Butonu (Küçük) */}
                        <Button asChild variant="ghost" className="col-span-2 h-11 sm:h-12 px-2 sm:px-3 rounded-xl bg-slate-800/50 text-slate-300 hover:text-white hover:bg-slate-800 border border-transparent hover:border-white/10 font-bold text-xs">
                            <Link href={`/student/ders/${course.id}`}>
                                <PlayCircle className="w-4 h-4 mr-1 sm:mr-2 shrink-0" />
                                <span>DERS</span>
                            </Link>
                        </Button>

                        {/* Test Çöz Butonu (Büyük - Gradient) */}
                        <Button asChild className="col-span-3 h-11 sm:h-12 px-2 sm:px-4 rounded-xl bg-gradient-to-r from-cyan-600 to-blue-600 hover:from-cyan-500 hover:to-blue-500 text-white shadow-lg shadow-cyan-900/20 font-bold text-xs tracking-wider relative overflow-hidden group/btn border-0">
                            <Link href={`/student/soru-bankasi/${course.id}`}>
                                <div className="absolute inset-0 bg-white/20 translate-y-full group-hover/btn:translate-y-0 transition-transform duration-300" />
                                <span className="relative z-10 flex items-center justify-center">
                                    TEST ÇÖZ <ChevronRight className="w-4 h-4 ml-1 shrink-0" />
                                </span>
                            </Link>
                        </Button>
                    </div>
                </div>
            </div>
        </div>
    );
};

// --- YÜKLEME SKELETON ---
const LoadingSkeleton = () => (
    <div className="rounded-[2rem] bg-slate-900/50 border border-white/5 p-8 space-y-6 h-[380px] flex flex-col">
        <div className="flex justify-between">
            <Skeleton className="h-14 w-14 rounded-2xl bg-slate-800" />
            <Skeleton className="h-6 w-24 rounded-full bg-slate-800" />
        </div>
        <div className="space-y-3 flex-1">
            <Skeleton className="h-8 w-3/4 bg-slate-800 rounded-lg" />
            <Skeleton className="h-4 w-1/2 bg-slate-800 rounded-lg" />
        </div>
        <div className="grid grid-cols-2 gap-3">
            <Skeleton className="h-24 rounded-2xl bg-slate-800" />
            <Skeleton className="h-24 rounded-2xl bg-slate-800" />
        </div>
        <div className="h-12 w-full rounded-xl bg-slate-800" />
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

            // 1. SESSION STORAGE CACHE (0 FIRESTORE READS):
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

                // 2. STATİK MANIFEST ÖNCELİĞİ (Ders ve konu ağacını yerelden al)
                let candidateCourses: { id: string; title: string; totalTopics: number; className?: string }[] = [];
                try {
                    const mRes = await fetch('/curriculum/manifest.json');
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

                // 3. FIRESTORE FALLBACK (Sadece manifestte ders bulunamazsa)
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

                // 4. Öğrenci İlerlemesini Çek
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
        <div className="min-h-[100dvh] bg-[#020617] pb-28 md:pb-12 overflow-x-hidden relative selection:bg-cyan-500/30 font-sans">
            <CyberBackground />

            <div className="relative z-10 max-w-7xl mx-auto p-4 sm:p-6 md:p-8">
                
                {/* Modern Hero Header */}
                <div className="relative rounded-3xl sm:rounded-[2rem] p-4 sm:p-6 md:p-8 mb-6 md:mb-10 bg-gradient-to-r from-cyan-950/60 via-slate-900/80 to-indigo-950/60 border border-cyan-500/20 backdrop-blur-2xl shadow-2xl overflow-hidden">
                    <div className="absolute top-0 right-0 w-96 h-96 bg-cyan-500/10 rounded-full blur-[100px] pointer-events-none" />
                    <div className="absolute bottom-0 left-1/3 w-64 h-64 bg-indigo-500/10 rounded-full blur-[80px] pointer-events-none" />
                    <div className="absolute top-0 left-0 right-0 h-px bg-gradient-to-r from-transparent via-cyan-400/40 to-transparent" />
                    
                    <div className="relative z-10 flex flex-col lg:flex-row lg:items-center justify-between gap-5 sm:gap-6">
                        <div className="space-y-2.5 sm:space-y-3 min-w-0">
                            <div className="flex items-center gap-3 flex-wrap">
                                <div className="w-10 h-10 sm:w-12 sm:h-12 rounded-2xl bg-gradient-to-br from-cyan-500 to-blue-600 flex items-center justify-center shadow-lg shadow-cyan-500/30 text-white shrink-0">
                                    <Map className="w-5 h-5 sm:w-6 sm:h-6" />
                                </div>
                                <div className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full bg-cyan-500/15 border border-cyan-400/30 text-cyan-300 text-[11px] font-black uppercase tracking-widest">
                                    <Sparkles className="w-3 h-3" /> Soru Bankası
                                </div>
                            </div>
                            <h1 className="text-2xl sm:text-3xl md:text-5xl font-black text-white tracking-tight leading-tight">
                                Macera <span className="text-transparent bg-clip-text bg-gradient-to-r from-cyan-400 via-sky-300 to-blue-400">Haritası</span>
                            </h1>
                            <p className="text-slate-300/80 text-sm md:text-base max-w-2xl font-medium leading-relaxed">
                                Dersini ve üniteni seç, konu anlatımlarını tamamla ve soru bankası testlerini çözerek seviye atla!
                            </p>
                        </div>

                        {/* Hızlı İstatistik Kartları */}
                        <div className="grid grid-cols-3 sm:flex sm:flex-nowrap gap-2 sm:gap-3 shrink-0 w-full lg:w-auto">
                            <div className="bg-black/40 border border-white/10 rounded-2xl p-2.5 sm:p-4 min-w-0 sm:min-w-[110px] flex flex-col items-center justify-center text-center backdrop-blur-md">
                                <BookOpen className="w-4 h-4 sm:w-5 sm:h-5 text-cyan-400 mb-1" />
                                <span className="text-lg sm:text-xl md:text-2xl font-black text-white tabular-nums">{courses.length}</span>
                                <span className="text-[9px] sm:text-[10px] font-bold text-slate-400 uppercase tracking-wider truncate w-full">Aktif Ders</span>
                            </div>
                            <div className="bg-black/40 border border-white/10 rounded-2xl p-2.5 sm:p-4 min-w-0 sm:min-w-[110px] flex flex-col items-center justify-center text-center backdrop-blur-md">
                                <Target className="w-4 h-4 sm:w-5 sm:h-5 text-indigo-400 mb-1" />
                                <span className="text-lg sm:text-xl md:text-2xl font-black text-white tabular-nums">{totalTests}</span>
                                <span className="text-[9px] sm:text-[10px] font-bold text-slate-400 uppercase tracking-wider truncate w-full">Toplam Test</span>
                            </div>
                            <div className="bg-black/40 border border-white/10 rounded-2xl p-2.5 sm:p-4 min-w-0 sm:min-w-[110px] flex flex-col items-center justify-center text-center backdrop-blur-md">
                                <Trophy className="w-4 h-4 sm:w-5 sm:h-5 text-amber-400 mb-1" />
                                <span className="text-lg sm:text-xl md:text-2xl font-black text-amber-300 tabular-nums">{totalPassed}</span>
                                <span className="text-[9px] sm:text-[10px] font-bold text-slate-400 uppercase tracking-wider truncate w-full">Çözülen</span>
                            </div>
                        </div>
                    </div>
                </div>
                
                {/* İçerik */}
                {isLoading ? (
                    <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-5 sm:gap-6 md:gap-8">
                        {Array.from({ length: 3 }).map((_, i) => <LoadingSkeleton key={i} />)}
                    </div>
                ) : courses.length > 0 ? (
                    <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-5 sm:gap-6 md:gap-8">
                        {courses.map((course) => (
                            <ModernCourseCard key={course.id} course={course} />
                        ))}
                    </div>
                ) : (
                    <div className="flex flex-col items-center justify-center p-6 sm:p-12 text-center rounded-3xl sm:rounded-[2.5rem] bg-slate-900/50 border border-white/5 animate-in zoom-in duration-500">
                        <div className="w-20 h-20 bg-slate-800/50 rounded-full flex items-center justify-center mb-6">
                             <BookOpen className="h-10 w-10 text-slate-500" />
                        </div>
                        <h3 className="text-xl font-bold text-white mb-2">Aktif Ders Bulunamadı</h3>
                        <p className="text-slate-400 max-w-sm text-sm">
                            Şu anda tanımlanmış bir dersiniz yok.
                        </p>
                    </div>
                )}
            </div>
        </div>
    );
}