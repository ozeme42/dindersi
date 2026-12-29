'use client';

import Link from 'next/link';
import {
  AlertDialog,
  AlertDialogAction,
  AlertDialogCancel,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogTitle as RadixAlertDialogTitle,
  AlertDialogTrigger,
} from '@/components/ui/alert-dialog';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { Card, CardContent, CardFooter, CardHeader } from '@/components/ui/card';
import type { EvaluationScale } from '@/lib/types';
import { cn } from '@/lib/utils';
import {
  BarChart3,
  BookOpen,
  ChevronRight,
  ClipboardList,
  Copy,
  Edit3,
  ListChecks,
  Star,
  Trash2,
} from 'lucide-react';
import { SCALE_TYPE_META, type parseScaleNameParts } from '../scale-utils';

type ParsedScale = ReturnType<typeof parseScaleNameParts>;

export type ScaleViewItem = {
  scale: EvaluationScale;
  parsed: ParsedScale;
  courseName: string;
  isPinned: boolean;
};

type ScaleItemActions = {
  onEdit: (scale: EvaluationScale) => void;
  onDuplicate: (scale: EvaluationScale) => void;
  onDelete: (scaleId: string) => void | Promise<void>;
  onTogglePin: (scaleId: string) => void;
};

export function ScaleTypeIcon({ type, className }: { type: EvaluationScale['type']; className?: string }) {
  if (type === 'points') return <BarChart3 className={className} />;
  if (type === 'tally') return <ClipboardList className={className} />;
  return <ListChecks className={className} />;
}

function PinButton({
  isPinned,
  scaleName,
  onTogglePin,
  scaleId,
}: {
  isPinned: boolean;
  scaleName: string;
  onTogglePin: (scaleId: string) => void;
  scaleId: string;
}) {
  return (
    <button
      type="button"
      onClick={() => onTogglePin(scaleId)}
      title={isPinned ? 'Sık kullanılanlardan çıkar' : 'Sık kullanılanlara ekle'}
      aria-label={isPinned ? `${scaleName} ölçeğini sık kullanılanlardan çıkar` : `${scaleName} ölçeğini sık kullanılanlara ekle`}
      aria-pressed={isPinned}
      className={cn(
        'inline-flex h-10 w-10 touch-manipulation items-center justify-center rounded-xl border transition-all active:scale-95 cursor-pointer focus-visible:outline-none focus-visible:ring-4 focus-visible:ring-amber-400',
        isPinned
          ? 'border-amber-300 bg-amber-50 text-amber-500 shadow-xs'
          : 'border-slate-200 bg-white text-slate-400 hover:border-amber-200 hover:bg-amber-50 hover:text-amber-500'
      )}
    >
      <Star className={cn('h-4 w-4', isPinned && 'fill-amber-400')} />
    </button>
  );
}

function DeleteScaleDialog({
  scale,
  onDelete,
}: {
  scale: EvaluationScale;
  onDelete: (scaleId: string) => void | Promise<void>;
}) {
  return (
    <AlertDialog>
      <AlertDialogTrigger asChild>
        <Button
          type="button"
          size="icon"
          variant="ghost"
          className="h-10 w-10 touch-manipulation text-slate-400 hover:text-rose-600 hover:bg-rose-50 rounded-xl cursor-pointer focus-visible:outline-none focus-visible:ring-4 focus-visible:ring-rose-300"
          title="Ölçeği Sil"
          aria-label={`${scale.name} ölçeğini sil`}
        >
          <Trash2 className="w-4 h-4" />
        </Button>
      </AlertDialogTrigger>
      <AlertDialogContent className="bg-white border-slate-200 text-slate-900 rounded-2xl">
        <AlertDialogHeader>
          <RadixAlertDialogTitle className="text-rose-600">Ölçeği Sil</RadixAlertDialogTitle>
          <AlertDialogDescription className="text-slate-600">
            &quot;{scale.name}&quot; ölçeği ve kayıtlı tüm öğrenci değerlendirmeleri kalıcı olarak silinecektir. Bu işlem geri alınamaz.
          </AlertDialogDescription>
        </AlertDialogHeader>
        <AlertDialogFooter>
          <AlertDialogCancel className="rounded-xl cursor-pointer">Vazgeç</AlertDialogCancel>
          <AlertDialogAction
            onClick={() => onDelete(scale.id)}
            className="bg-rose-600 hover:bg-rose-500 text-white rounded-xl cursor-pointer"
          >
            Evet, Sil
          </AlertDialogAction>
        </AlertDialogFooter>
      </AlertDialogContent>
    </AlertDialog>
  );
}

