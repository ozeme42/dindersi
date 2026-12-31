'use client';

import { Suspense, useState, useEffect, useMemo } from 'react';
import {
    Dialog,
    DialogClose,
    DialogContent,
    DialogDescription,
    DialogHeader,
    DialogTitle,
} from "@/components/ui/dialog";
import { Button } from '@/components/ui/button';
import {
    Loader2,
    ArrowRight,
    Play,
    Trophy,
    Calendar,
    Clock,
    FileText,
    AlertTriangle,
    CheckCircle2,
    Medal,
    Timer,
    GraduationCap,
    Zap,
    ChevronLeft,
    BookOpen,
    Layers,
    ChevronDown,
    RotateCcw,
    X,
} from 'lucide-react';
import { useAuth } from '@/context/auth-context';
import Link from 'next/link';
import { getStudentExams, getExamLeaderboardAction, type ExamLeaderboardEntry } from './actions';
import { FULL_CORRECT_BONUS, SKILL_POINTS_BY_DIFFICULTY } from '@/lib/deneme-scoring';
import { format, formatDistanceToNow, isFuture, isPast } from 'date-fns';
import { tr } from 'date-fns/locale';
import { cn } from '@/lib/utils';
import { UserAvatar } from '@/components/user-avatar';
import { useCachedAction } from '@/hooks/use-cached-action';

type StatusFilter = 'all' | 'unsolved' | 'solved';

type TopicGroup = {
    key: string;
    name: string;
    exams: any[];
    minOrder: number;
    isManualGroup: boolean;
};

type UnitGroup = {
    key: string;
    name: string;
    exams: any[];
    topics: TopicGroup[];
    minOrder: number;
    isManualGroup: boolean;
};

type CourseGroup = {
    key: string;
    name: string;
    units: UnitGroup[];
};

type UnitBuilder = {
    key: string;
    name: string;
    exams: any[];
    topicsMap: Map<string, TopicGroup>;
    minOrder: number;
    isManualGroup: boolean;
};

type SelectedTopic = {
    unitName: string;
    topic: TopicGroup;
};

// --- DENEME SIRALAMASI (KART İÇİNDE AÇILIR) ---
function ExamRanking({ assignment }: { assignment: any }) {
    const { user } = useAuth();
    const [entries, setEntries] = useState<ExamLeaderboardEntry[] | null>(null);

    useEffect(() => {
        let cancelled = false;
        const fetchLeaderboard = async () => {
            try {
                const result = await getExamLeaderboardAction(assignment.id, user?.uid || '');
                if (!cancelled) setEntries(result.success && result.entries ? result.entries : []);
            } catch (err) {
                console.error('Error fetching leaderboard:', err);
                if (!cancelled) setEntries([]);
            }
        };
        fetchLeaderboard();
        return () => { cancelled = true; };
    }, [assignment.id, user?.uid]);

    if (entries === null) {
        return (
            <div className="flex items-center justify-center py-3">
                <Loader2 className="h-5 w-5 animate-spin text-violet-500" />
            </div>
        );
    }

    if (entries.length === 0) {
        return <p className="py-2 text-center text-xs font-semibold text-slate-400">Henüz katılım yok.</p>;
    }

    const currentEntry = entries.find(entry => entry.isCurrentUser);

    return (
        <div className="space-y-1.5 border-t border-slate-100 pt-3">
            {currentEntry && (
                <div className="flex items-center justify-between rounded-xl border border-violet-200 bg-violet-50 px-2.5 py-2">
                    <span className="text-[11px] font-black text-violet-800">Senin sıralaman</span>
                    <span className="text-xs font-black tabular-nums text-violet-700">
                        #{currentEntry.rank} / {entries.length}
                    </span>
                </div>
            )}
            {entries.map((entry) => (
                <div
                    key={entry.userId}
                    className={cn(
                        "flex items-center gap-2 rounded-xl px-2.5 py-1.5",
                        entry.isCurrentUser ? "bg-violet-50 ring-1 ring-violet-200" : "bg-slate-50"
                    )}
                >
                    <span className="flex h-6 w-6 shrink-0 items-center justify-center text-xs font-black text-slate-500">
                        {entry.rank === 1 ? <Medal className="h-4 w-4 text-amber-500" /> :
                            entry.rank === 2 ? <Medal className="h-4 w-4 text-slate-400" /> :
                                entry.rank === 3 ? <Medal className="h-4 w-4 text-orange-500" /> :
                                    entry.rank}
                    </span>
                    <UserAvatar
                        user={{
                            uid: entry.userId,
                            displayName: entry.displayName,
                            photoURL: entry.photoURL ?? undefined,
                            avatar: entry.avatar ?? undefined,
                            equippedFrameUrl: entry.equippedFrameUrl ?? undefined,
                            equippedBadgeId: entry.equippedBadgeId ?? undefined,
                        }}
                        className="h-6 w-6 border border-slate-200 shrink-0"
                    />
                    <span className="min-w-0 flex-1 truncate text-xs font-bold text-slate-800">
                        {entry.displayName}
                        {entry.isCurrentUser ? ' (Sen)' : ''}
                    </span>
                    <span className="text-xs font-black text-violet-600 tabular-nums">{entry.totalPoints} XP</span>
                </div>
            ))}
        </div>
    );
}

// --- KONU / DENEME YARDIMCILARI ---
function formatDisplayName(raw?: string): string {
    const value = String(raw || '').trim();
    if (!value) return '';
    return value.replace(/^(\d+)\.\s*/, '$1. ');
}

function getTopicKey(assignment: any): string {
    if (!assignment.isAutoExam) return '__manual__';
    return `auto:${assignment.autoExamTopicId || assignment.topicIds?.[0] || assignment.topicName || assignment.title || 'diger'}`;
}

function getTopicName(assignment: any): string {
    if (!assignment.isAutoExam) return 'Öğretmenin Atadığı Denemeler';
    return assignment.topicName || assignment.topicNames?.[0] || 'Konu';
}

