'use client';

import React, { useCallback, useEffect, useState, useRef, useMemo } from 'react';
import { useParams, usePathname, useSearchParams, useRouter } from 'next/navigation';
import { fetchCurriculumFresh, getClientCurriculumVersion, CURRICULUM_INVALIDATED_EVENT } from '@/lib/curriculum-fetch';
import { getCachedSteps } from '@/lib/lesson-cache';
import {
    fetchTopicGameDataCounts,
    evaluateGameAvailability,
    type GameAvailability,
} from '@/lib/topic-game-availability';
import {
    readFavoriteGames,
    readRecentGames,
    toggleFavoriteGame,
    recordRecentGame,
    isTopicGamePrefKey,
} from '@/lib/topic-game-prefs';
import {
    Loader2,
    ArrowLeft,
    BookOpen,
    Columns,
    Gamepad2,
    Plus,
    Minus,
    Maximize2,
    Minimize2,
    Search,
    Crosshair,
    Shuffle,
    Lightbulb,
    Puzzle,
    Skull,
    Target,
    Link2,
    Pencil,
    Package,
    Wind,
    BrainCircuit,
    Milestone,
    Book,
    MousePointerClick,
    Grid3x3,
    Sparkles,
    Trophy,
    Zap,
    Play,
    Users,
    Swords,
    Castle,
    Shield,
    Globe,
    ArrowRight,
    Bomb,
    Printer,
    Lock,
    Star,
    ChevronRight,
    X,
    History,
    CheckCircle2,
    AlertTriangle,
} from 'lucide-react';
import { Button } from '@/components/ui/button';
import { cn } from '@/lib/utils';
import { Tabs, TabsContent, TabsList, TabsTrigger } from '@/components/ui/tabs';
import Link from 'next/link';
import type { YazilacaklarContent } from '@/lib/types';
import { useAuth } from '@/context/auth-context';
import { isGameVisibleForUser } from '@/lib/game-visibility';
import { getTopicHtmlFallbackAction } from '@/app/konu/actions';
import { getTopicStepsFallbackAction } from '@/app/student/ders/actions';
import { loadTopicNotesAndDefinitions } from '@/lib/topic-notes-loader';
import { WordwallTab } from '@/components/wordwall';
import { SketchnoteNotesViewer } from '@/components/sketchnote-notes-viewer';
import { StructuredSummaryViewer } from '@/components/structured-summary-viewer';
import { parseStructuredSummary, serializeStructuredSummaryToHtml } from '@/lib/structured-summary';
import {
    SmartboardPresentationModal,
    type SmartboardSectionItem,
} from '@/components/smartboard-presentation-modal';
import { prepareNotebookSheetForIframe } from '@/lib/notebook-sheet-template';
import { useToast } from '@/hooks/use-toast';
import { saveOzetContent } from '@/app/teacher/ozetler/actions';
import { SummaryVisualEditorToolbar } from '@/components/summary-visual-editor-toolbar';

const TOPIC_TAB_VALUES = ['akis', 'ozet', 'notlar', 'etkinlikler', 'wordwall'] as const;
type TopicTab = (typeof TOPIC_TAB_VALUES)[number];

function normalizeTopicTab(value: string | null): TopicTab {
    if (value && (TOPIC_TAB_VALUES as readonly string[]).includes(value)) {
        return value as TopicTab;
    }
    return 'ozet';
}

