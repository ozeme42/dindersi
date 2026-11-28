'use client';

import React from 'react';

export interface SceneConfig {
    id: string;
    name: string;
    realmTitle: string;
    bgGradient: string;
    ambientGlow: string;
    accentColor: string;
    borderColor: string;
    themeKey: 'sapphire' | 'amber' | 'emerald' | 'amethyst' | 'ruby' | 'gold';
    motifIcon: string;
}

export const PRESENTATION_SCENES: SceneConfig[] = [
    // 0: Hilal Meydanı (Mavi/Safir)
    {
        id: 'hilal-meydani',
        name: 'Hilal Meydanı',
        realmTitle: '1. Sahne: Hilal Meydanı & Cami-i Kebir',
        bgGradient: 'radial-gradient(ellipse 120% 90% at 50% -10%, #1e40af 0%, #0f172a 55%, #020617 100%)',
        ambientGlow: 'rgba(56, 189, 248, 0.35)',
        accentColor: '#38bdf8',
        borderColor: '#0284c7',
        themeKey: 'sapphire',
        motifIcon: '🌙',
    },
    // 1: Altın Kütüphane (Amber/Altın)
    {
        id: 'altin-kutuphane',
        name: 'Altın Meclis',
        realmTitle: '2. Sahne: Altın İlim Meclisi & Kütüphane',
        bgGradient: 'radial-gradient(ellipse 120% 90% at 50% -10%, #b45309 0%, #451a03 55%, #180600 100%)',
        ambientGlow: 'rgba(245, 158, 11, 0.4)',
        accentColor: '#f59e0b',
        borderColor: '#d97706',
        themeKey: 'amber',
        motifIcon: '📜',
    },
    // 2: Zümrüt Vaha (Yeşil/Zümrüt)
    {
        id: 'zumrut-vaha',
        name: 'Zümrüt Vaha',
        realmTitle: '3. Sahne: Zümrüt Vaha & Hayat Pınarı',
        bgGradient: 'radial-gradient(ellipse 120% 90% at 50% -10%, #047857 0%, #064e3b 55%, #022c22 100%)',
        ambientGlow: 'rgba(16, 185, 129, 0.4)',
        accentColor: '#10b981',
        borderColor: '#059669',
        themeKey: 'emerald',
        motifIcon: '🌴',
    },
    // 3: Gök Kubbe (Mor/Ametist)
    {
        id: 'gok-kubbe',
        name: 'Gök Kubbe',
        realmTitle: '4. Sahne: Gök Kubbe & Tefekkür Rasathanesi',
        bgGradient: 'radial-gradient(ellipse 120% 90% at 50% -10%, #6d28d9 0%, #3b0764 55%, #160228 100%)',
        ambientGlow: 'rgba(192, 132, 252, 0.4)',
        accentColor: '#c084fc',
        borderColor: '#9333ea',
        themeKey: 'amethyst',
        motifIcon: '✨',
    },
    // 4: Şafak Sarayı (Kırmızı/Yakut)
    {
        id: 'hikmet-sarayi',
        name: 'Hikmet Sarayı',
        realmTitle: '5. Sahne: Şafak Vakti & Hikmet Sarayı',
        bgGradient: 'radial-gradient(ellipse 120% 90% at 50% -10%, #be123c 0%, #4c0519 55%, #200109 100%)',
        ambientGlow: 'rgba(251, 113, 133, 0.4)',
        accentColor: '#fb7185',
        borderColor: '#e11d48',
        themeKey: 'ruby',
        motifIcon: '🌅',
    },
    // 5: Hazine Odası (Altın/Topaz)
    {
        id: 'hazine-odasi',
        name: 'Hazine Odası',
        realmTitle: '6. Sahne: Salih Ameller Hazine Sandığı',
        bgGradient: 'radial-gradient(ellipse 120% 90% at 50% -10%, #d97706 0%, #1e1b4b 55%, #09051c 100%)',
        ambientGlow: 'rgba(251, 191, 36, 0.45)',
        accentColor: '#fbbf24',
        borderColor: '#f59e0b',
        themeKey: 'gold',
        motifIcon: '🏆',
    },
];

export function getSceneForStep(stepIndex: number): SceneConfig {
    return PRESENTATION_SCENES[stepIndex % PRESENTATION_SCENES.length];
}

