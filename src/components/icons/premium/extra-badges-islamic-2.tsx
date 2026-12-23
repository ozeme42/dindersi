import React, { useId } from 'react';
import { cn } from '@/lib/utils';

type BadgeProps = { className?: string };
const uidSafe = (raw: string) => raw.replace(/[^a-zA-Z0-9_-]/g, '');

// 1. Kubbetü's-Sahra — Gerçekçi Altın Kubbe, Mavi Çini & Sekizgen Kaide
export const PremiumKubbetusSahraBadge = ({ className }: BadgeProps) => {
  const id = uidSafe(useId());
  return (
    <svg viewBox="0 0 64 64" className={cn('w-full h-full', className)}>
      <defs>
        <linearGradient id={`${id}-sky`} x1="0%" y1="0%" x2="0%" y2="100%">
          <stop offset="0%" stopColor="#4F8EE8" />
          <stop offset="42%" stopColor="#A5C8F8" />
          <stop offset="78%" stopColor="#FDE4B4" />
          <stop offset="100%" stopColor="#FBBF7A" />
        </linearGradient>
        <radialGradient id={`${id}-sun`} cx="50%" cy="50%" r="50%">
          <stop offset="0%" stopColor="#FFFFFF" stopOpacity="0.95" />
          <stop offset="100%" stopColor="#FFF3C4" stopOpacity="0" />
        </radialGradient>
        <radialGradient id={`${id}-gold`} cx="34%" cy="24%" r="82%">
          <stop offset="0%" stopColor="#FFFBD9" />
          <stop offset="20%" stopColor="#FCE27C" />
          <stop offset="46%" stopColor="#E7AE22" />
          <stop offset="72%" stopColor="#B77208" />
          <stop offset="100%" stopColor="#5E3402" />
        </radialGradient>
        <linearGradient id={`${id}-stone`} x1="0%" y1="0%" x2="0%" y2="100%">
          <stop offset="0%" stopColor="#FFFDF8" />
          <stop offset="58%" stopColor="#F2E9D6" />
          <stop offset="100%" stopColor="#C8B590" />
        </linearGradient>
        <linearGradient id={`${id}-tile`} x1="0%" y1="0%" x2="100%" y2="100%">
          <stop offset="0%" stopColor="#60A5FA" />
          <stop offset="50%" stopColor="#2563EB" />
          <stop offset="100%" stopColor="#1E3A8A" />
        </linearGradient>
        <linearGradient id={`${id}-goldLight`} x1="0%" y1="0%" x2="100%" y2="100%">
          <stop offset="0%" stopColor="#FFFBD6" />
          <stop offset="45%" stopColor="#F5C344" />
          <stop offset="100%" stopColor="#8A5306" />
        </linearGradient>
        <filter id={`${id}-soft`} x="-30%" y="-30%" width="160%" height="160%">
          <feGaussianBlur stdDeviation="1.3" />
        </filter>
      </defs>
      <circle cx="32" cy="32" r="30" fill={`url(#${id}-sky)`} stroke="#B8730A" strokeWidth="2.2" />
      <circle cx="47" cy="14" r="10" fill={`url(#${id}-sun)`} />
      {/* Bulutlar */}
      <g fill="#FFFFFF" opacity="0.72">
        <ellipse cx="15" cy="14" rx="7" ry="2.3" />
        <ellipse cx="20.4" cy="12.8" rx="4.2" ry="1.9" />
        <ellipse cx="50" cy="24" rx="4.4" ry="1.6" opacity="0.6" />
      </g>
      {/* Zemin gölgesi */}
      <ellipse cx="32" cy="53" rx="23" ry="5" fill="#6B4A12" opacity="0.3" filter={`url(#${id}-soft)`} />
      {/* Platform & merdivenler */}
      <ellipse cx="32" cy="50.4" rx="23" ry="6" fill="#F6EEDC" stroke="#CDBB98" strokeWidth="0.7" />
      <ellipse cx="32" cy="49.4" rx="18" ry="4.4" fill="#FBF5E8" stroke="#D6C4A2" strokeWidth="0.5" />
      <path d="M25 53 H39 L41.4 55.8 H22.6 Z" fill="#E5D5B6" stroke="#B8A27A" strokeWidth="0.5" />
      <path d="M27 50.6 H37 L38.4 53 H25.6 Z" fill="#F0E3C9" stroke="#B8A27A" strokeWidth="0.5" />
      {/* Sekizgen kaide — yan yüzler */}
      <polygon points="12.4,38.2 19.6,34.4 32,34.4 44.4,34.4 51.6,38.2 48.4,45.2 32,47.2 15.6,45.2" fill={`url(#${id}-stone)`} stroke="#A8946E" strokeWidth="0.65" />
      <polygon points="12.4,38.2 19.6,34.4 19.6,41.6 15.6,45.2" fill="#D7C7A7" stroke="#A8946E" strokeWidth="0.5" />
      <polygon points="51.6,38.2 44.4,34.4 44.4,41.6 48.4,45.2" fill="#CBB994" stroke="#A8946E" strokeWidth="0.5" />
      {/* Mavi çini kuşak */}
      <polygon points="13.4,39.4 20,36.6 32,36.6 44,36.6 50.6,39.4 47.8,41.6 32,42.6 16.2,41.6" fill={`url(#${id}-tile)`} stroke="#1E3A8A" strokeWidth="0.5" />
      <g fill="#BFDBFE" opacity="0.85">
        <rect x="20.4" y="38.1" width="2.2" height="2.2" transform="rotate(45 21.5 39.2)" />
        <rect x="26.6" y="38.1" width="2.2" height="2.2" transform="rotate(45 27.7 39.2)" />
        <rect x="32.4" y="38.1" width="2.2" height="2.2" transform="rotate(45 33.5 39.2)" />
        <rect x="38.6" y="38.1" width="2.2" height="2.2" transform="rotate(45 39.7 39.2)" />
        <rect x="44.6" y="38.1" width="2.2" height="2.2" transform="rotate(45 45.7 39.2)" />
      </g>
      {/* Kaide kemerleri */}
      <g fill="#1E3A8A" stroke="#0F2A6B" strokeWidth="0.35">
        <path d="M17.4 46 V42.8 A2 2 0 0 1 21.4 42.8 V46 Z" />
        <path d="M23.2 46 V42.8 A2 2 0 0 1 27.2 42.8 V46 Z" />
        <path d="M36.8 46 V42.8 A2 2 0 0 1 40.8 42.8 V46 Z" />
        <path d="M42.6 46 V42.8 A2 2 0 0 1 46.6 42.8 V46 Z" />
      </g>
      <g fill="#FCD34D" opacity="0.85">
        <path d="M18 45.4 V43 A1.4 1.4 0 0 1 20.8 43 V45.4 Z" />
        <path d="M23.8 45.4 V43 A1.4 1.4 0 0 1 26.6 43 V45.4 Z" />
        <path d="M37.4 45.4 V43 A1.4 1.4 0 0 1 40.2 43 V45.4 Z" />
        <path d="M43.2 45.4 V43 A1.4 1.4 0 0 1 46 43 V45.4 Z" />
      </g>
      {/* Tambur (davul) & pencereler */}
      <rect x="20" y="30.8" width="24" height="6.4" rx="0.8" fill={`url(#${id}-stone)`} stroke="#A8946E" strokeWidth="0.55" />
      <g fill="#1E40AF" stroke="#D9950E" strokeWidth="0.3">
        <path d="M22.2 36 V32.6 A1.2 1.2 0 0 1 24.6 32.6 V36 Z" />
        <path d="M26.4 36 V32.6 A1.2 1.2 0 0 1 28.8 32.6 V36 Z" />
        <path d="M30.6 36 V32.6 A1.2 1.2 0 0 1 33 32.6 V36 Z" />
        <path d="M34.8 36 V32.6 A1.2 1.2 0 0 1 37.2 32.6 V36 Z" />
        <path d="M39 36 V32.6 A1.2 1.2 0 0 1 41.4 32.6 V36 Z" />
      </g>
      {/* Altın kubbe */}
      <path d="M19.4 31 C19.4 21.4, 24.8 17.6, 31.6 14.4 C32 14.2, 32.4 14.2, 32.8 14.4 C39.6 17.6, 45 21.4, 45 31 Z" fill={`url(#${id}-gold)`} stroke="#5E3402" strokeWidth="0.65" />
      {/* Kubbe yansıması */}
      <path d="M23 28.2 C23.4 23.4, 27 19.8, 31 17.2" fill="none" stroke="#FFFBD9" strokeOpacity="0.78" strokeWidth="1.9" strokeLinecap="round" />
      <path d="M37.6 18.4 C40.4 20.6, 42.4 23.8, 43 27" fill="none" stroke="#FFF3B0" strokeOpacity="0.35" strokeWidth="1.1" strokeLinecap="round" />
      {/* Kubbe alem */}
      <line x1="32" y1="9.8" x2="32" y2="14.4" stroke="#8A5306" strokeWidth="1.3" />
      <circle cx="32" cy="11.4" r="1.4" fill={`url(#${id}-goldLight)`} stroke="#5E3402" strokeWidth="0.35" />
      <path d="M30.2 7 A2.6 2.6 0 1 0 34 10.6 A2 2 0 1 1 30.2 7 Z" fill={`url(#${id}-goldLight)`} stroke="#5E3402" strokeWidth="0.3" />
      {/* İnce ışık halkası */}
      <path d="M19.6 30.6 C25 29.4, 39 29.4, 44.8 30.6" fill="none" stroke="#FFFBD6" strokeOpacity="0.55" strokeWidth="0.7" />
      {/* Servi ağaçları */}
      <g fill="#166534" stroke="#0A3D22" strokeWidth="0.3">
        <path d="M9.4 46.4 C7.2 41.6, 9.2 37.4, 10.2 35 C11.2 37.4, 13.2 41.6, 11 46.4 Z" />
        <path d="M54.6 46.4 C52.4 41.6, 54.4 37.4, 55.4 35 C56.4 37.4, 58.4 41.6, 56.2 46.4 Z" />
      </g>
      {/* Kuşlar */}
      <path d="M39 7.6 C40 6.8, 40.8 6.8, 41.8 7.6 M41.8 7.6 C42.8 6.8, 43.6 6.8, 44.6 7.6" fill="none" stroke="#475569" strokeWidth="0.55" strokeLinecap="round" opacity="0.7" />
    </svg>
  );
};

