import type { ComponentType } from 'react';
import type { ShopItem } from './types';
import { SHOP_CATALOG, SHOP_CATEGORIES } from './shop-catalog';
import {
  withPremiumFrame,
  type BadgeFrameTheme,
} from '@/components/icons/premium/premium-badge-frame';
import {
  PremiumCamiBadge,
  PremiumFanusBadge,
  PremiumGulBadge,
  PremiumKubbetusSahraBadge,
  PremiumMescidAksaBadge,
  PremiumMescidNebeviBadge,
  PremiumMihrabBadge,
  PremiumMushafBadge,
  PremiumSeccadeBadge,
  PremiumZemzemBadge,
} from '@/components/icons/premium/islamic-photo-badges';
import {
  PremiumKabeBadge as PremiumKabeIllusBadge,
  PremiumHilalBadge as PremiumHilalIllusBadge,
  PremiumTesbihBadge as PremiumTesbihIllusBadge,
  PremiumQuranBadge as PremiumQuranIllusBadge,
} from '@/components/icons/premium/islamic-badges-1';
import {
  PremiumSeljukBadge as PremiumSeljukIllusBadge,
  PremiumKandilBadge as PremiumKandilIllusBadge,
  PremiumOliveBadge as PremiumOliveIllusBadge,
  PremiumAhlakBadge as PremiumAhlakIllusBadge,
} from '@/components/icons/premium/islamic-badges-2';
import {
  PremiumSadakaBadge as PremiumSadakaIllusBadge,
  PremiumRamazanDavuluBadge as PremiumRamazanDavuluIllusBadge,
  PremiumZekatAltiniBadge as PremiumZekatAltiniIllusBadge,
  PremiumCennetKapisiBadge as PremiumCennetKapisiIllusBadge,
} from '@/components/icons/premium/extra-badges-islamic';
import {
  PremiumDuaBadge as PremiumDuaIllusBadge,
  PremiumTugraBadge as PremiumTugraIllusBadge,
} from '@/components/icons/premium/extra-badges-islamic-3';
import {
  PremiumChampionRingBadge,
  PremiumGoldenWhistleBadge,
  PremiumIceSkateBadge,
  PremiumSwimmerBadge,
} from '@/components/icons/premium/extra-badges-sports';
import {
  PremiumDragonBadge,
  PremiumEsportTrophyBadge,
  PremiumPixelHeroBadge,
  PremiumSpaceInvaderBadge,
  PremiumVrHeadsetBadge,
} from '@/components/icons/premium/extra-badges-gaming';
import {
  PremiumAuroraBadge,
  PremiumMoonLightBadge,
  PremiumPlanetRingBadge,
  PremiumVolcanoBadge,
} from '@/components/icons/premium/extra-badges-nature';
import {
  PremiumAiChipBadge,
  PremiumMathGeniusBadge,
  PremiumRocketBadge,
  PremiumTestTubeBadge,
} from '@/components/icons/premium/extra-badges-science';
import {
  PremiumArcadeBadge,
  PremiumFilmStarBadge,
  PremiumHeadphonesBadge,
  PremiumMagicWandBadge,
  PremiumMicrophoneBadge,
  PremiumSneakerBadge,
} from '@/components/icons/premium/extra-badges-fun';

import {
  PremiumArcheryBadge,
  PremiumBasketballBadge,
  PremiumBjkBadge,
  PremiumFbBadge,
  PremiumFootballBadge,
  PremiumGsBadge,
  PremiumKsBadge,
  PremiumMedalBadge,
  PremiumRunnerBadge,
  PremiumTrophyBadge,
  PremiumVolleyballBadge,
} from '@/components/icons/premium/sports-badges';

import {
  PremiumAnchorBadge,
  PremiumAstronautBadge,
  PremiumBirdBadge,
  PremiumBoltBadge,
  PremiumCatBadge,
  PremiumCrownBadge,
  PremiumCyberVisorBadge,
  PremiumDiamondBadge,
  PremiumDogBadge,
  PremiumElementalBadge,
  PremiumEliteGamerBadge,
  PremiumFlameVariant,
  PremiumGamepadBadge,
  PremiumGuardianBadge,
  PremiumLeaderBadge,
  PremiumNinjaBadge,
  PremiumRainbowBadge,
  PremiumSamuraiBadge,
  PremiumShieldBadge,
  PremiumSnowflakeBadge,
  PremiumStarBadge,
  PremiumTelescopeBadge,
  PremiumZodiacBadge,
} from '@/components/icons/premium/gaming-nature-badges';