/**
 * Geometric 8-pointed Seljuk star emblem rendered as crisp inline SVG.
 */
function SeljukStarSvg({ className, color = 'currentColor' }: { className?: string; color?: string }) {
    return (
        <svg viewBox="0 0 120 120" fill="none" className={className} aria-hidden="true">
            <rect
                x="24"
                y="24"
                width="72"
                height="72"
                stroke={color}
                strokeWidth="1.5"
            />
            <rect
                x="24"
                y="24"
                width="72"
                height="72"
                transform="rotate(45 60 60)"
                stroke={color}
                strokeWidth="1.5"
            />
            <circle cx="60" cy="60" r="22" stroke={color} strokeWidth="1.2" strokeDasharray="3 4" />
            <circle cx="60" cy="60" r="6" stroke={color} strokeWidth="1.5" />
        </svg>
    );
}

/**
 * Corner Islamic tezhip / girih ornament for framed stage aesthetics.
 */
function TezhipCornerSvg({ className, flipX = false, flipY = false }: { className?: string; flipX?: boolean; flipY?: boolean }) {
    const scaleX = flipX ? -1 : 1;
    const scaleY = flipY ? -1 : 1;
    return (
        <svg
            viewBox="0 0 140 140"
            fill="none"
            className={className}
            style={{ transform: `scale(${scaleX}, ${scaleY})` }}
            aria-hidden="true"
        >
            <path
                d="M12 128 L12 24 Q12 12 24 12 L128 12"
                stroke="#b8892c"
                strokeWidth="1.75"
                strokeOpacity="0.45"
            />
            <path
                d="M20 96 L20 28 Q20 20 28 20 L96 20"
                stroke="#b8892c"
                strokeWidth="1"
                strokeOpacity="0.3"
            />
            <path
                d="M12 52 C28 52 38 42 52 12"
                stroke="#0f766e"
                strokeWidth="1.25"
                strokeOpacity="0.28"
            />
            <polygon
                points="28,28 36,22 44,28 36,34"
                fill="#c89a38"
                fillOpacity="0.35"
            />
            <circle cx="20" cy="20" r="3" fill="#0f766e" fillOpacity="0.35" />
        </svg>
    );
}

/**
 * Premium Museum/Keynote backdrop for the `editorial-gold` theme.
 */
export function EditorialIlluminationBackground() {
    return (
        <div className="absolute inset-0 pointer-events-none overflow-hidden z-0">
            {/* 1. Sıcak Fildişi Parşömen Zemin */}
            <div
                className="absolute inset-0"
                style={{
                    background: 'radial-gradient(ellipse 120% 90% at 50% -12%, #fffdf8 0%, #f7f1e3 54%, #ede3cf 100%)',
                }}
            />

            {/* 2. Üstten Zümrüt & Altın Sahne Işığı */}
            <div
                className="absolute top-0 left-1/2 -translate-x-1/2 w-[125vw] max-w-[1600px] h-[44vh] blur-[80px] opacity-65"
                style={{
                    background: 'radial-gradient(ellipse 75% 60% at 50% 0%, rgba(202, 138, 4, 0.14), rgba(15, 118, 110, 0.08) 52%, transparent 80%)',
                }}
            />

            {/* 3. İnce Kağıt Dokusu & Altın Yıldız Filigran */}
            <div
                className="absolute inset-0 opacity-[0.35]"
                style={{
                    backgroundImage: 'radial-gradient(rgba(146, 112, 42, 0.12) 1px, transparent 1px)',
                    backgroundSize: '28px 28px',
                    maskImage: 'radial-gradient(ellipse 82% 72% at 50% 45%, black 35%, transparent 90%)',
                }}
            />

            {/* 4. Merkez Altın Selçuklu Yıldızı Filigranı */}
            <div className="absolute inset-0 flex items-center justify-center opacity-[0.045]">
                <SeljukStarSvg className="w-[560px] h-[560px] text-[#92691e]" />
            </div>

            {/* 5. Dört Köşe Zarif Tezhip Çerçeve Süslemesi */}
            <TezhipCornerSvg className="absolute top-3 left-3 w-28 h-28 sm:w-36 sm:h-36" />
            <TezhipCornerSvg className="absolute top-3 right-3 w-28 h-28 sm:w-36 sm:h-36" flipX />
            <TezhipCornerSvg className="absolute bottom-3 left-3 w-28 h-28 sm:w-36 sm:h-36" flipY />
            <TezhipCornerSvg className="absolute bottom-3 right-3 w-28 h-28 sm:w-36 sm:h-36" flipX flipY />
        </div>
    );
}