function CriteriaPreview({
  columns,
  compact = false,
}: {
  columns: EvaluationScale['columns'];
  compact?: boolean;
}) {
  if (!columns || columns.length === 0) {
    return (
      <span className="text-[11px] font-semibold text-slate-500">
        Çetele modu · hızlı +/- işaretleme
      </span>
    );
  }

  const limit = compact ? 2 : 3;
  const preview = columns.slice(0, limit);
  const remaining = columns.length - preview.length;

  return (
    <>
      {preview.map((col) => (
        <span
          key={col.id}
          className="max-w-[150px] truncate rounded-lg border border-slate-200 bg-slate-50 px-2 py-0.5 text-[11px] font-semibold text-slate-600"
          title={col.name}
        >
          {col.name}
        </span>
      ))}
      {remaining > 0 && (
        <span className="rounded-lg bg-indigo-50 px-2 py-0.5 text-[11px] font-black text-indigo-700">
          +{remaining}
        </span>
      )}
    </>
  );
}

export function ScaleGridCard({
  item,
  onEdit,
  onDuplicate,
  onDelete,
  onTogglePin,
}: {
  item: ScaleViewItem;
} & ScaleItemActions) {
  const { scale, parsed, courseName, isPinned } = item;
  const meta = SCALE_TYPE_META[scale.type] || SCALE_TYPE_META.checklist;
  const cols = scale.columns || [];

  return (
    <Card
      className={cn(
        'group relative flex flex-col overflow-hidden rounded-3xl bg-white shadow-[0_10px_28px_-20px_rgba(15,23,42,0.4)] transition-all duration-200 hover:-translate-y-1 hover:shadow-[0_22px_45px_-22px_rgba(79,70,229,0.45)]',
        isPinned
          ? 'border-amber-300 ring-1 ring-amber-200/80'
          : 'border-slate-200/80 hover:border-indigo-200'
      )}
    >
      <div className={cn('h-1.5 w-full bg-gradient-to-r', meta.gradientClass)} />

      <CardHeader className="space-y-3 p-4 pb-3">
        <div className="flex items-start justify-between gap-2">
          <span
            className={cn(
              'flex h-11 w-11 shrink-0 items-center justify-center rounded-2xl bg-gradient-to-br text-white shadow-lg ring-1 ring-white/25 transition-transform duration-200 group-hover:scale-105',
              meta.gradientClass
            )}
          >
            <ScaleTypeIcon type={scale.type} className="h-5 w-5" />
          </span>
          <div className="flex min-w-0 flex-1 flex-wrap items-center gap-1.5">
            <Badge variant="outline" className={cn('rounded-lg text-[11px] font-bold', meta.badgeClass)}>
              {meta.label}
            </Badge>
            {parsed.classBranch && (
              <Badge
                variant="outline"
                className="rounded-lg border-indigo-200 bg-indigo-50 text-[11px] font-bold text-indigo-700"
              >
                {parsed.classBranch}
              </Badge>
            )}
          </div>
          <PinButton
            isPinned={isPinned}
            scaleName={scale.name}
            onTogglePin={onTogglePin}
            scaleId={scale.id}
          />
        </div>

        <div className="space-y-1">
          <h3
            className="line-clamp-2 text-base font-black leading-snug text-slate-900 transition-colors group-hover:text-indigo-700"
            title={parsed.baseName}
          >
            {parsed.baseName}
          </h3>
          <p className="flex items-center gap-1.5 truncate text-xs font-semibold text-slate-500">
            <BookOpen className="h-3.5 w-3.5 shrink-0 text-slate-400" />
            <span className="truncate">{courseName}</span>
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-1.5 pt-0.5">
          <CriteriaPreview columns={cols} />
        </div>
      </CardHeader>

      <CardContent className="mt-auto px-4 pb-3 pt-0">
        <div className="flex items-center justify-between gap-2 rounded-xl border border-slate-100 bg-slate-50/70 px-3 py-2 text-[11px] font-semibold text-slate-500">
          <span className="flex items-center gap-1.5">
            <span className={cn('inline-block h-2 w-2 rounded-full', meta.accentDotClass)} />
            {meta.shortLabel}
          </span>
          <span className="font-black text-slate-700">{cols.length > 0 ? `${cols.length} kriter` : 'Hızlı çetele'}</span>
        </div>
      </CardContent>

      <CardFooter className="flex items-center gap-1.5 border-t border-slate-100 bg-slate-50/80 p-3">
        <Button
          asChild
          size="sm"
          className="h-10 flex-1 touch-manipulation rounded-xl bg-gradient-to-r from-indigo-600 via-violet-600 to-fuchsia-600 text-xs font-bold text-white shadow-sm hover:brightness-105 focus-visible:outline-none focus-visible:ring-4 focus-visible:ring-amber-400"
        >
          <Link href={`/teacher/scales/${scale.id}?type=manual`}>
            Değerlendir <ChevronRight className="ml-1 h-3.5 w-3.5" />
          </Link>
        </Button>

        <Button
          type="button"
          size="icon"
          variant="outline"
          onClick={() => onEdit(scale)}
          className="h-10 w-10 touch-manipulation rounded-xl border-slate-200 bg-white text-slate-600 hover:border-indigo-300 hover:text-indigo-700 cursor-pointer focus-visible:outline-none focus-visible:ring-4 focus-visible:ring-indigo-300"
          title="Ölçeği ve Kriterleri Düzenle"
          aria-label={`${scale.name} ölçeğini düzenle`}
        >
          <Edit3 className="w-4 h-4" />
        </Button>

        <Button
          type="button"
          size="icon"
          variant="outline"
          onClick={() => onDuplicate(scale)}
          className="h-10 w-10 touch-manipulation rounded-xl border-slate-200 bg-white text-slate-600 hover:border-emerald-300 hover:text-emerald-700 cursor-pointer focus-visible:outline-none focus-visible:ring-4 focus-visible:ring-emerald-300"
          title="Başka Şubelere Kopyala"
          aria-label={`${scale.name} ölçeğini başka şubelere kopyala`}
        >
          <Copy className="w-4 h-4" />
        </Button>

        <DeleteScaleDialog scale={scale} onDelete={onDelete} />
      </CardFooter>
    </Card>
  );
}

