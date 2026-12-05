'use client';

import React from 'react';
import {
    BookOpen,
    Check,
    CheckCircle2,
    FileText,
    Image as ImageIcon,
    Loader2,
    Plus,
    RotateCcw,
    Sparkles,
    Trash2,
    UploadCloud,
    X
} from 'lucide-react';
import {
    AlertDialog,
    AlertDialogAction,
    AlertDialogCancel,
    AlertDialogContent,
    AlertDialogDescription,
    AlertDialogFooter,
    AlertDialogHeader,
    AlertDialogTitle
} from '@/components/ui/alert-dialog';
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
import { Textarea } from '@/components/ui/textarea';
import type { KuranBookPage, KuranPageAyah } from '@/lib/kuran-ders-kitabi-data';
import { useToast } from '@/hooks/use-toast';
import {
    extractImageFromClipboard,
    isFirebaseStorageUrl,
    uploadKuranPageImage
} from '@/lib/upload-kuran-image';
import { cn } from '@/lib/utils';

export interface BookPageEditorDialogProps {
    open: boolean;
    onOpenChange: (open: boolean) => void;
    ambianceTheme: 'dark' | 'light';
    editingPageId: string | null;
    formGrade: 5 | 6 | 7 | 8;
    onFormGradeChange: (grade: 5 | 6 | 7 | 8) => void;
    formPageNumber: number;
    onFormPageNumberChange: (pageNumber: number) => void;
    formTitle: string;
    onFormTitleChange: (title: string) => void;
    formSurahInfo: string;
    onFormSurahInfoChange: (surahInfo: string) => void;
    formDescription: string;
    onFormDescriptionChange: (description: string) => void;
    formImageSrc: string;
    onFormImageSrcChange: (imageSrc: string) => void;
    formArabicPreview: string;
    onFormArabicPreviewChange: (arabicPreview: string) => void;
    formAyahs: KuranPageAyah[];
    isSavingPage: boolean;
    onAutoSplitAyahs: () => void;
    onAddEmptyAyah: () => void;
    onUpdateAyahText: (index: number, text: string) => void;
    onRemoveAyah: (index: number) => void;
    onSavePage: () => void;
}

/**
 * Dialog for adding or editing a dynamic MEB Qur'an textbook reading page.
 */
