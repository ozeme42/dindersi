'use client';

import { useState, useEffect, useMemo, useCallback } from 'react';
import { useForm, Controller } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';
import { z } from 'zod';
import Link from 'next/link';
import { useRouter } from 'next/navigation';

// UI Imports
import { Card, CardContent, CardDescription, CardHeader, CardTitle, CardFooter } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select';
import { Accordion, AccordionContent, AccordionItem, AccordionTrigger } from '@/components/ui/accordion';
import {
    AlertDialog, AlertDialogAction, AlertDialogCancel, AlertDialogContent, 
    AlertDialogDescription, AlertDialogFooter, AlertDialogHeader, 
    AlertDialogTitle as RadixAlertDialogTitle, AlertDialogTrigger
} from '@/components/ui/alert-dialog';
import { Alert, AlertTitle, AlertDescription } from "@/components/ui/alert";
import { Progress } from '@/components/ui/progress';
import { Badge } from '@/components/ui/badge';
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogFooter, DialogClose, DialogDescription } from '@/components/ui/dialog';
import { ScrollArea } from '@/components/ui/scroll-area';
import { Textarea } from '@/components/ui/textarea';

// Lucide Icons
import { 
    Loader2, Scale as ScaleIcon, BookOpen, ListChecks, PlusCircle, Trash2, 
    AlertTriangle, FolderOpen, UserCheck, Filter, Trophy, BarChart3, Home, UserCog,
    Sparkles, ClipboardList, Check, Settings, FileEdit, X, Plus, GripVertical,
    Save, ChevronUp, ChevronDown, ListPlus, ChevronRight, ChevronLeft, ArrowRight
} from 'lucide-react';

// Firebase and Actions
import { useToast } from '@/hooks/use-toast';
import { collection, getDocs, query, orderBy, where } from 'firebase/firestore';
import { db } from '@/lib/firebase';
import { useAuth } from '@/context/auth-context';
import { createScale, getTeacherScales, deleteScale, getBranchScaleScores, type BranchScore, getScaleTemplates, saveScaleTemplate, deleteScaleTemplate } from './actions';
import { type ScaleTemplate } from '@/lib/scale-templates';

// Types and Utils
import type { EvaluationScale, SchoolClass, Course, Unit } from '@/lib/types';
import { cn } from '@/lib/utils';
import { TeacherShell } from '@/components/teacher-shell';

export const dynamic = 'force-dynamic';

type EnrichedCourse = Course & { units: Unit[] };
type EnrichedClass = SchoolClass & { courses: EnrichedCourse[] };

const createScaleSchema = z.object({
    name: z.string().min(3, { message: "Ölçek adı en az 3 karakter olmalıdır." }),
    type: z.enum(['tally', 'checklist', 'points']),
    templateId: z.string().optional(),
});

type CreateScaleFormValues = z.infer<typeof createScaleSchema>;

// --- HATA BİLEŞENİ ---
function ErrorWithLink({ message }: { message: string }) {
    const urlRegex = /(https?:\/\/[^\s]+)/g;
    const parts = message.split(urlRegex);

    return (
        <Alert variant="destructive" className="whitespace-pre-wrap bg-rose-50 border-rose-200 text-rose-800">
            <AlertTriangle className="h-4 w-4" />
            <AlertTitle>Hata!</AlertTitle>
            <AlertDescription className="text-rose-700">
                {parts.map((part, index) => 
                    urlRegex.test(part) ? 
                    <a key={index} href={part} target="_blank" rel="noopener noreferrer" className="underline font-bold break-all">{part}</a> : 
                    <span key={index}>{part}</span>
                )}
            </AlertDescription>
        </Alert>
    );
}

// --- ŞUBE BAŞARI SIRALAMASI KARTI ---
function BranchLeaderboardCard({ branchScores, isLoading }: { branchScores: BranchScore[], isLoading: boolean }) {
    return (
        <Card className="bg-white/95 border-slate-200 shadow-sm overflow-hidden rounded-2xl">
            <CardHeader className="bg-indigo-50/70 border-b border-indigo-100">
                <CardTitle className="text-slate-900 flex items-center gap-2 text-lg">
                    <Trophy className="h-5 w-5 text-amber-500"/> Şube Başarı Ligi
                </CardTitle>
                <CardDescription className="text-slate-500 text-xs">Kontrol listesi bazlı genel şube başarıları.</CardDescription>
            </CardHeader>
            <CardContent className="p-0">
                {isLoading ? (
                    <div className="p-8 flex justify-center"><Loader2 className="h-6 w-6 animate-spin text-indigo-600"/></div>
                ) : branchScores.length > 0 ? (
                    <div className="divide-y divide-slate-100">
                        {branchScores.map((branch, index) => (
                            <div key={branch.branchName} className="p-4 flex items-center gap-4 hover:bg-slate-50 transition-colors">
                                <div className="w-8 h-8 rounded-full flex items-center justify-center bg-slate-100 border border-slate-200 text-xs font-black text-slate-600">
                                    {index + 1}
                                </div>
                                <div className="flex-1 min-w-0">
                                    <div className="flex justify-between mb-1">
                                        <span className="font-bold text-slate-800 text-sm truncate">{branch.branchName}</span>
                                        <span className="font-black text-emerald-600 text-sm">%{branch.averageSuccess}</span>
                                    </div>
                                    <Progress value={branch.averageSuccess} className="h-1.5 bg-slate-200" indicatorClassName="bg-emerald-500" />
                                </div>
                            </div>
                        ))}
                    </div>
                ) : (
                    <p className="p-8 text-center text-slate-500 text-sm">Henüz veri toplanmadı.</p>
                )}
            </CardContent>
        </Card>
    );
}

