'use client';

import { useMemo, useState } from 'react';
import Link from 'next/link';
import {
  ArrowLeft,
  ArrowUpDown,
  Award,
  CheckCircle2,
  Eye,
  Frame,
  Gem,
  Loader2,
  Package,
  RotateCcw,
  Search,
  ShoppingBag,
  ShoppingCart,
  Sparkles,
  Tag,
  X,
  XCircle,
} from 'lucide-react';
import { useAuth } from '@/context/auth-context';
import { SHOP_CATEGORIES, SHOP_ITEMS } from '@/lib/shop-config';
import type { ShopCategory, ShopItem, ShopRarity } from '@/lib/types';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Tabs, TabsContent, TabsList, TabsTrigger } from '@/components/ui/tabs';
import { UserAvatar, type UserForAvatar } from '@/components/user-avatar';
import { useToast } from '@/hooks/use-toast';
import { playSound } from '@/lib/audio-service';
import { cn } from '@/lib/utils';
import { equipItem, purchaseItem } from './actions';

type SortMode = 'featured' | 'price_asc' | 'price_desc';

const RARITY_STYLES: Record<
  ShopRarity,
  {
    label: string;
    pillClass: string;
    cardGlow: string;
    bgTint: string;
  }
> = {
  common: {
    label: 'Klasik',
    pillClass: 'bg-slate-100 text-slate-700 border-slate-200',
    cardGlow: '',
    bgTint: 'from-slate-50 via-sky-50/60 to-indigo-50/40',
  },
  rare: {
    label: 'Nadir',
    pillClass: 'bg-sky-100 text-sky-800 border-sky-300',
    cardGlow: 'hover:shadow-sky-200/60',
    bgTint: 'from-sky-50 via-cyan-50/70 to-indigo-50/60',
  },
  epic: {
    label: 'Destansı',
    pillClass: 'bg-violet-100 text-violet-800 border-violet-300',
    cardGlow: 'hover:shadow-violet-200/70',
    bgTint: 'from-violet-50 via-fuchsia-50/60 to-indigo-50/70',
  },
  legendary: {
    label: 'Efsanevi',
    pillClass: 'bg-gradient-to-r from-amber-100 to-yellow-100 text-amber-900 border-amber-300',
    cardGlow: 'hover:shadow-amber-200/80',
    bgTint: 'from-amber-50 via-orange-50/60 to-yellow-50/70',
  },
};

