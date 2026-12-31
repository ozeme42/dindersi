'use server';

import { getAdminDb } from '@/lib/firebase-admin';
import { FieldValue } from 'firebase-admin/firestore';
import type { UserProfile } from '@/lib/types';

// Türkiye saatine göre tarih stringi (YYYY-MM-DD)
function getTurkeyDateString(date: Date = new Date()): string {
    return date.toLocaleDateString('en-CA', { timeZone: 'Europe/Istanbul' });
}

export async function claimWheelPrize(userId: string, prizeAmount: number): Promise<{ success: boolean; error?: string }> {
    if (!userId || !prizeAmount) {
        return { success: false, error: 'Eksik veri.' };
    }

    const adminDb = getAdminDb();
    const userRef = adminDb.collection('users').doc(userId);
    const todayStr = getTurkeyDateString();

    try {
        await adminDb.runTransaction(async (transaction) => {
            const userDoc = await transaction.get(userRef);
            if (!userDoc.exists) {
                throw new Error("Kullanıcı bulunamadı.");
            }

            const userData: any = userDoc.data() as UserProfile;

            // --- GÜVENLİK KONTROLLERİ ---
            // 1. Seri Kontrolü
            if ((userData.currentStreak || 0) < 7) {
                throw new Error("Çarkı çevirmek için 7 günlük seriye ulaşmalısın.");
            }

            // 2. Tarih Kontrolü (Bugün çevirdi mi?)
            const lastSpinDate = userData.lastWheelSpin?.toDate
                ? userData.lastWheelSpin.toDate()
                : userData.lastWheelSpin
                    ? new Date(userData.lastWheelSpin)
                    : null;
            const lastSpinStr = lastSpinDate && !Number.isNaN(lastSpinDate.getTime())
                ? getTurkeyDateString(lastSpinDate)
                : "";

            if (lastSpinStr === todayStr) {
                throw new Error("Şans çarkını bugün zaten çevirdin. Yarın yine gel!");
            }

            // --- GÜNCELLEME ---
            transaction.update(userRef, {
                score: (userData.score || 0) + prizeAmount,
                lastWheelSpin: FieldValue.serverTimestamp(),
            });

            const scoreEventRef = adminDb.collection('scoreEvents').doc();
            transaction.set(scoreEventRef, {
                userId: userId,
                points: prizeAmount,
                gameType: 'Hediye Puan',
                context: 'Şans Çarkı Ödülü',
                timestamp: FieldValue.serverTimestamp(),
            });
        });

        return { success: true };
    } catch (e: any) {
        console.error("Wheel Claim Error:", e);
        return { success: false, error: e.message || "Ödül alınırken sunucu hatası oluştu." };
    }
}