// 2. Mescid-i Aksa — Gerçekçi Kurşuni Kubbe, Revaklı Cephe & Zeytin Ağaçları
export const PremiumMescidAksaBadge = ({ className }: BadgeProps) => {
  const id = uidSafe(useId());
  return (
    <svg viewBox="0 0 64 64" className={cn('w-full h-full', className)}>
      <defs>
        <linearGradient id={`${id}-sky`} x1="0%" y1="0%" x2="0%" y2="100%">
          <stop offset="0%" stopColor="#1E3A8A" />
          <stop offset="38%" stopColor="#3B82F6" />
          <stop offset="70%" stopColor="#93C5FD" />
          <stop offset="100%" stopColor="#FDE1B5" />
        </linearGradient>
        <radialGradient id={`${id}-dome`} cx="32%" cy="22%" r="82%">
          <stop offset="0%" stopColor="#F8FAFC" />
          <stop offset="24%" stopColor="#CBD5E1" />
          <stop offset="56%" stopColor="#8492A6" />
          <stop offset="82%" stopColor="#475569" />
          <stop offset="100%" stopColor="#1E293B" />
        </radialGradient>
        <linearGradient id={`${id}-stone`} x1="0%" y1="0%" x2="0%" y2="100%">
          <stop offset="0%" stopColor="#FFFDF8" />
          <stop offset="55%" stopColor="#F0E6D4" />
          <stop offset="100%" stopColor="#C2AF8D" />
        </linearGradient>
        <radialGradient id={`${id}-win`} cx="50%" cy="40%" r="65%">
          <stop offset="0%" stopColor="#FFFDE7" />
          <stop offset="60%" stopColor="#FCD34D" />
          <stop offset="100%" stopColor="#D97706" />
        </radialGradient>
        <linearGradient id={`${id}-gold`} x1="0%" y1="0%" x2="100%" y2="100%">
          <stop offset="0%" stopColor="#FFFBD6" />
          <stop offset="42%" stopColor="#F5C344" />
          <stop offset="100%" stopColor="#8A5306" />
        </linearGradient>
        <filter id={`${id}-soft`} x="-30%" y="-30%" width="160%" height="160%">
          <feGaussianBlur stdDeviation="1.2" />
        </filter>
      </defs>
      <circle cx="32" cy="32" r="30" fill={`url(#${id}-sky)`} stroke="#475569" strokeWidth="2.2" />
      {/* Yıldızlar & hilal */}
      <g fill="#FFF7CC">
        <circle cx="13" cy="13" r="0.9" opacity="0.9" />
        <circle cx="50" cy="12" r="1" opacity="0.85" />
        <circle cx="44" cy="18" r="0.7" opacity="0.75" />
        <circle cx="14" cy="24" r="0.7" opacity="0.6" />
      </g>
      <path d="M48 7.6 A4.2 4.2 0 1 0 52.4 13.8 A3.2 3.2 0 1 1 48 7.6 Z" fill="#FFF7CC" opacity="0.95" />
      {/* Ufuk ışığı */}
      <circle cx="44" cy="42" r="15" fill="#FFFBEA" opacity="0.25" />

      {/* Minare (sol) */}
      <rect x="10.6" y="20.4" width="3.2" height="26" rx="1" fill={`url(#${id}-stone)`} stroke="#A8946E" strokeWidth="0.45" />
      <rect x="9.8" y="27.4" width="4.8" height="1.8" rx="0.7" fill="#64748B" />
      <rect x="9.2" y="29.2" width="6" height="1.4" rx="0.6" fill="#94A3B8" />
      <polygon points="10.6,20.4 12.2,14.6 13.8,20.4" fill={`url(#${id}-dome)`} stroke="#334155" strokeWidth="0.35" />
      <line x1="12.2" y1="12.6" x2="12.2" y2="14.8" stroke="#B8730A" strokeWidth="1" />
      <circle cx="12.2" cy="12.4" r="0.9" fill={`url(#${id}-gold)`} />

      {/* Arka gövde */}
      <rect x="16.4" y="34.4" width="34" height="15.4" rx="1" fill={`url(#${id}-stone)`} stroke="#A8946E" strokeWidth="0.65" />
      <polygon points="18,34.4 32,30.6 48,34.4" fill="#E7DCC6" stroke="#A8946E" strokeWidth="0.5" />
      {/* Kubbe kasnağı */}
      <rect x="22.8" y="28.4" width="18.4" height="5.8" rx="0.7" fill="#E9DFC9" stroke="#A8946E" strokeWidth="0.5" />
      {/* Kurşuni kubbe */}
      <path d="M21.6 29 C21.6 21.8, 26.4 18.6, 32 15.8 C37.6 18.6, 42.4 21.8, 42.4 29 Z" fill={`url(#${id}-dome)`} stroke="#1E293B" strokeWidth="0.65" />
      <path d="M24.8 26.6 C25.4 22.6, 28.2 20.4, 31.4 18.6" fill="none" stroke="#FFFFFF" strokeOpacity="0.75" strokeWidth="1.7" strokeLinecap="round" />
      <path d="M36.8 19.8 C39.2 21.6, 40.4 24, 40.8 26.6" fill="none" stroke="#E2E8F0" strokeOpacity="0.4" strokeWidth="1" strokeLinecap="round" />
      {/* Alem */}
      <line x1="32" y1="11.6" x2="32" y2="15.8" stroke="#8A5306" strokeWidth="1.2" />
      <circle cx="32" cy="13.4" r="1.2" fill={`url(#${id}-gold)`} />
      <path d="M30.4 9.4 A2.3 2.3 0 1 0 33.8 12.6 A1.8 1.8 0 1 1 30.4 9.4 Z" fill={`url(#${id}-gold)`} />

      {/* Revak kemerleri */}
      <g fill={`url(#${id}-win)`} stroke="#9C8A6B" strokeWidth="0.35">
        <path d="M18.6 44 V40.8 A1.6 1.6 0 0 1 21.8 40.8 V44 Z" />
        <path d="M23.2 44 V40.8 A1.6 1.6 0 0 1 26.4 40.8 V44 Z" />
        <path d="M37.6 44 V40.8 A1.6 1.6 0 0 1 40.8 40.8 V44 Z" />
        <path d="M42.2 44 V40.8 A1.6 1.6 0 0 1 45.4 40.8 V44 Z" />
        <path d="M28 47.4 V39 A4 4 0 0 1 36 39 V47.4 Z" fill="#1E3A8A" stroke="#0F2A6B" strokeWidth="0.5" />
      </g>
      <path d="M29.6 47.4 V39.6 A2.4 2.4 0 0 1 34.4 39.6 V47.4 Z" fill="#FCD34D" fillOpacity="0.35" />
      {/* Sütunlar */}
      <g fill="#E7DCC6" stroke="#A8946E" strokeWidth="0.35">
        <rect x="21.8" y="44" width="1.2" height="4.4" />
        <rect x="26.4" y="44" width="1.2" height="4.4" />
        <rect x="36.4" y="44" width="1.2" height="4.4" />
        <rect x="40.8" y="44" width="1.2" height="4.4" />
      </g>
      {/* Avlu & zeytin ağaçları */}
      <ellipse cx="32" cy="50.4" rx="24" ry="6" fill="#FBF5E8" stroke="#D2C09E" strokeWidth="0.7" />
      <path d="M11 50.2 C19 45.6, 45 45.6, 53 50.2" fill="none" stroke="#FFFFFF" strokeWidth="0.9" opacity="0.75" />
      <g>
        <line x1="15.4" y1="48.6" x2="15.4" y2="42.6" stroke="#6B4A24" strokeWidth="1.1" />
        <ellipse cx="15.4" cy="41.4" rx="4" ry="3.3" fill="#166534" stroke="#0A3D22" strokeWidth="0.35" />
        <ellipse cx="13.6" cy="40" rx="1.8" ry="1.4" fill="#22C55E" opacity="0.6" />
        <line x1="49" y1="48.8" x2="49" y2="43" stroke="#6B4A24" strokeWidth="1.1" />
        <ellipse cx="49" cy="41.8" rx="4" ry="3.3" fill="#166534" stroke="#0A3D22" strokeWidth="0.35" />
        <ellipse cx="47.2" cy="40.4" rx="1.8" ry="1.4" fill="#22C55E" opacity="0.6" />
      </g>
      <ellipse cx="32" cy="53.2" rx="21" ry="2.8" fill="#6B5A3E" opacity="0.25" filter={`url(#${id}-soft)`} />
      {/* İki küçük kuş */}
      <path d="M27 8.4 C27.8 7.6, 28.6 7.6, 29.4 8.4 M29.4 8.4 C30.2 7.6, 31 7.6, 31.8 8.4" fill="none" stroke="#E2E8F0" strokeWidth="0.55" strokeLinecap="round" opacity="0.8" />
    </svg>
  );
};