// --- ŞABLON EDİTÖRÜ DİYALOG BİLEŞENİ ---
function TemplateManagerDialog({
    isOpen,
    onOpenChange,
    templates,
    onSave,
    onDelete,
    isSaving
}: {
    isOpen: boolean;
    onOpenChange: (open: boolean) => void;
    templates: ScaleTemplate[];
    onSave: (template: Partial<ScaleTemplate>) => Promise<void>;
    onDelete: (id: string) => Promise<void>;
    isSaving: boolean;
}) {
    const [editingTemplate, setEditingTemplate] = useState<Partial<ScaleTemplate> | null>(null);
    const [isBulkCriteriaOpen, setIsBulkCriteriaOpen] = useState(false);
    const [bulkCriteriaText, setBulkCriteriaText] = useState('');
    const [replaceExistingCriteria, setReplaceExistingCriteria] = useState(false);

    const handleAdd = () => {
        setEditingTemplate({
            id: `temp-${Date.now()}`,
            name: '',
            description: '',
            type: 'checklist',
            columns: [{ id: `col_${Date.now()}`, name: 'Kriter 1', type: 'status' }]
        });
        setIsBulkCriteriaOpen(false);
        setBulkCriteriaText('');
    };

    const handleEdit = (t: ScaleTemplate) => {
        setEditingTemplate(JSON.parse(JSON.stringify(t)));
        setIsBulkCriteriaOpen(false);
        setBulkCriteriaText('');
    };

    const handleColumnChange = (colId: string, name: string) => {
        if (!editingTemplate) return;
        setEditingTemplate({
            ...editingTemplate,
            columns: editingTemplate.columns?.map(c => c.id === colId ? { ...c, name } : c)
        });
    };

    const addColumn = () => {
        if (!editingTemplate) return;
        setEditingTemplate({
            ...editingTemplate,
            columns: [
                ...(editingTemplate.columns || []),
                { id: `col_${Date.now()}`, name: `Kriter ${(editingTemplate.columns?.length || 0) + 1}`, type: editingTemplate.type === 'points' ? 'number' : 'status' }
            ]
        });
    };

    const removeColumn = (id: string) => {
        if (!editingTemplate) return;
        setEditingTemplate({
            ...editingTemplate,
            columns: editingTemplate.columns?.filter(c => c.id !== id)
        });
    };

    const moveColumn = (index: number, direction: 'up' | 'down') => {
        if (!editingTemplate || !editingTemplate.columns) return;
        const targetIndex = direction === 'up' ? index - 1 : index + 1;
        if (targetIndex < 0 || targetIndex >= editingTemplate.columns.length) return;

        const newCols = [...editingTemplate.columns];
        const [movedCol] = newCols.splice(index, 1);
        newCols.splice(targetIndex, 0, movedCol);

        setEditingTemplate({
            ...editingTemplate,
            columns: newCols
        });
    };

    const detectedCriteria = useMemo(() => {
        return bulkCriteriaText
            .split('\n')
            .map(l => l.trim().replace(/^[\d\-\*\•\.\)]+\s*/, ''))
            .filter(l => l.length > 0);
    }, [bulkCriteriaText]);

    const handleApplyBulkCriteria = () => {
        if (!editingTemplate || detectedCriteria.length === 0) return;
        const colType = editingTemplate.type === 'points' ? 'number' : 'status';
        const baseTimestamp = Date.now();
        const newCols = detectedCriteria.map((name, idx) => ({
            id: `col_${baseTimestamp}_${idx}`,
            name,
            type: colType as 'status' | 'number'
        }));

        setEditingTemplate({
            ...editingTemplate,
            columns: replaceExistingCriteria
                ? newCols
                : [...(editingTemplate.columns || []), ...newCols]
        });
        setBulkCriteriaText('');
        setIsBulkCriteriaOpen(false);
    };

    return (
        <Dialog open={isOpen} onOpenChange={onOpenChange}>
            <DialogContent className="max-w-4xl bg-white border-slate-200 text-slate-900 h-[85vh] flex flex-col p-0 overflow-hidden">
                <DialogHeader className="p-6 border-b border-slate-200 bg-slate-50/80">
                    <DialogTitle className="text-2xl font-black flex items-center gap-3 text-slate-900">
                        <Settings className="w-6 h-6 text-indigo-600" />
                        Şablon Yönetimi
                    </DialogTitle>
                    <DialogDescription className="text-slate-500">
                        Hazır ölçek listesini buradan düzenleyebilir veya yeni şablonlar ekleyebilirsiniz.
                    </DialogDescription>
                </DialogHeader>

                <div className="flex-1 overflow-hidden flex flex-col md:flex-row">
                    {/* SOL: LİSTE */}
                    <div className="w-full md:w-80 border-b md:border-b-0 md:border-r border-slate-200 flex flex-col bg-slate-50/50">
                        <div className="p-4 border-b border-slate-200 flex justify-between items-center">
                            <span className="text-xs font-bold text-slate-500 uppercase tracking-widest">Kayıtlı Şablonlar</span>
                            <Button size="icon" variant="ghost" onClick={handleAdd} className="h-7 w-7 bg-indigo-50 text-indigo-600 hover:bg-indigo-600 hover:text-white">
                                <Plus className="w-4 h-4" />
                            </Button>
                        </div>
                        <ScrollArea className="flex-1 max-h-48 md:max-h-none">
                            <div className="p-2 space-y-1">
                                {templates.map(t => (
                                    <button
                                        key={t.id}
                                        onClick={() => handleEdit(t)}
                                        className={cn(
                                            "w-full text-left p-3 rounded-xl transition-all border",
                                            editingTemplate?.id === t.id 
                                                ? "bg-indigo-50 border-indigo-200 text-indigo-900" 
                                                : "bg-transparent border-transparent text-slate-600 hover:bg-slate-100 hover:text-slate-900"
                                        )}
                                    >
                                        <p className="font-bold text-sm truncate">{t.name}</p>
                                        <p className="text-[10px] opacity-70 uppercase">{t.type === 'points' ? 'Puanlı' : 'Kontrol'}</p>
                                    </button>
                                ))}
                            </div>
                        </ScrollArea>
                    </div>

                    {/* SAĞ: EDİTÖR */}
                    <div className="flex-1 overflow-y-auto p-6 bg-white">
                        {editingTemplate ? (
                            <div className="space-y-6 animate-in fade-in duration-300">
                                <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                                    <div className="space-y-2">
                                        <Label className="text-slate-600 text-xs uppercase font-bold">Şablon Adı</Label>
                                        <Input 
                                            value={editingTemplate.name} 
                                            onChange={e => setEditingTemplate({...editingTemplate, name: e.target.value})} 
                                            className="bg-white border-slate-200 text-slate-900 h-11"
                                            placeholder="Örn: Namaz Takibi"
                                        />
                                    </div>
                                    <div className="space-y-2">
                                        <Label className="text-slate-600 text-xs uppercase font-bold">Ölçek Tipi</Label>
                                        <Select 
                                            value={editingTemplate.type} 
                                            onValueChange={(v: any) => {
                                                const newCols = editingTemplate.columns?.map(c => ({...c, type: v === 'points' ? 'number' : 'status'}));
                                                setEditingTemplate({...editingTemplate, type: v, columns: newCols as any});
                                            }}
                                        >
                                            <SelectTrigger className="bg-white border-slate-200 text-slate-900 h-11"><SelectValue /></SelectTrigger>
                                            <SelectContent className="bg-white border-slate-200 text-slate-900">
                                                <SelectItem value="checklist">Kontrol Listesi</SelectItem>
                                                <SelectItem value="points">Puanlı Ölçek</SelectItem>
                                                <SelectItem value="tally">Çetele</SelectItem>
                                            </SelectContent>
                                        </Select>
                                    </div>
                                </div>

                                <div className="space-y-2">
                                    <Label className="text-slate-600 text-xs uppercase font-bold">Açıklama</Label>
                                    <Input 
                                        value={editingTemplate.description} 
                                        onChange={e => setEditingTemplate({...editingTemplate, description: e.target.value})} 
                                        className="bg-white border-slate-200 text-slate-900 h-11"
                                        placeholder="Kısa açıklama..."
                                    />
                                </div>

                                <div className="space-y-4 pt-4 border-t border-slate-100">
                                    <div className="flex flex-wrap items-center justify-between gap-2">
                                        <div className="flex items-center gap-2">
                                            <Label className="text-indigo-700 font-black uppercase tracking-wider text-xs">Sütunlar (Kriterler)</Label>
                                            <Badge variant="outline" className="bg-indigo-50 text-indigo-700 border-indigo-200 text-[10px] px-2 py-0.5">
                                                {editingTemplate.columns?.length || 0} Kriter
                                            </Badge>
                                        </div>
                                        <div className="flex flex-wrap items-center gap-2">
                                            <Button 
                                                size="sm" 
                                                variant="outline" 
                                                onClick={() => setIsBulkCriteriaOpen(prev => !prev)} 
                                                className={cn(
                                                    "h-8 text-xs font-bold transition-all",
                                                    isBulkCriteriaOpen 
                                                        ? "bg-emerald-600 text-white border-emerald-500 hover:bg-emerald-500" 
                                                        : "border-emerald-200 text-emerald-700 bg-emerald-50/70 hover:bg-emerald-100"
                                                )}
                                            >
                                                <ListPlus className="w-3.5 h-3.5 mr-1.5" /> 
                                                {isBulkCriteriaOpen ? "Paneli Kapat" : "Toplu Kriter Ekle"}
                                            </Button>
                                            <Button size="sm" variant="outline" onClick={addColumn} className="border-indigo-200 text-indigo-700 bg-indigo-50/70 hover:bg-indigo-100 h-8 text-xs font-bold">
                                                <Plus className="w-3 h-3 mr-1" /> Tek Kriter
                                            </Button>
                                            {(editingTemplate.columns?.length || 0) > 0 && (
                                                <Button 
                                                    size="sm" 
                                                    variant="ghost" 
                                                    onClick={() => setEditingTemplate({ ...editingTemplate, columns: [] })} 
                                                    className="h-8 text-xs text-slate-500 hover:text-rose-600 hover:bg-rose-50 px-2"
                                                    title="Tüm Kriterleri Temizle"
                                                >
                                                    <Trash2 className="w-3.5 h-3.5" />
                                                </Button>
                                            )}
                                        </div>
                                    </div>

                                    {/* TOPLU KRİTER EKLEME PANELİ */}
                                    {isBulkCriteriaOpen && (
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
                                                value={bulkCriteriaText}
                                                onChange={(e) => setBulkCriteriaText(e.target.value)}
                                                placeholder={"Her satıra bir kriter gelecek şekilde yapıştırın:\nÖrn:\nDerse zamanında ve hazırlıklı gelme\nDers araç gereçlerini getirme\nÖdev ve görevleri eksiksiz yapma\nEtkinliklere aktif katılım sağlama"}
                                                rows={6}
                                                className="bg-white border-slate-200 text-slate-900 text-xs placeholder:text-slate-400 focus-visible:ring-emerald-500/40 leading-relaxed font-mono"
                                            />

                                            <div className="flex flex-wrap items-center justify-between gap-3 pt-1">
                                                <label className="flex items-center gap-2 text-xs text-slate-700 cursor-pointer select-none">
                                                    <input 
                                                        type="checkbox"
                                                        checked={replaceExistingCriteria}
                                                        onChange={(e) => setReplaceExistingCriteria(e.target.checked)}
                                                        className="rounded border-slate-300 text-emerald-600 focus:ring-emerald-500/20 h-4 w-4"
                                                    />
                                                    <span>Mevcut kriterleri temizle (üzerine yaz)</span>
                                                </label>

                                                <div className="flex items-center gap-2">
                                                    <Button 
                                                        size="sm" 
                                                        variant="ghost" 
                                                        onClick={() => { setBulkCriteriaText(''); setIsBulkCriteriaOpen(false); }}
                                                        className="h-8 text-xs text-slate-600 hover:text-slate-900"
                                                    >
                                                        Vazgeç
                                                    </Button>
                                                    <Button 
                                                        size="sm" 
                                                        onClick={handleApplyBulkCriteria}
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
                                    
                                    <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
                                        {editingTemplate.columns?.map((col, idx) => (
                                            <div key={col.id} className="flex items-center gap-1.5 bg-slate-50 p-2 rounded-xl border border-slate-200 hover:border-indigo-300 transition-all group">
                                                <div className="flex flex-col -space-y-1 shrink-0">
                                                    <button
                                                        type="button"
                                                        onClick={() => moveColumn(idx, 'up')}
                                                        disabled={idx === 0}
                                                        className="p-1 text-slate-500 hover:text-slate-900 disabled:opacity-20 cursor-pointer disabled:cursor-not-allowed transition-colors"
                                                        title="Yukarı Taşı"
                                                    >
                                                        <ChevronUp className="w-3.5 h-3.5" />
                                                    </button>
                                                    <button
                                                        type="button"
                                                        onClick={() => moveColumn(idx, 'down')}
                                                        disabled={idx === (editingTemplate.columns?.length || 0) - 1}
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
                                                    onChange={e => handleColumnChange(col.id, e.target.value)} 
                                                    className="bg-transparent border-0 h-8 text-sm focus-visible:ring-0 p-1 flex-1 min-w-0 text-slate-900"
                                                    placeholder="Sütun adı..."
                                                />
                                                <Button size="icon" variant="ghost" onClick={() => removeColumn(col.id)} className="h-7 w-7 text-slate-400 hover:text-rose-600 shrink-0">
                                                    <Trash2 className="w-3.5 h-3.5" />
                                                </Button>
                                            </div>
                                        ))}
                                    </div>
                                </div>

                                <div className="pt-8 flex items-center justify-between border-t border-slate-100">
                                    <AlertDialog>
                                        <AlertDialogTrigger asChild>
                                            <Button variant="ghost" className="text-rose-600 hover:bg-rose-50 h-10 px-4">
                                                <Trash2 className="w-4 h-4 mr-2" /> Şablonu Sil
                                            </Button>
                                        </AlertDialogTrigger>
                                        <AlertDialogContent className="bg-white border-slate-200 text-slate-900">
                                            <AlertDialogHeader>
                                                <RadixAlertDialogTitle>Emin misiniz?</RadixAlertDialogTitle>
                                                <AlertDialogDescription className="text-slate-600">Bu şablon kalıcı olarak silinecektir.</AlertDialogDescription>
                                            </AlertDialogHeader>
                                            <AlertDialogFooter>
                                                <AlertDialogCancel>İptal</AlertDialogCancel>
                                                <AlertDialogAction onClick={() => { onDelete(editingTemplate.id!); setEditingTemplate(null); }} className="bg-red-600 hover:bg-red-500 text-white">Evet, Sil</AlertDialogAction>
                                            </AlertDialogFooter>
                                        </AlertDialogContent>
                                    </AlertDialog>

                                    <Button onClick={() => onSave(editingTemplate)} disabled={isSaving} className="bg-emerald-600 hover:bg-emerald-500 text-white font-bold h-11 px-8">
                                        {isSaving && <Loader2 className="w-4 h-4 animate-spin mr-2" />}
                                        <Save className="w-4 h-4 mr-2" /> Şablonu Kaydet
                                    </Button>
                                </div>
                            </div>
                        ) : (
                            <div className="h-full flex flex-col items-center justify-center text-center text-slate-500 space-y-4">
                                <Settings className="w-16 h-16 opacity-20" />
                                <p className="text-lg">Düzenlemek için bir şablon seçin veya yeni bir tane oluşturun.</p>
                                <Button variant="outline" onClick={handleAdd} className="border-slate-200 text-slate-700">
                                    <PlusCircle className="mr-2 h-4 w-4" /> Yeni Şablon Ekle
                                </Button>
                            </div>
                        )}
                    </div>
                </div>

                <DialogFooter className="p-4 bg-slate-50 border-t border-slate-200">
                    <DialogClose asChild><Button variant="outline" className="text-slate-700">Kapat</Button></DialogClose>
                </DialogFooter>
            </DialogContent>
        </Dialog>
    );
}

// --- CREATE SCALE FORM ---
function CreateScaleForm({ onSave, isSaving, selectedClass, selectedBranch, selectedCourseId, templates, onManageTemplates, isSuperAdmin }: {
    onSave: (data: Omit<CreateScaleFormValues, 'branch'> & { generatedName: string, courseId: string, columns: any[] }) => void;
    isSaving: boolean;
    selectedClass: SchoolClass | undefined;
    selectedBranch: string;
    selectedCourseId: string;
    templates: ScaleTemplate[];
    onManageTemplates: () => void;
    isSuperAdmin: boolean;
}) {
    const { handleSubmit, control, watch, formState: { errors }, reset, setValue } = useForm<CreateScaleFormValues>({
        resolver: zodResolver(createScaleSchema),
        defaultValues: {
            name: '',
            type: 'checklist',
            templateId: 'none'
        }
    });

    const selectedTemplateId = watch('templateId');
    const scaleType = watch('type');

    const [formColumns, setFormColumns] = useState<any[]>(() => [
        { id: `col_${Date.now()}`, name: 'Kriter 1', type: 'status' }
    ]);
    const [isBulkOpen, setIsBulkOpen] = useState(false);
    const [bulkText, setBulkText] = useState('');
    const [replaceExisting, setReplaceExisting] = useState(false);

    // Şablon seçildiğinde form alanlarını ve sütunları güncelle
    useEffect(() => {
        if (selectedTemplateId && selectedTemplateId !== 'none') {
            const template = templates.find(t => t.id === selectedTemplateId);
            if (template) {
                setValue('name', template.name.split(' (')[0]);
                setValue('type', template.type);
                setFormColumns(JSON.parse(JSON.stringify(template.columns || [])));
            }
        } else {
            setFormColumns([{ id: `col_${Date.now()}`, name: 'Kriter 1', type: scaleType === 'points' ? 'number' : 'status' }]);
        }
    }, [selectedTemplateId, setValue, templates]);

    // Ölçek tipi değiştiğinde sütun tiplerini senkronize et
    useEffect(() => {
        setFormColumns(prev => prev.map(c => ({
            ...c,
            type: scaleType === 'points' ? 'number' : 'status'
        })));
    }, [scaleType]);

    const handleMoveColumn = (index: number, direction: 'up' | 'down') => {
        const targetIndex = direction === 'up' ? index - 1 : index + 1;
        if (targetIndex < 0 || targetIndex >= formColumns.length) return;
        const newCols = [...formColumns];
        const [movedCol] = newCols.splice(index, 1);
        newCols.splice(targetIndex, 0, movedCol);
        setFormColumns(newCols);
    };

    const handleColumnNameChange = (id: string, newName: string) => {
        setFormColumns(prev => prev.map(c => c.id === id ? { ...c, name: newName } : c));
    };

    const handleAddColumn = () => {
        setFormColumns(prev => [
            ...prev,
            { id: `col_${Date.now()}_${prev.length + 1}`, name: `Kriter ${prev.length + 1}`, type: scaleType === 'points' ? 'number' : 'status' }
        ]);
    };

    const handleRemoveColumn = (id: string) => {
        setFormColumns(prev => prev.filter(c => c.id !== id));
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
            type: colType as 'status' | 'number'
        }));

        setFormColumns(prev => replaceExisting ? newCols : [...prev, ...newCols]);
        setBulkText('');
        setIsBulkOpen(false);
    };

    const onSubmit = (data: CreateScaleFormValues) => {
        if (!selectedClass || !selectedCourseId) return;
        
        const finalColumns = formColumns.length > 0 
            ? formColumns 
            : [{ id: `col_${Date.now()}`, name: 'Kriter 1', type: data.type === 'points' ? 'number' : 'status' }];

        const generatedName = `${data.name} (${selectedClass.name} - ${selectedBranch})`;
        onSave({ ...data, generatedName, courseId: selectedCourseId, columns: finalColumns });
        reset();
        setFormColumns([{ id: `col_${Date.now()}`, name: 'Kriter 1', type: 'status' }]);
    };

    return (
        <form onSubmit={handleSubmit(onSubmit)} className="p-4 space-y-6 rounded-xl bg-slate-50/80 border border-slate-200">
            
            <div className="space-y-4">
                <div className="space-y-1">
                    <div className="flex items-center justify-between mb-1">
                        <Label className="text-indigo-700 text-xs font-bold uppercase flex items-center gap-2">
                            <Sparkles className="w-3 h-3"/> Hazır Şablon Seç (Önerilen)
                        </Label>
                        {isSuperAdmin && (
                            <Button type="button" variant="ghost" size="sm" onClick={onManageTemplates} className="h-6 text-[10px] text-slate-600 hover:text-indigo-700 hover:bg-indigo-50">
                                <Settings className="w-3 h-3 mr-1" /> Şablonları Yönet
                            </Button>
                        )}
                    </div>
                    <Controller
                        name="templateId"
                        control={control}
                        render={({ field }) => (
                            <Select onValueChange={field.onChange} value={field.value}>
                                <SelectTrigger className="bg-white border-slate-200 text-slate-900 h-12">
                                    <SelectValue placeholder="Bir şablon seçin veya kendiniz oluşturun" />
                                </SelectTrigger>
                                <SelectContent className="bg-white border-slate-200 text-slate-900">
                                    <SelectItem value="none">Şablon Kullanma (Boş Ölçek)</SelectItem>
                                    {templates.map(t => (
                                        <SelectItem key={t.id} value={t.id}>
                                            <div className="flex flex-col text-left">
                                                <span className="font-bold">{t.name}</span>
                                                <span className="text-[10px] text-slate-500">{t.description}</span>
                                            </div>
                                        </SelectItem>
                                    ))}
                                </SelectContent>
                            </Select>
                        )}
                    />
                </div>

                <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                    <div className="space-y-1">
                        <Label htmlFor="scale-name" className="text-slate-700">Ölçek Adı</Label>
                        <Controller
                            name="name"
                            control={control}
                            render={({ field }) => <Input id="scale-name" {...field} placeholder="Örn: Namaz Çetelesi" className="bg-white border-slate-200 text-slate-900 h-10" />}
                        />
                        {errors.name && <p className="text-xs text-rose-600">{errors.name.message}</p>}
                    </div>
                     <div className="space-y-1">
                        <Label className="text-slate-700">Ölçek Tipi</Label>
                        <Controller
                            name="type"
                            control={control}
                            render={({ field }) => (
                                <Select onValueChange={field.onChange} value={field.value} disabled={selectedTemplateId !== 'none'}>
                                    <SelectTrigger className="bg-white border-slate-200 text-slate-900 h-10"><SelectValue/></SelectTrigger>
                                    <SelectContent className="bg-white border-slate-200 text-slate-900">
                                        <SelectItem value="tally">Çetele (+/-)</SelectItem>
                                        <SelectItem value="checklist">Kontrol Listesi (Başarı Oranlı)</SelectItem>
                                        <SelectItem value="points">Puanlı Ölçek (Sayısal Giriş)</SelectItem>
                                    </SelectContent>
                                </Select>
                            )}
                        />
                    </div>
                </div>

                {/* SÜTUNLAR / KRİTERLER LİSTESİ VE SIRALAMA */}
                <div className="space-y-3 pt-3 border-t border-slate-200">
                    <div className="flex flex-wrap items-center justify-between gap-2">
                        <div className="flex items-center gap-2">
                            <Label className="text-indigo-700 text-xs font-bold uppercase flex items-center gap-1.5">
                                <ListChecks className="w-3.5 h-3.5" /> Sütunlar / Kriterler ({formColumns.length})
                            </Label>
                            <span className="text-[10px] text-slate-500 font-medium hidden sm:inline">
                                (Oklarla sırasını değiştirebilirsiniz)
                            </span>
                        </div>
                        <div className="flex flex-wrap items-center gap-2">
                            <Button 
                                type="button"
                                size="sm" 
                                variant="outline" 
                                onClick={() => setIsBulkOpen(prev => !prev)} 
                                className={cn(
                                    "h-7 text-xs font-bold transition-all",
                                    isBulkOpen 
                                        ? "bg-emerald-600 text-white border-emerald-500 hover:bg-emerald-500" 
                                        : "border-emerald-200 text-emerald-700 bg-emerald-50/70 hover:bg-emerald-100"
                                )}
                            >
                                <ListPlus className="w-3.5 h-3.5 mr-1" /> 
                                {isBulkOpen ? "Paneli Kapat" : "Toplu Kriter Ekle"}
                            </Button>
                            <Button 
                                type="button"
                                size="sm" 
                                variant="outline" 
                                onClick={handleAddColumn} 
                                className="border-indigo-200 text-indigo-700 bg-indigo-50/70 hover:bg-indigo-100 h-7 text-xs font-bold"
                            >
                                <Plus className="w-3 h-3 mr-1" /> Tek Sütun
                            </Button>
                            {formColumns.length > 0 && (
                                <Button 
                                    type="button"
                                    size="sm" 
                                    variant="ghost" 
                                    onClick={() => setFormColumns([])} 
                                    className="h-7 text-xs text-slate-500 hover:text-rose-600 hover:bg-rose-50 px-2"
                                    title="Tüm Kriterleri Temizle"
                                >
                                    <Trash2 className="w-3 h-3" />
                                </Button>
                            )}
                        </div>
                    </div>

                    {/* Toplu Kriter Girişi */}
                    {isBulkOpen && (
                        <div className="p-3 rounded-xl bg-white border border-emerald-200 space-y-2 animate-in fade-in duration-200">
                            <div className="flex items-center justify-between text-xs">
                                <span className="text-emerald-700 font-bold">Toplu Kriter Girişi (Her satıra bir kriter)</span>
                                <span className="text-slate-500 font-mono">{detectedCriteria.length} kriter algılandı</span>
                            </div>
                            <Textarea
                                value={bulkText}
                                onChange={e => setBulkText(e.target.value)}
                                placeholder="Örn:&#10;Derse zamanında gelme&#10;Ders araç gereçlerini getirme&#10;Etkinliklere aktif katılım"
                                rows={4}
                                className="bg-slate-50 border-slate-200 text-slate-900 text-xs font-mono"
                            />
                            <div className="flex items-center justify-between pt-1">
                                <label className="flex items-center gap-2 text-xs text-slate-700 cursor-pointer">
                                    <input
                                        type="checkbox"
                                        checked={replaceExisting}
                                        onChange={e => setReplaceExisting(e.target.checked)}
                                        className="rounded border-slate-300 text-emerald-600 h-3.5 w-3.5"
                                    />
                                    <span>Mevcutları temizle</span>
                                </label>
                                <div className="flex gap-2">
                                    <Button type="button" size="sm" variant="ghost" onClick={() => { setBulkText(''); setIsBulkOpen(false); }} className="h-7 text-xs text-slate-600">Vazgeç</Button>
                                    <Button type="button" size="sm" onClick={handleApplyBulk} disabled={detectedCriteria.length === 0} className="h-7 text-xs bg-emerald-600 hover:bg-emerald-500 text-white font-bold">
                                        Ekle ({detectedCriteria.length})
                                    </Button>
                                </div>
                            </div>
                        </div>
                    )}

                    {/* Sütun Listesi Kartları ve Sıralama Butonları */}
                    <div className="grid grid-cols-1 md:grid-cols-2 gap-2 max-h-64 overflow-y-auto pr-1">
                        {formColumns.map((col, idx) => (
                            <div key={col.id} className="flex items-center gap-1.5 bg-white p-2 rounded-xl border border-slate-200 hover:border-indigo-300 transition-all group">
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
                                        disabled={idx === formColumns.length - 1}
                                        className="p-1 text-slate-500 hover:text-slate-900 disabled:opacity-20 cursor-pointer disabled:cursor-not-allowed transition-colors"
                                        title="Aşağı Taşı"
                                    >
                                        <ChevronDown className="w-3.5 h-3.5" />
                                    </button>
                                </div>
                                <div className="bg-slate-100 w-6 h-6 rounded flex items-center justify-center text-[10px] font-bold text-slate-600 shrink-0">
                                    {idx + 1}
                                </div>
                                <Input
                                    value={col.name}
                                    onChange={e => handleColumnNameChange(col.id, e.target.value)}
                                    className="bg-transparent border-0 h-8 text-sm focus-visible:ring-0 p-1 flex-1 min-w-0 text-slate-900"
                                    placeholder="Sütun adı..."
                                />
                                <Button
                                    type="button"
                                    size="icon"
                                    variant="ghost"
                                    onClick={() => handleRemoveColumn(col.id)}
                                    className="h-7 w-7 text-slate-400 hover:text-rose-600 shrink-0"
                                >
                                    <Trash2 className="w-3.5 h-3.5" />
                                </Button>
                            </div>
                        ))}
                    </div>
                </div>
            </div>

            <div className="flex justify-end pt-4 border-t border-slate-200">
                <Button type="submit" disabled={isSaving || !selectedCourseId || !watch('name') || formColumns.length === 0} className="bg-indigo-600 hover:bg-indigo-500 text-white font-bold shadow-sm px-8 h-11">
                    {isSaving && <Loader2 className="h-4 w-4 animate-spin mr-2"/>}
                    <Check className="h-4 w-4 mr-2"/> Ölçeği Hemen Oluştur
                </Button>
            </div>
        </form>
    );
}

