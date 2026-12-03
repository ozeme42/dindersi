import React, { useId } from 'react';
import { cn } from '@/lib/utils';

type BadgeProps = { className?: string };

const uidSafe = (raw: string) => raw.replace(/[^a-zA-Z0-9_-]/g, '');

// 1. Kabe-i Muazzama (3D İzometrik, Altın Kuşak & Haremi Şerif Avlusu)
export const PremiumKabeBadge = ({ className }: BadgeProps) => {
  const id = uidSafe(useId());
  return (
    <svg viewBox="0 0 64 64" className={cn('w-full h-full', className)}>
      <defs>
        <radialGradient id={`${id}-bg`} cx="50%" cy="35%" r="65%">
          <stop offset="0%" stopColor="#FFFBEB" />
          <stop offset="65%" stopColor="#FEF3C7" />
          <stop offset="100%" stopColor="#FDE68A" />
        </radialGradient>
        <linearGradient id={`${id}-gold`} x1="0%" y1="0%" x2="100%" y2="100%">
          <stop offset="0%" stopColor="#FEF08A" />
          <stop offset="45%" stopColor="#F59E0B" />
          <stop offset="100%" stopColor="#B45309" />
        </linearGradient>
        <linearGradient id={`${id}-left`} x1="0%" y1="0%" x2="100%" y2="100%">
          <stop offset="0%" stopColor="#334155" />
          <stop offset="100%" stopColor="#0F172A" />
        </linearGradient>
        <linearGradient id={`${id}-right`} x1="0%" y1="0%" x2="100%" y2="100%">
          <stop offset="0%" stopColor="#1E293B" />
          <stop offset="100%" stopColor="#020617" />
        </linearGradient>
      </defs>
      {/* Parlak Madalyon Zemini */}
      <circle cx="32" cy="32" r="30" fill={`url(#${id}-bg)`} stroke={`url(#${id}-gold)`} strokeWidth="2.5" />
      {/* Mermer Avlu Zemin Gölgesi */}
      <ellipse cx="32" cy="49" rx="20" ry="6" fill="#FFFFFF" stroke="#E2E8F0" strokeWidth="1.2" />
      <ellipse cx="32" cy="48.5" rx="14" ry="3.8" fill="rgba(180,83,9,0.12)" />
      {/* Hatim Yarım Dairesi */}
      <path d="M14 45 C14 51, 24 53, 30 51" fill="none" stroke="#CBD5E1" strokeWidth="2.4" strokeLinecap="round" />
      {/* Üst Çatı Yüzeyi */}
      <polygon points="32,12 50,20 32,28 14,20" fill="#475569" stroke="#1E293B" strokeWidth="0.8" />
      <polygon points="32,13.5 46.5,20 32,26.5 17.5,20" fill="#1E293B" />
      {/* Sol Yüzey (Kisve) */}
      <polygon points="14,20 32,28 32,48 14,40" fill={`url(#${id}-left)`} />
      {/* Sağ Yüzey (Kisve) */}
      <polygon points="32,28 50,20 50,40 32,48" fill={`url(#${id}-right)`} />
      {/* Altın Hizam Kuşağı */}
      <polygon points="14,25 32,33 32,37 14,29" fill={`url(#${id}-gold)`} />
      <polygon points="32,33 50,25 50,29 32,37" fill={`url(#${id}-gold)`} />
      {/* Kabe Kapısı (Bab-ı Kabe) */}
      <rect x="37" y="34.5" width="6" height="9.5" rx="0.8" transform="skewY(-23) translate(0, 17.5)" fill={`url(#${id}-gold)`} stroke="#FEF9C3" strokeWidth="0.5" />
      {/* Altın Süsleme Madalyonları */}
      <circle cx="20" cy="34" r="1.2" fill="#FDE047" />
      <circle cx="26" cy="37" r="1.2" fill="#FDE047" />
      {/* Üst Işıltı Yıldızı */}
      <path d="M32 4.5 L33.2 7.5 L36.2 8.7 L33.2 9.9 L32 12.9 L30.8 9.9 L27.8 8.7 L30.8 7.5 Z" fill="#F59E0B" />
    </svg>
  );
};