// =================================================================================================
// 1. BİLEŞEN: ÖZET
// =================================================================================================
const SummaryTab = ({
    courseId,
    unitId,
    topicId,
    title,
    canEdit,
}: {
    courseId: string;
    unitId: string;
    topicId: string;
    title: string;
    canEdit: boolean;
}) => {
    const [htmlContent, setHtmlContent] = useState<string | null>(null);
    const [zoomLevel, setZoomLevel] = useState<number>(1);
    const iframeRef = useRef<HTMLIFrameElement>(null);
    const containerRef = useRef<HTMLDivElement>(null);
    const [isFullscreen, setIsFullscreen] = useState(false);
    const { toast } = useToast();
    const [isVisualEditing, setIsVisualEditing] = useState(false);
    const [isSavingVisual, setIsSavingVisual] = useState(false);
    const [smartboardModal, setSmartboardModal] = useState<{
        isOpen: boolean;
        currentIndex: number;
        sections: SmartboardSectionItem[];
    }>({
        isOpen: false,
        currentIndex: 0,
        sections: [],
    });

    const handleVisualSave = async (cleanHtml: string) => {
        if (!courseId || !unitId) return;
        setIsSavingVisual(true);
        try {
            const res = await saveOzetContent(courseId, unitId, topicId, cleanHtml);
            if (res.success) {
                setHtmlContent(cleanHtml);
                setIsVisualEditing(false);
                toast({
                    title: 'Özet Güncellendi 🎉',
                    description: 'Yaptığınız değişiklikler başarıyla kaydedildi.',
                });
            } else {
                toast({
                    title: 'Hata',
                    description: res.error || 'Özet kaydedilemedi.',
                    variant: 'destructive',
                });
            }
        } catch (err: any) {
            toast({
                title: 'Hata',
                description: err.message || 'Kaydetme sırasında bir hata oluştu.',
                variant: 'destructive',
            });
        } finally {
            setIsSavingVisual(false);
        }
    };

    useEffect(() => {
        let isMounted = true;
        if (!topicId || topicId === 'undefined' || !courseId || !unitId) return;

        const fetchHtml = async () => {
            try {
                try {
                    const staticRes = await fetchCurriculumFresh(`/curriculum/ozetler/${topicId}.html`);
                    if (staticRes.ok) {
                        const text = await staticRes.text();
                        if (text && text.trim().length > 0) {
                            if (isMounted) setHtmlContent(text);
                            return;
                        }
                    }
                } catch (staticErr) {
                    console.warn('Static ozet fetch failed, falling back to Firestore:', staticErr);
                }

                const fallback = await getTopicHtmlFallbackAction({ courseId, unitId, topicId });
                if (!isMounted) return;
                setHtmlContent(
                    fallback.htmlContent ||
                        '<p class="text-center p-8 text-slate-500 font-medium">Özet içeriği henüz eklenmemiş.</p>'
                );
            } catch (e) {
                console.error(e);
                if (isMounted) {
                    setHtmlContent(
                        '<p class="text-center p-8 text-slate-500 font-medium">Özet yüklenirken bir hata oluştu.</p>'
                    );
                }
            }
        };
        fetchHtml();

        const handleFullscreenChange = () =>
            setIsFullscreen(document.fullscreenElement === containerRef.current);
        document.addEventListener('fullscreenchange', handleFullscreenChange);

        const handleWindowMessage = (event: MessageEvent) => {
            if (event.data?.type === 'OPEN_SMARTBOARD_SECTION_MODAL') {
                setSmartboardModal({
                    isOpen: true,
                    currentIndex: event.data.currentIndex || 0,
                    sections: event.data.sections || [],
                });
            } else if (event.data?.type === 'CLOSE_SMARTBOARD_SECTION_MODAL') {
                setSmartboardModal((prev) => ({ ...prev, isOpen: false }));
            } else if (event.data?.type === 'REQUEST_FULLSCREEN') {
                if (!document.fullscreenElement) {
                    containerRef.current?.requestFullscreen?.().catch(() => {});
                } else {
                    document.exitFullscreen?.().catch(() => {});
                }
            }
        };
        window.addEventListener('message', handleWindowMessage);

        return () => {
            isMounted = false;
            document.removeEventListener('fullscreenchange', handleFullscreenChange);
            window.removeEventListener('message', handleWindowMessage);
        };
    }, [courseId, unitId, topicId]);

    const toggleFullscreen = () => {
        if (!document.fullscreenElement) {
            containerRef.current?.requestFullscreen?.().catch(() => {});
        } else {
            document.exitFullscreen?.().catch(() => {});
        }
    };

    const triggerSectionFocus = () => {
        iframeRef.current?.contentWindow?.postMessage({ type: 'TRIGGER_FIRST_SECTION_FOCUS' }, '*');
    };

    const handlePrint = () => {
        if (iframeRef.current?.contentWindow) {
            iframeRef.current.contentWindow.focus();
            iframeRef.current.contentWindow.print();
        } else {
            window.print();
        }
    };

    const structuredSummary = useMemo(
        () => (htmlContent ? parseStructuredSummary(htmlContent) : null),
        [htmlContent]
    );

    const preparedHtml = useMemo(() => {
        if (!htmlContent || structuredSummary) return '';
        return prepareNotebookSheetForIframe(htmlContent, zoomLevel, { useExternalFocusModal: true });
    }, [htmlContent, zoomLevel, structuredSummary]);

    if (htmlContent === null) {
        return (
            <div className="flex flex-col items-center justify-center py-24 gap-3">
                <Loader2 className="h-10 w-10 animate-spin text-indigo-500" />
                <p className="text-xs sm:text-sm font-bold text-slate-500">Konu özeti hazırlanıyor...</p>
            </div>
        );
    }

    if (structuredSummary) {
        return (
            <div
                ref={containerRef}
                className={cn(
                    'w-full transition-all duration-300',
                    isFullscreen
                        ? 'fixed inset-0 z-[100] h-[100dvh] w-screen overflow-y-auto bg-slate-50 p-3 sm:p-6'
                        : 'max-w-[1400px] mx-auto px-3 sm:px-6 py-4 sm:py-6 pb-20'
                )}
            >
                <StructuredSummaryViewer
                    summary={structuredSummary}
                    showToolbar={true}
                    enablePrintPortal={true}
                    isEditing={canEdit ? isVisualEditing : false}
                    onToggleEdit={canEdit ? () => setIsVisualEditing((prev) => !prev) : undefined}
                    onSaveEdit={
                        canEdit
                            ? (updated) => handleVisualSave(serializeStructuredSummaryToHtml(updated))
                            : undefined
                    }
                    isSaving={isSavingVisual}
                    onOpenSmartboardSection={(sections, index) =>
                        setSmartboardModal({
                            isOpen: true,
                            sections,
                            currentIndex: index,
                        })
                    }
                />
                <SmartboardPresentationModal
                    isOpen={smartboardModal.isOpen}
                    onClose={() => setSmartboardModal((prev) => ({ ...prev, isOpen: false }))}
                    sections={smartboardModal.sections}
                    initialIndex={smartboardModal.currentIndex}
                />
            </div>
        );
    }

    return (
        <div
            ref={containerRef}
            className={cn(
                'w-full flex flex-col bg-white transition-all duration-300',
                isFullscreen
                    ? 'fixed inset-0 z-[100] h-[100dvh] w-screen'
                    : 'max-w-[1600px] mx-auto sm:my-4 sm:rounded-3xl sm:border-2 sm:border-slate-200/90 sm:border-b-[5px] sm:border-b-slate-300/80 sm:shadow-sm overflow-hidden min-h-[calc(100dvh-130px)]'
            )}
        >
            {/* Özet Üst Araç Çubuğu (İçeriğin üzerine binmez) */}
            <div className="bg-slate-50/90 border-b border-slate-200 px-3 sm:px-5 py-2 flex items-center justify-between gap-2 flex-wrap shrink-0">
                {/* Sol: Zoom Kontrolleri */}
                <div className="flex items-center gap-1 bg-white rounded-xl p-1 border-2 border-slate-200 shadow-xs">
                    <button
                        type="button"
                        onClick={() => setZoomLevel((z) => Math.max(0.7, Number((z - 0.1).toFixed(1))))}
                        aria-label="Küçült"
                        className="w-7 h-7 sm:w-8 sm:h-8 rounded-lg text-slate-600 hover:bg-slate-100 flex items-center justify-center transition-colors"
                    >
                        <Minus className="h-3.5 w-3.5 sm:h-4 sm:w-4" />
                    </button>
                    <button
                        type="button"
                        onClick={() => setZoomLevel(1)}
                        title="Yakınlaştırmayı sıfırla"
                        className="text-[11px] font-extrabold text-slate-700 hover:text-indigo-600 px-1.5 tabular-nums min-w-[2.6rem] text-center"
                    >
                        {Math.round(zoomLevel * 100)}%
                    </button>
                    <button
                        type="button"
                        onClick={() => setZoomLevel((z) => Math.min(1.8, Number((z + 0.1).toFixed(1))))}
                        aria-label="Büyüt"
                        className="w-7 h-7 sm:w-8 sm:h-8 rounded-lg text-slate-600 hover:bg-slate-100 flex items-center justify-center transition-colors"
                    >
                        <Plus className="h-3.5 w-3.5 sm:h-4 sm:w-4" />
                    </button>
                </div>

                {/* Sağ: Odaklan, Yazdır, (Öğretmense Düzenle), Tam Ekran */}
                <div className="flex items-center gap-1.5 sm:gap-2">
                    <Button
                        type="button"
                        size="sm"
                        onClick={triggerSectionFocus}
                        className="bg-sky-500 hover:bg-sky-600 text-white font-extrabold text-xs rounded-xl px-2.5 sm:px-3.5 h-9 shadow-xs border border-sky-600 border-b-[3px] border-b-sky-800 flex items-center gap-1.5 active:translate-y-[1px]"
                        title="Bölümleri Odak Modunda Göster"
                    >
                        <Sparkles className="h-3.5 w-3.5 shrink-0" />
                        <span className="hidden sm:inline">Odak Modu</span>
                    </Button>

                    <Button
                        type="button"
                        size="sm"
                        onClick={handlePrint}
                        className="bg-emerald-500 hover:bg-emerald-600 text-white font-extrabold text-xs rounded-xl px-2.5 sm:px-3.5 h-9 shadow-xs border border-emerald-600 border-b-[3px] border-b-emerald-800 flex items-center gap-1.5 active:translate-y-[1px]"
                        title="Özeti Yazdır veya PDF Olarak Kaydet"
                    >
                        <Printer className="h-3.5 w-3.5 shrink-0" />
                        <span className="hidden sm:inline">Yazdır / PDF</span>
                    </Button>

                    {canEdit && (
                        <Button
                            type="button"
                            size="sm"
                            onClick={() => setIsVisualEditing((prev) => !prev)}
                            className={cn(
                                'font-extrabold text-xs rounded-xl px-2.5 sm:px-3.5 h-9 shadow-xs border border-b-[3px] flex items-center gap-1.5 active:translate-y-[1px]',
                                isVisualEditing
                                    ? 'bg-amber-500 hover:bg-amber-600 text-white border-amber-600 border-b-amber-800'
                                    : 'bg-violet-600 hover:bg-violet-700 text-white border-violet-700 border-b-violet-900'
                            )}
                            title="Özet üzerindeki yazıları düzenle"
                        >
                            <Pencil className="h-3.5 w-3.5 shrink-0" />
                            <span className="hidden sm:inline">
                                {isVisualEditing ? 'Düzenlemeyi Bitir' : 'Düzenle'}
                            </span>
                        </Button>
                    )}

                    <Button
                        type="button"
                        variant="outline"
                        size="icon"
                        onClick={toggleFullscreen}
                        className="bg-white hover:bg-slate-100 text-slate-700 rounded-xl h-9 w-9 border-2 border-slate-200 border-b-[3px] border-b-slate-300 shrink-0"
                        title={isFullscreen ? 'Tam Ekrandan Çık' : 'Tam Ekran Yap'}
                    >
                        {isFullscreen ? <Minimize2 className="h-4 w-4" /> : <Maximize2 className="h-4 w-4" />}
                    </Button>
                </div>
            </div>

            {canEdit && (
                <SummaryVisualEditorToolbar
                    iframeRef={iframeRef}
                    isEditing={isVisualEditing}
                    onToggleEdit={() => setIsVisualEditing((prev) => !prev)}
                    onSave={handleVisualSave}
                    onCancel={() => setIsVisualEditing(false)}
                    isSaving={isSavingVisual}
                    title={title}
                />
            )}

            <iframe
                ref={iframeRef}
                srcDoc={preparedHtml}
                className={cn(
                    'w-full border-0 block bg-white flex-1',
                    isFullscreen
                        ? 'h-[calc(100dvh-56px)]'
                        : isVisualEditing
                        ? 'min-h-[75dvh] h-[calc(100dvh-210px)]'
                        : 'min-h-[78dvh] h-[calc(100dvh-160px)]'
                )}
                title={title}
                allow="fullscreen"
                allowFullScreen={true}
                sandbox="allow-scripts allow-same-origin allow-popups allow-forms allow-modals"
            />

            <SmartboardPresentationModal
                isOpen={smartboardModal.isOpen}
                onClose={() => setSmartboardModal((prev) => ({ ...prev, isOpen: false }))}
                sections={smartboardModal.sections}
                initialIndex={smartboardModal.currentIndex}
            />
        </div>
    );
};

