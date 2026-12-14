'use client';

import { useState, useEffect, useCallback, useMemo, useRef } from 'react';
import { useParams, useRouter, useSearchParams } from 'next/navigation';
import { getUnitScaleDetails, saveScaleEntries, getScaleDetails, updateScaleColumns } from './actions';
import { createExam } from '@/app/teacher/exams/actions';
import { getQuestionsFromBank } from '@/lib/quiz-actions';
import type { Course, Unit, UserProfile, ScaleEntry, EvaluationScale, EvaluationScaleColumn } from "@/lib/types";
import { Loader2, ArrowLeft, Plus, Minus, Save, TrendingUp, Check, X, ChevronsUpDown, ClipboardList, Settings, PlusCircle, Trash2, Calendar as CalendarIcon, Send, Clock, Hash, CalendarPlus, CalendarDays, History, Layers, ChevronUp, ChevronDown, Palette, Maximize2, Minimize2, Printer, ListPlus, Sparkles, BookOpen, Shuffle, ChevronLeft, ChevronRight, LayoutGrid, RotateCcw, Volume2, VolumeX, Search, Award, CheckCircle2, XCircle, Users, Scale as ScaleIcon } from 'lucide-react';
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

const StatusButton = ({ status, onClick }: { status: '+' | '-' | 'o' | null, onClick: () => void }) => {
    const statusMap = {
        '+': { icon: Check, color: 'bg-emerald-600 hover:bg-emerald-500 text-white', text: '✓' },
        '-': { icon: X, color: 'bg-rose-600 hover:bg-rose-500 text-white', text: '✗' },
        'o': { icon: ClipboardList, color: 'bg-amber-500 hover:bg-amber-400 text-white', text: 'O' },
    };

    if (!status) {
        return (
            <>
                <Button size="icon" variant="ghost" className="h-10 w-10 border border-slate-200 bg-white text-slate-400 hover:bg-slate-100 hover:text-slate-700 print-hide" onClick={onClick}>
                    <ChevronsUpDown className="h-5 w-5" />
                </Button>
                <span className="print-show">-</span>
            </>
        );
    }
    
    const Icon = statusMap[status].icon;
    
    return (
        <>
            <Button size="icon" variant="default" className={cn("h-10 w-10 shadow-sm print-hide", statusMap[status].color)} onClick={onClick}>
                <Icon className="h-6 w-6" />
            </Button>
            <span className="print-show font-bold">{statusMap[status].text}</span>
        </>
    )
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
            <DialogContent className="max-w-xl bg-white border-slate-200 text-slate-900">
                <DialogHeader>
                    <div className="flex items-center justify-between pr-6">
                        <DialogTitle className="text-xl font-bold">Sütunları (Kriterleri) Düzenle</DialogTitle>
                        <Badge variant="outline" className="bg-indigo-50 text-indigo-700 border-indigo-200 text-xs">
                            {localColumns.length} Kriter
                        </Badge>
                    </div>
                </DialogHeader>

                <div className="py-2 space-y-4 max-h-[65vh] overflow-y-auto pr-1">
                    <div className="flex flex-wrap items-center justify-between gap-2">
                        <div className="flex items-center gap-2">
                            <Button 
                                size="sm" 
                                variant="outline" 
                                onClick={() => setIsBulkOpen(prev => !prev)} 
                                className={cn(
                                    "h-8 text-xs font-bold transition-all",
                                    isBulkOpen 
                                        ? "bg-emerald-600 text-white border-emerald-500" 
                                        : "border-emerald-200 text-emerald-700 bg-emerald-50/70 hover:bg-emerald-100"
                                )}
                            >
                                <ListPlus className="w-3.5 h-3.5 mr-1.5" /> 
                                {isBulkOpen ? "Paneli Kapat" : "Toplu Kriter Ekle"}
                            </Button>
                            <Button variant="outline" size="sm" onClick={handleAddColumn} className="border-indigo-200 bg-indigo-50/70 text-indigo-700 hover:bg-indigo-100 h-8 text-xs font-bold">
                                <PlusCircle className="mr-1.5 h-3.5 w-3.5"/> Tek Sütun
                            </Button>
                        </div>

                        {localColumns.length > 0 && (
                            <Button 
                                size="sm" 
                                variant="ghost" 
                                onClick={() => setLocalColumns([])} 
                                className="h-8 text-xs text-slate-500 hover:text-rose-600 hover:bg-rose-50"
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
                            <div key={col.id} className="flex items-center gap-2 bg-slate-50 p-2 rounded-lg border border-slate-200 hover:border-indigo-300 transition-all group">
                                <div className="flex flex-col -space-y-1 shrink-0">
                                    <button
                                        type="button"
                                        onClick={() => handleMoveColumn(idx, 'up')}
                                        disabled={idx === 0}
                                        className="p-1 text-slate-500 hover:text-slate-900 disabled:opacity-20 cursor-pointer disabled:cursor-not-allowed transition-colors"
                                        title="Yukarı Taşı"
                                    >
                                        <ChevronUp className="w-3.5 h-3.5" />
                                    </button>
                                    <button
                                        type="button"
                                        onClick={() => handleMoveColumn(idx, 'down')}
                                        disabled={idx === localColumns.length - 1}
                                        className="p-1 text-slate-500 hover:text-slate-900 disabled:opacity-20 cursor-pointer disabled:cursor-not-allowed transition-colors"
                                        title="Aşağı Taşı"
                                    >
                                        <ChevronDown className="w-3.5 h-3.5" />
                                    </button>
                                </div>
                                <div className="bg-white border border-slate-200 w-6 h-6 rounded flex items-center justify-center text-[10px] font-bold text-slate-600 shrink-0">
                                    {idx + 1}
                                </div>
                                <Input 
                                    value={col.name} 
                                    onChange={(e) => handleColumnNameChange(col.id, e.target.value)} 
                                    className="bg-white border-slate-200 text-slate-900 h-9 text-sm flex-1 min-w-0"
                                />
                                <Button size="icon" variant="ghost" onClick={() => handleRemoveColumn(col.id)} className="text-slate-400 hover:text-rose-600 shrink-0 h-8 w-8">
                                    <Trash2 className="h-4 w-4 text-rose-500"/>
                                </Button>
                            </div>
                        ))}
                    </div>
                </div>

                <DialogFooter className="border-t border-slate-200 pt-4">
                    <DialogClose asChild><Button variant="outline" className="text-slate-700">İptal</Button></DialogClose>
                    <Button onClick={() => onSave(localColumns)} disabled={isSaving} className="bg-emerald-600 hover:bg-emerald-500 text-white shadow-sm">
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
                        <Badge variant="outline" className="bg-amber-50 text-amber-700 border-amber-300">
                            Kaydedilmemiş değişiklik var
                        </Badge>
                    )}
                    {type === 'unit' && (
                        <Button variant="outline" size="sm" onClick={() => setIsAssignDialogOpen(true)} className="bg-indigo-600 hover:bg-indigo-500 text-white border-indigo-600">
                            <Send className="mr-1.5 h-4 w-4" /> Ödev Ata
                        </Button>
                    )}
                    
                    {(scale.type === 'checklist' || scale.type === 'points' || scale.type === 'tally') && type !== 'unit' && (
                        <Button variant="outline" size="sm" onClick={() => setIsColumnEditorOpen(true)} className="border-slate-200 text-slate-700 hover:bg-slate-100 bg-white">
                            <Settings className="mr-1.5 h-4 w-4" /> Sütunlar
                        </Button>
                    )}
                    
                    <Button variant="outline" onClick={printPage} size="sm" className="border-indigo-200 text-indigo-700 hover:bg-indigo-50 bg-white">
                        <Printer className="mr-1.5 h-4 w-4" /> Yazdır
                    </Button>

                    {scale.type === 'checklist' && (
                        <Button 
                            onClick={() => setIsLiveTestOpen(true)} 
                            size="sm" 
                            className="bg-teal-600 hover:bg-teal-500 text-white font-bold shadow-sm"
                        >
                            <Sparkles className="mr-1.5 h-4 w-4" /> Canlı Test Modu
                        </Button>
                    )}

                    <Button onClick={handleSave} disabled={isSaving} size="sm" className="bg-emerald-600 hover:bg-emerald-500 text-white font-bold shadow-sm">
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

            <div className="space-y-6">
                {/* Özet & Oturum Kartları */}
                <div className="grid grid-cols-1 md:grid-cols-3 gap-6 print-hide">
                    <Card className="md:col-span-2 bg-white/95 border-slate-200 shadow-sm overflow-hidden">
                        <CardHeader className="pb-4 space-y-3">
                            <div className="flex flex-wrap items-center justify-between gap-3">
                                <div className="flex items-center gap-3 flex-wrap">
                                    <Badge className="bg-indigo-50 text-indigo-700 border border-indigo-200 hover:bg-indigo-100">
                                        {scale.type === 'tally' ? 'Çetele' : scale.type === 'checklist' ? 'Kontrol Listesi' : 'Puanlı Ölçek'}
                                    </Badge>
                                    {classOverallAverage !== null && (
                                        <span className="flex items-center gap-2 text-sm text-slate-700">
                                            <TrendingUp className="h-4 w-4 text-emerald-600"/>
                                            Sınıf Ortalaması:
                                            <Badge className={cn("font-bold", getScoreColorClass(classOverallAverage))}>
                                                {classOverallAverage}{scale.type !== 'points' ? '%' : ''}
                                            </Badge>
                                        </span>
                                    )}
                                </div>
                                <div className="relative w-full sm:w-64">
                                    <Search className="absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4 text-slate-400" />
                                    <Input
                                        value={studentSearch}
                                        onChange={(e) => setStudentSearch(e.target.value)}
                                        placeholder="Öğrenci ara..."
                                        className="pl-9 h-9 bg-slate-50 border-slate-200 text-slate-900"
                                    />
                                </div>
                            </div>
                        </CardHeader>
                    </Card>

                    <Card className="bg-indigo-50/70 border border-indigo-200 shadow-sm p-4 flex flex-col">
                        <div className="flex items-center justify-between mb-3">
                            <Label className="text-xs font-black text-indigo-700 uppercase tracking-widest flex items-center gap-2">
                                <History className="w-4 h-4"/> Değerlendirmeler
                            </Label>
                            <Button size="icon" variant="ghost" onClick={handleAddSession} className="h-7 w-7 rounded-full bg-indigo-100 text-indigo-700 hover:bg-indigo-600 hover:text-white" title="Yeni Ekle">
                                <Plus className="h-4 w-4"/>
                            </Button>
                        </div>
                        
                        <div className="flex flex-wrap gap-2">
                            {availableSessions.map(session => (
                                <button
                                    key={session}
                                    onClick={() => setActiveSessionId(session)}
                                    className={cn(
                                        "h-10 w-10 rounded-xl font-black transition-all border shadow-sm",
                                        activeSessionId === session 
                                            ? "bg-indigo-600 border-indigo-600 text-white scale-105" 
                                            : "bg-white border-slate-200 text-slate-600 hover:border-indigo-300 hover:text-indigo-700"
                                    )}
                                >
                                    {session}
                                </button>
                            ))}
                            <button 
                                onClick={handleAddSession}
                                className="h-10 w-10 rounded-xl font-black border-2 border-dashed border-indigo-300 text-indigo-600 flex items-center justify-center hover:bg-indigo-100 hover:border-indigo-500 transition-all"
                            >
                                <Plus className="h-5 w-5"/>
                            </button>
                        </div>
                        <p className="text-[11px] text-indigo-700/70 mt-3 text-center">Düzenlemek istediğiniz oturuma tıklayın.</p>
                    </Card>
                </div>
                
                {/* TABLO ALANI */}
                <Card className="bg-white border-slate-200 shadow-sm overflow-hidden rounded-2xl card-wrapper">
                    <CardHeader className="bg-slate-50/90 border-b border-slate-200 py-3 px-4 sm:px-6 flex flex-wrap flex-row items-center justify-between gap-3 print-hide">
                         <div className="flex flex-wrap items-center gap-3">
                            <span className="text-sm font-black text-indigo-700">{activeSessionId}. Değerlendirme Oturumu</span>
                            <div className="flex items-center gap-1 bg-white px-2 py-0.5 rounded-xl border border-slate-200 text-xs">
                                <span className="text-[10px] text-slate-500 font-bold mr-1">Yazı:</span>
                                <button
                                    type="button"
                                    onClick={() => setHeaderZoom('normal')}
                                    className={cn("px-2 py-0.5 rounded text-[11px] font-bold transition-all", headerZoom === 'normal' ? "bg-indigo-600 text-white" : "text-slate-500 hover:text-slate-900")}
                                    title="Normal Boyut"
                                >
                                    A
                                </button>
                                <button
                                    type="button"
                                    onClick={() => setHeaderZoom('large')}
                                    className={cn("px-2 py-0.5 rounded text-xs font-bold transition-all", headerZoom === 'large' ? "bg-indigo-600 text-white" : "text-slate-500 hover:text-slate-900")}
                                    title="Büyük Boyut"
                                >
                                    A+
                                </button>
                                <button
                                    type="button"
                                    onClick={() => setHeaderZoom('huge')}
                                    className={cn("px-2 py-0.5 rounded text-sm font-black transition-all", headerZoom === 'huge' ? "bg-indigo-600 text-white" : "text-slate-500 hover:text-slate-900")}
                                    title="Çok Büyük"
                                >
                                    A++
                                </button>
                            </div>
                         </div>
                         <div className="text-[11px] text-slate-500 font-semibold">Değişikliklerden sonra "Kaydet" butonuna basın.</div>
                    </CardHeader>
                    
                    <CardContent className="p-0 card-wrapper">
                        <div className="relative max-h-[75vh] overflow-auto bg-white table-wrapper">
                            <h2 className="print-show text-2xl font-bold mb-4 text-left">{scaleTitleClean} - {scaleSubtitle}</h2>

                            {filteredStudents.length > 0 ? (
                                <table className="w-full border-separate border-spacing-0 text-left scale-print-table">
                                    <thead>
                                        <tr>
                                            <th className="scale-name-col sticky top-0 left-0 z-[60] bg-slate-100 text-slate-700 font-bold text-sm px-4 py-2.5 border-b border-r border-slate-200 min-w-[200px]">
                                                Öğrenci
                                            </th>
                                            
                                            {(scale.type === 'checklist' || scale.type === 'points') && (
                                                (scale.columns || []).map((col, colIdx, arr) => {
                                                    const isColArabic = isArabicText(col.name);
                                                    return (
                                                        <th key={col.id} className={cn(
                                                            "scale-crit-col sticky top-0 z-[50] bg-slate-100 text-center text-slate-700 font-medium px-2 py-2 border-b border-r border-slate-200 group/th",
                                                            isColArabic ? "min-w-[70px] w-24" : "min-w-[90px] w-28"
                                                        )}>
                                                            <div className="flex flex-col items-center justify-center gap-1">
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
                                                                    <div className="flex items-center justify-center gap-0.5 print-hide">
                                                                        <button
                                                                            type="button"
                                                                            onClick={(e) => {
                                                                                e.stopPropagation();
                                                                                handleShiftColumn(colIdx, 'left');
                                                                            }}
                                                                            disabled={colIdx === 0}
                                                                            className="w-5 h-5 rounded flex items-center justify-center text-slate-500 hover:text-slate-900 hover:bg-slate-200 disabled:opacity-20 disabled:pointer-events-none cursor-pointer transition-all"
                                                                            title="Sola Taşı"
                                                                        >
                                                                            <ChevronLeft className="w-3.5 h-3.5" />
                                                                        </button>
                                                                        <span className="text-[9px] font-bold text-slate-500 min-w-3 text-center">{colIdx + 1}</span>
                                                                        <button
                                                                            type="button"
                                                                            onClick={(e) => {
                                                                                e.stopPropagation();
                                                                                handleShiftColumn(colIdx, 'right');
                                                                            }}
                                                                            disabled={colIdx === arr.length - 1}
                                                                            className="w-5 h-5 rounded flex items-center justify-center text-slate-500 hover:text-slate-900 hover:bg-slate-200 disabled:opacity-20 disabled:pointer-events-none cursor-pointer transition-all"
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
                                                    <th className="scale-tally-col sticky top-0 z-[50] bg-slate-100 text-center text-emerald-700 px-2 py-2 text-sm border-b border-r border-slate-200 w-20">ARTI +</th>
                                                    <th className="scale-tally-col sticky top-0 z-[50] bg-slate-100 text-center text-rose-700 px-2 py-2 text-sm border-b border-r border-slate-200 w-20">EKSİ -</th>
                                                </>
                                            )}

                                            <th className="scale-score-col sticky top-0 z-[50] bg-slate-100 text-center text-emerald-700 font-black px-2 py-2 text-sm border-b border-r border-slate-200 w-20">
                                                {scale.type === 'points' ? 'OTURUM' : scale.type === 'tally' ? 'NET' : 'BAŞARI'}
                                            </th>
                                            <th className="scale-score-col sticky top-0 z-[50] bg-slate-100 text-center text-indigo-700 font-black px-2 py-2 text-sm border-b border-r border-slate-200 w-20">
                                                GENEL
                                            </th>
                                            <th className="scale-note-col sticky top-0 z-[50] bg-slate-100 text-slate-700 px-4 py-2 text-sm border-b border-slate-200 min-w-[200px]">
                                                Notlar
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
                                                <tr key={student.uid} className="hover:bg-slate-50/80 transition-colors group">
                                                    
                                                    <td className="scale-name-col sticky left-0 z-[40] bg-white border-b border-r border-slate-200 px-4 py-2 group-hover:bg-slate-50 transition-colors">
                                                        <div className="flex items-center gap-3">
                                                            <UserAvatar user={student} className="h-9 w-9 border border-slate-200 print-hide" />
                                                            <div className="flex flex-col min-w-0">
                                                                <span className="font-bold text-sm sm:text-base text-slate-900 truncate print-text-black print-name-text">{student.displayName}</span>
                                                                <div className="flex items-center gap-2 mt-0.5 print-hide">
                                                                    <span className="text-[10px] text-slate-500 font-mono">{student.class}</span>
                                                                    {studentAvg !== null && (
                                                                        <Badge className={cn("text-xs font-black px-2 py-0 border-0", getScoreColorClass(studentAvg))}>
                                                                            Not: {studentAvg}{scale.type !== 'points' ? '%' : ''}
                                                                        </Badge>
                                                                    )}
                                                                </div>
                                                            </div>
                                                        </div>
                                                    </td>
                                                    
                                                    {scale.type === 'checklist' && (
                                                        (scale.columns || []).map(col => (
                                                            <td key={col.id} className="text-center p-2 border-b border-r border-slate-100 bg-transparent">
                                                                <StatusButton
                                                                    status={sessionData.statuses?.[col.id] || null}
                                                                    onClick={() => handleChecklistChange(student.uid, col.id)}
                                                                />
                                                            </td>
                                                        ))
                                                    )}

                                                    {scale.type === 'points' && (
                                                         (scale.columns || []).map(col => (
                                                            <td key={col.id} className="text-center p-2 border-b border-r border-slate-100 bg-transparent">
                                                                <Input 
                                                                    type="number"
                                                                    min="0"
                                                                    value={sessionData.values?.[col.id] ?? ""}
                                                                    onChange={(e) => handlePointsChange(student.uid, col.id, parseInt(e.target.value) || 0)}
                                                                    className="w-20 mx-auto bg-white border-slate-200 text-center font-black text-base text-indigo-700 h-10 focus:ring-2 focus:ring-indigo-500 placeholder:text-slate-300"
                                                                    placeholder="-"
                                                                />
                                                            </td>
                                                        ))
                                                    )}

                                                    {scale.type === 'tally' && (
                                                        <>
                                                            <td className="text-center p-2 border-b border-r border-slate-100 bg-transparent">
                                                                <div className="flex items-center justify-center gap-1 bg-emerald-50 border border-emerald-200 p-1 rounded-lg print-wrapper">
                                                                    <Button size="icon" variant="ghost" className="h-8 w-8 text-emerald-700 print-hide" onClick={() => handleTallyChange(student.uid, 'plus', Math.max(0, (sessionData.plus || 0) - 1))}><Minus className="h-4 w-4"/></Button>
                                                                    <span className="font-black text-lg text-emerald-700 w-6 print-text-black">{sessionData.plus || 0}</span>
                                                                    <Button size="icon" variant="ghost" className="h-8 w-8 text-emerald-700 print-hide" onClick={() => handleTallyChange(student.uid, 'plus', (sessionData.plus || 0) + 1)}><Plus className="h-4 w-4"/></Button>
                                                                </div>
                                                            </td>
                                                            <td className="text-center p-2 border-b border-r border-slate-100 bg-transparent">
                                                                <div className="flex items-center justify-center gap-1 bg-rose-50 border border-rose-200 p-1 rounded-lg print-wrapper">
                                                                    <Button size="icon" variant="ghost" className="h-8 w-8 text-rose-700 print-hide" onClick={() => handleTallyChange(student.uid, 'minus', Math.max(0, (sessionData.minus || 0) - 1))}><Minus className="h-4 w-4"/></Button>
                                                                    <span className="font-black text-lg text-rose-700 w-6 print-text-black">{sessionData.minus || 0}</span>
                                                                    <Button size="icon" variant="ghost" className="h-8 w-8 text-rose-700 print-hide" onClick={() => handleTallyChange(student.uid, 'minus', (sessionData.minus || 0) + 1)}><Plus className="h-4 w-4"/></Button>
                                                                </div>
                                                            </td>
                                                        </>
                                                    )}
                                                    
                                                    <td className="scale-score-col text-center p-2 bg-slate-50/70 border-b border-r border-slate-200 font-bold">
                                                        {scale.type === 'points' ? (
                                                            <span className="text-xl font-black text-indigo-600 print-score-text">{currentSessionTotal}</span>
                                                        ) : scale.type === 'checklist' ? (
                                                            <span className={cn("text-base font-black print-score-text", currentSessionChecklistPct !== null ? "text-emerald-600" : "text-slate-400")}>
                                                                {currentSessionChecklistPct !== null ? `%${currentSessionChecklistPct}` : '-'}
                                                            </span>
                                                        ) : (
                                                            <span className={cn("text-lg font-black print-score-text", (currentTallyNet ?? 0) >= 0 ? "text-emerald-600" : "text-rose-600")}>
                                                                {currentTallyNet !== null && (sessionData.plus || sessionData.minus) ? (currentTallyNet > 0 ? `+${currentTallyNet}` : currentTallyNet) : '-'}
                                                            </span>
                                                        )}
                                                    </td>
                                                    
                                                    <td className="scale-score-col text-center p-2 bg-slate-50/90 border-b border-r border-slate-200">
                                                        <div className="flex flex-col items-center">
                                                            <span className={cn("text-xl font-black transition-colors print-score-text", studentAvg !== null ? "text-indigo-600" : "text-slate-400")}>
                                                                {studentAvg !== null ? `${studentAvg}${scale.type !== 'points' ? '%' : ''}` : "-"}
                                                            </span>
                                                            {studentAvg !== null && scale.type !== 'points' && (
                                                                <div className="w-16 h-1.5 bg-slate-200 rounded-full mt-1 overflow-hidden print-hide">
                                                                    <div className={cn("h-full transition-all", getScoreColorClass(studentAvg))} style={{ width: `${studentAvg}%` }} />
                                                                </div>
                                                            )}
                                                        </div>
                                                    </td>
                                                    
                                                    <td className="scale-note-col p-2 border-b border-slate-200">
                                                        <Input 
                                                            type="text" 
                                                            placeholder="Gözlem ve Notlar..." 
                                                            value={studentEntry.note || ''} 
                                                            onChange={e => handleNoteChange(student.uid, e.target.value)} 
                                                            className="bg-white border-slate-200 text-slate-900 h-10 text-sm focus:ring-indigo-500"
                                                        />
                                                    </td>
                                                </tr>
                                            )
                                        })}
                                    </tbody>
                                </table>
                            ) : (
                                <p className="text-center h-24 text-slate-500 flex items-center justify-center font-medium text-base">Öğrenci bulunamadı.</p>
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
                    <DialogContent className="max-w-2xl bg-white border-slate-200 text-slate-900">
                        <DialogHeader>
                            <DialogTitle className="text-xl font-bold text-indigo-700">Ödev Olarak Ata</DialogTitle>
                            <DialogDescription className="text-slate-500">
                                "{unit?.title}" ünitesindeki soruları seçtiğiniz öğrencilere ödev olarak atayın.
                            </DialogDescription>
                        </DialogHeader>
                        
                        <div className="py-4 space-y-4">
                            <div className="space-y-2">
                                <Label htmlFor="assignment-title" className="text-slate-700">Ödev Başlığı</Label>
                                <Input id="assignment-title" value={assignmentTitle} onChange={e => setAssignmentTitle(e.target.value)} placeholder={`${unit?.title} Ödevi`} className="bg-white border-slate-200 text-slate-900"/>
                            </div>
                            
                            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                                <div className="space-y-2">
                                    <Label className="text-slate-700">Öğrenciler ({selectedStudentUids.size})</Label>
                                    <ScrollArea className="h-48 border border-slate-200 rounded-md bg-slate-50/70 p-2">
                                        <div className="flex items-center space-x-2 p-1.5 border-b border-slate-200 bg-white rounded-sm">
                                            <Checkbox 
                                                id="assign-all-students"
                                                checked={selectedStudentUids.size === students.length && students.length > 0}
                                                onCheckedChange={(checked) => {
                                                    if (checked) setSelectedStudentUids(new Set(students.map(s => s.uid)))
                                                    else setSelectedStudentUids(new Set())
                                                }}
                                                className="border-slate-300 data-[state=checked]:bg-emerald-600 data-[state=checked]:border-emerald-600"
                                            />
                                            <label htmlFor="assign-all-students" className="text-sm font-bold text-slate-900 cursor-pointer">Tümünü Seç</label>
                                        </div>
                                        <div className="space-y-1 pt-1">
                                            {students.map(student => (
                                                <div key={student.uid} className="flex items-center space-x-2 p-1 hover:bg-slate-100 rounded">
                                                    <Checkbox id={`assign-student-${student.uid}`} checked={selectedStudentUids.has(student.uid)} onCheckedChange={() => setSelectedStudentUids(prev => { const newSet = new Set(prev); if (newSet.has(student.uid)) newSet.delete(student.uid); else newSet.add(student.uid); return newSet; })} className="border-slate-300 data-[state=checked]:bg-emerald-600 data-[state=checked]:border-emerald-600"/>
                                                    <label htmlFor={`assign-student-${student.uid}`} className="text-sm text-slate-700 cursor-pointer">{student.displayName}</label>
                                                </div>
                                            ))}
                                        </div>
                                    </ScrollArea>
                                </div>
                                <div className="space-y-2">
                                    <Label className="text-slate-700">Son Teslim Tarihi</Label>
                                    <Popover>
                                        <PopoverTrigger asChild>
                                            <Button variant="outline" className={cn("w-full justify-start text-left font-normal h-10 bg-white border-slate-200 text-slate-900 hover:bg-slate-50", !assignmentDueDate && "text-slate-400")}>
                                                <CalendarIcon className="mr-2 h-4 w-4 text-rose-500" />
                                                {assignmentDueDate ? format(assignmentDueDate, "PPP", { locale: tr }) : <span>Tarih seçin</span>}
                                            </Button>
                                        </PopoverTrigger>
                                        <PopoverContent className="w-auto p-0 bg-white border-slate-200 text-slate-900"><Calendar mode="single" selected={assignmentDueDate} onSelect={setAssignmentDueDate} initialFocus /></PopoverContent>
                                    </Popover>
                                </div>
                            </div>
                        </div>
                        
                        <DialogFooter className="border-t border-slate-200 pt-4">
                            <DialogClose asChild><Button variant="outline" className="text-slate-700">İptal</Button></DialogClose>
                            <Button onClick={handleCreateAssignment} disabled={isSaving || selectedStudentUids.size === 0} className="bg-emerald-600 hover:bg-emerald-500 text-white shadow-sm">
                                {isSaving ? <Loader2 className="mr-2 h-4 w-4 animate-spin" /> : <Send className="mr-2 h-4 w-4" />} Ödevi Ata
                            </Button>
                        </DialogFooter>
                    </DialogContent>
                </Dialog>
            </div>
        </TeacherShell>
    );
}