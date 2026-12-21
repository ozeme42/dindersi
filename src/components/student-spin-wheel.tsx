'use client';

import React, { useMemo } from 'react';
import { Loader2, Sparkles } from 'lucide-react';
import { cn } from '@/lib/utils';
import type { UserProfile } from '@/lib/types';

export const WHEEL_COLORS = [
    '#4f46e5', '#db2777', '#2563eb', '#8b5cf6', '#10b981', '#f59e0b', '#ef4444',
    '#14b8a6', '#64748b', '#ec4899', '#0ea5e9', '#f97316'
];

const WHEEL_RADIUS = 100;
const BULB_COUNT = 24;

function shadeHex(hex: string, amount: number): string {
    const normalized = hex.replace('#', '');
    const full = normalized.length === 3
        ? normalized.split('').map((c) => c + c).join('')
        : normalized;
    const num = parseInt(full, 16);
    let r = (num >> 16) & 255;
    let g = (num >> 8) & 255;
    let b = num & 255;
    if (amount >= 0) {
        r = Math.round(r + (255 - r) * amount);
        g = Math.round(g + (255 - g) * amount);
        b = Math.round(b + (255 - b) * amount);
    } else {
        r = Math.round(r * (1 + amount));
        g = Math.round(g * (1 + amount));
        b = Math.round(b * (1 + amount));
    }
    return `rgb(${r}, ${g}, ${b})`;
}

function polar(angleDeg: number, radius: number): [number, number] {
    const rad = (angleDeg * Math.PI) / 180;
    return [Math.cos(rad) * radius, Math.sin(rad) * radius];
}

function getWheelLabel(name: string, totalSlices: number): string {
    const cleaned = (name || '').trim();
    if (!cleaned) return '?';
    const parts = cleaned.split(/\s+/);
    let label = parts[0];
    if (totalSlices <= 8 && parts.length > 1) {
        label = `${parts[0]} ${parts[parts.length - 1]}`;
    }
    let maxLen = 16;
    if (totalSlices > 8) maxLen = 12;
    if (totalSlices > 16) maxLen = 8;
    if (totalSlices > 32) maxLen = 5;
    if (totalSlices > 56) maxLen = 3;
    if (totalSlices > 80) maxLen = 1;
    if (label.length > maxLen) {
        label = maxLen <= 1 ? label.slice(0, 1) : `${label.slice(0, maxLen - 1)}…`;
    }
    return label.toLocaleUpperCase('tr-TR');
}

export type StudentSpinWheelProps = {
    students: UserProfile[];
    rotation: number;
    isRolling: boolean;
    canSpin: boolean;
    onSpin: () => void;
    tickerRef?: React.RefObject<HTMLDivElement>;
};

