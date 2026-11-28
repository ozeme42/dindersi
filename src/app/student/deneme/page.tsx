'use client';

import { Suspense, useState, useEffect, useCallback } from 'react';
import { Card } from '@/components/ui/card';
import {
    Dialog,
    DialogContent,
    DialogHeader,
    DialogTitle,
} from "@/components/ui/dialog"
import {
    Table,
    TableBody,
    TableCell,
    TableHead,
    TableHeader,
    TableRow,
} from "@/components/ui/table"
import { Button } from '@/components/ui/button';
import { Loader2, ArrowRight, Play, Trophy, Calendar, Clock, FileText, AlertTriangle, CheckCircle2, Medal, Timer, GraduationCap, Zap, Award } from 'lucide-react';
import { useAuth } from '@/context/auth-context';
import Link from 'next/link';
import { getStudentExams } from './actions';
import { getAssignmentDetails } from '@/app/teacher/assignments/[assignmentId]/actions';
import { format, formatDistanceToNow, isFuture, isPast } from 'date-fns';
import { tr } from 'date-fns/locale';
import { cn } from '@/lib/utils';
import { UserAvatar } from '@/components/user-avatar';

// --- LİDERLİK TABLOSU ---
function LeaderboardDialog({ assignment }: { assignment: any }) {
    const [leaderboard, setLeaderboard] = useState<any[]>([]);
    const [isLoading, setIsLoading] = useState(false);

    useEffect(() => {
        if (assignment?.id) {
            const fetchLeaderboard = async () => {
                setIsLoading(true);
                const result = await getAssignmentDetails(assignment.id);
                if (result.success && result.data) {
                    const sorted = result.data.studentProgress
                        .filter(p => p.scoreEvent !== null)
                        .sort((a, b) => (b.scoreEvent?.points ?? 0) - (a.scoreEvent?.points ?? 0));
                    setLeaderboard(sorted);
                }
                setIsLoading(false);
            };
            fetchLeaderboard();
        }
    }, [assignment]);

    return (
        <DialogContent className="bg-slate-900 border-white/10 text-slate-100 sm:max-w-md">
            <DialogHeader className="pr-8">
                <DialogTitle className="flex items-center justify-between gap-2 text-lg sm:text-xl font-bold min-w-0">
                     <span className="flex items-center gap-2 shrink-0">
                         <Trophy className="h-5 w-5 text-amber-500" />
                         <span>Sıralama</span>
                     </span>
                     <span className="text-slate-400 text-xs sm:text-sm font-normal truncate min-w-0">{assignment?.title}</span>
                </DialogTitle>
            </DialogHeader>
            <div className="max-h-[60vh] overflow-y-auto pr-1">
                {isLoading ? (
                    <div className="flex justify-center items-center h-40">
                        <Loader2 className="h-8 w-8 animate-spin text-cyan-500" />
                    </div>
                ) : (
                    <Table>
                        <TableHeader>
                            <TableRow className="border-white/10 hover:bg-white/5">
                                <TableHead className="text-slate-400 w-10 px-2 sm:px-4 text-center">#</TableHead>
                                <TableHead className="text-slate-400 px-2 sm:px-4">Öğrenci</TableHead>
                                <TableHead className="text-right text-slate-400 px-2 sm:px-4">Puan</TableHead>
                            </TableRow>
                        </TableHeader>
                        <TableBody>
                            {leaderboard.length > 0 ? leaderboard.map((entry, index) => (
                                <TableRow key={entry.student.uid} className="border-white/10 hover:bg-white/5 transition-colors">
                                    <TableCell className="font-bold text-center text-slate-500 px-2 py-2.5 sm:p-4">
                                        {index === 0 ? <Medal className="h-5 w-5 text-yellow-500 mx-auto" /> : 
                                         index === 1 ? <Medal className="h-5 w-5 text-slate-300 mx-auto" /> : 
                                         index === 2 ? <Medal className="h-5 w-5 text-amber-700 mx-auto" /> : 
                                         index + 1}
                                    </TableCell>
                                    <TableCell className="px-2 py-2.5 sm:p-4 max-w-[160px] sm:max-w-none">
                                        <div className="flex items-center gap-2 sm:gap-3 min-w-0">
                                            <UserAvatar user={entry.student} className="h-7 w-7 sm:h-8 sm:w-8 border border-white/10 shrink-0"/>
                                            <span className="font-medium text-slate-200 truncate text-sm">{entry.student.displayName}</span>
                                        </div>
                                    </TableCell>
                                    <TableCell className="text-right font-bold text-cyan-400 px-2 py-2.5 sm:p-4 tabular-nums">{entry.scoreEvent.points}</TableCell>
                                </TableRow>
                            )) : (
                                <TableRow className="border-white/10">
                                    <TableCell colSpan={3} className="text-center text-slate-500 py-8">Henüz katılım yok.</TableCell>
                                </TableRow>
                            )}
                        </TableBody>
                    </Table>
                )}
            </div>
        </DialogContent>
    );
}

