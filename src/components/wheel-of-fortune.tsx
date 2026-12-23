'use client';

import React, { useState, useRef, useMemo, useEffect, useId } from 'react';
import { cn } from '@/lib/utils';
import { Loader2, Lock, Sparkles } from 'lucide-react';

interface Segment {
  value: number;
  label: string;
  color: string;
}

interface WheelOfFortuneProps {
  segments: Segment[];
  onSpinStart?: () => void;
  onSpinEnd?: (winner: Segment) => void;
  spinDuration?: number; // Saniye
  disabled?: boolean;
}

const SIZE = 500;
const CENTER = 250;
const WHEEL_RADIUS = 208;
const RIM_RADIUS = 232;
const LABEL_RADIUS = 142;

function polarToCartesian(radius: number, angleFromTop: number) {
  const rad = ((angleFromTop - 90) * Math.PI) / 180;
  return {
    x: CENTER + radius * Math.cos(rad),
    y: CENTER + radius * Math.sin(rad),
  };
}

function describeSlice(startAngle: number, endAngle: number) {
  const start = polarToCartesian(WHEEL_RADIUS, startAngle);
  const end = polarToCartesian(WHEEL_RADIUS, endAngle);
  const largeArc = endAngle - startAngle > 180 ? 1 : 0;
  return `M ${CENTER} ${CENTER} L ${start.x} ${start.y} A ${WHEEL_RADIUS} ${WHEEL_RADIUS} 0 ${largeArc} 1 ${end.x} ${end.y} Z`;
}

