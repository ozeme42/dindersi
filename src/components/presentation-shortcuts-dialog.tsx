'use client';

import React from 'react';
import {
    Keyboard,
    MonitorPlay,
    Sparkles,
    Presentation,
    Palette,
    Hand,
} from 'lucide-react';
import {
    Dialog,
    DialogContent,
    DialogDescription,
    DialogHeader,
    DialogTitle,
} from '@/components/ui/dialog';
import { cn } from '@/lib/utils';

export type PresentationShortcutsDialogProps = {
    open: boolean;
    onOpenChange: (open: boolean) => void;
};

type ShortcutItem = {
    keys: string[];
    label: string;
};

type ShortcutGroup = {
    title: string;
    icon: React.ReactNode;
    tone: string;
    items: ShortcutItem[];
};

const SHORTCUT_GROUPS: ShortcutGroup[] = [
    {
        title: 'Slayt & Sunum',
        icon: <Presentation className="h-4 w-4" />,
        tone: 'from-indigo-500 to-violet-500',
        items: [
            { keys: ['←', '→'], label: 'Önceki / sonraki adım' },
            { keys: ['Boşluk'], label: 'Sonraki adım / devam et' },
            { keys: ['PageUp', 'PageDown'], label: 'Sayfa sayfa ilerle' },
            { keys: ['G'], label: 'Slayt listesini aç / kapat' },
            { keys: ['C'], label: 'Ders kapağı sahnesi' },
            { keys: ['Esc'], label: 'Açık panelleri ve araçları kapat' },
        ],
    },
    {
        title: 'Sahne & Sınıf Araçları',
        icon: <Sparkles className="h-4 w-4" />,
        tone: 'from-amber-500 to-orange-500',
        items: [
            { keys: ['B'], label: 'Ekranı karart' },
            { keys: ['T'], label: 'Etkinlik sayacı' },
            { keys: ['R'], label: 'Öğrenci kura çarkı' },
            { keys: ['D'], label: 'Canlı çizim & not alma' },
            { keys: ['K'], label: 'Kaynak metin & özet çekmecesi' },
            { keys: ['Q'], label: 'Telefon kumandası' },
            { keys: ['W'], label: 'Takım skor tahtası' },
            { keys: ['L'], label: 'Lazer işaretçi' },
            { keys: ['S'], label: 'Odak feneri (spotlight)' },
        ],
    },
    {
        title: 'Görünüm & Ayarlar',
        icon: <Palette className="h-4 w-4" />,
        tone: 'from-fuchsia-500 to-pink-500',
        items: [
            { keys: ['M'], label: 'Sunum temasını değiştir' },
            { keys: ['O'], label: 'Yazı tipini değiştir' },
            { keys: ['P'], label: 'Arka plan desenini değiştir' },
            { keys: ['H'], label: 'Üst menüyü sabitle / gizle' },
            { keys: ['F'], label: 'Tam ekranı aç / kapat' },
            { keys: ['-', '+'], label: 'Yazı boyutunu küçült / büyüt' },
            { keys: ['?'], label: 'Bu kısayol panelini aç / kapat' },
        ],
    },
];

const TOUCH_TIPS = [
    'İçerik alanında sağa / sola kaydırarak adım değiştirin.',
    'Alt sunum çubuğundaki ▶ / ◀ butonlarıyla ilerleyin.',
    'Gizli slaytlar slayt listesinde "Gizli" etiketiyle görünür.',
];

/**
 * Öğretmen sunum ekranı için klavye kısayolları ve dokunmatik ipuçları paneli.
 */
