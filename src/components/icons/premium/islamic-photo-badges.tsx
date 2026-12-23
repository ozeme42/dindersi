import React from 'react';
import { cn } from '@/lib/utils';

type BadgeProps = { className?: string };

/**
 * İslami & Manevi rozetleri — gerçek fotoğraf / tarihi eser görselleri.
 * Görseller Wikimedia Commons'tan alınmıştır (bkz. public/images/islamic/CREDITS.md).
 */
function IslamicPhotoBadge({
  src,
  alt,
  className,
  objectPosition = 'center',
}: {
  src: string;
  alt: string;
  className?: string;
  objectPosition?: string;
}) {
  return (
    <span className={cn('relative block h-full w-full overflow-hidden rounded-full bg-slate-900', className)}>
      <img
        src={src}
        alt={alt}
        draggable={false}
        loading="lazy"
        decoding="async"
        className="pointer-events-none h-full w-full select-none object-cover"
        style={{ objectPosition }}
      />
      <span className="pointer-events-none absolute inset-0 rounded-full bg-[radial-gradient(circle_at_50%_120%,rgba(0,0,0,0.34),transparent_58%)]" />
      <span className="pointer-events-none absolute inset-0 rounded-full shadow-[inset_0_0_0_1px_rgba(255,255,255,0.28)]" />
    </span>
  );
}

// 1. Kabe-i Muazzama
export const PremiumKabeBadge = ({ className }: BadgeProps) => (
  <IslamicPhotoBadge src="/images/islamic/kabe.jpg" alt="Kâbe-i Muazzama fotoğrafı" className={className} />
);

// 2. Gönül Camisi
export const PremiumCamiBadge = ({ className }: BadgeProps) => (
  <IslamicPhotoBadge src="/images/islamic/cami.jpg" alt="Süleymaniye Camii fotoğrafı" className={className} />
);

// 3. İslam Hilali
export const PremiumHilalBadge = ({ className }: BadgeProps) => (
  <IslamicPhotoBadge src="/images/islamic/hilal.jpg" alt="Gerçek hilal fotoğrafı" className={className} />
);

// 4. Zikir Tesbihi
export const PremiumTesbihBadge = ({ className }: BadgeProps) => (
  <IslamicPhotoBadge src="/images/islamic/tesbih.jpg" alt="Zikir tesbihi fotoğrafı" className={className} />
);

// 5. Kur'an Nuru
export const PremiumQuranBadge = ({ className }: BadgeProps) => (
  <IslamicPhotoBadge src="/images/islamic/quran_light.jpg" alt="Kur’an-ı Kerim el yazması fotoğrafı" className={className} />
);

// 6. Ramazan Feneri
export const PremiumFanusBadge = ({ className }: BadgeProps) => (
  <IslamicPhotoBadge src="/images/islamic/ramadan_lantern.jpg" alt="Ramazan feneri fotoğrafı" className={className} />
);

// 7. Selçuklu Yıldızı
export const PremiumSeljukBadge = ({ className }: BadgeProps) => (
  <IslamicPhotoBadge src="/images/islamic/seljuk_star.jpg" alt="İznik çinisi fotoğrafı" className={className} />
);

// 8. İlim Meşalesi
export const PremiumKandilBadge = ({ className }: BadgeProps) => (
  <IslamicPhotoBadge src="/images/islamic/sun_aura.jpg" alt="Osmanlı cam kandili fotoğrafı" className={className} />
);

// 9. Zeytin Dalı (Barış)
export const PremiumOliveBadge = ({ className }: BadgeProps) => (
  <IslamicPhotoBadge src="/images/islamic/leaf.jpg" alt="Zeytin dalı fotoğrafı" className={className} />
);

// 10. Güzel Ahlak
export const PremiumAhlakBadge = ({ className }: BadgeProps) => (
  <IslamicPhotoBadge src="/images/islamic/crescent_star.jpg" alt="Hilye-i şerif hat levhası fotoğrafı" className={className} />
);

