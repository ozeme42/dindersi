import type { ShopCategory, ShopRarity } from './types';

function makeRingDataUri(innerSvg: string): string {
  const fullSvg = `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 120 120">${innerSvg}</svg>`;
  return `url("data:image/svg+xml,${encodeURIComponent(fullSvg)}")`;
}

function makeRadialDots(count: number, radius: number, dotRadius: number, fill: string, stroke?: string): string {
  return Array.from({ length: count }, (_, i) => {
    const angle = (i * 360) / count;
    const rad = (angle * Math.PI) / 180;
    const x = (60 + Math.cos(rad) * radius).toFixed(1);
    const y = (60 + Math.sin(rad) * radius).toFixed(1);
    return `<circle cx="${x}" cy="${y}" r="${dotRadius}" fill="${fill}"${stroke ? ` stroke="${stroke}" stroke-width="0.8"` : ''}/>`;
  }).join('');
}

function makeRadialDiamonds(count: number, radius: number, size: number, fill: string, stroke?: string): string {
  return Array.from({ length: count }, (_, i) => {
    const angle = (i * 360) / count;
    return `<rect x="${(60 - size / 2).toFixed(1)}" y="${(60 - radius - size / 2).toFixed(1)}" width="${size}" height="${size}" rx="0.8" transform="rotate(45 60 ${(60 - radius).toFixed(1)}) rotate(${angle} 60 60)" fill="${fill}"${stroke ? ` stroke="${stroke}" stroke-width="0.7"` : ''}/>`;
  }).join('');
}

function makeLaurelRing(color: string, highlight: string): string {
  const leftLeaves = Array.from({ length: 10 }, (_, i) => {
    const a = 110 + i * 15;
    return `<ellipse cx="60" cy="6.5" rx="4.2" ry="2.2" transform="rotate(${a} 60 60)" fill="${color}" stroke="${highlight}" stroke-width="0.6"/>`;
  }).join('');
  const rightLeaves = Array.from({ length: 10 }, (_, i) => {
    const a = -110 - i * 15;
    return `<ellipse cx="60" cy="6.5" rx="4.2" ry="2.2" transform="rotate(${a} 60 60)" fill="${color}" stroke="${highlight}" stroke-width="0.6"/>`;
  }).join('');
  return leftLeaves + rightLeaves;
}

export type ShopCatalogEntry = {
  id: string;
  name: string;
  price: number;
  type: 'avatarFrame' | 'avatarBadge';
  assetUrl?: string;
  iconKey?: string;
  description: string;
  category: ShopCategory;
  rarity: ShopRarity;
  tag?: string;
};

export const SHOP_CATEGORIES: {
  id: 'all' | ShopCategory;
  label: string;
  emoji: string;
  onlyFor?: 'avatarFrame' | 'avatarBadge';
}[] = [
  { id: 'all', label: 'Tümü', emoji: '✨' },
  { id: 'islamic', label: 'İslami & Manevi', emoji: '🕌' },
  { id: 'sports', label: 'Spor & Taraftar', emoji: '⚽' },
  { id: 'gaming', label: 'Oyun & Espor', emoji: '🎮' },
  { id: 'nature_space', label: 'Doğa & Uzay', emoji: '🚀' },
  { id: 'science_tech', label: 'Bilim & Okul', emoji: '🧪' },
  { id: 'fun_style', label: 'Eğlence & Tarz', emoji: '🎨' },
  { id: 'letters', label: 'Baş Harfler', emoji: '🔤', onlyFor: 'avatarBadge' },
];

