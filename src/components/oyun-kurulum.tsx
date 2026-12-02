'use client';

import React, { useState, useEffect, useCallback, useMemo } from "react";
import { 
    ArrowLeft, ArrowRight, Check, Book, Library, ListTodo, 
    Sparkles, Loader2, Gamepad2, Search, XCircle
} from "lucide-react";
import { cn } from "@/lib/utils";
import Link from "next/link";
import { useRouter, useSearchParams } from "next/navigation";
import { useAuth } from "@/context/auth-context";
import { getCurriculumForSelection } from '@/components/actions/get-curriculum-for-selection';
import type { Course, Unit, Topic } from "@/lib/types";
import { StudentOyunKurulum } from "@/components/student-oyun-kurulum";
import { getCourseDisplayInfo, sortCoursesByPriority } from "@/lib/course-order";
import { getTeacherActivitiesUrl } from "@/lib/game-navigation";

// Firebase Bağlantıları
import { db } from '@/lib/firebase';
import { doc, getDoc } from 'firebase/firestore';

// --- TİP TANIMLARI ---
type EnrichedCourse = Course & {
    units: (Omit<Unit, 'topics'> & {
        topics: (Topic & { hasOzetContent?: boolean; hasYazilacaklarContent?: boolean; })[]
    })[]
};

type ClassGroup = { 
    name: string; 
    courses: EnrichedCourse[] 
};

const ICONS = [Book, Sparkles, Book, Gamepad2];
const getGradient = (index: number) => {
    const gradients = [
        "from-blue-600 to-cyan-500",
        "from-violet-600 to-purple-500",
        "from-emerald-600 to-teal-500",
        "from-rose-600 to-pink-500",
        "from-amber-600 to-orange-500"
    ];
    return gradients[index % gradients.length];
};

// --- UI COMPONENTS ---
const GlassPanel = ({ children, className, isLight }: { children: React.ReactNode, className?: string, isLight?: boolean }) => (
    <div className={cn(
        isLight
            ? "bg-white border-2 border-slate-200/90 border-b-[5px] border-b-slate-300/80 rounded-3xl shadow-sm overflow-hidden relative transition-all duration-300"
            : "backdrop-blur-xl bg-[#0f172a]/80 border border-white/10 rounded-2xl md:rounded-[2.5rem] shadow-2xl overflow-hidden relative transition-all duration-300",
        className
    )}>
        {!isLight && <div className="absolute top-0 left-0 w-full h-[1px] bg-gradient-to-r from-cyan-500 via-blue-500 to-purple-500 opacity-50"></div>}
        {children}
    </div>
);

const SearchInput = ({ value, onChange, isLight }: { value: string, onChange: (val: string) => void, isLight?: boolean }) => (
    <div className="relative w-full max-w-md mx-auto mb-6 group">
        {!isLight && <div className="absolute inset-0 bg-gradient-to-r from-cyan-500 to-blue-500 rounded-xl blur opacity-20 group-hover:opacity-40 transition-opacity duration-300"></div>}
        <div className={cn(
            "relative rounded-2xl flex items-center px-4 py-3",
            isLight ? "bg-slate-50 border-2 border-slate-200 focus-within:border-sky-400" : "bg-[#0f172a] border border-white/10 shadow-xl"
        )}>
            <Search className={cn("h-5 w-5 mr-3", isLight ? "text-slate-400" : "text-slate-400")} />
            <input 
                type="text" 
                value={value}
                onChange={(e) => onChange(e.target.value)}
                placeholder="Listede ara..." 
                className={cn(
                    "bg-transparent border-none outline-none w-full text-sm md:text-base font-medium",
                    isLight ? "text-slate-900 placeholder-slate-400" : "text-white placeholder-slate-500"
                )}
            />
            {value && (
                <button onClick={() => onChange('')} className={cn("ml-2 p-1 rounded-full transition-colors", isLight ? "hover:bg-slate-200" : "hover:bg-white/10")}>
                    <XCircle className={cn("h-5 w-5", isLight ? "text-slate-400 hover:text-slate-700" : "text-slate-400 hover:text-white")} />
                </button>
            )}
        </div>
    </div>
);

