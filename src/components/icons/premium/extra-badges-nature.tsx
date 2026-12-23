import React, { useId } from 'react';
import { cn } from '@/lib/utils';

type BadgeProps = { className?: string };
const uidSafe = (raw: string) => raw.replace(/[^a-zA-Z0-9_-]/g, '');

// 1. Halkalı Gezegen — Satürn & Yıldızlar
export const PremiumPlanetRingBadge = ({ className }: BadgeProps) => {
  const id = uidSafe(useId());
  return (
    <svg viewBox="0 0 64 64" className={cn('w-full h-full', className)}>
      <defs>
        <radialGradient id={`${id}-bg`} cx="50%" cy="32%" r="78%">
          <stop offset="0%" stopColor="#F5F3FF" />
          <stop offset="55%" stopColor="#C7D2FE" />
          <stop offset="100%" stopColor="#6366F1" />
        </radialGradient>
        <radialGradient id={`${id}-planet`} cx="35%" cy="30%" r="72%">
          <stop offset="0%" stopColor="#F0ABFC" />
          <stop offset="45%" stopColor="#A855F7" />
          <stop offset="100%" stopColor="#581C87" />
        </radialGradient>
        <linearGradient id={`${id}-ring`} x1="0%" y1="0%" x2="100%" y2="100%">
          <stop offset="0%" stopColor="#FDE68A" />
          <stop offset="50%" stopColor="#FBBF24" />
          <stop offset="100%" stopColor="#D97706" />
        </linearGradient>
      </defs>
      <circle cx="32" cy="32" r="30" fill={`url(#${id}-bg)`} stroke="#6366F1" strokeWidth="2.2" />
      <path d="M11 23 A22 22 0 0 1 24 11" fill="none" stroke="#FFFFFF" strokeOpacity="0.65" strokeWidth="2.4" strokeLinecap="round" />
      {/* Yıldızlar */}
      <circle cx="13" cy="18" r="1.1" fill="#FEF08A" />
      <circle cx="50" cy="15" r="1.3" fill="#FEF08A" />
      <circle cx="51" cy="45" r="1" fill="#FEF08A" />
      <circle cx="15" cy="46" r="0.9" fill="#FEF08A" />
      <path d="M47 22 L47.6 23.5 L49.1 24.1 L47.6 24.7 L47 26.2 L46.4 24.7 L44.9 24.1 L46.4 23.5 Z" fill="#FDE047" />
      {/* Arka halka */}
      <path d="M12 38 C16 30, 28 25, 44 26 C49 26.5, 52 28.5, 52 30" fill="none" stroke={`url(#${id}-ring)`} strokeWidth="3" strokeLinecap="round" />
      {/* Gezegen */}
      <circle cx="32" cy="32" r="13.5" fill={`url(#${id}-planet)`} stroke="#3B0764" strokeWidth="1.4" />
      <path d="M23 25 C26 21.5, 32 20.5, 37 22" fill="none" stroke="#FFFFFF" strokeOpacity="0.5" strokeWidth="2" strokeLinecap="round" />
      <path d="M23 35 C26 37.5, 30 38.5, 34 38" fill="none" stroke="#F0ABFC" strokeOpacity="0.55" strokeWidth="2.2" strokeLinecap="round" />
      <ellipse cx="27.5" cy="29" rx="2.2" ry="1.3" fill="#FFFFFF" fillOpacity="0.22" />
      <ellipse cx="37" cy="34" rx="2.6" ry="1.5" fill="#FFFFFF" fillOpacity="0.18" />
      {/* Ön halka */}
      <path d="M12 34 C16 42, 29 47, 44 45 C49 44, 52 42, 52 40" fill="none" stroke={`url(#${id}-ring)`} strokeWidth="3.2" strokeLinecap="round" />
      <path d="M14 36 C19 43, 30 47, 43 45.5" fill="none" stroke="#FFFBEB" strokeOpacity="0.75" strokeWidth="0.9" strokeLinecap="round" />
      {/* Küçük uydu */}
      <circle cx="48.5" cy="20" r="2.2" fill="#67E8F9" stroke="#0E7490" strokeWidth="0.6" />
    </svg>
  );
};

