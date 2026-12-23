import React, { useId } from 'react';
import { cn } from '@/lib/utils';

type BadgeProps = { className?: string };
const uidSafe = (raw: string) => raw.replace(/[^a-zA-Z0-9_-]/g, '');

// 1. Efsanevi Ejderha — Ateş Nefesli Koruyucu
export const PremiumDragonBadge = ({ className }: BadgeProps) => {
  const id = uidSafe(useId());
  return (
    <svg viewBox="0 0 64 64" className={cn('w-full h-full', className)}>
      <defs>
        <radialGradient id={`${id}-bg`} cx="50%" cy="30%" r="75%">
          <stop offset="0%" stopColor="#FFF7ED" />
          <stop offset="58%" stopColor="#FECACA" />
          <stop offset="100%" stopColor="#F43F5E" />
        </radialGradient>
        <linearGradient id={`${id}-red`} x1="0%" y1="0%" x2="100%" y2="100%">
          <stop offset="0%" stopColor="#FB7185" />
          <stop offset="48%" stopColor="#E11D48" />
          <stop offset="100%" stopColor="#7F1D1D" />
        </linearGradient>
        <linearGradient id={`${id}-orange`} x1="0%" y1="0%" x2="100%" y2="100%">
          <stop offset="0%" stopColor="#FDE047" />
          <stop offset="55%" stopColor="#F97316" />
          <stop offset="100%" stopColor="#B45309" />
        </linearGradient>
      </defs>
      <circle cx="32" cy="32" r="30" fill={`url(#${id}-bg)`} stroke="#E11D48" strokeWidth="2.2" />
      <path d="M11 23 A22 22 0 0 1 24 11" fill="none" stroke="#FFFFFF" strokeOpacity="0.65" strokeWidth="2.4" strokeLinecap="round" />
      {/* Kanatlar */}
      <path d="M33 27 C24 19, 16 17, 10 19 C14 23, 15 27, 13 31 C19 30, 26 31, 32 34 Z" fill="#F97316" stroke="#7C2D12" strokeWidth="1.2" strokeLinejoin="round" />
      <path d="M33 27 C42 19, 50 17, 55 19 C51 23, 50 27, 52 31 C46 30, 40 31, 34 34 Z" fill="#F97316" stroke="#7C2D12" strokeWidth="1.2" strokeLinejoin="round" />
      {/* Boyun / kıvrım */}
      <path d="M29 40 C23 42, 22 48, 26 51 C31 54, 39 53, 43 49 C45 46, 43 43, 40 43" fill="none" stroke={`url(#${id}-red)`} strokeWidth="6" strokeLinecap="round" />
      {/* Kafa */}
      <path d="M26 21 C28 15, 37 14, 42 18 C46 21, 47 27, 45 32 C42 37, 36 39, 31 37 C26 35, 23 28, 26 21 Z" fill={`url(#${id}-red)`} stroke="#7F1D1D" strokeWidth="1.4" />
      {/* Boynuzlar */}
      <path d="M28 17 C25 11, 20 10, 17 12 C20 14, 21 17, 22 20 Z" fill={`url(#${id}-orange)`} stroke="#78350F" strokeWidth="0.9" />
      <path d="M39 16 C41 10, 46 8, 50 10 C47 12, 47 16, 46 20 Z" fill={`url(#${id}-orange)`} stroke="#78350F" strokeWidth="0.9" />
      {/* Ateş nefesi */}
      <path d="M45 27 C49 27, 52 29, 55 27 C53 31, 52 34, 48 34 C51 36, 51 39, 49 41 C47 36, 44 34, 43 31 Z" fill="#FDE047" stroke="#EA580C" strokeWidth="0.8" />
      <path d="M45 29 C48 29, 50 30, 51 30 C49 32, 48 33, 46 33 Z" fill="#FFFFFF" fillOpacity="0.75" />
      {/* Göz & dişler */}
      <path d="M29 24 C31 22, 34 22, 36 24 C34 26, 31 26, 29 24 Z" fill="#FDE047" stroke="#7C2D12" strokeWidth="0.8" />
      <ellipse cx="32.5" cy="24" rx="0.9" ry="1.8" fill="#0F172A" />
      <path d="M30 32 C33 34, 37 34, 40 32 L39 35 L37 33.5 L35.5 36 L34 33.5 L32 35.5 Z" fill="#FFFBEB" stroke="#7F1D1D" strokeWidth="0.6" />
      <circle cx="27.5" cy="29" r="1" fill="#FBBF24" fillOpacity="0.7" />
      <path d="M15 45 L15.8 47.2 L18 48 L15.8 48.8 L15 51 L14.2 48.8 L12 48 L14.2 47.2 Z" fill="#FDE047" />
    </svg>
  );
};

