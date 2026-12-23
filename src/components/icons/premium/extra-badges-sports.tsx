import React, { useId } from 'react';
import { cn } from '@/lib/utils';

type BadgeProps = { className?: string };
const uidSafe = (raw: string) => raw.replace(/[^a-zA-Z0-9_-]/g, '');

// 1. Altın Düdük — Hakem & Fair Play
export const PremiumGoldenWhistleBadge = ({ className }: BadgeProps) => {
  const id = uidSafe(useId());
  return (
    <svg viewBox="0 0 64 64" className={cn('w-full h-full', className)}>
      <defs>
        <radialGradient id={`${id}-bg`} cx="50%" cy="30%" r="75%">
          <stop offset="0%" stopColor="#FEFCE8" />
          <stop offset="62%" stopColor="#FDE68A" />
          <stop offset="100%" stopColor="#F59E0B" />
        </radialGradient>
        <linearGradient id={`${id}-gold`} x1="0%" y1="0%" x2="100%" y2="100%">
          <stop offset="0%" stopColor="#FEF9C3" />
          <stop offset="42%" stopColor="#FBBF24" />
          <stop offset="78%" stopColor="#F59E0B" />
          <stop offset="100%" stopColor="#92400E" />
        </linearGradient>
        <linearGradient id={`${id}-ribbon`} x1="0%" y1="0%" x2="100%" y2="100%">
          <stop offset="0%" stopColor="#FB7185" />
          <stop offset="100%" stopColor="#BE123C" />
        </linearGradient>
      </defs>
      <circle cx="32" cy="32" r="30" fill={`url(#${id}-bg)`} stroke="#D97706" strokeWidth="2.2" />
      <path d="M11 23 A22 22 0 0 1 24 11" fill="none" stroke="#FFFFFF" strokeOpacity="0.75" strokeWidth="2.4" strokeLinecap="round" />
      {/* Boyun ipi */}
      <path d="M27 17 C23 9, 43 8, 43 20" fill="none" stroke="#DC2626" strokeWidth="2.2" strokeLinecap="round" />
      <path d="M27 17 C24 11, 30 9, 34 12" fill="none" stroke="#FB7185" strokeWidth="1" strokeLinecap="round" />
      {/* Düdük gövdesi */}
      <path d="M14 28 H34 C39 28, 42 31, 42 35 C42 39, 39 42, 35 42 C31 42, 29 39, 27 37 H19 C16 37, 14 35, 14 32 Z" fill={`url(#${id}-gold)`} stroke="#78350F" strokeWidth="1.6" strokeLinejoin="round" />
      <path d="M15 30 H33 C36 30, 38 31, 39 33" fill="none" stroke="#FFFBEB" strokeOpacity="0.85" strokeWidth="1.3" strokeLinecap="round" />
      {/* Hava deliği & top */}
      <circle cx="27" cy="30.5" r="2.2" fill="#78350F" />
      <circle cx="36.5" cy="35" r="6.8" fill={`url(#${id}-gold)`} stroke="#78350F" strokeWidth="1.4" />
      <circle cx="36.5" cy="35" r="4.4" fill="#FFFBEB" stroke="#D97706" strokeWidth="0.9" />
      <path d="M36.5 31.6 L37.5 33.9 L39.9 34.2 L38.1 35.8 L38.7 38.1 L36.5 36.9 L34.3 38.1 L34.9 35.8 L33.1 34.2 L35.5 33.9 Z" fill="#B45309" />
      {/* Ses dalgaları */}
      <path d="M47 29 C49.5 31, 49.5 35, 47 37" fill="none" stroke="#EF4444" strokeWidth="1.6" strokeLinecap="round" />
      <path d="M50.5 26 C54.5 30, 54.5 36, 50.5 40" fill="none" stroke="#F59E0B" strokeWidth="1.4" strokeLinecap="round" strokeOpacity="0.8" />
      {/* Kurdele yansıması */}
      <polygon points="24,45 31,45 28,54 24.5,51 21,53.5" fill={`url(#${id}-ribbon)`} />
      <path d="M48 16 L48.8 18.2 L51 19 L48.8 19.8 L48 22 L47.2 19.8 L45 19 L47.2 18.2 Z" fill="#FDE047" />
    </svg>
  );
};

