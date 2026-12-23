import React, { useId } from 'react';
import { cn } from '@/lib/utils';

type BadgeProps = { className?: string };
const uidSafe = (raw: string) => raw.replace(/[^a-zA-Z0-9_-]/g, '');

// 1. Mescid-i Nebevi — Gerçekçi Yeşil Kubbe, Mermer Şadırvan & Minareler
export const PremiumMescidNebeviBadge = ({ className }: BadgeProps) => {
  const id = uidSafe(useId());
  return (
    <svg viewBox="0 0 64 64" className={cn('w-full h-full', className)}>
      <defs>
        <linearGradient id={`${id}-sky`} x1="0%" y1="0%" x2="0%" y2="100%">
          <stop offset="0%" stopColor="#60A5FA" />
          <stop offset="42%" stopColor="#BAE6FD" />
          <stop offset="78%" stopColor="#FDE8C4" />
          <stop offset="100%" stopColor="#FDBA74" />
        </linearGradient>
        <radialGradient id={`${id}-dome`} cx="34%" cy="24%" r="82%">
          <stop offset="0%" stopColor="#A7F3D0" />
          <stop offset="30%" stopColor="#34D399" />
          <stop offset="66%" stopColor="#059669" />
          <stop offset="100%" stopColor="#022C22" />
        </radialGradient>
        <linearGradient id={`${id}-dome2`} x1="0%" y1="0%" x2="100%" y2="100%">
          <stop offset="0%" stopColor="#6EE7B7" />
          <stop offset="55%" stopColor="#10B981" />
          <stop offset="100%" stopColor="#065F46" />
        </linearGradient>
        <linearGradient id={`${id}-marble`} x1="0%" y1="0%" x2="0%" y2="100%">
          <stop offset="0%" stopColor="#FFFFFF" />
          <stop offset="55%" stopColor="#F8F3E9" />
          <stop offset="100%" stopColor="#D8CBB4" />
        </linearGradient>
        <linearGradient id={`${id}-gold`} x1="0%" y1="0%" x2="100%" y2="100%">
          <stop offset="0%" stopColor="#FFFBD6" />
          <stop offset="42%" stopColor="#F5C344" />
          <stop offset="100%" stopColor="#8A5306" />
        </linearGradient>
        <radialGradient id={`${id}-win`} cx="50%" cy="40%" r="65%">
          <stop offset="0%" stopColor="#FFFDE7" />
          <stop offset="60%" stopColor="#FCD34D" />
          <stop offset="100%" stopColor="#D97706" />
        </radialGradient>
        <filter id={`${id}-soft`} x="-30%" y="-30%" width="160%" height="160%">
          <feGaussianBlur stdDeviation="1.3" />
        </filter>
      </defs>
      <circle cx="32" cy="32" r="30" fill={`url(#${id}-sky)`} stroke="#059669" strokeWidth="2.2" />
      {/* Sıcak sabah ışığı & bulutlar */}
      <circle cx="49" cy="14" r="6" fill="#FFF7CC" opacity="0.7" />
      <g fill="#FFFFFF" opacity="0.8">
        <ellipse cx="17" cy="13.5" rx="7" ry="2.3" />
        <ellipse cx="22.5" cy="12" rx="4.5" ry="2" />
        <ellipse cx="47" cy="24" rx="5.5" ry="2" opacity="0.65" />
      </g>
      {/* Uzak minareler */}
      <g>
        <rect x="14.2" y="19" width="2.6" height="31" rx="1" fill="#F8F3E9" stroke="#B8A98F" strokeWidth="0.45" />
        <rect x="13.6" y="26.4" width="3.8" height="1.5" rx="0.6" fill="#0F766E" />
        <polygon points="14.2,19 15.5,13.4 16.8,19" fill={`url(#${id}-dome2)`} />
        <circle cx="15.5" cy="12.6" r="0.9" fill={`url(#${id}-gold)`} />

        <rect x="47.2" y="19" width="2.6" height="31" rx="1" fill="#F8F3E9" stroke="#B8A98F" strokeWidth="0.45" />
        <rect x="46.6" y="26.4" width="3.8" height="1.5" rx="0.6" fill="#0F766E" />
        <polygon points="47.2,19 48.5,13.4 49.8,19" fill={`url(#${id}-dome2)`} />
        <circle cx="48.5" cy="12.6" r="0.9" fill={`url(#${id}-gold)`} />
      </g>
      {/* Minaresiz ön minareler (kalın) */}
      <g>
        <rect x="20.4" y="24" width="2.2" height="26" rx="0.9" fill={`url(#${id}-marble)`} stroke="#B8A98F" strokeWidth="0.4" />
        <rect x="19.7" y="30" width="3.6" height="1.3" rx="0.5" fill="#0E6B64" />
        <polygon points="20.4,24 21.5,19.4 22.6,24" fill={`url(#${id}-dome2)`} />
        <rect x="41.4" y="24" width="2.2" height="26" rx="0.9" fill={`url(#${id}-marble)`} stroke="#B8A98F" strokeWidth="0.4" />
        <rect x="40.7" y="30" width="3.6" height="1.3" rx="0.5" fill="#0E6B64" />
        <polygon points="41.4,24 42.5,19.4 43.6,24" fill={`url(#${id}-dome2)`} />
      </g>
      {/* Cami gövdesi */}
      <rect x="16" y="38.6" width="32" height="14" rx="1.3" fill={`url(#${id}-marble)`} stroke="#B8A98F" strokeWidth="0.65" />
      <path d="M16 42 H48 M16 45.4 H48" stroke="#E3D8C4" strokeWidth="0.45" />
      {/* Yan kubbecikler */}
      <path d="M17.4 40 A5.5 5 0 0 1 28.4 40 Z" fill={`url(#${id}-dome2)`} stroke="#065F46" strokeWidth="0.4" />
      <path d="M35.6 40 A5.5 5 0 0 1 46.6 40 Z" fill={`url(#${id}-dome2)`} stroke="#065F46" strokeWidth="0.4" />
      {/* Ana yeşil kubbe */}
      <path d="M21.4 39.6 C21.4 28.4, 26.8 24.6, 32 20.8 C37.2 24.6, 42.6 28.4, 42.6 39.6 Z" fill={`url(#${id}-dome)`} stroke="#022C22" strokeWidth="0.6" />
      <path d="M24.6 36.2 C25.2 30.6, 28.6 27.4, 32 25" fill="none" stroke="#D1FAE5" strokeOpacity="0.65" strokeWidth="1.7" strokeLinecap="round" />
      <path d="M28 38.6 C29.4 33.4, 34.6 33.4, 36 38.6" fill="none" stroke="#065F46" strokeOpacity="0.45" strokeWidth="0.7" />
      {/* Alem */}
      <line x1="32" y1="15.4" x2="32" y2="20.8" stroke="#B8730A" strokeWidth="1.3" />
      <circle cx="32" cy="17.8" r="1.4" fill={`url(#${id}-gold)`} />
      <path d="M30.4 13.2 A2.4 2.4 0 1 0 33.8 16.5 A1.9 1.9 0 1 1 30.4 13.2 Z" fill={`url(#${id}-gold)`} />
      {/* Kemerli pencereler */}
      <g fill={`url(#${id}-win)`} stroke="#A48F70" strokeWidth="0.3">
        <path d="M19.4 49.4 V47.4 A1.2 1.2 0 0 1 21.8 47.4 V49.4 Z" />
        <path d="M24 49.4 V47.4 A1.2 1.2 0 0 1 26.4 47.4 V49.4 Z" />
        <path d="M37.6 49.4 V47.4 A1.2 1.2 0 0 1 40 47.4 V49.4 Z" />
        <path d="M42.2 49.4 V47.4 A1.2 1.2 0 0 1 44.6 47.4 V49.4 Z" />
        <path d="M19.4 44.4 V42.6 A1.1 1.1 0 0 1 21.6 42.6 V44.4 Z" />
        <path d="M42.4 44.4 V42.6 A1.1 1.1 0 0 1 44.6 42.6 V44.4 Z" />
      </g>
      {/* Ana kapı */}
      <path d="M28.4 52.4 V46.6 A3.6 3.6 0 0 1 35.6 46.6 V52.4 Z" fill="#0F766E" stroke="#064E3B" strokeWidth="0.55" />
      <path d="M29.8 52.4 V47 A2.2 2.2 0 0 1 34.2 47 V52.4 Z" fill="#FCD34D" fillOpacity="0.3" />
      <path d="M32 43.2 V52.2" stroke="#064E3B" strokeWidth="0.5" />
      {/* Mermer avlu & şemsiyeler */}
      <ellipse cx="32" cy="52.4" rx="24" ry="6" fill="#FFFDF8" stroke="#D8CBB4" strokeWidth="0.7" />
      <path d="M10 51.4 C18 46.8, 46 46.8, 54 51.4" fill="none" stroke="#FFFFFF" strokeWidth="1" opacity="0.8" />
      <g>
        <path d="M12.6 43.4 L11 38.4 H15.2 Z" fill="#FFFDF5" stroke="#B8A98F" strokeWidth="0.35" />
        <ellipse cx="13.1" cy="38.4" rx="3.6" ry="1.2" fill="#FFF8E7" stroke="#B8A98F" strokeWidth="0.35" />
        <line x1="13.1" y1="39.4" x2="13.1" y2="48" stroke="#A48F70" strokeWidth="0.7" />
        <path d="M51.4 43.4 L49.8 38.4 H54 Z" fill="#FFFDF5" stroke="#B8A98F" strokeWidth="0.35" />
        <ellipse cx="51.9" cy="38.4" rx="3.6" ry="1.2" fill="#FFF8E7" stroke="#B8A98F" strokeWidth="0.35" />
        <line x1="51.9" y1="39.4" x2="51.9" y2="48" stroke="#A48F70" strokeWidth="0.7" />
      </g>
      <ellipse cx="32" cy="54.2" rx="21" ry="2.6" fill="#6B5A3E" opacity="0.26" filter={`url(#${id}-soft)`} />
      {/* Kuşlar */}
      <path d="M46 8.6 C47 7.6, 48 7.6, 49 8.6 M49 8.6 C50 7.6, 51 7.6, 52 8.6" fill="none" stroke="#475569" strokeWidth="0.65" strokeLinecap="round" opacity="0.75" />
    </svg>
  );
};

