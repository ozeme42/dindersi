import React, { useId } from 'react';
import { cn } from '@/lib/utils';

type BadgeProps = { className?: string };
const uidSafe = (raw: string) => raw.replace(/[^a-zA-Z0-9_-]/g, '');

// 1. Mescid-i Nebevi — Yeşil Kubbe & Minareler
export const PremiumMescidNebeviBadge = ({ className }: BadgeProps) => {
  const id = uidSafe(useId());
  return (
    <svg viewBox="0 0 64 64" className={cn('w-full h-full', className)}>
      <defs>
        <radialGradient id={`${id}-bg`} cx="50%" cy="30%" r="75%">
          <stop offset="0%" stopColor="#ECFDF5" />
          <stop offset="62%" stopColor="#A7F3D0" />
          <stop offset="100%" stopColor="#34D399" />
        </radialGradient>
        <linearGradient id={`${id}-dome`} x1="0%" y1="0%" x2="100%" y2="100%">
          <stop offset="0%" stopColor="#34D399" />
          <stop offset="55%" stopColor="#059669" />
          <stop offset="100%" stopColor="#064E3B" />
        </linearGradient>
        <linearGradient id={`${id}-gold`} x1="0%" y1="0%" x2="100%" y2="100%">
          <stop offset="0%" stopColor="#FEF08A" />
          <stop offset="100%" stopColor="#D97706" />
        </linearGradient>
      </defs>
      <circle cx="32" cy="32" r="30" fill={`url(#${id}-bg)`} stroke="#059669" strokeWidth="2.2" />
      <path d="M11 23 A22 22 0 0 1 24 11" fill="none" stroke="#FFFFFF" strokeOpacity="0.65" strokeWidth="2.4" strokeLinecap="round" />
      {/* Uzak minareler */}
      <rect x="12.5" y="23" width="3" height="25" rx="1" fill="#FFFFFF" stroke="#94A3B8" strokeWidth="0.7" />
      <polygon points="11.8,23 14,16.5 16.2,23" fill={`url(#${id}-dome)`} />
      <line x1="14" y1="14.5" x2="14" y2="16.8" stroke="#D97706" strokeWidth="1.1" />
      <rect x="48.5" y="23" width="3" height="25" rx="1" fill="#FFFFFF" stroke="#94A3B8" strokeWidth="0.7" />
      <polygon points="47.8,23 50,16.5 52.2,23" fill={`url(#${id}-dome)`} />
      <line x1="50" y1="14.5" x2="50" y2="16.8" stroke="#D97706" strokeWidth="1.1" />
      {/* Ana kubbe */}
      <path d="M20 36 C20 25, 27 21, 32 17 C37 21, 44 25, 44 36 Z" fill={`url(#${id}-dome)`} stroke="#065F46" strokeWidth="1" />
      <path d="M25 32 C26 26, 29 23, 32 21" fill="none" stroke="#A7F3D0" strokeOpacity="0.7" strokeWidth="1.6" strokeLinecap="round" />
      <line x1="32" y1="12.5" x2="32" y2="17" stroke="#D97706" strokeWidth="1.4" />
      <path d="M32 9.5 A2.6 2.6 0 1 0 35.3 13.4 A2 2 0 1 1 32 9.5 Z" fill={`url(#${id}-gold)`} />
      {/* Yan kubbecikler */}
      <path d="M17 38 A5 5 0 0 1 27 38 Z" fill="#10B981" stroke="#047857" strokeWidth="0.8" />
      <path d="M37 38 A5 5 0 0 1 47 38 Z" fill="#10B981" stroke="#047857" strokeWidth="0.8" />
      {/* Cami gövdesi */}
      <rect x="15" y="37" width="34" height="15" rx="1.5" fill="#FFFFFF" stroke="#94A3B8" strokeWidth="1" />
      <path d="M28 52 V44 A4 4 0 0 1 36 44 V52 Z" fill="#047857" />
      <path d="M18 52 V45 A2.4 2.4 0 0 1 22.8 45 V52 Z" fill="#5EEAD4" stroke="#0F766E" strokeWidth="0.6" />
      <path d="M41.2 52 V45 A2.4 2.4 0 0 1 46 45 V52 Z" fill="#5EEAD4" stroke="#0F766E" strokeWidth="0.6" />
      <rect x="10" y="51.5" width="44" height="3.2" rx="1.6" fill="#0F766E" fillOpacity="0.28" />
    </svg>
  );
};

