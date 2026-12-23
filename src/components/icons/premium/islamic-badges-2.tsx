import React, { useId } from 'react';
import { cn } from '@/lib/utils';

type BadgeProps = { className?: string };
const uidSafe = (raw: string) => raw.replace(/[^a-zA-Z0-9_-]/g, '');

// 6. Ramazan Feneri — Gerçekçi Pirinç & Vitray Osmanlı Fanusu (Gece Işıltısı)
export const PremiumFanusBadge = ({ className }: BadgeProps) => {
  const id = uidSafe(useId());
  return (
    <svg viewBox="0 0 64 64" className={cn('w-full h-full', className)}>
      <defs>
        <radialGradient id={`${id}-bg`} cx="50%" cy="45%" r="80%">
          <stop offset="0%" stopColor="#3B2F6B" />
          <stop offset="48%" stopColor="#1E1B4B" />
          <stop offset="100%" stopColor="#06091C" />
        </radialGradient>
        <radialGradient id={`${id}-halo`} cx="50%" cy="50%" r="50%">
          <stop offset="0%" stopColor="#FDE68A" stopOpacity="0.55" />
          <stop offset="45%" stopColor="#FB923C" stopOpacity="0.28" />
          <stop offset="100%" stopColor="#FB923C" stopOpacity="0" />
        </radialGradient>
        <linearGradient id={`${id}-brass`} x1="0%" y1="0%" x2="100%" y2="0%">
          <stop offset="0%" stopColor="#7A4604" />
          <stop offset="22%" stopColor="#D9950E" />
          <stop offset="46%" stopColor="#FFF3B0" />
          <stop offset="72%" stopColor="#E0A21A" />
          <stop offset="100%" stopColor="#6B3D03" />
        </linearGradient>
        <radialGradient id={`${id}-glass`} cx="50%" cy="58%" r="58%">
          <stop offset="0%" stopColor="#FFFFFF" />
          <stop offset="28%" stopColor="#FFF3B0" />
          <stop offset="58%" stopColor="#FBBF24" />
          <stop offset="84%" stopColor="#EA7B0C" />
          <stop offset="100%" stopColor="#9A3D06" />
        </radialGradient>
        <radialGradient id={`${id}-flame`} cx="50%" cy="68%" r="55%">
          <stop offset="0%" stopColor="#FFFFFF" />
          <stop offset="45%" stopColor="#FEF08A" />
          <stop offset="100%" stopColor="#F97316" stopOpacity="0.25" />
        </radialGradient>
        <filter id={`${id}-glow`} x="-50%" y="-50%" width="200%" height="200%">
          <feGaussianBlur stdDeviation="2" result="b" />
          <feMerge>
            <feMergeNode in="b" />
            <feMergeNode in="SourceGraphic" />
          </feMerge>
        </filter>
        <filter id={`${id}-soft`} x="-40%" y="-40%" width="180%" height="180%">
          <feGaussianBlur stdDeviation="1.6" />
        </filter>
      </defs>
      <circle cx="32" cy="32" r="30" fill={`url(#${id}-bg)`} stroke="#D9950E" strokeWidth="2.2" />
      {/* Gece yıldızları & sıcak bokeh */}
      <g fill="#FFF7CC">
        <circle cx="12" cy="14" r="0.9" opacity="0.9" />
        <circle cx="50" cy="12" r="1.1" opacity="0.85" />
        <circle cx="53" cy="24" r="0.7" opacity="0.7" />
        <circle cx="10" cy="31" r="0.8" opacity="0.65" />
        <circle cx="49" cy="49" r="1.4" opacity="0.4" fill="#FBBF24" />
        <circle cx="13" cy="48" r="1.1" opacity="0.35" fill="#FB923C" />
        <path d="M45 7.5 L45.7 9.3 L47.5 10 L45.7 10.7 L45 12.5 L44.3 10.7 L42.5 10 L44.3 9.3 Z" opacity="0.9" />
      </g>
      {/* Fener ışık halesi */}
      <circle cx="32" cy="34" r="27" fill={`url(#${id}-halo)`} />
      {/* Asma halkası */}
      <circle cx="32" cy="8.2" r="2.7" fill="none" stroke={`url(#${id}-brass)`} strokeWidth="1.8" />
      <path d="M32 10.9 V13.4" stroke="#C98A0B" strokeWidth="1.6" />
      {/* Tepe külahı & tepelik */}
      <path d="M27.5 18.6 C27.8 15.2, 30 13.6, 32 12.6 C34 13.6, 36.2 15.2, 36.5 18.6 Z" fill={`url(#${id}-brass)`} stroke="#5B3302" strokeWidth="0.5" />
      <circle cx="32" cy="12.2" r="1.5" fill={`url(#${id}-brass)`} stroke="#5B3302" strokeWidth="0.4" />
      {/* Pirinç saçak */}
      <path d="M20.5 21.4 C21 18.4, 43 18.4, 43.5 21.4 L41.8 24.6 H22.2 Z" fill={`url(#${id}-brass)`} stroke="#5B3302" strokeWidth="0.6" />
      <path d="M22.5 20.4 C27 19.4, 37 19.4, 41.5 20.4" fill="none" stroke="#FFF9D6" strokeOpacity="0.55" strokeWidth="0.7" />
      {/* Saçak dilimleri */}
      <g fill="#E0A21A" stroke="#6B3D03" strokeWidth="0.35">
        <path d="M22.2 24.6 A2 2 0 0 0 26 24.6 Z" />
        <path d="M26 24.6 A2 2 0 0 0 29.8 24.6 Z" />
        <path d="M29.8 24.6 A2 2 0 0 0 33.6 24.6 Z" />
        <path d="M33.6 24.6 A2 2 0 0 0 37.4 24.6 Z" />
        <path d="M37.4 24.6 A2.2 2.2 0 0 0 41.8 24.6 Z" />
      </g>
      {/* Vitray cam gövde */}
      <path d="M22.6 24.6 H41.4 L45.2 34.2 L41.6 43.6 H22.4 L18.8 34.2 Z" fill={`url(#${id}-glass)`} stroke="#5B3302" strokeWidth="1.2" />
      {/* Cam iç ışık */}
      <ellipse cx="32" cy="35.5" rx="10.5" ry="8.5" fill={`url(#${id}-flame)`} opacity="0.9" />
      {/* Vitray desen (arapça geometrik) */}
      <g fill="none" stroke="#8A4A06" strokeWidth="0.65" opacity="0.6">
        <path d="M23.5 29.5 C27 26.5, 29 30, 32 29 C35 30, 37 26.5, 40.5 29.5" />
        <path d="M22 33 C26 31, 29 35, 32 33.5 C35 35, 38 31, 42 33" />
        <path d="M21.5 38 C25 36, 28.5 39.5, 32 38 C35.5 39.5, 39 36, 42.5 38" />
        <path d="M32 25 V43" />
        <path d="M26 26.5 V42 M38 26.5 V42" />
      </g>
      {/* Pirinç dikey kafes çubukları */}
      <path d="M26 24.8 L25 43.4 M38 24.8 L39 43.4" stroke={`url(#${id}-brass)`} strokeWidth="1.4" />
      <path d="M26 24.8 L25 43.4" stroke="#FFF9D6" strokeWidth="0.45" opacity="0.6" />
      <path d="M32 24.8 V43.5" stroke={`url(#${id}-brass)`} strokeWidth="1" opacity="0.9" />
      {/* İç alev */}
      <path d="M32 28.8 C35 32.4, 35.2 36.4, 32 38.6 C28.8 36.4, 29 32.4, 32 28.8 Z" fill="#FFFFFF" filter={`url(#${id}-glow)`} />
      <path d="M32 31.4 C33.6 33.4, 33.4 35.6, 32 36.8 C30.6 35.6, 30.4 33.4, 32 31.4 Z" fill="#FDE047" />
      {/* Alt bilezik & kaide */}
      <rect x="21.4" y="43.2" width="21.2" height="2.8" rx="1.2" fill={`url(#${id}-brass)`} stroke="#5B3302" strokeWidth="0.5" />
      <path d="M23 46.4 H41 L39.2 52.6 H24.8 Z" fill={`url(#${id}-brass)`} stroke="#5B3302" strokeWidth="0.55" />
      <path d="M25 47.6 H39" stroke="#FFF9D6" strokeOpacity="0.55" strokeWidth="0.65" />
      {/* Alt sarkan boncuk */}
      <line x1="32" y1="52.6" x2="32" y2="55.4" stroke="#C98A0B" strokeWidth="0.9" />
      <circle cx="32" cy="56.6" r="2.2" fill={`url(#${id}-brass)`} stroke="#5B3302" strokeWidth="0.45" />
      <circle cx="31.3" cy="55.9" r="0.6" fill="#FFF9D6" opacity="0.8" />
      {/* Cam parıltısı */}
      <path d="M21.4 26.6 L24.8 39.8" stroke="#FFFFFF" strokeOpacity="0.5" strokeWidth="1.4" strokeLinecap="round" />
      <path d="M43.2 27.6 L41.6 34.8" stroke="#FFFFFF" strokeOpacity="0.25" strokeWidth="1" strokeLinecap="round" />
      {/* Işık kıvılcımları */}
      <circle cx="48" cy="34" r="1.1" fill="#FDE68A" opacity="0.8" filter={`url(#${id}-soft)`} />
      <circle cx="15.5" cy="38.5" r="0.9" fill="#FDE68A" opacity="0.65" />
    </svg>
  );
};