// 2. Piksel Kahraman — 8-Bit Efsane
export const PremiumPixelHeroBadge = ({ className }: BadgeProps) => {
  const id = uidSafe(useId());
  return (
    <svg viewBox="0 0 64 64" className={cn('w-full h-full', className)} shapeRendering="crispEdges">
      <defs>
        <radialGradient id={`${id}-bg`} cx="50%" cy="30%" r="75%">
          <stop offset="0%" stopColor="#F0FDF4" />
          <stop offset="60%" stopColor="#BBF7D0" />
          <stop offset="100%" stopColor="#22C55E" />
        </radialGradient>
      </defs>
      <circle cx="32" cy="32" r="30" fill={`url(#${id}-bg)`} stroke="#16A34A" strokeWidth="2.2" />
      {/* Piksel bulutlar */}
      <g fill="#FFFFFF" fillOpacity="0.75">
        <rect x="12" y="16" width="3" height="3" />
        <rect x="9" y="19" width="9" height="3" />
        <rect x="48" y="19" width="3" height="3" />
        <rect x="45" y="22" width="9" height="3" />
      </g>
      {/* Kalkan */}
      <g fill="#2563EB" stroke="#1E3A8A" strokeWidth="0.8">
        <rect x="14" y="30" width="14" height="14" />
        <rect x="16" y="28" width="10" height="18" />
        <rect x="18" y="26" width="6" height="22" />
        <rect x="14" y="44" width="4" height="3" />
        <rect x="24" y="44" width="4" height="3" />
      </g>
      <g fill="#93C5FD">
        <rect x="17" y="32" width="8" height="3" />
        <rect x="19.5" y="29" width="3" height="9" />
      </g>
      {/* Kahraman gövdesi */}
      <g>
        <rect x="28" y="24" width="14" height="4" fill="#F97316" />
        <rect x="30" y="20" width="10" height="4" fill="#F97316" />
        <rect x="28" y="28" width="14" height="12" fill="#FDE68A" />
        <rect x="31" y="30" width="3" height="3" fill="#0F172A" />
        <rect x="37" y="30" width="3" height="3" fill="#0F172A" />
        <rect x="32" y="35" width="6" height="2" fill="#B45309" />
        <rect x="29" y="40" width="4" height="9" fill="#2563EB" />
        <rect x="37" y="40" width="4" height="9" fill="#2563EB" />
        <rect x="27" y="49" width="7" height="3" fill="#7C2D12" />
        <rect x="36" y="49" width="7" height="3" fill="#7C2D12" />
        <rect x="27" y="28" width="3" height="8" fill="#FDE68A" />
        <rect x="40" y="28" width="3" height="8" fill="#FDE68A" />
        {/* Kılıç */}
        <rect x="43" y="18" width="3" height="20" fill="#E2E8F0" />
        <rect x="43" y="18" width="1" height="20" fill="#FFFFFF" />
        <rect x="41" y="36" width="7" height="3" fill="#FACC15" />
        <rect x="42" y="39" width="5" height="4" fill="#92400E" />
      </g>
      {/* Parıltılar */}
      <rect x="49" y="29" width="2" height="2" fill="#FEF08A" />
      <rect x="52" y="25" width="1.5" height="1.5" fill="#FEF08A" />
      <rect x="24" y="14" width="2" height="2" fill="#FEF08A" />
    </svg>
  );
};

