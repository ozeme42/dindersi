import React, { useId } from 'react';
import { cn } from '@/lib/utils';

type BadgeProps = { className?: string };
const uidSafe = (raw: string) => raw.replace(/[^a-zA-Z0-9_-]/g, '');

// 1. Bilim, Okul & Teknoloji Rozetleri
export const PremiumArchitectBadge = ({ className }: BadgeProps) => (
  <svg viewBox="0 0 64 64" className={cn('w-full h-full', className)}>
    <circle cx="32" cy="32" r="30" fill="#F5F3FF" stroke="#7C3AED" strokeWidth="2.2" />
    {/* Roket */}
    <path d="M22 42 L15 49 M27 45 L24 52 M19 37 L12 40" stroke="#F97316" strokeWidth="3" strokeLinecap="round" />
    <path d="M44 15 C36 16, 26 24, 21 35 L29 43 C40 38, 48 28, 49 20 C49 16, 47 15, 44 15 Z" fill="#FFFFFF" stroke="#4F46E5" strokeWidth="2" />
    <path d="M39 18 C43 16, 47 16, 48 21 C45 24, 41 24, 39 18 Z" fill="#EC4899" />
    <circle cx="34" cy="30" r="4.5" fill="#38BDF8" stroke="#1D4ED8" strokeWidth="1.6" />
    <polygon points="21,35 13,34 19,27" fill="#7C3AED" />
    <polygon points="29,43 30,51 37,45" fill="#7C3AED" />
  </svg>
);

export const PremiumFingerprintBadge = ({ className }: BadgeProps) => (
  <svg viewBox="0 0 64 64" className={cn('w-full h-full', className)}>
    <circle cx="32" cy="32" r="30" fill="#EFF6FF" stroke="#2563EB" strokeWidth="2.2" />
    <g fill="none" stroke="#2563EB" strokeWidth="2.4" strokeLinecap="round">
      <path d="M20 44 C17 36, 17 24, 24 18 C30 13, 39 14, 44 20 C47 25, 47 34, 44 43" />
      <path d="M24 46 C22 37, 22 27, 27 22 C31 19, 37 20, 40 25 C42 29, 42 36, 39 45" stroke="#0EA5E9" />
      <path d="M28 47 C27 38, 27 30, 30 27 C32 25, 35 26, 36 29 C37 33, 37 39, 34 47" />
      <path d="M32 32 V47" stroke="#0EA5E9" />
    </g>
    <line x1="15" y1="32" x2="49" y2="32" stroke="#F43F5E" strokeWidth="1.8" strokeDasharray="3 2" />
  </svg>
);

export const PremiumRobotBadge = ({ className }: BadgeProps) => (
  <svg viewBox="0 0 64 64" className={cn('w-full h-full', className)}>
    <circle cx="32" cy="32" r="30" fill="#ECFEFF" stroke="#0891B2" strokeWidth="2.2" />
    <line x1="32" y1="10" x2="32" y2="18" stroke="#475569" strokeWidth="2.4" />
    <circle cx="32" cy="9" r="3" fill="#F59E0B" />
    <rect x="16" y="18" width="32" height="28" rx="8" fill="#FFFFFF" stroke="#0891B2" strokeWidth="2.2" />
    <rect x="11" y="27" width="5" height="10" rx="2" fill="#06B6D4" />
    <rect x="48" y="27" width="5" height="10" rx="2" fill="#06B6D4" />
    <rect x="21" y="24" width="22" height="11" rx="4" fill="#0F172A" />
    <circle cx="27" cy="29.5" r="2.8" fill="#22D3EE" />
    <circle cx="37" cy="29.5" r="2.8" fill="#22D3EE" />
    <path d="M25 40 Q32 43 39 40" fill="none" stroke="#0891B2" strokeWidth="2.2" strokeLinecap="round" />
  </svg>
);

