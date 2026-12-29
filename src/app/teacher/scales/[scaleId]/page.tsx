'use client';

import { useState, useEffect, useCallback, useMemo, useRef, type ReactNode } from 'react';
import { useParams, useRouter, useSearchParams } from 'next/navigation';
import { getUnitScaleDetails, saveScaleEntries, getScaleDetails, updateScaleColumns } from './actions';
import { createExam } from '@/app/teacher/exams/actions';
import { getQuestionsFromBank } from '@/lib/quiz-actions';
import type { Course, Unit, UserProfile, ScaleEntry, EvaluationScale, EvaluationScaleColumn } from "@/lib/types";
import { Loader2, ArrowLeft, Plus, Minus, Save, TrendingUp, Check, X, ChevronsUpDown, ClipboardList, Settings, PlusCircle, Trash2, Calendar as CalendarIcon, Send, Clock, Hash, CalendarPlus, CalendarDays, History, Layers, ChevronUp, ChevronDown, Palette, Maximize2, Minimize2, Printer, ListPlus, Sparkles, BookOpen, Shuffle, ChevronLeft, ChevronRight, LayoutGrid, RotateCcw, Volume2, VolumeX, Search, Award, CheckCircle2, XCircle, Users, GraduationCap, ListChecks, Scale as ScaleIcon } from 'lucide-react';
import { Card, CardContent, CardHeader, CardTitle, CardDescription } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Textarea } from '@/components/ui/textarea';
import { UserAvatar } from '@/components/user-avatar';
import Link from 'next/link';
import { useToast } from '@/hooks/use-toast';
import { Badge } from '@/components/ui/badge';
import { cn } from '@/lib/utils';
import {
    Dialog,
    DialogContent,
    DialogHeader,
    DialogTitle,
    DialogFooter,
    DialogClose,
    DialogDescription,
} from '@/components/ui/dialog';
import { Label } from '@/components/ui/label';
import { ScrollArea } from '@/components/ui/scroll-area';
import { Checkbox } from '@/components/ui/checkbox';
import { Popover, PopoverContent, PopoverTrigger } from '@/components/ui/popover';
import { Calendar } from '@/components/ui/calendar';
import { format, startOfDay } from 'date-fns';
import { tr } from 'date-fns/locale';
import { useAuth } from '@/context/auth-context';
import { TeacherShell } from '@/components/teacher-shell';
import { LiveReadingTestDialog, isArabicText } from './components/live-reading-test-dialog';
import { SCALE_TYPE_META, parseScaleNameParts } from '../scale-utils';

const StatusButton = ({ status, onClick }: { status: '+' | '-' | 'o' | null, onClick: () => void }) => {
    const statusMap = {
        '+': { icon: Check, color: 'border-transparent bg-gradient-to-br from-emerald-500 to-teal-600 text-white shadow-md shadow-emerald-500/25', text: '✓' },
        '-': { icon: X, color: 'border-transparent bg-gradient-to-br from-rose-500 to-red-600 text-white shadow-md shadow-rose-500/25', text: '✗' },
        'o': { icon: ClipboardList, color: 'border-transparent bg-gradient-to-br from-amber-400 to-orange-500 text-white shadow-md shadow-amber-500/25', text: 'O' },
    };

    if (!status) {
        return (
            <>
                <Button
                    type="button"
                    size="icon"
                    variant="outline"
                    title="Durumu değiştir (Boş → Artı → Eksi → Yarım → Boş)"
                    aria-label="Durumu değiştir"
                    className="h-11 w-11 touch-manipulation rounded-xl border-slate-200 bg-white text-slate-400 transition-all hover:border-emerald-300 hover:bg-emerald-50 hover:text-emerald-600 active:scale-95 print-hide focus-visible:outline-none focus-visible:ring-4 focus-visible:ring-amber-400"
                    onClick={onClick}
                >
                    <ChevronsUpDown className="h-5 w-5" />
                </Button>
                <span className="print-show">-</span>
            </>
        );
    }
    
    const Icon = statusMap[status].icon;
    
    return (
        <>
            <Button
                type="button"
                size="icon"
                variant="default"
                title="Durumu değiştir (Boş → Artı → Eksi → Yarım → Boş)"
                aria-label={`Durumu değiştir: ${status === '+' ? 'Başarılı' : status === '-' ? 'Başarısız' : 'Yarım'}`}
                className={cn("h-11 w-11 touch-manipulation rounded-xl border transition-all active:scale-95 print-hide focus-visible:outline-none focus-visible:ring-4 focus-visible:ring-amber-400", statusMap[status].color)}
                onClick={onClick}
            >
                <Icon className="h-5 w-5" />
            </Button>
            <span className="print-show font-bold">{statusMap[status].text}</span>
        </>
    )
}

function DetailStat({
    icon,
    label,
    value,
    hint,
    iconClass,
    valueClass,
}: {
    icon: ReactNode;
    label: string;
    value: ReactNode;
    hint: string;
    iconClass: string;
    valueClass?: string;
}) {
    return (
        <div className="flex min-w-0 flex-col gap-2.5 rounded-2xl border border-white/80 bg-white/80 p-3.5 shadow-sm backdrop-blur-sm">
            <div className="flex items-start justify-between gap-2">
                <p className="text-[10px] font-black uppercase tracking-[0.12em] text-slate-500">{label}</p>
                <span className={cn('flex h-8 w-8 shrink-0 items-center justify-center rounded-xl border', iconClass)}>
                    {icon}
                </span>
            </div>
            <div>
                <p className={cn('text-2xl font-black leading-none tracking-tight text-slate-900', valueClass)}>{value}</p>
                <p className="mt-1.5 truncate text-[11px] font-semibold text-slate-500">{hint}</p>
            </div>
        </div>
    );
}

