

'use client';

import { Suspense, useState, useEffect, useCallback } from 'react';
import { useSearchParams, useRouter, useParams } from 'next/navigation';
import { db } from '@/lib/firebase';
import { doc, getDoc, getDocFromServer } from 'firebase/firestore';
import type { Unit, LessonStep } from '@/lib/types';
import { Loader2, FileText, RefreshCw } from 'lucide-react';
import { useToast } from '@/hooks/use-toast';
import { updateUnitContent, getUnitSourceText } from './actions';
import { setCachedSteps, setCachedTeacherSteps } from '@/lib/lesson-cache';
import { invalidateClientCurriculumVersion } from '@/lib/curriculum-fetch';
import { TopicEditor } from '@/app/teacher/content-creation/edit/topic-editor'; 
import { AiLessonStepGenerationDialog } from '@/components/ai-lesson-step-generation-dialog';
import { Textarea } from '@/components/ui/textarea';
import { Label } from '@/components/ui/label';
import { Card } from '@/components/ui/card';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { Accordion, AccordionItem, AccordionTrigger, AccordionContent } from '@/components/ui/accordion';

/** Değişiklikten sonra localStorage'a yerel yedek yazma gecikmesi (çökme/kesinti güvencesi). */
const LOCAL_BACKUP_DELAY_MS = 1200;

type UnitLocalDraft = {
    title?: string;
    steps?: LessonStep[];
    sourceText?: string;
    htmlContent?: string;
    savedAt?: string;
};

// Adımlara benzersiz ve istikrarlı ID'ler atayan yardımcı fonksiyon
const addStableIdsToSteps = (steps: LessonStep[]): (LessonStep & { id: string })[] => {
    return steps.map((step, index) => {
        // Eğer adımda zaten bir ID varsa onu kullan, yoksa yeni bir tane oluştur.
        const existingId = (step as any).id;
        return {
            ...step,
            isPublished: step.isPublished ?? true,
            id: existingId || `step-${Date.now()}-${index}-${Math.random()}`
        };
    });
};


