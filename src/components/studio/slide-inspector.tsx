'use client';

import React, { useState, useEffect } from 'react';
import type { 
    LessonStep, HookQuestionStep, NotebookNoteStep, ProcessFlowStep, 
    ConceptMatrixStep, CategoryTableStep, CategoryTableColumn, McqStep, 
    TfStep, TrueFalseListStep, FitbStep, FlashcardStep, AnagramGameStep, 
    SentenceScrambleStep, VisualStep, VideoStep, HtmlSlideStep, IframeStep, AccordionStep,
    TopicOutlineStep, TopicOutlineItem
} from '@/lib/types';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Textarea } from '@/components/ui/textarea';
import { Badge } from '@/components/ui/badge';
import { 
    Sparkles, Loader2, Send, PlusCircle, Trash2, ChevronUp, 
    ChevronDown, CheckCircle2, XCircle, FileText, Wand2, Lightbulb, Clock,
    Eye, EyeOff, Layers, HelpCircle, BookOpen, Brain, Shuffle, Puzzle, Lock, Users
} from 'lucide-react';
import { cn, cleanForAnagram, scrambleAnagramWord, scrambleSentenceWords } from '@/lib/utils';
import { refineLessonStep } from '@/ai/flows/refine-lesson-step';
import { generateLessonContent } from '@/ai/flows/generate-lesson-content';
import { useToast } from '@/hooks/use-toast';
import { getDefaultStepMinutes } from '@/lib/lesson-step-validation';
import { getStepTypeMeta } from './slide-filmstrip';

export type SlideInspectorProps = {
    step: (LessonStep & { id: string }) | null;
    onUpdateStep: (updatedStep: LessonStep & { id: string }) => void;
    sourceText: string;
    setSourceText: (text: string) => void;
    htmlContent?: string;
    setHtmlContent?: (html: string) => void;
    topicTitle?: string;
    previousStepText?: string;
    courseId?: string;
    unitId?: string;
    topicId?: string;
};

