import { OYUN_ATOLYESI_ARENA_PALETTES, OYUN_ATOLYESI_OPTION_TILES } from './oyun-atolyesi-palettes';

/**
 * Shared theme, typography, and background pattern helpers for Lesson Presentations.
 */

export type PresentationThemeId =
    | 'editorial-gold'
    | 'sketchnote'
    | 'clean-light'
    | 'cosmic-dark'
    | 'vibrant-studio'
    | 'game-3d';

export type PresentationFontId =
    | 'sketchnote'
    | 'outfit'
    | 'poppins'
    | 'jakarta'
    | 'playfair';

export type PresentationBgPatternId =
    | 'notebook-dots'
    | 'spotlight'
    | 'aurora'
    | 'matrix'
    | 'minimal';

export type SlideLayoutMode = 'auto' | 'list' | 'bento' | 'spotlight';

export const VALID_PRESENTATION_THEMES: PresentationThemeId[] = [
    'editorial-gold',
    'sketchnote',
    'clean-light',
    'cosmic-dark',
    'vibrant-studio',
    'game-3d',
];

export const PRESENTATION_THEMES_META: {
    id: PresentationThemeId;
    label: string;
    shortLabel: string;
    description: string;
    glyph: string;
}[] = [
    {
        id: 'editorial-gold',
        label: 'Tezhip & Editoryal',
        shortLabel: 'Tezhip',
        description: 'Fildişi parşömen, zümrüt vurgu & altın folyo',
        glyph: '✦',
    },
    {
        id: 'cosmic-dark',
        label: 'Keynote Koyu',
        shortLabel: 'Keynote',
        description: 'Sinematik gece sahnesi & cam derinliği',
        glyph: '🌙',
    },
    {
        id: 'sketchnote',
        label: 'Atölye Defteri',
        shortLabel: 'Defter',
        description: 'Noktalı defter kağıdı & el yazısı kartlar',
        glyph: '📒',
    },
    {
        id: 'clean-light',
        label: 'Aydınlık Stüdyo',
        shortLabel: 'Aydınlık',
        description: 'Yüksek kontrastlı net beyaz tahta',
        glyph: '☀️',
    },
    {
        id: 'vibrant-studio',
        label: 'Canlı Sahne',
        shortLabel: 'Canlı',
        description: 'Dinamik aurora ışıkları & mor tonlar',
        glyph: '⚡',
    },
    {
        id: 'game-3d',
        label: '3D Oyun',
        shortLabel: '3D Oyun',
        description: 'İslami mimari sahneler & macera panosu',
        glyph: '🎮',
    },
];

export function isLightPresentationTheme(theme?: string): boolean {
    return theme === 'clean-light' || theme === 'sketchnote' || theme === 'editorial-gold';
}

export function isEditorialPresentationTheme(theme?: string): boolean {
    return theme === 'editorial-gold';
}

export function isDarkPresentationTheme(theme?: string): boolean {
    return theme === 'cosmic-dark' || theme === 'vibrant-studio';
}

export type EvaluationThemeStyles = {
    isLight: boolean;
    arenaClass: string;
    arenaGlow?: string;
    headerBarClass: string;
    headerPillClass: string;
    retryBtnClass: string;
    questionCardClass: string;
    questionTextClass: string;
    optionTiles: { card: string; badge: string }[];
    revealedCorrectClass: string;
    revealedWrongClass: string;
    revealedDimmedClass: string;
    revealedBadgeClass: string;
    tfTrueClass: string;
    tfFalseClass: string;
    explanationBoxClass: string;
    explanationLabelClass: string;
    blankUnfilledClass: string;
    trayClass: string;
    emptyTrayTextClass: string;
    nextBtnClass: string;
};

/**
 * Returns high-contrast theme styles for single evaluation lesson steps
 * (`mcq`, `tf`, `fitb`, `anagram`, `sentenceScramble`) matching the active presentationTheme.
 */