// --- SINAV KARTI ---
function IntroCard({ assignment }: { assignment: any }) {
  const isSolved = !!assignment.solvedEvent;
  const canStart = !assignment.startDate || !isFuture(new Date(assignment.startDate));
  const isLate = assignment.dueDate && isPast(new Date(assignment.dueDate));
  const [isLeaderboardOpen, setIsLeaderboardOpen] = useState(false);

  const sortedThresholds = [...(assignment.rewardThresholds || [])].sort((a, b) => a.rate - b.rate);

  return (
      <div className="group relative w-full h-full flex flex-col rounded-3xl bg-slate-900/80 border border-white/10 backdrop-blur-md overflow-hidden hover:border-cyan-500/30 transition-all duration-300 hover:-translate-y-1 shadow-2xl">
          <div className="absolute top-0 right-0 w-64 h-64 bg-indigo-500/10 rounded-full blur-[80px] -translate-y-1/2 translate-x-1/2 group-hover:bg-cyan-500/10 transition-colors" />

          <div className="relative p-4 sm:p-6 pb-3 sm:pb-4 border-b border-white/5 flex flex-col sm:flex-row gap-4 justify-between items-start">
             <div className="flex gap-3 sm:gap-4 min-w-0 w-full">
                 <div className="h-12 w-12 sm:h-14 sm:w-14 rounded-2xl bg-gradient-to-br from-indigo-500/20 to-violet-500/20 border border-indigo-500/30 flex items-center justify-center shrink-0">
                    <FileText className="h-6 w-6 sm:h-7 sm:w-7 text-indigo-400" />
                 </div>
                 <div className="min-w-0 flex-1">
                     <div className="flex flex-wrap items-center gap-1.5 sm:gap-2 mb-1.5">
                        <span className="px-2 py-0.5 rounded text-[10px] font-bold uppercase tracking-wider bg-indigo-500/20 text-indigo-300 border border-indigo-500/20 max-w-full truncate">
                            {assignment.courseName}
                        </span>
                        {isSolved ? (
                            <span className="px-2 py-0.5 rounded text-[10px] font-bold uppercase tracking-wider bg-emerald-500/20 text-emerald-300 border border-emerald-500/20 flex items-center gap-1">
                                <CheckCircle2 className="h-3 w-3" /> Tamamlandı
                            </span>
                        ) : isLate ? (
                             <span className="px-2 py-0.5 rounded text-[10px] font-bold uppercase tracking-wider bg-red-500/20 text-red-400 border border-red-500/20 flex items-center gap-1">
                                <AlertTriangle className="h-3 w-3" /> Süre Doldu
                            </span>
                        ) : !canStart ? (
                             <span className="px-2 py-0.5 rounded text-[10px] font-bold uppercase tracking-wider bg-amber-500/20 text-amber-300 border border-amber-500/20 flex items-center gap-1">
                                <Clock className="h-3 w-3" /> Bekleniyor
                            </span>
                        ) : (
                             <span className="px-2 py-0.5 rounded text-[10px] font-bold uppercase tracking-wider bg-cyan-500/20 text-cyan-300 border border-cyan-500/20 flex items-center gap-1">
                                <Play className="h-3 w-3" /> Aktif
                            </span>
                        )}
                     </div>
                     <h3 className="text-lg sm:text-xl font-bold text-white leading-tight break-words">{assignment.title}</h3>
                 </div>
             </div>
          </div>

          <div className="p-4 sm:p-6 pt-3 sm:pt-4 space-y-4 sm:space-y-6 flex-1 flex flex-col">
              <div className="grid grid-cols-2 sm:grid-cols-3 gap-2.5 sm:gap-3">
                  <div className="bg-slate-950/50 p-3 rounded-xl border border-white/5 flex flex-col items-center justify-center text-center">
                      <div className="text-slate-500 text-[10px] font-bold uppercase mb-1 flex items-center gap-1"><FileText className="h-3 w-3"/> Soru</div>
                      <div className="text-slate-200 font-bold text-lg">{assignment.questionIds?.length || 0}</div>
                  </div>
                  <div className="bg-slate-950/50 p-3 rounded-xl border border-white/5 flex flex-col items-center justify-center text-center">
                      <div className="text-slate-500 text-[10px] font-bold uppercase mb-1 flex items-center gap-1"><Timer className="h-3 w-3"/> Süre</div>
                      <div className="text-slate-200 font-bold text-lg">{assignment.duration || assignment.questionIds?.length || 0} dk</div>
                  </div>
                  <div className="col-span-2 sm:col-span-1 bg-slate-950/50 p-3 rounded-xl border border-white/5 flex flex-col items-center justify-center text-center">
                       {assignment.dueDate ? (
                           <>
                                <div className="text-slate-500 text-[10px] font-bold uppercase mb-1 flex items-center gap-1"><Calendar className="h-3 w-3"/> Bitiş</div>
                                <div className={cn("font-bold text-sm", isPast(new Date(assignment.dueDate)) ? "text-red-400" : "text-emerald-400")}>
                                     {isPast(new Date(assignment.dueDate)) ? 'Süre Doldu' : formatDistanceToNow(new Date(assignment.dueDate), { addSuffix: true, locale: tr })}
                                </div>
                           </>
                       ) : (
                           <div className="text-slate-500 text-xs">Süresiz</div>
                       )}
                  </div>
              </div>

              {/* Ödül baremleri sadece süre geçmediyse gösterilir */}
              {sortedThresholds.length > 0 && !isSolved && !isLate && (
                <div className="relative p-3.5 sm:p-4 rounded-2xl bg-gradient-to-br from-amber-500/10 to-orange-500/5 border border-amber-500/20 overflow-hidden group/reward">
                    <div className="flex items-center gap-2 mb-2.5 sm:mb-3">
                        <Zap className="h-4 w-4 text-amber-400 fill-amber-400 animate-pulse" />
                        <span className="text-xs font-black text-amber-200 uppercase tracking-widest">Başarı Ödülleri</span>
                    </div>
                    <div className="flex flex-wrap gap-2">
                        {sortedThresholds.map((threshold, idx) => (
                            <div key={idx} className="flex flex-col items-center bg-slate-950/60 border border-white/5 px-3 py-1.5 sm:px-4 sm:py-2 rounded-xl transition-all hover:border-amber-500/40">
                                <span className="text-[10px] font-bold text-slate-500 uppercase leading-none mb-1">%{threshold.rate}</span>
                                <span className="text-xs sm:text-sm font-black text-amber-400">+{threshold.points} XP</span>
                            </div>
                        ))}
                    </div>
                    <Award className="absolute -right-2 -bottom-2 h-16 w-16 text-amber-500/10 rotate-12 group-hover/reward:scale-110 transition-transform" />
                </div>
              )}

              <div className="pt-2 mt-auto">
                {isSolved ? (
                   <Dialog open={isLeaderboardOpen} onOpenChange={setIsLeaderboardOpen}>
                        <div className="flex flex-col gap-3">
                             <div className="bg-gradient-to-r from-amber-500/10 to-transparent border border-amber-500/20 rounded-xl p-3.5 sm:p-4 flex items-center justify-between cursor-pointer hover:bg-amber-500/20 transition-colors group/rank" onClick={() => setIsLeaderboardOpen(true)}>
                                 <div className="flex items-center gap-3">
                                     <div className="p-2 bg-amber-500/20 rounded-lg text-amber-400"><Trophy className="h-5 w-5" /></div>
                                     <div>
                                         <div className="text-xs text-amber-200/70 font-bold uppercase">Sıralaman</div>
                                         <div className="text-white font-bold text-lg">#{assignment.rank} <span className="text-slate-500 text-sm font-normal">/ {assignment.totalParticipants}</span></div>
                                     </div>
                                 </div>
                                 <ArrowRight className="h-5 w-5 text-amber-500 opacity-50 group-hover/rank:opacity-100 group-hover/rank:translate-x-1 transition-all" />
                             </div>
                             <Button asChild className="w-full bg-slate-800 text-white hover:bg-slate-700 border border-white/10 h-12 rounded-xl font-bold">
                               <Link href={`/student/deneme/sonuc/${assignment.id}`}>Sonuçları İncele <FileText className="ml-2 h-4 w-4 opacity-70"/></Link>
                             </Button>
                        </div>
                        <LeaderboardDialog assignment={assignment} />
                   </Dialog>
                ) : (
                   <Button asChild size="lg" disabled={!canStart} className={cn(
                       "w-full relative h-auto min-h-[3.25rem] sm:min-h-[3.5rem] py-3 px-4 sm:px-6 rounded-xl font-bold text-sm sm:text-lg tracking-wide shadow-lg transition-all transform hover:scale-[1.02] whitespace-normal text-center",
                       canStart 
                        ? (isLate ? "bg-slate-700 hover:bg-slate-600 text-white" : "bg-gradient-to-r from-cyan-600 to-blue-600 hover:from-cyan-500 hover:to-blue-500 text-white shadow-cyan-900/20 hover:shadow-cyan-500/40 border border-cyan-400/20")
                        : "bg-slate-800 text-slate-500 cursor-not-allowed border border-white/5"
                   )}>
                     <Link href={canStart ? `/student/deneme/coz?assignmentId=${assignment.id}&assignmentTitle=${encodeURIComponent(assignment.title)}&questionIds=${assignment.questionIds?.join(',')}&duration=${assignment.duration || assignment.questionIds?.length || 0}` : '#'}>
                         <div className="flex items-center justify-center gap-2">
                             {canStart ? (isLate ? <>SINAVI ÇÖZ (BONUS YOK) <ArrowRight className="h-5 w-5 shrink-0" /></> : <>SINAVA BAŞLA <Play className="h-5 w-5 fill-current shrink-0" /></>) : (<><Clock className="h-5 w-5 shrink-0" /> <span>{format(new Date(assignment.startDate), 'd MMM HH:mm', { locale: tr })}</span></>)}
                         </div>
                     </Link>
                   </Button>
                )}
              </div>
          </div>
      </div>
  )
}