// 2. Gönül Camisi (Sultanahmet / Selimiye Stili Turkuaz Kubbeli 3D)
export const PremiumCamiBadge = ({ className }: BadgeProps) => {
  const id = uidSafe(useId());
  return (
    <svg viewBox="0 0 64 64" className={cn('w-full h-full', className)}>
      <defs>
        <linearGradient id={`${id}-sky`} x1="0%" y1="0%" x2="0%" y2="100%">
          <stop offset="0%" stopColor="#E0F2FE" />
          <stop offset="100%" stopColor="#BAE6FD" />
        </linearGradient>
        <linearGradient id={`${id}-dome`} x1="0%" y1="0%" x2="100%" y2="100%">
          <stop offset="0%" stopColor="#2DD4BF" />
          <stop offset="60%" stopColor="#0D9488" />
          <stop offset="100%" stopColor="#115E59" />
        </linearGradient>
        <linearGradient id={`${id}-stone`} x1="0%" y1="0%" x2="0%" y2="100%">
          <stop offset="0%" stopColor="#FFFFFF" />
          <stop offset="100%" stopColor="#E2E8F0" />
        </linearGradient>
        <linearGradient id={`${id}-gold`} x1="0%" y1="0%" x2="100%" y2="100%">
          <stop offset="0%" stopColor="#FEF08A" />
          <stop offset="100%" stopColor="#D97706" />
        </linearGradient>
      </defs>
      <circle cx="32" cy="32" r="30" fill={`url(#${id}-sky)`} stroke="#0D9488" strokeWidth="2.2" />
      {/* Sol & Sağ İnce Minareler */}
      <rect x="12" y="19" width="4" height="30" rx="1" fill={`url(#${id}-stone)`} stroke="#94A3B8" strokeWidth="0.7" />
      <rect x="11" y="27" width="6" height="2" rx="0.8" fill="#0F766E" />
      <polygon points="12,19 14,11 16,19" fill={`url(#${id}-dome)`} />
      <line x1="14" y1="8.5" x2="14" y2="11.5" stroke="#D97706" strokeWidth="1.2" />

      <rect x="48" y="19" width="4" height="30" rx="1" fill={`url(#${id}-stone)`} stroke="#94A3B8" strokeWidth="0.7" />
      <rect x="47" y="27" width="6" height="2" rx="0.8" fill="#0F766E" />
      <polygon points="48,19 50,11 52,19" fill={`url(#${id}-dome)`} />
      <line x1="50" y1="8.5" x2="50" y2="11.5" stroke="#D97706" strokeWidth="1.2" />

      {/* Yan Kubbeler */}
      <path d="M18 35 A6 6 0 0 1 28 35 Z" fill={`url(#${id}-dome)`} />
      <path d="M36 35 A6 6 0 0 1 46 35 Z" fill={`url(#${id}-dome)`} />
      {/* Ana Merkezi Kubbe */}
      <path d="M20 33 C20 20, 44 20, 44 33 Z" fill={`url(#${id}-dome)`} stroke="#0F766E" strokeWidth="0.8" />
      <path d="M24 29 C25 23, 30 22, 32 22" fill="none" stroke="rgba(255,255,255,0.45)" strokeWidth="2" strokeLinecap="round" />
      {/* Alem (Altın Hilal) */}
      <line x1="32" y1="14" x2="32" y2="21" stroke={`url(#${id}-gold)`} strokeWidth="1.6" strokeLinecap="round" />
      <circle cx="32" cy="13" r="2.2" fill={`url(#${id}-gold)`} />

      {/* Ana Gövde ve Kemerler */}
      <rect x="17" y="33" width="30" height="16" rx="1.5" fill={`url(#${id}-stone)`} stroke="#CBD5E1" strokeWidth="0.9" />
      <path d="M28 49 V40 A4 4 0 0 1 36 40 V49 Z" fill="#0F766E" />
      <path d="M20.5 49 V42 A2.2 2.2 0 0 1 24.9 42 V49 Z" fill="#38BDF8" opacity="0.65" />
      <path d="M39.1 49 V42 A2.2 2.2 0 0 1 43.5 42 V49 Z" fill="#38BDF8" opacity="0.65" />
      {/* Merdiven / Avlu Zemini */}
      <rect x="9" y="48.5" width="46" height="3.5" rx="1.5" fill="#94A3B8" opacity="0.35" />
    </svg>
  );
};

