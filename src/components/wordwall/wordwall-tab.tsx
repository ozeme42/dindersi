"use client";

import React, { useEffect, useMemo, useRef, useState } from 'react';
import {
    ArrowLeft,
    Maximize2,
    Minimize2,
    ExternalLink,
    RotateCcw,
    Sparkles,
    Puzzle,
    Crosshair,
    Package,
    CheckCircle2,
    Grid,
    Skull,
    Search,
    HelpCircle,
    Trophy,
    FileText,
    Zap,
    Layers,
    Eye,
    Edit3,
    Shuffle,
    Loader2,
    Globe,
    Play,
    X,
} from 'lucide-react';
import { Button } from '@/components/ui/button';
import { cn } from '@/lib/utils';
import { fetchCurriculumFresh, getClientCurriculumVersion } from '@/lib/curriculum-fetch';

export interface WordwallActivityItem {
    id: number | string;
    name: string;
    templateName: string;
    templateId?: number;
    themeId?: number;
    guid: string;
    thumbnail?: string;
}

const TEMPLATE_META: Record<string, { label: string; icon: any; color: string; badge: string }> = {
    'Match up': { label: 'Eşleştirme', icon: Puzzle, color: 'bg-blue-500 hover:bg-blue-600 border-blue-300 text-white', badge: 'EŞLEŞTİRME' },
    'Anagram': { label: 'Kavram Avı', icon: Crosshair, color: 'bg-amber-500 hover:bg-amber-600 border-amber-300 text-white', badge: 'ANAGRAM' },
    'Open the box': { label: 'Kutu Aç', icon: Package, color: 'bg-purple-600 hover:bg-purple-700 border-purple-400 text-white', badge: 'KUTU AÇ' },
    'True or false': { label: 'Doğru / Yanlış', icon: CheckCircle2, color: 'bg-emerald-600 hover:bg-emerald-700 border-emerald-400 text-white', badge: 'D / Y' },
    'Matching pairs': { label: 'Hafıza Kartları', icon: Grid, color: 'bg-rose-500 hover:bg-rose-600 border-rose-300 text-white', badge: 'HAFIZA' },
    'Hangman': { label: 'Adam Asmaca', icon: Skull, color: 'bg-rose-600 hover:bg-rose-700 border-rose-400 text-white', badge: 'ASMACA' },
    'Wordsearch': { label: 'Kelime Avı', icon: Search, color: 'bg-teal-600 hover:bg-teal-700 border-teal-400 text-white', badge: 'BULMACA' },
    'Quiz': { label: 'Çoktan Seçmeli', icon: HelpCircle, color: 'bg-indigo-600 hover:bg-indigo-700 border-indigo-400 text-white', badge: 'TEST' },
    'Gameshow quiz': { label: 'Yarışma', icon: Trophy, color: 'bg-yellow-500 hover:bg-yellow-600 border-yellow-300 text-slate-900', badge: 'GAMESHOW' },
    'Find the match': { label: 'Eşini Bul', icon: Sparkles, color: 'bg-violet-600 hover:bg-violet-700 border-violet-400 text-white', badge: 'EŞİNİ BUL' },
    'Crossword': { label: 'Kare Bulmaca', icon: FileText, color: 'bg-slate-700 hover:bg-slate-800 border-slate-500 text-white', badge: 'ÇAPRAZ' },
    'Flying fruit': { label: 'Uçan Meyveler', icon: Zap, color: 'bg-lime-600 hover:bg-lime-700 border-lime-400 text-white', badge: 'MEYVELER' },
    'Flash cards': { label: 'Bilgi Kartları', icon: Layers, color: 'bg-sky-500 hover:bg-sky-600 border-sky-300 text-white', badge: 'KARTLAR' },
    'Watch and memorize': { label: 'İzle & Hatırla', icon: Eye, color: 'bg-indigo-500 hover:bg-indigo-600 border-indigo-300 text-white', badge: 'HATIRLA' },
    'Complete the sentence': { label: 'Cümle Tamamlama', icon: Edit3, color: 'bg-orange-500 hover:bg-orange-600 border-orange-300 text-white', badge: 'CÜMLE' },
    'Unjumble': { label: 'Cümle Oluştur', icon: Shuffle, color: 'bg-emerald-500 hover:bg-emerald-600 border-emerald-300 text-white', badge: 'SIRALA' },
    'Unscramble': { label: 'Kelime Sırala', icon: Shuffle, color: 'bg-emerald-600 hover:bg-emerald-700 border-emerald-400 text-white', badge: 'SIRALA' },
    'Airplane': { label: 'Uçak', icon: Zap, color: 'bg-sky-500 hover:bg-sky-600 border-sky-300 text-white', badge: 'UÇAK' },
    'Balloon pop': { label: 'Balon Patlat', icon: Zap, color: 'bg-pink-500 hover:bg-pink-600 border-pink-300 text-white', badge: 'BALON' },
    'Group sort': { label: 'Gruplama', icon: Layers, color: 'bg-cyan-600 hover:bg-cyan-700 border-cyan-400 text-white', badge: 'GRUPLA' },
    'Labelled diagram': { label: 'Etiketleme', icon: FileText, color: 'bg-blue-600 hover:bg-blue-700 border-blue-400 text-white', badge: 'ETİKET' },
    'Maze chase': { label: 'Labirent', icon: Shuffle, color: 'bg-teal-600 hover:bg-teal-700 border-teal-400 text-white', badge: 'LABİRENT' },
    'Rank order': { label: 'Sıralama', icon: Layers, color: 'bg-violet-600 hover:bg-violet-700 border-violet-400 text-white', badge: 'SIRALA' },
    'Speed sorting': { label: 'Hızlı Gruplama', icon: Zap, color: 'bg-amber-600 hover:bg-amber-700 border-amber-400 text-white', badge: 'HIZLI' },
    'Spin the wheel': { label: 'Çark', icon: Shuffle, color: 'bg-fuchsia-600 hover:bg-fuchsia-700 border-fuchsia-400 text-white', badge: 'ÇARK' },
    'Type the answer': { label: 'Yazarak Cevapla', icon: Edit3, color: 'bg-purple-600 hover:bg-purple-700 border-purple-400 text-white', badge: 'YAZ' },
    'Type the number': { label: 'Sayı Yaz', icon: Edit3, color: 'bg-purple-600 hover:bg-purple-700 border-purple-400 text-white', badge: 'SAYI' },
    'Whack-a-mole': { label: 'Köstebek Avı', icon: Crosshair, color: 'bg-orange-600 hover:bg-orange-700 border-orange-400 text-white', badge: 'VUR' },
};

