'use client';

import { useState, useEffect, useCallback, useRef, useMemo, Suspense } from 'react';
import { useRouter, useSearchParams } from 'next/navigation';
import { Button } from '@/components/ui/button';
import { Card, CardContent } from '@/components/ui/card';
import { Badge } from '@/components/ui/badge';
import {
  Map,
  Lock,
  CheckCircle2,
  Play,
  ArrowRight,
  ChevronLeft,
  Loader2,
  Trophy,
  BookOpen,
  Gamepad2,
  Search,
  SortAsc,
  Link2,
  X,
  Gift,
  Compass,
  Sparkles,
  Lightbulb,
  Footprints,
  SkipForward,
  Target,
  Layers,
} from 'lucide-react';
import Link from 'next/link';
import { cn } from '@/lib/utils';
import { useAuth } from '@/context/auth-context';
import {
  getStudentCurriculum,
  getUserTopicProgress,
  claimTopicRewardAction,
  getTopicMissionAvailabilityAction,
} from './actions';
import type { Course, Topic, UserProgress } from '@/lib/types';
import { collection, getDocs, query, where, limit, doc, getDoc } from 'firebase/firestore';
import { db } from '@/lib/firebase';
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogDescription } from '@/components/ui/dialog';
import { useToast } from '@/hooks/use-toast';
import Confetti from 'react-dom-confetti';
import { MISSION_STEPS as SHARED_MISSION_STEPS, buildMissionsReturnUrl } from '@/lib/mission-steps';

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
    Object.keys(data).forEach((key) => {
      newData[key] = serializeFirebaseData(data[key]);
    });
    return newData;
  }
  return data;
};

// İKONLAR
const TreasureIcon = () => (
  <svg xmlns="http://www.w3.org/2000/svg" width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
    <path d="m19 6.8-.7-2.4a2 2 0 0 0-2.4-1.3l-8.2 2.3c-1.1.4-1.8 1.5-1.5 2.6l.6 2.1" />
    <path d="M5 16a2 2 0 0 1-1.3-2.4l1.4-4.8a2 2 0 0 1 2.4-1.3l12 3.4a2 2 0 0 1 1.3 2.4l-1.4 4.8a2 2 0 0 1-2.4 1.3L5 16z" />
    <path d="m10 13-1 3.5" />
    <path d="m13 14 1 3.5" />
  </svg>
);

const MissionBackground = () => (
  <div className="fixed inset-0 pointer-events-none z-0 overflow-hidden">
    <div className="absolute -top-36 left-1/4 w-[500px] h-[360px] bg-violet-200/40 rounded-full blur-[110px]" />
    <div className="absolute bottom-0 right-1/4 w-[420px] h-[340px] bg-sky-200/35 rounded-full blur-[110px]" />
  </div>
);

const MISSION_STEP_STYLES: Record<string, { icon: React.ReactNode; color: string; border: string; bg: string }> = {
  'kelime-avi': { icon: <Search className="w-5 h-5" />, color: 'text-emerald-600', border: 'border-emerald-200', bg: 'bg-emerald-50' },
  'bil-bakalim': { icon: <Lightbulb className="w-5 h-5" />, color: 'text-teal-600', border: 'border-teal-200', bg: 'bg-teal-50' },
  'eslestirme': { icon: <Layers className="w-5 h-5" />, color: 'text-cyan-600', border: 'border-cyan-200', bg: 'bg-cyan-50' },
  'ilim-hazinesi': { icon: <TreasureIcon />, color: 'text-amber-600', border: 'border-amber-200', bg: 'bg-amber-50' },
  'cumle-olusturma': { icon: <SortAsc className="w-5 h-5" />, color: 'text-orange-600', border: 'border-orange-200', bg: 'bg-orange-50' },
  'dogru-yol-kosucusu': { icon: <Footprints className="w-5 h-5" />, color: 'text-sky-600', border: 'border-sky-200', bg: 'bg-sky-50' },
  'dogru-yanlis-zinciri': { icon: <Link2 className="w-5 h-5" />, color: 'text-rose-600', border: 'border-rose-200', bg: 'bg-rose-50' },
  'acik-uclu-cevapla': { icon: <BookOpen className="w-5 h-5" />, color: 'text-indigo-600', border: 'border-indigo-200', bg: 'bg-indigo-50' },
  'milyoner-yarismasi': { icon: <Trophy className="w-5 h-5" />, color: 'text-violet-600', border: 'border-violet-200', bg: 'bg-violet-50' },
};

const MISSION_STEPS = SHARED_MISSION_STEPS.map((step) => ({
  ...step,
  ...(MISSION_STEP_STYLES[step.type] || {
    icon: <Gamepad2 className="w-5 h-5" />,
    color: 'text-violet-600',
    border: 'border-violet-200',
    bg: 'bg-violet-50',
  }),
}));

const GAME_TYPE_MAP: Record<string, string> = {
  'Kelime Avı': 'kelime-avi',
  'kelime-avi': 'kelime-avi',
  'Bil Bakalım': 'bil-bakalim',
  'bil-bakalim': 'bil-bakalim',
  'Kavram Eşleştirme': 'eslestirme',
  'Eşleştirme': 'eslestirme',
  'Eşleştir': 'eslestirme',
  'eslestirme': 'eslestirme',
  'İlim Hazinesi': 'ilim-hazinesi',
  'ilim-hazinesi': 'ilim-hazinesi',
  'ilim': 'ilim-hazinesi',
  'Cümle Ustası': 'cumle-olusturma',
  'Cümle Oluşturma': 'cumle-olusturma',
  'cumle-olusturma': 'cumle-olusturma',
  'cumle-ustasi': 'cumle-olusturma',
  'Doğru Kapı': 'dogru-yol-kosucusu',
  'Doğru Yol Koşucusu': 'dogru-yol-kosucusu',
  'dogru-yol-kosucusu': 'dogru-yol-kosucusu',
  'dogru-kapi': 'dogru-yol-kosucusu',
  'Doğru/Yanlış Zinciri': 'dogru-yanlis-zinciri',
  'dogru-yanlis-zinciri': 'dogru-yanlis-zinciri',
  'Açık Uçlu Cevaplama': 'acik-uclu-cevapla',
  'Açık Uçlu': 'acik-uclu-cevapla',
  'acik-uclu-cevapla': 'acik-uclu-cevapla',
  'Milyoner Yarışması': 'milyoner-yarismasi',
  'milyoner-yarismasi': 'milyoner-yarismasi',
  'Kim 1000 Puan İster?': 'milyoner-yarismasi',
  'Milyoner': 'milyoner-yarismasi',
  'milyoner': 'milyoner-yarismasi',
};