function ColumnEditorDialog({
    isOpen,
    onOpenChange,
    columns,
    onSave,
    isSaving,
    scaleType
}: {
    isOpen: boolean;
    onOpenChange: (isOpen: boolean) => void;
    columns: EvaluationScaleColumn[];
    onSave: (newColumns: EvaluationScaleColumn[]) => void;
    isSaving: boolean;
    scaleType: 'checklist' | 'points' | 'tally';
}) {
    const [localColumns, setLocalColumns] = useState(columns);
    const [isBulkOpen, setIsBulkOpen] = useState(false);
    const [bulkText, setBulkText] = useState('');
    const [replaceExisting, setReplaceExisting] = useState(false);

    useEffect(() => {
        setLocalColumns(columns);
        setIsBulkOpen(false);
        setBulkText('');
    }, [columns, isOpen]);
    
    const handleColumnNameChange = (id: string, newName: string) => {
        setLocalColumns(prev => prev.map(col => col.id === id ? { ...col, name: newName } : col));
    };
    const handleAddColumn = () => {
        setLocalColumns(prev => [...prev, { id: `col_${Date.now()}`, name: "Yeni Başlık", type: scaleType === 'points' ? 'number' : 'status' }]);
    };
    const handleRemoveColumn = (id: string) => {
        setLocalColumns(prev => prev.filter(col => col.id !== id));
    };

    const handleMoveColumn = (index: number, direction: 'up' | 'down') => {
        const targetIndex = direction === 'up' ? index - 1 : index + 1;
        if (targetIndex < 0 || targetIndex >= localColumns.length) return;

        setLocalColumns(prev => {
            const newCols = [...prev];
            const [moved] = newCols.splice(index, 1);
            newCols.splice(targetIndex, 0, moved);
            return newCols;
        });
    };

    const detectedCriteria = useMemo(() => {
        return bulkText
            .split('\n')
            .map(l => l.trim().replace(/^[\d\-\*\•\.\)]+\s*/, ''))
            .filter(l => l.length > 0);
    }, [bulkText]);

    const handleApplyBulk = () => {
        if (detectedCriteria.length === 0) return;
        const colType = scaleType === 'points' ? 'number' : 'status';
        const baseTimestamp = Date.now();
        const newCols = detectedCriteria.map((name, idx) => ({
            id: `col_${baseTimestamp}_${idx}`,
            name,
            type: colType as 'number' | 'status'
        }));

        setLocalColumns(prev => replaceExisting ? newCols : [...prev, ...newCols]);
        setBulkText('');
        setIsBulkOpen(false);
    };

    return (
        <Dialog open={isOpen} onOpenChange={onOpenChange}>
            <DialogContent className="max-w-xl overflow-hidden rounded-3xl border-slate-200 bg-white p-5 text-slate-900 shadow-2xl">
                <span aria-hidden className="absolute inset-x-0 top-0 h-1.5 bg-gradient-to-r from-indigo-500 via-violet-500 to-fuchsia-500" />
                <DialogHeader>
                    <div className="flex items-center justify-between gap-2 pr-6">
                        <div className="flex items-center gap-2.5">
                            <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-2xl bg-gradient-to-br from-indigo-500 to-violet-600 text-white shadow-md">
                                <Settings className="h-5 w-5" />
                            </span>
                            <div>
                                <DialogTitle className="text-lg font-black text-slate-900">Sütunları (Kriterleri) Düzenle</DialogTitle>
                                <p className="text-[11px] font-semibold text-slate-500">Kriter adlarını değiştirin, sırasını veya sayısını düzenleyin.</p>
                            </div>
                        </div>
                        <Badge variant="outline" className="shrink-0 rounded-lg border-indigo-200 bg-indigo-50 text-xs font-black text-indigo-700">
                            {localColumns.length} Kriter
                        </Badge>
                    </div>
                </DialogHeader>

                <div className="max-h-[65vh] space-y-4 overflow-y-auto py-2 pr-1">
                    <div className="flex flex-wrap items-center justify-between gap-2">
                        <div className="flex items-center gap-2">
                            <Button 
                                size="sm" 
                                variant="outline" 
                                onClick={() => setIsBulkOpen(prev => !prev)} 
                                className={cn(
                                    "h-9 rounded-xl text-xs font-bold transition-all cursor-pointer",
                                    isBulkOpen 
                                        ? "bg-emerald-600 text-white border-emerald-500" 
                                        : "border-emerald-200 text-emerald-700 bg-emerald-50/70 hover:bg-emerald-100"
                                )}
                            >
                                <ListPlus className="w-3.5 h-3.5 mr-1.5" /> 
                                {isBulkOpen ? "Paneli Kapat" : "Toplu Kriter Ekle"}
                            </Button>
                            <Button variant="outline" size="sm" onClick={handleAddColumn} className="h-9 rounded-xl border-indigo-200 bg-indigo-50/70 text-xs font-bold text-indigo-700 hover:bg-indigo-100 cursor-pointer">
                                <PlusCircle className="mr-1.5 h-3.5 w-3.5"/> Tek Sütun
                            </Button>
                        </div>

                        {localColumns.length > 0 && (
                            <Button 
                                size="sm" 
                                variant="ghost" 
                                onClick={() => setLocalColumns([])} 
                                className="h-9 rounded-xl text-xs font-bold text-slate-500 hover:bg-rose-50 hover:text-rose-600 cursor-pointer"
                            >
                                <Trash2 className="w-3.5 h-3.5 mr-1" /> Tümünü Temizle
                            </Button>
                        )}
                    </div>

                    {isBulkOpen && (
                        <div className="p-4 rounded-2xl bg-emerald-50/70 border border-emerald-200 space-y-3 animate-in fade-in slide-in-from-top-2 duration-200">
                            <div className="flex items-center justify-between">
                                <div className="flex items-center gap-2">
                                    <span className="p-1 rounded-lg bg-emerald-100 text-emerald-700">
                                        <ListPlus className="w-4 h-4" />
                                    </span>
                                    <span className="text-xs font-bold text-emerald-800">Toplu Kriter Girişi</span>
                                </div>
                                <span className="text-xs font-bold text-slate-500">
                                    {detectedCriteria.length > 0 ? (
                                        <span className="text-emerald-700 font-black">{detectedCriteria.length} kriter algılandı</span>
                                    ) : (
                                        "Kriter yazın veya yapıştırın"
                                    )}
                                </span>
                            </div>

                            <Textarea
                                value={bulkText}
                                onChange={(e) => setBulkText(e.target.value)}
                                placeholder={"Her satıra bir kriter gelecek şekilde yapıştırın:\nÖrn:\nDerse zamanında ve hazırlıklı gelme\nDers araç gereçlerini getirme\nÖdev ve görevleri eksiksiz yapma"}
                                rows={5}
                                className="bg-white border-slate-200 text-slate-900 text-xs placeholder:text-slate-400 focus-visible:ring-emerald-500/40 font-mono leading-relaxed"
                            />

                            <div className="flex flex-wrap items-center justify-between gap-3 pt-1">
                                <label className="flex items-center gap-2 text-xs text-slate-700 cursor-pointer select-none">
                                    <input 
                                        type="checkbox"
                                        checked={replaceExisting}
                                        onChange={(e) => setReplaceExisting(e.target.checked)}
                                        className="rounded border-slate-300 text-emerald-600 focus:ring-emerald-500/20 h-4 w-4"
                                    />
                                    <span>Mevcut sütunları temizle (üzerine yaz)</span>
                                </label>

                                <div className="flex items-center gap-2">
                                    <Button 
                                        size="sm" 
                                        variant="ghost" 
                                        onClick={() => { setBulkText(''); setIsBulkOpen(false); }}
                                        className="h-8 text-xs text-slate-600 hover:text-slate-900"
                                    >
                                        Vazgeç
                                    </Button>
                                    <Button 
                                        size="sm" 
                                        onClick={handleApplyBulk}
                                        disabled={detectedCriteria.length === 0}
                                        className="h-8 px-4 text-xs font-bold bg-emerald-600 hover:bg-emerald-500 text-white shadow-sm disabled:opacity-40"
                                    >
                                        <Check className="w-3.5 h-3.5 mr-1" />
                                        Kriterleri Ekle ({detectedCriteria.length})
                                    </Button>
                                </div>
                            </div>
                        </div>
                    )}

                    <div className="space-y-2">
                        {localColumns.map((col, idx) => (
                            <div key={col.id} className="group flex items-center gap-2 rounded-xl border border-slate-200 bg-slate-50 p-2.5 transition-all hover:border-indigo-300 hover:bg-white">
                                <div className="flex shrink-0 flex-col -space-y-1">
                                    <button
                                        type="button"
                                        onClick={() => handleMoveColumn(idx, 'up')}
                                        disabled={idx === 0}
                                        className="flex h-5 w-6 touch-manipulation items-center justify-center rounded text-slate-500 transition-colors hover:bg-slate-200 hover:text-slate-900 disabled:cursor-not-allowed disabled:opacity-20 cursor-pointer"
                                        title="Yukarı Taşı"
                                        aria-label="Yukarı taşı"
                                    >
                                        <ChevronUp className="w-3.5 h-3.5" />
                                    </button>
                                    <button
                                        type="button"
                                        onClick={() => handleMoveColumn(idx, 'down')}
                                        disabled={idx === localColumns.length - 1}
                                        className="flex h-5 w-6 touch-manipulation items-center justify-center rounded text-slate-500 transition-colors hover:bg-slate-200 hover:text-slate-900 disabled:cursor-not-allowed disabled:opacity-20 cursor-pointer"
                                        title="Aşağı Taşı"
                                        aria-label="Aşağı taşı"
                                    >
                                        <ChevronDown className="w-3.5 h-3.5" />
                                    </button>
                                </div>
                                <div className="flex h-7 w-7 shrink-0 items-center justify-center rounded-lg border border-indigo-100 bg-white text-[11px] font-black text-indigo-700">
                                    {idx + 1}
                                </div>
                                <Input 
                                    value={col.name} 
                                    onChange={(e) => handleColumnNameChange(col.id, e.target.value)} 
                                    className="h-10 min-w-0 flex-1 rounded-lg border-slate-200 bg-white text-sm font-semibold text-slate-900 focus-visible:ring-2 focus-visible:ring-indigo-200"
                                />
                                <Button size="icon" variant="ghost" onClick={() => handleRemoveColumn(col.id)} aria-label="Sütunu sil" className="h-9 w-9 shrink-0 rounded-lg text-slate-400 hover:bg-rose-50 hover:text-rose-600 cursor-pointer">
                                    <Trash2 className="h-4 w-4 text-rose-500"/>
                                </Button>
                            </div>
                        ))}
                    </div>
                </div>

                <DialogFooter className="border-t border-slate-200 pt-4">
                    <DialogClose asChild><Button variant="outline" className="h-10 rounded-xl text-slate-700 cursor-pointer">İptal</Button></DialogClose>
                    <Button onClick={() => onSave(localColumns)} disabled={isSaving} className="h-10 rounded-xl bg-gradient-to-r from-emerald-500 to-teal-600 text-white shadow-md hover:brightness-105 cursor-pointer">
                        {isSaving ? <Loader2 className="h-4 w-4 animate-spin mr-2"/> : null}
                        Kaydet
                    </Button>
                </DialogFooter>
            </DialogContent>
        </Dialog>
    );
}