export function StudentSpinWheel({
    students,
    rotation,
    isRolling,
    canSpin,
    onSpin,
    tickerRef,
}: StudentSpinWheelProps) {
    const totalSlices = students.length;
    const sliceAngle = 360 / (totalSlices || 1);
    const fontSize = Math.max(2.25, Math.min(7.2, 88 / (totalSlices || 1)));
    const labelRadius = totalSlices > 56 ? 70 : 62;
    const pegRadius = totalSlices > 64 ? 1.35 : 1.7;

    // Dilimler yalnızca öğrenci listesi değiştiğinde yeniden çizilir; dönüşte sadece transform güncellenir.
    const wheelFace = useMemo(() => (
        <svg viewBox="-100 -100 200 200" className="block h-full w-full overflow-visible">
            <defs>
                {students.map((_, index) => {
                    const base = WHEEL_COLORS[index % WHEEL_COLORS.length];
                    return (
                        <linearGradient
                            key={`seg-${index}`}
                            id={`ssw-seg-${index}`}
                            x1="0%"
                            y1="0%"
                            x2="100%"
                            y2="100%"
                        >
                            <stop offset="0%" stopColor={shadeHex(base, 0.3)} />
                            <stop offset="52%" stopColor={base} />
                            <stop offset="100%" stopColor={shadeHex(base, -0.34)} />
                        </linearGradient>
                    );
                })}
                <radialGradient id="ssw-wheel-base" cx="50%" cy="50%" r="50%">
                    <stop offset="0%" stopColor="#1e293b" />
                    <stop offset="100%" stopColor="#020617" />
                </radialGradient>
            </defs>

            <circle r={WHEEL_RADIUS} fill="url(#ssw-wheel-base)" />

            {totalSlices === 1 ? (
                <>
                    <circle r={WHEEL_RADIUS} fill="url(#ssw-seg-0)" />
                    <text
                        x="0"
                        y="-58"
                        textAnchor="middle"
                        dominantBaseline="central"
                        fontSize="5.4"
                        fontWeight={900}
                        fontFamily="system-ui, -apple-system, 'Segoe UI', sans-serif"
                        fill="#ffffff"
                        stroke="rgba(2,6,23,0.55)"
                        strokeWidth="0.6"
                        paintOrder="stroke"
                    >
                        {getWheelLabel(students[0]?.displayName || '', 1)}
                    </text>
                </>
            ) : (
                students.map((student, index) => {
                    const startAngle = index * sliceAngle;
                    const endAngle = (index + 1) * sliceAngle;
                    const [startX, startY] = polar(startAngle, WHEEL_RADIUS);
                    const [endX, endY] = polar(endAngle, WHEEL_RADIUS);
                    const largeArcFlag = endAngle - startAngle > 180 ? 1 : 0;
                    const pathData = `M 0 0 L ${startX} ${startY} A ${WHEEL_RADIUS} ${WHEEL_RADIUS} 0 ${largeArcFlag} 1 ${endX} ${endY} Z`;

                    const midAngle = startAngle + sliceAngle / 2;
                    const midRad = (midAngle * Math.PI) / 180;
                    const flip = Math.cos(midRad) < 0;
                    const label = getWheelLabel(student.displayName || '', totalSlices);

                    const [pegX, pegY] = polar(startAngle, 90);

                    return (
                        <g key={student.uid || index}>
                            <title>{student.displayName}</title>
                            <path
                                d={pathData}
                                fill={`url(#ssw-seg-${index % WHEEL_COLORS.length})`}
                                stroke="#0b1020"
                                strokeWidth="0.9"
                                strokeLinejoin="round"
                            />
                            <path
                                d={pathData}
                                fill="none"
                                stroke="rgba(253,230,138,0.22)"
                                strokeWidth="0.32"
                            />
                            <g transform={`rotate(${midAngle}) translate(${labelRadius} 0)`}>
                                <text
                                    transform={flip ? 'rotate(180)' : undefined}
                                    textAnchor="middle"
                                    dominantBaseline="central"
                                    fontSize={fontSize}
                                    fontWeight={900}
                                    fontFamily="system-ui, -apple-system, 'Segoe UI', sans-serif"
                                    fill="#ffffff"
                                    stroke="rgba(2,6,23,0.55)"
                                    strokeWidth={fontSize < 3 ? 0.38 : 0.55}
                                    paintOrder="stroke"
                                    letterSpacing="0.08"
                                >
                                    {label}
                                </text>
                            </g>
                            {/* İbre pegleri */}
                            <circle
                                cx={pegX}
                                cy={pegY}
                                r={pegRadius}
                                fill="#fef3c7"
                                stroke="#92400e"
                                strokeWidth="0.55"
                            />
                            <circle cx={pegX} cy={pegY} r={pegRadius * 0.35} fill="#ffffff" opacity="0.85" />
                        </g>
                    );
                })
            )}

            <circle r="86" fill="none" stroke="rgba(255,255,255,0.12)" strokeWidth="0.6" />
            <circle r="54" fill="none" stroke="rgba(253,230,138,0.14)" strokeWidth="0.5" />
        </svg>
    ), [students, totalSlices, sliceAngle, fontSize, labelRadius, pegRadius]);

    const frameOverlay = useMemo(() => (
        <svg
            viewBox="-100 -100 200 200"
            className="pointer-events-none absolute inset-0 block h-full w-full drop-shadow-[0_18px_40px_rgba(0,0,0,0.75)]"
        >
            <defs>
                <linearGradient id="ssw-rim-gold" x1="0%" y1="0%" x2="100%" y2="100%">
                    <stop offset="0%" stopColor="#fff7cc" />
                    <stop offset="16%" stopColor="#fbbf24" />
                    <stop offset="34%" stopColor="#92400e" />
                    <stop offset="50%" stopColor="#fde68a" />
                    <stop offset="68%" stopColor="#b45309" />
                    <stop offset="84%" stopColor="#fbbf24" />
                    <stop offset="100%" stopColor="#78350f" />
                </linearGradient>
                <linearGradient id="ssw-rim-inner" x1="0%" y1="0%" x2="100%" y2="100%">
                    <stop offset="0%" stopColor="#fef3c7" stopOpacity="0.85" />
                    <stop offset="45%" stopColor="#b45309" stopOpacity="0.7" />
                    <stop offset="100%" stopColor="#fde68a" stopOpacity="0.8" />
                </linearGradient>
                <radialGradient id="ssw-glass" cx="50%" cy="50%" r="50%">
                    <stop offset="0%" stopColor="#ffffff" stopOpacity="0" />
                    <stop offset="62%" stopColor="#ffffff" stopOpacity="0" />
                    <stop offset="86%" stopColor="#ffffff" stopOpacity="0.05" />
                    <stop offset="100%" stopColor="#020617" stopOpacity="0.5" />
                </radialGradient>
                <radialGradient id="ssw-hub-ring" cx="35%" cy="30%" r="75%">
                    <stop offset="0%" stopColor="#fff7cc" />
                    <stop offset="45%" stopColor="#d97706" />
                    <stop offset="100%" stopColor="#451a03" />
                </radialGradient>
            </defs>

            {/* Dış gövde ve metalik çerçeve */}
            <circle r="99.4" fill="none" stroke="rgba(255,255,255,0.28)" strokeWidth="0.8" />
            <circle r="94" fill="none" stroke="url(#ssw-rim-gold)" strokeWidth="12" />
            <circle r="88" fill="none" stroke="#050816" strokeWidth="3.2" />
            <circle r="88" fill="none" stroke="url(#ssw-rim-inner)" strokeWidth="0.75" />
            <circle r="99.2" fill="none" stroke="rgba(0,0,0,0.55)" strokeWidth="1.2" />

            {/* Işık ampulleri */}
            {Array.from({ length: BULB_COUNT }).map((_, index) => {
                const angle = (index * 360) / BULB_COUNT;
                const [bx, by] = polar(angle, 94);
                const isWarm = index % 2 === 0;
                return (
                    <g
                        key={`bulb-${index}`}
                        className="wheel-bulb"
                        style={{
                            animationDelay: `${(index % 2) * 0.55 + index * 0.02}s`,
                            animationDuration: isRolling ? '0.5s' : '1.2s',
                        }}
                    >
                        <circle
                            cx={bx}
                            cy={by}
                            r="3.1"
                            fill={isWarm ? '#fbbf24' : '#fef9c3'}
                            opacity="0.32"
                        />
                        <circle
                            cx={bx}
                            cy={by}
                            r="1.65"
                            fill={isWarm ? '#fde68a' : '#ffffff'}
                        />
                    </g>
                );
            })}

            {/* Cam yansıması ve iç gölge */}
            <circle r="87.5" fill="url(#ssw-glass)" />
            <path
                d="M -72 -38 A 82 82 0 0 1 38 -72"
                fill="none"
                stroke="rgba(255,255,255,0.24)"
                strokeWidth="4.2"
                strokeLinecap="round"
            />
            <path
                d="M 56 60 A 82 82 0 0 0 76 24"
                fill="none"
                stroke="rgba(255,255,255,0.08)"
                strokeWidth="2.4"
                strokeLinecap="round"
            />

            {/* Merkez göbek tabanı */}
            <circle r="25.5" fill="#050816" stroke="url(#ssw-hub-ring)" strokeWidth="1.6" />
        </svg>
    ), [isRolling]);

    return (
        <div className="relative h-full w-full select-none">
            {/* Arka plan ışıması */}
            <div className="pointer-events-none absolute -inset-[6%] rounded-full bg-[radial-gradient(circle,rgba(251,191,36,0.2)_0%,rgba(99,102,241,0.14)_42%,transparent_70%)] blur-2xl" />

            {/* Dönen çark */}
            <div
                className="absolute inset-[5%] rounded-full"
                style={{
                    transform: `rotate(${rotation}deg)`,
                    willChange: 'transform',
                }}
            >
                {wheelFace}
            </div>

            {/* Sabit metalik çerçeve, ampuller ve cam parlaması */}
            {frameOverlay}

            {/* İbre (Ticker) — üstte, aşağı bakar */}
            <div className="pointer-events-none absolute left-1/2 top-[-5.3%] z-40 w-[13%] min-w-[42px] max-w-[96px] -translate-x-1/2">
                <div
                    ref={tickerRef}
                    className="origin-top transition-transform duration-75 ease-out"
                    style={{ transformOrigin: '50% 18%' }}
                >
                    <svg
                        viewBox="0 0 100 124"
                        className="block h-auto w-full drop-shadow-[0_8px_18px_rgba(0,0,0,0.75)]"
                    >
                        <defs>
                            <linearGradient id="ssw-pointer-gold" x1="0%" y1="0%" x2="0%" y2="100%">
                                <stop offset="0%" stopColor="#fff7cc" />
                                <stop offset="34%" stopColor="#fbbf24" />
                                <stop offset="70%" stopColor="#d97706" />
                                <stop offset="100%" stopColor="#78350f" />
                            </linearGradient>
                            <radialGradient id="ssw-pointer-core" cx="35%" cy="30%" r="75%">
                                <stop offset="0%" stopColor="#fff7cc" />
                                <stop offset="100%" stopColor="#d97706" />
                            </radialGradient>
                        </defs>
                        <path
                            d="M50 118 L22 54 Q50 66 78 54 Z"
                            fill="url(#ssw-pointer-gold)"
                            stroke="#451a03"
                            strokeWidth="3"
                            strokeLinejoin="round"
                        />
                        <path
                            d="M50 106 L32 62 Q50 70 68 62 Z"
                            fill="#fef3c7"
                            opacity="0.62"
                        />
                        <circle
                            cx="50"
                            cy="34"
                            r="30"
                            fill="url(#ssw-pointer-gold)"
                            stroke="#451a03"
                            strokeWidth="3"
                        />
                        <circle cx="50" cy="34" r="21" fill="#0b1020" stroke="#fde68a" strokeWidth="2" />
                        <circle cx="50" cy="34" r="11" fill="url(#ssw-pointer-core)" />
                        <circle cx="43" cy="26" r="3" fill="#ffffff" opacity="0.8" />
                    </svg>
                </div>
            </div>

            {/* Merkez çevirme düğmesi */}
            <button
                type="button"
                onClick={onSpin}
                disabled={!canSpin}
                aria-label={isRolling ? 'Çark dönüyor' : 'Çarkı çevir'}
                title={canSpin ? 'Çarkı Çevir (Boşluk)' : isRolling ? 'Çark dönüyor...' : 'En az 2 öğrenci gerekli'}
                className={cn(
                    'group absolute left-1/2 top-1/2 z-30 aspect-square w-[24%] min-w-[68px] max-w-[150px] -translate-x-1/2 -translate-y-1/2 rounded-full p-[4%]',
                    'bg-[conic-gradient(from_140deg,#fff7cc,#b45309,#fde68a,#92400e,#fef3c7,#b45309,#fff7cc)]',
                    'shadow-[0_10px_30px_rgba(0,0,0,0.7),0_0_34px_rgba(251,191,36,0.35)]',
                    'transition-transform duration-200 hover:scale-[1.04] active:scale-95',
                    'focus-visible:outline-none focus-visible:ring-4 focus-visible:ring-amber-300/80',
                    'disabled:cursor-default disabled:hover:scale-100 disabled:active:scale-100'
                )}
            >
                <span className="flex h-full w-full items-center justify-center rounded-full bg-[radial-gradient(circle_at_32%_24%,#ffffff_0%,#e2e8f0_55%,#94a3b8_100%)] shadow-[inset_0_2px_6px_rgba(255,255,255,0.95),inset_0_-4px_10px_rgba(15,23,42,0.35)]">
                    {isRolling ? (
                        <Loader2 className="h-[38%] w-[38%] animate-spin text-indigo-700" />
                    ) : (
                        <span className="flex flex-col items-center justify-center leading-none">
                            <Sparkles className="mb-[8%] h-[22%] w-[22%] text-amber-500" />
                            <span className="text-[clamp(0.6rem,1.8vw,1.15rem)] font-black tracking-tight text-slate-900 transition-colors group-hover:text-indigo-700">
                                ÇEVİR
                            </span>
                        </span>
                    )}
                </span>
            </button>
        </div>
    );
}
