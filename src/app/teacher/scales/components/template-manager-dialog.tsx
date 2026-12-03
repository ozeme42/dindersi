'use client';

import { useEffect, useMemo, useState } from 'react';
import {
  Dialog,
  DialogClose,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from '@/components/ui/dialog';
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
} from '@/components/ui/alert-dialog';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Badge } from '@/components/ui/badge';
import { ScrollArea } from '@/components/ui/scroll-area';
import { cn } from '@/lib/utils';
import type { EvaluationScale } from '@/lib/types';
import type { ScaleTemplate } from '@/lib/scale-templates';
import { SCALE_TYPES, SCALE_TYPE_META, createColumnItem } from '../scale-utils';
import { CriteriaEditor } from './criteria-editor';
import {
  ArrowRight,
  Copy,
  Loader2,
  Plus,
  Save,
  Search,
  Settings,
  Trash2,
  X,
} from 'lucide-react';

type TemplateManagerDialogProps = {
  isOpen: boolean;
  onOpenChange: (open: boolean) => void;
  templates: ScaleTemplate[];
  onSave: (template: Partial<ScaleTemplate>) => Promise<{ success: boolean; id?: string }>;
  onDelete: (id: string) => Promise<void>;
  onUseTemplate?: (template: ScaleTemplate) => void;
  isSaving: boolean;
};

/**
 * Hazır ölçek şablonlarını düzenleme, çoğaltma ve yeni şablon ekleme penceresi.
 */
