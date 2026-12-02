
'use client';

import { useState, useEffect } from "react";
import { useParams } from "next/navigation";
import { getStudentDetails } from './actions';
import type { StudentDetails, UserProfile, ScoreEvent, QuestionBankStats } from "@/lib/types";
import { Card, CardContent, CardHeader, CardTitle, CardDescription } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Loader2, ArrowLeft, Star, Activity, BookOpenCheck, ClipboardList, TrendingUp, AlertTriangle } from "lucide-react";
import { useToast } from "@/hooks/use-toast";
import Link from "next/link";
import { UserAvatar } from "@/components/user-avatar";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { Progress } from "@/components/ui/progress";
import { formatDistanceToNow } from "date-fns";
import { tr } from 'date-fns/locale';
import { cn } from "@/lib/utils";
import { Alert, AlertDescription, AlertTitle } from "@/components/ui/alert";
import { TeacherStudentAdventureCard } from "@/components/elifba-macera/teacher-adventure-panel";
import { TeacherShell } from "@/components/teacher-shell";

const GAME_TYPE_LABELS: Record<string, string> = {
    'soru-bankasi': 'Soru Bankası',
    'Soru Bankası': 'Soru Bankası',
    'test': 'Soru Bankası (Test)',
    'milyoner-yarismasi': 'Kim 1000 Puan İster?',
    'kelime-avi': 'Kelime Avı',
    'ilim-hazinesi': 'İlim Hazinesi',
    'hedefi-vur': 'Hedefi Vur',
    'adam-asmaca': 'Adam Asmaca',
    'kavram-avi': 'Kavram Avı',
    'cumle-ustasi': 'Cümle Ustası',
    'eslestirme': 'Eşleştirme',
    'dogru-yanlis-zinciri': 'Doğru / Yanlış Zinciri',
    'bil-bakalim': 'Bil Bakalım',
    'gol-krali': 'Gol Kralı',
    'yazi-tura': 'Yazı Tura',
    'kavram-yarismasi': 'Kavram Yarışması',
    'manual_reward': 'Öğretmen Puanı (+)',
    'manual_penalty': 'Öğretmen Puanı (-)',
    'tamamlama': 'Konu Tamamlama',
    'topic-completion-reward': 'Konu Tamamlama',
    'Deneme': 'Deneme Sınavı',
};


function ErrorWithLink({ message }: { message: string }) {
    const urlRegex = /(https?:\/\/[^\s]+)/g;
    const parts = message.split(urlRegex);

    return (
        <Alert variant="destructive" className="whitespace-pre-wrap">
            <AlertTriangle className="h-4 w-4" />
            <AlertTitle>Hata!</AlertTitle>
            <AlertDescription>
                {parts.map((part, index) => 
                    urlRegex.test(part) ? 
                    <a key={index} href={part} target="_blank" rel="noopener noreferrer" className="underline font-bold break-all">{part}</a> : 
                    <span key={index}>{part}</span>
                )}
            </AlertDescription>
        </Alert>
    );
}

function RecentActivityList({ recentActivity }: { recentActivity: ScoreEvent[] }) {
    return (
        <Card className="bg-white/95 border-slate-200 shadow-sm">
            <CardHeader>
                <CardTitle className="flex items-center gap-2 text-slate-900"><Activity className="h-5 w-5 text-orange-500"/> Son Aktiviteler</CardTitle>
            </CardHeader>
            <CardContent className="overflow-x-auto">
                <Table>
                    <TableHeader>
                        <TableRow>
                            <TableHead>Etkinlik Türü</TableHead>
                            <TableHead>Konu/Açıklama</TableHead>
                            <TableHead>Puan</TableHead>
                            <TableHead className="text-right">Zaman</TableHead>
                        </TableRow>
                    </TableHeader>
                    <TableBody>
                        {recentActivity.length > 0 ? (
                            recentActivity.map(event => (
                                <TableRow key={event.id}>
                                    <TableCell className="font-medium text-slate-900 whitespace-nowrap">
                                        {GAME_TYPE_LABELS[event.gameType] || event.gameType}
                                    </TableCell>
                                    <TableCell className="text-slate-600">{event.context}</TableCell>
                                    <TableCell className={cn("font-bold whitespace-nowrap", event.points > 0 ? "text-emerald-600" : "text-red-600")}>
                                        {event.points > 0 ? `+${event.points}` : event.points}
                                    </TableCell>
                                    <TableCell className="text-right text-slate-500 whitespace-nowrap">
                                        {event.timestamp ? formatDistanceToNow(new Date(event.timestamp), { addSuffix: true, locale: tr }) : '-'}
                                    </TableCell>
                                </TableRow>
                            ))
                        ) : (
                            <TableRow>
                                <TableCell colSpan={4} className="h-24 text-center text-slate-500">
                                    Son zamanlarda bir aktivite bulunmuyor.
                                </TableCell>
                            </TableRow>
                        )}
                    </TableBody>
                </Table>
            </CardContent>
        </Card>
    );
}