// 2. Şampiyonluk Yüzüğü — Elmas & Defne
export const PremiumChampionRingBadge = ({ className }: BadgeProps) => {
  const id = uidSafe(useId());
  return (
    <svg viewBox="0 0 64 64" className={cn('w-full h-full', className)}>
      <defs>
        <radialGradient id={`${id}-bg`} cx="50%" cy="30%" r="75%">
          <stop offset="0%" stopColor="#FAF5FF" />
          <stop offset="60%" stopColor="#DDD6FE" />
          <stop offset="100%" stopColor="#8B5CF6" />
        </radialGradient>
        <linearGradient id={`${id}-gold`} x1="0%" y1="0%" x2="100%" y2="100%">
          <stop offset="0%" stopColor="#FEF9C3" />
          <stop offset="45%" stopColor="#FBBF24" />
          <stop offset="100%" stopColor="#92400E" />
        </linearGradient>
        <linearGradient id={`${id}-gem`} x1="0%" y1="0%" x2="100%" y2="100%">
          <stop offset="0%" stopColor="#E0F2FE" />
          <stop offset="45%" stopColor="#7DD3FC" />
          <stop offset="100%" stopColor="#2563EB" />
        </linearGradient>
      </defs>
      <circle cx="32" cy="32" r="30" fill={`url(#${id}-bg)`} stroke="#7C3AED" strokeWidth="2.2" />
      <path d="M11 23 A22 22 0 0 1 24 11" fill="none" stroke="#FFFFFF" strokeOpacity="0.65" strokeWidth="2.4" strokeLinecap="round" />
      {/* Defne yaprakları */}
      <g fill="#34D399" stroke="#047857" strokeWidth="0.6">
        <ellipse cx="14" cy="40" rx="4.6" ry="2.1" transform="rotate(-35 14 40)" />
        <ellipse cx="17" cy="45" rx="4.6" ry="2.1" transform="rotate(-15 17 45)" />
        <ellipse cx="50" cy="40" rx="4.6" ry="2.1" transform="rotate(35 50 40)" />
        <ellipse cx="47" cy="45" rx="4.6" ry="2.1" transform="rotate(15 47 45)" />
      </g>
      {/* Yüzük halkası */}
      <circle cx="32" cy="40" r="11.5" fill="none" stroke="#78350F" strokeWidth="5.2" />
      <circle cx="32" cy="40" r="11.5" fill="none" stroke={`url(#${id}-gold)`} strokeWidth="3.8" />
      <path d="M22.5 35 A11.5 11.5 0 0 1 32 28.5" fill="none" stroke="#FFFBEB" strokeOpacity="0.85" strokeWidth="1.2" strokeLinecap="round" />
      {/* Elmas */}
      <polygon points="32,10 40,18 32,29 24,18" fill={`url(#${id}-gem)`} stroke="#1E40AF" strokeWidth="1.3" strokeLinejoin="round" />
      <polygon points="32,10 35,18 32,29 29,18" fill="#BAE6FD" fillOpacity="0.75" />
      <polygon points="24,18 29,18 32,29" fill="#38BDF8" fillOpacity="0.6" />
      <line x1="24" y1="18" x2="40" y2="18" stroke="#FFFFFF" strokeWidth="0.9" strokeOpacity="0.8" />
      <path d="M47 12 L47.9 14.3 L50.2 15.2 L47.9 16.1 L47 18.4 L46.1 16.1 L43.8 15.2 L46.1 14.3 Z" fill="#FDE047" />
      <circle cx="17" cy="20" r="1.2" fill="#FDE047" />
    </svg>
  );
};

