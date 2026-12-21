'use client';

import { useState, useEffect, useMemo } from 'react';
import { Button } from '@/components/ui/button';
import { Card, CardContent, CardHeader, CardTitle, CardFooter } from '@/components/ui/card';
import { ArrowLeft, Loader2, Book, Library, ListTodo, Users, FileJson, FileQuestion, Layers, FileText, RefreshCw } from 'lucide-react';
import { SelectionGrid } from '@/components/selection-grid';
import { JsonDataEditor } from '@/components/json-data-editor';
import { TextDataEditor } from '@/components/text-data-editor';
import { getStaticData, saveStaticData, getStaticHtmlContent, saveStaticHtmlContent, syncFirestoreToJson } from './actions';
import { getExamCreationData } from '@/app/teacher/exams/actions';
import type { Course, Unit, Topic, SchoolClass } from '@/lib/types';
import Link from 'next/link';
import { Badge } from '@/components/ui/badge';
import { cn } from '@/lib/utils';
import { useToast } from '@/hooks/use-toast';
import { TeacherShell } from '@/components/teacher-shell';
import { invalidateClientCurriculumVersion } from '@/lib/curriculum-fetch';
import { useCurriculumAutoRefresh } from '@/hooks/use-curriculum-auto-refresh';

type EnrichedCourse = Course & { units: (Unit & { topics: Topic[] })[] };

const DATA_TYPES = [
    { id: 'questions', name: 'Soru Bankası (Genel)', icon: FileQuestion },
    { id: 'examQuestions', name: 'Soru Bankası (Deneme)', icon: FileQuestion },
    { id: 'activity-items', name: 'Etkinlik Verileri', icon: Layers },
    { id: 'yazilacaklar', name: 'Yazılacaklar', icon: FileText },
    { id: 'ozetler', name: 'İnteraktif Özetler (HTML)', icon: FileText },
    { id: 'flows', name: 'Ders Akışları', icon: FileText },
];