// 2. Mushaf — Altın Tezhipli Kur'an-ı Kerim
export const PremiumMushafBadge = ({ className }: BadgeProps) => {
  const id = uidSafe(useId());
  return (
    <svg viewBox="0 0 64 64" className={cn('w-full h-full', className)}>
      <defs>
        <radialGradient id={`${id}-bg`} cx="50%" cy="30%" r="75%">
          <stop offset="0%" stopColor="#FFFBEB" />
          <stop offset="65%" stopColor="#FDE68A" />
          <stop offset="100%" stopColor="#F59E0B" />
        </radialGradient>
        <linearGradient id={`${id}-cover`} x1="0%" y1="0%" x2="100%" y2="100%">
          <stop offset="0%" stopColor="#059669" />
          <stop offset="55%" stopColor="#065F46" />
          <stop offset="100%" stopColor="#022C22" />
        </linearGradient>
        <linearGradient id={`${id}-gold`} x1="0%" y1="0%" x2="100%" y2="100%">
          <stop offset="0%" stopColor="#FEF9C3" />
          <stop offset="48%" stopColor="#F59E0B" />
          <stop offset="100%" stopColor="#92400E" />
        </linearGradient>
      </defs>
      <circle cx="32" cy="32" r="30" fill={`url(#${id}-bg)`} stroke="#D97706" strokeWidth="2.2" />
      <path d="M11 23 A22 22 0 0 1 24 11" fill="none" stroke="#FFFFFF" strokeOpacity="0.7" strokeWidth="2.4" strokeLinecap="round" />
      {/* Kitap gölgesi */}
      <ellipse cx="32" cy="51.5" rx="20" ry="4" fill="#78350F" fillOpacity="0.2" />
      {/* Sayfa kenarları */}
      <rect x="17.5" y="15" width="31" height="34" rx="3" fill="#FFFBEB" stroke="#D97706" strokeWidth="1.4" />
      <rect x="16" y="13.5" width="31" height="34" rx="3" fill={`url(#${id}-cover)`} stroke="#022C22" strokeWidth="1.4" />
      {/* Cilt sırtı */}
      <rect x="16" y="13.5" width="6.5" height="34" rx="2.5" fill="#064E3B" />
      <path d="M19 17 V44" stroke="#34D399" strokeWidth="1" strokeOpacity="0.55" />
      {/* Altın çerçeve */}
      <rect x="25" y="18" width="19" height="25" rx="2" fill="none" stroke={`url(#${id}-gold)`} strokeWidth="1.5" />
      <rect x="27.5" y="20.5" width="14" height="20" rx="1.2" fill="none" stroke="#FDE68A" strokeWidth="0.7" strokeDasharray="1.5 1.5" />
      {/* Kapak süsü */}
      <circle cx="34.5" cy="30.5" r="6" fill={`url(#${id}-gold)`} stroke="#78350F" strokeWidth="0.8" />
      <path d="M36.2 27.5 A3.4 3.4 0 1 0 38 32.8 A2.7 2.7 0 1 1 36.2 27.5 Z" fill="#FFFBEB" />
      {/* Ayraç ve püskül */}
      <path d="M44 13 V37" stroke="#EF4444" strokeWidth="1.8" strokeLinecap="round" />
      <path d="M44 37 L41.5 42 M44 37 L44 43 M44 37 L46.5 42" stroke="#FDE047" strokeWidth="1.2" strokeLinecap="round" />
      <path d="M47 8 L47.9 10.3 L50.2 11.2 L47.9 12.1 L47 14.4 L46.1 12.1 L43.8 11.2 L46.1 10.3 Z" fill="#FDE047" />
    </svg>
  );
};

