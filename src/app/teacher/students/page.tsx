'use client';

import { useState, useEffect, useMemo, useCallback } from "react";
import { z } from "zod";
import { useRouter } from 'next/navigation';
import Link from 'next/link';

// UI Imports
import {
    Table, TableBody, TableCell, TableHead, TableHeader, TableRow,
} from "@/components/ui/table";
import {
    Card, CardContent, CardDescription, CardHeader, CardTitle,
} from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { 
    FilePenLine, Trash2, Loader2, UserPlus, MoreHorizontal, Users, Search, 
    UserCheck, UserCog, PlusCircle, ArrowLeft, ChevronLeft, ChevronRight,
    Star, X, TrendingUp
} from "lucide-react";
import {
    DropdownMenu, DropdownMenuContent, DropdownMenuItem, DropdownMenuLabel, DropdownMenuTrigger, DropdownMenuSeparator
} from "@/components/ui/dropdown-menu";
import {
    Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle,
} from "@/components/ui/dialog";
import {
    AlertDialog, AlertDialogAction, AlertDialogCancel, AlertDialogContent, AlertDialogDescription, AlertDialogFooter, AlertDialogHeader, AlertDialogTitle, AlertDialogTrigger,
} from "@/components/ui/alert-dialog";
import { Label } from '@/components/ui/label';
import { Input } from '@/components/ui/input';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select';
import { Badge } from '@/components/ui/badge';
import { Textarea } from '@/components/ui/textarea';
import { Tabs, TabsList, TabsTrigger, TabsContent } from "@/components/ui/tabs";

// Firebase and Actions
import { useToast } from "@/hooks/use-toast";
import {
    getStudentData,
    saveUser,
    bulkAddStudents,
    approveStudent,
    approveBulkStudents,
    addStudentScore,
    addBulkStudentScore,
    deleteStudentUser,
    deleteBulkStudentUsers,
} from "./actions";
import { computeAdventureStats } from "@/lib/elifba-adventure-data";
import { TeacherShell } from "@/components/teacher-shell";

// Types
import type { UserProfile, SchoolClass, School } from "@/lib/types";
import { format } from "date-fns";
import { tr } from "date-fns/locale";
import { UserEditorDialog } from "@/components/user-editor-dialog";
import { UserAvatar } from "@/components/user-avatar";
import { useAuth } from "@/context/auth-context";

// --- COMPONENTS ---

// Puan Verme Dialog Bileşeni
function ScoreDialog({ 
    isOpen, 
    onOpenChange, 
    student, 
    onSave 
}: { 
    isOpen: boolean, 
    onOpenChange: (open: boolean) => void, 
    student: UserProfile | null, 
    onSave: (uid: string, score: number, reason: string) => Promise<void> 
}) {
    const [score, setScore] = useState<number | string>("");
    const [reason, setReason] = useState("");
    const [isSubmitting, setIsSubmitting] = useState(false);

    useEffect(() => {
        if (isOpen) {
            setScore("");
            setReason("");
            setIsSubmitting(false);
        }
    }, [isOpen]);

    const handleSave = async () => {
        if (!student || !score || !reason.trim()) return;
        setIsSubmitting(true);
        await onSave(student.uid, Number(score), reason);
        setIsSubmitting(false);
        onOpenChange(false);
    };

    const predefinedScores = [5, 10, 20, -5, -10];

    return (
        <Dialog open={isOpen} onOpenChange={onOpenChange}>
            <DialogContent className="bg-white border-slate-200 text-slate-900 sm:max-w-[425px]">
                <DialogHeader>
                    <DialogTitle className="flex items-center gap-2 text-amber-600">
                        <Star className="h-5 w-5 fill-amber-400 text-amber-500" />
                        Puan İşlemi
                    </DialogTitle>
                    <DialogDescription className="text-slate-600">
                        <span className="font-bold text-slate-900">{student?.displayName}</span> adlı öğrenciye puan verin.
                    </DialogDescription>
                </DialogHeader>
                <div className="grid gap-4 py-4">
                    <div className="space-y-2">
                        <Label className="text-slate-700 font-semibold">Hızlı Seçim</Label>
                        <div className="flex flex-wrap gap-2">
                            {predefinedScores.map((s) => (
                                <Button
                                    key={s}
                                    type="button"
                                    variant="outline"
                                    size="sm"
                                    onClick={() => setScore(s)}
                                    className={`border-slate-200 hover:bg-indigo-50 ${Number(score) === s ? 'bg-indigo-600 border-indigo-600 text-white hover:bg-indigo-700' : 'text-slate-700 bg-slate-50'}`}
                                >
                                    {s > 0 ? `+${s}` : s}
                                </Button>
                            ))}
                        </div>
                    </div>
                    <div className="grid grid-cols-4 items-center gap-4">
                        <Label htmlFor="score" className="text-right text-slate-700">Puan</Label>
                        <Input
                            id="score"
                            type="number"
                            value={score}
                            onChange={(e) => setScore(e.target.value)}
                            placeholder="Örn: 15"
                            className="col-span-3 bg-white border-slate-200 text-slate-900 focus:border-indigo-500"
                        />
                    </div>
                    <div className="grid grid-cols-4 items-center gap-4">
                        <Label htmlFor="reason" className="text-right text-slate-700">Açıklama</Label>
                        <Textarea
                            id="reason"
                            value={reason}
                            onChange={(e) => setReason(e.target.value)}
                            placeholder="Örn: Derse aktif katılım..."
                            className="col-span-3 bg-white border-slate-200 text-slate-900 focus:border-indigo-500 min-h-[80px]"
                        />
                    </div>
                </div>
                <DialogFooter>
                    <Button 
                        onClick={handleSave} 
                        disabled={isSubmitting || !score || !reason.trim()}
                        className="bg-emerald-600 hover:bg-emerald-700 text-white font-bold w-full sm:w-auto"
                    >
                        {isSubmitting ? <Loader2 className="mr-2 h-4 w-4 animate-spin" /> : <UserCheck className="mr-2 h-4 w-4" />}
                        Kaydet
                    </Button>
                </DialogFooter>
            </DialogContent>
        </Dialog>
    );
}

