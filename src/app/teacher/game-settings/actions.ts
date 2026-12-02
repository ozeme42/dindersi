'use server';

import { DEFAULT_GAME_SETTINGS } from '@/lib/game-config';
import { getAdminDb } from '@/lib/firebase-admin';
import { requireTeacher } from '@/lib/server-auth';

const isObject = (item: unknown): item is Record<string, any> => {
    return Boolean(item && typeof item === 'object' && !Array.isArray(item));
};

const mergeDeep = (target: any, source: any): any => {
    const output = { ...target };

    if (isObject(target) && isObject(source)) {
        Object.keys(source).forEach((key) => {
            if (isObject(source[key])) {
                if (!(key in target)) {
                    Object.assign(output, { [key]: source[key] });
                } else {
                    output[key] = mergeDeep(target[key], source[key]);
                }
            } else {
                Object.assign(output, { [key]: source[key] });
            }
        });
    }
    return output;
};

export async function getGameSettings() {
    try {
        const adminDb = getAdminDb();
        const settingsRef = adminDb.collection('settings').doc('game_config');
        const docSnap = await settingsRef.get();
        if (docSnap.exists) {
            const dbSettings = docSnap.data();
            return mergeDeep(DEFAULT_GAME_SETTINGS, dbSettings);
        }
        await settingsRef.set(DEFAULT_GAME_SETTINGS);
        return DEFAULT_GAME_SETTINGS;
    } catch (error) {
        console.error('Error getting game settings, returning default:', error);
        return DEFAULT_GAME_SETTINGS;
    }
}

export async function saveGameSettings(newSettings: unknown) {
    try {
        await requireTeacher();
        if (!isObject(newSettings)) {
            return { success: false, error: 'Geçersiz ayar formatı.' };
        }
        const adminDb = getAdminDb();
        const sanitized = mergeDeep(DEFAULT_GAME_SETTINGS, newSettings);
        await adminDb.collection('settings').doc('game_config').set(sanitized);
        return { success: true };
    } catch (error) {
        console.error('Error saving game settings:', error);
        return {
            success: false,
            error: error instanceof Error ? error.message : 'Ayarlar kaydedilirken bir hata oluştu.',
        };
    }
}