// 3. Sadaka Kutusu — Paylaşma & Bereket
export const PremiumSadakaBadge = ({ className }: BadgeProps) => {
  const id = uidSafe(useId());
  return (
    <svg viewBox="0 0 64 64" className={cn('w-full h-full', className)}>
      <defs>
        <radialGradient id={`${id}-bg`} cx="50%" cy="30%" r="75%">
          <stop offset="0%" stopColor="#FFF7ED" />
          <stop offset="65%" stopColor="#FED7AA" />
          <stop offset="100%" stopColor="#FB923C" />
        </radialGradient>
        <linearGradient id={`${id}-box`} x1="0%" y1="0%" x2="100%" y2="100%">
          <stop offset="0%" stopColor="#22C55E" />
          <stop offset="55%" stopColor="#15803D" />
          <stop offset="100%" stopColor="#14532D" />
        </linearGradient>
        <linearGradient id={`${id}-gold`} x1="0%" y1="0%" x2="100%" y2="100%">
          <stop offset="0%" stopColor="#FEF08A" />
          <stop offset="55%" stopColor="#F59E0B" />
          <stop offset="100%" stopColor="#B45309" />
        </linearGradient>
      </defs>
      <circle cx="32" cy="32" r="30" fill={`url(#${id}-bg)`} stroke="#EA580C" strokeWidth="2.2" />
      <path d="M11 23 A22 22 0 0 1 24 11" fill="none" stroke="#FFFFFF" strokeOpacity="0.7" strokeWidth="2.4" strokeLinecap="round" />
      <ellipse cx="32" cy="51" rx="19" ry="4" fill="#9A3412" fillOpacity="0.18" />
      {/* Kutu */}
      <polygon points="16,25 32,19 48,25 48,48 32,54 16,48" fill={`url(#${id}-box)`} stroke="#052E16" strokeWidth="1.4" strokeLinejoin="round" />
      <polygon points="16,25 32,19 48,25 32,31" fill="#4ADE80" stroke="#166534" strokeWidth="1" />
      <polygon points="32,31 48,25 48,48 32,54" fill="#166534" fillOpacity="0.55" />
      {/* Altın kuşak */}
      <polygon points="16,36 32,42 48,36 48,40 32,46 16,40" fill={`url(#${id}-gold)`} />
      {/* Bağış yarığı */}
      <polygon points="25,24.5 39,24.5 37.5,27 26.5,27" fill="#052E16" />
      {/* Kalp */}
      <path d="M32 38 C29 35.4, 26.5 33.8, 26.5 31.7 C26.5 30.2, 27.7 29.2, 29 29.2 C30.2 29.2, 31.2 30, 32 31 C32.8 30, 33.8 29.2, 35 29.2 C36.3 29.2, 37.5 30.2, 37.5 31.7 C37.5 33.8, 35 35.4, 32 38 Z" fill="#FDE047" stroke="#92400E" strokeWidth="0.6" />
      {/* Altın paralar */}
      <circle cx="22" cy="15" r="3.4" fill={`url(#${id}-gold)`} stroke="#92400E" strokeWidth="0.8" />
      <text x="22" y="17" fontFamily="Arial, sans-serif" fontSize="4.2" fontWeight="900" fill="#78350F" textAnchor="middle">₺</text>
      <circle cx="31" cy="11.5" r="3.8" fill={`url(#${id}-gold)`} stroke="#92400E" strokeWidth="0.8" />
      <path d="M31 9.3 L31.7 11 L33.5 11.2 L32.1 12.4 L32.5 14.1 L31 13.2 L29.5 14.1 L29.9 12.4 L28.5 11.2 L30.3 11 Z" fill="#78350F" />
      <circle cx="41" cy="15" r="3.2" fill={`url(#${id}-gold)`} stroke="#92400E" strokeWidth="0.8" />
      <path d="M47 20 L47.8 22 L49.8 22.8 L47.8 23.6 L47 25.6 L46.2 23.6 L44.2 22.8 L46.2 22 Z" fill="#FEF08A" />
    </svg>
  );
};

