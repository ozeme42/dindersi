'use client';

import { useState } from 'react';
import { useAuth } from '@/context/auth-context';
import { SHOP_ITEMS } from '@/lib/shop-config';
import type { ShopItem } from '@/lib/types';
import { Button } from '@/components/ui/button';
import { Loader2, ShoppingCart, Gem, CheckCircle2, Package, Frame, Award, ArrowLeft, XCircle } from 'lucide-react';
import { purchaseItem, equipItem } from './actions';
import { useToast } from '@/hooks/use-toast';
import { UserAvatar } from '@/components/user-avatar';
import { Tabs, TabsContent, TabsList, TabsTrigger } from '@/components/ui/tabs';
import { cn } from '@/lib/utils';
import Link from 'next/link';
import { playSound } from '@/lib/audio-service';

// --- ÜRÜN KARTI BİLEŞENİ ---
function ItemCard({ item, user, onPurchase, onEquip }: {
    item: ShopItem,
    user: any,
    onPurchase: (itemId: string, price: number) => Promise<void>,
    onEquip: (item: ShopItem) => Promise<void>
}) {
  const [isPurchasing, setIsPurchasing] = useState(false);
  const [isEquipping, setIsEquipping] = useState(false);

  const hasEnoughPoints = (user.score || 0) >= item.price;
  const alreadyOwned = user.ownedItems?.includes(item.id);

  const isEquipped = item.type === 'avatarFrame'
    ? user.equippedFrameUrl === item.assetUrl
    : user.equippedBadgeId === item.id;

  const handlePurchase = async () => {
    setIsPurchasing(true);
    await onPurchase(item.id, item.price);
    setIsPurchasing(false);
  }

  const handleEquip = async () => {
      setIsEquipping(true);
      await onEquip(item);
      setIsEquipping(false);
  }

  const BadgeIcon = item.component;

  return (
    <div className={cn(
        "group relative bg-white border-2 border-b-[5px] rounded-3xl overflow-hidden transition-all duration-200 hover:-translate-y-1 flex flex-col h-full shadow-sm",
        isEquipped
            ? "border-emerald-400 border-b-emerald-500 ring-2 ring-emerald-200"
            : alreadyOwned
                ? "border-sky-300 border-b-sky-400"
                : "border-slate-200/90 border-b-slate-300/80 hover:border-amber-300"
    )}>
      {/* İkon / Görsel Alanı */}
      <div className="relative h-36 bg-gradient-to-br from-sky-50 via-indigo-50/70 to-amber-50/40 flex items-center justify-center border-b border-slate-100 shrink-0 overflow-hidden">
         <div className="relative z-10 transition-transform duration-300 group-hover:scale-110">
            {item.type === 'avatarFrame' ? (
                <div className="w-20 h-20 rounded-full bg-slate-900 p-[5px] relative overflow-hidden shadow-md">
                     <div
                         className="absolute inset-0 rounded-full"
                         style={{ background: item.assetUrl, backgroundSize: 'cover', backgroundPosition: 'center' }}
                     />
                     <div className="relative z-10 w-full h-full rounded-full bg-white p-[2px] flex items-center justify-center">
                         <div className="w-full h-full rounded-full bg-gradient-to-br from-sky-100 to-indigo-100 flex items-center justify-center text-indigo-700 font-black text-xl">
                             {(user.displayName?.charAt(0) || '?').toUpperCase()}
                         </div>
                     </div>
                </div>
            ) : (
                BadgeIcon ? (
                    <div className="w-20 h-20 rounded-2xl bg-slate-900 flex items-center justify-center shadow-md border-2 border-white">
                        <BadgeIcon className="w-12 h-12 text-white" />
                    </div>
                ) : <Award className="w-16 h-16 text-amber-500" />
            )}
         </div>

         {/* Durum Rozeti */}
         {isEquipped ? (
             <div className="absolute top-3 left-3 bg-emerald-500 text-white px-2.5 py-1 rounded-full flex items-center gap-1 shadow-sm">
                 <CheckCircle2 className="w-3 h-3" />
                 <span className="text-[10px] font-extrabold uppercase tracking-wider">Kuşanıldı</span>
             </div>
         ) : alreadyOwned ? (
             <div className="absolute top-3 left-3 bg-sky-500 text-white px-2.5 py-1 rounded-full flex items-center gap-1 shadow-sm">
                 <Package className="w-3 h-3" />
                 <span className="text-[10px] font-extrabold uppercase tracking-wider">Envanterde</span>
             </div>
         ) : null}

         {!alreadyOwned && (
             <div className="absolute top-3 right-3 bg-amber-100 border-2 border-amber-300 px-2.5 py-1 rounded-xl flex items-center gap-1 shadow-sm">
                 <Gem className="w-3.5 h-3.5 text-amber-600 fill-amber-400" />
                 <span className="text-xs font-black font-mono text-amber-900">{item.price.toLocaleString()}</span>
             </div>
         )}
      </div>

      {/* İçerik */}
      <div className="p-4 sm:p-5 flex flex-col flex-grow justify-between">
        <div>
            <h3 className="font-headline font-black text-slate-900 text-base sm:text-lg mb-1 group-hover:text-sky-600 transition-colors line-clamp-1 tracking-tight" title={item.name}>{item.name}</h3>
            <p className="text-xs text-slate-500 leading-relaxed line-clamp-2 min-h-[2.4rem] font-semibold">{item.description}</p>
        </div>

        <div className="mt-4 pt-3 border-t border-slate-100">
            {alreadyOwned ? (
                <Button
                    onClick={handleEquip}
                    disabled={isEquipping || isEquipped}
                    className={cn(
                        "w-full h-11 font-extrabold rounded-2xl border-b-[3px] transition-all active:translate-y-[1px]",
                        isEquipped
                            ? "bg-emerald-100 text-emerald-800 border border-emerald-300 cursor-default opacity-100"
                            : "bg-sky-500 hover:bg-sky-600 border-sky-700 text-white shadow-sm"
                    )}
                >
                    {isEquipping ? <Loader2 className="mr-2 h-4 w-4 animate-spin"/> : isEquipped ? <CheckCircle2 className="mr-2 h-4 w-4 text-emerald-600"/> : <Package className="mr-2 h-4 w-4"/>}
                    {isEquipped ? 'Kuşanıldı' : 'Hemen Kuşan'}
                </Button>
            ) : (
                <Button
                    onClick={handlePurchase}
                    disabled={isPurchasing || !hasEnoughPoints}
                    className={cn(
                        "w-full h-11 font-black rounded-2xl border-b-[4px] transition-all active:translate-y-[1px]",
                        hasEnoughPoints
                            ? "bg-gradient-to-r from-amber-400 to-orange-500 hover:brightness-105 border-orange-700 text-white shadow-sm"
                            : "bg-slate-200 text-slate-400 border-slate-300 cursor-not-allowed"
                    )}
                >
                    {isPurchasing ? <Loader2 className="mr-2 h-4 w-4 animate-spin"/> : <ShoppingCart className="mr-2 h-4 w-4" />}
                    {hasEnoughPoints ? 'Satın Al' : 'Yetersiz XP'}
                </Button>
            )}
        </div>
      </div>
    </div>
  )
}

