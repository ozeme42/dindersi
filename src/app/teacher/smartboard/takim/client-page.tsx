'use client';

import { useState, useEffect, useMemo, useCallback } from "react";
import { Card, CardContent, CardDescription, CardHeader, CardTitle, CardFooter } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { ArrowLeft, ArrowRight, Check, Book, Library, ListTodo, PartyPopper, Loader2, Users, Trophy } from "lucide-react";
import Link from "next/link";
import { cn } from "@/lib/utils";
import { collection, getDocs, query, orderBy } from "firebase/firestore";
import { db } from "@/lib/firebase";
import type { Course, Unit, Topic, SchoolClass } from "@/lib/types";
import { SelectionGrid } from "@/components/selection-grid";
import { TeacherShell } from "@/components/teacher-shell";
import { fetchCurriculumFresh } from "@/lib/curriculum-fetch";
import { SmartboardQuickLaunch } from "@/components/smartboard-quick-launch";
import { saveLastSmartboardLaunch } from "@/lib/smartboard-launch-history";

// Adımlar (Ayarlar ve Takım Oluşturma kaldırıldı)
const steps = [
  { id: 1, name: "Sınıf", icon: <Users className="h-5 w-5" /> },
  { id: 2, name: "Ders", icon: <Book className="h-5 w-5" /> },
  { id: 3, name: "Ünite", icon: <Library className="h-5 w-5" /> },
  { id: 4, name: "Konu", icon: <ListTodo className="h-5 w-5" /> },
  { id: 5, name: "Başlat", icon: <PartyPopper className="h-5 w-5" /> },
];

