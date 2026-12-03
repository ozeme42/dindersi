
'use client';

import { useState, useEffect, Suspense, useMemo, useCallback } from "react";
import { useSearchParams } from "next/navigation";
import { fetchCurriculumFresh } from "@/lib/curriculum-fetch";
import { Card, CardContent, CardHeader, CardTitle, CardFooter } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Avatar, AvatarFallback, AvatarImage } from "@/components/ui/avatar";
import { Badge } from "@/components/ui/badge";
import { 
    ArrowLeft, Crown, AlertTriangle, Loader2, Repeat, Home, 
    Check, Trash2, Users, Shuffle, PartyPopper, 
    Trophy, MonitorPlay, Plus, Award,
    UserPlus, X, User, Settings2, Sparkles, Flag, Lock, Medal
} from "lucide-react";
import Link from "next/link";
import { ScrollArea } from "@/components/ui/scroll-area";
import { getQuestionsFromBank, type GetQuizOutput } from "@/lib/quiz-actions";
import { Alert, AlertTitle, AlertDescription } from "@/components/ui/alert";
import { cn, deduplicateStudents } from "@/lib/utils";
import type { SchoolClass, UserProfile, GetQuizInput } from "@/lib/types";
import { collection, getDocs, query, where, doc, getDoc } from "firebase/firestore";
import { db } from "@/lib/firebase";
import { useToast } from "@/hooks/use-toast";
import { playSound } from "@/lib/audio-service";
import { FullscreenToggle } from "@/components/fullscreen-toggle";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { QuestionDialog } from "@/components/question-dialog";
import { addStudentToClass } from "@/app/teacher/students/actions";
import { updateMultipleStudentScores } from "@/app/teacher/smartboard/actions";
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogDescription, DialogFooter } from "@/components/ui/dialog";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";

const SUMMER_SCHOOL_CLASS_NAME = "Yaz Okulu Havuzu";

// Renk Paleti - Daha belirgin renkler
const PLAYER_COLORS = [
    { bg: "bg-blue-500/20 hover:bg-blue-500/30", border: "border-blue-500", text: "text-blue-100", score: "text-blue-400" },
    { bg: "bg-red-500/20 hover:bg-red-500/30", border: "border-red-500", text: "text-red-100", score: "text-red-400" },
    { bg: "bg-green-500/20 hover:bg-green-500/30", border: "border-green-500", text: "text-green-100", score: "text-green-400" },
    { bg: "bg-yellow-500/20 hover:bg-yellow-500/30", border: "border-yellow-500", text: "text-yellow-100", score: "text-yellow-400" },
    { bg: "bg-purple-500/20 hover:bg-purple-500/30", border: "border-purple-500", text: "text-purple-100", score: "text-purple-400" },
    { bg: "bg-orange-500/20 hover:bg-orange-500/30", border: "border-orange-500", text: "text-orange-100", score: "text-orange-400" },
    { bg: "bg-pink-500/20 hover:bg-pink-500/30", border: "border-pink-500", text: "text-pink-100", score: "text-pink-400" },
    { bg: "bg-teal-500/20 hover:bg-teal-500/30", border: "border-teal-500", text: "text-teal-100", score: "text-teal-400" },
];

type GameQuestion = GetQuizOutput['questions'][0];
type GameCompetitor = UserProfile & { score: number; colorIndex: number };

// --- BİLEŞENLER ---