// 2. Mushaf — Gerçekçi Deri Ciltli Tezhipli Kur'an-ı Kerim (Ahşap Rahlede)
export const PremiumMushafBadge = ({ className }: BadgeProps) => {
  const id = uidSafe(useId());
  return (
    <svg viewBox="0 0 64 64" className={cn('w-full h-full', className)}>
      <defs>
        <radialGradient id={`${id}-bg`} cx="50%" cy="30%" r="80%">
          <stop offset="0%" stopColor="#FFFCEB" />
          <stop offset="45%" stopColor="#FDE8B4" />
          <stop offset="100%" stopColor="#D99A2B" />
        </radialGradient>
        <radialGradient id={`${id}-halo`} cx="50%" cy="50%" r="50%">
          <stop offset="0%" stopColor="#FFFFFF" stopOpacity="0.85" />
          <stop offset="100%" stopColor="#FFFFFF" stopOpacity="0" />
        </radialGradient>
        <linearGradient id={`${id}-cover`} x1="0%" y1="0%" x2="100%" y2="100%">
          <stop offset="0%" stopColor="#1F9D55" />
          <stop offset="40%" stopColor="#0B6B3E" />
          <stop offset="78%" stopColor="#064E33" />
          <stop offset="100%" stopColor="#02261A" />
        </linearGradient>
        <linearGradient id={`${id}-spine`} x1="0%" y1="0%" x2="100%" y2="0%">
          <stop offset="0%" stopColor="#02261A" />
          <stop offset="55%" stopColor="#0A5C38" />
          <stop offset="100%" stopColor="#139152" />
        </linearGradient>
        <linearGradient id={`${id}-gold`} x1="0%" y1="0%" x2="100%" y2="100%">
          <stop offset="0%" stopColor="#FFFBD6" />
          <stop offset="38%" stopColor="#F7CE52" />
          <stop offset="72%" stopColor="#C8860A" />
          <stop offset="100%" stopColor="#6B3D03" />
        </linearGradient>
        <linearGradient id={`${id}-pages`} x1="0%" y1="0%" x2="100%" y2="100%">
          <stop offset="0%" stopColor="#FFFDF2" />
          <stop offset="60%" stopColor="#F3E4BF" />
          <stop offset="100%" stopColor="#CBB180" />
        </linearGradient>
        <linearGradient id={`${id}-wood`} x1="0%" y1="0%" x2="100%" y2="100%">
          <stop offset="0%" stopColor="#D69245" />
          <stop offset="50%" stopColor="#9A5410" />
          <stop offset="100%" stopColor="#4A2506" />
        </linearGradient>
        <filter id={`${id}-soft`} x="-30%" y="-30%" width="160%" height="160%">
          <feGaussianBlur stdDeviation="1.4" />
        </filter>
      </defs>
      <circle cx="32" cy="32" r="30" fill={`url(#${id}-bg)`} stroke="#C9850B" strokeWidth="2.2" />
      <circle cx="32" cy="26" r="25" fill={`url(#${id}-halo)`} />
      {/* Işık huzmeleri */}
      <g opacity="0.35" fill="#FFFBD6">
        <polygon points="32,6 21,33 25,34" />
        <polygon points="32,6 43,33 39,34" />
      </g>
      {/* Zemin gölgesi */}
      <ellipse cx="32.5" cy="55.2" rx="20" ry="3.6" fill="#5B3302" opacity="0.32" filter={`url(#${id}-soft)`} />
      {/* Ahşap rahle */}
      <path d="M12.5 51 L29.5 39.5 L31.5 41.8 L15.5 53.4 Z" fill={`url(#${id}-wood)`} stroke="#3C1E04" strokeWidth="0.55" />
      <path d="M51.5 51 L34.5 39.5 L32.5 41.8 L48.5 53.4 Z" fill={`url(#${id}-wood)`} stroke="#3C1E04" strokeWidth="0.55" />
      <path d="M14 50.6 L28.6 40.4" stroke="#F0BA74" strokeWidth="0.6" opacity="0.6" />
      <path d="M50 50.6 L35.4 40.4" stroke="#F0BA74" strokeWidth="0.6" opacity="0.6" />
      <path d="M13 40.4 L30 37.4 L51 40.4 L32 46.2 Z" fill={`url(#${id}-wood)`} stroke="#4A2506" strokeWidth="0.6" />
      {/* Sayfa kenarları (altın yaldız) */}
      <polygon points="18,27 45,27 47,33 46,47 34,51 17,47 16,33" fill={`url(#${id}-pages)`} stroke="#B09A6C" strokeWidth="0.5" />
      <path d="M17.5 45.4 C24 46.8, 30 48.6, 34 50.2 C38 48.6, 43 46.8, 46 45.4" fill="none" stroke="#D7B568" strokeWidth="1" />
      {/* Arka cilt payı / sırt */}
      <path d="M15.4 23.2 C14.4 31, 15, 40.8, 17, 47.6 L21.4 49 L20.6 21.6 Z" fill={`url(#${id}-spine)`} stroke="#02261A" strokeWidth="0.65" />
      {/* Ön kapak */}
      <path d="M18.6 20.4 C25.4 19, 37.6 19, 46.4 20.4 C49 26, 49.4 38, 46.2 47.2 C38.6 49.2, 26.4 49.2, 18.2 47.2 C15.6 38.4, 15.8 26.8, 18.6 20.4 Z" fill={`url(#${id}-cover)`} stroke="#02261A" strokeWidth="0.8" />
      {/* Deri doku */}
      <g stroke="#0E8049" strokeWidth="0.35" opacity="0.5">
        <path d="M22 24.4 C28 23.6, 37 23.6, 43 24.6" />
        <path d="M20.4 29.6 C28 28.8, 37 28.8, 45 29.8" />
        <path d="M19.8 35 C28 34.2, 37 34.2, 45.6 35.2" />
        <path d="M20 40.4 C28 39.8, 37 39.8, 45.2 40.8" />
      </g>
      {/* Altın köşe bezemeleri */}
      <g fill="none" stroke={`url(#${id}-gold)`} strokeWidth="1.1">
        <path d="M21 23.4 C25 22.4, 29 22.2, 32 22.2 C35 22.2, 39 22.4, 43 23.4" strokeDasharray="1.2 0.9" />
        <path d="M20.4 45.4 C24.4 46.4, 29 46.8, 32 46.8 C35 46.8, 39.6 46.4, 43.6 45.4" strokeDasharray="1.2 0.9" />
      </g>
      <rect x="21.4" y="25.4" width="21.2" height="19.6" rx="3" fill="none" stroke={`url(#${id}-gold)`} strokeWidth="1" />
      <rect x="23.4" y="27.4" width="17.2" height="15.6" rx="2.2" fill="none" stroke="#F5CE63" strokeWidth="0.5" strokeDasharray="1.4 1.1" opacity="0.8" />
      {/* Merkez altın madalyon */}
      <circle cx="32" cy="35.2" r="6.7" fill="#0B6B3E" stroke={`url(#${id}-gold)`} strokeWidth="1.3" />
      <circle cx="32" cy="35.2" r="5.1" fill="none" stroke="#F7CE52" strokeWidth="0.55" strokeDasharray="1.2 1" />
      <path d="M34.6 31.8 A4.1 4.1 0 1 0 36.6 37.4 A3.2 3.2 0 1 1 34.6 31.8 Z" fill={`url(#${id}-gold)`} />
      <polygon points="32,32.4 33.2,34.6 35.6,34.9 33.8,36.5 34.3,38.8 32,37.6 29.7,38.8 30.2,36.5 28.4,34.9 30.8,34.6" fill={`url(#${id}-gold)`} />
      {/* Köşe rosetleri */}
      <g fill={`url(#${id}-gold)`}>
        <circle cx="23.2" cy="27.4" r="1.5" />
        <circle cx="40.8" cy="27.4" r="1.5" />
        <circle cx="23.2" cy="43" r="1.5" />
        <circle cx="40.8" cy="43" r="1.5" />
      </g>
      {/* Kırmızı ayraç */}
      <path d="M36.4 20.4 C37.6 14.8, 39.2 11.8, 42.6 10.4 L44.2 12 C40.8 13.4, 39.4 16.4, 38.6 21.8 Z" fill="#DC2626" stroke="#7F1D1D" strokeWidth="0.4" />
      <path d="M42.6 10.4 L45.4 8.8 L45 11.4 L47.4 12.6 L44.6 13.4 L44.2 12 Z" fill="#EF4444" />
      {/* Kapak parlama çizgisi */}
      <path d="M21.4 24 C24 21.4, 27.4 20.8, 30.4 20.8" fill="none" stroke="#7EE7B0" strokeOpacity="0.5" strokeWidth="1.3" strokeLinecap="round" />
      {/* Parıltılar */}
      <path d="M47.6 14.6 L48.3 16.4 L50.1 17.1 L48.3 17.8 L47.6 19.6 L46.9 17.8 L45.1 17.1 L46.9 16.4 Z" fill="#FFFBD6" />
      <circle cx="13" cy="24.6" r="1" fill="#FFFBD6" />
    </svg>
  );
};

