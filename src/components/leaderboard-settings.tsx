'use client';

import { useState, useEffect, useCallback } from 'react';
import {
  Trophy, Loader2, Palmtree, Gift, Settings, Save, Plus, Trash2,
  FilePenLine, RotateCcw, Hammer, Calculator, X, Sparkles, Check, Megaphone,
} from 'lucide-react';
import { Button } from '@/components/ui/button';
import { Badge } from '@/components/ui/badge';
import { Tabs, TabsContent, TabsList, TabsTrigger } from '@/components/ui/tabs';
import {
  Dialog, DialogContent, DialogDescription, DialogHeader, DialogTitle, DialogTrigger, DialogFooter,
} from '@/components/ui/dialog';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Switch } from '@/components/ui/switch';
import { Textarea } from '@/components/ui/textarea';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select';
import { useToast } from '@/hooks/use-toast';
import { cn } from '@/lib/utils';
import { format } from 'date-fns';
import { tr } from 'date-fns/locale';
import {
  getLeaderboardSettings,
  saveLeaderboardSettings,
  finishHolidayAndStartSeason,
  startHolidayMode,
  undoLastSeasonAction,
  getAnnouncements,
  createAnnouncement,
  deleteAnnouncement,
  updateAnnouncement,
  repairAllStudentScores,
  saveApprovalSetting,
} from '@/app/leaderboard/actions';

const formatIsoToLocalInput = (isoString: string | null | undefined) => {
  if (!isoString) return '';
  try {
    const date = new Date(isoString);
    if (isNaN(date.getTime())) return '';
    const offset = date.getTimezoneOffset() * 60000;
    return new Date(date.getTime() - offset).toISOString().slice(0, 16);
  } catch {
    return '';
  }
};

const toIsoOrNull = (localInput: string) => {
  if (!localInput) return null;
  const d = new Date(localInput);
  return isNaN(d.getTime()) ? null : d.toISOString();
};

