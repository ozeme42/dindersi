import React, { useId } from 'react';
import { cn } from '@/lib/utils';

type BadgeProps = { className?: string };
const uidSafe = (raw: string) => raw.replace(/[^a-zA-Z0-9_-]/g, '');

// 1. Zemzem Bereketi — Gerçekçi Pirinç İbrik, Berrak Su & Zümrüt Sırlı Zemin
export const PremiumZemzemBadge = ({ className }: BadgeProps) => {
  const id = uidSafe(useId());
  return (
    <svg viewBox="0 0 64 64" className={cn('w-full h-full', className)}>
      <defs>
        <radialGradient id={`${id}-bg`} cx="46%" cy="30%" r="82%">
          <stop offset="0%" stopColor="#ECFEFF" />
          <stop offset="42%" stopColor="#A5F3FC" />
          <stop offset="78%" stopColor="#0E7490" />
          <stop offset="100%" stopColor="#083344" />
        </radialGradient>
        <radialGradient id={`${id}-halo`} cx="50%" cy="50%" r="50%">
          <stop offset="0%" stopColor="#FFFFFF" stopOpacity="0.9" />
          <stop offset="58%" stopColor="#CFFAFE" stopOpacity="0.35" />
          <stop offset="100%" stopColor="#CFFAFE" stopOpacity="0" />
        </radialGradient>
        <linearGradient id={`${id}-gold`} x1="0%" y1="0%" x2="100%" y2="0%">
          <stop offset="0%" stopColor="#6B3D03" />
          <stop offset="22%" stopColor="#C98A0B" />
          <stop offset="46%" stopColor="#FFF7CC" />
          <stop offset="68%" stopColor="#E9A91C" />
          <stop offset="100%" stopColor="#7A4604" />
        </linearGradient>
        <linearGradient id={`${id}-goldV`} x1="0%" y1="0%" x2="0%" y2="100%">
          <stop offset="0%" stopColor="#FFFBD6" />
          <stop offset="40%" stopColor="#F2C144" />
          <stop offset="76%" stopColor="#C8860A" />
          <stop offset="100%" stopColor="#7A4604" />
        </linearGradient>
        <linearGradient id={`${id}-water`} x1="0%" y1="0%" x2="100%" y2="100%">
          <stop offset="0%" stopColor="#FFFFFF" />
          <stop offset="38%" stopColor="#A5F3FC" />
          <stop offset="72%" stopColor="#22D3EE" />
          <stop offset="100%" stopColor="#0891B2" />
        </linearGradient>
        <radialGradient id={`${id}-pool`} cx="46%" cy="40%" r="65%">
          <stop offset="0%" stopColor="#FFFFFF" />
          <stop offset="35%" stopColor="#A5F3FC" />
          <stop offset="72%" stopColor="#0EA5E9" />
          <stop offset="100%" stopColor="#0C4A6E" />
        </radialGradient>
        <filter id={`${id}-blur`} x="-40%" y="-40%" width="180%" height="180%">
          <feGaussianBlur stdDeviation="1.2" />
        </filter>
        <filter id={`${id}-glow`} x="-45%" y="-45%" width="190%" height="190%">
          <feGaussianBlur stdDeviation="1.6" result="b" />
          <feMerge>
            <feMergeNode in="b" />
            <feMergeNode in="SourceGraphic" />
          </feMerge>
        </filter>
      </defs>
      <circle cx="32" cy="32" r="30" fill={`url(#${id}-bg)`} stroke="#0891B2" strokeWidth="2.2" />
      <circle cx="32" cy="29" r="26" fill={`url(#${id}-halo)`} />
      {/* Işık huzmeleri */}
      <g opacity="0.3" fill="#FFFFFF">
        <polygon points="32,5 17,34 22,37" />
        <polygon points="32,5 47,34 42,37" />
      </g>
      {/* Zemin gölgesi */}
      <ellipse cx="32" cy="53.2" rx="21" ry="4.2" fill="#083344" opacity="0.4" filter={`url(#${id}-blur)`} />

      {/* Altın tepsi */}
      <ellipse cx="32" cy="51" rx="21" ry="5.4" fill="#7A4604" opacity="0.5" filter={`url(#${id}-blur)`} />
      <ellipse cx="32" cy="49.8" rx="20" ry="4.8" fill={`url(#${id}-gold)`} stroke="#5B3302" strokeWidth="0.65" />
      <ellipse cx="32" cy="49.2" rx="16" ry="3.6" fill="#FFF3B0" opacity="0.35" />
      <ellipse cx="32" cy="49.4" rx="13.4" ry="2.8" fill="none" stroke="#FFFBD6" strokeOpacity="0.65" strokeWidth="0.5" />
      {/* Tepsi su birikintisi */}
      <ellipse cx="35" cy="49.2" rx="7.4" ry="1.9" fill={`url(#${id}-pool)`} stroke="#FFFFFF" strokeOpacity="0.7" strokeWidth="0.45" />
      <ellipse cx="33" cy="48.8" rx="3.2" ry="0.8" fill="#FFFFFF" opacity="0.7" />

      {/* İbrik gövdesi */}
      <path
        d="M25.4 30.6 C19.8 32.4, 17.4 38, 19.4 43.4 C20.8 47, 25.2 48.6, 31.4 48.6 C38.4 48.6, 42.4 46.4, 43.6 42.4 C45 37.6, 42.6 32.8, 37.6 30.8 Z"
        fill={`url(#${id}-gold)`}
        stroke="#5B3302"
        strokeWidth="0.85"
      />
      {/* Gövde ışık-gölge */}
      <path d="M22.4 36.2 C23 32.8, 25.6 31.6, 28.4 31.2" fill="none" stroke="#FFFBD6" strokeOpacity="0.8" strokeWidth="1.6" strokeLinecap="round" />
      <path d="M21.6 40.8 C24 44.2, 30 46.4, 36.6 46" fill="none" stroke="#8A5306" strokeOpacity="0.55" strokeWidth="1.2" strokeLinecap="round" />
      <path d="M20.4 38.2 C27 41, 36 41.2, 43.2 38.2" fill="none" stroke="#8A5306" strokeOpacity="0.5" strokeWidth="0.7" />
      <path d="M21.4 42.6 C27 45, 36 45, 42.4 42.6" fill="none" stroke="#FFF3B0" strokeOpacity="0.55" strokeWidth="0.6" strokeDasharray="1.6 1.2" />
      {/* Gövde altın işleme */}
      <g fill="#8A5306" opacity="0.8">
        <circle cx="26.4" cy="37.4" r="0.85" />
        <circle cx="32" cy="38.2" r="0.95" />
        <circle cx="37.6" cy="37.4" r="0.85" />
        <path d="M29 39.8 L32 38.8 L35 39.8 L32 41.2 Z" />
      </g>

      {/* Boyun & kapak */}
      <path d="M26.4 30.6 L27.6 25.6 H35.8 L37 30.6 Z" fill={`url(#${id}-gold)`} stroke="#5B3302" strokeWidth="0.75" />
      <path d="M28.6 28.6 H34.8" stroke="#FFFBD6" strokeOpacity="0.7" strokeWidth="0.6" />
      <path d="M27.2 25.6 C26.8 23.4, 28.6 22.4, 32 22.4 C35.4 22.4, 37.2 23.4, 36.8 25.6 Z" fill={`url(#${id}-goldV)`} stroke="#5B3302" strokeWidth="0.65" />
      <path d="M31.2 22.4 C31.2 20.8, 31.6 19.6, 32.8 18.8 C34 19.6, 34.4 20.8, 34.4 22.4 Z" fill={`url(#${id}-goldV)`} stroke="#5B3302" strokeWidth="0.55" />
      <circle cx="33" cy="17.8" r="1.9" fill={`url(#${id}-goldV)`} stroke="#5B3302" strokeWidth="0.5" />
      <circle cx="32.3" cy="17.1" r="0.55" fill="#FFFFFF" opacity="0.85" />

      {/* Kulp */}
      <path d="M38.8 32.8 C46.4 29.6, 51.4 35.2, 48.2 41.4 C46.6 44.4, 42.6 45.2, 40.4 43.4" fill="none" stroke="#5B3302" strokeWidth="3.4" strokeLinecap="round" />
      <path d="M38.8 32.8 C46.4 29.6, 51.4 35.2, 48.2 41.4 C46.6 44.4, 42.6 45.2, 40.4 43.4" fill="none" stroke={`url(#${id}-gold)`} strokeWidth="2.2" strokeLinecap="round" />
      <path d="M40.4 31.6 C46 29.8, 49.4 34, 47.4 38.6" fill="none" stroke="#FFFBD6" strokeOpacity="0.65" strokeWidth="0.55" strokeLinecap="round" />

      {/* Emzik / sivri ağız */}
      <path d="M20.4 34.2 C16.2 31.6, 12.4 30, 9.6 30.6 L9.4 32.8 C12.6 33.2, 15.8 35.4, 19.8 38.4 Z" fill={`url(#${id}-goldV)`} stroke="#5B3302" strokeWidth="0.7" strokeLinejoin="round" />
      <path d="M10.6 31.4 L19.8 36.4" stroke="#FFFBD6" strokeOpacity="0.7" strokeWidth="0.55" strokeLinecap="round" />

      {/* Berrak su akışı */}
      <path d="M10.2 32.2 C8.2 36.4, 9.4 42.4, 15.4 46 C18.6 47.8, 22.6 48.6, 27 48.8 C22.4 47, 18.8 44.2, 16.8 40.4 C15.2 37.2, 13.4 34.2, 10.2 32.2 Z" fill={`url(#${id}-water)`} stroke="#0E7490" strokeWidth="0.5" opacity="0.94" />
      <path d="M11.8 34.6 C12.4 38.6, 14.6 42.6, 19.4 45.4" fill="none" stroke="#FFFFFF" strokeOpacity="0.85" strokeWidth="1.1" strokeLinecap="round" />
      {/* Su damlacıkları */}
      <g fill="#E0F2FE" stroke="#0E7490" strokeWidth="0.35">
        <path d="M14.6 46.8 C13.8 48.6, 14.8 49.6, 16 49.4 C17.4 49.2, 17.8 47.8, 16.4 46.6 Z" />
        <path d="M24.6 47.8 C23.8 49.2, 24.8 50, 25.8 49.8 C26.8 49.6, 27 48.4, 26 47.4 Z" />
        <path d="M20.2 45 C19.6 46.2, 20.4 47, 21.2 46.8 C22 46.6, 22.2 45.8, 21.4 44.8 Z" />
      </g>
      <circle cx="17.8" cy="47.6" r="0.55" fill="#FFFFFF" opacity="0.9" />

      {/* Işıltılar */}
      <path d="M49.4 12.4 L50.1 14.2 L51.9 14.9 L50.1 15.6 L49.4 17.4 L48.7 15.6 L46.9 14.9 L48.7 14.2 Z" fill="#FFFFFF" />
      <path d="M13.4 20.4 L13.9 21.7 L15.2 22.2 L13.9 22.7 L13.4 24 L12.9 22.7 L11.6 22.2 L12.9 21.7 Z" fill="#FFFFFF" opacity="0.9" />
      <circle cx="50" cy="31" r="0.9" fill="#FFFFFF" opacity="0.85" />
      <circle cx="16" cy="41" r="0.8" fill="#FFFFFF" opacity="0.8" filter={`url(#${id}-glow)`} />
    </svg>
  );
};