// 3. Sadaka Kutusu — Gerçekçi Zümrüt Bağış Kutusu, Altın Kaplama & Paralar
export const PremiumSadakaBadge = ({ className }: BadgeProps) => {
  const id = uidSafe(useId());
  return (
    <svg viewBox="0 0 64 64" className={cn('w-full h-full', className)}>
      <defs>
        <radialGradient id={`${id}-bg`} cx="44%" cy="28%" r="78%">
          <stop offset="0%" stopColor="#FFF9ED" />
          <stop offset="50%" stopColor="#FBE0B4" />
          <stop offset="100%" stopColor="#DA9A3E" />
        </radialGradient>
        <linearGradient id={`${id}-box`} x1="0%" y1="0%" x2="100%" y2="100%">
          <stop offset="0%" stopColor="#34D399" />
          <stop offset="38%" stopColor="#10B981" />
          <stop offset="72%" stopColor="#047857" />
          <stop offset="100%" stopColor="#022C22" />
        </linearGradient>
        <linearGradient id={`${id}-boxTop`} x1="0%" y1="0%" x2="100%" y2="100%">
          <stop offset="0%" stopColor="#A7F3D0" />
          <stop offset="100%" stopColor="#059669" />
        </linearGradient>
        <linearGradient id={`${id}-side`} x1="0%" y1="0%" x2="100%" y2="100%">
          <stop offset="0%" stopColor="#065F46" />
          <stop offset="100%" stopColor="#01261C" />
        </linearGradient>
        <linearGradient id={`${id}-gold`} x1="0%" y1="0%" x2="100%" y2="100%">
          <stop offset="0%" stopColor="#FFFBD6" />
          <stop offset="36%" stopColor="#F9CE52" />
          <stop offset="70%" stopColor="#CB8609" />
          <stop offset="100%" stopColor="#7A4506" />
        </linearGradient>
        <radialGradient id={`${id}-coin`} cx="34%" cy="28%" r="74%">
          <stop offset="0%" stopColor="#FFFDE7" />
          <stop offset="35%" stopColor="#FCE07A" />
          <stop offset="70%" stopColor="#E0A21A" />
          <stop offset="100%" stopColor="#8A5306" />
        </radialGradient>
        <filter id={`${id}-soft`} x="-30%" y="-30%" width="160%" height="160%">
          <feGaussianBlur stdDeviation="1.3" />
        </filter>
      </defs>
      <circle cx="32" cy="32" r="30" fill={`url(#${id}-bg)`} stroke="#C9760A" strokeWidth="2.2" />
      <circle cx="32" cy="27" r="24" fill="#FFFFFF" opacity="0.28" />
      {/* Zemin gölgesi */}
      <ellipse cx="33" cy="52.2" rx="21" ry="5" fill="#7A4506" opacity="0.3" filter={`url(#${id}-soft)`} />
      {/* Kutu gövdesi (3D) */}
      <polygon points="14.5,29.5 24,24.4 49.5,29.5 49.5,47.2 40,53 14.5,47.2" fill={`url(#${id}-side)`} stroke="#01261C" strokeWidth="0.8" strokeLinejoin="round" />
      <polygon points="24.4,26.4 49.5,31.2 49.5,47.2 40,53 24.4,47.4" fill={`url(#${id}-box)`} stroke="#01261C" strokeWidth="0.7" strokeLinejoin="round" />
      <polygon points="14.5,29.5 24,24.4 49.5,29.5 40,34.4" fill={`url(#${id}-boxTop)`} stroke="#03543F" strokeWidth="0.7" strokeLinejoin="round" />
      {/* Altın kuşak */}
      <polygon points="14.5,36.6 24.4,32.4 49.5,37 49.5,40.4 24.4,35.8 14.5,39.8" fill={`url(#${id}-gold)`} stroke="#6B3D03" strokeWidth="0.35" />
      <polygon points="14.5,39.8 24.4,35.8 24.4,32.4 14.5,36.6" fill="#B8730A" opacity="0.5" />
      {/* Para yarığı */}
      <polygon points="28.6,27.6 39.6,29.8 36.4,31.7 25.6,29.6" fill="#02261A" stroke="#065F46" strokeWidth="0.5" />
      {/* Gövde kalp + el motifi */}
      <path d="M32.6 43.8 C31 42, 28.6 41, 28.6 38.8 C28.6 37.5, 29.7 36.6, 30.9 36.6 C31.8 36.6, 32.4 37.1, 32.8 37.8 C33.2 37.1, 33.8 36.6, 34.7 36.6 C35.9 36.6, 37 37.5, 37 38.8 C37 41, 34.4 42, 32.6 43.8 Z" fill="#FDE68A" stroke="#B8730A" strokeWidth="0.4" />
      <path d="M24.4 39.4 L29 41.2 M41 41.6 L44.4 42.8" stroke="#6EE7B7" strokeWidth="0.6" opacity="0.55" />
      {/* Altın köşe kaplamaları */}
      <g fill={`url(#${id}-gold)`} stroke="#6B3D03" strokeWidth="0.25">
        <polygon points="24.4,47.4 28,49 28,47 24.4,45.4" opacity="0.8" />
        <polygon points="49.5,43.4 45.8,45.2 45.8,47.2 49.5,45.4" opacity="0.8" />
      </g>
      {/* Uçuşan altın paralar */}
      <g>
        <circle cx="21.6" cy="17.4" r="4.3" fill={`url(#${id}-coin)`} stroke="#7A4506" strokeWidth="0.7" />
        <circle cx="21.6" cy="17.4" r="3" fill="none" stroke="#FFF3B0" strokeWidth="0.5" strokeDasharray="1 1" />
        <text x="21.6" y="19.2" fontFamily="Arial, sans-serif" fontSize="4.4" fontWeight="900" fill="#7A4506" textAnchor="middle">₺</text>
        <circle cx="32.2" cy="17.2" r="4.8" fill={`url(#${id}-coin)`} stroke="#7A4506" strokeWidth="0.75" />
        <circle cx="32.2" cy="17.2" r="3.4" fill="none" stroke="#FFF3B0" strokeWidth="0.5" strokeDasharray="1 1" />
        <path d="M32.2 14.4 L33.1 16.3 L35.2 16.5 L33.6 17.9 L34.1 20 L32.2 18.9 L30.3 20 L30.8 17.9 L29.2 16.5 L31.3 16.3 Z" fill="#7A4506" />
        <circle cx="42.8" cy="18.8" r="4" fill={`url(#${id}-coin)`} stroke="#7A4506" strokeWidth="0.7" />
        <circle cx="42.8" cy="18.8" r="2.8" fill="none" stroke="#FFF3B0" strokeWidth="0.45" strokeDasharray="1 1" />
        <text x="42.8" y="20.5" fontFamily="Arial, sans-serif" fontSize="4.2" fontWeight="900" fill="#7A4506" textAnchor="middle">₺</text>
      </g>
      {/* Pırıltılar */}
      <path d="M48 10 L48.7 11.8 L50.5 12.5 L48.7 13.2 L48 15 L47.3 13.2 L45.5 12.5 L47.3 11.8 Z" fill="#FFFBD6" />
      <circle cx="14" cy="22" r="1" fill="#FFFFFF" />
      <path d="M11 43 L11.6 44.5 L13.1 45.1 L11.6 45.7 L11 47.2 L10.4 45.7 L8.9 45.1 L10.4 44.5 Z" fill="#FFFBD6" opacity="0.9" />
    </svg>
  );
};

