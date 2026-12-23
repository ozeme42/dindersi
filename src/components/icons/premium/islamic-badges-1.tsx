import React, { useId } from 'react';
import { cn } from '@/lib/utils';

type BadgeProps = { className?: string };
const uidSafe = (raw: string) => raw.replace(/[^a-zA-Z0-9_-]/g, '');

// 1. Kabe-i Muazzama — Gerçekçi İzometrik Kisve, Altın Hizam & Mermer Avlu
export const PremiumKabeBadge = ({ className }: BadgeProps) => {
  const id = uidSafe(useId());
  return (
    <svg viewBox="0 0 64 64" className={cn('w-full h-full', className)}>
      <defs>
        <radialGradient id={`${id}-bg`} cx="50%" cy="30%" r="80%">
          <stop offset="0%" stopColor="#FFFDF5" />
          <stop offset="45%" stopColor="#FBE7B4" />
          <stop offset="100%" stopColor="#D29A35" />
        </radialGradient>
        <radialGradient id={`${id}-sun`} cx="50%" cy="50%" r="50%">
          <stop offset="0%" stopColor="#FFFFFF" stopOpacity="0.9" />
          <stop offset="55%" stopColor="#FFF3C4" stopOpacity="0.4" />
          <stop offset="100%" stopColor="#FFF3C4" stopOpacity="0" />
        </radialGradient>
        <linearGradient id={`${id}-gold`} x1="0%" y1="0%" x2="100%" y2="100%">
          <stop offset="0%" stopColor="#FFF8CC" />
          <stop offset="32%" stopColor="#F9CE52" />
          <stop offset="68%" stopColor="#CB8609" />
          <stop offset="100%" stopColor="#7A4506" />
        </linearGradient>
        <linearGradient id={`${id}-left`} x1="0%" y1="0%" x2="100%" y2="100%">
          <stop offset="0%" stopColor="#404757" />
          <stop offset="55%" stopColor="#1B1F2A" />
          <stop offset="100%" stopColor="#080A0F" />
        </linearGradient>
        <linearGradient id={`${id}-right`} x1="0%" y1="0%" x2="100%" y2="100%">
          <stop offset="0%" stopColor="#252B3A" />
          <stop offset="100%" stopColor="#04060A" />
        </linearGradient>
        <linearGradient id={`${id}-floor`} x1="0%" y1="0%" x2="0%" y2="100%">
          <stop offset="0%" stopColor="#FFFEFA" />
          <stop offset="100%" stopColor="#E4D2AF" />
        </linearGradient>
        <filter id={`${id}-soft`} x="-30%" y="-30%" width="160%" height="160%">
          <feGaussianBlur stdDeviation="1.6" />
        </filter>
      </defs>
      <circle cx="32" cy="32" r="30" fill={`url(#${id}-bg)`} stroke="#B07A0C" strokeWidth="2.2" />
      <circle cx="32" cy="25" r="24" fill={`url(#${id}-sun)`} />
      {/* Işık huzmeleri */}
      <g opacity="0.32" fill="#FFF7D6">
        <polygon points="32,7 24.5,33 28,34" />
        <polygon points="32,7 39.5,33 36,34" />
        <polygon points="32,7 16,30 11,39" />
        <polygon points="32,7 48,30 53,39" />
      </g>
      {/* Mermer avlu */}
      <ellipse cx="32" cy="50.5" rx="24.5" ry="7.6" fill={`url(#${id}-floor)`} stroke="#D3BC92" strokeWidth="0.8" />
      <ellipse cx="32" cy="50.5" rx="17" ry="5" fill="none" stroke="#D6C29B" strokeWidth="0.55" strokeDasharray="2.2 1.8" />
      <path d="M11 50 C18.5 42.5, 45.5 42.5, 53 50" fill="none" stroke="#FFFFFF" strokeWidth="1" opacity="0.85" />
      {/* Kabe gölgesi */}
      <ellipse cx="34" cy="48.6" rx="18" ry="5.2" fill="#6B4A12" opacity="0.34" filter={`url(#${id}-soft)`} />
      {/* Çatı */}
      <polygon points="32,11 50.5,19.5 32,27 13.5,19.5" fill="#39404F" stroke="#0F131B" strokeWidth="0.7" />
      <polygon points="32,13 46.5,19.5 32,25.5 17.5,19.5" fill="#12161F" />
      <path d="M19 19.5 H45" stroke="#5D6678" strokeWidth="0.7" opacity="0.6" />
      {/* Mizab (altın oluk) */}
      <polygon points="42.5,19.2 48.8,17.2 49.6,18.3 44.2,21" fill={`url(#${id}-gold)`} stroke="#7A4506" strokeWidth="0.4" />
      {/* Sağ yüzey */}
      <polygon points="32,27 50.5,19.5 50.5,41.5 32,48.5" fill={`url(#${id}-right)`} />
      {/* Sol yüzey */}
      <polygon points="13.5,19.5 32,27 32,48.5 13.5,41.5" fill={`url(#${id}-left)`} />
      {/* Kisve ipek dokusu */}
      <g stroke="#5B6578" strokeWidth="0.45" opacity="0.42">
        <path d="M17.5 22.5 V43 M21.5 24.2 V44.5 M25.5 25.8 V46 M29.5 27.4 V47.5" />
        <path d="M35.5 29.5 V48.8 M39.5 28 V47.6 M43.5 26.5 V46.4 M47.5 25 V45.2" />
      </g>
      {/* Altın Hizam kuşağı */}
      <polygon points="13.5,25.2 32,32.7 50.5,25.2 50.5,29.6 32,37.1 13.5,29.6" fill={`url(#${id}-gold)`} stroke="#7A4506" strokeWidth="0.5" />
      <path d="M13.5 27.4 L32 34.9 L50.5 27.4" fill="none" stroke="#FFF8D0" strokeWidth="0.7" opacity="0.8" />
      <path d="M14.5 28 L31.5 35" fill="none" stroke="#8A5208" strokeWidth="0.9" strokeDasharray="1.1 1.2" />
      <path d="M32.5 35 L49.5 28" fill="none" stroke="#8A5208" strokeWidth="0.9" strokeDasharray="1.1 1.2" />
      {/* Bab-ı Kabe (altın kapı) */}
      <polygon points="38,32.3 44.6,29.6 44.6,42.4 38,45.1" fill={`url(#${id}-gold)`} stroke="#5C3404" strokeWidth="0.7" />
      <polygon points="39.3,33.6 43.3,31.9 43.3,41.1 39.3,42.8" fill="none" stroke="#7A4506" strokeWidth="0.5" />
      <path d="M41.3 32.6 V43.4" stroke="#7A4506" strokeWidth="0.5" />
      <circle cx="40.3" cy="38" r="0.6" fill="#5C3404" />
      <circle cx="42.3" cy="38" r="0.6" fill="#5C3404" />
      {/* Sol yüz altın madalyonlar */}
      <circle cx="20" cy="35" r="1.25" fill={`url(#${id}-gold)`} stroke="#7A4506" strokeWidth="0.35" />
      <circle cx="26" cy="37.5" r="1.25" fill={`url(#${id}-gold)`} stroke="#7A4506" strokeWidth="0.35" />
      <path d="M20 34.2 V35.8 M19.2 35 H20.8" stroke="#7A4506" strokeWidth="0.35" />
      {/* Kenar ışık çizgisi */}
      <path d="M32 27 V48.5" stroke="#FFFFFF" strokeOpacity="0.22" strokeWidth="0.6" />
      <path d="M13.5 19.5 L32 27 L50.5 19.5" fill="none" stroke="#FFF2BF" strokeOpacity="0.45" strokeWidth="0.65" />
      {/* Işıltılar */}
      <path d="M32 5.6 L32.9 8.2 L35.5 9.1 L32.9 10 L32 12.6 L31.1 10 L28.5 9.1 L31.1 8.2 Z" fill="#FFF6C7" stroke="#D99A1C" strokeWidth="0.35" />
      <circle cx="12" cy="16.5" r="0.9" fill="#FFF6C7" />
      <circle cx="52" cy="24" r="0.8" fill="#FFF6C7" />
    </svg>
  );
};

