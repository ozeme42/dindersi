'use client';

import type { ReactNode, RefObject } from 'react';
import { Code2, Eye, LayoutTemplate, Loader2, Pencil, Sparkles, Wand2 } from 'lucide-react';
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
import { Textarea } from '@/components/ui/textarea';
import { StructuredSummaryViewer } from '@/components/structured-summary-viewer';
import { SummaryVisualEditorToolbar } from '@/components/summary-visual-editor-toolbar';
import { prepareNotebookSheetForIframe } from '@/lib/notebook-sheet-template';
import { parseStructuredSummary, serializeStructuredSummaryToHtml } from '@/lib/structured-summary';
import { cn } from '@/lib/utils';
import type { OzetItem } from '../actions';

export interface EditOzetDialogProps {
    editingItem: OzetItem | null;
    onClose: () => void;
    isGeneratingAi: boolean;
    isRefiningAi: boolean;
    showAiRefinePanel: boolean;
    onToggleAiRefinePanel: () => void;
    onAiGenerate: (item: OzetItem) => void;
    editorTab: 'visual' | 'code' | 'preview';
    onEditorTabChange: (tab: 'visual' | 'code' | 'preview') => void;
    aiRefineDrawer: ReactNode;
    onInsertTemplate: (tpl: 'heading' | 'callout' | 'ayah' | 'hadith' | 'concept' | 'points') => void;
    editText: string;
    onEditTextChange: (val: string) => void;
    isSaving: boolean;
    onSaveEdit: (overrideHtml?: string) => void;
    modalVisualIframeRef: RefObject<HTMLIFrameElement>;
}

/**
 * Full-height visual / HTML / structured summary editor dialog for units and topics.
 */