function UnitFlowEditor() {
    const params = useParams();
    const searchParams = useSearchParams();
    const router = useRouter();

    const unitId = (params?.unitId as string) || searchParams.get('unitId') || '';
    const courseId = searchParams.get('courseId');

    const [unit, setUnit] = useState<Unit | null>(null);
    const [courseName, setCourseName] = useState('');
    const [isLoading, setIsLoading] = useState(true);
    const [isSaving, setIsSaving] = useState(false);
    const [isRefreshingSource, setIsRefreshingSource] = useState(false);
    
    const [isAiOpen, setIsAiOpen] = useState(false);
    const [aiGenerationType, setAiGenerationType] = useState<'anlatim' | 'degerlendirme' | null>(null);
    
    const { toast } = useToast();
    
    const [title, setTitle] = useState('');
    const [steps, setSteps] = useState<(LessonStep & { id: string })[]>([]);
    const [sourceText, setSourceText] = useState('');
    const [htmlContent, setHtmlContent] = useState('');
    const [savedSnapshot, setSavedSnapshot] = useState('');

    const localDraftKey = courseId && unitId
        ? `dindersi_unit_draft_${courseId}_${unitId}`
        : '';

    const serializeUnitState = (t: string, sList: (LessonStep & { id: string })[], src: string, html: string) =>
        JSON.stringify({
            title: t,
            steps: sList.map(({ id, ...rest }) => rest),
            sourceText: src || '',
            htmlContent: html || '',
        });

    const fetchUnitData = useCallback(async () => {
        if (!courseId || !unitId) {
            toast({ title: "Hata", description: "Geçersiz ders veya ünite yolu.", variant: "destructive" });
            return;
        }

        setIsLoading(true);
        try {
            const unitRef = doc(db, 'courses', courseId, 'units', unitId);
            const [unitSnap, courseSnap] = await Promise.all([
                getDocFromServer(unitRef).catch(() => getDoc(unitRef)),
                getDoc(doc(db, 'courses', courseId)).catch(() => null),
            ]);
            if (courseSnap?.exists()) {
                setCourseName(String((courseSnap.data() as any)?.title || ''));
            }

            if (unitSnap.exists()) {
                const unitData = { id: unitSnap.id, ...unitSnap.data() } as Unit;
                const loadedSteps = addStableIdsToSteps(unitData.steps || []);
                const loadedHtml = unitData.htmlContent || '';
                
                let loadedSourceText = (unitData.sourceText || '').trim();
                if (!loadedSourceText) {
                    try {
                        const srcRes = await getUnitSourceText(courseId, unitId);
                        if (srcRes.success && srcRes.sourceText) {
                            loadedSourceText = srcRes.sourceText;
                        }
                    } catch (e) {
                        console.warn("Otomatik konu metinleri birleştirme uyarısı:", e);
                    }
                }

                const serverSnapshot = serializeUnitState(unitData.title, loadedSteps, loadedSourceText, loadedHtml);
                let nextTitle = unitData.title;
                let nextSteps = loadedSteps;
                let nextSourceText = loadedSourceText;
                let nextHtmlContent = loadedHtml;
                let restoredFromLocal = false;

                // Çökme/kesinti güvencesi: kaydedilmemiş değişiklikler varsa yerel yedekten geri yükle
                try {
                    const raw = localDraftKey ? window.localStorage.getItem(localDraftKey) : null;
                    if (raw) {
                        const parsed = JSON.parse(raw) as UnitLocalDraft | null;
                        if (parsed && Array.isArray(parsed.steps)) {
                            const localTitle = typeof parsed.title === 'string' ? parsed.title : unitData.title;
                            const localSteps = addStableIdsToSteps(parsed.steps as LessonStep[]);
                            const localSourceText = typeof parsed.sourceText === 'string' ? parsed.sourceText : '';
                            const localHtmlContent = typeof parsed.htmlContent === 'string' ? parsed.htmlContent : '';
                            const localSnapshot = serializeUnitState(localTitle, localSteps, localSourceText, localHtmlContent);
                            if (localSnapshot !== serverSnapshot) {
                                nextTitle = localTitle;
                                nextSteps = localSteps;
                                nextSourceText = localSourceText;
                                nextHtmlContent = localHtmlContent;
                                restoredFromLocal = true;
                            } else {
                                window.localStorage.removeItem(localDraftKey);
                            }
                        }
                    }
                } catch {
                    // localStorage kullanılamıyorsa sessizce geç
                }

                setTitle(nextTitle);
                setSteps(nextSteps);
                setHtmlContent(nextHtmlContent);
                setSourceText(nextSourceText);
                setUnit(unitData);
                // Kaydedilmemiş sayılması için referans her zaman sunucudaki hal olmalı
                setSavedSnapshot(serverSnapshot);

                if (restoredFromLocal) {
                    toast({
                        title: "Yerel yedek geri yüklendi",
                        description: "Kaydedilmemiş değişiklikleriniz bulundu. Kalıcı olması için kaydetmeyi unutmayın.",
                    });
                }

            } else {
                toast({ title: "Hata", description: "Ünite bulunamadı.", variant: "destructive" });
                router.back();
            }
        } catch (error) {
            console.error("Ünite getirme hatası:", error);
            toast({ title: "Hata", description: "Veri yüklenirken bir sorun oluştu.", variant: "destructive" });
        } finally {
            setIsLoading(false);
        }
    }, [courseId, unitId, localDraftKey, toast, router]);
    
    useEffect(() => {
        fetchUnitData();
    }, [fetchUnitData]);

    const hasUnsavedChanges =
        !isLoading &&
        savedSnapshot !== '' &&
        serializeUnitState(title, steps, sourceText, htmlContent) !== savedSnapshot;

    useEffect(() => {
        if (!hasUnsavedChanges) return;
        const onBeforeUnload = (e: BeforeUnloadEvent) => {
            e.preventDefault();
            e.returnValue = '';
        };
        window.addEventListener('beforeunload', onBeforeUnload);
        return () => window.removeEventListener('beforeunload', onBeforeUnload);
    }, [hasUnsavedChanges]);

    // Kaydedilmemiş değişiklikleri ~1.2 sn sonra localStorage'a yedekle (çökme/kesinti güvencesi)
    useEffect(() => {
        if (isLoading || !hasUnsavedChanges || !localDraftKey) return;
        const timer = window.setTimeout(() => {
            try {
                window.localStorage.setItem(localDraftKey, JSON.stringify({
                    savedAt: new Date().toISOString(),
                    title,
                    steps,
                    sourceText,
                    htmlContent,
                }));
            } catch {
                // localStorage kullanılamıyorsa sessizce geç
            }
        }, LOCAL_BACKUP_DELAY_MS);
        return () => window.clearTimeout(timer);
    }, [isLoading, hasUnsavedChanges, localDraftKey, title, steps, sourceText, htmlContent]);

    const handleRefreshSourceFromTopics = async () => {
        if (!courseId || !unitId) return;
        setIsRefreshingSource(true);
        try {
            const res = await getUnitSourceText(courseId, unitId, true);
            if (res.success && res.sourceText) {
                setSourceText(res.sourceText);
                toast({
                    title: "Kaynak Metin Güncellendi",
                    description: `${res.topicCount} konunun metinleri birleştirilerek aktarıldı.`
                });
            } else {
                toast({
                    title: "Bilgi",
                    description: "Bu üniteye ait konularda kaynak metin bulunamadı.",
                    variant: "destructive"
                });
            }
        } catch (e) {
            toast({
                title: "Hata",
                description: "Konu metinleri çekilirken bir hata oluştu.",
                variant: "destructive"
            });
        } finally {
            setIsRefreshingSource(false);
        }
    };

    const handleSave = async (): Promise<boolean> => {
        if (!courseId || !unitId || !unit) return false;
        
        setIsSaving(true);
        
        const dataToSave = {
            title: title,
            steps: steps.map(({ id, ...rest }) => rest),
            sourceText: sourceText,
            htmlContent: htmlContent,
        };

        try {
            const result = await updateUnitContent(courseId, unitId, dataToSave);

            if (result?.success) {
                setCachedSteps(unitId, dataToSave.steps as any);
                setCachedTeacherSteps(unitId, dataToSave.steps as any);
                invalidateClientCurriculumVersion();
                setUnit((prev) => prev ? { ...prev, ...dataToSave } : prev);
                setSavedSnapshot(serializeUnitState(title, steps, sourceText, htmlContent));
                try {
                    if (localDraftKey) window.localStorage.removeItem(localDraftKey);
                } catch {}
                toast({ title: "Başarılı", description: "Ünite akışı kaydedildi." });
                return true;
            } else {
                toast({ title: "Hata", description: result?.error || "Ünite akışı kaydedilemedi.", variant: "destructive" });
                return false;
            }
        } catch (error) {
            toast({ title: "Hata", description: "Kaydetme sırasında beklenmedik hata.", variant: "destructive" });
            return false;
        } finally {
            setIsSaving(false);
        }
    };
    
    const handleAiStepsGenerated = (newSteps: LessonStep[]) => {
        const stepsWithIds = addStableIdsToSteps(newSteps);
        setSteps(prev => [...prev, ...stepsWithIds]);
        toast({
            title: "Başarılı",
            description: `${newSteps.length} yeni adım taslağa eklendi. Değişiklikleri kaydetmeyi unutmayın.`
        });
    };

    if (isLoading || !unit) {
        return (
            <div className="flex h-screen items-center justify-center bg-gradient-to-b from-[#eff6ff] via-[#f7faff] to-[#eef2ff]">
                <Loader2 className="h-14 w-14 animate-spin text-indigo-600" />
            </div>
        );
    }
    
    return (
        <>
            <TopicEditor
                courseId={courseId || undefined}
                unitId={unitId || undefined}
                courseName={courseName}
                unitName={title || unit.title}
                title={title}
                setTitle={setTitle}
                steps={steps}
                setSteps={setSteps as any}
                sourceText={sourceText}
                setSourceText={setSourceText}
                onSave={handleSave}
                isSaving={isSaving}
                hasUnsavedChanges={hasUnsavedChanges}
                isUnitFlow={true}
                onOpenAi={() => {
                    setIsAiOpen(true);
                }}
                onOpenAIGeneration={(type) => {
                    setAiGenerationType(type);
                    setIsAiOpen(true);
                }}
            >
                <div className="space-y-4">
                    {/* Ünite Kaynak Metni Alanı */}
                    <Card className="bg-white/95 border-slate-200 shadow-sm overflow-hidden rounded-2xl">
                        <Accordion type="single" collapsible className="w-full">
                            <AccordionItem value="unit-source-content" className="border-b-0">
                                <AccordionTrigger className="px-6 py-4 hover:no-underline hover:bg-slate-50 transition-colors">
                                    <div className="flex items-center justify-between w-full pr-4">
                                        <div className="flex items-center gap-3">
                                            <div className="p-2 rounded-lg bg-indigo-50 text-indigo-600 border border-indigo-200">
                                                <FileText className="h-5 w-5" />
                                            </div>
                                            <div className="flex flex-col items-start text-left">
                                                <span className="text-lg font-bold text-slate-900">Ünite Kaynak Metni</span>
                                                <span className="text-xs text-slate-500 font-normal">
                                                    {sourceText 
                                                        ? `${sourceText.trim().split(/\s+/).filter(Boolean).length} kelime yüklendi. AI tüm akışı bu metinden türetir.` 
                                                        : 'Konu metinlerinden otomatik sentezlenebilir.'}
                                                </span>
                                            </div>
                                        </div>
                                        {sourceText && (
                                            <Badge variant="outline" className="hidden sm:inline-flex bg-indigo-50 text-indigo-700 border-indigo-200 text-xs">
                                                {sourceText.trim().split(/\s+/).filter(Boolean).length} kelime
                                            </Badge>
                                        )}
                                    </div>
                                </AccordionTrigger>
                                <AccordionContent className="px-6 pb-6 pt-2 space-y-4 bg-slate-50/60">
                                    <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                                        <p className="text-xs text-slate-600">
                                            Bu metin bu üniteye ait tüm konuların kaynak metinlerini kapsar. AI Stüdyosu içerik üretirken bu metni baz alır.
                                        </p>
                                        <Button
                                            type="button"
                                            size="sm"
                                            variant="outline"
                                            onClick={handleRefreshSourceFromTopics}
                                            disabled={isRefreshingSource}
                                            className="text-xs font-bold border-indigo-200 bg-indigo-50 text-indigo-700 hover:bg-indigo-600 hover:text-white rounded-xl h-8 shrink-0 cursor-pointer"
                                        >
                                            {isRefreshingSource ? <Loader2 className="w-3.5 h-3.5 mr-1.5 animate-spin" /> : <RefreshCw className="w-3.5 h-3.5 mr-1.5" />}
                                            Konu Metinlerinden Yeniden Çek
                                        </Button>
                                    </div>
                                    <Textarea 
                                        id="sourceText"
                                        value={sourceText} 
                                        onChange={(e) => setSourceText(e.target.value)}
                                        placeholder="Ünite kaynak metnini buraya yapıştırın veya 'Konu Metinlerinden Yeniden Çek' butonuna tıklayın..."
                                        className="min-h-[200px] max-h-[450px] font-sans text-xs bg-white border-slate-200 text-slate-900 focus:border-indigo-400 leading-relaxed resize-y"
                                    />
                                </AccordionContent>
                            </AccordionItem>
                        </Accordion>
                    </Card>

                    {/* HTML İçerik alanı */}
                    <Card className="bg-white/95 border-slate-200 shadow-sm overflow-hidden rounded-2xl">
                        <Accordion type="single" collapsible className="w-full" defaultValue="html-content">
                            <AccordionItem value="html-content" className="border-b-0">
                                <AccordionTrigger className="px-6 py-4 hover:no-underline hover:bg-slate-50 transition-colors">
                                    <div className="flex items-center gap-3">
                                        <div className="p-2 rounded-lg bg-rose-50 text-rose-600 border border-rose-200">
                                            <FileText className="h-5 w-5" />
                                        </div>
                                        <div className="flex flex-col items-start">
                                            <span className="text-lg font-bold text-slate-900">İnteraktif HTML İçeriği</span>
                                            <span className="text-xs text-slate-500 font-normal">Ünite geneli için tam sayfa HTML özeti.</span>
                                        </div>
                                    </div>
                                </AccordionTrigger>
                                <AccordionContent className="px-6 pb-6 pt-2 space-y-6 bg-slate-50/60">
                                    <div>
                                        <Textarea 
                                            id="htmlContent"
                                            value={htmlContent} 
                                            onChange={(e) => setHtmlContent(e.target.value)}
                                            placeholder="Konu detay sayfasında gösterilecek tam HTML kodunu buraya yapıştırın..."
                                            className="min-h-[250px] font-mono text-xs bg-white border-slate-200 text-slate-800 focus:border-indigo-400"
                                        />
                                    </div>
                                </AccordionContent>
                            </AccordionItem>
                        </Accordion>
                    </Card>
                </div>
            </TopicEditor>
             <AiLessonStepGenerationDialog
                isOpen={isAiOpen}
                onOpenChange={setIsAiOpen}
                topicTitle={title || unit.title}
                sourceText={sourceText}
                context={{ 
                    unitId: unit.id,
                    topicId: unit.id,
                    topicTitle: title || unit.title, 
                    sourceText: sourceText
                }}
                onStepsGenerated={handleAiStepsGenerated}
                generationType={aiGenerationType}
            />
        </>
    );
}

export default function EditUnitFlowPage() {
    return (
        <Suspense fallback={<div className="flex h-screen items-center justify-center bg-gradient-to-b from-[#eff6ff] via-[#f7faff] to-[#eef2ff]"><Loader2 className="h-12 w-12 animate-spin text-indigo-600" /></div>}>
            <UnitFlowEditor />
        </Suspense>
    )
}
