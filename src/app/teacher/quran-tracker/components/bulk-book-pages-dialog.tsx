'use client';

import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
    ArrowDown,
    ArrowUp,
    Check,
    CheckSquare,
    FileText,
    Image as ImageIcon,
    Layers,
    Loader2,
    Sparkles,
    Square,
    Trash2,
    UploadCloud
} from 'lucide-react';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import {
    Dialog,
    DialogContent,
    DialogDescription,
    DialogFooter,
    DialogHeader,
    DialogTitle
} from '@/components/ui/dialog';
import { Input } from '@/components/ui/input';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select';
import { useToast } from '@/hooks/use-toast';
import type { KuranBookPage } from '@/lib/kuran-ders-kitabi-data';
import {
    loadPdfForImages,
    renderPdfPageToImageFile,
    renderPdfThumbnailDataUrl
} from '@/lib/pdf-page-renderer';
import { uploadKuranPageImage } from '@/lib/upload-kuran-image';
import { cn } from '@/lib/utils';
import { saveCustomQuranBookPages } from '../actions';

interface QueuedImageItem {
    id: string;
    file: File;
    previewUrl: string;
}

export interface BulkBookPagesDialogProps {
    open: boolean;
    onOpenChange: (open: boolean) => void;
    ambianceTheme: 'dark' | 'light';
    defaultGrade: number;
    existingPages: KuranBookPage[];
    onSaved: (updatedPages: KuranBookPage[]) => void;
}

function parsePageRangeInput(raw: string, maxPages: number): number[] {
    const selected = new Set<number>();
    const parts = raw
        .split(/[,;\s]+/)
        .map((p) => p.trim())
        .filter(Boolean);

    for (const part of parts) {
        const dashMatch = part.match(/^(\d+)-(\d+)$/);
        if (dashMatch) {
            let start = parseInt(dashMatch[1], 10);
            let end = parseInt(dashMatch[2], 10);
            if (start > end) [start, end] = [end, start];
            for (let p = Math.max(1, start); p <= Math.min(maxPages, end); p++) {
                selected.add(p);
            }
        } else if (/^\d+$/.test(part)) {
            const p = parseInt(part, 10);
            if (p >= 1 && p <= maxPages) selected.add(p);
        }
    }

    return Array.from(selected).sort((a, b) => a - b);
}

/**
 * Dialog for bulk-uploading multiple textbook images or extracting pages from a PDF
 * directly into Firebase Storage and Firestore.
 */
