'use client';

import { Suspense, useState, useEffect, useCallback } from 'react';
import {
    Dialog,
    DialogContent,
    DialogHeader,
    DialogTitle,
} from "@/components/ui/dialog";
import {
    Table,
    TableBody,
    TableCell,
    TableHead,
    TableHeader,
    TableRow,
} from "@/components/ui/table";
import { Button } from '@/components/ui/button';
import { Loader2, ArrowRight, Play, Trophy, Calendar, Clock, FileText, AlertTriangle, CheckCircle2, Medal, Timer, GraduationCap, Zap, Award, ChevronLeft } from 'lucide-react';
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
        <DialogContent className="bg-white border-2 border-slate-200 text-slate-900 sm:max-w-md rounded-3xl">
            <DialogHeader className="pr-8">
                <DialogTitle className="flex items-center justify-between gap-2 text-lg sm:text-xl font-headline font-black min-w-0 text-slate-900">
                     <span className="flex items-center gap-2 shrink-0">
                         <Trophy className="h-5 w-5 text-amber-500" />
                         <span>Sıralama</span>
                     </span>
                     <span className="text-slate-500 text-xs sm:text-sm font-semibold truncate min-w-0">{assignment?.title}</span>
                </DialogTitle>
            </DialogHeader>
            <div className="max-h-[60vh] overflow-y-auto pr-1">
                {isLoading ? (
                    <div className="flex justify-center items-center h-40">
                        <Loader2 className="h-8 w-8 animate-spin text-violet-500" />
                    </div>
                ) : (
                    <Table>
                        <TableHeader>
                            <TableRow className="border-slate-100 hover:bg-slate-50">
                                <TableHead className="text-slate-500 font-bold w-10 px-2 sm:px-4 text-center">#</TableHead>
                                <TableHead className="text-slate-500 font-bold px-2 sm:px-4">Öğrenci</TableHead>
                                <TableHead className="text-right text-slate-500 font-bold px-2 sm:px-4">Puan</TableHead>
                            </TableRow>
                        </TableHeader>
                        <TableBody>
                            {leaderboard.length > 0 ? leaderboard.map((entry, index) => (
                                <TableRow key={entry.student.uid} className="border-slate-100 hover:bg-slate-50/80 transition-colors">
                                    <TableCell className="font-bold text-center text-slate-500 px-2 py-2.5 sm:p-4">
                                        {index === 0 ? <Medal className="h-5 w-5 text-amber-500 mx-auto" /> :
                                         index === 1 ? <Medal className="h-5 w-5 text-slate-400 mx-auto" /> :
                                         index === 2 ? <Medal className="h-5 w-5 text-orange-500 mx-auto" /> :
                                         index + 1}
                                    </TableCell>
                                    <TableCell className="px-2 py-2.5 sm:p-4 max-w-[160px] sm:max-w-none">
                                        <div className="flex items-center gap-2 sm:gap-3 min-w-0">
                                            <UserAvatar user={entry.student} className="h-7 w-7 sm:h-8 sm:w-8 border border-slate-200 shrink-0"/>
                                            <span className="font-bold text-slate-900 truncate text-sm">{entry.student.displayName}</span>
                                        </div>
                                    </TableCell>
                                    <TableCell className="text-right font-black text-violet-600 px-2 py-2.5 sm:p-4 tabular-nums">{entry.scoreEvent.points}</TableCell>
                                </TableRow>
                            )) : (
                                <TableRow className="border-slate-100">
                                    <TableCell colSpan={3} className="text-center text-slate-500 py-8 font-medium">Henüz katılım yok.</TableCell>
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
      <div className="group relative w-full h-full flex flex-col rounded-3xl bg-white border-2 border-slate-200/90 border-b-[5px] border-b-slate-300/80 overflow-hidden hover:border-violet-300 transition-all duration-200 hover:-translate-y-0.5 shadow-sm">
          <div className="p-4 sm:p-6 pb-3 sm:pb-4 border-b border-slate-100 flex flex-col sm:flex-row gap-4 justify-between items-start">
             <div className="flex gap-3 sm:gap-4 min-w-0 w-full">
                 <div className="h-12 w-12 sm:h-14 sm:w-14 rounded-2xl bg-gradient-to-br from-violet-500 to-purple-600 text-white shadow-md shadow-purple-500/20 flex items-center justify-center shrink-0">
                    <FileText className="h-6 w-6 sm:h-7 sm:w-7" />
                 </div>
                 <div className="min-w-0 flex-1">
                     <div className="flex flex-wrap items-center gap-1.5 sm:gap-2 mb-1.5">
                        <span className="px-2.5 py-0.5 rounded-lg text-[10px] font-extrabold uppercase tracking-wider bg-indigo-50 text-indigo-700 border border-indigo-200 max-w-full truncate">
                            {assignment.courseName}
                        </span>
                        {isSolved ? (
                            <span className="px-2.5 py-0.5 rounded-lg text-[10px] font-extrabold uppercase tracking-wider bg-emerald-50 text-emerald-700 border border-emerald-200 flex items-center gap-1">
                                <CheckCircle2 className="h-3 w-3" /> Tamamlandı
                            </span>
                        ) : isLate ? (
                             <span className="px-2.5 py-0.5 rounded-lg text-[10px] font-extrabold uppercase tracking-wider bg-rose-50 text-rose-700 border border-rose-200 flex items-center gap-1">
                                <AlertTriangle className="h-3 w-3" /> Süre Doldu
                            </span>
                        ) : !canStart ? (
                             <span className="px-2.5 py-0.5 rounded-lg text-[10px] font-extrabold uppercase tracking-wider bg-amber-50 text-amber-700 border border-amber-200 flex items-center gap-1">
                                <Clock className="h-3 w-3" /> Bekleniyor
                            </span>
                        ) : (
                             <span className="px-2.5 py-0.5 rounded-lg text-[10px] font-extrabold uppercase tracking-wider bg-sky-50 text-sky-700 border border-sky-200 flex items-center gap-1">
                                <Play className="h-3 w-3 fill-current" /> Aktif
                            </span>
                        )}
                     </div>
                     <h3 className="text-lg sm:text-xl font-headline font-black text-slate-900 leading-tight break-words">{assignment.title}</h3>
                 </div>
             </div>
          </div>

          <div className="p-4 sm:p-6 pt-3 sm:pt-4 space-y-4 flex-1 flex flex-col">
              <div className="grid grid-cols-2 sm:grid-cols-3 gap-2.5">
                  <div className="bg-slate-50 p-3 rounded-2xl border border-slate-200/80 flex flex-col items-center justify-center text-center">
                      <div className="text-slate-500 text-[10px] font-extrabold uppercase mb-1 flex items-center gap-1"><FileText className="h-3 w-3 text-sky-500"/> Soru</div>
                      <div className="text-slate-900 font-black text-lg tabular-nums">{assignment.questionIds?.length || 0}</div>
                  </div>
                  <div className="bg-slate-50 p-3 rounded-2xl border border-slate-200/80 flex flex-col items-center justify-center text-center">
                      <div className="text-slate-500 text-[10px] font-extrabold uppercase mb-1 flex items-center gap-1"><Timer className="h-3 w-3 text-violet-500"/> Süre</div>
                      <div className="text-slate-900 font-black text-lg tabular-nums">{assignment.duration || assignment.questionIds?.length || 0} dk</div>
                  </div>
                  <div className="col-span-2 sm:col-span-1 bg-slate-50 p-3 rounded-2xl border border-slate-200/80 flex flex-col items-center justify-center text-center">
                       {assignment.dueDate ? (
                           <>
                                <div className="text-slate-500 text-[10px] font-extrabold uppercase mb-1 flex items-center gap-1"><Calendar className="h-3 w-3 text-emerald-500"/> Bitiş</div>
                                <div className={cn("font-extrabold text-sm", isPast(new Date(assignment.dueDate)) ? "text-rose-600" : "text-emerald-600")}>
                                     {isPast(new Date(assignment.dueDate)) ? 'Süre Doldu' : formatDistanceToNow(new Date(assignment.dueDate), { addSuffix: true, locale: tr })}
                                </div>
                           </>
                       ) : (
                           <div className="text-slate-500 text-xs font-bold">Süresiz</div>
                       )}
                  </div>
              </div>

              {sortedThresholds.length > 0 && !isSolved && !isLate && (
                <div className="relative p-3.5 sm:p-4 rounded-2xl bg-amber-50/90 border-2 border-amber-200 overflow-hidden">
                    <div className="flex items-center gap-2 mb-2.5">
                        <Zap className="h-4 w-4 text-amber-500 fill-amber-400" />
                        <span className="text-xs font-black text-amber-900 uppercase tracking-wider">Başarı Ödülleri</span>
                    </div>
                    <div className="flex flex-wrap gap-2">
                        {sortedThresholds.map((threshold, idx) => (
                            <div key={idx} className="flex flex-col items-center bg-white border border-amber-200 px-3 py-1.5 rounded-xl shadow-sm">
                                <span className="text-[10px] font-extrabold text-slate-500 uppercase leading-none mb-1">%{threshold.rate}</span>
                                <span className="text-xs sm:text-sm font-black text-amber-700 tabular-nums">+{threshold.points} XP</span>
                            </div>
                        ))}
                    </div>
                    <Award className="absolute -right-2 -bottom-2 h-14 w-14 text-amber-300/40 rotate-12 pointer-events-none" />
                </div>
              )}

              <div className="pt-1 mt-auto">
                {isSolved ? (
                   <Dialog open={isLeaderboardOpen} onOpenChange={setIsLeaderboardOpen}>
                        <div className="flex flex-col gap-2.5">
                             <div className="bg-amber-50 border-2 border-amber-200 rounded-2xl p-3.5 flex items-center justify-between cursor-pointer hover:bg-amber-100/70 transition-colors group/rank" onClick={() => setIsLeaderboardOpen(true)}>
                                 <div className="flex items-center gap-3">
                                     <div className="p-2 bg-amber-400 rounded-xl text-white shadow-sm"><Trophy className="h-5 w-5" /></div>
                                     <div>
                                         <div className="text-[11px] text-amber-700 font-extrabold uppercase">Sıralaman</div>
                                         <div className="text-slate-900 font-black text-lg tabular-nums">#{assignment.rank} <span className="text-slate-500 text-sm font-bold">/ {assignment.totalParticipants}</span></div>
                                     </div>
                                 </div>
                                 <ArrowRight className="h-5 w-5 text-amber-600 group-hover/rank:translate-x-0.5 transition-transform" />
                             </div>
                             <Button asChild variant="outline" className="w-full bg-white text-slate-800 hover:bg-slate-50 border-2 border-slate-200 border-b-[4px] border-b-slate-300 h-11 rounded-2xl font-extrabold">
                               <Link href={`/student/deneme/sonuc/${assignment.id}`}>Sonuçları İncele <FileText className="ml-2 h-4 w-4 text-violet-500"/></Link>
                             </Button>
                        </div>
                        <LeaderboardDialog assignment={assignment} />
                   </Dialog>
                ) : (
                   <Button asChild size="lg" disabled={!canStart} className={cn(
                       "w-full relative h-auto min-h-[3rem] py-3 px-4 sm:px-6 rounded-2xl font-black text-sm sm:text-base tracking-wide border-b-[4px] transition-all active:translate-y-[1px] whitespace-normal text-center",
                       canStart
                        ? (isLate ? "bg-slate-600 hover:bg-slate-700 border-slate-800 text-white" : "bg-gradient-to-r from-violet-500 to-purple-600 hover:brightness-105 border-purple-800/70 text-white shadow-md")
                        : "bg-slate-200 text-slate-500 cursor-not-allowed border-slate-300"
                   )}>
                     <Link href={canStart ? `/student/deneme/coz?assignmentId=${assignment.id}&assignmentTitle=${encodeURIComponent(assignment.title)}&questionIds=${assignment.questionIds?.join(',')}&duration=${assignment.duration || assignment.questionIds?.length || 0}` : '#'}>
                         <div className="flex items-center justify-center gap-2">
                             {canStart ? (isLate ? <>SINAVI ÇÖZ (BONUS YOK) <ArrowRight className="h-4 w-4 shrink-0" /></> : <>SINAVA BAŞLA <Play className="h-4 w-4 fill-current shrink-0" /></>) : (<><Clock className="h-4 w-4 shrink-0" /> <span>{format(new Date(assignment.startDate), 'd MMM HH:mm', { locale: tr })}</span></>)}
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
    return (
        <div className="flex h-[100dvh] w-full items-center justify-center bg-[#f2f7ff]">
            <div className="w-14 h-14 rounded-2xl bg-gradient-to-br from-violet-500 to-purple-600 flex items-center justify-center shadow-lg">
                <Loader2 className="h-6 w-6 animate-spin text-white" />
            </div>
        </div>
    );
  }

   if (error) {
        return (
            <div className="flex h-[100dvh] items-center justify-center p-4 bg-[#f2f7ff]">
                <div className="bg-white p-6 rounded-3xl border-2 border-rose-200 border-b-[4px] border-b-rose-300 text-center max-w-md shadow-sm">
                    <AlertTriangle className="h-10 w-10 text-rose-500 mx-auto mb-3" />
                    <h3 className="text-slate-900 font-black text-lg mb-1">Hata</h3>
                    <p className="text-slate-600 font-medium">{error}</p>
                </div>
            </div>
        );
    }

  return (
    <div className="min-h-[100dvh] bg-gradient-to-b from-[#eff6ff] via-[#f7faff] to-[#eef2ff] text-slate-900 relative overflow-x-hidden font-sans">
        <div className="fixed inset-0 pointer-events-none z-0 overflow-hidden">
            <div className="absolute -top-36 left-1/4 w-[480px] h-[340px] bg-violet-200/40 rounded-full blur-[110px]" />
            <div className="absolute bottom-0 right-1/4 w-[380px] h-[320px] bg-sky-200/35 rounded-full blur-[100px]" />
        </div>

        <div className="max-w-6xl mx-auto px-3.5 sm:px-6 lg:px-8 pt-4 sm:pt-6 pb-28 md:pb-12 space-y-5 sm:space-y-6 relative z-10">
          {/* Mobil Üst Başlık */}
          <div className="flex items-center gap-3 md:hidden">
              <Button asChild variant="outline" size="icon" className="w-10 h-10 rounded-xl bg-white border-2 border-slate-200 border-b-[3px] border-b-slate-300 text-slate-600 shrink-0">
                  <Link href="/student"><ChevronLeft className="w-5 h-5" /></Link>
              </Button>
              <div className="min-w-0">
                  <p className="text-[11px] font-extrabold text-violet-600 uppercase tracking-widest">Sınav Merkezi</p>
                  <h1 className="text-xl font-headline font-black text-slate-900 truncate">Deneme Sınavları</h1>
              </div>
          </div>

          {/* Modern Hero Header */}
          <div className="relative rounded-3xl p-4 sm:p-6 bg-gradient-to-r from-violet-500 via-purple-500 to-indigo-600 border-2 border-purple-300/40 border-b-[5px] border-b-indigo-900/60 shadow-[0_14px_34px_-12px_rgba(124,58,237,0.38)] overflow-hidden text-white">
            <div className="absolute inset-x-0 top-0 h-px bg-gradient-to-r from-transparent via-white/50 to-transparent" />

            <div className="relative z-10 flex flex-col lg:flex-row lg:items-center justify-between gap-4 sm:gap-6">
                <div className="flex items-start sm:items-center gap-3.5 min-w-0">
                    <div className="w-12 h-12 sm:w-14 sm:h-14 rounded-2xl bg-white/20 backdrop-blur-sm border border-white/35 flex items-center justify-center shadow-inner text-white shrink-0">
                        <GraduationCap className="w-6 h-6 sm:w-7 sm:h-7" />
                    </div>
                    <div className="min-w-0">
                        <h2 className="text-lg sm:text-2xl font-headline font-black text-white leading-tight">
                            Deneme Sınavları
                        </h2>
                        <p className="text-purple-50/90 text-xs sm:text-sm max-w-xl font-semibold mt-1">
                            Öğretmenlerinin atadığı sınavları çöz, süre dolmadan bitirerek bonus XP ve dereceler kazan!
                        </p>
                    </div>
                </div>

                <div className="grid grid-cols-2 sm:flex sm:flex-nowrap gap-2.5 sm:gap-3 shrink-0 w-full lg:w-auto">
                    <div className="bg-white/15 backdrop-blur-md border border-white/25 rounded-2xl p-2.5 sm:px-4 sm:py-3 min-w-0 sm:min-w-[115px] flex flex-col items-center justify-center text-center">
                        <FileText className="w-4 h-4 text-white mb-1" />
                        <span className="text-lg sm:text-xl font-black text-white tabular-nums leading-none">{assignments.length}</span>
                        <span className="text-[10px] font-bold text-purple-100 uppercase tracking-wider mt-1">Toplam</span>
                    </div>
                    <div className="bg-white/15 backdrop-blur-md border border-white/25 rounded-2xl p-2.5 sm:px-4 sm:py-3 min-w-0 sm:min-w-[115px] flex flex-col items-center justify-center text-center">
                        <CheckCircle2 className="w-4 h-4 text-emerald-200 mb-1" />
                        <span className="text-lg sm:text-xl font-black text-emerald-200 tabular-nums leading-none">{assignments.filter(a => a.isSolved).length}</span>
                        <span className="text-[10px] font-bold text-purple-100 uppercase tracking-wider mt-1">Biten</span>
                    </div>
                </div>
            </div>
          </div>

          <div className="grid grid-cols-1 lg:grid-cols-2 gap-4 sm:gap-6 w-full">
               {assignments.length > 0 ? (
                   assignments.map(assignment => <IntroCard key={assignment.id} assignment={assignment} />)
               ) : (
                   <div className="col-span-full text-center py-14 px-6 rounded-3xl bg-white border-2 border-dashed border-slate-300 max-w-lg mx-auto w-full">
                       <div className="w-14 h-14 rounded-2xl bg-violet-50 border-2 border-violet-200 flex items-center justify-center mx-auto mb-3">
                           <FileText className="h-7 w-7 text-violet-500" />
                       </div>
                       <p className="text-slate-900 font-extrabold text-base">Aktif deneme sınavı bulunmuyor</p>
                       <p className="text-slate-500 text-xs font-medium mt-1">Öğretmenin yeni bir deneme atadığında burada görünecek.</p>
                   </div>
               )}
          </div>
        </div>
    </div>
  );
}

export default function Page() {
    return (
        <Suspense fallback={<div className="flex h-[100dvh] w-full items-center justify-center bg-[#f2f7ff]"><Loader2 className="h-10 w-10 animate-spin text-violet-500" /></div>}>
            <DenemeSinaviPage />
        </Suspense>
    );
}
