'use client';

import { useState, useEffect, useMemo, useCallback, useRef } from "react";
import Link from "next/link";
import { TeacherShell } from "@/components/teacher-shell";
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
    BookOpen,
    Eye,
    Copy,
    ChevronRight,
    ChevronLeft,
    SlidersHorizontal,
    Layers,
    ExternalLink,
    HelpCircle,
    FileText,
    CheckCircle2,
    X,
    RefreshCw,
} from "lucide-react";
import {
    Dialog,
    DialogContent,
    DialogDescription,
    DialogFooter,
    DialogHeader,
    DialogTitle
} from "@/components/ui/dialog";
import { Textarea } from "@/components/ui/textarea";
import { saveTopicSourceText } from "@/app/teacher/source-texts/actions";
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
import {
    Accordion,
    AccordionContent,
    AccordionItem,
    AccordionTrigger,
} from "@/components/ui/accordion";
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
import {
    saveQuestion,
    updateQuestionDifficulty,
    bulkUpdateQuestionDifficulty,
    deleteBulkQuestions,
    saveBulkQuestions,
    saveGeneratedQuestions,
    syncAllQuestionBankFiles,
} from "./actions";
import { Checkbox } from "@/components/ui/checkbox";
import { QuestionEditorDialog } from "@/components/question-editor-dialog";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";

type EnrichedCourse = Course & { units: (Unit & { topics: Topic[] })[] };

const difficultyOptions: ('Kolay' | 'Orta' | 'Zor')[] = ['Kolay', 'Orta', 'Zor'];
const questionTypeOptions: Question['type'][] = ['Çoktan Seçmeli', 'Doğru/Yanlış', 'Boşluk Doldurma'];

function extractLeadingNumbers(title: string): number[] {
    if (!title) return [];
    const clean = title.trim();
    const uniteMatch = clean.match(/^Ünite\s+(\d+)/i);
    if (uniteMatch) return [parseInt(uniteMatch[1], 10)];
    const match = clean.match(/^(\d+(?:[\.\-]\d+)*)/);
    if (match) return match[1].split(/[\.\-]/).filter(Boolean).map(n => parseInt(n, 10));
    return [];
}

function compareTitles(titleA: string = '', titleB: string = ''): number {
    const numsA = extractLeadingNumbers(titleA);
    const numsB = extractLeadingNumbers(titleB);
    if (numsA.length > 0 && numsB.length > 0) {
        for (let i = 0; i < Math.max(numsA.length, numsB.length); i++) {
            const a = numsA[i] ?? 0;
            const b = numsB[i] ?? 0;
            if (a !== b) return a - b;
        }
    } else if (numsA.length > 0) return -1;
    else if (numsB.length > 0) return 1;
    return titleA.localeCompare(titleB, 'tr', { numeric: true, sensitivity: 'base' });
}

function QuestionCard({ question, index, onEdit, onDuplicate, onDelete, onDifficultyChange, onSelect, isSelected }: { 
    question: Question, 
    index: number, 
    onEdit: () => void, 
    onDuplicate: () => void,
    onDelete: (questionId: string) => void,
    onDifficultyChange: (questionId: string, difficulty: Question['difficulty']) => void,
    onSelect: (questionId: string) => void,
    isSelected: boolean
}) {
    const difficultyColors = {
        'Kolay': 'bg-emerald-50 text-emerald-700 border-emerald-200 hover:bg-emerald-100',
        'Orta': 'bg-amber-50 text-amber-700 border-amber-200 hover:bg-amber-100',
        'Zor': 'bg-rose-50 text-rose-700 border-rose-200 hover:bg-rose-100',
    };
    const optionLetters = ['A', 'B', 'C', 'D', 'E'];
    const isMultipleChoice = question.type === 'Çoktan Seçmeli' && Array.isArray(question.options) && question.options.length > 0;
    const isCorrectMatch = (val: string) => val.trim() === (question.correctAnswer || '').trim();

    return (
        <Card className={cn(
            "flex flex-col bg-white border-2 border-slate-200 border-b-[4px] hover:border-indigo-300 hover:shadow-md transition-all duration-200 group relative overflow-hidden rounded-2xl",
            isSelected && "ring-2 ring-indigo-500 border-indigo-400 bg-indigo-50/30"
        )}>
            <CardHeader className="flex flex-row items-start gap-3 pb-2.5 pt-4 px-4">
                <Checkbox
                    checked={isSelected}
                    onCheckedChange={() => onSelect(question.id)}
                    aria-label={`Select question ${index + 1}`}
                    className="mt-1 border-slate-300 data-[state=checked]:bg-indigo-600 data-[state=checked]:border-indigo-600"
                />
                <div className="flex-1 min-w-0">
                    <div className="flex items-start gap-2.5">
                        <span className="shrink-0 inline-flex items-center justify-center px-2 py-0.5 rounded-lg bg-indigo-50 border border-indigo-200 font-black text-indigo-700 text-xs mt-0.5">
                            #{index + 1}
                        </span>
                        <p className="text-sm font-semibold text-slate-900 line-clamp-3 leading-relaxed">
                            {question.text}
                        </p>
                    </div>
                </div>
            </CardHeader>

            <CardContent className="py-2 px-4 pl-11 flex-1 space-y-2">
                {isMultipleChoice ? (
                    <div className="space-y-1.5">
                        {question.options!.map((opt, oIdx) => {
                            const isCorrect = isCorrectMatch(opt);
                            return (
                                <div
                                    key={oIdx}
                                    className={cn(
                                        "flex items-start gap-2 px-2.5 py-1.5 rounded-xl border text-xs leading-snug",
                                        isCorrect
                                            ? "bg-emerald-50 border-emerald-300 text-emerald-900 font-bold"
                                            : "bg-slate-50 border-slate-200/80 text-slate-600"
                                    )}
                                >
                                    <span className={cn(
                                        "shrink-0 w-4 h-4 rounded-md flex items-center justify-center text-[10px] font-black mt-0.5",
                                        isCorrect ? "bg-emerald-600 text-white" : "bg-slate-200 text-slate-600"
                                    )}>
                                        {optionLetters[oIdx] || oIdx + 1}
                                    </span>
                                    <span className="flex-1 break-words">{opt}</span>
                                    {isCorrect && <CheckCircle2 className="w-3.5 h-3.5 text-emerald-600 shrink-0 mt-0.5" />}
                                </div>
                            );
                        })}
                    </div>
                ) : (
                    <div className="p-2.5 bg-emerald-50 border border-emerald-200 border-l-4 border-l-emerald-500 rounded-xl">
                        <p className="text-[10px] font-extrabold uppercase tracking-wider text-emerald-700 mb-0.5">
                            Doğru Cevap
                        </p>
                        <p className="text-xs sm:text-sm font-bold text-emerald-900 break-words">
                            {question.correctAnswer}
                        </p>
                    </div>
                )}

                {question.explanation && (
                    <p className="text-[11px] text-slate-500 line-clamp-2 italic bg-slate-50 px-2.5 py-1.5 rounded-lg border border-slate-100">
                        Açıklama: {question.explanation}
                    </p>
                )}
            </CardContent>

            <CardFooter className="flex justify-between items-center gap-2 bg-slate-50/90 px-3.5 py-2.5 mt-auto border-t border-slate-200/80">
                <div className="flex items-center gap-1.5 flex-wrap">
                    <Badge variant="secondary" className="bg-white text-slate-700 border border-slate-200 text-[11px] font-bold">
                        {question.type}
                    </Badge>
                    <DropdownMenu>
                        <DropdownMenuTrigger asChild>
                            <Badge variant="outline" className={cn("cursor-pointer font-bold border text-[11px]", difficultyColors[question.difficulty || 'Orta'])}>
                                {question.difficulty || 'Orta'}
                                <ChevronDown className="w-3 h-3 ml-1 opacity-70" />
                            </Badge>
                        </DropdownMenuTrigger>
                        <DropdownMenuContent className="bg-white border-slate-200 text-slate-900 shadow-lg">
                            <DropdownMenuLabel className="text-xs text-slate-500">Zorluğu Değiştir</DropdownMenuLabel>
                            {difficultyOptions.map(difficulty => (
                                <DropdownMenuItem key={difficulty} onClick={() => onDifficultyChange(question.id, difficulty)} className="focus:bg-slate-100 cursor-pointer text-xs font-semibold">
                                    {difficulty}
                                </DropdownMenuItem>
                            ))}
                        </DropdownMenuContent>
                    </DropdownMenu>
                </div>

                <div className="flex items-center gap-1 shrink-0">
                    <Button
                        size="icon"
                        variant="ghost"
                        onClick={onDuplicate}
                        title="Kopyalayarak Yeni Soru Oluştur"
                        className="h-8 w-8 text-slate-500 hover:text-indigo-700 hover:bg-indigo-50 rounded-xl"
                    >
                        <Copy className="h-3.5 w-3.5" />
                    </Button>

                    <AlertDialog>
                        <AlertDialogTrigger asChild>
                            <Button
                                size="icon"
                                variant="ghost"
                                title="Soruyu Sil"
                                className="h-8 w-8 text-slate-500 hover:text-rose-700 hover:bg-rose-50 rounded-xl"
                            >
                                <Trash2 className="h-3.5 w-3.5" />
                            </Button>
                        </AlertDialogTrigger>
                        <AlertDialogContent className="bg-white border-slate-200 text-slate-900">
                            <AlertDialogHeader>
                                <AlertDialogTitle className="text-rose-600 font-black">Soruyu Sil?</AlertDialogTitle>
                                <AlertDialogDescription className="text-slate-600 text-sm">
                                    #{index + 1} numaralı soru kalıcı olarak silinecektir. Bu işlem geri alınamaz.
                                </AlertDialogDescription>
                            </AlertDialogHeader>
                            <AlertDialogFooter>
                                <AlertDialogCancel className="bg-white border-slate-200 text-slate-700 hover:bg-slate-50">Vazgeç</AlertDialogCancel>
                                <AlertDialogAction onClick={() => onDelete(question.id)} className="bg-rose-600 hover:bg-rose-700 text-white border-none">
                                    Evet, Sil
                                </AlertDialogAction>
                            </AlertDialogFooter>
                        </AlertDialogContent>
                    </AlertDialog>

                    <Button
                        size="sm"
                        variant="outline"
                        onClick={onEdit}
                        className="border-slate-200 bg-white text-slate-700 hover:text-indigo-700 hover:border-indigo-300 hover:bg-indigo-50 h-8 px-2.5 text-xs font-bold rounded-xl"
                    >
                        <FilePenLine className="mr-1.5 h-3.5 w-3.5" /> Düzenle
                    </Button>
                </div>
            </CardFooter>
        </Card>
    );
}