// 4. Ramazan Davulu — Gerçekçi Kırmızı Lake Davul, Pirinç Çember & Tokmaklar
export const PremiumRamazanDavuluBadge = ({ className }: BadgeProps) => {
  const id = uidSafe(useId());
  return (
    <svg viewBox="0 0 64 64" className={cn('w-full h-full', className)}>
      <defs>
        <radialGradient id={`${id}-bg`} cx="50%" cy="34%" r="82%">
          <stop offset="0%" stopColor="#3B2F78" />
          <stop offset="48%" stopColor="#1E1B4B" />
          <stop offset="100%" stopColor="#070A1C" />
        </radialGradient>
        <linearGradient id={`${id}-drum`} x1="0%" y1="0%" x2="100%" y2="0%">
          <stop offset="0%" stopColor="#6B0F0F" />
          <stop offset="22%" stopColor="#B91C1C" />
          <stop offset="46%" stopColor="#F87171" />
          <stop offset="68%" stopColor="#DC2626" />
          <stop offset="100%" stopColor="#5E0B0B" />
        </linearGradient>
        <linearGradient id={`${id}-rim`} x1="0%" y1="0%" x2="100%" y2="0%">
          <stop offset="0%" stopColor="#7A4506" />
          <stop offset="28%" stopColor="#E2A41A" />
          <stop offset="50%" stopColor="#FFF3B0" />
          <stop offset="76%" stopColor="#D9950E" />
          <stop offset="100%" stopColor="#6B3D03" />
        </linearGradient>
        <radialGradient id={`${id}-head`} cx="42%" cy="36%" r="68%">
          <stop offset="0%" stopColor="#FFFDF2" />
          <stop offset="58%" stopColor="#F3E3C0" />
          <stop offset="100%" stopColor="#C6A874" />
        </radialGradient>
        <linearGradient id={`${id}-stick`} x1="0%" y1="100%" x2="100%" y2="0%">
          <stop offset="0%" stopColor="#5A2E08" />
          <stop offset="50%" stopColor="#C98A3A" />
          <stop offset="100%" stopColor="#F0C27A" />
        </linearGradient>
        <radialGradient id={`${id}-moon`} cx="35%" cy="30%" r="70%">
          <stop offset="0%" stopColor="#FFFDE7" />
          <stop offset="55%" stopColor="#FDE047" />
          <stop offset="100%" stopColor="#D97706" />
        </radialGradient>
        <filter id={`${id}-glow`} x="-40%" y="-40%" width="180%" height="180%">
          <feGaussianBlur stdDeviation="1.6" result="b" />
          <feMerge>
            <feMergeNode in="b" />
            <feMergeNode in="SourceGraphic" />
          </feMerge>
        </filter>
        <filter id={`${id}-soft`} x="-30%" y="-30%" width="160%" height="160%">
          <feGaussianBlur stdDeviation="1.4" />
        </filter>
      </defs>
      <circle cx="32" cy="32" r="30" fill={`url(#${id}-bg)`} stroke="#F59E0B" strokeWidth="2.2" />
      {/* Gece yıldızları & fener bokeh */}
      <g fill="#FDE68A">
        <circle cx="12" cy="14" r="0.9" opacity="0.85" />
        <circle cx="49" cy="11" r="1.1" opacity="0.85" />
        <circle cx="52" cy="22" r="0.8" opacity="0.7" />
        <circle cx="10" cy="30" r="1.2" opacity="0.35" />
        <circle cx="51" cy="43" r="1.4" opacity="0.4" />
        <circle cx="14" cy="47" r="1.1" opacity="0.4" />
      </g>
      {/* Hilal */}
      <path d="M47 13.5 A6 6 0 1 0 53 22 A4.6 4.6 0 1 1 47 13.5 Z" fill={`url(#${id}-moon)`} filter={`url(#${id}-glow)`} />
      {/* Tokmaklar (arkada çapraz) */}
      <line x1="10" y1="43" x2="45" y2="12" stroke="#3C1E04" strokeWidth="3" strokeLinecap="round" />
      <line x1="10" y1="43" x2="45" y2="12" stroke={`url(#${id}-stick)`} strokeWidth="1.9" strokeLinecap="round" />
      <circle cx="46.6" cy="10.6" r="3.2" fill={`url(#${id}-stick)`} stroke="#3C1E04" strokeWidth="0.5" />
      <line x1="54" y1="43" x2="19" y2="12" stroke="#3C1E04" strokeWidth="3" strokeLinecap="round" />
      <line x1="54" y1="43" x2="19" y2="12" stroke={`url(#${id}-stick)`} strokeWidth="1.9" strokeLinecap="round" />
      <circle cx="17.4" cy="10.6" r="3.2" fill={`url(#${id}-stick)`} stroke="#3C1E04" strokeWidth="0.5" />
      {/* Altın püsküller */}
      <path d="M47.6 13 C49.4 15.4, 49.6 17.6, 48.4 19.6 M45.8 12 C47.4 14.4, 47.6 16.6, 46.4 18.4" fill="none" stroke="#FDE047" strokeWidth="1" strokeLinecap="round" />
      <path d="M16.4 13 C14.6 15.4, 14.4 17.6, 15.6 19.6 M18.2 12 C16.6 14.4, 16.4 16.6, 17.6 18.4" fill="none" stroke="#FDE047" strokeWidth="1" strokeLinecap="round" />

      {/* Zemin gölgesi */}
      <ellipse cx="32" cy="53.4" rx="21" ry="4" fill="#020617" opacity="0.55" filter={`url(#${id}-soft)`} />
      {/* Davul üst deri (arka) */}
      <ellipse cx="32" cy="20" rx="16.5" ry="5.6" fill={`url(#${id}-head)`} stroke="#8A6D3B" strokeWidth="0.7" />
      <ellipse cx="32" cy="20" rx="13" ry="3.9" fill="none" stroke="#D6BE90" strokeWidth="0.5" strokeDasharray="1.4 1.4" />
      {/* Davul gövdesi */}
      <path d="M15.5 20 V41.4 C15.5 47.2, 48.5 47.2, 48.5 41.4 V20 C48.5 26.6, 15.5 26.6, 15.5 20 Z" fill={`url(#${id}-drum)`} stroke="#4A0808" strokeWidth="0.9" />
      {/* Deri üzerine vurgu */}
      <path d="M17 20 C17 25.6, 47 25.6, 47 20" fill="none" stroke="#FFFFFF" strokeOpacity="0.25" strokeWidth="0.7" />
      {/* Pirinç üst çember */}
      <path d="M15.2 20.4 C15.2 26.8, 48.8 26.8, 48.8 20.4 L48.8 23.4 C48.8 29.8, 15.2 29.8, 15.2 23.4 Z" fill={`url(#${id}-rim)`} stroke="#6B3D03" strokeWidth="0.55" />
      {/* Alt pirinç çember */}
      <path d="M15.4 38.4 C15.4 44.6, 48.6 44.6, 48.6 38.4 L48.6 41.4 C48.6 47.8, 15.4 47.8, 15.4 41.4 Z" fill={`url(#${id}-rim)`} stroke="#6B3D03" strokeWidth="0.55" />
      <path d="M16.6 40.4 C22 43.4, 42 43.4, 47.4 40.4" fill="none" stroke="#FFF7CC" strokeOpacity="0.6" strokeWidth="0.6" />
      {/* Altın perçinler */}
      <g fill="#FFF3B0" stroke="#6B3D03" strokeWidth="0.25">
        <circle cx="18.4" cy="24" r="0.9" />
        <circle cx="24.4" cy="25.8" r="0.9" />
        <circle cx="32" cy="26.4" r="0.9" />
        <circle cx="39.6" cy="25.8" r="0.9" />
        <circle cx="45.6" cy="24" r="0.9" />
        <circle cx="19" cy="42.6" r="0.8" />
        <circle cx="32" cy="45" r="0.8" />
        <circle cx="45" cy="42.6" r="0.8" />
      </g>
      {/* İp örgüsü */}
      <g stroke="#FDE68A" strokeWidth="1.05" strokeLinecap="round" fill="none">
        <path d="M19.8 28 L26.4 37.6 L21.6 41" />
        <path d="M27 28.8 L32.6 38.4 L28.4 42.6" />
        <path d="M34 28.8 L38.4 38.4 L35 42.6" />
        <path d="M40.4 28.4 L44.4 37.8 L41 41" />
      </g>
      <g stroke="#8A5306" strokeWidth="0.4" fill="none" opacity="0.65">
        <path d="M19.8 29 L26.4 38.6 M27 29.8 L32.6 39.4 M34 29.8 L38.4 39.4 M40.4 29.4 L44.4 38.8" />
      </g>
      {/* Gövde parlama & süs madalyonu */}
      <path d="M19 31.4 C18.8 35.4, 19.2 38.6, 20.4 41" fill="none" stroke="#FFB4B4" strokeOpacity="0.55" strokeWidth="1.5" strokeLinecap="round" />
      <path d="M45 31.4 C45.2 35.4, 44.8 38.6, 43.6 41" fill="none" stroke="#FFD6D6" strokeOpacity="0.28" strokeWidth="1" strokeLinecap="round" />
      <circle cx="32" cy="35.4" r="2.1" fill="#FDE047" stroke="#7A4506" strokeWidth="0.5" />
      <path d="M32 33.8 L32.5 35 L33.8 35.2 L32.8 36.1 L33.1 37.4 L32 36.7 L30.9 37.4 L31.2 36.1 L30.2 35.2 L31.5 35 Z" fill="#7A4506" />
      {/* Parıltı */}
      <path d="M50 31 L50.6 32.5 L52.1 33.1 L50.6 33.7 L50 35.2 L49.4 33.7 L47.9 33.1 L49.4 32.5 Z" fill="#FFFBD6" opacity="0.9" />
    </svg>
  );
};

