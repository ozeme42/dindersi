'use server';

import { getAdminDb } from "@/lib/firebase-admin";
import { FieldValue } from "firebase-admin/firestore";
import { commitBatchInChunks, requireTeacher, serializeFirestoreData } from "@/lib/server-auth";
import type { ImageAsset, Folder } from "@/lib/types";

const cleanDataForFirestore = (data: any) => {
    const cleaned: any = {};
    Object.keys(data).forEach(key => {
        cleaned[key] = data[key] === undefined ? null : data[key];
    });
    return cleaned;
};

export async function saveImageRecord(data: Partial<ImageAsset>, teacherId?: string): Promise<{ success: boolean; error?: string; }> {
    if (!data.title || !data.url) {
        return { success: false, error: 'Eksik görsel bilgileri.' };
    }

    try {
        const caller = await requireTeacher();
        const effectiveTeacherId = caller.role === 'superadmin' ? (teacherId || caller.uid) : caller.uid;
        const adminDb = getAdminDb();

        const dataToSave = cleanDataForFirestore({
            title: data.title,
            url: data.url,
            storagePath: data.storagePath || null,
            teacherId: effectiveTeacherId,
            folderId: data.folderId || null,
            folderName: data.folderName || null,
        });

        if (data.id) {
            const docRef = adminDb.collection('imageLibrary').doc(data.id);
            const snap = await docRef.get();
            if (!snap.exists) return { success: false, error: 'Görsel bulunamadı.' };
            if (caller.role !== 'superadmin' && snap.data()?.teacherId !== caller.uid) {
                return { success: false, error: 'Bu görseli güncelleme yetkiniz yok.' };
            }
            await docRef.update(dataToSave);
        } else {
            await adminDb.collection('imageLibrary').add({
                ...dataToSave,
                createdAt: FieldValue.serverTimestamp()
            });
        }
        
        return { success: true };

    } catch (e: any) {
        console.error("saveImageRecord error:", e);
        return { success: false, error: e?.message || 'Veritabanı hatası oluştu.' };
    }
}

export async function saveBulkImageRecords(
    urls: { title: string; url: string }[],
    teacherId: string,
    folderId: string | null,
    folderName: string | null
): Promise<{ success: boolean; count?: number; error?: string }> {
    if (urls.length === 0) return { success: true, count: 0 };

    try {
        const caller = await requireTeacher();
        const effectiveTeacherId = caller.role === 'superadmin' ? (teacherId || caller.uid) : caller.uid;
        const adminDb = getAdminDb();
        const imageLibraryCollection = adminDb.collection('imageLibrary');
        
        await commitBatchInChunks(adminDb, urls, (batch, item) => {
            batch.set(imageLibraryCollection.doc(), {
                title: item.title,
                url: item.url,
                storagePath: null,
                teacherId: effectiveTeacherId,
                folderId: folderId || null,
                folderName: folderName || null,
                createdAt: FieldValue.serverTimestamp()
            });
        });

        return { success: true, count: urls.length };

    } catch (e: any) {
        console.error("Bulk Save Error:", e);
        return { success: false, error: e?.message || "Toplu görsel kaydı sırasında bir hata oluştu." };
    }
}


export async function getImagesAndFolders(teacherId?: string): Promise<{ success: boolean; images?: ImageAsset[]; folders?: Folder[]; error?: string }> {
    try {
        const caller = await requireTeacher();
        const effectiveTeacherId = caller.role === 'superadmin' && teacherId ? teacherId : caller.uid;
        const adminDb = getAdminDb();

        const [imageSnapshot, folderSnapshot] = await Promise.all([
            adminDb.collection('imageLibrary').where('teacherId', '==', effectiveTeacherId).get(),
            adminDb.collection('imageFolders').where('teacherId', '==', effectiveTeacherId).get(),
        ]);

        const images = imageSnapshot.docs
            .map(doc => ({ id: doc.id, ...serializeFirestoreData(doc.data()) } as ImageAsset))
            .sort((a, b) => {
                const ta = a.createdAt ? new Date(a.createdAt as any).getTime() : 0;
                const tb = b.createdAt ? new Date(b.createdAt as any).getTime() : 0;
                return tb - ta;
            });

        const folders = folderSnapshot.docs
            .map(doc => ({ id: doc.id, ...serializeFirestoreData(doc.data()) } as Folder))
            .sort((a, b) => (a.name || '').localeCompare(b.name || '', 'tr'));
        
        return { 
            success: true, 
            images, 
            folders, 
        };

    } catch (e: any) {
        console.error("getImagesAndFolders error:", e);
        return { success: false, error: e?.message || 'Arşiv içeriği alınamadı.' };
    }
}

