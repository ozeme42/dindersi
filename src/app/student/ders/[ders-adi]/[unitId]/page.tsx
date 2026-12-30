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
import { doc, getDoc, getDocFromServer, getDocs, collection, onSnapshot, writeBatch, serverTimestamp, increment, query, orderBy, arrayUnion } from "firebase/firestore";
import { db } from "@/lib/firebase";
import { CourseSidebar } from "@/components/course-sidebar";
import { getCachedSteps, setCachedSteps } from "@/lib/lesson-cache";
import { fetchCurriculumFresh } from "@/lib/curriculum-fetch";
import { enterDocumentFullscreen } from "@/lib/fullscreen";

type LocalProgress = {
    answers: { [stepIndex: number]: any };
    score: number;
}

type Theme = 'dark' | 'light';

const EMPTY_TEST_COUNTS = {};
const MemoizedSidebar = React.memo(CourseSidebar);
const POINTS_PER_QUESTION = 100;

/**
 * Manifest'teki hasFlowContent bayrağı, yalnızca alt konularda akış olduğunda da true gelebiliyor.
 * Öğrenci tarafında "Ünite Akışını Başlat" butonunu yalnızca gerçekten akış içeriği olan ünitelerde
 * göstermek için statik akış dosyasının varlığını (veya önbelleği) kontrol ederiz.
 */
async function detectUnitFlowAvailability(units: Unit[]): Promise<Record<string, boolean>> {
    const candidates = (units || []).filter(u => Boolean((u as any).hasFlowContent));
    const entries = await Promise.all(candidates.map(async (unit) => {
        try {
            if ((getCachedSteps(unit.id)?.length || 0) > 0) {
                return [unit.id, true] as const;
            }
            const res = await fetch(`/curriculum/flows/${unit.id}.json`, { method: 'HEAD', cache: 'no-store' });
            return [unit.id, res.ok] as const;
        } catch {
            return [unit.id, false] as const;
        }
    }));
    return Object.fromEntries(entries);
}

