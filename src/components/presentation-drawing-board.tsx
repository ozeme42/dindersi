'use client';

import React, { useRef, useState, useEffect, useCallback } from 'react';
import { 
    Pencil, Highlighter, Eraser, MoveRight, Square, Circle, 
    Type, Undo2, Redo2, Trash2, Download, Eye, EyeOff, 
    X, Sparkles, Wand2, Grid, AlignJustify, Palette, ChevronUp,
    ChevronDown, GripVertical, Shapes, MoreHorizontal, Minus
} from 'lucide-react';
import { motion } from 'framer-motion';
import { cn } from '@/lib/utils';
import { Button } from '@/components/ui/button';
import { Slider } from '@/components/ui/slider';
import { Popover, PopoverContent, PopoverTrigger } from '@/components/ui/popover';
import { useToast } from '@/hooks/use-toast';

export type DrawingTool = 
    | 'pen' 
    | 'highlighter' 
    | 'laser' 
    | 'arrow' 
    | 'line' 
    | 'rect' 
    | 'circle' 
    | 'eraser' 
    | 'text';

export type BoardSurface = 'transparent' | 'white' | 'dark' | 'grid' | 'lined';

interface LaserPoint {
    x: number;
    y: number;
    alpha: number;
    size: number;
}

interface TextItem {
    id: string;
    text: string;
    x: number;
    y: number;
    color: string;
    fontSize: number;
}

export interface PresentationDrawingBoardProps {
    isOpen: boolean;
    onClose: () => void;
    isDarkMode?: boolean;
}

const PRESET_COLORS = [
    { label: 'Kırmızı', value: '#ef4444' },
    { label: 'Sarı', value: '#eab308' },
    { label: 'Yeşil', value: '#22c55e' },
    { label: 'Cyan / Camgöbeği', value: '#06b6d4' },
    { label: 'Mavi', value: '#3b82f6' },
    { label: 'Mor', value: '#a855f7' },
    { label: 'Pembe', value: '#ec4899' },
    { label: 'Turuncu', value: '#f97316' },
    { label: 'Beyaz', value: '#ffffff' },
    { label: 'Siyah', value: '#0f172a' },
];

const PRESET_STROKES = [
    { label: 'İnce', value: 2 },
    { label: 'Normal', value: 5 },
    { label: 'Kalın', value: 10 },
    { label: 'Vurgu', value: 18 },
    { label: 'Dev', value: 30 },
];

