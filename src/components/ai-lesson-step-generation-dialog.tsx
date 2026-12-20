'use client';

import React, { useState, useEffect } from 'react';
import { Button } from '@/components/ui/button';
import { Textarea } from '@/components/ui/textarea';
import { Label } from '@/components/ui/label';
import { useToast } from '@/hooks/use-toast';
import { 
    Loader2, Sparkles, Key, Eye, EyeOff, Save, CheckCircle2, 
    Settings2, Brain, Layers, Check, X,
    Flame, Wand2, BookOpen, Puzzle, HelpCircle, FileText, Shuffle, Target,
    ChevronDown, ChevronUp, CheckCircle, Clock, MessageSquare, Send, Lightbulb, Gamepad2, Boxes
} from 'lucide-react';
import { generateLessonContent, type GenerateLessonContentInput, type GenerateLessonContentOutput } from '@/ai/flows/generate-lesson-content';
import { generateCustomPromptStep } from '@/ai/flows/generate-custom-prompt-step';
import { generateHtmlSlide } from '@/ai/flows/generate-html-slide-flow';
import { generateConceptMap } from '@/ai/flows/generate-concept-map-flow';
import { extractOpenEndedQuestions } from '@/ai/flows/extract-open-ended-questions-flow';
import { extractClozeParagraph } from '@/ai/flows/extract-cloze-paragraph-flow';
import { extractCategorySorting } from '@/ai/flows/extract-category-sorting-flow';
import { saveSystemAiConfigAction, getSystemAiConfigAction } from '@/ai/ai-config-service';
import type { LessonStep, AnagramGameStep, TrueFalseListStep } from '@/lib/types';
import { cn, cleanQuestionText } from '@/lib/utils';

// Güncel ve Doğrulanmış Gemini Modelleri
export const FREE_GEMINI_MODELS = [
    {
        id: 'gemini-3.6-flash',
        name: 'Gemini 3.6 Flash',
        tag: '⚡ En Kararlı & Hızlı (Önerilen)',
        desc: 'Yüksek yanıt hızı, kesintisiz kararlılık ve zengin pedagojik ders tasarımı.',
        badge: 'bg-emerald-500/20 text-emerald-300 border-emerald-500/40'
    },
    {
        id: 'gemini-3.8-flash',
        name: 'Gemini 3.8 Flash',
        tag: '🚀 En Yeni Nesil Flash',
        desc: 'Google’ın en yeni amiral gemisi hızlı modeli.',
        badge: 'bg-cyan-500/20 text-cyan-300 border-cyan-500/40'
    },
    {
        id: 'gemini-3.5-flash',
        name: 'Gemini 3.5 Flash',
        tag: '💡 Yüksek Performans',
        desc: 'Pedagojik içerik, kavram ve soru üretimi için dengeli model.',
        badge: 'bg-blue-500/20 text-blue-300 border-blue-500/40'
    },
    {
        id: 'gemini-3.5-flash-lite',
        name: 'Gemini 3.5 Flash-Lite',
        tag: '🏎️ Ultra Düşük Gecikme',
        desc: 'Hızlı soru ve kavram üretimi için optimize edilmiş hafif model.',
        badge: 'bg-teal-500/20 text-teal-300 border-teal-500/40'
    },
    {
        id: 'gemini-3.1-flash-lite',
        name: 'Gemini 3.1 Flash-Lite',
        tag: '⚡ Hızlı Yanıt & Yüksek Kota',
        desc: 'Yüksek dakikalık işlem limiti ve hızlı üretim.',
        badge: 'bg-indigo-500/20 text-indigo-300 border-indigo-500/40'
    },
    {
        id: 'gemini-flash-latest',
        name: 'Gemini Flash Latest',
        tag: '🔄 Otomatik Güncel',
        desc: 'Her zaman en son kararlı Flash sürümünü otomatik çalıştırır.',
        badge: 'bg-fuchsia-500/20 text-fuchsia-300 border-fuchsia-500/40'
    },
    {
        id: 'gemini-flash-lite-latest',
        name: 'Gemini Flash-Lite Latest',
        tag: '⚡ Ultra Hızlı Flash-Lite',
        desc: 'En son optimize edilmiş hafif ve seri Flash sürümü.',
        badge: 'bg-purple-500/20 text-purple-300 border-purple-500/40'
    }
];

export type ActivityOption = {
    id: string;
    label: string;
    description: string;
    icon: React.ReactNode;
    category: 'anlatim' | 'degerlendirme';
};

export const ALL_ACTIVITY_OPTIONS: ActivityOption[] = [
    // 📖 Anlatım Modülleri (Presentation)
    { id: 'hookQuestion', label: '🤔 Merak & Giriş Sorusu', description: 'Derse başlarken öğrencilerin dikkatini çeken açık uçlu soru', icon: <HelpCircle className="w-4 h-4 text-amber-400" />, category: 'anlatim' },
    { id: 'notebookNote', label: '✏️ Defterimize Yazalım', description: 'Deftere yazılacak en kritik 3-5 kural maddesi ve zamanlayıcı', icon: <FileText className="w-4 h-4 text-emerald-400" />, category: 'anlatim' },
    { id: 'categoryTable', label: '📊 Kategori & Sınıflandırma Tablosu', description: 'Konuyu Farz, Vacip, Sünnet gibi sütunlu gruplara ayıran şık tablo', icon: <Layers className="w-4 h-4 text-emerald-400" />, category: 'anlatim' },
    { id: 'processFlow', label: '🪜 Adım Adım Yol Haritası & Süreç', description: 'Konunun basamaklarını ve sırasını gösteren etkileşimli akış', icon: <Layers className="w-4 h-4 text-blue-400" />, category: 'anlatim' },
    { id: 'conceptMatrix', label: '🔲 4 Boyutta Konu Analizi', description: 'Tanım, Amaç, Pratik ve Fayda boyutlarıyla 4’lü matris analiz', icon: <Brain className="w-4 h-4 text-purple-400" />, category: 'anlatim' },
    { id: 'conceptExplanations', label: '📌 Temel Kavram Kartları', description: 'Konunun anahtar kavramları ve sadeleştirilmiş tanımları', icon: <Brain className="w-4 h-4 text-indigo-400" />, category: 'anlatim' },
    { id: 'flashcards', label: '🎴 3D Bilgi Kartları (Flashcards)', description: 'Dokunup 3D çevrilen etkileşimli terim-tanım hafıza kartları', icon: <BookOpen className="w-4 h-4 text-emerald-400" />, category: 'anlatim' },
    { id: 'keyTakeaways', label: '💡 Anahtar Çıkarımlar & İpuçları', description: 'Dersin en önemli hap bilgileri ve sınav tüyoları', icon: <Sparkles className="w-4 h-4 text-rose-400" />, category: 'anlatim' },
    { id: 'htmlSlide', label: '💻 İnteraktif Zengin HTML Slayt', description: 'Modern Gamma/NotebookLM kalitesinde görsel slayt', icon: <FileText className="w-4 h-4 text-sky-400" />, category: 'anlatim' },
    { id: 'summary', label: '📑 Konu Özeti Başlıkları', description: 'Tüm başlıkların topluca gösterildiği genel bakış kartları ve ayrı ayrı başlık slaytları', icon: <Layers className="w-4 h-4 text-yellow-400" />, category: 'anlatim' },
    { id: 'learningObjectives', label: '🎯 Öğrenme Hedefleri', description: 'Dersin başında hedeflenen kazanımlar listesi', icon: <Target className="w-4 h-4 text-amber-400" />, category: 'anlatim' },
    { id: 'infographicTable', label: '📊 Karşılaştırma İnfografiği', description: 'Hükümleri ve türleri karşılaştıran renkli infografik tablo', icon: <Layers className="w-4 h-4 text-cyan-400" />, category: 'anlatim' },
    { id: 'visualInfographics', label: '🔄 Akış & Süreç İnfografiği', description: 'Görsel diyagramlı aşamalı süreç infografiği', icon: <Sparkles className="w-4 h-4 text-emerald-400" />, category: 'anlatim' },
    { id: 'conceptMap', label: '🧠 Kavram Haritası Şeması', description: 'Kavramlar arası ilişkileri gösteren etkileşimli görsel ağ', icon: <Brain className="w-4 h-4 text-purple-400" />, category: 'anlatim' },

    // 🎯 Değerlendirme & Oyun Modülleri (Assessment)
    { id: 'multipleChoiceQuestions', label: '🎮 Toplu Test Arenası (Yarışma & Test Oyunu)', description: 'Çoktan seçmeli yarışma ve oyun adımı (Soru sayısı ayarlanabilir, Çarkıfelek, Kutuyu Aç vb.)', icon: <Gamepad2 className="w-4 h-4 text-amber-400" />, category: 'degerlendirme' },
    { id: 'individualMcqQuestions', label: '🔘 Çoktan Seçmeli Sorular (Her Soru Ayrı Adım)', description: 'Üretilen her çoktan seçmeli soruyu ders akışına ayrı bir slayt/adım olarak ekler (Tekli MCQ)', icon: <HelpCircle className="w-4 h-4 text-violet-400" />, category: 'degerlendirme' },
    { id: 'individualFillInTheBlankQuestions', label: '✏️ Boşluk Doldurma Soruları (Her Soru Ayrı Adım)', description: 'Üretilen her boşluk doldurma cümlesini ders akışına ayrı bir adım olarak ekler (Tekli Boşluk)', icon: <FileText className="w-4 h-4 text-sky-400" />, category: 'degerlendirme' },
    { id: 'individualTrueFalseQuestions', label: '❓ Doğru / Yanlış Soruları (Her Soru Ayrı Adım)', description: 'Üretilen her doğru/yanlış ifadesini ders akışına ayrı bir adım olarak ekler (Tekli D/Y)', icon: <CheckCircle2 className="w-4 h-4 text-emerald-400" />, category: 'degerlendirme' },
    { id: 'clozeParagraph', label: '🧩 Boşluklu Cümleler (Satır Satır Cloze)', description: 'Seçilen sayıda (3-8) satır satır numaralı boşluklu cümle ve kelime taşı alıştırması üretir', icon: <FileText className="w-4 h-4 text-emerald-400" />, category: 'degerlendirme' },
    { id: 'categorySort', label: '📁 Kategorilere Yerleştirme (3D Sandık Oyunu)', description: 'Metindeki kavramları 3D sandıklara dokunarak yerleştirme oyunu olarak tek adımda toplar', icon: <Boxes className="w-4 h-4 text-purple-400" />, category: 'degerlendirme' },
    { id: 'openEndedQuestions', label: '💭 Açık Uçlu Düşün & Tartış (Spiralli Defter)', description: 'Yeni spiralli defter tasarımıyla 3 adet düşündürücü soru, ipucu ve model cevap', icon: <MessageSquare className="w-4 h-4 text-amber-400" />, category: 'degerlendirme' },
    { id: 'trueFalseQuestions', label: '✓/✗ Doğru - Yanlış Listesi (Tek Ekran)', description: 'Tek ekranda çözülen etkileşimli toplu D/Y alıştırması', icon: <CheckCircle2 className="w-4 h-4 text-purple-400" />, category: 'degerlendirme' },
    { id: 'fillInTheBlankQuestions', label: '✍️ Boşluk Doldurma Cümleleri (Toplu Paragraf)', description: 'Kilit kavramları pekiştiren seçenekli boşluk doldurma (tek adımda paragraf olarak toplanır)', icon: <HelpCircle className="w-4 h-4 text-amber-400" />, category: 'degerlendirme' },
    { id: 'anagramQuestions', label: '🔤 Anagram / Kelime Oyunu', description: 'Harfleri karışık verilen kelimeleri bulma bulmacası', icon: <Puzzle className="w-4 h-4 text-fuchsia-400" />, category: 'degerlendirme' },
    { id: 'sentenceScrambleQuestions', label: '🧩 Cümle Kurma / Düzeltme', description: 'Karışık verilen kelimeleri sıraya dizerek cümle kurma', icon: <Shuffle className="w-4 h-4 text-cyan-400" />, category: 'degerlendirme' },
];