// 2. Gönül Camisi — Gerçekçi Osmanlı Camii (Şelale Kubbeler & Minareler)
export const PremiumCamiBadge = ({ className }: BadgeProps) => {
  const id = uidSafe(useId());
  return (
    <svg viewBox="0 0 64 64" className={cn('w-full h-full', className)}>
      <defs>
        <linearGradient id={`${id}-sky`} x1="0%" y1="0%" x2="0%" y2="100%">
          <stop offset="0%" stopColor="#7DD3FC" />
          <stop offset="50%" stopColor="#BAE6FD" />
          <stop offset="100%" stopColor="#FDE8C8" />
        </linearGradient>
        <radialGradient id={`${id}-dome`} cx="34%" cy="24%" r="80%">
          <stop offset="0%" stopColor="#7EF0E0" />
          <stop offset="34%" stopColor="#2BB8AC" />
          <stop offset="72%" stopColor="#0F766E" />
          <stop offset="100%" stopColor="#083B3A" />
        </radialGradient>
        <linearGradient id={`${id}-dome2`} x1="0%" y1="0%" x2="100%" y2="100%">
          <stop offset="0%" stopColor="#5EEAD4" />
          <stop offset="55%" stopColor="#14B8A6" />
          <stop offset="100%" stopColor="#0B5E57" />
        </linearGradient>
        <linearGradient id={`${id}-stone`} x1="0%" y1="0%" x2="0%" y2="100%">
          <stop offset="0%" stopColor="#FFFDF8" />
          <stop offset="62%" stopColor="#F1E7D4" />
          <stop offset="100%" stopColor="#C9B696" />
        </linearGradient>
        <linearGradient id={`${id}-gold`} x1="0%" y1="0%" x2="100%" y2="100%">
          <stop offset="0%" stopColor="#FFF4B8" />
          <stop offset="45%" stopColor="#F5C344" />
          <stop offset="100%" stopColor="#A5660A" />
        </linearGradient>
        <radialGradient id={`${id}-win`} cx="50%" cy="40%" r="65%">
          <stop offset="0%" stopColor="#FFFDE7" />
          <stop offset="55%" stopColor="#FCD34D" />
          <stop offset="100%" stopColor="#EA8B0C" />
        </radialGradient>
        <filter id={`${id}-shadow`} x="-25%" y="-25%" width="150%" height="150%">
          <feGaussianBlur stdDeviation="1.1" />
        </filter>
      </defs>
      <circle cx="32" cy="32" r="30" fill={`url(#${id}-sky)`} stroke="#0D9488" strokeWidth="2.2" />
      {/* Bulutlar */}
      <g fill="#FFFFFF" opacity="0.75">
        <ellipse cx="16" cy="17" rx="7" ry="2.6" />
        <ellipse cx="21" cy="15.6" rx="5" ry="2.2" />
        <ellipse cx="48" cy="21" rx="6.5" ry="2.4" />
      </g>
      {/* Güneş ışığı */}
      <circle cx="49" cy="12" r="5" fill="#FFF7CC" opacity="0.55" />

      {/* Arka minareler */}
      <g opacity="0.85">
        <rect x="23" y="13" width="2.4" height="36" rx="1" fill="#F4EAD8" stroke="#B9A888" strokeWidth="0.45" />
        <rect x="22" y="20" width="4.4" height="1.5" rx="0.6" fill="#0F766E" />
        <polygon points="23,13 24.2,8.5 25.4,13" fill={`url(#${id}-dome2)`} />
        <rect x="38.6" y="13" width="2.4" height="36" rx="1" fill="#F4EAD8" stroke="#B9A888" strokeWidth="0.45" />
        <rect x="37.6" y="20" width="4.4" height="1.5" rx="0.6" fill="#0F766E" />
        <polygon points="38.6,13 39.8,8.5 41,13" fill={`url(#${id}-dome2)`} />
      </g>

      {/* Ön minareler */}
      <g>
        <rect x="13.6" y="16" width="3" height="33" rx="1.2" fill={`url(#${id}-stone)`} stroke="#A8977A" strokeWidth="0.55" />
        <rect x="13.1" y="22" width="4" height="1.3" rx="0.5" fill="#E8DCC5" stroke="#A8977A" strokeWidth="0.3" />
        <rect x="12.2" y="26.5" width="5.8" height="1.9" rx="0.8" fill="#0E6B64" />
        <path d="M13.2 26.6 C13.6 25.3, 16.6 25.3, 17 26.6 Z" fill="#5EEAD4" opacity="0.85" />
        <polygon points="13.6,16 15.1,9.6 16.6,16" fill={`url(#${id}-dome2)`} stroke="#0B5E57" strokeWidth="0.35" />
        <line x1="15.1" y1="7.4" x2="15.1" y2="10" stroke="#A5660A" strokeWidth="1" />
        <circle cx="15.1" cy="7.2" r="1" fill={`url(#${id}-gold)`} />

        <rect x="47.4" y="16" width="3" height="33" rx="1.2" fill={`url(#${id}-stone)`} stroke="#A8977A" strokeWidth="0.55" />
        <rect x="46.9" y="22" width="4" height="1.3" rx="0.5" fill="#E8DCC5" stroke="#A8977A" strokeWidth="0.3" />
        <rect x="46" y="26.5" width="5.8" height="1.9" rx="0.8" fill="#0E6B64" />
        <path d="M47 26.6 C47.4 25.3, 50.4 25.3, 50.8 26.6 Z" fill="#5EEAD4" opacity="0.85" />
        <polygon points="47.4,16 48.9,9.6 50.4,16" fill={`url(#${id}-dome2)`} stroke="#0B5E57" strokeWidth="0.35" />
        <line x1="48.9" y1="7.4" x2="48.9" y2="10" stroke="#A5660A" strokeWidth="1" />
        <circle cx="48.9" cy="7.2" r="1" fill={`url(#${id}-gold)`} />
      </g>

      {/* Yan kubbeler */}
      <path d="M17.5 36 A6 6.5 0 0 1 29.5 36 Z" fill={`url(#${id}-dome2)`} stroke="#0B5E57" strokeWidth="0.5" />
      <path d="M34.5 36 A6 6.5 0 0 1 46.5 36 Z" fill={`url(#${id}-dome2)`} stroke="#0B5E57" strokeWidth="0.5" />
      {/* Küçük kubbecikler */}
      <path d="M20.5 33.2 A3 3 0 0 1 26.5 33.2 Z" fill="#2DD4BF" stroke="#0B5E57" strokeWidth="0.35" />
      <path d="M37.5 33.2 A3 3 0 0 1 43.5 33.2 Z" fill="#2DD4BF" stroke="#0B5E57" strokeWidth="0.35" />

      {/* Ana kubbe */}
      <path d="M19.2 34.5 C19.2 20.5, 44.8 20.5, 44.8 34.5 Z" fill={`url(#${id}-dome)`} stroke="#083B3A" strokeWidth="0.7" />
      <path d="M23 30.5 C23.8 24.8, 28 22.4, 32 22.4" fill="none" stroke="#D1FFF8" strokeOpacity="0.65" strokeWidth="2" strokeLinecap="round" />
      <path d="M26 34 C29 30, 35 30, 38 34" fill="none" stroke="#0B5E57" strokeOpacity="0.4" strokeWidth="0.7" />
      {/* Alem */}
      <line x1="32" y1="13.6" x2="32" y2="21.4" stroke={`url(#${id}-gold)`} strokeWidth="1.5" strokeLinecap="round" />
      <circle cx="32" cy="16.2" r="1.5" fill={`url(#${id}-gold)`} />
      <path d="M30.4 11.2 A2.4 2.4 0 1 0 33.8 14.5 A1.9 1.9 0 1 1 30.4 11.2 Z" fill={`url(#${id}-gold)`} />

      {/* Gövde */}
      <rect x="17.2" y="34" width="29.6" height="16.2" rx="1.4" fill={`url(#${id}-stone)`} stroke="#B6A588" strokeWidth="0.7" />
      <path d="M17.2 38.2 H46.8" stroke="#D8CAB0" strokeWidth="0.6" />
      <path d="M17.2 42.2 H46.8" stroke="#E3D8C2" strokeWidth="0.5" />
      {/* Kemerli pencereler */}
      <g fill={`url(#${id}-win)`} stroke="#9C8A6B" strokeWidth="0.35">
        <path d="M20 37 V35.4 A1.1 1.1 0 0 1 22.2 35.4 V37 Z" />
        <path d="M23.6 37 V35.4 A1.1 1.1 0 0 1 25.8 35.4 V37 Z" />
        <path d="M38.2 37 V35.4 A1.1 1.1 0 0 1 40.4 35.4 V37 Z" />
        <path d="M41.8 37 V35.4 A1.1 1.1 0 0 1 44 35.4 V37 Z" />
        <path d="M20 42 V40.5 A1.1 1.1 0 0 1 22.2 40.5 V42 Z" />
        <path d="M41.8 42 V40.5 A1.1 1.1 0 0 1 44 40.5 V42 Z" />
      </g>
      {/* Ana kapı */}
      <path d="M28.3 49.8 V40.8 A3.7 3.7 0 0 1 35.7 40.8 V49.8 Z" fill="#0F766E" stroke="#083B3A" strokeWidth="0.6" />
      <path d="M29.8 49.8 V41.4 A2.2 2.2 0 0 1 34.2 41.4 V49.8 Z" fill="#F5C344" fillOpacity="0.22" />
      {/* Yan girişler */}
      <path d="M22.4 49.8 V43.6 A1.8 1.8 0 0 1 26 43.6 V49.8 Z" fill="#0F766E" opacity="0.85" />
      <path d="M38 49.8 V43.6 A1.8 1.8 0 0 1 41.6 43.6 V49.8 Z" fill="#0F766E" opacity="0.85" />
      {/* Şadırvan avlusu / zemin */}
      <rect x="8.5" y="49.4" width="47" height="3.6" rx="1.8" fill="#B7A587" opacity="0.4" />
      <ellipse cx="32" cy="54" rx="22" ry="2.4" fill="#7C6A4A" opacity="0.28" filter={`url(#${id}-shadow)`} />
      <path d="M13 51.2 C21 48.8, 43 48.8, 51 51.2" fill="none" stroke="#FFFFFF" strokeOpacity="0.55" strokeWidth="1" />
      {/* Kuşlar */}
      <path d="M40 10.5 C41 9.5, 42 9.5, 43 10.5 M43 10.5 C44 9.5, 45 9.5, 46 10.5" fill="none" stroke="#64748B" strokeWidth="0.7" strokeLinecap="round" opacity="0.7" />
    </svg>
  );
};