// 2. Kuzey Işıkları — Aurora & Dağlar
export const PremiumAuroraBadge = ({ className }: BadgeProps) => {
  const id = uidSafe(useId());
  return (
    <svg viewBox="0 0 64 64" className={cn('w-full h-full', className)}>
      <defs>
        <radialGradient id={`${id}-bg`} cx="50%" cy="30%" r="80%">
          <stop offset="0%" stopColor="#1E1B4B" />
          <stop offset="58%" stopColor="#0F172A" />
          <stop offset="100%" stopColor="#020617" />
        </radialGradient>
        <linearGradient id={`${id}-aurora1`} x1="0%" y1="0%" x2="100%" y2="0%">
          <stop offset="0%" stopColor="#34D399" stopOpacity="0" />
          <stop offset="35%" stopColor="#34D399" stopOpacity="0.9" />
          <stop offset="70%" stopColor="#22D3EE" stopOpacity="0.85" />
          <stop offset="100%" stopColor="#A78BFA" stopOpacity="0" />
        </linearGradient>
        <linearGradient id={`${id}-aurora2`} x1="0%" y1="0%" x2="100%" y2="0%">
          <stop offset="0%" stopColor="#A78BFA" stopOpacity="0" />
          <stop offset="40%" stopColor="#C084FC" stopOpacity="0.75" />
          <stop offset="75%" stopColor="#34D399" stopOpacity="0.7" />
          <stop offset="100%" stopColor="#22D3EE" stopOpacity="0" />
        </linearGradient>
      </defs>
      <circle cx="32" cy="32" r="30" fill={`url(#${id}-bg)`} stroke="#22D3EE" strokeWidth="2.2" />
      {/* Yıldızlar */}
      <g fill="#E0F2FE">
        <circle cx="14" cy="18" r="0.9" />
        <circle cx="42" cy="14" r="1.1" />
        <circle cx="51" cy="20" r="0.8" />
        <circle cx="24" cy="12" r="0.7" />
        <circle cx="47" cy="29" r="0.7" />
      </g>
      {/* Aurora kıvrımları */}
      <path d="M9 30 C17 17, 25 15, 31 25 C36 33, 44 18, 55 21 C48 27, 42 32, 34 31 C27 30, 20 32, 9 30 Z" fill={`url(#${id}-aurora1)`} />
      <path d="M10 34 C19 25, 27 25, 33 32 C39 38, 46 27, 54 28 C48 34, 43 39, 35 37 C27 35, 21 36, 10 34 Z" fill={`url(#${id}-aurora2)`} />
      {/* Dağlar */}
      <path d="M8 51 L20 36 L27 43 L35 31 L44 42 L49 36 L56 51 Z" fill="#0B1224" stroke="#334155" strokeWidth="0.8" strokeLinejoin="round" />
      <path d="M35 31 L39 36 L36.5 35.2 L34.5 37.5 L32.5 35.2 Z" fill="#E0F2FE" fillOpacity="0.85" />
      <path d="M20 36 L23 40 L21 39.5 L19.5 41 L18 39.4 Z" fill="#E0F2FE" fillOpacity="0.75" />
      {/* Göl / kar */}
      <path d="M12 51 C20 47, 27 53, 33 51 C40 49, 47 53, 52 50 V54 H12 Z" fill="#164E63" />
      <path d="M17 51 C22 49, 25 52, 30 51" fill="none" stroke="#67E8F9" strokeWidth="0.9" strokeLinecap="round" strokeOpacity="0.75" />
      {/* Çamlar */}
      <path d="M46 52 L48.5 45 L51 52 Z M49.5 52 L52 46.5 L54.5 52 Z" fill="#064E3B" stroke="#10B981" strokeWidth="0.5" />
    </svg>
  );
};

// 3. Ay Işığı — Hilal, Bulut & Yıldızlar
export const PremiumMoonLightBadge = ({ className }: BadgeProps) => {
  const id = uidSafe(useId());
  return (
    <svg viewBox="0 0 64 64" className={cn('w-full h-full', className)}>
      <defs>
        <radialGradient id={`${id}-bg`} cx="50%" cy="32%" r="78%">
          <stop offset="0%" stopColor="#312E81" />
          <stop offset="58%" stopColor="#1E1B4B" />
          <stop offset="100%" stopColor="#0B1026" />
        </radialGradient>
        <radialGradient id={`${id}-moon`} cx="35%" cy="30%" r="72%">
          <stop offset="0%" stopColor="#FFFBEB" />
          <stop offset="55%" stopColor="#FDE68A" />
          <stop offset="100%" stopColor="#F59E0B" />
        </radialGradient>
        <radialGradient id={`${id}-halo`} cx="50%" cy="50%" r="50%">
          <stop offset="0%" stopColor="#FDE68A" stopOpacity="0.55" />
          <stop offset="100%" stopColor="#FDE68A" stopOpacity="0" />
        </radialGradient>
      </defs>
      <circle cx="32" cy="32" r="30" fill={`url(#${id}-bg)`} stroke="#818CF8" strokeWidth="2.2" />
      <circle cx="31" cy="29" r="23" fill={`url(#${id}-halo)`} />
      {/* Yıldızlar */}
      <g fill="#FEF08A">
        <circle cx="13" cy="18" r="1" />
        <circle cx="48" cy="16" r="1.2" />
        <circle cx="50" cy="34" r="0.9" />
        <circle cx="18" cy="11" r="0.7" />
        <path d="M44 23 L44.7 24.7 L46.4 25.4 L44.7 26.1 L44 27.8 L43.3 26.1 L41.6 25.4 L43.3 24.7 Z" />
      </g>
      {/* Ay */}
      <path d="M37 12 C25 15, 18 26, 21 37 C23.5 46, 32 51, 41 48 C34 47, 29 42, 28 35 C27 27, 31 19, 37 12 Z" fill={`url(#${id}-moon)`} stroke="#B45309" strokeWidth="0.8" />
      <path d="M26 25 C24.5 29, 24.5 34, 26 38" fill="none" stroke="#FFFBEB" strokeOpacity="0.65" strokeWidth="1.5" strokeLinecap="round" />
      {/* Bulutlar */}
      <path d="M19 45 C19 41.5, 22 39.5, 25.5 40 C27 37.5, 31.5 37.5, 33 40.5 C35.5 40, 38 41.5, 38 44.5 H19 Z" fill="#E0E7FF" stroke="#A5B4FC" strokeWidth="0.8" />
      <path d="M33 49 C33 46.8, 35 45.5, 37.2 46 C38.2 44.3, 41.3 44.3, 42.3 46.3 C44 46, 45.8 47.2, 45.8 49 Z" fill="#C7D2FE" stroke="#93C5FD" strokeWidth="0.7" />
      {/* Yıldız kayması */}
      <path d="M44 18 L49 13" stroke="#FDE68A" strokeWidth="1.2" strokeLinecap="round" strokeOpacity="0.8" />
      <circle cx="49" cy="13" r="1.3" fill="#FEF08A" />
    </svg>
  );
};

