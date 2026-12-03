'use client';

import { useMemo, useState } from 'react';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Textarea } from '@/components/ui/textarea';
import { Badge } from '@/components/ui/badge';
import { cn } from '@/lib/utils';
import type { EvaluationScale, EvaluationScaleColumn } from '@/lib/types';
import { createColumnItem, parseBulkCriteriaLines, reorderColumns } from '../scale-utils';
import { Check, ChevronDown, ChevronUp, ListChecks, ListPlus, Plus, Trash2 } from 'lucide-react';

type CriteriaEditorProps = {
  columns: EvaluationScaleColumn[];
  scaleType: EvaluationScale['type'];
  onChange: (nextColumns: EvaluationScaleColumn[]) => void;
  title?: string;
  helperText?: string;
};

/**
 * Ölçek ve şablon oluşturma pencereleri için paylaşılan kriter/sütun düzenleyici.
 */
export function CriteriaEditor({
  columns,
  scaleType,
  onChange,
  title = 'Değerlendirme Kriterleri',
  helperText,
}: CriteriaEditorProps) {
  const [isBulkOpen, setIsBulkOpen] = useState(false);
  const [bulkText, setBulkText] = useState('');
  const [replaceExisting, setReplaceExisting] = useState(false);
  const [quickInput, setQuickInput] = useState('');

  const detectedCriteria = useMemo(() => parseBulkCriteriaLines(bulkText), [bulkText]);

  const handleQuickAdd = () => {
    const clean = quickInput.trim();
    const label = clean || `Kriter ${columns.length + 1}`;
    onChange([...columns, createColumnItem(label, scaleType, `_${columns.length}`)]);
    setQuickInput('');
  };

  const handleColumnNameChange = (id: string, name: string) => {
    onChange(columns.map((c) => (c.id === id ? { ...c, name } : c)));
  };

  const handleMove = (index: number, direction: 'up' | 'down') => {
    onChange(reorderColumns(columns, index, direction));
  };

  const handleRemove = (id: string) => {
    onChange(columns.filter((c) => c.id !== id));
  };

  const handleApplyBulk = () => {
    if (detectedCriteria.length === 0) return;
    const baseTime = Date.now();
    const nextCols: EvaluationScaleColumn[] = detectedCriteria.map((name, idx) => ({
      id: `col_${baseTime}_${idx}`,
      name,
      type: scaleType === 'points' ? 'number' : 'status',
    }));
    onChange(replaceExisting ? nextCols : [...columns, ...nextCols]);
    setBulkText('');
    setIsBulkOpen(false);
  };

  return (
    <div className="space-y-3">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div className="flex items-center gap-2">
          <Label className="text-slate-800 font-bold text-xs uppercase tracking-wider flex items-center gap-1.5">
            <ListChecks className="w-4 h-4 text-indigo-600" />
            {title}
          </Label>
          <Badge variant="outline" className="bg-indigo-50 text-indigo-700 border-indigo-200 text-[11px] font-bold">
            {columns.length} Kriter
          </Badge>
        </div>

        <div className="flex flex-wrap items-center gap-1.5">
          <Button
            type="button"
            size="sm"
            variant="outline"
            onClick={() => setIsBulkOpen((prev) => !prev)}
            className={cn(
              'h-8 text-xs font-bold rounded-xl cursor-pointer transition-colors',
              isBulkOpen
                ? 'bg-emerald-600 text-white border-emerald-600 hover:bg-emerald-500'
                : 'border-emerald-200 bg-emerald-50 text-emerald-700 hover:bg-emerald-100'
            )}
          >
            <ListPlus className="w-3.5 h-3.5 mr-1.5" />
            {isBulkOpen ? 'Toplu Girişi Kapat' : 'Liste Yapıştır'}
          </Button>
          {columns.length > 0 && (
            <Button
              type="button"
              size="sm"
              variant="ghost"
              onClick={() => onChange([])}
              className="h-8 text-xs font-semibold text-slate-500 hover:text-rose-600 hover:bg-rose-50 rounded-xl cursor-pointer px-2.5"
              title="Tüm kriterleri temizle"
            >
              <Trash2 className="w-3.5 h-3.5 mr-1" />
              Temizle
            </Button>
          )}
        </div>
      </div>

      {helperText && (
        <p className="text-xs text-slate-500 leading-relaxed">{helperText}</p>
      )}

      {/* Tek satırda hızlı kriter ekleme */}
      <div className="flex items-center gap-2">
        <Input
          value={quickInput}
          onChange={(e) => setQuickInput(e.target.value)}
          onKeyDown={(e) => {
            if (e.key === 'Enter') {
              e.preventDefault();
              handleQuickAdd();
            }
          }}
          placeholder="Yeni kriter adı yazıp Enter'a basın..."
          className="bg-white border-slate-200 text-slate-900 h-10 rounded-xl text-sm flex-1"
        />
        <Button
          type="button"
          onClick={handleQuickAdd}
          className="h-10 px-4 rounded-xl bg-indigo-600 hover:bg-indigo-500 text-white font-bold text-xs cursor-pointer shrink-0"
        >
          <Plus className="w-4 h-4 mr-1" /> Ekle
        </Button>
      </div>

      {/* Toplu kriter yapıştırma alanı */}
      {isBulkOpen && (
        <div className="p-3.5 rounded-2xl bg-emerald-50/80 border border-emerald-200 space-y-3 animate-in fade-in duration-150">
          <div className="flex items-center justify-between text-xs">
            <span className="font-bold text-emerald-800">Her satıra 1 kriter gelecek şekilde yapıştırın</span>
            <span className="font-bold text-emerald-700">{detectedCriteria.length} kriter algılandı</span>
          </div>
          <Textarea
            value={bulkText}
            onChange={(e) => setBulkText(e.target.value)}
            rows={4}
            placeholder={"Örn:\n1. Derse zamanında gelme\n2. Kitap ve defter getirme\n3. Etkinliklere katılım"}
            className="bg-white border-emerald-200 text-slate-900 text-xs font-mono leading-relaxed rounded-xl"
          />
          <div className="flex flex-wrap items-center justify-between gap-2">
            <label className="flex items-center gap-2 text-xs text-slate-700 cursor-pointer select-none">
              <input
                type="checkbox"
                checked={replaceExisting}
                onChange={(e) => setReplaceExisting(e.target.checked)}
                className="rounded border-slate-300 text-emerald-600 h-4 w-4"
              />
              <span>Mevcut kriterlerin üzerine yaz</span>
            </label>
            <div className="flex items-center gap-2">
              <Button
                type="button"
                size="sm"
                variant="ghost"
                onClick={() => {
                  setBulkText('');
                  setIsBulkOpen(false);
                }}
                className="h-8 text-xs text-slate-600 hover:text-slate-900 cursor-pointer"
              >
                Vazgeç
              </Button>
              <Button
                type="button"
                size="sm"
                disabled={detectedCriteria.length === 0}
                onClick={handleApplyBulk}
                className="h-8 px-3.5 text-xs font-bold bg-emerald-600 hover:bg-emerald-500 text-white rounded-xl cursor-pointer disabled:opacity-40"
              >
                <Check className="w-3.5 h-3.5 mr-1" /> Listeye Ekle ({detectedCriteria.length})
              </Button>
            </div>
          </div>
        </div>
      )}

      {/* Kriter listesi */}
      {columns.length > 0 ? (
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-2 max-h-60 overflow-y-auto pr-1">
          {columns.map((col, idx) => (
            <div
              key={col.id}
              className="flex items-center gap-1.5 bg-slate-50 border border-slate-200 hover:border-indigo-300 rounded-xl p-1.5 transition-colors"
            >
              <div className="flex flex-col -space-y-1 shrink-0">
                <button
                  type="button"
                  onClick={() => handleMove(idx, 'up')}
                  disabled={idx === 0}
                  className="p-0.5 text-slate-400 hover:text-slate-800 disabled:opacity-25 cursor-pointer disabled:cursor-not-allowed"
                  title="Yukarı Taşı"
                >
                  <ChevronUp className="w-3.5 h-3.5" />
                </button>
                <button
                  type="button"
                  onClick={() => handleMove(idx, 'down')}
                  disabled={idx === columns.length - 1}
                  className="p-0.5 text-slate-400 hover:text-slate-800 disabled:opacity-25 cursor-pointer disabled:cursor-not-allowed"
                  title="Aşağı Taşı"
                >
                  <ChevronDown className="w-3.5 h-3.5" />
                </button>
              </div>
              <span className="w-6 h-6 rounded-lg bg-white border border-slate-200 flex items-center justify-center text-[11px] font-bold text-slate-600 shrink-0">
                {idx + 1}
              </span>
              <Input
                value={col.name}
                onChange={(e) => handleColumnNameChange(col.id, e.target.value)}
                className="bg-transparent border-0 h-8 text-xs sm:text-sm font-medium text-slate-900 focus-visible:ring-0 px-1.5 flex-1 min-w-0"
                placeholder="Kriter adı..."
              />
              <Button
                type="button"
                size="icon"
                variant="ghost"
                onClick={() => handleRemove(col.id)}
                className="h-7 w-7 text-slate-400 hover:text-rose-600 hover:bg-rose-50 rounded-lg shrink-0 cursor-pointer"
                title="Kriteri Sil"
              >
                <Trash2 className="w-3.5 h-3.5" />
              </Button>
            </div>
          ))}
        </div>
      ) : (
        <div className="rounded-2xl border border-dashed border-slate-300 bg-slate-50/70 p-4 text-center text-xs text-slate-500">
          {scaleType === 'tally'
            ? 'Çetele için kriter eklemeseniz de her öğrenciye hızlı + / - verebilirsiniz. İsterseniz alan da ekleyebilirsiniz.'
            : 'Yukarıdaki kutudan kriter adı yazarak veya hazır şablon seçerek kriter ekleyin.'}
        </div>
      )}
    </div>
  );
}
