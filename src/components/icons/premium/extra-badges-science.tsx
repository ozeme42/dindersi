import React, { useId } from 'react';
import { cn } from '@/lib/utils';

type BadgeProps = { className?: string };
const uidSafe = (raw: string) => raw.replace(/[^a-zA-Z0-9_-]/g, '');

// 1. Yapay Zekâ — Nöral İşlemci
export const PremiumAiChipBadge = ({ className }: BadgeProps) => {
  const id = uidSafe(useId());
  return (
    <svg viewBox="0 0 64 64" className={cn('w-full h-full', className)}>
      <defs>
        <radialGradient id={`${id}-bg`} cx="50%" cy="30%" r="75%">
          <stop offset="0%" stopColor="#ECFEFF" />
          <stop offset="58%" stopColor="#A5F3FC" />
          <stop offset="100%" stopColor="#0891B2" />
        </radialGradient>
        <linearGradient id={`${id}-chip`} x1="0%" y1="0%" x2="100%" y2="100%">
          <stop offset="0%" stopColor="#1E293B" />
          <stop offset="55%" stopColor="#0F172A" />
          <stop offset="100%" stopColor="#020617" />
        </linearGradient>
        <linearGradient id={`${id}-core`} x1="0%" y1="0%" x2="100%" y2="100%">
          <stop offset="0%" stopColor="#22D3EE" />
          <stop offset="50%" stopColor="#818CF8" />
          <stop offset="100%" stopColor="#C084FC" />
        </linearGradient>
      </defs>
      <circle cx="32" cy="32" r="30" fill={`url(#${id}-bg)`} stroke="#0891B2" strokeWidth="2.2" />
      <path d="M11 23 A22 22 0 0 1 24 11" fill="none" stroke="#FFFFFF" strokeOpacity="0.7" strokeWidth="2.4" strokeLinecap="round" />
      {/* Devre izleri */}
      <g stroke="#0E7490" strokeWidth="1.2" strokeLinecap="round" fill="none">
        <path d="M18 27 H14 V19" />
        <path d="M46 27 H50 V19" />
        <path d="M18 37 H12 V45" />
        <path d="M46 37 H52 V45" />
        <path d="M27 18 V13 H20" />
        <path d="M37 46 V51 H44" />
      </g>
      <circle cx="14" cy="19" r="1.5" fill="#FDE047" stroke="#92400E" strokeWidth="0.5" />
      <circle cx="50" cy="19" r="1.5" fill="#FDE047" stroke="#92400E" strokeWidth="0.5" />
      <circle cx="12" cy="45" r="1.5" fill="#FDE047" stroke="#92400E" strokeWidth="0.5" />
      <circle cx="52" cy="45" r="1.5" fill="#FDE047" stroke="#92400E" strokeWidth="0.5" />
      {/* Çip gövdesi */}
      <rect x="16" y="18" width="32" height="28" rx="5" fill={`url(#${id}-chip)`} stroke="#334155" strokeWidth="1.6" />
      <rect x="19" y="21" width="26" height="22" rx="3.5" fill="none" stroke="#22D3EE" strokeWidth="0.9" strokeDasharray="2 1.6" strokeOpacity="0.7" />
      <rect x="23" y="25" width="18" height="14" rx="3" fill={`url(#${id}-core)`} fillOpacity="0.18" stroke="#67E8F9" strokeWidth="1" />
      {/* AI yazısı */}
      <text x="32" y="35.4" fontFamily="Arial, sans-serif" fontSize="9.5" fontWeight="900" fill="#E0F2FE" textAnchor="middle" letterSpacing="0.4">AI</text>
      {/* Bacaklar */}
      <g stroke="#FBBF24" strokeWidth="1.6" strokeLinecap="round">
        <path d="M22 46 V50 M27 46 V50 M32 46 V50 M37 46 V50 M42 46 V50" />
        <path d="M22 14 V18 M27 14 V18 M32 14 V18 M37 14 V18 M42 14 V18" />
      </g>
      {/* Parıltı */}
      <path d="M48 9 L48.8 11.2 L51 12 L48.8 12.8 L48 15 L47.2 12.8 L45 12 L47.2 11.2 Z" fill="#FEF08A" />
    </svg>
  );
};

