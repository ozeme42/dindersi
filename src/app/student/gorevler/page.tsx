'use client';

import { useState, useEffect, useCallback, useRef, Suspense } from 'react';
import { useRouter, useSearchParams } from 'next/navigation';
import { Button } from '@/components/ui/button';
import { Card, CardContent } from '@/components/ui/card';
import { Badge } from '@/components/ui/badge';
import {
  Map, Lock, CheckCircle2, Play, ArrowRight, ChevronLeft, Loader2, Trophy, BookOpen, Gamepad2, Target, Lightbulb, Puzzle, Search, SortAsc, Link2, Skull, X, Gift, Compass, Sparkles
} from 'lucide-react';
import Link from 'next/link';
import { cn } from '@/lib/utils';
import { useAuth } from '@/context/auth-context';
import { getStudentCurriculum, getUserTopicProgress, claimTopicRewardAction } from './actions';
import type { Course, Topic, UserProgress } from "@/lib/types";
import { collection, getDocs, query, where, limit, doc, getDoc } from 'firebase/firestore';
import { db } from '@/lib/firebase';
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogDescription } from '@/components/ui/dialog';
import { useToast } from '@/hooks/use-toast';
import Confetti from 'react-dom-confetti';
import { MISSION_STEPS as SHARED_MISSION_STEPS } from '@/lib/mission-steps';

// --- SABİTLER ---
const TOPIC_REWARD = 10000;

// --- YARDIMCI FONKSİYON: FIREBASE VERİSİNİ TEMİZLEME ---
const serializeFirebaseData = (data: any): any => {
  if (data === null || data === undefined) return data;
  if (typeof data === 'object' && 'seconds' in data && 'nanoseconds' in data) {
    return new Date(data.seconds * 1000).toISOString();
  }
  if (Array.isArray(data)) {
    return data.map(serializeFirebaseData);
  }
  if (typeof data === 'object') {
    const newData: any = {};
    Object.keys(data).forEach(key => {
      newData[key] = serializeFirebaseData(data[key]);
    });
    return newData;
  }
  return data;
};

// İKONLAR
const TreasureIcon = () => (
  <svg xmlns="http://www.w3.org/2000/svg" width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"><path d="m19 6.8-.7-2.4a2 2 0 0 0-2.4-1.3l-8.2 2.3c-1.1.4-1.8 1.5-1.5 2.6l.6 2.1"/><path d="M5 16a2 2 0 0 1-1.3-2.4l1.4-4.8a2 2 0 0 1 2.4-1.3l12 3.4a2 2 0 0 1 1.3 2.4l-1.4 4.8a2 2 0 0 1-2.4 1.3L5 16z"/><path d="m10 13-1 3.5"/><path d="m13 14 1 3.5"/></svg>
);
const CrosshairIcon = (props: any) => (
    <svg xmlns="http://www.w3.org/2000/svg" width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" {...props}><circle cx="12" cy="12" r="10"/><line x1="22" y1="12" x2="18" y2="12"/><line x1="6" y1="12" x2="2" y2="12"/><line x1="12" y1="6" x2="12" y2="2"/><line x1="12" y1="22" x2="12" y2="18"/></svg>
);

const MissionBackground = () => (
    <div className="fixed inset-0 pointer-events-none z-0 overflow-hidden">
        <div className="absolute -top-36 left-1/4 w-[500px] h-[360px] bg-violet-200/40 rounded-full blur-[110px]" />
        <div className="absolute bottom-0 right-1/4 w-[420px] h-[340px] bg-sky-200/35 rounded-full blur-[110px]" />
    </div>
);

// --- OYUN LİSTESİ (Görünüm + Paylaşılan Sıra) ---
const MISSION_STEP_STYLES: Record<string, { icon: React.ReactNode; color: string; border: string; bg: string }> = {
    'kelime-avi': { icon: <Search className="w-5 h-5"/>, color: 'text-emerald-600', border: 'border-emerald-200', bg: 'bg-emerald-50' },
    'eslestirme': { icon: <Puzzle className="w-5 h-5"/>, color: 'text-sky-600', border: 'border-sky-200', bg: 'bg-sky-50' },
    'cumle-olusturma': { icon: <SortAsc className="w-5 h-5"/>, color: 'text-orange-600', border: 'border-orange-200', bg: 'bg-orange-50' },
    'kavram-avi': { icon: <Target className="w-5 h-5"/>, color: 'text-rose-600', border: 'border-rose-200', bg: 'bg-rose-50' },
    'adam-asmaca': { icon: <Skull className="w-5 h-5"/>, color: 'text-slate-700', border: 'border-slate-200', bg: 'bg-slate-100' },
    'hedefi-vur': { icon: <CrosshairIcon className="w-5 h-5" />, color: 'text-red-600', border: 'border-red-200', bg: 'bg-red-50' },
    'ilim-hazinesi': { icon: <TreasureIcon />, color: 'text-amber-600', border: 'border-amber-200', bg: 'bg-amber-50' },
    'bil-bakalim': { icon: <Lightbulb className="w-5 h-5"/>, color: 'text-yellow-600', border: 'border-yellow-200', bg: 'bg-yellow-50' },
    'dogru-yanlis-zinciri': { icon: <Link2 className="w-5 h-5"/>, color: 'text-cyan-600', border: 'border-cyan-200', bg: 'bg-cyan-50' },
    'milyoner-yarismasi': { icon: <Trophy className="w-5 h-5"/>, color: 'text-violet-600', border: 'border-violet-200', bg: 'bg-violet-50' },
};