// 3. Altın İslam Hilali (3D Sculpted Gold Crescent & Star on Emerald Pearl)
export const PremiumHilalBadge = ({ className }: BadgeProps) => {
  const id = uidSafe(useId());
  return (
    <svg viewBox="0 0 64 64" className={cn('w-full h-full', className)}>
      <defs>
        <radialGradient id={`${id}-bg`} cx="35%" cy="30%" r="70%">
          <stop offset="0%" stopColor="#ECFDF5" />
          <stop offset="60%" stopColor="#A7F3D0" />
          <stop offset="100%" stopColor="#10B981" />
        </radialGradient>
        <linearGradient id={`${id}-gold`} x1="0%" y1="0%" x2="100%" y2="100%">
          <stop offset="0%" stopColor="#FEF9C3" />
          <stop offset="45%" stopColor="#FBBF24" />
          <stop offset="100%" stopColor="#B45309" />
        </linearGradient>
      </defs>
      <circle cx="32" cy="32" r="30" fill={`url(#${id}-bg)`} stroke="#059669" strokeWidth="2.2" />
      <circle cx="32" cy="32" r="24" fill="rgba(255,255,255,0.45)" />
      {/* 3D Altın Hilal */}
      <path
        d="M36 14 A17 17 0 1 0 49 41 A13.5 13.5 0 1 1 36 14 Z"
        fill={`url(#${id}-gold)`}
        stroke="#92400E"
        strokeWidth="1.2"
        strokeLinejoin="round"
      />
      <path d="M22 25 C20 30, 20 36, 23 41" fill="none" stroke="rgba(255,255,255,0.65)" strokeWidth="1.8" strokeLinecap="round" />
      {/* Altın Yıldız */}
      <polygon
        points="42,20 44.2,25.2 49.8,25.7 45.5,29.3 46.8,34.8 42,31.9 37.2,34.8 38.5,29.3 34.2,25.7 39.8,25.2"
        fill={`url(#${id}-gold)`}
        stroke="#92400E"
        strokeWidth="1"
        strokeLinejoin="round"
      />
    </svg>
  );
};

// 4. Zikir Tesbihi (Gerçekçi Parlak Yeşim Boncuklar & Altın İmame)
export const PremiumTesbihBadge = ({ className }: BadgeProps) => {
  const id = uidSafe(useId());
  const beads: [number, number][] = [
    [32, 13], [39.5, 14.5], [45.5, 19], [49, 26], [49, 34],
    [45.5, 41], [39.5, 45.5], [24.5, 45.5], [18.5, 41], [15, 34],
    [15, 26], [18.5, 19], [24.5, 14.5],
  ];
  return (
    <svg viewBox="0 0 64 64" className={cn('w-full h-full', className)}>
      <defs>
        <radialGradient id={`${id}-bg`} cx="50%" cy="30%" r="70%">
          <stop offset="0%" stopColor="#FFFFFF" />
          <stop offset="100%" stopColor="#D1FAE5" />
        </radialGradient>
        <radialGradient id={`${id}-jade`} cx="35%" cy="30%" r="65%">
          <stop offset="0%" stopColor="#6EE7B7" />
          <stop offset="55%" stopColor="#059669" />
          <stop offset="100%" stopColor="#064E3B" />
        </radialGradient>
        <linearGradient id={`${id}-gold`} x1="0%" y1="0%" x2="100%" y2="100%">
          <stop offset="0%" stopColor="#FEF08A" />
          <stop offset="100%" stopColor="#D97706" />
        </linearGradient>
      </defs>
      <circle cx="32" cy="32" r="30" fill={`url(#${id}-bg)`} stroke="#10B981" strokeWidth="2.2" />
      {/* İpek İp */}
      <ellipse cx="32" cy="30" rx="17" ry="17" fill="none" stroke="#A7F3D0" strokeWidth="2" />
      {/* Parlak Zümrüt Boncuklar */}
      {beads.map(([cx, cy], idx) => (
        <g key={idx}>
          <circle cx={cx} cy={cy} r="3.9" fill={`url(#${id}-jade)`} stroke="#065F46" strokeWidth="0.6" />
          <circle cx={cx - 1.2} cy={cy - 1.2} r="1.1" fill="rgba(255,255,255,0.7)" />
        </g>
      ))}
      {/* Altın İmame & Püskül */}
      <path d="M29 45 H35 L33.5 52 H30.5 Z" fill={`url(#${id}-gold)`} stroke="#92400E" strokeWidth="0.7" />
      <circle cx="32" cy="45" r="3.2" fill={`url(#${id}-gold)`} stroke="#92400E" strokeWidth="0.7" />
      <path d="M30.5 52 L28 58 M32 52 V59 M33.5 52 L36 58" stroke="#D97706" strokeWidth="1.4" strokeLinecap="round" />
    </svg>
  );
};

