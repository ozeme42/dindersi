
'use client';

import { useState, useEffect, useMemo, useCallback } from "react";
import { 
  User, Loader2, Book, FileQuestion, List, FileJson, 
  ClipboardList, DollarSign, Shield, Home, UserPlus, Trash2, 
  ArrowLeft, ArrowRight, UserCog, MoreHorizontal, FilePenLine, 
  GraduationCap, School as SchoolIcon, LayoutDashboard, Save, 
  HardDriveDownload, Search, Plus, Building2, ArrowRightLeft, CheckSquare, AlertTriangle
} from "lucide-react";

import { getStudentData, saveUser } from "@/app/teacher/students/actions";
import { 
  exportAllData, deleteBulkUsers,
  saveSchool, deleteSchool, bulkUpdateStudentSchool,
  exportStaticAdvanced
} from "./actions";

import { getExamCreationData } from "../exams/actions";
import type { UserProfile, SchoolClass, Course, Unit, Topic, School } from "@/lib/types";
import { z } from "zod";

import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle, CardDescription, CardFooter } from "@/components/ui/card";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { useToast } from "@/hooks/use-toast";
import { Badge } from "@/components/ui/badge";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import Link from 'next/link';
import { UserAvatar } from "@/components/user-avatar";
import { AlertDialog, AlertDialogAction, AlertDialogCancel, AlertDialogContent, AlertDialogDescription, AlertDialogFooter, AlertDialogHeader, AlertDialogTitle, AlertDialogTrigger } from "@/components/ui/alert-dialog";
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { Input } from "@/components/ui/input";
import { UserEditorDialog } from "@/components/user-editor-dialog";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { Separator } from "@/components/ui/separator";
import { DropdownMenu, DropdownMenuContent, DropdownMenuItem, DropdownMenuLabel, DropdownMenuTrigger } from "@/components/ui/dropdown-menu";
import { Checkbox } from "@/components/ui/checkbox";
import { Label } from "@/components/ui/label";
import { TeacherShell } from "@/components/teacher-shell";
import { useAuth } from "@/context/auth-context";

// --- YARDIMCI FONKSİYONLAR ---
function downloadJson(data: any, filename: string) {
  if (!data || (Array.isArray(data) && data.length === 0)) {
    alert("İndirilecek veri bulunamadı.");
    return;
  }
  const jsonStr = JSON.stringify(data, null, 2);
  const blob = new Blob([jsonStr], { type: "application/json" });
  const url = URL.createObjectURL(blob);
  const a = document.createElement("a");
  a.href = url;
  a.download = filename;
  a.click();
  URL.revokeObjectURL(url);
}

const slugify = (text: string) => {
    if (!text) return '';
    const a = 'àáâäæãåāăąçćčđďèéêëēėęěğǵḧîïíīįìłḿñńǹňôöòóœøōõőṕŕřßśšşșťțûüùúūǘůűųẃẍÿýžźż·/_,:;'
    const b = 'aaaaaaaaaacccddeeeeeeeegghiiiiiilmnnnnoooooooooprrsssssttuuuuuuuuuwxyyzzz------'
    const p = new RegExp(a.split('').join('|'), 'g')
    return text.toString().toLowerCase()
        .replace(/\s+/g, '-') 
        .replace(p, c => b.charAt(a.indexOf(c)))
        .replace(/&/g, '-and-')
        .replace(/[^\w\-]+/g, '')
        .replace(/\-\-+/g, '-')
        .replace(/^-+/, '')
        .replace(/-+$/, '');
};

const UserEditorSchema = z.object({
  uid: z.string().optional(),
  displayName: z.string().min(3, "Ad Soyad en az 3 karakter olmalıdır."),
  username: z.string().optional(),
  email: z.string().optional(),
  role: z.enum(['student', 'teacher', 'superadmin', 'guest', 'pending']),
  password: z.string().optional(),
  classId: z.string().nullable().optional(),
  branch: z.string().nullable().optional(),
  schoolId: z.string().nullable().optional(),
  newSchoolName: z.string().optional(),
  score: z.coerce.number().optional().default(0),
}).refine(() => true);

const SchoolEditorSchema = z.object({
    id: z.string().optional(),
    name: z.string().min(3, "Okul adı en az 3 karakter olmalıdır."),
});

// --- UI BİLEŞENLERİ ---

function StatCard({ title, value, icon: Icon, colorClass }: { title: string, value: number, icon: any, colorClass: string }) {
    return (
        <Card className="bg-white/95 border-slate-200 shadow-sm overflow-hidden relative">
            <div className={`absolute top-0 right-0 p-4 opacity-15 ${colorClass}`}>
                <Icon className="h-20 w-20" />
            </div>
            <CardHeader className="pb-3">
                <CardDescription className="text-slate-500 font-medium">{title}</CardDescription>
                <CardTitle className="text-3xl font-black text-slate-900 flex items-center gap-2">
                    {value}
                </CardTitle>
            </CardHeader>
        </Card>
    )
}

