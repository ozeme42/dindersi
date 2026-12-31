'use server';

import { getAdminDb } from '@/lib/firebase-admin';
import { FieldValue } from 'firebase-admin/firestore';
import { requireTeacher, commitBatchInChunks } from '@/lib/server-auth';
import { ensureContainerCurriculumFresh, readCurriculumManifestCached } from '@/lib/live-curriculum-sync';

type ScoreUpdate = {
    userId: string;
    points: number;
    gameType: 'smartboard_bireysel' | 'smartboard_takim' | 'smartboard_duello' | 'smartboard_kavram_yarismasi';
    context?: string;
};

export async function updateMultipleStudentScores(scoreUpdates: ScoreUpdate[]): Promise<{ success: boolean; error?: string }> {
    if (process.env.NEXT_PUBLIC_STATIC_BUILD === 'true' || !scoreUpdates || scoreUpdates.length === 0) {
        return { success: true };
    }

    try {
        await requireTeacher();
        const db = getAdminDb();
        if (!db) return { success: true };

        const validUpdates = scoreUpdates.filter((u) => Boolean(u.userId));
        if (validUpdates.length === 0) return { success: true };

        const scoreEventsRef = db.collection('scoreEvents');
        await commitBatchInChunks(db, validUpdates, (batch, update) => {
            const newEventRef = scoreEventsRef.doc();
            batch.set(newEventRef, {
                userId: update.userId,
                points: Number(update.points) || 0,
                timestamp: FieldValue.serverTimestamp(),
                gameType: update.gameType,
                context: update.context || 'Akıllı Tahta Yarışması',
            });
        });

        return { success: true };
    } catch (error) {
        console.error('Error updating multiple scores:', error);
        return {
            success: false,
            error: error instanceof Error ? error.message : 'Skorlar güncellenirken bir hata oluştu.',
        };
    }
}