export function PresentationShortcutsDialog({ open, onOpenChange }: PresentationShortcutsDialogProps) {
    return (
        <Dialog open={open} onOpenChange={onOpenChange}>
            <DialogContent className="max-h-[92vh] w-[calc(100vw-1rem)] overflow-hidden rounded-3xl border-0 bg-white p-0 shadow-2xl sm:max-w-3xl [&>button]:rounded-xl [&>button]:text-white/80 [&>button]:hover:bg-white/10 [&>button]:hover:text-white">
                {/* Gradyan başlık */}
                <div className="relative overflow-hidden bg-gradient-to-br from-indigo-950 via-indigo-800 to-fuchsia-900 px-5 pb-5 pt-6 sm:px-7">
                    <div className="pointer-events-none absolute -right-10 -top-16 h-40 w-40 rounded-full bg-amber-300/20 blur-2xl" />
                    <div className="pointer-events-none absolute -bottom-16 left-10 h-36 w-36 rounded-full bg-fuchsia-400/20 blur-2xl" />
                    <div className="relative">
                        <div className="inline-flex items-center gap-1.5 rounded-full border border-white/20 bg-white/10 px-2.5 py-1 text-[10px] font-black uppercase tracking-widest text-amber-200 backdrop-blur">
                            <Keyboard className="h-3 w-3" /> Sunum Kısayolları
                        </div>
                        <DialogHeader className="mt-2 space-y-1 text-left">
                            <DialogTitle className="text-lg font-black text-white sm:text-xl">
                                Klavye & Dokunmatik Kılavuzu
                            </DialogTitle>
                            <DialogDescription className="text-xs font-medium text-indigo-100/80">
                                Öğretmen sunum ekranında slaytları, sahne araçlarını ve görünümü tek dokunuş veya tuşla yönetin.
                            </DialogDescription>
                        </DialogHeader>
                    </div>
                </div>

                <div className="max-h-[calc(92dvh-11rem)] overflow-y-auto px-4 py-4 sm:px-6">
                    <div className="grid grid-cols-1 gap-3 md:grid-cols-3">
                        {SHORTCUT_GROUPS.map((group) => (
                            <section
                                key={group.title}
                                className="rounded-2xl border border-slate-200 bg-slate-50/70 p-3"
                            >
                                <div className="mb-2 flex items-center gap-2">
                                    <span className={cn(
                                        'flex h-7 w-7 items-center justify-center rounded-xl bg-gradient-to-br text-white shadow-sm',
                                        group.tone
                                    )}>
                                        {group.icon}
                                    </span>
                                    <h3 className="text-xs font-black text-slate-900">{group.title}</h3>
                                </div>
                                <ul className="space-y-1.5">
                                    {group.items.map((item) => (
                                        <li key={`${group.title}-${item.label}`} className="flex items-start justify-between gap-2">
                                            <span className="text-[11px] font-semibold leading-snug text-slate-600">
                                                {item.label}
                                            </span>
                                            <span className="flex shrink-0 items-center gap-1">
                                                {item.keys.map((key) => (
                                                    <kbd
                                                        key={key}
                                                        className="inline-flex h-6 min-w-[1.5rem] items-center justify-center rounded-lg border border-slate-300 border-b-[3px] bg-white px-1.5 text-[10px] font-black text-slate-700 shadow-xs"
                                                    >
                                                        {key}
                                                    </kbd>
                                                ))}
                                            </span>
                                        </li>
                                    ))}
                                </ul>
                            </section>
                        ))}
                    </div>

                    {/* Dokunmatik ipuçları */}
                    <section className="mt-3 rounded-2xl border border-indigo-200 bg-gradient-to-br from-indigo-50 via-white to-fuchsia-50 p-3.5">
                        <div className="mb-1.5 flex items-center gap-2">
                            <span className="flex h-7 w-7 items-center justify-center rounded-xl bg-indigo-600 text-white shadow-sm">
                                <Hand className="h-3.5 w-3.5" />
                            </span>
                            <h3 className="text-xs font-black text-slate-900">Dokunmatik Tahta İpuçları</h3>
                        </div>
                        <ul className="grid grid-cols-1 gap-1 sm:grid-cols-3">
                            {TOUCH_TIPS.map((tip) => (
                                <li key={tip} className="flex items-start gap-1.5 text-[11px] font-medium leading-snug text-slate-600">
                                    <MonitorPlay className="mt-0.5 h-3 w-3 shrink-0 text-indigo-500" />
                                    <span>{tip}</span>
                                </li>
                            ))}
                        </ul>
                    </section>

                    <p className="mt-3 text-center text-[10px] font-semibold text-slate-400">
                        Kısayollar yazı alanlarında devre dışı kalır. Panel <kbd className="rounded border border-slate-300 bg-white px-1 py-0.5 text-[9px] font-black text-slate-600">?</kbd> tuşuyla da açılıp kapanabilir.
                    </p>
                </div>
            </DialogContent>
        </Dialog>
    );
}