// --- ANA SAYFA ---
export default function SuperAdminPage() {
  const { user, loading: authLoading } = useAuth();
  const { toast } = useToast();
  
  // Data States
  const [users, setUsers] = useState<UserProfile[]>([]);
  const [schools, setSchools] = useState<School[]>([]);
  const [allClasses, setAllClasses] = useState<SchoolClass[]>([]);
  const [allCourses, setAllCourses] = useState<(Course & { units: (Unit & { topics: Topic[] })[] })[]>([]);
  
  // Loading & Filter States
  const [isLoading, setIsLoading] = useState(true);
  const [isDownloading, setIsDownloading] = useState<string | null>(null);
  
  const [isExportingAdvanced, setIsExportingAdvanced] = useState(false);
  const [staticFilters, setStaticFilters] = useState<{classId: string, courseId: string, unitId: string, topicId: string}>({
      classId: 'all', courseId: 'all', unitId: 'all', topicId: 'all',
  });
  const [exportTypes, setExportTypes] = useState({
      manifest: true, ozet: true, flow: true, questions: true, activities: true, notes: true
  });
  
  const [filters, setFilters] = useState<{classId: string, courseId: string, unitId: string, topicId: string}>({
      classId: 'all', courseId: 'all', unitId: 'all', topicId: 'all',
  });
  
  const [dialogState, setDialogState] = useState<{isOpen: boolean; user: Partial<UserProfile> | null}>({isOpen: false, user: null});
  const [isSaving, setIsSaving] = useState(false);
  const [isDeleting, setIsDeleting] = useState(false);
  const [selectedUserIds, setSelectedUserIds] = useState<Set<string>>(new Set());

  const [bulkSchoolDialog, setBulkSchoolDialog] = useState(false);
  const [selectedTargetSchoolId, setSelectedTargetSchoolId] = useState<string>("");
  const [isBulkUpdating, setIsBulkUpdating] = useState(false);

  const [schoolDialogState, setSchoolDialogState] = useState<{isOpen: boolean; school: School | null}>({isOpen: false, school: null});
  const [schoolNameInput, setSchoolNameInput] = useState("");
  const [isSavingSchool, setIsSavingSchool] = useState(false);

  const [studentsCurrentPage, setStudentsCurrentPage] = useState(1);
  const [teachersCurrentPage, setTeachersCurrentPage] = useState(1);
  const itemsPerPage = 8;
  const [searchTerm, setSearchTerm] = useState("");
  const [schoolFilter, setSchoolFilter] = useState("all");
  const [confirmDelete, setConfirmDelete] = useState<{ type: 'user' | 'school'; id: string; label: string } | null>(null);

  const fetchAllData = useCallback(async () => {
    setIsLoading(true);
    try {
      const { students, classes, schools } = await getStudentData();
      setUsers(students);
      setAllClasses(classes);
      setSchools(schools);

      const curriculumData = await getExamCreationData();
      if (!curriculumData.error) {
        setAllCourses(curriculumData.courses || []);
      }
    } catch (error) {
      console.error("Failed to fetch data:", error);
      toast({ title: "Veri Yüklenemedi", description: "Gerekli veriler getirilirken bir hata oluştu.", variant: "destructive" });
    } finally {
      setIsLoading(false);
    }
  }, [toast]);

  useEffect(() => {
    if (user?.role === 'superadmin') {
      fetchAllData();
    } else if (!authLoading) {
      setIsLoading(false);
    }
  }, [fetchAllData, user?.role, authLoading]);

  useEffect(() => {
    setStudentsCurrentPage(1);
    setTeachersCurrentPage(1);
    setSelectedUserIds(new Set());
  }, [searchTerm, schoolFilter]);

  // Derived Data & Filtering
  const students = useMemo(() => {
      return users.filter(u => {
          const isStudentRole = u.role === 'student' || u.role === 'pending';
          const isNotVirtual = u.role !== 'guest' && !(u as any).isVirtual; 
          return isStudentRole && isNotVirtual;
      });
  }, [users]);

  const teachers = useMemo(() => users.filter(u => u.role === 'teacher'), [users]);
  
  const filterList = (list: UserProfile[]) => {
      return list.filter(item => {
          const matchesSearch = item.displayName?.toLowerCase().includes(searchTerm.toLowerCase()) || item.email?.toLowerCase().includes(searchTerm.toLowerCase());
          const matchesSchool = schoolFilter === 'all' || item.schoolName === schools.find(s => s.id === schoolFilter)?.name;
          return matchesSearch && matchesSchool;
      });
  };

  const filteredStudents = useMemo(() => filterList(students), [students, searchTerm, schoolFilter, schools]);
  const filteredTeachers = useMemo(() => filterList(teachers), [teachers, searchTerm, schoolFilter, schools]);
  
  const paginatedStudents = useMemo(() => {
      const startIndex = (studentsCurrentPage - 1) * itemsPerPage;
      return filteredStudents.slice(startIndex, startIndex + itemsPerPage);
  }, [filteredStudents, studentsCurrentPage]);

   const paginatedTeachers = useMemo(() => {
      const startIndex = (teachersCurrentPage - 1) * itemsPerPage;
      return filteredTeachers.slice(startIndex, startIndex + itemsPerPage);
  }, [filteredTeachers, teachersCurrentPage]);

  const totalStudentPages = Math.ceil(filteredStudents.length / itemsPerPage);
  const totalTeacherPages = Math.ceil(filteredTeachers.length / itemsPerPage);

  // --- HANDLERS ---
  const handleOpenDialog = (user: Partial<UserProfile> | null = null, role: 'student' | 'teacher') => {
      const defaultUser = { role: role, schoolName: '' };
      setDialogState({ isOpen: true, user: user || defaultUser });
  };

  const handleSaveUser = async (data: z.infer<typeof UserEditorSchema>) => {
    setIsSaving(true);
    const fullClassName = data.classId && data.branch ? `${allClasses.find(c => c.id === data.classId)?.name} - ${data.branch}` : data.classId ? allClasses.find(c => c.id === data.classId)?.name : undefined;
    let schoolName = data.schoolId === 'new' ? data.newSchoolName : schools.find(s => s.id === data.schoolId)?.name;
    const dataToSave = { ...data, class: fullClassName, schoolName: schoolName };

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
  
  const handleDeleteUser = (userId: string) => {
    const target = users.find(u => u.uid === userId);
    setConfirmDelete({ type: 'user', id: userId, label: target?.displayName || 'Bu kullanıcı' });
  };

  const executeConfirmedDelete = async () => {
    if (!confirmDelete) return;
    const { type, id } = confirmDelete;
    setConfirmDelete(null);
    if (type === 'user') {
      const originalUsers = [...users];
      setUsers(prev => prev.filter(s => s.uid !== id));
      const result = await deleteBulkUsers([id]);
      if (result.success) {
        toast({ title: "Başarılı", description: "Kullanıcı silindi." });
        await fetchAllData();
        setSelectedUserIds(prev => { const newSet = new Set(prev); newSet.delete(id); return newSet; });
      } else {
        toast({ title: "Hata", description: result.error, variant: "destructive" });
        setUsers(originalUsers);
      }
    } else {
      const result = await deleteSchool(id);
      if (result.success) {
        toast({ title: "Başarılı", description: "Okul silindi." });
        await fetchAllData();
      } else {
        toast({ title: "Hata", description: result.error, variant: "destructive" });
      }
    }
  };
  
   const handleBulkDelete = async () => {
    setIsDeleting(true);
    const originalUsers = [...users];
    setUsers(prev => prev.filter(user => !selectedUserIds.has(user.uid)));

    const result = await deleteBulkUsers(Array.from(selectedUserIds));
    if (result.success) {
        toast({ title: "Başarılı", description: `${result.deletedCount} kullanıcı silindi.` });
        await fetchAllData(); 
    } else {
        toast({ title: "Hata", description: result.error, variant: "destructive" });
        setUsers(originalUsers);
    }
    setSelectedUserIds(new Set());
    setIsDeleting(false);
  };

  const handleBulkSchoolUpdate = async () => {
      if (!selectedTargetSchoolId) {
          toast({ title: "Hata", description: "Lütfen bir okul seçiniz.", variant: "destructive" });
          return;
      }
      const targetSchool = schools.find(s => s.id === selectedTargetSchoolId);
      if (!targetSchool) return;
      setIsBulkUpdating(true);
      const result = await bulkUpdateStudentSchool(
          Array.from(selectedUserIds),
          targetSchool.id,
          targetSchool.name
      );
      if (result.success) {
          toast({ title: "Başarılı", description: `${result.count} öğrencinin okulu güncellendi.` });
          await fetchAllData();
          setBulkSchoolDialog(false);
          setSelectedUserIds(new Set());
          setSelectedTargetSchoolId("");
      } else {
          toast({ title: "Hata", description: result.error, variant: "destructive" });
      }
      setIsBulkUpdating(false);
  };

  const handleOpenSchoolDialog = (school: School | null = null) => {
      setSchoolNameInput(school ? school.name : "");
      setSchoolDialogState({ isOpen: true, school });
  };

  const handleSaveSchool = async () => {
      try {
          SchoolEditorSchema.parse({ name: schoolNameInput });
      } catch (error: any) {
          toast({ title: "Hata", description: error.errors[0].message, variant: "destructive" });
          return;
      }
      setIsSavingSchool(true);
      const result = await saveSchool({
          id: schoolDialogState.school?.id,
          name: schoolNameInput
      });
      if (result.success) {
          toast({ title: "Başarılı", description: `Okul ${schoolDialogState.school ? 'güncellendi' : 'eklendi'}.` });
          await fetchAllData();
          setSchoolDialogState({ isOpen: false, school: null });
      } else {
          toast({ title: "Hata", description: result.error, variant: "destructive" });
      }
      setIsSavingSchool(false);
  };

  const handleDeleteSchool = (schoolId: string) => {
      const targetSchool = schools.find(s => s.id === schoolId);
      const hasUsers = users.some(u => u.schoolName === targetSchool?.name);
      if (hasUsers) {
          toast({ title: "Silinemez", description: "Bu okula kayıtlı kullanıcılar var. Önce kullanıcıları silin veya taşıyın.", variant: "destructive" });
          return;
      }
      setConfirmDelete({ type: 'school', id: schoolId, label: targetSchool?.name || 'Bu okul' });
  };

  const handleDownload = async (dataType: 'users' | 'curriculum' | 'questions' | 'examQuestions' | 'assignments' | 'scoreEvents' | 'activity-items' | 'yazilacaklar', baseFilename: string) => {
    setIsDownloading(dataType);
    let filenameParts = [];
    if (filters.classId && filters.classId !== 'all') {
        const className = allClasses.find(c => c.id === filters.classId)?.name || filters.classId;
        filenameParts.push(slugify(className));
    }
    const filename = `${filenameParts.join('_')}_${baseFilename}.json`;
    try {
      const data = await exportAllData(dataType, filters);
      downloadJson(data, filename);
    } catch (e: any) {
      toast({ title: "İndirme Hatası", description: `Hata: ${e.message}`, variant: "destructive" });
    } finally {
      setIsDownloading(null);
    }
  };
  
  const handleAdvancedExport = async () => {
      if (!Object.values(exportTypes).some(v => v)) {
          toast({ title: "Hata", description: "En az bir veri tipi seçmelisiniz.", variant: "destructive" });
          return;
      }
      setIsExportingAdvanced(true);
      try {
          const result = await exportStaticAdvanced(staticFilters, Object.keys(exportTypes).filter(k => exportTypes[k as keyof typeof exportTypes]));
          if (result.success) {
              toast({ title: "Başarılı", description: result.message });
          } else {
              throw new Error(result.error);
          }
      } catch (e: any) {
           toast({ title: "Dışa Aktarma Hatası", description: `Hata: ${e.message}`, variant: "destructive" });
      } finally {
          setIsExportingAdvanced(false);
      }
  };

  const availableCourses = useMemo(() => {
    if (!allCourses) return [];
    if (staticFilters.classId === 'all') return allCourses;
    return allCourses.filter(c => c.classId === staticFilters.classId);
  }, [allCourses, staticFilters.classId]);

  const availableUnits = useMemo(() => {
    if (staticFilters.courseId === 'all') return [];
    const course = allCourses?.find(c => c.id === staticFilters.courseId);
    return course?.units || [];
  }, [allCourses, staticFilters.courseId]);

  const availableTopics = useMemo(() => {
    if (staticFilters.unitId === 'all') return [];
    const unit = availableUnits?.find(u => u.id === staticFilters.unitId);
    return unit?.topics || [];
  }, [availableUnits, staticFilters.unitId]);

  const handleSelectUser = (userId: string) => {
    setSelectedUserIds(prev => {
        const newSet = new Set(prev);
        if (newSet.has(userId)) newSet.delete(userId);
        else newSet.add(userId);
        return newSet;
    });
  };

  if (authLoading || isLoading) {
      return (
          <TeacherShell title="Süper Admin Paneli" subtitle="Sistem verileri yükleniyor..." icon={<Shield className="h-6 w-6 text-indigo-600" />}>
              <div className="flex h-[55vh] w-full items-center justify-center">
                  <div className="flex flex-col items-center gap-4">
                    <Loader2 className="h-12 w-12 animate-spin text-indigo-600" />
                    <p className="text-slate-500 font-medium">Sistem verileri yükleniyor...</p>
                  </div>
              </div>
          </TeacherShell>
      );
  }

  if (user?.role !== 'superadmin') {
      return (
          <TeacherShell title="Süper Admin Paneli" subtitle="Yetki kontrolü" icon={<Shield className="h-6 w-6 text-indigo-600" />}>
              <Card className="bg-white/95 border-rose-200 shadow-sm max-w-lg mx-auto mt-10">
                  <CardHeader>
                      <CardTitle className="text-rose-700 flex items-center gap-2">
                          <AlertTriangle className="h-5 w-5" /> Süper Admin Yetkisi Gerekli
                      </CardTitle>
                      <CardDescription className="text-slate-600">
                          Bu sayfayı görüntülemek ve sistem genelini yönetmek için süper admin hesabıyla giriş yapmalısınız.
                      </CardDescription>
                  </CardHeader>
                  <CardFooter>
                      <Button asChild variant="outline" className="border-slate-200 text-slate-700 hover:bg-slate-50">
                          <Link href="/teacher"><Home className="mr-2 h-4 w-4"/>Öğretmen Paneline Dön</Link>
                      </Button>
                  </CardFooter>
              </Card>
          </TeacherShell>
      );
  }

  return (
    <TeacherShell
        title="Süper Admin Paneli"
        subtitle="Sistem genelini yönetin, okulları ve kullanıcıları yapılandırın."
        icon={<Shield className="h-6 w-6 text-indigo-600" />}
    >
        <div className="space-y-8">
            {/* QUICK STATS */}
            <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
                <StatCard title="Toplam Öğrenci" value={students.length} icon={GraduationCap} colorClass="text-emerald-600" />
                <StatCard title="Toplam Öğretmen" value={teachers.length} icon={UserCog} colorClass="text-amber-600" />
                <StatCard title="Kayıtlı Okul" value={schools.length} icon={SchoolIcon} colorClass="text-purple-600" />
                <StatCard title="Toplam Sınıf" value={allClasses.length} icon={LayoutDashboard} colorClass="text-blue-600" />
            </div>

            <Tabs defaultValue="management" className="space-y-6">
                <TabsList className="grid w-full grid-cols-2 sm:w-[400px] bg-white/90 border border-slate-200 p-1 rounded-xl shadow-sm">
                    <TabsTrigger value="management" className="rounded-lg text-slate-600 data-[state=active]:bg-indigo-600 data-[state=active]:text-white">Veri Yönetimi</TabsTrigger>
                    <TabsTrigger value="tools" className="rounded-lg text-slate-600 data-[state=active]:bg-indigo-600 data-[state=active]:text-white">Sistem Araçları</TabsTrigger>
                </TabsList>
                
                <TabsContent value="management" className="space-y-6">
                    <Card className="bg-white/95 border-slate-200 shadow-sm overflow-hidden">
                         <CardHeader className="border-b border-slate-100 pb-4 bg-slate-50/50">
                            <div className="flex flex-col md:flex-row justify-between items-start md:items-center gap-4">
                                <div>
                                    <CardTitle className="text-xl text-slate-900 flex items-center gap-2"><UserCog className="h-5 w-5 text-indigo-600"/> Veri Yönetim Merkezi</CardTitle>
                                    <CardDescription className="text-slate-500">Sistemdeki kullanıcıları ve okulları yönetin.</CardDescription>
                                </div>
                                <div className="flex flex-wrap gap-2 w-full md:w-auto">
                                     <Button onClick={() => handleOpenDialog(null, 'student')} className="flex-1 md:flex-none bg-emerald-600 hover:bg-emerald-500 text-white"><UserPlus className="mr-2 h-4 w-4"/> Öğrenci Ekle</Button>
                                     <Button onClick={() => handleOpenDialog(null, 'teacher')} className="flex-1 md:flex-none bg-amber-600 hover:bg-amber-500 text-white"><UserPlus className="mr-2 h-4 w-4"/> Öğretmen Ekle</Button>
                                </div>
                            </div>
                            
                            {/* FILTERS */}
                            <div className="grid grid-cols-1 md:grid-cols-2 gap-4 mt-4">
                                <div className="relative">
                                    <Search className="absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4 text-slate-400" />
                                    <Input placeholder="İsim veya e-posta ile ara..." value={searchTerm} onChange={e => setSearchTerm(e.target.value)} className="bg-white border-slate-200 text-slate-900 pl-10 h-10" />
                                </div>
                                <div>
                                    <Select value={schoolFilter} onValueChange={setSchoolFilter}>
                                        <SelectTrigger className="bg-white border-slate-200 text-slate-900 h-10"><SelectValue placeholder="Okul Filtrele" /></SelectTrigger>
                                        <SelectContent className="bg-white border-slate-200 text-slate-900">
                                            <SelectItem value="all">Tüm Okullar</SelectItem>
                                            {schools.map(s => <SelectItem key={s.id} value={s.id}>{s.name}</SelectItem>)}
                                        </SelectContent>
                                    </Select>
                                </div>
                            </div>
                        </CardHeader>
                        
                        <CardContent className="p-0">
                            <Tabs defaultValue="students_list" className="w-full">
                                <div className="px-4 sm:px-6 py-3 border-b border-slate-100 flex flex-wrap justify-between items-center gap-3 overflow-x-auto bg-white">
                                    <TabsList className="bg-slate-100/80 border border-slate-200 h-10 gap-1 p-1 rounded-xl">
                                        <TabsTrigger value="students_list" className="rounded-lg px-3.5 text-slate-600 data-[state=active]:bg-white data-[state=active]:text-indigo-700 data-[state=active]:shadow-sm">Öğrenciler ({filteredStudents.length})</TabsTrigger>
                                        <TabsTrigger value="teachers_list" className="rounded-lg px-3.5 text-slate-600 data-[state=active]:bg-white data-[state=active]:text-indigo-700 data-[state=active]:shadow-sm">Öğretmenler ({filteredTeachers.length})</TabsTrigger>
                                        <TabsTrigger value="schools_list" className="rounded-lg px-3.5 text-slate-600 data-[state=active]:bg-white data-[state=active]:text-indigo-700 data-[state=active]:shadow-sm flex items-center gap-1.5">
                                            <Building2 className="h-3.5 w-3.5" /> Okullar ({schools.length})
                                        </TabsTrigger>
                                    </TabsList>
                                     {selectedUserIds.size > 0 && (
                                        <div className="flex flex-wrap items-center gap-2">
                                            <Badge variant="secondary" className="bg-indigo-50 text-indigo-700 border-indigo-200">
                                                {selectedUserIds.size} kullanıcı seçildi
                                            </Badge>
                                            
                                            <Button variant="outline" size="sm" onClick={() => setBulkSchoolDialog(true)} className="border-indigo-200 bg-indigo-50/70 hover:bg-indigo-100 text-indigo-700">
                                                <ArrowRightLeft className="mr-2 h-4 w-4" /> Okul Değiştir
                                            </Button>

                                             <AlertDialog>
                                                <AlertDialogTrigger asChild>
                                                    <Button variant="destructive" size="sm" disabled={isDeleting}>
                                                        <Trash2 className="mr-2 h-4 w-4" /> Seçilenleri Sil
                                                    </Button>
                                                </AlertDialogTrigger>
                                                <AlertDialogContent className="bg-white border-slate-200 text-slate-900">
                                                    <AlertDialogHeader>
                                                        <AlertDialogTitle>Emin misiniz?</AlertDialogTitle>
                                                        <AlertDialogDescription className="text-slate-600">Seçilen {selectedUserIds.size} kullanıcı ve tüm verileri kalıcı olarak silinecek.</AlertDialogDescription>
                                                    </AlertDialogHeader>
                                                    <AlertDialogFooter>
                                                        <AlertDialogCancel>İptal</AlertDialogCancel>
                                                        <AlertDialogAction onClick={handleBulkDelete} disabled={isDeleting} className="bg-red-600 hover:bg-red-500 text-white">
                                                            {isDeleting ? <Loader2 className="mr-2 h-4 w-4 animate-spin"/> : null} Sil
                                                        </AlertDialogAction>
                                                    </AlertDialogFooter>
                                                </AlertDialogContent>
                                            </AlertDialog>
                                        </div>
                                    )}
                                </div>

                                {/* STUDENTS TAB */}
                                <TabsContent value="students_list" className="mt-0">
                                    <div className="overflow-x-auto">
                                        <Table>
                                            <TableHeader className="bg-slate-50/90">
                                                <TableRow className="border-slate-200 hover:bg-transparent">
                                                    <TableHead className="px-4 w-10">
                                                        <Checkbox
                                                            checked={paginatedStudents.length > 0 && paginatedStudents.every(s => selectedUserIds.has(s.uid))}
                                                            onCheckedChange={(checked) => {
                                                                setSelectedUserIds(prev => {
                                                                    const currentIds = new Set(prev);
                                                                    paginatedStudents.forEach(s => {
                                                                        if (checked) currentIds.add(s.uid); else currentIds.delete(s.uid);
                                                                    });
                                                                    return currentIds;
                                                                })
                                                            }}
                                                        />
                                                    </TableHead>
                                                    <TableHead className="text-slate-600 font-semibold">Öğrenci</TableHead>
                                                    <TableHead className="text-slate-600 font-semibold">Okul</TableHead>
                                                    <TableHead className="text-slate-600 font-semibold">Sınıf</TableHead>
                                                    <TableHead className="text-slate-600 font-semibold">Puan</TableHead>
                                                    <TableHead className="text-right text-slate-600 font-semibold">İşlemler</TableHead>
                                                </TableRow>
                                            </TableHeader>
                                            <TableBody>
                                                {paginatedStudents.length > 0 ? paginatedStudents.map(student => (
                                                    <TableRow key={student.uid} className="border-slate-100 hover:bg-slate-50/80 group">
                                                        <TableCell className="px-4"><Checkbox checked={selectedUserIds.has(student.uid)} onCheckedChange={() => handleSelectUser(student.uid)} /></TableCell>
                                                        <TableCell>
                                                            <div className="flex items-center gap-3">
                                                                <UserAvatar user={student} className="h-9 w-9 border border-slate-200" />
                                                                <div>
                                                                    <div className="font-semibold text-slate-900">{student.displayName}</div>
                                                                    <div className="text-xs text-slate-500">{student.email}</div>
                                                                </div>
                                                            </div>
                                                        </TableCell>
                                                        <TableCell><Badge variant="outline" className="border-slate-200 text-slate-600 bg-slate-50">{student.schoolName || '-'}</Badge></TableCell>
                                                        <TableCell><Badge className="bg-indigo-50 text-indigo-700 border border-indigo-200 hover:bg-indigo-100">{student.class || 'N/A'}</Badge></TableCell>
                                                        <TableCell className="font-mono font-semibold text-amber-600">{student.score}</TableCell>
                                                        <TableCell className="text-right">
                                                            <DropdownMenu>
                                                                <DropdownMenuTrigger asChild>
                                                                    <Button size="icon" variant="ghost" className="h-8 w-8 text-slate-500 hover:text-slate-900"><MoreHorizontal className="h-4 w-4"/></Button>
                                                                </DropdownMenuTrigger>
                                                                <DropdownMenuContent align="end" className="bg-white border-slate-200 text-slate-900 w-48">
                                                                    <DropdownMenuLabel>Seçenekler</DropdownMenuLabel>
                                                                    <DropdownMenuItem onClick={() => handleOpenDialog(student, 'student')}><FilePenLine className="mr-2 h-4 w-4 text-emerald-600"/> Düzenle</DropdownMenuItem>
                                                                    <DropdownMenuItem onClick={() => handleDeleteUser(student.uid)} className="text-rose-600 focus:text-rose-700"><Trash2 className="mr-2 h-4 w-4"/> Sil</DropdownMenuItem>
                                                                </DropdownMenuContent>
                                                            </DropdownMenu>
                                                        </TableCell>
                                                    </TableRow>
                                                )) : (
                                                    <TableRow><TableCell colSpan={6} className="h-24 text-center text-slate-500">Kayıt bulunamadı.</TableCell></TableRow>
                                                )}
                                            </TableBody>
                                        </Table>
                                    </div>
                                    <div className="p-4 border-t border-slate-100 flex items-center justify-between bg-slate-50/40">
                                        <span className="text-sm text-slate-500">Sayfa {studentsCurrentPage} / {Math.max(1, totalStudentPages)}</span>
                                        <div className="flex gap-2">
                                            <Button size="sm" variant="outline" onClick={() => setStudentsCurrentPage(p => Math.max(1, p - 1))} disabled={studentsCurrentPage === 1} className="h-8 border-slate-200">Önceki</Button>
                                            <Button size="sm" variant="outline" onClick={() => setStudentsCurrentPage(p => Math.min(totalStudentPages, p + 1))} disabled={studentsCurrentPage >= totalStudentPages} className="h-8 border-slate-200">Sonraki</Button>
                                        </div>
                                    </div>
                                </TabsContent>

                                {/* TEACHERS TAB */}
                                <TabsContent value="teachers_list" className="mt-0">
                                   <div className="overflow-x-auto">
                                        <Table>
                                            <TableHeader className="bg-slate-50/90">
                                                <TableRow className="border-slate-200 hover:bg-transparent">
                                                    <TableHead className="text-slate-600 font-semibold">Öğretmen</TableHead>
                                                    <TableHead className="text-slate-600 font-semibold">Okul</TableHead>
                                                    <TableHead className="text-slate-600 font-semibold">Rol</TableHead>
                                                    <TableHead className="text-right text-slate-600 font-semibold">İşlemler</TableHead>
                                                </TableRow>
                                            </TableHeader>
                                            <TableBody>
                                                 {paginatedTeachers.length > 0 ? paginatedTeachers.map(teacher => (
                                                    <TableRow key={teacher.uid} className="border-slate-100 hover:bg-slate-50/80">
                                                        <TableCell>
                                                            <div className="flex items-center gap-3">
                                                                <UserAvatar user={teacher} className="h-9 w-9 border border-amber-200" />
                                                                <div>
                                                                    <div className="font-semibold text-slate-900">{teacher.displayName}</div>
                                                                    <div className="text-xs text-slate-500">{teacher.email}</div>
                                                                </div>
                                                            </div>
                                                        </TableCell>
                                                        <TableCell><Badge variant="outline" className="border-slate-200 text-slate-600 bg-slate-50">{teacher.schoolName || 'Tüm Okullar'}</Badge></TableCell>
                                                        <TableCell><Badge variant="secondary" className="bg-amber-50 text-amber-700 border border-amber-200">Öğretmen</Badge></TableCell>
                                                        <TableCell className="text-right">
                                                             <div className="flex justify-end gap-1">
                                                                <Button size="sm" variant="ghost" onClick={() => handleOpenDialog(teacher, 'teacher')} className="h-8 w-8 p-0 text-slate-500 hover:text-slate-900"><FilePenLine className="h-4 w-4"/></Button>
                                                                <Button size="sm" variant="ghost" onClick={() => handleDeleteUser(teacher.uid)} className="h-8 w-8 p-0 text-rose-500 hover:text-rose-700 hover:bg-rose-50"><Trash2 className="h-4 w-4"/></Button>
                                                             </div>
                                                        </TableCell>
                                                    </TableRow>
                                                )) : (
                                                    <TableRow><TableCell colSpan={4} className="h-24 text-center text-slate-500">Kayıt bulunamadı.</TableCell></TableRow>
                                                )}
                                            </TableBody>
                                        </Table>
                                    </div>
                                    <div className="p-4 border-t border-slate-100 flex items-center justify-between bg-slate-50/40">
                                        <span className="text-sm text-slate-500">Sayfa {teachersCurrentPage} / {Math.max(1, totalTeacherPages)}</span>
                                        <div className="flex gap-2">
                                            <Button size="sm" variant="outline" onClick={() => setTeachersCurrentPage(p => Math.max(1, p - 1))} disabled={teachersCurrentPage === 1} className="h-8 border-slate-200">Önceki</Button>
                                            <Button size="sm" variant="outline" onClick={() => setTeachersCurrentPage(p => Math.min(totalTeacherPages, p + 1))} disabled={teachersCurrentPage >= totalTeacherPages} className="h-8 border-slate-200">Sonraki</Button>
                                        </div>
                                    </div>
                                </TabsContent>

                                {/* SCHOOLS TAB */}
                                <TabsContent value="schools_list" className="mt-0">
                                    <div className="p-4 border-b border-slate-100 flex justify-end bg-slate-50/30">
                                        <Button onClick={() => handleOpenSchoolDialog(null)} className="bg-purple-600 hover:bg-purple-500 text-white">
                                            <Plus className="mr-2 h-4 w-4"/> Yeni Okul Ekle
                                        </Button>
                                    </div>
                                    <div className="overflow-x-auto">
                                        <Table>
                                            <TableHeader className="bg-slate-50/90">
                                                <TableRow className="border-slate-200 hover:bg-transparent">
                                                    <TableHead className="text-slate-600 font-semibold">Okul Adı</TableHead>
                                                    <TableHead className="text-slate-600 font-semibold">ID</TableHead>
                                                    <TableHead className="text-slate-600 font-semibold">Kullanıcılar</TableHead>
                                                    <TableHead className="text-right text-slate-600 font-semibold">İşlemler</TableHead>
                                                </TableRow>
                                            </TableHeader>
                                            <TableBody>
                                                {schools.length > 0 ? schools.map(school => {
                                                    const studentCount = users.filter(u => u.schoolName === school.name && u.role === 'student').length;
                                                    const totalSchoolUsers = users.filter(u => u.schoolName === school.name).length;
                                                    return (
                                                        <TableRow key={school.id} className="border-slate-100 hover:bg-slate-50/80">
                                                            <TableCell className="font-semibold text-slate-900">{school.name}</TableCell>
                                                            <TableCell className="font-mono text-xs text-slate-500">{school.id}</TableCell>
                                                            <TableCell>
                                                                <div className="flex flex-wrap gap-1.5">
                                                                    <Badge variant="secondary" className="bg-emerald-50 text-emerald-700 border border-emerald-200">{studentCount} Öğrenci</Badge>
                                                                    {totalSchoolUsers > studentCount && (
                                                                        <Badge variant="secondary" className="bg-slate-100 text-slate-600 border border-slate-200">{totalSchoolUsers} Toplam</Badge>
                                                                    )}
                                                                </div>
                                                            </TableCell>
                                                            <TableCell className="text-right">
                                                                <div className="flex justify-end gap-1">
                                                                    <Button size="sm" variant="ghost" onClick={() => handleOpenSchoolDialog(school)} className="h-8 w-8 p-0 text-slate-500 hover:text-slate-900"><FilePenLine className="h-4 w-4"/></Button>
                                                                    <Button size="sm" variant="ghost" onClick={() => handleDeleteSchool(school.id)} className="h-8 w-8 p-0 text-rose-500 hover:text-rose-700 hover:bg-rose-50"><Trash2 className="h-4 w-4"/></Button>
                                                                </div>
                                                            </TableCell>
                                                        </TableRow>
                                                    );
                                                }) : (
                                                    <TableRow><TableCell colSpan={4} className="h-24 text-center text-slate-500">Henüz okul eklenmemiş.</TableCell></TableRow>
                                                )}
                                            </TableBody>
                                        </Table>
                                    </div>
                                </TabsContent>
                            </Tabs>
                        </CardContent>
                    </Card>
                </TabsContent>
                
                <TabsContent value="tools" className="space-y-6">
                    <div className="grid grid-cols-1 gap-6">
                        <Card className="bg-white/95 border-slate-200 shadow-sm h-full">
                            <CardHeader>
                                <CardTitle className="text-xl text-slate-900 flex items-center gap-2"><HardDriveDownload className="h-5 w-5 text-emerald-600"/> Statik Site Oluşturma</CardTitle>
                                <CardDescription className="text-slate-500">Filtreleyerek belirli içerikler için dosya oluşturun.</CardDescription>
                            </CardHeader>
                            <CardContent className="space-y-4">
                                <div className="p-4 rounded-xl bg-slate-50/80 border border-slate-200 space-y-4">
                                    <div className="space-y-3">
                                        <Label className="text-xs text-slate-500 uppercase font-semibold tracking-wider">Filtreleme</Label>
                                        
                                        <div className="grid grid-cols-1 sm:grid-cols-2 md:grid-cols-4 gap-2">
                                            <Select value={staticFilters.classId} onValueChange={(val) => setStaticFilters(prev => ({ ...prev, classId: val, courseId: 'all', unitId: 'all', topicId: 'all' }))}>
                                                <SelectTrigger className="bg-white border-slate-200 text-slate-900 h-9"><SelectValue placeholder="Sınıf Seç" /></SelectTrigger>
                                                <SelectContent className="bg-white border-slate-200 text-slate-900">
                                                    <SelectItem value="all">Tüm Sınıflar</SelectItem>
                                                    {allClasses.map(c => <SelectItem key={c.id} value={c.id}>{c.name}</SelectItem>)}
                                                </SelectContent>
                                            </Select>

                                            <Select value={staticFilters.courseId} onValueChange={(val) => setStaticFilters(prev => ({ ...prev, courseId: val, unitId: 'all', topicId: 'all' }))}>
                                                <SelectTrigger className="bg-white border-slate-200 text-slate-900 h-9"><SelectValue placeholder="Ders Seç" /></SelectTrigger>
                                                <SelectContent className="bg-white border-slate-200 text-slate-900">
                                                    <SelectItem value="all">Tüm Dersler</SelectItem>
                                                    {availableCourses.map(c => <SelectItem key={c.id} value={c.id}>{c.title}</SelectItem>)}
                                                </SelectContent>
                                            </Select>

                                            <Select value={staticFilters.unitId} onValueChange={(val) => setStaticFilters(prev => ({ ...prev, unitId: val, topicId: 'all' }))} disabled={staticFilters.courseId === 'all'}>
                                                <SelectTrigger className="bg-white border-slate-200 text-slate-900 h-9"><SelectValue placeholder="Ünite Seç" /></SelectTrigger>
                                                <SelectContent className="bg-white border-slate-200 text-slate-900">
                                                    <SelectItem value="all">Tüm Üniteler</SelectItem>
                                                    {availableUnits.map(u => <SelectItem key={u.id} value={u.id}>{u.title}</SelectItem>)}
                                                </SelectContent>
                                            </Select>

                                            <Select value={staticFilters.topicId} onValueChange={(val) => setStaticFilters(prev => ({ ...prev, topicId: val }))} disabled={staticFilters.unitId === 'all'}>
                                                <SelectTrigger className="bg-white border-slate-200 text-slate-900 h-9"><SelectValue placeholder="Konu Seç" /></SelectTrigger>
                                                <SelectContent className="bg-white border-slate-200 text-slate-900">
                                                    <SelectItem value="all">Tüm Konular</SelectItem>
                                                    {availableTopics.map(t => <SelectItem key={t.id} value={t.id}>{t.title}</SelectItem>)}
                                                </SelectContent>
                                            </Select>
                                        </div>
                                    </div>

                                    <Separator className="bg-slate-200" />

                                    <div className="space-y-3">
                                         <Label className="text-xs text-slate-500 uppercase font-semibold tracking-wider">Veri Tipleri</Label>
                                         <div className="grid grid-cols-2 md:grid-cols-3 gap-2">
                                             {[
                                                 { id: 'manifest', label: 'Manifest' },
                                                 { id: 'ozet', label: 'Özetler (.html)' },
                                                 { id: 'flow', label: 'Ders Akışı' },
                                                 { id: 'questions', label: 'Soru Bankası' },
                                                 { id: 'activities', label: 'Etkinlik Verileri' },
                                                 { id: 'notes', label: 'Notlar/Yazılacaklar' },
                                             ].map((type) => (
                                                 <div key={type.id} className="flex items-center space-x-2">
                                                     <Checkbox 
                                                         id={`exp-${type.id}`} 
                                                         checked={(exportTypes as any)[type.id]} 
                                                         onCheckedChange={(checked) => setExportTypes(prev => ({...prev, [type.id]: checked}))}
                                                         className="border-slate-300 data-[state=checked]:bg-emerald-600 data-[state=checked]:border-emerald-600"
                                                     />
                                                     <label htmlFor={`exp-${type.id}`} className="text-sm text-slate-700 cursor-pointer select-none">{type.label}</label>
                                                 </div>
                                             ))}
                                         </div>
                                    </div>
                                    
                                    <Button onClick={handleAdvancedExport} disabled={isExportingAdvanced} className="w-full bg-emerald-600 hover:bg-emerald-500 text-white font-bold shadow-sm mt-4">
                                        {isExportingAdvanced ? <Loader2 className="mr-2 h-4 w-4 animate-spin"/> : <CheckSquare className="mr-2 h-4 w-4"/>}
                                        Dosyaları Oluştur
                                    </Button>
                                </div>
                                
                                <div className="bg-blue-50 border border-blue-200 rounded-lg p-3">
                                    <p className="text-xs text-blue-700 flex items-center gap-2"><AlertTriangle className="h-3.5 w-3.5 shrink-0"/> Public/Curriculum klasörüne yazar.</p>
                                </div>
                            </CardContent>
                        </Card>
                    </div>
                </TabsContent>
            </Tabs>

            {dialogState.isOpen && (
                 <UserEditorDialog 
                     isOpen={dialogState.isOpen}
                     onOpenChange={(isOpen) => setDialogState({ isOpen, user: null })}
                     user={dialogState.user}
                     onSave={handleSaveUser}
                     isSaving={isSaving}
                     classes={allClasses}
                     schools={schools}
                 />
              )}

            <Dialog open={schoolDialogState.isOpen} onOpenChange={(isOpen) => setSchoolDialogState({ ...schoolDialogState, isOpen })}>
                <DialogContent className="bg-white border-slate-200 text-slate-900 sm:max-w-[425px]">
                    <DialogHeader>
                        <DialogTitle>{schoolDialogState.school ? 'Okul Düzenle' : 'Yeni Okul Ekle'}</DialogTitle>
                        <DialogDescription className="text-slate-500">
                            Okul adını giriniz. Değişiklikler sisteme anında yansır.
                        </DialogDescription>
                    </DialogHeader>
                    <div className="grid gap-4 py-4">
                        <div className="grid gap-2">
                            <Label htmlFor="name" className="text-slate-700">Okul Adı</Label>
                            <Input
                                id="name"
                                value={schoolNameInput}
                                onChange={(e) => setSchoolNameInput(e.target.value)}
                                className="bg-white border-slate-200 text-slate-900"
                                placeholder="Örn: Atatürk Ortaokulu"
                            />
                        </div>
                    </div>
                    <DialogFooter>
                        <Button type="submit" onClick={handleSaveSchool} disabled={isSavingSchool} className="bg-purple-600 hover:bg-purple-500 text-white">
                            {isSavingSchool ? <Loader2 className="mr-2 h-4 w-4 animate-spin"/> : <Save className="mr-2 h-4 w-4"/>}
                            {schoolDialogState.school ? 'Güncelle' : 'Kaydet'}
                        </Button>
                    </DialogFooter>
                </DialogContent>
            </Dialog>

            <Dialog open={bulkSchoolDialog} onOpenChange={setBulkSchoolDialog}>
                <DialogContent className="bg-white border-slate-200 text-slate-900 sm:max-w-[425px]">
                    <DialogHeader>
                        <DialogTitle>Toplu Okul Değiştirme</DialogTitle>
                        <DialogDescription className="text-slate-600">
                            Seçilen <b>{selectedUserIds.size}</b> öğrenci için yeni okulu seçiniz.
                        </DialogDescription>
                    </DialogHeader>
                    <div className="grid gap-4 py-4">
                        <div className="grid gap-2">
                            <Label htmlFor="bulk-school" className="text-slate-700">Yeni Okul</Label>
                             <Select value={selectedTargetSchoolId} onValueChange={setSelectedTargetSchoolId}>
                                <SelectTrigger className="bg-white border-slate-200 h-10 text-slate-900"><SelectValue placeholder="Okul Seçiniz" /></SelectTrigger>
                                <SelectContent className="bg-white border-slate-200 text-slate-900">
                                    {schools.map(s => <SelectItem key={s.id} value={s.id}>{s.name}</SelectItem>)}
                                </SelectContent>
                            </Select>
                        </div>
                    </div>
                    <DialogFooter>
                        <Button variant="ghost" onClick={() => setBulkSchoolDialog(false)}>İptal</Button>
                        <Button type="submit" onClick={handleBulkSchoolUpdate} disabled={isBulkUpdating} className="bg-indigo-600 hover:bg-indigo-500 text-white">
                             {isBulkUpdating ? <Loader2 className="mr-2 h-4 w-4 animate-spin"/> : null} Güncelle
                        </Button>
                    </DialogFooter>
                </DialogContent>
            </Dialog>

            <AlertDialog open={!!confirmDelete} onOpenChange={(open) => !open && setConfirmDelete(null)}>
                <AlertDialogContent className="bg-white border-slate-200 text-slate-900">
                    <AlertDialogHeader>
                        <AlertDialogTitle>Silme Onayı</AlertDialogTitle>
                        <AlertDialogDescription className="text-slate-600">
                            {confirmDelete?.type === 'school'
                                ? `"${confirmDelete.label}" okulu kalıcı olarak silinecek. Devam etmek istiyor musunuz?`
                                : `"${confirmDelete?.label}" kullanıcısı ve tüm verileri kalıcı olarak silinecek. Devam etmek istiyor musunuz?`}
                        </AlertDialogDescription>
                    </AlertDialogHeader>
                    <AlertDialogFooter>
                        <AlertDialogCancel>İptal</AlertDialogCancel>
                        <AlertDialogAction onClick={executeConfirmedDelete} className="bg-red-600 hover:bg-red-500 text-white">
                            Evet, Sil
                        </AlertDialogAction>
                    </AlertDialogFooter>
                </AlertDialogContent>
            </AlertDialog>
        </div>
    </TeacherShell>
  );
}
