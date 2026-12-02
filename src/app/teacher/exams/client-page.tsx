

'use client';

import { useState, useEffect, useMemo, useCallback } from 'react';
import { Card, CardContent, CardDescription, CardHeader, CardTitle, CardFooter } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { useToast } from '@/hooks/use-toast';
import { 
    Loader2, PlusCircle, Trash2, ArrowRight, FileQuestion, FilePenLine, 
    Calendar as CalendarIcon, Clock, Users, BookOpen, CheckCircle2, 
    AlertTriangle, Save, X, Search, ArrowLeft
} from 'lucide-react';
import { getTeacherExams, deleteExam } from './actions';
import type { Assignment } from '@/lib/types';
import Link from 'next/link';
import { format, isPast } from 'date-fns';
import { tr } from 'date-fns/locale';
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
} from '@/components/ui/alert-dialog';
import { Badge } from '@/components/ui/badge';
import { Input } from '@/components/ui/input';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select';
import { useAuth } from '@/context/auth-context';
import { TeacherShell } from '@/components/teacher-shell';


export function ExamsClientPage() {
    const { toast } = useToast();
    const { user } = useAuth();
    const [assignments, setAssignments] = useState<Assignment[]>([]);
    const [isLoading, setIsLoading] = useState(true);
    const [fetchError, setFetchError] = useState<string | null>(null);
    const [isDeleting, setIsDeleting] = useState(false);
    const [searchQuery, setSearchQuery] = useState('');
    const [classFilter, setClassFilter] = useState('all');

    const title = 'Deneme Sınavları';
    const buttonLabel = 'Yeni Deneme Oluştur';

    const fetchExams = useCallback(async () => {
        if (!user) return;
        setIsLoading(true);
        setFetchError(null);
        const result = await getTeacherExams(user.uid, user.role === 'superadmin');
        if (result.success && result.data) {
            setAssignments(result.data);
        } else if (result.error) {
            setFetchError(result.error);
        }
        setIsLoading(false);
    }, [user]);

    useEffect(() => {
        if (user) {
            fetchExams();
        }
    }, [user, fetchExams]);
    
    const handleDelete = async (assignmentId: string) => {
        setIsDeleting(true);
        const result = await deleteExam(assignmentId);
        if (result.success) {
            toast({ title: "Başarılı", description: "Deneme sınavı silindi." });
            fetchExams();
        } else {
            toast({ title: "Hata", description: result.error, variant: "destructive" });
        }
        setIsDeleting(false);
    }

    const availableClasses = useMemo(() => {
        const set = new Set<string>();
        assignments.forEach(a => { if (a.className) set.add(a.className); });
        return Array.from(set).sort((a, b) => a.localeCompare(b, 'tr', { numeric: true }));
    }, [assignments]);

    const filteredAssignments = useMemo(() => {
        return assignments.filter(a => {
            if (classFilter !== 'all' && a.className !== classFilter) return false;
            if (searchQuery.trim()) {
                const q = searchQuery.toLocaleLowerCase('tr');
                const matchTitle = (a.title || '').toLocaleLowerCase('tr').includes(q);
                const matchCourse = (a.courseName || '').toLocaleLowerCase('tr').includes(q);
                return matchTitle || matchCourse;
            }
            return true;
        });
    }, [assignments, classFilter, searchQuery]);

    return (
        <TeacherShell
            title={title}
            subtitle="Deneme havuzundan seçtiğiniz sorularla sınavlar oluşturun ve öğrenci sonuçlarını izleyin."
            badge={`${filteredAssignments.length} Deneme`}
            icon={<FileQuestion className="h-5 w-5" />}
            rightActions={
                <Button asChild className="bg-emerald-600 hover:bg-emerald-700 text-white font-bold h-10 px-4 rounded-xl">
                    <Link href="/teacher/exams/new">
                        <PlusCircle className="mr-2 h-4 w-4" /> {buttonLabel}
                    </Link>
                </Button>
            }
        >
                {fetchError && <div className="mb-4 bg-red-50 border border-red-200 p-4 rounded-xl text-red-700 font-semibold">{fetchError}</div>}

                <div className="flex flex-col sm:flex-row gap-3 mb-6">
                    <div className="relative flex-1">
                        <Search className="absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4 text-slate-400" />
                        <Input
                            placeholder="Deneme başlığı veya ders adına göre ara..."
                            value={searchQuery}
                            onChange={(e) => setSearchQuery(e.target.value)}
                            className="pl-9 bg-white border-slate-200"
                        />
                    </div>
                    <Select value={classFilter} onValueChange={setClassFilter}>
                        <SelectTrigger className="w-full sm:w-48 bg-white border-slate-200">
                            <SelectValue placeholder="Sınıf Filtrele" />
                        </SelectTrigger>
                        <SelectContent className="bg-white border-slate-200">
                            <SelectItem value="all">Tüm Sınıflar</SelectItem>
                            {availableClasses.map(c => <SelectItem key={c} value={c}>{c}</SelectItem>)}
                        </SelectContent>
                    </Select>
                </div>

                {/* Content */}
                <div className="grid gap-6">
                    {isLoading ? (
                        <div className="flex justify-center items-center py-20">
                            <Loader2 className="h-12 w-12 animate-spin text-indigo-600" />
                        </div>
                    ) : filteredAssignments.length > 0 ? (
                        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
                            {filteredAssignments.map(assignment => (
                                <Card key={assignment.id} className="bg-white/95 border border-slate-200 shadow-sm overflow-hidden group hover:border-indigo-300 transition-all hover:-translate-y-0.5 flex flex-col">
                                    <CardHeader className="pb-3 border-b border-slate-100">
                                        <CardTitle className="flex justify-between items-start gap-3">
                                            <span className="text-lg font-bold text-slate-900 leading-tight">{assignment.title}</span>
                                            {assignment.duration && <Badge variant="outline" className="border-indigo-200 text-indigo-700 bg-indigo-50 shrink-0">{assignment.duration} Dk</Badge>}
                                        </CardTitle>
                                        <CardDescription className="text-slate-500 font-medium">
                                            {assignment.className} &bull; {assignment.courseName}
                                        </CardDescription>
                                    </CardHeader>
                                    
                                    <CardContent className="py-4 space-y-2.5 flex-1">
                                        <div className="flex items-center gap-2 text-sm text-slate-700">
                                             <CheckCircle2 className="w-4 h-4 text-emerald-600"/>
                                             <span><strong>{assignment.questionIds?.length || 0}</strong> Soru</span>
                                        </div>
                                         <div className="flex items-center gap-2 text-sm text-slate-700">
                                             <Users className="w-4 h-4 text-purple-600"/>
                                             <span><strong>{assignment.assignedTo?.length || 0}</strong> Öğrenci</span>
                                        </div>
                                        {assignment.startDate && (
                                            <div className="flex items-center gap-2 text-xs text-slate-500">
                                                <CalendarIcon className="w-3.5 h-3.5"/>
                                                Başlangıç: {format(new Date(assignment.startDate), "d MMM yyyy", { locale: tr })}
                                            </div>
                                        )}
                                    </CardContent>
                                    
                                    <CardFooter className="bg-slate-50 p-4 border-t border-slate-100 flex justify-between items-center gap-2">
                                         <Button asChild size="sm" className="bg-indigo-600 hover:bg-indigo-700 text-white flex-1">
                                            <Link href={`/teacher/assignments/${assignment.id}`}>Detaylar <ArrowRight className="ml-2 h-4 w-4"/></Link>
                                        </Button>
                                        <div className="flex gap-1">
                                            <Button asChild variant="ghost" size="icon" className="text-slate-500 hover:text-slate-900 hover:bg-slate-200">
                                                 <Link href={`/teacher/exams/edit/${assignment.id}`}><FilePenLine className="h-4 w-4"/></Link>
                                            </Button>
                                            <AlertDialog>
                                                <AlertDialogTrigger asChild>
                                                    <Button variant="ghost" size="icon" className="text-slate-500 hover:text-red-600 hover:bg-red-50"><Trash2 className="h-4 w-4"/></Button>
                                                </AlertDialogTrigger>
                                                <AlertDialogContent className="bg-white border-slate-200 text-slate-900">
                                                    <AlertDialogHeader>
                                                        <AlertDialogTitle>Emin misiniz?</AlertDialogTitle>
                                                        <AlertDialogDescription className="text-slate-600">"{assignment.title}" sınavını silmek istediğinizden emin misiniz? Bu işlem geri alınamaz.</AlertDialogDescription>
                                                    </AlertDialogHeader>
                                                    <AlertDialogFooter>
                                                        <AlertDialogCancel>İptal</AlertDialogCancel>
                                                        <AlertDialogAction onClick={() => handleDelete(assignment.id)} disabled={isDeleting} className="bg-red-600 hover:bg-red-700 text-white border-none">
                                                            {isDeleting ? <Loader2 className="h-4 w-4 animate-spin"/> : "Evet, Sil"}
                                                        </AlertDialogAction>
                                                    </AlertDialogFooter>
                                                </AlertDialogContent>
                                            </AlertDialog>
                                        </div>
                                    </CardFooter>
                                </Card>
                            ))}
                        </div>
                    ) : (
                        !fetchError && (
                            <div className="flex flex-col items-center justify-center py-20 text-slate-500 border-2 border-dashed border-slate-200 rounded-3xl bg-white/80">
                                <FileQuestion className="h-16 w-16 mb-4 text-slate-300" />
                                <h3 className="text-xl font-bold text-slate-700">Gösterilecek deneme sınavı bulunamadı.</h3>
                                <p className="text-sm mt-1 text-slate-500">Yeni bir sınav oluşturmak için yukarıdaki butonu kullanın.</p>
                            </div>
                        )
                    )}
                </div>
        </TeacherShell>
    );
}