export function SlideInspector({
    step,
    onUpdateStep,
    sourceText,
    setSourceText,
    htmlContent,
    setHtmlContent,
    topicTitle,
    previousStepText,
    courseId,
    unitId,
    topicId,
}: SlideInspectorProps) {
    const { toast } = useToast();
    const [aiPrompt, setAiPrompt] = useState('');
    const [isAiRefining, setIsAiRefining] = useState(false);
    const [contentMode, setContentMode] = useState<'list' | 'raw'>('list');
    const [isHtmlPreviewOpen, setIsHtmlPreviewOpen] = useState(true);
    const [isSourceTextOpen, setIsSourceTextOpen] = useState(false);
    const [isTopicHtmlOpen, setIsTopicHtmlOpen] = useState(false);
    const [isGeneratingScramble, setIsGeneratingScramble] = useState(false);
    const [scrambleCandidates, setScrambleCandidates] = useState<{ correctSentence: string; scrambledSentence: string }[]>([]);

    useEffect(() => {
        setScrambleCandidates([]);
    }, [step?.id]);

    const handleExtractScramble = async (source: 'previousStep' | 'sourceText') => {
        if (!step || step.type !== 'sentenceScramble') return;
        const textToUse = source === 'previousStep' ? (previousStepText || '') : (sourceText || '');
        if (!textToUse.trim()) {
            toast({ title: "Metin Bulunamadı", description: "Analiz edilecek kaynak metin bulunamadı.", variant: "destructive" });
            return;
        }
        setIsGeneratingScramble(true);
        try {
            const activeKey = (typeof window !== 'undefined' ? localStorage.getItem('custom_gemini_api_key') : '') || undefined;
            const activeModel = (typeof window !== 'undefined' ? localStorage.getItem('custom_gemini_model') : '') || 'gemini-3.6-flash';
            const res = await generateLessonContent({
                topicSummary: textToUse,
                modules: { sentenceScrambleQuestions: true },
                apiKey: activeKey,
                modelName: activeModel,
            });
            const items = (res.sentenceScrambleQuestions || [])
                .filter(q => q?.correctSentence?.trim())
                .map(q => ({
                    correctSentence: q.correctSentence.trim(),
                    scrambledSentence: scrambleSentenceWords(q.correctSentence.trim()),
                }));
            if (items.length > 0) {
                setScrambleCandidates(items);
                onUpdateStep({
                    ...step,
                    correctSentence: items[0].correctSentence,
                    scrambledSentence: items[0].scrambledSentence,
                });
                toast({
                    title: "Cümle Düzeltme Hazırlandı! 🧩",
                    description: `${source === 'previousStep' ? 'Önceki adımdan' : 'Kaynak metinden'} ${items.length} cümle üretildi.`
                });
            } else {
                toast({ title: "Uyarı", description: res.error || "Cümle üretilemedi.", variant: "destructive" });
            }
        } catch (err: any) {
            toast({ title: "Hata", description: err?.message || "Üretim hatası.", variant: "destructive" });
        } finally {
            setIsGeneratingScramble(false);
        }
    };

    if (!step) {
        return (
            <div className="flex flex-col h-full bg-white rounded-3xl border-2 border-slate-200 p-6 items-center justify-center text-center text-slate-500 shadow-sm">
                <Layers className="h-12 w-12 mx-auto mb-3 text-slate-300" />
                <h4 className="text-sm font-bold text-slate-800 mb-1">Slayt Seçilmedi</h4>
                <p className="text-xs text-slate-500">Düzenlemek için sol taraftaki şeritten bir slayta tıklayın.</p>
            </div>
        );
    }

    const meta = getStepTypeMeta(step.type);

    const handleFieldChange = (field: string, value: any) => {
        onUpdateStep({
            ...step,
            [field]: value,
        });
    };

    const handleArrayChange = (arrayField: string, index: number, subField: string | null, value: any) => {
        const currentArr = (step as any)[arrayField] ? [...(step as any)[arrayField]] : [];
        if (subField) {
            currentArr[index] = { ...currentArr[index], [subField]: value };
        } else {
            currentArr[index] = value;
        }
        onUpdateStep({
            ...step,
            [arrayField]: currentArr,
        });
    };

    const handleAddItemToArray = (arrayField: string, defaultItem: any) => {
        const currentArr = (step as any)[arrayField] ? [...(step as any)[arrayField]] : [];
        onUpdateStep({
            ...step,
            [arrayField]: [...currentArr, defaultItem],
        });
    };

    const handleRemoveItemFromArray = (arrayField: string, indexToRemove: number) => {
        const currentArr = (step as any)[arrayField] ? [...(step as any)[arrayField]] : [];
        onUpdateStep({
            ...step,
            [arrayField]: currentArr.filter((_: any, idx: number) => idx !== indexToRemove),
        });
    };

    const handleAiRefine = async (instructionToUse?: string) => {
        const finalInstruction = (instructionToUse || aiPrompt).trim();
        if (!finalInstruction || !step) return;

        setIsAiRefining(true);
        try {
            const activeKey = (typeof window !== 'undefined' ? localStorage.getItem('custom_gemini_api_key') : '') || undefined;
            const activeModel = (typeof window !== 'undefined' ? localStorage.getItem('custom_gemini_model') : '') || 'gemini-3.6-flash';

            const result = await refineLessonStep({
                currentStep: step,
                instruction: finalInstruction,
                topicTitle: topicTitle,
                sourceText: sourceText,
                apiKey: activeKey,
                modelName: activeModel,
            });

            if (result.error) {
                toast({
                    title: "Düzenleme Uyarısı",
                    description: result.error,
                    variant: "destructive"
                });
                return;
            }

            if (result.updatedStep) {
                onUpdateStep({
                    ...result.updatedStep,
                    id: step.id,
                });
                setAiPrompt('');
                toast({
                    title: "✨ Slayt Yapay Zekâ ile Güncellendi",
                    description: result.explanation,
                });
            }
        } catch (err: any) {
            toast({
                title: "Düzenleme Hatası",
                description: err.message || "Slayt düzenlenirken bir hata oluştu.",
                variant: "destructive"
            });
        } finally {
            setIsAiRefining(false);
        }
    };

    const parseSentences = (html: string): string[] => {
        if (!html || typeof html !== 'string') return [];
        if (typeof window === 'undefined') return [];
        try {
            const doc = new DOMParser().parseFromString(`<div>${html}</div>`, 'text/html');
            const lis = doc.querySelectorAll('li');
            if (lis.length > 0) {
                return Array.from(lis).map(li => li.textContent?.trim() || li.innerHTML.trim()).filter(Boolean);
            }
            const ps = doc.querySelectorAll('p');
            if (ps.length > 0) {
                return Array.from(ps).map(p => p.textContent?.trim() || p.innerHTML.trim()).filter(Boolean);
            }
        } catch (e) {}
        return html.split('\n').map(s => s.trim()).filter(Boolean);
    };

    const updateSentences = (sentences: string[]) => {
        const html = `<ul>${sentences.map(s => `<li>${s.replace(/^<li>|<\/li>$/g, '')}</li>`).join('')}</ul>`;
        handleFieldChange('content', html);
    };

    return (
        <div className="flex flex-col h-full bg-white rounded-3xl border-2 border-slate-200 overflow-hidden shadow-sm">
            {/* Inspector Header */}
            <div className="p-3.5 border-b border-slate-200 bg-slate-50/90 flex items-center justify-between flex-shrink-0">
                <div className="flex items-center gap-2">
                    <span className={cn("inline-flex items-center gap-1.5 text-xs font-black px-2.5 py-0.5 rounded-lg border", meta.color)}>
                        {meta.icon}
                        <span>{meta.label}</span>
                    </span>
                    <span className="text-xs font-black text-slate-800">Slayt Özellikleri</span>
                </div>
            </div>

            {/* Scrollable Form Body */}
            <div className="flex-1 overflow-y-auto p-4 space-y-4">
                
                {/* Slayt Başlığı */}
                <div className="space-y-1.5">
                    <Label className="text-[11px] font-black uppercase text-slate-500 tracking-wider">
                        Slayt Başlığı
                    </Label>
                    <Input
                        value={step.title || ''}
                        onChange={(e) => handleFieldChange('title', e.target.value)}
                        placeholder="Slayt başlığı girin..."
                        className="bg-slate-50 border-slate-200 text-slate-900 font-bold text-sm h-10 rounded-xl focus:bg-white focus:border-indigo-500"
                    />
                </div>

                {/* Öğretmen alanları: planlanan süre + ders planında görünen not */}
                <div className="space-y-2.5 rounded-2xl border border-amber-200 bg-gradient-to-br from-amber-50/90 via-white to-indigo-50/70 p-3">
                    <div className="flex items-center justify-between gap-2">
                        <span className="flex items-center gap-1.5 text-[11px] font-black uppercase tracking-wider text-amber-900">
                            <Lightbulb className="h-3.5 w-3.5 text-amber-600" /> Öğretmen Notu &amp; Süre
                        </span>
                        <span className="rounded-full border border-amber-200 bg-white/80 px-2 py-0.5 text-[9px] font-black text-amber-700">
                            Öğrenciye görünmez
                        </span>
                    </div>
                    <div className="flex items-center gap-2">
                        <Label htmlFor="inspector-duration" className="flex shrink-0 items-center gap-1 text-[10px] font-black uppercase tracking-wider text-slate-500">
                            <Clock className="h-3 w-3" /> Süre (dk)
                        </Label>
                        <Input
                            id="inspector-duration"
                            type="number"
                            min={0}
                            max={90}
                            step={1}
                            value={step.durationMinutes ?? ''}
                            onChange={(e) => {
                                const raw = e.target.value;
                                handleFieldChange('durationMinutes', raw === '' ? undefined : Number(raw));
                            }}
                            placeholder={`Otomatik (~${getDefaultStepMinutes(step)} dk)`}
                            className="h-8 rounded-lg border-slate-200 bg-white text-xs font-bold text-slate-900 focus:border-amber-400"
                        />
                    </div>
                    <div className="space-y-1">
                        <Label htmlFor="inspector-teacher-note" className="text-[10px] font-black uppercase tracking-wider text-slate-500">
                            Öğretmen Notu
                        </Label>
                        <Textarea
                            id="inspector-teacher-note"
                            value={step.teacherNote || ''}
                            onChange={(e) => handleFieldChange('teacherNote', e.target.value)}
                            rows={2}
                            placeholder="Ders planında ve öğretmen notlarında görünecek hatırlatma..."
                            className="min-h-[58px] resize-y rounded-xl border-slate-200 bg-white text-xs leading-relaxed text-slate-900 placeholder:text-slate-400 focus:border-amber-400"
                        />
                    </div>
                </div>

                {/* ══ SLAYT GÖRÜNÜRLÜĞÜ (ÖĞRENCİ vs SADECE ÖĞRETMEN) ══ */}
                <div className="p-3 rounded-2xl bg-slate-50 border border-slate-200 flex items-center justify-between gap-2">
                    <div className="flex items-center gap-2.5 min-w-0">
                        <div className={cn(
                            "w-8 h-8 rounded-xl flex items-center justify-center shrink-0 border",
                            (step.isPublished ?? true)
                                ? "bg-emerald-50 border-emerald-200 text-emerald-600"
                                : "bg-amber-50 border-amber-200 text-amber-600"
                        )}>
                            {(step.isPublished ?? true) ? <Users className="w-4 h-4" /> : <Lock className="w-4 h-4" />}
                        </div>
                        <div className="flex flex-col min-w-0">
                            <span className="text-xs font-bold text-slate-800">
                                {(step.isPublished ?? true) ? "Öğrenciye Açık" : "Öğrencide Gizli"}
                            </span>
                            <span className="text-[10px] text-slate-500 truncate">
                                {(step.isPublished ?? true) 
                                    ? "Öğrenci ve öğretmen görür" 
                                    : "Sadece tahtada öğretmen görür"}
                            </span>
                        </div>
                    </div>
                    <Button
                        type="button"
                        variant="ghost"
                        size="sm"
                        onClick={() => handleFieldChange('isPublished', !(step.isPublished ?? true))}
                        className={cn(
                            "h-8 px-2.5 text-xs font-bold rounded-xl border transition-all cursor-pointer shrink-0",
                            (step.isPublished ?? true)
                                ? "bg-white hover:bg-amber-50 hover:border-amber-300 hover:text-amber-700 text-slate-600 border-slate-200"
                                : "bg-amber-100 hover:bg-emerald-50 hover:border-emerald-300 hover:text-emerald-700 text-amber-800 border-amber-300"
                        )}
                    >
                        {(step.isPublished ?? true) ? (
                            <span className="flex items-center gap-1"><EyeOff className="w-3.5 h-3.5" /> Gizle</span>
                        ) : (
                            <span className="flex items-center gap-1"><Eye className="w-3.5 h-3.5 text-emerald-600" /> Öğrenciye Aç</span>
                        )}
                    </Button>
                </div>

                {/* ══ AI İLE BU SLAYTI DÜZENLE KUTUSU ══ */}
                <div className="p-3 rounded-2xl bg-gradient-to-br from-indigo-50/90 via-white to-purple-50/90 border-2 border-indigo-200/80 space-y-2">
                    <div className="flex items-center gap-1.5 text-xs font-black text-indigo-700">
                        <Sparkles className="w-3.5 h-3.5 text-indigo-600" />
                        <span>AI ile Bu Slaytı Geliştir</span>
                    </div>

                    <div className="flex gap-1.5">
                        <Input
                            value={aiPrompt}
                            onChange={(e) => setAiPrompt(e.target.value)}
                            onKeyDown={(e) => {
                                if (e.key === 'Enter' && !e.shiftKey) {
                                    e.preventDefault();
                                    handleAiRefine();
                                }
                            }}
                            placeholder="Örn: Konuyla ilgili Arapça ayet ve mealini ekle..."
                            className="bg-white border-indigo-200 text-xs text-slate-900 placeholder:text-slate-400 h-8 rounded-xl flex-1 focus:border-indigo-500"
                        />
                        <Button
                            size="sm"
                            type="button"
                            onClick={() => handleAiRefine()}
                            disabled={isAiRefining || !aiPrompt.trim()}
                            className="bg-gradient-to-r from-purple-600 to-indigo-600 text-white font-bold text-xs h-8 px-3 rounded-xl cursor-pointer disabled:opacity-40"
                        >
                            {isAiRefining ? <Loader2 className="w-3.5 h-3.5 animate-spin" /> : <Send className="w-3.5 h-3.5" />}
                        </Button>
                    </div>

                    {/* Hızlı AI Komut Çipleri */}
                    <div className="flex flex-wrap gap-1 pt-1">
                        {[
                            "Kısalt ve öğrenci seviyesine uygun sadeleştir",
                            "Konuyla ilgili Arapça ayet/hadis ve meal ekle",
                            "Deftere yazılacak özet maddeler çıkar",
                            "Çeldiricileri ve açıklamaları güçlendir",
                        ].map((chip, idx) => (
                            <button
                                key={idx}
                                type="button"
                                disabled={isAiRefining}
                                onClick={() => handleAiRefine(chip)}
                                className="text-[10px] font-semibold px-2 py-1 rounded-lg bg-white hover:bg-indigo-50 border border-indigo-200 hover:border-indigo-400 text-slate-700 hover:text-indigo-800 transition-colors cursor-pointer text-left disabled:opacity-50"
                            >
                                ✨ {chip}
                            </button>
                        ))}
                    </div>
                </div>

                {/* ══ SLAYT TÜRÜNE ÖZEL ALANLAR ══ */}
                <div className="pt-2">
                    {/* 0. topicOutline */}
                    {step.type === 'topicOutline' && (
                        <div className="space-y-4">
                            <div className="space-y-1.5">
                                <Label className="text-xs text-blue-700 font-bold">ℹ️ Açıklama / Alt Başlık</Label>
                                <Input
                                    value={(step as TopicOutlineStep).description || ''}
                                    onChange={e => handleFieldChange('description', e.target.value)}
                                    placeholder="Örn: Bu derste öğreneceğimiz ana başlıklar..."
                                    className="bg-white border-slate-200 text-slate-900 text-xs"
                                />
                            </div>

                            <div className="space-y-2 pt-1">
                                <div className="flex items-center justify-between">
                                    <Label className="text-xs text-blue-700 font-bold uppercase tracking-wider flex items-center gap-1">
                                        <Layers className="w-3.5 h-3.5 text-blue-600" />
                                        Başlık Kartları ({((step as TopicOutlineStep).items || []).length})
                                    </Label>
                                    <Button
                                        type="button"
                                        size="sm"
                                        variant="outline"
                                        className="h-7 text-xs border-blue-200 text-blue-700 hover:bg-blue-50 gap-1 cursor-pointer"
                                        onClick={() => {
                                            const items = ((step as TopicOutlineStep).items || []);
                                            const nextNum = items.length + 1;
                                            handleFieldChange('items', [
                                                ...items,
                                                { number: nextNum, title: `${nextNum}. Yeni Başlık` }
                                            ]);
                                        }}
                                    >
                                        <PlusCircle className="w-3 h-3" /> Kart Ekle
                                    </Button>
                                </div>

                                <div className="space-y-2 max-h-[300px] overflow-y-auto pr-1">
                                    {(((step as TopicOutlineStep).items || []) as TopicOutlineItem[]).map((item, idx) => {
                                        const title = typeof item === 'string' ? item : item.title;
                                        const num = (typeof item === 'object' && item.number) ? item.number : idx + 1;
                                        return (
                                            <div key={idx} className="flex items-center gap-2 p-2 rounded-xl bg-slate-50 border-slate-200 border">
                                                <div className="w-7 h-7 rounded-lg bg-blue-50 border border-blue-200 flex items-center justify-center text-blue-700 font-black text-xs shrink-0">
                                                    {num}
                                                </div>
                                                <Input
                                                    value={title}
                                                    onChange={e => {
                                                        const items = [...((step as TopicOutlineStep).items || [])];
                                                        const curr = typeof items[idx] === 'string' ? { title: items[idx] as unknown as string, number: idx + 1 } : { ...items[idx] };
                                                        items[idx] = { ...curr, title: e.target.value };
                                                        handleFieldChange('items', items);
                                                    }}
                                                    placeholder="Başlık..."
                                                    className="bg-white border-slate-200 text-slate-900 text-xs h-8 flex-1"
                                                />
                                                <Button
                                                    type="button"
                                                    size="icon"
                                                    variant="ghost"
                                                    className="h-7 w-7 text-slate-400 hover:text-red-400 hover:bg-red-500/10 shrink-0"
                                                    disabled={((step as TopicOutlineStep).items || []).length <= 1}
                                                    onClick={() => {
                                                        const items = ((step as TopicOutlineStep).items || []).filter((_, i) => i !== idx);
                                                        const reindexed = items.map((it, i) => ({
                                                            ...(typeof it === 'string' ? { title: it } : it),
                                                            number: i + 1
                                                        }));
                                                        handleFieldChange('items', reindexed);
                                                    }}
                                                >
                                                    <Trash2 className="w-3.5 h-3.5" />
                                                </Button>
                                            </div>
                                        );
                                    })}
                                </div>
                            </div>
                        </div>
                    )}

                    {/* 1. hookQuestion */}
                    {step.type === 'hookQuestion' && (
                        <div className="space-y-3">
                            <div className="space-y-1.5">
                                <Label className="text-xs text-amber-700 font-bold">🏷️ Üst Rozet / Etiket</Label>
                                <Input
                                    value={(step as HookQuestionStep).tag || ''}
                                    onChange={e => handleFieldChange('tag', e.target.value)}
                                    placeholder="Örn: 🤔 Derse Başlarken: Bir Düşünelim!"
                                    className="bg-white border-slate-200 text-slate-900 text-xs"
                                />
                            </div>
                            <div className="space-y-1.5">
                                <Label className="text-xs text-slate-700 font-bold">❓ Giriş & Merak Sorusu Metni</Label>
                                <Textarea
                                    value={(step as HookQuestionStep).question || ''}
                                    onChange={e => handleFieldChange('question', e.target.value)}
                                    placeholder="Dikkat çekici soru metnini yazın..."
                                    className="bg-white border-slate-200 text-slate-900 min-h-[90px] text-xs font-semibold"
                                />
                            </div>
                            <div className="space-y-1.5">
                                <Label className="text-xs text-amber-700 font-bold">💡 Tartışma & Düşünme İpucu</Label>
                                <Textarea
                                    value={(step as HookQuestionStep).thoughtStarter || ''}
                                    onChange={e => handleFieldChange('thoughtStarter', e.target.value)}
                                    placeholder="Öğrencilerin tartışması için ipucu..."
                                    className="bg-white border-slate-200 text-slate-900 min-h-[70px] text-xs"
                                />
                            </div>
                        </div>
                    )}

                    {/* 2. notebookNote */}
                    {step.type === 'notebookNote' && (
                        <div className="space-y-3">
                            <div className="space-y-1.5">
                                <Label className="text-xs text-emerald-700 font-bold">✏️ Defter Başlığı</Label>
                                <Input
                                    value={(step as NotebookNoteStep).noteTitle || ''}
                                    onChange={e => handleFieldChange('noteTitle', e.target.value)}
                                    placeholder="Örn: Dersin En Önemli Özet Maddeleri"
                                    className="bg-white border-slate-200 text-slate-900 text-xs font-bold"
                                />
                            </div>
                            <div className="space-y-2">
                                <div className="flex items-center justify-between">
                                    <Label className="text-xs text-slate-700 font-bold">Deftere Yazılacak Maddeler</Label>
                                    <Button
                                        size="sm"
                                        type="button"
                                        onClick={() => handleAddItemToArray('notes', `${((step as NotebookNoteStep).notes || []).length + 1}. Yeni kural...`)}
                                        className="h-6 text-[10px] bg-emerald-600 hover:bg-emerald-500 text-white rounded-lg px-2"
                                    >
                                        + Madde Ekle
                                    </Button>
                                </div>
                                {((step as NotebookNoteStep).notes || []).map((note, nIdx) => (
                                    <div key={nIdx} className="flex items-center gap-1.5">
                                        <span className="text-[10px] font-mono text-emerald-700 w-4">{nIdx + 1}.</span>
                                        <Input
                                            value={note}
                                            onChange={e => handleArrayChange('notes', nIdx, null, e.target.value)}
                                            className="bg-white border-slate-200 text-slate-900 text-xs flex-1 h-8"
                                        />
                                        <Button
                                            variant="ghost"
                                            size="icon"
                                            onClick={() => handleRemoveItemFromArray('notes', nIdx)}
                                            className="h-7 w-7 text-slate-500 hover:text-rose-700 p-0"
                                        >
                                            <Trash2 className="h-3 w-3" />
                                        </Button>
                                    </div>
                                ))}
                            </div>
                        </div>
                    )}

                    {/* 3. categoryTable */}
                    {step.type === 'categoryTable' && (
                        <div className="space-y-3">
                            <div className="space-y-1.5">
                                <Label className="text-xs text-teal-700 font-bold">Tablo Başlığı</Label>
                                <Input
                                    value={(step as CategoryTableStep).tableTitle || ''}
                                    onChange={e => handleFieldChange('tableTitle', e.target.value)}
                                    className="bg-white border-slate-200 text-slate-900 text-xs font-bold"
                                />
                            </div>
                            <div className="space-y-2">
                                <div className="flex items-center justify-between">
                                    <Label className="text-xs text-slate-700 font-bold">Kategoriler / Sütunlar</Label>
                                    <Button
                                        size="sm"
                                        type="button"
                                        onClick={() => handleAddItemToArray('categories', { name: 'Yeni Kategori', badge: 'Önemli', color: 'indigo', items: ['Madde 1', 'Madde 2'] })}
                                        className="h-6 text-[10px] bg-teal-600 hover:bg-teal-500 text-white rounded-lg px-2"
                                    >
                                        + Kategori Ekle
                                    </Button>
                                </div>
                                {((step as CategoryTableStep).categories || []).map((cat, cIdx) => (
                                    <div key={cIdx} className="p-2.5 rounded-xl bg-slate-50 border border-slate-200 space-y-2">
                                        <div className="flex items-center justify-between gap-2">
                                            <Input
                                                value={cat.name}
                                                onChange={e => handleArrayChange('categories', cIdx, 'name', e.target.value)}
                                                placeholder="Kategori Adı"
                                                className="bg-white border-slate-200 text-slate-900 text-xs font-bold h-7 flex-1"
                                            />
                                            <Button
                                                variant="ghost"
                                                size="icon"
                                                onClick={() => handleRemoveItemFromArray('categories', cIdx)}
                                                className="h-7 w-7 text-slate-500 hover:text-rose-700 p-0"
                                            >
                                                <Trash2 className="h-3 w-3" />
                                            </Button>
                                        </div>
                                        <Textarea
                                            value={(cat.items || []).join('\n')}
                                            onChange={e => handleArrayChange('categories', cIdx, 'items', e.target.value.split('\n').filter(Boolean))}
                                            placeholder="Her satıra bir madde yazın..."
                                            className="bg-white border-slate-200 text-slate-900 text-xs min-h-[60px]"
                                        />
                                    </div>
                                ))}
                            </div>
                        </div>
                    )}

                    {/* 4. processFlow */}
                    {step.type === 'processFlow' && (
                        <div className="space-y-3">
                            <div className="flex items-center justify-between">
                                <Label className="text-xs text-blue-700 font-bold">Aşama & Yol Haritası</Label>
                                <Button
                                    size="sm"
                                    type="button"
                                    onClick={() => {
                                        const currentSteps = (step as ProcessFlowStep).steps || [];
                                        handleAddItemToArray('steps', { stepNumber: currentSteps.length + 1, title: `${currentSteps.length + 1}. Aşama`, description: 'Açıklama...' });
                                    }}
                                    className="h-6 text-[10px] bg-blue-600 hover:bg-blue-500 text-white rounded-lg px-2"
                                >
                                    + Aşama Ekle
                                </Button>
                            </div>
                            {((step as ProcessFlowStep).steps || []).map((st, sIdx) => (
                                <div key={sIdx} className="p-2.5 rounded-xl bg-slate-50 border border-slate-200 space-y-1.5">
                                    <div className="flex items-center gap-1.5">
                                        <span className="text-[10px] font-black text-blue-700 font-mono">#{sIdx + 1}</span>
                                        <Input
                                            value={st.title}
                                            onChange={e => handleArrayChange('steps', sIdx, 'title', e.target.value)}
                                            placeholder="Aşama Başlığı"
                                            className="bg-white border-slate-200 text-slate-900 text-xs font-bold h-7 flex-1"
                                        />
                                        <Button
                                            variant="ghost"
                                            size="icon"
                                            onClick={() => handleRemoveItemFromArray('steps', sIdx)}
                                            className="h-7 w-7 text-slate-500 hover:text-rose-700 p-0"
                                        >
                                            <Trash2 className="h-3 w-3" />
                                        </Button>
                                    </div>
                                    <Textarea
                                        value={st.description}
                                        onChange={e => handleArrayChange('steps', sIdx, 'description', e.target.value)}
                                        placeholder="Aşama açıklaması..."
                                        className="bg-white border-slate-200 text-slate-900 text-xs min-h-[50px]"
                                    />
                                </div>
                            ))}
                        </div>
                    )}

                    {/* 5. mcq (Çoktan Seçmeli) */}
                    {step.type === 'mcq' && (
                        <div className="space-y-3">
                            <div className="space-y-1.5">
                                <Label className="text-xs text-violet-700 font-bold">Soru Metni</Label>
                                <Textarea
                                    value={(step as McqStep).question || ''}
                                    onChange={e => handleFieldChange('question', e.target.value)}
                                    placeholder="Soru metnini yazın..."
                                    className="bg-white border-slate-200 text-slate-900 text-xs min-h-[80px]"
                                />
                            </div>
                            <div className="space-y-2">
                                <Label className="text-xs text-slate-700 font-bold">Seçenekler (Doğru olanı işaretleyin)</Label>
                                {((step as McqStep).options || []).map((opt, oIdx) => {
                                    const letter = String.fromCharCode(65 + oIdx);
                                    const isCorrect = (step as McqStep).correctAnswer === opt;
                                    return (
                                        <div key={oIdx} className="flex items-center gap-1.5">
                                            <button
                                                type="button"
                                                onClick={() => handleFieldChange('correctAnswer', opt)}
                                                className={cn(
                                                    "w-7 h-7 rounded-lg text-xs font-black flex items-center justify-center border transition-all cursor-pointer",
                                                    isCorrect ? "bg-emerald-500 text-white border-emerald-400" : "bg-slate-100 text-slate-600 border-slate-200"
                                                )}
                                                title="Doğru Cevap Olarak İşaretle"
                                            >
                                                {letter}
                                            </button>
                                            <Input
                                                value={opt}
                                                onChange={e => {
                                                    const newOpts = [...(step as McqStep).options];
                                                    const oldVal = newOpts[oIdx];
                                                    newOpts[oIdx] = e.target.value;
                                                    handleFieldChange('options', newOpts);
                                                    if ((step as McqStep).correctAnswer === oldVal) {
                                                        handleFieldChange('correctAnswer', e.target.value);
                                                    }
                                                }}
                                                className="bg-white border-slate-200 text-slate-900 text-xs h-8 flex-1"
                                            />
                                        </div>
                                    );
                                })}
                            </div>
                        </div>
                    )}

                    {/* 6. tf (Doğru / Yanlış) */}
                    {step.type === 'tf' && (
                        <div className="space-y-3">
                            <div className="space-y-1.5">
                                <Label className="text-xs text-rose-700 font-bold">İfade Metni</Label>
                                <Textarea
                                    value={(step as TfStep).statement || ''}
                                    onChange={e => handleFieldChange('statement', e.target.value)}
                                    placeholder="Doğru/Yanlış ifadesini yazın..."
                                    className="bg-white border-slate-200 text-slate-900 text-xs min-h-[80px]"
                                />
                            </div>
                            <div className="space-y-1.5">
                                <Label className="text-xs text-slate-700 font-bold">Doğru Cevap</Label>
                                <div className="flex gap-2">
                                    <button
                                        type="button"
                                        onClick={() => handleFieldChange('isTrue', true)}
                                        className={cn(
                                            "flex-1 py-2 rounded-xl text-xs font-bold border transition-all flex items-center justify-center gap-1.5 cursor-pointer",
                                            (step as TfStep).isTrue ? "bg-emerald-600 text-white border-emerald-400" : "bg-slate-100 text-slate-600 border-slate-200"
                                        )}
                                    >
                                        <CheckCircle2 className="w-4 h-4" /> Doğru
                                    </button>
                                    <button
                                        type="button"
                                        onClick={() => handleFieldChange('isTrue', false)}
                                        className={cn(
                                            "flex-1 py-2 rounded-xl text-xs font-bold border transition-all flex items-center justify-center gap-1.5 cursor-pointer",
                                            !(step as TfStep).isTrue ? "bg-rose-600 text-white border-rose-400" : "bg-slate-100 text-slate-600 border-slate-200"
                                        )}
                                    >
                                        <XCircle className="w-4 h-4" /> Yanlış
                                    </button>
                                </div>
                            </div>
                        </div>
                    )}

                    {/* 7. content (Metin / Cümleler) */}
                    {step.type === 'content' && (
                        <div className="space-y-3">
                            <div className="flex items-center justify-between">
                                <Label className="text-xs text-sky-700 font-bold">Metin & Cümleler</Label>
                                <Button
                                    size="sm"
                                    variant="outline"
                                    onClick={() => setContentMode(m => m === 'list' ? 'raw' : 'list')}
                                    className="h-6 text-[10px] border-slate-200 bg-white text-slate-700 hover:bg-slate-100"
                                >
                                    {contentMode === 'list' ? '📝 Kod / HTML' : '✨ Cümle Listesi'}
                                </Button>
                            </div>

                            {contentMode === 'list' ? (
                                <div className="space-y-2">
                                    {parseSentences((step as any).content || '').map((sent, sIdx, arr) => (
                                        <div key={sIdx} className="flex items-start gap-1.5">
                                            <span className="text-[10px] font-mono text-sky-700 w-4 pt-2">{sIdx + 1}.</span>
                                            <Textarea
                                                value={sent}
                                                onChange={e => {
                                                    const updated = [...arr];
                                                    updated[sIdx] = e.target.value;
                                                    updateSentences(updated);
                                                }}
                                                className="bg-white border-slate-200 text-slate-900 text-xs min-h-[50px] flex-1"
                                            />
                                            <Button
                                                variant="ghost"
                                                size="icon"
                                                onClick={() => updateSentences(arr.filter((_, idx) => idx !== sIdx))}
                                                className="h-7 w-7 text-slate-500 hover:text-rose-700 p-0 mt-1"
                                            >
                                                <Trash2 className="h-3 w-3" />
                                            </Button>
                                        </div>
                                    ))}
                                    <Button
                                        size="sm"
                                        type="button"
                                        onClick={() => updateSentences([...parseSentences((step as any).content || ''), 'Yeni açıklama cümlesi...'])}
                                        className="w-full h-8 text-xs bg-sky-50 border border-dashed border-sky-300 text-sky-700 hover:bg-sky-100"
                                    >
                                        + Yeni Cümle Ekle
                                    </Button>
                                </div>
                            ) : (
                                <Textarea
                                    value={(step as any).content || ''}
                                    onChange={e => handleFieldChange('content', e.target.value)}
                                    placeholder="HTML etiketli metin..."
                                    className="bg-white border-slate-200 text-slate-900 text-xs font-mono min-h-[160px]"
                                />
                            )}
                        </div>
                    )}

                    {/* 8. htmlSlide */}
                    {step.type === 'htmlSlide' && (
                        <div className="space-y-2">
                            <Label className="text-xs text-sky-700 font-bold">İnteraktif HTML Kodu</Label>
                            <Textarea
                                value={(step as HtmlSlideStep).htmlContent || ''}
                                onChange={e => handleFieldChange('htmlContent', e.target.value)}
                                placeholder="HTML & CSS kodunu buraya yapıştırın..."
                                className="bg-white border-slate-200 text-slate-900 font-mono text-xs min-h-[220px]"
                            />
                        </div>
                    )}

                    {/* 9. flashcard */}
                    {step.type === 'flashcard' && (
                        <div className="space-y-2">
                            <div className="flex items-center justify-between">
                                <Label className="text-xs text-emerald-700 font-bold">Bilgi Kartları</Label>
                                <Button
                                    size="sm"
                                    type="button"
                                    onClick={() => handleAddItemToArray('cards', { term: 'Yeni Terim', definition: 'Yeni Tanım' })}
                                    className="h-6 text-[10px] bg-emerald-600 text-white rounded-lg px-2"
                                >
                                    + Kart Ekle
                                </Button>
                            </div>
                            {((step as FlashcardStep).cards || []).map((card, cIdx) => (
                                <div key={cIdx} className="p-2 rounded-xl bg-slate-50 border border-slate-200 space-y-1.5">
                                    <div className="flex items-center gap-1.5">
                                        <Input
                                            value={card.term}
                                            onChange={e => handleArrayChange('cards', cIdx, 'term', e.target.value)}
                                            placeholder="Ön Yüz (Terim)"
                                            className="bg-white border-slate-200 text-slate-900 text-xs font-bold h-7 flex-1"
                                        />
                                        <Button
                                            variant="ghost"
                                            size="icon"
                                            onClick={() => handleRemoveItemFromArray('cards', cIdx)}
                                            className="h-7 w-7 text-slate-500 hover:text-rose-700 p-0"
                                        >
                                            <Trash2 className="h-3 w-3" />
                                        </Button>
                                    </div>
                                    <Textarea
                                        value={card.definition}
                                        onChange={e => handleArrayChange('cards', cIdx, 'definition', e.target.value)}
                                        placeholder="Arka Yüz (Tanım / Açıklama)"
                                        className="bg-white border-slate-200 text-slate-900 text-xs min-h-[45px]"
                                    />
                                </div>
                            ))}
                        </div>
                    )}

                    {/* 10. conceptExplanation */}
                    {step.type === 'conceptExplanation' && (
                        <div className="space-y-2">
                            <div className="flex items-center justify-between">
                                <Label className="text-xs text-indigo-700 font-bold">Kavram Açıklamaları</Label>
                                <Button
                                    size="sm"
                                    type="button"
                                    onClick={() => handleAddItemToArray('items', { concept: 'Yeni Kavram', definition: 'Kavramın açıklaması...' })}
                                    className="h-6 text-[10px] bg-indigo-600 text-white rounded-lg px-2"
                                >
                                    + Kavram Ekle
                                </Button>
                            </div>
                            {((step as any).items || []).map((item: any, iIdx: number) => (
                                <div key={iIdx} className="p-2.5 rounded-xl bg-slate-50 border border-slate-200 space-y-1.5">
                                    <div className="flex items-center gap-1.5">
                                        <Input
                                            value={item.concept}
                                            onChange={e => handleArrayChange('items', iIdx, 'concept', e.target.value)}
                                            placeholder="Kavram Adı"
                                            className="bg-white border-slate-200 text-slate-900 text-xs font-bold h-7 flex-1"
                                        />
                                        <Button
                                            variant="ghost"
                                            size="icon"
                                            onClick={() => handleRemoveItemFromArray('items', iIdx)}
                                            className="h-7 w-7 text-slate-500 hover:text-rose-700 p-0"
                                        >
                                            <Trash2 className="h-3 w-3" />
                                        </Button>
                                    </div>
                                    <Textarea
                                        value={item.definition}
                                        onChange={e => handleArrayChange('items', iIdx, 'definition', e.target.value)}
                                        placeholder="Tanım / Açıklama"
                                        className="bg-white border-slate-200 text-slate-900 text-xs min-h-[45px]"
                                    />
                                </div>
                            ))}
                        </div>
                    )}

                    {/* 11. conceptMatrix (4 Boyut) */}
                    {step.type === 'conceptMatrix' && (
                        <div className="space-y-3">
                            <div className="space-y-1">
                                <Label className="text-xs text-purple-700 font-bold">Konu Başlığı</Label>
                                <Input
                                    value={(step as any).topicName || ''}
                                    onChange={e => handleFieldChange('topicName', e.target.value)}
                                    placeholder="Analiz edilen konu adı..."
                                    className="bg-white border-slate-200 text-slate-900 text-xs h-8"
                                />
                            </div>
                            <div className="space-y-2">
                                <Label className="text-xs text-slate-700 font-bold">4 Kadran</Label>
                                {((step as any).quadrants || []).map((q: any, qIdx: number) => (
                                    <div key={qIdx} className="p-2 rounded-xl bg-slate-50 border border-slate-200 space-y-1.5">
                                        <Input
                                            value={q.label}
                                            onChange={e => handleArrayChange('quadrants', qIdx, 'label', e.target.value)}
                                            placeholder="Kadran Başlığı (Örn: 1. Nedir?)"
                                            className="bg-white border-slate-200 text-slate-900 text-xs font-bold h-7"
                                        />
                                        <Textarea
                                            value={q.content}
                                            onChange={e => handleArrayChange('quadrants', qIdx, 'content', e.target.value)}
                                            placeholder="Kadran içeriği..."
                                            className="bg-white border-slate-200 text-slate-900 text-xs min-h-[45px]"
                                        />
                                    </div>
                                ))}
                            </div>
                        </div>
                    )}

                    {/* 12. matching (Kavram - Tanım Eşleştirme) */}
                    {(step.type === 'matching' || (step as any).type === 'conceptMatching') && (
                        <div className="space-y-2">
                            <div className="flex items-center justify-between">
                                <Label className="text-xs text-amber-700 font-bold">Eşleştirme Çiftleri</Label>
                                <Button
                                    size="sm"
                                    type="button"
                                    onClick={() => handleAddItemToArray('pairs', { concept: 'Kavram', definition: 'Tanım' })}
                                    className="h-6 text-[10px] bg-amber-600 text-white rounded-lg px-2"
                                >
                                    + Çift Ekle
                                </Button>
                            </div>
                            {((step as any).pairs || []).map((p: any, pIdx: number) => (
                                <div key={pIdx} className="p-2 rounded-xl bg-slate-50 border border-slate-200 space-y-1.5">
                                    <div className="flex items-center gap-1.5">
                                        <Input
                                            value={p.concept}
                                            onChange={e => handleArrayChange('pairs', pIdx, 'concept', e.target.value)}
                                            placeholder="Kavram / Sol Taraf"
                                            className="bg-white border-slate-200 text-slate-900 text-xs font-bold h-7 flex-1"
                                        />
                                        <Button
                                            variant="ghost"
                                            size="icon"
                                            onClick={() => handleRemoveItemFromArray('pairs', pIdx)}
                                            className="h-7 w-7 text-slate-500 hover:text-rose-700 p-0"
                                        >
                                            <Trash2 className="h-3 w-3" />
                                        </Button>
                                    </div>
                                    <Textarea
                                        value={p.definition}
                                        onChange={e => handleArrayChange('pairs', pIdx, 'definition', e.target.value)}
                                        placeholder="Tanım / Sağ Taraf"
                                        className="bg-white border-slate-200 text-slate-900 text-xs min-h-[40px]"
                                    />
                                </div>
                            ))}
                        </div>
                    )}

                    {/* 13. trueFalseList */}
                    {step.type === 'trueFalseList' && (
                        <div className="space-y-2">
                            <div className="flex items-center justify-between">
                                <Label className="text-xs text-purple-700 font-bold">Doğru / Yanlış İfadeleri</Label>
                                <Button
                                    size="sm"
                                    type="button"
                                    onClick={() => handleAddItemToArray('questions', { statement: 'Yeni ifade metni...', isTrue: true })}
                                    className="h-6 text-[10px] bg-purple-600 text-white rounded-lg px-2"
                                >
                                    + İfade Ekle
                                </Button>
                            </div>
                            {((step as any).questions || []).map((q: any, qIdx: number) => (
                                <div key={qIdx} className="p-2.5 rounded-xl bg-slate-50 border border-slate-200 space-y-2">
                                    <div className="flex items-start gap-1.5">
                                        <span className="text-[10px] font-mono text-purple-700 pt-1">{qIdx + 1}.</span>
                                        <Textarea
                                            value={q.statement}
                                            onChange={e => handleArrayChange('questions', qIdx, 'statement', e.target.value)}
                                            placeholder="İfade metni..."
                                            className="bg-white border-slate-200 text-slate-900 text-xs min-h-[45px] flex-1"
                                        />
                                        <Button
                                            variant="ghost"
                                            size="icon"
                                            onClick={() => handleRemoveItemFromArray('questions', qIdx)}
                                            className="h-7 w-7 text-slate-500 hover:text-rose-700 p-0"
                                        >
                                            <Trash2 className="h-3 w-3" />
                                        </Button>
                                    </div>
                                    <div className="flex gap-2">
                                        <button
                                            type="button"
                                            onClick={() => handleArrayChange('questions', qIdx, 'isTrue', true)}
                                            className={cn(
                                                "flex-1 py-1 rounded-lg text-xs font-bold border transition-all flex items-center justify-center gap-1",
                                                q.isTrue ? "bg-emerald-600 text-white border-emerald-400" : "bg-slate-100 text-slate-500 border-slate-200"
                                            )}
                                        >
                                            <CheckCircle2 className="w-3 h-3" /> Doğru
                                        </button>
                                        <button
                                            type="button"
                                            onClick={() => handleArrayChange('questions', qIdx, 'isTrue', false)}
                                            className={cn(
                                                "flex-1 py-1 rounded-lg text-xs font-bold border transition-all flex items-center justify-center gap-1",
                                                !q.isTrue ? "bg-rose-600 text-white border-rose-400" : "bg-slate-100 text-slate-500 border-slate-200"
                                            )}
                                        >
                                            <XCircle className="w-3 h-3" /> Yanlış
                                        </button>
                                    </div>
                                </div>
                            ))}
                        </div>
                    )}

                    {/* 14. fitb (Boşluk Doldurma) */}
                    {step.type === 'fitb' && (
                        <div className="space-y-3">
                            <div className="space-y-1">
                                <Label className="text-xs text-amber-700 font-bold">Cümle (Boşluğu _____ ile belirtin)</Label>
                                <Textarea
                                    value={(step as any).sentenceWithBlank || ''}
                                    onChange={e => handleFieldChange('sentenceWithBlank', e.target.value)}
                                    placeholder="Namazın şartlarından biri _____ abdest almaktır."
                                    className="bg-white border-slate-200 text-slate-900 text-xs min-h-[60px]"
                                />
                            </div>
                            <div className="space-y-2">
                                <Label className="text-xs text-slate-700 font-bold">Seçenekler & Doğru Cevap</Label>
                                {((step as any).options || []).map((opt: string, oIdx: number) => {
                                    const isCorrect = (step as any).correctAnswer === opt;
                                    return (
                                        <div key={oIdx} className="flex items-center gap-1.5">
                                            <button
                                                type="button"
                                                onClick={() => handleFieldChange('correctAnswer', opt)}
                                                className={cn(
                                                    "w-7 h-7 rounded-lg text-xs font-black flex items-center justify-center border transition-all",
                                                    isCorrect ? "bg-emerald-500 text-white border-emerald-400" : "bg-slate-100 text-slate-600 border-slate-200"
                                                )}
                                            >
                                                {String.fromCharCode(65 + oIdx)}
                                            </button>
                                            <Input
                                                value={opt}
                                                onChange={e => {
                                                    const newOpts = [...(step as any).options];
                                                    const oldVal = newOpts[oIdx];
                                                    newOpts[oIdx] = e.target.value;
                                                    handleFieldChange('options', newOpts);
                                                    if ((step as any).correctAnswer === oldVal) {
                                                        handleFieldChange('correctAnswer', e.target.value);
                                                    }
                                                }}
                                                className="bg-white border-slate-200 text-slate-900 text-xs h-8 flex-1"
                                            />
                                        </div>
                                    );
                                })}
                            </div>
                        </div>
                    )}

                    {/* 15. visual (Görsel) */}
                    {step.type === 'visual' && (
                        <div className="space-y-3">
                            <div className="space-y-1">
                                <Label className="text-xs text-teal-700 font-bold">Görsel URL Adresi</Label>
                                <Input
                                    value={(step as any).imageUrl || ''}
                                    onChange={e => handleFieldChange('imageUrl', e.target.value)}
                                    placeholder="https://..."
                                    className="bg-white border-slate-200 text-slate-900 text-xs h-8"
                                />
                            </div>
                            {(step as any).imageUrl && (
                                <div className="rounded-xl overflow-hidden border border-slate-200 max-h-48 bg-slate-100 flex items-center justify-center">
                                    <img src={(step as any).imageUrl} alt="Önizleme" className="max-h-48 object-contain" />
                                </div>
                            )}
                        </div>
                    )}

                    {/* 16. video (Video) */}
                    {step.type === 'video' && (
                        <div className="space-y-3">
                            <div className="space-y-1">
                                <Label className="text-xs text-red-400 font-bold">Video URL (YouTube Embed / MP4)</Label>
                                <Input
                                    value={(step as any).url || ''}
                                    onChange={e => handleFieldChange('url', e.target.value)}
                                    placeholder="https://www.youtube.com/embed/..."
                                    className="bg-white border-slate-200 text-slate-900 text-xs h-8"
                                />
                            </div>
                            <p className="text-[10px] text-slate-500">💡 YouTube için embed URL kullanınız (Örn: https://www.youtube.com/embed/VIDEO_ID)</p>
                        </div>
                    )}

                    {/* 17. iframe (Simülasyon) */}
                    {step.type === 'iframe' && (
                        <div className="space-y-3">
                            <div className="space-y-1">
                                <Label className="text-xs text-indigo-700 font-bold">Simülasyon / Web Sayfası URL</Label>
                                <Input
                                    value={(step as any).url || ''}
                                    onChange={e => handleFieldChange('url', e.target.value)}
                                    placeholder="https://phet.colorado.edu/..."
                                    className="bg-white border-slate-200 text-slate-900 text-xs h-8"
                                />
                            </div>
                        </div>
                    )}

                    {/* 18. objectiveList (Öğrenme Hedefleri) */}
                    {step.type === 'objectiveList' && (
                        <div className="space-y-2">
                            <div className="flex items-center justify-between">
                                <Label className="text-xs text-amber-700 font-bold">Öğrenme Hedefleri (Kazanımlar)</Label>
                                <Button
                                    size="sm"
                                    type="button"
                                    onClick={() => handleAddItemToArray('items', 'Yeni öğrenme hedefi...')}
                                    className="h-6 text-[10px] bg-amber-600 hover:bg-amber-500 text-white rounded-lg px-2"
                                >
                                    + Hedef Ekle
                                </Button>
                            </div>
                            {((step as any).items || []).map((item: string, iIdx: number) => (
                                <div key={iIdx} className="flex items-center gap-1.5">
                                    <Input
                                        value={item}
                                        onChange={e => handleArrayChange('items', iIdx, null, e.target.value)}
                                        className="bg-white border-slate-200 text-slate-900 text-xs h-8 flex-1"
                                    />
                                    <Button
                                        variant="ghost"
                                        size="icon"
                                        onClick={() => handleRemoveItemFromArray('items', iIdx)}
                                        className="h-7 w-7 text-slate-500 hover:text-rose-700 p-0"
                                    >
                                        <Trash2 className="h-3 w-3" />
                                    </Button>
                                </div>
                            ))}
                        </div>
                    )}

                    {/* 19. accordion (Akordiyon) */}
                    {step.type === 'accordion' && (
                        <div className="space-y-2">
                            <div className="flex items-center justify-between">
                                <Label className="text-xs text-emerald-700 font-bold">Akordiyon Bölümleri</Label>
                                <Button
                                    size="sm"
                                    type="button"
                                    onClick={() => handleAddItemToArray('items', { id: `item-${Date.now()}`, title: 'Yeni Başlık', content: 'Bölüm içeriği...' })}
                                    className="h-6 text-[10px] bg-emerald-600 text-white rounded-lg px-2"
                                >
                                    + Bölüm Ekle
                                </Button>
                            </div>
                            {((step as any).items || []).map((item: any, iIdx: number) => (
                                <div key={iIdx} className="p-2 rounded-xl bg-slate-50 border border-slate-200 space-y-1.5">
                                    <div className="flex items-center gap-1.5">
                                        <Input
                                            value={item.title}
                                            onChange={e => handleArrayChange('items', iIdx, 'title', e.target.value)}
                                            placeholder="Bölüm Başlığı"
                                            className="bg-white border-slate-200 text-slate-900 text-xs font-bold h-7 flex-1"
                                        />
                                        <Button
                                            variant="ghost"
                                            size="icon"
                                            onClick={() => handleRemoveItemFromArray('items', iIdx)}
                                            className="h-7 w-7 text-slate-500 hover:text-rose-700 p-0"
                                        >
                                            <Trash2 className="h-3 w-3" />
                                        </Button>
                                    </div>
                                    <Textarea
                                        value={item.content}
                                        onChange={e => handleArrayChange('items', iIdx, 'content', e.target.value)}
                                        placeholder="Bölüm içeriği..."
                                        className="bg-white border-slate-200 text-slate-900 text-xs min-h-[45px]"
                                    />
                                </div>
                            ))}
                        </div>
                    )}

                    {/* 20. sentenceScramble */}
                    {step.type === 'sentenceScramble' && (
                        <div className="space-y-3">
                            {(previousStepText || sourceText) && (
                                <div className="p-3 rounded-2xl bg-cyan-50/90 border border-cyan-200 space-y-2.5">
                                    <div className="flex items-center justify-between gap-2 flex-wrap">
                                        <span className="text-xs font-black text-cyan-800 flex items-center gap-1.5">
                                            <Sparkles className="w-3.5 h-3.5 text-cyan-600" /> Metinden Cümle Düzeltme Üret
                                        </span>
                                    </div>
                                    {previousStepText && (
                                        <p className="text-[11px] text-slate-600 italic line-clamp-2 bg-white/80 rounded-lg px-2.5 py-1.5 border border-cyan-100">
                                            Önceki adım: &ldquo;{previousStepText}&rdquo;
                                        </p>
                                    )}
                                    <div className="flex flex-wrap gap-1.5">
                                        {previousStepText && (
                                            <Button
                                                type="button"
                                                size="sm"
                                                disabled={isGeneratingScramble}
                                                onClick={() => handleExtractScramble('previousStep')}
                                                className="h-7 px-2.5 rounded-lg bg-cyan-600 hover:bg-cyan-500 text-white text-[11px] font-bold cursor-pointer"
                                            >
                                                {isGeneratingScramble ? <Loader2 className="w-3 h-3 animate-spin mr-1" /> : <Sparkles className="w-3 h-3 mr-1" />}
                                                Önceki Adımdan Üret
                                            </Button>
                                        )}
                                        {sourceText && (
                                            <Button
                                                type="button"
                                                size="sm"
                                                variant="outline"
                                                disabled={isGeneratingScramble}
                                                onClick={() => handleExtractScramble('sourceText')}
                                                className="h-7 px-2.5 rounded-lg border-cyan-300 text-cyan-800 hover:bg-cyan-100 text-[11px] font-bold cursor-pointer"
                                            >
                                                Kaynak Metinden
                                            </Button>
                                        )}
                                    </div>
                                    {scrambleCandidates.length > 1 && (
                                        <div className="space-y-1 pt-1 border-t border-cyan-200/70">
                                            <span className="text-[10px] font-bold text-cyan-800 block">Üretilen diğer cümle seçenekleri (tıkla seç):</span>
                                            <div className="flex flex-wrap gap-1">
                                                {scrambleCandidates.map((cand, idx) => (
                                                    <button
                                                        key={idx}
                                                        type="button"
                                                        onClick={() => onUpdateStep({
                                                            ...(step as SentenceScrambleStep & { id: string }),
                                                            correctSentence: cand.correctSentence,
                                                            scrambledSentence: scrambleSentenceWords(cand.correctSentence),
                                                        })}
                                                        className={cn(
                                                            "text-left text-[11px] px-2 py-1 rounded-lg border transition-all cursor-pointer",
                                                            (step as any).correctSentence === cand.correctSentence
                                                                ? "bg-cyan-600 text-white border-cyan-700 font-bold"
                                                                : "bg-white text-slate-700 border-cyan-200 hover:border-cyan-400"
                                                        )}
                                                    >
                                                        {cand.correctSentence}
                                                    </button>
                                                ))}
                                            </div>
                                        </div>
                                    )}
                                </div>
                            )}
                            <div className="space-y-1">
                                <Label className="text-xs text-emerald-700 font-bold">Doğru Sıralı Cümle</Label>
                                <Input
                                    value={(step as any).correctSentence || ''}
                                    onChange={e => {
                                        const val = e.target.value;
                                        onUpdateStep({
                                            ...(step as SentenceScrambleStep & { id: string }),
                                            correctSentence: val,
                                            scrambledSentence: scrambleSentenceWords(val),
                                        });
                                    }}
                                    placeholder="namaz dinin direğidir"
                                    className="bg-white border-slate-200 text-slate-900 text-xs h-8 font-semibold"
                                />
                            </div>
                            <div className="space-y-1">
                                <div className="flex items-center justify-between">
                                    <Label className="text-xs text-cyan-700 font-bold">Karışık Cümle (Kelimeler arası boşluk bırakın)</Label>
                                    <button
                                        type="button"
                                        onClick={() => handleFieldChange('scrambledSentence', scrambleSentenceWords((step as any).correctSentence || (step as any).scrambledSentence || ''))}
                                        className="text-[11px] font-bold text-cyan-700 hover:text-cyan-900 flex items-center gap-1 cursor-pointer"
                                    >
                                        <Shuffle className="w-3 h-3" /> Karıştır
                                    </button>
                                </div>
                                <Input
                                    value={(step as any).scrambledSentence || ''}
                                    onChange={e => handleFieldChange('scrambledSentence', e.target.value)}
                                    placeholder="namazdır dinin direği"
                                    className="bg-white border-slate-200 text-slate-900 text-xs h-8 font-mono"
                                />
                            </div>
                        </div>
                    )}

                    {/* 21. anagramGame & anagramFlashcard */}
                    {(step.type === 'anagramGame' || step.type === 'anagramFlashcard') && (
                        <div className="space-y-2">
                            <div className="flex items-center justify-between">
                                <Label className="text-xs text-fuchsia-700 font-bold">Anagram Kelimeleri</Label>
                                <Button
                                    size="sm"
                                    type="button"
                                    onClick={() => handleAddItemToArray('cards', { definition: 'İpucu', scrambledWord: 'AKARNA', correctAnswer: 'ANKARA' })}
                                    className="h-6 text-[10px] bg-fuchsia-600 text-white rounded-lg px-2"
                                >
                                    + Kelime Ekle
                                </Button>
                            </div>
                            {((step as any).cards || []).map((card: any, cIdx: number) => (
                                <div key={cIdx} className="p-2 rounded-xl bg-slate-50 border border-slate-200 space-y-1.5">
                                    <div className="flex items-center gap-1.5">
                                        <Input
                                            value={card.correctAnswer}
                                            onChange={e => {
                                                const val = e.target.value;
                                                handleArrayChange('cards', cIdx, 'correctAnswer', val);
                                                handleArrayChange('cards', cIdx, 'scrambledWord', scrambleAnagramWord(val));
                                            }}
                                            placeholder="Doğru Kelime"
                                            className="bg-white border-slate-200 text-slate-900 text-xs font-bold h-7 flex-1"
                                        />
                                        <Input
                                            value={card.scrambledWord || ''}
                                            onChange={e => handleArrayChange('cards', cIdx, 'scrambledWord', e.target.value.toLocaleUpperCase('tr-TR'))}
                                            placeholder="Ön Yüz (Karışık)"
                                            title="Ön Yüzde Gözükecek Karışık Harfler"
                                            className="bg-white border-slate-200 text-xs font-mono text-fuchsia-700 h-7 flex-1"
                                        />
                                        <Button
                                            variant="ghost"
                                            size="icon"
                                            onClick={() => handleRemoveItemFromArray('cards', cIdx)}
                                            className="h-7 w-7 text-slate-500 hover:text-rose-700 p-0"
                                        >
                                            <Trash2 className="h-3 w-3" />
                                        </Button>
                                    </div>
                                    <Input
                                        value={card.definition}
                                        onChange={e => handleArrayChange('cards', cIdx, 'definition', e.target.value)}
                                        placeholder="Tanım / İpucu (İsteğe Bağlı)"
                                        className="bg-white border-slate-200 text-slate-900 text-xs h-7"
                                    />
                                </div>
                            ))}
                        </div>
                    )}
                </div>

                {/* ══ ALT ÇEKMECELER: Kaynak Metin & İnteraktif HTML ══ */}
                <div className="pt-4 space-y-2 border-t border-slate-200">
                    {/* Kaynak Metin Çekmecesi */}
                    <div className="border border-slate-200 rounded-2xl bg-slate-50/70 overflow-hidden">
                        <button
                            type="button"
                            onClick={() => setIsSourceTextOpen(v => !v)}
                            className="w-full flex items-center justify-between p-3 hover:bg-slate-100/70 transition-colors cursor-pointer text-left"
                        >
                            <div className="flex items-center gap-2">
                                <FileText className="w-3.5 h-3.5 text-indigo-600" />
                                <span className="text-xs font-bold text-slate-800">Ders Kaynak Metni</span>
                            </div>
                            <ChevronDown className={cn("w-3.5 h-3.5 text-slate-500 transition-transform", isSourceTextOpen && "rotate-180")} />
                        </button>
                        {isSourceTextOpen && (
                            <div className="p-3 pt-0">
                                <Textarea
                                    value={sourceText}
                                    onChange={e => setSourceText(e.target.value)}
                                    placeholder="Ders kitabı metnini buraya yapıştırın..."
                                    className="bg-white border-slate-200 text-slate-900 text-xs min-h-[140px]"
                                />
                            </div>
                        )}
                    </div>

                    {/* İnteraktif HTML Çekmecesi */}
                    {setHtmlContent && (
                        <div className="border border-slate-200 rounded-2xl bg-slate-50/70 overflow-hidden">
                            <button
                                type="button"
                                onClick={() => setIsTopicHtmlOpen(v => !v)}
                                className="w-full flex items-center justify-between p-3 hover:bg-slate-100/70 transition-colors cursor-pointer text-left"
                            >
                                <div className="flex items-center gap-2">
                                    <FileText className="w-3.5 h-3.5 text-rose-600" />
                                    <span className="text-xs font-bold text-slate-800">Konu İnteraktif HTML Kodu</span>
                                </div>
                                <ChevronDown className={cn("w-3.5 h-3.5 text-slate-500 transition-transform", isTopicHtmlOpen && "rotate-180")} />
                            </button>
                            {isTopicHtmlOpen && (
                                <div className="p-3 pt-0">
                                    <Textarea
                                        value={htmlContent || ''}
                                        onChange={e => setHtmlContent(e.target.value)}
                                        placeholder="Konu detay sayfasında gösterilecek tam HTML kodunu girin..."
                                        className="bg-white border-slate-200 text-slate-900 text-xs font-mono min-h-[140px]"
                                    />
                                </div>
                            )}
                        </div>
                    )}
                </div>

            </div>
        </div>
    );
}