// 2. Gül-i Muhammedî — Gerçekçi Katmanlı Gül, Çiy Damlaları & Zümrüt Yapraklar
export const PremiumGulBadge = ({ className }: BadgeProps) => {
  const id = uidSafe(useId());
  return (
    <svg viewBox="0 0 64 64" className={cn('w-full h-full', className)}>
      <defs>
        <radialGradient id={`${id}-bg`} cx="42%" cy="28%" r="82%">
          <stop offset="0%" stopColor="#FFF7F9" />
          <stop offset="40%" stopColor="#FCE0E8" />
          <stop offset="76%" stopColor="#E9A8BC" />
          <stop offset="100%" stopColor="#A8556E" />
        </radialGradient>
        <radialGradient id={`${id}-halo`} cx="50%" cy="46%" r="50%">
          <stop offset="0%" stopColor="#FFFFFF" stopOpacity="0.9" />
          <stop offset="60%" stopColor="#FFF1F5" stopOpacity="0.35" />
          <stop offset="100%" stopColor="#FFF1F5" stopOpacity="0" />
        </radialGradient>
        <radialGradient id={`${id}-petalLight`} cx="38%" cy="28%" r="76%">
          <stop offset="0%" stopColor="#FFFDFE" />
          <stop offset="28%" stopColor="#FFD6E2" />
          <stop offset="62%" stopColor="#F472A0" />
          <stop offset="100%" stopColor="#9D174D" />
        </radialGradient>
        <radialGradient id={`${id}-petalMid`} cx="40%" cy="30%" r="78%">
          <stop offset="0%" stopColor="#FFE4EC" />
          <stop offset="30%" stopColor="#F76D9A" />
          <stop offset="66%" stopColor="#DB2777" />
          <stop offset="100%" stopColor="#7F103F" />
        </radialGradient>
        <radialGradient id={`${id}-petalDeep`} cx="42%" cy="30%" r="80%">
          <stop offset="0%" stopColor="#FFB2C8" />
          <stop offset="34%" stopColor="#EC4899" />
          <stop offset="72%" stopColor="#BE185D" />
          <stop offset="100%" stopColor="#5C0A2E" />
        </radialGradient>
        <linearGradient id={`${id}-leaf`} x1="0%" y1="0%" x2="100%" y2="100%">
          <stop offset="0%" stopColor="#86EFAC" />
          <stop offset="42%" stopColor="#22C55E" />
          <stop offset="78%" stopColor="#15803D" />
          <stop offset="100%" stopColor="#052E16" />
        </linearGradient>
        <linearGradient id={`${id}-leafDark`} x1="100%" y1="0%" x2="0%" y2="100%">
          <stop offset="0%" stopColor="#4ADE80" />
          <stop offset="50%" stopColor="#16A34A" />
          <stop offset="100%" stopColor="#14532D" />
        </linearGradient>
        <filter id={`${id}-soft`} x="-30%" y="-30%" width="160%" height="160%">
          <feGaussianBlur stdDeviation="1.4" />
        </filter>
        <filter id={`${id}-glow`} x="-35%" y="-35%" width="170%" height="170%">
          <feGaussianBlur stdDeviation="1.3" result="b" />
          <feMerge>
            <feMergeNode in="b" />
            <feMergeNode in="SourceGraphic" />
          </feMerge>
        </filter>
      </defs>
      <circle cx="32" cy="32" r="30" fill={`url(#${id}-bg)`} stroke="#DB2777" strokeWidth="2.2" />
      <circle cx="32" cy="30" r="26" fill={`url(#${id}-halo)`} />
      {/* Işık zerreleri */}
      <g fill="#FFFFFF">
        <circle cx="13" cy="15" r="1.3" opacity="0.65" />
        <circle cx="51" cy="16" r="1.6" opacity="0.55" />
        <circle cx="52" cy="45" r="1.1" opacity="0.5" />
        <circle cx="12" cy="44" r="1" opacity="0.55" />
        <circle cx="46" cy="54" r="0.8" opacity="0.5" />
      </g>
      {/* Zemin gölgesi */}
      <ellipse cx="33" cy="53.6" rx="20" ry="4" fill="#7F103F" opacity="0.28" filter={`url(#${id}-soft)`} />

      {/* Alt yapraklar */}
      <g stroke="#052E16" strokeWidth="0.45" strokeLinejoin="round">
        <path d="M32 46 C24 46.6, 16.2 42.8, 13.4 35.8 C21.4 35.4, 28.4 39.2, 32 46 Z" fill={`url(#${id}-leaf)`} />
        <path d="M32 46 C40 46.6, 47.8 42.8, 50.6 35.8 C42.6 35.4, 35.6 39.2, 32 46 Z" fill={`url(#${id}-leafDark)`} />
        <path d="M31.4 47.6 C26.4 51.8, 19.6 52, 15.2 48.4 C19.6 45.4, 26 45, 31.4 47.6 Z" fill={`url(#${id}-leafDark)`} />
        <path d="M32.6 47.6 C37.6 51.8, 44.4 52, 48.8 48.4 C44.4 45.4, 38 45, 32.6 47.6 Z" fill={`url(#${id}-leaf)`} />
      </g>
      <g fill="none" stroke="#DCFCE7" strokeOpacity="0.5" strokeWidth="0.5" strokeLinecap="round">
        <path d="M31 45 C26 42.6, 20.4 39.8, 15.8 37.2" />
        <path d="M33 45 C38 42.6, 43.6 39.8, 48.2 37.2" />
        <path d="M29.6 48.4 C25.4 49.8, 20.8 50, 17.4 48.8" />
        <path d="M34.4 48.4 C38.6 49.8, 43.2 50, 46.6 48.8" />
      </g>

      {/* Dış taç yaprakları */}
      <g stroke="#7F103F" strokeWidth="0.55" strokeLinejoin="round">
        <path d="M32 47 C22.4 47.8, 15 41.6, 14.6 32.6 C15.6 28.6, 19 27.4, 21.6 29.6 C22.6 24.4, 27.4 21.6, 32 21.6 C36.6 21.6, 41.4 24.4, 42.4 29.6 C45 27.4, 48.4 28.6, 49.4 32.6 C49 41.6, 41.6 47.8, 32 47 Z" fill={`url(#${id}-petalMid)`} />
        <path d="M32 46 C24.6 46.6, 18.6 42, 17 35 C18.4 31.6, 21.6 31, 23.4 33 C22 37.6, 25 42.8, 32 46 Z" fill={`url(#${id}-petalLight)`} stroke="#9D174D" />
        <path d="M32 46 C39.4 46.6, 45.4 42, 47 35 C45.6 31.6, 42.4 31, 40.6 33 C42 37.6, 39 42.8, 32 46 Z" fill={`url(#${id}-petalLight)`} stroke="#9D174D" />
        <path d="M32 45.6 C25 44.6, 20.6 39.4, 21 33 C22.6 30.6, 25.6 31.2, 26.6 33.6 C26.6 38.4, 28.4 42.4, 32 45.6 Z" fill={`url(#${id}-petalDeep)`} stroke="#5C0A2E" />
        <path d="M32 45.6 C39 44.6, 43.4 39.4, 43 33 C41.4 30.6, 38.4 31.2, 37.4 33.6 C37.4 38.4, 35.6 42.4, 32 45.6 Z" fill={`url(#${id}-petalDeep)`} stroke="#5C0A2E" />
      </g>

      {/* Orta taç yaprakları */}
      <g stroke="#7F103F" strokeWidth="0.5" strokeLinejoin="round">
        <path d="M32 43.6 C26 42.8, 22.4 38, 23.4 32.6 C25.6 30.4, 28.2 31.6, 29 34 C28.6 38, 30 41.4, 32 43.6 Z" fill={`url(#${id}-petalLight)`} />
        <path d="M32 43.6 C38 42.8, 41.6 38, 40.6 32.6 C38.4 30.4, 35.8 31.6, 35 34 C35.4 38, 34 41.4, 32 43.6 Z" fill={`url(#${id}-petalMid)`} />
        <path d="M32 42.4 C27.6 41, 25.8 36.4, 27.4 32.4 C29.4 30.8, 31.4 32.6, 32 35 C31.6 38, 32.4 40.6, 32 42.4 Z" fill={`url(#${id}-petalDeep)`} />
        <path d="M32 42.4 C36.4 41, 38.2 36.4, 36.6 32.4 C34.6 30.8, 32.6 32.6, 32 35 C32.4 38, 31.6 40.6, 32 42.4 Z" fill={`url(#${id}-petalLight)`} />
      </g>

      {/* Gül merkezi (sarmal) */}
      <g stroke="#5C0A2E" strokeWidth="0.45" strokeLinejoin="round">
        <path d="M32 38.8 C28.4 37.8, 27.6 34, 30 32.4 C32.6 30.8, 36 32.4, 36 35 C36 36.6, 34.8 37.6, 33.2 37.6 C31.8 37.6, 30.8 36.6, 30.8 35.4 C30.8 34.4, 31.8 33.8, 32.8 34 C33.6 34.2, 34 35, 33.6 35.6 C33.2 36.2, 32.2 36, 32 35.4 L32 32.6" fill={`url(#${id}-petalDeep)`} />
      </g>
      {/* Taç yaprak ışık çizgileri */}
      <g fill="none" stroke="#FFFFFF" strokeOpacity="0.55" strokeWidth="0.6" strokeLinecap="round">
        <path d="M18.6 33.4 C18.8 38, 22 42.6, 26.4 44.8" />
        <path d="M45.4 33.4 C45.2 38, 42 42.6, 37.6 44.8" />
        <path d="M24.6 32.6 C24.8 35.4, 26.2 38.4, 28.4 40.4" />
        <path d="M39.4 32.6 C39.2 35.4, 37.8 38.4, 35.6 40.4" />
        <path d="M28.4 33.8 C28.6 35.6, 29.6 37.6, 31 38.8" />
      </g>

      {/* Çiy damlaları */}
      <g>
        <ellipse cx="22.6" cy="35.8" rx="1.5" ry="2.1" transform="rotate(-22 22.6 35.8)" fill="#FFFFFF" fillOpacity="0.55" stroke="#FFFFFF" strokeOpacity="0.75" strokeWidth="0.35" />
        <ellipse cx="22.1" cy="35.1" rx="0.5" ry="0.7" fill="#FFFFFF" opacity="0.95" />
        <ellipse cx="41.8" cy="37.4" rx="1.2" ry="1.7" transform="rotate(18 41.8 37.4)" fill="#FFFFFF" fillOpacity="0.5" stroke="#FFFFFF" strokeOpacity="0.7" strokeWidth="0.3" />
        <ellipse cx="41.4" cy="36.8" rx="0.4" ry="0.55" fill="#FFFFFF" opacity="0.95" />
        <ellipse cx="33" cy="41.8" rx="1" ry="1.4" fill="#FFFFFF" fillOpacity="0.45" stroke="#FFFFFF" strokeOpacity="0.65" strokeWidth="0.3" />
      </g>

      {/* Altın yaprak & parıltılar */}
      <path d="M49 22 L49.7 23.8 L51.5 24.5 L49.7 25.2 L49 27 L48.3 25.2 L46.5 24.5 L48.3 23.8 Z" fill="#FFFBD6" stroke="#D9950E" strokeWidth="0.3" />
      <path d="M14 24.4 L14.6 25.9 L16.1 26.5 L14.6 27.1 L14 28.6 L13.4 27.1 L11.9 26.5 L13.4 25.9 Z" fill="#FFFBD6" opacity="0.95" />
      <circle cx="48.6" cy="49" r="0.9" fill="#FFFFFF" />
    </svg>
  );
};

