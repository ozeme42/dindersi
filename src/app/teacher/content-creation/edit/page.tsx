'use client';

import { Suspense, useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { useSearchParams } from 'next/navigation';
import { db } from '@/lib/firebase';
import { doc, getDoc, getDocFromServer } from 'firebase/firestore';
import type { LessonStep, Topic } from '@/lib/types';
import { Loader2 } from 'lucide-react';
import { useToast } from '@/hooks/use-toast';
import { saveTopicDraft, loadTopicDraft, publishTopicContent, discardTopicDraft } from './actions';
import { setCachedSteps, setCachedTeacherSteps } from '@/lib/lesson-cache';
import { invalidateClientCurriculumVersion } from '@/lib/curriculum-fetch';
import { AiLessonStepGenerationDialog } from '@/components/ai-lesson-step-generation-dialog';
import { TopicEditor, type DraggableLessonStep } from './topic-editor';

/** Değişiklikten sonra taslağın sunucuya otomatik yazılması için bekleme süresi. */
const DRAFT_AUTOSAVE_DELAY_MS = 12000;
/** Değişiklikten sonra localStorage'a yerel yedek yazma gecikmesi (çökme/kesinti güvencesi). */
const LOCAL_BACKUP_DELAY_MS = 1200;

type DraftStatus = {
    savedAt: string | null;
    restoredFrom: 'server' | 'local' | null;
};

type DraftPayload = {
    steps?: LessonStep[];
    sourceText?: string;
    htmlContent?: string;
    savedAt?: string | null;
};

function TopicEditorWrapper() {
    const searchParams = useSearchParams();
    const courseId = searchParams.get('courseId');
    const unitId = searchParams.get('unitId');
    const topicId = searchParams.get('topicId');
    const { toast } = useToast();

    const [title, setTitle] = useState('');
    const [courseName, setCourseName] = useState('');
    const [unitName, setUnitName] = useState('');
    const [steps, setSteps] = useState<DraggableLessonStep[]>([]);
    const [sourceText, setSourceText] = useState('');
    const [htmlContent, setHtmlContent] = useState('');
    const [isLoading, setIsLoading] = useState(true);
    const [isSaving, setIsSaving] = useState(false);
    const [isPublishing, setIsPublishing] = useState(false);
    const [isDiscardingDraft, setIsDiscardingDraft] = useState(false);
    // Son kaydedilen (taslak veya yayın) içerik — "kaydedilmedi" durumunun temeli
    const [savedSnapshot, setSavedSnapshot] = useState<string>('');
    // Son yayınlanan içerik — "yayınlanmamış değişiklik" durumunun temeli
    const [publishedSnapshot, setPublishedSnapshot] = useState<string>('');
    const [publishedContent, setPublishedContent] = useState<{ steps: DraggableLessonStep[]; sourceText: string; htmlContent: string }>({
        steps: [],
        sourceText: '',
        htmlContent: '',
    });
    const [draftStatus, setDraftStatus] = useState<DraftStatus>({ savedAt: null, restoredFrom: null });

    const [isAIOpen, setIsAIOpen] = useState(false);
    const [aiTargetIndex, setAiTargetIndex] = useState<number | undefined>(undefined);

    const autoSaveInFlightRef = useRef(false);

    const localDraftKey = courseId && unitId && topicId
        ? `dindersi_topic_draft_${courseId}_${unitId}_${topicId}`
        : '';

    const addIdToSteps = useCallback((stepsList: LessonStep[]): DraggableLessonStep[] => {
        return stepsList.map((step, index) => ({
            ...step,
            id: (step as any).id || `step-${Date.now()}-${index}-${Math.random()}`
        }));
    }, []);

    const serializeState = useCallback((sList: LessonStep[], src: string, html: string) =>
        JSON.stringify({
            steps: sList.map((step) => {
                const { id, ...rest } = step as any;
                return rest;
            }),
            sourceText: src || '',
            htmlContent: html || '',
        }), []);

    const currentSnapshot = useMemo(
        () => serializeState(steps, sourceText, htmlContent),
        [steps, sourceText, htmlContent, serializeState]
    );

    /* ---------------------------------------------------------------- */
    /* Yükleme: yayınlanan içerik + varsa taslak (sunucu / yerel yedek) */
    /* ---------------------------------------------------------------- */
    useEffect(() => {
        let isMounted = true;
        if (!courseId || !unitId || !topicId) {
            setIsLoading(false);
            return;
        }

        setIsLoading(true);
        const load = async () => {
            try {
                const topicRef = doc(db, 'courses', courseId, 'units', unitId, 'topics', topicId);
                const [topicSnap, unitSnap, courseSnap] = await Promise.all([
                    getDocFromServer(topicRef).catch(() => getDoc(topicRef)),
                    getDoc(doc(db, 'courses', courseId, 'units', unitId)).catch(() => null),
                    getDoc(doc(db, 'courses', courseId)).catch(() => null),
                ]);
                if (isMounted) {
                    // Üst bağlam adları (stüdyo başlığındaki yol gösterici için) — başarısız olursa sessizce boş kalır
                    setCourseName(courseSnap?.exists() ? String((courseSnap.data() as any)?.title || '') : '');
                    setUnitName(unitSnap?.exists() ? String((unitSnap.data() as any)?.title || '') : '');
                }
                if (!topicSnap.exists()) {
                    if (isMounted) {
                        toast({ title: "Hata", description: "Konu bulunamadı.", variant: "destructive" });
                    }
                    return;
                }

                const topicData = { id: topicSnap.id, ...topicSnap.data() } as Topic;
                const pubSteps = addIdToSteps(topicData.steps || []);
                const pubSource = topicData.sourceText || '';
                const pubHtml = topicData.htmlContent || '';
                const pubSnapshot = serializeState(pubSteps, pubSource, pubHtml);

                // 1) Sunucudaki taslak (topics/{id}/drafts/current) — server action ile (admin SDK)
                let serverDraft: DraftPayload | null = null;
                try {
                    const draftResult = await loadTopicDraft({ courseId, unitId, topicId });
                    if (draftResult?.success && draftResult.draft) {
                        serverDraft = draftResult.draft as DraftPayload;
                    }
                } catch (draftReadErr) {
                    console.warn('Taslak okunamadı:', draftReadErr);
                }

                // 2) Yerel yedek (localStorage) — çökme/bağlantı kesintisi güvencesi
                let localDraft: DraftPayload | null = null;
                try {
                    const raw = localDraftKey ? window.localStorage.getItem(localDraftKey) : null;
                    if (raw) {
                        const parsed = JSON.parse(raw);
                        if (parsed && Array.isArray(parsed.steps)) {
                            localDraft = parsed as DraftPayload;
                        }
                    }
                } catch {
                    localDraft = null;
                }

                const normalizeDraft = (draft: DraftPayload | null) => {
                    if (!draft) return null;
                    return {
                        steps: addIdToSteps((draft.steps || []) as LessonStep[]),
                        sourceText: draft.sourceText || '',
                        htmlContent: draft.htmlContent || '',
                        savedAt: draft.savedAt || null,
                    };
                };

                const normalizedServer = normalizeDraft(serverDraft);
                const normalizedLocal = normalizeDraft(localDraft);

                // Yayınlanan içerikle birebir aynı olan taslakları yok say
                const serverValid = normalizedServer &&
                    serializeState(normalizedServer.steps, normalizedServer.sourceText, normalizedServer.htmlContent) !== pubSnapshot
                    ? normalizedServer
                    : null;
                const localValid = normalizedLocal &&
                    serializeState(normalizedLocal.steps, normalizedLocal.sourceText, normalizedLocal.htmlContent) !== pubSnapshot
                    ? normalizedLocal
                    : null;

                let chosen: ReturnType<typeof normalizeDraft> = null;
                let source: 'server' | 'local' | null = null;

                if (serverValid && localValid) {
                    const serverTime = serverValid.savedAt ? Date.parse(serverValid.savedAt) : 0;
                    const localTime = localValid.savedAt ? Date.parse(localValid.savedAt) : 0;
                    if (localTime > serverTime) {
                        chosen = localValid;
                        source = 'local';
                    } else {
                        chosen = serverValid;
                        source = 'server';
                    }
                } else if (serverValid) {
                    chosen = serverValid;
                    source = 'server';
                } else if (localValid) {
                    chosen = localValid;
                    source = 'local';
                }

                if (!isMounted) return;

                const loadedSteps = chosen ? chosen.steps : pubSteps;
                const loadedSource = chosen ? chosen.sourceText : pubSource;
                const loadedHtml = chosen ? chosen.htmlContent : pubHtml;

                setTitle(topicData.title || '');
                setSteps(loadedSteps);
                setSourceText(loadedSource);
                setHtmlContent(loadedHtml);
                setPublishedContent({ steps: pubSteps, sourceText: pubSource, htmlContent: pubHtml });
                setPublishedSnapshot(pubSnapshot);
                // Yerel yedekten geri yüklendiyse kaydedilmemiş say (otomatik olarak sunucu taslağına yazılır)
                setSavedSnapshot(source === 'local' ? pubSnapshot : serializeState(loadedSteps, loadedSource, loadedHtml));
                setDraftStatus({ savedAt: chosen?.savedAt ?? null, restoredFrom: source });

                if (!chosen || source === 'server') {
                    try {
                        if (localDraftKey) window.localStorage.removeItem(localDraftKey);
                    } catch {}
                }
            } catch (err: any) {
                if (isMounted) {
                    toast({ title: "Hata", description: "Konu yüklenirken sorun oluştu: " + err.message, variant: "destructive" });
                }
            } finally {
                if (isMounted) {
                    setIsLoading(false);
                }
            }
        };

        load();

        return () => {
            isMounted = false;
        };
    }, [courseId, unitId, topicId, localDraftKey, addIdToSteps, serializeState, toast]);

    // Ekrandaki içerik son kaydedilen halinden farklı mı? (taslak kaydı bekliyor)
    const hasUnsavedChanges =
        !isLoading &&
        savedSnapshot !== '' &&
        currentSnapshot !== savedSnapshot;

    // Yayınlanan içerik ekrandaki halinden farklı mı? (Yayınla'ya basılmalı mı)
    const hasUnpublishedChanges =
        !isLoading &&
        publishedSnapshot !== '' &&
        currentSnapshot !== publishedSnapshot;

    useEffect(() => {
        if (!hasUnsavedChanges) return;
        const onBeforeUnload = (e: BeforeUnloadEvent) => {
            e.preventDefault();
            e.returnValue = '';
        };
        window.addEventListener('beforeunload', onBeforeUnload);
        return () => window.removeEventListener('beforeunload', onBeforeUnload);
    }, [hasUnsavedChanges]);

    /* ---------------------------------------------------------------- */
    /* Taslak kaydetme (elle + otomatik)                                */
    /* ---------------------------------------------------------------- */
    const handleSaveDraft = useCallback(async (silent: boolean) => {
        if (!courseId || !unitId || !topicId) return false;
        if (autoSaveInFlightRef.current) return false;
        autoSaveInFlightRef.current = true;
        setIsSaving(true);
        try {
            const stepsToSave = steps.map(({ id, ...rest }) => rest);
            const snapshotAtRequest = currentSnapshot;
            const result = await saveTopicDraft({ courseId, unitId, topicId, steps: stepsToSave, sourceText, htmlContent });
            if (result?.success) {
                setSavedSnapshot(snapshotAtRequest);
                setDraftStatus(prev => ({
                    savedAt: result.savedAt || new Date().toISOString(),
                    restoredFrom: prev.restoredFrom,
                }));
                try {
                    if (localDraftKey) window.localStorage.removeItem(localDraftKey);
                } catch {}
                if (!silent) {
                    toast({
                        title: "Taslak kaydedildi",
                        description: "Değişiklikler taslak olarak kaydedildi. Öğrencilere yansıması için \"Yayınla\"ya bas.",
                    });
                }
                return true;
            }
            if (!silent) {
                toast({ title: "Hata", description: result?.error || "Taslak kaydedilemedi.", variant: "destructive" });
            }
            return false;
        } catch (err: any) {
            if (!silent) {
                toast({ title: "Hata", description: err?.message || "Taslak kaydedilirken beklenmeyen bir hata oluştu.", variant: "destructive" });
            }
            return false;
        } finally {
            setIsSaving(false);
            autoSaveInFlightRef.current = false;
        }
    }, [courseId, unitId, topicId, steps, sourceText, htmlContent, currentSnapshot, localDraftKey, toast]);

    const handleManualSave = useCallback(async () => {
        return handleSaveDraft(false);
    }, [handleSaveDraft]);

    // Otomatik taslak: yerel yedek hemen (~1.2 sn), sunucu taslağı ~12 sn sonra
    useEffect(() => {
        if (isLoading || !hasUnsavedChanges) return;

        const localTimer = window.setTimeout(() => {
            try {
                if (!localDraftKey) return;
                window.localStorage.setItem(localDraftKey, JSON.stringify({
                    savedAt: new Date().toISOString(),
                    steps: steps.map(({ id, ...rest }) => rest),
                    sourceText,
                    htmlContent,
                }));
            } catch {}
        }, LOCAL_BACKUP_DELAY_MS);

        const serverTimer = window.setTimeout(() => {
            void handleSaveDraft(true);
        }, DRAFT_AUTOSAVE_DELAY_MS);

        return () => {
            window.clearTimeout(localTimer);
            window.clearTimeout(serverTimer);
        };
    }, [isLoading, hasUnsavedChanges, steps, sourceText, htmlContent, localDraftKey, handleSaveDraft]);

    /* ---------------------------------------------------------------- */
    /* Yayınla                                                          */
    /* ---------------------------------------------------------------- */
    const handlePublish = useCallback(async () => {
        if (!courseId || !unitId || !topicId) return;
        setIsPublishing(true);
        try {
            const stepsToSave = steps.map(({ id, ...rest }) => rest);
            const snapshotAtRequest = currentSnapshot;
            const result = await publishTopicContent({ courseId, unitId, topicId, steps: stepsToSave, sourceText, htmlContent });
            if (result?.success) {
                setCachedSteps(topicId, stepsToSave as any);
                setCachedTeacherSteps(topicId, stepsToSave as any);
                invalidateClientCurriculumVersion();
                setSavedSnapshot(snapshotAtRequest);
                setPublishedSnapshot(snapshotAtRequest);
                setPublishedContent({ steps, sourceText, htmlContent });
                setDraftStatus({ savedAt: null, restoredFrom: null });
                try {
                    if (localDraftKey) window.localStorage.removeItem(localDraftKey);
                } catch {}
                toast({
                    title: "Yayınlandı",
                    description: "İçerik öğrenci ve akıllı tahta sunumunda artık bu haliyle görünüyor. Önceki sürüm geçmişe kaydedildi.",
                });
            } else {
                toast({ title: "Hata", description: result?.error || "İçerik yayınlanamadı.", variant: "destructive" });
            }
        } catch (err: any) {
            toast({ title: "Hata", description: err?.message || "Yayınlama sırasında beklenmeyen bir hata oluştu.", variant: "destructive" });
        } finally {
            setIsPublishing(false);
        }
    }, [courseId, unitId, topicId, steps, sourceText, htmlContent, currentSnapshot, localDraftKey, toast]);

    /* ---------------------------------------------------------------- */
    /* Taslağı at → son yayınlanan içeriğe dön                           */
    /* ---------------------------------------------------------------- */
    const handleDiscardDraft = useCallback(async () => {
        if (!courseId || !unitId || !topicId) return;
        setIsDiscardingDraft(true);
        try {
            const result = await discardTopicDraft({ courseId, unitId, topicId });
            if (result?.success) {
                setSteps(publishedContent.steps);
                setSourceText(publishedContent.sourceText);
                setHtmlContent(publishedContent.htmlContent);
                setSavedSnapshot(serializeState(publishedContent.steps, publishedContent.sourceText, publishedContent.htmlContent));
                setDraftStatus({ savedAt: null, restoredFrom: null });
                try {
                    if (localDraftKey) window.localStorage.removeItem(localDraftKey);
                } catch {}
                toast({
                    title: "Taslak atıldı",
                    description: "Yayınlanmamış değişiklikler silindi; son yayınlanan içerik geri yüklendi.",
                });
            } else {
                toast({ title: "Hata", description: result?.error || "Taslak silinemedi.", variant: "destructive" });
            }
        } catch (err: any) {
            toast({ title: "Hata", description: err?.message || "Taslak silinirken bir hata oluştu.", variant: "destructive" });
        } finally {
            setIsDiscardingDraft(false);
        }
    }, [courseId, unitId, topicId, publishedContent, localDraftKey, serializeState, toast]);

    /* ---------------------------------------------------------------- */
    /* Sürüm geçmişinden taslağa yükle                                   */
    /* ---------------------------------------------------------------- */
    const handleRestoreHistory = useCallback((entry: { steps: LessonStep[]; sourceText: string; htmlContent: string }) => {
        setSteps(addIdToSteps(entry.steps || []));
        setSourceText(entry.sourceText || '');
        setHtmlContent(entry.htmlContent || '');
        // savedSnapshot değişmez → kaydedilmedi durumuna geçer, otomatik taslak devreye girer
    }, [addIdToSteps]);

    const handleStepsGenerated = (newSteps: LessonStep[], targetIdx?: number) => {
        const newStepsWithIds = newSteps.map((step, index) => ({
            ...step,
            id: `step-${Date.now()}-${index}-${Math.random()}`
        }));
        setSteps(currentSteps => {
            if (targetIdx !== undefined && targetIdx >= 0 && targetIdx <= currentSteps.length) {
                const updated = [...currentSteps];
                updated.splice(targetIdx, 0, ...newStepsWithIds);
                return updated;
            }
            return [...currentSteps, ...newStepsWithIds];
        });
        toast({
            title: "Yapay Zeka İçeriği Eklendi! 🎉",
            description: `${newSteps.length} yeni adım eklendi. Yayınlamak için 'Yayınla'ya bas.`
        });
    };

    if (isLoading) {
        return (
            <div className="flex h-screen items-center justify-center bg-gradient-to-b from-[#eff6ff] via-[#f7faff] to-[#eef2ff]">
                <Loader2 className="h-14 w-14 animate-spin text-indigo-600" />
            </div>
        );
    }

    if (!courseId || !unitId || !topicId) {
        return (
            <div className="flex h-screen items-center justify-center bg-gradient-to-b from-[#eff6ff] via-[#f7faff] to-[#eef2ff] text-rose-600 font-bold">
                Geçersiz URL. Lütfen içerik yönetimi sayfasından bir konu seçin.
            </div>
        );
    }

    return (
        <>
            <TopicEditor
                title={title} setTitle={setTitle}
                courseName={courseName} unitName={unitName}
                steps={steps} setSteps={setSteps}
                sourceText={sourceText} setSourceText={setSourceText}
                htmlContent={htmlContent} setHtmlContent={setHtmlContent}
                onSave={handleManualSave}
                onPublish={handlePublish}
                isSaving={isSaving}
                isPublishing={isPublishing}
                hasUnsavedChanges={hasUnsavedChanges}
                hasUnpublishedChanges={hasUnpublishedChanges}
                draftStatus={draftStatus}
                onDiscardDraft={handleDiscardDraft}
                isDiscardingDraft={isDiscardingDraft}
                onRestoreHistory={handleRestoreHistory}
                onOpenAi={(idx) => {
                    setAiTargetIndex(idx);
                    setTimeout(() => setIsAIOpen(true), 10);
                }}
            />

            {isAIOpen && (
                <AiLessonStepGenerationDialog
                    isOpen={isAIOpen}
                    onOpenChange={setIsAIOpen}
                    topicTitle={title}
                    sourceText={sourceText}
                    targetIndex={aiTargetIndex}
                    onStepsGenerated={handleStepsGenerated}
                />
            )}
        </>
    );
}

export default function Page() {
    return (
        <Suspense fallback={<div className="flex h-screen items-center justify-center bg-gradient-to-b from-[#eff6ff] via-[#f7faff] to-[#eef2ff]"><Loader2 className="h-12 w-12 animate-spin text-indigo-600" /></div>}>
            <TopicEditorWrapper />
        </Suspense>
    );
}