// StudentTable
function StudentTable({ 
    students, 
    isLoading, 
    onEdit, 
    onDelete, 
    onAddScore,
    selectedIds,
    onSelect,
    onSelectAll
}: { 
    students: UserProfile[], 
    isLoading: boolean, 
    onEdit: (student: UserProfile) => void,
    onDelete: (studentId: string) => void,
    onAddScore: (student: UserProfile) => void,
    onClassChange: (studentId: string, newClassName: string) => void,
    allClasses: SchoolClass[],
    selectedIds: string[],
    onSelect: (uid: string) => void,
    onSelectAll: (checked: boolean) => void
}) {
    const isAllSelected = students.length > 0 && students.every(s => selectedIds.includes(s.uid));
    const isSomeSelected = students.some(s => selectedIds.includes(s.uid)) && !isAllSelected;

    if (isLoading) {
        return <div className="flex justify-center items-center h-48"><Loader2 className="h-12 w-12 animate-spin text-indigo-600" /></div>;
    }
    
    return (
        <div className="rounded-2xl border border-slate-200 overflow-x-auto bg-white shadow-sm">
            <Table>
                <TableHeader className="bg-slate-50/90">
                    <TableRow className="border-slate-200 hover:bg-transparent">
                        <TableHead className="w-[40px] pl-4">
                            <input 
                                type="checkbox"
                                className="h-4 w-4 rounded border-slate-300 bg-white text-indigo-600 focus:ring-indigo-500 cursor-pointer accent-indigo-600"
                                checked={isAllSelected}
                                ref={input => { if (input) input.indeterminate = isSomeSelected; }}
                                onChange={(e) => onSelectAll(e.target.checked)}
                            />
                        </TableHead>
                        <TableHead className="text-slate-700 font-bold">Öğrenci</TableHead>
                        <TableHead className="text-slate-700 font-bold">Sınıf/Şube</TableHead>
                        <TableHead className="text-slate-700 font-bold">Elifba Macerası</TableHead>
                        <TableHead className="text-slate-700 font-bold text-right">Puan</TableHead>
                        <TableHead className="text-right text-slate-700 font-bold">Eylemler</TableHead>
                    </TableRow>
                </TableHeader>
                <TableBody>
                    {students.length > 0 ? students.map((student) => {
                        const isSelected = selectedIds.includes(student.uid);
                        const advStats = computeAdventureStats(student.elifbaAdventure);
                        return (
                        <TableRow key={student.uid} className={`border-slate-100 hover:bg-indigo-50/40 transition-colors group ${isSelected ? 'bg-indigo-50 hover:bg-indigo-100/70' : ''}`}>
                            <TableCell className="pl-4">
                                <input 
                                    type="checkbox"
                                    className="h-4 w-4 rounded border-slate-300 bg-white text-indigo-600 focus:ring-indigo-500 cursor-pointer accent-indigo-600"
                                    checked={isSelected}
                                    onChange={() => onSelect(student.uid)}
                                />
                            </TableCell>
                            <TableCell>
                                <Link href={`/teacher/students/${student.uid}`} className="flex items-center gap-3">
                                    <UserAvatar user={student} className="h-10 w-10 border border-slate-200"/>
                                    <div>
                                        <span className="font-bold text-slate-900 group-hover:text-indigo-700 transition-colors block">{student.displayName}</span>
                                        {student.username && (
                                            <span className="text-xs text-slate-500 font-mono">@{student.username}</span>
                                        )}
                                    </div>
                                </Link>
                            </TableCell>
                            <TableCell>
                                <Badge variant="secondary" className="bg-slate-100 text-slate-700 border border-slate-200 whitespace-nowrap">
                                    {student.class || 'Sınıfsız'}
                                </Badge>
                            </TableCell>
                            <TableCell>
                                <Link href={`/teacher/students/${student.uid}`}>
                                    {student.elifbaAdventure?.curriculumVersion === 'diyanet_30' ? (
                                        <Badge className="bg-emerald-50 text-emerald-700 border border-emerald-200 hover:bg-emerald-100 cursor-pointer font-bold whitespace-nowrap">
                                            🗺️ Adım {student.elifbaAdventure.unlockedStage}/30 • ⭐ {advStats.totalStars}
                                        </Badge>
                                    ) : (
                                        <span className="text-xs text-slate-400 italic hover:text-slate-600">Başlamadı</span>
                                    )}
                                </Link>
                            </TableCell>
                             <TableCell className="text-right font-bold text-lg text-amber-600 font-mono whitespace-nowrap">
                                {student.score || 0}
                            </TableCell>
                            <TableCell className="text-right">
                                <div className="inline-flex items-center gap-1 justify-end">
                                 <Button size="sm" variant="outline" onClick={() => onAddScore(student)} className="h-8 px-2.5 text-amber-700 border-amber-200 bg-amber-50 hover:bg-amber-100 font-semibold">
                                     <Star className="h-3.5 w-3.5 mr-1 fill-amber-400 text-amber-500" /> +Puan
                                 </Button>
                                 <DropdownMenu>
                                     <DropdownMenuTrigger asChild>
                                         <Button size="icon" variant="ghost" className="text-slate-500 hover:text-slate-900 hover:bg-slate-100">
                                             <MoreHorizontal className="h-5 w-5" />
                                         </Button>
                                     </DropdownMenuTrigger>
                                     <DropdownMenuContent align="end" className="bg-white border-slate-200 text-slate-800 w-52">
                                         <DropdownMenuLabel className="text-slate-400 text-xs uppercase tracking-wider">Seçenekler</DropdownMenuLabel>

                                         <DropdownMenuItem asChild className="focus:bg-emerald-50 cursor-pointer text-emerald-700 focus:text-emerald-800">
                                             <Link href={`/teacher/students/${student.uid}`}>
                                                 <TrendingUp className="mr-2 h-4 w-4" /> Gelişim &amp; Elifba Takibi
                                             </Link>
                                         </DropdownMenuItem>
                                         
                                         <DropdownMenuItem onClick={() => onAddScore(student)} className="focus:bg-amber-50 cursor-pointer text-amber-700 focus:text-amber-800">
                                             <Star className="mr-2 h-4 w-4" /> Puan Ver
                                         </DropdownMenuItem>
                                         
                                         <DropdownMenuSeparator className="bg-slate-100" />

                                         <DropdownMenuItem onClick={() => onEdit(student)} className="focus:bg-slate-100 cursor-pointer">
                                             <FilePenLine className="mr-2 h-4 w-4 text-emerald-600" /> Düzenle
                                         </DropdownMenuItem>
                                         
                                         <AlertDialog>
                                             <AlertDialogTrigger asChild>
                                                 <div className="relative flex cursor-pointer select-none items-center rounded-sm px-2 py-1.5 text-sm outline-none transition-colors text-red-600 hover:bg-red-50 hover:text-red-700 w-full">
                                                     <Trash2 className="mr-2 h-4 w-4" /> Sil
                                                 </div>
                                             </AlertDialogTrigger>
                                             <AlertDialogContent className="bg-white border-slate-200 text-slate-900">
                                                 <AlertDialogHeader>
                                                     <AlertDialogTitle className="text-red-600">Emin misiniz?</AlertDialogTitle>
                                                     <AlertDialogDescription className="text-slate-600">
                                                         "{student.displayName}" adlı öğrenci ve tüm verileri kalıcı olarak silinecektir.
                                                     </AlertDialogDescription>
                                                 </AlertDialogHeader>
                                                 <AlertDialogFooter>
                                                     <AlertDialogCancel className="border-slate-200 text-slate-700 hover:bg-slate-50">İptal</AlertDialogCancel>
                                                     <AlertDialogAction onClick={() => onDelete(student.uid)} className="bg-red-600 hover:bg-red-700 text-white">
                                                         Evet, Sil
                                                     </AlertDialogAction>
                                                 </AlertDialogFooter>
                                             </AlertDialogContent>
                                         </AlertDialog>
                                     </DropdownMenuContent>
                                 </DropdownMenu>
                                </div>
                            </TableCell>
                        </TableRow>
                        )
                    }) : (
                        <TableRow>
                            <TableCell colSpan={6} className="h-24 text-center text-slate-500 italic">Bu görünümde öğrenci bulunmuyor.</TableCell>
                        </TableRow>
                    )}
                </TableBody>
            </Table>
        </div>
    );
}