export default function ScaleDetailPage() {
    const params = useParams();
    const scaleOrUnitId = params.scaleId as string;
    const router = useRouter();
    const { user } = useAuth();
    const searchParams = useSearchParams();
    const courseId = searchParams.get('courseId');
    const type = searchParams.get('type'); 
    const branch = searchParams.get('branch'); 
    
    const [scale, setScale] = useState<EvaluationScale | null>(null);
    const [course, setCourse] = useState<Course | null>(null);
    const [unit, setUnit] = useState<Unit | null>(null);
    const [students, setStudents] = useState<UserProfile[]>([]);
    const [entries, setEntries] = useState<{ [studentId: string]: ScaleEntry }>({});
    const [isLoading, setIsLoading] = useState(true);
    const [isSaving, setIsSaving] = useState(false);
    const [isColumnEditorOpen, setIsColumnEditorOpen] = useState(false);
    const [isLiveTestOpen, setIsLiveTestOpen] = useState(false);
    const [headerZoom, setHeaderZoom] = useState<'normal' | 'large' | 'huge'>('normal');
    const { toast } = useToast();

    const [activeSessionId, setActiveSessionId] = useState<string>("1");
    const [isDirty, setIsDirty] = useState(false);
    const [studentSearch, setStudentSearch] = useState('');

    const [isAssignDialogOpen, setIsAssignDialogOpen] = useState(false);
    const [assignmentTitle, setAssignmentTitle] = useState('');
    const [assignmentDueDate, setAssignmentDueDate] = useState<Date | undefined>();
    const [selectedStudentUids, setSelectedStudentUids] = useState<Set<string>>(new Set());

    useEffect(() => {
        const handleBeforeUnload = (e: BeforeUnloadEvent) => {
            if (!isDirty) return;
            e.preventDefault();
            e.returnValue = '';
        };
        window.addEventListener('beforeunload', handleBeforeUnload);
        return () => window.removeEventListener('beforeunload', handleBeforeUnload);
    }, [isDirty]);

    const filteredStudents = useMemo(() => {
        if (!studentSearch.trim()) return students;
        const q = studentSearch.toLowerCase();
        return students.filter(s =>
            (s.displayName || '').toLowerCase().includes(q) ||
            (s.class || '').toLowerCase().includes(q)
        );
    }, [students, studentSearch]);

    const availableSessions = useMemo(() => {
        const sessions = new Set<string>();
        sessions.add("1");
        
        Object.values(entries).forEach(entry => {
            if (entry.history) {
                Object.keys(entry.history).forEach(key => sessions.add(key));
            }
        });

        return Array.from(sessions).sort((a, b) => parseInt(a) - parseInt(b));
    }, [entries]);

    const handleAddSession = () => {
        const nextId = (Math.max(...availableSessions.map(s => parseInt(s))) + 1).toString();
        setActiveSessionId(nextId);
        toast({ title: `${nextId}. Değerlendirme Başlatıldı`, description: "Puanları girmeye başlayabilirsiniz." });
    }

    const fetchData = useCallback(async () => {
        if (!scaleOrUnitId || !user) return;
        setIsLoading(true);

        const result = type === 'unit' && courseId 
            ? await getUnitScaleDetails(courseId, scaleOrUnitId, branch, user.schoolName || null) 
            : await getScaleDetails(scaleOrUnitId);

        if (result.success && result.data) {
            setCourse(result.data.course || null);
            setStudents((result.data.students || []).sort((a, b) => 
                (a.displayName || '').localeCompare(b.displayName || '', 'tr', { sensitivity: 'base' })
            ));
            setEntries(result.data.entries || {});
            setIsDirty(false);
            
            if (type === 'unit' && 'unit' in result.data) {
                const unitData = result.data.unit;
                 setUnit(unitData || null);
                 setScale({
                    id: unitData.id,
                    name: unitData.title,
                    type: 'checklist',
                    columns: (unitData.topics || []).map(t => ({ id: t.id, name: t.title, type: 'status' })),
                    classId: result.data.course.classId || '',
                    courseId: result.data.course.id,
                    teacherId: '', 
                    createdAt: unitData.createdAt,
                });
            } else if ('scale' in result.data) {
                setScale(result.data.scale || null);
            }

        } else {
            toast({ title: "Hata", description: result.error, variant: "destructive"});
        }
        setIsLoading(false);
    }, [scaleOrUnitId, courseId, type, branch, toast, user]);

    useEffect(() => {
        if (!type || (type === 'unit' && (!courseId || !branch))) {
            toast({ title: "Hata", description: "Eksik parametre. Lütfen ölçekler sayfasına geri dönün.", variant: "destructive" });
            router.push('/teacher/scales');
            return;
        }
        fetchData();
    }, [fetchData, type, courseId, branch, router, toast]);

    const getStudentDataAtSession = (studentId: string) => {
        const entry = entries[studentId];
        if (!entry) return null;
        
        if (entry.history && entry.history[activeSessionId]) {
            return entry.history[activeSessionId];
        }

        if (activeSessionId === "1") {
            return {
                plus: entry.plus,
                minus: entry.minus,
                statuses: entry.statuses,
                values: entry.values
            };
        }

        return null;
    };

    const handleTallyChange = (studentId: string, field: 'plus' | 'minus', value: number) => {
        setIsDirty(true);
        setEntries(prev => {
            const studentEntry = prev[studentId] || { history: {}, note: '' };
            const history = studentEntry.history || {};
            const sessionData = history[activeSessionId] || { plus: 0, minus: 0 };
            
            return {
                ...prev,
                [studentId]: {
                    ...studentEntry,
                    history: {
                        ...history,
                        [activeSessionId]: {
                            ...sessionData,
                            [field]: Math.max(0, value)
                        }
                    }
                }
            };
        });
    };

    const handleChecklistChange = (studentId: string, columnId: string) => {
        setIsDirty(true);
        const statuses: (('+' | '-' | 'o') | null)[] = ['+', '-', 'o', null];
        setEntries(prev => {
            const studentEntry = prev[studentId] || { history: {}, note: '' };
            const history = studentEntry.history || {};
            const sessionData = history[activeSessionId] || { statuses: {} };
            const currentStatuses = sessionData.statuses || {};
            
            const currentStatus = currentStatuses[columnId] || null;
            const currentIndex = statuses.indexOf(currentStatus);
            const nextStatus = statuses[(currentIndex + 1) % statuses.length];
            
            return {
                ...prev,
                [studentId]: {
                    ...studentEntry,
                    history: {
                        ...history,
                        [activeSessionId]: {
                            ...sessionData,
                            statuses: { ...currentStatuses, [columnId]: nextStatus }
                        }
                    }
                }
            };
        });
    };

    const handleDirectStatusChange = (studentId: string, columnId: string, status: ('+' | '-' | 'o') | null) => {
        setIsDirty(true);
        setEntries(prev => {
            const studentEntry = prev[studentId] || { history: {}, note: '' };
            const history = studentEntry.history || {};
            const sessionData = history[activeSessionId] || { statuses: {} };
            const currentStatuses = sessionData.statuses || {};
            
            return {
                ...prev,
                [studentId]: {
                    ...studentEntry,
                    history: {
                        ...history,
                        [activeSessionId]: {
                            ...sessionData,
                            statuses: { ...currentStatuses, [columnId]: status }
                        }
                    }
                }
            };
        });
    };

    const handleBatchStatusChange = (studentId: string, statusMap: { [columnId: string]: ('+' | '-' | 'o') | null }) => {
        setIsDirty(true);
        setEntries(prev => {
            const studentEntry = prev[studentId] || { history: {}, note: '' };
            const history = studentEntry.history || {};
            const sessionData = history[activeSessionId] || { statuses: {} };
            const currentStatuses = sessionData.statuses || {};
            
            return {
                ...prev,
                [studentId]: {
                    ...studentEntry,
                    history: {
                        ...history,
                        [activeSessionId]: {
                            ...sessionData,
                            statuses: { ...currentStatuses, ...statusMap }
                        }
                    }
                }
            };
        });
    };

    const handlePointsChange = (studentId: string, columnId: string, value: number) => {
        setIsDirty(true);
        setEntries(prev => {
            const studentEntry = prev[studentId] || { history: {}, note: '' };
            const history = studentEntry.history || {};
            const sessionData = history[activeSessionId] || { values: {} };
            const currentValues = sessionData.values || {};

            return {
                ...prev,
                [studentId]: {
                    ...studentEntry,
                    history: {
                        ...history,
                        [activeSessionId]: {
                            ...sessionData,
                            values: { ...currentValues, [columnId]: value }
                        }
                    }
                }
            };
        });
    };

    const handleNoteChange = (studentId: string, value: string) => {
        setIsDirty(true);
        setEntries(prev => {
            const studentEntry = prev[studentId] || {};
            return {...prev, [studentId]: {...studentEntry, note: value}};
        });
    }

    const handleSave = async () => {
        if (!scale) return;
        setIsSaving(true);
        const result = await saveScaleEntries(scale.id, entries);
        if (result.success) {
            setIsDirty(false);
            toast({ title: "Kaydedildi", description: "Değerlendirmeler başarıyla güncellendi." });
        } else {
            toast({ title: "Hata", description: result.error, variant: "destructive"});
        }
        setIsSaving(false);
    };

    const handleSaveColumns = async (newColumns: EvaluationScaleColumn[]) => {
        if (!scale) return;
        setIsSaving(true);
        const result = await updateScaleColumns(scale.id, newColumns);
        if (result.success) {
            toast({ title: "Sütunlar Güncellendi" });
            setScale(prev => prev ? { ...prev, columns: newColumns } : null);
            setIsColumnEditorOpen(false);
        } else {
            toast({ title: "Hata", description: result.error, variant: "destructive" });
        }
        setIsSaving(false);
    }

    const handleShiftColumn = async (colIndex: number, direction: 'left' | 'right') => {
        if (!scale || !scale.columns) return;
        const targetIndex = direction === 'left' ? colIndex - 1 : colIndex + 1;
        if (targetIndex < 0 || targetIndex >= scale.columns.length) return;

        const newColumns = [...scale.columns];
        const [moved] = newColumns.splice(colIndex, 1);
        newColumns.splice(targetIndex, 0, moved);

        setScale(prev => prev ? { ...prev, columns: newColumns } : null);

        const result = await updateScaleColumns(scale.id, newColumns);
        if (result.success) {
            toast({ 
                title: "Sütun Sırası Değiştirildi", 
                description: `"${moved.name}" sütunu ${direction === 'left' ? 'sola' : 'sağa'} taşındı.` 
            });
        } else {
            toast({ title: "Hata", description: result.error, variant: "destructive" });
            setScale(prev => prev ? { ...prev, columns: scale.columns } : null);
        }
    };

    const calculateStudentAverage = useCallback((studentId: string): number | null => {
        const entry = entries[studentId];
        if (!entry) return null;

        const sessionsList = entry.history && Object.keys(entry.history).length > 0
            ? Object.values(entry.history)
            : (entry.statuses || entry.values || entry.plus !== undefined || entry.minus !== undefined)
                ? [{ plus: entry.plus, minus: entry.minus, statuses: entry.statuses, values: entry.values }]
                : [];

        if (sessionsList.length === 0) return null;

        let totalSumsAcrossSessions = 0;
        let validSessionCount = 0;

        sessionsList.forEach(data => {
            if (scale?.type === 'points' && data.values) {
                const vals = Object.values(data.values).filter(v => v !== undefined && v !== null);
                if (vals.length > 0) {
                    const sessionSum = vals.reduce((a, b) => a + (b || 0), 0);
                    totalSumsAcrossSessions += sessionSum;
                    validSessionCount++;
                }
            } else if (scale?.type === 'checklist' && data.statuses) {
                const sessionStatuses = Object.values(data.statuses);
                let sessionSuccessSum = 0;
                let sessionGradedCount = 0;
                sessionStatuses.forEach(s => {
                    if (s === '+') sessionSuccessSum += 100;
                    else if (s === 'o') sessionSuccessSum += 50;
                    if (s !== null && s !== undefined) sessionGradedCount++;
                });
                if (sessionGradedCount > 0) {
                    totalSumsAcrossSessions += (sessionSuccessSum / sessionGradedCount);
                    validSessionCount++;
                }
            } else if (scale?.type === 'tally') {
                const p = data.plus || 0;
                const m = data.minus || 0;
                if (p + m > 0) {
                    totalSumsAcrossSessions += Math.round((p / (p + m)) * 100);
                    validSessionCount++;
                }
            }
        });

        if (validSessionCount === 0) return null;
        return Math.round(totalSumsAcrossSessions / validSessionCount);
    }, [entries, scale?.type]);

    const classOverallAverage = useMemo(() => {
        const studentAverages = students
            .map(s => calculateStudentAverage(s.uid))
            .filter((avg): avg is number => avg !== null);
        
        if (studentAverages.length === 0) return null;
        return Math.round(studentAverages.reduce((a, b) => a + b, 0) / studentAverages.length);
    }, [students, calculateStudentAverage]);

    const handleCreateAssignment = async () => {
        if (!user || !unit || !course || !branch || selectedStudentUids.size === 0) {
            toast({ title: "Eksik Bilgi", description: "Lütfen en az bir öğrenci seçin.", variant: "destructive" });
            return;
        }
        setIsSaving(true);
        try {
            const qRes = await getQuestionsFromBank({
                courseId: course.id,
                unitId: unit.id,
                questionCount: 20,
            } as any);
            const questionIds = ('questions' in qRes && Array.isArray(qRes.questions))
                ? qRes.questions.map((q: any) => q.id).filter(Boolean)
                : [];

            if (questionIds.length === 0) {
                toast({
                    title: "Soru Bulunamadı",
                    description: `"${unit.title}" ünitesi için soru bankasında soru yok. Önce soru ekleyin veya Deneme Oluştur sayfasını kullanın.`,
                    variant: "destructive",
                });
                setIsSaving(false);
                return;
            }

            const assignmentData = {
                title: assignmentTitle || `${unit.title} Tekrar Ödevi`,
                teacherId: user.uid,
                assignmentType: 'deneme' as const,
                classId: course.classId || '',
                className: course.className || '',
                courseId: course.id,
                courseName: course.title,
                topicIds: (unit.topics || []).map(t => t.id),
                topicNames: (unit.topics || []).map(t => t.title),
                questionIds,
                assignedTo: Array.from(selectedStudentUids),
                dueDate: assignmentDueDate || null,
            };

            const result = await createExam(assignmentData as any);
            if (result.success) {
                toast({ title: "Başarılı", description: `${questionIds.length} soruluk ödev başarıyla oluşturuldu.` });
                setIsAssignDialogOpen(false);
            } else {
                toast({ title: "Hata", description: result.error, variant: "destructive" });
            }
        } finally {
            setIsSaving(false);
        }
    };

    const printPage = () => {
        window.print();
    };

    if (isLoading) {
        return (
            <TeacherShell title="Ölçek Değerlendirme" subtitle="Yükleniyor..." backHref="/teacher/scales" backLabel="Ölçekler" maxWidthClass="max-w-[98%]">
                <div className="flex justify-center items-center h-[50vh]"><Loader2 className="h-12 w-12 animate-spin text-indigo-600" /></div>
            </TeacherShell>
        );
    }

    if (!scale) {
        return (
            <TeacherShell title="Ölçek Bulunamadı" backHref="/teacher/scales" backLabel="Ölçekler" maxWidthClass="max-w-[98%]">
                <div className="text-center p-12 text-slate-500">Ölçek bulunamadı.</div>
            </TeacherShell>
        );
    }
    
     const getScoreColorClass = (score: number | null) => {
        if (score === null) return "bg-slate-400 text-white";
        if (score >= 85) return "bg-emerald-500 text-white";
        if (score >= 70) return "bg-amber-400 text-slate-900";
        if (score >= 50) return "bg-orange-500 text-white";
        return "bg-rose-500 text-white";
    }

    const scaleTitleClean = scale.name.split(' (')[0]?.trim() || 'Ölçek Başlığı';
    const scaleSubtitle = branch
        ? `${course?.title || ''} - ${course?.className || ''} - ${branch}`.replace(/\s+-\s+-/g, ' - ')
        : (course?.title || 'Özel Ölçek');

    const criteriaCount = (scale.type === 'checklist' || scale.type === 'points') ? (scale.columns?.length || 0) : 2;
    const meta = SCALE_TYPE_META[scale.type] || SCALE_TYPE_META.checklist;
    const parsedName = parseScaleNameParts(scale.name);
    const gradedCount = students.filter(s => calculateStudentAverage(s.uid) !== null).length;
    const completionPct = students.length > 0 ? Math.round((gradedCount / students.length) * 100) : 0;
    const filteredSessionCount = filteredStudents.filter(s => {
        const d = getStudentDataAtSession(s.uid);
        if (!d) return false;
        if (scale.type === 'points') {
            return Object.values(d.values || {}).some(v => v !== undefined && v !== null && v !== 0);
        }
        if (scale.type === 'checklist') {
            return Object.values(d.statuses || {}).some(v => v !== null && v !== undefined);
        }
        return ((d.plus || 0) + (d.minus || 0)) > 0;
    }).length;
    const scoreUnit = scale.type !== 'points' ? '%' : '';
    const isVeryDensePrint = criteriaCount > 16;
    const isMediumDensePrint = criteriaCount > 8 && criteriaCount <= 16;
    const printFontPt = isVeryDensePrint ? '6.5pt' : isMediumDensePrint ? '8pt' : '9.5pt';
    const printArabicPt = isVeryDensePrint ? '9.5pt' : isMediumDensePrint ? '11pt' : '13pt';
    const printCellPad = isVeryDensePrint ? '2px 1.5px' : isMediumDensePrint ? '2.5px 2px' : '3px 4px';
    const printNameWidth = isVeryDensePrint ? '14%' : '18%';
    const printScoreWidth = isVeryDensePrint ? '4.5%' : '5.5%';
    const printNoteWidth = isVeryDensePrint ? '9%' : '12%';

    return (
        <TeacherShell
            title={scaleTitleClean}
            subtitle={scaleSubtitle}
            icon={<ScaleIcon className="h-5 w-5 text-white" />}
            backHref="/teacher/scales"
            backLabel="Ölçekler"
            maxWidthClass="max-w-[98%]"
            rightActions={
                <div className="flex flex-wrap items-center gap-2 print-hide">
                    {isDirty && (
                        <Badge variant="outline" className="rounded-xl border-amber-300 bg-amber-50 px-3 py-1.5 text-xs font-black text-amber-700">
                            <span className="mr-1.5 inline-block h-2 w-2 rounded-full bg-amber-500" />
                            Kaydedilmemiş değişiklik var
                        </Badge>
                    )}
                    {type === 'unit' && (
                        <Button
                            variant="outline"
                            size="sm"
                            onClick={() => setIsAssignDialogOpen(true)}
                            className="h-10 touch-manipulation rounded-xl bg-gradient-to-r from-indigo-600 via-violet-600 to-fuchsia-600 text-white font-bold shadow-md shadow-indigo-500/20 hover:brightness-105 cursor-pointer focus-visible:outline-none focus-visible:ring-4 focus-visible:ring-amber-400"
                        >
                            <Send className="mr-1.5 h-4 w-4" /> Ödev Ata
                        </Button>
                    )}
                    
                    {(scale.type === 'checklist' || scale.type === 'points' || scale.type === 'tally') && type !== 'unit' && (
                        <Button
                            variant="outline"
                            size="sm"
                            onClick={() => setIsColumnEditorOpen(true)}
                            className="h-10 touch-manipulation rounded-xl border-slate-200 bg-white font-semibold text-slate-700 hover:bg-slate-50 cursor-pointer focus-visible:outline-none focus-visible:ring-4 focus-visible:ring-amber-400"
                        >
                            <Settings className="mr-1.5 h-4 w-4 text-indigo-600" /> Sütunlar
                        </Button>
                    )}
                    
                    <Button
                        variant="outline"
                        onClick={printPage}
                        size="sm"
                        className="h-10 touch-manipulation rounded-xl border-indigo-200 bg-white font-semibold text-indigo-700 hover:bg-indigo-50 cursor-pointer focus-visible:outline-none focus-visible:ring-4 focus-visible:ring-amber-400"
                    >
                        <Printer className="mr-1.5 h-4 w-4" /> Yazdır
                    </Button>

                    {scale.type === 'checklist' && (
                        <Button 
                            onClick={() => setIsLiveTestOpen(true)} 
                            size="sm" 
                            className="h-10 touch-manipulation rounded-xl bg-gradient-to-r from-teal-500 to-emerald-600 font-bold text-white shadow-md shadow-teal-500/20 hover:brightness-105 cursor-pointer focus-visible:outline-none focus-visible:ring-4 focus-visible:ring-amber-400"
                        >
                            <Sparkles className="mr-1.5 h-4 w-4" /> Canlı Test Modu
                        </Button>
                    )}

                    <Button
                        onClick={handleSave}
                        disabled={isSaving}
                        size="sm"
                        className="h-10 touch-manipulation rounded-xl bg-gradient-to-r from-emerald-500 to-teal-600 font-bold text-white shadow-md shadow-emerald-500/20 hover:brightness-105 cursor-pointer focus-visible:outline-none focus-visible:ring-4 focus-visible:ring-amber-400"
                    >
                        {isSaving ? <Loader2 className="mr-1.5 h-4 w-4 animate-spin"/> : <Save className="mr-1.5 h-4 w-4" />}
                        Kaydet
                    </Button>
                </div>
            }
        >
            {/* SAF TABLO YAZDIRMA CSS'İ (A4 YATAY TAM SIĞDIRMA) */}
            <style media="print">{`
                @page { size: A4 landscape; margin: 6mm; }
                html, body { background: white !important; color: black !important; width: 100% !important; margin: 0 !important; padding: 0 !important; }
                header, nav, aside, .print-hide { display: none !important; }
                .print-show { display: block !important; color: black !important; text-align: left !important; }
                span.print-show { display: inline-block !important; text-align: center !important; }
                .min-h-screen, main, [class*="max-w-"] { padding: 0 !important; margin: 0 !important; max-width: 100% !important; width: 100% !important; min-height: auto !important; background: transparent !important; }
                .card-wrapper { border: none !important; box-shadow: none !important; border-radius: 0 !important; background: transparent !important; margin: 0 !important; padding: 0 !important; width: 100% !important; overflow: visible !important; }
                .table-wrapper { overflow: visible !important; max-height: none !important; width: 100% !important; background: transparent !important; }
                h2.print-show { font-size: 11pt !important; margin: 0 0 4px 0 !important; line-height: 1.2 !important; }
                table.scale-print-table { width: 100% !important; max-width: 100% !important; table-layout: fixed !important; border-collapse: collapse !important; border: 1px solid black !important; margin: 0 !important; }
                table.scale-print-table thead { display: table-header-group !important; }
                table.scale-print-table tr { page-break-inside: avoid !important; break-inside: avoid !important; }
                table.scale-print-table th,
                table.scale-print-table td { 
                    min-width: 0 !important;
                    max-width: none !important;
                    width: auto !important;
                    border: 1px solid black !important; 
                    padding: ${printCellPad} !important; 
                    color: black !important; 
                    background: transparent !important; 
                    font-size: ${printFontPt} !important; 
                    line-height: 1.15 !important;
                    position: static !important;
                    text-align: center !important;
                    vertical-align: middle !important;
                    white-space: normal !important;
                    overflow-wrap: anywhere !important;
                    word-break: break-word !important;
                }
                table.scale-print-table th.scale-name-col,
                table.scale-print-table td.scale-name-col { width: ${printNameWidth} !important; text-align: left !important; }
                table.scale-print-table th.scale-score-col,
                table.scale-print-table td.scale-score-col { width: ${printScoreWidth} !important; }
                table.scale-print-table th.scale-note-col,
                table.scale-print-table td.scale-note-col { width: ${printNoteWidth} !important; text-align: left !important; }
                table.scale-print-table th.scale-tally-col,
                table.scale-print-table td.scale-tally-col { width: 7% !important; }
                table.scale-print-table th { font-weight: bold !important; }
                table.scale-print-table th span {
                    white-space: normal !important;
                    word-break: break-word !important;
                    overflow-wrap: anywhere !important;
                    font-size: inherit !important;
                    line-height: 1.1 !important;
                }
                table.scale-print-table th span.scale-arabic-col-label {
                    font-size: ${printArabicPt} !important;
                    line-height: 1.15 !important;
                }
                table.scale-print-table .print-name-text {
                    white-space: normal !important;
                    overflow: visible !important;
                    text-overflow: clip !important;
                    font-size: ${printFontPt} !important;
                    line-height: 1.15 !important;
                    display: block !important;
                }
                table.scale-print-table .print-score-text,
                table.scale-print-table .print-text-black {
                    font-size: ${printFontPt} !important;
                    line-height: 1.1 !important;
                    color: #000 !important;
                }
                table.scale-print-table .print-wrapper {
                    border: none !important;
                    background: transparent !important;
                    padding: 0 !important;
                    gap: 0 !important;
                }
                table.scale-print-table input { border: none !important; background: transparent !important; color: black !important; text-align: center !important; font-size: ${printFontPt} !important; font-weight: normal !important; padding: 0 !important; margin: 0 !important; width: 100% !important; min-width: 0 !important; height: auto !important; }
                table.scale-print-table input::placeholder { color: transparent !important; }
                table.scale-print-table td input[type="text"] { text-align: left !important; }
                * { box-shadow: none !important; text-shadow: none !important; border-radius: 0 !important; }
            `}</style>

            <style>{`
                .print-show { display: none; }
            `}</style>

            <div className="space-y-5">
                {/* HERO & ÖZET PANOSU */}
                <section className="relative overflow-hidden rounded-3xl border border-indigo-200/70 bg-gradient-to-br from-white via-indigo-50/50 to-fuchsia-50/60 p-4 shadow-[0_18px_45px_-28px_rgba(79,70,229,0.5)] sm:p-5 print-hide">
                    <span
                        aria-hidden
                        className={cn('pointer-events-none absolute inset-x-0 top-0 h-1.5 bg-gradient-to-r', meta.gradientClass)}
                    />
                    <div
                        aria-hidden
                        className="pointer-events-none absolute -right-16 -top-20 h-56 w-56 rounded-full bg-indigo-200/30 blur-3xl"
                    />

                    <div className="relative flex flex-wrap items-start justify-between gap-4">
                        <div className="flex min-w-0 items-start gap-3 sm:gap-4">
                            <span
                                className={cn(
                                    'flex h-14 w-14 shrink-0 items-center justify-center rounded-2xl bg-gradient-to-br text-white shadow-xl ring-1 ring-white/30',
                                    meta.gradientClass
                                )}
                            >
                                <ScaleIcon className="h-7 w-7" />
                            </span>
                            <div className="min-w-0 space-y-2">
                                <div className="flex flex-wrap items-center gap-1.5">
                                    <Badge variant="outline" className={cn('rounded-lg text-[11px] font-black', meta.badgeClass)}>
                                        {meta.label}
                                    </Badge>
                                    {parsedName.classBranch && (
                                        <Badge
                                            variant="outline"
                                            className="gap-1 rounded-lg border-indigo-200 bg-indigo-50 text-[11px] font-black text-indigo-700"
                                        >
                                            <GraduationCap className="h-3 w-3" /> {parsedName.classBranch}
                                        </Badge>
                                    )}
                                    {course?.title && (
                                        <Badge
                                            variant="outline"
                                            className="gap-1 rounded-lg border-slate-200 bg-white/80 text-[11px] font-bold text-slate-600"
                                        >
                                            <BookOpen className="h-3 w-3" /> {course.title}
                                        </Badge>
                                    )}
                                </div>
                                <h2 className="font-headline text-xl font-black leading-tight tracking-tight text-slate-900 sm:text-2xl">
                                    {scaleTitleClean}
                                </h2>
                                <p className="text-xs font-semibold text-slate-500 sm:text-sm">{scaleSubtitle}</p>
                            </div>
                        </div>

                        <div
                            aria-live="polite"
                            className={cn(
                                'inline-flex min-h-[44px] max-w-full items-center gap-2 rounded-2xl border px-3.5 text-xs font-extrabold shadow-sm',
                                isDirty
                                    ? 'border-amber-300 bg-amber-50 text-amber-800'
                                    : 'border-emerald-200 bg-emerald-50 text-emerald-700'
                            )}
                        >
                            <span
                                className={cn(
                                    'h-2.5 w-2.5 shrink-0 rounded-full',
                                    isDirty ? 'bg-amber-500' : 'bg-emerald-500'
                                )}
                            />
                            <span className="truncate">
                                {isDirty ? 'Kaydedilmemiş değişiklik var' : 'Tüm değişiklikler kaydedildi'}
                            </span>
                        </div>
                    </div>

                    <div className="relative mt-4 grid grid-cols-2 gap-2.5 lg:grid-cols-4">
                        <DetailStat
                            icon={<Users className="h-4 w-4" />}
                            label="Öğrenci"
                            value={students.length}
                            hint={
                                studentSearch.trim()
                                    ? `${filteredStudents.length} öğrenci eşleşiyor`
                                    : `${gradedCount} öğrenci değerlendirildi`
                            }
                            iconClass="border-indigo-200 bg-indigo-50 text-indigo-700"
                        />
                        <DetailStat
                            icon={<ListChecks className="h-4 w-4" />}
                            label="Kriter"
                            value={criteriaCount}
                            hint={
                                scale.type === 'tally'
                                    ? 'Artı / Eksi sayacı'
                                    : scale.type === 'points'
                                        ? 'Puan sütunu'
                                        : 'Kontrol kriteri'
                            }
                            iconClass="border-violet-200 bg-violet-50 text-violet-700"
                        />
                        <DetailStat
                            icon={<TrendingUp className="h-4 w-4" />}
                            label="Sınıf Ortalaması"
                            value={
                                classOverallAverage !== null
                                    ? `${classOverallAverage}${scoreUnit}`
                                    : '—'
                            }
                            hint={
                                classOverallAverage !== null
                                    ? 'Tüm oturumların ortalaması'
                                    : 'Henüz değerlendirme yok'
                            }
                            iconClass="border-emerald-200 bg-emerald-50 text-emerald-700"
                            valueClass={
                                classOverallAverage === null
                                    ? 'text-slate-400'
                                    : classOverallAverage >= 85
                                        ? 'text-emerald-600'
                                        : classOverallAverage >= 70
                                            ? 'text-amber-600'
                                            : classOverallAverage >= 50
                                                ? 'text-orange-600'
                                                : 'text-rose-600'
                            }
                        />
                        <DetailStat
                            icon={<CheckCircle2 className="h-4 w-4" />}
                            label="Tamamlanma"
                            value={`${completionPct}%`}
                            hint={`${gradedCount} / ${students.length} öğrenci`}
                            iconClass="border-amber-200 bg-amber-50 text-amber-700"
                        />
                    </div>
                </section>

                {/* ARAMA & OTURUM PANELİ */}
                <div className="grid grid-cols-1 gap-4 lg:grid-cols-3 print-hide">
                    <Card className="overflow-hidden rounded-3xl border-slate-200/80 bg-white shadow-sm lg:col-span-2">
                        <CardContent className="space-y-4 p-4 sm:p-5">
                            <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
                                <div className="flex items-center gap-3">
                                    <span className="flex h-11 w-11 shrink-0 items-center justify-center rounded-2xl bg-gradient-to-br from-indigo-500 to-violet-600 text-white shadow-md shadow-indigo-500/25">
                                        <Search className="h-5 w-5" />
                                    </span>
                                    <div>
                                        <p className="text-sm font-black text-slate-900">Öğrenci Ara</p>
                                        <p className="text-[11px] font-semibold text-slate-500">
                                            Ada veya sınıfa göre hızlıca filtreleyin
                                        </p>
                                    </div>
                                </div>

                                <div className="relative w-full sm:w-72">
                                    <Search className="pointer-events-none absolute left-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400" />
                                    <Input
                                        value={studentSearch}
                                        onChange={(e) => setStudentSearch(e.target.value)}
                                        placeholder="Öğrenci ara..."
                                        aria-label="Öğrenci ara"
                                        className="h-12 touch-manipulation rounded-2xl border-slate-200 bg-slate-50 pl-10 pr-11 text-sm font-semibold text-slate-900 focus-visible:bg-white focus-visible:ring-2 focus-visible:ring-indigo-200"
                                    />
                                    {studentSearch.trim().length > 0 && (
                                        <button
                                            type="button"
                                            onClick={() => setStudentSearch('')}
                                            aria-label="Aramayı temizle"
                                            className="absolute right-2.5 top-1/2 flex h-8 w-8 -translate-y-1/2 touch-manipulation items-center justify-center rounded-xl text-slate-400 transition-colors hover:bg-slate-200 hover:text-slate-700 cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-amber-400"
                                        >
                                            <X className="h-4 w-4" />
                                        </button>
                                    )}
                                </div>
                            </div>

                            <div className="flex flex-wrap items-center gap-2 rounded-2xl border border-slate-100 bg-slate-50/70 p-2.5 text-[11px] font-bold text-slate-500">
                                <span className="inline-flex items-center gap-1.5 rounded-lg bg-white px-2.5 py-1.5 text-slate-700 shadow-xs ring-1 ring-slate-200/70">
                                    <Users className="h-3.5 w-3.5 text-indigo-500" />
                                    {filteredStudents.length} / {students.length} öğrenci gösteriliyor
                                </span>
                                <span className="inline-flex items-center gap-1.5 rounded-lg bg-indigo-50 px-2.5 py-1.5 text-indigo-700 ring-1 ring-indigo-200/70">
                                    <CheckCircle2 className="h-3.5 w-3.5" />
                                    {filteredSessionCount} öğrenci bu oturumda işaretlendi
                                </span>
                                {classOverallAverage !== null && (
                                    <span className="inline-flex items-center gap-1.5 rounded-lg bg-emerald-50 px-2.5 py-1.5 text-emerald-700 ring-1 ring-emerald-200/70">
                                        <TrendingUp className="h-3.5 w-3.5" />
                                        Sınıf ortalaması: {classOverallAverage}{scoreUnit}
                                    </span>
                                )}
                            </div>
                        </CardContent>
                    </Card>

                    <Card className="relative overflow-hidden rounded-3xl border-indigo-200/70 bg-gradient-to-br from-indigo-50/90 via-white to-fuchsia-50/70 shadow-sm">
                        <span
                            aria-hidden
                            className="pointer-events-none absolute inset-x-0 top-0 h-1.5 bg-gradient-to-r from-indigo-500 via-violet-500 to-fuchsia-500"
                        />
                        <CardContent className="flex h-full flex-col p-4 sm:p-5">
                            <div className="mb-3 flex items-center justify-between gap-2">
                                <div className="flex items-center gap-2">
                                    <span className="flex h-9 w-9 items-center justify-center rounded-xl bg-gradient-to-br from-indigo-500 to-fuchsia-600 text-white shadow-md shadow-indigo-500/25">
                                        <History className="h-4 w-4" />
                                    </span>
                                    <div>
                                        <p className="text-xs font-black uppercase tracking-wider text-indigo-700">
                                            Değerlendirmeler
                                        </p>
                                        <p className="text-[10px] font-bold text-slate-500">
                                            {availableSessions.length} oturum
                                        </p>
                                    </div>
                                </div>
                                <Button
                                    type="button"
                                    onClick={handleAddSession}
                                    className="h-10 touch-manipulation rounded-xl bg-indigo-600 px-3 text-xs font-bold text-white shadow-sm hover:bg-indigo-500 cursor-pointer focus-visible:outline-none focus-visible:ring-4 focus-visible:ring-amber-400"
                                    title="Yeni değerlendirme oturumu ekle"
                                >
                                    <Plus className="mr-1 h-4 w-4" /> Yeni
                                </Button>
                            </div>

                            <div className="flex flex-wrap gap-2" role="group" aria-label="Değerlendirme oturumları">
                                {availableSessions.map(session => (
                                    <button
                                        key={session}
                                        type="button"
                                        onClick={() => setActiveSessionId(session)}
                                        aria-pressed={activeSessionId === session}
                                        className={cn(
                                            'relative flex h-12 w-12 touch-manipulation flex-col items-center justify-center rounded-2xl border-2 border-b-4 text-base font-black transition-all active:translate-y-[2px] active:scale-95 cursor-pointer focus-visible:outline-none focus-visible:ring-4 focus-visible:ring-amber-400',
                                            activeSessionId === session 
                                                ? 'border-transparent border-b-indigo-950 bg-gradient-to-br from-indigo-600 to-fuchsia-600 text-white shadow-lg shadow-indigo-500/25' 
                                                : 'border-slate-200 border-b-slate-300 bg-white text-slate-600 hover:border-indigo-300 hover:bg-indigo-50/70 hover:text-indigo-700'
                                        )}
                                    >
                                        {session}
                                        <span className="text-[8px] font-bold uppercase tracking-wide opacity-75">Oturum</span>
                                    </button>
                                ))}
                                <button
                                    type="button"
                                    onClick={handleAddSession}
                                    aria-label="Yeni değerlendirme oturumu ekle"
                                    className="flex h-12 w-12 touch-manipulation items-center justify-center rounded-2xl border-2 border-dashed border-indigo-300 bg-white/60 text-indigo-600 transition-all hover:border-indigo-500 hover:bg-indigo-50 active:scale-95 cursor-pointer focus-visible:outline-none focus-visible:ring-4 focus-visible:ring-amber-400"
                                >
                                    <Plus className="h-5 w-5" />
                                </button>
                            </div>
                            <p className="mt-3 text-[11px] font-semibold text-indigo-700/70">
                                Düzenlemek istediğiniz oturuma dokunun; her oturum ayrı kaydedilir.
                            </p>
                        </CardContent>
                    </Card>
                </div>
                
                {/* TABLO ALANI */}
                <Card className="card-wrapper relative overflow-hidden rounded-3xl border-slate-200/80 bg-white shadow-[0_18px_45px_-30px_rgba(15,23,42,0.45)]">
                    <span
                        aria-hidden
                        className={cn('pointer-events-none absolute inset-x-0 top-0 z-10 h-1.5 bg-gradient-to-r print-hide', meta.gradientClass)}
                    />
                    <CardHeader className="flex flex-wrap flex-row items-center justify-between gap-3 border-b border-slate-200/80 bg-gradient-to-r from-slate-50 via-white to-indigo-50/50 px-4 py-3.5 sm:px-6 print-hide">
                         <div className="flex flex-wrap items-center gap-2.5">
                            <span className="inline-flex min-h-[40px] items-center gap-2 rounded-2xl bg-gradient-to-r from-indigo-600 via-violet-600 to-fuchsia-600 px-3.5 text-sm font-black text-white shadow-md shadow-indigo-500/20">
                                <ClipboardList className="h-4 w-4" />
                                {activeSessionId}. Değerlendirme Oturumu
                            </span>
                            {scale.type === 'checklist' && (
                                <div className="hidden flex-wrap items-center gap-1.5 md:flex" aria-label="İşaret açıklaması">
                                    <span className="inline-flex items-center gap-1.5 rounded-xl border border-emerald-200 bg-emerald-50 px-2.5 py-1.5 text-[11px] font-bold text-emerald-700">
                                        <Check className="h-3.5 w-3.5" /> Başarılı
                                    </span>
                                    <span className="inline-flex items-center gap-1.5 rounded-xl border border-amber-200 bg-amber-50 px-2.5 py-1.5 text-[11px] font-bold text-amber-700">
                                        <ClipboardList className="h-3.5 w-3.5" /> Yarım
                                    </span>
                                    <span className="inline-flex items-center gap-1.5 rounded-xl border border-rose-200 bg-rose-50 px-2.5 py-1.5 text-[11px] font-bold text-rose-700">
                                        <X className="h-3.5 w-3.5" /> Gelişmeli
                                    </span>
                                </div>
                            )}
                            {scale.type === 'tally' && (
                                <span className="hidden items-center gap-1.5 rounded-xl border border-slate-200 bg-white px-2.5 py-1.5 text-[11px] font-bold text-slate-600 md:inline-flex">
                                    <Plus className="h-3.5 w-3.5 text-emerald-600" /> Artı / <Minus className="h-3.5 w-3.5 text-rose-600" /> Eksi sayacı
                                </span>
                            )}
                            <div className="flex items-center gap-1 rounded-2xl border border-slate-200 bg-white p-1 text-xs shadow-xs" role="group" aria-label="Tablo yazı boyutu">
                                <span className="px-1.5 text-[10px] font-black uppercase tracking-wider text-slate-500">Yazı</span>
                                <button
                                    type="button"
                                    onClick={() => setHeaderZoom('normal')}
                                    aria-pressed={headerZoom === 'normal'}
                                    className={cn(
                                        "flex h-9 w-9 touch-manipulation items-center justify-center rounded-xl text-xs font-black transition-colors cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-amber-400",
                                        headerZoom === 'normal' ? "bg-indigo-600 text-white shadow-sm" : "text-slate-500 hover:bg-slate-100 hover:text-slate-900"
                                    )}
                                    title="Normal Boyut"
                                >
                                    A
                                </button>
                                <button
                                    type="button"
                                    onClick={() => setHeaderZoom('large')}
                                    aria-pressed={headerZoom === 'large'}
                                    className={cn(
                                        "flex h-9 w-10 touch-manipulation items-center justify-center rounded-xl text-sm font-black transition-colors cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-amber-400",
                                        headerZoom === 'large' ? "bg-indigo-600 text-white shadow-sm" : "text-slate-500 hover:bg-slate-100 hover:text-slate-900"
                                    )}
                                    title="Büyük Boyut"
                                >
                                    A+
                                </button>
                                <button
                                    type="button"
                                    onClick={() => setHeaderZoom('huge')}
                                    aria-pressed={headerZoom === 'huge'}
                                    className={cn(
                                        "flex h-9 w-11 touch-manipulation items-center justify-center rounded-xl text-base font-black transition-colors cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-amber-400",
                                        headerZoom === 'huge' ? "bg-indigo-600 text-white shadow-sm" : "text-slate-500 hover:bg-slate-100 hover:text-slate-900"
                                    )}
                                    title="Çok Büyük"
                                >
                                    A++
                                </button>
                            </div>
                         </div>
                         <div className="flex items-center gap-2 text-[11px] font-bold text-slate-500">
                            <span className={cn('inline-block h-2 w-2 rounded-full', isDirty ? 'bg-amber-500' : 'bg-emerald-500')} />
                            Değişikliklerden sonra &quot;Kaydet&quot; butonuna basın.
                         </div>
                    </CardHeader>
                    
                    <CardContent className="p-0 card-wrapper">
                        <div className="relative max-h-[75vh] overflow-auto bg-white table-wrapper">
                            <h2 className="print-show text-2xl font-bold mb-4 text-left">{scaleTitleClean} - {scaleSubtitle}</h2>

                            {filteredStudents.length > 0 ? (
                                <table className="w-full border-separate border-spacing-0 text-left scale-print-table">
                                    <thead>
                                        <tr>
                                            <th className="scale-name-col sticky top-0 left-0 z-[60] min-w-[220px] border-b border-r border-slate-200 bg-slate-100/95 px-4 py-3 text-left text-xs font-black uppercase tracking-wider text-slate-600 backdrop-blur">
                                                <span className="inline-flex items-center gap-1.5">
                                                    <Users className="h-3.5 w-3.5 text-indigo-500" /> Öğrenci
                                                </span>
                                            </th>
                                            
                                            {(scale.type === 'checklist' || scale.type === 'points') && (
                                                (scale.columns || []).map((col, colIdx, arr) => {
                                                    const isColArabic = isArabicText(col.name);
                                                    return (
                                                        <th key={col.id} className={cn(
                                                            "scale-crit-col sticky top-0 z-[50] border-b border-r border-slate-200 bg-slate-100/95 px-2 py-2.5 text-center text-slate-700 group/th backdrop-blur",
                                                            isColArabic ? "min-w-[76px] w-24" : "min-w-[96px] w-28"
                                                        )}>
                                                            <div className="flex flex-col items-center justify-center gap-1.5">
                                                                <span className={cn(
                                                                    "inline-block whitespace-nowrap font-bold",
                                                                    isColArabic
                                                                        ? cn(
                                                                            "scale-arabic-col-label font-serif text-slate-900 leading-none",
                                                                            headerZoom === 'huge' ? "text-3xl py-1" : headerZoom === 'large' ? "text-2xl py-0.5" : "text-xl"
                                                                          )
                                                                        : cn(
                                                                            "uppercase tracking-wider",
                                                                            headerZoom === 'huge' ? "text-base text-slate-900" : headerZoom === 'large' ? "text-sm text-slate-800" : "text-xs text-slate-600"
                                                                          )
                                                                )}>
                                                                    {col.name}
                                                                </span>

                                                                {type !== 'unit' && arr.length > 1 && (
                                                                    <div className="flex items-center justify-center gap-1 print-hide">
                                                                        <button
                                                                            type="button"
                                                                            onClick={(e) => {
                                                                                e.stopPropagation();
                                                                                handleShiftColumn(colIdx, 'left');
                                                                            }}
                                                                            disabled={colIdx === 0}
                                                                            aria-label={`${col.name} sütununu sola taşı`}
                                                                            className="flex h-6 w-6 touch-manipulation items-center justify-center rounded-lg border border-slate-200 bg-white text-slate-500 transition-all hover:border-indigo-300 hover:bg-indigo-50 hover:text-indigo-700 disabled:pointer-events-none disabled:opacity-25 cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-amber-400"
                                                                            title="Sola Taşı"
                                                                        >
                                                                            <ChevronLeft className="w-3.5 h-3.5" />
                                                                        </button>
                                                                        <span className="min-w-4 text-center text-[10px] font-black text-slate-500">{colIdx + 1}</span>
                                                                        <button
                                                                            type="button"
                                                                            onClick={(e) => {
                                                                                e.stopPropagation();
                                                                                handleShiftColumn(colIdx, 'right');
                                                                            }}
                                                                            disabled={colIdx === arr.length - 1}
                                                                            aria-label={`${col.name} sütununu sağa taşı`}
                                                                            className="flex h-6 w-6 touch-manipulation items-center justify-center rounded-lg border border-slate-200 bg-white text-slate-500 transition-all hover:border-indigo-300 hover:bg-indigo-50 hover:text-indigo-700 disabled:pointer-events-none disabled:opacity-25 cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-amber-400"
                                                                            title="Sağa Taşı"
                                                                        >
                                                                            <ChevronRight className="w-3.5 h-3.5" />
                                                                        </button>
                                                                    </div>
                                                                )}
                                                            </div>
                                                        </th>
                                                    );
                                                })
                                            )}
                                            
                                            {scale.type === 'tally' && (
                                                <>
                                                    <th className="scale-tally-col sticky top-0 z-[50] w-24 border-b border-r border-slate-200 bg-slate-100/95 px-2 py-3 text-center backdrop-blur">
                                                        <span className="inline-flex items-center gap-1 rounded-lg bg-emerald-50 px-2 py-1 text-xs font-black text-emerald-700 ring-1 ring-emerald-200">
                                                            ARTI +
                                                        </span>
                                                    </th>
                                                    <th className="scale-tally-col sticky top-0 z-[50] w-24 border-b border-r border-slate-200 bg-slate-100/95 px-2 py-3 text-center backdrop-blur">
                                                        <span className="inline-flex items-center gap-1 rounded-lg bg-rose-50 px-2 py-1 text-xs font-black text-rose-700 ring-1 ring-rose-200">
                                                            EKSİ -
                                                        </span>
                                                    </th>
                                                </>
                                            )}

                                            <th className="scale-score-col sticky top-0 z-[50] w-24 border-b border-r border-slate-200 bg-slate-100/95 px-2 py-3 text-center text-xs font-black uppercase tracking-wider text-emerald-700 backdrop-blur">
                                                {scale.type === 'points' ? 'OTURUM' : scale.type === 'tally' ? 'NET' : 'BAŞARI'}
                                            </th>
                                            <th className="scale-score-col sticky top-0 z-[50] w-24 border-b border-r border-slate-200 bg-slate-100/95 px-2 py-3 text-center text-xs font-black uppercase tracking-wider text-indigo-700 backdrop-blur">
                                                GENEL
                                            </th>
                                            <th className="scale-note-col sticky top-0 z-[50] min-w-[220px] border-b border-slate-200 bg-slate-100/95 px-4 py-3 text-left text-xs font-black uppercase tracking-wider text-slate-600 backdrop-blur">
                                                <span className="inline-flex items-center gap-1.5">
                                                    <ClipboardList className="h-3.5 w-3.5 text-fuchsia-500" /> Notlar
                                                </span>
                                            </th>
                                        </tr>
                                    </thead>
                                    
                                    <tbody>
                                        {filteredStudents.map(student => {
                                            const studentEntry = entries[student.uid] || { history: {}, note: '' };
                                            const sessionData = getStudentDataAtSession(student.uid) || {};
                                            const studentAvg = calculateStudentAverage(student.uid);
                                            
                                            const currentSessionTotal = scale.type === 'points' 
                                                ? Object.values(sessionData.values || {}).reduce((a, b) => a + (b || 0), 0)
                                                : null;

                                            const currentSessionChecklistPct = (() => {
                                                if (scale.type !== 'checklist' || !sessionData.statuses) return null;
                                                let sum = 0;
                                                let count = 0;
                                                Object.values(sessionData.statuses).forEach((s) => {
                                                    if (s === '+') sum += 100;
                                                    else if (s === 'o') sum += 50;
                                                    if (s !== null && s !== undefined) count++;
                                                });
                                                return count > 0 ? Math.round(sum / count) : null;
                                            })();

                                            const currentTallyNet = scale.type === 'tally'
                                                ? (sessionData.plus || 0) - (sessionData.minus || 0)
                                                : null;

                                            return (
                                                <tr key={student.uid} className="group transition-colors hover:bg-indigo-50/30">
                                                    
                                                    <td className="scale-name-col sticky left-0 z-[40] border-b border-r border-slate-200 bg-white px-4 py-2.5 transition-colors group-hover:bg-indigo-50/40">
                                                        <div className="flex items-center gap-3">
                                                            <UserAvatar user={student} className="h-10 w-10 shrink-0 border-2 border-white shadow-sm ring-1 ring-slate-200 print-hide" />
                                                            <div className="flex min-w-0 flex-col">
                                                                <span className="truncate text-sm font-bold text-slate-900 sm:text-base print-text-black print-name-text">{student.displayName}</span>
                                                                <div className="mt-0.5 flex flex-wrap items-center gap-1.5 print-hide">
                                                                    <span className="rounded-md bg-slate-100 px-1.5 py-0.5 font-mono text-[10px] font-bold text-slate-500">{student.class}</span>
                                                                    {studentAvg !== null && (
                                                                        <Badge className={cn("rounded-md border-0 px-2 py-0 text-[11px] font-black", getScoreColorClass(studentAvg))}>
                                                                            Not: {studentAvg}{scoreUnit}
                                                                        </Badge>
                                                                    )}
                                                                </div>
                                                            </div>
                                                        </div>
                                                    </td>
                                                    
                                                    {scale.type === 'checklist' && (
                                                        (scale.columns || []).map(col => (
                                                            <td key={col.id} className="border-b border-r border-slate-100 bg-transparent p-2.5 text-center">
                                                                <StatusButton
                                                                    status={sessionData.statuses?.[col.id] || null}
                                                                    onClick={() => handleChecklistChange(student.uid, col.id)}
                                                                />
                                                            </td>
                                                        ))
                                                    )}

                                                    {scale.type === 'points' && (
                                                         (scale.columns || []).map(col => (
                                                            <td key={col.id} className="border-b border-r border-slate-100 bg-transparent p-2.5 text-center">
                                                                <Input 
                                                                    type="number"
                                                                    min="0"
                                                                    value={sessionData.values?.[col.id] ?? ""}
                                                                    onChange={(e) => handlePointsChange(student.uid, col.id, parseInt(e.target.value) || 0)}
                                                                    className="mx-auto h-12 w-24 touch-manipulation rounded-xl border-slate-200 bg-white text-center text-lg font-black text-indigo-700 shadow-xs placeholder:text-slate-300 focus-visible:border-indigo-400 focus-visible:ring-2 focus-visible:ring-indigo-300"
                                                                    placeholder="-"
                                                                />
                                                            </td>
                                                        ))
                                                    )}

                                                    {scale.type === 'tally' && (
                                                        <>
                                                            <td className="border-b border-r border-slate-100 bg-transparent p-2.5 text-center">
                                                                <div className="print-wrapper flex items-center justify-center gap-1 rounded-xl border border-emerald-200 bg-emerald-50/70 p-1.5">
                                                                    <Button
                                                                        type="button"
                                                                        size="icon"
                                                                        variant="ghost"
                                                                        aria-label={`${student.displayName} artı sayısını azalt`}
                                                                        className="h-10 w-10 touch-manipulation rounded-lg bg-white text-emerald-700 shadow-xs transition-all hover:bg-emerald-100 active:scale-95 print-hide focus-visible:outline-none focus-visible:ring-4 focus-visible:ring-amber-400 cursor-pointer"
                                                                        onClick={() => handleTallyChange(student.uid, 'plus', Math.max(0, (sessionData.plus || 0) - 1))}
                                                                    >
                                                                        <Minus className="h-4 w-4"/>
                                                                    </Button>
                                                                    <span className="w-8 text-center text-xl font-black text-emerald-700 print-text-black">{sessionData.plus || 0}</span>
                                                                    <Button
                                                                        type="button"
                                                                        size="icon"
                                                                        variant="ghost"
                                                                        aria-label={`${student.displayName} artı sayısını artır`}
                                                                        className="h-10 w-10 touch-manipulation rounded-lg bg-white text-emerald-700 shadow-xs transition-all hover:bg-emerald-100 active:scale-95 print-hide focus-visible:outline-none focus-visible:ring-4 focus-visible:ring-amber-400 cursor-pointer"
                                                                        onClick={() => handleTallyChange(student.uid, 'plus', (sessionData.plus || 0) + 1)}
                                                                    >
                                                                        <Plus className="h-4 w-4"/>
                                                                    </Button>
                                                                </div>
                                                            </td>
                                                            <td className="border-b border-r border-slate-100 bg-transparent p-2.5 text-center">
                                                                <div className="print-wrapper flex items-center justify-center gap-1 rounded-xl border border-rose-200 bg-rose-50/70 p-1.5">
                                                                    <Button
                                                                        type="button"
                                                                        size="icon"
                                                                        variant="ghost"
                                                                        aria-label={`${student.displayName} eksi sayısını azalt`}
                                                                        className="h-10 w-10 touch-manipulation rounded-lg bg-white text-rose-700 shadow-xs transition-all hover:bg-rose-100 active:scale-95 print-hide focus-visible:outline-none focus-visible:ring-4 focus-visible:ring-amber-400 cursor-pointer"
                                                                        onClick={() => handleTallyChange(student.uid, 'minus', Math.max(0, (sessionData.minus || 0) - 1))}
                                                                    >
                                                                        <Minus className="h-4 w-4"/>
                                                                    </Button>
                                                                    <span className="w-8 text-center text-xl font-black text-rose-700 print-text-black">{sessionData.minus || 0}</span>
                                                                    <Button
                                                                        type="button"
                                                                        size="icon"
                                                                        variant="ghost"
                                                                        aria-label={`${student.displayName} eksi sayısını artır`}
                                                                        className="h-10 w-10 touch-manipulation rounded-lg bg-white text-rose-700 shadow-xs transition-all hover:bg-rose-100 active:scale-95 print-hide focus-visible:outline-none focus-visible:ring-4 focus-visible:ring-amber-400 cursor-pointer"
                                                                        onClick={() => handleTallyChange(student.uid, 'minus', (sessionData.minus || 0) + 1)}
                                                                    >
                                                                        <Plus className="h-4 w-4"/>
                                                                    </Button>
                                                                </div>
                                                            </td>
                                                        </>
                                                    )}
                                                    
                                                    <td className="scale-score-col border-b border-r border-slate-200 bg-slate-50/70 p-2.5 text-center font-bold">
                                                        {scale.type === 'points' ? (
                                                            <span className="inline-flex min-w-[2.5rem] items-center justify-center rounded-xl bg-indigo-50 px-2 py-1 text-xl font-black text-indigo-600 ring-1 ring-indigo-100 print-score-text">{currentSessionTotal}</span>
                                                        ) : scale.type === 'checklist' ? (
                                                            <span className={cn("inline-flex min-w-[3rem] items-center justify-center rounded-xl px-2 py-1 text-base font-black print-score-text", currentSessionChecklistPct !== null ? "bg-emerald-50 text-emerald-600 ring-1 ring-emerald-100" : "text-slate-400")}>
                                                                {currentSessionChecklistPct !== null ? `%${currentSessionChecklistPct}` : '-'}
                                                            </span>
                                                        ) : (
                                                            <span className={cn("inline-flex min-w-[2.5rem] items-center justify-center rounded-xl px-2 py-1 text-lg font-black print-score-text", (currentTallyNet ?? 0) >= 0 ? "bg-emerald-50 text-emerald-600 ring-1 ring-emerald-100" : "bg-rose-50 text-rose-600 ring-1 ring-rose-100")}>
                                                                {currentTallyNet !== null && (sessionData.plus || sessionData.minus) ? (currentTallyNet > 0 ? `+${currentTallyNet}` : currentTallyNet) : '-'}
                                                            </span>
                                                        )}
                                                    </td>
                                                    
                                                    <td className="scale-score-col border-b border-r border-slate-200 bg-slate-50/90 p-2.5 text-center">
                                                        <div className="flex flex-col items-center gap-1">
                                                            <span className={cn("text-xl font-black transition-colors print-score-text", studentAvg !== null ? "text-indigo-600" : "text-slate-400")}>
                                                                {studentAvg !== null ? `${studentAvg}${scoreUnit}` : "-"}
                                                            </span>
                                                            {studentAvg !== null && scale.type !== 'points' && (
                                                                <div className="h-2 w-20 overflow-hidden rounded-full bg-slate-200 print-hide">
                                                                    <div className={cn("h-full rounded-full transition-all", getScoreColorClass(studentAvg))} style={{ width: `${studentAvg}%` }} />
                                                                </div>
                                                            )}
                                                        </div>
                                                    </td>
                                                    
                                                    <td className="scale-note-col border-b border-slate-200 p-2.5">
                                                        <Input 
                                                            type="text" 
                                                            placeholder="Gözlem ve Notlar..." 
                                                            value={studentEntry.note || ''} 
                                                            onChange={e => handleNoteChange(student.uid, e.target.value)} 
                                                            className="h-11 rounded-xl border-slate-200 bg-white text-sm font-medium text-slate-900 placeholder:text-slate-400 focus-visible:border-indigo-400 focus-visible:ring-2 focus-visible:ring-indigo-300"
                                                        />
                                                    </td>
                                                </tr>
                                            )
                                        })}
                                    </tbody>
                                </table>
                            ) : (
                                <div className="flex flex-col items-center justify-center gap-3 px-6 py-14 text-center print-hide">
                                    <span className="flex h-14 w-14 items-center justify-center rounded-2xl bg-slate-100 text-slate-400">
                                        <Search className="h-6 w-6" />
                                    </span>
                                    <div>
                                        <p className="text-base font-black text-slate-800">Öğrenci bulunamadı</p>
                                        <p className="mt-1 text-sm font-medium text-slate-500">
                                            {studentSearch.trim()
                                                ? `"${studentSearch}" aramasıyla eşleşen öğrenci yok.`
                                                : 'Bu sınıf/şubede kayıtlı öğrenci yok.'}
                                        </p>
                                    </div>
                                    {studentSearch.trim() && (
                                        <Button
                                            type="button"
                                            variant="outline"
                                            onClick={() => setStudentSearch('')}
                                            className="h-11 touch-manipulation rounded-xl border-slate-200 bg-white px-4 text-sm font-bold text-slate-700 hover:bg-slate-50 cursor-pointer"
                                        >
                                            <RotateCcw className="mr-1.5 h-4 w-4" /> Aramayı Temizle
                                        </Button>
                                    )}
                                </div>
                            )}
                        </div>
                    </CardContent>
                </Card>
            </div>
            
            {/* MODALLAR YAZDIRMADA GİZLİ */}
            <div className="print-hide">
                <ColumnEditorDialog
                    isOpen={isColumnEditorOpen}
                    onOpenChange={setIsColumnEditorOpen}
                    columns={scale.columns || []}
                    scaleType={scale.type}
                    onSave={handleSaveColumns}
                    isSaving={isSaving}
                />

                {scale.type === 'checklist' && (
                    <LiveReadingTestDialog
                        isOpen={isLiveTestOpen}
                        onOpenChange={setIsLiveTestOpen}
                        scale={scale}
                        students={students}
                        activeSessionId={activeSessionId}
                        entries={entries}
                        onStatusChange={handleDirectStatusChange}
                        onBatchStatusChange={handleBatchStatusChange}
                        onSave={handleSave}
                        isSaving={isSaving}
                        isDirty={isDirty}
                    />
                )}

                <Dialog open={isAssignDialogOpen} onOpenChange={setIsAssignDialogOpen}>
                    <DialogContent className="max-w-2xl overflow-hidden rounded-3xl border-slate-200 bg-white p-5 text-slate-900 shadow-2xl">
                        <span aria-hidden className="absolute inset-x-0 top-0 h-1.5 bg-gradient-to-r from-indigo-500 via-violet-500 to-fuchsia-500" />
                        <DialogHeader>
                            <div className="flex items-start gap-3 pr-6">
                                <span className="flex h-11 w-11 shrink-0 items-center justify-center rounded-2xl bg-gradient-to-br from-indigo-500 via-violet-600 to-fuchsia-600 text-white shadow-md shadow-indigo-500/25">
                                    <Send className="h-5 w-5" />
                                </span>
                                <div>
                                    <DialogTitle className="text-xl font-black text-slate-900">Ödev Olarak Ata</DialogTitle>
                                    <DialogDescription className="text-sm font-medium text-slate-500">
                                        &quot;{unit?.title}&quot; ünitesindeki soruları seçtiğiniz öğrencilere ödev olarak atayın.
                                    </DialogDescription>
                                </div>
                            </div>
                        </DialogHeader>
                        
                        <div className="space-y-4 py-4">
                            <div className="space-y-2">
                                <Label htmlFor="assignment-title" className="text-xs font-black uppercase tracking-wider text-slate-600">Ödev Başlığı</Label>
                                <Input
                                    id="assignment-title"
                                    value={assignmentTitle}
                                    onChange={e => setAssignmentTitle(e.target.value)}
                                    placeholder={`${unit?.title} Ödevi`}
                                    className="h-12 rounded-xl border-slate-200 bg-slate-50 font-semibold text-slate-900 focus-visible:bg-white"
                                />
                            </div>
                            
                            <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
                                <div className="space-y-2">
                                    <Label className="flex items-center justify-between text-xs font-black uppercase tracking-wider text-slate-600">
                                        <span>Öğrenciler</span>
                                        <span className="rounded-md bg-emerald-50 px-1.5 py-0.5 text-[11px] font-black text-emerald-700">
                                            {selectedStudentUids.size} seçili
                                        </span>
                                    </Label>
                                    <ScrollArea className="h-56 rounded-2xl border border-slate-200 bg-slate-50/70 p-2">
                                        <div className="mb-1 flex items-center space-x-2 rounded-xl border border-emerald-200 bg-emerald-50/80 p-2">
                                            <Checkbox 
                                                id="assign-all-students"
                                                checked={selectedStudentUids.size === students.length && students.length > 0}
                                                onCheckedChange={(checked) => {
                                                    if (checked) setSelectedStudentUids(new Set(students.map(s => s.uid)))
                                                    else setSelectedStudentUids(new Set())
                                                }}
                                                className="border-slate-300 data-[state=checked]:border-emerald-600 data-[state=checked]:bg-emerald-600"
                                            />
                                            <label htmlFor="assign-all-students" className="flex-1 cursor-pointer text-sm font-bold text-slate-900">Tümünü Seç</label>
                                        </div>
                                        <div className="space-y-0.5">
                                            {students.map(student => (
                                                <div key={student.uid} className="flex items-center space-x-2 rounded-lg p-2 transition-colors hover:bg-white">
                                                    <Checkbox
                                                        id={`assign-student-${student.uid}`}
                                                        checked={selectedStudentUids.has(student.uid)}
                                                        onCheckedChange={() => setSelectedStudentUids(prev => {
                                                            const newSet = new Set(prev);
                                                            if (newSet.has(student.uid)) newSet.delete(student.uid);
                                                            else newSet.add(student.uid);
                                                            return newSet;
                                                        })}
                                                        className="border-slate-300 data-[state=checked]:border-emerald-600 data-[state=checked]:bg-emerald-600"
                                                    />
                                                    <label htmlFor={`assign-student-${student.uid}`} className="flex-1 cursor-pointer text-sm font-semibold text-slate-700">{student.displayName}</label>
                                                </div>
                                            ))}
                                        </div>
                                    </ScrollArea>
                                </div>
                                <div className="space-y-2">
                                    <Label className="text-xs font-black uppercase tracking-wider text-slate-600">Son Teslim Tarihi</Label>
                                    <Popover>
                                        <PopoverTrigger asChild>
                                            <Button
                                                variant="outline"
                                                className={cn(
                                                    "h-12 w-full touch-manipulation justify-start rounded-xl border-slate-200 bg-white text-left font-semibold text-slate-900 hover:bg-slate-50",
                                                    !assignmentDueDate && "text-slate-400"
                                                )}
                                            >
                                                <CalendarIcon className="mr-2 h-4 w-4 text-rose-500" />
                                                {assignmentDueDate ? format(assignmentDueDate, "PPP", { locale: tr }) : <span>Tarih seçin</span>}
                                            </Button>
                                        </PopoverTrigger>
                                        <PopoverContent className="w-auto border-slate-200 bg-white p-0 text-slate-900">
                                            <Calendar mode="single" selected={assignmentDueDate} onSelect={setAssignmentDueDate} initialFocus />
                                        </PopoverContent>
                                    </Popover>
                                    <div className="rounded-2xl border border-indigo-100 bg-indigo-50/60 p-3 text-[11px] font-semibold text-indigo-700">
                                        Ödev, ünitedeki sorulardan otomatik olarak oluşturulur ve seçilen öğrencilere atanır.
                                    </div>
                                </div>
                            </div>
                        </div>
                        
                        <DialogFooter className="border-t border-slate-200 pt-4">
                            <DialogClose asChild>
                                <Button variant="outline" className="h-11 rounded-xl px-4 font-bold text-slate-700 cursor-pointer">İptal</Button>
                            </DialogClose>
                            <Button
                                onClick={handleCreateAssignment}
                                disabled={isSaving || selectedStudentUids.size === 0}
                                className="h-11 touch-manipulation rounded-xl bg-gradient-to-r from-emerald-500 to-teal-600 px-5 font-bold text-white shadow-md hover:brightness-105 cursor-pointer"
                            >
                                {isSaving ? <Loader2 className="mr-2 h-4 w-4 animate-spin" /> : <Send className="mr-2 h-4 w-4" />} Ödevi Ata
                            </Button>
                        </DialogFooter>
                    </DialogContent>
                </Dialog>
            </div>
        </TeacherShell>
    );
}