const DEFAULT_MODULES: { [key: string]: boolean } = {};

type LessonPresetKey = 'tamDers' | 'anlatim' | 'sorular' | 'defter' | 'hizliTekrar' | 'oyun';

type LessonPreset = {
  key: LessonPresetKey;
  title: string;
  badge: string;
  description: string;
  modules: string[];
  targetTab: 'anlatim' | 'degerlendirme';
  cardClass: string;
  titleHoverClass: string;
  badgeClass: string;
};

const LESSON_PRESETS: LessonPreset[] = [
  {
    key: 'tamDers',
    title: '🌟 Tam Ders',
    badge: '9 Adım',
    description: 'Giriş, Not, Kavram, Boşluk, Oyun, Test',
    modules: [
      'hookQuestion',
      'notebookNote',
      'categoryTable',
      'conceptExplanations',
      'clozeParagraph',
      'categorySort',
      'openEndedQuestions',
      'multipleChoiceQuestions',
      'trueFalseQuestions',
    ],
    targetTab: 'anlatim',
    cardClass: 'bg-gradient-to-br from-indigo-950/60 to-purple-950/60 border-indigo-500/40 hover:border-indigo-400',
    titleHoverClass: 'group-hover:text-indigo-300',
    badgeClass: 'bg-indigo-500/20 text-indigo-300 border-indigo-500/30',
  },
  {
    key: 'anlatim',
    title: '📖 Konu Anlatımı',
    badge: '6 Adım',
    description: 'Giriş, Not, Kategori, Süreç, Kavram, Özet',
    modules: [
      'hookQuestion',
      'notebookNote',
      'categoryTable',
      'processFlow',
      'conceptExplanations',
      'keyTakeaways',
    ],
    targetTab: 'anlatim',
    cardClass: 'bg-gradient-to-br from-blue-950/60 to-cyan-950/60 border-blue-500/40 hover:border-blue-400',
    titleHoverClass: 'group-hover:text-cyan-300',
    badgeClass: 'bg-blue-500/20 text-blue-300 border-blue-500/30',
  },
  {
    key: 'sorular',
    title: '🎯 Soru & Oyunlar',
    badge: '5 Adım',
    description: 'Açık Uçlu, Boşluk, Kategori, Test, D/Y',
    modules: [
      'openEndedQuestions',
      'clozeParagraph',
      'categorySort',
      'multipleChoiceQuestions',
      'trueFalseQuestions',
    ],
    targetTab: 'degerlendirme',
    cardClass: 'bg-gradient-to-br from-purple-950/60 to-pink-950/60 border-purple-500/40 hover:border-purple-400',
    titleHoverClass: 'group-hover:text-purple-300',
    badgeClass: 'bg-purple-500/20 text-purple-300 border-purple-500/30',
  },
  {
    key: 'defter',
    title: '✏️ Defter & Kavram',
    badge: '4 Adım',
    description: 'Defter Notu, Kategori, Kavram & 3D Kart',
    modules: ['notebookNote', 'categoryTable', 'conceptExplanations', 'flashcards'],
    targetTab: 'anlatim',
    cardClass: 'bg-gradient-to-br from-emerald-950/60 to-teal-950/60 border-emerald-500/40 hover:border-emerald-400',
    titleHoverClass: 'group-hover:text-emerald-300',
    badgeClass: 'bg-emerald-500/20 text-emerald-300 border-emerald-500/30',
  },
  {
    key: 'hizliTekrar',
    title: '⚡ Hızlı Tekrar',
    badge: '5 Adım',
    description: 'Giriş, 3D Kart, Özet, D/Y, Tartışma',
    modules: ['hookQuestion', 'flashcards', 'keyTakeaways', 'trueFalseQuestions', 'openEndedQuestions'],
    targetTab: 'anlatim',
    cardClass: 'bg-gradient-to-br from-rose-950/60 to-orange-950/60 border-rose-500/40 hover:border-rose-400',
    titleHoverClass: 'group-hover:text-rose-300',
    badgeClass: 'bg-rose-500/20 text-rose-300 border-rose-500/30',
  },
  {
    key: 'oyun',
    title: '🎮 Oyun Arenası',
    badge: '5 Adım',
    description: 'Test, Kategori, Anagram, Cümle, D/Y',
    modules: [
      'multipleChoiceQuestions',
      'categorySort',
      'anagramQuestions',
      'sentenceScrambleQuestions',
      'trueFalseQuestions',
    ],
    targetTab: 'degerlendirme',
    cardClass: 'bg-gradient-to-br from-amber-950/60 to-yellow-950/60 border-amber-500/40 hover:border-amber-400',
    titleHoverClass: 'group-hover:text-amber-300',
    badgeClass: 'bg-amber-500/20 text-amber-300 border-amber-500/30',
  },
];

type AiLessonStepGenerationDialogProps = {
  isOpen: boolean;
  onOpenChange: (open: boolean) => void;
  topicTitle?: string;
  sourceText?: string;
  targetIndex?: number;
  context?: {
    topicId?: string;
    topicTitle?: string;
    sourceText?: string;
    [key: string]: any;
  } | any;
  generationType?: string | null;
  onStepsGenerated: (steps: LessonStep[], targetIndexOrContext?: any) => void;
};

