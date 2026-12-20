'use client';

import { Suspense, useState, useEffect, useCallback, useMemo, useRef } from 'react';
import { useSearchParams, useRouter, useParams } from 'next/navigation';
import { db } from '@/lib/firebase';
import { doc, getDoc, collection, query, where, getDocs } from 'firebase/firestore';
import type { LessonStep, Topic, AccordionStep, ActivityLinkStep, ActivityItem, Question, ImageAsset, NotebookNoteStep, CategoryTableStep } from '@/lib/types';
import { Button } from '@/components/ui/button';
import { Card } from '@/components/ui/card';
import { 
    Loader2, BookOpen, Save, ArrowLeft, Sparkles, 
    Eye, Upload, Gamepad2, Shuffle, 
    Puzzle, Video, FileText, Image as ImageIcon, GraduationCap, HelpCircle,
    ChevronDown, Plus, Wand2, Send, Layers, Undo2, Redo2, ExternalLink, CheckCircle2, AlertCircle,
    History, Trash2, AlertTriangle, CloudUpload, ClipboardList, Clock
} from 'lucide-react';
import {
    Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle
} from '@/components/ui/dialog';
import { useToast } from '@/hooks/use-toast';
import { updateTopicContent } from './actions';
import { getLiveTopicYazilacaklarAction } from '@/app/teacher/smartboard/yazilacaklar/actions';
import { setCachedSteps } from '@/lib/lesson-cache';
import { generateCustomPromptStep } from '@/ai/flows/generate-custom-prompt-step';
import Link from 'next/link';
import { 
    DropdownMenu, DropdownMenuContent, DropdownMenuItem, DropdownMenuTrigger, DropdownMenuSeparator, DropdownMenuLabel
} from '@/components/ui/dropdown-menu';
import { StepEditorDialog } from '@/components/step-editor-dialog';
import { LessonPreviewDialog } from '@/components/lesson-preview-dialog';
import { BulkStepImportDialog } from '@/components/bulk-step-import-dialog';
import { LibraryImportDialog } from '@/components/library-import-dialog';
import { GameSelectorDialog } from '@/components/game-selector-dialog';
import { RegisteredAssetsDrawer } from '@/components/registered-assets-drawer';
import { Textarea } from '@/components/ui/textarea';
import { DndContext, closestCenter, KeyboardSensor, PointerSensor, useSensor, useSensors, type DragEndEvent } from '@dnd-kit/core';
import { arrayMove, SortableContext, sortableKeyboardCoordinates, verticalListSortingStrategy } from '@dnd-kit/sortable';
import { Input } from '@/components/ui/input';
import { AiLessonStepGenerationDialog } from '@/components/ai-lesson-step-generation-dialog';
import { SlideFilmstrip } from '@/components/studio/slide-filmstrip';
import { SlideCanvas } from '@/components/studio/slide-canvas';
import { SlideInspector } from '@/components/studio/slide-inspector';
import { ResizableStudioLayout } from '@/components/studio/resizable-studio-layout';
import { cn, cleanForAnagram, scrambleAnagramWord } from "@/lib/utils";
import { Badge } from '@/components/ui/badge';
import { Monitor, ListFilter } from 'lucide-react';
import { ContentHealthBadge, ContentHealthPanel } from '@/components/content-health-panel';
import { TopicHistoryDialog } from '@/components/topic-history-dialog';
import { LessonPlanDialog } from '@/components/lesson-plan-dialog';
import { validateLessonSteps, formatLessonMinutes } from '@/lib/lesson-step-validation';
import { StepCard } from './components/step-card';
import { InsertStepDivider } from './components/insert-step-divider';
import { extractTextFromStep, type DraggableLessonStep } from './components/step-helpers';

export type { DraggableLessonStep };

