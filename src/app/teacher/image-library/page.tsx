
'use client';

import { useState, useEffect, useCallback, useRef } from "react";
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
  CardFooter,
} from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import {
  PlusCircle,
  Loader2,
  Trash2,
  FilePenLine,
  Image as ImageIcon,
  UploadCloud,
  Copy,
  Expand,
  Download,
  MoreHorizontal,
  Folder as FolderIcon,
  ArrowLeft,
  FolderPlus,
  Move,
  AlertTriangle,
  Home,
  Upload,
  Link2,
  Info,
  CheckCircle2
} from "lucide-react";
import {
  AlertDialog,
  AlertDialogAction,
  AlertDialogCancel,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogTitle,
  AlertDialogTrigger,
} from "@/components/ui/alert-dialog";
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
  DialogFooter,
  DialogClose,
  DialogDescription,
} from '@/components/ui/dialog';
import {
    DropdownMenu,
    DropdownMenuContent,
    DropdownMenuItem,
    DropdownMenuTrigger,
    DropdownMenuSeparator
} from '@/components/ui/dropdown-menu';
import { useToast } from "@/hooks/use-toast";
import { useAuth } from "@/context/auth-context";

import { getStorage, ref, uploadBytes, getDownloadURL, deleteObject } from "firebase/storage";
import { addDoc, collection, doc, serverTimestamp, updateDoc } from "firebase/firestore";
import { db } from "@/lib/firebase";

import type { ImageAsset, Folder } from "@/lib/types";
import { formatDistanceToNow } from "date-fns";
import { tr } from 'date-fns/locale';
import Image from 'next/image';
import Link from 'next/link';
import { Label } from "@/components/ui/label";
import { Input } from "@/components/ui/input";
import { FullscreenToggle } from "@/components/fullscreen-toggle";
import { saveImageRecord, getImagesAndFolders, createFolder, deleteFolder, moveImageToFolder, deleteImage, saveBulkImageRecords } from './actions';
import { cn, transformGoogleDriveImageUrl, isGoogleDriveUrl } from "@/lib/utils";
import { Alert, AlertTitle, AlertDescription as AlertDialogAlertDescription } from "@/components/ui/alert";
import { BulkImageUploadDialog } from '@/components/bulk-image-upload-dialog';
import { TeacherShell } from '@/components/teacher-shell';


function ErrorWithLink({ message }: { message: string }) {
    const urlRegex = /(https?:\/\/[^\s]+)/g;
    const parts = message.split(urlRegex);

    return (
        <Alert variant="destructive" className="whitespace-pre-wrap">
            <AlertTriangle className="h-4 w-4" />
            <AlertTitle>Hata!</AlertTitle>
            <AlertDialogAlertDescription className="text-red-200">
                {parts.map((part, index) => 
                    urlRegex.test(part) ? 
                    <a key={index} href={part} target="_blank" rel="noopener noreferrer" className="underline font-bold break-all">{part}</a> : 
                    <span key={index}>{part}</span>
                )}
            </AlertDialogAlertDescription>
        </Alert>
    );
}

