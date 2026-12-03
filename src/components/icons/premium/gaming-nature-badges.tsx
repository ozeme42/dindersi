import React, { useId } from 'react';
import { cn } from '@/lib/utils';

type BadgeProps = { className?: string };
const uidSafe = (raw: string) => raw.replace(/[^a-zA-Z0-9_-]/g, '');

// 1. Kusursuz Elmas (Çok Yüzeyli 3D Turkuaz Mücevher)
export const PremiumDiamondBadge = ({ className }: BadgeProps) => {
  const id = uidSafe(useId());
  return (
    <svg viewBox="0 0 64 64" className={cn('w-full h-full', className)}>
      <circle cx="32" cy="32" r="30" fill="#ECFEFF" stroke="#06B6D4" strokeWidth="2.2" />
      <polygon points="20,16 44,16 53,27 32,51 11,27" fill="#22D3EE" stroke="#0891B2" strokeWidth="1.5" strokeLinejoin="round" />
      <polygon points="20,16 44,16 40,27 24,27" fill="#A5F3FC" />
      <polygon points="11,27 24,27 32,51" fill="#06B6D4" />
      <polygon points="53,27 40,27 32,51" fill="#0891B2" />
      <polygon points="24,27 40,27 32,51" fill="#67E8F9" />
      <polygon points="20,16 24,27 11,27" fill="#CFFAFE" />
      <polygon points="44,16 53,27 40,27" fill="#22D3EE" />
      <path d="M48 13 L49.5 16 L52.5 17.5 L49.5 19 L48 22 L46.5 19 L43.5 17.5 L46.5 16 Z" fill="#FDE047" />
    </svg>
  );
};

// 2. Kraliyet Tacı (Mücevherli 24K Altın Taç)
export const PremiumCrownBadge = ({ className }: BadgeProps) => {
  const id = uidSafe(useId());
  return (
    <svg viewBox="0 0 64 64" className={cn('w-full h-full', className)}>
      <defs>
        <linearGradient id={`${id}-gold`} x1="0%" y1="0%" x2="100%" y2="100%">
          <stop offset="0%" stopColor="#FEF08A" />
          <stop offset="50%" stopColor="#F59E0B" />
          <stop offset="100%" stopColor="#B45309" />
        </linearGradient>
      </defs>
      <circle cx="32" cy="32" r="30" fill="#FEFCE8" stroke="#EAB308" strokeWidth="2.2" />
      {/* Arka Taç İçi (Kadife) */}
      <path d="M16 41 L14 23 L25 32 L32 18 L39 32 L50 23 L48 41 Z" fill="#BE123C" />
      {/* Ön Altın Taç */}
      <path d="M14 43 L11 22 L24 31 L32 16 L40 31 L53 22 L50 43 Z" fill={`url(#${id}-gold)`} stroke="#92400E" strokeWidth="1.4" strokeLinejoin="round" />
      <rect x="14" y="42" width="36" height="6" rx="2" fill={`url(#${id}-gold)`} stroke="#92400E" strokeWidth="1.2" />
      {/* Mücevherler */}
      <circle cx="11" cy="20" r="3" fill="#FDE047" stroke="#92400E" strokeWidth="1" />
      <circle cx="32" cy="14" r="3.6" fill="#FDE047" stroke="#92400E" strokeWidth="1" />
      <circle cx="53" cy="20" r="3" fill="#FDE047" stroke="#92400E" strokeWidth="1" />
      <circle cx="32" cy="35" r="3.2" fill="#E11D48" stroke="#FEF08A" strokeWidth="1" />
      <circle cx="22" cy="37" r="2.3" fill="#0284C7" stroke="#FEF08A" strokeWidth="0.8" />
      <circle cx="42" cy="37" r="2.3" fill="#10B981" stroke="#FEF08A" strokeWidth="0.8" />
    </svg>
  );
};

