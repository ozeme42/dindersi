
'use client';

import { useState, useEffect, useCallback } from "react";
import { Card, CardContent, CardDescription, CardHeader, CardTitle, CardFooter } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Label } from "@/components/ui/label";
import { Slider } from "@/components/ui/slider";
import Link from "next/link";
import { ArrowLeft, ArrowRight, Check, Book, Library, ListTodo, Settings, PartyPopper, Loader2, Users, UserPlus, Trophy, User } from "lucide-react";
import { cn } from "@/lib/utils";
import { collection, getDocs, query, orderBy } from "firebase/firestore";
import { db } from "@/lib/firebase";
import type { Course, Unit, Topic, SchoolClass } from "@/lib/types";
import { useAuth } from "@/context/auth-context";
import { fetchCurriculumFresh } from "@/lib/curriculum-fetch";
import { SelectionGrid } from "@/components/selection-grid";
import { Checkbox } from "@/components/ui/checkbox";
import { ScrollArea } from "@/components/ui/scroll-area";
import { Input } from "@/components/ui/input";
import { useToast } from "@/hooks/use-toast";
import { getGuestPlayers, saveGuestPlayers } from "@/app/teacher/smartboard/ayarlar/actions";

const steps = [
  { id: 1, name: "Ders", icon: <Book className="h-5 w-5" /> },
  { id: 2, name: "Ünite", icon: <Library className="h-5 w-5" /> },
  { id: 3, name: "Konu", icon: <ListTodo className="h-5 w-5" /> },
  { id: 4, name: "Ayarlar", icon: <Settings className="h-5 w-5" /> },
  { id: 5, name: "Başlat", icon: <PartyPopper className="h-5 w-5" /> },
];

