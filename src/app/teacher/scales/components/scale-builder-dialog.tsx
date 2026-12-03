'use client';

import { useEffect, useMemo, useState } from 'react';
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from '@/components/ui/dialog';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Badge } from '@/components/ui/badge';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select';
import { cn } from '@/lib/utils';
import type { Course, EvaluationScale, EvaluationScaleColumn, SchoolClass } from '@/lib/types';
import type { ScaleTemplate } from '@/lib/scale-templates';
import {
  SCALE_TYPES,
  SCALE_TYPE_META,
  createColumnItem,
  parseScaleNameParts,
} from '../scale-utils';
import { CriteriaEditor } from './criteria-editor';
import { Check, Copy, Edit3, Loader2, PlusCircle, Settings, Sparkles } from 'lucide-react';

export type ScaleBuilderMode = 'create' | 'edit' | 'duplicate';

export type ScaleBuilderSubmitPayload =
  | {
      mode: 'create' | 'duplicate';
      baseName: string;
      classId: string;
      className: string;
      branches: string[];
      courseId: string;
      type: EvaluationScale['type'];
      columns: EvaluationScaleColumn[];
    }
  | {
      mode: 'edit';
      scaleId: string;
      fullName: string;
      courseId: string;
      type: EvaluationScale['type'];
      columns: EvaluationScaleColumn[];
    };

type ScaleBuilderDialogProps = {
  isOpen: boolean;
  onOpenChange: (open: boolean) => void;
  mode: ScaleBuilderMode;
  targetScale?: EvaluationScale | null;
  initialTemplate?: ScaleTemplate | null;
  allClasses: SchoolClass[];
  allCourses: Course[];
  templates: ScaleTemplate[];
  defaultClassId?: string;
  defaultBranch?: string;
  isSaving: boolean;
  onOpenTemplates: () => void;
  onSubmit: (payload: ScaleBuilderSubmitPayload) => Promise<void>;
};

/**
 * Yeni ölçek oluşturma, mevcut ölçeği düzenleme ve başka şubelere çoğaltma penceresi.
 */
