
"use client";

import { useState, useEffect, useCallback } from "react";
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
  Video,
  Search,
} from "lucide-react";
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
  DialogFooter,
  DialogClose,
} from "@/components/ui/dialog";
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
import { Label } from "@/components/ui/label";
import { Input } from "@/components/ui/input";
import { Textarea } from "@/components/ui/textarea";
import { useToast } from "@/hooks/use-toast";
import { useAuth } from "@/context/auth-context";
import { getVideos, addOrUpdateVideo, deleteVideo } from "./actions";
import type { VideoAsset } from "@/lib/types";
import { formatDistanceToNow } from "date-fns";
import { tr } from 'date-fns/locale';
import { TeacherShell } from "@/components/teacher-shell";

function VideoEditorDialog({
  isOpen,
  onOpenChange,
  video,
  onSave,
  isSaving,
}: {
  isOpen: boolean;
  onOpenChange: (open: boolean) => void;
  video: Partial<VideoAsset> | null;
  onSave: (data: Partial<VideoAsset>) => void;
  isSaving: boolean;
}) {
  const [formData, setFormData] = useState<Partial<VideoAsset>>({});

  useEffect(() => {
    setFormData(video || { title: "", description: "", url: "" });
  }, [video, isOpen]);

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    onSave(formData);
  };

  return (
    <Dialog open={isOpen} onOpenChange={onOpenChange}>
      <DialogContent className="bg-white border-slate-200 text-slate-900">
        <form onSubmit={handleSubmit}>
          <DialogHeader>
            <DialogTitle>
              {video?.id ? "Videoyu Düzenle" : "Yeni Video Ekle"}
            </DialogTitle>
          </DialogHeader>
          <div className="grid gap-4 py-4">
            <div className="space-y-2">
              <Label htmlFor="video-title">Başlık</Label>
              <Input
                id="video-title"
                value={formData.title || ""}
                onChange={(e) =>
                  setFormData({ ...formData, title: e.target.value })
                }
                required
                className="bg-white border-slate-200"
              />
            </div>
            <div className="space-y-2">
              <Label htmlFor="video-url">Video URL</Label>
              <Input
                id="video-url"
                value={formData.url || ""}
                onChange={(e) =>
                  setFormData({ ...formData, url: e.target.value })
                }
                required
                placeholder="https://www.youtube.com/embed/..."
                className="bg-white border-slate-200"
              />
            </div>
            <div className="space-y-2">
              <Label htmlFor="video-description">Açıklama (İsteğe Bağlı)</Label>
              <Textarea
                id="video-description"
                value={formData.description || ""}
                onChange={(e) =>
                  setFormData({ ...formData, description: e.target.value })
                }
                className="bg-white border-slate-200"
              />
            </div>
          </div>
          <DialogFooter>
            <DialogClose asChild>
              <Button type="button" variant="outline">
                İptal
              </Button>
            </DialogClose>
            <Button type="submit" disabled={isSaving} className="bg-indigo-600 hover:bg-indigo-500 text-white">
              {isSaving && <Loader2 className="mr-2 h-4 w-4 animate-spin" />}
              Kaydet
            </Button>
          </DialogFooter>
        </form>
      </DialogContent>
    </Dialog>
  );
}