export function BireyselYarismaClientPage({ gameConfig }: { gameConfig: any }) {
  const { user } = useAuth();
  const [currentStep, setCurrentStep] = useState(1);
  const [isLoading, setIsLoading] = useState(true);
  const [isDataLoading, setIsDataLoading] = useState(false);
  
  const [courses, setCourses] = useState<Course[]>([]);
  const [units, setUnits] = useState<Unit[]>([]);
  const [topics, setTopics] = useState<Topic[]>([]);
  
  const [selection, setSelection] = useState({
    courseId: "",
    courseName: "",
    unitId: "",
    unitName: "",
    topicId: "",
    topicName: "",
  });

  const [settings, setSettings] = useState({
    questionCount: gameConfig.questionCount.default,
    questionTimer: gameConfig.questionTimer.default,
  });

  const { toast } = useToast();
  const [guestPlayers, setGuestPlayers] = useState<string[]>([]);
  const [inGameGuests, setInGameGuests] = useState<string[]>([]);
  const [newGuestName, setNewGuestName] = useState("");

  const fetchPlayers = useCallback(async () => {
    if (!user) return;
    const fetchedPlayers = await getGuestPlayers(user.uid);
    setGuestPlayers(fetchedPlayers);
  }, [user]);

  useEffect(() => {
    const fetchInitialData = async () => {
      setIsLoading(true);
      
      await fetchPlayers();

      if (!user) {
        setIsLoading(false);
        return;
      }
      
      try {
        // 1. STATİK MANIFEST ÖNCELİĞİ (0 FIRESTORE READS):
        try {
          const mRes = await fetchCurriculumFresh('/curriculum/manifest.json');
          if (mRes.ok) {
            const mData = await mRes.json();
            const studentClassName = user.class?.split(' - ')[0]?.trim();
            const studentGrade = studentClassName ? studentClassName.replace(/[^0-9]/g, '') : '';
            
            let candidateCourses: Course[] = [];
            if (user.role === 'teacher' || user.role === 'superadmin') {
              candidateCourses = (mData.classGroups || []).flatMap((g: any) => 
                (g.courses || []).map((c: any) => ({ ...c, className: g.name }))
              );
            } else {
              const group = (mData.classGroups || []).find((g: any) =>
                (studentGrade && g.name === studentGrade) ||
                (studentClassName && g.name === studentClassName) ||
                (user.class && g.name === user.class)
              );
              if (group && group.courses) {
                candidateCourses = group.courses.map((c: any) => ({ 
                  ...c, 
                  className: user.class || studentClassName || group.name 
                }));
              }
            }

            if (candidateCourses.length > 0) {
              setCourses(candidateCourses);
              setIsLoading(false);
              return;
            }
          }
        } catch (mErr) {
          console.warn("Manifest fetch warning in bireysel, falling back to Firestore:", mErr);
        }

        // 2. FIRESTORE FALLBACK (Sadece statik dosya bulunamazsa)
        const studentClassName = user.class?.split(' - ')[0];

        const classesQuery = query(collection(db, "classes"), orderBy("createdAt", "asc"));
        const classesSnapshot = await getDocs(classesQuery);
        const allClasses = classesSnapshot.docs.map(doc => ({ id: doc.id, ...doc.data() } as SchoolClass));
        
        const allCoursesSnapshot = await getDocs(collection(db, "courses"));
        const allCourses = allCoursesSnapshot.docs.map(doc => ({ id: doc.id, ...doc.data() } as Course));

        let finalCourses: Course[] = [];

        if (user.role === 'teacher' || user.role === 'superadmin') {
            finalCourses = allCourses.map(course => {
                const courseClass = allClasses.find(c => c.id === course.classId);
                return {
                    ...course,
                    className: courseClass?.name || 'Genel'
                };
            });
        } else {
            const studentClass = allClasses.find(c => studentClassName && c.name === studentClassName);
            const studentClassId = studentClass?.id;
            
            if (studentClassId) { 
                 finalCourses = allCourses.filter(course => 
                    course.classId === studentClassId || !course.classId
                );
            } else { 
                finalCourses = allCourses.filter(course => !course.classId);
            }
        }
        setCourses(finalCourses);
      } catch (error) {
        console.error("Error fetching filtered courses:", error);
      } finally {
        setIsLoading(false);
      }
    };
    
    fetchInitialData();
  }, [user, fetchPlayers]);
  
  const handleAddGuestPlayer = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!user) return;
    const name = newGuestName.trim();
    if (name && !guestPlayers.includes(name)) {
        const updatedGuests = [...guestPlayers, name];
        await saveGuestPlayers(user.uid, updatedGuests);
        setGuestPlayers(updatedGuests);
        setNewGuestName("");
        toast({ title: "Misafir Eklendi", description: `"${name}" misafir oyuncu olarak eklendi.` });
    } else if (guestPlayers.includes(name)) {
        toast({ title: "Hata", description: "Bu isimde bir misafir zaten mevcut.", variant: "destructive" });
    }
  };

  const handleSelectCourse = async (courseId: string, courseName: string) => {
    setSelection({ ...selection, courseId, courseName, unitId: '', unitName: '', topicId: '', topicName: '' });
    
    // Statik veride üniteler zaten varsa doğrudan kullan (0ms, 0 Firestore reads)
    const foundCourse = courses.find(c => c.id === courseId);
    if (foundCourse && foundCourse.units && foundCourse.units.length > 0) {
      setUnits(foundCourse.units);
      setTopics([]);
      setCurrentStep(2);
      return;
    }

    setIsDataLoading(true);
    const unitsRef = collection(db, `courses/${courseId}/units`);
    const q = query(unitsRef, orderBy("title"));
    const unitsSnapshot = await getDocs(q);
    setUnits(unitsSnapshot.docs.map(doc => ({ id: doc.id, ...doc.data() } as Unit)));
    setTopics([]);
    setIsDataLoading(false);
    setCurrentStep(2);
  };

  const handleSelectUnit = async (unitId: string, unitName: string) => {
    setSelection({ ...selection, unitId, unitName, topicId: '', topicName: '' });
    if (unitId === 'all') {
      setSelection(prev => ({ ...prev, topicId: 'all', topicName: 'Tüm Konular' }));
      setTopics([]);
      setCurrentStep(3);
      return;
    }

    // Statik veride konular zaten varsa doğrudan kullan (0ms, 0 Firestore reads)
    const foundUnit = units.find(u => u.id === unitId);
    if (foundUnit && foundUnit.topics && foundUnit.topics.length > 0) {
      setTopics(foundUnit.topics);
      setCurrentStep(3);
      return;
    }

    setIsDataLoading(true);
    const topicsRef = collection(db, `courses/${selection.courseId}/units/${unitId}/topics`);
    const q = query(topicsRef, orderBy("title"));
    const topicsSnapshot = await getDocs(q);
    setTopics(topicsSnapshot.docs.map(doc => ({ id: doc.id, ...doc.data() } as Topic)));
    setIsDataLoading(false);
    setCurrentStep(3);
  };
  
  const handleSelectTopic = (topicId: string, topicName: string) => {
    setSelection({ ...selection, topicId, topicName });
    setCurrentStep(4);
  };
  
  const toggleGuestPlayer = (name: string) => {
      setInGameGuests(prev => prev.includes(name) ? prev.filter(p => p !== name) : [...prev, name]);
  }

  const handleNext = () => currentStep < steps.length && setCurrentStep(currentStep + 1);
  const handleBack = () => currentStep > 1 && setCurrentStep(currentStep - 1);
  
  const getGameUrl = () => {
    const allPlayers = [user?.displayName, ...inGameGuests].filter(Boolean);
    const params = new URLSearchParams({
      courseId: selection.courseId,
      unitId: selection.unitId,
      topicId: selection.topicId,
      questionCount: settings.questionCount.toString(),
      questionTimer: settings.questionTimer.toString(),
      players: allPlayers.join(','),
      points: JSON.stringify(gameConfig.points),
      penalty: JSON.stringify(gameConfig.penalty),
    });
    return `/student/yarismalar/bireysel/oyun?${params.toString()}`;
  }
  
  const renderContent = () => {
    if (isLoading && currentStep > 0) {
        return <div className="flex h-64 items-center justify-center"><Loader2 className="h-12 w-12 animate-spin text-sky-500"/></div>
    }
    switch(currentStep) {
        case 1:
            return <SelectionGrid variant="light" items={courses} selectedId={selection.courseId} onSelect={handleSelectCourse} titleKey="title" isLoading={isLoading} subtitleKey={user?.role === 'teacher' || user?.role === 'superadmin' ? 'className' : undefined}/>;
        case 2:
            return <SelectionGrid variant="light" items={units} selectedId={selection.unitId} onSelect={handleSelectUnit} specialOptions={[{ id: 'all', name: 'Tüm Üniteler' }]} disabled={!selection.courseId} titleKey="title" isLoading={isDataLoading} />;
        case 3:
            return <SelectionGrid variant="light" items={topics} selectedId={selection.topicId} onSelect={handleSelectTopic} specialOptions={[{ id: 'all', name: 'Tüm Konular' }]} disabled={!selection.unitId || selection.unitId === 'all'} titleKey="title" isLoading={isDataLoading}/>;
        case 4:
            return (
                <div className="grid grid-cols-1 lg:grid-cols-2 gap-6 w-full">
                    <Card className="bg-white border-2 border-slate-200/90 border-b-[4px] border-b-slate-300/80 rounded-3xl shadow-sm">
                        <CardHeader>
                            <CardTitle className="flex items-center gap-2 text-slate-900 font-bold"><Users className="text-sky-500 h-5 w-5"/> Oyuncular</CardTitle>
                            <CardDescription className="text-slate-500 text-sm">
                               Kendin ve misafir oyuncular arasından seçim yap. Yeni misafirleri <Link href="/student/yarismalar/ayarlar" className="underline text-sky-600 hover:text-sky-700 font-semibold">yönetim sayfasından</Link> ekleyebilirsin.
                            </CardDescription>
                        </CardHeader>
                        <CardContent>
                            <ScrollArea className="h-48 border-2 border-slate-200/80 rounded-2xl p-3 bg-slate-50/80 mb-2">
                                <div className="space-y-2">
                                    <div className="flex items-center space-x-3 p-3 bg-sky-50 rounded-xl border border-sky-200">
                                        <Checkbox defaultChecked disabled id="main-player" className="border-sky-400 data-[state=checked]:bg-sky-500 data-[state=checked]:border-sky-500"/>
                                        <Label htmlFor="main-player" className="font-bold text-sky-950 flex items-center gap-2"><User className="h-4 w-4 text-sky-600"/> {user?.displayName} (Sen)</Label>
                                    </div>
                                    {guestPlayers.length > 0 ? (
                                        guestPlayers.map(player => (
                                            <div key={player} className="flex items-center space-x-3 p-2.5 hover:bg-white rounded-xl border border-transparent hover:border-slate-200 transition-colors">
                                                <Checkbox 
                                                    id={`guest-${player}`} 
                                                    onCheckedChange={() => toggleGuestPlayer(player)} 
                                                    checked={inGameGuests.includes(player)}
                                                    className="border-slate-300 data-[state=checked]:bg-violet-500 data-[state=checked]:border-violet-500"
                                                />
                                                <Label htmlFor={`guest-${player}`} className="font-medium text-slate-700 cursor-pointer w-full">{player}</Label>
                                            </div>
                                        ))
                                    ) : (
                                        <div className="flex flex-col items-center justify-center h-20 text-slate-400 text-sm italic">
                                            <Users className="h-8 w-8 mb-2 opacity-30"/>
                                            Hiç misafir oyuncu yok.
                                        </div>
                                    )}
                                </div>
                            </ScrollArea>
                        </CardContent>
                    </Card>
                    <Card className="bg-white border-2 border-slate-200/90 border-b-[4px] border-b-slate-300/80 rounded-3xl shadow-sm">
                        <CardHeader><CardTitle className="text-slate-900 font-bold flex items-center gap-2"><Settings className="text-violet-500 h-5 w-5"/> Ayarlar</CardTitle></CardHeader>
                        <CardContent className="space-y-8">
                             <div>
                                <Label htmlFor="question-slider" className="flex justify-between text-slate-700 font-semibold mb-2"><span>Soru Sayısı</span> <span className="text-sky-600 font-black">{settings.questionCount}</span></Label>
                                <Slider id="question-slider" value={[settings.questionCount]} max={gameConfig.questionCount.max} min={gameConfig.questionCount.min} step={gameConfig.questionCount.step} onValueChange={(val) => setSettings({ ...settings, questionCount: val[0] })} className="cursor-pointer" />
                            </div>
                            <div>
                                <Label htmlFor="question-timer-slider" className="flex justify-between text-slate-700 font-semibold mb-2"><span>Soru Süresi</span> <span className="text-violet-600 font-black">{settings.questionTimer > 0 ? `${settings.questionTimer} sn` : 'Kapalı'}</span></Label>
                                <Slider id="question-timer-slider" value={[settings.questionTimer]} max={gameConfig.questionTimer.max} min={gameConfig.questionTimer.min} step={gameConfig.questionTimer.step} onValueChange={(val) => setSettings({ ...settings, questionTimer: val[0] })} className="cursor-pointer" />
                            </div>
                        </CardContent>
                    </Card>
                </div>
            )
        case 5:
            const allPlayers = [user?.displayName, ...inGameGuests].filter(Boolean);
            return (
              <div className="w-full max-w-lg mx-auto">
                 <Card className="bg-white border-2 border-slate-200/90 border-b-[5px] border-b-slate-300/80 rounded-3xl overflow-hidden shadow-md">
                    <div className="bg-gradient-to-r from-sky-500 to-indigo-600 h-2"></div>
                    <CardHeader className="text-center pb-2">
                        <div className="w-14 h-14 mx-auto mb-2 rounded-2xl bg-amber-100 border border-amber-200 flex items-center justify-center shadow-xs">
                            <Trophy className="h-8 w-8 text-amber-500"/>
                        </div>
                        <CardTitle className="text-2xl font-black text-slate-900">Yarışma Özeti</CardTitle>
                        <CardDescription className="text-slate-500">Her şey hazır mı? Başlamadan önce son kontroller.</CardDescription>
                    </CardHeader>
                    <CardContent className="space-y-6 pt-4">
                         <div className="space-y-2.5 text-sm text-slate-600">
                             <div className="flex justify-between gap-4 border-b border-slate-100 pb-2"><span className="shrink-0 font-medium">Ders:</span> <span className="text-slate-900 font-bold text-right truncate">{selection.courseName}</span></div>
                             <div className="flex justify-between gap-4 border-b border-slate-100 pb-2"><span className="shrink-0 font-medium">Ünite:</span> <span className="text-slate-900 font-bold text-right truncate">{selection.unitName}</span></div>
                             <div className="flex justify-between gap-4 border-b border-slate-100 pb-2"><span className="shrink-0 font-medium">Konu:</span> <span className="text-slate-900 font-bold text-right truncate">{selection.topicName}</span></div>
                             <div className="flex justify-between gap-4 border-b border-slate-100 pb-2"><span className="shrink-0 font-medium">Soru Sayısı:</span> <span className="text-slate-900 font-bold text-right">{settings.questionCount}</span></div>
                             <div className="flex justify-between gap-4"><span className="shrink-0 font-medium">Süre:</span> <span className="text-slate-900 font-bold text-right">{settings.questionTimer > 0 ? `${settings.questionTimer} sn` : 'Yok'}</span></div>
                         </div>
                         
                         <div className="bg-slate-50 p-4 rounded-2xl border border-slate-200">
                             <p className="text-xs font-extrabold text-slate-500 uppercase tracking-wider mb-2.5">YARIŞMACILAR</p>
                             <div className="flex flex-wrap gap-2">
                                 {allPlayers.map((p, i) => (
                                     <span key={i} className="px-3 py-1 bg-white rounded-xl text-xs text-slate-800 font-semibold border border-slate-200 shadow-2xs">{p}</span>
                                 ))}
                             </div>
                         </div>
                    </CardContent>
                 </Card>
              </div>
            );
        default:
            return null;
    }
  }

  return (
    <div className="min-h-[100dvh] bg-gradient-to-b from-[#eff6ff] via-[#f7faff] to-[#eef2ff] font-sans text-slate-900 p-3 sm:p-6 md:p-8 pb-28 md:pb-10 relative overflow-x-hidden flex flex-col">
        
        {/* Arka Plan */}
        <div className="fixed inset-0 pointer-events-none z-0 overflow-hidden">
            <div className="absolute top-[-15%] left-[-10%] w-[520px] h-[520px] bg-sky-300/20 rounded-full blur-[130px]" />
            <div className="absolute bottom-[-15%] right-[-10%] w-[520px] h-[520px] bg-indigo-300/20 rounded-full blur-[130px]" />
        </div>

      <div className="max-w-5xl mx-auto w-full relative z-10 flex-grow flex flex-col">
        <div className="text-center mb-6 sm:mb-8">
          <span className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full bg-sky-100 text-sky-700 border border-sky-200 text-[11px] font-extrabold uppercase tracking-wider mb-2">
            Bireysel Arena
          </span>
          <h1 className="text-2xl sm:text-3xl font-black font-headline text-slate-900 tracking-tight uppercase">Bireysel Yarışma</h1>
          <p className="text-slate-600 text-sm sm:text-base mt-1 font-medium">Yarışmanı oluşturmak için adımları takip et.</p>
        </div>

        {/* Stepper */}
        <div className="flex justify-center items-center mb-6 sm:mb-8 px-1 sm:px-4">
          <div className="relative flex items-center justify-between w-full max-w-2xl">
              <div className="absolute top-1/2 left-0 w-full h-1.5 bg-slate-200 -z-10 rounded-full"></div>
              <div 
                  className="absolute top-1/2 left-0 h-1.5 bg-gradient-to-r from-sky-500 to-indigo-600 -z-10 rounded-full transition-all duration-500 ease-out"
                  style={{ width: `${((currentStep - 1) / (steps.length - 1)) * 100}%` }}
              ></div>

              {steps.map((step) => {
                  const isActive = currentStep === step.id;
                  const isCompleted = currentStep > step.id;
                  return (
                    <div key={step.id} className="flex flex-col items-center gap-2">
                        <div className={cn(
                          "w-10 h-10 rounded-full flex items-center justify-center border-4 transition-all duration-300 z-10",
                          isActive 
                              ? "bg-white border-sky-500 text-sky-600 scale-110 shadow-md shadow-sky-500/20" 
                              : isCompleted 
                                  ? "bg-indigo-600 border-indigo-600 text-white scale-100 shadow-sm" 
                                  : "bg-white border-slate-200 text-slate-400 shadow-xs"
                        )}>
                          {isCompleted ? <Check className="w-5 h-5 stroke-[3]" /> : step.icon}
                        </div>
                        <span className={cn("text-[10px] font-bold uppercase tracking-wider hidden sm:block", isActive ? "text-sky-700" : isCompleted ? "text-indigo-600" : "text-slate-400")}>{step.name}</span>
                    </div>
                  )
              })}
          </div>
        </div>

        <Card className="bg-white/95 border-2 border-slate-200/90 border-b-[5px] border-b-slate-300/80 rounded-3xl shadow-sm flex-grow flex flex-col overflow-hidden">
          <CardHeader className="border-b border-slate-100 pb-4">
            <CardTitle className="text-xl font-black text-slate-900">{steps.find(s => s.id === currentStep)?.name}</CardTitle>
          </CardHeader>
          <CardContent className="flex-grow flex justify-center items-start p-4 sm:p-6 overflow-y-auto min-h-[280px] sm:min-h-[400px]">
             {renderContent()}
          </CardContent>
          <CardFooter className="flex justify-between gap-2 p-4 sm:p-6 border-t border-slate-100 bg-slate-50/80">
            {currentStep === 1 ? (
                <Button asChild variant="ghost" className="text-slate-600 hover:text-slate-900 hover:bg-slate-200/70 rounded-xl px-3 sm:px-4 shrink-0 font-bold">
                    <Link href="/student/yarismalar"><ArrowLeft className="mr-1.5 sm:mr-2 h-4 w-4" /> Geri Dön</Link>
                </Button>
            ) : (
                <Button variant="ghost" onClick={handleBack} className="text-slate-600 hover:text-slate-900 hover:bg-slate-200/70 rounded-xl px-3 sm:px-4 shrink-0 font-bold"><ArrowLeft className="mr-1.5 sm:mr-2 h-4 w-4" /> Geri</Button>
            )}

            {currentStep < steps.length ? (
              <Button onClick={handleNext} disabled={
                (currentStep === 1 && !selection.courseId) || 
                (currentStep === 2 && !selection.unitId) || 
                (currentStep === 3 && !selection.topicId)
                } className="bg-indigo-600 hover:bg-indigo-500 text-white border-b-[3px] border-b-indigo-800 rounded-xl font-bold shadow-sm px-5 sm:px-8 shrink-0">
                    İleri <ArrowRight className="ml-1.5 sm:ml-2 h-4 w-4" />
                </Button>
            ) : (
              <Button asChild className="bg-emerald-500 hover:bg-emerald-600 text-white border-b-[4px] border-b-emerald-700 font-extrabold shadow-md px-4 sm:px-8 h-11 sm:h-12 rounded-2xl text-sm sm:text-lg shrink-0">
                <Link href={getGameUrl()}>
                    <PartyPopper className="mr-1.5 sm:mr-2 h-4 w-4 sm:h-5 sm:w-5" /> Yarışmayı Başlat
                </Link>
              </Button>
            )}
          </CardFooter>
        </Card>
      </div>
    </div>
  );
}