export const PremiumAtomBadge = ({ className }: BadgeProps) => (
  <svg viewBox="0 0 64 64" className={cn('w-full h-full', className)}>
    <circle cx="32" cy="32" r="30" fill="#F0F9FF" stroke="#0284C7" strokeWidth="2.2" />
    <ellipse cx="32" cy="32" rx="21" ry="8" transform="rotate(30 32 32)" fill="none" stroke="#0284C7" strokeWidth="2.2" />
    <ellipse cx="32" cy="32" rx="21" ry="8" transform="rotate(-30 32 32)" fill="none" stroke="#06B6D4" strokeWidth="2.2" />
    <ellipse cx="32" cy="32" rx="21" ry="8" transform="rotate(90 32 32)" fill="none" stroke="#6366F1" strokeWidth="2.2" />
    <circle cx="32" cy="32" r="5" fill="#F59E0B" stroke="#FFFFFF" strokeWidth="1.5" />
    <circle cx="48" cy="22" r="2.6" fill="#EC4899" />
    <circle cx="16" cy="42" r="2.6" fill="#10B981" />
  </svg>
);

export const PremiumBrainBadge = ({ className }: BadgeProps) => (
  <svg viewBox="0 0 64 64" className={cn('w-full h-full', className)}>
    <circle cx="32" cy="32" r="30" fill="#ECFDF5" stroke="#10B981" strokeWidth="2.2" />
    <path d="M31 16 C22 16, 15 22, 16 30 C13 33, 15 41, 21 43 C23 47, 29 48, 31 44 Z" fill="#FDA4AF" stroke="#E11D48" strokeWidth="1.6" />
    <path d="M33 16 C42 16, 49 22, 48 30 C51 33, 49 41, 43 43 C41 47, 35 48, 33 44 Z" fill="#FB7185" stroke="#E11D48" strokeWidth="1.6" />
    <path d="M21 26 Q25 29 22 34 M43 26 Q39 29 42 34" fill="none" stroke="#FFF1F2" strokeWidth="1.8" strokeLinecap="round" />
    <circle cx="32" cy="30" r="3.5" fill="#FACC15" stroke="#B45309" strokeWidth="1" />
  </svg>
);

export const PremiumCodeBadge = ({ className }: BadgeProps) => (
  <svg viewBox="0 0 64 64" className={cn('w-full h-full', className)}>
    <circle cx="32" cy="32" r="30" fill="#ECFDF5" stroke="#059669" strokeWidth="2.2" />
    <rect x="13" y="17" width="38" height="30" rx="5" fill="#1E293B" stroke="#059669" strokeWidth="2" />
    <circle cx="19" cy="22" r="1.6" fill="#FB7185" />
    <circle cx="24" cy="22" r="1.6" fill="#FACC15" />
    <circle cx="29" cy="22" r="1.6" fill="#4ADE80" />
    <path d="M21 31 L26 35 L21 39 M30 39 H41" fill="none" stroke="#4ADE80" strokeWidth="2.8" strokeLinecap="round" strokeLinejoin="round" />
  </svg>
);

export const PremiumBinaryBadge = ({ className }: BadgeProps) => (
  <svg viewBox="0 0 64 64" className={cn('w-full h-full', className)}>
    <circle cx="32" cy="32" r="30" fill="#F0FDF4" stroke="#16A34A" strokeWidth="2.2" />
    <text x="23" y="29" fontFamily="monospace" fontSize="14" fontWeight="900" fill="#15803D" textAnchor="middle">01</text>
    <text x="41" y="29" fontFamily="monospace" fontSize="14" fontWeight="900" fill="#22C55E" textAnchor="middle">10</text>
    <text x="23" y="45" fontFamily="monospace" fontSize="14" fontWeight="900" fill="#22C55E" textAnchor="middle">11</text>
    <text x="41" y="45" fontFamily="monospace" fontSize="14" fontWeight="900" fill="#15803D" textAnchor="middle">01</text>
  </svg>
);

export const PremiumGraduationBadge = ({ className }: BadgeProps) => (
  <svg viewBox="0 0 64 64" className={cn('w-full h-full', className)}>
    <circle cx="32" cy="32" r="30" fill="#EEF2FF" stroke="#4F46E5" strokeWidth="2.2" />
    <path d="M20 31 V43 C20 47, 44 47, 44 43 V31 Z" fill="#312E81" stroke="#1E1B4B" strokeWidth="1.4" />
    <polygon points="32,16 54,26 32,36 10,26" fill="#4338CA" stroke="#1E1B4B" strokeWidth="1.6" strokeLinejoin="round" />
    <line x1="47" y1="29" x2="47" y2="43" stroke="#FACC15" strokeWidth="2.4" strokeLinecap="round" />
    <circle cx="47" cy="44" r="2.8" fill="#F59E0B" />
    <circle cx="32" cy="26" r="2.2" fill="#FDE047" />
  </svg>
);