// 3. Altın İslam Hilali — Gerçekçi Dövme Altın Hilal & Yıldız, Zümrüt Kadife Zemin
export const PremiumHilalBadge = ({ className }: BadgeProps) => {
  const id = uidSafe(useId());
  return (
    <svg viewBox="0 0 64 64" className={cn('w-full h-full', className)}>
      <defs>
        <radialGradient id={`${id}-bg`} cx="42%" cy="35%" r="78%">
          <stop offset="0%" stopColor="#D1FAE5" />
          <stop offset="30%" stopColor="#34D399" />
          <stop offset="68%" stopColor="#047857" />
          <stop offset="100%" stopColor="#022C22" />
        </radialGradient>
        <radialGradient id={`${id}-halo`} cx="50%" cy="50%" r="50%">
          <stop offset="0%" stopColor="#ECFDF5" stopOpacity="0.65" />
          <stop offset="55%" stopColor="#A7F3D0" stopOpacity="0.25" />
          <stop offset="100%" stopColor="#A7F3D0" stopOpacity="0" />
        </radialGradient>
        <linearGradient id={`${id}-gold`} x1="8%" y1="0%" x2="92%" y2="100%">
          <stop offset="0%" stopColor="#FFFBD6" />
          <stop offset="22%" stopColor="#FDE68A" />
          <stop offset="48%" stopColor="#F2B72E" />
          <stop offset="74%" stopColor="#B8730A" />
          <stop offset="100%" stopColor="#6B3D03" />
        </linearGradient>
        <linearGradient id={`${id}-goldEdge`} x1="0%" y1="100%" x2="100%" y2="0%">
          <stop offset="0%" stopColor="#8A5306" />
          <stop offset="40%" stopColor="#F7CB4C" />
          <stop offset="65%" stopColor="#FFFBD6" />
          <stop offset="100%" stopColor="#C6850D" />
        </linearGradient>
        <filter id={`${id}-glow`} x="-40%" y="-40%" width="180%" height="180%">
          <feGaussianBlur stdDeviation="1.4" result="b" />
          <feMerge>
            <feMergeNode in="b" />
            <feMergeNode in="SourceGraphic" />
          </feMerge>
        </filter>
        <filter id={`${id}-drop`} x="-30%" y="-30%" width="160%" height="160%">
          <feGaussianBlur stdDeviation="1.5" />
        </filter>
      </defs>
      <circle cx="32" cy="32" r="30" fill={`url(#${id}-bg)`} stroke="#059669" strokeWidth="2.2" />
      <circle cx="32" cy="31" r="26" fill={`url(#${id}-halo)`} />
      {/* Bokeh ışıkları */}
      <g fill="#ECFDF5">
        <circle cx="13" cy="15" r="1.5" opacity="0.45" />
        <circle cx="50" cy="14" r="2" opacity="0.35" />
        <circle cx="52" cy="47" r="1.3" opacity="0.4" />
        <circle cx="12" cy="44" r="1" opacity="0.5" />
        <circle cx="46" cy="52" r="0.9" opacity="0.45" />
      </g>
      {/* Gölge */}
      <g transform="translate(2.2 2.6)" opacity="0.4" filter={`url(#${id}-drop)`}>
        <path d="M37 13.5 A17.5 17.5 0 1 0 50.5 41.5 A14 14 0 1 1 37 13.5 Z" fill="#012019" />
        <polygon points="43,20 45.2,25.2 50.8,25.7 46.5,29.3 47.8,34.8 43,31.9 38.2,34.8 39.5,29.3 35.2,25.7 40.8,25.2" fill="#012019" />
      </g>
      {/* 3D Altın Hilal */}
      <g filter={`url(#${id}-glow)`}>
        <path d="M37 13.5 A17.5 17.5 0 1 0 50.5 41.5 A14 14 0 1 1 37 13.5 Z" fill={`url(#${id}-gold)`} stroke="#7A4604" strokeWidth="1.1" strokeLinejoin="round" />
        <path d="M37 13.5 A17.5 17.5 0 1 0 50.5 41.5 A14 14 0 1 1 37 13.5 Z" fill="none" stroke={`url(#${id}-goldEdge)`} strokeWidth="0.6" />
        {/* İç kavis ışığı */}
        <path d="M25.5 22.5 C20.8 28.5, 20.8 36.5, 26 42.6" fill="none" stroke="#FFFCE6" strokeOpacity="0.85" strokeWidth="1.7" strokeLinecap="round" />
        <path d="M38.5 15.5 C31.5 16.5, 26 20.5, 24 25" fill="none" stroke="#FFF8C9" strokeOpacity="0.65" strokeWidth="1" strokeLinecap="round" />
        <path d="M46.5 38.5 C47.6 36.6, 48 34.6, 48 33" fill="none" stroke="#FFEFB0" strokeOpacity="0.7" strokeWidth="1" strokeLinecap="round" />
        {/* Altın Yıldız */}
        <polygon points="43,20 45.2,25.2 50.8,25.7 46.5,29.3 47.8,34.8 43,31.9 38.2,34.8 39.5,29.3 35.2,25.7 40.8,25.2" fill={`url(#${id}-gold)`} stroke="#7A4604" strokeWidth="0.9" strokeLinejoin="round" />
        <polygon points="43,21.5 44.5,25.6 43,29.8 41.5,25.6" fill="#FFFBEA" fillOpacity="0.55" />
        <polygon points="36.9,26.2 40.8,25.8 43,29.8" fill="#FFF1B8" fillOpacity="0.4" />
      </g>
      {/* Parıltılar */}
      <path d="M15 22 L15.7 23.8 L17.5 24.5 L15.7 25.2 L15 27 L14.3 25.2 L12.5 24.5 L14.3 23.8 Z" fill="#FFFCE6" />
      <path d="M49 42 L49.6 43.5 L51.1 44.1 L49.6 44.7 L49 46.2 L48.4 44.7 L46.9 44.1 L48.4 43.5 Z" fill="#FFFCE6" />
      <circle cx="19" cy="49" r="0.9" fill="#FFFCE6" opacity="0.85" />
    </svg>
  );
};