function splitTopicTitle(rawName: string): { order: string | null; title: string; shortTitle: string } {
    const formatted = formatDisplayName(rawName);
    const match = formatted.match(/^(\d+)\.\s*(.+)$/);
    const order = match ? match[1] : null;
    const title = match ? match[2].trim() : formatted;
    const shortTitle = title.includes(':') ? title.split(':')[0].trim() : title;
    return { order, title, shortTitle };
}

// --- KONU DAİRESİ ---
function TopicCircle({ topic, onOpen }: { topic: TopicGroup; onOpen: () => void }) {
    const total = topic.exams.length;
    const solvedCount = topic.exams.filter(exam => !!exam.solvedEvent).length;
    const unsolvedCount = total - solvedCount;
    const allSolved = total > 0 && solvedCount === total;
    const { order, title, shortTitle } = splitTopicTitle(topic.name);
    const fullName = formatDisplayName(topic.name);
    const radius = 46;
    const circumference = 2 * Math.PI * radius;
    const progress = total > 0 ? Math.min(1, solvedCount / total) : 0;
    const dashOffset = circumference * (1 - progress);

    return (
        <button
            type="button"
            onClick={onOpen}
            title={fullName}
            className="group flex touch-manipulation flex-col items-center gap-2 rounded-3xl p-1 outline-none transition-transform active:scale-[0.97] focus-visible:ring-4 focus-visible:ring-violet-200"
        >
            <div className="relative flex h-28 w-28 sm:h-32 sm:w-32 items-center justify-center">
                <svg viewBox="0 0 100 100" className="absolute inset-0 h-full w-full -rotate-90">
                    <circle cx="50" cy="50" r={radius} fill="none" stroke="#e2e8f0" strokeWidth="6" />
                    <circle
                        cx="50"
                        cy="50"
                        r={radius}
                        fill="none"
                        stroke={allSolved ? '#10b981' : '#8b5cf6'}
                        strokeWidth="6"
                        strokeLinecap="round"
                        strokeDasharray={circumference}
                        strokeDashoffset={dashOffset}
                        className="transition-all duration-500"
                    />
                </svg>
                <div className={cn(
                    "relative z-10 flex h-[calc(100%-18px)] w-[calc(100%-18px)] flex-col items-center justify-center rounded-full border px-2 text-center shadow-sm transition-all group-hover:scale-[1.03] group-hover:shadow-md",
                    allSolved
                        ? "border-emerald-100 bg-gradient-to-b from-emerald-50 to-white"
                        : "border-slate-100 bg-gradient-to-b from-white to-violet-50/70"
                )}>
                    {order ? (
                        <span className={cn(
                            "mb-1 flex h-5 w-5 shrink-0 items-center justify-center rounded-full text-[10px] font-black text-white shadow-sm",
                            allSolved ? "bg-emerald-500" : "bg-gradient-to-br from-violet-500 to-purple-600"
                        )}>
                            {order}
                        </span>
                    ) : (
                        <BookOpen className={cn("mb-1 h-4 w-4 shrink-0", allSolved ? "text-emerald-500" : "text-violet-500")} />
                    )}
                    <span className="line-clamp-3 text-[9px] font-black leading-[1.15] text-slate-800 sm:text-[10px]">
                        {shortTitle || title}
                    </span>
                    <span className={cn(
                        "mt-1 rounded-full px-1.5 py-0.5 text-[9px] font-black tabular-nums",
                        allSolved ? "bg-emerald-100 text-emerald-700" : "bg-slate-100 text-slate-600"
                    )}>
                        {solvedCount}/{total}
                    </span>
                </div>
            </div>
            <span className={cn(
                "inline-flex max-w-[140px] items-center gap-1 truncate rounded-lg border px-2 py-0.5 text-[10px] font-black",
                allSolved
                    ? "border-emerald-200 bg-emerald-50 text-emerald-700"
                    : "border-sky-200 bg-sky-50 text-sky-700"
            )}>
                {allSolved ? 'Tamamlandı' : `${unsolvedCount} çözülmemiş`}
            </span>
        </button>
    );
}

