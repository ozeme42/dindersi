'use server';

import { getAdminDb } from "@/lib/firebase-admin";
import { unstable_noStore as noStore } from 'next/cache';
import { Timestamp } from "firebase-admin/firestore";

type ArchivedSeason = {
    id: string;
    seasonName: string;
    createdAt: string;
    leaderboard: {
        uid: string;
        displayName: string;
        class: string;
        score: number;
        avatar?: string;
        [key: string]: any;
    }[];
};

const serialize = (data: any): any => {
    if (data === null || data === undefined) return data;
    if (typeof data !== 'object') return data;
    if (Array.isArray(data)) return data.map(serialize);
    if (data instanceof Date) return data.toISOString();
    if (data instanceof Timestamp || typeof data.toDate === 'function') {
        try {
            return data.toDate().toISOString();
        } catch {
            return null;
        }
    }
    if ('_seconds' in data && typeof data._seconds === 'number') {
        return new Date(data._seconds * 1000).toISOString();
    }

    const plainObj: Record<string, any> = {};
    for (const key of Object.keys(data)) {
        plainObj[key] = serialize(data[key]);
    }
    return plainObj;
};

export async function getArchivedSeasons(): Promise<ArchivedSeason[]> {
    noStore();
    const db = getAdminDb();
    try {
        const seasonsSnap = await db.collection('archivedSeasons').orderBy('createdAt', 'desc').get();
        if (seasonsSnap.empty) {
            return [];
        }

        return seasonsSnap.docs.map(doc => {
            const data = doc.data();
            return serialize({
                id: doc.id,
                seasonName: data.seasonName || 'Arşivlenmiş Sezon',
                createdAt: data.createdAt || '',
                leaderboard: Array.isArray(data.leaderboard) ? data.leaderboard : [],
            }) as ArchivedSeason;
        });
    } catch (error) {
        console.error("Error fetching archived seasons:", error);
        return [];
    }
}