export const PremiumBookBadge = ({ className }: BadgeProps) => (
  <svg viewBox="0 0 64 64" className={cn('w-full h-full', className)}>
    <circle cx="32" cy="32" r="30" fill="#FEF3C7" stroke="#D97706" strokeWidth="2.2" />
    <rect x="17" y="14" width="30" height="36" rx="4" fill="#7C3AED" stroke="#4C1D95" strokeWidth="1.8" />
    <rect x="17" y="14" width="6" height="36" rx="2" fill="#5B21B6" />
    <rect x="26" y="21" width="16" height="10" rx="2" fill="#FDE047" stroke="#B45309" strokeWidth="1" />
    <polygon points="34,22.5 35.3,25.2 38.2,25.6 36,27.5 36.6,30.2 34,28.8 31.4,30.2 32,27.5 29.8,25.6 32.7,25.2" fill="#92400E" />
    <line x1="26" y1="38" x2="42" y2="38" stroke="#DDD6FE" strokeWidth="2.2" strokeLinecap="round" />
    <line x1="26" y1="43" x2="39" y2="43" stroke="#DDD6FE" strokeWidth="2.2" strokeLinecap="round" />
  </svg>
);

export const PremiumMicroscopeBadge = ({ className }: BadgeProps) => (
  <svg viewBox="0 0 64 64" className={cn('w-full h-full', className)}>
    <circle cx="32" cy="32" r="30" fill="#ECFDF5" stroke="#059669" strokeWidth="2.2" />
    <rect x="17" y="46" width="30" height="5" rx="2.5" fill="#334155" />
    <path d="M38 28 C46 31, 46 43, 36 46" fill="none" stroke="#64748B" strokeWidth="4" strokeLinecap="round" />
    <rect x="24" y="14" width="9" height="20" rx="2" transform="rotate(24 24 14)" fill="#0EA5E9" stroke="#0369A1" strokeWidth="1.4" />
    <rect x="19" y="38" width="17" height="3.2" rx="1" fill="#0F172A" />
  </svg>
);

export const PremiumLightbulbBadge = ({ className }: BadgeProps) => (
  <svg viewBox="0 0 64 64" className={cn('w-full h-full', className)}>
    <circle cx="32" cy="32" r="30" fill="#FEFCE8" stroke="#F59E0B" strokeWidth="2.2" />
    <path d="M22 28 C22 20, 42 20, 42 28 C42 34, 37 36, 37 41 H27 C27 36, 22 34, 22 28 Z" fill="#FDE047" stroke="#D97706" strokeWidth="1.8" />
    <rect x="27" y="41" width="10" height="6" rx="2" fill="#94A3B8" stroke="#475569" strokeWidth="1.2" />
    <rect x="29" y="47" width="6" height="3.5" rx="1.5" fill="#475569" />
    <path d="M29 33 L32 26 L35 33" fill="none" stroke="#B45309" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" />
    <path d="M14 27 H17 M47 27 H50 M32 10 V14 M19 15 L21 18 M45 15 L43 18" stroke="#F59E0B" strokeWidth="2.2" strokeLinecap="round" />
  </svg>
);

export const PremiumInfinityBadge = ({ className }: BadgeProps) => (
  <svg viewBox="0 0 64 64" className={cn('w-full h-full', className)}>
    <circle cx="32" cy="32" r="30" fill="#F0F9FF" stroke="#0284C7" strokeWidth="2.2" />
    <path d="M22 24 C15 24, 12 32, 16 37 C20 42, 27 39, 32 32 C37 25, 44 22, 48 27 C52 32, 49 40, 42 40 C37 40, 34 36, 32 32 C30 28, 27 24, 22 24 Z" fill="none" stroke="#0284C7" strokeWidth="5.2" strokeLinecap="round" />
    <path d="M22 24 C15 24, 12 32, 16 37 C20 42, 27 39, 32 32 C37 25, 44 22, 48 27 C52 32, 49 40, 42 40" fill="none" stroke="#38BDF8" strokeWidth="2" strokeLinecap="round" />
  </svg>
);