// PendingStudentTable
function PendingStudentTable({ students, onApprove, onDelete }: { students: UserProfile[], onApprove: (uid: string) => void, onDelete: (uid: string) => void }) {
    return (
        <div className="rounded-2xl border border-slate-200 overflow-x-auto bg-white shadow-sm">
             <Table>
                <TableHeader className="bg-slate-50">
                    <TableRow className="border-slate-200 hover:bg-transparent">
                        <TableHead className="text-slate-700 font-bold">Öğrenci</TableHead>
                        <TableHead className="text-slate-700 font-bold">Okul</TableHead>
                        <TableHead className="text-slate-700 font-bold">Sınıf/Şube</TableHead>
                        <TableHead className="text-slate-700 font-bold">Kayıt Tarihi</TableHead>
                        <TableHead className="text-right text-slate-700 font-bold">Eylemler</TableHead>
                    </TableRow>
                </TableHeader>
                <TableBody>
                     {students.length > 0 ? students.map(student => (
                        <TableRow key={student.uid} className="border-slate-100">
                             <TableCell>
                                <div className="flex items-center gap-3">
                                    <UserAvatar user={student} className="h-10 w-10 border border-slate-200"/>
                                    <div>
                                        <span className="font-bold text-slate-900 block">{student.displayName}</span>
                                        {(student.username || student.email) && (
                                            <span className="text-xs text-slate-500 block font-normal">
                                                {student.username ? `@${student.username}` : ''}{student.username && student.email ? ' · ' : ''}{student.email || ''}
                                            </span>
                                        )}
                                    </div>
                                </div>
                            </TableCell>
                             <TableCell>
                                <Badge variant="outline" className="bg-slate-50 text-slate-700 border-slate-200">{student.schoolName || '-'}</Badge>
                            </TableCell>
                            <TableCell>
                                <Badge variant="secondary" className="bg-slate-100 text-slate-700 border-slate-200">{student.class || 'Sınıfsız'}</Badge>
                            </TableCell>
                            <TableCell className="text-slate-600 text-sm whitespace-nowrap">
                                {student.createdAt ? format(new Date(student.createdAt), 'dd MMMM yyyy', { locale: tr }) : 'Bilinmiyor'}
                            </TableCell>
                            <TableCell className="text-right space-x-2 whitespace-nowrap">
                                <Button size="sm" className="bg-emerald-600 hover:bg-emerald-700 text-white font-bold" onClick={() => onApprove(student.uid)}>
                                    <UserCheck className="mr-2 h-4 w-4"/> Onayla
                                </Button>
                                <AlertDialog>
                                     <AlertDialogTrigger asChild>
                                        <Button size="sm" variant="destructive" className="bg-red-50 hover:bg-red-100 text-red-700 border border-red-200">
                                            <Trash2 className="mr-2 h-4 w-4"/> Reddet
                                        </Button>
                                     </AlertDialogTrigger>
                                     <AlertDialogContent className="bg-white border-slate-200 text-slate-900">
                                         <AlertDialogHeader>
                                             <AlertDialogTitle>İsteği Reddet</AlertDialogTitle>
                                             <AlertDialogDescription className="text-slate-600">"{student.displayName}" adlı öğrencinin kayıt isteğini reddetmek istediğinize emin misiniz? Kullanıcı kalıcı olarak silinecektir.</AlertDialogDescription>
                                         </AlertDialogHeader>
                                         <AlertDialogFooter>
                                             <AlertDialogCancel className="border-slate-200 text-slate-700 hover:bg-slate-50">İptal</AlertDialogCancel>
                                             <AlertDialogAction onClick={() => onDelete(student.uid)} className="bg-red-600 hover:bg-red-700 text-white border-none">Evet, Reddet ve Sil</AlertDialogAction>
                                         </AlertDialogFooter>
                                     </AlertDialogContent>
                                </AlertDialog>
                            </TableCell>
                        </TableRow>
                      )) : (
                        <TableRow>
                            <TableCell colSpan={5} className="h-24 text-center text-slate-500 italic">Onay bekleyen öğrenci bulunmuyor.</TableCell>
                        </TableRow>
                      )}
                </TableBody>
            </Table>
        </div>
    )
}

// --- SCHEMA ---
const UserEditorSchema = z.object({
  uid: z.string().optional(),
  displayName: z.string().min(3, "Ad Soyad en az 3 karakter olmalıdır."),
  username: z.string().optional(),
  email: z.string().optional(),
  role: z.enum(['student', 'teacher', 'superadmin', 'guest']).optional().default('student'),
  password: z.string().optional(),
  classId: z.string().nullable().optional(),
  branch: z.string().nullable().optional(),
  schoolId: z.string().nullable().optional(),
  newSchoolName: z.string().optional(),
  score: z.coerce.number().optional().default(0),
}).refine(data => {
    if (!data.uid && (!data.password || data.password.length < 6)) {
      return false;
    }
    if (data.uid && data.password && data.password.length > 0 && data.password.length < 6) {
      return false;
    }
    if(data.schoolId === 'new' && (!data.newSchoolName || data.newSchoolName.trim() === '')) {
        return false;
    }
    return true;
}, {
    message: "Yeni kullanıcı için şifre zorunludur ve en az 6 karakter olmalıdır. Yeni okul adı boş bırakılamaz.",
    path: ["password"],
});

// --- PAGE COMPONENT ---