function ItemCard({
  item,
  user,
  isPreviewing,
  onPreview,
  onPurchase,
  onEquip,
}: {
  item: ShopItem;
  user: any;
  isPreviewing: boolean;
  onPreview: (item: ShopItem) => void;
  onPurchase: (itemId: string, price: number) => Promise<void>;
  onEquip: (item: ShopItem) => Promise<void>;
}) {
  const [isPurchasing, setIsPurchasing] = useState(false);
  const [isEquipping, setIsEquipping] = useState(false);

  const userScore = user.score || 0;
  const hasEnoughPoints = userScore >= item.price;
  const missingXp = Math.max(0, item.price - userScore);
  const alreadyOwned = Boolean(user.ownedItems?.includes(item.id));

  const isEquipped =
    item.type === 'avatarFrame'
      ? user.equippedFrameUrl === item.assetUrl
      : user.equippedBadgeId === item.id;

  const rarity = RARITY_STYLES[item.rarity || 'common'];
  const BadgeIcon = item.component;

  const handlePurchase = async () => {
    setIsPurchasing(true);
    await onPurchase(item.id, item.price);
    setIsPurchasing(false);
  };

  const handleEquip = async () => {
    setIsEquipping(true);
    await onEquip(item);
    setIsEquipping(false);
  };

  return (
    <div
      className={cn(
        'group relative bg-white border-2 border-b-[4px] sm:border-b-[5px] rounded-2xl sm:rounded-3xl overflow-hidden transition-all duration-200 hover:-translate-y-0.5 flex flex-col h-full shadow-sm',
        rarity.cardGlow,
        isPreviewing
          ? 'border-fuchsia-400 border-b-fuchsia-500 ring-2 ring-fuchsia-200'
          : isEquipped
            ? 'border-emerald-400 border-b-emerald-500 ring-2 ring-emerald-200'
            : alreadyOwned
              ? 'border-sky-300 border-b-sky-400'
              : 'border-slate-200/90 border-b-slate-300/80 hover:border-amber-300'
      )}
    >
      {/* Önizleme Görseli */}
      <div
        onClick={() => onPreview(item)}
        role="button"
        tabIndex={0}
        onKeyDown={(e) => {
          if (e.key === 'Enter' || e.key === ' ') {
            e.preventDefault();
            onPreview(item);
          }
        }}
        title="Avatarında canlı önizle"
        className={cn(
          'relative h-28 sm:h-36 bg-gradient-to-br flex items-center justify-center border-b border-slate-100 shrink-0 overflow-hidden cursor-pointer select-none',
          rarity.bgTint
        )}
      >
        {/* Sol Üst: Durum / Nadirlik */}
        <div className="absolute top-2 left-2 z-20 flex items-center gap-1 max-w-[70%]">
          {isEquipped ? (
            <span className="bg-emerald-500 text-white px-2 py-0.5 rounded-full inline-flex items-center gap-1 shadow-sm text-[9px] sm:text-[10px] font-extrabold uppercase tracking-wide">
              <CheckCircle2 className="w-2.5 h-2.5 sm:w-3 sm:h-3 shrink-0" />
              <span className="truncate">Kuşanıldı</span>
            </span>
          ) : alreadyOwned ? (
            <span className="bg-sky-500 text-white px-2 py-0.5 rounded-full inline-flex items-center gap-1 shadow-sm text-[9px] sm:text-[10px] font-extrabold uppercase tracking-wide">
              <Package className="w-2.5 h-2.5 sm:w-3 sm:h-3 shrink-0" />
              <span className="truncate">Sende Var</span>
            </span>
          ) : (
            <span
              className={cn(
                'px-2 py-0.5 rounded-full border text-[9px] sm:text-[10px] font-extrabold tracking-wide shadow-2xs truncate',
                rarity.pillClass
              )}
            >
              {item.tag || rarity.label}
            </span>
          )}
        </div>

        {/* Sağ Üst: Canlı Önizleme Butonu */}
        <button
          type="button"
          onClick={(e) => {
            e.stopPropagation();
            onPreview(item);
          }}
          aria-label="Avatarında Dene"
          className={cn(
            'absolute top-2 right-2 z-20 inline-flex items-center gap-1 px-2 py-1 rounded-full text-[10px] font-extrabold border transition-all shadow-xs',
            isPreviewing
              ? 'bg-fuchsia-600 text-white border-fuchsia-700'
              : 'bg-white/90 hover:bg-white text-slate-600 hover:text-fuchsia-600 border-slate-200'
          )}
        >
          <Eye className="w-3 h-3" />
          <span className="hidden sm:inline">{isPreviewing ? 'Deneniyor' : 'Dene'}</span>
        </button>

        {/* Merkez Görsel */}
        <div className="relative z-10 transition-transform duration-300 group-hover:scale-110 mt-2">
          {item.type === 'avatarFrame' ? (
            <div className="w-[72px] h-[72px] sm:w-[88px] sm:h-[88px] rounded-full bg-white p-[6px] sm:p-[7px] relative overflow-hidden shadow-[0_10px_24px_-6px_rgba(15,23,42,0.22)] ring-1 ring-slate-200/80">
              <div
                className="absolute inset-0 rounded-full"
                style={{
                  backgroundImage: item.assetUrl,
                  backgroundSize: 'cover',
                  backgroundPosition: 'center',
                }}
              />
              <div className="relative z-10 w-full h-full rounded-full bg-white p-[2.5px] flex items-center justify-center shadow-inner">
                <div className="w-full h-full rounded-full bg-gradient-to-br from-sky-50 via-white to-indigo-100 flex items-center justify-center text-indigo-700 font-black text-lg sm:text-2xl border border-indigo-100">
                  {(user.displayName?.charAt(0) || '?').toUpperCase()}
                </div>
              </div>
            </div>
          ) : BadgeIcon ? (
            <div className="w-[72px] h-[72px] sm:w-[88px] sm:h-[88px] rounded-full bg-gradient-to-br from-white via-sky-50 to-indigo-50 flex items-center justify-center shadow-[0_10px_24px_-6px_rgba(15,23,42,0.18)] border-2 border-white ring-1 ring-slate-200/70 p-1">
              <BadgeIcon className="w-full h-full" />
            </div>
          ) : (
            <Award className="w-14 h-14 text-amber-500" />
          )}
        </div>
      </div>

      {/* Kart İçeriği */}
      <div className="p-3 sm:p-4 flex flex-col flex-grow justify-between gap-2.5">
        <div className="min-w-0">
          <div className="flex items-start justify-between gap-1.5">
            <h3
              className="font-headline font-black text-slate-900 text-xs sm:text-base leading-snug group-hover:text-violet-600 transition-colors line-clamp-1 tracking-tight"
              title={item.name}
            >
              {item.name}
            </h3>
          </div>
          <p className="text-[11px] sm:text-xs text-slate-500 leading-snug line-clamp-2 min-h-[1.9rem] sm:min-h-[2.2rem] font-semibold mt-0.5">
            {item.description}
          </p>
        </div>

        <div className="pt-2 border-t border-slate-100 space-y-2">
          {!alreadyOwned && (
            <div className="flex items-center justify-between text-[11px] sm:text-xs">
              <span className="font-bold text-slate-400">Fiyat</span>
              <span className="inline-flex items-center gap-1 bg-amber-50 border border-amber-200 px-2 py-0.5 rounded-lg font-black font-mono text-amber-900">
                <Gem className="w-3 h-3 text-amber-500 fill-amber-400 shrink-0" />
                {item.price.toLocaleString('tr-TR')} XP
              </span>
            </div>
          )}

          {alreadyOwned ? (
            <Button
              onClick={handleEquip}
              disabled={isEquipping || isEquipped}
              className={cn(
                'w-full h-9 sm:h-11 text-xs sm:text-sm font-extrabold rounded-xl sm:rounded-2xl border-b-[3px] transition-all active:translate-y-[1px] px-2',
                isEquipped
                  ? 'bg-emerald-100 text-emerald-800 border border-emerald-300 cursor-default opacity-100'
                  : 'bg-sky-500 hover:bg-sky-600 border-sky-700 text-white shadow-sm'
              )}
            >
              {isEquipping ? (
                <Loader2 className="mr-1.5 h-3.5 w-3.5 sm:h-4 sm:w-4 animate-spin shrink-0" />
              ) : isEquipped ? (
                <CheckCircle2 className="mr-1.5 h-3.5 w-3.5 sm:h-4 sm:w-4 text-emerald-600 shrink-0" />
              ) : (
                <Package className="mr-1.5 h-3.5 w-3.5 sm:h-4 sm:w-4 shrink-0" />
              )}
              <span className="truncate">{isEquipped ? 'Kuşanıldı' : 'Hemen Kuşan'}</span>
            </Button>
          ) : (
            <Button
              onClick={handlePurchase}
              disabled={isPurchasing || !hasEnoughPoints}
              className={cn(
                'w-full h-9 sm:h-11 text-xs sm:text-sm font-black rounded-xl sm:rounded-2xl border-b-[3px] sm:border-b-[4px] transition-all active:translate-y-[1px] px-2',
                hasEnoughPoints
                  ? 'bg-gradient-to-r from-amber-400 to-orange-500 hover:brightness-105 border-orange-700 text-white shadow-sm'
                  : 'bg-slate-100 text-slate-400 border-slate-300 cursor-not-allowed'
              )}
            >
              {isPurchasing ? (
                <Loader2 className="mr-1.5 h-3.5 w-3.5 sm:h-4 sm:w-4 animate-spin shrink-0" />
              ) : (
                <ShoppingCart className="mr-1.5 h-3.5 w-3.5 sm:h-4 sm:w-4 shrink-0" />
              )}
              <span className="truncate">
                {hasEnoughPoints ? 'Satın Al' : `${missingXp.toLocaleString('tr-TR')} XP Eksik`}
              </span>
            </Button>
          )}
        </div>
      </div>
    </div>
  );
}