// 7. Selçuklu Yıldızı — Gerçekçi İznik Çini Madalyon (Turkuaz & Kobalt Sır)
export const PremiumSeljukBadge = ({ className }: BadgeProps) => {
  const id = uidSafe(useId());
  return (
    <svg viewBox="0 0 64 64" className={cn('w-full h-full', className)}>
      <defs>
        <radialGradient id={`${id}-bg`} cx="42%" cy="30%" r="78%">
          <stop offset="0%" stopColor="#FFFFFF" />
          <stop offset="52%" stopColor="#EAF9F5" />
          <stop offset="100%" stopColor="#B6E3DA" />
        </radialGradient>
        <linearGradient id={`${id}-turq`} x1="0%" y1="0%" x2="100%" y2="100%">
          <stop offset="0%" stopColor="#7FF3E6" />
          <stop offset="35%" stopColor="#2DD4BF" />
          <stop offset="72%" stopColor="#0F766E" />
          <stop offset="100%" stopColor="#083B3A" />
        </linearGradient>
        <linearGradient id={`${id}-cobalt`} x1="0%" y1="0%" x2="100%" y2="100%">
          <stop offset="0%" stopColor="#60B8FA" />
          <stop offset="45%" stopColor="#1D4ED8" />
          <stop offset="100%" stopColor="#101E63" />
        </linearGradient>
        <linearGradient id={`${id}-gold`} x1="0%" y1="0%" x2="100%" y2="100%">
          <stop offset="0%" stopColor="#FFFBD6" />
          <stop offset="40%" stopColor="#F5C344" />
          <stop offset="100%" stopColor="#8A5306" />
        </linearGradient>
        <radialGradient id={`${id}-glaze`} cx="32%" cy="22%" r="62%">
          <stop offset="0%" stopColor="#FFFFFF" stopOpacity="0.62" />
          <stop offset="45%" stopColor="#FFFFFF" stopOpacity="0.12" />
          <stop offset="100%" stopColor="#FFFFFF" stopOpacity="0" />
        </radialGradient>
        <filter id={`${id}-shadow`} x="-25%" y="-25%" width="150%" height="150%">
          <feGaussianBlur stdDeviation="1.4" />
        </filter>
      </defs>
      <circle cx="32" cy="32" r="30" fill={`url(#${id}-bg)`} stroke="#0D9488" strokeWidth="2.2" />
      {/* Çini gölgesi */}
      <rect x="18.5" y="19.5" width="32" height="32" rx="3.5" fill="#0F766E" opacity="0.28" filter={`url(#${id}-shadow)`} />
      {/* Altın dış çerçeve kare */}
      <rect x="14" y="14" width="36" height="36" rx="3.5" fill={`url(#${id}-cobalt)`} stroke={`url(#${id}-gold)`} strokeWidth="2" />
      {/* Turkuaz dönük kare */}
      <rect x="14.6" y="14.6" width="34.8" height="34.8" rx="3" transform="rotate(45 32 32)" fill={`url(#${id}-turq)`} stroke={`url(#${id}-gold)`} strokeWidth="1.9" />
      {/* İç kobalt sekizgen */}
      <circle cx="32" cy="32" r="13.4" fill={`url(#${id}-cobalt)`} stroke={`url(#${id}-gold)`} strokeWidth="1.5" />
      <circle cx="32" cy="32" r="11.4" fill="none" stroke="#93C5FD" strokeOpacity="0.55" strokeWidth="0.7" strokeDasharray="1.8 1.4" />
      {/* İç altın çerçeve */}
      <circle cx="32" cy="32" r="8.6" fill="#FFFDF2" stroke={`url(#${id}-gold)`} strokeWidth="1.2" />
      {/* Çini lale & rumi motifleri */}
      <g fill="#0E7490" stroke="#0B4F5E" strokeWidth="0.3">
        <path d="M32 27.4 C33.4 29.2, 33.4 31, 32 32.2 C30.6 31, 30.6 29.2, 32 27.4 Z" fill="#14B8A6" />
        <path d="M28.2 32.6 C29.6 33.2, 30.4 34.4, 30.4 35.8 C29.2 35.6, 28.2 34.6, 28.2 32.6 Z" fill="#1D4ED8" />
        <path d="M35.8 32.6 C34.4 33.2, 33.6 34.4, 33.6 35.8 C34.8 35.6, 35.8 34.6, 35.8 32.6 Z" fill="#1D4ED8" />
      </g>
      <g fill="#F5C344">
        <circle cx="29.5" cy="29.6" r="0.9" />
        <circle cx="34.5" cy="29.6" r="0.9" />
        <circle cx="32" cy="35.6" r="1" />
      </g>
      <path d="M32 32.4 V37.4 M29 33.4 L32 35 M35 33.4 L32 35" stroke="#8A5306" strokeWidth="0.5" strokeLinecap="round" />
      {/* Kare köşe motifleri */}
      <g fill="#FFF3B0">
        <circle cx="17.2" cy="17.2" r="1.2" />
        <circle cx="46.8" cy="17.2" r="1.2" />
        <circle cx="17.2" cy="46.8" r="1.2" />
        <circle cx="46.8" cy="46.8" r="1.2" />
      </g>
      {/* Sır parlaklığı */}
      <circle cx="32" cy="32" r="29" fill={`url(#${id}-glaze)`} />
      <path d="M16 26 C18 17, 25 12.5, 34 11.5" fill="none" stroke="#FFFFFF" strokeOpacity="0.65" strokeWidth="2.2" strokeLinecap="round" />
      <path d="M19 46 C24 52, 34 53, 44 49" fill="none" stroke="#0B4F5E" strokeOpacity="0.22" strokeWidth="1.4" strokeLinecap="round" />
      <path d="M48.5 39.5 L49.3 41.5 L51.3 42.3 L49.3 43.1 L48.5 45.1 L47.7 43.1 L45.7 42.3 L47.7 41.5 Z" fill="#FFFFFF" opacity="0.9" />
    </svg>
  );
};

