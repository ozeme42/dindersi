'use server';

import { getAdminDb } from '@/lib/firebase-admin';
import { FieldValue } from 'firebase-admin/firestore';
import { SHOP_CATALOG, SHOP_CATALOG_MAP } from '@/lib/shop-catalog';
import type { ShopItem } from '@/lib/types';
import { unstable_noStore as noStore } from 'next/cache';

export async function purchaseItem(
  userId: string,
  itemId: string,
  _price?: number
): Promise<{ success: boolean; error?: string }> {
  noStore();
  if (!userId) {
    return { success: false, error: 'Kullanıcı girişi yapılmamış.' };
  }

  const catalogItem = SHOP_CATALOG_MAP.get(itemId);
  if (!catalogItem) {
    return { success: false, error: 'Ürün katalogda bulunamadı.' };
  }

  const authoritativePrice = catalogItem.price;
  const adminDb = getAdminDb();
  const userRef = adminDb.collection('users').doc(userId);

  try {
    await adminDb.runTransaction(async (transaction) => {
      const userDoc = await transaction.get(userRef);
      if (!userDoc.exists) {
        throw new Error('Kullanıcı bulunamadı.');
      }

      const userData: any = userDoc.data() || {};
      const currentScore = userData.score || 0;
      const ownedItems: string[] = Array.isArray(userData.ownedItems) ? userData.ownedItems : [];

      if (ownedItems.includes(itemId)) {
        throw new Error('Bu ürüne zaten sahipsiniz.');
      }

      if (currentScore < authoritativePrice) {
        throw new Error('Yetersiz XP.');
      }

      transaction.update(userRef, {
        score: currentScore - authoritativePrice,
        ownedItems: FieldValue.arrayUnion(itemId),
      });
    });

    return { success: true };
  } catch (error: any) {
    console.error('Error purchasing item:', error);
    return { success: false, error: error.message || 'Satın alma başarısız.' };
  }
}

export async function equipItem(
  userId: string,
  itemType: ShopItem['type'],
  assetValue: string | null
): Promise<{ success: boolean; error?: string }> {
  noStore();
  if (!userId || !itemType) {
    return { success: false, error: 'Kullanıcı veya eşya tipi bilgisi eksik.' };
  }

  if (itemType !== 'avatarFrame' && itemType !== 'avatarBadge') {
    return { success: false, error: 'Geçersiz eşya tipi.' };
  }

  const fieldToUpdate = itemType === 'avatarFrame' ? 'equippedFrameUrl' : 'equippedBadgeId';
  const adminDb = getAdminDb();
  const userRef = adminDb.collection('users').doc(userId);

  try {
    if (assetValue !== null) {
      const userSnap = await userRef.get();
      if (!userSnap.exists) {
        return { success: false, error: 'Kullanıcı bulunamadı.' };
      }

      const userData: any = userSnap.data() || {};
      const ownedItems: string[] = Array.isArray(userData.ownedItems) ? userData.ownedItems : [];

      if (itemType === 'avatarBadge') {
        const badgeItem = SHOP_CATALOG_MAP.get(assetValue);
        if (!badgeItem || badgeItem.type !== 'avatarBadge' || !ownedItems.includes(badgeItem.id)) {
          return { success: false, error: 'Bu rozet envanterinizde bulunmuyor.' };
        }
      } else {
        const frameItem = SHOP_CATALOG.find(
          (entry) => entry.type === 'avatarFrame' && entry.assetUrl === assetValue
        );
        if (!frameItem || !ownedItems.includes(frameItem.id)) {
          return { success: false, error: 'Bu çerçeve envanterinizde bulunmuyor.' };
        }
      }
    }

    await userRef.set({ [fieldToUpdate]: assetValue }, { merge: true });
    return { success: true };
  } catch (error: any) {
    console.error('Error equipping item:', error);
    return { success: false, error: 'Eşya kuşanılırken bir hata oluştu.' };
  }
}