// 5. Zekât Altını — Gerçekçi Altın Sikkeler, İşlemeli Kenarlar & Bereket Kesesi
export const PremiumZekatAltiniBadge = ({ className }: BadgeProps) => {
  const id = uidSafe(useId());
  return (
    <svg viewBox="0 0 64 64" className={cn('w-full h-full', className)}>
      <defs>
        <radialGradient id={`${id}-bg`} cx="42%" cy="30%" r="80%">
          <stop offset="0%" stopColor="#FFFEF2" />
          <stop offset="48%" stopColor="#FBE6A8" />
          <stop offset="100%" stopColor="#D49A22" />
        </radialGradient>
        <radialGradient id={`${id}-coin`} cx="34%" cy="26%" r="76%">
          <stop offset="0%" stopColor="#FFFDE7" />
          <stop offset="28%" stopColor="#FCE892" />
          <stop offset="58%" stopColor="#E6A81C" />
          <stop offset="84%" stopColor="#B8730A" />
          <stop offset="100%" stopColor="#7A4506" />
        </radialGradient>
        <linearGradient id={`${id}-coinEdge`} x1="0%" y1="0%" x2="100%" y2="0%">
          <stop offset="0%" stopColor="#8A5306" />
          <stop offset="35%" stopColor="#F3C244" />
          <stop offset="65%" stopColor="#C8860A" />
          <stop offset="100%" stopColor="#6B3D03" />
        </linearGradient>
        <linearGradient id={`${id}-gold`} x1="0%" y1="0%" x2="100%" y2="100%">
          <stop offset="0%" stopColor="#FFFBD6" />
          <stop offset="40%" stopColor="#F5C344" />
          <stop offset="100%" stopColor="#8A5306" />
        </linearGradient>
        <linearGradient id={`${id}-pouch`} x1="0%" y1="0%" x2="100%" y2="100%">
          <stop offset="0%" stopColor="#34D399" />
          <stop offset="45%" stopColor="#0F766E" />
          <stop offset="100%" stopColor="#022C22" />
        </linearGradient>
        <filter id={`${id}-soft`} x="-30%" y="-30%" width="160%" height="160%">
          <feGaussianBlur stdDeviation="1.3" />
        </filter>
      </defs>
      <circle cx="32" cy="32" r="30" fill={`url(#${id}-bg)`} stroke="#B8730A" strokeWidth="2.2" />
      <circle cx="32" cy="26" r="25" fill="#FFFFFF" opacity="0.32" />
      {/* Zemin gölgesi */}
      <ellipse cx="32.5" cy="52" rx="21" ry="4.8" fill="#7A4506" opacity="0.32" filter={`url(#${id}-soft)`} />
      {/* Arka yeşil kese */}
      <path d="M35.4 22.6 C39.4 19.4, 47 20.4, 50.4 26.6 C53 32.6, 52.4 40.4, 47.6 44.6 C43 48.4, 35.4 48, 32.2 44 C30 40, 31 34, 32.2 29.4 Z" fill={`url(#${id}-pouch)`} stroke="#01261C" strokeWidth="0.7" />
      <path d="M37 24.2 C40.4 22, 45.6 22.6, 48.6 27.2" fill="none" stroke="#6EE7B7" strokeOpacity="0.5" strokeWidth="1.2" strokeLinecap="round" />
      <path d="M35.4 22.6 C39 21.4, 44.4 21.2, 47.4 22.8 L46.4 25.2 C43.4 23.8, 39 24, 36.2 25.2 Z" fill="#065F46" stroke="#01261C" strokeWidth="0.5" />
      <path d="M38.4 23.5 C41 22.8, 43.6 22.8, 45.6 23.4" fill="none" stroke="#FDE047" strokeWidth="1.1" strokeLinecap="round" />
      <path d="M44.4 23.4 C46.6 25, 47.4 27, 45.4 28.4 M46.8 23.6 C49 25.4, 49.6 27.4, 47.6 28.8" fill="none" stroke="#FDE047" strokeWidth="0.8" strokeLinecap="round" />
      <circle cx="43.4" cy="35.4" r="4.2" fill="none" stroke="#FDE68A" strokeWidth="0.7" opacity="0.55" />
      <path d="M43.4 32.4 L44.2 34.6 L46.4 34.8 L44.8 36.3 L45.3 38.4 L43.4 37.3 L41.5 38.4 L42 36.3 L40.4 34.8 L42.6 34.6 Z" fill="#FDE68A" opacity="0.65" />

      {/* Altın para yığını */}
      <g>
        <ellipse cx="22.4" cy="46.4" rx="12.4" ry="4.4" fill="#8A5306" />
        <ellipse cx="22.4" cy="44.8" rx="12.4" ry="4.4" fill={`url(#${id}-coinEdge)`} stroke="#6B3D03" strokeWidth="0.45" />
        <ellipse cx="22.4" cy="42.4" rx="12.4" ry="4.4" fill={`url(#${id}-coinEdge)`} stroke="#6B3D03" strokeWidth="0.45" />
        <ellipse cx="22.4" cy="40" rx="12.4" ry="4.4" fill={`url(#${id}-coinEdge)`} stroke="#6B3D03" strokeWidth="0.45" />
        <ellipse cx="22.4" cy="37.6" rx="12.4" ry="4.4" fill={`url(#${id}-coin)`} stroke="#6B3D03" strokeWidth="0.5" />
        <ellipse cx="22.4" cy="37.6" rx="9.4" ry="3.2" fill="none" stroke="#FFF3B0" strokeOpacity="0.65" strokeWidth="0.45" strokeDasharray="1.1 1" />
        <g stroke="#7A4506" strokeWidth="0.6" opacity="0.65">
          <path d="M11.6 42.7 H33.2 M11.4 45.1 H33.4" />
        </g>
      </g>

      {/* Ön büyük sikke */}
      <circle cx="37.4" cy="35.4" r="14" fill="#7A4506" opacity="0.4" filter={`url(#${id}-soft)`} />
      <circle cx="36.8" cy="34.4" r="14" fill={`url(#${id}-coin)`} stroke="#6B3D03" strokeWidth="1.1" />
      <circle cx="36.8" cy="34.4" r="12" fill="none" stroke="#FFF7CC" strokeOpacity="0.85" strokeWidth="0.8" />
      <circle cx="36.8" cy="34.4" r="10.6" fill="none" stroke="#8A5306" strokeWidth="0.45" strokeDasharray="1.3 1.2" />
      {/* Kabartma hilal & yıldız */}
      <path d="M38.6 28.4 A6 6 0 1 0 41.6 37.8 A4.7 4.7 0 1 1 38.6 28.4 Z" fill="#8A5306" />
      <path d="M37.4 30 C39.6 29.4, 41.6 30.6, 42.4 32.4" fill="none" stroke="#FFF7CC" strokeWidth="0.7" strokeLinecap="round" opacity="0.8" />
      <path d="M36.8 31.6 L37.8 34 L40.3 34.3 L38.4 36 L39 38.4 L36.8 37.1 L34.6 38.4 L35.2 36 L33.3 34.3 L35.8 34 Z" fill="#8A5306" />
      {/* Sikke ışık yansıması */}
      <path d="M26.6 28.4 C28.4 25.4, 31.6 23.8, 34.6 24" fill="none" stroke="#FFFFFF" strokeOpacity="0.75" strokeWidth="1.5" strokeLinecap="round" />
      <path d="M42 42.6 C43.8 41.4, 45 39.8, 45.6 38" fill="none" stroke="#FFFBEA" strokeOpacity="0.5" strokeWidth="0.9" strokeLinecap="round" />

      {/* Uçuşan küçük paralar */}
      <circle cx="15.4" cy="24" r="4.1" fill={`url(#${id}-coin)`} stroke="#6B3D03" strokeWidth="0.7" />
      <circle cx="15.4" cy="24" r="2.9" fill="none" stroke="#FFF3B0" strokeWidth="0.45" strokeDasharray="1 1" />
      <text x="15.4" y="25.7" fontFamily="Arial, sans-serif" fontSize="4.2" fontWeight="900" fill="#7A4506" textAnchor="middle">₺</text>
      <circle cx="27.4" cy="16.4" r="3.3" fill={`url(#${id}-coin)`} stroke="#6B3D03" strokeWidth="0.6" />
      <path d="M27.4 15.2 V17.6 M26.2 16.1 H28.6 M26.2 17 H28.6" stroke="#7A4506" strokeWidth="0.7" strokeLinecap="round" />
      {/* Işıltılar */}
      <path d="M49 12.4 L49.7 14.2 L51.5 14.9 L49.7 15.6 L49 17.4 L48.3 15.6 L46.5 14.9 L48.3 14.2 Z" fill="#FFFBD6" />
      <path d="M46 46.4 L46.6 47.9 L48.1 48.5 L46.6 49.1 L46 50.6 L45.4 49.1 L43.9 48.5 L45.4 47.9 Z" fill="#FFFBD6" />
      <circle cx="13" cy="36" r="0.9" fill="#FFFBD6" />
    </svg>
  );
};

