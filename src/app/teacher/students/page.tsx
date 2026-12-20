'use client';

import { useState, useEffect, useMemo, useCallback } from "react";
import { z } from "zod";
import Link from 'next/link';

// UI Imports
import {
    Table, TableBody, TableCell, TableHead, TableHeader, TableRow,
} from "@/components/ui/table";
import { Button } from "@/components/ui/button";
import {
    FilePenLine, Trash2, Loader2, UserPlus, MoreHorizontal, Users, Search,
    UserCheck, UserCog, PlusCircle, ChevronLeft, ChevronRight,
    Star, X, TrendingUp, Monitor, Maximize2, Minimize2, RefreshCw,
    Sparkles, SlidersHorizontal, CheckCircle2, GraduationCap, Trophy,
} from "lucide-react";
import {
    DropdownMenu, DropdownMenuContent, DropdownMenuItem, DropdownMenuLabel, DropdownMenuTrigger, DropdownMenuSeparator
} from "@/components/ui/dropdown-menu";
import {
    Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle,
} from "@/components/ui/dialog";
import {
    AlertDialog, AlertDialogAction, AlertDialogCancel, AlertDialogContent, AlertDialogDescription, AlertDialogFooter, AlertDialogHeader, AlertDialogTitle, AlertDialogTrigger,
} from "@/components/ui/alert-dialog";
import { Label } from '@/components/ui/label';
import { Input } from '@/components/ui/input';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select';
import { Badge } from '@/components/ui/badge';
import { Textarea } from '@/components/ui/textarea';
import { Tabs, TabsList, TabsTrigger, TabsContent } from "@/components/ui/tabs";

// Firebase and Actions
import { useToast } from "@/hooks/use-toast";
import {
    getStudentData,
    saveUser,
    bulkAddStudents,
    approveStudent,
    approveBulkStudents,
    addStudentScore,
    addBulkStudentScore,
    deleteStudentUser,
    deleteBulkStudentUsers,
} from "./actions";
import { computeAdventureStats } from "@/lib/elifba-adventure-data";
import { TeacherShell } from "@/components/teacher-shell";
import { isBoardModeEnabled, setBoardMode } from "@/lib/board-mode";
import { cn } from "@/lib/utils";

// Types
import type { UserProfile, SchoolClass, School } from "@/lib/types";
import { format } from "date-fns";
import { tr } from "date-fns/locale";
import { UserEditorDialog } from "@/components/user-editor-dialog";
import { UserAvatar } from "@/components/user-avatar";
import { useAuth } from "@/context/auth-context";

const FOCUS =
    "focus-visible:outline-none focus-visible:ring-4 focus-visible:ring-amber-300/80 focus-visible:ring-offset-2 focus-visible:ring-offset-white";

// --- COMPONENTS ---

function StatCard({
    icon: Icon,
    label,
    value,
    hint,
    gradient,
}: {
    icon: React.ComponentType<{ className?: string }>;
    label: string;
    value: string | number;
    hint?: string;
    gradient: string;
}) {
    return (
        <div className="relative overflow-hidden rounded-3xl border border-white/80 bg-white/95 p-4 shadow-[0_18px_40px_-32px_rgba(49,46,129,0.55)] ring-1 ring-slate-200/70">
            <div aria-hidden className={cn("pointer-events-none absolute -right-7 -top-7 h-24 w-24 rounded-full bg-gradient-to-br opacity-15", gradient)} />
            <div className="relative flex items-center gap-3">
                <div className={cn("flex h-12 w-12 shrink-0 items-center justify-center rounded-2xl bg-gradient-to-br text-white shadow-lg", gradient)}>
                    <Icon className="h-6 w-6" />
                </div>
                <div className="min-w-0">
                    <p className="truncate text-[11px] font-black uppercase tracking-wider text-slate-500">{label}</p>
                    <p className="font-headline text-2xl font-black leading-tight text-slate-900">{value}</p>
                </div>
            </div>
            {hint && <p className="relative mt-2 text-xs font-medium text-slate-500">{hint}</p>}
        </div>
    );
}

// Puan Verme Dialog Bileşeni
function ScoreDialog({
    isOpen,
    onOpenChange,
    student,
    onSave
}: {
    isOpen: boolean,
    onOpenChange: (open: boolean) => void,
    student: UserProfile | null,
    onSave: (uid: string, score: number, reason: string) => Promise<void>
}) {
    const [score, setScore] = useState<number | string>("");
    const [reason, setReason] = useState("");
    const [isSubmitting, setIsSubmitting] = useState(false);

    useEffect(() => {
        if (isOpen) {
            setScore("");
            setReason("");
            setIsSubmitting(false);
        }
    }, [isOpen]);

    const handleSave = async () => {
        if (!student || !score || !reason.trim()) return;
        setIsSubmitting(true);
        await onSave(student.uid, Number(score), reason);
        setIsSubmitting(false);
        onOpenChange(false);
    };

    const predefinedScores = [5, 10, 20, -5, -10];

    return (
        <Dialog open={isOpen} onOpenChange={onOpenChange}>
            <DialogContent className="overflow-hidden rounded-3xl border-0 bg-white p-0 text-slate-900 shadow-2xl sm:max-w-[480px]">
                <div className="relative overflow-hidden bg-gradient-to-br from-indigo-950 via-indigo-800 to-fuchsia-900 px-6 pb-6 pt-7 text-white">
                    <div aria-hidden className="pointer-events-none absolute -right-10 -top-12 h-40 w-40 rounded-full bg-fuchsia-500/35 blur-3xl" />
                    <div aria-hidden className="pointer-events-none absolute -bottom-16 -left-10 h-36 w-36 rounded-full bg-cyan-400/25 blur-3xl" />
                    <div aria-hidden className="pointer-events-none absolute inset-x-0 top-0 h-px bg-gradient-to-r from-transparent via-amber-200/70 to-transparent" />
                    <DialogHeader className="relative text-left">
                        <DialogTitle className="flex items-center gap-2 text-xl font-black text-white">
                            <span className="flex h-10 w-10 items-center justify-center rounded-2xl bg-gradient-to-br from-amber-300 to-orange-500 text-amber-950 shadow-lg shadow-amber-500/30">
                                <Star className="h-5 w-5 fill-amber-950/20" />
                            </span>
                            Puan İşlemi
                        </DialogTitle>
                        <DialogDescription className="text-sm font-medium text-indigo-100/90">
                            <span className="font-bold text-white">{student?.displayName}</span> adlı öğrenciye puan verin.
                        </DialogDescription>
                    </DialogHeader>
                </div>

                <div className="grid gap-5 px-6 py-5">
                    <div className="space-y-2">
                        <Label className="text-sm font-bold text-slate-700">Hızlı Seçim</Label>
                        <div className="grid grid-cols-5 gap-2">
                            {predefinedScores.map((s) => (
                                <button
                                    key={s}
                                    type="button"
                                    onClick={() => setScore(s)}
                                    className={cn(
                                        "h-12 touch-manipulation rounded-xl border-2 text-base font-black transition-all active:scale-95",
                                        Number(score) === s
                                            ? "border-indigo-600 bg-gradient-to-br from-indigo-600 to-fuchsia-600 text-white shadow-lg shadow-indigo-500/25"
                                            : "border-slate-200 bg-slate-50 text-slate-700 hover:border-indigo-300 hover:bg-indigo-50",
                                        FOCUS
                                    )}
                                >
                                    {s > 0 ? `+${s}` : s}
                                </button>
                            ))}
                        </div>
                    </div>
                    <div className="space-y-2">
                        <Label htmlFor="score" className="text-sm font-bold text-slate-700">Puan</Label>
                        <Input
                            id="score"
                            type="number"
                            value={score}
                            onChange={(e) => setScore(e.target.value)}
                            placeholder="Örn: 15"
                            className="h-12 rounded-xl border-slate-200 bg-white text-base font-semibold text-slate-900 focus:border-indigo-500"
                        />
                    </div>
                    <div className="space-y-2">
                        <Label htmlFor="reason" className="text-sm font-bold text-slate-700">Açıklama</Label>
                        <Textarea
                            id="reason"
                            value={reason}
                            onChange={(e) => setReason(e.target.value)}
                            placeholder="Örn: Derse aktif katılım..."
                            className="min-h-[88px] rounded-xl border-slate-200 bg-white text-slate-900 focus:border-indigo-500"
                        />
                    </div>
                </div>

                <DialogFooter className="border-t border-slate-100 bg-slate-50/70 px-6 py-4">
                    <Button
                        onClick={handleSave}
                        disabled={isSubmitting || !score || !reason.trim()}
                        className={cn(
                            "h-12 w-full rounded-xl bg-gradient-to-r from-emerald-500 to-teal-600 text-base font-black text-white shadow-lg shadow-emerald-500/25 transition-all hover:brightness-110 active:scale-[0.99] sm:w-auto sm:px-8",
                            FOCUS
                        )}
                    >
                        {isSubmitting ? <Loader2 className="mr-2 h-5 w-5 animate-spin" /> : <UserCheck className="mr-2 h-5 w-5" />}
                        Kaydet
                    </Button>
                </DialogFooter>
            </DialogContent>
        </Dialog>
    );
}