// 5. Kur'an Nuru (Ahşap Rahle Üzerinde Yaldızlı Açık Mushaf)
export const PremiumQuranBadge = ({ className }: BadgeProps) => {
  const id = uidSafe(useId());
  return (
    <svg viewBox="0 0 64 64" className={cn('w-full h-full', className)}>
      <defs>
        <radialGradient id={`${id}-bg`} cx="50%" cy="25%" r="75%">
          <stop offset="0%" stopColor="#FEFCE8" />
          <stop offset="60%" stopColor="#DCFCE7" />
          <stop offset="100%" stopColor="#A7F3D0" />
        </radialGradient>
        <linearGradient id={`${id}-wood`} x1="0%" y1="0%" x2="100%" y2="100%">
          <stop offset="0%" stopColor="#B45309" />
          <stop offset="100%" stopColor="#78350F" />
        </linearGradient>
        <linearGradient id={`${id}-gold`} x1="0%" y1="0%" x2="100%" y2="100%">
          <stop offset="0%" stopColor="#FDE047" />
          <stop offset="100%" stopColor="#D97706" />
        </linearGradient>
      </defs>
      <circle cx="32" cy="32" r="30" fill={`url(#${id}-bg)`} stroke="#059669" strokeWidth="2.2" />
      {/* Nur Işınları */}
      <path d="M32 7 L34.5 12 L39.5 14 L34.5 16 L32 21 L29.5 16 L24.5 14 L29.5 12 Z" fill={`url(#${id}-gold)`} />
      <line x1="20" y1="12" x2="23" y2="16" stroke="#F59E0B" strokeWidth="1.6" strokeLinecap="round" />
      <line x1="44" y1="12" x2="41" y2="16" stroke="#F59E0B" strokeWidth="1.6" strokeLinecap="round" />
      {/* Ahşap Rahle Ayakları */}
      <polygon points="18,48 25,39 32,46 25,52" fill={`url(#${id}-wood)`} />
      <polygon points="46,48 39,39 32,46 39,52" fill={`url(#${id}-wood)`} />
      {/* Yeşil Kadife Kapak */}
      <polygon points="10,27 32,33 54,27 52,40 32,45 12,40" fill="#065F46" stroke="#064E3B" strokeWidth="1" />
      {/* Krem Parşömen Sayfalar */}
      <path d="M13 24 C20 21, 27 23, 32 28 V42 C26 37, 19 36, 13 38 Z" fill="#FFFBEB" stroke={`url(#${id}-gold)`} strokeWidth="1.4" />
      <path d="M51 24 C44 21, 37 23, 32 28 V42 C38 37, 45 36, 51 38 Z" fill="#FEF3C7" stroke={`url(#${id}-gold)`} strokeWidth="1.4" />
      {/* Sayfa Satırları */}
      <path d="M17 28 L27 30 M17 32 L27 34 M17 36 L26 37.5" stroke="#059669" strokeWidth="1.3" strokeLinecap="round" />
      <path d="M47 28 L37 30 M47 32 L37 34 M47 36 L38 37.5" stroke="#059669" strokeWidth="1.3" strokeLinecap="round" />
      {/* Altın Ayraç */}
      <path d="M32 42 V50 L30.2 48.5 L28.5 50 V42 Z" fill="#E11D48" />
    </svg>
  );
};