export function getEvaluationStepTheme(
    presentationTheme?: string,
    stepIndex = 0
): EvaluationThemeStyles {
    if (presentationTheme === 'editorial-gold') {
        return {
            isLight: true,
            arenaClass: 'bg-[#fffdf8]/95 border-2 border-[#c8a24a]/60 shadow-[0_18px_45px_rgba(120,85,20,0.14)]',
            arenaGlow: 'rgba(200, 162, 74, 0.16)',
            headerBarClass: 'bg-[#f6efe0] border-[#c8a24a]/50 text-[#4a3208]',
            headerPillClass: 'bg-[#c8a24a] text-white border-[#8f6d1b]',
            retryBtnClass: 'bg-[#0f766e] hover:bg-[#115e59] text-white border-[#0d4f4a]',
            questionCardClass: 'bg-gradient-to-b from-[#fffef9] to-[#f8f0dc] border-2 border-[#c8a24a]/70 shadow-[0_8px_0_#d9c38d,0_16px_28px_rgba(120,85,20,0.1)]',
            questionTextClass: 'text-[#1f2937]',
            optionTiles: [
                { card: 'bg-[#eef6ff] hover:bg-[#dcebff] border-[#60a5fa] border-b-[#2563eb] text-[#0f172a] shadow-md', badge: 'bg-[#2563eb] text-white border-[#1d4ed8]' },
                { card: 'bg-[#ecfdf5] hover:bg-[#d1fae5] border-[#34d399] border-b-[#059669] text-[#064e3b] shadow-md', badge: 'bg-[#059669] text-white border-[#047857]' },
                { card: 'bg-[#fffbeb] hover:bg-[#fef3c7] border-[#f59e0b] border-b-[#b45309] text-[#451a03] shadow-md', badge: 'bg-[#d97706] text-white border-[#b45309]' },
                { card: 'bg-[#fdf2f8] hover:bg-[#fce7f3] border-[#f472b6] border-b-[#be185d] text-[#500724] shadow-md', badge: 'bg-[#db2777] text-white border-[#be185d]' },
            ],
            revealedCorrectClass: 'bg-[#16a34a] border-[#15803d] border-b-[#14532d] text-white shadow-lg',
            revealedWrongClass: 'bg-[#dc2626] border-[#b91c1c] border-b-[#7f1d1d] text-white shadow-lg',
            revealedDimmedClass: 'bg-slate-100 border-slate-300 border-b-slate-300 text-slate-600 opacity-65 shadow-none',
            revealedBadgeClass: 'bg-white/25 text-white border-white/50',
            tfTrueClass: 'bg-[#16a34a] hover:bg-[#15803d] border-[#22c55e] border-b-[#14532d] text-white',
            tfFalseClass: 'bg-[#dc2626] hover:bg-[#b91c1c] border-[#f87171] border-b-[#7f1d1d] text-white',
            explanationBoxClass: 'border-[#d97706] bg-[#fffbeb] text-[#1f2937] shadow-[0_6px_0_#d9c38d]',
            explanationLabelClass: 'text-[#92400e]',
            blankUnfilledClass: 'bg-[#fef3c7] text-[#78350f] border-[#d97706]',
            trayClass: 'bg-[#f8f0dc] border-[#c8a24a]/60 shadow-[inset_0_3px_10px_rgba(120,85,20,0.1)]',
            emptyTrayTextClass: 'text-[#785315]',
            nextBtnClass: 'bg-[#0f766e] hover:bg-[#115e59] text-white border-[#0d4f4a]',
        };
    }

    if (presentationTheme === 'sketchnote') {
        return {
            isLight: true,
            arenaClass: 'bg-[#fffdf7]/95 border-[3px] border-[#1e293b] shadow-[6px_6px_0_#1e293b]',
            headerBarClass: 'bg-[#fefce8] border-[#1e293b] text-[#1e293b]',
            headerPillClass: 'bg-[#fde047] text-[#1e293b] border-[#1e293b]',
            retryBtnClass: 'bg-[#38bdf8] hover:bg-[#7dd3fc] text-[#0f172a] border-[#1e293b]',
            questionCardClass: 'bg-[#fffbeb] border-[3px] border-[#1e293b] shadow-[5px_5px_0_#1e293b]',
            questionTextClass: 'text-[#0f172a]',
            optionTiles: [
                { card: 'bg-[#e0f2fe] hover:bg-[#bae6fd] border-[#1e293b] border-b-[#0284c7] text-[#0f172a] shadow-[4px_4px_0_#1e293b]', badge: 'bg-[#0284c7] text-white border-[#1e293b]' },
                { card: 'bg-[#dcfce7] hover:bg-[#bbf7d0] border-[#1e293b] border-b-[#16a34a] text-[#0f172a] shadow-[4px_4px_0_#1e293b]', badge: 'bg-[#16a34a] text-white border-[#1e293b]' },
                { card: 'bg-[#fef9c3] hover:bg-[#fef08a] border-[#1e293b] border-b-[#ca8a04] text-[#0f172a] shadow-[4px_4px_0_#1e293b]', badge: 'bg-[#ca8a04] text-white border-[#1e293b]' },
                { card: 'bg-[#fce7f3] hover:bg-[#fbcfe8] border-[#1e293b] border-b-[#db2777] text-[#0f172a] shadow-[4px_4px_0_#1e293b]', badge: 'bg-[#db2777] text-white border-[#1e293b]' },
            ],
            revealedCorrectClass: 'bg-[#22c55e] border-[#15803d] border-b-[#14532d] text-white shadow-[4px_4px_0_#15803d]',
            revealedWrongClass: 'bg-[#ef4444] border-[#b91c1c] border-b-[#7f1d1d] text-white shadow-[4px_4px_0_#991b1b]',
            revealedDimmedClass: 'bg-slate-100 border-slate-300 border-b-slate-400 text-slate-600 opacity-65 shadow-none',
            revealedBadgeClass: 'bg-white/25 text-white border-white/60',
            tfTrueClass: 'bg-[#22c55e] hover:bg-[#16a34a] border-[#1e293b] border-b-[#15803d] text-white shadow-[4px_4px_0_#1e293b]',
            tfFalseClass: 'bg-[#ef4444] hover:bg-[#dc2626] border-[#1e293b] border-b-[#991b1b] text-white shadow-[4px_4px_0_#1e293b]',
            explanationBoxClass: 'border-[#1e293b] bg-[#fefce8] text-[#0f172a] shadow-[4px_4px_0_#1e293b]',
            explanationLabelClass: 'text-[#854d0e]',
            blankUnfilledClass: 'bg-[#fde047] text-[#1e293b] border-[#1e293b]',
            trayClass: 'bg-[#fefce8] border-[#1e293b] shadow-[inset_0_2px_6px_rgba(30,41,59,0.08)]',
            emptyTrayTextClass: 'text-slate-600',
            nextBtnClass: 'bg-[#fde047] hover:bg-[#fef08a] text-[#1e293b] border-[#1e293b]',
        };
    }

    if (presentationTheme === 'clean-light') {
        return {
            isLight: true,
            arenaClass: 'bg-white/95 border-2 border-slate-200 shadow-[0_18px_45px_rgba(15,23,42,0.08)]',
            headerBarClass: 'bg-slate-100 border-slate-200 text-slate-900',
            headerPillClass: 'bg-indigo-600 text-white border-indigo-800',
            retryBtnClass: 'bg-indigo-600 hover:bg-indigo-500 text-white border-indigo-800',
            questionCardClass: 'bg-slate-50 border-2 border-indigo-200 shadow-[0_8px_0_#cbd5e1,0_14px_26px_rgba(15,23,42,0.06)]',
            questionTextClass: 'text-slate-950',
            optionTiles: [
                { card: 'bg-sky-50 hover:bg-sky-100 border-sky-300 border-b-sky-500 text-slate-950 shadow-md', badge: 'bg-sky-600 text-white border-sky-700' },
                { card: 'bg-emerald-50 hover:bg-emerald-100 border-emerald-300 border-b-emerald-500 text-slate-950 shadow-md', badge: 'bg-emerald-600 text-white border-emerald-700' },
                { card: 'bg-amber-50 hover:bg-amber-100 border-amber-300 border-b-amber-500 text-slate-950 shadow-md', badge: 'bg-amber-600 text-white border-amber-700' },
                { card: 'bg-violet-50 hover:bg-violet-100 border-violet-300 border-b-violet-500 text-slate-950 shadow-md', badge: 'bg-violet-600 text-white border-violet-700' },
            ],
            revealedCorrectClass: 'bg-emerald-600 border-emerald-500 border-b-emerald-800 text-white shadow-lg',
            revealedWrongClass: 'bg-rose-600 border-rose-500 border-b-rose-800 text-white shadow-lg',
            revealedDimmedClass: 'bg-slate-100 border-slate-200 border-b-slate-300 text-slate-600 opacity-65 shadow-none',
            revealedBadgeClass: 'bg-white/25 text-white border-white/50',
            tfTrueClass: 'bg-emerald-600 hover:bg-emerald-500 border-emerald-400 border-b-emerald-800 text-white',
            tfFalseClass: 'bg-rose-600 hover:bg-rose-500 border-rose-400 border-b-rose-800 text-white',
            explanationBoxClass: 'border-emerald-400 bg-emerald-50 text-emerald-950 shadow-md',
            explanationLabelClass: 'text-emerald-800',
            blankUnfilledClass: 'bg-amber-200 text-amber-950 border-amber-500',
            trayClass: 'bg-slate-100 border-slate-300 shadow-inner',
            emptyTrayTextClass: 'text-slate-600',
            nextBtnClass: 'bg-indigo-600 hover:bg-indigo-500 text-white border-indigo-800',
        };
    }

    if (presentationTheme === 'cosmic-dark') {
        return {
            isLight: false,
            arenaClass: 'bg-[#0b1224]/95 border-2 border-indigo-400/35 shadow-2xl',
            arenaGlow: 'rgba(99, 102, 241, 0.24)',
            headerBarClass: 'bg-slate-950/90 border-white/15 text-white',
            headerPillClass: 'bg-indigo-600 text-white border-indigo-800',
            retryBtnClass: 'bg-amber-400 hover:bg-amber-300 text-slate-950 border-amber-600',
            questionCardClass: 'bg-slate-900/95 border-2 border-indigo-400/45 shadow-[0_10px_0_#020617,0_20px_34px_rgba(0,0,0,0.65)]',
            questionTextClass: 'text-white',
            optionTiles: [
                { card: 'bg-[#0f3454] hover:bg-[#154570] border-sky-400/70 border-b-sky-700 text-white shadow-lg', badge: 'bg-sky-500 text-white border-sky-300' },
                { card: 'bg-[#0d4035] hover:bg-[#125748] border-emerald-400/70 border-b-emerald-700 text-white shadow-lg', badge: 'bg-emerald-500 text-white border-emerald-300' },
                { card: 'bg-[#452b09] hover:bg-[#5c390c] border-amber-400/70 border-b-amber-700 text-white shadow-lg', badge: 'bg-amber-400 text-slate-950 border-amber-200' },
                { card: 'bg-[#331a54] hover:bg-[#442370] border-violet-400/70 border-b-violet-700 text-white shadow-lg', badge: 'bg-violet-500 text-white border-violet-300' },
            ],
            revealedCorrectClass: 'bg-[#16a34a] border-[#6ee7b7] border-b-[#14532d] text-white shadow-[0_0_32px_rgba(34,197,94,0.55)]',
            revealedWrongClass: 'bg-[#dc2626] border-[#fda4af] border-b-[#7f1d1d] text-white shadow-[0_0_28px_rgba(239,68,68,0.5)]',
            revealedDimmedClass: 'bg-slate-900/65 border-white/20 border-b-white/10 text-slate-300 opacity-55 shadow-none',
            revealedBadgeClass: 'bg-white/20 text-white border-white/40',
            tfTrueClass: 'bg-[#16a34a] hover:bg-[#22c55e] border-[#6ee7b7]/60 border-b-[#14532d] text-white',
            tfFalseClass: 'bg-[#dc2626] hover:bg-[#ef4444] border-[#fda4af]/60 border-b-[#7f1d1d] text-white',
            explanationBoxClass: 'border-emerald-400/60 bg-emerald-950/90 text-emerald-50 shadow-lg',
            explanationLabelClass: 'text-emerald-300',
            blankUnfilledClass: 'bg-amber-400 text-slate-950 border-amber-600',
            trayClass: 'bg-slate-950/80 border-indigo-400/35 shadow-inner',
            emptyTrayTextClass: 'text-slate-300',
            nextBtnClass: 'bg-amber-400 hover:bg-amber-300 text-slate-950 border-amber-600',
        };
    }

    if (presentationTheme === 'vibrant-studio') {
        return {
            isLight: false,
            arenaClass: 'bg-[#130d2e]/95 border-2 border-fuchsia-400/45 shadow-2xl',
            arenaGlow: 'rgba(192, 38, 211, 0.25)',
            headerBarClass: 'bg-[#0b071c]/90 border-fuchsia-400/35 text-white',
            headerPillClass: 'bg-fuchsia-600 text-white border-fuchsia-800',
            retryBtnClass: 'bg-[#ffd166] hover:bg-[#ffe08a] text-[#231942] border-[#c49218]',
            questionCardClass: 'bg-[#1d1545]/95 border-2 border-fuchsia-400/55 shadow-[0_10px_0_#0b071c,0_20px_34px_rgba(0,0,0,0.65)]',
            questionTextClass: 'text-white',
            optionTiles: [
                { card: 'bg-[#16386e] hover:bg-[#1e4a91] border-cyan-400/75 border-b-cyan-700 text-white shadow-lg', badge: 'bg-cyan-400 text-slate-950 border-white/40' },
                { card: 'bg-[#49196e] hover:bg-[#602191] border-fuchsia-400/75 border-b-fuchsia-700 text-white shadow-lg', badge: 'bg-fuchsia-500 text-white border-white/40' },
                { card: 'bg-[#0d473a] hover:bg-[#12614f] border-emerald-400/75 border-b-emerald-700 text-white shadow-lg', badge: 'bg-emerald-400 text-slate-950 border-white/40' },
                { card: 'bg-[#57280e] hover:bg-[#733513] border-amber-400/75 border-b-amber-700 text-white shadow-lg', badge: 'bg-amber-400 text-slate-950 border-white/40' },
            ],
            revealedCorrectClass: 'bg-[#22a866] border-[#6ee7b7] border-b-[#12663d] text-white shadow-[0_0_32px_rgba(34,168,102,0.6)]',
            revealedWrongClass: 'bg-[#e5484d] border-[#fda4af] border-b-[#8e1f24] text-white shadow-[0_0_28px_rgba(229,72,77,0.55)]',
            revealedDimmedClass: 'bg-white/10 border-white/20 border-b-white/10 text-slate-300 opacity-55 shadow-none',
            revealedBadgeClass: 'bg-white/20 text-white border-white/40',
            tfTrueClass: 'bg-[#22a866] hover:bg-[#27bc74] border-[#6ee7b7]/60 border-b-[#12663d] text-white',
            tfFalseClass: 'bg-[#e5484d] hover:bg-[#f1595e] border-[#fda4af]/60 border-b-[#8e1f24] text-white',
            explanationBoxClass: 'border-amber-400/60 bg-[#1c103d] text-amber-50 shadow-lg',
            explanationLabelClass: 'text-amber-300',
            blankUnfilledClass: 'bg-[#ffd166] text-[#231942] border-[#c49218]',
            trayClass: 'bg-[#0b071c]/75 border-fuchsia-400/40 shadow-inner',
            emptyTrayTextClass: 'text-fuchsia-200',
            nextBtnClass: 'bg-[#ffd166] hover:bg-[#ffe08a] text-[#231942] border-[#c49218]',
        };
    }

    // Varsayılan / 'game-3d': Tam Oyun Atölyesi sahne ve krem parşömen estetiği
    const palette = OYUN_ATOLYESI_ARENA_PALETTES[stepIndex % OYUN_ATOLYESI_ARENA_PALETTES.length];
    return {
        isLight: false,
        arenaClass: `${palette.arenaBg} ${palette.arenaBorder} border-[3px] shadow-2xl`,
        arenaGlow: palette.glowColor,
        headerBarClass: `${palette.headerBg} ${palette.headerBorder} text-white`,
        headerPillClass: palette.pillClass,
        retryBtnClass: 'bg-[#f0b429] hover:bg-[#ffd166] text-[#3d230d] border-[#b7791f]',
        questionCardClass: `${palette.cardBg} ${palette.cardBorder} border-[3px] ${palette.cardShadow}`,
        questionTextClass: 'text-[#1f2a24]',
        optionTiles: OYUN_ATOLYESI_OPTION_TILES,
        revealedCorrectClass: 'bg-[#22a866] border-[#6ee7b7] border-b-[#12663d] text-white shadow-[0_0_32px_rgba(34,168,102,0.55)]',
        revealedWrongClass: 'bg-[#e5484d] border-[#fda4af] border-b-[#8e1f24] text-white shadow-[0_0_28px_rgba(229,72,77,0.5)]',
        revealedDimmedClass: 'bg-slate-900/60 border-white/20 border-b-white/10 text-slate-300 opacity-55 shadow-none',
        revealedBadgeClass: 'bg-white/20 text-white border-white/40',
        tfTrueClass: 'bg-[#22a866] hover:bg-[#27bc74] border-[#6ee7b7]/60 border-b-[#12663d] text-white',
        tfFalseClass: 'bg-[#e5484d] hover:bg-[#f1595e] border-[#fda4af]/60 border-b-[#8e1f24] text-white',
        explanationBoxClass: 'border-[#f0b429] bg-gradient-to-b from-[#fffdf6] to-[#f3ead2] text-[#1f2a24] shadow-[0_6px_0_#b7791f]',
        explanationLabelClass: 'text-[#9c6d0a]',
        blankUnfilledClass: 'bg-[#ffd166] text-[#3d230d] border-[#c49218]',
        trayClass: 'bg-black/25 border-white/15 shadow-[inset_0_4px_14px_rgba(0,0,0,0.35)]',
        emptyTrayTextClass: 'text-white/80',
        nextBtnClass: palette.nextBtnClass,
    };
}
