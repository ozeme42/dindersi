'use client';

import React, { useEffect, useRef, useState } from 'react';
import { Crosshair, Flashlight, X } from 'lucide-react';
import { cn } from '@/lib/utils';

export type StagePointerMode = 'off' | 'laser' | 'spotlight';

interface TrailPoint {
    x: number;
    y: number;
    t: number;
}

interface PulseRing {
    x: number;
    y: number;
    t: number;
}

/**
 * Full-screen smartboard pointer overlay supporting:
 * - 'laser': 60fps canvas laser dot + fading trail + click ripple rings (pointer-events pass through)
 * - 'spotlight': Dimmed backdrop with smooth GPU radial focus aperture tracking the cursor
 */
export function PresentationLaserSpotlight({
    mode,
    onClose,
}: {
    mode: StagePointerMode;
    onClose: () => void;
}) {
    const canvasRef = useRef<HTMLCanvasElement>(null);
    const spotlightRef = useRef<HTMLDivElement>(null);
    const [spotlightRadius, setSpotlightRadius] = useState<number>(190);
    const [hasMoved, setHasMoved] = useState<boolean>(false);

    const posRef = useRef<{ x: number; y: number; active: boolean }>({
        x: typeof window !== 'undefined' ? window.innerWidth / 2 : 500,
        y: typeof window !== 'undefined' ? window.innerHeight / 2 : 350,
        active: false,
    });
    const trailRef = useRef<TrailPoint[]>([]);
    const ringsRef = useRef<PulseRing[]>([]);

    useEffect(() => {
        if (mode === 'off') {
            trailRef.current = [];
            ringsRef.current = [];
            setHasMoved(false);
            return;
        }

        const handlePointerMove = (e: PointerEvent) => {
            posRef.current = { x: e.clientX, y: e.clientY, active: true };
            setHasMoved(true);

            if (mode === 'laser') {
                trailRef.current.push({ x: e.clientX, y: e.clientY, t: performance.now() });
                if (trailRef.current.length > 26) {
                    trailRef.current.shift();
                }
            } else if (mode === 'spotlight' && spotlightRef.current) {
                spotlightRef.current.style.setProperty('--spot-x', `${e.clientX}px`);
                spotlightRef.current.style.setProperty('--spot-y', `${e.clientY}px`);
            }
        };

        const handlePointerDown = (e: PointerEvent) => {
            if (mode === 'laser') {
                ringsRef.current.push({ x: e.clientX, y: e.clientY, t: performance.now() });
            }
        };

        window.addEventListener('pointermove', handlePointerMove, { passive: true });
        window.addEventListener('pointerdown', handlePointerDown, { passive: true });
        return () => {
            window.removeEventListener('pointermove', handlePointerMove);
            window.removeEventListener('pointerdown', handlePointerDown);
        };
    }, [mode]);

    useEffect(() => {
        if (mode !== 'laser') return;
        const canvas = canvasRef.current;
        if (!canvas) return;
        const ctx = canvas.getContext('2d');
        if (!ctx) return;

        let rafId = 0;

        const resize = () => {
            const dpr = Math.min(window.devicePixelRatio || 1, 2);
            canvas.width = window.innerWidth * dpr;
            canvas.height = window.innerHeight * dpr;
            ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
        };
        resize();
        window.addEventListener('resize', resize);

        const render = (now: number) => {
            ctx.clearRect(0, 0, window.innerWidth, window.innerHeight);

            // Fade out trail older than 260ms
            trailRef.current = trailRef.current.filter((p) => now - p.t < 260);
            const pts = trailRef.current;

            if (pts.length > 1) {
                for (let i = 1; i < pts.length; i++) {
                    const p0 = pts[i - 1];
                    const p1 = pts[i];
                    const life = 1 - (now - p1.t) / 260;
                    if (life <= 0) continue;

                    ctx.beginPath();
                    ctx.moveTo(p0.x, p0.y);
                    ctx.lineTo(p1.x, p1.y);
                    ctx.strokeStyle = `rgba(244, 63, 94, ${Math.min(0.85, life * 0.85)})`;
                    ctx.lineWidth = Math.max(1.5, life * 7);
                    ctx.lineCap = 'round';
                    ctx.stroke();
                }
            }

            // Expanding click pulse rings
            ringsRef.current = ringsRef.current.filter((r) => now - r.t < 520);
            for (const r of ringsRef.current) {
                const progress = (now - r.t) / 520;
                const radius = 8 + progress * 44;
                const alpha = (1 - progress) * 0.85;
                ctx.beginPath();
                ctx.arc(r.x, r.y, radius, 0, Math.PI * 2);
                ctx.strokeStyle = `rgba(251, 191, 36, ${alpha})`;
                ctx.lineWidth = 3 * (1 - progress);
                ctx.stroke();
            }

            // Crisp active laser dot
            if (posRef.current.active) {
                const { x, y } = posRef.current;
                const glow = ctx.createRadialGradient(x, y, 0, x, y, 22);
                glow.addColorStop(0, 'rgba(255, 255, 255, 0.98)');
                glow.addColorStop(0.22, 'rgba(244, 63, 94, 0.92)');
                glow.addColorStop(0.55, 'rgba(244, 63, 94, 0.3)');
                glow.addColorStop(1, 'rgba(244, 63, 94, 0)');
                ctx.fillStyle = glow;
                ctx.beginPath();
                ctx.arc(x, y, 22, 0, Math.PI * 2);
                ctx.fill();

                ctx.beginPath();
                ctx.arc(x, y, 4.2, 0, Math.PI * 2);
                ctx.fillStyle = '#ffffff';
                ctx.fill();
            }

            rafId = requestAnimationFrame(render);
        };

        rafId = requestAnimationFrame(render);
        return () => {
            cancelAnimationFrame(rafId);
            window.removeEventListener('resize', resize);
        };
    }, [mode]);

    if (mode === 'off') return null;

    return (
        <>
            {mode === 'laser' && (
                <canvas
                    ref={canvasRef}
                    className="fixed inset-0 w-screen h-screen pointer-events-none z-[85]"
                />
            )}

            {mode === 'spotlight' && (
                <div
                    ref={spotlightRef}
                    className="fixed inset-0 pointer-events-none z-[84] transition-opacity duration-200"
                    style={
                        {
                            '--spot-x': '50vw',
                            '--spot-y': '48vh',
                            background: `radial-gradient(circle ${spotlightRadius}px at var(--spot-x) var(--spot-y), rgba(0, 0, 0, 0) 0%, rgba(2, 6, 23, 0.14) ${Math.round(spotlightRadius * 0.72)}px, rgba(2, 6, 23, 0.76) ${spotlightRadius + 24}px, rgba(2, 6, 23, 0.84) 100%)`,
                        } as React.CSSProperties
                    }
                />
            )}

            {/* Floating mini control pill */}
            <div className="fixed top-4 right-4 z-[88] flex items-center gap-1.5 px-3 py-1.5 rounded-full bg-slate-950/90 text-white border border-white/20 shadow-xl backdrop-blur-xl text-xs font-bold select-none pointer-events-auto">
                {mode === 'laser' ? (
                    <>
                        <span className="w-2.5 h-2.5 rounded-full bg-rose-500 shadow-[0_0_10px_#f43f5e]" />
                        <Crosshair className="w-3.5 h-3.5 text-rose-400" />
                        <span>Lazer İşaretçi (L)</span>
                        {!hasMoved && (
                            <span className="text-[10px] text-slate-400 hidden sm:inline">• İmleci hareket ettir</span>
                        )}
                    </>
                ) : (
                    <>
                        <Flashlight className="w-3.5 h-3.5 text-amber-400" />
                        <span>Sahne Feneri (S)</span>
                        <div className="flex items-center gap-1 ml-1 pl-2 border-l border-white/15">
                            {[
                                { label: 'S', r: 125, title: 'Dar Odak' },
                                { label: 'M', r: 190, title: 'Orta Odak' },
                                { label: 'L', r: 270, title: 'Geniş Odak' },
                            ].map((opt) => (
                                <button
                                    key={opt.label}
                                    type="button"
                                    onClick={() => setSpotlightRadius(opt.r)}
                                    title={opt.title}
                                    className={cn(
                                        "w-5 h-5 rounded-full text-[10px] font-black transition-colors cursor-pointer",
                                        spotlightRadius === opt.r
                                            ? "bg-amber-400 text-slate-950"
                                            : "bg-white/10 text-slate-300 hover:bg-white/20"
                                    )}
                                >
                                    {opt.label}
                                </button>
                            ))}
                        </div>
                    </>
                )}

                <button
                    type="button"
                    onClick={onClose}
                    className="ml-1 w-5 h-5 rounded-full bg-white/10 hover:bg-rose-500/80 text-white flex items-center justify-center transition-colors cursor-pointer"
                    title="Kapat (ESC)"
                >
                    <X className="w-3 h-3" />
                </button>
            </div>
        </>
    );
}
