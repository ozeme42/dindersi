'use client';

import { useState, useEffect, useCallback } from 'react';
import { useRouter } from 'next/navigation';
import { Button } from '@/components/ui/button';
import { Card, CardContent } from '@/components/ui/card';
import { Badge } from '@/components/ui/badge';
import { 
  Map, Lock, CheckCircle2, Play, ArrowRight, ChevronLeft, Loader2, Trophy, BookOpen, Gamepad2, Target, Lightbulb, Puzzle, Search, SortAsc, Link2, Skull, X, Crosshair, Gift, Compass, Sparkles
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

// --- SABİTLER ---
// PUAN BURADA 10.000 OLARAK GÜNCELLENDİ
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
    <svg xmlns="http://www.w3.org/2000/svg" width="24" height="24" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" {...props}><circle cx="12" cy="12" r="10"/><line x1="22" y1="12" x2="18" y2="12"/><line x1="6" y1="12" x2="2" y2="12"/><line x1="12" y1="6" x2="12" y2="2"/><line x1="12" y1="22" x2="12" y2="18"/></svg>
);
const MissionBackground = () => (
    <div className="fixed inset-0 pointer-events-none z-0 bg-[#020617] overflow-hidden">
        <div className="absolute inset-0 bg-[url('/grid.svg')] bg-center [mask-image:linear-gradient(180deg,white,rgba(255,255,255,0))]" style={{ opacity: 0.05 }}/>
        <div className="absolute top-[-20%] left-[-10%] w-[800px] h-[800px] bg-indigo-500/10 rounded-full blur-[120px] animate-pulse-slow" />
        <div className="absolute bottom-[-20%] right-[-10%] w-[600px] h-[600px] bg-purple-500/10 rounded-full blur-[120px] animate-pulse-slow delay-1000" />
    </div>
);

// --- OYUN LİSTESİ ---
const MISSION_STEPS = [
    { type: 'kelime-avi', label: 'Kelime Avı', desc: 'Gizli kelimeleri bul.', icon: <Search className="w-5 h-5"/>, color: 'text-emerald-400', border: 'border-emerald-500/30', bg: 'bg-emerald-500/10' },
    { type: 'eslestirme', label: 'Eşleştirme', desc: 'Kartları eşleştir.', icon: <Puzzle className="w-5 h-5"/>, color: 'text-blue-400', border: 'border-blue-500/30', bg: 'bg-blue-500/10' },
    { type: 'cumle-olusturma', label: 'Cümle Ustası', desc: 'Kelimeleri sırala.', icon: <SortAsc className="w-5 h-5"/>, color: 'text-orange-400', border: 'border-orange-500/30', bg: 'bg-orange-500/10' },
    { type: 'kavram-avi', label: 'Kavram Avı', desc: 'Doğru kavramı vur.', icon: <Target className="w-5 h-5"/>, color: 'text-rose-400', border: 'border-rose-500/30', bg: 'bg-rose-500/10' },
    { type: 'adam-asmaca', label: 'Adam Asmaca', desc: 'Soruların yarısını bil.', icon: <Skull className="w-5 h-5"/>, color: 'text-slate-400', border: 'border-slate-500/30', bg: 'bg-slate-500/10' },
    { type: 'hedefi-vur', label: 'Hedefi Vur', desc: '%50 başarı sağla.', icon: <CrosshairIcon className="w-5 h-5" />, color: 'text-red-400', border: 'border-red-500/30', bg: 'bg-red-500/10' },
    { type: 'ilim-hazinesi', label: 'İlim Hazinesi', desc: 'Tüm sandıkları aç.', icon: <TreasureIcon />, color: 'text-amber-400', border: 'border-amber-500/30', bg: 'bg-amber-500/10' },
    { type: 'bil-bakalim', label: 'Bil Bakalım', desc: 'Tanımları bil.', icon: <Lightbulb className="w-5 h-5"/>, color: 'text-yellow-400', border: 'border-yellow-500/30', bg: 'bg-yellow-500/10' },
    { type: 'dogru-yanlis-zinciri', label: 'D/Y Zinciri', desc: '%70 başarı sağla.', icon: <Link2 className="w-5 h-5"/>, color: 'text-cyan-400', border: 'border-cyan-500/30', bg: 'bg-cyan-500/10' },
    { type: 'milyoner-yarismasi', label: 'Milyoner', desc: '1000 puanı geç.', icon: <Trophy className="w-5 h-5"/>, color: 'text-violet-400', border: 'border-violet-500/30', bg: 'bg-violet-500/10' },
];

