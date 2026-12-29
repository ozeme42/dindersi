"use client";

import { useState, useEffect, useMemo, useRef } from "react";
import isEqual from 'lodash.isequal';
import {
    Dialog,
    DialogContent,
    DialogHeader,
    DialogTitle,
    DialogDescription,
    DialogFooter,
    DialogClose,
} from '@/components/ui/dialog';
import { Button } from '@/components/ui/button';
import { Label } from '@/components/ui/label';
import { Input } from '@/components/ui/input';
import { Textarea } from '@/components/ui/textarea';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select';
import { 
    Loader2, PlusCircle, Trash2, Save, FileEdit, Database, 
    List, Library, ArrowLeft, ArrowRight, CheckCircle2, XCircle,
    Video, Image as ImageIcon, FileText, HelpCircle, Gamepad2, Puzzle, Shuffle, Layers, Sparkles,
    ChevronUp, ChevronDown, Send, Lightbulb, Wand2, Eye, Upload, Info, AlertTriangle, BookOpen, Clock, Users,
    MessageSquare, Boxes, FolderKanban
} from 'lucide-react';
import { refineLessonStep } from '@/ai/flows/refine-lesson-step';
import { generateHtmlSlide } from '@/ai/flows/generate-html-slide-flow';
import { extractGameQuestions } from '@/ai/flows/extract-game-questions-flow';
import { extractOpenEndedQuestions } from '@/ai/flows/extract-open-ended-questions-flow';
import { extractClozeParagraph } from '@/ai/flows/extract-cloze-paragraph-flow';
import { extractCategorySorting } from '@/ai/flows/extract-category-sorting-flow';
import { extractTrueFalse } from '@/ai/flows/extract-true-false-flow';
import { generateLessonContent } from '@/ai/flows/generate-lesson-content';
import type { 
    ActivityItem, LessonStep, AnagramGameStep, AnagramFlashcardStep, 
    SentenceScrambleStep, FlashcardStep, AccordionStep, ConceptExplanationStep, 
    FitbStep, IframeStep, McqStep, ObjectiveListStep, TfStep, TrueFalseListStep, 
    VideoStep, VisualStep, Question, ImageAsset, Course, Unit, Topic, SchoolClass, HtmlSlideStep, PdfSlideStep, HookQuestionStep,
    NotebookNoteStep, ProcessFlowStep, ConceptMatrixStep, CategoryTableStep, CategoryTableColumn,
    TopicOutlineStep, TopicOutlineItem, MiniGameStep, MiniGameQuestion,
    OpenEndedQuestionsStep, OpenEndedQuestionItem,
    ClozeParagraphStep, ClozeBlankItem,
    CategorySortStep, CategorySortCategory, CategorySortItem
} from '@/lib/types';
import { ScrollArea } from "@/components/ui/scroll-area";
import { cn, cleanForAnagram, scrambleSentenceWords, transformGoogleDriveImageUrl, isGoogleDriveUrl } from "@/lib/utils";
import { LibraryImportDialog } from './library-import-dialog';
import { PdfSlidePlayer, formatPdfEmbedUrl } from '@/components/pdf-slide-player';
import { useToast } from "@/hooks/use-toast";
import { Checkbox } from "./ui/checkbox";
import { db } from "@/lib/firebase";
import { collection, query, getDocs, orderBy, doc, getDoc } from 'firebase/firestore';
import { getDefaultStepMinutes } from '@/lib/lesson-step-validation';

const getInitialFormData = (item: Partial<LessonStep> | null): LessonStep | null => {
    if (!item) return null;
    
    // Var olan yapıyı koru ve normalize et
    const normalized: any = {
        id: (item as any)?.id || `step-${Date.now()}-${Math.random()}`,
        type: item.type || 'content',
        title: item.title || '',
        ...item,
    };

    // content normalizasyonu
    if (normalized.type === 'content') {
        if (Array.isArray(normalized.content)) {
            normalized.content = `<ul>${normalized.content.map((s: any) => `<li>${typeof s === 'string' ? s : JSON.stringify(s)}</li>`).join('')}</ul>`;
        } else if (Array.isArray(normalized.sentences)) {
            normalized.content = `<ul>${normalized.sentences.map((s: any) => `<li>${typeof s === 'string' ? s : JSON.stringify(s)}</li>`).join('')}</ul>`;
        } else if (typeof normalized.content === 'string' && !normalized.content.includes('<li') && !normalized.content.includes('<p')) {
            normalized.content = `<ul>${normalized.content.split('\n').filter(Boolean).map((s: string) => `<li>${s.trim()}</li>`).join('')}</ul>`;
        }
    }

    // conceptExplanation normalizasyonu
    if (normalized.type === 'conceptExplanation') {
        normalized.items = normalized.items || normalized.content?.items || [{ concept: 'Kavram', definition: 'Tanım' }];
    }
    // flashcard normalizasyonu
    if (normalized.type === 'flashcard') {
        normalized.cards = normalized.cards || [{ term: 'Terim', definition: 'Tanım' }];
    }
    // matching normalizasyonu
    if (normalized.type === 'matching' || normalized.type === 'conceptMatching') {
        normalized.pairs = normalized.pairs || [{ concept: 'Kavram', definition: 'Tanım' }];
    }
    // trueFalseList normalizasyonu
    if (normalized.type === 'trueFalseList') {
        normalized.questions = normalized.questions || [{ statement: 'Yeni ifade...', isTrue: true }];
    }
    // objectiveList normalizasyonu
    if (normalized.type === 'objectiveList') {
        normalized.items = normalized.items || ['Yeni hedef...'];
    }
    // topicOutline normalizasyonu
    if (normalized.type === 'topicOutline') {
        normalized.title = normalized.title || '📑 Konu Başlıkları';
        normalized.description = normalized.description || '';
        if (!Array.isArray(normalized.items) || normalized.items.length === 0) {
            normalized.items = [
                { number: 1, title: '1. Başlık Örneği' },
                { number: 2, title: '2. Başlık Örneği' },
                { number: 3, title: '3. Başlık Örneği' }
            ];
        } else {
            normalized.items = normalized.items.map((item: any, idx: number) => {
                if (typeof item === 'string') {
                    return { number: idx + 1, title: item };
                }
                return {
                    number: item.number ?? idx + 1,
                    title: item.title || `Başlık ${idx + 1}`,
                    description: item.description || ''
                };
            });
        }
    }
    // hookQuestion normalizasyonu
    if (normalized.type === 'hookQuestion') {
        normalized.question = normalized.question || 'Konuyla ilgili merak uyandırıcı soru...';
        normalized.thoughtStarter = normalized.thoughtStarter || '';
        normalized.tag = normalized.tag || '🤔 Merak & Düşünce Sorusu';
    }
    // notebookNote normalizasyonu
    if (normalized.type === 'notebookNote') {
        normalized.noteTitle = normalized.noteTitle || 'Dersin En Önemli Özet Maddeleri';
        normalized.notes = normalized.notes || ['1. Önemli ders notu...'];
        normalized.suggestedMinutes = normalized.suggestedMinutes || 3;
    }
    // processFlow normalizasyonu
    if (normalized.type === 'processFlow') {
        normalized.steps = normalized.steps || [
            { stepNumber: 1, title: '1. Aşama Başlığı', description: 'Aşamanın kısa açıklaması...' },
            { stepNumber: 2, title: '2. Aşama Başlığı', description: 'İkinci aşamanın açıklaması...' }
        ];
    }
    // conceptMatrix normalizasyonu
    if (normalized.type === 'conceptMatrix') {
        normalized.topicName = normalized.topicName || '';
        normalized.quadrants = normalized.quadrants || [
            { label: '1. Nedir? (Tanım)', content: 'Temel tanım...' },
            { label: '2. Niçin Önemlidir? (Amaç)', content: 'Önemi ve hikmeti...' },
            { label: '3. Nasıl Uygulanır? (Pratik)', content: 'Uygulama şekli...' },
            { label: '4. Bize Ne Kazandırır? (Fayda)', content: 'Bireysel ve toplumsal faydaları...' }
        ];
    }
    // categoryTable normalizasyonu
    if (normalized.type === 'categoryTable') {
        normalized.tableTitle = normalized.tableTitle || normalized.title || 'Konu Sınıflandırma Tablosu';
        normalized.description = normalized.description || '';
        normalized.categories = normalized.categories || [
            { name: 'Farz Namazlar', badge: 'Kesin Emir', color: 'emerald', items: ['5 Vakit Namaz', 'Cuma Namazı', 'Cenaze Namazı'] },
            { name: 'Vacip Namazlar', badge: 'Kuvvetli Emir', color: 'amber', items: ['Vitir Namazı', 'Bayram Namazları'] },
            { name: 'Sünnet / Nafile', badge: 'Peygamber Sünneti', color: 'indigo', items: ['Revatib Sünnetler', 'Teravih Namazı', 'Kuşluk ve Teheccüd'] }
        ];
    }

    
    // pdfSlide normalizasyonu
    if (normalized.type === 'pdfSlide') {
        normalized.pdfUrl = normalized.pdfUrl || '';
    }

    // miniGame normalizasyonu
    if (normalized.type === 'miniGame') {
        normalized.gameTemplate = normalized.gameTemplate || 'carkifelek';
        normalized.questions = normalized.questions || [
            {
                id: '1',
                question: 'Bu konuyla ilgili örnek soru metni...',
                options: ['Çeldirici 1', 'Doğru Seçenek', 'Çeldirici 2', 'Çeldirici 3'],
                correctAnswerIndex: 1
            }
        ];
        normalized.timeLimit = normalized.timeLimit || 30;
    }

    // openEndedQuestions normalizasyonu
    if (normalized.type === 'openEndedQuestions') {
        normalized.title = normalized.title || '💭 Açık Uçlu Düşün & Tartış';
        normalized.timerSeconds = normalized.timerSeconds || 60;
        normalized.questions = normalized.questions || [
            {
                id: '1',
                difficulty: 'kolay',
                question: 'İslam ahlakında adalet ve dürüstlük, bireysel ve toplumsal huzurun temelini oluşturur. Bu ilkenin insan ilişkilerindeki önemini açıklayınız.',
                hint: 'Adaletli olmanın insanlar arasındaki güven ortamına katkısını düşünün.',
                modelAnswer: 'Adalet ve dürüstlük; insanlar arasındaki sevgi, saygı ve karşılıklı güven bağını güçlendirir.',
                keywords: ['Adalet', 'Dürüstlük', 'Güven']
            },
            {
                id: '2',
                difficulty: 'orta',
                question: 'Peygamberimiz Hz. Muhammed (s.a.v.) her zaman güvenilirliğiyle örnek olmuştur. Bir öğrencinin okul ve arkadaş çevresinde bu güveni nasıl sağlayabileceğini bir örnekle açıklayınız.',
                hint: 'Verilen sözleri tutma ve emanetleri koruma durumlarını düşünün.',
                modelAnswer: 'Söz verdiğinde tutarak, emanete hıyanet etmeyerek ve her durumda doğruyu söyleyerek sağlar.',
                keywords: ['Güvenilirlik', 'Emanet', 'Doğruluk']
            },
            {
                id: '3',
                difficulty: 'zor',
                question: 'Bir toplumda fertler temel ahlaki ve manevi sorumluluklarını yerine getirmediğinde toplum düzeninde ne gibi sorunlar ortaya çıkabilir? Değerlendiriniz.',
                hint: 'Toplumsal barış, kardeşlik ve dayanışma açısından değerlendirin.',
                modelAnswer: 'Bencillik yayılır, yardımlaşma ve dayanışma zayıflar, adalet duygusu zedelenir ve toplumsal huzur bozulur.',
                keywords: ['Toplumsal Huzur', 'Dayanışma', 'Bencillik']
            }
        ];
    }

    // clozeParagraph normalizasyonu
    if (normalized.type === 'clozeParagraph') {
        normalized.title = normalized.title || '🧩 Boşluklu Cümleler';
        normalized.description = normalized.description || 'Numaralı cümlelerdeki boşluklara uygun kavramları yerleştiriniz:';
        normalized.paragraphWithBlanks = normalized.paragraphWithBlanks || 
            'İslam dininde [1], zengin Müslümanların yılda bir kez yerine getirmesi gereken önemli bir ibadettir.\nBu ibadet dinen [2] hükmünde olup toplumsal dayanışmayı güçlendirir.\nKişinin bu ibadetle yükümlü olması için [3] miktarı mala sahip olması şarttır.';
        normalized.blanks = normalized.blanks || [
            { id: '1', targetWord: 'zekât', hint: 'İslamın 5 temel şartından biri' },
            { id: '2', targetWord: 'farz', hint: 'Kesin hüküm' },
            { id: '3', targetWord: 'nisap', hint: 'Zenginlik ölçüsü' }
        ];
        normalized.distractors = normalized.distractors || ['sadaka', 'vacip'];
    }

    // categorySort normalizasyonu
    if (normalized.type === 'categorySort') {
        normalized.title = normalized.title || '📁 Kategorilere Yerleştirme Oyunu';
        normalized.description = normalized.description || 'Maddeleri ait oldukları kategorilere sürükleyiniz veya dokunarak yerleştiriniz:';
        normalized.categories = Array.isArray(normalized.categories) && normalized.categories.length > 0
            ? normalized.categories
            : [
                { id: 'cat-1', name: 'Farz Namazlar', badge: 'Kesin Emir', description: 'Kılınması farz olan namazlar', color: 'emerald' },
                { id: 'cat-2', name: 'Vacip Namazlar', badge: 'Gerekli', description: 'Yerine getirilmesi vacip olanlar', color: 'amber' },
                { id: 'cat-3', name: 'Sünnet Namazlar', badge: 'Örnek İbadet', description: 'Peygamberimizin sünnetleri', color: 'indigo' },
            ];
        normalized.items = Array.isArray(normalized.items) && normalized.items.length > 0
            ? normalized.items
            : [
                { id: 'item-1', text: 'Sabah Namazının Farzı', categoryId: 'cat-1', hint: 'Günde 5 vakit olan temel namazlardandır.' },
                { id: 'item-2', text: 'Vitir Namazı', categoryId: 'cat-2', hint: 'Yatsıdan sonra 3 rekat kılınan vaciptir.' },
                { id: 'item-3', text: 'Teravih Namazı', categoryId: 'cat-3', hint: 'Ramazan gecelerinde kılınan sünnettir.' },
                { id: 'item-4', text: 'Cuma Namazının Farzı', categoryId: 'cat-1', hint: 'Haftada bir gün cemaatle kılınması farzdır.' },
                { id: 'item-5', text: 'Bayram Namazı', categoryId: 'cat-2', hint: 'Yılda iki kez kılınan vacip namazdır.' },
                { id: 'item-6', text: 'Kuşluk (Duha) Namazı', categoryId: 'cat-3', hint: 'Gündüz kılınan nafile bir sünnettir.' }
            ];
    }

    return normalized as LessonStep;
};

type StepEditorDialogProps = {
    isOpen: boolean;
    onOpenChange: (open: boolean) => void;
    step: LessonStep | null;
    onSave: (updatedStep: LessonStep) => void;
    isSaving: boolean;
    context?: { 
        courseId?: string | null; 
        unitId?: string | null; 
        topicId?: string | null; 
        topicTitle?: string; 
        sourceText?: string;
        previousStepText?: string;
        currentStepText?: string;
        isUnitFlow?: boolean;
    };
};