export default function VideoLibraryPage() {
  const [videos, setVideos] = useState<VideoAsset[]>([]);
  const [isLoading, setIsLoading] = useState(true);
  const [isSaving, setIsSaving] = useState(false);
  const [isEditorOpen, setIsEditorOpen] = useState(false);
  const [editingVideo, setEditingVideo] = useState<Partial<VideoAsset> | null>(null);
  const [searchQuery, setSearchQuery] = useState("");
  const { toast } = useToast();
  const { user } = useAuth();

  const fetchVideos = useCallback(async () => {
    if (!user) return;
    setIsLoading(true);
    const result = await getVideos(user.uid);
    if (result.success) {
      setVideos(result.data || []);
    } else {
      toast({ title: "Hata", description: result.error, variant: "destructive" });
    }
    setIsLoading(false);
  }, [user, toast]);

  useEffect(() => {
    fetchVideos();
  }, [fetchVideos]);

  const handleOpenDialog = (video: Partial<VideoAsset> | null = null) => {
    setEditingVideo(video);
    setIsEditorOpen(true);
  };

  const handleSaveVideo = async (data: Partial<VideoAsset>) => {
    if (!user) return;
    setIsSaving(true);
    const result = await addOrUpdateVideo({ ...data, teacherId: user.uid });
    if (result.success) {
      toast({ title: "Başarılı", description: "Video kaydedildi." });
      fetchVideos();
      setIsEditorOpen(false);
    } else {
      toast({ title: "Hata", description: result.error, variant: "destructive" });
    }
    setIsSaving(false);
  };

  const handleDeleteVideo = async (videoId: string) => {
    const result = await deleteVideo(videoId);
    if (result.success) {
      toast({ title: "Başarılı", description: "Video silindi." });
      fetchVideos();
    } else {
      toast({ title: "Hata", description: result.error, variant: "destructive" });
    }
  };

  const filteredVideos = videos.filter((v) => {
    const q = searchQuery.trim().toLowerCase();
    if (!q) return true;
    return (
      (v.title || "").toLowerCase().includes(q) ||
      (v.description || "").toLowerCase().includes(q)
    );
  });

  return (
    <TeacherShell
      title="Video Arşivi"
      subtitle="Derslerde kullanmak üzere videolarınızı ekleyin ve yönetin."
      icon={<Video className="h-6 w-6 text-indigo-600" />}
      rightActions={
        <Button onClick={() => handleOpenDialog()} size="sm" className="bg-indigo-600 hover:bg-indigo-500 text-white">
          <PlusCircle className="mr-2 h-4 w-4" /> Yeni Video Ekle
        </Button>
      }
    >
      <Card className="bg-white/95 border-slate-200 shadow-sm">
        <CardHeader className="border-b border-slate-100 bg-slate-50/70">
          <div className="relative max-w-md">
            <Search className="absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4 text-slate-400" />
            <Input
              placeholder="Video başlığı veya açıklamasında ara..."
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              className="pl-9 bg-white border-slate-200 text-slate-900"
            />
          </div>
        </CardHeader>
        <CardContent className="p-6">
          {isLoading ? (
            <div className="flex justify-center p-12">
              <Loader2 className="h-8 w-8 animate-spin text-indigo-600" />
            </div>
          ) : filteredVideos.length === 0 ? (
            <div className="text-center py-16 text-slate-500 border-2 border-dashed border-slate-200 rounded-2xl bg-slate-50/50">
                <Video className="mx-auto h-12 w-12 text-slate-400"/>
                <h3 className="mt-4 text-lg font-semibold text-slate-700">
                  {videos.length === 0 ? "Henüz video eklenmemiş." : "Aramayla eşleşen video bulunamadı."}
                </h3>
                <p className="mt-1 text-sm">
                  {videos.length === 0 ? '"Yeni Video Ekle" butonuna tıklayarak başlayın.' : "Farklı bir arama kelimesi deneyebilirsiniz."}
                </p>
            </div>
          ) : (
            <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
              {filteredVideos.map((video) => (
                <Card key={video.id} className="flex flex-col bg-white border-slate-200 shadow-sm">
                  <CardHeader>
                    <CardTitle className="line-clamp-2 text-slate-900">{video.title}</CardTitle>
                    <CardDescription className="text-xs text-slate-500">
                        {video.createdAt ? formatDistanceToNow(new Date(video.createdAt), { addSuffix: true, locale: tr }) : ''}
                    </CardDescription>
                  </CardHeader>
                  <CardContent className="flex-grow">
                    <p className="text-sm text-slate-600 line-clamp-3">
                      {video.description || "Açıklama girilmemiş."}
                    </p>
                  </CardContent>
                  <CardFooter className="flex justify-end gap-2 border-t border-slate-100 bg-slate-50/50 pt-3">
                    <Button
                      variant="outline"
                      size="sm"
                      onClick={() => handleOpenDialog(video)}
                      className="border-slate-200 text-slate-700"
                    >
                      <FilePenLine className="mr-1.5 h-4 w-4" />
                      Düzenle
                    </Button>
                    <AlertDialog>
                        <AlertDialogTrigger asChild>
                            <Button variant="outline" size="sm" className="text-rose-600 hover:text-rose-700 hover:bg-rose-50 border-rose-200">
                                <Trash2 className="mr-1.5 h-4 w-4" /> Sil
                            </Button>
                        </AlertDialogTrigger>
                        <AlertDialogContent className="bg-white border-slate-200 text-slate-900">
                            <AlertDialogHeader>
                                <AlertDialogTitle>Emin misiniz?</AlertDialogTitle>
                                <AlertDialogDescription className="text-slate-600">
                                    "{video.title}" başlıklı videoyu silmek istediğinizden emin misiniz? Bu işlem geri alınamaz.
                                </AlertDialogDescription>
                            </AlertDialogHeader>
                            <AlertDialogFooter>
                                <AlertDialogCancel>İptal</AlertDialogCancel>
                                <AlertDialogAction onClick={() => handleDeleteVideo(video.id)} className="bg-red-600 hover:bg-red-500 text-white">Evet, Sil</AlertDialogAction>
                            </AlertDialogFooter>
                        </AlertDialogContent>
                    </AlertDialog>
                  </CardFooter>
                </Card>
              ))}
            </div>
          )}
        </CardContent>
      </Card>
      <VideoEditorDialog
        isOpen={isEditorOpen}
        onOpenChange={setIsEditorOpen}
        video={editingVideo}
        onSave={handleSaveVideo}
        isSaving={isSaving}
      />
    </TeacherShell>
  );
}