// ══ ANA KONU DÜZENLEYİCİ BİLEŞENİ ══
export function TopicEditor({ 
    title, setTitle, steps, setSteps, sourceText, setSourceText, htmlContent, setHtmlContent,
    onSave, onPublish, isSaving, isPublishing = false, hasUnsavedChanges = false, isUnitFlow = false, onOpenAi, onOpenAIGeneration, children,
    hasUnpublishedChanges = false, draftStatus, onDiscardDraft, isDiscardingDraft = false, onRestoreHistory,
    courseId: propCourseId, unitId: propUnitId, topicId: propTopicId, courseName, unitName
}: { 
    title: string, setTitle: (t: string) => void,
    steps: DraggableLessonStep[], setSteps: (s: DraggableLessonStep[] | ((prev: DraggableLessonStep[]) => DraggableLessonStep[])) => void,
    sourceText: string, setSourceText: (t: string) => void,
    htmlContent?: string, setHtmlContent?: (c: string) => void,
    onSave: () => Promise<boolean | void>,
    /** Verilmişse "Yayınla" akışı etkinleşir; onSave taslak kaydı yapar. */
    onPublish?: () => Promise<void>,
    isSaving: boolean,
    isPublishing?: boolean,
    hasUnsavedChanges?: boolean,
    /** Ekrandaki içerik son yayınlanan içerikten farklı mı? */
    hasUnpublishedChanges?: boolean,
    /** Taslak durumu: sunucudaki son taslak zamanı ve geri yükleme kaynağı. */
    draftStatus?: { savedAt: string | null; restoredFrom: 'server' | 'local' | null },
    onDiscardDraft?: () => Promise<void> | void,
    isDiscardingDraft?: boolean,
    onRestoreHistory?: (entry: { steps: LessonStep[]; sourceText: string; htmlContent: string }) => void,
    isUnitFlow?: boolean,
    onOpenAi?: (targetIndex?: number) => void;
    onOpenAIGeneration?: (type?: any) => void;
    children?: React.ReactNode;
    courseId?: string;
    unitId?: string;
    topicId?: string;
    /** Üst bağlam adları — başlık üstünde yol gösterici olarak gösterilir. */
    courseName?: string;
    unitName?: string;
}) {
    const [viewMode, setViewMode] = useState<'studio' | 'list'>('studio');
    const [selectedStepIndex, setSelectedStepIndex] = useState<number>(0);
    const [isPreviewOpen, setIsPreviewOpen] = useState(false);
    const [editingStep, setEditingStep] = useState<{ step: LessonStep; index: number } | null>(null);
    const [isBulkImportOpen, setIsBulkImportOpen] = useState(false);
    const [isLibraryPanelOpen, setIsLibraryPanelOpen] = useState(false);
    const [isGameSelectorOpen, setIsGameSelectorOpen] = useState(false);
    const [isRegisteredAssetsOpen, setIsRegisteredAssetsOpen] = useState(false);
    const [isSourceDialogOpen, setIsSourceDialogOpen] = useState(false);
    const [isHealthOpen, setIsHealthOpen] = useState(false);
    const [isPublishDialogOpen, setIsPublishDialogOpen] = useState(false);
    const [isDiscardDialogOpen, setIsDiscardDialogOpen] = useState(false);
    const [isHistoryOpen, setIsHistoryOpen] = useState(false);
    const [isPlanOpen, setIsPlanOpen] = useState(false);
    const [isLeaveDialogOpen, setIsLeaveDialogOpen] = useState(false);
    const [isLeaving, setIsLeaving] = useState(false);
    const [insertAtIndex, setInsertAtIndex] = useState<number | undefined>(undefined);
    const [libraryConfig, setLibraryConfig] = useState<{ filter: any[]; multiSelect: boolean; stepType: any; targetIndex?: number }>({ filter: [], multiSelect: false, stepType: 'content' });
    
    const [quickPromptText, setQuickPromptText] = useState('');
    const [isQuickPromptGenerating, setIsQuickPromptGenerating] = useState(false);

    // ══ UNDO / REDO HISTORY ══
    const [historyPast, setHistoryPast] = useState<DraggableLessonStep[][]>([]);
    const [historyFuture, setHistoryFuture] = useState<DraggableLessonStep[][]>([]);
    const lastInspectorGroupTimeRef = useRef<number>(0);

    const applyStepsWithHistory = useCallback(
        (
            updater: DraggableLessonStep[] | ((prev: DraggableLessonStep[]) => DraggableLessonStep[]),
            options?: { groupInspector?: boolean }
        ) => {
            setSteps((prev) => {
                const next = typeof updater === 'function' ? updater(prev) : updater;
                if (next === prev) return prev;
                const now = Date.now();
                const isGroupedBurst =
                    options?.groupInspector && now - lastInspectorGroupTimeRef.current < 800;

                if (options?.groupInspector) {
                    lastInspectorGroupTimeRef.current = now;
                } else {
                    lastInspectorGroupTimeRef.current = 0;
                }

                if (!isGroupedBurst) {
                    setHistoryPast((past) => [...past.slice(-24), prev]);
                    setHistoryFuture([]);
                }
                return next;
            });
        },
        [setSteps]
    );

    const handleUndo = useCallback(() => {
        setHistoryPast((past) => {
            if (past.length === 0) return past;
            const previous = past[past.length - 1];
            setSteps((curr) => {
                setHistoryFuture((future) => [curr, ...future.slice(0, 24)]);
                return previous;
            });
            return past.slice(0, -1);
        });
    }, [setSteps]);

    const handleRedo = useCallback(() => {
        setHistoryFuture((future) => {
            if (future.length === 0) return future;
            const [next, ...rest] = future;
            setSteps((curr) => {
                setHistoryPast((past) => [...past.slice(-24), curr]);
                return next;
            });
            return rest;
        });
    }, [setSteps]);

    const { toast } = useToast();
    const router = useRouter();
    const searchParams = useSearchParams();
    const params = useParams();
    const routeUnitId = (params?.unitId as string) || undefined;
    const resolvedUnitId = propUnitId || routeUnitId || searchParams.get('unitId') || undefined;
    const resolvedCourseId = propCourseId || searchParams.get('courseId') || undefined;
    const resolvedTopicId = propTopicId || searchParams.get('topicId') || undefined;

    const courseId = resolvedCourseId;
    const unitId = resolvedUnitId;
    const topicId = resolvedTopicId;
    
    const context = useMemo(() => ({
        courseId: resolvedCourseId,
        unitId: resolvedUnitId,
        topicId: resolvedTopicId,
        topicTitle: title || undefined,
        sourceText: sourceText || undefined,
        isUnitFlow: isUnitFlow,
    }), [resolvedCourseId, resolvedUnitId, resolvedTopicId, title, sourceText, isUnitFlow]);

    useEffect(() => {
        if (steps.length > 0 && selectedStepIndex >= steps.length) {
            setSelectedStepIndex(steps.length - 1);
        }
    }, [steps.length, selectedStepIndex]);

    // ══ KLAVYE KISAYOLLARI (Ctrl+S, Ctrl+Z, Ctrl+Y, Alt+↑/↓) ══
    useEffect(() => {
        const onKeyDown = (e: KeyboardEvent) => {
            const target = e.target as HTMLElement | null;
            const isTypingField =
                target?.tagName === 'INPUT' ||
                target?.tagName === 'TEXTAREA' ||
                target?.isContentEditable;

            if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === 's') {
                e.preventDefault();
                if (!isSaving) {
                    void onSave();
                }
                return;
            }

            if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === 'z' && !isTypingField) {
                e.preventDefault();
                if (e.shiftKey) {
                    handleRedo();
                } else {
                    handleUndo();
                }
                return;
            }

            if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === 'y' && !isTypingField) {
                e.preventDefault();
                handleRedo();
                return;
            }

            if (e.altKey && e.key === 'ArrowUp') {
                e.preventDefault();
                setSelectedStepIndex((i) => Math.max(0, i - 1));
            } else if (e.altKey && e.key === 'ArrowDown') {
                e.preventDefault();
                setSelectedStepIndex((i) => Math.min(Math.max(0, steps.length - 1), i + 1));
            }
        };

        window.addEventListener('keydown', onKeyDown);
        return () => window.removeEventListener('keydown', onKeyDown);
    }, [isSaving, onSave, handleUndo, handleRedo, steps.length]);
    
    const sensors = useSensors(
        useSensor(PointerSensor, {
            activationConstraint: {
                distance: 8,
            },
        }),
        useSensor(KeyboardSensor, {
            coordinateGetter: sortableKeyboardCoordinates,
        })
    );
    
    const addIdToSteps = (stepsList: LessonStep[]): DraggableLessonStep[] => {
        return stepsList.map((step, index) => ({ 
            ...step, 
            id: (step as any).id || `step-${Date.now()}-${index}-${Math.random()}` 
        }));
    };
    
    const handleDragEnd = (event: DragEndEvent) => {
        const { active, over } = event;
        if (over && active.id !== over.id) {
            applyStepsWithHistory((items) => {
                const oldIndex = items.findIndex((item) => item.id === active.id);
                const newIndex = items.findIndex((item) => item.id === over.id);
                return arrayMove(items, oldIndex, newIndex);
            });
        }
    };

    const handleMoveStep = (fromIndex: number, direction: 'up' | 'down') => {
        const toIndex = direction === 'up' ? fromIndex - 1 : fromIndex + 1;
        if (toIndex < 0 || toIndex >= steps.length) return;
        applyStepsWithHistory(items => arrayMove(items, fromIndex, toIndex));
        if (selectedStepIndex === fromIndex) {
            setSelectedStepIndex(toIndex);
        } else if (selectedStepIndex === toIndex) {
            setSelectedStepIndex(fromIndex);
        }
    };

    const handleQuickPromptGenerate = async () => {
        const prompt = quickPromptText.trim();
        if (!prompt) return;

        setIsQuickPromptGenerating(true);
        try {
            const result = await generateCustomPromptStep({
                userPrompt: prompt,
                topicTitle: title || 'Ders Konusu',
                sourceText: sourceText.trim() || undefined,
            });

            if (result.steps && result.steps.length > 0) {
                const newStepsWithIds: DraggableLessonStep[] = result.steps.map((step, idx) => ({
                    ...step,
                    id: (step as any).id || `step-${Date.now()}-${idx}-${Math.random()}`
                }));
                applyStepsWithHistory(prev => [...prev, ...newStepsWithIds]);
                setQuickPromptText('');
                toast({
                    title: "✅ Slayt Başarıyla Eklendi",
                    description: result.message,
                });
            }
        } catch (err: any) {
            toast({
                title: "Üretim Hatası",
                description: err.message || "Slayt üretilirken bir hata oluştu.",
                variant: "destructive"
            });
        } finally {
            setIsQuickPromptGenerating(false);
        }
    };

    const handleAddStep = (type: LessonStep['type'], defaultTitle: string, atIndex?: number) => {
        let newStep: LessonStep;

        switch(type) {
            case 'topicOutline':
                newStep = {
                    type: 'topicOutline',
                    title: defaultTitle || '📑 Konu Başlıkları',
                    description: 'Bu derste öğreneceğimiz ana başlıklar',
                    items: [
                        { number: 1, title: '1. Başlık Örneği' },
                        { number: 2, title: '2. Başlık Örneği' },
                        { number: 3, title: '3. Başlık Örneği' },
                        { number: 4, title: '4. Başlık Örneği' }
                    ]
                };
                break;
            case 'hookQuestion': newStep = { type, title: defaultTitle || '🤔 Derse Başlarken: Bir Düşünelim!', question: 'Bu konuyla ilgili merak uyandırıcı ve düşündürücü soru metni...', thoughtStarter: 'Arkadaşlarınızla tartışın: Sizce bu kavram günlük hayatımızı nasıl etkiler?', tag: '🤔 Derse Başlarken: Bir Düşünelim!' }; break;
            case 'openEndedQuestions':
                newStep = {
                    type: 'openEndedQuestions',
                    title: defaultTitle || '💭 Düşün, Tartış, Keşfet!',
                    timerSeconds: 60,
                    questions: [
                        {
                            id: 'q-1',
                            question: 'Bu konuyla ilgili sizce en önemli ders veya ahlaki mesaj nedir? Neden?',
                            hint: 'Konunun günlük hayatımıza etkilerini ve sorumluluk boyutunu düşünün.',
                            modelAnswer: 'Bu konu sorumluluk bilinci, adalet ve dayanışmanın toplum huzuru için vazgeçilmez olduğunu gösterir.',
                            keywords: ['Sorumluluk', 'Adalet', 'Dayanışma']
                        },
                        {
                            id: 'q-2',
                            question: 'Bu derste öğrendiğiniz ilkeyi okulda veya ailenizde nasıl uygulayabilirsiniz?',
                            hint: 'Arkadaş ilişkilerinizden veya günlük davranışlarınızdan somut bir örnek verin.',
                            modelAnswer: 'Verilen sözleri tutarak, insanlara yardım ederek ve adil davranarak uygulayabiliriz.',
                            keywords: ['Dürüstlük', 'Yardımlaşma', 'Güven']
                        },
                        {
                            id: 'q-3',
                            question: 'Eğer bu kurala veya ahlaki ilkeye uyulmazsa toplumda ne gibi olumsuzluklar yaşanır?',
                            hint: 'Birlikte yaşama kültürünü, karşılıklı saygıyı ve güven ortamını düşünün.',
                            modelAnswer: 'Toplumsal güven ortamı sarsılır, haksızlıklar artar ve kardeşlik bağları zayıflar.',
                            keywords: ['Güvensizlik', 'Haksızlık', 'Birlik']
                        }
                    ]
                };
                break;
            case 'clozeParagraph':
                newStep = {
                    type: 'clozeParagraph',
                    title: defaultTitle || '🧩 Paragraf Boşluk Doldurma',
                    description: 'Boşluklara uygun kavramları yerleştiriniz:',
                    paragraphWithBlanks: 'İslam dininde [1], zengin Müslümanların yılda bir kez yerine getirmesi gereken [2] bir ibadettir. Bu ibadeti yerine getirmek için kişinin [3] miktarı mala sahip olması şarttır.',
                    blanks: [
                        { id: '1', targetWord: 'zekât', hint: 'İslamın 5 şartından biri' },
                        { id: '2', targetWord: 'farz', hint: 'Kesin hüküm' },
                        { id: '3', targetWord: 'nisap', hint: 'Zenginlik ölçüsü' }
                    ],
                    distractors: ['sadaka', 'vacip']
                };
                break;
            case 'categorySort': {
                const foundCategoryTable = steps.find(s => s.type === 'categoryTable' && Array.isArray((s as any).categories) && (s as any).categories.length >= 2) as any;
                let dynamicCategories: any[] = [];
                let dynamicItems: any[] = [];

                if (foundCategoryTable && Array.isArray(foundCategoryTable.categories)) {
                    dynamicCategories = foundCategoryTable.categories.slice(0, 3).map((c: any, cIdx: number) => ({
                        id: `cat-${cIdx + 1}`,
                        name: c.name || `Kategori ${cIdx + 1}`,
                        badge: c.badge || 'Grup',
                        description: c.description || '',
                        color: c.color || (cIdx === 0 ? 'emerald' : cIdx === 1 ? 'amber' : 'indigo')
                    }));

                    foundCategoryTable.categories.slice(0, 3).forEach((c: any, cIdx: number) => {
                        (c.items || []).slice(0, 4).forEach((it: any, itIdx: number) => {
                            const raw = String(it || '').trim();
                            const colonIdx = raw.indexOf(':');
                            const itemText = colonIdx > 0 ? raw.slice(0, colonIdx).trim() : raw;
                            const hintText = colonIdx > 0 ? raw.slice(colonIdx + 1).trim() : '';
                            if (itemText && itemText.length <= 40) {
                                dynamicItems.push({
                                    id: `item-${cIdx}-${itIdx}`,
                                    text: itemText,
                                    categoryId: `cat-${cIdx + 1}`,
                                    hint: hintText
                                });
                            }
                        });
                    });
                }

                if (dynamicCategories.length >= 2 && dynamicItems.length >= 4) {
                    newStep = {
                        type: 'categorySort',
                        title: defaultTitle || `📁 ${title || 'Ünite'} Kategorilere Yerleştirme Oyunu`,
                        description: 'Maddeleri ait oldukları kategorilere sürükleyiniz veya dokunarak yerleştiriniz:',
                        categories: dynamicCategories,
                        items: dynamicItems
                    };
                } else {
                    newStep = {
                        type: 'categorySort',
                        title: defaultTitle || '📁 Kategorilere Yerleştirme Oyunu',
                        description: 'Maddeleri ait oldukları kategorilere sürükleyiniz veya dokunarak yerleştiriniz:',
                        categories: [
                            { id: 'cat-1', name: '1. Grup / Kategori', badge: '1. Bölüm', description: 'İlk gruba ait kavramlar', color: 'emerald' },
                            { id: 'cat-2', name: '2. Grup / Kategori', badge: '2. Bölüm', description: 'İkinci gruba ait kavramlar', color: 'amber' },
                        ],
                        items: [
                            { id: 'item-1', text: '1. Temel Kavram', categoryId: 'cat-1', hint: '1. kategoriye aittir.' },
                            { id: 'item-2', text: '2. Temel Kavram', categoryId: 'cat-2', hint: '2. kategoriye aittir.' },
                            { id: 'item-3', text: '3. Temel Kavram', categoryId: 'cat-1', hint: '1. kategoriye aittir.' },
                            { id: 'item-4', text: '4. Temel Kavram', categoryId: 'cat-2', hint: '2. kategoriye aittir.' }
                        ]
                    };
                }
                break;
            }
            case 'notebookNote':
                newStep = {
                    type: 'notebookNote',
                    title: defaultTitle || '✏️ Defterimize Yazalım',
                    noteTitle: 'Dersin En Önemli Özet Maddeleri',
                    notes: [
                        '1. Konuyla ilgili deftere yazılacak 1. kural...',
                        '2. Konuyla ilgili deftere yazılacak 2. kural...',
                        '3. Konuyla ilgili deftere yazılacak 3. kural...'
                    ],
                    suggestedMinutes: 3
                };
                break;
            case 'processFlow':
                newStep = {
                    type: 'processFlow',
                    title: defaultTitle || '🪜 Adım Adım Yol Haritası & Süreç',
                    steps: [
                        { stepNumber: 1, title: '1. Aşama', description: 'Birinci aşamanın açıklaması...' },
                        { stepNumber: 2, title: '2. Aşama', description: 'İkinci aşamanın açıklaması...' },
                        { stepNumber: 3, title: '3. Aşama', description: 'Üçüncü aşamanın açıklaması...' }
                    ]
                };
                break;
            case 'conceptMatrix':
                newStep = {
                    type: 'conceptMatrix',
                    title: defaultTitle || '🔲 4 Boyutta Konu Analizi',
                    topicName: 'Ders Konusu',
                    quadrants: [
                        { label: '1. Nedir? (Tanım)', content: 'Temel tanım ve kavram...' },
                        { label: '2. Niçin Önemlidir? (Amaç)', content: 'Önemi ve hikmeti...' },
                        { label: '3. Nasıl Uygulanır? (Pratik)', content: 'Hayata geçirilme biçimi...' },
                        { label: '4. Bize Ne Kazandırır? (Fayda)', content: 'Bireysel ve toplumsal sonuçları...' }
                    ]
                };
                break;
            case 'categoryTable':
                newStep = {
                    type: 'categoryTable',
                    title: defaultTitle || '📊 Konu Sınıflandırma Tablosu',
                    tableTitle: 'Konu Sınıflandırma Tablosu',
                    description: 'Konunun temel türleri ve kategorileri',
                    categories: [
                        { name: '1. Kategori (Örn: Farz)', badge: 'Zorunlu', color: 'emerald', items: ['Örnek madde 1', 'Örnek madde 2', 'Örnek madde 3'] },
                        { name: '2. Kategori (Örn: Vacip)', badge: 'Kuvvetli Emir', color: 'amber', items: ['Örnek madde 1', 'Örnek madde 2'] },
                        { name: '3. Kategori (Örn: Sünnet)', badge: 'Müstehap', color: 'indigo', items: ['Örnek madde 1', 'Örnek madde 2'] }
                    ]
                };
                break;
            case 'content': newStep = { type, title: defaultTitle, content: '<h1>Başlık</h1><p>İçeriği buraya girin...</p>' }; break;
            case 'objectiveList': newStep = { type, title: defaultTitle, items: ['Yeni hedef...'] }; break;
            case 'conceptExplanation': newStep = { type, title: defaultTitle, items: [{ concept: "Kavram 1", definition: "Tanım 1"}] }; break;
            case 'flashcard': newStep = { type, title: defaultTitle, cards: [{ term: 'Terim', definition: 'Tanım' }] }; break;
            case 'visual': newStep = { type, title: defaultTitle, imageUrl: 'https://placehold.co/800x600.png' }; break;
            case 'mcq': newStep = { type, title: defaultTitle, question: 'Soru metni?', options: ['Seçenek A', 'Seçenek B', 'Seçenek C', 'Seçenek D'], correctAnswer: 'Seçenek A' }; break;
            case 'tf': newStep = { type, title: defaultTitle, statement: 'Bu ifade doğru mu?', isTrue: true }; break;
            case 'trueFalseList': newStep = { type, title: defaultTitle, questions: [{ statement: 'Yeni ifade...', isTrue: true}] }; break;
            case 'fitb': newStep = { type, title: defaultTitle, sentenceWithBlank: 'Boşluğu _____ doldurun.', options: ['Cevap A', 'Cevap B', 'Cevap C', 'Cevap D'], correctAnswer: 'Cevap A' }; break;
            case 'anagramGame': newStep = { type, title: 'Kelime Dehası', cards: [{ definition: 'İpucu', scrambledWord: 'YENI', correctAnswer: 'YENİ' }] }; break;
            case 'anagramFlashcard': newStep = { type, title: defaultTitle, cards: [{ definition: 'İpucu', scrambledWord: 'AKARNA', correctAnswer: 'ANKARA' }] }; break;
            case 'sentenceScramble': newStep = { type, title: defaultTitle, scrambledSentence: 'bir bu cümledir karışık', correctSentence: 'bu bir karışık cümledir' }; break;
            case 'iframe': newStep = { type, title: defaultTitle, url: 'https://phet.colorado.edu/tr/simulations/list' }; break;
            case 'htmlSlide': newStep = { type: 'htmlSlide', title: 'İnteraktif Sunum', htmlContent: '<div class="p-8 bg-slate-900 rounded-3xl text-white text-center"><h1 class="text-3xl font-black mb-4">Başlık</h1><p class="text-slate-300">İçerik buraya gelecek.</p></div>' }; break;
            case 'pdfSlide': newStep = { type: 'pdfSlide', title: defaultTitle || 'PDF / Sunu Slaytı', pdfUrl: '' }; break;
            case 'video': newStep = { type, title: defaultTitle, url: 'https://www.youtube.com/embed/...' }; break;
            case 'activityLink': 
                newStep = {
                    type: 'activityLink',
                    title: 'Yeni Etkinlik',
                    activityType: '/oyunlar/kelime-avi/oyun',
                    activityLabel: 'Kelime Avı',
                    courseId: context?.courseId,
                    unitId: context?.unitId,
                    topicId: context?.topicId,
                };
                break;
            case 'matching':
            case 'conceptMatching':
                newStep = {
                    type: 'matching',
                    title: defaultTitle || 'Kavram - Tanım Eşleştirme',
                    pairs: [
                        { concept: 'Kavram 1', definition: 'Birinci kavramın açıklaması ve tanımı...' },
                        { concept: 'Kavram 2', definition: 'İkinci kavramın açıklaması ve tanımı...' },
                        { concept: 'Kavram 3', definition: 'Üçüncü kavramın açıklaması ve tanımı...' }
                    ]
                };
                break;
            case 'accordion': newStep = { type: 'accordion', title: 'Akordiyon Özet', items: [{ id: `item-${Date.now()}`, title: 'Başlık 1', content: 'İçerik 1'}] }; break;
            case 'miniGame': {
                const mcqSteps = steps.filter(s => (s.type === 'mcq' || (s.type as string) === 'Çoktan Seçmeli') && (s as any).question);
                let initialGameQuestions: any[] = [];
                if (mcqSteps.length >= 2) {
                    initialGameQuestions = mcqSteps.slice(0, 10).map((s: any, idx: number) => ({
                        id: s.id || `q-${idx + 1}`,
                        question: s.question,
                        options: s.options || ['A', 'B', 'C', 'D'],
                        correctAnswerIndex: s.correctAnswerIndex ?? 0
                    }));
                } else {
                    const foundTable = steps.find(s => s.type === 'categoryTable' && Array.isArray((s as any).categories)) as any;
                    if (foundTable) {
                        const pairs: { term: string; def: string }[] = [];
                        foundTable.categories.forEach((cat: any) => {
                            (cat.items || []).forEach((it: any) => {
                                const text = String(it || '').trim();
                                const colonIdx = text.indexOf(':');
                                if (colonIdx > 0) {
                                    const term = text.slice(0, colonIdx).trim();
                                    const def = text.slice(colonIdx + 1).trim();
                                    if (term.length >= 2 && term.length <= 35 && def.length >= 5) {
                                        pairs.push({ term, def });
                                    }
                                }
                            });
                        });
                        if (pairs.length >= 2) {
                            const terms = pairs.map(p => p.term);
                            initialGameQuestions = pairs.slice(0, 8).map((p, idx) => {
                                const dist = terms.filter(t => t !== p.term).slice(0, 3);
                                const opts = [p.term, ...dist].sort(() => 0.5 - Math.random());
                                return {
                                    id: `q-${idx + 1}`,
                                    question: `"${p.def}" açıklaması hangi kavrama aittir?`,
                                    options: opts,
                                    correctAnswerIndex: opts.indexOf(p.term)
                                };
                            });
                        }
                    }
                }

                newStep = {
                    type: 'miniGame',
                    title: defaultTitle || '🎮 İnteraktif Oyun (Çarkıfelek)',
                    gameTemplate: 'carkifelek',
                    timeLimit: 30,
                    questions: initialGameQuestions.length >= 2 ? initialGameQuestions : [
                        {
                            id: `q-1`,
                            question: 'Bu konuyla ilgili 1. soru metni?',
                            options: ['Doğru Seçenek', 'Çeldirici A', 'Çeldirici B', 'Çeldirici C'],
                            correctAnswerIndex: 0
                        },
                        {
                            id: `q-2`,
                            question: 'Bu konuyla ilgili 2. soru metni?',
                            options: ['Doğru Seçenek', 'Çeldirici A', 'Çeldirici B', 'Çeldirici C'],
                            correctAnswerIndex: 0
                        },
                        {
                            id: `q-3`,
                            question: 'Konuyla ilgili önemli bir tanımda "..." yerine ___ getirilmelidir.',
                            options: ['Doğru Kavram', 'Çeldirici A', 'Çeldirici B', 'Çeldirici C'],
                            correctAnswerIndex: 0
                        }
                    ]
                };
                break;
            }
            default: return;
        }

        const newStepWithId: DraggableLessonStep = { ...newStep, id: `step-${Date.now()}-${Math.random()}` };
        
        applyStepsWithHistory(currentSteps => {
            if (atIndex !== undefined && atIndex >= 0 && atIndex <= currentSteps.length) {
                const updated = [...currentSteps];
                updated.splice(atIndex, 0, newStepWithId);
                return updated;
            }
            return [...currentSteps, newStepWithId];
        });
        if (atIndex !== undefined) {
            setSelectedStepIndex(atIndex);
        } else {
            setSelectedStepIndex(steps.length);
        }
    };

    const handleDuplicateStep = (index: number) => {
        const stepToCopy = steps[index];
        const clonedStep: DraggableLessonStep = {
            ...JSON.parse(JSON.stringify(stepToCopy)),
            id: `step-${Date.now()}-${Math.random()}`,
            title: `${stepToCopy.title} (Kopya)`
        };
        applyStepsWithHistory(currentSteps => {
            const updated = [...currentSteps];
            updated.splice(index + 1, 0, clonedStep);
            return updated;
        });
        setSelectedStepIndex(index + 1);
        toast({ title: "Adım Çoğaltıldı", description: `"${clonedStep.title}" akışa eklendi.` });
    };

    const handleDeleteStep = (stepIndex: number) => {
        applyStepsWithHistory(currentSteps => currentSteps.filter((_, index) => index !== stepIndex));
    };

    const handleTogglePublishStep = (index: number) => {
        const currentStep = steps[index];
        if (!currentStep) return;
        const nextVal = !(currentStep.isPublished ?? true);

        applyStepsWithHistory(currentSteps => {
            const newSteps = [...currentSteps];
            if (!newSteps[index]) return currentSteps;
            newSteps[index] = { ...newSteps[index], isPublished: nextVal };
            return newSteps;
        });

        toast({
            title: nextVal ? "Öğrenciye Açıldı 👥" : "Öğrencide Gizlendi 🔒",
            description: nextVal
                ? `"${currentStep.title || 'Bu adım'}" artık öğrenciler tarafından da görülebilir.`
                : `"${currentStep.title || 'Bu adım'}" öğrencilerden gizlendi. Sadece akıllı tahta sunumunda öğretmene görünecek.`
        });
    };

    const handleOpenEditor = (index: number) => {
        setEditingStep({ step: steps[index], index });
    };

    const handleUpdateStep = (updatedStep: LessonStep) => {
        if (editingStep === null) return;
        applyStepsWithHistory(currentSteps => {
            const newSteps = [...currentSteps];
            newSteps[editingStep.index] = { ...updatedStep, id: newSteps[editingStep.index].id };
            return newSteps;
        });
        setEditingStep(null);
        toast({
            title: "Adım Güncellendi",
            description: typeof onPublish === 'function'
                ? "Değişiklikler taslak olarak otomatik kaydedilir; öğrencilere yansıtmak için 'Yayınla'ya bas."
                : "Değişiklikleri kalıcı yapmak için ana 'Kaydet' butonuna basınız."
        });
    };

    const handleAddSteps = (newSteps: LessonStep[]) => {
        const newStepsWithIds = newSteps.map((step, index) => ({
            ...step,
            id: `step-${Date.now()}-${index}-${Math.random()}`
        }));
        applyStepsWithHistory(currentSteps => [...currentSteps, ...newStepsWithIds]);
    };

    const handleAutoBuild10StepFlow = (autoSteps: LessonStep[]) => {
        const stepsWithIds = autoSteps.map((step, index) => ({
            ...step,
            id: `step-${Date.now()}-${index}-${Math.random()}`
        }));
        applyStepsWithHistory(stepsWithIds);
    };

    const handleGameSelected = (gameStep: ActivityLinkStep) => {
        const stepWithId: DraggableLessonStep = {
            ...gameStep,
            courseId: gameStep.courseId || context.courseId,
            unitId: gameStep.unitId || context.unitId,
            topicId: gameStep.topicId || context.topicId,
            id: `step-${Date.now()}-${Math.random()}`
        };

        applyStepsWithHistory(currentSteps => {
            if (insertAtIndex !== undefined && insertAtIndex >= 0 && insertAtIndex <= currentSteps.length) {
                const updated = [...currentSteps];
                updated.splice(insertAtIndex, 0, stepWithId);
                return updated;
            }
            return [...currentSteps, stepWithId];
        });
        setInsertAtIndex(undefined);
        toast({ title: "Oyun Eklendi", description: `"${gameStep.activityLabel}" oyunu sunum adımı olarak eklendi.` });
    };

    const handleOpenLibrary = (filter: any[], multiSelect: boolean, stepType: any, atIndex?: number) => {
        setLibraryConfig({ filter, multiSelect, stepType, targetIndex: atIndex });
        setTimeout(() => setIsLibraryPanelOpen(true), 60);
    };

    const handleItemsImportedFromLibrary = (items: any[], stepType: any) => {
        if (!items || items.length === 0) return;

        let generatedSteps: LessonStep[] = [];

        if (stepType === 'matching' || stepType === 'conceptMatching') {
            const pairs = items.map(item => {
                const act = item as ActivityItem;
                const concept = act.content?.term || (act as any).term || act.content?.text || (act as any).concept || (act as any).title || '';
                const definition = act.content?.definition || (act as any).definition || '';
                return { concept: String(concept).trim(), definition: String(definition).trim() };
            }).filter(p => p.concept && p.definition);

            if (pairs.length > 0) {
                generatedSteps = [{
                    type: 'matching',
                    title: 'Kavram - Tanım Eşleştirme',
                    pairs
                }];
            }
        } else if (stepType === 'keyConcepts' || stepType === 'conceptExplanation') {
            const concItems = items.map(item => {
                const act = item as ActivityItem;
                const concept = act.content?.term || (act.content as any)?.concept || (act as any).term || act.content?.text || (act as any).concept || (act as any).title || 'Kavram';
                const definition = act.content?.definition || (act as any).definition || '';
                return { concept: String(concept).trim(), definition: String(definition).trim() };
            }).filter(p => p.concept.length > 0);
            if (concItems.length > 0) {
                generatedSteps = [{
                    type: 'conceptExplanation',
                    title: 'Anahtar Kavramlar',
                    items: concItems,
                    isPublished: true
                }];
            }
        } else if (stepType === 'flashcard') {
            const cards = items.map(item => {
                const act = item as ActivityItem;
                const term = act.content?.term || (act as any).term || act.content?.text || (act as any).title || 'Terim';
                const definition = act.content?.definition || (act as any).definition || '';
                return { term: String(term).trim(), definition: String(definition).trim() };
            });
            generatedSteps = [{
                type: 'flashcard',
                title: 'Bilgi Kartları',
                cards
            }];
        } else if (stepType === 'anagramGame' || stepType === 'anagramFlashcard') {
            const cards = items.map(item => {
                const act = item as ActivityItem;
                const term = act.content?.term || act.content?.text || (act as any).text || (act as any).term || (act as any).concept || (act as any).title || '';
                const cleanWord = cleanForAnagram(term);
                const def = act.content?.definition || (act as any).definition;
                return {
                    definition: def ? def : `Bu kavramın harflerini doğru sıralayarak kelimeyi bulun: "${term}"`,
                    correctAnswer: cleanWord,
                    scrambledWord: scrambleAnagramWord(cleanWord)
                };
            }).filter(c => c.correctAnswer && c.correctAnswer.length > 0);
            if (cards.length > 0) {
                generatedSteps = [{
                    type: stepType === 'anagramFlashcard' ? 'anagramFlashcard' : 'anagramGame',
                    title: stepType === 'anagramFlashcard' ? 'Anagram Kartları' : 'Kelime Dehası',
                    cards
                }];
            }
        } else if (stepType === 'sentenceScramble') {
            generatedSteps = items.map(item => {
                const act = item as ActivityItem;
                const sentence = act.content?.text || (act as any).title || '';
                const scrambled = sentence.split(' ').sort(() => Math.random() - 0.5).join(' ');
                return {
                    type: 'sentenceScramble',
                    title: 'Cümle Düzeltme',
                    correctSentence: sentence,
                    scrambledSentence: scrambled
                };
            });
        } else if (stepType === 'questions') {
            generatedSteps = items.map(item => {
                const q = item as Question;
                if (q.type === 'Doğru/Yanlış') {
                    return {
                        type: 'tf',
                        title: 'Doğru / Yanlış',
                        statement: q.text || '',
                        isTrue: q.correctAnswer === 'Doğru'
                    };
                } else if (q.type === 'Boşluk Doldurma') {
                    return {
                        type: 'fitb',
                        title: 'Boşluk Doldurma',
                        sentenceWithBlank: q.text || '',
                        options: q.options || [],
                        correctAnswer: q.correctAnswer || ''
                    };
                } else {
                    return {
                        type: 'mcq',
                        title: 'Kontrol Sorusu',
                        question: q.text || '',
                        options: q.options || ['A', 'B', 'C', 'D'],
                        correctAnswer: q.correctAnswer || (q.options ? q.options[0] : 'A')
                    };
                }
            });
        } else if (stepType === 'visual') {
            generatedSteps = items.map(item => ({
                type: 'visual',
                title: (item as ImageAsset).title || 'Görsel',
                imageUrl: (item as ImageAsset).url
            }));
        }

        const newStepsWithIds = generatedSteps.map((step, index) => ({
            ...step,
            isPublished: step.isPublished ?? true,
            id: `step-${Date.now()}-${index}-${Math.random()}`
        }));

        applyStepsWithHistory(currentSteps => {
            const targetIdx = libraryConfig.targetIndex;
            if (targetIdx !== undefined && targetIdx >= 0 && targetIdx <= currentSteps.length) {
                const updated = [...currentSteps];
                updated.splice(targetIdx, 0, ...newStepsWithIds);
                return updated;
            }
            return [...currentSteps, ...newStepsWithIds];
        });
        setIsLibraryPanelOpen(false);
        toast({ 
            title: "Adım Eklendi", 
            description: `${newStepsWithIds.length} adet adım başarıyla eklendi.` 
        });
    };

    const handleImportSavedTopicNotes = async (atIndex?: number) => {
        let notesList: string[] = [];
        let definitionsList: { concept: string; definition: string; }[] = [];

        if (!topicId) {
            toast({
                title: "Konu ID Bulunamadı",
                description: "Geçerli bir konu seçilmedi.",
                variant: "destructive"
            });
            return;
        }

        // 1. ÖNCELİK: Canlı Firestore + Statik zaman damgalı Kavram & Notlar Stüdyosu verisi
        try {
            const liveStudio = await getLiveTopicYazilacaklarAction({
                courseId: courseId || undefined,
                unitId: unitId || undefined,
                topicId
            });
            if (liveStudio.success && (liveStudio.notes.length > 0 || liveStudio.conceptDefinitions.length > 0)) {
                notesList = liveStudio.notes.filter(Boolean);
                definitionsList = liveStudio.conceptDefinitions
                    .filter((item) => item && item.concept && item.definition)
                    .map((item) => ({
                        concept: item.concept.trim(),
                        definition: item.definition.trim()
                    }));
            }
        } catch (err) {
            console.warn("Canlı Stüdyo verisi okunamadı:", err);
        }

        // 2. ÖNCELİK: Statik /curriculum/yazilacaklar/${topicId}.json (yalnızca canlı/birleşik veri boşsa)
        if (notesList.length === 0 && definitionsList.length === 0) {
            try {
                const res = await fetch(`/curriculum/yazilacaklar/${topicId}.json?v=${Date.now()}`);
                if (res.ok) {
                    const data = await res.json();
                    if (Array.isArray(data?.notes) && data.notes.length > 0) {
                        notesList = data.notes.filter(Boolean);
                    }
                    if (Array.isArray(data?.conceptDefinitions) && data.conceptDefinitions.length > 0) {
                        definitionsList = data.conceptDefinitions
                            .filter((item: any) => item && (item.concept || item.term) && (item.definition || item.meaning))
                            .map((item: any) => ({
                                concept: String(item.concept || item.term).trim(),
                                definition: String(item.definition || item.meaning).trim()
                            }));
                    }
                }
            } catch (err) {
                console.warn("Statik yazilacaklar dosyası okunamadı:", err);
            }
        }

        // 2. ÖNCELİK: Firestore writingContent (courses/.../topics/${topicId})
        if ((notesList.length === 0 || definitionsList.length === 0) && courseId && unitId) {
            try {
                const topicRef = doc(db, 'courses', courseId, 'units', unitId, 'topics', topicId);
                const topicSnap = await getDoc(topicRef);
                if (topicSnap.exists()) {
                    const tData = topicSnap.data() as Topic;
                    if (notesList.length === 0 && tData.writingContent?.notes && tData.writingContent.notes.length > 0) {
                        notesList = tData.writingContent.notes.filter(Boolean);
                    }
                    if (definitionsList.length === 0 && tData.writingContent?.conceptDefinitions && tData.writingContent.conceptDefinitions.length > 0) {
                        definitionsList = tData.writingContent.conceptDefinitions.filter(item => item.concept && item.definition);
                    }
                }
            } catch (e) {
                console.warn("Firestore writingContent çekilirken hata:", e);
            }
        }

        // 3. ÖNCELİK: Statik /curriculum/activities veya activityItems dosyaları
        if (notesList.length === 0 || definitionsList.length === 0) {
            const staticUrls = [
                `/curriculum/activities/${topicId}.json?v=${Date.now()}`,
                `/curriculum/activityItems/${topicId}.json?v=${Date.now()}`,
                `/curriculum/activity-items/${topicId}.json?v=${Date.now()}`
            ];
            for (const url of staticUrls) {
                try {
                    const aRes = await fetch(url);
                    if (aRes.ok) {
                        const aData = await aRes.json();
                        if (Array.isArray(aData)) {
                            const loadedDefs: { concept: string; definition: string; }[] = [];
                            const loadedSentences: string[] = [];
                            aData.forEach((item: any) => {
                                if (item.type === 'definition') {
                                    const concept = item.content?.term || item.concept || item.term || item.title;
                                    const definition = item.content?.definition || item.definition;
                                    if (concept && definition) {
                                        loadedDefs.push({ concept: String(concept).trim(), definition: String(definition).trim() });
                                    }
                                } else if (item.type === 'sentence') {
                                    const s = item.content?.text || item.text;
                                    if (s) loadedSentences.push(String(s).trim());
                                }
                            });
                            if (definitionsList.length === 0 && loadedDefs.length > 0) {
                                definitionsList = loadedDefs;
                            }
                            if (notesList.length === 0 && loadedSentences.length > 0) {
                                notesList = loadedSentences.map((s, idx) => `${idx + 1}. ${s}`);
                            }
                        }
                    }
                } catch (e) {}
                if (notesList.length > 0 && definitionsList.length > 0) break;
            }
        }

        // 4. ÖNCELİK: Firestore activityItems koleksiyonu
        if (definitionsList.length === 0) {
            try {
                const q = query(
                    collection(db, "activityItems"),
                    where("topicId", "==", topicId),
                    where("type", "==", "definition")
                );
                const querySnapshot = await getDocs(q);
                definitionsList = querySnapshot.docs.map(doc => {
                    const item = doc.data() as ActivityItem;
                    return {
                        concept: item.content?.term || (item as any)?.title || '',
                        definition: item.content?.definition || ''
                    };
                }).filter(item => item.concept && item.definition);
            } catch (e) {
                console.warn("Firestore activityItems çekilirken hata:", e);
            }
        }

        // 5. Destek: Eğer kavramlar var ama madde listesi boşsa, kavramları defter maddelerine dönüştür
        if (notesList.length === 0 && definitionsList.length > 0) {
            notesList = definitionsList.slice(0, 8).map((d, i) => `${i + 1}. ${d.concept}: ${d.definition}`);
        }

        if (notesList.length === 0 && definitionsList.length === 0) {
            toast({
                title: "Kayıtlı Veri Bulunamadı",
                description: "Bu konu için henüz 'Yazılacaklar' (Kavram veya Defter Notu) kaydedilmemiş. Kavram & Notlar Stüdyosu'ndan ekleyebilir veya Yapay Zekâ ile üretebilirsiniz.",
                variant: "destructive"
            });
            return;
        }

        const newStep: NotebookNoteStep = {
            type: 'notebookNote',
            title: '✏️ Defterimize Yazalım (Kavramlar & Notlar)',
            noteTitle: `${title ? title + ' - ' : ''}Önemli Ders Notları & Anahtar Kavramlar`,
            notes: notesList,
            conceptDefinitions: definitionsList.length > 0 ? definitionsList : undefined,
            suggestedMinutes: Math.min(10, Math.max(3, Math.ceil(notesList.length * 0.8))),
            isPublished: true
        };

        const stepWithId: DraggableLessonStep = {
            ...newStep,
            id: `step-${Date.now()}-${Math.random()}`
        };

        applyStepsWithHistory(prev => {
            if (atIndex !== undefined && atIndex >= 0 && atIndex <= prev.length) {
                const next = [...prev];
                next.splice(atIndex, 0, stepWithId);
                return next;
            }
            return [...prev, stepWithId];
        });

        toast({
            title: "Defter Notu Eklendi",
            description: `Konunun ${definitionsList.length} kavramı ve ${notesList.length} defter notu başarıyla eklendi.`
        });
    };

    const anlatimStepOptions: { label: string, type?: LessonStep['type'], defaultTitle?: string, action?: () => void }[] = [
        { label: '📑 Konu Başlıkları Kartları', type: 'topicOutline', defaultTitle: '📑 Konu Başlıkları' },
        { label: '🤔 Merak & Giriş Sorusu (Dikkat Çekme)', type: 'hookQuestion', defaultTitle: 'Derse Başlarken: Bir Düşünelim!' },
        { label: '💭 Açık Uçlu Düşün & Tartış (3 Soru)', type: 'openEndedQuestions', defaultTitle: '💭 Düşün, Tartış, Keşfet!' },
        { label: '🧩 Paragraf Boşluk Doldurma (Cloze)', type: 'clozeParagraph', defaultTitle: '🧩 Paragraf Boşluk Doldurma' },
        { label: '📁 Kategorilere Yerleştirme (Oyun)', type: 'categorySort', defaultTitle: '📁 Kategorilere Yerleştirme Oyunu' },
        { label: '📋 Veri Bankası: Kayıtlı Defter Notları & Kavramlar (Yazılacaklar)', action: handleImportSavedTopicNotes },
        { label: '✏️ Defterimize Yazalım (Manuel Not Ekle)', type: 'notebookNote', defaultTitle: 'Defterimize Yazalım' },
        { label: '🪜 Adım Adım Yol Haritası & Süreç', type: 'processFlow', defaultTitle: 'Adım Adım Yol Haritası & Süreç' },
        { label: '🔲 4 Boyutta Konu Matrisi', type: 'conceptMatrix', defaultTitle: '4 Boyutta Konu Analizi' },
        { label: '📊 Kategori & Sınıflandırma Tablosu (Farz/Vacip/Sünnet vb.)', type: 'categoryTable', defaultTitle: '📊 Konu Sınıflandırma Tablosu' },
        { label: 'Metin İçeriği', type: 'content', defaultTitle: 'Metin İçeriği' },
        { label: 'Öğrenme Hedefleri', type: 'objectiveList', defaultTitle: 'Öğrenme Hedefleri' },
        { label: 'Kavram Açıklamaları', type: 'conceptExplanation', defaultTitle: 'Kavram Açıklamaları' },
        { label: 'Bilgi Kartları', type: 'flashcard', defaultTitle: 'Bilgi Kartları' },
        { label: 'Görsel / Şema', type: 'visual', defaultTitle: 'Görsel' },
        { label: 'Video', type: 'video', defaultTitle: 'Video' },
        { label: 'İnteraktif HTML Slayt', type: 'htmlSlide', defaultTitle: 'İnteraktif Sunum' },
        { label: 'PDF / Sunu Slaytı', type: 'pdfSlide', defaultTitle: 'PDF / Sunu Slaytı' },
        { label: 'Akordiyon Özet', type: 'accordion', defaultTitle: 'Konu Özeti' },
        { label: 'Veri Bankası: Tanım Kartları', action: () => handleOpenLibrary(['definition'], true, 'keyConcepts') },
        { label: 'Veri Bankası: Bilgi Kartları', action: () => handleOpenLibrary(['definition'], true, 'flashcard') },
        { label: 'Arşivden Görsel Ekle', action: () => handleOpenLibrary(['images'], true, 'visual') },
    ];

    const degerlendirmeStepOptions: { label: string, type?: LessonStep['type'], defaultTitle?: string, action?: () => void }[] = [
        { label: '🎮 Toplu Test Arenası (Yarışma & Test Oyunu)', type: 'miniGame', defaultTitle: '🎮 Değerlendirme & Test Oyunu' },
        { label: '🧩 Paragraf Boşluk Doldurma (Cloze Oyunu)', type: 'clozeParagraph', defaultTitle: '🧩 Paragraf Boşluk Doldurma' },
        { label: '📁 Kategorilere Yerleştirme (3D Sandık Oyunu)', type: 'categorySort', defaultTitle: '📁 Kategorilere Yerleştirme Oyunu' },
        { label: '💭 Açık Uçlu Düşün & Tartış (Spiralli Defter)', type: 'openEndedQuestions', defaultTitle: '💭 Düşün, Tartış, Keşfet!' },
        { label: '✅/❌ Doğru / Yanlış Listesi (Toplu Ekran)', type: 'trueFalseList', defaultTitle: 'Doğru/Yanlış Alıştırması' },
        { label: '🔘 Tekli Çoktan Seçmeli Soru (Adım)', type: 'mcq', defaultTitle: 'Kontrol Sorusu' },
        { label: '✏️ Tekli Boşluk Doldurma (Adım)', type: 'fitb', defaultTitle: 'Boşluk Doldurma' },
        { label: '❓ Tekli Doğru / Yanlış (Adım)', type: 'tf', defaultTitle: 'Doğru/Yanlış' },
        { label: 'Veri Bankasından Eşleştirme Ekle', action: () => handleOpenLibrary(['definition'], true, 'matching') },
    ];

    const livePresentationHref = useMemo(() => {
        if (!courseId || !unitId) return null;
        const params = new URLSearchParams({ courseId, unitId });
        if (topicId && !isUnitFlow) {
            params.set('topicId', topicId);
        }
        return `/teacher/presentation?${params.toString()}`;
    }, [courseId, unitId, topicId, isUnitFlow]);

    const sourceWordCount = useMemo(
        () => (sourceText ? sourceText.trim().split(/\s+/).filter(Boolean).length : 0),
        [sourceText]
    );

    const healthReport = useMemo(() => validateLessonSteps(steps), [steps]);

    const supportsPublish = typeof onPublish === 'function';
    const publishErrors = useMemo(() => healthReport.issues.filter(issue => issue.severity === 'error'), [healthReport]);
    const publishWarnings = useMemo(() => healthReport.issues.filter(issue => issue.severity === 'warning'), [healthReport]);

    const formatDraftTime = (iso?: string | null): string => {
        if (!iso) return '';
        const date = new Date(iso);
        if (Number.isNaN(date.getTime())) return '';
        try {
            return date.toLocaleString('tr-TR', { day: '2-digit', month: 'short', hour: '2-digit', minute: '2-digit' });
        } catch {
            return date.toISOString();
        }
    };

    const jumpToStepIndex = (index: number) => {
        setSelectedStepIndex(index);
        if (steps[index]) handleOpenEditor(index);
    };

    // Dış bağlantılardan (içerik sağlığı raporu vb.) ?step=N ile gelindiğinde
    // ilgili adımı seçip düzenleyiciyi açar.
    const requestedStepParam = Number.parseInt(searchParams.get('step') || '', 10);
    const initialStepAppliedRef = useRef(false);
    useEffect(() => {
        if (initialStepAppliedRef.current) return;
        if (!Number.isFinite(requestedStepParam) || requestedStepParam < 0) return;
        if (steps.length === 0) return;
        initialStepAppliedRef.current = true;
        jumpToStepIndex(Math.min(requestedStepParam, steps.length - 1));
        // eslint-disable-next-line react-hooks/exhaustive-deps
    }, [requestedStepParam, steps.length]);

    return (
        <div className="min-h-screen bg-gradient-to-b from-[#eff6ff] via-[#f7faff] to-[#eef2ff] text-slate-900 pb-16">
            <div className="w-full px-3 sm:px-4 lg:px-6 pt-3 space-y-4">
                
                {/* ══ STÜDYO ÜST ARAÇ ÇUBUĞU ══ */}
                <div className="flex flex-col xl:flex-row justify-between items-start xl:items-center gap-3 bg-white/95 backdrop-blur-xl border-2 border-slate-200 p-3.5 sm:p-4 rounded-3xl shadow-sm sticky top-3 z-40">
                    <div className="flex items-center gap-3 w-full xl:w-auto min-w-0">
                        <button
                            type="button"
                            onClick={() => {
                                if (hasUnsavedChanges) {
                                    setIsLeaveDialogOpen(true);
                                } else {
                                    router.push('/teacher/content-creation');
                                }
                            }}
                            className="h-10 w-10 bg-slate-50 border-2 border-slate-200 text-slate-600 hover:text-slate-900 hover:bg-slate-100 rounded-2xl shrink-0 cursor-pointer inline-flex items-center justify-center transition-all active:scale-95 focus-visible:outline-none focus-visible:ring-4 focus-visible:ring-amber-400"
                            title="İçerik Yönetimine Dön"
                            aria-label="İçerik Yönetimine Dön"
                        >
                            <ArrowLeft className="h-5 w-5" />
                        </button>
                        <div className="flex-1 min-w-0">
                            <div className="flex items-center gap-2 flex-wrap">
                                <span className="text-[10px] font-black uppercase text-indigo-600 tracking-wider">
                                    {isUnitFlow ? 'Ünite Akışı Stüdyosu' : 'Sunum & Ders Stüdyosu'}
                                </span>
                                <Badge variant="outline" className="text-[10px] bg-indigo-50 border-indigo-200 text-indigo-700 font-bold">
                                    {steps.length} Slayt
                                </Badge>
                                {steps.length > 0 && (
                                    <button
                                        type="button"
                                        onClick={() => setIsPlanOpen(true)}
                                        title="Ders Planı & Zaman Çizelgesi'ni aç"
                                        className="hidden sm:inline-flex items-center gap-1 rounded-md border border-amber-200 bg-amber-50 px-2 py-0.5 text-[10px] font-bold text-amber-800 transition-colors hover:bg-amber-100 cursor-pointer"
                                    >
                                        <Clock className="h-3 w-3 text-amber-600" />
                                        ~{formatLessonMinutes(healthReport.estimatedMinutes)}
                                    </button>
                                )}
                                {hasUnsavedChanges ? (
                                    <Badge variant="outline" className="text-[10px] bg-amber-50 border-amber-300 text-amber-800 font-bold gap-1">
                                        <AlertCircle className="w-3 h-3 text-amber-600" />
                                        Kaydedilmedi
                                    </Badge>
                                ) : (
                                    <Badge variant="outline" className="text-[10px] bg-emerald-50 border-emerald-200 text-emerald-700 font-bold gap-1 hidden sm:inline-flex">
                                        <CheckCircle2 className="w-3 h-3 text-emerald-600" />
                                        Güncel
                                    </Badge>
                                )}
                            </div>
                            {(courseName || unitName) && (
                                <div
                                    className="mb-0.5 flex items-center gap-1 truncate text-[10px] font-bold text-slate-500"
                                    title={[courseName, unitName].filter(Boolean).join(' / ')}
                                >
                                    <GraduationCap className="h-3 w-3 shrink-0 text-indigo-500" />
                                    {courseName && (
                                        <span className="max-w-[160px] truncate sm:max-w-[240px]">{courseName}</span>
                                    )}
                                    {courseName && unitName && (
                                        <span className="shrink-0 text-slate-300">/</span>
                                    )}
                                    {unitName && (
                                        <span className="max-w-[160px] truncate sm:max-w-[240px]">{unitName}</span>
                                    )}
                                </div>
                            )}
                            <Input
                                value={title}
                                onChange={(e) => setTitle(e.target.value)}
                                placeholder={isUnitFlow ? 'Ünite Adı...' : 'Ders Başlığı...'}
                                className="text-base sm:text-xl font-black bg-transparent border-0 p-0 h-auto text-slate-900 focus-visible:ring-0 focus-visible:ring-offset-0 placeholder:text-slate-400"
                            />
                        </div>
                    </div>

                    <div className="flex gap-2 flex-wrap items-center w-full xl:w-auto justify-end">
                        {/* Geri Al / İleri Al */}
                        <div className="flex items-center bg-slate-100 p-0.5 rounded-xl border border-slate-200">
                            <button
                                type="button"
                                onClick={handleUndo}
                                disabled={historyPast.length === 0}
                                title="Geri Al (Ctrl+Z)"
                                className="p-1.5 rounded-lg text-slate-600 hover:text-slate-900 hover:bg-white disabled:opacity-30 cursor-pointer transition-colors"
                            >
                                <Undo2 className="w-4 h-4" />
                            </button>
                            <button
                                type="button"
                                onClick={handleRedo}
                                disabled={historyFuture.length === 0}
                                title="İleri Al (Ctrl+Y)"
                                className="p-1.5 rounded-lg text-slate-600 hover:text-slate-900 hover:bg-white disabled:opacity-30 cursor-pointer transition-colors"
                            >
                                <Redo2 className="w-4 h-4" />
                            </button>
                        </div>

                        {/* Görünüm Modu Switcher: Stüdyo vs Liste */}
                        <div className="flex items-center bg-slate-100 p-1 rounded-2xl border border-slate-200">
                            <button
                                type="button"
                                onClick={() => setViewMode('studio')}
                                className={cn(
                                    "flex items-center gap-1.5 px-2.5 py-1 rounded-xl text-xs font-bold transition-all cursor-pointer",
                                    viewMode === 'studio'
                                        ? "bg-indigo-600 text-white shadow-xs"
                                        : "text-slate-600 hover:text-slate-900"
                                )}
                            >
                                <Monitor className="w-3.5 h-3.5" /> Stüdyo
                            </button>
                            <button
                                type="button"
                                onClick={() => setViewMode('list')}
                                className={cn(
                                    "flex items-center gap-1.5 px-2.5 py-1 rounded-xl text-xs font-bold transition-all cursor-pointer",
                                    viewMode === 'list'
                                        ? "bg-indigo-600 text-white shadow-xs"
                                        : "text-slate-600 hover:text-slate-900"
                                )}
                            >
                                <ListFilter className="w-3.5 h-3.5" /> Liste
                            </button>
                        </div>

                        {/* Kaynak Metin Hızlı Modalı */}
                        <Button
                            type="button"
                            variant="outline"
                            size="sm"
                            onClick={() => setIsSourceDialogOpen(true)}
                            className="border-slate-200 bg-white text-slate-700 hover:text-slate-900 hover:bg-slate-50 rounded-xl font-bold text-xs h-9 cursor-pointer"
                            title="Ders kaynak metnini hızlıca görüntüle veya yapıştır"
                        >
                            <FileText className="w-3.5 h-3.5 mr-1.5 text-indigo-600" />
                            <span className="hidden sm:inline">Kaynak</span>
                            {sourceWordCount > 0 && (
                                <span className="ml-1.5 px-1.5 py-0.5 rounded-md bg-indigo-50 text-indigo-700 text-[10px] font-black">
                                    {sourceWordCount}
                                </span>
                            )}
                        </Button>

                        {/* Diğer Araçlar */}
                        <DropdownMenu>
                            <DropdownMenuTrigger asChild>
                                <Button variant="outline" size="sm" className="border-slate-200 bg-white text-slate-700 hover:text-slate-900 hover:bg-slate-50 rounded-xl font-bold text-xs h-9 cursor-pointer">
                                    ⋯ Araçlar
                                </Button>
                            </DropdownMenuTrigger>
                            <DropdownMenuContent className="bg-white border-2 border-slate-200 text-slate-900 w-60 rounded-2xl shadow-xl p-2 z-50">
                                <DropdownMenuLabel className="text-[10px] font-black uppercase text-slate-500 tracking-wider px-2 pb-1">Ders Kurulum Araçları</DropdownMenuLabel>
                                <DropdownMenuItem
                                    onClick={() => setIsRegisteredAssetsOpen(true)}
                                    className="text-xs font-bold text-amber-700 focus:bg-amber-50 focus:text-amber-900 rounded-xl cursor-pointer px-2.5 py-2"
                                >
                                    <Wand2 className="w-4 h-4 mr-2 text-amber-600" /> 10 Adımlık Dersi Otomatik Kur
                                </DropdownMenuItem>
                                <DropdownMenuItem
                                    onClick={() => setIsRegisteredAssetsOpen(true)}
                                    className="text-xs font-semibold text-slate-700 focus:bg-indigo-50 focus:text-indigo-900 rounded-xl cursor-pointer px-2.5 py-2"
                                >
                                    <BookOpen className="w-4 h-4 mr-2 text-indigo-600" /> Konu Varlıkları Çekmecesi
                                </DropdownMenuItem>
                                <DropdownMenuSeparator className="bg-slate-100 my-1" />
                                <DropdownMenuItem
                                    onClick={() => { setInsertAtIndex(undefined); setIsGameSelectorOpen(true); }}
                                    className="text-xs font-semibold text-slate-700 focus:bg-orange-50 focus:text-orange-900 rounded-xl cursor-pointer px-2.5 py-2"
                                >
                                    <Gamepad2 className="w-4 h-4 mr-2 text-orange-600" /> Oyun / Etkinlik Ekle
                                </DropdownMenuItem>
                                <DropdownMenuSeparator className="bg-slate-100 my-1" />
                                <DropdownMenuItem
                                    onClick={() => setIsBulkImportOpen(true)}
                                    className="text-xs font-semibold text-slate-700 focus:bg-slate-100 focus:text-slate-900 rounded-xl cursor-pointer px-2.5 py-2"
                                >
                                    <Upload className="w-4 h-4 mr-2 text-slate-500" /> Toplu İçe Aktarma
                                </DropdownMenuItem>
                            </DropdownMenuContent>
                        </DropdownMenu>

                        {livePresentationHref && (
                            <Button
                                variant="outline"
                                size="sm"
                                asChild
                                className="border-teal-200 bg-teal-50/80 text-teal-800 hover:bg-teal-100 hover:text-teal-900 rounded-xl text-xs font-bold h-9 cursor-pointer"
                                title="Akıllı Tahta Sunumunu Yeni Sekmede Aç"
                            >
                                <Link href={livePresentationHref} target="_blank">
                                    <ExternalLink className="mr-1.5 h-3.5 w-3.5 text-teal-600" />
                                    <span className="hidden md:inline">Canlı Sunum</span>
                                    <span className="md:hidden">Sunum</span>
                                </Link>
                            </Button>
                        )}

                        <Button
                            type="button"
                            variant="outline"
                            size="sm"
                            onClick={() => setIsPlanOpen(true)}
                            className="rounded-xl border-indigo-200 bg-indigo-50/70 text-xs font-bold text-indigo-800 hover:border-indigo-300 hover:bg-indigo-100 hover:text-indigo-900 cursor-pointer h-9"
                            title="Ders Planı & Zaman Çizelgesi — Adım süreleri, öğretmen notları, yazdırma/PDF"
                        >
                            <ClipboardList className="h-3.5 w-3.5 text-indigo-600" />
                            <span className="hidden md:inline ml-1.5">Ders Planı</span>
                        </Button>

                        <Button
                            variant="outline"
                            size="sm"
                            onClick={() => setIsHealthOpen(true)}
                            className={cn(
                                "rounded-xl text-xs font-bold h-9 cursor-pointer bg-white border-slate-200 hover:bg-slate-50",
                                healthReport.errorCount > 0
                                    ? "text-rose-700 border-rose-200 hover:border-rose-300"
                                    : healthReport.warningCount > 0
                                        ? "text-amber-700 border-amber-200 hover:border-amber-300"
                                        : "text-emerald-700 border-emerald-200 hover:border-emerald-300"
                            )}
                            title="İçerik Sağlığı Raporu — eksik/hatalı adımları listele"
                        >
                            <ContentHealthBadge report={healthReport} />
                            <span className="hidden sm:inline ml-1.5">İçerik Sağlığı</span>
                        </Button>

                        <Button 
                            variant="outline" 
                            onClick={() => setIsPreviewOpen(true)} 
                            className="bg-white text-slate-700 hover:bg-slate-50 hover:text-slate-900 border-slate-200 shadow-xs rounded-xl text-xs font-bold h-9 cursor-pointer"
                        >
                            <Eye className="mr-1.5 h-3.5 w-3.5 text-sky-600" /> Önizle
                        </Button>

                        <Button 
                            onClick={() => {
                                if (onOpenAi) onOpenAi();
                                else if (onOpenAIGeneration) onOpenAIGeneration();
                            }}
                            className="bg-gradient-to-r from-purple-600 to-indigo-600 hover:from-purple-500 hover:to-indigo-500 text-white border-0 shadow-sm rounded-xl text-xs font-black cursor-pointer h-9"
                        >
                            <Sparkles className="mr-1.5 h-3.5 w-3.5 text-yellow-200" /> AI Stüdyosu
                        </Button>

                        {supportsPublish && (
                            <span
                                className="hidden lg:inline-flex items-center gap-1.5 text-[11px] font-bold text-slate-500 px-1"
                                title="Değişiklikler otomatik olarak taslak kaydedilir; öğrencilere yansıması için Yayınla'ya bas."
                            >
                                {isSaving ? (
                                    <>
                                        <Loader2 className="h-3.5 w-3.5 animate-spin text-indigo-500" />
                                        Taslak kaydediliyor...
                                    </>
                                ) : hasUnsavedChanges ? (
                                    <>
                                        <CloudUpload className="h-3.5 w-3.5 text-amber-500" />
                                        Taslak bekliyor
                                    </>
                                ) : draftStatus?.savedAt ? (
                                    <>
                                        <CheckCircle2 className="h-3.5 w-3.5 text-emerald-500" />
                                        Taslak: {formatDraftTime(draftStatus.savedAt)}
                                    </>
                                ) : null}
                            </span>
                        )}

                        {supportsPublish && courseId && unitId && topicId && (
                            <Button
                                type="button"
                                variant="outline"
                                size="sm"
                                onClick={() => setIsHistoryOpen(true)}
                                title="Yayınlanan sürüm geçmişi"
                                className="border-slate-200 bg-white text-slate-700 hover:text-slate-900 hover:bg-slate-50 rounded-xl text-xs font-bold h-9 cursor-pointer"
                            >
                                <History className="h-3.5 w-3.5 text-indigo-600 sm:mr-1.5" />
                                <span className="hidden sm:inline">Geçmiş</span>
                            </Button>
                        )}

                        {supportsPublish ? (
                            <>
                                <Button
                                    type="button"
                                    variant="outline"
                                    onClick={onSave}
                                    disabled={isSaving}
                                    title="Taslak olarak kaydet (Ctrl+S)"
                                    className={cn(
                                        "font-black rounded-xl shadow-xs cursor-pointer disabled:opacity-40 text-xs px-3.5 h-9 transition-all border-2",
                                        hasUnsavedChanges
                                            ? "bg-amber-50 border-amber-300 text-amber-900 hover:bg-amber-100"
                                            : "bg-white border-slate-200 text-slate-700 hover:bg-slate-50"
                                    )}
                                >
                                    {isSaving ? <Loader2 className="mr-1.5 h-3.5 w-3.5 animate-spin" /> : <Save className="mr-1.5 h-3.5 w-3.5 text-indigo-600" />}
                                    Taslak Kaydet
                                </Button>

                                <Button
                                    type="button"
                                    onClick={() => setIsPublishDialogOpen(true)}
                                    disabled={isPublishing || isSaving || !hasUnpublishedChanges}
                                    title={hasUnpublishedChanges ? "İçeriği öğrenci ve tahta sunumuna yayınla" : "Yayınlanacak değişiklik yok"}
                                    className={cn(
                                        "font-black rounded-xl shadow-sm cursor-pointer disabled:cursor-default text-xs px-4 h-9 transition-all border-0",
                                        hasUnpublishedChanges
                                            ? "bg-gradient-to-r from-emerald-600 via-teal-600 to-cyan-600 hover:from-emerald-500 hover:via-teal-500 hover:to-cyan-500 text-white ring-2 ring-emerald-500/30"
                                            : "bg-emerald-50 text-emerald-700 border border-emerald-200 disabled:opacity-100"
                                    )}
                                >
                                    {isPublishing ? (
                                        <Loader2 className="mr-1.5 h-3.5 w-3.5 animate-spin" />
                                    ) : hasUnpublishedChanges ? (
                                        <Send className="mr-1.5 h-3.5 w-3.5" />
                                    ) : (
                                        <CheckCircle2 className="mr-1.5 h-3.5 w-3.5" />
                                    )}
                                    {hasUnpublishedChanges ? 'Yayınla' : 'Yayında'}
                                </Button>
                            </>
                        ) : (
                            <Button 
                                onClick={onSave} 
                                disabled={isSaving}
                                title="Değişiklikleri Kaydet (Ctrl+S)"
                                className={cn(
                                    "text-white font-black rounded-xl shadow-sm cursor-pointer disabled:opacity-40 text-xs px-4 h-9 transition-all",
                                    hasUnsavedChanges
                                        ? "bg-gradient-to-r from-emerald-600 to-green-600 hover:from-emerald-500 hover:to-green-500 ring-2 ring-emerald-500/30"
                                        : "bg-emerald-600 hover:bg-emerald-500"
                                )}
                            >
                                {isSaving ? <Loader2 className="mr-1.5 h-3.5 w-3.5 animate-spin" /> : <Save className="mr-1.5 h-3.5 w-3.5" />}
                                Kaydet
                            </Button>
                        )}
                    </div>
                </div>

                {/* Yayınlanmamış taslak / geri yüklenen taslak bilgi şeridi */}
                {supportsPublish && (hasUnpublishedChanges || draftStatus?.restoredFrom) && (
                    <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-3 rounded-2xl border-2 border-amber-200 bg-amber-50/80 px-4 py-3 shadow-xs">
                        <div className="flex items-start gap-2.5 min-w-0">
                            <div className="mt-0.5 flex h-8 w-8 shrink-0 items-center justify-center rounded-xl border border-amber-200 bg-amber-100 text-amber-700">
                                <AlertTriangle className="h-4 w-4" />
                            </div>
                            <div className="min-w-0">
                                <p className="text-xs sm:text-sm font-black text-amber-900">
                                    {draftStatus?.restoredFrom ? 'Yayınlanmamış taslak geri yüklendi' : 'Yayınlanmamış değişiklikler var'}
                                </p>
                                <p className="text-[11px] sm:text-xs font-medium text-amber-800/80 leading-snug">
                                    {draftStatus?.restoredFrom === 'local'
                                        ? 'Bu içerik cihazdaki yerel yedekten kurtarıldı. '
                                        : draftStatus?.restoredFrom === 'server'
                                            ? `Sunucudaki taslak ${formatDraftTime(draftStatus.savedAt)} tarihinde kaydedilmişti. `
                                            : draftStatus?.savedAt
                                                ? `Taslak ${formatDraftTime(draftStatus.savedAt)} tarihinde kaydedildi. `
                                                : ''}
                                    Öğrenci ekranı ve akıllı tahta sunumunda hâlâ son yayınlanan içerik görünüyor.
                                </p>
                            </div>
                        </div>
                        <div className="flex items-center gap-2 shrink-0">
                            <Button
                                type="button"
                                size="sm"
                                onClick={() => setIsPublishDialogOpen(true)}
                                disabled={isPublishing || isSaving || !hasUnpublishedChanges}
                                className="h-9 rounded-xl bg-gradient-to-r from-emerald-600 to-teal-600 text-white text-xs font-black hover:from-emerald-500 hover:to-teal-500 disabled:opacity-40"
                            >
                                {isPublishing ? <Loader2 className="mr-1.5 h-3.5 w-3.5 animate-spin" /> : <Send className="mr-1.5 h-3.5 w-3.5" />}
                                Yayınla
                            </Button>
                            {onDiscardDraft && (
                                <Button
                                    type="button"
                                    size="sm"
                                    variant="outline"
                                    onClick={() => setIsDiscardDialogOpen(true)}
                                    disabled={isDiscardingDraft || isSaving}
                                    className="h-9 rounded-xl border-amber-300 bg-white text-amber-800 text-xs font-black hover:bg-amber-50"
                                >
                                    {isDiscardingDraft ? <Loader2 className="mr-1.5 h-3.5 w-3.5 animate-spin" /> : <Trash2 className="mr-1.5 h-3.5 w-3.5" />}
                                    Taslağı At
                                </Button>
                            )}
                        </div>
                    </div>
                )}

                {children}

                {/* ══ 1. STÜDYO MODU ══ */}
                {viewMode === 'studio' ? (
                    <ResizableStudioLayout
                        defaultLeftWidth={280}
                        defaultRightWidth={380}
                        leftTitle="Slaytlar"
                        rightTitle="Düzenleyici"
                        slideCount={steps.length}
                        leftPanel={
                            <SlideFilmstrip
                                steps={steps}
                                selectedIndex={selectedStepIndex}
                                onSelectIndex={setSelectedStepIndex}
                                onReorderSteps={(oldIdx, newIdx) => {
                                    applyStepsWithHistory(items => arrayMove(items, oldIdx, newIdx));
                                    setSelectedStepIndex(newIdx);
                                }}
                                onMoveStep={handleMoveStep}
                                onAddStep={handleAddStep}
                                onDuplicateStep={handleDuplicateStep}
                                onDeleteStep={handleDeleteStep}
                                onTogglePublishStep={handleTogglePublishStep}
                                onOpenAi={onOpenAi}
                                onOpenGameSelector={(idx) => {
                                    setInsertAtIndex(idx);
                                    setTimeout(() => setIsGameSelectorOpen(true), 10);
                                }}
                                onOpenRegisteredAssets={() => setTimeout(() => setIsRegisteredAssetsOpen(true), 10)}
                                onOpenLibrary={handleOpenLibrary}
                            />
                        }
                        centerPanel={
                            <SlideCanvas
                                steps={steps}
                                selectedIndex={selectedStepIndex}
                                onSelectIndex={setSelectedStepIndex}
                                topicTitle={title}
                                courseTitle={context?.topicTitle || 'Ders'}
                                unitTitle=""
                                courseId={courseId}
                                unitId={unitId}
                                topicId={topicId}
                                onOpenFullscreenPreview={() => setIsPreviewOpen(true)}
                                onOpenAi={() => onOpenAi?.(selectedStepIndex)}
                            />
                        }
                        rightPanel={
                            <SlideInspector
                                step={steps[selectedStepIndex] || null}
                                onUpdateStep={(updatedStep) => {
                                    applyStepsWithHistory(currentSteps => {
                                        const newSteps = [...currentSteps];
                                        newSteps[selectedStepIndex] = updatedStep;
                                        return newSteps;
                                    }, { groupInspector: true });
                                }}
                                sourceText={sourceText}
                                setSourceText={setSourceText}
                                htmlContent={htmlContent}
                                setHtmlContent={setHtmlContent}
                                topicTitle={title}
                                previousStepText={selectedStepIndex > 0 ? extractTextFromStep(steps[selectedStepIndex - 1]) : undefined}
                                courseId={context?.courseId}
                                unitId={context?.unitId}
                                topicId={context?.topicId}
                            />
                        }
                    />
                ) : (
                    /* ══ 2. LİSTE MODU (Klasik Kart Görünümü) ══ */
                    <div className="flex flex-col lg:flex-row gap-5 items-start">
                        {/* SOL: ADIM LİSTESİ */}
                        <div className="flex-1 w-full min-w-0 space-y-4">
                            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 p-3.5 rounded-2xl bg-white border-2 border-slate-200 shadow-sm">
                                <div className="flex items-center gap-3">
                                    <div className="p-2 bg-purple-50 rounded-xl border border-purple-200 text-purple-600">
                                        <Layers className="h-4 w-4" />
                                    </div>
                                    <div>
                                        <h2 className="text-base font-black text-slate-900">Ders Akışı Adımları</h2>
                                        <p className="text-[11px] text-slate-500">Sürükle-bırak ile sırala • Aralarına tıklayarak yeni adım ekle</p>
                                    </div>
                                    <Badge variant="outline" className="text-[10px] bg-purple-50 border-purple-200 text-purple-700 font-bold">
                                        {steps.length} adım
                                    </Badge>
                                </div>

                                {/* HIZLI ADIM EKLEME BUTONLARI */}
                                <div className="flex items-center gap-2 flex-wrap">
                                    {/* Anlatım Ekle Dropdown */}
                                    <DropdownMenu>
                                        <DropdownMenuTrigger asChild>
                                            <Button size="sm" className="bg-indigo-600 hover:bg-indigo-500 text-white font-bold text-xs rounded-xl h-8 px-3 shadow-xs cursor-pointer">
                                                <Plus className="h-3.5 w-3.5 mr-1" /> Anlatım Ekle
                                                <ChevronDown className="h-3 w-3 ml-1 opacity-80" />
                                            </Button>
                                        </DropdownMenuTrigger>
                                        <DropdownMenuContent className="bg-white border-2 border-slate-200 text-slate-900 w-64 max-h-[80vh] overflow-y-auto rounded-2xl shadow-xl p-2 z-50">
                                            <DropdownMenuLabel className="text-[10px] font-black uppercase text-indigo-600 tracking-wider px-2 py-1">Anlatım Slaytı Türleri</DropdownMenuLabel>
                                            {[
                                                { label: '📑 Konu Başlıkları Kartları', type: 'topicOutline' as LessonStep['type'], title: '📑 Konu Başlıkları' },
                                                { label: '🤔 Giriş Sorusu (Dikkat Çekme)', type: 'hookQuestion' as LessonStep['type'], title: 'Derse Başlarken: Bir Düşünelim!' },
                                                { label: '💭 Açık Uçlu Düşün & Tartış (3 Soru)', type: 'openEndedQuestions' as LessonStep['type'], title: '💭 Düşün, Tartış, Keşfet!' },
                                                { label: '🧩 Paragraf Boşluk Doldurma (Cloze)', type: 'clozeParagraph' as LessonStep['type'], title: '🧩 Paragraf Boşluk Doldurma' },
                                                { label: '📁 Kategorilere Yerleştirme (Oyun)', type: 'categorySort' as LessonStep['type'], title: '📁 Kategorilere Yerleştirme Oyunu' },
                                                { label: '📊 Kategori & Tablo', type: 'categoryTable' as LessonStep['type'], title: 'Konu Sınıflandırma Tablosu' },
                                                { label: '🪜 Adım Adım Süreç & Yol', type: 'processFlow' as LessonStep['type'], title: 'Adım Adım Yol Haritası' },
                                                { label: '✏️ Defterimize Yazalım', type: 'notebookNote' as LessonStep['type'], title: 'Defterimize Yazalım' },
                                                { label: '💡 Kavram Açıklamaları', type: 'conceptExplanation' as LessonStep['type'], title: 'Kavram Açıklamaları' },
                                                { label: '🔲 4 Boyut Konu Matrisi', type: 'conceptMatrix' as LessonStep['type'], title: '4 Boyutta Konu Analizi' },
                                                { label: '🎯 Öğrenme Hedefleri', type: 'objectiveList' as LessonStep['type'], title: 'Öğrenme Hedefleri' },
                                                { label: '📑 Akordiyon Özet', type: 'accordion' as LessonStep['type'], title: 'Akordiyon Özet' },
                                                { label: '📄 Metin & Cümleler', type: 'content' as LessonStep['type'], title: 'Metin İçeriği' },
                                                { label: '🎬 Video Slaytı (YouTube)', type: 'video' as LessonStep['type'], title: 'Video Anlatım' },
                                                { label: '🖼️ Görsel / Resim (Drive Linki, URL)', type: 'visual' as LessonStep['type'], title: 'Görsel İnceleme' },
                                                { label: '🌐 Web Simülasyonu (iFrame)', type: 'iframe' as LessonStep['type'], title: 'İnteraktif Simülasyon' },
                                                { label: '💻 İnteraktif HTML Slayt', type: 'htmlSlide' as LessonStep['type'], title: 'İnteraktif Sunum' },
                                                { label: '📑 PDF / Sunu Slaytı (Drive, Canva, Link)', type: 'pdfSlide' as LessonStep['type'], title: 'PDF / Sunu Slaytı' },
                                            ].map(opt => (
                                                <DropdownMenuItem
                                                    key={opt.label}
                                                    onClick={() => handleAddStep(opt.type, opt.title)}
                                                    className="text-xs font-semibold text-slate-700 focus:bg-indigo-50 focus:text-indigo-900 rounded-lg cursor-pointer px-2.5 py-1.5"
                                                >
                                                    {opt.label}
                                                </DropdownMenuItem>
                                            ))}
                                            <DropdownMenuSeparator className="bg-slate-100 my-1" />
                                            <DropdownMenuLabel className="text-[10px] font-black uppercase text-amber-700 tracking-wider px-2 py-1">Veri Bankasından</DropdownMenuLabel>
                                            <DropdownMenuItem
                                                onClick={() => handleOpenLibrary(['concept'], true, 'conceptExplanation')}
                                                className="text-xs font-bold text-sky-700 focus:bg-sky-50 focus:text-sky-900 rounded-lg cursor-pointer px-2.5 py-1.5"
                                            >
                                                <BookOpen className="w-3.5 h-3.5 mr-2 text-sky-600" /> Veri Bankasından Kavram Kartları
                                            </DropdownMenuItem>
                                            <DropdownMenuItem
                                                onClick={() => handleOpenLibrary(['definition'], true, 'flashcard')}
                                                className="text-xs font-bold text-emerald-700 focus:bg-emerald-50 focus:text-emerald-900 rounded-lg cursor-pointer px-2.5 py-1.5"
                                            >
                                                <BookOpen className="w-3.5 h-3.5 mr-2 text-emerald-600" /> Veri Bankasından Bilgi Kartları
                                            </DropdownMenuItem>
                                            <DropdownMenuItem
                                                onClick={() => handleOpenLibrary(['images'], true, 'visual')}
                                                className="text-xs font-bold text-teal-700 focus:bg-teal-50 focus:text-teal-900 rounded-lg cursor-pointer px-2.5 py-1.5"
                                            >
                                                <ImageIcon className="w-3.5 h-3.5 mr-2 text-teal-600" /> Arşivden Görsel Ekle...
                                            </DropdownMenuItem>
                                            <DropdownMenuItem
                                                onClick={() => handleImportSavedTopicNotes()}
                                                className="text-xs font-bold text-violet-700 focus:bg-violet-50 focus:text-violet-900 rounded-lg cursor-pointer px-2.5 py-1.5"
                                            >
                                                <span className="mr-2">✏️</span> Yazılacaklar → Defter Notu Adımı
                                            </DropdownMenuItem>
                                        </DropdownMenuContent>
                                    </DropdownMenu>

                                    {/* Değerlendirme Ekle Dropdown */}
                                    <DropdownMenu>
                                        <DropdownMenuTrigger asChild>
                                            <Button size="sm" className="bg-purple-600 hover:bg-purple-500 text-white font-bold text-xs rounded-xl h-8 px-3 shadow-xs cursor-pointer">
                                                <Plus className="h-3.5 w-3.5 mr-1" /> Değerlendirme Ekle
                                                <ChevronDown className="h-3 w-3 ml-1 opacity-80" />
                                            </Button>
                                        </DropdownMenuTrigger>
                                        <DropdownMenuContent className="bg-white border-2 border-slate-200 text-slate-900 w-64 max-h-[80vh] overflow-y-auto rounded-2xl shadow-xl p-2 z-50">
                                            <DropdownMenuLabel className="text-[10px] font-black uppercase text-purple-600 tracking-wider px-2 py-1">Toplu Oyun & Değerlendirme</DropdownMenuLabel>
                                            {[
                                                { label: '🎮 Toplu Test Arenası (Yarışma & Test Oyunu)', type: 'miniGame' as LessonStep['type'], title: '🎮 Değerlendirme & Test Oyunu' },
                                                { label: '🧩 Paragraf Boşluk Doldurma (Cloze Oyunu)', type: 'clozeParagraph' as LessonStep['type'], title: '🧩 Paragraf Boşluk Doldurma' },
                                                { label: '📁 Kategorilere Yerleştirme (3D Sandık Oyunu)', type: 'categorySort' as LessonStep['type'], title: '📁 Kategorilere Yerleştirme Oyunu' },
                                                { label: '💭 Açık Uçlu Düşün & Tartış (Spiralli Defter)', type: 'openEndedQuestions' as LessonStep['type'], title: '💭 Düşün, Tartış, Keşfet!' },
                                                { label: '✅/❌ Doğru / Yanlış Listesi (Toplu Ekran)', type: 'trueFalseList' as LessonStep['type'], title: 'Doğru/Yanlış Alıştırması' },
                                            ].map(opt => (
                                                <DropdownMenuItem
                                                    key={opt.label}
                                                    onClick={() => handleAddStep(opt.type, opt.title)}
                                                    className="text-xs font-semibold text-slate-700 focus:bg-purple-50 focus:text-purple-900 rounded-lg cursor-pointer px-2.5 py-1.5"
                                                >
                                                    {opt.label}
                                                </DropdownMenuItem>
                                            ))}
                                            <DropdownMenuSeparator className="bg-slate-100 my-1" />
                                            <DropdownMenuLabel className="text-[10px] font-black uppercase text-indigo-600 tracking-wider px-2 py-1">Tekli Sorular (Adım Adım)</DropdownMenuLabel>
                                            {[
                                                { label: '🔘 Tekli Çoktan Seçmeli Soru', type: 'mcq' as LessonStep['type'], title: 'Kontrol Sorusu' },
                                                { label: '✏️ Tekli Boşluk Doldurma', type: 'fitb' as LessonStep['type'], title: 'Boşluk Doldurma' },
                                                { label: '❓ Tekli Doğru / Yanlış', type: 'tf' as LessonStep['type'], title: 'Doğru/Yanlış' },
                                                { label: '🧩 Cümle Düzeltme (Sıralama)', type: 'sentenceScramble' as LessonStep['type'], title: '🧩 Cümle Düzeltme' },
                                            ].map(opt => (
                                                <DropdownMenuItem
                                                    key={opt.label}
                                                    onClick={() => handleAddStep(opt.type, opt.title)}
                                                    className="text-xs font-semibold text-slate-700 focus:bg-indigo-50 focus:text-indigo-900 rounded-lg cursor-pointer px-2.5 py-1.5"
                                                >
                                                    {opt.label}
                                                </DropdownMenuItem>
                                            ))}
                                            <DropdownMenuSeparator className="bg-slate-100 my-1" />
                                            <DropdownMenuLabel className="text-[10px] font-black uppercase text-amber-700 tracking-wider px-2 py-1">Veri Bankasından</DropdownMenuLabel>
                                            <DropdownMenuItem
                                                onClick={() => handleOpenLibrary(['definition'], true, 'matching')}
                                                className="text-xs font-bold text-amber-700 focus:bg-amber-50 focus:text-amber-900 rounded-lg cursor-pointer px-2.5 py-1.5"
                                            >
                                                <BookOpen className="w-3.5 h-3.5 mr-2 text-amber-600" /> Veri Bankasından Tanım Eşleştirme
                                            </DropdownMenuItem>
                                            <DropdownMenuItem
                                                onClick={() => handleOpenLibrary(['concept'], true, 'anagramFlashcard')}
                                                className="text-xs font-bold text-fuchsia-700 focus:bg-fuchsia-50 focus:text-fuchsia-900 rounded-lg cursor-pointer px-2.5 py-1.5"
                                            >
                                                <Puzzle className="w-3.5 h-3.5 mr-2 text-fuchsia-600" /> Veri Bankasından Anagram Kartları (Dokun & Çevir)
                                            </DropdownMenuItem>
                                            <DropdownMenuItem
                                                onClick={() => handleOpenLibrary(['concept'], true, 'anagramGame')}
                                                className="text-xs font-semibold text-purple-700 focus:bg-purple-50 focus:text-purple-900 rounded-lg cursor-pointer px-2.5 py-1.5"
                                            >
                                                <Gamepad2 className="w-3.5 h-3.5 mr-2 text-purple-600" /> Veri Bankasından Kelime Dehası (Oyun)
                                            </DropdownMenuItem>
                                            <DropdownMenuItem
                                                onClick={() => handleOpenLibrary(['sentence'], true, 'sentenceScramble')}
                                                className="text-xs font-bold text-cyan-700 focus:bg-cyan-50 focus:text-cyan-900 rounded-lg cursor-pointer px-2.5 py-1.5"
                                            >
                                                <Shuffle className="w-3.5 h-3.5 mr-2 text-cyan-600" /> Veri Bankasından Cümle Sıralama
                                            </DropdownMenuItem>
                                            <DropdownMenuItem
                                                onClick={() => handleOpenLibrary(['questions'], true, 'questions')}
                                                className="text-xs font-bold text-indigo-700 focus:bg-indigo-50 focus:text-indigo-900 rounded-lg cursor-pointer px-2.5 py-1.5"
                                            >
                                                <BookOpen className="w-3.5 h-3.5 mr-2 text-indigo-600" /> Soru Bankasından Soru Seç...
                                            </DropdownMenuItem>
                                        </DropdownMenuContent>
                                    </DropdownMenu>

                                    {/* Oyun Ekle Butonu */}
                                    <Button
                                        size="sm"
                                        variant="outline"
                                        onClick={() => { setInsertAtIndex(undefined); setIsGameSelectorOpen(true); }}
                                        className="border-orange-200 text-orange-700 hover:bg-orange-50 hover:text-orange-900 rounded-xl h-8 px-3 text-xs font-bold bg-orange-50/70 cursor-pointer"
                                    >
                                        <Gamepad2 className="h-3.5 w-3.5 mr-1 text-orange-600" /> Oyun Ekle
                                    </Button>
                                </div>
                            </div>

                            <DndContext
                                sensors={sensors}
                                collisionDetection={closestCenter}
                                onDragEnd={handleDragEnd}
                            >
                                <SortableContext
                                    items={steps.map(s => s.id)}
                                    strategy={verticalListSortingStrategy}
                                >
                                    <div className="space-y-0">
                                        <InsertStepDivider 
                                            insertIndex={0}
                                            onAddStep={handleAddStep}
                                            onOpenLibrary={handleOpenLibrary}
                                            onOpenAi={onOpenAi}
                                            onImportSavedTopicNotes={handleImportSavedTopicNotes}
                                            onOpenGameSelector={(idx) => {
                                                setInsertAtIndex(idx);
                                                setTimeout(() => setIsGameSelectorOpen(true), 10);
                                            }}
                                            onOpenRegisteredAssets={() => setTimeout(() => setIsRegisteredAssetsOpen(true), 10)}
                                        />

                                        {steps.length > 0 ? (
                                            <>
                                                {steps.map((step, index) => (
                                                    <div key={step.id}>
                                                        <StepCard
                                                            id={step.id}
                                                            step={step}
                                                            order={index + 1}
                                                            isFirst={index === 0}
                                                            isLast={index === steps.length - 1}
                                                            onEdit={() => handleOpenEditor(index)}
                                                            onDelete={() => handleDeleteStep(index)}
                                                            onDuplicate={() => handleDuplicateStep(index)}
                                                            onMoveUp={() => handleMoveStep(index, 'up')}
                                                            onMoveDown={() => handleMoveStep(index, 'down')}
                                                            onTogglePublish={() => handleTogglePublishStep(index)}
                                                        />
                                                        
                                                        <InsertStepDivider 
                                                            insertIndex={index + 1}
                                                            onAddStep={handleAddStep}
                                                            onOpenLibrary={handleOpenLibrary}
                                                            onOpenAi={onOpenAi}
                                                            onImportSavedTopicNotes={handleImportSavedTopicNotes}
                                                            onOpenGameSelector={(idx) => {
                                                                setInsertAtIndex(idx);
                                                                setTimeout(() => setIsGameSelectorOpen(true), 10);
                                                            }}
                                                            onOpenRegisteredAssets={() => setTimeout(() => setIsRegisteredAssetsOpen(true), 10)}
                                                        />
                                                    </div>
                                                ))}
                                            </>
                                        ) : (
                                            <div className="flex flex-col items-center justify-center py-20 border-2 border-dashed border-slate-300 rounded-3xl bg-white text-slate-500 text-center p-6">
                                                <Wand2 className="h-14 w-14 mb-3 text-indigo-400" />
                                                <p className="text-lg font-bold text-slate-900 mb-1">Ders akışı henüz boş.</p>
                                                <p className="text-xs text-slate-500 max-w-md mb-6">
                                                    Yukarıdaki <strong>"⋯ Araçlar → 10 Adımlık Dersi Otomatik Kur"</strong> veya <strong>"AI Stüdyosu"</strong> ile tam ders akışınızı oluşturabilirsiniz.
                                                </p>
                                            </div>
                                        )}
                                    </div>
                                </SortableContext>
                            </DndContext>
                        </div>

                        {/* SAĞ SIDEBAR */}
                        <div className="flex flex-col gap-4 w-full lg:w-80 xl:w-96 flex-shrink-0 lg:sticky lg:top-24 self-start">
                            <Card className="bg-white border-2 border-slate-200 shadow-sm overflow-hidden rounded-2xl">
                                <div className="flex items-center gap-2 px-4 py-3 border-b border-slate-100 bg-slate-50/70">
                                    <div className="p-1.5 rounded-lg bg-indigo-50 text-indigo-600 border border-indigo-200">
                                        <FileText className="h-3.5 w-3.5" />
                                    </div>
                                    <span className="text-xs font-black text-slate-900 flex-1">Kaynak Metin</span>
                                    {sourceText && (
                                        <span className="text-[10px] font-bold text-indigo-700 bg-indigo-50 border border-indigo-200 px-2 py-0.5 rounded-full">
                                            {sourceWordCount} kelime
                                        </span>
                                    )}
                                </div>
                                <div className="p-3">
                                    <Textarea 
                                        value={sourceText} 
                                        onChange={(e) => setSourceText(e.target.value)}
                                        placeholder="Ders kitabı metnini buraya yapıştırın. Yapay zeka bu metni temel alır..."
                                        className="min-h-[160px] max-h-[320px] text-xs bg-slate-50 border-slate-200 text-slate-900 focus:bg-white focus:border-indigo-500 rounded-xl leading-relaxed font-sans resize-y"
                                    />
                                    <p className="text-[10px] text-slate-500 mt-2">AI tüm içerikleri bu metinden üretir.</p>
                                </div>
                            </Card>

                            <Card className="bg-gradient-to-b from-indigo-50 to-purple-50 border-2 border-indigo-200 shadow-sm rounded-2xl overflow-hidden">
                                <div className="flex items-center gap-2 px-4 py-3 border-b border-indigo-100">
                                    <Sparkles className="h-3.5 w-3.5 text-indigo-600" />
                                    <span className="text-xs font-black text-indigo-900">AI Asistanı ile Slayt Üret</span>
                                </div>
                                <div className="p-3 space-y-2">
                                    <div className="flex gap-2">
                                        <Input
                                            value={quickPromptText}
                                            onChange={(e) => setQuickPromptText(e.target.value)}
                                            onKeyDown={(e) => {
                                                if (e.key === 'Enter' && !e.shiftKey) {
                                                    e.preventDefault();
                                                    handleQuickPromptGenerate();
                                                }
                                            }}
                                            placeholder="Slayt isteğinizi yazın..."
                                            className="bg-white border-indigo-200 text-[11px] text-slate-900 placeholder:text-slate-400 h-9 rounded-xl flex-1"
                                        />
                                        <Button
                                            type="button"
                                            onClick={handleQuickPromptGenerate}
                                            disabled={isQuickPromptGenerating || !quickPromptText.trim()}
                                            className="bg-gradient-to-r from-purple-600 to-indigo-600 text-white font-black text-[10px] h-9 px-3 rounded-xl flex-shrink-0 cursor-pointer disabled:opacity-40"
                                        >
                                            {isQuickPromptGenerating ? <Loader2 className="w-3.5 h-3.5 animate-spin" /> : <Send className="w-3.5 h-3.5" />}
                                        </Button>
                                    </div>
                                </div>
                            </Card>
                        </div>
                    </div>
                )}

                {/* Hızlı Kaynak Metin Diyaloğu */}
                <Dialog open={isSourceDialogOpen} onOpenChange={setIsSourceDialogOpen}>
                    <DialogContent className="bg-white border-2 border-slate-200 text-slate-900 sm:max-w-2xl rounded-2xl shadow-xl">
                        <DialogHeader>
                            <DialogTitle className="flex items-center gap-2 text-lg font-black text-slate-900">
                                <FileText className="w-5 h-5 text-indigo-600" />
                                Ders Kaynak Metni
                                {sourceWordCount > 0 && (
                                    <Badge variant="outline" className="bg-indigo-50 text-indigo-700 border-indigo-200 text-xs">
                                        {sourceWordCount} kelime
                                    </Badge>
                                )}
                            </DialogTitle>
                            <DialogDescription className="text-xs text-slate-500">
                                Yapay zeka slayt ve soru üretiminde bu metni esas alır. Değişiklikler taslak olarak otomatik kaydedilir; öğrencilere yansıtmak için üstten Yayınla'ya basmayı unutmayın.
                            </DialogDescription>
                        </DialogHeader>
                        <Textarea
                            value={sourceText}
                            onChange={(e) => setSourceText(e.target.value)}
                            placeholder="Ders kitabı veya konu metnini buraya yapıştırın..."
                            className="min-h-[280px] max-h-[60vh] bg-slate-50 border-slate-200 text-slate-900 text-xs leading-relaxed rounded-xl focus:bg-white focus:border-indigo-500"
                        />
                        <DialogFooter>
                            <Button
                                type="button"
                                onClick={() => setIsSourceDialogOpen(false)}
                                className="bg-indigo-600 hover:bg-indigo-500 text-white font-bold rounded-xl cursor-pointer"
                            >
                                Tamam
                            </Button>
                        </DialogFooter>
                    </DialogContent>
                </Dialog>

                {/* ══ DİYALOGLAR VE MODALLAR ══ */}
                <BulkStepImportDialog 
                    isOpen={isBulkImportOpen}
                    onOpenChange={setIsBulkImportOpen}
                    onImport={handleAddSteps}
                />
                
                <LibraryImportDialog 
                    isOpen={isLibraryPanelOpen}
                    onOpenChange={setIsLibraryPanelOpen}
                    onItemsSelected={handleItemsImportedFromLibrary}
                    context={context}
                    config={libraryConfig}
                />
                
                <GameSelectorDialog
                    isOpen={isGameSelectorOpen}
                    onOpenChange={setIsGameSelectorOpen}
                    onGameSelected={handleGameSelected}
                    context={context}
                />

                <RegisteredAssetsDrawer
                    isOpen={isRegisteredAssetsOpen}
                    onOpenChange={setIsRegisteredAssetsOpen}
                    onAddSteps={handleAddSteps}
                    onAutoBuild10StepFlow={handleAutoBuild10StepFlow}
                    context={context}
                />

                <StepEditorDialog 
                    isOpen={!!editingStep} 
                    onOpenChange={(isOpen) => !isOpen && setEditingStep(null)}
                    step={editingStep?.step ?? null}
                    onSave={handleUpdateStep}
                    isSaving={isSaving}
                    context={{
                        ...context,
                        previousStepText: editingStep && editingStep.index > 0 ? extractTextFromStep(steps[editingStep.index - 1]) : undefined,
                        currentStepText: editingStep ? extractTextFromStep(editingStep.step) : undefined,
                    }}
                />
                
                <LessonPreviewDialog 
                    isOpen={isPreviewOpen}
                    onOpenChange={setIsPreviewOpen}
                    steps={steps}
                    topicTitle={title}
                    courseId={courseId}
                    unitId={unitId}
                />

                <LessonPlanDialog
                    open={isPlanOpen}
                    onOpenChange={setIsPlanOpen}
                    topicTitle={title || 'Ders Planı'}
                    steps={steps}
                    onSelectStep={(index) => {
                        setIsPlanOpen(false);
                        jumpToStepIndex(index);
                    }}
                    onApplyDurations={(durations) => {
                        applyStepsWithHistory((prev) =>
                            prev.map((step, index) =>
                                typeof durations[index] === 'number'
                                    ? { ...step, durationMinutes: durations[index] }
                                    : step
                            )
                        );
                    }}
                    onResetDurations={() => {
                        applyStepsWithHistory((prev) =>
                            prev.map((step) => {
                                if ((step as any).durationMinutes === undefined) return step;
                                const { durationMinutes: _durationMinutes, ...rest } = step as any;
                                return rest as DraggableLessonStep;
                            })
                        );
                    }}
                />

                <ContentHealthPanel
                    open={isHealthOpen}
                    onOpenChange={setIsHealthOpen}
                    steps={steps}
                    title={title}
                    subtitle="Yayın öncesi otomatik içerik kontrolü"
                    onJumpToStep={jumpToStepIndex}
                />

                {supportsPublish && (
                    <>
                        {/* Yayınlama onayı */}
                        <Dialog open={isPublishDialogOpen} onOpenChange={setIsPublishDialogOpen}>
                            <DialogContent className="max-h-[92vh] w-[calc(100vw-1rem)] overflow-hidden rounded-3xl border-0 bg-white p-0 sm:max-w-xl [&>button]:text-white/80 [&>button]:hover:bg-white/10 [&>button]:hover:text-white [&>button]:rounded-xl">
                                <DialogTitle className="sr-only">İçeriği Yayınla</DialogTitle>
                                <DialogDescription className="sr-only">
                                    İçerik sağlığı kontrolünden geçen ders akışını öğrenci ve tahta sunumuna yayınlar.
                                </DialogDescription>

                                <div className="relative overflow-hidden bg-gradient-to-br from-emerald-700 via-teal-700 to-indigo-900 px-5 pb-5 pt-6 sm:px-7">
                                    <div className="pointer-events-none absolute -right-10 -top-16 h-40 w-40 rounded-full bg-amber-300/20 blur-2xl" />
                                    <div className="pointer-events-none absolute -bottom-16 left-10 h-36 w-36 rounded-full bg-cyan-300/20 blur-2xl" />
                                    <div className="relative">
                                        <div className="inline-flex items-center gap-1.5 rounded-full border border-white/20 bg-white/10 px-2.5 py-1 text-[10px] font-black uppercase tracking-widest text-amber-200 backdrop-blur">
                                            <Send className="h-3 w-3" /> Yayınlama Onayı
                                        </div>
                                        <h2 className="mt-2 text-lg font-black text-white sm:text-xl">İçeriği Yayınla</h2>
                                        <p className="mt-0.5 text-xs font-medium text-emerald-50/85">
                                            Yayınlandığında öğrenci ekranı ve akıllı tahta sunumu bu içerikle güncellenir; önceki sürüm Sürüm Geçmişi'ne eklenir.
                                        </p>
                                        <div className="mt-3 flex flex-wrap items-center gap-1.5">
                                            <span className="inline-flex items-center gap-1 rounded-lg bg-white/10 px-2 py-1 text-[10px] font-bold text-white/90">
                                                <Layers className="h-3 w-3" /> {healthReport.totalSteps} adım
                                            </span>
                                            <span className="inline-flex items-center gap-1 rounded-lg bg-white/10 px-2 py-1 text-[10px] font-bold text-white/90">
                                                ~{healthReport.estimatedMinutes} dk
                                            </span>
                                            <span className={cn(
                                                "inline-flex items-center gap-1 rounded-lg px-2 py-1 text-[10px] font-black",
                                                healthReport.score >= 75 ? "bg-emerald-400/25 text-emerald-50" : "bg-amber-400/25 text-amber-100"
                                            )}>
                                                Sağlık {healthReport.score}/100
                                            </span>
                                        </div>
                                    </div>
                                </div>

                                <div className="max-h-[calc(92vh-20rem)] overflow-y-auto px-4 py-4 space-y-3 sm:px-5">
                                    {publishErrors.length > 0 ? (
                                        <div className="rounded-2xl border-2 border-rose-200 bg-rose-50/80 p-3.5">
                                            <div className="flex items-start gap-2">
                                                <AlertCircle className="mt-0.5 h-4 w-4 shrink-0 text-rose-600" />
                                                <div className="min-w-0">
                                                    <p className="text-xs font-black text-rose-800">
                                                        {publishErrors.length} hata yayınlamayı engelliyor
                                                    </p>
                                                    <p className="mt-0.5 text-[11px] font-medium text-rose-700/80">
                                                        Öğrenci ekranında kırık görünecek adımları düzeltmeden yayınlayamazsın.
                                                    </p>
                                                </div>
                                            </div>
                                            <div className="mt-2.5 space-y-1.5">
                                                {publishErrors.map((issue, idx) => (
                                                    <div key={`${issue.code}-${issue.stepIndex}-${idx}`} className="flex items-center justify-between gap-2 rounded-xl border border-rose-200 bg-white px-2.5 py-2">
                                                        <div className="min-w-0">
                                                            <p className="text-[11px] font-black text-slate-800">
                                                                {issue.stepIndex + 1}. adım · {issue.stepTitle}
                                                            </p>
                                                            <p className="text-[11px] font-medium text-slate-600 leading-snug">{issue.message}</p>
                                                        </div>
                                                        <Button
                                                            type="button"
                                                            size="sm"
                                                            variant="outline"
                                                            onClick={() => {
                                                                setIsPublishDialogOpen(false);
                                                                jumpToStepIndex(issue.stepIndex);
                                                            }}
                                                            className="h-8 shrink-0 rounded-xl border-rose-200 bg-white px-2.5 text-[11px] font-black text-rose-700 hover:bg-rose-50"
                                                        >
                                                            Düzelt
                                                        </Button>
                                                    </div>
                                                ))}
                                            </div>
                                        </div>
                                    ) : (
                                        <div className="flex items-start gap-2.5 rounded-2xl border-2 border-emerald-200 bg-emerald-50/70 p-3.5">
                                            <CheckCircle2 className="mt-0.5 h-4 w-4 shrink-0 text-emerald-600" />
                                            <div>
                                                <p className="text-xs font-black text-emerald-800">Yayına hazır görünüyor</p>
                                                <p className="mt-0.5 text-[11px] font-medium text-emerald-700/80">
                                                    Yapısal hata bulunmadı. Yayınladıktan sonra tahta sunumunda kontrol etmeyi unutma.
                                                </p>
                                            </div>
                                        </div>
                                    )}

                                    {publishWarnings.length > 0 && (
                                        <div className="rounded-2xl border border-amber-200 bg-amber-50/70 p-3.5">
                                            <div className="flex items-start justify-between gap-2">
                                                <div className="flex items-start gap-2">
                                                    <AlertTriangle className="mt-0.5 h-4 w-4 shrink-0 text-amber-600" />
                                                    <div>
                                                        <p className="text-xs font-black text-amber-900">{publishWarnings.length} uyarı var (engellemez)</p>
                                                        <ul className="mt-1 space-y-1">
                                                            {publishWarnings.slice(0, 4).map((issue, idx) => (
                                                                <li key={`${issue.code}-${issue.stepIndex}-${idx}`} className="text-[11px] font-medium text-amber-800/90 leading-snug">
                                                                    <span className="font-black">{issue.stepIndex + 1}. adım:</span> {issue.message}
                                                                </li>
                                                            ))}
                                                            {publishWarnings.length > 4 && (
                                                                <li className="text-[11px] font-bold text-amber-700">+ {publishWarnings.length - 4} uyarı daha</li>
                                                            )}
                                                        </ul>
                                                    </div>
                                                </div>
                                            </div>
                                            <button
                                                type="button"
                                                onClick={() => {
                                                    setIsPublishDialogOpen(false);
                                                    setIsHealthOpen(true);
                                                }}
                                                className="mt-2 ml-6 text-[11px] font-black text-amber-800 underline underline-offset-2 hover:text-amber-950 cursor-pointer"
                                            >
                                                Tüm raporu gör
                                            </button>
                                        </div>
                                    )}
                                </div>

                                <div className="flex flex-wrap items-center justify-end gap-2 border-t border-slate-100 bg-slate-50/70 px-4 py-3 sm:px-5">
                                    <Button
                                        type="button"
                                        variant="outline"
                                        onClick={() => setIsPublishDialogOpen(false)}
                                        className="h-10 rounded-xl border-slate-200 bg-white text-xs font-bold text-slate-700 hover:bg-slate-50"
                                    >
                                        Vazgeç
                                    </Button>
                                    <Button
                                        type="button"
                                        disabled={publishErrors.length > 0 || isPublishing || isSaving}
                                        onClick={async () => {
                                            setIsPublishDialogOpen(false);
                                            await onPublish?.();
                                        }}
                                        className="h-10 rounded-xl bg-gradient-to-r from-emerald-600 to-teal-600 px-5 text-xs font-black text-white shadow-sm hover:from-emerald-500 hover:to-teal-500 disabled:opacity-40"
                                    >
                                        {isPublishing ? <Loader2 className="mr-1.5 h-4 w-4 animate-spin" /> : <Send className="mr-1.5 h-4 w-4" />}
                                        Yayınla
                                    </Button>
                                </div>
                            </DialogContent>
                        </Dialog>

                        {/* Taslağı atma onayı */}
                        <Dialog open={isDiscardDialogOpen} onOpenChange={setIsDiscardDialogOpen}>
                            <DialogContent className="rounded-3xl border-2 border-rose-100 bg-white text-slate-900 sm:max-w-md">
                                <DialogHeader>
                                    <DialogTitle className="text-lg font-black text-slate-900">Taslağı atmak istediğine emin misin?</DialogTitle>
                                    <DialogDescription className="text-xs font-medium leading-relaxed text-slate-600">
                                        Yayınlanmamış tüm değişiklikler ve kaydedilmiş taslak silinir; editör son yayınlanan içeriğe döner. Bu işlem geri alınamaz.
                                    </DialogDescription>
                                </DialogHeader>
                                <DialogFooter className="gap-2">
                                    <Button
                                        type="button"
                                        variant="outline"
                                        onClick={() => setIsDiscardDialogOpen(false)}
                                        className="h-10 rounded-xl border-slate-200 bg-white text-xs font-bold text-slate-700 hover:bg-slate-50"
                                    >
                                        Vazgeç
                                    </Button>
                                    <Button
                                        type="button"
                                        disabled={isDiscardingDraft || isSaving}
                                        onClick={async () => {
                                            setIsDiscardDialogOpen(false);
                                            await onDiscardDraft?.();
                                        }}
                                        className="h-10 rounded-xl bg-rose-600 text-xs font-black text-white hover:bg-rose-500 disabled:opacity-40"
                                    >
                                        {isDiscardingDraft ? <Loader2 className="mr-1.5 h-4 w-4 animate-spin" /> : <Trash2 className="mr-1.5 h-4 w-4" />}
                                        Taslağı At
                                    </Button>
                                </DialogFooter>
                            </DialogContent>
                        </Dialog>
                    </>
                )}

                {supportsPublish && courseId && unitId && topicId && (
                    <TopicHistoryDialog
                        open={isHistoryOpen}
                        onOpenChange={setIsHistoryOpen}
                        courseId={courseId}
                        unitId={unitId}
                        topicId={topicId}
                        onRestore={(entry) => onRestoreHistory?.(entry)}
                    />
                )}

                {/* Kaydedilmemiş değişiklikle sayfadan ayrılma onayı */}
                <Dialog
                    open={isLeaveDialogOpen}
                    onOpenChange={(nextOpen) => {
                        if (!isLeaving && !isSaving) setIsLeaveDialogOpen(nextOpen);
                    }}
                >
                    <DialogContent className="rounded-3xl border-2 border-amber-100 bg-white text-slate-900 sm:max-w-md">
                        <DialogHeader>
                            <DialogTitle className="flex items-center gap-2 text-lg font-black text-slate-900">
                                <AlertTriangle className="h-5 w-5 text-amber-500" />
                                Kaydedilmemiş değişiklikler var
                            </DialogTitle>
                            <DialogDescription className="text-xs font-medium leading-relaxed text-slate-600">
                                {isUnitFlow
                                    ? 'Bu ünite akışındaki değişiklikler henüz kaydedilmedi. Çıkmadan önce kaydetmek ister misin?'
                                    : 'Taslağa henüz yazılmamış değişiklikler var. Çıkmadan önce kaydetmek ister misin?'}
                            </DialogDescription>
                        </DialogHeader>
                        <DialogFooter className="flex flex-col-reverse gap-2 sm:flex-row sm:flex-wrap sm:justify-end">
                            <Button
                                type="button"
                                variant="outline"
                                disabled={isLeaving || isSaving}
                                onClick={() => setIsLeaveDialogOpen(false)}
                                className="h-10 rounded-xl border-slate-200 bg-white text-xs font-bold text-slate-700 hover:bg-slate-50"
                            >
                                Sayfada Kal
                            </Button>
                            <Button
                                type="button"
                                variant="ghost"
                                disabled={isLeaving || isSaving}
                                onClick={() => {
                                    setIsLeaveDialogOpen(false);
                                    router.push('/teacher/content-creation');
                                }}
                                className="h-10 rounded-xl text-xs font-black text-rose-600 hover:bg-rose-50 hover:text-rose-700"
                            >
                                Kaydetmeden Çık
                            </Button>
                            <Button
                                type="button"
                                disabled={isLeaving || isSaving}
                                onClick={async () => {
                                    if (isLeaving || isSaving) return;
                                    setIsLeaving(true);
                                    try {
                                        const result = await onSave();
                                        if (result === false) return;
                                        setIsLeaveDialogOpen(false);
                                        router.push('/teacher/content-creation');
                                    } finally {
                                        setIsLeaving(false);
                                    }
                                }}
                                className="h-10 rounded-xl bg-gradient-to-r from-emerald-600 to-teal-600 text-xs font-black text-white shadow-sm hover:from-emerald-500 hover:to-teal-500 disabled:opacity-40"
                            >
                                {isLeaving || isSaving ? (
                                    <Loader2 className="mr-1.5 h-4 w-4 animate-spin" />
                                ) : (
                                    <Save className="mr-1.5 h-4 w-4" />
                                )}
                                Kaydet ve Çık
                            </Button>
                        </DialogFooter>
                    </DialogContent>
                </Dialog>
            </div>
        </div>
    );
}