// 2. Uzay Roketi — Yıldızlara Yolculuk
export const PremiumRocketBadge = ({ className }: BadgeProps) => {
  const id = uidSafe(useId());
  return (
    <svg viewBox="0 0 64 64" className={cn('w-full h-full', className)}>
      <defs>
        <radialGradient id={`${id}-bg`} cx="50%" cy="30%" r="78%">
          <stop offset="0%" stopColor="#EFF6FF" />
          <stop offset="58%" stopColor="#BFDBFE" />
          <stop offset="100%" stopColor="#3B82F6" />
        </radialGradient>
        <linearGradient id={`${id}-body`} x1="0%" y1="0%" x2="100%" y2="100%">
          <stop offset="0%" stopColor="#FFFFFF" />
          <stop offset="55%" stopColor="#E2E8F0" />
          <stop offset="100%" stopColor="#94A3B8" />
        </linearGradient>
        <linearGradient id={`${id}-flame`} x1="0%" y1="0%" x2="0%" y2="100%">
          <stop offset="0%" stopColor="#FEF08A" />
          <stop offset="45%" stopColor="#FB923C" />
          <stop offset="100%" stopColor="#DC2626" />
        </linearGradient>
      </defs>
      <circle cx="32" cy="32" r="30" fill={`url(#${id}-bg)`} stroke="#2563EB" strokeWidth="2.2" />
      <path d="M11 23 A22 22 0 0 1 24 11" fill="none" stroke="#FFFFFF" strokeOpacity="0.7" strokeWidth="2.4" strokeLinecap="round" />
      {/* Yıldızlar */}
      <circle cx="13" cy="20" r="1" fill="#FEF08A" />
      <circle cx="50" cy="17" r="1.2" fill="#FEF08A" />
      <circle cx="49" cy="43" r="0.9" fill="#FEF08A" />
      <circle cx="15" cy="46" r="0.9" fill="#FEF08A" />
      {/* Motor alevi */}
      <path d="M27 43 C24 48, 26 53, 29 55 C29.5 51, 31 49, 32 47 C33 49, 34.5 51, 35 55 C38 53, 40 48, 37 43 Z" fill={`url(#${id}-flame)`} stroke="#B91C1C" strokeWidth="0.8" strokeLinejoin="round" />
      <path d="M29.5 44 C28.5 47, 29.5 50, 32 52 C34.5 50, 35.5 47, 34.5 44 Z" fill="#FEF08A" />
      {/* Kanatçıklar */}
      <path d="M21 34 L12 43 L16 46 L23 41 Z" fill="#EF4444" stroke="#991B1B" strokeWidth="1.1" strokeLinejoin="round" />
      <path d="M43 34 L52 43 L48 46 L41 41 Z" fill="#EF4444" stroke="#991B1B" strokeWidth="1.1" strokeLinejoin="round" />
      {/* Roket gövdesi */}
      <path d="M32 9 C23 16, 21 27, 23 41 H41 C43 27, 41 16, 32 9 Z" fill={`url(#${id}-body)`} stroke="#475569" strokeWidth="1.5" strokeLinejoin="round" />
      <path d="M32 9 C28 13, 26 17, 25 22 C27 18, 29 15, 32 13 Z" fill="#EF4444" />
      <path d="M32 9 C36 13, 38 17, 39 22 C37 18, 35 15, 32 13 Z" fill="#EF4444" />
      {/* Pencere */}
      <circle cx="32" cy="27" r="6" fill="#38BDF8" stroke="#475569" strokeWidth="1.6" />
      <circle cx="32" cy="27" r="4" fill="#0EA5E9" />
      <path d="M29.5 25 C30.5 23.5, 32.5 23, 34 24" fill="none" stroke="#E0F2FE" strokeWidth="1.5" strokeLinecap="round" />
      {/* Alt halka */}
      <rect x="23" y="39" width="18" height="4" rx="1.5" fill="#EF4444" stroke="#991B1B" strokeWidth="0.9" />
      <circle cx="26" cy="41" r="0.9" fill="#FDE047" />
      <circle cx="32" cy="41" r="0.9" fill="#FDE047" />
      <circle cx="38" cy="41" r="0.9" fill="#FDE047" />
      {/* Hız çizgileri */}
      <path d="M18 48 L15 51 M46 48 L49 51" stroke="#FFFFFF" strokeWidth="1.2" strokeLinecap="round" strokeOpacity="0.75" />
    </svg>
  );
};