// 6. Ramazan Feneri (Pirinç & Vitray Camlı Işıklı Osmanlı Fanusu)
export const PremiumFanusBadge = ({ className }: BadgeProps) => {
  const id = uidSafe(useId());
  return (
    <svg viewBox="0 0 64 64" className={cn('w-full h-full', className)}>
      <defs>
        <radialGradient id={`${id}-bg`} cx="50%" cy="45%" r="65%">
          <stop offset="0%" stopColor="#FFFBEB" />
          <stop offset="65%" stopColor="#FFEDD5" />
          <stop offset="100%" stopColor="#FED7AA" />
        </radialGradient>
        <linearGradient id={`${id}-brass`} x1="0%" y1="0%" x2="100%" y2="0%">
          <stop offset="0%" stopColor="#B45309" />
          <stop offset="45%" stopColor="#FDE047" />
          <stop offset="100%" stopColor="#92400E" />
        </linearGradient>
        <radialGradient id={`${id}-glow`} cx="50%" cy="50%" r="50%">
          <stop offset="0%" stopColor="#FFFFFF" />
          <stop offset="50%" stopColor="#FDE047" />
          <stop offset="100%" stopColor="#F97316" />
        </radialGradient>
      </defs>
      <circle cx="32" cy="32" r="30" fill={`url(#${id}-bg)`} stroke="#EA580C" strokeWidth="2.2" />
      <circle cx="32" cy="34" r="19" fill="rgba(251,191,36,0.3)" />
      {/* Asma Halkası */}
      <circle cx="32" cy="9" r="3" fill="none" stroke={`url(#${id}-brass)`} strokeWidth="2" />
      {/* Fener Kubbesi */}
      <path d="M22 21 C23 14, 41 14, 42 21 Z" fill={`url(#${id}-brass)`} />
      <rect x="20" y="20.5" width="24" height="3" rx="1.2" fill="#78350F" />
      {/* Vitray Cam Gövde */}
      <polygon points="21,23.5 43,23.5 46,35 41,47 23,47 18,35" fill={`url(#${id}-glow)`} stroke={`url(#${id}-brass)`} strokeWidth="2" />
      {/* Pirinç Kafes Çubukları */}
      <line x1="27" y1="23.5" x2="27" y2="47" stroke="#92400E" strokeWidth="1.3" />
      <line x1="37" y1="23.5" x2="37" y2="47" stroke="#92400E" strokeWidth="1.3" />
      {/* İç Alev */}
      <path d="M32 28 C35 32, 35 37, 32 39 C29 37, 29 32, 32 28 Z" fill="#FFFFFF" />
      {/* Taban Kaidesi */}
      <rect x="21" y="47" width="22" height="3.2" rx="1.2" fill={`url(#${id}-brass)`} />
      <polygon points="23,50.2 41,50.2 43,54 21,54" fill="#78350F" />
    </svg>
  );
};

