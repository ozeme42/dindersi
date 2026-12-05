'use client';

import { auth } from '@/lib/firebase';
import { convertPdfFirstPageToImageFile } from '@/lib/pdf-page-renderer';

const MAX_VERCEL_SAFE_BYTES = 3.2 * 1024 * 1024; // 3.2 MB (Vercel 4.5 MB limiti altı)
const MAX_TARGET_DIMENSION = 2200;

export interface UploadKuranImageOptions {
    grade: number;
    pageId?: string | null;
    pageNumber?: number;
}

export interface UploadKuranImageResult {
    url: string;
    storagePath: string;
    convertedFromPdfPages?: number;
}

export function isFirebaseStorageUrl(src?: string | null): boolean {
    if (!src) return false;
    return (
        src.includes('firebasestorage.googleapis.com') ||
        src.includes('storage.googleapis.com')
    );
}

/**
 * Yapıştırılan pano olayından görsel dosyası çıkarır (Ctrl+V ekran görüntüsü desteği).
 */
export function extractImageFromClipboard(
    clipboardData: DataTransfer | null | undefined
): File | null {
    if (!clipboardData) return null;
    const items = clipboardData.items;
    if (items && items.length > 0) {
        for (let i = 0; i < items.length; i++) {
            const item = items[i];
            if (item.kind === 'file' && item.type.startsWith('image/')) {
                const file = item.getAsFile();
                if (file) return file;
            }
        }
    }
    if (clipboardData.files && clipboardData.files.length > 0) {
        const first = clipboardData.files[0];
        if (first.type.startsWith('image/')) return first;
    }
    return null;
}

/**
 * 3.2 MB üzerindeki yüksek çözünürlüklü fotoğraf/taramaları akıllı tahta kalitesini
 * koruyarak (maks 2200px) Vercel gövde limitinin altına küçültür.
 */
async function prepareImageForUpload(file: File): Promise<File> {
    if (file.size <= MAX_VERCEL_SAFE_BYTES || file.type === 'image/gif') {
        return file;
    }

    if (typeof window === 'undefined' || typeof document === 'undefined') {
        return file;
    }

    const bitmapUrl = URL.createObjectURL(file);
    try {
        const img = await new Promise<HTMLImageElement>((resolve, reject) => {
            const el = new Image();
            el.onload = () => resolve(el);
            el.onerror = () => reject(new Error('Görsel okunamadı.'));
            el.src = bitmapUrl;
        });

        let targetW = img.naturalWidth || img.width;
        let targetH = img.naturalHeight || img.height;
        const maxSide = Math.max(targetW, targetH);
        if (maxSide > MAX_TARGET_DIMENSION) {
            const ratio = MAX_TARGET_DIMENSION / maxSide;
            targetW = Math.round(targetW * ratio);
            targetH = Math.round(targetH * ratio);
        }

        const canvas = document.createElement('canvas');
        canvas.width = targetW;
        canvas.height = targetH;
        const ctx = canvas.getContext('2d');
        if (!ctx) return file;

        ctx.fillStyle = '#ffffff';
        ctx.fillRect(0, 0, targetW, targetH);
        ctx.drawImage(img, 0, 0, targetW, targetH);

        for (const quality of [0.9, 0.82, 0.72]) {
            const blob = await new Promise<Blob | null>((resolve) =>
                canvas.toBlob(resolve, 'image/jpeg', quality)
            );
            if (blob && (blob.size <= MAX_VERCEL_SAFE_BYTES || quality === 0.72)) {
                const baseName = (file.name || 'sayfa').replace(/\.[^.]+$/, '');
                return new File([blob], `${baseName}.jpg`, { type: 'image/jpeg' });
            }
        }
        return file;
    } catch {
        return file;
    } finally {
        URL.revokeObjectURL(bitmapUrl);
    }
}

/**
 * Kur'an okuma sayfası görselini (veya tek sayfalık PDF'i) Firebase Storage'a yükler
 * ve kalıcı indirme URL'ini döner.
 */
export async function uploadKuranPageImage(
    rawFile: File,
    options: UploadKuranImageOptions
): Promise<UploadKuranImageResult> {
    if (!rawFile) {
        throw new Error('Lütfen geçerli bir görsel (JPG, PNG, WebP) veya PDF dosyası seçin.');
    }

    const isPdf = rawFile.type === 'application/pdf' || rawFile.name.toLowerCase().endsWith('.pdf');
    let sourceFile = rawFile;
    let convertedFromPdfPages: number | undefined;

    if (isPdf) {
        const converted = await convertPdfFirstPageToImageFile(rawFile);
        sourceFile = converted.imageFile;
        convertedFromPdfPages = converted.totalPages;
    } else if (!rawFile.type.startsWith('image/')) {
        throw new Error('Lütfen geçerli bir görsel (JPG, PNG, WebP) veya PDF dosyası seçin.');
    }

    const preparedFile = await prepareImageForUpload(sourceFile);
    const formData = new FormData();
    formData.append('file', preparedFile);
    formData.append('grade', String(options.grade || 5));
    if (options.pageId) formData.append('pageId', options.pageId);
    if (options.pageNumber) formData.append('pageNumber', String(options.pageNumber));

    const headers: Record<string, string> = {};
    try {
        const idToken = await auth.currentUser?.getIdToken();
        if (idToken) {
            headers['Authorization'] = `Bearer ${idToken}`;
        }
    } catch {
        // Oturum çereziyle devam et
    }

    const res = await fetch('/api/upload-kuran-image', {
        method: 'POST',
        headers,
        body: formData,
    });

    let payload: any = null;
    try {
        payload = await res.json();
    } catch {
        throw new Error(
            res.status === 413
                ? 'Görsel boyutu sunucu sınırını aşıyor. Daha küçük bir dosya deneyin.'
                : `Sunucu hatası (HTTP ${res.status}).`
        );
    }

    if (!res.ok || !payload?.success || !payload?.url) {
        throw new Error(payload?.error || 'Görsel Firebase Storage\'a yüklenemedi.');
    }

    return {
        url: payload.url,
        storagePath: payload.storagePath || '',
        convertedFromPdfPages,
    };
}
