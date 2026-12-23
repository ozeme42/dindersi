import React, { useId } from 'react';
import { cn } from '@/lib/utils';

type BadgeProps = { className?: string };
const uidSafe = (raw: string) => raw.replace(/[^a-zA-Z0-9_-]/g, '');

// 1. Film Yıldızı — Klaket & Altın Yıldız
export const PremiumFilmStarBadge = ({ className }: BadgeProps) => {
  const id = uidSafe(useId());
  return (
    <svg viewBox="0 0 64 64" className={cn('w-full h-full', className)}>
      <defs>
        <radialGradient id={`${id}-bg`} cx="50%" cy="30%" r="75%">
          <stop offset="0%" stopColor="#FFF1F2" />
          <stop offset="58%" stopColor="#FECDD3" />
          <stop offset="100%" stopColor="#F43F5E" />
        </radialGradient>
        <linearGradient id={`${id}-board`} x1="0%" y1="0%" x2="100%" y2="100%">
          <stop offset="0%" stopColor="#334155" />
          <stop offset="55%" stopColor="#1E293B" />
          <stop offset="100%" stopColor="#0F172A" />
        </linearGradient>
        <linearGradient id={`${id}-gold`} x1="0%" y1="0%" x2="100%" y2="100%">
          <stop offset="0%" stopColor="#FEF08A" />
          <stop offset="50%" stopColor="#FBBF24" />
          <stop offset="100%" stopColor="#B45309" />
        </linearGradient>
      </defs>
      <circle cx="32" cy="32" r="30" fill={`url(#${id}-bg)`} stroke="#E11D48" strokeWidth="2.2" />
      <path d="M11 23 A22 22 0 0 1 24 11" fill="none" stroke="#FFFFFF" strokeOpacity="0.7" strokeWidth="2.4" strokeLinecap="round" />
      {/* Klaket üst çubuk */}
      <path d="M15 21 L47 14 L49 21 L17 28 Z" fill="#FFFFFF" stroke="#1E293B" strokeWidth="1.4" strokeLinejoin="round" />
      <path d="M21 19.5 L25 18.5 L26 25 L22 26 Z M31 17.2 L35 16.2 L36 22.7 L32 23.7 Z M41 15 L45 14 L46 20.5 L42 21.5 Z" fill="#0F172A" />
      {/* Klaket gövde */}
      <rect x="17" y="27" width="32" height="24" rx="3" fill={`url(#${id}-board)`} stroke="#0F172A" strokeWidth="1.4" />
      <rect x="20" y="30" width="26" height="18" rx="2" fill="none" stroke="#64748B" strokeWidth="0.8" strokeDasharray="2 1.7" />
      {/* Altın yıldız */}
      <polygon points="33,31.5 35.7,37 41.8,37.8 37.4,41.8 38.5,47.8 33,44.8 27.5,47.8 28.6,41.8 24.2,37.8 30.3,37" fill={`url(#${id}-gold)`} stroke="#78350F" strokeWidth="0.9" strokeLinejoin="round" />
      <polygon points="33,34 34.5,37.3 33,40 31.5,37.3" fill="#FEF9C3" fillOpacity="0.75" />
      {/* Parıltılar */}
      <path d="M49 30 L49.7 31.7 L51.4 32.4 L49.7 33.1 L49 34.8 L48.3 33.1 L46.6 32.4 L48.3 31.7 Z" fill="#FDE047" />
      <circle cx="14" cy="37" r="1.1" fill="#FDE047" />
    </svg>
  );
};