export function ScaleBuilderDialog({
  isOpen,
  onOpenChange,
  mode,
  targetScale,
  initialTemplate,
  allClasses,
  allCourses,
  templates,
  defaultClassId,
  defaultBranch,
  isSaving,
  onOpenTemplates,
  onSubmit,
}: ScaleBuilderDialogProps) {
  const [classId, setClassId] = useState('');
  const [selectedBranches, setSelectedBranches] = useState<string[]>([]);
  const [courseId, setCourseId] = useState('');
  const [scaleName, setScaleName] = useState('');
  const [scaleType, setScaleType] = useState<EvaluationScale['type']>('checklist');
  const [columns, setColumns] = useState<EvaluationScaleColumn[]>([]);
  const [activeTemplateId, setActiveTemplateId] = useState<string>('none');
  const [originalClassBranchSuffix, setOriginalClassBranchSuffix] = useState<string | null>(null);

  const selectedClass = useMemo(
    () => allClasses.find((c) => c.id === classId),
    [allClasses, classId]
  );

  const availableCourses = useMemo(
    () => allCourses.filter((c) => !classId || c.classId === classId || !c.classId),
    [allCourses, classId]
  );

  // Dialog her açıldığında veya hedef ölçek değiştiğinde formu sıfırla / doldur
  useEffect(() => {
    if (!isOpen) return;

    if ((mode === 'edit' || mode === 'duplicate') && targetScale) {
      const parsed = parseScaleNameParts(targetScale.name);
      const initialClassId = targetScale.classId || defaultClassId || allClasses[0]?.id || '';
      const cls = allClasses.find((c) => c.id === initialClassId);

      setClassId(initialClassId);
      setCourseId(targetScale.courseId || '');
      setScaleName(mode === 'duplicate' ? parsed.baseName : parsed.baseName);
      setScaleType(targetScale.type || 'checklist');
      setColumns(
        (targetScale.columns || []).map((col) => ({
          ...col,
          // Çoğaltmada yeni ID üret, düzenlemede var olan öğrenci notlarını korumak için aynı ID kalsın
          id: mode === 'duplicate' ? `col_${Date.now()}_${Math.random().toString(36).slice(2, 6)}` : col.id,
        }))
      );
      setActiveTemplateId('none');
      setOriginalClassBranchSuffix(parsed.classBranch);

      if (mode === 'duplicate') {
        const clsBranches = cls?.branches || [];
        const preselect = clsBranches.filter((b) => b !== parsed.branchName);
        setSelectedBranches(preselect.length > 0 ? [preselect[0]] : parsed.branchName ? [parsed.branchName] : []);
      } else {
        setSelectedBranches(parsed.branchName ? [parsed.branchName] : []);
      }
      return;
    }

    // Create modu
    const initialClassId = defaultClassId || allClasses[0]?.id || '';
    const cls = allClasses.find((c) => c.id === initialClassId);
    const matchingCourses = allCourses.filter((c) => !initialClassId || c.classId === initialClassId || !c.classId);

    setClassId(initialClassId);
    if (defaultBranch && defaultBranch !== 'all' && cls?.branches?.includes(defaultBranch)) {
      setSelectedBranches([defaultBranch]);
    } else if (cls?.branches && cls.branches.length > 0) {
      setSelectedBranches([cls.branches[0]]);
    } else {
      setSelectedBranches([]);
    }
    setCourseId(matchingCourses[0]?.id || '');
    if (initialTemplate) {
      setScaleName(initialTemplate.name.split(' (')[0]);
      setScaleType(initialTemplate.type);
      setColumns(
        (initialTemplate.columns || []).map((c, idx) => ({
          id: `col_${Date.now()}_${idx}`,
          name: c.name,
          type: initialTemplate.type === 'points' ? 'number' : 'status',
        }))
      );
      setActiveTemplateId(initialTemplate.id);
    } else {
      setScaleName('');
      setScaleType('checklist');
      setColumns([createColumnItem('Kriter 1', 'checklist')]);
      setActiveTemplateId('none');
    }
    setOriginalClassBranchSuffix(null);
  }, [isOpen, mode, targetScale, initialTemplate, allClasses, allCourses, defaultClassId, defaultBranch]);

  const handleClassChange = (nextClassId: string) => {
    setClassId(nextClassId);
    const cls = allClasses.find((c) => c.id === nextClassId);
    setSelectedBranches(cls?.branches?.length ? [cls.branches[0]] : []);
    const nextCourses = allCourses.filter((c) => c.classId === nextClassId || !c.classId);
    if (!nextCourses.some((c) => c.id === courseId)) {
      setCourseId(nextCourses[0]?.id || '');
    }
  };

  const toggleBranch = (branch: string) => {
    setSelectedBranches((prev) =>
      prev.includes(branch) ? prev.filter((b) => b !== branch) : [...prev, branch]
    );
  };

  const handleSelectAllBranches = () => {
    const allBranches = selectedClass?.branches || [];
    if (selectedBranches.length === allBranches.length) {
      setSelectedBranches([]);
    } else {
      setSelectedBranches(allBranches);
    }
  };

  const handleApplyTemplate = (templateId: string) => {
    setActiveTemplateId(templateId);
    if (templateId === 'none') {
      setScaleName('');
      setScaleType('checklist');
      setColumns([createColumnItem('Kriter 1', 'checklist')]);
      return;
    }
    const found = templates.find((t) => t.id === templateId);
    if (!found) return;
    setScaleName(found.name.split(' (')[0]);
    setScaleType(found.type);
    setColumns(
      (found.columns || []).map((c, idx) => ({
        id: `col_${Date.now()}_${idx}`,
        name: c.name,
        type: found.type === 'points' ? 'number' : 'status',
      }))
    );
  };

  const handleTypeChange = (nextType: EvaluationScale['type']) => {
    setScaleType(nextType);
    setColumns((prev) =>
      prev.map((col) => ({
        ...col,
        type: nextType === 'points' ? 'number' : 'status',
      }))
    );
  };

  const canSubmit = useMemo(() => {
    const hasName = scaleName.trim().length >= 2;
    const hasCourse = Boolean(courseId);
    const hasColumns = scaleType === 'tally' || columns.length > 0;
    if (mode === 'edit') {
      return hasName && hasCourse && hasColumns;
    }
    return hasName && Boolean(selectedClass) && selectedBranches.length > 0 && hasCourse && hasColumns;
  }, [scaleName, courseId, scaleType, columns.length, mode, selectedClass, selectedBranches.length]);

  const handleSave = async () => {
    if (!canSubmit) return;
    if (mode === 'edit' && targetScale) {
      const fullName = originalClassBranchSuffix
        ? `${scaleName.trim()} (${originalClassBranchSuffix})`
        : scaleName.trim();
      await onSubmit({
        mode: 'edit',
        scaleId: targetScale.id,
        fullName,
        courseId,
        type: scaleType,
        columns,
      });
      return;
    }

    if (!selectedClass) return;
    await onSubmit({
      mode: mode === 'duplicate' ? 'duplicate' : 'create',
      baseName: scaleName.trim(),
      classId: selectedClass.id,
      className: selectedClass.name,
      branches: selectedBranches,
      courseId,
      type: scaleType,
      columns,
    });
  };

  const headerTitle =
    mode === 'edit'
      ? 'Ölçeği Düzenle'
      : mode === 'duplicate'
      ? 'Ölçeği Başka Şubelere Çoğalt'
      : 'Yeni Değerlendirme Ölçeği';

  const headerDesc =
    mode === 'edit'
      ? 'Ölçek adını, dersini ve kriterlerini güncelleyin. Mevcut öğrenci girişleri korunur.'
      : mode === 'duplicate'
      ? 'Seçtiğiniz kriterleri birden fazla şube için tek tıkla kopyalayın.'
      : 'Hazır şablon seçin veya sıfırdan oluşturup bir ya da daha fazla şubeye hemen tanımlayın.';

  return (
    <Dialog open={isOpen} onOpenChange={onOpenChange}>
      <DialogContent className="max-w-3xl bg-white border-slate-200 text-slate-900 max-h-[90vh] flex flex-col p-0 overflow-hidden rounded-3xl">
        <DialogHeader className="px-6 py-4 border-b border-slate-200 bg-slate-50/90 shrink-0">
          <DialogTitle className="text-xl font-black text-slate-900 flex items-center gap-2.5">
            <span className="w-9 h-9 rounded-xl bg-indigo-600 text-white flex items-center justify-center shadow-sm">
              {mode === 'edit' ? (
                <Edit3 className="w-4 h-4" />
              ) : mode === 'duplicate' ? (
                <Copy className="w-4 h-4" />
              ) : (
                <PlusCircle className="w-5 h-5" />
              )}
            </span>
            {headerTitle}
          </DialogTitle>
          <DialogDescription className="text-xs sm:text-sm text-slate-500">
            {headerDesc}
          </DialogDescription>
        </DialogHeader>

        <div className="flex-1 overflow-y-auto p-6 space-y-6">
          {/* ADIM 1: ŞABLON KARTLARI (Yalnızca oluşturma modunda) */}
          {mode === 'create' && (
            <div className="space-y-2.5">
              <div className="flex items-center justify-between gap-2">
                <Label className="text-xs font-bold uppercase tracking-wider text-indigo-700 flex items-center gap-1.5">
                  <Sparkles className="w-3.5 h-3.5" /> 1. Hazır Şablondan Başla (İsteğe Bağlı)
                </Label>
                <Button
                  type="button"
                  size="sm"
                  variant="ghost"
                  onClick={onOpenTemplates}
                  className="h-7 text-xs font-bold text-indigo-700 hover:bg-indigo-50 rounded-lg cursor-pointer"
                >
                  <Settings className="w-3.5 h-3.5 mr-1" /> Şablonları Yönet
                </Button>
              </div>
              <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-2">
                <button
                  type="button"
                  onClick={() => handleApplyTemplate('none')}
                  className={cn(
                    'text-left p-2.5 rounded-xl border transition-all cursor-pointer',
                    activeTemplateId === 'none'
                      ? 'bg-indigo-50 border-indigo-400 ring-1 ring-indigo-300'
                      : 'bg-slate-50/80 border-slate-200 hover:border-slate-300'
                  )}
                >
                  <p className="font-bold text-xs text-slate-900">Boş Ölçek</p>
                  <p className="text-[11px] text-slate-500 mt-0.5">Kriterleri kendiniz belirleyin</p>
                </button>
                {templates.map((tpl) => {
                  const meta = SCALE_TYPE_META[tpl.type];
                  const isActive = activeTemplateId === tpl.id;
                  return (
                    <button
                      key={tpl.id}
                      type="button"
                      onClick={() => handleApplyTemplate(tpl.id)}
                      className={cn(
                        'text-left p-2.5 rounded-xl border transition-all cursor-pointer',
                        isActive
                          ? 'bg-indigo-50 border-indigo-400 ring-1 ring-indigo-300'
                          : 'bg-white border-slate-200 hover:border-indigo-300 hover:bg-slate-50'
                      )}
                    >
                      <div className="flex items-center justify-between gap-1">
                        <span className="font-bold text-xs text-slate-900 truncate">{tpl.name}</span>
                        <Badge variant="outline" className={cn('text-[10px] px-1.5 py-0 shrink-0', meta.badgeClass)}>
                          {tpl.columns?.length || 0}
                        </Badge>
                      </div>
                      <p className="text-[11px] text-slate-500 truncate mt-0.5">{tpl.description || meta.label}</p>
                    </button>
                  );
                })}
              </div>
            </div>
          )}

          {/* ADIM 2: SINIF, ŞUBE(LER) VE DERS */}
          <div className="p-4 rounded-2xl bg-slate-50/90 border border-slate-200 space-y-4">
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              <div className="space-y-1.5">
                <Label className="text-xs font-bold text-slate-700">Sınıf</Label>
                {mode === 'edit' ? (
                  <div className="h-10 px-3 rounded-xl bg-white border border-slate-200 flex items-center text-sm font-semibold text-slate-700">
                    {originalClassBranchSuffix || selectedClass?.name || 'Mevcut Sınıf'}
                  </div>
                ) : (
                  <Select value={classId} onValueChange={handleClassChange}>
                    <SelectTrigger className="bg-white border-slate-200 text-slate-900 h-10 rounded-xl">
                      <SelectValue placeholder="Sınıf seçin..." />
                    </SelectTrigger>
                    <SelectContent className="bg-white border-slate-200 text-slate-900">
                      {allClasses.map((cls) => (
                        <SelectItem key={cls.id} value={cls.id}>
                          {cls.name}
                        </SelectItem>
                      ))}
                    </SelectContent>
                  </Select>
                )}
              </div>

              <div className="space-y-1.5">
                <Label className="text-xs font-bold text-slate-700">Ders</Label>
                <Select value={courseId} onValueChange={setCourseId}>
                  <SelectTrigger className="bg-white border-slate-200 text-slate-900 h-10 rounded-xl">
                    <SelectValue placeholder="Ders seçin..." />
                  </SelectTrigger>
                  <SelectContent className="bg-white border-slate-200 text-slate-900">
                    {availableCourses.map((course) => (
                      <SelectItem key={course.id} value={course.id}>
                        {course.title}
                      </SelectItem>
                    ))}
                  </SelectContent>
                </Select>
              </div>
            </div>

            {mode !== 'edit' && (
              <div className="space-y-2">
                <div className="flex items-center justify-between">
                  <Label className="text-xs font-bold text-slate-700">
                    Uygulanacak Şubeler ({selectedBranches.length} seçili)
                  </Label>
                  {selectedClass?.branches && selectedClass.branches.length > 1 && (
                    <button
                      type="button"
                      onClick={handleSelectAllBranches}
                      className="text-[11px] font-bold text-indigo-600 hover:underline cursor-pointer"
                    >
                      {selectedBranches.length === selectedClass.branches.length ? 'Seçimi Kaldır' : 'Tüm Şubeleri Seç'}
                    </button>
                  )}
                </div>
                {selectedClass?.branches && selectedClass.branches.length > 0 ? (
                  <div className="flex flex-wrap gap-2">
                    {selectedClass.branches.map((branch) => {
                      const active = selectedBranches.includes(branch);
                      return (
                        <button
                          key={branch}
                          type="button"
                          onClick={() => toggleBranch(branch)}
                          className={cn(
                            'px-3.5 py-1.5 rounded-xl border text-xs font-bold flex items-center gap-1.5 transition-all cursor-pointer',
                            active
                              ? 'bg-indigo-600 text-white border-indigo-600 shadow-xs'
                              : 'bg-white text-slate-700 border-slate-200 hover:border-indigo-300'
                          )}
                        >
                          {active && <Check className="w-3.5 h-3.5" />}
                          {selectedClass.name} - {branch}
                        </button>
                      );
                    })}
                  </div>
                ) : (
                  <p className="text-xs text-amber-700 bg-amber-50 border border-amber-200 rounded-xl px-3 py-2">
                    Bu sınıfa tanımlı şube bulunamadı.
                  </p>
                )}
              </div>
            )}
          </div>

          {/* ADIM 3: ÖLÇEK ADI VE TÜRÜ */}
          <div className="space-y-4">
            <div className="space-y-1.5">
              <Label htmlFor="builder-scale-name" className="text-xs font-bold text-slate-700">
                Ölçek Adı
              </Label>
              <Input
                id="builder-scale-name"
                value={scaleName}
                onChange={(e) => setScaleName(e.target.value)}
                placeholder="Örn: 1. Dönem Namaz Takibi veya Fatiha Ezberi"
                className="bg-white border-slate-200 text-slate-900 h-11 rounded-xl font-semibold"
              />
            </div>

            <div className="space-y-1.5">
              <Label className="text-xs font-bold text-slate-700">Değerlendirme Türü</Label>
              <div className="grid grid-cols-1 sm:grid-cols-3 gap-2">
                {SCALE_TYPES.map((typeKey) => {
                  const meta = SCALE_TYPE_META[typeKey];
                  const isSelected = scaleType === typeKey;
                  return (
                    <button
                      key={typeKey}
                      type="button"
                      onClick={() => handleTypeChange(typeKey)}
                      className={cn(
                        'p-3 rounded-xl border text-left transition-all cursor-pointer',
                        isSelected
                          ? meta.activeButtonClass
                          : 'bg-white border-slate-200 text-slate-700 hover:border-slate-300 hover:bg-slate-50'
                      )}
                    >
                      <p className="text-xs font-black">{meta.shortLabel}</p>
                      <p className={cn('text-[11px] mt-0.5 leading-snug', isSelected ? 'text-white/90' : 'text-slate-500')}>
                        {meta.description}
                      </p>
                    </button>
                  );
                })}
              </div>
            </div>
          </div>

          {/* ADIM 4: KRİTERLER */}
          <div className="pt-2 border-t border-slate-200">
            <CriteriaEditor
              columns={columns}
              scaleType={scaleType}
              onChange={setColumns}
              helperText={
                mode === 'edit'
                  ? 'Mevcut kriterlerin adını veya sırasını değiştirdiğinizde daha önce girilen öğrenci notları korunur.'
                  : undefined
              }
            />
          </div>
        </div>

        <DialogFooter className="px-6 py-4 bg-slate-50 border-t border-slate-200 flex-row items-center justify-between gap-2 shrink-0">
          <div className="text-xs text-slate-500 hidden sm:block">
            {mode !== 'edit' && selectedBranches.length > 1
              ? `${selectedBranches.length} şube için ayrı ölçek oluşturulacak`
              : `${columns.length} kriter tanımlı`}
          </div>
          <div className="flex items-center gap-2 ml-auto">
            <Button
              type="button"
              variant="outline"
              onClick={() => onOpenChange(false)}
              className="border-slate-200 text-slate-700 bg-white rounded-xl cursor-pointer"
            >
              İptal
            </Button>
            <Button
              type="button"
              disabled={!canSubmit || isSaving}
              onClick={handleSave}
              className="bg-indigo-600 hover:bg-indigo-500 text-white font-bold rounded-xl px-6 cursor-pointer disabled:opacity-40"
            >
              {isSaving && <Loader2 className="w-4 h-4 animate-spin mr-2" />}
              {mode === 'edit'
                ? 'Değişiklikleri Kaydet'
                : mode === 'duplicate'
                ? `${selectedBranches.length} Şubeye Kopyala`
                : selectedBranches.length > 1
                ? `${selectedBranches.length} Şube İçin Oluştur`
                : 'Ölçeği Oluştur'}
            </Button>
          </div>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}