/**
 * Layered panoramic SVG skyline & geometric star background for `game-3d` scenes.
 */
export function PresentationSceneBackground({
    stepIndex,
}: {
    stepIndex: number;
}) {
    const scene = getSceneForStep(stepIndex);

    return (
        <div className="absolute inset-0 pointer-events-none overflow-hidden transition-all duration-700 z-0">
            {/* 1. Temel Sahne Radyal Renk Geçişi */}
            <div
                className="absolute inset-0 transition-all duration-700"
                style={{
                    background: scene.bgGradient,
                }}
            />

            {/* 2. Tepe Işık Spotu */}
            <div
                className="absolute top-0 left-1/2 -translate-x-1/2 w-[140vw] max-w-[1700px] h-[58vh] pointer-events-none transition-all duration-700 blur-[85px]"
                style={{
                    background: `radial-gradient(ellipse 80% 60% at 50% 0%, ${scene.ambientGlow}, transparent 75%)`,
                }}
            />

            {/* 3. İslami Geometrik Girih Ağı */}
            <div
                className="absolute inset-0 opacity-[0.06] pointer-events-none"
                style={{
                    backgroundImage: `
                        radial-gradient(circle at 50% 50%, rgba(255,255,255,0.45) 1px, transparent 1px),
                        linear-gradient(45deg, rgba(255,255,255,0.12) 25%, transparent 25%, transparent 75%, rgba(255,255,255,0.12) 75%),
                        linear-gradient(-45deg, rgba(255,255,255,0.12) 25%, transparent 25%, transparent 75%, rgba(255,255,255,0.12) 75%)
                    `,
                    backgroundSize: '38px 38px, 38px 38px, 38px 38px',
                }}
            />

            {/* 4. Tepe Merkez Yıldız Rozeti & Sahne Amblemi */}
            <div className="absolute -top-20 left-1/2 -translate-x-1/2 opacity-[0.14] pointer-events-none">
                <SeljukStarSvg className="w-80 h-80" color={scene.accentColor} />
            </div>

            {/* 5. Katmanlı Vektörel İslami Mimari Ufuk Silüeti (Emoji yerine temiz SVG) */}
            <svg
                viewBox="0 0 1600 260"
                preserveAspectRatio="none"
                className="absolute bottom-0 left-0 right-0 w-full h-48 sm:h-56 pointer-events-none opacity-45"
                aria-hidden="true"
            >
                <defs>
                    <linearGradient id={`skyline-grad-${scene.themeKey}`} x1="0" y1="0" x2="0" y2="1">
                        <stop offset="0%" stopColor={scene.accentColor} stopOpacity="0.22" />
                        <stop offset="55%" stopColor="#020617" stopOpacity="0.85" />
                        <stop offset="100%" stopColor="#020617" stopOpacity="0.98" />
                    </linearGradient>
                </defs>

                {/* Arka Ufuk Tepeleri & Kemerli Revaklar */}
                <path
                    d="M0 260 L0 190 Q120 155 240 190 Q360 150 480 195 Q640 140 800 185 Q960 140 1120 195 Q1240 150 1360 190 Q1480 155 1600 190 L1600 260 Z"
                    fill="#020617"
                    fillOpacity="0.5"
                />

                {/* Sol Minare ve Selvi Ağaçları */}
                <g fill={`url(#skyline-grad-${scene.themeKey})`}>
                    <ellipse cx="75" cy="192" rx="14" ry="44" />
                    <ellipse cx="115" cy="202" rx="12" ry="36" />
                    <rect x="148" y="88" width="18" height="172" rx="2" />
                    <rect x="142" y="118" width="30" height="6" rx="3" />
                    <rect x="144" y="156" width="26" height="5" rx="2" />
                    <path d="M148 88 L157 46 L166 88 Z" />
                    <circle cx="157" cy="40" r="3.5" fill={scene.accentColor} fillOpacity="0.7" />
                </g>

                {/* Merkez Büyük Kubbe, Yan Kubbeler & Kemerli Avlu */}
                <g fill={`url(#skyline-grad-${scene.themeKey})`}>
                    <path d="M590 260 L590 182 Q635 128 680 182 L680 260 Z" />
                    <path d="M920 260 L920 182 Q965 128 1010 182 L1010 260 Z" />
                    <path d="M670 260 L670 154 Q800 42 930 154 L930 260 Z" />
                    <line x1="800" y1="84" x2="800" y2="54" stroke={scene.accentColor} strokeWidth="3" strokeOpacity="0.85" />
                    <path
                        d="M806 50 A8 8 0 1 0 806 64 A6 6 0 1 1 806 50 Z"
                        fill={scene.accentColor}
                        fillOpacity="0.85"
                    />
                    {/* Kemerli Pencereler */}
                    {[715, 755, 795, 835, 875].map((wx) => (
                        <path
                            key={wx}
                            d={`M${wx} 230 L${wx} 202 Q${wx + 10} 188 ${wx + 20} 202 L${wx + 20} 230 Z`}
                            fill={scene.accentColor}
                            fillOpacity="0.22"
                        />
                    ))}
                </g>

                {/* Sağ Minare & Selvi Silüeti */}
                <g fill={`url(#skyline-grad-${scene.themeKey})`}>
                    <rect x="1434" y="88" width="18" height="172" rx="2" />
                    <rect x="1428" y="118" width="30" height="6" rx="3" />
                    <rect x="1430" y="156" width="26" height="5" rx="2" />
                    <path d="M1434 88 L1443 46 L1452 88 Z" />
                    <circle cx="1443" cy="40" r="3.5" fill={scene.accentColor} fillOpacity="0.7" />
                    <ellipse cx="1485" cy="202" rx="12" ry="36" />
                    <ellipse cx="1525" cy="192" rx="14" ry="44" />
                </g>
            </svg>

            {/* 6. Sahneye Özgü Zarif Vektörel Asılı Kandiller (Sol & Sağ) */}
            <svg viewBox="0 0 80 140" className="hidden md:block absolute top-14 left-10 w-12 h-24 opacity-40" aria-hidden="true">
                <line x1="40" y1="0" x2="40" y2="54" stroke={scene.accentColor} strokeWidth="1.5" />
                <path d="M26 54 Q40 42 54 54 L49 92 Q40 106 31 92 Z" fill={scene.accentColor} fillOpacity="0.22" stroke={scene.accentColor} strokeWidth="1.5" />
                <circle cx="40" cy="74" r="6" fill="#fef08a" fillOpacity="0.75" />
            </svg>
            <svg viewBox="0 0 80 140" className="hidden md:block absolute top-14 right-10 w-12 h-24 opacity-40" aria-hidden="true">
                <line x1="40" y1="0" x2="40" y2="54" stroke={scene.accentColor} strokeWidth="1.5" />
                <path d="M26 54 Q40 42 54 54 L49 92 Q40 106 31 92 Z" fill={scene.accentColor} fillOpacity="0.22" stroke={scene.accentColor} strokeWidth="1.5" />
                <circle cx="40" cy="74" r="6" fill="#fef08a" fillOpacity="0.75" />
            </svg>

            {/* 7. Parıltılı Yıldız Parçacıkları */}
            {[
                { left: '12%', top: '20%', size: '3px', delay: '0s' },
                { left: '24%', top: '34%', size: '4px', delay: '1.1s' },
                { left: '38%', top: '16%', size: '3px', delay: '0.5s' },
                { left: '62%', top: '18%', size: '3px', delay: '0.9s' },
                { left: '78%', top: '31%', size: '4px', delay: '1.7s' },
                { left: '88%', top: '15%', size: '3px', delay: '0.3s' },
            ].map((p, i) => (
                <div
                    key={i}
                    className="absolute rounded-full bg-white opacity-75"
                    style={{
                        left: p.left,
                        top: p.top,
                        width: p.size,
                        height: p.size,
                        animation: `twinkle 2.8s infinite ease-in-out ${p.delay}`,
                        boxShadow: `0 0 8px 2px ${scene.accentColor}`,
                    }}
                />
            ))}
        </div>
    );
}