// =================================================================================================
// 2. BİLEŞEN: NOTLAR
// =================================================================================================
const NotesTab = ({
    courseId,
    unitId,
    topicId,
    topicTitle,
    courseName,
    unitName,
}: {
    courseId: string;
    unitId: string;
    topicId: string;
    topicTitle: string;
    courseName?: string;
    unitName?: string;
}) => {
    const [content, setContent] = useState<YazilacaklarContent | null>(null);
    const mainContentRef = useRef<HTMLDivElement>(null);
    const [isFullscreen, setIsFullscreen] = useState(false);

    useEffect(() => {
        let isMounted = true;
        if (!topicId || topicId === 'undefined' || !courseId || !unitId) return;

        const fetchData = async () => {
            try {
                const { conceptDefinitions, notes } = await loadTopicNotesAndDefinitions({
                    courseId,
                    unitId,
                    topicId,
                });
                if (!isMounted) return;
                setContent({
                    conceptDefinitions,
                    notes,
                });
            } catch (e) {
                console.error(e);
                if (isMounted) setContent({ conceptDefinitions: [], notes: [] });
            }
        };
        fetchData();

        const handleFullscreenChange = () =>
            setIsFullscreen(document.fullscreenElement === mainContentRef.current);
        document.addEventListener('fullscreenchange', handleFullscreenChange);
        return () => {
            isMounted = false;
            document.removeEventListener('fullscreenchange', handleFullscreenChange);
        };
    }, [courseId, unitId, topicId]);

    const toggleFullscreen = () => {
        if (!document.fullscreenElement) {
            mainContentRef.current?.requestFullscreen?.().catch(() => {});
        } else {
            document.exitFullscreen?.().catch(() => {});
        }
    };

    if (!content) {
        return (
            <div className="flex flex-col items-center justify-center py-24 gap-3">
                <Loader2 className="h-10 w-10 animate-spin text-amber-500" />
                <p className="text-xs sm:text-sm font-bold text-slate-500">Notlar ve kavramlar yükleniyor...</p>
            </div>
        );
    }

    return (
        <div ref={mainContentRef} className="w-full">
            <SketchnoteNotesViewer
                topicTitle={topicTitle}
                courseName={courseName}
                unitName={unitName}
                conceptDefinitions={content.conceptDefinitions || []}
                notes={content.notes || []}
                isFullscreen={isFullscreen}
                onToggleFullscreen={toggleFullscreen}
                showToolbar={true}
            />
        </div>
    );
};

// =================================================================================================
// 3. BİLEŞEN: OYUNLAR
// =================================================================================================
type TopicGameItem = {
    href: string;
    label: string;
    sub: string;
    icon: React.ElementType;
    gradient: string;
    hoverBorder: string;
    badge?: 'YENİ' | 'POPÜLER';
    isTeam: boolean;
};

const TOPIC_GAMES: TopicGameItem[] = [
    { href: '/oyunlar/saatli-bomba', label: 'Saatli Bomba', sub: 'Süre dolmadan bil', icon: Bomb, gradient: 'from-rose-500 to-red-600 shadow-rose-500/30', hoverBorder: 'hover:border-rose-300', badge: 'YENİ', isTeam: true },
    { href: '/oyunlar/carkifelek', label: 'Çarkıfelek', sub: 'Çevir, puanı kap', icon: Star, gradient: 'from-fuchsia-500 to-pink-600 shadow-fuchsia-500/30', hoverBorder: 'hover:border-fuchsia-300', badge: 'YENİ', isTeam: true },
    { href: '/oyunlar/kavram-yarismasi', label: 'Kavram Yarışması', sub: 'Hızlı bilgi düellosu', icon: BrainCircuit, gradient: 'from-pink-500 to-rose-600 shadow-pink-500/30', hoverBorder: 'hover:border-pink-300', isTeam: true },
    { href: '/oyunlar/kutu-ac', label: 'Kutu Aç', sub: 'Gizemli kutular', icon: Package, gradient: 'from-indigo-500 to-blue-600 shadow-indigo-500/30', hoverBorder: 'hover:border-indigo-300', isTeam: true },
    { href: '/oyunlar/tornado', label: 'Tornado', sub: 'Fırtınadan kaç', icon: Wind, gradient: 'from-cyan-500 to-teal-600 shadow-cyan-500/30', hoverBorder: 'hover:border-cyan-300', isTeam: true },
    { href: '/oyunlar/anagram-duvari', label: 'Anagram Duvarı', sub: 'Karışık harfler', icon: Grid3x3, gradient: 'from-amber-400 to-orange-500 shadow-amber-500/30', hoverBorder: 'hover:border-amber-300', badge: 'YENİ', isTeam: true },
    { href: '/oyunlar/tirmanma-yarisi', label: 'Tırmanma Yarışı', sub: 'Zirveye tırman', icon: Swords, gradient: 'from-rose-500 to-orange-600 shadow-rose-500/30', hoverBorder: 'hover:border-rose-300', badge: 'YENİ', isTeam: true },
    { href: '/oyunlar/fetih-oyunu', label: 'Fetih Oyunu', sub: 'Kaleleri fethet', icon: Castle, gradient: 'from-emerald-500 to-green-600 shadow-emerald-500/30', hoverBorder: 'hover:border-emerald-300', badge: 'YENİ', isTeam: true },

    { href: '/oyunlar/milyoner-yarismasi', label: '1000 Puan İster?', sub: 'Basamakları tırman', icon: Trophy, gradient: 'from-violet-500 to-purple-600 shadow-purple-500/30', hoverBorder: 'hover:border-purple-300', badge: 'POPÜLER', isTeam: false },
    { href: '/oyunlar/yazi-tura', label: 'Gol Kralı', sub: "Penaltıyla 90'a at", icon: Trophy, gradient: 'from-amber-400 to-orange-500 shadow-amber-500/30', hoverBorder: 'hover:border-amber-300', isTeam: false },
    { href: '/oyunlar/siber-sifre-kirici', label: 'Siber Şifre Kırıcı', sub: 'Şifreleri çöz', icon: Lock, gradient: 'from-emerald-500 to-teal-600 shadow-emerald-500/30', hoverBorder: 'hover:border-emerald-300', badge: 'YENİ', isTeam: false },
    { href: '/oyunlar/kelime-avi', label: 'Kelime Avı', sub: 'Gizli kelimeleri bul', icon: Search, gradient: 'from-teal-500 to-emerald-600 shadow-teal-500/30', hoverBorder: 'hover:border-teal-300', isTeam: false },
    { href: '/oyunlar/kavram-avi', label: 'Kavram Avı', sub: 'Kavramı yakala', icon: Crosshair, gradient: 'from-cyan-500 to-sky-600 shadow-cyan-500/30', hoverBorder: 'hover:border-cyan-300', isTeam: false },
    { href: '/oyunlar/eslestirme', label: 'Eşleştirme', sub: 'Eşini bul ve bağla', icon: Puzzle, gradient: 'from-blue-500 to-indigo-600 shadow-blue-500/30', hoverBorder: 'hover:border-blue-300', isTeam: false },
    { href: '/oyunlar/cumle-olusturma', label: 'Cümle Ustası', sub: 'Sözcükleri sırala', icon: Shuffle, gradient: 'from-orange-500 to-red-500 shadow-orange-500/30', hoverBorder: 'hover:border-orange-300', isTeam: false },
    { href: '/oyunlar/adam-asmaca', label: 'Adam Asmaca', sub: 'Harfleri tahmin et', icon: Skull, gradient: 'from-rose-500 to-pink-600 shadow-rose-500/30', hoverBorder: 'hover:border-rose-300', isTeam: false },
    { href: '/oyunlar/hedefi-vur', label: 'Hedefi Vur', sub: 'Doğru şıkkı vur', icon: MousePointerClick, gradient: 'from-red-500 to-rose-600 shadow-red-500/30', hoverBorder: 'hover:border-red-300', isTeam: false },
    { href: '/oyunlar/bil-bakalim', label: 'Bil Bakalım', sub: 'Kısa hızlı test', icon: Lightbulb, gradient: 'from-amber-400 to-yellow-500 shadow-amber-500/30', hoverBorder: 'hover:border-amber-300', isTeam: false },
    { href: '/oyunlar/dogru-yanlis-zinciri', label: 'D/Y Zinciri', sub: 'Seriyi bozma', icon: Link2, gradient: 'from-slate-600 to-slate-800 shadow-slate-500/30', hoverBorder: 'hover:border-slate-300', isTeam: false },
    { href: '/oyunlar/acik-uclu-cevapla', label: 'Açık Uçlu', sub: 'Yazarak cevapla', icon: Pencil, gradient: 'from-purple-500 to-violet-600 shadow-purple-500/30', hoverBorder: 'hover:border-purple-300', isTeam: false },
    { href: '/oyunlar/ilim-hazinesi', label: 'İlim Hazinesi', sub: 'Hazine sandıkları', icon: Book, gradient: 'from-emerald-500 to-green-600 shadow-emerald-500/30', hoverBorder: 'hover:border-emerald-300', isTeam: false },
    { href: '/oyunlar/labirent', label: 'Labirent', sub: 'Doğru çıkışa koş', icon: Milestone, gradient: 'from-sky-500 to-blue-600 shadow-sky-500/30', hoverBorder: 'hover:border-sky-300', isTeam: false },
    { href: '/oyunlar/balon-avcisi', label: 'Balon Avcısı', sub: 'Doğru balonu patlat', icon: Target, gradient: 'from-pink-500 to-rose-500 shadow-pink-500/30', hoverBorder: 'hover:border-pink-300', isTeam: false },
];

