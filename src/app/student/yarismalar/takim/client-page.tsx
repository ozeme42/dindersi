
'use client';

import { useState, useEffect, useMemo, useCallback } from "react";
import { Card, CardContent, CardDescription, CardHeader, CardTitle, CardFooter } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Label } from "@/components/ui/label";
import Link from "next/link";
import { ArrowLeft, ArrowRight, Check, PartyPopper, Users, UserPlus, Trash2, Shuffle, Book, Library, ListTodo, User, Trophy, Shield } from "lucide-react";
import { cn } from "@/lib/utils";
import { Input } from "@/components/ui/input";
import { ScrollArea } from "@/components/ui/scroll-area";
import { collection, getDocs, query, orderBy } from "firebase/firestore";
import { db } from "@/lib/firebase";
import type { UserProfile, Course, Unit, Topic, SchoolClass } from "@/lib/types";
import { fetchCurriculumFresh } from "@/lib/curriculum-fetch";
import { useAuth } from "@/context/auth-context";
import { Loader2 } from "lucide-react";
import { SelectionGrid } from "@/components/selection-grid";
import { useToast } from "@/hooks/use-toast";
import { getGuestPlayers, saveGuestPlayers } from "@/app/teacher/smartboard/ayarlar/actions";


const steps = [
  { id: 1, name: "Ders", icon: <Book className="h-5 w-5" /> },
  { id: 2, name: "Ünite", icon: <Library className="h-5 w-5" /> },
  { id: 3, name: "Konu", icon: <ListTodo className="h-5 w-5" /> },
  { id: 4, name: "Takımlar", icon: <Users className="h-5 w-5" /> },
  { id: 5, name: "Başlat", icon: <PartyPopper className="h-5 w-5" /> },
];

type Team = { id: number; name: string; players: string[] };
type TeamForUrl = { id: number; name: string; players: string[] };