// 4. Ramazan Davulu — Altın Hilal & Fenerler
export const PremiumRamazanDavuluBadge = ({ className }: BadgeProps) => {
  const id = uidSafe(useId());
  return (
    <svg viewBox="0 0 64 64" className={cn('w-full h-full', className)}>
      <defs>
        <radialGradient id={`${id}-bg`} cx="50%" cy="32%" r="78%">
          <stop offset="0%" stopColor="#4338CA" />
          <stop offset="58%" stopColor="#1E1B4B" />
          <stop offset="100%" stopColor="#0B1026" />
        </radialGradient>
        <linearGradient id={`${id}-drum`} x1="0%" y1="0%" x2="100%" y2="100%">
          <stop offset="0%" stopColor="#F87171" />
          <stop offset="48%" stopColor="#DC2626" />
          <stop offset="100%" stopColor="#7F1D1D" />
        </linearGradient>
        <linearGradient id={`${id}-gold`} x1="0%" y1="0%" x2="100%" y2="100%">
          <stop offset="0%" stopColor="#FEF08A" />
          <stop offset="55%" stopColor="#F59E0B" />
          <stop offset="100%" stopColor="#B45309" />
        </linearGradient>
      </defs>
      <circle cx="32" cy="32" r="30" fill={`url(#${id}-bg)`} stroke="#F59E0B" strokeWidth="2.2" />
      <path d="M11 23 A22 22 0 0 1 24 11" fill="none" stroke="#FFFFFF" strokeOpacity="0.35" strokeWidth="2.2" strokeLinecap="round" />
      {/* Yıldızlar */}
      <circle cx="14" cy="17" r="1" fill="#FEF08A" />
      <circle cx="48" cy="14" r="1.2" fill="#FEF08A" />
      <circle cx="50" cy="45" r="0.9" fill="#FEF08A" />
      <circle cx="13" cy="44" r="0.9" fill="#FEF08A" />
      {/* Hilal */}
      <path d="M45 12 A6.5 6.5 0 1 0 51 21 A5 5 0 1 1 45 12 Z" fill="#FDE047" />
      {/* Davul gövdesi */}
      <ellipse cx="32" cy="25" rx="16" ry="6" fill="#FEF3C7" stroke="#F59E0B" strokeWidth="2" />
      <path d="M16 25 V41 C16 46, 48 46, 48 41 V25 C48 31, 16 31, 16 25 Z" fill={`url(#${id}-drum)`} stroke="#7F1D1D" strokeWidth="1.6" />
      {/* Altın çemberler */}
      <path d="M16 26 C16 32, 48 32, 48 26" fill="none" stroke={`url(#${id}-gold)`} strokeWidth="2.4" />
      <path d="M16 41 C16 46, 48 46, 48 41" fill="none" stroke={`url(#${id}-gold)`} strokeWidth="2.6" />
      {/* İp örgüsü */}
      <path d="M20 31 L26 41 M27 32 L31 43 M34 32 L35 43 M40 31 L39 41" stroke="#FDE68A" strokeWidth="1.2" strokeLinecap="round" />
      {/* Tokmaklar */}
      <line x1="14" y1="18" x2="23" y2="24" stroke="#D97706" strokeWidth="2.2" strokeLinecap="round" />
      <circle cx="13" cy="17.2" r="2.4" fill="#FDE047" stroke="#92400E" strokeWidth="0.8" />
      <line x1="50" y1="18" x2="41" y2="24" stroke="#D97706" strokeWidth="2.2" strokeLinecap="round" />
      <circle cx="51" cy="17.2" r="2.4" fill="#FDE047" stroke="#92400E" strokeWidth="0.8" />
      {/* Küçük fenerler */}
      <path d="M11 34 H15 L16 40 H10 Z" fill="#FBBF24" stroke="#92400E" strokeWidth="0.7" />
      <path d="M49 34 H53 L54 40 H48 Z" fill="#FBBF24" stroke="#92400E" strokeWidth="0.7" />
    </svg>
  );
};

