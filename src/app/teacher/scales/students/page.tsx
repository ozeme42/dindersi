
'use client';

import { useState, useEffect, useMemo } from 'react';
import Link from 'next/link';
import { ArrowLeft, Search, Trophy, Loader2, User, Medal, ArrowUpDown, AlertTriangle } from 'lucide-react';

// UI Components
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Badge } from '@/components/ui/badge';
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { Progress } from '@/components/ui/progress';
import { Alert, AlertDescription, AlertTitle } from "@/components/ui/alert";

// Firebase
import { collection, getDocs, query, orderBy } from 'firebase/firestore';
import { db } from '@/lib/firebase';
import { cn } from '@/lib/utils';
import { getStudentAnalysis } from './actions';
import { TeacherShell } from '@/components/teacher-shell';

// Types
import type { SchoolClass, StudentAnalysisData } from './actions';

function ErrorWithLink({ message }: { message: string }) {
    const urlRegex = /(https?:\/\/[^\s]+)/g;
    const parts = message.split(urlRegex);

    return (
        <Alert variant="destructive" className="whitespace-pre-wrap">
            <AlertTriangle className="h-4 w-4" />
            <AlertTitle>Hata!</AlertTitle>
            <AlertDescription className="text-red-200">
                {parts.map((part, index) => 
                    urlRegex.test(part) ? 
                    <a key={index} href={part} target="_blank" rel="noopener noreferrer" className="underline font-bold break-all">{part}</a> : 
                    <span key={index}>{part}</span>
                )}
            </AlertDescription>
        </Alert>
    );
}