export const PremiumPencilBadge = ({ className }: BadgeProps) => (
  <svg viewBox="0 0 64 64" className={cn('w-full h-full', className)}>
    <circle cx="32" cy="32" r="30" fill="#FFFBEB" stroke="#F59E0B" strokeWidth="2.2" />
    <g transform="rotate(-45 32 32)">
      <rect x="14" y="26" width="28" height="12" rx="1.5" fill="#FBBF24" stroke="#B45309" strokeWidth="1.5" />
      <rect x="10" y="26" width="6" height="12" rx="2" fill="#FB7185" stroke="#BE123C" strokeWidth="1.2" />
      <rect x="15" y="26" width="3" height="12" fill="#CBD5E1" />
      <polygon points="42,26 53,32 42,38" fill="#FDE68A" stroke="#B45309" strokeWidth="1.4" />
      <polygon points="49,30 53,32 49,34" fill="#1E293B" />
    </g>
  </svg>
);

// 2. Eğlence, Müzik, Yemek & Meslek Rozetleri
export const PremiumNeonSignBadge = ({ className }: BadgeProps) => (
  <svg viewBox="0 0 64 64" className={cn('w-full h-full', className)}>
    <circle cx="32" cy="32" r="30" fill="#FDF2F8" stroke="#EC4899" strokeWidth="2.2" />
    <rect x="14" y="18" width="36" height="28" rx="8" fill="#FFFFFF" stroke="#EC4899" strokeWidth="3" />
    <polygon points="34,21 25,33 32,33 29,43 39,30 33,30" fill="#F43F5E" />
    <circle cx="20" cy="24" r="2" fill="#38BDF8" />
    <circle cx="44" cy="40" r="2" fill="#FACC15" />
  </svg>
);

export const PremiumDjBadge = ({ className }: BadgeProps) => (
  <svg viewBox="0 0 64 64" className={cn('w-full h-full', className)}>
    <circle cx="32" cy="32" r="30" fill="#FAF5FF" stroke="#A855F7" strokeWidth="2.2" />
    <circle cx="32" cy="36" r="14" fill="#334155" stroke="#0F172A" strokeWidth="1.8" />
    <circle cx="32" cy="36" r="5" fill="#EC4899" />
    <circle cx="32" cy="36" r="1.8" fill="#FFFFFF" />
    {/* Kulaklık Tacı */}
    <path d="M16 33 C16 17, 48 17, 48 33" fill="none" stroke="#9333EA" strokeWidth="4.2" strokeLinecap="round" />
    <rect x="11" y="29" width="7" height="13" rx="3.5" fill="#EC4899" stroke="#FFFFFF" strokeWidth="1.2" />
    <rect x="46" y="29" width="7" height="13" rx="3.5" fill="#EC4899" stroke="#FFFFFF" strokeWidth="1.2" />
  </svg>
);

export const PremiumMusicBadge = ({ className }: BadgeProps) => (
  <svg viewBox="0 0 64 64" className={cn('w-full h-full', className)}>
    <circle cx="32" cy="32" r="30" fill="#FDF4FF" stroke="#D946EF" strokeWidth="2.2" />
    <path d="M25 42 V20 L46 15 V37" fill="none" stroke="#A21CAF" strokeWidth="4" strokeLinecap="round" strokeLinejoin="round" />
    <line x1="25" y1="25" x2="46" y2="20" stroke="#D946EF" strokeWidth="4" />
    <ellipse cx="21" cy="43" rx="6" ry="4.5" transform="rotate(-15 21 43)" fill="#EC4899" />
    <ellipse cx="42" cy="38" rx="6" ry="4.5" transform="rotate(-15 42 38)" fill="#A855F7" />
  </svg>
);

export const PremiumPixelHeartBadge = ({ className }: BadgeProps) => (
  <svg viewBox="0 0 64 64" className={cn('w-full h-full', className)}>
    <circle cx="32" cy="32" r="30" fill="#FFF1F2" stroke="#F43F5E" strokeWidth="2.2" />
    <path
      d="M17 19 H26 V23 H30 V27 H34 V23 H38 V19 H47 V23 H51 V34 H47 V39 H42 V44 H37 V48 H27 V44 H22 V39 H17 V34 H13 V23 H17 Z"
      fill="#F43F5E"
      stroke="#9F1239"
      strokeWidth="1.5"
    />
    <rect x="19" y="23" width="5" height="5" fill="#FFE4E6" />
  </svg>
);