export function EditOzetDialog({
    editingItem,
    onClose,
    isGeneratingAi,
    isRefiningAi,
    showAiRefinePanel,
    onToggleAiRefinePanel,
    onAiGenerate,
    editorTab,
    onEditorTabChange,
    aiRefineDrawer,
    onInsertTemplate,
    editText,
    onEditTextChange,
    isSaving,
    onSaveEdit,
    modalVisualIframeRef
}: EditOzetDialogProps) {
    return (
        <Dialog open={!!editingItem} onOpenChange={(open) => !open && onClose()}>
            <DialogContent className="max-w-5xl h-[88vh] flex flex-col bg-slate-900 border-white/10 text-slate-100 rounded-3xl p-0 overflow-hidden shadow-2xl">
                <DialogHeader className="p-5 border-b border-white/10 bg-slate-950/60 flex flex-row items-center justify-between flex-wrap gap-2">
                    <div>
                        <DialogTitle className="text-lg font-black text-white flex items-center gap-2">
                            <LayoutTemplate className="w-5 h-5 text-purple-400" />
                            <span>{editingItem?.title} - Özet Düzenleyici</span>
                            <Badge className="text-[10px] font-bold bg-purple-500/20 text-purple-300 border-purple-500/30">
                                {editingItem?.type === 'unit' ? 'ÜNİTE ÖZETİ' : 'KONU ÖZETİ'}
                            </Badge>
                        </DialogTitle>
                        <DialogDescription className="text-xs text-slate-400">
                            HTML formatında interaktif özet içeriği oluşturun veya düzenleyin.
                        </DialogDescription>
                    </div>

                    <div className="flex items-center gap-2 flex-wrap">
                        <Button
                            size="sm"
                            variant="outline"
                            disabled={isGeneratingAi || isRefiningAi || !editingItem}
                            onClick={onToggleAiRefinePanel}
                            className={cn(
                                'rounded-xl h-9 text-xs font-bold transition-all cursor-pointer',
                                showAiRefinePanel
                                    ? 'bg-purple-600 text-white border-purple-400 shadow-[0_0_15px_rgba(168,85,247,0.4)]'
                                    : 'border-purple-500/40 bg-purple-950/40 text-purple-300 hover:bg-purple-900/60 hover:text-white'
                            )}
                        >
                            <Wand2 className="w-3.5 h-3.5 mr-1.5 text-purple-300" />
                            AI ile Düzelt
                        </Button>

                        <Button
                            size="sm"
                            variant="outline"
                            disabled={isGeneratingAi || isRefiningAi || !editingItem}
                            onClick={() => editingItem && onAiGenerate(editingItem)}
                            className="border-white/10 bg-slate-900/60 text-slate-300 hover:bg-slate-800 hover:text-white rounded-xl h-9 text-xs cursor-pointer"
                        >
                            <Sparkles className={cn('w-3.5 h-3.5 mr-1.5', isGeneratingAi && 'animate-spin text-purple-400')} />
                            {isGeneratingAi ? 'Üretiliyor...' : 'AI ile Yeniden Üret'}
                        </Button>

                        <div className="flex items-center bg-slate-950 p-1 rounded-xl border border-white/10 flex-wrap">
                            <button
                                onClick={() => onEditorTabChange('visual')}
                                className={cn(
                                    'px-3 py-1 rounded-lg text-xs font-bold transition-all cursor-pointer flex items-center gap-1.5',
                                    editorTab === 'visual' ? 'bg-purple-600 text-white shadow-sm' : 'text-slate-400 hover:text-white'
                                )}
                            >
                                <Pencil className="w-3.5 h-3.5 text-purple-300" />
                                <span>Görsel Düzenle (Tıkla-Yaz)</span>
                            </button>
                            <button
                                onClick={() => onEditorTabChange('code')}
                                className={cn(
                                    'px-3 py-1 rounded-lg text-xs font-bold transition-all cursor-pointer flex items-center gap-1.5',
                                    editorTab === 'code' ? 'bg-purple-600 text-white shadow-sm' : 'text-slate-400 hover:text-white'
                                )}
                            >
                                <Code2 className="w-3.5 h-3.5" />
                                <span>HTML Kodu</span>
                            </button>
                            <button
                                onClick={() => onEditorTabChange('preview')}
                                className={cn(
                                    'px-3 py-1 rounded-lg text-xs font-bold transition-all cursor-pointer flex items-center gap-1.5',
                                    editorTab === 'preview' ? 'bg-purple-600 text-white shadow-sm' : 'text-slate-400 hover:text-white'
                                )}
                            >
                                <Eye className="w-3.5 h-3.5" />
                                <span>Önizleme</span>
                            </button>
                        </div>
                    </div>
                </DialogHeader>

                {aiRefineDrawer}

                {editorTab === 'code' && (
                    <div className="px-5 py-2.5 bg-slate-950/40 border-b border-white/5 flex items-center gap-2 overflow-x-auto text-xs">
                        <span className="text-[11px] font-bold text-slate-500 uppercase tracking-wider flex-shrink-0">Şablon Ekle:</span>
                        <button
                            onClick={() => onInsertTemplate('heading')}
                            className="px-2.5 py-1 rounded-lg bg-white/5 hover:bg-white/10 text-slate-300 border border-white/10 font-medium whitespace-nowrap cursor-pointer"
                        >
                            + Başlık
                        </button>
                        <button
                            onClick={() => onInsertTemplate('callout')}
                            className="px-2.5 py-1 rounded-lg bg-amber-500/10 hover:bg-amber-500/20 text-amber-300 border border-amber-500/20 font-medium whitespace-nowrap cursor-pointer"
                        >
                            + Dikkat Kutusu
                        </button>
                        <button
                            onClick={() => onInsertTemplate('ayah')}
                            className="px-2.5 py-1 rounded-lg bg-emerald-500/10 hover:bg-emerald-500/20 text-emerald-300 border border-emerald-500/20 font-medium whitespace-nowrap cursor-pointer"
                        >
                            + Ayet Meali
                        </button>
                        <button
                            onClick={() => onInsertTemplate('hadith')}
                            className="px-2.5 py-1 rounded-lg bg-rose-500/10 hover:bg-rose-500/20 text-rose-300 border border-rose-500/20 font-medium whitespace-nowrap cursor-pointer"
                        >
                            + Hadis Kutusu
                        </button>
                        <button
                            onClick={() => onInsertTemplate('concept')}
                            className="px-2.5 py-1 rounded-lg bg-indigo-500/10 hover:bg-indigo-500/20 text-indigo-300 border border-indigo-500/20 font-medium whitespace-nowrap cursor-pointer"
                        >
                            + Kavram Kartı
                        </button>
                        <button
                            onClick={() => onInsertTemplate('points')}
                            className="px-2.5 py-1 rounded-lg bg-white/5 hover:bg-white/10 text-slate-300 border border-white/10 font-medium whitespace-nowrap cursor-pointer"
                        >
                            + Madde Listesi
                        </button>
                    </div>
                )}

                <div className="flex-1 p-4 overflow-hidden relative flex flex-col bg-slate-950/50">
                    {(() => {
                        const structuredDraft = parseStructuredSummary(editText);
                        if (editorTab === 'code') {
                            return (
                                <Textarea
                                    value={editText}
                                    onChange={(e) => onEditTextChange(e.target.value)}
                                    placeholder="Özet HTML veya JSON kodunu buraya yapıştırın veya yazın..."
                                    className="w-full h-full bg-slate-950 border-white/10 text-slate-100 font-mono text-xs rounded-2xl p-4 resize-none focus:border-purple-500 focus:ring-1 focus:ring-purple-500/20 leading-relaxed scrollbar-thin"
                                />
                            );
                        }

                        if (structuredDraft) {
                            return (
                                <div className="w-full h-full rounded-2xl overflow-y-auto border border-white/10 bg-slate-100 p-4">
                                    <StructuredSummaryViewer
                                        summary={structuredDraft}
                                        showToolbar={false}
                                        enablePrintPortal={false}
                                        isEditing={editorTab === 'visual'}
                                        isSaving={isSaving}
                                        onSaveEdit={(updated) => {
                                            const nextHtml = serializeStructuredSummaryToHtml(updated);
                                            onEditTextChange(nextHtml);
                                            onSaveEdit(nextHtml);
                                        }}
                                    />
                                </div>
                            );
                        }

                        if (editorTab === 'visual') {
                            return (
                                <div className="w-full h-full rounded-2xl overflow-hidden border border-white/10 bg-white flex flex-col">
                                    <SummaryVisualEditorToolbar
                                        iframeRef={modalVisualIframeRef}
                                        isEditing={true}
                                        onToggleEdit={() => {}}
                                        onSave={(cleanHtml) => onSaveEdit(cleanHtml)}
                                        onCancel={onClose}
                                        isSaving={isSaving}
                                        title={editingItem?.title}
                                    />
                                    <iframe
                                        ref={modalVisualIframeRef}
                                        srcDoc={prepareNotebookSheetForIframe(editText, 1.0)}
                                        className="w-full flex-1 border-0 bg-white"
                                        title="Visual Editor"
                                        sandbox="allow-scripts allow-same-origin allow-modals"
                                        allow="fullscreen"
                                        allowFullScreen
                                    />
                                </div>
                            );
                        }

                        return (
                            <div className="w-full h-full rounded-2xl overflow-hidden border border-white/10 bg-white">
                                {editText.trim() ? (
                                    <iframe
                                        srcDoc={prepareNotebookSheetForIframe(editText, 1.0)}
                                        className="w-full h-full border-0 bg-white"
                                        title="Preview"
                                        sandbox="allow-scripts allow-same-origin allow-modals"
                                        allow="fullscreen"
                                        allowFullScreen
                                    />
                                ) : (
                                    <div className="flex items-center justify-center h-full text-slate-400 text-sm">
                                        Önizlenecek bir özet içeriği bulunmuyor.
                                    </div>
                                )}
                            </div>
                        );
                    })()}
                </div>

                <DialogFooter className="p-4 border-t border-white/10 bg-slate-950/60 flex items-center justify-between">
                    <div className="text-xs font-mono text-slate-400">{editText.length.toLocaleString('tr-TR')} karakter</div>
                    <div className="flex items-center gap-2">
                        <Button variant="ghost" onClick={onClose} className="text-slate-400 hover:text-white rounded-xl cursor-pointer">
                            İptal
                        </Button>
                        <Button
                            onClick={() => onSaveEdit()}
                            disabled={isSaving}
                            className="bg-gradient-to-r from-purple-600 to-rose-600 hover:from-purple-500 hover:to-rose-500 text-white rounded-xl font-bold px-6 shadow-lg shadow-purple-950/40 cursor-pointer"
                        >
                            {isSaving ? (
                                <>
                                    <Loader2 className="w-4 h-4 mr-2 animate-spin" />
                                    Kaydediliyor...
                                </>
                            ) : (
                                'Değişiklikleri Kaydet'
                            )}
                        </Button>
                    </div>
                </DialogFooter>
            </DialogContent>
        </Dialog>
    );
}