// 3. Yüzme Şampiyonu — Dalga & Altın Madalya
export const PremiumSwimmerBadge = ({ className }: BadgeProps) => {
  const id = uidSafe(useId());
  return (
    <svg viewBox="0 0 64 64" className={cn('w-full h-full', className)}>
      <defs>
        <radialGradient id={`${id}-bg`} cx="50%" cy="28%" r="78%">
          <stop offset="0%" stopColor="#ECFEFF" />
          <stop offset="58%" stopColor="#A5F3FC" />
          <stop offset="100%" stopColor="#0EA5E9" />
        </radialGradient>
        <linearGradient id={`${id}-wave`} x1="0%" y1="0%" x2="100%" y2="100%">
          <stop offset="0%" stopColor="#38BDF8" />
          <stop offset="100%" stopColor="#0369A1" />
        </linearGradient>
      </defs>
      <circle cx="32" cy="32" r="30" fill={`url(#${id}-bg)`} stroke="#0284C7" strokeWidth="2.2" />
      <path d="M11 23 A22 22 0 0 1 24 11" fill="none" stroke="#FFFFFF" strokeOpacity="0.7" strokeWidth="2.4" strokeLinecap="round" />
      {/* Yüzücü başı & kollar */}
      <circle cx="32" cy="24" r="6.2" fill="#FDE68A" stroke="#B45309" strokeWidth="1.2" />
      <path d="M25.5 22.5 C27 18.5, 37 18.5, 38.5 22.5 C36 21, 28 21, 25.5 22.5 Z" fill="#0F172A" />
      <rect x="26.5" y="22.5" width="4.5" height="3.2" rx="1.4" fill="#38BDF8" stroke="#0C4A6E" strokeWidth="0.6" />
      <rect x="33" y="22.5" width="4.5" height="3.2" rx="1.4" fill="#38BDF8" stroke="#0C4A6E" strokeWidth="0.6" />
      <path d="M32 24.1 H33" stroke="#0C4A6E" strokeWidth="1" />
      <path d="M22 31 C25 26, 28 28, 32 31 C36 34, 40 33, 44 28" fill="none" stroke="#FDE68A" strokeWidth="3.4" strokeLinecap="round" />
      {/* Dalgalar */}
      <path d="M10 39 C16 33, 21 33, 27 39 C33 45, 38 45, 44 39 C48 35, 51 34, 54 36 V52 H10 Z" fill={`url(#${id}-wave)`} />
      <path d="M12 44 C18 40, 23 40, 28 45 M34 45 C39 41, 44 41, 50 45" fill="none" stroke="#E0F2FE" strokeWidth="1.6" strokeLinecap="round" strokeOpacity="0.7" />
      <path d="M13 37 C18 32, 23 32, 28 37 C33 42, 38 42, 43 37 C47 33, 50 33, 53 35" fill="none" stroke="#FFFFFF" strokeWidth="1.8" strokeLinecap="round" strokeOpacity="0.85" />
      {/* Su damlaları */}
      <circle cx="15" cy="21" r="1.5" fill="#FFFFFF" fillOpacity="0.85" />
      <circle cx="47" cy="18" r="1.2" fill="#FFFFFF" fillOpacity="0.85" />
      <circle cx="50" cy="25" r="0.9" fill="#FFFFFF" fillOpacity="0.7" />
      {/* Madalya yıldızı */}
      <circle cx="47" cy="42" r="6.8" fill="#FBBF24" stroke="#92400E" strokeWidth="1.3" />
      <circle cx="47" cy="42" r="4.8" fill="#FEF3C7" stroke="#D97706" strokeWidth="0.8" />
      <path d="M47 38.3 L48.2 41 L51 41.4 L49 43.3 L49.5 46 L47 44.6 L44.5 46 L45 43.3 L43 41.4 L45.8 41 Z" fill="#B45309" />
    </svg>
  );
};