export function AiLessonStepGenerationDialog({
  isOpen,
  onOpenChange,
  topicTitle: rawTopicTitle,
  sourceText: rawSourceText,
  targetIndex,
  context,
  generationType,
  onStepsGenerated,
}: AiLessonStepGenerationDialogProps) {
  const topicTitle = rawTopicTitle || context?.topicTitle || context?.title || '';
  const sourceText = rawSourceText || context?.sourceText || '';
  const [localSourceText, setLocalSourceText] = useState(sourceText || topicTitle || '');
  const [selectedModules, setSelectedModules] = useState<{ [key: string]: boolean }>({});
  const [multipleChoiceCount, setMultipleChoiceCount] = useState<number>(5);
  const [individualMcqCount, setIndividualMcqCount] = useState<number>(5);
  const [individualFitbCount, setIndividualFitbCount] = useState<number>(5);
  const [individualTfCount, setIndividualTfCount] = useState<number>(5);
  const [clozeSentenceCount, setClozeSentenceCount] = useState<number>(4);
  const [isGenerating, setIsGenerating] = useState(false);
  const [showSettings, setShowSettings] = useState(false);
  const [activeTab, setActiveTab] = useState<'prompt' | 'anlatim' | 'degerlendirme'>('prompt');
  const [isSourceTextOpen, setIsSourceTextOpen] = useState(false);
  const [customPrompt, setCustomPrompt] = useState('');
  
  const [apiKey, setApiKey] = useState(() => {
      if (typeof window !== 'undefined') {
          return localStorage.getItem('custom_gemini_api_key') || '';
      }
      return '';
  });
  
  const [selectedModel, setSelectedModel] = useState(() => {
      if (typeof window !== 'undefined') {
          const stored = localStorage.getItem('custom_gemini_model');
          const validIds = FREE_GEMINI_MODELS.map(m => m.id);
          if (stored && validIds.includes(stored)) {
              return stored;
          }
          return 'gemini-3.6-flash';
      }
      return 'gemini-3.6-flash';
  });

  const [customModelInput, setCustomModelInput] = useState('');
  const [isCustomModel, setIsCustomModel] = useState(false);
  const [showApiKeyText, setShowApiKeyText] = useState(false);
  const [isSavingSystemKey, setIsSavingSystemKey] = useState(false);
  const [isKeySaved, setIsKeySaved] = useState(false);

  const { toast } = useToast();

  useEffect(() => {
    if (isOpen) {
      setLocalSourceText(sourceText || topicTitle || '');
      setSelectedModules({}); // Başlangıçta temiz gelsin
      setIsSourceTextOpen(!sourceText || sourceText.length < 50);

      // Sistemde kayıtlı API anahtarını yükle (localStorage boşsa)
      getSystemAiConfigAction().then((cfg) => {
        if (cfg?.apiKey && typeof window !== 'undefined' && !localStorage.getItem('custom_gemini_api_key')) {
          setApiKey(cfg.apiKey);
        }
      }).catch(() => {});
    }
  }, [isOpen, sourceText, topicTitle]);

  if (!isOpen) return null;

  const handleClose = () => {
    onOpenChange(false);
  };

  const activeModelId = isCustomModel ? (customModelInput.trim() || 'gemini-3.6-flash') : selectedModel;

  const toggleModule = (id: string) => {
    setSelectedModules(prev => ({
        ...prev,
        [id]: !prev[id]
    }));
  };

  const anlatimOptions = ALL_ACTIVITY_OPTIONS.filter(opt => opt.category === 'anlatim');
  const degerlendirmeOptions = ALL_ACTIVITY_OPTIONS.filter(opt => opt.category === 'degerlendirme');

  const selectedAnlatimCount = anlatimOptions.filter(opt => selectedModules[opt.id]).length;
  const selectedDegerlendirmeCount = degerlendirmeOptions.filter(opt => selectedModules[opt.id]).length;
  const totalSelectedCount = Object.values(selectedModules).filter(Boolean).length;

  const selectAllInCategory = (category: 'anlatim' | 'degerlendirme') => {
    setSelectedModules(prev => {
        const next = { ...prev };
        ALL_ACTIVITY_OPTIONS.filter(o => o.category === category).forEach(o => {
            next[o.id] = true;
        });
        return next;
    });
  };

  const clearCategory = (category: 'anlatim' | 'degerlendirme') => {
    setSelectedModules(prev => {
        const next = { ...prev };
        ALL_ACTIVITY_OPTIONS.filter(o => o.category === category).forEach(o => {
            delete next[o.id];
        });
        return next;
    });
  };

  // Hızlı Hazır Paketler
  const applyPreset = (preset: LessonPresetKey | 'all' | 'clear') => {
    if (preset === 'all') {
        const modules: { [key: string]: boolean } = {};
        ALL_ACTIVITY_OPTIONS.forEach(opt => modules[opt.id] = true);
        setSelectedModules(modules);
        return;
    }
    if (preset === 'clear') {
        setSelectedModules({});
        return;
    }
    const definition = LESSON_PRESETS.find(item => item.key === preset);
    if (!definition) return;
    const modules: { [key: string]: boolean } = {};
    definition.modules.forEach(id => { modules[id] = true; });
    setActiveTab(definition.targetTab);
    setSelectedModules(modules);
  };

  const handleGenerateFromCustomPrompt = async (promptToUse?: string) => {
    const finalPrompt = (promptToUse || customPrompt).trim();
    if (!finalPrompt) {
        toast({ title: "Uyarı", description: "Lütfen yapay zekâdan ne üretmesini istediğinizi yazın." });
        return;
    }

    setIsGenerating(true);
    try {
        const activeKey = apiKey.trim() || undefined;
        const activeModel = activeModelId || 'gemini-3.6-flash';

        const result = await generateCustomPromptStep({
            userPrompt: finalPrompt,
            topicTitle: topicTitle || localSourceText.slice(0, 50),
            sourceText: localSourceText.trim() || undefined,
            apiKey: activeKey,
            modelName: activeModel
        });

        if (result.error) {
            toast({
                title: "Üretim Uyarısı",
                description: result.error,
                variant: "destructive"
            });
            return;
        }

        if (result.steps && result.steps.length > 0) {
            onStepsGenerated(result.steps, targetIndex ?? context);
            toast({
                title: "✅ Adımlar Başarıyla Eklendi",
                description: result.message,
            });
            handleClose();
        } else {
            toast({
                title: "Uyarı",
                description: "Yapay zekâ isteğinize uygun bir slayt adımı üretemedi.",
                variant: "destructive"
            });
        }
    } catch (err: any) {
        toast({
            title: "Üretim Hatası",
            description: err.message || "Özel adım üretilirken bir hata oluştu.",
            variant: "destructive"
        });
    } finally {
        setIsGenerating(false);
    }
  };

  const handleSaveApiKeyToSystem = async () => {
    setIsSavingSystemKey(true);
    try {
        const trimmedKey = apiKey.trim();
        const trimmedModel = activeModelId;

        if (typeof window !== 'undefined') {
            localStorage.setItem('custom_gemini_api_key', trimmedKey);
            localStorage.setItem('custom_gemini_model', trimmedModel);
        }

        const result = await saveSystemAiConfigAction({
            apiKey: trimmedKey,
            modelName: trimmedModel,
        });

        setIsKeySaved(true);
        setTimeout(() => setIsKeySaved(false), 3000);

        toast({
            title: "Sisteme Kaydedildi",
            description: result.message,
        });
    } catch (error: any) {
        toast({
            title: "Hata",
            description: "Kayıt sırasında bir hata oluştu: " + error.message,
            variant: "destructive",
        });
    } finally {
        setIsSavingSystemKey(false);
    }
  };

  const handleGenerate = async (e?: React.FormEvent) => {
    if (e) e.preventDefault();

    const trimmedText = localSourceText.trim();
    if (trimmedText.length < 3) {
      toast({ title: "Uyarı", description: "Lütfen bir konu başlığı veya kaynak metin girin." });
      return;
    }

    const hasAnyModule = Object.values(selectedModules).some(v => v);
    if (!hasAnyModule) {
      toast({ title: "Uyarı", description: "Lütfen en az bir içerik türü seçin." });
      return;
    }

    setIsGenerating(true);
    let generatedSteps: LessonStep[] = [];

    try {
        const activeKey = apiKey.trim() || undefined;
        const activeModel = activeModelId || 'gemini-3.6-flash';
        
        // 1. Zengin HTML Slayt Üretimi
        if (selectedModules.htmlSlide) {
            try {
                const result = await generateHtmlSlide({ 
                    topicSummary: trimmedText,
                    apiKey: activeKey,
                    modelName: activeModel
                });
                if (result?.error) {
                    toast({
                        title: "İnteraktif Slayt Hatası",
                        description: result.error,
                        variant: "destructive"
                    });
                } else if (result && result.htmlContent) {
                    generatedSteps.push({ 
                        type: 'htmlSlide', 
                        title: `💻 ${topicTitle || 'Ders'} İnteraktif Slaytı`, 
                        htmlContent: result.htmlContent,
                        isPublished: true
                    });
                }
            } catch (e: any) {
                console.warn("HTML slide generation warning:", e);
            }
        }

        // 2. Kavram Haritası
        if (selectedModules.conceptMap) {
            try {
                const mapData = await generateConceptMap({ 
                    topicSummary: trimmedText,
                    apiKey: activeKey,
                    modelName: activeModel
                });
                if (mapData && mapData.nodes && mapData.nodes.length > 0) {
                    generatedSteps.push({ 
                        type: 'conceptMap', 
                        title: `🧠 ${topicTitle || 'Ders'} Kavram Haritası`, 
                        mapData: mapData,
                        isPublished: true 
                    });
                }
            } catch (e: any) {
                console.warn("Concept map warning:", e);
            }
        }
        
        // 3. Standart Yapılandırılmış Modüller
        const standardModules: GenerateLessonContentInput['modules'] = {};
        let needsStandardCall = false;
        const nonStandardKeys = new Set([
            'conceptMap',
            'htmlSlide',
            'openEndedQuestions',
            'clozeParagraph',
            'categorySort',
            'individualMcqQuestions',
            'individualFillInTheBlankQuestions',
            'individualTrueFalseQuestions',
        ]);
        for (const key in selectedModules) {
            if (!nonStandardKeys.has(key) && selectedModules[key]) {
                standardModules[key as keyof typeof standardModules] = true;
                needsStandardCall = true;
            }
        }
        if (selectedModules.individualMcqQuestions) {
            standardModules.multipleChoiceQuestions = true;
            needsStandardCall = true;
        }
        if (selectedModules.individualFillInTheBlankQuestions) {
            standardModules.fillInTheBlankQuestions = true;
            needsStandardCall = true;
        }
        if (selectedModules.individualTrueFalseQuestions) {
            standardModules.trueFalseQuestions = true;
            needsStandardCall = true;
        }

        if (needsStandardCall) {
            const effectiveMcqCount = Math.max(
                selectedModules.multipleChoiceQuestions ? multipleChoiceCount : 0,
                selectedModules.individualMcqQuestions ? individualMcqCount : 0
            ) || multipleChoiceCount;

            const input: GenerateLessonContentInput = {
                topicSummary: trimmedText,
                modules: standardModules,
                multipleChoiceCount: effectiveMcqCount,
                itemCount: effectiveMcqCount,
                tfCount: individualTfCount,
                fitbCount: individualFitbCount,
                includeFillInMcq: !!selectedModules.multipleChoiceQuestions,
                apiKey: activeKey,
                modelName: activeModel,
            };
            const result = await generateLessonContent(input);
            if (result?.error) {
                toast({
                    title: "Yapay Zeka Uyarısı",
                    description: result.error,
                    variant: "destructive"
                });
                return;
            }
            if (result && Object.keys(result).length > 0) {
                generatedSteps.push(...mapAIOutputToSteps(result, selectedModules));
            }
        }

        // 4. Açık Uçlu Düşün & Tartış Soruları (3 Soru)
        if (selectedModules.openEndedQuestions) {
            try {
                const openEndedRes = await extractOpenEndedQuestions({
                    text: trimmedText,
                    count: 3,
                    topicTitle: topicTitle,
                    apiKey: activeKey,
                    modelName: activeModel
                });
                if (openEndedRes.questions && openEndedRes.questions.length > 0) {
                    generatedSteps.push({
                        type: 'openEndedQuestions',
                        title: `💭 Düşün, Tartış, Keşfet: ${topicTitle || 'Ders Soruları'}`,
                        timerSeconds: 60,
                        isPublished: true,
                        questions: openEndedRes.questions
                    });
                }
            } catch (err) {
                console.warn("Open ended questions generation error:", err);
            }
        }

        // 5. Paragraf Boşluk Doldurma (Cloze Test)
        if (selectedModules.clozeParagraph) {
            try {
                const clozeRes = await extractClozeParagraph({
                    text: trimmedText,
                    topicTitle: topicTitle,
                    blankCount: clozeSentenceCount,
                    apiKey: activeKey,
                    modelName: activeModel
                });
                if (clozeRes.paragraphWithBlanks && clozeRes.blanks.length > 0) {
                    generatedSteps.push({
                        type: 'clozeParagraph',
                        title: `🧩 Paragraf Doldurma: ${topicTitle || 'Özet Alıştırması'}`,
                        description: 'Boşluklara uygun kavramları yerleştiriniz:',
                        paragraphWithBlanks: clozeRes.paragraphWithBlanks,
                        blanks: clozeRes.blanks,
                        distractors: clozeRes.distractors,
                        isPublished: true
                    });
                }
            } catch (err) {
                console.warn("Cloze paragraph generation error:", err);
            }
        }

        // 6. Kategorilere Yerleştirme Oyunu (Sınıflandırma & Gruplama)
        if (selectedModules.categorySort) {
            try {
                const sortRes = await extractCategorySorting({
                    text: trimmedText,
                    topicTitle: topicTitle,
                    apiKey: activeKey,
                    modelName: activeModel
                });
                if (sortRes.categories && sortRes.categories.length > 0 && sortRes.items && sortRes.items.length > 0) {
                    generatedSteps.push({
                        type: 'categorySort',
                        title: sortRes.title || `📁 Kategorilere Yerleştirme: ${topicTitle || 'Grup Oyunu'}`,
                        description: sortRes.description || 'Maddeleri ait oldukları kategorilere sürükleyiniz veya dokunarak yerleştiriniz:',
                        categories: sortRes.categories,
                        items: sortRes.items,
                        isPublished: true
                    });
                }
            } catch (err) {
                console.warn("Category sorting generation error:", err);
            }
        }

        if (generatedSteps.length > 0) {
            onStepsGenerated(generatedSteps, targetIndex ?? context);
            handleClose();
            toast({
                title: "İçerikler Başarıyla Üretildi! 🎉",
                description: `${generatedSteps.length} adet zengin slayt sunum akışınıza eklendi.`,
            });
        } else {
             toast({ 
                 title: "Sonuç Yok", 
                 description: "Yapay zeka bu modüller için içerik üretemedi. Lütfen konu metnini biraz detaylandırın.", 
                 variant: "default" 
             });
        }

    } catch (error: any) {
      console.error("Error generating lesson steps:", error);
      toast({ 
          title: "Hata", 
          description: error.message || "İçerik üretilirken bir sorun oluştu.", 
          variant: "destructive" 
      });
    } finally {
      setIsGenerating(false);
    }
  };

  const mapAIOutputToSteps = (
      output: GenerateLessonContentOutput,
      activeModules: { [key: string]: boolean } = {}
  ): LessonStep[] => {
        const newSteps: LessonStep[] = [];
        
        // 0. Merak & Giriş Sorusu (Dikkat Çekme - En Başta Gösterilir)
        if (activeModules.hookQuestion && output.hookQuestion && output.hookQuestion.question) {
            newSteps.push({
                type: 'hookQuestion',
                title: output.hookQuestion.title || '🤔 Derse Başlarken: Bir Düşünelim!',
                question: cleanQuestionText(output.hookQuestion.question),
                thoughtStarter: output.hookQuestion.thoughtStarter,
                tag: output.hookQuestion.tag || 'Merak & Düşünce Sorusu',
                isPublished: true
            });
        }

        // 1. Öğrenme Hedefleri
        if (activeModules.learningObjectives && output.learningObjectives && output.learningObjectives.length > 0) {
            newSteps.push({ 
                type: 'objectiveList', 
                title: '🎯 Öğrenme Hedefleri', 
                items: output.learningObjectives,
                isPublished: true 
            });
        }

        // 1b. 4 Boyutta Konu Matrisi
        if (activeModules.conceptMatrix && output.conceptMatrix && output.conceptMatrix.quadrants && output.conceptMatrix.quadrants.length > 0) {
            newSteps.push({
                type: 'conceptMatrix',
                title: output.conceptMatrix.title || '🔲 4 Boyutta Konu Analizi',
                topicName: output.conceptMatrix.topicName || '',
                quadrants: output.conceptMatrix.quadrants,
                isPublished: true
            });
        }

        // 1c. Adım Adım Yol Haritası & Süreç
        if (activeModules.processFlow && output.processFlow && output.processFlow.steps && output.processFlow.steps.length > 0) {
            newSteps.push({
                type: 'processFlow',
                title: output.processFlow.title || '🪜 Adım Adım Yol Haritası & Süreç',
                steps: output.processFlow.steps,
                isPublished: true
            });
        }

        // 1d. Kategori & Sınıflandırma Tablosu (Örn: Farz, Vacip, Sünnet)
        if (activeModules.categoryTable && output.categoryTable && output.categoryTable.categories && output.categoryTable.categories.length > 0) {
            newSteps.push({
                type: 'categoryTable',
                title: output.categoryTable.title || '📊 Konu Sınıflandırma Tablosu',
                tableTitle: output.categoryTable.tableTitle || output.categoryTable.title,
                description: output.categoryTable.description,
                categories: output.categoryTable.categories,
                isPublished: true
            });
        }

        // 2. Konu Özeti (Önce Başlıkların Toplu Olduğu Genel Bakış Slaytı, Ardından Her Başlık Ayrı Bir Sayfa)
        if (activeModules.summary && output.summary && output.summary.length > 0) {
            // 2a. Konu Özeti Başlıkları Genel Bakış Slaytı (Tüm Başlıklar Toplu Kartlar Halinde)
            const outlineItems = output.summary.map((section, idx) => ({
                number: idx + 1,
                title: (section.title || `Konu Başlığı ${idx + 1}`).replace(/^[0-9]+[.)\-]\s*/, '').trim()
            }));

            newSteps.push({
                type: 'topicOutline',
                title: topicTitle ? `${topicTitle} - Konu Başlıkları` : '📑 Konu Başlıkları',
                description: 'Bu derste öğreneceğimiz ana başlıklar (Aşağıdaki başlıklara tıklayarak doğrudan ilgili konuya gidebilirsiniz)',
                items: outlineItems,
                isPublished: true
            });

            // 2b. Her Başlık Ayrı Bir Sayfa / Adım Olarak - Cümleler Sunumda Sırayla Ekrana Gelir
            output.summary.forEach((section, idx) => {
                let sentenceList: string[] = [];
                if (Array.isArray(section.sentences) && section.sentences.length > 0) {
                    sentenceList = section.sentences;
                } else if (typeof section.content === 'string') {
                    const doc = new DOMParser().parseFromString(`<div>${section.content}</div>`, 'text/html');
                    const lis = doc.querySelectorAll('li');
                    if (lis.length > 0) {
                        sentenceList = Array.from(lis).map(l => l.textContent?.trim() || l.innerHTML.trim());
                    } else {
                        sentenceList = section.content.split('\n').map(s => s.trim()).filter(Boolean);
                    }
                }

                if (sentenceList.length === 0 && section.title) {
                    sentenceList = [section.title];
                }

                const htmlList = `<ul>${sentenceList.map(s => `<li>${s.replace(/^<li>|<\/li>$/g, '')}</li>`).join('')}</ul>`;

                newSteps.push({ 
                    type: 'content', 
                    title: section.title || `📖 Konu Başlığı ${idx + 1}`, 
                    content: htmlList,
                    isPublished: true
                });
            });
        }

        // 2b. İnfografik Karşılaştırma Tablosu
        if (activeModules.infographicTable && output.infographicTable && output.infographicTable.columns && output.infographicTable.rows) {
            const table = output.infographicTable;
            const tableHtml = `
            <div class="w-full max-w-5xl mx-auto p-4 sm:p-8 space-y-6">
                <div class="text-center space-y-2">
                    <div class="inline-flex items-center gap-2 px-3.5 py-1.5 rounded-full bg-gradient-to-r from-cyan-500/10 to-indigo-500/10 border border-cyan-500/30 text-cyan-300 text-xs font-black uppercase tracking-wider">
                        <span class="w-2 h-2 rounded-full bg-cyan-400 animate-pulse"></span>
                        📊 Karşılaştırmalı İnfografik Tablo
                    </div>
                    <h2 class="text-2xl sm:text-3xl md:text-4xl font-black text-transparent bg-clip-text bg-gradient-to-r from-cyan-300 via-indigo-200 to-fuchsia-300">
                        ${table.title}
                    </h2>
                    ${table.description ? `<p class="text-slate-300 text-sm max-w-2xl mx-auto font-medium">${table.description}</p>` : ''}
                </div>

                <div class="overflow-x-auto rounded-3xl border border-white/10 bg-slate-900/90 backdrop-blur-xl shadow-2xl">
                    <table class="w-full text-left border-collapse">
                        <thead>
                            <tr class="border-b border-white/10 bg-slate-950/80">
                                ${table.columns.map((col, cIdx) => `
                                    <th class="p-4 sm:p-5 font-black text-xs sm:text-sm uppercase tracking-wider ${['text-cyan-300', 'text-indigo-300', 'text-emerald-300', 'text-amber-300', 'text-rose-300'][cIdx % 5]}">
                                        ${col}
                                    </th>
                                `).join('')}
                            </tr>
                        </thead>
                        <tbody class="divide-y divide-white/5 text-xs sm:text-sm text-slate-200">
                            ${table.rows.map((row) => `
                                <tr class="transition-colors hover:bg-slate-800/50">
                                    ${row.map((cell, cIdx) => `
                                        <td class="p-4 sm:p-5 ${cIdx === 0 ? 'font-black text-white' : 'font-medium'}">
                                            ${cell}
                                        </td>
                                    `).join('')}
                                </tr>
                            `).join('')}
                        </tbody>
                    </table>
                </div>
            </div>`;

            newSteps.push({
                type: 'htmlSlide',
                title: `📊 ${table.title || 'İnfografik Tablo'}`,
                htmlContent: tableHtml,
                isPublished: true
            });
        }

        // 2c. Süreç & Akış İnfografiği
        if (activeModules.visualInfographics && output.visualInfographics && output.visualInfographics.items && output.visualInfographics.items.length > 0) {
            const info = output.visualInfographics;
            const cardGradients = [
                { bg: 'from-sky-950/60 to-slate-900', border: 'border-sky-500/40', text: 'text-sky-300', numBg: 'bg-sky-500/20 text-sky-300 border-sky-400/40' },
                { bg: 'from-emerald-950/60 to-slate-900', border: 'border-emerald-500/40', text: 'text-emerald-300', numBg: 'bg-emerald-500/20 text-emerald-300 border-emerald-400/40' },
                { bg: 'from-amber-950/60 to-slate-900', border: 'border-amber-500/40', text: 'text-amber-300', numBg: 'bg-amber-500/20 text-amber-300 border-amber-400/40' },
                { bg: 'from-violet-950/60 to-slate-900', border: 'border-violet-500/40', text: 'text-violet-300', numBg: 'bg-violet-500/20 text-violet-300 border-violet-400/40' },
                { bg: 'from-rose-950/60 to-slate-900', border: 'border-rose-500/40', text: 'text-rose-300', numBg: 'bg-rose-500/20 text-rose-300 border-rose-400/40' },
            ];

            const infoHtml = `
            <div class="w-full max-w-5xl mx-auto p-4 sm:p-8 space-y-8">
                <div class="text-center space-y-2">
                    <div class="inline-flex items-center gap-2 px-3.5 py-1.5 rounded-full bg-gradient-to-r from-emerald-500/10 to-indigo-500/10 border border-emerald-500/30 text-emerald-300 text-xs font-black uppercase tracking-wider">
                        <span class="w-2 h-2 rounded-full bg-emerald-400 animate-pulse"></span>
                        🔄 Süreç & Akış İnfografiği
                    </div>
                    <h2 class="text-2xl sm:text-3xl md:text-4xl font-black text-transparent bg-clip-text bg-gradient-to-r from-emerald-300 via-sky-200 to-indigo-300">
                        ${info.title}
                    </h2>
                </div>

                <div class="grid grid-cols-1 md:grid-cols-${Math.min(info.items.length, 3)} gap-5 relative">
                    ${info.items.map((item, idx) => {
                        const style = cardGradients[idx % cardGradients.length];
                        return `
                        <div class="relative group rounded-3xl bg-gradient-to-b ${style.bg} border ${style.border} p-6 shadow-xl hover:scale-[1.03] transition-all duration-300 flex flex-col justify-between">
                            <div class="space-y-4">
                                <div class="flex items-center justify-between pb-3 border-b border-white/10">
                                    <div class="w-10 h-10 rounded-2xl flex items-center justify-center font-black text-sm border ${style.numBg}">
                                        ${idx + 1}
                                    </div>
                                    <span class="text-2xl">${item.icon || '✨'}</span>
                                </div>
                                <div>
                                    <h3 class="text-lg font-black text-white">${item.title}</h3>
                                    ${item.subtitle ? `<div class="text-xs ${style.text} font-bold uppercase tracking-wider mt-0.5">${item.subtitle}</div>` : ''}
                                </div>
                                <p class="text-xs sm:text-sm text-slate-300 leading-relaxed font-medium">
                                    ${item.description}
                                </p>
                            </div>
                            ${item.badge ? `
                            <div class="mt-4 pt-3 border-t border-white/10">
                                <span class="text-[11px] font-bold ${style.text} bg-black/30 px-2.5 py-1 rounded-full border border-white/10">
                                    ${item.badge}
                                </span>
                            </div>` : ''}
                        </div>
                        `;
                    }).join('')}
                </div>

                ${info.summaryNote ? `
                <div class="p-4 rounded-2xl bg-indigo-950/40 border border-indigo-500/30 flex items-center gap-3 text-xs sm:text-sm text-indigo-200">
                    <span class="text-lg">💡</span>
                    <span>${info.summaryNote}</span>
                </div>` : ''}
            </div>`;

            newSteps.push({
                type: 'htmlSlide',
                title: `🔄 ${info.title || 'Süreç İnfografiği'}`,
                htmlContent: infoHtml,
                isPublished: true
            });
        }

        // 3. Anahtar Çıkarımlar
        if (activeModules.keyTakeaways && output.keyTakeaways && output.keyTakeaways.length > 0) {
            newSteps.push({ 
                type: 'content', 
                title: '💡 Anahtar Çıkarımlar & İpuçları', 
                content: `<ul>${output.keyTakeaways.map(item => `<li>${item}</li>`).join('')}</ul>`,
                isPublished: true 
            });
        }

        // 4. Kavram Açıklamaları (Kavram Kartları)
        if (activeModules.conceptExplanations && output.conceptExplanations && output.conceptExplanations.length > 0) {
            newSteps.push({ 
                type: 'conceptExplanation', 
                title: '📌 Temel Kavramlar & Açıklamaları', 
                items: output.conceptExplanations,
                isPublished: true 
            });
        }

        // 5. Bilgi Kartları (Flashcards)
        if (activeModules.flashcards && output.flashcards && output.flashcards.length > 0) {
            newSteps.push({ 
                type: 'flashcard', 
                title: '💡 Bilgi & Hafıza Kartları', 
                cards: output.flashcards,
                isPublished: true 
            });
        }

        // 5b. Defterimize Yazalım (Özet Defter Notu)
        if (activeModules.notebookNote && output.notebookNote && output.notebookNote.notes && output.notebookNote.notes.length > 0) {
            newSteps.push({
                type: 'notebookNote',
                title: output.notebookNote.title || '✏️ Defterimize Yazalım',
                noteTitle: output.notebookNote.noteTitle || 'Dersin En Önemli Özet Maddeleri',
                notes: output.notebookNote.notes,
                suggestedMinutes: output.notebookNote.suggestedMinutes || 3,
                isPublished: true
            });
        }

        // 6. Anagram / Kelime Oyunu Kartları
        if (activeModules.anagramQuestions && output.anagramQuestions && output.anagramQuestions.length > 0) {
            newSteps.push({ 
                type: 'anagramGame', 
                title: '🔤 Kelime Dehası (Anagram)', 
                cards: output.anagramQuestions.map(q => ({
                    definition: q.definition,
                    scrambledWord: q.scrambledWord,
                    correctAnswer: q.correctAnswer
                })),
                isPublished: true 
            } as AnagramGameStep);
        }

        // 7. Cümle Kurma / Düzeltme
        if (activeModules.sentenceScrambleQuestions && output.sentenceScrambleQuestions && output.sentenceScrambleQuestions.length > 0) {
            output.sentenceScrambleQuestions.forEach((q, idx) => {
                newSteps.push({ 
                    type: 'sentenceScramble', 
                    title: `🧩 Cümle Kurma ${idx + 1}`, 
                    scrambledSentence: q.scrambledSentence,
                    correctSentence: q.correctSentence,
                    isPublished: true 
                });
            });
        }

        // 8. Doğru / Yanlış Listesi (Toplu Tek Ekran)
        if (activeModules.trueFalseQuestions && output.trueFalseQuestions && output.trueFalseQuestions.length > 0) {
            newSteps.push({
                type: 'trueFalseList',
                title: '✓/✗ Doğru - Yanlış Alıştırması',
                questions: output.trueFalseQuestions.map((q: any) => ({
                    statement: cleanQuestionText(q.statement || q.question || q.text || ''),
                    isTrue: q.isTrue !== undefined ? q.isTrue : true
                })),
                isPublished: true
            } as TrueFalseListStep);
        }

        // 8b. Doğru / Yanlış Soruları (Her Soru Ayrı Adım - Tekli D/Y)
        if (activeModules.individualTrueFalseQuestions && output.trueFalseQuestions && output.trueFalseQuestions.length > 0) {
            output.trueFalseQuestions.slice(0, individualTfCount).forEach((q: any, idx: number) => {
                newSteps.push({
                    type: 'tf',
                    title: `❓ Doğru / Yanlış ${idx + 1}`,
                    statement: cleanQuestionText(q.statement || q.question || q.text || ''),
                    isTrue: q.isTrue !== undefined ? q.isTrue : true,
                    isPublished: true
                });
            });
        }

        // 9. Çoktan Seçmeli Test Soruları -> TOPLU OYUN ARENASI (MiniGame)
        if (activeModules.multipleChoiceQuestions && output.multipleChoiceQuestions && output.multipleChoiceQuestions.length > 0) {
            newSteps.push({
                type: 'miniGame',
                title: `🎮 Test & Değerlendirme Arenası: ${topicTitle || 'Pekiştirme Oyunu'}`,
                gameTemplate: 'carkifelek',
                timeLimit: 30,
                isPublished: true,
                questions: output.multipleChoiceQuestions.map((q, idx) => {
                    const rawOpts = q.options && q.options.length >= 2 ? [...q.options] : ['A', 'B', 'C', 'D'];
                    const correctText = typeof q.correctAnswer === 'string' && q.correctAnswer
                        ? q.correctAnswer
                        : (typeof (q as any).correctAnswerIndex === 'number' && rawOpts[(q as any).correctAnswerIndex]
                            ? rawOpts[(q as any).correctAnswerIndex]
                            : rawOpts[0]);
                    const shuffledOpts = [...rawOpts].sort(() => 0.5 - Math.random());
                    const correctIdx = shuffledOpts.indexOf(correctText);
                    return {
                        id: `game-q-${idx + 1}`,
                        question: cleanQuestionText(q.question),
                        options: shuffledOpts,
                        correctAnswerIndex: correctIdx >= 0 ? correctIdx : 0
                    };
                })
            });
        }

        // 9b. Çoktan Seçmeli Test Soruları (Her Soru Ayrı Adım - Tekli MCQ)
        if (activeModules.individualMcqQuestions && output.multipleChoiceQuestions && output.multipleChoiceQuestions.length > 0) {
            output.multipleChoiceQuestions.slice(0, individualMcqCount).forEach((q, idx) => {
                const rawOpts = q.options && q.options.length >= 2 ? [...q.options] : ['Seçenek A', 'Seçenek B', 'Seçenek C', 'Seçenek D'];
                const correctText = typeof q.correctAnswer === 'string' && q.correctAnswer
                    ? q.correctAnswer
                    : (typeof (q as any).correctAnswerIndex === 'number' && rawOpts[(q as any).correctAnswerIndex]
                        ? rawOpts[(q as any).correctAnswerIndex]
                        : rawOpts[0]);
                const shuffledOpts = [...rawOpts].sort(() => 0.5 - Math.random());
                const matchedCorrect = shuffledOpts.includes(correctText) ? correctText : shuffledOpts[0];

                newSteps.push({
                    type: 'mcq',
                    title: `🔘 Kontrol Sorusu ${idx + 1}`,
                    question: cleanQuestionText(q.question),
                    options: shuffledOpts,
                    correctAnswer: matchedCorrect,
                    isPublished: true
                });
            });
        }

        // 10. Boşluk Doldurma Soruları -> TOPLU PARAGRAF BOŞLUK DOLDURMA (Cloze)
        if (activeModules.fillInTheBlankQuestions && output.fillInTheBlankQuestions && output.fillInTheBlankQuestions.length > 0) {
            const hasClozeAlready = newSteps.some(s => s.type === 'clozeParagraph');
            if (!hasClozeAlready) {
                const combinedSentences = output.fillInTheBlankQuestions
                    .map((q, idx) => cleanQuestionText(q.sentenceWithBlank).replace(/_{3,}|\[blank\]|\.{3,}/gi, `[${idx + 1}]`))
                    .join('\n');
                
                const blanks = output.fillInTheBlankQuestions.map((q, idx) => ({
                    id: `${idx + 1}`,
                    targetWord: q.correctAnswer,
                    hint: 'Boşluğa uygun doğru kavram'
                }));

                const allDistractors = Array.from(new Set(
                    output.fillInTheBlankQuestions.flatMap(q => (q.options || []).filter(o => o !== q.correctAnswer))
                )).slice(0, 3);

                newSteps.push({
                    type: 'clozeParagraph',
                    title: `🧩 Boşluk Doldurma Oyunu: ${topicTitle || 'Özet Alıştırması'}`,
                    description: 'Kelimelere tıklayarak doğru boşluklara yerleştiriniz:',
                    paragraphWithBlanks: combinedSentences,
                    blanks: blanks,
                    distractors: allDistractors.length > 0 ? allDistractors : ['farz', 'sünnet'],
                    isPublished: true
                });
            }
        }

        // 10b. Boşluk Doldurma Soruları (Her Soru Ayrı Adım - Tekli FITB)
        if (activeModules.individualFillInTheBlankQuestions && output.fillInTheBlankQuestions && output.fillInTheBlankQuestions.length > 0) {
            output.fillInTheBlankQuestions.slice(0, individualFitbCount).forEach((q, idx) => {
                const rawOpts = q.options && q.options.length >= 2
                    ? [...q.options]
                    : [q.correctAnswer || 'Doğru Cevap', 'Seçenek B', 'Seçenek C', 'Seçenek D'];
                const correctText = q.correctAnswer || rawOpts[0];
                const shuffledOpts = [...rawOpts].sort(() => 0.5 - Math.random());
                const matchedCorrect = shuffledOpts.includes(correctText) ? correctText : shuffledOpts[0];

                newSteps.push({
                    type: 'fitb',
                    title: `✏️ Boşluk Doldurma ${idx + 1}`,
                    sentenceWithBlank: cleanQuestionText(q.sentenceWithBlank),
                    options: shuffledOpts,
                    correctAnswer: matchedCorrect,
                    isPublished: true
                });
            });
        }

        // 🎮 Oyun Atölyesi İnteraktif Mini Oyun Adımı (Çarkıfelek, Kutu Açma vb. - Ekstra Oyun Seçildiyse)
        if (activeModules.miniGames && !newSteps.some(s => s.type === 'miniGame')) {
            const mcqs = output.multipleChoiceQuestions || [];
            if (mcqs.length > 0) {
                newSteps.push({
                    type: 'miniGame',
                    title: `🎮 Sınıf Çarkıfeleği: ${topicTitle || 'Pekiştirme Oyunu'}`,
                    gameTemplate: 'carkifelek',
                    timeLimit: 30,
                    isPublished: true,
                    questions: mcqs.map((q, idx) => {
                        const rawOpts = q.options && q.options.length >= 2 ? [...q.options] : ['A', 'B', 'C', 'D'];
                        const correctText = typeof q.correctAnswer === 'string' && q.correctAnswer
                            ? q.correctAnswer
                            : (typeof (q as any).correctAnswerIndex === 'number' && rawOpts[(q as any).correctAnswerIndex]
                                ? rawOpts[(q as any).correctAnswerIndex]
                                : rawOpts[0]);
                        const shuffledOpts = [...rawOpts].sort(() => 0.5 - Math.random());
                        const correctIdx = shuffledOpts.indexOf(correctText);
                        return {
                            id: `game-q-${idx + 1}`,
                            question: cleanQuestionText(q.question),
                            options: shuffledOpts,
                            correctAnswerIndex: correctIdx >= 0 ? correctIdx : 0
                        };
                    })
                });
            }
        }

        return newSteps;
    };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-3 sm:p-4 bg-black/85 backdrop-blur-md animate-in fade-in-0 duration-200">
      <div 
        className="relative w-full max-w-4xl max-h-[94vh] flex flex-col bg-slate-950 border border-white/15 text-slate-100 shadow-2xl rounded-3xl overflow-hidden animate-in zoom-in-95 duration-200"
        onClick={(e) => e.stopPropagation()}
      >
        {/* ══ 1. ÜST BAŞLIK & AYARLAR ÇUBUĞU ══ */}
        <div className="p-3.5 sm:p-4.5 px-4 sm:px-6 border-b border-white/10 bg-slate-900/90 backdrop-blur-md flex flex-row items-center justify-between flex-shrink-0">
          <div className="flex items-center gap-3">
            <div className="p-2 sm:p-2.5 bg-gradient-to-br from-indigo-500/20 via-purple-500/20 to-pink-500/20 rounded-2xl border border-purple-500/30 text-purple-400 shadow-md flex-shrink-0">
                <Sparkles className="h-4 w-4 sm:h-5 sm:w-5 text-yellow-300 animate-pulse" />
            </div>
            <div>
                <h3 className="text-sm sm:text-base md:text-lg font-black uppercase tracking-tight text-white flex items-center gap-2">
                    ✨ Yapay Zekâ Stüdyosu
                </h3>
                <p className="text-[11px] sm:text-xs text-slate-400 truncate max-w-[220px] sm:max-w-md">
                    {topicTitle ? `"${topicTitle}" konusu için akıllı slayt ve alıştırmalar üretin.` : 'Ders için akıllı sunum ve alıştırma adımları üretin.'}
                </p>
            </div>
          </div>

          <div className="flex items-center gap-2">
              <Button 
                type="button"
                variant="outline" 
                size="sm"
                onClick={() => setShowSettings(!showSettings)}
                className={cn(
                    "border-white/10 text-xs font-bold rounded-xl transition-all h-8",
                    showSettings ? "bg-indigo-600 text-white border-indigo-500 shadow-md" : "bg-slate-900 text-slate-300 hover:bg-slate-800"
                )}
              >
                <Settings2 className="w-3.5 h-3.5 mr-1.5 text-indigo-400" />
                <span className="hidden sm:inline">Model & API</span>
              </Button>

              <button
                type="button"
                onClick={handleClose}
                className="p-1.5 rounded-xl text-slate-400 hover:text-white hover:bg-white/10 transition-colors"
              >
                <X className="w-5 h-5" />
              </button>
          </div>
        </div>

        {/* ══ 2. MODEL & API AYARLARI ÇEKMECESİ ══ */}
        {showSettings && (
            <div className="bg-slate-900/95 border-b border-white/10 p-4 sm:p-5 space-y-4 animate-in slide-in-from-top-2 duration-200 flex-shrink-0">
                <div className="flex items-center justify-between">
                    <h4 className="text-xs font-black uppercase tracking-wider text-indigo-300 flex items-center gap-1.5">
                        <Key className="w-3.5 h-3.5" /> Google AI Studio API Anahtarı & Model Seçimi
                    </h4>
                </div>

                <div className="space-y-1.5">
                    <Label className="text-xs text-slate-400">Google AI Studio API Anahtarı</Label>
                    <div className="flex gap-2">
                        <div className="relative flex-1">
                            <input 
                                type={showApiKeyText ? "text" : "password"}
                                value={apiKey}
                                onChange={(e) => setApiKey(e.target.value)}
                                placeholder="AIzaSy... (API anahtarınızı yapıştırın)"
                                className="w-full bg-slate-950 border border-white/10 rounded-xl px-3 py-2 text-xs font-mono text-white focus:outline-none focus:border-indigo-500"
                            />
                            <button
                                type="button"
                                onClick={() => setShowApiKeyText(!showApiKeyText)}
                                className="absolute right-2.5 top-1/2 -translate-y-1/2 text-slate-400 hover:text-white"
                            >
                                {showApiKeyText ? <EyeOff className="w-3.5 h-3.5" /> : <Eye className="w-3.5 h-3.5" />}
                            </button>
                        </div>
                        <Button 
                            type="button"
                            size="sm"
                            onClick={handleSaveApiKeyToSystem}
                            disabled={isSavingSystemKey || !apiKey.trim()}
                            className="bg-emerald-600 hover:bg-emerald-500 text-white font-bold text-xs rounded-xl px-4"
                        >
                            {isSavingSystemKey ? <Loader2 className="w-3.5 h-3.5 animate-spin" /> : isKeySaved ? <Check className="w-3.5 h-3.5" /> : <Save className="w-3.5 h-3.5 mr-1" />}
                            {isKeySaved ? 'Kaydedildi' : 'Sisteme Kaydet'}
                        </Button>
                    </div>
                </div>

                <div className="space-y-1.5">
                    <Label className="text-xs text-slate-400">Aktif Gemini Modeli</Label>
                    <div className="grid grid-cols-2 sm:grid-cols-3 gap-2">
                        {FREE_GEMINI_MODELS.map(m => (
                            <button
                                key={m.id}
                                type="button"
                                onClick={() => {
                                    setSelectedModel(m.id);
                                    setIsCustomModel(false);
                                }}
                                className={cn(
                                    "p-2 rounded-xl border text-left transition-all",
                                    selectedModel === m.id && !isCustomModel
                                        ? "bg-indigo-600/30 border-indigo-500 text-white shadow-md"
                                        : "bg-slate-950 border-white/5 text-slate-400 hover:text-slate-200"
                                )}
                            >
                                <div className="font-bold text-[11px] truncate text-white">{m.name}</div>
                                <div className="text-[9px] text-slate-500 truncate">{m.tag}</div>
                            </button>
                        ))}
                    </div>
                    <div className="flex items-start gap-2 p-2.5 rounded-xl bg-indigo-950/40 border border-indigo-500/30 text-indigo-200 text-xs mt-2">
                        <Sparkles className="w-4 h-4 flex-shrink-0 text-yellow-400 mt-0.5 animate-pulse" />
                        <div>
                            <span className="font-bold text-white">Kesintisiz Model Kaskadı: </span>
                            <span className="text-slate-300">Bir modelin dakikalık veya günlük kotası dolarsa sistem duraklamadan sıradaki diğer modelleri (2.5 Flash, 2.0 Flash, 2.0 Flash-Lite, 1.5 Flash vb.) sırayla otomatik dener. Kotaya takılmadan dersiniz üretilir.</span>
                        </div>
                    </div>
                </div>
            </div>
        )}

        {/* ══ 3. KOMPAKT KAYNAK METİN ALANI ══ */}
        <div className="bg-slate-900/60 border-b border-white/10 p-3 sm:px-6 flex flex-col gap-2 flex-shrink-0">
            <div className="flex items-center justify-between">
                <div className="flex items-center gap-2">
                    <span className="p-1 bg-indigo-500/20 rounded-lg text-indigo-300 border border-indigo-500/30">
                        <FileText className="w-3.5 h-3.5" />
                    </span>
                    <span className="text-xs font-bold text-slate-300">Kaynak Metin & Konu</span>
                    <span className="text-[10px] font-bold text-indigo-300 bg-indigo-950/70 border border-indigo-500/30 px-2 py-0.5 rounded-full">
                        {localSourceText.length.toLocaleString('tr-TR')} karakter • {localSourceText.trim().split(/\s+/).filter(Boolean).length} kelime
                    </span>
                </div>

                <Button
                    type="button"
                    variant="ghost"
                    size="sm"
                    onClick={() => setIsSourceTextOpen(!isSourceTextOpen)}
                    className="h-7 px-2.5 text-xs text-indigo-300 hover:text-white hover:bg-white/10 font-bold rounded-lg"
                >
                    {isSourceTextOpen ? (
                        <><ChevronUp className="w-3.5 h-3.5 mr-1" /> Metin Kutusunu Kapat</>
                    ) : (
                        <><ChevronDown className="w-3.5 h-3.5 mr-1" /> Metni Düzenle / Gör 📝</>
                    )}
                </Button>
            </div>

            {/* Genişletilmiş Textarea */}
            {isSourceTextOpen && (
                <div className="mt-1 animate-in fade-in-50 duration-200">
                    <Textarea 
                        value={localSourceText}
                        onChange={(e) => setLocalSourceText(e.target.value)}
                        placeholder="Konu başlığını veya ders kitabı metnini buraya yapıştırın (Uzunluk kısıtlaması yoktur)..."
                        className="min-h-[100px] max-h-[200px] bg-slate-950 border-white/15 rounded-xl text-xs text-white placeholder:text-slate-500 focus:border-indigo-500 font-sans leading-relaxed"
                    />
                </div>
            )}
        </div>

        {/* ══ 4. HIZLI HAZIR PAKETLER (TEK TIKLA SEÇİM) ══ */}
        <div className="p-3 sm:px-6 pt-3 bg-slate-950 flex-shrink-0 space-y-1.5 border-b border-white/5">
            <div className="flex items-center justify-between">
                <Label className="text-[11px] sm:text-xs font-black text-slate-300 uppercase tracking-wider flex items-center gap-1.5">
                    <Wand2 className="w-3.5 h-3.5 text-yellow-400" /> ⚡ Hızlı Hazır Paketler (Tek Tıkla Seç)
                </Label>
                <div className="flex items-center gap-1.5">
                    <Button
                        type="button"
                        size="sm"
                        variant="ghost"
                        onClick={() => applyPreset('all')}
                        className="h-6 px-2 text-[11px] text-amber-400 hover:text-amber-300 font-bold"
                    >
                        Tümünü Seç
                    </Button>
                    <span className="text-slate-600">•</span>
                    <Button
                        type="button"
                        size="sm"
                        variant="ghost"
                        onClick={() => applyPreset('clear')}
                        className="h-6 px-2 text-[11px] text-rose-400 hover:text-rose-300 font-bold"
                    >
                        Temizle
                    </Button>
                </div>
            </div>

            <div className="grid grid-cols-2 gap-2 md:grid-cols-3 xl:grid-cols-6">
                {LESSON_PRESETS.map(preset => (
                    <button
                        key={preset.key}
                        type="button"
                        onClick={() => applyPreset(preset.key)}
                        title={`${preset.title} (${preset.badge}): ${preset.description}`}
                        className={cn(
                            'p-2.5 rounded-2xl text-left transition-all hover:scale-[1.02] shadow-sm group cursor-pointer border',
                            preset.cardClass
                        )}
                    >
                        <div className="flex items-center justify-between mb-1 gap-1">
                            <span className={cn('text-xs font-black text-white', preset.titleHoverClass)}>
                                {preset.title}
                            </span>
                            <span className={cn('text-[9px] font-bold px-1.5 py-0.5 rounded-full border whitespace-nowrap', preset.badgeClass)}>
                                {preset.badge}
                            </span>
                        </div>
                        <p className="text-[10px] text-slate-400 line-clamp-1 leading-tight">
                            {preset.description}
                        </p>
                    </button>
                ))}
            </div>
        </div>

        {/* ══ 5. SEKME GEZİNTİSİ & MODÜL SEÇİM KARTLARI ══ */}
        <div className="flex flex-col flex-1 min-h-0 overflow-hidden bg-slate-950">
            {/* Sekme Başlıkları */}
            <div className="px-3 sm:px-6 pt-3 pb-2 border-b border-white/10 flex flex-wrap items-center justify-between gap-2 flex-shrink-0 bg-slate-950">
                <div className="flex items-center gap-1.5 bg-slate-900 p-1 rounded-2xl border border-white/10 flex-wrap">
                    <button
                        type="button"
                        onClick={() => setActiveTab('prompt')}
                        className={cn(
                            "px-3 py-1.5 rounded-xl text-xs font-black transition-all flex items-center gap-1.5 cursor-pointer",
                            activeTab === 'prompt'
                                ? "bg-gradient-to-r from-purple-600 to-indigo-600 text-white shadow-md shadow-purple-950/50"
                                : "text-slate-400 hover:text-white hover:bg-white/5"
                        )}
                    >
                        <MessageSquare className="w-3.5 h-3.5 text-yellow-300 animate-pulse" />
                        <span>💬 1. Özel İstek (Prompt ile Üret)</span>
                    </button>

                    <button
                        type="button"
                        onClick={() => setActiveTab('anlatim')}
                        className={cn(
                            "px-3 py-1.5 rounded-xl text-xs font-black transition-all flex items-center gap-1.5 cursor-pointer",
                            activeTab === 'anlatim'
                                ? "bg-blue-600 text-white shadow-md shadow-blue-950/50"
                                : "text-slate-400 hover:text-white hover:bg-white/5"
                        )}
                    >
                        <BookOpen className="w-3.5 h-3.5" />
                        <span>2. Konu Anlatımı</span>
                        <span className={cn(
                            "px-1.5 py-0.2 rounded-full text-[10px] font-mono",
                            activeTab === 'anlatim' ? "bg-white/20 text-white" : "bg-slate-800 text-slate-400"
                        )}>
                            {selectedAnlatimCount}/{anlatimOptions.length}
                        </span>
                    </button>

                    <button
                        type="button"
                        onClick={() => setActiveTab('degerlendirme')}
                        className={cn(
                            "px-3 py-1.5 rounded-xl text-xs font-black transition-all flex items-center gap-1.5 cursor-pointer",
                            activeTab === 'degerlendirme'
                                ? "bg-purple-600 text-white shadow-md shadow-purple-950/50"
                                : "text-slate-400 hover:text-white hover:bg-white/5"
                        )}
                    >
                        <Brain className="w-3.5 h-3.5" />
                        <span>3. Soru & Oyunlar</span>
                        <span className={cn(
                            "px-1.5 py-0.2 rounded-full text-[10px] font-mono",
                            activeTab === 'degerlendirme' ? "bg-white/20 text-white" : "bg-slate-800 text-slate-400"
                        )}>
                            {selectedDegerlendirmeCount}/{degerlendirmeOptions.length}
                        </span>
                    </button>
                </div>

                {/* Sekmeye Özel Hızlı Seçim Butonları (Anlatım ve Değerlendirmede görünür) */}
                {activeTab !== 'prompt' && (
                    <div className="flex items-center gap-1">
                        <Button
                            type="button"
                            size="sm"
                            variant="ghost"
                            onClick={() => selectAllInCategory(activeTab)}
                            className="h-7 px-2 text-[11px] text-indigo-400 hover:text-indigo-300 font-bold"
                        >
                            Tümünü Seç
                        </Button>
                        <Button
                            type="button"
                            size="sm"
                            variant="ghost"
                            onClick={() => clearCategory(activeTab)}
                            className="h-7 px-2 text-[11px] text-slate-400 hover:text-rose-400 font-bold"
                        >
                            Temizle
                        </Button>
                    </div>
                )}
            </div>

            {/* Sekme İçeriği */}
            <div className="p-3 sm:p-6 overflow-y-auto flex-1 min-h-0 space-y-4">
                
                {/* ══ SEKME 1: SERBEST PROMPT İLE ÖZEL ADIM ÜRETİMİ ══ */}
                {activeTab === 'prompt' && (
                    <div className="space-y-4 max-w-3xl mx-auto py-1">
                        <div className="p-4 sm:p-5 rounded-3xl bg-gradient-to-br from-indigo-950/80 via-slate-900/90 to-purple-950/80 border-2 border-indigo-500/40 shadow-xl space-y-3.5">
                            <div className="flex items-start justify-between gap-3">
                                <div>
                                    <h4 className="text-sm sm:text-base font-black text-white flex items-center gap-2">
                                        <Sparkles className="w-4 h-4 text-yellow-300 animate-pulse" />
                                        Yapay Zekâya Ne Hazırlamasını İstediğinizi Söyleyin
                                    </h4>
                                    <p className="text-xs text-slate-300 mt-1 leading-relaxed">
                                        İstediğinizi serbestçe yazın; yapay zekâ <span className="text-amber-300 font-bold">kaynak metninizi birebir temel alarak</span> ve kafasına göre uydurmadan en uygun adım formatını (süreç şeması, kategori tablosu, infografik, test, defter notu vb.) otomatik oluştursun.
                                    </p>
                                </div>
                            </div>

                            {/* Prompt Input Alanı */}
                            <div className="space-y-2">
                                <Textarea
                                    value={customPrompt}
                                    onChange={(e) => setCustomPrompt(e.target.value)}
                                    placeholder="Örn: Haccın yapılışını adım adım gösteren süreç akışı ve infografik hazırla... / Namazın farzlarını iç ve dış şartlar olarak 2 sütunlu tablo yap... / Konuyla ilgili 5 tane LGS tarzı çoktan seçmeli test sorusu hazırla..."
                                    className="min-h-[100px] max-h-[180px] bg-slate-950/90 border-white/20 text-white placeholder:text-slate-500 text-xs sm:text-sm font-medium rounded-2xl focus:border-indigo-400 leading-relaxed"
                                />

                                <div className="flex justify-end">
                                    <Button
                                        type="button"
                                        onClick={() => handleGenerateFromCustomPrompt()}
                                        disabled={isGenerating || !customPrompt.trim()}
                                        className="bg-gradient-to-r from-emerald-600 to-teal-600 hover:from-emerald-500 hover:to-teal-500 text-white font-black text-xs sm:text-sm px-6 rounded-xl shadow-lg shadow-emerald-950/50 cursor-pointer disabled:opacity-40"
                                    >
                                        {isGenerating ? (
                                            <><Loader2 className="w-4 h-4 mr-2 animate-spin" /> İsteğiniz Hazırlanıyor...</>
                                        ) : (
                                            <><Send className="w-4 h-4 mr-2" /> 🚀 İstediğim Slaytı Üret & Ekle</>
                                        )}
                                    </Button>
                                </div>
                            </div>
                        </div>

                        {/* Hızlı İlham Verici Örnek İstekler */}
                        <div className="space-y-2">
                            <Label className="text-xs font-bold text-slate-400 flex items-center gap-1.5">
                                <Lightbulb className="w-3.5 h-3.5 text-amber-400" /> Hızlı Örnek İstekler (Tıklayıp Deneyin):
                            </Label>

                            <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                                {[
                                    { text: "Haccın yapılışını adım adım gösteren süreç akışı ve infografik hazırla", tag: "🪜 Süreç / Yol" },
                                    { text: "Namazın farzları, vacipleri ve sünnetleri karşılaştırma tablosu yap", tag: "📊 Kategori Tablosu" },
                                    { text: "Ahiret hayatının aşamalarını gösteren adım adım yol haritası ekle", tag: "🪜 Süreç Akışı" },
                                    { text: "Konuyla ilgili 4 adet LGS tarzı çoktan seçmeli test sorusu hazırla", tag: "❓ Çoktan Seçmeli" },
                                    { text: "4 boyutta derinlemesine konu analiz matrisi oluştur", tag: "🔲 4 Boyut Matris" },
                                    { text: "Öğrencilerin deftere yazacağı en önemli 3 kural ve defter notu hazırla", tag: "✏️ Defter Notu" },
                                    { text: "Konunun anahtar kavramlarını ve 3D bilgi kartlarını hazırla", tag: "📌 Kavram Kartları" },
                                    { text: "Konuyla ilgili 5 maddelik doğru / yanlış değerlendirme alıştırması yap", tag: "✓/✗ Doğru/Yanlış" },
                                ].map((item, idx) => (
                                    <button
                                        key={idx}
                                        type="button"
                                        onClick={() => {
                                            setCustomPrompt(item.text);
                                        }}
                                        className="p-2.5 rounded-2xl bg-slate-900/60 border border-white/10 hover:border-indigo-400/60 text-left transition-all hover:bg-slate-900 group cursor-pointer flex items-center justify-between gap-2"
                                    >
                                        <div className="flex-1 min-w-0">
                                            <p className="text-xs text-slate-200 group-hover:text-white font-medium line-clamp-1">
                                                "{item.text}"
                                            </p>
                                        </div>
                                        <span className="text-[10px] font-bold text-indigo-400 bg-indigo-950/70 border border-indigo-500/30 px-2 py-0.5 rounded-lg flex-shrink-0">
                                            {item.tag}
                                        </span>
                                    </button>
                                ))}
                            </div>
                        </div>
                    </div>
                )}

                {/* ══ SEKME 2 & 3: MODÜL SEÇİM IZGARASI ══ */}
                {activeTab !== 'prompt' && (
                    <div className="grid grid-cols-1 sm:grid-cols-2 md:grid-cols-3 gap-2.5">
                        {(activeTab === 'anlatim' ? anlatimOptions : degerlendirmeOptions).map(opt => {
                            const isChecked = !!selectedModules[opt.id];
                            return (
                                <div 
                                    key={opt.id}
                                    onClick={() => toggleModule(opt.id)}
                                    className={cn(
                                        "p-3 rounded-2xl border-2 transition-all cursor-pointer flex flex-col justify-between select-none group",
                                        isChecked 
                                            ? "bg-indigo-950/80 border-indigo-400 shadow-md shadow-indigo-950/50 scale-[1.01]" 
                                            : "bg-slate-900/50 border-white/5 hover:border-white/20 hover:bg-slate-900/80 opacity-75 hover:opacity-100"
                                    )}
                                >
                                    <div className="flex items-start justify-between gap-2 mb-1.5">
                                        <div className="flex items-center gap-2">
                                            <div className={cn(
                                                "p-1.5 rounded-xl border flex items-center justify-center transition-colors flex-shrink-0",
                                                isChecked ? "bg-indigo-600/30 border-indigo-400/50" : "bg-slate-950 border-white/10"
                                            )}>
                                                {opt.icon}
                                            </div>
                                            <h5 className="font-bold text-xs text-white leading-tight">{opt.label}</h5>
                                        </div>
                                        <div className={cn(
                                            "w-4 h-4 rounded-md border flex items-center justify-center flex-shrink-0 transition-colors mt-0.5",
                                            isChecked ? "bg-indigo-500 border-indigo-400 text-white" : "border-white/20 bg-slate-950"
                                        )}>
                                            {isChecked && <Check className="w-3 h-3 stroke-[3]" />}
                                        </div>
                                    </div>
                                    <p className="text-[10px] text-slate-400 group-hover:text-slate-300 leading-snug line-clamp-2">
                                        {opt.description}
                                    </p>

                                    {/* 🎮 Toplu Test Arenası / Tekli Soru Adımları / Boşluklu Cümle Sayısı Belirleme */}
                                    {(opt.id === 'multipleChoiceQuestions' ||
                                      opt.id === 'individualMcqQuestions' ||
                                      opt.id === 'individualFillInTheBlankQuestions' ||
                                      opt.id === 'individualTrueFalseQuestions' ||
                                      opt.id === 'clozeParagraph') &&
                                      isChecked && (
                                        <div
                                            className="mt-2.5 pt-2 border-t border-amber-500/20 flex items-center justify-between gap-1"
                                            onClick={(e) => e.stopPropagation()}
                                        >
                                            <span className="text-[10px] font-bold text-amber-300 flex items-center gap-1">
                                                <span>
                                                    {opt.id === 'multipleChoiceQuestions'
                                                        ? '🎯 Soru Sayısı:'
                                                        : opt.id === 'clozeParagraph'
                                                            ? '📝 Cümle Sayısı:'
                                                            : '🪜 Adım Sayısı:'}
                                                </span>
                                            </span>
                                            <div className="flex items-center gap-1 bg-amber-950/80 p-0.5 rounded-lg border border-amber-500/40">
                                                {(opt.id === 'multipleChoiceQuestions' || opt.id === 'individualMcqQuestions'
                                                    ? [3, 5, 7, 10]
                                                    : opt.id === 'clozeParagraph'
                                                        ? [3, 4, 5, 6, 7, 8]
                                                        : [3, 5, 7]
                                                ).map(cnt => {
                                                    const currentVal =
                                                        opt.id === 'multipleChoiceQuestions'
                                                            ? multipleChoiceCount
                                                            : opt.id === 'individualMcqQuestions'
                                                                ? individualMcqCount
                                                                : opt.id === 'individualFillInTheBlankQuestions'
                                                                    ? individualFitbCount
                                                                    : opt.id === 'clozeParagraph'
                                                                        ? clozeSentenceCount
                                                                        : individualTfCount;
                                                    return (
                                                        <button
                                                            key={cnt}
                                                            type="button"
                                                            onClick={(e) => {
                                                                e.stopPropagation();
                                                                if (opt.id === 'multipleChoiceQuestions') setMultipleChoiceCount(cnt);
                                                                else if (opt.id === 'individualMcqQuestions') setIndividualMcqCount(cnt);
                                                                else if (opt.id === 'individualFillInTheBlankQuestions') setIndividualFitbCount(cnt);
                                                                else if (opt.id === 'clozeParagraph') setClozeSentenceCount(cnt);
                                                                else setIndividualTfCount(cnt);
                                                            }}
                                                            className={cn(
                                                                "px-2 py-0.5 rounded text-[10px] font-bold transition-all cursor-pointer",
                                                                currentVal === cnt
                                                                    ? "bg-amber-500 text-slate-950 font-black shadow-sm"
                                                                    : "text-amber-200/70 hover:bg-amber-500/20 hover:text-white"
                                                            )}
                                                        >
                                                            {cnt}
                                                        </button>
                                                    );
                                                })}
                                            </div>
                                        </div>
                                    )}
                                </div>
                            );
                        })}
                    </div>
                )}
            </div>
        </div>

        {/* ══ 6. STICKY ALT AKSİYON ÇUBUĞU ══ */}
        <div className="p-3 sm:px-6 border-t border-white/10 bg-slate-900/90 backdrop-blur-md flex items-center justify-between flex-shrink-0">
            <div className="flex items-center gap-3">
                {activeTab === 'prompt' ? (
                    <span className="text-xs font-bold text-emerald-300 bg-emerald-950/80 border border-emerald-500/40 px-3 py-1 rounded-xl">
                        💬 Serbest İstek Modu
                    </span>
                ) : (
                    <span className="text-xs font-bold text-white bg-indigo-950 border border-indigo-500/40 px-3 py-1 rounded-xl">
                        ✨ <span className="text-indigo-300 font-black">{totalSelectedCount}</span> Modül Seçildi
                    </span>
                )}
                <span className="text-[11px] text-slate-400 hidden sm:inline">
                    Model: <span className="font-bold text-indigo-400">{activeModelId}</span>
                </span>
            </div>

            <div className="flex items-center gap-2">
                <Button 
                    type="button" 
                    variant="ghost" 
                    onClick={handleClose} 
                    disabled={isGenerating}
                    className="text-slate-400 hover:text-white text-xs rounded-xl"
                >
                    Vazgeç
                </Button>

                {activeTab === 'prompt' ? (
                    <Button 
                        type="button"
                        onClick={() => handleGenerateFromCustomPrompt()}
                        disabled={isGenerating || !customPrompt.trim()}
                        className="bg-gradient-to-r from-emerald-600 via-teal-600 to-indigo-600 hover:from-emerald-500 hover:to-teal-500 text-white font-black text-xs px-5 sm:px-6 rounded-xl shadow-xl shadow-emerald-950/50 disabled:opacity-40 cursor-pointer"
                    >
                        {isGenerating ? (
                            <><Loader2 className="w-4 h-4 mr-2 animate-spin" /> İsteğiniz Hazırlanıyor...</>
                        ) : (
                            <><Sparkles className="w-4 h-4 mr-2 text-yellow-300" /> İstediğimi Üret & Ekle</>
                        )}
                    </Button>
                ) : (
                    <Button 
                        type="button"
                        onClick={handleGenerate}
                        disabled={isGenerating || totalSelectedCount === 0}
                        className="bg-gradient-to-r from-purple-600 via-indigo-600 to-blue-600 hover:from-purple-500 hover:to-indigo-500 text-white font-black text-xs px-5 sm:px-6 rounded-xl shadow-xl shadow-purple-950/50 disabled:opacity-40 cursor-pointer"
                    >
                        {isGenerating ? (
                            <><Loader2 className="w-4 h-4 mr-2 animate-spin" /> İçerikler Üretiliyor...</>
                        ) : (
                            <><Sparkles className="w-4 h-4 mr-2 text-yellow-300" /> {totalSelectedCount > 0 ? `Seçilen ${totalSelectedCount} Adımı Üret` : 'Modül Seçin'}</>
                        )}
                    </Button>
                )}
            </div>
        </div>
      </div>
    </div>
  );
}
