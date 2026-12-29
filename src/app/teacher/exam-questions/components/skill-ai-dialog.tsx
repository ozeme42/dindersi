'use client';

import { useEffect, useMemo, useState } from 'react';
import type { Question, SchoolClass } from '@/lib/types';
import type { CenterCourse } from '../types';
import { SKILL_AREA_SUGGESTIONS, STIMULUS_TYPE_OPTIONS } from '../types';
import { generateSkillQuestionsWithAI, saveSkillQuestionsBulk } from '../actions';
import { useToast } from '@/hooks/use-toast';
import { cn } from '@/lib/utils';
import {
    Dialog,
    DialogContent,
    DialogDescription,
    DialogFooter,
    DialogHeader,
    DialogTitle,
} from '@/components/ui/dialog';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Textarea } from '@/components/ui/textarea';
import { Badge } from '@/components/ui/badge';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select';
import { ScrollArea } from '@/components/ui/scroll-area';
import {
    Sparkles,
    Loader2,
    Save,
    Trash2,
    CheckCircle2,
    AlertCircle,
    GraduationCap,
    BookOpen,
    Wand2,
    RotateCcw,
} from 'lucide-react';

type SkillAIDialogProps = {
    open: boolean;
    onOpenChange: (open: boolean) => void;
    classes: SchoolClass[];
    courses: CenterCourse[];
    defaultClassId?: string;
    defaultCourseId?: string;
    onSaved: () => void;
};

