'use client';

import React, { useState, useEffect, Suspense } from 'react';
import {
    Trophy,
    Gamepad2,
    ShoppingCart,
    FileCog,
    Target,
    Sparkles,
    Map,
    Compass,
    LogOut,
    ChevronRight,
    Zap,
    BookOpen,
    Flame,
    Gift,
    Globe2,
    School,
    Users,
    CheckCircle2,
    Star,
    Play,
} from 'lucide-react';
import { useRouter } from 'next/navigation';
import { useAuth } from '@/context/auth-context';
import { db } from '@/lib/firebase';
import {
    collection,
    getDocs,
    query,
    where,
    Timestamp,
    onSnapshot,
    doc,
    getDoc,
    getCountFromServer,
    limit,
} from 'firebase/firestore';
import type { UserProfile } from '@/lib/types';
import { getStudentExams } from '@/app/student/deneme/actions';
import { forceStreakCheck } from '@/app/student/actions';
import { Button } from '@/components/ui/button';
import Link from 'next/link';
import { cn } from '@/lib/utils';
import { UserAvatar } from '@/components/user-avatar';
import { Skeleton } from '@/components/ui/skeleton';
import { SHOP_ITEMS } from '@/lib/shop-config';

// ===================== GÜNLÜK LİDERLİK =====================
function HardestWorkersToday() {
    const [dailyTop, setDailyTop] = useState<UserProfile[]>([]);
    const [isLoading, setIsLoading] = useState(true);

    useEffect(() => {
        const fetchDailyTop = async () => {
            const cacheKey = 'hardest_workers_today_cache';
            try {
                const cached = sessionStorage.getItem(cacheKey);
                if (cached) {
                    const parsed = JSON.parse(cached);
                    if (
                        parsed.timestamp &&
                        Date.now() - parsed.timestamp < 15 * 60 * 1000 &&
                        Array.isArray(parsed.data)
                    ) {
                        setDailyTop(parsed.data);
                        setIsLoading(false);
                        return;
                    }
                }
            } catch (e) {}

            setIsLoading(true);
            try {
                const now = new Date();
                const startOfDay = new Date(
                    now.getFullYear(),
                    now.getMonth(),
                    now.getDate(),
                    0,
                    0,
                    0
                );
                const endOfDay = new Date(
                    now.getFullYear(),
                    now.getMonth(),
                    now.getDate(),
                    23,
                    59,
                    59
                );
                const q = query(
                    collection(db, 'scoreEvents'),
                    where('timestamp', '>=', Timestamp.fromDate(startOfDay)),
                    where('timestamp', '<=', Timestamp.fromDate(endOfDay)),
                    limit(60)
                );
                const snapshot = await getDocs(q);
                const userScores: Record<string, number> = {};
                snapshot.docs.forEach((d) => {
                    const data = d.data();
                    const uid = data.userId;
                    const points = Number(data.points) || 0;
                    if (uid) userScores[uid] = (userScores[uid] || 0) + points;
                });
                const sortedEntries = Object.entries(userScores)
                    .sort(([, a], [, b]) => b - a)
                    .slice(0, 3);
                const topUsers: UserProfile[] = [];
                for (const [uid, calculatedDailyScore] of sortedEntries) {
                    if (calculatedDailyScore <= 0) continue;
                    const userDoc = await getDoc(doc(db, 'users', uid));
                    if (userDoc.exists()) {
                        topUsers.push({
                            ...(userDoc.data() as UserProfile),
                            uid,
                            score: calculatedDailyScore,
                        });
                    }
                }
                setDailyTop(topUsers);
                try {
                    sessionStorage.setItem(
                        cacheKey,
                        JSON.stringify({ data: topUsers, timestamp: Date.now() })
                    );
                } catch (e) {}
            } catch (e) {
                console.error(e);
            } finally {
                setIsLoading(false);
            }
        };
        fetchDailyTop();
    }, []);

    const medalStyles = [
        {
            badge: 'bg-gradient-to-br from-amber-300 to-orange-400 text-amber-950 border-amber-500/40',
            row: 'bg-amber-50/60',
            pill: 'bg-amber-100 text-amber-800 border-amber-200',
            emoji: '🥇',
        },
        {
            badge: 'bg-gradient-to-br from-slate-200 to-slate-300 text-slate-700 border-slate-300',
            row: '',
            pill: 'bg-slate-100 text-slate-700 border-slate-200',
            emoji: '🥈',
        },
        {
            badge: 'bg-gradient-to-br from-orange-200 to-amber-300 text-orange-900 border-orange-300',
            row: '',
            pill: 'bg-orange-50 text-orange-700 border-orange-200',
            emoji: '🥉',
        },
    ];

    return (
        <section>
            <div className="flex items-center justify-between mb-2.5 px-0.5">
                <h2 className="text-slate-700 font-extrabold text-xs uppercase tracking-[0.12em] flex items-center gap-2">
                    <span className="w-6 h-6 rounded-lg bg-amber-100 border border-amber-200 flex items-center justify-center">
                        <Trophy className="w-3.5 h-3.5 text-amber-600" />
                    </span>
                    Günün Efsaneleri
                </h2>
                <Link
                    href="/leaderboard"
                    className="text-sky-600 text-xs font-bold flex items-center gap-0.5 hover:text-sky-700 transition-colors"
                >
                    Tümü <ChevronRight className="h-3.5 w-3.5" />
                </Link>
            </div>

            <div className="rounded-3xl overflow-hidden border-2 border-slate-200/90 border-b-[4px] border-b-slate-300/80 bg-white shadow-[0_12px_30px_-14px_rgba(15,23,42,0.1)] divide-y divide-slate-100">
                {isLoading ? (
                    [1, 2, 3].map((i) => (
                        <div key={i} className="p-3.5">
                            <Skeleton className="h-11 w-full rounded-xl bg-slate-100" />
                        </div>
                    ))
                ) : dailyTop.length > 0 ? (
                    dailyTop.map((student, i) => {
                        const style = medalStyles[i] || medalStyles[2];
                        const studentBadge = student.equippedBadgeId
                            ? SHOP_ITEMS.find(
                                  (b) =>
                                      b.type === 'avatarBadge' &&
                                      b.id === student.equippedBadgeId
                              )
                            : null;
                        return (
                            <div
                                key={student.uid || i}
                                className={cn(
                                    'flex items-center justify-between px-3.5 sm:px-4 py-3 hover:bg-slate-50 transition-colors gap-2',
                                    style.row
                                )}
                            >
                                <div className="flex items-center gap-2.5 sm:gap-3 min-w-0">
                                    <span
                                        className={cn(
                                            'w-7 h-7 rounded-xl border text-xs font-black flex items-center justify-center shrink-0 shadow-sm',
                                            style.badge
                                        )}
                                    >
                                        {style.emoji}
                                    </span>
                                    <UserAvatar
                                        user={student}
                                        frameSize="sm"
                                        className={cn(
                                            'w-10 h-10 border-2 shrink-0',
                                            i === 0 ? 'border-amber-400' : 'border-slate-200'
                                        )}
                                    />
                                    <div className="min-w-0">
                                        <div className="flex items-center gap-1.5 min-w-0">
                                            <p className="font-bold text-slate-900 text-sm truncate">
                                                {student.displayName}
                                            </p>
                                            {studentBadge?.component && (
                                                <span
                                                    title={studentBadge.name}
                                                    className="inline-flex items-center justify-center w-4 h-4 rounded-full bg-slate-900 p-0.5 shrink-0 shadow-xs"
                                                >
                                                    <studentBadge.component />
                                                </span>
                                            )}
                                        </div>
                                        <p className="text-slate-400 text-[11px] font-semibold truncate">
                                            {student.class || 'Bugün aktif'}
                                            {studentBadge ? ` · ${studentBadge.name}` : ''}
                                        </p>
                                    </div>
                                </div>
                                <span
                                    className={cn(
                                        'px-2.5 py-1 rounded-xl border text-xs font-extrabold tabular-nums shrink-0',
                                        style.pill
                                    )}
                                >
                                    +{student.score} XP
                                </span>
                            </div>
                        );
                    })
                ) : (
                    <div className="px-5 py-7 flex flex-col items-center text-center gap-2.5">
                        <div className="w-12 h-12 rounded-2xl bg-gradient-to-br from-amber-100 to-orange-100 border-2 border-amber-200 flex items-center justify-center shadow-sm">
                            <Trophy className="w-6 h-6 text-amber-500" />
                        </div>
                        <div>
                            <p className="text-slate-800 text-sm font-extrabold">
                                Liderlik Koltuğu Seni Bekliyor!
                            </p>
                            <p className="text-slate-500 text-xs font-medium mt-0.5">
                                Bugünün ilk testini çözerek zirveye yerleşebilirsin.
                            </p>
                        </div>
                    </div>
                )}
            </div>
        </section>
    );
}

