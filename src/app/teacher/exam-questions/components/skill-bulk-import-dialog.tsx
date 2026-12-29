'use client';

import { useEffect, useMemo, useState } from 'react';
import type { Question, SchoolClass } from '@/lib/types';
import type { CenterCourse } from '../types';
import { STIMULUS_TYPE_OPTIONS } from '../types';
import { saveSkillQuestionsBulk } from '../actions';
import { useToast } from '@/hooks/use-toast';
import {
    Dialog,
    DialogContent,
    DialogDescription,
    DialogFooter,
    DialogHeader,
    DialogTitle,
} from '@/components/ui/dialog';
import { Button } from '@/components/ui/button';
import { Label } from '@/components/ui/label';
import { Textarea } from '@/components/ui/textarea';
import { Badge } from '@/components/ui/badge';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select';
import { ScrollArea } from '@/components/ui/scroll-area';
import {
    Upload,
    Loader2,
    Save,
    AlertCircle,
    GraduationCap,
    BookOpen,
    FileJson,
    CheckCircle2,
    ArrowLeft,
} from 'lucide-react';

type SkillBulkImportDialogProps = {
    open: boolean;
    onOpenChange: (open: boolean) => void;
    classes: SchoolClass[];
    courses: CenterCourse[];
    defaultClassId?: string;
    defaultCourseId?: string;
    onSaved: () => void;
};

const EXAMPLE_JSON = `[
  {
    "stimulusTitle": "Örnek Uyarıcı",
    "stimulusType": "Metin",
    "stimulusText": "Öğrencinin okuyup yorumlayacağı metin, senaryo veya tablo açıklaması...",
    "text": "Verilen metne göre aşağıdakilerden hangisine ulaşılabilir?",
    "options": ["A seçeneği", "B seçeneği", "C seçeneği", "D seçeneği"],
    "correctAnswer": "A seçeneği",
    "explanation": "Çözüm açıklaması...",
    "skillArea": "Okuma-Anlama",
    "difficulty": "Orta"
  }
]`;

function normalizeImported(raw: any, index: number): { ok: true; question: Partial<Question> } | { ok: false; error: string } {
    const stimulusText = String(raw?.stimulusText ?? raw?.passage ?? '').trim();
    const stimulusImageUrl = String(raw?.stimulusImageUrl ?? raw?.imageUrl ?? '').trim();
    const text = String(raw?.text ?? raw?.question ?? '').trim();
    const options = Array.isArray(raw?.options) ? raw.options.map((opt: any) => String(opt ?? '').trim()).filter(Boolean) : [];
    const correctAnswer = String(raw?.correctAnswer || '').trim();
    if (!stimulusText && !stimulusImageUrl) {
        return { ok: false, error: `${index + 1}. soru: stimulusText veya stimulusImageUrl zorunludur.` };
    }
    if (!text) return { ok: false, error: `${index + 1}. soru: text (soru kökü) boş olamaz.` };
    if (options.length < 2) return { ok: false, error: `${index + 1}. soru: en az iki options gerekli.` };
    if (!correctAnswer || !options.includes(correctAnswer)) {
        return { ok: false, error: `${index + 1}. soru: correctAnswer seçeneklerden biriyle birebir aynı olmalı.` };
    }
    const difficulty = raw?.difficulty === 'Kolay' || raw?.difficulty === 'Zor' ? raw.difficulty : 'Orta';
    const stimulusType = String(raw?.stimulusType || (stimulusImageUrl && !stimulusText ? 'Görsel' : 'Metin')).trim();
    return {
        ok: true,
        question: {
            text,
            type: 'Çoktan Seçmeli',
            difficulty,
            options,
            correctAnswer,
            explanation: String(raw?.explanation || '').trim(),
            skillArea: String(raw?.skillArea || 'Genel').trim() || 'Genel',
            stimulusType: STIMULUS_TYPE_OPTIONS.includes(stimulusType) ? stimulusType : 'Diğer',
            stimulusTitle: String(raw?.stimulusTitle || '').trim(),
            stimulusText,
            stimulusImageUrl,
            isSkillBased: true,
        },
    };
}