export default function StudentsPage() {
    const { user: currentUser } = useAuth();
    const router = useRouter();
    const [allStudents, setAllStudents] = useState<UserProfile[]>([]);
    const [classes, setClasses] = useState<SchoolClass[]>([]);
    const [schools, setSchools] = useState<School[]>([]);
    const [isLoading, setIsLoading] = useState(true);
  
    const [activeClassId, setActiveClassId] = useState<string>('all');
    const [activeBranch, setActiveBranch] = useState<string>('all');
    
    // Filtreler
    const [bulkClassId, setBulkClassId] = useState<string>('');
    const [bulkBranch, setBulkBranch] = useState<string>('');
    const [bulkSchoolId, setBulkSchoolId] = useState('');
    const [newBulkSchoolName, setNewBulkSchoolName] = useState('');
    const [schoolFilter, setSchoolFilter] = useState('all');
  
    const [isSaving, setIsSaving] = useState(false);
    const [bulkStudentNames, setBulkStudentNames] = useState("");
    const [newStudentName, setNewStudentName] = useState("");

    const [searchTerm, setSearchTerm] = useState("");
    const [dialogState, setDialogState] = useState<{isOpen: boolean; user: Partial<UserProfile> | null}>({isOpen: false, user: null});
  
    // Puan Dialog State
    const [scoreDialogState, setScoreDialogState] = useState<{isOpen: boolean; student: UserProfile | null}>({isOpen: false, student: null});

    // Pagination State
    const [currentPage, setCurrentPage] = useState(1);
    const itemsPerPage = 10; 

    // --- YENİ STATE: TOPLU SİLME VE HIZLI İŞLEMLER ---
    const [selectedStudentIds, setSelectedStudentIds] = useState<string[]>([]);
    const [isBulkDeleting, setIsBulkDeleting] = useState(false);
    const [isBulkApproving, setIsBulkApproving] = useState(false);
    const [isBulkScoring, setIsBulkScoring] = useState(false);
    const [bulkScoreDialogOpen, setBulkScoreDialogOpen] = useState(false);
    const [bulkScoreAmount, setBulkScoreAmount] = useState<string>("10");
    const [bulkScoreReason, setBulkScoreReason] = useState<string>("Derse aktif katılım");
    const [createdAccounts, setCreatedAccounts] = useState<Array<{ displayName: string; username: string; email: string; tempPassword: string }>>([]);

    const { toast } = useToast();

    const fetchAllData = useCallback(async () => {
        setIsLoading(true);
        try {
            const sanitizedTeacher = currentUser ? {
                uid: currentUser.uid,
                role: currentUser.role,
                schoolName: currentUser.schoolName,
                displayName: currentUser.displayName || '',
                email: currentUser.email || '',
            } as any : undefined;

            const { students, classes, schools } = await getStudentData(sanitizedTeacher);
            setAllStudents(students);
            
            const sortedClasses = [...classes].sort((a, b) => a.name.localeCompare(b.name, undefined, { numeric: true }));
            setClasses(sortedClasses);
            setSchools(schools);

            if (currentUser?.role === 'teacher' && currentUser.schoolName) {
                const teacherSchool = schools.find(s => s.name === currentUser.schoolName);
                if (teacherSchool) {
                    setSchoolFilter(prev => prev !== teacherSchool.id ? teacherSchool.id : prev); 
                    setBulkSchoolId(prev => prev !== teacherSchool.id ? teacherSchool.id : prev);
                }
            }

        } catch (error) {
            console.error("Error fetching data:", error);
            toast({ title: "Hata", description: "Veri alınırken bir hata oluştu.", variant: "destructive" });
        } finally {
            setIsLoading(false);
        }
    }, [toast, currentUser?.uid, currentUser?.role, currentUser?.schoolName]);

    useEffect(() => {
        if(currentUser?.uid) {
            fetchAllData();
        }
    }, [fetchAllData, currentUser?.uid]);

    useEffect(() => {
        setCurrentPage(1);
        setSelectedStudentIds([]); // Filtre değişince seçimleri sıfırla
    }, [activeClassId, activeBranch, schoolFilter, searchTerm]);
  
    const handleDeleteUser = async (userId: string) => {
        const originalUsers = [...allStudents];
        setAllStudents(prev => prev.filter(s => s.uid !== userId));
        const result = await deleteStudentUser(userId);
        if (result.success) {
            toast({ title: "Başarılı", description: "Kullanıcı silindi." });
            await fetchAllData();
            setSelectedStudentIds(prev => prev.filter(id => id !== userId));
        } else {
              toast({ title: "Hata", description: result.error || "Kullanıcı silinirken bir hata oluştu.", variant: "destructive" });
              setAllStudents(originalUsers);
        }
    }

    const handleBulkDelete = async () => {
        if (selectedStudentIds.length === 0) return;
        setIsBulkDeleting(true);
        const originalUsers = [...allStudents];
        setAllStudents(prev => prev.filter(s => !selectedStudentIds.includes(s.uid)));

        try {
            const result = await deleteBulkStudentUsers(selectedStudentIds);
            if (result.success) {
                 toast({ title: "Başarılı", description: `${result.count || selectedStudentIds.length} öğrenci başarıyla silindi.` });
                 setSelectedStudentIds([]);
                 await fetchAllData();
            } else {
                 toast({ title: "Hata", description: result.error || "Toplu silme yapılamadı.", variant: "destructive" });
                 setAllStudents(originalUsers);
            }
        } catch (error) {
            console.error("Bulk delete error", error);
            toast({ title: "Hata", description: "Toplu silme işleminde bir hata oluştu.", variant: "destructive" });
            setAllStudents(originalUsers);
        } finally {
            setIsBulkDeleting(false);
        }
    };

    const handleBulkApproveAll = async () => {
        if (pendingStudents.length === 0) return;
        setIsBulkApproving(true);
        const ids = pendingStudents.map(s => s.uid);
        const res = await approveBulkStudents(ids);
        if (res.success) {
            toast({ title: "Tümü Onaylandı!", description: `${res.count || ids.length} öğrenci aktif edildi.` });
            await fetchAllData();
        } else {
            toast({ title: "Hata", description: res.error || "Toplu onay başarısız.", variant: "destructive" });
        }
        setIsBulkApproving(false);
    };

    const handleBulkScoreSubmit = async () => {
        if (selectedStudentIds.length === 0 || !bulkScoreAmount || !bulkScoreReason.trim()) return;
        setIsBulkScoring(true);
        const res = await addBulkStudentScore(selectedStudentIds, Number(bulkScoreAmount), bulkScoreReason.trim());
        if (res.success) {
            toast({ title: "Toplu Puan Eklendi", description: `${res.count || selectedStudentIds.length} öğrenciye ${Number(bulkScoreAmount) > 0 ? `+${bulkScoreAmount}` : bulkScoreAmount} puan verildi.` });
            setBulkScoreDialogOpen(false);
            setSelectedStudentIds([]);
            await fetchAllData();
        } else {
            toast({ title: "Hata", description: res.error || "Puan eklenemedi.", variant: "destructive" });
        }
        setIsBulkScoring(false);
    };
  
    const handleApproveStudent = async (uid: string) => {
        const originalStudents = [...allStudents];
        setAllStudents(prev => prev.map(s => s.uid === uid ? { ...s, role: 'student' } : s));
        const result = await approveStudent(uid);
        if (result.success) {
            toast({ title: "Başarılı!", description: "Öğrenci hesabı onaylandı ve aktif hale getirildi." });
            fetchAllData();
        } else {
            toast({ title: "Onaylama Hatası", description: result.error, variant: "destructive" });
            setAllStudents(originalStudents);
        }
    };
  
    const handleOpenDialog = (user: Partial<UserProfile> | null = null, role: 'student' | 'teacher' | 'guest' = 'student') => {
        const defaultUser = { role: role, schoolName: currentUser?.schoolName || '' };
        setDialogState({ isOpen: true, user: user || defaultUser });
    };

    const handleAddScoreClick = (student: UserProfile) => {
        setScoreDialogState({ isOpen: true, student });
    };

    const handleScoreSave = async (uid: string, score: number, reason: string) => {
        const result = await addStudentScore(uid, score, reason);
        if (result.success) {
            toast({ title: "Puan Eklendi", description: `${score} puan başarıyla eklendi.` });
            await fetchAllData(); 
        } else {
            toast({ title: "Hata", description: result.error, variant: "destructive" });
        }
    };

    const handleSaveUser = async (data: z.infer<typeof UserEditorSchema>) => {
        setIsSaving(true);
        let schoolName: string | undefined;
        if(currentUser?.role === 'teacher') {
            schoolName = currentUser.schoolName;
        } else {
            schoolName = data.schoolId === 'new' ? data.newSchoolName : schools.find(s => s.id === data.schoolId)?.name;
        }

        const fullClassName = data.classId && data.branch 
            ? `${classes.find(c => c.id === data.classId)?.name} - ${data.branch}` 
            : data.classId 
            ? classes.find(c => c.id === data.classId)?.name 
            : undefined;

        const roleToSave = currentUser?.role === 'teacher' ? 'student' : data.role;
        let passwordToSave = data.password;
        if (!data.uid && roleToSave === 'student') {
            passwordToSave = '123456';
        }

        const dataToSave = {
            ...data,
            role: roleToSave,
            class: fullClassName,
            schoolName: schoolName,
            password: passwordToSave,
        };

        const result = await saveUser(dataToSave);
        if (result.success) {
            toast({ title: "Başarılı", description: `Kullanıcı ${data.uid ? 'güncellendi' : 'oluşturuldu'}.` });
            await fetchAllData();
            setDialogState({ isOpen: false, user: null });
        } else {
            toast({ title: "Hata", description: result.error, variant: "destructive" });
        }
        setIsSaving(false);
    };

    const handleAddSingleStudent = async (e: React.FormEvent) => {
        e.preventDefault();
        if (!currentUser || !selectedBulkClassData || !bulkBranch || bulkBranch === 'all' || !newStudentName.trim()) {
            toast({title: "Eksik Bilgi", description: "Lütfen bir sınıf, şube seçin ve öğrenci adı girin.", variant: "destructive"});
            return;
        }

        let schoolNameToAdd = newBulkSchoolName;
        if(currentUser.role === 'teacher') {
            schoolNameToAdd = currentUser.schoolName || '';
        } else {
            if(bulkSchoolId === 'new') {
                if(!newBulkSchoolName.trim()) {
                    toast({title: "Eksik Bilgi", description: "Yeni okul adını giriniz.", variant: "destructive"});
                    return;
                }
                 schoolNameToAdd = newBulkSchoolName.trim();
            } else {
                schoolNameToAdd = schools.find(s => s.id === bulkSchoolId)?.name || '';
            }
        }
        
        if (!schoolNameToAdd) {
            toast({title: "Eksik Bilgi", description: "Okul bilgisi bulunamadı.", variant: "destructive"});
            return;
        }

        setIsSaving(true);
        const fullClassName = `${selectedBulkClassData.name} - ${bulkBranch}`;
        const result = await saveUser({
            displayName: newStudentName,
            role: 'student',
            class: fullClassName,
            schoolName: schoolNameToAdd,
            password: '123456'
        });

        if (result.success) {
            toast({title: "Başarılı", description: `${newStudentName} eklendi (Şifre: 123456).`});
            setNewStudentName("");
            await fetchAllData();
        } else {
            toast({title: "Hata", description: result.error, variant: "destructive"});
        }
        setIsSaving(false);
    };

    const handleBulkAdd = async (e: React.FormEvent) => {
      e.preventDefault();
      let schoolNameForBulk: string | undefined;
        if (currentUser?.role === 'teacher') {
            schoolNameForBulk = currentUser.schoolName;
        } else {
            if (bulkSchoolId === 'new') {
                schoolNameForBulk = newBulkSchoolName.trim();
            } else {
                schoolNameForBulk = schools.find(s => s.id === bulkSchoolId)?.name;
            }
        }
        if (!selectedBulkClassData || !bulkBranch || !bulkStudentNames.trim() || !schoolNameForBulk) {
            toast({title: "Eksik Bilgi", description: "Lütfen bir sınıf, şube, okul seçin ve öğrenci adları girin.", variant: "destructive"});
            return;
        }
        setIsSaving(true);
        const className = `${selectedBulkClassData.name} - ${bulkBranch}`;
        const names = bulkStudentNames.split('\n').map(name => name.trim()).filter(Boolean);
        const result = await bulkAddStudents(names, className, schoolNameForBulk, currentUser?.uid);
        if (result.createdAccounts && result.createdAccounts.length > 0) {
            setCreatedAccounts(result.createdAccounts);
        }
        if (result.success) {
            toast({title: "Başarılı", description: `${result.successCount} öğrenci eklendi.`});
            setBulkStudentNames("");
            await fetchAllData();
        } else {
            toast({title: "Hata", description: result.error, variant: "destructive"});
        }
        setIsSaving(false);
    }
  
    const selectedClass = useMemo(() => classes.find(c => c.id === activeClassId), [activeClassId, classes]);
    const selectedBulkClassData = classes.find(c => c.id === bulkClassId);

    const filteredStudents = useMemo(() => {
        let list = allStudents.filter(s => s.role === 'student'); 
        if (currentUser?.role === 'superadmin') {
            if(schoolFilter !== 'all') {
                const selectedSchool = schools.find(s => s.id === schoolFilter);
                if (selectedSchool) {
                    list = list.filter(s => s.schoolName === selectedSchool.name);
                }
            }
        } 
        else if (currentUser?.role === 'teacher') {
            if (currentUser.schoolName) {
                const teacherSchool = currentUser.schoolName.trim().toLocaleLowerCase('tr');
                list = list.filter(s => s.schoolName && s.schoolName.trim().toLocaleLowerCase('tr') === teacherSchool);
            } else {
                list = [];
            }
        }
        if (activeClassId !== 'all' && selectedClass) {
            if (activeBranch === 'all') {
                list = list.filter(s => s.class?.startsWith(selectedClass.name));
            } else {
                list = list.filter(s => s.class === `${selectedClass.name} - ${activeBranch}`);
            }
        }
        if (searchTerm) {
            const lowercasedTerm = searchTerm.toLowerCase();
            list = list.filter(s => s.displayName && s.displayName.toLowerCase().includes(lowercasedTerm));
        }
        return list.sort((a, b) => (a.displayName || '').localeCompare(b.displayName || '', 'tr'));
    }, [allStudents, activeClassId, activeBranch, selectedClass, searchTerm, schoolFilter, schools, currentUser?.role, currentUser?.schoolName]);
  
    const totalPages = Math.ceil(filteredStudents.length / itemsPerPage);
    const paginatedStudents = useMemo(() => {
        const startIndex = (currentPage - 1) * itemsPerPage;
        const endIndex = startIndex + itemsPerPage;
        return filteredStudents.slice(startIndex, endIndex);
    }, [filteredStudents, currentPage]);

    const pendingStudents = useMemo(() => {
      let pending = allStudents.filter(s => s.role === 'pending');
      if (currentUser?.role === 'teacher' && currentUser.schoolName) {
          const teacherSchoolNormalized = currentUser.schoolName.trim().toLocaleLowerCase('tr');
          pending = pending.filter(s => {
              const studentSchoolNormalized = s.schoolName ? s.schoolName.trim().toLocaleLowerCase('tr') : '';
              return studentSchoolNormalized === teacherSchoolNormalized;
          });
      }
      return pending.sort((a,b) => (b.createdAt || 0) < (a.createdAt || 0) ? -1 : 1);
    }, [allStudents, currentUser?.role, currentUser?.schoolName]);

    // --- YENİ: Seçim İşleyicileri ---
    const handleSelectUser = (uid: string) => {
        setSelectedStudentIds(prev => 
            prev.includes(uid) 
            ? prev.filter(id => id !== uid) 
            : [...prev, uid]
        );
    };

    const handleSelectAll = (checked: boolean) => {
        if (checked) {
            const idsToSelect = paginatedStudents.map(s => s.uid);
            setSelectedStudentIds(prev => Array.from(new Set([...prev, ...idsToSelect])));
        } else {
            const idsToDeselect = paginatedStudents.map(s => s.uid);
            setSelectedStudentIds(prev => prev.filter(id => !idsToDeselect.includes(id)));
        }
    };

    if (isLoading) {
        return (
            <TeacherShell title="Öğrenci Yönetimi" subtitle="Kayıtlı öğrenciler yükleniyor...">
                <div className="flex h-64 w-full items-center justify-center">
                    <Loader2 className="h-12 w-12 animate-spin text-indigo-600" />
                </div>
            </TeacherShell>
        );
    }
  
    return (
        <TeacherShell
            title="Öğrenci Yönetimi"
            subtitle="Kayıtlı öğrencileri listeleyin, puan verin, yeni hesap ekleyin ve bekleyenleri onaylayın."
            badge={`${filteredStudents.length} Öğrenci`}
            icon={<UserCog className="h-5 w-5" />}
        >
                <Tabs defaultValue="list" className="space-y-6">
                    <div className="bg-white/90 p-1.5 rounded-2xl border border-slate-200 shadow-sm inline-flex flex-wrap">
                        <TabsList className="bg-transparent border-0 p-0 h-auto flex flex-wrap gap-1.5">
                            <TabsTrigger value="list" className="data-[state=active]:bg-indigo-600 data-[state=active]:text-white text-slate-600 px-5 py-2.5 rounded-xl transition-all font-bold">
                                <Users className="mr-2 h-4 w-4"/> Öğrenci Listesi
                            </TabsTrigger>
                            <TabsTrigger value="pending" className="data-[state=active]:bg-amber-500 data-[state=active]:text-white text-slate-600 px-5 py-2.5 rounded-xl transition-all font-bold relative">
                                <UserCheck className="mr-2 h-4 w-4"/> Onay Bekleyenler
                                {pendingStudents.length > 0 && <span className="ml-2 inline-flex h-5 min-w-5 px-1.5 items-center justify-center rounded-full bg-red-500 text-xs text-white font-bold">{pendingStudents.length}</span>}
                            </TabsTrigger>
                            <TabsTrigger value="add" className="data-[state=active]:bg-emerald-600 data-[state=active]:text-white text-slate-600 px-5 py-2.5 rounded-xl transition-all font-bold">
                                <UserPlus className="mr-2 h-4 w-4"/> Yeni Ekle
                            </TabsTrigger>
                        </TabsList>
                    </div>

                    <TabsContent value="list" className="space-y-6 outline-none">
                        <Card className="bg-white/95 border border-slate-200 shadow-sm overflow-hidden">
                            <CardHeader className="border-b border-slate-100 pb-4">
                                <CardTitle className="text-xl text-slate-900">Öğrenci Filtresi</CardTitle>
                                <CardDescription className="text-slate-500 text-sm">Öğrencileri okul, sınıf ve şubeye göre filtreleyin.</CardDescription>
                                 <div className="grid grid-cols-1 md:grid-cols-4 gap-4 pt-4">
                                    {currentUser?.role === 'superadmin' && (
                                        <Select value={schoolFilter} onValueChange={setSchoolFilter}>
                                            <SelectTrigger className="bg-white border-slate-200 text-slate-900 h-11">
                                                <SelectValue placeholder="Okul Seç..." />
                                            </SelectTrigger>
                                            <SelectContent className="bg-white border-slate-200 text-slate-900">
                                                <SelectItem value="all">Tüm Okullar</SelectItem>
                                                {schools.map(s => <SelectItem key={s.id} value={s.id}>{s.name}</SelectItem>)}
                                            </SelectContent>
                                        </Select>
                                    )}
                                    <div className={currentUser?.role === 'teacher' ? 'md:col-span-1' : ''}>
                                        <Select value={activeClassId} onValueChange={v => { setActiveClassId(v); setActiveBranch('all'); }}>
                                            <SelectTrigger className="bg-white border-slate-200 text-slate-900 h-11"><SelectValue placeholder="Sınıf Seç..." /></SelectTrigger>
                                            <SelectContent className="bg-white border-slate-200 text-slate-900"><SelectItem value="all">Tüm Sınıflar</SelectItem>{classes.map(c => <SelectItem key={c.id} value={c.id}>{c.name}</SelectItem>)}</SelectContent>
                                        </Select>
                                    </div>
                                    <div className={currentUser?.role === 'teacher' ? 'md:col-span-1' : ''}>
                                        <Select value={activeBranch} onValueChange={setActiveBranch} disabled={activeClassId === 'all'}>
                                            <SelectTrigger className="bg-white border-slate-200 text-slate-900 h-11"><SelectValue placeholder="Şube Seç..." /></SelectTrigger>
                                            <SelectContent className="bg-white border-slate-200 text-slate-900">
                                                <SelectItem value="all">Tüm Şubeler</SelectItem>
                                                {selectedClass?.branches?.map(b => <SelectItem key={b} value={b}>{b}</SelectItem>)}
                                            </SelectContent>
                                        </Select>
                                    </div>
                                     <div className="relative md:col-span-2">
                                        <Search className="absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4 text-slate-400" />
                                        <Input placeholder="Öğrenci adı ara..." value={searchTerm} onChange={e => setSearchTerm(e.target.value)} className="bg-white border-slate-200 text-slate-900 h-11 pl-10 placeholder:text-slate-400" />
                                     </div>
                                </div>
                            </CardHeader>
                            <CardContent className="space-y-4 pt-4">
                                {selectedStudentIds.length > 0 && (
                                    <div className="flex flex-wrap items-center justify-between gap-3 bg-indigo-50 border border-indigo-200 p-4 rounded-xl">
                                        <div className="flex items-center gap-2 text-indigo-900">
                                            <span className="font-bold bg-indigo-600 text-white px-2.5 py-0.5 rounded-md text-sm">{selectedStudentIds.length}</span>
                                            <span className="font-medium">öğrenci seçildi</span>
                                            <Button variant="ghost" size="sm" onClick={() => setSelectedStudentIds([])} className="h-7 w-7 p-0 rounded-full hover:bg-indigo-100 ml-1">
                                                <X className="h-4 w-4" />
                                            </Button>
                                        </div>
                                        <div className="flex flex-wrap items-center gap-2">
                                            <Button variant="outline" size="sm" onClick={() => setBulkScoreDialogOpen(true)} className="bg-amber-50 border-amber-300 text-amber-800 hover:bg-amber-100 font-bold">
                                                <Star className="mr-1.5 h-4 w-4 fill-amber-400 text-amber-500" /> Toplu Puan Ver
                                            </Button>
                                            <AlertDialog>
                                                <AlertDialogTrigger asChild>
                                                    <Button variant="destructive" size="sm" className="bg-red-600 hover:bg-red-700 text-white">
                                                        <Trash2 className="mr-2 h-4 w-4" /> Seçilenleri Sil
                                                    </Button>
                                                </AlertDialogTrigger>
                                                <AlertDialogContent className="bg-white border-slate-200 text-slate-900">
                                                    <AlertDialogHeader>
                                                        <AlertDialogTitle className="text-red-600">Toplu Silme İşlemi</AlertDialogTitle>
                                                        <AlertDialogDescription className="text-slate-600">
                                                            Seçilen <span className="font-bold text-slate-900">{selectedStudentIds.length}</span> öğrenci kalıcı olarak silinecektir. Bu işlem geri alınamaz.
                                                        </AlertDialogDescription>
                                                    </AlertDialogHeader>
                                                    <AlertDialogFooter>
                                                        <AlertDialogCancel className="border-slate-200 text-slate-700 hover:bg-slate-50">İptal</AlertDialogCancel>
                                                        <AlertDialogAction onClick={handleBulkDelete} disabled={isBulkDeleting} className="bg-red-600 hover:bg-red-700 text-white">
                                                            {isBulkDeleting ? <Loader2 className="mr-2 h-4 w-4 animate-spin"/> : <Trash2 className="mr-2 h-4 w-4"/>}
                                                            Evet, Hepsini Sil
                                                        </AlertDialogAction>
                                                    </AlertDialogFooter>
                                                </AlertDialogContent>
                                            </AlertDialog>
                                        </div>
                                    </div>
                                )}

                                <StudentTable 
                                    students={paginatedStudents} 
                                    isLoading={isLoading} 
                                    onEdit={handleOpenDialog} 
                                    onDelete={handleDeleteUser} 
                                    onAddScore={handleAddScoreClick}
                                    onClassChange={() => {}} 
                                    allClasses={classes} 
                                    selectedIds={selectedStudentIds}
                                    onSelect={handleSelectUser}
                                    onSelectAll={handleSelectAll}
                                />
                                
                                {filteredStudents.length > 0 && (
                                    <div className="flex flex-wrap items-center justify-between gap-3 mt-4 border-t border-slate-100 pt-4">
                                        <div className="text-sm text-slate-600">
                                            Toplam <span className="text-slate-900 font-bold">{filteredStudents.length}</span> öğrenciden <span className="text-slate-900 font-bold">{(currentPage - 1) * itemsPerPage + 1}</span> - <span className="text-slate-900 font-bold">{Math.min(currentPage * itemsPerPage, filteredStudents.length)}</span> arası gösteriliyor.
                                        </div>
                                        <div className="flex items-center gap-2">
                                            <Button
                                                variant="outline"
                                                size="sm"
                                                onClick={() => setCurrentPage(prev => Math.max(prev - 1, 1))}
                                                disabled={currentPage === 1}
                                                className="border-slate-200 text-slate-700 hover:bg-slate-50"
                                            >
                                                <ChevronLeft className="h-4 w-4 mr-1" /> Önceki
                                            </Button>
                                            <div className="text-sm font-medium text-slate-700 bg-slate-100 px-3 py-1.5 rounded-md border border-slate-200">
                                                Sayfa {currentPage} / {totalPages}
                                            </div>
                                            <Button
                                                variant="outline"
                                                size="sm"
                                                onClick={() => setCurrentPage(prev => Math.min(prev + 1, totalPages))}
                                                disabled={currentPage === totalPages}
                                                className="border-slate-200 text-slate-700 hover:bg-slate-50"
                                            >
                                                Sonraki <ChevronRight className="h-4 w-4 ml-1" />
                                            </Button>
                                        </div>
                                    </div>
                                )}
                            </CardContent>
                        </Card>
                    </TabsContent>

                    <TabsContent value="pending" className="space-y-6 outline-none">
                        <Card className="bg-white/95 border border-slate-200 shadow-sm overflow-hidden">
                            <CardHeader className="flex flex-wrap flex-row items-center justify-between gap-3 border-b border-slate-100">
                                <div>
                                    <CardTitle className="text-xl text-slate-900">Onay Bekleyen Öğrenciler</CardTitle>
                                    <CardDescription className="text-slate-500 text-sm">Yeni kayıt olan ve sisteme girmek için onayınızı bekleyen öğrenciler.</CardDescription>
                                </div>
                                {pendingStudents.length > 0 && (
                                    <Button onClick={handleBulkApproveAll} disabled={isBulkApproving} className="bg-emerald-600 hover:bg-emerald-700 text-white font-bold">
                                        {isBulkApproving ? <Loader2 className="mr-2 h-4 w-4 animate-spin" /> : <UserCheck className="mr-2 h-4 w-4" />}
                                        Tümünü Onayla ({pendingStudents.length})
                                    </Button>
                                )}
                            </CardHeader>
                            <CardContent className="pt-4">
                                <PendingStudentTable students={pendingStudents} onApprove={handleApproveStudent} onDelete={handleDeleteUser} />
                            </CardContent>
                        </Card>
                    </TabsContent>
          
                    <TabsContent value="add" className="outline-none">
                        <Card className="bg-white/95 border border-slate-200 shadow-sm overflow-hidden">
                            <CardHeader className="bg-slate-50/80 border-b border-slate-100 pb-6">
                                <div className="flex items-center gap-3 mb-2">
                                    <div className="p-2 bg-emerald-100 rounded-lg border border-emerald-200">
                                        <UserPlus className="h-6 w-6 text-emerald-700" />
                                    </div>
                                    <CardTitle className="text-2xl text-slate-900">Öğrenci Ekle</CardTitle>
                                </div>
                                <CardDescription className="text-slate-600 text-base">Yeni öğrencileri tek tek veya toplu halde sisteme kaydedin. Toplu eklenen hesaplar için rastgele geçici şifreler üretilir ve aşağıda listelenir.</CardDescription>
                            </CardHeader>
                            <CardContent className="p-6 sm:p-8">
                                <div className="grid grid-cols-1 md:grid-cols-3 gap-6 mb-6">
                                    {currentUser?.role === 'superadmin' && (
                                        <div className="space-y-1">
                                            <Label htmlFor="bulk-school" className="text-slate-700">Okul</Label>
                                            <Select value={bulkSchoolId} onValueChange={setBulkSchoolId}>
                                                <SelectTrigger id="bulk-school" className="bg-white border-slate-200 text-slate-900 h-11 rounded-xl"><SelectValue placeholder="Okul Seçin..." /></SelectTrigger>
                                                <SelectContent className="bg-white border-slate-200 text-slate-900">
                                                    {schools.map(s => <SelectItem key={s.id} value={s.id}>{s.name}</SelectItem>)}
                                                    <SelectItem value="new"><span className="flex items-center gap-2"><PlusCircle className="h-4 w-4 text-indigo-600"/>Diğer (Yeni Okul Ekle)</span></SelectItem>
                                                </SelectContent>
                                            </Select>
                                        </div>
                                    )}
                                    <div className="space-y-1">
                                        <Label className="text-slate-700">Sınıf</Label>
                                        <Select value={bulkClassId} onValueChange={v => { setBulkClassId(v); setBulkBranch(''); }}>
                                            <SelectTrigger className="bg-white border-slate-200 text-slate-900 h-11"><SelectValue placeholder="Sınıf Seç..." /></SelectTrigger>
                                            <SelectContent className="bg-white border-slate-200 text-slate-900">{classes.map(c => <SelectItem key={c.id} value={c.id}>{c.name}</SelectItem>)}</SelectContent>
                                        </Select>
                                    </div>
                                    <div className="space-y-1">
                                        <Label className="text-slate-700">Şube</Label>
                                        <Select value={bulkBranch} onValueChange={setBulkBranch} disabled={!selectedBulkClassData}>
                                            <SelectTrigger className="bg-white border-slate-200 text-slate-900 h-11"><SelectValue placeholder="Şube Seç..." /></SelectTrigger>
                                            <SelectContent className="bg-white border-slate-200 text-slate-900">
                                                {selectedBulkClassData?.branches?.map(b => <SelectItem key={b} value={b}>{b}</SelectItem>)}
                                            </SelectContent>
                                        </Select>
                                    </div>
                                    {bulkSchoolId === 'new' && currentUser?.role !== 'teacher' && (
                                        <div className="space-y-1 animate-in slide-in-from-top-2 md:col-span-3">
                                            <Label htmlFor="new-bulk-school-name" className="text-slate-700">Yeni Okul Adı</Label>
                                            <Input id="new-bulk-school-name" value={newBulkSchoolName} onChange={e => setNewBulkSchoolName(e.target.value)} placeholder="Okulun tam adını girin" className="bg-white border-slate-200 text-slate-900 h-11 rounded-xl"/>
                                        </div>
                                    )}
                                </div>
                                <Tabs defaultValue="bulk" className="w-full">
                                    <TabsList className="grid w-full grid-cols-2 bg-slate-100 border border-slate-200 p-1 rounded-xl h-auto">
                                        <TabsTrigger value="bulk" className="py-3 text-sm font-bold data-[state=active]:bg-emerald-600 data-[state=active]:text-white text-slate-600">Toplu Liste Ekle</TabsTrigger>
                                        <TabsTrigger value="single" className="py-3 text-sm font-bold data-[state=active]:bg-indigo-600 data-[state=active]:text-white text-slate-600">Tek Tek Ekle</TabsTrigger>
                                    </TabsList>
                                    
                                    <div className="mt-6 bg-slate-50/80 p-5 sm:p-6 rounded-2xl border border-slate-200">
                                        <TabsContent value="single" className="mt-0">
                                            <form onSubmit={handleAddSingleStudent} className="flex flex-col sm:flex-row gap-4 sm:items-end">
                                                <div className="flex-1 space-y-2">
                                                  <Label className="text-slate-700">Öğrenci Adı Soyadı</Label>
                                                  <Input placeholder="Örn: Ahmet Yılmaz" value={newStudentName} onChange={e => setNewStudentName(e.target.value)} className="bg-white border-slate-200 h-12 text-slate-900"/>
                                                </div>
                                                <Button type="submit" size="lg" className="h-12 px-8 bg-indigo-600 hover:bg-indigo-700 text-white font-bold" disabled={isSaving || !selectedBulkClassData || !bulkBranch || !newStudentName.trim()}>
                                                    {isSaving ? <Loader2 className="mr-2 h-5 w-5 animate-spin"/> : <UserPlus className="mr-2 h-5 w-5"/>} Ekle
                                                </Button>
                                            </form>
                                        </TabsContent>

                                        <TabsContent value="bulk" className="mt-0 space-y-4">
                                            <div className="space-y-2">
                                                <Label className="text-slate-700">Öğrenci Listesi (Her Satıra Bir İsim)</Label>
                                                <Textarea value={bulkStudentNames} onChange={e => setBulkStudentNames(e.target.value)} placeholder="Ahmet Yılmaz&#10;Ayşe Kaya&#10;Mehmet Doğan" className="min-h-[200px] bg-white border-slate-200 text-slate-900 font-mono text-sm leading-relaxed" />
                                            </div>
                                            <div className="flex justify-end mt-6">
                                                <Button type="submit" size="lg" onClick={handleBulkAdd} className="h-12 bg-emerald-600 hover:bg-emerald-700 text-white font-bold" disabled={isSaving || !selectedBulkClassData || !bulkBranch || !bulkStudentNames.trim() || (!bulkSchoolId && !currentUser?.schoolName) || (bulkSchoolId === 'new' && !newBulkSchoolName)}>
                                                    {isSaving ? <Loader2 className="mr-2 h-5 w-5 animate-spin"/> : <Users className="mr-2 h-5 w-5"/>} Listeyi İçe Aktar
                                                </Button>
                                            </div>
                                            {createdAccounts.length > 0 && (
                                                <div className="mt-4 rounded-xl border border-emerald-200 bg-emerald-50/70 p-4 space-y-2">
                                                    <div className="flex items-center justify-between">
                                                        <p className="text-sm font-bold text-emerald-900">Oluşturulan Hesap Giriş Bilgileri (Kaydedin)</p>
                                                        <Button variant="ghost" size="sm" onClick={() => setCreatedAccounts([])} className="h-7 px-2 text-xs text-slate-600">Kapat</Button>
                                                    </div>
                                                    <div className="max-h-56 overflow-y-auto rounded-lg border border-emerald-200 bg-white">
                                                        <Table>
                                                            <TableHeader>
                                                                <TableRow>
                                                                    <TableHead>Ad Soyad</TableHead>
                                                                    <TableHead>Kullanıcı Adı</TableHead>
                                                                    <TableHead>Geçici Şifre</TableHead>
                                                                </TableRow>
                                                            </TableHeader>
                                                            <TableBody>
                                                                {createdAccounts.map((acc) => (
                                                                    <TableRow key={acc.username}>
                                                                        <TableCell className="font-medium">{acc.displayName}</TableCell>
                                                                        <TableCell className="font-mono text-xs">{acc.username}</TableCell>
                                                                        <TableCell className="font-mono text-xs font-bold text-emerald-700">{acc.tempPassword}</TableCell>
                                                                    </TableRow>
                                                                ))}
                                                            </TableBody>
                                                        </Table>
                                                    </div>
                                                </div>
                                            )}
                                        </TabsContent>
                                    </div>
                                </Tabs>
                            </CardContent>
                        </Card>
                    </TabsContent>
                </Tabs>

            {/* Düzenleme Dialogu */}
            {dialogState.isOpen && (
                 <UserEditorDialog 
                     isOpen={dialogState.isOpen}
                     onOpenChange={(isOpen) => setDialogState({ isOpen, user: null })}
                     user={dialogState.user}
                     onSave={handleSaveUser}
                     isSaving={isSaving}
                     classes={classes}
                     schools={schools}
                 />
              )}

            {/* Puan Verme Dialogu */}
            {scoreDialogState.isOpen && (
                <ScoreDialog 
                    isOpen={scoreDialogState.isOpen}
                    onOpenChange={(open) => setScoreDialogState(prev => ({ ...prev, isOpen: open }))}
                    student={scoreDialogState.student}
                    onSave={handleScoreSave}
                />
            )}

            {/* Toplu Puan Dialogu */}
            <Dialog open={bulkScoreDialogOpen} onOpenChange={setBulkScoreDialogOpen}>
                <DialogContent className="bg-white border-slate-200 text-slate-900 sm:max-w-[425px]">
                    <DialogHeader>
                        <DialogTitle className="flex items-center gap-2 text-amber-600">
                            <Star className="h-5 w-5 fill-amber-400 text-amber-500" />
                            Toplu Puan İşlemi
                        </DialogTitle>
                        <DialogDescription className="text-slate-600">
                            Seçili <span className="font-bold text-slate-900">{selectedStudentIds.length}</span> öğrenciye aynı anda puan verin veya düşürün.
                        </DialogDescription>
                    </DialogHeader>
                    <div className="grid gap-4 py-4">
                        <div className="space-y-2">
                            <Label className="text-slate-700">Puan</Label>
                            <Input type="number" value={bulkScoreAmount} onChange={(e) => setBulkScoreAmount(e.target.value)} className="bg-white border-slate-200 text-slate-900" />
                        </div>
                        <div className="space-y-2">
                            <Label className="text-slate-700">Açıklama</Label>
                            <Textarea value={bulkScoreReason} onChange={(e) => setBulkScoreReason(e.target.value)} className="bg-white border-slate-200 text-slate-900" />
                        </div>
                    </div>
                    <DialogFooter>
                        <Button variant="outline" onClick={() => setBulkScoreDialogOpen(false)}>İptal</Button>
                        <Button onClick={handleBulkScoreSubmit} disabled={isBulkScoring || !bulkScoreAmount || !bulkScoreReason.trim()} className="bg-emerald-600 hover:bg-emerald-700 text-white font-bold">
                            {isBulkScoring && <Loader2 className="mr-2 h-4 w-4 animate-spin" />}
                            Uygula
                        </Button>
                    </DialogFooter>
                </DialogContent>
            </Dialog>
        </TeacherShell>
    );
}