export function ScaleListRow({
  item,
  onEdit,
  onDuplicate,
  onDelete,
  onTogglePin,
}: {
  item: ScaleViewItem;
} & ScaleItemActions) {
  const { scale, parsed, courseName, isPinned } = item;
  const meta = SCALE_TYPE_META[scale.type] || SCALE_TYPE_META.checklist;
  const cols = scale.columns || [];

  return (
    <div
      className={cn(
        'group relative flex flex-col gap-3 rounded-3xl border bg-white p-3.5 shadow-[0_10px_28px_-20px_rgba(15,23,42,0.4)] transition-all hover:-translate-y-0.5 hover:shadow-[0_22px_45px_-22px_rgba(79,70,229,0.45)] sm:flex-row sm:items-center sm:p-4',
        isPinned
          ? 'border-amber-300 ring-1 ring-amber-200/70'
          : 'border-slate-200/80 hover:border-indigo-200'
      )}
    >
      <div
        className={cn(
          'flex h-11 w-11 shrink-0 items-center justify-center rounded-2xl bg-gradient-to-br text-white shadow-lg ring-1 ring-white/25',
          meta.gradientClass
        )}
      >
        <ScaleTypeIcon type={scale.type} className="h-5 w-5" />
      </div>

      <div className="min-w-0 flex-1 space-y-1.5">
        <div className="flex flex-wrap items-center gap-1.5">
          <Badge variant="outline" className={cn('rounded-lg text-[10px] font-bold', meta.badgeClass)}>
            {meta.label}
          </Badge>
          {parsed.classBranch && (
            <Badge
              variant="outline"
              className="rounded-lg border-indigo-200 bg-indigo-50 text-[10px] font-bold text-indigo-700"
            >
              {parsed.classBranch}
            </Badge>
          )}
          {isPinned && (
            <span className="inline-flex items-center gap-1 rounded-lg bg-amber-50 px-1.5 py-0.5 text-[10px] font-black text-amber-700">
              <Star className="h-3 w-3 fill-amber-400 text-amber-500" /> Sık Kullanılan
            </span>
          )}
        </div>

        <div className="flex flex-col gap-0.5 lg:flex-row lg:items-baseline lg:gap-2.5">
          <h3 className="truncate text-sm font-black text-slate-900 group-hover:text-indigo-700" title={parsed.baseName}>
            {parsed.baseName}
          </h3>
          <p className="flex shrink-0 items-center gap-1 text-xs font-semibold text-slate-500">
            <BookOpen className="h-3.5 w-3.5 text-slate-400" />
            {courseName}
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-1.5">
          <span className="rounded-lg bg-slate-100 px-2 py-0.5 text-[11px] font-black text-slate-600">
            {cols.length > 0 ? `${cols.length} kriter` : 'Hızlı çetele'}
          </span>
          <CriteriaPreview columns={cols} compact />
        </div>
      </div>

      <div className="flex shrink-0 flex-wrap items-center gap-1.5 sm:justify-end">
        <PinButton
          isPinned={isPinned}
          scaleName={scale.name}
          onTogglePin={onTogglePin}
          scaleId={scale.id}
        />
        <Button
          asChild
          size="sm"
          className="h-10 touch-manipulation rounded-xl bg-gradient-to-r from-indigo-600 via-violet-600 to-fuchsia-600 px-3.5 text-xs font-bold text-white hover:brightness-105 focus-visible:outline-none focus-visible:ring-4 focus-visible:ring-amber-400"
        >
          <Link href={`/teacher/scales/${scale.id}?type=manual`}>
            Değerlendir <ChevronRight className="ml-1 h-3.5 w-3.5" />
          </Link>
        </Button>
        <Button
          type="button"
          size="icon"
          variant="outline"
          onClick={() => onEdit(scale)}
          className="h-10 w-10 touch-manipulation rounded-xl border-slate-200 bg-white text-slate-600 hover:border-indigo-300 hover:text-indigo-700 cursor-pointer focus-visible:outline-none focus-visible:ring-4 focus-visible:ring-indigo-300"
          title="Ölçeği ve Kriterleri Düzenle"
          aria-label={`${scale.name} ölçeğini düzenle`}
        >
          <Edit3 className="w-4 h-4" />
        </Button>
        <Button
          type="button"
          size="icon"
          variant="outline"
          onClick={() => onDuplicate(scale)}
          className="h-10 w-10 touch-manipulation rounded-xl border-slate-200 bg-white text-slate-600 hover:border-emerald-300 hover:text-emerald-700 cursor-pointer focus-visible:outline-none focus-visible:ring-4 focus-visible:ring-emerald-300"
          title="Başka Şubelere Kopyala"
          aria-label={`${scale.name} ölçeğini başka şubelere kopyala`}
        >
          <Copy className="w-4 h-4" />
        </Button>
        <DeleteScaleDialog scale={scale} onDelete={onDelete} />
      </div>
    </div>
  );
}