export const PremiumHeartBadge = ({ className }: BadgeProps) => (
  <svg viewBox="0 0 64 64" className={cn('w-full h-full', className)}>
    <circle cx="32" cy="32" r="30" fill="#FFF1F2" stroke="#E11D48" strokeWidth="2.2" />
    <path d="M32 50 C32 50, 12 38, 12 25 C12 18, 18 14, 24 14 C28 14, 30.5 16.5, 32 19 C33.5 16.5, 36 14, 40 14 C46 14, 52 18, 52 25 C52 38, 32 50, 32 50 Z" fill="#FB7185" stroke="#BE123C" strokeWidth="1.8" />
    <ellipse cx="21" cy="23" rx="3.5" ry="2" transform="rotate(-30 21 23)" fill="rgba(255,255,255,0.65)" />
  </svg>
);

export const PremiumPizzaBadge = ({ className }: BadgeProps) => (
  <svg viewBox="0 0 64 64" className={cn('w-full h-full', className)}>
    <circle cx="32" cy="32" r="30" fill="#FFF7ED" stroke="#EA580C" strokeWidth="2.2" />
    <path d="M16 20 C27 14, 39 14, 49 20 L32 52 Z" fill="#FDE047" stroke="#D97706" strokeWidth="1.6" strokeLinejoin="round" />
    <path d="M14 20 C26 12, 40 12, 51 20 L48 25 C38 19, 27 19, 17 25 Z" fill="#D97706" stroke="#92400E" strokeWidth="1.2" />
    <circle cx="29" cy="28" r="3.6" fill="#EF4444" />
    <circle cx="38" cy="31" r="3.2" fill="#EF4444" />
    <circle cx="32" cy="39" r="3.2" fill="#EF4444" />
    <ellipse cx="26" cy="35" rx="2.5" ry="1.4" transform="rotate(-25 26 35)" fill="#16A34A" />
  </svg>
);

export const PremiumCoffeeBadge = ({ className }: BadgeProps) => (
  <svg viewBox="0 0 64 64" className={cn('w-full h-full', className)}>
    <circle cx="32" cy="32" r="30" fill="#FFFBEB" stroke="#B45309" strokeWidth="2.2" />
    {/* Buhar */}
    <path d="M25 18 Q23 14 26 11 M32 17 Q30 13 33 10 M39 18 Q37 14 40 11" fill="none" stroke="#D97706" strokeWidth="1.8" strokeLinecap="round" />
    {/* Kulp */}
    <path d="M44 27 C52 27, 52 40, 44 40" fill="none" stroke="#0284C7" strokeWidth="3.6" strokeLinecap="round" />
    {/* Fincan */}
    <path d="M18 24 H45 V36 C45 45, 39 49, 31.5 49 C24 49, 18 45, 18 36 Z" fill="#FFFFFF" stroke="#0284C7" strokeWidth="2" />
    {/* Sıcak Çikolata & Krem Şanti */}
    <ellipse cx="31.5" cy="24" rx="13" ry="3.5" fill="#78350F" />
    <path d="M25 34 C25 31, 29 30, 31.5 33 C34 30, 38 31, 38 34 C38 38, 31.5 41, 31.5 41 C31.5 41, 25 38, 25 34 Z" fill="#FB7185" />
  </svg>
);

export const PremiumCameraBadge = ({ className }: BadgeProps) => (
  <svg viewBox="0 0 64 64" className={cn('w-full h-full', className)}>
    <circle cx="32" cy="32" r="30" fill="#F0F9FF" stroke="#0EA5E9" strokeWidth="2.2" />
    <rect x="23" y="16" width="18" height="7" rx="2.5" fill="#38BDF8" stroke="#0369A1" strokeWidth="1.4" />
    <rect x="12" y="21" width="40" height="27" rx="6" fill="#FFFFFF" stroke="#0369A1" strokeWidth="2" />
    <circle cx="32" cy="34.5" r="10" fill="#0F172A" stroke="#38BDF8" strokeWidth="2.4" />
    <circle cx="32" cy="34.5" r="5.5" fill="#0284C7" />
    <circle cx="29.5" cy="32" r="2" fill="rgba(255,255,255,0.75)" />
    <circle cx="44" cy="27" r="2.2" fill="#F43F5E" />
  </svg>
);

