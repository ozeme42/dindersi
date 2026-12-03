'use client';

import React, { Suspense, useEffect, useState, useRef, useCallback, useMemo } from "react";
import { useParams, useRouter, useSearchParams } from "next/navigation";
import Link from "next/link";
import { useTheme } from "@/context/theme-provider";
import { LessonContentViewer } from "@/components/lesson-content-viewer";
import { BookOpen, Loader2, ArrowLeft, ChevronLeft, GraduationCap, Sun, Moon, Sparkles, Play, FileText, ChevronRight } from "lucide-react";
import type { Course, Topic, Unit, UserProgress, LessonStep } from "@/lib/types";
import { useAuth } from "@/context/auth-context";
import { Button } from "@/components/ui/button";
import { cn } from "@/lib/utils";
import { useToast } from "@/hooks/use-toast";
import { FullscreenToggle } from "@/components/fullscreen-toggle";
import { doc, getDoc, getDocs, collection, onSnapshot, writeBatch, serverTimestamp, increment, query, orderBy, arrayUnion } from "firebase/firestore";
import { db } from "@/lib/firebase";
import { CourseSidebar } from "@/components/course-sidebar";
import { getCachedSteps, setCachedSteps, isGameStep } from "@/lib/lesson-cache";
import { fetchCurriculumFresh } from "@/lib/curriculum-fetch";

type LocalProgress = {
    answers: { [stepIndex: number]: any };
    score: number;
}

type Theme = 'dark' | 'light';

const EMPTY_TEST_COUNTS = {};
const MemoizedSidebar = React.memo(CourseSidebar);
const POINTS_PER_QUESTION = 100;