export default function ImageLibraryPage() {
  const [images, setImages] = useState<ImageAsset[]>([]);
  const [folders, setFolders] = useState<Folder[]>([]);
  const [currentFolder, setCurrentFolder] = useState<{id: string, name: string} | null>(null);

  const [isLoading, setIsLoading] = useState(true);
  const [fetchError, setFetchError] = useState<string | null>(null);
  const [isSaving, setIsSaving] = useState(false);
  const [isEditorOpen, setIsEditorOpen] = useState(false);
  const [isBulkUploadOpen, setIsBulkUploadOpen] = useState(false);
  const [editingImage, setEditingImage] = useState<Partial<ImageAsset> | null>(null);
  const [file, setFile] = useState<File | null>(null);
  const [fullscreenImage, setFullscreenImage] = useState<ImageAsset | null>(null);
  const fullscreenRef = useRef<HTMLDivElement>(null);
  const [isFolderCreatorOpen, setIsFolderCreatorOpen] = useState(false);
  const [newFolderName, setNewFolderName] = useState('');
  const [isMoveDialogOpen, setIsMoveDialogOpen] = useState(false);
  const [movingImageId, setMovingImageId] = useState<string | null>(null);
  const [uploadMode, setUploadMode] = useState<'file' | 'url'>('file');
  const [urlInput, setUrlInput] = useState('');
  const [urlPreviewError, setUrlPreviewError] = useState(false);

  const { toast } = useToast();
  const { user } = useAuth();

  const fetchLibrary = useCallback(async () => {
    if (!user) return;
    setIsLoading(true);
    setFetchError(null);
    const result = await getImagesAndFolders(user.uid);
    if (result.success) {
        setImages(result.images || []);
        setFolders(result.folders || []);
    } else {
        setFetchError(result.error || "Bilinmeyen bir hata oluştu.");
    }
    setIsLoading(false);
  }, [user]);

  useEffect(() => {
    fetchLibrary();
  }, [fetchLibrary]);

  const handleOpenDialog = (image: Partial<ImageAsset> | null = null, preferredMode?: 'file' | 'url') => {
    setEditingImage(image);
    setFile(null);
    setUrlPreviewError(false);
    if (image) {
      setUrlInput(image.url || '');
      setUploadMode(preferredMode || (image.storagePath ? 'file' : 'url'));
    } else {
      setUrlInput('');
      setUploadMode(preferredMode || 'file');
    }
    setIsEditorOpen(true);
  };

  const handleSaveImage = async () => {
    if (!user) return;
    const title = editingImage?.title?.trim();
    if (!title) {
        toast({ title: "Hata", description: "Lütfen görsel başlığını girin.", variant: "destructive" });
        return;
    }

    if (uploadMode === 'file') {
        if (!file && !editingImage?.id) {
            toast({ title: "Hata", description: "Lütfen bir görsel dosyası seçin.", variant: "destructive" });
            return;
        }
    } else {
        if (!urlInput.trim() && !editingImage?.id) {
            toast({ title: "Hata", description: "Lütfen bir görsel bağlantısı veya Google Drive linki girin.", variant: "destructive" });
            return;
        }
    }

    setIsSaving(true);
    
    let imageUrl = editingImage?.url || '';
    let imageStoragePath = editingImage?.storagePath || null;

    try {
        if (uploadMode === 'url') {
            imageUrl = transformGoogleDriveImageUrl(urlInput.trim());
            imageStoragePath = null;
        } else if (file) {
            const storage = getStorage();
            const path = `imageLibrary/${user.uid}/${Date.now()}-${file.name}`;
            const storageRef = ref(storage, path);
            
            if (editingImage?.id && editingImage?.storagePath) {
                try {
                    const oldStorageRef = ref(storage, editingImage.storagePath);
                    await deleteObject(oldStorageRef);
                } catch (e) {
                    console.warn("Could not delete old file, but continuing with save:", e);
                }
            }

            const snapshot = await uploadBytes(storageRef, file);
            imageUrl = await getDownloadURL(snapshot.ref);
            imageStoragePath = snapshot.ref.fullPath;
        }

        const recordToSave: Partial<ImageAsset> = {
            id: editingImage?.id,
            title: title || 'İsimsiz Görsel',
            url: imageUrl,
            storagePath: imageStoragePath || null,
            folderId: currentFolder?.id || null, 
            folderName: currentFolder?.name || null
        };
        
        await saveImageRecord(recordToSave, user.uid);
        
        toast({ title: "Başarılı", description: "Görsel kaydedildi." });
        await fetchLibrary();
        setIsEditorOpen(false);

    } catch (error: any) {
        console.error("Görsel kaydetme/yükleme hatası:", error);
        toast({
            title: "Hata",
            description: `İşlem sırasında bir hata oluştu: ${error.message}`,
            variant: "destructive",
        });
    } finally {
        setIsSaving(false);
    }
  };


  const handleDeleteImage = async (imageId: string) => {
    const imageToDelete = images.find(img => img.id === imageId);
    if (!imageToDelete) return;

    if (imageToDelete.storagePath) {
        const storage = getStorage();
        const storageRef = ref(storage, imageToDelete.storagePath);
        try {
            await deleteObject(storageRef);
        } catch (storageError) {
             console.error("Storage deletion failed:", storageError);
             toast({ title: "Depolama Hatası", description: "Görsel depolamadan silinemedi ama veritabanı girişi silinecek.", variant: "destructive"});
        }
    }

    const result = await deleteImage(imageId);
    if (result.success) {
      toast({ title: "Başarılı", description: "Görsel silindi." });
      fetchLibrary();
    } else {
      toast({ title: "Hata", description: result.error, variant: "destructive" });
    }
  };

  const copyToClipboard = (url: string) => {
    navigator.clipboard.writeText(url);
    toast({ title: "Kopyalandı", description: "Görsel URL'i panoya kopyalandı." });
  };

    const handleDownload = (imageUrl: string, imageName: string) => {
        try {
            const link = document.createElement('a');
            link.href = imageUrl;
            link.download = imageName || 'indirilen-gorsel.jpg';
            document.body.appendChild(link);
            link.click();
            document.body.removeChild(link);
        } catch (error) {
            console.error("Download failed:", error);
            window.open(imageUrl, '_blank');
            toast({ title: "İndirme Başlatılamadı", description: "Görsel yeni sekmede açılıyor. Oradan kaydedebilirsiniz.", variant: "default" });
        }
    };
    
    const handleCreateFolder = async () => {
        if (!user || !newFolderName.trim()) return;
        setIsSaving(true);
        const result = await createFolder(newFolderName, user.uid);
        if (result.success) {
            toast({ title: 'Başarılı!', description: 'Klasör oluşturuldu.' });
            fetchLibrary();
            setIsFolderCreatorOpen(false);
            setNewFolderName('');
        } else {
            toast({ title: 'Hata', description: result.error, variant: 'destructive' });
        }
        setIsSaving(false);
    };

    const handleDeleteFolder = async (folderId: string) => {
        const result = await deleteFolder(folderId);
        if (result.success) {
            toast({ title: 'Başarılı!', description: 'Klasör ve içindeki görseller ana dizine taşındı.' });
            fetchLibrary();
        } else {
            toast({ title: 'Hata', description: result.error, variant: 'destructive' });
        }
    };
    
    const handleMoveImage = async (targetFolderId: string | null) => {
        if (!movingImageId) return;
        
        const targetFolder = folders.find(f => f.id === targetFolderId);
        const folderName = targetFolder ? targetFolder.name : null;

        const result = await moveImageToFolder(movingImageId, targetFolderId, folderName);

        if (result.success) {
            toast({ title: 'Başarılı!', description: 'Görsel taşındı.' });
            fetchLibrary();
        } else {
             toast({ title: 'Hata', description: result.error, variant: 'destructive' });
        }
        setIsMoveDialogOpen(false);
        setMovingImageId(null);
    }
    
     const handleBulkSave = async (files: FileList) => {
        if (!user || files.length === 0) return;

        toast({ title: "Yükleniyor...", description: `${files.length} görsel yükleniyor ve kaydediliyor.` });
        
        const storage = getStorage();
        const uploadPromises = Array.from(files).map(async (file) => {
            const path = `imageLibrary/${user.uid}/${Date.now()}-${file.name}`;
            const storageRef = ref(storage, path);
            const snapshot = await uploadBytes(storageRef, file);
            const url = await getDownloadURL(snapshot.ref);
            // Dosya adından uzantıyı ve özel karakterleri temizleyerek bir başlık oluştur
            const title = file.name.split('.').slice(0, -1).join('.').replace(/[-_]/g, ' ');
            return { title, url };
        });

        try {
            const uploadedUrls = await Promise.all(uploadPromises);
            const result = await saveBulkImageRecords(uploadedUrls, user.uid, currentFolder?.id || null, currentFolder?.name || null);

            if (result.success) {
                toast({ title: "Başarılı!", description: `${result.count} görsel arşive eklendi.` });
                await fetchLibrary();
            } else {
                throw new Error(result.error);
            }
        } catch (error: any) {
            console.error("Bulk upload error:", error);
            toast({ title: "Toplu Yükleme Hatası", description: error.message || "Görseller yüklenirken bir sorun oluştu.", variant: "destructive" });
        }
    };

    const filteredFolders = currentFolder ? [] : folders;
    const filteredImages = images.filter(image => 
        currentFolder ? image.folderId === currentFolder.id : !image.folderId
    );

  return (
    <TeacherShell
        title="Görsel Arşivi"
        subtitle="Derslerde kullanmak üzere görsellerinizi yükleyin ve yönetin."
        icon={<ImageIcon className="h-6 w-6 text-indigo-600" />}
        rightActions={
            <div className="flex flex-wrap gap-2">
                <Button variant="outline" size="sm" onClick={() => setIsFolderCreatorOpen(true)} className="bg-white border-slate-200 text-slate-700">
                    <FolderPlus className="mr-1.5 h-4 w-4"/> Yeni Klasör
                </Button>
                <Button variant="outline" size="sm" onClick={() => setIsBulkUploadOpen(true)} className="bg-white border-slate-200 text-slate-700">
                    <Upload className="mr-1.5 h-4 w-4"/> Toplu Yükle
                </Button>
                <Button variant="outline" size="sm" className="border-emerald-200 bg-emerald-50 hover:bg-emerald-100 text-emerald-700" onClick={() => handleOpenDialog(null, 'url')}>
                    <Link2 className="mr-1.5 h-4 w-4 text-emerald-600" /> Drive / Link
                </Button>
                <Button size="sm" onClick={() => handleOpenDialog(null, 'file')} className="bg-indigo-600 hover:bg-indigo-500 text-white">
                    <PlusCircle className="mr-1.5 h-4 w-4" /> Görsel Yükle
                </Button>
            </div>
        }
    >
      <Card className="bg-white/95 border-slate-200 shadow-sm">
        <CardContent className="p-6">
          {isLoading ? (
            <div className="flex justify-center p-12"><Loader2 className="h-8 w-8 animate-spin text-indigo-600" /></div>
          ) : fetchError ? (
             <ErrorWithLink message={fetchError} />
          ) : (
            <div className="space-y-8">
                 {/* Klasör Alanı */}
                 <div>
                    <h3 className="text-lg font-semibold mb-4 flex items-center gap-2 text-slate-900">
                        {currentFolder && (
                            <Button variant="outline" size="icon" onClick={() => setCurrentFolder(null)} className="h-8 w-8 text-slate-600 border-slate-200 hover:bg-slate-50">
                                <ArrowLeft className="h-4 w-4" />
                            </Button>
                        )}
                        <FolderIcon className="h-5 w-5 text-amber-500"/>
                        {currentFolder ? `Klasör: ${currentFolder.name}` : 'Klasörler'}
                    </h3>
                     {!currentFolder && filteredFolders.length === 0 ? (
                        <p className="text-sm text-slate-500">Henüz klasör oluşturulmamış.</p>
                     ) : filteredFolders.length > 0 ? (
                        <div className="grid grid-cols-2 sm:grid-cols-3 md:grid-cols-4 lg:grid-cols-6 gap-4">
                            {filteredFolders.map(folder => (
                                <div key={folder.id} className="relative group">
                                     <Button 
                                        variant="outline" 
                                        className="w-full h-24 flex-col gap-2 bg-white border-slate-200 hover:border-indigo-300 hover:bg-indigo-50/40"
                                        onClick={() => setCurrentFolder({id: folder.id, name: folder.name})}
                                    >
                                        <FolderIcon className="h-8 w-8 text-amber-500"/>
                                        <span className="truncate text-slate-800">{folder.name}</span>
                                    </Button>
                                    <AlertDialog>
                                        <AlertDialogTrigger asChild>
                                             <Button variant="destructive" size="icon" className="absolute top-1 right-1 h-7 w-7 opacity-100 md:opacity-0 md:group-hover:opacity-100 transition-opacity">
                                                <Trash2 className="h-3.5 w-3.5"/>
                                            </Button>
                                        </AlertDialogTrigger>
                                        <AlertDialogContent className="bg-white border-slate-200 text-slate-900">
                                             <AlertDialogHeader>
                                                <AlertDialogTitle>Klasörü Sil</AlertDialogTitle>
                                                <AlertDialogDescription className="text-slate-600">"{folder.name}" klasörünü silmek istediğinize emin misiniz? İçindeki görseller ana dizine taşınacaktır.</AlertDialogDescription>
                                            </AlertDialogHeader>
                                            <AlertDialogFooter>
                                                <AlertDialogCancel>İptal</AlertDialogCancel>
                                                <AlertDialogAction onClick={() => handleDeleteFolder(folder.id)} className="bg-red-600 hover:bg-red-500 text-white">Evet, Sil</AlertDialogAction>
                                            </AlertDialogFooter>
                                        </AlertDialogContent>
                                    </AlertDialog>
                                </div>
                            ))}
                        </div>
                     ) : null}
                 </div>

                 <div className="border-t border-slate-200 pt-8">
                     <h3 className="text-lg font-semibold mb-4 flex items-center gap-2 text-slate-900">
                        <ImageIcon className="h-5 w-5 text-cyan-600"/>
                        Görseller ({filteredImages.length})
                    </h3>
                    {filteredImages.length === 0 ? (
                        <div className="text-center py-16 text-slate-500 border-2 border-dashed border-slate-200 rounded-2xl bg-slate-50/50">
                            <UploadCloud className="mx-auto h-12 w-12 text-slate-400"/>
                            <h3 className="mt-4 text-lg font-semibold text-slate-700">Bu klasörde görsel yok.</h3>
                        </div>
                    ) : (
                        <div className="grid grid-cols-1 sm:grid-cols-2 md:grid-cols-3 lg:grid-cols-4 gap-6">
                            {filteredImages.map((image) => (
                                <Card key={image.id} className="flex flex-col overflow-hidden bg-white border-slate-200 shadow-sm">
                                    <div className="relative aspect-video w-full bg-slate-100 cursor-pointer" onClick={() => setFullscreenImage(image)}>
                                        <Image src={transformGoogleDriveImageUrl(image.url)} alt={image.title || 'Yüklenen görsel'} fill unoptimized className="object-cover" />
                                        <div className="absolute inset-0 bg-black/40 opacity-0 hover:opacity-100 transition-opacity flex items-center justify-center">
                                            <Expand className="h-8 w-8 text-white"/>
                                        </div>
                                    </div>
                                    <CardHeader className="flex-grow">
                                        <CardTitle className="line-clamp-2 text-base text-slate-900">{image.title}</CardTitle>
                                    </CardHeader>
                                    <CardFooter className="flex justify-end gap-1 mt-auto bg-slate-50 border-t border-slate-100 p-2">
                                        <Button variant="ghost" size="sm" onClick={() => handleOpenDialog(image)} className="text-slate-700"><FilePenLine className="mr-1.5 h-4 w-4"/>Düzenle</Button>
                                        <DropdownMenu>
                                            <DropdownMenuTrigger asChild>
                                                <Button variant="ghost" size="icon" className="h-9 w-9 text-slate-500"><MoreHorizontal className="h-4 w-4"/></Button>
                                            </DropdownMenuTrigger>
                                            <DropdownMenuContent align="end" className="bg-white border-slate-200 text-slate-900">
                                                <DropdownMenuItem onClick={() => { setMovingImageId(image.id); setIsMoveDialogOpen(true); }}>
                                                    <Move className="mr-2 h-4 w-4"/> Taşı
                                                </DropdownMenuItem>
                                                <DropdownMenuItem onClick={() => copyToClipboard(image.url)}><Copy className="mr-2 h-4 w-4"/> URL Kopyala</DropdownMenuItem>
                                                <DropdownMenuItem onClick={() => handleDownload(image.url, image.title)}><Download className="mr-2 h-4 w-4"/> İndir</DropdownMenuItem>
                                                <DropdownMenuSeparator />
                                                <AlertDialog>
                                                    <AlertDialogTrigger asChild>
                                                        <div className="relative flex cursor-pointer select-none items-center rounded-sm px-2 py-1.5 text-sm outline-none transition-colors focus:bg-rose-50 text-rose-600 hover:bg-rose-50 w-full">
                                                            <Trash2 className="mr-2 h-4 w-4" /> Sil
                                                        </div>
                                                    </AlertDialogTrigger>
                                                    <AlertDialogContent className="bg-white border-slate-200 text-slate-900">
                                                        <AlertDialogHeader>
                                                            <AlertDialogTitle>Emin misiniz?</AlertDialogTitle>
                                                            <AlertDialogDescription className="text-slate-600">"{image.title}" başlıklı görseli silmek istediğinizden emin misiniz?</AlertDialogDescription>
                                                        </AlertDialogHeader>
                                                        <AlertDialogFooter>
                                                            <AlertDialogCancel>İptal</AlertDialogCancel>
                                                            <AlertDialogAction onClick={() => handleDeleteImage(image.id)} className="bg-red-600 hover:bg-red-500 text-white">Evet, Sil</AlertDialogAction>
                                                        </AlertDialogFooter>
                                                    </AlertDialogContent>
                                                </AlertDialog>
                                            </DropdownMenuContent>
                                        </DropdownMenu>
                                    </CardFooter>
                                </Card>
                            ))}
                        </div>
                    )}
                 </div>
            </div>
          )}
        </CardContent>
      </Card>
      
      {/* Dialogs */}
      <Dialog open={isEditorOpen} onOpenChange={setIsEditorOpen}>
        <DialogContent className="bg-white border-slate-200 text-slate-900 max-w-lg">
            <DialogHeader>
              <DialogTitle>
                {editingImage?.id ? "Görseli Düzenle" : "Yeni Görsel Ekle"}
              </DialogTitle>
              <DialogDescription className="text-slate-500">
                Bilgisayarınızdan dosya yükleyin veya Google Drive / doğrudan görsel bağlantısı ekleyin.
              </DialogDescription>
            </DialogHeader>

            <div className="flex rounded-xl bg-slate-100 p-1 border border-slate-200 gap-1 my-1">
              <button
                type="button"
                onClick={() => setUploadMode('file')}
                className={cn(
                  "flex-1 py-1.5 text-xs font-bold rounded-lg transition-all flex items-center justify-center gap-1.5 cursor-pointer",
                  uploadMode === 'file' ? "bg-indigo-600 text-white shadow" : "text-slate-600 hover:text-slate-900"
                )}
              >
                <Upload className="w-3.5 h-3.5" /> Bilgisayardan Yükle
              </button>
              <button
                type="button"
                onClick={() => setUploadMode('url')}
                className={cn(
                  "flex-1 py-1.5 text-xs font-bold rounded-lg transition-all flex items-center justify-center gap-1.5 cursor-pointer",
                  uploadMode === 'url' ? "bg-indigo-600 text-white shadow" : "text-slate-600 hover:text-slate-900"
                )}
              >
                <Link2 className="w-3.5 h-3.5" /> Google Drive / Web Linki
              </button>
            </div>

            <div className="grid gap-4 py-2">
              <div className="space-y-2">
                <Label htmlFor="image-title">Başlık</Label>
                <Input
                  id="image-title"
                  value={editingImage?.title || ""}
                  onChange={(e) =>
                    setEditingImage(prev => ({ ...prev, title: e.target.value }))
                  }
                  placeholder="Görsel başlığı girin..."
                  required
                  className="bg-white border-slate-200"
                />
              </div>

              {uploadMode === 'file' ? (
                <div className="space-y-2">
                  <Label htmlFor="image-file">Görsel Dosyası {editingImage?.id ? '(Değiştirmek istemiyorsanız boş bırakın)' : ''}</Label>
                  <Input
                    id="image-file"
                    type="file"
                    accept="image/png, image/jpeg, image/gif, image/webp"
                    onChange={(e) => setFile(e.target.files?.[0] || null)}
                    required={!editingImage?.id}
                    className="bg-white border-slate-200"
                  />
                </div>
              ) : (
                <div className="space-y-3">
                  <div className="space-y-2">
                    <div className="flex items-center justify-between">
                      <Label htmlFor="image-url">Google Drive veya Görsel URL Bağlantısı</Label>
                      {isGoogleDriveUrl(urlInput) && (
                        <span className="text-[11px] font-bold text-emerald-700 bg-emerald-50 border border-emerald-200 px-2 py-0.5 rounded-full flex items-center gap-1">
                          ✓ Drive Görseli Aktif
                        </span>
                      )}
                    </div>
                    <Input
                      id="image-url"
                      type="text"
                      value={urlInput}
                      onChange={(e) => {
                        setUrlInput(e.target.value);
                        setUrlPreviewError(false);
                      }}
                      placeholder="Google Drive paylaşım linki veya https://... yapıştırın"
                      className="bg-white border-slate-200 text-xs font-mono"
                    />
                  </div>

                  <div className="p-3 bg-blue-50 border border-blue-200 rounded-xl text-xs space-y-1">
                    <div className="flex items-center gap-1.5 font-bold text-blue-800">
                      <Info className="w-4 h-4 text-blue-600 flex-shrink-0" />
                      <span>Google Drive ile Görsel Ekleme:</span>
                    </div>
                    <p className="text-slate-700 leading-relaxed pl-5">
                      Drive'daki görsele sağ tıklayıp <strong>"Paylaş" ➔ "Bağlantıyı Kopyala"</strong> diyerek linki doğrudan yapıştırabilirsiniz. Sistem otomatik olarak doğrudan görsel formatına dönüştürür.
                    </p>
                    <p className="text-amber-700 font-medium pl-5 text-[11px]">
                      ⚠️ <strong>Önemli:</strong> Drive dosya erişimini mutlaka <em>"Bağlantıya sahip olan herkes: Görüntüleyen"</em> olarak ayarlayın.
                    </p>
                  </div>

                  {urlInput && (
                    <div className="space-y-1.5">
                      <Label className="text-xs font-semibold text-slate-600">Canlı Önizleme</Label>
                      <div className="relative aspect-video max-h-48 rounded-xl overflow-hidden border border-slate-200 bg-slate-50 flex items-center justify-center">
                        {!urlPreviewError ? (
                          <img
                            src={transformGoogleDriveImageUrl(urlInput)}
                            alt="Önizleme"
                            className="w-full h-full object-contain"
                            onError={() => setUrlPreviewError(true)}
                          />
                        ) : (
                          <div className="p-4 text-center flex flex-col items-center gap-1">
                            <AlertTriangle className="w-6 h-6 text-amber-500" />
                            <p className="text-xs font-bold text-amber-700">Görsel Yüklenemedi</p>
                            <p className="text-[11px] text-slate-500">
                              Lütfen Google Drive dosya izinlerini ("Bağlantıya sahip olan herkes") kontrol edin.
                            </p>
                          </div>
                        )}
                      </div>
                    </div>
                  )}
                </div>
              )}
            </div>

            <DialogFooter>
              <DialogClose asChild>
                <Button type="button" variant="outline">
                  İptal
                </Button>
              </DialogClose>
              <Button 
                onClick={handleSaveImage} 
                className="bg-indigo-600 hover:bg-indigo-500 text-white"
                disabled={
                  isSaving || 
                  !editingImage?.title || 
                  (uploadMode === 'file' ? (!file && !editingImage?.id) : (!urlInput.trim() && !editingImage?.id))
                }
              >
                {isSaving && <Loader2 className="mr-2 h-4 w-4 animate-spin" />}
                Kaydet
              </Button>
            </DialogFooter>
        </DialogContent>
      </Dialog>
      
       <Dialog open={isFolderCreatorOpen} onOpenChange={setIsFolderCreatorOpen}>
            <DialogContent className="bg-white border-slate-200 text-slate-900">
                <DialogHeader>
                    <DialogTitle>Yeni Klasör Oluştur</DialogTitle>
                    <DialogDescription className="text-slate-500">Görsellerinizi düzenlemek için yeni bir klasör oluşturun.</DialogDescription>
                </DialogHeader>
                <div className="py-4"><Label htmlFor="folder-name">Klasör Adı</Label><Input id="folder-name" value={newFolderName} onChange={e => setNewFolderName(e.target.value)} className="mt-1.5 bg-white border-slate-200" /></div>
                <DialogFooter><DialogClose asChild><Button variant="outline">İptal</Button></DialogClose><Button onClick={handleCreateFolder} disabled={isSaving || !newFolderName.trim()} className="bg-indigo-600 hover:bg-indigo-500 text-white">Oluştur</Button></DialogFooter>
            </DialogContent>
        </Dialog>
        
        <Dialog open={isMoveDialogOpen} onOpenChange={setIsMoveDialogOpen}>
            <DialogContent className="bg-white border-slate-200 text-slate-900">
                <DialogHeader><DialogTitle>Görseli Taşı</DialogTitle><DialogDescription className="text-slate-500">Görseli taşımak istediğiniz klasörü seçin.</DialogDescription></DialogHeader>
                <div className="py-4 space-y-2">
                     <Button variant="outline" className="w-full justify-start border-slate-200" onClick={() => handleMoveImage(null)}>
                        <FolderIcon className="mr-2 h-4 w-4 text-amber-500"/> Ana Dizin (Klasörsüz)
                    </Button>
                    {folders.map(folder => (
                        <Button key={folder.id} variant="ghost" className="w-full justify-start hover:bg-slate-100" onClick={() => handleMoveImage(folder.id)}>
                            <FolderIcon className="mr-2 h-4 w-4 text-amber-500"/> {folder.name}
                        </Button>
                    ))}
                </div>
            </DialogContent>
        </Dialog>

      <Dialog open={!!fullscreenImage} onOpenChange={(open) => !open && setFullscreenImage(null)}>
        <DialogContent ref={fullscreenRef} className="max-w-7xl w-full h-[90vh] bg-black/90 backdrop-blur-md border-0 p-4">
            {fullscreenImage && (
                <div className="relative w-full h-full flex flex-col">
                    <DialogHeader className="flex flex-row justify-between items-center mb-2 text-white p-2 bg-black/30 rounded-t-lg">
                      <DialogTitle className="font-bold">{fullscreenImage.title}</DialogTitle>
                       <DialogDescription className="sr-only">Görsel önizlemesi.</DialogDescription>
                      <div className="flex items-center gap-2">
                        <Button variant="ghost" size="icon" onClick={() => handleDownload(fullscreenImage!.url, fullscreenImage!.title)}><Download className="h-5 w-5"/></Button>
                        <FullscreenToggle elementRef={fullscreenRef} />
                      </div>
                    </DialogHeader>
                    <div className="relative flex-1">
                        <Image src={transformGoogleDriveImageUrl(fullscreenImage.url)} alt={fullscreenImage.title} fill unoptimized className="object-contain" />
                    </div>
                </div>
            )}
        </DialogContent>
      </Dialog>
       <BulkImageUploadDialog
        isOpen={isBulkUploadOpen}
        onOpenChange={setIsBulkUploadOpen}
        onSave={handleBulkSave}
      />
    </TeacherShell>
  );
}