const SelectionCard = ({ 
    title, subtitle, icon: Icon, onClick, delay = 0, color = "from-slate-700 to-slate-800", hasContent = true, isLight = false,
}: { title: string, subtitle?: string, icon: any, onClick: () => void, delay?: number, color?: string, isActive?: boolean, hasContent?: boolean, isLight?: boolean }) => (
    <button 
        onClick={onClick}
        disabled={!hasContent}
        className={cn(
            "group relative w-full overflow-hidden rounded-2xl transition-all duration-200 text-left h-full flex flex-col",
            isLight
                ? (hasContent ? "border-2 border-slate-200/90 border-b-[4px] border-b-slate-300/80 bg-white hover:border-sky-300 hover:-translate-y-0.5 active:translate-y-[1px] shadow-sm" : "border-2 border-slate-200/60 bg-slate-100 opacity-50 cursor-not-allowed")
                : cn("p-[1px]", hasContent ? "hover:scale-[1.02] hover:-translate-y-1 hover:shadow-2xl hover:shadow-cyan-500/10" : "opacity-40 cursor-not-allowed"),
            "animate-in slide-in-from-bottom-4 fade-in fill-mode-forwards"
        )}
        style={{ animationDelay: `${delay}ms` }}
    >
        {!isLight && <div className={cn("absolute inset-0 opacity-40 group-hover:opacity-100 transition-opacity bg-gradient-to-br", color)}></div>}
        <div className={cn(
            "relative h-full w-full flex items-center gap-3.5 md:gap-5 transition-colors",
            isLight ? "p-3.5 md:p-4" : "bg-[#1e293b] rounded-[15px] p-4 md:p-5 border border-white/5 group-hover:bg-[#1e293b]/95"
        )}>
            <div className={cn("h-11 w-11 md:h-13 md:w-13 rounded-xl flex items-center justify-center shadow-md shrink-0 bg-gradient-to-br text-white transition-transform group-hover:scale-105 duration-300", color)}>
                <Icon className="h-5 w-5 md:h-6 md:w-6" />
            </div>
            <div className="flex-grow min-w-0 flex flex-col justify-center">
                {subtitle && (
                    <div className={cn("inline-flex self-start items-center px-2 py-0.5 rounded-full border mb-1", isLight ? "bg-slate-100 border-slate-200" : "bg-white/5 border-white/10")}>
                        <span className={cn("text-[10px] font-bold uppercase tracking-wider truncate max-w-[150px]", isLight ? "text-slate-600" : "text-slate-400")}>{subtitle}</span>
                    </div>
                )}
                <h3 className={cn("font-extrabold text-sm md:text-base leading-snug line-clamp-2", isLight ? "text-slate-900 group-hover:text-sky-700" : "text-slate-100 group-hover:text-white")}>{title}</h3>
                 {!hasContent && <span className="text-[10px] text-rose-500 font-semibold mt-1">İçerik Yok</span>}
            </div>
            <div className={cn("h-8 w-8 rounded-xl flex items-center justify-center transition-all shrink-0 ml-auto", isLight ? "bg-slate-100 text-slate-400 group-hover:bg-sky-500 group-hover:text-white" : "bg-white/5 group-hover:bg-cyan-500 group-hover:text-white opacity-50 group-hover:opacity-100")}>
                <ArrowRight className="h-4 w-4" />
            </div>
        </div>
    </button>
);

// --- MAIN PAGE COMPONENT ---
type OyunKurulumProps = {
    pageTitle?: string; gameName?: string; gamePath?: string; pageIcon?: React.ElementType; gameIcon?: React.ElementType;
    targetPath?: string; dataType: 'games' | 'yazilacaklar' | 'ozetler' | 'questions'; isStatic?: boolean;
    studentClassId?: string | null; variant?: 'default' | 'student-light';
}

