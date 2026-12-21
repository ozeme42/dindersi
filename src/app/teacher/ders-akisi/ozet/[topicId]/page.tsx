'use client';

import { useState, useEffect, Suspense, useCallback } from 'react';
import { Button } from '@/components/ui/button';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Loader2, Wand2, Download, Columns, Save, PlusCircle, Trash2 } from 'lucide-react';
import type { Topic, ActivityItem } from '@/lib/types';
import Link from 'next/link';
import { useParams, useSearchParams, useRouter } from 'next/navigation';
import { doc, getDoc, collection, query, where, getDocs } from 'firebase/firestore';
import { db } from '@/lib/firebase';
import { useToast } from '@/hooks/use-toast';
import { Textarea } from '@/components/ui/textarea';
import { Input } from '@/components/ui/input';
import { generateTopicSummary } from '@/ai/flows/generate-topic-summary-flow';
import { deleteBulkActivityItems, saveActivityItem } from '@/app/teacher/activity-data/actions';
import { updateTopicContent } from '@/app/teacher/content-creation/edit/actions';
import { TeacherShell } from '@/components/teacher-shell';
import { fetchCurriculumFresh, invalidateClientCurriculumVersion } from '@/lib/curriculum-fetch';

async function getDefinitionsForTopic(topicId: string): Promise<ActivityItem[]> {
    if (!topicId) return [];
    try {
        const q = query(collection(db, 'activityItems'), where('topicId', '==', topicId), where('type', '==', 'definition'));
        const querySnapshot = await getDocs(q);
        return querySnapshot.docs.map(
            (docSnap) =>
                ({
                    id: docSnap.id,
                    ...docSnap.data(),
                }) as ActivityItem
        );
    } catch (error) {
        console.error('Error fetching definitions for topic:', error);
        return [];
    }
}