// 3. Sanal Gerçeklik — VR Gözlük
export const PremiumVrHeadsetBadge = ({ className }: BadgeProps) => {
  const id = uidSafe(useId());
  return (
    <svg viewBox="0 0 64 64" className={cn('w-full h-full', className)}>
      <defs>
        <radialGradient id={`${id}-bg`} cx="50%" cy="30%" r="75%">
          <stop offset="0%" stopColor="#F5F3FF" />
          <stop offset="58%" stopColor="#DDD6FE" />
          <stop offset="100%" stopColor="#8B5CF6" />
        </radialGradient>
        <linearGradient id={`${id}-visor`} x1="0%" y1="0%" x2="100%" y2="100%">
          <stop offset="0%" stopColor="#0EA5E9" />
          <stop offset="50%" stopColor="#4F46E5" />
          <stop offset="100%" stopColor="#312E81" />
        </linearGradient>
        <linearGradient id={`${id}-shell`} x1="0%" y1="0%" x2="100%" y2="100%">
          <stop offset="0%" stopColor="#FFFFFF" />
          <stop offset="60%" stopColor="#E2E8F0" />
          <stop offset="100%" stopColor="#94A3B8" />
        </linearGradient>
      </defs>
      <circle cx="32" cy="32" r="30" fill={`url(#${id}-bg)`} stroke="#7C3AED" strokeWidth="2.2" />
      <path d="M11 23 A22 22 0 0 1 24 11" fill="none" stroke="#FFFFFF" strokeOpacity="0.7" strokeWidth="2.4" strokeLinecap="round" />
      {/* Kayış */}
      <path d="M15 32 C12 32, 12 40, 15 40 M49 32 C52 32, 52 40, 49 40" fill="none" stroke="#475569" strokeWidth="2.4" strokeLinecap="round" />
      {/* Gövde */}
      <path d="M15 27 C15 23, 19 21, 23 21 H41 C45 21, 49 23, 49 27 V37 C49 41, 45 43, 41 43 H37 C35 43, 34 41, 32 39 C30 41, 29 43, 27 43 H23 C19 43, 15 41, 15 37 Z" fill={`url(#${id}-shell)`} stroke="#475569" strokeWidth="1.5" />
      {/* Vizör */}
      <path d="M18 27 C18 25, 20 24, 23 24 H30 C31 24, 31.5 25, 31.5 27 V34 C31.5 36, 30 37, 28 37 H24 C20 37, 18 35, 18 32 Z" fill={`url(#${id}-visor)`} stroke="#1E1B4B" strokeWidth="1.2" />
      <path d="M46 27 C46 25, 44 24, 41 24 H36.5 C35.5 24, 35 25, 35 27 V34 C35 36, 36.5 37, 38 37 H40 C44 37, 46 35, 46 32 Z" fill={`url(#${id}-visor)`} opacity="0.88" stroke="#1E1B4B" strokeWidth="1.2" />
      {/* Lens parıltıları */}
      <path d="M21 27 C22 25.5, 25 25.5, 27 27" fill="none" stroke="#67E8F9" strokeWidth="1.8" strokeLinecap="round" />
      <path d="M38 27 C39 25.5, 41.5 25.5, 43.5 27" fill="none" stroke="#67E8F9" strokeWidth="1.6" strokeLinecap="round" />
      <path d="M20 32 L23 34 M43 31 L41 33" stroke="#A5F3FC" strokeWidth="1" strokeLinecap="round" opacity="0.65" />
      {/* Neon halka */}
      <ellipse cx="32" cy="45" rx="13" ry="3.2" fill="none" stroke="#22D3EE" strokeWidth="1.4" strokeDasharray="3 2" opacity="0.85" />
      {/* Yıldızlar */}
      <path d="M10 18 L10.7 19.7 L12.4 20.4 L10.7 21.1 L10 22.8 L9.3 21.1 L7.6 20.4 L9.3 19.7 Z" fill="#FDE047" />
      <circle cx="51" cy="15" r="1.2" fill="#FDE047" />
    </svg>
  );
};