// 3. Elite Gamer (Altın Taçlı Neon Kumanda)
export const PremiumEliteGamerBadge = ({ className }: BadgeProps) => (
  <svg viewBox="0 0 64 64" className={cn('w-full h-full', className)}>
    <circle cx="32" cy="32" r="30" fill="#FFF1F2" stroke="#E11D48" strokeWidth="2.2" />
    {/* Altın Taç Süsü */}
    <polygon points="22,19 25,11 32,16 39,11 42,19" fill="#FACC15" stroke="#B45309" strokeWidth="1.2" strokeLinejoin="round" />
    {/* 3D Kumanda */}
    <path d="M18 24 H46 C51 24, 54 31, 52 42 C50 47, 45 48, 42 44 L38 39 H26 L22 44 C19 48, 14 47, 12 42 C10 31, 13 24, 18 24 Z" fill="#4F46E5" stroke="#312E81" strokeWidth="1.6" />
    <path d="M19 29 H25 M22 26 V32" stroke="#FFFFFF" strokeWidth="2.6" strokeLinecap="round" />
    <circle cx="43" cy="28" r="2.1" fill="#FACC15" />
    <circle cx="46.5" cy="32" r="2.1" fill="#F43F5E" />
    <circle cx="39.5" cy="32" r="2.1" fill="#38BDF8" />
    <circle cx="43" cy="36" r="2.1" fill="#34D399" />
  </svg>
);

// 4. Efsanevi Lider (Çapraz Çelik Kılıç & Altın Kalkan)
export const PremiumLeaderBadge = ({ className }: BadgeProps) => (
  <svg viewBox="0 0 64 64" className={cn('w-full h-full', className)}>
    <circle cx="32" cy="32" r="30" fill="#F8FAFC" stroke="#F59E0B" strokeWidth="2.2" />
    {/* Çapraz Kılıçlar */}
    <path d="M14 14 L50 50 M18 46 L12 52 M50 14 L14 50 M46 46 L52 52" stroke="#64748B" strokeWidth="3.5" strokeLinecap="round" />
    <path d="M14 14 L50 50 M50 14 L14 50" stroke="#E2E8F0" strokeWidth="1.8" strokeLinecap="round" />
    {/* Altın Kalkan */}
    <path d="M20 18 H44 V32 C44 43, 32 50, 32 50 C32 50, 20 43, 20 32 Z" fill="#F59E0B" stroke="#78350F" strokeWidth="1.8" />
    <path d="M23 21 H41 V32 C41 40, 32 46, 32 46 C32 46, 23 40, 23 32 Z" fill="#FEF3C7" />
    <polygon points="32,24 34.5,29.5 40.5,30 36,33.8 37.3,39.5 32,36.5 26.7,39.5 28,33.8 23.5,30 29.5,29.5" fill="#D97706" />
  </svg>
);

// 5. Siber Oyuncu Kaskı (Dostane 3D Esports Mascot Vizörü)
export const PremiumCyberVisorBadge = ({ className }: BadgeProps) => (
  <svg viewBox="0 0 64 64" className={cn('w-full h-full', className)}>
    <circle cx="32" cy="32" r="30" fill="#F0F9FF" stroke="#6366F1" strokeWidth="2.2" />
    {/* Kask Kabuğu */}
    <path d="M16 32 C16 19, 48 19, 48 32 V42 C48 47, 42 50, 32 50 C22 50, 16 47, 16 42 Z" fill="#E2E8F0" stroke="#475569" strokeWidth="1.6" />
    <path d="M19 29 C19 20, 45 20, 45 29" fill="none" stroke="#6366F1" strokeWidth="3.5" strokeLinecap="round" />
    {/* Kulaklık Kulakçıkları */}
    <rect x="11" y="27" width="6" height="14" rx="3" fill="#4F46E5" />
    <rect x="47" y="27" width="6" height="14" rx="3" fill="#4F46E5" />
    {/* Neon Vizör */}
    <rect x="20" y="29" width="24" height="10" rx="5" fill="#0F172A" stroke="#38BDF8" strokeWidth="1.6" />
    <path d="M24 33 L29 36 M40 33 L35 36" stroke="#22D3EE" strokeWidth="2.4" strokeLinecap="round" />
    <line x1="25" y1="44" x2="39" y2="44" stroke="#64748B" strokeWidth="2" strokeLinecap="round" />
  </svg>
);