// StudentTable
function StudentTable({
    students,
    isLoading,
    onEdit,
    onDelete,
    onAddScore,
    selectedIds,
    onSelect,
    onSelectAll
}: {
    students: UserProfile[],
    isLoading: boolean,
    onEdit: (student: UserProfile) => void,
    onDelete: (studentId: string) => void,
    onAddScore: (student: UserProfile) => void,
    selectedIds: string[],
    onSelect: (uid: string) => void,
    onSelectAll: (checked: boolean) => void
}) {
    const isAllSelected = students.length > 0 && students.every(s => selectedIds.includes(s.uid));
    const isSomeSelected = students.some(s => selectedIds.includes(s.uid)) && !isAllSelected;

    if (isLoading) {
        return (
            <div className="flex h-56 items-center justify-center rounded-3xl border border-slate-200 bg-white/90">
                <Loader2 className="h-12 w-12 animate-spin text-indigo-600" />
            </div>
        );
    }

    return (
        <div className="overflow-hidden rounded-3xl border border-slate-200/80 bg-white shadow-[0_20px_45px_-34px_rgba(49,46,129,0.5)]">
            <div className="overflow-x-auto">
                <Table className="min-w-[860px]">
                    <TableHeader className="bg-gradient-to-r from-slate-50 via-indigo-50/70 to-fuchsia-50/50">
                        <TableRow className="border-slate-200/80 hover:bg-transparent">
                            <TableHead className="w-[48px] pl-5">
                                <input
                                    type="checkbox"
                                    aria-label="Tümünü seç"
                                    className="h-5 w-5 cursor-pointer rounded-md border-slate-300 bg-white accent-indigo-600 focus:ring-indigo-500"
                                    checked={isAllSelected}
                                    ref={input => { if (input) input.indeterminate = isSomeSelected; }}
                                    onChange={(e) => onSelectAll(e.target.checked)}
                                />
                            </TableHead>
                            <TableHead className="text-[11px] font-black uppercase tracking-wider text-slate-500">Öğrenci</TableHead>
                            <TableHead className="text-[11px] font-black uppercase tracking-wider text-slate-500">Sınıf / Şube</TableHead>
                            <TableHead className="text-[11px] font-black uppercase tracking-wider text-slate-500">Elifba Macerası</TableHead>
                            <TableHead className="text-right text-[11px] font-black uppercase tracking-wider text-slate-500">Puan</TableHead>
                            <TableHead className="pr-5 text-right text-[11px] font-black uppercase tracking-wider text-slate-500">Eylemler</TableHead>
                        </TableRow>
                    </TableHeader>
                    <TableBody>
                        {students.length > 0 ? students.map((student) => {
                            const isSelected = selectedIds.includes(student.uid);
                            const advStats = computeAdventureStats(student.elifbaAdventure);
                            return (
                                <TableRow
                                    key={student.uid}
                                    className={cn(
                                        "group border-slate-100 transition-colors",
                                        isSelected ? "bg-indigo-50/80 hover:bg-indigo-100/70" : "hover:bg-indigo-50/40"
                                    )}
                                >
                                    <TableCell className="pl-5">
                                        <input
                                            type="checkbox"
                                            aria-label={`${student.displayName} seç`}
                                            className="h-5 w-5 cursor-pointer rounded-md border-slate-300 bg-white accent-indigo-600 focus:ring-indigo-500"
                                            checked={isSelected}
                                            onChange={() => onSelect(student.uid)}
                                        />
                                    </TableCell>
                                    <TableCell className="py-3">
                                        <Link href={`/teacher/students/${student.uid}`} className="flex items-center gap-3">
                                            <UserAvatar user={student} className="h-11 w-11 shrink-0 border border-slate-200 shadow-sm ring-2 ring-white" />
                                            <div className="min-w-0">
                                                <span className="block truncate font-bold text-[15px] text-slate-900 transition-colors group-hover:text-indigo-700">{student.displayName}</span>
                                                {student.username && (
                                                    <span className="block truncate font-mono text-xs text-slate-500">@{student.username}</span>
                                                )}
                                            </div>
                                        </Link>
                                    </TableCell>
                                    <TableCell>
                                        <Badge className="whitespace-nowrap rounded-lg border border-sky-200 bg-gradient-to-r from-sky-50 to-indigo-50 font-bold text-sky-800 hover:from-sky-100 hover:to-indigo-100">
                                            {student.class || 'Sınıfsız'}
                                        </Badge>
                                    </TableCell>
                                    <TableCell>
                                        <Link href={`/teacher/students/${student.uid}`}>
                                            {student.elifbaAdventure?.curriculumVersion === 'diyanet_30' ? (
                                                <Badge className="inline-flex items-center gap-1 whitespace-nowrap rounded-lg border border-emerald-200 bg-gradient-to-r from-emerald-50 to-teal-50 font-bold text-emerald-700 hover:from-emerald-100 hover:to-teal-100">
                                                    <Trophy className="h-3.5 w-3.5" />
                                                    Adım {student.elifbaAdventure.unlockedStage}/30
                                                    <span className="mx-0.5 h-3 w-px bg-emerald-200" />
                                                    <Star className="h-3.5 w-3.5 fill-amber-400 text-amber-500" />
                                                    {advStats.totalStars}
                                                </Badge>
                                            ) : (
                                                <span className="text-xs italic text-slate-400 transition-colors group-hover:text-slate-600">Başlamadı</span>
                                            )}
                                        </Link>
                                    </TableCell>
                                    <TableCell className="text-right">
                                        <span className="inline-flex min-w-[64px] items-center justify-end gap-1.5 rounded-xl border border-amber-200 bg-gradient-to-r from-amber-50 to-orange-50 px-3 py-1.5 font-mono text-lg font-black text-amber-700">
                                            <Star className="h-4 w-4 fill-amber-400 text-amber-500" />
                                            {student.score || 0}
                                        </span>
                                    </TableCell>
                                    <TableCell className="pr-5 text-right">
                                        <div className="inline-flex items-center justify-end gap-1.5">
                                            <Button
                                                size="sm"
                                                onClick={() => onAddScore(student)}
                                                className={cn(
                                                    "h-10 touch-manipulation rounded-xl border border-amber-300 bg-gradient-to-r from-amber-300 to-orange-400 px-3 text-xs font-black text-amber-950 shadow-sm transition-all hover:brightness-105 active:scale-95",
                                                    FOCUS
                                                )}
                                            >
                                                <Star className="mr-1 h-4 w-4 fill-amber-900/20" /> +Puan
                                            </Button>
                                            <DropdownMenu>
                                                <DropdownMenuTrigger asChild>
                                                    <Button
                                                        size="icon"
                                                        variant="ghost"
                                                        className={cn("h-10 w-10 rounded-xl text-slate-500 hover:bg-slate-100 hover:text-slate-900", FOCUS)}
                                                    >
                                                        <MoreHorizontal className="h-5 w-5" />
                                                    </Button>
                                                </DropdownMenuTrigger>
                                                <DropdownMenuContent align="end" className="w-56 rounded-2xl border-slate-200 bg-white p-1.5 text-slate-800 shadow-xl">
                                                    <DropdownMenuLabel className="px-2.5 py-1.5 text-[10px] font-black uppercase tracking-wider text-slate-400">Seçenekler</DropdownMenuLabel>

                                                    <DropdownMenuItem asChild className="cursor-pointer rounded-xl text-emerald-700 focus:bg-emerald-50 focus:text-emerald-800">
                                                        <Link href={`/teacher/students/${student.uid}`}>
                                                            <TrendingUp className="mr-2 h-4 w-4" /> Gelişim &amp; Elifba Takibi
                                                        </Link>
                                                    </DropdownMenuItem>

                                                    <DropdownMenuItem onClick={() => onAddScore(student)} className="cursor-pointer rounded-xl text-amber-700 focus:bg-amber-50 focus:text-amber-800">
                                                        <Star className="mr-2 h-4 w-4" /> Puan Ver
                                                    </DropdownMenuItem>

                                                    <DropdownMenuSeparator className="bg-slate-100" />

                                                    <DropdownMenuItem onClick={() => onEdit(student)} className="cursor-pointer rounded-xl focus:bg-slate-100">
                                                        <FilePenLine className="mr-2 h-4 w-4 text-emerald-600" /> Düzenle
                                                    </DropdownMenuItem>

                                                    <AlertDialog>
                                                        <AlertDialogTrigger asChild>
                                                            <div className="relative flex w-full cursor-pointer select-none items-center rounded-xl px-2.5 py-2 text-sm font-medium text-red-600 outline-none transition-colors hover:bg-red-50 hover:text-red-700">
                                                                <Trash2 className="mr-2 h-4 w-4" /> Sil
                                                            </div>
                                                        </AlertDialogTrigger>
                                                        <AlertDialogContent className="rounded-3xl border-slate-200 bg-white text-slate-900">
                                                            <AlertDialogHeader>
                                                                <AlertDialogTitle className="text-red-600">Emin misiniz?</AlertDialogTitle>
                                                                <AlertDialogDescription className="text-slate-600">
                                                                    &quot;{student.displayName}&quot; adlı öğrenci ve tüm verileri kalıcı olarak silinecektir.
                                                                </AlertDialogDescription>
                                                            </AlertDialogHeader>
                                                            <AlertDialogFooter>
                                                                <AlertDialogCancel className="h-11 rounded-xl border-slate-200 text-slate-700 hover:bg-slate-50">İptal</AlertDialogCancel>
                                                                <AlertDialogAction onClick={() => onDelete(student.uid)} className="h-11 rounded-xl bg-red-600 text-white hover:bg-red-700">
                                                                    Evet, Sil
                                                                </AlertDialogAction>
                                                            </AlertDialogFooter>
                                                        </AlertDialogContent>
                                                    </AlertDialog>
                                                </DropdownMenuContent>
                                            </DropdownMenu>
                                        </div>
                                    </TableCell>
                                </TableRow>
                            )
                        }) : (
                            <TableRow className="hover:bg-transparent">
                                <TableCell colSpan={6} className="h-32 text-center">
                                    <div className="flex flex-col items-center gap-2 text-slate-400">
                                        <Users className="h-8 w-8" />
                                        <span className="text-sm font-semibold italic">Bu görünümde öğrenci bulunmuyor.</span>
                                    </div>
                                </TableCell>
                            </TableRow>
                        )}
                    </TableBody>
                </Table>
            </div>
        </div>
    );
}

