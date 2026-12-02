'use server';

import { getAdminDb } from "@/lib/firebase-admin";
import { FieldValue } from "firebase-admin/firestore";
import { requireTeacher, serializeFirestoreData } from "@/lib/server-auth";
import type { VideoAsset } from "@/lib/types";

export async function getVideos(_teacherId?: string): Promise<{ success: boolean; data?: VideoAsset[]; error?: string }> {
    try {
        const caller = await requireTeacher();
        const adminDb = getAdminDb();
        let q: FirebaseFirestore.Query = adminDb.collection('videoLibrary');
        if (caller.role !== 'superadmin') {
            q = q.where('teacherId', '==', caller.uid);
        }
        const snapshot = await q.get();
        const videos = snapshot.docs
            .map(doc => ({ id: doc.id, ...serializeFirestoreData(doc.data()) } as VideoAsset))
            .sort((a, b) => {
                const ta = a.createdAt ? new Date(a.createdAt as any).getTime() : 0;
                const tb = b.createdAt ? new Date(b.createdAt as any).getTime() : 0;
                return tb - ta;
            });
        return { success: true, data: videos };
    } catch (e: any) {
        return { success: false, error: e?.message || 'Videolar alınamadı.' };
    }
}

export async function addOrUpdateVideo(video: Partial<VideoAsset>): Promise<{ success: boolean; id?: string; error?: string }> {
    try {
        const caller = await requireTeacher();
        const adminDb = getAdminDb();
        if (video.id) {
            const { id, ...dataToUpdate } = video;
            const ref = adminDb.collection('videoLibrary').doc(id);
            const snap = await ref.get();
            if (!snap.exists) return { success: false, error: 'Video bulunamadı.' };
            if (caller.role !== 'superadmin' && snap.data()?.teacherId !== caller.uid) {
                return { success: false, error: 'Bu videoyu güncelleme yetkiniz yok.' };
            }
            await ref.update(dataToUpdate);
            return { success: true, id };
        } else {
            const docRef = await adminDb.collection('videoLibrary').add({
                ...video,
                teacherId: caller.uid,
                createdAt: FieldValue.serverTimestamp(),
            });
            return { success: true, id: docRef.id };
        }
    } catch (e: any) {
        return { success: false, error: e?.message || 'Video kaydedilemedi.' };
    }
}

export async function deleteVideo(videoId: string): Promise<{ success: boolean; error?: string }> {
    try {
        const caller = await requireTeacher();
        const adminDb = getAdminDb();
        const ref = adminDb.collection('videoLibrary').doc(videoId);
        const snap = await ref.get();
        if (!snap.exists) return { success: false, error: 'Video bulunamadı.' };
        if (caller.role !== 'superadmin' && snap.data()?.teacherId !== caller.uid) {
            return { success: false, error: 'Bu videoyu silme yetkiniz yok.' };
        }
        await ref.delete();
        return { success: true };
    } catch (e: any) {
        return { success: false, error: e?.message || 'Video silinemedi.' };
    }
}