export function SkillBulkImportDialog({
    open,
    onOpenChange,
    classes,
    courses,
    defaultClassId,
    defaultCourseId,
    onSaved,
}: SkillBulkImportDialogProps) {
    const { toast } = useToast();
    const [step, setStep] = useState<'paste' | 'review'>('paste');
    const [jsonText, setJsonText] = useState('');
    const [parsedQuestions, setParsedQuestions] = useState<Partial<Question>[]>([]);
    const [classId, setClassId] = useState('none');
    const [courseId, setCourseId] = useState('none');
    const [error, setError] = useState<string | null>(null);
    const [isSaving, setIsSaving] = useState(false);

    useEffect(() => {
        if (!open) return;
        setStep('paste');
        setJsonText('');
        setParsedQuestions([]);
        setError(null);
        setIsSaving(false);
        setClassId(defaultClassId && defaultClassId !== 'all' ? defaultClassId : 'none');
        setCourseId(defaultCourseId && defaultCourseId !== 'all' ? defaultCourseId : 'none');
    }, [open, defaultClassId, defaultCourseId]);

    const filteredCourses = useMemo(() => {
        if (classId === 'none') return courses;
        return courses.filter(c => c.classId === classId);
    }, [classId, courses]);

    const handleParse = () => {
        setError(null);
        try {
            const trimmed = jsonText.trim();
            if (!trimmed) {
                setError('Lütfen JSON içeriğini yapıştırın.');
                return;
            }
            const parsed = JSON.parse(trimmed);
            const list = Array.isArray(parsed) ? parsed : Array.isArray(parsed?.questions) ? parsed.questions : null;
            if (!Array.isArray(list) || list.length === 0) {
                setError('JSON bir soru dizisi veya { "questions": [...] } biçiminde olmalıdır.');
                return;
            }
            if (list.length > 200) {
                setError('Tek seferde en fazla 200 soru içe aktarabilirsiniz.');
                return;
            }
            const normalized: Partial<Question>[] = [];
            for (let i = 0; i < list.length; i++) {
                const result = normalizeImported(list[i], i);
                if (!result.ok) {
                    setError(result.error);
                    return;
                }
                normalized.push(result.question);
            }
            setParsedQuestions(normalized);
            setStep('review');
        } catch {
            setError('Geçersiz JSON. Lütfen içeriğin geçerli bir JSON olduğundan emin olun.');
        }
    };

    const handleSave = async () => {
        if (parsedQuestions.length === 0) return;
        setIsSaving(true);
        setError(null);
        try {
            const result = await saveSkillQuestionsBulk(parsedQuestions, {
                classId: classId !== 'none' ? classId : undefined,
                courseId: courseId !== 'none' ? courseId : undefined,
            });
            if (result.success) {
                toast({ title: 'Başarılı', description: `${result.count || parsedQuestions.length} soru havuza eklendi.` });
                onSaved();
            } else {
                setError(result.error || 'Sorular kaydedilemedi.');
            }
        } catch (err: any) {
            setError(err?.message || 'Sorular kaydedilirken bir hata oluştu.');
        } finally {
            setIsSaving(false);
        }
    };

    return (
        <Dialog open={open} onOpenChange={(next) => { if (!isSaving) onOpenChange(next); }}>
            <DialogContent className="flex h-[90vh] w-[96vw] max-w-3xl flex-col overflow-hidden rounded-3xl border-2 border-slate-200 bg-white p-0 text-slate-900 shadow-2xl">
                <DialogHeader className="shrink-0 border-b border-slate-200 bg-gradient-to-r from-sky-50 via-white to-indigo-50 px-4 py-4 sm:px-6">
                    <DialogTitle className="flex items-center gap-3 text-lg font-black text-slate-900 sm:text-xl">
                        <span className="flex h-10 w-10 items-center justify-center rounded-2xl bg-gradient-to-br from-sky-500 via-blue-600 to-indigo-600 text-white shadow-md shadow-sky-500/20">
                            <Upload className="h-5 w-5" />
                        </span>
                        Toplu Beceri Sorusu İçe Aktar
                    </DialogTitle>
                    <DialogDescription className="text-xs font-semibold text-slate-500 sm:text-sm">
                        JSON formatındaki beceri temelli soruları (uyarıcı + soru kökü + seçenekler) havuzunuza aktarın.
                    </DialogDescription>
                </DialogHeader>

                <div className="flex-1 overflow-y-auto bg-[#f8faff] p-4 sm:p-6">
                    {step === 'paste' ? (
                        <div className="space-y-4">
                            <div className="grid grid-cols-1 gap-3 rounded-3xl border-2 border-slate-200 bg-white p-4 shadow-sm sm:grid-cols-2">
                                <div className="space-y-1.5">
                                    <Label className="flex items-center gap-1.5 text-xs font-black uppercase tracking-wider text-slate-500">
                                        <GraduationCap className="h-3.5 w-3.5 text-indigo-500" /> Hedef Sınıf (İsteğe Bağlı)
                                    </Label>
                                    <Select value={classId} onValueChange={(value) => { setClassId(value); setCourseId('none'); }}>
                                        <SelectTrigger className="h-11 rounded-xl border-slate-200 bg-slate-50 font-bold text-slate-900">
                                            <SelectValue />
                                        </SelectTrigger>
                                        <SelectContent className="border-slate-200 bg-white text-slate-900">
                                            <SelectItem value="none">Genel (Tüm Sınıflar)</SelectItem>
                                            {classes.map(cls => <SelectItem key={cls.id} value={cls.id}>{cls.name}</SelectItem>)}
                                        </SelectContent>
                                    </Select>
                                </div>
                                <div className="space-y-1.5">
                                    <Label className="flex items-center gap-1.5 text-xs font-black uppercase tracking-wider text-slate-500">
                                        <BookOpen className="h-3.5 w-3.5 text-violet-500" /> Hedef Ders (İsteğe Bağlı)
                                    </Label>
                                    <Select value={courseId} onValueChange={setCourseId}>
                                        <SelectTrigger className="h-11 rounded-xl border-slate-200 bg-slate-50 font-bold text-slate-900">
                                            <SelectValue />
                                        </SelectTrigger>
                                        <SelectContent className="border-slate-200 bg-white text-slate-900">
                                            <SelectItem value="none">Genel / Ders Seçilmedi</SelectItem>
                                            {filteredCourses.map(course => <SelectItem key={course.id} value={course.id}>{course.title}</SelectItem>)}
                                        </SelectContent>
                                    </Select>
                                </div>
                            </div>

                            <div className="space-y-2 rounded-3xl border-2 border-slate-200 bg-white p-4 shadow-sm">
                                <div className="flex items-center justify-between gap-2">
                                    <Label className="flex items-center gap-1.5 text-xs font-black uppercase tracking-wider text-slate-500">
                                        <FileJson className="h-4 w-4 text-sky-500" /> JSON İçeriği
                                    </Label>
                                    <Button
                                        type="button"
                                        variant="outline"
                                        size="sm"
                                        onClick={() => setJsonText(EXAMPLE_JSON)}
                                        className="h-8 rounded-lg border-slate-200 bg-white text-[11px] font-bold text-slate-600 hover:bg-slate-50"
                                    >
                                        Örnek şablonu doldur
                                    </Button>
                                </div>
                                <Textarea
                                    value={jsonText}
                                    onChange={e => setJsonText(e.target.value)}
                                    rows={13}
                                    placeholder={EXAMPLE_JSON}
                                    className="min-h-[280px] rounded-xl border-slate-200 bg-slate-50 font-mono text-xs leading-relaxed text-slate-900 focus-visible:bg-white"
                                />
                                <p className="text-[11px] font-medium leading-relaxed text-slate-400">
                                    Zorunlu alanlar: <span className="font-bold text-slate-600">stimulusText</span> veya <span className="font-bold text-slate-600">stimulusImageUrl</span>,{' '}
                                    <span className="font-bold text-slate-600">text</span>, <span className="font-bold text-slate-600">options</span> (en az 2) ve <span className="font-bold text-slate-600">correctAnswer</span>.
                                    İsteğe bağlı: stimulusType, stimulusTitle, explanation, skillArea, difficulty.
                                </p>
                            </div>

                            {error && (
                                <div className="flex items-start gap-2 rounded-2xl border border-rose-200 bg-rose-50 px-4 py-3 text-sm font-bold text-rose-700">
                                    <AlertCircle className="mt-0.5 h-4 w-4 shrink-0" />
                                    <span>{error}</span>
                                </div>
                            )}
                        </div>
                    ) : (
                        <div className="space-y-4">
                            <div className="flex flex-wrap items-center justify-between gap-2 rounded-2xl border border-emerald-200 bg-emerald-50 px-4 py-3">
                                <p className="flex items-center gap-2 text-sm font-black text-emerald-800">
                                    <CheckCircle2 className="h-4 w-4" /> {parsedQuestions.length} soru doğrulandı ve kayda hazır.
                                </p>
                                <Button
                                    type="button"
                                    variant="outline"
                                    size="sm"
                                    onClick={() => setStep('paste')}
                                    className="h-9 rounded-xl border-emerald-200 bg-white text-xs font-bold text-emerald-800 hover:bg-emerald-50"
                                >
                                    <ArrowLeft className="mr-1.5 h-3.5 w-3.5" /> JSON'a Dön
                                </Button>
                            </div>

                            <ScrollArea className="h-[380px] pr-2">
                                <div className="space-y-2.5">
                                    {parsedQuestions.map((q, index) => (
                                        <div key={index} className="rounded-2xl border border-slate-200 bg-white p-3.5 shadow-sm">
                                            <div className="mb-1.5 flex flex-wrap items-center gap-1.5">
                                                <Badge className="rounded-lg bg-indigo-600 text-[10px] font-black text-white">{index + 1}</Badge>
                                                <Badge variant="outline" className="rounded-lg border-indigo-200 bg-indigo-50 text-[10px] font-black text-indigo-700">{q.skillArea || 'Genel'}</Badge>
                                                <Badge variant="outline" className="rounded-lg border-slate-200 bg-slate-50 text-[10px] font-black text-slate-600">{q.difficulty || 'Orta'}</Badge>
                                                <Badge variant="outline" className="rounded-lg border-slate-200 bg-slate-50 text-[10px] font-black text-slate-600">{q.stimulusType || 'Metin'}</Badge>
                                            </div>
                                            <div className="mb-1.5 rounded-lg border border-indigo-100 bg-indigo-50/60 px-2.5 py-1.5 text-xs font-medium text-slate-700 line-clamp-2">
                                                {q.stimulusText || q.stimulusImageUrl}
                                            </div>
                                            <p className="text-sm font-bold text-slate-900">{q.text}</p>
                                            <p className="mt-1 text-[11px] font-semibold text-emerald-700">Doğru cevap: {q.correctAnswer}</p>
                                        </div>
                                    ))}
                                </div>
                            </ScrollArea>

                            {error && (
                                <div className="flex items-start gap-2 rounded-2xl border border-rose-200 bg-rose-50 px-4 py-3 text-sm font-bold text-rose-700">
                                    <AlertCircle className="mt-0.5 h-4 w-4 shrink-0" />
                                    <span>{error}</span>
                                </div>
                            )}
                        </div>
                    )}
                </div>

                <DialogFooter className="shrink-0 flex-wrap items-center justify-between gap-3 border-t border-slate-200 bg-white px-4 py-3.5 sm:px-6">
                    <p className="hidden text-xs font-semibold text-slate-400 sm:block">
                        Sorular deneme havuzuna eklenir, soru bankasına eklenmez.
                    </p>
                    <div className="ml-auto flex items-center gap-2">
                        <Button
                            type="button"
                            variant="outline"
                            onClick={() => onOpenChange(false)}
                            disabled={isSaving}
                            className="h-11 rounded-xl border-slate-200 bg-white px-5 font-bold text-slate-700 hover:bg-slate-50"
                        >
                            İptal
                        </Button>
                        {step === 'paste' ? (
                            <Button
                                type="button"
                                onClick={handleParse}
                                className="h-11 rounded-xl bg-gradient-to-r from-sky-500 to-indigo-600 px-6 font-bold text-white shadow-md shadow-sky-500/20 hover:brightness-105"
                            >
                                <FileJson className="mr-2 h-4 w-4" /> Gözden Geçir
                            </Button>
                        ) : (
                            <Button
                                type="button"
                                onClick={handleSave}
                                disabled={isSaving || parsedQuestions.length === 0}
                                className="h-11 rounded-xl bg-gradient-to-r from-emerald-500 to-teal-600 px-6 font-bold text-white shadow-md shadow-emerald-500/20 hover:brightness-105"
                            >
                                {isSaving ? <Loader2 className="mr-2 h-4 w-4 animate-spin" /> : <Save className="mr-2 h-4 w-4" />}
                                {parsedQuestions.length} Soruyu Havuza Ekle
                            </Button>
                        )}
                    </div>
                </DialogFooter>
            </DialogContent>
        </Dialog>
    );
}
