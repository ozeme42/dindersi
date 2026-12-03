'use client';

import React, { useState, useRef, useCallback, useEffect } from 'react';
import { Button } from '@/components/ui/button';
import { 
    PanelLeftOpen, PanelLeftClose, PanelRightOpen, PanelRightClose, 
    Layers, Sliders, ChevronLeft, ChevronRight, GripVertical
} from 'lucide-react';
import { cn } from '@/lib/utils';

export type ResizableStudioLayoutProps = {
    leftPanel: React.ReactNode;
    centerPanel: React.ReactNode;
    rightPanel: React.ReactNode;
    leftTitle?: string;
    rightTitle?: string;
    defaultLeftWidth?: number;
    defaultRightWidth?: number;
    slideCount?: number;
};

export function ResizableStudioLayout({
    leftPanel,
    centerPanel,
    rightPanel,
    leftTitle = "Slaytlar",
    rightTitle = "Düzenleyici",
    defaultLeftWidth = 280,
    defaultRightWidth = 360,
    slideCount,
}: ResizableStudioLayoutProps) {
    const [leftWidth, setLeftWidth] = useState(defaultLeftWidth);
    const [rightWidth, setRightWidth] = useState(defaultRightWidth);
    const [isLeftCollapsed, setIsLeftCollapsed] = useState(false);
    const [isRightCollapsed, setIsRightCollapsed] = useState(false);
    const [mobileTab, setMobileTab] = useState<'slides' | 'canvas' | 'inspector'>('canvas');

    const containerRef = useRef<HTMLDivElement>(null);
    const isDraggingLeft = useRef(false);
    const isDraggingRight = useRef(false);

    // Mouse Drag for Left Splitter
    const handleLeftMouseDown = useCallback((e: React.MouseEvent) => {
        e.preventDefault();
        isDraggingLeft.current = true;
        document.body.style.cursor = 'col-resize';
        document.body.style.userSelect = 'none';

        const onMouseMove = (moveEvent: MouseEvent) => {
            if (!isDraggingLeft.current || !containerRef.current) return;
            const containerRect = containerRef.current.getBoundingClientRect();
            const newWidth = Math.max(200, Math.min(480, moveEvent.clientX - containerRect.left));
            setLeftWidth(newWidth);
        };

        const onMouseUp = () => {
            isDraggingLeft.current = false;
            document.body.style.cursor = '';
            document.body.style.userSelect = '';
            window.removeEventListener('mousemove', onMouseMove);
            window.removeEventListener('mouseup', onMouseUp);
        };

        window.addEventListener('mousemove', onMouseMove);
        window.addEventListener('mouseup', onMouseUp);
    }, []);

    // Mouse Drag for Right Splitter
    const handleRightMouseDown = useCallback((e: React.MouseEvent) => {
        e.preventDefault();
        isDraggingRight.current = true;
        document.body.style.cursor = 'col-resize';
        document.body.style.userSelect = 'none';

        const onMouseMove = (moveEvent: MouseEvent) => {
            if (!isDraggingRight.current || !containerRef.current) return;
            const containerRect = containerRef.current.getBoundingClientRect();
            const newWidth = Math.max(280, Math.min(580, containerRect.right - moveEvent.clientX));
            setRightWidth(newWidth);
        };

        const onMouseUp = () => {
            isDraggingRight.current = false;
            document.body.style.cursor = '';
            document.body.style.userSelect = '';
            window.removeEventListener('mousemove', onMouseMove);
            window.removeEventListener('mouseup', onMouseUp);
        };

        window.addEventListener('mousemove', onMouseMove);
        window.addEventListener('mouseup', onMouseUp);
    }, []);

    return (
        <div className="w-full space-y-3">
            {/* Mobil / Tablet (< lg) Panel Sekmeleri */}
            <div className="flex lg:hidden items-center gap-1.5 bg-white p-1.5 rounded-2xl border-2 border-slate-200 shadow-sm">
                <button
                    type="button"
                    onClick={() => setMobileTab('slides')}
                    className={cn(
                        "flex-1 flex items-center justify-center gap-1.5 py-2 px-3 rounded-xl text-xs font-extrabold transition-all cursor-pointer",
                        mobileTab === 'slides'
                            ? "bg-indigo-600 text-white shadow-sm"
                            : "text-slate-600 hover:bg-slate-100"
                    )}
                >
                    <Layers className="h-3.5 w-3.5" />
                    <span>{leftTitle}{typeof slideCount === 'number' ? ` (${slideCount})` : ''}</span>
                </button>
                <button
                    type="button"
                    onClick={() => setMobileTab('canvas')}
                    className={cn(
                        "flex-1 flex items-center justify-center gap-1.5 py-2 px-3 rounded-xl text-xs font-extrabold transition-all cursor-pointer",
                        mobileTab === 'canvas'
                            ? "bg-indigo-600 text-white shadow-sm"
                            : "text-slate-600 hover:bg-slate-100"
                    )}
                >
                    <span>Sahne</span>
                </button>
                <button
                    type="button"
                    onClick={() => setMobileTab('inspector')}
                    className={cn(
                        "flex-1 flex items-center justify-center gap-1.5 py-2 px-3 rounded-xl text-xs font-extrabold transition-all cursor-pointer",
                        mobileTab === 'inspector'
                            ? "bg-indigo-600 text-white shadow-sm"
                            : "text-slate-600 hover:bg-slate-100"
                    )}
                >
                    <Sliders className="h-3.5 w-3.5" />
                    <span>{rightTitle}</span>
                </button>
            </div>

            {/* Mobil Görünüm */}
            <div className="lg:hidden h-[calc(100dvh-210px)] min-h-[520px] w-full overflow-hidden">
                {mobileTab === 'slides' && <div className="h-full">{leftPanel}</div>}
                {mobileTab === 'canvas' && <div className="h-full">{centerPanel}</div>}
                {mobileTab === 'inspector' && <div className="h-full">{rightPanel}</div>}
            </div>

            {/* Masaüstü Görünüm (3 Sürüklenebilir Panel) */}
            <div
                ref={containerRef}
                className="hidden lg:flex w-full h-[calc(100vh-145px)] min-h-[620px] overflow-hidden gap-0 relative select-none"
            >
                {/* ══ 1. SOL PANEL (Filmstrip) ══ */}
                {!isLeftCollapsed ? (
                    <div
                        style={{ width: `${leftWidth}px` }}
                        className="flex-shrink-0 h-full overflow-hidden transition-[width] duration-75 relative flex flex-col"
                    >
                        {leftPanel}
                    </div>
                ) : (
                    <div className="w-10 flex-shrink-0 h-full bg-white border-2 border-slate-200 rounded-2xl shadow-sm flex flex-col items-center py-3 gap-3 justify-between">
                        <Button
                            variant="ghost"
                            size="icon"
                            onClick={() => setIsLeftCollapsed(false)}
                            className="h-8 w-8 text-indigo-600 hover:text-indigo-700 hover:bg-indigo-50 rounded-xl cursor-pointer"
                            title="Sol Slayt Şeridini Aç"
                        >
                            <PanelLeftOpen className="h-4 w-4" />
                        </Button>
                        <span className="[writing-mode:vertical-rl] rotate-180 text-[10px] font-black tracking-widest text-slate-500 uppercase">
                            {leftTitle}
                        </span>
                        <Layers className="h-4 w-4 text-slate-400" />
                    </div>
                )}

                {/* ══ SOL SPLITTER ══ */}
                {!isLeftCollapsed && (
                    <div
                        onMouseDown={handleLeftMouseDown}
                        className="w-2.5 h-full cursor-col-resize flex items-center justify-center group flex-shrink-0 transition-all z-20"
                        title="Genişliği ayarlamak için sürükleyin (Çift tıklayınca gizlenir)"
                        onDoubleClick={() => setIsLeftCollapsed(true)}
                    >
                        <div className="w-1 h-16 rounded-full bg-slate-200 group-hover:bg-indigo-500 group-hover:h-28 group-active:bg-indigo-600 transition-all" />
                    </div>
                )}

                {/* ══ 2. MERKEZ PANEL (Canlı Slayt Kanvası) ══ */}
                <div className="flex-1 min-w-0 h-full overflow-hidden px-0.5">
                    {React.isValidElement(centerPanel)
                        ? React.cloneElement(centerPanel as React.ReactElement<any>, {
                            isLeftCollapsed,
                            onToggleLeftCollapse: () => setIsLeftCollapsed(v => !v),
                            isRightCollapsed,
                            onToggleRightCollapse: () => setIsRightCollapsed(v => !v),
                        })
                        : centerPanel
                    }
                </div>

                {/* ══ SAĞ SPLITTER ══ */}
                {!isRightCollapsed && (
                    <div
                        onMouseDown={handleRightMouseDown}
                        className="w-2.5 h-full cursor-col-resize flex items-center justify-center group flex-shrink-0 transition-all z-20"
                        title="Genişliği ayarlamak için sürükleyin (Çift tıklayınca gizlenir)"
                        onDoubleClick={() => setIsRightCollapsed(true)}
                    >
                        <div className="w-1 h-16 rounded-full bg-slate-200 group-hover:bg-indigo-500 group-hover:h-28 group-active:bg-indigo-600 transition-all" />
                    </div>
                )}

                {/* ══ 3. SAĞ PANEL (Anlık Düzenleyici / Inspector) ══ */}
                {!isRightCollapsed ? (
                    <div
                        style={{ width: `${rightWidth}px` }}
                        className="flex-shrink-0 h-full overflow-hidden transition-[width] duration-75 relative flex flex-col"
                    >
                        {rightPanel}
                    </div>
                ) : (
                    <div className="w-10 flex-shrink-0 h-full bg-white border-2 border-slate-200 rounded-2xl shadow-sm flex flex-col items-center py-3 gap-3 justify-between">
                        <Button
                            variant="ghost"
                            size="icon"
                            onClick={() => setIsRightCollapsed(false)}
                            className="h-8 w-8 text-indigo-600 hover:text-indigo-700 hover:bg-indigo-50 rounded-xl cursor-pointer"
                            title="Sağ Düzenleyiciyi Aç"
                        >
                            <PanelRightOpen className="h-4 w-4" />
                        </Button>
                        <span className="[writing-mode:vertical-rl] text-[10px] font-black tracking-widest text-slate-500 uppercase">
                            {rightTitle}
                        </span>
                        <Sliders className="h-4 w-4 text-slate-400" />
                    </div>
                )}
            </div>
        </div>
    );
}