function UnequipCard({
  type,
  onUnequip,
  user,
}: {
  type: 'avatarFrame' | 'avatarBadge';
  onUnequip: (type: 'avatarFrame' | 'avatarBadge') => Promise<void>;
  user: any;
}) {
  const isFrame = type === 'avatarFrame';
  const isNothingEquipped = isFrame ? !user.equippedFrameUrl : !user.equippedBadgeId;
  const [isEquipping, setIsEquipping] = useState(false);

  const handleUnequip = async () => {
    setIsEquipping(true);
    await onUnequip(type);
    setIsEquipping(false);
  };

  return (
    <div
      className={cn(
        'group relative bg-white border-2 border-dashed rounded-2xl sm:rounded-3xl overflow-hidden transition-all duration-200 flex flex-col h-full shadow-sm',
        isNothingEquipped ? 'border-emerald-400 bg-emerald-50/40' : 'border-slate-300 hover:border-slate-400'
      )}
    >
      <div className="relative h-28 sm:h-36 flex items-center justify-center border-b border-slate-100 bg-slate-50/70 shrink-0">
        <div className="w-16 h-16 sm:w-20 sm:h-20 rounded-full border-2 border-dashed border-slate-300 bg-white flex items-center justify-center group-hover:scale-105 transition-transform">
          {isFrame ? <Frame className="w-7 h-7 sm:w-8 sm:h-8 text-slate-400" /> : <Award className="w-7 h-7 sm:w-8 sm:h-8 text-slate-400" />}
        </div>
      </div>

      <div className="p-3 sm:p-4 flex flex-col flex-grow text-center justify-between gap-2.5">
        <div>
          <h3 className="font-headline font-black text-slate-900 text-xs sm:text-base tracking-tight">
            {isFrame ? 'Çerçevesiz' : 'Rozetsiz'}
          </h3>
          <p className="text-[11px] sm:text-xs text-slate-500 font-semibold mt-0.5">
            {isFrame ? 'Varsayılan sade görünüme dön' : 'Profil fotoğrafını göster'}
          </p>
        </div>

        <div className="pt-2 border-t border-slate-100">
          <Button
            onClick={handleUnequip}
            disabled={isEquipping || isNothingEquipped}
            variant="secondary"
            className={cn(
              'w-full h-9 sm:h-11 text-xs sm:text-sm font-extrabold rounded-xl sm:rounded-2xl border-2 transition-all px-2',
              isNothingEquipped
                ? 'bg-emerald-100 text-emerald-800 border-emerald-300 cursor-default opacity-100'
                : 'bg-slate-100 text-slate-700 hover:bg-slate-200 border-slate-200'
            )}
          >
            {isEquipping ? (
              <Loader2 className="mr-1.5 h-3.5 w-3.5 sm:h-4 sm:w-4 animate-spin shrink-0" />
            ) : isNothingEquipped ? (
              <CheckCircle2 className="mr-1.5 h-3.5 w-3.5 sm:h-4 sm:w-4 text-emerald-600 shrink-0" />
            ) : (
              <XCircle className="mr-1.5 h-3.5 w-3.5 sm:h-4 sm:w-4 shrink-0" />
            )}
            <span className="truncate">{isNothingEquipped ? 'Varsayılan Aktif' : 'Çıkar'}</span>
          </Button>
        </div>
      </div>
    </div>
  );
}

