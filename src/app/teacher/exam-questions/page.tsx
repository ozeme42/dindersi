
'use client';

import { useState, useEffect, useMemo, useCallback } from "react";
import Link from "next/link";
import {
    Table, TableBody, TableCell, TableHead, TableHeader, TableRow,
} from "@/components/ui/table";
import {
    Card, CardContent, CardDescription, CardHeader, CardTitle, CardFooter,
} from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import {
    PlusCircle,
    FilePenLine,
    ArrowLeft,
    ArrowRight,
    Loader2,
    Upload,
    Sparkles,
    Users,
    Book,
    Library,
    ListTodo,
    Check,
    ChevronDown,
    Trash2,
    ArrowDownAZ,
    CalendarClock,
    Search,
    Filter,
    Home,
    LayoutGrid // LayoutGrid ikonunu ekledim, yoksa kaldırabilirim ama tasarımda kullanışlı olabilir.
} from "lucide-react";
import {
    DropdownMenu,
    DropdownMenuContent,
    DropdownMenuCheckboxItem,
    DropdownMenuItem,
    DropdownMenuLabel,
    DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";
import {
    AlertDialog,
    AlertDialogAction,
    AlertDialogCancel,
    AlertDialogContent,
    AlertDialogDescription,
    AlertDialogFooter,
    AlertDialogHeader,
    AlertDialogTitle,
    AlertDialogTrigger,
} from "@/components/ui/alert-dialog";
import { Label } from "@/components/ui/label";
import { Input } from "@/components/ui/input";
import { db } from "@/lib/firebase";
import { collection, doc, getDoc, getDocs, query, orderBy, where, Timestamp } from "firebase/firestore";
import type { Question, Course, Unit, Topic, SchoolClass } from "@/lib/types";
import { useToast } from "@/hooks/use-toast";
import { AIGenerationDialog } from "@/components/ai-generation-dialog";
import { BulkImportDialog } from "@/components/bulk-import-dialog";
import { cn } from "@/lib/utils";
import { fetchCurriculumFresh, invalidateClientCurriculumVersion } from "@/lib/curriculum-fetch";
import { useCurriculumAutoRefresh } from "@/hooks/use-curriculum-auto-refresh";
import { SelectionGrid } from "@/components/selection-grid";
import { saveQuestion, updateQuestionDifficulty, deleteBulkQuestions, saveBulkQuestions, saveGeneratedQuestions } from "./actions";
import { Checkbox } from "@/components/ui/checkbox";
import { QuestionEditorDialog } from "@/components/question-editor-dialog";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { TeacherShell } from "@/components/teacher-shell";


type EnrichedCourse = Course & { units: (Unit & { topics: Topic[] })[] };

const steps = [
  { id: 1, name: "Sınıf", icon: <Users className="h-5 w-5" /> },
  { id: 2, name: "Ders", icon: <Book className="h-5 w-5" /> },
  { id: 3, name: "Ünite", icon: <Library className="h-5 w-5" /> },
  { id: 4, name: "Konu", icon: <ListTodo className="h-5 w-5" /> },
  { id: 5, name: "Sorular", icon: <Check className="h-5 w-5" /> },
];

const difficultyOptions: ('Kolay' | 'Orta' | 'Zor')[] = ['Kolay', 'Orta', 'Zor'];
const questionTypeOptions: Question['type'][] = ['Çoktan Seçmeli', 'Doğru/Yanlış', 'Boşluk Doldurma'];


function QuestionCard({ question, index, onEdit, onDifficultyChange, onSelect, isSelected }: { 
    question: Question, 
    index: number, 
    onEdit: () => void, 
    onDifficultyChange: (questionId: string, difficulty: Question['difficulty']) => void,
    onSelect: (questionId: string) => void,
    isSelected: boolean
}) {
    const difficultyColors = {
        'Kolay': 'bg-emerald-50 text-emerald-700 border-emerald-200 hover:bg-emerald-100',
        'Orta': 'bg-amber-50 text-amber-700 border-amber-200 hover:bg-amber-100',
        'Zor': 'bg-rose-50 text-rose-700 border-rose-200 hover:bg-rose-100',
    };
    
    return (
        <Card className={cn(
            "flex flex-col hover:shadow-md transition-all duration-200 bg-white/95 border-slate-200 hover:border-indigo-200 group relative overflow-hidden", 
            isSelected && "ring-2 ring-indigo-500 ring-offset-2 ring-offset-white bg-indigo-50/40"
        )}>
            <CardHeader className="flex flex-row items-start gap-3 pb-2 relative z-10">
                 <Checkbox
                    checked={isSelected}
                    onCheckedChange={() => onSelect(question.id)}
                    aria-label={`Select question ${index + 1}`}
                    className="mt-1 border-slate-300 data-[state=checked]:bg-indigo-600 data-[state=checked]:border-indigo-600"
                />
                <div className="flex-1 space-y-1">
                    <div className="flex items-start gap-2.5">
                       <span className="font-black text-indigo-600 text-base">#{index + 1}</span>
                       <p className="text-sm font-semibold text-slate-800 line-clamp-3 leading-relaxed">{question.text}</p>
                    </div>
                </div>
            </CardHeader>
            <CardContent className="py-2 px-4 ml-8 relative z-10">
                 <div className="p-2.5 bg-emerald-50/80 border-l-4 border-emerald-500 rounded-r-lg">
                    <p className="text-[10px] font-bold uppercase tracking-wider text-emerald-700 mb-0.5">Doğru Cevap</p>
                    <p className="text-sm font-medium text-emerald-950">{question.correctAnswer}</p>
                </div>
            </CardContent>
            <CardFooter className="flex flex-wrap justify-between items-center gap-2 bg-slate-50/80 p-3 mt-auto border-t border-slate-100 relative z-10">
                 <div className="flex flex-wrap items-center gap-1.5">
                    <Badge variant="secondary" className="bg-slate-100 text-slate-700 border border-slate-200">{question.type}</Badge>
                    <DropdownMenu>
                        <DropdownMenuTrigger asChild>
                            <Badge variant="outline" className={cn("cursor-pointer font-bold border", difficultyColors[question.difficulty || 'Orta'])}>
                                {question.difficulty || 'Orta'}
                            </Badge>
                        </DropdownMenuTrigger>
                        <DropdownMenuContent className="bg-white border-slate-200 text-slate-900">
                            <DropdownMenuLabel>Zorluğu Değiştir</DropdownMenuLabel>
                            {difficultyOptions.map(difficulty => (
                                <DropdownMenuItem key={difficulty} onClick={() => onDifficultyChange(question.id, difficulty)} className="cursor-pointer">
                                    {difficulty}
                                </DropdownMenuItem>
                            ))}
                        </DropdownMenuContent>
                    </DropdownMenu>
                 </div>
                <Button size="sm" variant="outline" onClick={onEdit} className="text-slate-700 border-slate-200 hover:bg-slate-100 h-8">
                    <FilePenLine className="mr-1.5 h-3.5 w-3.5" /> Düzenle
                </Button>
            </CardFooter>
        </Card>
    );
}

export default function ExamQuestionBankPage() {
  const [currentStep, setCurrentStep] = useState(1);
  const [isLoading, setIsLoading] = useState(true);
  const [isQuestionsLoading, setIsQuestionsLoading] = useState(false);
  const { toast } = useToast();
  
  const [allData, setAllData] = useState<{ classes: SchoolClass[]; courses: EnrichedCourse[] }>({
    classes: [],
    courses: [],
  });
  const [questions, setQuestions] = useState<Question[]>([]);
  const [topicCounts, setTopicCounts] = useState<Record<string, number>>({});

  const [selection, setSelection] = useState({ classId: '', courseId: '', unitId: '', topicId: '' });
  const [selectionNames, setSelectionNames] = useState({ className: '', courseName: '', unitName: '', topicName: '' });

  const [isEditorOpen, setIsEditorOpen] = useState(false);
  const [editingState, setEditingState] = useState<{ question: Question, index: number } | null>(null);
  const [isBulkOpen, setIsBulkOpen] = useState(false);
  const [isAIGenOpen, setIsAIGenOpen] = useState(false);
  const [topicSourceText, setTopicSourceText] = useState<string>('');
  const [isSourceTextLoading, setIsSourceTextLoading] = useState<boolean>(false);
  const [isSaving, setIsSaving] = useState(false);

  const [searchTerm, setSearchTerm] = useState("");
  const [selectedQuestionTypes, setSelectedQuestionTypes] = useState<string[]>([]);
  const [selectedDifficulties, setSelectedDifficulties] = useState<string[]>([]);
  
  const [currentPage, setCurrentPage] = useState(1);
  const [itemsPerPage, setItemsPerPage] = useState(15);
  
  const [selectedQuestions, setSelectedQuestions] = useState<Set<string>>(new Set());
  const [isDeleting, setIsDeleting] = useState(false);
  const [sortBy, setSortBy] = useState<'text' | 'createdAt'>('text');

  const fetchInitialTree = useCallback(async (silent = false) => {
    if (!silent) setIsLoading(true);
    try {
      const [manifestRes, countsRes, classesSnapshot] = await Promise.all([
        fetchCurriculumFresh('/curriculum/manifest.json'),
        fetchCurriculumFresh('/curriculum/question-counts.json').catch(() => null),
        getDocs(query(collection(db, "classes"), orderBy("createdAt", "asc"))).catch(() => null)
      ]);

      let mData: any = null;
      if (manifestRes.ok) {
        mData = await manifestRes.json();
      }

      let countsMap: Record<string, number> = {};
      if (countsRes && countsRes.ok) {
        try {
          countsMap = await countsRes.json();
        } catch (e) {}
      }
      setTopicCounts(countsMap);

      const firestoreClasses = classesSnapshot 
        ? classesSnapshot.docs.map(d => ({ id: d.id, ...d.data() } as SchoolClass))
        : [];

      let classesList: SchoolClass[] = [];
      const classIdToNameMap = new Map<string, string>();
      const gradeNameToClassIdMap = new Map<string, string>();

      if (firestoreClasses.length > 0) {
        classesList = firestoreClasses.map(c => ({
          ...c,
          name: c.name.includes('Sınıf') ? c.name : `${c.name}. Sınıf`
        }));
        firestoreClasses.forEach(c => {
          const formattedName = c.name.includes('Sınıf') ? c.name : `${c.name}. Sınıf`;
          classIdToNameMap.set(c.id, formattedName);
          const grade = c.name.replace(/[^0-9]/g, '');
          if (grade) {
            gradeNameToClassIdMap.set(grade, c.id);
            gradeNameToClassIdMap.set(c.name, c.id);
          }
        });
      } else if (mData?.classGroups) {
        classesList = mData.classGroups.map((cg: any) => ({
          id: cg.name,
          name: `${cg.name}. Sınıf`,
          grade: cg.name,
          branches: ['A', 'B', 'C', 'D'],
          createdAt: new Date().toISOString()
        }));
        classesList.forEach(c => {
          classIdToNameMap.set(c.id, c.name);
          gradeNameToClassIdMap.set(c.id, c.id);
        });
      }

      const coursesList: EnrichedCourse[] = [];
      if (mData?.classGroups) {
        for (const cg of mData.classGroups) {
          const classId = gradeNameToClassIdMap.get(cg.name) || cg.name;
          const className = classIdToNameMap.get(classId) || `${cg.name}. Sınıf`;

          for (const c of cg.courses || []) {
            coursesList.push({
              id: c.id,
              title: c.title,
              classId: classId,
              className: className,
              isTeacherOnly: false,
              units: (c.units || []).map((u: any) => ({
                id: u.id,
                title: u.title,
                courseId: c.id,
                topics: (u.topics || []).map((t: any) => ({
                  id: t.id,
                  title: t.title,
                  unitId: u.id,
                  sourceText: t.sourceText || '',
                }))
              }))
            } as EnrichedCourse);
          }
        }
      }

      setAllData({
        classes: classesList,
        courses: coursesList,
      });
    } catch (error) {
      console.error("Error fetching curriculum tree:", error);
      if (!silent) toast({ title: "Hata", description: "Müfredat yüklenirken bir hata oluştu.", variant: "destructive" });
    } finally {
      if (!silent) setIsLoading(false);
    }
  }, [toast]);

  useEffect(() => {
    fetchInitialTree();
  }, [fetchInitialTree]);

  const fetchQuestionsForSelection = useCallback(async (silent = false) => {
    if (!selection.topicId && !selection.unitId && !selection.courseId) return;
    if (!silent) setIsQuestionsLoading(true);
    try {
      let qRef;
      if (selection.topicId && selection.topicId !== 'all') {
        qRef = query(collection(db, "examQuestions"), where("topicId", "==", selection.topicId));
      } else if (selection.unitId && selection.unitId !== 'all') {
        qRef = query(collection(db, "examQuestions"), where("unitId", "==", selection.unitId));
      } else if (selection.courseId) {
        qRef = query(collection(db, "examQuestions"), where("courseId", "==", selection.courseId));
      }

      let fetchedQuestions: Question[] = [];
      if (qRef) {
        const snap = await getDocs(qRef);
        fetchedQuestions = snap.docs.map(doc => {
          const data = doc.data();
          const createdAt = (data.createdAt as Timestamp)?.toDate?.()?.toISOString?.() || 
            (typeof data.createdAt === 'string' ? data.createdAt : new Date(0).toISOString());
          return {
            ...data,
            id: doc.id,
            classId: selection.classId || data.classId,
            className: selectionNames.className || data.className,
            createdAt,
          } as Question;
        });
      }

      setQuestions(fetchedQuestions);
      if (selection.topicId && selection.topicId !== 'all') {
        setTopicCounts(prev => ({ ...prev, [selection.topicId]: fetchedQuestions.length }));
      }
    } catch (error) {
      console.error("Error fetching exam questions for topic:", error);
      if (!silent) toast({ title: "Hata", description: "Sorular yüklenirken bir hata oluştu.", variant: "destructive" });
    } finally {
      if (!silent) setIsQuestionsLoading(false);
    }
  }, [selection.topicId, selection.unitId, selection.courseId, selection.classId, selectionNames.className, toast]);

  useEffect(() => {
    if (currentStep === 5) {
      fetchQuestionsForSelection();
    }
  }, [currentStep, fetchQuestionsForSelection]);

  // Başka sekmede deneme sorusu/müfredat değişince listeyi sessizce yenile.
  useCurriculumAutoRefresh(
    async () => {
      await fetchInitialTree(true);
      if (currentStep === 5) {
        await fetchQuestionsForSelection(true);
      }
    },
    {
      enabled: !isEditorOpen && !isBulkOpen && !isAIGenOpen && !isSaving && !isDeleting,
    }
  );

  useEffect(() => {
    if (!selection.topicId || selection.topicId === 'all' || !selection.courseId || !selection.unitId) {
      setTopicSourceText('');
      return;
    }
    let isMounted = true;
    setIsSourceTextLoading(true);
    const fetchTopicSource = async () => {
      try {
        const topicRef = doc(db, 'courses', selection.courseId, 'units', selection.unitId, 'topics', selection.topicId);
        const snap = await getDoc(topicRef);
        if (isMounted && snap.exists()) {
          const data = snap.data();
          setTopicSourceText(data.sourceText || '');
        }
      } catch (err) {
        console.warn("Could not fetch topic source text:", err);
      } finally {
        if (isMounted) setIsSourceTextLoading(false);
      }
    };
    fetchTopicSource();
    return () => { isMounted = false; };
  }, [selection.courseId, selection.unitId, selection.topicId]);
  
  const handleNext = () => currentStep < steps.length && setCurrentStep(currentStep + 1);
  const handleBack = () => {
      if (currentStep > 1) {
          if (currentStep === 2) setSelection(s => ({...s, classId: ''}));
          if (currentStep === 3) setSelection(s => ({...s, courseId: ''}));
          if (currentStep === 4) setSelection(s => ({...s, unitId: ''}));
          if (currentStep === 5) {
              setSelection(s => ({...s, topicId: ''}));
              setQuestions([]);
          }
          setCurrentStep(currentStep - 1);
      }
  };

  const handleSelect = (type: 'class' | 'course' | 'unit' | 'topic', id: string, name: string) => {
    if (type === 'class') {
      setSelection({ classId: id, courseId: '', unitId: '', topicId: '' });
      setSelectionNames({ className: name, courseName: '', unitName: '', topicName: '' });
    } else if (type === 'course') {
      setSelection(s => ({ ...s, courseId: id, unitId: '', topicId: '' }));
      setSelectionNames(s => ({ ...s, courseName: name, unitName: '', topicName: '' }));
    } else if (type === 'unit') {
      setSelection(s => ({ ...s, unitId: id, topicId: '' }));
      setSelectionNames(s => ({ ...s, unitName: name, topicName: '' }));
    } else if (type === 'topic') {
      setSelection(s => ({ ...s, topicId: id }));
      setSelectionNames(s => ({ ...s, topicName: name }));
    }
    handleNext();
  };
  
  const classesWithCounts = useMemo(() => {
    return allData.classes.map(c => {
        const coursesInClass = allData.courses.filter(course => course.classId === c.id || course.classId === c.name);
        let count = 0;
        for (const crs of coursesInClass) {
            for (const u of crs.units || []) {
                for (const t of u.topics || []) {
                    count += (topicCounts[t.id] || 0);
                }
            }
        }
        return {
            ...c,
            questionCount: count
        };
    });
  }, [allData.classes, allData.courses, topicCounts]);

  const filteredCourses = useMemo(() => {
    if (!selection.classId) return [];
    return allData.courses.filter(c => c.classId === selection.classId || !c.classId);
  }, [selection.classId, allData.courses]);

  const filteredCoursesWithCounts = useMemo(() => {
    return filteredCourses.map(course => {
        let count = 0;
        for (const u of course.units || []) {
            for (const t of u.topics || []) {
                count += (topicCounts[t.id] || 0);
            }
        }
        return {
            ...course,
            questionCount: count
        };
    });
  }, [filteredCourses, topicCounts]);

  const filteredUnits = useMemo(() => {
    if (!selection.courseId) return [];
    return allData.courses.find(c => c.id === selection.courseId)?.units || [];
  }, [selection.courseId, allData.courses]);

  const filteredUnitsWithCounts = useMemo(() => {
    return filteredUnits.map(unit => {
        let count = 0;
        for (const t of unit.topics || []) {
            count += (topicCounts[t.id] || 0);
        }
        return {
            ...unit,
            questionCount: count
        };
    });
  }, [filteredUnits, topicCounts]);

  const filteredTopics = useMemo(() => {
    if (!selection.unitId) return [];
    return filteredUnits.find(u => u.id === selection.unitId)?.topics || [];
  }, [selection.unitId, filteredUnits]);

  const filteredTopicsWithCounts = useMemo(() => {
    return filteredTopics.map(topic => ({
        ...topic,
        questionCount: topicCounts[topic.id] || 0
    }));
  }, [filteredTopics, topicCounts]);
  
  const filteredQuestions = useMemo(() => {
    let tempQuestions = questions;

    if (searchTerm) {
        const lowercasedTerm = searchTerm.toLowerCase();
        tempQuestions = tempQuestions.filter((q) =>
            (q.text || '').toLowerCase().includes(lowercasedTerm)
        );
    }
    if (selectedQuestionTypes.length > 0) {
        tempQuestions = tempQuestions.filter((q) =>
            selectedQuestionTypes.includes(q.type)
        );
    }
    if (selectedDifficulties.length > 0) {
        tempQuestions = tempQuestions.filter((q) =>
            Boolean(q.difficulty && selectedDifficulties.includes(q.difficulty))
        );
    }
    
    return [...tempQuestions].sort((a, b) => {
        if (sortBy === 'text') {
            return (a.text || '').localeCompare(b.text || '', 'tr');
        } else { // 'createdAt'
            const dateA = a.createdAt ? new Date(a.createdAt).getTime() : 0;
            const dateB = b.createdAt ? new Date(b.createdAt).getTime() : 0;
            return dateB - dateA;
        }
    });

  }, [
    questions,
    searchTerm,
    selectedQuestionTypes,
    selectedDifficulties,
    sortBy,
  ]);
  
  useEffect(() => {
    setCurrentPage(1);
    setSelectedQuestions(new Set());
  }, [filteredQuestions]);
  
  const totalPages = useMemo(() => {
    return Math.ceil(filteredQuestions.length / itemsPerPage);
  }, [filteredQuestions, itemsPerPage]);

  const paginatedQuestions = useMemo(() => {
    const startIndex = (currentPage - 1) * itemsPerPage;
    const endIndex = startIndex + itemsPerPage;
    return filteredQuestions.slice(startIndex, endIndex);
  }, [filteredQuestions, currentPage, itemsPerPage]);

  const handleOpenDialog = (question: Partial<Question> | null, index: number = -1) => {
    const questionContext = currentStep === 5 ? {
        classId: selection.classId,
        className: selectionNames.className,
        courseId: selection.courseId,
        unitId: selection.unitId,
        topicId: selection.topicId,
        topic: selectionNames.topicName,
    } : {};

    setEditingState({
        question: question ? (question as Question) : {
            id: `new-${Date.now()}`,
            text: '',
            type: 'Çoktan Seçmeli',
            difficulty: 'Orta',
            options: ['', '', '', ''],
            correctAnswer: '',
            ...questionContext,
        },
        index
    });
    setIsEditorOpen(true);
  };
  
  const handleSaveQuestion = async (questionToSave: Question): Promise<Question | null> => {
    if (!questionToSave) return null;
    setIsSaving(true);
    const result = await saveQuestion(questionToSave);

    if (result.success && result.question) {
        invalidateClientCurriculumVersion();
        toast({ title: "Başarılı", description: "Soru kaydedildi." });
        const savedQ = result.question as Question;
        setQuestions(prev => {
            const exists = prev.some(q => q.id === savedQ.id);
            if (exists) {
                return prev.map(q => q.id === savedQ.id ? savedQ : q);
            } else {
                return [savedQ, ...prev];
            }
        });
        if (selection.topicId && selection.topicId !== 'all') {
            setTopicCounts(prev => ({
                ...prev,
                [selection.topicId]: (prev[selection.topicId] || 0) + (questionToSave.id?.startsWith('new-') ? 1 : 0)
            }));
        }
        setIsSaving(false);
        setEditingState(prev => prev ? { ...prev, question: savedQ } : null);
        return savedQ;
    } else {
        toast({ title: "Hata", description: result.error, variant: "destructive" });
        setIsSaving(false);
        return null;
    }
  };
  
  const handleNavigate = async (currentData: Question, direction: 'prev' | 'next') => {
    const savedData = await handleSaveQuestion(currentData);
    if (!savedData) {
        toast({ title: "Navigasyon Hatası", description: "Mevcut soru kaydedilemediği için geçiş yapılamadı.", variant: "destructive"});
        return;
    }

    if (editingState) {
        const newIndex = direction === 'next' ? editingState.index + 1 : editingState.index - 1;
        if (newIndex >= 0 && newIndex < filteredQuestions.length) {
            setEditingState({ question: filteredQuestions[newIndex], index: newIndex });
        }
    }
  };
  
  const handleDifficultyChange = async (questionId: string, difficulty: Question['difficulty']) => {
    setQuestions(prev => prev.map(q => q.id === questionId ? { ...q, difficulty } : q));

    const result = await updateQuestionDifficulty(questionId, difficulty);

    if (!result.success) {
        toast({ title: "Hata", description: result.error, variant: "destructive" });
        fetchQuestionsForSelection();
    } else {
        invalidateClientCurriculumVersion();
        toast({ title: "Başarılı", description: "Zorluk seviyesi güncellendi." });
    }
  };
  
  const handleSelectQuestion = (questionId: string) => {
    setSelectedQuestions(prev => {
        const newSet = new Set(prev);
        if (newSet.has(questionId)) {
            newSet.delete(questionId);
        } else {
            newSet.add(questionId);
        }
        return newSet;
    });
  };

  const handleSelectAllOnPage = () => {
    const allOnPageIds = paginatedQuestions.map(q => q.id);
    const currentSelection = new Set(selectedQuestions);
    const allOnPageSelected = paginatedQuestions.length > 0 && allOnPageIds.every(id => currentSelection.has(id));

    if (allOnPageSelected) {
        allOnPageIds.forEach(id => currentSelection.delete(id));
    } else {
        allOnPageIds.forEach(id => currentSelection.add(id));
    }
    setSelectedQuestions(currentSelection);
  };
  
  const handleBulkDelete = async () => {
    setIsDeleting(true);
    const idsToDelete = Array.from(selectedQuestions);
    const result = await deleteBulkQuestions(idsToDelete);
    if (result.success) {
        invalidateClientCurriculumVersion();
        toast({ title: "Başarılı", description: `${result.count} soru silindi.` });
        setQuestions(prev => prev.filter(q => !selectedQuestions.has(q.id)));
        if (selection.topicId && selection.topicId !== 'all') {
            setTopicCounts(prev => ({
                ...prev,
                [selection.topicId]: Math.max(0, (prev[selection.topicId] || 0) - idsToDelete.length)
            }));
        }
        setSelectedQuestions(new Set());
    } else {
        toast({ title: "Hata", description: result.error, variant: "destructive" });
    }
    setIsDeleting(false);
  };

  const handleDeleteSingleQuestion = async (questionId: string) => {
    const result = await deleteBulkQuestions([questionId]);
    if (result.success) {
        invalidateClientCurriculumVersion();
        toast({ title: "Başarılı", description: "Soru silindi." });
        setQuestions(prev => prev.filter(q => q.id !== questionId));
        if (selection.topicId && selection.topicId !== 'all') {
            setTopicCounts(prev => ({
                ...prev,
                [selection.topicId]: Math.max(0, (prev[selection.topicId] || 0) - 1)
            }));
        }
        setSelectedQuestions(prev => {
            const next = new Set(prev);
            next.delete(questionId);
            return next;
        });
    } else {
        toast({ title: "Hata", description: result.error, variant: "destructive" });
    }
  };

  const aiGenerationContext = useMemo(() => {
    if (currentStep !== 5 || !selection.topicId || selection.topicId === 'all') return null;

    const course = allData.courses.find(c => c.id === selection.courseId);
    if (!course) return null;

    const unit = course.units?.find(u => u.id === selection.unitId);
    if (!unit) return null;

    const topic = unit.topics?.find(t => t.id === selection.topicId);
    if (!topic) return null;

    return {
        selection,
        selectionNames,
        sourceText: topicSourceText || topic.sourceText || '',
        isLoadingSourceText: isSourceTextLoading,
    };
}, [currentStep, selection, selectionNames, allData.courses, topicSourceText, isSourceTextLoading]);

  const renderContent = () => {
      if(isLoading) return <div className="flex justify-center items-center h-full"><Loader2 className="h-12 w-12 animate-spin text-indigo-600" /></div>;

      switch(currentStep) {
          case 1: return <SelectionGrid items={classesWithCounts} onSelect={(id, name) => handleSelect('class', id, name)} titleKey="name" isLoading={isLoading} countKey="questionCount" countLabel="Soru"/>
          case 2: return <SelectionGrid items={filteredCoursesWithCounts} onSelect={(id, name) => handleSelect('course', id, name)} titleKey="title" isLoading={isLoading} countKey="questionCount" countLabel="Soru"/>
          case 3: return <SelectionGrid items={filteredUnitsWithCounts} onSelect={(id, name) => handleSelect('unit', id, name)} specialOptions={[{id: 'all', name: 'Tüm Üniteler', questionCount: filteredCoursesWithCounts.find(c => c.id === selection.courseId)?.questionCount || 0} as any]} titleKey="title" isLoading={isLoading} countKey="questionCount" countLabel="Soru"/>
          case 4: return <SelectionGrid items={filteredTopicsWithCounts} onSelect={(id, name) => handleSelect('topic', id, name)} specialOptions={[{id: 'all', name: 'Tüm Konular', questionCount: filteredUnitsWithCounts.find(u => u.id === selection.unitId)?.questionCount || 0} as any]} titleKey="title" isLoading={isLoading} countKey="questionCount" countLabel="Soru"/>
          case 5:
              if (isQuestionsLoading) {
                  return (
                      <div className="flex flex-col justify-center items-center h-64 gap-4">
                          <Loader2 className="h-12 w-12 animate-spin text-indigo-600" />
                          <p className="text-sm text-slate-500 font-medium">Sınav soruları veritabanından getiriliyor...</p>
                      </div>
                  );
              }
              return (
              <div>
                   <div className="flex flex-col xl:flex-row items-center gap-4 mb-6 p-4 rounded-2xl bg-white border border-slate-200 shadow-sm">
                      <div className="relative flex-grow w-full">
                         <Search className="absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4 text-slate-400" />
                         <Input 
                             placeholder="Sorularda ara..."
                             value={searchTerm}
                             onChange={(e) => setSearchTerm(e.target.value)}
                             className="pl-10 bg-white border-slate-200 text-slate-900 focus:border-indigo-400 h-10 w-full"
                         />
                      </div>
                      <div className="flex flex-wrap gap-2 w-full xl:w-auto">
                        <DropdownMenu>
                            <DropdownMenuTrigger asChild>
                                <Button variant="outline" className="border-slate-200 text-slate-700 hover:bg-slate-50 bg-white">
                                    <Filter className="mr-2 h-4 w-4 text-indigo-600"/> Zorluk <ChevronDown className="ml-2 h-4 w-4 opacity-50" />
                                </Button>
                            </DropdownMenuTrigger>
                            <DropdownMenuContent className="bg-white border-slate-200 text-slate-900">
                                {difficultyOptions.map(option => (
                                    <DropdownMenuCheckboxItem
                                        key={option}
                                        checked={selectedDifficulties.includes(option)}
                                        onSelect={(e) => e.preventDefault()}
                                        onCheckedChange={(checked) => {
                                            return checked
                                                ? setSelectedDifficulties([...selectedDifficulties, option])
                                                : setSelectedDifficulties(selectedDifficulties.filter(item => item !== option))
                                        }}
                                        className="cursor-pointer"
                                    >
                                        {option}
                                    </DropdownMenuCheckboxItem>
                                ))}
                            </DropdownMenuContent>
                        </DropdownMenu>

                        <DropdownMenu>
                            <DropdownMenuTrigger asChild>
                                <Button variant="outline" className="border-slate-200 text-slate-700 hover:bg-slate-50 bg-white">
                                    <ListTodo className="mr-2 h-4 w-4 text-purple-600"/> Soru Tipi <ChevronDown className="ml-2 h-4 w-4 opacity-50" />
                                </Button>
                            </DropdownMenuTrigger>
                            <DropdownMenuContent className="bg-white border-slate-200 text-slate-900">
                                {questionTypeOptions.map(option => (
                                    <DropdownMenuCheckboxItem
                                        key={option}
                                        checked={selectedQuestionTypes.includes(option)}
                                        onSelect={(e) => e.preventDefault()}
                                        onCheckedChange={(checked) => {
                                            return checked
                                                ? setSelectedQuestionTypes([...selectedQuestionTypes, option])
                                                : setSelectedQuestionTypes(selectedQuestionTypes.filter(item => item !== option))
                                        }}
                                        className="cursor-pointer"
                                    >
                                        {option}
                                    </DropdownMenuCheckboxItem>
                                ))}
                            </DropdownMenuContent>
                        </DropdownMenu>

                        <Select value={String(itemsPerPage)} onValueChange={(value) => { setItemsPerPage(Number(value)); setCurrentPage(1); }}>
                          <SelectTrigger className="w-[140px] bg-white border-slate-200 text-slate-700">
                              <SelectValue />
                          </SelectTrigger>
                          <SelectContent className="bg-white border-slate-200 text-slate-900">
                              <SelectItem value="15">Sayfa: 15</SelectItem>
                              <SelectItem value="25">Sayfa: 25</SelectItem>
                              <SelectItem value="50">Sayfa: 50</SelectItem>
                          </SelectContent>
                        </Select>
                      </div>
                </div>

                <div className="flex flex-wrap items-center justify-between gap-4 mb-6">
                      <div className="flex items-center gap-3 bg-white px-3 py-2 rounded-xl border border-slate-200">
                          <Checkbox id="select-all" checked={paginatedQuestions.length > 0 && paginatedQuestions.every(q => selectedQuestions.has(q.id))} onCheckedChange={handleSelectAllOnPage} disabled={paginatedQuestions.length === 0} className="border-slate-300 data-[state=checked]:bg-indigo-600 data-[state=checked]:border-indigo-600"/>
                          <Label htmlFor="select-all" className="text-sm font-medium text-slate-700 cursor-pointer">Tümünü Seç ({paginatedQuestions.length})</Label>
                      </div>

                      {selectedQuestions.size > 0 && (
                          <div className="flex items-center gap-3 animate-in fade-in slide-in-from-right-5 duration-300">
                              <Badge variant="secondary" className="bg-indigo-50 text-indigo-700 border border-indigo-200 px-3 py-1.5 text-sm">
                                {selectedQuestions.size} Seçildi
                              </Badge>
                              <AlertDialog>
                                  <AlertDialogTrigger asChild>
                                      <Button variant="destructive" size="sm" disabled={isDeleting} className="bg-red-600 hover:bg-red-500 shadow-sm">
                                          <Trash2 className="mr-2 h-4 w-4" /> Sil
                                      </Button>
                                  </AlertDialogTrigger>
                                  <AlertDialogContent className="bg-white border-slate-200 text-slate-900">
                                      <AlertDialogHeader>
                                          <AlertDialogTitle className="text-rose-600">Emin misiniz?</AlertDialogTitle>
                                          <AlertDialogDescription className="text-slate-600">
                                              Bu işlem geri alınamaz. Seçilen {selectedQuestions.size} soru kalıcı olarak silinecektir.
                                          </AlertDialogDescription>
                                      </AlertDialogHeader>
                                      <AlertDialogFooter>
                                          <AlertDialogCancel>İptal</AlertDialogCancel>
                                          <AlertDialogAction onClick={handleBulkDelete} className="bg-red-600 hover:bg-red-500 text-white border-none" disabled={isDeleting}>{isDeleting && <Loader2 className="mr-2 h-4 w-4 animate-spin"/>} Evet, Sil</AlertDialogAction>
                                      </AlertDialogFooter>
                                  </AlertDialogContent>
                              </AlertDialog>
                          </div>
                      )}
                </div>


                <div className="flex flex-wrap items-center justify-end gap-2 mb-6">
                    <Button variant={sortBy === 'text' ? 'secondary' : 'outline'} onClick={() => setSortBy('text')} size="sm" className={cn("h-9", sortBy === 'text' ? "bg-indigo-50 text-indigo-700 border-indigo-200" : "border-slate-200 text-slate-600 bg-white")}>
                        <ArrowDownAZ className="mr-2 h-4 w-4"/> A-Z
                    </Button>
                    <Button variant={sortBy === 'createdAt' ? 'secondary' : 'outline'} onClick={() => setSortBy('createdAt')} size="sm" className={cn("h-9", sortBy === 'createdAt' ? "bg-indigo-50 text-indigo-700 border-indigo-200" : "border-slate-200 text-slate-600 bg-white")}>
                        <CalendarClock className="mr-2 h-4 w-4"/> Tarih
                    </Button>
                    <div className="w-px h-6 bg-slate-200 mx-1 hidden sm:block"></div>
                    <Button size="sm" className="bg-indigo-600 hover:bg-indigo-500 text-white shadow-sm" onClick={() => setIsAIGenOpen(true)}><Sparkles className="h-4 w-4 mr-2" /> AI Üretim</Button>
                    <Button size="sm" variant="outline" className="bg-white hover:bg-slate-50 text-slate-700 border-slate-200" onClick={() => setIsBulkOpen(true)}><Upload className="h-4 w-4 mr-2" /> Toplu Ekle</Button>
                    <Button size="sm" className="bg-emerald-600 hover:bg-emerald-500 text-white font-bold shadow-sm" onClick={() => handleOpenDialog(null)}><PlusCircle className="h-4 w-4 mr-2" /> Yeni Ekle</Button>
                </div>

                 <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4 mt-4">
                      {paginatedQuestions.length > 0 ? (
                      paginatedQuestions.map((question, paginatedIndex) => {
                          const globalIndex = (currentPage - 1) * itemsPerPage + paginatedIndex;
                          return (
                              <QuestionCard 
                                  key={question.id} 
                                  question={question} 
                                  index={globalIndex} 
                                  onEdit={() => handleOpenDialog(question, globalIndex)} 
                                  onDifficultyChange={handleDifficultyChange}
                                  onSelect={() => handleSelectQuestion(question.id)}
                                  isSelected={selectedQuestions.has(question.id)}
                              />
                          )
                      })
                      ) : (
                      <div className="col-span-full flex flex-col items-center justify-center py-20 text-slate-500 border-2 border-dashed border-slate-200 rounded-3xl bg-slate-50/70">
                            <Search className="h-12 w-12 mb-4 opacity-20" />
                            <p className="text-lg font-medium">Bu filtrelerle eşleşen soru bulunamadı.</p>
                      </div>
                      )}
                  </div>
                  
                  {/* Pagination */}
                  {totalPages > 1 && (
                      <div className="flex flex-wrap justify-between items-center gap-3 mt-8 pt-6 border-t border-slate-200">
                          <span className="text-sm text-slate-500 font-medium">
                              Toplam {filteredQuestions.length} soru
                          </span>
                          <div className="flex items-center gap-2">
                              <Button
                              variant="outline"
                              size="sm"
                              onClick={() => setCurrentPage(p => p - 1)}
                              disabled={currentPage === 1}
                              className="border-slate-200 text-slate-700 hover:bg-slate-50 bg-white"
                              >
                              Önceki
                              </Button>
                              <span className="text-sm font-bold text-slate-800 px-4 bg-white py-1.5 rounded-lg border border-slate-200">
                              {currentPage} / {totalPages}
                              </span>
                              <Button
                              variant="outline"
                              size="sm"
                              onClick={() => setCurrentPage(p => p + 1)}
                              disabled={currentPage >= totalPages}
                              className="border-slate-200 text-slate-700 hover:bg-slate-50 bg-white"
                              >
                              Sonraki
                              </Button>
                          </div>
                      </div>
                  )}
              </div>
          );
          default: return null;
      }
  }

  return (
    <TeacherShell
        title="Soru Bankası Sihirbazı"
        subtitle="Sınavlarda, oyunlarda ve etkinliklerde kullanılacak soruları yönetin."
        icon={<FilePenLine className="h-6 w-6 text-indigo-600" />}
    >
      <div className="space-y-8">
        {/* Stepper */}
        <div className="flex justify-center items-center px-2 sm:px-4 w-full pb-6 overflow-x-auto">
            <div className="relative flex items-center justify-between w-full max-w-3xl min-w-[320px]">
                <div className="absolute top-1/2 left-0 w-full h-1 bg-slate-200 -z-10 rounded-full"></div>
                <div 
                    className="absolute top-1/2 left-0 h-1 bg-gradient-to-r from-indigo-500 to-emerald-500 -z-10 rounded-full transition-all duration-500 ease-out"
                    style={{ width: `${((currentStep - 1) / (steps.length - 1)) * 100}%` }}
                ></div>

                {steps.map((step) => {
                    const isCompleted = currentStep > step.id;
                    const isActive = currentStep === step.id;
                    
                    return (
                        <div key={step.id} className="flex flex-col items-center gap-2 group cursor-default relative">
                            <div className={cn(
                                "w-10 h-10 sm:w-12 sm:h-12 rounded-full flex items-center justify-center border-4 transition-all duration-300 z-10 shadow-sm",
                                isActive 
                                    ? "bg-white border-indigo-600 text-indigo-600 scale-110 shadow-md" 
                                    : isCompleted 
                                        ? "bg-emerald-600 border-emerald-600 text-white scale-100" 
                                        : "bg-white border-slate-200 text-slate-400"
                            )}>
                                {isCompleted ? <Check className="w-5 h-5 stroke-[3]" /> : step.icon}
                            </div>
                            <span className={cn(
                                "text-[11px] sm:text-xs font-bold transition-colors duration-300 absolute -bottom-7 whitespace-nowrap uppercase tracking-wider",
                                isActive ? "text-indigo-700" : isCompleted ? "text-emerald-600" : "text-slate-400"
                            )}>
                                {step.name}
                            </span>
                        </div>
                    );
                })}
            </div>
        </div>

        {/* Content Card */}
        <div className="mt-8">
            <div className="bg-white/95 border border-slate-200 rounded-3xl shadow-sm overflow-hidden min-h-[480px] flex flex-col">
                <div className="p-5 md:p-6 border-b border-slate-100 bg-slate-50/70 flex flex-wrap items-center justify-between gap-3">
                     <h2 className="text-xl sm:text-2xl font-bold text-slate-900 flex flex-wrap items-center gap-3">
                        <span className="flex items-center justify-center w-9 h-9 rounded-xl bg-indigo-50 text-indigo-600 border border-indigo-200 text-base">
                            {currentStep}
                        </span>
                        {steps.find(s => s.id === currentStep)?.name}
                        {currentStep === 5 && selectionNames.topicName && (
                            <span className="text-xs sm:text-sm font-medium text-indigo-600">
                                ({selectionNames.className} &gt; {selectionNames.courseName} &gt; {selectionNames.topicName})
                            </span>
                        )}
                     </h2>
                     {(isLoading || (isQuestionsLoading && currentStep === 5)) && <Loader2 className="h-6 w-6 animate-spin text-indigo-600" />}
                </div>

                <div className="flex-grow p-5 md:p-8 bg-white">
                    {renderContent()}
                </div>
                
                <div className="p-5 md:p-6 border-t border-slate-100 bg-slate-50/70 flex flex-wrap justify-between items-center gap-3">
                    {currentStep === 1 ? (
                        <Button 
                            asChild 
                            variant="outline" 
                            className="border-slate-200 text-slate-700 hover:bg-white h-11 px-5 rounded-xl bg-white"
                        >
                            <Link href="/teacher">
                                <ArrowLeft className="mr-2 h-4 w-4 text-indigo-600" /> Öğretmen Paneli
                            </Link>
                        </Button>
                    ) : (
                        <Button 
                            variant="outline" 
                            onClick={handleBack}
                            className="border-slate-200 text-slate-700 hover:bg-white h-11 px-5 rounded-xl bg-white"
                        >
                            <ArrowLeft className="mr-2 h-4 w-4" /> Geri
                        </Button>
                    )}
                    {currentStep < steps.length && (
                         <Button 
                            onClick={handleNext} 
                            disabled={
                                (currentStep === 1 && !selection.classId) || 
                                (currentStep === 2 && !selection.courseId) ||
                                (currentStep === 3 && !selection.unitId) ||
                                (currentStep === 4 && !selection.topicId)
                            }
                            className="bg-indigo-600 hover:bg-indigo-500 text-white h-11 px-7 rounded-xl shadow-sm transition-all disabled:opacity-50"
                        >
                            İleri <ArrowRight className="ml-2 h-4 w-4" />
                        </Button>
                    )}
                </div>
            </div>
        </div>
      </div>
      
      {editingState && <QuestionEditorDialog key={editingState.question.id} isOpen={isEditorOpen} onOpenChange={setIsEditorOpen} editingState={editingState} onSave={handleSaveQuestion} onNavigate={handleNavigate} isSaving={isSaving} totalQuestions={filteredQuestions.length} curriculum={allData.courses} classes={allData.classes} onDelete={handleDeleteSingleQuestion} />}
      <AIGenerationDialog 
        isOpen={isAIGenOpen} 
        onOpenChange={setIsAIGenOpen} 
        onQuestionsGenerated={() => { invalidateClientCurriculumVersion(); fetchQuestionsForSelection(); }}
        context={aiGenerationContext}
        onSave={saveGeneratedQuestions}
      />
      <BulkImportDialog 
        isOpen={isBulkOpen} 
        onOpenChange={setIsBulkOpen} 
        onQuestionsImported={() => { invalidateClientCurriculumVersion(); fetchQuestionsForSelection(); }}
        context={currentStep === 5 ? { selection, selectionNames } : null}
        onSave={saveBulkQuestions}
      />
    </TeacherShell>
  )
}