// 5. Zekât Altını — Altın Sikkeler & Bereket
export const PremiumZekatAltiniBadge = ({ className }: BadgeProps) => {
  const id = uidSafe(useId());
  return (
    <svg viewBox="0 0 64 64" className={cn('w-full h-full', className)}>
      <defs>
        <radialGradient id={`${id}-bg`} cx="50%" cy="30%" r="75%">
          <stop offset="0%" stopColor="#FFFBEB" />
          <stop offset="62%" stopColor="#FDE68A" />
          <stop offset="100%" stopColor="#F59E0B" />
        </radialGradient>
        <linearGradient id={`${id}-gold`} x1="0%" y1="0%" x2="100%" y2="100%">
          <stop offset="0%" stopColor="#FEF9C3" />
          <stop offset="45%" stopColor="#FBBF24" />
          <stop offset="100%" stopColor="#B45309" />
        </linearGradient>
        <linearGradient id={`${id}-gold2`} x1="0%" y1="0%" x2="100%" y2="100%">
          <stop offset="0%" stopColor="#FDE68A" />
          <stop offset="100%" stopColor="#D97706" />
        </linearGradient>
      </defs>
      <circle cx="32" cy="32" r="30" fill={`url(#${id}-bg)`} stroke="#D97706" strokeWidth="2.2" />
      <path d="M11 23 A22 22 0 0 1 24 11" fill="none" stroke="#FFFFFF" strokeOpacity="0.65" strokeWidth="2.4" strokeLinecap="round" />
      <ellipse cx="32" cy="50" rx="19" ry="4" fill="#78350F" fillOpacity="0.18" />
      {/* Alt coin yığını */}
      <ellipse cx="22" cy="45" rx="10" ry="4.2" fill={`url(#${id}-gold2)`} stroke="#92400E" strokeWidth="1.1" />
      <ellipse cx="22" cy="41.5" rx="10" ry="4.2" fill={`url(#${id}-gold)`} stroke="#92400E" strokeWidth="1.1" />
      <ellipse cx="22" cy="38" rx="10" ry="4.2" fill={`url(#${id}-gold2)`} stroke="#92400E" strokeWidth="1.1" />
      <ellipse cx="22" cy="38" rx="6" ry="2.3" fill="#FEF08A" fillOpacity="0.6" />
      {/* Ön büyük sikke */}
      <circle cx="40" cy="37" r="13" fill={`url(#${id}-gold)`} stroke="#92400E" strokeWidth="1.6" />
      <circle cx="40" cy="37" r="10.2" fill="none" stroke="#FEF9C3" strokeWidth="1" strokeDasharray="2 1.6" />
      <circle cx="40" cy="37" r="7.6" fill="#FDE68A" fillOpacity="0.45" />
      <path d="M41.6 31.8 A5 5 0 1 0 44 38.2 A4 4 0 1 1 41.6 31.8 Z" fill="#92400E" />
      <path d="M40.2 33.6 L41.2 36 L43.7 36.3 L41.8 38 L42.4 40.4 L40.2 39.1 L38 40.4 L38.6 38 L36.7 36.3 L39.2 36 Z" fill="#92400E" />
      {/* Üstte uçan coins */}
      <circle cx="16" cy="22" r="4.6" fill={`url(#${id}-gold)`} stroke="#92400E" strokeWidth="1" />
      <circle cx="16" cy="22" r="2.7" fill="none" stroke="#FEF9C3" strokeWidth="0.7" />
      <circle cx="49" cy="17" r="3.6" fill={`url(#${id}-gold2)`} stroke="#92400E" strokeWidth="0.9" />
      <path d="M49 15.5 V18.5 M47.7 16.4 H50.3 M47.7 17.6 H50.3" stroke="#78350F" strokeWidth="0.7" strokeLinecap="round" />
      {/* Parıltılar */}
      <path d="M47 9 L47.7 10.7 L49.4 11.4 L47.7 12.1 L47 13.8 L46.3 12.1 L44.6 11.4 L46.3 10.7 Z" fill="#FFFBEB" stroke="#D97706" strokeWidth="0.4" />
      <path d="M28 12 L28.6 13.4 L30 14 L28.6 14.6 L28 16 L27.4 14.6 L26 14 L27.4 13.4 Z" fill="#FEF08A" />
    </svg>
  );
};

