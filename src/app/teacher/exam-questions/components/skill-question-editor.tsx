'use client';

import { useEffect, useMemo, useState } from 'react';
import type { Question, SchoolClass } from '@/lib/types';
import type { CenterCourse } from '../types';
import { SKILL_AREA_SUGGESTIONS, STIMULUS_TYPE_OPTIONS } from '../types';
import { saveSkillQuestion } from '../actions';
import { useToast } from '@/hooks/use-toast';
import { cn, transformGoogleDriveImageUrl } from '@/lib/utils';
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
import { RadioGroup, RadioGroupItem } from '@/components/ui/radio-group';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select';
import {
    Loader2,
    Save,
    Sparkles,
    FileText,
    Image as ImageIcon,
    CheckCircle2,
    Plus,
    Trash2,
    GraduationCap,
    BookOpen,
    Layers,
    AlertCircle,
} from 'lucide-react';

type SkillQuestionEditorProps = {
    open: boolean;
    onOpenChange: (open: boolean) => void;
    question: Question | null;
    classes: SchoolClass[];
    courses: CenterCourse[];
    defaultClassId?: string;
    defaultCourseId?: string;
    onSaved: (question: Question) => void;
};

const DIFFICULTY_OPTIONS: ('Kolay' | 'Orta' | 'Zor')[] = ['Kolay', 'Orta', 'Zor'];
const OPTION_LETTERS = ['A', 'B', 'C', 'D', 'E'];

