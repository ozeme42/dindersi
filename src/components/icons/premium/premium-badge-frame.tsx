import React, { useId } from 'react';
import { cn } from '@/lib/utils';

export type BadgeFrameTheme =
  | 'gold'
  | 'emerald'
  | 'neon'
  | 'sky'
  | 'rose'
  | 'violet';

const uidSafe = (raw: string) => raw.replace(/[^a-zA-Z0-9_-]/g, '');

const FRAME_PALETTES: Record<
  BadgeFrameTheme,
  {
    rim: [string, string, string, string, string];
    glow: string;
    dot: string;
  }
> = {
  gold: {
    rim: ['#FFFBEB', '#FDE68A', '#F59E0B', '#B45309', '#78350F'],
    glow: 'rgba(245,158,11,0.35)',
    dot: '#FFFBEB',
  },
  emerald: {
    rim: ['#ECFDF5', '#A7F3D0', '#34D399', '#059669', '#064E3B'],
    glow: 'rgba(16,185,129,0.35)',
    dot: '#ECFDF5',
  },
  neon: {
    rim: ['#F5F3FF', '#C4B5FD', '#8B5CF6', '#22D3EE', '#312E81'],
    glow: 'rgba(139,92,246,0.38)',
    dot: '#F5F3FF',
  },
  sky: {
    rim: ['#F0F9FF', '#BAE6FD', '#38BDF8', '#2563EB', '#1E3A8A'],
    glow: 'rgba(56,189,248,0.35)',
    dot: '#F0F9FF',
  },
  rose: {
    rim: ['#FFF1F2', '#FECDD3', '#FB7185', '#E11D48', '#881337'],
    glow: 'rgba(244,63,94,0.35)',
    dot: '#FFF1F2',
  },
  violet: {
    rim: ['#FAF5FF', '#E9D5FF', '#C084FC', '#9333EA', '#581C87'],
    glow: 'rgba(168,85,247,0.35)',
    dot: '#FAF5FF',
  },
};

export function withPremiumFrame(
  Badge: React.ComponentType<{ className?: string }>,
  theme: BadgeFrameTheme
) {
  const palette = FRAME_PALETTES[theme];

  const FramedBadge = ({ className }: { className?: string }) => {
    const id = uidSafe(useId());
    const dots = [0, 90, 180, 270].map((deg) => {
      const rad = (deg * Math.PI) / 180;
      return {
        x: (32 + Math.cos(rad) * 27.7).toFixed(2),
        y: (32 + Math.sin(rad) * 27.7).toFixed(2),
      };
    });

    return (
      <span
        className={cn('relative inline-flex h-full w-full items-center justify-center', className)}
        style={{ filter: `drop-shadow(0 3px 6px ${palette.glow})` }}
      >
        <svg viewBox="0 0 64 64" className="absolute inset-0 h-full w-full" aria-hidden="true">
          <defs>
            <linearGradient id={`${id}-rim`} x1="0%" y1="0%" x2="100%" y2="100%">
              <stop offset="0%" stopColor={palette.rim[0]} />
              <stop offset="30%" stopColor={palette.rim[1]} />
              <stop offset="58%" stopColor={palette.rim[2]} />
              <stop offset="82%" stopColor={palette.rim[3]} />
              <stop offset="100%" stopColor={palette.rim[4]} />
            </linearGradient>
            <linearGradient id={`${id}-shine`} x1="0%" y1="0%" x2="0%" y2="100%">
              <stop offset="0%" stopColor="#FFFFFF" stopOpacity="0.85" />
              <stop offset="48%" stopColor="#FFFFFF" stopOpacity="0.12" />
              <stop offset="100%" stopColor="#FFFFFF" stopOpacity="0" />
            </linearGradient>
            <radialGradient id={`${id}-back`} cx="50%" cy="32%" r="72%">
              <stop offset="0%" stopColor="#FFFFFF" />
              <stop offset="70%" stopColor={palette.rim[1]} />
              <stop offset="100%" stopColor={palette.rim[2]} />
            </radialGradient>
          </defs>

          <circle cx="32" cy="32" r="30.6" fill={`url(#${id}-back)`} />
          <circle cx="32" cy="32" r="29.6" fill={`url(#${id}-rim)`} />
          <circle
            cx="32"
            cy="32"
            r="28.5"
            fill="none"
            stroke="#FFFFFF"
            strokeOpacity="0.6"
            strokeWidth="0.7"
          />
          <path
            d="M9.4 20.5 A24.5 24.5 0 0 1 43.5 9.4"
            fill="none"
            stroke={`url(#${id}-shine)`}
            strokeWidth="2.2"
            strokeLinecap="round"
          />
          <circle cx="32" cy="32" r="26.1" fill="#0F172A" fillOpacity="0.24" />
          <circle cx="32" cy="32" r="25.3" fill="#FFFFFF" />

          {dots.map((dot, index) => (
            <g key={index}>
              <circle cx={dot.x} cy={dot.y} r="1.35" fill="#0F172A" fillOpacity="0.22" />
              <circle cx={dot.x} cy={dot.y} r="1.05" fill={palette.dot} />
            </g>
          ))}
        </svg>

        <span className="absolute inset-[11.5%] overflow-hidden rounded-full shadow-[inset_0_2px_7px_rgba(15,23,42,0.3)]">
          <Badge className="h-full w-full" />
          <span className="pointer-events-none absolute inset-0 rounded-full bg-[linear-gradient(135deg,rgba(255,255,255,0.42)_0%,rgba(255,255,255,0.14)_25%,rgba(255,255,255,0)_48%)]" />
          <span className="pointer-events-none absolute inset-0 rounded-full ring-1 ring-inset ring-white/50" />
        </span>

        <svg
          viewBox="0 0 64 64"
          className="pointer-events-none absolute inset-0 h-full w-full"
          aria-hidden="true"
        >
          <path
            d="M51.5 6.8 L52.4 9.1 L54.7 10 L52.4 10.9 L51.5 13.2 L50.6 10.9 L48.3 10 L50.6 9.1 Z"
            fill="#FFFFFF"
            fillOpacity="0.92"
          />
          <circle cx="11.5" cy="46.5" r="1" fill="#FFFFFF" fillOpacity="0.75" />
        </svg>
      </span>
    );
  };

  FramedBadge.displayName = `FramedBadge(${Badge.displayName || Badge.name || 'Badge'})`;
  return FramedBadge;
}