import {
  PremiumArchitectBadge,
  PremiumAtomBadge,
  PremiumBinaryBadge,
  PremiumBookBadge,
  PremiumBrainBadge,
  PremiumCameraBadge,
  PremiumChefBadge,
  PremiumCodeBadge,
  PremiumCoffeeBadge,
  PremiumCompassBadge,
  PremiumDjBadge,
  PremiumDoctorBadge,
  PremiumFingerprintBadge,
  PremiumGraduationBadge,
  PremiumHeartBadge,
  PremiumInfinityBadge,
  PremiumLetterBadge,
  PremiumLightbulbBadge,
  PremiumMegaphoneBadge,
  PremiumMicroscopeBadge,
  PremiumMusicBadge,
  PremiumNeonSignBadge,
  PremiumPaletteBadge,
  PremiumPencilBadge,
  PremiumPixelHeartBadge,
  PremiumPizzaBadge,
  PremiumPoliceBadge,
  PremiumRobotBadge,
  PremiumSmileBadge,
  PremiumSpyBadge,
} from '@/components/icons/premium/school-fun-badges';

export { SHOP_CATEGORIES };

const framed = (
  Component: ComponentType<{ className?: string }>,
  theme: BadgeFrameTheme
) => withPremiumFrame(Component, theme);

const makeLetter = (letter: string, accent: string, bg: string): ComponentType<any> => {
  const LetterComp = ({ className }: { className?: string }) => (
    <PremiumLetterBadge letter={letter} accent={accent} bg={bg} className={className} />
  );
  LetterComp.displayName = `PremiumLetter_${letter}`;
  return framed(LetterComp, 'gold');
};