// 2. Altın Mikrofon — Sahne Işığı
export const PremiumMicrophoneBadge = ({ className }: BadgeProps) => {
  const id = uidSafe(useId());
  return (
    <svg viewBox="0 0 64 64" className={cn('w-full h-full', className)}>
      <defs>
        <radialGradient id={`${id}-bg`} cx="50%" cy="30%" r="78%">
          <stop offset="0%" stopColor="#FFFBEB" />
          <stop offset="56%" stopColor="#FDE68A" />
          <stop offset="100%" stopColor="#F59E0B" />
        </radialGradient>
        <linearGradient id={`${id}-gold`} x1="0%" y1="0%" x2="100%" y2="0%">
          <stop offset="0%" stopColor="#B45309" />
          <stop offset="35%" stopColor="#FEF08A" />
          <stop offset="65%" stopColor="#F59E0B" />
          <stop offset="100%" stopColor="#92400E" />
        </linearGradient>
      </defs>
      <circle cx="32" cy="32" r="30" fill={`url(#${id}-bg)`} stroke="#D97706" strokeWidth="2.2" />
      <path d="M11 23 A22 22 0 0 1 24 11" fill="none" stroke="#FFFFFF" strokeOpacity="0.75" strokeWidth="2.4" strokeLinecap="round" />
      {/* Sahne ışığı */}
      <path d="M32 12 L18 52 H46 Z" fill="#FFFFFF" fillOpacity="0.24" />
      {/* Mikrofon başlığı */}
      <rect x="24" y="11" width="16" height="24" rx="8" fill={`url(#${id}-gold)`} stroke="#78350F" strokeWidth="1.4" />
      <g stroke="#78350F" strokeWidth="0.8" strokeOpacity="0.65">
        <path d="M24 17 H40 M24 21 H40 M24 25 H40 M24 29 H40" />
        <path d="M28 12 V34 M32 11 V35 M36 12 V34" />
      </g>
      <path d="M27.5 15 C28.5 13, 31 12.5, 33 13" fill="none" stroke="#FFFBEB" strokeOpacity="0.75" strokeWidth="1.4" strokeLinecap="round" />
      {/* Tutma çerçevesi */}
      <path d="M20 29 C20 40, 44 40, 44 29" fill="none" stroke="#B45309" strokeWidth="2.6" strokeLinecap="round" />
      <path d="M22 29 C22 38, 42 38, 42 29" fill="none" stroke="#FDE68A" strokeWidth="1" strokeLinecap="round" />
      {/* Sap */}
      <rect x="30" y="38" width="4" height="13" rx="2" fill={`url(#${id}-gold)`} stroke="#78350F" strokeWidth="1" />
      <rect x="26" y="49" width="12" height="4" rx="2" fill={`url(#${id}-gold)`} stroke="#78350F" strokeWidth="1" />
      {/* Ses dalgaları */}
      <path d="M14 15 C11 17, 11 20, 14 22" fill="none" stroke="#EF4444" strokeWidth="1.5" strokeLinecap="round" />
      <path d="M50 15 C53 17, 53 20, 50 22" fill="none" stroke="#EF4444" strokeWidth="1.5" strokeLinecap="round" />
      <path d="M11 12 C7 15.5, 7 21.5, 11 25" fill="none" stroke="#F59E0B" strokeWidth="1.3" strokeLinecap="round" strokeOpacity="0.8" />
      <path d="M53 12 C57 15.5, 57 21.5, 53 25" fill="none" stroke="#F59E0B" strokeWidth="1.3" strokeLinecap="round" strokeOpacity="0.8" />
      <path d="M47 44 L47.8 46.2 L50 47 L47.8 47.8 L47 50 L46.2 47.8 L44 47 L46.2 46.2 Z" fill="#FFFBEB" stroke="#D97706" strokeWidth="0.4" />
    </svg>
  );
};

