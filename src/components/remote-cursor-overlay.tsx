'use client';

import React, { useEffect, useRef, useState } from 'react';
import { createPortal } from 'react-dom';

interface RemoteCursorOverlayProps {
    targetPos: { x: number; y: number };
    visible: boolean;
    clickRippleKey: number;
    accent?: 'indigo' | 'emerald';
    cursorElementId?: string;
}

export function RemoteCursorOverlay({
    targetPos,
    visible,
    clickRippleKey,
    accent = 'indigo',
    cursorElementId = 'qr-remote-cursor',
}: RemoteCursorOverlayProps) {
    const [mounted, setMounted] = useState(false);
    const [fullscreenEl, setFullscreenEl] = useState<Element | null>(null);
    const [showRipple, setShowRipple] = useState(false);

    const nodeRef = useRef<HTMLDivElement | null>(null);
    const targetRef = useRef(targetPos);
    const currentRef = useRef(targetPos);
    const wasVisibleRef = useRef(false);
    const rafRef = useRef<number | null>(null);

    useEffect(() => {
        setMounted(true);
        const onFs = () => setFullscreenEl(document.fullscreenElement);
        onFs();
        document.addEventListener('fullscreenchange', onFs);
        document.addEventListener('webkitfullscreenchange', onFs);
        return () => {
            document.removeEventListener('fullscreenchange', onFs);
            document.removeEventListener('webkitfullscreenchange', onFs);
        };
    }, []);

    useEffect(() => {
        targetRef.current = targetPos;
        if (visible && !wasVisibleRef.current) {
            currentRef.current = targetPos;
        }
        wasVisibleRef.current = visible;
    }, [targetPos, visible]);

    useEffect(() => {
        if (clickRippleKey <= 0) return;
        setShowRipple(true);
        const t = setTimeout(() => setShowRipple(false), 380);
        return () => clearTimeout(t);
    }, [clickRippleKey]);

    useEffect(() => {
        if (!mounted || !visible) return;

        const tick = () => {
            const cur = currentRef.current;
            const tgt = targetRef.current;
            const dx = tgt.x - cur.x;
            const dy = tgt.y - cur.y;

            if (Math.abs(dx) < 0.04 && Math.abs(dy) < 0.04) {
                cur.x = tgt.x;
                cur.y = tgt.y;
            } else {
                // Hızlı ve akıcı 60fps yakalama (gecikme yapmadan titreşimi yumuşatır)
                cur.x += dx * 0.48;
                cur.y += dy * 0.48;
            }

            if (nodeRef.current) {
                const px = (cur.x / 100) * window.innerWidth - 4;
                const py = (cur.y / 100) * window.innerHeight - 2;
                nodeRef.current.style.transform = `translate3d(${px.toFixed(1)}px, ${py.toFixed(1)}px, 0)`;
            }

            rafRef.current = requestAnimationFrame(tick);
        };

        rafRef.current = requestAnimationFrame(tick);
        return () => {
            if (rafRef.current !== null) {
                cancelAnimationFrame(rafRef.current);
                rafRef.current = null;
            }
        };
    }, [mounted, visible]);

    if (!mounted || !visible) return null;

    const initialPx = (currentRef.current.x / 100) * (typeof window !== 'undefined' ? window.innerWidth : 1280) - 4;
    const initialPy = (currentRef.current.y / 100) * (typeof window !== 'undefined' ? window.innerHeight : 720) - 2;

    return createPortal(
        <div
            ref={nodeRef}
            id={cursorElementId}
            className="fixed top-0 left-0 pointer-events-none z-[9999] will-change-transform"
            style={{
                transform: `translate3d(${initialPx.toFixed(1)}px, ${initialPy.toFixed(1)}px, 0)`,
            }}
        >
            <div className="relative">
                <div
                    className={
                        accent === 'emerald'
                            ? 'absolute -inset-2 rounded-full bg-emerald-500/35 blur-sm'
                            : 'absolute -inset-2 rounded-full bg-indigo-500/35 blur-sm'
                    }
                />
                <svg
                    width="34"
                    height="34"
                    viewBox="0 0 24 24"
                    className="relative"
                    style={{ filter: 'drop-shadow(0 3px 6px rgba(0,0,0,0.55))' }}
                >
                    <path
                        d="M4.5 2.5 L4.5 21 L10 15 L14.5 23 L18 21 L13.5 13 L21 13 Z"
                        fill="#facc15"
                        stroke="#0f172a"
                        strokeWidth="1.6"
                        strokeLinejoin="round"
                    />
                </svg>
                {showRipple && (
                    <span
                        className="absolute left-0 top-0 w-12 h-12 rounded-full border-4 border-amber-400 bg-amber-300/30 animate-ping pointer-events-none"
                        style={{ transform: 'translate(-38%, -38%)' }}
                    />
                )}
            </div>
        </div>,
        fullscreenEl || document.body
    );
}
