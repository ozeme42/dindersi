'use client';

import { loadPdf } from '@/lib/pdf-text-extractor';

export interface LoadedPdfDocument {
    pdfDoc: any;
    numPages: number;
    title: string;
}

/**
 * PDF dosyasını istemci tarafında yükler (pdfjs-dist).
 */
export async function loadPdfForImages(file: File): Promise<LoadedPdfDocument> {
    return loadPdf(file);
}

/**
 * Önizleme ızgarası için küçük PDF sayfa küçük resmi üretir.
 */
export async function renderPdfThumbnailDataUrl(
    pdfDoc: any,
    pageNum: number,
    targetWidth = 240
): Promise<string> {
    const page = await pdfDoc.getPage(pageNum);
    const baseViewport = page.getViewport({ scale: 1 });
    const scale = Math.max(0.2, Math.min(1.0, targetWidth / (baseViewport.width || 600)));
    const viewport = page.getViewport({ scale });

    const canvas = document.createElement('canvas');
    canvas.width = Math.max(1, Math.floor(viewport.width));
    canvas.height = Math.max(1, Math.floor(viewport.height));

    const ctx = canvas.getContext('2d');
    if (!ctx) throw new Error('Canvas bağlamı oluşturulamadı.');

    ctx.fillStyle = '#ffffff';
    ctx.fillRect(0, 0, canvas.width, canvas.height);

    await page.render({ canvasContext: ctx, viewport }).promise;
    return canvas.toDataURL('image/jpeg', 0.8);
}

/**
 * Seçili PDF sayfasını akıllı tahtaya uygun yüksek çözünürlüklü JPEG görsel dosyasına dönüştürür.
 */
export async function renderPdfPageToImageFile(
    pdfDoc: any,
    pageNum: number,
    options?: {
        targetHeight?: number;
        quality?: number;
        fileNamePrefix?: string;
    }
): Promise<File> {
    const page = await pdfDoc.getPage(pageNum);
    const baseViewport = page.getViewport({ scale: 1 });
    const targetHeight = options?.targetHeight ?? 2000;
    const rawScale = targetHeight / (baseViewport.height || 1000);
    const scale = Math.max(1.5, Math.min(3.0, rawScale));
    const viewport = page.getViewport({ scale });

    const canvas = document.createElement('canvas');
    canvas.width = Math.max(1, Math.floor(viewport.width));
    canvas.height = Math.max(1, Math.floor(viewport.height));

    const ctx = canvas.getContext('2d');
    if (!ctx) throw new Error('Canvas bağlamı oluşturulamadı.');

    ctx.fillStyle = '#ffffff';
    ctx.fillRect(0, 0, canvas.width, canvas.height);

    await page.render({ canvasContext: ctx, viewport }).promise;

    const quality = options?.quality ?? 0.9;
    const blob = await new Promise<Blob | null>((resolve) =>
        canvas.toBlob(resolve, 'image/jpeg', quality)
    );
    if (!blob) {
        throw new Error(`Sayfa ${pageNum} görsele dönüştürülemedi.`);
    }

    const prefix = (options?.fileNamePrefix || 'kuran-kitap').replace(/[^a-zA-Z0-9_-]/g, '_');
    return new File([blob], `${prefix}_sayfa-${pageNum}.jpg`, { type: 'image/jpeg' });
}

/**
 * İlk PDF sayfasını hızlıca görsel dosyasına dönüştürür (tek sayfa yükleme alanları için).
 */
export async function convertPdfFirstPageToImageFile(file: File): Promise<{
    imageFile: File;
    totalPages: number;
}> {
    const loaded = await loadPdfForImages(file);
    const baseName = file.name.replace(/\.pdf$/i, '');
    const imageFile = await renderPdfPageToImageFile(loaded.pdfDoc, 1, {
        fileNamePrefix: baseName,
    });
    return {
        imageFile,
        totalPages: loaded.numPages,
    };
}
