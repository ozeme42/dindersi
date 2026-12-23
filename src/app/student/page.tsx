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
    Brain,
    Clock,
    Crown,
    Eye,
    Flame,
    Gift,
    Globe2,
    School,
    Users,
    CheckCircle2,
    BarChart3,
    Layers,
} from 'lucide-react';
import { useRouter } from 'next/navigation';
import { useAuth } from '@/context/auth-context';
import { fetchCurriculumFresh } from '@/lib/curriculum-fetch';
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
import { getMasterySummaryAction } from '@/app/student/ustalik/actions';
import { formatMasteryDueLabel } from '@/lib/mastery';
import { Button } from '@/components/ui/button';
import Link from 'next/link';
import { cn } from '@/lib/utils';
import { UserAvatar } from '@/components/user-avatar';
import { Skeleton } from '@/components/ui/skeleton';
import { WHEEL_PRIZES } from '@/lib/wheel-prizes';

const MASTERY_LADDER_PREVIEW: {
    level: number;
    title: string;
    icon: React.ElementType;
    tile: string;
    text: string;
}[] = [
    { level: 1, title: 'Tanıma', icon: Eye, tile: 'from-sky-400 to-cyan-500', text: 'text-sky-200' },
    { level: 2, title: 'Anlama', icon: Brain, tile: 'from-indigo-500 to-blue-600', text: 'text-indigo-200' },
    { level: 3, title: 'Uygulama', icon: Target, tile: 'from-amber-400 to-orange-500', text: 'text-amber-200' },
    { level: 4, title: 'Ustalık', icon: Crown, tile: 'from-emerald-500 to-teal-500', text: 'text-emerald-200' },
];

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

    const rankStyles = [
        'bg-gradient-to-br from-amber-300 to-orange-400 text-amber-950 shadow-sm shadow-amber-500/25',
        'bg-gradient-to-br from-slate-200 to-slate-300 text-slate-700 shadow-sm shadow-slate-400/20',
        'bg-gradient-to-br from-orange-200 to-amber-300 text-orange-900 shadow-sm shadow-orange-400/20',
    ];

    return (
        <section className="relative overflow-hidden rounded-[28px] border border-amber-200/60 bg-gradient-to-br from-white/90 via-amber-50/60 to-orange-50/70 p-4 shadow-[0_24px_55px_-34px_rgba(15,23,42,0.35)] ring-1 ring-slate-900/[0.03] backdrop-blur-xl sm:p-5">
            <div className="pointer-events-none absolute -right-10 -top-12 h-36 w-36 rounded-full bg-amber-200/55 blur-2xl" />
            <div className="pointer-events-none absolute -bottom-12 -left-8 h-32 w-32 rounded-full bg-violet-200/30 blur-2xl" />

            <div className="relative mb-3 flex items-center justify-between gap-3">
                <div className="flex min-w-0 items-center gap-3">
                    <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-2xl bg-gradient-to-br from-amber-400 to-orange-500 text-white shadow-[0_10px_20px_-10px_rgba(245,158,11,0.85)]">
                        <Trophy className="h-4 w-4" />
                    </span>
                    <div className="min-w-0">
                        <h2 className="font-headline text-base font-black text-slate-900 sm:text-lg">
                            Günün Efsaneleri
                        </h2>
                        <p className="text-[11px] font-medium text-slate-400">
                            Bugün en çok çalışanlar
                        </p>
                    </div>
                </div>
                <Link
                    href="/leaderboard"
                    className="inline-flex h-8 shrink-0 items-center gap-0.5 rounded-full bg-amber-50 px-2.5 text-xs font-bold text-amber-700 transition-colors hover:bg-amber-100"
                >
                    Tümü
                    <ChevronRight className="h-3.5 w-3.5" />
                </Link>
            </div>

            <div className="relative divide-y divide-slate-100/90">
                {isLoading ? (
                    [1, 2, 3].map((i) => (
                        <div key={i} className="py-2.5">
                            <Skeleton className="h-11 w-full rounded-xl bg-slate-100" />
                        </div>
                    ))
                ) : dailyTop.length > 0 ? (
                    dailyTop.map((student, i) => (
                        <div
                            key={student.uid || i}
                            className="flex items-center justify-between gap-3 py-2.5 first:pt-0 last:pb-0"
                        >
                            <div className="flex min-w-0 items-center gap-2.5">
                                <span
                                    className={cn(
                                        'flex h-8 w-8 shrink-0 items-center justify-center rounded-xl text-xs font-black tabular-nums',
                                        rankStyles[i] || rankStyles[2]
                                    )}
                                >
                                    {i + 1}
                                </span>
                                <UserAvatar
                                    user={student}
                                    frameSize="sm"
                                    className="h-10 w-10 shrink-0 rounded-full ring-2 ring-white shadow-sm"
                                />
                                <div className="min-w-0">
                                    <p className="truncate text-sm font-extrabold text-slate-900">
                                        {student.displayName}
                                    </p>
                                    <p className="truncate text-[11px] font-medium text-slate-400">
                                        {student.class || 'Bugün aktif'}
                                    </p>
                                </div>
                            </div>
                            <span className="shrink-0 rounded-full border border-amber-200/70 bg-amber-50 px-2.5 py-1 text-[11px] font-black tabular-nums text-amber-700">
                                +{student.score} XP
                            </span>
                        </div>
                    ))
                ) : (
                    <div className="flex flex-col items-center gap-2 py-6 text-center">
                        <div className="flex h-12 w-12 items-center justify-center rounded-2xl bg-gradient-to-br from-amber-100 to-orange-100 text-amber-500 ring-1 ring-amber-200/70">
                            <Trophy className="h-5 w-5" />
                        </div>
                        <p className="text-sm font-extrabold text-slate-900">
                            İlk sırayı sen al
                        </p>
                        <p className="text-xs font-medium text-slate-500">
                            Bugün bir test çözerek listeye gir.
                        </p>
                        <Link
                            href="/student/soru-bankasi"
                            className="mt-1 inline-flex items-center gap-1 rounded-xl bg-slate-900 px-3.5 py-2 text-[11px] font-bold text-white transition-colors hover:bg-slate-800"
                        >
                            Hemen Başla
                            <ChevronRight className="h-3.5 w-3.5" />
                        </Link>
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
    const [masterySummary, setMasterySummary] = useState<{
        trackedConcepts: number;
        masteredConcepts: number;
        dueCount: number;
        nextDueAt: number | null;
    } | null>(null);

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
        if (loading || !user?.uid) return;
        let active = true;
        getMasterySummaryAction(user.uid)
            .then((res) => {
                if (!active || !res.success) return;
                setMasterySummary({
                    trackedConcepts: res.trackedConcepts,
                    masteredConcepts: res.masteredConcepts,
                    dueCount: res.dueCount,
                    nextDueAt: res.nextDueAt,
                });
            })
            .catch((e) => {
                console.warn('Mastery summary fetch warning:', e);
            });
        return () => {
            active = false;
        };
    }, [user?.uid, loading]);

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

                // Sıralama sayımları ve müfredat manifestosu ana sorgularla paralel çalışır.
                const classRanksPromise: Promise<{ classRank: number; branchRank: number }> = (async () => {
                    if (!user.class) return { classRank: 1, branchRank: 1 };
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
                        return {
                            classRank: (higherInGrade.data().count || 0) + 1,
                            branchRank: (higherInBranch.data().count || 0) + 1,
                        };
                    } catch (rErr) {
                        console.warn('Rank count error:', rErr);
                        return { classRank: 1, branchRank: 1 };
                    }
                })();

                const totalCoursesPromise: Promise<number> = (async () => {
                    try {
                        const mRes = await fetchCurriculumFresh('/curriculum/manifest.json');
                        if (mRes.ok) {
                            const mData = await mRes.json();
                            const studentGrade = user.class?.match(/\d+/)?.[0];
                            const group = mData.classGroups?.find(
                                (g: any) => g.name === studentGrade
                            );
                            return group?.courses?.length || 1;
                        }
                    } catch (mErr) {}
                    return 1;
                })();

                const [
                    examsSnapshot,
                    todayScoreSnapshot,
                    higherScoreUsers,
                    classRanks,
                    totalCoursesCount,
                ] = await Promise.all([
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
                    classRanksPromise,
                    totalCoursesPromise,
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
                const { classRank, branchRank } = classRanks;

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
            <div className="flex h-[100dvh] w-full items-center justify-center bg-[#f4f6fb]">
                <div className="flex flex-col items-center gap-4">
                    <div className="flex h-14 w-14 items-center justify-center rounded-2xl bg-gradient-to-br from-indigo-600 to-sky-500 shadow-lg shadow-indigo-500/25">
                        <Sparkles
                            className="h-6 w-6 animate-spin text-white"
                            style={{ animationDuration: '2.5s' }}
                        />
                    </div>
                    <p className="text-xs font-bold uppercase tracking-[0.2em] text-slate-400">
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

    const firstName =
        (user?.displayName || 'Öğrenci').trim().split(/\s+/)[0] || 'Öğrenci';

    const wheelGradient = `conic-gradient(${WHEEL_PRIZES.map(
        (prize, index) =>
            `${prize.color} ${((index / WHEEL_PRIZES.length) * 100).toFixed(2)}% ${(((index + 1) / WHEEL_PRIZES.length) * 100).toFixed(2)}%`
    ).join(', ')})`;
    const streakRemainder = localStreak % 7;
    const daysToWheel =
        localStreak > 0 && streakRemainder !== 0 ? 7 - streakRemainder : 7;
    const wheelStatusText = canSpinWheel
        ? 'Çeviri hakkın hazır!'
        : localStreak > 0 && streakRemainder === 0
          ? 'Bugün çevrildi · Yarın gel'
          : localStreak <= 0
            ? '7 günlük seriyle açılır'
            : `${daysToWheel} gün sonra açılır`;

    const elifbaData = (user as any)?.elifbaAdventure;
    const isDiyanetElifba = elifbaData?.curriculumVersion === 'diyanet_30';
    const elifbaStage = (isDiyanetElifba ? elifbaData?.unlockedStage : 1) || 1;
    const elifbaCompleted = isDiyanetElifba ? elifbaData?.completedCount || 0 : 0;
    const elifbaStars = isDiyanetElifba ? elifbaData?.totalStars || 0 : 0;

    const quickActions = [
        {
            href: '/student/soru-bankasi',
            icon: Map,
            title: 'Macera Haritası',
            sub: 'Testleri çöz, bölgeleri aç',
            iconCls:
                'bg-gradient-to-br from-indigo-500 to-blue-600 shadow-[0_12px_24px_-12px_rgba(79,70,229,0.9)]',
            glowCls: 'bg-indigo-200/60',
            cardCls: 'border-indigo-100/90 from-indigo-50 via-white to-sky-50',
            badge: null as string | null,
        },
        {
            href: '/student/gorevler',
            icon: Compass,
            title: 'Görev Yolculuğu',
            sub: 'Adım adım görevler',
            iconCls:
                'bg-gradient-to-br from-violet-500 to-fuchsia-500 shadow-[0_12px_24px_-12px_rgba(139,92,246,0.9)]',
            glowCls: 'bg-violet-200/60',
            cardCls: 'border-violet-100/90 from-violet-50 via-white to-fuchsia-50',
            badge: null as string | null,
        },
        {
            href: '/elifba/macera',
            icon: Sparkles,
            title: 'Elifba Macerası',
            sub: isDiyanetElifba
                ? `${elifbaCompleted}/30 tamamlandı · ${elifbaStars} yıldız`
                : "Kur'an okumayı öğren",
            iconCls:
                'bg-gradient-to-br from-emerald-500 to-teal-500 shadow-[0_12px_24px_-12px_rgba(16,185,129,0.9)]',
            glowCls: 'bg-emerald-200/60',
            cardCls: 'border-emerald-100/90 from-emerald-50 via-white to-teal-50',
            badge: isDiyanetElifba ? `Adım ${elifbaStage}/30` : null,
        },
        {
            href: '/student/ders-notlari',
            icon: BookOpen,
            title: 'Ders Notları',
            sub: 'Özet ve kavramlar',
            iconCls:
                'bg-gradient-to-br from-sky-500 to-cyan-500 shadow-[0_12px_24px_-12px_rgba(14,165,233,0.9)]',
            glowCls: 'bg-sky-200/60',
            cardCls: 'border-sky-100/90 from-sky-50 via-white to-cyan-50',
            badge: null as string | null,
        },
    ];

    const shortcuts = [
        {
            href: '/oyunlar',
            icon: Gamepad2,
            label: 'Etkinlikler',
            iconCls:
                'bg-gradient-to-br from-cyan-400 to-sky-500 text-white shadow-[0_10px_20px_-12px_rgba(14,165,233,0.9)] ring-white/40',
            badge: 0,
        },
        {
            href: '/student/deneme',
            icon: FileCog,
            label: 'Denemeler',
            iconCls:
                'bg-gradient-to-br from-purple-500 to-fuchsia-500 text-white shadow-[0_10px_20px_-12px_rgba(168,85,247,0.9)] ring-white/40',
            badge: examStats.pending,
        },
        {
            href: '/student/gelisim',
            icon: BarChart3,
            label: 'Başarım',
            iconCls:
                'bg-gradient-to-br from-teal-400 to-emerald-500 text-white shadow-[0_10px_20px_-12px_rgba(20,184,166,0.9)] ring-white/40',
            badge: 0,
        },
        {
            href: '/student/shop',
            icon: ShoppingCart,
            label: 'Mağaza',
            iconCls:
                'bg-gradient-to-br from-amber-400 to-orange-500 text-white shadow-[0_10px_20px_-12px_rgba(245,158,11,0.9)] ring-white/40',
            badge: 0,
        },
    ];

    const ranks = [
        { label: 'Genel', value: stats.generalRank, icon: Globe2, color: 'text-sky-300' },
        { label: 'Okul', value: stats.classRank, icon: School, color: 'text-violet-300' },
        { label: 'Şube', value: stats.branchRank, icon: Users, color: 'text-amber-300' },
    ];

    return (
        <div className="relative min-h-[100dvh] overflow-x-hidden bg-[#f4f6fb] text-slate-900">
            {/* Yumuşak premium arka plan ışıkları */}
            <div className="pointer-events-none fixed inset-0 z-0 overflow-hidden">
                <div className="absolute -top-40 left-1/2 h-[440px] w-[820px] -translate-x-1/2 rounded-full bg-indigo-200/40 blur-[130px]" />
                <div className="absolute right-[-12%] top-1/3 h-[360px] w-[360px] rounded-full bg-sky-200/40 blur-[110px]" />
                <div className="absolute bottom-[-8%] left-[-8%] h-[340px] w-[340px] rounded-full bg-emerald-200/30 blur-[110px]" />
                <div
                    className="absolute inset-0 opacity-[0.32]"
                    style={{
                        backgroundImage:
                            'linear-gradient(to right, rgba(148,163,184,0.14) 1px, transparent 1px), linear-gradient(to bottom, rgba(148,163,184,0.14) 1px, transparent 1px)',
                        backgroundSize: '48px 48px',
                        maskImage:
                            'radial-gradient(ellipse 80% 55% at 50% 0%, black 15%, transparent 75%)',
                        WebkitMaskImage:
                            'radial-gradient(ellipse 80% 55% at 50% 0%, black 15%, transparent 75%)',
                    }}
                />
            </div>

            {/* ÜST UYGULAMA BARI */}
            <header className="sticky top-0 z-40 border-b border-white/60 bg-white/75 shadow-[0_8px_30px_-24px_rgba(15,23,42,0.35)] backdrop-blur-2xl">
                <div className="mx-auto flex h-16 w-full max-w-5xl items-center justify-between gap-3 px-4 sm:px-6">
                    <Link
                        href="/student/profile"
                        className="group flex min-w-0 items-center gap-3"
                    >
                        <div className="relative shrink-0">
                            <div className="rounded-full bg-gradient-to-br from-indigo-500 via-sky-400 to-emerald-400 p-[2px] shadow-[0_8px_20px_-8px_rgba(79,70,229,0.55)]">
                                <div className="rounded-full bg-white p-[2px]">
                                    <UserAvatar
                                        user={user}
                                        frameSize="md"
                                        className="h-8 w-8 rounded-full transition-transform group-hover:scale-105 sm:h-9 sm:w-9"
                                    />
                                </div>
                            </div>
                            <span className="absolute -bottom-1 -right-1 z-20 rounded-full border-2 border-white bg-slate-900 px-1.5 py-0.5 text-[9px] font-black leading-none text-white tabular-nums">
                                {level}
                            </span>
                        </div>
                        <div className="min-w-0">
                            <p className="text-[10px] font-bold uppercase tracking-[0.14em] text-slate-400">
                                Öğrenci Paneli
                            </p>
                            <p className="truncate text-sm font-extrabold leading-tight text-slate-900 transition-colors group-hover:text-indigo-600">
                                {user?.displayName || 'Öğrenci'}
                            </p>
                        </div>
                    </Link>

                    <div className="flex shrink-0 items-center gap-2">
                        <div
                            title="Günlük Seri"
                            className="flex h-9 items-center gap-1.5 rounded-full border border-orange-200/70 bg-gradient-to-b from-orange-50 to-white px-3 shadow-[0_8px_18px_-14px_rgba(249,115,22,0.7)]"
                        >
                            <Flame className="h-4 w-4 shrink-0 fill-orange-400 text-orange-500" />
                            <span className="text-xs font-black leading-none text-orange-700 tabular-nums sm:text-sm">
                                {localStreak}
                            </span>
                        </div>

                        <Link
                            href="/student/shop"
                            title="Toplam XP ve Mağaza"
                            className="flex h-9 items-center gap-1.5 rounded-full bg-gradient-to-b from-slate-900 to-slate-800 px-3 shadow-[0_10px_22px_-12px_rgba(15,23,42,0.8)] transition-all hover:brightness-110"
                        >
                            <Zap className="h-3.5 w-3.5 shrink-0 fill-amber-300 text-amber-300" />
                            <span className="text-xs font-black leading-none text-white tabular-nums sm:text-sm">
                                {liveScore.toLocaleString()}
                            </span>
                        </Link>

                        <Button
                            onClick={handleLogout}
                            variant="ghost"
                            size="icon"
                            aria-label="Çıkış Yap"
                            className="h-9 w-9 rounded-full border border-slate-200/80 bg-white/80 text-slate-400 transition-colors hover:bg-rose-50 hover:text-rose-600 md:hidden"
                        >
                            <LogOut className="h-4 w-4" />
                        </Button>
                    </div>
                </div>
            </header>

            <main className="relative z-10 mx-auto w-full max-w-5xl space-y-5 px-4 pb-28 pt-5 sm:px-6 md:pb-10">
                {/* ÖZET KARTI */}
                <section className="relative overflow-hidden rounded-[28px] bg-gradient-to-br from-[#0a1533] via-[#111e49] to-[#0a1126] p-4 text-white shadow-[0_26px_60px_-32px_rgba(15,23,42,0.7)] ring-1 ring-white/10 sm:p-5">
                    <div className="pointer-events-none absolute inset-0 overflow-hidden">
                        <div className="absolute -right-16 -top-24 h-64 w-64 rounded-full bg-sky-400/25 blur-3xl" />
                        <div className="absolute -bottom-24 -left-16 h-56 w-56 rounded-full bg-emerald-400/20 blur-3xl" />
                        <div className="absolute inset-x-0 top-0 h-px bg-gradient-to-r from-transparent via-white/60 to-transparent" />
                    </div>

                    <div className="relative">
                        <div className="flex items-start justify-between gap-3">
                            <div className="min-w-0">
                                <p className="flex items-center gap-1.5 text-[10px] font-bold uppercase tracking-[0.2em] text-sky-200/70">
                                    <Sparkles className="h-3.5 w-3.5 text-amber-300" />
                                    Kişisel Öğrenme Paneli
                                </p>
                                <h1 className="mt-1 font-headline text-xl font-black leading-tight sm:text-2xl">
                                    Merhaba, {firstName}
                                </h1>
                                <p className="mt-1 text-[11px] font-medium text-sky-100/60 sm:text-xs">
                                    {isGoalReached
                                        ? 'Bugünkü hedefini tamamladın, harika gidiyorsun.'
                                        : 'Öğrenmeye devam et, bugünün hedefi seni bekliyor.'}
                                </p>
                            </div>
                            <div className="flex shrink-0 items-center gap-2 rounded-2xl border border-white/10 bg-white/[0.07] px-2.5 py-2 backdrop-blur-md">
                                <span className="flex h-9 w-9 items-center justify-center rounded-xl bg-gradient-to-br from-emerald-400 to-sky-400 text-sm font-black text-slate-950 tabular-nums">
                                    {level}
                                </span>
                                <div className="hidden sm:block">
                                    <p className="text-[9px] font-bold uppercase tracking-wider text-sky-100/50">
                                        Seviye
                                    </p>
                                    <p className="text-[11px] font-extrabold text-white tabular-nums">
                                        {liveScore.toLocaleString()} XP
                                    </p>
                                </div>
                            </div>
                        </div>

                        <div className="mt-4">
                            <div className="mb-1.5 flex items-center justify-between gap-2 text-[11px] font-bold">
                                <span className="text-sky-100/75">
                                    Seviye {level}
                                </span>
                                <span className="text-sky-100/50 tabular-nums">
                                    {xpToNextLevel} XP sonra yeni seviye
                                </span>
                            </div>
                            <div className="h-2.5 w-full overflow-hidden rounded-full bg-white/10 ring-1 ring-inset ring-white/5">
                                <div
                                    className="relative h-full rounded-full bg-gradient-to-r from-emerald-400 via-teal-300 to-sky-400 shadow-[0_0_18px_rgba(56,189,248,0.45)] transition-all duration-700 ease-out"
                                    style={{
                                        width: `${Math.max(progressToNextLevel, 5)}%`,
                                    }}
                                >
                                    <div className="absolute inset-x-1 top-0.5 h-[2px] rounded-full bg-white/50" />
                                </div>
                            </div>
                        </div>

                        <Link
                            href="/leaderboard"
                            className="group mt-4 flex items-center justify-between gap-2 rounded-2xl border border-white/10 bg-white/[0.06] px-3 py-2.5 backdrop-blur-md transition-colors hover:bg-white/[0.1]"
                        >
                            <span className="flex items-center gap-1.5 text-[11px] font-bold text-sky-100/70 shrink-0">
                                <Trophy className="h-3.5 w-3.5 text-amber-300" />
                                <span className="hidden sm:inline">Sıralamalar</span>
                            </span>
                            <div className="flex min-w-0 flex-1 items-center justify-end gap-2.5 sm:gap-4">
                                {ranks.map((item) => {
                                    const RankIcon = item.icon;
                                    return (
                                        <span
                                            key={item.label}
                                            className="flex items-center gap-1 whitespace-nowrap"
                                        >
                                            <RankIcon
                                                className={cn(
                                                    'h-3.5 w-3.5 shrink-0',
                                                    item.color
                                                )}
                                            />
                                            <span className="text-[10px] font-semibold text-sky-100/50">
                                                {item.label}
                                            </span>
                                            <span className="text-xs font-black text-white tabular-nums">
                                                #{item.value || '-'}
                                            </span>
                                        </span>
                                    );
                                })}
                            </div>
                            <ChevronRight className="h-3.5 w-3.5 shrink-0 text-sky-100/40 transition-transform group-hover:translate-x-0.5" />
                        </Link>
                    </div>
                </section>

                {/* HIZLI BAŞLA */}
                <section>
                    <div className="mb-3 flex items-center justify-between gap-3 px-1">
                        <div>
                            <p className="text-[10px] font-bold uppercase tracking-[0.18em] text-slate-400">
                                Öğrenme Modülleri
                            </p>
                            <h2 className="mt-0.5 font-headline text-base font-black text-slate-900 sm:text-lg">
                                Hızlı Başla
                            </h2>
                        </div>
                        <span className="rounded-full border border-white/80 bg-white/80 px-3 py-1 text-[11px] font-bold text-slate-500 shadow-sm backdrop-blur">
                            {stats.totalCourses} ders
                        </span>
                    </div>

                    <div className="grid grid-cols-2 gap-3 lg:grid-cols-4">
                        {quickActions.map((action) => {
                            const ActionIcon = action.icon;
                            return (
                                <Link
                                    key={action.href}
                                    href={action.href}
                                    className={cn(
                                        'group relative overflow-hidden rounded-[26px] border bg-gradient-to-br p-4 shadow-[0_20px_45px_-30px_rgba(15,23,42,0.35)] ring-1 ring-slate-900/[0.02] backdrop-blur-xl transition-all duration-200 hover:-translate-y-1 hover:shadow-[0_26px_50px_-28px_rgba(15,23,42,0.4)]',
                                        action.cardCls
                                    )}
                                >
                                    <div
                                        className={cn(
                                            'pointer-events-none absolute -right-8 -top-8 h-24 w-24 rounded-full blur-2xl',
                                            action.glowCls
                                        )}
                                    />
                                    <div className="relative flex items-start justify-between gap-2">
                                        <span
                                            className={cn(
                                                'flex h-11 w-11 items-center justify-center rounded-2xl text-white transition-transform group-hover:scale-105',
                                                action.iconCls
                                            )}
                                        >
                                            <ActionIcon className="h-5 w-5" />
                                        </span>
                                        {action.badge ? (
                                            <span className="rounded-full border border-slate-200/70 bg-white/90 px-2 py-1 text-[10px] font-bold text-slate-600 tabular-nums">
                                                {action.badge}
                                            </span>
                                        ) : (
                                            <span className="flex h-7 w-7 items-center justify-center rounded-full bg-slate-50 text-slate-400 ring-1 ring-slate-100 transition-all group-hover:translate-x-0.5 group-hover:text-slate-600">
                                                <ChevronRight className="h-4 w-4" />
                                            </span>
                                        )}
                                    </div>
                                    <div className="relative mt-3.5 min-w-0">
                                        <h3 className="font-headline text-sm font-black leading-tight text-slate-900 sm:text-base">
                                            {action.title}
                                        </h3>
                                        <p className="mt-1 line-clamp-2 text-[11px] font-medium text-slate-500 sm:text-xs">
                                            {action.sub}
                                        </p>
                                    </div>
                                </Link>
                            );
                        })}
                    </div>
                </section>

                {/* KISAYOLLAR */}
                <section className="rounded-[26px] border border-white/80 bg-gradient-to-r from-sky-50/90 via-white/90 to-amber-50/80 p-2.5 shadow-[0_20px_45px_-32px_rgba(15,23,42,0.35)] ring-1 ring-slate-900/[0.03] backdrop-blur-xl">
                    <div className="grid grid-cols-4 gap-1">
                        {shortcuts.map((item) => {
                            const ItemIcon = item.icon;
                            return (
                                <Link
                                    key={item.href}
                                    href={item.href}
                                    className="group relative flex flex-col items-center gap-2 rounded-2xl px-2 py-3 transition-colors hover:bg-slate-50"
                                >
                                    <span
                                        className={cn(
                                            'relative flex h-11 w-11 items-center justify-center rounded-2xl ring-1 transition-transform group-hover:-translate-y-0.5 group-active:scale-95',
                                            item.iconCls
                                        )}
                                    >
                                        <ItemIcon className="h-5 w-5" />
                                        {item.badge > 0 && (
                                            <span className="absolute -right-1.5 -top-1.5 flex h-5 min-w-[20px] items-center justify-center rounded-full bg-rose-500 px-1 text-[10px] font-black text-white ring-2 ring-white tabular-nums">
                                                {item.badge}
                                            </span>
                                        )}
                                    </span>
                                    <span className="truncate text-[11px] font-bold text-slate-600 sm:text-xs">
                                        {item.label}
                                    </span>
                                </Link>
                            );
                        })}
                    </div>
                </section>

                {/* USTALIK MERDİVENİ */}
                <section className="relative overflow-hidden rounded-[28px] bg-gradient-to-br from-[#1b1040] via-[#2a145c] to-[#101433] p-4 text-white shadow-[0_26px_60px_-34px_rgba(76,29,149,0.8)] ring-1 ring-white/10 sm:rounded-[30px] sm:p-5">
                    <div className="pointer-events-none absolute inset-0 overflow-hidden">
                        <div className="absolute -right-16 -top-24 h-56 w-56 rounded-full bg-fuchsia-500/30 blur-3xl" />
                        <div className="absolute -bottom-24 -left-16 h-52 w-52 rounded-full bg-sky-400/25 blur-3xl" />
                        <div className="absolute inset-x-0 top-0 h-px bg-gradient-to-r from-transparent via-white/50 to-transparent" />
                    </div>

                    <div className="relative">
                        <div className="flex items-start justify-between gap-3">
                            <div className="flex min-w-0 items-start gap-3">
                                <span className="flex h-11 w-11 shrink-0 items-center justify-center rounded-2xl border border-white/20 bg-white/10 text-white shadow-inner backdrop-blur">
                                    <Layers className="h-5 w-5" />
                                </span>
                                <div className="min-w-0">
                                    <p className="flex items-center gap-1.5 text-[10px] font-bold uppercase tracking-[0.18em] text-fuchsia-200/80">
                                        <Sparkles className="h-3.5 w-3.5 text-amber-300" />
                                        Aralıklı Tekrar
                                    </p>
                                    <h2 className="mt-0.5 font-headline text-lg font-black leading-tight sm:text-xl">
                                        Ustalık Merdiveni
                                    </h2>
                                    <p className="mt-1 max-w-xl text-[11px] font-medium leading-snug text-violet-100/75 sm:text-xs">
                                        {masterySummary
                                            ? masterySummary.dueCount > 0
                                                ? `${masterySummary.dueCount} kavram bugün tekrar bekliyor.`
                                                : masterySummary.trackedConcepts > 0
                                                  ? masterySummary.nextDueAt
                                                      ? `Bugün tekrar yok. Sıradaki tekrar: ${formatMasteryDueLabel(masterySummary.nextDueAt)}.`
                                                      : 'Tüm tekrarlarını tamamladın.'
                                                  : 'Yanlış yaptığın kavramlar otomatik olarak tekrar havuzuna eklenir.'
                                            : 'Tekrar et, basamak atla, öğrendiklerini kalıcı hale getir.'}
                                    </p>
                                </div>
                            </div>
                            {masterySummary && masterySummary.dueCount > 0 ? (
                                <span className="flex shrink-0 items-center gap-1.5 rounded-full border border-amber-300/30 bg-amber-400/15 px-2.5 py-1.5 text-[10px] font-black text-amber-100 backdrop-blur">
                                    <span className="relative flex h-2 w-2">
                                        <span className="absolute inline-flex h-full w-full animate-ping rounded-full bg-amber-300 opacity-70" />
                                        <span className="relative inline-flex h-2 w-2 rounded-full bg-amber-300" />
                                    </span>
                                    Bugün
                                </span>
                            ) : null}
                        </div>

                        <div className="mt-4 grid grid-cols-3 gap-2 sm:gap-2.5">
                            <div className="rounded-2xl border border-white/10 bg-white/[0.07] px-2.5 py-2.5 backdrop-blur-md sm:px-3.5">
                                <div className="flex items-center gap-1.5 text-[9px] font-bold uppercase tracking-wider text-violet-100/60 sm:text-[10px]">
                                    <BookOpen className="h-3.5 w-3.5 shrink-0 text-sky-300" />
                                    <span className="truncate">Takipte</span>
                                </div>
                                <p className="mt-1 flex items-baseline gap-1 text-xl font-black tabular-nums leading-none text-white sm:text-2xl">
                                    {masterySummary?.trackedConcepts ?? 0}
                                    <span className="text-[10px] font-bold text-violet-100/60">kavram</span>
                                </p>
                            </div>
                            <div
                                className={cn(
                                    'rounded-2xl border px-2.5 py-2.5 backdrop-blur-md sm:px-3.5',
                                    masterySummary && masterySummary.dueCount > 0
                                        ? 'border-amber-300/25 bg-amber-400/10'
                                        : 'border-white/10 bg-white/[0.07]'
                                )}
                            >
                                <div className="flex items-center gap-1.5 text-[9px] font-bold uppercase tracking-wider text-violet-100/60 sm:text-[10px]">
                                    <Clock
                                        className={cn(
                                            'h-3.5 w-3.5 shrink-0',
                                            masterySummary && masterySummary.dueCount > 0
                                                ? 'text-amber-300'
                                                : 'text-violet-200/70'
                                        )}
                                    />
                                    <span className="truncate">Bugün</span>
                                </div>
                                <p
                                    className={cn(
                                        'mt-1 flex items-baseline gap-1 text-xl font-black tabular-nums leading-none sm:text-2xl',
                                        masterySummary && masterySummary.dueCount > 0
                                            ? 'text-amber-200'
                                            : 'text-white'
                                    )}
                                >
                                    {masterySummary?.dueCount ?? 0}
                                    <span className="text-[10px] font-bold text-violet-100/60">tekrar</span>
                                </p>
                            </div>
                            <div className="rounded-2xl border border-white/10 bg-white/[0.07] px-2.5 py-2.5 backdrop-blur-md sm:px-3.5">
                                <div className="flex items-center gap-1.5 text-[9px] font-bold uppercase tracking-wider text-violet-100/60 sm:text-[10px]">
                                    <Crown className="h-3.5 w-3.5 shrink-0 text-emerald-300" />
                                    <span className="truncate">Ustalaşan</span>
                                </div>
                                <p className="mt-1 flex items-baseline gap-1 text-xl font-black tabular-nums leading-none text-emerald-300 sm:text-2xl">
                                    {masterySummary?.masteredConcepts ?? 0}
                                    <span className="text-[10px] font-bold text-violet-100/60">kavram</span>
                                </p>
                            </div>
                        </div>

                        <div className="mt-3 rounded-2xl border border-white/10 bg-white/[0.05] p-2.5 backdrop-blur-md sm:p-3">
                            <div className="flex items-center justify-between gap-2 px-0.5">
                                <span className="text-[9px] font-black uppercase tracking-[0.16em] text-violet-100/50 sm:text-[10px]">
                                    4 Basamaklı Yol
                                </span>
                                <span className="rounded-full border border-white/10 bg-white/5 px-2 py-0.5 text-[9px] font-extrabold text-violet-100/60">
                                    1 → 3 → 7 → 14 gün
                                </span>
                            </div>
                            <div className="relative mt-2.5 grid grid-cols-4 gap-1.5 sm:gap-2">
                                <span className="pointer-events-none absolute left-[12%] right-[12%] top-4 h-0.5 rounded-full bg-gradient-to-r from-sky-400/40 via-amber-300/40 to-emerald-400/40" />
                                {MASTERY_LADDER_PREVIEW.map((step) => {
                                    const StepIcon = step.icon;
                                    return (
                                        <div
                                            key={step.level}
                                            className="relative flex flex-col items-center gap-1.5 text-center"
                                        >
                                            <span
                                                className={cn(
                                                    'relative z-10 flex h-8 w-8 items-center justify-center rounded-xl bg-gradient-to-br text-white shadow-md ring-2 ring-[#1b1040]/70 sm:h-9 sm:w-9',
                                                    step.tile
                                                )}
                                            >
                                                <StepIcon className="h-3.5 w-3.5 sm:h-4 sm:w-4" />
                                                <span className="absolute -right-1 -top-1 flex h-4 w-4 items-center justify-center rounded-full border border-white/30 bg-[#1b1040] text-[8px] font-black leading-none text-white">
                                                    {step.level}
                                                </span>
                                            </span>
                                            <span
                                                className={cn(
                                                    'text-[9px] font-extrabold leading-none sm:text-[10px]',
                                                    step.text
                                                )}
                                            >
                                                {step.title}
                                            </span>
                                        </div>
                                    );
                                })}
                            </div>
                        </div>

                        <div className="mt-3.5 flex items-center gap-2">
                            <Link
                                href="/student/ustalik"
                                className={cn(
                                    'inline-flex h-11 min-w-0 flex-1 items-center justify-center gap-1.5 rounded-2xl px-4 text-xs font-black transition-all active:scale-[0.98] sm:flex-none sm:px-5',
                                    masterySummary && masterySummary.dueCount > 0
                                        ? 'bg-gradient-to-r from-violet-500 via-fuchsia-500 to-fuchsia-600 text-white shadow-[0_14px_28px_-14px_rgba(217,70,239,0.9)] hover:brightness-110'
                                        : 'bg-white text-violet-800 shadow-sm hover:bg-violet-50'
                                )}
                            >
                                <span className="truncate">
                                    {masterySummary && masterySummary.dueCount > 0
                                        ? 'Tekrara Başla'
                                        : 'Merdivene Git'}
                                </span>
                                <ChevronRight className="h-4 w-4 shrink-0" />
                            </Link>
                            <Link
                                href="/student/ustalik/harita"
                                className="inline-flex h-11 shrink-0 items-center justify-center gap-1.5 rounded-2xl border border-white/15 bg-white/10 px-3.5 text-xs font-extrabold text-white backdrop-blur transition-colors hover:bg-white/15 active:scale-[0.98] sm:px-4"
                            >
                                <Map className="h-4 w-4" />
                                <span className="hidden sm:inline">Ünite Haritası</span>
                                <span className="sm:hidden">Harita</span>
                            </Link>
                        </div>
                    </div>
                </section>

                {/* GÜNLÜK HEDEF & ŞANS ÇARKI / LİDERLİK */}
                <div className="grid gap-5 lg:grid-cols-2">
                    <section className="relative overflow-hidden rounded-[26px] border border-amber-200/70 bg-gradient-to-br from-amber-50/90 via-white/90 to-orange-50/80 p-3.5 shadow-[0_24px_55px_-34px_rgba(245,158,11,0.45)] ring-1 ring-slate-900/[0.03] backdrop-blur-xl sm:p-4">
                        <div className="pointer-events-none absolute -right-12 -top-14 h-40 w-40 rounded-full bg-amber-200/60 blur-2xl" />
                        <div className="pointer-events-none absolute -bottom-16 -left-10 h-36 w-36 rounded-full bg-rose-200/30 blur-2xl" />

                        <div className="relative mb-2.5 flex items-center gap-2.5">
                            <span className="flex h-8 w-8 shrink-0 items-center justify-center rounded-xl bg-gradient-to-br from-amber-400 to-orange-500 text-white shadow-[0_8px_16px_-8px_rgba(245,158,11,0.85)]">
                                <Gift className="h-3.5 w-3.5" />
                            </span>
                            <div className="min-w-0">
                                <p className="text-[9px] font-bold uppercase tracking-[0.14em] text-amber-600/80 leading-none">
                                    Haftalık Seri Bonusu
                                </p>
                                <h2 className="mt-1 font-headline text-sm font-black text-slate-900 sm:text-base">
                                    Günlük Hedef &amp; Şans Çarkı
                                </h2>
                            </div>
                        </div>

                        {/* Günlük Hedef */}
                        <div
                            className={cn(
                                'relative overflow-hidden rounded-xl border px-2.5 py-2 shadow-[0_10px_24px_-18px_rgba(245,158,11,0.55)] backdrop-blur-sm',
                                isGoalReached
                                    ? 'border-emerald-200/80 bg-gradient-to-r from-emerald-50/95 via-white/85 to-teal-50/90'
                                    : 'border-amber-200/75 bg-gradient-to-r from-amber-50/95 via-white/85 to-orange-50/90'
                            )}
                        >
                            <div className="pointer-events-none absolute -right-5 -top-6 h-16 w-16 rounded-full bg-amber-200/45 blur-xl" />
                            <div className="relative flex items-center gap-2.5">
                                <span
                                    className={cn(
                                        'flex h-8 w-8 shrink-0 items-center justify-center rounded-xl text-white shadow-[0_8px_16px_-8px_rgba(245,158,11,0.9)]',
                                        isGoalReached
                                            ? 'bg-gradient-to-br from-emerald-400 to-teal-500'
                                            : 'bg-gradient-to-br from-amber-400 to-orange-500'
                                    )}
                                >
                                    {isGoalReached ? (
                                        <CheckCircle2 className="h-4 w-4" />
                                    ) : (
                                        <Target className="h-4 w-4" />
                                    )}
                                </span>
                                <div className="min-w-0 flex-1">
                                    <div className="flex items-center justify-between gap-2">
                                        <span className="flex min-w-0 items-center gap-1.5">
                                            <span className="text-[11px] font-extrabold text-slate-800">
                                                Günlük Hedef
                                            </span>
                                            <span
                                                className={cn(
                                                    'rounded-full px-1.5 py-0.5 text-[9px] font-extrabold',
                                                    isGoalReached
                                                        ? 'bg-emerald-100 text-emerald-700'
                                                        : 'bg-amber-100/90 text-amber-700'
                                                )}
                                            >
                                                {isGoalReached
                                                    ? 'Tamamlandı'
                                                    : `%${Math.round(progressToDailyGoal)}`}
                                            </span>
                                        </span>
                                        <span className="shrink-0 text-[11px] font-black tabular-nums text-slate-900">
                                            {stats.todayScore}
                                            <span className="font-semibold text-slate-400">
                                                /{dailyGoal} XP
                                            </span>
                                        </span>
                                    </div>
                                    <div className="mt-1.5 h-2 w-full overflow-hidden rounded-full bg-white/80 ring-1 ring-inset ring-amber-900/[0.06]">
                                        <div
                                            className={cn(
                                                'relative h-full rounded-full transition-all duration-700 ease-out',
                                                isGoalReached
                                                    ? 'bg-gradient-to-r from-emerald-400 to-teal-400 shadow-[0_0_12px_rgba(52,211,153,0.45)]'
                                                    : 'bg-gradient-to-r from-amber-400 via-orange-400 to-rose-400 shadow-[0_0_12px_rgba(251,146,60,0.45)]'
                                            )}
                                            style={{
                                                width: `${Math.max(
                                                    progressToDailyGoal,
                                                    stats.todayScore > 0 ? 5 : 0
                                                )}%`,
                                            }}
                                        >
                                            <span className="absolute inset-x-1 top-0.5 h-[2px] rounded-full bg-white/45" />
                                        </div>
                                    </div>
                                </div>
                            </div>
                        </div>

                        {/* Şans Çarkı */}
                        <div className="relative mt-2.5 flex items-center gap-2.5 rounded-xl border border-amber-200/60 bg-gradient-to-br from-[#1b1406] via-[#241908] to-[#131026] px-2.5 py-2 text-white shadow-[inset_0_1px_0_rgba(255,255,255,0.08)]">
                            <div className="pointer-events-none absolute -bottom-10 -left-6 h-28 w-28 rounded-full bg-fuchsia-500/15 blur-2xl" />
                            <div className="relative h-12 w-12 shrink-0">
                                <div className="relative h-full w-full rounded-full bg-[conic-gradient(from_0deg,#fde68a,#b45309,#fef3c7,#d97706,#78350f,#fbbf24,#fde68a)] p-[3px] shadow-[0_10px_22px_-10px_rgba(0,0,0,0.85)]">
                                    <div
                                        className="h-full w-full rounded-full ring-1 ring-slate-950/70"
                                        style={{ background: wheelGradient }}
                                    />
                                </div>
                                <div className="absolute inset-0 flex items-center justify-center">
                                    <span className="flex h-5 w-5 items-center justify-center rounded-full border border-amber-300/80 bg-slate-950">
                                        <Sparkles className="h-2.5 w-2.5 text-amber-300" />
                                    </span>
                                </div>
                            </div>
                            <div className="relative min-w-0 flex-1">
                                <div className="flex items-center gap-1.5">
                                    <h3 className="font-headline text-sm font-black leading-tight text-white">
                                        Şans Çarkı
                                    </h3>
                                    <span className="inline-flex items-center gap-0.5 rounded-md border border-white/10 bg-white/[0.06] px-1.5 py-0.5 text-[9px] font-bold text-amber-100/80 tabular-nums">
                                        <Flame className="h-2.5 w-2.5 text-orange-300" />
                                        {localStreak} gün
                                    </span>
                                </div>
                                <p className="mt-0.5 truncate text-[10px] font-medium leading-snug text-amber-100/65">
                                    {canSpinWheel
                                        ? 'Çeviri hakkın hazır. Ödülünü al!'
                                        : wheelStatusText}
                                </p>
                            </div>
                            <Link
                                href="/student/wheel"
                                className={cn(
                                    'inline-flex h-8 shrink-0 items-center gap-1 rounded-lg px-2.5 text-[11px] font-black transition-all',
                                    canSpinWheel
                                        ? 'bg-gradient-to-r from-amber-300 via-yellow-300 to-orange-400 text-amber-950 shadow-[0_10px_20px_-10px_rgba(251,191,36,0.95)] hover:brightness-105'
                                        : 'bg-white/[0.07] text-amber-100 ring-1 ring-white/10 hover:bg-white/[0.12]'
                                )}
                            >
                                {canSpinWheel ? 'Çevir' : 'Detaylar'}
                                <ChevronRight className="h-3.5 w-3.5" />
                            </Link>
                        </div>
                    </section>

                    <HardestWorkersToday />
                </div>
            </main>
        </div>
    );
}

export default function StudentDashboard() {
    return (
        <Suspense
            fallback={
                <div className="flex h-[100dvh] w-full items-center justify-center bg-[#f4f6fb]">
                    <div className="flex h-14 w-14 items-center justify-center rounded-2xl bg-gradient-to-br from-indigo-600 to-sky-500 shadow-lg shadow-indigo-500/25">
                        <Sparkles
                            className="h-6 w-6 animate-spin text-white"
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
