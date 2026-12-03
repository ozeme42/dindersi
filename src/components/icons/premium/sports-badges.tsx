import React, { useId } from 'react';
import { cn } from '@/lib/utils';

type BadgeProps = { className?: string };
const uidSafe = (raw: string) => raw.replace(/[^a-zA-Z0-9_-]/g, '');

function TeamCrest({
  leftColor,
  rightColor,
  leftLetter,
  rightLetter,
  leftText,
  rightText,
  rimColor = '#F59E0B',
  midLetter,
  className,
}: {
  leftColor: string;
  rightColor: string;
  leftLetter: string;
  rightLetter: string;
  leftText: string;
  rightText: string;
  rimColor?: string;
  midLetter?: string;
  className?: string;
}) {
  const id = uidSafe(useId());
  return (
    <svg viewBox="0 0 64 64" className={cn('w-full h-full', className)}>
      <defs>
        <clipPath id={`${id}-shield`}>
          <path d="M12 12 H52 V32 C52 46, 32 55, 32 55 C32 55, 12 46, 12 32 Z" />
        </clipPath>
        <linearGradient id={`${id}-rim`} x1="0%" y1="0%" x2="100%" y2="100%">
          <stop offset="0%" stopColor="#FEF08A" />
          <stop offset="50%" stopColor={rimColor} />
          <stop offset="100%" stopColor="#94A3B8" />
        </linearGradient>
        <linearGradient id={`${id}-shine`} x1="0%" y1="0%" x2="100%" y2="100%">
          <stop offset="0%" stopColor="rgba(255,255,255,0.45)" />
          <stop offset="55%" stopColor="rgba(255,255,255,0)" />
        </linearGradient>
      </defs>
      <circle cx="32" cy="32" r="30" fill="#F8FAFC" stroke="#CBD5E1" strokeWidth="1.5" />
      <g clipPath={`url(#${id}-shield)`}>
        <rect x="12" y="10" width="20" height="48" fill={leftColor} />
        <rect x="32" y="10" width="20" height="48" fill={rightColor} />
        {midLetter ? (
          <>
            <text x="20" y="37" fontFamily="Arial, sans-serif" fontSize="14" fontWeight="900" fill={leftText} textAnchor="middle">{leftLetter}</text>
            <text x="32" y="37" fontFamily="Arial, sans-serif" fontSize="14" fontWeight="900" fill={rightText} textAnchor="middle">{midLetter}</text>
            <text x="44" y="37" fontFamily="Arial, sans-serif" fontSize="14" fontWeight="900" fill={rightText} textAnchor="middle">{rightLetter}</text>
          </>
        ) : (
          <>
            <text x="22" y="38" fontFamily="Arial, sans-serif" fontSize="19" fontWeight="900" fill={leftText} textAnchor="middle">{leftLetter}</text>
            <text x="42" y="38" fontFamily="Arial, sans-serif" fontSize="19" fontWeight="900" fill={rightText} textAnchor="middle">{rightLetter}</text>
          </>
        )}
        <path d="M12 12 H52 V26 C40 22, 24 28, 12 22 Z" fill={`url(#${id}-shine)`} />
      </g>
      <path d="M12 12 H52 V32 C52 46, 32 55, 32 55 C32 55, 12 46, 12 32 Z" fill="none" stroke={`url(#${id}-rim)`} strokeWidth="3.2" strokeLinejoin="round" />
      {/* Şampiyonluk Yıldızları */}
      <circle cx="24" cy="9" r="2.2" fill="#FBBF24" stroke="#B45309" strokeWidth="0.6" />
      <circle cx="32" cy="7.5" r="2.6" fill="#FDE047" stroke="#B45309" strokeWidth="0.6" />
      <circle cx="40" cy="9" r="2.2" fill="#FBBF24" stroke="#B45309" strokeWidth="0.6" />
    </svg>
  );
}

export const PremiumFbBadge = ({ className }: BadgeProps) => (
  <TeamCrest
    leftColor="#002366"
    rightColor="#FACC15"
    leftLetter="F"
    rightLetter="B"
    leftText="#FACC15"
    rightText="#002366"
    className={className}
  />
);

export const PremiumGsBadge = ({ className }: BadgeProps) => (
  <TeamCrest
    leftColor="#B91C1C"
    rightColor="#FBBF24"
    leftLetter="G"
    rightLetter="S"
    leftText="#FFFFFF"
    rightText="#991B1B"
    className={className}
  />
);

export const PremiumBjkBadge = ({ className }: BadgeProps) => (
  <TeamCrest
    leftColor="#FFFFFF"
    rightColor="#0F172A"
    leftLetter="B"
    midLetter="J"
    rightLetter="K"
    leftText="#0F172A"
    rightText="#FFFFFF"
    rimColor="#64748B"
    className={className}
  />
);