// 3. Retro Atari — Neon Arcade Dolabı
export const PremiumArcadeBadge = ({ className }: BadgeProps) => {
  const id = uidSafe(useId());
  return (
    <svg viewBox="0 0 64 64" className={cn('w-full h-full', className)}>
      <defs>
        <radialGradient id={`${id}-bg`} cx="50%" cy="32%" r="78%">
          <stop offset="0%" stopColor="#312E81" />
          <stop offset="56%" stopColor="#1E1B4B" />
          <stop offset="100%" stopColor="#090B1A" />
        </radialGradient>
        <linearGradient id={`${id}-cab`} x1="0%" y1="0%" x2="100%" y2="100%">
          <stop offset="0%" stopColor="#F472B6" />
          <stop offset="45%" stopColor="#A855F7" />
          <stop offset="100%" stopColor="#4C1D95" />
        </linearGradient>
        <linearGradient id={`${id}-screen`} x1="0%" y1="0%" x2="100%" y2="100%">
          <stop offset="0%" stopColor="#22D3EE" />
          <stop offset="50%" stopColor="#3B82F6" />
          <stop offset="100%" stopColor="#4338CA" />
        </linearGradient>
      </defs>
      <circle cx="32" cy="32" r="30" fill={`url(#${id}-bg)`} stroke="#22D3EE" strokeWidth="2.2" />
      {/* Işık çizgileri */}
      <path d="M11 23 A22 22 0 0 1 24 11" fill="none" stroke="#FFFFFF" strokeOpacity="0.35" strokeWidth="2.2" strokeLinecap="round" />
      {/* Dolap gövdesi */}
      <path d="M20 10 H44 V19 H47 V46 H45 V54 H19 V46 H17 V19 H20 Z" fill={`url(#${id}-cab)`} stroke="#1E1B4B" strokeWidth="1.5" strokeLinejoin="round" />
      {/* Ekran çerçevesi */}
      <rect x="22.5" y="20" width="19" height="16" rx="2.5" fill="#0F172A" stroke="#FDE047" strokeWidth="1.2" />
      <rect x="25" y="22.5" width="14" height="11" rx="1.5" fill={`url(#${id}-screen)`} />
      {/* Ekranda neon yıldız/uzaylı */}
      <g fill="#FDE047">
        <rect x="28.5" y="25.5" width="2" height="2" />
        <rect x="33.5" y="25.5" width="2" height="2" />
        <rect x="30.5" y="28.5" width="3" height="2" />
        <rect x="28.5" y="30.5" width="2" height="2" />
        <rect x="33.5" y="30.5" width="2" height="2" fill="#22D3EE" />
      </g>
      {/* Kontrol paneli */}
      <rect x="20" y="38.5" width="24" height="6.5" rx="2" fill="#1E1B4B" stroke="#C084FC" strokeWidth="0.8" />
      <circle cx="26" cy="41.8" r="2" fill="#F43F5E" stroke="#FFFFFF" strokeWidth="0.5" />
      <circle cx="38" cy="41.8" r="1.4" fill="#FDE047" />
      <circle cx="42" cy="41.8" r="1.4" fill="#22D3EE" />
      {/* Alt panel */}
      <rect x="21" y="47" width="22" height="6" rx="1.5" fill="#0F172A" stroke="#A855F7" strokeWidth="0.8" />
      <path d="M25 50 H39" stroke="#F472B6" strokeWidth="1.2" strokeLinecap="round" strokeDasharray="2 2" />
      {/* Neon parıltılar */}
      <path d="M49 16 L49.7 17.7 L51.4 18.4 L49.7 19.1 L49 20.8 L48.3 19.1 L46.6 18.4 L48.3 17.7 Z" fill="#FDE047" />
      <circle cx="13" cy="38" r="1" fill="#22D3EE" />
    </svg>
  );
};