// Liderlik Tablosu Kartı (Kompakt, Bilgilendirici ve Hızlı Puan Düzeltmeli)
const LeaderboardCard = ({ 
    competitor, 
    rank, 
    onClick,
    onAdjustScore
}: { 
    competitor: GameCompetitor, 
    rank: number, 
    onClick: () => void,
    onAdjustScore?: (e: React.MouseEvent, delta: number) => void 
}) => {
    const color = PLAYER_COLORS[competitor.colorIndex % PLAYER_COLORS.length];
    const getInitials = (name?: string) => name ? name.trim().charAt(0).toLocaleUpperCase('tr-TR') : '?';

    return (
        <div 
            onClick={onClick}
            className={cn(
                "relative group cursor-pointer transition-all duration-300 transform rounded-xl border-l-4 flex items-center p-3 h-20 shadow-md hover:shadow-xl hover:translate-x-1 active:scale-[0.99] bg-slate-900/70 backdrop-blur-md border border-white/5",
                color.border, color.bg
            )}
        >
            {/* Sol: Sıralama */}
            <div className="w-10 shrink-0 flex flex-col items-center justify-center border-r border-white/10 pr-2 mr-2">
                {rank === 0 ? <Crown className="h-7 w-7 text-yellow-400 animate-pulse drop-shadow-md"/> : 
                 rank === 1 ? <Medal className="h-6 w-6 text-slate-300"/> :
                 rank === 2 ? <Medal className="h-6 w-6 text-amber-600"/> : 
                 <span className="text-xl font-black text-slate-500/50">#{rank + 1}</span>}
            </div>

            {/* Orta: İsim ve Avatar */}
            <div className="flex items-center gap-2.5 flex-1 min-w-0">
                <Avatar className={cn("h-10 w-10 border-2 shrink-0", color.border)}>
                    <AvatarImage src={competitor.avatar || ''} />
                    <AvatarFallback className="bg-slate-950 font-bold text-white text-xs">{getInitials(competitor.displayName)}</AvatarFallback>
                </Avatar>
                <div className="truncate">
                    <h3 className={cn("font-bold text-sm md:text-base truncate leading-tight", color.text)}>
                        {competitor.displayName}
                    </h3>
                    <span className="text-[10px] text-slate-400 hidden sm:block">Soru seçmek için dokun</span>
                </div>
            </div>

            {/* Sağ: Manuel Puan Düzeltme & Puan */}
            <div className="shrink-0 flex items-center gap-1.5 pl-2">
                {onAdjustScore && (
                    <div className="flex flex-col gap-1 opacity-60 group-hover:opacity-100 transition-opacity">
                        <button
                            type="button"
                            onClick={(e) => onAdjustScore(e, 5)}
                            title="+5 Puan Ekle"
                            className="w-5 h-5 rounded bg-emerald-500/20 hover:bg-emerald-500/40 text-emerald-300 font-bold text-[10px] flex items-center justify-center border border-emerald-500/30 active:scale-90"
                        >
                            +5
                        </button>
                        <button
                            type="button"
                            onClick={(e) => onAdjustScore(e, -5)}
                            title="-5 Puan Düş"
                            className="w-5 h-5 rounded bg-rose-500/20 hover:bg-rose-500/40 text-rose-300 font-bold text-[10px] flex items-center justify-center border border-rose-500/30 active:scale-90"
                        >
                            -5
                        </button>
                    </div>
                )}
                <div className={cn("text-2xl md:text-3xl font-black tabular-nums tracking-tighter drop-shadow-sm min-w-[38px] text-right", color.score)}>
                    {competitor.score}
                </div>
            </div>
        </div>
    );
};

// Kurulum Listesindeki Öğrenci
const SetupStudentItem = ({ student, isSelected, onClick }: { student: UserProfile, isSelected: boolean, onClick: () => void }) => (
    <div 
        onClick={onClick}
        className={cn(
            "flex items-center gap-3 p-2 rounded-lg border transition-all cursor-pointer select-none",
            isSelected 
                ? "bg-slate-900/50 border-transparent opacity-40 grayscale" 
                : "bg-slate-800/50 border-white/5 hover:border-cyan-500/50 hover:bg-cyan-500/10"
        )}
    >
        <Avatar className="h-8 w-8 border border-white/10"><AvatarImage src={student.avatar} /><AvatarFallback className="text-[10px] bg-slate-900">{student.displayName?.charAt(0)}</AvatarFallback></Avatar>
        <span className="text-sm font-medium truncate flex-1">{student.displayName}</span>
        {isSelected && <Check className="h-4 w-4 text-emerald-500" />}
        {!isSelected && <Plus className="h-4 w-4 text-cyan-500 opacity-0 group-hover:opacity-100" />}
    </div>
);

// Yeni Öğrenci Ekleme Dialogu
function AddStudentDialog({ isOpen, onOpenChange, onAdd, isSaving, poolClassName }: { isOpen: boolean, onOpenChange: (open: boolean) => void, onAdd: (name: string, className: string) => void, isSaving: boolean, poolClassName: string }) {
    const [displayName, setDisplayName] = useState('');
    const handleSubmit = (e: React.FormEvent) => { e.preventDefault(); onAdd(displayName, poolClassName); setDisplayName(''); }
    return (
        <Dialog open={isOpen} onOpenChange={(open) => { if (!open) { setDisplayName('') }; onOpenChange(open); }}>
            <DialogContent className="bg-slate-900 border-white/10 text-white sm:max-w-md">
                <DialogHeader>
                    <DialogTitle>Yeni Sanal Öğrenci Ekle</DialogTitle>
                    <DialogDescription>Havuza yeni sanal öğrenci ekleyin.</DialogDescription>
                </DialogHeader>
                <form onSubmit={handleSubmit} className="space-y-4 py-4">
                    <div className="space-y-2"><Label>Ad Soyad</Label><Input value={displayName} onChange={e => setDisplayName(e.target.value)} required className="bg-slate-950 border-white/10 text-white" /></div>
                    <DialogFooter><Button type="submit" disabled={isSaving || !displayName.trim()} className="bg-cyan-600 hover:bg-cyan-500 text-white">{isSaving ? <Loader2 className="animate-spin" /> : "Ekle"}</Button></DialogFooter>
                </form>
            </DialogContent>
        </Dialog>
    )
}

function IndividualCompetitionComponent() {
    const searchParams = useSearchParams();
    const { toast } = useToast();
    
    // --- STATE ---
    const [gamePhase, setGamePhase] = useState<'setup' | 'playing' | 'finished'>('setup');
    const [isFullscreen, setIsFullscreen] = useState(false);
    const [isLoading, setIsLoading] = useState(true);
    const [error, setError] = useState<string | null>(null);
    
    // Setup Phase
    const [studentPool, setStudentPool] = useState<UserProfile[]>([]);
    const [selectedStudents, setSelectedStudents] = useState<UserProfile[]>([]);
    const [currentClass, setCurrentClass] = useState<SchoolClass | null>(null);
    const [selectedBranch, setSelectedBranch] = useState<string>('all');
    
    // Game Phase
    const [questions, setQuestions] = useState<GameQuestion[]>([]);
    const [competitors, setCompetitors] = useState<GameCompetitor[]>([]);
    const [activeCompetitorId, setActiveCompetitorId] = useState<string | null>(null);
    const [answeredQuestions, setAnsweredQuestions] = useState<number[]>([]);
    const [openedQuestion, setOpenedQuestion] = useState<{ number: number, question: GameQuestion } | null>(null);
    const [winner, setWinner] = useState<GameCompetitor | null>(null);

    // Dialogs
    const [isAddStudentOpen, setIsAddStudentOpen] = useState(false);
    const [newGuestName, setNewGuestName] = useState("");
    const [isAddingStudent, setIsAddingStudent] = useState(false);

    // Configs
    const questionTimer = parseInt(searchParams.get('questionTimer') || '30');
    const finishScore = parseInt(searchParams.get('finishScore') || '100');
    
    useEffect(() => {
        const initData = async () => {
            setIsLoading(true);
            try {
                // 1. Soruları Getir
                const params: GetQuizInput = {
                    courseId: searchParams.get('courseId') || undefined,
                    unitId: searchParams.get('unitId') || undefined,
                    topicId: searchParams.get('topicId') || undefined,
                    questionCount: 100, 
                    questionTypes: ['mcq', 'tf', 'fitb', 'Çoktan Seçmeli', 'Doğru/Yanlış', 'Boşluk Doldurma'],
                };
                const qResult = await getQuestionsFromBank(params);
                if (qResult.questions && qResult.questions.length > 0) {
                    setQuestions(qResult.questions as GameQuestion[]);
                } else {
                    setError(qResult.error || "Bu ünite veya konuda soru bulunamadı. Lütfen kurulum ekranından başka bir konu veya tüm üniteyi seçin.");
                    setIsLoading(false);
                    return;
                }
                
                // 2. Sınıf ve Havuzu Getir (Gelişmiş Fallback'li)
                const classId = searchParams.get('classId');
                const classNameParam = searchParams.get('className') || '';
                let cData: SchoolClass | null = null;

                if (classId) {
                    try {
                        const classDoc = await getDoc(doc(db, "classes", classId));
                        if (classDoc.exists()) {
                            cData = { id: classDoc.id, ...classDoc.data() } as SchoolClass;
                        } else if (classNameParam) {
                            const classQuery = query(collection(db, "classes"), where("name", "==", classNameParam));
                            const classSnap = await getDocs(classQuery);
                            if (!classSnap.empty) {
                                cData = { id: classSnap.docs[0].id, ...classSnap.docs[0].data() } as SchoolClass;
                            }
                        }
                    } catch (e) {
                        console.warn("Sınıf Firestore'dan okunamadı, URL parametresi kullanılacak:", e);
                    }

                    const gradeVal = (classNameParam || classId).replace(/[^0-9]/g, '') || '5';
                    if (!cData) {
                        cData = {
                            id: classId,
                            name: classNameParam || `${gradeVal}. Sınıf`,
                            branches: ['A', 'B', 'C', 'D'],
                            createdAt: new Date().toISOString()
                        };
                    }
                    setCurrentClass(cData);

                    if (cData) {
                        try {
                            const targetClassName = (cData.name || '').trim().toLowerCase();
                            const gradeVal = targetClassName.match(/\d+/)?.[0] || '';

                            let allGuests: UserProfile[] = [];

                            // 1. Önce yerel JSON dosyasını dene (0ms, 0 Firestore reads)
                            try {
                                const fileRes = await fetchCurriculumFresh('/curriculum/guest-students.json');
                                if (fileRes.ok) {
                                    allGuests = await fileRes.json();
                                }
                            } catch (fErr) {
                                console.warn("Yerel sanal öğrenciler dosyası okunamadı, Firestore'a geçiliyor:", fErr);
                            }

                            // 2. Yerel dosya yoksa veya boşsa Firestore fallback
                            if (!allGuests || allGuests.length === 0) {
                                const sQuery = query(collection(db, "users"), where("role", "==", "guest"));
                                const sSnap = await getDocs(sQuery);
                                allGuests = sSnap.docs.map(d => ({ uid: d.id, ...d.data() } as UserProfile));
                            }

                            let students = allGuests.filter(u => {
                                const sc = (u.class || '').trim().toLowerCase();
                                const sGrade = sc.match(/\d+/)?.[0] || '';
                                return gradeVal ? sGrade === gradeVal : sc.includes(targetClassName);
                            });

                            setStudentPool(deduplicateStudents(students));
                        } catch (e) {
                            console.warn("Öğrenciler çekilirken hata:", e);
                            setStudentPool([]);
                        }
                    }
                } else {
                    let allGuests: UserProfile[] = [];
                    try {
                        const fileRes = await fetchCurriculumFresh('/curriculum/guest-students.json');
                        if (fileRes.ok) allGuests = await fileRes.json();
                    } catch {}
                    if (allGuests.length > 0) {
                        const filtered = allGuests.filter(u => u.class === SUMMER_SCHOOL_CLASS_NAME);
                        setStudentPool(deduplicateStudents(filtered.length > 0 ? filtered : allGuests));
                    } else {
                        const sQuery = query(collection(db, "users"), where("class", "==", SUMMER_SCHOOL_CLASS_NAME));
                        const sSnap = await getDocs(sQuery);
                        setStudentPool(deduplicateStudents(sSnap.docs.map(d => ({ uid: d.id, ...d.data() } as UserProfile))));
                    }
                }
            } catch (err: any) {
                console.error("Veri yükleme hatası:", err);
                setError("Veriler yüklenirken hata oluştu.");
            } finally {
                setIsLoading(false);
            }
        };
        initData();
        
        const handleFS = () => setIsFullscreen(!!document.fullscreenElement);
        document.addEventListener('fullscreenchange', handleFS);
        return () => document.removeEventListener('fullscreenchange', handleFS);
    }, [searchParams]);

    // --- SETUP FONKSİYONLARI ---

    const filteredPool = useMemo(() => {
        if (!currentClass) return deduplicateStudents(studentPool);
        const gradeVal = (currentClass.name || '').match(/\d+/)?.[0] || '';

        let pool = studentPool;
        if (selectedBranch !== 'all') {
            const normBranch = selectedBranch.trim().toLowerCase();
            pool = pool.filter(s => {
                const sc = (s.class || '').trim().toLowerCase();
                const sGrade = sc.match(/\d+/)?.[0] || '';
                const parts = sc.split(/[-/]/).map(p => p.trim());
                const sBranch = parts[1]?.toLowerCase() || '';

                const isGradeMatch = gradeVal ? sGrade === gradeVal : true;
                const isBranchMatch = sBranch === normBranch || 
                                      sc === `${gradeVal} - ${normBranch}` || 
                                      sc === `${gradeVal}-${normBranch}` ||
                                      sc.startsWith(`${gradeVal} - ${normBranch}`);
                return isGradeMatch && isBranchMatch;
            });
        }
        return deduplicateStudents(pool);
    }, [studentPool, currentClass, selectedBranch]);

    const addToSelection = (student: UserProfile) => {
        const normName = (student.displayName || '').trim().toLocaleLowerCase('tr-TR');
        if (!selectedStudents.find(s => s.uid === student.uid || (s.displayName || '').trim().toLocaleLowerCase('tr-TR') === normName)) {
            setSelectedStudents(prev => deduplicateStudents([...prev, student]));
        }
    };

    const addAllFiltered = () => {
        const newStudents = filteredPool.filter(fp => 
            !selectedStudents.some(ss => ss.uid === fp.uid || (ss.displayName || '').trim().toLocaleLowerCase('tr-TR') === (fp.displayName || '').trim().toLocaleLowerCase('tr-TR'))
        );
        setSelectedStudents(prev => deduplicateStudents([...prev, ...newStudents]));
    };

    const removeFromSelection = (uid: string) => {
        setSelectedStudents(prev => prev.filter(s => s.uid !== uid));
    };

    const handleAddGuest = async (name: string, className: string) => {
        if (!name.trim()) return;
        const norm = name.trim().toLocaleLowerCase('tr-TR');
        if (studentPool.some(s => (s.displayName || '').trim().toLocaleLowerCase('tr-TR') === norm)) {
            toast({ title: "Uyarı", description: "Bu sanal öğrenci havuzda zaten mevcut.", variant: "destructive" });
            return;
        }
        setIsAddingStudent(true);
        const res = await addStudentToClass(name, className);
        if (res.success && res.newUser) {
            setStudentPool(prev => deduplicateStudents([...prev, res.newUser!]));
            addToSelection(res.newUser!);
            setIsAddStudentOpen(false);
            toast({ title: "Eklendi", description: `${name} havuza eklendi.` });
        }
        setIsAddingStudent(false);
    };

    const startGame = () => {
        if (selectedStudents.length === 0) {
            toast({ title: "Uyarı", description: "En az 1 yarışmacı seçmelisiniz.", variant: "destructive" });
            return;
        }
        const gameComps: GameCompetitor[] = selectedStudents.map((s, idx) => ({ 
            ...s, 
            score: 0, 
            colorIndex: idx 
        }));
        setCompetitors(gameComps);
        setGamePhase('playing');
        playSound('start');
    };

    // --- GAMEPLAY FONKSİYONLARI ---

    const sortedCompetitors = useMemo(() => [...competitors].sort((a,b) => b.score - a.score), [competitors]);
    const activeCompetitor = useMemo(() => competitors.find(c => c.uid === activeCompetitorId), [competitors, activeCompetitorId]);

    const handleRandomStudent = () => {
        if (competitors.length === 0) return;
        const random = competitors[Math.floor(Math.random() * competitors.length)];
        setActiveCompetitorId(random.uid);
        toast({ title: "Seçildi", description: `Sıra: ${random.displayName}` });
    };

    const handleGenerateDemoStudents = async () => {
        setIsAddingStudent(true);
        const demoNames = ["Ahmet Yılmaz", "Ayşe Kaya", "Mehmet Demir", "Zeynep Çelik", "Mustafa Şahin", "Fatma Yıldız", "Yusuf Aydın", "Elif Öztürk"];
        const currentTargetClass = currentClass ? `${currentClass.name} - ${selectedBranch === 'all' ? 'A' : selectedBranch}` : SUMMER_SCHOOL_CLASS_NAME;
        
        const created: UserProfile[] = [];
        for (const name of demoNames) {
            if (studentPool.some(s => (s.displayName || '').trim().toLocaleLowerCase('tr-TR') === name.toLocaleLowerCase('tr-TR'))) {
                continue;
            }
            try {
                const res = await addStudentToClass(name, currentTargetClass);
                if (res.success && res.newUser) {
                    created.push(res.newUser);
                }
            } catch (e) {
                console.error("Örnek öğrenci ekleme hatası:", e);
            }
        }
        if (created.length > 0) {
            setStudentPool(prev => deduplicateStudents([...prev, ...created]));
            setSelectedStudents(prev => deduplicateStudents([...prev, ...created]));
            toast({ title: "Örnek Sınıf Oluşturuldu", description: `${created.length} öğrenci oluşturuldu ve yarışmaya eklendi!` });
        } else {
            toast({ title: "Bilgi", description: "Örnek öğrenciler havuzda zaten mevcut." });
        }
        setIsAddingStudent(false);
    };

    const handleAdjustScore = (e: React.MouseEvent, competitorId: string, delta: number) => {
        e.stopPropagation();
        setCompetitors(prev => prev.map(c => {
            if (c.uid === competitorId) {
                const updated = Math.max(0, c.score + delta);
                return { ...c, score: updated };
            }
            return c;
        }));
    };

    const saveScores = useCallback(async (comps: GameCompetitor[]) => {
        const scoreUpdates = comps
            .filter(c => c.score > 0)
            .map(c => ({
                userId: c.uid,
                points: c.score,
                gameType: 'smartboard_bireysel' as const,
                context: `${searchParams.get('courseName') || 'Ders'} - ${searchParams.get('topicName') || 'Bireysel Yarışma'}`
            }));
        if (scoreUpdates.length > 0) {
            try {
                const res = await updateMultipleStudentScores(scoreUpdates);
                if (res.success) {
                    toast({ title: "Skorlar Kaydedildi", description: `${scoreUpdates.length} öğrencinin puanları turnuva liderliğine aktarıldı.` });
                }
            } catch (err) {
                console.error("Skor kaydedilemedi:", err);
            }
        }
    }, [searchParams, toast]);

    const handleAnswer = (qNum: number, isCorrect: boolean, scoreChange: number) => {
        if (!activeCompetitorId) return;

        let winnerFound: GameCompetitor | null = null;
        const newCompetitors = competitors.map(c => {
            if (c.uid === activeCompetitorId) {
                const newScore = Math.max(0, c.score + scoreChange);
                if (finishScore > 0 && newScore >= finishScore) winnerFound = { ...c, score: newScore };
                return { ...c, score: newScore };
            }
            return c;
        });

        setCompetitors(newCompetitors);
        setAnsweredQuestions([...answeredQuestions, qNum]);
        setOpenedQuestion(null);
        setActiveCompetitorId(null);

        if (winnerFound) {
            setWinner(winnerFound);
            setGamePhase('finished');
            playSound('win');
            saveScores(newCompetitors);
        }
    };

    const handleFinish = () => {
        const sorted = [...competitors].sort((a,b) => b.score - a.score);
        setWinner(sorted[0] || null);
        setGamePhase('finished');
        playSound('win');
        saveScores(competitors);
    };

    useEffect(() => {
        if (gamePhase === 'playing' && questions.length > 0 && answeredQuestions.length === questions.length) {
            handleFinish();
        }
    }, [answeredQuestions, questions, gamePhase]);


    if (isLoading) return <div className="h-screen flex items-center justify-center bg-slate-950"><Loader2 className="h-16 w-16 animate-spin text-cyan-500" /></div>;
    
    if (error) {
        return (
            <div className="min-h-screen flex flex-col items-center justify-center p-6 bg-slate-950 text-white font-sans">
                <div className="p-8 rounded-3xl bg-slate-900 border border-white/10 max-w-md text-center shadow-2xl space-y-4">
                    <AlertTriangle className="h-16 w-16 text-amber-400 mx-auto animate-pulse" />
                    <h2 className="text-2xl font-black text-white">Yarışma Başlatılamadı</h2>
                    <p className="text-slate-400 text-sm leading-relaxed">{error}</p>
                    <div className="flex flex-col sm:flex-row items-center justify-center gap-3 pt-3">
                        <Button asChild className="w-full sm:w-auto bg-cyan-600 hover:bg-cyan-500 text-white font-bold rounded-xl px-5 h-11">
                            <Link href="/teacher/smartboard/bireysel">
                                <ArrowLeft className="mr-2 h-4 w-4" /> Kuruluma Dön
                            </Link>
                        </Button>
                        <Button asChild variant="outline" className="w-full sm:w-auto bg-transparent border-white/10 text-slate-300 hover:text-white hover:bg-white/10 rounded-xl px-5 h-11">
                            <Link href="/teacher/smartboard">
                                <Home className="mr-2 h-4 w-4" /> Akıllı Tahta
                            </Link>
                        </Button>
                    </div>
                </div>
            </div>
        );
    }

    if (gamePhase === 'setup') {
        const poolClassName = currentClass ? `${currentClass.name} - ${selectedBranch === 'all' ? 'A' : selectedBranch} (Havuz)` : SUMMER_SCHOOL_CLASS_NAME;
        return (
            <div className="min-h-screen bg-slate-950 text-white p-6 font-sans">
                <div className="max-w-7xl mx-auto flex items-center justify-between mb-8">
                    <div>
                        <h1 className="text-3xl font-black tracking-tight text-white flex items-center gap-3">
                            <Settings2 className="h-8 w-8 text-cyan-400" /> BİREYSEL YARIŞMA
                        </h1>
                        <p className="text-slate-400 mt-1">Sanal öğrencileri seç ve bireysel yarıştır.</p>
                    </div>
                    <div className="flex items-center gap-2">
                        <Button asChild variant="outline" className="bg-transparent border-white/10 text-slate-300 hover:text-white hover:bg-white/10">
                            <Link href="/teacher/smartboard/bireysel"><ArrowLeft className="mr-2 h-4 w-4"/> Kuruluma Dön</Link>
                        </Button>
                        <Button asChild variant="ghost" className="text-slate-400 hover:text-white hover:bg-white/10">
                            <Link href="/teacher/smartboard"><Home className="mr-2 h-4 w-4"/> Akıllı Tahta</Link>
                        </Button>
                    </div>
                </div>

                <div className="max-w-7xl mx-auto grid grid-cols-1 lg:grid-cols-2 gap-8 h-[calc(100vh-140px)]">
                    <Card className="bg-slate-900/50 border-white/10 flex flex-col overflow-hidden">
                        <CardHeader className="pb-3 border-b border-white/5 bg-slate-900">
                            <CardTitle className="text-lg flex justify-between items-center">
                                <span>Sanal Öğrenci Havuzu</span>
                                <span className="text-xs font-normal text-slate-400 bg-slate-800 px-2 py-1 rounded">{filteredPool.length} Öğrenci</span>
                            </CardTitle>
                            <div className="flex gap-2 mt-2">
                                {currentClass && (
                                    <Select value={selectedBranch} onValueChange={setSelectedBranch}>
                                        <SelectTrigger className="h-9 bg-slate-950 border-white/10 text-xs w-28"><SelectValue /></SelectTrigger>
                                        <SelectContent className="bg-slate-900 border-white/10 text-white">
                                            <SelectItem value="all">Tüm</SelectItem>
                                            {currentClass.branches?.map(b => <SelectItem key={b} value={b}>{b}</SelectItem>)}
                                        </SelectContent>
                                    </Select>
                                )}
                                <Button size="sm" variant="secondary" className="h-9 text-xs flex-1" onClick={addAllFiltered} disabled={filteredPool.length === 0}>
                                    <Users className="mr-2 h-3 w-3" /> Tümünü Ekle
                                </Button>
                                <Button size="icon" className="h-9 w-9 bg-cyan-600 hover:bg-cyan-500" onClick={() => setIsAddStudentOpen(true)} title="Sanal Öğrenci Ekle">
                                    <UserPlus className="h-4 w-4" />
                                </Button>
                            </div>
                        </CardHeader>
                        <CardContent className="p-2 flex-1 overflow-hidden">
                            <ScrollArea className="h-full pr-2">
                                {filteredPool.length === 0 ? (
                                    <div className="flex flex-col items-center justify-center py-12 px-4 text-center space-y-3 h-full">
                                        <div className="w-14 h-14 rounded-2xl bg-cyan-500/10 border border-cyan-500/20 flex items-center justify-center text-cyan-400 shadow-lg">
                                            <Users className="w-7 h-7" />
                                        </div>
                                        <div>
                                            <p className="text-sm font-bold text-slate-200">Bu sınıfta kayıtlı sanal öğrenci yok</p>
                                            <p className="text-xs text-slate-400 mt-1 max-w-xs">
                                                Hemen yarışmaya başlamak için tek tıkla 8 kişilik örnek sanal sınıf oluşturabilirsiniz.
                                            </p>
                                        </div>
                                        <Button 
                                            size="sm" 
                                            onClick={handleGenerateDemoStudents} 
                                            disabled={isAddingStudent}
                                            className="bg-cyan-600 hover:bg-cyan-500 text-white text-xs font-bold shadow-md rounded-xl mt-2 px-4 h-9"
                                        >
                                            {isAddingStudent ? <Loader2 className="w-3.5 h-3.5 animate-spin mr-1.5" /> : <Sparkles className="w-3.5 h-3.5 mr-1.5" />}
                                            Hızlı Örnek Sanal Sınıf Oluştur (8 Sanal Öğrenci)
                                        </Button>
                                    </div>
                                ) : (
                                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                                        {filteredPool.map(s => {
                                            const isSelected = selectedStudents.some(ss => ss.uid === s.uid);
                                            return <SetupStudentItem key={s.uid} student={s} isSelected={isSelected} onClick={() => !isSelected && addToSelection(s)} />
                                        })}
                                    </div>
                                )}
                            </ScrollArea>
                        </CardContent>
                    </Card>

                    <Card className="bg-slate-900/50 border-white/10 flex flex-col overflow-hidden shadow-2xl">
                        <CardHeader className="pb-3 border-b border-white/5 bg-slate-900">
                            <CardTitle className="text-lg flex justify-between items-center text-cyan-300">
                                <span>Yarışacaklar</span>
                                <span className="bg-cyan-900/50 text-cyan-300 px-2 py-1 rounded text-xs">{selectedStudents.length}</span>
                            </CardTitle>
                            <div className="flex justify-end mt-2">
                                <Button variant="ghost" size="sm" onClick={() => setSelectedStudents([])} disabled={selectedStudents.length === 0} className="h-8 text-xs text-red-400 hover:bg-red-950/30">
                                    <Trash2 className="mr-2 h-3 w-3" /> Temizle
                                </Button>
                            </div>
                        </CardHeader>
                        <CardContent className="p-2 flex-1 overflow-hidden bg-cyan-900/5">
                            <ScrollArea className="h-full pr-2">
                                <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                                    {selectedStudents.length > 0 ? selectedStudents.map(s => (
                                        <div key={s.uid} className="flex items-center justify-between p-2 rounded-lg bg-slate-800 border border-cyan-500/20 group">
                                            <div className="flex items-center gap-3">
                                                <Avatar className="h-8 w-8"><AvatarImage src={s.avatar} /><AvatarFallback className="text-[10px] bg-slate-900">{s.displayName?.charAt(0)}</AvatarFallback></Avatar>
                                                <span className="text-sm font-bold text-white truncate max-w-[120px]">{s.displayName}</span>
                                            </div>
                                            <Button size="icon" variant="ghost" className="h-7 w-7 text-slate-500 hover:text-red-400" onClick={() => removeFromSelection(s.uid)}>
                                                <X className="h-4 w-4" />
                                            </Button>
                                        </div>
                                    )) : (
                                        <div className="col-span-2 h-40 flex flex-col items-center justify-center text-slate-500 text-sm">
                                            <UserPlus className="h-8 w-8 mb-2 opacity-50" />
                                            Soldan öğrenci seçin.
                                        </div>
                                    )}
                                </div>
                            </ScrollArea>
                        </CardContent>
                        <CardFooter className="bg-slate-900 p-4 border-t border-white/5">
                            <Button 
                                size="lg" 
                                className="w-full h-14 text-xl font-black bg-emerald-600 hover:bg-emerald-500 shadow-lg shadow-emerald-900/20 rounded-xl"
                                disabled={selectedStudents.length === 0}
                                onClick={startGame}
                            >
                                <Sparkles className="mr-2 h-6 w-6" /> OYUNU BAŞLAT
                            </Button>
                        </CardFooter>
                    </Card>
                </div>

                <AddStudentDialog 
                    isOpen={isAddStudentOpen} 
                    onOpenChange={setIsAddStudentOpen} 
                    onAdd={handleAddGuest} 
                    isSaving={isAddingStudent} 
                    poolClassName={poolClassName}
                />
            </div>
        );
    }

    if (gamePhase === 'playing') {
        return (
            <div className={cn("min-h-screen bg-slate-950 text-white p-4 flex flex-col overflow-hidden font-sans", isFullscreen ? "p-0" : "")}>
                <header className="shrink-0 h-16 flex items-center justify-between bg-slate-900/80 backdrop-blur border-b border-white/10 px-6 rounded-2xl shadow-lg mb-4">
                    <div className="flex items-center gap-4">
                        <div className="p-2 bg-cyan-600 rounded-lg"><User className="text-white h-5 w-5" /></div>
                        <div>
                            <h1 className="text-lg font-black uppercase tracking-tight">Bireysel Yarışma</h1>
                            <p className="text-[10px] text-slate-400">{searchParams.get('courseName')} • {searchParams.get('topicName')}</p>
                        </div>
                    </div>
                    
                    <div className="flex items-center gap-2">
                        <Button 
                            size="sm" 
                            variant="ghost" 
                            onClick={() => { 
                                if (confirm("Yarışmadan çıkmak ve akıllı tahta menüsüne dönmek istiyor musunuz?")) {
                                    window.location.href = "/teacher/smartboard";
                                }
                            }} 
                            className="text-slate-400 hover:text-white hover:bg-white/10 text-xs"
                            title="Akıllı Tahta Menüsüne Çık"
                        >
                            <ArrowLeft className="mr-1.5 h-3.5 w-3.5" /> Çıkış
                        </Button>
                        <Button size="sm" variant="secondary" onClick={handleRandomStudent} className="bg-slate-800 text-cyan-400 hover:bg-slate-700">
                            <Shuffle className="mr-2 h-4 w-4" /> Rastgele
                        </Button>
                        <Button size="sm" onClick={handleFinish} className="bg-white text-slate-900 hover:bg-slate-200 font-bold">
                            <Flag className="mr-2 h-4 w-4"/> Bitir
                        </Button>
                        <FullscreenToggle className="bg-slate-800 text-white border-0" />
                    </div>
                </header>

                <div className="flex-1 bg-slate-900/30 rounded-2xl border border-white/5 p-4 overflow-y-auto custom-scrollbar min-h-0 relative">
                    <div className="grid grid-cols-2 md:grid-cols-3 lg:grid-cols-4 gap-3">
                        {sortedCompetitors.map((comp, idx) => (
                            <LeaderboardCard 
                                key={comp.uid} 
                                competitor={comp} 
                                rank={idx} 
                                onClick={() => setActiveCompetitorId(comp.uid)}
                                onAdjustScore={(e, delta) => handleAdjustScore(e, comp.uid, delta)}
                            />
                        ))}
                    </div>
                </div>

                <Dialog open={!!activeCompetitorId && !openedQuestion} onOpenChange={(open) => !open && setActiveCompetitorId(null)}>
                    <DialogContent className="bg-slate-900 border-white/10 text-white max-w-5xl h-[80vh] flex flex-col p-0 overflow-hidden">
                        <div className="p-6 border-b border-white/10 bg-slate-950 flex items-center justify-between">
                            <div className="flex items-center gap-4">
                                {activeCompetitor && (
                                    <Avatar className={cn("h-12 w-12 border-2", PLAYER_COLORS[activeCompetitor.colorIndex % PLAYER_COLORS.length].border)}>
                                        <AvatarImage src={activeCompetitor.avatar} />
                                        <AvatarFallback className="bg-slate-800 font-bold">{activeCompetitor.displayName.charAt(0)}</AvatarFallback>
                                    </Avatar>
                                )}
                                <div>
                                    <DialogHeader className="text-left space-y-0">
                                        <DialogTitle className="text-xl font-bold text-white flex items-center gap-2">
                                            {activeCompetitor?.displayName}
                                            <span className="text-xs bg-slate-800 px-2 py-1 rounded text-slate-400 font-normal">Soru Seçiyor</span>
                                        </DialogTitle>
                                        <DialogDescription className="sr-only">
                                            Yarışmacının soru kutularından birini seçmesi için sunulan panel.
                                        </DialogDescription>
                                    </DialogHeader>
                                </div>
                            </div>
                            <Button variant="ghost" onClick={() => setActiveCompetitorId(null)} className="text-slate-400 hover:text-white"><X className="h-6 w-6"/></Button>
                        </div>

                        <ScrollArea className="flex-1 p-6 bg-slate-900/50">
                            <div className="grid grid-cols-6 md:grid-cols-8 lg:grid-cols-10 gap-3 pb-8">
                                {questions.map((q, i) => {
                                    const qNum = i + 1;
                                    const isAnswered = answeredQuestions.includes(qNum);
                                    return (
                                        <button
                                            key={qNum}
                                            disabled={isAnswered}
                                            onClick={() => setOpenedQuestion({ number: qNum, question: q })}
                                            className={cn(
                                                "aspect-square rounded-xl flex items-center justify-center text-xl font-bold shadow-lg transition-all duration-200 border-b-4 active:border-b-0 active:translate-y-1 relative group overflow-hidden",
                                                isAnswered 
                                                    ? "bg-slate-800 text-slate-600 border-slate-800 cursor-not-allowed opacity-50" 
                                                    : "bg-slate-700 text-white border-slate-900 hover:bg-cyan-600 hover:border-cyan-800"
                                            )}
                                        >
                                            {isAnswered ? <Check className="opacity-20"/> : qNum}
                                            {!isAnswered && <div className="absolute inset-0 bg-white/10 opacity-0 group-hover:opacity-100 transition-opacity" />}
                                        </button>
                                    )
                                })}
                            </div>
                        </ScrollArea>
                    </DialogContent>
                </Dialog>

                {openedQuestion && (
                    <QuestionDialog
                        isOpen={!!openedQuestion}
                        onClose={() => { setOpenedQuestion(null); setActiveCompetitorId(null); }} 
                        questionData={openedQuestion}
                        onAnswer={handleAnswer}
                        timerDuration={questionTimer}
                        pointsConfig={{ mcq: { Kolay: 10, Orta: 15, Zor: 20 }, tf: { Kolay: 5, Orta: 10, Zor: 15 }, fitb: { Kolay: 10, Orta: 15, Zor: 20 } }} 
                        penaltyConfig={{ mcq: { Kolay: 5, Orta: 5, Zor: 5 }, tf: { Kolay: 10, Orta: 10, Zor: 10 }, fitb: { Kolay: 5, Orta: 5, Zor: 5 } }}
                        isFullscreen={isFullscreen}
                        activeStudentName={activeCompetitor?.displayName}
                    />
                )}
            </div>
        );
    }

    if (gamePhase === 'finished') {
        return (
            <div className="min-h-screen bg-slate-950 flex items-center justify-center p-6 text-center">
                <Card className="max-w-2xl w-full bg-slate-900 border-white/10 shadow-2xl overflow-hidden">
                    <div className="bg-gradient-to-r from-cyan-500 to-blue-500 h-2" />
                    <CardHeader className="pt-12 pb-6">
                        <Trophy className="h-24 w-24 mx-auto text-yellow-400 mb-6 animate-bounce" />
                        <CardTitle className="text-5xl font-black text-white uppercase">KAZANAN</CardTitle>
                    </CardHeader>
                    <CardContent className="pb-12">
                        {winner ? (
                            <div className="bg-cyan-500/10 border border-cyan-500/30 rounded-2xl p-8 inline-block">
                                <Avatar className="h-20 w-20 mx-auto mb-4 border-2 border-cyan-400">
                                    <AvatarImage src={winner.avatar} />
                                    <AvatarFallback className="text-xl bg-slate-900">{winner.displayName?.charAt(0)}</AvatarFallback>
                                </Avatar>
                                <h2 className="text-4xl font-black text-cyan-400 mb-2">{winner.displayName}</h2>
                                <p className="text-2xl text-white font-bold">{winner.score} PUAN</p>
                            </div>
                        ) : (
                            <h2 className="text-4xl font-black text-slate-300">OYUN BİTTİ!</h2>
                        )}
                        <p className="mt-8 text-slate-400">Tüm sorular cevaplandı.</p>
                    </CardContent>
                    <CardFooter className="bg-slate-950 p-8 flex justify-center gap-4">
                        <Button size="lg" className="h-14 px-8 text-lg font-bold bg-white text-slate-900 hover:bg-slate-200" onClick={() => window.location.reload()}>
                            <Repeat className="mr-2 h-5 w-5"/> Tekrar Oyna
                        </Button>
                        <Button asChild size="lg" variant="outline" className="h-14 px-8 text-lg bg-transparent border-white/10 text-slate-300 hover:text-white hover:bg-white/10">
                            <Link href="/teacher/smartboard"><Home className="mr-2 h-5 w-5"/> Çıkış</Link>
                        </Button>
                    </CardFooter>
                </Card>
            </div>
        );
    }

    return null;
}

export default function SmartboardBireyselOyunPage() {
  return (
    <Suspense fallback={<div className="h-screen w-full flex items-center justify-center bg-slate-950"><Loader2 className="h-16 w-16 animate-spin text-cyan-500" /></div>}>
        <IndividualCompetitionComponent />
    </Suspense>
  )
}