const BADGE_COMPONENTS: Record<string, ComponentType<any>> = {
  // İslami & Manevi (İllüstrasyon + Beğenilen Gerçek Fotoğraflar)
  kabe: framed(PremiumKabeIllusBadge, 'gold'),
  cami: framed(PremiumCamiBadge, 'gold'),
  hilal: framed(PremiumHilalIllusBadge, 'gold'),
  tesbih: framed(PremiumTesbihIllusBadge, 'gold'),
  quran_light: framed(PremiumQuranIllusBadge, 'gold'),
  ramadan_lantern: framed(PremiumFanusBadge, 'gold'),
  seljuk_star: framed(PremiumSeljukIllusBadge, 'gold'),
  sun_aura: framed(PremiumKandilIllusBadge, 'gold'),
  leaf: framed(PremiumOliveIllusBadge, 'gold'),
  crescent_star: framed(PremiumAhlakIllusBadge, 'gold'),
  mescid_nebevi: framed(PremiumMescidNebeviBadge, 'gold'),
  mushaf: framed(PremiumMushafBadge, 'gold'),
  sadaka: framed(PremiumSadakaIllusBadge, 'gold'),
  ramazan_davulu: framed(PremiumRamazanDavuluIllusBadge, 'gold'),
  zekat_altini: framed(PremiumZekatAltiniIllusBadge, 'gold'),
  cennet_kapisi: framed(PremiumCennetKapisiIllusBadge, 'gold'),
  kubbetus_sahra: framed(PremiumKubbetusSahraBadge, 'gold'),
  mescid_aksa: framed(PremiumMescidAksaBadge, 'gold'),
  mihrap: framed(PremiumMihrabBadge, 'gold'),
  seccade: framed(PremiumSeccadeBadge, 'gold'),
  zemzem: framed(PremiumZemzemBadge, 'gold'),
  gul: framed(PremiumGulBadge, 'gold'),
  dua: framed(PremiumDuaIllusBadge, 'gold'),
  tugra: framed(PremiumTugraIllusBadge, 'gold'),

  // Spor & Taraftar (3D Kulüp Armaları & Topları)
  fb: PremiumFbBadge,
  gs: PremiumGsBadge,
  bjk: PremiumBjkBadge,
  ks: PremiumKsBadge,
  football: framed(PremiumFootballBadge, 'sky'),
  basketball: framed(PremiumBasketballBadge, 'sky'),
  volleyball: framed(PremiumVolleyballBadge, 'sky'),
  target: framed(PremiumArcheryBadge, 'sky'),
  medal: framed(PremiumMedalBadge, 'sky'),
  trophy: framed(PremiumTrophyBadge, 'sky'),
  wind: framed(PremiumRunnerBadge, 'sky'),
  golden_whistle: framed(PremiumGoldenWhistleBadge, 'sky'),
  champion_ring: framed(PremiumChampionRingBadge, 'sky'),
  swimmer: framed(PremiumSwimmerBadge, 'sky'),
  ice_skate: framed(PremiumIceSkateBadge, 'sky'),

  // Oyun & Espor
  diamond: framed(PremiumDiamondBadge, 'neon'),
  crown: framed(PremiumCrownBadge, 'neon'),
  elite_gamer: framed(PremiumEliteGamerBadge, 'neon'),
  legendary_leader: framed(PremiumLeaderBadge, 'neon'),
  cyber_skull: framed(PremiumCyberVisorBadge, 'neon'),
  ninja: framed(PremiumNinjaBadge, 'neon'),
  samurai: framed(PremiumSamuraiBadge, 'neon'),
  flame: framed(() => <PremiumFlameVariant variant="crimson" />, 'neon'),
  silver_flame: framed(() => <PremiumFlameVariant variant="silver" />, 'neon'),
  bronze_flame: framed(() => <PremiumFlameVariant variant="bronze" />, 'neon'),
  gamepad: framed(PremiumGamepadBadge, 'neon'),
  shield: framed(PremiumShieldBadge, 'neon'),
  bolt: framed(PremiumBoltBadge, 'neon'),
  cyber_guardian: framed(PremiumGuardianBadge, 'neon'),
  dragon: framed(PremiumDragonBadge, 'neon'),
  pixel_hero: framed(PremiumPixelHeroBadge, 'neon'),
  vr_headset: framed(PremiumVrHeadsetBadge, 'neon'),
  esport_trophy: framed(PremiumEsportTrophyBadge, 'neon'),
  space_invader: framed(PremiumSpaceInvaderBadge, 'neon'),

  // Doğa, Hayvanlar & Uzay
  elemental: framed(PremiumElementalBadge, 'emerald'),
  astronaut: framed(PremiumAstronautBadge, 'emerald'),
  telescope: framed(PremiumTelescopeBadge, 'emerald'),
  cat: framed(PremiumCatBadge, 'emerald'),
  dog: framed(PremiumDogBadge, 'emerald'),
  bird: framed(PremiumBirdBadge, 'emerald'),
  rainbow: framed(PremiumRainbowBadge, 'emerald'),
  snowflake: framed(PremiumSnowflakeBadge, 'emerald'),
  star: framed(PremiumStarBadge, 'emerald'),
  zodiac: framed(PremiumZodiacBadge, 'emerald'),
  anchor: framed(PremiumAnchorBadge, 'emerald'),
  planet_ring: framed(PremiumPlanetRingBadge, 'emerald'),
  aurora: framed(PremiumAuroraBadge, 'emerald'),
  moon_light: framed(PremiumMoonLightBadge, 'emerald'),
  volcano: framed(PremiumVolcanoBadge, 'emerald'),

  // Bilim, Okul & Teknoloji
  future_architect: framed(PremiumArchitectBadge, 'sky'),
  digital_id: framed(PremiumFingerprintBadge, 'sky'),
  robot: framed(PremiumRobotBadge, 'sky'),
  atom: framed(PremiumAtomBadge, 'sky'),
  brain: framed(PremiumBrainBadge, 'sky'),
  code_master: framed(PremiumCodeBadge, 'sky'),
  binary: framed(PremiumBinaryBadge, 'sky'),
  graduation: framed(PremiumGraduationBadge, 'sky'),
  book: framed(PremiumBookBadge, 'sky'),
  microscope: framed(PremiumMicroscopeBadge, 'sky'),
  lightbulb: framed(PremiumLightbulbBadge, 'sky'),
  infinity: framed(PremiumInfinityBadge, 'sky'),
  pencil: framed(PremiumPencilBadge, 'sky'),
  ai_chip: framed(PremiumAiChipBadge, 'sky'),
  rocket: framed(PremiumRocketBadge, 'sky'),
  test_tube: framed(PremiumTestTubeBadge, 'sky'),
  math_genius: framed(PremiumMathGeniusBadge, 'sky'),

  // Eğlence, Meslek & Tarz
  neon_sign: framed(PremiumNeonSignBadge, 'rose'),
  dj: framed(PremiumDjBadge, 'rose'),
  music: framed(PremiumMusicBadge, 'rose'),
  pixel_heart: framed(PremiumPixelHeartBadge, 'rose'),
  heart: framed(PremiumHeartBadge, 'rose'),
  pizza: framed(PremiumPizzaBadge, 'rose'),
  coffee: framed(PremiumCoffeeBadge, 'rose'),
  camera: framed(PremiumCameraBadge, 'rose'),
  palette: framed(PremiumPaletteBadge, 'rose'),
  smile: framed(PremiumSmileBadge, 'rose'),
  megaphone: framed(PremiumMegaphoneBadge, 'rose'),
  police: framed(PremiumPoliceBadge, 'rose'),
  doctor: framed(PremiumDoctorBadge, 'rose'),
  chef: framed(PremiumChefBadge, 'rose'),
  spy: framed(PremiumSpyBadge, 'rose'),
  compass: framed(PremiumCompassBadge, 'rose'),
  film_star: framed(PremiumFilmStarBadge, 'rose'),
  microphone: framed(PremiumMicrophoneBadge, 'rose'),
  arcade: framed(PremiumArcadeBadge, 'rose'),
  sneaker: framed(PremiumSneakerBadge, 'rose'),
  magic_wand: framed(PremiumMagicWandBadge, 'rose'),
  headphones: framed(PremiumHeadphonesBadge, 'rose'),

  // Türkçe Baş Harf Madalyonları
  letter_a: makeLetter('A', '#E11D48', '#FFF1F2'),
  letter_b: makeLetter('B', '#2563EB', '#EFF6FF'),
  letter_c: makeLetter('C', '#059669', '#ECFDF5'),
  letter_cc: makeLetter('Ç', '#D97706', '#FFFBEB'),
  letter_d: makeLetter('D', '#7C3AED', '#F5F3FF'),
  letter_e: makeLetter('E', '#0891B2', '#ECFEFF'),
  letter_f: makeLetter('F', '#EA580C', '#FFF7ED'),
  letter_g: makeLetter('G', '#16A34A', '#F0FDF4'),
  letter_gg: makeLetter('Ğ', '#0D9488', '#F0FDFA'),
  letter_h: makeLetter('H', '#DB2777', '#FDF2F8'),
  letter_i: makeLetter('I', '#4F46E5', '#EEF2FF'),
  letter_ii: makeLetter('İ', '#0284C7', '#F0F9FF'),
  letter_j: makeLetter('J', '#9333EA', '#FAF5FF'),
  letter_k: makeLetter('K', '#DC2626', '#FEF2F2'),
  letter_l: makeLetter('L', '#65A30D', '#F7FEE7'),
  letter_m: makeLetter('M', '#0369A1', '#F0F9FF'),
  letter_n: makeLetter('N', '#B45309', '#FFFBEB'),
  letter_o: makeLetter('O', '#BE123C', '#FFF1F2'),
  letter_oo: makeLetter('Ö', '#6D28D9', '#F5F3FF'),
  letter_p: makeLetter('P', '#0F766E', '#F0FDFA'),
  letter_r: makeLetter('R', '#1D4ED8', '#EFF6FF'),
  letter_s: makeLetter('S', '#C026D3', '#FDF4FF'),
  letter_ss: makeLetter('Ş', '#E11D48', '#FFF1F2'),
  letter_t: makeLetter('T', '#059669', '#ECFDF5'),
  letter_u: makeLetter('U', '#2563EB', '#EFF6FF'),
  letter_uu: makeLetter('Ü', '#7C3AED', '#F5F3FF'),
  letter_v: makeLetter('V', '#EA580C', '#FFF7ED'),
  letter_y: makeLetter('Y', '#D97706', '#FFFBEB'),
  letter_z: makeLetter('Z', '#0284C7', '#F0F9FF'),
};

export const SHOP_ITEMS: ShopItem[] = SHOP_CATALOG.map((entry) => ({
  id: entry.id,
  name: entry.name,
  price: entry.price,
  type: entry.type,
  assetUrl: entry.assetUrl,
  description: entry.description,
  category: entry.category,
  rarity: entry.rarity,
  tag: entry.tag,
  component: entry.iconKey ? BADGE_COMPONENTS[entry.iconKey] : undefined,
}));