// 7. Selçuklu Yıldızı (8 Köşeli İznik Turkuaz & Altın Çini Madalyon)
export const PremiumSeljukBadge = ({ className }: BadgeProps) => {
  const id = uidSafe(useId());
  return (
    <svg viewBox="0 0 64 64" className={cn('w-full h-full', className)}>
      <defs>
        <radialGradient id={`${id}-bg`} cx="50%" cy="35%" r="70%">
          <stop offset="0%" stopColor="#FFFFFF" />
          <stop offset="100%" stopColor="#CCFBF1" />
        </radialGradient>
        <linearGradient id={`${id}-turq`} x1="0%" y1="0%" x2="100%" y2="100%">
          <stop offset="0%" stopColor="#2DD4BF" />
          <stop offset="100%" stopColor="#0F766E" />
        </linearGradient>
        <linearGradient id={`${id}-cobalt`} x1="0%" y1="0%" x2="100%" y2="100%">
          <stop offset="0%" stopColor="#38BDF8" />
          <stop offset="100%" stopColor="#1D4ED8" />
        </linearGradient>
        <linearGradient id={`${id}-gold`} x1="0%" y1="0%" x2="100%" y2="100%">
          <stop offset="0%" stopColor="#FEF08A" />
          <stop offset="100%" stopColor="#D97706" />
        </linearGradient>
      </defs>
      <circle cx="32" cy="32" r="30" fill={`url(#${id}-bg)`} stroke="#0D9488" strokeWidth="2.2" />
      <rect x="15" y="15" width="34" height="34" rx="3" fill={`url(#${id}-cobalt)`} stroke={`url(#${id}-gold)`} strokeWidth="2" />
      <rect
        x="15"
        y="15"
        width="34"
        height="34"
        rx="3"
        transform="rotate(45 32 32)"
        fill={`url(#${id}-turq)`}
        stroke={`url(#${id}-gold)`}
        strokeWidth="2"
      />
      <circle cx="32" cy="32" r="10.5" fill="#FFFBEB" stroke={`url(#${id}-gold)`} strokeWidth="2" />
      <circle cx="32" cy="32" r="5" fill={`url(#${id}-cobalt)`} />
      <circle cx="30.5" cy="30.5" r="1.5" fill="rgba(255,255,255,0.75)" />
    </svg>
  );
};

// 8. İlim Meşalesi (Güneş & Altın Bilgi Kandili)
export const PremiumKandilBadge = ({ className }: BadgeProps) => {
  const id = uidSafe(useId());
  return (
    <svg viewBox="0 0 64 64" className={cn('w-full h-full', className)}>
      <defs>
        <radialGradient id={`${id}-bg`} cx="50%" cy="35%" r="70%">
          <stop offset="0%" stopColor="#FFFBEB" />
          <stop offset="100%" stopColor="#FDE68A" />
        </radialGradient>
        <linearGradient id={`${id}-torch`} x1="0%" y1="0%" x2="100%" y2="100%">
          <stop offset="0%" stopColor="#FDE047" />
          <stop offset="100%" stopColor="#B45309" />
        </linearGradient>
      </defs>
      <circle cx="32" cy="32" r="30" fill={`url(#${id}-bg)`} stroke="#F59E0B" strokeWidth="2.2" />
      {/* Alev */}
      <path d="M32 10 C39 17, 42 24, 38 30 C35.5 33.5, 28.5 33.5, 26 30 C22 24, 25 17, 32 10 Z" fill="#F97316" />
      <path d="M32 15 C36 20, 37 25, 34.5 29 C33 31, 31 31, 29.5 29 C27 25, 28 20, 32 15 Z" fill="#FDE047" />
      <path d="M32 20 C34 23, 34 26, 32 28 C30 26, 30 23, 32 20 Z" fill="#FFFFFF" />
      {/* Altın Meşale Çanağı ve Sapı */}
      <polygon points="22,31 42,31 38,38 26,38" fill={`url(#${id}-torch)`} stroke="#78350F" strokeWidth="1" />
      <rect x="29" y="38" width="6" height="16" rx="2.5" fill={`url(#${id}-torch)`} stroke="#78350F" strokeWidth="1" />
      <rect x="26" y="42" width="12" height="2.5" rx="1" fill="#FDE047" />
    </svg>
  );
};

