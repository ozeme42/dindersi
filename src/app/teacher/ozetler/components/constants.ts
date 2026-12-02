export const FREE_GEMINI_MODELS = [
    {
        id: 'gemini-3.6-flash',
        name: 'Gemini 3.6 Flash',
        tag: '⚡ En Kararlı & Hızlı (Önerilen)',
        desc: 'Pedagojik içerik ve kavram haritası üretimi için son derece dengeli, hızlı ve kararlı.',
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
        desc: 'Hızlı soru, kavram ve özet adımları üretimi.',
        badge: 'bg-blue-500/20 text-blue-300 border-blue-500/40'
    },
    {
        id: 'gemini-3.5-flash-lite',
        name: 'Gemini 3.5 Flash-Lite',
        tag: '🏎️ Ultra Düşük Gecikme',
        desc: 'Hızlı özet ve soru üretimi için optimize edilmiş hafif model.',
        badge: 'bg-teal-500/20 text-teal-300 border-teal-500/40'
    },
    {
        id: 'gemini-3.1-flash-lite',
        name: 'Gemini 3.1 Flash-Lite',
        tag: '⚡ Hızlı Yanıt & Yüksek Kota',
        desc: 'Yüksek dakikalık kota limiti ve anında yanıt süresi.',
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
        id: 'gemini-3.7-flash',
        name: 'Gemini 3.7 Flash',
        tag: '🧠 Hibrit Akıl Yürütme',
        desc: 'Gelişmiş pedagojik akıl yürütme ve zengin içerik sentezi.',
        badge: 'bg-purple-500/20 text-purple-300 border-purple-500/40'
    }
];

export const classBadgeThemes: Record<string, { active: string; idle: string; border: string }> = {
    '4': {
        active: 'bg-gradient-to-r from-emerald-500 to-teal-600 text-white shadow-[0_0_20px_rgba(16,185,129,0.5)] border-emerald-300 ring-2 ring-emerald-400/60',
        idle: 'bg-emerald-950/40 text-emerald-300 border-emerald-500/30 hover:bg-emerald-900/60 hover:border-emerald-400',
        border: 'border-emerald-500/40'
    },
    '5': {
        active: 'bg-gradient-to-r from-cyan-500 to-blue-600 text-white shadow-[0_0_20px_rgba(6,182,212,0.5)] border-cyan-300 ring-2 ring-cyan-400/60',
        idle: 'bg-cyan-950/40 text-cyan-300 border-cyan-500/30 hover:bg-cyan-900/60 hover:border-cyan-400',
        border: 'border-cyan-500/40'
    },
    '6': {
        active: 'bg-gradient-to-r from-emerald-500 to-teal-600 text-white shadow-[0_0_20px_rgba(16,185,129,0.5)] border-emerald-300 ring-2 ring-emerald-400/60',
        idle: 'bg-emerald-950/40 text-emerald-300 border-emerald-500/30 hover:bg-emerald-900/60 hover:border-emerald-400',
        border: 'border-emerald-500/40'
    },
    '7': {
        active: 'bg-gradient-to-r from-violet-500 to-purple-600 text-white shadow-[0_0_20px_rgba(139,92,246,0.5)] border-violet-300 ring-2 ring-violet-400/60',
        idle: 'bg-violet-950/40 text-violet-300 border-violet-500/30 hover:bg-violet-900/60 hover:border-violet-400',
        border: 'border-violet-500/40'
    },
    '8': {
        active: 'bg-gradient-to-r from-amber-500 to-orange-600 text-white shadow-[0_0_20px_rgba(245,158,11,0.5)] border-amber-300 ring-2 ring-amber-400/60',
        idle: 'bg-amber-950/40 text-amber-300 border-amber-500/30 hover:bg-amber-900/60 hover:border-amber-400',
        border: 'border-amber-500/40'
    }
};

export const defaultClassTheme = {
    active: 'bg-gradient-to-r from-slate-700 to-slate-800 text-white shadow-lg border-white/30 ring-2 ring-white/40',
    idle: 'bg-slate-900/50 text-slate-300 border-white/10 hover:bg-slate-800/60 hover:border-white/20',
    border: 'border-white/10'
};

export const courseGradients = [
    {
        active: 'bg-gradient-to-r from-purple-600 to-indigo-600 text-white shadow-[0_0_15px_rgba(168,85,247,0.4)] border-purple-400 ring-1 ring-purple-300',
        idle: 'bg-purple-950/40 text-purple-200 border-purple-500/30 hover:bg-purple-900/50'
    },
    {
        active: 'bg-gradient-to-r from-teal-600 to-emerald-600 text-white shadow-[0_0_15px_rgba(20,184,166,0.4)] border-teal-400 ring-1 ring-teal-300',
        idle: 'bg-teal-950/40 text-teal-200 border-teal-500/30 hover:bg-teal-900/50'
    },
    {
        active: 'bg-gradient-to-r from-rose-600 to-pink-600 text-white shadow-[0_0_15px_rgba(244,63,94,0.4)] border-rose-400 ring-1 ring-rose-300',
        idle: 'bg-rose-950/40 text-rose-200 border-rose-500/30 hover:bg-rose-900/50'
    },
    {
        active: 'bg-gradient-to-r from-amber-600 to-orange-600 text-white shadow-[0_0_15px_rgba(245,158,11,0.4)] border-amber-400 ring-1 ring-amber-300',
        idle: 'bg-amber-950/40 text-amber-200 border-amber-500/30 hover:bg-amber-900/50'
    }
];

export function extractLeadingNumbers(title: string): number[] {
    if (!title) return [];
    const clean = title.trim();
    const uniteMatch = clean.match(/^Ünite\s+(\d+)/i);
    if (uniteMatch) return [parseInt(uniteMatch[1], 10)];
    const match = clean.match(/^(\d+(?:[\.\-]\d+)*)/);
    if (match) return match[1].split(/[\.\-]/).filter(Boolean).map(n => parseInt(n, 10));
    return [];
}

/**
 * Natural numeric + Turkish collation sort for unit/topic headings.
 */
export function compareTitles(titleA: string = '', titleB: string = ''): number {
    const numsA = extractLeadingNumbers(titleA);
    const numsB = extractLeadingNumbers(titleB);
    if (numsA.length > 0 && numsB.length > 0) {
        for (let i = 0; i < Math.max(numsA.length, numsB.length); i++) {
            const a = numsA[i] ?? 0;
            const b = numsB[i] ?? 0;
            if (a !== b) return a - b;
        }
    } else if (numsA.length > 0) return -1;
    else if (numsB.length > 0) return 1;
    return titleA.localeCompare(titleB, 'tr', { numeric: true, sensitivity: 'base' });
}
