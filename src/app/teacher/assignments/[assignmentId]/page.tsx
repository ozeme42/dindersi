'use client';

import { useState, useEffect } from "react";
import { useParams, useRouter } from "next/navigation";
import { getAssignmentDetails, type AssignmentDetails } from "./actions";
import type { UserProfile, ScoreEvent } from "@/lib/types";
import {
    Card,
    CardContent,
    CardHeader,
    CardTitle,
    CardDescription,
} from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import {
    Loader2,
    ArrowLeft,
    CheckCircle,
    XCircle,
    AlertTriangle,
    Users,
    Calendar as CalendarIcon,
    FileQuestion,
    Trophy,
    Medal,
    Zap,
    Award
} from "lucide-react";
import { useToast } from "@/hooks/use-toast";
import Link from 'next/link';
import { UserAvatar } from "@/components/user-avatar";
import {
    Table,
    TableBody,
    TableCell,
    TableHead,
    TableHeader,
    TableRow,
} from "@/components/ui/table";
import { Badge } from "@/components/ui/badge";
import { formatDistanceToNow } from "date-fns";
import { tr } from 'date-fns/locale';
import { cn } from "@/lib/utils";
import { Alert, AlertDescription, AlertTitle } from "@/components/ui/alert";
import { TeacherShell } from "@/components/teacher-shell";

function ErrorWithLink({ message }: { message: string }) {
    const urlRegex = /(https?:\/\/[^\s]+)/g;
    const parts = message.split(urlRegex);

    return (
        <Alert variant="destructive">
            <AlertTriangle className="h-4 w-4" />
            <AlertTitle>Hata!</AlertTitle>
            <AlertDescription className="whitespace-pre-wrap">
                {parts.map((part, index) => 
                    urlRegex.test(part) ? 
                    <a key={index} href={part} target="_blank" rel="noopener noreferrer" className="underline font-bold break-all">{part}</a> : 
                    <span key={index}>{part}</span>
                )}
            </AlertDescription>
        </Alert>
    );
}