export function PresentationDrawingBoard({
    isOpen,
    onClose,
    isDarkMode = true
}: PresentationDrawingBoardProps) {
    const { toast } = useToast();

    // Canvas Referansları
    const containerRef = useRef<HTMLDivElement>(null);
    const canvasRef = useRef<HTMLCanvasElement>(null);
    const tempCanvasRef = useRef<HTMLCanvasElement>(null);
    const laserCanvasRef = useRef<HTMLCanvasElement>(null);

    // Contexts
    const [ctx, setCtx] = useState<CanvasRenderingContext2D | null>(null);
    const [tempCtx, setTempCtx] = useState<CanvasRenderingContext2D | null>(null);
    const [laserCtx, setLaserCtx] = useState<CanvasRenderingContext2D | null>(null);

    // Çizim Ayarları
    const [tool, setTool] = useState<DrawingTool>('pen');
    const [color, setColor] = useState(isDarkMode ? '#06b6d4' : '#0f172a'); // Temaya göre varsayılan mürekkep
    const [strokeWidth, setStrokeWidth] = useState(4);
    const [surface, setSurface] = useState<BoardSurface>('transparent');

    useEffect(() => {
        setColor(prev => {
            if (!isDarkMode && prev === '#06b6d4') return '#0f172a';
            if (isDarkMode && prev === '#0f172a') return '#06b6d4';
            return prev;
        });
    }, [isDarkMode]);
    const [isDrawing, setIsDrawing] = useState(false);
    const [isLayerVisible, setIsLayerVisible] = useState(true);

    // Toolbar Durumları (Varsayılan: Alt Çubuk)
    const [toolbarPosition, setToolbarPosition] = useState<'top' | 'bottom'>('bottom');

    // Metin Ekleme
    const [textItems, setTextItems] = useState<TextItem[]>([]);
    const [activeTextInput, setActiveTextInput] = useState<{ x: number; y: number } | null>(null);
    const [currentTextValue, setCurrentTextValue] = useState('');

    // Geçmiş (Undo / Redo)
    const [history, setHistory] = useState<ImageData[]>([]);
    const [historyStep, setHistoryStep] = useState(-1);

    // Çizim Yolu & Hassasiyet Referansları
    const isDrawingRef = useRef(false);
    const startPointRef = useRef<{ x: number; y: number }>({ x: 0, y: 0 });
    const lastPointRef = useRef<{ x: number; y: number } | null>(null);
    const lastMidPointRef = useRef<{ x: number; y: number } | null>(null);
    const pointsCountRef = useRef(0);

    // Lazer Kuyruğu
    const laserPointsRef = useRef<LaserPoint[]>([]);
    const laserAnimRef = useRef<number | null>(null);

    // ─── CANVAS BOYUTLANDIRMA & BAŞLATMA ───
    const initCanvases = useCallback(() => {
        if (!containerRef.current) return;
        const width = containerRef.current.clientWidth;
        const height = containerRef.current.clientHeight;

        if (canvasRef.current) {
            canvasRef.current.width = width;
            canvasRef.current.height = height;
            const c = canvasRef.current.getContext('2d', { willReadFrequently: true });
            if (c) {
                c.lineCap = 'round';
                c.lineJoin = 'round';
                c.imageSmoothingEnabled = true;
                c.imageSmoothingQuality = 'high';
                setCtx(c);

                // İlk boş snapshot kaydet
                const snapshot = c.getImageData(0, 0, width, height);
                setHistory([snapshot]);
                setHistoryStep(0);
            }
        }

        if (tempCanvasRef.current) {
            tempCanvasRef.current.width = width;
            tempCanvasRef.current.height = height;
            const tc = tempCanvasRef.current.getContext('2d');
            if (tc) {
                tc.lineCap = 'round';
                tc.lineJoin = 'round';
                tc.imageSmoothingEnabled = true;
                tc.imageSmoothingQuality = 'high';
                setTempCtx(tc);
            }
        }

        if (laserCanvasRef.current) {
            laserCanvasRef.current.width = width;
            laserCanvasRef.current.height = height;
            const lc = laserCanvasRef.current.getContext('2d');
            if (lc) setLaserCtx(lc);
        }
    }, []);

    useEffect(() => {
        if (isOpen) {
            initCanvases();
            const handleResize = () => initCanvases();
            window.addEventListener('resize', handleResize);
            return () => window.removeEventListener('resize', handleResize);
        }
    }, [isOpen, initCanvases]);

    // ─── GEÇMİŞ KAYIT (SNAPSHOT) ───
    const saveSnapshot = useCallback(() => {
        if (!ctx || !canvasRef.current) return;
        const w = canvasRef.current.width;
        const h = canvasRef.current.height;
        const snapshot = ctx.getImageData(0, 0, w, h);

        setHistory(prev => {
            const nextHistory = prev.slice(0, historyStep + 1);
            if (nextHistory.length >= 25) nextHistory.shift();
            return [...nextHistory, snapshot];
        });
        setHistoryStep(prev => Math.min(prev + 1, 24));
    }, [ctx, historyStep]);

    // ─── GERİ AL / İLERİ AL ───
    const undo = useCallback(() => {
        if (!ctx || !canvasRef.current || historyStep <= 0) return;
        const targetStep = historyStep - 1;
        const targetSnapshot = history[targetStep];
        if (targetSnapshot) {
            ctx.putImageData(targetSnapshot, 0, 0);
            setHistoryStep(targetStep);
        }
    }, [ctx, history, historyStep]);

    const redo = useCallback(() => {
        if (!ctx || !canvasRef.current || historyStep >= history.length - 1) return;
        const targetStep = historyStep + 1;
        const targetSnapshot = history[targetStep];
        if (targetSnapshot) {
            ctx.putImageData(targetSnapshot, 0, 0);
            setHistoryStep(targetStep);
        }
    }, [ctx, history, historyStep]);

    // ─── TÜMÜNÜ TEMİZLE ───
    const clearCanvas = useCallback(() => {
        if (!ctx || !canvasRef.current) return;
        ctx.clearRect(0, 0, canvasRef.current.width, canvasRef.current.height);
        setTextItems([]);
        setActiveTextInput(null);
        saveSnapshot();
        toast({ title: 'Tahta Temizlendi', description: 'Tüm çizimler temizlendi.' });
    }, [ctx, saveSnapshot, toast]);

    // ─── KOORDİNAT HESAPLAMA (Piksel Hassas Ölçekleme) ───
    const getCoords = (e: React.PointerEvent<HTMLCanvasElement> | PointerEvent) => {
        const canvas = canvasRef.current;
        if (!canvas) return { x: 0, y: 0 };
        const rect = canvas.getBoundingClientRect();
        if (!rect.width || !rect.height) return { x: 0, y: 0 };
        const scaleX = canvas.width / rect.width;
        const scaleY = canvas.height / rect.height;
        return {
            x: (e.clientX - rect.left) * scaleX,
            y: (e.clientY - rect.top) * scaleY,
        };
    };

    // ─── LAZER ANİMASYON DÖNGÜSÜ ───
    useEffect(() => {
        if (!isOpen) return;

        const animateLaser = () => {
            if (laserCtx && laserCanvasRef.current) {
                laserCtx.clearRect(0, 0, laserCanvasRef.current.width, laserCanvasRef.current.height);

                laserPointsRef.current = laserPointsRef.current
                    .map(p => ({ ...p, alpha: p.alpha - 0.04, size: p.size * 0.95 }))
                    .filter(p => p.alpha > 0);

                laserPointsRef.current.forEach((point) => {
                    laserCtx.save();
                    laserCtx.beginPath();
                    laserCtx.arc(point.x, point.y, Math.max(point.size, 2), 0, Math.PI * 2);
                    laserCtx.fillStyle = `rgba(239, 68, 68, ${point.alpha})`;
                    laserCtx.shadowColor = '#ef4444';
                    laserCtx.shadowBlur = 15;
                    laserCtx.fill();
                    laserCtx.restore();
                });
            }
            laserAnimRef.current = requestAnimationFrame(animateLaser);
        };

        laserAnimRef.current = requestAnimationFrame(animateLaser);
        return () => {
            if (laserAnimRef.current) cancelAnimationFrame(laserAnimRef.current);
        };
    }, [isOpen, laserCtx]);

    // ─── OK ÇİZME YARDIMCISI ───
    const drawArrow = (context: CanvasRenderingContext2D, fromX: number, fromY: number, toX: number, toY: number) => {
        const headlen = Math.max(strokeWidth * 3.5, 14);
        const dx = toX - fromX;
        const dy = toY - fromY;
        const angle = Math.atan2(dy, dx);

        context.beginPath();
        context.moveTo(fromX, fromY);
        context.lineTo(toX, toY);
        context.stroke();

        // Ok Başı
        context.beginPath();
        context.moveTo(toX, toY);
        context.lineTo(toX - headlen * Math.cos(angle - Math.PI / 6), toY - headlen * Math.sin(angle - Math.PI / 6));
        context.lineTo(toX - headlen * Math.cos(angle + Math.PI / 6), toY - headlen * Math.sin(angle + Math.PI / 6));
        context.closePath();
        context.fillStyle = context.strokeStyle;
        context.fill();
    };

    // ─── ÇİZİM YARDIMCILARI (Hassasiyet & Anında Nokta) ───
    const setupDrawingContext = (context: CanvasRenderingContext2D, activeTool: DrawingTool) => {
        context.lineCap = 'round';
        context.lineJoin = 'round';

        if (activeTool === 'eraser') {
            context.globalCompositeOperation = surface === 'transparent' ? 'destination-out' : 'source-over';
            context.strokeStyle = surface === 'white' ? '#ffffff' : (surface === 'dark' ? '#020617' : '#000000');
            context.fillStyle = context.strokeStyle;
            context.lineWidth = strokeWidth * 3;
            context.globalAlpha = 1.0;
        } else if (activeTool === 'highlighter') {
            context.globalCompositeOperation = 'source-over';
            context.strokeStyle = color;
            context.fillStyle = color;
            context.globalAlpha = 0.35;
            context.lineWidth = strokeWidth * 3;
        } else {
            context.globalCompositeOperation = 'source-over';
            context.strokeStyle = color;
            context.fillStyle = color;
            context.globalAlpha = 1.0;
            context.lineWidth = strokeWidth;
        }
    };

    const drawInstantDot = (context: CanvasRenderingContext2D, coords: { x: number; y: number }, activeTool: DrawingTool) => {
        context.save();
        setupDrawingContext(context, activeTool);
        
        // Kalem için en az 1.8px yarıçap (3.6px çap), tek tık/dokunmayla i, ö, ü noktaları anında net görünür
        const radius = activeTool === 'pen'
            ? Math.max(strokeWidth / 2, 1.8)
            : Math.max((strokeWidth * 3) / 2, 2.8);

        context.beginPath();
        context.arc(coords.x, coords.y, radius, 0, Math.PI * 2);
        context.fill();
        context.restore();
    };

    // ─── POINTER EVENT HANDLERS (Ultra Hassas & Gecikmesiz Çizim) ───
    const handlePointerDown = (e: React.PointerEvent<HTMLCanvasElement>) => {
        if (!ctx || !canvasRef.current) return;
        if (e.pointerType === 'mouse' && e.button !== 0) return;

        // Pointer Capture: Kalem veya parmak hızlı kaydığında çizimin kesilmesini önler
        try {
            e.currentTarget.setPointerCapture(e.pointerId);
        } catch {}

        const coords = getCoords(e);

        if (tool === 'text') {
            setActiveTextInput(coords);
            setCurrentTextValue('');
            return;
        }

        isDrawingRef.current = true;
        setIsDrawing(true);
        startPointRef.current = coords;
        lastPointRef.current = coords;
        lastMidPointRef.current = coords;
        pointsCountRef.current = 1;

        if (tool === 'laser') {
            laserPointsRef.current.push({ x: coords.x, y: coords.y, alpha: 1.0, size: strokeWidth * 2.5 });
            return;
        }

        if (tool === 'pen' || tool === 'highlighter' || tool === 'eraser') {
            // ANINDA NOKTA KOYMA: Kullanıcı tıklayıp çekse bile nokta asla kaybolmaz!
            drawInstantDot(ctx, coords, tool);

            // Devam eden çizgi için context ayarlarını başlat
            ctx.save();
            setupDrawingContext(ctx, tool);
        }
    };

    const handlePointerMove = (e: React.PointerEvent<HTMLCanvasElement>) => {
        const coords = getCoords(e);

        if (tool === 'laser') {
            laserPointsRef.current.push({ x: coords.x, y: coords.y, alpha: 1.0, size: strokeWidth * 2.5 });
            return;
        }

        if (!isDrawingRef.current || !ctx || !tempCtx || !tempCanvasRef.current) return;

        if (e.pointerType === 'mouse' && e.buttons === 0) {
            handlePointerUp(e);
            return;
        }

        if (tool === 'pen' || tool === 'highlighter' || tool === 'eraser') {
            // Yüksek frekanslı tablet/akıllı tahta donanım olaylarını (Coalesced events) yakala
            const rawEvents = (typeof (e.nativeEvent as any)?.getCoalescedEvents === 'function')
                ? ((e.nativeEvent as any).getCoalescedEvents() as PointerEvent[])
                : [];
            const eventsToProcess = (rawEvents && rawEvents.length > 0) ? rawEvents : [e.nativeEvent || e];

            for (const ev of eventsToProcess) {
                const pt = getCoords(ev);
                if (!lastPointRef.current || !lastMidPointRef.current) continue;

                // Titreme engelleme / mikro hareket kontrolü (0.2px)
                const dx = pt.x - lastPointRef.current.x;
                const dy = pt.y - lastPointRef.current.y;
                if (dx * dx + dy * dy < 0.04) continue;

                pointsCountRef.current += 1;
                const currentMidPoint = {
                    x: (lastPointRef.current.x + pt.x) / 2,
                    y: (lastPointRef.current.y + pt.y) / 2,
                };

                ctx.beginPath();
                ctx.moveTo(lastMidPointRef.current.x, lastMidPointRef.current.y);
                ctx.quadraticCurveTo(
                    lastPointRef.current.x,
                    lastPointRef.current.y,
                    currentMidPoint.x,
                    currentMidPoint.y
                );
                ctx.stroke();

                lastPointRef.current = pt;
                lastMidPointRef.current = currentMidPoint;
            }
        } else {
            // Şekil Çizimi (Geçici Canvas'ta Canlı Önizleme)
            tempCtx.clearRect(0, 0, tempCanvasRef.current.width, tempCanvasRef.current.height);
            tempCtx.strokeStyle = color;
            tempCtx.lineWidth = strokeWidth;
            tempCtx.globalAlpha = 1.0;

            const startX = startPointRef.current.x;
            const startY = startPointRef.current.y;
            const width = coords.x - startX;
            const height = coords.y - startY;

            if (tool === 'line') {
                tempCtx.beginPath();
                tempCtx.moveTo(startX, startY);
                tempCtx.lineTo(coords.x, coords.y);
                tempCtx.stroke();
            } else if (tool === 'arrow') {
                drawArrow(tempCtx, startX, startY, coords.x, coords.y);
            } else if (tool === 'rect') {
                tempCtx.strokeRect(startX, startY, width, height);
            } else if (tool === 'circle') {
                tempCtx.beginPath();
                const radiusX = Math.abs(width / 2);
                const radiusY = Math.abs(height / 2);
                const centerX = startX + width / 2;
                const centerY = startY + height / 2;
                tempCtx.ellipse(centerX, centerY, radiusX, radiusY, 0, 0, Math.PI * 2);
                tempCtx.stroke();
            }
        }
    };

    const handlePointerUp = (e: React.PointerEvent<HTMLCanvasElement>) => {
        try {
            if (e.currentTarget?.hasPointerCapture?.(e.pointerId)) {
                e.currentTarget.releasePointerCapture(e.pointerId);
            }
        } catch {}

        if (!isDrawingRef.current && tool !== 'laser') return;
        isDrawingRef.current = false;
        setIsDrawing(false);

        if (tool === 'laser') return;
        if (!ctx || !canvasRef.current || !tempCanvasRef.current || !tempCtx) return;

        if (tool === 'pen' || tool === 'highlighter' || tool === 'eraser') {
            // Eğer çizgi çekildiyse son segmenti pürüzsüzce bağla
            if (pointsCountRef.current > 1 && lastPointRef.current && lastMidPointRef.current) {
                ctx.beginPath();
                ctx.moveTo(lastMidPointRef.current.x, lastMidPointRef.current.y);
                ctx.lineTo(lastPointRef.current.x, lastPointRef.current.y);
                ctx.stroke();
            } else if (pointsCountRef.current <= 1 && startPointRef.current) {
                // Kullanıcı sadece tek bir tıkla nokta koyup kaldırdıysa garantiye al
                drawInstantDot(ctx, startPointRef.current, tool);
            }
            ctx.restore();
        } else {
            // Geçici canvas'taki şekli ana canvas'a aktar
            const coords = getCoords(e);
            ctx.save();
            ctx.strokeStyle = color;
            ctx.lineWidth = strokeWidth;
            ctx.globalAlpha = 1.0;

            const startX = startPointRef.current.x;
            const startY = startPointRef.current.y;
            const width = coords.x - startX;
            const height = coords.y - startY;

            if (tool === 'line') {
                ctx.beginPath();
                ctx.moveTo(startX, startY);
                ctx.lineTo(coords.x, coords.y);
                ctx.stroke();
            } else if (tool === 'arrow') {
                drawArrow(ctx, startX, startY, coords.x, coords.y);
            } else if (tool === 'rect') {
                ctx.strokeRect(startX, startY, width, height);
            } else if (tool === 'circle') {
                ctx.beginPath();
                const radiusX = Math.abs(width / 2);
                const radiusY = Math.abs(height / 2);
                const centerX = startX + width / 2;
                const centerY = startY + height / 2;
                ctx.ellipse(centerX, centerY, radiusX, radiusY, 0, 0, Math.PI * 2);
                ctx.stroke();
            }
            ctx.restore();
            tempCtx.clearRect(0, 0, tempCanvasRef.current.width, tempCanvasRef.current.height);
        }

        lastPointRef.current = null;
        lastMidPointRef.current = null;
        pointsCountRef.current = 0;
        saveSnapshot();
    };

    // ─── METİN EKLEME ONAYI ───
    const handleAddText = () => {
        if (!activeTextInput || !currentTextValue.trim()) {
            setActiveTextInput(null);
            return;
        }

        const newItem: TextItem = {
            id: Date.now().toString(),
            text: currentTextValue,
            x: activeTextInput.x,
            y: activeTextInput.y,
            color: color,
            fontSize: Math.max(strokeWidth * 4, 18),
        };

        if (ctx) {
            ctx.save();
            ctx.font = `bold ${newItem.fontSize}px sans-serif`;
            ctx.fillStyle = newItem.color;
            ctx.fillText(newItem.text, newItem.x, newItem.y + newItem.fontSize);
            ctx.restore();
            saveSnapshot();
        }

        setTextItems(prev => [...prev, newItem]);
        setActiveTextInput(null);
        setCurrentTextValue('');
    };

    // ─── ÇİZİMİ / GÖRÜNTÜYÜ İNDİR (PNG) ───
    const exportDrawing = () => {
        if (!canvasRef.current) return;
        const link = document.createElement('a');
        link.download = `dindersi-not-${new Date().toISOString().slice(0, 10)}.png`;
        link.href = canvasRef.current.toDataURL('image/png');
        link.click();
        toast({ title: 'Kaydedildi', description: 'Çizim ve notlar PNG olarak indirildi.' });
    };

    // ─── KLAVYE KISAYOLLARI ───
    useEffect(() => {
        if (!isOpen) return;

        const handleKeyDown = (e: KeyboardEvent) => {
            if (activeTextInput) return; // Metin yazarken engelle

            const target = e.target as HTMLElement | null;
            const isTypingField =
                !!target &&
                (target.tagName === 'INPUT' ||
                    target.tagName === 'TEXTAREA' ||
                    target.tagName === 'SELECT' ||
                    target.isContentEditable);
            if (isTypingField) return;

            const hasOpenPopover = !!document.querySelector('[role="dialog"][data-state="open"]');

            // Ctrl/Cmd kombinasyonları
            if (e.ctrlKey || e.metaKey) {
                const key = e.key.toLowerCase();
                if (key === 'z' && e.shiftKey) {
                    e.preventDefault();
                    redo();
                } else if (key === 'z') {
                    e.preventDefault();
                    undo();
                } else if (key === 'y') {
                    e.preventDefault();
                    redo();
                } else if (key === 's') {
                    e.preventDefault();
                    exportDrawing();
                }
                return;
            }

            if (e.altKey) return;

            if (e.key === 'Escape') {
                if (!hasOpenPopover) {
                    e.preventDefault();
                    onClose();
                }
                return;
            }

            if (hasOpenPopover) return;

            if (e.key === 'd' || e.key === 'D') {
                e.preventDefault();
                onClose();
            } else if (e.key === 'p' || e.key === 'P') {
                setTool('pen');
            } else if (e.key === 'h' || e.key === 'H') {
                setTool('highlighter');
            } else if (e.key === 'l' || e.key === 'L') {
                setTool('laser');
            } else if (e.key === 'e' || e.key === 'E') {
                setTool('eraser');
            } else if (e.key === 'a' || e.key === 'A') {
                setTool('arrow');
            } else if (e.key === 'r' || e.key === 'R') {
                setTool('rect');
            } else if (e.key === 'c' || e.key === 'C') {
                setTool('circle');
            } else if (e.key === 't' || e.key === 'T') {
                setTool('text');
            } else if (e.key === '[') {
                e.preventDefault();
                setStrokeWidth((w) => Math.max(1, w - 1));
            } else if (e.key === ']') {
                e.preventDefault();
                setStrokeWidth((w) => Math.min(40, w + 1));
            }
        };

        window.addEventListener('keydown', handleKeyDown);
        return () => window.removeEventListener('keydown', handleKeyDown);
    }, [isOpen, activeTextInput, undo, redo, onClose]);

    if (!isOpen) return null;

    return (
        <div 
            ref={containerRef}
            className={cn(
                "fixed inset-0 z-50 overflow-hidden select-none transition-colors duration-300 pointer-events-auto",
                surface === 'white' && "bg-white",
                surface === 'dark' && "bg-[#020617]",
                surface === 'grid' && (isDarkMode ? "bg-[#020617] bg-[radial-gradient(#334155_1px,transparent_1px)] [background-size:24px_24px]" : "bg-[#faf8f3] bg-[radial-gradient(#cbd5e1_1px,transparent_1px)] [background-size:24px_24px]"),
                surface === 'lined' && (isDarkMode ? "bg-[#020617] bg-[linear-gradient(to_bottom,#1e293b_1px,transparent_1px)] [background-size:100%_36px]" : "bg-[#faf8f3] bg-[linear-gradient(to_bottom,#cbd5e1_1px,transparent_1px)] [background-size:100%_36px]"),
                surface === 'transparent' && (isDarkMode ? "bg-black/5" : "bg-slate-900/[0.03]")
            )}
        >
            {/* ══ ÇİZİM KATMANLARI (CANVAS) ══ */}
            <canvas
                ref={canvasRef}
                onPointerDown={handlePointerDown}
                onPointerMove={handlePointerMove}
                onPointerUp={handlePointerUp}
                onPointerCancel={handlePointerUp}
                style={{ touchAction: 'none' }}
                className={cn(
                    "absolute inset-0 w-full h-full touch-none z-10",
                    !isLayerVisible && "opacity-0 pointer-events-none",
                    tool === 'laser' ? "cursor-crosshair" : (tool === 'eraser' ? "cursor-cell" : "cursor-crosshair")
                )}
            />

            {/* Geçici Şekil Önizleme Katmanı */}
            <canvas
                ref={tempCanvasRef}
                className="absolute inset-0 w-full h-full pointer-events-none z-20 touch-none"
            />

            {/* Lazer Katmanı */}
            <canvas
                ref={laserCanvasRef}
                className="absolute inset-0 w-full h-full pointer-events-none z-30 touch-none"
            />

            {/* Metin Giriş Alanı */}
            {activeTextInput && (
                <div 
                    className={cn(
                        "absolute z-40 flex items-center gap-1.5 p-1 rounded-xl border shadow-2xl backdrop-blur-xl",
                        isDarkMode ? "bg-slate-900/90 border-white/20" : "bg-white/95 border-slate-300"
                    )}
                    style={{ left: activeTextInput.x, top: activeTextInput.y }}
                >
                    <input
                        type="text"
                        autoFocus
                        value={currentTextValue}
                        onChange={(e) => setCurrentTextValue(e.target.value)}
                        onKeyDown={(e) => {
                            if (e.key === 'Enter') handleAddText();
                            if (e.key === 'Escape') {
                                setActiveTextInput(null);
                                setCurrentTextValue('');
                            }
                        }}
                        aria-label="Tahtaya eklenecek metin"
                        placeholder="Notunuzu yazın ve Enter'a basın..."
                        className={cn(
                            "h-9 px-3 text-sm bg-transparent border-0 font-bold focus:outline-none min-w-[240px]",
                            isDarkMode ? "text-white placeholder:text-slate-500" : "text-slate-900 placeholder:text-slate-400"
                        )}
                    />
                    <Button type="button" size="sm" onClick={handleAddText} className="h-7 px-2.5 text-xs bg-indigo-600 hover:bg-indigo-500 text-white cursor-pointer active:scale-95">
                        Ekle
                    </Button>
                    <Button
                        type="button"
                        size="sm"
                        variant="ghost"
                        onClick={() => {
                            setActiveTextInput(null);
                            setCurrentTextValue('');
                        }}
                        aria-label="Metin eklemeyi iptal et"
                        className={cn("h-7 w-7 p-0 cursor-pointer active:scale-90", isDarkMode ? "text-slate-400 hover:text-white" : "text-slate-500 hover:text-slate-900")}
                    >
                        <X className="w-3.5 h-3.5" />
                    </Button>
                </div>
            )}

            {/* ══ ULTRA-KOMPAKT SÜRÜKLENEBİLİR ÇİZİM ARAÇ ÇUBUĞU ══ */}
            <motion.div
                drag
                dragMomentum={false}
                dragConstraints={containerRef}
                initial={{ y: 30, opacity: 0 }}
                animate={{ y: 0, opacity: 1 }}
                exit={{ y: 30, opacity: 0 }}
                className="fixed bottom-6 left-1/2 -translate-x-1/2 z-50 flex items-center touch-none"
            >
                {/* Ana Kompakt Kapsayıcı */}
                <div className={cn(
                    "flex items-center gap-1 p-1.5 rounded-2xl backdrop-blur-3xl border select-none transition-colors",
                    isDarkMode
                        ? "bg-slate-900/95 border-white/20 shadow-[0_0_40px_rgba(0,0,0,0.8)] text-white"
                        : "bg-white/95 border-slate-300 shadow-[0_12px_36px_rgba(15,23,42,0.18)] text-slate-800"
                )}>
                    
                    {/* Sürükleme Tutamacı */}
                    <div 
                        className={cn(
                            "flex items-center justify-center px-1 py-1.5 cursor-grab active:cursor-grabbing border-r",
                            isDarkMode ? "text-slate-400 hover:text-white border-white/15" : "text-slate-400 hover:text-slate-700 border-slate-200"
                        )}
                        title="Sürüklemek için basılı tutun"
                    >
                        <GripVertical className="w-4 h-4" />
                    </div>

                    {/* 1. Ana Araçlar (Kalem, Fosforlu, Lazer, Şekiller, Silgi) */}
                    <div className={cn("flex items-center gap-0.5 pr-1 border-r", isDarkMode ? "border-white/15" : "border-slate-200")}>
                        <Button
                            type="button"
                            variant="ghost"
                            size="icon"
                            onClick={() => setTool('pen')}
                            aria-label="Kalem"
                            aria-pressed={tool === 'pen'}
                            className={cn(
                                "h-9 w-9 rounded-xl transition-all cursor-pointer active:scale-95 focus-visible:ring-2 focus-visible:ring-amber-400",
                                tool === 'pen' ? "bg-indigo-600 text-white shadow-md shadow-indigo-500/40" : (isDarkMode ? "text-slate-300 hover:bg-white/10" : "text-slate-600 hover:bg-slate-100")
                            )}
                            title="Kalem (P)"
                        >
                            <Pencil className="w-4 h-4" />
                        </Button>

                        <Button
                            type="button"
                            variant="ghost"
                            size="icon"
                            onClick={() => setTool('highlighter')}
                            aria-label="Fosforlu vurgulayıcı"
                            aria-pressed={tool === 'highlighter'}
                            className={cn(
                                "h-9 w-9 rounded-xl transition-all cursor-pointer active:scale-95 focus-visible:ring-2 focus-visible:ring-amber-400",
                                tool === 'highlighter' ? "bg-amber-500 text-slate-950 font-bold shadow-md shadow-amber-500/40" : (isDarkMode ? "text-slate-300 hover:bg-white/10" : "text-slate-600 hover:bg-slate-100")
                            )}
                            title="Fosforlu Vurgulayıcı (H)"
                        >
                            <Highlighter className="w-4 h-4" />
                        </Button>

                        <Button
                            type="button"
                            variant="ghost"
                            size="icon"
                            onClick={() => setTool('laser')}
                            aria-label="Lazer işaretçi"
                            aria-pressed={tool === 'laser'}
                            className={cn(
                                "h-9 w-9 rounded-xl transition-all cursor-pointer active:scale-95 focus-visible:ring-2 focus-visible:ring-amber-400",
                                tool === 'laser' ? "bg-rose-600 text-white shadow-md shadow-rose-500/40" : (isDarkMode ? "text-slate-300 hover:bg-white/10" : "text-slate-600 hover:bg-slate-100")
                            )}
                            title="Lazer İşaretçi (L)"
                        >
                            <Wand2 className={cn("w-4 h-4", tool === 'laser' ? "text-white" : "text-rose-500")} />
                        </Button>

                        {/* Şekiller & Metin Açılır Menüsü */}
                        <Popover>
                            <PopoverTrigger asChild>
                                <Button
                                    type="button"
                                    variant="ghost"
                                    size="icon"
                                    aria-label="Şekiller ve metin araçları"
                                    className={cn(
                                        "h-9 w-9 rounded-xl transition-all cursor-pointer active:scale-95 focus-visible:ring-2 focus-visible:ring-amber-400",
                                        ['arrow', 'rect', 'circle', 'line', 'text'].includes(tool) ? "bg-indigo-600 text-white shadow-md shadow-indigo-500/40" : (isDarkMode ? "text-slate-300 hover:bg-white/10" : "text-slate-600 hover:bg-slate-100")
                                    )}
                                    title="Şekiller & Metin"
                                >
                                    {tool === 'arrow' ? <MoveRight className="w-4 h-4" /> : 
                                     tool === 'rect' ? <Square className="w-4 h-4" /> :
                                     tool === 'circle' ? <Circle className="w-4 h-4" /> :
                                     tool === 'text' ? <Type className="w-4 h-4" /> :
                                     <Shapes className="w-4 h-4" />}
                                </Button>
                            </PopoverTrigger>
                            <PopoverContent side="top" align="center" className={cn("w-48 p-2 rounded-2xl backdrop-blur-3xl shadow-2xl mb-2", isDarkMode ? "border-white/20 bg-slate-950/95 text-white" : "border-slate-200 bg-white text-slate-900")}>
                                <span className={cn("text-[10px] font-bold uppercase tracking-wider block px-2 py-1", isDarkMode ? "text-slate-400" : "text-slate-500")}>Şekiller & Metin</span>
                                <div className="space-y-1">
                                    <button
                                        type="button"
                                        onClick={() => setTool('arrow')}
                                        aria-pressed={tool === 'arrow'}
                                        className={cn(
                                            "w-full flex items-center gap-2 px-2.5 py-1.5 rounded-xl text-xs font-bold transition-all cursor-pointer active:scale-[0.98] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-amber-400",
                                            tool === 'arrow' ? "bg-indigo-600 text-white" : (isDarkMode ? "hover:bg-white/10 text-slate-300" : "hover:bg-slate-100 text-slate-700")
                                        )}
                                    >
                                        <MoveRight className="w-4 h-4" /> <span>Ok Çiz (A)</span>
                                    </button>
                                    <button
                                        type="button"
                                        onClick={() => setTool('rect')}
                                        aria-pressed={tool === 'rect'}
                                        className={cn(
                                            "w-full flex items-center gap-2 px-2.5 py-1.5 rounded-xl text-xs font-bold transition-all cursor-pointer active:scale-[0.98] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-amber-400",
                                            tool === 'rect' ? "bg-indigo-600 text-white" : (isDarkMode ? "hover:bg-white/10 text-slate-300" : "hover:bg-slate-100 text-slate-700")
                                        )}
                                    >
                                        <Square className="w-4 h-4" /> <span>Dikdörtgen (R)</span>
                                    </button>
                                    <button
                                        type="button"
                                        onClick={() => setTool('circle')}
                                        aria-pressed={tool === 'circle'}
                                        className={cn(
                                            "w-full flex items-center gap-2 px-2.5 py-1.5 rounded-xl text-xs font-bold transition-all cursor-pointer active:scale-[0.98] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-amber-400",
                                            tool === 'circle' ? "bg-indigo-600 text-white" : (isDarkMode ? "hover:bg-white/10 text-slate-300" : "hover:bg-slate-100 text-slate-700")
                                        )}
                                    >
                                        <Circle className="w-4 h-4" /> <span>Çember (C)</span>
                                    </button>
                                    <button
                                        type="button"
                                        onClick={() => setTool('line')}
                                        aria-pressed={tool === 'line'}
                                        className={cn(
                                            "w-full flex items-center gap-2 px-2.5 py-1.5 rounded-xl text-xs font-bold transition-all cursor-pointer active:scale-[0.98] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-amber-400",
                                            tool === 'line' ? "bg-indigo-600 text-white" : (isDarkMode ? "hover:bg-white/10 text-slate-300" : "hover:bg-slate-100 text-slate-700")
                                        )}
                                    >
                                        <Minus className="w-4 h-4" /> <span>Düz Çizgi</span>
                                    </button>
                                    <button
                                        type="button"
                                        onClick={() => setTool('text')}
                                        aria-pressed={tool === 'text'}
                                        className={cn(
                                            "w-full flex items-center gap-2 px-2.5 py-1.5 rounded-xl text-xs font-bold transition-all cursor-pointer active:scale-[0.98] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-amber-400",
                                            tool === 'text' ? "bg-indigo-600 text-white" : (isDarkMode ? "hover:bg-white/10 text-slate-300" : "hover:bg-slate-100 text-slate-700")
                                        )}
                                    >
                                        <Type className="w-4 h-4" /> <span>Metin Ekle (T)</span>
                                    </button>
                                </div>
                            </PopoverContent>
                        </Popover>

                        <Button
                            type="button"
                            variant="ghost"
                            size="icon"
                            onClick={() => setTool('eraser')}
                            aria-label="Silgi"
                            aria-pressed={tool === 'eraser'}
                            className={cn(
                                "h-9 w-9 rounded-xl transition-all cursor-pointer active:scale-95 focus-visible:ring-2 focus-visible:ring-amber-400",
                                tool === 'eraser' ? "bg-slate-700 text-white border border-white/30" : (isDarkMode ? "text-slate-300 hover:bg-white/10" : "text-slate-600 hover:bg-slate-100")
                            )}
                            title="Silgi (E)"
                        >
                            <Eraser className="w-4 h-4" />
                        </Button>
                    </div>

                    {/* 2. Renk ve Kalınlık Birleşik Butonu */}
                    <div className={cn("flex items-center px-1 border-r", isDarkMode ? "border-white/15" : "border-slate-200")}>
                        <Popover>
                            <PopoverTrigger asChild>
                                <button
                                    type="button"
                                    aria-label="Renk ve kalınlık seç"
                                    className={cn(
                                        "h-9 px-2 rounded-xl font-bold text-xs flex items-center gap-1.5 border transition-all cursor-pointer active:scale-95 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-amber-400",
                                        isDarkMode ? "bg-white/10 hover:bg-white/20 text-white border-white/10" : "bg-slate-100 hover:bg-slate-200 text-slate-800 border-slate-200"
                                    )}
                                    title="Renk & Kalınlık Seç"
                                >
                                    <div 
                                        className={cn("w-4 h-4 rounded-full shadow-sm border", isDarkMode ? "border-white/60" : "border-slate-400")}
                                        style={{ backgroundColor: color }}
                                    />
                                    <span className="text-[11px] font-mono">{strokeWidth}px</span>
                                </button>
                            </PopoverTrigger>
                            <PopoverContent side="top" align="center" className={cn("w-64 p-3 rounded-2xl backdrop-blur-3xl shadow-2xl mb-2", isDarkMode ? "border-white/20 bg-slate-950/95 text-white" : "border-slate-200 bg-white text-slate-900")}>
                                <span className={cn("text-[11px] font-bold uppercase tracking-wider block mb-2", isDarkMode ? "text-slate-400" : "text-slate-500")}>Renk Paleti</span>
                                <div className="grid grid-cols-5 gap-1.5 mb-3">
                                    {PRESET_COLORS.map((c) => (
                                        <button
                                            key={c.value}
                                            type="button"
                                            onClick={() => setColor(c.value)}
                                            aria-label={`${c.label} rengi`}
                                            aria-pressed={color === c.value}
                                            className={cn(
                                                "w-9 h-9 rounded-xl border-2 transition-transform hover:scale-110 active:scale-90 flex items-center justify-center cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-amber-400",
                                                color === c.value ? (isDarkMode ? "border-white shadow-lg scale-105" : "border-slate-900 shadow-lg scale-105") : "border-slate-300/60"
                                            )}
                                            style={{ backgroundColor: c.value }}
                                            title={c.label}
                                        />
                                    ))}
                                </div>
                                <div className={cn("flex items-center gap-2 pt-2 pb-3 border-t", isDarkMode ? "border-white/10" : "border-slate-200")}>
                                    <span className={cn("text-xs", isDarkMode ? "text-slate-400" : "text-slate-500")}>Özel:</span>
                                    <input 
                                        type="color" 
                                        value={color} 
                                        onChange={(e) => setColor(e.target.value)} 
                                        className="w-full h-7 bg-transparent border-0 cursor-pointer rounded-lg"
                                    />
                                </div>
                                <div className={cn("pt-2 border-t", isDarkMode ? "border-white/10" : "border-slate-200")}>
                                    <div className="flex justify-between items-center mb-1.5">
                                        <span className={cn("text-[11px] font-bold uppercase tracking-wider", isDarkMode ? "text-slate-400" : "text-slate-500")}>Kalınlık</span>
                                        <span className={cn("text-xs font-bold", isDarkMode ? "text-cyan-400" : "text-indigo-600")}>{strokeWidth} px</span>
                                    </div>
                                    <div className="grid grid-cols-5 gap-1 mb-2">
                                        {PRESET_STROKES.map((s) => (
                                            <button
                                                key={s.value}
                                                type="button"
                                                onClick={() => setStrokeWidth(s.value)}
                                                aria-pressed={strokeWidth === s.value}
                                                title={`${s.label} kalınlık (${s.value}px)`}
                                                className={cn(
                                                    "py-1 rounded-lg text-xs font-bold transition-all border cursor-pointer active:scale-95 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-amber-400",
                                                    strokeWidth === s.value ? "bg-indigo-600 border-indigo-400 text-white" : (isDarkMode ? "border-white/10 hover:bg-white/10 text-slate-300" : "border-slate-200 hover:bg-slate-100 text-slate-700")
                                                )}
                                            >
                                                {s.value}
                                            </button>
                                        ))}
                                    </div>
                                    <Slider
                                        value={[strokeWidth]}
                                        min={1}
                                        max={40}
                                        step={1}
                                        onValueChange={(val) => setStrokeWidth(val[0])}
                                        className="py-1"
                                    />
                                </div>
                            </PopoverContent>
                        </Popover>
                    </div>

                    {/* 3. Tahta Arka Plan Türü */}
                    <div className={cn("flex items-center px-0.5 border-r", isDarkMode ? "border-white/15" : "border-slate-200")}>
                        <Popover>
                            <PopoverTrigger asChild>
                                <Button type="button" variant="ghost" size="icon" aria-label="Tahta arka planı seç" className={cn("h-9 w-9 rounded-xl cursor-pointer active:scale-95 focus-visible:ring-2 focus-visible:ring-amber-400", isDarkMode ? "text-slate-300 hover:bg-white/10" : "text-slate-600 hover:bg-slate-100")} title="Tahta Arka Planı">
                                    <Palette className="w-4 h-4" />
                                </Button>
                            </PopoverTrigger>
                            <PopoverContent side="top" align="center" className={cn("w-56 p-2 rounded-2xl backdrop-blur-3xl shadow-2xl mb-2", isDarkMode ? "border-white/20 bg-slate-950/95 text-white" : "border-slate-200 bg-white text-slate-900")}>
                                <span className={cn("text-[10px] font-bold uppercase tracking-wider block px-2 py-1", isDarkMode ? "text-slate-400" : "text-slate-500")}>Tahta Modu</span>
                                <div className="space-y-1">
                                    <button
                                        type="button"
                                        onClick={() => setSurface('transparent')}
                                        aria-pressed={surface === 'transparent'}
                                        className={cn(
                                            "w-full flex items-center gap-2 px-2.5 py-1.5 rounded-xl text-xs font-bold border transition-all cursor-pointer active:scale-[0.98] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-amber-400",
                                            surface === 'transparent' ? "bg-indigo-600 border-indigo-400 text-white" : (isDarkMode ? "border-white/10 hover:bg-white/10 text-slate-300" : "border-slate-200 hover:bg-slate-100 text-slate-700")
                                        )}
                                    >
                                        <Sparkles className="w-3.5 h-3.5 text-cyan-400" />
                                        <span>Şeffaf Sunum</span>
                                    </button>
                                    <button
                                        type="button"
                                        onClick={() => setSurface('dark')}
                                        aria-pressed={surface === 'dark'}
                                        className={cn(
                                            "w-full flex items-center gap-2 px-2.5 py-1.5 rounded-xl text-xs font-bold border transition-all cursor-pointer active:scale-[0.98] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-amber-400",
                                            surface === 'dark' ? "bg-indigo-600 border-indigo-400 text-white" : (isDarkMode ? "border-white/10 hover:bg-white/10 text-slate-300" : "border-slate-200 hover:bg-slate-100 text-slate-700")
                                        )}
                                    >
                                        <div className="w-3.5 h-3.5 rounded bg-slate-950 border border-slate-700" />
                                        <span>Kara Tahta</span>
                                    </button>
                                    <button
                                        type="button"
                                        onClick={() => setSurface('white')}
                                        aria-pressed={surface === 'white'}
                                        className={cn(
                                            "w-full flex items-center gap-2 px-2.5 py-1.5 rounded-xl text-xs font-bold border transition-all cursor-pointer active:scale-[0.98] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-amber-400",
                                            surface === 'white' ? "bg-indigo-600 border-indigo-400 text-white" : (isDarkMode ? "border-white/10 hover:bg-white/10 text-slate-300" : "border-slate-200 hover:bg-slate-100 text-slate-700")
                                        )}
                                    >
                                        <div className="w-3.5 h-3.5 rounded bg-white border border-slate-300" />
                                        <span>Beyaz Tahta</span>
                                    </button>
                                    <button
                                        type="button"
                                        onClick={() => setSurface('grid')}
                                        aria-pressed={surface === 'grid'}
                                        className={cn(
                                            "w-full flex items-center gap-2 px-2.5 py-1.5 rounded-xl text-xs font-bold border transition-all cursor-pointer active:scale-[0.98] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-amber-400",
                                            surface === 'grid' ? "bg-indigo-600 border-indigo-400 text-white" : (isDarkMode ? "border-white/10 hover:bg-white/10 text-slate-300" : "border-slate-200 hover:bg-slate-100 text-slate-700")
                                        )}
                                    >
                                        <Grid className="w-3.5 h-3.5 text-slate-400" />
                                        <span>Kareli Defter</span>
                                    </button>
                                    <button
                                        type="button"
                                        onClick={() => setSurface('lined')}
                                        aria-pressed={surface === 'lined'}
                                        className={cn(
                                            "w-full flex items-center gap-2 px-2.5 py-1.5 rounded-xl text-xs font-bold border transition-all cursor-pointer active:scale-[0.98] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-amber-400",
                                            surface === 'lined' ? "bg-indigo-600 border-indigo-400 text-white" : (isDarkMode ? "border-white/10 hover:bg-white/10 text-slate-300" : "border-slate-200 hover:bg-slate-100 text-slate-700")
                                        )}
                                    >
                                        <AlignJustify className="w-3.5 h-3.5 text-slate-400" />
                                        <span>Çizgili Defter</span>
                                    </button>
                                </div>
                            </PopoverContent>
                        </Popover>
                    </div>

                    {/* 4. Geri Al & Temizle & Diğer */}
                    <div className={cn("flex items-center gap-0.5 px-0.5 border-r", isDarkMode ? "border-white/15" : "border-slate-200")}>
                        <Button
                            type="button"
                            variant="ghost"
                            size="icon"
                            onClick={undo}
                            disabled={historyStep <= 0}
                            aria-label="Geri al"
                            className={cn("h-9 w-9 rounded-xl disabled:opacity-20 cursor-pointer active:scale-95 disabled:cursor-not-allowed disabled:active:scale-100 focus-visible:ring-2 focus-visible:ring-amber-400", isDarkMode ? "text-slate-300 hover:bg-white/10" : "text-slate-600 hover:bg-slate-100")}
                            title="Geri Al (Ctrl+Z)"
                        >
                            <Undo2 className="w-4 h-4" />
                        </Button>

                        <Button
                            type="button"
                            variant="ghost"
                            size="icon"
                            onClick={clearCanvas}
                            aria-label="Tümünü temizle"
                            className="h-9 w-9 rounded-xl text-rose-500 hover:bg-rose-500/15 cursor-pointer active:scale-95 focus-visible:ring-2 focus-visible:ring-amber-400"
                            title="Tümünü Temizle"
                        >
                            <Trash2 className="w-4 h-4" />
                        </Button>

                        <Popover>
                            <PopoverTrigger asChild>
                                <Button type="button" variant="ghost" size="icon" aria-label="Daha fazla seçenek" className={cn("h-9 w-9 rounded-xl cursor-pointer active:scale-95 focus-visible:ring-2 focus-visible:ring-amber-400", isDarkMode ? "text-slate-400 hover:bg-white/10" : "text-slate-500 hover:bg-slate-100")} title="Daha Fazla">
                                    <MoreHorizontal className="w-4 h-4" />
                                </Button>
                            </PopoverTrigger>
                            <PopoverContent side="top" align="center" className={cn("w-48 p-2 rounded-2xl backdrop-blur-3xl shadow-2xl mb-2", isDarkMode ? "border-white/20 bg-slate-950/95 text-white" : "border-slate-200 bg-white text-slate-900")}>
                                <div className="space-y-1">
                                    <button
                                        type="button"
                                        onClick={redo}
                                        disabled={historyStep >= history.length - 1}
                                        className={cn("w-full flex items-center gap-2 px-2.5 py-1.5 rounded-xl text-xs font-bold disabled:opacity-30 transition-all cursor-pointer active:scale-[0.98] disabled:cursor-not-allowed disabled:active:scale-100 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-amber-400", isDarkMode ? "hover:bg-white/10 text-slate-300" : "hover:bg-slate-100 text-slate-700")}
                                    >
                                        <Redo2 className="w-4 h-4" /> <span>İleri Al (Ctrl+Y)</span>
                                    </button>
                                    <button
                                        type="button"
                                        onClick={() => setIsLayerVisible(prev => !prev)}
                                        aria-pressed={!isLayerVisible}
                                        className={cn("w-full flex items-center gap-2 px-2.5 py-1.5 rounded-xl text-xs font-bold transition-all cursor-pointer active:scale-[0.98] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-amber-400", isDarkMode ? "hover:bg-white/10 text-slate-300" : "hover:bg-slate-100 text-slate-700")}
                                    >
                                        {isLayerVisible ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
                                        <span>{isLayerVisible ? 'Çizimleri Gizle' : 'Çizimleri Göster'}</span>
                                    </button>
                                    <button
                                        type="button"
                                        onClick={exportDrawing}
                                        className={cn("w-full flex items-center gap-2 px-2.5 py-1.5 rounded-xl text-xs font-bold transition-all cursor-pointer active:scale-[0.98] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-amber-400", isDarkMode ? "hover:bg-white/10 text-emerald-400" : "hover:bg-emerald-50 text-emerald-700")}
                                    >
                                        <Download className="w-4 h-4" /> <span>PNG Olarak İndir (Ctrl+S)</span>
                                    </button>
                                </div>
                            </PopoverContent>
                        </Popover>
                    </div>

                    {/* 5. Kapat Butonu */}
                    <div className="flex items-center pl-0.5">
                        <Button
                            type="button"
                            variant="ghost"
                            size="icon"
                            onClick={onClose}
                            aria-label="Çizim modunu kapat"
                            className="h-9 w-9 rounded-xl bg-rose-600 hover:bg-rose-500 text-white shadow-md shadow-rose-600/30 transition-all active:scale-95 cursor-pointer focus-visible:ring-2 focus-visible:ring-amber-400 focus-visible:ring-offset-2 focus-visible:ring-offset-slate-900"
                            title="Çizim Modunu Kapat (Esc / D)"
                        >
                            <X className="w-4 h-4" />
                        </Button>
                    </div>
                </div>
            </motion.div>

            {/* Sağ Üst Sabit Hızlı Kapatma Butonu */}
            <div className="fixed top-3 right-4 z-50">
                <Button
                    type="button"
                    onClick={onClose}
                    size="sm"
                    className="h-9 px-3.5 rounded-xl bg-rose-600 hover:bg-rose-500 text-white font-black text-xs shadow-lg shadow-rose-600/40 gap-1.5 border border-rose-400/40 active:scale-95 transition-all cursor-pointer focus-visible:ring-2 focus-visible:ring-amber-400 focus-visible:ring-offset-2 focus-visible:ring-offset-slate-950"
                >
                    <X className="w-4 h-4" />
                    <span>Çizimi Kapat (D)</span>
                </Button>
            </div>
        </div>
    );
}