// --- KONU İÇİNDEKİ DENEME KARTI ---
function TopicExamCard({ assignment, fallbackSetNumber }: { assignment: any; fallbackSetNumber: number }) {
    const isSolved = !!assignment.solvedEvent;
    const canStart = !assignment.startDate || !isFuture(new Date(assignment.startDate));
    const isLate = assignment.dueDate && isPast(new Date(assignment.dueDate));
    const [showRanking, setShowRanking] = useState(false);
    const sortedThresholds = [...(assignment.rewardThresholds || [])].sort((a, b) => a.rate - b.rate);
    const setNumber = Number(assignment.autoExamSetNumber) || fallbackSetNumber;
    const totalPoints = Number((assignment.solvedEvent as any)?.totalPoints ?? assignment.solvedEvent?.points ?? 0);
    const hasRank = typeof assignment.rank === 'number' && Number.isFinite(assignment.rank) && assignment.rank > 0;
    const startHref = `/student/deneme/coz?assignmentId=${assignment.id}&assignmentTitle=${encodeURIComponent(assignment.title)}&questionIds=${assignment.questionIds?.join(',')}&duration=${assignment.duration || assignment.questionIds?.length || 0}`;

    return (
        <div className={cn(
            "relative flex flex-col gap-3 rounded-2xl border-2 border-b-4 bg-white p-3.5 shadow-sm transition-all sm:p-4",
            isSolved
                ? "border-emerald-200/90 border-b-emerald-300/80"
                : "border-slate-200/90 border-b-slate-300/80 hover:border-violet-300"
        )}>
            <div className="flex items-start gap-3">
                <div className={cn(
                    "flex h-11 w-11 shrink-0 items-center justify-center rounded-2xl text-sm font-black text-white shadow-md",
                    isSolved
                        ? "bg-gradient-to-br from-emerald-500 to-teal-600 shadow-emerald-500/20"
                        : "bg-gradient-to-br from-violet-500 to-purple-600 shadow-purple-500/20"
                )}>
                    {isSolved ? <CheckCircle2 className="h-5 w-5" /> : setNumber}
                </div>
                <div className="min-w-0 flex-1">
                    <div className="mb-1.5 flex flex-wrap items-center gap-1.5">
                        <span className="rounded-lg border border-violet-200 bg-violet-50 px-2 py-0.5 text-[10px] font-extrabold uppercase tracking-wider text-violet-700">
                            {setNumber}. Deneme
                        </span>
                        {isSolved ? (
                            <span className="flex items-center gap-1 rounded-lg border border-emerald-200 bg-emerald-50 px-2 py-0.5 text-[10px] font-extrabold uppercase tracking-wider text-emerald-700">
                                <CheckCircle2 className="h-3 w-3" /> Tamamlandı
                            </span>
                        ) : isLate ? (
                            <span className="flex items-center gap-1 rounded-lg border border-rose-200 bg-rose-50 px-2 py-0.5 text-[10px] font-extrabold uppercase tracking-wider text-rose-700">
                                <AlertTriangle className="h-3 w-3" /> Süre Doldu
                            </span>
                        ) : !canStart ? (
                            <span className="flex items-center gap-1 rounded-lg border border-amber-200 bg-amber-50 px-2 py-0.5 text-[10px] font-extrabold uppercase tracking-wider text-amber-700">
                                <Clock className="h-3 w-3" /> Bekleniyor
                            </span>
                        ) : (
                            <span className="flex items-center gap-1 rounded-lg border border-sky-200 bg-sky-50 px-2 py-0.5 text-[10px] font-extrabold uppercase tracking-wider text-sky-700">
                                <Play className="h-3 w-3 fill-current" /> Aktif
                            </span>
                        )}
                    </div>
                    <h4 className="break-words text-sm font-black leading-tight text-slate-900 sm:text-base">{assignment.title}</h4>
                    <p className="mt-1.5 flex flex-wrap items-center gap-x-2.5 gap-y-1 text-[10px] font-bold text-slate-500 sm:text-[11px]">
                        <span className="inline-flex items-center gap-1"><FileText className="h-3 w-3 text-sky-500" /> {assignment.questionIds?.length || 0} soru</span>
                        <span className="inline-flex items-center gap-1"><Timer className="h-3 w-3 text-violet-500" /> {assignment.duration || 20} dk</span>
                        <span className="inline-flex items-center gap-1 text-violet-700"><Zap className="h-3 w-3 fill-violet-200 text-violet-500" /> Kolay {SKILL_POINTS_BY_DIFFICULTY.Kolay} · Orta {SKILL_POINTS_BY_DIFFICULTY.Orta} · Zor {SKILL_POINTS_BY_DIFFICULTY.Zor} XP</span>
                        {assignment.dueDate && (
                            <span className={cn("inline-flex items-center gap-1", isPast(new Date(assignment.dueDate)) ? "text-rose-600" : "text-emerald-600")}>
                                <Calendar className="h-3 w-3" /> {isPast(new Date(assignment.dueDate)) ? 'Süre doldu' : formatDistanceToNow(new Date(assignment.dueDate), { addSuffix: true, locale: tr })}
                            </span>
                        )}
                    </p>
                </div>
            </div>

            {sortedThresholds.length === 0 ? (
                <div className="flex items-start gap-2 rounded-xl border border-violet-200 bg-violet-50/80 px-2.5 py-2">
                    <Zap className="mt-0.5 h-3.5 w-3.5 shrink-0 fill-violet-300 text-violet-500" />
                    <p className="text-[10px] font-bold leading-snug text-violet-800">
                        Tümü doğruysa <span className="font-black">+{FULL_CORRECT_BONUS} XP</span> tam çözüm ödülü · Tek seferlik
                    </p>
                </div>
            ) : (
                <div className="flex flex-wrap items-center gap-1.5">
                    <span className="text-[10px] font-black uppercase tracking-wider text-amber-700">Başarı Ödülleri:</span>
                    {sortedThresholds.map((threshold, idx) => (
                        <span key={idx} className="rounded-lg border border-amber-200 bg-amber-50 px-2 py-0.5 text-[10px] font-black text-amber-800">
                            %{threshold.rate} → +{threshold.points} XP
                        </span>
                    ))}
                </div>
            )}

            {isSolved ? (
                <div className="flex flex-col gap-2">
                    <div className="flex items-center justify-between gap-2 rounded-2xl border-2 border-amber-200 bg-amber-50 p-2.5">
                        <div className="flex items-center gap-2.5">
                            <div className="rounded-xl bg-amber-400 p-1.5 text-white shadow-sm"><Trophy className="h-4 w-4" /></div>
                            <div>
                                <div className="text-[10px] font-extrabold uppercase text-amber-700">
                                    {hasRank ? 'Sıralaman' : 'Toplam Puanın'}
                                </div>
                                <div className="text-sm font-black tabular-nums text-slate-900">
                                    {hasRank ? (
                                        <>
                                            #{assignment.rank} <span className="text-xs font-bold text-slate-500">/ {assignment.totalParticipants || 1}</span>
                                            {totalPoints > 0 && <span className="ml-2 text-violet-600">{totalPoints} XP</span>}
                                        </>
                                    ) : (
                                        <span className="text-violet-600">{totalPoints} XP</span>
                                    )}
                                </div>
                            </div>
                        </div>
                        <button
                            type="button"
                            onClick={() => setShowRanking(prev => !prev)}
                            className="inline-flex h-9 shrink-0 touch-manipulation items-center gap-1 rounded-xl border-2 border-amber-200 bg-white px-2.5 text-[10px] font-black text-amber-700 hover:bg-amber-50"
                        >
                            {showRanking ? 'Gizle' : 'Sıralama'}
                            <ChevronDown className={cn('h-3.5 w-3.5 transition-transform', showRanking && 'rotate-180')} />
                        </button>
                    </div>
                    {showRanking && <ExamRanking assignment={assignment} />}
                    <Button asChild variant="outline" className="h-11 w-full rounded-2xl border-2 border-slate-200 border-b-4 border-b-slate-300 bg-white text-xs font-extrabold text-slate-800 hover:bg-slate-50">
                        <Link href={`/student/deneme/sonuc/${assignment.id}`}>Çözümler ve Sıralama <Trophy className="ml-2 h-4 w-4 text-amber-500" /></Link>
                    </Button>
                </div>
            ) : (
                <Button asChild size="lg" disabled={!canStart} className={cn(
                    "relative h-auto min-h-[2.75rem] w-full touch-manipulation whitespace-normal rounded-2xl border-b-4 px-4 py-2.5 text-center text-sm font-black tracking-wide transition-all active:translate-y-[1px]",
                    canStart
                        ? (isLate ? "border-slate-800 bg-slate-600 text-white hover:bg-slate-700" : "border-purple-800/70 bg-gradient-to-r from-violet-500 to-purple-600 text-white shadow-md hover:brightness-105")
                        : "cursor-not-allowed border-slate-300 bg-slate-200 text-slate-500"
                )}>
                    <Link href={canStart ? startHref : '#'}>
                        <div className="flex items-center justify-center gap-2">
                            {canStart ? (isLate ? <>SINAVI ÇÖZ <ArrowRight className="h-4 w-4 shrink-0" /></> : <>DENEMEYE BAŞLA <Play className="h-4 w-4 shrink-0 fill-current" /></>) : (<><Clock className="h-4 w-4 shrink-0" /> <span>{format(new Date(assignment.startDate), 'd MMM HH:mm', { locale: tr })}</span></>)}
                        </div>
                    </Link>
                </Button>
            )}
        </div>
    );
}