export function LeaderboardSettingsPanel({
  active = true,
  onSettingsChange,
}: {
  active?: boolean;
  onSettingsChange?: () => void;
}) {
  const { toast } = useToast();

  const [isLoading, setIsLoading] = useState(true);
  const [settings, setSettings] = useState({
    seasonName: '',
    holidayMode: false,
    holidayMessage: '',
    rewards: { first: 500, second: 250, third: 100 },
    seasonStartDate: '',
    seasonEndDate: '',
    scoreCalculationStartDate: '',
    requireApproval: true,
  });
  const [newSeasonName, setNewSeasonName] = useState('');

  // Inline confirmations (no ugly native confirm/alert popups)
  const [confirmAction, setConfirmAction] = useState<'holiday' | 'new_season' | 'undo' | null>(null);

  // Loading flags
  const [isSavingGeneral, setIsSavingGeneral] = useState(false);
  const [isSavingApproval, setIsSavingApproval] = useState(false);
  const [isSeasonBusy, setIsSeasonBusy] = useState(false);
  const [isRepairing, setIsRepairing] = useState(false);

  // Announcements state
  const [announcements, setAnnouncements] = useState<any[]>([]);
  const [annForm, setAnnForm] = useState({ id: '', title: '', content: '', category: 'general' });
  const [loadingAnn, setLoadingAnn] = useState(false);

  const fetchAnnouncements = useCallback(async (categoryOverride: string = 'general') => {
    setLoadingAnn(true);
    const res = await getAnnouncements(categoryOverride);
    if (res.success && res.data) {
      setAnnouncements(res.data);
    }
    setLoadingAnn(false);
  }, []);

  const loadSettings = useCallback(async () => {
    setIsLoading(true);
    const data = await getLeaderboardSettings();
    if (data) {
      setSettings({
        seasonName: data.seasonName || 'Liderlik Tablosu',
        holidayMode: Boolean(data.holidayMode),
        holidayMessage: data.holidayMessage || '',
        rewards: data.rewards || { first: 500, second: 250, third: 100 },
        seasonStartDate: formatIsoToLocalInput(data.seasonStartDate),
        seasonEndDate: formatIsoToLocalInput(data.seasonEndDate),
        scoreCalculationStartDate: formatIsoToLocalInput(data.scoreCalculationStartDate),
        requireApproval: data.requireApproval ?? true,
      });
      if (!data.holidayMode) {
        setNewSeasonName('');
      }
    }
    setConfirmAction(null);
    setIsLoading(false);
  }, []);

  useEffect(() => {
    if (active) {
      loadSettings();
      fetchAnnouncements('general');
    }
  }, [active, loadSettings, fetchAnnouncements]);

  const handleSaveGeneral = async () => {
    setIsSavingGeneral(true);
    const res = await saveLeaderboardSettings({
      seasonName: settings.seasonName.trim() || 'Liderlik Tablosu',
      seasonStartDate: toIsoOrNull(settings.seasonStartDate),
      seasonEndDate: toIsoOrNull(settings.seasonEndDate),
    });
    setIsSavingGeneral(false);
    if (res.success) {
      toast({ title: 'Kaydedildi', description: 'Sezon adı ve tarihler güncellendi.' });
      onSettingsChange?.();
    } else {
      toast({ title: 'Hata', description: res.error, variant: 'destructive' });
    }
  };

  const handleToggleApproval = async (checked: boolean) => {
    const prev = settings.requireApproval;
    setSettings((s) => ({ ...s, requireApproval: checked }));
    setIsSavingApproval(true);
    const res = await saveApprovalSetting(checked);
    setIsSavingApproval(false);
    if (res.success) {
      toast({
        title: 'Kayıt Ayarı Güncellendi',
        description: checked
          ? 'Yeni kayıtlar öğretmen/yönetici onayı bekleyecek.'
          : 'Yeni kayıtlar otomatik onaylı açılacak.',
      });
      onSettingsChange?.();
    } else {
      setSettings((s) => ({ ...s, requireApproval: prev }));
      toast({ title: 'Hata', description: res.error, variant: 'destructive' });
    }
  };

  const handleStartHoliday = async () => {
    setIsSeasonBusy(true);
    const res = await startHolidayMode(
      settings.seasonName || 'Liderlik Tablosu',
      settings.holidayMessage || 'İyi tatiller! Yeni sezon yakında başlıyor.'
    );
    setIsSeasonBusy(false);
    setConfirmAction(null);
    if (res.success) {
      toast({ title: 'Tatil Modu Açıldı 🌴', description: res.message });
      await loadSettings();
      onSettingsChange?.();
    } else {
      toast({ title: 'Hata', description: res.error, variant: 'destructive' });
    }
  };

  const handleFinishHoliday = async () => {
    const targetName = newSeasonName.trim();
    if (!targetName) {
      toast({ title: 'Eksik Bilgi', description: 'Yeni sezon için bir ad yazın.', variant: 'destructive' });
      return;
    }
    setIsSeasonBusy(true);
    const res = await finishHolidayAndStartSeason(targetName, settings.rewards);
    setIsSeasonBusy(false);
    setConfirmAction(null);
    if (res.success) {
      toast({ title: 'Yeni Sezon Başladı 🏆', description: res.message });
      await loadSettings();
      onSettingsChange?.();
    } else {
      toast({ title: 'Hata', description: res.error, variant: 'destructive' });
    }
  };

  const handleRepairScores = async () => {
    const isoDate = toIsoOrNull(settings.scoreCalculationStartDate);
    if (!isoDate) {
      toast({
        title: 'Tarih Seçin',
        description: 'Lütfen puanların hangi tarihten itibaren hesaplanacağını seçin.',
        variant: 'destructive',
      });
      return;
    }
    setIsRepairing(true);
    const res = await repairAllStudentScores(isoDate);
    setIsRepairing(false);
    if (res.success) {
      toast({ title: 'Puanlar Eşitlendi ✅', description: res.message });
      onSettingsChange?.();
    } else {
      toast({ title: 'Hata', description: res.error, variant: 'destructive' });
    }
  };

  const handleUndo = async () => {
    setIsSeasonBusy(true);
    const res = await undoLastSeasonAction();
    setIsSeasonBusy(false);
    setConfirmAction(null);
    if (res.success) {
      toast({ title: 'Geri Alındı', description: res.message });
      await loadSettings();
      onSettingsChange?.();
    } else {
      toast({ title: 'Hata', description: res.error, variant: 'destructive' });
    }
  };

  const handleAnnouncementSubmit = async () => {
    if (!annForm.title.trim() || !annForm.content.trim()) {
      toast({ title: 'Eksik Bilgi', description: 'Başlık ve mesajı doldurun.', variant: 'destructive' });
      return;
    }
    setLoadingAnn(true);
    const res = annForm.id
      ? await updateAnnouncement(annForm.id, {
          title: annForm.title.trim(),
          content: annForm.content.trim(),
          category: annForm.category,
        })
      : await createAnnouncement({
          title: annForm.title.trim(),
          content: annForm.content.trim(),
          category: annForm.category as 'general' | 'exam',
        });

    if (res.success) {
      toast({ title: annForm.id ? 'Duyuru Güncellendi' : 'Duyuru Yayınlandı' });
      setAnnForm((f) => ({ id: '', title: '', content: '', category: f.category }));
      await fetchAnnouncements(annForm.category);
    } else {
      toast({ title: 'Hata', description: res.error, variant: 'destructive' });
    }
    setLoadingAnn(false);
  };

  const handleDeleteAnnouncement = async (id: string) => {
    const res = await deleteAnnouncement(id);
    if (res.success) {
      toast({ title: 'Duyuru Silindi' });
      await fetchAnnouncements(annForm.category);
    } else {
      toast({ title: 'Hata', description: res.error, variant: 'destructive' });
    }
  };

  if (isLoading) {
    return (
      <div className="flex items-center justify-center py-14">
        <Loader2 className="h-8 w-8 animate-spin text-amber-500" />
      </div>
    );
  }

  return (
    <div className="space-y-4">
      {/* Mevcut Durum Özeti */}
      <div
        className={cn(
          'rounded-2xl p-3.5 border-2 flex items-center justify-between gap-3',
          settings.holidayMode
            ? 'bg-orange-50 border-orange-200 text-orange-900'
            : 'bg-emerald-50 border-emerald-200 text-emerald-950'
        )}
      >
        <div className="flex items-center gap-2.5 min-w-0">
          <div
            className={cn(
              'w-9 h-9 rounded-xl flex items-center justify-center shrink-0',
              settings.holidayMode ? 'bg-orange-500 text-white' : 'bg-emerald-500 text-white'
            )}
          >
            {settings.holidayMode ? <Palmtree className="w-4 h-4" /> : <Sparkles className="w-4 h-4" />}
          </div>
          <div className="min-w-0">
            <p className="text-[10px] font-extrabold uppercase tracking-wider opacity-75">
              {settings.holidayMode ? 'Tatil Modu Aktif' : 'Aktif Sezon'}
            </p>
            <p className="font-black text-sm truncate">{settings.seasonName || 'Liderlik Tablosu'}</p>
          </div>
        </div>
        <Badge
          className={cn(
            'shrink-0 border-0 font-extrabold',
            settings.holidayMode ? 'bg-orange-500 text-white' : 'bg-emerald-600 text-white'
          )}
        >
          {settings.holidayMode ? 'Tatil' : 'Yayında'}
        </Badge>
      </div>

      <Tabs defaultValue="season" className="w-full">
        <TabsList className="grid w-full grid-cols-3 bg-slate-100 p-1 rounded-2xl mb-4 h-auto">
          <TabsTrigger value="season" className="rounded-xl py-2 text-xs sm:text-sm font-extrabold">
            Sezon
          </TabsTrigger>
          <TabsTrigger value="actions" className="rounded-xl py-2 text-xs sm:text-sm font-extrabold">
            Dönem & Puan
          </TabsTrigger>
          <TabsTrigger value="announcements" className="rounded-xl py-2 text-xs sm:text-sm font-extrabold">
            Duyurular
          </TabsTrigger>
        </TabsList>

        {/* TAB 1: GÜNLÜK SEZON AYARLARI */}
        <TabsContent value="season" className="space-y-4 mt-0">
          <div className="bg-slate-50/80 border-2 border-slate-200/80 rounded-2xl p-4 space-y-4">
            <div className="space-y-1.5">
              <Label className="text-slate-800 font-extrabold text-xs uppercase tracking-wide">
                Sezon Başlığı
              </Label>
              <Input
                value={settings.seasonName}
                onChange={(e) => setSettings({ ...settings, seasonName: e.target.value })}
                className="bg-white border-2 border-slate-200 h-11 rounded-xl font-bold"
                placeholder="Örn: 2026-2027 1. Dönem"
              />
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <div className="space-y-1.5">
                <div className="flex items-center justify-between">
                  <Label className="text-xs font-bold text-slate-600">Başlangıç (Opsiyonel)</Label>
                  {settings.seasonStartDate && (
                    <button
                      type="button"
                      onClick={() => setSettings({ ...settings, seasonStartDate: '' })}
                      className="text-[11px] font-bold text-slate-400 hover:text-rose-500"
                    >
                      Temizle
                    </button>
                  )}
                </div>
                <Input
                  type="datetime-local"
                  value={settings.seasonStartDate}
                  onChange={(e) => setSettings({ ...settings, seasonStartDate: e.target.value })}
                  className="bg-white border-2 border-slate-200 text-xs rounded-xl"
                />
              </div>

              <div className="space-y-1.5">
                <div className="flex items-center justify-between">
                  <Label className="text-xs font-bold text-slate-600">Bitiş / Geri Sayım</Label>
                  {settings.seasonEndDate && (
                    <button
                      type="button"
                      onClick={() => setSettings({ ...settings, seasonEndDate: '' })}
                      className="text-[11px] font-bold text-slate-400 hover:text-rose-500"
                    >
                      Temizle
                    </button>
                  )}
                </div>
                <Input
                  type="datetime-local"
                  value={settings.seasonEndDate}
                  onChange={(e) => setSettings({ ...settings, seasonEndDate: e.target.value })}
                  className="bg-white border-2 border-slate-200 text-xs rounded-xl"
                />
              </div>
            </div>

            <p className="text-[11px] text-slate-500 font-medium">
              Bitiş tarihi girildiğinde liderlik sayfasının üstünde otomatik geri sayım sayacı görünür.
            </p>

            <Button
              onClick={handleSaveGeneral}
              disabled={isSavingGeneral}
              className="w-full h-11 rounded-xl font-black bg-sky-600 hover:bg-sky-700 text-white"
            >
              {isSavingGeneral ? (
                <Loader2 className="mr-2 h-4 w-4 animate-spin" />
              ) : (
                <Save className="mr-2 h-4 w-4" />
              )}
              Sezon Bilgilerini Kaydet
            </Button>
          </div>

          {/* Tek Tıkla Kayıt Onayı */}
          <div className="flex items-center justify-between gap-4 p-4 rounded-2xl bg-white border-2 border-slate-200/80">
            <div>
              <Label htmlFor="lb-approval-switch" className="font-extrabold text-slate-900 text-sm">
                Yeni Öğrenci Kayıt Onayı
              </Label>
              <p className="text-xs text-slate-500 mt-0.5">
                Açıkken yeni üye olan öğrenciler öğretmen onayı bekler. Değişiklik anında kaydedilir.
              </p>
            </div>
            <div className="flex items-center gap-2 shrink-0">
              {isSavingApproval && <Loader2 className="w-4 h-4 animate-spin text-sky-600" />}
              <Switch
                id="lb-approval-switch"
                checked={settings.requireApproval}
                onCheckedChange={handleToggleApproval}
                disabled={isSavingApproval}
              />
            </div>
          </div>
        </TabsContent>

        {/* TAB 2: DÖNEM KAPATMA, TATİL & PUAN EŞİTLEME */}
        <TabsContent value="actions" className="space-y-4 mt-0">
          {!settings.holidayMode ? (
            <div className="p-4 rounded-2xl bg-orange-50/70 border-2 border-orange-200 space-y-3">
              <div className="flex items-center gap-2 text-orange-800 font-black text-sm">
                <Palmtree className="w-4 h-4" />
                <span>Sezonu Bitir &amp; Tatile Geç</span>
              </div>
              <p className="text-xs text-slate-600 leading-relaxed">
                Mevcut tablo <b>Şampiyonlar Arşivi</b>&apos;ne kaydedilir ve tüm öğrencilerin puanı sıfırlanarak tatil dönemi başlar.
              </p>
              <Input
                value={settings.holidayMessage}
                onChange={(e) => setSettings({ ...settings, holidayMessage: e.target.value })}
                className="bg-white border-2 border-orange-200 rounded-xl text-sm"
                placeholder="Tatil mesajı (Örn: İyi tatiller!)"
              />

              {confirmAction === 'holiday' ? (
                <div className="bg-white border-2 border-orange-300 rounded-xl p-3 space-y-2.5">
                  <p className="text-xs font-extrabold text-orange-900">
                    Tüm puanlar sıfırlanıp tatil moduna geçilsin mi?
                  </p>
                  <div className="flex gap-2">
                    <Button
                      size="sm"
                      onClick={handleStartHoliday}
                      disabled={isSeasonBusy}
                      className="flex-1 bg-orange-600 hover:bg-orange-700 text-white font-extrabold rounded-lg"
                    >
                      {isSeasonBusy ? <Loader2 className="w-3.5 h-3.5 animate-spin mr-1" /> : <Check className="w-3.5 h-3.5 mr-1" />}
                      Evet, Tatile Geç
                    </Button>
                    <Button
                      size="sm"
                      variant="outline"
                      onClick={() => setConfirmAction(null)}
                      className="rounded-lg font-bold"
                    >
                      İptal
                    </Button>
                  </div>
                </div>
              ) : (
                <Button
                  onClick={() => setConfirmAction('holiday')}
                  className="w-full bg-orange-500 hover:bg-orange-600 text-white font-extrabold rounded-xl"
                >
                  <Palmtree className="mr-2 h-4 w-4" /> Sezonu Arşivle &amp; Tatile Geç
                </Button>
              )}
            </div>
          ) : (
            <div className="p-4 rounded-2xl bg-emerald-50/70 border-2 border-emerald-200 space-y-3">
              <div className="flex items-center gap-2 text-emerald-800 font-black text-sm">
                <Trophy className="w-4 h-4" />
                <span>Tatili Bitir &amp; Yeni Sezonu Başlat</span>
              </div>
              <div className="space-y-1.5">
                <Label className="text-xs font-bold text-slate-700">Yeni Sezon Adı</Label>
                <Input
                  value={newSeasonName}
                  onChange={(e) => setNewSeasonName(e.target.value)}
                  className="bg-white border-2 border-emerald-200 rounded-xl font-bold"
                  placeholder="Örn: 2026-2027 2. Dönem"
                />
              </div>
              <div className="bg-white p-3 rounded-xl border border-emerald-200 space-y-2">
                <Label className="text-xs font-extrabold text-emerald-700 flex items-center gap-1.5">
                  <Gift className="w-3.5 h-3.5" /> Tatil İlk 3 Başlangıç Ödülü (XP)
                </Label>
                <div className="grid grid-cols-3 gap-2">
                  {[
                    { key: 'first' as const, label: '1. Ödülü' },
                    { key: 'second' as const, label: '2. Ödülü' },
                    { key: 'third' as const, label: '3. Ödülü' },
                  ].map((r) => (
                    <div key={r.key}>
                      <span className="text-[10px] font-bold text-slate-500 block text-center mb-1">
                        {r.label}
                      </span>
                      <Input
                        type="number"
                        value={settings.rewards[r.key]}
                        onChange={(e) =>
                          setSettings({
                            ...settings,
                            rewards: { ...settings.rewards, [r.key]: Number(e.target.value) || 0 },
                          })
                        }
                        className="text-center h-9 font-bold rounded-lg"
                      />
                    </div>
                  ))}
                </div>
              </div>

              {confirmAction === 'new_season' ? (
                <div className="bg-white border-2 border-emerald-300 rounded-xl p-3 space-y-2.5">
                  <p className="text-xs font-extrabold text-emerald-900">
                    Tatil kupası arşivlenip &quot;{newSeasonName || 'Yeni Sezon'}&quot; başlatılsın mı?
                  </p>
                  <div className="flex gap-2">
                    <Button
                      size="sm"
                      onClick={handleFinishHoliday}
                      disabled={isSeasonBusy}
                      className="flex-1 bg-emerald-600 hover:bg-emerald-700 text-white font-extrabold rounded-lg"
                    >
                      {isSeasonBusy && <Loader2 className="w-3.5 h-3.5 animate-spin mr-1" />}
                      Evet, Başlat
                    </Button>
                    <Button
                      size="sm"
                      variant="outline"
                      onClick={() => setConfirmAction(null)}
                      className="rounded-lg font-bold"
                    >
                      İptal
                    </Button>
                  </div>
                </div>
              ) : (
                <Button
                  onClick={() => setConfirmAction('new_season')}
                  className="w-full bg-emerald-600 hover:bg-emerald-700 text-white font-extrabold rounded-xl"
                >
                  <Trophy className="mr-2 h-4 w-4" /> Yeni Sezonu Başlat
                </Button>
              )}
            </div>
          )}

          {/* Tek Adımda Puan Eşitleme */}
          <div className="p-4 rounded-2xl bg-sky-50/70 border-2 border-sky-200 space-y-3">
            <div className="flex items-center justify-between gap-2">
              <div className="flex items-center gap-2 text-sky-900 font-black text-sm">
                <Hammer className="w-4 h-4 text-sky-600" />
                <span>Puanları Yeniden Hesapla</span>
              </div>
              {settings.seasonStartDate && (
                <button
                  type="button"
                  onClick={() =>
                    setSettings((s) => ({ ...s, scoreCalculationStartDate: s.seasonStartDate }))
                  }
                  className="text-[11px] font-extrabold text-sky-700 bg-white border border-sky-200 hover:bg-sky-100 px-2.5 py-1 rounded-lg"
                >
                  Sezon Başlangıcını Kullan
                </button>
              )}
            </div>
            <p className="text-xs text-slate-600">
              Seçtiğiniz tarihten sonraki tüm XP kayıtları yeniden toplanır ve öğrenci puanları otomatik eşitlenir.
            </p>
            <div className="space-y-1.5">
              <Label className="text-xs font-bold text-slate-700 flex items-center gap-1.5">
                <Calculator className="w-3.5 h-3.5 text-sky-600" /> Başlangıç Tarihi
              </Label>
              <Input
                type="datetime-local"
                value={settings.scoreCalculationStartDate}
                onChange={(e) =>
                  setSettings({ ...settings, scoreCalculationStartDate: e.target.value })
                }
                className="bg-white border-2 border-sky-200 text-xs rounded-xl"
              />
            </div>
            <Button
              onClick={handleRepairScores}
              disabled={isRepairing}
              className="w-full bg-sky-600 hover:bg-sky-700 text-white font-extrabold rounded-xl"
            >
              {isRepairing ? (
                <Loader2 className="mr-2 h-4 w-4 animate-spin" />
              ) : (
                <Settings className="mr-2 h-4 w-4" />
              )}
              Tarihi Kaydet ve Puanları Eşitle
            </Button>
          </div>

          {/* Geri Alma */}
          <div className="p-3.5 rounded-2xl border-2 border-dashed border-rose-200 bg-rose-50/40">
            {confirmAction === 'undo' ? (
              <div className="space-y-2">
                <p className="text-xs font-extrabold text-rose-800">
                  Son sezon/tatil işlemi iptal edilip yedek puanlar geri yüklensin mi?
                </p>
                <div className="flex gap-2">
                  <Button
                    size="sm"
                    onClick={handleUndo}
                    disabled={isSeasonBusy}
                    className="bg-rose-600 hover:bg-rose-700 text-white font-bold rounded-lg"
                  >
                    {isSeasonBusy && <Loader2 className="w-3.5 h-3.5 animate-spin mr-1" />}
                    Evet, Geri Al
                  </Button>
                  <Button
                    size="sm"
                    variant="outline"
                    onClick={() => setConfirmAction(null)}
                    className="rounded-lg font-bold"
                  >
                    Vazgeç
                  </Button>
                </div>
              </div>
            ) : (
              <div className="flex items-center justify-between gap-3">
                <div>
                  <p className="text-xs font-extrabold text-rose-700">Yanlış dönem işlemi mi yaptınız?</p>
                  <p className="text-[11px] text-slate-500">Son sezon/tatil geçişini ve puanları geri yükler.</p>
                </div>
                <Button
                  variant="outline"
                  size="sm"
                  onClick={() => setConfirmAction('undo')}
                  className="border-rose-200 text-rose-600 hover:bg-rose-100 font-extrabold rounded-xl shrink-0"
                >
                  <RotateCcw className="w-3.5 h-3.5 mr-1.5" /> Geri Al
                </Button>
              </div>
            )}
          </div>
        </TabsContent>

        {/* TAB 3: DUYURULAR */}
        <TabsContent value="announcements" className="space-y-4 mt-0">
          <div className="p-4 bg-slate-50 rounded-2xl border-2 border-slate-200/80 space-y-3">
            <div className="flex justify-between items-center">
              <h4 className="text-sm font-black text-slate-900 flex items-center gap-1.5">
                <Megaphone className="w-4 h-4 text-indigo-600" />
                {annForm.id ? 'Duyuruyu Düzenle' : 'Yeni Duyuru Yayınla'}
              </h4>
              {annForm.id && (
                <Button
                  variant="ghost"
                  size="sm"
                  onClick={() => setAnnForm({ id: '', title: '', content: '', category: annForm.category })}
                  className="h-7 text-xs text-slate-500"
                >
                  Vazgeç <X className="ml-1 h-3 w-3" />
                </Button>
              )}
            </div>
            <div className="flex gap-2">
              <Input
                placeholder="Duyuru başlığı..."
                value={annForm.title}
                onChange={(e) => setAnnForm({ ...annForm, title: e.target.value })}
                className="bg-white border-2 border-slate-200 rounded-xl"
              />
              <Select
                value={annForm.category}
                onValueChange={(newCategory) => {
                  setAnnForm((f) => ({ ...f, category: newCategory }));
                  fetchAnnouncements(newCategory);
                }}
              >
                <SelectTrigger className="w-[115px] bg-white border-2 border-slate-200 rounded-xl font-bold">
                  <SelectValue />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value="general">Genel</SelectItem>
                  <SelectItem value="exam">Sınav</SelectItem>
                </SelectContent>
              </Select>
            </div>
            <Textarea
              placeholder="Öğrencilere duyurulacak mesaj..."
              value={annForm.content}
              onChange={(e) => setAnnForm({ ...annForm, content: e.target.value })}
              className="bg-white border-2 border-slate-200 rounded-xl min-h-[70px]"
            />
            <Button
              onClick={handleAnnouncementSubmit}
              disabled={loadingAnn}
              className={cn(
                'w-full h-10 text-xs font-extrabold rounded-xl text-white',
                annForm.id ? 'bg-amber-500 hover:bg-amber-600' : 'bg-emerald-600 hover:bg-emerald-700'
              )}
            >
              {loadingAnn ? (
                <Loader2 className="mr-2 h-3.5 w-3.5 animate-spin" />
              ) : annForm.id ? (
                <Save className="mr-2 h-3.5 w-3.5" />
              ) : (
                <Plus className="mr-2 h-3.5 w-3.5" />
              )}
              {annForm.id ? 'Değişiklikleri Kaydet' : 'Duyuruyu Yayınla'}
            </Button>
          </div>

          <div className="space-y-2 max-h-[250px] overflow-y-auto pr-1">
            {announcements.length === 0 ? (
              <p className="text-center text-slate-400 text-sm font-semibold py-6">
                Bu kategoride henüz duyuru yok.
              </p>
            ) : (
              announcements.map((ann) => (
                <div
                  key={ann.id}
                  className={cn(
                    'flex justify-between items-start gap-2 p-3 rounded-2xl border-2 transition-colors',
                    annForm.id === ann.id
                      ? 'bg-indigo-50 border-indigo-300'
                      : 'bg-white border-slate-200/80'
                  )}
                >
                  <div
                    className="flex-grow min-w-0 cursor-pointer"
                    onClick={() =>
                      setAnnForm({
                        id: ann.id,
                        title: ann.title,
                        content: ann.content,
                        category: ann.category,
                      })
                    }
                  >
                    <div className="font-extrabold text-slate-900 text-sm truncate">{ann.title}</div>
                    <div className="text-xs text-slate-500 mt-0.5 line-clamp-2">{ann.content}</div>
                    <div className="text-[10px] font-bold text-slate-400 mt-1">
                      {format(new Date(ann.createdAt), 'd MMM HH:mm', { locale: tr })}
                    </div>
                  </div>
                  <div className="flex gap-1 shrink-0">
                    <Button
                      size="icon"
                      variant="ghost"
                      className="h-8 w-8 rounded-xl"
                      onClick={() =>
                        setAnnForm({
                          id: ann.id,
                          title: ann.title,
                          content: ann.content,
                          category: ann.category,
                        })
                      }
                    >
                      <FilePenLine className="h-3.5 w-3.5 text-amber-600" />
                    </Button>
                    <Button
                      size="icon"
                      variant="ghost"
                      className="h-8 w-8 rounded-xl"
                      onClick={() => handleDeleteAnnouncement(ann.id)}
                    >
                      <Trash2 className="h-3.5 w-3.5 text-rose-500" />
                    </Button>
                  </div>
                </div>
              ))
            )}
          </div>
        </TabsContent>
      </Tabs>
    </div>
  );
}