export function OyunKurulum(props: OyunKurulumProps) {
    const { user, loading } = useAuth();
    const router = useRouter();
    const searchParams = useSearchParams();
    const resolvedVariant = props.variant ?? (props.dataType === 'games' ? 'student-light' : 'default');
    const isTeacher = user?.role === 'teacher' || user?.role === 'superadmin';

    useEffect(() => {
        if (!loading && props.dataType === 'games' && isTeacher) {
            router.replace(getTeacherActivitiesUrl(searchParams));
        }
    }, [loading, props.dataType, isTeacher, router, searchParams]);

    if (loading || (props.dataType === 'games' && isTeacher)) {
        return (
            <div className={cn("flex min-h-[100dvh] w-full items-center justify-center", resolvedVariant === 'student-light' ? "bg-gradient-to-b from-[#eff6ff] via-[#f7faff] to-[#eef2ff]" : "bg-[#0f172a]")}>
                <Loader2 className={cn("h-10 w-10 animate-spin", resolvedVariant === 'student-light' ? "text-sky-500" : "text-cyan-400")} />
            </div>
        );
    }

    // Oyunlar için hiçbir rolde (ziyaretçi dahil) 1-2-3 adımlı eski kurulum ekranı kullanılmaz;
    // Öğretmenler yukarıda Din Dersi Atölyesi'ne yönlendirilir, öğrenci ve ziyaretçiler tek ekranlı görünüme geçer.
    if (props.dataType === 'games') {
        return (
            <StudentOyunKurulum
                pageTitle={props.pageTitle}
                gameName={props.gameName}
                gamePath={props.gamePath}
                pageIcon={props.pageIcon}
                gameIcon={props.gameIcon}
                isStatic={props.isStatic}
                studentClassId={props.studentClassId}
            />
        );
    }

    return <GeneralOyunKurulum {...props} />;
}

