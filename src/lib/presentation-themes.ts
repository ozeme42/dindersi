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