const GamesTab = ({
    courseName,
    unitName,
    topicName,
    courseId,
    unitId,
    topicId,
    onSwitchToWordwall,
}: {
    courseName: string;
    unitName: string;
    topicName: string;
    courseId: string;
    unitId: string;
    topicId: string;
    onSwitchToWordwall?: () => void;
}) => {
    const { user } = useAuth();
    const visibleGames = useMemo(
        () => TOPIC_GAMES.filter((game) => isGameVisibleForUser(game.href, user)),
        [user]
    );
    const [gameFilter, setGameFilter] = useState<'all' | 'team' | 'solo' | 'favorites' | 'ready'>('all');
    const [searchQuery, setSearchQuery] = useState('');
    const [favoriteHrefs, setFavoriteHrefs] = useState<string[]>([]);
    const [recentHrefs, setRecentHrefs] = useState<string[]>([]);
    const [availability, setAvailability] = useState<Record<string, GameAvailability> | null>(null);
    const [availabilityLoading, setAvailabilityLoading] = useState(true);

    // Favori ve son oynanan oyun tercihleri (localStorage)
    useEffect(() => {
        const syncPrefs = () => {
            setFavoriteHrefs(readFavoriteGames());
            setRecentHrefs(readRecentGames());
        };
        syncPrefs();
        const handleStorage = (event: StorageEvent) => {
            if (isTopicGamePrefKey(event.key)) syncPrefs();
        };
        window.addEventListener('storage', handleStorage);
        return () => window.removeEventListener('storage', handleStorage);
    }, []);

    // Konu verisinin oyunlara uygunluğunu statik dosyalardan hesapla (0 Firestore okuması)
    useEffect(() => {
        let cancelled = false;
        setAvailability(null);
        setAvailabilityLoading(true);

        const loadAvailability = async (forceCheck: boolean) => {
            const counts = await fetchTopicGameDataCounts(topicId, { forceCheck });
            if (cancelled) return;
            if (!counts) {
                setAvailability(null);
                setAvailabilityLoading(false);
                return;
            }
            const next: Record<string, GameAvailability> = {};
            for (const game of visibleGames) {
                const result = evaluateGameAvailability(game.href, counts);
                if (result) next[game.href] = result;
            }
            setAvailability(next);
            setAvailabilityLoading(false);
        };

        loadAvailability(false);
        const handleInvalidated = () => {
            loadAvailability(true);
        };
        window.addEventListener(CURRICULUM_INVALIDATED_EVENT, handleInvalidated);
        return () => {
            cancelled = true;
            window.removeEventListener(CURRICULUM_INVALIDATED_EVENT, handleInvalidated);
        };
    }, [topicId, visibleGames]);

    const favoriteSet = useMemo(() => new Set(favoriteHrefs), [favoriteHrefs]);
    const gameByHref = useMemo(() => new Map(visibleGames.map((game) => [game.href, game])), [visibleGames]);

    const readyGameCount = useMemo(() => {
        if (!availability) return 0;
        return visibleGames.filter((game) => availability[game.href]?.level === 'ready').length;
    }, [availability, visibleGames]);

    const quickLaunchGames = useMemo(() => {
        const ordered = [...recentHrefs, ...favoriteHrefs]
            .map((href) => gameByHref.get(href))
            .filter((game): game is TopicGameItem => Boolean(game));
        const seen = new Set<string>();
        const result: TopicGameItem[] = [];
        for (const game of ordered) {
            if (seen.has(game.href)) continue;
            seen.add(game.href);
            result.push(game);
            if (result.length >= 4) break;
        }
        return result;
    }, [recentHrefs, favoriteHrefs, gameByHref]);

    const normalizedQ = searchQuery.trim().toLocaleLowerCase('tr');

    const filteredGames = useMemo(() => {
        const matches = visibleGames.filter((g) => {
            const matchesType =
                gameFilter === 'all' ||
                (gameFilter === 'team' && g.isTeam) ||
                (gameFilter === 'solo' && !g.isTeam) ||
                (gameFilter === 'favorites' && favoriteSet.has(g.href)) ||
                (gameFilter === 'ready' && availability?.[g.href]?.level === 'ready');
            const matchesSearch =
                !normalizedQ ||
                g.label.toLocaleLowerCase('tr').includes(normalizedQ) ||
                g.sub.toLocaleLowerCase('tr').includes(normalizedQ);
            return matchesType && matchesSearch;
        });

        if (!availability) return matches;

        const rank = (game: TopicGameItem) => {
            const level = availability[game.href]?.level;
            return level === 'ready' ? 0 : level === 'insufficient' ? 2 : 1;
        };
        return matches
            .map((game, index) => ({ game, index }))
            .sort((a, b) => rank(a.game) - rank(b.game) || a.index - b.index)
            .map((entry) => entry.game);
    }, [gameFilter, normalizedQ, favoriteSet, availability, visibleGames]);

    const teamGames = useMemo(() => filteredGames.filter((g) => g.isTeam), [filteredGames]);
    const soloGames = useMemo(() => filteredGames.filter((g) => !g.isTeam), [filteredGames]);

    const buildGameUrl = (game: TopicGameItem) => {
        const params = new URLSearchParams({
            courseId: courseId || '',
            courseName: courseName || '',
            unitId: unitId || '',
            unitName: unitName || '',
            topicId: topicId || '',
            topicName: topicName || '',
            from: 'home',
            isStatic: 'true',
        });
        return `${game.href}/oyun?${params.toString()}`;
    };

    const handleToggleFavorite = (href: string) => {
        setFavoriteHrefs(toggleFavoriteGame(href));
    };

    const handleGameLaunch = (href: string) => {
        setRecentHrefs(recordRecentGame(href));
    };

    const getAvailabilityBadge = (href: string) => {
        const info = availability?.[href];
        if (!info) return null;
        if (info.level === 'ready') {
            return {
                text: `Hazır · ${info.count} ${info.unit}`,
                title: `Bu konuda ${info.count} ${info.unit} hazır.`,
                icon: CheckCircle2,
                className: 'bg-emerald-50 border-emerald-200 text-emerald-700',
            };
        }
        return {
            text: info.count === 0 ? 'Veri yok' : 'Veri az',
            title:
                info.count === 0
                    ? `Bu oyun için bu konuda henüz ${info.unit} verisi yok (en az ${info.needed} ${info.unit} gerekli).`
                    : `Bu oyun için en az ${info.needed} ${info.unit} gerekli; bu konuda ${info.count} ${info.unit} var.`,
            icon: AlertTriangle,
            className: 'bg-amber-50 border-amber-200 text-amber-800',
        };
    };

    const renderGameCard = (activity: TopicGameItem) => {
        const Icon = activity.icon;
        const isFavorite = favoriteSet.has(activity.href);
        const badge = getAvailabilityBadge(activity.href);
        const BadgeIcon = badge?.icon;
        return (
            <div key={activity.href} className="relative h-full">
                <Link
                    href={buildGameUrl(activity)}
                    prefetch={false}
                    onClick={() => handleGameLaunch(activity.href)}
                    className="group block h-full"
                >
                    <div
                        className={cn(
                            'relative h-full rounded-2xl border-2 border-slate-200/90 border-b-[4px] border-b-slate-300/80 bg-white p-3 sm:p-3.5 shadow-sm hover:-translate-y-0.5 active:translate-y-[1px] transition-all duration-150 flex flex-col justify-between gap-2.5',
                            activity.hoverBorder
                        )}
                    >
                        <div className="flex items-start justify-between gap-2">
                            <div
                                className={cn(
                                    'w-10 h-10 sm:w-11 sm:h-11 rounded-xl bg-gradient-to-br text-white flex items-center justify-center shadow-sm shrink-0 group-hover:scale-105 transition-transform',
                                    activity.gradient
                                )}
                            >
                                <Icon className="h-5 w-5" />
                            </div>

                            <div className="flex items-center gap-1 shrink-0">
                                {activity.isTeam && (
                                    <span className="inline-flex items-center gap-0.5 px-1.5 py-0.5 rounded-full bg-rose-50 border border-rose-200 text-rose-700 text-[9px] font-black uppercase">
                                        <Users className="w-2.5 h-2.5" />
                                        <span className="hidden sm:inline">Takımlı</span>
                                    </span>
                                )}
                                {activity.badge && (
                                    <span
                                        className={cn(
                                            'px-1.5 py-0.5 rounded-full text-[9px] font-black uppercase border',
                                            activity.badge === 'POPÜLER'
                                                ? 'bg-amber-50 border-amber-200 text-amber-800'
                                                : 'bg-emerald-50 border-emerald-200 text-emerald-700'
                                        )}
                                    >
                                        {activity.badge}
                                    </span>
                                )}
                                {!activity.badge && !activity.isTeam && (
                                    <ChevronRight className="w-4 h-4 text-slate-300 group-hover:text-slate-600 transition-colors mt-0.5" />
                                )}
                            </div>
                        </div>

                        <div className="min-w-0 pr-6">
                            <h4 className="font-headline font-extrabold text-slate-900 text-xs sm:text-sm leading-tight truncate">
                                {activity.label}
                            </h4>
                            <p className="text-slate-500 text-[11px] font-semibold mt-0.5 truncate">
                                {activity.sub}
                            </p>
                            {badge && BadgeIcon && (
                                <span
                                    title={badge.title}
                                    className={cn(
                                        'mt-1.5 inline-flex max-w-full items-center gap-1 rounded-full border px-1.5 py-0.5 text-[9px] font-black uppercase tracking-wide',
                                        badge.className
                                    )}
                                >
                                    <BadgeIcon className="w-2.5 h-2.5 shrink-0" />
                                    <span className="truncate">{badge.text}</span>
                                </span>
                            )}
                        </div>
                    </div>
                </Link>
                <button
                    type="button"
                    onClick={() => handleToggleFavorite(activity.href)}
                    aria-pressed={isFavorite}
                    aria-label={isFavorite ? `${activity.label} favorilerden çıkar` : `${activity.label} favorilere ekle`}
                    title={isFavorite ? 'Favorilerden çıkar' : 'Favorilere ekle'}
                    className={cn(
                        'absolute bottom-2.5 right-2.5 z-10 inline-flex h-7 w-7 cursor-pointer items-center justify-center rounded-lg border transition-all active:scale-90 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-amber-400',
                        isFavorite
                            ? 'border-amber-200 bg-amber-50 text-amber-500'
                            : 'border-slate-200 bg-white/90 text-slate-300 hover:border-amber-200 hover:text-amber-500'
                    )}
                >
                    <Star className={cn('h-3.5 w-3.5', isFavorite && 'fill-amber-400 text-amber-500')} />
                </button>
            </div>
        );
    };

    const filterTabs: Array<{ key: typeof gameFilter; label: string }> = [
        { key: 'all', label: `Tümü (${visibleGames.length})` },
        { key: 'team', label: `Takımlı (${visibleGames.filter((g) => g.isTeam).length})` },
        { key: 'solo', label: `Bireysel (${visibleGames.filter((g) => !g.isTeam).length})` },
        ...(availability ? [{ key: 'ready' as const, label: `Uygun (${readyGameCount})` }] : []),
        { key: 'favorites', label: `Favoriler (${favoriteHrefs.length})` },
    ];

    return (
        <div className="max-w-7xl mx-auto px-3.5 sm:px-6 lg:px-8 py-4 sm:py-6 space-y-5 sm:space-y-6 pb-20">
            {/* WORDWALL CANLI BANNER */}
            {onSwitchToWordwall && (
                <button
                    type="button"
                    onClick={onSwitchToWordwall}
                    className="w-full text-left group relative overflow-hidden rounded-3xl bg-gradient-to-r from-blue-600 via-sky-500 to-indigo-600 p-4 sm:p-5 text-white shadow-md border-2 border-sky-300/40 border-b-[5px] border-b-indigo-900/60 hover:-translate-y-0.5 active:translate-y-[1px] transition-all"
                >
                    <div className="relative z-10 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                        <div className="flex items-start sm:items-center gap-3 min-w-0">
                            <div className="w-11 h-11 rounded-2xl bg-white/20 backdrop-blur-md border border-white/30 flex items-center justify-center shrink-0">
                                <Globe className="w-6 h-6 text-white" />
                            </div>
                            <div className="min-w-0">
                                <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full bg-amber-300 text-amber-950 text-[10px] font-black uppercase tracking-wider mb-1">
                                    <Sparkles className="w-3 h-3" /> Wordwall Motoru
                                </span>
                                <h3 className="text-sm sm:text-lg font-headline font-black text-white leading-tight truncate">
                                    Canlı Wordwall Etkinlikleri ({topicName})
                                </h3>
                                <p className="text-[11px] sm:text-xs text-sky-100 font-semibold mt-0.5">
                                    Eşleştirme, Anagram, Kutu Aç ve daha fazlasını canlı oyna.
                                </p>
                            </div>
                        </div>
                        <span className="inline-flex items-center justify-center gap-1.5 px-4 py-2 rounded-xl bg-white text-blue-700 font-extrabold text-xs shadow-sm shrink-0">
                            <span>Wordwall&apos;a Geç</span>
                            <ArrowRight className="w-3.5 h-3.5" />
                        </span>
                    </div>
                </button>
            )}

            {/* HIZLI BAŞLAT (Son oynanan & favoriler) */}
            {quickLaunchGames.length > 0 && (
                <section className="rounded-3xl bg-white border-2 border-slate-200/90 border-b-[5px] border-b-slate-300/80 p-3 sm:p-4 shadow-sm space-y-2.5">
                    <div className="flex items-center justify-between gap-2 px-0.5">
                        <h3 className="text-slate-700 font-extrabold text-xs uppercase tracking-[0.12em] flex items-center gap-2">
                            <span className="w-6 h-6 rounded-lg bg-amber-100 border border-amber-200 flex items-center justify-center">
                                <Zap className="w-3.5 h-3.5 text-amber-600" />
                            </span>
                            Hızlı Başlat
                        </h3>
                        <span className="text-[11px] font-bold text-slate-500">Son oynanan &amp; favoriler</span>
                    </div>
                    <div className="grid grid-cols-2 sm:grid-cols-4 gap-2">
                        {quickLaunchGames.map((game) => {
                            const Icon = game.icon;
                            const isFavorite = favoriteSet.has(game.href);
                            return (
                                <Link
                                    key={game.href}
                                    href={buildGameUrl(game)}
                                    prefetch={false}
                                    onClick={() => handleGameLaunch(game.href)}
                                    className="group flex min-w-0 items-center gap-2 rounded-2xl border-2 border-slate-200 bg-slate-50 px-2.5 py-2 hover:border-emerald-300 hover:bg-white active:scale-[0.98] transition-all touch-manipulation focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-amber-400"
                                >
                                    <span
                                        className={cn(
                                            'w-8 h-8 rounded-xl bg-gradient-to-br text-white flex items-center justify-center shrink-0 shadow-sm',
                                            game.gradient
                                        )}
                                    >
                                        <Icon className="h-4 w-4" />
                                    </span>
                                    <span className="min-w-0 flex-1">
                                        <span className="block truncate text-[11px] sm:text-xs font-extrabold text-slate-800">
                                            {game.label}
                                        </span>
                                        <span className="flex items-center gap-1 text-[9px] font-bold uppercase tracking-wider text-slate-500">
                                            {isFavorite ? (
                                                <Star className="w-2.5 h-2.5 fill-amber-400 text-amber-500" />
                                            ) : (
                                                <History className="w-2.5 h-2.5" />
                                            )}
                                            {isFavorite ? 'Favori' : 'Son oynanan'}
                                        </span>
                                    </span>
                                    <Play className="w-3.5 h-3.5 text-emerald-600 fill-current shrink-0" />
                                </Link>
                            );
                        })}
                    </div>
                </section>
            )}

            {/* ARAMA & FİLTRE */}
            <div className="rounded-3xl bg-white border-2 border-slate-200/90 border-b-[5px] border-b-slate-300/80 p-3 sm:p-4 shadow-sm space-y-3">
                <div className="relative flex items-center bg-slate-50 border-2 border-slate-200 focus-within:border-emerald-400 focus-within:bg-white rounded-2xl px-3.5 py-2 transition-colors">
                    <Search className="h-4 w-4 text-slate-400 mr-2.5 shrink-0" />
                    <input
                        type="text"
                        value={searchQuery}
                        onChange={(e) => setSearchQuery(e.target.value)}
                        placeholder={`${topicName} konusu için oyun ara...`}
                        className="bg-transparent border-none outline-none w-full text-xs sm:text-sm font-semibold text-slate-900 placeholder-slate-400"
                    />
                    {searchQuery && (
                        <button
                            type="button"
                            onClick={() => setSearchQuery('')}
                            aria-label="Aramayı temizle"
                            className="ml-1.5 p-1 rounded-full text-slate-400 hover:text-slate-700 hover:bg-slate-200 transition-colors"
                        >
                            <X className="h-3.5 w-3.5" />
                        </button>
                    )}
                </div>

                <div className="flex items-center gap-1.5 overflow-x-auto no-scrollbar pb-0.5">
                    {filterTabs.map((tab) => {
                        const active = gameFilter === tab.key;
                        return (
                            <button
                                key={tab.key}
                                type="button"
                                onClick={() => setGameFilter(tab.key)}
                                aria-pressed={active}
                                className={cn(
                                    'flex-shrink-0 px-3 py-1.5 rounded-xl font-extrabold text-xs border-2 transition-all whitespace-nowrap cursor-pointer active:scale-[0.98] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-amber-400',
                                    active
                                        ? 'bg-emerald-50 border-emerald-400 text-emerald-800 shadow-xs'
                                        : 'bg-slate-50 border-slate-200 text-slate-600 hover:bg-slate-100'
                                )}
                            >
                                {tab.label}
                            </button>
                        );
                    })}
                    {availabilityLoading && (
                        <span className="ml-auto shrink-0 inline-flex items-center gap-1 pl-2 text-[10px] font-bold text-slate-400">
                            <Loader2 className="h-3 w-3 animate-spin" />
                            Veri kontrol ediliyor
                        </span>
                    )}
                </div>
                {availability && (
                    <p className="flex items-center gap-1.5 px-0.5 text-[10px] font-semibold text-slate-500">
                        <CheckCircle2 className="w-3 h-3 shrink-0 text-emerald-500" />
                        Bu konu için {readyGameCount} oyun hazır; hazır oyunlar önce gösterilir. Rozetler oyunun bu konuda açılıp açılamayacağını gösterir.
                    </p>
                )}
            </div>

            {filteredGames.length === 0 ? (
                <div className="py-12 px-4 text-center rounded-3xl border-2 border-dashed border-slate-300 bg-white space-y-2.5">
                    <Gamepad2 className="h-10 w-10 text-emerald-400 mx-auto" />
                    <p className="text-slate-800 font-extrabold text-sm sm:text-base">
                        {gameFilter === 'favorites' && favoriteHrefs.length === 0 && !normalizedQ
                            ? 'Henüz favori oyun eklenmedi.'
                            : gameFilter === 'ready' && readyGameCount === 0 && !normalizedQ
                                ? 'Bu konu için verisi hazır oyun bulunamadı.'
                                : 'Aramanızla eşleşen oyun bulunamadı.'}
                    </p>
                    {gameFilter === 'favorites' && favoriteHrefs.length === 0 && !normalizedQ && (
                        <p className="text-slate-500 text-xs font-semibold max-w-md mx-auto">
                            Oyun kartlarının sağ altındaki yıldıza dokunarak sık kullandığın oyunları buraya ekleyebilirsin.
                        </p>
                    )}
                    {(gameFilter !== 'all' || normalizedQ) && (
                        <button
                            type="button"
                            onClick={() => {
                                setGameFilter('all');
                                setSearchQuery('');
                            }}
                            className="inline-flex items-center justify-center px-4 py-2 rounded-xl text-xs font-extrabold border-2 border-slate-200 bg-slate-50 text-slate-700 hover:bg-slate-100 active:scale-95 transition-all cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-amber-400"
                        >
                            Filtreleri Temizle
                        </button>
                    )}
                </div>
            ) : (
                <div className="space-y-6">
                    {teamGames.length > 0 && (
                        <section className="space-y-2.5">
                            <div className="flex items-center justify-between px-0.5">
                                <h3 className="text-slate-700 font-extrabold text-xs uppercase tracking-[0.12em] flex items-center gap-2">
                                    <span className="w-6 h-6 rounded-lg bg-rose-100 border border-rose-200 flex items-center justify-center">
                                        <Swords className="w-3.5 h-3.5 text-rose-600" />
                                    </span>
                                    Sınıf İçi Takımlı Mücadele
                                </h3>
                                <span className="text-[11px] font-bold text-slate-500">
                                    {teamGames.length} Oyun
                                </span>
                            </div>
                            <div className="grid grid-cols-2 sm:grid-cols-3 md:grid-cols-4 gap-2.5 sm:gap-3.5">
                                {teamGames.map(renderGameCard)}
                            </div>
                        </section>
                    )}

                    {soloGames.length > 0 && (
                        <section className="space-y-2.5">
                            <div className="flex items-center justify-between px-0.5">
                                <h3 className="text-slate-700 font-extrabold text-xs uppercase tracking-[0.12em] flex items-center gap-2">
                                    <span className="w-6 h-6 rounded-lg bg-indigo-100 border border-indigo-200 flex items-center justify-center">
                                        <Gamepad2 className="w-3.5 h-3.5 text-indigo-600" />
                                    </span>
                                    Bireysel Alıştırma Oyunları
                                </h3>
                                <span className="text-[11px] font-bold text-slate-500">
                                    {soloGames.length} Oyun
                                </span>
                            </div>
                            <div className="grid grid-cols-2 sm:grid-cols-3 md:grid-cols-4 lg:grid-cols-5 gap-2.5 sm:gap-3.5">
                                {soloGames.map(renderGameCard)}
                            </div>
                        </section>
                    )}
                </div>
            )}
        </div>
    );
};