function OzetPageContent() {
    const searchParams = useSearchParams();
    const router = useRouter();
    const params = useParams();
    const topicId = params.topicId as string;
    const courseId = searchParams.get('courseId');
    const unitId = searchParams.get('unitId');
    const { toast } = useToast();

    const [topic, setTopic] = useState<Topic | null>(null);
    const [definitions, setDefinitions] = useState<ActivityItem[]>([]);
    const [notes, setNotes] = useState<string[]>([]);
    const [originalDefinitionIds, setOriginalDefinitionIds] = useState<Set<string>>(new Set());

    const [isLoading, setIsLoading] = useState(true);
    const [isSaving, setIsSaving] = useState(false);
    const [isGenerating, setIsGenerating] = useState(false);
    const [error, setError] = useState<string | null>(null);

    const fetchContent = useCallback(async () => {
        if (!topicId || !courseId || !unitId) {
            setError('Eksik bilgi: Gerekli konu detayları bulunamadı.');
            setIsLoading(false);
            return;
        }
        setIsLoading(true);
        setError(null);
        try {
            const topicRef = doc(db, 'courses', courseId, 'units', unitId, 'topics', topicId);
            const topicSnap = await getDoc(topicRef);

            if (topicSnap.exists()) {
                const topicData = topicSnap.data() as Topic;
                setTopic(topicData);

                const fetchedDefinitions = await getDefinitionsForTopic(topicId);
                setDefinitions(fetchedDefinitions);
                setOriginalDefinitionIds(new Set(fetchedDefinitions.map((d) => d.id)));
                setNotes(topicData.writingContent?.notes || []);
            } else {
                let title = 'Ders Özeti';
                try {
                    const mRes = await fetchCurriculumFresh('/curriculum/manifest.json');
                    if (mRes.ok) {
                        const manifest = await mRes.json();
                        for (const g of manifest.classGroups || []) {
                            for (const c of g.courses || []) {
                                for (const u of c.units || []) {
                                    for (const t of u.topics || []) {
                                        if (t.id === topicId) {
                                            title = t.title;
                                            break;
                                        }
                                    }
                                }
                            }
                        }
                    }
                } catch {}

                let staticNotes: string[] = [];
                let staticDefs: ActivityItem[] = [];

                try {
                    const yRes = await fetchCurriculumFresh(`/curriculum/yazilacaklar/${topicId}.json`);
                    if (yRes.ok) {
                        const yData = await yRes.json();
                        staticNotes = yData.notes || [];
                        if (Array.isArray(yData.conceptDefinitions)) {
                            staticDefs = yData.conceptDefinitions.map((cd: any, idx: number) => ({
                                id: `static-def-${idx}`,
                                type: 'definition' as const,
                                content: { term: cd.concept, definition: cd.definition },
                                topicId,
                                courseId,
                                unitId,
                            }));
                        }
                    }
                } catch {}

                if (staticDefs.length === 0) {
                    try {
                        const aRes = await fetchCurriculumFresh(`/curriculum/activities/${topicId}.json`);
                        if (aRes.ok) {
                            const aData = await aRes.json();
                            staticDefs = aData
                                .filter((it: any) => it.type === 'definition')
                                .map((it: any, idx: number) => ({ ...it, id: it.id || `static-def-${idx}` }));
                        }
                    } catch {}
                }

                if (staticNotes.length > 0 || staticDefs.length > 0 || title !== 'Ders Özeti') {
                    setTopic({
                        id: topicId,
                        title,
                        courseId,
                        unitId,
                        writingContent: { notes: staticNotes, conceptDefinitions: [] },
                    } as Topic);
                    setDefinitions(staticDefs);
                    setOriginalDefinitionIds(new Set(staticDefs.map((d) => d.id)));
                    setNotes(staticNotes);
                } else {
                    setError('Konu bulunamadı.');
                }
            }
        } catch {
            setError('İçerik alınırken bir hata oluştu.');
        } finally {
            setIsLoading(false);
        }
    }, [topicId, courseId, unitId]);

    useEffect(() => {
        fetchContent();
    }, [fetchContent]);

    const handleGenerate = async () => {
        if (!topic?.sourceText && !topic?.title) {
            toast({
                title: 'Kaynak Metin Eksik',
                description: 'Lütfen önce konu düzenleme ekranından bir kaynak metin girin.',
                variant: 'destructive',
            });
            return;
        }
        setIsGenerating(true);
        try {
            const result = await generateTopicSummary({ sourceText: topic.sourceText || topic.title });
            setNotes(result.notes || []);
            if (result.conceptDefinitions && result.conceptDefinitions.length > 0) {
                const generatedDefs: ActivityItem[] = result.conceptDefinitions.map((cd: any, index: number) => ({
                    id: `new-ai-${Date.now()}-${index}`,
                    type: 'definition',
                    content: { term: cd.concept, definition: cd.definition },
                    courseId: courseId || '',
                    unitId: unitId || '',
                    topicId: topicId || '',
                }));
                setDefinitions(generatedDefs);
            }
            toast({
                title: 'Başarılı',
                description: 'Anahtar kavramlar ve notlar yapay zeka tarafından oluşturuldu.',
            });
        } catch (e: unknown) {
            toast({
                title: 'Hata',
                description: e instanceof Error ? e.message : 'Yapay zeka ile notlar üretilemedi.',
                variant: 'destructive',
            });
        } finally {
            setIsGenerating(false);
        }
    };

    const handleSave = async () => {
        if (!courseId || !unitId || !topicId || !topic) return;
        setIsSaving(true);

        const isUnsavedId = (id?: string) => !id || id.startsWith('new-') || id.startsWith('static-');
        const newDefinitions = definitions.filter((d) => isUnsavedId(d.id));
        const updatedDefinitions = definitions.filter((d) => !isUnsavedId(d.id));
        const currentDefinitionIds = new Set(updatedDefinitions.map((d) => d.id));
        const idsToDelete = [...originalDefinitionIds].filter((id) => !isUnsavedId(id) && !currentDefinitionIds.has(id));

        const serializeItem = (item: Partial<ActivityItem>) => {
            const { createdAt, ...rest } = item;
            return rest;
        };

        const savePromises = [
            ...newDefinitions.map((d) => saveActivityItem(serializeItem({ ...d, id: undefined }))),
            ...updatedDefinitions.map((d) => saveActivityItem(serializeItem(d))),
            idsToDelete.length > 0 ? deleteBulkActivityItems(idsToDelete) : Promise.resolve(),
            updateTopicContent({
                courseId,
                unitId,
                topicId,
                steps: topic.steps || [],
                writingContent: { notes, conceptDefinitions: [] },
            } as any),
        ];

        try {
            await Promise.all(savePromises);
            invalidateClientCurriculumVersion();
            toast({ title: 'Kaydedildi', description: 'Oluşturulan içerik konuya başarıyla kaydedildi.' });
            router.push(`/teacher/smartboard/yazilacaklar/oyun?courseId=${courseId}&unitId=${unitId}&topicId=${topicId}`);
        } catch {
            toast({ title: 'Hata', description: 'Kaydederken bir hata oluştu.', variant: 'destructive' });
        } finally {
            setIsSaving(false);
        }
    };

    const handleNoteChange = (index: number, value: string) => {
        const next = [...notes];
        next[index] = value;
        setNotes(next);
    };
    const addNote = () => setNotes([...notes, '']);
    const removeNote = (index: number) => setNotes(notes.filter((_, i) => i !== index));

    const handleDefinitionChange = (index: number, field: 'term' | 'definition', value: string) => {
        const next = [...definitions];
        if (next[index]?.content) {
            next[index].content[field] = value;
            setDefinitions(next);
        }
    };
    const addDefinition = () => {
        if (!courseId || !unitId || !topicId) return;
        setDefinitions([
            ...definitions,
            {
                id: `new-${Date.now()}`,
                type: 'definition',
                content: { term: '', definition: '' },
                courseId,
                unitId,
                topicId,
            },
        ]);
    };
    const removeDefinition = (index: number) => setDefinitions(definitions.filter((_, i) => i !== index));

    const handleDownload = () => {
        const dataToDownload = {
            kavramlar: definitions.map((d) => ({ kavram: d.content?.term || '', tanim: d.content?.definition || '' })),
            notlar: notes,
        };
        const blob = new Blob([JSON.stringify(dataToDownload, null, 2)], { type: 'application/json' });
        const url = URL.createObjectURL(blob);
        const link = document.createElement('a');
        link.href = url;
        link.download = `yazilacaklar_${(topic?.title || 'ozet').replace(/\s+/g, '_').toLowerCase()}.json`;
        document.body.appendChild(link);
        link.click();
        document.body.removeChild(link);
        URL.revokeObjectURL(url);
    };

    const backUrl = '/teacher/ders-akisi';

    if (isLoading) {
        return (
            <div className="flex min-h-[100dvh] items-center justify-center bg-gradient-to-b from-[#eff6ff] via-[#f7faff] to-[#eef2ff]">
                <Loader2 className="h-10 w-10 animate-spin text-sky-500" />
            </div>
        );
    }
    if (error) {
        return (
            <TeacherShell title="Ders Notu" backHref={backUrl} icon={<Columns className="w-5 h-5" />}>
                <div className="bg-white rounded-3xl border-2 border-rose-200 p-8 text-center max-w-md mx-auto space-y-4">
                    <p className="text-rose-700 font-bold">{error}</p>
                    <Button asChild variant="outline" className="rounded-xl font-bold">
                        <Link href={backUrl}>Akışa Dön</Link>
                    </Button>
                </div>
            </TeacherShell>
        );
    }
    if (!topic) {
        return (
            <TeacherShell title="Ders Notu" backHref={backUrl} icon={<Columns className="w-5 h-5" />}>
                <div className="text-center p-8 font-bold text-slate-600">Konu yüklenemedi.</div>
            </TeacherShell>
        );
    }

    return (
        <TeacherShell
            title={topic?.title || 'Yazılacaklar'}
            subtitle="Anahtar kavramları ve önemli notları oluşturup akıllı tahtada gösterin."
            badge="Konu Özeti"
            icon={<Columns className="w-5 h-5" />}
            backHref={backUrl}
            backLabel="Akışa Dön"
            rightActions={
                <div className="flex flex-wrap items-center gap-2">
                    <Button
                        size="sm"
                        variant="outline"
                        onClick={handleGenerate}
                        disabled={isGenerating || isLoading}
                        className="rounded-xl border-2 font-bold text-xs h-9 cursor-pointer"
                    >
                        {isGenerating ? (
                            <Loader2 className="mr-1.5 h-3.5 w-3.5 animate-spin" />
                        ) : (
                            <Wand2 className="mr-1.5 h-3.5 w-3.5 text-violet-600" />
                        )}
                        AI ile Doldur
                    </Button>
                    <Button
                        size="sm"
                        variant="outline"
                        onClick={handleDownload}
                        disabled={definitions.length === 0 && notes.length === 0}
                        className="rounded-xl border-2 font-bold text-xs h-9 cursor-pointer"
                    >
                        <Download className="mr-1.5 h-3.5 w-3.5" /> JSON
                    </Button>
                    <Button
                        size="sm"
                        onClick={handleSave}
                        disabled={isSaving}
                        className="rounded-xl bg-gradient-to-r from-sky-500 to-indigo-600 text-white font-extrabold text-xs h-9 cursor-pointer"
                    >
                        {isSaving ? <Loader2 className="mr-1.5 h-3.5 w-3.5 animate-spin" /> : <Save className="mr-1.5 h-3.5 w-3.5" />}
                        Kaydet ve Aç
                    </Button>
                </div>
            }
        >
            <div className="grid grid-cols-1 md:grid-cols-2 gap-5">
                <Card className="bg-white rounded-3xl border-2 border-slate-200/90 border-b-[5px] border-b-slate-300/80 shadow-sm">
                    <CardHeader>
                        <div className="flex justify-between items-center gap-2">
                            <CardTitle className="text-lg font-headline font-black text-slate-900">
                                Kavramlar ve Tanımları
                            </CardTitle>
                            <Button size="sm" variant="outline" onClick={addDefinition} className="rounded-xl font-bold text-xs cursor-pointer">
                                <PlusCircle className="mr-1.5 h-3.5 w-3.5 text-sky-600" /> Ekle
                            </Button>
                        </div>
                    </CardHeader>
                    <CardContent className="space-y-4">
                        {definitions.length > 0 ? (
                            definitions.map((item, index) => (
                                <div key={item.id} className="space-y-2 border-b border-slate-100 pb-3 last:border-b-0">
                                    <div className="flex items-center gap-2">
                                        <Input
                                            className="font-bold bg-slate-50 border-slate-200"
                                            placeholder="Kavram..."
                                            value={item.content.term || ''}
                                            onChange={(e) => handleDefinitionChange(index, 'term', e.target.value)}
                                        />
                                        <Button
                                            size="icon"
                                            variant="ghost"
                                            className="shrink-0 text-rose-500 hover:bg-rose-50 cursor-pointer"
                                            onClick={() => removeDefinition(index)}
                                        >
                                            <Trash2 className="h-4 w-4" />
                                        </Button>
                                    </div>
                                    <Textarea
                                        className="bg-slate-50 border-slate-200"
                                        placeholder="Tanım..."
                                        value={item.content.definition || ''}
                                        onChange={(e) => handleDefinitionChange(index, 'definition', e.target.value)}
                                    />
                                </div>
                            ))
                        ) : (
                            <p className="text-slate-500 text-sm text-center py-6">Bu konu için tanım bulunamadı.</p>
                        )}
                    </CardContent>
                </Card>

                <Card className="bg-white rounded-3xl border-2 border-slate-200/90 border-b-[5px] border-b-slate-300/80 shadow-sm">
                    <CardHeader>
                        <div className="flex justify-between items-center gap-2">
                            <CardTitle className="text-lg font-headline font-black text-slate-900">
                                Önemli Notlar
                            </CardTitle>
                            <Button size="sm" variant="outline" onClick={addNote} className="rounded-xl font-bold text-xs cursor-pointer">
                                <PlusCircle className="mr-1.5 h-3.5 w-3.5 text-emerald-600" /> Ekle
                            </Button>
                        </div>
                    </CardHeader>
                    <CardContent className="space-y-3">
                        {notes.length > 0 ? (
                            notes.map((note, index) => (
                                <div key={index} className="flex items-start gap-2">
                                    <Textarea
                                        className="bg-slate-50 border-slate-200"
                                        value={note}
                                        onChange={(e) => handleNoteChange(index, e.target.value)}
                                        rows={2}
                                    />
                                    <Button
                                        size="icon"
                                        variant="ghost"
                                        className="shrink-0 text-rose-500 hover:bg-rose-50 cursor-pointer"
                                        onClick={() => removeNote(index)}
                                    >
                                        <Trash2 className="h-4 w-4" />
                                    </Button>
                                </div>
                            ))
                        ) : (
                            <p className="text-slate-500 text-sm text-center py-6">Not bulunmuyor.</p>
                        )}
                    </CardContent>
                </Card>
            </div>
        </TeacherShell>
    );
}

export default function Page() {
    return (
        <Suspense
            fallback={
                <div className="flex min-h-[100dvh] items-center justify-center bg-gradient-to-b from-[#eff6ff] via-[#f7faff] to-[#eef2ff]">
                    <Loader2 className="h-10 w-10 animate-spin text-sky-500" />
                </div>
            }
        >
            <OzetPageContent />
        </Suspense>
    );
}