// 8. İlim Meşalesi — Gerçekçi Pirinç Kandil, Alev & Altın Işık Huzmeleri
export const PremiumKandilBadge = ({ className }: BadgeProps) => {
  const id = uidSafe(useId());
  return (
    <svg viewBox="0 0 64 64" className={cn('w-full h-full', className)}>
      <defs>
        <radialGradient id={`${id}-bg`} cx="50%" cy="42%" r="80%">
          <stop offset="0%" stopColor="#FFFCEB" />
          <stop offset="45%" stopColor="#FDE68A" />
          <stop offset="100%" stopColor="#C07808" />
        </radialGradient>
        <radialGradient id={`${id}-halo`} cx="50%" cy="50%" r="50%">
          <stop offset="0%" stopColor="#FFFFFF" stopOpacity="0.9" />
          <stop offset="48%" stopColor="#FFF3B0" stopOpacity="0.5" />
          <stop offset="100%" stopColor="#FDE68A" stopOpacity="0" />
        </radialGradient>
        <linearGradient id={`${id}-brass`} x1="0%" y1="0%" x2="100%" y2="0%">
          <stop offset="0%" stopColor="#6B3D03" />
          <stop offset="22%" stopColor="#C98A0B" />
          <stop offset="46%" stopColor="#FFF6C2" />
          <stop offset="68%" stopColor="#E9A91C" />
          <stop offset="100%" stopColor="#7A4604" />
        </linearGradient>
        <linearGradient id={`${id}-body`} x1="0%" y1="0%" x2="0%" y2="100%">
          <stop offset="0%" stopColor="#FFF0A8" />
          <stop offset="42%" stopColor="#E2A116" />
          <stop offset="100%" stopColor="#7A4604" />
        </linearGradient>
        <radialGradient id={`${id}-flame`} cx="50%" cy="70%" r="60%">
          <stop offset="0%" stopColor="#FFFFFF" />
          <stop offset="38%" stopColor="#FEF08A" />
          <stop offset="72%" stopColor="#F97316" />
          <stop offset="100%" stopColor="#C2410C" stopOpacity="0.25" />
        </radialGradient>
        <filter id={`${id}-blur`} x="-50%" y="-50%" width="200%" height="200%">
          <feGaussianBlur stdDeviation="1.5" />
        </filter>
      </defs>
      <circle cx="32" cy="32" r="30" fill={`url(#${id}-bg)`} stroke="#D9950E" strokeWidth="2.2" />
      {/* Işık huzmeleri */}
      <g opacity="0.4" fill="#FFFDE7">
        <polygon points="32,5 19,36 24,38" />
        <polygon points="32,5 45,36 40,38" />
        <polygon points="32,5 9,32 13,39" />
        <polygon points="32,5 55,32 51,39" />
      </g>
      <circle cx="32" cy="29" r="25" fill={`url(#${id}-halo)`} />
      {/* Zemin gölgesi */}
      <ellipse cx="32" cy="52.5" rx="20" ry="4" fill="#7A4604" opacity="0.3" filter={`url(#${id}-blur)`} />
      {/* Alev */}
      <g filter={`url(#${id}-blur)`} opacity="0.55">
        <path d="M32 9 C39 17, 41.5 24, 37 30 C34.8 33, 29.2 33, 27 30 C22.5 24, 25 17, 32 9 Z" fill="#FDBA74" />
      </g>
      <path d="M32 10.5 C38.5 17.5, 40.5 24, 36.6 29.6 C34.6 32.4, 29.4 32.4, 27.4 29.6 C23.5 24, 25.5 17.5, 32 10.5 Z" fill={`url(#${id}-flame)`} stroke="#C2410C" strokeWidth="0.45" />
      <path d="M32 16.4 C35.6 20.8, 36.4 25.2, 34 28.4 C32.8 30, 31.2 30, 30 28.4 C27.6 25.2, 28.4 20.8, 32 16.4 Z" fill="#FEF9C3" />
      <path d="M32 21.4 C33.6 23.6, 33.8 26, 32.4 27.8 C31.6 28.6, 30.4 28.6, 29.6 27.8 C28.2 26, 28.4 23.6, 32 21.4 Z" fill="#FFFFFF" />
      {/* Kandil boyun & gövde */}
      <path d="M27.5 30 H36.5 L35.4 33.4 H28.6 Z" fill={`url(#${id}-brass)`} stroke="#5B3302" strokeWidth="0.5" />
      <path d="M20.5 38 C20.8 34.6, 25.2 33.2, 32 33.2 C38.8 33.2, 43.2 34.6, 43.5 38 C43.8 42, 40.4 46.4, 36.6 47.4 H27.4 C23.6 46.4, 20.2 42, 20.5 38 Z" fill={`url(#${id}-body)`} stroke="#5B3302" strokeWidth="0.7" />
      {/* Gövde yansıma ve işleme */}
      <path d="M23 38.4 C24 36.2, 27.6 35.2, 31 35.1" fill="none" stroke="#FFFBD6" strokeOpacity="0.75" strokeWidth="1.2" strokeLinecap="round" />
      <path d="M22.4 40.6 C26 42.2, 38 42.2, 41.6 40.6" fill="none" stroke="#8A5306" strokeOpacity="0.55" strokeWidth="0.7" />
      <path d="M25 44.2 C28.6 45.4, 35.4 45.4, 39 44.2" fill="none" stroke="#FFF3B0" strokeOpacity="0.55" strokeWidth="0.6" />
      <g fill="#8A5306" opacity="0.75">
        <circle cx="27.5" cy="39" r="0.7" />
        <circle cx="32" cy="39.8" r="0.8" />
        <circle cx="36.5" cy="39" r="0.7" />
        <path d="M29.4 41.8 L32 41 L34.6 41.8 L32 42.9 Z" />
      </g>
      {/* Ağız / emzik */}
      <path d="M44 37.4 C48.2 35.4, 51.8 34, 54.4 34.4 L54.8 36.4 C51.4 36.4, 48.4 38.2, 44.6 40.4 Z" fill={`url(#${id}-brass)`} stroke="#5B3302" strokeWidth="0.5" />
      {/* Kulp */}
      <path d="M20.8 37 C14.2 34.4, 11.4 39.4, 15 43.4 C17 45.6, 20.2 45, 21.8 43.2" fill="none" stroke={`url(#${id}-brass)`} strokeWidth="2.4" strokeLinecap="round" />
      <path d="M20.8 37 C14.2 34.4, 11.4 39.4, 15 43.4" fill="none" stroke="#FFFBD6" strokeOpacity="0.55" strokeWidth="0.6" strokeLinecap="round" />
      {/* Taban */}
      <path d="M24.4 47.4 H39.6 L38 50.8 H26 Z" fill={`url(#${id}-brass)`} stroke="#5B3302" strokeWidth="0.55" />
      <rect x="22.6" y="50.6" width="18.8" height="2.6" rx="1.3" fill={`url(#${id}-brass)`} stroke="#5B3302" strokeWidth="0.5" />
      {/* Parıltılar */}
      <path d="M12 19 L12.7 20.8 L14.5 21.5 L12.7 22.2 L12 24 L11.3 22.2 L9.5 21.5 L11.3 20.8 Z" fill="#FFFFFF" />
      <path d="M50 14 L50.6 15.5 L52.1 16.1 L50.6 16.7 L50 18.2 L49.4 16.7 L47.9 16.1 L49.4 15.5 Z" fill="#FFFFFF" opacity="0.9" />
      <circle cx="48" cy="47" r="1" fill="#FFF3B0" />
    </svg>
  );
};