function PageContent() {
    const params = useParams();
    const searchParams = useSearchParams();
    const { user } = useAuth();
    const courseId = params['ders-adi'] as string;
    const unitIdFromUrl = params.unitId as string;
    const { toast } = useToast();

    const [course, setCourse] = useState<Course | null>(null);
    const [isLoading, setIsLoading] = useState(true);
    const [activeContent, setActiveContent] = useState<Topic | Unit | null>(null);
    const [completedTopics, setCompletedTopics] = useState<UserProgress>({});
    const [view, setView] = useState<'map' | 'content'>('map');
    const [localProgressMap, setLocalProgressMap] = useState<{ [topicId: string]: LocalProgress }>({});
    const mainContentRef = useRef<HTMLElement>(null);
    const [isFullscreen, setIsFullscreen] = useState(false);
    const [isSaving, setIsSaving] = useState(false);
    const { themeMode: globalTheme, setThemeMode: setGlobalTheme } = useTheme();
    const [theme, setTheme] = useState<Theme>('light');

    const startTopicIdFromUrl = useMemo(() => searchParams.get('topicId'), [searchParams]);
    const isTeacher = user?.role === 'teacher' || user?.role === 'superadmin';

    // Persist student lesson theme (isolated from teacher smartboard dark default)
    useEffect(() => {
        const saved = localStorage.getItem('student-lesson-theme') as Theme | null;
        if (saved === 'dark' || saved === 'light') {
            setTheme(saved);
            setGlobalTheme(saved);
        } else {
            setTheme('light');
            setGlobalTheme('light');
        }
    }, [setGlobalTheme]);
    const toggleTheme = () => {
        const next: Theme = theme === 'dark' ? 'light' : 'dark';
        setTheme(next);
        setGlobalTheme(next);
        localStorage.setItem('student-lesson-theme', next);
    };

    const allTopicsInOrder = useMemo(() => {
        if (!course) return [];
        return (course.units || [])
            .sort((a, b) => (a.title || '').localeCompare(b.title || '', 'tr', { numeric: true }))
            .flatMap(unit =>
                (unit.topics || [])
                    .sort((a, b) => (a.title || '').localeCompare(b.title || '', 'tr', { numeric: true }))
                    .map(topic => ({ ...topic, unitId: unit.id, unitTitle: unit.title }))
            );
    }, [course]);

    useEffect(() => {
        const handleFullscreenChange = () => setIsFullscreen(!!document.fullscreenElement);
        document.addEventListener('fullscreenchange', handleFullscreenChange);
        return () => document.removeEventListener('fullscreenchange', handleFullscreenChange);
    }, []);

    const filterPublishedSteps = useCallback((rawSteps: LessonStep[]): LessonStep[] => {
        return (rawSteps || []).filter(s => (s.isPublished ?? true) && !isGameStep(s));
    }, []);

    const fetchStepsForContent = async (contentId: string, unitId?: string): Promise<LessonStep[]> => {
        // 0. Check client-side memory/localStorage cache (0ms latency, 0 database reads)
        const cached = getCachedSteps(contentId);
        if (cached && cached.length > 0) {
            // Stale-While-Revalidate: Arka planda statik dosya ve Firestore güncellemelerini kontrol et
            setTimeout(async () => {
                try {
                    let freshSteps: LessonStep[] | null = null;
                    const res = await fetchCurriculumFresh(`/curriculum/flows/${contentId}.json`);
                    if (res.ok) {
                        const json = await res.json();
                        if (Array.isArray(json) && json.length > 0) freshSteps = json;
                    }

                    const targetUnitId = unitId || unitIdFromUrl;
                    if (courseId && targetUnitId) {
                        try {
                            const snap = await getDoc(doc(db, 'courses', courseId, 'units', targetUnitId, 'topics', contentId));
                            if (snap.exists() && Array.isArray(snap.data()?.steps) && snap.data().steps.length > 0) {
                                freshSteps = snap.data().steps;
                            }
                        } catch (e) {}
                    }

                    if (freshSteps && Array.isArray(freshSteps) && freshSteps.length > 0) {
                        if (JSON.stringify(freshSteps) !== JSON.stringify(cached)) {
                            setCachedSteps(contentId, freshSteps);
                            setActiveContent(curr => {
                                if (curr && curr.id === contentId) {
                                    return { ...curr, steps: filterPublishedSteps(freshSteps!) };
                                }
                                return curr;
                            });
                        }
                    }
                } catch (e) {}
            }, 60);

            return filterPublishedSteps(cached);
        }

        // 1. STATİK ÖNCELİK: /curriculum/flows/${contentId}.json (0ms, 0 Firestore reads)
        try {
            const res = await fetchCurriculumFresh(`/curriculum/flows/${contentId}.json`);
            if (res.ok) {
                const steps = await res.json();
                if (Array.isArray(steps) && steps.length > 0) {
                    setCachedSteps(contentId, steps);

                    // Arka planda Firestore kontrolü (özellikle canlıda yeni güncellenen konular için)
                    const targetUnitId = unitId || unitIdFromUrl;
                    if (courseId && targetUnitId) {
                        getDoc(doc(db, 'courses', courseId, 'units', targetUnitId, 'topics', contentId)).then(snap => {
                            if (snap.exists()) {
                                const liveSteps = snap.data()?.steps;
                                if (Array.isArray(liveSteps) && liveSteps.length > 0 && JSON.stringify(liveSteps) !== JSON.stringify(steps)) {
                                    setCachedSteps(contentId, liveSteps);
                                    setActiveContent(curr => {
                                        if (curr && curr.id === contentId) {
                                            return { ...curr, steps: filterPublishedSteps(liveSteps) };
                                        }
                                        return curr;
                                    });
                                }
                            }
                        }).catch(() => {});
                    }

                    return filterPublishedSteps(steps);
                }
            }
        } catch (e) {
            console.warn(`Could not fetch static flow for ${contentId}:`, e);
        }

        // 2. FIRESTORE FALLBACK (Sadece statik dosya bulunamazsa çalışır)
        try {
            const targetUnitId = unitId || unitIdFromUrl;
            if (courseId && targetUnitId) {
                const topicRef = doc(db, 'courses', courseId, 'units', targetUnitId, 'topics', contentId);
                const topicSnap = await getDoc(topicRef);
                if (topicSnap.exists() && Array.isArray(topicSnap.data()?.steps) && topicSnap.data().steps.length > 0) {
                    const steps = topicSnap.data().steps;
                    setCachedSteps(contentId, steps);
                    return filterPublishedSteps(steps);
                }
            }
        } catch (e) {
            console.warn(`Firestore check for steps ${contentId} failed:`, e);
        }

        return [];
    };

    const fetchCourseData = useCallback(async () => {
        if (!courseId) return;
        setIsLoading(true);
        setView('map');
        try {
            const [progressSnap, userSnap, manifestRes] = await Promise.all([
                user ? getDoc(doc(db, 'users', user.uid, 'progress', courseId)) : Promise.resolve(null),
                user ? getDoc(doc(db, 'users', user.uid)) : Promise.resolve(null),
                fetchCurriculumFresh('/curriculum/manifest.json')
            ]);
            
            const mergedProgress: UserProgress = {};
            if (progressSnap?.exists()) {
                Object.assign(mergedProgress, progressSnap.data());
            }
            if (userSnap?.exists()) {
                const userData = userSnap.data();
                const completedTopicsList = userData?.completedTopics || [];
                const topicCompletionCounts = userData?.topicCompletionCounts || {};
                completedTopicsList.forEach((tId: string) => {
                    if (!mergedProgress[tId]) {
                        mergedProgress[tId] = {
                            completionCount: topicCompletionCounts[tId] || 1,
                            lastCompleted: new Date().toISOString()
                        };
                    }
                });
                Object.entries(topicCompletionCounts).forEach(([tId, count]) => {
                    if (!mergedProgress[tId]) {
                        mergedProgress[tId] = {
                            completionCount: Number(count) || 1,
                            lastCompleted: new Date().toISOString()
                        };
                    }
                });
            }
            setCompletedTopics(mergedProgress);
            
            let courseData: Course | undefined;
            if (manifestRes.ok) {
                const manifest = await manifestRes.json();
                for (const group of manifest.classGroups || []) {
                    const foundCourse = group.courses?.find((c: Course) => c.id === courseId);
                    if (foundCourse) { courseData = foundCourse; break; }
                }
            }

            // Fallback: If not in manifest, try fetching from Firestore
            if (!courseData) {
                const courseDoc = await getDoc(doc(db, 'courses', courseId));
                if (courseDoc.exists()) {
                    const cData = { id: courseDoc.id, ...courseDoc.data() } as Course;
                    const unitsSnap = await getDocs(query(collection(db, `courses/${courseId}/units`), orderBy("title", "asc")));
                    const units = [];
                    for (const uDoc of unitsSnap.docs) {
                        const uData = { id: uDoc.id, ...uDoc.data() } as Unit;
                        const topicsSnap = await getDocs(query(collection(db, `courses/${courseId}/units/${uDoc.id}/topics`), orderBy("title", "asc")));
                        const topics = topicsSnap.docs.map(t => ({ id: t.id, ...t.data() } as Topic));
                        units.push({ ...uData, topics });
                    }
                    courseData = { ...cData, units };
                }
            }

            if (!courseData) { setIsLoading(false); return; }
            courseData.units?.sort((a, b) => (a.title || '').localeCompare(b.title || '', 'tr', { numeric: true }));
            courseData.units?.forEach(unit => {
                unit.topics?.sort((a, b) => (a.title || '').localeCompare(b.title || '', 'tr', { numeric: true }));
            });
            setCourse(courseData);
        } catch (error: any) {
            console.error("Ders verisi alınırken hata:", error);
            toast({ title: "Veri Hatası", description: error.message, variant: "destructive" });
        } finally {
            setIsLoading(false);
        }
    }, [courseId, user, startTopicIdFromUrl, unitIdFromUrl, toast]);

    useEffect(() => { fetchCourseData(); }, [fetchCourseData]);

    const isTopicCompleted = useCallback((topicId: string) =>
        (completedTopics[topicId]?.completionCount || 0) > 0, [completedTopics]);

    const isTopicUnlocked = useCallback((topicId: string): boolean => {
        if (!topicId) return false;
        return true;
    }, []);

    useEffect(() => {
        if (isLoading || allTopicsInOrder.length === 0 || activeContent) return;
        const preloadContent = async (content: Topic | Unit) => {
            const uId = (content as any).unitId || ('topics' in content ? content.id : unitIdFromUrl);
            const steps = await fetchStepsForContent(content.id, uId);
            setActiveContent({ ...content, steps });
            if (startTopicIdFromUrl) setView('content');
        };
        if (startTopicIdFromUrl) {
            const initialTopic = allTopicsInOrder.find(t => t.id === startTopicIdFromUrl);
            if (initialTopic) { preloadContent(initialTopic); return; }
        }
        const unitTopics = allTopicsInOrder.filter(t => t.unitId === unitIdFromUrl);
        const searchPool = unitTopics.length > 0 ? unitTopics : allTopicsInOrder;
        const firstUncompletedTopic = searchPool.find(t => !isTopicCompleted(t.id));
        const targetTopic = firstUncompletedTopic || searchPool[0] || allTopicsInOrder[0];
        if (targetTopic) {
            const uId = (targetTopic as any).unitId || unitIdFromUrl;
            fetchStepsForContent(targetTopic.id, uId).then(steps => setActiveContent({ ...targetTopic, steps }));
        }
    }, [isLoading, allTopicsInOrder, activeContent, isTopicCompleted, startTopicIdFromUrl, unitIdFromUrl]);

    const activeContentData = useMemo(() => {
        if (!course || !activeContent) return null;
        const isUnit = 'topics' in activeContent;
        let unitId = isUnit ? activeContent.id : (activeContent as any).unitId || '';
        let unitTitle = isUnit ? activeContent.title : (activeContent as any).unitTitle || '';
        return { type: isUnit ? 'unit' : 'topic', data: activeContent, unitId, courseTitle: course.title, unitTitle } as const;
    }, [course, activeContent]);

    const handleSelectContent = useCallback(async (content: Topic | Unit) => {
        setIsLoading(true);
        const uId = (content as any).unitId || ('topics' in content ? content.id : unitIdFromUrl);
        const steps = await fetchStepsForContent(content.id, uId);
        setActiveContent({ ...content, steps });
        setView('content');
        if (window.innerWidth < 768) window.scrollTo(0, 0);
        setIsLoading(false);
    }, [unitIdFromUrl]);

    const onProgressUpdate = useCallback((topicId: string, newProgress: LocalProgress) => {
        setLocalProgressMap(prev => ({ ...prev, [topicId]: newProgress }));
    }, []);

    const handleTopicComplete = async (contentId: string, score: number) => {
        if (!user || !course || !activeContentData || isSaving) return;
        setIsSaving(true);
        const isUnitFlow = activeContentData.type === 'unit';
        const currentCompletionData = completedTopics[contentId];
        const currentCompletionCount = currentCompletionData ? (currentCompletionData.completionCount || 0) : 0;
        let totalScore = 0;
        let toastTitle = "İçerik Tamamlandı!", toastDescription = "Tebrikler, bu bölümü başarıyla bitirdin!";
        if (currentCompletionCount < 2) {
            totalScore = score;
            toastTitle = currentCompletionCount === 0 ? "Harika! Bölüm Bitti!" : "Bölüm Tekrarı!";
            toastDescription = `Tebrikler! Bu dersten toplam ${score} Puan kazandın!`;
        } else {
            totalScore = 0;
            toastDescription = "Bu bölümü daha önce tamamladığın için tekrar puan kazanmadın.";
        }
        if (user.role !== 'student') {
            setView('map');
            toast({ title: "Bölüm Tamamlandı (Öğretmen Modu)", description: "Puanlar sadece öğrenciler için kaydedilir." });
            setIsSaving(false);
            return;
        }
        try {
            const batch = writeBatch(db);
            const progressRef = doc(db, 'users', user.uid, 'progress', course.id);
            const userRef = doc(db, 'users', user.uid);
            const newCompletionCount = currentCompletionCount + 1;
            batch.set(progressRef, { [contentId]: { completionCount: newCompletionCount, lastCompleted: serverTimestamp() } }, { merge: true });
            
            const userUpdates: Record<string, any> = {
                completedTopics: arrayUnion(contentId),
                [`topicCompletionCounts.${contentId}`]: newCompletionCount
            };
            if (totalScore > 0) {
                userUpdates.score = increment(totalScore);
            }
            batch.set(userRef, userUpdates, { merge: true });

            if (totalScore > 0) {
                const eventRef = doc(collection(db, 'scoreEvents'));
                batch.set(eventRef, {
                    userId: user.uid, points: totalScore, timestamp: serverTimestamp(),
                    gameType: isUnitFlow ? 'Ünite Tamamlama' : 'Ders Tamamlama',
                    context: `${course.title} - ${activeContentData.data.title} (${newCompletionCount}. kez)`,
                });
            }
            await batch.commit();
            setCompletedTopics(prev => ({ ...prev, [contentId]: { completionCount: newCompletionCount, lastCompleted: new Date().toISOString() } }));
            toast({ title: toastTitle, description: toastDescription, duration: 5000 });
        } catch (error) {
            console.error("Error saving progress:", error);
            toast({ title: "Hata", description: "İlerleme kaydedilemedi.", variant: "destructive" });
        } finally {
            setIsSaving(false);
        }
        setLocalProgressMap(prev => { const n = { ...prev }; delete n[contentId]; return n; });
        const currentIndex = allTopicsInOrder.findIndex(t => t.id === (isUnitFlow ? null : contentId));
        if (currentIndex !== -1 && currentIndex < allTopicsInOrder.length - 1) {
            const nextTopic = allTopicsInOrder[currentIndex + 1];
            const prevTopic = allTopicsInOrder[currentIndex];
            const isNextUnlocked = isTeacher || prevTopic.id === contentId || isTopicUnlocked(nextTopic.id);
            if (isNextUnlocked) { handleSelectContent(nextTopic); return; }
        }
        setView('map');
    };

    const handleLocalMultiAnswer = useCallback((stepIndex: number, questionIndex: number, selectedAnswer: boolean) => {
        if (!activeContentData) return;
        const contentId = activeContentData.data.id;
        setLocalProgressMap(prevMap => {
            const prevProgress = prevMap[contentId] || { answers: {}, score: 0 };
            const currentAnswers = prevProgress.answers[stepIndex] || {};
            if (currentAnswers[questionIndex] !== undefined) return prevMap;
            const step = activeContentData.data.steps?.[stepIndex];
            if (!step) return prevMap;
            const question = (step as any).questions?.[questionIndex];
            const isCorrect = question ? (selectedAnswer === question.isTrue) : (selectedAnswer === true);
            const scoreToAdd = isCorrect ? POINTS_PER_QUESTION : 0;
            const newAnswersForStep = { ...currentAnswers, [questionIndex]: { answer: selectedAnswer, isCorrect } };
            return { ...prevMap, [contentId]: { ...prevProgress, score: prevProgress.score + scoreToAdd, answers: { ...prevProgress.answers, [stepIndex]: newAnswersForStep } } };
        });
    }, [activeContentData]);

    const handleLocalAllTfAnswered = useCallback((stepIndex?: number) => {
        if (!activeContentData) return;
        const contentId = activeContentData.data.id;
        setLocalProgressMap(prevMap => {
            const prevProgress = prevMap[contentId];
            if (!prevProgress) return prevMap;
            const targetStepIndex = stepIndex ?? (activeContentData.data.steps || []).findIndex(s => s.type === 'trueFalseList');
            if (targetStepIndex === -1) return prevMap;
            const answersForStep = prevProgress.answers[targetStepIndex];
            if (!answersForStep || answersForStep.completed) return prevMap;
            const correctCount = Object.values(answersForStep).filter((a: any) => a.isCorrect).length;
            const points = correctCount * POINTS_PER_QUESTION;
            return { ...prevMap, [contentId]: { score: prevProgress.score + points, answers: { ...prevProgress.answers, [targetStepIndex]: { ...answersForStep, completed: true } } } };
        });
    }, [activeContentData]);

    // --- TEMA TOKENLERİ ---
    const bgColor = theme === 'dark' ? 'bg-[#09071a]' : 'bg-gradient-to-b from-[#eff6ff] via-[#f7faff] to-[#eef2ff]';
    const sidebarBg = theme === 'dark' ? 'bg-[#0d0b22]/90 border-white/8' : 'bg-white/95 border-slate-200/90';
    const headerBg = theme === 'dark' ? 'bg-[#09071a]/60 border-white/8' : 'bg-white/90 border-slate-200/80';
    const titleColor = theme === 'dark' ? 'text-white' : 'text-slate-900';
    const subColor = theme === 'dark' ? 'text-slate-400' : 'text-slate-500';
    const backBtnCls = theme === 'dark' ? 'bg-white/5 border-white/10 text-slate-300 hover:text-white hover:bg-white/10' : 'bg-white border-2 border-slate-200 border-b-[3px] border-b-slate-300 text-slate-700 hover:text-slate-900 hover:bg-slate-50';
    const mainBg = theme === 'dark' ? 'bg-slate-950/30' : 'bg-transparent';
    const mobileHeaderBg = theme === 'dark' ? 'bg-[#09071a]/80 border-white/8' : 'bg-white/90 border-slate-200/80';
    const mobileBackBtn = theme === 'dark' ? 'bg-white/5 border-white/10 text-indigo-300 hover:text-white hover:bg-indigo-500/15' : 'bg-emerald-50 border-2 border-emerald-200 border-b-[3px] border-b-emerald-300 text-emerald-700 hover:bg-emerald-100';
    const themeToggleCls = theme === 'dark' ? 'bg-white/5 border-white/10 text-amber-300 hover:bg-white/10' : 'bg-amber-50 border-2 border-amber-200 text-amber-600 hover:bg-amber-100';

    const activeUnitObj = useMemo(() => {
        if (!course) return null;
        return course.units?.find(u => u.id === (activeContentData?.unitId || unitIdFromUrl)) || null;
    }, [course, activeContentData?.unitId, unitIdFromUrl]);

    const konuUrl = useMemo(() => {
        if (!course || !activeContentData || activeContentData.type !== 'topic') return null;
        const params = new URLSearchParams({
            courseName: course.title || 'Ders',
            unitName: activeContentData.unitTitle || 'Ünite',
            topicName: activeContentData.data.title || 'Konu',
        });
        return `/konu/${course.id}/${activeContentData.unitId}/${activeContentData.data.id}?${params.toString()}`;
    }, [course, activeContentData]);

    if (isLoading) {
        return (
            <div className={cn("flex h-[100dvh] items-center justify-center", bgColor)}>
                <div className="relative flex flex-col items-center gap-4 p-6">
                    <div className="w-16 h-16 rounded-2xl bg-gradient-to-br from-emerald-500 to-indigo-600 flex items-center justify-center shadow-lg shadow-emerald-500/20 animate-pulse">
                        <BookOpen className="h-8 w-8 text-white" />
                    </div>
                    <p className={cn("font-extrabold text-xs tracking-[0.2em] uppercase", subColor)}>Ders Yükleniyor...</p>
                </div>
            </div>
        );
    }

    if (!course) {
        return (
            <div className={cn("flex flex-col gap-4 h-[100dvh] items-center justify-center p-6 text-center", bgColor)}>
                <p className={cn("font-bold text-base", titleColor)}>Ders bulunamadı.</p>
                <Button asChild className="rounded-2xl bg-gradient-to-r from-emerald-500 to-teal-600 text-white font-extrabold">
                    <Link href="/student">Öğrenci Paneline Dön</Link>
                </Button>
            </div>
        );
    }

    return (
        <div className={cn("flex flex-col h-[100dvh] overflow-hidden relative selection:bg-emerald-500/20 transition-colors duration-300", bgColor)}>
            {/* Ferah Pastel Arka Plan Efekti (Light) / Nebula (Dark) */}
            {theme === 'dark' ? (
                <div className="fixed inset-0 pointer-events-none z-0 overflow-hidden">
                    <div className="absolute -top-32 left-1/2 -translate-x-1/2 w-[900px] h-[500px] bg-indigo-900/30 rounded-full blur-[150px]" />
                    <div className="absolute top-1/2 -right-20 w-[400px] h-[400px] bg-violet-900/20 rounded-full blur-[120px]" />
                    <div className="absolute bottom-0 -left-20 w-[350px] h-[350px] bg-cyan-900/15 rounded-full blur-[110px]" />
                </div>
            ) : (
                <div className="fixed inset-0 pointer-events-none z-0 overflow-hidden">
                    <div className="absolute -top-36 left-1/3 w-[520px] h-[360px] bg-emerald-200/30 rounded-full blur-[110px]" />
                    <div className="absolute top-1/3 -right-28 w-[380px] h-[380px] bg-sky-200/30 rounded-full blur-[110px]" />
                    <div className="absolute bottom-0 -left-24 w-[360px] h-[320px] bg-indigo-200/25 rounded-full blur-[100px]" />
                </div>
            )}

            <div className={cn("flex flex-col md:flex-row flex-grow overflow-hidden relative z-10", isFullscreen ? "h-screen" : "")}>

                {/* ══ SIDEBAR ══ */}
                <div className={cn(
                    "md:w-72 lg:w-80 xl:w-96 flex-shrink-0 border-r flex flex-col relative overflow-hidden transition-all duration-300",
                    sidebarBg,
                    theme === 'dark' ? 'backdrop-blur-xl' : '',
                    view === 'content' ? 'hidden md:flex h-full' : 'flex h-full w-full',
                    isFullscreen && 'hidden'
                )}>
                    {/* Sidebar üst başlık */}
                    <div className={cn("relative p-3.5 sm:p-4 border-b flex items-center gap-2.5 shrink-0", headerBg)}>
                        <Button asChild variant="ghost" size="sm" className={cn("h-9 px-3 rounded-xl transition-all shrink-0 gap-1.5", backBtnCls)}>
                            <Link href="/student">
                                <ArrowLeft className="w-4 h-4" />
                                <span className="font-extrabold text-xs">Panel</span>
                            </Link>
                        </Button>
                        <div className="flex-1 min-w-0">
                            <p className={cn("text-[9px] font-black uppercase tracking-[0.18em] leading-none mb-0.5", subColor)}>Ders Haritası</p>
                            <h2 className={cn("font-black text-sm truncate leading-tight flex items-center gap-1.5", titleColor)}>
                                <BookOpen className="w-3.5 h-3.5 text-emerald-500 shrink-0" />
                                <span className="truncate">{course.title}</span>
                            </h2>
                        </div>
                        <button
                            type="button"
                            onClick={toggleTheme}
                            aria-label={theme === 'dark' ? 'Açık temaya geç' : 'Gece temasına geç'}
                            title={theme === 'dark' ? 'Açık Mod' : 'Gece Modu'}
                            className={cn("w-9 h-9 rounded-xl transition-all flex items-center justify-center shrink-0 cursor-pointer", themeToggleCls)}
                        >
                            {theme === 'dark' ? <Sun className="w-4 h-4" /> : <Moon className="w-4 h-4" />}
                        </button>
                    </div>

                    {/* Mobil Hızlı Başlat Kartı (sadece mobil harita ekranında görünür) */}
                    {activeContentData && (
                        <div className="md:hidden p-3 pb-1 shrink-0">
                            <div className="relative rounded-2xl overflow-hidden bg-gradient-to-br from-emerald-600 via-teal-600 to-indigo-700 p-4 text-white shadow-md border-2 border-emerald-300/40">
                                <div className="flex items-start justify-between gap-2 mb-2">
                                    <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full bg-white/15 border border-white/25 text-[10px] font-extrabold uppercase tracking-wider">
                                        <Sparkles className="w-3 h-3 text-amber-300" />
                                        {activeUnitObj?.title || 'Aktif Ünite'}
                                    </span>
                                </div>
                                <h3 className="font-black text-base leading-snug mb-3 line-clamp-2">
                                    {activeContentData.data.title}
                                </h3>
                                <div className="flex items-center gap-2">
                                    <button
                                        type="button"
                                        onClick={() => setView('content')}
                                        className="flex-1 h-10 rounded-xl bg-white text-emerald-700 font-black text-xs sm:text-sm flex items-center justify-center gap-1.5 shadow-sm active:scale-[0.98] transition-transform cursor-pointer"
                                    >
                                        <Play className="w-4 h-4 fill-emerald-600" />
                                        <span>Derse Devam Et</span>
                                        <ChevronRight className="w-4 h-4" />
                                    </button>
                                    {konuUrl && (
                                        <Link
                                            href={konuUrl}
                                            className="h-10 px-3 rounded-xl bg-white/15 hover:bg-white/25 border border-white/30 text-white font-extrabold text-xs flex items-center gap-1.5 shrink-0"
                                        >
                                            <FileText className="w-3.5 h-3.5" />
                                            <span>Özet</span>
                                        </Link>
                                    )}
                                </div>
                            </div>
                        </div>
                    )}

                    <MemoizedSidebar
                        course={course}
                        activeTopic={activeContentData?.type === 'topic' ? activeContent : null}
                        activeUnitId={activeUnitObj?.id || unitIdFromUrl}
                        onSelectTopic={(topic) => handleSelectContent(topic)}
                        onSelectUnitFlow={(unit) => handleSelectContent(unit)}
                        isTopicUnlocked={isTopicUnlocked}
                        isTopicCompleted={isTopicCompleted}
                        topicProgress={localProgressMap}
                        testCounts={EMPTY_TEST_COUNTS}
                        theme={theme}
                    />
                </div>

                {/* ══ MAIN CONTENT ══ */}
                <main ref={mainContentRef} className={cn(
                    "flex-1 overflow-hidden relative flex flex-col",
                    mainBg,
                    theme === 'dark' ? 'backdrop-blur-sm' : '',
                    view === 'map' ? 'hidden md:flex' : 'flex'
                )}>
                    {/* MASAÜSTÜ BAĞLAM BARI */}
                    {!isFullscreen && activeContentData && (
                        <div className={cn("hidden md:flex items-center justify-between gap-3 px-5 py-2.5 border-b backdrop-blur-xl z-20 shrink-0", headerBg)}>
                            <div className="flex items-center gap-2 min-w-0">
                                <span className={cn(
                                    "inline-flex items-center gap-1.5 px-2.5 py-1 rounded-xl text-[11px] font-extrabold shrink-0 border",
                                    theme === 'dark'
                                        ? "bg-emerald-500/15 border-emerald-500/30 text-emerald-300"
                                        : "bg-emerald-50 border-emerald-200 text-emerald-700"
                                )}>
                                    <GraduationCap className="w-3.5 h-3.5" />
                                    <span className="truncate max-w-[200px]">{activeContentData.unitTitle || 'Ünite'}</span>
                                </span>
                                <h1 className={cn("font-black text-sm truncate", titleColor)}>
                                    {activeContentData.data.title}
                                </h1>
                            </div>
                            <div className="flex items-center gap-2 shrink-0">
                                {konuUrl && (
                                    <Link
                                        href={konuUrl}
                                        className={cn(
                                            "inline-flex items-center gap-1.5 h-9 px-3 rounded-xl font-extrabold text-xs border transition-all",
                                            theme === 'dark'
                                                ? "bg-white/5 border-white/15 text-slate-200 hover:bg-white/10"
                                                : "bg-white border-2 border-slate-200 border-b-[3px] border-b-slate-300 text-slate-700 hover:bg-slate-50"
                                        )}
                                    >
                                        <FileText className="w-3.5 h-3.5 text-indigo-500" />
                                        <span>Özet &amp; Notlar</span>
                                    </Link>
                                )}
                                <FullscreenToggle
                                    elementRef={mainContentRef}
                                    className={cn("h-9 w-9 rounded-xl transition-colors", backBtnCls)}
                                />
                            </div>
                        </div>
                    )}

                    {/* MOBİL BAŞLIK — sadece mobilde, sadece content view'da */}
                    {!isFullscreen && view === 'content' && (
                        <div className={cn("md:hidden relative flex items-center justify-between gap-2 px-3 py-2.5 backdrop-blur-2xl border-b z-20 shrink-0", mobileHeaderBg)}>
                            <Button
                                variant="ghost"
                                size="sm"
                                onClick={() => setView('map')}
                                className={cn("h-9 px-2.5 rounded-xl gap-1 font-black text-xs shrink-0 cursor-pointer", mobileBackBtn)}
                            >
                                <ChevronLeft className="h-4 w-4" />
                                Konular
                            </Button>

                            <div className="flex items-center justify-center gap-1.5 min-w-0 flex-1 overflow-hidden px-1">
                                <GraduationCap className="w-3.5 h-3.5 text-emerald-500 shrink-0" />
                                <p className={cn("font-black text-xs truncate", titleColor)}>
                                    {activeContentData?.data.title}
                                </p>
                            </div>

                            <div className="flex items-center gap-1.5 shrink-0">
                                {konuUrl && (
                                    <Link
                                        href={konuUrl}
                                        aria-label="Konu Özeti"
                                        className={cn("h-9 w-9 rounded-xl flex items-center justify-center transition-colors", backBtnCls)}
                                    >
                                        <FileText className="w-4 h-4 text-indigo-500" />
                                    </Link>
                                )}
                                <button
                                    type="button"
                                    onClick={toggleTheme}
                                    aria-label="Tema Değiştir"
                                    className={cn("h-9 w-9 rounded-xl flex items-center justify-center transition-colors cursor-pointer", themeToggleCls)}
                                >
                                    {theme === 'dark' ? <Sun className="w-4 h-4" /> : <Moon className="w-4 h-4" />}
                                </button>
                                <FullscreenToggle
                                    elementRef={mainContentRef}
                                    className={cn("h-9 w-9 rounded-xl transition-colors", backBtnCls)}
                                />
                            </div>
                        </div>
                    )}

                    <div className="flex-1 min-h-0 relative w-full flex flex-col overflow-hidden">
                        {activeContentData ? (
                            <div className={cn("w-full h-full flex-1 min-h-0 flex flex-col", theme === "dark" ? "dark" : "")}>
                                <LessonContentViewer
                                    topic={activeContentData.data}
                                    courseId={course.id}
                                    unitId={activeContentData.unitId}
                                    courseTitle={activeContentData.courseTitle}
                                    unitTitle={activeContentData.unitTitle}
                                    onTopicComplete={handleTopicComplete}
                                    progress={localProgressMap[activeContentData.data.id]}
                                    onProgressUpdate={onProgressUpdate}
                                    isFullscreen={isFullscreen}
                                    onMultiAnswer={handleLocalMultiAnswer}
                                    onAllTfAnswered={handleLocalAllTfAnswered}
                                    isTeacherMode={false}
                                    animationSpeed="normal"
                                    presentationTheme={theme === 'dark' ? 'cosmic-dark' : 'clean-light'}
                                />
                            </div>
                        ) : (
                            <div className="flex h-full items-center justify-center flex-col gap-6 p-8 text-center animate-in fade-in zoom-in duration-500">
                                <div className={cn("p-8 rounded-full border shadow-xl", theme === 'dark' ? 'bg-slate-900/50 border-white/5 shadow-[0_0_50px_rgba(79,70,229,0.1)]' : 'bg-slate-100 border-slate-200')}>
                                    <BookOpen className={cn("h-24 w-24", theme === 'dark' ? 'text-indigo-500/50' : 'text-slate-300')} />
                                </div>
                                <div className="max-w-md space-y-2">
                                    <h3 className={cn("text-2xl font-bold", titleColor)}>Derse Başla</h3>
                                    <p className={subColor}>Soldaki menüden bir konu seçerek öğrenmeye başlayabilirsin.</p>
                                </div>
                            </div>
                        )}
                    </div>
                </main>
            </div>
        </div>
    );
}

export default function Page() {
    return (
        <Suspense fallback={
            <div className="flex h-[100dvh] items-center justify-center bg-[#f2f7ff]">
                <div className="w-14 h-14 rounded-2xl bg-gradient-to-br from-sky-500 to-indigo-600 flex items-center justify-center shadow-lg">
                    <BookOpen className="h-6 w-6 text-white animate-pulse" />
                </div>
            </div>
        }>
            <PageContent />
        </Suspense>
    );
}