// 3. Mihrap — Gerçekçi Oymalı Mihrap Nişi, Mukarnas, Kandiller & Mermer Sütunlar
export const PremiumMihrabBadge = ({ className }: BadgeProps) => {
  const id = uidSafe(useId());
  return (
    <svg viewBox="0 0 64 64" className={cn('w-full h-full', className)}>
      <defs>
        <radialGradient id={`${id}-bg`} cx="50%" cy="35%" r="82%">
          <stop offset="0%" stopColor="#FFFCEF" />
          <stop offset="48%" stopColor="#F4E7C8" />
          <stop offset="100%" stopColor="#BBA379" />
        </radialGradient>
        <radialGradient id={`${id}-niche`} cx="50%" cy="62%" r="70%">
          <stop offset="0%" stopColor="#FFFDE7" />
          <stop offset="40%" stopColor="#F7D67A" />
          <stop offset="76%" stopColor="#B8730A" />
          <stop offset="100%" stopColor="#4A2703" />
        </radialGradient>
        <linearGradient id={`${id}-gold`} x1="0%" y1="0%" x2="100%" y2="100%">
          <stop offset="0%" stopColor="#FFFBD6" />
          <stop offset="30%" stopColor="#FCE07A" />
          <stop offset="60%" stopColor="#D9950E" />
          <stop offset="100%" stopColor="#6B3D03" />
        </linearGradient>
        <linearGradient id={`${id}-tile`} x1="0%" y1="0%" x2="100%" y2="100%">
          <stop offset="0%" stopColor="#2DD4BF" />
          <stop offset="50%" stopColor="#0F766E" />
          <stop offset="100%" stopColor="#063E3A" />
        </linearGradient>
        <linearGradient id={`${id}-marble`} x1="0%" y1="0%" x2="100%" y2="0%">
          <stop offset="0%" stopColor="#FFFDF8" />
          <stop offset="45%" stopColor="#F1EADF" />
          <stop offset="100%" stopColor="#B9AC96" />
        </linearGradient>
        <radialGradient id={`${id}-lamp`} cx="50%" cy="40%" r="60%">
          <stop offset="0%" stopColor="#FFFFFF" />
          <stop offset="38%" stopColor="#FEF08A" />
          <stop offset="80%" stopColor="#F59E0B" />
          <stop offset="100%" stopColor="#B45309" />
        </radialGradient>
        <radialGradient id={`${id}-halo`} cx="50%" cy="50%" r="50%">
          <stop offset="0%" stopColor="#FFF7CC" stopOpacity="0.85" />
          <stop offset="100%" stopColor="#FFF7CC" stopOpacity="0" />
        </radialGradient>
        <filter id={`${id}-glow`} x="-45%" y="-45%" width="190%" height="190%">
          <feGaussianBlur stdDeviation="1.6" result="b" />
          <feMerge>
            <feMergeNode in="b" />
            <feMergeNode in="SourceGraphic" />
          </feMerge>
        </filter>
        <filter id={`${id}-soft`} x="-30%" y="-30%" width="160%" height="160%">
          <feGaussianBlur stdDeviation="1.3" />
        </filter>
      </defs>
      <circle cx="32" cy="32" r="30" fill={`url(#${id}-bg)`} stroke="#B8730A" strokeWidth="2.2" />
      {/* Duvarda sıcak ışık */}
      <circle cx="32" cy="34" r="27" fill={`url(#${id}-halo)`} />
      <ellipse cx="32" cy="53.4" rx="21" ry="3.6" fill="#5B3A10" opacity="0.28" filter={`url(#${id}-soft)`} />

      {/* Dış dikdörtgen çerçeve (taş) */}
      <rect x="15.4" y="14" width="33.2" height="39" rx="1.6" fill="#E7D8B8" stroke="#9C845A" strokeWidth="0.75" />
      {/* Çini bordür */}
      <rect x="17.4" y="16" width="29.2" height="35.6" rx="1.2" fill={`url(#${id}-tile)`} stroke="#063E3A" strokeWidth="0.5" />
      <g fill="#CCFBF1" opacity="0.8">
        <circle cx="19.4" cy="18.4" r="0.8" />
        <circle cx="24" cy="18.4" r="0.8" />
        <circle cx="32" cy="18.4" r="0.9" />
        <circle cx="40" cy="18.4" r="0.8" />
        <circle cx="44.6" cy="18.4" r="0.8" />
        <circle cx="19.4" cy="49.4" r="0.8" />
        <circle cx="24" cy="49.4" r="0.8" />
        <circle cx="32" cy="49.4" r="0.9" />
        <circle cx="40" cy="49.4" r="0.8" />
        <circle cx="44.6" cy="49.4" r="0.8" />
      </g>
      {/* Altın çerçeve kemer */}
      <path d="M19.6 51.4 V28.4 C19.6 21.4, 25.6 18.6, 32 16.4 C38.4 18.6, 44.4 21.4, 44.4 28.4 V51.4 Z" fill="none" stroke="#6B3D03" strokeWidth="3.2" strokeLinejoin="round" />
      <path d="M19.6 51.4 V28.4 C19.6 21.4, 25.6 18.6, 32 16.4 C38.4 18.6, 44.4 21.4, 44.4 28.4 V51.4 Z" fill="none" stroke={`url(#${id}-gold)`} strokeWidth="2.4" strokeLinejoin="round" />
      {/* Mukarnas niş (üst kısım) */}
      <path d="M22.8 33.6 V29 C22.8 24.4, 27.4 22.4, 32 20.8 C36.6 22.4, 41.2 24.4, 41.2 29 V33.6 Z" fill={`url(#${id}-niche)`} stroke="#5E3402" strokeWidth="0.55" />
      <g fill="#FFF3B0" opacity="0.85">
        <path d="M24.4 29.8 C25.2 26.8, 27.4 25.4, 29.4 24.7 C28 26.4, 27.2 28.4, 27.2 30.6 Z" />
        <path d="M39.6 29.8 C38.8 26.8, 36.6 25.4, 34.6 24.7 C36 26.4, 36.8 28.4, 36.8 30.6 Z" />
        <path d="M28.2 24.8 C29.4 23.6, 30.8 22.8, 32 22.4 C33.2 22.8, 34.6 23.6, 35.8 24.8 C34.4 25.8, 33.2 26.4, 32 26.4 C30.8 26.4, 29.6 25.8, 28.2 24.8 Z" />
        <path d="M26.4 30.8 C27.6 28.8, 29.8 27.8, 32 27.8 C34.2 27.8, 36.4 28.8, 37.6 30.8 Z" />
      </g>
      {/* Ana niş gövdesi */}
      <path d="M23.2 51.4 V34.4 C23.2 29.4, 27.6 26.8, 32 25.4 C36.4 26.8, 40.8 29.4, 40.8 34.4 V51.4 Z" fill={`url(#${id}-niche)`} stroke="#5E3402" strokeWidth="0.65" />
      <path d="M25 49.6 V34.8 C25 31, 28.4 28.8, 32 27.6 C35.6 28.8, 39 31, 39 34.8 V49.6 Z" fill="none" stroke="#FFF3B0" strokeOpacity="0.55" strokeWidth="0.6" strokeDasharray="1.3 1.1" />
      {/* Niş içi arapça süsleme çizgileri */}
      <g fill="none" stroke="#6B3D03" strokeOpacity="0.5" strokeWidth="0.55" strokeLinecap="round">
        <path d="M27.6 34.2 C29 32.8, 30.4 33.4, 30.8 34.8 C29.6 35.8, 28.2 35.4, 27.6 34.2 Z" />
        <path d="M36.4 34.2 C35 32.8, 33.6 33.4, 33.2 34.8 C34.4 35.8, 35.8 35.4, 36.4 34.2 Z" />
        <path d="M28.4 40 C30 38.6, 31.4 39.2, 32 40.8 C33 39.2, 34.4 38.6, 35.6 40" />
        <path d="M28.4 45 C30 43.6, 31.4 44.2, 32 45.8 C33 44.2, 34.4 43.6, 35.6 45" />
      </g>
      {/* Asılı kandil (sol & sağ) */}
      <g>
        <line x1="25.4" y1="24" x2="25.4" y2="30.4" stroke="#7A4506" strokeWidth="0.6" />
        <path d="M22.8 33.8 C22.8 31.4, 24 30, 25.4 30 C26.8 30, 28 31.4, 28 33.8 Z" fill={`url(#${id}-lamp)`} stroke="#7A4506" strokeWidth="0.45" filter={`url(#${id}-glow)`} />
        <ellipse cx="25.4" cy="33.8" rx="2.6" ry="0.7" fill="#B8730A" stroke="#6B3D03" strokeWidth="0.3" />
        <line x1="38.6" y1="24" x2="38.6" y2="30.4" stroke="#7A4506" strokeWidth="0.6" />
        <path d="M36 33.8 C36 31.4, 37.2 30, 38.6 30 C40 30, 41.2 31.4, 41.2 33.8 Z" fill={`url(#${id}-lamp)`} stroke="#7A4506" strokeWidth="0.45" filter={`url(#${id}-glow)`} />
        <ellipse cx="38.6" cy="33.8" rx="2.6" ry="0.7" fill="#B8730A" stroke="#6B3D03" strokeWidth="0.3" />
      </g>
      {/* Mermer sütunlar */}
      <g>
        <rect x="17.6" y="38.4" width="3.4" height="12.4" rx="1.2" fill={`url(#${id}-marble)`} stroke="#9C8A6B" strokeWidth="0.45" />
        <rect x="16.8" y="37" width="5" height="2.2" rx="0.9" fill={`url(#${id}-gold)`} stroke="#6B3D03" strokeWidth="0.4" />
        <rect x="16.8" y="50.4" width="5" height="1.8" rx="0.7" fill={`url(#${id}-gold)`} stroke="#6B3D03" strokeWidth="0.4" />
        <rect x="43" y="38.4" width="3.4" height="12.4" rx="1.2" fill={`url(#${id}-marble)`} stroke="#9C8A6B" strokeWidth="0.45" />
        <rect x="42.2" y="37" width="5" height="2.2" rx="0.9" fill={`url(#${id}-gold)`} stroke="#6B3D03" strokeWidth="0.4" />
        <rect x="42.2" y="50.4" width="5" height="1.8" rx="0.7" fill={`url(#${id}-gold)`} stroke="#6B3D03" strokeWidth="0.4" />
      </g>
      {/* Basamak / seccade eşiği */}
      <path d="M14.4 52.6 H49.6 L51 55.4 H13 Z" fill="#EFE3CB" stroke="#A8946E" strokeWidth="0.6" />
      <path d="M15.6 54.2 H48.4" stroke="#FFFFFF" strokeOpacity="0.65" strokeWidth="0.7" />
      {/* Parıltılar */}
      <path d="M48 17.4 L48.7 19.2 L50.5 19.9 L48.7 20.6 L48 22.4 L47.3 20.6 L45.5 19.9 L47.3 19.2 Z" fill="#FFFBD6" />
      <circle cx="13.6" cy="33.4" r="0.9" fill="#FFFBD6" />
      <circle cx="50.4" cy="36" r="0.8" fill="#FFFBD6" />
    </svg>
  );
};