export const PremiumKsBadge = ({ className }: BadgeProps) => {
  const id = uidSafe(useId());
  return (
    <div className={cn('relative w-full h-full flex items-center justify-center', className)}>
      <svg viewBox="0 0 64 64" className="w-full h-full">
        <defs>
          <linearGradient id={`${id}-green`} x1="0%" y1="0%" x2="100%" y2="100%">
            <stop offset="0%" stopColor="#22C55E" />
            <stop offset="55%" stopColor="#15803D" />
            <stop offset="100%" stopColor="#14532D" />
          </linearGradient>
          <linearGradient id={`${id}-rim`} x1="0%" y1="0%" x2="100%" y2="100%">
            <stop offset="0%" stopColor="#FFFFFF" />
            <stop offset="50%" stopColor="#86EFAC" />
            <stop offset="100%" stopColor="#16A34A" />
          </linearGradient>
          <linearGradient id={`${id}-shine`} x1="0%" y1="0%" x2="100%" y2="100%">
            <stop offset="0%" stopColor="rgba(255,255,255,0.28)" />
            <stop offset="55%" stopColor="rgba(255,255,255,0)" />
          </linearGradient>
          <clipPath id={`${id}-shield`}>
            <path d="M12 12 H52 V32 C52 46, 32 55, 32 55 C32 55, 12 46, 12 32 Z" />
          </clipPath>
        </defs>
        <circle cx="32" cy="32" r="30" fill="#F0FDF4" stroke="#16A34A" strokeWidth="1.8" />
        <g clipPath={`url(#${id}-shield)`}>
          <rect x="12" y="10" width="40" height="48" fill={`url(#${id}-green)`} />
          <path d="M12 12 H52 V24 C40 20, 24 26, 12 21 Z" fill={`url(#${id}-shine)`} />
        </g>
        <path d="M12 12 H52 V32 C52 46, 32 55, 32 55 C32 55, 12 46, 12 32 Z" fill="none" stroke={`url(#${id}-rim)`} strokeWidth="3.2" strokeLinejoin="round" />
        <circle cx="32" cy="7.5" r="2.6" fill="#22C55E" stroke="#FFFFFF" strokeWidth="0.9" />
      </svg>
      <img
        src="/images/konyaspor-eagle-white.svg"
        alt="Konyaspor Çift Başlı Kartal"
        className="absolute w-[56%] h-[56%] object-contain top-[22%] drop-shadow-[0_1px_2px_rgba(0,0,0,0.35)] pointer-events-none select-none"
      />
    </div>
  );
};

// Futbol Topu (Gerçekçi 3D Gölgeli Klasik Telstar Topu)
export const PremiumFootballBadge = ({ className }: BadgeProps) => {
  const id = uidSafe(useId());
  return (
    <svg viewBox="0 0 64 64" className={cn('w-full h-full', className)}>
      <defs>
        <radialGradient id={`${id}-bg`} cx="50%" cy="35%" r="70%">
          <stop offset="0%" stopColor="#ECFDF5" />
          <stop offset="100%" stopColor="#86EFAC" />
        </radialGradient>
        <radialGradient id={`${id}-ball`} cx="35%" cy="30%" r="70%">
          <stop offset="0%" stopColor="#FFFFFF" />
          <stop offset="65%" stopColor="#E2E8F0" />
          <stop offset="100%" stopColor="#94A3B8" />
        </radialGradient>
      </defs>
      <circle cx="32" cy="32" r="30" fill={`url(#${id}-bg)`} stroke="#16A34A" strokeWidth="2.2" />
      <ellipse cx="32" cy="51" rx="16" ry="3.5" fill="rgba(20,83,45,0.22)" />
      <circle cx="32" cy="31" r="18" fill={`url(#${id}-ball)`} stroke="#334155" strokeWidth="1.6" />
      {/* Beşgen ve Dikiş Çizgileri */}
      <polygon points="32,23 39,28 36,36 28,36 25,28" fill="#1E293B" />
      <path d="M32 23 V13 M39 28 L49 25 M36 36 L43 46 M28 36 L21 46 M25 28 L15 25" stroke="#334155" strokeWidth="1.5" strokeLinecap="round" />
      <polygon points="28,14 36,14 32,17" fill="#1E293B" />
      <polygon points="48,21 50,28 45,25" fill="#1E293B" />
      <polygon points="16,21 19,25 14,28" fill="#1E293B" />
      <circle cx="26" cy="21" r="3.5" fill="rgba(255,255,255,0.55)" />
    </svg>
  );
};