export function SkillQuestionEditor({
    open,
    onOpenChange,
    question,
    classes,
    courses,
    defaultClassId,
    defaultCourseId,
    onSaved,
}: SkillQuestionEditorProps) {
    const { toast } = useToast();
    const [stimulusType, setStimulusType] = useState('Metin');
    const [stimulusTitle, setStimulusTitle] = useState('');
    const [stimulusText, setStimulusText] = useState('');
    const [stimulusImageUrl, setStimulusImageUrl] = useState('');
    const [text, setText] = useState('');
    const [options, setOptions] = useState<string[]>(['', '', '', '']);
    const [correctIndex, setCorrectIndex] = useState<number>(-1);
    const [explanation, setExplanation] = useState('');
    const [skillArea, setSkillArea] = useState('Okuma-Anlama');
    const [difficulty, setDifficulty] = useState<'Kolay' | 'Orta' | 'Zor'>('Orta');
    const [classId, setClassId] = useState('none');
    const [courseId, setCourseId] = useState('none');
    const [isSaving, setIsSaving] = useState(false);
    const [formError, setFormError] = useState<string | null>(null);

    const isEditing = Boolean(question && !String(question.id).startsWith('new-'));

    useEffect(() => {
        if (!open) return;
        setFormError(null);
        setIsSaving(false);
        if (question) {
            setStimulusType(question.stimulusType || (question.stimulusImageUrl ? 'Görsel' : 'Metin'));
            setStimulusTitle(question.stimulusTitle || '');
            setStimulusText(question.stimulusText || '');
            setStimulusImageUrl(question.stimulusImageUrl || '');
            setText(question.text || '');
            const loadedOptions =
                Array.isArray(question.options) && question.options.length >= 2
                    ? question.options.map(opt => String(opt ?? ''))
                    : ['', '', '', ''];
            setOptions(loadedOptions);
            const foundCorrectIndex = loadedOptions.findIndex(opt => opt.trim() && opt === String(question.correctAnswer || '').trim());
            setCorrectIndex(foundCorrectIndex);
            setExplanation(question.explanation || '');
            setSkillArea(question.skillArea || 'Okuma-Anlama');
            setDifficulty(question.difficulty === 'Kolay' || question.difficulty === 'Zor' ? question.difficulty : 'Orta');
            setClassId(question.classId || 'none');
            setCourseId(question.courseId || 'none');
        } else {
            setStimulusType('Metin');
            setStimulusTitle('');
            setStimulusText('');
            setStimulusImageUrl('');
            setText('');
            setOptions(['', '', '', '']);
            setCorrectIndex(-1);
            setExplanation('');
            setSkillArea('Okuma-Anlama');
            setDifficulty('Orta');
            setClassId(defaultClassId && defaultClassId !== 'all' ? defaultClassId : 'none');
            setCourseId(defaultCourseId && defaultCourseId !== 'all' ? defaultCourseId : 'none');
        }
    }, [open, question, defaultClassId, defaultCourseId]);

    const filteredCourses = useMemo(() => {
        if (classId === 'none') return courses;
        return courses.filter(course => course.classId === classId || !course.classId);
    }, [classId, courses]);

    const handleClassChange = (value: string) => {
        setClassId(value);
        if (value !== 'none' && courseId !== 'none') {
            const course = courses.find(c => c.id === courseId);
            if (course && course.classId && course.classId !== value) {
                setCourseId('none');
            }
        }
    };

    const updateOption = (index: number, value: string) => {
        setOptions(prev => prev.map((opt, i) => (i === index ? value : opt)));
    };

    const addOption = () => {
        if (options.length >= OPTION_LETTERS.length) return;
        setOptions(prev => [...prev, '']);
    };

    const removeOption = (index: number) => {
        if (options.length <= 2) return;
        setOptions(prev => prev.filter((_, i) => i !== index));
        setCorrectIndex(prev => {
            if (prev === index) return -1;
            if (prev > index) return prev - 1;
            return prev;
        });
    };

    const handleSubmit = async () => {
        const trimmedOptions = options.map(opt => opt.trim());
        const trimmedStimulusText = stimulusText.trim();
        const trimmedImageUrl = stimulusImageUrl.trim();
        const trimmedStem = text.trim();

        if (!trimmedStimulusText && !trimmedImageUrl) {
            setFormError('Uyarıcı olarak en az bir metin veya görsel ekleyin.');
            return;
        }
        if (!trimmedStem) {
            setFormError('Soru kökü boş olamaz.');
            return;
        }
        if (trimmedOptions.length < 2 || trimmedOptions.some(opt => !opt)) {
            setFormError('En az iki seçeneği doldurmalısınız. Boş seçenek bırakmayın.');
            return;
        }
        if (correctIndex < 0 || !trimmedOptions[correctIndex]) {
            setFormError('Doğru cevabı seçenekler arasından işaretleyin.');
            return;
        }

        setIsSaving(true);
        setFormError(null);
        try {
            const selectedClass = classId !== 'none' ? classes.find(c => c.id === classId) : null;
            const selectedCourse = courseId !== 'none' ? courses.find(c => c.id === courseId) : null;

            const payload: Question = {
                ...(question || {}),
                id: question?.id || `new-${Date.now()}`,
                text: trimmedStem,
                type: 'Çoktan Seçmeli',
                difficulty,
                options: trimmedOptions,
                correctAnswer: trimmedOptions[correctIndex],
                explanation: explanation.trim(),
                skillArea: skillArea.trim() || 'Genel',
                stimulusType,
                stimulusTitle: stimulusTitle.trim(),
                stimulusText: trimmedStimulusText,
                stimulusImageUrl: trimmedImageUrl,
                classId: classId !== 'none' ? classId : '',
                className: classId !== 'none' ? (selectedClass?.name || '') : '',
                courseId: courseId !== 'none' ? courseId : '',
                courseName: courseId !== 'none' ? (selectedCourse?.title || '') : '',
                isSkillBased: true,
            };

            const result = await saveSkillQuestion(payload);
            if (result.success && result.question) {
                toast({
                    title: 'Başarılı',
                    description: isEditing ? 'Beceri temelli soru güncellendi.' : 'Beceri temelli soru havuza eklendi.',
                });
                onSaved(result.question);
            } else {
                setFormError(result.error || 'Soru kaydedilemedi.');
            }
        } catch (error: any) {
            setFormError(error?.message || 'Soru kaydedilirken beklenmeyen bir hata oluştu.');
        } finally {
            setIsSaving(false);
        }
    };

    const imagePreviewUrl = stimulusImageUrl.trim() ? transformGoogleDriveImageUrl(stimulusImageUrl.trim()) : '';

    return (
        <Dialog open={open} onOpenChange={(next) => { if (!isSaving) onOpenChange(next); }}>
            <DialogContent className="flex h-[92vh] w-[96vw] max-w-5xl flex-col overflow-hidden rounded-3xl border-2 border-slate-200 bg-white p-0 text-slate-900 shadow-2xl">
                <DialogHeader className="shrink-0 border-b border-slate-200 bg-gradient-to-r from-indigo-50 via-white to-violet-50 px-4 py-4 sm:px-6">
                    <DialogTitle className="flex items-center gap-3 text-lg font-black text-slate-900 sm:text-xl">
                        <span className="flex h-10 w-10 items-center justify-center rounded-2xl bg-gradient-to-br from-indigo-500 via-violet-600 to-fuchsia-600 text-white shadow-md shadow-indigo-500/20">
                            <Sparkles className="h-5 w-5" />
                        </span>
                        {isEditing ? 'Beceri Temelli Soruyu Düzenle' : 'Yeni Beceri Temelli Soru'}
                    </DialogTitle>
                    <DialogDescription className="text-xs font-semibold text-slate-500 sm:text-sm">
                        Uyarıcı (metin, görsel, tablo, grafik, senaryo) + soru kökü + seçeneklerden oluşan yeni nesil bir soru hazırlayın.
                    </DialogDescription>
                </DialogHeader>

                <div className="flex-1 space-y-5 overflow-y-auto bg-[#f8faff] p-4 sm:p-6">
                    {/* Uyarıcı */}
                    <section className="space-y-4 rounded-3xl border-2 border-indigo-100 bg-white p-4 shadow-sm sm:p-5">
                        <div className="flex flex-wrap items-center justify-between gap-2">
                            <h3 className="flex items-center gap-2 text-sm font-black uppercase tracking-wider text-indigo-700">
                                <span className="flex h-8 w-8 items-center justify-center rounded-xl bg-indigo-50 text-indigo-600">
                                    <FileText className="h-4 w-4" />
                                </span>
                                1. Uyarıcı (Beceri Bağlamı)
                            </h3>
                            <Badge variant="outline" className="rounded-lg border-indigo-200 bg-indigo-50 text-[10px] font-black text-indigo-700">
                                Zorunlu
                            </Badge>
                        </div>

                        <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
                            <div className="space-y-1.5">
                                <Label className="text-xs font-black uppercase tracking-wider text-slate-500">Uyarıcı Türü</Label>
                                <Select value={stimulusType} onValueChange={setStimulusType}>
                                    <SelectTrigger className="h-11 rounded-xl border-slate-200 bg-slate-50 font-bold text-slate-900">
                                        <SelectValue />
                                    </SelectTrigger>
                                    <SelectContent className="border-slate-200 bg-white text-slate-900">
                                        {STIMULUS_TYPE_OPTIONS.map(type => (
                                            <SelectItem key={type} value={type} className="font-semibold">
                                                {type}
                                            </SelectItem>
                                        ))}
                                    </SelectContent>
                                </Select>
                            </div>
                            <div className="space-y-1.5">
                                <Label className="text-xs font-black uppercase tracking-wider text-slate-500">Başlık (İsteğe Bağlı)</Label>
                                <Input
                                    value={stimulusTitle}
                                    onChange={e => setStimulusTitle(e.target.value)}
                                    placeholder="Örn: Grafik 1, Metin 2, Deney Düzeneği"
                                    className="h-11 rounded-xl border-slate-200 bg-slate-50 font-semibold text-slate-900"
                                />
                            </div>
                        </div>

                        <div className="space-y-1.5">
                            <Label className="text-xs font-black uppercase tracking-wider text-slate-500">Uyarıcı Metni / Açıklaması</Label>
                            <Textarea
                                value={stimulusText}
                                onChange={e => setStimulusText(e.target.value)}
                                rows={5}
                                placeholder="Öğrencinin okuyacağı metni, paragrafı, senaryoyu, tablo veya grafik açıklamasını buraya yazın..."
                                className="min-h-[130px] rounded-xl border-slate-200 bg-slate-50 text-sm font-medium leading-relaxed text-slate-900 focus-visible:bg-white"
                            />
                        </div>

                        <div className="space-y-1.5">
                            <Label className="flex items-center gap-1.5 text-xs font-black uppercase tracking-wider text-slate-500">
                                <ImageIcon className="h-3.5 w-3.5 text-indigo-500" /> Uyarıcı Görseli (İsteğe Bağlı)
                            </Label>
                            <Input
                                value={stimulusImageUrl}
                                onChange={e => setStimulusImageUrl(e.target.value)}
                                placeholder="Görsel URL'si veya Google Drive bağlantısı yapıştırın..."
                                className="h-11 rounded-xl border-slate-200 bg-slate-50 font-semibold text-slate-900"
                            />
                            <p className="text-[11px] font-medium text-slate-400">
                                Metin yerine yalnızca görsel de kullanabilirsiniz. Görsel, öğrenci ekranında soru kökünün üzerinde gösterilir.
                            </p>
                            {imagePreviewUrl && (
                                <div className="overflow-hidden rounded-2xl border border-slate-200 bg-slate-50 p-2">
                                    {/* eslint-disable-next-line @next/next/no-img-element */}
                                    <img
                                        src={imagePreviewUrl}
                                        alt="Uyarıcı önizleme"
                                        className="mx-auto max-h-52 w-auto max-w-full rounded-xl object-contain"
                                    />
                                </div>
                            )}
                        </div>
                    </section>

                    {/* Soru Kökü & Seçenekler */}
                    <section className="space-y-4 rounded-3xl border-2 border-slate-200 bg-white p-4 shadow-sm sm:p-5">
                        <h3 className="flex items-center gap-2 text-sm font-black uppercase tracking-wider text-slate-700">
                            <span className="flex h-8 w-8 items-center justify-center rounded-xl bg-emerald-50 text-emerald-600">
                                <CheckCircle2 className="h-4 w-4" />
                            </span>
                            2. Soru Kökü ve Seçenekler
                        </h3>

                        <div className="space-y-1.5">
                            <Label className="text-xs font-black uppercase tracking-wider text-slate-500">Soru Kökü</Label>
                            <Textarea
                                value={text}
                                onChange={e => setText(e.target.value)}
                                rows={3}
                                placeholder="Örn: Metne göre yazarın asıl anlatmak istediği aşağıdakilerden hangisidir?"
                                className="min-h-[88px] rounded-xl border-slate-200 bg-slate-50 text-sm font-semibold leading-relaxed text-slate-900 focus-visible:bg-white"
                            />
                        </div>

                        <div className="space-y-2.5">
                            <div className="flex flex-wrap items-center justify-between gap-2">
                                <Label className="text-xs font-black uppercase tracking-wider text-slate-500">Seçenekler</Label>
                                <Button
                                    type="button"
                                    variant="outline"
                                    size="sm"
                                    onClick={addOption}
                                    disabled={options.length >= OPTION_LETTERS.length}
                                    className="h-9 rounded-xl border-slate-200 bg-white text-xs font-bold text-slate-700 hover:bg-slate-50"
                                >
                                    <Plus className="mr-1 h-3.5 w-3.5" /> Seçenek Ekle
                                </Button>
                            </div>

                            <RadioGroup
                                value={correctIndex >= 0 ? String(correctIndex) : ''}
                                onValueChange={(value) => setCorrectIndex(Number(value))}
                                className="space-y-2.5"
                            >
                                {options.map((option, index) => {
                                    const isCorrect = correctIndex === index;
                                    return (
                                        <div
                                            key={index}
                                            className={cn(
                                                'flex items-center gap-2 rounded-2xl border-2 p-2 pr-2.5 transition-colors',
                                                isCorrect
                                                    ? 'border-emerald-400 bg-emerald-50/70'
                                                    : 'border-slate-200 bg-slate-50/70 focus-within:border-indigo-400 focus-within:bg-white'
                                            )}
                                        >
                                            <RadioGroupItem
                                                value={String(index)}
                                                id={`skill-option-${index}`}
                                                disabled={!option.trim()}
                                                className="ml-1 border-slate-400 text-emerald-600"
                                            />
                                            <span
                                                className={cn(
                                                    'flex h-8 w-8 shrink-0 items-center justify-center rounded-xl text-xs font-black',
                                                    isCorrect ? 'bg-emerald-600 text-white' : 'bg-slate-200 text-slate-700'
                                                )}
                                            >
                                                {OPTION_LETTERS[index] || index + 1}
                                            </span>
                                            <div className="min-w-0 flex-1">
                                                <Input
                                                    value={option}
                                                    onChange={e => updateOption(index, e.target.value)}
                                                    placeholder={`${OPTION_LETTERS[index] || index + 1} seçeneği`}
                                                    className="h-10 rounded-lg border-none bg-transparent font-semibold text-slate-900 shadow-none placeholder:text-slate-400 focus-visible:ring-0"
                                                />
                                            </div>
                                            {isCorrect && (
                                                <span className="hidden shrink-0 rounded-lg border border-emerald-300 bg-emerald-100 px-2 py-0.5 text-[10px] font-black text-emerald-700 sm:inline">
                                                    Doğru Cevap
                                                </span>
                                            )}
                                            {options.length > 2 && (
                                                <Button
                                                    type="button"
                                                    variant="ghost"
                                                    size="icon"
                                                    aria-label={`${OPTION_LETTERS[index] || index + 1} seçeneğini kaldır`}
                                                    onClick={() => removeOption(index)}
                                                    className="h-9 w-9 shrink-0 rounded-lg text-slate-400 hover:bg-rose-50 hover:text-rose-600"
                                                >
                                                    <Trash2 className="h-4 w-4" />
                                                </Button>
                                            )}
                                        </div>
                                    );
                                })}
                            </RadioGroup>
                            <p className="text-[11px] font-medium text-slate-400">
                                Doğru cevabı seçmek için seçeneğin solundaki yuvarlağa dokunun.
                            </p>
                        </div>

                        <div className="space-y-1.5">
                            <Label className="text-xs font-black uppercase tracking-wider text-slate-500">Çözüm / Açıklama (İsteğe Bağlı)</Label>
                            <Textarea
                                value={explanation}
                                onChange={e => setExplanation(e.target.value)}
                                rows={3}
                                placeholder="Sınav sonrası öğrenciye gösterilecek çözüm veya açıklama..."
                                className="min-h-[80px] rounded-xl border-slate-200 bg-slate-50 text-sm font-medium leading-relaxed text-slate-900 focus-visible:bg-white"
                            />
                        </div>
                    </section>

                    {/* Sınıflandırma */}
                    <section className="space-y-4 rounded-3xl border-2 border-slate-200 bg-white p-4 shadow-sm sm:p-5">
                        <h3 className="flex items-center gap-2 text-sm font-black uppercase tracking-wider text-slate-700">
                            <span className="flex h-8 w-8 items-center justify-center rounded-xl bg-violet-50 text-violet-600">
                                <Layers className="h-4 w-4" />
                            </span>
                            3. Sınıflandırma
                        </h3>
                        <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-4">
                            <div className="space-y-1.5">
                                <Label className="flex items-center gap-1.5 text-xs font-black uppercase tracking-wider text-slate-500">
                                    <GraduationCap className="h-3.5 w-3.5 text-indigo-500" /> Sınıf (İsteğe Bağlı)
                                </Label>
                                <Select value={classId} onValueChange={handleClassChange}>
                                    <SelectTrigger className="h-11 rounded-xl border-slate-200 bg-slate-50 font-bold text-slate-900">
                                        <SelectValue placeholder="Sınıf seç" />
                                    </SelectTrigger>
                                    <SelectContent className="border-slate-200 bg-white text-slate-900">
                                        <SelectItem value="none">Genel (Tüm Sınıflar)</SelectItem>
                                        {classes.map(cls => (
                                            <SelectItem key={cls.id} value={cls.id}>
                                                {cls.name}
                                            </SelectItem>
                                        ))}
                                    </SelectContent>
                                </Select>
                            </div>
                            <div className="space-y-1.5">
                                <Label className="flex items-center gap-1.5 text-xs font-black uppercase tracking-wider text-slate-500">
                                    <BookOpen className="h-3.5 w-3.5 text-violet-500" /> Ders (İsteğe Bağlı)
                                </Label>
                                <Select value={courseId} onValueChange={setCourseId}>
                                    <SelectTrigger className="h-11 rounded-xl border-slate-200 bg-slate-50 font-bold text-slate-900">
                                        <SelectValue placeholder="Ders seç" />
                                    </SelectTrigger>
                                    <SelectContent className="border-slate-200 bg-white text-slate-900">
                                        <SelectItem value="none">Genel / Ders Seçilmedi</SelectItem>
                                        {filteredCourses.map(course => (
                                            <SelectItem key={course.id} value={course.id}>
                                                {course.title}
                                                {classId === 'none' && course.className ? ` · ${course.className}` : ''}
                                            </SelectItem>
                                        ))}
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
                                        {DIFFICULTY_OPTIONS.map(level => (
                                            <SelectItem key={level} value={level} className="font-semibold">
                                                {level}
                                            </SelectItem>
                                        ))}
                                    </SelectContent>
                                </Select>
                            </div>
                            <div className="space-y-1.5">
                                <Label className="text-xs font-black uppercase tracking-wider text-slate-500">Beceri Alanı</Label>
                                <Input
                                    list="skill-area-suggestions"
                                    value={skillArea}
                                    onChange={e => setSkillArea(e.target.value)}
                                    placeholder="Örn: Okuma-Anlama"
                                    className="h-11 rounded-xl border-slate-200 bg-slate-50 font-semibold text-slate-900"
                                />
                                <datalist id="skill-area-suggestions">
                                    {SKILL_AREA_SUGGESTIONS.map(area => (
                                        <option key={area} value={area} />
                                    ))}
                                </datalist>
                            </div>
                        </div>
                    </section>

                    {formError && (
                        <div className="flex items-start gap-2 rounded-2xl border border-rose-200 bg-rose-50 px-4 py-3 text-sm font-bold text-rose-700">
                            <AlertCircle className="mt-0.5 h-4 w-4 shrink-0" />
                            <span>{formError}</span>
                        </div>
                    )}
                </div>

                <DialogFooter className="shrink-0 flex-wrap items-center justify-between gap-3 border-t border-slate-200 bg-white px-4 py-3.5 sm:px-6">
                    <p className="hidden text-xs font-semibold text-slate-400 sm:block">
                        Bu soru yalnızca deneme havuzunda saklanır, soru bankasına eklenmez.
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
                        <Button
                            type="button"
                            onClick={handleSubmit}
                            disabled={isSaving}
                            className="h-11 rounded-xl bg-gradient-to-r from-emerald-500 to-teal-600 px-6 font-bold text-white shadow-md shadow-emerald-500/20 hover:brightness-105"
                        >
                            {isSaving ? <Loader2 className="mr-2 h-4 w-4 animate-spin" /> : <Save className="mr-2 h-4 w-4" />}
                            {isEditing ? 'Değişiklikleri Kaydet' : 'Havuza Ekle'}
                        </Button>
                    </div>
                </DialogFooter>
            </DialogContent>
        </Dialog>
    );
}