export default function StudentAnalysisPage() {
    // State
    const [allClasses, setAllClasses] = useState<SchoolClass[]>([]);
    const [selectedClassId, setSelectedClassId] = useState<string>('');
    const [selectedBranch, setSelectedBranch] = useState<string>('');
    const [searchTerm, setSearchTerm] = useState('');
    
    const [students, setStudents] = useState<StudentAnalysisData[]>([]);
    const [sortDesc, setSortDesc] = useState(true);
    const [isLoading, setIsLoading] = useState(false);
    const [isPageLoading, setIsPageLoading] = useState(true);
    const [error, setError] = useState<string | null>(null);

    // 1. Sayfa Yüklendiğinde Sınıfları Çek
    useEffect(() => {
        const fetchClasses = async () => {
            try {
                const classesSnap = await getDocs(query(collection(db, 'classes'), orderBy('name')));
                const classes = classesSnap.docs.map(doc => ({ id: doc.id, ...doc.data() } as SchoolClass));
                setAllClasses(classes);
            } catch (error) {
                console.error("Sınıflar çekilemedi:", error);
            } finally {
                setIsPageLoading(false);
            }
        };
        fetchClasses();
    }, []);

    // 2. Filtreler Değiştiğinde Verileri Çek
    useEffect(() => {
        const fetchStudentsAndScores = async () => {
            if (!selectedClassId || !selectedBranch) {
                setStudents([]);
                return;
            }

            setIsLoading(true);
            setError(null);
            
            const result = await getStudentAnalysis(selectedClassId, selectedBranch);
            
            if (result.success && result.data) {
                // Puana göre sırala
                const sortedStudents = result.data.sort((a, b) => b.average - a.average);
                setStudents(sortedStudents);
            } else {
                setError(result.error || "Öğrenci verileri alınamadı.");
                setStudents([]);
            }
            setIsLoading(false);
        };

        if (selectedClassId && selectedBranch) {
            fetchStudentsAndScores();
        }
    }, [selectedClassId, selectedBranch]);

    const selectedClass = useMemo(() => allClasses.find(c => c.id === selectedClassId), [allClasses, selectedClassId]);

    // Arama Filtrelemesi ve Sıralama
    const filteredStudents = useMemo(() => {
        const list = students.filter(s => 
            s.name.toLowerCase().includes(searchTerm.toLowerCase()) || 
            (s.studentNumber && s.studentNumber.includes(searchTerm))
        );
        return list.sort((a, b) => sortDesc ? b.average - a.average : a.average - b.average);
    }, [students, searchTerm, sortDesc]);

    const getSuccessColor = (score: number, count: number) => {
        if (count === 0) return 'text-slate-500 bg-slate-400';
        if (score >= 85) return 'text-emerald-700 bg-emerald-500';
        if (score >= 70) return 'text-amber-700 bg-amber-500';
        if (score >= 50) return 'text-orange-700 bg-orange-500';
        return 'text-red-700 bg-red-500';
    };

    if (isPageLoading) {
        return (
            <TeacherShell title="Öğrenci Başarı Analizi" backHref="/teacher/scales" backLabel="Ölçeklere Dön">
                <div className="flex h-64 items-center justify-center"><Loader2 className="h-10 w-10 text-emerald-600 animate-spin"/></div>
            </TeacherShell>
        );
    }

    return (
        <TeacherShell
            title="Öğrenci Başarı Analizi"
            subtitle="Sınıf ve şube bazında kontrol listesi ortalamalarını inceleyin ve sıralayın."
            badge={students.length > 0 ? `${filteredStudents.length} Öğrenci` : undefined}
            icon={<Trophy className="h-5 w-5" />}
            backHref="/teacher/scales"
            backLabel="Ölçeklere Dön"
        >
                {/* Filtreler */}
                <Card className="bg-white/95 border border-slate-200 shadow-sm mb-6">
                    <CardContent className="p-6">
                        <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
                            <div className="space-y-2">
                                <Label className="text-slate-700">Sınıf Seçimi</Label>
                                <Select value={selectedClassId} onValueChange={(value) => { setSelectedClassId(value); setSelectedBranch(''); }}>
                                    <SelectTrigger className="bg-white border-slate-200 text-slate-900 h-11"><SelectValue placeholder="Sınıf Seçin..."/></SelectTrigger>
                                    <SelectContent className="bg-white border-slate-200 text-slate-900">
                                        {allClasses.map(c => <SelectItem key={c.id} value={c.id}>{c.name}</SelectItem>)}
                                    </SelectContent>
                                </Select>
                            </div>
                            <div className="space-y-2">
                                <Label className="text-slate-700">Şube Seçimi</Label>
                                <Select value={selectedBranch} onValueChange={setSelectedBranch} disabled={!selectedClass}>
                                    <SelectTrigger className="bg-white border-slate-200 text-slate-900 h-11"><SelectValue placeholder="Şube Seçin..." /></SelectTrigger>
                                    <SelectContent className="bg-white border-slate-200 text-slate-900">
                                        <SelectItem value="all">Tüm Şubeler</SelectItem>
                                        {selectedClass?.branches?.map(b => <SelectItem key={b} value={b}>{b}</SelectItem>)}
                                    </SelectContent>
                                </Select>
                            </div>
                            <div className="space-y-2">
                                <Label className="text-slate-700">Öğrenci Ara</Label>
                                <div className="relative">
                                    <Search className="absolute left-3 top-3 h-5 w-5 text-slate-400" />
                                    <Input 
                                        placeholder="İsim veya numara..." 
                                        value={searchTerm}
                                        onChange={(e) => setSearchTerm(e.target.value)}
                                        className="pl-10 bg-white border-slate-200 text-slate-900 h-11"
                                        disabled={!selectedClassId || !selectedBranch}
                                    />
                                </div>
                            </div>
                        </div>
                    </CardContent>
                </Card>
                
                {error && <div className="mb-6"><ErrorWithLink message={error} /></div>}

                <Card className="bg-white/95 border border-slate-200 shadow-sm overflow-hidden min-h-[400px]">
                    <CardHeader className="bg-slate-50/80 border-b border-slate-100 pb-4">
                        <div className="flex justify-between items-center">
                            <CardTitle className="text-slate-900 flex items-center gap-2">
                                <User className="h-5 w-5 text-emerald-600"/> Öğrenci Listesi
                            </CardTitle>
                            {students.length > 0 && <Badge variant="secondary" className="bg-emerald-50 text-emerald-700 border border-emerald-200">{filteredStudents.length} Öğrenci</Badge>}
                        </div>
                    </CardHeader>
                    <CardContent className="p-0">
                        {isLoading ? (
                            <div className="flex flex-col items-center justify-center h-64 text-slate-500">
                                <Loader2 className="h-10 w-10 animate-spin text-emerald-600 mb-3" />
                                <p>Veriler işleniyor...</p>
                            </div>
                        ) : selectedClassId && selectedBranch ? (
                            filteredStudents.length > 0 ? (
                                <div className="overflow-x-auto">
                                    <Table>
                                        <TableHeader className="bg-slate-50">
                                            <TableRow className="border-slate-200 hover:bg-transparent">
                                                <TableHead className="text-slate-700 font-bold w-16 text-center">Sıra</TableHead>
                                                <TableHead className="text-slate-700 font-bold w-24">No</TableHead>
                                                <TableHead className="text-slate-700 font-bold">Öğrenci Adı</TableHead>
                                                <TableHead className="text-slate-700 font-bold w-24 text-center">Şube</TableHead>
                                                <TableHead className="text-slate-700 font-bold w-48">Başarı Durumu</TableHead>
                                                <TableHead
                                                    onClick={() => setSortDesc(prev => !prev)}
                                                    className="text-slate-700 font-bold w-32 text-right cursor-pointer select-none hover:text-indigo-700"
                                                >
                                                    <div className="flex items-center justify-end gap-1">
                                                        Ortalama <ArrowUpDown className="h-3.5 w-3.5" />
                                                    </div>
                                                </TableHead>
                                            </TableRow>
                                        </TableHeader>
                                        <TableBody>
                                            {filteredStudents.map((student, index) => {
                                                const colorClass = getSuccessColor(student.average, student.completedScales);
                                                const [textColor, barColor] = colorClass.split(' ');

                                                return (
                                                    <TableRow key={student.id} className="border-slate-100 hover:bg-indigo-50/40 transition-colors group">
                                                        <TableCell className="text-center font-mono text-slate-600 font-bold">
                                                            {index < 3 ? <Medal className={cn("h-5 w-5 mx-auto", index === 0 ? "text-yellow-500" : index === 1 ? "text-slate-400" : "text-amber-600")} /> : index + 1}
                                                        </TableCell>
                                                        <TableCell className="font-mono text-slate-500">{student.studentNumber}</TableCell>
                                                        <TableCell>
                                                            <div className="flex items-center gap-3">
                                                                <div className="h-8 w-8 rounded-full bg-slate-100 flex items-center justify-center border border-slate-200 text-slate-600">
                                                                    <User className="h-4 w-4" />
                                                                </div>
                                                                <div>
                                                                    <p className="font-bold text-slate-900 group-hover:text-emerald-700 transition-colors">{student.name}</p>
                                                                    <p className="text-[11px] text-slate-500">{student.completedScales > 0 ? `${student.completedScales} değerlendirme` : 'Henüz not yok'}</p>
                                                                </div>
                                                            </div>
                                                        </TableCell>
                                                        <TableCell className="text-center">
                                                            <Badge variant="outline" className="bg-slate-50 border-slate-200 text-slate-700">{student.branch}</Badge>
                                                        </TableCell>
                                                        <TableCell>
                                                            <div className="w-full">
                                                                <Progress value={student.completedScales > 0 ? student.average : 0} className="h-2.5 bg-slate-100" indicatorClassName={student.completedScales > 0 ? barColor : 'bg-slate-300'} />
                                                            </div>
                                                        </TableCell>
                                                        <TableCell className="text-right">
                                                            <div className={cn("text-xl font-black", student.completedScales > 0 ? textColor : 'text-slate-400')}>
                                                                {student.completedScales > 0 ? student.average : '-'}
                                                            </div>
                                                        </TableCell>
                                                    </TableRow>
                                                );
                                            })}
                                        </TableBody>
                                    </Table>
                                </div>
                            ) : (
                                 <div className="flex flex-col items-center justify-center h-64 text-slate-500">
                                     <User className="h-12 w-12 mb-4 opacity-50 text-slate-400" />
                                     <h3 className="text-lg font-bold text-slate-700">Öğrenci Bulunamadı</h3>
                                     <p className="text-sm">Seçilen kriterlere uygun öğrenci yok.</p>
                                 </div>
                            )
                        ) : (
                            <div className="flex flex-col items-center justify-center h-64 text-slate-500">
                                <Search className="h-12 w-12 mb-4 opacity-50 text-slate-400" />
                                <h3 className="text-lg font-bold text-slate-700">Analiz için Seçim Yapın</h3>
                                <p className="text-sm">Lütfen yukarıdaki filtrelerden bir sınıf ve şube seçin.</p>
                            </div>
                        )}
                    </CardContent>
                </Card>
        </TeacherShell>
    );
}