// Basketbol (Deri Dokulu Turuncu 3D Basketbol Topu)
export const PremiumBasketballBadge = ({ className }: BadgeProps) => {
  const id = uidSafe(useId());
  return (
    <svg viewBox="0 0 64 64" className={cn('w-full h-full', className)}>
      <defs>
        <radialGradient id={`${id}-bg`} cx="50%" cy="35%" r="70%">
          <stop offset="0%" stopColor="#FFF7ED" />
          <stop offset="100%" stopColor="#FED7AA" />
        </radialGradient>
        <radialGradient id={`${id}-bball`} cx="35%" cy="30%" r="70%">
          <stop offset="0%" stopColor="#FDBA74" />
          <stop offset="50%" stopColor="#EA580C" />
          <stop offset="100%" stopColor="#9A3412" />
        </radialGradient>
      </defs>
      <circle cx="32" cy="32" r="30" fill={`url(#${id}-bg)`} stroke="#EA580C" strokeWidth="2.2" />
      <ellipse cx="32" cy="52" rx="15" ry="3.2" fill="rgba(154,52,18,0.22)" />
      <circle cx="32" cy="31" r="18.5" fill={`url(#${id}-bball)`} stroke="#7C2D12" strokeWidth="1.8" />
      <line x1="13.5" y1="31" x2="50.5" y2="31" stroke="#431407" strokeWidth="1.8" />
      <line x1="32" y1="12.5" x2="32" y2="49.5" stroke="#431407" strokeWidth="1.8" />
      <path d="M19 17.5 C26 24, 26 38, 19 44.5" fill="none" stroke="#431407" strokeWidth="1.8" strokeLinecap="round" />
      <path d="M45 17.5 C38 24, 38 38, 45 44.5" fill="none" stroke="#431407" strokeWidth="1.8" strokeLinecap="round" />
      <ellipse cx="25" cy="21" rx="4.5" ry="2.5" transform="rotate(-30 25 21)" fill="rgba(255,255,255,0.4)" />
    </svg>
  );
};

// Voleybol (Mavi-Sarı-Beyaz 3D Profesyonel Top)
export const PremiumVolleyballBadge = ({ className }: BadgeProps) => {
  const id = uidSafe(useId());
  return (
    <svg viewBox="0 0 64 64" className={cn('w-full h-full', className)}>
      <defs>
        <clipPath id={`${id}-clip`}>
          <circle cx="32" cy="31" r="18" />
        </clipPath>
      </defs>
      <circle cx="32" cy="32" r="30" fill="#EFF6FF" stroke="#0284C7" strokeWidth="2.2" />
      <ellipse cx="32" cy="51.5" rx="15" ry="3" fill="rgba(2,132,199,0.2)" />
      <g clipPath={`url(#${id}-clip)`}>
        <circle cx="32" cy="31" r="18" fill="#FFFFFF" />
        <path d="M12 24 C24 18, 38 22, 52 34 L52 52 L12 52 Z" fill="#FACC15" />
        <path d="M14 14 C28 18, 36 28, 32 49 L10 49 Z" fill="#0284C7" />
        <path d="M32 13 C38 22, 37 36, 30 49" fill="none" stroke="#1E293B" strokeWidth="1.4" />
        <path d="M15 24 C26 20, 40 24, 49 35" fill="none" stroke="#1E293B" strokeWidth="1.4" />
        <circle cx="25" cy="21" r="5" fill="rgba(255,255,255,0.45)" />
      </g>
      <circle cx="32" cy="31" r="18" fill="none" stroke="#0F172A" strokeWidth="1.6" />
    </svg>
  );
};

// Okçuluk Hedefi (12'den İsabet Altın Oklu Hedef)
export const PremiumArcheryBadge = ({ className }: BadgeProps) => {
  const id = uidSafe(useId());
  return (
    <svg viewBox="0 0 64 64" className={cn('w-full h-full', className)}>
      <circle cx="32" cy="32" r="30" fill="#F8FAFC" stroke="#E11D48" strokeWidth="2.2" />
      <circle cx="30" cy="34" r="19" fill="#FFFFFF" stroke="#94A3B8" strokeWidth="1.5" />
      <circle cx="30" cy="34" r="14.5" fill="#0284C7" />
      <circle cx="30" cy="34" r="10" fill="#E11D48" />
      <circle cx="30" cy="34" r="5" fill="#FACC15" />
      {/* Saplanmış Altın Ok */}
      <line x1="30" y1="34" x2="50" y2="14" stroke="#78350F" strokeWidth="2.6" strokeLinecap="round" />
      <polygon points="46,18 52,12 54,15 48,20" fill="#E11D48" />
      <polygon points="46,18 52,12 49,10 44,16" fill="#FACC15" />
      <circle cx="30" cy="34" r="2.2" fill="#0F172A" />
    </svg>
  );
};