// 3. Dua Eden Eller — Gerçekçi Semaya Açılan Eller, Altın Nur & Zümrüt Zemin
export const PremiumDuaBadge = ({ className }: BadgeProps) => {
  const id = uidSafe(useId());
  return (
    <svg viewBox="0 0 64 64" className={cn('w-full h-full', className)}>
      <defs>
        <radialGradient id={`${id}-bg`} cx="50%" cy="34%" r="82%">
          <stop offset="0%" stopColor="#F0FDF4" />
          <stop offset="42%" stopColor="#A7F3D0" />
          <stop offset="78%" stopColor="#0F766E" />
          <stop offset="100%" stopColor="#022C22" />
        </radialGradient>
        <radialGradient id={`${id}-halo`} cx="50%" cy="38%" r="55%">
          <stop offset="0%" stopColor="#FFFFFF" stopOpacity="0.95" />
          <stop offset="46%" stopColor="#FEF9C3" stopOpacity="0.6" />
          <stop offset="100%" stopColor="#FEF9C3" stopOpacity="0" />
        </radialGradient>
        <linearGradient id={`${id}-skin`} x1="0%" y1="100%" x2="100%" y2="0%">
          <stop offset="0%" stopColor="#9A5B2E" />
          <stop offset="35%" stopColor="#C98A52" />
          <stop offset="68%" stopColor="#F0C08C" />
          <stop offset="100%" stopColor="#FFE1BD" />
        </linearGradient>
        <linearGradient id={`${id}-skinDark`} x1="100%" y1="100%" x2="0%" y2="0%">
          <stop offset="0%" stopColor="#7C4420" />
          <stop offset="45%" stopColor="#B3743F" />
          <stop offset="100%" stopColor="#E7B27C" />
        </linearGradient>
        <linearGradient id={`${id}-gold`} x1="0%" y1="0%" x2="100%" y2="100%">
          <stop offset="0%" stopColor="#FFFBD6" />
          <stop offset="42%" stopColor="#F5C344" />
          <stop offset="100%" stopColor="#8A5306" />
        </linearGradient>
        <filter id={`${id}-glow`} x="-45%" y="-45%" width="190%" height="190%">
          <feGaussianBlur stdDeviation="1.7" result="b" />
          <feMerge>
            <feMergeNode in="b" />
            <feMergeNode in="SourceGraphic" />
          </feMerge>
        </filter>
        <filter id={`${id}-soft`} x="-35%" y="-35%" width="170%" height="170%">
          <feGaussianBlur stdDeviation="1.5" />
        </filter>
      </defs>
      <circle cx="32" cy="32" r="30" fill={`url(#${id}-bg)`} stroke="#059669" strokeWidth="2.2" />
      <circle cx="32" cy="27" r="26" fill={`url(#${id}-halo)`} />
      {/* Nur huzmeleri */}
      <g opacity="0.42" fill="#FFFDE7">
        <polygon points="32,4 22,32 27,34" />
        <polygon points="32,4 42,32 37,34" />
        <polygon points="32,4 11,28 15,34" />
        <polygon points="32,4 53,28 49,34" />
      </g>
      {/* Altın nur yıldızı */}
      <path d="M32 5 L33.2 8.6 L36.8 9.8 L33.2 11 L32 14.6 L30.8 11 L27.2 9.8 L30.8 8.6 Z" fill={`url(#${id}-gold)`} stroke="#A5660A" strokeWidth="0.3" filter={`url(#${id}-glow)`} />
      {/* Zemin gölgesi */}
      <ellipse cx="32" cy="55.4" rx="20" ry="3.4" fill="#022C22" opacity="0.4" filter={`url(#${id}-soft)`} />

      {/* Sol el (avuç içi açık, parmaklar yukarı) */}
      <g>
        <path
          d="M29.4 53.4 H18.6 C15.4 51.8, 13.6 48.6, 14.6 45.4 C15.2 43.4, 17.4 42.4, 19.4 43.4 L17.4 28.6 C17 26.2, 18.4 24.6, 20.4 24.4 C22.4 24.2, 23.6 25.8, 23.8 28 L25.2 22.6 C25.6 20.2, 27.4 19.2, 29.2 19.6 C31 20, 31.8 21.8, 31.4 24 L30.6 29.2 L33.6 23.6 C34.6 21.6, 36.6 21, 38 22 C39.4 23, 39.6 25, 38.6 27 L35.2 34 C36.4 32.6, 38.2 32.4, 39.2 33.4 C40.4 34.6, 40.2 36.6, 39.2 38.4 L35.6 44.6 C34.4 48.4, 33 51.4, 29.4 53.4 Z"
          fill={`url(#${id}-skinDark)`}
          stroke="#5B2F12"
          strokeWidth="0.65"
          strokeLinejoin="round"
        />
        {/* Parmak gölgeleri */}
        <g fill="none" stroke="#7C4420" strokeOpacity="0.55" strokeWidth="0.5" strokeLinecap="round">
          <path d="M23.8 28 C23.6 32.6, 23.6 37, 24 41" />
          <path d="M28.8 24.4 C28.2 29, 27.8 33.4, 28.2 37.6" />
          <path d="M34 25.8 C33.2 29.4, 32.4 32.8, 32 35.6" />
          <path d="M19.8 44.4 C22 46.8, 25.4 48.6, 29.4 49.2" />
        </g>
        {/* Avuç içi ışık */}
        <path d="M21.6 43.2 C23.4 39.6, 27.6 37.4, 32 38.4 C34.6 40, 35.6 43.4, 34.8 46.6 C31.4 48.4, 26 47.6, 21.6 43.2 Z" fill="#FFE7C7" fillOpacity="0.34" />
        <path d="M18.8 46.2 C20.6 49.6, 24 51.6, 28 52.2" fill="none" stroke="#FFE7C7" strokeOpacity="0.5" strokeWidth="0.9" strokeLinecap="round" />
      </g>

      {/* Sağ el (ayna simetrik) */}
      <g transform="translate(64 0) scale(-1 1)">
        <path
          d="M29.4 53.4 H18.6 C15.4 51.8, 13.6 48.6, 14.6 45.4 C15.2 43.4, 17.4 42.4, 19.4 43.4 L17.4 28.6 C17 26.2, 18.4 24.6, 20.4 24.4 C22.4 24.2, 23.6 25.8, 23.8 28 L25.2 22.6 C25.6 20.2, 27.4 19.2, 29.2 19.6 C31 20, 31.8 21.8, 31.4 24 L30.6 29.2 L33.6 23.6 C34.6 21.6, 36.6 21, 38 22 C39.4 23, 39.6 25, 38.6 27 L35.2 34 C36.4 32.6, 38.2 32.4, 39.2 33.4 C40.4 34.6, 40.2 36.6, 39.2 38.4 L35.6 44.6 C34.4 48.4, 33 51.4, 29.4 53.4 Z"
          fill={`url(#${id}-skin)`}
          stroke="#5B2F12"
          strokeWidth="0.65"
          strokeLinejoin="round"
        />
        <g fill="none" stroke="#7C4420" strokeOpacity="0.5" strokeWidth="0.5" strokeLinecap="round">
          <path d="M23.8 28 C23.6 32.6, 23.6 37, 24 41" />
          <path d="M28.8 24.4 C28.2 29, 27.8 33.4, 28.2 37.6" />
          <path d="M34 25.8 C33.2 29.4, 32.4 32.8, 32 35.6" />
          <path d="M19.8 44.4 C22 46.8, 25.4 48.6, 29.4 49.2" />
        </g>
        <path d="M21.6 43.2 C23.4 39.6, 27.6 37.4, 32 38.4 C34.6 40, 35.6 43.4, 34.8 46.6 C31.4 48.4, 26 47.6, 21.6 43.2 Z" fill="#FFE7C7" fillOpacity="0.38" />
        <path d="M18.8 46.2 C20.6 49.6, 24 51.6, 28 52.2" fill="none" stroke="#FFE7C7" strokeOpacity="0.55" strokeWidth="0.9" strokeLinecap="round" />
      </g>

      {/* Eller arası nur & altın zerre */}
      <ellipse cx="32" cy="35.4" rx="3.4" ry="5.6" fill="#FFFDE7" opacity="0.75" filter={`url(#${id}-glow)`} />
      <path d="M32 31.4 C33.4 33.8, 33.4 36.6, 32 38.6 C30.6 36.6, 30.6 33.8, 32 31.4 Z" fill="#FFFFFF" />
      {/* Altın nur zerreleri */}
      <g fill={`url(#${id}-gold)`}>
        <circle cx="32" cy="20.4" r="1.2" />
        <circle cx="25.4" cy="16.6" r="0.9" />
        <circle cx="38.6" cy="16.6" r="0.9" />
        <circle cx="20.4" cy="21" r="0.7" />
        <circle cx="43.6" cy="21" r="0.7" />
      </g>
      {/* Taban ışık hüzmesi */}
      <ellipse cx="32" cy="52.6" rx="13" ry="2.4" fill="#FEF9C3" opacity="0.5" filter={`url(#${id}-soft)`} />
      {/* Parıltılar */}
      <path d="M49 13 L49.7 14.8 L51.5 15.5 L49.7 16.2 L49 18 L48.3 16.2 L46.5 15.5 L48.3 14.8 Z" fill="#FFFFFF" />
      <circle cx="14" cy="37" r="0.9" fill="#FFFFFF" opacity="0.9" />
      <circle cx="51.6" cy="39" r="0.8" fill="#FFFBD6" />
    </svg>
  );
};