function StudentMissionsContent() {
  const { user } = useAuth();
  const { toast } = useToast();
  const router = useRouter();
  const searchParams = useSearchParams();
  const restoredSelectionRef = useRef<string | null>(null);
  const autoClaimAttemptedRef = useRef<string | null>(null);
  const rewardCloseTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const claimRewardRequested = searchParams.get('claimReward') === '1';

  const [courses, setCourses] = useState<(Course & { units: any[] })[]>([]);
  const [activeCourse, setActiveCourse] = useState<(Course & { units: any[] }) | null>(null);
  const [selectedTopic, setSelectedTopic] = useState<Topic | null>(null);
  const [selectedUnitId, setSelectedUnitId] = useState<string>('');

  const [gameData, setGameData] = useState<Record<string, { completed: boolean; score: number }>>({});
  const [availableSteps, setAvailableSteps] = useState<string[] | null>(null);
  const [isTopicLoading, setIsTopicLoading] = useState(false);
  const [rewardClaimed, setRewardClaimed] = useState(false);
  const [isClaiming, setIsClaiming] = useState(false);
  const [showConfetti, setShowConfetti] = useState(false);

  const [globalProgress, setGlobalProgress] = useState<UserProgress>({});
  const [isLoading, setIsLoading] = useState(true);
  const [courseSearch, setCourseSearch] = useState('');
  const [topicSearch, setTopicSearch] = useState('');

  const refreshData = useCallback(async () => {
    if (!user) return;
    try {
      const className = user.class ? user.class.split(' - ')[0].trim() : '';
      let classId = null;

      let coursesDataRaw = await getStudentCurriculum('', className);

      if (!coursesDataRaw || coursesDataRaw.length === 0) {
        if (className) {
          const q = query(collection(db, 'classes'), where('name', '==', className));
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
          getDocs(
            query(
              collection(db, 'scoreEvents'),
              where('userId', '==', user.uid),
              where('gameType', '==', 'topic-completion-reward'),
              limit(100)
            )
          ),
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

        rewardsSnap.forEach((d: any) => {
          const data = d.data();
          const tId = data.context;
          if (tId) {
            if (!mergedProgress[tId]) {
              mergedProgress[tId] = { completionCount: 0, completed: false };
            }
            mergedProgress[tId].completed = true;
            mergedProgress[tId].completionCount = Math.max(mergedProgress[tId].completionCount || 0, 1);
          }
        });

        setCourses(serializeFirebaseData(coursesDataRaw));
        setGlobalProgress(mergedProgress);
      }
    } catch (e) {
      console.error('Veri yenileme hatası:', e);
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
    return () => {
      isMounted = false;
    };
  }, [refreshData]);

  const handleTopicClick = useCallback(
    async (topic: Topic, courseOverride?: (Course & { units: any[] }) | null) => {
      const ownerCourse = courseOverride ?? activeCourse;
      const unitObj = ownerCourse?.units?.find((u: any) => (u.topics || []).some((t: any) => t?.id === topic.id));
      const resolvedUnitId = unitObj?.id || '';

      if (rewardCloseTimerRef.current) {
        clearTimeout(rewardCloseTimerRef.current);
        rewardCloseTimerRef.current = null;
      }
      setSelectedTopic(topic);
      setSelectedUnitId(resolvedUnitId);
      setGameData({});
      setAvailableSteps(null);
      setIsTopicLoading(true);
      setRewardClaimed(false);
      setShowConfetti(false);

      try {
        const availabilityPromise = getTopicMissionAvailabilityAction({
          courseId: ownerCourse?.id,
          unitId: resolvedUnitId || undefined,
          topicId: topic.id,
        });

        if (user) {
          const [scoresSnap, rewardSnap, availability] = await Promise.all([
            getDocs(
              query(
                collection(db, 'scoreEvents'),
                where('userId', '==', user.uid),
                where('context', '==', topic.id)
              )
            ),
            getDocs(
              query(
                collection(db, 'scoreEvents'),
                where('userId', '==', user.uid),
                where('context', '==', topic.id),
                where('gameType', '==', 'topic-completion-reward')
              )
            ),
            availabilityPromise,
          ]);

          const newData: Record<string, { completed: boolean; score: number }> = {};
          scoresSnap.docs.forEach((d) => {
            const data = serializeFirebaseData(d.data());
            const rawKey =
              data.gameId === 'ilim'
                ? 'ilim-hazinesi'
                : data.gameId === 'milyoner'
                  ? 'milyoner-yarismasi'
                  : data.gameId === 'cumle-ustasi'
                    ? 'cumle-olusturma'
                    : data.gameId || data.gameType;
            const mappedType = GAME_TYPE_MAP[rawKey] || GAME_TYPE_MAP[data.gameType] || rawKey;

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
          setAvailableSteps(availability.availableSteps);

          if (!rewardSnap.empty) {
            setRewardClaimed(true);
            setGlobalProgress((prev) => {
              const safeTopicId = String(topic.id);
              return {
                ...prev,
                [safeTopicId]: {
                  ...(prev[safeTopicId] || {}),
                  completionCount: Math.max(prev[safeTopicId]?.completionCount || 0, 1),
                  completed: true,
                },
              };
            });
          }
        } else {
          const availability = await availabilityPromise;
          setAvailableSteps(availability.availableSteps);
        }
      } catch (e) {
        console.error(e);
        setAvailableSteps(MISSION_STEPS.map((s) => s.type));
      } finally {
        setIsTopicLoading(false);
      }
    },
    [user, activeCourse]
  );

  useEffect(() => {
    const courseIdParam = searchParams.get('courseId');
    const topicIdParam = searchParams.get('topicId');
    const restoreKey = `${courseIdParam || ''}:${topicIdParam || ''}`;
    if (!courseIdParam && !topicIdParam) return;
    if (courses.length === 0 || restoredSelectionRef.current === restoreKey) return;

    const matchedCourse = courseIdParam
      ? courses.find((c) => c.id === courseIdParam)
      : courses.find((c) => (c.units || []).some((u: any) => (u.topics || []).some((t: any) => t?.id === topicIdParam)));

    if (!matchedCourse) return;
    restoredSelectionRef.current = restoreKey;
    setActiveCourse(matchedCourse);

    if (topicIdParam) {
      const matchedTopic = (matchedCourse.units || [])
        .flatMap((u: any) => u.topics || [])
        .find((t: any) => t?.id === topicIdParam);
      if (matchedTopic) {
        void handleTopicClick(matchedTopic, matchedCourse);
      }
    }
  }, [courses, searchParams, handleTopicClick]);

  const activeSteps = useMemo(() => {
    if (!availableSteps) return MISSION_STEPS;
    const set = new Set(availableSteps);
    return MISSION_STEPS.filter((s) => set.has(s.type));
  }, [availableSteps]);

  const completedActiveCount = useMemo(
    () => activeSteps.filter((s) => gameData[s.type]?.completed).length,
    [activeSteps, gameData]
  );

  const topicEarnedXp = useMemo(
    () => activeSteps.reduce((sum, s) => sum + (gameData[s.type]?.score || 0), 0),
    [activeSteps, gameData]
  );

  const allActiveCompleted = useMemo(
    () => !isTopicLoading && activeSteps.length > 0 && completedActiveCount === activeSteps.length,
    [isTopicLoading, activeSteps.length, completedActiveCount]
  );

  const nextPlayableStep = useMemo(() => {
    if (isTopicLoading || activeSteps.length === 0) return null;
    for (let i = 0; i < activeSteps.length; i++) {
      const step = activeSteps[i];
      if (!gameData[step.type]?.completed) {
        return step;
      }
    }
    return null;
  }, [isTopicLoading, activeSteps, gameData]);

  const nextPlayableAttempted = useMemo(
    () => Boolean(nextPlayableStep && gameData[nextPlayableStep.type]),
    [nextPlayableStep, gameData]
  );

  const handleStartGame = (gameType: string) => {
    if (!activeCourse || !selectedTopic) return;
    const unit = activeCourse.units.find((u) => (u.topics || []).some((t: any) => t?.id === selectedTopic.id));

    const params = new URLSearchParams({
      classId: user?.class || '',
      className: user?.class || '',
      courseId: activeCourse.id,
      courseName: activeCourse.title,
      unitId: unit?.id || selectedUnitId || '',
      unitName: unit?.title || '',
      topicId: selectedTopic.id,
      topicName: selectedTopic.title,
      mode: 'mission',
      threshold: '50',
    });

    if (activeSteps.length > 0) {
      params.set('steps', activeSteps.map((s) => s.type).join(','));
    }

    router.push(`/oyunlar/${gameType}/oyun?${params.toString()}`);
  };

  const handleClaimReward = async () => {
    if (!user || !selectedTopic || isClaiming || rewardClaimed) return;

    if (activeSteps.length === 0) {
      toast({
        title: 'İçerik Bulunamadı',
        description: 'Bu konuda tamamlanabilir görev adımı henüz eklenmemiş.',
        variant: 'destructive',
      });
      return;
    }

    const allCompleted = activeSteps.every((s) => gameData[s.type]?.completed);
    if (!allCompleted) {
      toast({ title: 'Hata', description: 'Lütfen önce açık görev adımlarını tamamlayın.', variant: 'destructive' });
      return;
    }

    setIsClaiming(true);
    try {
      const result = await claimTopicRewardAction(user.uid, selectedTopic.id, TOPIC_REWARD, selectedTopic.title);

      if (result.success) {
        setRewardClaimed(true);
        setShowConfetti(true);

        setGlobalProgress((prev) => {
          const safeTopicId = String(selectedTopic.id);
          return {
            ...prev,
            [safeTopicId]: {
              ...(prev[safeTopicId] || {}),
              completionCount: (prev[safeTopicId]?.completionCount || 0) + 1,
              completed: true,
            },
          };
        });

        toast({
          title: 'Tebrikler! 🎉',
          description: `${TOPIC_REWARD.toLocaleString()} XP hesabına eklendi ve bir sonraki konunun kilidi açıldı.`,
          className: 'bg-emerald-600 text-white',
        });

        refreshData();
        if (claimRewardRequested) {
          router.replace(buildMissionsReturnUrl(searchParams));
        }
        if (rewardCloseTimerRef.current) clearTimeout(rewardCloseTimerRef.current);
        rewardCloseTimerRef.current = setTimeout(() => {
          rewardCloseTimerRef.current = null;
          setSelectedTopic(null);
        }, 2200);
      } else {
        toast({ title: 'Hata', description: result.error || 'Ödül alınamadı.', variant: 'destructive' });
      }
    } catch (error) {
      console.error('Ödül alma hatası:', error);
      toast({ title: 'Hata', description: 'Beklenmedik bir hata oluştu.', variant: 'destructive' });
    } finally {
      setIsClaiming(false);
    }
  };

  // Son görev adımından "Ödülü Al" ile dönüldüğünde haritada ikinci bir tıklama beklemeden ödülü teslim et.
  useEffect(() => {
    if (!claimRewardRequested) return;
    if (isLoading || isTopicLoading || !user || !selectedTopic) return;
    if (activeSteps.length === 0) return;
    if (!activeSteps.every((s) => gameData[s.type]?.completed)) return;
    if (rewardClaimed || isClaiming) return;
    if (autoClaimAttemptedRef.current === selectedTopic.id) return;

    autoClaimAttemptedRef.current = selectedTopic.id;
    void handleClaimReward();
  }, [
    claimRewardRequested,
    isLoading,
    isTopicLoading,
    user,
    selectedTopic,
    activeSteps,
    gameData,
    rewardClaimed,
    isClaiming,
    handleClaimReward,
  ]);

  const isTopicCompleted = useCallback(
    (topicId: string) => {
      const progress = globalProgress[String(topicId)] || globalProgress[topicId];
      return progress && (progress.completionCount > 0 || progress.completed === true);
    },
    [globalProgress]
  );

  const overallTopicStats = useMemo(() => {
    let total = 0;
    let completed = 0;
    courses.forEach((c) => {
      (c.units || []).forEach((u: any) => {
        (u.topics || []).forEach((t: any) => {
          total++;
          if (t?.id && isTopicCompleted(t.id)) completed++;
        });
      });
    });
    return { total, completed };
  }, [courses, isTopicCompleted]);

  const overallPercent =
    overallTopicStats.total > 0
      ? Math.round((overallTopicStats.completed / overallTopicStats.total) * 100)
      : 0;

  const nextMission = useMemo(() => {
    if (courses.length === 0) return null;
    const stats = courses.map((course) => {
      const topics = (course.units || []).flatMap((u: any) => u.topics || []);
      const completed = topics.filter((t: any) => t?.id && isTopicCompleted(t.id)).length;
      const nextTopic = topics.find((t: any) => t?.id && !isTopicCompleted(t.id)) || null;
      return { course, topics, completed, nextTopic };
    });
    const inProgress = stats.find(
      (s) => s.completed > 0 && s.completed < s.topics.length && s.nextTopic
    );
    const target = inProgress || stats.find((s) => s.nextTopic);
    if (!target || !target.nextTopic) return null;
    return {
      course: target.course,
      topic: target.nextTopic as Topic,
      remaining: target.topics.length - target.completed,
    };
  }, [courses, isTopicCompleted]);

  const filteredCourses = useMemo(() => {
    const q = courseSearch.toLocaleLowerCase('tr-TR').trim();
    if (!q) return courses;
    return courses.filter((c) => c.title.toLocaleLowerCase('tr-TR').includes(q));
  }, [courses, courseSearch]);

  useEffect(() => {
    setTopicSearch('');
  }, [activeCourse?.id]);

  useEffect(() => {
    return () => {
      if (rewardCloseTimerRef.current) clearTimeout(rewardCloseTimerRef.current);
    };
  }, []);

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
    const allTopics = activeCourse.units.flatMap((u) => u.topics || []);
    const completedTopicsInActive = allTopics.filter((t: any) => t?.id && isTopicCompleted(t.id)).length;
    const activePercent =
      allTopics.length > 0 ? Math.round((completedTopicsInActive / allTopics.length) * 100) : 0;
    const topicQuery = topicSearch.toLocaleLowerCase('tr-TR').trim();
    const visibleUnits = activeCourse.units
      .map((unit) => ({
        ...unit,
        visibleTopics: (unit.topics || []).filter(
          (t: Topic) => !topicQuery || (t?.title || '').toLocaleLowerCase('tr-TR').includes(topicQuery)
        ),
      }))
      .filter((unit) => !topicQuery || unit.visibleTopics.length > 0);
    const selectedTopicIndex = selectedTopic
      ? allTopics.findIndex((t: any) => t?.id === selectedTopic.id)
      : -1;
    const nextTopicInCourse =
      selectedTopicIndex >= 0 && selectedTopicIndex < allTopics.length - 1
        ? (allTopics[selectedTopicIndex + 1] as Topic)
        : null;

    return (
      <div className="min-h-[100dvh] bg-gradient-to-b from-[#eff6ff] via-[#f7faff] to-[#eef2ff] text-slate-900 px-3.5 sm:px-6 lg:px-8 pt-4 sm:pt-6 pb-28 md:pb-12 relative overflow-x-hidden font-sans">
        <MissionBackground />
        <div className="relative z-10 max-w-6xl mx-auto">
          <div className="flex items-center gap-3 mb-5">
            <Button
              variant="outline"
              onClick={() => setActiveCourse(null)}
              className="bg-white border-2 border-slate-200 border-b-[3px] border-b-slate-300 text-slate-700 hover:bg-slate-50 font-extrabold rounded-xl shrink-0 h-10 px-3 touch-manipulation focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-violet-400 focus-visible:ring-offset-2"
            >
              <ChevronLeft className="mr-1 h-4 w-4" /> Derslere Dön
            </Button>
            <div className="flex-1 min-w-0">
              <h2 className="text-lg sm:text-2xl font-headline font-black text-slate-900 tracking-tight truncate">
                {activeCourse.title}
              </h2>
            </div>
            <Button
              asChild
              variant="outline"
              className="hidden sm:inline-flex bg-gradient-to-r from-violet-50 to-fuchsia-50 border-2 border-violet-200 border-b-[3px] border-b-violet-300 text-violet-700 hover:bg-violet-100 font-extrabold rounded-xl shrink-0 h-10 px-3.5 touch-manipulation"
            >
              <Link href="/oyunlar">
                <Gamepad2 className="mr-1.5 h-4 w-4" /> Serbest Oyunlar
              </Link>
            </Button>
          </div>

          {/* Ders İlerlemesi & Konu Arama */}
          <div className="mb-6 rounded-2xl border-2 border-slate-200/90 border-b-[4px] border-b-slate-300/80 bg-white p-3.5 sm:p-4 shadow-sm">
            <div className="flex flex-col sm:flex-row sm:items-center gap-3">
              <div className="flex-1 min-w-0">
                <div className="flex items-center justify-between gap-2 text-[11px] sm:text-xs font-extrabold uppercase tracking-wider text-slate-500">
                  <span>Ders İlerlemesi</span>
                  <span className="tabular-nums text-violet-700 normal-case">
                    {completedTopicsInActive}/{allTopics.length} konu • %{activePercent}
                  </span>
                </div>
                <div className="mt-1.5 h-2.5 w-full rounded-full bg-slate-100 border border-slate-200 p-[1px] overflow-hidden">
                  <div
                    className="h-full rounded-full bg-gradient-to-r from-violet-500 to-fuchsia-500 transition-all duration-700 ease-out"
                    style={{ width: `${activePercent}%` }}
                  />
                </div>
              </div>
              <div className="relative w-full sm:w-64 shrink-0">
                <Search className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-slate-400 pointer-events-none" />
                <input
                  type="text"
                  value={topicSearch}
                  onChange={(e) => setTopicSearch(e.target.value)}
                  placeholder="Konu ara..."
                  aria-label="Konu ara"
                  className="w-full h-10 pl-9 pr-8 rounded-xl bg-slate-50 focus:bg-white border-2 border-slate-200 focus:border-violet-400 text-slate-900 text-xs sm:text-sm font-semibold placeholder:text-slate-400 outline-none transition-colors"
                />
                {topicSearch && (
                  <button
                    type="button"
                    onClick={() => setTopicSearch('')}
                    className="absolute right-2.5 top-1/2 -translate-y-1/2 p-1 rounded-lg text-slate-400 hover:text-slate-700 hover:bg-slate-200/70 cursor-pointer touch-manipulation focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-violet-400"
                    aria-label="Konu aramasını temizle"
                  >
                    <X className="w-3.5 h-3.5" />
                  </button>
                )}
              </div>
            </div>
          </div>

          {visibleUnits.length === 0 ? (
            <div className="text-center py-12 px-6 border-2 border-dashed border-slate-300 rounded-3xl bg-white/90">
              <div className="w-14 h-14 bg-violet-50 border-2 border-violet-200 rounded-2xl flex items-center justify-center mx-auto mb-3">
                <Search className="h-6 w-6 text-violet-500" />
              </div>
              <p className="text-slate-900 font-headline font-black">
                &ldquo;{topicSearch.trim()}&rdquo; ile eşleşen konu bulunamadı.
              </p>
              <p className="text-slate-500 text-xs sm:text-sm font-semibold mt-1">
                Farklı bir kelime dene veya aramayı temizle.
              </p>
              <Button
                type="button"
                onClick={() => setTopicSearch('')}
                variant="outline"
                className="mt-4 h-10 px-4 rounded-xl bg-white border-2 border-slate-200 border-b-[3px] border-b-slate-300 font-extrabold text-slate-700 hover:bg-slate-50 touch-manipulation"
              >
                Aramayı Temizle
              </Button>
            </div>
          ) : (
          <div className="space-y-8 sm:space-y-12">
            {visibleUnits.map((unit) => (
              <div key={unit.id} className="relative">
                <div className="flex items-center gap-3 mb-4 sm:mb-5 px-0.5">
                  <div className="h-6 w-1.5 bg-gradient-to-b from-violet-500 to-fuchsia-500 rounded-full shrink-0" />
                  <h3 className="text-base sm:text-xl font-headline font-black text-slate-900 uppercase tracking-wide break-words min-w-0">
                    {unit.title}
                  </h3>
                  <span className="ml-auto shrink-0 text-[10px] sm:text-[11px] font-extrabold text-violet-600 bg-violet-50 border border-violet-200 rounded-lg px-2 py-0.5 tabular-nums">
                    {unit.visibleTopics.length} konu
                  </span>
                </div>

                <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4 sm:gap-5">
                  {unit.visibleTopics.map((topic: Topic) => {
                    const currentIndex = allTopics.findIndex((t) => t?.id === topic.id);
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
                          'group relative w-full text-left h-full transition-all duration-200 rounded-3xl touch-manipulation focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-violet-400 focus-visible:ring-offset-2',
                          isUnlocked ? 'hover:-translate-y-1 active:translate-y-[1px] cursor-pointer' : 'opacity-70 cursor-not-allowed'
                        )}
                      >
                        <Card
                          className={cn(
                            'relative h-full border-2 border-b-[5px] transition-all duration-200 rounded-3xl overflow-hidden flex flex-col shadow-sm',
                            isCompleted
                              ? 'bg-emerald-50/70 border-emerald-300 border-b-emerald-400'
                              : isUnlocked
                                ? 'bg-white border-slate-200/90 border-b-slate-300/80 hover:border-violet-300'
                                : 'bg-slate-100/90 border-slate-200/70 border-b-slate-300/60'
                          )}
                        >
                          <div className="absolute top-2 right-2 p-2 opacity-[0.06] pointer-events-none">
                            <Gamepad2 className="w-20 h-20 text-violet-900 -rotate-12" />
                          </div>

                          <CardContent className="p-4 sm:p-5 flex flex-col h-full relative z-10">
                            <div className="flex items-start justify-between gap-2 mb-3">
                              <div
                                className={cn(
                                  'h-7 px-2.5 rounded-xl flex items-center justify-center font-extrabold text-[11px] border shrink-0',
                                  isCompleted
                                    ? 'bg-emerald-500 text-white border-emerald-600'
                                    : isUnlocked
                                      ? 'bg-violet-50 text-violet-700 border-violet-200'
                                      : 'bg-slate-200 text-slate-500 border-slate-300'
                                )}
                              >
                                {isCompleted ? (
                                  <span className="flex items-center gap-1">
                                    <CheckCircle2 className="w-3 h-3" /> TAMAMLANDI
                                  </span>
                                ) : (
                                  `GÖREV ${currentIndex + 1}`
                                )}
                              </div>

                              <div className="flex items-center gap-1 bg-amber-50 border border-amber-200 px-2.5 py-1 rounded-xl text-[11px] font-black text-amber-700 shrink-0 tabular-nums">
                                <Trophy className="w-3 h-3 text-amber-500" />
                                <span>{TOPIC_REWARD.toLocaleString()} XP</span>
                              </div>
                            </div>

                            <h4
                              className={cn(
                                'font-headline font-black text-base sm:text-lg mb-4 line-clamp-2 leading-snug transition-colors break-words',
                                isUnlocked ? 'text-slate-900 group-hover:text-violet-700' : 'text-slate-500'
                              )}
                            >
                              {topic.title}
                            </h4>

                            <div className="mt-auto">
                              <div
                                className={cn(
                                  'w-full h-11 rounded-2xl flex items-center justify-center text-sm font-extrabold transition-all border-b-[4px]',
                                  isCompleted
                                    ? 'bg-emerald-500 border-emerald-700 text-white'
                                    : isUnlocked
                                      ? 'bg-gradient-to-r from-violet-500 to-purple-600 border-purple-800/70 text-white shadow-sm group-hover:brightness-105'
                                      : 'bg-slate-200 border-slate-300 text-slate-500'
                                )}
                              >
                                {isUnlocked ? (
                                  <span className="flex items-center gap-2">
                                    {isCompleted ? 'Tekrar Oyna' : 'Görevi Başlat'} <Play className="w-3.5 h-3.5 fill-current" />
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
          )}
        </div>

        {/* --- YENİLENMİŞ PREMİUM OYUN HARİTASI MODALI --- */}
        <Dialog open={!!selectedTopic} onOpenChange={(open) => !open && setSelectedTopic(null)}>
          <DialogContent className="bg-[#f8faff] border-0 ring-1 ring-slate-200/80 text-slate-900 max-w-2xl max-h-[90dvh] w-[calc(100%-1.25rem)] sm:w-full overflow-hidden flex flex-col p-0 shadow-[0_32px_70px_-15px_rgba(79,70,229,0.28)] rounded-3xl [&>button]:text-white [&>button]:bg-white/15 [&>button]:hover:bg-white/25 [&>button]:rounded-xl [&>button]:p-1.5 [&>button]:top-4 [&>button]:right-4">
            <DialogDescription className="sr-only">Konunun aşamalı görev yolculuğu</DialogDescription>

            <div className="absolute left-1/2 top-1/2 -translate-x-1/2 -translate-y-1/2 z-50 pointer-events-none">
              <Confetti active={showConfetti} config={{ elementCount: 220, spread: 360, startVelocity: 42 }} />
            </div>

            {/* Zengin Aurora / Mücevher Başlık Alanı */}
            <DialogHeader className="p-4 sm:p-6 pb-5 pr-12 sm:pr-14 bg-gradient-to-br from-violet-600 via-purple-600 to-indigo-700 text-white relative overflow-hidden shrink-0">
              <div className="absolute -top-16 -right-12 w-56 h-56 rounded-full bg-fuchsia-400/25 blur-3xl pointer-events-none" />
              <div className="absolute -bottom-16 -left-10 w-52 h-52 rounded-full bg-sky-400/20 blur-3xl pointer-events-none" />
              <div className="absolute inset-x-0 top-0 h-px bg-gradient-to-r from-transparent via-white/50 to-transparent" />

              <div className="relative z-10 flex items-start gap-3.5 min-w-0">
                <div className="w-11 h-11 sm:w-12 sm:h-12 bg-white/15 backdrop-blur-md border border-white/30 text-white rounded-2xl flex items-center justify-center shadow-inner shrink-0">
                  <Map className="h-5 w-5 sm:h-6 sm:w-6" />
                </div>
                <div className="min-w-0 flex-1 text-left">
                  <span className="text-[10px] font-black uppercase tracking-[0.16em] text-purple-200 block mb-0.5">
                    Konu Görev Haritası
                  </span>
                  <DialogTitle className="text-base sm:text-xl font-headline font-black text-white leading-snug break-words">
                    {selectedTopic?.title}
                  </DialogTitle>
                </div>
              </div>

              <div className="flex flex-wrap items-center gap-2 mt-3.5 relative z-10">
                <span className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full text-[11px] font-black bg-amber-400/20 text-amber-100 border border-amber-300/40 backdrop-blur-sm">
                  <Trophy className="w-3.5 h-3.5 text-amber-300" />
                  Bölüm Ödülü: {TOPIC_REWARD.toLocaleString()} XP
                </span>
                {!isTopicLoading && activeSteps.length > 0 && (
                  <span className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full text-[11px] font-black bg-white/15 text-white border border-white/25 backdrop-blur-sm tabular-nums">
                    <Target className="w-3.5 h-3.5 text-sky-200" />
                    {completedActiveCount} / {activeSteps.length} Aşama
                  </span>
                )}
                {topicEarnedXp > 0 && (
                  <span className="inline-flex items-center gap-1 px-3 py-1 rounded-full text-[11px] font-black bg-emerald-400/25 text-emerald-100 border border-emerald-300/40 backdrop-blur-sm tabular-nums">
                    <Sparkles className="w-3 h-3 text-emerald-200" />+{topicEarnedXp.toLocaleString()} XP
                  </span>
                )}
              </div>

              {/* Aşama Noktaları & İlerleme Çubuğu */}
              {!isTopicLoading && activeSteps.length > 0 && (
                <div className="mt-4 relative z-10 space-y-2">
                  <div className="flex items-center gap-1.5">
                    {activeSteps.map((s, idx) => {
                      const done = Boolean(gameData[s.type]?.completed);
                      const isCurrent = nextPlayableStep?.type === s.type;
                      return (
                        <div
                          key={s.type}
                          title={`${s.phase}: ${s.label}${done ? ' (Ustalaşıldı)' : ''}`}
                          className={cn(
                            'h-2 flex-1 rounded-full transition-all duration-500',
                            done
                              ? 'bg-emerald-400 shadow-[0_0_10px_rgba(52,211,153,0.6)]'
                              : isCurrent
                                ? 'bg-amber-300 animate-pulse shadow-[0_0_10px_rgba(252,211,77,0.6)]'
                                : 'bg-white/20'
                          )}
                        />
                      );
                    })}
                  </div>
                </div>
              )}
            </DialogHeader>

            <div className="flex-1 overflow-y-auto p-4 sm:p-6 space-y-4">
              {isTopicLoading ? (
                <div className="flex flex-col items-center justify-center py-16 gap-3.5 text-slate-500">
                  <div className="w-12 h-12 rounded-2xl bg-violet-100 text-violet-600 flex items-center justify-center shadow-sm">
                    <Loader2 className="h-6 w-6 animate-spin" />
                  </div>
                  <p className="text-sm font-extrabold text-slate-600">Görev haritası hazırlanıyor...</p>
                </div>
              ) : (
                <>
                  {/* TÜM ADIMLAR TAMAMLANDIYSA EN ÜSTTE ZAFER & ÖDÜL KARTI */}
                  {allActiveCompleted && (
                    <div
                      className={cn(
                        'relative overflow-hidden p-4 sm:p-5 rounded-3xl border-2 flex flex-col sm:flex-row sm:items-center justify-between gap-4 shadow-md',
                        rewardClaimed
                          ? 'bg-gradient-to-r from-emerald-50 to-teal-50 border-emerald-300'
                          : 'bg-gradient-to-r from-amber-50 via-yellow-50 to-orange-50 border-amber-300 shadow-[0_12px_30px_-10px_rgba(245,158,11,0.35)]'
                      )}
                    >
                      <div className="flex items-center gap-3.5 min-w-0 relative z-10">
                        <div
                          className={cn(
                            'w-12 h-12 sm:w-14 sm:h-14 rounded-2xl flex items-center justify-center shrink-0 border-2 shadow-sm',
                            rewardClaimed
                              ? 'bg-emerald-500 border-emerald-600 text-white'
                              : 'bg-gradient-to-br from-amber-400 to-orange-500 border-amber-300 text-white animate-bounce'
                          )}
                        >
                          {rewardClaimed ? <CheckCircle2 className="h-6 w-6" /> : <Trophy className="h-6 w-6 sm:h-7 sm:w-7" />}
                        </div>
                        <div className="min-w-0">
                          <span className="text-[10px] font-black uppercase tracking-wider text-amber-700 block">
                            {rewardClaimed ? 'Görev Tamamlandı' : 'Büyük Ödül Hazır'}
                          </span>
                          <h4 className="font-headline font-black text-base sm:text-lg text-slate-900">
                            {rewardClaimed ? 'Bölüm Ödülü Alındı!' : 'Tüm Aşamalar Tamamlandı! 🎉'}
                          </h4>
                          <p className="text-xs font-semibold text-slate-600 mt-0.5">
                            {rewardClaimed
                              ? 'Bu konunun 10.000 XP büyük ödülü hesabına eklendi.'
                              : `Hemen ${TOPIC_REWARD.toLocaleString()} XP büyük ödülünü topla ve yeni konuyu aç!`}
                          </p>
                        </div>
                      </div>

                      {rewardClaimed && nextTopicInCourse ? (
                        <Button
                          onClick={() => {
                            if (rewardCloseTimerRef.current) {
                              clearTimeout(rewardCloseTimerRef.current);
                              rewardCloseTimerRef.current = null;
                            }
                            setSelectedTopic(null);
                            void handleTopicClick(nextTopicInCourse, activeCourse);
                          }}
                          className="h-11 sm:h-12 px-5 font-black text-sm rounded-2xl border-b-[4px] shrink-0 cursor-pointer relative z-10 bg-gradient-to-r from-emerald-500 to-teal-600 border-emerald-800 text-white hover:brightness-105 shadow-lg shadow-emerald-500/25 touch-manipulation focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-emerald-400 focus-visible:ring-offset-2"
                        >
                          <span className="flex items-center gap-1.5">
                            Sonraki Görev <ArrowRight className="w-4 h-4" />
                          </span>
                        </Button>
                      ) : (
                        <Button
                          onClick={handleClaimReward}
                          disabled={rewardClaimed || isClaiming}
                          className={cn(
                            'h-11 sm:h-12 px-5 font-black text-sm rounded-2xl border-b-[4px] shrink-0 cursor-pointer relative z-10 touch-manipulation focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-amber-400 focus-visible:ring-offset-2',
                            rewardClaimed
                              ? 'bg-emerald-100 text-emerald-800 border border-emerald-300 cursor-default'
                              : 'bg-gradient-to-r from-amber-400 via-amber-500 to-orange-500 border-orange-700 text-white hover:brightness-105 shadow-lg shadow-amber-500/25'
                          )}
                        >
                          {isClaiming ? (
                            <Loader2 className="animate-spin h-4 w-4" />
                          ) : rewardClaimed ? (
                            <span className="flex items-center gap-1.5">
                              <CheckCircle2 className="w-4 h-4" /> Alındı
                            </span>
                          ) : (
                            <span className="flex items-center gap-1.5">
                              <Gift className="w-4 h-4" /> Ödülü Al
                            </span>
                          )}
                        </Button>
                      )}
                    </div>
                  )}

                  {/* SIRADAKİ GÖREV VİTRİN KARTI */}
                  {!allActiveCompleted && nextPlayableStep && (
                    <div
                      className={cn(
                        'relative overflow-hidden p-4 rounded-2xl border-2 flex flex-col sm:flex-row sm:items-center justify-between gap-3',
                        nextPlayableAttempted
                          ? 'bg-gradient-to-r from-amber-50 via-white to-orange-50 border-amber-200/90 shadow-[0_10px_28px_-14px_rgba(245,158,11,0.4)]'
                          : 'bg-gradient-to-r from-indigo-50 via-white to-violet-50 border-indigo-200/90 shadow-[0_10px_28px_-14px_rgba(99,102,241,0.35)]'
                      )}
                    >
                      <div className="flex items-center gap-3 min-w-0">
                        <div
                          className={cn(
                            'w-10 h-10 rounded-xl text-white flex items-center justify-center shadow-sm shrink-0',
                            nextPlayableAttempted
                              ? 'bg-gradient-to-br from-amber-500 to-orange-600'
                              : 'bg-gradient-to-br from-violet-500 to-indigo-600'
                          )}
                        >
                          {nextPlayableAttempted ? (
                            <Target className="w-4 h-4" />
                          ) : (
                            <Play className="w-4 h-4 fill-white ml-0.5" />
                          )}
                        </div>
                        <div className="min-w-0">
                          <div className="flex items-center gap-1.5">
                            <span
                              className={cn(
                                'inline-block w-2 h-2 rounded-full animate-ping',
                                nextPlayableAttempted ? 'bg-amber-500' : 'bg-emerald-500'
                              )}
                            />
                            <span
                              className={cn(
                                'text-[10px] font-black uppercase tracking-wider',
                                nextPlayableAttempted ? 'text-amber-700' : 'text-indigo-600'
                              )}
                            >
                              {nextPlayableAttempted ? 'Tekrar Dene •' : 'Sıradaki Görev •'} {nextPlayableStep.phase}
                            </span>
                          </div>
                          <p className="font-headline font-black text-sm sm:text-base text-slate-900 truncate">
                            {nextPlayableStep.label}
                          </p>
                          <p
                            className={cn(
                              'text-[11px] font-semibold truncate',
                              nextPlayableAttempted ? 'text-amber-800/80' : 'text-slate-500'
                            )}
                          >
                            {nextPlayableAttempted
                              ? `Son denemede ${(gameData[nextPlayableStep.type]?.score || 0).toLocaleString()} XP aldın. Kaçırdığın kavramları pekiştirip görevi yeniden tamamla.`
                              : nextPlayableStep.thresholdRule}
                          </p>
                        </div>
                      </div>
                      <Button
                        onClick={() => handleStartGame(nextPlayableStep.type)}
                        className={cn(
                          'h-10 sm:h-11 px-5 rounded-xl hover:brightness-105 text-white font-black text-xs sm:text-sm border-b-[4px] shadow-sm shrink-0 cursor-pointer touch-manipulation focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-offset-2',
                          nextPlayableAttempted
                            ? 'bg-gradient-to-r from-amber-500 to-orange-600 border-orange-800 focus-visible:ring-amber-400'
                            : 'bg-gradient-to-r from-violet-600 to-indigo-600 border-indigo-900 focus-visible:ring-violet-400'
                        )}
                      >
                        {nextPlayableAttempted ? 'Tekrar Dene' : 'Devam Et'} <ArrowRight className="ml-1.5 h-4 w-4" />
                      </Button>
                    </div>
                  )}

                  {/* BAĞLANTILI AŞAMA ZAMAN ÇİZELGESİ */}
                  <div className="relative pl-1">
                    <div className="absolute left-[23px] sm:left-[26px] top-5 bottom-5 w-0.5 bg-gradient-to-b from-violet-300 via-indigo-200 to-slate-200 pointer-events-none" />

                    <div className="space-y-3">
                      {MISSION_STEPS.map((step) => {
                        const isAvailable = !availableSteps || availableSteps.includes(step.type);
                        const activeIdx = activeSteps.findIndex((s) => s.type === step.type);
                        const data = gameData[step.type] || { completed: false, score: 0 };
                        const isPassed = data.completed;
                        const isCurrent = nextPlayableStep?.type === step.type;
                        const hasAttempt = !isPassed && Boolean(gameData[step.type]);

                        let isUnlocked = false;
                        if (isAvailable && activeIdx >= 0) {
                          if (activeIdx === 0) {
                            isUnlocked = true;
                          } else {
                            const prevActive = activeSteps[activeIdx - 1];
                            isUnlocked = Boolean(gameData[prevActive.type]?.completed);
                          }
                        }

                        if (!isAvailable) {
                          return (
                            <div
                              key={step.type}
                              className="relative z-10 flex items-center gap-3 sm:gap-3.5 opacity-75"
                            >
                              <div className="w-10 h-10 sm:w-11 sm:h-11 rounded-full bg-slate-100 border-2 border-dashed border-slate-300 text-slate-400 flex items-center justify-center shrink-0">
                                <SkipForward className="w-4 h-4" />
                              </div>
                              <div className="flex-1 min-w-0 flex items-center justify-between gap-3 p-3 rounded-2xl border border-dashed border-slate-200 bg-white/70">
                                <div className="min-w-0">
                                  <div className="flex items-center gap-2">
                                    <span className="text-[10px] font-black uppercase tracking-wider text-slate-400">{step.phase}</span>
                                    <h4 className="font-bold text-sm text-slate-500 truncate">{step.label}</h4>
                                  </div>
                                  <p className="text-[11px] font-medium text-slate-400 truncate">
                                    Bu konuda içerik olmadığı için otomatik geçildi.
                                  </p>
                                </div>
                                <Badge variant="outline" className="text-[10px] font-bold text-slate-500 border-slate-200 bg-slate-50 shrink-0">
                                  Muaf
                                </Badge>
                              </div>
                            </div>
                          );
                        }

                        return (
                          <div
                            key={step.type}
                            className={cn(
                              'relative z-10 group flex items-start sm:items-center gap-3 sm:gap-3.5 transition-all duration-200',
                              isUnlocked ? 'opacity-100' : 'opacity-65'
                            )}
                          >
                            {/* Madalyon Numara / Durum İkonu */}
                            <div className="relative mt-2.5 sm:mt-0 shrink-0">
                              {isCurrent && (
                                <span
                                  className={cn(
                                    'absolute -inset-1 rounded-full animate-ping',
                                    hasAttempt ? 'bg-amber-400/40' : 'bg-violet-400/35'
                                  )}
                                />
                              )}
                              <div
                                className={cn(
                                  'relative w-10 h-10 sm:w-11 sm:h-11 rounded-full flex items-center justify-center border-[3px] shadow-sm font-black transition-all',
                                  isPassed
                                    ? 'bg-emerald-500 border-emerald-200 text-white'
                                    : isCurrent
                                      ? hasAttempt
                                        ? 'bg-gradient-to-br from-amber-500 to-orange-600 border-amber-200 text-white shadow-md shadow-amber-500/30'
                                        : 'bg-gradient-to-br from-violet-600 to-indigo-600 border-violet-200 text-white shadow-md shadow-violet-500/30'
                                      : hasAttempt
                                        ? 'bg-amber-50 border-amber-400 text-amber-700'
                                        : isUnlocked
                                          ? 'bg-white border-violet-400 text-violet-700'
                                          : 'bg-slate-100 border-slate-200 text-slate-400'
                                )}
                              >
                                {isPassed ? (
                                  <CheckCircle2 className="h-5 w-5" />
                                ) : isUnlocked ? (
                                  <span className="text-sm sm:text-base">{activeIdx + 1}</span>
                                ) : (
                                  <Lock className="h-4 w-4" />
                                )}
                              </div>
                            </div>

                            {/* Adım Kartı */}
                            <div
                              className={cn(
                                'flex-1 min-w-0 flex flex-col sm:flex-row sm:items-center justify-between gap-3 p-3.5 sm:p-4 rounded-2xl border-2 border-b-[4px] transition-all',
                                isPassed
                                  ? 'bg-gradient-to-r from-emerald-50/90 to-white border-emerald-200 border-b-emerald-300'
                                  : isCurrent
                                    ? hasAttempt
                                      ? 'bg-gradient-to-r from-amber-50/90 via-white to-orange-50/60 border-amber-300 border-b-amber-400 shadow-[0_8px_22px_-12px_rgba(245,158,11,0.45)] ring-2 ring-amber-100'
                                      : 'bg-white border-violet-300 border-b-violet-400 shadow-[0_8px_22px_-12px_rgba(124,58,237,0.4)] ring-2 ring-violet-100'
                                    : hasAttempt
                                      ? 'bg-amber-50/70 border-amber-200 border-b-amber-300 shadow-sm'
                                      : isUnlocked
                                        ? 'bg-white border-slate-200 border-b-slate-300 shadow-sm'
                                        : 'bg-slate-100/80 border-slate-200/80 border-b-slate-300/60'
                              )}
                            >
                              <div className="flex items-start sm:items-center gap-3 min-w-0">
                                <div className={cn('p-2.5 rounded-xl border shadow-xs shrink-0', step.bg, step.border, step.color)}>
                                  {step.icon}
                                </div>
                                <div className="min-w-0 flex-1">
                                  <div className="flex flex-wrap items-center gap-1.5 mb-0.5">
                                    <span
                                      className={cn(
                                        'text-[10px] font-black uppercase tracking-wider px-2 py-0.5 rounded-md',
                                        isPassed
                                          ? 'bg-emerald-100 text-emerald-700'
                                          : isCurrent
                                            ? hasAttempt
                                              ? 'bg-amber-100 text-amber-800'
                                              : 'bg-violet-100 text-violet-700'
                                            : hasAttempt
                                              ? 'bg-amber-100 text-amber-800'
                                              : 'bg-slate-100 text-slate-600'
                                      )}
                                    >
                                      {step.phase}
                                    </span>
                                    <span className="text-[10px] font-bold text-slate-400">{step.rewardHint}</span>
                                    {isPassed && (
                                      <span className="inline-flex items-center gap-1 text-[10px] font-black uppercase tracking-wider px-1.5 py-0.5 rounded-md bg-emerald-500/10 text-emerald-700 border border-emerald-200">
                                        <CheckCircle2 className="w-2.5 h-2.5" /> Ustalaşıldı
                                      </span>
                                    )}
                                    {hasAttempt && (
                                      <span className="inline-flex items-center gap-1 text-[10px] font-black uppercase tracking-wider px-1.5 py-0.5 rounded-md bg-amber-500/15 text-amber-800 border border-amber-300">
                                        Tekrar Denenecek
                                      </span>
                                    )}
                                  </div>
                                  <h4
                                    className={cn(
                                      'font-headline font-black text-sm md:text-base break-words',
                                      isPassed ? 'text-emerald-950' : 'text-slate-900'
                                    )}
                                  >
                                    {step.label}
                                  </h4>
                                  <p
                                    className={cn(
                                      'text-xs font-semibold break-words mt-0.5',
                                      hasAttempt ? 'text-amber-800' : 'text-slate-500'
                                    )}
                                  >
                                    {hasAttempt
                                      ? `Son denemede ${data.score.toLocaleString()} XP aldın; görev henüz tamamlanmadı. Kaçırdığın kavramları tekrar edip yeniden dene.`
                                      : isPassed
                                        ? `${step.thresholdRule} • Bu aşamada ustalaştın.`
                                        : step.thresholdRule}
                                  </p>
                                </div>
                              </div>

                              <div className="flex sm:flex-col items-center sm:items-end justify-between sm:justify-center gap-2 pt-2 sm:pt-0 border-t sm:border-t-0 border-slate-100 shrink-0">
                                {data.score > 0 ? (
                                  <Badge
                                    variant="secondary"
                                    className={cn(
                                      'text-[10px] font-extrabold tabular-nums',
                                      isPassed
                                        ? 'bg-emerald-100 text-emerald-800 border border-emerald-200'
                                        : hasAttempt
                                          ? 'bg-amber-100 text-amber-800 border border-amber-200'
                                          : 'bg-slate-100 text-slate-600'
                                    )}
                                  >
                                    {data.score.toLocaleString()} XP
                                  </Badge>
                                ) : (
                                  <span className="sm:hidden" />
                                )}

                                <Button
                                  size="sm"
                                  disabled={!isUnlocked}
                                  onClick={() => handleStartGame(step.type)}
                                  className={cn(
                                    'h-9 px-4 text-xs font-black rounded-xl transition-all border-b-[3px] cursor-pointer touch-manipulation focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-offset-2',
                                    isPassed
                                      ? 'bg-emerald-500 hover:bg-emerald-600 border-emerald-700 text-white focus-visible:ring-emerald-400'
                                      : isUnlocked
                                        ? hasAttempt
                                          ? 'bg-gradient-to-r from-amber-500 to-orange-600 border-orange-800 text-white hover:brightness-105 shadow-xs focus-visible:ring-amber-400'
                                          : 'bg-gradient-to-r from-violet-600 to-indigo-600 border-indigo-900 text-white hover:brightness-105 shadow-xs focus-visible:ring-violet-400'
                                        : 'bg-slate-200 border-slate-300 text-slate-500 cursor-not-allowed'
                                  )}
                                >
                                  {isPassed ? (
                                    <span className="flex items-center gap-1">
                                      <Sparkles className="w-3 h-3" /> Pekiştir
                                    </span>
                                  ) : isUnlocked ? (
                                    hasAttempt ? (
                                      <span className="flex items-center gap-1">
                                        Tekrar Dene <Play className="w-3 h-3 fill-current" />
                                      </span>
                                    ) : (
                                      <span className="flex items-center gap-1">
                                        Başla <Play className="w-3 h-3 fill-current" />
                                      </span>
                                    )
                                  ) : (
                                    'Kilitli'
                                  )}
                                </Button>
                              </div>
                            </div>
                          </div>
                        );
                      })}
                    </div>
                  </div>

                  <div className="rounded-2xl border-2 border-sky-200/90 border-b-[4px] border-b-sky-300/70 bg-gradient-to-r from-sky-50 via-white to-indigo-50 p-3.5 flex items-start gap-3">
                    <div className="w-9 h-9 rounded-xl bg-gradient-to-br from-sky-500 to-indigo-600 text-white flex items-center justify-center shrink-0 shadow-sm">
                      <Lightbulb className="w-4 h-4" />
                    </div>
                    <div className="min-w-0">
                      <p className="text-xs sm:text-sm font-headline font-black text-slate-900">
                        Öğrenme Döngüsü: Öğren → Pekiştir → Ustalaş
                      </p>
                      <p className="text-[11px] sm:text-xs font-semibold text-slate-600 leading-relaxed mt-0.5">
                        Her aşamada yanlış yaptığın kavramların tanımı sonuç ekranında gösterilir. Takıldığın
                        aşamayı kaçırdıklarını okuyup yeniden dene; geçtikten sonra “Pekiştir” ile tekrar
                        oynayarak öğrendiklerini kalıcı hale getir.
                      </p>
                    </div>
                  </div>
                </>
              )}
            </div>

            {/* Alt Ödül Kasası Özet Çubuğu (Henüz bitmediyse) */}
            {!isTopicLoading && !allActiveCompleted && activeSteps.length > 0 && (
              <div className="px-4 sm:px-6 py-3 bg-white border-t border-slate-200/80 flex items-center justify-between gap-3 shrink-0">
                <div className="flex items-center gap-2.5 min-w-0">
                  <div className="w-8 h-8 rounded-xl bg-amber-50 border border-amber-200 text-amber-600 flex items-center justify-center shrink-0">
                    <Trophy className="w-4 h-4" />
                  </div>
                  <div className="min-w-0">
                    <p className="text-xs font-extrabold text-slate-800 truncate">
                      Bölüm Sonu Kasası: {TOPIC_REWARD.toLocaleString()} XP
                    </p>
                    <p className="text-[11px] font-semibold text-slate-500 truncate">
                      Ödülün açılmasına {Math.max(0, activeSteps.length - completedActiveCount)} aşama kaldı
                    </p>
                  </div>
                </div>
                <Badge variant="outline" className="text-[11px] font-black text-amber-700 bg-amber-50 border-amber-200 shrink-0 tabular-nums">
                  {Math.round((completedActiveCount / activeSteps.length) * 100)}%
                </Badge>
              </div>
            )}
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
          <Button
            asChild
            variant="outline"
            size="icon"
            className="w-10 h-10 rounded-xl bg-white border-2 border-slate-200 border-b-[3px] border-b-slate-300 text-slate-600 shrink-0"
          >
            <Link href="/student">
              <ChevronLeft className="w-5 h-5" />
            </Link>
          </Button>
          <div className="min-w-0 flex-1">
            <p className="text-[11px] font-extrabold text-violet-600 uppercase tracking-widest">Macera Sezonu</p>
            <h1 className="text-xl font-headline font-black text-slate-900 truncate">Görev Yolculuğu</h1>
          </div>
          <Button
            asChild
            variant="outline"
            className="h-10 px-3 rounded-xl bg-white border-2 border-slate-200 border-b-[3px] border-b-slate-300 text-slate-600 font-extrabold text-xs shrink-0 touch-manipulation"
          >
            <Link href="/oyunlar">
              <Gamepad2 className="mr-1.5 h-4 w-4 text-violet-500" /> Oyunlar
            </Link>
          </Button>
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
                  Keşiften zirveye {MISSION_STEPS.length} farklı aşamayı tamamla, her konuda {TOPIC_REWARD.toLocaleString()} XP büyük ödülü kazan!
                </p>
              </div>
            </div>

            <div className="grid grid-cols-3 gap-2.5 sm:gap-3 shrink-0 w-full lg:w-auto">
              <div className="bg-white/15 backdrop-blur-md border border-white/25 rounded-2xl p-2.5 sm:px-4 sm:py-3 min-w-0 sm:min-w-[105px] flex flex-col items-center justify-center text-center">
                <BookOpen className="w-4 h-4 text-white mb-1" />
                <span className="text-lg sm:text-xl font-black text-white tabular-nums leading-none">{courses.length}</span>
                <span className="text-[10px] font-bold text-purple-100 uppercase tracking-wider mt-1">Ders</span>
              </div>
              <div className="bg-white/15 backdrop-blur-md border border-white/25 rounded-2xl p-2.5 sm:px-4 sm:py-3 min-w-0 sm:min-w-[115px] flex flex-col items-center justify-center text-center">
                <CheckCircle2 className="w-4 h-4 text-emerald-300 mb-1" />
                <span className="text-lg sm:text-xl font-black text-white tabular-nums leading-none">
                  {overallTopicStats.completed}/{overallTopicStats.total}
                </span>
                <span className="text-[10px] font-bold text-purple-100 uppercase tracking-wider mt-1">Konu</span>
              </div>
              <div className="bg-white/15 backdrop-blur-md border border-white/25 rounded-2xl p-2.5 sm:px-4 sm:py-3 min-w-0 sm:min-w-[120px] flex flex-col items-center justify-center text-center">
                <Trophy className="w-4 h-4 text-amber-300 mb-1" />
                <span className="text-lg sm:text-xl font-black text-amber-200 tabular-nums leading-none">+{TOPIC_REWARD.toLocaleString()}</span>
                <span className="text-[10px] font-bold text-purple-100 uppercase tracking-wider mt-1">Bölüm XP</span>
              </div>
            </div>
          </div>

          {overallTopicStats.total > 0 && (
            <div className="relative z-10 mt-4">
              <div className="flex items-center justify-between gap-2 text-[11px] font-extrabold text-purple-100 mb-1.5">
                <span>Genel Görev İlerlemesi</span>
                <span className="tabular-nums text-white">%{overallPercent}</span>
              </div>
              <div className="h-2.5 w-full rounded-full bg-black/20 border border-white/15 overflow-hidden">
                <div
                  className="h-full rounded-full bg-gradient-to-r from-amber-300 via-emerald-300 to-emerald-400 transition-all duration-700 ease-out"
                  style={{ width: `${overallPercent}%` }}
                />
              </div>
            </div>
          )}
        </div>

        {/* Kaldığın Yerden Devam Et / Tamamlama Kartı */}
        {nextMission ? (
          <div className="relative overflow-hidden rounded-3xl border-2 border-violet-200 border-b-[5px] border-b-violet-300 bg-white p-4 sm:p-5 shadow-[0_12px_30px_-18px_rgba(124,58,237,0.35)] flex flex-col sm:flex-row sm:items-center justify-between gap-3.5">
            <div className="flex items-center gap-3 min-w-0">
              <div className="w-11 h-11 rounded-2xl bg-gradient-to-br from-violet-500 to-fuchsia-600 text-white flex items-center justify-center shadow-md shrink-0">
                <Play className="w-5 h-5 fill-white ml-0.5" />
              </div>
              <div className="min-w-0">
                <div className="flex items-center gap-1.5">
                  <span className="inline-block w-2 h-2 rounded-full bg-emerald-500 animate-pulse" />
                  <span className="text-[10px] font-black uppercase tracking-[0.14em] text-violet-600">
                    Kaldığın Yerden Devam Et
                  </span>
                </div>
                <p className="font-headline font-black text-sm sm:text-base text-slate-900 truncate">
                  {nextMission.topic.title}
                </p>
                <p className="text-[11px] font-semibold text-slate-500 truncate">
                  {nextMission.course.title} • {nextMission.remaining} konu kaldı
                </p>
              </div>
            </div>
            <Button
              onClick={() => {
                setTopicSearch('');
                setActiveCourse(nextMission.course);
                void handleTopicClick(nextMission.topic, nextMission.course);
              }}
              className="h-10 sm:h-11 px-5 rounded-xl bg-gradient-to-r from-violet-600 to-fuchsia-600 hover:brightness-105 text-white font-black text-xs sm:text-sm border-b-[4px] border-fuchsia-900 shadow-sm shrink-0 cursor-pointer touch-manipulation focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-violet-400 focus-visible:ring-offset-2"
            >
              Göreve Devam Et <ArrowRight className="ml-1.5 h-4 w-4" />
            </Button>
          </div>
        ) : overallTopicStats.total > 0 && overallTopicStats.completed === overallTopicStats.total ? (
          <div className="rounded-3xl border-2 border-emerald-200 border-b-[5px] border-b-emerald-300 bg-gradient-to-r from-emerald-50 to-teal-50 p-4 sm:p-5 flex items-center gap-3.5 shadow-sm">
            <div className="w-11 h-11 rounded-2xl bg-emerald-500 text-white flex items-center justify-center shadow-sm shrink-0">
              <CheckCircle2 className="w-5 h-5" />
            </div>
            <div className="min-w-0">
              <p className="text-[10px] font-black uppercase tracking-[0.14em] text-emerald-700">Büyük Başarı</p>
              <p className="font-headline font-black text-sm sm:text-base text-emerald-950">Tüm görevleri tamamladın!</p>
              <p className="text-[11px] font-semibold text-emerald-700">
                Artık serbest etkinliklerde pratik yapabilirsin.
              </p>
            </div>
          </div>
        ) : null}

        {courses.length > 0 ? (
          <>
            {/* Ders Arama Çubuğu */}
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2.5">
              <div className="min-w-0">
                <h2 className="text-sm sm:text-base font-headline font-black text-slate-900">
                  Ders Görevleri
                </h2>
                <p className="text-[11px] font-semibold text-slate-500">
                  {filteredCourses.length === courses.length
                    ? `${courses.length} ders • Her konuda ${TOPIC_REWARD.toLocaleString()} XP`
                    : `${filteredCourses.length} / ${courses.length} ders eşleşti`}
                </p>
              </div>
              <div className="relative w-full sm:w-72 shrink-0">
                <Search className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-slate-400 pointer-events-none" />
                <input
                  type="text"
                  value={courseSearch}
                  onChange={(e) => setCourseSearch(e.target.value)}
                  placeholder="Ders ara..."
                  aria-label="Ders ara"
                  className="w-full h-10 pl-9 pr-8 rounded-xl bg-white border-2 border-slate-200 focus:border-violet-400 text-slate-900 text-xs sm:text-sm font-semibold placeholder:text-slate-400 outline-none transition-colors shadow-xs"
                />
                {courseSearch && (
                  <button
                    type="button"
                    onClick={() => setCourseSearch('')}
                    className="absolute right-2.5 top-1/2 -translate-y-1/2 p-1 rounded-lg text-slate-400 hover:text-slate-700 hover:bg-slate-200/70 cursor-pointer touch-manipulation focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-violet-400"
                    aria-label="Ders aramasını temizle"
                  >
                    <X className="w-3.5 h-3.5" />
                  </button>
                )}
              </div>
            </div>

            {filteredCourses.length === 0 ? (
              <div className="text-center py-12 px-6 border-2 border-dashed border-slate-300 rounded-3xl bg-white/90">
                <div className="w-14 h-14 bg-violet-50 border-2 border-violet-200 rounded-2xl flex items-center justify-center mx-auto mb-3">
                  <Search className="h-6 w-6 text-violet-500" />
                </div>
                <p className="text-slate-900 font-headline font-black">
                  &ldquo;{courseSearch.trim()}&rdquo; ile eşleşen ders bulunamadı.
                </p>
                <p className="text-slate-500 text-xs sm:text-sm font-semibold mt-1">
                  Farklı bir ders adı dene veya aramayı temizle.
                </p>
                <Button
                  type="button"
                  onClick={() => setCourseSearch('')}
                  variant="outline"
                  className="mt-4 h-10 px-4 rounded-xl bg-white border-2 border-slate-200 border-b-[3px] border-b-slate-300 font-extrabold text-slate-700 hover:bg-slate-50 touch-manipulation"
                >
                  Aramayı Temizle
                </Button>
              </div>
            ) : (
              <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4 sm:gap-6 pb-4">
                {filteredCourses.map((course) => {
                  const totalTopics = course.units.reduce((acc, u) => acc + (u.topics?.length || 0), 0);
                  let completedTopicsInCourse = 0;
                  course.units.forEach((u) => {
                    u.topics?.forEach((t: any) => {
                      if (isTopicCompleted(t.id)) completedTopicsInCourse++;
                    });
                  });
                  const percent = totalTopics > 0 ? Math.round((completedTopicsInCourse / totalTopics) * 100) : 0;

                  return (
                    <button
                      key={course.id}
                      type="button"
                      onClick={() => {
                        setTopicSearch('');
                        setActiveCourse(course);
                      }}
                      aria-label={`${course.title} görevlerini aç`}
                      className="group relative cursor-pointer h-full w-full text-left rounded-3xl touch-manipulation focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-violet-400 focus-visible:ring-offset-2"
                    >
                      <Card className="relative h-full bg-white border-2 border-slate-200/90 border-b-[5px] border-b-slate-300/80 group-hover:border-violet-300 group-hover:-translate-y-1 group-active:translate-y-[1px] transition-all duration-200 rounded-3xl overflow-hidden flex flex-col shadow-[0_12px_30px_-14px_rgba(147,51,234,0.12)]">
                        <div className="h-32 bg-gradient-to-br from-violet-50 via-purple-50 to-indigo-100 border-b border-slate-100 flex items-center justify-center relative overflow-hidden">
                          <div className="w-16 h-16 bg-gradient-to-br from-violet-500 to-purple-600 rounded-2xl flex items-center justify-center shadow-lg shadow-purple-500/25 text-white group-hover:scale-110 transition-transform duration-300">
                            <Sparkles className="h-8 w-8" />
                          </div>
                          {completedTopicsInCourse > 0 && (
                            <div className="absolute top-3 left-3">
                              <Badge className="bg-emerald-500 text-white border-2 border-emerald-300 font-extrabold shadow-sm tabular-nums">
                                %{percent} tamamlandı
                              </Badge>
                            </div>
                          )}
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
                                <span className="tabular-nums text-violet-700">
                                  {completedTopicsInCourse}/{totalTopics} Konu
                                </span>
                              </div>
                              <div className="h-2.5 w-full bg-slate-100 rounded-full overflow-hidden border border-slate-200 p-[1px]">
                                <div
                                  className="h-full bg-gradient-to-r from-violet-500 to-fuchsia-500 rounded-full transition-all duration-700 ease-out"
                                  style={{ width: `${percent}%` }}
                                />
                              </div>
                            </div>
                            <div className="w-full flex items-center justify-center gap-2 py-3 rounded-2xl text-sm font-black bg-gradient-to-r from-violet-500 to-purple-600 border-b-[4px] border-b-purple-800/70 text-white shadow-sm group-hover:brightness-105 transition-all">
                              {completedTopicsInCourse > 0 ? 'Kaldığın Yerden Devam Et' : 'Maceraya Başla'}{' '}
                              <ArrowRight className="h-4 w-4" />
                            </div>
                          </div>
                        </div>
                      </Card>
                    </button>
                  );
                })}
              </div>
            )}
          </>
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