export const SHOP_CATALOG: ShopCatalogEntry[] = [
  // =========================================================================
  // ÇERÇEVELER (28 ADET) - Gerçekçi 3D Metalik & SVG Desenli Çemberler
  // =========================================================================

  // --- İslami & Manevi Çerçeveler ---
  {
    id: 'frame_kabe_gold',
    name: 'Kabe Altın Kuşağı',
    price: 4500,
    type: 'avatarFrame',
    category: 'islamic',
    rarity: 'legendary',
    tag: 'Özel',
    assetUrl: makeRingDataUri(`
      <defs><linearGradient id="g" x1="0" y1="0" x2="1" y2="1"><stop offset="0%" stop-color="#FEF08A"/><stop offset="45%" stop-color="#F59E0B"/><stop offset="100%" stop-color="#92400E"/></linearGradient></defs>
      <circle cx="60" cy="60" r="59" fill="#1E293B"/>
      <circle cx="60" cy="60" r="55" fill="none" stroke="url(#g)" stroke-width="6.5"/>
      <circle cx="60" cy="60" r="50.5" fill="none" stroke="#FEF9C3" stroke-width="1"/>
      ${makeRadialDiamonds(16, 55, 4.4, '#FEF08A', '#92400E')}
      <circle cx="60" cy="5.5" r="3.4" fill="#FDE047" stroke="#78350F" stroke-width="0.9"/>
    `),
    description: '24 ayar altın Hizam kuşağı ve kabartmalı geometrik mühür.',
  },
  {
    id: 'frame_andalus_emerald',
    name: 'Endülüs Zümrüt Çini',
    price: 2400,
    type: 'avatarFrame',
    category: 'islamic',
    rarity: 'epic',
    tag: 'Yeni',
    assetUrl: makeRingDataUri(`
      <defs><linearGradient id="g" x1="0" y1="0" x2="1" y2="1"><stop offset="0%" stop-color="#34D399"/><stop offset="50%" stop-color="#059669"/><stop offset="100%" stop-color="#065F46"/></linearGradient></defs>
      <circle cx="60" cy="60" r="59" fill="url(#g)"/>
      <circle cx="60" cy="60" r="54" fill="none" stroke="#FEF08A" stroke-width="2" stroke-dasharray="6 4"/>
      ${makeRadialDiamonds(12, 54.5, 5.2, '#2DD4BF', '#FDE047')}
      ${makeRadialDots(12, 54.5, 1.5, '#FFFBEB')}
    `),
    description: 'Zümrüt ve turkuaz İznik çini işlemeli altın noktalı çerçeve.',
  },
  {
    id: 'frame_ottoman_tezhip',
    name: 'Osmanlı Tezhip',
    price: 3200,
    type: 'avatarFrame',
    category: 'islamic',
    rarity: 'epic',
    assetUrl: makeRingDataUri(`
      <defs><linearGradient id="g" x1="0" y1="0" x2="1" y2="1"><stop offset="0%" stop-color="#1D4ED8"/><stop offset="50%" stop-color="#1E3A8A"/><stop offset="100%" stop-color="#BE123C"/></linearGradient></defs>
      <circle cx="60" cy="60" r="59" fill="url(#g)"/>
      <circle cx="60" cy="60" r="55" fill="none" stroke="#FBBF24" stroke-width="3"/>
      <circle cx="60" cy="60" r="51.5" fill="none" stroke="#FDE68A" stroke-width="1" stroke-dasharray="2 3"/>
      ${makeRadialDots(16, 55, 2.4, '#FDE047', '#92400E')}
    `),
    description: 'Lacivert, yakut ve altın varaklı klasik saray tezhip sanatı.',
  },
  {
    id: 'frame_ramazan_hilal',
    name: 'Ramazan Hilali',
    price: 1600,
    type: 'avatarFrame',
    category: 'islamic',
    rarity: 'rare',
    assetUrl: makeRingDataUri(`
      <defs><linearGradient id="g" x1="0" y1="0" x2="1" y2="1"><stop offset="0%" stop-color="#312E81"/><stop offset="60%" stop-color="#4338CA"/><stop offset="100%" stop-color="#0EA5E9"/></linearGradient></defs>
      <circle cx="60" cy="60" r="59" fill="url(#g)"/>
      <circle cx="60" cy="60" r="54.5" fill="none" stroke="#FDE047" stroke-width="2" stroke-dasharray="1 5" stroke-linecap="round"/>
      ${makeRadialDots(12, 54.5, 2, '#FEF08A')}
      <path d="M61 2 A4.5 4.5 0 1 0 64.5 9.2 A3.5 3.5 0 1 1 61 2 Z" fill="#FDE047"/>
    `),
    description: 'Safir gece göğünde altın hilal ve parlayan yıldız halkası.',
  },
  {
    id: 'frame_kubbe_gold',
    name: 'Altın Kubbe',
    price: 3800,
    type: 'avatarFrame',
    category: 'islamic',
    rarity: 'legendary',
    assetUrl: makeRingDataUri(`
      <defs><linearGradient id="g" x1="0" y1="0" x2="1" y2="1"><stop offset="0%" stop-color="#FEF08A"/><stop offset="50%" stop-color="#F59E0B"/><stop offset="100%" stop-color="#D97706"/></linearGradient></defs>
      <circle cx="60" cy="60" r="59" fill="url(#g)"/>
      <circle cx="60" cy="60" r="54" fill="none" stroke="#0EA5E9" stroke-width="3.5"/>
      ${makeRadialDots(14, 54, 2.7, '#38BDF8', '#FFFFFF')}
    `),
    description: '24K altın kemerler üzerine işlenmiş gök turkuazı taşlar.',
  },
  {
    id: 'frame_medine_rose',
    name: 'Medine Gülü',
    price: 1400,
    type: 'avatarFrame',
    category: 'islamic',
    rarity: 'rare',
    assetUrl: makeRingDataUri(`
      <defs><linearGradient id="g" x1="0" y1="0" x2="1" y2="1"><stop offset="0%" stop-color="#FCE7F3"/><stop offset="50%" stop-color="#FB7185"/><stop offset="100%" stop-color="#10B981"/></linearGradient></defs>
      <circle cx="60" cy="60" r="59" fill="url(#g)"/>
      ${makeLaurelRing('#10B981', '#065F46')}
      ${makeRadialDots(10, 54, 2.8, '#F43F5E', '#FFF1F2')}
    `),
    description: 'Zümrüt yapraklar arasında açan zarif gül tomurcukları.',
  },

  // --- Spor & Taraftar Çerçeveler ---
  {
    id: 'frame_fener_tribun',
    name: 'Sarı-Lacivert Tribün',
    price: 1200,
    type: 'avatarFrame',
    category: 'sports',
    rarity: 'rare',
    tag: 'Taraftar',
    assetUrl: makeRingDataUri(`
      <circle cx="60" cy="60" r="59" fill="#002366"/>
      <circle cx="60" cy="60" r="54" fill="none" stroke="#FACC15" stroke-width="6.5" stroke-dasharray="18 18"/>
      <circle cx="60" cy="60" r="50.5" fill="none" stroke="#FFFFFF" stroke-width="1"/>
      ${makeRadialDots(8, 54.5, 2.3, '#FEF08A', '#002366')}
    `),
    description: 'Parlak emaye sarı-lacivert şeritli şampiyonluk halkası.',
  },
  {
    id: 'frame_cimbom_aslan',
    name: 'Sarı-Kırmızı Aslan',
    price: 1200,
    type: 'avatarFrame',
    category: 'sports',
    rarity: 'rare',
    tag: 'Taraftar',
    assetUrl: makeRingDataUri(`
      <circle cx="60" cy="60" r="59" fill="#B91C1C"/>
      <circle cx="60" cy="60" r="54" fill="none" stroke="#FBBF24" stroke-width="6.5" stroke-dasharray="18 18"/>
      <circle cx="60" cy="60" r="50.5" fill="none" stroke="#FEF3C7" stroke-width="1"/>
      ${makeRadialDots(8, 54.5, 2.3, '#FDE047', '#7F1D1D')}
    `),
    description: 'Sarı ve kırmızı emaye çizgili güçlü aslan arması.',
  },
  {
    id: 'frame_kartal_bw',
    name: 'Siyah-Beyaz Kartal',
    price: 1200,
    type: 'avatarFrame',
    category: 'sports',
    rarity: 'rare',
    tag: 'Taraftar',
    assetUrl: makeRingDataUri(`
      <circle cx="60" cy="60" r="59" fill="#0F172A"/>
      <circle cx="60" cy="60" r="54" fill="none" stroke="#FFFFFF" stroke-width="6.5" stroke-dasharray="18 18"/>
      <circle cx="60" cy="60" r="50.5" fill="none" stroke="#94A3B8" stroke-width="1.2"/>
      ${makeRadialDots(8, 54.5, 2.2, '#E2E8F0', '#0F172A')}
    `),
    description: 'Krom gümüş şeritli asil siyah-beyaz taraftar halkası.',
  },
  {
    id: 'frame_konyaspor_yb',
    name: 'Yeşil-Beyaz Konyaspor',
    price: 1200,
    type: 'avatarFrame',
    category: 'sports',
    rarity: 'rare',
    tag: 'Taraftar',
    assetUrl: makeRingDataUri(`
      <circle cx="60" cy="60" r="59" fill="#15803D"/>
      <circle cx="60" cy="60" r="54" fill="none" stroke="#FFFFFF" stroke-width="6.5" stroke-dasharray="18 18"/>
      <circle cx="60" cy="60" r="50.5" fill="none" stroke="#BBF7D0" stroke-width="1"/>
      ${makeRadialDots(8, 54.5, 2.2, '#4ADE80', '#14532D')}
    `),
    description: 'Anadolu Kartalı yeşil-beyaz taraftar çerçevesi.',
  },
  {
    id: 'frame_champions_gold',
    name: 'Şampiyonluk Kupası',
    price: 4800,
    type: 'avatarFrame',
    category: 'sports',
    rarity: 'legendary',
    tag: 'Efsane',
    assetUrl: makeRingDataUri(`
      <defs><linearGradient id="g" x1="0" y1="0" x2="1" y2="1"><stop offset="0%" stop-color="#FFFBEB"/><stop offset="45%" stop-color="#FBBF24"/><stop offset="100%" stop-color="#B45309"/></linearGradient></defs>
      <circle cx="60" cy="60" r="59" fill="url(#g)"/>
      ${makeLaurelRing('#FDE047', '#92400E')}
      <circle cx="60" cy="6" r="4" fill="#38BDF8" stroke="#FFFFFF" stroke-width="1.2"/>
    `),
    description: 'Kabartmalı altın defne çelengi ve tepesinde safir mücevher.',
  },
  {
    id: 'frame_pitch_green',
    name: 'Yeşil Saha',
    price: 650,
    type: 'avatarFrame',
    category: 'sports',
    rarity: 'common',
    assetUrl: makeRingDataUri(`
      <circle cx="60" cy="60" r="59" fill="#16A34A"/>
      <circle cx="60" cy="60" r="54.5" fill="none" stroke="#FFFFFF" stroke-width="1.8" stroke-dasharray="8 6"/>
      ${makeRadialDots(6, 54.5, 3, '#FFFFFF', '#0F172A')}
    `),
    description: 'Stadyum çimi ve beyaz saha çizgili futbol çerçevesi.',
  },

  // --- Oyun & Espor Çerçeveler ---
  {
    id: 'frame_arcade_rgb',
    name: 'Arcade Neon RGB',
    price: 3600,
    type: 'avatarFrame',
    category: 'gaming',
    rarity: 'epic',
    tag: 'Popüler',
    assetUrl: makeRingDataUri(`
      <defs><linearGradient id="g" x1="0" y1="0" x2="1" y2="1"><stop offset="0%" stop-color="#EC4899"/><stop offset="35%" stop-color="#F59E0B"/><stop offset="68%" stop-color="#10B981"/><stop offset="100%" stop-color="#3B82F6"/></linearGradient></defs>
      <circle cx="60" cy="60" r="59" fill="url(#g)"/>
      <circle cx="60" cy="60" r="54.5" fill="none" stroke="#FFFFFF" stroke-width="2" stroke-opacity="0.7"/>
      ${makeRadialDiamonds(12, 54.5, 4.2, '#FFFFFF')}
    `),
    description: 'Parlak prizma efektli 360° tam spektrum RGB çerçeve.',
  },
  {
    id: 'frame_cyber_glitch_v2',
    name: 'Siber Hata v2',
    price: 3500,
    type: 'avatarFrame',
    category: 'gaming',
    rarity: 'epic',
    assetUrl: makeRingDataUri(`
      <defs><linearGradient id="g" x1="0" y1="0" x2="1" y2="1"><stop offset="0%" stop-color="#06B6D4"/><stop offset="50%" stop-color="#6366F1"/><stop offset="100%" stop-color="#EC4899"/></linearGradient></defs>
      <circle cx="60" cy="60" r="59" fill="url(#g)"/>
      <circle cx="60" cy="60" r="55" fill="none" stroke="#22D3EE" stroke-width="3" stroke-dasharray="14 4 4 4"/>
      <circle cx="60" cy="60" r="51.5" fill="none" stroke="#F472B6" stroke-width="2" stroke-dasharray="6 8"/>
    `),
    description: 'Çift katmanlı neon cyan ve fuşya dijital sinyal halkası.',
  },
  {
    id: 'frame_toxic_glow',
    name: 'Zehirli Işık',
    price: 2800,
    type: 'avatarFrame',
    category: 'gaming',
    rarity: 'epic',
    assetUrl: makeRingDataUri(`
      <defs><linearGradient id="g" x1="0" y1="0" x2="1" y2="1"><stop offset="0%" stop-color="#84CC16"/><stop offset="50%" stop-color="#10B981"/><stop offset="100%" stop-color="#059669"/></linearGradient></defs>
      <circle cx="60" cy="60" r="59" fill="url(#g)"/>
      ${makeRadialDiamonds(14, 54.5, 4.2, '#ECFCCB', '#14532D')}
    `),
    description: 'Kristal zümrüt ve neon lime enerji halkası.',
  },
  {
    id: 'frame_circuit_board',
    name: 'Devre Kartı',
    price: 4200,
    type: 'avatarFrame',
    category: 'science_tech',
    rarity: 'epic',
    assetUrl: makeRingDataUri(`
      <defs><linearGradient id="g" x1="0" y1="0" x2="1" y2="1"><stop offset="0%" stop-color="#0EA5E9"/><stop offset="100%" stop-color="#1D4ED8"/></linearGradient></defs>
      <circle cx="60" cy="60" r="59" fill="url(#g)"/>
      <circle cx="60" cy="60" r="54.5" fill="none" stroke="#FACC15" stroke-width="2.2" stroke-dasharray="10 4"/>
      ${makeRadialDots(12, 54.5, 2.4, '#FEF08A', '#0369A1')}
    `),
    description: 'Altın mikroçip hatlı parlak kobalt teknoloji halkası.',
  },
  {
    id: 'frame_inferno_ring',
    name: 'Alev Fırtınası',
    price: 2600,
    type: 'avatarFrame',
    category: 'gaming',
    rarity: 'epic',
    assetUrl: makeRingDataUri(`
      <defs><linearGradient id="g" x1="0" y1="0" x2="1" y2="1"><stop offset="0%" stop-color="#FEF08A"/><stop offset="45%" stop-color="#F97316"/><stop offset="100%" stop-color="#DC2626"/></linearGradient></defs>
      <circle cx="60" cy="60" r="59" fill="url(#g)"/>
      ${makeRadialDiamonds(16, 54.5, 4.5, '#FEF08A', '#B91C1C')}
    `),
    description: 'Altın kıvılcımlı kor alev oyuncu halkası.',
  },
  {
    id: 'frame_frost_crystal',
    name: 'Buz Kristali',
    price: 1800,
    type: 'avatarFrame',
    category: 'gaming',
    rarity: 'rare',
    assetUrl: makeRingDataUri(`
      <defs><linearGradient id="g" x1="0" y1="0" x2="1" y2="1"><stop offset="0%" stop-color="#E0F2FE"/><stop offset="50%" stop-color="#38BDF8"/><stop offset="100%" stop-color="#0284C7"/></linearGradient></defs>
      <circle cx="60" cy="60" r="59" fill="url(#g)"/>
      ${makeRadialDiamonds(12, 54.5, 4.8, '#FFFFFF', '#0284C7')}
    `),
    description: 'Kesme cam buz kristalleriyle işlenmiş soğuk zırh.',
  },
  {
    id: 'frame_pixel_hero',
    name: 'Piksel Kahraman',
    price: 900,
    type: 'avatarFrame',
    category: 'gaming',
    rarity: 'common',
    assetUrl: makeRingDataUri(`
      <circle cx="60" cy="60" r="59" fill="#6366F1"/>
      <circle cx="60" cy="60" r="54.5" fill="none" stroke="#F472B6" stroke-width="5.5" stroke-dasharray="6 6"/>
      <circle cx="60" cy="60" r="54.5" fill="none" stroke="#22D3EE" stroke-width="2.5" stroke-dasharray="3 9"/>
    `),
    description: 'Retro 8-bit piksel bloklu arcade halkası.',
  },

  // --- Doğa & Uzay Çerçeveler ---
  {
    id: 'frame_aurora',
    name: 'Aurora Borealis',
    price: 5500,
    type: 'avatarFrame',
    category: 'nature_space',
    rarity: 'legendary',
    tag: 'Efsane',
    assetUrl: makeRingDataUri(`
      <defs><linearGradient id="g" x1="0" y1="0" x2="1" y2="1"><stop offset="0%" stop-color="#34D399"/><stop offset="45%" stop-color="#22D3EE"/><stop offset="100%" stop-color="#818CF8"/></linearGradient></defs>
      <circle cx="60" cy="60" r="59" fill="url(#g)"/>
      <circle cx="60" cy="60" r="54.5" fill="none" stroke="#FFFFFF" stroke-width="1.6" stroke-opacity="0.8"/>
      ${makeRadialDots(14, 54.5, 2.2, '#FEF08A')}
    `),
    description: 'Kutup ışıklarının ışıltılı yıldızlı kuzey halkası.',
  },
  {
    id: 'frame_milky_way',
    name: 'Samanyolu Galaksisi',
    price: 3900,
    type: 'avatarFrame',
    category: 'nature_space',
    rarity: 'epic',
    assetUrl: makeRingDataUri(`
      <defs><linearGradient id="g" x1="0" y1="0" x2="1" y2="1"><stop offset="0%" stop-color="#6D28D9"/><stop offset="50%" stop-color="#DB2777"/><stop offset="100%" stop-color="#2563EB"/></linearGradient></defs>
      <circle cx="60" cy="60" r="59" fill="url(#g)"/>
      ${makeRadialDots(16, 54.5, 2, '#FFFFFF')}
      <circle cx="22" cy="22" r="3.4" fill="#FDE047"/>
      <circle cx="98" cy="96" r="3" fill="#67E8F9"/>
    `),
    description: 'Nebula bulutları ve parlayan galaksi gezegenleri.',
  },
  {
    id: 'frame_sunset_wave',
    name: 'Gün Batımı Sahili',
    price: 1100,
    type: 'avatarFrame',
    category: 'nature_space',
    rarity: 'rare',
    assetUrl: makeRingDataUri(`
      <defs><linearGradient id="g" x1="0" y1="0" x2="1" y2="1"><stop offset="0%" stop-color="#FB7185"/><stop offset="50%" stop-color="#FB923C"/><stop offset="100%" stop-color="#FACC15"/></linearGradient></defs>
      <circle cx="60" cy="60" r="59" fill="url(#g)"/>
      <circle cx="60" cy="60" r="54" fill="none" stroke="#FFFBEB" stroke-width="2" stroke-opacity="0.7"/>
    `),
    description: 'Sıcak yaz akşamlarının altın mercan geçişi.',
  },
  {
    id: 'frame_ocean_deep',
    name: 'Okyanus Dalgası',
    price: 750,
    type: 'avatarFrame',
    category: 'nature_space',
    rarity: 'common',
    assetUrl: makeRingDataUri(`
      <defs><linearGradient id="g" x1="0" y1="0" x2="1" y2="1"><stop offset="0%" stop-color="#38BDF8"/><stop offset="50%" stop-color="#06B6D4"/><stop offset="100%" stop-color="#10B981"/></linearGradient></defs>
      <circle cx="60" cy="60" r="59" fill="url(#g)"/>
      ${makeRadialDots(12, 54.5, 2.2, '#E0F2FE')}
    `),
    description: 'Ferah turkuaz sular ve inci köpüğü halkası.',
  },
  {
    id: 'frame_spring_blossom',
    name: 'Bahar Çiçekleri',
    price: 850,
    type: 'avatarFrame',
    category: 'nature_space',
    rarity: 'common',
    assetUrl: makeRingDataUri(`
      <defs><linearGradient id="g" x1="0" y1="0" x2="1" y2="1"><stop offset="0%" stop-color="#F9A8D4"/><stop offset="50%" stop-color="#C4B5FD"/><stop offset="100%" stop-color="#86EFAC"/></linearGradient></defs>
      <circle cx="60" cy="60" r="59" fill="url(#g)"/>
      ${makeRadialDots(12, 54.5, 3.1, '#FFF1F2', '#EC4899')}
    `),
    description: 'Sakura pembe çiçekleri ve taze bahar yaprakları.',
  },

  // --- Eğlence & Tarz Çerçeveler ---
  {
    id: 'frame_candy_rainbow',
    name: 'Şeker Gökkuşağı',
    price: 950,
    type: 'avatarFrame',
    category: 'fun_style',
    rarity: 'common',
    tag: 'Eğlenceli',
    assetUrl: makeRingDataUri(`
      <defs><linearGradient id="g" x1="0" y1="0" x2="1" y2="1"><stop offset="0%" stop-color="#FB7185"/><stop offset="25%" stop-color="#FBBF24"/><stop offset="50%" stop-color="#4ADE80"/><stop offset="75%" stop-color="#38BDF8"/><stop offset="100%" stop-color="#C084FC"/></linearGradient></defs>
      <circle cx="60" cy="60" r="59" fill="url(#g)"/>
      <circle cx="60" cy="60" r="54.5" fill="none" stroke="#FFFFFF" stroke-width="2.2" stroke-dasharray="4 6" stroke-linecap="round"/>
    `),
    description: 'Pastel renklerle tatlı ve neşeli şeker halkası.',
  },
  {
    id: 'frame_holo_prism',
    name: 'Hologram Prizma',
    price: 3100,
    type: 'avatarFrame',
    category: 'fun_style',
    rarity: 'epic',
    assetUrl: makeRingDataUri(`
      <defs><linearGradient id="g" x1="0" y1="0" x2="1" y2="1"><stop offset="0%" stop-color="#E0E7FF"/><stop offset="30%" stop-color="#F0ABFC"/><stop offset="65%" stop-color="#67E8F9"/><stop offset="100%" stop-color="#FDE68A"/></linearGradient></defs>
      <circle cx="60" cy="60" r="59" fill="url(#g)"/>
      ${makeRadialDiamonds(14, 54.5, 4, '#FFFFFF', '#A855F7')}
    `),
    description: 'Yanardöner gümüş-pembe kristal prizma çerçeve.',
  },
  {
    id: 'frame_carbon_pro',
    name: 'Gümüş Titanyum',
    price: 1500,
    type: 'avatarFrame',
    category: 'fun_style',
    rarity: 'rare',
    assetUrl: makeRingDataUri(`
      <defs><linearGradient id="g" x1="0" y1="0" x2="1" y2="1"><stop offset="0%" stop-color="#F8FAFC"/><stop offset="45%" stop-color="#94A3B8"/><stop offset="100%" stop-color="#475569"/></linearGradient></defs>
      <circle cx="60" cy="60" r="59" fill="url(#g)"/>
      <circle cx="60" cy="60" r="54.5" fill="none" stroke="#FFFFFF" stroke-width="1.6"/>
      ${makeRadialDots(12, 54.5, 2, '#F1F5F9', '#334155')}
    `),
    description: 'Fırçalanmış gümüş ve parlak titanyum perçinli şık çerçeve.',
  },
  {
    id: 'frame_lava_lamp',
    name: 'Lav Lambası',
    price: 1700,
    type: 'avatarFrame',
    category: 'fun_style',
    rarity: 'rare',
    assetUrl: makeRingDataUri(`
      <defs><linearGradient id="g" x1="0" y1="0" x2="1" y2="1"><stop offset="0%" stop-color="#A855F7"/><stop offset="50%" stop-color="#EC4899"/><stop offset="100%" stop-color="#F59E0B"/></linearGradient></defs>
      <circle cx="60" cy="60" r="59" fill="url(#g)"/>
      ${makeRadialDots(10, 54.5, 3.2, '#FDE047', '#DB2777')}
    `),
    description: 'Akışkan renkli neon baloncuk halkası.',
  },

  // =========================================================================
  // ROZETLER — İSLAMİ & MANEVİ (24 ADET)
  // =========================================================================
  {
    id: 'badge_kabe',
    name: 'Kabe-i Muazzama',
    price: 2500,
    type: 'avatarBadge',
    category: 'islamic',
    rarity: 'legendary',
    tag: 'Özel',
    iconKey: 'kabe',
    description: 'Müslümanların kıblesi, altın kuşaklı mübarek Kabe simgesi.',
  },
  {
    id: 'badge_cami',
    name: 'Gönül Camisi',
    price: 1400,
    type: 'avatarBadge',
    category: 'islamic',
    rarity: 'rare',
    iconKey: 'cami',
    description: 'Kubbesi ve minareleriyle huzur veren cami rozeti.',
  },
  {
    id: 'badge_hilal',
    name: 'İslam Hilali',
    price: 800,
    type: 'avatarBadge',
    category: 'islamic',
    rarity: 'rare',
    iconKey: 'hilal',
    description: 'Zarafet ve umudun simgesi parlayan hilal ve yıldız.',
  },
  {
    id: 'badge_tesbih',
    name: 'Zikir Tesbihi',
    price: 650,
    type: 'avatarBadge',
    category: 'islamic',
    rarity: 'common',
    iconKey: 'tesbih',
    description: 'Huzur, sabır ve şükür hatırlatıcısı.',
  },
  {
    id: 'badge_quran_light',
    name: 'Kur’an Nuru',
    price: 2800,
    type: 'avatarBadge',
    category: 'islamic',
    rarity: 'legendary',
    tag: 'Yeni',
    iconKey: 'quran_light',
    description: 'Kalpleri aydınlatan ilim ve hikmet kitabı.',
  },
  {
    id: 'badge_fanus',
    name: 'Ramazan Feneri',
    price: 1100,
    type: 'avatarBadge',
    category: 'islamic',
    rarity: 'rare',
    tag: 'Yeni',
    iconKey: 'ramadan_lantern',
    description: 'Ramazan akşamlarının sıcacık altın ışığı.',
  },
  {
    id: 'badge_selcuklu_yildizi',
    name: 'Selçuklu Yıldızı',
    price: 1900,
    type: 'avatarBadge',
    category: 'islamic',
    rarity: 'epic',
    tag: 'Yeni',
    iconKey: 'seljuk_star',
    description: 'Sekiz köşesiyle merhamet, şefkat, sabır ve doğruluğun simgesi.',
  },
  {
    id: 'badge_ilim_mesale',
    name: 'İlim Meşalesi',
    price: 900,
    type: 'avatarBadge',
    category: 'islamic',
    rarity: 'rare',
    iconKey: 'sun_aura',
    description: 'Öğrenme aşkıyla parlayan bilgelik güneşi.',
  },
  {
    id: 'badge_bereket_yapragi',
    name: 'Zeytin Dalı (Barış)',
    price: 550,
    type: 'avatarBadge',
    category: 'islamic',
    rarity: 'common',
    iconKey: 'leaf',
    description: 'Selamet, kardeşlik ve bereket sembolü.',
  },
  {
    id: 'badge_ahlak_yildizi',
    name: 'Güzel Ahlak',
    price: 1300,
    type: 'avatarBadge',
    category: 'islamic',
    rarity: 'rare',
    iconKey: 'crescent_star',
    description: 'Doğruluk, saygı ve iyilik yolunun yıldızı.',
  },
  {
    id: 'badge_mescid_nebevi',
    name: 'Mescid-i Nebevi',
    price: 5200,
    type: 'avatarBadge',
    category: 'islamic',
    rarity: 'legendary',
    tag: 'Yeni',
    iconKey: 'mescid_nebevi',
    description: 'Yeşil kubbe ve minarelerin huzurlu silueti.',
  },
  {
    id: 'badge_mushaf',
    name: 'Mushaf',
    price: 2400,
    type: 'avatarBadge',
    category: 'islamic',
    rarity: 'epic',
    tag: 'Yeni',
    iconKey: 'mushaf',
    description: 'Altın tezhipli Kur\'an-ı Kerim.',
  },
  {
    id: 'badge_sadaka',
    name: 'Sadaka Kutusu',
    price: 1200,
    type: 'avatarBadge',
    category: 'islamic',
    rarity: 'rare',
    tag: 'Yeni',
    iconKey: 'sadaka',
    description: 'Paylaşmanın ve bereketin simgesi.',
  },
  {
    id: 'badge_ramazan_davulu',
    name: 'Ramazan Davulu',
    price: 1800,
    type: 'avatarBadge',
    category: 'islamic',
    rarity: 'rare',
    tag: 'Yeni',
    iconKey: 'ramazan_davulu',
    description: 'Ramazan akşamlarının neşeli davulu.',
  },
  {
    id: 'badge_zekat_altini',
    name: 'Zekât Altını',
    price: 3400,
    type: 'avatarBadge',
    category: 'islamic',
    rarity: 'epic',
    tag: 'Yeni',
    iconKey: 'zekat_altini',
    description: 'Bereketle çoğalan altın sikkeler.',
  },
  {
    id: 'badge_cennet_kapisi',
    name: 'Cennet Kapısı',
    price: 6000,
    type: 'avatarBadge',
    category: 'islamic',
    rarity: 'legendary',
    tag: 'Yeni',
    iconKey: 'cennet_kapisi',
    description: 'Işık saçan altın kapı.',
  },
  {
    id: 'badge_kubbetus_sahra',
    name: 'Kubbetü’s-Sahra',
    price: 5600,
    type: 'avatarBadge',
    category: 'islamic',
    rarity: 'legendary',
    tag: 'Yeni',
    iconKey: 'kubbetus_sahra',
    description: 'Altın kubbesi ve mavi çinileriyle Kudüs’ün mübarek simgesi.',
  },
  {
    id: 'badge_mescid_aksa',
    name: 'Mescid-i Aksa',
    price: 5400,
    type: 'avatarBadge',
    category: 'islamic',
    rarity: 'legendary',
    tag: 'Yeni',
    iconKey: 'mescid_aksa',
    description: 'Kurşuni kubbesi ve revaklarıyla Mescid-i Aksa silueti.',
  },
  {
    id: 'badge_mihrap',
    name: 'Mihrap',
    price: 2200,
    type: 'avatarBadge',
    category: 'islamic',
    rarity: 'epic',
    tag: 'Yeni',
    iconKey: 'mihrap',
    description: 'Mukarnas nişi, çini bordürü ve kandilleriyle mihrap.',
  },
  {
    id: 'badge_seccade',
    name: 'Osmanlı Seccadesi',
    price: 1600,
    type: 'avatarBadge',
    category: 'islamic',
    rarity: 'rare',
    tag: 'Yeni',
    iconKey: 'seccade',
    description: 'Mihrap motifli, altın saçaklı dokuma seccade.',
  },
  {
    id: 'badge_zemzem',
    name: 'Zemzem Bereketi',
    price: 2100,
    type: 'avatarBadge',
    category: 'islamic',
    rarity: 'epic',
    tag: 'Yeni',
    iconKey: 'zemzem',
    description: 'Pirinç ibrikten taşan berrak zemzem suyu.',
  },
  {
    id: 'badge_gul',
    name: 'Gül-i Muhammedî',
    price: 3000,
    type: 'avatarBadge',
    category: 'islamic',
    rarity: 'legendary',
    tag: 'Yeni',
    iconKey: 'gul',
    description: 'Çiy damlalı katmanlı gül ve zümrüt yapraklar.',
  },
  {
    id: 'badge_dua',
    name: 'Dua Eden Eller',
    price: 2600,
    type: 'avatarBadge',
    category: 'islamic',
    rarity: 'epic',
    tag: 'Yeni',
    iconKey: 'dua',
    description: 'Semaya açılan eller ve altın nur zerreleri.',
  },
  {
    id: 'badge_tugra',
    name: 'Osmanlı Tuğrası',
    price: 4800,
    type: 'avatarBadge',
    category: 'islamic',
    rarity: 'legendary',
    tag: 'Yeni',
    iconKey: 'tugra',
    description: 'Zümrüt zemin üzerinde işlemeli altın tuğra.',
  },

  // =========================================================================
  // ROZETLER — SPOR & TARAFTAR (15 ADET)
  // =========================================================================
  {
    id: 'badge_fan_fb',
    name: 'Sarı-Lacivert (FB)',
    price: 950,
    type: 'avatarBadge',
    category: 'sports',
    rarity: 'rare',
    tag: 'Taraftar',
    iconKey: 'fb',
    description: 'Sarı-lacivert renklere gönül verenlerin rozeti.',
  },
  {
    id: 'badge_fan_gs',
    name: 'Sarı-Kırmızı (GS)',
    price: 950,
    type: 'avatarBadge',
    category: 'sports',
    rarity: 'rare',
    tag: 'Taraftar',
    iconKey: 'gs',
    description: 'Sarı-kırmızı aslan ruhunu profiline taşı.',
  },
  {
    id: 'badge_fan_bjk',
    name: 'Siyah-Beyaz (BJK)',
    price: 950,
    type: 'avatarBadge',
    category: 'sports',
    rarity: 'rare',
    tag: 'Taraftar',
    iconKey: 'bjk',
    description: 'Kara Kartal asaletini simgeleyen rozet.',
  },
  {
    id: 'badge_fan_ks',
    name: 'Yeşil-Beyaz (KS)',
    price: 950,
    type: 'avatarBadge',
    category: 'sports',
    rarity: 'rare',
    tag: 'Taraftar',
    iconKey: 'ks',
    description: 'Çift başlı Anadolu Kartalı simgeli Konyaspor arması.',
  },
  {
    id: 'badge_football',
    name: 'Altın Krampon',
    price: 700,
    type: 'avatarBadge',
    category: 'sports',
    rarity: 'common',
    iconKey: 'football',
    description: 'Sahanın parlayan yıldızı.',
  },
  {
    id: 'badge_basketball',
    name: 'Ateşli Basket',
    price: 700,
    type: 'avatarBadge',
    category: 'sports',
    rarity: 'common',
    iconKey: 'basketball',
    description: 'Potaları yakan atış.',
  },
  {
    id: 'badge_volleyball',
    name: 'Filenin Sultanı',
    price: 700,
    type: 'avatarBadge',
    category: 'sports',
    rarity: 'common',
    tag: 'Yeni',
    iconKey: 'volleyball',
    description: 'Smaç ve blok ustaları için voleybol rozeti.',
  },
  {
    id: 'badge_archery',
    name: 'Altın Okçu',
    price: 1250,
    type: 'avatarBadge',
    category: 'sports',
    rarity: 'rare',
    iconKey: 'target',
    description: 'Ata sporumuz okçulukta tam 12’den isabet!',
  },
  {
    id: 'badge_gold_medal',
    name: 'Birincilik Madalyası',
    price: 2100,
    type: 'avatarBadge',
    category: 'sports',
    rarity: 'epic',
    iconKey: 'medal',
    description: 'Kürsünün en üst basamağına yakışır altın madalya.',
  },
  {
    id: 'badge_super_trophy',
    name: 'Süper Kupa',
    price: 3600,
    type: 'avatarBadge',
    category: 'sports',
    rarity: 'legendary',
    iconKey: 'trophy',
    description: 'Turnuvaların yenilmez şampiyonu.',
  },
  {
    id: 'badge_runner',
    name: 'Rüzgar Koşucu',
    price: 500,
    type: 'avatarBadge',
    category: 'sports',
    rarity: 'common',
    iconKey: 'wind',
    description: 'Hızlı bitiren ve pes etmeyen sporcu.',
  },
  {
    id: 'badge_golden_whistle',
    name: 'Altın Düdük',
    price: 1500,
    type: 'avatarBadge',
    category: 'sports',
    rarity: 'rare',
    tag: 'Yeni',
    iconKey: 'golden_whistle',
    description: 'Fair play ve hakemlik ruhu.',
  },
  {
    id: 'badge_champion_ring',
    name: 'Şampiyonluk Yüzüğü',
    price: 4500,
    type: 'avatarBadge',
    category: 'sports',
    rarity: 'legendary',
    tag: 'Yeni',
    iconKey: 'champion_ring',
    description: 'Elmas taçlı şampiyon yüzüğü.',
  },
  {
    id: 'badge_swimmer',
    name: 'Yüzme Şampiyonu',
    price: 1400,
    type: 'avatarBadge',
    category: 'sports',
    rarity: 'rare',
    tag: 'Yeni',
    iconKey: 'swimmer',
    description: 'Dalgaları yaran hızlı yüzücü.',
  },
  {
    id: 'badge_ice_skate',
    name: 'Buz Pateni Yıldızı',
    price: 1600,
    type: 'avatarBadge',
    category: 'sports',
    rarity: 'rare',
    tag: 'Yeni',
    iconKey: 'ice_skate',
    description: 'Buz üstünde zarif süzülüş.',
  },

  // =========================================================================
  // ROZETLER — OYUN & ESPOR (19 ADET)
  // =========================================================================
  {
    id: 'badge_diamond_v2',
    name: 'Kusursuz Elmas',
    price: 5000,
    type: 'avatarBadge',
    category: 'gaming',
    rarity: 'legendary',
    iconKey: 'diamond',
    description: 'Sonsuz zenginlik ve prestij.',
  },
  {
    id: 'badge_crown',
    name: 'Kraliyet Tacı',
    price: 5000,
    type: 'avatarBadge',
    category: 'gaming',
    rarity: 'legendary',
    iconKey: 'crown',
    description: 'Gerçek liderler için altın parıltı.',
  },
  {
    id: 'badge_elite_gamer',
    name: 'Elite Gamer',
    price: 12000,
    type: 'avatarBadge',
    category: 'gaming',
    rarity: 'legendary',
    tag: 'VIP',
    iconKey: 'elite_gamer',
    description: 'Sadece en iyiler için.',
  },
  {
    id: 'badge_legendary_leader',
    name: 'Efsanevi Lider',
    price: 3000,
    type: 'avatarBadge',
    category: 'gaming',
    rarity: 'epic',
    iconKey: 'legendary_leader',
    description: 'Savaş meydanlarının kralı.',
  },
  {
    id: 'badge_cyber_skull',
    name: 'Siber Kuru Kafa',
    price: 4500,
    type: 'avatarBadge',
    category: 'gaming',
    rarity: 'epic',
    iconKey: 'cyber_skull',
    description: 'Dijital korsanların sembolü.',
  },
  {
    id: 'badge_ninja',
    name: 'Gölge Ninja',
    price: 2200,
    type: 'avatarBadge',
    category: 'gaming',
    rarity: 'epic',
    tag: 'Yeni',
    iconKey: 'ninja',
    description: 'Hızlı, sessiz ve keskin nişancı yıldızı.',
  },
  {
    id: 'badge_samurai',
    name: 'Çift Kılıç Ustası',
    price: 1900,
    type: 'avatarBadge',
    category: 'gaming',
    rarity: 'rare',
    iconKey: 'samurai',
    description: 'Düelloların korkusuz ustası.',
  },
  {
    id: 'badge_flame_gold',
    name: 'Kızıl Alev',
    price: 1400,
    type: 'avatarBadge',
    category: 'gaming',
    rarity: 'rare',
    iconKey: 'flame',
    description: 'Serisi bozulmayan ateşli oyuncu.',
  },
  {
    id: 'badge_flame_silver',
    name: 'Gümüş Kıvılcım',
    price: 850,
    type: 'avatarBadge',
    category: 'gaming',
    rarity: 'rare',
    iconKey: 'silver_flame',
    description: 'Parlayan gümüş enerji ateşi.',
  },
  {
    id: 'badge_flame_bronze',
    name: 'Bronz Alev',
    price: 450,
    type: 'avatarBadge',
    category: 'gaming',
    rarity: 'common',
    iconKey: 'bronze_flame',
    description: 'Macera yeni başlıyor!',
  },
  {
    id: 'badge_gamepad',
    name: 'Retro Oyuncu',
    price: 900,
    type: 'avatarBadge',
    category: 'gaming',
    rarity: 'rare',
    iconKey: 'gamepad',
    description: 'Neon ışıklı klasik kontrolcü.',
  },
  {
    id: 'badge_shield',
    name: 'Plazma Kalkanı',
    price: 750,
    type: 'avatarBadge',
    category: 'gaming',
    rarity: 'common',
    iconKey: 'shield',
    description: 'Enerji yüklü koruma.',
  },
  {
    id: 'badge_bolt',
    name: 'Elektrik Yıldırımı',
    price: 800,
    type: 'avatarBadge',
    category: 'gaming',
    rarity: 'common',
    iconKey: 'bolt',
    description: 'Yüksek voltajlı enerji.',
  },
  {
    id: 'badge_cyber_guardian',
    name: 'Siber Muhafız',
    price: 800,
    type: 'avatarBadge',
    category: 'gaming',
    rarity: 'common',
    iconKey: 'cyber_guardian',
    description: 'Sistemi koruyan güç.',
  },
  {
    id: 'badge_dragon',
    name: 'Efsanevi Ejderha',
    price: 6500,
    type: 'avatarBadge',
    category: 'gaming',
    rarity: 'legendary',
    tag: 'Yeni',
    iconKey: 'dragon',
    description: 'Ateş nefesli efsanevi koruyucu.',
  },
  {
    id: 'badge_pixel_hero',
    name: 'Piksel Kahraman',
    price: 1900,
    type: 'avatarBadge',
    category: 'gaming',
    rarity: 'epic',
    tag: 'Yeni',
    iconKey: 'pixel_hero',
    description: '8-bit dünyasının kahramanı.',
  },
  {
    id: 'badge_vr_headset',
    name: 'Sanal Gerçeklik',
    price: 3800,
    type: 'avatarBadge',
    category: 'gaming',
    rarity: 'epic',
    tag: 'Yeni',
    iconKey: 'vr_headset',
    description: 'Yeni dünyalara açılan vizör.',
  },
  {
    id: 'badge_esport_trophy',
    name: 'E-Spor Şampiyonu',
    price: 4800,
    type: 'avatarBadge',
    category: 'gaming',
    rarity: 'legendary',
    tag: 'Yeni',
    iconKey: 'esport_trophy',
    description: 'Sanal arenaların kupası.',
  },
  {
    id: 'badge_space_invader',
    name: 'Retro Uzaylı',
    price: 2100,
    type: 'avatarBadge',
    category: 'gaming',
    rarity: 'epic',
    tag: 'Yeni',
    iconKey: 'space_invader',
    description: 'Neon arcade salonlarının efsanesi.',
  },

  // =========================================================================
  // ROZETLER — DOĞA, HAYVANLAR & UZAY (15 ADET)
  // =========================================================================
  {
    id: 'badge_elemental_master',
    name: 'Element Ustası',
    price: 8000,
    type: 'avatarBadge',
    category: 'nature_space',
    rarity: 'legendary',
    iconKey: 'elemental',
    description: 'Ateş ve buzun dengesi.',
  },
  {
    id: 'badge_astronaut',
    name: 'Uzay Yolcusu',
    price: 1800,
    type: 'avatarBadge',
    category: 'nature_space',
    rarity: 'rare',
    iconKey: 'astronaut',
    description: 'Yıldızların ötesine yolculuk.',
  },
  {
    id: 'badge_telescope',
    name: 'Derin Uzay',
    price: 1700,
    type: 'avatarBadge',
    category: 'nature_space',
    rarity: 'rare',
    iconKey: 'telescope',
    description: 'Evreni keşfet.',
  },
  {
    id: 'badge_cat',
    name: 'Sevimli Pati',
    price: 600,
    type: 'avatarBadge',
    category: 'nature_space',
    rarity: 'common',
    tag: 'Şirin',
    iconKey: 'cat',
    description: 'Tatlı ve meraklı dostumuz kedi rozeti.',
  },
  {
    id: 'badge_dog',
    name: 'Sadık Dost',
    price: 600,
    type: 'avatarBadge',
    category: 'nature_space',
    rarity: 'common',
    iconKey: 'dog',
    description: 'Her zaman neşeli en yakın dost.',
  },
  {
    id: 'badge_bird',
    name: 'Özgür Kuş',
    price: 550,
    type: 'avatarBadge',
    category: 'nature_space',
    rarity: 'common',
    iconKey: 'bird',
    description: 'Gökyüzünde süzülen barış kuşu.',
  },
  {
    id: 'badge_rainbow',
    name: 'Gökkuşağı',
    price: 1100,
    type: 'avatarBadge',
    category: 'nature_space',
    rarity: 'rare',
    iconKey: 'rainbow',
    description: 'Yağmur sonrası çıkan umut renkleri.',
  },
  {
    id: 'badge_snowflake',
    name: 'Kar Tanesi',
    price: 500,
    type: 'avatarBadge',
    category: 'nature_space',
    rarity: 'common',
    iconKey: 'snowflake',
    description: 'Her biri eşsiz kış kristali.',
  },
  {
    id: 'badge_comet',
    name: 'Altın Yıldız',
    price: 950,
    type: 'avatarBadge',
    category: 'nature_space',
    rarity: 'rare',
    iconKey: 'star',
    description: 'Karanlığı aydınlatan parlak yıldız.',
  },
  {
    id: 'badge_zodiac',
    name: 'Takımyıldız',
    price: 1450,
    type: 'avatarBadge',
    category: 'nature_space',
    rarity: 'rare',
    iconKey: 'zodiac',
    description: 'Gece gökyüzünün gizemli yıldız haritası.',
  },
  {
    id: 'badge_anchor',
    name: 'Kaptan Çapası',
    price: 850,
    type: 'avatarBadge',
    category: 'nature_space',
    rarity: 'common',
    iconKey: 'anchor',
    description: 'Fırtınalı denizlerin cesur kaptanı.',
  },
  {
    id: 'badge_planet_ring',
    name: 'Halkalı Gezegen',
    price: 4200,
    type: 'avatarBadge',
    category: 'nature_space',
    rarity: 'legendary',
    tag: 'Yeni',
    iconKey: 'planet_ring',
    description: 'Altın halkalı mor dev gezegen.',
  },
  {
    id: 'badge_aurora',
    name: 'Kuzey Işıkları',
    price: 3000,
    type: 'avatarBadge',
    category: 'nature_space',
    rarity: 'epic',
    tag: 'Yeni',
    iconKey: 'aurora',
    description: 'Kutup göğünün dans eden ışıkları.',
  },
  {
    id: 'badge_moon_light',
    name: 'Ay Işığı',
    price: 1700,
    type: 'avatarBadge',
    category: 'nature_space',
    rarity: 'rare',
    tag: 'Yeni',
    iconKey: 'moon_light',
    description: 'Bulutların ardından parlayan hilal.',
  },
  {
    id: 'badge_volcano',
    name: 'Volkan Enerjisi',
    price: 2300,
    type: 'avatarBadge',
    category: 'nature_space',
    rarity: 'epic',
    tag: 'Yeni',
    iconKey: 'volcano',
    description: 'İçindeki lavları tutuşturan güç.',
  },

  // =========================================================================
  // ROZETLER — BİLİM, OKUL & TEKNOLOJİ (17 ADET)
  // =========================================================================
  {
    id: 'badge_future_architect',
    name: 'Geleceğin Mimarı',
    price: 5000,
    type: 'avatarBadge',
    category: 'science_tech',
    rarity: 'legendary',
    iconKey: 'future_architect',
    description: 'Teknoloji ve vizyon.',
  },
  {
    id: 'badge_digital_id',
    name: 'Dijital Kimlik',
    price: 3200,
    type: 'avatarBadge',
    category: 'science_tech',
    rarity: 'epic',
    iconKey: 'digital_id',
    description: 'Sisteme erişim anahtarı.',
  },
  {
    id: 'badge_robot',
    name: 'Akıllı Robot',
    price: 1650,
    type: 'avatarBadge',
    category: 'science_tech',
    rarity: 'rare',
    tag: 'Yeni',
    iconKey: 'robot',
    description: 'Yapay zeka çağının neşeli asistanı.',
  },
  {
    id: 'badge_atom',
    name: 'Holo Atom',
    price: 1600,
    type: 'avatarBadge',
    category: 'science_tech',
    rarity: 'rare',
    iconKey: 'atom',
    description: 'Bilimin holografik hali.',
  },
  {
    id: 'badge_brain',
    name: 'Siber Beyin',
    price: 1500,
    type: 'avatarBadge',
    category: 'science_tech',
    rarity: 'rare',
    iconKey: 'brain',
    description: 'Veri işleyen zihin.',
  },
  {
    id: 'badge_code_master',
    name: 'Kod Ustası',
    price: 1500,
    type: 'avatarBadge',
    category: 'science_tech',
    rarity: 'rare',
    iconKey: 'code_master',
    description: 'Dijital dünyanın dilini konuşanlar.',
  },
  {
    id: 'badge_binary',
    name: 'Matris Kodu',
    price: 1350,
    type: 'avatarBadge',
    category: 'science_tech',
    rarity: 'rare',
    iconKey: 'binary',
    description: '0 ve 1’lerin gizli dünyası.',
  },
  {
    id: 'badge_graduation',
    name: 'Mezuniyet Kepi',
    price: 1200,
    type: 'avatarBadge',
    category: 'science_tech',
    rarity: 'rare',
    tag: 'Okul',
    iconKey: 'graduation',
    description: 'Azmin ve başarının akademik ödülü.',
  },
  {
    id: 'badge_book',
    name: 'Mistik Kitap',
    price: 1100,
    type: 'avatarBadge',
    category: 'science_tech',
    rarity: 'rare',
    iconKey: 'book',
    description: 'Büyülü bilgi kaynağı.',
  },
  {
    id: 'badge_microscope',
    name: 'Kaşif Mikroskop',
    price: 900,
    type: 'avatarBadge',
    category: 'science_tech',
    rarity: 'common',
    iconKey: 'microscope',
    description: 'Görünmeyen dünyaları keşfet.',
  },
  {
    id: 'badge_lightbulb',
    name: 'Parlak Fikir',
    price: 600,
    type: 'avatarBadge',
    category: 'science_tech',
    rarity: 'common',
    iconKey: 'lightbulb',
    description: 'Her soruna dahice bir çözüm!',
  },
  {
    id: 'badge_infinity',
    name: 'Sonsuz Bilgi',
    price: 2000,
    type: 'avatarBadge',
    category: 'science_tech',
    rarity: 'epic',
    iconKey: 'infinity',
    description: 'Öğrenmenin sınırı yoktur.',
  },
  {
    id: 'badge_pencil',
    name: 'Parlak Kalem',
    price: 400,
    type: 'avatarBadge',
    category: 'science_tech',
    rarity: 'common',
    iconKey: 'pencil',
    description: 'Yaratıcı fikirler.',
  },
  {
    id: 'badge_ai_chip',
    name: 'Yapay Zekâ',
    price: 5500,
    type: 'avatarBadge',
    category: 'science_tech',
    rarity: 'legendary',
    tag: 'Yeni',
    iconKey: 'ai_chip',
    description: 'Nöral işlem gücünün merkezi.',
  },
  {
    id: 'badge_rocket',
    name: 'Uzay Roketi',
    price: 3600,
    type: 'avatarBadge',
    category: 'science_tech',
    rarity: 'epic',
    tag: 'Yeni',
    iconKey: 'rocket',
    description: 'Yıldızlara doğru fırlat.',
  },
  {
    id: 'badge_test_tube',
    name: 'Deney Tüpü',
    price: 1350,
    type: 'avatarBadge',
    category: 'science_tech',
    rarity: 'rare',
    tag: 'Yeni',
    iconKey: 'test_tube',
    description: 'Renkli deneylerin büyüsü.',
  },
  {
    id: 'badge_math_genius',
    name: 'Matematik Dehası',
    price: 2500,
    type: 'avatarBadge',
    category: 'science_tech',
    rarity: 'epic',
    tag: 'Yeni',
    iconKey: 'math_genius',
    description: 'Sayıların ve geometrinin ustası.',
  },

  // =========================================================================
  // ROZETLER — EĞLENCE, MESLEK & TARZ (22 ADET)
  // =========================================================================
  {
    id: 'badge_neon_sign_premium',
    name: 'Neon Tabela (Premium)',
    price: 2800,
    type: 'avatarBadge',
    category: 'fun_style',
    rarity: 'epic',
    iconKey: 'neon_sign',
    description: 'Daha parlak, daha dikkat çekici.',
  },
  {
    id: 'badge_dj',
    name: 'Süper DJ',
    price: 1450,
    type: 'avatarBadge',
    category: 'fun_style',
    rarity: 'rare',
    tag: 'Müzik',
    iconKey: 'dj',
    description: 'Partinin ve ritmin kontrolü sende!',
  },
  {
    id: 'badge_music',
    name: 'Neon Müzik',
    price: 700,
    type: 'avatarBadge',
    category: 'fun_style',
    rarity: 'common',
    iconKey: 'music',
    description: 'Ritmin parlak renkleri.',
  },
  {
    id: 'badge_pixel_heart',
    name: 'Piksel Kalp',
    price: 650,
    type: 'avatarBadge',
    category: 'fun_style',
    rarity: 'common',
    iconKey: 'pixel_heart',
    description: 'Retro oyun sevgisi ve ekstra can!',
  },
  {
    id: 'badge_heart',
    name: 'Parlayan Kalp',
    price: 600,
    type: 'avatarBadge',
    category: 'fun_style',
    rarity: 'common',
    iconKey: 'heart',
    description: 'Sevgi dolu ve ışıltılı.',
  },
  {
    id: 'badge_pizza',
    name: 'Sıcak Pizza',
    price: 450,
    type: 'avatarBadge',
    category: 'fun_style',
    rarity: 'common',
    tag: 'Lezzet',
    iconKey: 'pizza',
    description: 'Tenefüsün en sevilen atıştırmalığı!',
  },
  {
    id: 'badge_coffee',
    name: 'Sıcak Çikolata',
    price: 450,
    type: 'avatarBadge',
    category: 'fun_style',
    rarity: 'common',
    iconKey: 'coffee',
    description: 'Ders çalışırken sıcacık bir mola.',
  },
  {
    id: 'badge_camera',
    name: 'Anı Yakala',
    price: 850,
    type: 'avatarBadge',
    category: 'fun_style',
    rarity: 'common',
    iconKey: 'camera',
    description: 'En güzel anıların fotoğrafçısı.',
  },
  {
    id: 'badge_palette',
    name: 'Ressam Paleti',
    price: 750,
    type: 'avatarBadge',
    category: 'fun_style',
    rarity: 'common',
    iconKey: 'palette',
    description: 'Hayal dünyanı renklendir.',
  },
  {
    id: 'badge_smile',
    name: 'Tebessüm',
    price: 350,
    type: 'avatarBadge',
    category: 'fun_style',
    rarity: 'common',
    iconKey: 'smile',
    description: 'Gülümsemek sadakadır, enerjini paylaş!',
  },
  {
    id: 'badge_megaphone',
    name: 'Sınıf Sözcüsü',
    price: 700,
    type: 'avatarBadge',
    category: 'fun_style',
    rarity: 'common',
    iconKey: 'megaphone',
    description: 'Sesini duyur, fikirlerini paylaş!',
  },
  {
    id: 'badge_police',
    name: 'Adalet Rozeti',
    price: 1200,
    type: 'avatarBadge',
    category: 'fun_style',
    rarity: 'rare',
    iconKey: 'police',
    description: 'Güvenlik güçleri.',
  },
  {
    id: 'badge_doctor',
    name: 'Şifa Işığı',
    price: 1200,
    type: 'avatarBadge',
    category: 'fun_style',
    rarity: 'rare',
    iconKey: 'doctor',
    description: 'Sağlık sembolü.',
  },
  {
    id: 'badge_chef',
    name: 'Usta Şef',
    price: 900,
    type: 'avatarBadge',
    category: 'fun_style',
    rarity: 'common',
    iconKey: 'chef',
    description: 'Lezzet ustası.',
  },
  {
    id: 'badge_spy',
    name: 'Gizli Ajan',
    price: 1600,
    type: 'avatarBadge',
    category: 'fun_style',
    rarity: 'rare',
    iconKey: 'spy',
    description: 'Gölgelerin içinde.',
  },
  {
    id: 'badge_compass',
    name: 'Altın Pusula',
    price: 1300,
    type: 'avatarBadge',
    category: 'fun_style',
    rarity: 'rare',
    iconKey: 'compass',
    description: 'Doğru yönü bul.',
  },
  {
    id: 'badge_film_star',
    name: 'Film Yıldızı',
    price: 2600,
    type: 'avatarBadge',
    category: 'fun_style',
    rarity: 'epic',
    tag: 'Yeni',
    iconKey: 'film_star',
    description: 'Sahnenin ve perdenin parlayan yıldızı.',
  },
  {
    id: 'badge_microphone',
    name: 'Altın Mikrofon',
    price: 2900,
    type: 'avatarBadge',
    category: 'fun_style',
    rarity: 'epic',
    tag: 'Yeni',
    iconKey: 'microphone',
    description: 'Sesiyle sahneleri sallayan yıldız.',
  },
  {
    id: 'badge_arcade',
    name: 'Retro Atari',
    price: 2200,
    type: 'avatarBadge',
    category: 'fun_style',
    rarity: 'rare',
    tag: 'Yeni',
    iconKey: 'arcade',
    description: 'Neon ışıklı arcade salonu.',
  },
  {
    id: 'badge_sneaker',
    name: 'Altın Sneaker',
    price: 1900,
    type: 'avatarBadge',
    category: 'fun_style',
    rarity: 'rare',
    tag: 'Yeni',
    iconKey: 'sneaker',
    description: 'Sokak stilinin ikonik ayakkabısı.',
  },
  {
    id: 'badge_magic_wand',
    name: 'Sihir Değneği',
    price: 3200,
    type: 'avatarBadge',
    category: 'fun_style',
    rarity: 'epic',
    tag: 'Yeni',
    iconKey: 'magic_wand',
    description: 'Yıldız tozu saçan büyülü değnek.',
  },
  {
    id: 'badge_headphones',
    name: 'Müzik Tutkunu',
    price: 1450,
    type: 'avatarBadge',
    category: 'fun_style',
    rarity: 'rare',
    tag: 'Yeni',
    iconKey: 'headphones',
    description: 'Ritmi hiç kaçırmayan kulaklık.',
  },

  // =========================================================================
  // ROZETLER — İSİM BAŞ HARFLERİ (29 ADET)
  // =========================================================================
  { id: 'badge_letter_a', name: 'Harf Rozeti - A', price: 250, type: 'avatarBadge', category: 'letters', rarity: 'common', iconKey: 'letter_a', description: 'Profilini A harfiyle süsle.' },
  { id: 'badge_letter_b', name: 'Harf Rozeti - B', price: 250, type: 'avatarBadge', category: 'letters', rarity: 'common', iconKey: 'letter_b', description: 'Profilini B harfiyle süsle.' },
  { id: 'badge_letter_c', name: 'Harf Rozeti - C', price: 250, type: 'avatarBadge', category: 'letters', rarity: 'common', iconKey: 'letter_c', description: 'Profilini C harfiyle süsle.' },
  { id: 'badge_letter_cc', name: 'Harf Rozeti - Ç', price: 250, type: 'avatarBadge', category: 'letters', rarity: 'common', iconKey: 'letter_cc', description: 'Profilini Ç harfiyle süsle.' },
  { id: 'badge_letter_d', name: 'Harf Rozeti - D', price: 250, type: 'avatarBadge', category: 'letters', rarity: 'common', iconKey: 'letter_d', description: 'Profilini D harfiyle süsle.' },
  { id: 'badge_letter_e', name: 'Harf Rozeti - E', price: 250, type: 'avatarBadge', category: 'letters', rarity: 'common', iconKey: 'letter_e', description: 'Profilini E harfiyle süsle.' },
  { id: 'badge_letter_f', name: 'Harf Rozeti - F', price: 250, type: 'avatarBadge', category: 'letters', rarity: 'common', iconKey: 'letter_f', description: 'Profilini F harfiyle süsle.' },
  { id: 'badge_letter_g', name: 'Harf Rozeti - G', price: 250, type: 'avatarBadge', category: 'letters', rarity: 'common', iconKey: 'letter_g', description: 'Profilini G harfiyle süsle.' },
  { id: 'badge_letter_gg', name: 'Harf Rozeti - Ğ', price: 250, type: 'avatarBadge', category: 'letters', rarity: 'common', iconKey: 'letter_gg', description: 'Profilini Ğ harfiyle süsle.' },
  { id: 'badge_letter_h', name: 'Harf Rozeti - H', price: 250, type: 'avatarBadge', category: 'letters', rarity: 'common', iconKey: 'letter_h', description: 'Profilini H harfiyle süsle.' },
  { id: 'badge_letter_i', name: 'Harf Rozeti - I', price: 250, type: 'avatarBadge', category: 'letters', rarity: 'common', iconKey: 'letter_i', description: 'Profilini I harfiyle süsle.' },
  { id: 'badge_letter_ii', name: 'Harf Rozeti - İ', price: 250, type: 'avatarBadge', category: 'letters', rarity: 'common', iconKey: 'letter_ii', description: 'Profilini İ harfiyle süsle.' },
  { id: 'badge_letter_j', name: 'Harf Rozeti - J', price: 250, type: 'avatarBadge', category: 'letters', rarity: 'common', iconKey: 'letter_j', description: 'Profilini J harfiyle süsle.' },
  { id: 'badge_letter_k', name: 'Harf Rozeti - K', price: 250, type: 'avatarBadge', category: 'letters', rarity: 'common', iconKey: 'letter_k', description: 'Profilini K harfiyle süsle.' },
  { id: 'badge_letter_l', name: 'Harf Rozeti - L', price: 250, type: 'avatarBadge', category: 'letters', rarity: 'common', iconKey: 'letter_l', description: 'Profilini L harfiyle süsle.' },
  { id: 'badge_letter_m', name: 'Harf Rozeti - M', price: 250, type: 'avatarBadge', category: 'letters', rarity: 'common', iconKey: 'letter_m', description: 'Profilini M harfiyle süsle.' },
  { id: 'badge_letter_n', name: 'Harf Rozeti - N', price: 250, type: 'avatarBadge', category: 'letters', rarity: 'common', iconKey: 'letter_n', description: 'Profilini N harfiyle süsle.' },
  { id: 'badge_letter_o', name: 'Harf Rozeti - O', price: 250, type: 'avatarBadge', category: 'letters', rarity: 'common', iconKey: 'letter_o', description: 'Profilini O harfiyle süsle.' },
  { id: 'badge_letter_oo', name: 'Harf Rozeti - Ö', price: 250, type: 'avatarBadge', category: 'letters', rarity: 'common', iconKey: 'letter_oo', description: 'Profilini Ö harfiyle süsle.' },
  { id: 'badge_letter_p', name: 'Harf Rozeti - P', price: 250, type: 'avatarBadge', category: 'letters', rarity: 'common', iconKey: 'letter_p', description: 'Profilini P harfiyle süsle.' },
  { id: 'badge_letter_r', name: 'Harf Rozeti - R', price: 250, type: 'avatarBadge', category: 'letters', rarity: 'common', iconKey: 'letter_r', description: 'Profilini R harfiyle süsle.' },
  { id: 'badge_letter_s', name: 'Harf Rozeti - S', price: 250, type: 'avatarBadge', category: 'letters', rarity: 'common', iconKey: 'letter_s', description: 'Profilini S harfiyle süsle.' },
  { id: 'badge_letter_ss', name: 'Harf Rozeti - Ş', price: 250, type: 'avatarBadge', category: 'letters', rarity: 'common', iconKey: 'letter_ss', description: 'Profilini Ş harfiyle süsle.' },
  { id: 'badge_letter_t', name: 'Harf Rozeti - T', price: 250, type: 'avatarBadge', category: 'letters', rarity: 'common', iconKey: 'letter_t', description: 'Profilini T harfiyle süsle.' },
  { id: 'badge_letter_u', name: 'Harf Rozeti - U', price: 250, type: 'avatarBadge', category: 'letters', rarity: 'common', iconKey: 'letter_u', description: 'Profilini U harfiyle süsle.' },
  { id: 'badge_letter_uu', name: 'Harf Rozeti - Ü', price: 250, type: 'avatarBadge', category: 'letters', rarity: 'common', iconKey: 'letter_uu', description: 'Profilini Ü harfiyle süsle.' },
  { id: 'badge_letter_v', name: 'Harf Rozeti - V', price: 250, type: 'avatarBadge', category: 'letters', rarity: 'common', iconKey: 'letter_v', description: 'Profilini V harfiyle süsle.' },
  { id: 'badge_letter_y', name: 'Harf Rozeti - Y', price: 250, type: 'avatarBadge', category: 'letters', rarity: 'common', iconKey: 'letter_y', description: 'Profilini Y harfiyle süsle.' },
  { id: 'badge_letter_z', name: 'Harf Rozeti - Z', price: 250, type: 'avatarBadge', category: 'letters', rarity: 'common', iconKey: 'letter_z', description: 'Profilini Z harfiyle süsle.' },
];

export const SHOP_CATALOG_MAP = new Map<string, ShopCatalogEntry>(
  SHOP_CATALOG.map((item) => [item.id, item])
);