// --- KONU AÇILIR PENCERESİ ---
function TopicExamsDialog({ selected, onClose }: { selected: SelectedTopic | null; onClose: () => void }) {
    if (!selected) return null;
    const { unitName, topic } = selected;
    const sortedExams = topic.exams.slice().sort(compareExams);
    const unsolved = sortedExams.filter(exam => !exam.solvedEvent);
    const solved = sortedExams.filter(exam => !!exam.solvedEvent);
    const fullTopicName = formatDisplayName(topic.name);
    const solvedCount = solved.length;
    const totalCount = sortedExams.length;

    const renderExam = (exam: any) => {
        const stableIndex = sortedExams.findIndex(item => item.id === exam.id);
        return (
            <TopicExamCard
                key={exam.id}
                assignment={exam}
                fallbackSetNumber={stableIndex >= 0 ? stableIndex + 1 : 1}
            />
        );
    };

    return (
        <Dialog open={!!selected} onOpenChange={(open) => { if (!open) onClose(); }}>
            <DialogContent
                hideClose
                className="w-[calc(100%-1rem)] max-w-2xl gap-0 overflow-y-auto rounded-3xl border-2 border-slate-200 bg-white p-0 sm:p-0"
            >
                <div className="sticky top-0 z-10 border-b border-white/10 bg-gradient-to-r from-violet-600 via-purple-600 to-indigo-600 px-4 py-4 pr-14 text-white sm:px-6">
                    <DialogClose className="absolute right-3 top-3 flex h-9 w-9 touch-manipulation items-center justify-center rounded-xl bg-white/15 text-white transition-colors hover:bg-white/25">
                        <X className="h-5 w-5" />
                        <span className="sr-only">Kapat</span>
                    </DialogClose>
                    <DialogHeader className="space-y-1 text-left">
                        <p className="text-[10px] font-extrabold uppercase tracking-widest text-purple-100">{formatDisplayName(unitName)}</p>
                        <DialogTitle className="pr-2 text-base font-headline font-black leading-tight text-white sm:text-lg">
                            {fullTopicName}
                        </DialogTitle>
                        <DialogDescription className="text-[11px] font-bold text-purple-100 sm:text-xs">
                            {totalCount} deneme · {solvedCount} çözüldü · {totalCount - solvedCount} çözülmemiş
                        </DialogDescription>
                    </DialogHeader>
                </div>

                <div className="space-y-4 p-4 sm:p-5">
                    <div className="flex items-start gap-2.5 rounded-2xl border-2 border-violet-200 bg-violet-50/80 px-3 py-2.5">
                        <Zap className="mt-0.5 h-4 w-4 shrink-0 fill-violet-300 text-violet-500" />
                        <p className="text-[11px] font-bold leading-snug text-violet-800">
                            Doğru cevap: Kolay <span className="font-black">{SKILL_POINTS_BY_DIFFICULTY.Kolay}</span> · Orta <span className="font-black">{SKILL_POINTS_BY_DIFFICULTY.Orta}</span> · Zor <span className="font-black">{SKILL_POINTS_BY_DIFFICULTY.Zor}</span> XP
                            <span className="mt-0.5 block">Tümü doğruysa <span className="font-black">+{FULL_CORRECT_BONUS} XP</span> tam çözüm ödülü · Her deneme tek seferlik</span>
                        </p>
                    </div>

                    {unsolved.length > 0 && (
                        <div className="space-y-2.5">
                            <div className="flex items-center gap-2">
                                <span className="flex h-6 w-6 items-center justify-center rounded-lg bg-sky-100 text-sky-600">
                                    <Play className="h-3.5 w-3.5 fill-current" />
                                </span>
                                <p className="text-xs font-black uppercase tracking-wider text-sky-700">Çözülmemiş Denemeler</p>
                                <span className="rounded-lg border border-sky-200 bg-sky-50 px-2 py-0.5 text-[10px] font-black tabular-nums text-sky-700">{unsolved.length}</span>
                            </div>
                            <div className="space-y-3">
                                {unsolved.map(exam => renderExam(exam))}
                            </div>
                        </div>
                    )}

                    {solved.length > 0 && (
                        <div className="space-y-2.5">
                            <div className="flex items-center gap-2">
                                <span className="flex h-6 w-6 items-center justify-center rounded-lg bg-emerald-100 text-emerald-600">
                                    <CheckCircle2 className="h-3.5 w-3.5" />
                                </span>
                                <p className="text-xs font-black uppercase tracking-wider text-emerald-700">Çözülen Denemeler</p>
                                <span className="rounded-lg border border-emerald-200 bg-emerald-50 px-2 py-0.5 text-[10px] font-black tabular-nums text-emerald-700">{solved.length}</span>
                            </div>
                            <div className="space-y-3">
                                {solved.map(exam => renderExam(exam))}
                            </div>
                        </div>
                    )}
                </div>
            </DialogContent>
        </Dialog>
    );
}