function PageContent() {
    const params = useParams();
    const searchParams = useSearchParams();
    const router = useRouter();
    const { user } = useAuth();
    const courseId = params['ders-adi'] as string;
    const unitIdFromUrl = params.unitId as string;
    const userId = user?.uid ?? null;
    const { toast } = useToast();

    const [course, setCourse] = useState<Course | null>(null);
    const [isLoading, setIsLoading] = useState(true);
    const [isContentLoading, setIsContentLoading] = useState(false);
    const [contentSessionKey, setContentSessionKey] = useState(0);
    const [pendingContent, setPendingContent] = useState<Topic | Unit | null>(null);
    const [unitFlowAvailability, setUnitFlowAvailability] = useState<Record<string, boolean>>({});
    const [activeContent, setActiveContent] = useState<Topic | Unit | null>(null);
    const [completedTopics, setCompletedTopics] = useState<UserProgress>({});
    const [view, setView] = useState<'map' | 'content'>('map');
    const [localProgressMap, setLocalProgressMap] = useState<{ [topicId: string]: LocalProgress }>({});
    const mainContentRef = useRef<HTMLElement>(null);
    const [isFullscreen, setIsFullscreen] = useState(false);
    const { themeMode: globalTheme, setThemeMode: setGlobalTheme } = useTheme();
    const [theme, setTheme] = useState<Theme>('light');

    // Sadece sayfa ilk açıldığında URL'deki topicId'yi dikkate al (sonradan URL'yi biz senkronize ediyoruz).
    const initialTopicIdFromUrl = useRef<string | null>(searchParams.get('topicId')).current;
    const courseRequestRef = useRef(0);
    const contentRequestRef = useRef(0);
    const savingRef = useRef(false);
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
        return [...(course.units || [])]
            .sort((a, b) => (a.title || '').localeCompare(b.title || '', 'tr', { numeric: true }))
            .flatMap(unit =>
                [...(unit.topics || [])]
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
        return (rawSteps || []).filter(s => s.isPublished ?? true);
    }, []);

    const fetchStepsForContent = useCallback(async (contentId: string, unitId?: string): Promise<LessonStep[]> => {
        const targetUnitId = unitId || unitIdFromUrl;

        // 1. CANLI FIRESTORE ÖNCELİĞİ (Sunucudan güncel adımları al; her açılışta son sürüm gelir)
        try {
            if (courseId && targetUnitId) {
                const topicRef = doc(db, 'courses', courseId, 'units', targetUnitId, 'topics', contentId);
                const topicSnap = await getDocFromServer(topicRef).catch(() => getDoc(topicRef));
                if (topicSnap.exists() && Array.isArray(topicSnap.data()?.steps) && topicSnap.data().steps.length > 0) {
                    const liveSteps = topicSnap.data().steps;
                    setCachedSteps(contentId, liveSteps);
                    return filterPublishedSteps(liveSteps);
                }
            }
        } catch (e) {
            console.warn(`Firestore check for steps ${contentId} failed:`, e);
        }

        // 2. STATİK JSON YEDEĞİ (Firestore'da kayıt yoksa taze sürüm kontrolüyle çek)
        try {
            const res = await fetchCurriculumFresh(`/curriculum/flows/${contentId}.json`, undefined, true);
            if (res.ok) {
                const steps = await res.json();
                if (Array.isArray(steps) && steps.length > 0) {
                    setCachedSteps(contentId, steps);
                    return filterPublishedSteps(steps);
                }
            }
        } catch (e) {
            console.warn(`Could not fetch static flow for ${contentId}:`, e);
        }

        // 3. ÇEVRİMDIŞI ÖNBELLEK YEDEĞİ
        const cached = getCachedSteps(contentId);
        if (cached && cached.length > 0) {
            return filterPublishedSteps(cached);
        }

        return [];
    }, [courseId, unitIdFromUrl, filterPublishedSteps]);

    const fetchCourseData = useCallback(async () => {
        if (!courseId) return;
        const requestId = ++courseRequestRef.current;
        setIsLoading(true);
        try {
            const [progressSnap, userSnap, manifestRes] = await Promise.all([
                userId ? getDoc(doc(db, 'users', userId, 'progress', courseId)) : Promise.resolve(null),
                userId ? getDoc(doc(db, 'users', userId)) : Promise.resolve(null),
                fetchCurriculumFresh('/curriculum/manifest.json')
            ]);
            if (requestId !== courseRequestRef.current) return;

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
                if (requestId !== courseRequestRef.current) return;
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
            if (requestId !== courseRequestRef.current) return;

            if (!courseData) { return; }
            const sortedCourse: Course = {
                ...courseData,
                units: [...(courseData.units || [])]
                    .sort((a, b) => (a.title || '').localeCompare(b.title || '', 'tr', { numeric: true }))
                    .map(unit => ({
                        ...unit,
                        topics: [...(unit.topics || [])]
                            .sort((a, b) => (a.title || '').localeCompare(b.title || '', 'tr', { numeric: true }))
                    }))
            };
            const availability = await detectUnitFlowAvailability(sortedCourse.units || []);
            if (requestId !== courseRequestRef.current) return;
            setUnitFlowAvailability(availability);
            setCourse(sortedCourse);
        } catch (error: any) {
            console.error("Ders verisi alınırken hata:", error);
            if (requestId === courseRequestRef.current) {
                toast({ title: "Veri Hatası", description: error.message, variant: "destructive" });
            }
        } finally {
            if (requestId === courseRequestRef.current) {
                setIsLoading(false);
            }
        }
    }, [courseId, userId, toast]);

    // Ders değişince tüm ders durumunu sıfırla (kullanıcı belgesi güncellendiğinde tetiklenmez).
    useEffect(() => {
        courseRequestRef.current += 1;
        contentRequestRef.current += 1;
        setCourse(null);
        setActiveContent(null);
        setCompletedTopics({});
        setLocalProgressMap({});
        setUnitFlowAvailability({});
        setPendingContent(null);
        setIsContentLoading(false);
        setView('map');
    }, [courseId]);

    useEffect(() => { fetchCourseData(); }, [fetchCourseData]);

    const isTopicCompleted = useCallback((topicId: string) =>
        (completedTopics[topicId]?.completionCount || 0) > 0, [completedTopics]);

    const isTopicUnlocked = useCallback((topicId: string): boolean => {
        if (!topicId) return false;
        // Tamamlanmış konular tekrar çalışmak için her zaman açıktır.
        if (isTopicCompleted(topicId)) return true;
        const topicIndex = allTopicsInOrder.findIndex(t => t.id === topicId);
        if (topicIndex === -1) return false;
        // İlk konu her zaman açıktır; sonraki konular için önceki tüm konular bitmiş olmalıdır.
        if (topicIndex === 0) return true;
        return allTopicsInOrder.slice(0, topicIndex).every(t => isTopicCompleted(t.id));
    }, [allTopicsInOrder, isTopicCompleted]);

    useEffect(() => {
        if (isLoading || isContentLoading || allTopicsInOrder.length === 0 || activeContent) return;
        let cancelled = false;
        const requestId = ++contentRequestRef.current;

        const preloadTarget = async (content: Topic | Unit, openContent: boolean) => {
            const uId = (content as any).unitId || ('topics' in content ? content.id : unitIdFromUrl);
            const steps = await fetchStepsForContent(content.id, uId);
            if (cancelled || requestId !== contentRequestRef.current) return;
            setActiveContent({ ...content, steps });
            if (openContent) setView('content');
        };

        if (initialTopicIdFromUrl) {
            const initialTopic = allTopicsInOrder.find(t => t.id === initialTopicIdFromUrl);
            if (initialTopic) {
                if (isTopicUnlocked(initialTopic.id)) {
                    void preloadTarget(initialTopic, true);
                    return () => { cancelled = true; };
                }
                toast({
                    title: 'Konu Kilitli',
                    description: 'Bu konuya geçmek için önceki konuları tamamlamalısın.',
                });
                router.replace(`/student/ders/${courseId}/${unitIdFromUrl}`, { scroll: false });
            }
        }
        const unitTopics = allTopicsInOrder.filter(t => t.unitId === unitIdFromUrl);
        const searchPool = unitTopics.length > 0 ? unitTopics : allTopicsInOrder;
        const firstUncompletedTopic = searchPool.find(t => !isTopicCompleted(t.id) && isTopicUnlocked(t.id));
        const targetTopic = firstUncompletedTopic || searchPool[0] || allTopicsInOrder[0];
        if (targetTopic) {
            void preloadTarget(targetTopic, false);
        }
        return () => { cancelled = true; };
    }, [isLoading, isContentLoading, allTopicsInOrder, activeContent, isTopicCompleted, isTopicUnlocked, fetchStepsForContent, unitIdFromUrl, initialTopicIdFromUrl, toast, router, courseId]);

    const activeContentData = useMemo(() => {
        if (!course || !activeContent) return null;
        const isUnit = 'topics' in activeContent;
        let unitId = isUnit ? activeContent.id : (activeContent as any).unitId || '';
        let unitTitle = isUnit ? activeContent.title : (activeContent as any).unitTitle || '';
        return { type: isUnit ? 'unit' : 'topic', data: activeContent, unitId, courseTitle: course.title, unitTitle } as const;
    }, [course, activeContent]);

    const syncContentUrl = useCallback((content: Topic | Unit, targetUnitId?: string) => {
        if (typeof window === 'undefined') return;
        const isUnit = 'topics' in content;
        const selectedUnitId = targetUnitId || (content as any).unitId || (isUnit ? content.id : unitIdFromUrl);
        const basePath = `/student/ders/${courseId}/${selectedUnitId}`;
        const nextUrl = isUnit ? basePath : `${basePath}?topicId=${encodeURIComponent(content.id)}`;
        const currentUrl = `${window.location.pathname}${window.location.search}`;
        if (currentUrl !== nextUrl) {
            router.replace(nextUrl, { scroll: false });
        }
    }, [courseId, unitIdFromUrl, router]);

    const handleSelectContent = useCallback(async (content: Topic | Unit, options?: { updateUrl?: boolean; ignoreLock?: boolean }) => {
        if (!content?.id) return;
        void enterDocumentFullscreen();
        const isUnit = 'topics' in content;
        if (!isUnit && !options?.ignoreLock && !isTopicUnlocked(content.id)) {
            toast({
                title: 'Konu Kilitli',
                description: 'Bu konuya geçmek için önceki konuları tamamlamalısın.',
            });
            return;
        }
        if (isUnit && unitFlowAvailability[content.id] === false) {
            toast({
                title: 'Ünite Akışı Hazır Değil',
                description: 'Bu ünitenin akış içeriği henüz yayınlanmamış. Konulardan devam edebilirsin.'
            });
            return;
        }
        const uId = (content as any).unitId || (isUnit ? content.id : unitIdFromUrl);
        const requestId = ++contentRequestRef.current;
        const prevView = view;
        const prevActive = activeContent;
        setPendingContent(content);
        setIsContentLoading(true);
        setView('content');
        setContentSessionKey(prev => prev + 1);
        if (typeof window !== 'undefined' && window.innerWidth < 768) window.scrollTo(0, 0);
        try {
            const steps = await fetchStepsForContent(content.id, uId);
            if (requestId !== contentRequestRef.current) return;
            if (isUnit && steps.length === 0) {
                setPendingContent(null);
                setIsContentLoading(false);
                setView(prevView);
                setActiveContent(prevActive);
                setUnitFlowAvailability(prev => ({ ...prev, [content.id]: false }));
                toast({
                    title: 'Ünite Akışı Hazır Değil',
                    description: 'Bu ünitenin akış içeriği henüz yayınlanmamış. Konulardan devam edebilirsin.'
                });
                return;
            }
            setActiveContent({ ...content, steps });
            setIsContentLoading(false);
            setPendingContent(null);
            if (options?.updateUrl !== false) syncContentUrl(content, uId);
        } catch (error) {
            if (requestId !== contentRequestRef.current) return;
            console.error('Konu içeriği yüklenemedi:', error);
            setIsContentLoading(false);
            setPendingContent(null);
            setView(prevView);
            setActiveContent(prevActive);
            toast({
                title: 'İçerik Yüklenemedi',
                description: 'Lütfen tekrar deneyin.',
                variant: 'destructive'
            });
        }
    }, [unitIdFromUrl, unitFlowAvailability, toast, view, activeContent, fetchStepsForContent, syncContentUrl, isTopicUnlocked]);

    const onProgressUpdate = useCallback((topicId: string, newProgress: LocalProgress) => {
        setLocalProgressMap(prev => ({ ...prev, [topicId]: newProgress }));
    }, []);

    const navigateAfterCompletion = useCallback(async (contentId: string, isUnitFlow: boolean) => {
        const mapPath = `/student/ders/${courseId}/${activeContentData?.unitId || unitIdFromUrl}`;
        if (isUnitFlow) {
            setView('map');
            router.replace(mapPath, { scroll: false });
            return;
        }
        const currentIndex = allTopicsInOrder.findIndex(t => t.id === contentId);
        const nextTopic = currentIndex !== -1 ? allTopicsInOrder[currentIndex + 1] : undefined;
        if (nextTopic) {
            // Bu konu az önce tamamlandı; sıradaki konu artık açılmalı.
            await handleSelectContent(nextTopic, { ignoreLock: true });
            return;
        }
        // Son konu tamamlandı: mobilde haritaya dönülür, masaüstünde bitiş ekranı görünür kalır.
        setView('map');
        router.replace(mapPath, { scroll: false });
    }, [activeContentData?.unitId, allTopicsInOrder, courseId, handleSelectContent, router, unitIdFromUrl]);

    const handleTopicComplete = async (contentId: string, score: number) => {
        if (!course || !activeContentData) return;
        if (savingRef.current) return;
        const isUnitFlow = activeContentData.type === 'unit';

        if (!user) {
            toast({
                title: 'Giriş Yapılmadı',
                description: 'Puanlarını kaydetmek için öğrenci hesabınla giriş yapmalısın.'
            });
            await navigateAfterCompletion(contentId, isUnitFlow);
            return;
        }

        if (user.role !== 'student') {
            setView('map');
            router.replace(`/student/ders/${courseId}/${activeContentData.unitId || unitIdFromUrl}`, { scroll: false });
            toast({ title: "Bölüm Tamamlandı (Öğretmen Modu)", description: "Puanlar sadece öğrenciler için kaydedilir." });
            return;
        }

        savingRef.current = true;
        const currentCompletionData = completedTopics[contentId];
        const currentCompletionCount = currentCompletionData ? (currentCompletionData.completionCount || 0) : 0;
        const newCompletionCount = currentCompletionCount + 1;
        const willEarnPoints = currentCompletionCount < 2;
        const totalScore = willEarnPoints ? score : 0;
        const toastTitle = currentCompletionCount === 0 ? "Harika! Bölüm Bitti!" : "Bölüm Tekrarı!";
        const toastDescription = willEarnPoints
            ? `Tebrikler! Bu dersten toplam ${score} Puan kazandın!`
            : "Bu bölümü daha önce tamamladığın için tekrar puan kazanmadın.";

        try {
            const batch = writeBatch(db);
            const progressRef = doc(db, 'users', user.uid, 'progress', course.id);
            const userRef = doc(db, 'users', user.uid);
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
            setLocalProgressMap(prev => { const n = { ...prev }; delete n[contentId]; return n; });
            toast({ title: toastTitle, description: toastDescription, duration: 5000 });
        } catch (error) {
            console.error("Error saving progress:", error);
            toast({ title: "Hata", description: "İlerleme kaydedilemedi. Lütfen tekrar dene.", variant: "destructive" });
            throw error;
        } finally {
            savingRef.current = false;
        }

        await navigateAfterCompletion(contentId, isUnitFlow);
    };

    const handleContinueActive = useCallback(() => {
        if (!activeContentData) return;
        void enterDocumentFullscreen();
        const content = activeContentData.data;
        if (isTopicCompleted(content.id)) {
            void handleSelectContent(content, { updateUrl: true });
            return;
        }
        setView('content');
        syncContentUrl(content, activeContentData.unitId);
        if (typeof window !== 'undefined' && window.innerWidth < 768) window.scrollTo(0, 0);
    }, [activeContentData, isTopicCompleted, handleSelectContent, syncContentUrl]);

    const handleBackToMap = useCallback(() => {
        setView('map');
        const basePath = `/student/ders/${courseId}/${activeContentData?.unitId || unitIdFromUrl}`;
        if (typeof window !== 'undefined' && window.location.search) {
            router.replace(basePath, { scroll: false });
        }
    }, [activeContentData?.unitId, courseId, router, unitIdFromUrl]);

    const isUnitFlowAvailable = useCallback((unit: Unit) => {
        const known = unitFlowAvailability[unit.id];
        if (typeof known === 'boolean') return known;
        return Boolean((unit as any).hasFlowContent);
    }, [unitFlowAvailability]);

    const hasNextTopic = useMemo(() => {
        if (!activeContentData || activeContentData.type !== 'topic') return false;
        const idx = allTopicsInOrder.findIndex(t => t.id === activeContentData.data.id);
        return idx !== -1 && idx < allTopicsInOrder.length - 1;
    }, [activeContentData, allTopicsInOrder]);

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

    const isActiveContentCompleted = Boolean(activeContentData && isTopicCompleted(activeContentData.data.id));
    const headerTitle = isContentLoading
        ? (pendingContent?.title || 'Yükleniyor...')
        : (activeContentData?.data.title || '');
    const headerUnitTitle = isContentLoading
        ? (pendingContent && 'topics' in pendingContent ? pendingContent.title : (activeContentData?.unitTitle || activeUnitObj?.title || 'Ünite'))
        : (activeContentData?.unitTitle || 'Ünite');
    const activeTopicForSidebar = isContentLoading
        ? (pendingContent && !('topics' in pendingContent) ? (pendingContent as Topic) : null)
        : (activeContentData?.type === 'topic' ? activeContent : null);
    const pendingContentId = isContentLoading ? (pendingContent?.id ?? null) : null;
    const visibleKonuUrl = isContentLoading ? null : konuUrl;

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
                                        onClick={handleContinueActive}
                                        className="flex-1 h-10 rounded-xl bg-white text-emerald-700 font-black text-xs sm:text-sm flex items-center justify-center gap-1.5 shadow-sm active:scale-[0.98] transition-transform cursor-pointer"
                                    >
                                        <Play className="w-4 h-4 fill-emerald-600" />
                                        <span>{isActiveContentCompleted ? 'Tekrar Et' : 'Derse Devam Et'}</span>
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
                        activeTopic={activeTopicForSidebar}
                        activeUnitId={activeUnitObj?.id || unitIdFromUrl}
                        onSelectTopic={(topic) => handleSelectContent(topic)}
                        onSelectUnitFlow={(unit) => handleSelectContent(unit)}
                        isUnitFlowAvailable={isUnitFlowAvailable}
                        pendingContentId={pendingContentId}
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
                                    <span className="truncate max-w-[200px]">{headerUnitTitle}</span>
                                </span>
                                <h1 className={cn("font-black text-sm truncate", titleColor)}>
                                    {headerTitle}
                                </h1>
                            </div>
                            <div className="flex items-center gap-2 shrink-0">
                                {visibleKonuUrl && (
                                    <Link
                                        href={visibleKonuUrl}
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
                                onClick={handleBackToMap}
                                className={cn("h-9 px-2.5 rounded-xl gap-1 font-black text-xs shrink-0 cursor-pointer", mobileBackBtn)}
                            >
                                <ChevronLeft className="h-4 w-4" />
                                Konular
                            </Button>

                            <div className="flex items-center justify-center gap-1.5 min-w-0 flex-1 overflow-hidden px-1">
                                {isContentLoading ? (
                                    <Loader2 className="w-3.5 h-3.5 text-emerald-500 shrink-0 animate-spin" />
                                ) : (
                                    <GraduationCap className="w-3.5 h-3.5 text-emerald-500 shrink-0" />
                                )}
                                <p className={cn("font-black text-xs truncate", titleColor)}>
                                    {headerTitle}
                                </p>
                            </div>

                            <div className="flex items-center gap-1.5 shrink-0">
                                {visibleKonuUrl && (
                                    <Link
                                        href={visibleKonuUrl}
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
                        {isContentLoading ? (
                            <div className="flex h-full w-full items-center justify-center p-6">
                                <div className="flex flex-col items-center gap-4 text-center">
                                    <div className="w-16 h-16 rounded-2xl bg-gradient-to-br from-emerald-500 to-indigo-600 flex items-center justify-center shadow-lg shadow-emerald-500/20">
                                        <Loader2 className="h-7 w-7 text-white animate-spin" />
                                    </div>
                                    <div className="space-y-1">
                                        <p className={cn("font-black text-sm", titleColor)}>İçerik Yükleniyor...</p>
                                        {pendingContent?.title && (
                                            <p className={cn("text-xs font-bold", subColor)}>{pendingContent.title}</p>
                                        )}
                                    </div>
                                </div>
                            </div>
                        ) : activeContentData ? (
                            <div className={cn("w-full h-full flex-1 min-h-0 flex flex-col", theme === "dark" ? "dark" : "")}>
                                <LessonContentViewer
                                    key={`${activeContentData.data.id}-${contentSessionKey}`}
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
                                    autoFullscreen={true}
                                    animationSpeed="normal"
                                    presentationTheme={theme === 'dark' ? 'cosmic-dark' : 'clean-light'}
                                    completeButtonText={
                                        !hasNextTopic
                                            ? (activeContentData.type === 'unit' ? 'Üniteyi Tamamla' : 'Dersi Tamamla')
                                            : undefined
                                    }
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