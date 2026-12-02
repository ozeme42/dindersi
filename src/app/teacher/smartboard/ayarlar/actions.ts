'use server';

import { getAdminDb } from '@/lib/firebase-admin';
import { getVerifiedServerUser } from '@/lib/server-auth';

export async function getGuestPlayers(teacherId: string): Promise<string[]> {
    try {
        const caller = await getVerifiedServerUser();
        if (!caller || (caller.uid !== teacherId && caller.role !== 'teacher' && caller.role !== 'superadmin')) {
            return [];
        }
        const adminDb = getAdminDb();
        const docSnap = await adminDb.collection('users').doc(teacherId).get();
        if (docSnap.exists) {
            const players = docSnap.data()?.guestPlayers || [];
            return Array.isArray(players)
                ? [...players].sort((a: string, b: string) => a.localeCompare(b, 'tr'))
                : [];
        }
        return [];
    } catch (error) {
        console.error('Error fetching guest players: ', error);
        return [];
    }
}

export async function saveGuestPlayers(
    teacherId: string,
    players: string[]
): Promise<{ success: boolean; error?: string }> {
    try {
        const caller = await getVerifiedServerUser();
        if (!caller || (caller.uid !== teacherId && caller.role !== 'teacher' && caller.role !== 'superadmin')) {
            return { success: false, error: 'Bu işlem için yetkiniz yok.' };
        }
        const adminDb = getAdminDb();
        await adminDb.collection('users').doc(teacherId).set({ guestPlayers: players }, { merge: true });
        return { success: true };
    } catch (error) {
        console.error('Error saving guest players: ', error);
        return { success: false, error: 'Misafir oyuncular kaydedilirken bir hata oluştu.' };
    }
}