export default function StudentMissionsPage() {
  const { user } = useAuth();
  const { toast } = useToast();
  const router = useRouter();
  
  const [courses, setCourses] = useState<(Course & { units: any[] })[]>([]);
  const [activeCourse, setActiveCourse] = useState<(Course & { units: any[] }) | null>(null);
  const [selectedTopic, setSelectedTopic] = useState<Topic | null>(null);
  
  const [gameData, setGameData] = useState<Record<string, { completed: boolean, score: number }>>({});
  const [rewardClaimed, setRewardClaimed] = useState(false);
  const [isClaiming, setIsClaiming] = useState(false);
  const [showConfetti, setShowConfetti] = useState(false);

  const [globalProgress, setGlobalProgress] = useState<UserProgress>({});
  const [isLoading, setIsLoading] = useState(true);

  // --- VERİ ÇEKME FONKSİYONU (KOTA DOSTU) ---
  const refreshData = useCallback(async () => {
    if (!user) return;
    try {
        const className = user.class ? user.class.split(" - ")[0].trim() : "";
        let classId = null;

        // 1. Önce doğrudan yerel manifest'ten dene (0 Firestore Okuması)
        let coursesDataRaw = await getStudentCurriculum("", className);

        // 2. Manifestte yoksa Firestore'dan sorgula (Fallback)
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
        if(isMounted) {
            setIsLoading(true);
            await refreshData();
            setIsLoading(false);
        }
    }
    init();
    return () => { isMounted = false; };
  }, [refreshData]);

  // KONUYA TIKLAYINCA
  const handleTopicClick = async (topic: Topic) => {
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
  }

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

  // --- ÖDÜLÜ ALMA ---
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
                  className: "bg-green-600 text-white"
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

  if (isLoading && courses.length === 0) return <div className="min-h-[100dvh] flex items-center justify-center bg-slate-950 text-white"><Loader2 className="animate-spin h-12 w-12 text-cyan-500"/></div>;

  if (activeCourse) {
    const allTopics = activeCourse.units.flatMap(u => u.topics || []);

    return (
      <div className="min-h-[100dvh] bg-slate-950 text-slate-100 p-4 md:p-8 pb-28 md:pb-12 relative font-sans">
        <MissionBackground />
        <div className="relative z-10 max-w-6xl mx-auto">
          
          <div className="flex flex-wrap items-center gap-2 sm:gap-4 mb-6 sm:mb-8">
            <Button variant="ghost" onClick={() => setActiveCourse(null)} className="hover:bg-white/10 text-slate-300 shrink-0 h-10 px-3">
              <ChevronLeft className="mr-1.5 h-5 w-5"/> Derslere Dön
            </Button>
            <div className="flex-1 min-w-0">
               <h2 className="text-2xl sm:text-3xl font-black text-transparent bg-clip-text bg-gradient-to-r from-cyan-400 to-blue-500 tracking-tight break-words">
                 {activeCourse.title}
               </h2>
            </div>
          </div>

          <div className="space-y-10 sm:space-y-16">
            {activeCourse.units.map((unit) => (
                <div key={unit.id} className="relative">
                    <div className="flex items-center gap-3 mb-5 sm:mb-8 pl-1 sm:pl-2">
                        <div className="h-7 sm:h-8 w-1.5 bg-gradient-to-b from-indigo-500 to-purple-500 rounded-full shrink-0"/>
                        <h3 className="text-xl sm:text-2xl font-black text-white uppercase tracking-wider break-words min-w-0">{unit.title}</h3>
                    </div>

                    <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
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
                                        "group relative text-left h-full transition-all duration-300",
                                        isUnlocked ? "opacity-100 hover:-translate-y-2" : "opacity-60 cursor-not-allowed grayscale"
                                    )}
                                >
                                    {!isUnlocked && (
                                        <div className="absolute inset-0 z-20 bg-slate-950/50 backdrop-blur-[1px] rounded-[1.8rem] flex items-center justify-center border-2 border-slate-800">
                                            <div className="bg-slate-900/90 p-3 rounded-full border border-slate-700 shadow-xl">
                                                <Lock className="w-6 h-6 text-slate-500" />
                                            </div>
                                        </div>
                                    )}

                                    {isUnlocked && <div className="absolute -inset-0.5 bg-gradient-to-br from-indigo-500/40 to-purple-600/40 rounded-[2rem] opacity-0 group-hover:opacity-100 blur transition duration-500" />}
                                    
                                    <Card className={cn(
                                        "relative h-full border-slate-800 transition-all duration-300 rounded-[1.8rem] overflow-hidden flex flex-col",
                                        isUnlocked ? "bg-[#0f172a]/90 backdrop-blur-sm hover:border-indigo-500/50" : "bg-slate-900"
                                    )}>
                                            <div className="absolute top-0 right-0 p-4 opacity-5 group-hover:opacity-10 transition-opacity">
                                                <Gamepad2 className="w-24 h-24 text-white -rotate-12" />
                                            </div>
                                            
                                            <CardContent className="p-4 sm:p-6 flex flex-col h-full relative z-10">
                                                <div className="flex items-start justify-between gap-2 mb-3 sm:mb-4">
                                                    <div className={cn(
                                                        "h-8 px-2.5 sm:px-3 rounded-lg flex items-center justify-center font-bold text-xs transition-colors border shrink-0",
                                                        isCompleted 
                                                            ? "bg-green-500/20 text-green-400 border-green-500/30" 
                                                            : "bg-slate-800 text-slate-400 border-slate-700"
                                                    )}>
                                                        {isCompleted ? <span className="flex items-center gap-1"><CheckCircle2 className="w-3 h-3"/> TAMAMLANDI</span> : `GÖREV ${currentIndex + 1}`}
                                                    </div>
                                                    
                                                    <div className="flex items-center gap-1.5 bg-yellow-500/10 border border-yellow-500/30 px-2 py-1 rounded text-[10px] font-bold text-yellow-400 shadow-[0_0_10px_rgba(234,179,8,0.2)] shrink-0">
                                                        <Trophy className="w-3 h-3" /> 
                                                        <span>{TOPIC_REWARD.toLocaleString()} XP</span>
                                                    </div>
                                                </div>
                                                
                                                <h4 className={cn(
                                                    "font-black text-lg sm:text-xl mb-3 line-clamp-2 leading-tight transition-colors break-words",
                                                    isUnlocked ? "text-white group-hover:text-indigo-300" : "text-slate-500"
                                                )}>
                                                    {topic.title}
                                                </h4>
                                                
                                                <div className="mt-auto pt-6">
                                                    <div className={cn(
                                                        "w-full h-10 rounded-xl flex items-center justify-center text-sm font-bold transition-all",
                                                        isUnlocked 
                                                            ? "bg-gradient-to-r from-indigo-600 to-violet-600 text-white shadow-lg group-hover:shadow-indigo-500/25" 
                                                            : "bg-slate-800 text-slate-600"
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
            <DialogContent className="bg-[#020617]/95 backdrop-blur-xl border-slate-800 text-white max-w-2xl max-h-[90dvh] overflow-hidden flex flex-col p-0 shadow-2xl">
                <DialogDescription className="sr-only">Görev detayları ve oyun listesi</DialogDescription>
                
                <div className="absolute left-1/2 top-1/2 -translate-x-1/2 -translate-y-1/2 z-50 pointer-events-none">
                    <Confetti active={showConfetti} config={{ elementCount: 200, spread: 360, startVelocity: 40 }} />
                </div>

                <DialogHeader className="p-4 sm:p-6 pb-4 pr-10 sm:pr-12 border-b border-white/5 bg-gradient-to-r from-indigo-900/20 to-purple-900/20 relative overflow-hidden">
                    <div className="absolute inset-0 bg-[url('/grid.svg')] opacity-10"></div>
                    <DialogTitle className="text-lg sm:text-2xl font-black flex items-center gap-2.5 sm:gap-3 text-white relative z-10 min-w-0">
                        <div className="p-2 bg-indigo-500/20 rounded-lg border border-indigo-500/30 shrink-0">
                            <Map className="h-5 w-5 sm:h-6 sm:w-6 text-indigo-400"/>
                        </div>
                        <span className="break-words min-w-0 text-left">{selectedTopic?.title}</span>
                    </DialogTitle>
                    <div className="flex flex-wrap items-center gap-2 mt-2 relative z-10">
                        <Badge variant="outline" className="border-yellow-500/30 text-yellow-400 bg-yellow-500/10">
                            <Trophy className="w-3 h-3 mr-1" /> Ödül: {TOPIC_REWARD.toLocaleString()} XP
                        </Badge>
                        <span className="text-slate-400 text-xs font-medium">Tüm görevleri tamamla!</span>
                    </div>
                </DialogHeader>

                <div className="flex-1 overflow-y-auto p-4 sm:p-6 relative custom-scrollbar">
                    <div className="absolute left-[39px] sm:left-[51px] top-6 bottom-6 w-0.5 bg-slate-800 z-0">
                        <div className="absolute inset-0 bg-gradient-to-b from-indigo-500 via-purple-500 to-transparent opacity-50" />
                    </div>

                    <div className="space-y-4 sm:space-y-6">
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
                                    "relative z-10 group flex items-start sm:items-center gap-3 sm:gap-4 p-1 rounded-2xl transition-all duration-300",
                                    isUnlocked ? "opacity-100" : "opacity-50 grayscale pointer-events-none"
                                )}>
                                    <div className={cn(
                                        "w-10 h-10 sm:w-12 sm:h-12 mt-2 sm:mt-0 rounded-full flex items-center justify-center border-4 shrink-0 shadow-lg transition-transform group-hover:scale-110 z-10 bg-[#020617]",
                                        isPassed ? "border-emerald-500 text-emerald-400 shadow-emerald-500/20" :
                                        isUnlocked ? "border-indigo-500 text-indigo-400 shadow-indigo-500/20 animate-pulse" : 
                                        "border-slate-800 text-slate-600 bg-slate-900"
                                    )}>
                                        {isPassed ? <CheckCircle2 className="h-5 w-5 sm:h-6 sm:w-6"/> : isUnlocked ? <span className="font-bold text-base sm:text-lg">{index + 1}</span> : <Lock className="h-4 w-4 sm:h-5 sm:w-5"/>}
                                    </div>

                                    <div className={cn(
                                        "flex-1 min-w-0 flex flex-col sm:flex-row sm:items-center justify-between gap-3 p-3 sm:p-4 rounded-xl border backdrop-blur-md transition-all",
                                        isPassed ? "bg-emerald-950/20 border-emerald-500/20" :
                                        isUnlocked ? `bg-slate-900/60 ${step.border} shadow-lg hover:bg-slate-800` :
                                        "bg-slate-950 border-slate-800"
                                    )}>
                                        <div className="flex items-center gap-3 min-w-0">
                                            <div className={cn("p-2 sm:p-2.5 rounded-xl shadow-inner shrink-0", step.bg, step.color)}>
                                                {step.icon}
                                            </div>
                                            <div className="min-w-0 flex-1">
                                                <h4 className={cn("font-bold text-sm md:text-base break-words", isPassed ? "text-emerald-400" : "text-slate-200")}>
                                                    {step.label}
                                                </h4>
                                                <div className="flex flex-col gap-0.5">
                                                    <p className="text-xs text-slate-400 sm:text-slate-500 font-medium break-words">{step.desc}</p>
                                                    <span className="text-[10px] text-slate-500 sm:text-slate-600">
                                                        {isPassed ? "Tamamlandı" : "Görevi Tamamla"}
                                                    </span>
                                                </div>
                                            </div>
                                        </div>

                                        <div className="flex sm:flex-col items-center sm:items-end justify-between sm:justify-center gap-2 pt-2 sm:pt-0 border-t sm:border-t-0 border-white/5 shrink-0">
                                            {data.score > 0 ? (
                                                <Badge variant="secondary" className={cn("text-[10px] font-mono", isPassed ? "bg-emerald-500/20 text-emerald-400" : "bg-slate-800 text-slate-400")}>
                                                    {data.score.toLocaleString()} Puan
                                                </Badge>
                                            ) : <span className="sm:hidden" />}
                                            
                                            <Button 
                                                size="sm" 
                                                disabled={!isUnlocked}
                                                onClick={() => handleStartGame(step.type)}
                                                className={cn("h-9 sm:h-8 px-4 text-xs font-bold rounded-lg transition-all shadow-md", 
                                                isPassed ? "bg-emerald-600/20 text-emerald-400 hover:bg-emerald-600/30" : 
                                                isUnlocked ? "bg-indigo-600 hover:bg-indigo-500 text-white shadow-indigo-500/20" : 
                                                "bg-slate-800 text-slate-500"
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
                    
                    <div className="mt-8 relative z-10 animate-in slide-in-from-bottom-4 pb-4">
                        <div className={cn(
                            "flex items-center justify-center p-6 rounded-2xl border-2 border-dashed transition-all flex-col",
                            MISSION_STEPS.every(s => (gameData[s.type]?.completed)) 
                                ? "border-yellow-500/50 bg-yellow-500/10 shadow-[0_0_30px_rgba(234,179,8,0.1)]" 
                                : "border-slate-800 bg-slate-900/30"
                        )}>
                            <div className={cn("w-16 h-16 mb-3 rounded-full flex items-center justify-center transition-all", 
                                MISSION_STEPS.every(s => (gameData[s.type]?.completed)) ? "bg-yellow-500 text-black animate-bounce shadow-[0_0_20px_rgba(234,179,8,0.5)]" : "bg-slate-800 text-slate-600"
                            )}>
                                <Trophy className="h-8 w-8" />
                            </div>
                            
                            <h4 className={cn("font-black text-lg", MISSION_STEPS.every(s => (gameData[s.type]?.completed)) ? "text-yellow-400" : "text-slate-500")}>
                                BÖLÜM SONU
                            </h4>
                            
                            <p className="text-xs text-slate-500 mt-1 mb-4 text-center">
                                {rewardClaimed 
                                    ? "Bu bölümün ödülünü zaten aldın!" 
                                    : `Tüm görevleri tamamla, ${TOPIC_REWARD.toLocaleString()} XP kazan!`}
                            </p>

                            {MISSION_STEPS.every(s => (gameData[s.type]?.completed)) && (
                                <Button 
                                    onClick={handleClaimReward}
                                    disabled={rewardClaimed || isClaiming}
                                    className={cn(
                                        "w-full h-12 font-bold text-lg shadow-xl transition-all",
                                        rewardClaimed 
                                            ? "bg-green-600/20 text-green-400 border border-green-600/50 cursor-default" 
                                            : "bg-gradient-to-r from-yellow-600 to-yellow-500 hover:from-yellow-500 hover:to-yellow-400 text-black border border-yellow-400"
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
    <div className="min-h-[100dvh] bg-slate-950 text-slate-100 p-4 md:p-8 pb-28 md:pb-12 relative overflow-hidden font-sans">
      <MissionBackground />
      <div className="relative z-10 max-w-7xl mx-auto">
        {/* Modern Hero Header */}
        <div className="relative rounded-3xl sm:rounded-[2rem] p-4 sm:p-6 md:p-8 mb-6 md:mb-12 bg-gradient-to-r from-purple-950/60 via-slate-900/80 to-indigo-950/60 border border-purple-500/20 backdrop-blur-2xl shadow-2xl overflow-hidden">
            <div className="absolute top-0 right-0 w-96 h-96 bg-fuchsia-500/10 rounded-full blur-[100px] pointer-events-none" />
            <div className="absolute bottom-0 left-1/3 w-64 h-64 bg-indigo-500/10 rounded-full blur-[80px] pointer-events-none" />
            <div className="absolute top-0 left-0 right-0 h-px bg-gradient-to-r from-transparent via-fuchsia-400/40 to-transparent" />
            
            <div className="relative z-10 flex flex-col lg:flex-row lg:items-center justify-between gap-5 sm:gap-6">
                <div className="space-y-2.5 sm:space-y-3 min-w-0">
                    <div className="flex items-center gap-3 flex-wrap">
                        <div className="w-10 h-10 sm:w-12 sm:h-12 rounded-2xl bg-gradient-to-br from-fuchsia-500 to-purple-600 flex items-center justify-center shadow-lg shadow-purple-500/30 text-white shrink-0">
                            <Compass className="w-5 h-5 sm:w-6 sm:h-6" />
                        </div>
                        <div className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full bg-purple-500/15 border border-purple-400/30 text-purple-300 text-[11px] font-black uppercase tracking-widest">
                            <Trophy className="w-3 h-3 text-amber-400" /> Macera Sezonu
                        </div>
                    </div>
                    <h1 className="text-3xl md:text-5xl font-black text-white tracking-tight leading-tight">
                        Görev <span className="text-transparent bg-clip-text bg-gradient-to-r from-fuchsia-400 via-purple-300 to-indigo-400">Yolculuğu</span>
                    </h1>
                    <p className="text-slate-300/80 text-sm md:text-base max-w-2xl font-medium leading-relaxed">
                        Bir ders seç, haritadaki aşamaları sırayla tamamla ve her bölüm sonunda {TOPIC_REWARD.toLocaleString()} XP değerindeki efsanevi ödülleri topla!
                    </p>
                </div>

                <div className="grid grid-cols-2 sm:flex sm:flex-nowrap gap-3 shrink-0 w-full lg:w-auto">
                    <div className="bg-black/40 border border-white/10 rounded-2xl p-3 sm:p-4 sm:min-w-[110px] flex flex-col items-center justify-center text-center backdrop-blur-md">
                        <BookOpen className="w-5 h-5 text-purple-400 mb-1" />
                        <span className="text-lg sm:text-xl md:text-2xl font-black text-white tabular-nums">{courses.length}</span>
                        <span className="text-[10px] font-bold text-slate-400 uppercase tracking-wider">Aktif Ders</span>
                    </div>
                    <div className="bg-black/40 border border-white/10 rounded-2xl p-3 sm:p-4 sm:min-w-[110px] flex flex-col items-center justify-center text-center backdrop-blur-md">
                        <Trophy className="w-5 h-5 text-amber-400 mb-1" />
                        <span className="text-lg sm:text-xl md:text-2xl font-black text-amber-300 tabular-nums">+{TOPIC_REWARD.toLocaleString()}</span>
                        <span className="text-[10px] font-bold text-slate-400 uppercase tracking-wider">Bölüm Başı XP</span>
                    </div>
                </div>
            </div>
        </div>

        {courses.length > 0 ? (
            <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-5 sm:gap-8 pb-4">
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
                    <div className="absolute -inset-0.5 bg-gradient-to-br from-indigo-500 to-purple-600 rounded-[2.5rem] opacity-0 group-hover:opacity-100 blur transition duration-500"></div>
                    <Card className="relative h-full bg-[#0f172a] border-slate-800 group-hover:translate-y-[-6px] transition-transform duration-300 rounded-[2.2rem] overflow-hidden flex flex-col shadow-2xl">
                        <div className="h-40 bg-gradient-to-br from-indigo-900/40 to-slate-900 flex items-center justify-center relative overflow-hidden group-hover:h-36 transition-all duration-300">
                            <div className="absolute inset-0 bg-[url('/grid.svg')] opacity-20"></div>
                            <div className="w-24 h-24 bg-indigo-500/10 rounded-3xl flex items-center justify-center backdrop-blur-md border border-white/5 shadow-2xl group-hover:scale-110 transition-transform duration-500">
                                <BookOpen className="h-12 w-12 text-indigo-300" />
                            </div>
                            <div className="absolute bottom-4 right-4">
                                <Badge className="bg-slate-950/80 backdrop-blur border-slate-700 text-slate-300">
                                    {course.units.length} Ünite
                                </Badge>
                            </div>
                        </div>

                        <div className="p-5 sm:p-8 flex-1 flex flex-col">
                            <h3 className="text-2xl sm:text-3xl font-black text-white group-hover:text-indigo-300 transition-colors line-clamp-2 leading-tight mb-4 sm:mb-6 break-words">
                                {course.title}
                            </h3>

                            <div className="mt-auto space-y-6">
                                <div className="space-y-2">
                                    <div className="flex justify-between text-xs text-slate-400 font-bold uppercase tracking-wider">
                                        <span>Tamamlanan</span>
                                        <span>{completedTopicsInCourse}/{totalTopics} Konu</span>
                                    </div>
                                    <div className="h-2 w-full bg-slate-800 rounded-full overflow-hidden">
                                        <div 
                                            className="h-full bg-gradient-to-r from-indigo-500 to-purple-500 transition-all duration-1000 ease-out" 
                                            style={{ width: `${percent}%` }}
                                        />
                                    </div>
                                </div>
                                <div className="w-full flex items-center justify-center gap-2 py-4 rounded-2xl text-base font-bold bg-slate-800 group-hover:bg-indigo-600 text-slate-300 group-hover:text-white transition-all duration-300 shadow-lg">
                                    Maceraya Başla <ArrowRight className="h-5 w-5" />
                                </div>
                            </div>
                        </div>
                    </Card>
                </div>
                )
            })}
            </div>
        ) : (
            <div className="text-center py-16 sm:py-32 px-4 border-2 border-dashed border-slate-800 rounded-3xl sm:rounded-[3rem] bg-slate-900/30 backdrop-blur-sm">
                <div className="w-20 h-20 sm:w-24 sm:h-24 bg-slate-800 rounded-full flex items-center justify-center mx-auto mb-5 sm:mb-6">
                    <X className="h-9 w-9 sm:h-10 sm:w-10 text-slate-500" />
                </div>
                <p className="text-slate-400 text-xl sm:text-2xl font-bold">Bu sınıfa ait ders bulunamadı.</p>
                <p className="text-slate-500 text-sm sm:text-base mt-2">Öğretmeniniz henüz içerik eklememiş olabilir.</p>
            </div>
        )}
      </div>
    </div>
  );
}