export function TakimYarismaSetupClientPage({ gameConfig }: { gameConfig: any }) {
type EnrichedCourse = Course & { units?: (Unit & { topics?: Topic[] })[] };

  const [currentStep, setCurrentStep] = useState(1);
  const [isLoading, setIsLoading] = useState(true);
  const [isDataLoading, setIsDataLoading] = useState(false);
  
  // Veri State'leri
  const [allClasses, setAllClasses] = useState<SchoolClass[]>([]);
  const [allCourses, setAllCourses] = useState<EnrichedCourse[]>([]);
  
  const [courses, setCourses] = useState<EnrichedCourse[]>([]);
  const [units, setUnits] = useState<Unit[]>([]);
  const [topics, setTopics] = useState<Topic[]>([]);
  
  const [selection, setSelection] = useState({
    classId: "",
    className: "",
    courseId: "",
    courseName: "",
    unitId: "",
    unitName: "",
    topicId: "",
    topicName: "",
  });

  // İlk Veri Yükleme
  useEffect(() => {
    const fetchInitialData = async () => {
      setIsLoading(true);
      try {
        const [manifestRes, coursesSnapshot, classesSnapshot] = await Promise.all([
          fetchCurriculumFresh('/curriculum/manifest.json').catch(() => null),
          getDocs(query(collection(db, "courses"), orderBy("title"))).catch(() => null),
          getDocs(query(collection(db, "classes"), orderBy("createdAt", "asc"))).catch(() => null)
        ]);

        let mData: any = null;
        if (manifestRes && manifestRes.ok) {
          mData = await manifestRes.json();
        }

        const firestoreClasses = classesSnapshot 
          ? classesSnapshot.docs.map(doc => ({ id: doc.id, ...doc.data() } as SchoolClass))
          : [];

        let classesList: SchoolClass[] = [];
        const gradeNameToClassIdMap = new Map<string, string>();
        if (firestoreClasses.length > 0) {
          classesList = firestoreClasses;
          firestoreClasses.forEach(c => {
            const grade = c.name.replace(/[^0-9]/g, '');
            if (grade) gradeNameToClassIdMap.set(grade, c.id);
            gradeNameToClassIdMap.set(c.id, c.id);
            gradeNameToClassIdMap.set(c.name, c.id);
          });
        } else if (mData?.classGroups) {
          classesList = mData.classGroups.map((cg: any) => ({
            id: cg.name,
            name: `${cg.name}. Sınıf`,
            grade: cg.name,
            branches: ['A', 'B', 'C', 'D'],
            createdAt: new Date().toISOString()
          }));
        }

        let coursesList: EnrichedCourse[] = [];
        if (mData?.classGroups) {
          for (const cg of mData.classGroups) {
            const classId = gradeNameToClassIdMap.get(cg.name) || cg.name;
            for (const c of cg.courses || []) {
              coursesList.push({
                ...c,
                classId: classId,
                units: (c.units || []).map((u: any) => ({
                  ...u,
                  courseId: c.id,
                  topics: (u.topics || []).map((t: any) => ({
                    ...t,
                    unitId: u.id,
                  }))
                }))
              });
            }
          }
        } else if (coursesSnapshot) {
          coursesList = coursesSnapshot.docs.map(doc => ({ id: doc.id, ...doc.data() } as Course));
        }

        setAllCourses(coursesList);
        setAllClasses(classesList);
      } catch (error) {
        console.error("Error fetching initial data: ", error);
      } finally {
        setIsLoading(false);
      }
    };
    fetchInitialData();
  }, []);

  // İleri / Geri Fonksiyonları
  const handleNext = () => {
    if (currentStep < steps.length) {
        setCurrentStep(currentStep + 1);
    }
  };
  
  const handleBack = () => {
    if (currentStep > 1) {
        if (currentStep === 2) setSelection(s => ({...s, classId: '', className: ''}));
        if (currentStep === 3) setSelection(s => ({...s, courseId: '', courseName: ''}));
        if (currentStep === 4) setSelection(s => ({...s, unitId: '', unitName: ''}));
        if (currentStep === 5) setSelection(s => ({...s, topicId: '', topicName: ''})); // Geri gelince konuyu sıfırla
        setCurrentStep(currentStep - 1);
    }
  };

  // Seçim Fonksiyonları
  const handleSelectClass = (classId: string, className: string) => {
    setSelection(prev => ({ ...prev, classId, className, courseId: '', courseName: '', unitId: '', unitName: '', topicId: '' }));
    
    // Sınıfa uygun dersleri filtrele
    const firstClassId = allClasses.length > 0 ? allClasses[0].id : null;
    const isFirstClass = classId === firstClassId;
    const applicableCourses = allCourses.filter(course => course.isSummerSchool !== true && (course.classId === classId || (!course.classId && isFirstClass)));
    setCourses(applicableCourses);
    setUnits([]);
    setTopics([]);
    
    handleNext();
  };

  const handleSelectCourse = async (courseId: string, courseName: string) => {
    setSelection(prev => ({ ...prev, courseId, courseName, unitId: '', unitName: '', topicId: '', topicName: '' }));
    
    const foundCourse = allCourses.find(c => c.id === courseId);
    if (foundCourse?.units && foundCourse.units.length > 0) {
      setUnits(foundCourse.units);
      setTopics([]);
      setIsDataLoading(false);
      handleNext();
      return;
    }

    setIsDataLoading(true);
    try {
      const unitsRef = collection(db, `courses/${courseId}/units`);
      const q = query(unitsRef, orderBy("title"));
      const unitsSnapshot = await getDocs(q);
      setUnits(unitsSnapshot.docs.map(doc => ({ id: doc.id, ...doc.data() } as Unit)));
      setTopics([]);
      handleNext();
    } catch (err) {
      console.error("Failed to load units:", err);
    } finally {
      setIsDataLoading(false);
    }
  };

  const handleSelectUnit = async (unitId: string, unitName: string) => {
    setSelection(prev => ({ ...prev, unitId, unitName, topicId: '', topicName: '' }));
    if (unitId === 'all') {
      setSelection(prev => ({ ...prev, topicId: 'all', topicName: 'Tüm Konular' }));
      setTopics([]);
    } else {
      const foundUnit = units.find(u => u.id === unitId);
      if (foundUnit?.topics && foundUnit.topics.length > 0) {
        setTopics(foundUnit.topics);
        setIsDataLoading(false);
      } else {
        setIsDataLoading(true);
        try {
          const topicsRef = collection(db, `courses/${selection.courseId}/units/${unitId}/topics`);
          const q = query(topicsRef, orderBy("title"));
          const topicsSnapshot = await getDocs(q);
          setTopics(topicsSnapshot.docs.map(doc => ({ id: doc.id, ...doc.data() } as Topic)));
        } catch (err) {
          console.error("Failed to load topics:", err);
        } finally {
          setIsDataLoading(false);
        }
      }
    }
    handleNext();
  };
  
  const handleSelectTopic = (topicId: string, topicName: string) => {
    setSelection(prev => ({...prev, topicId, topicName}));
    handleNext();
  };

  // Oyun URL'ini Oluştur (Takım bilgisi yok, sadece konu ve sınıf)
  const getGameUrl = () => {
    const params = new URLSearchParams({
      classId: selection.classId,
      className: selection.className,
      courseId: selection.courseId,
      courseName: selection.courseName,
      unitId: selection.unitId,
      unitName: selection.unitName,
      topicId: selection.topicId,
      topicName: selection.topicName,
      questionCount: String(gameConfig?.questionCount?.default ?? 40),
      questionTimer: String(gameConfig?.questionTimer?.default ?? 30),
      finishScore: String(gameConfig?.finishScore?.default ?? 150),
      teams: JSON.stringify([]), 
    });
    return `/teacher/smartboard/takim/oyun?${params.toString()}`;
  }
  
  // İçerik Render
  const renderContent = () => {
    if (isLoading && currentStep > 0) return <div className="flex h-64 items-center justify-center"><Loader2 className="h-12 w-12 animate-spin text-indigo-600"/></div>
    
    const loadingProp = isDataLoading;

    switch(currentStep) {
        case 1:
            return <SelectionGrid items={allClasses} selectedId={selection.classId} onSelect={handleSelectClass} titleKey="name" isLoading={isLoading} />;
        case 2:
            return <SelectionGrid items={courses} selectedId={selection.courseId} onSelect={handleSelectCourse} titleKey="title" isLoading={loadingProp}/>;
        case 3:
            return <SelectionGrid items={units} selectedId={selection.unitId} onSelect={handleSelectUnit} specialOptions={[{ id: 'all', name: 'Tüm Üniteler' }]} disabled={!selection.courseId} titleKey="title" isLoading={loadingProp} />
        case 4:
            return <SelectionGrid items={topics} selectedId={selection.topicId} onSelect={handleSelectTopic} specialOptions={[{ id: 'all', name: 'Tüm Konular' }]} disabled={!selection.unitId || selection.unitId === 'all'} titleKey="title" isLoading={loadingProp} />
        case 5:
            return (
              <div className="w-full max-w-lg mx-auto">
                 <Card className="bg-white border-slate-200 overflow-hidden shadow-sm">
                    <div className="bg-gradient-to-r from-indigo-500 to-purple-600 h-1.5"></div>
                    <CardHeader className="text-center pb-2">
                        <Trophy className="h-12 w-12 text-amber-500 mx-auto mb-2"/>
                        <CardTitle className="text-2xl text-slate-900">Yarışma Hazır</CardTitle>
                        <CardDescription className="text-slate-500">Takımları ve oyuncuları oyun ekranında belirleyeceksiniz.</CardDescription>
                    </CardHeader>
                     <CardContent className="space-y-6 pt-4">
                         <div className="space-y-2 text-sm text-slate-600">
                             <div className="flex justify-between border-b border-slate-100 pb-2"><span>Sınıf:</span> <span className="text-slate-900 font-semibold">{selection.className}</span></div>
                             <div className="flex justify-between border-b border-slate-100 pb-2"><span>Ders:</span> <span className="text-slate-900 font-semibold">{selection.courseName}</span></div>
                             <div className="flex justify-between border-b border-slate-100 pb-2"><span>Ünite:</span> <span className="text-slate-900 font-semibold">{selection.unitName}</span></div>
                             <div className="flex justify-between"><span>Konu:</span> <span className="text-slate-900 font-semibold">{selection.topicName}</span></div>
                         </div>
                    </CardContent>
                    <CardFooter>
                        <Button asChild className="w-full h-12 bg-purple-600 hover:bg-purple-500 text-white text-lg font-bold">
                            <Link
                                href={getGameUrl()}
                                onClick={() =>
                                    saveLastSmartboardLaunch('takim', {
                                        href: getGameUrl(),
                                        selection: {
                                            className: selection.className,
                                            courseName: selection.courseName,
                                            unitName: selection.unitName,
                                            topicName: selection.topicName,
                                        },
                                    })
                                }
                            >
                                <PartyPopper className="mr-2 h-5 w-5"/> Yarışmayı Başlat
                            </Link>
                        </Button>
                    </CardFooter>
                 </Card>
              </div>
            );
        default:
            return null;
    }
  }

  return (
    <TeacherShell
        title="Takım Yarışması Kurulumu"
        subtitle="Konuyu seç ve yarışmaya başla."
        icon={<Trophy className="h-6 w-6 text-purple-600" />}
        backHref="/teacher/smartboard"
        backLabel="Akıllı Tahta"
        maxWidthClass="max-w-5xl"
    >
      <div className="flex flex-col space-y-6">
        <SmartboardQuickLaunch gameKey="takim" variant="light" />
        {/* Adım Göstergesi (Stepper) */}
        <div className="flex justify-center items-center py-2 px-4">
          <div className="relative flex items-center justify-between w-full max-w-4xl">
              <div className="absolute top-1/2 left-0 w-full h-1 bg-slate-200 -z-10 rounded-full"></div>
              <div 
                  className="absolute top-1/2 left-0 h-1 bg-gradient-to-r from-indigo-500 to-purple-500 -z-10 rounded-full transition-all duration-500 ease-out"
                  style={{ width: `${((currentStep - 1) / (steps.length - 1)) * 100}%` }}
              ></div>

              {steps.map((step) => {
                  const isActive = currentStep === step.id;
                  const isCompleted = currentStep > step.id;
                  return (
                    <div key={step.id} className="flex flex-col items-center gap-2 group cursor-default">
                        <div className={cn(
                          "w-10 h-10 rounded-full flex items-center justify-center border-4 transition-all duration-300 z-10 shadow-sm",
                          isActive 
                              ? "bg-white border-purple-600 text-purple-600 scale-110" 
                              : isCompleted 
                                  ? "bg-indigo-600 border-indigo-600 text-white scale-100" 
                                  : "bg-white border-slate-200 text-slate-400"
                        )}>
                          {isCompleted ? <Check className="w-5 h-5 stroke-[3]" /> : step.icon}
                        </div>
                        <span className={cn("text-[10px] font-bold uppercase tracking-wider hidden sm:block", isActive ? "text-purple-700" : isCompleted ? "text-emerald-600" : "text-slate-400")}>{step.name}</span>
                    </div>
                  )
              })}
          </div>
        </div>

        {/* Ana Kart */}
        <Card className="bg-white/95 border-slate-200 shadow-sm flex-grow flex flex-col overflow-hidden">
          <CardHeader className="border-b border-slate-100 bg-slate-50/70 pb-4">
            <CardTitle className="text-xl text-slate-900">{steps.find(s => s.id === currentStep)?.name}</CardTitle>
          </CardHeader>
          <CardContent className="flex-grow flex justify-center items-start p-6 overflow-y-auto min-h-[380px]">
              {renderContent()}
          </CardContent>
          <CardFooter className="flex justify-between p-5 border-t border-slate-100 bg-slate-50/70">
            {currentStep === 1 ? (
                <Button asChild variant="outline" className="border-slate-200 text-slate-700 hover:bg-white">
                    <Link href="/teacher/smartboard"><ArrowLeft className="mr-2 h-4 w-4" /> Menüye Dön</Link>
                </Button>
            ) : (
                <Button variant="outline" onClick={handleBack} className="border-slate-200 text-slate-700 hover:bg-white"><ArrowLeft className="mr-2 h-4 w-4" /> Geri</Button>
            )}

            {/* İleri Butonu (Sadece Son Adımdan Önce) */}
            {currentStep < steps.length && (
                <Button onClick={handleNext} disabled={
                    (currentStep === 1 && !selection.classId) || 
                    (currentStep === 2 && !selection.courseId) ||
                    (currentStep === 3 && !selection.unitId) ||
                    (currentStep === 4 && !selection.topicId)
                } className="bg-purple-600 hover:bg-purple-500 text-white shadow-sm px-8">
                    İleri <ArrowRight className="ml-2 h-4 w-4" />
                </Button> 
            )}
          </CardFooter>
        </Card>
      </div>
    </TeacherShell>
  );
}