export default function ShopPage() {
  const { user, loading } = useAuth();
  const { toast } = useToast();

  const [activeTab, setActiveTab] = useState<'frames' | 'badges' | 'inventory'>('frames');
  const [selectedCategory, setSelectedCategory] = useState<'all' | ShopCategory>('all');
  const [searchQuery, setSearchQuery] = useState('');
  const [onlyAffordable, setOnlyAffordable] = useState(false);
  const [onlyOwned, setOnlyOwned] = useState(false);
  const [sortMode, setSortMode] = useState<SortMode>('featured');

  // Canlı deneme kabini state'i
  const [previewFrame, setPreviewFrame] = useState<ShopItem | null>(null);
  const [previewBadge, setPreviewBadge] = useState<ShopItem | null>(null);
  const [quickBusy, setQuickBusy] = useState(false);

  const totalFrames = useMemo(
    () => SHOP_ITEMS.filter((i) => i.type === 'avatarFrame').length,
    []
  );
  const totalBadges = useMemo(
    () => SHOP_ITEMS.filter((i) => i.type === 'avatarBadge').length,
    []
  );

  const previewUser: UserForAvatar | null = useMemo(() => {
    if (!user) return null;
    return {
      ...user,
      equippedFrameUrl: previewFrame ? previewFrame.assetUrl : user.equippedFrameUrl,
      equippedBadgeId: previewBadge ? previewBadge.id : user.equippedBadgeId,
    };
  }, [user, previewFrame, previewBadge]);

  const activePreviewItem = useMemo(() => {
    if (activeTab === 'frames' && previewFrame) return previewFrame;
    if (activeTab === 'badges' && previewBadge) return previewBadge;
    return previewBadge || previewFrame;
  }, [activeTab, previewFrame, previewBadge]);

  const handleTogglePreview = (item: ShopItem) => {
    playSound('pop');
    if (item.type === 'avatarFrame') {
      setPreviewFrame((prev) => (prev?.id === item.id ? null : item));
    } else {
      setPreviewBadge((prev) => (prev?.id === item.id ? null : item));
    }
  };

  const clearPreview = () => {
    setPreviewFrame(null);
    setPreviewBadge(null);
  };

  const handleTabChange = (val: string) => {
    const nextTab = val as 'frames' | 'badges' | 'inventory';
    setActiveTab(nextTab);
    if (nextTab === 'frames' && selectedCategory === 'letters') {
      setSelectedCategory('all');
    }
  };

  const handlePurchase = async (itemId: string, price: number) => {
    if (!user) {
      toast({ title: 'Hata', description: 'Satın alım için giriş yapmalısınız.', variant: 'destructive' });
      return;
    }
    const result = await purchaseItem(user.uid, itemId, price);
    if (result.success) {
      playSound('win');
      toast({ title: 'Harika! 🎉', description: 'Ürün envanterine eklendi. Hemen kuşanabilirsin!' });
    } else {
      playSound('incorrect');
      toast({ title: 'Hata', description: result.error, variant: 'destructive' });
    }
  };

  const handleEquip = async (item: ShopItem) => {
    if (!user) return;
    const assetValue = item.type === 'avatarFrame' ? item.assetUrl : item.id;
    const result = await equipItem(user.uid, item.type, assetValue || null);
    if (result.success) {
      playSound('pop');
      if (item.type === 'avatarFrame') setPreviewFrame(null);
      else setPreviewBadge(null);
      toast({ title: 'Kuşanıldı ✨', description: `${item.name} artık profilinde görünüyor!` });
    } else {
      playSound('incorrect');
      toast({ title: 'Hata', description: result.error, variant: 'destructive' });
    }
  };

  const handleUnequip = async (type: 'avatarFrame' | 'avatarBadge') => {
    if (!user) return;
    const result = await equipItem(user.uid, type, null);
    if (result.success) {
      playSound('pop');
      toast({ title: 'Güncellendi', description: 'Varsayılan görünüme dönüldü.' });
    } else {
      playSound('incorrect');
      toast({ title: 'Hata', description: result.error, variant: 'destructive' });
    }
  };

  const cycleSort = () => {
    setSortMode((prev) =>
      prev === 'featured' ? 'price_asc' : prev === 'price_asc' ? 'price_desc' : 'featured'
    );
  };

  const filteredItems = useMemo(() => {
    if (!user) return [];
    const ownedSet = new Set(user.ownedItems || []);
    const score = user.score || 0;
    const query = searchQuery.trim().toLocaleLowerCase('tr-TR');

    let list = SHOP_ITEMS.filter((item) => {
      if (activeTab === 'frames' && item.type !== 'avatarFrame') return false;
      if (activeTab === 'badges' && item.type !== 'avatarBadge') return false;
      if (activeTab === 'inventory' && !ownedSet.has(item.id)) return false;

      if (selectedCategory !== 'all' && item.category !== selectedCategory) return false;
      if (onlyAffordable && score < item.price) return false;
      if (onlyOwned && activeTab !== 'inventory' && !ownedSet.has(item.id)) return false;

      if (query) {
        const matchName = item.name.toLocaleLowerCase('tr-TR').includes(query);
        const matchDesc = item.description.toLocaleLowerCase('tr-TR').includes(query);
        if (!matchName && !matchDesc) return false;
      }
      return true;
    });

    if (sortMode === 'price_asc') {
      list = [...list].sort((a, b) => a.price - b.price);
    } else if (sortMode === 'price_desc') {
      list = [...list].sort((a, b) => b.price - a.price);
    }
    return list;
  }, [user, activeTab, selectedCategory, onlyAffordable, onlyOwned, searchQuery, sortMode]);

  const categoryCounts = useMemo(() => {
    const ownedSet = new Set(user?.ownedItems || []);
    const pool = SHOP_ITEMS.filter((item) => {
      if (activeTab === 'frames') return item.type === 'avatarFrame';
      if (activeTab === 'badges') return item.type === 'avatarBadge';
      return ownedSet.has(item.id);
    });

    const map: Record<string, number> = { all: pool.length };
    for (const item of pool) {
      if (item.category) {
        map[item.category] = (map[item.category] || 0) + 1;
      }
    }
    return map;
  }, [activeTab, user?.ownedItems]);

  if (loading || !user) {
    return (
      <div className="flex h-[100dvh] items-center justify-center bg-[#f2f7ff]">
        <Loader2 className="h-10 w-10 animate-spin text-violet-600" />
      </div>
    );
  }

  const ownedCount = user.ownedItems?.length || 0;
  const userScore = user.score || 0;
  const hasAnyPreview = Boolean(previewFrame || previewBadge);

  const renderQuickPreviewAction = (item: ShopItem) => {
    const isOwned = Boolean(user.ownedItems?.includes(item.id));
    const isEquipped =
      item.type === 'avatarFrame'
        ? user.equippedFrameUrl === item.assetUrl
        : user.equippedBadgeId === item.id;
    const canAfford = userScore >= item.price;

    if (isOwned) {
      return (
        <Button
          size="sm"
          disabled={quickBusy || isEquipped}
          onClick={async () => {
            setQuickBusy(true);
            await handleEquip(item);
            setQuickBusy(false);
          }}
          className="h-8 px-3 rounded-xl font-extrabold text-xs bg-emerald-500 hover:bg-emerald-600 text-white shrink-0"
        >
          {quickBusy ? <Loader2 className="w-3.5 h-3.5 animate-spin" /> : isEquipped ? 'Kuşanıldı' : 'Kuşan'}
        </Button>
      );
    }

    return (
      <Button
        size="sm"
        disabled={quickBusy || !canAfford}
        onClick={async () => {
          setQuickBusy(true);
          await handlePurchase(item.id, item.price);
          setQuickBusy(false);
        }}
        className={cn(
          'h-8 px-3 rounded-xl font-black text-xs shrink-0',
          canAfford
            ? 'bg-gradient-to-r from-amber-400 to-orange-500 text-white hover:brightness-105'
            : 'bg-slate-200 text-slate-500'
        )}
      >
        {quickBusy ? (
          <Loader2 className="w-3.5 h-3.5 animate-spin" />
        ) : canAfford ? (
          `Al (${item.price.toLocaleString('tr-TR')})`
        ) : (
          'XP Yetmiyor'
        )}
      </Button>
    );
  };

  return (
    <div className="min-h-[100dvh] bg-gradient-to-b from-[#eff6ff] via-[#f8faff] to-[#eef2ff] pb-32 md:pb-16 text-slate-900 relative overflow-x-hidden font-sans">
      {/* Arka Plan Işıkları */}
      <div className="fixed inset-0 pointer-events-none z-0 overflow-hidden">
        <div className="absolute -top-36 left-1/4 w-[480px] h-[340px] bg-violet-200/35 rounded-full blur-[110px]" />
        <div className="absolute bottom-0 right-1/4 w-[420px] h-[320px] bg-amber-200/35 rounded-full blur-[100px]" />
      </div>

      <div className="relative z-10 max-w-6xl mx-auto px-3 sm:px-6 lg:px-8 pt-3.5 sm:pt-6 space-y-4 sm:space-y-5">
        {/* Mobil Üst Bar */}
        <div className="flex items-center justify-between gap-2 md:hidden">
          <div className="flex items-center gap-2.5 min-w-0">
            <Button
              asChild
              variant="outline"
              size="icon"
              className="w-10 h-10 rounded-xl bg-white border-2 border-slate-200 border-b-[3px] border-b-slate-300 text-slate-600 shrink-0"
            >
              <Link href="/student">
                <ArrowLeft className="w-5 h-5" />
              </Link>
            </Button>
            <div className="min-w-0">
              <p className="text-[10px] font-extrabold text-violet-600 uppercase tracking-widest">
                Stil & Ödül Dünyası
              </p>
              <h1 className="text-lg font-headline font-black text-slate-900 truncate leading-tight">
                Atölye Mağazası
              </h1>
            </div>
          </div>

          <div className="bg-amber-50 border-2 border-amber-300 rounded-xl px-2.5 py-1.5 flex items-center gap-1.5 shadow-2xs shrink-0">
            <Gem className="w-4 h-4 text-amber-500 fill-amber-400" />
            <span className="font-black text-amber-900 text-xs tabular-nums">
              {userScore.toLocaleString('tr-TR')} XP
            </span>
          </div>
        </div>

        {/* HERO & CANLI DENEME KABİNİ */}
        <div className="relative rounded-3xl overflow-hidden border-2 border-violet-400/40 border-b-[5px] border-b-indigo-900/60 bg-gradient-to-br from-violet-600 via-purple-600 to-indigo-700 p-4 sm:p-6 shadow-[0_16px_38px_-12px_rgba(109,40,217,0.45)] text-white">
          <div className="absolute -top-20 -right-20 w-56 h-56 bg-fuchsia-400/25 rounded-full blur-3xl pointer-events-none" />
          <div className="absolute -bottom-24 -left-16 w-56 h-56 bg-amber-300/20 rounded-full blur-3xl pointer-events-none" />

          <div className="relative z-10 flex flex-col lg:flex-row lg:items-center lg:justify-between gap-4 sm:gap-6">
            {/* Sol Başlık */}
            <div className="flex items-start sm:items-center gap-3.5 min-w-0">
              <div className="w-12 h-12 sm:w-14 sm:h-14 rounded-2xl bg-white/15 backdrop-blur-md border border-white/30 flex items-center justify-center shadow-inner shrink-0">
                <ShoppingBag className="w-6 h-6 sm:w-7 sm:h-7 text-amber-200" />
              </div>
              <div className="min-w-0">
                <div className="inline-flex items-center gap-1.5 bg-white/15 border border-white/25 rounded-full px-2.5 py-0.5 text-[10px] font-extrabold uppercase tracking-wider text-amber-200 mb-1">
                  <Sparkles className="w-3 h-3" />
                  <span>{SHOP_ITEMS.length} Özel Tasarım Eşya</span>
                </div>
                <h2 className="text-lg sm:text-2xl font-headline font-black text-white leading-tight">
                  Tarzını Seç, Profilini Parlat!
                </h2>
                <p className="text-violet-100/95 text-xs sm:text-sm mt-1 max-w-xl font-medium">
                  İslami motiflerden taraftar renklerine, oyun dünyasından uzaya kadar onlarca rozet ve çerçeveyi canlı dene!
                </p>
              </div>
            </div>

            {/* Sağ: Canlı Avatar Önizleme & XP Kutusu */}
            <div className="grid grid-cols-1 sm:grid-cols-2 lg:flex items-stretch gap-2.5 sm:gap-3 shrink-0">
              {/* Canlı Kabin Kartı */}
              <div className="bg-white/15 backdrop-blur-md border border-white/25 rounded-2xl p-3 flex items-center gap-3 min-w-0 lg:min-w-[235px]">
                <UserAvatar
                  user={previewUser}
                  frameSize="lg"
                  className="w-12 h-12 sm:w-14 sm:h-14 shrink-0 ring-2 ring-white/40"
                />
                <div className="min-w-0 flex-1">
                  <div className="flex items-center gap-1.5">
                    <span className="text-[10px] font-extrabold uppercase tracking-wider text-amber-200">
                      {hasAnyPreview ? 'Canlı Önizleme' : 'Mevcut Görünüm'}
                    </span>
                    {hasAnyPreview && (
                      <button
                        type="button"
                        onClick={clearPreview}
                        className="text-[10px] bg-white/20 hover:bg-white/30 px-1.5 py-0.5 rounded-md font-bold inline-flex items-center gap-0.5"
                        title="Önizlemeyi sıfırla"
                      >
                        <RotateCcw className="w-2.5 h-2.5" />
                        Sıfırla
                      </button>
                    )}
                  </div>
                  <p className="font-black text-white text-sm truncate leading-tight mt-0.5">
                    {user.displayName}
                  </p>
                  <p className="text-[11px] font-semibold text-violet-100 mt-0.5 truncate">
                    {hasAnyPreview
                      ? [previewFrame?.name, previewBadge?.name].filter(Boolean).join(' + ')
                      : `${ownedCount} / ${SHOP_ITEMS.length} Koleksiyon`}
                  </p>
                </div>
              </div>

              {/* XP Bakiye Kutusu */}
              <div className="hidden sm:flex bg-white/15 backdrop-blur-md border border-white/25 rounded-2xl p-3 px-4 items-center gap-3 min-w-[165px]">
                <div className="w-10 h-10 rounded-xl bg-amber-400/25 border border-amber-300/40 flex items-center justify-center shrink-0">
                  <Gem className="w-5 h-5 text-amber-200 fill-amber-200" />
                </div>
                <div className="min-w-0">
                  <span className="text-[10px] font-extrabold uppercase tracking-wider text-violet-100 block">
                    Kullanılabilir XP
                  </span>
                  <div className="flex items-baseline gap-1">
                    <span className="text-xl font-black text-white tabular-nums leading-none">
                      {userScore.toLocaleString('tr-TR')}
                    </span>
                    <span className="text-[10px] font-bold text-amber-200">XP</span>
                  </div>
                </div>
              </div>
            </div>
          </div>
        </div>

        {/* SEKMELER & FİLTRELEME */}
        <Tabs value={activeTab} onValueChange={handleTabChange} className="w-full space-y-4">
          <div className="flex flex-col lg:flex-row lg:items-center lg:justify-between gap-3">
            {/* Sekme Butonları */}
            <TabsList className="bg-white border-2 border-slate-200/90 p-1 rounded-2xl h-auto grid grid-cols-3 sm:inline-flex w-full lg:w-auto shadow-sm">
              <TabsTrigger
                value="frames"
                className="data-[state=active]:bg-gradient-to-r data-[state=active]:from-sky-500 data-[state=active]:to-blue-600 data-[state=active]:text-white text-slate-600 px-1.5 sm:px-5 py-2.5 rounded-xl transition-all font-extrabold text-[11px] sm:text-sm flex items-center justify-center gap-1 sm:gap-1.5 min-w-0"
              >
                <Frame className="w-3 h-3 sm:w-4 sm:h-4 shrink-0" />
                <span>Çerçeve</span>
                <span className="text-[9px] sm:text-[10px] px-1.5 py-0.5 rounded-full bg-black/10 shrink-0 tabular-nums">
                  {totalFrames}
                </span>
              </TabsTrigger>

              <TabsTrigger
                value="badges"
                className="data-[state=active]:bg-gradient-to-r data-[state=active]:from-violet-500 data-[state=active]:to-purple-600 data-[state=active]:text-white text-slate-600 px-1.5 sm:px-5 py-2.5 rounded-xl transition-all font-extrabold text-[11px] sm:text-sm flex items-center justify-center gap-1 sm:gap-1.5 min-w-0"
              >
                <Award className="w-3 h-3 sm:w-4 sm:h-4 shrink-0" />
                <span>Rozet</span>
                <span className="text-[9px] sm:text-[10px] px-1.5 py-0.5 rounded-full bg-black/10 shrink-0 tabular-nums">
                  {totalBadges}
                </span>
              </TabsTrigger>

              <TabsTrigger
                value="inventory"
                className="data-[state=active]:bg-gradient-to-r data-[state=active]:from-emerald-500 data-[state=active]:to-teal-600 data-[state=active]:text-white text-slate-600 px-1.5 sm:px-5 py-2.5 rounded-xl transition-all font-extrabold text-[11px] sm:text-sm flex items-center justify-center gap-1 sm:gap-1.5 min-w-0"
              >
                <Package className="w-3 h-3 sm:w-4 sm:h-4 shrink-0" />
                <span>Dolabım</span>
                <span className="text-[9px] sm:text-[10px] px-1.5 py-0.5 rounded-full bg-black/10 shrink-0 tabular-nums">
                  {ownedCount}
                </span>
              </TabsTrigger>
            </TabsList>

            {/* Arama & Hızlı Filtreler */}
            <div className="flex flex-col sm:flex-row items-stretch sm:items-center gap-2">
              <div className="relative flex-1 sm:w-56">
                <Search className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none" />
                <Input
                  value={searchQuery}
                  onChange={(e) => setSearchQuery(e.target.value)}
                  placeholder="İsim veya tema ara..."
                  className="pl-9 pr-8 h-10 rounded-xl bg-white border-2 border-slate-200 text-xs sm:text-sm font-semibold focus-visible:ring-violet-400"
                />
                {searchQuery && (
                  <button
                    type="button"
                    onClick={() => setSearchQuery('')}
                    aria-label="Aramayı temizle"
                    className="absolute right-2.5 top-1/2 -translate-y-1/2 text-slate-400 hover:text-slate-600"
                  >
                    <X className="w-4 h-4" />
                  </button>
                )}
              </div>

              <div className="flex items-center gap-2 overflow-x-auto [scrollbar-width:none] [&::-webkit-scrollbar]:hidden">
                <button
                  type="button"
                  onClick={() => setOnlyAffordable((v) => !v)}
                  className={cn(
                    'h-10 px-3 rounded-xl border-2 text-xs font-extrabold inline-flex items-center gap-1.5 transition-all shrink-0',
                    onlyAffordable
                      ? 'bg-amber-100 border-amber-400 text-amber-900'
                      : 'bg-white border-slate-200 text-slate-600 hover:border-slate-300'
                  )}
                >
                  <Gem className="w-3.5 h-3.5 text-amber-500" />
                  <span>Alabileceğim</span>
                </button>

                {activeTab !== 'inventory' && (
                  <button
                    type="button"
                    onClick={() => setOnlyOwned((v) => !v)}
                    className={cn(
                      'h-10 px-3 rounded-xl border-2 text-xs font-extrabold inline-flex items-center gap-1.5 transition-all shrink-0',
                      onlyOwned
                        ? 'bg-sky-100 border-sky-400 text-sky-900'
                        : 'bg-white border-slate-200 text-slate-600 hover:border-slate-300'
                    )}
                  >
                    <Package className="w-3.5 h-3.5 text-sky-500" />
                    <span>Sende Var</span>
                  </button>
                )}

                <button
                  type="button"
                  onClick={cycleSort}
                  className="h-10 px-3 rounded-xl border-2 bg-white border-slate-200 hover:border-slate-300 text-slate-700 text-xs font-extrabold inline-flex items-center gap-1.5 transition-all shrink-0"
                >
                  <ArrowUpDown className="w-3.5 h-3.5 text-violet-500" />
                  <span>
                    {sortMode === 'featured'
                      ? 'Önerilen'
                      : sortMode === 'price_asc'
                        ? 'Ucuz → Pahalı'
                        : 'Pahalı → Ucuz'}
                  </span>
                </button>
              </div>
            </div>
          </div>

          {/* KATEGORİ ÇİPLERİ (Yatay Kaydırılabilir Mobil Şerit) */}
          <div className="flex items-center gap-2 overflow-x-auto pb-1 [scrollbar-width:none] [&::-webkit-scrollbar]:hidden">
            {SHOP_CATEGORIES.filter((cat) => {
              if (activeTab === 'frames' && cat.onlyFor === 'avatarBadge') return false;
              const count = categoryCounts[cat.id] || 0;
              if (cat.id !== 'all' && count === 0) return false;
              return true;
            }).map((cat) => {
              const isSelected = selectedCategory === cat.id;
              const count = categoryCounts[cat.id] || 0;
              return (
                <button
                  key={cat.id}
                  type="button"
                  onClick={() => setSelectedCategory(cat.id)}
                  className={cn(
                    'inline-flex items-center gap-1.5 px-3 sm:px-4 py-2 rounded-2xl border-2 text-xs sm:text-sm font-extrabold transition-all shrink-0',
                    isSelected
                      ? 'bg-slate-900 border-slate-900 text-white shadow-sm'
                      : 'bg-white border-slate-200/90 text-slate-700 hover:border-violet-300 hover:bg-violet-50/50'
                  )}
                >
                  <span className="text-sm leading-none">{cat.emoji}</span>
                  <span>{cat.label}</span>
                  <span
                    className={cn(
                      'text-[10px] px-1.5 py-0.5 rounded-full font-black',
                      isSelected ? 'bg-white/20 text-white' : 'bg-slate-100 text-slate-500'
                    )}
                  >
                    {count}
                  </span>
                </button>
              );
            })}
          </div>

          {/* SEKME İÇERİĞİ */}
          {(['frames', 'badges', 'inventory'] as const).map((tabKey) => (
            <TabsContent
              key={tabKey}
              value={tabKey}
              className="animate-in fade-in slide-in-from-bottom-3 duration-300 outline-none mt-0"
            >
              {filteredItems.length === 0 ? (
                <div className="bg-white border-2 border-dashed border-slate-200 rounded-3xl p-8 sm:p-12 text-center space-y-3">
                  <div className="w-14 h-14 mx-auto rounded-2xl bg-violet-50 border border-violet-200 flex items-center justify-center">
                    <Tag className="w-7 h-7 text-violet-500" />
                  </div>
                  <h3 className="font-headline font-black text-slate-900 text-lg">
                    {tabKey === 'inventory'
                      ? 'Henüz bu kategoride eşyan yok'
                      : 'Eşleşen ürün bulunamadı'}
                  </h3>
                  <p className="text-xs sm:text-sm text-slate-500 font-semibold max-w-md mx-auto">
                    {tabKey === 'inventory'
                      ? 'Çerçeveler veya Rozetler sekmesinden XP harcayarak harika görünümler açabilirsin!'
                      : 'Arama kelimesini veya filtreleri sıfırlayarak tüm mağaza ürünlerini yeniden görebilirsin.'}
                  </p>
                  <div className="pt-2">
                    {tabKey === 'inventory' ? (
                      <Button
                        onClick={() => setActiveTab('badges')}
                        className="rounded-xl font-extrabold bg-violet-600 hover:bg-violet-700 text-white"
                      >
                        Rozetlere Göz At
                      </Button>
                    ) : (
                      <Button
                        variant="outline"
                        onClick={() => {
                          setSelectedCategory('all');
                          setSearchQuery('');
                          setOnlyAffordable(false);
                          setOnlyOwned(false);
                        }}
                        className="rounded-xl font-extrabold border-2"
                      >
                        Filtreleri Temizle
                      </Button>
                    )}
                  </div>
                </div>
              ) : (
                <div className="grid grid-cols-2 md:grid-cols-3 xl:grid-cols-4 gap-3 sm:gap-5">
                  {tabKey === 'frames' && selectedCategory === 'all' && !searchQuery && !onlyAffordable && !onlyOwned && (
                    <UnequipCard type="avatarFrame" onUnequip={handleUnequip} user={user} />
                  )}
                  {tabKey === 'badges' && selectedCategory === 'all' && !searchQuery && !onlyAffordable && !onlyOwned && (
                    <UnequipCard type="avatarBadge" onUnequip={handleUnequip} user={user} />
                  )}
                  {tabKey === 'inventory' && selectedCategory === 'all' && !searchQuery && (
                    <>
                      <UnequipCard type="avatarFrame" onUnequip={handleUnequip} user={user} />
                      <UnequipCard type="avatarBadge" onUnequip={handleUnequip} user={user} />
                    </>
                  )}
                  {filteredItems.map((item) => (
                    <ItemCard
                      key={item.id}
                      item={item}
                      user={user}
                      isPreviewing={
                        previewFrame?.id === item.id || previewBadge?.id === item.id
                      }
                      onPreview={handleTogglePreview}
                      onPurchase={handlePurchase}
                      onEquip={handleEquip}
                    />
                  ))}
                </div>
              )}
            </TabsContent>
          ))}
        </Tabs>
      </div>

      {/* YÜZEN CANLI ÖNİZLEME ÇUBUĞU (Aşağı kaydırıldığında mobilde & masaüstünde hızlı erişim) */}
      {activePreviewItem && (
        <div className="fixed bottom-[76px] md:bottom-5 inset-x-3 sm:inset-x-auto sm:right-6 z-40 sm:w-[400px] animate-in slide-in-from-bottom-4 duration-200">
          <div className="bg-white/95 backdrop-blur-xl text-slate-900 border-2 border-violet-300 rounded-2xl p-3 shadow-[0_18px_42px_-12px_rgba(109,40,217,0.32)] flex items-center gap-3">
            <UserAvatar user={previewUser} frameSize="md" className="w-11 h-11 shrink-0" />
            <div className="min-w-0 flex-1">
              <p className="text-[10px] font-extrabold uppercase tracking-wider text-violet-600">
                Önizleniyor
              </p>
              <p className="text-sm font-black truncate text-slate-900">{activePreviewItem.name}</p>
            </div>
            {renderQuickPreviewAction(activePreviewItem)}
            <button
              type="button"
              onClick={clearPreview}
              aria-label="Önizlemeyi kapat"
              className="w-8 h-8 rounded-xl bg-slate-100 hover:bg-slate-200 text-slate-600 flex items-center justify-center shrink-0"
            >
              <X className="w-4 h-4" />
            </button>
          </div>
        </div>
      )}
    </div>
  );
}