// 4. E-Spor Şampiyonu — Oyun Kupa
export const PremiumEsportTrophyBadge = ({ className }: BadgeProps) => {
  const id = uidSafe(useId());
  return (
    <svg viewBox="0 0 64 64" className={cn('w-full h-full', className)}>
      <defs>
        <radialGradient id={`${id}-bg`} cx="50%" cy="30%" r="75%">
          <stop offset="0%" stopColor="#F0F9FF" />
          <stop offset="58%" stopColor="#BAE6FD" />
          <stop offset="100%" stopColor="#6366F1" />
        </radialGradient>
        <linearGradient id={`${id}-cup`} x1="0%" y1="0%" x2="100%" y2="0%">
          <stop offset="0%" stopColor="#D97706" />
          <stop offset="35%" stopColor="#FEF08A" />
          <stop offset="68%" stopColor="#F59E0B" />
          <stop offset="100%" stopColor="#92400E" />
        </linearGradient>
      </defs>
      <circle cx="32" cy="32" r="30" fill={`url(#${id}-bg)`} stroke="#4F46E5" strokeWidth="2.2" />
      <path d="M11 23 A22 22 0 0 1 24 11" fill="none" stroke="#FFFFFF" strokeOpacity="0.7" strokeWidth="2.4" strokeLinecap="round" />
      {/* Kupa kulpları */}
      <path d="M20 19 C12 19, 12 33, 23 34" fill="none" stroke="#B45309" strokeWidth="3.4" strokeLinecap="round" />
      <path d="M44 19 C52 19, 52 33, 41 34" fill="none" stroke="#B45309" strokeWidth="3.4" strokeLinecap="round" />
      {/* Kupa gövdesi */}
      <path d="M19 14 H45 V25 C45 34, 39 39, 32 39 C25 39, 19 34, 19 25 Z" fill={`url(#${id}-cup)`} stroke="#78350F" strokeWidth="1.4" />
      <path d="M24 17 C24 29, 28 34, 32 36" fill="none" stroke="#FFFBEB" strokeOpacity="0.65" strokeWidth="1.6" strokeLinecap="round" />
      {/* Kupa üzerinde gamepad */}
      <rect x="24.5" y="23.5" width="15" height="9" rx="4" fill="#312E81" stroke="#A5B4FC" strokeWidth="0.9" />
      <path d="M27.5 28 H31.5 M29.5 26 V30" stroke="#FFFFFF" strokeWidth="1.5" strokeLinecap="round" />
      <circle cx="35.5" cy="27" r="1.1" fill="#FDE047" />
      <circle cx="37" cy="29.4" r="1.1" fill="#FB7185" />
      {/* Ayak & taban */}
      <rect x="28.5" y="39" width="7" height="6" fill={`url(#${id}-cup)`} stroke="#78350F" strokeWidth="0.9" />
      <rect x="21" y="45" width="22" height="4.5" rx="2" fill="#312E81" stroke="#1E1B4B" strokeWidth="1" />
      <rect x="24" y="46.5" width="16" height="1.5" rx="0.7" fill="#FDE047" />
      {/* Yıldızlar */}
      <path d="M32 9 L33 11.4 L35.5 11.8 L33.6 13.5 L34.1 16 L32 14.7 L29.9 16 L30.4 13.5 L28.5 11.8 L31 11.4 Z" fill="#FEF08A" stroke="#B45309" strokeWidth="0.5" />
      <circle cx="13" cy="24" r="1.1" fill="#FDE047" />
      <circle cx="51" cy="24" r="1.1" fill="#FDE047" />
    </svg>
  );
};

// 5. Retro Uzaylı — Neon Arcade Efsanesi
export const PremiumSpaceInvaderBadge = ({ className }: BadgeProps) => {
  const id = uidSafe(useId());
  return (
    <svg viewBox="0 0 64 64" className={cn('w-full h-full', className)} shapeRendering="crispEdges">
      <defs>
        <radialGradient id={`${id}-bg`} cx="50%" cy="35%" r="78%">
          <stop offset="0%" stopColor="#3B0764" />
          <stop offset="55%" stopColor="#1E1B4B" />
          <stop offset="100%" stopColor="#090B1A" />
        </radialGradient>
      </defs>
      <circle cx="32" cy="32" r="30" fill={`url(#${id}-bg)`} stroke="#22D3EE" strokeWidth="2.2" />
      {/* Yıldızlar */}
      <g fill="#A5F3FC">
        <rect x="13" y="15" width="1.6" height="1.6" />
        <rect x="48" y="13" width="2" height="2" />
        <rect x="50" y="40" width="1.6" height="1.6" />
        <rect x="14" y="42" width="1.6" height="1.6" />
        <rect x="22" y="11" width="1.2" height="1.2" fill="#FDE047" />
      </g>
      {/* Uzaylı */}
      <g fill="#4ADE80">
        <rect x="22" y="18" width="6" height="4" />
        <rect x="36" y="18" width="6" height="4" />
        <rect x="18" y="22" width="28" height="12" />
        <rect x="14" y="26" width="4" height="10" />
        <rect x="46" y="26" width="4" height="10" />
        <rect x="22" y="34" width="6" height="8" />
        <rect x="36" y="34" width="6" height="8" />
        <rect x="18" y="42" width="8" height="4" />
        <rect x="38" y="42" width="8" height="4" />
      </g>
      <g fill="#A7F3D0">
        <rect x="20" y="24" width="16" height="2" />
      </g>
      {/* Gözler */}
      <g fill="#0F172A">
        <rect x="23" y="27" width="6" height="5" />
        <rect x="35" y="27" width="6" height="5" />
      </g>
      <g fill="#F0FDF4">
        <rect x="24" y="28" width="2" height="2" />
        <rect x="36" y="28" width="2" height="2" />
      </g>
      {/* Ağız */}
      <g fill="#0F172A">
        <rect x="26" y="34" width="12" height="2" />
        <rect x="28" y="32" width="2" height="2" />
        <rect x="34" y="32" width="2" height="2" />
      </g>
      {/* Antenler */}
      <g fill="#FDE047">
        <rect x="25" y="14" width="2" height="4" />
        <rect x="37" y="14" width="2" height="4" />
      </g>
      {/* Lazer */}
      <g fill="#22D3EE">
        <rect x="31" y="48" width="2" height="4" />
      </g>
    </svg>
  );
};