function GeneralOyunKurulum({ 
    pageTitle: initialPageTitle, gameName, gamePath, pageIcon: PageIconProp, gameIcon,
    targetPath, dataType, isStatic = false, studentClassId, variant
}: OyunKurulumProps) {
    const resolvedVariant = variant ?? (dataType === 'games' ? 'student-light' : 'default');
    const isLight = resolvedVariant === 'student-light';
    const { user } = useAuth();
    const router = useRouter();
    const searchParams = useSearchParams();
    const [currentStep, setCurrentStep] = useState(1);
    const [isLoading, setIsLoading] = useState(true);
    const [isRedirecting, setIsRedirecting] = useState(false); 
    const [selectedClassFilter, setSelectedClassFilter] = useState<string>('all');


    // Firestore'dan gelecek sınıf bilgisi state'i
    const [dbUserClass, setDbUserClass] = useState<string | null>(null);
    const [isClassFetching, setIsClassFetching] = useState(true);
    
    const PageIcon = PageIconProp || gameIcon || Gamepad2;
  
    const [classGroups, setClassGroups] = useState<ClassGroup[]>([]);
    const [courses, setCourses] = useState<EnrichedCourse[]>([]);
    const [units, setUnits] = useState<Unit[]>([]);
    const [topics, setTopics] = useState<Topic[]>([]);
    const [searchQuery, setSearchQuery] = useState("");
  
    const pageTitle = initialPageTitle || gameName || searchParams.get('gameName') || "Etkinlik Kurulumu";
    const finalGamePath = (gamePath || searchParams.get('gamePath') || "").replace(/^\/+/, "");
  
    const [selection, setSelection] = useState({
      classId: "", className: "", courseId: "", courseName: "", courseColor: "from-slate-700 to-slate-800", unitId: "", unitName: "", topicName: ""
    });

    // 1. ÖĞRENCİNİN SINIF BİLGİSİNİ FİRESTORE'DAN OTOMATİK ÇEK
    useEffect(() => {
        const fetchStudentClass = async () => {
            if (!user || !user.uid) {
                setIsClassFetching(false);
                return;
            }
            try {
                const userDocRef = doc(db, 'users', user.uid);
                const docSnap = await getDoc(userDocRef);
                
                if (docSnap.exists()) {
                    const data = docSnap.data();
                    const className = data.class?.split(' - ')[0];
                    setDbUserClass(className || null);
                }
            } catch (error) {
                console.error("Sınıf bilgisi çekilirken hata:", error);
            } finally {
                setIsClassFetching(false);
            }
        };

        fetchStudentClass();
    }, [user]);

    // 2. GÖREV MODUNDAYSA DİREKT YÖNLENDİR
    useEffect(() => {
        const topicIdParam = searchParams.get('topicId');
        const modeParam = searchParams.get('mode');
        if (dataType === 'games' && topicIdParam && modeParam === 'mission') {
            setIsRedirecting(true);
            const params = new URLSearchParams(searchParams.toString());
            if(!params.get('gameName')) params.set('gameName', pageTitle);
            params.set('isStatic', String(isStatic));
            router.replace(`/oyunlar/${finalGamePath}/oyun?${params.toString()}`);
        }
    }, [searchParams, finalGamePath, dataType, pageTitle, isStatic, router]);
    
    const stepsToDisplay = useMemo(() => [
        { id: 1, name: "Ders", icon: Book }, { id: 2, name: "Ünite", icon: Library }, { id: 3, name: "Konu", icon: ListTodo }
    ], []);
  
    // GERİ DÖNÜŞ URL'Sİ (Ana sayfadan gelenler doğrudan ana sayfaya döner)
    const getBackUrl = () => {
      if (user?.role === 'student' && targetPath?.startsWith('student')) {
          return '/student';
      }
      if (dataType === 'games') {
          return '/oyunlar';
      }
      return '/'; 
    };
    
    const handleBack = () => {
      if (currentStep > 1) { 
          setCurrentStep(currentStep - 1); 
          setSearchQuery(""); 
      } 
      else if (dataType === 'games' && typeof window !== 'undefined' && document.referrer.includes(window.location.origin) && window.history.length > 1) {
          router.back();
      }
      else { 
          router.push(getBackUrl()); 
      }
    };
  
    // 3. MÜFREDATI ÇEK VE SINIFI FİLTRELE
    const fetchCurriculumData = useCallback(async () => {
      if (isRedirecting || isClassFetching) return;
      
      setIsLoading(true);
      try {
          const userId = isStatic ? undefined : user?.uid;
          const { classGroups: fetchedClassGroups, error } = await getCurriculumForSelection(dataType, isStatic, userId);
          
          if (error) { setClassGroups([]); return; }
          
          const classGroupsWithData = (fetchedClassGroups || []).map((group, groupIndex) => ({
              ...group,
              courses: group.courses.map((course: any, courseIndex: number) => ({
                  ...course, icon: ICONS[(groupIndex + courseIndex) % ICONS.length], color: getGradient(groupIndex + courseIndex),
                  className: group.name, classId: course.classId || (group as any).id || ""
              }))
          }));
          
          setClassGroups(classGroupsWithData);
          
          let allCourses = classGroupsWithData.flatMap(group => group.courses);

          const activeClassFilter = studentClassId || dbUserClass;

          if (activeClassFilter) {
              allCourses = allCourses.filter(course => {
                  const courseClassIdStr = String(course.classId).toLowerCase();
                  const courseClassNameStr = String(course.className).toLowerCase();
                  const filterStr = String(activeClassFilter).toLowerCase();
                  
                  return courseClassIdStr === filterStr || courseClassNameStr.includes(filterStr);
              });
          }

          setCourses(sortCoursesByPriority(allCourses));
      } catch (error) { console.error(error); } 
      finally { setIsLoading(false); }
    }, [user?.uid, dataType, isStatic, isRedirecting, isClassFetching, dbUserClass, studentClassId]);
  
    useEffect(() => { if (!isRedirecting && !isClassFetching) fetchCurriculumData(); }, [fetchCurriculumData, isRedirecting, isClassFetching]);
  
    const handleSelectCourse = (course: any) => {
      setSelection({ 
          ...selection, classId: course.classId || "", className: course.className || "", courseId: course.id, 
          courseName: course.title, courseColor: course.color || "from-slate-700 to-slate-800", unitId: '', unitName: '',
      });
      setIsLoading(true); setSearchQuery("");
      setTimeout(() => {
          let unitsWithContent = course.units;
          if (dataType !== 'games') {
               unitsWithContent = (course.units || []).filter((unit: any) => {
                  if (dataType === 'ozetler') return (unit as any).hasUnitOzet || (unit.topics || []).some((t: any) => t?.hasOzetContent);
                  if (dataType === 'yazilacaklar') return (unit.topics || []).some((t: any) => t?.hasYazilacaklarContent);
                  return false;
               });
          }
          setUnits(((unitsWithContent || []) as any).sort((a: any, b: any) => (a.title || '').localeCompare(b.title || '', 'tr', { numeric: true })));
          setIsLoading(false); setCurrentStep(2);
      }, 300);
    };
  
    const handleSelectUnit = (unit: Unit) => {
      setSelection({ ...selection, unitId: unit.id, unitName: unit.title, topicName: '' });
      if ((dataType === 'games' || dataType === 'questions') && unit.id === 'all') {
          const params = new URLSearchParams({ gameName: pageTitle, gamePath: finalGamePath, classId: selection.classId, className: selection.className, courseId: selection.courseId, courseName: selection.courseName, unitId: 'all', unitName: 'Tüm Üniteler', topicId: 'all', topicName: 'Tüm Konular', isStatic: String(isStatic), from: 'home' });
          router.push(`/oyunlar/${finalGamePath}/oyun?${params.toString()}`);
          return;
      }
      if (dataType === 'ozetler' && (unit as any).hasUnitOzet && (!unit.topics || unit.topics.every(t => !(t as any).hasOzetContent))) {
          router.push(`${isStatic ? '' : '/student'}/ozetler/${selection.courseId}/${unit.id}`);
          return;
      }
      setIsLoading(true); setSearchQuery("");
      setTimeout(() => {
          const selectedUnit = courses.find(c => c.id === selection.courseId)?.units?.find(u => u.id === unit.id);
          let topicsWithContent: Topic[] = [];
          if (selectedUnit?.topics) {
              if (dataType === 'games' || dataType === 'questions') topicsWithContent = selectedUnit.topics;
              else if (dataType === 'ozetler') topicsWithContent = selectedUnit.topics.filter(t => (t as any).hasOzetContent);
              else if (dataType === 'yazilacaklar') topicsWithContent = selectedUnit.topics.filter(t => (t as any).hasYazilacaklarContent);
          }
          setTopics(topicsWithContent.sort((a,b) => (a.title || '').localeCompare(b.title || '', 'tr', { numeric: true })));
          setIsLoading(false); setCurrentStep(3);
      }, 300);
    };
    
    const handleSelectTopic = (topicId: string, topicName: string) => {
        setSelection({...selection, topicName});
        const pathPrefix = isStatic ? '' : (targetPath || 'oyunlar').startsWith('student/') ? '/student' : '';
        let finalUrl = '';
        if (dataType === 'yazilacaklar') finalUrl = `${pathPrefix}/yazilacaklar/${selection.courseId}/${selection.unitId}/${topicId}`;
        else if (dataType === 'ozetler') finalUrl = `${pathPrefix}/ozetler/${selection.courseId}/${selection.unitId}/${topicId}`;
        else {
            const params = new URLSearchParams({ gameName: pageTitle, gamePath: finalGamePath, classId: selection.classId, className: selection.className, courseId: selection.courseId, courseName: selection.courseName, unitId: selection.unitId, unitName: selection.unitName, topicId: topicId, topicName: topicName, isStatic: String(isStatic), from: 'home' });
            finalUrl = `/oyunlar/${finalGamePath}/oyun?${params.toString()}`;
        }
        router.push(finalUrl);
    };
  
    const filterItems = (items: any[]) => {
        if (!searchQuery) return items;
        const q = searchQuery.toLocaleLowerCase('tr');
        return items.filter(item => {
            const rawTitle = (item.title || item.name || '');
            const displayFull = getCourseDisplayInfo(rawTitle).full;
            return (
                rawTitle.toLocaleLowerCase('tr').includes(q) ||
                displayFull.toLocaleLowerCase('tr').includes(q) ||
                (item.className && String(item.className).toLocaleLowerCase('tr').includes(q))
            );
        });
    };
  
    const renderStepContent = () => {
        if (isLoading || isClassFetching) return <div className="flex flex-col items-center justify-center h-48 md:h-96 gap-4 animate-pulse"><Loader2 className={cn("h-10 w-10 md:h-16 md:w-16 animate-spin", isLight ? "text-sky-500" : "text-cyan-400")} /><p className={cn("text-sm md:text-xl font-bold", isLight ? "text-slate-500" : "text-cyan-200")}>İçerikler Yükleniyor...</p></div>;
        
        const gridClasses = "grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-3 md:gap-4 pb-6";
        
        switch(currentStep) {
            case 1: {
                const availableClasses = Array.from(
                    new Set(courses.map((c: any) => String(c.className || '').trim()).filter(Boolean))
                ).sort((a, b) => a.localeCompare(b, 'tr', { numeric: true }));

                const classFilteredCourses =
                    selectedClassFilter === 'all'
                        ? courses
                        : courses.filter((c: any) => String(c.className || '').trim() === selectedClassFilter);

                const finalFilteredCourses = sortCoursesByPriority(filterItems(classFilteredCourses));

                return (
                    <>
                        <SearchInput value={searchQuery} onChange={setSearchQuery} isLight={isLight} />

                        {availableClasses.length > 1 && (
                            <div className="flex items-center gap-2 overflow-x-auto no-scrollbar pb-4 mb-2 justify-start sm:justify-center">
                                <button
                                    type="button"
                                    onClick={() => setSelectedClassFilter('all')}
                                    className={cn(
                                        "flex-shrink-0 px-3.5 py-1.5 rounded-xl font-extrabold text-xs transition-all border-2 border-b-[3px]",
                                        selectedClassFilter === 'all'
                                            ? "bg-sky-500 border-sky-600 border-b-blue-800 text-white shadow-sm"
                                            : (isLight ? "bg-white border-slate-200 border-b-slate-300 text-slate-600 hover:bg-slate-50" : "bg-white/5 border-white/10 text-slate-300 hover:bg-white/10")
                                    )}
                                >
                                    Tümü
                                </button>
                                {availableClasses.map((cls) => {
                                    const label = /^\d+$/.test(cls) ? `${cls}. Sınıf` : cls;
                                    const active = selectedClassFilter === cls;
                                    return (
                                        <button
                                            key={cls}
                                            type="button"
                                            onClick={() => setSelectedClassFilter(cls)}
                                            className={cn(
                                                "flex-shrink-0 px-3.5 py-1.5 rounded-xl font-extrabold text-xs transition-all border-2 border-b-[3px]",
                                                active
                                                    ? "bg-sky-500 border-sky-600 border-b-blue-800 text-white shadow-sm"
                                                    : (isLight ? "bg-white border-slate-200 border-b-slate-300 text-slate-600 hover:bg-slate-50" : "bg-white/5 border-white/10 text-slate-300 hover:bg-white/10")
                                            )}
                                        >
                                            {label}
                                        </button>
                                    );
                                })}
                            </div>
                        )}

                        <div className={gridClasses}>
                            {finalFilteredCourses.length > 0 ? finalFilteredCourses.map((course, idx) => {
                                const displayInfo = getCourseDisplayInfo(course.title);
                                const rawClass = String((course as any).className || '').trim();
                                const classBadge = rawClass && /^\d+$/.test(rawClass) ? `${rawClass}. Sınıf` : rawClass;
                                return (
                                    <SelectionCard
                                        key={course.id}
                                        isLight={isLight}
                                        title={displayInfo.full || course.title}
                                        subtitle={classBadge}
                                        icon={(course as any).icon || Book}
                                        color={(course as any).color || getGradient(idx)}
                                        onClick={() => handleSelectCourse(course as EnrichedCourse)}
                                        delay={idx * 40}
                                    />
                                );
                            }) : (
                                <div className={cn("col-span-full flex flex-col items-center justify-center py-10 space-y-2", isLight ? "text-slate-500" : "text-slate-400")}>
                                  <Book className="h-12 w-12 opacity-50 mb-2" />
                                  <p className={cn("text-lg font-bold", isLight ? "text-slate-900" : "text-white")}>Ders Bulunamadı</p>
                                  <p className="text-sm">Kayıtlı olduğunuz {dbUserClass || "sınıfa"} ait ders görünmüyor.</p>
                                </div>
                            )}
                        </div>
                    </>
                );
            }
            case 2:
              const filteredUnits = filterItems(units);
              return (
                  <>
                      <SearchInput value={searchQuery} onChange={setSearchQuery} isLight={isLight} />
                      <div className={gridClasses}>
                          {dataType === 'games' && !searchQuery && <SelectionCard key="all-units" isLight={isLight} title="Tüm Üniteler (Karma)" subtitle="Genel Tekrar" icon={Sparkles} color="from-yellow-600 to-amber-500" onClick={() => handleSelectUnit({ id: 'all', title: 'Tüm Üniteler' } as Unit)} delay={0} />}
                          {filteredUnits.length > 0 ? filteredUnits.map((unit, idx) => (
                              <SelectionCard key={unit.id} isLight={isLight} title={unit.title} subtitle={selection.courseName} icon={Library} color={selection.courseColor} onClick={() => handleSelectUnit(unit as Unit)} delay={(idx + 1) * 50} hasContent={dataType === 'games' || (unit as any).hasUnitOzet || (unit.topics && unit.topics.some((t: any) => t.hasOzetContent || t.hasYazilacaklarContent))} />
                          )) : <p className="col-span-full text-center text-slate-500 py-10">Aradığınız kriterde ünite bulunamadı.</p>}
                      </div>
                  </>
              );
            case 3:
              const filteredTopics = filterItems(topics);
              return (
                  <>
                      <SearchInput value={searchQuery} onChange={setSearchQuery} isLight={isLight} />
                      <div className={gridClasses}>
                          {dataType === 'games' && !searchQuery && <SelectionCard key="all-topics" isLight={isLight} title="Tüm Konular (Karma)" subtitle="Ünite Tekrarı" icon={Sparkles} color="from-yellow-600 to-amber-500" onClick={() => handleSelectTopic('all', 'Tüm Konular')} delay={0} />}
                          {filteredTopics.length > 0 ? filteredTopics.map((topic, idx) => (
                              <SelectionCard key={topic.id} isLight={isLight} title={topic.title} subtitle={selection.unitName} icon={ListTodo} color={selection.courseColor} onClick={() => handleSelectTopic(topic.id, topic.title)} delay={(idx + 1) * 50} hasContent={true} />
                          )) : <p className="col-span-full text-center text-slate-500 py-10">Bu ünite için görüntülenecek içerik bulunamadı.</p>}
                      </div>
                  </>
              );
            default: return null;
        }
    }

    if (isRedirecting) return <div className={cn("flex min-h-[100dvh] items-center justify-center", isLight ? "bg-[#f2f7ff] text-slate-900" : "bg-[#0f172a] text-white")}><Loader2 className={cn("h-12 w-12 animate-spin", isLight ? "text-sky-500" : "text-cyan-500")} /></div>;
  
    return (
      <div className={cn(
          "min-h-[100dvh] p-3 sm:p-4 md:p-8 pb-28 md:pb-12 font-sans overflow-x-hidden",
          isLight
            ? "bg-gradient-to-b from-[#eff6ff] via-[#f7faff] to-[#eef2ff] text-slate-900"
            : "bg-[#0f172a] bg-[radial-gradient(ellipse_at_top,_var(--tw-gradient-stops))] from-slate-800 via-[#0f172a] to-black text-white"
      )}>
          <div className="max-w-6xl mx-auto flex items-center justify-between gap-2 mb-5 md:mb-8 pt-1">
              <button onClick={handleBack} className={cn(
                  "p-2.5 md:p-3 rounded-xl md:rounded-2xl border-2 transition-all group shrink-0",
                  isLight
                    ? "bg-white border-slate-200 border-b-[3px] border-b-slate-300 text-slate-600 hover:text-slate-900 hover:bg-slate-50"
                    : "bg-white/5 hover:bg-white/10 border-white/10"
              )}>
                  <ArrowLeft className={cn("h-5 w-5 md:h-6 md:w-6 transition-colors", isLight ? "" : "text-slate-400 group-hover:text-white")} />
              </button>
              <div className="text-center mx-1 sm:mx-2 overflow-hidden flex-1 min-w-0">
                  <h1 className={cn(
                      "text-lg sm:text-xl md:text-3xl font-headline font-black tracking-tight truncate",
                      isLight ? "text-slate-900" : "uppercase text-transparent bg-clip-text bg-gradient-to-r from-cyan-200 to-blue-400"
                  )}>{pageTitle}</h1>
              </div>
              <div className="w-10 md:w-12 shrink-0"></div>
          </div>
  
          <div className="max-w-3xl mx-auto mb-6 md:mb-8 px-1">
              <div className="relative flex justify-between items-center">
                  <div className={cn("absolute top-1/2 left-0 w-full h-1.5 -z-10 rounded-full", isLight ? "bg-slate-200" : "bg-slate-800")}></div>
                  <div className="absolute top-1/2 left-0 h-1.5 bg-gradient-to-r from-sky-500 to-indigo-600 -z-10 rounded-full transition-all duration-700 ease-out" style={{ width: `${((currentStep - 1) / (stepsToDisplay.length - 1)) * 100}%` }}></div>
                  {stepsToDisplay.slice(0, 3).map((step) => {
                      const isActive = currentStep >= step.id; const isCurrent = currentStep === step.id;
                      return (
                          <div key={step.id} className="flex flex-col items-center gap-1.5">
                              <div className={cn(
                                  "w-9 h-9 md:w-12 md:h-12 rounded-full flex items-center justify-center border-2 md:border-4 transition-all duration-300 z-10 font-black text-xs md:text-lg shadow-sm",
                                  isActive
                                    ? "bg-gradient-to-br from-sky-500 to-indigo-600 border-white text-white scale-105 shadow-md"
                                    : (isLight ? "bg-white border-slate-200 text-slate-400" : "bg-slate-900 border-slate-700 text-slate-500")
                              )}>
                                  {isActive && !isCurrent ? <Check className="h-4 w-4 md:h-5 md:w-5" /> : step.id}
                              </div>
                              <span className={cn("text-[11px] md:text-xs font-extrabold uppercase tracking-wider transition-colors duration-300 text-center", isCurrent ? (isLight ? "text-sky-600" : "text-blue-400") : isActive ? (isLight ? "text-slate-900" : "text-white") : "text-slate-400")}>{step.name}</span>
                          </div>
                      );
                  })}
              </div>
          </div>
  
          <GlassPanel isLight={isLight} className="max-w-5xl mx-auto min-h-[400px] md:min-h-[520px] flex flex-col">
              <div className={cn("p-3.5 sm:p-4 md:p-5 border-b flex justify-between items-center", isLight ? "border-slate-100 bg-slate-50/70" : "border-white/5 bg-black/20")}>
                  <h2 className={cn("text-base md:text-xl font-headline font-black flex items-center gap-2", isLight ? "text-slate-900" : "text-white")}>
                      <PageIcon className={cn("h-5 w-5", isLight ? "text-sky-600" : "text-cyan-400")} />
                      {currentStep === 1 ? "Ders Seçimi" : currentStep === 2 ? `${getCourseDisplayInfo(selection.courseName).short || selection.courseName} · Ünite Seçimi` : `${selection.unitName} · Konu Seçimi`}
                  </h2>
              </div>
              <div className="flex-grow p-3.5 sm:p-5 md:p-7 overflow-y-auto">{renderStepContent()}</div>
          </GlassPanel>
      </div>
    );
}