export default function VeriEditoruPage() {
    const [step, setStep] = useState(0);
    const [isLoading, setIsLoading] = useState(true);
    const [isDataLoading, setIsDataLoading] = useState(false);
    
    // Curriculum structure data
    const [allClasses, setAllClasses] = useState<SchoolClass[]>([]);
    const [allCourses, setAllCourses] = useState<EnrichedCourse[]>([]);
    
    // Selections
    const [dataType, setDataType] = useState<string | null>(null);
    const [selection, setSelection] = useState<{
        classId?: string,
        courseId?: string,
        unitId?: string,
        topicId?: string,
    }>({});
    const [selectionName, setSelectionName] = useState<string>('');

    // Editor state
    const [activeData, setActiveData] = useState<any>(null);
    const [activeDataId, setActiveDataId] = useState<string | null>(null);
    
    // --- YENİ: Editör aktif mi kontrolü ---
    const isEditorActive = activeData !== null;

    const [isSyncing, setIsSyncing] = useState(false);
    const { toast } = useToast();

    const handleSync = async () => {
        setIsSyncing(true);
        try {
            const res = await syncFirestoreToJson();
            if (res.success) {
                invalidateClientCurriculumVersion();
                toast({
                    title: "Senkronizasyon Başarılı!",
                    description: res.message || `${res.syncedQuestions || 0} soru ve ${res.syncedActivities || 0} etkinlik JSON paketine eklendi. Artık %100 ücretsiz kota ile çalışacaktır.`,
                });
            } else {
                toast({
                    title: "Senkronizasyon Hatası",
                    description: res.error || "İşlem sırasında hata oluştu.",
                    variant: "destructive"
                });
            }
        } catch (e: any) {
            toast({
                title: "Hata",
                description: e.message || "Bağlantı hatası.",
                variant: "destructive"
            });
        } finally {
            setIsSyncing(false);
        }
    };

    const loadCurriculum = async (silent = false) => {
        if (!silent) setIsLoading(true);
        const data = await getExamCreationData();
        if (!data.error) {
            setAllClasses(data.classes);
            setAllCourses(data.courses);
        }
        if (!silent) setIsLoading(false);
    };

    useEffect(() => {
        loadCurriculum();
    }, []);

    // Başka sekmede veri değişince müfredat ağacını sessizce yenile; editör açıkken duraklat.
    useCurriculumAutoRefresh(
        () => loadCurriculum(true),
        { enabled: !isEditorActive && !isSyncing && !isDataLoading }
    );

    const handleBack = () => {
        if (activeData !== null) {
            setActiveData(null);
            setActiveDataId(null);
            return;
        }
        if (step > 0) {
            setStep(prev => prev - 1);
        }
    };
    
    const handleDataTypeSelect = (type: string) => {
        setDataType(type);
        setStep(1);
    };

    const handleHierarchySelect = async (level: number, id: string, name: string) => {
        const newSelection = { ...selection };
        if (level === 1) { // Class
            newSelection.classId = id;
            newSelection.courseId = undefined;
            newSelection.unitId = undefined;
            newSelection.topicId = undefined;
        } else if (level === 2) { // Course
            newSelection.courseId = id;
            newSelection.unitId = undefined;
            newSelection.topicId = undefined;
        } else if (level === 3) { // Unit
            newSelection.unitId = id;
            newSelection.topicId = undefined;
        } else if (level === 4) { // Topic
            newSelection.topicId = id;
        }

        setSelection(newSelection);
        setSelectionName(name);

        const targetId = id === 'all' ? (newSelection.unitId || newSelection.courseId || '') : id;

        // Bitiş koşulları
        if (level === 4 || id === 'all') {
            setIsDataLoading(true);
            const finalDataType = (dataType === 'activity-items' && id === 'all' && newSelection.unitId) ? 'activities' : dataType;
            
            const result = dataType === 'ozetler' || dataType === 'flows'
                ? await getStaticHtmlContent(finalDataType!, targetId)
                : await getStaticData(finalDataType!, targetId);

            if (result.success) {
                setActiveData(result.data);
                setActiveDataId(targetId);
            } else {
                console.error(result.error);
                setActiveData(null); 
            }
            setIsDataLoading(false);
        } else {
            setStep(level + 1);
        }
    };
    
     const filteredCourses = useMemo(() => {
        if (!selection.classId || selection.classId === 'all') return allCourses;
        return allCourses.filter(c => c.classId === selection.classId || !c.classId);
    }, [selection.classId, allCourses]);

    const filteredUnits = useMemo(() => {
        if (!selection.courseId || selection.courseId === 'all') return [];
        const course = filteredCourses.find(c => c.id === selection.courseId);
        return course?.units || [];
    }, [selection.courseId, filteredCourses]);

    const filteredTopics = useMemo(() => {
        if (!selection.unitId || selection.unitId === 'all') return [];
        const unit = filteredUnits.find(u => u.id === selection.unitId);
        return unit?.topics || [];
    }, [selection.unitId, filteredUnits]);
    
    const renderContent = () => {
        if(isDataLoading || isLoading) return <div className="flex h-full w-full items-center justify-center"><Loader2 className="h-12 w-12 animate-spin text-indigo-600"/></div>;

        if (isEditorActive && activeDataId && dataType) {
             return (
                <div className="w-full h-full flex flex-col">
                    {dataType === 'ozetler' || dataType === 'flows' ? (
                        <TextDataEditor
                            fileName={`${selectionName} (${dataType})`}
                            initialContent={activeData}
                            saveAction={async (content) => {
                                const res = await saveStaticHtmlContent(dataType, activeDataId, content);
                                if (res.success) invalidateClientCurriculumVersion();
                                return res;
                            }}
                        />
                    ) : (
                        <JsonDataEditor 
                            fileName={`${selectionName} (${dataType})`}
                            initialData={activeData}
                            saveAction={async (data) => {
                                const res = await saveStaticData(dataType!, activeDataId, data);
                                if (res.success) invalidateClientCurriculumVersion();
                                return res;
                            }}
                        />
                    )}
                </div>
             );
        }

        switch(step) {
            case 0:
                return <SelectionGrid items={DATA_TYPES} onSelect={(id) => handleDataTypeSelect(id)} titleKey="name" isLoading={false} />;
            case 1:
                return <SelectionGrid items={allClasses} onSelect={(id, name) => handleHierarchySelect(1, id, name)} titleKey="name" isLoading={isLoading} />;
            case 2:
                return <SelectionGrid items={filteredCourses} onSelect={(id, name) => handleHierarchySelect(2, id, name)} titleKey="title" isLoading={isLoading} />;
            case 3:
                const units = allCourses.find(c => c.id === selection.courseId)?.units || [];
                return <SelectionGrid items={units} onSelect={(id, name) => handleHierarchySelect(3, id, name)} specialOptions={[{ id: 'all', name: `Tüm Üniteler (${selection.courseId})`}]} titleKey="title" isLoading={isLoading} />;
            case 4:
                const topics = allCourses.flatMap(c => c.units).find(u => u.id === selection.unitId)?.topics || [];
                return <SelectionGrid items={topics} onSelect={(id, name) => handleHierarchySelect(4, id, name)} specialOptions={[{ id: 'all', name: `Tüm Konular (${selection.unitId})`}]} titleKey="title" isLoading={isLoading} />;
            default: return <p>Bir seçim yapın.</p>;
        }
    };
    
    return (
        <TeacherShell
            title="Veri Editörü"
            subtitle="Uygulamanın statik JSON ve HTML içerik dosyalarını doğrudan düzenleyin."
            badge="STATİK DOSYA"
            icon={<FileJson className="h-6 w-6 text-purple-600"/>}
            maxWidthClass={isEditorActive ? 'max-w-[98vw]' : 'max-w-7xl'}
            rightActions={
                !isEditorActive ? (
                    <Button
                        variant="outline"
                        size="sm"
                        onClick={handleSync}
                        disabled={isSyncing}
                        className="bg-purple-50 border-purple-200 hover:bg-purple-100 text-purple-700 text-xs font-semibold gap-2"
                    >
                        {isSyncing ? (
                            <>
                                <Loader2 className="h-3.5 w-3.5 animate-spin text-purple-600" />
                                Senkronize Ediliyor...
                            </>
                        ) : (
                            <>
                                <RefreshCw className="h-3.5 w-3.5 text-purple-600" />
                                Firestore &rarr; JSON Senkronize Et
                            </>
                        )}
                    </Button>
                ) : undefined
            }
        >
            <Card className={`bg-white/95 border-slate-200 shadow-sm flex flex-col transition-all duration-300 ${isEditorActive ? 'h-[82vh]' : 'min-h-[65vh]'}`}>
                <CardHeader className="border-b border-slate-100 bg-slate-50/70 py-3">
                    <div className="flex flex-wrap items-center justify-between gap-2">
                        <CardTitle className="text-lg sm:text-xl text-slate-900 truncate max-w-[80%]">
                            {activeData !== null ? `Düzenleniyor: ${selectionName}` : `Adım ${step}: Seçim Yapın`}
                        </CardTitle>
                        {step > 0 || activeData !== null ? (
                            <Button variant="outline" size="sm" onClick={handleBack} className="border-slate-200 text-slate-700 hover:bg-white shrink-0">
                                <ArrowLeft className="mr-1.5 h-4 w-4" /> Geri
                            </Button>
                        ) : null}
                    </div>
                </CardHeader>
                <CardContent className={`flex-grow flex flex-col overflow-y-auto ${isEditorActive ? 'p-2' : 'justify-center items-start p-6'}`}>
                    {renderContent()}
                </CardContent>
            </Card>
        </TeacherShell>
    );
}