// 4. Altın Sneaker — Sokak Stili
export const PremiumSneakerBadge = ({ className }: BadgeProps) => {
  const id = uidSafe(useId());
  return (
    <svg viewBox="0 0 64 64" className={cn('w-full h-full', className)}>
      <defs>
        <radialGradient id={`${id}-bg`} cx="50%" cy="30%" r="75%">
          <stop offset="0%" stopColor="#F0F9FF" />
          <stop offset="58%" stopColor="#BAE6FD" />
          <stop offset="100%" stopColor="#3B82F6" />
        </radialGradient>
        <linearGradient id={`${id}-shoe`} x1="0%" y1="0%" x2="100%" y2="100%">
          <stop offset="0%" stopColor="#FFFFFF" />
          <stop offset="55%" stopColor="#E2E8F0" />
          <stop offset="100%" stopColor="#94A3B8" />
        </linearGradient>
        <linearGradient id={`${id}-red`} x1="0%" y1="0%" x2="100%" y2="100%">
          <stop offset="0%" stopColor="#FB7185" />
          <stop offset="100%" stopColor="#BE123C" />
        </linearGradient>
      </defs>
      <circle cx="32" cy="32" r="30" fill={`url(#${id}-bg)`} stroke="#2563EB" strokeWidth="2.2" />
      <path d="M11 23 A22 22 0 0 1 24 11" fill="none" stroke="#FFFFFF" strokeOpacity="0.7" strokeWidth="2.4" strokeLinecap="round" />
      <ellipse cx="33" cy="50.5" rx="21" ry="3.6" fill="#1E3A8A" fillOpacity="0.18" />
      {/* Sneaker gövdesi */}
      <path d="M17 22 H27 C27 27, 30 29, 35 31 C42 33.5, 49 36, 51 41 C51.5 43, 50 44.5, 48 45 H18 C16 42, 15 38, 15 34 Z" fill={`url(#${id}-shoe)`} stroke="#475569" strokeWidth="1.5" strokeLinejoin="round" />
      {/* Kırmızı panel */}
      <path d="M20 25 H27 C27 29, 30 31, 35 33 L34 39 H19 C18 34, 19 28, 20 25 Z" fill={`url(#${id}-red)`} stroke="#881337" strokeWidth="0.9" />
      <path d="M34 33 C41 35, 46 37, 49 41 H35 Z" fill="#0284C7" stroke="#075985" strokeWidth="0.9" />
      {/* Bağcıklar */}
      <path d="M23.5 25 L27 28 M25.5 28.5 L29 31.5 M28 32 L31 34.5" stroke="#FFFFFF" strokeWidth="1.6" strokeLinecap="round" />
      {/* Taban */}
      <path d="M17 42 H50 C51.5 42, 52 46, 49 47 H17 C14.5 47, 15 42, 17 42 Z" fill="#FFFFFF" stroke="#475569" strokeWidth="1.4" />
      <path d="M17 44.5 H49" stroke="#CBD5E1" strokeWidth="1" />
      <path d="M21 47 L23 49 M29 47 L31 49 M37 47 L39 49 M45 47 L47 49" stroke="#94A3B8" strokeWidth="1.1" strokeLinecap="round" />
      {/* Yıldırım logosu */}
      <path d="M39 35.5 L36 39 H39 L37 42.5 L41 38.5 H38 L40 35.5 Z" fill="#FDE047" stroke="#B45309" strokeWidth="0.5" />
      {/* Parıltı */}
      <path d="M47 14 L47.8 16.2 L50 17 L47.8 17.8 L47 20 L46.2 17.8 L44 17 L46.2 16.2 Z" fill="#FDE047" />
      <circle cx="15" cy="18" r="1.1" fill="#FFFFFF" />
    </svg>
  );
};