// =================================================================================================
// 4. BİLEŞEN: DERS AKIŞI
// =================================================================================================
const FlowTab = ({
    courseId,
    unitId,
    topicId,
    title,
    flowStepsCount,
}: {
    courseId: string;
    unitId: string;
    topicId: string;
    title: string;
    flowStepsCount: number;
}) => {
    return (
        <div className="max-w-4xl mx-auto p-4 sm:p-8 space-y-6">
            <div className="relative overflow-hidden rounded-3xl bg-gradient-to-br from-indigo-950 via-slate-900 to-purple-950 p-6 sm:p-10 text-white shadow-2xl border border-white/10">
                <div className="absolute top-0 right-0 w-80 h-80 bg-indigo-500/20 rounded-full blur-3xl pointer-events-none" />
                <div className="absolute bottom-0 left-0 w-80 h-80 bg-purple-500/20 rounded-full blur-3xl pointer-events-none" />

                <div className="relative z-10 space-y-5">
                    <div className="inline-flex items-center gap-2 px-3.5 py-1.5 rounded-full bg-amber-500/10 border border-amber-500/30 text-amber-400 text-xs font-black uppercase tracking-wider">
                        <Zap className="w-3.5 h-3.5 fill-amber-400" /> İnteraktif Ders Akışı
                    </div>

                    <h2 className="text-2xl sm:text-4xl font-black tracking-tight text-white leading-tight">
                        {title}
                    </h2>

                    <p className="text-slate-300 text-sm sm:text-base max-w-2xl font-medium leading-relaxed">
                        Kavram kartları, interaktif etkinlikler, boşluk doldurma ve değerlendirme sorularıyla zenginleştirilmiş akıllı ders sunumu.
                    </p>

                    <div className="flex flex-wrap gap-3 pt-2">
                        <Link
                            href={`/student/ders/${courseId}/${unitId}?topicId=${topicId}`}
                            className="inline-flex items-center gap-2 px-5 py-3.5 rounded-xl bg-gradient-to-r from-emerald-500 to-teal-600 hover:from-emerald-400 hover:to-teal-500 text-white font-bold text-sm shadow-lg shadow-emerald-500/20 transition-all hover:scale-105 active:scale-95"
                        >
                            <Play className="w-4 h-4 fill-current" />
                            Ders Akışını Başlat ({flowStepsCount > 0 ? `${flowStepsCount} Adım` : 'İnteraktif'})
                        </Link>

                        <Link
                            href={`/teacher/presentation?courseId=${courseId}&unitId=${unitId}&topicId=${topicId}`}
                            className="inline-flex items-center gap-2 px-5 py-3.5 rounded-xl bg-white/10 hover:bg-white/20 border border-white/20 text-white font-bold text-sm backdrop-blur-md transition-all hover:scale-105 active:scale-95"
                        >
                            <Sparkles className="w-4 h-4 text-amber-400" />
                            Akıllı Tahta Sunumu
                        </Link>
                    </div>
                </div>
            </div>
        </div>
    );
};