export function BookPageEditorDialog({
    open,
    onOpenChange,
    ambianceTheme,
    editingPageId,
    formGrade,
    onFormGradeChange,
    formPageNumber,
    onFormPageNumberChange,
    formTitle,
    onFormTitleChange,
    formSurahInfo,
    onFormSurahInfoChange,
    formDescription,
    onFormDescriptionChange,
    formImageSrc,
    onFormImageSrcChange,
    formArabicPreview,
    onFormArabicPreviewChange,
    formAyahs,
    isSavingPage,
    onAutoSplitAyahs,
    onAddEmptyAyah,
    onUpdateAyahText,
    onRemoveAyah,
    onSavePage
}: BookPageEditorDialogProps) {
    const isDark = ambianceTheme === 'dark';
    const { toast } = useToast();
    const [isUploadingImage, setIsUploadingImage] = React.useState(false);
    const [isDraggingImage, setIsDraggingImage] = React.useState(false);
    const [previewLoadError, setPreviewLoadError] = React.useState(false);
    const fileInputRef = React.useRef<HTMLInputElement>(null);

    React.useEffect(() => {
        setPreviewLoadError(false);
    }, [formImageSrc, open]);

    const handleUploadImageFile = React.useCallback(
        async (file: File) => {
            setIsUploadingImage(true);
            try {
                const { url } = await uploadKuranPageImage(file, {
                    grade: formGrade,
                    pageId: editingPageId,
                    pageNumber: formPageNumber
                });
                onFormImageSrcChange(url);
                setPreviewLoadError(false);
                toast({
                    title: "Görsel Firebase'e Yüklendi",
                    description: 'Kalıcı görsel bağlantısı eklendi. Değişiklikleri kaydetmeyi unutmayın.'
                });
            } catch (err: any) {
                toast({
                    title: 'Görsel Yüklenemedi',
                    description: err?.message || 'Görsel yüklenirken bir hata oluştu.',
                    variant: 'destructive'
                });
            } finally {
                setIsUploadingImage(false);
                if (fileInputRef.current) fileInputRef.current.value = '';
            }
        },
        [editingPageId, formGrade, formPageNumber, onFormImageSrcChange, toast]
    );

    const handleDialogPaste = React.useCallback(
        (e: React.ClipboardEvent) => {
            const pastedImage = extractImageFromClipboard(e.clipboardData);
            if (!pastedImage || isUploadingImage) return;
            e.preventDefault();
            handleUploadImageFile(pastedImage);
        },
        [handleUploadImageFile, isUploadingImage]
    );

    const isFirebaseBacked = isFirebaseStorageUrl(formImageSrc);

    return (
        <Dialog open={open} onOpenChange={onOpenChange}>
            <DialogContent
                onPaste={handleDialogPaste}
                className={cn(
                    'max-w-2xl max-h-[90vh] overflow-y-auto custom-scrollbar p-6 rounded-3xl border shadow-2xl',
                    isDark ? 'bg-slate-950 border-white/15 text-white' : 'bg-white border-slate-200 text-slate-900'
                )}
            >
                <DialogHeader>
                    <DialogTitle className="text-xl font-black flex items-center gap-2">
                        <BookOpen className="w-5 h-5 text-purple-500" />
                        <span>{editingPageId ? 'Okuma Sayfasını Düzenle' : 'Yeni MEB Okuma Sayfası Ekle'}</span>
                    </DialogTitle>
                    <DialogDescription className={cn('text-xs', isDark ? 'text-slate-400' : 'text-slate-600 font-medium')}>
                        MEB Kur&apos;an ders kitabı için sayfa no, sûre adı, açıklama ve âyet metinlerini düzenleyin.
                    </DialogDescription>
                </DialogHeader>

                <div className="space-y-4 py-3 text-xs">
                    {/* Sınıf & Sayfa No */}
                    <div className="grid grid-cols-2 gap-3">
                        <div className="space-y-1.5">
                            <label className={cn('font-bold block', isDark ? 'text-slate-300' : 'text-slate-700')}>Sınıf Seviyesi</label>
                            <Select
                                value={formGrade.toString()}
                                onValueChange={(v) => onFormGradeChange(parseInt(v, 10) as 5 | 6 | 7 | 8)}
                            >
                                <SelectTrigger
                                    className={cn(
                                        'h-9 rounded-xl font-bold border',
                                        isDark ? 'bg-white/8 border-white/15 text-white' : 'bg-white border-slate-300 text-slate-900'
                                    )}
                                >
                                    <SelectValue placeholder="Sınıf Seç" />
                                </SelectTrigger>
                                <SelectContent
                                    className={
                                        isDark ? 'bg-slate-900 border-white/15 text-white' : 'bg-white border-slate-200 text-slate-900 shadow-xl'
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
                            <label className={cn('font-bold block', isDark ? 'text-slate-300' : 'text-slate-700')}>Kitap Sayfa No</label>
                            <Input
                                type="number"
                                min={1}
                                max={300}
                                value={formPageNumber}
                                onChange={(e) => onFormPageNumberChange(parseInt(e.target.value, 10) || 1)}
                                className={cn(
                                    'h-9 rounded-xl font-bold border',
                                    isDark ? 'bg-white/8 border-white/15 text-white' : 'bg-white border-slate-300 text-slate-900'
                                )}
                            />
                        </div>
                    </div>

                    {/* Başlık & Sûre Bilgisi */}
                    <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
                        <div className="space-y-1.5">
                            <label className={cn('font-bold block', isDark ? 'text-slate-300' : 'text-slate-700')}>Sayfa Başlığı</label>
                            <Input
                                value={formTitle}
                                onChange={(e) => onFormTitleChange(e.target.value)}
                                placeholder="örn: 5. Sınıf Okuma Sayfası 1 - Fâtiha Sûresi"
                                className={cn(
                                    'h-9 rounded-xl font-medium border',
                                    isDark ? 'bg-white/8 border-white/15 text-white' : 'bg-white border-slate-300 text-slate-900'
                                )}
                            />
                        </div>

                        <div className="space-y-1.5">
                            <label className={cn('font-bold block', isDark ? 'text-slate-300' : 'text-slate-700')}>
                                Sûre &amp; Âyet Bilgisi
                            </label>
                            <Input
                                value={formSurahInfo}
                                onChange={(e) => onFormSurahInfoChange(e.target.value)}
                                placeholder="örn: Fâtiha Sûresi, 1-7. Âyetler"
                                className={cn(
                                    'h-9 rounded-xl font-medium border',
                                    isDark ? 'bg-white/8 border-white/15 text-white' : 'bg-white border-slate-300 text-slate-900'
                                )}
                            />
                        </div>
                    </div>

                    {/* Açıklama */}
                    <div className="space-y-1.5">
                        <label className={cn('font-bold block', isDark ? 'text-slate-300' : 'text-slate-700')}>
                            Açıklama / Kazanım Notu
                        </label>
                        <Input
                            value={formDescription}
                            onChange={(e) => onFormDescriptionChange(e.target.value)}
                            placeholder="örn: 5. Sınıf MEB Ders Kitabı Sayfa 14 Okuma Parçası"
                            className={cn(
                                'h-9 rounded-xl font-medium border',
                                isDark ? 'bg-white/8 border-white/15 text-white' : 'bg-white border-slate-300 text-slate-900'
                            )}
                        />
                    </div>

                    {/* Görsel Yükleme (Firebase Storage) & Link */}
                    <div className="space-y-2">
                        <div className="flex items-center justify-between gap-2 flex-wrap">
                            <label className={cn('font-bold flex items-center gap-1.5', isDark ? 'text-slate-300' : 'text-slate-700')}>
                                <ImageIcon className="w-3.5 h-3.5 text-purple-400" />
                                <span>Sayfa Görseli (Firebase&apos;e Doğrudan Yükle)</span>
                            </label>
                            {isFirebaseBacked && (
                                <Badge className="bg-emerald-500/20 text-emerald-600 dark:text-emerald-300 border border-emerald-500/30 text-[10px] font-bold">
                                    <CheckCircle2 className="w-3 h-3 mr-1" /> Firebase&apos;de Kayıtlı
                                </Badge>
                            )}
                        </div>

                        <input
                            ref={fileInputRef}
                            type="file"
                            accept="image/png,image/jpeg,image/webp,image/gif,application/pdf,.pdf"
                            className="hidden"
                            onChange={(e) => {
                                const file = e.target.files?.[0];
                                if (file) handleUploadImageFile(file);
                            }}
                        />

                        <div
                            onDragOver={(e) => {
                                e.preventDefault();
                                setIsDraggingImage(true);
                            }}
                            onDragLeave={() => setIsDraggingImage(false)}
                            onDrop={(e) => {
                                e.preventDefault();
                                setIsDraggingImage(false);
                                const dropped = e.dataTransfer.files?.[0];
                                if (dropped && !isUploadingImage) {
                                    handleUploadImageFile(dropped);
                                }
                            }}
                            onClick={() => !isUploadingImage && fileInputRef.current?.click()}
                            className={cn(
                                'rounded-2xl border-2 border-dashed p-3 transition-all cursor-pointer flex items-center gap-3',
                                isDraggingImage
                                    ? 'border-emerald-400 bg-emerald-500/10'
                                    : isDark
                                        ? 'border-white/15 bg-white/5 hover:border-purple-400/50 hover:bg-white/8'
                                        : 'border-slate-300 bg-slate-50/80 hover:border-purple-400 hover:bg-purple-50/40'
                            )}
                        >
                            {/* Önizleme Kutusu */}
                            <div
                                className={cn(
                                    'w-16 h-20 rounded-xl border overflow-hidden shrink-0 flex items-center justify-center',
                                    isDark ? 'bg-black/40 border-white/10' : 'bg-white border-slate-200'
                                )}
                            >
                                {isUploadingImage ? (
                                    <Loader2 className="w-6 h-6 animate-spin text-purple-500" />
                                ) : formImageSrc && !previewLoadError ? (
                                    <img
                                        src={formImageSrc}
                                        alt="Sayfa önizleme"
                                        onError={() => setPreviewLoadError(true)}
                                        className="w-full h-full object-cover"
                                    />
                                ) : (
                                    <ImageIcon className="w-6 h-6 text-slate-400 opacity-60" />
                                )}
                            </div>

                            <div className="flex-1 min-w-0 space-y-1">
                                <div className="flex items-center gap-2 flex-wrap">
                                    <span className={cn('font-black text-xs', isDark ? 'text-white' : 'text-slate-900')}>
                                        {isUploadingImage
                                            ? "Firebase Storage'a yükleniyor..."
                                            : 'Görsel Seç, Sürükle veya Ctrl+V ile Yapıştır'}
                                    </span>
                                </div>
                                <p className={cn('text-[11px] leading-snug', isDark ? 'text-slate-400' : 'text-slate-600')}>
                                    Kitap sayfası fotoğrafı veya ekran görüntüsü doğrudan canlı Firebase Storage&apos;a kaydedilir.
                                </p>
                                <div className="flex items-center gap-2 pt-0.5">
                                    <Button
                                        type="button"
                                        size="sm"
                                        disabled={isUploadingImage}
                                        onClick={(e) => {
                                            e.stopPropagation();
                                            fileInputRef.current?.click();
                                        }}
                                        className="h-7 px-2.5 rounded-lg font-bold text-[11px] bg-purple-600 hover:bg-purple-500 text-white cursor-pointer"
                                    >
                                        <UploadCloud className="w-3.5 h-3.5 mr-1" />
                                        {formImageSrc ? 'Görseli Değiştir' : 'Dosyadan Görsel Seç'}
                                    </Button>
                                    {formImageSrc && (
                                        <Button
                                            type="button"
                                            size="sm"
                                            variant="ghost"
                                            disabled={isUploadingImage}
                                            onClick={(e) => {
                                                e.stopPropagation();
                                                onFormImageSrcChange('');
                                            }}
                                            className="h-7 px-2 rounded-lg font-bold text-[11px] text-rose-500 hover:text-rose-600 hover:bg-rose-500/10 cursor-pointer"
                                        >
                                            <X className="w-3 h-3 mr-1" /> Temizle
                                        </Button>
                                    )}
                                </div>
                            </div>
                        </div>

                        <Input
                            value={formImageSrc}
                            onChange={(e) => onFormImageSrcChange(e.target.value)}
                            placeholder="Otomatik Firebase linki veya https://... / /kuran/5/sayfa1.jpg"
                            className={cn(
                                'h-8 rounded-xl font-mono text-[11px] border',
                                isDark ? 'bg-white/8 border-white/15 text-white' : 'bg-white border-slate-300 text-slate-900'
                            )}
                        />
                    </div>

                    {/* Arapça Toplu Metin & Âyetlere Otomatik Bölme */}
                    <div className={cn('space-y-1.5 pt-2 border-t', isDark ? 'border-white/10' : 'border-slate-200')}>
                        <div className="flex items-center justify-between gap-2 flex-wrap">
                            <label className={cn('font-bold flex items-center gap-1.5', isDark ? 'text-slate-300' : 'text-slate-700')}>
                                <FileText className="w-3.5 h-3.5 text-amber-400" />
                                <span>Arapça Metin (Toplu Yapıştırın)</span>
                            </label>
                            <Button
                                type="button"
                                size="sm"
                                onClick={onAutoSplitAyahs}
                                className="h-7 px-2.5 rounded-lg font-bold text-[11px] bg-amber-500 hover:bg-amber-600 text-slate-950 cursor-pointer"
                                title="Metni satırlara veya âyet sonlarına göre ayırıp aşağıdaki âyet listesine doldurur"
                            >
                                <Sparkles className="w-3 h-3 mr-1" />
                                <span>Âyetlere Otomatik Böl</span>
                            </Button>
                        </div>
                        <Textarea
                            dir="rtl"
                            rows={3}
                            value={formArabicPreview}
                            onChange={(e) => onFormArabicPreviewChange(e.target.value)}
                            placeholder="بِسْمِ اللّٰهِ الرَّحْمٰنِ الرَّحِيمِ..."
                            className={cn(
                                'rounded-xl font-serif text-base leading-loose border',
                                isDark ? 'bg-white/8 border-white/15 text-amber-200' : 'bg-amber-50/50 border-amber-200 text-amber-950'
                            )}
                        />
                    </div>

                    {/* Âyet Listesi Editörü */}
                    <div className={cn('space-y-2 pt-2 border-t', isDark ? 'border-white/10' : 'border-slate-200')}>
                        <div className="flex items-center justify-between gap-2">
                            <label className={cn('font-bold', isDark ? 'text-slate-300' : 'text-slate-700')}>
                                Okuma Bölümleri &amp; Âyetler ({formAyahs.length})
                            </label>
                            <Button
                                type="button"
                                size="sm"
                                variant="outline"
                                onClick={onAddEmptyAyah}
                                className={cn(
                                    'h-7 px-2.5 rounded-lg font-bold text-[11px] border cursor-pointer',
                                    isDark
                                        ? 'border-white/15 text-purple-300 hover:bg-white/10'
                                        : 'border-purple-300 text-purple-700 hover:bg-purple-50'
                                )}
                            >
                                <Plus className="w-3 h-3 mr-1" /> Yeni Satır Ekle
                            </Button>
                        </div>

                        <div className="max-h-48 overflow-y-auto custom-scrollbar space-y-2 pr-1">
                            {formAyahs.length === 0 ? (
                                <div className={cn('text-center py-6 text-xs italic', isDark ? 'text-slate-500' : 'text-slate-600 font-medium')}>
                                    Henüz âyet ayrıştırılmadı. Yukarıdaki alana Arapça metni yapıştırıp &quot;Âyetlere Otomatik Böl&quot;e
                                    tıklayabilirsiniz.
                                </div>
                            ) : (
                                formAyahs.map((ayah, i) => (
                                    <div
                                        key={i}
                                        className={cn(
                                            'flex items-center gap-2 p-2 rounded-xl border',
                                            isDark ? 'bg-white/5 border-white/10' : 'bg-slate-50 border-slate-200'
                                        )}
                                    >
                                        <Badge
                                            className={cn(
                                                'font-mono text-[10px] shrink-0 border-0',
                                                isDark ? 'bg-purple-600/30 text-purple-300' : 'bg-purple-100 text-purple-800'
                                            )}
                                        >
                                            #{ayah.number}
                                        </Badge>
                                        <Input
                                            dir="rtl"
                                            value={ayah.arabic}
                                            onChange={(e) => onUpdateAyahText(i, e.target.value)}
                                            className={cn(
                                                'h-8 text-sm font-serif flex-1 border',
                                                isDark ? 'bg-white/8 border-white/10 text-amber-200' : 'bg-white border-slate-300 text-amber-950 font-bold'
                                            )}
                                        />
                                        <Button
                                            size="icon"
                                            variant="ghost"
                                            onClick={() => onRemoveAyah(i)}
                                            className="h-8 w-8 text-rose-500 hover:text-rose-600 hover:bg-rose-500/10 cursor-pointer shrink-0"
                                            title="Bu âyeti kaldır"
                                        >
                                            <Trash2 className="w-3.5 h-3.5" />
                                        </Button>
                                    </div>
                                ))
                            )}
                        </div>
                    </div>
                </div>

                <DialogFooter className={cn('gap-2 sm:gap-0 pt-2 border-t', isDark ? 'border-white/10' : 'border-slate-200')}>
                    <Button
                        variant="ghost"
                        onClick={() => onOpenChange(false)}
                        className={cn(
                            'rounded-xl font-bold text-xs cursor-pointer',
                            isDark ? 'text-slate-300 hover:text-white hover:bg-white/10' : 'text-slate-600 hover:text-slate-900 hover:bg-slate-100'
                        )}
                        disabled={isSavingPage}
                    >
                        Vazgeç
                    </Button>
                    <Button
                        onClick={onSavePage}
                        disabled={isSavingPage || isUploadingImage}
                        className="rounded-xl font-black text-xs bg-gradient-to-r from-violet-600 via-purple-600 to-pink-600 hover:from-violet-500 hover:to-pink-500 text-white shadow-lg cursor-pointer"
                    >
                        {isSavingPage ? <Loader2 className="w-4 h-4 animate-spin mr-1.5" /> : <Check className="w-4 h-4 mr-1.5" />}
                        <span>{editingPageId ? 'Değişiklikleri Kaydet' : 'Sayfayı Ekle'}</span>
                    </Button>
                </DialogFooter>
            </DialogContent>
        </Dialog>
    );
}

export interface DeleteBookPageDialogProps {
    pageToDelete: KuranBookPage | null;
    onClose: () => void;
    onConfirmDelete: () => void;
    isDeletingPage: boolean;
    ambianceTheme: 'dark' | 'light';
}

/**
 * Confirmation dialog for removing a reading page from the active curriculum list.
 */
export function DeleteBookPageDialog({
    pageToDelete,
    onClose,
    onConfirmDelete,
    isDeletingPage,
    ambianceTheme
}: DeleteBookPageDialogProps) {
    const isDark = ambianceTheme === 'dark';

    return (
        <Dialog open={!!pageToDelete} onOpenChange={(open) => !open && onClose()}>
            <DialogContent
                className={cn(
                    'max-w-md p-6 rounded-3xl border shadow-2xl',
                    isDark ? 'bg-slate-950 border-white/15 text-white' : 'bg-white border-slate-200 text-slate-900'
                )}
            >
                <DialogHeader>
                    <DialogTitle className="text-lg font-black flex items-center gap-2 text-rose-500">
                        <Trash2 className="w-5 h-5" />
                        <span>Okuma Sayfasını Sil</span>
                    </DialogTitle>
                    <DialogDescription className={cn('text-xs pt-1', isDark ? 'text-slate-400' : 'text-slate-600 font-medium')}>
                        {pageToDelete && (
                            <>
                                <strong className={isDark ? 'text-white' : 'text-slate-900'}>
                                    {pageToDelete.grade}. Sınıf Sayfa {pageToDelete.pageNumber} ({pageToDelete.title})
                                </strong>{' '}
                                adlı okuma sayfasını kaldırmak istediğinize emin misiniz?
                            </>
                        )}
                    </DialogDescription>
                </DialogHeader>

                <div
                    className={cn(
                        'p-3 rounded-2xl border text-xs leading-relaxed my-2',
                        isDark ? 'bg-rose-950/30 border-rose-500/20 text-rose-200' : 'bg-rose-50 border-rose-200 text-rose-900 font-medium'
                    )}
                >
                    Bu işlem sayfayı müfredat listesinden kaldırır. Öğrencilerin daha önce bu sayfa için almış olduğu puan kayıtları
                    veritabanında korunmaya devam eder.
                </div>

                <DialogFooter className="gap-2 sm:gap-0">
                    <Button
                        variant="ghost"
                        onClick={onClose}
                        className={cn(
                            'rounded-xl font-bold text-xs cursor-pointer',
                            isDark ? 'text-slate-300 hover:text-white hover:bg-white/10' : 'text-slate-600 hover:text-slate-900 hover:bg-slate-100'
                        )}
                        disabled={isDeletingPage}
                    >
                        İptal
                    </Button>
                    <Button
                        variant="destructive"
                        onClick={onConfirmDelete}
                        disabled={isDeletingPage}
                        className="rounded-xl font-black text-xs cursor-pointer bg-rose-600 hover:bg-rose-500 text-white"
                    >
                        {isDeletingPage ? <Loader2 className="w-4 h-4 animate-spin mr-1.5" /> : <Trash2 className="w-4 h-4 mr-1.5" />}
                        <span>Sayfayı Sil</span>
                    </Button>
                </DialogFooter>
            </DialogContent>
        </Dialog>
    );
}

export interface ResetBookPagesAlertDialogProps {
    open: boolean;
    onOpenChange: (open: boolean) => void;
    onConfirmReset: () => void;
    isResetting: boolean;
    ambianceTheme: 'dark' | 'light';
}

/**
 * Confirmation modal replacing native window.confirm() for resetting MEB book pages.
 */
export function ResetBookPagesAlertDialog({
    open,
    onOpenChange,
    onConfirmReset,
    isResetting,
    ambianceTheme
}: ResetBookPagesAlertDialogProps) {
    const isDark = ambianceTheme === 'dark';

    return (
        <AlertDialog open={open} onOpenChange={onOpenChange}>
            <AlertDialogContent
                className={cn(
                    'rounded-3xl border shadow-2xl',
                    isDark ? 'bg-slate-950 border-white/15 text-white' : 'bg-white border-slate-200 text-slate-900'
                )}
            >
                <AlertDialogHeader>
                    <AlertDialogTitle className="text-lg font-black flex items-center gap-2 text-amber-500">
                        <RotateCcw className="w-5 h-5" />
                        <span>MEB Varsayılanlarına Sıfırlansın mı?</span>
                    </AlertDialogTitle>
                    <AlertDialogDescription className={cn('text-xs pt-1', isDark ? 'text-slate-400' : 'text-slate-600')}>
                        Tüm MEB ders kitabı sayfaları varsayılana sıfırlanacaktır. Eklediğiniz özel sayfalar veya yaptığınız başlık/metin
                        düzenlemeleri kaldırılacaktır.
                    </AlertDialogDescription>
                </AlertDialogHeader>
                <AlertDialogFooter>
                    <AlertDialogCancel
                        disabled={isResetting}
                        className={cn(
                            'rounded-xl font-bold text-xs cursor-pointer',
                            isDark ? 'bg-white/5 border-white/10 text-slate-200 hover:bg-white/10' : 'border-slate-200 text-slate-700 hover:bg-slate-100'
                        )}
                    >
                        İptal
                    </AlertDialogCancel>
                    <AlertDialogAction
                        disabled={isResetting}
                        onClick={(e) => {
                            e.preventDefault();
                            onConfirmReset();
                        }}
                        className="rounded-xl font-black text-xs bg-amber-600 hover:bg-amber-500 text-white cursor-pointer"
                    >
                        {isResetting ? <Loader2 className="w-4 h-4 animate-spin mr-1.5" /> : <RotateCcw className="w-4 h-4 mr-1.5" />}
                        <span>Varsayılana Sıfırla</span>
                    </AlertDialogAction>
                </AlertDialogFooter>
            </AlertDialogContent>
        </AlertDialog>
    );
}