// 6. Cennet Kapısı — Gerçekçi Işık Saçan Altın Kapı, Arapça Süsleme & İnciler
export const PremiumCennetKapisiBadge = ({ className }: BadgeProps) => {
  const id = uidSafe(useId());
  return (
    <svg viewBox="0 0 64 64" className={cn('w-full h-full', className)}>
      <defs>
        <linearGradient id={`${id}-sky`} x1="0%" y1="0%" x2="0%" y2="100%">
          <stop offset="0%" stopColor="#38BDF8" />
          <stop offset="42%" stopColor="#93C5FD" />
          <stop offset="76%" stopColor="#FDE68A" />
          <stop offset="100%" stopColor="#FB923C" />
        </linearGradient>
        <radialGradient id={`${id}-light`} cx="50%" cy="58%" r="60%">
          <stop offset="0%" stopColor="#FFFFFF" />
          <stop offset="38%" stopColor="#FFFDE7" />
          <stop offset="68%" stopColor="#FDE68A" stopOpacity="0.85" />
          <stop offset="100%" stopColor="#F59E0B" stopOpacity="0.2" />
        </radialGradient>
        <linearGradient id={`${id}-gold`} x1="0%" y1="0%" x2="100%" y2="100%">
          <stop offset="0%" stopColor="#FFFBD6" />
          <stop offset="28%" stopColor="#FCE07A" />
          <stop offset="56%" stopColor="#E2A116" />
          <stop offset="80%" stopColor="#B8730A" />
          <stop offset="100%" stopColor="#6B3D03" />
        </linearGradient>
        <linearGradient id={`${id}-door`} x1="0%" y1="0%" x2="100%" y2="100%">
          <stop offset="0%" stopColor="#F7CE52" />
          <stop offset="45%" stopColor="#C8860A" />
          <stop offset="100%" stopColor="#6B3D03" />
        </linearGradient>
        <filter id={`${id}-glow`} x="-40%" y="-40%" width="180%" height="180%">
          <feGaussianBlur stdDeviation="1.5" result="b" />
          <feMerge>
            <feMergeNode in="b" />
            <feMergeNode in="SourceGraphic" />
          </feMerge>
        </filter>
        <filter id={`${id}-soft`} x="-30%" y="-30%" width="160%" height="160%">
          <feGaussianBlur stdDeviation="1.4" />
        </filter>
      </defs>
      <circle cx="32" cy="32" r="30" fill={`url(#${id}-sky)`} stroke="#F59E0B" strokeWidth="2.2" />
      {/* Bulutlar */}
      <g fill="#FFFFFF" opacity="0.82">
        <ellipse cx="14" cy="16" rx="7" ry="2.6" />
        <ellipse cx="20" cy="14.6" rx="4.4" ry="2.2" />
        <ellipse cx="50" cy="15.6" rx="6.4" ry="2.4" />
        <ellipse cx="46.4" cy="14.2" rx="4" ry="2" />
      </g>
      {/* Işık huzmeleri */}
      <g opacity="0.6" fill="#FFFDE7">
        <polygon points="32,10 12,48 20,54" />
        <polygon points="32,10 52,48 44,54" />
        <polygon points="32,10 24,52 40,52" />
      </g>
      <circle cx="32" cy="34" r="23" fill={`url(#${id}-light)`} filter={`url(#${id}-glow)`} />
      {/* Zemin gölgesi */}
      <ellipse cx="32" cy="53.4" rx="21" ry="4" fill="#7A4506" opacity="0.35" filter={`url(#${id}-soft)`} />
      {/* Altın basamaklar */}
      <path d="M17 51.4 H47 L49 54.4 H15 Z" fill={`url(#${id}-gold)`} stroke="#6B3D03" strokeWidth="0.6" />
      <path d="M20 48.6 H44 L46.4 51.4 H17.6 Z" fill={`url(#${id}-door)`} stroke="#6B3D03" strokeWidth="0.55" />
      <path d="M19.6 50 H45" stroke="#FFF3B0" strokeOpacity="0.6" strokeWidth="0.7" />

      {/* Dış sivri kemer */}
      <path d="M14.4 51.2 V29.4 C14.4 20.8, 23.6 15.2, 32 9.6 C40.4 15.2, 49.6 20.8, 49.6 29.4 V51.2 Z" fill="none" stroke="#6B3D03" strokeWidth="4.6" strokeLinejoin="round" />
      <path d="M14.4 51.2 V29.4 C14.4 20.8, 23.6 15.2, 32 9.6 C40.4 15.2, 49.6 20.8, 49.6 29.4 V51.2 Z" fill="none" stroke={`url(#${id}-gold)`} strokeWidth="3.6" strokeLinejoin="round" />
      <path d="M17 49.6 V30 C17 22.6, 25 17.4, 32 12.8 C39 17.4, 47 22.6, 47 30 V49.6" fill="none" stroke="#FFFBD6" strokeOpacity="0.7" strokeWidth="0.7" />
      {/* Kemer üst süs (tepelik) */}
      <circle cx="32" cy="8.2" r="3" fill={`url(#${id}-gold)`} stroke="#6B3D03" strokeWidth="0.5" />
      <path d="M32 5.6 L32.7 7.4 L34.5 8.1 L32.7 8.8 L32 10.6 L31.3 8.8 L29.5 8.1 L31.3 7.4 Z" fill="#FFFDF2" />
      {/* Kemer mukarnas dişleri */}
      <g fill="#7A4506" opacity="0.7">
        <path d="M24 21.6 L27.4 18.8 L30.8 22.2 L27.4 21 Z" />
        <path d="M40 21.6 L36.6 18.8 L33.2 22.2 L36.6 21 Z" />
      </g>

      {/* Kapı kanatları */}
      <path d="M19 50.4 V30.4 C19 25.6, 25.6 21.4, 32 17.8 V50.4 Z" fill={`url(#${id}-door)`} stroke="#6B3D03" strokeWidth="0.85" />
      <path d="M45 50.4 V30.4 C45 25.6, 38.4 21.4, 32 17.8 V50.4 Z" fill={`url(#${id}-door)`} stroke="#6B3D03" strokeWidth="0.85" />
      {/* Kapı içi arapça geometrik kabartma */}
      <g fill="none" stroke="#FFE9A0" strokeWidth="0.6" opacity="0.8">
        <path d="M21.4 48.6 V31 C21.4 27, 26.4 23.6, 30.6 21.4" />
        <path d="M42.6 48.6 V31 C42.6 27, 37.6 23.6, 33.4 21.4" />
        <path d="M23 46.4 V32 C23 28.8, 26.8 26, 30.4 24" />
        <path d="M41 46.4 V32 C41 28.8, 37.2 26, 33.6 24" />
        <path d="M25 38 C27 36, 28.6 37, 29.6 39 C27.6 40.4, 25.6 40, 25 38 Z" />
        <path d="M39 38 C37 36, 35.4 37, 34.4 39 C36.4 40.4, 38.4 40, 39 38 Z" />
        <path d="M25 43.4 C27 41.6, 29 42.4, 29.8 44.2 C27.8 45.4, 25.8 45, 25 43.4 Z" />
        <path d="M39 43.4 C37 41.6, 35 42.4, 34.2 44.2 C36.2 45.4, 38.2 45, 39 43.4 Z" />
      </g>
      {/* Kapı kolları (altın halkalar) */}
      <circle cx="29.4" cy="38.4" r="1.5" fill="none" stroke="#FFF7CC" strokeWidth="0.8" />
      <circle cx="34.6" cy="38.4" r="1.5" fill="none" stroke="#FFF7CC" strokeWidth="0.8" />
      <circle cx="29.4" cy="38.4" r="0.5" fill="#6B3D03" />
      <circle cx="34.6" cy="38.4" r="0.5" fill="#6B3D03" />
      {/* İçeriden taşan ışık */}
      <path d="M32 50.4 V22.4" stroke="#FFFDE7" strokeWidth="1.5" strokeLinecap="round" opacity="0.9" />
      <ellipse cx="32" cy="39" rx="2.2" ry="8.6" fill="#FFFDE7" opacity="0.55" />

      {/* Yan direk sütun başlıkları */}
      <g fill={`url(#${id}-gold)`} stroke="#6B3D03" strokeWidth="0.4">
        <rect x="12.2" y="43.6" width="4.2" height="7" rx="1.2" />
        <rect x="47.6" y="43.6" width="4.2" height="7" rx="1.2" />
      </g>
      {/* İnciler */}
      <circle cx="17.4" cy="51.8" r="1.7" fill="#FFFDF2" stroke="#D9950E" strokeWidth="0.4" />
      <circle cx="24.8" cy="52.2" r="1.8" fill="#FFFDF2" stroke="#D9950E" strokeWidth="0.4" />
      <circle cx="32" cy="52.6" r="1.9" fill="#FFFDF2" stroke="#D9950E" strokeWidth="0.4" />
      <circle cx="39.2" cy="52.2" r="1.8" fill="#FFFDF2" stroke="#D9950E" strokeWidth="0.4" />
      <circle cx="46.6" cy="51.8" r="1.7" fill="#FFFDF2" stroke="#D9950E" strokeWidth="0.4" />
      {/* Parıltılar */}
      <path d="M48.6 26.4 L49.3 28.2 L51.1 28.9 L49.3 29.6 L48.6 31.4 L47.9 29.6 L46.1 28.9 L47.9 28.2 Z" fill="#FFFFFF" />
      <path d="M13.4 31 L14 32.5 L15.5 33.1 L14 33.7 L13.4 35.2 L12.8 33.7 L11.3 33.1 L12.8 32.5 Z" fill="#FFFDE7" />
      <circle cx="52" cy="38" r="1" fill="#FFFDE7" />
    </svg>
  );
};
