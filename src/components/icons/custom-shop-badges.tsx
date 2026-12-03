import React, { useId } from 'react';
import { cn } from '@/lib/utils';

export const KsBadge = ({ className }: { className?: string }) => {
  const clipId = useId();
  return (
    <svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 24 24" className={cn(className)}>
      <defs>
        <clipPath id={clipId}>
          <circle cx="12" cy="12" r="12" />
        </clipPath>
      </defs>
      <g clipPath={`url(#${clipId})`}>
        <rect x="0" y="0" width="12" height="24" fill="#15803D" />
        <rect x="12" y="0" width="12" height="24" fill="#FFFFFF" />
        <text x="6.5" y="15.5" fontFamily="Arial, sans-serif" fontSize="9.5" fontWeight="900" fill="#FFFFFF" textAnchor="middle">K</text>
        <text x="17.5" y="15.5" fontFamily="Arial, sans-serif" fontSize="9.5" fontWeight="900" fill="#15803D" textAnchor="middle">S</text>
      </g>
    </svg>
  );
};

export const SeljukStarSvg = ({ className }: { className?: string }) => (
  <svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 24 24" fill="none" className={cn(className)}>
    <rect x="4.5" y="4.5" width="15" height="15" rx="1.5" fill="rgba(245,158,11,0.22)" stroke="#FBBF24" strokeWidth="1.6" />
    <rect
      x="4.5"
      y="4.5"
      width="15"
      height="15"
      rx="1.5"
      transform="rotate(45 12 12)"
      fill="rgba(20,184,166,0.25)"
      stroke="#2DD4BF"
      strokeWidth="1.6"
    />
    <circle cx="12" cy="12" r="2.8" fill="#FDE68A" stroke="#F59E0B" strokeWidth="1.2" />
  </svg>
);

export const RamadanLanternSvg = ({ className }: { className?: string }) => (
  <svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 24 24" fill="none" className={cn(className)}>
    <circle cx="12" cy="13.5" r="7" fill="rgba(251,191,36,0.22)" />
    <path d="M12 2.2v2.2M9.5 6.2h5l1.5 2.5H8l1.5-2.5Z" stroke="#FBBF24" strokeWidth="1.6" strokeLinecap="round" strokeLinejoin="round" />
    <path d="M8 8.7h8l1.2 4.3-1.4 4.8H8.2L6.8 13l1.2-4.3Z" fill="rgba(251,191,36,0.3)" stroke="#FDE047" strokeWidth="1.6" strokeLinejoin="round" />
    <path d="M12 8.7v9.1M9.2 17.8h5.6M10.2 20.5h3.6" stroke="#F59E0B" strokeWidth="1.6" strokeLinecap="round" />
    <circle cx="12" cy="13.2" r="1.4" fill="#FEF9C3" />
  </svg>
);

export const QuranLightSvg = ({ className }: { className?: string }) => (
  <svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 24 24" fill="none" className={cn(className)}>
    <path d="M12 3L13.2 5.4L15.6 6.2L13.2 7L12 9.4L10.8 7L8.4 6.2L10.8 5.4L12 3Z" fill="#FDE047" />
    <path d="M3.5 11.5c2.8-1.4 6-1.2 8.5.7 2.5-1.9 5.7-2.1 8.5-.7v8.2c-2.7-1.3-5.8-1-8.5.8-2.7-1.8-5.8-2.1-8.5-.8v-8.2Z" fill="rgba(16,185,129,0.28)" stroke="#34D399" strokeWidth="1.6" strokeLinejoin="round" />
    <path d="M12 12.2v8.3" stroke="#FBBF24" strokeWidth="1.5" strokeLinecap="round" />
    <path d="M6.2 14.3h3.2M6.2 16.7h3M14.6 14.3h3.2M14.8 16.7h3" stroke="#A7F3D0" strokeWidth="1.3" strokeLinecap="round" />
  </svg>
);

export const VolleyballSvg = ({ className }: { className?: string }) => (
  <svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 24 24" fill="none" className={cn(className)}>
    <circle cx="12" cy="12" r="9" fill="#FFFBEB" stroke="#F59E0B" strokeWidth="1.8" />
    <path d="M11.1 3.1a12 12 0 0 0 5.3 10.6M4.2 16.4a12 12 0 0 0 11.5-2.7M16.2 4.1a12 12 0 0 1-4.3 9.7" stroke="#0284C7" strokeWidth="1.6" strokeLinecap="round" />
    <path d="M3.3 10.2a11 11 0 0 1 8.6 3.6" stroke="#E11D48" strokeWidth="1.6" strokeLinecap="round" />
  </svg>
);

export const ShurikenNinjaSvg = ({ className }: { className?: string }) => (
  <svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 24 24" fill="none" className={cn(className)}>
    <path d="M12 2L14.8 9.2L22 12L14.8 14.8L12 22L9.2 14.8L2 12L9.2 9.2L12 2Z" fill="rgba(168,85,247,0.35)" stroke="#C084FC" strokeWidth="1.6" strokeLinejoin="round" />
    <circle cx="12" cy="12" r="2.6" fill="#0F172A" stroke="#F0ABFC" strokeWidth="1.4" />
  </svg>
);

export const CrescentMoonStarSvg = ({ className }: { className?: string }) => (
  <svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 24 24" fill="none" className={cn(className)}>
    <path d="M14.5 3.5a8.5 8.5 0 1 0 6 14.5A7 7 0 0 1 14.5 3.5Z" fill="#FDE047" stroke="#F59E0B" strokeWidth="1.4" strokeLinejoin="round" />
    <path d="M18 5.5l.8 1.7 1.8.3-1.3 1.3.3 1.8-1.6-.9-1.6.9.3-1.8-1.3-1.3 1.8-.3L18 5.5Z" fill="#FEF08A" />
  </svg>
);