// 9. Zeytin Dalı (Barış) — Gerçekçi Botanik Zeytin Dalı, Yaprak Damarları & Meyveler
export const PremiumOliveBadge = ({ className }: BadgeProps) => {
  const id = uidSafe(useId());
  return (
    <svg viewBox="0 0 64 64" className={cn('w-full h-full', className)}>
      <defs>
        <radialGradient id={`${id}-bg`} cx="38%" cy="28%" r="80%">
          <stop offset="0%" stopColor="#FFFDF0" />
          <stop offset="50%" stopColor="#EEF8D8" />
          <stop offset="100%" stopColor="#B9DF9A" />
        </radialGradient>
        <linearGradient id={`${id}-branch`} x1="0%" y1="100%" x2="100%" y2="0%">
          <stop offset="0%" stopColor="#4A2C0D" />
          <stop offset="48%" stopColor="#8A5A24" />
          <stop offset="100%" stopColor="#B9833C" />
        </linearGradient>
        <linearGradient id={`${id}-leafA`} x1="0%" y1="0%" x2="100%" y2="100%">
          <stop offset="0%" stopColor="#BBF7D0" />
          <stop offset="42%" stopColor="#4ADE80" />
          <stop offset="78%" stopColor="#15803D" />
          <stop offset="100%" stopColor="#0A4A23" />
        </linearGradient>
        <linearGradient id={`${id}-leafB`} x1="100%" y1="0%" x2="0%" y2="100%">
          <stop offset="0%" stopColor="#DCFCE7" />
          <stop offset="45%" stopColor="#86EFAC" />
          <stop offset="100%" stopColor="#166534" />
        </linearGradient>
        <radialGradient id={`${id}-oliveA`} cx="34%" cy="28%" r="72%">
          <stop offset="0%" stopColor="#D9F99D" />
          <stop offset="38%" stopColor="#84A92B" />
          <stop offset="75%" stopColor="#3F5B12" />
          <stop offset="100%" stopColor="#1A2A07" />
        </radialGradient>
        <radialGradient id={`${id}-oliveB`} cx="34%" cy="28%" r="72%">
          <stop offset="0%" stopColor="#C4B5FD" />
          <stop offset="36%" stopColor="#5B3A8A" />
          <stop offset="78%" stopColor="#25143F" />
          <stop offset="100%" stopColor="#0D0619" />
        </radialGradient>
        <filter id={`${id}-soft`} x="-30%" y="-30%" width="160%" height="160%">
          <feGaussianBlur stdDeviation="1.2" />
        </filter>
      </defs>
      <circle cx="32" cy="32" r="30" fill={`url(#${id}-bg)`} stroke="#22A34A" strokeWidth="2.2" />
      <circle cx="22" cy="16" r="14" fill="#FFFFFF" opacity="0.35" />
      {/* Zemin gölgesi */}
      <ellipse cx="34" cy="52" rx="18" ry="4" fill="#3F6212" opacity="0.22" filter={`url(#${id}-soft)`} />
      {/* Zeytin dalı */}
      <path d="M14 49 C23 43, 34 33, 49 14" fill="none" stroke="#4A2C0D" strokeWidth="3.4" strokeLinecap="round" />
      <path d="M14 49 C23 43, 34 33, 49 14" fill="none" stroke={`url(#${id}-branch)`} strokeWidth="2.2" strokeLinecap="round" />
      <path d="M15.4 47.6 C24 41.6, 34 32.2, 47.8 15.6" fill="none" stroke="#E8C58B" strokeOpacity="0.5" strokeWidth="0.55" strokeLinecap="round" />
      {/* Yapraklar (biri açık, biri koyu yüz) */}
      <g stroke="#0A4A23" strokeWidth="0.45" strokeLinejoin="round">
        <path d="M27 39.5 C18.5 36.5, 14 28.5, 20.8 22.2 C27.6 25.2, 30.4 33.2, 27 39.5 Z" fill={`url(#${id}-leafA)`} />
        <path d="M35.5 32 C30.2 24, 31.4 14.8, 39.4 12.4 C43.4 19.4, 41.4 27.6, 35.5 32 Z" fill={`url(#${id}-leafB)`} />
        <path d="M31.6 35 C39.4 31.6, 46.6 33.8, 49.4 41 C41.6 44.2, 35.4 41, 31.6 35 Z" fill={`url(#${id}-leafA)`} />
        <path d="M42.6 23 C44 14.8, 49.8 11.2, 54.2 14.6 C52.4 21.6, 47.8 24.6, 42.6 23 Z" fill={`url(#${id}-leafB)`} />
        <path d="M23.6 45.6 C17 44, 12.6 46.4, 12.2 51 C17.8 52.4, 22.2 50, 23.6 45.6 Z" fill={`url(#${id}-leafB)`} />
      </g>
      {/* Yaprak damarları */}
      <g fill="none" stroke="#DCFCE7" strokeOpacity="0.55" strokeWidth="0.5" strokeLinecap="round">
        <path d="M26 37.6 C23 32.4, 22.2 27.6, 21.8 24.4" />
        <path d="M24 34 L20 31.6 M24.6 31.4 L27.4 29.6" />
        <path d="M36.8 29.6 C37.6 23.6, 38.8 18.4, 39.4 14.2" />
        <path d="M38 24 L34.6 21 M38.4 21 L41.4 19.4" />
        <path d="M33.4 36.2 C37.8 36.4, 42.4 37.6, 46.8 39.8" />
        <path d="M44.4 22.2 C47 18.2, 50 15.4, 52.4 15" />
      </g>
      {/* Zeytinler */}
      <ellipse cx="42.4" cy="27.2" rx="4.3" ry="5.4" transform="rotate(22 42.4 27.2)" fill={`url(#${id}-oliveB)`} stroke="#12081F" strokeWidth="0.45" />
      <ellipse cx="40.8" cy="24.8" rx="1.35" ry="2" transform="rotate(22 40.8 24.8)" fill="#FFFFFF" fillOpacity="0.62" />
      <ellipse cx="43.2" cy="29.2" rx="1.5" ry="1.9" transform="rotate(22 43.2 29.2)" fill="#A78BFA" fillOpacity="0.28" />
      <ellipse cx="27.4" cy="43.2" rx="4.5" ry="5.7" transform="rotate(-30 27.4 43.2)" fill={`url(#${id}-oliveA)`} stroke="#1A2A07" strokeWidth="0.45" />
      <ellipse cx="25.6" cy="40.8" rx="1.4" ry="2.1" transform="rotate(-30 25.6 40.8)" fill="#FFFFFF" fillOpacity="0.62" />
      <ellipse cx="28.4" cy="45.4" rx="1.5" ry="1.9" transform="rotate(-30 28.4 45.4)" fill="#BEF264" fillOpacity="0.28" />
      <ellipse cx="35.8" cy="47" rx="3.8" ry="4.8" transform="rotate(16 35.8 47)" fill={`url(#${id}-oliveA)`} stroke="#1A2A07" strokeWidth="0.4" />
      <ellipse cx="34.3" cy="44.9" rx="1.2" ry="1.8" transform="rotate(16 34.3 44.9)" fill="#FFFFFF" fillOpacity="0.58" />
      {/* Işık zerreleri */}
      <circle cx="16" cy="19" r="0.9" fill="#FFFFFF" opacity="0.85" />
      <circle cx="49" cy="34" r="0.8" fill="#FFFFFF" opacity="0.75" />
      <path d="M46 47 L46.6 48.5 L48.1 49.1 L46.6 49.7 L46 51.2 L45.4 49.7 L43.9 49.1 L45.4 48.5 Z" fill="#FFFFFF" opacity="0.85" />
    </svg>
  );
};