export function TemplateManagerDialog({
  isOpen,
  onOpenChange,
  templates,
  onSave,
  onDelete,
  onUseTemplate,
  isSaving,
}: TemplateManagerDialogProps) {
  const [searchQuery, setSearchQuery] = useState('');
  const [editingTemplate, setEditingTemplate] = useState<Partial<ScaleTemplate> | null>(null);

  useEffect(() => {
    if (!isOpen) return;
    setSearchQuery('');
    if (templates.length > 0 && !editingTemplate) {
      setEditingTemplate(JSON.parse(JSON.stringify(templates[0])));
    }
  }, [isOpen, templates, editingTemplate]);

  const filteredTemplates = useMemo(() => {
    const q = searchQuery.trim().toLocaleLowerCase('tr-TR');
    if (!q) return templates;
    return templates.filter(
      (t) =>
        t.name.toLocaleLowerCase('tr-TR').includes(q) ||
        (t.description || '').toLocaleLowerCase('tr-TR').includes(q)
    );
  }, [templates, searchQuery]);

  const handleCreateNew = () => {
    setEditingTemplate({
      id: `temp-${Date.now()}`,
      name: '',
      description: '',
      type: 'checklist',
      columns: [createColumnItem('Kriter 1', 'checklist')],
    });
  };

  const handleDuplicateTemplate = () => {
    if (!editingTemplate) return;
    setEditingTemplate({
      ...JSON.parse(JSON.stringify(editingTemplate)),
      id: `temp-${Date.now()}`,
      name: `${editingTemplate.name || 'Şablon'} (Kopya)`,
    });
  };

  const handleTypeChange = (nextType: EvaluationScale['type']) => {
    if (!editingTemplate) return;
    setEditingTemplate({
      ...editingTemplate,
      type: nextType,
      columns: (editingTemplate.columns || []).map((c) => ({
        ...c,
        type: nextType === 'points' ? 'number' : 'status',
      })),
    });
  };

  const handleSaveCurrent = async () => {
    if (!editingTemplate || !editingTemplate.name?.trim()) return;
    const res = await onSave(editingTemplate);
    if (res.success && res.id) {
      setEditingTemplate((prev) => (prev ? { ...prev, id: res.id } : prev));
    }
  };

  const isSavedRecord = Boolean(editingTemplate?.id && !editingTemplate.id.startsWith('temp-'));

  return (
    <Dialog open={isOpen} onOpenChange={onOpenChange}>
      <DialogContent className="max-w-5xl bg-white border-slate-200 text-slate-900 h-[88vh] flex flex-col p-0 overflow-hidden rounded-3xl">
        <DialogHeader className="px-6 py-4 border-b border-slate-200 bg-slate-50/90 shrink-0">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div>
              <DialogTitle className="text-xl font-black text-slate-900 flex items-center gap-2.5">
                <span className="w-9 h-9 rounded-xl bg-indigo-600 text-white flex items-center justify-center shadow-sm">
                  <Settings className="w-4 h-4" />
                </span>
                Şablon Yönetimi
              </DialogTitle>
              <DialogDescription className="text-xs sm:text-sm text-slate-500 mt-0.5">
                Sık kullandığınız kriter setlerini şablon olarak saklayın ve tek tıkla sınıflara uygulayın.
              </DialogDescription>
            </div>
            <Button
              type="button"
              size="sm"
              onClick={handleCreateNew}
              className="bg-indigo-600 hover:bg-indigo-500 text-white font-bold rounded-xl h-9 px-3.5 cursor-pointer"
            >
              <Plus className="w-4 h-4 mr-1.5" /> Yeni Şablon
            </Button>
          </div>
        </DialogHeader>

        <div className="flex-1 overflow-hidden flex flex-col md:flex-row">
          {/* SOL: ŞABLON LİSTESİ */}
          <div className="w-full md:w-80 border-b md:border-b-0 md:border-r border-slate-200 flex flex-col bg-slate-50/60 shrink-0">
            <div className="p-3 border-b border-slate-200">
              <div className="relative">
                <Search className="w-3.5 h-3.5 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
                <Input
                  value={searchQuery}
                  onChange={(e) => setSearchQuery(e.target.value)}
                  placeholder="Şablon ara..."
                  className="pl-8 pr-8 h-9 text-xs bg-white border-slate-200 rounded-xl"
                />
                {searchQuery && (
                  <button
                    type="button"
                    onClick={() => setSearchQuery('')}
                    className="absolute right-2.5 top-1/2 -translate-y-1/2 text-slate-400 hover:text-slate-700 cursor-pointer"
                  >
                    <X className="w-3.5 h-3.5" />
                  </button>
                )}
              </div>
            </div>

            <ScrollArea className="flex-1 max-h-48 md:max-h-none">
              <div className="p-2.5 space-y-1.5">
                {filteredTemplates.length > 0 ? (
                  filteredTemplates.map((t) => {
                    const meta = SCALE_TYPE_META[t.type];
                    const isSelected = editingTemplate?.id === t.id;
                    return (
                      <button
                        key={t.id}
                        type="button"
                        onClick={() => setEditingTemplate(JSON.parse(JSON.stringify(t)))}
                        className={cn(
                          'w-full text-left p-3 rounded-2xl border transition-all cursor-pointer',
                          isSelected
                            ? 'bg-white border-indigo-400 shadow-sm ring-1 ring-indigo-200'
                            : 'bg-transparent border-transparent hover:bg-white hover:border-slate-200'
                        )}
                      >
                        <div className="flex items-start justify-between gap-2">
                          <p className="font-bold text-xs sm:text-sm text-slate-900 line-clamp-1">{t.name}</p>
                          <Badge variant="outline" className="text-[10px] px-1.5 py-0 shrink-0 bg-slate-100 border-slate-200 text-slate-700">
                            {t.columns?.length || 0}
                          </Badge>
                        </div>
                        <div className="flex items-center gap-1.5 mt-1.5">
                          <span className={cn('inline-block w-2 h-2 rounded-full', meta.accentDotClass)} />
                          <span className="text-[11px] font-semibold text-slate-500">{meta.label}</span>
                        </div>
                      </button>
                    );
                  })
                ) : (
                  <p className="text-xs text-slate-500 text-center py-6 px-3">
                    Aramaya uygun şablon bulunamadı.
                  </p>
                )}
              </div>
            </ScrollArea>
          </div>

          {/* SAĞ: ŞABLON EDİTÖRÜ */}
          <div className="flex-1 overflow-y-auto p-6 bg-white">
            {editingTemplate ? (
              <div className="space-y-6">
                <div className="flex flex-wrap items-center justify-between gap-2 pb-4 border-b border-slate-100">
                  <div>
                    <h3 className="text-base font-black text-slate-900">
                      {editingTemplate.id?.startsWith('temp-') ? 'Yeni Şablon Tasarımı' : 'Şablon Detayları'}
                    </h3>
                    <p className="text-xs text-slate-500">
                      Şablon adını, türünü ve kriterlerini belirleyip kaydedin.
                    </p>
                  </div>
                  <div className="flex flex-wrap items-center gap-2">
                    {isSavedRecord && (
                      <Button
                        type="button"
                        size="sm"
                        variant="outline"
                        onClick={handleDuplicateTemplate}
                        className="h-8 text-xs font-bold border-slate-200 text-slate-700 rounded-xl cursor-pointer"
                      >
                        <Copy className="w-3.5 h-3.5 mr-1.5" /> Kopyala
                      </Button>
                    )}
                    {isSavedRecord && onUseTemplate && (
                      <Button
                        type="button"
                        size="sm"
                        onClick={() => onUseTemplate(editingTemplate as ScaleTemplate)}
                        className="h-8 text-xs font-bold bg-indigo-600 hover:bg-indigo-500 text-white rounded-xl cursor-pointer"
                      >
                        Bu Şablonla Ölçek Aç <ArrowRight className="w-3.5 h-3.5 ml-1" />
                      </Button>
                    )}
                  </div>
                </div>

                <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                  <div className="space-y-1.5">
                    <Label className="text-xs font-bold text-slate-700">Şablon Adı</Label>
                    <Input
                      value={editingTemplate.name || ''}
                      onChange={(e) => setEditingTemplate({ ...editingTemplate, name: e.target.value })}
                      className="bg-white border-slate-200 text-slate-900 h-10 rounded-xl font-semibold"
                      placeholder="Örn: Namaz Takibi"
                    />
                  </div>
                  <div className="space-y-1.5">
                    <Label className="text-xs font-bold text-slate-700">Açıklama</Label>
                    <Input
                      value={editingTemplate.description || ''}
                      onChange={(e) => setEditingTemplate({ ...editingTemplate, description: e.target.value })}
                      className="bg-white border-slate-200 text-slate-900 h-10 rounded-xl"
                      placeholder="Kısa kullanım notu..."
                    />
                  </div>
                </div>

                <div className="space-y-1.5">
                  <Label className="text-xs font-bold text-slate-700">Ölçek Türü</Label>
                  <div className="grid grid-cols-1 sm:grid-cols-3 gap-2">
                    {SCALE_TYPES.map((typeKey) => {
                      const meta = SCALE_TYPE_META[typeKey];
                      const active = editingTemplate.type === typeKey;
                      return (
                        <button
                          key={typeKey}
                          type="button"
                          onClick={() => handleTypeChange(typeKey)}
                          className={cn(
                            'p-2.5 rounded-xl border text-left transition-all cursor-pointer',
                            active
                              ? meta.activeButtonClass
                              : 'bg-white border-slate-200 text-slate-700 hover:border-slate-300'
                          )}
                        >
                          <p className="text-xs font-black">{meta.shortLabel}</p>
                        </button>
                      );
                    })}
                  </div>
                </div>

                <div className="pt-2 border-t border-slate-100">
                  <CriteriaEditor
                    columns={editingTemplate.columns || []}
                    scaleType={(editingTemplate.type as EvaluationScale['type']) || 'checklist'}
                    onChange={(nextCols) => setEditingTemplate({ ...editingTemplate, columns: nextCols })}
                  />
                </div>

                <div className="pt-4 border-t border-slate-200 flex flex-wrap items-center justify-between gap-2">
                  {isSavedRecord ? (
                    <AlertDialog>
                      <AlertDialogTrigger asChild>
                        <Button
                          type="button"
                          variant="ghost"
                          className="text-rose-600 hover:bg-rose-50 hover:text-rose-700 rounded-xl cursor-pointer"
                        >
                          <Trash2 className="w-4 h-4 mr-1.5" /> Şablonu Sil
                        </Button>
                      </AlertDialogTrigger>
                      <AlertDialogContent className="bg-white border-slate-200 text-slate-900 rounded-2xl">
                        <AlertDialogHeader>
                          <AlertDialogTitle>Şablon silinsin mi?</AlertDialogTitle>
                          <AlertDialogDescription className="text-slate-600">
                            "{editingTemplate.name}" şablonu listeden kaldırılacaktır. Mevcut oluşturulmuş ölçekleriniz etkilenmez.
                          </AlertDialogDescription>
                        </AlertDialogHeader>
                        <AlertDialogFooter>
                          <AlertDialogCancel>Vazgeç</AlertDialogCancel>
                          <AlertDialogAction
                            onClick={async () => {
                              if (!editingTemplate.id) return;
                              await onDelete(editingTemplate.id);
                              setEditingTemplate(null);
                            }}
                            className="bg-rose-600 hover:bg-rose-500 text-white"
                          >
                            Evet, Sil
                          </AlertDialogAction>
                        </AlertDialogFooter>
                      </AlertDialogContent>
                    </AlertDialog>
                  ) : (
                    <div />
                  )}

                  <Button
                    type="button"
                    onClick={handleSaveCurrent}
                    disabled={isSaving || !editingTemplate.name?.trim()}
                    className="bg-emerald-600 hover:bg-emerald-500 text-white font-bold rounded-xl px-6 h-10 cursor-pointer disabled:opacity-40"
                  >
                    {isSaving ? <Loader2 className="w-4 h-4 animate-spin mr-2" /> : <Save className="w-4 h-4 mr-2" />}
                    Şablonu Kaydet
                  </Button>
                </div>
              </div>
            ) : (
              <div className="h-full flex flex-col items-center justify-center text-center text-slate-500 space-y-3 py-12">
                <Settings className="w-12 h-12 text-slate-300" />
                <p className="text-sm font-semibold">Sol taraftan bir şablon seçin veya yeni bir tane oluşturun.</p>
                <Button type="button" variant="outline" onClick={handleCreateNew} className="rounded-xl cursor-pointer">
                  <Plus className="w-4 h-4 mr-1.5" /> Yeni Şablon Oluştur
                </Button>
              </div>
            )}
          </div>
        </div>

        <DialogFooter className="px-6 py-3.5 bg-slate-50 border-t border-slate-200 shrink-0">
          <DialogClose asChild>
            <Button type="button" variant="outline" className="border-slate-200 text-slate-700 bg-white rounded-xl cursor-pointer">
              Kapat
            </Button>
          </DialogClose>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}