// =================================================================================================
// ANA SAYFA
// =================================================================================================
function TopicPageContent() {
    const { user, loading: authLoading } = useAuth();
    const router = useRouter();
    const pathname = usePathname();
    const params = useParams();
    const searchParams = useSearchParams();
    const slug = (params?.slug as string[]) || [];
    const [courseId, unitId, topicId] = slug.slice(0, 3);
    const urlTab = normalizeTopicTab(searchParams.get('tab'));
    const initialTab: TopicTab = urlTab === 'akis' && !authLoading && !user ? 'ozet' : urlTab;
    const [activeTab, setActiveTab] = useState<TopicTab>(initialTab);
    const [visitedTabs, setVisitedTabs] = useState<Record<TopicTab, boolean>>(() => ({
        akis: false,
        ozet: false,
        notlar: false,
        etkinlikler: false,
        wordwall: false,
        [initialTab]: true,
    }));
    const [hasFlow, setHasFlow] = useState(false);
    const [flowStepsCount, setFlowStepsCount] = useState(0);
    const [flowLoaded, setFlowLoaded] = useState(false);
    const courseName = searchParams.get('courseName') || 'Ders';
    const unitName = searchParams.get('unitName') || 'Ünite';
    const topicName = searchParams.get('topicName') || 'Konu';

    const canShowFlow = !!user && hasFlow;
    const canEditSummary = user?.role === 'teacher' || user?.role === 'superadmin';

    const markTabVisited = useCallback((tab: TopicTab) => {
        setVisitedTabs((prev) => (prev[tab] ? prev : { ...prev, [tab]: true }));
    }, []);

    const handleTabChange = useCallback(
        (nextValue: string) => {
            const nextTab = normalizeTopicTab(nextValue);
            if (nextTab === 'akis' && !user) return;
            setActiveTab(nextTab);
            markTabVisited(nextTab);
            const nextParams = new URLSearchParams(searchParams.toString());
            if (nextTab === 'ozet') {
                nextParams.delete('tab');
            } else {
                nextParams.set('tab', nextTab);
            }
            const query = nextParams.toString();
            router.replace(query ? `${pathname}?${query}` : pathname, { scroll: false });
        },
        [markTabVisited, pathname, router, searchParams, user]
    );

    useEffect(() => {
        if (activeTab !== 'akis' || authLoading) return;
        if (!user || (flowLoaded && !hasFlow)) {
            handleTabChange('ozet');
        }
    }, [activeTab, authLoading, user, flowLoaded, hasFlow, handleTabChange]);

    useEffect(() => {
        let isMounted = true;
        if (!user || !topicId || topicId === 'undefined') {
            setFlowLoaded(true);
            return () => {
                isMounted = false;
            };
        }
        setFlowLoaded(false);
        const loadFlowCount = async () => {
            try {
                // 1. Yerel önbellek: sürüm aynıysa daha önce açılan konu için 0 içerik isteği
                const version = await getClientCurriculumVersion();
                const cachedSteps = getCachedSteps(topicId, version);
                if (cachedSteps && cachedSteps.length > 0) {
                    if (isMounted) {
                        setHasFlow(true);
                        setFlowStepsCount(cachedSteps.length);
                    }
                    return;
                }

                // 2. Sürümlü statik akış dosyası (tarayıcı önbelleğiyle uyumlu)
                try {
                    const res = await fetchCurriculumFresh(`/curriculum/flows/${topicId}.json`);
                    if (res.ok) {
                        const data = await res.json();
                        if (!isMounted) return;
                        if (Array.isArray(data) && data.length > 0) {
                            setHasFlow(true);
                            setFlowStepsCount(data.length);
                            return;
                        }
                    }
                } catch {}

                // 3. Statik dosya yoksa sunucu tarafı Admin SDK yedeği (select: sadece steps)
                if (courseId && unitId) {
                    try {
                        const { steps } = await getTopicStepsFallbackAction({ courseId, unitId, topicId });
                        if (!isMounted) return;
                        if (Array.isArray(steps) && steps.length > 0) {
                            setHasFlow(true);
                            setFlowStepsCount(steps.length);
                        }
                    } catch {}
                }
            } finally {
                if (isMounted) setFlowLoaded(true);
            }
        };
        loadFlowCount();
        return () => {
            isMounted = false;
        };
    }, [topicId, user, courseId, unitId]);

    const handleBack = () => {
        if (
            typeof window !== 'undefined' &&
            document.referrer.includes(window.location.origin) &&
            window.history.length > 1
        ) {
            router.back();
        } else {
            router.push('/');
        }
    };

    return (
        <Tabs
            value={activeTab}
            onValueChange={handleTabChange}
            className="min-h-[100dvh] bg-gradient-to-b from-[#eff6ff] via-[#f7faff] to-[#eef2ff] font-sans text-slate-900 relative flex flex-col selection:bg-indigo-500 selection:text-white overflow-x-clip"
        >
            {/* Ferah Pastel Arka Plan Işıkları */}
            <div className="fixed inset-0 pointer-events-none z-0 overflow-hidden">
                <div className="absolute -top-36 left-1/3 w-[520px] h-[360px] bg-indigo-200/35 rounded-full blur-[110px]" />
                <div className="absolute top-1/3 -right-28 w-[380px] h-[380px] bg-sky-200/35 rounded-full blur-[110px]" />
                <div className="absolute bottom-0 -left-24 w-[360px] h-[320px] bg-emerald-200/30 rounded-full blur-[100px]" />
            </div>

            {/* ════════ YAPIŞKAN ÜST BAR ════════ */}
            <header className="sticky top-0 z-50 w-full bg-white/85 backdrop-blur-2xl border-b border-slate-200/80 shadow-[0_2px_12px_-4px_rgba(15,23,42,0.06)]">
                <div className="max-w-7xl mx-auto px-3.5 sm:px-6 lg:px-8 py-2.5 sm:py-3 flex flex-col md:flex-row md:items-center justify-between gap-2.5 md:gap-4">
                    {/* Sol: Geri + Konu Başlığı */}
                    <div className="flex items-center gap-2.5 sm:gap-3 min-w-0 flex-1">
                        <button
                            type="button"
                            onClick={handleBack}
                            aria-label="Geri Dön"
                            className="w-9 h-9 sm:w-10 sm:h-10 rounded-xl bg-white hover:bg-slate-50 border-2 border-slate-200 border-b-[3px] border-b-slate-300 text-slate-600 hover:text-slate-900 flex items-center justify-center shrink-0 transition-all active:translate-y-[1px]"
                        >
                            <ArrowLeft className="h-4 w-4 sm:h-5 sm:w-5" />
                        </button>
                        <div className="min-w-0 flex-1">
                            <p className="text-[10px] sm:text-[11px] text-indigo-600 font-extrabold uppercase tracking-wider truncate leading-tight">
                                {courseName} · {unitName}
                            </p>
                            <h1 className="text-sm sm:text-lg md:text-xl font-headline font-black text-slate-900 tracking-tight truncate leading-tight">
                                {topicName}
                            </h1>
                        </div>
                    </div>

                    {/* Sağ / Alt: Sekmeler (Mobilde Tek Satır Tam Sığar) */}
                    <div className="w-full md:w-auto overflow-x-auto no-scrollbar shrink-0">
                        <TabsList
                            className={cn(
                                'bg-slate-100/90 p-1 rounded-2xl border-2 border-slate-200/80 h-auto w-full md:w-auto gap-1 shadow-inner flex items-center',
                                canShowFlow ? 'justify-between md:justify-start' : 'justify-between md:justify-start'
                            )}
                        >
                            {canShowFlow && (
                                <TabsTrigger
                                    value="akis"
                                    className="flex-1 md:flex-none rounded-xl px-2 sm:px-3.5 py-2 font-extrabold text-[11px] sm:text-xs transition-all flex items-center justify-center gap-1 text-slate-600 hover:text-slate-900 data-[state=active]:!text-white data-[state=active]:shadow-sm data-[state=active]:bg-gradient-to-r data-[state=active]:from-amber-500 data-[state=active]:to-orange-500"
                                >
                                    <Zap className="h-3.5 w-3.5 shrink-0" />
                                    <span>Akış</span>
                                </TabsTrigger>
                            )}
                            <TabsTrigger
                                value="ozet"
                                className="flex-1 md:flex-none rounded-xl px-2 sm:px-3.5 py-2 font-extrabold text-[11px] sm:text-xs transition-all flex items-center justify-center gap-1 text-slate-600 hover:text-slate-900 data-[state=active]:!text-white data-[state=active]:shadow-sm data-[state=active]:bg-gradient-to-r data-[state=active]:from-violet-600 data-[state=active]:to-purple-600"
                            >
                                <BookOpen className="h-3.5 w-3.5 shrink-0" />
                                <span>Özet</span>
                            </TabsTrigger>
                            <TabsTrigger
                                value="notlar"
                                className="flex-1 md:flex-none rounded-xl px-2 sm:px-3.5 py-2 font-extrabold text-[11px] sm:text-xs transition-all flex items-center justify-center gap-1 text-slate-600 hover:text-slate-900 data-[state=active]:!text-white data-[state=active]:shadow-sm data-[state=active]:bg-gradient-to-r data-[state=active]:from-sky-500 data-[state=active]:to-blue-600"
                            >
                                <Columns className="h-3.5 w-3.5 shrink-0" />
                                <span>Notlar</span>
                            </TabsTrigger>
                            <TabsTrigger
                                value="etkinlikler"
                                className="flex-1 md:flex-none rounded-xl px-2 sm:px-3.5 py-2 font-extrabold text-[11px] sm:text-xs transition-all flex items-center justify-center gap-1 text-slate-600 hover:text-slate-900 data-[state=active]:!text-white data-[state=active]:shadow-sm data-[state=active]:bg-gradient-to-r data-[state=active]:from-emerald-500 data-[state=active]:to-teal-600"
                            >
                                <Gamepad2 className="h-3.5 w-3.5 shrink-0" />
                                <span>Oyun</span>
                            </TabsTrigger>
                            <TabsTrigger
                                value="wordwall"
                                className="flex-1 md:flex-none rounded-xl px-2.5 sm:px-3.5 py-2 font-extrabold text-[11px] sm:text-xs transition-all flex items-center justify-center gap-1 text-slate-600 hover:text-slate-900 data-[state=active]:!text-white data-[state=active]:shadow-sm data-[state=active]:bg-gradient-to-r data-[state=active]:from-blue-600 data-[state=active]:via-sky-500 data-[state=active]:to-indigo-600"
                            >
                                <Globe className="h-3.5 w-3.5 shrink-0" />
                                <span>Wordwall</span>
                            </TabsTrigger>
                        </TabsList>
                    </div>
                </div>
            </header>

            <main className="flex-1 w-full">
                {canShowFlow && (
                    <TabsContent value="akis" forceMount className="m-0 focus:outline-none data-[state=inactive]:hidden">
                        {visitedTabs.akis ? (
                            <FlowTab
                                courseId={courseId}
                                unitId={unitId}
                                topicId={topicId}
                                title={topicName}
                                flowStepsCount={flowStepsCount}
                            />
                        ) : null}
                    </TabsContent>
                )}

                <TabsContent value="ozet" forceMount className="m-0 focus:outline-none data-[state=inactive]:hidden">
                    {visitedTabs.ozet ? (
                        <SummaryTab
                            courseId={courseId}
                            unitId={unitId}
                            topicId={topicId}
                            title={topicName}
                            canEdit={canEditSummary}
                        />
                    ) : null}
                </TabsContent>

                <TabsContent value="notlar" forceMount className="m-0 focus:outline-none data-[state=inactive]:hidden">
                    {visitedTabs.notlar ? (
                        <NotesTab
                            courseId={courseId}
                            unitId={unitId}
                            topicId={topicId}
                            topicTitle={topicName}
                            courseName={courseName}
                            unitName={unitName}
                        />
                    ) : null}
                </TabsContent>

                <TabsContent value="etkinlikler" forceMount className="m-0 focus:outline-none data-[state=inactive]:hidden">
                    {visitedTabs.etkinlikler ? (
                        <GamesTab
                            courseName={courseName}
                            unitName={unitName}
                            topicName={topicName}
                            courseId={courseId}
                            unitId={unitId}
                            topicId={topicId}
                            onSwitchToWordwall={() => handleTabChange('wordwall')}
                        />
                    ) : null}
                </TabsContent>

                <TabsContent value="wordwall" forceMount className="m-0 focus:outline-none data-[state=inactive]:hidden">
                    {visitedTabs.wordwall ? (
                        <WordwallTab
                            topicId={topicId}
                            topicName={topicName}
                            courseName={courseName}
                            unitName={unitName}
                            grade={searchParams.get('className') || searchParams.get('grade') || undefined}
                        />
                    ) : null}
                </TabsContent>
            </main>
        </Tabs>
    );
}

export default function TopicPage() {
    return (
        <React.Suspense
            fallback={
                <div className="flex min-h-[100dvh] items-center justify-center bg-gradient-to-b from-[#eff6ff] via-[#f7faff] to-[#eef2ff]">
                    <Loader2 className="h-10 w-10 animate-spin text-indigo-500" />
                </div>
            }
        >
            <TopicPageContent />
        </React.Suspense>
    );
}