// PendingStudentTable
function PendingStudentTable({ students, onApprove, onDelete }: { students: UserProfile[], onApprove: (uid: string) => void, onDelete: (uid: string) => void }) {
    if (students.length === 0) {
        return (
            <div className="flex flex-col items-center justify-center gap-3 rounded-3xl border-2 border-dashed border-slate-200 bg-white/70 px-6 py-14 text-center">
                <div className="flex h-16 w-16 items-center justify-center rounded-2xl bg-emerald-50 text-emerald-600">
                    <UserCheck className="h-8 w-8" />
                </div>
                <p className="font-headline text-lg font-bold text-slate-700">Onay bekleyen öğrenci yok</p>
                <p className="text-sm text-slate-500">Yeni kayıtlar burada görünecek.</p>
            </div>
        );
    }

    return (
        <div className="grid gap-4 md:grid-cols-2">
            {students.map(student => (
                <div
                    key={student.uid}
                    className="group relative overflow-hidden rounded-3xl border border-amber-200/70 bg-gradient-to-br from-white via-amber-50/40 to-fuchsia-50/40 p-5 shadow-[0_18px_40px_-34px_rgba(180,83,9,0.5)]"
                >
                    <div aria-hidden className="pointer-events-none absolute -right-8 -top-8 h-24 w-24 rounded-full bg-amber-300/25 blur-2xl" />
                    <div className="relative flex items-start gap-3">
                        <UserAvatar user={student} className="h-12 w-12 shrink-0 border border-amber-200 shadow-sm ring-2 ring-white" />
                        <div className="min-w-0 flex-1">
                            <span className="block truncate font-headline text-base font-black text-slate-900">{student.displayName}</span>
                            {(student.username || student.email) && (
                                <span className="block truncate text-xs font-medium text-slate-500">
                                    {student.username ? `@${student.username}` : ''}{student.username && student.email ? ' · ' : ''}{student.email || ''}
                                </span>
                            )}
                            <div className="mt-2 flex flex-wrap items-center gap-1.5">
                                <Badge variant="outline" className="rounded-lg border-slate-200 bg-white/80 font-bold text-slate-600">{student.schoolName || '-'}</Badge>
                                <Badge className="rounded-lg border border-sky-200 bg-sky-50 font-bold text-sky-700">{student.class || 'Sınıfsız'}</Badge>
                            </div>
                            <p className="mt-2 text-xs font-medium text-slate-500">
                                Kayıt: {student.createdAt ? format(new Date(student.createdAt), 'dd MMMM yyyy', { locale: tr }) : 'Bilinmiyor'}
                            </p>
                        </div>
                    </div>

                    <div className="relative mt-4 flex gap-2">
                        <Button
                            onClick={() => onApprove(student.uid)}
                            className={cn(
                                "h-11 flex-1 rounded-xl bg-gradient-to-r from-emerald-500 to-teal-600 font-black text-white shadow-lg shadow-emerald-500/20 transition-all hover:brightness-110 active:scale-[0.99]",
                                FOCUS
                            )}
                        >
                            <UserCheck className="mr-2 h-4 w-4" /> Onayla
                        </Button>
                        <AlertDialog>
                            <AlertDialogTrigger asChild>
                                <Button
                                    variant="outline"
                                    className={cn("h-11 rounded-xl border-2 border-red-200 bg-red-50 px-4 font-bold text-red-700 hover:bg-red-100", FOCUS)}
                                >
                                    <Trash2 className="mr-2 h-4 w-4" /> Reddet
                                </Button>
                            </AlertDialogTrigger>
                            <AlertDialogContent className="rounded-3xl border-slate-200 bg-white text-slate-900">
                                <AlertDialogHeader>
                                    <AlertDialogTitle>İsteği Reddet</AlertDialogTitle>
                                    <AlertDialogDescription className="text-slate-600">&quot;{student.displayName}&quot; adlı öğrencinin kayıt isteğini reddetmek istediğinize emin misiniz? Kullanıcı kalıcı olarak silinecektir.</AlertDialogDescription>
                                </AlertDialogHeader>
                                <AlertDialogFooter>
                                    <AlertDialogCancel className="h-11 rounded-xl border-slate-200 text-slate-700 hover:bg-slate-50">İptal</AlertDialogCancel>
                                    <AlertDialogAction onClick={() => onDelete(student.uid)} className="h-11 rounded-xl border-none bg-red-600 text-white hover:bg-red-700">Evet, Reddet ve Sil</AlertDialogAction>
                                </AlertDialogFooter>
                            </AlertDialogContent>
                        </AlertDialog>
                    </div>
                </div>
            ))}
        </div>
    )
}

// --- SCHEMA ---
const UserEditorSchema = z.object({
    uid: z.string().optional(),
    displayName: z.string().min(3, "Ad Soyad en az 3 karakter olmalıdır."),
    username: z.string().optional(),
    email: z.string().optional(),
    role: z.enum(['student', 'teacher', 'superadmin', 'guest']).optional().default('student'),
    password: z.string().optional(),
    classId: z.string().nullable().optional(),
    branch: z.string().nullable().optional(),
    schoolId: z.string().nullable().optional(),
    newSchoolName: z.string().optional(),
    score: z.coerce.number().optional().default(0),
}).refine(data => {
    if (!data.uid && (!data.password || data.password.length < 6)) {
        return false;
    }
    if (data.uid && data.password && data.password.length > 0 && data.password.length < 6) {
        return false;
    }
    if (data.schoolId === 'new' && (!data.newSchoolName || data.newSchoolName.trim() === '')) {
        return false;
    }
    return true;
}, {
    message: "Yeni kullanıcı için şifre zorunludur ve en az 6 karakter olmalıdır. Yeni okul adı boş bırakılamaz.",
    path: ["password"],
});

// --- PAGE COMPONENT ---