function CourseProgress({ coursesProgress }: { coursesProgress: StudentDetails['coursesProgress'] }) {
    if (!coursesProgress || coursesProgress.length === 0) return null;

    return (
        <Card>
            <CardHeader>
                <CardTitle className="flex items-center gap-2"><BookOpenCheck className="h-5 w-5 text-blue-500"/> Ders İlerlemesi</CardTitle>
            </CardHeader>
            <CardContent className="space-y-4">
                {coursesProgress.map(course => (
                    <div key={course.courseId}>
                        <div className="flex justify-between items-baseline mb-1">
                            <p className="font-semibold">{course.courseName}</p>
                             <p className="text-sm text-muted-foreground">
                                {course.completedTopics}/{course.totalTopics} Konu
                            </p>
                        </div>
                        <Progress value={course.progress} />
                    </div>
                ))}
            </CardContent>
        </Card>
    )
}

function QuestionBankStats({ questionBankStats }: { questionBankStats: QuestionBankStats[] }) {
    if (!questionBankStats || questionBankStats.length === 0) return null;
    
    return (
         <Card>
            <CardHeader>
                <CardTitle className="flex items-center gap-2"><ClipboardList className="h-5 w-5 text-purple-500"/> Soru Bankası Performansı</CardTitle>
            </CardHeader>
            <CardContent className="space-y-4">
                {questionBankStats.map(stat => (
                    <div key={stat.courseId}>
                         <div className="flex justify-between items-baseline mb-1">
                            <p className="font-semibold">{stat.courseName}</p>
                             <p className="text-sm text-muted-foreground">
                                {stat.passedTests}/{stat.totalTests} Test Başarılı
                            </p>
                        </div>
                        <Progress value={stat.completionPercentage} className="h-2 [&>div]:bg-purple-500" />
                    </div>
                ))}
            </CardContent>
        </Card>
    )
}


export default function StudentDetailPage() {
    const params = useParams();
    const studentId = params.studentId as string;
    const { toast } = useToast();

    const [details, setDetails] = useState<StudentDetails | null>(null);
    const [isLoading, setIsLoading] = useState(true);
    const [error, setError] = useState<string | null>(null);
    
    useEffect(() => {
        if (!studentId) {
            setError("Öğrenci ID'si bulunamadı.");
            setIsLoading(false);
            return;
        }

        const fetchDetails = async () => {
            setIsLoading(true);
            const result = await getStudentDetails(studentId);
            if (result.error) {
                setError(result.error);
            } else if (result.data) {
                setDetails(result.data as StudentDetails);
            }
            setIsLoading(false);
        };
        
        fetchDetails();
    }, [studentId, toast]);

    if (isLoading) {
        return (
            <TeacherShell title="Öğrenci Detayı" backHref="/teacher/students" backLabel="Tüm Öğrenciler">
                <div className="flex h-64 items-center justify-center">
                    <Loader2 className="h-8 w-8 animate-spin text-indigo-600" />
                </div>
            </TeacherShell>
        );
    }

    if (error || !details) {
        return (
            <TeacherShell title="Öğrenci Detayı" backHref="/teacher/students" backLabel="Tüm Öğrenciler">
                <div className="max-w-xl mx-auto py-8 text-center">
                     {error && <ErrorWithLink message={error} />}
                     <Button asChild variant="outline" className="mt-4">
                        <Link href="/teacher/students">Öğrenci Listesine Geri Dön</Link>
                    </Button>
                </div>
            </TeacherShell>
        )
    }
    
    const { profile, recentActivity, coursesProgress, questionBankStats } = details;

    return (
        <TeacherShell
            title={profile.displayName}
            subtitle={profile.class || 'Sınıfsız Öğrenci'}
            badge={`${profile.score?.toLocaleString() || 0} Puan`}
            backHref="/teacher/students"
            backLabel="Tüm Öğrenciler"
        >
            <div className="grid gap-8 lg:grid-cols-3">
                <div className="lg:col-span-1 space-y-8">
                    <Card className="bg-white/95 border-slate-200 shadow-sm">
                        <CardContent className="pt-6 flex flex-col items-center gap-4 text-center">
                            <UserAvatar user={profile} className="h-24 w-24 text-4xl border-2 border-indigo-100"/>
                            <div className="space-y-1">
                                <h2 className="text-2xl font-bold text-slate-900">{profile.displayName}</h2>
                                <p className="text-slate-500">{profile.class}</p>
                            </div>
                            <div className="flex items-center gap-2 text-2xl font-bold text-amber-600">
                                <Star className="h-6 w-6 fill-amber-400 text-amber-500"/>
                                <span>{profile.score?.toLocaleString() || 0} Puan</span>
                            </div>
                        </CardContent>
                    </Card>
                    <CourseProgress coursesProgress={coursesProgress} />
                    <QuestionBankStats questionBankStats={questionBankStats} />
                </div>
                <div className="lg:col-span-2 space-y-8">
                    <TeacherStudentAdventureCard
                        student={profile}
                        onStudentUpdated={(uid, nextAdv) => {
                            setDetails(prev =>
                                prev && prev.profile.uid === uid
                                    ? { ...prev, profile: { ...prev.profile, elifbaAdventure: nextAdv } }
                                    : prev
                            );
                        }}
                    />
                   <RecentActivityList recentActivity={recentActivity} />
                </div>
            </div>
        </TeacherShell>
    );
}
