'use client';

import { useState, useEffect, useMemo } from "react";
import { Card, CardContent, CardHeader, CardTitle, CardDescription } from "@/components/ui/card";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { Badge } from "@/components/ui/badge";
import { Skeleton } from "@/components/ui/skeleton";
import { Crown, Award, ChevronLeft, ChevronRight, Calendar as CalendarIcon, Trash2, Trophy, Filter, Search, X, Medal, Users, Sparkles, Loader2 } from "lucide-react";
import { Button } from "@/components/ui/button";
import { UserAvatar } from "@/components/user-avatar";
import { getSmartboardLeaderboard, resetSmartboardScores } from "./actions";
import { format } from 'date-fns';
import { tr } from 'date-fns/locale';
import { Popover, PopoverContent, PopoverTrigger } from "@/components/ui/popover";
import { Calendar } from "@/components/ui/calendar";
import { cn } from "@/lib/utils";
import type { DateRange } from "react-day-picker";
import type { UserProfile, SchoolClass } from "@/lib/types";
import { useToast } from "@/hooks/use-toast";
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
} from "@/components/ui/alert-dialog";
import Link from 'next/link';
import { collection, getDocs } from "firebase/firestore";
import { db } from "@/lib/firebase";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { TeacherShell } from "@/components/teacher-shell";