const MISSION_STEPS = SHARED_MISSION_STEPS.map(step => ({
    ...step,
    ...(MISSION_STEP_STYLES[step.type] || {
        icon: <Gamepad2 className="w-5 h-5" />,
        color: 'text-violet-600',
        border: 'border-violet-200',
        bg: 'bg-violet-50',
    }),
}));

function StudentMissionsContent() {
  const { user } = useAuth();
  const { toast } = useToast();
  const router = useRouter();
  const searchParams = useSearchParams();
  const restoredSelectionRef = useRef<string | null>(null);

  const [courses, setCourses] = useState<(Course & { units: any[] })[]>([]);
  const [activeCourse, setActiveCourse] = useState<(Course & { units: any[] }) | null>(null);
  const [selectedTopic, setSelectedTopic] = useState<Topic | null>(null);

  const [gameData, setGameData] = useState<Record<string, { completed: boolean, score: number }>>({});
  const [rewardClaimed, setRewardClaimed] = useState(false);
  const [isClaiming, setIsClaiming] = useState(false);
  const [showConfetti, setShowConfetti] = useState(false);

  const [globalProgress, setGlobalProgress] = useState<UserProgress>({});
  const [isLoading, setIsLoading] = useState(true);

  const refreshData = useCallback(async () => {
    if (!user) return;
    try {
        const className = user.class ? user.class.split(" - ")[0].trim() : "";
        let classId = null;

        let coursesDataRaw = await getStudentCurriculum("", className);

        if (!coursesDataRaw || coursesDataRaw.length === 0) {
            if (className) {
                const q = query(collection(db, "classes"), where("name", "==", className));
                const snap = await getDocs(q);
                if (!snap.empty) classId = snap.docs[0].id;
            }
            if (classId) {
                coursesDataRaw = await getStudentCurriculum(classId, className);
            }
        }

        if (coursesDataRaw && coursesDataRaw.length > 0) {
            const [progressData, userSnap, rewardsSnap] = await Promise.all([
                getUserTopicProgress(user.uid),
                getDoc(doc(db, 'users', user.uid)),
                getDocs(query(
                    collection(db, 'scoreEvents'),
                    where('userId', '==', user.uid),
                    where('gameType', '==', 'topic-completion-reward'),
                    limit(100)
                ))
            ]);

            const mergedProgress = { ...(progressData || {}) };

            if (userSnap.exists()) {
                const completedTopics = userSnap.data()?.completedTopics || [];
                completedTopics.forEach((tId: string) => {
                    if (!mergedProgress[tId]) {
                        mergedProgress[tId] = { completionCount: 1, completed: true };
                    } else {
                        mergedProgress[tId].completed = true;
                        mergedProgress[tId].completionCount = Math.max(mergedProgress[tId].completionCount || 0, 1);
                    }
                });
            }

            rewardsSnap.forEach((doc: any) => {
                const data = doc.data();
                const topicId = data.context;
                if (topicId) {
                    if (!mergedProgress[topicId]) {
                        mergedProgress[topicId] = { completionCount: 0, completed: false };
                    }
                    mergedProgress[topicId].completed = true;
                    mergedProgress[topicId].completionCount = Math.max(mergedProgress[topicId].completionCount || 0, 1);
                }
            });

            setCourses(serializeFirebaseData(coursesDataRaw));
            setGlobalProgress(mergedProgress);
        }
    } catch (e) {
        console.error("Veri yenileme hatası:", e);
    }
  }, [user]);

  useEffect(() => {
    let isMounted = true;
    async function init() {
        if (isMounted) {
            setIsLoading(true);
            await refreshData();
            setIsLoading(false);
        }
    }
    init();
    return () => { isMounted = false; };
  }, [refreshData]);

  const handleTopicClick = useCallback(async (topic: Topic) => {
      setSelectedTopic(topic);
      setGameData({});
      setRewardClaimed(false);
      setShowConfetti(false);

      if (user) {
          try {
            const q = query(
                collection(db, 'scoreEvents'),
                where('userId', '==', user.uid),
                where('context', '==', topic.id)
            );

            const snapshot = await getDocs(q);
            const newData: Record<string, { completed: boolean, score: number }> = {};

            const gameTypeMap: Record<string, string> = {
                'Kelime Avı': 'kelime-avi',
                'kelime-avi': 'kelime-avi',
                'Eşleştirme': 'eslestirme',
                'Kavram Eşleştirme': 'eslestirme',
                'eslestirme': 'eslestirme',
                'Cümle Ustası': 'cumle-olusturma',
                'Cümle Oluşturma': 'cumle-olusturma',
                'cumle-olusturma': 'cumle-olusturma',
                'cumle-ustasi': 'cumle-olusturma',
                'Kavram Avı': 'kavram-avi',
                'kavram-avi': 'kavram-avi',
                'Adam Asmaca': 'adam-asmaca',
                'adam-asmaca': 'adam-asmaca',
                'Hedefi Vur': 'hedefi-vur',
                'hedefi-vur': 'hedefi-vur',
                'İlim Hazinesi': 'ilim-hazinesi',
                'ilim-hazinesi': 'ilim-hazinesi',
                'ilim': 'ilim-hazinesi',
                'Bil Bakalım': 'bil-bakalim',
                'bil-bakalim': 'bil-bakalim',
                'Doğru/Yanlış Zinciri': 'dogru-yanlis-zinciri',
                'dogru-yanlis-zinciri': 'dogru-yanlis-zinciri',
                'Milyoner Yarışması': 'milyoner-yarismasi',
                'milyoner-yarismasi': 'milyoner-yarismasi',
                'Kim 1000 Puan İster?': 'milyoner-yarismasi',
                'Milyoner': 'milyoner-yarismasi',
                'milyoner': 'milyoner-yarismasi',
            };

            snapshot.docs.forEach(doc => {
                const data = serializeFirebaseData(doc.data());
                const rawKey = data.gameId === 'ilim' ? 'ilim-hazinesi' : data.gameId === 'milyoner' ? 'milyoner-yarismasi' : data.gameId === 'cumle-ustasi' ? 'cumle-olusturma' : (data.gameId || data.gameType);
                const mappedType = gameTypeMap[rawKey] || gameTypeMap[data.gameType] || rawKey;

                const existing = newData[mappedType];
                const isCompleted = data.completed === true;
                const points = data.points || 0;

                if (!existing) {
                    newData[mappedType] = { completed: isCompleted, score: points };
                } else {
                    if (isCompleted) newData[mappedType].completed = true;
                    if (points > existing.score) newData[mappedType].score = points;
                }
            });
            setGameData(newData);

            const rewardQuery = query(
                collection(db, 'scoreEvents'),
                where('userId', '==', user.uid),
                where('context', '==', topic.id),
                where('gameType', '==', 'topic-completion-reward')
            );
            const rewardSnap = await getDocs(rewardQuery);
            if (!rewardSnap.empty) {
                setRewardClaimed(true);
                setGlobalProgress(prev => {
                  const safeTopicId = String(topic.id);
                  return {
                    ...prev,
                    [safeTopicId]: {
                        ...(prev[safeTopicId] || {}),
                        completionCount: 1,
                        completed: true
                    }
                  }
                });
            }

          } catch (e) { console.error(e); }
      }
  }, [user]);

  useEffect(() => {
    const courseIdParam = searchParams.get('courseId');
    const topicIdParam = searchParams.get('topicId');
    const restoreKey = `${courseIdParam || ''}:${topicIdParam || ''}`;
    if (!courseIdParam && !topicIdParam) return;
    if (courses.length === 0 || restoredSelectionRef.current === restoreKey) return;

    const matchedCourse = courseIdParam
      ? courses.find(c => c.id === courseIdParam)
      : courses.find(c => (c.units || []).some((u: any) => (u.topics || []).some((t: any) => t?.id === topicIdParam)));

    if (!matchedCourse) return;
    restoredSelectionRef.current = restoreKey;
    setActiveCourse(matchedCourse);

    if (topicIdParam) {
      const matchedTopic = (matchedCourse.units || [])
        .flatMap((u: any) => u.topics || [])
        .find((t: any) => t?.id === topicIdParam);
      if (matchedTopic) {
        void handleTopicClick(matchedTopic);
      }
    }
  }, [courses, searchParams, handleTopicClick]);

  const handleStartGame = (gameType: string) => {
    if (!activeCourse || !selectedTopic) return;
    const unit = activeCourse.units.find(u => (u.topics || []).some((t: any) => t?.id === selectedTopic.id));

    const params = new URLSearchParams({
        classId: user?.class || '',
        className: user?.class || '',
        courseId: activeCourse.id,
        courseName: activeCourse.title,
        unitId: unit?.id || '',
        unitName: unit?.title || '',
        topicId: selectedTopic.id,
        topicName: selectedTopic.title,
        mode: 'mission',
        threshold: '50'
    });

    router.push(`/oyunlar/${gameType}/oyun?${params.toString()}`);
  };

  const handleClaimReward = async () => {
      if (!user || !selectedTopic || isClaiming || rewardClaimed) return;

      const allCompleted = MISSION_STEPS.every(s => gameData[s.type]?.completed);
      if (!allCompleted) {
          toast({ title: "Hata", description: "Lütfen önce tüm oyunları tamamlayın.", variant: "destructive" });
          return;
      }

      setIsClaiming(true);
      try {
          const result = await claimTopicRewardAction(
              user.uid,
              selectedTopic.id,
              TOPIC_REWARD,
              selectedTopic.title
          );

          if (result.success) {
              setRewardClaimed(true);
              setShowConfetti(true);

              setGlobalProgress(prev => {
                  const safeTopicId = String(selectedTopic.id);
                  return {
                    ...prev,
                    [safeTopicId]: {
                        ...(prev[safeTopicId] || {}),
                        completionCount: (prev[safeTopicId]?.completionCount || 0) + 1,
                        completed: true
                    }
                  }
              });

              toast({
                  title: "Tebrikler! 🎉",
                  description: `${TOPIC_REWARD.toLocaleString()} XP hesabına eklendi.`,
                  className: "bg-emerald-600 text-white"
              });

              refreshData();
              setTimeout(() => setSelectedTopic(null), 2500);

          } else {
              toast({ title: "Hata", description: result.error || "Ödül alınamadı.", variant: "destructive" });
          }

      } catch (error) {
          console.error("Ödül alma hatası:", error);
          toast({ title: "Hata", description: "Beklenmedik bir hata oluştu.", variant: "destructive" });
      } finally {
          setIsClaiming(false);
      }
  };

  const isTopicCompleted = (topicId: string) => {
    const progress = globalProgress[String(topicId)] || globalProgress[topicId];
    return progress && (progress.completionCount > 0 || progress.completed === true);
  };

  if (isLoading && courses.length === 0) {
    return (
        <div className="min-h-[100dvh] flex items-center justify-center bg-[#f2f7ff]">
            <div className="w-14 h-14 rounded-2xl bg-gradient-to-br from-violet-500 to-purple-600 flex items-center justify-center shadow-lg">
                <Loader2 className="animate-spin h-6 w-6 text-white" />
            </div>
        </div>
    );
  }

  if (activeCourse) {
    const allTopics = activeCourse.units.flatMap(u => u.topics || []);

    return (
      <div className="min-h-[100dvh] bg-gradient-to-b from-[#eff6ff] via-[#f7faff] to-[#eef2ff] text-slate-900 px-3.5 sm:px-6 lg:px-8 pt-4 sm:pt-6 pb-28 md:pb-12 relative font-sans">
        <MissionBackground />
        <div className="relative z-10 max-w-6xl mx-auto">

          <div className="flex items-center gap-3 mb-6">
            <Button variant="outline" onClick={() => setActiveCourse(null)} className="bg-white border-2 border-slate-200 border-b-[3px] border-b-slate-300 text-slate-700 hover:bg-slate-50 font-extrabold rounded-xl shrink-0 h-10 px-3">
              <ChevronLeft className="mr-1 h-4 w-4"/> Derslere Dön
            </Button>
            <div className="flex-1 min-w-0">
               <h2 className="text-xl sm:text-2xl font-headline font-black text-slate-900 tracking-tight truncate">
                 {activeCourse.title}
               </h2>
            </div>
          </div>

          <div className="space-y-8 sm:space-y-12">
            {activeCourse.units.map((unit) => (
                <div key={unit.id} className="relative">
                    <div className="flex items-center gap-3 mb-4 sm:mb-5 px-0.5">
                        <div className="h-6 w-1.5 bg-gradient-to-b from-violet-500 to-fuchsia-500 rounded-full shrink-0"/>
                        <h3 className="text-base sm:text-xl font-headline font-black text-slate-900 uppercase tracking-wide break-words min-w-0">{unit.title}</h3>
                    </div>

                    <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4 sm:gap-5">
                        {(unit.topics || []).map((topic: Topic) => {
                            const currentIndex = allTopics.findIndex(t => t?.id === topic.id);
                            const prevTopic = currentIndex > 0 ? allTopics[currentIndex - 1] : null;

                            const isPrevCompleted = prevTopic ? isTopicCompleted(prevTopic.id) : false;
                            const isUnlocked = currentIndex === 0 || isPrevCompleted;
                            const isCompleted = isTopicCompleted(topic.id);

                            return (
                                <button
                                    key={topic.id}
                                    onClick={() => isUnlocked && handleTopicClick(topic)}
                                    disabled={!isUnlocked}
                                    className={cn(
                                        "group relative text-left h-full transition-all duration-200",
                                        isUnlocked ? "hover:-translate-y-1 active:translate-y-[1px]" : "opacity-70 cursor-not-allowed"
                                    )}
                                >
                                    <Card className={cn(
                                        "relative h-full border-2 border-b-[5px] transition-all duration-200 rounded-3xl overflow-hidden flex flex-col shadow-sm",
                                        isCompleted
                                            ? "bg-emerald-50/70 border-emerald-300 border-b-emerald-400"
                                            : isUnlocked
                                            ? "bg-white border-slate-200/90 border-b-slate-300/80 hover:border-violet-300"
                                            : "bg-slate-100/90 border-slate-200/70 border-b-slate-300/60"
                                    )}>
                                        <div className="absolute top-2 right-2 p-2 opacity-[0.06] pointer-events-none">
                                            <Gamepad2 className="w-20 h-20 text-violet-900 -rotate-12" />
                                        </div>

                                        <CardContent className="p-4 sm:p-5 flex flex-col h-full relative z-10">
                                            <div className="flex items-start justify-between gap-2 mb-3">
                                                <div className={cn(
                                                    "h-7 px-2.5 rounded-xl flex items-center justify-center font-extrabold text-[11px] border shrink-0",
                                                    isCompleted
                                                        ? "bg-emerald-500 text-white border-emerald-600"
                                                        : isUnlocked
                                                        ? "bg-violet-50 text-violet-700 border-violet-200"
                                                        : "bg-slate-200 text-slate-500 border-slate-300"
                                                )}>
                                                    {isCompleted ? <span className="flex items-center gap-1"><CheckCircle2 className="w-3 h-3"/> TAMAMLANDI</span> : `GÖREV ${currentIndex + 1}`}
                                                </div>

                                                <div className="flex items-center gap-1 bg-amber-50 border border-amber-200 px-2.5 py-1 rounded-xl text-[11px] font-black text-amber-700 shrink-0 tabular-nums">
                                                    <Trophy className="w-3 h-3 text-amber-500" />
                                                    <span>{TOPIC_REWARD.toLocaleString()} XP</span>
                                                </div>
                                            </div>

                                            <h4 className={cn(
                                                "font-headline font-black text-base sm:text-lg mb-4 line-clamp-2 leading-snug transition-colors break-words",
                                                isUnlocked ? "text-slate-900 group-hover:text-violet-700" : "text-slate-500"
                                            )}>
                                                {topic.title}
                                            </h4>

                                            <div className="mt-auto">
                                                <div className={cn(
                                                    "w-full h-11 rounded-2xl flex items-center justify-center text-sm font-extrabold transition-all border-b-[4px]",
                                                    isCompleted
                                                        ? "bg-emerald-500 border-emerald-700 text-white"
                                                        : isUnlocked
                                                        ? "bg-gradient-to-r from-violet-500 to-purple-600 border-purple-800/70 text-white shadow-sm group-hover:brightness-105"
                                                        : "bg-slate-200 border-slate-300 text-slate-500"
                                                )}>
                                                    {isUnlocked ? (
                                                        <span className="flex items-center gap-2">
                                                            {isCompleted ? "Tekrar Oyna" : "Görevi Başlat"} <Play className="w-3.5 h-3.5 fill-current" />
                                                        </span>
                                                    ) : (
                                                        <span className="flex items-center gap-2">
                                                            <Lock className="w-3.5 h-3.5" /> Kilitli
                                                        </span>
                                                    )}
                                                </div>
                                            </div>
                                        </CardContent>
                                    </Card>
                                </button>
                            );
                        })}
                    </div>
                </div>
            ))}
          </div>
        </div>

        {/* --- OYUN HARİTASI MODALI --- */}
        <Dialog open={!!selectedTopic} onOpenChange={(open) => !open && setSelectedTopic(null)}>
            <DialogContent className="bg-white border-2 border-slate-200 text-slate-900 max-w-2xl max-h-[90dvh] w-[calc(100%-1.5rem)] sm:w-full overflow-hidden flex flex-col p-0 shadow-2xl rounded-3xl">
                <DialogDescription className="sr-only">Görev detayları ve oyun listesi</DialogDescription>

                <div className="absolute left-1/2 top-1/2 -translate-x-1/2 -translate-y-1/2 z-50 pointer-events-none">
                    <Confetti active={showConfetti} config={{ elementCount: 200, spread: 360, startVelocity: 40 }} />
                </div>

                <DialogHeader className="p-4 sm:p-6 pb-4 pr-10 sm:pr-12 border-b border-slate-100 bg-gradient-to-r from-violet-50 via-purple-50 to-indigo-50 relative overflow-hidden shrink-0">
                    <DialogTitle className="text-base sm:text-xl font-headline font-black flex items-center gap-2.5 sm:gap-3 text-slate-900 relative z-10 min-w-0">
                        <div className="w-9 h-9 bg-gradient-to-br from-violet-500 to-purple-600 text-white rounded-xl flex items-center justify-center shadow-sm shrink-0">
                            <Map className="h-5 w-5"/>
                        </div>
                        <span className="break-words min-w-0 text-left">{selectedTopic?.title}</span>
                    </DialogTitle>
                    <div className="flex flex-wrap items-center gap-2 mt-2 relative z-10">
                        <Badge variant="outline" className="border-amber-300 text-amber-800 bg-amber-100/80 font-extrabold">
                            <Trophy className="w-3 h-3 mr-1 text-amber-600" /> Ödül: {TOPIC_REWARD.toLocaleString()} XP
                        </Badge>
                        <span className="text-slate-500 text-xs font-semibold">Tüm oyunları tamamla!</span>
                    </div>
                </DialogHeader>

                <div className="flex-1 overflow-y-auto p-4 sm:p-6 relative bg-[#f8fbff]">
                    <div className="absolute left-[39px] sm:left-[51px] top-6 bottom-6 w-0.5 bg-slate-200 z-0">
                        <div className="absolute inset-0 bg-gradient-to-b from-violet-400 via-purple-400 to-transparent opacity-60" />
                    </div>

                    <div className="space-y-4 sm:space-y-5">
                        {MISSION_STEPS.map((step, index) => {
                            const data = gameData[step.type] || { completed: false, score: 0 };
                            const isPassed = data.completed;
                            let isUnlocked = false;

                            if (index === 0) {
                                isUnlocked = true;
                            } else {
                                const prevStep = MISSION_STEPS[index - 1];
                                const prevData = gameData[prevStep.type] || { completed: false };
                                isUnlocked = prevData.completed;
                            }

                            return (
                                <div key={step.type} className={cn(
                                    "relative z-10 group flex items-start sm:items-center gap-3 sm:gap-4 p-0.5 rounded-2xl transition-all duration-200",
                                    isUnlocked ? "opacity-100" : "opacity-60 pointer-events-none"
                                )}>
                                    <div className={cn(
                                        "w-10 h-10 sm:w-12 sm:h-12 mt-2 sm:mt-0 rounded-full flex items-center justify-center border-4 shrink-0 shadow-sm z-10 bg-white font-black",
                                        isPassed ? "border-emerald-400 text-emerald-600" :
                                        isUnlocked ? "border-violet-500 text-violet-600" :
                                        "border-slate-300 text-slate-400 bg-slate-100"
                                    )}>
                                        {isPassed ? <CheckCircle2 className="h-5 w-5 sm:h-6 sm:w-6"/> : isUnlocked ? <span className="text-base sm:text-lg">{index + 1}</span> : <Lock className="h-4 w-4 sm:h-5 sm:w-5"/>}
                                    </div>

                                    <div className={cn(
                                        "flex-1 min-w-0 flex flex-col sm:flex-row sm:items-center justify-between gap-3 p-3.5 sm:p-4 rounded-2xl border-2 border-b-[4px] transition-all",
                                        isPassed ? "bg-emerald-50/70 border-emerald-200 border-b-emerald-300" :
                                        isUnlocked ? "bg-white border-slate-200 border-b-slate-300 shadow-sm" :
                                        "bg-slate-100 border-slate-200/80 border-b-slate-300/60"
                                    )}>
                                        <div className="flex items-center gap-3 min-w-0">
                                            <div className={cn("p-2.5 rounded-xl border shrink-0", step.bg, step.border, step.color)}>
                                                {step.icon}
                                            </div>
                                            <div className="min-w-0 flex-1">
                                                <h4 className={cn("font-extrabold text-sm md:text-base break-words", isPassed ? "text-emerald-900" : "text-slate-900")}>
                                                    {step.label}
                                                </h4>
                                                <div className="flex flex-col gap-0.5">
                                                    <p className="text-xs text-slate-500 font-semibold break-words">{step.desc}</p>
                                                    <span className={cn("text-[10px] font-bold uppercase tracking-wider", isPassed ? "text-emerald-600" : "text-slate-400")}>
                                                        {isPassed ? "Tamamlandı" : "Görevi Tamamla"}
                                                    </span>
                                                </div>
                                            </div>
                                        </div>

                                        <div className="flex sm:flex-col items-center sm:items-end justify-between sm:justify-center gap-2 pt-2 sm:pt-0 border-t sm:border-t-0 border-slate-100 shrink-0">
                                            {data.score > 0 ? (
                                                <Badge variant="secondary" className={cn("text-[10px] font-extrabold", isPassed ? "bg-emerald-100 text-emerald-800 border border-emerald-200" : "bg-slate-100 text-slate-600")}>
                                                    {data.score.toLocaleString()} XP
                                                </Badge>
                                            ) : <span className="sm:hidden" />}

                                            <Button
                                                size="sm"
                                                disabled={!isUnlocked}
                                                onClick={() => handleStartGame(step.type)}
                                                className={cn("h-9 px-4 text-xs font-extrabold rounded-xl transition-all border-b-[3px]",
                                                isPassed ? "bg-emerald-500 hover:bg-emerald-600 border-emerald-700 text-white" :
                                                isUnlocked ? "bg-gradient-to-r from-violet-500 to-purple-600 border-purple-800 text-white hover:brightness-105" :
                                                "bg-slate-200 border-slate-300 text-slate-500"
                                            )}
                                            >
                                                {isPassed ? "Tekrarla" : isUnlocked ? "Başla" : "Kilitli"}
                                            </Button>
                                        </div>
                                    </div>
                                </div>
                            )
                        })}
                    </div>

                    <div className="mt-7 relative z-10 pb-2">
                        <div className={cn(
                            "flex items-center justify-center p-6 rounded-3xl border-2 border-dashed transition-all flex-col",
                            MISSION_STEPS.every(s => (gameData[s.type]?.completed))
                                ? "border-amber-400 bg-amber-50/90"
                                : "border-slate-300 bg-white"
                        )}>
                            <div className={cn("w-14 h-14 mb-3 rounded-2xl flex items-center justify-center transition-all border-2",
                                MISSION_STEPS.every(s => (gameData[s.type]?.completed)) ? "bg-amber-400 border-amber-500 text-amber-950 animate-bounce" : "bg-slate-100 border-slate-200 text-slate-400"
                            )}>
                                <Trophy className="h-7 w-7" />
                            </div>

                            <h4 className={cn("font-headline font-black text-lg", MISSION_STEPS.every(s => (gameData[s.type]?.completed)) ? "text-amber-700" : "text-slate-600")}>
                                BÖLÜM SONU ÖDÜLÜ
                            </h4>

                            <p className="text-xs text-slate-500 font-semibold mt-1 mb-4 text-center">
                                {rewardClaimed
                                    ? "Bu bölümün ödülünü zaten aldın!"
                                    : `Tüm görevleri tamamla, ${TOPIC_REWARD.toLocaleString()} XP kazan!`}
                            </p>

                            {MISSION_STEPS.every(s => (gameData[s.type]?.completed)) && (
                                <Button
                                    onClick={handleClaimReward}
                                    disabled={rewardClaimed || isClaiming}
                                    className={cn(
                                        "w-full h-12 font-black text-base rounded-2xl border-b-[4px] shadow-md transition-all",
                                        rewardClaimed
                                            ? "bg-emerald-100 text-emerald-800 border border-emerald-300 cursor-default"
                                            : "bg-gradient-to-r from-amber-400 to-orange-500 border-orange-700 text-white hover:brightness-105"
                                    )}
                                >
                                    {isClaiming ? <Loader2 className="animate-spin" /> :
                                     rewardClaimed ? <span className="flex items-center gap-2"><CheckCircle2 className="w-5 h-5"/> Ödül Alındı</span> :
                                     <span className="flex items-center gap-2"><Gift className="w-5 h-5"/> Ödülü Al</span>}
                                </Button>
                            )}
                        </div>
                    </div>
                </div>
            </DialogContent>
        </Dialog>
      </div>
    );
  }

  // --- DERS LİSTESİ ---
  return (
    <div className="min-h-[100dvh] bg-gradient-to-b from-[#eff6ff] via-[#f7faff] to-[#eef2ff] text-slate-900 px-3.5 sm:px-6 lg:px-8 pt-4 sm:pt-6 pb-28 md:pb-12 relative overflow-x-hidden font-sans">
      <MissionBackground />
      <div className="relative z-10 max-w-6xl mx-auto space-y-5 sm:space-y-6">
        {/* Mobil Üst Başlık */}
        <div className="flex items-center gap-3 md:hidden">
            <Button asChild variant="outline" size="icon" className="w-10 h-10 rounded-xl bg-white border-2 border-slate-200 border-b-[3px] border-b-slate-300 text-slate-600 shrink-0">
                <Link href="/student"><ChevronLeft className="w-5 h-5" /></Link>
            </Button>
            <div className="min-w-0">
                <p className="text-[11px] font-extrabold text-violet-600 uppercase tracking-widest">Macera Sezonu</p>
                <h1 className="text-xl font-headline font-black text-slate-900 truncate">Görev Yolculuğu</h1>
            </div>
        </div>

        {/* Modern Hero Header */}
        <div className="relative rounded-3xl p-4 sm:p-6 bg-gradient-to-r from-violet-500 via-purple-500 to-fuchsia-600 border-2 border-purple-300/40 border-b-[5px] border-b-purple-900/60 shadow-[0_14px_34px_-12px_rgba(147,51,234,0.38)] overflow-hidden text-white">
            <div className="absolute inset-x-0 top-0 h-px bg-gradient-to-r from-transparent via-white/50 to-transparent" />

            <div className="relative z-10 flex flex-col lg:flex-row lg:items-center justify-between gap-4 sm:gap-6">
                <div className="flex items-start sm:items-center gap-3.5 min-w-0">
                    <div className="w-12 h-12 sm:w-14 sm:h-14 rounded-2xl bg-white/20 backdrop-blur-sm border border-white/35 flex items-center justify-center shadow-inner text-white shrink-0">
                        <Compass className="w-6 h-6 sm:w-7 sm:h-7" />
                    </div>
                    <div className="min-w-0">
                        <h2 className="text-lg sm:text-2xl font-headline font-black text-white leading-tight">
                            Görev Yolculuğu
                        </h2>
                        <p className="text-purple-50/90 text-xs sm:text-sm max-w-xl font-semibold mt-1">
                            Dersini seç, 10 eğlenceli mini oyunu sırayla tamamla ve bölüm başı {TOPIC_REWARD.toLocaleString()} XP kazan!
                        </p>
                    </div>
                </div>

                <div className="grid grid-cols-2 sm:flex sm:flex-nowrap gap-2.5 sm:gap-3 shrink-0 w-full lg:w-auto">
                    <div className="bg-white/15 backdrop-blur-md border border-white/25 rounded-2xl p-2.5 sm:px-4 sm:py-3 min-w-0 sm:min-w-[115px] flex flex-col items-center justify-center text-center">
                        <BookOpen className="w-4 h-4 text-white mb-1" />
                        <span className="text-lg sm:text-xl font-black text-white tabular-nums leading-none">{courses.length}</span>
                        <span className="text-[10px] font-bold text-purple-100 uppercase tracking-wider mt-1">Aktif Ders</span>
                    </div>
                    <div className="bg-white/15 backdrop-blur-md border border-white/25 rounded-2xl p-2.5 sm:px-4 sm:py-3 min-w-0 sm:min-w-[125px] flex flex-col items-center justify-center text-center">
                        <Trophy className="w-4 h-4 text-amber-300 mb-1" />
                        <span className="text-lg sm:text-xl font-black text-amber-200 tabular-nums leading-none">+{TOPIC_REWARD.toLocaleString()}</span>
                        <span className="text-[10px] font-bold text-purple-100 uppercase tracking-wider mt-1">Bölüm XP</span>
                    </div>
                </div>
            </div>
        </div>

        {courses.length > 0 ? (
            <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4 sm:gap-6 pb-4">
            {courses.map((course) => {
                const totalTopics = course.units.reduce((acc, u) => acc + (u.topics?.length || 0), 0);
                let completedTopicsInCourse = 0;
                course.units.forEach(u => {
                    u.topics?.forEach(t => {
                        if (isTopicCompleted(t.id)) completedTopicsInCourse++;
                    });
                });
                const percent = totalTopics > 0 ? Math.round((completedTopicsInCourse / totalTopics) * 100) : 0;

                return (
                <div
                    key={course.id}
                    onClick={() => setActiveCourse(course)}
                    className="group relative cursor-pointer h-full"
                >
                    <Card className="relative h-full bg-white border-2 border-slate-200/90 border-b-[5px] border-b-slate-300/80 hover:border-violet-300 hover:-translate-y-1 active:translate-y-[1px] transition-all duration-200 rounded-3xl overflow-hidden flex flex-col shadow-[0_12px_30px_-14px_rgba(147,51,234,0.12)]">
                        <div className="h-32 bg-gradient-to-br from-violet-50 via-purple-50 to-indigo-100 border-b border-slate-100 flex items-center justify-center relative overflow-hidden">
                            <div className="w-16 h-16 bg-gradient-to-br from-violet-500 to-purple-600 rounded-2xl flex items-center justify-center shadow-lg shadow-purple-500/25 text-white group-hover:scale-110 transition-transform duration-300">
                                <Sparkles className="h-8 w-8" />
                            </div>
                            <div className="absolute bottom-3 right-3">
                                <Badge className="bg-white text-violet-700 border-2 border-violet-200 font-extrabold shadow-sm">
                                    {course.units.length} Ünite
                                </Badge>
                            </div>
                        </div>

                        <div className="p-4 sm:p-6 flex-1 flex flex-col">
                            <h3 className="text-lg sm:text-xl font-headline font-black text-slate-900 group-hover:text-violet-600 transition-colors line-clamp-2 leading-tight mb-4 break-words">
                                {course.title}
                            </h3>

                            <div className="mt-auto space-y-4">
                                <div className="space-y-1.5">
                                    <div className="flex justify-between text-xs text-slate-500 font-extrabold uppercase tracking-wider">
                                        <span>Tamamlanan</span>
                                        <span className="tabular-nums text-violet-700">{completedTopicsInCourse}/{totalTopics} Konu</span>
                                    </div>
                                    <div className="h-2.5 w-full bg-slate-100 rounded-full overflow-hidden border border-slate-200 p-[1px]">
                                        <div
                                            className="h-full bg-gradient-to-r from-violet-500 to-fuchsia-500 rounded-full transition-all duration-700 ease-out"
                                            style={{ width: `${percent}%` }}
                                        />
                                    </div>
                                </div>
                                <div className="w-full flex items-center justify-center gap-2 py-3 rounded-2xl text-sm font-black bg-gradient-to-r from-violet-500 to-purple-600 border-b-[4px] border-b-purple-800/70 text-white shadow-sm group-hover:brightness-105 transition-all">
                                    Maceraya Başla <ArrowRight className="h-4 w-4" />
                                </div>
                            </div>
                        </div>
                    </Card>
                </div>
                )
            })}
            </div>
        ) : (
            <div className="text-center py-14 px-6 border-2 border-dashed border-slate-300 rounded-3xl bg-white">
                <div className="w-16 h-16 bg-violet-50 border-2 border-violet-200 rounded-2xl flex items-center justify-center mx-auto mb-4">
                    <X className="h-8 w-8 text-violet-500" />
                </div>
                <p className="text-slate-900 text-lg font-headline font-black">Bu sınıfa ait ders bulunamadı.</p>
                <p className="text-slate-500 text-sm font-medium mt-1">Öğretmeniniz henüz içerik eklememiş olabilir.</p>
            </div>
        )}
      </div>
    </div>
  );
}

export default function StudentMissionsPage() {
  return (
    <Suspense
      fallback={
        <div className="min-h-[100dvh] flex items-center justify-center bg-[#f2f7ff]">
          <div className="w-14 h-14 rounded-2xl bg-gradient-to-br from-violet-500 to-purple-600 flex items-center justify-center shadow-lg">
            <Loader2 className="animate-spin h-6 w-6 text-white" />
          </div>
        </div>
      }
    >
      <StudentMissionsContent />
    </Suspense>
  );
}