export const PremiumPaletteBadge = ({ className }: BadgeProps) => (
  <svg viewBox="0 0 64 64" className={cn('w-full h-full', className)}>
    <circle cx="32" cy="32" r="30" fill="#FDF2F8" stroke="#EC4899" strokeWidth="2.2" />
    <path d="M32 14 C19 14, 12 24, 14 36 C16 45, 25 49, 32 46 C36 44, 34 39, 38 38 C44 37, 50 40, 51 32 C52 21, 43 14, 32 14 Z" fill="#FDE68A" stroke="#B45309" strokeWidth="1.8" />
    <circle cx="23" cy="25" r="3.4" fill="#EF4444" />
    <circle cx="33" cy="21" r="3.4" fill="#3B82F6" />
    <circle cx="43" cy="26" r="3.4" fill="#22C55E" />
    <circle cx="23" cy="36" r="3.4" fill="#A855F7" />
    <circle cx="41" cy="43" r="3.2" fill="#FDF2F8" stroke="#B45309" strokeWidth="1.4" />
  </svg>
);

export const PremiumSmileBadge = ({ className }: BadgeProps) => (
  <svg viewBox="0 0 64 64" className={cn('w-full h-full', className)}>
    <circle cx="32" cy="32" r="30" fill="#FEFCE8" stroke="#EAB308" strokeWidth="2.2" />
    <circle cx="32" cy="32" r="20" fill="#FACC15" stroke="#CA8A04" strokeWidth="1.8" />
    <circle cx="25" cy="28" r="2.8" fill="#78350F" />
    <circle cx="39" cy="28" r="2.8" fill="#78350F" />
    <ellipse cx="20" cy="34" rx="3" ry="1.8" fill="#FB7185" opacity="0.65" />
    <ellipse cx="44" cy="34" rx="3" ry="1.8" fill="#FB7185" opacity="0.65" />
    <path d="M22 35 C25 44, 39 44, 42 35 Z" fill="#FFFFFF" stroke="#78350F" strokeWidth="1.6" strokeLinejoin="round" />
  </svg>
);

export const PremiumMegaphoneBadge = ({ className }: BadgeProps) => (
  <svg viewBox="0 0 64 64" className={cn('w-full h-full', className)}>
    <circle cx="32" cy="32" r="30" fill="#FFF7ED" stroke="#F97316" strokeWidth="2.2" />
    <path d="M24 37 L27 49 L33 49 L30 36 Z" fill="#475569" />
    <polygon points="15,28 45,16 45,42 15,34" fill="#FFFFFF" stroke="#EA580C" strokeWidth="2" strokeLinejoin="round" />
    <polygon points="41,17.5 46,15.5 46,42.5 41,40.5" fill="#F97316" />
    <rect x="12" y="27" width="7" height="8" rx="2" fill="#EF4444" />
  </svg>
);

export const PremiumPoliceBadge = ({ className }: BadgeProps) => (
  <svg viewBox="0 0 64 64" className={cn('w-full h-full', className)}>
    <circle cx="32" cy="32" r="30" fill="#EFF6FF" stroke="#1D4ED8" strokeWidth="2.2" />
    <path d="M16 18 L32 13 L48 18 V33 C48 44, 32 52, 32 52 C32 52, 16 44, 16 33 Z" fill="#1D4ED8" stroke="#FACC15" strokeWidth="2.4" />
    <polygon points="32,21 34.8,27 41.2,27.6 36.4,31.8 37.8,38 32,34.6 26.2,38 27.6,31.8 22.8,27.6 29.2,27" fill="#FACC15" />
  </svg>
);

export const PremiumDoctorBadge = ({ className }: BadgeProps) => (
  <svg viewBox="0 0 64 64" className={cn('w-full h-full', className)}>
    <circle cx="32" cy="32" r="30" fill="#ECFDF5" stroke="#10B981" strokeWidth="2.2" />
    <rect x="14" y="14" width="36" height="36" rx="10" fill="#FFFFFF" stroke="#10B981" strokeWidth="2" />
    <rect x="27" y="20" width="10" height="24" rx="2" fill="#EF4444" />
    <rect x="20" y="27" width="24" height="10" rx="2" fill="#EF4444" />
  </svg>
);