// 5. Sihir Değneği — Yıldız Tozu
export const PremiumMagicWandBadge = ({ className }: BadgeProps) => {
  const id = uidSafe(useId());
  return (
    <svg viewBox="0 0 64 64" className={cn('w-full h-full', className)}>
      <defs>
        <radialGradient id={`${id}-bg`} cx="50%" cy="30%" r="78%">
          <stop offset="0%" stopColor="#FAF5FF" />
          <stop offset="55%" stopColor="#E9D5FF" />
          <stop offset="100%" stopColor="#9333EA" />
        </radialGradient>
        <linearGradient id={`${id}-wand`} x1="0%" y1="0%" x2="100%" y2="100%">
          <stop offset="0%" stopColor="#1E293B" />
          <stop offset="50%" stopColor="#4C1D95" />
          <stop offset="100%" stopColor="#1E1B4B" />
        </linearGradient>
        <linearGradient id={`${id}-star`} x1="0%" y1="0%" x2="100%" y2="100%">
          <stop offset="0%" stopColor="#FEF9C3" />
          <stop offset="45%" stopColor="#FDE047" />
          <stop offset="100%" stopColor="#F59E0B" />
        </linearGradient>
      </defs>
      <circle cx="32" cy="32" r="30" fill={`url(#${id}-bg)`} stroke="#9333EA" strokeWidth="2.2" />
      <path d="M11 23 A22 22 0 0 1 24 11" fill="none" stroke="#FFFFFF" strokeOpacity="0.7" strokeWidth="2.4" strokeLinecap="round" />
      {/* Sihirli ışık */}
      <circle cx="41" cy="23" r="14" fill="#FDE68A" fillOpacity="0.3" />
      <circle cx="41" cy="23" r="9" fill="#FEF08A" fillOpacity="0.35" />
      {/* Değnek */}
      <line x1="16" y1="48" x2="39" y2="25" stroke="#1E1B4B" strokeWidth="4.6" strokeLinecap="round" />
      <line x1="16" y1="48" x2="39" y2="25" stroke={`url(#${id}-wand)`} strokeWidth="3.2" strokeLinecap="round" />
      <line x1="18" y1="44" x2="33" y2="29" stroke="#C084FC" strokeWidth="0.9" strokeLinecap="round" strokeOpacity="0.65" />
      <circle cx="16" cy="48" r="2" fill="#FDE047" stroke="#92400E" strokeWidth="0.7" />
      {/* Yıldız ucu */}
      <path d="M41 12 L43.6 19.4 L51 22 L43.6 24.6 L41 32 L38.4 24.6 L31 22 L38.4 19.4 Z" fill={`url(#${id}-star)`} stroke="#B45309" strokeWidth="1" strokeLinejoin="round" />
      <path d="M41 16 L42 20 L41 24 L40 20 Z" fill="#FFFBEB" fillOpacity="0.8" />
      {/* Etrafındaki yıldızlar */}
      <path d="M22 19 L23 21.6 L25.6 22.6 L23 23.6 L22 26.2 L21 23.6 L18.4 22.6 L21 21.6 Z" fill="#FDE047" />
      <path d="M50 36 L50.8 38 L52.8 38.8 L50.8 39.6 L50 41.6 L49.2 39.6 L47.2 38.8 L49.2 38 Z" fill="#FDE047" />
      <circle cx="28" cy="38" r="1.2" fill="#FFFFFF" />
      <circle cx="47" cy="14" r="1" fill="#FFFFFF" />
      <circle cx="17" cy="32" r="1" fill="#FDE047" />
      {/* Kıvrım */}
      <path d="M45 44 C49 42, 52 45, 49 48 C47 49.5, 44 48.5, 45 46" fill="none" stroke="#FDE047" strokeWidth="1.4" strokeLinecap="round" />
    </svg>
  );
};