// 9. Zeytin Dalı / Barış (3D Botanik Zeytin Dalı & Altın Kurdele)
export const PremiumOliveBadge = ({ className }: BadgeProps) => {
  const id = uidSafe(useId());
  return (
    <svg viewBox="0 0 64 64" className={cn('w-full h-full', className)}>
      <defs>
        <radialGradient id={`${id}-bg`} cx="50%" cy="35%" r="70%">
          <stop offset="0%" stopColor="#FFFFFF" />
          <stop offset="100%" stopColor="#DCFCE7" />
        </radialGradient>
      </defs>
      <circle cx="32" cy="32" r="30" fill={`url(#${id}-bg)`} stroke="#22C55E" strokeWidth="2.2" />
      {/* Ahşap Dal */}
      <path d="M16 47 C26 40, 37 29, 48 16" fill="none" stroke="#854D0E" strokeWidth="3" strokeLinecap="round" />
      {/* Yapraklar */}
      <path d="M26 39 C17 34, 16 25, 24 23 C29 28, 30 35, 26 39 Z" fill="#16A34A" stroke="#14532D" strokeWidth="0.8" />
      <path d="M34 31 C28 24, 29 15, 37 14 C41 20, 39 27, 34 31 Z" fill="#22C55E" stroke="#14532D" strokeWidth="0.8" />
      <path d="M32 34 C40 31, 47 34, 48 41 C40 43, 35 39, 32 34 Z" fill="#15803D" stroke="#14532D" strokeWidth="0.8" />
      <path d="M43 22 C45 14, 51 12, 53 16 C51 22, 47 24, 43 22 Z" fill="#4ADE80" stroke="#14532D" strokeWidth="0.8" />
      {/* Parlak Zeytinler */}
      <ellipse cx="26" cy="43" rx="4" ry="5" transform="rotate(-25 26 43)" fill="#1E293B" />
      <ellipse cx="25" cy="41.5" rx="1.2" ry="1.8" transform="rotate(-25 25 41.5)" fill="rgba(255,255,255,0.55)" />
      <ellipse cx="41" cy="27" rx="3.8" ry="4.8" transform="rotate(20 41 27)" fill="#3F6212" />
      <ellipse cx="40" cy="25.5" rx="1" ry="1.6" transform="rotate(20 40 25.5)" fill="rgba(255,255,255,0.55)" />
    </svg>
  );
};

// 10. Güzel Ahlak (Yakut Kalp & Zümrüt Çelenk Mücevheri)
export const PremiumAhlakBadge = ({ className }: BadgeProps) => {
  const id = uidSafe(useId());
  return (
    <svg viewBox="0 0 64 64" className={cn('w-full h-full', className)}>
      <defs>
        <radialGradient id={`${id}-bg`} cx="50%" cy="35%" r="70%">
          <stop offset="0%" stopColor="#FFF1F2" />
          <stop offset="100%" stopColor="#FECDD3" />
        </radialGradient>
        <linearGradient id={`${id}-ruby`} x1="0%" y1="0%" x2="100%" y2="100%">
          <stop offset="0%" stopColor="#FB7185" />
          <stop offset="50%" stopColor="#E11D48" />
          <stop offset="100%" stopColor="#881337" />
        </linearGradient>
      </defs>
      <circle cx="32" cy="32" r="30" fill={`url(#${id}-bg)`} stroke="#F43F5E" strokeWidth="2.2" />
      {/* Altın Defne Yayları */}
      <path d="M16 38 C13 26, 20 16, 26 14" fill="none" stroke="#D97706" strokeWidth="2.6" strokeLinecap="round" />
      <path d="M48 38 C51 26, 44 16, 38 14" fill="none" stroke="#D97706" strokeWidth="2.6" strokeLinecap="round" />
      {/* 3D Kalp Mücevher */}
      <path
        d="M32 49 C32 49, 16 39, 16 27.5 C16 22, 20.5 18, 25.5 18 C28.8 18, 30.8 19.8, 32 22 C33.2 19.8, 35.2 18, 38.5 18 C43.5 18, 48 22, 48 27.5 C48 39, 32 49, 32 49 Z"
        fill={`url(#${id}-ruby)`}
        stroke="#FDE047"
        strokeWidth="1.8"
      />
      <path d="M22 25 C22 22.5, 24.5 21, 26.5 21.5" fill="none" stroke="rgba(255,255,255,0.7)" strokeWidth="2" strokeLinecap="round" />
      {/* Merkez Altın Yıldız */}
      <polygon points="32,26 33.8,30.2 38.2,30.7 34.9,33.6 35.8,38 32,35.6 28.2,38 29.1,33.6 25.8,30.7 30.2,30.2" fill="#FEF08A" />
    </svg>
  );
};