// 6. Gölge Ninja (3D Metalik Shuriken Yıldızı)
export const PremiumNinjaBadge = ({ className }: BadgeProps) => (
  <svg viewBox="0 0 64 64" className={cn('w-full h-full', className)}>
    <circle cx="32" cy="32" r="30" fill="#FAF5FF" stroke="#9333EA" strokeWidth="2.2" />
    <polygon points="32,8 38,26 56,32 38,38 32,56 26,38 8,32 26,26" fill="#334155" stroke="#0F172A" strokeWidth="1.6" strokeLinejoin="round" />
    <polygon points="32,8 38,26 32,32" fill="#94A3B8" />
    <polygon points="56,32 38,38 32,32" fill="#64748B" />
    <polygon points="32,56 26,38 32,32" fill="#94A3B8" />
    <polygon points="8,32 26,26 32,32" fill="#64748B" />
    <circle cx="32" cy="32" r="7" fill="#A855F7" stroke="#FFFFFF" strokeWidth="2" />
    <circle cx="32" cy="32" r="3" fill="#FAF5FF" />
  </svg>
);

// 7. Çift Kılıç Ustası
export const PremiumSamuraiBadge = ({ className }: BadgeProps) => (
  <svg viewBox="0 0 64 64" className={cn('w-full h-full', className)}>
    <circle cx="32" cy="32" r="30" fill="#FFF1F2" stroke="#E11D48" strokeWidth="2.2" />
    <path d="M16 48 L48 16" stroke="#94A3B8" strokeWidth="4" strokeLinecap="round" />
    <path d="M16 48 L48 16" stroke="#FFFFFF" strokeWidth="1.6" strokeLinecap="round" />
    <path d="M48 48 L16 16" stroke="#64748B" strokeWidth="4" strokeLinecap="round" />
    <path d="M48 48 L16 16" stroke="#F1F5F9" strokeWidth="1.6" strokeLinecap="round" />
    <line x1="17" y1="40" x2="24" y2="47" stroke="#F59E0B" strokeWidth="3.2" strokeLinecap="round" />
    <line x1="47" y1="40" x2="40" y2="47" stroke="#F59E0B" strokeWidth="3.2" strokeLinecap="round" />
    <circle cx="32" cy="32" r="6" fill="#E11D48" stroke="#FFFFFF" strokeWidth="2" />
  </svg>
);

// 8. Alev Rozetleri (Kızıl / Gümüş / Bronz 3D Alev Arması)
export const PremiumFlameVariant = ({
  variant,
  className,
}: {
  variant: 'crimson' | 'silver' | 'bronze';
  className?: string;
}) => {
  const palette = {
    crimson: { bg: '#FFF7ED', rim: '#EF4444', outer: '#EF4444', mid: '#F97316', core: '#FEF08A' },
    silver: { bg: '#F8FAFC', rim: '#64748B', outer: '#64748B', mid: '#CBD5E1', core: '#FFFFFF' },
    bronze: { bg: '#FFFBEB', rim: '#B45309', outer: '#92400E', mid: '#D97706', core: '#FDE68A' },
  }[variant];

  return (
    <svg viewBox="0 0 64 64" className={cn('w-full h-full', className)}>
      <circle cx="32" cy="32" r="30" fill={palette.bg} stroke={palette.rim} strokeWidth="2.2" />
      <path d="M33 10 C42 19, 49 28, 46 39 C44 47, 38 52, 32 52 C22 52, 16 44, 19 33 C20 27, 24 23, 25 19 C27 22, 27 25, 29 26 C29 20, 30 14, 33 10 Z" fill={palette.outer} />
      <path d="M32 22 C38 28, 41 35, 39 42 C37.5 47, 35 49, 32 49 C26 49, 23 43, 25 35 C26 30, 29 26, 32 22 Z" fill={palette.mid} />
      <path d="M32 33 C35 37, 36 42, 34.5 46 C33.5 47.5, 30.5 47.5, 29.5 46 C28 42, 29 37, 32 33 Z" fill={palette.core} />
    </svg>
  );
};