function DenemeSinaviPage() {
  const { user, loading: authLoading } = useAuth();
  const [assignments, setAssignments] = useState<any[]>([]);
  const [isLoading, setIsLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  const fetchAssignments = useCallback(async () => {
    if (!user) return;
    setIsLoading(true);
    const result = await getStudentExams(user.uid);
    if (result.success && result.data) {
      setAssignments(result.data);
    } else {
      setError(result.error || "Denemeler yüklenemedi.");
    }
    setIsLoading(false);
  }, [user]);

  useEffect(() => {
    if (!authLoading) {
      fetchAssignments();
    }
  }, [authLoading, fetchAssignments]);

  if (isLoading || authLoading) {
    return <div className="flex h-screen w-full items-center justify-center bg-slate-950"><Loader2 className="h-12 w-12 animate-spin text-cyan-500" /></div>;
  }

   if (error) {
        return (
            <div className="flex h-screen items-center justify-center p-4 bg-slate-950">
                <div className="bg-slate-900 p-6 rounded-2xl border border-red-500/30 text-center max-w-md">
                    <AlertTriangle className="h-10 w-10 text-red-500 mx-auto mb-4" />
                    <h3 className="text-white font-bold text-lg mb-2">Hata</h3>
                    <p className="text-slate-400">{error}</p>
                </div>
            </div>
        );
    }

  return (
    <div className="min-h-[100dvh] bg-slate-950 relative overflow-x-hidden">
        <div className="fixed inset-0 pointer-events-none z-0">
            <div className="absolute top-[-10%] left-[-10%] w-[500px] h-[500px] bg-indigo-600/10 rounded-full blur-[100px]" />
            <div className="absolute bottom-[-10%] right-[-10%] w-[400px] h-[400px] bg-cyan-600/10 rounded-full blur-[100px]" />
        </div>

        <div className="max-w-7xl mx-auto p-4 sm:p-6 md:p-8 pb-28 md:pb-12 relative z-10">
          {/* Modern Hero Header */}
          <div className="relative rounded-3xl sm:rounded-[2rem] p-4 sm:p-6 md:p-8 mb-6 md:mb-12 bg-gradient-to-r from-blue-950/60 via-slate-900/80 to-indigo-950/60 border border-blue-500/20 backdrop-blur-2xl shadow-2xl overflow-hidden">
            <div className="absolute top-0 right-0 w-96 h-96 bg-blue-500/10 rounded-full blur-[100px] pointer-events-none" />
            <div className="absolute bottom-0 left-1/3 w-64 h-64 bg-cyan-500/10 rounded-full blur-[80px] pointer-events-none" />
            <div className="absolute top-0 left-0 right-0 h-px bg-gradient-to-r from-transparent via-cyan-400/40 to-transparent" />
            
            <div className="relative z-10 flex flex-col lg:flex-row lg:items-center justify-between gap-5 sm:gap-6">
                <div className="space-y-2.5 sm:space-y-3 min-w-0">
                    <div className="flex items-center gap-3 flex-wrap">
                        <div className="w-10 h-10 sm:w-12 sm:h-12 rounded-2xl bg-gradient-to-br from-blue-500 to-indigo-600 flex items-center justify-center shadow-lg shadow-blue-500/30 text-white shrink-0">
                            <GraduationCap className="w-5 h-5 sm:w-6 sm:h-6" />
                        </div>
                        <div className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full bg-blue-500/15 border border-blue-400/30 text-blue-300 text-[11px] font-black uppercase tracking-widest">
                            <FileText className="w-3 h-3" /> Sınav Merkezi
                        </div>
                    </div>
                    <h1 className="text-2xl sm:text-3xl md:text-5xl font-black text-white tracking-tight leading-tight">
                        Deneme <span className="text-transparent bg-clip-text bg-gradient-to-r from-cyan-400 via-blue-300 to-indigo-400">Sınavları</span>
                    </h1>
                    <p className="text-slate-300/80 text-sm md:text-base max-w-2xl font-medium leading-relaxed">
                        Öğretmenlerin tarafından atanan sınavları çöz, süre dolmadan testini tamamlayarak ekstra bonus XP ve başarı dereceleri kazan!
                    </p>
                </div>

                <div className="grid grid-cols-2 sm:flex sm:flex-nowrap gap-2.5 sm:gap-3 shrink-0 w-full lg:w-auto">
                    <div className="bg-black/40 border border-white/10 rounded-2xl p-3 sm:p-4 min-w-0 sm:min-w-[110px] flex flex-col items-center justify-center text-center backdrop-blur-md">
                        <FileText className="w-5 h-5 text-cyan-400 mb-1" />
                        <span className="text-lg sm:text-xl md:text-2xl font-black text-white tabular-nums">{assignments.length}</span>
                        <span className="text-[10px] font-bold text-slate-400 uppercase tracking-wider">Toplam Sınav</span>
                    </div>
                    <div className="bg-black/40 border border-white/10 rounded-2xl p-3 sm:p-4 min-w-0 sm:min-w-[110px] flex flex-col items-center justify-center text-center backdrop-blur-md">
                        <CheckCircle2 className="w-5 h-5 text-emerald-400 mb-1" />
                        <span className="text-lg sm:text-xl md:text-2xl font-black text-emerald-400 tabular-nums">{assignments.filter(a => a.isSolved).length}</span>
                        <span className="text-[10px] font-bold text-slate-400 uppercase tracking-wider">Tamamlanan</span>
                    </div>
                </div>
            </div>
          </div>

          <div className="grid grid-cols-1 lg:grid-cols-2 gap-6 md:gap-8 w-full">
               {assignments.length > 0 ? (
                   assignments.map(assignment => <IntroCard key={assignment.id} assignment={assignment} />)
               ) : (
                   <div className="col-span-full text-center py-16 px-6 rounded-3xl bg-slate-900/50 border border-dashed border-white/10 max-w-lg mx-auto w-full">
                       <FileText className="h-12 w-12 text-slate-600 mx-auto mb-4" />
                       <p className="text-slate-400 font-medium">Aktif bir deneme sınavı bulunmuyor.</p>
                   </div>
               )}
          </div>
        </div>
    </div>
  );
}

// KRİTİK: Next.js App Router sayfanın bir default export içermesini bekler.
export default function Page() {
    return (
        <Suspense fallback={<div className="flex h-screen w-full items-center justify-center bg-slate-950"><Loader2 className="h-12 w-12 animate-spin text-cyan-500" /></div>}>
            <DenemeSinaviPage />
        </Suspense>
    );
}