// 4. Osmanlı Tuğrası — Gerçekçi Altın Tuğra, Zümrüt Kadife & İnci Süsleme
export const PremiumTugraBadge = ({ className }: BadgeProps) => {
  const id = uidSafe(useId());
  return (
    <svg viewBox="0 0 64 64" className={cn('w-full h-full', className)}>
      <defs>
        <radialGradient id={`${id}-bg`} cx="44%" cy="30%" r="82%">
          <stop offset="0%" stopColor="#F0FDF4" />
          <stop offset="34%" stopColor="#6EE7B7" />
          <stop offset="68%" stopColor="#047857" />
          <stop offset="100%" stopColor="#022C22" />
        </radialGradient>
        <radialGradient id={`${id}-halo`} cx="50%" cy="50%" r="50%">
          <stop offset="0%" stopColor="#FFFFFF" stopOpacity="0.7" />
          <stop offset="100%" stopColor="#FFFFFF" stopOpacity="0" />
        </radialGradient>
        <linearGradient id={`${id}-gold`} x1="0%" y1="0%" x2="100%" y2="100%">
          <stop offset="0%" stopColor="#FFFDE7" />
          <stop offset="24%" stopColor="#FCE07A" />
          <stop offset="52%" stopColor="#E2A116" />
          <stop offset="78%" stopColor="#B8730A" />
          <stop offset="100%" stopColor="#6B3D03" />
        </linearGradient>
        <linearGradient id={`${id}-goldV`} x1="0%" y1="0%" x2="0%" y2="100%">
          <stop offset="0%" stopColor="#FFFBD6" />
          <stop offset="42%" stopColor="#F5C344" />
          <stop offset="100%" stopColor="#8A5306" />
        </linearGradient>
        <filter id={`${id}-glow`} x="-35%" y="-35%" width="170%" height="170%">
          <feGaussianBlur stdDeviation="1.4" result="b" />
          <feMerge>
            <feMergeNode in="b" />
            <feMergeNode in="SourceGraphic" />
          </feMerge>
        </filter>
        <filter id={`${id}-soft`} x="-35%" y="-35%" width="170%" height="170%">
          <feGaussianBlur stdDeviation="1.5" />
        </filter>
      </defs>
      <circle cx="32" cy="32" r="30" fill={`url(#${id}-bg)`} stroke="#D9950E" strokeWidth="2.2" />
      {/* Kadife doku */}
      <circle cx="32" cy="32" r="28" fill="none" stroke="#065F46" strokeWidth="0.6" strokeDasharray="1.4 1.6" opacity="0.55" />
      <circle cx="32" cy="32" r="27" fill={`url(#${id}-halo)`} />
      <circle cx="30" cy="28" r="24" fill="none" stroke="#A7F3D0" strokeWidth="0.5" opacity="0.35" />
      {/* Köşe inci süslemeleri */}
      <g fill="#FFFDF2" stroke="#D9950E" strokeWidth="0.35">
        <circle cx="13.4" cy="13.8" r="1.5" />
        <circle cx="50.6" cy="13.8" r="1.5" />
        <circle cx="13.4" cy="50.2" r="1.5" />
        <circle cx="50.6" cy="50.2" r="1.5" />
        <circle cx="32" cy="8.4" r="1.3" />
        <circle cx="32" cy="55.6" r="1.3" />
      </g>
      {/* Zemin gölgesi */}
      <ellipse cx="32" cy="50.4" rx="20" ry="4.6" fill="#011912" opacity="0.5" filter={`url(#${id}-soft)`} />
      {/* Altın dış çerçeve halkası */}
      <circle cx="32" cy="32" r="22.4" fill="none" stroke="#6B3D03" strokeWidth="1.2" opacity="0.6" />
      <circle cx="32" cy="32" r="21.6" fill="none" stroke={`url(#${id}-gold)`} strokeWidth="0.7" opacity="0.85" />

      {/* Tuğra gövdesi */}
      <g filter={`url(#${id}-glow)`}>
        {/* Üç elif (dikey sütunlar) */}
        <path d="M26.4 15.4 C27.2 24, 27 33.6, 26 42.6 C25.8 44.6, 27.2 45.6, 28.8 45.4 C30.2 45.2, 30.8 44, 30.8 42.4 L31.6 24.6 C31.8 22.8, 31.2 21.6, 32 20.4 C32.8 21.6, 32.2 22.8, 32.4 24.6 L33.2 42.4 C33.2 44, 33.8 45.2, 35.2 45.4 C36.8 45.6, 38.2 44.6, 38 42.6 C37 33.6, 36.8 24, 37.6 15.4 C37.8 14, 36.8 13.4, 35.8 14.2 C34.8 15, 34.8 16.2, 34.8 17.4 L34.4 21 C33.8 19.8, 33 19.2, 32 19.2 C31 19.2, 30.2 19.8, 29.6 21 L29.2 17.4 C29.2 16.2, 29.2 15, 28.2 14.2 C27.2 13.4, 26.2 14, 26.4 15.4 Z" fill={`url(#${id}-goldV)`} stroke="#5B3302" strokeWidth="0.55" strokeLinejoin="round" />
        {/* Beyze (sol iç kıvrım) */}
        <path d="M20.6 25.8 C14.4 26.8, 11.6 32.4, 13.8 37.8 C15.6 42.2, 21 44.4, 25.6 42.4 C27.8 41.4, 28.8 39.6, 27.6 38.2 C26.6 37, 24.8 37.6, 23.6 38.8 C21 41, 17.4 39.4, 16.8 36.4 C16.2 33.2, 18 30.4, 21 29.8 C22.6 29.4, 23.4 28.2, 22.8 27.2 C22.4 26.4, 21.6 26, 20.6 25.8 Z" fill={`url(#${id}-gold)`} stroke="#5B3302" strokeWidth="0.55" strokeLinejoin="round" />
        {/* Hançer (sağ uzantı) */}
        <path d="M36 32.2 C41.4 31.4, 47.8 31.8, 53.4 33.4 C54.8 33.8, 55.2 35.2, 53.8 35.8 C48.6 37.8, 42.6 38.4, 37 37.4 C35.8 37.2, 35.2 36.2, 35.4 35 C35.6 33.8, 35.6 32.8, 36 32.2 Z" fill={`url(#${id}-gold)`} stroke="#5B3302" strokeWidth="0.55" strokeLinejoin="round" />
        {/* Sağ savcı kıvrımı */}
        <path d="M42.8 24.4 C46.6 24.8, 49 27.4, 48.4 30.4 C48 32.4, 46 33.4, 44.4 32.4 C43 31.4, 43.4 29.6, 44.6 29 C45.6 28.4, 46.4 29.2, 45.8 30 C45.4 30.6, 44.6 30.4, 44.8 29.8 C44.2 29.4, 43.8 28.2, 44.8 27.2 C45.8 26.2, 47.4 26, 48.6 26.6" fill={`url(#${id}-gold)`} stroke="#5B3302" strokeWidth="0.5" strokeLinejoin="round" opacity="0.95" />
        {/* Alt sarmaşık kıvrımları */}
        <path d="M18.6 45.4 C15.4 46.8, 14 49.6, 16.4 51.2 C18.4 52.6, 21 51.4, 20.8 49.4 C20.6 48.2, 19.4 47.8, 18.6 48.4 C18 48.8, 18.2 49.6, 18.8 49.6 C18.6 50.2, 17.8 50.2, 17.6 49.4 C17.4 48.4, 18.6 47.8, 19.6 48.4" fill="none" stroke={`url(#${id}-gold)`} strokeWidth="1.1" strokeLinecap="round" />
        <path d="M45.4 43.4 C48.6 44.8, 50 47.6, 47.6 49.2 C45.6 50.6, 43 49.4, 43.2 47.4 C43.4 46.2, 44.6 45.8, 45.4 46.4 C46 46.8, 45.8 47.6, 45.2 47.6 C45.4 48.2, 46.2 48.2, 46.4 47.4 C46.6 46.4, 45.4 45.8, 44.4 46.4" fill="none" stroke={`url(#${id}-gold)`} strokeWidth="1.1" strokeLinecap="round" />
        {/* Süs noktaları */}
        <circle cx="24.6" cy="36.4" r="0.85" fill="#FFFBD6" />
        <circle cx="31.4" cy="36.8" r="0.85" fill="#FFFBD6" />
        <circle cx="38.2" cy="36.2" r="0.85" fill="#FFFBD6" />
        {/* Tuğra içi ışık çizgileri */}
        <path d="M27.4 16.8 C28 24, 27.8 33.4, 27 42" fill="none" stroke="#FFFDE7" strokeOpacity="0.7" strokeWidth="0.55" strokeLinecap="round" />
        <path d="M36.6 16.8 C36 24, 36.2 33.4, 37 42" fill="none" stroke="#FFFDE7" strokeOpacity="0.55" strokeWidth="0.5" strokeLinecap="round" />
        <path d="M38.4 33.4 C43.4 32.8, 48.4 33.4, 52 34.4" fill="none" stroke="#FFFDE7" strokeOpacity="0.6" strokeWidth="0.5" strokeLinecap="round" />
      </g>
      {/* Parıltılar */}
      <path d="M50.6 18.6 L51.3 20.4 L53.1 21.1 L51.3 21.8 L50.6 23.6 L49.9 21.8 L48.1 21.1 L49.9 20.4 Z" fill="#FFFBD6" />
      <path d="M12.6 28 L13.1 29.3 L14.4 29.8 L13.1 30.3 L12.6 31.6 L12.1 30.3 L10.8 29.8 L12.1 29.3 Z" fill="#FFFBD6" opacity="0.9" />
      <circle cx="49" cy="44.6" r="0.9" fill="#FFFFFF" opacity="0.85" />
    </svg>
  );
};