export function SkillAIDialog({
    open,
    onOpenChange,
    classes,
    courses,
    defaultClassId,
    defaultCourseId,
    onSaved,
}: SkillAIDialogProps) {
    const { toast } = useToast();
    const [classId, setClassId] = useState('none');
    const [courseId, setCourseId] = useState('none');
    const [skillArea, setSkillArea] = useState('Okuma-Anlama');
    const [stimulusType, setStimulusType] = useState('Metin');
    const [difficulty, setDifficulty] = useState<'Kolay' | 'Orta' | 'Zor'>('Orta');
    const [count, setCount] = useState('3');
    const [customPrompt, setCustomPrompt] = useState('');
    const [isGenerating, setIsGenerating] = useState(false);
    const [isSaving, setIsSaving] = useState(false);
    const [error, setError] = useState<string | null>(null);
    const [results, setResults] = useState<Partial<Question>[]>([]);

    useEffect(() => {
        if (!open) return;
        setError(null);
        setResults([]);
        setIsGenerating(false);
        setIsSaving(false);
        setClassId(defaultClassId && defaultClassId !== 'all' ? defaultClassId : 'none');
        setCourseId(defaultCourseId && defaultCourseId !== 'all' ? defaultCourseId : 'none');
        setSkillArea('Okuma-Anlama');
        setStimulusType('Metin');
        setDifficulty('Orta');
        setCount('3');
        setCustomPrompt('');
    }, [open, defaultClassId, defaultCourseId]);

    const filteredCourses = useMemo(() => {
        if (classId === 'none') return courses;
        return courses.filter(c => c.classId === classId);
    }, [classId, courses]);

    const handleGenerate = async () => {
        setIsGenerating(true);
        setError(null);
        setResults([]);
        try {
            const selectedClass = classId !== 'none' ? classes.find(c => c.id === classId) : null;
            const selectedCourse = courseId !== 'none' ? courses.find(c => c.id === courseId) : null;
            const result = await generateSkillQuestionsWithAI({
                className: selectedClass?.name || '',
                courseName: selectedCourse?.title || '',
                skillArea: skillArea.trim() || 'Okuma-Anlama',
                stimulusType,
                difficulty,
                count: parseInt(count, 10) || 3,
                customPrompt: customPrompt.trim(),
            });
            if (result.success && result.questions) {
                setResults(result.questions);
                toast({ title: 'Sorular üretildi', description: `${result.questions.length} beceri temelli soru hazır. İnceleyip havuza ekleyebilirsiniz.` });
            } else {
                setError(result.error || 'Sorular üretilemedi.');
            }
        } catch (err: any) {
            setError(err?.message || 'Sorular üretilirken bir hata oluştu.');
        } finally {
            setIsGenerating(false);
        }
    };

    const removeResult = (index: number) => {
        setResults(prev => prev.filter((_, i) => i !== index));
    };

    const handleSaveAll = async () => {
        if (results.length === 0) return;
        setIsSaving(true);
        setError(null);
        try {
            const result = await saveSkillQuestionsBulk(results, {
                classId: classId !== 'none' ? classId : undefined,
                courseId: courseId !== 'none' ? courseId : undefined,
            });
            if (result.success) {
                toast({ title: 'Başarılı', description: `${result.count || results.length} soru havuza eklendi.` });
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
        <Dialog open={open} onOpenChange={(next) => { if (!isGenerating && !isSaving) onOpenChange(next); }}>
            <DialogContent className="flex h-[92vh] w-[96vw] max-w-4xl flex-col overflow-hidden rounded-3xl border-2 border-slate-200 bg-white p-0 text-slate-900 shadow-2xl">
                <DialogHeader className="shrink-0 border-b border-slate-200 bg-gradient-to-r from-violet-50 via-white to-fuchsia-50 px-4 py-4 sm:px-6">
                    <DialogTitle className="flex items-center gap-3 text-lg font-black text-slate-900 sm:text-xl">
                        <span className="flex h-10 w-10 items-center justify-center rounded-2xl bg-gradient-to-br from-violet-500 via-purple-600 to-fuchsia-600 text-white shadow-md shadow-violet-500/20">
                            <Wand2 className="h-5 w-5" />
                        </span>
                        AI ile Beceri Temelli Soru Üret
                    </DialogTitle>
                    <DialogDescription className="text-xs font-semibold text-slate-500 sm:text-sm">
                        Uyarıcı metni, soru kökü, seçenekler ve çözümüyle yeni nesil sorular üretin; kontrol edip havuza ekleyin.
                    </DialogDescription>
                </DialogHeader>

                <div className="flex-1 overflow-y-auto bg-[#f8faff] p-4 sm:p-6">
                    <div className="space-y-4">
                        <div className="grid grid-cols-1 gap-3 rounded-3xl border-2 border-violet-100 bg-white p-4 shadow-sm sm:grid-cols-2 lg:grid-cols-3 sm:p-5">
                            <div className="space-y-1.5">
                                <Label className="flex items-center gap-1.5 text-xs font-black uppercase tracking-wider text-slate-500">
                                    <GraduationCap className="h-3.5 w-3.5 text-indigo-500" /> Sınıf
                                </Label>
                                <Select value={classId} onValueChange={(value) => { setClassId(value); setCourseId('none'); }}>
                                    <SelectTrigger className="h-11 rounded-xl border-slate-200 bg-slate-50 font-bold text-slate-900">
                                        <SelectValue />
                                    </SelectTrigger>
                                    <SelectContent className="border-slate-200 bg-white text-slate-900">
                                        <SelectItem value="none">Genel</SelectItem>
                                        {classes.map(cls => <SelectItem key={cls.id} value={cls.id}>{cls.name}</SelectItem>)}
                                    </SelectContent>
                                </Select>
                            </div>
                            <div className="space-y-1.5">
                                <Label className="flex items-center gap-1.5 text-xs font-black uppercase tracking-wider text-slate-500">
                                    <BookOpen className="h-3.5 w-3.5 text-violet-500" /> Ders
                                </Label>
                                <Select value={courseId} onValueChange={setCourseId}>
                                    <SelectTrigger className="h-11 rounded-xl border-slate-200 bg-slate-50 font-bold text-slate-900">
                                        <SelectValue />
                                    </SelectTrigger>
                                    <SelectContent className="border-slate-200 bg-white text-slate-900">
                                        <SelectItem value="none">Genel</SelectItem>
                                        {filteredCourses.map(course => <SelectItem key={course.id} value={course.id}>{course.title}</SelectItem>)}
                                    </SelectContent>
                                </Select>
                            </div>
                            <div className="space-y-1.5">
                                <Label className="text-xs font-black uppercase tracking-wider text-slate-500">Beceri Alanı</Label>
                                <Input
                                    list="ai-skill-area-suggestions"
                                    value={skillArea}
                                    onChange={e => setSkillArea(e.target.value)}
                                    placeholder="Örn: Okuma-Anlama"
                                    className="h-11 rounded-xl border-slate-200 bg-slate-50 font-semibold text-slate-900"
                                />
                                <datalist id="ai-skill-area-suggestions">
                                    {SKILL_AREA_SUGGESTIONS.map(area => <option key={area} value={area} />)}
                                </datalist>
                            </div>
                            <div className="space-y-1.5">
                                <Label className="text-xs font-black uppercase tracking-wider text-slate-500">Uyarıcı Türü</Label>
                                <Select value={stimulusType} onValueChange={setStimulusType}>
                                    <SelectTrigger className="h-11 rounded-xl border-slate-200 bg-slate-50 font-bold text-slate-900">
                                        <SelectValue />
                                    </SelectTrigger>
                                    <SelectContent className="border-slate-200 bg-white text-slate-900">
                                        {STIMULUS_TYPE_OPTIONS.map(type => <SelectItem key={type} value={type}>{type}</SelectItem>)}
                                    </SelectContent>
                                </Select>
                            </div>
                            <div className="space-y-1.5">
                                <Label className="text-xs font-black uppercase tracking-wider text-slate-500">Zorluk</Label>
                                <Select value={difficulty} onValueChange={(value) => setDifficulty(value as 'Kolay' | 'Orta' | 'Zor')}>
                                    <SelectTrigger className="h-11 rounded-xl border-slate-200 bg-slate-50 font-bold text-slate-900">
                                        <SelectValue />
                                    </SelectTrigger>
                                    <SelectContent className="border-slate-200 bg-white text-slate-900">
                                        {['Kolay', 'Orta', 'Zor'].map(level => <SelectItem key={level} value={level}>{level}</SelectItem>)}
                                    </SelectContent>
                                </Select>
                            </div>
                            <div className="space-y-1.5">
                                <Label className="text-xs font-black uppercase tracking-wider text-slate-500">Soru Sayısı</Label>
                                <Select value={count} onValueChange={setCount}>
                                    <SelectTrigger className="h-11 rounded-xl border-slate-200 bg-slate-50 font-bold text-slate-900">
                                        <SelectValue />
                                    </SelectTrigger>
                                    <SelectContent className="border-slate-200 bg-white text-slate-900">
                                        {['1', '2', '3', '4', '5', '6', '8', '10'].map(n => <SelectItem key={n} value={n}>{n} soru</SelectItem>)}
                                    </SelectContent>
                                </Select>
                            </div>
                            <div className="space-y-1.5 sm:col-span-2 lg:col-span-3">
                                <Label className="text-xs font-black uppercase tracking-wider text-slate-500">Konu / Özel Talimat (İsteğe Bağlı)</Label>
                                <Textarea
                                    value={customPrompt}
                                    onChange={e => setCustomPrompt(e.target.value)}
                                    rows={2}
                                    placeholder="Örn: 7. sınıf 2. ünite, Hz. Muhammed'in Mekke yılları; dua ve ibadet bilinci üzerine yorum soruları..."
                                    className="min-h-[74px] rounded-xl border-slate-200 bg-slate-50 text-sm font-medium text-slate-900"
                                />
                            </div>
                        </div>

                        <div className="flex flex-wrap items-center gap-2">
                            <Button
                                type="button"
                                onClick={handleGenerate}
                                disabled={isGenerating}
                                className="h-11 rounded-xl bg-gradient-to-r from-violet-500 via-purple-600 to-fuchsia-600 px-6 font-bold text-white shadow-md shadow-violet-500/20 hover:brightness-105"
                            >
                                {isGenerating ? <Loader2 className="mr-2 h-4 w-4 animate-spin" /> : <Sparkles className="mr-2 h-4 w-4" />}
                                {isGenerating ? 'Sorular Üretiliyor...' : results.length > 0 ? 'Yeniden Üret' : 'Soruları Üret'}
                            </Button>
                            {results.length > 0 && (
                                <Button
                                    type="button"
                                    variant="outline"
                                    onClick={() => { setResults([]); setError(null); }}
                                    disabled={isGenerating || isSaving}
                                    className="h-11 rounded-xl border-slate-200 bg-white px-4 font-bold text-slate-700 hover:bg-slate-50"
                                >
                                    <RotateCcw className="mr-2 h-4 w-4" /> Temizle
                                </Button>
                            )}
                        </div>

                        {error && (
                            <div className="flex items-start gap-2 rounded-2xl border border-rose-200 bg-rose-50 px-4 py-3 text-sm font-bold text-rose-700">
                                <AlertCircle className="mt-0.5 h-4 w-4 shrink-0" />
                                <span>{error}</span>
                            </div>
                        )}

                        {results.length > 0 && (
                            <div className="space-y-3">
                                <div className="flex flex-wrap items-center justify-between gap-2">
                                    <h3 className="text-sm font-black uppercase tracking-wider text-slate-700">
                                        Üretilen Sorular ({results.length})
                                    </h3>
                                    <Badge variant="outline" className="rounded-lg border-violet-200 bg-violet-50 text-[10px] font-black text-violet-700">
                                        Kaydetmeden önce kontrol edin
                                    </Badge>
                                </div>
                                <ScrollArea className="h-[360px] pr-2">
                                    <div className="space-y-3">
                                        {results.map((q, index) => (
                                            <div key={index} className="relative rounded-2xl border-2 border-slate-200 bg-white p-4 shadow-sm">
                                                <div className="mb-2 flex items-start justify-between gap-2">
                                                    <div className="flex flex-wrap items-center gap-1.5">
                                                        <Badge className="rounded-lg bg-violet-600 text-[10px] font-black text-white">{index + 1}. Soru</Badge>
                                                        <Badge variant="outline" className="rounded-lg border-indigo-200 bg-indigo-50 text-[10px] font-black text-indigo-700">{q.skillArea || 'Genel'}</Badge>
                                                        <Badge variant="outline" className="rounded-lg border-slate-200 bg-slate-50 text-[10px] font-black text-slate-600">{q.difficulty || 'Orta'}</Badge>
                                                    </div>
                                                    <Button
                                                        type="button"
                                                        variant="ghost"
                                                        size="icon"
                                                        aria-label="Üretilen soruyu kaldır"
                                                        onClick={() => removeResult(index)}
                                                        className="h-8 w-8 shrink-0 rounded-lg text-slate-400 hover:bg-rose-50 hover:text-rose-600"
                                                    >
                                                        <Trash2 className="h-4 w-4" />
                                                    </Button>
                                                </div>
                                                <div className="mb-2 rounded-xl border border-indigo-100 bg-indigo-50/60 p-3">
                                                    {q.stimulusTitle && <p className="mb-1 text-xs font-black text-indigo-800">{q.stimulusTitle}</p>}
                                                    <p className="whitespace-pre-wrap text-xs font-medium leading-relaxed text-slate-700 line-clamp-4">{q.stimulusText}</p>
                                                </div>
                                                <p className="mb-2 text-sm font-extrabold text-slate-900">{q.text}</p>
                                                <ul className="space-y-1">
                                                    {(q.options || []).map((opt, optIndex) => {
                                                        const isCorrect = opt === q.correctAnswer;
                                                        return (
                                                            <li key={optIndex} className={cn('flex items-start gap-2 rounded-lg px-2 py-1 text-xs font-semibold', isCorrect ? 'bg-emerald-50 text-emerald-800' : 'text-slate-600')}>
                                                                <span className="font-black">{['A', 'B', 'C', 'D', 'E'][optIndex] || optIndex + 1})</span>
                                                                <span className="flex-1 break-words">{opt}</span>
                                                                {isCorrect && <CheckCircle2 className="h-3.5 w-3.5 shrink-0" />}
                                                            </li>
                                                        );
                                                    })}
                                                </ul>
                                                {q.explanation && (
                                                    <p className="mt-2 rounded-lg bg-slate-50 px-2.5 py-2 text-[11px] font-medium leading-relaxed text-slate-600">
                                                        <span className="font-black text-slate-700">Çözüm: </span>{q.explanation}
                                                    </p>
                                                )}
                                            </div>
                                        ))}
                                    </div>
                                </ScrollArea>
                            </div>
                        )}
                    </div>
                </div>

                <DialogFooter className="shrink-0 flex-wrap items-center justify-between gap-3 border-t border-slate-200 bg-white px-4 py-3.5 sm:px-6">
                    <p className="hidden text-xs font-semibold text-slate-400 sm:block">
                        Üretilen sorular yalnızca onayladığınızda deneme havuzuna kaydedilir.
                    </p>
                    <div className="ml-auto flex items-center gap-2">
                        <Button
                            type="button"
                            variant="outline"
                            onClick={() => onOpenChange(false)}
                            disabled={isGenerating || isSaving}
                            className="h-11 rounded-xl border-slate-200 bg-white px-5 font-bold text-slate-700 hover:bg-slate-50"
                        >
                            İptal
                        </Button>
                        <Button
                            type="button"
                            onClick={handleSaveAll}
                            disabled={isSaving || isGenerating || results.length === 0}
                            className="h-11 rounded-xl bg-gradient-to-r from-emerald-500 to-teal-600 px-6 font-bold text-white shadow-md shadow-emerald-500/20 hover:brightness-105"
                        >
                            {isSaving ? <Loader2 className="mr-2 h-4 w-4 animate-spin" /> : <Save className="mr-2 h-4 w-4" />}
                            {results.length > 0 ? `${results.length} Soruyu Havuza Ekle` : 'Havuza Ekle'}
                        </Button>
                    </div>
                </DialogFooter>
            </DialogContent>
        </Dialog>
    );
}