function getCourseKey(assignment: any): string {
    return String(assignment.courseId && assignment.courseId !== 'all' ? assignment.courseId : (assignment.courseName || 'genel'));
}

function getUnitKey(assignment: any): string {
    if (assignment.unitId) return String(assignment.unitId);
    if (assignment.unitName) return String(assignment.unitName);
    return assignment.isAutoExam ? `topic:${assignment.autoExamTopicId || assignment.topicIds?.[0] || 'diger'}` : '__manual__';
}

function getUnitName(assignment: any): string {
    if (assignment.unitName) return String(assignment.unitName);
    if (assignment.isAutoExam) {
        const topic = assignment.topicName || assignment.topicNames?.[0];
        return topic ? `${topic} Konusu` : 'Konu Denemeleri';
    }
    return 'Öğretmenin Atadığı Denemeler';
}

function compareExams(a: any, b: any): number {
    const aAuto = a.isAutoExam ? 1 : 0;
    const bAuto = b.isAutoExam ? 1 : 0;
    if (aAuto !== bAuto) return bAuto - aAuto;
    if (aAuto && bAuto) {
        const orderDiff = Number(a.autoExamSortOrder || 0) - Number(b.autoExamSortOrder || 0);
        if (orderDiff !== 0) return orderDiff;
        const setDiff = Number(a.autoExamSetNumber || 0) - Number(b.autoExamSetNumber || 0);
        if (setDiff !== 0) return setDiff;
        return String(a.title || '').localeCompare(String(b.title || ''), 'tr', { numeric: true });
    }
    return new Date(b.createdAt || 0).getTime() - new Date(a.createdAt || 0).getTime();
}

