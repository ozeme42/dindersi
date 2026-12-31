'use server';

import { getAdminDb } from '@/lib/firebase-admin';
import { FieldValue } from 'firebase-admin/firestore';
import type { UserProfile } from '@/lib/types';

// --- YARDIMCI: Türkiye Saat Dilimine Göre Tarih Stringi Al ---
// Bu fonksiyon "YYYY-MM-DD" formatında bugünün tarihini döner.
// UTC değil, TR saati baz alınır.
function getSafeTurkeyDateString(date: Date = new Date()): string {
    return date.toLocaleDateString('en-CA', { timeZone: 'Europe/Istanbul' });
}

// --- YARDIMCI: Gün Farkı Hesaplama (String Tabanlı) ---
// "YYYY-MM-DD" formatındaki iki tarih arasındaki gün farkını bulur.
function calculateDaysDiff(dateStr1: string, dateStr2: string): number {
    const d1 = new Date(dateStr1);
    const d2 = new Date(dateStr2);
    const diffTime = Math.abs(d2.getTime() - d1.getTime());
    return Math.ceil(diffTime / (1000 * 60 * 60 * 24));
}

// 1. Manuel Kontrol ve Puan Yükleme Kontrolü
export async function forceStreakCheck(userId: string): Promise<{ streakUpdated: boolean, newStreak: number, canSpinWheel: boolean, currentStreak: number }> {
    if (!userId) return { streakUpdated: false, newStreak: 0, canSpinWheel: false, currentStreak: 0 };

    try {
        const adminDb = getAdminDb();
        const userSnap = await adminDb.collection('users').doc(userId).get();
        if (!userSnap.exists) {
             return { streakUpdated: false, newStreak: 0, canSpinWheel: false, currentStreak: 0 };
        }
        const userData = userSnap.data() as UserProfile;
        
        return await checkAndUpdateStreak(userId, userData);

    } catch (error) {
        console.error("Force check error:", error);
        return { streakUpdated: false, newStreak: 0, canSpinWheel: false, currentStreak: 0 };
    }
}


// 2. Puan Ekleme
export async function updateScore(userId: string, score: number, gameType: string, context: string) {
    if (process.env.NEXT_PUBLIC_STATIC_BUILD === 'true') return;
    if (!userId || !gameType) return;

    try {
        const adminDb = getAdminDb();
        await adminDb.collection('scoreEvents').add({
            userId,
            points: score,
            gameType,
            context,
            timestamp: FieldValue.serverTimestamp()
        });
        
        if (score > 0) {
           await forceStreakCheck(userId);
        }

    } catch (error) {
        console.error("Error updating score:", error);
    }
}