// 4. Osmanlı Seccadesi — Gerçekçi Dokuma Seccade, Mihrap Motifi & Saçaklar
export const PremiumSeccadeBadge = ({ className }: BadgeProps) => {
  const id = uidSafe(useId());
  return (
    <svg viewBox="0 0 64 64" className={cn('w-full h-full', className)}>
      <defs>
        <radialGradient id={`${id}-bg`} cx="46%" cy="30%" r="80%">
          <stop offset="0%" stopColor="#FFFCF4" />
          <stop offset="55%" stopColor="#F5E9CF" />
          <stop offset="100%" stopColor="#D2BC92" />
        </radialGradient>
        <linearGradient id={`${id}-field`} x1="0%" y1="0%" x2="100%" y2="100%">
          <stop offset="0%" stopColor="#C51D35" />
          <stop offset="38%" stopColor="#9E1428" />
          <stop offset="72%" stopColor="#7A0E20" />
          <stop offset="100%" stopColor="#4B0713" />
        </linearGradient>
        <linearGradient id={`${id}-border`} x1="0%" y1="0%" x2="100%" y2="100%">
          <stop offset="0%" stopColor="#1F8A5B" />
          <stop offset="50%" stopColor="#0B5E3E" />
          <stop offset="100%" stopColor="#043424" />
        </linearGradient>
        <linearGradient id={`${id}-gold`} x1="0%" y1="0%" x2="100%" y2="100%">
          <stop offset="0%" stopColor="#FFFBD6" />
          <stop offset="42%" stopColor="#F2C144" />
          <stop offset="100%" stopColor="#8A5306" />
        </linearGradient>
        <radialGradient id={`${id}-arch`} cx="50%" cy="45%" r="65%">
          <stop offset="0%" stopColor="#FFF7D9" />
          <stop offset="48%" stopColor="#F6D478" />
          <stop offset="100%" stopColor="#C8860A" />
        </radialGradient>
        <filter id={`${id}-soft`} x="-30%" y="-30%" width="160%" height="160%">
          <feGaussianBlur stdDeviation="1.5" />
        </filter>
      </defs>
      <circle cx="32" cy="32" r="30" fill={`url(#${id}-bg)`} stroke="#9E1428" strokeWidth="2.2" />
      <circle cx="32" cy="26" r="24" fill="#FFFFFF" opacity="0.25" />
      {/* Zemin gölgesi */}
      <ellipse cx="33.4" cy="51.6" rx="22" ry="5" fill="#5B3302" opacity="0.3" filter={`url(#${id}-soft)`} />

      {/* Saçaklar (alt) */}
      <g stroke="#F5E6C4" strokeWidth="0.85" strokeLinecap="round">
        <path d="M13.4 48.6 V54 M15.4 48.8 V54.4 M17.4 49 V54.8 M19.4 49.2 V55 M21.4 49.3 V55.2 M23.4 49.4 V55.4 M25.4 49.5 V55.5 M27.4 49.5 V55.6 M29.4 49.5 V55.6 M31.4 49.5 V55.6 M33.4 49.5 V55.6 M35.4 49.5 V55.6 M37.4 49.5 V55.6 M39.4 49.4 V55.5 M41.4 49.3 V55.4 M43.4 49.2 V55.2 M45.4 49 V55 M47.4 48.8 V54.4 M49.4 48.6 V54" />
      </g>
      <g stroke="#C9B48A" strokeWidth="0.4" opacity="0.65">
        <path d="M16.4 49.4 V53.4 M26.4 50 V54.4 M36.4 50 V54.4 M46.4 49.4 V53.4" />
      </g>

      {/* Seccade gövdesi */}
      <path d="M15 14.6 C21 13, 27 12.6, 32 12.6 C37 12.6, 43 13, 49 14.6 C50.4 25, 50.4 38, 49.4 48.2 C42 50.2, 37 50.4, 32 50.4 C27 50.4, 22 50.2, 14.6 48.2 C13.6 38, 13.6 25, 15 14.6 Z" fill={`url(#${id}-field)`} stroke="#3D0510" strokeWidth="0.85" />
      {/* Dokuma gölge/ışık */}
      <path d="M16.8 15.6 C22 14.2, 27 13.8, 32 13.8" fill="none" stroke="#FF9AA8" strokeOpacity="0.5" strokeWidth="1.3" strokeLinecap="round" />
      <path d="M17.2 47.2 C22 49, 27 49.2, 32 49.2 C37 49.2, 42 49, 46.8 47.2" fill="none" stroke="#3D0510" strokeOpacity="0.5" strokeWidth="1.1" />
      {/* Yeşil dış bordür */}
      <path d="M17.4 16.8 C22.6 15.4, 27.4 15, 32 15 C36.6 15, 41.4 15.4, 46.6 16.8 C47.8 26, 47.8 37.4, 46.8 46 C40.6 47.8, 36.4 48, 32 48 C27.6 48, 23.4 47.8, 17.2 46 C16.2 37.4, 16.2 26, 17.4 16.8 Z" fill="none" stroke={`url(#${id}-border)`} strokeWidth="3.4" />
      <path d="M17.4 16.8 C22.6 15.4, 27.4 15, 32 15 C36.6 15, 41.4 15.4, 46.6 16.8 C47.8 26, 47.8 37.4, 46.8 46 C40.6 47.8, 36.4 48, 32 48 C27.6 48, 23.4 47.8, 17.2 46 C16.2 37.4, 16.2 26, 17.4 16.8 Z" fill="none" stroke={`url(#${id}-gold)`} strokeWidth="0.8" />
      {/* Bordür motifleri */}
      <g fill="#F6D478" opacity="0.9">
        <rect x="23" y="14.7" width="1.6" height="1.6" transform="rotate(45 23.8 15.5)" />
        <rect x="28.6" y="14.2" width="1.6" height="1.6" transform="rotate(45 29.4 15)" />
        <rect x="34.6" y="14.2" width="1.6" height="1.6" transform="rotate(45 35.4 15)" />
        <rect x="40.2" y="14.7" width="1.6" height="1.6" transform="rotate(45 41 15.5)" />
      </g>
      <g fill="#F6D478" opacity="0.9">
        <circle cx="18.4" cy="24" r="0.85" />
        <circle cx="18" cy="31" r="0.85" />
        <circle cx="18.4" cy="38" r="0.85" />
        <circle cx="45.6" cy="24" r="0.85" />
        <circle cx="46" cy="31" r="0.85" />
        <circle cx="45.6" cy="38" r="0.85" />
      </g>

      {/* Mihrap kemeri */}
      <path d="M21.6 44.4 V29.4 C21.6 24, 26.6 21.4, 32 18.6 C37.4 21.4, 42.4 24, 42.4 29.4 V44.4 Z" fill={`url(#${id}-arch)`} stroke="#6B3D03" strokeWidth="0.7" />
      <path d="M23.8 42.6 V30 C23.8 25.6, 27.6 23.4, 32 21.2 C36.4 23.4, 40.2 25.6, 40.2 30 V42.6 Z" fill="#8F1023" stroke="#F2C144" strokeWidth="0.7" />
      {/* Kemer içi süsleme (lale & kandil motifi) */}
      <g fill="none" stroke="#F6D478" strokeWidth="0.7" strokeLinecap="round">
        <path d="M32 25 V30" />
        <path d="M29.6 39.6 C29.6 36.8, 30.6 35, 32 34 C33.4 35, 34.4 36.8, 34.4 39.6 Z" fill="#F2C144" stroke="#8A5306" strokeWidth="0.4" />
        <path d="M32 34 V31.4" />
        <path d="M27 39.4 C25.6 36.6, 27.4 34.8, 29 35.4 C29.2 37.4, 28.4 38.8, 27 39.4 Z" fill="#2DD4BF" opacity="0.8" />
        <path d="M37 39.4 C38.4 36.6, 36.6 34.8, 35 35.4 C34.8 37.4, 35.6 38.8, 37 39.4 Z" fill="#2DD4BF" opacity="0.8" />
      </g>
      {/* Zemindeki küçük motifler */}
      <g fill="#F2C144" opacity="0.85">
        <path d="M26.4 44.4 L27.4 46.4 L29.6 46.8 L28 48.2 L28.4 50.2 L26.4 49.2 L24.4 50.2 L24.8 48.2 L23.2 46.8 L25.4 46.4 Z" opacity="0.9" />
        <path d="M37.6 44.4 L38.6 46.4 L40.8 46.8 L39.2 48.2 L39.6 50.2 L37.6 49.2 L35.6 50.2 L36 48.2 L34.4 46.8 L36.6 46.4 Z" opacity="0.9" />
        <circle cx="32" cy="47.2" r="1" />
      </g>
      {/* Saçak başlangıç şeridi */}
      <path d="M14.6 48.2 C22 50.2, 27 50.4, 32 50.4 C37 50.4, 42 50.2, 49.4 48.2" fill="none" stroke="#F5E6C4" strokeWidth="0.9" />
      <path d="M15.4 47.4 C22 49.2, 27 49.4, 32 49.4 C37 49.4, 42 49.2, 48.6 47.4" fill="none" stroke="#6B3D03" strokeOpacity="0.4" strokeWidth="0.5" />
      {/* Işıltı */}
      <path d="M48 22 L48.7 23.8 L50.5 24.5 L48.7 25.2 L48 27 L47.3 25.2 L45.5 24.5 L47.3 23.8 Z" fill="#FFFBD6" />
      <circle cx="13.8" cy="30" r="0.9" fill="#FFFBD6" opacity="0.9" />
    </svg>
  );
};