// 6. Cennet Kapısı — Işık Saçan Altın Kapı
export const PremiumCennetKapisiBadge = ({ className }: BadgeProps) => {
  const id = uidSafe(useId());
  return (
    <svg viewBox="0 0 64 64" className={cn('w-full h-full', className)}>
      <defs>
        <radialGradient id={`${id}-bg`} cx="50%" cy="38%" r="72%">
          <stop offset="0%" stopColor="#E0F2FE" />
          <stop offset="55%" stopColor="#38BDF8" />
          <stop offset="100%" stopColor="#1D4ED8" />
        </radialGradient>
        <linearGradient id={`${id}-gold`} x1="0%" y1="0%" x2="100%" y2="100%">
          <stop offset="0%" stopColor="#FEF9C3" />
          <stop offset="45%" stopColor="#FBBF24" />
          <stop offset="100%" stopColor="#B45309" />
        </linearGradient>
        <radialGradient id={`${id}-light`} cx="50%" cy="55%" r="55%">
          <stop offset="0%" stopColor="#FFFBEB" />
          <stop offset="55%" stopColor="#FDE68A" />
          <stop offset="100%" stopColor="#F59E0B" stopOpacity="0.25" />
        </radialGradient>
      </defs>
      <circle cx="32" cy="32" r="30" fill={`url(#${id}-bg)`} stroke="#F59E0B" strokeWidth="2.2" />
      <path d="M11 23 A22 22 0 0 1 24 11" fill="none" stroke="#FFFFFF" strokeOpacity="0.5" strokeWidth="2.2" strokeLinecap="round" />
      <circle cx="14" cy="16" r="1" fill="#FEF08A" />
      <circle cx="50" cy="15" r="1.2" fill="#FEF08A" />
      <circle cx="49" cy="47" r="0.9" fill="#FEF08A" />
      {/* Işık huzmesi */}
      <path d="M32 52 L20 20 H44 Z" fill={`url(#${id}-light)`} opacity="0.85" />
      <ellipse cx="32" cy="51" rx="21" ry="4.2" fill="#78350F" fillOpacity="0.22" />
      {/* Sivri kemer dış çerçeve */}
      <path d="M17 52 V30 C17 21, 24 15, 32 10 C40 15, 47 21, 47 30 V52 Z" fill="none" stroke={`url(#${id}-gold)`} strokeWidth="4.2" strokeLinejoin="round" />
      <path d="M20.5 52 V30 C20.5 23, 26 18, 32 14.5 C38 18, 43.5 23, 43.5 30 V52 Z" fill="none" stroke="#FFFFFF" strokeOpacity="0.5" strokeWidth="0.9" />
      {/* Kapı kanatları */}
      <path d="M24 52 V31 C24 26, 28 22, 32 19.5 V52 Z" fill="#B45309" stroke="#78350F" strokeWidth="1" />
      <path d="M40 52 V31 C40 26, 36 22, 32 19.5 V52 Z" fill="#92400E" stroke="#78350F" strokeWidth="1" />
      <path d="M27 49 V31 C27 28.5, 29 26.5, 31 25" fill="none" stroke="#FDE68A" strokeWidth="0.9" strokeOpacity="0.75" />
      <path d="M37 49 V31 C37 28.5, 35 26.5, 33 25" fill="none" stroke="#FDE68A" strokeWidth="0.9" strokeOpacity="0.65" />
      <circle cx="30" cy="37" r="1.1" fill="#FEF08A" />
      <circle cx="34" cy="37" r="1.1" fill="#FEF08A" />
      {/* Tepe mührü */}
      <path d="M32 7 L32 12" stroke={`url(#${id}-gold)`} strokeWidth="2" strokeLinecap="round" />
      <circle cx="32" cy="6.5" r="2.4" fill="#FEF08A" stroke="#B45309" strokeWidth="0.7" />
    </svg>
  );
};