export function LeaderboardSettingsDialog({ onSettingsChange }: { onSettingsChange?: () => void }) {
  const [open, setOpen] = useState(false);

  return (
    <Dialog open={open} onOpenChange={setOpen}>
      <DialogTrigger asChild>
        <Button
          variant="outline"
          size="sm"
          className="bg-white border-2 border-indigo-200 text-indigo-700 hover:bg-indigo-50 rounded-xl font-extrabold gap-1.5"
        >
          <Settings className="h-4 w-4" /> Ayarlar
        </Button>
      </DialogTrigger>
      <DialogContent className="bg-white border-2 border-slate-200 text-slate-900 sm:max-w-xl max-h-[90vh] overflow-y-auto rounded-3xl">
        <DialogHeader>
          <DialogTitle className="text-xl flex items-center gap-2 font-headline font-black">
            <Trophy className="h-5 w-5 text-amber-500" /> Liderlik Ayarları
          </DialogTitle>
          <DialogDescription className="text-slate-500 font-semibold">
            Sezon adını, tarihleri, duyuruları ve dönem işlemlerini kolayca yönetin.
          </DialogDescription>
        </DialogHeader>

        <LeaderboardSettingsPanel active={open} onSettingsChange={onSettingsChange} />

        <DialogFooter>
          <Button variant="outline" onClick={() => setOpen(false)} className="rounded-xl font-bold">
            Kapat
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}