// 9. Retro Kumanda, Kalkan, Yıldırım, Muhafız
export const PremiumGamepadBadge = ({ className }: BadgeProps) => (
  <svg viewBox="0 0 64 64" className={cn('w-full h-full', className)}>
    <circle cx="32" cy="32" r="30" fill="#F0FDFA" stroke="#06B6D4" strokeWidth="2.2" />
    <rect x="11" y="21" width="42" height="24" rx="12" fill="#FFFFFF" stroke="#0891B2" strokeWidth="2.2" />
    <path d="M19 33 H27 M23 29 V37" stroke="#0F172A" strokeWidth="3" strokeLinecap="round" />
    <circle cx="42" cy="29" r="2.5" fill="#EC4899" />
    <circle cx="46" cy="34" r="2.5" fill="#8B5CF6" />
    <circle cx="38" cy="34" r="2.5" fill="#06B6D4" />
    <circle cx="42" cy="38" r="2.5" fill="#10B981" />
  </svg>
);

export const PremiumShieldBadge = ({ className }: BadgeProps) => (
  <svg viewBox="0 0 64 64" className={cn('w-full h-full', className)}>
    <circle cx="32" cy="32" r="30" fill="#EFF6FF" stroke="#2563EB" strokeWidth="2.2" />
    <path d="M16 16 L32 11 L48 16 V31 C48 43, 32 53, 32 53 C32 53, 16 43, 16 31 Z" fill="#3B82F6" stroke="#1E40AF" strokeWidth="2" strokeLinejoin="round" />
    <path d="M21 20 L32 16 L43 20 V31 C43 40, 32 47, 32 47 C32 47, 21 40, 21 31 Z" fill="#93C5FD" />
    <path d="M32 16 V47 M21 28 H43" stroke="#1D4ED8" strokeWidth="2" />
  </svg>
);

export const PremiumBoltBadge = ({ className }: BadgeProps) => (
  <svg viewBox="0 0 64 64" className={cn('w-full h-full', className)}>
    <circle cx="32" cy="32" r="30" fill="#FAF5FF" stroke="#7C3AED" strokeWidth="2.2" />
    <polygon points="36,10 18,34 31,34 26,54 46,28 33,28" fill="#FACC15" stroke="#B45309" strokeWidth="2" strokeLinejoin="round" />
    <polygon points="35,14 23,31 32,31" fill="#FEF08A" />
  </svg>
);

export const PremiumGuardianBadge = ({ className }: BadgeProps) => (
  <svg viewBox="0 0 64 64" className={cn('w-full h-full', className)}>
    <circle cx="32" cy="32" r="30" fill="#EEF2FF" stroke="#4F46E5" strokeWidth="2.2" />
    <path d="M17 17 L32 12 L47 17 V31 C47 43, 32 52, 32 52 C32 52, 17 43, 17 31 Z" fill="#4338CA" stroke="#312E81" strokeWidth="2" />
    <polygon points="34,19 25,32 32,32 29,44 39,30 33,30" fill="#FACC15" />
  </svg>
);

// 10. Doğa, Uzay & Sevimli Hayvanlar
export const PremiumAstronautBadge = ({ className }: BadgeProps) => (
  <svg viewBox="0 0 64 64" className={cn('w-full h-full', className)}>
    <circle cx="32" cy="32" r="30" fill="#EFF6FF" stroke="#3B82F6" strokeWidth="2.2" />
    {/* Kask Gövdesi */}
    <rect x="16" y="14" width="32" height="33" rx="15" fill="#FFFFFF" stroke="#64748B" strokeWidth="2" />
    <rect x="12" y="25" width="4" height="11" rx="2" fill="#3B82F6" />
    <rect x="48" y="25" width="4" height="11" rx="2" fill="#3B82F6" />
    {/* Altın Yansımalı Vizör */}
    <rect x="20" y="20" width="24" height="19" rx="9" fill="#0F172A" stroke="#F59E0B" strokeWidth="2" />
    <path d="M24 25 C27 22, 33 22, 37 25" fill="none" stroke="#38BDF8" strokeWidth="2.4" strokeLinecap="round" />
    <circle cx="39" cy="27" r="1.5" fill="#FDE047" />
    <rect x="20" y="45" width="24" height="7" rx="3" fill="#CBD5E1" stroke="#64748B" strokeWidth="1.2" />
  </svg>
);