// Birincilik Madalyası (Kırmızı Kurdeleli 3D Kabartma Altın Madalya)
export const PremiumMedalBadge = ({ className }: BadgeProps) => {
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
      <circle cx="32" cy="32" r="30" fill="#FFFBEB" stroke="#F59E0B" strokeWidth="2.2" />
      {/* Kırmızı-Beyaz Şerit Kurdele */}
      <polygon points="20,9 29,9 32,27 25,27" fill="#E11D48" />
      <polygon points="44,9 35,9 32,27 39,27" fill="#BE123C" />
      <polygon points="23.5,9 26,9 29.5,27 27,27" fill="#FFFFFF" />
      <polygon points="40.5,9 38,9 34.5,27 37,27" fill="#FFFFFF" />
      {/* Altın Madalya */}
      <circle cx="32" cy="39" r="15" fill={`url(#${id}-gold)`} stroke="#92400E" strokeWidth="1.6" />
      <circle cx="32" cy="39" r="11.5" fill="#FEF3C7" stroke="#D97706" strokeWidth="1.4" />
      <text x="32" y="44" fontFamily="Arial, sans-serif" fontSize="15" fontWeight="900" fill="#B45309" textAnchor="middle">1</text>
    </svg>
  );
};

// Süper Kupa (Altın Kupa & Mermer Kaide)
export const PremiumTrophyBadge = ({ className }: BadgeProps) => {
  const id = uidSafe(useId());
  return (
    <svg viewBox="0 0 64 64" className={cn('w-full h-full', className)}>
      <defs>
        <linearGradient id={`${id}-cup`} x1="0%" y1="0%" x2="100%" y2="0%">
          <stop offset="0%" stopColor="#D97706" />
          <stop offset="40%" stopColor="#FEF08A" />
          <stop offset="70%" stopColor="#F59E0B" />
          <stop offset="100%" stopColor="#92400E" />
        </linearGradient>
      </defs>
      <circle cx="32" cy="32" r="30" fill="#FEFCE8" stroke="#EAB308" strokeWidth="2.2" />
      {/* Kulplar */}
      <path d="M20 18 C12 18, 12 31, 22 32" fill="none" stroke="#D97706" strokeWidth="3.2" strokeLinecap="round" />
      <path d="M44 18 C52 18, 52 31, 42 32" fill="none" stroke="#D97706" strokeWidth="3.2" strokeLinecap="round" />
      {/* Kupa Gövdesi */}
      <path d="M19 14 H45 V25 C45 34, 39 39, 32 39 C25 39, 19 34, 19 25 Z" fill={`url(#${id}-cup)`} stroke="#92400E" strokeWidth="1.4" />
      {/* Ayak & Ahşap Kaide */}
      <rect x="29" y="39" width="6" height="8" fill={`url(#${id}-cup)`} />
      <rect x="21" y="47" width="22" height="6" rx="1.5" fill="#78350F" />
      <rect x="25" y="48.5" width="14" height="3" rx="0.8" fill="#FDE047" />
      <polygon points="32,20 33.8,24 38,24.4 34.8,27.2 35.8,31.2 32,29 28.2,31.2 29.2,27.2 26,24.4 30.2,24" fill="#FFFFFF" opacity="0.85" />
    </svg>
  );
};

// Rüzgar Koşucu (Kanatlı Spor Ayakkabı)
export const PremiumRunnerBadge = ({ className }: BadgeProps) => {
  const id = uidSafe(useId());
  return (
    <svg viewBox="0 0 64 64" className={cn('w-full h-full', className)}>
      <circle cx="32" cy="32" r="30" fill="#F0F9FF" stroke="#0EA5E9" strokeWidth="2.2" />
      {/* Altın Hız Kanadı */}
      <path d="M12 26 H28 L23 32 H10 Z M15 32 H30 L26 37 H13 Z" fill="#FBBF24" stroke="#B45309" strokeWidth="0.9" />
      {/* Spor Ayakkabı */}
      <path d="M22 36 L27 23 L35 28 C40 31, 49 32, 52 38 C53 41, 50 43, 47 43 H20 C18 43, 18 39, 22 36 Z" fill="#0284C7" stroke="#0369A1" strokeWidth="1.4" />
      <rect x="19" y="41" width="32" height="4" rx="2" fill="#FFFFFF" stroke="#0369A1" strokeWidth="1" />
      <path d="M31 28 L35 26 M34 31 L38 29" stroke="#FFFFFF" strokeWidth="1.8" strokeLinecap="round" />
    </svg>
  );
};