export function WheelOfFortune({
  segments,
  onSpinStart,
  onSpinEnd,
  spinDuration = 8,
  disabled = false,
}: WheelOfFortuneProps) {
  const [isSpinning, setIsSpinning] = useState(false);
  const [rotation, setRotation] = useState(0);

  // Önceki kazananı hatırlamak için (aynı sonucun tekrar gelmemesi için)
  const lastWinnerIndex = useRef<number | null>(null);
  const timeoutRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const gradientId = useId().replace(/:/g, '');

  const numSegments = Math.max(segments.length, 1);
  const sliceAngle = 360 / numSegments;

  useEffect(() => {
    return () => {
      if (timeoutRef.current) clearTimeout(timeoutRef.current);
    };
  }, []);

  const bulbPositions = useMemo(() => {
    const count = 24;
    return Array.from({ length: count }, (_, index) => {
      const angle = (360 / count) * index;
      return {
        ...polarToCartesian(RIM_RADIUS, angle),
        delay: `${(index % 4) * 0.28}s`,
      };
    });
  }, []);

  const handleSpin = () => {
    if (isSpinning || disabled || segments.length === 0) return;

    setIsSpinning(true);
    if (onSpinStart) onSpinStart();

    let newWinnerIndex: number;
    if (numSegments > 1) {
      do {
        newWinnerIndex = Math.floor(Math.random() * numSegments);
      } while (newWinnerIndex === lastWinnerIndex.current);
    } else {
      newWinnerIndex = 0;
    }
    lastWinnerIndex.current = newWinnerIndex;

    const spinRounds = 5 + Math.floor(Math.random() * 4); // 5 ila 8 tur
    const winnerCenterAngle = newWinnerIndex * sliceAngle + sliceAngle / 2;

    // İbre tepede (0 derece). Çark saat yönünde dönerken dilim merkezinin
    // ibrenin altına gelmesi için hedef açı: 360 - winnerCenterAngle.
    const currentMod = ((rotation % 360) + 360) % 360;
    const desiredMod = ((360 - winnerCenterAngle) % 360 + 360) % 360;
    const delta = (desiredMod - currentMod + 360) % 360;
    const finalRotation = rotation + spinRounds * 360 + delta;

    setRotation(finalRotation);

    timeoutRef.current = setTimeout(() => {
      setIsSpinning(false);
      if (onSpinEnd) onSpinEnd(segments[newWinnerIndex]);
    }, spinDuration * 1000);
  };

  return (
    <div className="relative mx-auto aspect-square w-full max-w-[500px] select-none p-1 sm:p-2">
      {/* İbre */}
      <div className="absolute left-1/2 top-0 z-30 -translate-x-1/2 -translate-y-[6%] sm:-translate-y-[8%]">
        <svg
          width="58"
          height="70"
          viewBox="0 0 54 66"
          className="h-12 w-auto drop-shadow-[0_8px_14px_rgba(0,0,0,0.5)] sm:h-16"
          aria-hidden="true"
        >
          <defs>
            <linearGradient id={`${gradientId}-pointer`} x1="0" y1="0" x2="1" y2="1">
              <stop offset="0%" stopColor="#fef3c7" />
              <stop offset="45%" stopColor="#fbbf24" />
              <stop offset="100%" stopColor="#b45309" />
            </linearGradient>
          </defs>
          <path
            d="M27 64 L5 25 Q1 8 16 8 H38 Q53 8 49 25 Z"
            fill={`url(#${gradientId}-pointer)`}
            stroke="rgba(255,255,255,0.75)"
            strokeWidth="1.5"
          />
          <circle cx="27" cy="25" r="8" fill="#0f172a" opacity="0.9" />
          <circle cx="27" cy="25" r="3.5" fill="#fde68a" />
        </svg>
      </div>

      <svg
        viewBox={`0 0 ${SIZE} ${SIZE}`}
        className="h-full w-full overflow-visible drop-shadow-[0_26px_45px_rgba(0,0,0,0.45)]"
        role="img"
        aria-label="Şans çarkı"
      >
        <defs>
          <linearGradient id={`${gradientId}-rim`} x1="0" y1="0" x2="1" y2="1">
            <stop offset="0%" stopColor="#fef3c7" />
            <stop offset="28%" stopColor="#fbbf24" />
            <stop offset="52%" stopColor="#b45309" />
            <stop offset="76%" stopColor="#f59e0b" />
            <stop offset="100%" stopColor="#fde68a" />
          </linearGradient>
          <radialGradient id={`${gradientId}-gloss`} cx="32%" cy="24%" r="75%">
            <stop offset="0%" stopColor="rgba(255,255,255,0.42)" />
            <stop offset="32%" stopColor="rgba(255,255,255,0.12)" />
            <stop offset="68%" stopColor="rgba(255,255,255,0)" />
            <stop offset="100%" stopColor="rgba(0,0,0,0.32)" />
          </radialGradient>
          <radialGradient id={`${gradientId}-inner-shadow`} cx="50%" cy="50%" r="50%">
            <stop offset="78%" stopColor="rgba(0,0,0,0)" />
            <stop offset="100%" stopColor="rgba(0,0,0,0.38)" />
          </radialGradient>
          <radialGradient id={`${gradientId}-hub`} cx="35%" cy="28%" r="75%">
            <stop offset="0%" stopColor="#334155" />
            <stop offset="55%" stopColor="#0f172a" />
            <stop offset="100%" stopColor="#020617" />
          </radialGradient>
        </defs>

        {/* Dış altın çerçeve */}
        <circle
          cx={CENTER}
          cy={CENTER}
          r={RIM_RADIUS}
          fill="none"
          stroke={`url(#${gradientId}-rim)`}
          strokeWidth="16"
        />
        <circle
          cx={CENTER}
          cy={CENTER}
          r={RIM_RADIUS - 11}
          fill="none"
          stroke="rgba(15,23,42,0.55)"
          strokeWidth="3"
        />
        <circle
          cx={CENTER}
          cy={CENTER}
          r={RIM_RADIUS + 11}
          fill="none"
          stroke="rgba(255,255,255,0.28)"
          strokeWidth="1.5"
        />

        {/* Çerçeve ampulleri */}
        {bulbPositions.map((bulb, index) => (
          <g key={index}>
            <circle
              cx={bulb.x}
              cy={bulb.y}
              r="7.5"
              fill="rgba(253,230,138,0.18)"
              className="wheel-bulb"
              style={{ animationDelay: bulb.delay }}
            />
            <circle
              cx={bulb.x}
              cy={bulb.y}
              r="3.6"
              fill="#fffbeb"
              className="wheel-bulb"
              style={{ animationDelay: bulb.delay }}
            />
          </g>
        ))}

        {/* Dönen çark */}
        <g
          style={{
            transform: `rotate(${rotation}deg)`,
            transformOrigin: `${CENTER}px ${CENTER}px`,
            transition: `transform ${spinDuration}s cubic-bezier(0.12, 0.72, 0.08, 1)`,
          }}
        >
          <circle cx={CENTER} cy={CENTER} r={WHEEL_RADIUS} fill="#0f172a" />

          {segments.map((segment, index) => {
            const startAngle = index * sliceAngle;
            const endAngle = (index + 1) * sliceAngle;
            return (
              <path
                key={`slice-${index}`}
                d={describeSlice(startAngle, endAngle)}
                fill={segment.color}
                stroke="rgba(15,23,42,0.45)"
                strokeWidth="2.5"
              />
            );
          })}

          {/* Derinlik ve parlama katmanları */}
          <circle cx={CENTER} cy={CENTER} r={WHEEL_RADIUS} fill={`url(#${gradientId}-gloss)`} />
          <circle
            cx={CENTER}
            cy={CENTER}
            r={WHEEL_RADIUS}
            fill={`url(#${gradientId}-inner-shadow)`}
          />
          <circle
            cx={CENTER}
            cy={CENTER}
            r={WHEEL_RADIUS - 5}
            fill="none"
            stroke="rgba(255,255,255,0.22)"
            strokeWidth="1.5"
          />

          {segments.map((segment, index) => {
            const midAngle = index * sliceAngle + sliceAngle / 2;
            const midAngleFromXAxis = midAngle - 90;
            const normalized = ((midAngleFromXAxis % 360) + 360) % 360;
            const flip = normalized > 90 && normalized < 270;
            const radius = LABEL_RADIUS;
            const textRotation = flip ? midAngleFromXAxis + 180 : midAngleFromXAxis;

            return (
              <g
                key={`label-${index}`}
                transform={`rotate(${textRotation} ${CENTER} ${CENTER})`}
              >
                <text
                  x={flip ? CENTER - radius : CENTER + radius}
                  y={CENTER}
                  textAnchor="middle"
                  dominantBaseline="middle"
                  fill="#ffffff"
                  stroke="rgba(2,6,23,0.55)"
                  strokeWidth="3.5"
                  paintOrder="stroke"
                  fontSize="20"
                  fontWeight="900"
                  letterSpacing="0.2px"
                  style={{
                    fontFamily: 'var(--font-outfit), Outfit, sans-serif',
                  }}
                >
                  {segment.label}
                </text>
              </g>
            );
          })}
        </g>

        {/* Orta göbek tabanı */}
        <circle cx={CENTER} cy={CENTER} r="70" fill={`url(#${gradientId}-hub)`} />
        <circle
          cx={CENTER}
          cy={CENTER}
          r="70"
          fill="none"
          stroke={`url(#${gradientId}-rim)`}
          strokeWidth="5"
        />
        <circle
          cx={CENTER}
          cy={CENTER}
          r="63"
          fill="none"
          stroke="rgba(255,255,255,0.12)"
          strokeWidth="1.5"
        />
      </svg>

      {/* Orta buton */}
      <button
        type="button"
        onClick={handleSpin}
        disabled={isSpinning || disabled}
        aria-label={disabled ? 'Çark kilitli' : 'Çarkı çevir'}
        className={cn(
          'absolute left-1/2 top-1/2 z-40 flex h-[76px] w-[76px] -translate-x-1/2 -translate-y-1/2 flex-col items-center justify-center gap-0.5 rounded-full sm:h-[94px] sm:w-[94px]',
          'border-[3px] border-amber-300/85 bg-gradient-to-br from-slate-800 via-slate-900 to-slate-950 text-amber-100',
          'shadow-[0_0_0_4px_rgba(15,23,42,0.55),0_0_28px_rgba(251,191,36,0.35),inset_0_1px_0_rgba(255,255,255,0.16)]',
          'transition-all duration-200 hover:scale-105 hover:border-amber-200 hover:shadow-[0_0_0_4px_rgba(15,23,42,0.55),0_0_38px_rgba(251,191,36,0.55),inset_0_1px_0_rgba(255,255,255,0.2)]',
          'active:scale-95 focus-visible:outline-none focus-visible:ring-4 focus-visible:ring-amber-300/50',
          isSpinning && 'scale-100 cursor-wait',
          disabled && !isSpinning && 'cursor-not-allowed opacity-85 hover:scale-100 hover:border-amber-300/85 hover:shadow-[0_0_0_4px_rgba(15,23,42,0.55),0_0_28px_rgba(251,191,36,0.35),inset_0_1px_0_rgba(255,255,255,0.16)]'
        )}
      >
        {isSpinning ? (
          <Loader2 className="h-7 w-7 animate-spin text-amber-200 sm:h-8 sm:w-8" />
        ) : disabled ? (
          <Lock className="h-6 w-6 text-slate-400 sm:h-7 sm:w-7" />
        ) : (
          <>
            <Sparkles className="h-4 w-4 text-amber-300 sm:h-5 sm:w-5" />
            <span className="font-headline text-[10px] font-black tracking-[0.16em] text-amber-100 sm:text-xs">
              ÇEVİR
            </span>
          </>
        )}
      </button>
    </div>
  );
}