export const PremiumTelescopeBadge = ({ className }: BadgeProps) => (
  <svg viewBox="0 0 64 64" className={cn('w-full h-full', className)}>
    <circle cx="32" cy="32" r="30" fill="#EEF2FF" stroke="#4F46E5" strokeWidth="2.2" />
    {/* Satürn */}
    <circle cx="47" cy="18" r="5" fill="#F59E0B" />
    <ellipse cx="47" cy="18" rx="9" ry="2.2" transform="rotate(-22 47 18)" fill="none" stroke="#FDE047" strokeWidth="1.6" />
    {/* Üçayak */}
    <line x1="30" y1="36" x2="21" y2="52" stroke="#475569" strokeWidth="2.6" strokeLinecap="round" />
    <line x1="30" y1="36" x2="39" y2="52" stroke="#475569" strokeWidth="2.6" strokeLinecap="round" />
    {/* Teleskop Gövdesi */}
    <polygon points="15,34 40,21 43,27 18,39" fill="#2563EB" stroke="#1E3A8A" strokeWidth="1.4" />
    <rect x="38" y="19" width="5" height="9" rx="1.5" transform="rotate(-28 38 19)" fill="#F59E0B" />
    <circle cx="15" cy="37" r="2.5" fill="#38BDF8" />
  </svg>
);

export const PremiumElementalBadge = ({ className }: BadgeProps) => (
  <svg viewBox="0 0 64 64" className={cn('w-full h-full', className)}>
    <circle cx="32" cy="32" r="30" fill="#FFFFFF" stroke="#6366F1" strokeWidth="2.2" />
    <path d="M32 10 A22 22 0 0 0 32 54 A11 11 0 0 1 32 32 A11 11 0 0 0 32 10 Z" fill="#EF4444" />
    <path d="M32 10 A22 22 0 0 1 32 54 A11 11 0 0 1 32 32 A11 11 0 0 0 32 10 Z" fill="#06B6D4" />
    <circle cx="32" cy="21" r="4.5" fill="#FEF08A" />
    <circle cx="32" cy="43" r="4.5" fill="#CFFAFE" />
  </svg>
);

export const PremiumCatBadge = ({ className }: BadgeProps) => (
  <svg viewBox="0 0 64 64" className={cn('w-full h-full', className)}>
    <circle cx="32" cy="32" r="30" fill="#FFFBEB" stroke="#F59E0B" strokeWidth="2.2" />
    {/* Kulaklar */}
    <polygon points="16,28 15,13 27,20" fill="#FDBA74" stroke="#C2410C" strokeWidth="1.6" strokeLinejoin="round" />
    <polygon points="48,28 49,13 37,20" fill="#FDBA74" stroke="#C2410C" strokeWidth="1.6" strokeLinejoin="round" />
    <polygon points="18,25 18,17 24,21" fill="#FDA4AF" />
    <polygon points="46,25 46,17 40,21" fill="#FDA4AF" />
    {/* Yüz */}
    <ellipse cx="32" cy="35" rx="18" ry="15.5" fill="#FED7AA" stroke="#C2410C" strokeWidth="1.6" />
    <circle cx="25" cy="33" r="2.7" fill="#0F172A" />
    <circle cx="39" cy="33" r="2.7" fill="#0F172A" />
    <circle cx="24" cy="32" r="1" fill="#FFFFFF" />
    <circle cx="38" cy="32" r="1" fill="#FFFFFF" />
    <ellipse cx="21" cy="38" rx="3" ry="1.8" fill="#FDA4AF" />
    <ellipse cx="43" cy="38" rx="3" ry="1.8" fill="#FDA4AF" />
    <polygon points="30,37 34,37 32,40" fill="#FB7185" />
    <path d="M29 41 Q32 44 35 41" fill="none" stroke="#9A3412" strokeWidth="1.6" strokeLinecap="round" />
    <path d="M12 35 L20 36 M12 39 L20 38 M52 35 L44 36 M52 39 L44 38" stroke="#9A3412" strokeWidth="1.2" strokeLinecap="round" />
  </svg>
);