// 4. Buz Pateni Yıldızı — Kış Sporu
export const PremiumIceSkateBadge = ({ className }: BadgeProps) => {
  const id = uidSafe(useId());
  return (
    <svg viewBox="0 0 64 64" className={cn('w-full h-full', className)}>
      <defs>
        <radialGradient id={`${id}-bg`} cx="50%" cy="28%" r="78%">
          <stop offset="0%" stopColor="#F0F9FF" />
          <stop offset="58%" stopColor="#BAE6FD" />
          <stop offset="100%" stopColor="#38BDF8" />
        </radialGradient>
        <linearGradient id={`${id}-boot`} x1="0%" y1="0%" x2="100%" y2="100%">
          <stop offset="0%" stopColor="#FFFFFF" />
          <stop offset="55%" stopColor="#E2E8F0" />
          <stop offset="100%" stopColor="#94A3B8" />
        </linearGradient>
        <linearGradient id={`${id}-blade`} x1="0%" y1="0%" x2="100%" y2="100%">
          <stop offset="0%" stopColor="#FEF9C3" />
          <stop offset="50%" stopColor="#FBBF24" />
          <stop offset="100%" stopColor="#B45309" />
        </linearGradient>
      </defs>
      <circle cx="32" cy="32" r="30" fill={`url(#${id}-bg)`} stroke="#0284C7" strokeWidth="2.2" />
      <path d="M11 23 A22 22 0 0 1 24 11" fill="none" stroke="#FFFFFF" strokeOpacity="0.75" strokeWidth="2.4" strokeLinecap="round" />
      {/* Kar taneleri */}
      <g stroke="#FFFFFF" strokeWidth="1.1" strokeLinecap="round" strokeOpacity="0.85">
        <path d="M14 17 V23 M11.5 18.5 L16.5 21.5 M16.5 18.5 L11.5 21.5" />
        <path d="M49 15 V20 M46.8 16.3 L51.2 18.7 M51.2 16.3 L46.8 18.7" />
        <path d="M48 47 V52 M45.8 48.3 L50.2 50.7 M50.2 48.3 L45.8 50.7" />
      </g>
      {/* Paten botu */}
      <path d="M20 14 H30 V29 C30 31, 32 32, 35 33 C40 34.5, 44 36.5, 44 42 H19 C18 40, 18 38, 19 36 Z" fill={`url(#${id}-boot)`} stroke="#475569" strokeWidth="1.5" strokeLinejoin="round" />
      <path d="M20 36 H44 V42 H19 Z" fill="#EF4444" stroke="#991B1B" strokeWidth="0.8" />
      <path d="M21 29 H30" stroke="#94A3B8" strokeWidth="1" />
      {/* Bağcıklar */}
      <path d="M22 18 H28 M22 21 H28 M22 24 H28" stroke="#0284C7" strokeWidth="1.5" strokeLinecap="round" />
      <path d="M25 15.5 L25 26.5" stroke="#0284C7" strokeWidth="1.1" strokeLinecap="round" />
      <path d="M25 15.5 C22.5 13.5, 21 15, 22.5 16.5 M25 15.5 C27.5 13.5, 29 15, 27.5 16.5" fill="none" stroke="#0284C7" strokeWidth="1" strokeLinecap="round" />
      {/* Bıçak */}
      <path d="M17 45 H49 C51 45, 51 48, 49 48 H17 C15 48, 15 45, 17 45 Z" fill={`url(#${id}-blade)`} stroke="#78350F" strokeWidth="1" />
      <path d="M18 46 H47" stroke="#FFFBEB" strokeOpacity="0.8" strokeWidth="0.8" strokeLinecap="round" />
      <path d="M22 42 V45 M38 42 V45" stroke="#475569" strokeWidth="1.8" />
      {/* Buzda süzülme izi */}
      <path d="M11 49 C17 47, 24 51, 32 50 C40 49, 46 52, 53 49" fill="none" stroke="#FFFFFF" strokeWidth="1.5" strokeLinecap="round" strokeOpacity="0.75" />
    </svg>
  );
};