const FALLBACK_TEMPLATE_META = {
    label: 'Etkinlik',
    icon: Play,
    color: 'bg-slate-700 hover:bg-slate-800 border-slate-500 text-white',
    badge: 'OYUN',
};

function getTemplateMeta(templateName: string) {
    return TEMPLATE_META[templateName] || { ...FALLBACK_TEMPLATE_META, label: templateName || 'Etkinlik' };
}

// Wordwall dizini: hangi konuların kendi etkinlik dosyası olduğunu tek istekle öğrenir.
// Sürüm anahtarıyla önbelleklenir; böylece yeni içerik yayınlandığında otomatik tazelenir.
type WordwallIndex = Set<string>;

let wordwallIndexCache: { version: number; promise: Promise<WordwallIndex | null> } | null = null;

async function loadWordwallIndex(): Promise<WordwallIndex | null> {
    try {
        const version = await getClientCurriculumVersion();
        if (wordwallIndexCache && wordwallIndexCache.version === version) {
            return wordwallIndexCache.promise;
        }
        const promise = fetchCurriculumFresh('/curriculum/wordwall/index.json')
            .then((res) => (res.ok ? res.json() : null))
            .then((data): WordwallIndex | null => {
                const ids: unknown = Array.isArray(data)
                    ? data
                    : (data && typeof data === 'object' ? (data as { topics?: unknown }).topics : null);
                if (!Array.isArray(ids)) return null;
                return new Set(ids.map(String));
            })
            .catch(() => null);
        wordwallIndexCache = { version, promise };
        return promise;
    } catch {
        return null;
    }
}

const INITIAL_VISIBLE_COUNT = 12;

function WordwallActivityCard({
    activity,
    selected,
    darkMode,
    onSelect,
}: {
    activity: WordwallActivityItem;
    selected: boolean;
    darkMode: boolean;
    onSelect: (activity: WordwallActivityItem) => void;
}) {
    const meta = getTemplateMeta(activity.templateName);
    const Icon = meta.icon;
    const [imageFailed, setImageFailed] = useState(false);

    useEffect(() => {
        setImageFailed(false);
    }, [activity.thumbnail]);

    return (
        <button
            type="button"
            onClick={() => onSelect(activity)}
            aria-pressed={selected}
            className={cn(
                'group text-left rounded-2xl border-2 overflow-hidden transition-all active:scale-[0.98] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-amber-400 focus-visible:ring-offset-2 flex flex-col touch-manipulation',
                darkMode
                    ? 'bg-slate-900/90 border-white/10 hover:border-cyan-400/60'
                    : 'bg-white border-slate-200 hover:border-blue-300 hover:-translate-y-0.5 shadow-sm hover:shadow-md',
                selected && 'border-blue-500 ring-2 ring-blue-400/50'
            )}
        >
            <div className="relative aspect-video w-full bg-slate-100 overflow-hidden">
                {activity.thumbnail && !imageFailed ? (
                    <img
                        src={activity.thumbnail}
                        alt=""
                        loading="lazy"
                        decoding="async"
                        referrerPolicy="no-referrer"
                        onError={() => setImageFailed(true)}
                        className="w-full h-full object-cover transition-transform duration-200 group-hover:scale-[1.03]"
                    />
                ) : (
                    <div className={cn('w-full h-full flex items-center justify-center', meta.color)}>
                        <Icon className="w-9 h-9 opacity-90" />
                    </div>
                )}
                <span
                    className={cn(
                        'absolute left-2 top-2 inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-[10px] font-black uppercase tracking-wide border shadow-sm max-w-[calc(100%-1rem)] truncate',
                        meta.color
                    )}
                >
                    <Icon className="w-3 h-3 shrink-0" />
                    <span className="truncate">{meta.label}</span>
                </span>
            </div>
            <div className="p-2.5 sm:p-3 flex-1 flex flex-col gap-1.5">
                <span
                    className={cn(
                        'font-headline font-extrabold text-xs sm:text-sm leading-snug line-clamp-2',
                        darkMode ? 'text-white' : 'text-slate-900'
                    )}
                >
                    {activity.name || meta.label}
                </span>
                <span
                    className={cn(
                        'text-[10px] font-bold uppercase tracking-wider mt-auto inline-flex items-center gap-1',
                        darkMode ? 'text-cyan-300' : 'text-blue-600'
                    )}
                >
                    <Play className="w-3 h-3 fill-current" />
                    Oyna
                </span>
            </div>
        </button>
    );
}