// 6. Müzik Tutkunu — Altın Kulaklık
export const PremiumHeadphonesBadge = ({ className }: BadgeProps) => {
  const id = uidSafe(useId());
  return (
    <svg viewBox="0 0 64 64" className={cn('w-full h-full', className)}>
      <defs>
        <radialGradient id={`${id}-bg`} cx="50%" cy="30%" r="75%">
          <stop offset="0%" stopColor="#ECFDF5" />
          <stop offset="58%" stopColor="#A7F3D0" />
          <stop offset="100%" stopColor="#10B981" />
        </radialGradient>
        <linearGradient id={`${id}-band`} x1="0%" y1="0%" x2="100%" y2="0%">
          <stop offset="0%" stopColor="#B45309" />
          <stop offset="35%" stopColor="#FEF08A" />
          <stop offset="65%" stopColor="#F59E0B" />
          <stop offset="100%" stopColor="#92400E" />
        </linearGradient>
        <linearGradient id={`${id}-cup`} x1="0%" y1="0%" x2="100%" y2="100%">
          <stop offset="0%" stopColor="#334155" />
          <stop offset="55%" stopColor="#1E293B" />
          <stop offset="100%" stopColor="#0F172A" />
        </linearGradient>
      </defs>
      <circle cx="32" cy="32" r="30" fill={`url(#${id}-bg)`} stroke="#059669" strokeWidth="2.2" />
      <path d="M11 23 A22 22 0 0 1 24 11" fill="none" stroke="#FFFFFF" strokeOpacity="0.7" strokeWidth="2.4" strokeLinecap="round" />
      {/* Üst bant */}
      <path d="M15 35 C15 19, 21 12, 32 12 C43 12, 49 19, 49 35" fill="none" stroke="#78350F" strokeWidth="6.5" strokeLinecap="round" />
      <path d="M15 35 C15 19, 21 12, 32 12 C43 12, 49 19, 49 35" fill="none" stroke={`url(#${id}-band)`} strokeWidth="4.4" strokeLinecap="round" />
      <path d="M19 27 C20 20, 24 15.5, 30 14.5" fill="none" stroke="#FFFBEB" strokeOpacity="0.75" strokeWidth="1.2" strokeLinecap="round" />
      {/* Kulak yastıkları */}
      <rect x="11" y="29" width="14" height="22" rx="7" fill={`url(#${id}-cup)`} stroke="#0F172A" strokeWidth="1.4" />
      <rect x="39" y="29" width="14" height="22" rx="7" fill={`url(#${id}-cup)`} stroke="#0F172A" strokeWidth="1.4" />
      <rect x="14" y="32" width="8" height="16" rx="4" fill="#10B981" stroke="#047857" strokeWidth="0.9" />
      <rect x="42" y="32" width="8" height="16" rx="4" fill="#10B981" stroke="#047857" strokeWidth="0.9" />
      <path d="M16 35 C16 33.5, 17 32.5, 18.5 32.5" fill="none" stroke="#D1FAE5" strokeWidth="1.1" strokeLinecap="round" />
      <path d="M44 35 C44 33.5, 45 32.5, 46.5 32.5" fill="none" stroke="#D1FAE5" strokeWidth="1.1" strokeLinecap="round" />
      {/* Müzik notaları */}
      <g fill="#FDE047" stroke="#92400E" strokeWidth="0.5">
        <path d="M46 17 V24 M46 17 L51 15.5 V22.5" fill="none" stroke="#FEF08A" strokeWidth="1.2" strokeLinecap="round" />
        <ellipse cx="44.7" cy="24" rx="1.8" ry="1.3" transform="rotate(-20 44.7 24)" />
        <ellipse cx="49.7" cy="22.5" rx="1.8" ry="1.3" transform="rotate(-20 49.7 22.5)" />
      </g>
      <g fill="#FDE047" stroke="#92400E" strokeWidth="0.5">
        <path d="M15 16 V22 M15 16 L19 15 V21" fill="none" stroke="#FEF08A" strokeWidth="1.1" strokeLinecap="round" />
        <ellipse cx="13.9" cy="22" rx="1.6" ry="1.2" transform="rotate(-20 13.9 22)" />
      </g>
      <path d="M48 44 L48.7 45.7 L50.4 46.4 L48.7 47.1 L48 48.8 L47.3 47.1 L45.6 46.4 L47.3 45.7 Z" fill="#FFFBEB" stroke="#D97706" strokeWidth="0.4" />
    </svg>
  );
};