export function SmartboardLeaderboardClientPage() {
    const [leaderboardData, setLeaderboardData] = useState<UserProfile[]>([]);
    const [isLoading, setIsLoading] = useState(true);
    const { toast } = useToast();

    const [timeFilter, setTimeFilter] = useState<'all' | 'weekly' | 'monthly' | 'custom'>('all');
    const [dateOffset, setDateOffset] = useState(0);
    const [dateRange, setDateRange] = useState<DateRange | undefined>();
    const [allClasses, setAllClasses] = useState<SchoolClass[]>([]);
    const [classFilter, setClassFilter] = useState<string>("all");
    const [branchFilter, setBranchFilter] = useState<string>("all");
    const [searchQuery, setSearchQuery] = useState("");
    const [isResetting, setIsResetting] = useState(false);

    useEffect(() => {
        getDocs(collection(db, "classes"))
            .then(snap => setAllClasses(snap.docs.map(doc => ({ id: doc.id, ...doc.data() } as SchoolClass))))
            .catch(err => console.error("Error fetching classes:", err));
    }, []);
    
    useEffect(() => {
        const fetchLeaderboard = async () => {
            setIsLoading(true);
            try {
                const periodData = await getSmartboardLeaderboard({ 
                    period: timeFilter, 
                    offset: dateOffset,
                    startDate: dateRange?.from?.toISOString(),
                    endDate: dateRange?.to?.toISOString(),
                });
                setLeaderboardData(periodData);
            } catch (error) {
                console.error("Error fetching leaderboard:", error);
            } finally {
                setIsLoading(false);
            }
        };

        fetchLeaderboard();
    }, [timeFilter, dateOffset, dateRange]);

    const selectedClassData = useMemo(() => {
        return allClasses.find(c => c.id === classFilter);
    }, [classFilter, allClasses]);

    const filteredLeaderboard = useMemo(() => {
        let filtered = leaderboardData;
        if (classFilter !== 'all') {
            const targetClassName = (selectedClassData?.name || '').trim().toLowerCase();
            const gradeVal = targetClassName.match(/\d+/)?.[0] || '';
            filtered = filtered.filter(player => {
                const pc = (player.class || '').trim().toLowerCase();
                const pGrade = pc.match(/\d+/)?.[0] || '';
                return gradeVal ? pGrade === gradeVal : pc.includes(targetClassName);
            });
        }
        if (branchFilter !== 'all' && classFilter !== 'all' && selectedClassData) {
            const normBranch = branchFilter.trim().toLowerCase();
            filtered = filtered.filter(player => {
                const pc = (player.class || '').trim().toLowerCase();
                const tokens = pc.split(/[-/\s.]+/).map(p => p.trim()).filter(Boolean);
                return tokens[1] === normBranch || tokens[tokens.length - 1] === normBranch || pc === normBranch;
            });
        }
        const query = searchQuery.trim().toLocaleLowerCase('tr-TR');
        if (query) {
            filtered = filtered.filter(player => {
                const name = (player.displayName || '').toLocaleLowerCase('tr-TR');
                const className = (player.class || '').toLocaleLowerCase('tr-TR');
                return name.includes(query) || className.includes(query);
            });
        }
        return filtered;
    }, [leaderboardData, classFilter, branchFilter, selectedClassData, searchQuery]);

    const topThree = useMemo(() => filteredLeaderboard.slice(0, 3), [filteredLeaderboard]);
    const totalFilteredPoints = useMemo(
        () => filteredLeaderboard.reduce((sum, player) => sum + (player.score || 0), 0),
        [filteredLeaderboard]
    );
    const hasActiveFilter =
        classFilter !== 'all' || branchFilter !== 'all' || searchQuery.trim().length > 0;
    const clearFilters = () => {
        setClassFilter('all');
        setBranchFilter('all');
        setSearchQuery('');
    };
    
    const getPeriodLabel = () => {
        if (timeFilter === 'all') return "Tüm Zamanlar";
        if (timeFilter === 'custom') {
            if (dateRange?.from) {
                return dateRange.to
                    ? `${format(dateRange.from, 'd MMM yyyy', { locale: tr })} - ${format(dateRange.to, 'd MMM yyyy', { locale: tr })}`
                    : format(dateRange.from, 'd MMM yyyy', { locale: tr });
            }
            return 'Tarih Aralığı Seçin';
        }
        const now = new Date();
        if (timeFilter === 'weekly') {
            const currentDay = now.getDay();
            const dayOffset = currentDay === 0 ? -6 : 1 - currentDay;
            const weekStart = new Date(now);
            weekStart.setDate(now.getDate() + dayOffset + (dateOffset * 7));
            weekStart.setHours(0, 0, 0, 0);
            const weekEnd = new Date(weekStart);
            weekEnd.setDate(weekStart.getDate() + 6);
            weekEnd.setHours(23, 59, 59, 999);
            return `${format(weekStart, 'd MMM')} - ${format(weekEnd, 'd MMM yyyy', { locale: tr })}`;
        }
        if (timeFilter === 'monthly') {
            const month = new Date(now.getFullYear(), now.getMonth() + dateOffset, 1);
            return format(month, 'MMMM yyyy', { locale: tr });
        }
        return '';
    }
    
     const handleTimeFilterChange = (newFilter: 'all' | 'weekly' | 'monthly') => {
         setDateOffset(0);
         setDateRange(undefined);
         setTimeFilter(newFilter);
    }

    const handleResetScores = async () => {
        if (isResetting) return;
        setIsResetting(true);
        try {
            const result = await resetSmartboardScores();
            if (result.success) {
                toast({ title: "Başarılı!", description: "Turnuva puanları sıfırlandı." });
                setLeaderboardData([]);
            } else {
                toast({ title: "Hata!", description: result.error, variant: "destructive" });
            }
        } catch (error) {
            toast({
                title: "Hata!",
                description: error instanceof Error ? error.message : "Puanlar sıfırlanırken bir hata oluştu.",
                variant: "destructive",
            });
        } finally {
            setIsResetting(false);
        }
    };

    return (
        <TeacherShell
            title="Sanal Öğrenci Turnuva Liderliği"
            subtitle="Bu liderlik tablosu sadece Akıllı Tahta yarışmalarından sanal öğrencilerin kazandığı puanları gösterir."
            icon={<Trophy className="h-6 w-6 text-amber-500" />}
            backHref="/teacher/smartboard"
            backLabel="Akıllı Tahta"
        >
            <div className="space-y-6">
                {/* Filters */}
                <div className="bg-white/95 border border-slate-200 rounded-2xl p-4 sm:p-5 shadow-sm flex flex-col gap-4">
                    <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-4">
                        <div className="flex flex-wrap items-center gap-3">
                            <div className="bg-slate-100 p-1 rounded-xl border border-slate-200 flex flex-wrap gap-1">
                                {(['all', 'weekly', 'monthly'] as const).map(period => (
                                    <Button
                                        key={period}
                                        type="button"
                                        variant={timeFilter === period ? 'default' : 'ghost'}
                                        onClick={() => handleTimeFilterChange(period)}
                                        size="sm"
                                        aria-pressed={timeFilter === period}
                                        className={cn(
                                            "rounded-lg transition-all font-bold cursor-pointer active:scale-95 focus-visible:ring-2 focus-visible:ring-amber-400 focus-visible:ring-offset-2",
                                            timeFilter === period ? "bg-indigo-600 text-white shadow-sm" : "text-slate-600 hover:text-slate-900 hover:bg-white"
                                        )}
                                    >
                                        {period === 'all' ? "Tüm Zamanlar" : period === 'weekly' ? "Haftalık" : "Aylık"}
                                    </Button>
                                ))}
                            </div>

                            <Popover>
                                <PopoverTrigger asChild>
                                    <Button
                                        id="date"
                                        type="button"
                                        variant={"outline"}
                                        className={cn(
                                            "w-full sm:w-[240px] justify-start text-left font-medium border-slate-200 bg-white text-slate-700 hover:bg-slate-50 cursor-pointer active:scale-[0.98] focus-visible:ring-2 focus-visible:ring-amber-400",
                                            !dateRange && "text-slate-400",
                                            timeFilter === 'custom' && "border-indigo-400 ring-1 ring-indigo-400 bg-indigo-50 text-indigo-700"
                                        )}
                                        onClick={() => setTimeFilter('custom')}
                                    >
                                        <CalendarIcon className="mr-2 h-4 w-4" />
                                        {dateRange?.from ? (dateRange.to ? `${format(dateRange.from, "d MMM", {locale: tr})} - ${format(dateRange.to, "d MMM", {locale: tr})}` : format(dateRange.from, "d MMM", {locale: tr})) : (<span>Tarih Aralığı Seç</span>)}
                                    </Button>
                                </PopoverTrigger>
                                <PopoverContent className="w-auto p-0 bg-white border-slate-200 text-slate-900" align="start">
                                    <Calendar initialFocus mode="range" defaultMonth={dateRange?.from} selected={dateRange} onSelect={setDateRange} numberOfMonths={2} />
                                </PopoverContent>
                            </Popover>
                        </div>

                        <div className="flex flex-wrap gap-2">
                            <Select value={classFilter} onValueChange={(v) => { setClassFilter(v); setBranchFilter('all'); }}>
                                <SelectTrigger className="w-full sm:w-[150px] bg-white border-slate-200 text-slate-900 h-10 focus:ring-amber-400"><SelectValue placeholder="Sınıf" /></SelectTrigger>
                                <SelectContent className="bg-white border-slate-200 text-slate-900"><SelectItem value="all">Tüm Sınıflar</SelectItem>{allClasses.map(c => <SelectItem key={c.id} value={c.id}>{c.name}</SelectItem>)}</SelectContent>
                            </Select>
                            <Select value={branchFilter} onValueChange={setBranchFilter} disabled={classFilter === 'all'}>
                                <SelectTrigger className="w-full sm:w-[150px] bg-white border-slate-200 text-slate-900 h-10 focus:ring-amber-400 disabled:opacity-50"><SelectValue placeholder="Şube" /></SelectTrigger>
                                <SelectContent className="bg-white border-slate-200 text-slate-900">
                                    <SelectItem value="all">Tüm Şubeler</SelectItem>
                                    {selectedClassData?.branches?.map(b => <SelectItem key={b} value={b}>{b}</SelectItem>)}
                                </SelectContent>
                            </Select>
                        </div>
                    </div>

                    <div className="flex flex-col sm:flex-row sm:items-center gap-3">
                        <div className="relative flex-1">
                            <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400" />
                            <input
                                type="search"
                                value={searchQuery}
                                onChange={(e) => setSearchQuery(e.target.value)}
                                placeholder="Öğrenci veya sınıf ara..."
                                aria-label="Liderlik tablosunda öğrenci veya sınıf ara"
                                className="h-10 w-full rounded-xl border border-slate-200 bg-slate-50 pl-9 pr-10 text-sm font-medium text-slate-800 placeholder:text-slate-400 outline-none transition-all focus:border-amber-400 focus:bg-white focus:ring-2 focus:ring-amber-400/40"
                            />
                            {searchQuery && (
                                <button
                                    type="button"
                                    onClick={() => setSearchQuery('')}
                                    aria-label="Aramayı temizle"
                                    title="Aramayı temizle"
                                    className="absolute right-2 top-1/2 flex h-7 w-7 -translate-y-1/2 cursor-pointer items-center justify-center rounded-lg text-slate-400 transition-colors hover:bg-slate-200 hover:text-slate-700 active:scale-90"
                                >
                                    <X className="h-4 w-4" />
                                </button>
                            )}
                        </div>
                        {hasActiveFilter && (
                            <Button
                                type="button"
                                variant="outline"
                                size="sm"
                                onClick={clearFilters}
                                className="h-10 shrink-0 cursor-pointer border-slate-200 bg-white font-bold text-slate-600 hover:bg-slate-50 hover:text-slate-900 active:scale-95"
                            >
                                <X className="mr-1.5 h-4 w-4" /> Filtreleri Temizle
                            </Button>
                        )}
                    </div>
                </div>

                {/* Period Title & Navigation */}
                {timeFilter !== 'all' && timeFilter !== 'custom' && (
                    <div className="flex justify-center items-center gap-6 py-1">
                        <Button
                            type="button"
                            variant="outline"
                            size="icon"
                            onClick={() => setDateOffset(d => d - 1)}
                            aria-label="Önceki dönem"
                            title="Önceki dönem"
                            className="border-slate-200 bg-white text-slate-700 hover:bg-slate-50 rounded-full h-10 w-10 cursor-pointer active:scale-90 focus-visible:ring-2 focus-visible:ring-amber-400"
                        >
                            <ChevronLeft className="h-5 w-5"/>
                        </Button>
                        <p className="text-xl sm:text-2xl font-black text-slate-900 uppercase tracking-wide min-w-[180px] text-center">{getPeriodLabel()}</p>
                        <Button
                            type="button"
                            variant="outline"
                            size="icon"
                            onClick={() => setDateOffset(d => d + 1)}
                            disabled={dateOffset === 0}
                            aria-label="Sonraki dönem"
                            title="Sonraki dönem"
                            className="border-slate-200 bg-white text-slate-700 hover:bg-slate-50 rounded-full h-10 w-10 cursor-pointer active:scale-90 disabled:opacity-30 disabled:cursor-not-allowed disabled:active:scale-100 focus-visible:ring-2 focus-visible:ring-amber-400"
                        >
                            <ChevronRight className="h-5 w-5"/>
                        </Button>
                    </div>
                )}

                {/* Özet İstatistikler */}
                {!isLoading && filteredLeaderboard.length > 0 && (
                    <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                        <div className="flex items-center gap-3 rounded-2xl border border-indigo-100 bg-gradient-to-br from-indigo-50 to-white p-4 shadow-sm">
                            <div className="flex h-11 w-11 shrink-0 items-center justify-center rounded-xl bg-indigo-600 text-white shadow-md">
                                <Users className="h-5 w-5" />
                            </div>
                            <div className="min-w-0">
                                <p className="text-[11px] font-bold uppercase tracking-wider text-indigo-500">Sıralanan Öğrenci</p>
                                <p className="text-2xl font-black leading-tight text-slate-900">{filteredLeaderboard.length}</p>
                            </div>
                        </div>
                        <div className="flex items-center gap-3 rounded-2xl border border-amber-100 bg-gradient-to-br from-amber-50 to-white p-4 shadow-sm">
                            <div className="flex h-11 w-11 shrink-0 items-center justify-center rounded-xl bg-amber-500 text-white shadow-md">
                                <Sparkles className="h-5 w-5" />
                            </div>
                            <div className="min-w-0">
                                <p className="text-[11px] font-bold uppercase tracking-wider text-amber-600">Toplam Puan</p>
                                <p className="text-2xl font-black leading-tight text-slate-900">{totalFilteredPoints.toLocaleString('tr-TR')}</p>
                            </div>
                        </div>
                        <div className="flex items-center gap-3 rounded-2xl border border-emerald-100 bg-gradient-to-br from-emerald-50 to-white p-4 shadow-sm">
                            <div className="flex h-11 w-11 shrink-0 items-center justify-center rounded-xl bg-emerald-600 text-white shadow-md">
                                <Crown className="h-5 w-5" />
                            </div>
                            <div className="min-w-0">
                                <p className="text-[11px] font-bold uppercase tracking-wider text-emerald-600">Lider</p>
                                <p className="truncate text-lg font-black leading-tight text-slate-900" title={topThree[0]?.displayName}>{topThree[0]?.displayName || '-'}</p>
                            </div>
                        </div>
                    </div>
                )}

                {/* İlk Üç Podyum */}
                {!isLoading && topThree.length > 0 && (
                    <div className="grid grid-cols-1 gap-3 md:grid-cols-3 md:items-end">
                        {topThree.map((player, index) => {
                            const rank = index + 1;
                            const rankStyles = [
                                {
                                    card: "border-amber-300/80 bg-gradient-to-br from-amber-50 via-white to-amber-50 shadow-amber-200/60 md:order-2 md:scale-[1.03]",
                                    badge: "bg-gradient-to-br from-amber-400 to-yellow-500 text-white shadow-amber-300/60",
                                    score: "text-amber-600",
                                    icon: <Crown className="h-4 w-4" />,
                                    label: "Şampiyon",
                                },
                                {
                                    card: "border-slate-300/80 bg-gradient-to-br from-slate-50 via-white to-slate-100 shadow-slate-200/60 md:order-1",
                                    badge: "bg-gradient-to-br from-slate-400 to-slate-500 text-white shadow-slate-300/60",
                                    score: "text-slate-600",
                                    icon: <Medal className="h-4 w-4" />,
                                    label: "2. Sıra",
                                },
                                {
                                    card: "border-orange-300/80 bg-gradient-to-br from-orange-50 via-white to-orange-50 shadow-orange-200/60 md:order-3",
                                    badge: "bg-gradient-to-br from-orange-400 to-amber-600 text-white shadow-orange-300/60",
                                    score: "text-orange-600",
                                    icon: <Award className="h-4 w-4" />,
                                    label: "3. Sıra",
                                },
                            ][index];

                            return (
                                <div
                                    key={player.uid}
                                    className={cn(
                                        "relative overflow-hidden rounded-2xl border-2 p-4 shadow-lg transition-all hover:-translate-y-0.5",
                                        rankStyles.card
                                    )}
                                >
                                    <div className="flex items-start justify-between gap-3">
                                        <div className={cn("flex h-9 w-9 items-center justify-center rounded-xl shadow-md", rankStyles.badge)}>
                                            {rankStyles.icon}
                                        </div>
                                        <span className="text-[10px] font-black uppercase tracking-wider text-slate-400">{rankStyles.label}</span>
                                    </div>
                                    <div className="mt-3 flex items-center gap-3">
                                        <div className={cn(
                                            "rounded-full border-2 p-0.5",
                                            rank === 1 ? "border-amber-400" : rank === 2 ? "border-slate-300" : "border-orange-400"
                                        )}>
                                            <UserAvatar user={player} className="h-11 w-11" />
                                        </div>
                                        <div className="min-w-0 flex-1">
                                            <p className="truncate text-base font-black text-slate-900" title={player.displayName}>{player.displayName}</p>
                                            <Badge variant="secondary" className="mt-1 bg-white/80 text-slate-600 border border-slate-200">{player.class}</Badge>
                                        </div>
                                    </div>
                                    <div className="mt-3 flex items-baseline justify-between border-t border-slate-200/70 pt-3">
                                        <span className="text-[10px] font-bold uppercase tracking-wider text-slate-400">Puan</span>
                                        <span className={cn("text-2xl font-black tabular-nums", rankStyles.score)}>
                                            {(player.score || 0).toLocaleString('tr-TR')}
                                        </span>
                                    </div>
                                </div>
                            );
                        })}
                    </div>
                )}

                {/* Leaderboard Table */}
                <Card className="bg-white/95 border-slate-200 shadow-sm overflow-hidden">
                    <CardHeader className="flex-row flex-wrap gap-3 justify-between items-center border-b border-slate-100 pb-4 bg-slate-50/70">
                        <div className="space-y-1">
                            <CardTitle className="text-xl font-bold text-slate-900 flex items-center gap-2">
                                <Filter className="h-5 w-5 text-indigo-600"/> Genel Sıralama
                            </CardTitle>
                            <CardDescription className="flex flex-wrap items-center gap-1.5 text-slate-500">
                                <span className="font-semibold text-indigo-600">{getPeriodLabel()}</span>
                                <span aria-hidden="true">·</span>
                                <span>{filteredLeaderboard.length} öğrenci</span>
                            </CardDescription>
                        </div>
                        <AlertDialog>
                            <AlertDialogTrigger asChild>
                                <Button
                                    type="button"
                                    variant="destructive"
                                    size="sm"
                                    disabled={isLoading || isResetting || leaderboardData.length === 0}
                                    className="bg-red-600 hover:bg-red-500 shadow-sm font-bold px-4 cursor-pointer active:scale-95 disabled:opacity-40 disabled:cursor-not-allowed disabled:active:scale-100 focus-visible:ring-2 focus-visible:ring-amber-400 focus-visible:ring-offset-2"
                                >
                                    {isResetting ? <Loader2 className="mr-2 h-4 w-4 animate-spin" /> : <Trash2 className="mr-2 h-4 w-4" />} Puanları Sıfırla
                                </Button>
                            </AlertDialogTrigger>
                            <AlertDialogContent className="bg-white border-slate-200 text-slate-900">
                                <AlertDialogHeader>
                                    <AlertDialogTitle className="text-rose-600">Tüm Turnuva Puanlarını Sıfırlamak İstediğinize Emin misiniz?</AlertDialogTitle>
                                    <AlertDialogDescription className="text-slate-600">
                                        Bu işlem geri alınamaz. Tüm öğrencilerin akıllı tahta yarışmalarından kazandığı puanlar kalıcı olarak silinecektir. Genel puanları etkilenmeyecektir.
                                    </AlertDialogDescription>
                                </AlertDialogHeader>
                                <AlertDialogFooter>
                                    <AlertDialogCancel disabled={isResetting} className="cursor-pointer">İptal</AlertDialogCancel>
                                    <AlertDialogAction
                                        onClick={() => handleResetScores()}
                                        disabled={isResetting}
                                        className="bg-red-600 hover:bg-red-500 text-white border-none cursor-pointer active:scale-95 disabled:opacity-60"
                                    >
                                        {isResetting ? <Loader2 className="mr-2 h-4 w-4 animate-spin" /> : null}
                                        Evet, Sıfırla
                                    </AlertDialogAction>
                                </AlertDialogFooter>
                            </AlertDialogContent>
                        </AlertDialog>
                    </CardHeader>
                    <CardContent className="p-0">
                        <div className="overflow-x-auto">
                            <Table>
                                <TableHeader className="bg-slate-50/90">
                                    <TableRow className="border-slate-200 hover:bg-transparent">
                                        <TableHead className="w-[80px] text-center text-slate-600 font-bold text-sm">Sıra</TableHead>
                                        <TableHead className="text-slate-600 font-bold text-sm">Öğrenci</TableHead>
                                        <TableHead className="text-slate-600 font-bold text-sm">Sınıf/Şube</TableHead>
                                        <TableHead className="text-right text-slate-600 font-bold text-sm pr-8">Puan</TableHead>
                                    </TableRow>
                                </TableHeader>
                                <TableBody>
                                    {isLoading ? (
                                        Array.from({ length: 5 }).map((_, index) => (
                                            <TableRow key={index} className="border-slate-100">
                                                <TableCell><Skeleton className="h-8 w-8 rounded-full bg-slate-200 mx-auto" /></TableCell>
                                                <TableCell>
                                                    <div className="flex items-center gap-3">
                                                        <Skeleton className="h-10 w-10 rounded-full bg-slate-200" />
                                                        <Skeleton className="h-4 w-32 bg-slate-200" />
                                                    </div>
                                                </TableCell>
                                                <TableCell><Skeleton className="h-4 w-24 bg-slate-200" /></TableCell>
                                                <TableCell className="text-right"><Skeleton className="h-6 w-16 bg-slate-200 ml-auto" /></TableCell>
                                            </TableRow>
                                        ))
                                    ) : (
                                        filteredLeaderboard.length > 0 ? (
                                            filteredLeaderboard.map((player, index) => (
                                                <TableRow
                                                    key={player.uid}
                                                    className={cn(
                                                        "border-slate-100 hover:bg-slate-50 transition-colors group",
                                                        index < 3 && "bg-amber-50/30"
                                                    )}
                                                >
                                                    <TableCell className="font-medium text-center">
                                                        <div className="flex items-center justify-center">
                                                            {index === 0 && <Crown className="h-6 w-6 text-amber-500" />}
                                                            {index === 1 && <Award className="h-6 w-6 text-slate-400" />}
                                                            {index === 2 && <Award className="h-6 w-6 text-orange-500" />}
                                                            {index > 2 && <span className="text-base font-bold text-slate-400 font-mono">#{index + 1}</span>}
                                                        </div>
                                                    </TableCell>
                                                    <TableCell>
                                                        <div className="flex items-center gap-3">
                                                            <div className={cn("rounded-full p-0.5 border-2", index === 0 ? "border-amber-400" : index === 1 ? "border-slate-300" : index === 2 ? "border-orange-400" : "border-slate-200")}>
                                                                 <UserAvatar user={player} className="h-10 w-10" />
                                                            </div>
                                                            <span className={cn("font-bold text-base sm:text-lg", index === 0 ? "text-amber-700" : index === 1 ? "text-slate-700" : index === 2 ? "text-orange-700" : "text-slate-900")}>{player.displayName}</span>
                                                        </div>
                                                    </TableCell>
                                                    <TableCell>
                                                        <Badge variant="secondary" className="bg-slate-100 text-slate-700 border border-slate-200">{player.class}</Badge>
                                                    </TableCell>
                                                    <TableCell className="text-right pr-8">
                                                        <span className="font-black text-xl text-emerald-600 tabular-nums">{(player.score || 0).toLocaleString('tr-TR')}</span>
                                                    </TableCell>
                                                </TableRow>
                                            ))
                                        ) : (
                                            <TableRow>
                                                <TableCell colSpan={4} className="h-40 text-center">
                                                    {hasActiveFilter ? (
                                                        <div className="mx-auto flex max-w-sm flex-col items-center gap-3">
                                                            <div className="flex h-12 w-12 items-center justify-center rounded-2xl bg-slate-100 text-slate-400">
                                                                <Search className="h-6 w-6" />
                                                            </div>
                                                            <div>
                                                                <p className="font-bold text-slate-700">Eşleşen öğrenci bulunamadı</p>
                                                                <p className="text-sm text-slate-500">Arama veya filtreleri değiştirip tekrar deneyin.</p>
                                                            </div>
                                                            <Button
                                                                type="button"
                                                                variant="outline"
                                                                size="sm"
                                                                onClick={clearFilters}
                                                                className="cursor-pointer border-slate-200 font-bold active:scale-95"
                                                            >
                                                                <X className="mr-1.5 h-4 w-4" /> Filtreleri Temizle
                                                            </Button>
                                                        </div>
                                                    ) : (
                                                        <div className="mx-auto flex max-w-sm flex-col items-center gap-3">
                                                            <div className="flex h-12 w-12 items-center justify-center rounded-2xl bg-amber-100 text-amber-600">
                                                                <Trophy className="h-6 w-6" />
                                                            </div>
                                                            <div>
                                                                <p className="font-bold text-slate-700">Henüz turnuva puanı yok</p>
                                                                <p className="text-sm text-slate-500">Akıllı tahta yarışmaları oynandıkça sıralama burada oluşacak.</p>
                                                            </div>
                                                            <Button asChild variant="outline" size="sm" className="cursor-pointer border-slate-200 font-bold active:scale-95">
                                                                <Link href="/teacher/smartboard">Akıllı Tahtaya Dön</Link>
                                                            </Button>
                                                        </div>
                                                    )}
                                                </TableCell>
                                            </TableRow>
                                        )
                                    )}
                                </TableBody>
                            </Table>
                        </div>
                    </CardContent>
                </Card>
            </div>
        </TeacherShell>
    );
}