export function StepEditorDialog({ isOpen, onOpenChange, step, onSave, isSaving, context }: StepEditorDialogProps) {
    const [editedStep, setEditedStep] = useState<LessonStep | null>(null);
    const [initialData, setInitialData] = useState<Partial<LessonStep>>({});
    const [isLibraryOpen, setIsLibraryOpen] = useState(false);
    const [contentViewMode, setContentViewMode] = useState<'list' | 'raw'>('list');
    const [aiRefinePrompt, setAiRefinePrompt] = useState('');
    const [isAiRefining, setIsAiRefining] = useState(false);
    const [isAiRefineOpen, setIsAiRefineOpen] = useState(true);
    
    const [isHtmlPreviewActive, setIsHtmlPreviewActive] = useState(true);
    const [isAiGeneratingHtmlSlide, setIsAiGeneratingHtmlSlide] = useState(false);
    const [isUploadingPdf, setIsUploadingPdf] = useState(false);
    const pdfFileInputRef = useRef<HTMLInputElement>(null);

    // MiniGame metinden soru üretme state'leri
    const [isExtractingQuestions, setIsExtractingQuestions] = useState(false);
    const [customTextForQuestions, setCustomTextForQuestions] = useState('');
    const [showCustomTextInput, setShowCustomTextInput] = useState(false);
    const [templateCategoryTab, setTemplateCategoryTab] = useState<'all' | 'kavram' | 'soru'>('all');
    const [miniGameQuestionCount, setMiniGameQuestionCount] = useState<number>(5);
    const [miniGameConceptCount, setMiniGameConceptCount] = useState<number>(8);
    const [clozeSentenceCount, setClozeSentenceCount] = useState<number>(4);
    const [scrambleCandidates, setScrambleCandidates] = useState<{ correctSentence: string; scrambledSentence: string }[]>([]);

    const handlePdfFileUpload = async (e: React.ChangeEvent<HTMLInputElement>) => {
        const file = e.target.files?.[0];
        if (!file) return;

        if (!file.name.toLowerCase().endsWith('.pdf') && file.type !== 'application/pdf') {
            toast({ title: "Hata", description: "Lütfen sadece geçerli bir PDF dosyası seçin.", variant: "destructive" });
            return;
        }

        setIsUploadingPdf(true);
        try {
            const formData = new FormData();
            formData.append('file', file);

            const res = await fetch('/api/upload-pdf', {
                method: 'POST',
                body: formData,
            });
            const data = await res.json();

            if (data.success && data.url) {
                handleValueChange('pdfUrl', data.url);
                toast({
                    title: "PDF Yüklendi! 📄",
                    description: `${file.name} başarıyla sunucuya yüklendi ve bağlandı.`,
                });
            } else {
                toast({
                    title: "Yükleme Hatası",
                    description: data.error || "PDF dosyası yüklenemedi.",
                    variant: "destructive",
                });
            }
        } catch (err: any) {
            toast({
                title: "Hata",
                description: err.message || "Dosya yüklenirken bağlantı hatası oluştu.",
                variant: "destructive",
            });
        } finally {
            setIsUploadingPdf(false);
            if (pdfFileInputRef.current) pdfFileInputRef.current.value = '';
        }
    };

    const handleAiGenerateMultiSlide = async () => {
        setIsAiGeneratingHtmlSlide(true);
        try {
            const activeKey = (typeof window !== 'undefined' ? localStorage.getItem('custom_gemini_api_key') : '') || undefined;
            const activeModel = (typeof window !== 'undefined' ? localStorage.getItem('custom_gemini_model') : '') || 'gemini-3.6-flash';
            const topicText = context?.sourceText || context?.topicTitle || editedStep?.title || 'Ders Konusu';

            toast({
                title: "AI Sunumu Hazırlıyor...",
                description: "Canva/Gamma kalitesinde, çok sayfalı interaktif sunum motoru üretiliyor...",
            });

            const res = await generateHtmlSlide({
                topicSummary: topicText,
                slideCount: 5,
                apiKey: activeKey,
                modelName: activeModel,
            });

            if (res && res.htmlContent) {
                handleValueChange('htmlContent', res.htmlContent);
                setIsHtmlPreviewActive(true);
                toast({
                    title: "İnteraktif Slayt Sunumu Hazır! ✨",
                    description: "5 slaytlık, klavye ok tuşları ve dokunmatik geçiş destekli sunum üretildi.",
                    className: "bg-purple-950 border-purple-500 text-white"
                });
            }
        } catch (err: any) {
            toast({
                title: "Üretim Hatası",
                description: err.message || "AI slayt sunumunu üretemedi.",
                variant: "destructive"
            });
        } finally {
            setIsAiGeneratingHtmlSlide(false);
        }
    };

    const formatPdfEmbedUrl = (rawUrl: string) => {
        let url = (rawUrl || '').trim();
        if (!url) return '';
        if (url.includes('drive.google.com')) {
            url = url.replace(/\/view(\?.*)?$/, '/preview').replace(/\/edit(\?.*)?$/, '/preview');
            if (!url.includes('/preview')) {
                url = url.replace(/\/file\/d\/([^\/]+).*/, '/file/d/$1/preview');
            }
            return url;
        }
        if (url.includes('canva.com')) {
            if (!url.includes('embed')) {
                const separator = url.includes('?') ? '&' : '?';
                return `${url}${separator}embed`;
            }
            return url;
        }
        return url;
    };

    
    const { toast } = useToast();
    const [allCourses, setAllCourses] = useState<(Course & { units: (Unit & { topics: Topic[]})[]})[]>([]);
    const [isLoadingTopicNotes, setIsLoadingTopicNotes] = useState(false);

    const handleAutoLoadNotebookFromTopic = async () => {
        const topicId = context?.topicId;
        if (!topicId) {
            toast({
                title: "Konu Belirlenemedi",
                description: "Bu adımın ait olduğu konu bilgisi bulunamadı.",
                variant: "destructive"
            });
            return;
        }

        setIsLoadingTopicNotes(true);
        try {
            let notesList: string[] = [];
            let definitionsList: { concept: string; definition: string }[] = [];

            // 1. Statik yazılacaklar dosyası: /curriculum/yazilacaklar/${topicId}.json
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
                console.warn("Statik yazilacaklar okunamadı:", err);
            }

            // 2. Firestore writingContent
            if ((notesList.length === 0 || definitionsList.length === 0) && context?.courseId && context?.unitId) {
                try {
                    const topicRef = doc(db, 'courses', context.courseId, 'units', context.unitId, 'topics', topicId);
                    const topicSnap = await getDoc(topicRef);
                    if (topicSnap.exists()) {
                        const tData = topicSnap.data();
                        if (notesList.length === 0 && Array.isArray(tData?.writingContent?.notes) && tData.writingContent.notes.length > 0) {
                            notesList = tData.writingContent.notes.filter(Boolean);
                        }
                        if (definitionsList.length === 0 && Array.isArray(tData?.writingContent?.conceptDefinitions) && tData.writingContent.conceptDefinitions.length > 0) {
                            definitionsList = tData.writingContent.conceptDefinitions
                                .filter((item: any) => item && item.concept && item.definition)
                                .map((item: any) => ({
                                    concept: String(item.concept).trim(),
                                    definition: String(item.definition).trim()
                                }));
                        }
                    }
                } catch (e) {
                    console.warn("Firestore writingContent okunamadı:", e);
                }
            }

            // 3. Statik activities dosyaları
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
                                const loadedDefs: { concept: string; definition: string }[] = [];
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

            // 4. Fallback: kavramlar var ama defter notları boşsa
            if (notesList.length === 0 && definitionsList.length > 0) {
                notesList = definitionsList.slice(0, 8).map((d, i) => `${i + 1}. ${d.concept}: ${d.definition}`);
            }

            if (notesList.length === 0 && definitionsList.length === 0) {
                toast({
                    title: "Kayıtlı Veri Bulunamadı",
                    description: "Bu konu için henüz 'Yazılacaklar' (Kavram veya Defter Notu) kaydedilmemiş.",
                    variant: "destructive"
                });
                return;
            }

            setEditedStep(prev => {
                if (!prev) return null;
                return {
                    ...prev,
                    title: prev.title || 'Defterimize Yazalım',
                    noteTitle: (prev as any).noteTitle || `${context?.topicTitle || 'Dersin'} Önemli Notları`,
                    notes: notesList.length > 0 ? notesList : (prev as any).notes || [],
                    conceptDefinitions: definitionsList.length > 0 ? definitionsList : (prev as any).conceptDefinitions || [],
                    suggestedMinutes: (prev as any).suggestedMinutes || 3
                } as LessonStep;
            });

            toast({
                title: "Notlar ve Kavramlar Yüklendi! ✏️",
                description: `${definitionsList.length} kavram ve ${notesList.length} defter notu başarıyla yüklendi.`
            });
        } catch (err: any) {
            toast({
                title: "Hata",
                description: err?.message || "Veriler yüklenirken bir sorun oluştu.",
                variant: "destructive"
            });
        } finally {
            setIsLoadingTopicNotes(false);
        }
    };

    const handleAiRefine = async (instructionToUse?: string) => {
        const finalInstruction = (instructionToUse || aiRefinePrompt).trim();
        if (!finalInstruction || !editedStep) return;

        setIsAiRefining(true);
        try {
            const activeKey = (typeof window !== 'undefined' ? localStorage.getItem('custom_gemini_api_key') : '') || undefined;
            const activeModel = (typeof window !== 'undefined' ? localStorage.getItem('custom_gemini_model') : '') || 'gemini-3.6-flash';

            const result = await refineLessonStep({
                currentStep: editedStep,
                instruction: finalInstruction,
                topicTitle: context?.topicTitle,
                sourceText: context?.sourceText,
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
                const normalized = getInitialFormData(result.updatedStep);
                setEditedStep(JSON.parse(JSON.stringify(normalized)));
                setAiRefinePrompt('');
                toast({
                    title: "✨ Adım Yapay Zekâ ile Güncellendi",
                    description: result.explanation,
                });
            }
        } catch (err: any) {
            toast({
                title: "Düzenleme Hatası",
                description: err.message || "Adım düzenlenirken bir hata oluştu.",
                variant: "destructive"
            });
        } finally {
            setIsAiRefining(false);
        }
    };
    
    // activityLink için ders ağacı yükleme
    useEffect(() => {
        if (isOpen && editedStep?.type === 'activityLink' && allCourses.length === 0) {
            const fetchCourses = async () => {
                try {
                    const coursesSnapshot = await getDocs(query(collection(db, "courses")));
                    const coursesData = await Promise.all(coursesSnapshot.docs.map(async (courseDoc) => {
                        const course = { id: courseDoc.id, ...courseDoc.data() } as Course & { units: (Unit & { topics: Topic[]})[] };
                        const unitsSnapshot = await getDocs(query(collection(db, `courses/${course.id}/units`)));
                        course.units = await Promise.all(unitsSnapshot.docs.map(async (unitDoc) => {
                            const unit = { id: unitDoc.id, ...unitDoc.data() } as Unit & { topics: Topic[] };
                            const topicsSnapshot = await getDocs(query(collection(db, `courses/${course.id}/units/${unit.id}/topics`)));
                            unit.topics = topicsSnapshot.docs.map(doc => ({ id: doc.id, ...doc.data() }) as Topic);
                            return unit;
                        }));
                        return course;
                    }));
                    setAllCourses(coursesData);
                } catch (e) {
                    console.error("Courses fetch error in StepEditorDialog:", e);
                }
            };
            fetchCourses();
        }
    }, [isOpen, editedStep?.type, allCourses.length]);

    useEffect(() => {
        if (isOpen && step) {
            const initial = getInitialFormData(step);
            setEditedStep(initial);
            setInitialData(initial ? JSON.parse(JSON.stringify(initial)) : {});
        } else if (!isOpen) {
            setEditedStep(null);
        }
    }, [step, isOpen]);

    const isDirty = !isEqual(initialData, editedStep);

    const handleValueChange = (field: string, value: any) => {
        setEditedStep(prev => {
            if (!prev) return null;
            return {
                ...prev,
                [field]: value
            };
        });
    };
    const handleFieldChange = handleValueChange;

    const handleArrayChange = (arrayField: string, index: number, subField: string | null, value: any) => {
        setEditedStep(prev => {
            if (!prev) return null;
            const currentArray = (prev as any)[arrayField] ? [...(prev as any)[arrayField]] : [];
            if (subField) {
                currentArray[index] = { ...currentArray[index], [subField]: value };
            } else {
                currentArray[index] = value;
            }
            return {
                ...prev,
                [arrayField]: currentArray
            };
        });
    };

    const addToArray = (arrayField: string) => {
        setEditedStep(prev => {
            if (!prev) return null;
            const currentArray = (prev as any)[arrayField] ? [...(prev as any)[arrayField]] : [];
            const newItemId = `item-${Date.now()}-${Math.random()}`;

            let newItem: any;
            if (arrayField === 'items' && prev.type === 'conceptExplanation') {
                newItem = { concept: 'Yeni Kavram', definition: 'Yeni Tanım' };
            } else if (arrayField === 'items' && prev.type === 'accordion') {
                newItem = { id: newItemId, title: 'Yeni Başlık', content: 'Yeni İçerik' };
            } else if (arrayField === 'items' && prev.type === 'objectiveList') {
                newItem = 'Yeni Öğrenme Hedefi...';
            } else if (arrayField === 'cards' && prev.type === 'flashcard') {
                newItem = { term: 'Yeni Terim', definition: 'Yeni Tanım' };
            } else if (arrayField === 'cards' && (prev.type === 'anagramGame' || prev.type === 'anagramFlashcard')) {
                newItem = { definition: 'İpucu / Tanım', scrambledWord: 'KAVRAM', correctAnswer: 'KAVRAM' };
            } else if (arrayField === 'questions' && prev.type === 'trueFalseList') {
                newItem = { statement: 'Yeni İfade...', isTrue: true };
            } else {
                newItem = '';
            }

            return {
                ...prev,
                [arrayField]: [...currentArray, newItem]
            };
        });
    };

    const removeFromArray = (arrayField: string, indexToRemove: number) => {
        setEditedStep(prev => {
            if (!prev) return null;
            const currentArray = (prev as any)[arrayField] ? [...(prev as any)[arrayField]] : [];
            return {
                ...prev,
                [arrayField]: currentArray.filter((_: any, idx: number) => idx !== indexToRemove)
            };
        });
    };

    const handleSubmit = () => {
        if (editedStep) {
            onSave(editedStep);
        }
    };

    const libraryConfig = useMemo(() => {
        if (!editedStep) return null;
        switch (editedStep.type) {
            case 'flashcard': return { enabled: true, filter: ['definition'], multiSelect: true, stepType: 'flashcard' as const };
            case 'anagramFlashcard': return { enabled: true, filter: ['definition'], multiSelect: true, stepType: 'anagramFlashcard' as const };
            case 'anagramGame': return { enabled: true, filter: ['definition'], multiSelect: true, stepType: 'anagramGame' as const };
            case 'sentenceScramble': return { enabled: true, filter: ['sentence'], multiSelect: true, stepType: 'sentenceScramble' as const };
            case 'conceptExplanation': return { enabled: true, filter: ['definition'], multiSelect: true, stepType: 'keyConcepts' as const };
            case 'matching':
            case 'conceptMatching': return { enabled: true, filter: ['definition'], multiSelect: true, stepType: 'keyConcepts' as const };
            default: return { enabled: false, filter: [], multiSelect: false, stepType: 'content' as const };
        }
    }, [editedStep]);

    const handleAutoLoadMatchingFromTopic = async () => {
        const topicId = context?.topicId;
        if (!topicId) {
            toast({ title: "Konu Seçilmedi", description: "Bu konunun ID bilgisi bulunamadı.", variant: "destructive" });
            return;
        }
        try {
            const res = await fetch(`/curriculum/activity-items/${topicId}.json?v=${Date.now()}`);
            if (!res.ok) {
                toast({ title: "Veri Bulunamadı", description: "Bu konuya ait etkinlik veritabanında kavram bulunamadı.", variant: "destructive" });
                return;
            }
            const data = await res.json();
            const loadedPairs: { concept: string; definition: string }[] = [];
            
            if (Array.isArray(data)) {
                data.forEach((item: any) => {
                    const concept = item.content?.term || item.content?.text || item.concept || item.term || item.title;
                    const definition = item.content?.definition || item.definition || '';
                    if (concept && definition) {
                        loadedPairs.push({ concept: String(concept).trim(), definition: String(definition).trim() });
                    }
                });
            }
            
            if (loadedPairs.length > 0) {
                setEditedStep(prev => prev ? ({ ...prev, pairs: loadedPairs } as any) : prev);
                toast({ title: "Kavramlar Yüklendi!", description: `Veri bankasından ${loadedPairs.length} kavram-tanım çifti başarıyla aktarıldı.` });
            } else {
                toast({ title: "Kavram Bulunamadı", description: "Bu konuda henüz kayıtlı kavram tanımı bulunmuyor.", variant: "destructive" });
            }
        } catch (err: any) {
            console.error("Auto load matching pairs failed:", err);
            toast({ title: "Hata", description: "Veriler yüklenirken hata oluştu.", variant: "destructive" });
        }
    };

    const handleSelectFromLibrary = (items: (ActivityItem | Question | ImageAsset)[], stepType: any) => {
        if (!editedStep || items.length === 0) return;

        if (stepType === 'flashcard') {
            const newCards = items.map(item => ({ 
                term: (item as ActivityItem).content?.term || (item as any).title || '', 
                definition: (item as ActivityItem).content?.definition || (item as any).definition || ''
            }));
            setEditedStep(prev => ({ ...(prev as any), cards: newCards } as FlashcardStep));
        } else if (stepType === 'anagramGame' || stepType === 'anagramFlashcard') {
            const newCards = items.map(item => {
                const term = (item as ActivityItem).content?.term || (item as ActivityItem).content?.text || '';
                const cleanWord = cleanForAnagram(term);
                return {
                    definition: (item as ActivityItem).content?.definition || `Bu kelime: "${term}"`,
                    correctAnswer: cleanWord,
                    scrambledWord: cleanWord.replace(/\s/g, '').split('').sort(() => Math.random() - 0.5).join('').toLocaleUpperCase('tr-TR'),
                };
            });
            setEditedStep(prev => ({ ...(prev as any), cards: newCards }));
        } else if (stepType === 'sentenceScramble') {
            const newSentence = (items[0] as ActivityItem)?.content?.text || '';
            const shuffleSentence = (s: string) => s.split(' ').sort(() => Math.random() - 0.5).join(' ');
            setEditedStep(prev => ({
                ...(prev as any),
                correctSentence: newSentence,
                scrambledSentence: shuffleSentence(newSentence),
            } as SentenceScrambleStep));
        } else if (stepType === 'keyConcepts') {
            if (editedStep.type === 'matching' || (editedStep as any).type === 'conceptMatching') {
                const newPairs = items.map(item => ({
                    concept: (item as ActivityItem).content?.term || (item as ActivityItem).content?.text || (item as any).concept || (item as any).title || 'Kavram',
                    definition: (item as ActivityItem).content?.definition || (item as any).definition || ''
                }));
                setEditedStep(prev => ({ ...(prev as any), pairs: newPairs } as any));
            } else {
                const newItems = items.map(item => ({
                    concept: (item as ActivityItem).content?.term || (item as ActivityItem).content?.text || 'Kavram',
                    definition: (item as ActivityItem).content?.definition || ''
                }));
                setEditedStep(prev => ({ ...(prev as any), items: newItems } as ConceptExplanationStep));
            }
        }
        setIsLibraryOpen(false);
    };

    if (!isOpen || !editedStep) return null;

    const selectedCourseData = allCourses.find(c => c.id === (editedStep as any).courseId);
    const selectedUnitData = selectedCourseData?.units.find(u => u.id === (editedStep as any).unitId);

    const parseContentSentences = (html: string): string[] => {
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

    const updateContentSentences = (newSentences: string[]) => {
        const html = `<ul>${newSentences.map(s => `<li>${s.replace(/^<li>|<\/li>$/g, '')}</li>`).join('')}</ul>`;
        handleValueChange('content', html);
    };

    const renderEditorFields = () => {
        switch (editedStep.type) {
            case 'content': {
                const currentContent = (editedStep as any).content || '';
                const sentences = parseContentSentences(currentContent);

                const moveSentence = (index: number, direction: 'up' | 'down') => {
                    const newIndex = direction === 'up' ? index - 1 : index + 1;
                    if (newIndex < 0 || newIndex >= sentences.length) return;
                    const updated = [...sentences];
                    const temp = updated[index];
                    updated[index] = updated[newIndex];
                    updated[newIndex] = temp;
                    updateContentSentences(updated);
                };

                return (
                    <div className="space-y-4">
                        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 p-4 rounded-2xl bg-slate-900/90 border border-white/10 shadow-sm">
                            <div>
                                <div className="flex items-center gap-2.5 mb-1">
                                    <Label className="text-sm font-black text-white">
                                        {contentViewMode === 'list' ? '✨ Cümle & Madde Listesi (Sunum Akışı)' : '📝 Serbest HTML / Kod Modu'}
                                    </Label>
                                    {contentViewMode === 'list' && (
                                        <span className="text-[11px] font-black text-indigo-300 bg-indigo-950/60 border border-indigo-500/30 px-2.5 py-0.5 rounded-full">
                                            {sentences.length} Cümle
                                        </span>
                                    )}
                                </div>
                                <p className="text-xs text-slate-400">
                                    {contentViewMode === 'list' 
                                        ? 'Cümleler sunumda "Devam Et" butonuna basıldıkça sırayla ekrana gelecektir. Buradan kolayca düzenleyebilirsiniz.' 
                                        : 'Özel HTML veya zengin metin düzenleme.'}
                                </p>
                            </div>
                            <div className="flex items-center gap-2 self-end sm:self-auto flex-wrap">
                                {contentViewMode === 'list' && (
                                    <Button 
                                        type="button"
                                        size="sm" 
                                        onClick={() => {
                                            const updated = [...sentences, 'Yeni açıklama cümlesi...'];
                                            updateContentSentences(updated);
                                        }} 
                                        className="bg-indigo-600 hover:bg-indigo-500 text-white font-black text-xs rounded-xl h-9 px-4 shadow-md shadow-indigo-950/50"
                                    >
                                        <PlusCircle className="mr-1.5 h-4 w-4" /> Cümle Ekle
                                    </Button>
                                )}
                                <Button
                                    type="button"
                                    variant="outline"
                                    size="sm"
                                    onClick={() => setContentViewMode(contentViewMode === 'list' ? 'raw' : 'list')}
                                    className="border-white/10 text-xs text-slate-300 hover:text-white rounded-xl h-9 px-3 bg-slate-950"
                                >
                                    {contentViewMode === 'list' ? '📝 Kod / HTML Modu' : '✨ Görsel Cümle Modu'}
                                </Button>
                            </div>
                        </div>

                        {contentViewMode === 'list' ? (
                            <div className="space-y-3 pb-6">
                                {sentences.length > 0 ? (
                                    <>
                                        {sentences.map((sentence, idx) => (
                                            <div key={`sentence-${idx}`} className="flex items-start gap-3 p-4 rounded-2xl bg-slate-900/80 border border-white/10 hover:border-indigo-500/50 transition-all shadow-sm">
                                                <div className="flex flex-col items-center gap-1 mt-0.5">
                                                    <span className="w-8 h-8 rounded-xl bg-indigo-500/20 text-indigo-300 font-black text-xs flex items-center justify-center border border-indigo-500/30">
                                                        {idx + 1}
                                                    </span>
                                                    <div className="flex flex-col gap-0.5">
                                                        <Button
                                                            type="button"
                                                            variant="ghost"
                                                            size="icon"
                                                            disabled={idx === 0}
                                                            onClick={() => moveSentence(idx, 'up')}
                                                            className="h-6 w-6 text-slate-400 hover:text-white disabled:opacity-20 p-0"
                                                            title="Yukarı Taşı"
                                                        >
                                                            <ChevronUp className="h-3.5 w-3.5" />
                                                        </Button>
                                                        <Button
                                                            type="button"
                                                            variant="ghost"
                                                            size="icon"
                                                            disabled={idx === sentences.length - 1}
                                                            onClick={() => moveSentence(idx, 'down')}
                                                            className="h-6 w-6 text-slate-400 hover:text-white disabled:opacity-20 p-0"
                                                            title="Aşağı Taşı"
                                                        >
                                                            <ChevronDown className="h-3.5 w-3.5" />
                                                        </Button>
                                                    </div>
                                                </div>
                                                <Textarea
                                                    value={sentence}
                                                    onChange={(e) => {
                                                        const updated = [...sentences];
                                                        updated[idx] = e.target.value;
                                                        updateContentSentences(updated);
                                                    }}
                                                    rows={3}
                                                    className="bg-slate-950/90 border-white/10 text-white text-sm leading-relaxed rounded-xl flex-1 focus:border-indigo-500 min-h-[72px]"
                                                    placeholder={`${idx + 1}. cümle açıklamasını buraya yazın...`}
                                                />
                                                <Button 
                                                    type="button"
                                                    variant="ghost" 
                                                    size="icon" 
                                                    onClick={() => {
                                                        const updated = sentences.filter((_, sIdx) => sIdx !== idx);
                                                        updateContentSentences(updated);
                                                    }} 
                                                    className="text-slate-500 hover:text-rose-400 hover:bg-rose-500/10 h-9 w-9 rounded-xl mt-1 flex-shrink-0"
                                                    title="Cümleyi Sil"
                                                >
                                                    <Trash2 className="h-4 w-4" />
                                                </Button>
                                            </div>
                                        ))}

                                        {/* Alt Cümle Ekle Butonu */}
                                        <div className="pt-2 flex justify-center">
                                            <Button 
                                                type="button"
                                                size="sm" 
                                                onClick={() => {
                                                    const updated = [...sentences, 'Yeni açıklama cümlesi...'];
                                                    updateContentSentences(updated);
                                                }} 
                                                className="w-full bg-slate-900/90 hover:bg-indigo-600/30 border border-dashed border-indigo-500/40 text-indigo-300 hover:text-white font-bold text-xs rounded-2xl h-12 transition-all"
                                            >
                                                <PlusCircle className="mr-2 h-4 w-4" /> + Listenin Sonuna Yeni Cümle Ekle
                                            </Button>
                                        </div>
                                    </>
                                ) : (
                                    <div className="text-center py-12 border-2 border-dashed border-white/10 rounded-3xl bg-slate-900/40 p-6">
                                        <p className="text-sm text-slate-400 mb-4">Bu adım altında henüz cümle bulunmuyor.</p>
                                        <Button 
                                            type="button"
                                            onClick={() => updateContentSentences(['İlk açıklama cümlesi...'])}
                                            className="bg-indigo-600 hover:bg-indigo-500 text-white text-xs font-bold rounded-xl h-10 px-5"
                                        >
                                            <PlusCircle className="mr-2 h-4 w-4" /> İlk Cümleyi Ekle
                                        </Button>
                                    </div>
                                )}
                            </div>
                        ) : (
                            <div className="space-y-3">
                                <div className="flex items-center justify-between">
                                    <Label className="text-xs font-bold text-slate-400">Ham HTML Düzenleme & Önizleme</Label>
                                    <button
                                        type="button"
                                        onClick={() => setIsHtmlPreviewActive(v => !v)}
                                        className={cn(
                                            "flex items-center gap-1.5 px-2.5 py-1 rounded-lg text-xs font-bold border transition-all cursor-pointer",
                                            isHtmlPreviewActive
                                                ? "bg-indigo-600/30 border-indigo-500/50 text-indigo-300"
                                                : "bg-white/5 border-white/10 text-slate-400 hover:text-white"
                                        )}
                                    >
                                        <Eye className="h-3.5 w-3.5" />
                                        {isHtmlPreviewActive ? "Canlı Önizleme Açık" : "Önizlemeyi Aç"}
                                    </button>
                                </div>
                                <div className={cn("rounded-2xl border border-white/10 overflow-hidden bg-slate-950/80 flex", isHtmlPreviewActive ? "divide-x divide-white/10" : "")}>
                                    <div className={cn("flex flex-col", isHtmlPreviewActive ? "w-1/2" : "w-full")}>
                                        <div className="px-3 py-1.5 bg-slate-900/60 border-b border-white/5">
                                            <span className="text-[10px] font-mono text-slate-400">HTML Kodu</span>
                                        </div>
                                        <Textarea 
                                            value={currentContent} 
                                            onChange={(e) => handleValueChange('content', e.target.value)} 
                                            className="min-h-[340px] h-[340px] bg-slate-950 border-0 text-white font-mono text-xs leading-relaxed p-4 resize-none focus-visible:ring-0 rounded-none" 
                                            placeholder="Metin içeriğinizi buraya girin. HTML etiketlerini (<p>, <strong>, <ul>, <li> vb.) destekler."
                                        />
                                    </div>
                                    {isHtmlPreviewActive && (
                                        <div className="w-1/2 flex flex-col bg-slate-900/30">
                                            <div className="px-3 py-1.5 bg-slate-900/60 border-b border-white/5 flex items-center gap-2">
                                                <span className="text-[10px] font-mono text-slate-400">Canlı Görünüm</span>
                                                <div className="h-1.5 w-1.5 rounded-full bg-emerald-400 animate-pulse" />
                                            </div>
                                            <div className="p-4 bg-slate-950/60 text-slate-200 overflow-y-auto max-h-[340px] h-[340px] text-sm leading-relaxed">
                                                <div 
                                                    className="prose prose-invert max-w-none text-slate-200"
                                                    dangerouslySetInnerHTML={{ __html: currentContent || '<p class="text-slate-500 italic">HTML yazdıkça önizleme burada görünür...</p>' }} 
                                                />
                                            </div>
                                        </div>
                                    )}
                                </div>
                            </div>
                        )}
                    </div>
                );
            }

            case 'topicOutline': {
                const outlineStep = editedStep as TopicOutlineStep;
                const items = (outlineStep.items || []) as TopicOutlineItem[];

                const handleAddItem = () => {
                    const nextNum = items.length + 1;
                    const newItems = [...items, { number: nextNum, title: `${nextNum}. Yeni Başlık` }];
                    handleValueChange('items', newItems);
                };

                const handleRemoveItem = (index: number) => {
                    const newItems = items.filter((_, i) => i !== index);
                    const reindexed = newItems.map((item, idx) => ({
                        ...(typeof item === 'string' ? { title: item } : item),
                        number: idx + 1
                    }));
                    handleValueChange('items', reindexed);
                };

                const handleUpdateItem = (index: number, field: keyof TopicOutlineItem, val: any) => {
                    const newItems = [...items];
                    const current = typeof newItems[index] === 'string' ? { title: newItems[index] as unknown as string, number: index + 1 } : { ...newItems[index] };
                    newItems[index] = { ...current, [field]: val };
                    handleValueChange('items', newItems);
                };

                return (
                    <div className="space-y-5">
                        <div className="space-y-2">
                            <Label className="text-xs font-bold text-blue-400 uppercase tracking-wider">
                                📑 Sunum Başlığı
                            </Label>
                            <Input
                                value={outlineStep.title || ''}
                                onChange={(e) => handleValueChange('title', e.target.value)}
                                className="bg-slate-950 border-white/10 text-white font-semibold"
                                placeholder="Örn: 📑 Konu Başlıkları"
                            />
                        </div>

                        <div className="space-y-2">
                            <Label className="text-xs font-bold text-slate-300 uppercase tracking-wider">
                                ℹ️ Açıklama / Yönerge (İsteğe Bağlı)
                            </Label>
                            <Input
                                value={outlineStep.description || ''}
                                onChange={(e) => handleValueChange('description', e.target.value)}
                                className="bg-slate-950 border-white/10 text-white text-sm"
                                placeholder="Örn: Bu derste öğreneceğimiz ana başlıklar (Başlıklara tıklayarak doğrudan o slayta geçebilirsiniz)"
                            />
                        </div>

                        <div className="space-y-3 pt-2">
                            <div className="flex items-center justify-between">
                                <Label className="text-xs font-bold text-blue-300 uppercase tracking-wider flex items-center gap-1.5">
                                    <Layers className="w-4 h-4 text-blue-400" /> Başlık Kartları ({items.length})
                                </Label>
                                <Button
                                    type="button"
                                    onClick={handleAddItem}
                                    size="sm"
                                    className="bg-blue-600 hover:bg-blue-500 text-white text-xs h-7 gap-1"
                                >
                                    <PlusCircle className="w-3.5 h-3.5" /> Yeni Kart Ekle
                                </Button>
                            </div>

                            <div className="space-y-2.5 max-h-[360px] overflow-y-auto pr-1">
                                {items.map((item, idx) => {
                                    const title = typeof item === 'string' ? item : item.title;
                                    const itemNum = (typeof item === 'object' && item.number) ? item.number : idx + 1;
                                    return (
                                        <div 
                                            key={idx} 
                                            className="flex items-center gap-2 p-2.5 rounded-xl border border-white/10 bg-slate-900/60"
                                        >
                                            <div className="w-9 h-9 rounded-lg bg-blue-500/20 border border-blue-500/30 flex items-center justify-center text-blue-400 font-black text-sm shrink-0">
                                                {itemNum}
                                            </div>
                                            <Input
                                                value={title}
                                                onChange={(e) => handleUpdateItem(idx, 'title', e.target.value)}
                                                className="flex-1 bg-slate-950 border-white/10 text-white font-medium text-sm h-9"
                                                placeholder="Başlık metni..."
                                            />
                                            <Button
                                                type="button"
                                                onClick={() => handleRemoveItem(idx)}
                                                variant="ghost"
                                                size="icon"
                                                className="text-slate-400 hover:text-red-400 hover:bg-red-500/10 h-8 w-8 shrink-0"
                                                disabled={items.length <= 1}
                                            >
                                                <Trash2 className="w-4 h-4" />
                                            </Button>
                                        </div>
                                    );
                                })}
                            </div>
                        </div>
                    </div>
                );
            }

            case 'hookQuestion': {
                const hookStep = editedStep as HookQuestionStep;
                return (
                    <div className="space-y-4">
                        <div className="space-y-2">
                            <Label className="text-xs font-bold text-amber-400 uppercase tracking-wider">
                                🏷️ Üst Rozet / Etiket Metni
                            </Label>
                            <Input 
                                value={hookStep.tag || ''} 
                                onChange={(e) => handleValueChange('tag', e.target.value)} 
                                className="bg-slate-950 border-white/10 text-white font-semibold" 
                                placeholder="Örn: 🤔 Derse Başlarken: Bir Düşünelim!"
                            />
                        </div>

                        <div className="space-y-2">
                            <Label className="text-xs font-bold text-slate-300 uppercase tracking-wider">
                                ❓ Dikkat Çekici Giriş Sorusu Metni *
                            </Label>
                            <Textarea 
                                value={hookStep.question || ''} 
                                onChange={(e) => handleValueChange('question', e.target.value)} 
                                className="min-h-[100px] bg-slate-950 border-white/10 text-white font-bold text-base leading-relaxed rounded-2xl p-4" 
                                placeholder="Örn: Eğer dünyada adalet ve dürüstlük tamamen yok olsaydı, insanlar güvenle bir gün bile yaşayabilir miydi?"
                            />
                        </div>

                        <div className="space-y-2">
                            <Label className="text-xs font-bold text-amber-300 uppercase tracking-wider">
                                💡 Düşünme & Tartışma İpucu (Thought Starter)
                            </Label>
                            <Textarea 
                                value={hookStep.thoughtStarter || ''} 
                                onChange={(e) => handleValueChange('thoughtStarter', e.target.value)} 
                                className="min-h-[80px] bg-slate-950 border-amber-500/20 text-amber-100 text-sm leading-relaxed rounded-2xl p-4" 
                                placeholder="Örn: Arkadaşlarınızla tartışın: Günlük hayatınızda adaletin ne kadar vazgeçilmez olduğunu gösteren bir örnek verebilir misiniz?"
                            />
                        </div>
                    </div>
                );
            }

            case 'notebookNote': {
                const noteStep = editedStep as NotebookNoteStep;
                return (
                    <div className="space-y-4">
                        <div className="grid grid-cols-1 md:grid-cols-3 gap-3">
                            <div className="md:col-span-2 space-y-1.5">
                                <Label className="text-xs font-bold text-emerald-400 uppercase tracking-wider">
                                    📝 Defter Başlığı
                                </Label>
                                <Input
                                    value={noteStep.noteTitle || ''}
                                    onChange={(e) => handleValueChange('noteTitle', e.target.value)}
                                    className="bg-slate-950 border-white/10 text-white font-semibold"
                                    placeholder="Örn: Dersin En Önemli Özet Notları"
                                />
                            </div>
                            <div className="space-y-1.5">
                                <Label className="text-xs font-bold text-slate-300 uppercase tracking-wider">
                                    ⏳ Süre (Dakika)
                                </Label>
                                <Input
                                    type="number"
                                    min={1}
                                    max={15}
                                    value={noteStep.suggestedMinutes || 3}
                                    onChange={(e) => handleValueChange('suggestedMinutes', Number(e.target.value))}
                                    className="bg-slate-950 border-white/10 text-white font-semibold"
                                />
                            </div>
                        </div>

                        <div className="space-y-3">
                            <div className="flex items-center justify-between">
                                <Label className="text-xs font-bold text-slate-300 uppercase tracking-wider">
                                    ✏️ Deftere Yazılacak Maddeler (Özetler)
                                </Label>
                                <div className="flex items-center gap-2">
                                    {context?.topicId && (
                                        <Button 
                                            size="sm" 
                                            type="button"
                                            onClick={handleAutoLoadNotebookFromTopic}
                                            disabled={isLoadingTopicNotes}
                                            className="bg-violet-600 hover:bg-violet-500 text-white font-bold text-xs"
                                        >
                                            {isLoadingTopicNotes ? <Loader2 className="mr-1.5 h-3.5 w-3.5 animate-spin" /> : <BookOpen className="mr-1.5 h-3.5 w-3.5" />}
                                            Veri Bankasından Yükle
                                        </Button>
                                    )}
                                    <Button size="sm" type="button" onClick={() => addToArray('notes')} className="bg-emerald-600 hover:bg-emerald-500 text-white font-bold text-xs">
                                        <PlusCircle className="mr-1.5 h-3.5 w-3.5" /> Madde Ekle
                                    </Button>
                                </div>
                            </div>
                            {(noteStep.notes || []).map((item, index) => (
                                <div key={`note-${index}`} className="flex items-center gap-2 p-2 rounded-xl bg-slate-900 border border-white/10">
                                    <span className="w-6 text-center text-xs font-mono font-bold text-emerald-400">{index + 1}.</span>
                                    <Input
                                        value={item}
                                        onChange={e => handleArrayChange('notes', index, null, e.target.value)}
                                        className="bg-slate-950 border-white/10 flex-1"
                                        placeholder="Örn: İslam dininde adalet her şeyin temelidir."
                                    />
                                    <Button variant="ghost" size="icon" onClick={() => removeFromArray('notes', index)} className="text-slate-400 hover:text-rose-400">
                                        <Trash2 className="h-4 w-4" />
                                    </Button>
                                </div>
                            ))}
                        </div>

                        {/* Kavram & Tanımlar Bölümü (Varsa) */}
                        <div className="space-y-3 pt-2 border-t border-white/10">
                            <div className="flex items-center justify-between">
                                <Label className="text-xs font-bold text-cyan-300 uppercase tracking-wider">
                                    📖 Kavramlar & Tanımlar ({noteStep.conceptDefinitions?.length || 0})
                                </Label>
                                <Button 
                                    size="sm" 
                                    onClick={() => {
                                        setEditedStep(prev => ({
                                            ...(prev as any),
                                            conceptDefinitions: [...((prev as any)?.conceptDefinitions || []), { concept: 'Yeni Kavram', definition: 'Tanımı...' }]
                                        }));
                                    }} 
                                    className="bg-cyan-600 hover:bg-cyan-500 text-white font-bold text-xs"
                                >
                                    <PlusCircle className="mr-1.5 h-3.5 w-3.5" /> Kavram Ekle
                                </Button>
                            </div>
                            {(noteStep.conceptDefinitions || []).map((item, index) => (
                                <div key={`cd-${index}`} className="p-3 rounded-2xl bg-slate-900 border border-white/10 space-y-2">
                                    <div className="flex items-center gap-2">
                                        <span className="px-2 py-0.5 rounded-lg bg-cyan-500/20 text-cyan-300 font-bold text-xs">
                                            #{index + 1}
                                        </span>
                                        <Input
                                            value={item.concept}
                                            onChange={e => handleArrayChange('conceptDefinitions', index, 'concept', e.target.value)}
                                            className="bg-slate-950 border-white/10 font-bold text-sm text-cyan-200 flex-1"
                                            placeholder="Kavram Adı"
                                        />
                                        <Button variant="ghost" size="icon" onClick={() => removeFromArray('conceptDefinitions', index)} className="text-slate-400 hover:text-rose-400">
                                            <Trash2 className="h-4 w-4" />
                                        </Button>
                                    </div>
                                    <Textarea
                                        value={item.definition}
                                        onChange={e => handleArrayChange('conceptDefinitions', index, 'definition', e.target.value)}
                                        className="bg-slate-950 border-white/10 text-xs min-h-[50px]"
                                        placeholder="Kavramın açıklaması..."
                                    />
                                </div>
                            ))}
                        </div>
                    </div>
                );
            }

            case 'processFlow': {
                const flowStep = editedStep as ProcessFlowStep;
                return (
                    <div className="space-y-4">
                        <div className="flex items-center justify-between">
                            <Label className="text-xs font-bold text-blue-400 uppercase tracking-wider">
                                🪜 Yol Haritası / Süreç Aşamaları
                            </Label>
                            <Button
                                size="sm"
                                onClick={() => {
                                    const nextNum = (flowStep.steps || []).length + 1;
                                    setEditedStep(prev => ({
                                        ...(prev as any),
                                        steps: [...((prev as any)?.steps || []), { stepNumber: nextNum, title: `${nextNum}. Aşama`, description: 'Açıklama...' }]
                                    }));
                                }}
                                className="bg-blue-600 hover:bg-blue-500 text-white font-bold text-xs"
                            >
                                <PlusCircle className="mr-1.5 h-3.5 w-3.5" /> Aşama Ekle
                            </Button>
                        </div>
                        <div className="space-y-3">
                            {(flowStep.steps || []).map((st, index) => (
                                <div key={`step-${index}`} className="p-3.5 rounded-2xl bg-slate-900 border border-white/10 space-y-2">
                                    <div className="flex items-center justify-between gap-2">
                                        <span className="px-2.5 py-0.5 rounded-lg bg-blue-500/20 text-blue-400 font-black text-xs">
                                            Adım {index + 1}
                                        </span>
                                        <Input
                                            value={st.title}
                                            onChange={e => handleArrayChange('steps', index, 'title', e.target.value)}
                                            className="bg-slate-950 border-white/10 flex-1 font-bold text-sm"
                                            placeholder="Aşama Başlığı"
                                        />
                                        <Button variant="ghost" size="icon" onClick={() => removeFromArray('steps', index)} className="text-slate-400 hover:text-rose-400">
                                            <Trash2 className="h-4 w-4" />
                                        </Button>
                                    </div>
                                    <Textarea
                                        value={st.description}
                                        onChange={e => handleArrayChange('steps', index, 'description', e.target.value)}
                                        className="bg-slate-950 border-white/10 text-xs min-h-[60px]"
                                        placeholder="Bu aşamanın detaylı açıklaması..."
                                    />
                                </div>
                            ))}
                        </div>
                    </div>
                );
            }

            case 'conceptMatrix': {
                const matStep = editedStep as ConceptMatrixStep;
                return (
                    <div className="space-y-4">
                        <div className="space-y-1.5">
                            <Label className="text-xs font-bold text-purple-400 uppercase tracking-wider">
                                🔲 İncelenen Konu Başlığı (Opsiyonel)
                            </Label>
                            <Input
                                value={matStep.topicName || ''}
                                onChange={(e) => handleValueChange('topicName', e.target.value)}
                                className="bg-slate-950 border-white/10 text-white font-semibold"
                                placeholder="Örn: Namaz İbadeti"
                            />
                        </div>

                        <Label className="text-xs font-bold text-slate-300 uppercase tracking-wider block">
                            4 Boyutun Açıklamaları
                        </Label>

                        <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
                            {(matStep.quadrants || []).map((quad, index) => (
                                <div key={`quad-${index}`} className="p-3.5 rounded-2xl bg-slate-900 border border-white/10 space-y-2">
                                    <Input
                                        value={quad.label}
                                        onChange={e => handleArrayChange('quadrants', index, 'label', e.target.value)}
                                        className="bg-slate-950 border-white/10 font-black text-xs text-purple-300"
                                        placeholder="Boyut Etiketi (Örn: 1. Nedir?)"
                                    />
                                    <Textarea
                                        value={quad.content}
                                        onChange={e => handleArrayChange('quadrants', index, 'content', e.target.value)}
                                        className="bg-slate-950 border-white/10 text-xs min-h-[80px]"
                                        placeholder="Bu boyutun açıklaması..."
                                    />
                                </div>
                            ))}
                        </div>
                    </div>
                );
            }

            case 'categoryTable': {
                const catStep = editedStep as CategoryTableStep;
                const colorOptions = [
                    { value: 'emerald', label: '🟢 Zümrüt Yeşili (Farz vb.)' },
                    { value: 'amber', label: '🟡 Kehribar Sarısı (Vacip vb.)' },
                    { value: 'indigo', label: '🔵 İndigo Mavisi (Sünnet vb.)' },
                    { value: 'rose', label: '🔴 Gül Pembesi / Kırmızı' },
                    { value: 'cyan', label: '🩵 Turkuaz / Camgöbeği' },
                    { value: 'fuchsia', label: '🟣 Fuşya / Mor' },
                ];

                return (
                    <div className="space-y-4">
                        <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
                            <div className="space-y-1.5">
                                <Label className="text-xs font-bold text-emerald-400 uppercase tracking-wider">
                                    📊 Tablo / Sınıflandırma Başlığı
                                </Label>
                                <Input
                                    value={catStep.tableTitle || ''}
                                    onChange={(e) => handleValueChange('tableTitle', e.target.value)}
                                    className="bg-slate-950 border-white/10 text-white font-semibold"
                                    placeholder="Örn: Hükümlerine Göre Namazlar"
                                />
                            </div>
                            <div className="space-y-1.5">
                                <Label className="text-xs font-bold text-slate-300 uppercase tracking-wider">
                                    📝 Kısa Açıklama (Opsiyonel)
                                </Label>
                                <Input
                                    value={catStep.description || ''}
                                    onChange={(e) => handleValueChange('description', e.target.value)}
                                    className="bg-slate-950 border-white/10 text-white font-semibold"
                                    placeholder="Örn: Namazlar farz, vacip ve sünnet olarak 3 gruba ayrılır."
                                />
                            </div>
                        </div>

                        {/* Kategoriler (Sütunlar) */}
                        <div className="space-y-4">
                            <div className="flex items-center justify-between">
                                <Label className="text-xs font-bold text-slate-300 uppercase tracking-wider">
                                    🏷️ Kategori Sütunları ({catStep.categories?.length || 0})
                                </Label>
                                <Button
                                    size="sm"
                                    onClick={() => {
                                        const newCol: CategoryTableColumn = {
                                            name: `Yeni Kategori ${(catStep.categories || []).length + 1}`,
                                            badge: 'Hüküm',
                                            color: ['emerald', 'amber', 'indigo', 'rose', 'cyan', 'fuchsia'][(catStep.categories || []).length % 6],
                                            items: ['Örnek madde 1', 'Örnek madde 2']
                                        };
                                        setEditedStep(prev => ({
                                            ...(prev as any),
                                            categories: [...((prev as any)?.categories || []), newCol]
                                        }));
                                    }}
                                    className="bg-emerald-600 hover:bg-emerald-500 text-white font-bold text-xs"
                                >
                                    <PlusCircle className="mr-1.5 h-3.5 w-3.5" /> Kategori Sütunu Ekle
                                </Button>
                            </div>

                            <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-3">
                                {(catStep.categories || []).map((cat, catIdx) => (
                                    <div key={`cat-col-${catIdx}`} className="p-3.5 rounded-2xl bg-slate-900 border-2 border-white/10 flex flex-col justify-between space-y-3">
                                        <div className="space-y-2">
                                            <div className="flex items-center justify-between gap-1.5">
                                                <Input
                                                    value={cat.name}
                                                    onChange={e => {
                                                        const updated = [...(catStep.categories || [])];
                                                        updated[catIdx] = { ...updated[catIdx], name: e.target.value };
                                                        handleValueChange('categories', updated);
                                                    }}
                                                    className="bg-slate-950 border-white/20 font-black text-sm text-white flex-1"
                                                    placeholder="Kategori Adı (Örn: Farz Namazlar)"
                                                />
                                                <Button
                                                    variant="ghost"
                                                    size="icon"
                                                    onClick={() => {
                                                        const updated = (catStep.categories || []).filter((_, i) => i !== catIdx);
                                                        handleValueChange('categories', updated);
                                                    }}
                                                    className="h-8 w-8 text-slate-400 hover:text-rose-400 flex-shrink-0"
                                                >
                                                    <Trash2 className="h-4 w-4" />
                                                </Button>
                                            </div>

                                            <div className="grid grid-cols-2 gap-2">
                                                <Input
                                                    value={cat.badge || ''}
                                                    onChange={e => {
                                                        const updated = [...(catStep.categories || [])];
                                                        updated[catIdx] = { ...updated[catIdx], badge: e.target.value };
                                                        handleValueChange('categories', updated);
                                                    }}
                                                    className="bg-slate-950 border-white/10 text-xs font-bold text-amber-300"
                                                    placeholder="Rozet (Örn: Kesin Emir)"
                                                />

                                                <Select
                                                    value={cat.color || 'emerald'}
                                                    onValueChange={val => {
                                                        const updated = [...(catStep.categories || [])];
                                                        updated[catIdx] = { ...updated[catIdx], color: val };
                                                        handleValueChange('categories', updated);
                                                    }}
                                                >
                                                    <SelectTrigger className="bg-slate-950 border-white/10 text-xs h-9">
                                                        <SelectValue placeholder="Renk" />
                                                    </SelectTrigger>
                                                    <SelectContent className="bg-slate-900 border-white/10 text-white text-xs">
                                                        {colorOptions.map(opt => (
                                                            <SelectItem key={opt.value} value={opt.value}>{opt.label}</SelectItem>
                                                        ))}
                                                    </SelectContent>
                                                </Select>
                                            </div>

                                            {/* Bu Kategorinin Maddeleri */}
                                            <div className="space-y-1.5 pt-2 border-t border-white/10">
                                                <div className="flex items-center justify-between">
                                                    <span className="text-[11px] font-bold text-slate-400">Maddeler ({cat.items?.length || 0})</span>
                                                    <Button
                                                        type="button"
                                                        size="sm"
                                                        variant="ghost"
                                                        onClick={() => {
                                                            const updated = [...(catStep.categories || [])];
                                                            updated[catIdx] = {
                                                                ...updated[catIdx],
                                                                items: [...(updated[catIdx].items || []), 'Yeni Madde...']
                                                            };
                                                            handleValueChange('categories', updated);
                                                        }}
                                                        className="h-6 px-2 text-[10px] text-emerald-400 hover:text-emerald-300 font-bold"
                                                    >
                                                        + Madde Ekle
                                                    </Button>
                                                </div>

                                                {(cat.items || []).map((item, itemIdx) => (
                                                    <div key={`cat-${catIdx}-item-${itemIdx}`} className="flex items-center gap-1.5">
                                                        <span className="text-[10px] font-mono text-slate-500 w-4">{itemIdx + 1}.</span>
                                                        <Input
                                                            value={item}
                                                            onChange={e => {
                                                                const updated = [...(catStep.categories || [])];
                                                                const newItems = [...(updated[catIdx].items || [])];
                                                                newItems[itemIdx] = e.target.value;
                                                                updated[catIdx] = { ...updated[catIdx], items: newItems };
                                                                handleValueChange('categories', updated);
                                                            }}
                                                            className="bg-slate-950 border-white/10 text-xs py-1 h-8 flex-1 text-slate-200"
                                                            placeholder="Madde metni..."
                                                        />
                                                        <Button
                                                            type="button"
                                                            variant="ghost"
                                                            size="icon"
                                                            onClick={() => {
                                                                const updated = [...(catStep.categories || [])];
                                                                updated[catIdx] = {
                                                                    ...updated[catIdx],
                                                                    items: (updated[catIdx].items || []).filter((_, i) => i !== itemIdx)
                                                                };
                                                                handleValueChange('categories', updated);
                                                            }}
                                                            className="h-6 w-6 text-slate-500 hover:text-rose-400 flex-shrink-0"
                                                        >
                                                            <Trash2 className="h-3 w-3" />
                                                        </Button>
                                                    </div>
                                                ))}
                                            </div>
                                        </div>
                                    </div>
                                ))}
                            </div>
                        </div>
                    </div>
                );
            }

            case 'objectiveList':
                return (
                    <div className="space-y-3">
                        <div className="flex items-center justify-between">
                            <Label className="text-sm font-bold text-slate-300">Öğrenme Hedefleri Listesi</Label>
                            <Button size="sm" onClick={() => addToArray('items')} className="bg-yellow-600 hover:bg-yellow-500 text-slate-950 font-bold text-xs">
                                <PlusCircle className="mr-1.5 h-3.5 w-3.5" /> Hedef Ekle
                            </Button>
                        </div>
                        {((editedStep as ObjectiveListStep).items || []).map((item, index) => (
                            <div key={`obj-${index}`} className="flex items-center gap-2 p-2 rounded-xl bg-slate-900 border border-white/10">
                                <span className="w-6 text-center text-xs font-mono font-bold text-yellow-400">{index + 1}.</span>
                                <Input 
                                    value={item} 
                                    onChange={e => handleArrayChange('items', index, null, e.target.value)} 
                                    className="bg-slate-950 border-white/10 flex-1"
                                    placeholder="Örn: Bu derste adaletin önemini kavrar."
                                />
                                <Button variant="ghost" size="icon" onClick={() => removeFromArray('items', index)} className="text-slate-400 hover:text-rose-400">
                                    <Trash2 className="h-4 w-4" />
                                </Button>
                            </div>
                        ))}
                    </div>
                );

            case 'conceptExplanation': {
                const isKeyConceptsOnly = typeof editedStep.title === 'string'
                    ? !/açıklama|tanım/i.test(editedStep.title)
                    : true;
                return (
                    <div className="space-y-3">
                        <div className="flex items-center justify-between">
                            <Label className="text-sm font-bold text-slate-300">
                                {isKeyConceptsOnly ? 'Anahtar Kavram Listesi' : 'Kavram & Tanım Listesi'}
                            </Label>
                            <Button size="sm" onClick={() => addToArray('items')} className="bg-blue-600 hover:bg-blue-500 text-white text-xs font-bold">
                                <PlusCircle className="mr-1.5 h-3.5 w-3.5" /> Kavram Ekle
                            </Button>
                        </div>
                        {((editedStep as ConceptExplanationStep).items || []).map((item: any, index: number) => (
                            <div key={`concept-${index}`} className="p-4 rounded-xl bg-slate-900 border border-white/10 space-y-3">
                                <div className="flex items-center justify-between">
                                    <span className="text-xs font-bold text-blue-400 font-mono">Kavram #{index + 1}</span>
                                    <Button variant="ghost" size="sm" onClick={() => removeFromArray('items', index)} className="text-rose-400 hover:text-rose-300 h-7 text-xs">
                                        <Trash2 className="h-3.5 w-3.5 mr-1" /> Sil
                                    </Button>
                                </div>
                                <Input 
                                    value={item.concept || ''} 
                                    onChange={e => handleArrayChange('items', index, 'concept', e.target.value)} 
                                    placeholder="Kavram / Terim Adı (Örn: Adalet)" 
                                    className="bg-slate-950 border-white/10 font-bold"
                                />
                                {!isKeyConceptsOnly && (
                                    <Textarea 
                                        value={item.definition || ''} 
                                        onChange={e => handleArrayChange('items', index, 'definition', e.target.value)} 
                                        placeholder="Kavramın açıklaması / tanımı..." 
                                        className="bg-slate-950 border-white/10 min-h-[70px] text-sm"
                                    />
                                )}
                            </div>
                        ))}
                    </div>
                );
            }

            case 'flashcard':
                return (
                    <div className="space-y-3">
                        <div className="flex items-center justify-between">
                            <Label className="text-sm font-bold text-slate-300">Bilgi Kartları</Label>
                            <Button size="sm" onClick={() => addToArray('cards')} className="bg-emerald-600 hover:bg-emerald-500 text-white text-xs font-bold">
                                <PlusCircle className="mr-1.5 h-3.5 w-3.5" /> Kart Ekle
                            </Button>
                        </div>
                        {((editedStep as FlashcardStep).cards || []).map((card: any, index: number) => (
                            <div key={`flashcard-${index}`} className="p-4 rounded-xl bg-slate-900 border border-white/10 space-y-3">
                                <div className="flex items-center justify-between">
                                    <span className="text-xs font-bold text-emerald-400 font-mono">Kart #{index + 1}</span>
                                    <Button variant="ghost" size="sm" onClick={() => removeFromArray('cards', index)} className="text-rose-400 hover:text-rose-300 h-7 text-xs">
                                        <Trash2 className="h-3.5 w-3.5 mr-1" /> Sil
                                    </Button>
                                </div>
                                <Input 
                                    value={card.term || ''} 
                                    onChange={e => handleArrayChange('cards', index, 'term', e.target.value)} 
                                    placeholder="Ön Yüz (Terim / Soru)" 
                                    className="bg-slate-950 border-white/10 font-bold"
                                />
                                <Textarea 
                                    value={card.definition || ''} 
                                    onChange={e => handleArrayChange('cards', index, 'definition', e.target.value)} 
                                    placeholder="Arka Yüz (Tanım / Cevap)" 
                                    className="bg-slate-950 border-white/10 min-h-[70px] text-sm"
                                />
                            </div>
                        ))}
                    </div>
                );

            case 'matching':
            case 'conceptMatching':
                return (
                    <div className="space-y-4">
                        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2 p-3 rounded-xl bg-indigo-950/40 border border-indigo-500/30">
                            <div>
                                <Label className="text-sm font-black text-white flex items-center gap-2">
                                    <Shuffle className="w-4 h-4 text-indigo-400" /> Kavram - Tanım Eşleştirme Çiftleri
                                </Label>
                                <p className="text-xs text-slate-400 mt-0.5">
                                    Öğrenciler sunumda sol sütundaki kavramlarla sağ sütundaki tanımları eşleştirecektir.
                                </p>
                            </div>
                            <div className="flex items-center gap-2 flex-wrap">
                                <Button 
                                    type="button" 
                                    size="sm" 
                                    onClick={handleAutoLoadMatchingFromTopic}
                                    className="bg-gradient-to-r from-indigo-600 to-purple-600 hover:from-indigo-500 hover:to-purple-500 text-white text-xs font-black rounded-lg shadow-md shadow-indigo-950/40"
                                >
                                    <Sparkles className="mr-1.5 h-3.5 w-3.5" /> Veri Bankasından Çek
                                </Button>
                                <Button size="sm" onClick={() => addToArray('pairs')} className="bg-indigo-700 hover:bg-indigo-600 text-white text-xs font-bold rounded-lg">
                                    <PlusCircle className="mr-1.5 h-3.5 w-3.5" /> Çift Ekle
                                </Button>
                            </div>
                        </div>

                        {((editedStep as any).pairs || []).map((pair: any, index: number) => (
                            <div key={`matching-${index}`} className="p-4 rounded-xl bg-slate-900 border border-white/10 space-y-3 relative group">
                                <div className="flex items-center justify-between">
                                    <span className="text-xs font-bold text-indigo-400 font-mono flex items-center gap-1.5">
                                        <span className="h-5 w-5 rounded-md bg-indigo-500/20 text-indigo-300 flex items-center justify-center text-[11px] font-black">{index + 1}</span>
                                        Eşleşme Çifti
                                    </span>
                                    <Button variant="ghost" size="sm" onClick={() => removeFromArray('pairs', index)} className="text-rose-400 hover:text-rose-300 hover:bg-rose-500/10 h-7 text-xs">
                                        <Trash2 className="h-3.5 w-3.5 mr-1" /> Sil
                                    </Button>
                                </div>
                                <div className="grid grid-cols-1 md:grid-cols-3 gap-3">
                                    <div className="md:col-span-1">
                                        <Label className="text-[11px] font-bold text-indigo-300 mb-1 block">Kavram / Terim</Label>
                                        <Input 
                                            value={pair.concept || pair.term || ''} 
                                            onChange={e => handleArrayChange('pairs', index, 'concept', e.target.value)} 
                                            placeholder="Örn: İhlas" 
                                            className="bg-slate-950 border-indigo-500/30 text-white font-bold placeholder:text-slate-600"
                                        />
                                    </div>
                                    <div className="md:col-span-2">
                                        <Label className="text-[11px] font-bold text-slate-400 mb-1 block">Tanım / Açıklama</Label>
                                        <Textarea 
                                            value={pair.definition || ''} 
                                            onChange={e => handleArrayChange('pairs', index, 'definition', e.target.value)} 
                                            placeholder="Bu kavramın doğru tanımı..." 
                                            className="bg-slate-950 border-white/10 text-slate-200 min-h-[42px] text-sm"
                                        />
                                    </div>
                                </div>
                            </div>
                        ))}
                    </div>
                );

            case 'trueFalseList': {
                const tfList = (editedStep as TrueFalseListStep).questions || [];

                const handleExtractTrueFalseFromText = async (source: 'previousStep' | 'sourceText' | 'custom') => {
                    let textToUse = '';
                    if (source === 'previousStep') textToUse = context?.previousStepText || '';
                    else if (source === 'sourceText') textToUse = context?.sourceText || '';
                    else if (source === 'custom') textToUse = customTextForQuestions;

                    if (!textToUse.trim()) {
                        toast({
                            title: "Metin Bulunamadı",
                            description: source === 'previousStep' 
                                ? "Önceki adımda kullanılabilecek metin içeriği bulunamadı." 
                                : "Lütfen analiz edilecek bir metin girin.",
                            variant: "destructive"
                        });
                        return;
                    }

                    setIsExtractingQuestions(true);
                    try {
                        const result = await extractTrueFalse({
                            text: textToUse,
                            count: 5,
                            topicTitle: context?.topicTitle
                        });

                        if (result.error || !result.questions || result.questions.length === 0) {
                            toast({
                                title: "İfadeler Üretilemedi",
                                description: result.error || "Metinden Doğru/Yanlış ifadesi üretilemedi.",
                                variant: "destructive"
                            });
                            return;
                        }

                        handleValueChange('questions', result.questions);
                        toast({
                            title: "Doğru/Yanlış Alıştırması Hazırlandı! ✓/✗🎉",
                            description: `Metinden ${result.questions.length} adet dengeli Doğru/Yanlış ifadesi başarıyla oluşturuldu.`
                        });
                        setShowCustomTextInput(false);
                    } catch (err: any) {
                        toast({
                            title: "Hata",
                            description: err?.message || "İşlem sırasında bir sorun oluştu.",
                            variant: "destructive"
                        });
                    } finally {
                        setIsExtractingQuestions(false);
                    }
                };

                return (
                    <div className="space-y-6">
                        {/* ══ METİNDEN DOĞRU / YANLIŞ ÇIKARMA SİHİRBAZI ══ */}
                        <div className="p-4 rounded-2xl bg-gradient-to-r from-purple-950/80 via-indigo-950/70 to-slate-900 border border-purple-500/40 space-y-3.5 shadow-xl">
                            <div className="flex flex-wrap items-center justify-between gap-2">
                                <div className="flex items-center gap-2.5">
                                    <span className="p-2 bg-purple-500/20 rounded-xl text-purple-300 border border-purple-500/30 shadow-inner">
                                        <Sparkles className="w-4 h-4 animate-pulse" />
                                    </span>
                                    <div>
                                        <div className="text-xs font-black text-white flex items-center gap-2">
                                            Slayt / Konu Metninden Doğru - Yanlış İfadeleri Çıkar
                                            <span className="text-[10px] font-bold text-purple-300 bg-purple-950/80 border border-purple-500/40 px-2 py-0.5 rounded-full">
                                                ✓/✗ Etkileşimli Alıştırma
                                            </span>
                                        </div>
                                        <div className="text-[11px] text-slate-400">
                                            Önceki slayttaki veya konudaki metni analiz ederek MEB müfredatına uygun dengeli Doğru / Yanlış önermeleri üretir.
                                        </div>
                                    </div>
                                </div>

                                <Button
                                    type="button"
                                    size="sm"
                                    variant="ghost"
                                    onClick={() => setShowCustomTextInput(!showCustomTextInput)}
                                    className="text-slate-300 hover:text-white hover:bg-white/10 text-xs font-semibold rounded-xl h-8 px-2.5 gap-1 border border-white/10 cursor-pointer"
                                >
                                    <Wand2 className="w-3.5 h-3.5 text-cyan-400" />
                                    <span>Metin Yapıştır</span>
                                </Button>
                            </div>

                            {/* Önceki Adım Metni Varsa Önizleme */}
                            {context?.previousStepText && (
                                <div className="p-2.5 bg-slate-950/70 rounded-xl border border-white/5 text-[11px] text-slate-300 flex items-start gap-2">
                                    <span className="font-bold text-purple-400 shrink-0">📄 Önceki Adım Metni:</span>
                                    <span className="line-clamp-2 text-slate-400 italic">"{context.previousStepText}"</span>
                                </div>
                            )}

                            {/* Hızlı AI Çıkarma Butonları */}
                            <div className="flex flex-wrap items-center gap-2 pt-1">
                                {context?.previousStepText && (
                                    <Button
                                        type="button"
                                        size="sm"
                                        disabled={isExtractingQuestions}
                                        onClick={() => handleExtractTrueFalseFromText('previousStep')}
                                        className="bg-gradient-to-r from-purple-600 to-indigo-600 hover:from-purple-500 hover:to-indigo-500 text-white font-black text-xs rounded-xl h-8 px-3.5 gap-1.5 shadow-md cursor-pointer"
                                        title="Bir önceki slaytın metninden 5 adet Doğru/Yanlış ifadesi çıkar"
                                    >
                                        {isExtractingQuestions ? <Loader2 className="w-3.5 h-3.5 animate-spin" /> : <Sparkles className="w-3.5 h-3.5" />}
                                        <span>📄 Önceki Adım Metninden D/Y Üret</span>
                                    </Button>
                                )}

                                {context?.sourceText && (
                                    <Button
                                        type="button"
                                        size="sm"
                                        variant="outline"
                                        disabled={isExtractingQuestions}
                                        onClick={() => handleExtractTrueFalseFromText('sourceText')}
                                        className="border-purple-500/40 text-purple-300 hover:bg-purple-600/20 text-xs font-bold rounded-xl h-8 px-3 cursor-pointer"
                                    >
                                        Kaynak Metinden Üret
                                    </Button>
                                )}
                            </div>

                            {/* Özel Metin Yapıştırma Alanı */}
                            {showCustomTextInput && (
                                <div className="space-y-2 p-3 bg-slate-950/90 rounded-xl border border-cyan-500/30 animate-in fade-in-50">
                                    <Label className="text-[11px] font-bold text-cyan-300">
                                        İfadelerin Üretileceği Özel Metin / Paragraf:
                                    </Label>
                                    <Textarea
                                        value={customTextForQuestions}
                                        onChange={e => setCustomTextForQuestions(e.target.value)}
                                        placeholder="Kitaptan veya konudan bir paragraf yapıştırın..."
                                        rows={3}
                                        className="bg-slate-900 border-white/10 text-xs text-white"
                                    />
                                    <div className="flex justify-end gap-2">
                                        <Button
                                            type="button"
                                            size="sm"
                                            variant="ghost"
                                            onClick={() => setShowCustomTextInput(false)}
                                            className="text-xs h-7 cursor-pointer"
                                        >
                                            İptal
                                        </Button>
                                        <Button
                                            type="button"
                                            size="sm"
                                            disabled={isExtractingQuestions || !customTextForQuestions.trim()}
                                            onClick={() => handleExtractTrueFalseFromText('custom')}
                                            className="bg-cyan-600 hover:bg-cyan-500 text-white font-bold text-xs h-7 px-3 cursor-pointer"
                                        >
                                            {isExtractingQuestions ? <Loader2 className="w-3 h-3 animate-spin mr-1" /> : null}
                                            Bu Metinden 5 D/Y İfadesi Üret
                                        </Button>
                                    </div>
                                </div>
                            )}
                        </div>

                        {/* İfade Listesi */}
                        <div className="space-y-3">
                            <div className="flex items-center justify-between">
                                <Label className="text-sm font-bold text-slate-300">Doğru / Yanlış İfadeleri ({tfList.length})</Label>
                                <Button size="sm" onClick={() => addToArray('questions')} className="bg-purple-600 hover:bg-purple-500 text-white text-xs font-bold cursor-pointer">
                                    <PlusCircle className="mr-1.5 h-3.5 w-3.5" /> Manuel İfade Ekle
                                </Button>
                            </div>
                            {tfList.map((q: any, index: number) => (
                                <div key={`tf-${index}`} className="flex items-center gap-3 p-3 rounded-xl bg-slate-900 border border-white/10">
                                    <span className="font-mono text-xs text-slate-500 font-bold w-6">{index + 1}.</span>
                                    <Input 
                                        value={q.statement || ''} 
                                        onChange={e => handleArrayChange('questions', index, 'statement', e.target.value)} 
                                        placeholder="İfade metnini yazın..."
                                        className="flex-1 bg-slate-950 border-white/10 text-xs sm:text-sm text-white"
                                    />
                                    <button
                                        type="button"
                                        onClick={() => handleArrayChange('questions', index, 'isTrue', !q.isTrue)}
                                        className={cn(
                                            "px-3 py-1.5 rounded-lg text-xs font-black transition-all cursor-pointer border flex-shrink-0",
                                            q.isTrue 
                                                ? "bg-emerald-500/20 text-emerald-300 border-emerald-500/40" 
                                                : "bg-rose-500/20 text-rose-300 border-rose-500/40"
                                        )}
                                    >
                                        {q.isTrue ? "✓ Doğru" : "✗ Yanlış"}
                                    </button>
                                    <Button variant="ghost" size="icon" onClick={() => removeFromArray('questions', index)} className="text-slate-400 hover:text-rose-400 cursor-pointer">
                                        <Trash2 className="h-4 w-4" />
                                    </Button>
                                </div>
                            ))}
                        </div>
                    </div>
                );
            }

            case 'mcq': {
                const mcqStep = editedStep as McqStep;

                const handleExtractSingleMcq = async (source: 'previousStep' | 'sourceText') => {
                    const textToUse = source === 'previousStep' ? (context?.previousStepText || '') : (context?.sourceText || '');
                    if (!textToUse.trim()) {
                        toast({
                            title: "Metin Bulunamadı",
                            description: "Analiz edilecek kaynak metin bulunamadı.",
                            variant: "destructive"
                        });
                        return;
                    }
                    setIsExtractingQuestions(true);
                    try {
                        const result = await extractGameQuestions({
                            text: textToUse,
                            count: 1,
                            mode: 'questions',
                            topicTitle: context?.topicTitle
                        });
                        if (result.questions && result.questions.length > 0) {
                            const q = result.questions[0];
                            handleValueChange('question', q.question);
                            handleValueChange('options', q.options);
                            handleValueChange('correctAnswer', q.options[q.correctAnswerIndex] || q.options[0]);
                            toast({
                                title: "Çoktan Seçmeli Soru Hazırlandı! ✨",
                                description: "Metinden 1 adet 4 seçenekli kontrol sorusu oluşturuldu."
                            });
                        }
                    } catch (err: any) {
                        toast({ title: "Hata", description: err?.message || "Oluşturulamadı.", variant: "destructive" });
                    } finally {
                        setIsExtractingQuestions(false);
                    }
                };

                return (
                    <div className="space-y-4">
                        {(context?.previousStepText || context?.sourceText) && (
                            <div className="p-3 rounded-xl bg-purple-950/40 border border-purple-500/30 flex items-center justify-between gap-2 flex-wrap">
                                <div className="text-xs text-purple-300 font-bold flex items-center gap-1.5">
                                    <Sparkles className="w-3.5 h-3.5" /> Metinden Çoktan Seçmeli Üret:
                                </div>
                                <div className="flex gap-1.5">
                                    {context?.previousStepText && (
                                        <Button
                                            type="button"
                                            size="sm"
                                            disabled={isExtractingQuestions}
                                            onClick={() => handleExtractSingleMcq('previousStep')}
                                            className="bg-purple-600 hover:bg-purple-500 text-white text-xs h-7 px-2.5 font-bold cursor-pointer"
                                        >
                                            {isExtractingQuestions ? <Loader2 className="w-3 h-3 animate-spin mr-1" /> : null}
                                            Önceki Adımdan
                                        </Button>
                                    )}
                                    {context?.sourceText && (
                                        <Button
                                            type="button"
                                            size="sm"
                                            variant="outline"
                                            disabled={isExtractingQuestions}
                                            onClick={() => handleExtractSingleMcq('sourceText')}
                                            className="border-purple-500/40 text-purple-300 text-xs h-7 px-2.5 font-bold cursor-pointer"
                                        >
                                            Kaynak Metinden
                                        </Button>
                                    )}
                                </div>
                            </div>
                        )}
                        <div className="space-y-2">
                            <Label className="text-sm font-bold text-slate-300">Soru Metni</Label>
                            <Textarea 
                                value={mcqStep.question || ''} 
                                onChange={e => handleValueChange('question', e.target.value)} 
                                placeholder="Soru kökünü buraya yazın..."
                                className="bg-slate-950 border-white/10 min-h-[90px]"
                            />
                        </div>
                        <div className="space-y-2">
                            <div className="flex items-center justify-between">
                                <Label className="text-sm font-bold text-slate-300">Seçenekler (Doğru cevaba tıklayın)</Label>
                                <Button 
                                    size="sm" 
                                    variant="outline"
                                    onClick={() => {
                                        const currentOptions = mcqStep.options || [];
                                        const letter = String.fromCharCode(65 + currentOptions.length);
                                        handleValueChange('options', [...currentOptions, `Seçenek ${letter}`]);
                                    }}
                                    className="border-white/10 text-xs text-slate-300"
                                >
                                    <PlusCircle className="mr-1.5 h-3.5 w-3.5" /> Seçenek Ekle
                                </Button>
                            </div>
                            {(mcqStep.options || []).map((opt, i) => {
                                const letter = String.fromCharCode(65 + i);
                                const isCorrect = mcqStep.correctAnswer === opt;
                                return (
                                    <div key={`mcq-opt-${i}`} className="flex items-center gap-2 p-2 rounded-xl bg-slate-900 border border-white/10">
                                        <button
                                            type="button"
                                            onClick={() => handleValueChange('correctAnswer', opt)}
                                            className={cn(
                                                "w-9 h-9 rounded-lg font-black text-sm flex items-center justify-center transition-all cursor-pointer border flex-shrink-0",
                                                isCorrect 
                                                    ? "bg-emerald-500 text-slate-950 border-emerald-400 shadow-md" 
                                                    : "bg-slate-950 text-slate-400 border-white/10 hover:border-emerald-500/50"
                                            )}
                                            title={isCorrect ? "Doğru Cevap" : "Doğru Cevap Yap"}
                                        >
                                            {letter}
                                        </button>
                                        <Input 
                                            value={opt} 
                                            onChange={e => {
                                                const newOpts = [...mcqStep.options];
                                                const oldVal = newOpts[i];
                                                newOpts[i] = e.target.value;
                                                handleValueChange('options', newOpts);
                                                if (mcqStep.correctAnswer === oldVal) {
                                                    handleValueChange('correctAnswer', e.target.value);
                                                }
                                            }}
                                            className="flex-1 bg-slate-950 border-white/10"
                                        />
                                        {(mcqStep.options.length > 2) && (
                                            <Button 
                                                variant="ghost" 
                                                size="icon" 
                                                onClick={() => {
                                                    const newOpts = mcqStep.options.filter((_, idx) => idx !== i);
                                                    handleValueChange('options', newOpts);
                                                    if (mcqStep.correctAnswer === opt && newOpts.length > 0) {
                                                        handleValueChange('correctAnswer', newOpts[0]);
                                                    }
                                                }}
                                                className="text-slate-400 hover:text-rose-400"
                                            >
                                                <Trash2 className="h-4 w-4" />
                                            </Button>
                                        )}
                                    </div>
                                );
                            })}
                        </div>
                    </div>
                );
            }

            case 'tf': {
                const tfStep = editedStep as TfStep;

                const handleExtractSingleTf = async (source: 'previousStep' | 'sourceText') => {
                    const textToUse = source === 'previousStep' ? (context?.previousStepText || '') : (context?.sourceText || '');
                    if (!textToUse.trim()) {
                        toast({
                            title: "Metin Bulunamadı",
                            description: "Analiz edilecek kaynak metin bulunamadı.",
                            variant: "destructive"
                        });
                        return;
                    }
                    setIsExtractingQuestions(true);
                    try {
                        const result = await extractTrueFalse({
                            text: textToUse,
                            count: 1,
                            topicTitle: context?.topicTitle
                        });
                        if (result.questions && result.questions.length > 0) {
                            handleValueChange('statement', result.questions[0].statement);
                            handleValueChange('isTrue', result.questions[0].isTrue);
                            toast({
                                title: "D/Y İfadesi Hazırlandı! ✨",
                                description: "Metinden 1 adet Doğru/Yanlış ifadesi oluşturuldu."
                            });
                        }
                    } catch (err: any) {
                        toast({ title: "Hata", description: err?.message || "Oluşturulamadı.", variant: "destructive" });
                    } finally {
                        setIsExtractingQuestions(false);
                    }
                };

                return (
                    <div className="space-y-4">
                        {/* Hızlı AI ile Üretme Butonu */}
                        {(context?.previousStepText || context?.sourceText) && (
                            <div className="p-3 rounded-xl bg-purple-950/40 border border-purple-500/30 flex items-center justify-between gap-2">
                                <div className="text-xs text-purple-300 font-bold flex items-center gap-1.5">
                                    <Sparkles className="w-3.5 h-3.5" /> Metinden D/Y Sorusu Üret:
                                </div>
                                <div className="flex gap-1.5">
                                    {context?.previousStepText && (
                                        <Button
                                            type="button"
                                            size="sm"
                                            disabled={isExtractingQuestions}
                                            onClick={() => handleExtractSingleTf('previousStep')}
                                            className="bg-purple-600 hover:bg-purple-500 text-white text-xs h-7 px-2.5 font-bold cursor-pointer"
                                        >
                                            {isExtractingQuestions ? <Loader2 className="w-3 h-3 animate-spin mr-1" /> : null}
                                            Önceki Adımdan
                                        </Button>
                                    )}
                                    {context?.sourceText && (
                                        <Button
                                            type="button"
                                            size="sm"
                                            variant="outline"
                                            disabled={isExtractingQuestions}
                                            onClick={() => handleExtractSingleTf('sourceText')}
                                            className="border-purple-500/40 text-purple-300 text-xs h-7 px-2.5 font-bold cursor-pointer"
                                        >
                                            Kaynak Metinden
                                        </Button>
                                    )}
                                </div>
                            </div>
                        )}

                        <div className="space-y-2">
                            <Label className="text-sm font-bold text-slate-300">İfade Metni</Label>
                            <Textarea 
                                value={tfStep.statement || ''} 
                                onChange={e => handleValueChange('statement', e.target.value)} 
                                placeholder="Doğru/Yanlış ifadesini yazın..."
                                className="bg-slate-950 border-white/10 min-h-[90px]"
                            />
                        </div>
                        <div className="space-y-2">
                            <Label className="text-sm font-bold text-slate-300">Doğru Cevap</Label>
                            <div className="flex gap-3">
                                <button
                                    type="button"
                                    onClick={() => handleValueChange('isTrue', true)}
                                    className={cn(
                                        "flex-1 py-3 rounded-xl font-bold border transition-all cursor-pointer flex items-center justify-center gap-2",
                                        tfStep.isTrue 
                                            ? "bg-emerald-600 text-white border-emerald-400 shadow-lg shadow-emerald-950" 
                                            : "bg-slate-900 text-slate-400 border-white/10 hover:bg-slate-800"
                                    )}
                                >
                                    <CheckCircle2 className="w-5 h-5" /> Doğru
                                </button>
                                <button
                                    type="button"
                                    onClick={() => handleValueChange('isTrue', false)}
                                    className={cn(
                                        "flex-1 py-3 rounded-xl font-bold border transition-all cursor-pointer flex items-center justify-center gap-2",
                                        !tfStep.isTrue 
                                            ? "bg-rose-600 text-white border-rose-400 shadow-lg shadow-rose-950" 
                                            : "bg-slate-900 text-slate-400 border-white/10 hover:bg-slate-800"
                                    )}
                                >
                                    <XCircle className="w-5 h-5" /> Yanlış
                                </button>
                            </div>
                        </div>
                    </div>
                );
            }

            case 'fitb': {
                const fitbStep = editedStep as FitbStep;

                const handleExtractSingleFitb = async (source: 'previousStep' | 'sourceText') => {
                    const textToUse = source === 'previousStep' ? (context?.previousStepText || '') : (context?.sourceText || '');
                    if (!textToUse.trim()) {
                        toast({
                            title: "Metin Bulunamadı",
                            description: "Analiz edilecek kaynak metin bulunamadı.",
                            variant: "destructive"
                        });
                        return;
                    }
                    setIsExtractingQuestions(true);
                    try {
                        const result = await generateLessonContent({
                            topicSummary: textToUse,
                            fitbCount: 1,
                            modules: { fillInTheBlankQuestions: true }
                        });
                        if (result.fillInTheBlankQuestions && result.fillInTheBlankQuestions.length > 0) {
                            const q = result.fillInTheBlankQuestions[0];
                            const opts = q.options && q.options.length >= 2 ? q.options : [q.correctAnswer, 'Seçenek B', 'Seçenek C', 'Seçenek D'];
                            const shuffled = [...opts].sort(() => 0.5 - Math.random());
                            handleValueChange('sentenceWithBlank', q.sentenceWithBlank);
                            handleValueChange('correctAnswer', q.correctAnswer);
                            handleValueChange('options', shuffled);
                            toast({
                                title: "Boşluk Doldurma Hazırlandı! ✨",
                                description: "Metinden 1 adet boşluk doldurma sorusu oluşturuldu."
                            });
                        }
                    } catch (err: any) {
                        toast({ title: "Hata", description: err?.message || "Oluşturulamadı.", variant: "destructive" });
                    } finally {
                        setIsExtractingQuestions(false);
                    }
                };

                return (
                    <div className="space-y-4">
                        {(context?.previousStepText || context?.sourceText) && (
                            <div className="p-3 rounded-xl bg-purple-950/40 border border-purple-500/30 flex items-center justify-between gap-2 flex-wrap">
                                <div className="text-xs text-purple-300 font-bold flex items-center gap-1.5">
                                    <Sparkles className="w-3.5 h-3.5" /> Metinden Boşluk Doldurma Üret:
                                </div>
                                <div className="flex gap-1.5">
                                    {context?.previousStepText && (
                                        <Button
                                            type="button"
                                            size="sm"
                                            disabled={isExtractingQuestions}
                                            onClick={() => handleExtractSingleFitb('previousStep')}
                                            className="bg-purple-600 hover:bg-purple-500 text-white text-xs h-7 px-2.5 font-bold cursor-pointer"
                                        >
                                            {isExtractingQuestions ? <Loader2 className="w-3 h-3 animate-spin mr-1" /> : null}
                                            Önceki Adımdan
                                        </Button>
                                    )}
                                    {context?.sourceText && (
                                        <Button
                                            type="button"
                                            size="sm"
                                            variant="outline"
                                            disabled={isExtractingQuestions}
                                            onClick={() => handleExtractSingleFitb('sourceText')}
                                            className="border-purple-500/40 text-purple-300 text-xs h-7 px-2.5 font-bold cursor-pointer"
                                        >
                                            Kaynak Metinden
                                        </Button>
                                    )}
                                </div>
                            </div>
                        )}
                        <div className="space-y-2">
                            <Label className="text-sm font-bold text-slate-300">Boşluklu Cümle</Label>
                            <Textarea 
                                value={fitbStep.sentenceWithBlank || ''} 
                                onChange={e => handleValueChange('sentenceWithBlank', e.target.value)} 
                                placeholder="Örn: İslam'ın ilk şartı _____ getirmektir."
                                className="bg-slate-950 border-white/10 min-h-[90px]"
                            />
                        </div>
                        <div className="space-y-2">
                            <Label className="text-sm font-bold text-slate-300">Doğru Cevap</Label>
                            <Input 
                                value={fitbStep.correctAnswer || ''} 
                                onChange={e => handleValueChange('correctAnswer', e.target.value)} 
                                placeholder="Boşluğa gelecek kelime..."
                                className="bg-slate-950 border-white/10 font-bold text-purple-300"
                            />
                        </div>
                        <div className="space-y-2">
                            <Label className="text-sm font-bold text-slate-300">Çeldirici Seçenekler (Virgülle ayırın)</Label>
                            <Input 
                                value={(fitbStep.options || []).join(', ')} 
                                onChange={e => handleValueChange('options', e.target.value.split(',').map(s => s.trim()).filter(Boolean))} 
                                placeholder="Örn: Namaz, Oruç, Zekat, Kelime-i Şehadet"
                                className="bg-slate-950 border-white/10 text-xs"
                            />
                        </div>
                    </div>
                );
            }

            case 'sentenceScramble': {
                const scrambleStep = editedStep as SentenceScrambleStep;

                const handleExtractSentenceScramble = async (source: 'previousStep' | 'sourceText') => {
                    const textToUse = source === 'previousStep' ? (context?.previousStepText || '') : (context?.sourceText || '');
                    if (!textToUse.trim()) {
                        toast({
                            title: "Metin Bulunamadı",
                            description: "Analiz edilecek kaynak metin bulunamadı.",
                            variant: "destructive"
                        });
                        return;
                    }
                    setIsExtractingQuestions(true);
                    try {
                        const result = await generateLessonContent({
                            topicSummary: textToUse,
                            modules: { sentenceScrambleQuestions: true }
                        });
                        const items = (result.sentenceScrambleQuestions || [])
                            .filter(q => q?.correctSentence?.trim())
                            .map(q => ({
                                correctSentence: q.correctSentence.trim(),
                                scrambledSentence: scrambleSentenceWords(q.correctSentence.trim()),
                            }));
                        if (items.length > 0) {
                            setScrambleCandidates(items);
                            handleValueChange('correctSentence', items[0].correctSentence);
                            handleValueChange('scrambledSentence', items[0].scrambledSentence);
                            toast({
                                title: "Cümle Düzeltme Hazırlandı! 🧩",
                                description: `${source === 'previousStep' ? 'Önceki adımdan' : 'Kaynak metinden'} ${items.length} cümle üretildi.`
                            });
                        } else {
                            toast({ title: "Uyarı", description: result.error || "Cümle üretilemedi.", variant: "destructive" });
                        }
                    } catch (err: any) {
                        toast({ title: "Hata", description: err?.message || "Oluşturulamadı.", variant: "destructive" });
                    } finally {
                        setIsExtractingQuestions(false);
                    }
                };

                return (
                    <div className="space-y-4">
                        {(context?.previousStepText || context?.sourceText) && (
                            <div className="p-3 rounded-xl bg-cyan-950/40 border border-cyan-500/30 space-y-2.5">
                                <div className="flex items-center justify-between gap-2 flex-wrap">
                                    <div className="text-xs text-cyan-300 font-bold flex items-center gap-1.5">
                                        <Sparkles className="w-3.5 h-3.5" /> Metinden Cümle Düzeltme Üret:
                                    </div>
                                    <div className="flex gap-1.5">
                                        {context?.previousStepText && (
                                            <Button
                                                type="button"
                                                size="sm"
                                                disabled={isExtractingQuestions}
                                                onClick={() => handleExtractSentenceScramble('previousStep')}
                                                className="bg-cyan-600 hover:bg-cyan-500 text-white text-xs h-7 px-2.5 font-bold cursor-pointer"
                                            >
                                                {isExtractingQuestions ? <Loader2 className="w-3 h-3 animate-spin mr-1" /> : null}
                                                Önceki Adımdan
                                            </Button>
                                        )}
                                        {context?.sourceText && (
                                            <Button
                                                type="button"
                                                size="sm"
                                                variant="outline"
                                                disabled={isExtractingQuestions}
                                                onClick={() => handleExtractSentenceScramble('sourceText')}
                                                className="border-cyan-500/40 text-cyan-300 text-xs h-7 px-2.5 font-bold cursor-pointer"
                                            >
                                                Kaynak Metinden
                                            </Button>
                                        )}
                                    </div>
                                </div>
                                {context?.previousStepText && (
                                    <div className="text-[11px] text-slate-400 italic line-clamp-2 bg-black/25 rounded-lg px-2.5 py-1.5 border border-white/10">
                                        <span className="font-bold not-italic text-cyan-400 mr-1">📄 Önceki Adım:</span>
                                        &ldquo;{context.previousStepText}&rdquo;
                                    </div>
                                )}
                                {scrambleCandidates.length > 1 && (
                                    <div className="space-y-1.5 pt-1 border-t border-cyan-500/20">
                                        <span className="text-[11px] font-bold text-cyan-300 block">Üretilen diğer cümle seçenekleri (tıkla seç):</span>
                                        <div className="flex flex-wrap gap-1.5">
                                            {scrambleCandidates.map((cand, idx) => (
                                                <button
                                                    key={idx}
                                                    type="button"
                                                    onClick={() => {
                                                        handleValueChange('correctSentence', cand.correctSentence);
                                                        handleValueChange('scrambledSentence', scrambleSentenceWords(cand.correctSentence));
                                                    }}
                                                    className={cn(
                                                        "text-left text-xs px-2.5 py-1 rounded-lg border transition-all cursor-pointer",
                                                        scrambleStep.correctSentence === cand.correctSentence
                                                            ? "bg-cyan-600 text-white border-cyan-400 font-bold"
                                                            : "bg-slate-900 text-slate-300 border-white/15 hover:border-cyan-400"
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
                        <div className="space-y-2">
                            <Label className="text-sm font-bold text-slate-300">Doğru Cümle</Label>
                            <Textarea 
                                value={scrambleStep.correctSentence || ''} 
                                onChange={e => {
                                    const newCorrect = e.target.value;
                                    handleValueChange('correctSentence', newCorrect);
                                    handleValueChange('scrambledSentence', scrambleSentenceWords(newCorrect));
                                }} 
                                placeholder="Öğrencinin düzelteceği doğru cümleyi girin..."
                                className="bg-slate-950 border-white/10 min-h-[90px]"
                            />
                        </div>
                        <div className="space-y-2">
                            <div className="flex items-center justify-between">
                                <Label className="text-xs text-slate-400">Karışık Hali (Otomatik Üretilir)</Label>
                                <button
                                    type="button"
                                    onClick={() => handleValueChange('scrambledSentence', scrambleSentenceWords(scrambleStep.correctSentence || scrambleStep.scrambledSentence || ''))}
                                    className="text-xs font-bold text-cyan-400 hover:text-cyan-300 flex items-center gap-1 cursor-pointer"
                                >
                                    <Shuffle className="w-3 h-3" /> Tekrar Karıştır
                                </button>
                            </div>
                            <Input 
                                value={scrambleStep.scrambledSentence || ''} 
                                onChange={e => handleValueChange('scrambledSentence', e.target.value)}
                                className="bg-slate-900 border-white/10 text-cyan-300 font-mono text-xs"
                            />
                        </div>
                    </div>
                );
            }

            case 'anagramGame':
            case 'anagramFlashcard':
                return (
                    <div className="space-y-3">
                        <div className="flex items-center justify-between">
                            <Label className="text-sm font-bold text-slate-300">Kelime / Anagram Kartları</Label>
                            <Button size="sm" onClick={() => addToArray('cards')} className="bg-fuchsia-600 hover:bg-fuchsia-500 text-white text-xs font-bold">
                                <PlusCircle className="mr-1.5 h-3.5 w-3.5" /> Kelime Ekle
                            </Button>
                        </div>
                        {((editedStep as any).cards || []).map((card: any, index: number) => (
                            <div key={`anagram-card-${index}`} className="p-4 rounded-xl bg-slate-900 border border-white/10 space-y-3">
                                <div className="flex items-center justify-between">
                                    <span className="text-xs font-bold text-fuchsia-400 font-mono">Kelime #{index + 1}</span>
                                    <Button variant="ghost" size="sm" onClick={() => removeFromArray('cards', index)} className="text-rose-400 hover:text-rose-300 h-7 text-xs">
                                        <Trash2 className="h-3.5 w-3.5 mr-1" /> Sil
                                    </Button>
                                </div>
                                <Textarea 
                                    value={card.definition || ''} 
                                    onChange={e => handleArrayChange('cards', index, 'definition', e.target.value)} 
                                    placeholder="İpucu veya tanım..." 
                                    className="bg-slate-950 border-white/10 min-h-[60px] text-sm"
                                />
                                <div className="grid grid-cols-2 gap-3">
                                    <div>
                                        <Label className="text-[11px] text-slate-400 mb-1 block">Doğru Cevap</Label>
                                        <Input 
                                            value={card.correctAnswer || ''} 
                                            onChange={e => {
                                                const cleanWord = cleanForAnagram(e.target.value);
                                                const newScrambled = cleanWord.replace(/\s/g, '').split('').sort(() => Math.random() - 0.5).join('').toLocaleUpperCase('tr-TR');
                                                handleArrayChange('cards', index, 'correctAnswer', cleanWord);
                                                handleArrayChange('cards', index, 'scrambledWord', newScrambled);
                                            }} 
                                            placeholder="Doğru kelime"
                                            className="bg-slate-950 border-white/10 font-bold"
                                        />
                                    </div>
                                    <div>
                                        <Label className="text-[11px] text-slate-400 mb-1 block">Karışık Hali (Otomatik)</Label>
                                        <Input 
                                            value={card.scrambledWord || ''} 
                                            readOnly 
                                            disabled 
                                            className="bg-slate-900 border-white/10 font-mono text-fuchsia-300 text-xs"
                                        />
                                    </div>
                                </div>
                            </div>
                        ))}
                    </div>
                );

            case 'visual':
                const visualStep = editedStep as VisualStep;
                const directImageUrl = transformGoogleDriveImageUrl(visualStep.imageUrl);
                const isDrive = isGoogleDriveUrl(visualStep.imageUrl);

                return (
                    <div className="space-y-4">
                        <div className="space-y-2">
                            <div className="flex items-center justify-between">
                                <Label className="text-sm font-bold text-slate-300">Görsel URL veya Google Drive Bağlantısı</Label>
                                {isDrive && (
                                    <span className="text-[11px] font-bold text-emerald-400 bg-emerald-950/60 border border-emerald-500/30 px-2 py-0.5 rounded-full flex items-center gap-1">
                                        ✓ Google Drive Görseli Aktif
                                    </span>
                                )}
                            </div>
                            <Input 
                                value={visualStep.imageUrl || ''} 
                                onChange={e => {
                                    const val = e.target.value;
                                    const transformed = transformGoogleDriveImageUrl(val);
                                    handleValueChange('imageUrl', transformed);
                                }} 
                                placeholder="Google Drive paylaşım linki veya https://... görsel bağlantısı yapıştırın"
                                className="bg-slate-950 border-white/10 text-white placeholder:text-slate-500 font-mono text-xs"
                            />
                        </div>

                        {/* Google Drive Rehber Kutusu */}
                        <div className="p-3 bg-gradient-to-r from-blue-950/40 to-indigo-950/40 border border-blue-500/30 rounded-2xl text-xs space-y-1.5">
                            <div className="flex items-center gap-1.5 font-bold text-blue-300">
                                <Info className="w-4 h-4 text-blue-400 flex-shrink-0" />
                                <span>Google Drive ile Görsel Ekleme:</span>
                            </div>
                            <p className="text-slate-300 leading-relaxed pl-5">
                                Google Drive'daki resme sağ tıklayıp <strong>"Paylaş" ➔ "Bağlantıyı Kopyala"</strong> diyerek linki doğrudan yukarıya yapıştırabilirsiniz. Sistem otomatik olarak doğrudan görsel formatına dönüştürecektir.
                            </p>
                            <p className="text-amber-300/90 font-medium pl-5 text-[11px]">
                                ⚠️ <strong>Önemli:</strong> Drive'da dosya erişimini mutlaka <em>"Bağlantıya sahip olan herkes: Görüntüleyen"</em> yapın.
                            </p>
                        </div>

                        {visualStep.imageUrl && (
                            <div className="space-y-1.5">
                                <Label className="text-xs font-bold text-slate-400">Canlı Önizleme</Label>
                                <div className="relative aspect-video max-h-52 rounded-2xl overflow-hidden border border-white/10 bg-slate-950 flex items-center justify-center">
                                    <img 
                                        src={directImageUrl} 
                                        alt="Önizleme" 
                                        className="w-full h-full object-contain"
                                        onError={(e) => {
                                            (e.currentTarget as HTMLElement).style.display = 'none';
                                            const errBox = document.getElementById('visual-preview-err');
                                            if (errBox) errBox.style.display = 'flex';
                                        }}
                                        onLoad={() => {
                                            const errBox = document.getElementById('visual-preview-err');
                                            if (errBox) errBox.style.display = 'none';
                                        }}
                                    />
                                    <div id="visual-preview-err" style={{ display: 'none' }} className="p-4 flex-col items-center justify-center text-center space-y-1.5">
                                        <AlertTriangle className="w-7 h-7 text-amber-400 mx-auto" />
                                        <p className="text-xs font-bold text-amber-300">Görsel Yüklenemedi</p>
                                        <p className="text-[11px] text-slate-400 max-w-xs">
                                            Google Drive bağlantısı kısıtlı olabilir. Lütfen dosyanın paylaşım ayarını <strong>"Bağlantıya sahip olan herkes"</strong> olarak ayarlayın.
                                        </p>
                                    </div>
                                </div>
                            </div>
                        )}

                        <div className="space-y-2">
                            <Label className="text-sm font-bold text-slate-300">Açıklama / Alt Yazı (İsteğe Bağlı)</Label>
                            <Input 
                                value={visualStep.caption || ''} 
                                onChange={e => handleValueChange('caption', e.target.value)} 
                                placeholder="Görselin altında gösterilecek açıklama..."
                                className="bg-slate-950 border-white/10"
                            />
                        </div>
                    </div>
                );

            case 'video':
                const videoStep = editedStep as VideoStep;
                return (
                    <div className="space-y-4">
                        <div className="space-y-2">
                            <Label className="text-sm font-bold text-slate-300">Video Bağlantısı (YouTube / Vimeo / MP4)</Label>
                            <Input 
                                value={videoStep.url || ''} 
                                onChange={e => handleValueChange('url', e.target.value)} 
                                placeholder="https://www.youtube.com/watch?v=... veya embed URL"
                                className="bg-slate-950 border-white/10 font-mono text-xs"
                            />
                        </div>
                        <div className="space-y-2">
                            <Label className="text-sm font-bold text-slate-300">Video Açıklaması (İsteğe Bağlı)</Label>
                            <Textarea 
                                value={videoStep.description || ''} 
                                onChange={e => handleValueChange('description', e.target.value)} 
                                placeholder="Video ile ilgili notlar..."
                                className="bg-slate-950 border-white/10 min-h-[70px]"
                            />
                        </div>
                    </div>
                );

            case 'htmlSlide': {
                const htmlStep = editedStep as HtmlSlideStep;
                return (
                    <div className="space-y-3">
                        <div className="flex items-center justify-between">
                            <div className="flex items-center gap-2">
                                <Label className="text-sm font-bold text-slate-300">İnteraktif HTML Slayt Kodu</Label>
                                {htmlStep.htmlContent && (
                                    <span className="text-[10px] text-sky-300 bg-sky-950/60 border border-sky-500/30 px-2 py-0.5 rounded-full font-mono">
                                        {htmlStep.htmlContent.length} karakter
                                    </span>
                                )}
                            </div>
                            <button
                                type="button"
                                onClick={() => setIsHtmlPreviewActive(v => !v)}
                                className={cn(
                                    "flex items-center gap-1.5 px-3 py-1 rounded-xl text-xs font-bold border transition-all cursor-pointer",
                                    isHtmlPreviewActive
                                        ? "bg-indigo-600/30 border-indigo-500/50 text-indigo-300"
                                        : "bg-white/5 border-white/10 text-slate-400 hover:text-white"
                                )}
                            >
                                <Eye className="h-3.5 w-3.5" />
                                {isHtmlPreviewActive ? "Canlı Önizleme Açık" : "Önizlemeyi Aç"}
                            </button>
                        </div>

                        <div className={cn("rounded-2xl border border-white/10 overflow-hidden bg-slate-950/80 flex", isHtmlPreviewActive ? "divide-x divide-white/10" : "")}>
                            {/* Kod Editörü */}
                            <div className={cn("flex flex-col", isHtmlPreviewActive ? "w-1/2" : "w-full")}>
                                <div className="px-3 py-2 bg-slate-900/60 border-b border-white/5 flex items-center justify-between">
                                    <span className="text-[11px] font-mono text-slate-400">HTML & CSS & JS Kodu</span>
                                </div>
                                <Textarea 
                                    value={htmlStep.htmlContent || ''} 
                                    onChange={e => handleValueChange('htmlContent', e.target.value)} 
                                    className="min-h-[420px] h-[420px] font-mono text-xs bg-slate-950 border-0 text-slate-200 leading-relaxed resize-none p-4 focus-visible:ring-0 rounded-none"
                                    placeholder="<!DOCTYPE html> veya <div> tam HTML slayt içeriğinizi buraya yazın..."
                                />
                            </div>

                            {/* Canlı Önizleme */}
                            {isHtmlPreviewActive && (
                                <div className="w-1/2 flex flex-col bg-slate-900/30">
                                    <div className="px-3 py-2 bg-slate-900/60 border-b border-white/5 flex items-center gap-2">
                                        <span className="text-[11px] font-mono text-slate-400">Canlı Önizleme</span>
                                        <div className="h-2 w-2 rounded-full bg-emerald-400 animate-pulse" />
                                    </div>
                                    {htmlStep.htmlContent ? (
                                        <iframe
                                            srcDoc={`<!DOCTYPE html><html><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><style>body{margin:0;padding:16px;background:#0f172a;font-family:system-ui,-apple-system,sans-serif;color:#e2e8f0;display:flex;flex-direction:column;justify-content:center;min-height:100vh;box-sizing:border-box}*{box-sizing:border-box}</style></head><body>${htmlStep.htmlContent}</body></html>`}
                                            className="w-full min-h-[420px] h-[420px] bg-slate-950 border-0"
                                            sandbox="allow-scripts allow-same-origin"
                                            title="Slayt Önizleme"
                                        />
                                    ) : (
                                        <div className="flex-1 flex items-center justify-center min-h-[420px] text-slate-500 text-xs text-center p-6">
                                            <div>
                                                <Eye className="h-10 w-10 mx-auto mb-3 opacity-30 text-indigo-400" />
                                                <p className="font-semibold text-slate-300">HTML kodu yazdıkça</p>
                                                <p className="text-slate-500 text-[11px]">burada canlı olarak slayt önizlemesi görüntülenecektir.</p>
                                            </div>
                                        </div>
                                    )}
                                </div>
                            )}
                        </div>
                    </div>
                );
            }

            
            case 'pdfSlide': {
                const pdfStep = editedStep as PdfSlideStep;
                return (
                    <div className="space-y-4">
                        {/* Desteklenen Formatlar ve Rehber */}
                        <div className="p-3.5 bg-slate-900/80 border border-white/10 rounded-2xl space-y-2">
                            <div className="flex items-center gap-2">
                                <span className="p-1 rounded-lg bg-rose-500/20 text-rose-400 border border-rose-500/30">
                                    <FileText className="w-4 h-4" />
                                </span>
                                <span className="font-bold text-xs text-white">PDF & Sunum Slayt Entegrasyonu</span>
                            </div>
                            <p className="text-[11px] text-slate-400 leading-relaxed">
                                NotebookLM veya Canva'dan aldığınız sunumları, Google Drive bağlantılarını ya da doğrudan PDF linklerini burada akıllı tahta uyumlu olarak görüntüleyebilirsiniz.
                            </p>
                            <div className="flex flex-wrap gap-1.5 pt-1">
                                <span className="text-[10px] font-mono px-2 py-0.5 rounded-full bg-emerald-950/60 border border-emerald-500/40 text-emerald-300">
                                    ✓ Google Drive (Otomatik /preview)
                                </span>
                                <span className="text-[10px] font-mono px-2 py-0.5 rounded-full bg-purple-950/60 border border-purple-500/40 text-purple-300">
                                    ✓ Canva Sunumu (Gömme Linki)
                                </span>
                                <span className="text-[10px] font-mono px-2 py-0.5 rounded-full bg-cyan-950/60 border border-cyan-500/40 text-cyan-300">
                                    ✓ Doğrudan PDF URL'si
                                </span>
                                <span className="text-[10px] font-mono px-2 py-0.5 rounded-full bg-amber-950/60 border border-amber-500/40 text-amber-300">
                                    ✓ Bilgisayardan PDF Yükle (Ücretsiz)
                                </span>
                            </div>
                        </div>

                        {/* URL Girişi ve Dosya Yükleme Butonu */}
                        <div className="space-y-2">
                            <Label className="text-xs font-bold text-slate-300">PDF veya Sunum Bağlantısı (URL):</Label>
                            <div className="flex gap-2">
                                <Input 
                                    value={pdfStep.pdfUrl || ''} 
                                    onChange={e => handleValueChange('pdfUrl', e.target.value)} 
                                    placeholder="Örn: https://drive.google.com/file/d/.../view veya Canva linki"
                                    className="bg-slate-900 border-white/10 text-xs rounded-xl text-white placeholder:text-slate-500 focus:border-rose-500 flex-1"
                                />
                                <input 
                                    type="file" 
                                    ref={pdfFileInputRef} 
                                    accept=".pdf,application/pdf" 
                                    className="hidden" 
                                    onChange={handlePdfFileUpload} 
                                />
                                <Button
                                    type="button"
                                    variant="outline"
                                    onClick={() => pdfFileInputRef.current?.click()}
                                    disabled={isUploadingPdf}
                                    className="border-white/15 bg-white/5 hover:bg-white/10 text-slate-200 text-xs font-bold rounded-xl h-9 px-3 flex items-center gap-1.5 flex-shrink-0 cursor-pointer"
                                >
                                    {isUploadingPdf ? <Loader2 className="w-3.5 h-3.5 animate-spin text-rose-400" /> : <Upload className="w-3.5 h-3.5 text-rose-400" />}
                                    <span>{isUploadingPdf ? "Yükleniyor..." : "PDF Yükle"}</span>
                                </Button>
                            </div>
                        </div>

                        {/* Canlı Önizleme */}
                        <div className="space-y-1.5">
                            <div className="flex items-center justify-between">
                                <Label className="text-xs font-bold text-slate-400 flex items-center gap-1.5">
                                    <Eye className="w-3.5 h-3.5 text-indigo-400" /> Canlı Slayt Önizlemesi:
                                </Label>
                                {pdfStep.pdfUrl && (
                                    <span className="text-[10px] text-emerald-400 font-mono">Bağlantı Hazır</span>
                                )}
                            </div>
                            <div className="w-full h-[400px] rounded-2xl overflow-hidden border border-white/10 bg-slate-950 flex items-center justify-center">
                                {pdfStep.pdfUrl ? (
                                    <PdfSlidePlayer step={pdfStep} className="h-full" />
                                ) : (
                                    <div className="flex flex-col items-center justify-center text-slate-500 text-xs gap-2 p-6 text-center">
                                        <FileText className="w-12 h-12 text-slate-600 mb-1" />
                                        <p className="font-bold text-slate-400">Canlı Slayt Önizlemesi</p>
                                        <p className="text-[11px] text-slate-500 max-w-sm">
                                            Yukarıya bir bağlantı girdiğinizde veya "PDF Yükle" ile dosya seçtiğinizde akıllı tahta uyumlu slayt oynatıcı burada belirecektir.
                                        </p>
                                    </div>
                                )}
                            </div>
                        </div>
                    </div>
                );
            }

            case 'iframe':
                const iframeStep = editedStep as IframeStep;
                return (
                    <div className="space-y-2">
                        <Label className="text-sm font-bold text-slate-300">Dış Web Sayfası / Simülasyon URL</Label>
                        <Input 
                            value={iframeStep.url || ''} 
                            onChange={e => handleValueChange('url', e.target.value)} 
                            placeholder="https://..."
                            className="bg-slate-950 border-white/10 font-mono text-xs"
                        />
                    </div>
                );

            case 'activityLink':
                const actLinkStep = editedStep as any;
                return (
                    <div className="space-y-4">
                        <p className="text-sm text-slate-400 leading-relaxed">
                            Bu etkinlik adımı, sorularını veya kavramlarını seçtiğiniz konunun veri bankasından dinamik olarak çeker.
                        </p>
                        <div className="grid grid-cols-1 md:grid-cols-3 gap-3">
                            <div className="space-y-1.5">
                                <Label className="text-xs text-slate-400">Ders</Label>
                                <Select 
                                    value={actLinkStep.courseId || ''} 
                                    onValueChange={(val) => setEditedStep({ ...editedStep, courseId: val, unitId: '', topicId: '' } as any)}
                                >
                                    <SelectTrigger className="bg-slate-950 border-white/10 text-xs">
                                        <SelectValue placeholder="Ders Seç" />
                                    </SelectTrigger>
                                    <SelectContent className="bg-slate-900 border-white/15 text-white">
                                        {allCourses.map(c => <SelectItem key={c.id} value={c.id}>{c.title}</SelectItem>)}
                                    </SelectContent>
                                </Select>
                            </div>
                            <div className="space-y-1.5">
                                <Label className="text-xs text-slate-400">Ünite</Label>
                                <Select 
                                    value={actLinkStep.unitId || ''} 
                                    onValueChange={(val) => setEditedStep({ ...editedStep, unitId: val, topicId: '' } as any)} 
                                    disabled={!selectedCourseData}
                                >
                                    <SelectTrigger className="bg-slate-950 border-white/10 text-xs">
                                        <SelectValue placeholder="Ünite Seç" />
                                    </SelectTrigger>
                                    <SelectContent className="bg-slate-900 border-white/15 text-white">
                                        {selectedCourseData?.units.map(u => <SelectItem key={u.id} value={u.id}>{u.title}</SelectItem>)}
                                    </SelectContent>
                                </Select>
                            </div>
                            <div className="space-y-1.5">
                                <Label className="text-xs text-slate-400">Konu</Label>
                                <Select 
                                    value={actLinkStep.topicId || ''} 
                                    onValueChange={(val) => setEditedStep({ ...editedStep, topicId: val } as any)} 
                                    disabled={!selectedUnitData}
                                >
                                    <SelectTrigger className="bg-slate-950 border-white/10 text-xs">
                                        <SelectValue placeholder="Konu Seç" />
                                    </SelectTrigger>
                                    <SelectContent className="bg-slate-900 border-white/15 text-white">
                                        {selectedUnitData?.topics?.map(t => <SelectItem key={t.id} value={t.id}>{t.title}</SelectItem>)}
                                    </SelectContent>
                                </Select>
                            </div>
                        </div>
                    </div>
                );

            case 'accordion':
                const accordionStep = editedStep as AccordionStep;
                return (
                    <div className="space-y-3">
                        <div className="flex items-center justify-between">
                            <Label className="text-sm font-bold text-slate-300">Akordiyon Maddeleri</Label>
                            <Button size="sm" onClick={() => addToArray('items')} className="bg-indigo-600 hover:bg-indigo-500 text-white text-xs font-bold">
                                <PlusCircle className="mr-1.5 h-3.5 w-3.5" /> Madde Ekle
                            </Button>
                        </div>
                        {(accordionStep.items || []).map((item: any, index: number) => (
                            <div key={`acc-${index}`} className="p-4 rounded-xl bg-slate-900 border border-white/10 space-y-3">
                                <div className="flex items-center justify-between">
                                    <span className="text-xs font-bold text-indigo-400 font-mono">Madde #{index + 1}</span>
                                    <Button variant="ghost" size="sm" onClick={() => removeFromArray('items', index)} className="text-rose-400 hover:text-rose-300 h-7 text-xs">
                                        <Trash2 className="h-3.5 w-3.5 mr-1" /> Sil
                                    </Button>
                                </div>
                                <Input 
                                    value={item.title || ''} 
                                    onChange={e => handleArrayChange('items', index, 'title', e.target.value)} 
                                    placeholder="Başlık..." 
                                    className="bg-slate-950 border-white/10 font-bold"
                                />
                                <Textarea 
                                    value={item.content || ''} 
                                    onChange={e => handleArrayChange('items', index, 'content', e.target.value)} 
                                    placeholder="İçerik..." 
                                    className="bg-slate-950 border-white/10 min-h-[70px] text-sm"
                                />
                            </div>
                        ))}
                    </div>
                );

            case 'miniGame': {
                const gameStep = editedStep as MiniGameStep;
                const questions = gameStep.questions || [];
                
                const ALL_TEMPLATES = [
                    // 🧠 Anahtar Kavram Oyunları
                    { id: 'eslesen-ciftler', name: 'Eşleşen Çiftler', icon: '🎴', category: 'kavram', desc: 'Kapalı hafıza kartlarını açıp kavram ile tanımını eşleştirme' },
                    { id: 'eslestir', name: 'Kavram Eşleştirme', icon: '🔗', category: 'kavram', desc: 'Kavramları sağdaki tanımlarla eşleştirme' },
                    { id: 'adam-asmaca', name: 'Adam Asmaca', icon: '🚀', category: 'kavram', desc: 'Tanımı verilen anahtar kavramın harflerini tahmin etme' },
                    { id: 'anagram', name: 'Karışık Harfler', icon: '🔤', category: 'kavram', desc: 'Karışık harfleri sıraya dizerek anahtar kavramı oluşturma' },
                    { id: 'kelime-avi', name: 'Kelime Avı', icon: '🔍', category: 'kavram', desc: 'Harf tablosunda gizlenmiş anahtar kavramları bulma' },
                    { id: 'bulmaca', name: 'Çapraz Bulmaca', icon: '🧩', category: 'kavram', desc: 'Adımdaki kavram ve tanımlarla otomatik kare bulmaca' },
                    { id: 'dogru-yanlis', name: 'Doğru / Yanlış', icon: '⚡', category: 'kavram', desc: 'Hızlı akan ifadeleri anında değerlendirme' },

                    // 🎯 Test & Soru Oyunları
                    { id: 'carkifelek', name: 'Çarkıfelek', icon: '🎡', category: 'soru', desc: 'Puanlı çark çevirme ve soru cevaplama' },
                    { id: 'kutuyu-ac', name: 'Kutuyu Aç', icon: '🎁', category: 'soru', desc: 'Gizemli kutu seçimi ve soru açma' },
                    { id: 'penalti', name: 'Penaltı Atışı', icon: '⚽', category: 'soru', desc: 'Doğru şıkkın olduğu köşeye 90\'a şut' },
                    { id: 'balon', name: 'Balon Patlatma', icon: '🎈', category: 'soru', desc: 'Uçan renkli şık balonlarını patlatma' },
                    { id: 'kostebek', name: 'Köstebek Vurmaca', icon: '🦔', category: 'soru', desc: 'Doğru şıkkı tutan köstebeklere vurma' },
                    { id: 'kule', name: 'Kule Kur', icon: '🏗️', category: 'soru', desc: 'Doğru bildikçe vinçten blokları kuleye dizme' },
                    { id: 'kirmizi-isik', name: 'Kırmızı Işık Yeşil Işık', icon: '🚦', category: 'soru', desc: 'Yeşil ışıkta soruyu bilip hedefe koşma' },
                    { id: 'milyoner', name: 'Milyoner', icon: '💰', category: 'soru', desc: 'Para basamaklı bilgi yarışması' },
                    { id: 'yarisma', name: 'Bilgi Yarışması', icon: '🏆', category: 'soru', desc: 'Sınıf içi takımlı veya bireysel yarışma' },
                ];

                const isConceptTemplate = ['eslesen-ciftler', 'eslestir', 'adam-asmaca', 'anagram', 'kelime-avi', 'bulmaca'].includes(gameStep.gameTemplate || '');

                const handleExtractQuestionsFromText = async (
                    sourceType: 'previousStep' | 'sourceText' | 'custom',
                    mode: 'questions' | 'concepts' = 'questions'
                ) => {
                    let textToUse = '';
                    if (sourceType === 'previousStep') {
                        textToUse = context?.previousStepText || '';
                    } else if (sourceType === 'sourceText') {
                        textToUse = context?.sourceText || '';
                    } else {
                        textToUse = customTextForQuestions.trim();
                    }

                    if (!textToUse.trim()) {
                        toast({
                            title: "Metin Bulunamadı",
                            description: sourceType === 'previousStep' 
                                ? "Bir önceki adımda metin bulunamadı. Lütfen 'Metin Yapıştır' ile içeriği girin veya konunun kaynak metnini kullanın."
                                : "Lütfen analiz edilecek metni girin.",
                            variant: "destructive"
                        });
                        return;
                    }

                    setIsExtractingQuestions(true);
                    try {
                        const result = await extractGameQuestions({
                            text: textToUse,
                            count: mode === 'concepts' ? miniGameConceptCount : miniGameQuestionCount,
                            mode: mode,
                            topicTitle: context?.topicTitle
                        });

                        if (result.error || !result.questions || result.questions.length === 0) {
                            toast({
                                title: mode === 'concepts' ? "Kavramlar Çıkarılamadı" : "Soru Çıkarılamadı",
                                description: result.error || "Metinden geçerli içerik üretilemedi.",
                                variant: "destructive"
                            });
                            return;
                        }

                        const finalizedQuestions = (result.questions || []).map(q => {
                            if (mode === 'questions' && Array.isArray(q.options) && q.options.length >= 2) {
                                const correctText = q.options[q.correctAnswerIndex ?? 0] || q.options[0];
                                const shuffledOpts = [...q.options].sort(() => 0.5 - Math.random());
                                const correctIdx = shuffledOpts.indexOf(correctText);
                                return {
                                    ...q,
                                    options: shuffledOpts,
                                    correctAnswerIndex: correctIdx >= 0 ? correctIdx : 0
                                };
                            }
                            return q;
                        });

                        handleValueChange('questions', finalizedQuestions);

                        // Eğer kavram modu seçildiyse ve şablon soru şablonuysa otomatik Eşleşen Çiftler'e ayarla
                        if (mode === 'concepts' && !isConceptTemplate) {
                            handleValueChange('gameTemplate', 'eslesen-ciftler');
                        }

                        toast({
                            title: mode === 'concepts' ? "Anahtar Kavramlar Çıkarıldı! 🧠🎉" : `${result.questions.length} Test Sorusu Başarıyla Çıkarıldı! 🎯🎉`,
                            description: mode === 'concepts' 
                                ? `Metinden ${result.questions.length} adet anahtar kavram ve tanımı oyuna aktarıldı (Eşleşen Çiftler, Eşleştirme, Adam Asmaca vb.).`
                                : `Metinden ${result.questions.length} adet soru oyuna eklendi (Şıklar rastgele dağıtıldı).`
                        });
                        setShowCustomTextInput(false);
                    } catch (err: any) {
                        toast({
                            title: "Hata",
                            description: err?.message || "İşlem sırasında bir sorun oluştu.",
                            variant: "destructive"
                        });
                    } finally {
                        setIsExtractingQuestions(false);
                    }
                };

                const addQuestion = () => {
                    const randomCorrectIdx = Math.floor(Math.random() * 4);
                    const defaultDistractors = ['Çeldirici 1', 'Çeldirici 2', 'Çeldirici 3'];
                    const testOptions = [
                        ...defaultDistractors.slice(0, randomCorrectIdx),
                        'Doğru Cevap',
                        ...defaultDistractors.slice(randomCorrectIdx)
                    ];
                    const newQ: MiniGameQuestion = {
                        id: `q-${Date.now()}`,
                        question: isConceptTemplate ? 'Kavramın tanımı veya açıklamasını buraya yazın...' : 'Yeni soru metnini buraya yazın...',
                        options: isConceptTemplate ? ['Anahtar Kavram', 'Çeldirici 1', 'Çeldirici 2', 'Çeldirici 3'] : testOptions,
                        correctAnswerIndex: isConceptTemplate ? 0 : randomCorrectIdx
                    };
                    handleValueChange('questions', [...questions, newQ]);
                };

                const shuffleAllQuestionOptions = () => {
                    const updated = questions.map(q => {
                        if (!Array.isArray(q.options) || q.options.length < 2) return q;
                        const correctText = q.options[q.correctAnswerIndex ?? 0] || q.options[0];
                        const shuffledOpts = [...q.options].sort(() => 0.5 - Math.random());
                        const correctIdx = shuffledOpts.indexOf(correctText);
                        return {
                            ...q,
                            options: shuffledOpts,
                            correctAnswerIndex: correctIdx >= 0 ? correctIdx : 0
                        };
                    });
                    handleValueChange('questions', updated);
                    toast({
                        title: "Şıklar Karıştırıldı! 🔀",
                        description: "Tüm soruların şıkları ve doğru cevap yerleri başarıyla rastgele dağıtıldı."
                    });
                };

                const updateQuestion = (index: number, updatedFields: Partial<MiniGameQuestion>) => {
                    const updated = questions.map((q, idx) => idx === index ? { ...q, ...updatedFields } : q);
                    handleValueChange('questions', updated);
                };

                const removeQuestion = (index: number) => {
                    handleValueChange('questions', questions.filter((_, idx) => idx !== index));
                };

                const updateOption = (qIndex: number, optIndex: number, val: string) => {
                    const q = questions[qIndex];
                    if (!q) return;
                    const opts = [...(q.options || [])];
                    opts[optIndex] = val;
                    updateQuestion(qIndex, { options: opts });
                };

                const filteredTemplates = ALL_TEMPLATES.filter(tpl => {
                    if (templateCategoryTab === 'all') return true;
                    return tpl.category === templateCategoryTab;
                });

                return (
                    <div className="space-y-6">
                        {/* ══ METİNDEN OTOMATİK KAVRAM & SORU ÇIKARMA SİHİRBAZI ══ */}
                        <div className="p-4 rounded-2xl bg-gradient-to-r from-indigo-950/80 via-purple-950/70 to-slate-900 border border-indigo-500/40 space-y-3.5 shadow-xl">
                            <div className="flex flex-wrap items-center justify-between gap-2">
                                <div className="flex items-center gap-2.5">
                                    <span className="p-2 bg-yellow-500/20 rounded-xl text-yellow-300 border border-yellow-500/30 shadow-inner">
                                        <Sparkles className="w-4 h-4 animate-pulse" />
                                    </span>
                                    <div>
                                        <div className="text-xs font-black text-white flex items-center gap-2">
                                            Slayt Metninden Otomatik Etkinlik Oluştur
                                            <span className="text-[10px] font-bold text-amber-300 bg-amber-950/80 border border-amber-500/40 px-2 py-0.5 rounded-full">
                                                %100 Metne Sadık AI
                                            </span>
                                        </div>
                                        <div className="text-[11px] text-slate-400">
                                            Az önce anlatılan slayttaki anahtar kavramları veya pekiştirme sorularını otomatik çıkarır.
                                        </div>
                                    </div>
                                </div>

                                <Button
                                    type="button"
                                    size="sm"
                                    variant="ghost"
                                    onClick={() => setShowCustomTextInput(!showCustomTextInput)}
                                    className="text-slate-300 hover:text-white hover:bg-white/10 text-xs font-semibold rounded-xl h-8 px-2.5 gap-1 border border-white/10"
                                >
                                    <Wand2 className="w-3.5 h-3.5 text-cyan-400" />
                                    <span>Metin Yapıştır</span>
                                </Button>
                            </div>

                            {/* Önceki Adım Metni Varsa Önizleme */}
                            {context?.previousStepText && (
                                <div className="p-2.5 bg-slate-950/70 rounded-xl border border-white/5 text-[11px] text-slate-300 flex items-start gap-2">
                                    <span className="font-bold text-amber-400 shrink-0">📄 Önceki Adım Metni:</span>
                                    <span className="line-clamp-2 text-slate-400 italic">"{context.previousStepText}"</span>
                                </div>
                            )}

                            {/* Hızlı AI Çıkarma Butonları - 2 Ana Mod */}
                            <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5 pt-1">
                                {/* 🧠 Mod 1: Anahtar Kavramlar & Tanımlar */}
                                <div className="p-3 bg-fuchsia-950/40 border border-fuchsia-500/30 rounded-xl space-y-2 flex flex-col justify-between">
                                    <div>
                                        <div className="flex flex-wrap items-center justify-between gap-1.5 text-xs font-black text-fuchsia-300">
                                            <span className="flex items-center gap-1.5">
                                                <span>🧠</span> Anahtar Kavram Oyunları
                                            </span>
                                            {/* Kavram Sayısı Belirleme Butonları */}
                                            <div className="flex items-center gap-1 bg-fuchsia-950/80 px-1.5 py-0.5 rounded-lg border border-fuchsia-500/40">
                                                <span className="text-[10px] text-fuchsia-300 font-bold">Kavram:</span>
                                                {[4, 8, 12, 16].map(cnt => (
                                                    <button
                                                        key={cnt}
                                                        type="button"
                                                        onClick={() => setMiniGameConceptCount(cnt)}
                                                        className={cn(
                                                            "px-1.5 py-0.5 rounded text-[10px] font-bold transition-all cursor-pointer",
                                                            miniGameConceptCount === cnt
                                                                ? "bg-fuchsia-500 text-white font-black shadow-sm"
                                                                : "text-fuchsia-200/70 hover:bg-fuchsia-500/20 hover:text-white"
                                                        )}
                                                    >
                                                        {cnt}
                                                    </button>
                                                ))}
                                            </div>
                                        </div>
                                        <p className="text-[10px] text-fuchsia-200/70 leading-tight mt-0.5">
                                            Eşleşen Çiftler (Hafıza), Eşleştirme, Adam Asmaca, Karışık Harfler ve Bulmaca için {miniGameConceptCount} adet kavram ve tanım çıkarır.
                                        </p>
                                    </div>
                                    <div className="flex flex-wrap items-center gap-1.5 pt-1">
                                        {context?.previousStepText && (
                                            <Button
                                                type="button"
                                                size="sm"
                                                disabled={isExtractingQuestions}
                                                onClick={() => handleExtractQuestionsFromText('previousStep', 'concepts')}
                                                className="bg-fuchsia-600 hover:bg-fuchsia-500 text-white font-bold text-xs rounded-lg h-7 px-2.5 gap-1 shadow-md cursor-pointer"
                                                title={`Bir önceki slayttan ${miniGameConceptCount} anahtar kavram çıkar`}
                                            >
                                                {isExtractingQuestions ? <Loader2 className="w-3 h-3 animate-spin" /> : <Sparkles className="w-3 h-3" />}
                                                <span>Önceki Adımdan ({miniGameConceptCount} Kavram)</span>
                                            </Button>
                                        )}
                                        {context?.sourceText && (
                                            <Button
                                                type="button"
                                                size="sm"
                                                variant="outline"
                                                disabled={isExtractingQuestions}
                                                onClick={() => handleExtractQuestionsFromText('sourceText', 'concepts')}
                                                className="border-fuchsia-500/40 text-fuchsia-300 hover:bg-fuchsia-600/20 text-xs font-bold rounded-lg h-7 px-2 cursor-pointer"
                                            >
                                                {context?.isUnitFlow ? `Üniteden (${miniGameConceptCount} Kavram)` : `Kaynak Metinden (${miniGameConceptCount} Kavram)`}
                                            </Button>
                                        )}
                                    </div>
                                </div>

                                {/* 🎯 Mod 2: Test & Çoktan Seçmeli Sorular */}
                                <div className="p-3 bg-amber-950/40 border border-amber-500/30 rounded-xl space-y-2 flex flex-col justify-between">
                                    <div>
                                        <div className="flex flex-wrap items-center justify-between gap-1.5 text-xs font-black text-amber-300">
                                            <span className="flex items-center gap-1.5">
                                                <span>🎯</span> Soru & Test Oyunları
                                            </span>
                                            {/* Soru Sayısı Belirleme Butonları */}
                                            <div className="flex items-center gap-1 bg-amber-950/80 px-1.5 py-0.5 rounded-lg border border-amber-500/40">
                                                <span className="text-[10px] text-amber-300 font-bold">Sayı:</span>
                                                {[3, 5, 7, 10].map(cnt => (
                                                    <button
                                                        key={cnt}
                                                        type="button"
                                                        onClick={() => setMiniGameQuestionCount(cnt)}
                                                        className={cn(
                                                            "px-1.5 py-0.5 rounded text-[10px] font-bold transition-all cursor-pointer",
                                                            miniGameQuestionCount === cnt
                                                                ? "bg-amber-500 text-slate-950 font-black shadow-sm"
                                                                : "text-amber-200/70 hover:bg-amber-500/20 hover:text-white"
                                                        )}
                                                    >
                                                        {cnt}
                                                    </button>
                                                ))}
                                            </div>
                                        </div>
                                        <p className="text-[10px] text-amber-200/70 leading-tight mt-0.5">
                                            Çarkıfelek, Kutuyu Aç, Oyun Arenası için {miniGameQuestionCount} adet çoktan seçmeli ve boşluk doldurma sorusu üretir.
                                        </p>
                                    </div>
                                    <div className="flex flex-wrap items-center gap-1.5 pt-1">
                                        {context?.previousStepText && (
                                            <Button
                                                type="button"
                                                size="sm"
                                                disabled={isExtractingQuestions}
                                                onClick={() => handleExtractQuestionsFromText('previousStep', 'questions')}
                                                className="bg-amber-600 hover:bg-amber-500 text-slate-950 font-bold text-xs rounded-lg h-7 px-2.5 gap-1 shadow-md cursor-pointer"
                                                title={`Bir önceki slayt cümlelerinden ${miniGameQuestionCount} soru üret`}
                                            >
                                                {isExtractingQuestions ? <Loader2 className="w-3 h-3 animate-spin" /> : <FileText className="w-3 h-3" />}
                                                <span>Önceki Adımdan {miniGameQuestionCount} Soru Üret</span>
                                            </Button>
                                        )}
                                        {context?.sourceText && (
                                            <Button
                                                type="button"
                                                size="sm"
                                                variant="outline"
                                                disabled={isExtractingQuestions}
                                                onClick={() => handleExtractQuestionsFromText('sourceText', 'questions')}
                                                className="border-amber-500/40 text-amber-300 hover:bg-amber-600/20 text-xs font-bold rounded-lg h-7 px-2 cursor-pointer"
                                            >
                                                Kaynak Metinden ({miniGameQuestionCount} Soru)
                                            </Button>
                                        )}
                                    </div>
                                </div>
                            </div>

                            {/* Özel Metin Yapıştırma Alanı */}
                            {showCustomTextInput && (
                                <div className="p-3 bg-slate-950/90 rounded-xl border border-white/10 space-y-2 animate-in fade-in-50 duration-200">
                                    <Label className="text-xs font-bold text-slate-300">
                                        Etkinlik içeriği çıkarmak istediğiniz metni buraya yapıştırın:
                                    </Label>
                                    <Textarea
                                        value={customTextForQuestions}
                                        onChange={e => setCustomTextForQuestions(e.target.value)}
                                        placeholder="Örn: Tevhid, Allah'ın bir ve tek olduğuna inanmaktır. İhlas ise ibadetleri sadece Allah rızası için yapmaktır..."
                                        className="bg-slate-900 border-white/10 text-xs min-h-[70px] rounded-xl text-white font-medium"
                                    />
                                    <div className="flex items-center justify-between gap-2">
                                        <Button
                                            type="button"
                                            size="sm"
                                            variant="ghost"
                                            onClick={() => setShowCustomTextInput(false)}
                                            className="text-slate-400 text-xs h-7"
                                        >
                                            İptal
                                        </Button>
                                        <div className="flex items-center gap-2">
                                            <Button
                                                type="button"
                                                size="sm"
                                                disabled={isExtractingQuestions || !customTextForQuestions.trim()}
                                                onClick={() => handleExtractQuestionsFromText('custom', 'concepts')}
                                                className="bg-fuchsia-600 hover:bg-fuchsia-500 text-white font-bold text-xs h-7 px-3 rounded-lg gap-1 cursor-pointer"
                                            >
                                                <span>🧠 {miniGameConceptCount} Kavram Çıkar</span>
                                            </Button>
                                            <Button
                                                type="button"
                                                size="sm"
                                                disabled={isExtractingQuestions || !customTextForQuestions.trim()}
                                                onClick={() => handleExtractQuestionsFromText('custom', 'questions')}
                                                className="bg-amber-600 hover:bg-amber-500 text-slate-950 font-bold text-xs h-7 px-3 rounded-lg gap-1 cursor-pointer"
                                            >
                                                <span>🎯 {miniGameQuestionCount} Test Sorusu Çıkar</span>
                                            </Button>
                                        </div>
                                    </div>
                                </div>
                            )}
                        </div>

                        {/* Şablon Seçimi */}
                        <div className="space-y-2.5">
                            <div className="flex flex-wrap items-center justify-between gap-2">
                                <Label className="text-sm font-bold text-amber-400 flex items-center gap-2">
                                    <Gamepad2 className="w-4 h-4" /> Oyun Şablonu Seçin ({ALL_TEMPLATES.length} Oyun)
                                </Label>

                                {/* Kategori Filtre Butonları */}
                                <div className="flex items-center bg-slate-900 p-1 rounded-xl border border-white/10 text-xs">
                                    <button
                                        type="button"
                                        onClick={() => setTemplateCategoryTab('all')}
                                        className={cn(
                                            "px-2.5 py-1 rounded-lg font-bold transition-all",
                                            templateCategoryTab === 'all' ? "bg-indigo-600 text-white shadow-sm" : "text-slate-400 hover:text-white"
                                        )}
                                    >
                                        Tümü ({ALL_TEMPLATES.length})
                                    </button>
                                    <button
                                        type="button"
                                        onClick={() => setTemplateCategoryTab('kavram')}
                                        className={cn(
                                            "px-2.5 py-1 rounded-lg font-bold transition-all flex items-center gap-1",
                                            templateCategoryTab === 'kavram' ? "bg-fuchsia-600 text-white shadow-sm" : "text-slate-400 hover:text-white"
                                        )}
                                    >
                                        <span>🧠</span>
                                        <span>Anahtar Kavram ({ALL_TEMPLATES.filter(t => t.category === 'kavram').length})</span>
                                    </button>
                                    <button
                                        type="button"
                                        onClick={() => setTemplateCategoryTab('soru')}
                                        className={cn(
                                            "px-2.5 py-1 rounded-lg font-bold transition-all flex items-center gap-1",
                                            templateCategoryTab === 'soru' ? "bg-amber-600 text-slate-950 shadow-sm" : "text-slate-400 hover:text-white"
                                        )}
                                    >
                                        <span>🎯</span>
                                        <span>Test & Soru ({ALL_TEMPLATES.filter(t => t.category === 'soru').length})</span>
                                    </button>
                                </div>
                            </div>

                            <div className="grid grid-cols-2 sm:grid-cols-3 md:grid-cols-4 gap-2.5">
                                {filteredTemplates.map(tpl => {
                                    const isSelected = (gameStep.gameTemplate || 'carkifelek') === tpl.id;
                                    return (
                                        <button
                                            type="button"
                                            key={tpl.id}
                                            onClick={() => handleValueChange('gameTemplate', tpl.id)}
                                            className={cn(
                                                "p-3 rounded-2xl border text-left flex flex-col gap-1.5 transition-all duration-200 relative overflow-hidden",
                                                isSelected 
                                                    ? tpl.category === 'kavram'
                                                        ? "bg-gradient-to-br from-fuchsia-500/20 to-pink-500/20 border-fuchsia-400/80 shadow-lg shadow-fuchsia-500/10 ring-2 ring-fuchsia-400/40"
                                                        : "bg-gradient-to-br from-amber-500/20 to-orange-500/20 border-amber-400/80 shadow-lg shadow-amber-500/10 ring-2 ring-amber-400/30" 
                                                    : "bg-slate-900/80 border-white/10 hover:border-white/20 hover:bg-slate-800/60"
                                            )}
                                        >
                                            <div className="flex items-center justify-between">
                                                <div className="flex items-center gap-2">
                                                    <span className="text-2xl">{tpl.icon}</span>
                                                    <span className="font-bold text-sm text-white">{tpl.name}</span>
                                                </div>
                                                <span className={cn(
                                                    "text-[10px] px-1.5 py-0.5 rounded-full font-bold",
                                                    tpl.category === 'kavram' ? "bg-fuchsia-500/20 text-fuchsia-300" : "bg-amber-500/20 text-amber-300"
                                                )}>
                                                    {tpl.category === 'kavram' ? 'Kavram' : 'Test'}
                                                </span>
                                            </div>
                                            <span className="text-[11px] text-slate-400 leading-tight">{tpl.desc}</span>
                                        </button>
                                    );
                                })}
                            </div>
                        </div>

                        {/* Zamanlama & Oyuncu Modu Bilgisi */}
                        <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5 p-3.5 bg-slate-900/60 rounded-2xl border border-white/10">
                            <div className="flex items-center gap-3">
                                <div className="p-2 rounded-xl bg-emerald-500/10 text-emerald-400 border border-emerald-500/20 shrink-0">
                                    <Clock className="w-4 h-4" />
                                </div>
                                <div>
                                    <div className="text-xs font-bold text-slate-200">⏱️ İleriye Doğru Sayım (Kronometre)</div>
                                    <div className="text-[11px] text-slate-400">Geri sayım ve zaman baskısı yoktur. Süre dolma engeli olmadan rahatça çözülür.</div>
                                </div>
                            </div>
                            <div className="flex items-center gap-3">
                                <div className="p-2 rounded-xl bg-amber-500/10 text-amber-400 border border-amber-500/20 shrink-0">
                                    <Users className="w-4 h-4" />
                                </div>
                                <div>
                                    <div className="text-xs font-bold text-slate-200">👤 Varsayılan: Tek Kişilik Başlar</div>
                                    <div className="text-[11px] text-slate-400">İstenirse tahtada üst bardan tek tıkla 2, 3 veya 4 takımlı yarışmaya çevrilebilir.</div>
                                </div>
                            </div>
                        </div>

                        {/* Sorular / Kavramlar Listesi */}
                        <div className="space-y-4">
                            <div className="flex items-center justify-between">
                                <div className="flex items-center gap-2">
                                    <Label className="text-sm font-bold text-slate-200">
                                        {isConceptTemplate ? `🧠 Anahtar Kavramlar & Tanımlar (${questions.length})` : `🎯 Oyun Soruları (${questions.length})`}
                                    </Label>
                                    <span className="text-[11px] text-slate-400">
                                        {isConceptTemplate ? 'Önerilen: 4 - 8 kavram' : 'Önerilen: 3 - 6 soru'}
                                    </span>
                                </div>
                                <div className="flex items-center gap-2">
                                    {!isConceptTemplate && questions.length > 0 && (
                                        <Button
                                            type="button"
                                            size="sm"
                                            variant="outline"
                                            onClick={shuffleAllQuestionOptions}
                                            className="text-xs font-semibold rounded-xl border-amber-500/30 text-amber-300 hover:bg-amber-500/10 gap-1.5 h-8"
                                            title="Tüm soruların şıklarını ve doğru cevap yerlerini rastgele dağıtır"
                                        >
                                            <Shuffle className="h-3.5 w-3.5" /> Şıkları Karıştır
                                        </Button>
                                    )}
                                    <Button 
                                        size="sm" 
                                        onClick={addQuestion} 
                                        className={cn(
                                            "text-white font-bold text-xs rounded-xl shadow-md gap-1.5",
                                            isConceptTemplate 
                                                ? "bg-gradient-to-r from-fuchsia-600 to-pink-600 hover:from-fuchsia-500 hover:to-pink-500" 
                                                : "bg-gradient-to-r from-amber-500 to-orange-500 hover:from-amber-400 hover:to-orange-400 text-slate-950"
                                        )}
                                    >
                                        <PlusCircle className="h-3.5 w-3.5" /> {isConceptTemplate ? 'Kavram Ekle' : 'Soru Ekle'}
                                    </Button>
                                </div>
                            </div>

                            {questions.map((q, qIdx) => (
                                <div key={q.id || qIdx} className="p-4 rounded-2xl bg-slate-900 border border-white/10 space-y-3">
                                    <div className="flex items-center justify-between">
                                        <div className="flex items-center gap-2">
                                            <span className={cn(
                                                "flex items-center justify-center w-6 h-6 rounded-lg font-black text-xs border",
                                                isConceptTemplate 
                                                    ? "bg-fuchsia-500/20 text-fuchsia-300 border-fuchsia-500/30" 
                                                    : "bg-amber-500/20 text-amber-300 border-amber-500/30"
                                            )}>
                                                {qIdx + 1}
                                            </span>
                                            <span className="text-xs font-bold text-slate-300">
                                                {isConceptTemplate ? `Kavram #${qIdx + 1}` : `Soru #${qIdx + 1}`}
                                            </span>
                                        </div>
                                        <Button 
                                            variant="ghost" 
                                            size="sm" 
                                            onClick={() => removeQuestion(qIdx)} 
                                            className="text-rose-400 hover:text-rose-300 hover:bg-rose-500/10 h-7 px-2 text-xs rounded-lg"
                                        >
                                            <Trash2 className="h-3.5 w-3.5 mr-1" /> {isConceptTemplate ? 'Kavramı Sil' : 'Soruyu Sil'}
                                        </Button>
                                    </div>

                                    {/* Soru / Tanım Metni */}
                                    <div>
                                        <Label className="text-[11px] font-semibold text-slate-400 mb-1 block">
                                            {isConceptTemplate 
                                                ? 'Tanım / İpucu (Akıllı tahtada kartın veya ipucunun üzerinde görünecek açıklama)' 
                                                : 'Soru Metni'}
                                        </Label>
                                        <Textarea
                                            value={q.question || ''}
                                            onChange={e => updateQuestion(qIdx, { question: e.target.value })}
                                            placeholder={isConceptTemplate ? "Örn: Allah'ın bir ve tek olduğuna, eşi ve benzeri olmadığına inanmak..." : "Soru metnini yazın..."}
                                            className="bg-slate-950 border-white/10 text-sm min-h-[60px] rounded-xl font-medium"
                                        />
                                    </div>

                                    {/* Şıklar / Kavramlar */}
                                    <div className="space-y-2 pt-1">
                                        <div className="flex items-center justify-between">
                                            <Label className="text-[11px] font-semibold text-slate-400">
                                                {isConceptTemplate 
                                                    ? 'Anahtar Kavram & Çeldiriciler (Yeşil olan doğru kavram adıdır)' 
                                                    : 'Şıklar (Doğru şıkkı işaretleyin)'}
                                            </Label>
                                            <span className="text-[10px] text-amber-400 font-medium">Yeşil olan doğru cevaptır</span>
                                        </div>
                                        <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                                            {(q.options || ['A', 'B', 'C', 'D']).map((opt, optIdx) => {
                                                const isCorrect = (q.correctAnswerIndex ?? 0) === optIdx;
                                                const letter = String.fromCharCode(65 + optIdx);
                                                return (
                                                    <div 
                                                        key={optIdx} 
                                                        className={cn(
                                                            "flex items-center gap-2 p-2 rounded-xl border transition-all",
                                                            isCorrect 
                                                                ? "bg-emerald-950/40 border-emerald-500/50 ring-1 ring-emerald-500/30" 
                                                                : "bg-slate-950 border-white/10"
                                                        )}
                                                    >
                                                        <button
                                                            type="button"
                                                            onClick={() => updateQuestion(qIdx, { correctAnswerIndex: optIdx })}
                                                            className={cn(
                                                                "flex shrink-0 items-center justify-center w-7 h-7 rounded-lg text-xs font-black transition-all",
                                                                isCorrect 
                                                                    ? "bg-emerald-500 text-white shadow-md shadow-emerald-500/30" 
                                                                    : "bg-slate-800 text-slate-400 hover:bg-slate-700 hover:text-white"
                                                            )}
                                                            title="Doğru kavram / cevap olarak işaretle"
                                                        >
                                                            {isCorrect ? '✓' : letter}
                                                        </button>
                                                        <Input
                                                            value={opt}
                                                            onChange={e => updateOption(qIdx, optIdx, e.target.value)}
                                                            placeholder={isConceptTemplate ? (isCorrect ? "Örn: Tevhid (Doğru Kavram)" : "Çeldirici kavram...") : `${letter} şıkkı...`}
                                                            className="bg-transparent border-0 h-8 p-1 text-xs focus-visible:ring-0 text-white font-semibold"
                                                        />
                                                    </div>
                                                );
                                            })}
                                        </div>
                                    </div>
                                </div>
                            ))}
                        </div>
                    </div>
                );
            }

            case 'openEndedQuestions': {
                const openQuestions = (editedStep as OpenEndedQuestionsStep).questions || [];
                const timerSeconds = (editedStep as OpenEndedQuestionsStep).timerSeconds ?? 60;

                const handleExtractOpenEndedFromText = async (source: 'previousStep' | 'sourceText' | 'custom') => {
                    let textToUse = '';
                    if (source === 'previousStep') textToUse = context?.previousStepText || '';
                    else if (source === 'sourceText') textToUse = context?.sourceText || '';
                    else if (source === 'custom') textToUse = customTextForQuestions;

                    if (!textToUse.trim()) {
                        toast({
                            title: "Metin Bulunamadı",
                            description: source === 'previousStep' 
                                ? "Önceki adımda kullanılabilecek metin içeriği bulunamadı." 
                                : "Lütfen analiz edilecek bir metin girin.",
                            variant: "destructive"
                        });
                        return;
                    }

                    setIsExtractingQuestions(true);
                    try {
                        const result = await extractOpenEndedQuestions({
                            text: textToUse,
                            count: 3,
                            topicTitle: context?.topicTitle
                        });

                        if (result.error || !result.questions || result.questions.length === 0) {
                            toast({
                                title: "Soru Üretilemedi",
                                description: result.error || "Metinden açık uçlu soru üretilemedi.",
                                variant: "destructive"
                            });
                            return;
                        }

                        handleValueChange('questions', result.questions);
                        toast({
                            title: "3 Açık Uçlu Soru Hazırlandı! 💭🎉",
                            description: `Metinden 3 adet düşündürücü soru, düşünme ipucu ve model cevap aktarıldı.`
                        });
                        setShowCustomTextInput(false);
                    } catch (err: any) {
                        toast({
                            title: "Hata",
                            description: err?.message || "İşlem sırasında bir sorun oluştu.",
                            variant: "destructive"
                        });
                    } finally {
                        setIsExtractingQuestions(false);
                    }
                };

                const addQuestion = () => {
                    const newQ: OpenEndedQuestionItem = {
                        id: `open-q-${Date.now()}`,
                        question: 'Konuyla ilgili kısa bir ön açıklama ve ardından düşündürücü soru metnini buraya yazın...',
                        hint: 'Düşünmeye yönlendirecek ipucu...',
                        modelAnswer: 'Beklenen model cevap açıklaması...',
                        keywords: ['Kavram 1', 'Kavram 2']
                    };
                    handleValueChange('questions', [...openQuestions, newQ]);
                };

                const updateQuestion = (index: number, fields: Partial<OpenEndedQuestionItem>) => {
                    const updated = openQuestions.map((q, idx) => idx === index ? { ...q, ...fields } : q);
                    handleValueChange('questions', updated);
                };

                const removeQuestion = (index: number) => {
                    handleValueChange('questions', openQuestions.filter((_, idx) => idx !== index));
                };

                return (
                    <div className="space-y-6">
                        {/* ══ METİNDEN 3 AÇIK UÇLU SORU ÇIKARMA SİHİRBAZI ══ */}
                        <div className="p-4 rounded-2xl bg-gradient-to-r from-amber-950/80 via-orange-950/70 to-slate-900 border border-amber-500/40 space-y-3.5 shadow-xl">
                            <div className="flex flex-wrap items-center justify-between gap-2">
                                <div className="flex items-center gap-2.5">
                                    <span className="p-2 bg-amber-500/20 rounded-xl text-amber-300 border border-amber-500/30 shadow-inner">
                                        <Sparkles className="w-4 h-4 animate-pulse" />
                                    </span>
                                    <div>
                                        <div className="text-xs font-black text-white flex items-center gap-2">
                                            Slayt / Konu Metninden 3 Açık Uçlu Soru Çıkar
                                            <span className="text-[10px] font-bold text-amber-300 bg-amber-950/80 border border-amber-500/40 px-2 py-0.5 rounded-full">
                                                Düşün - Tartış - Keşfet
                                            </span>
                                        </div>
                                        <div className="text-[11px] text-slate-400">
                                            Önceki slayttaki veya ders konusundaki metni analiz ederek MEB kazanımına uygun 3 düşündürücü soru, ipucu ve model cevap üretir.
                                        </div>
                                    </div>
                                </div>

                                <Button
                                    type="button"
                                    size="sm"
                                    variant="ghost"
                                    onClick={() => setShowCustomTextInput(!showCustomTextInput)}
                                    className="text-slate-300 hover:text-white hover:bg-white/10 text-xs font-semibold rounded-xl h-8 px-2.5 gap-1 border border-white/10 cursor-pointer"
                                >
                                    <Wand2 className="w-3.5 h-3.5 text-cyan-400" />
                                    <span>Metin Yapıştır</span>
                                </Button>
                            </div>

                            {/* Önceki Adım Metni Varsa Önizleme */}
                            {context?.previousStepText && (
                                <div className="p-2.5 bg-slate-950/70 rounded-xl border border-white/5 text-[11px] text-slate-300 flex items-start gap-2">
                                    <span className="font-bold text-amber-400 shrink-0">📄 Önceki Adım Metni:</span>
                                    <span className="line-clamp-2 text-slate-400 italic">"{context.previousStepText}"</span>
                                </div>
                            )}

                            {/* Hızlı AI Çıkarma Butonları */}
                            <div className="flex flex-wrap items-center gap-2 pt-1">
                                {context?.previousStepText && (
                                    <Button
                                        type="button"
                                        size="sm"
                                        disabled={isExtractingQuestions}
                                        onClick={() => handleExtractOpenEndedFromText('previousStep')}
                                        className="bg-gradient-to-r from-amber-600 to-orange-600 hover:from-amber-500 hover:to-orange-500 text-white font-black text-xs rounded-xl h-8 px-3.5 gap-1.5 shadow-md cursor-pointer"
                                        title="Bir önceki slaytın metninden 3 açık uçlu soru çıkar"
                                    >
                                        {isExtractingQuestions ? <Loader2 className="w-3.5 h-3.5 animate-spin" /> : <Sparkles className="w-3.5 h-3.5" />}
                                        <span>📄 Önceki Adım Metninden 3 Soru Üret</span>
                                    </Button>
                                )}

                                {context?.sourceText && (
                                    <Button
                                        type="button"
                                        size="sm"
                                        variant="outline"
                                        disabled={isExtractingQuestions}
                                        onClick={() => handleExtractOpenEndedFromText('sourceText')}
                                        className="border-amber-500/40 text-amber-300 hover:bg-amber-600/20 text-xs font-bold rounded-xl h-8 px-3 cursor-pointer"
                                    >
                                        Kaynak Metinden Üret
                                    </Button>
                                )}
                            </div>

                            {/* Özel Metin Yapıştırma Alanı */}
                            {showCustomTextInput && (
                                <div className="space-y-2 p-3 bg-slate-950/90 rounded-xl border border-cyan-500/30 animate-in fade-in-50">
                                    <Label className="text-[11px] font-bold text-cyan-300">
                                        Soruların Üretileceği Özel Metin / Paragraf:
                                    </Label>
                                    <Textarea
                                        value={customTextForQuestions}
                                        onChange={e => setCustomTextForQuestions(e.target.value)}
                                        placeholder="Kitaptan veya konudan bir paragraf yapıştırın..."
                                        rows={3}
                                        className="bg-slate-900 border-white/10 text-xs text-white"
                                    />
                                    <div className="flex justify-end gap-2">
                                        <Button
                                            type="button"
                                            size="sm"
                                            variant="ghost"
                                            onClick={() => setShowCustomTextInput(false)}
                                            className="text-xs h-7 cursor-pointer"
                                        >
                                            İptal
                                        </Button>
                                        <Button
                                            type="button"
                                            size="sm"
                                            disabled={isExtractingQuestions || !customTextForQuestions.trim()}
                                            onClick={() => handleExtractOpenEndedFromText('custom')}
                                            className="bg-cyan-600 hover:bg-cyan-500 text-white font-bold text-xs h-7 px-3 cursor-pointer"
                                        >
                                            {isExtractingQuestions ? <Loader2 className="w-3 h-3 animate-spin mr-1" /> : null}
                                            Bu Metinden 3 Soru Üret
                                        </Button>
                                    </div>
                                </div>
                            )}
                        </div>

                        {/* ══ SÜRE VE GENEL AYARLAR ══ */}
                        <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 p-4 rounded-2xl bg-slate-900/60 border border-white/10">
                            <div>
                                <Label className="text-xs font-bold text-slate-300">Başlık / Etiket</Label>
                                <Input
                                    value={editedStep.title || ''}
                                    onChange={e => handleValueChange('title', e.target.value)}
                                    placeholder="💭 Düşün, Tartış, Keşfet!"
                                    className="bg-slate-950 border-white/10 text-xs text-white mt-1 h-9 rounded-xl"
                                />
                            </div>

                            <div>
                                <Label className="text-xs font-bold text-slate-300 flex items-center gap-1.5">
                                    <Clock className="w-3.5 h-3.5 text-amber-400" /> Tartışma Sayacı (Saniye)
                                </Label>
                                <Select
                                    value={String(timerSeconds)}
                                    onValueChange={val => handleValueChange('timerSeconds', parseInt(val))}
                                >
                                    <SelectTrigger className="bg-slate-950 border-white/10 text-xs text-white mt-1 h-9 rounded-xl">
                                        <SelectValue placeholder="Süre seçin..." />
                                    </SelectTrigger>
                                    <SelectContent className="bg-slate-950 border-white/15 text-white">
                                        <SelectItem value="0">Süresiz (Sayaç Yok)</SelectItem>
                                        <SelectItem value="30">30 Saniye (Hızlı Fikir)</SelectItem>
                                        <SelectItem value="60">60 Saniye (1 Dakika - Önerilen)</SelectItem>
                                        <SelectItem value="90">90 Saniye (1.5 Dakika)</SelectItem>
                                        <SelectItem value="120">120 Saniye (2 Dakika Derin Tartışma)</SelectItem>
                                    </SelectContent>
                                </Select>
                            </div>
                        </div>

                        {/* ══ 3 SORU LİSTESİ ══ */}
                        <div className="space-y-4">
                            <div className="flex items-center justify-between">
                                <Label className="text-xs font-black text-amber-300 uppercase tracking-wider flex items-center gap-1.5">
                                    <MessageSquare className="w-4 h-4" /> Açık Uçlu Sorular ({openQuestions.length})
                                </Label>
                                <Button
                                    type="button"
                                    size="sm"
                                    onClick={addQuestion}
                                    className="bg-indigo-600 hover:bg-indigo-500 text-white text-xs font-bold rounded-xl h-8 px-3 gap-1 cursor-pointer"
                                >
                                    <PlusCircle className="w-3.5 h-3.5" /> Soru Ekle
                                </Button>
                            </div>

                            {openQuestions.map((q, qIdx) => (
                                <div key={q.id || qIdx} className="p-4 rounded-2xl bg-slate-900/80 border border-white/10 space-y-3 relative group">
                                    <div className="flex items-center justify-between">
                                        <div className="flex items-center gap-2">
                                            <span className="flex items-center justify-center w-6 h-6 rounded-lg bg-amber-500/20 text-amber-400 font-black text-xs border border-amber-500/30">
                                                {qIdx + 1}
                                            </span>
                                            <Select
                                                value={q.difficulty || (qIdx === 0 ? 'kolay' : qIdx === 1 ? 'orta' : 'zor')}
                                                onValueChange={val => updateQuestion(qIdx, { difficulty: val })}
                                            >
                                                <SelectTrigger className="bg-slate-950 border-white/10 text-[11px] font-bold text-white h-7 px-2 rounded-lg w-32">
                                                    <SelectValue />
                                                </SelectTrigger>
                                                <SelectContent className="bg-slate-950 border-white/15 text-white">
                                                    <SelectItem value="kolay">🟢 Kolay Seviye</SelectItem>
                                                    <SelectItem value="orta">🟡 Orta Seviye</SelectItem>
                                                    <SelectItem value="zor">🔴 Biraz Zor</SelectItem>
                                                </SelectContent>
                                            </Select>
                                        </div>
                                        <Button
                                            type="button"
                                            size="sm"
                                            variant="ghost"
                                            onClick={() => removeQuestion(qIdx)}
                                            className="h-7 w-7 p-0 text-slate-500 hover:text-rose-400 hover:bg-rose-500/10 rounded-lg cursor-pointer"
                                            title="Soruyu Sil"
                                        >
                                            <Trash2 className="w-3.5 h-3.5" />
                                        </Button>
                                    </div>

                                    {/* Soru Metni */}
                                    <div>
                                        <Label className="text-[11px] font-bold text-slate-300">Soru Metni (Kısa & Öz):</Label>
                                        <Textarea
                                            value={q.question || ''}
                                            onChange={e => updateQuestion(qIdx, { question: e.target.value })}
                                            placeholder="Kısa ve net soru metnini girin..."
                                            rows={2}
                                            className="bg-slate-950 border-white/10 text-xs text-white mt-1 rounded-xl"
                                        />
                                    </div>

                                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                                        {/* İpucu */}
                                        <div>
                                            <Label className="text-[11px] font-bold text-amber-300/90 flex items-center gap-1">
                                                <Lightbulb className="w-3 h-3 text-amber-400" /> Düşünme İpucu:
                                            </Label>
                                            <Input
                                                value={q.hint || ''}
                                                onChange={e => updateQuestion(qIdx, { hint: e.target.value })}
                                                placeholder="Örn: Sorumluluk ve kul hakkı boyutunu düşünün..."
                                                className="bg-slate-950 border-white/10 text-xs text-white mt-1 h-8 rounded-xl"
                                            />
                                        </div>

                                        {/* Kilit Kavramlar */}
                                        <div>
                                            <Label className="text-[11px] font-bold text-emerald-300/90 flex items-center gap-1">
                                                <Sparkles className="w-3 h-3 text-emerald-400" /> Kilit Kavramlar (Virgülle ayırın):
                                            </Label>
                                            <Input
                                                value={Array.isArray(q.keywords) ? q.keywords.join(', ') : ''}
                                                onChange={e => {
                                                    const keywords = e.target.value.split(',').map(k => k.trim()).filter(Boolean);
                                                    updateQuestion(qIdx, { keywords });
                                                }}
                                                placeholder="Örn: Adalet, Kul Hakkı"
                                                className="bg-slate-950 border-white/10 text-xs text-white mt-1 h-8 rounded-xl"
                                            />
                                        </div>
                                    </div>

                                    {/* Model Cevap */}
                                    <div>
                                        <Label className="text-[11px] font-bold text-emerald-400 flex items-center gap-1">
                                            <CheckCircle2 className="w-3 h-3" /> Model Cevap (1-2 Cümlelik Hap Cevap):
                                        </Label>
                                        <Textarea
                                            value={q.modelAnswer || ''}
                                            onChange={e => updateQuestion(qIdx, { modelAnswer: e.target.value })}
                                            placeholder="1-2 kısa cümlelik net ve hap model cevap..."
                                            rows={2}
                                            className="bg-slate-950 border-emerald-500/20 text-xs text-white mt-1 rounded-xl"
                                        />
                                    </div>
                                </div>
                            ))}
                        </div>
                    </div>
                );
            }

            case 'clozeParagraph': {
                const clozeStep = editedStep as ClozeParagraphStep;
                const paragraphWithBlanks = clozeStep.paragraphWithBlanks || '';
                const blanksList = clozeStep.blanks || [];
                const distractorsList = clozeStep.distractors || [];

                const handleExtractClozeFromText = async (source: 'previousStep' | 'sourceText' | 'custom') => {
                    let textToUse = '';
                    if (source === 'previousStep') textToUse = context?.previousStepText || '';
                    else if (source === 'sourceText') textToUse = context?.sourceText || '';
                    else if (source === 'custom') textToUse = customTextForQuestions;

                    if (!textToUse.trim()) {
                        toast({
                            title: "Metin Bulunamadı",
                            description: source === 'previousStep' 
                                ? "Önceki adımda kullanılabilecek metin içeriği bulunamadı." 
                                : "Lütfen analiz edilecek bir metin girin.",
                            variant: "destructive"
                        });
                        return;
                    }

                    setIsExtractingQuestions(true);
                    try {
                        const result = await extractClozeParagraph({
                            text: textToUse,
                            topicTitle: context?.topicTitle,
                            blankCount: clozeSentenceCount
                        });

                        if (result.error || !result.paragraphWithBlanks || result.blanks.length === 0) {
                            toast({
                                title: "Cümleler Üretilemedi",
                                description: result.error || "Metinden numaralı boşluklu cümleler oluşturulamadı.",
                                variant: "destructive"
                            });
                            return;
                        }

                        handleValueChange('paragraphWithBlanks', result.paragraphWithBlanks);
                        handleValueChange('blanks', result.blanks);
                        handleValueChange('distractors', result.distractors);
                        toast({
                            title: "Boşluklu Cümleler Hazırlandı! 🧩🎉",
                            description: `Metinden ${result.blanks.length} satır numaralı boşluklu cümle ve çeldiriciler aktarıldı.`
                        });
                        setShowCustomTextInput(false);
                    } catch (err: any) {
                        toast({
                            title: "Hata",
                            description: err?.message || "İşlem sırasında bir sorun oluştu.",
                            variant: "destructive"
                        });
                    } finally {
                        setIsExtractingQuestions(false);
                    }
                };

                const addBlank = () => {
                    const nextId = String(blanksList.length + 1);
                    const newB: ClozeBlankItem = {
                        id: nextId,
                        targetWord: 'Yeni Kavram',
                        hint: `${nextId}. boşluk için ipucu...`
                    };
                    handleValueChange('blanks', [...blanksList, newB]);
                };

                const updateBlank = (index: number, fields: Partial<ClozeBlankItem>) => {
                    const updated = blanksList.map((b, idx) => idx === index ? { ...b, ...fields } : b);
                    handleValueChange('blanks', updated);
                };

                const removeBlank = (index: number) => {
                    handleValueChange('blanks', blanksList.filter((_, idx) => idx !== index));
                };

                return (
                    <div className="space-y-6">
                        {/* ══ METİNDEN PARAGRAF VE BOŞLUK ÇIKARMA SİHİRBAZI ══ */}
                        <div className="p-4 rounded-2xl bg-gradient-to-r from-emerald-950/80 via-teal-950/70 to-slate-900 border border-emerald-500/40 space-y-3.5 shadow-xl">
                            <div className="flex flex-wrap items-center justify-between gap-2">
                                <div className="flex items-center gap-2.5">
                                    <span className="p-2 bg-emerald-500/20 rounded-xl text-emerald-300 border border-emerald-500/30 shadow-inner">
                                        <Sparkles className="w-4 h-4 animate-pulse" />
                                    </span>
                                    <div>
                                        <div className="text-xs font-black text-white flex items-center gap-2">
                                            Slayt / Konu Metninden Numaralı Boşluklu Cümleler Çıkar
                                            <span className="text-[10px] font-bold text-emerald-300 bg-emerald-950/80 border border-emerald-500/40 px-2 py-0.5 rounded-full">
                                                Satır Satır &amp; Cloze
                                            </span>
                                        </div>
                                        <div className="text-[11px] text-slate-400">
                                            Önceki slayttaki veya ders konusundaki metni seçtiğiniz sayıda numaralı satırlar haline getirir ve her cümlede [1], [2]... boşluğu açar.
                                        </div>
                                    </div>
                                </div>

                                <Button
                                    type="button"
                                    size="sm"
                                    variant="ghost"
                                    onClick={() => setShowCustomTextInput(!showCustomTextInput)}
                                    className="text-slate-300 hover:text-white hover:bg-white/10 text-xs font-semibold rounded-xl h-8 px-2.5 gap-1 border border-white/10 cursor-pointer"
                                >
                                    <Wand2 className="w-3.5 h-3.5 text-cyan-400" />
                                    <span>Metin Yapıştır</span>
                                </Button>
                            </div>

                            {/* Önceki Adım Metni Varsa Önizleme */}
                            {context?.previousStepText && (
                                <div className="p-2.5 bg-slate-950/70 rounded-xl border border-white/5 text-[11px] text-slate-300 flex items-start gap-2">
                                    <span className="font-bold text-emerald-400 shrink-0">📄 Önceki Adım Metni:</span>
                                    <span className="line-clamp-2 text-slate-400 italic">"{context.previousStepText}"</span>
                                </div>
                            )}

                            {/* Cümle Sayısı Seçimi & Hızlı AI Çıkarma Butonları */}
                            <div className="flex flex-wrap items-center justify-between gap-2 pt-1">
                                <div className="flex flex-wrap items-center gap-2">
                                    {context?.previousStepText && (
                                        <Button
                                            type="button"
                                            size="sm"
                                            disabled={isExtractingQuestions}
                                            onClick={() => handleExtractClozeFromText('previousStep')}
                                            className="bg-gradient-to-r from-emerald-600 to-teal-600 hover:from-emerald-500 hover:to-teal-500 text-white font-black text-xs rounded-xl h-8 px-3.5 gap-1.5 shadow-md cursor-pointer"
                                            title="Bir önceki slaytın metninden satır satır boşluklu cümleler oluştur"
                                        >
                                            {isExtractingQuestions ? <Loader2 className="w-3.5 h-3.5 animate-spin" /> : <Sparkles className="w-3.5 h-3.5" />}
                                            <span>📄 Önceki Adımdan {clozeSentenceCount} Cümle Üret</span>
                                        </Button>
                                    )}

                                    {context?.sourceText && (
                                        <Button
                                            type="button"
                                            size="sm"
                                            variant="outline"
                                            disabled={isExtractingQuestions}
                                            onClick={() => handleExtractClozeFromText('sourceText')}
                                            className="border-emerald-500/40 text-emerald-300 hover:bg-emerald-600/20 text-xs font-bold rounded-xl h-8 px-3 cursor-pointer"
                                        >
                                            Kaynak Metinden ({clozeSentenceCount})
                                        </Button>
                                    )}
                                </div>

                                <div className="flex items-center gap-1.5 bg-slate-950/80 px-2.5 py-1 rounded-xl border border-emerald-500/30">
                                    <span className="text-[11px] font-bold text-emerald-300 whitespace-nowrap">Cümle Sayısı:</span>
                                    <div className="flex items-center gap-1">
                                        {[3, 4, 5, 6, 7, 8].map(cnt => (
                                            <button
                                                key={cnt}
                                                type="button"
                                                onClick={() => setClozeSentenceCount(cnt)}
                                                className={cn(
                                                    "w-6 h-6 rounded-lg text-[11px] font-black transition-all cursor-pointer",
                                                    clozeSentenceCount === cnt
                                                        ? "bg-emerald-500 text-slate-950 shadow-sm scale-105"
                                                        : "text-slate-300 hover:bg-white/10 hover:text-white"
                                                )}
                                            >
                                                {cnt}
                                            </button>
                                        ))}
                                    </div>
                                </div>
                            </div>

                            {/* Özel Metin Yapıştırma Alanı */}
                            {showCustomTextInput && (
                                <div className="space-y-2 p-3 bg-slate-950/90 rounded-xl border border-cyan-500/30 animate-in fade-in-50">
                                    <Label className="text-[11px] font-bold text-cyan-300">
                                        Paragrafın Üretileceği Özel Metin:
                                    </Label>
                                    <Textarea
                                        value={customTextForQuestions}
                                        onChange={e => setCustomTextForQuestions(e.target.value)}
                                        placeholder="Kitaptan veya konudan bir metin yapıştırın..."
                                        rows={3}
                                        className="bg-slate-900 border-white/10 text-xs text-white"
                                    />
                                    <div className="flex justify-end gap-2">
                                        <Button
                                            type="button"
                                            size="sm"
                                            variant="ghost"
                                            onClick={() => setShowCustomTextInput(false)}
                                            className="text-xs h-7 cursor-pointer"
                                        >
                                            İptal
                                        </Button>
                                        <Button
                                            type="button"
                                            size="sm"
                                            disabled={isExtractingQuestions || !customTextForQuestions.trim()}
                                            onClick={() => handleExtractClozeFromText('custom')}
                                            className="bg-cyan-600 hover:bg-cyan-500 text-white font-bold text-xs h-7 px-3 cursor-pointer"
                                        >
                                            {isExtractingQuestions ? <Loader2 className="w-3.5 h-3.5 animate-spin mr-1" /> : null}
                                            Bu Metinden Paragraf Üret
                                        </Button>
                                    </div>
                                </div>
                            )}
                        </div>

                        {/* ══ GENEL AYARLAR ══ */}
                        <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 p-4 rounded-2xl bg-slate-900/60 border border-white/10">
                            <div>
                                <Label className="text-xs font-bold text-slate-300">Başlık / Etiket</Label>
                                <Input
                                    value={editedStep.title || ''}
                                    onChange={e => handleValueChange('title', e.target.value)}
                                    placeholder="🧩 Paragraf Boşluk Doldurma"
                                    className="bg-slate-950 border-white/10 text-xs text-white mt-1 h-9 rounded-xl"
                                />
                            </div>

                            <div>
                                <Label className="text-xs font-bold text-slate-300">Yönerge Metni</Label>
                                <Input
                                    value={clozeStep.description || ''}
                                    onChange={e => handleValueChange('description', e.target.value)}
                                    placeholder="Boşluklara uygun kavramları yerleştiriniz:"
                                    className="bg-slate-950 border-white/10 text-xs text-white mt-1 h-9 rounded-xl"
                                />
                            </div>
                        </div>

                        {/* ══ BOŞLUKLU CÜMLELER (HER SATIR 1 CÜMLE) ══ */}
                        <div className="p-4 rounded-2xl bg-slate-900/80 border border-white/10 space-y-2">
                            <div className="flex flex-wrap items-center justify-between gap-2">
                                <Label className="text-xs font-bold text-emerald-300 flex items-center gap-1.5">
                                    <FileText className="w-4 h-4" /> Boşluklu Cümleler (Her satıra 1 cümle: [1], [2], [3]...):
                                </Label>
                                <span className="text-[11px] text-slate-400">
                                    Önizlemede her satır otomatik 1, 2, 3... şeklinde numaralı kart olur.
                                </span>
                            </div>
                            <Textarea
                                value={paragraphWithBlanks}
                                onChange={e => handleValueChange('paragraphWithBlanks', e.target.value)}
                                placeholder={"İslam dininde [1], önemli bir mali ibadettir.\nBu ibadet dinen [2] hükmündedir.\nKişinin [3] miktarı mala sahip olması şarttır."}
                                rows={Math.max(4, Math.min(9, blanksList.length + 1))}
                                className="bg-slate-950 border-white/10 text-xs sm:text-sm text-white leading-relaxed rounded-xl font-medium"
                            />
                        </div>

                        {/* ══ BOŞLUKLAR LİSTESİ ══ */}
                        <div className="space-y-3">
                            <div className="flex items-center justify-between">
                                <Label className="text-xs font-black text-emerald-300 uppercase tracking-wider flex items-center gap-1.5">
                                    <CheckCircle2 className="w-4 h-4" /> Boşlukların Doğru Cevapları ({blanksList.length})
                                </Label>
                                <Button
                                    type="button"
                                    size="sm"
                                    onClick={addBlank}
                                    className="bg-emerald-600 hover:bg-emerald-500 text-white text-xs font-bold rounded-xl h-8 px-3 gap-1 cursor-pointer"
                                >
                                    <PlusCircle className="w-3.5 h-3.5" /> Boşluk Ekle
                                </Button>
                            </div>

                            <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
                                {blanksList.map((b, bIdx) => (
                                    <div key={b.id || bIdx} className="p-3.5 rounded-xl bg-slate-900/80 border border-white/10 space-y-2 relative">
                                        <div className="flex items-center justify-between">
                                            <span className="flex items-center gap-1.5 text-xs font-black text-emerald-400">
                                                <span className="w-5 h-5 rounded-md bg-emerald-500/20 flex items-center justify-center text-[11px] border border-emerald-500/40">
                                                    {b.id}
                                                </span>
                                                <span>[{b.id}] Numaralı Boşluk</span>
                                            </span>
                                            <Button
                                                type="button"
                                                size="sm"
                                                variant="ghost"
                                                onClick={() => removeBlank(bIdx)}
                                                className="h-6 w-6 p-0 text-slate-500 hover:text-rose-400 hover:bg-rose-500/10 rounded-md cursor-pointer"
                                                title="Boşluğu Sil"
                                            >
                                                <Trash2 className="w-3.5 h-3.5" />
                                            </Button>
                                        </div>

                                        <div className="space-y-1.5">
                                            <div>
                                                <Label className="text-[10px] font-bold text-slate-300">Doğru Kelime (Hedef):</Label>
                                                <Input
                                                    value={b.targetWord || ''}
                                                    onChange={e => updateBlank(bIdx, { targetWord: e.target.value })}
                                                    placeholder="Örn: zekât"
                                                    className="bg-slate-950 border-white/10 text-xs text-white h-7 px-2 mt-0.5 rounded-lg font-bold"
                                                />
                                            </div>

                                            <div>
                                                <Label className="text-[10px] font-bold text-amber-300/90">İpucu (Opsiyonel):</Label>
                                                <Input
                                                    value={b.hint || ''}
                                                    onChange={e => updateBlank(bIdx, { hint: e.target.value })}
                                                    placeholder="Örn: İslam'ın 5 şartından biri..."
                                                    className="bg-slate-950 border-white/10 text-xs text-white h-7 px-2 mt-0.5 rounded-lg"
                                                />
                                            </div>
                                        </div>
                                    </div>
                                ))}
                            </div>
                        </div>

                        {/* ══ ÇELDİRİCİ KELİMELER ══ */}
                        <div className="p-4 rounded-2xl bg-slate-900/80 border border-white/10 space-y-2">
                            <Label className="text-xs font-bold text-slate-300 flex items-center gap-1.5">
                                <Sparkles className="w-4 h-4 text-purple-400" /> Çeldirici Kelimeler (Kelime havuzunu zenginleştirmek için, virgülle ayırın):
                            </Label>
                            <Input
                                value={distractorsList.join(', ')}
                                onChange={e => {
                                    const items = e.target.value.split(',').map(s => s.trim()).filter(Boolean);
                                    handleValueChange('distractors', items);
                                }}
                                placeholder="Örn: sadaka, vacip, oruç"
                                className="bg-slate-950 border-white/10 text-xs text-white h-9 rounded-xl"
                            />
                            <p className="text-[11px] text-slate-500">
                                Bu kelimeler alt havuzda yer alır ancak hiçbir boşluğun doğru cevabı değildir.
                            </p>
                        </div>
                    </div>
                );
            }

            case 'categorySort': {
                const sortStep = editedStep as CategorySortStep;
                const categoriesList = sortStep.categories || [];
                const itemsList = sortStep.items || [];

                const handleExtractSortFromText = async (source: 'previousStep' | 'sourceText' | 'custom') => {
                    let textToUse = '';
                    if (source === 'previousStep') textToUse = context?.previousStepText || '';
                    else if (source === 'sourceText') textToUse = context?.sourceText || '';
                    else if (source === 'custom') textToUse = customTextForQuestions;

                    if (!textToUse.trim()) {
                        toast({
                            title: "Metin Bulunamadı",
                            description: source === 'previousStep' 
                                ? "Önceki adımda kullanılabilecek metin içeriği bulunamadı." 
                                : "Lütfen analiz edilecek bir metin girin.",
                            variant: "destructive"
                        });
                        return;
                    }

                    setIsExtractingQuestions(true);
                    try {
                        const result = await extractCategorySorting({
                            text: textToUse,
                            topicTitle: context?.topicTitle,
                        });

                        if (result.error || result.categories.length === 0 || result.items.length === 0) {
                            toast({
                                title: "Kategori Oyunu Üretilemedi",
                                description: result.error || "Metinden kategori ve maddeler oluşturulamadı.",
                                variant: "destructive"
                            });
                            return;
                        }

                        if (result.title) handleValueChange('title', result.title);
                        if (result.description) handleValueChange('description', result.description);
                        handleValueChange('categories', result.categories);
                        handleValueChange('items', result.items);
                        toast({
                            title: "Kategori Yerleştirme Oyunu Hazırlandı! 📁🎉",
                            description: `Metinden ${result.categories.length} kategori ve ${result.items.length} madde çıkarıldı.`
                        });
                        setShowCustomTextInput(false);
                    } catch (err: any) {
                        toast({
                            title: "Hata",
                            description: err?.message || "İşlem sırasında bir sorun oluştu.",
                            variant: "destructive"
                        });
                    } finally {
                        setIsExtractingQuestions(false);
                    }
                };

                const addCategory = () => {
                    const nextId = `cat-${categoriesList.length + 1}`;
                    const colors = ['emerald', 'amber', 'indigo', 'rose', 'cyan', 'purple'];
                    const newCat: CategorySortCategory = {
                        id: nextId,
                        name: `Yeni Kategori ${categoriesList.length + 1}`,
                        badge: 'Grup',
                        description: '',
                        color: colors[categoriesList.length % colors.length]
                    };
                    handleValueChange('categories', [...categoriesList, newCat]);
                };

                const updateCategory = (index: number, fields: Partial<CategorySortCategory>) => {
                    const updated = categoriesList.map((c, idx) => idx === index ? { ...c, ...fields } : c);
                    handleValueChange('categories', updated);
                };

                const removeCategory = (index: number) => {
                    const removedCat = categoriesList[index];
                    const updatedCats = categoriesList.filter((_, idx) => idx !== index);
                    handleValueChange('categories', updatedCats);
                    // Bu kategoriye bağlı maddeleri ilk kategoriye ata
                    if (removedCat && updatedCats.length > 0) {
                        const updatedItems = itemsList.map(it => it.categoryId === removedCat.id ? { ...it, categoryId: updatedCats[0].id } : it);
                        handleValueChange('items', updatedItems);
                    }
                };

                const addItem = () => {
                    const nextId = `item-${itemsList.length + 1}`;
                    const defaultCatId = categoriesList[0]?.id || 'cat-1';
                    const newItem: CategorySortItem = {
                        id: nextId,
                        text: 'Yeni Örnek Madde',
                        categoryId: defaultCatId,
                        hint: ''
                    };
                    handleValueChange('items', [...itemsList, newItem]);
                };

                const updateItem = (index: number, fields: Partial<CategorySortItem>) => {
                    const updated = itemsList.map((it, idx) => idx === index ? { ...it, ...fields } : it);
                    handleValueChange('items', updated);
                };

                const removeItem = (index: number) => {
                    handleValueChange('items', itemsList.filter((_, idx) => idx !== index));
                };

                return (
                    <div className="space-y-6">
                        {/* ══ AI KATEGORİ VE MADDE ÇIKARMA SİHİRBAZI ══ */}
                        <div className="p-4 rounded-2xl bg-gradient-to-r from-purple-950/80 via-indigo-950/70 to-slate-900 border border-purple-500/40 space-y-3.5 shadow-xl">
                            <div className="flex flex-wrap items-center justify-between gap-2">
                                <div className="flex items-center gap-2.5">
                                    <span className="p-2 bg-purple-500/20 rounded-xl text-purple-300 border border-purple-500/30 shadow-inner">
                                        <Sparkles className="w-4 h-4 animate-pulse" />
                                    </span>
                                    <div>
                                        <div className="text-xs font-black text-white flex items-center gap-2">
                                            Konu Metninden Kategorilere Yerleştirme Oyunu Üret
                                            <span className="text-[10px] font-bold text-purple-300 bg-purple-950/80 border border-purple-500/40 px-2 py-0.5 rounded-full">
                                                Sınıflandırma & Gruplama
                                            </span>
                                        </div>
                                        <div className="text-[11px] text-slate-400">
                                            Önceki slayttaki metni analiz ederek 2-4 kategori (örn: Farz, Vacip, Sünnet) ve sürüklenip yerleştirilecek maddeleri otomatik çıkarır.
                                        </div>
                                    </div>
                                </div>

                                <Button
                                    type="button"
                                    size="sm"
                                    variant="ghost"
                                    onClick={() => setShowCustomTextInput(!showCustomTextInput)}
                                    className="text-slate-300 hover:text-white hover:bg-white/10 text-xs font-semibold rounded-xl h-8 px-2.5 gap-1 border border-white/10 cursor-pointer"
                                >
                                    <Wand2 className="w-3.5 h-3.5 text-cyan-400" />
                                    <span>Metin Yapıştır</span>
                                </Button>
                            </div>

                            {/* Önceki Adım Metni Varsa Önizleme */}
                            {context?.previousStepText && (
                                <div className="p-2.5 bg-slate-950/70 rounded-xl border border-white/5 text-[11px] text-slate-300 flex items-start gap-2">
                                    <span className="font-bold text-purple-400 shrink-0">📄 Önceki Adım Metni:</span>
                                    <span className="line-clamp-2 text-slate-400 italic">"{context.previousStepText}"</span>
                                </div>
                            )}

                            {/* Hızlı AI Çıkarma Butonları */}
                            <div className="flex flex-wrap items-center gap-2 pt-1">
                                {context?.previousStepText && (
                                    <Button
                                        type="button"
                                        size="sm"
                                        disabled={isExtractingQuestions}
                                        onClick={() => handleExtractSortFromText('previousStep')}
                                        className="bg-gradient-to-r from-purple-600 to-indigo-600 hover:from-purple-500 hover:to-indigo-500 text-white font-black text-xs rounded-xl h-8 px-3.5 gap-1.5 shadow-md cursor-pointer"
                                        title="Bir önceki slaytın metninden kategori oyunu oluştur"
                                    >
                                        {isExtractingQuestions ? <Loader2 className="w-3.5 h-3.5 animate-spin" /> : <Sparkles className="w-3.5 h-3.5" />}
                                        <span>📄 Önceki Adımdan Kategori Oyunu Üret</span>
                                    </Button>
                                )}

                                {context?.sourceText && (
                                    <Button
                                        type="button"
                                        size="sm"
                                        variant="outline"
                                        disabled={isExtractingQuestions}
                                        onClick={() => handleExtractSortFromText('sourceText')}
                                        className="border-purple-500/40 text-purple-300 hover:bg-purple-600/20 text-xs font-bold rounded-xl h-8 px-3 cursor-pointer"
                                    >
                                        Kaynak Metinden Üret
                                    </Button>
                                )}
                            </div>

                            {/* Özel Metin Yapıştırma Alanı */}
                            {showCustomTextInput && (
                                <div className="space-y-2 p-3 bg-slate-950/90 rounded-xl border border-cyan-500/30 animate-in fade-in-50">
                                    <Label className="text-[11px] font-bold text-cyan-300">
                                        Kategorilerin Çıkarılacağı Özel Metin:
                                    </Label>
                                    <Textarea
                                        value={customTextForQuestions}
                                        onChange={e => setCustomTextForQuestions(e.target.value)}
                                        placeholder="Kitaptan veya konudan bir metin yapıştırın..."
                                        rows={3}
                                        className="bg-slate-900 border-white/10 text-xs text-white"
                                    />
                                    <div className="flex justify-end gap-2">
                                        <Button
                                            type="button"
                                            size="sm"
                                            variant="ghost"
                                            onClick={() => setShowCustomTextInput(false)}
                                            className="text-xs h-7 cursor-pointer"
                                        >
                                            İptal
                                        </Button>
                                        <Button
                                            type="button"
                                            size="sm"
                                            disabled={isExtractingQuestions || !customTextForQuestions.trim()}
                                            onClick={() => handleExtractSortFromText('custom')}
                                            className="bg-cyan-600 hover:bg-cyan-500 text-white font-bold text-xs h-7 px-3 cursor-pointer"
                                        >
                                            {isExtractingQuestions ? <Loader2 className="w-3.5 h-3.5 animate-spin mr-1" /> : null}
                                            Bu Metinden Kategori Oyunu Üret
                                        </Button>
                                    </div>
                                </div>
                            )}
                        </div>

                        {/* ══ GENEL AYARLAR ══ */}
                        <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 p-4 rounded-2xl bg-slate-900/60 border border-white/10">
                            <div>
                                <Label className="text-xs font-bold text-slate-300">Oyun Başlığı</Label>
                                <Input
                                    value={editedStep.title || ''}
                                    onChange={e => handleValueChange('title', e.target.value)}
                                    placeholder="📁 Kategorilere Yerleştirme Oyunu"
                                    className="bg-slate-950 border-white/10 text-xs text-white mt-1 h-9 rounded-xl"
                                />
                            </div>

                            <div>
                                <Label className="text-xs font-bold text-slate-300">Yönerge Metni</Label>
                                <Input
                                    value={sortStep.description || ''}
                                    onChange={e => handleValueChange('description', e.target.value)}
                                    placeholder="Maddeleri ait oldukları kategorilere sürükleyiniz veya dokunarak yerleştiriniz:"
                                    className="bg-slate-950 border-white/10 text-xs text-white mt-1 h-9 rounded-xl"
                                />
                            </div>
                        </div>

                        {/* ══ KATEGORİLER LİSTESİ ══ */}
                        <div className="space-y-3">
                            <div className="flex items-center justify-between">
                                <Label className="text-xs font-black text-purple-300 uppercase tracking-wider flex items-center gap-1.5">
                                    <FolderKanban className="w-4 h-4" /> Hedef Kategoriler ({categoriesList.length})
                                </Label>
                                <Button
                                    type="button"
                                    size="sm"
                                    onClick={addCategory}
                                    className="bg-purple-600 hover:bg-purple-500 text-white text-xs font-bold rounded-xl h-8 px-3 gap-1 cursor-pointer"
                                >
                                    <PlusCircle className="w-3.5 h-3.5" /> Kategori Ekle
                                </Button>
                            </div>

                            <div className="grid grid-cols-1 md:grid-cols-3 gap-3">
                                {categoriesList.map((cat, catIdx) => (
                                    <div key={cat.id || catIdx} className="p-3.5 rounded-xl bg-slate-900/80 border border-white/10 space-y-2 relative">
                                        <div className="flex items-center justify-between">
                                            <span className="text-xs font-black text-purple-300">
                                                {catIdx + 1}. Kategori
                                            </span>
                                            {categoriesList.length > 2 && (
                                                <Button
                                                    type="button"
                                                    size="sm"
                                                    variant="ghost"
                                                    onClick={() => removeCategory(catIdx)}
                                                    className="h-6 w-6 p-0 text-slate-500 hover:text-rose-400 hover:bg-rose-500/10 rounded-md cursor-pointer"
                                                    title="Kategoriyi Sil"
                                                >
                                                    <Trash2 className="w-3.5 h-3.5" />
                                                </Button>
                                            )}
                                        </div>

                                        <div className="space-y-2">
                                            <div>
                                                <Label className="text-[10px] font-bold text-slate-300">Kategori Adı:</Label>
                                                <Input
                                                    value={cat.name || ''}
                                                    onChange={e => updateCategory(catIdx, { name: e.target.value })}
                                                    placeholder="Örn: Farz Namazlar"
                                                    className="bg-slate-950 border-white/10 text-xs text-white h-7 px-2 mt-0.5 rounded-lg font-bold"
                                                />
                                            </div>

                                            <div className="grid grid-cols-2 gap-2">
                                                <div>
                                                    <Label className="text-[10px] font-bold text-slate-400">Rozet:</Label>
                                                    <Input
                                                        value={cat.badge || ''}
                                                        onChange={e => updateCategory(catIdx, { badge: e.target.value })}
                                                        placeholder="Örn: Zorunlu"
                                                        className="bg-slate-950 border-white/10 text-xs text-white h-7 px-2 mt-0.5 rounded-lg"
                                                    />
                                                </div>

                                                <div>
                                                    <Label className="text-[10px] font-bold text-slate-400">Renk:</Label>
                                                    <Select
                                                        value={cat.color || 'emerald'}
                                                        onValueChange={val => updateCategory(catIdx, { color: val })}
                                                    >
                                                        <SelectTrigger className="bg-slate-950 border-white/10 text-xs h-7 px-2 mt-0.5 rounded-lg">
                                                            <SelectValue />
                                                        </SelectTrigger>
                                                        <SelectContent className="bg-slate-900 border-white/10 text-white text-xs">
                                                            <SelectItem value="emerald">🟢 Yeşil</SelectItem>
                                                            <SelectItem value="amber">🟡 Sarı/Kehribar</SelectItem>
                                                            <SelectItem value="indigo">🔵 İndigo/Mavi</SelectItem>
                                                            <SelectItem value="rose">🔴 Gül/Kırmızı</SelectItem>
                                                            <SelectItem value="cyan">🩵 Turkuaz</SelectItem>
                                                            <SelectItem value="purple">🟣 Mor</SelectItem>
                                                        </SelectContent>
                                                    </Select>
                                                </div>
                                            </div>
                                        </div>
                                    </div>
                                ))}
                            </div>
                        </div>

                        {/* ══ MADDELER / KARTLAR LİSTESİ ══ */}
                        <div className="space-y-3">
                            <div className="flex items-center justify-between">
                                <Label className="text-xs font-black text-emerald-300 uppercase tracking-wider flex items-center gap-1.5">
                                    <Boxes className="w-4 h-4" /> Yerleştirilecek Maddeler ({itemsList.length})
                                </Label>
                                <Button
                                    type="button"
                                    size="sm"
                                    onClick={addItem}
                                    className="bg-emerald-600 hover:bg-emerald-500 text-white text-xs font-bold rounded-xl h-8 px-3 gap-1 cursor-pointer"
                                >
                                    <PlusCircle className="w-3.5 h-3.5" /> Madde Ekle
                                </Button>
                            </div>

                            <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
                                {itemsList.map((item, itIdx) => (
                                    <div key={item.id || itIdx} className="p-3.5 rounded-xl bg-slate-900/80 border border-white/10 space-y-2 relative">
                                        <div className="flex items-center justify-between">
                                            <span className="text-xs font-black text-slate-300">
                                                {itIdx + 1}. Madde Kartı
                                            </span>
                                            <Button
                                                type="button"
                                                size="sm"
                                                variant="ghost"
                                                onClick={() => removeItem(itIdx)}
                                                className="h-6 w-6 p-0 text-slate-500 hover:text-rose-400 hover:bg-rose-500/10 rounded-md cursor-pointer"
                                                title="Maddeyi Sil"
                                            >
                                                <Trash2 className="w-3.5 h-3.5" />
                                            </Button>
                                        </div>

                                        <div className="space-y-2">
                                            <div>
                                                <Label className="text-[10px] font-bold text-slate-300">Madde Metni:</Label>
                                                <Input
                                                    value={item.text || ''}
                                                    onChange={e => updateItem(itIdx, { text: e.target.value })}
                                                    placeholder="Örn: Sabah Namazının Farzı"
                                                    className="bg-slate-950 border-white/10 text-xs text-white h-7 px-2 mt-0.5 rounded-lg font-bold"
                                                />
                                            </div>

                                            <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                                                <div>
                                                    <Label className="text-[10px] font-bold text-purple-300">Ait Olduğu Kategori:</Label>
                                                    <Select
                                                        value={item.categoryId || categoriesList[0]?.id || 'cat-1'}
                                                        onValueChange={val => updateItem(itIdx, { categoryId: val })}
                                                    >
                                                        <SelectTrigger className="bg-slate-950 border-white/10 text-xs h-7 px-2 mt-0.5 rounded-lg">
                                                            <SelectValue />
                                                        </SelectTrigger>
                                                        <SelectContent className="bg-slate-900 border-white/10 text-white text-xs">
                                                            {categoriesList.map(c => (
                                                                <SelectItem key={c.id} value={c.id}>
                                                                    {c.name}
                                                                </SelectItem>
                                                            ))}
                                                        </SelectContent>
                                                    </Select>
                                                </div>

                                                <div>
                                                    <Label className="text-[10px] font-bold text-amber-300">İpucu (Opsiyonel):</Label>
                                                    <Input
                                                        value={item.hint || ''}
                                                        onChange={e => updateItem(itIdx, { hint: e.target.value })}
                                                        placeholder="Örn: 5 vakit farzdandır"
                                                        className="bg-slate-950 border-white/10 text-xs text-white h-7 px-2 mt-0.5 rounded-lg"
                                                    />
                                                </div>
                                            </div>
                                        </div>
                                    </div>
                                ))}
                            </div>
                        </div>
                    </div>
                );
            }

            default:
                return (
                    <div className="p-4 rounded-xl bg-slate-900 text-slate-400 text-sm">
                        Bu adım türü için özel alan tanımlanmadı.
                    </div>
                );
        }
    };

    return (
        <>
            <Dialog open={isOpen} onOpenChange={onOpenChange}>
                <DialogContent className="max-w-5xl w-[95vw] md:w-[90vw] lg:max-w-5xl h-[92vh] max-h-[92vh] flex flex-col p-0 bg-slate-950 border border-white/10 text-slate-100 shadow-2xl rounded-3xl overflow-hidden">
                    {/* Header */}
                    <DialogHeader className="p-6 pb-4 border-b border-white/10 bg-slate-900/60 backdrop-blur-md flex flex-row items-center justify-between">
                        <DialogDescription className="sr-only">Ders adımı düzenleme ve yapılandırma formu</DialogDescription>
                        <div className="flex items-center gap-3">
                            <div className="p-2.5 bg-gradient-to-br from-indigo-500/20 to-purple-500/20 rounded-2xl border border-indigo-500/30 text-indigo-400 shadow-md">
                                <FileEdit className="h-6 w-6" />
                            </div>
                            <div>
                                <DialogTitle className="text-xl font-black uppercase tracking-tight text-white flex items-center gap-2">
                                    {(step as any)?.id && !(step as any).id.startsWith('new-') ? 'Adımı Düzenle' : 'Yeni Adım Ekle'}
                                </DialogTitle>
                                <span className="text-xs text-slate-400 font-semibold uppercase tracking-wider">
                                    Tür: <strong className="text-indigo-300">{editedStep.type}</strong>
                                </span>
                            </div>
                        </div>

                        {libraryConfig?.enabled && (
                            <Button 
                                variant="outline" 
                                size="sm" 
                                onClick={() => setIsLibraryOpen(true)} 
                                className="border-indigo-500/30 text-indigo-300 hover:text-white hover:bg-indigo-600/20 bg-indigo-950/40 text-xs font-bold rounded-xl mr-6"
                            >
                                <Library className="mr-1.5 h-3.5 w-3.5" /> Veri Bankasından Seç
                            </Button>
                        )}
                    </DialogHeader>

                    {/* ══ AI İLE ADIMI DÜZENLE & GELİŞTİR ÇUBUĞU ══ */}
                    <div className="bg-gradient-to-r from-indigo-950/80 via-slate-900/90 to-purple-950/80 border-b border-white/10 p-3 sm:px-6 space-y-2 flex-shrink-0">
                        <div className="flex items-center justify-between">
                            <div className="flex items-center gap-2">
                                <span className="p-1 bg-yellow-500/20 rounded-lg text-yellow-300 border border-yellow-500/30">
                                    <Sparkles className="w-3.5 h-3.5 animate-pulse" />
                                </span>
                                <span className="text-xs font-black text-white">
                                    Yapay Zekâ ile Bu Adımı Düzenle / Geliştir
                                </span>
                                <span className="text-[10px] font-bold text-amber-300 bg-amber-950/60 border border-amber-500/30 px-2 py-0.5 rounded-full">
                                    Kaynak Metne Sadık AI
                                </span>
                            </div>

                            <Button
                                type="button"
                                variant="ghost"
                                size="sm"
                                onClick={() => setIsAiRefineOpen(!isAiRefineOpen)}
                                className="h-6 px-2 text-[11px] text-indigo-300 hover:text-white"
                            >
                                {isAiRefineOpen ? <ChevronUp className="w-3.5 h-3.5" /> : <ChevronDown className="w-3.5 h-3.5" />}
                            </Button>
                        </div>

                        {isAiRefineOpen && (
                            <div className="space-y-2 animate-in fade-in-50 duration-200">
                                <div className="flex gap-2">
                                    <Input
                                        value={aiRefinePrompt}
                                        onChange={(e) => setAiRefinePrompt(e.target.value)}
                                        onKeyDown={(e) => {
                                            if (e.key === 'Enter' && !e.shiftKey) {
                                                e.preventDefault();
                                                handleAiRefine();
                                            }
                                        }}
                                        placeholder="Bu adımda neyi değiştirmek istersiniz? (Örn: Maddeleri sadeleştir, 2 yeni soru ekle, çeldiricileri zorlaştır, aşamaları detaylandır)..."
                                        className="bg-slate-950/90 border-white/15 text-xs text-white placeholder:text-slate-500 h-9 rounded-xl flex-1"
                                    />
                                    <Button
                                        type="button"
                                        onClick={() => handleAiRefine()}
                                        disabled={isAiRefining || !aiRefinePrompt.trim()}
                                        className="bg-gradient-to-r from-purple-600 to-indigo-600 hover:from-purple-500 hover:to-indigo-500 text-white font-black text-xs h-9 px-4 rounded-xl shadow-md shadow-purple-950/50 flex-shrink-0 cursor-pointer disabled:opacity-40"
                                    >
                                        {isAiRefining ? (
                                            <><Loader2 className="w-3.5 h-3.5 mr-1.5 animate-spin" /> Düzenleniyor...</>
                                        ) : (
                                            <><Send className="w-3.5 h-3.5 mr-1.5" /> AI ile Güncelle</>
                                        )}
                                    </Button>
                                </div>

                                {/* Hızlı Öneri Butonları */}
                                <div className="flex items-center gap-1.5 overflow-x-auto pb-0.5">
                                    {[
                                        "Maddeleri kısalt ve daha akılda kalıcı yap",
                                        "Daha detaylı ve açıklayıcı hale getir",
                                        "1 adet daha madde / soru ekle",
                                        "Dili 6-8. sınıf seviyesine sadeleştir",
                                        "Soruları ve çeldiricileri biraz daha zorlaştır",
                                    ].map((sug, i) => (
                                        <button
                                            key={i}
                                            type="button"
                                            onClick={() => {
                                                setAiRefinePrompt(sug);
                                                handleAiRefine(sug);
                                            }}
                                            className="px-2 py-0.5 rounded-full bg-slate-950/70 hover:bg-indigo-950 border border-white/10 hover:border-indigo-400 text-slate-300 hover:text-white text-[10px] font-medium whitespace-nowrap transition-colors flex-shrink-0 cursor-pointer"
                                        >
                                            ✨ {sug}
                                        </button>
                                    ))}
                                </div>
                            </div>
                        )}
                    </div>

                    {/* Body */}
                    <ScrollArea className="flex-1 px-6 py-5">
                        <div className="space-y-5">
                            <div className="space-y-1.5">
                                <Label htmlFor="step-title" className="text-xs font-bold text-slate-300 uppercase tracking-wider">
                                    Adım Başlığı
                                </Label>
                                <Input 
                                    id="step-title" 
                                    value={editedStep.title || ''} 
                                    onChange={(e) => handleValueChange('title', e.target.value)} 
                                    className="bg-slate-950 border-white/10 h-11 text-base font-bold text-white focus:border-indigo-500"
                                    placeholder="Örn: 1. Konu Anlatımı veya Anahtar Kavramlar"
                                />
                            </div>

                            {/* Öğretmen alanları: ders planında ve içerik sağlığında kullanılır */}
                            <div className="grid grid-cols-1 gap-3 rounded-2xl border border-amber-400/20 bg-gradient-to-br from-amber-500/[0.07] via-slate-900/60 to-indigo-500/[0.08] p-3.5 sm:grid-cols-[170px_1fr]">
                                <div className="space-y-1.5">
                                    <Label htmlFor="step-duration" className="flex items-center gap-1.5 text-xs font-bold text-amber-200/90 uppercase tracking-wider">
                                        <Clock className="h-3.5 w-3.5" /> Planlanan Süre (dk)
                                    </Label>
                                    <Input
                                        id="step-duration"
                                        type="number"
                                        min={0}
                                        max={90}
                                        step={1}
                                        value={editedStep.durationMinutes ?? ''}
                                        onChange={(e) => {
                                            const raw = e.target.value;
                                            handleValueChange('durationMinutes', raw === '' ? undefined : Number(raw));
                                        }}
                                        className="bg-slate-950 border-white/10 h-10 text-sm font-black text-white focus:border-amber-400/60"
                                        placeholder={`Otomatik (~${getDefaultStepMinutes(editedStep)} dk)`}
                                    />
                                    <p className="text-[10px] leading-snug text-slate-400">
                                        Boş bırakılırsa adım türüne göre otomatik hesaplanır.
                                    </p>
                                </div>
                                <div className="space-y-1.5">
                                    <Label htmlFor="step-teacher-note" className="flex flex-wrap items-center gap-1.5 text-xs font-bold text-amber-200/90 uppercase tracking-wider">
                                        <Lightbulb className="h-3.5 w-3.5" /> Öğretmen Notu
                                        <span className="rounded-full border border-amber-400/25 bg-amber-400/10 px-1.5 py-0.5 text-[9px] font-black normal-case tracking-normal text-amber-200">
                                            Sadece ders planı &amp; öğretmen
                                        </span>
                                    </Label>
                                    <Textarea
                                        id="step-teacher-note"
                                        value={editedStep.teacherNote || ''}
                                        onChange={(e) => handleValueChange('teacherNote', e.target.value)}
                                        rows={2}
                                        className="min-h-[72px] resize-y bg-slate-950 border-white/10 text-xs leading-relaxed text-white placeholder:text-slate-500 focus:border-amber-400/60"
                                        placeholder="Örn: Bu slaytta öğrencilere soruyu sormadan önce kısa bir örnek ver; tahtaya 3 anahtar kelime yaz..."
                                    />
                                    <p className="text-[10px] leading-snug text-slate-400">
                                        Öğrenci ekranında görünmez; yayınlanan adımla birlikte saklanır.
                                    </p>
                                </div>
                            </div>

                            {renderEditorFields()}
                        </div>
                    </ScrollArea>
                    
                    {/* Footer */}
                    <DialogFooter className="p-4 px-6 border-t border-white/10 bg-slate-900/80 backdrop-blur-md flex items-center justify-between sm:justify-between">
                        <DialogClose asChild>
                            <Button type="button" variant="ghost" className="text-slate-400 hover:text-white hover:bg-white/5 rounded-xl">
                                İptal
                            </Button>
                        </DialogClose>
                        <Button 
                            onClick={handleSubmit} 
                            disabled={isSaving || !isDirty} 
                            className="bg-gradient-to-r from-emerald-600 to-green-600 hover:from-emerald-500 hover:to-green-500 text-white font-black px-7 rounded-xl shadow-lg shadow-emerald-950/50 cursor-pointer disabled:opacity-40"
                        >
                            {isSaving ? <Loader2 className="mr-2 h-4 w-4 animate-spin" /> : <Save className="mr-2 h-4 w-4" />} 
                            Değişiklikleri Kaydet
                        </Button>
                    </DialogFooter>
                </DialogContent>
            </Dialog>
            
            {libraryConfig && (
                <LibraryImportDialog 
                    isOpen={isLibraryOpen}
                    onOpenChange={setIsLibraryOpen}
                    onItemsSelected={(handleSelectFromLibrary as any)}
                    context={context || {}}
                    config={libraryConfig as any}
                />
            )}
        </>
    );
}