export const PremiumDogBadge = ({ className }: BadgeProps) => (
  <svg viewBox="0 0 64 64" className={cn('w-full h-full', className)}>
    <circle cx="32" cy="32" r="30" fill="#FEF3C7" stroke="#D97706" strokeWidth="2.2" />
    {/* Sarkık Kulaklar */}
    <ellipse cx="15" cy="33" rx="6" ry="11" transform="rotate(14 15 33)" fill="#92400E" />
    <ellipse cx="49" cy="33" rx="6" ry="11" transform="rotate(-14 49 33)" fill="#92400E" />
    {/* Yüz */}
    <circle cx="32" cy="34" r="16" fill="#FDE68A" stroke="#92400E" strokeWidth="1.6" />
    <ellipse cx="32" cy="40" rx="8" ry="6" fill="#FFFBEB" />
    <circle cx="25.5" cy="31" r="2.5" fill="#0F172A" />
    <circle cx="38.5" cy="31" r="2.5" fill="#0F172A" />
    <circle cx="24.7" cy="30.2" r="0.9" fill="#FFFFFF" />
    <circle cx="37.7" cy="30.2" r="0.9" fill="#FFFFFF" />
    <ellipse cx="32" cy="37" rx="3.5" ry="2.5" fill="#1E293B" />
    <path d="M29 41 Q32 45 35 41" fill="none" stroke="#78350F" strokeWidth="1.5" strokeLinecap="round" />
    <path d="M30 43 C30 47, 34 47, 34 43 Z" fill="#FB7185" />
  </svg>
);

export const PremiumBirdBadge = ({ className }: BadgeProps) => (
  <svg viewBox="0 0 64 64" className={cn('w-full h-full', className)}>
    <circle cx="32" cy="32" r="30" fill="#E0F2FE" stroke="#0284C7" strokeWidth="2.2" />
    <path d="M16 38 C16 26, 28 22, 34 25 C40 16, 48 16, 49 23 C45 27, 46 37, 38 43 C31 48, 18 46, 16 38 Z" fill="#FFFFFF" stroke="#0369A1" strokeWidth="1.6" />
    <path d="M23 32 C26 22, 37 18, 42 21" fill="none" stroke="#38BDF8" strokeWidth="2.5" strokeLinecap="round" />
    <polygon points="48,21 55,23 48,25" fill="#F59E0B" />
    <circle cx="44" cy="21.5" r="1.4" fill="#0F172A" />
    <path d="M16 38 L10 42 L14 45 L20 42" fill="#BAE6FD" stroke="#0369A1" strokeWidth="1.2" />
  </svg>
);

export const PremiumRainbowBadge = ({ className }: BadgeProps) => (
  <svg viewBox="0 0 64 64" className={cn('w-full h-full', className)}>
    <circle cx="32" cy="32" r="30" fill="#EFF6FF" stroke="#EC4899" strokeWidth="2.2" />
    <path d="M13 40 A19 19 0 0 1 51 40" fill="none" stroke="#EF4444" strokeWidth="4" strokeLinecap="round" />
    <path d="M17 40 A15 15 0 0 1 47 40" fill="none" stroke="#F59E0B" strokeWidth="4" strokeLinecap="round" />
    <path d="M21 40 A11 11 0 0 1 43 40" fill="none" stroke="#22C55E" strokeWidth="4" strokeLinecap="round" />
    <path d="M25 40 A7 7 0 0 1 39 40" fill="none" stroke="#3B82F6" strokeWidth="4" strokeLinecap="round" />
    {/* Bulutlar */}
    <circle cx="17" cy="43" r="6" fill="#FFFFFF" stroke="#CBD5E1" strokeWidth="1.2" />
    <circle cx="23" cy="44" r="5" fill="#FFFFFF" />
    <circle cx="47" cy="43" r="6" fill="#FFFFFF" stroke="#CBD5E1" strokeWidth="1.2" />
    <circle cx="41" cy="44" r="5" fill="#FFFFFF" />
  </svg>
);