export function TakimYarismaSetupClientPage({ gameConfig }: { gameConfig: any }) {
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

  const { toast } = useToast();
  const [guestPlayers, setGuestPlayers] = useState<string[]>([]);
  const [teams, setTeams] = useState<Team[]>([
    { id: 1, name: "Takım A", players: [] },
    { id: 2, name: "Takım B", players: [] },
  ]);
  const [unassignedPlayers, setUnassignedPlayers] = useState<string[]>([]);
  const [newGuestName, setNewGuestName] = useState("");

  const allAvailablePlayers = useMemo(() => {
    return [user?.displayName, ...guestPlayers].filter(Boolean) as string[];
  }, [user, guestPlayers]);
  
  useEffect(() => {
      const allAssignedPlayers = teams.flatMap(t => t.players);
      setUnassignedPlayers(allAvailablePlayers.filter(p => !allAssignedPlayers.includes(p)));
  }, [allAvailablePlayers, teams]);


  useEffect(() => {
    const fetchInitialData = async () => {
      setIsLoading(true);
      // Fetch guests
      if (user) {
          const fetchedPlayers = await getGuestPlayers(user.uid);
          setGuestPlayers(fetchedPlayers);
      }
      
      if (!user) {
        setIsLoading(false);
        return;
      }
      
      // Fetch courses based on user class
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
          console.warn("Manifest fetch warning in takim, falling back to Firestore:", mErr);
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
  }, [user]);
  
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

  const handleNext = () => currentStep < steps.length && setCurrentStep(currentStep + 1);
  const handleBack = () => currentStep > 1 && setCurrentStep(currentStep - 1);
  
  const addTeam = () => setTeams([...teams, { id: Date.now(), name: `Takım ${String.fromCharCode(65 + teams.length)}`, players: [] }]);
  const removeTeam = (teamId: number) => {
      const teamToRemove = teams.find(t => t.id === teamId);
      if (teamToRemove) {
          setUnassignedPlayers(prev => [...prev, ...teamToRemove.players]);
          setTeams(teams.filter(t => t.id !== teamId));
      }
  };
  const updateTeamName = (teamId: number, name: string) => setTeams(teams.map(t => t.id === teamId ? { ...t, name } : t));
  const assignPlayer = (playerName: string, teamId: number) => {
    if (unassignedPlayers.includes(playerName)) {
      setTeams(teams.map(t => t.id === teamId ? { ...t, players: [...t.players, playerName] } : t));
    }
  };
  const unassignPlayer = (playerName: string, teamId: number) => {
    setTeams(teams.map(t => t.id === teamId ? { ...t, players: t.players.filter(p => p !== playerName) } : t));
  };
  
  const distributePlayers = () => {
    let allStudentsToDistribute = [...unassignedPlayers];
    const newTeams = teams.map(t => ({ ...t, players: [] as string[] }));
    allStudentsToDistribute = allStudentsToDistribute.sort(() => Math.random() - 0.5);
    allStudentsToDistribute.forEach((player, index) => {
        const teamIndex = index % teams.length;
        newTeams[teamIndex].players.push(player);
    });
    setTeams(newTeams);
  };

  const getGameUrl = () => {
    const teamsForUrl: TeamForUrl[] = teams.map(t => ({ id: t.id, name: t.name, players: t.players }));
    const params = new URLSearchParams({
        courseId: selection.courseId,
        unitId: selection.unitId,
        topicId: selection.topicId,
        teams: JSON.stringify(teamsForUrl),
        questionCount: "40", // Simplified for now
    });
    return `/student/yarismalar/takim/oyun?${params.toString()}`;
  }

  const renderContent = () => {
    if (isLoading && currentStep > 0) return <div className="flex h-64 items-center justify-center"><Loader2 className="h-12 w-12 animate-spin text-violet-500"/></div>
    
    const loadingProp = isDataLoading;

    switch(currentStep) {
      case 1: return <SelectionGrid variant="light" items={courses} onSelect={handleSelectCourse} selectedId={selection.courseId} titleKey="title" isLoading={isLoading} subtitleKey={user?.role === 'teacher' || user?.role === 'superadmin' ? 'className' : undefined}/>;
      case 2: return <SelectionGrid variant="light" items={units} selectedId={selection.unitId} onSelect={handleSelectUnit} specialOptions={[{ id: 'all', name: 'Tüm Üniteler' }]} disabled={!selection.courseId} titleKey="title" isLoading={loadingProp} />
      case 3: return <SelectionGrid variant="light" items={topics} selectedId={selection.topicId} onSelect={handleSelectTopic} specialOptions={[{ id: 'all', name: 'Tüm Konular' }]} disabled={!selection.unitId || selection.unitId === 'all'} titleKey="title" isLoading={loadingProp} />
      case 4:
        return (
            <div className="space-y-6 w-full">
              <div className="flex flex-col sm:flex-row justify-between items-start sm:items-center pb-4 border-b border-slate-200 gap-3 sm:gap-4">
                  <h3 className="text-lg sm:text-xl font-black text-slate-900 flex items-center gap-2"><Shield className="h-5 w-5 sm:h-6 sm:w-6 text-violet-500 shrink-0"/> Takım Yönetimi</h3>
                  <div className="flex flex-wrap gap-2 w-full sm:w-auto">
                      <Button onClick={distributePlayers} variant="secondary" size="sm" disabled={teams.length === 0 || unassignedPlayers.length === 0} className="flex-1 sm:flex-initial bg-white text-slate-700 hover:bg-slate-100 border-2 border-slate-200 rounded-xl font-bold"><Shuffle className="mr-1.5 sm:mr-2 h-4 w-4"/>Rastgele Dağıt</Button>
                      <Button onClick={addTeam} size="sm" className="flex-1 sm:flex-initial bg-violet-600 hover:bg-violet-500 text-white border-b-[3px] border-b-violet-800 rounded-xl font-bold"><UserPlus className="mr-1.5 sm:mr-2 h-4 w-4"/>Takım Ekle</Button>
                  </div>
              </div>
              <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
                  {/* Müsait Oyuncular */}
                  <Card className="lg:col-span-1 bg-white border-2 border-slate-200/90 border-b-[4px] border-b-slate-300/80 rounded-3xl shadow-sm">
                      <CardHeader className="pb-3 border-b border-slate-100">
                        <CardTitle className="text-slate-900 text-lg font-bold flex items-center gap-2">
                             <User className="h-5 w-5 text-sky-500"/> Müsait Oyuncular ({unassignedPlayers.length})
                        </CardTitle>
                      </CardHeader>
                      <CardContent className="p-4">
                         <ScrollArea className="h-[300px] pr-2">
                            <div className="space-y-2">
                                {unassignedPlayers.map(player => (
                                    <div key={player} className="flex flex-wrap sm:flex-nowrap items-center justify-between gap-2 p-2.5 rounded-xl bg-slate-50 border border-slate-200 hover:border-slate-300 group transition-all">
                                            <span className="flex-1 min-w-0 font-semibold text-slate-800 truncate text-sm">{player === user?.displayName ? `${player} (Sen)` : player}</span>
                                            <div className="flex flex-wrap gap-1.5 sm:gap-1 opacity-100 sm:opacity-75 sm:group-hover:opacity-100 transition-opacity shrink-0">
                                                {teams.map((team, index) => (
                                                    <button 
                                                        key={team.id} 
                                                        onClick={() => assignPlayer(player, team.id)} 
                                                        className={cn(
                                                            "h-8 w-8 sm:h-6 sm:w-6 rounded-lg flex items-center justify-center text-xs font-extrabold transition-transform hover:scale-110 border",
                                                            index === 0 ? "bg-rose-100 text-rose-700 border-rose-200 hover:bg-rose-500 hover:text-white" :
                                                            index === 1 ? "bg-sky-100 text-sky-700 border-sky-200 hover:bg-sky-500 hover:text-white" :
                                                            index === 2 ? "bg-emerald-100 text-emerald-700 border-emerald-200 hover:bg-emerald-500 hover:text-white" :
                                                            "bg-amber-100 text-amber-700 border-amber-200 hover:bg-amber-500 hover:text-white"
                                                        )}
                                                        title={`${team.name} takımına ekle`}
                                                    >
                                                        {String.fromCharCode(65 + index)}
                                                    </button>
                                                ))}
                                            </div>
                                    </div>
                                ))}
                                {unassignedPlayers.length === 0 && <p className="text-sm text-slate-400 text-center py-8 italic">Tüm oyuncular atandı.</p>}
                            </div>
                         </ScrollArea>
                         <form onSubmit={handleAddGuestPlayer} className="flex gap-2 pt-4 border-t border-slate-100 mt-2">
                            <Input
                                placeholder="Yeni misafir adı..."
                                value={newGuestName}
                                onChange={(e) => setNewGuestName(e.target.value)}
                                className="bg-slate-50 border-slate-200 text-slate-900 placeholder:text-slate-400 h-10 rounded-xl text-sm focus:border-violet-400"
                            />
                            <Button type="submit" size="icon" className="h-10 w-10 bg-violet-600 hover:bg-violet-500 text-white rounded-xl shrink-0"><UserPlus className="h-4 w-4" /></Button>
                        </form>
                      </CardContent>
                  </Card>
                  
                  {/* Takımlar */}
                  <div className="lg:col-span-2 grid grid-cols-1 sm:grid-cols-2 gap-4 h-fit">
                      {teams.map((team, index) => {
                          const teamColors = [
                              "border-rose-200 border-b-[4px] border-b-rose-300 bg-rose-50/70",
                              "border-sky-200 border-b-[4px] border-b-sky-300 bg-sky-50/70",
                              "border-emerald-200 border-b-[4px] border-b-emerald-300 bg-emerald-50/70",
                              "border-amber-200 border-b-[4px] border-b-amber-300 bg-amber-50/70",
                          ];
                          const headerColors = [
                                "text-rose-600", "text-sky-600", "text-emerald-600", "text-amber-600"
                          ];
                          return (
                              <Card key={team.id} className={cn("border-2 rounded-3xl shadow-sm transition-all", teamColors[index % teamColors.length] || "border-slate-200 bg-white")}>
                                  <CardHeader className="pb-2 flex flex-row items-center justify-between space-y-0">
                                      <div className="flex items-center gap-2 w-full">
                                           <span className={cn("font-black text-xl w-6", headerColors[index % headerColors.length])}>{String.fromCharCode(65 + index)}</span>
                                           <Input 
                                                value={team.name} 
                                                onChange={(e) => updateTeamName(team.id, e.target.value)} 
                                                className="font-bold border-0 bg-transparent focus-visible:ring-0 text-slate-900 text-lg h-auto p-0 w-full" 
                                            />
                                      </div>
                                      <Button size="icon" variant="ghost" className="h-8 w-8 text-slate-500 hover:text-rose-600 hover:bg-rose-100 rounded-xl" onClick={() => removeTeam(team.id)} disabled={teams.length <= 2}><Trash2 className="h-4 w-4"/></Button>
                                  </CardHeader>
                                  <CardContent>
                                      <ScrollArea className="h-48 pr-2">
                                          <div className="space-y-1.5">
                                            {team.players.map(player => (
                                                <div key={player} className="flex items-center justify-between gap-2 p-2.5 rounded-xl bg-white/95 border border-slate-200/80 hover:bg-white group transition-colors shadow-2xs">
                                                    <span className="font-semibold text-slate-800 text-sm truncate min-w-0 flex-1">{player === user?.displayName ? `${player} (Sen)` : player}</span>
                                                    <Button size="icon" variant="ghost" className="h-8 w-8 sm:h-6 sm:w-6 opacity-80 sm:opacity-0 sm:group-hover:opacity-100 text-slate-400 hover:text-rose-600 shrink-0" onClick={() => unassignPlayer(player, team.id)}><Trash2 className="h-3.5 w-3.5 sm:h-3 sm:w-3"/></Button>
                                                </div>
                                            ))}
                                            {team.players.length === 0 && <p className="text-center text-xs text-slate-400 py-8 italic border-2 border-dashed border-slate-300/80 rounded-2xl m-2 bg-white/40">Oyuncu bekliyor...</p>}
                                          </div>
                                      </ScrollArea>
                                  </CardContent>
                              </Card>
                          )
                      })}
                  </div>
              </div>
            </div>
        )
      case 5:
        return (
          <div className="w-full max-w-lg mx-auto">
             <Card className="bg-white border-2 border-slate-200/90 border-b-[5px] border-b-slate-300/80 rounded-3xl overflow-hidden shadow-md">
                <div className="bg-gradient-to-r from-violet-500 to-pink-500 h-2"></div>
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
                         <div className="flex justify-between gap-4"><span className="shrink-0 font-medium">Konu:</span> <span className="text-slate-900 font-bold text-right truncate">{selection.topicName}</span></div>
                     </div>
                     
                     <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 sm:gap-4">
                         {teams.map(team => (
                             <div key={team.id} className="bg-slate-50 p-3.5 rounded-2xl border border-slate-200 text-center min-w-0">
                                 <p className="font-extrabold text-slate-900 mb-1 truncate">{team.name}</p>
                                 <p className="text-xs text-violet-600 font-bold">{team.players.length} Oyuncu</p>
                             </div>
                         ))}
                     </div>
                </CardContent>
                <CardFooter>
                    <Button asChild className="w-full h-12 bg-emerald-500 hover:bg-emerald-600 text-white border-b-[4px] border-b-emerald-700 rounded-2xl text-lg font-extrabold">
                        <Link href={getGameUrl()}>
                            <PartyPopper className="mr-2 h-5 w-5"/> Yarışmayı Başlat
                        </Link>
                    </Button>
                </CardFooter>
             </Card>
          </div>
        );
      default: return null;
    }
  }

  return (
    <div className="min-h-[100dvh] bg-gradient-to-b from-[#eff6ff] via-[#f7faff] to-[#eef2ff] font-sans text-slate-900 p-3 sm:p-6 md:p-8 pb-28 md:pb-10 relative overflow-x-hidden flex flex-col">
        
        {/* Arka Plan */}
        <div className="fixed inset-0 pointer-events-none z-0 overflow-hidden">
            <div className="absolute top-[-15%] left-[-10%] w-[520px] h-[520px] bg-violet-300/20 rounded-full blur-[130px]" />
            <div className="absolute bottom-[-15%] right-[-10%] w-[520px] h-[520px] bg-pink-300/20 rounded-full blur-[130px]" />
        </div>

      <div className="max-w-7xl mx-auto w-full relative z-10 flex-grow flex flex-col">
        <div className="text-center mb-6 sm:mb-8">
          <span className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full bg-violet-100 text-violet-700 border border-violet-200 text-[11px] font-extrabold uppercase tracking-wider mb-2">
            Takım Arenası
          </span>
          <h1 className="text-2xl sm:text-3xl font-black font-headline text-slate-900 tracking-tight uppercase">Takım Yarışması</h1>
          <p className="text-slate-600 text-sm sm:text-base mt-1 font-medium">Takımları kur ve rekabeti başlat.</p>
        </div>

        {/* Stepper */}
        <div className="flex justify-center items-center mb-6 sm:mb-8 px-1 sm:px-4">
          <div className="relative flex items-center justify-between w-full max-w-4xl">
              <div className="absolute top-1/2 left-0 w-full h-1.5 bg-slate-200 -z-10 rounded-full"></div>
              <div 
                  className="absolute top-1/2 left-0 h-1.5 bg-gradient-to-r from-violet-500 to-pink-500 -z-10 rounded-full transition-all duration-500 ease-out"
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
                              ? "bg-white border-violet-500 text-violet-600 scale-110 shadow-md shadow-violet-500/20" 
                              : isCompleted 
                                  ? "bg-pink-500 border-pink-500 text-white scale-100 shadow-sm" 
                                  : "bg-white border-slate-200 text-slate-400 shadow-xs"
                        )}>
                          {isCompleted ? <Check className="w-5 h-5 stroke-[3]" /> : step.icon}
                        </div>
                        <span className={cn("text-[10px] font-bold uppercase tracking-wider hidden sm:block", isActive ? "text-violet-700" : isCompleted ? "text-pink-600" : "text-slate-400")}>{step.name}</span>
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
                    (currentStep === 3 && !selection.topicId) || 
                    (currentStep === 4 && (teams.some(t => t.players.length === 0) || unassignedPlayers.length > 0))
                } className="bg-violet-600 hover:bg-violet-500 text-white border-b-[3px] border-b-violet-800 rounded-xl font-bold shadow-sm px-5 sm:px-8 shrink-0">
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