// 3. Deney Tüpü — Renkli Kimya
export const PremiumTestTubeBadge = ({ className }: BadgeProps) => {
  const id = uidSafe(useId());
  return (
    <svg viewBox="0 0 64 64" className={cn('w-full h-full', className)}>
      <defs>
        <radialGradient id={`${id}-bg`} cx="50%" cy="30%" r="75%">
          <stop offset="0%" stopColor="#F0FDFA" />
          <stop offset="58%" stopColor="#99F6E4" />
          <stop offset="100%" stopColor="#14B8A6" />
        </radialGradient>
        <linearGradient id={`${id}-liquid`} x1="0%" y1="0%" x2="100%" y2="100%">
          <stop offset="0%" stopColor="#FDE047" />
          <stop offset="45%" stopColor="#A3E635" />
          <stop offset="100%" stopColor="#16A34A" />
        </linearGradient>
        <linearGradient id={`${id}-glass`} x1="0%" y1="0%" x2="100%" y2="100%">
          <stop offset="0%" stopColor="#FFFFFF" />
          <stop offset="55%" stopColor="#E0F2FE" />
          <stop offset="100%" stopColor="#7DD3FC" />
        </linearGradient>
      </defs>
      <circle cx="32" cy="32" r="30" fill={`url(#${id}-bg)`} stroke="#0D9488" strokeWidth="2.2" />
      <path d="M11 23 A22 22 0 0 1 24 11" fill="none" stroke="#FFFFFF" strokeOpacity="0.7" strokeWidth="2.4" strokeLinecap="round" />
      {/* Arka baloncuklar */}
      <circle cx="46" cy="18" r="3" fill="#FFFFFF" fillOpacity="0.65" stroke="#0D9488" strokeWidth="0.7" />
      <circle cx="50" cy="25" r="1.8" fill="#FDE047" stroke="#B45309" strokeWidth="0.6" />
      <circle cx="17" cy="42" r="2.2" fill="#FFFFFF" fillOpacity="0.65" stroke="#0D9488" strokeWidth="0.7" />
      {/* Tüp */}
      <g transform="rotate(24 32 32)">
        <rect x="23" y="11" width="18" height="38" rx="9" fill={`url(#${id}-glass)`} stroke="#0369A1" strokeWidth="1.8" />
        <path d="M25 30 H39 V40 C39 44.5, 36.5 47, 32 47 C27.5 47, 25 44.5, 25 40 Z" fill={`url(#${id}-liquid)`} stroke="#15803D" strokeWidth="0.9" />
        <ellipse cx="32" cy="30" rx="7" ry="2.2" fill="#FEF08A" stroke="#15803D" strokeWidth="0.7" />
        <circle cx="29" cy="36" r="1.3" fill="#FFFFFF" fillOpacity="0.8" />
        <circle cx="35" cy="40" r="1.1" fill="#FFFFFF" fillOpacity="0.8" />
        <circle cx="31.5" cy="43" r="0.9" fill="#FFFFFF" fillOpacity="0.7" />
        <rect x="21" y="9" width="22" height="4.5" rx="2.2" fill="#38BDF8" stroke="#0369A1" strokeWidth="1.2" />
        <path d="M27 15 V42" stroke="#FFFFFF" strokeOpacity="0.8" strokeWidth="1.6" strokeLinecap="round" />
      </g>
      {/* Parıltı */}
      <path d="M45 36 L45.8 38.2 L48 39 L45.8 39.8 L45 42 L44.2 39.8 L42 39 L44.2 38.2 Z" fill="#FFFBEB" stroke="#0D9488" strokeWidth="0.4" />
    </svg>
  );
};

// 4. Matematik Dehası — Altın Pi & Geometri
export const PremiumMathGeniusBadge = ({ className }: BadgeProps) => {
  const id = uidSafe(useId());
  return (
    <svg viewBox="0 0 64 64" className={cn('w-full h-full', className)}>
      <defs>
        <radialGradient id={`${id}-bg`} cx="50%" cy="30%" r="75%">
          <stop offset="0%" stopColor="#FAF5FF" />
          <stop offset="58%" stopColor="#E9D5FF" />
          <stop offset="100%" stopColor="#A855F7" />
        </radialGradient>
        <linearGradient id={`${id}-gold`} x1="0%" y1="0%" x2="100%" y2="100%">
          <stop offset="0%" stopColor="#FEF9C3" />
          <stop offset="45%" stopColor="#FBBF24" />
          <stop offset="100%" stopColor="#92400E" />
        </linearGradient>
      </defs>
      <circle cx="32" cy="32" r="30" fill={`url(#${id}-bg)`} stroke="#9333EA" strokeWidth="2.2" />
      <path d="M11 23 A22 22 0 0 1 24 11" fill="none" stroke="#FFFFFF" strokeOpacity="0.7" strokeWidth="2.4" strokeLinecap="round" />
      {/* Geometrik çizgiler */}
      <g fill="none" stroke="#C084FC" strokeWidth="1" strokeOpacity="0.75">
        <polygon points="32,13 48,43 16,43" />
        <circle cx="32" cy="32" r="22" strokeDasharray="2.5 2.5" />
        <path d="M14 32 H50" strokeDasharray="1.5 2" />
      </g>
      {/* Pi sembolü */}
      <text x="32" y="41.5" fontFamily="Georgia, serif" fontSize="31" fontWeight="900" fill="#581C87" fillOpacity="0.2" textAnchor="middle">π</text>
      <text x="31.4" y="40.5" fontFamily="Georgia, serif" fontSize="31" fontWeight="900" fill={`url(#${id}-gold)`} stroke="#78350F" strokeWidth="0.6" textAnchor="middle">π</text>
      {/* Küçük semboller */}
      <text x="15" y="21" fontFamily="Arial, sans-serif" fontSize="6.5" fontWeight="900" fill="#7E22CE">+</text>
      <text x="46" y="20" fontFamily="Arial, sans-serif" fontSize="6.5" fontWeight="900" fill="#7E22CE">÷</text>
      <text x="17" y="49" fontFamily="Arial, sans-serif" fontSize="7" fontWeight="900" fill="#7E22CE">√</text>
      <text x="44" y="49" fontFamily="Arial, sans-serif" fontSize="6.5" fontWeight="900" fill="#7E22CE">∞</text>
      <circle cx="32" cy="13" r="1.7" fill="#FDE047" stroke="#92400E" strokeWidth="0.5" />
      <circle cx="16" cy="43" r="1.7" fill="#FDE047" stroke="#92400E" strokeWidth="0.5" />
      <circle cx="48" cy="43" r="1.7" fill="#FDE047" stroke="#92400E" strokeWidth="0.5" />
    </svg>
  );
};