// 4. Zikir Tesbihi — Gerçekçi Zümrüt Boncuklar, Altın İmame & Püskül
export const PremiumTesbihBadge = ({ className }: BadgeProps) => {
  const id = uidSafe(useId());
  const beads: Array<[number, number]> = [
    [32, 12.5], [38.6, 13.8], [44.2, 17.4], [47.8, 23], [49, 29.6],
    [47.4, 36], [43.8, 41.2], [38.4, 44.4], [32, 45.4], [25.6, 44.4],
    [20.2, 41.2], [16.6, 36], [15, 29.6], [16.2, 23], [19.8, 17.4], [25.4, 13.8],
  ];
  return (
    <svg viewBox="0 0 64 64" className={cn('w-full h-full', className)}>
      <defs>
        <radialGradient id={`${id}-bg`} cx="42%" cy="32%" r="78%">
          <stop offset="0%" stopColor="#FFFDF6" />
          <stop offset="55%" stopColor="#ECF8EF" />
          <stop offset="100%" stopColor="#BFE6CF" />
        </radialGradient>
        <radialGradient id={`${id}-jade`} cx="32%" cy="26%" r="74%">
          <stop offset="0%" stopColor="#D1FAE5" />
          <stop offset="28%" stopColor="#6EE7B7" />
          <stop offset="62%" stopColor="#059669" />
          <stop offset="100%" stopColor="#022C22" />
        </radialGradient>
        <radialGradient id={`${id}-gold`} cx="34%" cy="28%" r="76%">
          <stop offset="0%" stopColor="#FFFBD6" />
          <stop offset="35%" stopColor="#FDE68A" />
          <stop offset="68%" stopColor="#D9950E" />
          <stop offset="100%" stopColor="#7A4604" />
        </radialGradient>
        <radialGradient id={`${id}-spot`} cx="50%" cy="45%" r="55%">
          <stop offset="0%" stopColor="#FFFFFF" stopOpacity="0.85" />
          <stop offset="100%" stopColor="#FFFFFF" stopOpacity="0" />
        </radialGradient>
        <filter id={`${id}-soft`} x="-30%" y="-30%" width="160%" height="160%">
          <feGaussianBlur stdDeviation="1.4" />
        </filter>
      </defs>
      <circle cx="32" cy="32" r="30" fill={`url(#${id}-bg)`} stroke="#10B981" strokeWidth="2.2" />
      <circle cx="32" cy="31" r="23" fill={`url(#${id}-spot)`} />
      {/* Zemin gölgesi */}
      <ellipse cx="33" cy="55.5" rx="17" ry="3.6" fill="#166534" opacity="0.22" filter={`url(#${id}-soft)`} />
      {/* İpek ip */}
      <ellipse cx="32" cy="29.2" rx="17" ry="16.5" fill="none" stroke="#9CC7AE" strokeWidth="1.6" opacity="0.85" />
      <ellipse cx="32" cy="29.2" rx="17" ry="16.5" fill="none" stroke="#6B8F79" strokeWidth="0.5" strokeDasharray="1.4 1.6" opacity="0.55" />
      {/* Boncuklar */}
      {beads.map(([cx, cy], idx) => (
        <g key={idx}>
          <ellipse cx={cx + 0.6} cy={cy + 0.9} rx="3.9" ry="3.7" fill="#064E3B" opacity="0.35" />
          <circle cx={cx} cy={cy} r="3.75" fill={`url(#${id}-jade)`} stroke="#064E3B" strokeWidth="0.45" />
          <ellipse cx={cx - 1.1} cy={cy - 1.35} rx="1.45" ry="0.95" transform={`rotate(-32 ${cx - 1.1} ${cy - 1.35})`} fill="#FFFFFF" opacity="0.72" />
          <circle cx={cx + 1.35} cy={cy + 1.5} r="0.6" fill="#A7F3D0" opacity="0.45" />
        </g>
      ))}
      {/* Altın ayraç boncukları */}
      <circle cx="32" cy="12.5" r="4.3" fill={`url(#${id}-gold)`} stroke="#7A4604" strokeWidth="0.5" />
      <circle cx="31" cy="11.4" r="1.1" fill="#FFFFFF" opacity="0.7" />
      {/* İmame */}
      <path d="M28.6 45.2 H35.4 L33.8 52.4 H30.2 Z" fill={`url(#${id}-gold)`} stroke="#7A4604" strokeWidth="0.6" />
      <path d="M31 46.4 L31 51.4 M33 46.4 L33 51.4" stroke="#8A5306" strokeWidth="0.5" opacity="0.7" />
      <circle cx="32" cy="45.4" r="3.7" fill={`url(#${id}-gold)`} stroke="#7A4604" strokeWidth="0.55" />
      <circle cx="30.8" cy="44.2" r="1.1" fill="#FFFFFF" opacity="0.75" />
      <path d="M29.8 45.4 H34.2" stroke="#8A5306" strokeWidth="0.5" />
      {/* Püskül */}
      <circle cx="32" cy="52.6" r="1.7" fill={`url(#${id}-gold)`} stroke="#7A4604" strokeWidth="0.45" />
      <g stroke={`url(#${id}-gold)`} strokeWidth="0.9" strokeLinecap="round">
        <path d="M31.2 54 C28.6 56.2, 27.2 58.2, 26.6 60.2" />
        <path d="M31.6 54.2 C30 56.6, 29.4 58.8, 29.2 61" />
        <path d="M32 54.3 V61.4" />
        <path d="M32.4 54.2 C34 56.6, 34.6 58.8, 34.8 61" />
        <path d="M32.8 54 C35.4 56.2, 36.8 58.2, 37.4 60.2" />
      </g>
      <path d="M28.5 55.2 H35.5" stroke="#B8730A" strokeWidth="0.8" />
      {/* Işıltılar */}
      <path d="M12 15 L12.7 16.8 L14.5 17.5 L12.7 18.2 L12 20 L11.3 18.2 L9.5 17.5 L11.3 16.8 Z" fill="#FFFFFF" />
      <circle cx="52" cy="18" r="1" fill="#FFFFFF" />
    </svg>
  );
};