// 3. Seri Hesaplama Mantığı (GÜNCELLENMİŞ VERSİYON)
async function checkAndUpdateStreak(userId: string, userData: UserProfile): Promise<{ streakUpdated: boolean, newStreak: number, canSpinWheel: boolean, currentStreak: number }> {
    // 1. Türkiye saatine göre "BUGÜN"ü belirle
    const todayStr = getSafeTurkeyDateString(); 
    
    let currentStreak = userData.currentStreak || 0;
    const lastStreakDateStr = userData.lastStreakDate; // Örn: "2024-01-03"

    const adminDb = getAdminDb();
    const userRef = adminDb.collection('users').doc(userId);
    let hasChanges = false; // Veritabanı güncellemesi gerekiyor mu?

    // --- ADIM 1: SERİ BOZULMA KONTROLÜ (RESET CHECK) ---
    if (lastStreakDateStr) {
        const diffDays = calculateDaysDiff(lastStreakDateStr, todayStr);

        // Fark 0 ise: Bugün zaten yapılmış (Sorun yok)
        // Fark 1 ise: Dün yapılmış, bugün bekleniyor (Sorun yok, seri devam edebilir)
        // Fark > 1 ise: Dün yapılmamış, seri bozulmuş. (Örn: 2 gün önce yapmış)
        if (diffDays > 1) {
            currentStreak = 0;
            hasChanges = true;
        }
    } else if (currentStreak > 0) {
        // Tarih yok ama seri var -> Hatalı durum, sıfırla
        currentStreak = 0;
        hasChanges = true;
    }

    // Eğer seri bozulduysa veritabanını güncelle
    if (hasChanges) {
        await userRef.update({ currentStreak: 0 });
    }

    // --- ADIM 2: ÇARK KONTROLÜ ---
    const rawLastSpin = userData.lastWheelSpin as any;
    const lastSpinDate = rawLastSpin
        ? (typeof rawLastSpin?.toDate === 'function' ? rawLastSpin.toDate() : new Date(rawLastSpin))
        : null;
    const lastSpinStr = lastSpinDate ? getSafeTurkeyDateString(lastSpinDate) : null;
    
    // Çark Hakkı Kuralı:
    // 1. Seri 0'dan büyük olmalı.
    // 2. Seri 7'nin katı olmalı (7, 14, 21...).
    // 3. Bugün henüz çevrilmemiş olmalı.
    const canSpin = currentStreak > 0 && currentStreak % 7 === 0 && lastSpinStr !== todayStr;


    // --- ADIM 3: BUGÜNKÜ PUAN HEDEFİ KONTROLÜ ---
    
    // Eğer bugün zaten seriye işlendiyse (lastStreakDate === todayStr),
    // tekrar artırma yapma. Sadece mevcut durumu dön.
    if (lastStreakDateStr === todayStr) {
         return { streakUpdated: false, newStreak: currentStreak, canSpinWheel: canSpin, currentStreak };
    }

    // Bugünün başlangıç ve bitişini TR saatine göre timestamp olarak hazırla
    // "2024-01-14" -> "2024-01-14T00:00:00+03:00"
    const startOfDay = new Date(`${todayStr}T00:00:00+03:00`);
    const endOfDay = new Date(`${todayStr}T23:59:59+03:00`);

    const snapshot = await adminDb.collection('scoreEvents')
        .where('userId', '==', userId)
        .where('timestamp', '>=', startOfDay)
        .where('timestamp', '<=', endOfDay)
        .get();
    const totalDailyScore = snapshot.docs.reduce((sum, d) => {
        const data = d.data() as any;
        // Hariç tutulanlar
        if (!data.gameType?.startsWith('smartboard_') && data.gameType !== 'Derece Puanı' && data.gameType !== 'Manuel Puan' && data.gameType !== 'Hediye Puan') {
            return sum + (data.points || 0);
        }
        return sum;
    }, 0);
    
    // HEDEF TAMAMLANMADIYSA (500 PUAN)
    if (totalDailyScore < 500) {
        return { streakUpdated: false, newStreak: currentStreak, canSpinWheel: canSpin, currentStreak };
    }
    
    // --- ADIM 4: HEDEF TAMAMLANDI, SERİYİ ARTIR ---
    
    let newStreak = currentStreak;
    
    // Bugün ilk defa 500'ü geçiyor.
    // Eğer seri az önce sıfırlandıysa (bozulduysa) 0 -> 1 olur.
    // Eğer dün yaptıysa (devam ediyorsa) X -> X+1 olur.
    newStreak += 1;

    const newLongestStreak = Math.max(userData.longestStreak || 0, newStreak);
    
    await userRef.update({
        currentStreak: newStreak,
        longestStreak: newLongestStreak,
        lastStreakDate: todayStr, // Bugünü "yapıldı" olarak işaretle
    });

    // Yeni seri değeriyle çark hakkını tekrar kontrol et
    const newCanSpin = newStreak > 0 && newStreak % 7 === 0 && lastSpinStr !== todayStr;

    return { streakUpdated: true, newStreak, canSpinWheel: newCanSpin, currentStreak: newStreak };
}

// 4. Oyunlara Özel Konu Oynanma Sayılarını Getir
export async function getUserGamePlayCounts(userId: string, gameType: string, gamePath: string): Promise<Record<string, number>> {
    if (!userId) return {};
    try {
        // gameType ve gamePath varyasyonlarını belirle (Örn: Gol Kralı / Yazı Tura eşleşmesi için)
        const typesToSearch = [gameType];
        const aliasMap: Record<string, string[]> = {
            'yazi-tura': ['Yazı Tura'],
            'hedefi-vur': ['Hedefi Vur'],
            'acik-uclu-cevapla': ['Açık Uçlu Cevaplama', 'Açık Uçlu Cevapla'],
            'dogru-yanlis-zinciri': ['Doğru/Yanlış Zinciri', 'Seri (Doğru / Yanlış)'],
            'kelime-avi': ['Kavram Avı', 'Kelime Avı'],
            'milyoner-yarismasi': ['milyoner-yarismasi', 'Kim Milyoner?'],
        };
        const aliases = aliasMap[gamePath] || [];
        aliases.forEach((alias) => {
            if (!typesToSearch.includes(alias)) typesToSearch.push(alias);
        });
        
        const adminDb = getAdminDb();
        // Tüm oyun türlerini tek 'in' sorgusunda (en fazla 10 değer) çek.
        const snap = await adminDb.collection('scoreEvents')
            .where('userId', '==', userId)
            .where('gameType', 'in', typesToSearch.slice(0, 10))
            .get();
        const allDocs: any[] = snap.docs.map(d => d.data());

        const counts: Record<string, number> = {};
        
        // Her eventin context'inde geçen konu adlarını tespit edeceğiz.
        // Context string formatı oyuna göre değişir (örn: "Çarkıfelek - İman ve İslam" veya "Kelime Avı - Din > İman")
        allDocs.forEach(event => {
            const contextStr = event.context || '';
            // Burada context üzerinden direkt sayım yapıyoruz. Frontend'te topic title ile bu sonucu eşleştireceğiz.
            // Sayacı topicId değil, direkt context cümlesi olarak tutalım. Frontend bunu filter yapacak.
            if (!counts[contextStr]) {
                counts[contextStr] = 0;
            }
            counts[contextStr]++;
        });

        return counts;
    } catch (error) {
        console.error("Error fetching game play counts:", error);
        return {};
    }
}