export default function StudentsPage() {
    const { user: currentUser } = useAuth();
    const [allStudents, setAllStudents] = useState<UserProfile[]>([]);
    const [classes, setClasses] = useState<SchoolClass[]>([]);
    const [schools, setSchools] = useState<School[]>([]);
    const [isLoading, setIsLoading] = useState(true);

    const [activeClassId, setActiveClassId] = useState<string>('all');
    const [activeBranch, setActiveBranch] = useState<string>('all');

    // Filtreler
    const [bulkClassId, setBulkClassId] = useState<string>('');
    const [bulkBranch, setBulkBranch] = useState<string>('');
    const [bulkSchoolId, setBulkSchoolId] = useState('');
    const [newBulkSchoolName, setNewBulkSchoolName] = useState('');
    const [schoolFilter, setSchoolFilter] = useState('all');

    const [isSaving, setIsSaving] = useState(false);
    const [bulkStudentNames, setBulkStudentNames] = useState("");
    const [newStudentName, setNewStudentName] = useState("");

    const [searchTerm, setSearchTerm] = useState("");
    const [dialogState, setDialogState] = useState<{ isOpen: boolean; user: Partial<UserProfile> | null }>({ isOpen: false, user: null });

    // Puan Dialog State
    const [scoreDialogState, setScoreDialogState] = useState<{ isOpen: boolean; student: UserProfile | null }>({ isOpen: false, student: null });

    // Pagination State
    const [currentPage, setCurrentPage] = useState(1);
    const itemsPerPage = 10;

    // --- TOPLU SİLME VE HIZLI İŞLEMLER ---
    const [selectedStudentIds, setSelectedStudentIds] = useState<string[]>([]);
    const [isBulkDeleting, setIsBulkDeleting] = useState(false);
    const [isBulkApproving, setIsBulkApproving] = useState(false);
    const [isBulkScoring, setIsBulkScoring] = useState(false);
    const [bulkScoreDialogOpen, setBulkScoreDialogOpen] = useState(false);
    const [bulkScoreAmount, setBulkScoreAmount] = useState<string>("10");
    const [bulkScoreReason, setBulkScoreReason] = useState<string>("Derse aktif katılım");
    const [createdAccounts, setCreatedAccounts] = useState<Array<{ displayName: string; username: string; email: string; tempPassword: string }>>([]);

    // Akıllı tahta modu / tam ekran
    const [boardMode, setBoardModeState] = useState(false);
    const [isFullscreen, setIsFullscreen] = useState(false);

    const { toast } = useToast();

    useEffect(() => {
        setBoardModeState(isBoardModeEnabled());
        const syncFullscreen = () => setIsFullscreen(Boolean(document.fullscreenElement));
        document.addEventListener('fullscreenchange', syncFullscreen);
        return () => document.removeEventListener('fullscreenchange', syncFullscreen);
    }, []);

    const toggleBoardMode = useCallback(() => {
        setBoardModeState(prev => {
            const next = !prev;
            setBoardMode(next);
            return next;
        });
    }, []);

    const toggleFullscreen = useCallback(async () => {
        try {
            if (document.fullscreenElement) {
                await document.exitFullscreen();
            } else {
                await document.documentElement.requestFullscreen();
            }
        } catch {
            // Tarayıcı tam ekranı desteklemiyorsa sessizce yoksay
        }
    }, []);

    const fetchAllData = useCallback(async () => {
        setIsLoading(true);
        try {
            const sanitizedTeacher = currentUser ? {
                uid: currentUser.uid,
                role: currentUser.role,
                schoolName: currentUser.schoolName,
                displayName: currentUser.displayName || '',
                email: currentUser.email || '',
            } as any : undefined;

            const { students, classes, schools } = await getStudentData(sanitizedTeacher);
            setAllStudents(students);

            const sortedClasses = [...classes].sort((a, b) => a.name.localeCompare(b.name, undefined, { numeric: true }));
            setClasses(sortedClasses);
            setSchools(schools);

            if (currentUser?.role === 'teacher' && currentUser.schoolName) {
                const teacherSchool = schools.find(s => s.name === currentUser.schoolName);
                if (teacherSchool) {
                    setSchoolFilter(prev => prev !== teacherSchool.id ? teacherSchool.id : prev);
                    setBulkSchoolId(prev => prev !== teacherSchool.id ? teacherSchool.id : prev);
                }
            }

        } catch (error) {
            console.error("Error fetching data:", error);
            toast({ title: "Hata", description: "Veri alınırken bir hata oluştu.", variant: "destructive" });
        } finally {
            setIsLoading(false);
        }
    }, [toast, currentUser?.uid, currentUser?.role, currentUser?.schoolName]);

    useEffect(() => {
        if (currentUser?.uid) {
            fetchAllData();
        }
    }, [fetchAllData, currentUser?.uid]);

    useEffect(() => {
        setCurrentPage(1);
        setSelectedStudentIds([]);
    }, [activeClassId, activeBranch, schoolFilter, searchTerm]);

    const handleDeleteUser = async (userId: string) => {
        const originalUsers = [...allStudents];
        setAllStudents(prev => prev.filter(s => s.uid !== userId));
        const result = await deleteStudentUser(userId);
        if (result.success) {
            toast({ title: "Başarılı", description: "Kullanıcı silindi." });
            await fetchAllData();
            setSelectedStudentIds(prev => prev.filter(id => id !== userId));
        } else {
            toast({ title: "Hata", description: result.error || "Kullanıcı silinirken bir hata oluştu.", variant: "destructive" });
            setAllStudents(originalUsers);
        }
    }

    const handleBulkDelete = async () => {
        if (selectedStudentIds.length === 0) return;
        setIsBulkDeleting(true);
        const originalUsers = [...allStudents];
        setAllStudents(prev => prev.filter(s => !selectedStudentIds.includes(s.uid)));

        try {
            const result = await deleteBulkStudentUsers(selectedStudentIds);
            if (result.success) {
                toast({ title: "Başarılı", description: `${result.count || selectedStudentIds.length} öğrenci başarıyla silindi.` });
                setSelectedStudentIds([]);
                await fetchAllData();
            } else {
                toast({ title: "Hata", description: result.error || "Toplu silme yapılamadı.", variant: "destructive" });
                setAllStudents(originalUsers);
            }
        } catch (error) {
            console.error("Bulk delete error", error);
            toast({ title: "Hata", description: "Toplu silme işleminde bir hata oluştu.", variant: "destructive" });
            setAllStudents(originalUsers);
        } finally {
            setIsBulkDeleting(false);
        }
    };

    const handleBulkApproveAll = async () => {
        if (pendingStudents.length === 0) return;
        setIsBulkApproving(true);
        const ids = pendingStudents.map(s => s.uid);
        const res = await approveBulkStudents(ids);
        if (res.success) {
            toast({ title: "Tümü Onaylandı!", description: `${res.count || ids.length} öğrenci aktif edildi.` });
            await fetchAllData();
        } else {
            toast({ title: "Hata", description: res.error || "Toplu onay başarısız.", variant: "destructive" });
        }
        setIsBulkApproving(false);
    };

    const handleBulkScoreSubmit = async () => {
        if (selectedStudentIds.length === 0 || !bulkScoreAmount || !bulkScoreReason.trim()) return;
        setIsBulkScoring(true);
        const res = await addBulkStudentScore(selectedStudentIds, Number(bulkScoreAmount), bulkScoreReason.trim());
        if (res.success) {
            toast({ title: "Toplu Puan Eklendi", description: `${res.count || selectedStudentIds.length} öğrenciye ${Number(bulkScoreAmount) > 0 ? `+${bulkScoreAmount}` : bulkScoreAmount} puan verildi.` });
            setBulkScoreDialogOpen(false);
            setSelectedStudentIds([]);
            await fetchAllData();
        } else {
            toast({ title: "Hata", description: res.error || "Puan eklenemedi.", variant: "destructive" });
        }
        setIsBulkScoring(false);
    };

    const handleApproveStudent = async (uid: string) => {
        const originalStudents = [...allStudents];
        setAllStudents(prev => prev.map(s => s.uid === uid ? { ...s, role: 'student' } : s));
        const result = await approveStudent(uid);
        if (result.success) {
            toast({ title: "Başarılı!", description: "Öğrenci hesabı onaylandı ve aktif hale getirildi." });
            fetchAllData();
        } else {
            toast({ title: "Onaylama Hatası", description: result.error, variant: "destructive" });
            setAllStudents(originalStudents);
        }
    };

    const handleOpenDialog = (user: Partial<UserProfile> | null = null, role: 'student' | 'teacher' | 'guest' = 'student') => {
        const defaultUser = { role: role, schoolName: currentUser?.schoolName || '' };
        setDialogState({ isOpen: true, user: user || defaultUser });
    };

    const handleAddScoreClick = (student: UserProfile) => {
        setScoreDialogState({ isOpen: true, student });
    };

    const handleScoreSave = async (uid: string, score: number, reason: string) => {
        const result = await addStudentScore(uid, score, reason);
        if (result.success) {
            toast({ title: "Puan Eklendi", description: `${score} puan başarıyla eklendi.` });
            await fetchAllData();
        } else {
            toast({ title: "Hata", description: result.error, variant: "destructive" });
        }
    };

    const handleSaveUser = async (data: z.infer<typeof UserEditorSchema>) => {
        setIsSaving(true);
        let schoolName: string | undefined;
        if (currentUser?.role === 'teacher') {
            schoolName = currentUser.schoolName;
        } else {
            schoolName = data.schoolId === 'new' ? data.newSchoolName : schools.find(s => s.id === data.schoolId)?.name;
        }

        const fullClassName = data.classId && data.branch
            ? `${classes.find(c => c.id === data.classId)?.name} - ${data.branch}`
            : data.classId
                ? classes.find(c => c.id === data.classId)?.name
                : undefined;

        const roleToSave = currentUser?.role === 'teacher' ? 'student' : data.role;
        let passwordToSave = data.password;
        if (!data.uid && roleToSave === 'student') {
            passwordToSave = '123456';
        }

        const dataToSave = {
            ...data,
            role: roleToSave,
            class: fullClassName,
            schoolName: schoolName,
            password: passwordToSave,
        };

        const result = await saveUser(dataToSave);
        if (result.success) {
            toast({ title: "Başarılı", description: `Kullanıcı ${data.uid ? 'güncellendi' : 'oluşturuldu'}.` });
            await fetchAllData();
            setDialogState({ isOpen: false, user: null });
        } else {
            toast({ title: "Hata", description: result.error, variant: "destructive" });
        }
        setIsSaving(false);
    };

    const handleAddSingleStudent = async (e: React.FormEvent) => {
        e.preventDefault();
        if (!currentUser || !selectedBulkClassData || !bulkBranch || bulkBranch === 'all' || !newStudentName.trim()) {
            toast({ title: "Eksik Bilgi", description: "Lütfen bir sınıf, şube seçin ve öğrenci adı girin.", variant: "destructive" });
            return;
        }

        let schoolNameToAdd = newBulkSchoolName;
        if (currentUser.role === 'teacher') {
            schoolNameToAdd = currentUser.schoolName || '';
        } else {
            if (bulkSchoolId === 'new') {
                if (!newBulkSchoolName.trim()) {
                    toast({ title: "Eksik Bilgi", description: "Yeni okul adını giriniz.", variant: "destructive" });
                    return;
                }
                schoolNameToAdd = newBulkSchoolName.trim();
            } else {
                schoolNameToAdd = schools.find(s => s.id === bulkSchoolId)?.name || '';
            }
        }

        if (!schoolNameToAdd) {
            toast({ title: "Eksik Bilgi", description: "Okul bilgisi bulunamadı.", variant: "destructive" });
            return;
        }

        setIsSaving(true);
        const fullClassName = `${selectedBulkClassData.name} - ${bulkBranch}`;
        const result = await saveUser({
            displayName: newStudentName,
            role: 'student',
            class: fullClassName,
            schoolName: schoolNameToAdd,
            password: '123456'
        });

        if (result.success) {
            toast({ title: "Başarılı", description: `${newStudentName} eklendi (Şifre: 123456).` });
            setNewStudentName("");
            await fetchAllData();
        } else {
            toast({ title: "Hata", description: result.error, variant: "destructive" });
        }
        setIsSaving(false);
    };

    const handleBulkAdd = async (e: React.FormEvent) => {
        e.preventDefault();
        let schoolNameForBulk: string | undefined;
        if (currentUser?.role === 'teacher') {
            schoolNameForBulk = currentUser.schoolName;
        } else {
            if (bulkSchoolId === 'new') {
                schoolNameForBulk = newBulkSchoolName.trim();
            } else {
                schoolNameForBulk = schools.find(s => s.id === bulkSchoolId)?.name;
            }
        }
        if (!selectedBulkClassData || !bulkBranch || !bulkStudentNames.trim() || !schoolNameForBulk) {
            toast({ title: "Eksik Bilgi", description: "Lütfen bir sınıf, şube, okul seçin ve öğrenci adları girin.", variant: "destructive" });
            return;
        }
        setIsSaving(true);
        const className = `${selectedBulkClassData.name} - ${bulkBranch}`;
        const names = bulkStudentNames.split('\n').map(name => name.trim()).filter(Boolean);
        const result = await bulkAddStudents(names, className, schoolNameForBulk, currentUser?.uid);
        if (result.createdAccounts && result.createdAccounts.length > 0) {
            setCreatedAccounts(result.createdAccounts);
        }
        if (result.success) {
            toast({ title: "Başarılı", description: `${result.successCount} öğrenci eklendi.` });
            setBulkStudentNames("");
            await fetchAllData();
        } else {
            toast({ title: "Hata", description: result.error, variant: "destructive" });
        }
        setIsSaving(false);
    }

    const selectedClass = useMemo(() => classes.find(c => c.id === activeClassId), [activeClassId, classes]);
    const selectedBulkClassData = classes.find(c => c.id === bulkClassId);

    const filteredStudents = useMemo(() => {
        let list = allStudents.filter(s => s.role === 'student');
        if (currentUser?.role === 'superadmin') {
            if (schoolFilter !== 'all') {
                const selectedSchool = schools.find(s => s.id === schoolFilter);
                if (selectedSchool) {
                    list = list.filter(s => s.schoolName === selectedSchool.name);
                }
            }
        }
        else if (currentUser?.role === 'teacher') {
            if (currentUser.schoolName) {
                const teacherSchool = currentUser.schoolName.trim().toLocaleLowerCase('tr');
                list = list.filter(s => s.schoolName && s.schoolName.trim().toLocaleLowerCase('tr') === teacherSchool);
            } else {
                list = [];
            }
        }
        if (activeClassId !== 'all' && selectedClass) {
            if (activeBranch === 'all') {
                list = list.filter(s => s.class?.startsWith(selectedClass.name));
            } else {
                list = list.filter(s => s.class === `${selectedClass.name} - ${activeBranch}`);
            }
        }
        if (searchTerm) {
            const lowercasedTerm = searchTerm.toLowerCase();
            list = list.filter(s => s.displayName && s.displayName.toLowerCase().includes(lowercasedTerm));
        }
        return list.sort((a, b) => (a.displayName || '').localeCompare(b.displayName || '', 'tr'));
    }, [allStudents, activeClassId, activeBranch, selectedClass, searchTerm, schoolFilter, schools, currentUser?.role, currentUser?.schoolName]);

    const totalScore = useMemo(
        () => filteredStudents.reduce((sum, s) => sum + (Number(s.score) || 0), 0),
        [filteredStudents]
    );

    const totalPages = Math.ceil(filteredStudents.length / itemsPerPage);
    const paginatedStudents = useMemo(() => {
        const startIndex = (currentPage - 1) * itemsPerPage;
        const endIndex = startIndex + itemsPerPage;
        return filteredStudents.slice(startIndex, endIndex);
    }, [filteredStudents, currentPage]);

    const pendingStudents = useMemo(() => {
        let pending = allStudents.filter(s => s.role === 'pending');
        if (currentUser?.role === 'teacher' && currentUser.schoolName) {
            const teacherSchoolNormalized = currentUser.schoolName.trim().toLocaleLowerCase('tr');
            pending = pending.filter(s => {
                const studentSchoolNormalized = s.schoolName ? s.schoolName.trim().toLocaleLowerCase('tr') : '';
                return studentSchoolNormalized === teacherSchoolNormalized;
            });
        }
        return pending.sort((a, b) => (b.createdAt || 0) < (a.createdAt || 0) ? -1 : 1);
    }, [allStudents, currentUser?.role, currentUser?.schoolName]);

    // --- Seçim İşleyicileri ---
    const handleSelectUser = (uid: string) => {
        setSelectedStudentIds(prev =>
            prev.includes(uid)
                ? prev.filter(id => id !== uid)
                : [...prev, uid]
        );
    };

    const handleSelectAll = (checked: boolean) => {
        if (checked) {
            const idsToSelect = paginatedStudents.map(s => s.uid);
            setSelectedStudentIds(prev => Array.from(new Set([...prev, ...idsToSelect])));
        } else {
            const idsToDeselect = paginatedStudents.map(s => s.uid);
            setSelectedStudentIds(prev => prev.filter(id => !idsToDeselect.includes(id)));
        }
    };

    const clearFilters = () => {
        setActiveClassId('all');
        setActiveBranch('all');
        setSearchTerm('');
        if (currentUser?.role === 'superadmin') {
            setSchoolFilter('all');
        }
    };

    const hasActiveFilters = activeClassId !== 'all' || activeBranch !== 'all' || searchTerm.trim().length > 0 || (currentUser?.role === 'superadmin' && schoolFilter !== 'all');

    if (isLoading) {
        return (
            <TeacherShell title="Öğrenci Yönetimi" subtitle="Kayıtlı öğrenciler yükleniyor...">
                <div className="flex min-h-[60vh] items-center justify-center">
                    <div className="relative overflow-hidden rounded-3xl border border-slate-200 bg-white/95 px-10 py-12 text-center shadow-[0_26px_60px_-30px_rgba(79,70,229,0.45)]">
                        <div aria-hidden className="pointer-events-none absolute -right-10 -top-10 h-32 w-32 rounded-full bg-fuchsia-300/30 blur-3xl" />
                        <div aria-hidden className="pointer-events-none absolute -bottom-10 -left-10 h-32 w-32 rounded-full bg-indigo-300/30 blur-3xl" />
                        <div className="relative mx-auto flex h-20 w-20 items-center justify-center rounded-3xl bg-gradient-to-br from-indigo-500 to-fuchsia-500 shadow-xl shadow-indigo-500/30">
                            <Loader2 className="h-10 w-10 animate-spin text-white" />
                        </div>
                        <p className="relative mt-4 font-headline text-lg font-black text-slate-800">Öğrenciler hazırlanıyor</p>
                        <p className="relative mt-1 text-sm font-medium text-slate-500">Veriler güvenli şekilde yükleniyor...</p>
                    </div>
                </div>
            </TeacherShell>
        );
    }

    return (
        <TeacherShell
            title="Öğrenci Yönetimi"
            subtitle="Kayıtlı öğrencileri listeleyin, puan verin, yeni hesap ekleyin ve bekleyenleri onaylayın."
            badge={`${filteredStudents.length} Öğrenci`}
            icon={<UserCog className="h-5 w-5" />}
        >
            <div className="space-y-6">
                {/* Premium hero */}
                <section className="relative overflow-hidden rounded-3xl bg-gradient-to-br from-indigo-950 via-indigo-800 to-fuchsia-900 p-5 text-white shadow-[0_26px_60px_-24px_rgba(79,70,229,0.65)] ring-1 ring-white/10 sm:p-6 lg:p-7">
                    <div aria-hidden className="pointer-events-none absolute -right-16 -top-24 h-64 w-64 rounded-full bg-fuchsia-500/35 blur-3xl" />
                    <div aria-hidden className="pointer-events-none absolute -bottom-28 -left-10 h-64 w-64 rounded-full bg-cyan-400/25 blur-3xl" />
                    <div aria-hidden className="pointer-events-none absolute left-1/2 top-1/3 h-48 w-48 rounded-full bg-amber-300/20 blur-3xl" />
                    <div aria-hidden className="pointer-events-none absolute inset-x-0 top-0 h-px bg-gradient-to-r from-transparent via-amber-200/70 to-transparent" />

                    <div className="relative z-10 flex flex-wrap items-start justify-between gap-4">
                        <div className="min-w-0 max-w-2xl">
                            <span className="inline-flex items-center gap-1.5 rounded-full border border-white/15 bg-white/10 px-3 py-1 text-[11px] font-extrabold uppercase tracking-wider text-amber-200">
                                <Sparkles className="h-3.5 w-3.5" /> Öğrenci Yönetim Merkezi
                            </span>
                            <h2 className="mt-3 font-headline text-2xl font-black tracking-tight sm:text-3xl xl:text-4xl">
                                Sınıfınızı tek ekrandan yönetin
                            </h2>
                            <p className="mt-1.5 text-sm font-medium text-indigo-100/85 sm:text-base">
                                Öğrencileri filtreleyin, puan verin, yeni hesap oluşturun ve kayıt isteklerini anında onaylayın.
                            </p>

                            <div className="mt-4 flex flex-wrap gap-2">
                                <span className="inline-flex items-center gap-1.5 rounded-full border border-white/10 bg-white/10 px-3 py-1.5 text-xs font-bold text-white/90">
                                    <Users className="h-3.5 w-3.5 text-cyan-300" /> {filteredStudents.length} öğrenci
                                </span>
                                <span className="inline-flex items-center gap-1.5 rounded-full border border-white/10 bg-white/10 px-3 py-1.5 text-xs font-bold text-white/90">
                                    <UserCheck className="h-3.5 w-3.5 text-amber-300" /> {pendingStudents.length} onay bekliyor
                                </span>
                                <span className="inline-flex items-center gap-1.5 rounded-full border border-white/10 bg-white/10 px-3 py-1.5 text-xs font-bold text-white/90">
                                    <Star className="h-3.5 w-3.5 text-fuchsia-300" /> {totalScore} toplam puan
                                </span>
                            </div>
                        </div>

                        <div className="flex flex-wrap items-center gap-2.5">
                            <button
                                type="button"
                                onClick={toggleBoardMode}
                                title="Akıllı Tahta Modu: yazıları büyütür ve animasyonları azaltır"
                                aria-label="Akıllı Tahta Modu"
                                aria-pressed={boardMode}
                                className={cn(
                                    'inline-flex h-14 touch-manipulation items-center gap-2 rounded-2xl border-2 border-b-[3px] px-4 text-sm font-extrabold transition-all active:translate-y-[1px]',
                                    boardMode
                                        ? 'border-amber-500/70 border-b-amber-600 bg-gradient-to-b from-amber-300 to-amber-400 text-amber-950 shadow-lg shadow-amber-500/25'
                                        : 'border-white/15 border-b-white/25 bg-white/10 text-white hover:bg-white/20',
                                    'focus-visible:outline-none focus-visible:ring-4 focus-visible:ring-amber-400'
                                )}
                            >
                                <Monitor className="h-5 w-5" />
                                <span className="hidden sm:inline">Tahta Modu</span>
                            </button>

                            <button
                                type="button"
                                onClick={toggleFullscreen}
                                aria-label={isFullscreen ? 'Tam ekrandan çık' : 'Tam ekran yap'}
                                title={isFullscreen ? 'Tam Ekrandan Çık' : 'Tam Ekran (Akıllı Tahta)'}
                                className="inline-flex h-14 w-14 touch-manipulation items-center justify-center rounded-2xl border border-white/15 bg-white/10 text-white transition-all hover:bg-white/20 active:scale-95 focus-visible:outline-none focus-visible:ring-4 focus-visible:ring-amber-400"
                            >
                                {isFullscreen ? <Minimize2 className="h-6 w-6" /> : <Maximize2 className="h-6 w-6" />}
                            </button>

                            <button
                                type="button"
                                onClick={() => fetchAllData()}
                                aria-label="Verileri yenile"
                                title="Verileri Yenile"
                                className="inline-flex h-14 w-14 touch-manipulation items-center justify-center rounded-2xl border border-white/15 bg-white/10 text-white transition-all hover:bg-white/20 active:scale-95 focus-visible:outline-none focus-visible:ring-4 focus-visible:ring-amber-400"
                            >
                                <RefreshCw className="h-6 w-6" />
                            </button>
                        </div>
                    </div>

                    <div className="relative z-10 mt-5 max-w-2xl">
                        <Search className="pointer-events-none absolute left-4 top-1/2 h-5 w-5 -translate-y-1/2 text-indigo-400" />
                        <input
                            value={searchTerm}
                            onChange={(e) => setSearchTerm(e.target.value)}
                            placeholder="Öğrenci adı ara"
                            aria-label="Öğrenci adı ara"
                            className="h-14 w-full rounded-2xl border-2 border-white/60 bg-white/95 pl-12 pr-12 text-base font-medium text-slate-900 shadow-inner placeholder:text-slate-400 transition-colors focus:border-amber-300 focus-visible:outline-none focus-visible:ring-4 focus-visible:ring-amber-400"
                        />
                        {searchTerm ? (
                            <button
                                type="button"
                                onClick={() => setSearchTerm('')}
                                aria-label="Aramayı temizle"
                                className="absolute right-1 top-1 flex h-12 w-12 touch-manipulation items-center justify-center rounded-xl text-slate-500 transition-colors hover:bg-slate-100 hover:text-slate-800"
                            >
                                <X className="h-5 w-5" />
                            </button>
                        ) : (
                            <kbd className="pointer-events-none absolute right-3 top-1/2 hidden -translate-y-1/2 rounded-lg border border-slate-200 bg-slate-50 px-2 py-1 text-xs font-bold text-slate-400 sm:block">
                                /
                            </kbd>
                        )}
                    </div>
                </section>

                {/* İstatistik kartları */}
                <div className="grid grid-cols-2 gap-3 lg:grid-cols-4">
                    <StatCard icon={Users} label="Toplam Öğrenci" value={filteredStudents.length} hint="Aktif filtre kapsamında" gradient="from-indigo-500 to-blue-600" />
                    <StatCard icon={UserCheck} label="Onay Bekleyen" value={pendingStudents.length} hint="Kayıt istekleri" gradient="from-amber-400 to-orange-500" />
                    <StatCard icon={CheckCircle2} label="Seçili Öğrenci" value={selectedStudentIds.length} hint="Toplu işlem için hazır" gradient="from-fuchsia-500 to-purple-600" />
                    <StatCard icon={Star} label="Toplam Puan" value={totalScore} hint="Listelenen öğrenciler" gradient="from-emerald-500 to-teal-600" />
                </div>

                <Tabs defaultValue="list" className="space-y-5">
                    <div className="rounded-2xl border border-slate-200/80 bg-white/90 p-1.5 shadow-sm">
                        <TabsList className="grid h-auto w-full grid-cols-1 gap-1.5 bg-transparent p-0 sm:grid-cols-3">
                            <TabsTrigger
                                value="list"
                                className="min-h-[52px] touch-manipulation rounded-xl px-4 text-sm font-extrabold text-slate-600 transition-all data-[state=active]:bg-gradient-to-r data-[state=active]:from-indigo-600 data-[state=active]:to-fuchsia-600 data-[state=active]:text-white data-[state=active]:shadow-lg data-[state=active]:shadow-indigo-500/25"
                            >
                                <Users className="mr-2 h-4 w-4" /> Öğrenci Listesi
                                <span className="ml-2 inline-flex h-5 min-w-5 items-center justify-center rounded-full bg-slate-100 px-1.5 text-[10px] font-black text-slate-600">
                                    {filteredStudents.length}
                                </span>
                            </TabsTrigger>
                            <TabsTrigger
                                value="pending"
                                className="min-h-[52px] touch-manipulation rounded-xl px-4 text-sm font-extrabold text-slate-600 transition-all data-[state=active]:bg-gradient-to-r data-[state=active]:from-amber-500 data-[state=active]:to-orange-500 data-[state=active]:text-white data-[state=active]:shadow-lg data-[state=active]:shadow-amber-500/25"
                            >
                                <UserCheck className="mr-2 h-4 w-4" /> Onay Bekleyenler
                                {pendingStudents.length > 0 && <span className="ml-2 inline-flex h-5 min-w-5 items-center justify-center rounded-full bg-red-500 px-1.5 text-[10px] font-black text-white">{pendingStudents.length}</span>}
                            </TabsTrigger>
                            <TabsTrigger
                                value="add"
                                className="min-h-[52px] touch-manipulation rounded-xl px-4 text-sm font-extrabold text-slate-600 transition-all data-[state=active]:bg-gradient-to-r data-[state=active]:from-emerald-500 data-[state=active]:to-teal-600 data-[state=active]:text-white data-[state=active]:shadow-lg data-[state=active]:shadow-emerald-500/25"
                            >
                                <UserPlus className="mr-2 h-4 w-4" /> Yeni Ekle
                            </TabsTrigger>
                        </TabsList>
                    </div>

                    <TabsContent value="list" className="space-y-5 outline-none">
                        {/* Filtre kartı */}
                        <div className="rounded-3xl border border-slate-200/80 bg-white/95 p-5 shadow-sm">
                            <div className="flex flex-wrap items-center justify-between gap-3">
                                <div className="flex items-center gap-3">
                                    <div className="flex h-11 w-11 items-center justify-center rounded-2xl bg-gradient-to-br from-indigo-500 to-fuchsia-600 text-white shadow-md shadow-indigo-500/25">
                                        <SlidersHorizontal className="h-5 w-5" />
                                    </div>
                                    <div>
                                        <h3 className="font-headline text-lg font-black text-slate-900">Filtrele &amp; Daralt</h3>
                                        <p className="text-xs font-medium text-slate-500">Okul, sınıf ve şubeye göre öğrencileri listeleyin.</p>
                                    </div>
                                </div>
                                {hasActiveFilters && (
                                    <button
                                        type="button"
                                        onClick={clearFilters}
                                        className={cn(
                                            "inline-flex h-11 touch-manipulation items-center gap-1.5 rounded-xl border border-slate-200 bg-slate-50 px-4 text-xs font-extrabold text-slate-600 transition-colors hover:bg-slate-100 hover:text-slate-900",
                                            FOCUS
                                        )}
                                    >
                                        <X className="h-4 w-4" /> Filtreleri Temizle
                                    </button>
                                )}
                            </div>

                            <div className="mt-4 grid grid-cols-1 gap-3 md:grid-cols-2 xl:grid-cols-4">
                                {currentUser?.role === 'superadmin' && (
                                    <div className="space-y-1.5">
                                        <Label className="text-[11px] font-black uppercase tracking-wider text-slate-500">Okul</Label>
                                        <Select value={schoolFilter} onValueChange={setSchoolFilter}>
                                            <SelectTrigger className="h-12 rounded-xl border-slate-200 bg-white text-slate-900">
                                                <SelectValue placeholder="Okul Seç..." />
                                            </SelectTrigger>
                                            <SelectContent className="rounded-xl border-slate-200 bg-white text-slate-900">
                                                <SelectItem value="all">Tüm Okullar</SelectItem>
                                                {schools.map(s => <SelectItem key={s.id} value={s.id}>{s.name}</SelectItem>)}
                                            </SelectContent>
                                        </Select>
                                    </div>
                                )}
                                <div className="space-y-1.5">
                                    <Label className="text-[11px] font-black uppercase tracking-wider text-slate-500">Sınıf</Label>
                                    <Select value={activeClassId} onValueChange={v => { setActiveClassId(v); setActiveBranch('all'); }}>
                                        <SelectTrigger className="h-12 rounded-xl border-slate-200 bg-white text-slate-900"><SelectValue placeholder="Sınıf Seç..." /></SelectTrigger>
                                        <SelectContent className="rounded-xl border-slate-200 bg-white text-slate-900">
                                            <SelectItem value="all">Tüm Sınıflar</SelectItem>
                                            {classes.map(c => <SelectItem key={c.id} value={c.id}>{c.name}</SelectItem>)}
                                        </SelectContent>
                                    </Select>
                                </div>
                                <div className="space-y-1.5">
                                    <Label className="text-[11px] font-black uppercase tracking-wider text-slate-500">Şube</Label>
                                    <Select value={activeBranch} onValueChange={setActiveBranch} disabled={activeClassId === 'all'}>
                                        <SelectTrigger className="h-12 rounded-xl border-slate-200 bg-white text-slate-900"><SelectValue placeholder="Şube Seç..." /></SelectTrigger>
                                        <SelectContent className="rounded-xl border-slate-200 bg-white text-slate-900">
                                            <SelectItem value="all">Tüm Şubeler</SelectItem>
                                            {selectedClass?.branches?.map(b => <SelectItem key={b} value={b}>{b}</SelectItem>)}
                                        </SelectContent>
                                    </Select>
                                </div>
                                <div className="flex flex-col justify-end">
                                    <div className="flex h-12 items-center gap-2 rounded-xl border border-indigo-100 bg-gradient-to-r from-indigo-50 to-fuchsia-50 px-4">
                                        <GraduationCap className="h-5 w-5 shrink-0 text-indigo-500" />
                                        <span className="truncate text-sm font-bold text-indigo-900">
                                            {selectedClass ? selectedClass.name : 'Tüm Sınıflar'}
                                            {activeBranch !== 'all' ? ` • ${activeBranch}` : ''}
                                        </span>
                                    </div>
                                </div>
                            </div>
                        </div>

                        {/* Seçim araç çubuğu */}
                        {selectedStudentIds.length > 0 && (
                            <div className="relative overflow-hidden rounded-3xl border border-indigo-200 bg-gradient-to-r from-indigo-600 via-indigo-600 to-fuchsia-600 p-4 text-white shadow-lg shadow-indigo-500/25">
                                <div aria-hidden className="pointer-events-none absolute -right-8 -top-10 h-28 w-28 rounded-full bg-white/15 blur-2xl" />
                                <div className="relative flex flex-wrap items-center justify-between gap-3">
                                    <div className="flex items-center gap-2.5">
                                        <span className="flex h-9 min-w-9 items-center justify-center rounded-xl bg-white/20 px-2 font-headline text-lg font-black">{selectedStudentIds.length}</span>
                                        <span className="text-sm font-bold">öğrenci seçildi</span>
                                        <Button
                                            variant="ghost"
                                            size="sm"
                                            onClick={() => setSelectedStudentIds([])}
                                            className={cn("h-9 w-9 rounded-full p-0 text-white/80 hover:bg-white/15 hover:text-white", FOCUS)}
                                            aria-label="Seçimi temizle"
                                        >
                                            <X className="h-4 w-4" />
                                        </Button>
                                    </div>
                                    <div className="flex flex-wrap items-center gap-2">
                                        <button
                                            type="button"
                                            onClick={() => setBulkScoreDialogOpen(true)}
                                            className={cn(
                                                "inline-flex h-11 touch-manipulation items-center gap-2 rounded-xl border border-amber-200/60 bg-gradient-to-r from-amber-300 to-orange-400 px-4 text-sm font-black text-amber-950 shadow-sm transition-all hover:brightness-105 active:scale-[0.98]",
                                                FOCUS
                                            )}
                                        >
                                            <Star className="h-4 w-4 fill-amber-900/20" /> Toplu Puan Ver
                                        </button>
                                        <AlertDialog>
                                            <AlertDialogTrigger asChild>
                                                <button
                                                    type="button"
                                                    className={cn(
                                                        "inline-flex h-11 touch-manipulation items-center gap-2 rounded-xl border border-red-300/60 bg-red-500 px-4 text-sm font-black text-white shadow-sm transition-all hover:bg-red-600 active:scale-[0.98]",
                                                        FOCUS
                                                    )}
                                                >
                                                    <Trash2 className="h-4 w-4" /> Seçilenleri Sil
                                                </button>
                                            </AlertDialogTrigger>
                                            <AlertDialogContent className="rounded-3xl border-slate-200 bg-white text-slate-900">
                                                <AlertDialogHeader>
                                                    <AlertDialogTitle className="text-red-600">Toplu Silme İşlemi</AlertDialogTitle>
                                                    <AlertDialogDescription className="text-slate-600">
                                                        Seçilen <span className="font-bold text-slate-900">{selectedStudentIds.length}</span> öğrenci kalıcı olarak silinecektir. Bu işlem geri alınamaz.
                                                    </AlertDialogDescription>
                                                </AlertDialogHeader>
                                                <AlertDialogFooter>
                                                    <AlertDialogCancel className="h-11 rounded-xl border-slate-200 text-slate-700 hover:bg-slate-50">İptal</AlertDialogCancel>
                                                    <AlertDialogAction onClick={handleBulkDelete} disabled={isBulkDeleting} className="h-11 rounded-xl bg-red-600 text-white hover:bg-red-700">
                                                        {isBulkDeleting ? <Loader2 className="mr-2 h-4 w-4 animate-spin" /> : <Trash2 className="mr-2 h-4 w-4" />}
                                                        Evet, Hepsini Sil
                                                    </AlertDialogAction>
                                                </AlertDialogFooter>
                                            </AlertDialogContent>
                                        </AlertDialog>
                                    </div>
                                </div>
                            </div>
                        )}

                        <StudentTable
                            students={paginatedStudents}
                            isLoading={isLoading}
                            onEdit={handleOpenDialog}
                            onDelete={handleDeleteUser}
                            onAddScore={handleAddScoreClick}
                            selectedIds={selectedStudentIds}
                            onSelect={handleSelectUser}
                            onSelectAll={handleSelectAll}
                        />

                        {filteredStudents.length > 0 && (
                            <div className="flex flex-wrap items-center justify-between gap-3 rounded-3xl border border-slate-200/80 bg-white/95 px-4 py-3 shadow-sm">
                                <div className="text-sm font-medium text-slate-600">
                                    Toplam <span className="font-black text-slate-900">{filteredStudents.length}</span> öğrenciden <span className="font-black text-slate-900">{(currentPage - 1) * itemsPerPage + 1}</span> - <span className="font-black text-slate-900">{Math.min(currentPage * itemsPerPage, filteredStudents.length)}</span> arası gösteriliyor.
                                </div>
                                <div className="flex items-center gap-2">
                                    <Button
                                        variant="outline"
                                        onClick={() => setCurrentPage(prev => Math.max(prev - 1, 1))}
                                        disabled={currentPage === 1}
                                        className={cn("h-11 touch-manipulation rounded-xl border-slate-200 px-4 font-bold text-slate-700 hover:bg-slate-50", FOCUS)}
                                    >
                                        <ChevronLeft className="mr-1 h-4 w-4" /> Önceki
                                    </Button>
                                    <div className="rounded-xl border border-slate-200 bg-slate-50 px-3 py-2 text-sm font-black text-slate-700">
                                        {currentPage} / {totalPages}
                                    </div>
                                    <Button
                                        variant="outline"
                                        onClick={() => setCurrentPage(prev => Math.min(prev + 1, totalPages))}
                                        disabled={currentPage === totalPages}
                                        className={cn("h-11 touch-manipulation rounded-xl border-slate-200 px-4 font-bold text-slate-700 hover:bg-slate-50", FOCUS)}
                                    >
                                        Sonraki <ChevronRight className="ml-1 h-4 w-4" />
                                    </Button>
                                </div>
                            </div>
                        )}
                    </TabsContent>

                    <TabsContent value="pending" className="space-y-5 outline-none">
                        <div className="rounded-3xl border border-amber-200/70 bg-white/95 p-5 shadow-sm">
                            <div className="flex flex-wrap items-center justify-between gap-3">
                                <div className="flex items-center gap-3">
                                    <div className="flex h-11 w-11 items-center justify-center rounded-2xl bg-gradient-to-br from-amber-400 to-orange-500 text-white shadow-md shadow-amber-500/25">
                                        <UserCheck className="h-5 w-5" />
                                    </div>
                                    <div>
                                        <h3 className="font-headline text-lg font-black text-slate-900">Onay Bekleyen Öğrenciler</h3>
                                        <p className="text-xs font-medium text-slate-500">Yeni kayıt olan ve sisteme girmek için onayınızı bekleyen öğrenciler.</p>
                                    </div>
                                </div>
                                {pendingStudents.length > 0 && (
                                    <Button
                                        onClick={handleBulkApproveAll}
                                        disabled={isBulkApproving}
                                        className={cn(
                                            "h-12 touch-manipulation rounded-xl bg-gradient-to-r from-emerald-500 to-teal-600 px-5 font-black text-white shadow-lg shadow-emerald-500/25 transition-all hover:brightness-110 active:scale-[0.99]",
                                            FOCUS
                                        )}
                                    >
                                        {isBulkApproving ? <Loader2 className="mr-2 h-5 w-5 animate-spin" /> : <UserCheck className="mr-2 h-5 w-5" />}
                                        Tümünü Onayla ({pendingStudents.length})
                                    </Button>
                                )}
                            </div>
                            <div className="mt-5">
                                <PendingStudentTable students={pendingStudents} onApprove={handleApproveStudent} onDelete={handleDeleteUser} />
                            </div>
                        </div>
                    </TabsContent>

                    <TabsContent value="add" className="outline-none">
                        <div className="overflow-hidden rounded-3xl border border-slate-200/80 bg-white/95 shadow-[0_20px_45px_-34px_rgba(16,185,129,0.5)]">
                            <div className="relative overflow-hidden bg-gradient-to-br from-emerald-700 via-teal-700 to-cyan-800 px-5 py-5 text-white sm:px-7">
                                <div aria-hidden className="pointer-events-none absolute -right-10 -top-12 h-40 w-40 rounded-full bg-emerald-300/30 blur-3xl" />
                                <div aria-hidden className="pointer-events-none absolute -bottom-16 left-1/4 h-36 w-36 rounded-full bg-cyan-300/20 blur-3xl" />
                                <div aria-hidden className="pointer-events-none absolute inset-x-0 top-0 h-px bg-gradient-to-r from-transparent via-amber-200/70 to-transparent" />
                                <div className="relative flex items-center gap-3">
                                    <div className="flex h-12 w-12 items-center justify-center rounded-2xl bg-white/15 ring-1 ring-white/25">
                                        <UserPlus className="h-6 w-6" />
                                    </div>
                                    <div>
                                        <h3 className="font-headline text-xl font-black sm:text-2xl">Öğrenci Ekle</h3>
                                        <p className="text-sm font-medium text-emerald-100/90">
                                            Tek tek veya toplu kayıt oluşturun. Toplu eklenen hesaplar için geçici şifreler üretilir.
                                        </p>
                                    </div>
                                </div>
                            </div>

                            <div className="p-5 sm:p-7">
                                <div className="grid grid-cols-1 gap-4 md:grid-cols-3">
                                    {currentUser?.role === 'superadmin' && (
                                        <div className="space-y-1.5">
                                            <Label htmlFor="bulk-school" className="text-[11px] font-black uppercase tracking-wider text-slate-500">Okul</Label>
                                            <Select value={bulkSchoolId} onValueChange={setBulkSchoolId}>
                                                <SelectTrigger id="bulk-school" className="h-12 rounded-xl border-slate-200 bg-white text-slate-900"><SelectValue placeholder="Okul Seçin..." /></SelectTrigger>
                                                <SelectContent className="rounded-xl border-slate-200 bg-white text-slate-900">
                                                    {schools.map(s => <SelectItem key={s.id} value={s.id}>{s.name}</SelectItem>)}
                                                    <SelectItem value="new"><span className="flex items-center gap-2"><PlusCircle className="h-4 w-4 text-indigo-600" />Diğer (Yeni Okul Ekle)</span></SelectItem>
                                                </SelectContent>
                                            </Select>
                                        </div>
                                    )}
                                    <div className="space-y-1.5">
                                        <Label className="text-[11px] font-black uppercase tracking-wider text-slate-500">Sınıf</Label>
                                        <Select value={bulkClassId} onValueChange={v => { setBulkClassId(v); setBulkBranch(''); }}>
                                            <SelectTrigger className="h-12 rounded-xl border-slate-200 bg-white text-slate-900"><SelectValue placeholder="Sınıf Seç..." /></SelectTrigger>
                                            <SelectContent className="rounded-xl border-slate-200 bg-white text-slate-900">{classes.map(c => <SelectItem key={c.id} value={c.id}>{c.name}</SelectItem>)}</SelectContent>
                                        </Select>
                                    </div>
                                    <div className="space-y-1.5">
                                        <Label className="text-[11px] font-black uppercase tracking-wider text-slate-500">Şube</Label>
                                        <Select value={bulkBranch} onValueChange={setBulkBranch} disabled={!selectedBulkClassData}>
                                            <SelectTrigger className="h-12 rounded-xl border-slate-200 bg-white text-slate-900"><SelectValue placeholder="Şube Seç..." /></SelectTrigger>
                                            <SelectContent className="rounded-xl border-slate-200 bg-white text-slate-900">
                                                {selectedBulkClassData?.branches?.map(b => <SelectItem key={b} value={b}>{b}</SelectItem>)}
                                            </SelectContent>
                                        </Select>
                                    </div>
                                    {bulkSchoolId === 'new' && currentUser?.role !== 'teacher' && (
                                        <div className="space-y-1.5 animate-in slide-in-from-top-2 md:col-span-3">
                                            <Label htmlFor="new-bulk-school-name" className="text-[11px] font-black uppercase tracking-wider text-slate-500">Yeni Okul Adı</Label>
                                            <Input id="new-bulk-school-name" value={newBulkSchoolName} onChange={e => setNewBulkSchoolName(e.target.value)} placeholder="Okulun tam adını girin" className="h-12 rounded-xl border-slate-200 bg-white text-slate-900" />
                                        </div>
                                    )}
                                </div>

                                <Tabs defaultValue="bulk" className="mt-6 w-full">
                                    <TabsList className="grid h-auto w-full grid-cols-2 gap-1.5 rounded-2xl border border-slate-200 bg-slate-100 p-1.5">
                                        <TabsTrigger value="bulk" className="min-h-[48px] rounded-xl text-sm font-extrabold text-slate-600 data-[state=active]:bg-gradient-to-r data-[state=active]:from-emerald-500 data-[state=active]:to-teal-600 data-[state=active]:text-white data-[state=active]:shadow-md">Toplu Liste Ekle</TabsTrigger>
                                        <TabsTrigger value="single" className="min-h-[48px] rounded-xl text-sm font-extrabold text-slate-600 data-[state=active]:bg-gradient-to-r data-[state=active]:from-indigo-600 data-[state=active]:to-fuchsia-600 data-[state=active]:text-white data-[state=active]:shadow-md">Tek Tek Ekle</TabsTrigger>
                                    </TabsList>

                                    <div className="mt-5 rounded-3xl border border-slate-200 bg-gradient-to-br from-slate-50 to-indigo-50/40 p-4 sm:p-6">
                                        <TabsContent value="single" className="mt-0">
                                            <form onSubmit={handleAddSingleStudent} className="flex flex-col gap-4 sm:flex-row sm:items-end">
                                                <div className="flex-1 space-y-2">
                                                    <Label className="text-sm font-bold text-slate-700">Öğrenci Adı Soyadı</Label>
                                                    <Input placeholder="Örn: Ahmet Yılmaz" value={newStudentName} onChange={e => setNewStudentName(e.target.value)} className="h-12 rounded-xl border-slate-200 bg-white text-slate-900" />
                                                </div>
                                                <Button type="submit" className={cn("h-12 touch-manipulation rounded-xl bg-gradient-to-r from-indigo-600 to-fuchsia-600 px-8 text-base font-black text-white shadow-lg shadow-indigo-500/25 transition-all hover:brightness-110 active:scale-[0.99]", FOCUS)} disabled={isSaving || !selectedBulkClassData || !bulkBranch || !newStudentName.trim()}>
                                                    {isSaving ? <Loader2 className="mr-2 h-5 w-5 animate-spin" /> : <UserPlus className="mr-2 h-5 w-5" />} Ekle
                                                </Button>
                                            </form>
                                        </TabsContent>

                                        <TabsContent value="bulk" className="mt-0 space-y-4">
                                            <div className="space-y-2">
                                                <Label className="text-sm font-bold text-slate-700">Öğrenci Listesi (Her Satıra Bir İsim)</Label>
                                                <Textarea value={bulkStudentNames} onChange={e => setBulkStudentNames(e.target.value)} placeholder={"Ahmet Yılmaz\nAyşe Kaya\nMehmet Doğan"} className="min-h-[220px] rounded-2xl border-slate-200 bg-white font-mono text-sm leading-relaxed text-slate-900" />
                                            </div>
                                            <div className="flex justify-end">
                                                <Button type="submit" onClick={handleBulkAdd} className={cn("h-12 touch-manipulation rounded-xl bg-gradient-to-r from-emerald-500 to-teal-600 px-7 text-base font-black text-white shadow-lg shadow-emerald-500/25 transition-all hover:brightness-110 active:scale-[0.99]", FOCUS)} disabled={isSaving || !selectedBulkClassData || !bulkBranch || !bulkStudentNames.trim() || (!bulkSchoolId && !currentUser?.schoolName) || (bulkSchoolId === 'new' && !newBulkSchoolName)}>
                                                    {isSaving ? <Loader2 className="mr-2 h-5 w-5 animate-spin" /> : <Users className="mr-2 h-5 w-5" />} Listeyi İçe Aktar
                                                </Button>
                                            </div>

                                            {createdAccounts.length > 0 && (
                                                <div className="mt-4 rounded-2xl border border-emerald-200 bg-gradient-to-br from-emerald-50 to-teal-50/60 p-4">
                                                    <div className="flex items-center justify-between gap-2">
                                                        <p className="text-sm font-black text-emerald-900">Oluşturulan Hesap Giriş Bilgileri (Kaydedin)</p>
                                                        <Button variant="ghost" size="sm" onClick={() => setCreatedAccounts([])} className="h-8 rounded-lg px-2 text-xs font-bold text-slate-600 hover:bg-white">Kapat</Button>
                                                    </div>
                                                    <div className="mt-2 max-h-60 overflow-auto rounded-xl border border-emerald-200 bg-white">
                                                        <Table>
                                                            <TableHeader className="bg-emerald-50/70">
                                                                <TableRow className="border-emerald-100 hover:bg-transparent">
                                                                    <TableHead className="text-[11px] font-black uppercase tracking-wider text-emerald-800">Ad Soyad</TableHead>
                                                                    <TableHead className="text-[11px] font-black uppercase tracking-wider text-emerald-800">Kullanıcı Adı</TableHead>
                                                                    <TableHead className="text-[11px] font-black uppercase tracking-wider text-emerald-800">Geçici Şifre</TableHead>
                                                                </TableRow>
                                                            </TableHeader>
                                                            <TableBody>
                                                                {createdAccounts.map((acc) => (
                                                                    <TableRow key={acc.username} className="border-emerald-50">
                                                                        <TableCell className="font-semibold text-slate-800">{acc.displayName}</TableCell>
                                                                        <TableCell className="font-mono text-xs text-slate-600">{acc.username}</TableCell>
                                                                        <TableCell className="font-mono text-xs font-black text-emerald-700">{acc.tempPassword}</TableCell>
                                                                    </TableRow>
                                                                ))}
                                                            </TableBody>
                                                        </Table>
                                                    </div>
                                                </div>
                                            )}
                                        </TabsContent>
                                    </div>
                                </Tabs>
                            </div>
                        </div>
                    </TabsContent>
                </Tabs>
            </div>

            {/* Düzenleme Dialogu */}
            {dialogState.isOpen && (
                <UserEditorDialog
                    isOpen={dialogState.isOpen}
                    onOpenChange={(isOpen) => setDialogState({ isOpen, user: null })}
                    user={dialogState.user}
                    onSave={handleSaveUser}
                    isSaving={isSaving}
                    classes={classes}
                    schools={schools}
                />
            )}

            {/* Puan Verme Dialogu */}
            {scoreDialogState.isOpen && (
                <ScoreDialog
                    isOpen={scoreDialogState.isOpen}
                    onOpenChange={(open) => setScoreDialogState(prev => ({ ...prev, isOpen: open }))}
                    student={scoreDialogState.student}
                    onSave={handleScoreSave}
                />
            )}

            {/* Toplu Puan Dialogu */}
            <Dialog open={bulkScoreDialogOpen} onOpenChange={setBulkScoreDialogOpen}>
                <DialogContent className="overflow-hidden rounded-3xl border-0 bg-white p-0 text-slate-900 shadow-2xl sm:max-w-[480px]">
                    <div className="relative overflow-hidden bg-gradient-to-br from-indigo-950 via-indigo-800 to-fuchsia-900 px-6 pb-6 pt-7 text-white">
                        <div aria-hidden className="pointer-events-none absolute -right-10 -top-12 h-40 w-40 rounded-full bg-fuchsia-500/35 blur-3xl" />
                        <div aria-hidden className="pointer-events-none absolute -bottom-16 -left-10 h-36 w-36 rounded-full bg-cyan-400/25 blur-3xl" />
                        <div aria-hidden className="pointer-events-none absolute inset-x-0 top-0 h-px bg-gradient-to-r from-transparent via-amber-200/70 to-transparent" />
                        <DialogHeader className="relative text-left">
                            <DialogTitle className="flex items-center gap-2 text-xl font-black text-white">
                                <span className="flex h-10 w-10 items-center justify-center rounded-2xl bg-gradient-to-br from-amber-300 to-orange-500 text-amber-950 shadow-lg shadow-amber-500/30">
                                    <Star className="h-5 w-5 fill-amber-950/20" />
                                </span>
                                Toplu Puan İşlemi
                            </DialogTitle>
                            <DialogDescription className="text-sm font-medium text-indigo-100/90">
                                Seçili <span className="font-bold text-white">{selectedStudentIds.length}</span> öğrenciye aynı anda puan verin veya düşürün.
                            </DialogDescription>
                        </DialogHeader>
                    </div>
                    <div className="grid gap-5 px-6 py-5">
                        <div className="space-y-2">
                            <Label className="text-sm font-bold text-slate-700">Puan</Label>
                            <Input type="number" value={bulkScoreAmount} onChange={(e) => setBulkScoreAmount(e.target.value)} className="h-12 rounded-xl border-slate-200 bg-white text-base font-semibold text-slate-900" />
                        </div>
                        <div className="space-y-2">
                            <Label className="text-sm font-bold text-slate-700">Açıklama</Label>
                            <Textarea value={bulkScoreReason} onChange={(e) => setBulkScoreReason(e.target.value)} className="min-h-[88px] rounded-xl border-slate-200 bg-white text-slate-900" />
                        </div>
                    </div>
                    <DialogFooter className="border-t border-slate-100 bg-slate-50/70 px-6 py-4">
                        <Button variant="outline" onClick={() => setBulkScoreDialogOpen(false)} className="h-12 rounded-xl border-slate-200 font-bold">İptal</Button>
                        <Button onClick={handleBulkScoreSubmit} disabled={isBulkScoring || !bulkScoreAmount || !bulkScoreReason.trim()} className={cn("h-12 rounded-xl bg-gradient-to-r from-emerald-500 to-teal-600 px-7 font-black text-white shadow-lg shadow-emerald-500/25", FOCUS)}>
                            {isBulkScoring && <Loader2 className="mr-2 h-4 w-4 animate-spin" />}
                            Uygula
                        </Button>
                    </DialogFooter>
                </DialogContent>
            </Dialog>
        </TeacherShell>
    );
}