export const PremiumSnowflakeBadge = ({ className }: BadgeProps) => (
  <svg viewBox="0 0 64 64" className={cn('w-full h-full', className)}>
    <circle cx="32" cy="32" r="30" fill="#ECFEFF" stroke="#06B6D4" strokeWidth="2.2" />
    <g stroke="#0284C7" strokeWidth="2.8" strokeLinecap="round">
      <line x1="32" y1="12" x2="32" y2="52" />
      <line x1="14.7" y1="22" x2="49.3" y2="42" />
      <line x1="49.3" y1="22" x2="14.7" y2="42" />
      <path d="M27 16 L32 21 L37 16 M27 48 L32 43 L37 48" fill="none" />
      <path d="M19 20 L21 26 L15 27 M45 44 L43 38 L49 37" fill="none" />
      <path d="M45 20 L43 26 L49 27 M19 44 L21 38 L15 37" fill="none" />
    </g>
    <circle cx="32" cy="32" r="5" fill="#67E8F9" stroke="#0369A1" strokeWidth="1.6" />
  </svg>
);

export const PremiumStarBadge = ({ className }: BadgeProps) => (
  <svg viewBox="0 0 64 64" className={cn('w-full h-full', className)}>
    <circle cx="32" cy="32" r="30" fill="#FEFCE8" stroke="#EAB308" strokeWidth="2.2" />
    <polygon
      points="32,10 38.5,24 54,26 42.5,36.5 45.5,52 32,44.5 18.5,52 21.5,36.5 10,26 25.5,24"
      fill="#FACC15"
      stroke="#B45309"
      strokeWidth="2"
      strokeLinejoin="round"
    />
    <polygon points="32,14 36.5,24 32,33 27.5,24" fill="#FEF08A" />
  </svg>
);

export const PremiumZodiacBadge = ({ className }: BadgeProps) => (
  <svg viewBox="0 0 64 64" className={cn('w-full h-full', className)}>
    <circle cx="32" cy="32" r="30" fill="#F5F3FF" stroke="#7C3AED" strokeWidth="2.2" />
    <circle cx="32" cy="32" r="21" fill="#EDE9FE" stroke="#8B5CF6" strokeWidth="1.8" strokeDasharray="3 3" />
    <path d="M18 39 L27 24 L37 31 L46 19" fill="none" stroke="#6D28D9" strokeWidth="2" strokeLinecap="round" />
    <circle cx="18" cy="39" r="3.2" fill="#FACC15" stroke="#B45309" strokeWidth="1" />
    <circle cx="27" cy="24" r="3.8" fill="#FACC15" stroke="#B45309" strokeWidth="1" />
    <circle cx="37" cy="31" r="3.2" fill="#FACC15" stroke="#B45309" strokeWidth="1" />
    <circle cx="46" cy="19" r="4" fill="#FACC15" stroke="#B45309" strokeWidth="1" />
  </svg>
);

export const PremiumAnchorBadge = ({ className }: BadgeProps) => (
  <svg viewBox="0 0 64 64" className={cn('w-full h-full', className)}>
    <circle cx="32" cy="32" r="30" fill="#E0F2FE" stroke="#0284C7" strokeWidth="2.2" />
    <circle cx="32" cy="16" r="4.5" fill="none" stroke="#0369A1" strokeWidth="3" />
    <line x1="32" y1="20.5" x2="32" y2="50" stroke="#0369A1" strokeWidth="3.8" strokeLinecap="round" />
    <line x1="22" y1="27" x2="42" y2="27" stroke="#F59E0B" strokeWidth="3.2" strokeLinecap="round" />
    <path d="M14 37 C16 48, 25 51, 32 51 C39 51, 48 48, 50 37" fill="none" stroke="#0369A1" strokeWidth="3.8" strokeLinecap="round" />
    <polygon points="11,39 14,32 19,37" fill="#0369A1" />
    <polygon points="53,39 50,32 45,37" fill="#0369A1" />
  </svg>
);