export function WordwallTab({
    topicId,
    topicName,
    courseName,
    unitName,
    grade,
    darkMode = false,
}: {
    topicId: string;
    topicName: string;
    courseName?: string;
    unitName?: string;
    grade?: string;
    darkMode?: boolean;
}) {
    const [activities, setActivities] = useState<WordwallActivityItem[]>([]);
    const [selectedActivity, setSelectedActivity] = useState<WordwallActivityItem | null>(null);
    const [isLoading, setIsLoading] = useState(true);
    const [isIframeLoading, setIsIframeLoading] = useState(true);
    const [isIframeTimedOut, setIsIframeTimedOut] = useState(false);
    const [isFullscreen, setIsFullscreen] = useState(false);
    const [iframeKey, setIframeKey] = useState(0);
    const [fallbackLevel, setFallbackLevel] = useState<'topic' | 'class' | 'sukas'>('topic');
    const [searchQuery, setSearchQuery] = useState('');
    const [templateFilter, setTemplateFilter] = useState('all');
    const [visibleCount, setVisibleCount] = useState(INITIAL_VISIBLE_COUNT);

    const containerRef = useRef<HTMLDivElement>(null);
    const isDark = darkMode || isFullscreen;

    // Sınıf seviyesini hesapla (5, 6, 7, 8)
    const effectiveGrade = useMemo(() => {
        if (grade) {
            const m = String(grade).match(/[5-8]/);
            if (m) return m[0];
        }
        const combined = `${courseName || ''} ${unitName || ''} ${topicName || ''}`;
        const m = combined.match(/([5-8])\s*(\.|\s*sınıf|\s*grade)/i) || combined.match(/([5-8])/);
        return m ? m[1] : '5';
    }, [grade, courseName, unitName, topicName]);

    // Tam ekran dinleyicisi
    useEffect(() => {
        const handleFullscreenChange = () => {
            setIsFullscreen(!!document.fullscreenElement);
        };
        document.addEventListener('fullscreenchange', handleFullscreenChange);
        return () => document.removeEventListener('fullscreenchange', handleFullscreenChange);
    }, []);

    const toggleFullscreen = () => {
        if (!document.fullscreenElement) {
            containerRef.current?.requestFullscreen();
        } else {
            document.exitFullscreen();
        }
    };

    // Etkinlikleri kademeli fallback ile yükle: Konu -> Sınıf -> Sukas Genel Kütüphanesi
    useEffect(() => {
        let isMounted = true;
        setIsLoading(true);
        setSelectedActivity(null);
        setIsIframeLoading(true);
        setIsIframeTimedOut(false);
        setSearchQuery('');
        setTemplateFilter('all');
        setVisibleCount(INITIAL_VISIBLE_COUNT);

        const loadActivities = async () => {
            let list: WordwallActivityItem[] = [];
            let resolvedLevel: 'topic' | 'class' | 'sukas' = 'topic';

            // 1. ADIM: Konuya özel JSON dosyasını dene (dizinde varsa)
            if (topicId && topicId !== 'all') {
                const availableTopics = await loadWordwallIndex();
                const hasTopicFile = availableTopics ? availableTopics.has(topicId) : true;
                if (hasTopicFile) {
                    try {
                        const res = await fetchCurriculumFresh(
                            `/curriculum/wordwall/${encodeURIComponent(topicId)}.json`
                        );
                        if (res.ok) {
                            const data = await res.json();
                            if (Array.isArray(data) && data.length > 0) {
                                list = data;
                                resolvedLevel = 'topic';
                            }
                        }
                    } catch (e) {
                        // Konu bulunamazsa fallback'e geç
                    }
                }
            }

            // 2. ADIM: Konu bulunamadıysa -> Sınıf (Grade) kütüphanesini aç
            if (list.length === 0 && effectiveGrade) {
                try {
                    const res = await fetchCurriculumFresh(`/curriculum/wordwall/class-${effectiveGrade}.json`);
                    if (res.ok) {
                        const data = await res.json();
                        if (Array.isArray(data) && data.length > 0) {
                            list = data;
                            resolvedLevel = 'class';
                        }
                    }
                } catch (e) {
                    // Sınıf dosyası okunamadıysa Sukas'a geç
                }
            }

            // 3. ADIM: Sınıf da bulunamazsa -> Sukas Genel Kütüphanesini aç (ASLA BOŞ KALMAZ)
            if (list.length === 0) {
                try {
                    const res = await fetchCurriculumFresh('/curriculum/wordwall/sukas-default.json');
                    if (res.ok) {
                        const data = await res.json();
                        if (Array.isArray(data) && data.length > 0) {
                            list = data;
                            resolvedLevel = 'sukas';
                        }
                    }
                } catch (e) {
                    console.warn('Wordwall fallback yüklenemedi:', e);
                }
            }

            if (!isMounted) return;

            setFallbackLevel(resolvedLevel);
            setActivities(list);
            setSelectedActivity(null);
            setIsLoading(false);
        };

        loadActivities();

        return () => {
            isMounted = false;
        };
    }, [topicId, effectiveGrade]);

    // Iframe yükleme zaman aşımı (cross-origin hatalar doğrudan yakalanamaz)
    useEffect(() => {
        if (!selectedActivity || !isIframeLoading) {
            setIsIframeTimedOut(false);
            return;
        }
        const timer = window.setTimeout(() => {
            setIsIframeTimedOut(true);
        }, 12000);
        return () => window.clearTimeout(timer);
    }, [selectedActivity, isIframeLoading, iframeKey]);

    // Etkinlik seçildiğinde iframe yükleme durumunu sıfırla
    const handleSelectActivity = (act: WordwallActivityItem) => {
        if (selectedActivity?.guid === act.guid) return;
        setIsIframeLoading(true);
        setIsIframeTimedOut(false);
        setSelectedActivity(act);
        setIframeKey((k) => k + 1);
    };

    const handleBackToList = () => {
        setSelectedActivity(null);
        setIsIframeLoading(true);
        setIsIframeTimedOut(false);
    };

    const embedUrl = useMemo(() => {
        if (!selectedActivity?.guid) return '';
        const theme = selectedActivity.themeId || 46;
        const template = selectedActivity.templateId || 0;
        return `https://wordwall.net/tr/embed/${selectedActivity.guid}?themeId=${theme}&templateId=${template}&fontStackId=0`;
    }, [selectedActivity]);

    const templateOptions = useMemo(() => {
        const counts = new Map<string, number>();
        for (const act of activities) {
            const key = act.templateName || 'Diğer';
            counts.set(key, (counts.get(key) || 0) + 1);
        }
        return Array.from(counts.entries())
            .map(([name, count]) => ({ name, count, label: getTemplateMeta(name).label }))
            .sort((a, b) => b.count - a.count || a.label.localeCompare(b.label, 'tr'));
    }, [activities]);

    const filteredActivities = useMemo(() => {
        const q = searchQuery.trim().toLocaleLowerCase('tr');
        return activities.filter((act) => {
            if (templateFilter !== 'all' && act.templateName !== templateFilter) return false;
            if (!q) return true;
            const meta = getTemplateMeta(act.templateName);
            const haystack = `${act.name || ''} ${act.templateName || ''} ${meta.label} ${meta.badge}`.toLocaleLowerCase('tr');
            return haystack.includes(q);
        });
    }, [activities, searchQuery, templateFilter]);

    const visibleActivities = filteredActivities.slice(0, visibleCount);

    if (isLoading) {
        return (
            <div className="flex flex-col items-center justify-center min-h-[400px] gap-4">
                <Loader2 className={cn('w-10 h-10 animate-spin', darkMode ? 'text-cyan-400' : 'text-blue-600')} />
                <p className={cn('text-sm font-bold uppercase tracking-widest', darkMode ? 'text-slate-400' : 'text-slate-500')}>
                    Wordwall Etkinlikleri Hazırlanıyor...
                </p>
            </div>
        );
    }

    const levelBadgeClass = isDark
        ? fallbackLevel === 'topic'
            ? 'bg-blue-500/20 text-blue-300 border-blue-400/40'
            : fallbackLevel === 'class'
                ? 'bg-amber-500/20 text-amber-300 border-amber-400/40'
                : 'bg-sky-500/20 text-sky-300 border-sky-400/40'
        : fallbackLevel === 'topic'
            ? 'bg-blue-50 text-blue-700 border-blue-200'
            : fallbackLevel === 'class'
                ? 'bg-amber-50 text-amber-800 border-amber-200'
                : 'bg-sky-50 text-sky-700 border-sky-200';

    return (
        <div
            ref={containerRef}
            className={cn(
                'w-full transition-all duration-300 flex flex-col',
                isFullscreen
                    ? 'fixed inset-0 z-[200] bg-slate-900 p-0 m-0 h-screen w-screen overflow-y-auto'
                    : 'w-full space-y-4 pb-20'
            )}
        >
            {/* ═══ 1. ÜST BAŞLIK VE KONTROLLER ═══ */}
            <div
                className={cn(
                    'flex flex-wrap items-center justify-between gap-3 rounded-2xl p-3 sm:p-4 shadow-sm backdrop-blur-md transition-colors',
                    isFullscreen
                        ? 'bg-slate-900/90 border-slate-800 text-white rounded-none border-x-0 border-t-0'
                        : isDark
                            ? 'bg-slate-900/80 border border-white/10 text-white shadow-xl'
                            : 'bg-white border border-slate-200/80 text-slate-800'
                )}
            >
                <div className="flex items-center gap-3 min-w-0">
                    <div className="w-10 h-10 sm:w-11 sm:h-11 rounded-xl bg-gradient-to-tr from-blue-600 via-sky-500 to-indigo-600 flex items-center justify-center text-white shadow-md shadow-blue-500/20 shrink-0">
                        <Globe className="w-6 h-6" />
                    </div>
                    <div className="min-w-0">
                        <div className="flex items-center gap-2">
                            <span
                                className={cn(
                                    'text-[10px] sm:text-xs font-black uppercase tracking-widest px-2 py-0.5 rounded-full border',
                                    levelBadgeClass
                                )}
                            >
                                {fallbackLevel === 'topic'
                                    ? 'WORDWALL CANLI'
                                    : fallbackLevel === 'class'
                                        ? `${effectiveGrade}. SINIF ETKİNLİKLERİ`
                                        : 'SUKAS KÜTÜPHANESİ'}
                            </span>
                            <span className={cn('text-xs font-bold hidden sm:inline', isDark ? 'text-slate-400' : 'text-slate-500')}>
                                {activities.length} Etkinlik
                            </span>
                        </div>
                        <h2
                            className={cn(
                                'text-base sm:text-lg font-black tracking-tight line-clamp-1',
                                isDark ? 'text-white' : 'text-slate-800'
                            )}
                        >
                            {selectedActivity ? selectedActivity.name : topicName}
                        </h2>
                    </div>
                </div>

                <div className="flex items-center gap-2 flex-wrap">
                    {selectedActivity && (
                        <Button
                            variant="outline"
                            size="sm"
                            onClick={handleBackToList}
                            title="Etkinlik Listesine Dön"
                            className={cn(
                                'rounded-xl font-bold text-xs h-9 gap-1.5',
                                isDark
                                    ? 'bg-white/5 border-white/10 text-slate-200 hover:bg-white/15 hover:text-white'
                                    : 'border-slate-200 text-slate-600 hover:bg-slate-50'
                            )}
                        >
                            <ArrowLeft className="w-4 h-4" />
                            <span className="hidden sm:inline">Etkinlikler</span>
                        </Button>
                    )}

                    <Button
                        variant="outline"
                        size="icon"
                        onClick={() => {
                            setIsIframeLoading(true);
                            setIsIframeTimedOut(false);
                            setIframeKey((k) => k + 1);
                        }}
                        title="Yeniden Yükle"
                        aria-label="Yeniden yükle"
                        className={cn(
                            'rounded-xl h-9 w-9',
                            isDark
                                ? 'bg-white/5 border-white/10 text-slate-300 hover:bg-white/15 hover:text-white'
                                : 'border-slate-200 text-slate-600 hover:bg-slate-50'
                        )}
                    >
                        <RotateCcw className="w-4 h-4" />
                    </Button>

                    <a
                        href="https://wordwall.net/tr/teacher/518166/sukas"
                        target="_blank"
                        rel="noopener noreferrer"
                        className="hidden md:inline-flex"
                        title="Sukas Wordwall Öğretmen Sayfası"
                    >
                        <Button
                            variant="outline"
                            size="sm"
                            className={cn(
                                'rounded-xl font-bold text-xs h-9 gap-1.5',
                                isDark
                                    ? 'bg-amber-500/10 border-amber-500/30 text-amber-300 hover:bg-amber-500/20 hover:text-white'
                                    : 'border-amber-200 text-amber-800 bg-amber-50 hover:bg-amber-100'
                            )}
                        >
                            <Globe className="w-3.5 h-3.5 text-amber-500" />
                            Sukas Sayfası
                        </Button>
                    </a>

                    {selectedActivity && (
                        <a
                            href={`https://wordwall.net/tr/resource/${selectedActivity.id}`}
                            target="_blank"
                            rel="noopener noreferrer"
                            className="hidden sm:inline-flex"
                        >
                            <Button
                                variant="outline"
                                size="sm"
                                className={cn(
                                    'rounded-xl font-bold text-xs h-9 gap-1.5',
                                    isDark
                                        ? 'bg-white/5 border-white/10 text-slate-300 hover:bg-white/15 hover:text-white'
                                        : 'border-slate-200 text-slate-600 hover:bg-slate-50'
                                )}
                            >
                                <ExternalLink className="w-3.5 h-3.5" />
                                Wordwall&apos;da Aç
                            </Button>
                        </a>
                    )}

                    <Button
                        variant="default"
                        size="sm"
                        onClick={toggleFullscreen}
                        className={cn(
                            'rounded-xl font-black text-xs h-9 gap-1.5 shadow-md transition-all',
                            isFullscreen
                                ? 'bg-rose-600 hover:bg-rose-700 text-white'
                                : 'bg-gradient-to-r from-blue-600 to-indigo-600 hover:from-blue-700 hover:to-indigo-700 text-white shadow-blue-500/20'
                        )}
                    >
                        {isFullscreen ? (
                            <>
                                <Minimize2 className="w-4 h-4" />
                                <span className="hidden sm:inline">Tam Ekrandan Çık</span>
                            </>
                        ) : (
                            <>
                                <Maximize2 className="w-4 h-4" />
                                <span className="hidden sm:inline">Tam Ekran</span>
                            </>
                        )}
                    </Button>
                </div>
            </div>

            {/* ═══ FALLBACK BİLGİLENDİRME BARI (Konu bulunamadığında) ═══ */}
            {!selectedActivity && fallbackLevel === 'class' && (
                <div
                    className={cn(
                        'flex flex-col sm:flex-row sm:items-center justify-between gap-2 px-3.5 py-2.5 rounded-xl border text-xs font-bold transition-all',
                        isDark
                            ? 'bg-amber-500/10 border-amber-500/30 text-amber-200'
                            : 'bg-amber-50 border-amber-200 text-amber-900'
                    )}
                >
                    <div className="flex items-center gap-2">
                        <Sparkles className="w-4 h-4 text-amber-500 shrink-0" />
                        <span>
                            Bu konuya özel etkinlik henüz bulunamadı.{' '}
                            <strong>
                                {effectiveGrade}. Sınıf Wordwall Kütüphanesi ({activities.length} Etkinlik)
                            </strong>{' '}
                            açıldı.
                        </span>
                    </div>
                    <a
                        href="https://wordwall.net/tr/teacher/518166/sukas"
                        target="_blank"
                        rel="noopener noreferrer"
                        className={cn(
                            'inline-flex items-center gap-1 text-[11px] font-black underline shrink-0',
                            isDark ? 'text-amber-300 hover:text-amber-200' : 'text-amber-800 hover:text-amber-700'
                        )}
                    >
                        <span>Sukas Sayfasını Aç</span>
                        <ExternalLink className="w-3 h-3" />
                    </a>
                </div>
            )}

            {!selectedActivity && fallbackLevel === 'sukas' && (
                <div
                    className={cn(
                        'flex flex-col sm:flex-row sm:items-center justify-between gap-2 px-3.5 py-2.5 rounded-xl border text-xs font-bold transition-all',
                        isDark
                            ? 'bg-sky-500/10 border-sky-500/30 text-sky-200'
                            : 'bg-sky-50 border-sky-200 text-sky-900'
                    )}
                >
                    <div className="flex items-center gap-2">
                        <Globe className="w-4 h-4 text-sky-500 shrink-0" />
                        <span>
                            <strong>Sukas Wordwall Genel Kütüphanesi ({activities.length} Etkinlik)</strong> açıldı.
                        </span>
                    </div>
                    <a
                        href="https://wordwall.net/tr/teacher/518166/sukas"
                        target="_blank"
                        rel="noopener noreferrer"
                        className={cn(
                            'inline-flex items-center gap-1 text-[11px] font-black underline shrink-0',
                            isDark ? 'text-sky-300 hover:text-sky-200' : 'text-sky-700 hover:text-sky-800'
                        )}
                    >
                        <span>Sukas Sayfasını Aç</span>
                        <ExternalLink className="w-3 h-3" />
                    </a>
                </div>
            )}

            {/* ═══ 2. ETKİNLİK SEÇİCİ (GRID + ARAMA + FİLTRE) ═══ */}
            {!selectedActivity && activities.length > 0 && (
                <div
                    className={cn(
                        'rounded-3xl border p-3 sm:p-4 space-y-3',
                        isDark
                            ? 'bg-slate-900/80 border-white/10'
                            : 'bg-white border-slate-200/90 shadow-sm'
                    )}
                >
                    <div className="flex flex-col sm:flex-row gap-2 sm:items-center">
                        <div
                            className={cn(
                                'relative flex-1 flex items-center rounded-2xl border-2 px-3 py-2 transition-colors',
                                isDark
                                    ? 'bg-slate-900 border-white/10 focus-within:border-cyan-400'
                                    : 'bg-slate-50 border-slate-200 focus-within:border-blue-400 focus-within:bg-white'
                            )}
                        >
                            <Search className="h-4 w-4 text-slate-400 mr-2 shrink-0" />
                            <input
                                type="text"
                                value={searchQuery}
                                onChange={(e) => {
                                    setSearchQuery(e.target.value);
                                    setVisibleCount(INITIAL_VISIBLE_COUNT);
                                }}
                                placeholder="Etkinlik adı veya şablona göre ara..."
                                aria-label="Wordwall etkinliklerinde ara"
                                className={cn(
                                    'bg-transparent border-none outline-none w-full text-xs sm:text-sm font-semibold',
                                    isDark
                                        ? 'text-white placeholder-slate-500'
                                        : 'text-slate-900 placeholder-slate-400'
                                )}
                            />
                            {searchQuery && (
                                <button
                                    type="button"
                                    onClick={() => {
                                        setSearchQuery('');
                                        setVisibleCount(INITIAL_VISIBLE_COUNT);
                                    }}
                                    aria-label="Aramayı temizle"
                                    className="ml-1.5 p-1 rounded-full text-slate-400 hover:text-slate-700 hover:bg-slate-200 transition-colors"
                                >
                                    <X className="h-3.5 w-3.5" />
                                </button>
                            )}
                        </div>
                        <span className={cn('text-[11px] font-bold shrink-0', isDark ? 'text-slate-400' : 'text-slate-500')}>
                            {filteredActivities.length} / {activities.length} etkinlik
                        </span>
                    </div>

                    {templateOptions.length > 1 && (
                        <div className="flex items-center gap-1.5 overflow-x-auto no-scrollbar pb-1">
                            <button
                                type="button"
                                onClick={() => {
                                    setTemplateFilter('all');
                                    setVisibleCount(INITIAL_VISIBLE_COUNT);
                                }}
                                aria-pressed={templateFilter === 'all'}
                                className={cn(
                                    'shrink-0 px-3 py-1.5 rounded-xl text-[11px] font-extrabold border-2 transition-all whitespace-nowrap',
                                    templateFilter === 'all'
                                        ? isDark
                                            ? 'bg-cyan-500/20 border-cyan-400 text-cyan-200'
                                            : 'bg-blue-50 border-blue-400 text-blue-700'
                                        : isDark
                                            ? 'bg-slate-900 border-white/10 text-slate-300 hover:bg-slate-800'
                                            : 'bg-slate-50 border-slate-200 text-slate-600 hover:bg-slate-100'
                                )}
                            >
                                Tümü ({activities.length})
                            </button>
                            {templateOptions.map((opt) => {
                                const active = templateFilter === opt.name;
                                return (
                                    <button
                                        key={opt.name}
                                        type="button"
                                        onClick={() => {
                                            setTemplateFilter(opt.name);
                                            setVisibleCount(INITIAL_VISIBLE_COUNT);
                                        }}
                                        aria-pressed={active}
                                        className={cn(
                                            'shrink-0 px-3 py-1.5 rounded-xl text-[11px] font-extrabold border-2 transition-all whitespace-nowrap',
                                            active
                                                ? isDark
                                                    ? 'bg-cyan-500/20 border-cyan-400 text-cyan-200'
                                                    : 'bg-blue-50 border-blue-400 text-blue-700'
                                                : isDark
                                                    ? 'bg-slate-900 border-white/10 text-slate-300 hover:bg-slate-800'
                                                    : 'bg-slate-50 border-slate-200 text-slate-600 hover:bg-slate-100'
                                        )}
                                    >
                                        {opt.label} ({opt.count})
                                    </button>
                                );
                            })}
                        </div>
                    )}

                    {filteredActivities.length === 0 ? (
                        <div
                            className={cn(
                                'py-10 px-4 text-center rounded-2xl border-2 border-dashed space-y-2',
                                isDark ? 'border-white/15 bg-slate-900/50' : 'border-slate-300 bg-slate-50'
                            )}
                        >
                            <Search className="w-8 h-8 text-slate-400 mx-auto" />
                            <p className={cn('font-extrabold text-sm', isDark ? 'text-slate-200' : 'text-slate-800')}>
                                Aramanızla eşleşen Wordwall etkinliği bulunamadı.
                            </p>
                            <button
                                type="button"
                                onClick={() => {
                                    setSearchQuery('');
                                    setTemplateFilter('all');
                                    setVisibleCount(INITIAL_VISIBLE_COUNT);
                                }}
                                className={cn(
                                    'inline-flex items-center justify-center px-3.5 py-2 rounded-xl text-xs font-extrabold border-2 transition-colors',
                                    isDark
                                        ? 'bg-white/10 border-white/15 text-white hover:bg-white/20'
                                        : 'bg-white border-slate-200 text-slate-700 hover:bg-slate-100'
                                )}
                            >
                                Filtreleri Temizle
                            </button>
                        </div>
                    ) : (
                        <>
                            <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-4 gap-2.5 sm:gap-3">
                                {visibleActivities.map((act) => (
                                    <WordwallActivityCard
                                        key={`${act.id}-${act.guid}`}
                                        activity={act}
                                        selected={false}
                                        darkMode={isDark}
                                        onSelect={handleSelectActivity}
                                    />
                                ))}
                            </div>
                            {filteredActivities.length > visibleCount && (
                                <div className="flex justify-center pt-1">
                                    <button
                                        type="button"
                                        onClick={() => setVisibleCount((c) => c + INITIAL_VISIBLE_COUNT)}
                                        className={cn(
                                            'inline-flex items-center justify-center gap-1.5 px-4 py-2.5 rounded-xl text-xs font-extrabold border-2 transition-all active:scale-[0.98]',
                                            isDark
                                                ? 'bg-white/5 border-white/10 text-slate-200 hover:bg-white/15'
                                                : 'bg-slate-50 border-slate-200 text-slate-700 hover:bg-slate-100'
                                        )}
                                    >
                                        Daha Fazla Göster ({filteredActivities.length - visibleCount} etkinlik daha)
                                    </button>
                                </div>
                            )}
                        </>
                    )}
                </div>
            )}

            {!selectedActivity && activities.length === 0 && (
                <div
                    className={cn(
                        'p-8 text-center rounded-3xl space-y-3',
                        isDark
                            ? 'bg-slate-900/80 border border-white/10 text-white'
                            : 'bg-white border border-slate-200'
                    )}
                >
                    <Globe className={cn('w-12 h-12 mx-auto', isDark ? 'text-cyan-400/40' : 'text-slate-300')} />
                    <h3 className={cn('text-base font-bold', isDark ? 'text-white' : 'text-slate-700')}>
                        {topicId === 'all' ? 'Lütfen Bir Konu Seçin' : 'Bu Konu İçin Wordwall Etkinlikleri Hazırlanıyor'}
                    </h3>
                    <p className={cn('text-xs max-w-md mx-auto', isDark ? 'text-slate-400' : 'text-slate-500')}>
                        {topicId === 'all'
                            ? 'Wordwall canlı etkinliklerini listelemek için yukarıdaki listeden bir konu seçebilirsiniz.'
                            : 'Seçilen konunun Wordwall etkinlikleri müfredat kütüphanesinden otomatik olarak yüklenecektir.'}
                    </p>
                </div>
            )}

            {/* ═══ 3. İFRAME OYNATICI ALANI ═══ */}
            {selectedActivity && (
                <div
                    className={cn(
                        'relative w-full rounded-2xl overflow-hidden bg-slate-900 border border-slate-200/80 shadow-2xl transition-all duration-300',
                        isFullscreen
                            ? 'flex-1 rounded-none border-0 h-[calc(100vh-60px)]'
                            : 'h-[calc(100dvh-250px)] min-h-[420px] sm:min-h-[560px] max-h-[850px]'
                    )}
                >
                    {isIframeLoading && (
                        <div className="absolute inset-0 z-10 flex flex-col items-center justify-center bg-slate-900/95 text-white gap-3 backdrop-blur-sm p-4">
                            <Loader2 className="w-10 h-10 animate-spin text-sky-400" />
                            <div className="text-center space-y-1">
                                <p className="text-sm font-black tracking-wide text-white uppercase">
                                    {selectedActivity.name}
                                </p>
                                <p className="text-xs text-slate-400">
                                    {isIframeTimedOut
                                        ? 'Wordwall yanıt vermiyor olabilir.'
                                        : 'Wordwall motoru yükleniyor...'}
                                </p>
                            </div>
                            {isIframeTimedOut && (
                                <a
                                    href={`https://wordwall.net/tr/resource/${selectedActivity.id}`}
                                    target="_blank"
                                    rel="noopener noreferrer"
                                    className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl bg-white text-slate-900 text-xs font-extrabold hover:bg-sky-50 transition-colors"
                                >
                                    <ExternalLink className="w-3.5 h-3.5" />
                                    Yeni Sekmede Aç
                                </a>
                            )}
                        </div>
                    )}

                    <iframe
                        key={iframeKey}
                        src={embedUrl}
                        title={selectedActivity.name}
                        onLoad={() => {
                            setIsIframeLoading(false);
                            setIsIframeTimedOut(false);
                        }}
                        className="w-full h-full border-0 block bg-slate-950"
                        allow="autoplay; fullscreen; clipboard-write; encrypted-media"
                        allowFullScreen
                    />
                </div>
            )}
        </div>
    );
}
