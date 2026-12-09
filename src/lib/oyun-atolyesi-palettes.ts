/**
 * Shared Oyun Atölyesi theme palettes (`public/games/oyun-atolyesi.html`)
 * used across full-screen interactive lesson steps and AI-generated content.
 */

export type OyunAtolyesiArenaPalette = {
    name: string;
    arenaBg: string;
    arenaBorder: string;
    glowColor: string;
    headerBg: string;
    headerBorder: string;
    accentBg: string;
    cardBg: string;
    cardBorder: string;
    cardShadow: string;
    listShadow: string;
    pillClass: string;
    nextBtnClass: string;
    activeRing: string;
};

export const OYUN_ATOLYESI_ARENA_PALETTES: OyunAtolyesiArenaPalette[] = [
    {
        name: 'Orman Yeşili',
        arenaBg: 'bg-[#1c3b2c]',
        arenaBorder: 'border-[#2f6b45]',
        glowColor: 'rgba(63, 138, 88, 0.34)',
        headerBg: 'bg-[#142b20]/90',
        headerBorder: 'border-[#3f8a58]/50',
        accentBg: 'bg-[#2f6b45]',
        cardBg: 'bg-gradient-to-b from-[#fffdf6] to-[#f3ead2]',
        cardBorder: 'border-[#2f6b45]',
        cardShadow: 'shadow-[0_10px_0_#173a24,0_22px_36px_rgba(0,0,0,0.4)]',
        listShadow: 'shadow-[0_6px_0_#2f6b45,0_12px_22px_rgba(0,0,0,0.28)]',
        pillClass: 'bg-[#2f6b45] text-white border-[#173a24]',
        nextBtnClass: 'bg-[#f0b429] hover:bg-[#f7c44b] text-[#1c3b2c] border-[#b7791f]',
        activeRing: 'ring-[#f0b429]',
    },
    {
        name: 'Okyanus Petrol',
        arenaBg: 'bg-[#0f2f40]',
        arenaBorder: 'border-[#14808f]',
        glowColor: 'rgba(20, 128, 143, 0.38)',
        headerBg: 'bg-[#0a212e]/90',
        headerBorder: 'border-[#14808f]/55',
        accentBg: 'bg-[#14808f]',
        cardBg: 'bg-gradient-to-b from-[#f8feff] to-[#e4f4f7]',
        cardBorder: 'border-[#14808f]',
        cardShadow: 'shadow-[0_10px_0_#0b4c57,0_22px_36px_rgba(0,0,0,0.4)]',
        listShadow: 'shadow-[0_6px_0_#14808f,0_12px_22px_rgba(0,0,0,0.28)]',
        pillClass: 'bg-[#14808f] text-white border-[#0b4c57]',
        nextBtnClass: 'bg-[#ffd166] hover:bg-[#ffe08a] text-[#0f2f40] border-[#d99b18]',
        activeRing: 'ring-[#ffd166]',
    },
    {
        name: 'Yarışma Moru',
        arenaBg: 'bg-[#231942]',
        arenaBorder: 'border-[#6b3fd1]',
        glowColor: 'rgba(124, 77, 255, 0.34)',
        headerBg: 'bg-[#181030]/90',
        headerBorder: 'border-[#7c4dff]/55',
        accentBg: 'bg-[#6b3fd1]',
        cardBg: 'bg-gradient-to-b from-[#fcfaff] to-[#ede7fc]',
        cardBorder: 'border-[#6b3fd1]',
        cardShadow: 'shadow-[0_10px_0_#44248d,0_22px_36px_rgba(0,0,0,0.42)]',
        listShadow: 'shadow-[0_6px_0_#6b3fd1,0_12px_22px_rgba(0,0,0,0.28)]',
        pillClass: 'bg-[#6b3fd1] text-white border-[#44248d]',
        nextBtnClass: 'bg-[#ffd166] hover:bg-[#ffe08a] text-[#231942] border-[#d99b18]',
        activeRing: 'ring-[#ffd166]',
    },
    {
        name: 'Sıcak Kehribar',
        arenaBg: 'bg-[#3d230d]',
        arenaBorder: 'border-[#d97706]',
        glowColor: 'rgba(240, 138, 36, 0.32)',
        headerBg: 'bg-[#2b1707]/90',
        headerBorder: 'border-[#f08a24]/55',
        accentBg: 'bg-[#d97706]',
        cardBg: 'bg-gradient-to-b from-[#fffdf5] to-[#faecd0]',
        cardBorder: 'border-[#d97706]',
        cardShadow: 'shadow-[0_10px_0_#92400e,0_22px_36px_rgba(0,0,0,0.42)]',
        listShadow: 'shadow-[0_6px_0_#d97706,0_12px_22px_rgba(0,0,0,0.28)]',
        pillClass: 'bg-[#d97706] text-white border-[#92400e]',
        nextBtnClass: 'bg-[#fde047] hover:bg-[#fef08a] text-[#3d230d] border-[#ca8a04]',
        activeRing: 'ring-[#fde047]',
    },
    {
        name: 'Bordo Çuha',
        arenaBg: 'bg-[#441029]',
        arenaBorder: 'border-[#c8306f]',
        glowColor: 'rgba(200, 48, 111, 0.34)',
        headerBg: 'bg-[#30091c]/90',
        headerBorder: 'border-[#c8306f]/55',
        accentBg: 'bg-[#c8306f]',
        cardBg: 'bg-gradient-to-b from-[#fff9fb] to-[#fbe6ef]',
        cardBorder: 'border-[#c8306f]',
        cardShadow: 'shadow-[0_10px_0_#831843,0_22px_36px_rgba(0,0,0,0.42)]',
        listShadow: 'shadow-[0_6px_0_#c8306f,0_12px_22px_rgba(0,0,0,0.28)]',
        pillClass: 'bg-[#c8306f] text-white border-[#831843]',
        nextBtnClass: 'bg-[#ffd166] hover:bg-[#ffe08a] text-[#441029] border-[#d99b18]',
        activeRing: 'ring-[#ffd166]',
    },
    {
        name: 'Safir Lacivert',
        arenaBg: 'bg-[#13294b]',
        arenaBorder: 'border-[#2f7be8]',
        glowColor: 'rgba(47, 123, 232, 0.34)',
        headerBg: 'bg-[#0c1c36]/90',
        headerBorder: 'border-[#2f7be8]/55',
        accentBg: 'bg-[#2f7be8]',
        cardBg: 'bg-gradient-to-b from-[#f8fbff] to-[#e5effe]',
        cardBorder: 'border-[#2f7be8]',
        cardShadow: 'shadow-[0_10px_0_#1e40af,0_22px_36px_rgba(0,0,0,0.42)]',
        listShadow: 'shadow-[0_6px_0_#2f7be8,0_12px_22px_rgba(0,0,0,0.28)]',
        pillClass: 'bg-[#2f7be8] text-white border-[#1e40af]',
        nextBtnClass: 'bg-[#f0b429] hover:bg-[#f7c44b] text-[#13294b] border-[#b7791f]',
        activeRing: 'ring-[#f0b429]',
    },
    {
        name: 'Zümrüt Tahta',
        arenaBg: 'bg-[#15362f]',
        arenaBorder: 'border-[#1f9e66]',
        glowColor: 'rgba(31, 158, 102, 0.34)',
        headerBg: 'bg-[#0e2620]/90',
        headerBorder: 'border-[#1f9e66]/55',
        accentBg: 'bg-[#1f9e66]',
        cardBg: 'bg-gradient-to-b from-[#f6fef9] to-[#e1f6eb]',
        cardBorder: 'border-[#1f9e66]',
        cardShadow: 'shadow-[0_10px_0_#0f5e3b,0_22px_36px_rgba(0,0,0,0.4)]',
        listShadow: 'shadow-[0_6px_0_#1f9e66,0_12px_22px_rgba(0,0,0,0.28)]',
        pillClass: 'bg-[#1f9e66] text-white border-[#0f5e3b]',
        nextBtnClass: 'bg-[#ffd166] hover:bg-[#ffe08a] text-[#15362f] border-[#d99b18]',
        activeRing: 'ring-[#ffd166]',
    },
    {
        name: 'Kızıl Arena',
        arenaBg: 'bg-[#42131c]',
        arenaBorder: 'border-[#c8323a]',
        glowColor: 'rgba(229, 72, 77, 0.32)',
        headerBg: 'bg-[#2e0b12]/90',
        headerBorder: 'border-[#e5484d]/55',
        accentBg: 'bg-[#c8323a]',
        cardBg: 'bg-gradient-to-b from-[#fff9f9] to-[#fdeaea]',
        cardBorder: 'border-[#c8323a]',
        cardShadow: 'shadow-[0_10px_0_#881337,0_22px_36px_rgba(0,0,0,0.42)]',
        listShadow: 'shadow-[0_6px_0_#c8323a,0_12px_22px_rgba(0,0,0,0.28)]',
        pillClass: 'bg-[#c8323a] text-white border-[#881337]',
        nextBtnClass: 'bg-[#ffd166] hover:bg-[#ffe08a] text-[#42131c] border-[#d99b18]',
        activeRing: 'ring-[#ffd166]',
    },
];