// 5. Kur'an Nuru — Gerçekçi Ahşap Rahle Üzerinde Tezhipli Açık Mushaf
export const PremiumQuranBadge = ({ className }: BadgeProps) => {
  const id = uidSafe(useId());
  return (
    <svg viewBox="0 0 64 64" className={cn('w-full h-full', className)}>
      <defs>
        <radialGradient id={`${id}-bg`} cx="50%" cy="30%" r="78%">
          <stop offset="0%" stopColor="#FFFEF0" />
          <stop offset="38%" stopColor="#DCFCE7" />
          <stop offset="76%" stopColor="#6EE7B7" />
          <stop offset="100%" stopColor="#047857" />
        </radialGradient>
        <radialGradient id={`${id}-glow`} cx="50%" cy="30%" r="55%">
          <stop offset="0%" stopColor="#FFFFFF" stopOpacity="0.95" />
          <stop offset="55%" stopColor="#FEF9C3" stopOpacity="0.45" />
          <stop offset="100%" stopColor="#FEF9C3" stopOpacity="0" />
        </radialGradient>
        <linearGradient id={`${id}-wood`} x1="0%" y1="0%" x2="100%" y2="100%">
          <stop offset="0%" stopColor="#D08A3B" />
          <stop offset="40%" stopColor="#A65A12" />
          <stop offset="100%" stopColor="#5A2E08" />
        </linearGradient>
        <linearGradient id={`${id}-woodTop`} x1="0%" y1="0%" x2="100%" y2="100%">
          <stop offset="0%" stopColor="#E8A85A" />
          <stop offset="100%" stopColor="#9A5410" />
        </linearGradient>
        <linearGradient id={`${id}-gold`} x1="0%" y1="0%" x2="100%" y2="100%">
          <stop offset="0%" stopColor="#FFFBD6" />
          <stop offset="42%" stopColor="#F5C344" />
          <stop offset="100%" stopColor="#8A5306" />
        </linearGradient>
        <linearGradient id={`${id}-pageL`} x1="0%" y1="0%" x2="100%" y2="0%">
          <stop offset="0%" stopColor="#FFFDF4" />
          <stop offset="70%" stopColor="#FBF3DC" />
          <stop offset="100%" stopColor="#E8D9B5" />
        </linearGradient>
        <linearGradient id={`${id}-pageR`} x1="100%" y1="0%" x2="0%" y2="0%">
          <stop offset="0%" stopColor="#FFFDF4" />
          <stop offset="70%" stopColor="#FBF3DC" />
          <stop offset="100%" stopColor="#E3D2AB" />
        </linearGradient>
        <linearGradient id={`${id}-cover`} x1="0%" y1="0%" x2="100%" y2="100%">
          <stop offset="0%" stopColor="#15803D" />
          <stop offset="55%" stopColor="#065F46" />
          <stop offset="100%" stopColor="#022C22" />
        </linearGradient>
        <filter id={`${id}-soft`} x="-30%" y="-30%" width="160%" height="160%">
          <feGaussianBlur stdDeviation="1.3" />
        </filter>
      </defs>
      <circle cx="32" cy="32" r="30" fill={`url(#${id}-bg)`} stroke="#059669" strokeWidth="2.2" />
      <circle cx="32" cy="25" r="27" fill={`url(#${id}-glow)`} />
      {/* Nur ışınları */}
      <g opacity="0.5" fill="#FFFBD0">
        <polygon points="32,6 26,26 30,27" />
        <polygon points="32,6 38,26 34,27" />
        <polygon points="32,6 16,24 12,31" />
        <polygon points="32,6 48,24 52,31" />
      </g>
      {/* Altın Nur yıldızı */}
      <path d="M32 5.5 L33.3 9.2 L37 10.5 L33.3 11.8 L32 15.5 L30.7 11.8 L27 10.5 L30.7 9.2 Z" fill={`url(#${id}-gold)`} stroke="#A5660A" strokeWidth="0.35" />
      {/* Zemin gölgesi */}
      <ellipse cx="32.5" cy="55.5" rx="19" ry="3.4" fill="#064E3B" opacity="0.26" filter={`url(#${id}-soft)`} />

      {/* Ahşap Rahle (X stand) */}
      <path d="M13.5 50.5 L27.5 38.5 L29.2 40.6 L16 52.5 Z" fill={`url(#${id}-wood)`} stroke="#4A2506" strokeWidth="0.6" />
      <path d="M50.5 50.5 L36.5 38.5 L34.8 40.6 L48 52.5 Z" fill={`url(#${id}-wood)`} stroke="#4A2506" strokeWidth="0.6" />
      <path d="M14.5 50.8 L27.8 39.6" stroke="#E8A85A" strokeWidth="0.55" opacity="0.65" />
      <path d="M49.5 50.8 L36.2 39.6" stroke="#E8A85A" strokeWidth="0.55" opacity="0.65" />
      {/* Rahle üst basamak */}
      <path d="M12.5 37.5 L32 41.5 L51.5 37.5 L32 33.5 Z" fill={`url(#${id}-woodTop)`} stroke="#5A2E08" strokeWidth="0.6" />
      <path d="M16 37.3 L32 40.4 L48 37.3" fill="none" stroke="#FFD9A0" strokeOpacity="0.5" strokeWidth="0.5" />

      {/* Yeşil cilt / kapak */}
      <path d="M11.5 29.5 L32 34.5 L52.5 29.5 L52 41.2 L32 46.2 L12 41.2 Z" fill={`url(#${id}-cover)`} stroke="#022C22" strokeWidth="0.8" />
      <path d="M12.4 31 L32 35.7 L51.6 31" fill="none" stroke={`url(#${id}-gold)`} strokeWidth="0.8" />
      <path d="M13.5 39.6 L32 44 L50.5 39.6" fill="none" stroke={`url(#${id}-gold)`} strokeWidth="0.6" strokeDasharray="1.2 1" />

      {/* Sayfalar */}
      <path d="M12.5 22.2 C19.5 19.8, 26.5 21.8, 32 27 V41.4 C26.5 36.2, 19.5 34.8, 12.5 36.8 Z" fill={`url(#${id}-pageL)`} stroke={`url(#${id}-gold)`} strokeWidth="1.3" />
      <path d="M51.5 22.2 C44.5 19.8, 37.5 21.8, 32 27 V41.4 C37.5 36.2, 44.5 34.8, 51.5 36.8 Z" fill={`url(#${id}-pageR)`} stroke={`url(#${id}-gold)`} strokeWidth="1.3" />
      {/* Sayfa kalınlığı */}
      <path d="M13 36.9 C19.5 35, 26.5 36.2, 32 41.4" fill="none" stroke="#C9B583" strokeWidth="0.6" />
      <path d="M51 36.9 C44.5 35, 37.5 36.2, 32 41.4" fill="none" stroke="#C9B583" strokeWidth="0.6" />
      {/* Tezhip çerçeve */}
      <path d="M15.5 24.3 C21 22.8, 26 24.4, 29.6 27.7 V38.4 C26 35.2, 21 34.2, 15.5 35.6 Z" fill="none" stroke={`url(#${id}-gold)`} strokeWidth="0.75" />
      <path d="M48.5 24.3 C43 22.8, 38 24.4, 34.4 27.7 V38.4 C38 35.2, 43 34.2, 48.5 35.6 Z" fill="none" stroke={`url(#${id}-gold)`} strokeWidth="0.75" />
      {/* Başlık tezhibi */}
      <path d="M17.5 26.4 C21 25.4, 24.6 26.4, 27.6 28.6" fill="none" stroke="#D9950E" strokeWidth="0.9" strokeDasharray="1 0.7" />
      <path d="M46.5 26.4 C43 25.4, 39.4 26.4, 36.4 28.6" fill="none" stroke="#D9950E" strokeWidth="0.9" strokeDasharray="1 0.7" />
      <circle cx="32" cy="25.3" r="1.5" fill={`url(#${id}-gold)`} stroke="#8A5306" strokeWidth="0.35" />
      {/* Satırlar (ayet dokusu) */}
      <g stroke="#4B3A1E" strokeWidth="0.85" strokeLinecap="round" opacity="0.75">
        <path d="M17 29.6 C20 28.8, 23 29.4, 26.4 31.4" />
        <path d="M17 32 C20 31.3, 23 31.9, 26.4 33.8" />
        <path d="M17 34.4 C20 33.8, 23 34.4, 26.4 36" />
        <path d="M47 29.6 C44 28.8, 41 29.4, 37.6 31.4" />
        <path d="M47 32 C44 31.3, 41 31.9, 37.6 33.8" />
        <path d="M47 34.4 C44 33.8, 41 34.4, 37.6 36" />
      </g>
      {/* Sayfa ortası gölge */}
      <path d="M32 27 V41.4" stroke="#A48B58" strokeWidth="1.1" opacity="0.45" />
      {/* Kırmızı ayraç */}
      <path d="M32 41.4 V49.4 L30.2 47.9 L28.4 49.6 V41.4 Z" fill="#DC2626" stroke="#7F1D1D" strokeWidth="0.4" />
      <path d="M32 41.4 V49.4 L33.8 47.9 L35.6 49.6 V41.4 Z" fill="#EF4444" stroke="#7F1D1D" strokeWidth="0.4" />
      {/* Tezhip parıltıları */}
      <circle cx="17" cy="18" r="0.9" fill="#FFFBD0" />
      <circle cx="47" cy="17" r="0.8" fill="#FFFBD0" />
      <path d="M11 25 L11.6 26.5 L13.1 27.1 L11.6 27.7 L11 29.2 L10.4 27.7 L8.9 27.1 L10.4 26.5 Z" fill="#FFFBD0" />
    </svg>
  );
};
