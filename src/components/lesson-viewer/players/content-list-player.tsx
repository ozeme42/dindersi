'use client';

import { splitHtmlIntoSentences } from '../tts-helper';

import React, { useState, useEffect, useRef, useMemo, useCallback } from 'react';
import { 
    Sparkles, CheckCircle2, Volume2, VolumeX, Maximize2, X, Target, 
    Crown, Zap, Flame, Star, Gem, Feather, LayoutGrid,
    ChevronLeft, ChevronRight, Quote as QuoteIcon
} from 'lucide-react';
import { Button } from '@/components/ui/button';
import { cn } from '@/lib/utils';
import { useAuth } from '@/context/auth-context';
import type { ContentStep, ObjectiveListStep, AccordionStep } from '@/lib/types';
import { motion } from 'framer-motion';
import { PresentationQuestStage } from '@/components/presentation-quest-stage';
import {
    isEditorialPresentationTheme,
    isLightPresentationTheme,
    type SlideLayoutMode,
} from '@/lib/presentation-themes';
import { 
    speakTurkishText, 
    stopAllTurkishSpeech, 
    prefetchTurkishSpeech,
    HighlightedSentence, 
    TypewriterText 
} from '../tts-helper';

function isQuoteOrRuleHtml(rawHtml: string): boolean {
    if (!rawHtml) return false;
    if (/<blockquote\b/i.test(rawHtml)) return true;
    const plain = rawHtml.replace(/<[^>]*>/g, '').trim();
    if (/«[^»]{12,}»/.test(plain)) return true;
    if (/^(Hadis-i\s*Şerif|Ayet-i\s*Kerime|Altın\s*Kural|Hz\.\s*Peygamber\s*\(?s\.a\.v\.?\)?\s*(buyurdu|şöyle\s*buyur))/i.test(plain)) return true;
    if (/\((Bakara|Âl-i\s*İmran|Nisa|Maide|En'?am|A'?raf|Enfal|Tevbe|Yunus|Hud|Yusuf|Ra'?d|İbrahim|Hicr|Nahl|İsra|Kehf|Meryem|Taha|Enbiya|Hac|Mü'?minun|Nur|Furkan|Şuara|Neml|Kasas|Ankebut|Rum|Lokman|Secde|Ahzab|Sebe|Fatır|Yasin|Saffat|Sad|Zümer|Mü'?min|Fussilet|Şura|Zuhruf|Duhan|Casiye|Ahkaf|Muhammed|Fetih|Hucurat|Kaf|Zariyat|Tur|Necm|Kamer|Rahman|Vakıa|Hadid|Mücadele|Haşr|Mümtehine|Saff|Cuma|Münafikun|Tegabün|Talak|Tahrim|Mülk|Kalem|Hakka|Mearic|Nuh|Cin|Müzzemmil|Müddessir|Kıyamet|İnsan|Mürselat|Nebe|Naziat|Abese|Tekvir|İnfitar|Mutaffifin|İnşikak|Büruc|Tarık|A'?la|Gaşiye|Fecr|Beled|Şems|Leyl|Duha|İnşirah|Tin|Alak|Kadir|Beyyine|Zilzal|Adiyat|Karia|Tekasür|Asr|Hümeze|Fil|Kureyş|Maun|Kevser|Kafirun|Nasr|Tebbet|İhlas|Felak|Nas|Buhari|Müslim|Tirmizi|Ebu\s*Davud|Nesai|İbn\s*Mace)[^)]*\)/i.test(plain)) {
        return true;
    }
    return false;
}

const useTeacherMode = () => {
    const { user } = useAuth();
    return user?.role === 'teacher' || user?.role === 'superadmin';
};