// 10. Güzel Ahlak — Gerçekçi Yakut Kalp, Altın Telkari & Zümrüt Yapraklar
export const PremiumAhlakBadge = ({ className }: BadgeProps) => {
  const id = uidSafe(useId());
  return (
    <svg viewBox="0 0 64 64" className={cn('w-full h-full', className)}>
      <defs>
        <radialGradient id={`${id}-bg`} cx="42%" cy="32%" r="80%">
          <stop offset="0%" stopColor="#FFF5F6" />
          <stop offset="48%" stopColor="#FFE0E4" />
          <stop offset="100%" stopColor="#E89AA6" />
        </radialGradient>
        <radialGradient id={`${id}-halo`} cx="50%" cy="50%" r="50%">
          <stop offset="0%" stopColor="#FFFFFF" stopOpacity="0.8" />
          <stop offset="100%" stopColor="#FFFFFF" stopOpacity="0" />
        </radialGradient>
        <linearGradient id={`${id}-gold`} x1="0%" y1="0%" x2="100%" y2="100%">
          <stop offset="0%" stopColor="#FFFBD6" />
          <stop offset="38%" stopColor="#F5C344" />
          <stop offset="72%" stopColor="#C9850B" />
          <stop offset="100%" stopColor="#7A4604" />
        </linearGradient>
        <radialGradient id={`${id}-ruby`} cx="32%" cy="26%" r="78%">
          <stop offset="0%" stopColor="#FFC2CC" />
          <stop offset="24%" stopColor="#FB7185" />
          <stop offset="52%" stopColor="#E11D48" />
          <stop offset="80%" stopColor="#9F1239" />
          <stop offset="100%" stopColor="#4C0519" />
        </radialGradient>
        <linearGradient id={`${id}-facet`} x1="0%" y1="0%" x2="100%" y2="100%">
          <stop offset="0%" stopColor="#FFFFFF" stopOpacity="0.75" />
          <stop offset="100%" stopColor="#FFFFFF" stopOpacity="0.05" />
        </linearGradient>
        <radialGradient id={`${id}-emerald`} cx="32%" cy="28%" r="74%">
          <stop offset="0%" stopColor="#A7F3D0" />
          <stop offset="42%" stopColor="#10B981" />
          <stop offset="100%" stopColor="#064E3B" />
        </radialGradient>
        <filter id={`${id}-glow`} x="-35%" y="-35%" width="170%" height="170%">
          <feGaussianBlur stdDeviation="1.4" result="b" />
          <feMerge>
            <feMergeNode in="b" />
            <feMergeNode in="SourceGraphic" />
          </feMerge>
        </filter>
      </defs>
      <circle cx="32" cy="32" r="30" fill={`url(#${id}-bg)`} stroke="#E0506A" strokeWidth="2.2" />
      <circle cx="32" cy="30" r="25" fill={`url(#${id}-halo)`} />
      {/* Bokeh */}
      <g fill="#FFFFFF">
        <circle cx="13" cy="16" r="1.4" opacity="0.6" />
        <circle cx="51" cy="17" r="1.7" opacity="0.5" />
        <circle cx="52" cy="45" r="1.2" opacity="0.45" />
        <circle cx="12" cy="44" r="1" opacity="0.5" />
      </g>
      {/* Zümrüt yapraklar */}
      <g stroke="#022C22" strokeWidth="0.45">
        <path d="M32 51 C24 50, 17.4 45.8, 16.4 38.8 C23.6 39.4, 29.6 43.6, 32 51 Z" fill={`url(#${id}-emerald)`} />
        <path d="M32 51 C40 50, 46.6 45.8, 47.6 38.8 C40.4 39.4, 34.4 43.6, 32 51 Z" fill={`url(#${id}-emerald)`} />
        <path d="M32 49 C26.4 53.4, 21.4 51.4, 19 46.4 C24.2 46.2, 29 46.8, 32 49 Z" fill="#34D399" opacity="0.85" />
        <path d="M32 49 C37.6 53.4, 42.6 51.4, 45 46.4 C39.8 46.2, 35 46.8, 32 49 Z" fill="#34D399" opacity="0.85" />
      </g>
      <g fill="none" stroke="#D1FAE5" strokeOpacity="0.55" strokeWidth="0.5" strokeLinecap="round">
        <path d="M31 50 C26.6 47, 22 43.4, 18.8 40.6" />
        <path d="M33 50 C37.4 47, 42 43.4, 45.2 40.6" />
      </g>
      {/* Altın arka çerçeve (kalp) */}
      <path
        d="M32 51.4 C32 51.4, 15.2 41, 15.2 28.6 C15.2 22.6, 19.8 18.2, 25.2 18.2 C28.6 18.2, 30.8 20.1, 32 22.6 C33.2 20.1, 35.4 18.2, 38.8 18.2 C44.2 18.2, 48.8 22.6, 48.8 28.6 C48.8 41, 32 51.4, 32 51.4 Z"
        fill={`url(#${id}-gold)`}
        stroke="#5B3302"
        strokeWidth="0.8"
      />
      {/* Yakut kalp */}
      <path
        d="M32 48.6 C32 48.6, 18.2 39.8, 18.2 29.2 C18.2 24.2, 22 20.6, 26.4 20.6 C29.2 20.6, 30.9 22.2, 32 24.3 C33.1 22.2, 34.8 20.6, 37.6 20.6 C42 20.6, 45.8 24.2, 45.8 29.2 C45.8 39.8, 32 48.6, 32 48.6 Z"
        fill={`url(#${id}-ruby)`}
        stroke="#6B0A22"
        strokeWidth="0.75"
        filter={`url(#${id}-glow)`}
      />
      {/* Yakut fasetleri */}
      <g>
        <polygon points="32,24.3 38.6,29.4 32,42.2 25.4,29.4" fill={`url(#${id}-facet)`} opacity="0.55" />
        <polygon points="25.4,29.4 32,24.3 32,42.2" fill="#FFFFFF" opacity="0.1" />
        <polygon points="32,24.3 38.6,29.4 32,42.2" fill="#4C0519" opacity="0.12" />
        <path d="M25.4 29.4 H38.6 M32 24.3 L32 42.2" stroke="#FFE4E9" strokeOpacity="0.35" strokeWidth="0.45" />
      </g>
      {/* Parlak yansıma */}
      <path d="M21.4 27.6 C21.8 24.8, 24 23, 26.4 23.2" fill="none" stroke="#FFFFFF" strokeOpacity="0.82" strokeWidth="1.8" strokeLinecap="round" />
      <ellipse cx="23.4" cy="31.4" rx="1.2" ry="2" transform="rotate(28 23.4 31.4)" fill="#FFFFFF" opacity="0.45" />
      {/* Altın telkari kıvrımlar */}
      <g fill="none" stroke={`url(#${id}-gold)`} strokeWidth="1.1" strokeLinecap="round">
        <path d="M17.4 24.6 C14.4 27.4, 15.6 32.4, 19 33.4 C17.6 30.8, 18.2 27.6, 20.4 25.6" />
        <path d="M46.6 24.6 C49.6 27.4, 48.4 32.4, 45 33.4 C46.4 30.8, 45.8 27.6, 43.6 25.6" />
        <path d="M22 20.6 C22.8 17, 26.4 15.2, 29.4 16.2" />
        <path d="M42 20.6 C41.2 17, 37.6 15.2, 34.6 16.2" />
      </g>
      {/* Tepe altın yıldız & inci */}
      <circle cx="32" cy="14.2" r="3.1" fill={`url(#${id}-gold)`} stroke="#5B3302" strokeWidth="0.5" />
      <polygon points="32,11.9 32.8,13.6 34.5,14.4 32.8,15.2 32,16.9 31.2,15.2 29.5,14.4 31.2,13.6" fill="#FFFDF2" />
      <circle cx="17.2" cy="39.4" r="1.6" fill="#FFFDF2" stroke="#D9950E" strokeWidth="0.4" />
      <circle cx="46.8" cy="39.4" r="1.6" fill="#FFFDF2" stroke="#D9950E" strokeWidth="0.4" />
      {/* Parıltılar */}
      <path d="M49 12 L49.7 13.8 L51.5 14.5 L49.7 15.2 L49 17 L48.3 15.2 L46.5 14.5 L48.3 13.8 Z" fill="#FFFFFF" />
      <circle cx="14" cy="49" r="0.9" fill="#FFFFFF" opacity="0.8" />
    </svg>
  );
};