function DenemeSinaviPage() {
    const { user, loading: authLoading } = useAuth();
    const [statusFilter, setStatusFilter] = useState<StatusFilter>('all');
    const [courseFilter, setCourseFilter] = useState<string>('all');
    // Üniteler varsayılan olarak kapalı gelir; açılan üniteler burada tutulur.
    const [expandedUnits, setExpandedUnits] = useState<Set<string>>(new Set());
    const [selectedTopic, setSelectedTopic] = useState<SelectedTopic | null>(null);

    const { data: examData, error, isLoading, isRefreshing, refresh } = useCachedAction<any[]>({
        cacheKey: user?.uid ? `student-exams:${user.uid}` : null,
        enabled: Boolean(user?.uid) && !authLoading,
        // Statik otomatik denemeler önbellekten anında gelir; öğretmenin atadığı
        // özel denemeler her açılışta canlı taranarak anında yansır.
        revalidateOnMount: true,
        fetcher: () => getStudentExams(user!.uid, user?.class),
    });
    const assignments = useMemo(() => examData || [], [examData]);

    useEffect(() => {
        setSelectedTopic(null);
    }, [statusFilter, courseFilter]);

    const stats = useMemo(() => {
        const solved = assignments.filter(a => !!a.solvedEvent).length;
        return {
            total: assignments.length,
            solved,
            unsolved: assignments.length - solved,
        };
    }, [assignments]);

    const courseOptions = useMemo(() => {
        const map = new Map<string, { key: string; name: string; count: number }>();
        assignments.forEach(a => {
            const key = getCourseKey(a);
            const name = a.courseName || 'Ders';
            const existing = map.get(key);
            if (existing) existing.count += 1;
            else map.set(key, { key, name, count: 1 });
        });
        return Array.from(map.values()).sort((a, b) => a.name.localeCompare(b.name, 'tr', { numeric: true }));
    }, [assignments]);

    const groups = useMemo<CourseGroup[]>(() => {
        const filtered = assignments.filter(a => {
            if (courseFilter !== 'all' && getCourseKey(a) !== courseFilter) return false;
            const solved = !!a.solvedEvent;
            if (statusFilter === 'unsolved' && solved) return false;
            if (statusFilter === 'solved' && !solved) return false;
            return true;
        });

        const courseMap = new Map<string, { key: string; name: string; units: Map<string, UnitBuilder> }>();

        filtered.forEach(a => {
            const courseKey = getCourseKey(a);
            const courseName = a.courseName || 'Ders';
            let course = courseMap.get(courseKey);
            if (!course) {
                course = { key: courseKey, name: courseName, units: new Map() };
                courseMap.set(courseKey, course);
            }
            const unitKey = getUnitKey(a);
            let unit = course.units.get(unitKey);
            if (!unit) {
                unit = {
                    key: `${courseKey}::${unitKey}`,
                    name: getUnitName(a),
                    exams: [],
                    topicsMap: new Map(),
                    minOrder: Number.MAX_SAFE_INTEGER,
                    isManualGroup: !a.isAutoExam,
                };
                course.units.set(unitKey, unit);
            }
            if (!a.isAutoExam) unit.isManualGroup = true;

            const topicKey = getTopicKey(a);
            let topic = unit.topicsMap.get(topicKey);
            if (!topic) {
                topic = {
                    key: `${courseKey}::${unitKey}::${topicKey}`,
                    name: getTopicName(a),
                    exams: [],
                    minOrder: Number.MAX_SAFE_INTEGER,
                    isManualGroup: !a.isAutoExam,
                };
                unit.topicsMap.set(topicKey, topic);
            }
            if (!a.isAutoExam) topic.isManualGroup = true;

            const order = Number(a.autoExamSortOrder || 0);
            if (order > 0) {
                if (order < unit.minOrder) unit.minOrder = order;
                if (order < topic.minOrder) topic.minOrder = order;
            }
            unit.exams.push(a);
            topic.exams.push(a);
        });

        return Array.from(courseMap.values())
            .sort((a, b) => a.name.localeCompare(b.name, 'tr', { numeric: true }))
            .map(course => ({
                key: course.key,
                name: course.name,
                units: Array.from(course.units.values())
                    .map(unit => ({
                        key: unit.key,
                        name: unit.name,
                        exams: unit.exams.slice().sort(compareExams),
                        topics: Array.from(unit.topicsMap.values())
                            .map(topic => ({
                                ...topic,
                                exams: topic.exams.slice().sort(compareExams),
                            }))
                            .sort((a, b) => {
                                if (a.isManualGroup !== b.isManualGroup) return a.isManualGroup ? -1 : 1;
                                if (a.minOrder !== b.minOrder) return a.minOrder - b.minOrder;
                                return a.name.localeCompare(b.name, 'tr', { numeric: true });
                            }),
                        minOrder: unit.minOrder,
                        isManualGroup: unit.isManualGroup,
                    }))
                    .sort((a, b) => {
                        if (a.isManualGroup !== b.isManualGroup) return a.isManualGroup ? -1 : 1;
                        if (a.minOrder !== b.minOrder) return a.minOrder - b.minOrder;
                        return a.name.localeCompare(b.name, 'tr', { numeric: true });
                    }),
            }));
    }, [assignments, courseFilter, statusFilter]);

    const allUnitKeys = useMemo(
        () => groups.flatMap(course => course.units.map(unit => unit.key)),
        [groups]
    );

    const toggleUnit = (unitKey: string) => {
        setExpandedUnits(prev => {
            const next = new Set(prev);
            if (next.has(unitKey)) next.delete(unitKey);
            else next.add(unitKey);
            return next;
        });
    };

    const collapseAll = () => setExpandedUnits(new Set());
    const expandAll = () => setExpandedUnits(new Set(allUnitKeys));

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

    const statusTabs: { key: StatusFilter; label: string; count: number }[] = [
        { key: 'all', label: 'Tümü', count: stats.total },
        { key: 'unsolved', label: 'Çözülmemiş', count: stats.unsolved },
        { key: 'solved', label: 'Çözülen', count: stats.solved },
    ];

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
                                    Ders, ünite ve çözüm durumuna göre düzenlenmiş denemeler. Doğru cevaplarla XP kazan, tümü doğruysa +{FULL_CORRECT_BONUS} XP bonus kazan!
                                </p>
                            </div>
                        </div>

                        <div className="grid grid-cols-3 gap-2.5 sm:gap-3 shrink-0 w-full lg:w-auto">
                            <div className="bg-white/15 backdrop-blur-md border border-white/25 rounded-2xl p-2.5 sm:px-4 sm:py-3 min-w-0 sm:min-w-[105px] flex flex-col items-center justify-center text-center">
                                <FileText className="w-4 h-4 text-white mb-1" />
                                <span className="text-lg sm:text-xl font-black text-white tabular-nums leading-none">{stats.total}</span>
                                <span className="text-[10px] font-bold text-purple-100 uppercase tracking-wider mt-1">Toplam</span>
                            </div>
                            <div className="bg-white/15 backdrop-blur-md border border-white/25 rounded-2xl p-2.5 sm:px-4 sm:py-3 min-w-0 sm:min-w-[105px] flex flex-col items-center justify-center text-center">
                                <Play className="w-4 h-4 text-sky-100 mb-1 fill-current" />
                                <span className="text-lg sm:text-xl font-black text-sky-100 tabular-nums leading-none">{stats.unsolved}</span>
                                <span className="text-[10px] font-bold text-purple-100 uppercase tracking-wider mt-1">Çözülmemiş</span>
                            </div>
                            <div className="bg-white/15 backdrop-blur-md border border-white/25 rounded-2xl p-2.5 sm:px-4 sm:py-3 min-w-0 sm:min-w-[105px] flex flex-col items-center justify-center text-center">
                                <CheckCircle2 className="w-4 h-4 text-emerald-200 mb-1" />
                                <span className="text-lg sm:text-xl font-black text-emerald-200 tabular-nums leading-none">{stats.solved}</span>
                                <span className="text-[10px] font-bold text-purple-100 uppercase tracking-wider mt-1">Çözülen</span>
                            </div>
                        </div>
                    </div>
                </div>

                {/* FİLTRE & DURUM ÇUBUĞU */}
                <section className="rounded-3xl border-2 border-slate-200/90 border-b-4 border-b-slate-300/80 bg-white p-4 shadow-sm space-y-3.5">
                    <div className="flex flex-col gap-3 lg:flex-row lg:items-center lg:justify-between">
                        <div className="grid grid-cols-3 gap-2 w-full lg:w-auto">
                            {statusTabs.map(tab => {
                                const active = statusFilter === tab.key;
                                return (
                                    <button
                                        key={tab.key}
                                        type="button"
                                        onClick={() => setStatusFilter(tab.key)}
                                        className={cn(
                                            'h-11 touch-manipulation rounded-2xl px-3 text-xs sm:text-sm font-black border-2 border-b-4 transition-all flex items-center justify-center gap-1.5',
                                            active
                                                ? tab.key === 'solved'
                                                    ? 'bg-gradient-to-r from-emerald-500 to-teal-600 text-white border-emerald-700/60 shadow-sm'
                                                    : tab.key === 'unsolved'
                                                        ? 'bg-gradient-to-r from-sky-500 to-indigo-600 text-white border-indigo-700/60 shadow-sm'
                                                        : 'bg-gradient-to-r from-violet-500 to-purple-600 text-white border-purple-800/60 shadow-sm'
                                                : 'bg-slate-50 text-slate-600 border-slate-200 border-b-slate-300 hover:bg-slate-100'
                                        )}
                                    >
                                        {tab.key === 'solved' ? <CheckCircle2 className="h-4 w-4 shrink-0" /> : tab.key === 'unsolved' ? <Play className="h-4 w-4 shrink-0 fill-current" /> : <Layers className="h-4 w-4 shrink-0" />}
                                        <span className="truncate">{tab.label}</span>
                                        <span className={cn(
                                            'rounded-lg px-1.5 py-0.5 text-[10px] font-black tabular-nums',
                                            active ? 'bg-white/25 text-white' : 'bg-white text-slate-600 border border-slate-200'
                                        )}>
                                            {tab.count}
                                        </span>
                                    </button>
                                );
                            })}
                        </div>

                        <div className="flex items-center gap-2 shrink-0">
                            <Button
                                type="button"
                                variant="outline"
                                onClick={() => void refresh()}
                                disabled={isRefreshing}
                                className="h-10 flex-1 lg:flex-none rounded-xl border-2 border-slate-200 bg-white px-3 text-[11px] font-black text-slate-600 hover:bg-slate-50"
                            >
                                <RotateCcw className={cn('mr-1.5 h-3.5 w-3.5', isRefreshing && 'animate-spin')} /> Yenile
                            </Button>
                            {allUnitKeys.length > 0 && (
                                <>
                                    <Button
                                        type="button"
                                        variant="outline"
                                        onClick={expandAll}
                                        className="h-10 flex-1 lg:flex-none rounded-xl border-2 border-slate-200 bg-white px-3 text-[11px] font-black text-slate-600 hover:bg-slate-50"
                                    >
                                        Tümünü Aç
                                    </Button>
                                    <Button
                                        type="button"
                                        variant="outline"
                                        onClick={collapseAll}
                                        className="h-10 flex-1 lg:flex-none rounded-xl border-2 border-slate-200 bg-white px-3 text-[11px] font-black text-slate-600 hover:bg-slate-50"
                                    >
                                        Tümünü Kapat
                                    </Button>
                                </>
                            )}
                        </div>
                    </div>

                    {courseOptions.length > 0 && (
                        <div className="flex flex-wrap items-center gap-2 border-t border-slate-100 pt-3">
                            <span className="text-[10px] font-black uppercase tracking-wider text-slate-400 mr-1">Ders:</span>
                            <button
                                type="button"
                                onClick={() => setCourseFilter('all')}
                                className={cn(
                                    'min-h-[38px] touch-manipulation rounded-xl border-2 px-3 text-[11px] font-black transition-colors flex items-center gap-1.5',
                                    courseFilter === 'all'
                                        ? 'border-indigo-300 bg-indigo-50 text-indigo-700'
                                        : 'border-slate-200 bg-white text-slate-600 hover:bg-slate-50'
                                )}
                            >
                                Tüm Dersler
                                <span className="rounded-md bg-white/80 px-1.5 py-0.5 text-[10px] tabular-nums border border-black/5">{stats.total}</span>
                            </button>
                            {courseOptions.map(course => {
                                const active = courseFilter === course.key;
                                return (
                                    <button
                                        key={course.key}
                                        type="button"
                                        onClick={() => setCourseFilter(active ? 'all' : course.key)}
                                        className={cn(
                                            'min-h-[38px] touch-manipulation rounded-xl border-2 px-3 text-[11px] font-black transition-colors flex items-center gap-1.5',
                                            active
                                                ? 'border-indigo-300 bg-indigo-50 text-indigo-700'
                                                : 'border-slate-200 bg-white text-slate-600 hover:bg-slate-50'
                                        )}
                                    >
                                        <BookOpen className="h-3.5 w-3.5 shrink-0" />
                                        <span className="max-w-[180px] truncate">{course.name}</span>
                                        <span className="rounded-md bg-white/80 px-1.5 py-0.5 text-[10px] tabular-nums border border-black/5">{course.count}</span>
                                    </button>
                                );
                            })}
                        </div>
                    )}
                </section>

                {/* DERS → ÜNİTE → ÇÖZÜLEN/ÇÖZÜLMEYEN GRUPLARI */}
                {groups.length > 0 ? (
                    <div className="space-y-6">
                        {groups.map(course => {
                            const courseExams = course.units.flatMap(unit => unit.exams);
                            const courseSolvedCount = courseExams.filter(a => !!a.solvedEvent).length;
                            return (
                                <section key={course.key} className="space-y-3.5">
                                    <div className="relative overflow-hidden rounded-3xl border-2 border-indigo-200/80 bg-gradient-to-r from-indigo-50 via-white to-violet-50 px-4 py-3.5 sm:px-5 shadow-sm">
                                        <span aria-hidden className="pointer-events-none absolute inset-y-0 left-0 w-1.5 bg-gradient-to-b from-indigo-500 via-violet-500 to-fuchsia-500" />
                                        <div className="flex flex-wrap items-center justify-between gap-3 pl-2">
                                            <div className="flex items-center gap-3 min-w-0">
                                                <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-2xl bg-gradient-to-br from-indigo-500 to-violet-600 text-white shadow-md">
                                                    <BookOpen className="h-5 w-5" />
                                                </span>
                                                <div className="min-w-0">
                                                    <h2 className="text-base sm:text-lg font-headline font-black text-slate-900 truncate">{course.name}</h2>
                                                    <p className="text-[11px] font-bold text-slate-500">
                                                        {course.units.length} ünite · {courseExams.length} deneme · {courseSolvedCount} çözüldü
                                                    </p>
                                                </div>
                                            </div>
                                            <div className="flex items-center gap-2">
                                                <span className="rounded-xl border border-emerald-200 bg-emerald-50 px-2.5 py-1.5 text-[11px] font-black text-emerald-700 tabular-nums">
                                                    {courseSolvedCount}/{courseExams.length} tamamlandı
                                                </span>
                                            </div>
                                        </div>
                                        <div className="mt-3 ml-2 h-2 w-[calc(100%-0.5rem)] rounded-full bg-indigo-100 overflow-hidden">
                                            <div
                                                className="h-full rounded-full bg-gradient-to-r from-emerald-400 to-teal-500 transition-all"
                                                style={{ width: `${courseExams.length > 0 ? (courseSolvedCount / courseExams.length) * 100 : 0}%` }}
                                            />
                                        </div>
                                    </div>

                                    <div className="space-y-3.5">
                                        {course.units.map(unit => {
                                            const collapsed = !expandedUnits.has(unit.key);
                                            const unsolved = unit.exams.filter(a => !a.solvedEvent);
                                            const solved = unit.exams.filter(a => !!a.solvedEvent);
                                            return (
                                                <div key={unit.key} className="rounded-3xl border-2 border-slate-200/90 border-b-4 border-b-slate-300/80 bg-white/95 p-3.5 sm:p-5 shadow-sm space-y-4">
                                                    <button
                                                        type="button"
                                                        onClick={() => toggleUnit(unit.key)}
                                                        className="w-full flex items-center justify-between gap-3 text-left touch-manipulation"
                                                    >
                                                        <div className="flex items-center gap-2.5 min-w-0">
                                                            <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl bg-violet-50 text-violet-600 border border-violet-200">
                                                                <Layers className="h-4 w-4" />
                                                            </span>
                                                            <div className="min-w-0">
                                                                <h3 className="text-sm sm:text-base font-black text-slate-900 break-words">{formatDisplayName(unit.name)}</h3>
                                                                <p className="mt-0.5 flex flex-wrap items-center gap-1.5 text-[10px] font-bold text-slate-500">
                                                                    <span className="inline-flex items-center gap-1 rounded-lg bg-violet-50 text-violet-700 border border-violet-200 px-2 py-0.5">{unit.topics.length} konu</span>
                                                                    <span className="inline-flex items-center gap-1 rounded-lg bg-slate-100 px-2 py-0.5">{unit.exams.length} deneme</span>
                                                                    {unsolved.length > 0 && (
                                                                        <span className="inline-flex items-center gap-1 rounded-lg bg-sky-50 text-sky-700 border border-sky-200 px-2 py-0.5">{unsolved.length} çözülmemiş</span>
                                                                    )}
                                                                    {solved.length > 0 && (
                                                                        <span className="inline-flex items-center gap-1 rounded-lg bg-emerald-50 text-emerald-700 border border-emerald-200 px-2 py-0.5">{solved.length} çözülen</span>
                                                                    )}
                                                                </p>
                                                            </div>
                                                        </div>
                                                        <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl border-2 border-slate-200 bg-slate-50 text-slate-500">
                                                            <ChevronDown className={cn('h-4 w-4 transition-transform', collapsed && '-rotate-90')} />
                                                        </span>
                                                    </button>

                                                    {!collapsed && (
                                                        <div className="border-t border-slate-100 pt-4">
                                                            <p className="mb-3 text-[11px] font-bold text-slate-500">
                                                                Konuya dokunarak o konunun 1., 2. ve 3. denemesini açabilirsin.
                                                            </p>
                                                            <div className="grid grid-cols-2 gap-3 sm:grid-cols-3 sm:gap-4 md:grid-cols-4 xl:grid-cols-5">
                                                                {unit.topics.map(topic => (
                                                                    <TopicCircle
                                                                        key={topic.key}
                                                                        topic={topic}
                                                                        onOpen={() => setSelectedTopic({ unitName: unit.name, topic })}
                                                                    />
                                                                ))}
                                                            </div>
                                                        </div>
                                                    )}
                                                </div>
                                            );
                                        })}
                                    </div>
                                </section>
                            );
                        })}
                    </div>
                ) : (
                    <div className="text-center py-14 px-6 rounded-3xl bg-white border-2 border-dashed border-slate-300 max-w-lg mx-auto w-full">
                        <div className="w-14 h-14 rounded-2xl bg-violet-50 border-2 border-violet-200 flex items-center justify-center mx-auto mb-3">
                            <FileText className="h-7 w-7 text-violet-500" />
                        </div>
                        <p className="text-slate-900 font-extrabold text-base">
                            {assignments.length > 0 ? 'Bu filtreye uygun deneme bulunamadı' : 'Aktif deneme sınavı bulunmuyor'}
                        </p>
                        <p className="text-slate-500 text-xs font-medium mt-1">
                            {assignments.length > 0
                                ? 'Farklı bir durum veya ders filtresi seçmeyi deneyin.'
                                : 'Sınıfına uygun konu denemeleri veya öğretmenin deneme atadığında burada görünecek.'}
                        </p>
                        {assignments.length > 0 && (
                            <Button
                                type="button"
                                variant="outline"
                                onClick={() => { setStatusFilter('all'); setCourseFilter('all'); }}
                                className="mt-4 h-11 rounded-xl border-2 border-slate-200 bg-white text-xs font-black text-slate-700 hover:bg-slate-50"
                            >
                                Filtreleri Temizle
                            </Button>
                        )}
                    </div>
                )}
            </div>

            <TopicExamsDialog selected={selectedTopic} onClose={() => setSelectedTopic(null)} />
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