export const PremiumChefBadge = ({ className }: BadgeProps) => (
  <svg viewBox="0 0 64 64" className={cn('w-full h-full', className)}>
    <circle cx="32" cy="32" r="30" fill="#FFF7ED" stroke="#F59E0B" strokeWidth="2.2" />
    <path d="M21 34 C14 34, 13 24, 21 22 C22 14, 42 14, 43 22 C51 24, 50 34, 43 34 Z" fill="#FFFFFF" stroke="#64748B" strokeWidth="2" strokeLinejoin="round" />
    <rect x="21" y="34" width="22" height="13" rx="2" fill="#FFFFFF" stroke="#64748B" strokeWidth="2" />
    <line x1="27" y1="34" x2="27" y2="41" stroke="#CBD5E1" strokeWidth="1.6" />
    <line x1="32" y1="34" x2="32" y2="41" stroke="#CBD5E1" strokeWidth="1.6" />
    <line x1="37" y1="34" x2="37" y2="41" stroke="#CBD5E1" strokeWidth="1.6" />
  </svg>
);

export const PremiumSpyBadge = ({ className }: BadgeProps) => (
  <svg viewBox="0 0 64 64" className={cn('w-full h-full', className)}>
    <circle cx="32" cy="32" r="30" fill="#F1F5F9" stroke="#475569" strokeWidth="2.2" />
    {/* Dedektif Şapkası */}
    <path d="M20 28 L24 14 L32 17 L40 14 L44 28 Z" fill="#334155" />
    <ellipse cx="32" cy="28" rx="19" ry="3.5" fill="#1E293B" />
    {/* Güneş Gözlüğü */}
    <rect x="16" y="34" width="14" height="10" rx="4" fill="#0F172A" stroke="#F59E0B" strokeWidth="1.6" />
    <rect x="34" y="34" width="14" height="10" rx="4" fill="#0F172A" stroke="#F59E0B" strokeWidth="1.6" />
    <line x1="30" y1="38" x2="34" y2="38" stroke="#F59E0B" strokeWidth="2" />
    <line x1="19" y1="37" x2="23" y2="37" stroke="#38BDF8" strokeWidth="1.6" strokeLinecap="round" />
    <line x1="37" y1="37" x2="41" y2="37" stroke="#38BDF8" strokeWidth="1.6" strokeLinecap="round" />
  </svg>
);

export const PremiumCompassBadge = ({ className }: BadgeProps) => (
  <svg viewBox="0 0 64 64" className={cn('w-full h-full', className)}>
    <circle cx="32" cy="32" r="30" fill="#FFFBEB" stroke="#D97706" strokeWidth="2.2" />
    <circle cx="32" cy="12" r="3" fill="none" stroke="#B45309" strokeWidth="2" />
    <circle cx="32" cy="34" r="18" fill="#FFFFFF" stroke="#D97706" strokeWidth="3.2" />
    <polygon points="32,20 37,34 32,31 27,34" fill="#EF4444" />
    <polygon points="32,48 37,34 32,37 27,34" fill="#3B82F6" />
    <circle cx="32" cy="34" r="2.6" fill="#F59E0B" />
  </svg>
);

// 3. Altın & Sedef Harf Madalyonları (A–Z)
export function PremiumLetterBadge({
  letter,
  accent = '#6366F1',
  bg = '#EEF2FF',
  className,
}: {
  letter: string;
  accent?: string;
  bg?: string;
  className?: string;
}) {
  const id = uidSafe(useId());
  return (
    <svg viewBox="0 0 64 64" className={cn('w-full h-full', className)}>
      <defs>
        <linearGradient id={`${id}-rim`} x1="0%" y1="0%" x2="100%" y2="100%">
          <stop offset="0%" stopColor="#FEF08A" />
          <stop offset="50%" stopColor="#F59E0B" />
          <stop offset="100%" stopColor="#B45309" />
        </linearGradient>
      </defs>
      <circle cx="32" cy="32" r="30" fill={bg} stroke={`url(#${id}-rim)`} strokeWidth="3" />
      <circle cx="32" cy="32" r="25" fill="#FFFFFF" stroke={accent} strokeWidth="1.6" strokeOpacity="0.35" />
      <text
        x="33"
        y="43"
        fontFamily="Arial, sans-serif"
        fontSize="31"
        fontWeight="900"
        fill="rgba(15,23,42,0.14)"
        textAnchor="middle"
      >
        {letter}
      </text>
      <text
        x="32"
        y="41.5"
        fontFamily="Arial, sans-serif"
        fontSize="31"
        fontWeight="900"
        fill={accent}
        textAnchor="middle"
      >
        {letter}
      </text>
    </svg>
  );
}