// 4. Volkan Enerjisi — Lav & Kül
export const PremiumVolcanoBadge = ({ className }: BadgeProps) => {
  const id = uidSafe(useId());
  return (
    <svg viewBox="0 0 64 64" className={cn('w-full h-full', className)}>
      <defs>
        <radialGradient id={`${id}-bg`} cx="50%" cy="32%" r="78%">
          <stop offset="0%" stopColor="#FFFBEB" />
          <stop offset="52%" stopColor="#FED7AA" />
          <stop offset="100%" stopColor="#F97316" />
        </radialGradient>
        <linearGradient id={`${id}-lava`} x1="0%" y1="0%" x2="100%" y2="100%">
          <stop offset="0%" stopColor="#FEF08A" />
          <stop offset="45%" stopColor="#FB923C" />
          <stop offset="100%" stopColor="#DC2626" />
        </linearGradient>
        <linearGradient id={`${id}-cone`} x1="0%" y1="0%" x2="100%" y2="100%">
          <stop offset="0%" stopColor="#78716C" />
          <stop offset="55%" stopColor="#44403C" />
          <stop offset="100%" stopColor="#1C1917" />
        </linearGradient>
      </defs>
      <circle cx="32" cy="32" r="30" fill={`url(#${id}-bg)`} stroke="#EA580C" strokeWidth="2.2" />
      <path d="M11 23 A22 22 0 0 1 24 11" fill="none" stroke="#FFFFFF" strokeOpacity="0.7" strokeWidth="2.4" strokeLinecap="round" />
      {/* Duman */}
      <path d="M28 17 C24 14, 28 10, 33 11 C34 6.5, 41 7, 41 12 C46 12, 46 17, 42 18 Z" fill="#CBD5E1" fillOpacity="0.85" stroke="#94A3B8" strokeWidth="0.7" />
      {/* Püskürme */}
      <path d="M28 22 C26 17, 29 15, 32 10 C33 15, 36 16, 36 21 C34 20, 32 21, 32 24 C31 21, 29 21, 28 22 Z" fill={`url(#${id}-lava)`} stroke="#B91C1C" strokeWidth="0.8" />
      <circle cx="22" cy="15" r="1.6" fill="#F97316" />
      <circle cx="42" cy="20" r="1.4" fill="#FBBF24" />
      <circle cx="39" cy="12" r="1.2" fill="#EF4444" />
      <circle cx="26" cy="11" r="1" fill="#FDE047" />
      {/* Volkan konisi */}
      <path d="M15 52 L26 23 H38 L49 52 Z" fill={`url(#${id}-cone)`} stroke="#1C1917" strokeWidth="1.3" strokeLinejoin="round" />
      <path d="M26 23 C28 26, 30 24, 32 26 C34 24, 36 26, 38 23 C36 21, 28 21, 26 23 Z" fill="#FB923C" stroke="#B91C1C" strokeWidth="0.8" />
      {/* Lav akıntıları */}
      <path d="M29 24 C28 30, 25 34, 27 41 M34 25 C36 31, 34 36, 37 45" fill="none" stroke={`url(#${id}-lava)`} strokeWidth="2.6" strokeLinecap="round" />
      <path d="M24 36 C23 40, 21 43, 22 48 M40 32 C42 37, 41 41, 43 46" fill="none" stroke="#FBBF24" strokeWidth="1.6" strokeLinecap="round" />
      <circle cx="27" cy="41" r="1.6" fill="#FEF08A" />
      <circle cx="37" cy="45" r="1.8" fill="#FEF08A" />
      {/* Zemin */}
      <path d="M10 52 C19 49, 27 54, 34 52 C41 50, 48 53, 54 51 V54 H10 Z" fill="#292524" />
      <path d="M14 52 C20 50.5, 25 52.5, 30 52" fill="none" stroke="#FB923C" strokeWidth="1" strokeLinecap="round" strokeOpacity="0.75" />
    </svg>
  );
};