// --- VARSAYILAN (ÇIKAR) KARTI ---
const UnequipCard = ({ type, onUnequip, user }: {
    type: 'avatarFrame' | 'avatarBadge',
    onUnequip: (type: 'avatarFrame' | 'avatarBadge') => Promise<void>,
    user: any
}) => {
    const isFrame = type === 'avatarFrame';
    const isNothingEquipped = isFrame ? !user.equippedFrameUrl : !user.equippedBadgeId;
    const [isEquipping, setIsEquipping] = useState(false);

    const handleUnequip = async () => {
        setIsEquipping(true);
        await onUnequip(type);
        setIsEquipping(false);
    }

    return (
        <div className={cn(
            "group relative bg-white border-2 border-dashed rounded-3xl overflow-hidden transition-all duration-200 flex flex-col h-full shadow-sm",
            isNothingEquipped ? "border-emerald-400 bg-emerald-50/40" : "border-slate-300 hover:border-slate-400"
        )}>
            <div className="relative h-36 flex items-center justify-center border-b border-slate-100 bg-slate-50/70 shrink-0">
                <div className="w-20 h-20 rounded-full border-2 border-dashed border-slate-300 bg-white flex items-center justify-center group-hover:scale-105 transition-transform">
                    {isFrame ? <Frame className="w-8 h-8 text-slate-400" /> : <Award className="w-8 h-8 text-slate-400" />}
                </div>
            </div>

            <div className="p-4 sm:p-5 flex flex-col flex-grow text-center justify-between">
                <div>
                    <h3 className="font-headline font-black text-slate-900 text-base sm:text-lg mb-1 tracking-tight">Varsayılan</h3>
                    <p className="text-xs text-slate-500 font-semibold">{isFrame ? 'Varsayılan çerçeveye dön' : 'Rozeti kaldır'}</p>
                </div>

                <div className="mt-4 pt-3 border-t border-slate-100">
                     <Button
                        onClick={handleUnequip}
                        disabled={isEquipping || isNothingEquipped}
                        variant="secondary"
                        className={cn(
                            "w-full h-11 font-extrabold rounded-2xl border-2 transition-all",
                            isNothingEquipped ? "bg-emerald-100 text-emerald-800 border-emerald-300 cursor-default opacity-100" : "bg-slate-100 text-slate-700 hover:bg-slate-200 border-slate-200"
                        )}
                    >
                        {isEquipping ? <Loader2 className="mr-2 h-4 w-4 animate-spin"/> : isNothingEquipped ? <CheckCircle2 className="mr-2 h-4 w-4 text-emerald-600"/> : <XCircle className="mr-2 h-4 w-4" />}
                        {isNothingEquipped ? 'Varsayılan Aktif' : 'Çıkar'}
                    </Button>
                </div>
            </div>
        </div>
    );
};