// --- ANA SAYFA ---
export default function ScalesPage() {
    const { user } = useAuth();
    const { toast } = useToast();
    const router = useRouter();
    
    // Veri State'leri
    const [unitBasedData, setUnitBasedData] = useState<EnrichedClass[]>([]);
    const [manualScales, setManualScales] = useState<EvaluationScale[]>([]);
    const [allCourses, setAllCourses] = useState<Course[]>([]);
    const [allClasses, setAllClasses] = useState<SchoolClass[]>([]);
    const [templates, setTemplates] = useState<ScaleTemplate[]>([]);
    
    // UI State'leri
    const [isLoading, setIsLoading] = useState(true);
    const [isSaving, setIsSaving] = useState(false);
    const [fetchError, setFetchError] = useState<string | null>(null);
    const [isCreateAccordionOpen, setIsCreateAccordionOpen] = useState(false);
    const [isTemplateManagerOpen, setIsTemplateManagerOpen] = useState(false);
    
    // Seçim State'leri
    const [selectedClassId, setSelectedClassId] = useState<string>('');
    const [selectedBranch, setSelectedBranch] = useState<string>('');
    const [selectedCourseId, setSelectedCourseId] = useState<string>('');
    
    // İstatistik State'i
    const [branchScores, setBranchScores] = useState<BranchScore[]>([]);
    const [isLoadingScores, setIsLoadingScores] = useState(true);

    const selectedClass = useMemo(() => allClasses.find(c => c.id === selectedClassId), [allClasses, selectedClassId]);

    // Verileri Çek
    const fetchData = useCallback(async () => {
        if (!user) return;
        setIsLoading(true);
        setFetchError(null);
        try {
            const [scalesResult, classesSnap, coursesSnap, templatesData] = await Promise.all([
                getTeacherScales(user.uid),
                getDocs(query(collection(db, 'classes'), orderBy('name'))),
                getDocs(query(collection(db, 'courses'), orderBy('title'))),
                getScaleTemplates()
            ]);

            if(scalesResult.success && scalesResult.data) {
                 setManualScales(scalesResult.data);
            } else if (scalesResult.error) {
                 setFetchError(scalesResult.error);
                 setManualScales([]);
            }

            const classes = classesSnap.docs.map(doc => ({ id: doc.id, ...doc.data() } as SchoolClass));
            const courses = coursesSnap.docs.map(doc => ({ id: doc.id, ...doc.data() } as Course));
            setAllClasses(classes);
            setAllCourses(courses);
            setTemplates(templatesData);
            
            const enrichedClasses: EnrichedClass[] = await Promise.all(classes.map(async (cls) => {
                 const coursesForClass = courses.filter(course => course.classId === cls.id || !course.classId);

                 const enrichedCourses = await Promise.all(coursesForClass.map(async course => {
                     const unitsSnapshot = await getDocs(query(collection(db, `courses/${course.id}/units`)));
                     const units = unitsSnapshot.docs.map(doc => ({ id: doc.id, ...doc.data() } as Unit));
                     units.sort((a,b) => (a.title || '').localeCompare(b.title || '', 'tr', { numeric: true }));
                     return { ...course, units };
                 }));

                return { ...cls, courses: enrichedCourses };
            }));

            setUnitBasedData(enrichedClasses);

        } catch (error) {
            console.error("Error fetching scales data:", error);
            setFetchError("Ölçek verileri alınırken bir sorun oluştu.");
        }
        setIsLoading(false);
    }, [user]);

    // Şube Skorlarını Çek
    useEffect(() => {
        const fetchBranchScores = async () => {
            setIsLoadingScores(true);
            const scores = await getBranchScaleScores();
            setBranchScores(scores);
            setIsLoadingScores(false);
        };
        fetchBranchScores();
    }, []);

    useEffect(() => {
        if(user) {
            fetchData();
        }
    }, [user, fetchData]);
    
     const handleDeleteScale = async (scaleId: string) => {
        const result = await deleteScale(scaleId);
        if (result.success) {
            toast({ title: "Başarılı!", description: "Ölçek ve tüm girişleri silindi." });
            await fetchData();
        } else {
            toast({ title: "Hata", description: result.error, variant: "destructive" });
        }
    };
    
    const handleCreateScale = async (data: Omit<CreateScaleFormValues, 'branch'> & { generatedName: string, courseId: string, columns: any[] }) => {
        if (!user) return;
        setIsSaving(true);
        
        const dataToSave = {
            name: data.generatedName,
            type: data.type,
            teacherId: user.uid,
            classId: selectedClassId,
            courseId: data.courseId,
            columns: data.columns || [],
        };
        
        const result = await createScale(dataToSave as any);
        if (result.success) {
            toast({ title: "Başarılı", description: "Yeni ölçek oluşturuldu." });
            await fetchData();
            setIsCreateAccordionOpen(false);
        } else {
             toast({ title: "Hata", description: result.error, variant: "destructive"});
        }
        setIsSaving(false);
    };

    const handleSaveTemplate = async (template: Partial<ScaleTemplate>) => {
        setIsSaving(true);
        const result = await saveScaleTemplate(template);
        if (result.success) {
            toast({ title: "Başarılı", description: "Şablon güncellendi." });
            const updated = await getScaleTemplates();
            setTemplates(updated);
        } else {
            toast({ title: "Hata", description: result.error, variant: "destructive" });
        }
        setIsSaving(false);
    }

    const handleDeleteTemplate = async (id: string) => {
        const result = await deleteScaleTemplate(id);
        if (result.success) {
            toast({ title: "Silindi" });
            const updated = await getScaleTemplates();
            setTemplates(updated);
        } else {
            toast({ title: "Hata", description: result.error, variant: "destructive" });
        }
    }

    const filteredUnitData = useMemo(() => {
        if (!selectedClass) return [];
        const classData = unitBasedData.find(c => c.id === selectedClassId);
        if (!classData) return [];

        const courses = classData.courses.map(course => ({
            ...course,
            units: course.units
        }));
        
        return [{...classData, courses }];

    }, [unitBasedData, selectedClassId, selectedClass]);
    
    const filteredManualScales = useMemo(() => {
        if (!selectedClassId) return manualScales;
        const className = selectedClass?.name;
        if (!className) return [];
    
        return manualScales.filter(scale => {
            const scaleClassNameMatch = scale.name.match(/\(([^)]+)\)/);
            if (!scaleClassNameMatch) return false;
            const scaleFullName = scaleClassNameMatch[1];
            const [scaleBaseClass, scaleBranch] = scaleFullName.split(' - ');
    
            if (scaleBaseClass !== className) {
                return false;
            }
            if (selectedBranch === 'all' || !selectedBranch) {
                return true; 
            }
            return scaleBranch === selectedBranch;
        });
    }, [manualScales, selectedClassId, selectedBranch, selectedClass]);


    const coursesForManualCreation = useMemo(() => {
        if (!selectedClass) return [];
         return allCourses.filter(c => c.classId === selectedClassId || !c.classId);
    }, [allCourses, selectedClass, selectedClassId]);
    
    if (isLoading) {
        return (
            <TeacherShell title="Değerlendirme Ölçekleri" subtitle="Yükleniyor..." icon={<ScaleIcon className="h-6 w-6 text-indigo-600" />}>
                <div className="flex justify-center items-center h-[50vh]">
                    <Loader2 className="h-12 w-12 animate-spin text-indigo-600" />
                </div>
            </TeacherShell>
        );
    }
    
    return (
        <TeacherShell
            title="Değerlendirme Ölçekleri"
            subtitle="Sınıf içi performans takibi, Kur'an harf okuma ve canlı değerlendirme merkezi."
            icon={<ScaleIcon className="h-6 w-6 text-indigo-600" />}
            rightActions={
                <div className="flex flex-wrap items-center gap-2">
                    <Button asChild size="sm" className="bg-emerald-600 hover:bg-emerald-500 text-white rounded-xl font-bold shadow-sm">
                        <Link href="/teacher/quran-tracker">
                            <BookOpen className="mr-1.5 h-4 w-4" /> Kur'an & Cüz Takibi
                        </Link>
                    </Button>
                    <Button asChild size="sm" className="bg-teal-600 hover:bg-teal-500 text-white rounded-xl font-bold shadow-sm">
                        <Link href="/elifba">
                            <Sparkles className="mr-1.5 h-4 w-4 text-amber-200" /> İnteraktif Elifba
                        </Link>
                    </Button>
                    <Button asChild size="sm" variant="outline" className="border-slate-200 text-slate-700 hover:bg-slate-50 bg-white rounded-xl font-semibold">
                        <Link href="/teacher/guest-students"><UserCog className="mr-1.5 h-4 w-4"/>Sanal Öğrenciler</Link>
                    </Button>
                    <Button 
                        size="sm"
                        onClick={() => setIsCreateAccordionOpen(!isCreateAccordionOpen)} 
                        className="bg-indigo-600 hover:bg-indigo-500 text-white font-bold shadow-sm rounded-xl"
                    >
                        <PlusCircle className="mr-1.5 h-4 w-4"/> Yeni Ölçek Oluştur
                    </Button>
                </div>
            }
        >
            <div className="space-y-8">
                <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
                    {/* SOL SÜTUN: Filtreler ve Analizler */}
                    <div className="lg:col-span-1 space-y-6">
                        {/* Filtre Kartı */}
                        <Card className="bg-white/95 border-slate-200 shadow-sm overflow-hidden rounded-2xl">
                            <CardHeader className="bg-indigo-50/70 border-b border-indigo-100 p-4">
                                <CardTitle className="text-slate-900 flex items-center gap-2 text-base font-black">
                                    <Filter className="h-4 w-4 text-indigo-600"/> Sınıf ve Şube Filtresi
                                </CardTitle>
                                <CardDescription className="text-slate-500 text-xs">Ölçekleri listelemek için seçim yapın</CardDescription>
                            </CardHeader>
                            <CardContent className="p-4 space-y-3">
                                <div className="space-y-1.5">
                                    <Label className="text-slate-700 text-xs font-bold">Sınıf</Label>
                                    <Select value={selectedClassId} onValueChange={(value) => { setSelectedClassId(value); setSelectedBranch(''); setSelectedCourseId('') }}>
                                        <SelectTrigger className="bg-white border-slate-200 text-slate-900 h-11 rounded-xl"><SelectValue placeholder="Sınıf Seçin..."/></SelectTrigger>
                                        <SelectContent className="bg-white border-slate-200 text-slate-900">
                                            {allClasses.map(c => <SelectItem key={c.id} value={c.id}>{c.name}</SelectItem>)}
                                        </SelectContent>
                                    </Select>
                                </div>
                                <div className="space-y-1.5">
                                    <Label className="text-slate-700 text-xs font-bold">Şube</Label>
                                    <Select value={selectedBranch} onValueChange={setSelectedBranch} disabled={!selectedClass}>
                                        <SelectTrigger className="bg-white border-slate-200 text-slate-900 h-11 rounded-xl"><SelectValue placeholder="Şube Seçin..." /></SelectTrigger>
                                        <SelectContent className="bg-white border-slate-200 text-slate-900">
                                            <SelectItem value="all">Tüm Şubeler</SelectItem>
                                            {selectedClass?.branches?.map(b => <SelectItem key={b} value={b}>{b}</SelectItem>)}
                                        </SelectContent>
                                    </Select>
                                </div>
                            </CardContent>
                        </Card>
                        
                        {/* Manuel Ölçek Oluşturma (Accordion) */}
                        <Card className="bg-white/95 border-slate-200 shadow-sm overflow-hidden rounded-2xl">
                            <Accordion type="single" value={isCreateAccordionOpen ? "create-scale" : ""} onValueChange={(value) => setIsCreateAccordionOpen(value === "create-scale")}>
                                <AccordionItem value="create-scale" className="border-b-0">
                                    <AccordionTrigger className="p-4 text-left hover:no-underline bg-slate-50/70 data-[state=open]:bg-indigo-50/70">
                                        <div className="flex items-center gap-3">
                                            <PlusCircle className="h-5 w-5 text-indigo-600"/>
                                            <span className="font-bold text-slate-900 text-base">Yeni Özel Ölçek Oluştur</span>
                                        </div>
                                    </AccordionTrigger>
                                    <AccordionContent className="px-5 pb-6 pt-4 space-y-4">
                                            {selectedBranch && selectedBranch !== 'all' ? (
                                                <>
                                                    <div className="space-y-1.5">
                                                        <Label className="text-slate-700 text-xs font-bold">Ders Seçimi</Label>
                                                        <Select onValueChange={setSelectedCourseId} value={selectedCourseId}>
                                                            <SelectTrigger className="bg-white border-slate-200 text-slate-900 h-10 rounded-xl"><SelectValue placeholder="Ders Seçin..."/></SelectTrigger>
                                                            <SelectContent className="bg-white border-slate-200 text-slate-900">
                                                                {coursesForManualCreation.map(c => <SelectItem key={c.id} value={c.id}>{c.title}</SelectItem>)}
                                                            </SelectContent>
                                                        </Select>
                                                    </div>
                                                    {selectedCourseId && <CreateScaleForm 
                                                        onSave={handleCreateScale}
                                                        isSaving={isSaving}
                                                        selectedClass={selectedClass}
                                                        selectedBranch={selectedBranch}
                                                        selectedCourseId={selectedCourseId}
                                                        templates={templates}
                                                        onManageTemplates={() => setIsTemplateManagerOpen(true)}
                                                        isSuperAdmin={user?.role === 'superadmin'}
                                                    />}
                                                </>
                                            ) : (
                                                <p className="text-slate-500 text-xs text-center p-4">Lütfen önce bir <strong>Sınıf</strong> ve <strong>Şube</strong> seçin.</p>
                                            )}
                                    </AccordionContent>
                                </AccordionItem>
                            </Accordion>
                        </Card>

                        {/* Analiz Kartı (Şube Sıralaması) */}
                        <div className="space-y-6">
                            <BranchLeaderboardCard branchScores={branchScores} isLoading={isLoadingScores} />
                        </div>
                    </div>

                    {/* SAĞ SÜTUN: Sonuçlar (Üniteler ve Manuel Ölçekler) */}
                    <div className="lg:col-span-2 space-y-8">
                        {fetchError && <ErrorWithLink message={fetchError} />}

                        {selectedBranch && selectedBranch !== 'all' ? (
                            <>
                                {/* Ünite Bazlı Kontrol Listeleri */}
                                <div className="space-y-4">
                                    <h3 className="text-lg font-black text-slate-900 flex items-center gap-2 border-b border-slate-200 pb-2.5">
                                        <ListChecks className="h-5 w-5 text-cyan-600"/> Ünite Bazlı Müfredat Ölçekleri
                                    </h3>
                                    
                                    {filteredUnitData.length > 0 && filteredUnitData[0].courses.length > 0 ? (
                                        <Accordion type="multiple" className="w-full space-y-3">
                                            {filteredUnitData[0].courses.map(course => (
                                                <AccordionItem key={course.id} value={course.id} className="border border-slate-200 rounded-2xl bg-white/95 overflow-hidden shadow-sm">
                                                    <AccordionTrigger className="p-4 text-base font-bold text-slate-900 hover:no-underline hover:bg-slate-50 transition-colors">
                                                        <div className="flex items-center gap-3">
                                                            <BookOpen className="h-5 w-5 text-cyan-600"/> {course.title}
                                                        </div>
                                                    </AccordionTrigger>
                                                    <AccordionContent className="p-4 bg-slate-50/70">
                                                        {course.units.length > 0 ? (
                                                            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                                                                {course.units.map(unit => (
                                                                    <Button key={unit.id} asChild variant="outline" className="h-20 text-base flex-col gap-1 border-slate-200 text-slate-900 hover:bg-indigo-50 hover:border-indigo-300 bg-white transition-all hover:-translate-y-0.5 rounded-xl">
                                                                        <Link href={`/teacher/scales/${unit.id}?type=unit&courseId=${course.id}&branch=${selectedBranch}`}>
                                                                            <ListChecks className="h-5 w-5 text-cyan-600"/>
                                                                            <span className="font-bold text-sm text-slate-800">{unit.title}</span>
                                                                        </Link>
                                                                    </Button>
                                                                ))}
                                                            </div>
                                                        ) : <p className="text-center text-xs text-slate-500 p-4">Bu derse ünite eklenmemiş.</p>}
                                                    </AccordionContent>
                                                </AccordionItem>
                                            ))}
                                        </Accordion>
                                    ) : <p className="text-slate-500 text-center p-8 text-xs">Bu şube için ders içeriği bulunamadı.</p>}
                                </div>

                                {/* Özel / Manuel Ölçekler Listesi */}
                                <div className="space-y-4">
                                    <div className="flex flex-wrap items-center justify-between gap-2 border-b border-slate-200 pb-2.5">
                                        <h3 className="text-lg font-black text-slate-900 flex items-center gap-2">
                                            <UserCheck className="h-5 w-5 text-purple-600"/> Özel Ölçekler ({filteredManualScales.length})
                                        </h3>
                                        <span className="text-xs text-slate-500">Kur'an, Ezber ve Sınıf İçi Listeler</span>
                                    </div>
                                    
                                    {filteredManualScales.length > 0 ? (
                                        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
                                            {filteredManualScales.map(scale => {
                                                const courseName = allCourses.find(c => c.id === scale.courseId)?.title || 'Bilinmeyen Ders';
                                                const columnCount = scale.columns?.length || 0;
                                                return (
                                                    <Card key={scale.id} className="bg-white/95 border-slate-200 hover:border-indigo-300 transition-all rounded-2xl shadow-sm flex flex-col justify-between group overflow-hidden">
                                                        <CardHeader className="p-4 pb-2">
                                                            <div className="flex items-start justify-between gap-2 mb-1">
                                                                <Badge className={cn(
                                                                    "text-[10px] font-bold px-2 py-0.5 rounded-lg border",
                                                                    scale.type === 'checklist' 
                                                                        ? "bg-emerald-50 text-emerald-700 border-emerald-200" 
                                                                        : scale.type === 'points'
                                                                        ? "bg-cyan-50 text-cyan-700 border-cyan-200"
                                                                        : "bg-amber-50 text-amber-700 border-amber-200"
                                                                )}>
                                                                    {scale.type === 'checklist' ? 'Kontrol Listesi' : scale.type === 'points' ? 'Puanlı Ölçek' : 'Çetele'}
                                                                </Badge>
                                                                {columnCount > 0 && (
                                                                    <span className="text-[10px] font-mono text-slate-600 bg-slate-100 px-2 py-0.5 rounded-md border border-slate-200">
                                                                        {columnCount} Kriter
                                                                    </span>
                                                                )}
                                                            </div>
                                                            <CardTitle className="text-base font-bold text-slate-900 group-hover:text-indigo-700 transition-colors pt-1 line-clamp-1">
                                                                {scale.name.split(' (')[0]}
                                                            </CardTitle>
                                                            <CardDescription className="text-xs text-slate-500 font-medium">
                                                                {courseName}
                                                            </CardDescription>
                                                        </CardHeader>
                                                        <CardFooter className="p-3 pt-2 flex items-center gap-2 border-t border-slate-100 bg-slate-50/60">
                                                            <Button asChild size="sm" className="bg-indigo-600 hover:bg-indigo-500 text-white flex-1 text-xs font-bold rounded-xl h-9 shadow-sm">
                                                                <Link href={`/teacher/scales/${scale.id}?type=manual`}>
                                                                    Değerlendirme <ChevronRight className="w-3.5 h-3.5 ml-1" />
                                                                </Link>
                                                            </Button>
                                                            <AlertDialog>
                                                                <AlertDialogTrigger asChild>
                                                                    <Button variant="ghost" size="icon" className="text-slate-400 hover:text-rose-600 hover:bg-rose-50 rounded-xl h-9 w-9">
                                                                        <Trash2 className="h-4 w-4"/>
                                                                    </Button>
                                                                </AlertDialogTrigger>
                                                                <AlertDialogContent className="bg-white border-slate-200 text-slate-900 rounded-2xl">
                                                                    <AlertDialogHeader>
                                                                        <RadixAlertDialogTitle className="text-rose-600">Ölçeği Sil</RadixAlertDialogTitle>
                                                                        <AlertDialogDescription className="text-slate-600">"{scale.name}" ölçeği ve tüm girişleri kalıcı olarak silinecektir.</AlertDialogDescription>
                                                                    </AlertDialogHeader>
                                                                    <AlertDialogFooter>
                                                                        <AlertDialogCancel>İptal</AlertDialogCancel>
                                                                        <AlertDialogAction onClick={() => handleDeleteScale(scale.id)} className="bg-red-600 hover:bg-red-500 text-white border-none rounded-xl">Evet, Sil</AlertDialogAction>
                                                                    </AlertDialogFooter>
                                                                </AlertDialogContent>
                                                            </AlertDialog>
                                                        </CardFooter>
                                                    </Card>
                                                );
                                            })}
                                        </div>
                                    ) : <p className="text-slate-500 text-center p-8 border-2 border-dashed border-slate-200 rounded-2xl text-xs bg-white/60">Bu şube için özel ölçek oluşturulmamış.</p>}
                                </div>
                            </>
                        ) : (
                             <div className="flex flex-col items-center justify-center h-full text-center text-slate-600 bg-white/80 rounded-3xl p-10 border border-dashed border-slate-300 shadow-sm">
                                 <div className="w-20 h-20 rounded-3xl bg-indigo-50 border border-indigo-200 flex items-center justify-center text-indigo-600 mb-5">
                                     <FolderOpen className="h-10 w-10 text-indigo-600" />
                                 </div>
                                 <h3 className="text-2xl font-black text-slate-900">Başlamak İçin Sınıf ve Şube Seçin</h3>
                                 <p className="mt-2 text-sm text-slate-500 max-w-md leading-relaxed">
                                     Ölçeklerinizi görüntülemek, yeni Kur'an veya ders ölçeği oluşturmak veya canlı değerlendirme başlatmak için soldaki menüden sınıf ve şube belirleyin.
                                 </p>
                                 <div className="flex flex-wrap items-center justify-center gap-3 mt-6 text-xs text-slate-600">
                                     <span className="bg-slate-100 px-3 py-1 rounded-full border border-slate-200 font-medium">1. Sınıfı Seçin</span>
                                     <span>→</span>
                                     <span className="bg-slate-100 px-3 py-1 rounded-full border border-slate-200 font-medium">2. Şubeyi Seçin</span>
                                     <span>→</span>
                                     <span className="bg-emerald-50 text-emerald-700 border border-emerald-200 px-3 py-1 rounded-full font-bold">3. Değerlendirin</span>
                                 </div>
                             </div>
                        )}
                    </div>
                </div>
            </div>

            <TemplateManagerDialog 
                isOpen={isTemplateManagerOpen}
                onOpenChange={setIsTemplateManagerOpen}
                templates={templates}
                onSave={handleSaveTemplate}
                onDelete={handleDeleteTemplate}
                isSaving={isSaving}
            />
        </TeacherShell>
    );
}