export function BulkBookPagesDialog({
    open,
    onOpenChange,
    ambianceTheme,
    defaultGrade,
    existingPages,
    onSaved
}: BulkBookPagesDialogProps) {
    const isDark = ambianceTheme === 'dark';
    const { toast } = useToast();
    const fileInputRef = useRef<HTMLInputElement>(null);

    const [grade, setGrade] = useState<5 | 6 | 7 | 8>((defaultGrade as 5 | 6 | 7 | 8) || 5);
    const [startPageNumber, setStartPageNumber] = useState<number>(1);
    const [sectionTitle, setSectionTitle] = useState<string>('');
    const [updateExistingByNumber, setUpdateExistingByNumber] = useState<boolean>(true);
    const [isDragging, setIsDragging] = useState<boolean>(false);

    // Source mode: either multiple image files OR a loaded PDF document
    const [sourceType, setSourceType] = useState<'none' | 'images' | 'pdf'>('none');
    const [queuedImages, setQueuedImages] = useState<QueuedImageItem[]>([]);

    // PDF state
    const [pdfFileName, setPdfFileName] = useState<string>('');
    const [pdfDoc, setPdfDoc] = useState<any>(null);
    const [pdfNumPages, setPdfNumPages] = useState<number>(0);
    const [selectedPdfPages, setSelectedPdfPages] = useState<number[]>([]);
    const [pdfRangeText, setPdfRangeText] = useState<string>('');
    const [pdfThumbnails, setPdfThumbnails] = useState<Record<number, string>>({});
    const [visibleThumbLimit, setVisibleThumbLimit] = useState<number>(20);
    const [isLoadingPdf, setIsLoadingPdf] = useState<boolean>(false);

    // Upload progress
    const [isUploading, setIsUploading] = useState<boolean>(false);
    const [uploadStatus, setUploadStatus] = useState<{ current: number; total: number; label: string }>({
        current: 0,
        total: 0,
        label: ''
    });

    const resetState = useCallback(() => {
        setQueuedImages((prev) => {
            prev.forEach((item) => URL.revokeObjectURL(item.previewUrl));
            return [];
        });
        setSourceType('none');
        setPdfFileName('');
        setPdfDoc(null);
        setPdfNumPages(0);
        setSelectedPdfPages([]);
        setPdfRangeText('');
        setPdfThumbnails({});
        setVisibleThumbLimit(20);
        setIsLoadingPdf(false);
        setIsUploading(false);
        setUploadStatus({ current: 0, total: 0, label: '' });
    }, []);

    useEffect(() => {
        if (!open) return;
        const g = ([5, 6, 7, 8].includes(defaultGrade) ? defaultGrade : 5) as 5 | 6 | 7 | 8;
        setGrade(g);
        const existingForGrade = existingPages.filter((p) => p.grade === g);
        const firstWithoutFirebase = existingForGrade
            .slice()
            .sort((a, b) => a.pageNumber - b.pageNumber)
            .find((p) => !p.imageSrc?.includes('firebasestorage.googleapis.com'));
        const nextNum = firstWithoutFirebase
            ? firstWithoutFirebase.pageNumber
            : existingForGrade.length > 0
                ? Math.max(...existingForGrade.map((p) => p.pageNumber)) + 1
                : 1;
        setStartPageNumber(nextNum);
        setSectionTitle('');
    }, [open, defaultGrade, existingPages]);

    // Render thumbnails lazily for visible range + selected pages
    useEffect(() => {
        if (sourceType !== 'pdf' || !pdfDoc || pdfNumPages <= 0) return;

        let cancelled = false;
        const targets = new Set<number>();
        for (let p = 1; p <= Math.min(pdfNumPages, visibleThumbLimit); p++) {
            targets.add(p);
        }
        selectedPdfPages.slice(0, 24).forEach((p) => targets.add(p));

        const toRender = Array.from(targets).filter((p) => !pdfThumbnails[p]);
        if (toRender.length === 0) return;

        (async () => {
            for (const pageNum of toRender) {
                if (cancelled) break;
                try {
                    const dataUrl = await renderPdfThumbnailDataUrl(pdfDoc, pageNum, 220);
                    if (!cancelled) {
                        setPdfThumbnails((prev) => (prev[pageNum] ? prev : { ...prev, [pageNum]: dataUrl }));
                    }
                } catch {
                    // Skip broken thumbnail
                }
            }
        })();

        return () => {
            cancelled = true;
        };
    }, [sourceType, pdfDoc, pdfNumPages, visibleThumbLimit, selectedPdfPages, pdfThumbnails]);

    const handleFilesSelected = async (fileList: FileList | File[]) => {
        const files = Array.from(fileList || []);
        if (files.length === 0) return;

        const pdfFile = files.find((f) => f.type === 'application/pdf' || f.name.toLowerCase().endsWith('.pdf'));
        const imageFiles = files
            .filter((f) => f.type.startsWith('image/'))
            .sort((a, b) => a.name.localeCompare(b.name, 'tr', { numeric: true, sensitivity: 'base' }));

        if (pdfFile) {
            setIsLoadingPdf(true);
            setQueuedImages((prev) => {
                prev.forEach((item) => URL.revokeObjectURL(item.previewUrl));
                return [];
            });
            try {
                const loaded = await loadPdfForImages(pdfFile);
                const initialLimit = loaded.numPages <= 12 ? loaded.numPages : 5;
                const initialSelected = Array.from({ length: initialLimit }, (_, i) => i + 1);
                setPdfDoc(loaded.pdfDoc);
                setPdfNumPages(loaded.numPages);
                setPdfFileName(pdfFile.name);
                setSelectedPdfPages(initialSelected);
                setPdfRangeText(initialLimit > 1 ? `1-${initialLimit}` : '1');
                setPdfThumbnails({});
                setVisibleThumbLimit(Math.min(loaded.numPages, 20));
                setSourceType('pdf');
                if (!sectionTitle.trim()) {
                    setSectionTitle(pdfFile.name.replace(/\.pdf$/i, '').replace(/[_-]+/g, ' ').trim());
                }
            } catch (err: any) {
                toast({
                    title: 'PDF Açılamadı',
                    description: err?.message || 'PDF dosyası okunurken bir hata oluştu.',
                    variant: 'destructive'
                });
            } finally {
                setIsLoadingPdf(false);
            }
            return;
        }

        if (imageFiles.length > 0) {
            const newItems: QueuedImageItem[] = imageFiles.map((file, idx) => ({
                id: `${Date.now()}-${idx}-${file.name}`,
                file,
                previewUrl: URL.createObjectURL(file)
            }));
            setPdfDoc(null);
            setPdfNumPages(0);
            setSelectedPdfPages([]);
            setSourceType('images');
            setQueuedImages((prev) => [...prev, ...newItems]);
        } else {
            toast({
                title: 'Desteklenmeyen Dosya',
                description: 'Lütfen görsel dosyaları (JPG, PNG, WebP) veya bir PDF dosyası seçin.',
                variant: 'destructive'
            });
        }
    };

    const togglePdfPage = (pageNum: number) => {
        setSelectedPdfPages((prev) => {
            const exists = prev.includes(pageNum);
            const next = exists ? prev.filter((p) => p !== pageNum) : [...prev, pageNum].sort((a, b) => a - b);
            return next;
        });
    };

    const applyPdfRange = () => {
        const parsed = parsePageRangeInput(pdfRangeText, pdfNumPages);
        if (parsed.length === 0) {
            toast({
                title: 'Geçersiz Aralık',
                description: `1 ile ${pdfNumPages} arasında bir aralık girin (ör. 1-5 veya 3,4,7).`,
                variant: 'destructive'
            });
            return;
        }
        setSelectedPdfPages(parsed);
        const maxSelected = parsed[parsed.length - 1];
        if (maxSelected > visibleThumbLimit) {
            setVisibleThumbLimit(Math.min(pdfNumPages, maxSelected + 4));
        }
    };

    const moveQueuedImage = (index: number, direction: -1 | 1) => {
        setQueuedImages((prev) => {
            const targetIdx = index + direction;
            if (targetIdx < 0 || targetIdx >= prev.length) return prev;
            const copy = [...prev];
            [copy[index], copy[targetIdx]] = [copy[targetIdx], copy[index]];
            return copy;
        });
    };

    const removeQueuedImage = (index: number) => {
        setQueuedImages((prev) => {
            const copy = [...prev];
            const [removed] = copy.splice(index, 1);
            if (removed) URL.revokeObjectURL(removed.previewUrl);
            if (copy.length === 0) setSourceType('none');
            return copy;
        });
    };

    const totalItemsCount = useMemo(() => {
        if (sourceType === 'images') return queuedImages.length;
        if (sourceType === 'pdf') return selectedPdfPages.length;
        return 0;
    }, [sourceType, queuedImages.length, selectedPdfPages.length]);

    const handleStartBulkUpload = async () => {
        if (totalItemsCount === 0) return;

        setIsUploading(true);
        const baseStart = Math.max(1, Number(startPageNumber) || 1);
        const cleanSection = sectionTitle.trim();
        let nextPages = [...existingPages];

        try {
            if (sourceType === 'images') {
                for (let i = 0; i < queuedImages.length; i++) {
                    const item = queuedImages[i];
                    const targetPageNumber = baseStart + i;
                    setUploadStatus({
                        current: i + 1,
                        total: queuedImages.length,
                        label: `Sayfa ${targetPageNumber} (${item.file.name}) Firebase Storage'a yükleniyor...`
                    });

                    const existingMatchIdx = updateExistingByNumber
                        ? nextPages.findIndex((p) => p.grade === grade && p.pageNumber === targetPageNumber)
                        : -1;
                    const pageId =
                        existingMatchIdx >= 0
                            ? nextPages[existingMatchIdx].id
                            : `p${grade}-${targetPageNumber}-${Date.now().toString(36)}-${i}`;

                    const { url } = await uploadKuranPageImage(item.file, {
                        grade,
                        pageId,
                        pageNumber: targetPageNumber
                    });

                    if (existingMatchIdx >= 0) {
                        nextPages[existingMatchIdx] = {
                            ...nextPages[existingMatchIdx],
                            imageSrc: url,
                            ...(cleanSection ? { surahInfo: nextPages[existingMatchIdx].surahInfo || cleanSection } : {})
                        };
                    } else {
                        nextPages.push({
                            id: pageId,
                            grade,
                            pageNumber: targetPageNumber,
                            title: cleanSection
                                ? `${cleanSection} - Sayfa ${targetPageNumber}`
                                : `${grade}. Sınıf Okuma Sayfası ${targetPageNumber}`,
                            surahInfo: cleanSection || `${grade}. Sınıf MEB`,
                            description: `${grade}. Sınıf MEB Kur'an Ders Kitabı Sayfa ${targetPageNumber}`,
                            imageSrc: url
                        });
                    }
                }
            } else if (sourceType === 'pdf' && pdfDoc) {
                const basePrefix = pdfFileName.replace(/\.pdf$/i, '') || 'kuran-kitap';
                for (let i = 0; i < selectedPdfPages.length; i++) {
                    const pdfPageNum = selectedPdfPages[i];
                    const targetPageNumber = baseStart + i;
                    setUploadStatus({
                        current: i + 1,
                        total: selectedPdfPages.length,
                        label: `PDF Sayfa ${pdfPageNum} dönüştürülüp Firebase'e kaydediliyor (${i + 1}/${selectedPdfPages.length})...`
                    });

                    const imageFile = await renderPdfPageToImageFile(pdfDoc, pdfPageNum, {
                        fileNamePrefix: basePrefix
                    });

                    const existingMatchIdx = updateExistingByNumber
                        ? nextPages.findIndex((p) => p.grade === grade && p.pageNumber === targetPageNumber)
                        : -1;
                    const pageId =
                        existingMatchIdx >= 0
                            ? nextPages[existingMatchIdx].id
                            : `p${grade}-${targetPageNumber}-${Date.now().toString(36)}-${i}`;

                    const { url } = await uploadKuranPageImage(imageFile, {
                        grade,
                        pageId,
                        pageNumber: targetPageNumber
                    });

                    if (existingMatchIdx >= 0) {
                        nextPages[existingMatchIdx] = {
                            ...nextPages[existingMatchIdx],
                            imageSrc: url,
                            ...(cleanSection ? { surahInfo: nextPages[existingMatchIdx].surahInfo || cleanSection } : {})
                        };
                    } else {
                        nextPages.push({
                            id: pageId,
                            grade,
                            pageNumber: targetPageNumber,
                            title: cleanSection
                                ? `${cleanSection} - Sayfa ${targetPageNumber}`
                                : `${grade}. Sınıf Okuma Sayfası ${targetPageNumber}`,
                            surahInfo: cleanSection || `${grade}. Sınıf MEB`,
                            description: `${grade}. Sınıf MEB Kur'an Ders Kitabı Sayfa ${targetPageNumber}`,
                            imageSrc: url
                        });
                    }
                }
            }

            setUploadStatus({
                current: totalItemsCount,
                total: totalItemsCount,
                label: "Tüm sayfalar Firestore'a kaydediliyor..."
            });

            const saveRes = await saveCustomQuranBookPages(nextPages);
            if (!saveRes.success) {
                throw new Error(saveRes.error || 'Sayfalar Firestore veritabanına kaydedilemedi.');
            }

            onSaved(saveRes.pages || nextPages);
            toast({
                title: "Toplu Yükleme Tamamlandı!",
                description: `${totalItemsCount} sayfa görseli Firebase Storage ve Firestore'a kaydedildi.`
            });
            resetState();
            onOpenChange(false);
        } catch (err: any) {
            toast({
                title: 'Toplu Yükleme Hatası',
                description: err?.message || 'Sayfalar yüklenirken bir hata oluştu.',
                variant: 'destructive'
            });
        } finally {
            setIsUploading(false);
        }
    };

    const progressPercent =
        uploadStatus.total > 0 ? Math.round((uploadStatus.current / uploadStatus.total) * 100) : 0;

    return (
        <Dialog
            open={open}
            onOpenChange={(nextOpen) => {
                if (!nextOpen && !isUploading) {
                    resetState();
                    onOpenChange(false);
                }
            }}
        >
            <DialogContent
                className={cn(
                    'max-w-3xl max-h-[92vh] flex flex-col p-6 rounded-3xl border shadow-2xl overflow-hidden',
                    isDark ? 'bg-slate-950 border-white/15 text-white' : 'bg-white border-slate-200 text-slate-900'
                )}
            >
                <DialogHeader>
                    <DialogTitle className="text-xl font-black flex items-center gap-2">
                        <Layers className="w-5 h-5 text-purple-500" />
                        <span>Toplu Görsel &amp; PDF Sayfa Aktarımı</span>
                    </DialogTitle>
                    <DialogDescription className={cn('text-xs', isDark ? 'text-slate-400' : 'text-slate-600 font-medium')}>
                        4–5 sayfalık ders kitabı bölümlerini tek seferde görsel olarak seçin veya PDF&apos;ten sayfaları seçip canlı Firebase&apos;e kaydedin.
                    </DialogDescription>
                </DialogHeader>

                <div className="flex-1 min-h-0 overflow-y-auto custom-scrollbar space-y-4 py-2 pr-1 text-xs">
                    {/* Ayarlar Satırı: Sınıf, Başlangıç Sayfa No, Bölüm Adı */}
                    <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                        <div className="space-y-1.5">
                            <label className={cn('font-bold block', isDark ? 'text-slate-300' : 'text-slate-700')}>
                                Sınıf Seviyesi
                            </label>
                            <Select
                                value={grade.toString()}
                                onValueChange={(v) => setGrade(parseInt(v, 10) as 5 | 6 | 7 | 8)}
                                disabled={isUploading}
                            >
                                <SelectTrigger
                                    className={cn(
                                        'h-9 rounded-xl font-bold border',
                                        isDark ? 'bg-white/8 border-white/15 text-white' : 'bg-white border-slate-300 text-slate-900'
                                    )}
                                >
                                    <SelectValue />
                                </SelectTrigger>
                                <SelectContent
                                    className={
                                        isDark ? 'bg-slate-900 border-white/15 text-white' : 'bg-white border-slate-200 text-slate-900'
                                    }
                                >
                                    <SelectItem value="5">5. Sınıf</SelectItem>
                                    <SelectItem value="6">6. Sınıf</SelectItem>
                                    <SelectItem value="7">7. Sınıf</SelectItem>
                                    <SelectItem value="8">8. Sınıf</SelectItem>
                                </SelectContent>
                            </Select>
                        </div>

                        <div className="space-y-1.5">
                            <label className={cn('font-bold block', isDark ? 'text-slate-300' : 'text-slate-700')}>
                                Başlangıç Sayfa No
                            </label>
                            <Input
                                type="number"
                                min={1}
                                max={604}
                                value={startPageNumber}
                                onChange={(e) => setStartPageNumber(parseInt(e.target.value, 10) || 1)}
                                disabled={isUploading}
                                className={cn(
                                    'h-9 rounded-xl font-bold border',
                                    isDark ? 'bg-white/8 border-white/15 text-white' : 'bg-white border-slate-300 text-slate-900'
                                )}
                            />
                        </div>

                        <div className="space-y-1.5">
                            <label className={cn('font-bold block', isDark ? 'text-slate-300' : 'text-slate-700')}>
                                Bölüm / Sûre Başlığı (İsteğe Bağlı)
                            </label>
                            <Input
                                value={sectionTitle}
                                onChange={(e) => setSectionTitle(e.target.value)}
                                disabled={isUploading}
                                placeholder="örn: Bakara Sûresi / Amme Cüzü"
                                className={cn(
                                    'h-9 rounded-xl font-medium border',
                                    isDark ? 'bg-white/8 border-white/15 text-white' : 'bg-white border-slate-300 text-slate-900'
                                )}
                            />
                        </div>
                    </div>

                    {/* Eşleştirme Seçeneği */}
                    <label
                        className={cn(
                            'flex items-center gap-2.5 p-2.5 rounded-xl border cursor-pointer select-none',
                            isDark ? 'bg-white/5 border-white/10 text-slate-300' : 'bg-slate-50 border-slate-200 text-slate-700'
                        )}
                    >
                        <input
                            type="checkbox"
                            checked={updateExistingByNumber}
                            onChange={(e) => setUpdateExistingByNumber(e.target.checked)}
                            disabled={isUploading}
                            className="w-4 h-4 rounded accent-purple-600"
                        />
                        <span className="font-semibold">
                            Aynı sınıf ve sayfa numarası zaten varsa mevcut sayfanın görselini güncelle (yoksa yeni sayfa oluştur)
                        </span>
                    </label>

                    {/* Dosya Seçme / Sürükleme Alanı */}
                    <input
                        ref={fileInputRef}
                        type="file"
                        multiple
                        accept="image/png,image/jpeg,image/webp,image/gif,application/pdf,.pdf"
                        className="hidden"
                        onChange={(e) => {
                            if (e.target.files) handleFilesSelected(e.target.files);
                            if (fileInputRef.current) fileInputRef.current.value = '';
                        }}
                    />

                    <div
                        onDragOver={(e) => {
                            e.preventDefault();
                            setIsDragging(true);
                        }}
                        onDragLeave={() => setIsDragging(false)}
                        onDrop={(e) => {
                            e.preventDefault();
                            setIsDragging(false);
                            if (!isUploading && e.dataTransfer.files) {
                                handleFilesSelected(e.dataTransfer.files);
                            }
                        }}
                        onClick={() => !isUploading && !isLoadingPdf && fileInputRef.current?.click()}
                        className={cn(
                            'rounded-2xl border-2 border-dashed p-5 text-center transition-all cursor-pointer flex flex-col items-center justify-center gap-2',
                            isDragging
                                ? 'border-emerald-400 bg-emerald-500/10'
                                : isDark
                                    ? 'border-white/15 bg-white/5 hover:border-purple-400/50 hover:bg-white/8'
                                    : 'border-slate-300 bg-slate-50/70 hover:border-purple-400 hover:bg-purple-50/40'
                        )}
                    >
                        {isLoadingPdf ? (
                            <Loader2 className="w-8 h-8 animate-spin text-purple-500" />
                        ) : (
                            <div className="w-12 h-12 rounded-2xl bg-purple-500/15 border border-purple-500/30 flex items-center justify-center text-purple-600 dark:text-purple-300">
                                <UploadCloud className="w-6 h-6" />
                            </div>
                        )}
                        <div className={cn('font-black text-sm', isDark ? 'text-white' : 'text-slate-900')}>
                            {isLoadingPdf
                                ? 'PDF sayfaları hazırlanıyor...'
                                : 'Çoklu Görsel (JPG/PNG) veya PDF Dosyası Seçin / Sürükleyin'}
                        </div>
                        <p className={cn('text-[11px] max-w-lg', isDark ? 'text-slate-400' : 'text-slate-600')}>
                            4–5 sayfalık görselleri toplu seçebilir ya da ders kitabı PDF&apos;ini yükleyip istediğiniz sayfaları tek tıkla çıkarabilirsiniz.
                        </p>
                    </div>

                    {/* PDF ÖNİZLEME & SAYFA SEÇİMİ */}
                    {sourceType === 'pdf' && pdfDoc && (
                        <div className={cn('p-3.5 rounded-2xl border space-y-3', isDark ? 'bg-white/5 border-white/10' : 'bg-slate-50 border-slate-200')}>
                            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2">
                                <div className="flex items-center gap-2 min-w-0">
                                    <FileText className="w-4 h-4 text-rose-500 shrink-0" />
                                    <span className="font-black truncate">{pdfFileName}</span>
                                    <Badge className="bg-purple-600 text-white font-mono text-[10px] shrink-0">
                                        {pdfNumPages} Sayfa • {selectedPdfPages.length} Seçili
                                    </Badge>
                                </div>

                                <div className="flex items-center gap-1.5 flex-wrap">
                                    <Input
                                        value={pdfRangeText}
                                        onChange={(e) => setPdfRangeText(e.target.value)}
                                        placeholder="ör. 1-5 veya 14-18"
                                        disabled={isUploading}
                                        className={cn(
                                            'h-7 w-32 rounded-lg text-[11px] font-mono border',
                                            isDark ? 'bg-white/10 border-white/15 text-white' : 'bg-white border-slate-300'
                                        )}
                                    />
                                    <Button
                                        type="button"
                                        size="sm"
                                        variant="outline"
                                        disabled={isUploading}
                                        onClick={applyPdfRange}
                                        className="h-7 px-2.5 rounded-lg text-[11px] font-bold cursor-pointer"
                                    >
                                        Aralığı Seç
                                    </Button>
                                    <Button
                                        type="button"
                                        size="sm"
                                        variant="outline"
                                        disabled={isUploading || pdfNumPages > 40}
                                        onClick={() => setSelectedPdfPages(Array.from({ length: pdfNumPages }, (_, i) => i + 1))}
                                        className="h-7 px-2.5 rounded-lg text-[11px] font-bold cursor-pointer"
                                        title={pdfNumPages > 40 ? '40 sayfadan büyük PDFlerde aralık seçin' : 'Tüm sayfaları seç'}
                                    >
                                        Tümü
                                    </Button>
                                    <Button
                                        type="button"
                                        size="sm"
                                        variant="ghost"
                                        disabled={isUploading}
                                        onClick={() => setSelectedPdfPages([])}
                                        className="h-7 px-2 rounded-lg text-[11px] font-bold text-rose-500 cursor-pointer"
                                    >
                                        Temizle
                                    </Button>
                                </div>
                            </div>

                            <div className="grid grid-cols-3 sm:grid-cols-5 gap-2.5 max-h-64 overflow-y-auto custom-scrollbar pr-1">
                                {Array.from({ length: Math.min(pdfNumPages, visibleThumbLimit) }, (_, i) => i + 1).map((pageNum) => {
                                    const selectedIdx = selectedPdfPages.indexOf(pageNum);
                                    const isSelected = selectedIdx >= 0;
                                    const thumb = pdfThumbnails[pageNum];

                                    return (
                                        <button
                                            key={pageNum}
                                            type="button"
                                            disabled={isUploading}
                                            onClick={() => togglePdfPage(pageNum)}
                                            className={cn(
                                                'relative rounded-xl border-2 p-1.5 transition-all text-left cursor-pointer flex flex-col gap-1',
                                                isSelected
                                                    ? 'border-emerald-500 bg-emerald-500/10 ring-2 ring-emerald-500/30'
                                                    : isDark
                                                        ? 'border-white/10 bg-black/30 hover:border-white/30'
                                                        : 'border-slate-200 bg-white hover:border-purple-300'
                                            )}
                                        >
                                            <div className="aspect-[3/4] w-full rounded-lg overflow-hidden bg-slate-200/50 dark:bg-black/40 flex items-center justify-center">
                                                {thumb ? (
                                                    <img src={thumb} alt={`PDF Sayfa ${pageNum}`} className="w-full h-full object-contain" />
                                                ) : (
                                                    <Loader2 className="w-4 h-4 animate-spin text-slate-400" />
                                                )}
                                            </div>
                                            <div className="flex items-center justify-between gap-1 text-[10px] font-bold">
                                                <span>PDF s.{pageNum}</span>
                                                {isSelected ? (
                                                    <CheckSquare className="w-3.5 h-3.5 text-emerald-500 shrink-0" />
                                                ) : (
                                                    <Square className="w-3.5 h-3.5 text-slate-400 shrink-0" />
                                                )}
                                            </div>
                                            {isSelected && (
                                                <span className="text-[9px] font-mono font-black text-emerald-600 dark:text-emerald-300">
                                                    → Kitap s.{startPageNumber + selectedIdx}
                                                </span>
                                            )}
                                        </button>
                                    );
                                })}
                            </div>

                            {pdfNumPages > visibleThumbLimit && (
                                <div className="flex justify-center pt-1">
                                    <Button
                                        type="button"
                                        size="sm"
                                        variant="outline"
                                        onClick={() => setVisibleThumbLimit((prev) => Math.min(pdfNumPages, prev + 20))}
                                        className="h-7 px-3 rounded-lg text-[11px] font-bold cursor-pointer"
                                    >
                                        Sonraki Sayfaları Göster ({visibleThumbLimit} / {pdfNumPages})
                                    </Button>
                                </div>
                            )}
                        </div>
                    )}

                    {/* ÇOKLU GÖRSEL SIRALAMA LİSTESİ */}
                    {sourceType === 'images' && queuedImages.length > 0 && (
                        <div className={cn('p-3.5 rounded-2xl border space-y-2.5', isDark ? 'bg-white/5 border-white/10' : 'bg-slate-50 border-slate-200')}>
                            <div className="flex items-center justify-between gap-2">
                                <span className="font-black flex items-center gap-1.5">
                                    <ImageIcon className="w-4 h-4 text-purple-500" />
                                    <span>Yüklenecek Görseller ({queuedImages.length} Sayfa)</span>
                                </span>
                                <Button
                                    type="button"
                                    size="sm"
                                    variant="ghost"
                                    disabled={isUploading}
                                    onClick={resetState}
                                    className="h-7 px-2 rounded-lg text-[11px] font-bold text-rose-500 cursor-pointer"
                                >
                                    Listeyi Temizle
                                </Button>
                            </div>

                            <div className="max-h-60 overflow-y-auto custom-scrollbar space-y-2 pr-1">
                                {queuedImages.map((item, idx) => (
                                    <div
                                        key={item.id}
                                        className={cn(
                                            'flex items-center gap-3 p-2 rounded-xl border',
                                            isDark ? 'bg-black/30 border-white/10' : 'bg-white border-slate-200'
                                        )}
                                    >
                                        <img
                                            src={item.previewUrl}
                                            alt={item.file.name}
                                            className="w-10 h-12 rounded-lg object-cover border border-slate-200 dark:border-white/15 shrink-0"
                                        />
                                        <div className="flex-1 min-w-0">
                                            <div className="font-bold truncate">{item.file.name}</div>
                                            <div className="text-[11px] font-mono text-emerald-600 dark:text-emerald-300 font-bold">
                                                {grade}. Sınıf · Sayfa {startPageNumber + idx}
                                            </div>
                                        </div>
                                        <div className="flex items-center gap-1 shrink-0">
                                            <Button
                                                type="button"
                                                size="icon"
                                                variant="ghost"
                                                disabled={idx === 0 || isUploading}
                                                onClick={() => moveQueuedImage(idx, -1)}
                                                className="h-7 w-7 cursor-pointer"
                                                title="Yukarı Taşı"
                                            >
                                                <ArrowUp className="w-3.5 h-3.5" />
                                            </Button>
                                            <Button
                                                type="button"
                                                size="icon"
                                                variant="ghost"
                                                disabled={idx === queuedImages.length - 1 || isUploading}
                                                onClick={() => moveQueuedImage(idx, 1)}
                                                className="h-7 w-7 cursor-pointer"
                                                title="Aşağı Taşı"
                                            >
                                                <ArrowDown className="w-3.5 h-3.5" />
                                            </Button>
                                            <Button
                                                type="button"
                                                size="icon"
                                                variant="ghost"
                                                disabled={isUploading}
                                                onClick={() => removeQueuedImage(idx)}
                                                className="h-7 w-7 text-rose-500 hover:bg-rose-500/10 cursor-pointer"
                                                title="Kaldır"
                                            >
                                                <Trash2 className="w-3.5 h-3.5" />
                                            </Button>
                                        </div>
                                    </div>
                                ))}
                            </div>
                        </div>
                    )}

                    {/* Yükleme İlerleme Çubuğu */}
                    {isUploading && (
                        <div className={cn('p-3 rounded-2xl border space-y-2', isDark ? 'bg-purple-950/30 border-purple-500/30' : 'bg-purple-50 border-purple-200')}>
                            <div className="flex items-center justify-between text-xs font-bold">
                                <span className="flex items-center gap-2">
                                    <Loader2 className="w-4 h-4 animate-spin text-purple-600" />
                                    {uploadStatus.label}
                                </span>
                                <span className="font-mono font-black">%{progressPercent}</span>
                            </div>
                            <div className="w-full h-2 rounded-full bg-black/10 dark:bg-white/10 overflow-hidden">
                                <div
                                    className="h-full rounded-full bg-gradient-to-r from-violet-600 to-emerald-500 transition-all duration-300"
                                    style={{ width: `${progressPercent}%` }}
                                />
                            </div>
                        </div>
                    )}
                </div>

                <DialogFooter className={cn('gap-2 sm:gap-0 pt-3 border-t', isDark ? 'border-white/10' : 'border-slate-200')}>
                    <Button
                        type="button"
                        variant="ghost"
                        disabled={isUploading}
                        onClick={() => {
                            resetState();
                            onOpenChange(false);
                        }}
                        className="rounded-xl font-bold text-xs cursor-pointer"
                    >
                        Vazgeç
                    </Button>
                    <Button
                        type="button"
                        disabled={isUploading || isLoadingPdf || totalItemsCount === 0}
                        onClick={handleStartBulkUpload}
                        className="rounded-xl font-black text-xs bg-gradient-to-r from-violet-600 via-purple-600 to-pink-600 hover:from-violet-500 hover:to-pink-500 text-white shadow-lg cursor-pointer"
                    >
                        {isUploading ? (
                            <Loader2 className="w-4 h-4 animate-spin mr-1.5" />
                        ) : (
                            <Sparkles className="w-4 h-4 mr-1.5" />
                        )}
                        <span>
                            {isUploading
                                ? `Yükleniyor (${uploadStatus.current}/${uploadStatus.total})...`
                                : `${totalItemsCount} Sayfayı Firebase'e Kaydet`}
                        </span>
                    </Button>
                </DialogFooter>
            </DialogContent>
        </Dialog>
    );
}