export default function ShopPage() {
    const { user, loading } = useAuth();
    const { toast } = useToast();

    const handlePurchase = async (itemId: string, price: number) => {
        if (!user) {
            toast({ title: "Hata", description: "Satın alım için giriş yapmalısınız.", variant: "destructive" });
            return;
        }
        const result = await purchaseItem(user.uid, itemId, price);
        if (result.success) {
            playSound('win');
            toast({ title: "Başarılı!", description: "Ürün başarıyla satın alındı." });
        } else {
            playSound('incorrect');
            toast({ title: "Hata", description: result.error, variant: "destructive" });
        }
    };

    const handleEquip = async (item: ShopItem) => {
        if (!user) return;
        const assetValue = item.type === 'avatarFrame' ? item.assetUrl : item.id;
        const result = await equipItem(user.uid, item.type, assetValue || null);
        if (result.success) {
            playSound('pop');
            toast({ title: "Başarılı!", description: "Seçiminiz güncellendi." });
        } else {
            playSound('incorrect');
            toast({ title: "Hata", description: result.error, variant: "destructive" });
        }
    }

    const handleUnequip = async (type: 'avatarFrame' | 'avatarBadge') => {
        if (!user) return;
        const result = await equipItem(user.uid, type, null);
         if (result.success) {
            playSound('pop');
            toast({ title: "Başarılı!", description: "Eşya çıkarıldı." });
        } else {
            playSound('incorrect');
            toast({ title: "Hata", description: result.error, variant: "destructive" });
        }
    }

    if (loading || !user) {
        return <div className="flex h-[100dvh] items-center justify-center bg-[#f2f7ff]"><Loader2 className="h-10 w-10 animate-spin text-amber-500"/></div>
    }

    return (
        <div className="min-h-[100dvh] bg-gradient-to-b from-[#eff6ff] via-[#f7faff] to-[#eef2ff] pb-28 md:pb-12 text-slate-900 relative overflow-x-hidden font-sans">
            <div className="fixed inset-0 pointer-events-none z-0 overflow-hidden">
                <div className="absolute -top-36 left-1/4 w-[480px] h-[340px] bg-amber-200/35 rounded-full blur-[110px]" />
                <div className="absolute bottom-0 right-1/4 w-[400px] h-[320px] bg-sky-200/35 rounded-full blur-[100px]" />
            </div>

            <div className="relative z-10 max-w-6xl mx-auto px-3.5 sm:px-6 lg:px-8 pt-4 sm:pt-6 space-y-5 sm:space-y-6">
                {/* Mobil Geri */}
                <div className="flex items-center gap-3 md:hidden">
                    <Button asChild variant="outline" size="icon" className="w-10 h-10 rounded-xl bg-white border-2 border-slate-200 border-b-[3px] border-b-slate-300 text-slate-600 shrink-0">
                        <Link href="/student"><ArrowLeft className="w-5 h-5" /></Link>
                    </Button>
                    <div className="min-w-0">
                        <p className="text-[11px] font-extrabold text-amber-600 uppercase tracking-widest">Ödül Dünyası</p>
                        <h1 className="text-xl font-headline font-black text-slate-900 truncate">Mağaza</h1>
                    </div>
                </div>

                {/* HERO BANNER */}
                <div className="relative rounded-3xl overflow-hidden border-2 border-amber-300/50 border-b-[5px] border-b-orange-700/60 bg-gradient-to-r from-amber-400 via-orange-500 to-rose-500 p-4 sm:p-6 shadow-[0_14px_34px_-12px_rgba(245,158,11,0.4)] text-white">
                    <div className="absolute inset-x-0 top-0 h-px bg-gradient-to-r from-transparent via-white/50 to-transparent" />
                    <div className="flex flex-col lg:flex-row lg:items-center lg:justify-between gap-4 sm:gap-6">
                        <div className="flex items-start sm:items-center gap-3.5 min-w-0">
                            <div className="w-12 h-12 sm:w-14 sm:h-14 rounded-2xl bg-white/20 backdrop-blur-sm border border-white/35 flex items-center justify-center shadow-inner shrink-0">
                                <ShoppingCart className="w-6 h-6 sm:w-7 sm:h-7 text-white" />
                            </div>
                            <div className="min-w-0">
                                <h2 className="text-lg sm:text-2xl font-headline font-black text-white leading-tight">
                                    Atölye Mağazası
                                </h2>
                                <p className="text-amber-50/95 text-xs sm:text-sm mt-1 max-w-xl font-semibold">
                                    Kazandığın XP ile özel avatar çerçeveleri ve rozetler kuşan, sınıfta fark yarat!
                                </p>
                            </div>
                        </div>

                        <div className="flex flex-col sm:flex-row sm:flex-nowrap items-stretch sm:items-center gap-2.5 sm:gap-3 shrink-0">
                            <div className="flex-1 sm:flex-none bg-white/15 backdrop-blur-md border border-white/25 rounded-2xl p-3 sm:px-4 flex items-center gap-3 min-w-0 sm:min-w-[165px]">
                                <div className="w-10 h-10 rounded-xl bg-white/20 flex items-center justify-center shrink-0">
                                    <Gem className="w-5 h-5 text-amber-200 fill-amber-200" />
                                </div>
                                <div className="min-w-0">
                                    <span className="text-[10px] font-extrabold uppercase tracking-wider text-amber-100 block">Bakiye</span>
                                    <span className="text-lg sm:text-xl font-black text-white tabular-nums leading-none">{(user.score || 0).toLocaleString()}</span>
                                    <span className="text-[10px] font-bold text-amber-100 ml-1">XP</span>
                                </div>
                            </div>

                            <div className="flex-1 sm:flex-none bg-white/15 backdrop-blur-md border border-white/25 rounded-2xl p-3 flex items-center gap-3 min-w-0 sm:min-w-[190px]">
                                <UserAvatar user={user} className="w-11 h-11 border-2 border-white/60 shrink-0" />
                                <div className="min-w-0 flex-1">
                                    <p className="font-black text-white text-sm truncate leading-tight">{user.displayName}</p>
                                    <p className="text-[11px] font-semibold text-amber-100 mt-0.5 truncate">
                                        {user.ownedItems?.length || 0} Eşyaya Sahip
                                    </p>
                                </div>
                            </div>
                        </div>
                    </div>
                </div>

                {/* SEKME SEÇİCİ */}
                <Tabs defaultValue="frames" className="w-full">
                    <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4 mb-6">
                        <TabsList className="bg-white border-2 border-slate-200/90 p-1.5 rounded-2xl h-auto grid grid-cols-2 sm:inline-flex w-full sm:w-auto shadow-sm">
                            <TabsTrigger
                                value="frames"
                                className="data-[state=active]:bg-gradient-to-r data-[state=active]:from-sky-500 data-[state=active]:to-blue-600 data-[state=active]:text-white text-slate-600 px-3 sm:px-6 py-2.5 rounded-xl transition-all font-extrabold text-xs sm:text-sm flex items-center justify-center gap-2 min-w-0"
                            >
                                <Frame className="w-4 h-4 shrink-0" />
                                <span className="truncate">Çerçeveler</span>
                                <span className="text-[10px] px-1.5 py-0.5 rounded-full bg-black/10 shrink-0">
                                    {SHOP_ITEMS.filter(i => i.type === 'avatarFrame').length}
                                </span>
                            </TabsTrigger>
                            <TabsTrigger
                                value="badges"
                                className="data-[state=active]:bg-gradient-to-r data-[state=active]:from-violet-500 data-[state=active]:to-purple-600 data-[state=active]:text-white text-slate-600 px-3 sm:px-6 py-2.5 rounded-xl transition-all font-extrabold text-xs sm:text-sm flex items-center justify-center gap-2 min-w-0"
                            >
                                <Award className="w-4 h-4 shrink-0" />
                                <span className="truncate">Rozetler</span>
                                <span className="text-[10px] px-1.5 py-0.5 rounded-full bg-black/10 shrink-0">
                                    {SHOP_ITEMS.filter(i => i.type === 'avatarBadge').length}
                                </span>
                            </TabsTrigger>
                        </TabsList>

                        <div className="text-xs font-semibold text-slate-500 flex items-center gap-2 px-1">
                            <Package className="w-4 h-4 text-sky-500 shrink-0" />
                            <span>Kuşanılan öğe profilin ve liderlik tablosunda görünür.</span>
                        </div>
                    </div>

                    <TabsContent value="frames" className="animate-in fade-in slide-in-from-bottom-4 duration-500 outline-none">
                        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4 gap-5">
                            <UnequipCard type="avatarFrame" onUnequip={handleUnequip} user={user} />
                            {SHOP_ITEMS.filter(item => item.type === 'avatarFrame').map(item => (
                                <ItemCard key={item.id} item={item} user={user} onPurchase={handlePurchase} onEquip={handleEquip} />
                            ))}
                        </div>
                    </TabsContent>

                    <TabsContent value="badges" className="animate-in fade-in slide-in-from-bottom-4 duration-500 outline-none">
                        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4 gap-5">
                            <UnequipCard type="avatarBadge" onUnequip={handleUnequip} user={user} />
                            {SHOP_ITEMS.filter(item => item.type === 'avatarBadge').map(item => (
                                <ItemCard key={item.id} item={item} user={user} onPurchase={handlePurchase} onEquip={handleEquip} />
                            ))}
                        </div>
                    </TabsContent>
                </Tabs>
            </div>
        </div>
    );
}