export default function ExamQuestionBankPage() {
    const { toast } = useToast();
    const [isLoading, setIsLoading] = useState(true);

    const [allData, setAllData] = useState<{ classes: SchoolClass[]; courses: EnrichedCourse[] }>({
        classes: [],
        courses: [],
    });
    const [topicCounts, setTopicCounts] = useState<Record<string, number>>({});
    const topicCountsRef = useRef<Record<string, number>>({});
    topicCountsRef.current = topicCounts;

    // Cockpit Selections
    const [selectedGrade, setSelectedGrade] = useState<string>('5');
    const [selectedCourseId, setSelectedCourseId] = useState<string>('');
    const [expandedUnitIds, setExpandedUnitIds] = useState<string[]>([]); // Varsayılan olarak kapalı!
    const [searchQuery, setSearchQuery] = useState('');
    const [filterStatus, setFilterStatus] = useState<'all' | 'has_questions' | 'missing_questions' | 'has_source' | 'missing_source'>('all');

    // Studio Workspace Modal State
    const [isStudioOpen, setIsStudioOpen] = useState(false);
    const [selectedTopicId, setSelectedTopicId] = useState<string | null>(null);
    const [selectedUnitId, setSelectedUnitId] = useState<string | null>(null);
    
    // Questions State inside Studio
    const [questions, setQuestions] = useState<Question[]>([]);
    const [isQuestionsLoading, setIsQuestionsLoading] = useState(false);
    const [searchTerm, setSearchTerm] = useState("");
    const [selectedQuestionTypes, setSelectedQuestionTypes] = useState<string[]>([]);
    const [selectedDifficulties, setSelectedDifficulties] = useState<string[]>([]);
    const [currentPage, setCurrentPage] = useState(1);
    const [itemsPerPage, setItemsPerPage] = useState(15);
    const [selectedQuestions, setSelectedQuestions] = useState<Set<string>>(new Set());
    const [isDeleting, setIsDeleting] = useState(false);
    const [isUpdatingBulkDifficulty, setIsUpdatingBulkDifficulty] = useState(false);
    const [sortBy, setSortBy] = useState<'text' | 'createdAt'>('createdAt');

    // Dialog States
    const [isEditorOpen, setIsEditorOpen] = useState(false);
    const [editingState, setEditingState] = useState<{ question: Question, index: number } | null>(null);
    const [isBulkOpen, setIsBulkOpen] = useState(false);
    const [isAIGenOpen, setIsAIGenOpen] = useState(false);
    const [isSaving, setIsSaving] = useState(false);
    const [isSyncingFiles, setIsSyncingFiles] = useState(false);

    // Source Text States
    const [topicSourceText, setTopicSourceText] = useState<string>('');
    const [isSourceTextLoading, setIsSourceTextLoading] = useState<boolean>(false);
    const [isSourceTextEditorOpen, setIsSourceTextEditorOpen] = useState<boolean>(false);
    const [isSourceTextReaderOpen, setIsSourceTextReaderOpen] = useState<boolean>(false);
    const [editableSourceText, setEditableSourceText] = useState<string>('');
    const [isSavingSourceText, setIsSavingSourceText] = useState<boolean>(false);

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

    // Başka sekmede soru/konu değişince ağacı ve açık stüdyoyu sessizce yenile.
    // Editör, toplu işlem veya kaynak metni düzenlemesi açıkken duraklat.
    useCurriculumAutoRefresh(
        async () => {
            await fetchInitialTree(true);
            if (isStudioOpen && selectedTopicId && selectedUnitId && selectedCourseId) {
                await fetchQuestionsForTopic(selectedTopicId, selectedUnitId, selectedCourseId, true);
            }
        },
        {
            enabled: !isEditorOpen && !isBulkOpen && !isAIGenOpen && !isSaving && !isDeleting && !isSyncingFiles
                && !isSourceTextEditorOpen && !isSourceTextReaderOpen && !isSavingSourceText && !isUpdatingBulkDifficulty,
        }
    );

    // Available Grades
    const availableGrades = useMemo(() => {
        const grades = new Set<string>();
        allData.classes.forEach(c => {
            const num = c.name?.replace(/[^0-9]/g, '') || (c as any).grade?.replace(/[^0-9]/g, '');
            if (num) grades.add(num);
        });
        if (grades.size === 0) return ['4', '5', '6', '7', '8'];
        return Array.from(grades).sort((a, b) => parseInt(a) - parseInt(b));
    }, [allData.classes]);

    // Courses for selected grade
    const coursesForSelectedGrade = useMemo(() => {
        return allData.courses.filter(c => {
            const cName = c.className || '';
            const g = cName.replace(/[^0-9]/g, '');
            return g === selectedGrade || c.classId === selectedGrade;
        });
    }, [allData.courses, selectedGrade]);

    // Auto-select first course when grade changes
    useEffect(() => {
        if (coursesForSelectedGrade.length > 0) {
            const currentStillExists = coursesForSelectedGrade.some(c => c.id === selectedCourseId);
            if (!currentStillExists) {
                setSelectedCourseId(coursesForSelectedGrade[0].id);
                setExpandedUnitIds([]); // Yeni ders seçildiğinde akordiyonlar kapalı başlar
            }
        } else {
            setSelectedCourseId('');
            setExpandedUnitIds([]);
        }
    }, [selectedGrade, coursesForSelectedGrade, selectedCourseId]);

    // Selected Course Object
    const selectedCourseObj = useMemo(() => {
        return allData.courses.find(c => c.id === selectedCourseId) || null;
    }, [allData.courses, selectedCourseId]);

    // Units for Selected Course (Sorted)
    const sortedUnits = useMemo(() => {
        if (!selectedCourseObj?.units) return [];
        return [...selectedCourseObj.units].sort((a, b) => compareTitles(a.title, b.title));
    }, [selectedCourseObj]);

    // Selected Unit & Topic Objects for Studio
    const activeUnitObj = useMemo(() => {
        if (!selectedCourseObj || !selectedUnitId) return null;
        return selectedCourseObj.units?.find(u => u.id === selectedUnitId) || null;
    }, [selectedCourseObj, selectedUnitId]);

    const activeTopicObj = useMemo(() => {
        if (!activeUnitObj || !selectedTopicId) return null;
        return activeUnitObj.topics?.find(t => t.id === selectedTopicId) || null;
    }, [activeUnitObj, selectedTopicId]);

    // Fetch Questions for Studio Topic
    const fetchQuestionsForTopic = useCallback(async (topicId: string, unitId: string, courseId: string, silent = false) => {
        if (!topicId) return;
        if (!silent) setIsQuestionsLoading(true);
        try {
            const qRef = query(collection(db, "questions"), where("topicId", "==", topicId));
            let fetchedQuestions: Question[] = [];

            try {
                const snap = await getDocs(qRef);
                fetchedQuestions = snap.docs.map(doc => {
                    const data = doc.data();
                    const createdAt = (data.createdAt as Timestamp)?.toDate?.()?.toISOString?.() || 
                        (typeof data.createdAt === 'string' ? data.createdAt : new Date(0).toISOString());
                    return {
                        ...data,
                        id: doc.id,
                        createdAt,
                    } as Question;
                });
            } catch (queryErr) {
                console.warn("Firestore query error:", queryErr);
            }

            if (fetchedQuestions.length === 0 && (topicCountsRef.current[topicId] || 0) > 0) {
                try {
                    const staticRes = await fetchCurriculumFresh(`/curriculum/questions/${topicId}.json`);
                    if (staticRes.ok) {
                        const staticList = await staticRes.json();
                        fetchedQuestions = staticList.map((q: any) => ({
                            ...q,
                            createdAt: q.createdAt || new Date(0).toISOString(),
                        }));
                    }
                } catch (err) {
                    console.warn("Could not load static questions:", err);
                }
            }

            setQuestions(fetchedQuestions);
            setTopicCounts(prev => ({ ...prev, [topicId]: fetchedQuestions.length }));
        } catch (error) {
            console.error("Error fetching questions for topic:", error);
            if (!silent) toast({ title: "Hata", description: "Sorular yüklenirken bir hata oluştu.", variant: "destructive" });
        } finally {
            if (!silent) setIsQuestionsLoading(false);
        }
    }, [toast]);

    // Fetch Source Text for Studio Topic
    const fetchTopicSourceText = useCallback(async (courseId: string, unitId: string, topicId: string) => {
        if (!courseId || !unitId || !topicId) {
            setTopicSourceText('');
            return;
        }
        setIsSourceTextLoading(true);
        try {
            const topicRef = doc(db, 'courses', courseId, 'units', unitId, 'topics', topicId);
            const snap = await getDoc(topicRef);
            if (snap.exists()) {
                const data = snap.data();
                setTopicSourceText(data.sourceText || '');
            } else {
                setTopicSourceText('');
            }
        } catch (err) {
            console.warn("Could not fetch topic source text:", err);
            setTopicSourceText('');
        } finally {
            setIsSourceTextLoading(false);
        }
    }, []);

    // Open Studio for Topic
    const handleOpenStudio = (unitId: string, topicId: string) => {
        setSelectedUnitId(unitId);
        setSelectedTopicId(topicId);
        setIsStudioOpen(true);
        setCurrentPage(1);
        setSelectedQuestions(new Set());
        setSearchTerm('');
        if (selectedCourseId) {
            fetchQuestionsForTopic(topicId, unitId, selectedCourseId);
            fetchTopicSourceText(selectedCourseId, unitId, topicId);
        }
    };

    // Switch topic inside Studio (Previous / Next)
    const handleStudioTopicNavigate = (direction: 'prev' | 'next') => {
        if (!activeUnitObj || !selectedTopicId) return;
        const sortedTopics = [...(activeUnitObj.topics || [])].sort((a, b) => compareTitles(a.title, b.title));
        const currentIndex = sortedTopics.findIndex(t => t.id === selectedTopicId);
        if (currentIndex === -1) return;

        const nextIndex = direction === 'next' ? currentIndex + 1 : currentIndex - 1;
        if (nextIndex >= 0 && nextIndex < sortedTopics.length) {
            const nextTopic = sortedTopics[nextIndex];
            setSelectedTopicId(nextTopic.id);
            setCurrentPage(1);
            setSelectedQuestions(new Set());
            setSearchTerm('');
            if (selectedCourseId && selectedUnitId) {
                fetchQuestionsForTopic(nextTopic.id, selectedUnitId, selectedCourseId);
                fetchTopicSourceText(selectedCourseId, selectedUnitId, nextTopic.id);
            }
        }
    };

    // Save Source Text
    const handleSaveSourceTextFromQuestions = async () => {
        if (!selectedCourseId || !selectedUnitId || !selectedTopicId) return;
        setIsSavingSourceText(true);
        try {
            const res = await saveTopicSourceText(selectedCourseId, selectedUnitId, selectedTopicId, editableSourceText);
            if (res.success) {
                invalidateClientCurriculumVersion();
                const trimmedText = editableSourceText.trim();
                setTopicSourceText(trimmedText);
                setAllData(prev => ({
                    ...prev,
                    courses: prev.courses.map((course): EnrichedCourse =>
                        course.id !== selectedCourseId
                            ? course
                            : {
                                ...course,
                                units: (course.units as EnrichedCourse['units']).map((unit): EnrichedCourse['units'][number] =>
                                    unit.id !== selectedUnitId
                                        ? { ...unit, topics: unit.topics || [] }
                                        : {
                                            ...unit,
                                            topics: (unit.topics || []).map(topic =>
                                                topic.id !== selectedTopicId
                                                    ? topic
                                                    : { ...topic, sourceText: trimmedText }
                                            ),
                                        }
                                ),
                            }
                    ),
                }));
                setIsSourceTextEditorOpen(false);
                toast({ title: "Başarılı", description: "Konu kaynak metni güncellendi." });
            } else {
                toast({ title: "Hata", description: res.error || "Kaynak metin kaydedilemedi.", variant: "destructive" });
            }
        } catch (err: any) {
            toast({ title: "Hata", description: err.message, variant: "destructive" });
        } finally {
            setIsSavingSourceText(false);
        }
    };

    // Studio Live Breakdown Stats
    const studioStats = useMemo(() => {
        return questions.reduce(
            (acc, q) => {
                acc.total++;
                if (q.difficulty === 'Kolay') acc.Kolay++;
                else if (q.difficulty === 'Zor') acc.Zor++;
                else acc.Orta++;
                if (q.type === 'Çoktan Seçmeli') acc.mc++;
                else if (q.type === 'Doğru/Yanlış') acc.tf++;
                else if (q.type === 'Boşluk Doldurma') acc.fb++;
                return acc;
            },
            { total: 0, Kolay: 0, Orta: 0, Zor: 0, mc: 0, tf: 0, fb: 0 }
        );
    }, [questions]);

    // Filtered Questions inside Studio
    const filteredQuestions = useMemo(() => {
        let temp = questions;
        if (searchTerm) {
            const lower = searchTerm.toLowerCase();
            temp = temp.filter(q =>
                (q.text || '').toLowerCase().includes(lower) ||
                (q.correctAnswer || '').toLowerCase().includes(lower)
            );
        }
        if (selectedQuestionTypes.length > 0) {
            temp = temp.filter(q => selectedQuestionTypes.includes(q.type));
        }
        if (selectedDifficulties.length > 0) {
            temp = temp.filter(q => Boolean(q.difficulty && selectedDifficulties.includes(q.difficulty)));
        }
        return [...temp].sort((a, b) => {
            if (sortBy === 'text') {
                return (a.text || '').localeCompare(b.text || '', 'tr');
            } else {
                const dateA = a.createdAt ? new Date(a.createdAt).getTime() : 0;
                const dateB = b.createdAt ? new Date(b.createdAt).getTime() : 0;
                return dateB - dateA;
            }
        });
    }, [questions, searchTerm, selectedQuestionTypes, selectedDifficulties, sortBy]);

    const effectiveItemsPerPage = itemsPerPage === 0 ? Math.max(1, filteredQuestions.length) : itemsPerPage;
    const totalPages = Math.ceil(filteredQuestions.length / effectiveItemsPerPage);
    const paginatedQuestions = useMemo(() => {
        const start = (currentPage - 1) * effectiveItemsPerPage;
        return filteredQuestions.slice(start, start + effectiveItemsPerPage);
    }, [filteredQuestions, currentPage, effectiveItemsPerPage]);

    // Question Actions
    const handleOpenEditor = (question: Partial<Question> | null, index: number = -1, overrideUnitId?: string, overrideTopicId?: string) => {
        const targetUnit = overrideUnitId ? sortedUnits.find(u => u.id === overrideUnitId) : activeUnitObj;
        const targetTopic = overrideTopicId
            ? targetUnit?.topics?.find(t => t.id === overrideTopicId)
            : activeTopicObj;
        if (!selectedCourseObj || !targetUnit || !targetTopic) return;
        const questionContext = {
            classId: selectedCourseObj.classId || '',
            className: selectedCourseObj.className || '',
            courseId: selectedCourseObj.id,
            unitId: targetUnit.id,
            topicId: targetTopic.id,
            topic: targetTopic.title,
        };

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

    const handleSyncAllFiles = async () => {
        setIsSyncingFiles(true);
        const res = await syncAllQuestionBankFiles();
        if (res.success && res.counts) {
            invalidateClientCurriculumVersion();
            setTopicCounts(res.counts);
            toast({
                title: "Dosyalar Senkronize Edildi",
                description: `${res.syncedTopics} konu ve ${res.totalQuestions} soru dosyalarla birebir eşitlendi.`,
            });
        } else {
            toast({ title: "Senkronizasyon Hatası", description: res.error, variant: "destructive" });
        }
        setIsSyncingFiles(false);
    };

    const handleSaveQuestion = async (questionToSave: Question): Promise<Question | null> => {
        if (!questionToSave) return null;
        setIsSaving(true);
        const result = await saveQuestion(questionToSave);

        if (result.success && result.question) {
            invalidateClientCurriculumVersion();
            toast({
                title: "Başarılı",
                description: result.synced ? "Soru kaydedildi ve dosyalar anında güncellendi." : "Soru kaydedildi.",
            });
            const savedQ = result.question as Question;
            const belongsToOpenTopic = !selectedTopicId || !savedQ.topicId || savedQ.topicId === selectedTopicId;

            setQuestions(prev => {
                if (!belongsToOpenTopic) {
                    return prev.filter(q => q.id !== savedQ.id);
                }
                const exists = prev.some(q => q.id === savedQ.id);
                if (exists) return prev.map(q => q.id === savedQ.id ? savedQ : q);
                return [savedQ, ...prev];
            });

            const countTopicId = savedQ.topicId || questionToSave.topicId || selectedTopicId;
            if (countTopicId) {
                setTopicCounts(prev => ({
                    ...prev,
                    [countTopicId]: typeof result.topicCount === 'number'
                        ? result.topicCount
                        : (prev[countTopicId] || 0) + (questionToSave.id?.startsWith('new-') ? 1 : 0)
                }));
            }
            if (!belongsToOpenTopic && selectedTopicId) {
                setTopicCounts(prev => ({
                    ...prev,
                    [selectedTopicId]: Math.max(0, (prev[selectedTopicId] || 0) - 1)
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
        if (!savedData) return;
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
            if (selectedTopicId && selectedUnitId && selectedCourseId) {
                fetchQuestionsForTopic(selectedTopicId, selectedUnitId, selectedCourseId);
            }
        } else {
            toast({ title: "Başarılı", description: "Zorluk seviyesi güncellendi." });
        }
    };

    const handleSelectQuestion = (questionId: string) => {
        setSelectedQuestions(prev => {
            const next = new Set(prev);
            if (next.has(questionId)) next.delete(questionId);
            else next.add(questionId);
            return next;
        });
    };

    const handleSelectAllOnPage = () => {
        const allOnPageIds = paginatedQuestions.map(q => q.id);
        const currentSelection = new Set(selectedQuestions);
        const allSelected = paginatedQuestions.length > 0 && allOnPageIds.every(id => currentSelection.has(id));

        if (allSelected) {
            allOnPageIds.forEach(id => currentSelection.delete(id));
        } else {
            allOnPageIds.forEach(id => currentSelection.add(id));
        }
        setSelectedQuestions(currentSelection);
    };

    const handleBulkDelete = async () => {
        setIsDeleting(true);
        const idsToDelete = Array.from(selectedQuestions);
        const result = await deleteBulkQuestions(idsToDelete, selectedTopicId);
        if (result.success) {
            invalidateClientCurriculumVersion();
            toast({
                title: "Başarılı",
                description: result.synced
                    ? `${result.count} soru silindi ve dosyalar anında güncellendi.`
                    : `${result.count} soru silindi.`,
            });
            setQuestions(prev => prev.filter(q => !selectedQuestions.has(q.id)));
            if (result.topicCounts) {
                setTopicCounts(prev => ({ ...prev, ...result.topicCounts }));
            } else if (selectedTopicId) {
                setTopicCounts(prev => ({
                    ...prev,
                    [selectedTopicId]: Math.max(0, (prev[selectedTopicId] || 0) - idsToDelete.length)
                }));
            }
            setSelectedQuestions(new Set());
        } else {
            toast({ title: "Hata", description: result.error, variant: "destructive" });
        }
        setIsDeleting(false);
    };

    const handleBulkDifficultyChange = async (difficulty: Question['difficulty']) => {
        if (selectedQuestions.size === 0) return;
        setIsUpdatingBulkDifficulty(true);
        const idsToUpdate = Array.from(selectedQuestions);
        setQuestions(prev => prev.map(q => selectedQuestions.has(q.id) ? { ...q, difficulty } : q));
        const result = await bulkUpdateQuestionDifficulty(idsToUpdate, difficulty, selectedTopicId);
        if (result.success) {
            toast({ title: "Başarılı", description: `${result.count} sorunun zorluğu "${difficulty}" olarak güncellendi.` });
            setSelectedQuestions(new Set());
        } else {
            toast({ title: "Hata", description: result.error, variant: "destructive" });
            if (selectedTopicId && selectedUnitId && selectedCourseId) {
                fetchQuestionsForTopic(selectedTopicId, selectedUnitId, selectedCourseId);
            }
        }
        setIsUpdatingBulkDifficulty(false);
    };

    const handleDeleteSingleQuestion = async (questionId: string) => {
        const result = await deleteBulkQuestions([questionId], selectedTopicId);
        if (result.success) {
            invalidateClientCurriculumVersion();
            toast({
                title: "Başarılı",
                description: result.synced ? "Soru silindi ve dosyalar anında güncellendi." : "Soru silindi.",
            });
            setQuestions(prev => prev.filter(q => q.id !== questionId));
            if (result.topicCounts) {
                setTopicCounts(prev => ({ ...prev, ...result.topicCounts }));
            } else if (selectedTopicId) {
                setTopicCounts(prev => ({
                    ...prev,
                    [selectedTopicId]: Math.max(0, (prev[selectedTopicId] || 0) - 1)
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

    // AI Generation Context for Studio
    const aiGenerationContext = useMemo(() => {
        if (!selectedCourseObj || !activeUnitObj || !activeTopicObj) return null;
        return {
            selection: {
                classId: selectedCourseObj.classId || '',
                courseId: selectedCourseObj.id,
                unitId: activeUnitObj.id,
                topicId: activeTopicObj.id,
            },
            selectionNames: {
                className: selectedCourseObj.className || '',
                courseName: selectedCourseObj.title,
                unitName: activeUnitObj.title,
                topicName: activeTopicObj.title,
            },
            sourceText: topicSourceText || activeTopicObj.sourceText || '',
            isLoadingSourceText: isSourceTextLoading,
        };
    }, [selectedCourseObj, activeUnitObj, activeTopicObj, topicSourceText, isSourceTextLoading]);

    // Total Stats for Selected Course
    const courseStats = useMemo(() => {
        let totalTopics = 0;
        let totalQuestions = 0;
        let topicsWithQuestions = 0;

        for (const u of sortedUnits) {
            for (const t of u.topics || []) {
                totalTopics++;
                const count = topicCounts[t.id] || 0;
                totalQuestions += count;
                if (count > 0) topicsWithQuestions++;
            }
        }
        return {
            totalUnits: sortedUnits.length,
            totalTopics,
            totalQuestions,
            topicsWithQuestions,
        };
    }, [sortedUnits, topicCounts]);

    // Accordion Toggle: Open All / Close All
    const handleToggleAllUnits = () => {
        if (expandedUnitIds.length === sortedUnits.length) {
            setExpandedUnitIds([]);
        } else {
            setExpandedUnitIds(sortedUnits.map(u => u.id));
        }
    };

    // Filtering topics in units
    const filteredUnitsWithTopics = useMemo(() => {
        return sortedUnits.map(unit => {
            let topics = [...(unit.topics || [])].sort((a, b) => compareTitles(a.title, b.title));
            if (searchQuery.trim()) {
                const q = searchQuery.toLowerCase();
                topics = topics.filter(t => 
                    t.title.toLowerCase().includes(q) || 
                    unit.title.toLowerCase().includes(q)
                );
            }
            if (filterStatus === 'has_questions') {
                topics = topics.filter(t => (topicCounts[t.id] || 0) > 0);
            } else if (filterStatus === 'missing_questions') {
                topics = topics.filter(t => (topicCounts[t.id] || 0) === 0);
            } else if (filterStatus === 'has_source') {
                topics = topics.filter(t => Boolean(t.sourceText && t.sourceText.trim().length > 0));
            } else if (filterStatus === 'missing_source') {
                topics = topics.filter(t => !t.sourceText || t.sourceText.trim().length === 0);
            }
            return {
                ...unit,
                filteredTopics: topics,
                totalQuestionsInUnit: (unit.topics || []).reduce((acc, t) => acc + (topicCounts[t.id] || 0), 0)
            };
        }).filter(unit => unit.filteredTopics.length > 0 || !searchQuery.trim());
    }, [sortedUnits, searchQuery, filterStatus, topicCounts]);

    return (
        <TeacherShell
            title="Soru Bankası"
            subtitle="Ünite ve konu hiyerarşisinde tüm soruları inceleyin, düzenleyin ve yapay zeka ile üretin."
            badge="İÇERİK YÖNETİMİ MODU"
            icon={<FilePenLine className="h-6 w-6 text-amber-600" />}
        >
            <div className="space-y-6">

                {/* ═══ 2. SINIF SEÇİCİ BAR ═══ */}
                <div className="p-2.5 rounded-2xl bg-white/95 border border-slate-200 shadow-sm flex items-center gap-2 overflow-x-auto">
                    <span className="text-xs font-bold text-slate-500 uppercase tracking-wider pl-2 pr-1 hidden sm:inline-flex items-center gap-1.5">
                        <Users className="w-3.5 h-3.5 text-indigo-600" /> Sınıf:
                    </span>
                    {availableGrades.map(grade => {
                        const isSelected = selectedGrade === grade;
                        return (
                            <button
                                key={grade}
                                type="button"
                                onClick={() => setSelectedGrade(grade)}
                                className={cn(
                                    "px-4 py-2 rounded-xl text-xs font-black transition-all duration-200 border whitespace-nowrap flex items-center gap-2",
                                    isSelected
                                        ? "bg-indigo-600 text-white border-indigo-600 shadow-sm"
                                        : "bg-slate-50 text-slate-600 border-slate-200 hover:bg-white hover:text-slate-900"
                                )}
                            >
                                <span className="w-2 h-2 rounded-full bg-current opacity-70" />
                                {grade}. Sınıf
                            </button>
                        );
                    })}
                </div>

                {/* ═══ 3. DERS SEÇİCİ BAR ═══ */}
                {coursesForSelectedGrade.length > 0 && (
                    <div className="flex items-center gap-2 overflow-x-auto pb-1">
                        <span className="text-xs font-bold text-slate-500 uppercase tracking-wider pr-2 hidden sm:inline-flex items-center gap-1.5">
                            <Book className="w-3.5 h-3.5 text-purple-600" /> Ders:
                        </span>
                        {coursesForSelectedGrade.map((course) => {
                            const isSelected = selectedCourseId === course.id;
                            return (
                                <button
                                    key={course.id}
                                    type="button"
                                    onClick={() => {
                                        setSelectedCourseId(course.id);
                                        setExpandedUnitIds([]);
                                    }}
                                    className={cn(
                                        "px-4 py-2 rounded-xl text-xs font-bold transition-all duration-200 border whitespace-nowrap shadow-sm",
                                        isSelected
                                            ? "bg-amber-500 text-white border-amber-500"
                                            : "bg-white text-slate-700 border-slate-200 hover:border-amber-300"
                                    )}
                                >
                                    {course.title}
                                </button>
                            );
                        })}
                    </div>
                )}

                {/* ═══ 4. ARAMA, FİLTRE VE İSTATİSTİK ÇUBUĞU ═══ */}
                <div className="p-4 rounded-2xl bg-white/95 border border-slate-200 shadow-sm flex flex-col md:flex-row items-center justify-between gap-4">
                    <div className="relative flex-grow w-full md:max-w-md">
                        <Search className="absolute left-3.5 top-1/2 -translate-y-1/2 h-4 w-4 text-slate-400" />
                        <Input
                            placeholder="Konu veya ünite başlığında ara..."
                            value={searchQuery}
                            onChange={e => setSearchQuery(e.target.value)}
                            className="pl-10 bg-white border-slate-200 text-slate-900 focus:border-amber-400 h-10 w-full text-xs rounded-xl"
                        />
                        {searchQuery && (
                            <button
                                onClick={() => setSearchQuery('')}
                                className="absolute right-3 top-1/2 -translate-y-1/2 text-slate-400 hover:text-slate-700"
                            >
                                <X className="w-3.5 h-3.5" />
                            </button>
                        )}
                    </div>

                    <div className="flex flex-wrap items-center gap-2 w-full md:w-auto justify-between md:justify-end">
                        <Select value={filterStatus} onValueChange={(val: any) => setFilterStatus(val)}>
                            <SelectTrigger className="w-[170px] bg-white border-slate-200 text-slate-700 text-xs h-10 rounded-xl">
                                <SelectValue placeholder="Durum Filtresi" />
                            </SelectTrigger>
                            <SelectContent className="bg-white border-slate-200 text-slate-900 text-xs">
                                <SelectItem value="all">Tüm Konular</SelectItem>
                                <SelectItem value="has_questions">Sorusu Olanlar</SelectItem>
                                <SelectItem value="missing_questions">Sorusu Olmayanlar</SelectItem>
                                <SelectItem value="has_source">Kaynak Metni Olanlar</SelectItem>
                                <SelectItem value="missing_source">Kaynak Metni Olmayanlar</SelectItem>
                            </SelectContent>
                        </Select>

                        <Button
                            variant="outline"
                            size="sm"
                            onClick={handleToggleAllUnits}
                            className="border-slate-200 text-slate-700 hover:bg-slate-50 bg-white h-10 px-3.5 rounded-xl text-xs font-bold"
                        >
                            <Layers className="w-3.5 h-3.5 mr-1.5 text-amber-500" />
                            {expandedUnitIds.length === sortedUnits.length ? "Tümünü Kapat" : "Tümünü Aç"}
                        </Button>

                        <Button
                            variant="outline"
                            size="sm"
                            onClick={handleSyncAllFiles}
                            disabled={isSyncingFiles}
                            title="Veritabanı ve statik JSON soru dosyalarını tek tıkla eşitle"
                            className="border-teal-200 text-teal-700 hover:bg-teal-50 bg-white h-10 px-3.5 rounded-xl text-xs font-bold"
                        >
                            <RefreshCw className={cn("w-3.5 h-3.5 mr-1.5 text-teal-600", isSyncingFiles && "animate-spin")} />
                            {isSyncingFiles ? "Eşitleniyor..." : "Dosyalarla Eşitle"}
                        </Button>

                        <div className="flex items-center gap-2 pl-2 border-l border-slate-200 flex-wrap">
                            <Badge variant="outline" className="bg-amber-50 border-amber-200 text-amber-800 text-xs px-2.5 py-1 font-bold">
                                <span className="font-black mr-1">{courseStats.totalQuestions}</span> Soru
                            </Badge>
                            <Badge variant="outline" className="bg-emerald-50 border-emerald-200 text-emerald-800 text-xs px-2.5 py-1 font-bold">
                                <span className="font-black mr-1">{courseStats.topicsWithQuestions}/{courseStats.totalTopics}</span> Hazır Konu
                            </Badge>
                        </div>
                    </div>
                </div>

                {/* ═══ 5. ÜNİTELER VE KONULAR (AKORDİYON MİMARİSİ - BAŞLANGIÇTA KAPALI) ═══ */}
                {isLoading ? (
                    <div className="flex flex-col items-center justify-center py-24 gap-3 bg-white rounded-3xl border-2 border-slate-200 shadow-sm">
                        <Loader2 className="w-8 h-8 text-amber-500 animate-spin" />
                        <span className="text-xs text-slate-600 font-semibold">Müfredat ve soru sayıları yükleniyor...</span>
                    </div>
                ) : filteredUnitsWithTopics.length === 0 ? (
                    <div className="flex flex-col items-center justify-center py-20 text-slate-500 border-2 border-dashed border-slate-300 rounded-3xl bg-white/80">
                        <Search className="h-10 w-10 mb-3 text-slate-400" />
                        <p className="text-sm font-bold text-slate-800">Bu kriterlere uygun ünite veya konu bulunamadı.</p>
                        <p className="text-xs text-slate-500 mt-1">Arama terimini değiştirmeyi veya filtreleri sıfırlamayı deneyin.</p>
                    </div>
                ) : (
                    <Accordion
                        type="multiple"
                        value={expandedUnitIds}
                        onValueChange={setExpandedUnitIds}
                        className="space-y-4"
                    >
                        {filteredUnitsWithTopics.map((unit, uIdx) => {
                            const readyTopicCount = unit.filteredTopics.filter(t => (topicCounts[t.id] || 0) > 0).length;
                            return (
                                <AccordionItem
                                    key={unit.id}
                                    value={unit.id}
                                    className="bg-white border-2 border-slate-200 border-b-[4px] rounded-2xl overflow-hidden shadow-sm transition-all"
                                >
                                    <AccordionTrigger className="px-5 py-4 hover:no-underline hover:bg-slate-50/80 transition-colors">
                                        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 w-full pr-4 text-left">
                                            <div className="flex items-center gap-3">
                                                <div className="w-9 h-9 rounded-xl bg-amber-50 border-2 border-amber-200 flex items-center justify-center text-amber-700 font-black text-sm shrink-0">
                                                    {uIdx + 1}
                                                </div>
                                                <div>
                                                    <h3 className="font-black text-sm sm:text-base text-slate-900 tracking-tight">
                                                        {unit.title}
                                                    </h3>
                                                    <div className="flex items-center gap-2 mt-0.5 flex-wrap">
                                                        <span className="text-[11px] text-slate-500 font-semibold">
                                                            {unit.filteredTopics.length} Konu
                                                        </span>
                                                        <span className="text-[11px] text-slate-300">•</span>
                                                        <span className="text-[11px] text-emerald-700 font-bold">
                                                            {readyTopicCount}/{unit.filteredTopics.length} Konuda Soru Var
                                                        </span>
                                                    </div>
                                                </div>
                                            </div>

                                            <div className="flex items-center gap-2 self-start sm:self-center">
                                                <Badge
                                                    variant="outline"
                                                    className={cn(
                                                        "text-xs font-extrabold px-2.5 py-0.5",
                                                        unit.totalQuestionsInUnit > 0
                                                            ? "bg-amber-50 border-amber-200 text-amber-800"
                                                            : "bg-slate-50 border-slate-200 text-slate-500"
                                                    )}
                                                >
                                                    {unit.totalQuestionsInUnit > 0 ? `${unit.totalQuestionsInUnit} Soru` : 'Soru Yok'}
                                                </Badge>
                                            </div>
                                        </div>
                                    </AccordionTrigger>

                                    <AccordionContent className="px-5 pb-5 pt-3 border-t border-slate-100 bg-[#f8faff]">
                                        {/* Konu Kartları Izgarası */}
                                        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4 gap-3.5 mt-1">
                                            {unit.filteredTopics.map((topic, tIdx) => {
                                                const questionCount = topicCounts[topic.id] || 0;
                                                const hasSource = Boolean(topic.sourceText && topic.sourceText.trim().length > 0);

                                                return (
                                                    <div
                                                        key={topic.id}
                                                        className="group p-4 rounded-2xl bg-white border-2 border-slate-200 border-b-[4px] hover:border-amber-300 transition-all duration-200 hover:shadow-md flex flex-col justify-between gap-3 relative overflow-hidden"
                                                    >
                                                        <div className="space-y-2.5">
                                                            <div className="flex items-start justify-between gap-2">
                                                                <span className="inline-flex items-center px-2 py-0.5 rounded-lg bg-indigo-50 border border-indigo-200 text-[11px] font-black text-indigo-700">
                                                                    #{tIdx + 1}
                                                                </span>
                                                                <div className="flex items-center gap-1.5 flex-wrap justify-end">
                                                                    {questionCount > 0 ? (
                                                                        <Badge className="bg-emerald-50 text-emerald-700 border border-emerald-200 text-[10px] font-extrabold">
                                                                            {questionCount} Soru
                                                                        </Badge>
                                                                    ) : (
                                                                        <Badge variant="outline" className="bg-amber-50 text-amber-700 border-amber-200 text-[10px] font-bold">
                                                                            Soru Yok
                                                                        </Badge>
                                                                    )}
                                                                    <button
                                                                        type="button"
                                                                        onClick={() => {
                                                                            setSelectedUnitId(unit.id);
                                                                            setSelectedTopicId(topic.id);
                                                                            if (selectedCourseId) {
                                                                                fetchTopicSourceText(selectedCourseId, unit.id, topic.id);
                                                                            }
                                                                            if (hasSource) {
                                                                                setTopicSourceText(topic.sourceText || '');
                                                                                setIsSourceTextReaderOpen(true);
                                                                            } else {
                                                                                setEditableSourceText('');
                                                                                setIsSourceTextEditorOpen(true);
                                                                            }
                                                                        }}
                                                                        title={hasSource ? "Kaynak Metni İncele" : "Kaynak Metin Ekle"}
                                                                        className={cn(
                                                                            "inline-flex items-center rounded-full border px-2 py-0.5 text-[10px] font-bold transition-colors",
                                                                            hasSource
                                                                                ? "bg-teal-50 text-teal-700 border-teal-200 hover:bg-teal-100"
                                                                                : "bg-slate-50 text-slate-500 border-slate-200 hover:bg-slate-100 hover:text-slate-700"
                                                                        )}
                                                                    >
                                                                        {hasSource ? "Metin Var" : "+ Metin"}
                                                                    </button>
                                                                </div>
                                                            </div>

                                                            <h4 className="font-bold text-xs sm:text-sm text-slate-900 line-clamp-2 leading-snug group-hover:text-indigo-700 transition-colors">
                                                                {topic.title}
                                                            </h4>
                                                        </div>

                                                        {/* Kart Aksiyon Butonları */}
                                                        <div className="pt-2.5 border-t border-slate-100 flex items-center gap-1.5">
                                                            <Button
                                                                size="sm"
                                                                onClick={() => handleOpenStudio(unit.id, topic.id)}
                                                                className="flex-1 bg-amber-500 hover:bg-amber-600 text-white font-black text-xs h-8.5 rounded-xl shadow-sm"
                                                            >
                                                                <FilePenLine className="w-3.5 h-3.5 mr-1" />
                                                                Soruları Yönet
                                                            </Button>
                                                            <Button
                                                                size="sm"
                                                                variant="outline"
                                                                onClick={() => {
                                                                    setSelectedUnitId(unit.id);
                                                                    setSelectedTopicId(topic.id);
                                                                    if (selectedCourseId) {
                                                                        fetchTopicSourceText(selectedCourseId, unit.id, topic.id);
                                                                    }
                                                                    setIsAIGenOpen(true);
                                                                }}
                                                                title="Yapay Zeka ile Soru Üret"
                                                                className="h-8.5 w-8.5 p-0 border-purple-200 bg-purple-50 text-purple-700 hover:bg-purple-100 hover:border-purple-300 rounded-xl"
                                                            >
                                                                <Sparkles className="w-3.5 h-3.5" />
                                                            </Button>
                                                            <Button
                                                                size="sm"
                                                                variant="outline"
                                                                onClick={() => {
                                                                    setSelectedUnitId(unit.id);
                                                                    setSelectedTopicId(topic.id);
                                                                    handleOpenEditor(null, -1, unit.id, topic.id);
                                                                }}
                                                                title="Hızlı Yeni Soru Ekle"
                                                                className="h-8.5 w-8.5 p-0 border-emerald-200 bg-emerald-50 text-emerald-700 hover:bg-emerald-100 hover:border-emerald-300 rounded-xl"
                                                            >
                                                                <PlusCircle className="w-3.5 h-3.5" />
                                                            </Button>
                                                        </div>
                                                    </div>
                                                );
                                            })}
                                        </div>
                                    </AccordionContent>
                                </AccordionItem>
                            );
                        })}
                    </Accordion>
                )}

            </div>

            {/* ═════════════════════════════════════════════════════════════════ */}
            {/* ═══ 6. TAM EKRAN SORU STÜDYOSU ÇALIŞMA MASASI (STUDIO MODAL) ═══ */}
            {/* ═════════════════════════════════════════════════════════════════ */}
            <Dialog open={isStudioOpen} onOpenChange={setIsStudioOpen}>
                <DialogContent className="max-w-7xl w-[96vw] h-[92vh] bg-[#f8faff] border-2 border-slate-200 text-slate-900 flex flex-col p-0 overflow-hidden shadow-2xl rounded-3xl">
                    
                    {/* Modal Üst Başlık & Konu Geçiş Navigasyonu */}
                    <div className="px-5 sm:px-6 py-4 pr-12 border-b border-slate-200 bg-white flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                        <div className="flex items-center gap-3 min-w-0">
                            <div className="p-2.5 bg-amber-50 rounded-xl border border-amber-200 text-amber-600 shrink-0">
                                <FilePenLine className="w-5 h-5" />
                            </div>
                            <div className="min-w-0">
                                <div className="flex items-center gap-2 flex-wrap">
                                    <Badge className="bg-indigo-50 text-indigo-700 border border-indigo-200 text-[10px] font-bold">
                                        {selectedGrade}. Sınıf
                                    </Badge>
                                    <span className="text-xs text-slate-400">›</span>
                                    <span className="text-xs text-slate-600 font-semibold truncate">
                                        {selectedCourseObj?.title}
                                    </span>
                                    <span className="text-xs text-slate-400">›</span>
                                    <span className="text-xs text-amber-700 font-semibold truncate">
                                        {activeUnitObj?.title}
                                    </span>
                                </div>
                                <DialogTitle className="text-base sm:text-lg font-black text-slate-900 truncate mt-0.5">
                                    {activeTopicObj?.title || "Soru Bankası Stüdyosu"}
                                </DialogTitle>
                                <DialogDescription className="sr-only">
                                    {activeTopicObj?.title || "Seçilen konu"} soruları yönetim masası
                                </DialogDescription>
                            </div>
                        </div>

                        {/* Önceki / Sonraki Konu Navigasyonu */}
                        <div className="flex items-center gap-2 shrink-0">
                            <Button
                                size="sm"
                                variant="outline"
                                onClick={() => handleStudioTopicNavigate('prev')}
                                className="h-8 px-2.5 border-slate-200 text-slate-700 hover:text-slate-900 hover:bg-slate-50 bg-white rounded-xl text-xs font-bold"
                            >
                                <ChevronLeft className="w-4 h-4 mr-1" /> Önceki Konu
                            </Button>
                            <Button
                                size="sm"
                                variant="outline"
                                onClick={() => handleStudioTopicNavigate('next')}
                                className="h-8 px-2.5 border-slate-200 text-slate-700 hover:text-slate-900 hover:bg-slate-50 bg-white rounded-xl text-xs font-bold"
                            >
                                Sonraki Konu <ChevronRight className="w-4 h-4 ml-1" />
                            </Button>
                        </div>
                    </div>

                    {/* Modal Gövdesi */}
                    <div className="flex-1 overflow-y-auto p-4 sm:p-6 space-y-4 bg-[#f8faff]">

                        {/* ══ KAYNAK METİN BİLGİ BARI ══ */}
                        <div className="p-3.5 rounded-2xl bg-gradient-to-r from-teal-50/90 via-white to-indigo-50/70 border border-teal-200 flex flex-col sm:flex-row items-start sm:items-center justify-between gap-3 shadow-sm">
                            <div className="flex items-center gap-3">
                                <div className="p-2 rounded-xl bg-teal-100 text-teal-700 border border-teal-200">
                                    <BookOpen className="h-4 w-4" />
                                </div>
                                <div>
                                    <div className="flex items-center gap-2">
                                        <span className="text-xs font-extrabold text-teal-800 uppercase tracking-wider">Konu Kaynak Metni</span>
                                        {topicSourceText ? (
                                            <Badge className="bg-emerald-50 text-emerald-700 border border-emerald-200 text-[10px] font-bold">
                                                {topicSourceText.split(/\s+/).filter(Boolean).length} kelime
                                            </Badge>
                                        ) : (
                                            <Badge variant="outline" className="bg-amber-50 text-amber-700 border-amber-200 text-[10px] font-bold">
                                                Metin Yok
                                            </Badge>
                                        )}
                                    </div>
                                    <p className="text-xs text-slate-600 line-clamp-1 max-w-xl mt-0.5">
                                        {topicSourceText || 'Bu konuya ait kaynak metin bulunmuyor. AI soru üretimi için metin ekleyebilirsiniz.'}
                                    </p>
                                </div>
                            </div>

                            <div className="flex items-center gap-2 self-end sm:self-center">
                                {topicSourceText && (
                                    <Button
                                        size="sm"
                                        variant="ghost"
                                        onClick={() => setIsSourceTextReaderOpen(true)}
                                        className="h-8 px-3 text-xs text-teal-700 hover:text-teal-900 hover:bg-teal-100/70 font-bold rounded-xl"
                                    >
                                        <Eye className="w-3.5 h-3.5 mr-1" /> İncele
                                    </Button>
                                )}
                                <Button
                                    size="sm"
                                    variant="outline"
                                    onClick={() => {
                                        setEditableSourceText(topicSourceText);
                                        setIsSourceTextEditorOpen(true);
                                    }}
                                    className="h-8 px-3 text-xs border-teal-200 bg-white text-teal-700 hover:bg-teal-50 hover:border-teal-300 font-bold rounded-xl"
                                >
                                    <FilePenLine className="w-3.5 h-3.5 mr-1" /> {topicSourceText ? 'Düzenle' : '+ Metin Ekle'}
                                </Button>
                            </div>
                        </div>

                        {/* ══ HIZLI İSTATİSTİK & ZORLUK FİLTRE ŞERİDİ ══ */}
                        {!isQuestionsLoading && studioStats.total > 0 && (
                            <div className="flex flex-wrap items-center justify-between gap-2 px-1">
                                <div className="flex flex-wrap items-center gap-1.5">
                                    <button
                                        type="button"
                                        onClick={() => { setSelectedDifficulties([]); setCurrentPage(1); }}
                                        className={cn(
                                            "px-3 py-1 rounded-full text-xs font-bold border transition-all",
                                            selectedDifficulties.length === 0
                                                ? "bg-slate-900 text-white border-slate-900 shadow-sm"
                                                : "bg-white text-slate-700 border-slate-200 hover:bg-slate-50"
                                        )}
                                    >
                                        Tümü ({studioStats.total})
                                    </button>
                                    {([
                                        { key: 'Kolay' as const, count: studioStats.Kolay, activeClass: 'bg-emerald-600 text-white border-emerald-600', idleClass: 'bg-emerald-50 text-emerald-700 border-emerald-200 hover:bg-emerald-100' },
                                        { key: 'Orta' as const, count: studioStats.Orta, activeClass: 'bg-amber-500 text-white border-amber-500', idleClass: 'bg-amber-50 text-amber-700 border-amber-200 hover:bg-amber-100' },
                                        { key: 'Zor' as const, count: studioStats.Zor, activeClass: 'bg-rose-600 text-white border-rose-600', idleClass: 'bg-rose-50 text-rose-700 border-rose-200 hover:bg-rose-100' },
                                    ]).map(item => {
                                        const isActive = selectedDifficulties.includes(item.key);
                                        return (
                                            <button
                                                key={item.key}
                                                type="button"
                                                onClick={() => {
                                                    setSelectedDifficulties(prev =>
                                                        prev.includes(item.key)
                                                            ? prev.filter(d => d !== item.key)
                                                            : [...prev, item.key]
                                                    );
                                                    setCurrentPage(1);
                                                }}
                                                className={cn(
                                                    "px-3 py-1 rounded-full text-xs font-bold border transition-all",
                                                    isActive ? item.activeClass : item.idleClass
                                                )}
                                            >
                                                {item.key}: {item.count}
                                            </button>
                                        );
                                    })}
                                </div>

                                <div className="flex items-center gap-2 text-[11px] font-semibold text-slate-500">
                                    <span>Test: {studioStats.mc}</span>
                                    <span>•</span>
                                    <span>D/Y: {studioStats.tf}</span>
                                    <span>•</span>
                                    <span>Boşluk: {studioStats.fb}</span>
                                    {(searchTerm || selectedDifficulties.length > 0 || selectedQuestionTypes.length > 0) && (
                                        <Button
                                            type="button"
                                            size="sm"
                                            variant="ghost"
                                            onClick={() => {
                                                setSearchTerm('');
                                                setSelectedDifficulties([]);
                                                setSelectedQuestionTypes([]);
                                                setCurrentPage(1);
                                            }}
                                            className="h-6 px-2 text-[11px] text-rose-600 hover:text-rose-700 hover:bg-rose-50 font-bold"
                                        >
                                            <X className="w-3 h-3 mr-1" /> Filtreleri Temizle
                                        </Button>
                                    )}
                                </div>
                            </div>
                        )}

                        {/* ══ ARAMA, FİLTRE VE AKSİYONLAR ARAÇ ÇUBUĞU ══ */}
                        <div className="flex flex-col xl:flex-row items-center gap-3 p-3.5 rounded-2xl bg-white border-2 border-slate-200 shadow-sm">
                            <div className="relative flex-grow w-full">
                                <Search className="absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4 text-slate-400" />
                                <Input 
                                    placeholder="Soru metni veya doğru cevapta ara..."
                                    value={searchTerm}
                                    onChange={(e) => { setSearchTerm(e.target.value); setCurrentPage(1); }}
                                    className="pl-9 pr-8 bg-slate-50 border-slate-200 text-slate-900 focus:bg-white focus:border-amber-400 h-9 w-full text-xs rounded-xl"
                                />
                                {searchTerm && (
                                    <button
                                        type="button"
                                        onClick={() => { setSearchTerm(''); setCurrentPage(1); }}
                                        className="absolute right-2.5 top-1/2 -translate-y-1/2 text-slate-400 hover:text-slate-700"
                                    >
                                        <X className="w-3.5 h-3.5" />
                                    </button>
                                )}
                            </div>

                            <div className="flex flex-wrap items-center gap-2 w-full xl:w-auto justify-between xl:justify-end">
                                <DropdownMenu>
                                    <DropdownMenuTrigger asChild>
                                        <Button variant="outline" size="sm" className="border-slate-200 text-slate-700 hover:text-slate-900 bg-white text-xs h-9 rounded-xl font-semibold">
                                            <Filter className="mr-1.5 h-3.5 w-3.5 text-indigo-600"/>
                                            Zorluk {selectedDifficulties.length > 0 && `(${selectedDifficulties.length})`}
                                            <ChevronDown className="ml-1 h-3.5 w-3.5 opacity-60" />
                                        </Button>
                                    </DropdownMenuTrigger>
                                    <DropdownMenuContent className="bg-white border-slate-200 text-slate-900 text-xs shadow-lg">
                                        {difficultyOptions.map(option => (
                                            <DropdownMenuCheckboxItem
                                                key={option}
                                                checked={selectedDifficulties.includes(option)}
                                                onSelect={(e) => e.preventDefault()}
                                                onCheckedChange={(checked) => {
                                                    setSelectedDifficulties(checked 
                                                        ? [...selectedDifficulties, option] 
                                                        : selectedDifficulties.filter(item => item !== option)
                                                    );
                                                    setCurrentPage(1);
                                                }}
                                                className="focus:bg-slate-100 cursor-pointer"
                                            >
                                                {option}
                                            </DropdownMenuCheckboxItem>
                                        ))}
                                    </DropdownMenuContent>
                                </DropdownMenu>

                                <DropdownMenu>
                                    <DropdownMenuTrigger asChild>
                                        <Button variant="outline" size="sm" className="border-slate-200 text-slate-700 hover:text-slate-900 bg-white text-xs h-9 rounded-xl font-semibold">
                                            <ListTodo className="mr-1.5 h-3.5 w-3.5 text-purple-600"/>
                                            Soru Tipi {selectedQuestionTypes.length > 0 && `(${selectedQuestionTypes.length})`}
                                            <ChevronDown className="ml-1 h-3.5 w-3.5 opacity-60" />
                                        </Button>
                                    </DropdownMenuTrigger>
                                    <DropdownMenuContent className="bg-white border-slate-200 text-slate-900 text-xs shadow-lg">
                                        {questionTypeOptions.map(option => (
                                            <DropdownMenuCheckboxItem
                                                key={option}
                                                checked={selectedQuestionTypes.includes(option)}
                                                onSelect={(e) => e.preventDefault()}
                                                onCheckedChange={(checked) => {
                                                    setSelectedQuestionTypes(checked 
                                                        ? [...selectedQuestionTypes, option] 
                                                        : selectedQuestionTypes.filter(item => item !== option)
                                                    );
                                                    setCurrentPage(1);
                                                }}
                                                className="focus:bg-slate-100 cursor-pointer"
                                            >
                                                {option}
                                            </DropdownMenuCheckboxItem>
                                        ))}
                                    </DropdownMenuContent>
                                </DropdownMenu>

                                <Button
                                    type="button"
                                    variant="outline"
                                    size="sm"
                                    onClick={() => {
                                        setSortBy(prev => prev === 'createdAt' ? 'text' : 'createdAt');
                                        setCurrentPage(1);
                                    }}
                                    title="Sıralamayı Değiştir"
                                    className="border-slate-200 text-slate-700 hover:text-slate-900 bg-white text-xs h-9 rounded-xl font-semibold"
                                >
                                    {sortBy === 'createdAt' ? (
                                        <>
                                            <CalendarClock className="mr-1.5 h-3.5 w-3.5 text-amber-600" /> En Yeni
                                        </>
                                    ) : (
                                        <>
                                            <ArrowDownAZ className="mr-1.5 h-3.5 w-3.5 text-indigo-600" /> A-Z
                                        </>
                                    )}
                                </Button>

                                <Select value={String(itemsPerPage)} onValueChange={(value) => { setItemsPerPage(Number(value)); setCurrentPage(1); }}>
                                    <SelectTrigger className="w-[125px] bg-white border-slate-200 text-slate-700 text-xs h-9 rounded-xl font-semibold">
                                        <SelectValue />
                                    </SelectTrigger>
                                    <SelectContent className="bg-white border-slate-200 text-slate-900 text-xs shadow-lg">
                                        <SelectItem value="15">Sayfa: 15</SelectItem>
                                        <SelectItem value="25">Sayfa: 25</SelectItem>
                                        <SelectItem value="50">Sayfa: 50</SelectItem>
                                        <SelectItem value="0">Tümü ({filteredQuestions.length})</SelectItem>
                                    </SelectContent>
                                </Select>

                                <div className="w-px h-6 bg-slate-200 mx-1 hidden sm:block" />

                                <Button size="sm" className="bg-gradient-to-r from-purple-600 to-indigo-600 hover:from-purple-700 hover:to-indigo-700 text-white font-bold text-xs h-9 px-3 rounded-xl shadow-sm" onClick={() => setIsAIGenOpen(true)}>
                                    <Sparkles className="h-3.5 w-3.5 mr-1 text-amber-200" /> AI Üretim
                                </Button>
                                <Button size="sm" variant="outline" className="bg-white hover:bg-slate-50 text-slate-800 border-slate-200 font-bold text-xs h-9 px-3 rounded-xl" onClick={() => setIsBulkOpen(true)}>
                                    <Upload className="h-3.5 w-3.5 mr-1 text-indigo-600" /> Toplu Ekle
                                </Button>
                                <Button size="sm" className="bg-emerald-600 hover:bg-emerald-700 text-white font-bold text-xs h-9 px-3.5 rounded-xl shadow-sm" onClick={() => handleOpenEditor(null)}>
                                    <PlusCircle className="h-3.5 w-3.5 mr-1" /> Yeni Soru
                                </Button>
                            </div>
                        </div>

                        {/* ══ ÇOKLU SEÇİM & TOPLU İŞLEM BARI ══ */}
                        <div className="flex flex-wrap items-center justify-between gap-3 px-1">
                            <div className="flex items-center gap-3 bg-white px-3.5 py-2 rounded-xl border border-slate-200 shadow-xs">
                                <Checkbox
                                    id="select-all"
                                    checked={paginatedQuestions.length > 0 && paginatedQuestions.every(q => selectedQuestions.has(q.id))}
                                    onCheckedChange={handleSelectAllOnPage}
                                    disabled={paginatedQuestions.length === 0}
                                    className="border-slate-300 data-[state=checked]:bg-indigo-600 data-[state=checked]:border-indigo-600"
                                />
                                <Label htmlFor="select-all" className="text-xs font-bold text-slate-700 cursor-pointer">
                                    Sayfadakileri Seç ({paginatedQuestions.length})
                                </Label>
                                {selectedQuestions.size > 0 && (
                                    <button
                                        type="button"
                                        onClick={() => setSelectedQuestions(new Set())}
                                        className="text-[11px] font-bold text-slate-500 hover:text-slate-800 underline ml-1"
                                    >
                                        Temizle
                                    </button>
                                )}
                            </div>

                            {selectedQuestions.size > 0 && (
                                <div className="flex flex-wrap items-center gap-2 animate-in fade-in duration-200">
                                    <Badge variant="secondary" className="bg-indigo-50 text-indigo-700 border border-indigo-200 px-2.5 py-1 text-xs font-extrabold">
                                        {selectedQuestions.size} Soru Seçildi
                                    </Badge>

                                    <DropdownMenu>
                                        <DropdownMenuTrigger asChild>
                                            <Button variant="outline" size="sm" disabled={isUpdatingBulkDifficulty} className="bg-white border-slate-200 text-slate-800 hover:bg-slate-50 h-8 text-xs font-bold px-3 rounded-xl">
                                                {isUpdatingBulkDifficulty ? <Loader2 className="mr-1.5 h-3.5 w-3.5 animate-spin" /> : <SlidersHorizontal className="mr-1.5 h-3.5 w-3.5 text-amber-600" />}
                                                Toplu Zorluk Değiştir
                                                <ChevronDown className="ml-1 h-3.5 w-3.5 opacity-60" />
                                            </Button>
                                        </DropdownMenuTrigger>
                                        <DropdownMenuContent className="bg-white border-slate-200 text-slate-900 shadow-lg">
                                            <DropdownMenuLabel className="text-xs text-slate-500">Seçilenlere Uygula</DropdownMenuLabel>
                                            {difficultyOptions.map(difficulty => (
                                                <DropdownMenuItem key={difficulty} onClick={() => handleBulkDifficultyChange(difficulty)} className="focus:bg-slate-100 cursor-pointer text-xs font-semibold">
                                                    {difficulty}
                                                </DropdownMenuItem>
                                            ))}
                                        </DropdownMenuContent>
                                    </DropdownMenu>

                                    <AlertDialog>
                                        <AlertDialogTrigger asChild>
                                            <Button variant="destructive" size="sm" disabled={isDeleting} className="bg-rose-600 hover:bg-rose-700 h-8 text-xs font-bold px-3 rounded-xl">
                                                <Trash2 className="mr-1.5 h-3.5 w-3.5" /> Seçilenleri Sil
                                            </Button>
                                        </AlertDialogTrigger>
                                        <AlertDialogContent className="bg-white border-slate-200 text-slate-900">
                                            <AlertDialogHeader>
                                                <AlertDialogTitle className="text-rose-600 font-black">Emin misiniz?</AlertDialogTitle>
                                                <AlertDialogDescription className="text-slate-600">
                                                    Bu işlem geri alınamaz. Seçilen {selectedQuestions.size} soru kalıcı olarak silinecektir.
                                                </AlertDialogDescription>
                                            </AlertDialogHeader>
                                            <AlertDialogFooter>
                                                <AlertDialogCancel className="bg-white border-slate-200 text-slate-700 hover:bg-slate-50">İptal</AlertDialogCancel>
                                                <AlertDialogAction onClick={handleBulkDelete} className="bg-rose-600 hover:bg-rose-700 text-white border-none" disabled={isDeleting}>
                                                    {isDeleting && <Loader2 className="mr-2 h-4 w-4 animate-spin"/>} Evet, Sil
                                                </AlertDialogAction>
                                            </AlertDialogFooter>
                                        </AlertDialogContent>
                                    </AlertDialog>
                                </div>
                            )}
                        </div>

                        {/* ══ SORU KARTLARI LİSTESİ ══ */}
                        {isQuestionsLoading ? (
                            <div className="flex flex-col justify-center items-center h-64 gap-3 bg-white rounded-3xl border-2 border-slate-200">
                                <Loader2 className="h-10 w-10 animate-spin text-amber-500" />
                                <p className="text-xs text-slate-600 font-semibold">Sorular veritabanından getiriliyor...</p>
                            </div>
                        ) : paginatedQuestions.length > 0 ? (
                            <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
                                {paginatedQuestions.map((question, paginatedIndex) => {
                                    const globalIndex = (currentPage - 1) * effectiveItemsPerPage + paginatedIndex;
                                    return (
                                        <QuestionCard 
                                            key={question.id} 
                                            question={question} 
                                            index={globalIndex} 
                                            onEdit={() => handleOpenEditor(question, globalIndex)} 
                                            onDuplicate={() => handleOpenEditor({ ...question, id: `new-${Date.now()}` }, -1)}
                                            onDelete={handleDeleteSingleQuestion}
                                            onDifficultyChange={handleDifficultyChange}
                                            onSelect={() => handleSelectQuestion(question.id)}
                                            isSelected={selectedQuestions.has(question.id)}
                                        />
                                    );
                                })}
                            </div>
                        ) : (
                            <div className="col-span-full flex flex-col items-center justify-center py-20 text-slate-500 border-2 border-dashed border-slate-300 rounded-3xl bg-white">
                                <Search className="h-10 w-10 mb-3 text-slate-300" />
                                <p className="text-base font-bold text-slate-800">Bu konuya ait soru bulunamadı.</p>
                                <p className="text-xs text-slate-500 mt-1 text-center px-4">Yukarıdaki "Yeni Soru" veya "AI Üretim" butonunu kullanarak hemen soru ekleyebilirsiniz.</p>
                            </div>
                        )}

                        {/* Sayfalama Kontrolleri */}
                        {totalPages > 1 && (
                            <div className="flex justify-between items-center pt-4 border-t border-slate-200">
                                <span className="text-xs text-slate-600 font-semibold">
                                    Toplam {filteredQuestions.length} soru
                                </span>
                                <div className="flex items-center gap-2">
                                    <Button
                                        variant="outline"
                                        size="sm"
                                        onClick={() => setCurrentPage(p => p - 1)}
                                        disabled={currentPage === 1}
                                        className="border-slate-200 text-slate-700 hover:text-slate-900 bg-white text-xs h-8 font-bold rounded-xl"
                                    >
                                        Önceki
                                    </Button>
                                    <span className="text-xs font-extrabold text-slate-800 px-3 bg-white py-1 rounded-xl border border-slate-200">
                                        {currentPage} / {totalPages}
                                    </span>
                                    <Button
                                        variant="outline"
                                        size="sm"
                                        onClick={() => setCurrentPage(p => p + 1)}
                                        disabled={currentPage >= totalPages}
                                        className="border-slate-200 text-slate-700 hover:text-slate-900 bg-white text-xs h-8 font-bold rounded-xl"
                                    >
                                        Sonraki
                                    </Button>
                                </div>
                            </div>
                        )}

                    </div>
                </DialogContent>
            </Dialog>

            {/* ═══ 7. DİYALOGLAR (EDITOR, AI, BULK IMPORT, SOURCE TEXT) ═══ */}
            {editingState && (
                <QuestionEditorDialog 
                    key={editingState.question.id} 
                    isOpen={isEditorOpen} 
                    onOpenChange={setIsEditorOpen} 
                    editingState={editingState} 
                    onSave={handleSaveQuestion} 
                    onNavigate={handleNavigate} 
                    isSaving={isSaving} 
                    totalQuestions={filteredQuestions.length} 
                    curriculum={allData.courses} 
                    classes={allData.classes} 
                    onDelete={handleDeleteSingleQuestion} 
                />
            )}

            <AIGenerationDialog 
                isOpen={isAIGenOpen} 
                onOpenChange={setIsAIGenOpen} 
                onQuestionsGenerated={() => {
                    invalidateClientCurriculumVersion();
                    if (selectedTopicId && selectedUnitId && selectedCourseId) {
                        fetchQuestionsForTopic(selectedTopicId, selectedUnitId, selectedCourseId);
                    }
                }} 
                context={aiGenerationContext}
                onSave={saveGeneratedQuestions}
            />

            <BulkImportDialog 
                isOpen={isBulkOpen} 
                onOpenChange={setIsBulkOpen} 
                onQuestionsImported={() => {
                    invalidateClientCurriculumVersion();
                    if (selectedTopicId && selectedUnitId && selectedCourseId) {
                        fetchQuestionsForTopic(selectedTopicId, selectedUnitId, selectedCourseId);
                    }
                }} 
                context={selectedTopicId && selectedCourseObj && activeUnitObj && activeTopicObj ? {
                    selection: {
                        classId: selectedCourseObj.classId || '',
                        courseId: selectedCourseObj.id,
                        unitId: activeUnitObj.id,
                        topicId: activeTopicObj.id,
                    },
                    selectionNames: {
                        className: selectedCourseObj.className || '',
                        courseName: selectedCourseObj.title,
                        unitName: activeUnitObj.title,
                        topicName: activeTopicObj.title,
                    }
                } : null}
                onSave={saveBulkQuestions}
            />

            {/* ══ KAYNAK METİN DÜZENLEME MODALI ══ */}
            <Dialog open={isSourceTextEditorOpen} onOpenChange={setIsSourceTextEditorOpen}>
                <DialogContent className="max-w-3xl bg-white border-2 border-slate-200 text-slate-900 max-h-[90vh] flex flex-col shadow-xl rounded-2xl">
                    <DialogHeader>
                        <div className="flex items-center gap-2 mb-1 flex-wrap">
                            <Badge className="bg-teal-50 text-teal-700 border border-teal-200 text-xs font-bold">
                                {selectedCourseObj?.className}
                            </Badge>
                            <span className="text-xs text-slate-400">›</span>
                            <span className="text-xs text-slate-600 font-medium">{activeUnitObj?.title}</span>
                        </div>
                        <DialogTitle className="text-xl font-black text-slate-900">
                            {activeTopicObj?.title} - Kaynak Metin
                        </DialogTitle>
                        <DialogDescription className="text-slate-600 text-xs">
                            Bu konu için ders kitabı metnini veya özetini girin. Kaydettiğinizde soru bankası ve AI soru üretimi ile anında senkronize olur.
                        </DialogDescription>
                    </DialogHeader>

                    <div className="space-y-3 py-2 flex-grow flex flex-col">
                        <div className="flex items-center justify-between text-xs text-slate-500">
                            <span className="font-bold text-teal-700">
                                {editableSourceText.trim() ? editableSourceText.trim().split(/\s+/).filter(Boolean).length : 0} kelime • {editableSourceText.length.toLocaleString('tr-TR')} karakter
                            </span>
                        </div>

                        <Textarea
                            value={editableSourceText}
                            onChange={(e) => setEditableSourceText(e.target.value)}
                            placeholder="Konu kaynak metnini buraya yapıştırın..."
                            className="min-h-[320px] bg-slate-50 border-slate-200 text-slate-900 font-sans text-sm leading-relaxed p-4 rounded-xl resize-y flex-grow focus:bg-white focus:border-teal-400"
                        />
                    </div>

                    <DialogFooter className="border-t border-slate-200 pt-3 gap-2">
                        <Button
                            variant="outline"
                            onClick={() => setIsSourceTextEditorOpen(false)}
                            disabled={isSavingSourceText}
                            className="border-slate-200 bg-white text-slate-700 hover:bg-slate-50"
                        >
                            Vazgeç
                        </Button>
                        <Button
                            onClick={handleSaveSourceTextFromQuestions}
                            disabled={isSavingSourceText}
                            className="bg-teal-600 hover:bg-teal-700 text-white font-bold px-6 shadow-sm"
                        >
                            {isSavingSourceText ? (
                                <>
                                    <Loader2 className="w-4 h-4 mr-2 animate-spin" /> Kaydediliyor...
                                </>
                            ) : (
                                <>
                                    <Check className="w-4 h-4 mr-1.5" /> Kaydet
                                </>
                            )}
                        </Button>
                    </DialogFooter>
                </DialogContent>
            </Dialog>

            {/* ══ KAYNAK METİN OKUMA / İNCELEME MODALI ══ */}
            <Dialog open={isSourceTextReaderOpen} onOpenChange={setIsSourceTextReaderOpen}>
                <DialogContent className="max-w-3xl bg-white border-2 border-slate-200 text-slate-900 max-h-[90vh] flex flex-col shadow-xl rounded-2xl">
                    <DialogHeader>
                        <div className="flex items-center gap-2 mb-1 flex-wrap">
                            <Badge className="bg-teal-50 text-teal-700 border border-teal-200 text-xs font-bold">
                                {selectedCourseObj?.className}
                            </Badge>
                            <span className="text-xs text-slate-400">›</span>
                            <span className="text-xs text-slate-600 font-medium">{activeUnitObj?.title}</span>
                        </div>
                        <DialogTitle className="text-xl font-black text-slate-900">
                            {activeTopicObj?.title} - Kaynak Metin
                        </DialogTitle>
                        <DialogDescription className="sr-only">
                            {activeTopicObj?.title} konusu kaynak metni
                        </DialogDescription>
                        <div className="flex items-center gap-3 text-xs text-slate-500 font-medium pt-1">
                            <span>{topicSourceText ? topicSourceText.trim().split(/\s+/).filter(Boolean).length : 0} kelime</span>
                            <span>•</span>
                            <span>{topicSourceText.length.toLocaleString('tr-TR')} karakter</span>
                        </div>
                    </DialogHeader>

                    <div className="flex-grow overflow-y-auto pr-2 py-4 my-2 border border-slate-200 bg-slate-50 rounded-xl p-5">
                        <div className="text-base leading-relaxed whitespace-pre-wrap font-sans text-slate-800 selection:bg-teal-100">
                            {topicSourceText}
                        </div>
                    </div>

                    <DialogFooter className="pt-2 flex items-center justify-between gap-3">
                        <Button
                            variant="outline"
                            size="sm"
                            onClick={async () => {
                                try {
                                    await navigator.clipboard.writeText(topicSourceText);
                                    toast({ title: "Kopyalandı", description: "Kaynak metin panoya kopyalandı." });
                                } catch(e) {}
                            }}
                            className="border-slate-200 bg-white text-slate-700 hover:bg-slate-50"
                        >
                            <Copy className="w-3.5 h-3.5 mr-1.5 text-teal-600" /> Metni Kopyala
                        </Button>

                        <div className="flex items-center gap-2">
                            <Button
                                variant="outline"
                                size="sm"
                                onClick={() => setIsSourceTextReaderOpen(false)}
                                className="border-slate-200 bg-white text-slate-700 hover:bg-slate-50"
                            >
                                Kapat
                            </Button>
                            <Button
                                size="sm"
                                onClick={() => {
                                    setIsSourceTextReaderOpen(false);
                                    setEditableSourceText(topicSourceText);
                                    setIsSourceTextEditorOpen(true);
                                }}
                                className="bg-teal-600 hover:bg-teal-700 text-white font-bold"
                            >
                                <FilePenLine className="w-3.5 h-3.5 mr-1.5" /> Düzenle
                            </Button>
                        </div>
                    </DialogFooter>
                </DialogContent>
            </Dialog>

        </TeacherShell>
    );
}