// Oyun Atölyesi Çoktan Seçmeli & Şık Butonları (.ct-sik / KAPI_RENK)
export const OYUN_ATOLYESI_OPTION_TILES = [
    {
        card: 'bg-[linear-gradient(rgba(255,255,255,0.26),rgba(255,255,255,0.03)_48%,rgba(0,0,0,0.16)),#2f7be8] border-2 border-white/40 text-white shadow-[0_8px_0_#1b4ca0,0_16px_26px_rgba(0,0,0,0.38)] active:shadow-[0_2px_0_#1b4ca0]',
        badge: 'bg-gradient-to-b from-white to-[#e9e3d3] text-[#1b4ca0] border-0 shadow-[0_3px_0_rgba(0,0,0,0.25)]',
    },
    {
        card: 'bg-[linear-gradient(rgba(255,255,255,0.26),rgba(255,255,255,0.03)_48%,rgba(0,0,0,0.16)),#1f9e66] border-2 border-white/40 text-white shadow-[0_8px_0_#12613e,0_16px_26px_rgba(0,0,0,0.38)] active:shadow-[0_2px_0_#12613e]',
        badge: 'bg-gradient-to-b from-white to-[#e9e3d3] text-[#12613e] border-0 shadow-[0_3px_0_rgba(0,0,0,0.25)]',
    },
    {
        card: 'bg-[linear-gradient(rgba(255,255,255,0.28),rgba(255,255,255,0.04)_48%,rgba(0,0,0,0.14)),#e2a400] border-2 border-white/45 text-[#231903] shadow-[0_8px_0_#9b6b00,0_16px_26px_rgba(0,0,0,0.38)] active:shadow-[0_2px_0_#9b6b00]',
        badge: 'bg-gradient-to-b from-white to-[#e9e3d3] text-[#7a5300] border-0 shadow-[0_3px_0_rgba(0,0,0,0.25)]',
    },
    {
        card: 'bg-[linear-gradient(rgba(255,255,255,0.26),rgba(255,255,255,0.03)_48%,rgba(0,0,0,0.16)),#e5484d] border-2 border-white/40 text-white shadow-[0_8px_0_#8e1f24,0_16px_26px_rgba(0,0,0,0.38)] active:shadow-[0_2px_0_#8e1f24]',
        badge: 'bg-gradient-to-b from-white to-[#e9e3d3] text-[#8e1f24] border-0 shadow-[0_3px_0_rgba(0,0,0,0.25)]',
    },
];