function AssignmentDetailPage() {
    const params = useParams();
    const assignmentId = params.assignmentId as string;
    const router = useRouter();
    const { toast } = useToast();

    const [details, setDetails] = useState<AssignmentDetails | null>(null);
    const [isLoading, setIsLoading] = useState(true);
    const [error, setError] = useState<string | null>(null);

    useEffect(() => {
        if (!assignmentId) {
            setError("Ödev ID'si bulunamadı.");
            setIsLoading(false);
            return;
        }

        const fetchDetails = async () => {
            setIsLoading(true);
            const result = await getAssignmentDetails(assignmentId);
            if (result.error) {
                setError(result.error);
                toast({ title: "Hata", description: result.error, variant: "destructive" });
            } else {
                setDetails(result.data as AssignmentDetails);
            }
            setIsLoading(false);
        };

        fetchDetails();
    }, [assignmentId, toast]);

    if (isLoading) {
        return (
            <TeacherShell title="Sınav Raporu" backHref="/teacher/exams" backLabel="Denemeler">
                <div className="flex h-64 items-center justify-center">
                    <Loader2 className="h-10 w-10 animate-spin text-indigo-600" />
                </div>
            </TeacherShell>
        );
    }

    if (error || !details) {
        return (
            <TeacherShell title="Sınav Raporu" backHref="/teacher/exams" backLabel="Denemeler">
                <div className="max-w-3xl mx-auto py-8">
                    <ErrorWithLink message={error || "Ödev detayları yüklenemedi."} />
                </div>
            </TeacherShell>
        );
    }

    const { assignment, studentProgress } = details;
    const totalQuestions = assignment.questionIds?.length || 0;
    const totalTargetStudents = assignment.assignedTo?.length || studentProgress.length;
    const attemptedCount = studentProgress.filter(p => p.scoreEvent).length;
    const participationRate = totalTargetStudents > 0 ? Math.round((attemptedCount / totalTargetStudents) * 100) : 0;
    const sortedThresholds = [...(assignment.rewardThresholds || [])].sort((a, b) => a.rate - b.rate);

    const getCorrectAnswers = (scoreEvent: ScoreEvent | null) => {
        if (!scoreEvent) return 0;
        const meta = scoreEvent as any;
        if (typeof meta.correctCount === 'number') return Math.min(totalQuestions, meta.correctCount);
        if (!scoreEvent.points || totalQuestions === 0) return 0;
        const estimated = Math.round(scoreEvent.points / 100);
        return Math.max(0, Math.min(totalQuestions, estimated));
    };
    
    const sortedProgress = [...studentProgress].sort((a, b) => {
        const scoreA = a.scoreEvent?.points ?? -1;
        const scoreB = b.scoreEvent?.points ?? -1;
        if (scoreB !== scoreA) return scoreB - scoreA;
        return (a.student.displayName || '').localeCompare(b.student.displayName || '', 'tr');
    });

    return (
        <TeacherShell
            title={assignment.title}
            subtitle={`${assignment.className || 'Tüm Sınıflar'} • ${assignment.courseName || 'Genel'} • ${totalQuestions} Soru`}
            badge={`%${participationRate} Katılım`}
            icon={<FileQuestion className="h-5 w-5" />}
            backHref="/teacher/exams"
            backLabel="Denemeler"
        >
                {/* ÜST BİLGİ VE ÖDÜL KARTI */}
                <div className="grid grid-cols-1 lg:grid-cols-3 gap-6 mb-8">
                    <Card className="lg:col-span-2 bg-white/95 border border-slate-200 shadow-sm overflow-hidden">
                        <CardHeader>
                            <div className="flex items-center gap-4">
                                <div className="p-3 bg-indigo-50 rounded-2xl border border-indigo-200">
                                    <FileQuestion className="h-7 w-7 text-indigo-600" />
                                </div>
                                <div>
                                    <CardTitle className="text-xl font-bold text-slate-900">{assignment.title}</CardTitle>
                                    <CardDescription className="text-slate-500 font-medium">
                                        {assignment.className} • {assignment.courseName} • {totalQuestions} Soru
                                    </CardDescription>
                                </div>
                            </div>
                        </CardHeader>
                        <CardContent className="grid grid-cols-2 md:grid-cols-4 gap-4 py-4">
                             <div className="bg-slate-50 p-4 rounded-2xl border border-slate-200">
                                <p className="text-[11px] font-bold text-slate-500 uppercase mb-1">Katılım Oranı</p>
                                <p className="text-xl font-black text-slate-900">%{participationRate}</p>
                             </div>
                             <div className="bg-cyan-50/70 p-4 rounded-2xl border border-cyan-200">
                                <p className="text-[11px] font-bold text-cyan-700 uppercase mb-1">Sınıf Ort.</p>
                                <p className="text-xl font-black text-cyan-800">
                                    {attemptedCount > 0 ? Math.round(studentProgress.reduce((acc, curr) => acc + (curr.scoreEvent?.points || 0), 0) / attemptedCount) : 0}
                                </p>
                             </div>
                             <div className="bg-emerald-50/70 p-4 rounded-2xl border border-emerald-200">
                                <p className="text-[11px] font-bold text-emerald-700 uppercase mb-1">En Yüksek</p>
                                <p className="text-xl font-black text-emerald-700">{Math.max(...studentProgress.map(p => p.scoreEvent?.points || 0), 0)}</p>
                             </div>
                             <div className="bg-indigo-50/70 p-4 rounded-2xl border border-indigo-200">
                                <p className="text-[11px] font-bold text-indigo-700 uppercase mb-1">Kişi Sayısı</p>
                                <p className="text-xl font-black text-indigo-700">{totalTargetStudents}</p>
                             </div>
                        </CardContent>
                    </Card>

                    {/* ÖDÜL BAREMLERİ KARTI */}
                    <Card className="bg-white/95 border border-amber-200 shadow-sm overflow-hidden">
                        <div className="bg-amber-50 p-4 border-b border-amber-200 flex items-center gap-2">
                            <Zap className="h-4 w-4 text-amber-500 fill-amber-400" />
                            <span className="text-xs font-bold text-amber-900 uppercase tracking-wider">Bonus Baremleri</span>
                        </div>
                        <CardContent className="p-4">
                            {sortedThresholds.length > 0 ? (
                                <div className="space-y-3">
                                    {sortedThresholds.map((t, i) => (
                                        <div key={i} className="flex items-center justify-between p-3 rounded-xl bg-slate-50 border border-slate-200">
                                            <div className="flex items-center gap-3">
                                                <Badge className="bg-amber-100 text-amber-800 border-amber-200">%{t.rate}</Badge>
                                                <span className="text-xs font-bold text-slate-700">Başarı</span>
                                            </div>
                                            <span className="text-sm font-black text-emerald-700">+{t.points} XP</span>
                                        </div>
                                    ))}
                                </div>
                            ) : (
                                <div className="h-full flex flex-col items-center justify-center py-8 text-center">
                                    <Award className="h-8 w-8 text-slate-300 mb-2" />
                                    <p className="text-xs text-slate-500 font-medium">Ödül tanımlanmamış.</p>
                                </div>
                            )}
                        </CardContent>
                    </Card>
                </div>

                {/* TABLO KARTI */}
                <Card className="bg-white/95 border border-slate-200 shadow-sm overflow-hidden rounded-3xl">
                    <CardHeader className="bg-slate-50/80 border-b border-slate-100">
                        <CardTitle className="text-lg font-bold text-slate-900 flex items-center gap-2">
                            <Users className="h-5 w-5 text-indigo-600" /> Öğrenci Sıralaması
                        </CardTitle>
                    </CardHeader>
                    <CardContent className="p-0">
                        <div className="overflow-x-auto">
                            <Table>
                                <TableHeader className="bg-slate-50">
                                    <TableRow className="border-slate-200 hover:bg-transparent">
                                        <TableHead className="w-16 text-slate-600 font-bold uppercase text-center text-[11px]">Sıra</TableHead>
                                        <TableHead className="text-slate-600 font-bold uppercase text-[11px]">Öğrenci</TableHead>
                                        <TableHead className="text-slate-600 font-bold uppercase text-[11px]">Son Çözüm</TableHead>
                                        <TableHead className="text-slate-600 font-bold uppercase text-[11px]">Doğruluk</TableHead>
                                        <TableHead className="text-right text-slate-600 font-bold uppercase pr-8 text-[11px]">Toplam Puan</TableHead>
                                    </TableRow>
                                </TableHeader>
                                <TableBody>
                                    {sortedProgress.length > 0 ? (
                                        sortedProgress.map(({ student, scoreEvent }, index) => {
                                            const correctAnswers = getCorrectAnswers(scoreEvent);
                                            const successRate = totalQuestions > 0 ? (correctAnswers / totalQuestions) * 100 : 0;
                                            const hasAttempted = !!scoreEvent;
                                            
                                            return (
                                                <TableRow key={student.uid} className="border-slate-100 hover:bg-indigo-50/40 transition-colors group">
                                                    <TableCell className="text-center">
                                                        {index === 0 ? <Medal className="h-6 w-6 text-yellow-500 mx-auto" /> :
                                                         index === 1 ? <Medal className="h-6 w-6 text-slate-400 mx-auto" /> :
                                                         index === 2 ? <Medal className="h-6 w-6 text-amber-700 mx-auto" /> :
                                                         <span className="font-black text-slate-500">#{index + 1}</span>}
                                                    </TableCell>
                                                    <TableCell>
                                                        <Link href={`/teacher/students/${student.uid}`} className="flex items-center gap-3">
                                                            <UserAvatar user={student} className="h-9 w-9 border border-slate-200 group-hover:border-indigo-400 transition-colors"/>
                                                            <span className="font-bold text-slate-900 group-hover:text-indigo-700 text-sm">{student.displayName}</span>
                                                        </Link>
                                                    </TableCell>
                                                    <TableCell className="text-slate-500 text-xs font-medium whitespace-nowrap">
                                                        {hasAttempted && scoreEvent.timestamp ? formatDistanceToNow(new Date(scoreEvent.timestamp), { addSuffix: true, locale: tr }) : "-"}
                                                    </TableCell>
                                                    <TableCell>
                                                        {hasAttempted ? (
                                                            <Badge variant="outline" className={cn(
                                                                    "font-bold text-[11px] px-3 py-1 border whitespace-nowrap",
                                                                    successRate >= 50 ? 'bg-emerald-50 text-emerald-700 border-emerald-200' : 'bg-red-50 text-red-700 border-red-200'
                                                                )}>
                                                                {correctAnswers}/{totalQuestions} Doğru
                                                            </Badge>
                                                        ) : (
                                                            <Badge variant="outline" className="bg-slate-100 text-slate-500 border-slate-200 text-[11px]">GİRMEDİ</Badge>
                                                        )}
                                                    </TableCell>
                                                    <TableCell className="text-right pr-8 whitespace-nowrap">
                                                        <span className={cn("text-lg font-black", hasAttempted ? "text-indigo-700" : "text-slate-400")}>
                                                            {scoreEvent?.points || 0}
                                                        </span>
                                                    </TableCell>
                                                </TableRow>
                                            )
                                        })
                                    ) : (
                                        <TableRow>
                                            <TableCell colSpan={5} className="h-32 text-center text-slate-500 italic">Henüz bir veri bulunmamaktadır.</TableCell>
                                        </TableRow>
                                    )}
                                </TableBody>
                            </Table>
                        </div>
                    </CardContent>
                </Card>
        </TeacherShell>
    );
}

// Next.js App Router sayfa hatasını çözen kritik export:
export default AssignmentDetailPage;