// ===================== ANA SAYFA =====================
function PageContent() {
    const { user, loading, logout } = useAuth();
    const router = useRouter();
    const [isLoading, setIsLoading] = useState(true);
    const [liveScore, setLiveScore] = useState(0);
    const [stats, setStats] = useState({
        totalCourses: 0,
        generalRank: 0,
        classRank: 0,
        branchRank: 0,
        todayScore: 0,
    });
    const [examStats, setExamStats] = useState<{ pending: number; solved: number }>({
        pending: 0,
        solved: 0,
    });
    const [canSpinWheel, setCanSpinWheel] = useState(false);
    const [localStreak, setLocalStreak] = useState(0);

    const handleLogout = async () => {
        try {
            if (logout) await logout();
            else {
                const { getAuth, signOut } = await import('firebase/auth');
                await signOut(getAuth());
            }
            router.push('/login');
        } catch (e) {
            console.error(e);
        }
    };

    useEffect(() => {
        if (loading || !user?.uid) return;
        const unsub = onSnapshot(doc(db, 'users', user.uid), (s) => {
            if (s.exists()) {
                setLiveScore(s.data().score || 0);
                setLocalStreak(s.data().currentStreak || 0);
            }
        });
        return () => unsub();
    }, [user, loading]);

    useEffect(() => {
        const check = async () => {
            if (loading || !user?.uid) return;
            try {
                const res = await forceStreakCheck(user.uid);
                setCanSpinWheel(res.canSpinWheel);
            } catch (e) {}
        };
        check();
    }, [user, loading]);

    useEffect(() => {
        async function fetchData() {
            if (loading) return;
            if (!user?.uid) {
                setIsLoading(false);
                router.push('/login');
                return;
            }

            const cacheKey = `student_dashboard_stats_${user.uid}`;
            try {
                const cached = sessionStorage.getItem(cacheKey);
                if (cached) {
                    const parsed = JSON.parse(cached);
                    if (
                        parsed.timestamp &&
                        Date.now() - parsed.timestamp < 15 * 60 * 1000 &&
                        parsed.stats &&
                        parsed.examStats
                    ) {
                        setStats(parsed.stats);
                        setExamStats(parsed.examStats);
                        setIsLoading(false);
                        return;
                    }
                }
            } catch (e) {}

            setIsLoading(true);
            try {
                const now = new Date();
                const startOfDay = new Date(
                    now.getFullYear(),
                    now.getMonth(),
                    now.getDate()
                );
                const endOfDay = new Date(
                    now.getFullYear(),
                    now.getMonth(),
                    now.getDate(),
                    23,
                    59,
                    59
                );

                const [examsSnapshot, todayScoreSnapshot, higherScoreUsers] =
                    await Promise.all([
                        getStudentExams(user.uid),
                        getDocs(
                            query(
                                collection(db, 'scoreEvents'),
                                where('userId', '==', user.uid),
                                where('timestamp', '>=', Timestamp.fromDate(startOfDay)),
                                where('timestamp', '<=', Timestamp.fromDate(endOfDay)),
                                limit(50)
                            )
                        ),
                        getCountFromServer(
                            query(
                                collection(db, 'users'),
                                where('role', '==', 'student'),
                                where('score', '>', user.score || 0)
                            )
                        ),
                    ]);

                let pendingExams = 0;
                let solvedExams = 0;
                if (examsSnapshot.success && examsSnapshot.data) {
                    pendingExams = examsSnapshot.data.filter(
                        (a: any) => !a.solvedEvent
                    ).length;
                    solvedExams = examsSnapshot.data.length - pendingExams;
                    setExamStats({ pending: pendingExams, solved: solvedExams });
                }

                const todayTotal = todayScoreSnapshot.docs.reduce(
                    (s, d) => s + (d.data().points || 0),
                    0
                );
                const generalRank = (higherScoreUsers.data().count || 0) + 1;

                let classRank = 1;
                let branchRank = 1;

                if (user.class) {
                    const userGrade =
                        user.class.match(/\d+/)?.[0] || user.class.split(' - ')[0];
                    try {
                        const [higherInGrade, higherInBranch] = await Promise.all([
                            getCountFromServer(
                                query(
                                    collection(db, 'users'),
                                    where('role', '==', 'student'),
                                    where('class', '>=', userGrade),
                                    where('class', '<=', userGrade + '\uf8ff'),
                                    where('score', '>', user.score || 0)
                                )
                            ),
                            getCountFromServer(
                                query(
                                    collection(db, 'users'),
                                    where('role', '==', 'student'),
                                    where('class', '==', user.class),
                                    where('score', '>', user.score || 0)
                                )
                            ),
                        ]);
                        classRank = (higherInGrade.data().count || 0) + 1;
                        branchRank = (higherInBranch.data().count || 0) + 1;
                    } catch (rErr) {
                        console.warn('Rank count error:', rErr);
                    }
                }

                let totalCoursesCount = 1;
                try {
                    const mRes = await fetch('/curriculum/manifest.json');
                    if (mRes.ok) {
                        const mData = await mRes.json();
                        const studentGrade = user.class?.match(/\d+/)?.[0];
                        const group = mData.classGroups?.find(
                            (g: any) => g.name === studentGrade
                        );
                        totalCoursesCount = group?.courses?.length || 1;
                    }
                } catch (mErr) {}

                const newStats = {
                    totalCourses: totalCoursesCount,
                    generalRank,
                    classRank,
                    branchRank,
                    todayScore: todayTotal,
                };
                const newExamStats = { pending: pendingExams, solved: solvedExams };

                setStats(newStats);
                try {
                    sessionStorage.setItem(
                        cacheKey,
                        JSON.stringify({
                            stats: newStats,
                            examStats: newExamStats,
                            timestamp: Date.now(),
                        })
                    );
                } catch (e) {}
            } catch (e) {
                console.error(e);
            } finally {
                setIsLoading(false);
            }
        }
        fetchData();
    }, [user, loading, router]);

    if (loading || isLoading) {
        return (
            <div className="flex h-[100dvh] w-full items-center justify-center bg-[#f2f7ff]">
                <div className="flex flex-col items-center gap-4">
                    <div className="w-14 h-14 rounded-2xl bg-gradient-to-br from-sky-500 to-indigo-500 flex items-center justify-center shadow-lg shadow-sky-500/25">
                        <Sparkles
                            className="h-6 w-6 text-white animate-spin"
                            style={{ animationDuration: '2.5s' }}
                        />
                    </div>
                    <p className="text-slate-500 font-bold text-xs tracking-[0.2em] uppercase">
                        Yükleniyor
                    </p>
                </div>
            </div>
        );
    }

    const level = Math.floor(liveScore / 1000) + 1;
    const progressToNextLevel = ((liveScore % 1000) / 1000) * 100;
    const xpToNextLevel = 1000 - (liveScore % 1000);
    const dailyGoal = 500;
    const progressToDailyGoal = Math.min(
        (stats.todayScore / dailyGoal) * 100,
        100
    );
    const isGoalReached = stats.todayScore >= dailyGoal;

    const ringRadius = 21;
    const ringCircumference = 2 * Math.PI * ringRadius;
    const ringStrokeOffset =
        ringCircumference - (progressToNextLevel / 100) * ringCircumference;

    const elifbaData = (user as any)?.elifbaAdventure;
    const isDiyanetElifba = elifbaData?.curriculumVersion === 'diyanet_30';
    const elifbaStage = (isDiyanetElifba ? elifbaData?.unlockedStage : 1) || 1;
    const elifbaCompleted = isDiyanetElifba ? elifbaData?.completedCount || 0 : 0;
    const elifbaStars = isDiyanetElifba ? elifbaData?.totalStars || 0 : 0;

    const equippedBadge = user?.equippedBadgeId
        ? SHOP_ITEMS.find(
              (item) => item.type === 'avatarBadge' && item.id === user.equippedBadgeId
          )
        : null;
    const equippedFrame = user?.equippedFrameUrl
        ? SHOP_ITEMS.find(
              (item) => item.type === 'avatarFrame' && item.assetUrl === user.equippedFrameUrl
          )
        : null;

    return (
        <div className="min-h-[100dvh] bg-gradient-to-b from-[#eff6ff] via-[#f7faff] to-[#eef2ff] text-slate-900 font-sans overflow-x-hidden">
            {/* Ferah Pastel Arka Plan Işıkları */}
            <div className="fixed inset-0 pointer-events-none z-0 overflow-hidden">
                <div className="absolute -top-36 left-1/3 w-[520px] h-[360px] bg-sky-200/45 rounded-full blur-[110px]" />
                <div className="absolute top-1/3 -right-28 w-[380px] h-[380px] bg-violet-200/35 rounded-full blur-[110px]" />
                <div className="absolute bottom-0 -left-24 w-[360px] h-[320px] bg-emerald-200/30 rounded-full blur-[100px]" />
            </div>

            {/* ════════ ÜST UYGULAMA BARI ════════ */}
            <header className="sticky top-0 z-40 w-full bg-white/85 backdrop-blur-2xl border-b border-slate-200/80 shadow-[0_2px_12px_-4px_rgba(15,23,42,0.06)]">
                <div className="w-full max-w-6xl mx-auto px-3.5 sm:px-6 lg:px-8 h-14 sm:h-16 flex items-center justify-between gap-2">
                    {/* Sol: Oyuncu Kimliği */}
                    <Link
                        href="/student/profile"
                        className="flex items-center gap-2.5 sm:gap-3 min-w-0 group"
                    >
                        <div className="relative shrink-0">
                            {user?.equippedFrameUrl ? (
                                <UserAvatar
                                    user={user}
                                    frameSize="md"
                                    className="w-10 h-10 sm:w-11 sm:h-11 group-hover:scale-105 transition-transform"
                                />
                            ) : (
                                <div className="p-[2px] rounded-full bg-gradient-to-br from-sky-400 via-indigo-500 to-emerald-400 shadow-sm group-hover:scale-105 transition-transform">
                                    <div className="rounded-full bg-white p-[1.5px]">
                                        <UserAvatar
                                            user={user}
                                            className="w-8 h-8 sm:w-9 sm:h-9"
                                        />
                                    </div>
                                </div>
                            )}
                            <span className="absolute -bottom-0.5 -right-0.5 z-20 bg-indigo-600 text-white text-[9px] font-black px-1.5 py-0.5 rounded-full border-2 border-white leading-none tabular-nums shadow-sm">
                                {level}
                            </span>
                        </div>
                        <div className="min-w-0">
                            <p className="text-slate-900 font-extrabold text-sm truncate leading-tight group-hover:text-sky-600 transition-colors">
                                {user?.displayName}
                            </p>
                            <p className="text-slate-500 text-[11px] font-semibold truncate leading-tight mt-0.5">
                                {user?.class || 'Öğrenci'}
                                {user?.schoolName ? ` · ${user.schoolName}` : ''}
                            </p>
                        </div>
                    </Link>

                    {/* Sağ: Seri, XP ve Çıkış */}
                    <div className="flex items-center gap-1.5 sm:gap-2 shrink-0">
                        <div
                            title="Günlük Seri"
                            className="flex items-center gap-1 bg-orange-50 border-2 border-orange-200/80 rounded-xl px-2 sm:px-2.5 h-8 sm:h-9 shadow-sm"
                        >
                            <Flame className="h-3.5 w-3.5 text-orange-500 fill-orange-500 shrink-0" />
                            <span className="font-black text-orange-700 text-xs sm:text-sm tabular-nums leading-none">
                                {localStreak}
                            </span>
                        </div>

                        <Link
                            href="/student/shop"
                            title="Toplam XP ve Mağaza"
                            className="flex items-center gap-1 bg-amber-50 hover:bg-amber-100/80 border-2 border-amber-200/90 rounded-xl px-2.5 sm:px-3 h-8 sm:h-9 transition-colors shadow-sm"
                        >
                            <Zap className="h-3.5 w-3.5 text-amber-500 fill-amber-400 shrink-0" />
                            <span className="font-black text-amber-800 text-xs sm:text-sm tabular-nums leading-none">
                                {liveScore.toLocaleString()}
                            </span>
                        </Link>

                        <Button
                            onClick={handleLogout}
                            variant="ghost"
                            size="icon"
                            aria-label="Çıkış Yap"
                            className="w-8 h-8 sm:w-9 sm:h-9 text-slate-400 hover:text-rose-600 hover:bg-rose-50 rounded-xl transition-colors md:hidden"
                        >
                            <LogOut className="h-4 w-4" />
                        </Button>
                    </div>
                </div>
            </header>

            {/* ════════ ANA İÇERİK ════════ */}
            <main className="w-full max-w-6xl mx-auto px-3.5 sm:px-6 lg:px-8 pt-4 sm:pt-5 pb-28 md:pb-8 space-y-4 sm:space-y-5 relative z-10">
                {/* ── OYUNCU GELİŞİM BENTO KARTI ── */}
                <section className="rounded-3xl border-2 border-slate-200/90 border-b-[5px] border-b-slate-300/80 bg-white shadow-[0_14px_34px_-14px_rgba(37,99,235,0.14)] overflow-hidden">
                    <div className="p-3.5 sm:p-5 space-y-3.5">
                        <div className="grid grid-cols-1 md:grid-cols-12 gap-2.5 sm:gap-4 items-center">
                            {/* Sol: Seviye Halkası */}
                            <div className="md:col-span-7 flex items-center gap-3.5 min-w-0">
                                <div className="relative w-14 h-14 shrink-0 flex items-center justify-center">
                                    <svg
                                        className="w-14 h-14 -rotate-90"
                                        viewBox="0 0 52 52"
                                    >
                                        <circle
                                            cx="26"
                                            cy="26"
                                            r={ringRadius}
                                            fill="none"
                                            stroke="#e2e8f0"
                                            strokeWidth="5"
                                        />
                                        <circle
                                            cx="26"
                                            cy="26"
                                            r={ringRadius}
                                            fill="none"
                                            stroke="#10b981"
                                            strokeWidth="5"
                                            strokeLinecap="round"
                                            strokeDasharray={ringCircumference}
                                            strokeDashoffset={ringStrokeOffset}
                                            className="transition-all duration-700 ease-out"
                                        />
                                    </svg>
                                    <div className="absolute inset-0 flex flex-col items-center justify-center leading-none">
                                        <span className="text-[9px] font-extrabold text-slate-400 uppercase">
                                            Sv
                                        </span>
                                        <span className="text-base font-black text-slate-900 tabular-nums">
                                            {level}
                                        </span>
                                    </div>
                                </div>

                                <div className="flex-1 min-w-0 space-y-1.5">
                                    <div className="flex items-center justify-between gap-2">
                                        <div className="flex items-center gap-2 min-w-0">
                                            <h2 className="font-headline font-black text-base sm:text-lg text-slate-900 truncate">
                                                Seviye {level}
                                            </h2>
                                            <span className="bg-emerald-50 text-emerald-700 border border-emerald-200 text-[10px] font-extrabold px-2 py-0.5 rounded-full shrink-0 tabular-nums">
                                                {liveScore.toLocaleString()} XP
                                            </span>
                                        </div>
                                        <span className="text-[11px] font-bold text-slate-500 tabular-nums shrink-0">
                                            {xpToNextLevel} XP kaldı
                                        </span>
                                    </div>

                                    {/* Şeker Parlak İlerleme Çubuğu */}
                                    <div className="h-3 w-full bg-slate-100 rounded-full overflow-hidden border border-slate-200/80 p-0.5">
                                        <div
                                            className="h-full rounded-full bg-gradient-to-r from-emerald-400 via-teal-400 to-sky-500 relative transition-all duration-700 ease-out"
                                            style={{
                                                width: `${Math.max(progressToNextLevel, 6)}%`,
                                            }}
                                        >
                                            <div className="absolute inset-x-1 top-0.5 h-[2px] bg-white/45 rounded-full" />
                                        </div>
                                    </div>
                                </div>
                            </div>

                            {/* Sağ: Minimal Günlük Hedef */}
                            <div
                                className={cn(
                                    'md:col-span-5 rounded-xl border px-2.5 py-1.5 sm:px-3 sm:py-2 flex items-center justify-between gap-2.5 transition-colors',
                                    isGoalReached
                                        ? 'bg-emerald-50/90 border-emerald-200'
                                        : 'bg-sky-50/70 border-sky-200/80'
                                )}
                            >
                                <div className="flex items-center gap-2 min-w-0 flex-1">
                                    <span
                                        className={cn(
                                            'w-6 h-6 rounded-lg flex items-center justify-center shrink-0 bg-white border',
                                            isGoalReached
                                                ? 'border-emerald-200 text-emerald-600'
                                                : 'border-sky-200 text-sky-600'
                                        )}
                                    >
                                        {isGoalReached ? (
                                            <CheckCircle2 className="w-3.5 h-3.5" />
                                        ) : (
                                            <Target className="w-3.5 h-3.5" />
                                        )}
                                    </span>

                                    <div className="min-w-0 flex-1 space-y-1">
                                        <div className="flex items-center justify-between gap-2 text-[11px] leading-none">
                                            <span className="font-bold text-slate-600 truncate">
                                                Günlük Hedef
                                            </span>
                                            <span className="font-extrabold tabular-nums shrink-0">
                                                <span className={isGoalReached ? 'text-emerald-600' : 'text-sky-700'}>
                                                    {stats.todayScore}
                                                </span>
                                                <span className="text-slate-400">/{dailyGoal} XP</span>
                                            </span>
                                        </div>
                                        <div className="h-1.5 w-full bg-white/90 rounded-full overflow-hidden border border-sky-200/60">
                                            <div
                                                className={cn(
                                                    'h-full rounded-full transition-all duration-700',
                                                    isGoalReached
                                                        ? 'bg-emerald-500'
                                                        : 'bg-gradient-to-r from-sky-400 to-indigo-500'
                                                )}
                                                style={{
                                                    width: `${Math.max(progressToDailyGoal, stats.todayScore > 0 ? 5 : 0)}%`,
                                                }}
                                            />
                                        </div>
                                    </div>
                                </div>

                                {canSpinWheel && (
                                    <Button
                                        asChild
                                        size="sm"
                                        className="h-7 px-2.5 rounded-lg bg-gradient-to-r from-amber-400 to-orange-500 hover:brightness-105 text-white font-extrabold text-[11px] border-0 border-b-2 border-b-orange-700 shrink-0 shadow-xs"
                                    >
                                        <Link href="/student/wheel">
                                            <Gift className="w-3 h-3 mr-1" />
                                            Çark
                                        </Link>
                                    </Button>
                                )}
                            </div>
                        </div>

                        {/* Renkli Mini Sıralama Hapları */}
                        <Link
                            href="/leaderboard"
                            className="grid grid-cols-3 gap-2 sm:gap-2.5"
                        >
                            {[
                                {
                                    label: 'Genel',
                                    value: stats.generalRank,
                                    icon: Globe2,
                                    style: 'bg-sky-50/90 hover:bg-sky-100/80 border-sky-200/90 text-sky-900',
                                    iconColor: 'text-sky-500',
                                },
                                {
                                    label: 'Okul',
                                    value: stats.classRank,
                                    icon: School,
                                    style: 'bg-violet-50/90 hover:bg-violet-100/80 border-violet-200/90 text-violet-900',
                                    iconColor: 'text-violet-500',
                                },
                                {
                                    label: 'Şube',
                                    value: stats.branchRank,
                                    icon: Users,
                                    style: 'bg-amber-50/90 hover:bg-amber-100/80 border-amber-200/90 text-amber-900',
                                    iconColor: 'text-amber-500',
                                },
                            ].map((item) => {
                                const RankIcon = item.icon;
                                return (
                                    <div
                                        key={item.label}
                                        className={cn(
                                            'px-2 sm:px-3 py-2 rounded-xl border-2 flex items-center justify-center gap-1.5 min-w-0 transition-colors',
                                            item.style
                                        )}
                                    >
                                        <RankIcon
                                            className={cn(
                                                'w-3.5 h-3.5 shrink-0',
                                                item.iconColor
                                            )}
                                        />
                                        <span className="text-[11px] font-bold opacity-75 truncate">
                                            {item.label}
                                        </span>
                                        <span className="text-xs sm:text-sm font-black tabular-nums">
                                            #{item.value || '-'}
                                        </span>
                                    </div>
                                );
                            })}
                        </Link>

                        {(equippedBadge || equippedFrame) && (
                            <Link
                                href="/student/shop"
                                className="flex flex-wrap items-center gap-1.5 sm:gap-2 pt-0.5"
                            >
                                {equippedBadge && (
                                    <span className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-xl bg-slate-900 text-white text-[11px] font-bold shadow-xs hover:bg-slate-800 transition-colors">
                                        {equippedBadge.component && (
                                            <span className="w-4 h-4 flex items-center justify-center shrink-0">
                                                <equippedBadge.component />
                                            </span>
                                        )}
                                        <span className="truncate max-w-[160px]">{equippedBadge.name}</span>
                                    </span>
                                )}
                                {equippedFrame && (
                                    <span className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-xl bg-indigo-50 hover:bg-indigo-100/80 border border-indigo-200 text-indigo-800 text-[11px] font-bold transition-colors">
                                        <span
                                            className="w-3.5 h-3.5 rounded-full shrink-0 border border-white shadow-xs"
                                            style={{ background: equippedFrame.assetUrl }}
                                        />
                                        <span className="truncate max-w-[160px]">{equippedFrame.name}</span>
                                    </span>
                                )}
                            </Link>
                        )}
                    </div>
                </section>

                {/* ── MACERA MODÜLLERİ & LİDERLİK ── */}
                <div className="lg:grid lg:grid-cols-12 lg:gap-6 space-y-5 lg:space-y-0">
                    {/* Sol Kolon */}
                    <div className="lg:col-span-8 space-y-5">
                        {/* Ana Oyun Modülleri */}
                        <section>
                            <div className="flex items-center justify-between mb-2.5 px-0.5">
                                <h2 className="text-slate-700 font-extrabold text-xs uppercase tracking-[0.12em] flex items-center gap-2">
                                    <span className="w-6 h-6 rounded-lg bg-emerald-100 border border-emerald-200 flex items-center justify-center">
                                        <Play className="w-3.5 h-3.5 text-emerald-600 fill-emerald-600" />
                                    </span>
                                    Maceraya Başla
                                </h2>
                                {stats.totalCourses > 0 && (
                                    <span className="text-[11px] font-bold text-slate-500 bg-white px-2.5 py-0.5 rounded-full border border-slate-200">
                                        {stats.totalCourses} Ders
                                    </span>
                                )}
                            </div>

                            <div className="space-y-2.5 sm:space-y-3">
                                {/* 1. Macera Haritası */}
                                <Link href="/student/soru-bankasi" className="block group">
                                    <div className="relative rounded-2xl sm:rounded-3xl bg-gradient-to-r from-sky-500 via-blue-500 to-indigo-500 border-2 border-sky-300/40 border-b-[5px] border-b-indigo-800/60 p-3.5 sm:p-4 shadow-[0_10px_24px_-10px_rgba(37,99,235,0.45)] hover:-translate-y-0.5 active:translate-y-[2px] transition-all duration-200 overflow-hidden">
                                        <div className="absolute inset-x-0 top-0 h-px bg-gradient-to-r from-transparent via-white/50 to-transparent" />
                                        <div className="absolute -right-3 -bottom-4 opacity-15 pointer-events-none">
                                            <Map className="w-24 h-24 text-white" />
                                        </div>
                                        <div className="relative flex items-center gap-3 sm:gap-4">
                                            <div className="w-11 h-11 sm:w-12 sm:h-12 rounded-2xl bg-white/25 backdrop-blur-sm border border-white/40 flex items-center justify-center shrink-0 shadow-inner group-hover:scale-105 transition-transform">
                                                <Map className="h-6 w-6 text-white" />
                                            </div>
                                            <div className="flex-1 min-w-0">
                                                <h3 className="font-headline font-black text-white text-base sm:text-lg leading-tight drop-shadow-sm">
                                                    Macera Haritası
                                                </h3>
                                                <p className="text-sky-50/90 text-xs sm:text-sm font-semibold mt-0.5 line-clamp-2 sm:truncate">
                                                    Testleri çöz, bölgelerin kilidini aç
                                                </p>
                                            </div>
                                            <div className="w-9 h-9 rounded-xl bg-white/20 border border-white/30 flex items-center justify-center shrink-0 text-white group-hover:translate-x-0.5 transition-transform">
                                                <ChevronRight className="h-5 w-5" />
                                            </div>
                                        </div>
                                    </div>
                                </Link>

                                {/* 2. Görev Yolculuğu */}
                                <Link href="/student/gorevler" className="block group">
                                    <div className="relative rounded-2xl sm:rounded-3xl bg-gradient-to-r from-violet-500 via-purple-500 to-fuchsia-500 border-2 border-purple-300/40 border-b-[5px] border-b-purple-900/60 p-3.5 sm:p-4 shadow-[0_10px_24px_-10px_rgba(147,51,234,0.42)] hover:-translate-y-0.5 active:translate-y-[2px] transition-all duration-200 overflow-hidden">
                                        <div className="absolute inset-x-0 top-0 h-px bg-gradient-to-r from-transparent via-white/50 to-transparent" />
                                        <div className="absolute -right-3 -bottom-4 opacity-15 pointer-events-none">
                                            <Compass className="w-24 h-24 text-white" />
                                        </div>
                                        <div className="relative flex items-center gap-3 sm:gap-4">
                                            <div className="w-11 h-11 sm:w-12 sm:h-12 rounded-2xl bg-white/25 backdrop-blur-sm border border-white/40 flex items-center justify-center shrink-0 shadow-inner group-hover:scale-105 transition-transform">
                                                <Compass className="h-6 w-6 text-white" />
                                            </div>
                                            <div className="flex-1 min-w-0">
                                                <h3 className="font-headline font-black text-white text-base sm:text-lg leading-tight drop-shadow-sm">
                                                    Görev Yolculuğu
                                                </h3>
                                                <p className="text-purple-50/90 text-xs sm:text-sm font-semibold mt-0.5 line-clamp-2 sm:truncate">
                                                    Oyunlarla konuları adım adım pekiştir
                                                </p>
                                            </div>
                                            <div className="w-9 h-9 rounded-xl bg-white/20 border border-white/30 flex items-center justify-center shrink-0 text-white group-hover:translate-x-0.5 transition-transform">
                                                <ChevronRight className="h-5 w-5" />
                                            </div>
                                        </div>
                                    </div>
                                </Link>

                                {/* 3. Büyük Elifba Macerası */}
                                <Link href="/elifba/macera" className="block group">
                                    <div className="relative rounded-2xl sm:rounded-3xl bg-gradient-to-r from-emerald-500 via-teal-500 to-cyan-500 border-2 border-emerald-300/45 border-b-[5px] border-b-teal-800/60 p-3.5 sm:p-4 shadow-[0_10px_24px_-10px_rgba(16,185,129,0.42)] hover:-translate-y-0.5 active:translate-y-[2px] transition-all duration-200 overflow-hidden">
                                        <div className="absolute inset-x-0 top-0 h-px bg-gradient-to-r from-transparent via-white/50 to-transparent" />
                                        <div className="absolute -right-3 -bottom-4 opacity-15 pointer-events-none">
                                            <BookOpen className="w-24 h-24 text-white" />
                                        </div>
                                        <div className="relative flex items-center gap-3 sm:gap-4">
                                            <div className="w-11 h-11 sm:w-12 sm:h-12 rounded-2xl bg-white/25 backdrop-blur-sm border border-white/40 flex items-center justify-center shrink-0 shadow-inner group-hover:scale-105 transition-transform text-xl sm:text-2xl">
                                                🗺️
                                            </div>
                                            <div className="flex-1 min-w-0">
                                                <div className="flex items-center flex-wrap gap-2">
                                                    <h3 className="font-headline font-black text-white text-base sm:text-lg leading-tight drop-shadow-sm">
                                                        Büyük Elifba Macerası
                                                    </h3>
                                                    <span className="bg-amber-300 text-amber-950 text-[10px] font-black px-2 py-0.5 rounded-full shadow-sm tabular-nums">
                                                        Adım {elifbaStage}/30
                                                    </span>
                                                </div>
                                                <p className="text-emerald-50/95 text-xs sm:text-sm font-semibold mt-0.5 line-clamp-2 sm:truncate">
                                                    {isDiyanetElifba
                                                        ? `Tamamlanan: ${elifbaCompleted}/30 • ⭐ ${elifbaStars} Yıldız`
                                                        : "Kur'an okumayı adım adım oyunla öğren"}
                                                </p>
                                            </div>
                                            <div className="w-9 h-9 rounded-xl bg-white/20 border border-white/30 flex items-center justify-center shrink-0 text-white group-hover:translate-x-0.5 transition-transform">
                                                <ChevronRight className="h-5 w-5" />
                                            </div>
                                        </div>
                                    </div>
                                </Link>
                            </div>
                        </section>

                        {/* Keşfet: Beyaz Kartlı Renkli Uygulama İkonları */}
                        <section>
                            <div className="flex items-center justify-between mb-2.5 px-0.5">
                                <h2 className="text-slate-700 font-extrabold text-xs uppercase tracking-[0.12em] flex items-center gap-2">
                                    <span className="w-6 h-6 rounded-lg bg-violet-100 border border-violet-200 flex items-center justify-center">
                                        <Star className="w-3.5 h-3.5 text-violet-600 fill-violet-500" />
                                    </span>
                                    Keşfet
                                </h2>
                            </div>

                            <div className="grid grid-cols-2 sm:grid-cols-4 gap-2.5 sm:gap-3">
                                {[
                                    {
                                        href: '/oyunlar',
                                        icon: Gamepad2,
                                        title: 'Etkinlikler',
                                        sub: 'Arcade Oyunlar',
                                        iconBox:
                                            'bg-gradient-to-br from-cyan-400 to-blue-500 shadow-[0_6px_14px_-4px_rgba(14,165,233,0.5)] text-white',
                                        hoverBorder: 'hover:border-sky-300',
                                        badge: 0,
                                    },
                                    {
                                        href: '/student/deneme',
                                        icon: FileCog,
                                        title: 'Denemeler',
                                        sub: 'Sınav Merkezi',
                                        iconBox:
                                            'bg-gradient-to-br from-violet-500 to-purple-600 shadow-[0_6px_14px_-4px_rgba(139,92,246,0.5)] text-white',
                                        hoverBorder: 'hover:border-violet-300',
                                        badge: examStats.pending,
                                    },
                                    {
                                        href: '/student/ders-notlari',
                                        icon: BookOpen,
                                        title: 'Ders Notları',
                                        sub: 'Özet & Panolar',
                                        iconBox:
                                            'bg-gradient-to-br from-indigo-500 to-blue-600 shadow-[0_6px_14px_-4px_rgba(99,102,241,0.5)] text-white',
                                        hoverBorder: 'hover:border-indigo-300',
                                        badge: 0,
                                    },
                                    {
                                        href: '/student/shop',
                                        icon: ShoppingCart,
                                        title: 'Mağaza',
                                        sub: 'Puan Harca',
                                        iconBox:
                                            'bg-gradient-to-br from-amber-400 to-orange-500 shadow-[0_6px_14px_-4px_rgba(245,158,11,0.5)] text-white',
                                        hoverBorder: 'hover:border-amber-300',
                                        badge: 0,
                                    },
                                ].map((card) => {
                                    const TileIcon = card.icon;
                                    return (
                                        <Link
                                            key={card.href}
                                            href={card.href}
                                            className="group block"
                                        >
                                            <div
                                                className={cn(
                                                    'relative h-full rounded-2xl border-2 border-slate-200/90 border-b-[4px] border-b-slate-300/80 bg-white p-3 sm:p-3.5 shadow-sm hover:-translate-y-0.5 active:translate-y-[1px] transition-all duration-200',
                                                    card.hoverBorder
                                                )}
                                            >
                                                <div className="flex items-start justify-between gap-2 mb-2.5">
                                                    <div
                                                        className={cn(
                                                            'w-10 h-10 rounded-xl flex items-center justify-center shrink-0 group-hover:scale-105 transition-transform',
                                                            card.iconBox
                                                        )}
                                                    >
                                                        <TileIcon className="h-5 w-5" />
                                                    </div>
                                                    {card.badge > 0 ? (
                                                        <span className="bg-rose-500 text-white text-[10px] font-black min-w-[20px] h-5 px-1.5 rounded-full flex items-center justify-center tabular-nums shadow-sm animate-bounce">
                                                            {card.badge}
                                                        </span>
                                                    ) : (
                                                        <ChevronRight className="w-4 h-4 text-slate-300 group-hover:text-slate-600 transition-colors mt-1" />
                                                    )}
                                                </div>
                                                <div className="min-w-0">
                                                    <p className="font-headline font-extrabold text-slate-900 text-sm sm:text-base leading-tight truncate">
                                                        {card.title}
                                                    </p>
                                                    <p className="text-slate-500 text-[11px] font-semibold mt-0.5 truncate">
                                                        {card.sub}
                                                    </p>
                                                </div>
                                            </div>
                                        </Link>
                                    );
                                })}
                            </div>
                        </section>
                    </div>

                    {/* Sağ Kolon: Günün Efsaneleri */}
                    <div className="lg:col-span-4 space-y-5">
                        <HardestWorkersToday />
                    </div>
                </div>
            </main>
        </div>
    );
}

export default function StudentDashboard() {
    return (
        <Suspense
            fallback={
                <div className="flex h-[100dvh] w-full items-center justify-center bg-[#f2f7ff]">
                    <div className="w-14 h-14 rounded-2xl bg-gradient-to-br from-sky-500 to-indigo-500 flex items-center justify-center shadow-lg">
                        <Sparkles
                            className="h-6 w-6 text-white animate-spin"
                            style={{ animationDuration: '2.5s' }}
                        />
                    </div>
                </div>
            }
        >
            <PageContent />
        </Suspense>
    );
}