export function ContentListPlayer({ 
    step, 
    revealedSentencesCount, 
    isFullscreen, 
    onAnimationStart, 
    onAnimationEnd,
    isSingleCardMode,
    animationSpeed = 'off',
    fontSizeScale = 'normal',
    isTeacher: propIsTeacher,
    presentationTheme = 'clean-light',
    presentationFont = 'playfair',
    isAutoReadEnabled = false,
    slideLayoutMode = 'auto'
}: { 
    step: ContentStep | ObjectiveListStep | AccordionStep; 
    revealedSentencesCount: number; 
    isFullscreen?: boolean; 
    onAnimationStart?: () => void; 
    onAnimationEnd?: () => void;
    isSingleCardMode?: boolean;
    animationSpeed?: 'off' | 'slow' | 'normal' | 'fast';
    fontSizeScale?: 'xs' | 'sm' | 'md' | 'lg' | 'xl' | 'normal' | 'huge';
    isTeacher?: boolean;
    presentationTheme?: string;
    presentationFont?: 'sketchnote' | 'outfit' | 'poppins' | 'jakarta' | 'playfair';
    isAutoReadEnabled?: boolean;
    slideLayoutMode?: SlideLayoutMode;
}) {
    const authIsTeacher = useTeacherMode();
    const isTeacher = typeof propIsTeacher === 'boolean' ? propIsTeacher : authIsTeacher;
    const scrollRef = useRef<HTMLDivElement>(null);
    
    const [isModalOpen, setIsModalOpen] = useState(false);
    const [modalSentence, setModalSentence] = useState<string | null>(null);
    const [zoomedVisualUrl, setZoomedVisualUrl] = useState<string | null>(null);
    const [manualFocusIndex, setManualFocusIndex] = useState<number | null>(null);
    const [visualViewMode, setVisualViewMode] = useState<'overlay' | 'split' | 'image-only'>('overlay');
    const [overlayTextPos, setOverlayTextPos] = useState<'bottom' | 'top'>('bottom');
    const [isCompactViewport, setIsCompactViewport] = useState(false);

    useEffect(() => {
        if (typeof window === 'undefined') return;
        const mediaQuery = window.matchMedia('(max-width: 767px)');
        const updateViewport = () => setIsCompactViewport(mediaQuery.matches);
        updateViewport();
        if (typeof mediaQuery.addEventListener === 'function') {
            mediaQuery.addEventListener('change', updateViewport);
            return () => mediaQuery.removeEventListener('change', updateViewport);
        }
        mediaQuery.addListener(updateViewport);
        return () => mediaQuery.removeListener(updateViewport);
    }, []);

    useEffect(() => {
        // Mobilde görselli adımlar varsayılan olarak yan yana, geniş ekranda tam sahne açılır.
        setVisualViewMode(isCompactViewport ? 'split' : 'overlay');
    }, [step, isCompactViewport]);

    useEffect(() => {
        if (typeof window === 'undefined') return;
        const imgs: string[] = Array.isArray((step as any).images) ? (step as any).images : [];
        const urls = [...imgs, (step as any).imageUrl].filter((u): u is string => typeof u === 'string' && u.trim().length > 0);
        urls.forEach((src) => {
            const img = new window.Image();
            img.src = src;
        });
    }, [step]);
    const [speakingIndex, setSpeakingIndex] = useState<number | null>(null);
    const [currentWordIndex, setCurrentWordIndex] = useState<number | null>(null);
    const [activeWordCharRatio, setActiveWordCharRatio] = useState<number>(1);
    const [isSpeechSyncedTyping, setIsSpeechSyncedTyping] = useState<boolean>(false);
    const [isSpeechPreparing, setIsSpeechPreparing] = useState<boolean>(false);
    const [completedSentences, setCompletedSentences] = useState<Record<number, boolean>>({});
    const layoutMode: SlideLayoutMode = slideLayoutMode;
    const [game3DView, setGame3DView] = useState<'board' | 'portal'>('board');

    // Kilitlenmeyi önleyen güvenli referanslar
    const autoReadTimerRef = useRef<NodeJS.Timeout | null>(null);
    const speechSeqRef = useRef<number>(0);
    const prevCountRef = useRef<number>(0);
    const prevStepKeyRef = useRef<string>('');
    const prevAutoReadRef = useRef<boolean>(isAutoReadEnabled);
    const activeSpeakingTargetRef = useRef<number | null>(null);
    const modalTargetIndexRef = useRef<number>(0);
    const completedSentencesRef = useRef<Record<number, boolean>>(completedSentences);
    completedSentencesRef.current = completedSentences;
    const onAnimationStartRef = useRef(onAnimationStart);
    onAnimationStartRef.current = onAnimationStart;
    const onAnimationEndRef = useRef(onAnimationEnd);
    onAnimationEndRef.current = onAnimationEnd;

    const isGame3D = presentationTheme === 'game-3d';
    const isSketchnote = presentationTheme === 'sketchnote';
    const isEditorialGold = isEditorialPresentationTheme(presentationTheme);
    const isLightBoard = isLightPresentationTheme(presentationTheme) && !isGame3D;

    const fontClass = 
        (presentationFont === 'sketchnote' || isSketchnote) ? 'font-sketchnote' :
        presentationFont === 'poppins' ? 'font-poppins' :
        presentationFont === 'jakarta' ? 'font-jakarta' :
        presentationFont === 'playfair' ? 'font-playfair' :
        'font-outfit';

    const sentences = useMemo(() => {
        let items: string[] = [];
        if (step.type === 'content') {
            if (typeof step.content !== 'string') return [];
            const doc = new DOMParser().parseFromString(`<div>${step.content}</div>`, 'text/html');
            const listItems = doc.querySelectorAll('li');
            if (listItems.length > 0) {
                items = Array.from(listItems).map(li => li.innerHTML.trim()).filter(Boolean);
            } else {
                items = splitHtmlIntoSentences(step.content);
            }
        } else if (step.type === 'objectiveList') {
            items = (step as ObjectiveListStep).items;
        } else if (step.type === 'accordion') {
            items = (step as AccordionStep).items.map(item => `<strong>${item.title}:</strong> ${item.content}`);
        }
        return items;
    }, [step]);

    const hasKeyTerms = useMemo(
        () => sentences.some(s => /<(strong|b|mark)\b/i.test(s)),
        [sentences]
    );
    const [hideKeyTerms, setHideKeyTerms] = useState(false);
    const [revealedKeywords, setRevealedKeywords] = useState<Record<number, boolean>>({});
      
    const visibleSentences = (typeof revealedSentencesCount === 'number' && revealedSentencesCount > 0)
        ? sentences.slice(0, revealedSentencesCount)
        : sentences;

    const activeIndex = manualFocusIndex !== null
        ? Math.min(manualFocusIndex, visibleSentences.length - 1)
        : (visibleSentences.length - 1);

    useEffect(() => {
        setManualFocusIndex(null);
    }, [revealedSentencesCount]);

    const markSentenceCompleted = useCallback((targetIdx: number) => {
        if (targetIdx < 0) return;
        setCompletedSentences(prev => (prev[targetIdx] ? prev : { ...prev, [targetIdx]: true }));
    }, []);

    // Sesli okumayı tam ve güvenli durdurma
    const stopSpeech = useCallback(() => {
        speechSeqRef.current += 1;
        stopAllTurkishSpeech();
        if (autoReadTimerRef.current) {
            clearTimeout(autoReadTimerRef.current);
            autoReadTimerRef.current = null;
        }
        // Yarıda durdurulan senkron yazının baştan başlamaması için tamamlandı say
        if (activeSpeakingTargetRef.current !== null) {
            markSentenceCompleted(activeSpeakingTargetRef.current);
            activeSpeakingTargetRef.current = null;
        }
        setSpeakingIndex(null);
        setCurrentWordIndex(null);
        setActiveWordCharRatio(1);
        setIsSpeechSyncedTyping(false);
        setIsSpeechPreparing(false);
    }, [markSentenceCompleted]);

    // Sesli Okuma (Tüm tarayıcılarda aynı gerçek yapay zeka insan sesi + daktilo senkronizasyonu)
    const handleSpeakSentence = useCallback((
        e: React.MouseEvent | null | undefined,
        text: string,
        idx: number,
        opts?: { syncedTypewriter?: boolean }
    ) => {
        e?.stopPropagation?.();
        if (!isTeacher) return;
        if (typeof window === 'undefined') return;

        const resolvedIdx = idx === 9999 ? modalTargetIndexRef.current : idx;

        if (speakingIndex === idx) {
            markSentenceCompleted(resolvedIdx);
            stopSpeech();
            return;
        }

        const shouldUseSyncedTypewriter =
            Boolean(opts?.syncedTypewriter) &&
            animationSpeed !== 'off' &&
            !completedSentencesRef.current[resolvedIdx];

        if (!shouldUseSyncedTypewriter) {
            markSentenceCompleted(resolvedIdx);
        }

        stopSpeech();
        const seq = speechSeqRef.current;
        activeSpeakingTargetRef.current = resolvedIdx;
        setSpeakingIndex(idx);
        setIsSpeechSyncedTyping(shouldUseSyncedTypewriter);
        setIsSpeechPreparing(shouldUseSyncedTypewriter);
        setCurrentWordIndex(shouldUseSyncedTypewriter ? null : 0);
        setActiveWordCharRatio(shouldUseSyncedTypewriter ? 0 : 1);

        void speakTurkishText({
            text,
            onLoading: () => {
                if (speechSeqRef.current !== seq) return;
                setIsSpeechPreparing(shouldUseSyncedTypewriter);
            },
            onStart: () => {
                if (speechSeqRef.current !== seq) return;
                setIsSpeechPreparing(false);
                setSpeakingIndex(idx);
                setCurrentWordIndex(0);
                setActiveWordCharRatio(shouldUseSyncedTypewriter ? 0.12 : 1);
            },
            onWordProgress: (wordIdx, charRatio) => {
                if (speechSeqRef.current !== seq) return;
                setIsSpeechPreparing(false);
                setCurrentWordIndex(wordIdx);
                setActiveWordCharRatio(charRatio);
            },
            onEnd: () => {
                if (speechSeqRef.current !== seq) return;
                markSentenceCompleted(resolvedIdx);
                activeSpeakingTargetRef.current = null;
                setSpeakingIndex(null);
                setCurrentWordIndex(null);
                setActiveWordCharRatio(1);
                setIsSpeechSyncedTyping(false);
                setIsSpeechPreparing(false);
                onAnimationEndRef.current?.();
            },
            onError: () => {
                if (speechSeqRef.current !== seq) return;
                markSentenceCompleted(resolvedIdx);
                activeSpeakingTargetRef.current = null;
                setSpeakingIndex(null);
                setCurrentWordIndex(null);
                setActiveWordCharRatio(1);
                setIsSpeechSyncedTyping(false);
                setIsSpeechPreparing(false);
                onAnimationEndRef.current?.();
            },
        });
    }, [isTeacher, speakingIndex, stopSpeech, markSentenceCompleted, animationSpeed]);

    // handleSpeakSentence referansını kararlı tutarak gereksiz tetiklenmeleri önle
    const speakSentenceRef = useRef(handleSpeakSentence);
    useEffect(() => {
        speakSentenceRef.current = handleSpeakSentence;
    }, [handleSpeakSentence]);

    // Slayt adımı değiştiğinde sayaçları, aktif hatırlamayı ve konuşmayı sıfırla
    const currentStepKey = (step as any)?.id || (step as any)?.title || JSON.stringify((step as any)?.content || '');
    useEffect(() => {
        if (prevStepKeyRef.current !== currentStepKey) {
            prevStepKeyRef.current = currentStepKey;
            prevCountRef.current = 0; // Yeni slaytta 1. kartın okunabilmesi için sıfırla
            activeSpeakingTargetRef.current = null;
            setCompletedSentences({});
            setHideKeyTerms(false);
            setRevealedKeywords({});
            setManualFocusIndex(null);
        }
        return () => {
            activeSpeakingTargetRef.current = null;
            stopSpeech();
        };
    }, [currentStepKey, stopSpeech]);

    // Sinema modalı ESC ile güvenli kapatma
    useEffect(() => {
        if (!isModalOpen) return;
        const handleKey = (e: KeyboardEvent) => {
            if (e.key === 'Escape') {
                e.preventDefault();
                e.stopPropagation();
                stopSpeech();
                setIsModalOpen(false);
            }
        };
        window.addEventListener('keydown', handleKey, true);
        return () => window.removeEventListener('keydown', handleKey, true);
    }, [isModalOpen, stopSpeech]);

    // Kart açıldığında çalışan effect: Hem slayt ilk açıldığında (1. kart), hem yeni kartlar açıldığında çalışır
    useEffect(() => {
        const prev = prevCountRef.current;
        prevCountRef.current = revealedSentencesCount;

        if (revealedSentencesCount < prev) {
            setCompletedSentences(old => {
                const next: Record<number, boolean> = {};
                for (const key of Object.keys(old)) {
                    const num = Number(key);
                    if (!Number.isNaN(num) && num < revealedSentencesCount) {
                        next[num] = old[num];
                    }
                }
                return next;
            });
        }

        if (!isTeacher) return;

        if (revealedSentencesCount > prev) {
            const newIdx = revealedSentencesCount - 1;
            const newSentence = sentences[newIdx];
            if (isSingleCardMode) {
                modalTargetIndexRef.current = newIdx;
                setModalSentence(newSentence || null);
                setIsModalOpen(true);
                onAnimationStart?.();
            }

            // Kart açılır açılmaz gerçek insan sesi önbelleğe alınır
            if (newSentence) {
                prefetchTurkishSpeech(newSentence);
            }
            if (sentences[newIdx + 1]) {
                prefetchTurkishSpeech(sentences[newIdx + 1]);
            }

            if (isAutoReadEnabled && newSentence) {
                if (autoReadTimerRef.current) {
                    clearTimeout(autoReadTimerRef.current);
                }
                // Okuma ve daktilo aynı anda sıfırdan senkron başlar
                const delay = prev === 0 ? 90 : 45;
                autoReadTimerRef.current = setTimeout(() => {
                    speakSentenceRef.current(
                        null,
                        newSentence,
                        isSingleCardMode ? 9999 : newIdx,
                        { syncedTypewriter: true }
                    );
                }, delay);
            }
        }
    }, [revealedSentencesCount, isTeacher, isSingleCardMode, sentences, onAnimationStart, isAutoReadEnabled]);

    // Araçlar menüsünden otomatik okuma açıldığında hemen o anki kartı oku
    useEffect(() => {
        if (!isTeacher) return;
        const wasOff = !prevAutoReadRef.current && isAutoReadEnabled;
        prevAutoReadRef.current = isAutoReadEnabled;

        if (wasOff && activeIndex >= 0 && sentences[activeIndex]) {
            if (autoReadTimerRef.current) clearTimeout(autoReadTimerRef.current);
            autoReadTimerRef.current = setTimeout(() => {
                speakSentenceRef.current(null, sentences[activeIndex], isSingleCardMode ? 9999 : activeIndex);
            }, 180);
        }
    }, [isAutoReadEnabled, isTeacher, activeIndex, sentences, isSingleCardMode]);

    // Sketchnote / Renkli Defter Notu Pastel Renk Paleti (6 Renk Döngüsü)
    const SKETCHNOTE_PALETTE = [
        {
            bg: 'bg-[#fefce8]',
            border: 'border-[#eab308]',
            shadow: 'shadow-[3px_3px_0_#eab308]',
            badgeBg: 'bg-[#fde047]',
            badgeText: 'text-[#854d0e]',
            badgeBorder: 'border-[#ca8a04]',
            numBg: 'bg-[#ca8a04]',
            tagBg: 'bg-[#fef08a]',
            tagText: 'text-[#854d0e]',
            heroRing: 'ring-4 ring-[#eab308]/40'
        },
        {
            bg: 'bg-[#fdf2f8]',
            border: 'border-[#ec4899]',
            shadow: 'shadow-[3px_3px_0_#ec4899]',
            badgeBg: 'bg-[#fbcfe8]',
            badgeText: 'text-[#9d174d]',
            badgeBorder: 'border-[#db2777]',
            numBg: 'bg-[#db2777]',
            tagBg: 'bg-[#fbcfe8]',
            tagText: 'text-[#9d174d]',
            heroRing: 'ring-4 ring-[#ec4899]/40'
        },
        {
            bg: 'bg-[#f0f9ff]',
            border: 'border-[#0284c7]',
            shadow: 'shadow-[3px_3px_0_#0284c7]',
            badgeBg: 'bg-[#bae6fd]',
            badgeText: 'text-[#075985]',
            badgeBorder: 'border-[#0284c7]',
            numBg: 'bg-[#0284c7]',
            tagBg: 'bg-[#bae6fd]',
            tagText: 'text-[#075985]',
            heroRing: 'ring-4 ring-[#0284c7]/40'
        },
        {
            bg: 'bg-[#f0fdf4]',
            border: 'border-[#16a34a]',
            shadow: 'shadow-[3px_3px_0_#16a34a]',
            badgeBg: 'bg-[#bbf7d0]',
            badgeText: 'text-[#166534]',
            badgeBorder: 'border-[#16a34a]',
            numBg: 'bg-[#16a34a]',
            tagBg: 'bg-[#bbf7d0]',
            tagText: 'text-[#166534]',
            heroRing: 'ring-4 ring-[#16a34a]/40'
        },
        {
            bg: 'bg-[#fff7ed]',
            border: 'border-[#ea580c]',
            shadow: 'shadow-[3px_3px_0_#ea580c]',
            badgeBg: 'bg-[#fed7aa]',
            badgeText: 'text-[#9a3412]',
            badgeBorder: 'border-[#ea580c]',
            numBg: 'bg-[#ea580c]',
            tagBg: 'bg-[#fed7aa]',
            tagText: 'text-[#9a3412]',
            heroRing: 'ring-4 ring-[#ea580c]/40'
        },
        {
            bg: 'bg-[#faf5ff]',
            border: 'border-[#9333ea]',
            shadow: 'shadow-[3px_3px_0_#9333ea]',
            badgeBg: 'bg-[#e9d5ff]',
            badgeText: 'text-[#6b21a8]',
            badgeBorder: 'border-[#9333ea]',
            numBg: 'bg-[#9333ea]',
            tagBg: 'bg-[#e9d5ff]',
            tagText: 'text-[#6b21a8]',
            heroRing: 'ring-4 ring-[#9333ea]/40'
        }
    ];

    // 8 Farklı Bento Glass Renk Teması
    const styles = [
        { 
            id: 'sky',
            icon: Sparkles,
            heroCard: 'bg-gradient-to-br from-sky-950/95 via-slate-900/98 to-blue-950/95 border-2 border-sky-400 shadow-[0_0_50px_rgba(14,165,233,0.45)] ring-4 ring-sky-500/25',
            heroTopLine: 'from-transparent via-sky-300 to-transparent',
            heroLeftBar: 'bg-gradient-to-b from-sky-300 via-sky-400 to-blue-600 shadow-[0_0_16px_rgba(14,165,233,0.9)]',
            heroBadge: 'bg-gradient-to-br from-sky-400 via-blue-500 to-indigo-600 text-white border-2 border-sky-200/80 shadow-lg shadow-sky-500/50',
            heroText: 'text-white font-black drop-shadow-sm',
            heroTag: 'bg-sky-500/25 border border-sky-400/60 text-sky-200',
            calmCard: 'bg-slate-900/80 hover:bg-slate-900/95 border border-white/10 hover:border-sky-400/50 shadow-lg backdrop-blur-xl',
            calmBadge: 'bg-slate-800 text-sky-300 border border-sky-500/40',
            calmText: 'text-slate-100 font-bold',
            teacherHeroCard: 'bg-gradient-to-br from-sky-500 via-sky-600 to-blue-600 border-2 border-sky-300 border-b-[8px] border-b-blue-800 text-white shadow-2xl shadow-sky-500/35 ring-4 ring-sky-400/30',
            teacherCalmCard: 'bg-gradient-to-br from-sky-500/90 via-sky-600/90 to-blue-600/90 border-2 border-sky-200/70 border-b-[6px] border-b-blue-800/80 text-white shadow-xl shadow-sky-500/20 hover:shadow-2xl hover:scale-[1.01]',
            teacherHeroBadge: 'bg-white/25 text-white border-2 border-white/50 shadow-md backdrop-blur-md',
            teacherCalmBadge: 'bg-white/20 text-white border border-white/30 backdrop-blur-md',
            teacherHeroText: 'text-white font-black drop-shadow-sm [&_strong]:text-amber-200 [&_b]:text-amber-200',
            teacherCalmText: 'text-white font-bold drop-shadow-sm [&_strong]:text-amber-200 [&_b]:text-amber-200',
            accentColor: '#0ea5e9'
        },
        { 
            id: 'violet',
            icon: Crown,
            heroCard: 'bg-gradient-to-br from-purple-950/95 via-slate-900/98 to-violet-950/95 border-2 border-purple-400 shadow-[0_0_50px_rgba(168,85,247,0.45)] ring-4 ring-purple-500/25',
            heroTopLine: 'from-transparent via-purple-300 to-transparent',
            heroLeftBar: 'bg-gradient-to-b from-purple-300 via-purple-400 to-violet-600 shadow-[0_0_16px_rgba(168,85,247,0.9)]',
            heroBadge: 'bg-gradient-to-br from-purple-400 via-violet-500 to-indigo-600 text-white border-2 border-purple-200/80 shadow-lg shadow-purple-500/50',
            heroText: 'text-white font-black drop-shadow-sm',
            heroTag: 'bg-purple-500/25 border border-purple-400/60 text-purple-200',
            calmCard: 'bg-slate-900/80 hover:bg-slate-900/95 border border-white/10 hover:border-purple-400/50 shadow-lg backdrop-blur-xl',
            calmBadge: 'bg-slate-800 text-purple-300 border border-purple-500/40',
            calmText: 'text-slate-100 font-bold',
            teacherHeroCard: 'bg-gradient-to-br from-purple-500 via-violet-600 to-indigo-600 border-2 border-purple-300 border-b-[8px] border-b-indigo-800 text-white shadow-2xl shadow-purple-500/35 ring-4 ring-purple-400/30',
            teacherCalmCard: 'bg-gradient-to-br from-purple-500/90 via-violet-600/90 to-indigo-600/90 border-2 border-purple-200/70 border-b-[6px] border-b-indigo-800/80 text-white shadow-xl shadow-purple-500/20 hover:shadow-2xl hover:scale-[1.01]',
            teacherHeroBadge: 'bg-white/25 text-white border-2 border-white/50 shadow-md backdrop-blur-md',
            teacherCalmBadge: 'bg-white/20 text-white border border-white/30 backdrop-blur-md',
            teacherHeroText: 'text-white font-black drop-shadow-sm [&_strong]:text-amber-200 [&_b]:text-amber-200',
            teacherCalmText: 'text-white font-bold drop-shadow-sm [&_strong]:text-amber-200 [&_b]:text-amber-200',
            accentColor: '#a855f7'
        },
        { 
            id: 'emerald',
            icon: Zap,
            heroCard: 'bg-gradient-to-br from-emerald-950/95 via-slate-900/98 to-teal-950/95 border-2 border-emerald-400 shadow-[0_0_50px_rgba(16,185,129,0.45)] ring-4 ring-emerald-500/25',
            heroTopLine: 'from-transparent via-emerald-300 to-transparent',
            heroLeftBar: 'bg-gradient-to-b from-emerald-300 via-emerald-400 to-teal-600 shadow-[0_0_16px_rgba(16,185,129,0.9)]',
            heroBadge: 'bg-gradient-to-br from-emerald-400 via-teal-500 to-green-600 text-white border-2 border-emerald-200/80 shadow-lg shadow-emerald-500/50',
            heroText: 'text-white font-black drop-shadow-sm',
            heroTag: 'bg-emerald-500/25 border border-emerald-400/60 text-emerald-200',
            calmCard: 'bg-slate-900/80 hover:bg-slate-900/95 border border-white/10 hover:border-emerald-400/50 shadow-lg backdrop-blur-xl',
            calmBadge: 'bg-slate-800 text-emerald-300 border border-emerald-500/40',
            calmText: 'text-slate-100 font-bold',
            teacherHeroCard: 'bg-gradient-to-br from-emerald-500 via-emerald-600 to-teal-600 border-2 border-emerald-300 border-b-[8px] border-b-teal-800 text-white shadow-2xl shadow-emerald-500/35 ring-4 ring-emerald-400/30',
            teacherCalmCard: 'bg-gradient-to-br from-emerald-500/90 via-emerald-600/90 to-teal-600/90 border-2 border-emerald-200/70 border-b-[6px] border-b-teal-800/80 text-white shadow-xl shadow-emerald-500/20 hover:shadow-2xl hover:scale-[1.01]',
            teacherHeroBadge: 'bg-white/25 text-white border-2 border-white/50 shadow-md backdrop-blur-md',
            teacherCalmBadge: 'bg-white/20 text-white border border-white/30 backdrop-blur-md',
            teacherHeroText: 'text-white font-black drop-shadow-sm [&_strong]:text-yellow-200 [&_b]:text-yellow-200',
            teacherCalmText: 'text-white font-bold drop-shadow-sm [&_strong]:text-yellow-200 [&_b]:text-yellow-200',
            accentColor: '#10b981'
        },
        { 
            id: 'amber',
            icon: Flame,
            heroCard: 'bg-gradient-to-br from-amber-950/95 via-slate-900/98 to-orange-950/90 border-2 border-amber-400 shadow-[0_0_50px_rgba(245,158,11,0.45)] ring-4 ring-amber-500/25',
            heroTopLine: 'from-transparent via-amber-300 to-transparent',
            heroLeftBar: 'bg-gradient-to-b from-amber-300 via-amber-400 to-orange-600 shadow-[0_0_16px_rgba(245,158,11,0.9)]',
            heroBadge: 'bg-gradient-to-br from-amber-400 via-orange-500 to-yellow-600 text-white border-2 border-amber-200/80 shadow-lg shadow-amber-500/50',
            heroText: 'text-white font-black drop-shadow-sm',
            heroTag: 'bg-amber-500/25 border border-amber-400/60 text-amber-200',
            calmCard: 'bg-slate-900/80 hover:bg-slate-900/95 border border-white/10 hover:border-amber-400/50 shadow-lg backdrop-blur-xl',
            calmBadge: 'bg-slate-800 text-amber-300 border border-amber-500/40',
            calmText: 'text-slate-100 font-bold',
            teacherHeroCard: 'bg-gradient-to-br from-amber-500 via-orange-500 to-red-500 border-2 border-amber-300 border-b-[8px] border-b-orange-800 text-white shadow-2xl shadow-amber-500/35 ring-4 ring-amber-400/30',
            teacherCalmCard: 'bg-gradient-to-br from-amber-500/90 via-orange-500/90 to-red-500/90 border-2 border-amber-200/70 border-b-[6px] border-b-orange-800/80 text-white shadow-xl shadow-amber-500/20 hover:shadow-2xl hover:scale-[1.01]',
            teacherHeroBadge: 'bg-white/25 text-white border-2 border-white/50 shadow-md backdrop-blur-md',
            teacherCalmBadge: 'bg-white/20 text-white border border-white/30 backdrop-blur-md',
            teacherHeroText: 'text-white font-black drop-shadow-sm [&_strong]:text-yellow-100 [&_b]:text-yellow-100',
            teacherCalmText: 'text-white font-bold drop-shadow-sm [&_strong]:text-yellow-100 [&_b]:text-yellow-100',
            accentColor: '#f59e0b'
        },
        { 
            id: 'rose',
            icon: Star,
            heroCard: 'bg-gradient-to-br from-rose-950/95 via-slate-900/98 to-pink-950/90 border-2 border-rose-400 shadow-[0_0_50px_rgba(244,63,94,0.45)] ring-4 ring-rose-500/25',
            heroTopLine: 'from-transparent via-rose-300 to-transparent',
            heroLeftBar: 'bg-gradient-to-b from-rose-300 via-rose-400 to-pink-600 shadow-[0_0_16px_rgba(244,63,94,0.9)]',
            heroBadge: 'bg-gradient-to-br from-rose-400 via-pink-500 to-red-600 text-white border-2 border-rose-200/80 shadow-lg shadow-rose-500/50',
            heroText: 'text-white font-black drop-shadow-sm',
            heroTag: 'bg-rose-500/25 border border-rose-400/60 text-rose-200',
            calmCard: 'bg-slate-900/80 hover:bg-slate-900/95 border border-white/10 hover:border-rose-400/50 shadow-lg backdrop-blur-xl',
            calmBadge: 'bg-slate-800 text-rose-300 border border-rose-500/40',
            calmText: 'text-slate-100 font-bold',
            teacherHeroCard: 'bg-gradient-to-br from-rose-500 via-pink-600 to-red-600 border-2 border-rose-300 border-b-[8px] border-b-rose-800 text-white shadow-2xl shadow-rose-500/35 ring-4 ring-rose-400/30',
            teacherCalmCard: 'bg-gradient-to-br from-rose-500/90 via-pink-600/90 to-red-600/90 border-2 border-rose-200/70 border-b-[6px] border-b-rose-800/80 text-white shadow-xl shadow-rose-500/20 hover:shadow-2xl hover:scale-[1.01]',
            teacherHeroBadge: 'bg-white/25 text-white border-2 border-white/50 shadow-md backdrop-blur-md',
            teacherCalmBadge: 'bg-white/20 text-white border border-white/30 backdrop-blur-md',
            teacherHeroText: 'text-white font-black drop-shadow-sm [&_strong]:text-amber-200 [&_b]:text-amber-200',
            teacherCalmText: 'text-white font-bold drop-shadow-sm [&_strong]:text-amber-200 [&_b]:text-amber-200',
            accentColor: '#f43f5e'
        },
        { 
            id: 'cyan',
            icon: Gem,
            heroCard: 'bg-gradient-to-br from-cyan-950/95 via-slate-900/98 to-teal-950/95 border-2 border-cyan-400 shadow-[0_0_50px_rgba(6,182,212,0.45)] ring-4 ring-cyan-500/25',
            heroTopLine: 'from-transparent via-cyan-300 to-transparent',
            heroLeftBar: 'bg-gradient-to-b from-cyan-300 via-cyan-400 to-teal-600 shadow-[0_0_16px_rgba(6,182,212,0.9)]',
            heroBadge: 'bg-gradient-to-br from-cyan-400 via-teal-500 to-blue-600 text-white border-2 border-cyan-200/80 shadow-lg shadow-cyan-500/50',
            heroText: 'text-white font-black drop-shadow-sm',
            heroTag: 'bg-cyan-500/25 border border-cyan-400/60 text-cyan-200',
            calmCard: 'bg-slate-900/80 hover:bg-slate-900/95 border border-white/10 hover:border-cyan-400/50 shadow-lg backdrop-blur-xl',
            calmBadge: 'bg-slate-800 text-cyan-300 border border-cyan-500/40',
            calmText: 'text-slate-100 font-bold',
            teacherHeroCard: 'bg-gradient-to-br from-cyan-500 via-teal-600 to-blue-600 border-2 border-cyan-300 border-b-[8px] border-b-cyan-800 text-white shadow-2xl shadow-cyan-500/35 ring-4 ring-cyan-400/30',
            teacherCalmCard: 'bg-gradient-to-br from-cyan-500/90 via-teal-600/90 to-blue-600/90 border-2 border-cyan-200/70 border-b-[6px] border-b-cyan-800/80 text-white shadow-xl shadow-cyan-500/20 hover:shadow-2xl hover:scale-[1.01]',
            teacherHeroBadge: 'bg-white/25 text-white border-2 border-white/50 shadow-md backdrop-blur-md',
            teacherCalmBadge: 'bg-white/20 text-white border border-white/30 backdrop-blur-md',
            teacherHeroText: 'text-white font-black drop-shadow-sm [&_strong]:text-amber-200 [&_b]:text-amber-200',
            teacherCalmText: 'text-white font-bold drop-shadow-sm [&_strong]:text-amber-200 [&_b]:text-amber-200',
            accentColor: '#06b6d4'
        },
        { 
            id: 'indigo',
            icon: Feather,
            heroCard: 'bg-gradient-to-br from-indigo-950/95 via-slate-900/98 to-blue-950/95 border-2 border-indigo-400 shadow-[0_0_50px_rgba(99,102,241,0.45)] ring-4 ring-indigo-500/25',
            heroTopLine: 'from-transparent via-indigo-300 to-transparent',
            heroLeftBar: 'bg-gradient-to-b from-indigo-300 via-indigo-400 to-blue-600 shadow-[0_0_16px_rgba(99,102,241,0.9)]',
            heroBadge: 'bg-gradient-to-br from-indigo-400 via-blue-500 to-indigo-700 text-white border-2 border-indigo-200/80 shadow-lg shadow-indigo-500/50',
            heroText: 'text-white font-black drop-shadow-sm',
            heroTag: 'bg-indigo-500/25 border border-indigo-400/60 text-indigo-200',
            calmCard: 'bg-slate-900/80 hover:bg-slate-900/95 border border-white/10 hover:border-indigo-400/50 shadow-lg backdrop-blur-xl',
            calmBadge: 'bg-slate-800 text-indigo-300 border border-indigo-500/40',
            calmText: 'text-slate-100 font-bold',
            teacherHeroCard: 'bg-gradient-to-br from-indigo-500 via-indigo-600 to-blue-700 border-2 border-indigo-300 border-b-[8px] border-b-indigo-900 text-white shadow-2xl shadow-indigo-500/35 ring-4 ring-indigo-400/30',
            teacherCalmCard: 'bg-gradient-to-br from-indigo-500/90 via-indigo-600/90 to-blue-700/90 border-2 border-indigo-200/70 border-b-[6px] border-b-indigo-900/80 text-white shadow-xl shadow-indigo-500/20 hover:shadow-2xl hover:scale-[1.01]',
            teacherHeroBadge: 'bg-white/25 text-white border-2 border-white/50 shadow-md backdrop-blur-md',
            teacherCalmBadge: 'bg-white/20 text-white border border-white/30 backdrop-blur-md',
            teacherHeroText: 'text-white font-black drop-shadow-sm [&_strong]:text-amber-200 [&_b]:text-amber-200',
            teacherCalmText: 'text-white font-bold drop-shadow-sm [&_strong]:text-amber-200 [&_b]:text-amber-200',
            accentColor: '#6366f1'
        },
        { 
            id: 'orange',
            icon: Sparkles,
            heroCard: 'bg-gradient-to-br from-orange-950/95 via-slate-900/98 to-red-950/90 border-2 border-orange-400 shadow-[0_0_50px_rgba(249,115,22,0.45)] ring-4 ring-orange-500/25',
            heroTopLine: 'from-transparent via-orange-300 to-transparent',
            heroLeftBar: 'bg-gradient-to-b from-orange-300 via-orange-400 to-red-600 shadow-[0_0_16px_rgba(249,115,22,0.9)]',
            heroBadge: 'bg-gradient-to-br from-orange-400 via-amber-500 to-red-500 text-white border-2 border-orange-200/80 shadow-lg shadow-orange-500/50',
            heroText: 'text-white font-black drop-shadow-sm',
            heroTag: 'bg-orange-500/25 border border-orange-400/60 text-orange-200',
            calmCard: 'bg-slate-900/80 hover:bg-slate-900/95 border border-white/10 hover:border-orange-400/50 shadow-lg backdrop-blur-xl',
            calmBadge: 'bg-slate-800 text-orange-300 border border-orange-500/40',
            calmText: 'text-slate-100 font-bold',
            teacherHeroCard: 'bg-gradient-to-br from-orange-500 via-red-500 to-rose-600 border-2 border-orange-300 border-b-[8px] border-b-orange-800 text-white shadow-2xl shadow-orange-500/35 ring-4 ring-orange-400/30',
            teacherCalmCard: 'bg-gradient-to-br from-orange-500/90 via-red-500/90 to-rose-600/90 border-2 border-orange-200/70 border-b-[6px] border-b-orange-800/80 text-white shadow-xl shadow-orange-500/20 hover:shadow-2xl hover:scale-[1.01]',
            teacherHeroBadge: 'bg-white/25 text-white border-2 border-white/50 shadow-md backdrop-blur-md',
            teacherCalmBadge: 'bg-white/20 text-white border border-white/30 backdrop-blur-md',
            teacherHeroText: 'text-white font-black drop-shadow-sm [&_strong]:text-yellow-100 [&_b]:text-yellow-100',
            teacherCalmText: 'text-white font-bold drop-shadow-sm [&_strong]:text-yellow-100 [&_b]:text-yellow-100',
            accentColor: '#f97316'
        },
    ];

    useEffect(() => {
        if (animationSpeed === 'off' || visibleSentences.length === 0) {
            onAnimationEndRef.current?.();
            return;
        }
        const lastIdx = visibleSentences.length - 1;
        const lastText = (visibleSentences[lastIdx] || '').replace(/<[^>]*>/g, '').trim();
        const isLastDone = Boolean(completedSentences[lastIdx]) || lastText.length === 0;
        if (isLastDone) {
            onAnimationEndRef.current?.();
        } else {
            onAnimationStartRef.current?.();
        }
    }, [animationSpeed, visibleSentences, completedSentences]);

    useEffect(() => {
        return () => {
            onAnimationEndRef.current?.();
        };
    }, []);

    useEffect(() => {
        if (revealedSentencesCount > 1 && scrollRef.current) {
            const el = scrollRef.current;
            const rect = el.getBoundingClientRect();
            if (rect.bottom > (window.innerHeight - 80) || rect.top < 60) {
                setTimeout(() => {
                    el.scrollIntoView({ behavior: "smooth", block: "nearest" });
                }, 100);
            }
        }
    }, [revealedSentencesCount]);

    const getSentenceFontSize = (isHero: boolean) => {
        if (isTeacher) {
            switch (fontSizeScale) {
                case 'huge':
                case 'xl':
                    return isHero 
                        ? "text-3xl sm:text-4xl md:text-5xl lg:text-6xl tracking-wide leading-relaxed font-black" 
                        : "text-2xl sm:text-3xl md:text-4xl lg:text-5xl tracking-normal leading-relaxed font-bold";
                case 'lg':
                    return isHero 
                        ? "text-2xl sm:text-3xl md:text-4xl lg:text-5xl tracking-wide leading-relaxed font-black" 
                        : "text-xl sm:text-2xl md:text-3xl lg:text-4xl tracking-normal leading-relaxed font-bold";
                case 'xs':
                    return isHero 
                        ? "text-lg md:text-xl lg:text-2xl tracking-normal leading-relaxed font-black" 
                        : "text-base md:text-lg lg:text-xl tracking-normal leading-relaxed font-bold";
                case 'sm':
                    return isHero 
                        ? "text-xl md:text-2xl lg:text-3xl tracking-normal leading-relaxed font-black" 
                        : "text-lg md:text-xl lg:text-2xl tracking-normal leading-relaxed font-bold";
                case 'md':
                case 'normal':
                default:
                    return isHero 
                        ? "text-2xl sm:text-3xl md:text-4xl tracking-wide leading-relaxed font-black" 
                        : "text-xl sm:text-2xl md:text-3xl tracking-normal leading-relaxed font-bold";
            }
        } else {
            switch (fontSizeScale) {
                case 'huge':
                case 'xl': return isHero ? "text-xl md:text-2xl font-black" : "text-lg md:text-xl font-bold";
                case 'lg': return isHero ? "text-lg md:text-xl font-black" : "text-base md:text-lg font-bold";
                case 'xs': return isHero ? "text-xs md:text-sm font-bold" : "text-xs";
                case 'sm': return isHero ? "text-sm md:text-base font-bold" : "text-xs md:text-sm";
                case 'md':
                case 'normal':
                default: return isHero ? "text-base md:text-lg font-black" : "text-sm md:text-base font-bold";
            }
        }
    };

    const latestSentence = modalSentence || sentences[activeIndex] || sentences[revealedSentencesCount - 1] || '';
    const modalIdx = visibleSentences.indexOf(latestSentence);
    const resolvedModalIdx = modalIdx >= 0 ? modalIdx : Math.max(0, activeIndex);
    modalTargetIndexRef.current = resolvedModalIdx;
    const isModalMasked = hideKeyTerms && modalIdx !== -1 && !revealedKeywords[modalIdx] && /<(strong|b|mark)\b/i.test(latestSentence);
    const maskClasses = "[&_strong]:blur-[6px] [&_strong]:opacity-45 [&_strong]:select-none [&_b]:blur-[6px] [&_b]:opacity-45 [&_b]:select-none [&_mark]:blur-[6px] [&_mark]:opacity-45 [&_mark]:select-none";

    const renderSentenceBody = ({
        html,
        targetIdx,
        speechIdx,
        allowTypewriter,
        lightBoardMode,
        modalView = false,
    }: {
        html: string;
        targetIdx: number;
        speechIdx: number;
        allowTypewriter: boolean;
        lightBoardMode: boolean;
        modalView?: boolean;
    }) => {
        if (speakingIndex === speechIdx) {
            return (
                <HighlightedSentence
                    htmlContent={html}
                    activeWordIndex={currentWordIndex}
                    activeWordCharRatio={activeWordCharRatio}
                    isTypewriterSynced={isSpeechSyncedTyping}
                    isPreparing={isSpeechPreparing}
                    isLightBoard={lightBoardMode}
                    className={fontClass}
                    isModal={modalView}
                />
            );
        }

        if (allowTypewriter && animationSpeed !== 'off' && !completedSentences[targetIdx]) {
            if (isAutoReadEnabled) {
                return (
                    <div className={cn("highlight-text min-h-[1.2em]", fontClass)} aria-hidden="true">
                        &nbsp;
                    </div>
                );
            }
            return (
                <TypewriterText
                    content={html}
                    className={fontClass}
                    onComplete={() => {
                        markSentenceCompleted(targetIdx);
                        onAnimationEnd?.();
                    }}
                    speed={animationSpeed === 'slow' ? 80 : (animationSpeed === 'fast' ? 15 : 40)}
                />
            );
        }

        return <div className={fontClass} dangerouslySetInnerHTML={{ __html: html }} />;
    };

    const hasAnyVisuals = (Array.isArray((step as any).images) && (step as any).images.some(Boolean)) || Boolean((step as any).imageUrl);
    const isFullStageVisual = hasAnyVisuals && visualViewMode !== 'split';

    return (
        <div className={cn(
            "w-full h-full flex flex-col items-center justify-start max-w-full",
            isFullStageVisual && isTeacher ? "p-0" : "p-1 sm:p-2"
        )}>
            {/* ══ SİNEMA / DEV EKRAN ODAK MODALI ══ */}
            {isModalOpen && latestSentence && (
                <div 
                    className="fixed inset-0 z-[200] flex items-center justify-center bg-slate-950/80 backdrop-blur-2xl p-3 sm:p-6 overflow-y-auto" 
                    onClick={() => {
                        stopSpeech();
                        setIsModalOpen(false);
                    }}
                >
                    <motion.div 
                        initial={{ opacity: 0, scale: 0.85, y: 40 }}
                        animate={{ opacity: 1, scale: 1, y: 0 }}
                        exit={{ opacity: 0, scale: 0.9, y: 20 }}
                        transition={{ type: "spring", stiffness: 320, damping: 28 }}
                        className={cn(
                            "relative w-full max-w-5xl max-h-[90dvh] overflow-y-auto p-5 pt-16 sm:p-12 md:p-16 rounded-3xl sm:rounded-[2.5rem] flex flex-col items-center text-center",
                            isSketchnote
                                ? "bg-[#fffdf7] text-[#1e293b] border-[3px] border-[#1e293b] shadow-[8px_8px_0_#1e293b]"
                                : isEditorialGold
                                    ? "bg-[#fffdf9] text-slate-900 border-[1.5px] border-[#c8a24a]/60 shadow-[0_30px_90px_rgba(120,85,20,0.2)]"
                                    : isLightBoard
                                        ? "bg-white text-slate-900 border-2 border-indigo-200 shadow-2xl"
                                        : "bg-slate-900/95 text-white border-2 border-white/25 shadow-[0_0_120px_rgba(129,140,248,0.4)]"
                        )}
                        onClick={(e) => e.stopPropagation()}
                    >
                        {!isSketchnote && (
                            <>
                                {!isLightBoard && <div className="absolute inset-0 bg-gradient-to-br from-indigo-900/40 via-purple-900/30 to-pink-900/40 pointer-events-none" />}
                                <div className={cn(
                                    "absolute top-0 left-0 right-0 h-1.5",
                                    isEditorialGold
                                        ? "bg-gradient-to-r from-[#0f5132] via-[#c89a38] to-[#0f766e]"
                                        : "bg-gradient-to-r from-cyan-400 via-indigo-500 to-pink-500"
                                )} />
                            </>
                        )}
                        
                        <div className="absolute top-3 right-3 sm:top-6 sm:right-6 flex items-center gap-2 z-30">
                            {isModalMasked && (
                                <button
                                    type="button"
                                    onClick={() => setRevealedKeywords(prev => ({ ...prev, [modalIdx]: true }))}
                                    className="px-3.5 py-2.5 rounded-2xl text-xs font-black bg-amber-400 hover:bg-amber-300 text-slate-950 shadow-md cursor-pointer"
                                >
                                    Kelimeleri Aç
                                </button>
                            )}
                            {isTeacher && (
                                <button
                                    type="button"
                                    onClick={(e) => handleSpeakSentence(e, latestSentence, 9999)}
                                    className={cn(
                                        "p-3 rounded-2xl transition-all cursor-pointer border",
                                        speakingIndex === 9999
                                            ? "bg-emerald-500 text-white border-emerald-400 shadow-lg"
                                            : (isSketchnote || isLightBoard)
                                                ? "bg-slate-100 hover:bg-slate-200 text-slate-800 border-slate-300"
                                                : "bg-white/10 hover:bg-white/20 text-white/85 hover:text-white border-white/20"
                                    )}
                                    title="Seslendir"
                                >
                                    {speakingIndex === 9999 ? <VolumeX className="h-6 w-6" /> : <Volume2 className="h-6 w-6" />}
                                </button>
                            )}
                            <button 
                                onClick={() => {
                                    stopSpeech();
                                    setIsModalOpen(false);
                                }} 
                                className={cn(
                                    "p-3 rounded-2xl transition-colors cursor-pointer border",
                                    (isSketchnote || isLightBoard)
                                        ? "bg-slate-100 hover:bg-slate-200 text-slate-800 border-slate-300"
                                        : "bg-white/10 hover:bg-white/20 text-white border-white/20"
                                )}
                                title="Kapat (ESC)"
                            >
                                <X className="h-6 w-6" />
                            </button>
                        </div>
                        
                        <div className={cn(
                            "flex items-center gap-2 px-4 py-1.5 rounded-full border text-xs font-black uppercase tracking-wider mb-6 z-20",
                            isSketchnote
                                ? "bg-[#fefce8] border-[#eab308] text-[#854d0e] font-['Patrick_Hand',cursive] text-sm"
                                : isLightBoard
                                    ? "bg-indigo-50 border-indigo-200 text-indigo-700"
                                    : "bg-indigo-500/20 border-indigo-400/40 text-indigo-300"
                        )}>
                            <Sparkles className={cn("w-4 h-4", (isSketchnote || isLightBoard) ? "text-amber-500" : "text-yellow-300")} />
                            <span>Büyük Sahne Odak Modu</span>
                        </div>

                        <div className={cn(
                            "font-black leading-tight py-6 sm:py-10 max-h-[65vh] overflow-y-auto z-20 tracking-tight scrollbar-thin break-words [overflow-wrap:anywhere]",
                            !isTeacher ? "text-xl sm:text-3xl md:text-4xl lg:text-5xl" : "text-3xl sm:text-5xl md:text-6xl lg:text-7xl",
                            (isSketchnote || isLightBoard) ? "text-slate-900" : "text-white drop-shadow-2xl",
                            isSketchnote && "font-['Patrick_Hand',cursive] [&_mark]:bg-[#fef08a] [&_mark]:text-[#854d0e] [&_strong]:bg-[#fef08a] [&_strong]:text-[#854d0e] [&_strong]:px-1.5 [&_strong]:rounded",
                            isModalMasked && maskClasses,
                            fontClass
                        )}>
                            {renderSentenceBody({
                                html: latestSentence,
                                targetIdx: resolvedModalIdx,
                                speechIdx: 9999,
                                allowTypewriter: true,
                                lightBoardMode: isSketchnote || isLightBoard,
                                modalView: true,
                            })}
                        </div>
                        
                        <Button 
                            size="lg" 
                            onClick={() => {
                                stopSpeech();
                                setIsModalOpen(false);
                            }} 
                            className="mt-6 h-14 px-10 text-xl font-black rounded-2xl bg-gradient-to-r from-indigo-500 via-purple-500 to-pink-500 hover:from-indigo-600 hover:to-pink-600 text-white shadow-xl transform transition-transform hover:scale-105 active:scale-95 z-20 cursor-pointer"
                        >
                            Devam Et
                        </Button>
                    </motion.div>
                </div>
            )}
            
            {/* ══ BAŞLIK VE İLERLEME ÇUBUĞU (MODERN EDİTORYAL KART) ══ */}
            {!isGame3D && !(hasAnyVisuals && visualViewMode !== 'split') && (() => {
                return (
                    <div className={cn(
                        "relative z-20 rounded-xl sm:rounded-2xl border flex-shrink-0 w-full max-w-full overflow-hidden mb-1.5 sm:mb-3 transition-all duration-300",
                        isSketchnote
                            ? "border-2 sm:border-[2.5px] border-[#1e293b] bg-white py-1.5 px-2.5 sm:py-2.5 sm:px-5 shadow-[2px_2px_0_#1e293b] sm:shadow-[4px_4px_0_#1e293b]"
                            : isEditorialGold
                                ? "border-[#c8a24a]/45 bg-[#fffdf8]/95 py-1.5 px-2.5 sm:py-2.5 sm:px-5 shadow-[0_12px_34px_rgba(120,85,20,0.08)]"
                                : isLightBoard 
                                    ? "border-slate-200/90 bg-white py-1.5 px-2.5 sm:py-2.5 sm:px-5 shadow-md" 
                                    : "border-white/15 bg-slate-900/90 py-1.5 px-2.5 sm:py-2.5 sm:px-5 shadow-xl backdrop-blur-xl"
                    )}>
                        {!isSketchnote && (
                            <div className={cn(
                                "absolute top-0 left-0 right-0 h-1 sm:h-1.5",
                                isEditorialGold
                                    ? "bg-gradient-to-r from-[#0f5132] via-[#c89a38] to-[#0f766e]"
                                    : "bg-gradient-to-r from-cyan-400 via-indigo-500 to-pink-500"
                            )} />
                        )}
                        <div className="relative flex flex-col sm:flex-row items-center sm:items-center justify-between gap-1.5 sm:gap-3">
                            <div className="flex items-center gap-2 sm:gap-3 text-left w-full sm:w-auto min-w-0">
                                <div className={cn(
                                    "p-1.5 sm:p-2.5 rounded-lg sm:rounded-2xl border shrink-0",
                                    isSketchnote
                                        ? "bg-[#fefce8] border-2 border-[#eab308] text-[#854d0e] shadow-[2px_2px_0_#eab308]"
                                        : isEditorialGold
                                            ? "bg-gradient-to-br from-[#fef9e7] to-[#f3e5c0] border-[#c8a24a]/50 text-[#8a6318] shadow-xs"
                                            : isLightBoard 
                                                ? "bg-indigo-50 border-indigo-200 text-indigo-600 shadow-inner" 
                                                : "bg-indigo-500/20 border-indigo-500/30 text-indigo-300 shadow-inner"
                                )}>
                                    <Sparkles className="h-4 w-4 sm:h-5 sm:w-5" />
                                </div>
                                <div className="min-w-0 flex-1">
                                    {isSketchnote ? (
                                        <div className="flex flex-row sm:flex-col items-center sm:items-start gap-1.5 sm:gap-1 text-left min-w-0">
                                            <div className="flex flex-wrap items-center gap-1.5 sm:gap-2 justify-start min-w-0">
                                                <h2 className="font-['Caveat',cursive] font-bold text-base sm:text-3xl md:text-4xl bg-[#e0f2fe] text-[#0f172a] border-2 sm:border-[2.5px] border-[#0284c7] px-2 sm:px-4 py-0.5 rounded-lg sm:rounded-xl shadow-[2px_2px_0_#0284c7] sm:shadow-[3px_3px_0_#0284c7] leading-tight break-words">
                                                    {step.title}
                                                </h2>
                                                <span className="hidden sm:inline-block font-['Patrick_Hand',cursive] text-xs font-bold px-3 py-1 rounded-full bg-[#fbcfe8] text-[#9d174d] border border-[#db2777] shadow-[2px_2px_0_#db2777]">
                                                    ⭐ Renkli Defter Notu
                                                </span>
                                            </div>
                                            <p className="hidden sm:block font-['Patrick_Hand',cursive] text-xs sm:text-sm font-semibold text-slate-600 mt-0.5">
                                                🕌 DinDersi Atölyesi • Önemli İlkeler, Kavramlar ve Ders Özeti
                                            </p>
                                        </div>
                                    ) : (
                                        <>
                                            <h2 className={cn(
                                                "font-black tracking-tight text-[13px] leading-tight sm:text-2xl md:text-3xl break-words",
                                                isEditorialGold
                                                    ? "editorial-heading text-slate-900"
                                                    : isLightBoard 
                                                        ? "text-transparent bg-clip-text bg-gradient-to-r from-indigo-900 via-purple-900 to-pink-800" 
                                                        : "text-transparent bg-clip-text bg-gradient-to-r from-cyan-300 via-sky-200 to-indigo-200 drop-shadow-md"
                                            )}>
                                                {step.title}
                                            </h2>
                                            <p className={cn("hidden sm:block text-[11px] sm:text-xs font-medium", isEditorialGold ? "text-amber-900/70" : isLightBoard ? "text-slate-500" : "text-slate-400")}>
                                                Maddelere tıklayarak odağı değiştirebilir{isTeacher ? ', hoparlör ikonuyla seslendirebilirsiniz.' : 'siniz.'}
                                            </p>
                                        </>
                                    )}
                                </div>
                            </div>

                            <div className="flex w-full sm:w-auto flex-wrap items-center justify-end gap-1.5 sm:gap-2 shrink-0">
                                {visibleSentences.length >= 1 && visibleSentences.length <= 6 && (
                                    <button
                                        type="button"
                                        onClick={() => setGame3DView(prev => prev === 'board' ? 'portal' : 'board')}
                                        className={cn(
                                            "min-h-9 sm:min-h-0 px-2 sm:px-3 py-1 rounded-lg sm:rounded-xl text-[11px] sm:text-xs font-black border transition-all cursor-pointer flex items-center gap-1",
                                            game3DView === 'portal'
                                                ? "bg-amber-400 text-amber-950 border-amber-200 shadow"
                                                : (isLightBoard || isSketchnote)
                                                    ? "bg-indigo-50 hover:bg-indigo-100 text-indigo-800 border-indigo-200"
                                                    : "bg-white/10 hover:bg-white/20 text-amber-100 border-white/20"
                                        )}
                                        title="3D Portal Kartları ile Sabit Pano arasında geçiş yap"
                                    >
                                        <LayoutGrid className="w-3.5 h-3.5" />
                                        <span>{game3DView === 'portal' ? 'Pano Görünümü' : 'Portal Kartları'}</span>
                                    </button>
                                )}
                                {hasKeyTerms && (
                                    <button
                                        type="button"
                                        onClick={() => {
                                            setHideKeyTerms(prev => !prev);
                                            setRevealedKeywords({});
                                        }}
                                        className={cn(
                                            "min-h-9 sm:min-h-0 px-2 sm:px-3 py-1 rounded-lg sm:rounded-full text-[11px] sm:text-xs font-black border flex items-center gap-1 sm:gap-1.5 transition-all cursor-pointer",
                                            hideKeyTerms
                                                ? "bg-amber-400 text-slate-950 border-amber-500 shadow-sm"
                                                : isSketchnote
                                                    ? "bg-slate-100 hover:bg-slate-200 text-slate-800 border-slate-400 font-['Patrick_Hand',cursive] text-sm"
                                                    : isLightBoard
                                                        ? "bg-slate-100 hover:bg-slate-200 text-slate-800 border-slate-300"
                                                        : "bg-white/10 hover:bg-white/20 text-slate-200 border-white/20"
                                        )}
                                        title="Vurgulu anahtar kelimeleri gizleyip sınıfa tahmin ettirin"
                                    >
                                        <svg className="w-3.5 h-3.5 shrink-0" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.3" strokeLinecap="round" strokeLinejoin="round">
                                            {hideKeyTerms ? (
                                                <><path d="M2 12s3-7 10-7 10 7 10 7-3 7-10 7-10-7-10-7Z"/><circle cx="12" cy="12" r="3"/></>
                                            ) : (
                                                <><path d="M9.88 9.88a3 3 0 1 0 4.24 4.24"/><path d="M10.73 5.08A10.43 10.43 0 0 1 12 5c7 0 10 7 10 7a13.16 13.16 0 0 1-1.67 2.68"/><path d="M6.61 6.61A13.526 13.526 0 0 0 2 12s3 7 10 7a9.74 9.74 0 0 0 5.39-1.61"/><line x1="2" x2="22" y1="2" y2="22"/></>
                                            )}
                                        </svg>
                                        <span className="sm:hidden">{hideKeyTerms ? "Kelimeleri Göster" : "Kelimeleri Gizle"}</span>
                                        <span className="hidden sm:inline">{hideKeyTerms ? "Kelimeleri Göster" : "Anahtar Kelimeleri Gizle"}</span>
                                    </button>
                                )}

                                {sentences.length > 1 && (
                                    <div className="hidden sm:flex flex-col items-end">
                                        <span className={cn(
                                            "px-3 py-1 rounded-full text-xs font-black shadow-sm flex items-center gap-1.5",
                                            isSketchnote
                                                ? "bg-[#fefce8] text-[#854d0e] border-[2px] border-[#eab308] shadow-[2px_2px_0_#eab308] font-['Patrick_Hand',cursive] text-sm font-bold"
                                                : isLightBoard 
                                                    ? "bg-indigo-100 text-indigo-800 border border-indigo-200" 
                                                    : "bg-indigo-500/25 text-indigo-200 border border-indigo-400/30 shadow-indigo-950/50"
                                        )}>
                                            <Target className="w-3.5 h-3.5" />
                                            <span>{visibleSentences.length} / {sentences.length} Cümle</span>
                                        </span>
                                        <div className={cn(
                                            "w-28 sm:w-32 h-1.5 rounded-full mt-1.5 overflow-hidden",
                                            isSketchnote ? "bg-slate-200" : isLightBoard ? "bg-indigo-100" : "bg-white/10"
                                        )}>
                                            <div 
                                                className="h-full bg-gradient-to-r from-indigo-500 to-pink-500 transition-all duration-300 rounded-full"
                                                style={{ width: `${(visibleSentences.length / sentences.length) * 100}%` }}
                                            />
                                        </div>
                                    </div>
                                )}
                            </div>
                        </div>
                    </div>
                );
            })()}
              
            {/* GÖRSEL TAM EKRAN LIGHTBOX */}
            {zoomedVisualUrl && (
                <div
                    className="fixed inset-0 z-[220] bg-slate-950/90 backdrop-blur-xl flex items-center justify-center p-4 sm:p-8"
                    onClick={() => setZoomedVisualUrl(null)}
                >
                    <button
                        type="button"
                        onClick={() => setZoomedVisualUrl(null)}
                        className="absolute top-4 right-4 w-11 h-11 rounded-full bg-white/15 hover:bg-white/25 text-white flex items-center justify-center cursor-pointer"
                        title="Kapat"
                    >
                        <X className="w-6 h-6" />
                    </button>
                    <img
                        src={zoomedVisualUrl}
                        alt={step.title || 'Konu Görseli'}
                        className="max-w-full max-h-[88vh] rounded-3xl shadow-2xl object-contain border-2 border-white/20"
                        onClick={(e) => e.stopPropagation()}
                    />
                </div>
            )}

            {/* ══ EĞER ADIMDA GÖRSEL(LER) VARSA: TAM SAHNE GÖRSEL ÜSTÜ SUNUM VEYA YAN YANA DÜZEN ══ */}
            {(() => {
                const stepImages: string[] = Array.isArray((step as any).images)
                    ? (step as any).images.filter((u: any) => typeof u === 'string' && u.trim().length > 0)
                    : [];
                const fallbackImage = typeof (step as any).imageUrl === 'string' ? (step as any).imageUrl.trim() : '';
                const hasStepVisuals = (stepImages.length > 0 || Boolean(fallbackImage)) && visibleSentences.length > 0;

                if (!hasStepVisuals) return null;

                const activeSentence = visibleSentences[activeIndex] ?? visibleSentences[0];
                const activeImageUrl = stepImages[activeIndex] || stepImages[stepImages.length - 1] || fallbackImage;
                const isImageRight = (step as any).imagePosition === 'right';
                const isMasked = hideKeyTerms && !revealedKeywords[activeIndex] && /<(strong|b|mark)\b/i.test(activeSentence);
                const isQuote = isQuoteOrRuleHtml(activeSentence);
                const totalVisualCount = Math.max(stepImages.length || 1, sentences.length);

                // 1) TAM SAHNE: BÜYÜK GÖRSEL ARKA PLANDA + ORTADA OKUNAKLI YAZI
                if (visualViewMode !== 'split') {
                    return (
                        <div className={cn(
                            "relative w-full h-full flex-1 min-h-0 flex flex-col justify-between overflow-hidden select-none bg-slate-950",
                            isTeacher ? "rounded-none pb-20 sm:pb-24" : "rounded-3xl min-h-[65vh] pb-4 border border-white/15 shadow-2xl"
                        )}>
                            {/* Arka Plan Tam Ekran Görsel */}
                            <motion.img
                                key={activeImageUrl}
                                src={activeImageUrl}
                                alt={`${step.title} - Görsel ${activeIndex + 1}`}
                                initial={animationSpeed !== 'off' ? { opacity: 0.4, scale: 1.03 } : false}
                                animate={{ opacity: 1, scale: 1 }}
                                transition={{ duration: 0.3 }}
                                className="absolute inset-0 w-full h-full object-cover"
                            />
                            {/* Okunaklılık için yalnızca metnin olduğu kenarda yumuşak gradyan (görselin tamamı keskin kalır) */}
                            <div
                                className={cn(
                                    "absolute inset-0 pointer-events-none transition-opacity duration-300",
                                    visualViewMode === 'image-only'
                                        ? "bg-gradient-to-b from-slate-950/35 via-transparent to-transparent"
                                        : overlayTextPos === 'top'
                                            ? "bg-gradient-to-b from-slate-950/90 via-slate-950/45 via-35% to-transparent"
                                            : "bg-gradient-to-t from-slate-950/92 via-slate-950/55 via-38% to-transparent"
                                )}
                            />

                            {/* Üst Yüzen Başlık & Görünüm Seçici */}
                            <div className="relative z-20 flex flex-wrap items-center justify-between gap-2 px-4 sm:px-6 pt-3 sm:pt-4">
                                <div className="flex items-center gap-2 min-w-0 px-3.5 py-1.5 rounded-full bg-slate-950/60 border border-white/20 backdrop-blur-md shadow-lg">
                                    <Sparkles className="w-4 h-4 text-amber-300 shrink-0" />
                                    <span className="text-xs sm:text-sm font-black text-white truncate max-w-[40vw] sm:max-w-md">
                                        {step.title}
                                    </span>
                                    <span className="px-2 py-0.5 rounded-full bg-white/15 text-amber-200 text-[11px] font-black shrink-0 tabular-nums">
                                        {activeIndex + 1} / {totalVisualCount}
                                    </span>
                                </div>

                                <div className="flex items-center gap-1.5 px-2 py-1 rounded-full bg-slate-950/60 border border-white/20 backdrop-blur-md shadow-lg">
                                    {visualViewMode !== 'image-only' && (
                                        <button
                                            type="button"
                                            onClick={() => setOverlayTextPos(overlayTextPos === 'bottom' ? 'top' : 'bottom')}
                                            className="h-8 px-2.5 rounded-full text-xs font-black bg-white/10 hover:bg-white/20 text-white transition-all cursor-pointer"
                                            title="Yazıyı altta veya üstte konumlandır"
                                        >
                                            {overlayTextPos === 'bottom' ? '⬆ Üste Al' : '⬇ Alta Al'}
                                        </button>
                                    )}
                                    <button
                                        type="button"
                                        onClick={() => setVisualViewMode(visualViewMode === 'image-only' ? 'overlay' : 'image-only')}
                                        className={cn(
                                            "h-8 px-3 rounded-full text-xs font-black transition-all cursor-pointer",
                                            visualViewMode === 'image-only'
                                                ? "bg-amber-400 text-slate-950"
                                                : "bg-white/10 hover:bg-white/20 text-white"
                                        )}
                                        title="Sadece görseli görmek için yazıyı gizle/göster"
                                    >
                                        {visualViewMode === 'image-only' ? '💬 Yazıyı Göster' : '👁️ Sadece Görsel'}
                                    </button>
                                    <button
                                        type="button"
                                        onClick={() => setVisualViewMode('split')}
                                        className="h-8 px-3 rounded-full text-xs font-black bg-white/10 hover:bg-white/20 text-white transition-all cursor-pointer"
                                        title="Görsel ve metni yan yana göster"
                                    >
                                        ◫ Yan Yana
                                    </button>
                                    {isTeacher && (
                                        <button
                                            type="button"
                                            onClick={(e) => handleSpeakSentence(e, activeSentence, activeIndex)}
                                            className={cn(
                                                "w-8 h-8 rounded-full flex items-center justify-center transition-all cursor-pointer",
                                                speakingIndex === activeIndex ? "bg-emerald-500 text-white" : "bg-white/10 hover:bg-white/20 text-white"
                                            )}
                                            title={speakingIndex === activeIndex ? "Durdur" : "Seslendir"}
                                        >
                                            {speakingIndex === activeIndex ? <VolumeX className="w-4 h-4" /> : <Volume2 className="w-4 h-4" />}
                                        </button>
                                    )}
                                    <button
                                        type="button"
                                        onClick={() => setZoomedVisualUrl(activeImageUrl)}
                                        className="w-8 h-8 rounded-full bg-white/10 hover:bg-white/20 text-white flex items-center justify-center cursor-pointer"
                                        title="Görseli Büyüt"
                                    >
                                        <Maximize2 className="w-4 h-4" />
                                    </button>
                                </div>
                            </div>

                            {/* Zeminsiz Doğrudan Cümle Katmanı (Görseli Kapatmaz, Alt/Üst Kenarda Net Okunur) */}
                            <div className={cn(
                                "relative z-20 flex-1 flex flex-col px-6 sm:px-14 py-2 min-h-0 pointer-events-none",
                                overlayTextPos === 'top' ? "justify-start pt-4 sm:pt-6" : "justify-end pb-2 sm:pb-3"
                            )}>
                                {visualViewMode !== 'image-only' && (
                                    <motion.div
                                        key={`hero-overlay-${activeIndex}-${overlayTextPos}`}
                                        initial={animationSpeed !== 'off' ? { opacity: 0, y: overlayTextPos === 'top' ? -10 : 12 } : false}
                                        animate={{ opacity: 1, y: 0 }}
                                        transition={{ duration: 0.22 }}
                                        className="w-full max-w-6xl mx-auto text-center flex flex-col items-center gap-2.5 pointer-events-auto"
                                    >
                                        <div
                                            style={{
                                                textShadow: '0 2px 6px rgba(0,0,0,0.95), 0 4px 20px rgba(0,0,0,0.9), 0 0 2px rgba(0,0,0,1)',
                                            }}
                                            className={cn(
                                                "visual-hero-subtitle select-text break-words [overflow-wrap:anywhere] leading-tight text-white [&_strong]:text-amber-300 [&_b]:text-amber-300 [&_mark]:text-amber-300",
                                                fontClass,
                                                fontSizeScale === 'xl' || fontSizeScale === 'huge'
                                                    ? (!isTeacher ? "text-2xl sm:text-4xl md:text-5xl font-black" : "text-4xl sm:text-5xl md:text-6xl lg:text-7xl font-black")
                                                    : fontSizeScale === 'lg'
                                                        ? (!isTeacher ? "text-xl sm:text-3xl md:text-4xl font-black" : "text-3xl sm:text-4xl md:text-5xl lg:text-6xl font-black")
                                                        : (!isTeacher ? "text-lg sm:text-2xl md:text-3xl font-bold" : "text-2xl sm:text-4xl md:text-5xl lg:text-[3.4rem] font-black"),
                                                isMasked && maskClasses
                                            )}
                                        >
                                            {renderSentenceBody({
                                                html: activeSentence,
                                                targetIdx: activeIndex,
                                                speechIdx: activeIndex,
                                                allowTypewriter: activeIndex === visibleSentences.length - 1,
                                                lightBoardMode: false,
                                            })}
                                        </div>

                                        {isMasked && (
                                            <div className="flex justify-center pt-1">
                                                <button
                                                    type="button"
                                                    onClick={() => setRevealedKeywords(prev => ({ ...prev, [activeIndex]: true }))}
                                                    className="px-3 py-1 rounded-full text-xs font-black bg-amber-400 hover:bg-amber-300 text-slate-950 shadow cursor-pointer"
                                                >
                                                    Kelimeyi Aç
                                                </button>
                                            </div>
                                        )}
                                    </motion.div>
                                )}
                            </div>
                        </div>
                    );
                }

                // 2) YAN YANA DÜZEN (İstenirse 1 tıkla geçilir)
                return (
                    <div className={cn("w-full flex-1 flex flex-col justify-center min-h-0", isTeacher ? "pb-20 sm:pb-24" : "pb-3 sm:pb-6")}>
                        {isGame3D && (
                            <div className="mb-3 flex flex-wrap items-center justify-between gap-2 px-4 py-2.5 rounded-2xl bg-slate-900/90 border border-amber-400/35 text-amber-200">
                                <h2 className="font-black text-base sm:text-xl truncate">{step.title}</h2>
                                <span className="text-xs font-black px-3 py-1 rounded-full bg-amber-400/20 border border-amber-300/40">
                                    {activeIndex + 1} / {sentences.length}
                                </span>
                            </div>
                        )}
                        <div className={cn(
                            "w-full rounded-3xl border-2 p-2.5 sm:p-4 md:p-6 shadow-2xl grid grid-cols-1 md:grid-cols-12 gap-2.5 sm:gap-4 md:gap-6 items-center",
                            isSketchnote
                                ? "bg-[#fffdf7] border-[3px] border-[#1e293b] shadow-[6px_6px_0_#1e293b] text-slate-900"
                                : isEditorialGold
                                    ? "bg-[#fffdf9]/96 border-[#c8a24a]/55 text-slate-900 shadow-[0_24px_60px_rgba(120,85,20,0.12)]"
                                    : isLightBoard
                                        ? "bg-white border-slate-200 text-slate-900 shadow-xl"
                                        : "bg-slate-900/88 border-white/15 text-white backdrop-blur-2xl"
                        )}>
                            {/* GÖRSEL PANELİ */}
                            <div className={cn(
                                "order-1 md:col-span-5 flex flex-col gap-2 min-w-0",
                                isImageRight && "md:order-2"
                            )}>
                                <div
                                    onClick={() => setZoomedVisualUrl(activeImageUrl)}
                                    className={cn(
                                        "group relative w-full aspect-[16/9] max-h-[32vh] md:aspect-[4/3] md:max-h-[54vh] rounded-xl sm:rounded-2xl overflow-hidden cursor-zoom-in border-2 shadow-lg",
                                        isSketchnote
                                            ? "border-[#1e293b] shadow-[4px_4px_0_#1e293b]"
                                            : isEditorialGold
                                                ? "border-[#c8a24a]/60"
                                                : isLightBoard
                                                    ? "border-indigo-200"
                                                    : "border-white/15"
                                    )}
                                >
                                    <motion.img
                                        key={activeImageUrl}
                                        src={activeImageUrl}
                                        alt={`${step.title} - Görsel ${activeIndex + 1}`}
                                        initial={animationSpeed !== 'off' ? { opacity: 0, scale: 1.03 } : false}
                                        animate={{ opacity: 1, scale: 1 }}
                                        transition={{ duration: 0.25 }}
                                        className="w-full h-full object-cover"
                                    />
                                    <div className="absolute top-1.5 left-1.5 sm:top-2.5 sm:left-2.5 px-1.5 py-0.5 sm:px-2.5 sm:py-1 rounded-full text-[9px] sm:text-[11px] font-black bg-slate-950/75 text-white backdrop-blur-md border border-white/20">
                                        Görsel {activeIndex + 1} / {totalVisualCount}
                                    </div>
                                    <button
                                        type="button"
                                        onClick={(e) => { e.stopPropagation(); setZoomedVisualUrl(activeImageUrl); }}
                                        className="absolute top-1.5 right-1.5 sm:top-2.5 sm:right-2.5 w-6 h-6 sm:w-8 sm:h-8 rounded-full bg-slate-950/75 hover:bg-slate-900 text-white flex items-center justify-center border border-white/20 opacity-85 group-hover:opacity-100 transition-opacity cursor-pointer"
                                        title="Görseli Büyüt"
                                    >
                                        <Maximize2 className="w-3 h-3 sm:w-4 sm:h-4" />
                                    </button>
                                </div>
                            </div>

                            {/* KONU CÜMLESİ PANELİ */}
                            <div className={cn(
                                "order-2 md:col-span-7 flex flex-col justify-between gap-2 sm:gap-4 min-w-0 h-full",
                                isImageRight && "md:order-1"
                            )}>
                                <div className="flex flex-wrap items-center justify-between gap-1.5 sm:gap-2">
                                    <span className={cn(
                                        "px-2 py-0.5 sm:px-3 sm:py-1 rounded-full text-[9px] sm:text-xs leading-none font-black uppercase tracking-wide sm:tracking-wider border",
                                        isEditorialGold
                                            ? "bg-[#0f5132] text-amber-100 border-[#c8a24a]"
                                            : isSketchnote
                                                ? "bg-[#fef08a] text-[#854d0e] border-[#1e293b]"
                                                : isLightBoard
                                                    ? "bg-indigo-600 text-white border-indigo-500"
                                                    : "bg-indigo-500/25 text-indigo-200 border-indigo-400/40"
                                    )}>
                                        {isQuote ? '✦ Ayet / Hadis / İlke' : `Madde ${activeIndex + 1} / ${sentences.length}`}
                                    </span>

                                    <div className="flex items-center gap-1 sm:gap-1.5">
                                        <button
                                            type="button"
                                            onClick={() => setVisualViewMode('overlay')}
                                            className={cn(
                                                "px-1.5 py-1 sm:px-2.5 rounded-lg sm:rounded-xl text-[10px] sm:text-xs font-black border cursor-pointer",
                                                (isLightBoard || isSketchnote || isEditorialGold) ? "bg-indigo-50 hover:bg-indigo-100 text-indigo-800 border-indigo-200" : "bg-white/10 hover:bg-white/20 text-white border-white/15"
                                            )}
                                            title="Tam Sahne (Görsel Üzerinde Yazı)"
                                        >
                                            🖼️ <span className="hidden sm:inline">Tam Sahne</span>
                                        </button>
                                        {isMasked && (
                                            <button
                                                type="button"
                                                onClick={() => setRevealedKeywords(prev => ({ ...prev, [activeIndex]: true }))}
                                                className="px-2 py-1 rounded-lg sm:rounded-xl text-[10px] sm:text-xs font-black bg-amber-400 hover:bg-amber-300 text-slate-950 cursor-pointer"
                                            >
                                                Kelimeyi Aç
                                            </button>
                                        )}
                                        {isTeacher && (
                                            <button
                                                type="button"
                                                onClick={(e) => handleSpeakSentence(e, activeSentence, activeIndex)}
                                                className={cn(
                                                    "w-7 h-7 sm:w-9 sm:h-9 rounded-lg sm:rounded-xl border flex items-center justify-center transition-all cursor-pointer",
                                                    speakingIndex === activeIndex
                                                        ? "bg-emerald-500 text-white border-emerald-400"
                                                        : (isLightBoard || isSketchnote)
                                                            ? "bg-slate-100 hover:bg-slate-200 text-slate-800 border-slate-200"
                                                            : "bg-white/10 hover:bg-white/20 text-white border-white/15"
                                                )}
                                                title={speakingIndex === activeIndex ? "Durdur" : "Seslendir"}
                                            >
                                                {speakingIndex === activeIndex ? <VolumeX className="w-3.5 h-3.5 sm:w-4 sm:h-4" /> : <Volume2 className="w-3.5 h-3.5 sm:w-4 sm:h-4" />}
                                            </button>
                                        )}
                                    </div>
                                </div>

                                {/* Ana Konu Cümlesi */}
                                <motion.div
                                    key={`split-text-${activeIndex}`}
                                    initial={animationSpeed !== 'off' ? { opacity: 0, x: 10 } : false}
                                    animate={{ opacity: 1, x: 0 }}
                                    transition={{ duration: 0.22 }}
                                    className={cn(
                                        "my-auto select-text break-words [overflow-wrap:anywhere] leading-snug",
                                        fontClass,
                                        fontSizeScale === 'xl' || fontSizeScale === 'huge'
                                            ? (!isTeacher ? "text-xl sm:text-4xl md:text-5xl font-black" : "text-2xl sm:text-4xl md:text-6xl font-black")
                                            : fontSizeScale === 'lg'
                                                ? (!isTeacher ? "text-lg sm:text-3xl md:text-4xl font-black" : "text-xl sm:text-3xl md:text-5xl font-black")
                                                : (!isTeacher ? "text-base sm:text-2xl md:text-3xl font-bold" : "text-lg sm:text-2xl md:text-4xl font-black"),
                                        isSketchnote
                                            ? "text-[#1e293b] [&_strong]:bg-[#fef08a] [&_strong]:text-[#854d0e] [&_strong]:px-1.5 [&_strong]:rounded"
                                            : (isEditorialGold || isLightBoard)
                                                ? "text-slate-900"
                                                : "text-white [&_strong]:text-amber-300",
                                        isMasked && maskClasses
                                    )}
                                >
                                    {renderSentenceBody({
                                        html: activeSentence,
                                        targetIdx: activeIndex,
                                        speechIdx: activeIndex,
                                        allowTypewriter: activeIndex === visibleSentences.length - 1,
                                        lightBoardMode: isSketchnote || isLightBoard,
                                    })}
                                </motion.div>

                                {/* Alt Slayt Geçiş & Madde Sekmeleri */}
                                {visibleSentences.length > 1 && (
                                    <div className={cn(
                                        "pt-2 sm:pt-3 border-t flex flex-wrap sm:flex-nowrap items-center justify-between gap-1.5 sm:gap-2",
                                        (isLightBoard || isSketchnote || isEditorialGold) ? "border-slate-200" : "border-white/10"
                                    )}>
                                        <button
                                            type="button"
                                            onClick={() => setManualFocusIndex(Math.max(0, activeIndex - 1))}
                                            disabled={activeIndex === 0}
                                            className={cn(
                                                "h-8 sm:h-9 px-2 sm:px-3 rounded-lg sm:rounded-xl border text-[10px] sm:text-xs font-black flex items-center gap-1 cursor-pointer disabled:opacity-30 disabled:cursor-not-allowed",
                                                (isLightBoard || isSketchnote || isEditorialGold) ? "bg-slate-100 hover:bg-slate-200 border-slate-300 text-slate-800" : "bg-white/10 hover:bg-white/20 border-white/15 text-white"
                                            )}
                                        >
                                            <ChevronLeft className="w-3.5 h-3.5 sm:w-4 sm:h-4" />
                                            <span className="hidden sm:inline">Önceki</span>
                                        </button>
                                        <div className="flex flex-wrap items-center justify-center gap-1 sm:gap-1.5">
                                            {visibleSentences.map((_, idx) => (
                                                <button
                                                    key={idx}
                                                    type="button"
                                                    onClick={() => setManualFocusIndex(idx)}
                                                    className={cn(
                                                        "h-6 min-w-6 px-1.5 sm:h-7 sm:min-w-7 sm:px-2 rounded-md sm:rounded-lg text-[10px] sm:text-xs font-black border transition-all cursor-pointer",
                                                        idx === activeIndex
                                                            ? (isEditorialGold ? "bg-[#0f5132] text-amber-100 border-[#c8a24a]" : "bg-indigo-600 text-white border-indigo-400")
                                                            : ((isLightBoard || isSketchnote || isEditorialGold) ? "bg-slate-100 text-slate-600 border-slate-200" : "bg-white/10 text-slate-300 border-white/15")
                                                    )}
                                                >
                                                    {idx + 1}
                                                </button>
                                            ))}
                                        </div>
                                        <button
                                            type="button"
                                            onClick={() => setManualFocusIndex(Math.min(visibleSentences.length - 1, activeIndex + 1))}
                                            disabled={activeIndex >= visibleSentences.length - 1}
                                            className={cn(
                                                "h-8 sm:h-9 px-2 sm:px-3 rounded-lg sm:rounded-xl border text-[10px] sm:text-xs font-black flex items-center gap-1 cursor-pointer disabled:opacity-30 disabled:cursor-not-allowed",
                                                (isLightBoard || isSketchnote || isEditorialGold) ? "bg-slate-100 hover:bg-slate-200 border-slate-300 text-slate-800" : "bg-white/10 hover:bg-white/20 border-white/15 text-white"
                                            )}
                                        >
                                            <span className="hidden sm:inline">Sonraki</span>
                                            <ChevronRight className="w-3.5 h-3.5 sm:w-4 sm:h-4" />
                                        </button>
                                    </div>
                                )}
                            </div>
                        </div>
                    </div>
                );
            })()}

            {/* ══ 3D OYUN MODU: SABİT ZEMİN PANOSU (KARTSIZ, YAZILAR SABİT ZEMİN ÜZERİNE GELİR) ══ */}
            {!(Array.isArray((step as any).images) && (step as any).images.some(Boolean)) && !(typeof (step as any).imageUrl === 'string' && (step as any).imageUrl.trim()) && (isGame3D ? (
                <div className="w-full flex-1 h-full flex flex-col items-center justify-center py-2 px-1 sm:px-3">
                    {/* SABİT BOYUTLU GENİŞ ZEMİN (EKRANI KAPLAR, YAZILAR GELDİKÇE BOYUT ATLAMAZ) */}
                    <div 
                        className="w-full max-w-[97vw] xl:max-w-[1750px] 2xl:max-w-[1850px] h-[78vh] md:h-[82vh] max-h-[920px] flex flex-col mx-auto rounded-3xl md:rounded-[2.5rem] border-3 sm:border-4 border-amber-400/80 border-b-[8px] md:border-b-[10px] border-b-amber-800 p-4 sm:p-6 md:p-8 shadow-2xl relative select-none overflow-hidden"
                        style={{
                            background: 'linear-gradient(180deg, rgba(15, 23, 42, 0.94) 0%, rgba(10, 15, 30, 0.97) 60%, rgba(5, 8, 20, 0.99) 100%)',
                            boxShadow: '0 20px 60px rgba(0,0,0,0.9), inset 0 2px 4px rgba(255,255,255,0.25), 0 0 35px rgba(245, 158, 11, 0.25)',
                        }}
                    >
                        {/* Üst Işık Yansıması */}
                        <div className="absolute top-0 left-0 right-0 h-8 bg-gradient-to-b from-white/10 to-transparent pointer-events-none rounded-t-3xl" />

                        {/* İslami Geometrik Arka Plan Deseni */}
                        <div 
                            className="absolute inset-0 opacity-[0.05] pointer-events-none"
                            style={{
                                backgroundImage: `radial-gradient(circle at 50% 50%, rgba(255,255,255,0.4) 1px, transparent 1px),
                                                  linear-gradient(45deg, rgba(255,255,255,0.15) 25%, transparent 25%, transparent 75%, rgba(255,255,255,0.15) 75%)`,
                                backgroundSize: '28px 28px',
                            }}
                        />

                        {/* Köşe Altın Vida Detayları */}
                        <div className="absolute top-3 left-4 w-2.5 h-2.5 rounded-full bg-amber-400 border border-amber-950 shadow-inner opacity-80" />
                        <div className="absolute top-3 right-4 w-2.5 h-2.5 rounded-full bg-amber-400 border border-amber-950 shadow-inner opacity-80" />
                        <div className="absolute bottom-3 left-4 w-2.5 h-2.5 rounded-full bg-amber-400 border border-amber-950 shadow-inner opacity-80" />
                        <div className="absolute bottom-3 right-4 w-2.5 h-2.5 rounded-full bg-amber-400 border border-amber-950 shadow-inner opacity-80" />

                        {/* Üst Kontrol Şeridi (Başlık + Tek Kart Sekmeleri + Aktif Hatırlama + Sayaç) */}
                        <div className="relative z-10 flex flex-wrap items-center justify-between gap-2 pb-3 mb-3 border-b border-amber-400/20 shrink-0">
                            <h2 className="text-base sm:text-xl font-black text-amber-200 truncate">
                                {step.title}
                            </h2>
                            <div className="flex flex-wrap items-center gap-2">
                                {isSingleCardMode && visibleSentences.length > 1 && (
                                    <div className="flex items-center gap-1">
                                        {visibleSentences.map((_, idx) => (
                                            <button
                                                key={idx}
                                                type="button"
                                                onClick={() => setManualFocusIndex(idx)}
                                                className={cn(
                                                    "h-9 w-9 sm:h-7 sm:w-7 rounded-lg font-black text-xs border transition-all cursor-pointer",
                                                    activeIndex === idx
                                                        ? "bg-amber-400 text-amber-950 border-amber-200"
                                                        : "bg-white/10 text-white/75 border-white/15 hover:bg-white/20"
                                                )}
                                            >
                                                {idx + 1}
                                            </button>
                                        ))}
                                    </div>
                                )}
                                {visibleSentences.length >= 1 && visibleSentences.length <= 6 && (
                                    <button
                                        type="button"
                                        onClick={() => setGame3DView(prev => prev === 'board' ? 'portal' : 'board')}
                                        className={cn(
                                            "min-h-9 sm:min-h-0 px-2 sm:px-3 py-1 rounded-lg sm:rounded-xl text-[11px] sm:text-xs font-black border transition-all cursor-pointer flex items-center gap-1",
                                            game3DView === 'portal'
                                                ? "bg-amber-400 text-amber-950 border-amber-200 shadow"
                                                : (isLightBoard || isSketchnote)
                                                    ? "bg-indigo-50 hover:bg-indigo-100 text-indigo-800 border-indigo-200"
                                                    : "bg-white/10 hover:bg-white/20 text-amber-100 border-white/20"
                                        )}
                                        title="3D Portal Kartları ile Sabit Pano arasında geçiş yap"
                                    >
                                        <LayoutGrid className="w-3.5 h-3.5" />
                                        <span>{game3DView === 'portal' ? 'Pano Görünümü' : 'Portal Kartları'}</span>
                                    </button>
                                )}
                                {hasKeyTerms && (
                                    <button
                                        type="button"
                                        onClick={() => {
                                            setHideKeyTerms(prev => !prev);
                                            setRevealedKeywords({});
                                        }}
                                        className={cn(
                                            "min-h-9 sm:min-h-0 px-3 py-1 rounded-xl text-xs font-black border transition-all cursor-pointer",
                                            hideKeyTerms
                                                ? "bg-amber-400 text-amber-950 border-amber-200 shadow"
                                                : "bg-white/10 hover:bg-white/20 text-amber-100 border-white/20"
                                        )}
                                    >
                                        {hideKeyTerms ? "Kelimeleri Göster" : "Anahtar Kelimeleri Gizle"}
                                    </button>
                                )}
                                <span className="px-3 py-1 rounded-xl text-xs font-black bg-amber-400/20 text-amber-200 border border-amber-300/35">
                                    {visibleSentences.length} / {sentences.length}
                                </span>
                            </div>
                        </div>

                        {/* YAZILAR BU SABİT ZEMİN ÜZERİNE TEK TEK GELİR VEYA 3D PORTAL KARTLARI AÇILIR */}
                        {game3DView === 'portal' && visibleSentences.length <= 6 ? (
                            <div className="relative z-10 flex-1 overflow-y-auto custom-scroll py-2">
                                <PresentationQuestStage
                                    items={visibleSentences.map((s, idx) => ({
                                        title: `Bilgi ${idx + 1}`,
                                        text: s,
                                    }))}
                                    revealedCount={visibleSentences.length}
                                    onItemClick={(idx) => setManualFocusIndex(idx)}
                                    onSpeakItem={isTeacher ? (e, txt, idx) => handleSpeakSentence(e, txt, idx) : undefined}
                                    speakingIndex={isTeacher ? speakingIndex : null}
                                    fontSizeScale={fontSizeScale}
                                />
                            </div>
                        ) : (
                        <div className="relative z-10 flex-1 overflow-y-auto custom-scroll pr-1.5 flex flex-col gap-3.5 sm:gap-4.5 md:gap-5 justify-start">
                            {visibleSentences.map((sentence, index) => {
                                if (isSingleCardMode && index !== activeIndex) return null;
                                const isHero = index === activeIndex;
                                const isSentenceMasked = hideKeyTerms && !revealedKeywords[index] && /<(strong|b|mark)\b/i.test(sentence);
                                return (
                                    <motion.div
                                        key={index}
                                        ref={isHero ? scrollRef : null}
                                        initial={{ opacity: 0, y: 16, scale: 0.98 }}
                                        animate={{ opacity: 1, y: 0, scale: 1 }}
                                        transition={{ duration: 0.35, ease: "easeOut" }}
                                        onClick={() => setManualFocusIndex(index)}
                                        className={cn(
                                            "flex items-start gap-3.5 sm:gap-4 p-2.5 sm:p-3 rounded-2xl transition-all duration-200 cursor-pointer",
                                            isHero ? "bg-white/10 ring-2 ring-amber-400/50 shadow-md" : "hover:bg-white/5",
                                            isSingleCardMode && "my-auto p-5 sm:p-8"
                                        )}
                                    >
                                        {/* Sıra Numarası Rozeti */}
                                        <div 
                                            className="w-10 h-10 sm:w-12 sm:h-12 rounded-xl sm:rounded-2xl flex items-center justify-center shrink-0 border-2 border-amber-300 shadow-md mt-0.5"
                                            style={{
                                                background: 'linear-gradient(180deg, #fef08a 0%, #f59e0b 60%, #d97706 100%)',
                                                boxShadow: '0 3px 10px rgba(245, 158, 11, 0.45)',
                                            }}
                                        >
                                            <span className="text-base sm:text-lg font-black text-amber-950 font-mono">
                                                {index + 1}
                                            </span>
                                        </div>

                                        {/* Cümle Metni */}
                                        <div className="flex-1 min-w-0">
                                            <div className={cn(
                                                "font-extrabold leading-snug tracking-normal text-slate-100 drop-shadow-[0_2px_4px_rgba(0,0,0,0.85)] select-text [&_strong]:text-amber-300 [&_b]:text-amber-300 [&_mark]:bg-amber-300 [&_mark]:text-slate-950 [&_mark]:px-1 [&_mark]:rounded",
                                                isSentenceMasked && maskClasses,
                                                fontSizeScale === 'huge' ? "text-3xl sm:text-4xl md:text-5xl lg:text-6xl" :
                                                fontSizeScale === 'xl' ? "text-2xl sm:text-3xl md:text-4xl lg:text-5xl" :
                                                fontSizeScale === 'xs' ? "text-lg sm:text-xl md:text-2xl" :
                                                "text-xl sm:text-2xl md:text-3xl lg:text-[2.2rem]"
                                            )}>
                                                {renderSentenceBody({
                                                    html: sentence,
                                                    targetIdx: index,
                                                    speechIdx: index,
                                                    allowTypewriter: index === visibleSentences.length - 1 && !isSingleCardMode,
                                                    lightBoardMode: false,
                                                })}
                                            </div>
                                            {isSentenceMasked && (
                                                <button
                                                    type="button"
                                                    onClick={(e) => {
                                                        e.stopPropagation();
                                                        setRevealedKeywords(prev => ({ ...prev, [index]: true }));
                                                    }}
                                                    className="mt-2 min-h-9 sm:min-h-0 px-3 py-1 rounded-lg text-xs font-black bg-amber-400 hover:bg-amber-300 text-slate-950 shadow cursor-pointer"
                                                >
                                                    Kelimeyi Aç
                                                </button>
                                            )}
                                        </div>

                                        {/* Sesli Okuma Butonu */}
                                        {isTeacher && (
                                            <button
                                                type="button"
                                                onClick={(e) => {
                                                    e.stopPropagation();
                                                    handleSpeakSentence(e, sentence, index);
                                                }}
                                                className={cn(
                                                    "w-10 h-10 sm:w-11 sm:h-11 rounded-xl flex items-center justify-center transition-all cursor-pointer shrink-0 mt-0.5 border",
                                                    speakingIndex === index
                                                        ? "bg-amber-400 text-amber-950 border-amber-300 shadow-md ring-2 ring-amber-200"
                                                        : "bg-white/10 hover:bg-white/20 text-white/75 hover:text-white border-white/20"
                                                )}
                                                title={speakingIndex === index ? "Durdur" : "Seslendir"}
                                            >
                                                {speakingIndex === index ? <VolumeX size={18} /> : <Volume2 size={18} />}
                                            </button>
                                        )}
                                    </motion.div>
                                );
                            })}
                        </div>
                        )}
                    </div>
                </div>
            ) : (() => {
                const effectiveLayout: 'spotlight' | 'bento' | 'list' =
                    isSingleCardMode || layoutMode === 'spotlight'
                        ? 'spotlight'
                        : layoutMode === 'bento'
                            ? 'bento'
                            : layoutMode === 'list'
                                ? 'list'
                                : (isTeacher &&
                                   visibleSentences.length >= 2 &&
                                   visibleSentences.length <= 6 &&
                                   visibleSentences.every(s => s.replace(/<[^>]*>/g, '').trim().length <= 220))
                                    ? 'bento'
                                    : 'list';

                const isOddBentoTopFull = effectiveLayout === 'bento' && visibleSentences.length % 2 === 1;

                /* ══ DİĞER TEMALAR İÇİN ZENGİN MİZANPAJ: SAHNE ODAĞI / BENTO / LİSTE / ALINTI ══ */
                return (
                <div className={cn(
                    "relative w-full flex flex-col items-center", 
                    isTeacher ? "pb-16 mt-1" : "pb-8 mt-1"
                )}>
                {visibleSentences.length === 0 ? (
                    <div className={cn(
                        "w-full max-w-lg mx-auto p-8 text-center rounded-3xl border shadow-xl",
                        (isSketchnote || isLightBoard)
                            ? "bg-white border-slate-200 text-slate-700"
                            : "bg-slate-900/60 border-white/10 text-slate-300 backdrop-blur-xl"
                    )}>
                        <Sparkles className="w-10 h-10 text-indigo-400 mx-auto mb-3" />
                        <p className={cn("text-base font-bold", (isSketchnote || isLightBoard) ? "text-slate-900" : "text-white")}>{step.title || 'İçerik'}</p>
                        <p className="text-xs opacity-75 mt-1">Bu adımda henüz gösterilecek cümle bulunmuyor.</p>
                    </div>
                ) : effectiveLayout === 'spotlight' ? (() => {
                    const spotSentence = visibleSentences[activeIndex] ?? visibleSentences[0];
                    const isSpotQuote = isQuoteOrRuleHtml(spotSentence);
                    const isSpotMasked = hideKeyTerms && !revealedKeywords[activeIndex] && /<(strong|b|mark)\b/i.test(spotSentence);
                    return (
                        <div className="w-full max-w-5xl mx-auto flex flex-col items-center gap-4 py-2 sm:py-4">
                            <motion.div
                                key={`spot-${activeIndex}`}
                                initial={animationSpeed !== 'off' ? { opacity: 0, scale: 0.96, y: 12 } : false}
                                animate={{ opacity: 1, scale: 1, y: 0 }}
                                transition={{ duration: 0.28, ease: [0.22, 1, 0.36, 1] }}
                                className={cn(
                                    "relative w-full min-h-[42vh] sm:min-h-[48vh] rounded-[2rem] border p-6 sm:p-10 md:p-14 flex flex-col justify-between overflow-hidden shadow-2xl",
                                    isEditorialGold
                                        ? "bg-[#fffdf9]/95 border-[#c8a24a]/55 text-slate-900 shadow-[0_28px_70px_rgba(120,85,20,0.14)]"
                                        : isSketchnote
                                            ? "bg-[#fffdf7] border-[3.5px] border-[#1e293b] text-slate-900 shadow-[8px_8px_0_#1e293b]"
                                            : isLightBoard
                                                ? "bg-white border-indigo-200 text-slate-900 shadow-2xl"
                                                : "bg-slate-900/90 border-white/15 text-white backdrop-blur-2xl shadow-[0_25px_70px_rgba(0,0,0,0.7)]"
                                )}
                            >
                                {/* Ambient top hairline */}
                                <div
                                    className={cn(
                                        "absolute top-0 left-8 right-8 h-1 rounded-full",
                                        isEditorialGold
                                            ? "bg-gradient-to-r from-transparent via-[#c89a38] to-transparent"
                                            : "bg-gradient-to-r from-transparent via-indigo-400 to-transparent"
                                    )}
                                />

                                {/* Top Metadata Bar */}
                                <div className="flex items-center justify-between gap-2 z-10">
                                    <div className="flex items-center gap-2">
                                        <span className={cn(
                                            "px-3.5 py-1 rounded-full text-xs font-black uppercase tracking-wider border",
                                            isEditorialGold
                                                ? "bg-[#0f5132] text-amber-100 border-[#c8a24a]"
                                                : isSketchnote
                                                    ? "bg-[#fef08a] text-[#854d0e] border-[#1e293b]"
                                                    : isLightBoard
                                                        ? "bg-indigo-600 text-white border-indigo-500"
                                                        : "bg-indigo-500/25 text-indigo-200 border-indigo-400/40"
                                        )}>
                                            {isSpotQuote ? '✦ Hikmet & Kaynak Alıntı' : `Sahne Odağı • ${activeIndex + 1} / ${visibleSentences.length}`}
                                        </span>
                                    </div>

                                    <div className="flex items-center gap-1.5">
                                        {isSpotMasked && (
                                            <button
                                                type="button"
                                                onClick={() => setRevealedKeywords(prev => ({ ...prev, [activeIndex]: true }))}
                                                className="min-h-9 sm:min-h-0 px-3 py-1 rounded-xl text-xs font-black bg-amber-400 hover:bg-amber-300 text-slate-950 shadow-xs cursor-pointer"
                                            >
                                                Kelimeyi Aç
                                            </button>
                                        )}
                                        {isTeacher && (
                                            <button
                                                type="button"
                                                onClick={(e) => handleSpeakSentence(e, spotSentence, activeIndex)}
                                                className={cn(
                                                    "w-9 h-9 rounded-xl border flex items-center justify-center transition-all cursor-pointer",
                                                    speakingIndex === activeIndex
                                                        ? "bg-emerald-500 text-white border-emerald-400"
                                                        : isLightBoard
                                                            ? "bg-slate-100 hover:bg-slate-200 text-slate-800 border-slate-200"
                                                            : "bg-white/10 hover:bg-white/20 text-white border-white/15"
                                                )}
                                                title={speakingIndex === activeIndex ? "Durdur" : "Seslendir"}
                                            >
                                                {speakingIndex === activeIndex ? <VolumeX className="w-4 h-4" /> : <Volume2 className="w-4 h-4" />}
                                            </button>
                                        )}
                                        <button
                                            type="button"
                                            onClick={() => {
                                                setModalSentence(spotSentence);
                                                setIsModalOpen(true);
                                            }}
                                            className={cn(
                                                "w-9 h-9 rounded-xl border flex items-center justify-center transition-all cursor-pointer",
                                                isLightBoard
                                                    ? "bg-slate-100 hover:bg-slate-200 text-slate-800 border-slate-200"
                                                    : "bg-white/10 hover:bg-white/20 text-white border-white/15"
                                            )}
                                            title="Tam Ekran Sahneye Al"
                                        >
                                            <Maximize2 className="w-4 h-4" />
                                        </button>
                                    </div>
                                </div>

                                {/* Center Hero Statement */}
                                <div className="flex-1 flex items-center justify-center gap-3 sm:gap-6 py-6 sm:py-10">
                                    {visibleSentences.length > 1 && (
                                        <button
                                            type="button"
                                            onClick={() => setManualFocusIndex(Math.max(0, activeIndex - 1))}
                                            disabled={activeIndex === 0}
                                            className={cn(
                                                "w-10 h-10 sm:w-12 sm:h-12 rounded-full border flex items-center justify-center transition-all shrink-0 cursor-pointer disabled:opacity-25 disabled:cursor-not-allowed",
                                                isLightBoard ? "bg-slate-100 hover:bg-slate-200 border-slate-300 text-slate-800" : "bg-white/10 hover:bg-white/20 border-white/20 text-white"
                                            )}
                                            title="Önceki Madde"
                                        >
                                            <ChevronLeft className="w-5 h-5" />
                                        </button>
                                    )}

                                    <div className={cn(
                                        "flex-1 min-w-0 text-center select-text max-w-3xl mx-auto break-words [overflow-wrap:anywhere]",
                                        fontClass,
                                        isSpotQuote && isEditorialGold && "editorial-heading italic",
                                        fontSizeScale === 'xl' || fontSizeScale === 'huge'
                                            ? (!isTeacher ? "text-xl sm:text-3xl md:text-4xl leading-snug font-black" : "text-3xl sm:text-5xl md:text-6xl leading-tight font-black")
                                            : fontSizeScale === 'lg'
                                                ? (!isTeacher ? "text-lg sm:text-2xl md:text-3xl leading-snug font-black" : "text-2xl sm:text-4xl md:text-5xl leading-snug font-black")
                                                : (!isTeacher ? "text-base sm:text-xl md:text-2xl leading-snug font-black" : "text-2xl sm:text-3xl md:text-4xl leading-snug font-black"),
                                        isSpotMasked && maskClasses
                                    )}>
                                        {isSpotQuote && (
                                            <QuoteIcon className={cn("w-8 h-8 mx-auto mb-3 opacity-50", isEditorialGold ? "text-[#b8892c]" : "text-indigo-400")} />
                                        )}
                                        {renderSentenceBody({
                                            html: spotSentence,
                                            targetIdx: activeIndex,
                                            speechIdx: activeIndex,
                                            allowTypewriter: activeIndex === visibleSentences.length - 1,
                                            lightBoardMode: isLightBoard,
                                        })}
                                    </div>

                                    {visibleSentences.length > 1 && (
                                        <button
                                            type="button"
                                            onClick={() => setManualFocusIndex(Math.min(visibleSentences.length - 1, activeIndex + 1))}
                                            disabled={activeIndex >= visibleSentences.length - 1}
                                            className={cn(
                                                "w-10 h-10 sm:w-12 sm:h-12 rounded-full border flex items-center justify-center transition-all shrink-0 cursor-pointer disabled:opacity-25 disabled:cursor-not-allowed",
                                                isLightBoard ? "bg-slate-100 hover:bg-slate-200 border-slate-300 text-slate-800" : "bg-white/10 hover:bg-white/20 border-white/20 text-white"
                                            )}
                                            title="Sonraki Madde"
                                        >
                                            <ChevronRight className="w-5 h-5" />
                                        </button>
                                    )}
                                </div>

                                {/* Bottom Step Pips */}
                                {visibleSentences.length > 1 && (
                                    <div className="flex flex-wrap items-center justify-center gap-1.5 pt-2">
                                        {visibleSentences.map((_, idx) => (
                                            <button
                                                key={idx}
                                                type="button"
                                                onClick={() => setManualFocusIndex(idx)}
                                                className={cn(
                                                    "h-2.5 rounded-full transition-all duration-300 cursor-pointer",
                                                    idx === activeIndex
                                                        ? (isEditorialGold ? "w-8 bg-[#0f5132]" : isSketchnote ? "w-8 bg-[#ca8a04]" : "w-8 bg-indigo-500")
                                                        : (isLightBoard ? "w-2.5 bg-slate-300 hover:bg-slate-400" : "w-2.5 bg-white/25 hover:bg-white/40")
                                                )}
                                                title={`Madde #${idx + 1}`}
                                            />
                                        ))}
                                    </div>
                                )}
                            </motion.div>
                        </div>
                    );
                })() : (
                <div className={cn(
                    "w-full transition-all duration-300 max-w-full",
                    effectiveLayout === 'bento'
                        ? "grid grid-cols-1 md:grid-cols-2 gap-3.5 sm:gap-4.5 items-stretch"
                        : "flex flex-col gap-2.5 sm:gap-3 md:gap-3.5"
                )}>
                    {visibleSentences.map((sentence, index) => {
                        const style = styles[index % styles.length]; 
                        const sketchnoteItem = SKETCHNOTE_PALETTE[index % SKETCHNOTE_PALETTE.length];
                        const isHero = index === activeIndex;
                        const isQuote = isQuoteOrRuleHtml(sentence);
                        const shouldSpanFull = effectiveLayout === 'bento' && (isQuote || (isOddBentoTopFull && index === 0));
                        const shouldAnimate = index === visibleSentences.length - 1; 
                        const isSentenceMasked = hideKeyTerms && !revealedKeywords[index] && /<(strong|b|mark)\b/i.test(sentence);
                        const actionBtnCls = isSketchnote
                            ? "bg-white/90 hover:bg-white text-[#1e293b] border-[1.5px] border-[#1e293b]/40 shadow-[1.5px_1.5px_0_rgba(30,41,59,0.2)]"
                            : isEditorialGold
                                ? "bg-[#f6efe0] hover:bg-[#ede1c7] text-[#5c4212] border border-[#c8a24a]/45"
                                : isLightBoard
                                    ? "bg-slate-100 hover:bg-slate-200 text-slate-700 border border-slate-300"
                                    : "bg-white/10 hover:bg-white/20 text-white/85 hover:text-white border border-white/15";
                        
                        return (
                            <motion.div
                                key={index}
                                ref={isHero ? scrollRef : null}
                                initial={shouldAnimate && animationSpeed !== 'off' ? { opacity: 0, y: 15, scale: 0.98 } : false}
                                animate={{ opacity: 1, y: 0, scale: 1 }}
                                transition={{ duration: 0.25, ease: "easeOut" }}
                                onClick={() => setManualFocusIndex(index)}
                                className={cn(
                                    "group relative rounded-2xl md:rounded-3xl transition-all duration-300 cursor-pointer overflow-hidden w-full",
                                    shouldSpanFull && "md:col-span-2",
                                    isSketchnote
                                        ? cn(
                                            sketchnoteItem.bg,
                                            "border-[2.5px]",
                                            sketchnoteItem.border,
                                            sketchnoteItem.shadow,
                                            isHero ? sketchnoteItem.heroRing : "opacity-95 hover:opacity-100"
                                        )
                                        : isEditorialGold
                                            ? cn(
                                                isQuote
                                                    ? "bg-gradient-to-br from-[#fcf8ee] via-[#fffdf9] to-[#f4ebd6] border-[1.5px] border-[#b8892c]/65 shadow-[0_18px_45px_rgba(146,105,30,0.13)]"
                                                    : isHero
                                                        ? "bg-white border-[1.5px] border-[#0f766e]/55 ring-2 ring-[#c8a24a]/45 shadow-[0_20px_50px_rgba(15,118,110,0.12)]"
                                                        : "bg-[#fffdf9]/95 border border-[#c8a24a]/35 hover:border-[#c8a24a]/65 shadow-[0_10px_28px_rgba(120,85,20,0.06)]"
                                            )
                                            : isLightBoard
                                                ? cn(
                                                    isHero
                                                        ? "bg-white border-2 border-indigo-400 shadow-[0_16px_40px_rgba(99,102,241,0.14)] ring-2 ring-indigo-500/15"
                                                        : "bg-white/95 border border-slate-200 hover:border-indigo-300 shadow-sm"
                                                )
                                                : (isGame3D
                                                    ? (isHero ? style.teacherHeroCard : style.teacherCalmCard)
                                                    : (isHero ? style.heroCard : style.calmCard)),
                                    isHero 
                                        ? "scale-[1.006] z-20" 
                                        : "hover:scale-[1.003] z-10"
                                )}
                            >
                                {!isSketchnote && (
                                    <div className={cn(
                                        "absolute top-0 left-0 right-0 h-1 bg-gradient-to-r",
                                        isEditorialGold
                                            ? "from-transparent via-[#c89a38]/85 to-transparent"
                                            : isLightBoard
                                                ? "from-indigo-400/50 via-purple-400/70 to-sky-400/50"
                                                : style.heroTopLine
                                    )} />
                                )}
                                
                                <div className="relative p-3.5 sm:p-5 md:p-6 flex flex-col gap-2 sm:gap-3 w-full h-full justify-between">
                                    <div className="flex flex-col sm:flex-row items-stretch sm:items-start gap-3 sm:gap-4 md:gap-5 w-full">
                                        <div className="flex items-center justify-between sm:justify-start gap-2 shrink-0">
                                            <div className={cn(
                                                "w-9 h-9 sm:w-11 sm:h-11 rounded-2xl flex items-center justify-center font-black text-xs sm:text-sm tracking-tight transition-all duration-300 shadow-sm",
                                                isSketchnote
                                                    ? cn("rounded-full border-2 border-white/70 text-white shadow-[2px_2px_0_rgba(0,0,0,0.2)]", sketchnoteItem.numBg)
                                                    : isEditorialGold
                                                        ? (isHero ? "bg-gradient-to-br from-[#0f5132] to-[#0f766e] text-amber-100 border border-[#c8a24a]" : "bg-[#f6efe0] text-[#785315] border border-[#c8a24a]/45")
                                                        : isLightBoard
                                                            ? (isHero ? "bg-indigo-600 text-white border border-indigo-400" : "bg-slate-100 text-indigo-700 border border-slate-200")
                                                            : (isGame3D ? (isHero ? style.teacherHeroBadge : style.teacherCalmBadge) : (isHero ? style.heroBadge : style.calmBadge))
                                            )}>
                                                <span className={cn("font-mono font-extrabold text-xs sm:text-sm", isSketchnote && "font-['Patrick_Hand',cursive] text-base")}>
                                                    #{index + 1}
                                                </span>
                                            </div>

                                            <div className="sm:hidden flex items-center">
                                                {isQuote ? (
                                                    <div className={cn(
                                                        "flex items-center gap-1 px-2.5 py-0.5 rounded-full text-[10px] font-black uppercase tracking-wider border",
                                                        isEditorialGold
                                                            ? "bg-amber-500/15 text-[#785315] border-[#c8a24a]/50"
                                                            : isLightBoard
                                                                ? "bg-amber-50 text-amber-800 border-amber-300"
                                                                : "bg-amber-500/20 text-amber-300 border-amber-400/40"
                                                    )}>
                                                        <QuoteIcon className="w-3 h-3" />
                                                        <span>Alıntı / İlke</span>
                                                    </div>
                                                ) : isHero ? (
                                                    <div className={cn(
                                                        "flex items-center gap-1.5 px-2.5 py-0.5 rounded-full text-[10px] font-black uppercase tracking-wider shadow-sm",
                                                        isSketchnote
                                                            ? "bg-[#fefce8] text-[#854d0e] border-[1.5px] border-[#ca8a04] shadow-[1.5px_1.5px_0_#ca8a04]"
                                                            : isEditorialGold
                                                                ? "bg-emerald-950/10 text-[#0f5132] border border-[#0f766e]/30 font-black"
                                                                : isLightBoard
                                                                    ? "bg-indigo-50 text-indigo-800 border border-indigo-200 font-black"
                                                                    : "bg-emerald-500/25 text-emerald-300 border border-emerald-400/50"
                                                    )}>
                                                        <span className={cn("w-2 h-2 rounded-full", isSketchnote ? "bg-[#ca8a04]" : isEditorialGold ? "bg-[#0f766e]" : isLightBoard ? "bg-indigo-600" : "bg-emerald-400")} />
                                                        <span>Şimdi İnceleniyor</span>
                                                    </div>
                                                ) : (
                                                    <div className={cn(
                                                        "flex items-center gap-1 px-2 py-0.5 rounded-full text-[10px] font-semibold border transition-colors",
                                                        isSketchnote
                                                            ? cn(sketchnoteItem.badgeBg, sketchnoteItem.badgeText, sketchnoteItem.badgeBorder, "font-bold")
                                                            : isEditorialGold
                                                                ? "bg-[#f6efe0] text-[#785315] border-[#c8a24a]/35"
                                                                : isLightBoard 
                                                                    ? "bg-slate-100 text-slate-600 border-slate-200" 
                                                                    : "bg-white/10 text-slate-300 border-white/15"
                                                    )}>
                                                        <CheckCircle2 className="w-3 h-3" />
                                                        <span>İncelendi</span>
                                                    </div>
                                                )}
                                            </div>

                                            <div className="sm:hidden flex items-center gap-1.5 ml-auto">
                                                {isTeacher && (
                                                    <button
                                                        type="button"
                                                        onClick={(e) => handleSpeakSentence(e, sentence, index)}
                                                        title={speakingIndex === index ? "Okumayı Durdur" : "Cümleyi Sesli Oku (TTS)"}
                                                        className={cn(
                                                            "w-9 h-9 rounded-lg flex items-center justify-center transition-all cursor-pointer",
                                                            speakingIndex === index 
                                                                ? "bg-emerald-400 text-slate-950 font-black shadow-md ring-2 ring-emerald-300" 
                                                                : actionBtnCls
                                                        )}
                                                    >
                                                        {speakingIndex === index ? <VolumeX className="w-4 h-4" /> : <Volume2 className="w-4 h-4" />}
                                                    </button>
                                                )}

                                                <button
                                                    type="button"
                                                    onClick={(e) => {
                                                        e.stopPropagation();
                                                        setModalSentence(sentence);
                                                        setIsModalOpen(true);
                                                    }}
                                                    title="Tam Ekran Sahneye Al"
                                                    className={cn("w-9 h-9 rounded-lg flex items-center justify-center transition-all cursor-pointer", actionBtnCls)}
                                                >
                                                    <Maximize2 className="w-4 h-4" />
                                                </button>
                                            </div>
                                        </div>

                                        <div className="flex-1 min-w-0 flex flex-col justify-center gap-1 sm:gap-1.5">
                                            <div className="hidden sm:flex items-center gap-2">
                                                {isQuote ? (
                                                    <div className={cn(
                                                        "flex items-center gap-1.5 px-2.5 py-0.5 rounded-full text-[11px] font-black uppercase tracking-wider border",
                                                        isEditorialGold
                                                            ? "bg-amber-500/12 text-[#785315] border-[#c8a24a]/50"
                                                            : isLightBoard
                                                                ? "bg-amber-50 text-amber-800 border-amber-300"
                                                                : "bg-amber-500/20 text-amber-300 border-amber-400/40"
                                                    )}>
                                                        <QuoteIcon className="w-3 h-3" />
                                                        <span>Ayet / Hadis / Altın İlke</span>
                                                    </div>
                                                ) : isHero ? (
                                                    <div className={cn(
                                                        "flex items-center gap-1.5 px-2.5 py-0.5 rounded-full text-[11px] font-black uppercase tracking-wider shadow-sm animate-in fade-in zoom-in-95 duration-200",
                                                        isSketchnote
                                                            ? "bg-[#fefce8] text-[#854d0e] border-[1.5px] border-[#ca8a04] shadow-[1.5px_1.5px_0_#ca8a04] font-bold"
                                                            : isEditorialGold
                                                                ? "bg-emerald-950/10 text-[#0f5132] border border-[#0f766e]/30 font-black"
                                                                : isLightBoard 
                                                                    ? "bg-indigo-50 text-indigo-800 border border-indigo-200 font-black" 
                                                                    : "bg-emerald-500/25 text-emerald-300 border border-emerald-400/50"
                                                    )}>
                                                        <span className={cn("w-2 h-2 rounded-full", isSketchnote ? "bg-[#ca8a04]" : isEditorialGold ? "bg-[#0f766e]" : isLightBoard ? "bg-indigo-600" : "bg-emerald-400")} />
                                                        <span>Şimdi İnceleniyor</span>
                                                    </div>
                                                ) : (
                                                    <div className={cn(
                                                        "flex items-center gap-1 px-2.5 py-0.5 rounded-full text-[11px] font-semibold border transition-colors",
                                                        isSketchnote
                                                            ? cn(sketchnoteItem.badgeBg, sketchnoteItem.badgeText, sketchnoteItem.badgeBorder, "font-bold")
                                                            : isEditorialGold
                                                                ? "bg-[#f6efe0] text-[#785315] border-[#c8a24a]/35"
                                                                : isLightBoard 
                                                                    ? "bg-slate-100 text-slate-600 border-slate-200" 
                                                                    : "bg-white/10 text-slate-300 border-white/15"
                                                    )}>
                                                        <CheckCircle2 className="w-3.5 h-3.5" />
                                                        <span>İncelendi</span>
                                                    </div>
                                                )}
                                                <span className={cn(
                                                    "text-[11px] font-semibold opacity-80",
                                                    isSketchnote ? "text-slate-700 font-bold" : (isEditorialGold || isLightBoard) ? "text-slate-500" : "text-slate-300"
                                                )}>
                                                    Madde {index + 1} / {visibleSentences.length}
                                                </span>
                                                {isSentenceMasked && (
                                                    <button
                                                        type="button"
                                                        onClick={(e) => {
                                                            e.stopPropagation();
                                                            setRevealedKeywords(prev => ({ ...prev, [index]: true }));
                                                        }}
                                                        className="ml-auto px-2.5 py-0.5 rounded-full text-[11px] font-black bg-amber-300 hover:bg-amber-200 text-slate-950 border border-amber-500 shadow-xs cursor-pointer"
                                                    >
                                                        Kelimeyi Aç
                                                    </button>
                                                )}
                                            </div>

                                            <div className={cn(
                                                "z-10 select-text transition-colors duration-200 break-words [overflow-wrap:anywhere]",
                                                fontClass,
                                                getSentenceFontSize(isHero),
                                                isQuote && isEditorialGold && "editorial-heading italic text-center py-2 px-2",
                                                isSketchnote
                                                    ? "text-[#1e293b] font-bold [&_mark]:bg-[#fef08a] [&_mark]:text-[#854d0e] [&_strong]:bg-[#fef08a] [&_strong]:text-[#854d0e] [&_strong]:px-1.5 [&_strong]:rounded-[4px] [&_b]:bg-[#fef08a] [&_b]:text-[#854d0e] [&_b]:px-1.5 [&_b]:rounded-[4px]"
                                                    : isEditorialGold
                                                        ? "text-[#19222d] font-bold"
                                                        : isLightBoard 
                                                            ? "text-slate-900 font-bold"
                                                            : (isGame3D ? (isHero ? style.teacherHeroText : style.teacherCalmText) : (isHero ? style.heroText : style.calmText)),
                                                isSentenceMasked && maskClasses
                                            )}>
                                                {renderSentenceBody({
                                                    html: sentence,
                                                    targetIdx: index,
                                                    speechIdx: index,
                                                    allowTypewriter: shouldAnimate,
                                                    lightBoardMode: isSketchnote || isLightBoard,
                                                })}
                                            </div>

                                            {isHero && (
                                                <div className={cn(
                                                    "mt-0.5 pt-1 border-t flex items-center justify-between text-[10px] sm:text-[11px] font-medium",
                                                    isSketchnote
                                                        ? cn(sketchnoteItem.border, sketchnoteItem.badgeText, "font-bold")
                                                        : isEditorialGold
                                                            ? "border-[#c8a24a]/30 text-[#785315]"
                                                            : isLightBoard
                                                                ? "border-slate-200 text-slate-500"
                                                                : "border-white/10 text-slate-400"
                                                )}>
                                                    <span className="flex items-center gap-1">
                                                        <Sparkles className={cn("w-3 h-3", isSketchnote ? sketchnoteItem.badgeText : isEditorialGold ? "text-[#b8892c]" : "text-amber-400")} />
                                                        <span>Aktif Sunum Maddesi</span>
                                                    </span>
                                                    <span className="hidden sm:inline opacity-85">
                                                        Diğer maddelere tıklayarak geçiş yapabilirsiniz
                                                    </span>
                                                </div>
                                            )}
                                        </div>

                                        <div className="hidden sm:flex items-center gap-1.5 shrink-0 self-center">
                                            {isTeacher && (
                                                <button
                                                    type="button"
                                                    onClick={(e) => handleSpeakSentence(e, sentence, index)}
                                                    title={speakingIndex === index ? "Okumayı Durdur" : "Cümleyi Sesli Oku (TTS)"}
                                                    className={cn(
                                                        "w-9 h-9 rounded-xl flex items-center justify-center transition-all cursor-pointer",
                                                        speakingIndex === index 
                                                            ? "bg-emerald-400 text-slate-950 font-black shadow-md ring-2 ring-emerald-300" 
                                                            : actionBtnCls
                                                    )}
                                                >
                                                    {speakingIndex === index ? <VolumeX className="w-4 h-4" /> : <Volume2 className="w-4 h-4" />}
                                                </button>
                                            )}

                                            <button
                                                type="button"
                                                onClick={(e) => {
                                                    e.stopPropagation();
                                                    setModalSentence(sentence);
                                                    setIsModalOpen(true);
                                                }}
                                                title="Tam Ekran Sahneye Al"
                                                className={cn("w-9 h-9 rounded-xl flex items-center justify-center transition-all cursor-pointer", actionBtnCls)}
                                            >
                                                <Maximize2 className="w-4 h-4" />
                                            </button>
                                        </div>
                                    </div>
                                </div>
                            </motion.div>
                        );
                    })}
                </div>
                )}
            </div>
            );
            })())}
        </div>
    );
}