// 11. Mescid-i Nebevi
export const PremiumMescidNebeviBadge = ({ className }: BadgeProps) => (
  <IslamicPhotoBadge src="/images/islamic/mescid_nebevi.jpg" alt="Mescid-i Nebevi fotoğrafı" className={className} />
);

// 12. Mushaf
export const PremiumMushafBadge = ({ className }: BadgeProps) => (
  <IslamicPhotoBadge src="/images/islamic/mushaf.jpg" alt="Açık Mushaf fotoğrafı" className={className} />
);

// 13. Sadaka Kutusu
export const PremiumSadakaBadge = ({ className }: BadgeProps) => (
  <IslamicPhotoBadge src="/images/islamic/sadaka.jpg" alt="Sadaka kutusu fotoğrafı" className={className} />
);

// 14. Ramazan Davulu
export const PremiumRamazanDavuluBadge = ({ className }: BadgeProps) => (
  <IslamicPhotoBadge src="/images/islamic/ramazan_davulu.jpg" alt="Ramazan davulu fotoğrafı" className={className} />
);

// 15. Zekât Altını
export const PremiumZekatAltiniBadge = ({ className }: BadgeProps) => (
  <IslamicPhotoBadge src="/images/islamic/zekat_altini.jpg" alt="Altın dinar sikkesi fotoğrafı" className={className} />
);

// 16. Cennet Kapısı
export const PremiumCennetKapisiBadge = ({ className }: BadgeProps) => (
  <IslamicPhotoBadge src="/images/islamic/cennet_kapisi.jpg" alt="Topkapı Sarayı Babüssaade kapısı fotoğrafı" className={className} />
);

// 17. Kubbetü's-Sahra
export const PremiumKubbetusSahraBadge = ({ className }: BadgeProps) => (
  <IslamicPhotoBadge src="/images/islamic/kubbetus_sahra.jpg" alt="Kubbetü’s-Sahra fotoğrafı" className={className} />
);

// 18. Mescid-i Aksa
export const PremiumMescidAksaBadge = ({ className }: BadgeProps) => (
  <IslamicPhotoBadge src="/images/islamic/mescid_aksa.jpg" alt="Mescid-i Aksa fotoğrafı" className={className} />
);

// 19. Mihrap
export const PremiumMihrabBadge = ({ className }: BadgeProps) => (
  <IslamicPhotoBadge src="/images/islamic/mihrap.jpg" alt="Osmanlı mihrabı fotoğrafı" className={className} />
);

// 20. Osmanlı Seccadesi
export const PremiumSeccadeBadge = ({ className }: BadgeProps) => (
  <IslamicPhotoBadge src="/images/islamic/seccade.jpg" alt="Türk seccadesi fotoğrafı" className={className} />
);

// 21. Zemzem Bereketi
export const PremiumZemzemBadge = ({ className }: BadgeProps) => (
  <IslamicPhotoBadge src="/images/islamic/zemzem.jpg" alt="Zemzem kuyusu fotoğrafı" className={className} />
);

// 22. Gül-i Muhammedî
export const PremiumGulBadge = ({ className }: BadgeProps) => (
  <IslamicPhotoBadge src="/images/islamic/gul.jpg" alt="Gül fotoğrafı" className={className} />
);

// 23. Dua Eden Eller
export const PremiumDuaBadge = ({ className }: BadgeProps) => (
  <IslamicPhotoBadge src="/images/islamic/dua.jpg" alt="Dua eden Müslüman fotoğrafı" className={className} />
);

// 24. Osmanlı Tuğrası
export const PremiumTugraBadge = ({ className }: BadgeProps) => (
  <IslamicPhotoBadge src="/images/islamic/tugra.jpg" alt="Osmanlı tuğrası fotoğrafı" className={className} />
);