export async function createFolder(name: string, teacherId?: string): Promise<{ success: boolean, error?: string }> {
    if (!name.trim()) return { success: false, error: "Klasör adı boş olamaz."};
    try {
        const caller = await requireTeacher();
        const effectiveTeacherId = caller.role === 'superadmin' ? (teacherId || caller.uid) : caller.uid;
        await getAdminDb().collection('imageFolders').add({
            name: name.trim(),
            teacherId: effectiveTeacherId,
            createdAt: FieldValue.serverTimestamp()
        });
        return { success: true };
    } catch (e: any) {
         console.error("Folder Create Error:", e);
         return { success: false, error: e?.message || "Klasör oluşturulamadı." };
    }
}

export async function moveImageToFolder(imageId: string, folderId: string | null, folderName: string | null): Promise<{ success: boolean; error?: string }> {
    if (!imageId) return { success: false, error: 'Görsel ID\'si eksik.'};
    try {
        const caller = await requireTeacher();
        const adminDb = getAdminDb();
        const ref = adminDb.collection('imageLibrary').doc(imageId);
        const snap = await ref.get();
        if (!snap.exists) return { success: false, error: 'Görsel bulunamadı.' };
        if (caller.role !== 'superadmin' && snap.data()?.teacherId !== caller.uid) {
            return { success: false, error: 'Bu görseli taşıma yetkiniz yok.' };
        }
        await ref.update({
            folderId: folderId || null,
            folderName: folderName || null
        });
        return { success: true };
    } catch (e: any) {
        console.error("Move Image Error:", e);
        return { success: false, error: e?.message || "Görsel taşınamadı." };
    }
}

export async function deleteFolder(folderId: string): Promise<{ success: boolean; error?: string }> {
    if (!folderId) return { success: false, error: "Klasör ID'si eksik."};
    try {
        const caller = await requireTeacher();
        const adminDb = getAdminDb();
        const folderRef = adminDb.collection('imageFolders').doc(folderId);
        const folderSnap = await folderRef.get();
        if (!folderSnap.exists) return { success: false, error: 'Klasör bulunamadı.' };
        if (caller.role !== 'superadmin' && folderSnap.data()?.teacherId !== caller.uid) {
            return { success: false, error: 'Bu klasörü silme yetkiniz yok.' };
        }

        const imagesSnapshot = await adminDb.collection('imageLibrary').where('folderId', '==', folderId).get();
        await commitBatchInChunks(adminDb, imagesSnapshot.docs, (batch, imageDoc) => {
            batch.update(imageDoc.ref, { folderId: null, folderName: null });
        });
        await folderRef.delete();
        return { success: true };
    } catch (e: any) {
        console.error("Delete Folder Error:", e);
        return { success: false, error: e?.message || "Klasör silinirken bir hata oluştu." };
    }
}

export async function deleteImage(imageId: string): Promise<{ success: boolean; error?: string }> {
    try {
        const caller = await requireTeacher();
        const adminDb = getAdminDb();
        const imageRef = adminDb.collection('imageLibrary').doc(imageId);
        const imageSnap = await imageRef.get();
        
        if (!imageSnap.exists) return { success: false, error: "Görsel bulunamadı." };
        if (caller.role !== 'superadmin' && imageSnap.data()?.teacherId !== caller.uid) {
            return { success: false, error: 'Bu görseli silme yetkiniz yok.' };
        }
        
        await imageRef.delete();
        return { success: true };
    } catch (e: any) {
        console.error("Error deleting image:", e);
        return { success: false, error: e?.message || 'Görsel veritabanından silinemedi.' };
    }
}