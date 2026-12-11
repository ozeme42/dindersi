'use client';

import React, { useState, useEffect, useRef, Suspense } from 'react';
import { useSearchParams } from 'next/navigation';
import { 
    Smartphone, ChevronRight, ChevronLeft, Moon, 
    Eye, Timer, ListFilter, RefreshCw, ArrowRight,
    LogOut, AlertCircle, Layers, MousePointer2,
    ArrowUp, ArrowDown, Crosshair, RotateCw, CheckCircle2, XCircle,
    HelpCircle, Volume2, Save, Shuffle, Sparkles, RotateCcw, LayoutGrid, Play
} from 'lucide-react';
import type { QuranRemoteState } from '@/app/teacher/quran-tracker/quran-remote-modal';
import { Button } from '@/components/ui/button';
import { db } from '@/lib/firebase';
import { 
    doc, onSnapshot, updateDoc, serverTimestamp 
} from 'firebase/firestore';
import { cn } from '@/lib/utils';

export default function RemotePage() {
    return (
        <Suspense fallback={
            <div className="min-h-screen bg-slate-950 flex items-center justify-center text-white">
                <div className="animate-spin rounded-full h-8 w-8 border-b-2 border-indigo-500" />
            </div>
        }>
            <RemoteControlContent />
        </Suspense>
    );
}

function RemoteControlContent() {
    const searchParams = useSearchParams();
    const initialCode = (searchParams.get('code') || searchParams.get('session') || '').toUpperCase().trim();

    const [inputCode, setInputCode] = useState(initialCode);
    const [sessionCode, setSessionCode] = useState(initialCode);
    const [isConnected, setIsConnected] = useState(false);
    const [isLoading, setIsLoading] = useState(Boolean(initialCode));
    const [errorMsg, setErrorMsg] = useState<string | null>(null);

    // Oturum Verileri
    const [sessionData, setSessionData] = useState<{
        mode: 'presentation' | 'quran';
        courseTitle: string;
        unitTitle: string;
        topicTitle: string;
        currentStepIndex: number;
        totalStepsCount: number;
        currentStepTitle: string;
        currentStepType: string;
        isBlackout: boolean;
        steps: { index: number; title: string; type: string }[];
        quranState: QuranRemoteState | null;
    }>({
        mode: 'presentation',
        courseTitle: '',
        unitTitle: '',
        topicTitle: '',
        currentStepIndex: 0,
        totalStepsCount: 0,
        currentStepTitle: '',
        currentStepType: '',
        isBlackout: false,
        steps: [],
        quranState: null
    });

    const [activeTab, setActiveTab] = useState<'remote' | 'touchpad'>('remote');
    const [isStepDrawerOpen, setIsStepDrawerOpen] = useState(false);
    const [wakeLockActive, setWakeLockActive] = useState(false);
    const wakeLockRef = useRef<any>(null);

    // Touchpad / İmleç Durumları
    const [cursorPos, setCursorPos] = useState({ x: 50, y: 50 });
    const [cursorVisible, setCursorVisible] = useState(false);
    const [sensitivity, setSensitivity] = useState<number>(3.0);
    const [padMode, setPadMode] = useState<'trackpad' | 'direct'>('trackpad');
    const cursorPosRef = useRef({ x: 50, y: 50 });
    const touchStartRef = useRef<{ x: number; y: number; time: number; moved: number }>({ x: 0, y: 0, time: 0, moved: 0 });
    const lastTouchRef = useRef<{ x: number; y: number }>({ x: 0, y: 0 });
    const lastCursorSentAtRef = useRef<number>(0);
    const cursorInFlightRef = useRef<boolean>(false);
    const pendingCursorPosRef = useRef<{ x: number; y: number; visible: boolean } | null>(null);
    const pendingCursorTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);
    const broadcastChRef = useRef<BroadcastChannel | null>(null);

    // 1. Ekranın Kapanmasını Engelle (WakeLock API)
    useEffect(() => {
        if (!isConnected) return;

        const requestWakeLock = async () => {
            try {
                if ('wakeLock' in navigator) {
                    wakeLockRef.current = await (navigator as any).wakeLock.request('screen');
                    setWakeLockActive(true);
                }
            } catch (err) {
                console.log('WakeLock error:', err);
            }
        };

        requestWakeLock();

        const handleVisibilityChange = () => {
            if (document.visibilityState === 'visible') {
                requestWakeLock();
            }
        };

        document.addEventListener('visibilitychange', handleVisibilityChange);

        return () => {
            document.removeEventListener('visibilitychange', handleVisibilityChange);
            if (wakeLockRef.current) {
                wakeLockRef.current.release().catch(() => {});
            }
        };
    }, [isConnected]);

    // 2. Firestore Oturumunu Dinle & Bağlan
    useEffect(() => {
        if (!sessionCode || sessionCode.length < 4) {
            setIsConnected(false);
            setIsLoading(false);
            return;
        }

        setIsLoading(true);
        setErrorMsg(null);

        const docRef = doc(db, 'presentationSessions', sessionCode);

        const unsub = onSnapshot(docRef, (snapshot) => {
            setIsLoading(false);

            if (!snapshot.exists()) {
                setIsConnected(false);
                setErrorMsg('Bu kodla aktif bir sunum oturumu bulunamadı. Akıllı tahtadaki kodu kontrol edin.');
                return;
            }

            const data = snapshot.data();

            if (data.status === 'closed') {
                setIsConnected(false);
                setErrorMsg('Bu sunum oturumu kapatıldı.');
                return;
            }

            setIsConnected(true);
            setErrorMsg(null);

            const loadedSteps = data.steps || [];
            const curIdx = data.currentStepIndex || 0;
            setSessionData({
                mode: data.mode === 'quran' ? 'quran' : 'presentation',
                courseTitle: data.courseTitle || '',
                unitTitle: data.unitTitle || '',
                topicTitle: data.topicTitle || '',
                currentStepIndex: curIdx,
                totalStepsCount: data.totalStepsCount || 0,
                currentStepTitle: data.currentStepTitle || '',
                currentStepType: data.currentStepType || loadedSteps[curIdx]?.type || '',
                isBlackout: Boolean(data.isBlackout),
                steps: loadedSteps,
                quranState: data.quranState || null
            });

            // Telefonun bağlı olduğunu tahtaya bildir
            if (!data.phoneConnected) {
                updateDoc(docRef, {
                    phoneConnected: true,
                    lastPhoneSeen: serverTimestamp()
                }).catch(() => {});
            }
        }, (err) => {
            setIsLoading(false);
            setIsConnected(false);
            setErrorMsg('Bağlantı hatası: ' + err.message);
        });

        const heartbeatInterval = setInterval(() => {
            if (sessionCode) {
                updateDoc(doc(db, 'presentationSessions', sessionCode), {
                    phoneConnected: true,
                    lastPhoneSeen: serverTimestamp()
                }).catch(() => {});
            }
        }, 20000);

        return () => {
            unsub();
            clearInterval(heartbeatInterval);
            if (broadcastChRef.current) {
                broadcastChRef.current.close();
                broadcastChRef.current = null;
            }
        };
    }, [sessionCode]);

    useEffect(() => {
        if (!sessionCode || typeof BroadcastChannel === 'undefined') return;
        const ch = new BroadcastChannel(`dindersi_remote_${sessionCode}`);
        broadcastChRef.current = ch;
        return () => {
            ch.close();
            if (broadcastChRef.current === ch) broadcastChRef.current = null;
        };
    }, [sessionCode]);

    // 3. Genel Komut Gönder
    const sendCommand = async (action: string, extra: Record<string, any> = {}) => {
        if (!sessionCode) return;

        if (typeof window !== 'undefined' && window.navigator && (window.navigator as any).vibrate) {
            try {
                (window.navigator as any).vibrate(35);
            } catch {}
        }

        try {
            const docRef = doc(db, 'presentationSessions', sessionCode);
            await updateDoc(docRef, {
                command: {
                    id: Math.random().toString(36).substring(2, 9) + '_' + Date.now(),
                    action,
                    ...extra,
                    timestamp: Date.now()
                },
                phoneConnected: true,
                lastPhoneSeen: serverTimestamp()
            });
        } catch (err) {
            console.error('Komut gönderilemedi:', err);
        }
    };

    const handleConnectSubmit = (e: React.FormEvent) => {
        e.preventDefault();
        const clean = inputCode.trim().toUpperCase();
        if (clean.length >= 4) {
            setSessionCode(clean);
        }
    };

    const flushCursorWrite = (payload: { x: number; y: number; visible: boolean }) => {
        if (!sessionCode) return;
        cursorInFlightRef.current = true;
        lastCursorSentAtRef.current = Date.now();
        updateDoc(doc(db, 'presentationSessions', sessionCode), {
            cursor: { x: payload.x, y: payload.y, visible: payload.visible, ts: Date.now() },
            phoneConnected: true,
            lastPhoneSeen: serverTimestamp()
        })
            .catch(() => {})
            .finally(() => {
                cursorInFlightRef.current = false;
                const queued = pendingCursorPosRef.current;
                if (queued) {
                    pendingCursorPosRef.current = null;
                    const waitMs = Math.max(0, 32 - (Date.now() - lastCursorSentAtRef.current));
                    if (waitMs === 0) {
                        flushCursorWrite(queued);
                    } else if (!pendingCursorTimerRef.current) {
                        pendingCursorTimerRef.current = setTimeout(() => {
                            pendingCursorTimerRef.current = null;
                            const next = pendingCursorPosRef.current || queued;
                            pendingCursorPosRef.current = null;
                            flushCursorWrite(next);
                        }, waitMs);
                    }
                }
            });
    };

    const syncCursorToBoard = (x: number, y: number, visible: boolean, force = false) => {
        if (!sessionCode) return;

        // Aynı tarayıcıdaki önizleme/test için 0ms yerel kanal yayını
        broadcastChRef.current?.postMessage({ type: 'cursor', x, y, visible });

        const payload = { x, y, visible };
        const now = Date.now();
        const elapsed = now - lastCursorSentAtRef.current;

        if (!cursorInFlightRef.current && (force || elapsed >= 32)) {
            if (pendingCursorTimerRef.current) {
                clearTimeout(pendingCursorTimerRef.current);
                pendingCursorTimerRef.current = null;
            }
            pendingCursorPosRef.current = null;
            flushCursorWrite(payload);
            return;
        }

        pendingCursorPosRef.current = payload;
        if (!cursorInFlightRef.current && !pendingCursorTimerRef.current) {
            pendingCursorTimerRef.current = setTimeout(() => {
                pendingCursorTimerRef.current = null;
                const latest = pendingCursorPosRef.current;
                if (latest && !cursorInFlightRef.current) {
                    pendingCursorPosRef.current = null;
                    flushCursorWrite(latest);
                }
            }, Math.max(8, 32 - elapsed));
        }
    };

    const applyDirectPadPosition = (e: React.PointerEvent<HTMLDivElement>, force = false) => {
        const rect = e.currentTarget.getBoundingClientRect();
        const nextX = Math.max(0, Math.min(100, ((e.clientX - rect.left) / Math.max(1, rect.width)) * 100));
        const nextY = Math.max(0, Math.min(100, ((e.clientY - rect.top) / Math.max(1, rect.height)) * 100));
        cursorPosRef.current = { x: nextX, y: nextY };
        setCursorPos({ x: nextX, y: nextY });
        setCursorVisible(true);
        syncCursorToBoard(nextX, nextY, true, force);
    };

    const handlePadPointerDown = (e: React.PointerEvent<HTMLDivElement>) => {
        e.currentTarget.setPointerCapture?.(e.pointerId);
        lastTouchRef.current = { x: e.clientX, y: e.clientY };
        touchStartRef.current = { x: e.clientX, y: e.clientY, time: Date.now(), moved: 0 };
        if (padMode === 'direct') {
            applyDirectPadPosition(e, true);
        } else if (!cursorVisible) {
            setCursorVisible(true);
            syncCursorToBoard(cursorPosRef.current.x, cursorPosRef.current.y, true, true);
        }
    };

    const handlePadPointerMove = (e: React.PointerEvent<HTMLDivElement>) => {
        if (e.buttons === 0 && e.pointerType === 'mouse') return;
        if (touchStartRef.current.time === 0) return;

        const dx = e.clientX - lastTouchRef.current.x;
        const dy = e.clientY - lastTouchRef.current.y;
        lastTouchRef.current = { x: e.clientX, y: e.clientY };
        const stepDist = Math.hypot(dx, dy);
        touchStartRef.current.moved += stepDist;

        if (padMode === 'direct') {
            applyDirectPadPosition(e, false);
            return;
        }

        const padW = Math.max(180, e.currentTarget.clientWidth);
        const padH = Math.max(180, e.currentTarget.clientHeight);
        // Dinamik ivmelenme: yavaş harekette hassas, hızlı kaydırmada tek hamlede ekranı geçer
        const accel = 1 + Math.min(1.6, stepDist * 0.045);

        const nextX = Math.max(0, Math.min(100, cursorPosRef.current.x + (dx / padW) * 100 * sensitivity * accel));
        const nextY = Math.max(0, Math.min(100, cursorPosRef.current.y + (dy / padH) * 100 * sensitivity * accel));

        cursorPosRef.current = { x: nextX, y: nextY };
        setCursorPos({ x: nextX, y: nextY });
        setCursorVisible(true);
        syncCursorToBoard(nextX, nextY, true, false);
    };

    const handlePadPointerUp = () => {
        const elapsed = Date.now() - touchStartRef.current.time;
        const moved = touchStartRef.current.moved;
        touchStartRef.current.time = 0;

        const tapThreshold = padMode === 'direct' ? 14 : 9;
        if (moved < tapThreshold && elapsed < 280) {
            sendCommand('clickAt', { x: cursorPosRef.current.x, y: cursorPosRef.current.y });
        } else {
            syncCursorToBoard(cursorPosRef.current.x, cursorPosRef.current.y, true, true);
        }
    };

    const handlePadClickButton = () => {
        setCursorVisible(true);
        sendCommand('clickAt', { x: cursorPosRef.current.x, y: cursorPosRef.current.y });
    };

    const handleToggleCursorVisibility = () => {
        const next = !cursorVisible;
        setCursorVisible(next);
        syncCursorToBoard(cursorPosRef.current.x, cursorPosRef.current.y, next, true);
    };

    const handleCenterCursor = () => {
        const centered = { x: 50, y: 50 };
        cursorPosRef.current = centered;
        setCursorPos(centered);
        setCursorVisible(true);
        syncCursorToBoard(50, 50, true, true);
    };

    const handleDisconnect = () => {
        if (sessionCode) {
            updateDoc(doc(db, 'presentationSessions', sessionCode), {
                phoneConnected: false,
                cursor: { x: cursorPosRef.current.x, y: cursorPosRef.current.y, visible: false, ts: Date.now() }
            }).catch(() => {});
        }
        setCursorVisible(false);
        setSessionCode('');
        setIsConnected(false);
    };

    const progressPercent = sessionData.totalStepsCount > 0 
        ? Math.round(((sessionData.currentStepIndex + 1) / sessionData.totalStepsCount) * 100) 
        : 0;

    // ══════════════════════════════════════════════════════════════
    // EKRAN 1: KOD GİRİŞ EKRANI
    // ══════════════════════════════════════════════════════════════
    if (!isConnected) {
        return (
            <div className="min-h-screen bg-slate-950 text-slate-100 flex flex-col justify-between p-6 select-none font-sans">
                <div className="flex items-center justify-between pt-2">
                    <div className="flex items-center gap-2.5">
                        <div className="w-10 h-10 rounded-2xl bg-indigo-600/20 border border-indigo-500/40 flex items-center justify-center text-indigo-400 shadow-lg shadow-indigo-500/10">
                            <Smartphone className="w-5 h-5" />
                        </div>
                        <div>
                            <h1 className="text-base font-black tracking-tight text-white">Akıllı Sunum Kumandası</h1>
                            <p className="text-[11px] text-slate-400">Din Dersi Atölyesi</p>
                        </div>
                    </div>
                </div>

                <div className="w-full max-w-sm mx-auto my-auto py-6">
                    <div className="bg-slate-900/80 border border-white/15 rounded-3xl p-6 shadow-2xl backdrop-blur-xl">
                        <div className="text-center mb-6">
                            <div className="w-16 h-16 rounded-3xl bg-gradient-to-br from-indigo-500 to-rose-500 mx-auto mb-4 flex items-center justify-center shadow-xl shadow-indigo-500/20">
                                <Smartphone className="w-8 h-8 text-white" />
                            </div>
                            <h2 className="text-xl font-black text-white">Tahtaya Bağlan</h2>
                            <p className="text-xs text-slate-400 mt-1 leading-relaxed">
                                Akıllı tahtadaki sunum ekranında <strong className="text-indigo-300">Kumanda (Q)</strong> butonuna tıklayıp 6 haneli oturum kodunu girin.
                            </p>
                        </div>

                        {errorMsg && (
                            <div className="mb-4 p-3.5 rounded-2xl bg-rose-950/60 border border-rose-500/40 text-rose-200 text-xs flex items-center gap-2.5">
                                <AlertCircle className="w-4 h-4 text-rose-400 flex-shrink-0" />
                                <span>{errorMsg}</span>
                            </div>
                        )}

                        <form onSubmit={handleConnectSubmit} className="space-y-4">
                            <div>
                                <label className="block text-[11px] font-bold text-slate-400 uppercase tracking-wider mb-2 text-center">
                                    Oturum Kodu (6 Hane)
                                </label>
                                <input
                                    type="text"
                                    maxLength={8}
                                    value={inputCode}
                                    onChange={(e) => setInputCode(e.target.value.toUpperCase())}
                                    placeholder="Örn: 8K2N9F"
                                    className="w-full h-14 rounded-2xl bg-black/50 border-2 border-white/20 text-center font-mono text-2xl font-black tracking-widest text-white placeholder:text-slate-600 focus:outline-none focus:border-indigo-500 transition-colors"
                                    autoCapitalize="characters"
                                    autoCorrect="off"
                                />
                            </div>

                            <Button
                                type="submit"
                                disabled={isLoading || inputCode.trim().length < 4}
                                className="w-full h-14 rounded-2xl bg-indigo-600 hover:bg-indigo-500 text-white font-black text-base shadow-xl shadow-indigo-600/30 transition-all active:scale-95 disabled:opacity-50 cursor-pointer"
                            >
                                {isLoading ? (
                                    <div className="flex items-center gap-2">
                                        <RefreshCw className="w-4 h-4 animate-spin" />
                                        <span>Bağlanıyor...</span>
                                    </div>
                                ) : (
                                    <div className="flex items-center gap-2">
                                        <span>Bağlan</span>
                                        <ArrowRight className="w-5 h-5" />
                                    </div>
                                )}
                            </Button>
                        </form>
                    </div>
                </div>

                <div className="text-center text-[11px] text-slate-500 pb-2">
                    Kamera ile QR kodu okutursanız şifresiz anında bağlanabilirsiniz.
                </div>
            </div>
        );
    }

    // ══════════════════════════════════════════════════════════════
    // EKRAN 2: AKTİF SUNUM KUMANDASI EKRANI
    // ══════════════════════════════════════════════════════════════
    return (
        <div className="min-h-screen bg-slate-950 text-slate-100 flex flex-col justify-between p-4 sm:p-5 select-none font-sans touch-manipulation overflow-hidden">
            
            {/* ══ 1. ÜST BİLGİ & DURUM BARI ══ */}
            <div className="flex-shrink-0 space-y-3">
                <div className="flex items-center justify-between gap-2 px-4 py-3 rounded-2xl bg-slate-900/90 border border-white/10 backdrop-blur-xl shadow-lg">
                    <div className="flex items-center gap-2.5 min-w-0">
                        <span className="relative flex h-3 w-3 flex-shrink-0">
                            <span className="animate-ping absolute inline-flex h-full w-full rounded-full bg-emerald-400 opacity-75"></span>
                            <span className="relative inline-flex rounded-full h-3 w-3 bg-emerald-500"></span>
                        </span>
                        <div className="min-w-0">
                            <h2 className="text-sm font-black text-white truncate">
                                {sessionData.mode === 'quran'
                                    ? (sessionData.quranState?.studentName || sessionData.topicTitle || 'Kur\'an & Elifba Okutma')
                                    : (sessionData.topicTitle || sessionData.courseTitle || 'Sunum')}
                            </h2>
                            <p className="text-xs text-slate-400 truncate">
                                {sessionData.mode === 'quran'
                                    ? (sessionData.quranState?.testerOpen
                                        ? `Adım ${sessionData.quranState.stageNumber} • Kart ${sessionData.quranState.currentItemIndex}/${sessionData.quranState.itemCount}`
                                        : (sessionData.unitTitle || 'Kur\'an Takip Ekranı'))
                                    : `Adım ${sessionData.currentStepIndex + 1} / ${sessionData.totalStepsCount || 1}`}
                            </p>
                        </div>
                    </div>

                    <div className="flex items-center gap-2 flex-shrink-0">
                        {sessionData.mode === 'quran' ? (
                            sessionData.quranState?.testerOpen && (
                                <span className={cn(
                                    "h-9 px-3 rounded-xl border text-xs font-mono font-black flex items-center",
                                    sessionData.quranState.stats.score >= 70
                                        ? "bg-emerald-500/20 border-emerald-400/40 text-emerald-300"
                                        : "bg-indigo-500/20 border-indigo-400/40 text-indigo-200"
                                )}>
                                    %{sessionData.quranState.stats.score}
                                </span>
                            )
                        ) : (
                            <button
                                onClick={() => sendCommand('blackout')}
                                className={cn(
                                    "h-9 px-3 rounded-xl border text-xs font-bold flex items-center gap-1.5 transition-all active:scale-90 cursor-pointer",
                                    sessionData.isBlackout
                                        ? "bg-amber-500 border-amber-400 text-slate-950 shadow-md shadow-amber-500/40"
                                        : "bg-white/5 border-white/10 text-slate-300 hover:text-white"
                                )}
                                title="Tahtayı Karart / Aç"
                            >
                                <Moon className="w-4 h-4" />
                                <span>{sessionData.isBlackout ? 'Aç' : 'Karart'}</span>
                            </button>
                        )}

                        <button
                            onClick={handleDisconnect}
                            className="w-9 h-9 rounded-xl bg-white/5 hover:bg-rose-500/20 text-slate-400 hover:text-rose-300 border border-white/10 flex items-center justify-center transition-colors cursor-pointer"
                            title="Bağlantıyı Kes"
                        >
                            <LogOut className="w-4 h-4" />
                        </button>
                    </div>
                </div>

                {/* İlerleme Çubuğu */}
                <div className="w-full bg-slate-900 rounded-full h-2 overflow-hidden border border-white/5">
                    <div 
                        className={cn(
                            "h-full transition-all duration-300 rounded-full",
                            sessionData.mode === 'quran'
                                ? "bg-gradient-to-r from-emerald-500 via-amber-400 to-rose-500"
                                : "bg-gradient-to-r from-indigo-500 to-rose-500"
                        )}
                        style={{
                            width: `${sessionData.mode === 'quran' && sessionData.quranState?.testerOpen && sessionData.quranState.itemCount > 0
                                ? Math.round((sessionData.quranState.stats.evaluated / sessionData.quranState.itemCount) * 100)
                                : progressPercent}%`
                        }}
                    />
                </div>

                {/* Mod Seçici: Kumanda / Touchpad & Tıkla */}
                <div className="grid grid-cols-2 gap-1.5 p-1 rounded-2xl bg-slate-900/95 border border-white/10">
                    <button
                        type="button"
                        onClick={() => setActiveTab('remote')}
                        className={cn(
                            "h-10 rounded-xl text-xs font-black flex items-center justify-center gap-2 transition-all cursor-pointer",
                            activeTab === 'remote'
                                ? (sessionData.mode === 'quran' ? "bg-emerald-600 text-white shadow-md shadow-emerald-600/30" : "bg-indigo-600 text-white shadow-md shadow-indigo-600/30")
                                : "text-slate-400 hover:text-white"
                        )}
                    >
                        <Smartphone className="w-4 h-4" />
                        <span>{sessionData.mode === 'quran' ? 'Okutma Kumandası' : 'Slayt Kumandası'}</span>
                    </button>
                    <button
                        type="button"
                        onClick={() => {
                            setActiveTab('touchpad');
                            if (!cursorVisible) {
                                setCursorVisible(true);
                                syncCursorToBoard(cursorPosRef.current.x, cursorPosRef.current.y, true, true);
                            }
                        }}
                        className={cn(
                            "h-10 rounded-xl text-xs font-black flex items-center justify-center gap-2 transition-all cursor-pointer",
                            activeTab === 'touchpad'
                                ? "bg-amber-500 text-slate-950 shadow-md shadow-amber-500/30"
                                : "text-slate-400 hover:text-white"
                        )}
                    >
                        <MousePointer2 className="w-4 h-4" />
                        <span>Touchpad & Tıkla</span>
                    </button>
                </div>
            </div>

            {activeTab === 'touchpad' ? (
                /* ══ TOUCHPAD & SLAYT İÇİ TIKLAMA EKRANI ══ */
                <div className="flex-1 min-h-0 flex flex-col gap-3 py-3">
                    {/* Üst İmleç Araçları */}
                    <div className="flex flex-wrap items-center justify-between gap-1.5 shrink-0">
                        <div className="flex items-center gap-1 bg-slate-900 border border-white/10 rounded-xl p-1">
                            <button
                                type="button"
                                onClick={() => setPadMode('trackpad')}
                                className={cn(
                                    "px-2 py-1 rounded-lg text-[11px] font-bold transition-colors cursor-pointer",
                                    padMode === 'trackpad' ? "bg-indigo-600 text-white" : "text-slate-400 hover:text-white"
                                )}
                            >
                                Kaydır
                            </button>
                            <button
                                type="button"
                                onClick={() => setPadMode('direct')}
                                className={cn(
                                    "px-2 py-1 rounded-lg text-[11px] font-bold transition-colors cursor-pointer",
                                    padMode === 'direct' ? "bg-amber-500 text-slate-950" : "text-slate-400 hover:text-white"
                                )}
                            >
                                Dokun=Git
                            </button>
                        </div>

                        {padMode === 'trackpad' && (
                            <div className="flex items-center gap-1 bg-slate-900 border border-white/10 rounded-xl p-1">
                                {[
                                    { label: 'Hassas', val: 1.8 },
                                    { label: 'Hızlı', val: 3.0 },
                                    { label: 'Süper', val: 4.5 },
                                ].map((s) => (
                                    <button
                                        key={s.label}
                                        type="button"
                                        onClick={() => setSensitivity(s.val)}
                                        className={cn(
                                            "px-2 py-1 rounded-lg text-[11px] font-bold transition-colors cursor-pointer",
                                            sensitivity === s.val ? "bg-amber-500 text-slate-950" : "text-slate-400 hover:text-white"
                                        )}
                                    >
                                        {s.label}
                                    </button>
                                ))}
                            </div>
                        )}

                        <div className="flex items-center gap-1">
                            <button
                                type="button"
                                onClick={handleCenterCursor}
                                className="h-8 px-2 rounded-xl bg-slate-900 border border-white/10 text-slate-300 hover:text-white text-[11px] font-bold flex items-center gap-1 cursor-pointer"
                                title="İmleci Ortala"
                            >
                                <Crosshair className="w-3.5 h-3.5 text-amber-400" />
                            </button>
                            <button
                                type="button"
                                onClick={handleToggleCursorVisibility}
                                className={cn(
                                    "h-8 px-2 rounded-xl border text-[11px] font-bold flex items-center gap-1 cursor-pointer",
                                    cursorVisible
                                        ? "bg-emerald-500/20 border-emerald-400/40 text-emerald-200"
                                        : "bg-slate-900 border-white/10 text-slate-400"
                                )}
                            >
                                <Eye className="w-3.5 h-3.5" />
                                <span>{cursorVisible ? 'Açık' : 'Gizli'}</span>
                            </button>
                        </div>
                    </div>

                    {/* Ana Dokunmatik Yüzey */}
                    <div
                        onPointerDown={handlePadPointerDown}
                        onPointerMove={handlePadPointerMove}
                        onPointerUp={handlePadPointerUp}
                        onPointerCancel={() => { touchStartRef.current.time = 0; }}
                        style={{ touchAction: 'none' }}
                        className="relative flex-1 min-h-[190px] rounded-3xl bg-slate-900/95 border-2 border-amber-400/35 active:border-amber-400 overflow-hidden shadow-[inset_0_0_45px_rgba(0,0,0,0.6)] select-none"
                    >
                        <div
                            className="absolute inset-0 opacity-[0.07] pointer-events-none"
                            style={{ backgroundImage: 'radial-gradient(circle at 2px 2px, #fbbf24 1px, transparent 0)', backgroundSize: '22px 22px' }}
                        />

                        {/* Mini İmleç Konum Göstergesi */}
                        <div
                            className="absolute w-5 h-5 -ml-2.5 -mt-2.5 rounded-full bg-amber-400/95 border-2 border-white shadow-[0_0_14px_rgba(251,191,36,0.9)] pointer-events-none"
                            style={{ left: `${cursorPos.x}%`, top: `${cursorPos.y}%` }}
                        />

                        <div className="absolute inset-0 flex flex-col items-center justify-center pointer-events-none text-center px-6 opacity-55">
                            <MousePointer2 className="w-8 h-8 text-amber-400 mb-2" />
                            <p className="text-xs font-black uppercase tracking-widest text-amber-200">
                                {padMode === 'direct' ? 'Dokunduğun Yere Anında Gider' : 'Kaydırarak İmleci Taşı'}
                            </p>
                            <p className="text-[11px] text-slate-400 mt-1">
                                {padMode === 'direct'
                                    ? 'Tahtada nereye tıklamak istiyorsanız bu alanın aynı bölgesine dokunun'
                                    : 'Hızlı kaydırma tüm tahtayı geçer • Hafif dokunuş tıklar'}
                            </p>
                        </div>
                    </div>

                    {/* Tıkla & Kaydır Tuşları */}
                    <div className="grid grid-cols-4 gap-2 shrink-0">
                        <button
                            type="button"
                            onClick={handlePadClickButton}
                            className="col-span-2 h-16 rounded-2xl bg-gradient-to-r from-amber-500 to-orange-500 hover:from-amber-400 hover:to-orange-400 text-slate-950 font-black text-lg border-2 border-amber-300 shadow-lg shadow-amber-500/25 flex items-center justify-center gap-2 active:scale-[0.97] transition-all cursor-pointer"
                        >
                            <MousePointer2 className="w-5 h-5" />
                            <span>TIKLA</span>
                        </button>

                        <button
                            type="button"
                            onClick={() => sendCommand('scrollAt', { x: cursorPosRef.current.x, y: cursorPosRef.current.y, deltaY: -340 })}
                            className="h-16 rounded-2xl bg-slate-900 hover:bg-slate-800 border border-white/15 text-slate-200 font-bold text-xs flex flex-col items-center justify-center gap-1 active:scale-95 transition-all cursor-pointer"
                        >
                            <ArrowUp className="w-5 h-5 text-indigo-400" />
                            <span>Yukarı</span>
                        </button>

                        <button
                            type="button"
                            onClick={() => sendCommand('scrollAt', { x: cursorPosRef.current.x, y: cursorPosRef.current.y, deltaY: 340 })}
                            className="h-16 rounded-2xl bg-slate-900 hover:bg-slate-800 border border-white/15 text-slate-200 font-bold text-xs flex flex-col items-center justify-center gap-1 active:scale-95 transition-all cursor-pointer"
                        >
                            <ArrowDown className="w-5 h-5 text-indigo-400" />
                            <span>Aşağı</span>
                        </button>
                    </div>

                    {/* Touchpad İçinden Hızlı Önceki / Sonraki Adım */}
                    <div className="grid grid-cols-2 gap-2 shrink-0">
                        <button
                            type="button"
                            onClick={() => sendCommand('prev')}
                            disabled={sessionData.currentStepIndex <= 0}
                            className="h-12 rounded-2xl bg-slate-900 hover:bg-slate-800 disabled:opacity-30 border border-white/15 text-slate-200 font-bold text-xs flex items-center justify-center gap-1.5 cursor-pointer"
                        >
                            <ChevronLeft className="w-4 h-4" />
                            <span>Önceki Adım</span>
                        </button>
                        <button
                            type="button"
                            onClick={() => sendCommand('next')}
                            className="h-12 rounded-2xl bg-indigo-600 hover:bg-indigo-500 border border-indigo-400/50 text-white font-black text-xs flex items-center justify-center gap-1.5 cursor-pointer"
                        >
                            <span>Sonraki Adım</span>
                            <ChevronRight className="w-4 h-4" />
                        </button>
                    </div>
                </div>
            ) : sessionData.mode === 'quran' ? (
            /* ══ KUR'AN & ELİFBA CANLI OKUTMA KUMANDASI ══ */
            <div className="flex-1 min-h-0 flex flex-col justify-between gap-3 py-2.5">
                {sessionData.quranState?.testerOpen ? (
                    <>
                        {/* Öğrenci Geçiş Çubuğu */}
                        <div className="flex items-center gap-1.5 bg-slate-900/90 border border-white/10 rounded-2xl p-1.5 shrink-0">
                            <button
                                type="button"
                                onClick={() => sendCommand('quranPrevStudent')}
                                disabled={(sessionData.quranState.studentIndex || 0) <= 0}
                                className="h-10 w-10 rounded-xl bg-white/5 hover:bg-white/10 disabled:opacity-30 flex items-center justify-center cursor-pointer shrink-0"
                                title="Önceki Öğrenci"
                            >
                                <ChevronLeft className="w-5 h-5" />
                            </button>
                            <div className="flex-1 min-w-0 text-center px-1">
                                <p className="text-sm font-black text-white truncate">
                                    {sessionData.quranState.studentName}
                                </p>
                                <p className="text-[11px] text-slate-400 truncate">
                                    Öğrenci {(sessionData.quranState.studentIndex || 0) + 1}/{sessionData.quranState.totalStudents || 1} • Adım {sessionData.quranState.stageNumber}: {sessionData.quranState.stageTitle}
                                </p>
                            </div>
                            <button
                                type="button"
                                onClick={() => sendCommand('quranRandomStudent')}
                                className="h-10 w-10 rounded-xl bg-amber-500/20 hover:bg-amber-500/30 border border-amber-400/30 text-amber-300 flex items-center justify-center cursor-pointer shrink-0"
                                title="Rastgele Öğrenci Seç"
                            >
                                <Shuffle className="w-4 h-4" />
                            </button>
                            <button
                                type="button"
                                onClick={() => sendCommand('quranNextStudent')}
                                disabled={(sessionData.quranState.studentIndex || 0) >= (sessionData.quranState.totalStudents || 1) - 1}
                                className="h-10 w-10 rounded-xl bg-white/5 hover:bg-white/10 disabled:opacity-30 flex items-center justify-center cursor-pointer shrink-0"
                                title="Sonraki Öğrenci"
                            >
                                <ChevronRight className="w-5 h-5" />
                            </button>
                        </div>

                        {/* Aktif Harf / Kelime Kartı (Öğretmene Özel Okunuş İpucu ile) */}
                        <div className="flex-1 min-h-[120px] rounded-3xl bg-slate-900/90 border border-white/15 p-4 flex flex-col items-center justify-center text-center shadow-xl relative overflow-hidden">
                            <div className="w-full flex items-center justify-between text-[11px] font-bold mb-1">
                                <span className="px-2.5 py-0.5 rounded-full bg-white/10 text-slate-200 font-mono">
                                    #{sessionData.quranState.currentItemIndex} / {sessionData.quranState.itemCount}
                                </span>
                                <div className="flex items-center gap-1.5 font-mono">
                                    <span className="text-emerald-400">✓{sessionData.quranState.stats.correct}</span>
                                    <span className="text-amber-400">◎{sessionData.quranState.stats.help}</span>
                                    <span className="text-rose-400">✗{sessionData.quranState.stats.wrong}</span>
                                </div>
                            </div>

                            <div className="text-4xl sm:text-5xl font-black text-white leading-tight my-1" dir="rtl">
                                {sessionData.quranState.currentItemLabel || `#${sessionData.quranState.currentItemIndex}`}
                            </div>

                            {sessionData.quranState.currentItemLatin && (
                                <p className="text-xs sm:text-sm font-bold text-indigo-300 mt-1">
                                    {sessionData.quranState.currentItemLatin}
                                </p>
                            )}

                            {sessionData.quranState.currentStatus && (
                                <span className={cn(
                                    "mt-2 px-3 py-0.5 rounded-full text-[11px] font-black border",
                                    sessionData.quranState.currentStatus === '+'
                                        ? "bg-emerald-500/20 border-emerald-400/40 text-emerald-300"
                                        : sessionData.quranState.currentStatus === 'o'
                                            ? "bg-amber-500/20 border-amber-400/40 text-amber-300"
                                            : "bg-rose-500/20 border-rose-400/40 text-rose-300"
                                )}>
                                    {sessionData.quranState.currentStatus === '+' ? '✓ Doğru işaretli' : sessionData.quranState.currentStatus === 'o' ? '◎ Yardımla işaretli' : '✗ Tekrar işaretli'}
                                </span>
                            )}
                        </div>

                        {/* 3 BÜYÜK TEK DOKUNUŞLU DEĞERLENDİRME BUTONU: DOĞRU / YARDIMLA / YANLIŞ */}
                        <div className="grid grid-cols-3 gap-2.5 shrink-0">
                            <button
                                type="button"
                                onClick={() => sendCommand('quranMark', { status: '+' })}
                                className="h-24 sm:h-28 rounded-3xl bg-gradient-to-b from-emerald-500 to-emerald-600 hover:from-emerald-400 hover:to-emerald-500 border-2 border-emerald-300/60 border-b-[6px] border-b-emerald-900 text-white font-black flex flex-col items-center justify-center gap-1.5 shadow-lg shadow-emerald-950/50 active:translate-y-1 transition-all cursor-pointer"
                            >
                                <CheckCircle2 className="w-8 h-8" />
                                <span className="text-sm sm:text-base tracking-wide">DOĞRU</span>
                            </button>

                            <button
                                type="button"
                                onClick={() => sendCommand('quranMark', { status: 'o' })}
                                className="h-24 sm:h-28 rounded-3xl bg-gradient-to-b from-amber-400 to-amber-500 hover:from-amber-300 hover:to-amber-400 border-2 border-yellow-200/70 border-b-[6px] border-b-amber-800 text-slate-950 font-black flex flex-col items-center justify-center gap-1.5 shadow-lg shadow-amber-950/40 active:translate-y-1 transition-all cursor-pointer"
                            >
                                <HelpCircle className="w-8 h-8" />
                                <span className="text-sm sm:text-base tracking-wide">YARDIMLA</span>
                            </button>

                            <button
                                type="button"
                                onClick={() => sendCommand('quranMark', { status: '-' })}
                                className="h-24 sm:h-28 rounded-3xl bg-gradient-to-b from-rose-500 to-rose-600 hover:from-rose-400 hover:to-rose-500 border-2 border-rose-300/60 border-b-[6px] border-b-rose-900 text-white font-black flex flex-col items-center justify-center gap-1.5 shadow-lg shadow-rose-950/50 active:translate-y-1 transition-all cursor-pointer"
                            >
                                <XCircle className="w-8 h-8" />
                                <span className="text-sm sm:text-base tracking-wide">YANLIŞ</span>
                            </button>
                        </div>

                        {/* Kart İleri/Geri + Ses Dinle */}
                        <div className="grid grid-cols-3 gap-2 shrink-0">
                            <button
                                type="button"
                                onClick={() => sendCommand('quranPrevItem')}
                                className="h-12 rounded-2xl bg-slate-900 hover:bg-slate-800 border border-white/15 text-slate-200 font-bold text-xs flex items-center justify-center gap-1 active:scale-95 transition-all cursor-pointer"
                            >
                                <ChevronLeft className="w-4 h-4" />
                                <span>Önceki</span>
                            </button>
                            <button
                                type="button"
                                onClick={() => sendCommand('quranPlayAudio')}
                                className="h-12 rounded-2xl bg-cyan-600/25 hover:bg-cyan-600/35 border border-cyan-400/40 text-cyan-200 font-black text-xs flex items-center justify-center gap-1.5 active:scale-95 transition-all cursor-pointer"
                            >
                                <Volume2 className="w-4 h-4" />
                                <span>Dinle</span>
                            </button>
                            <button
                                type="button"
                                onClick={() => sendCommand('quranNextItem')}
                                className="h-12 rounded-2xl bg-slate-900 hover:bg-slate-800 border border-white/15 text-slate-200 font-bold text-xs flex items-center justify-center gap-1 active:scale-95 transition-all cursor-pointer"
                            >
                                <span>Sonraki</span>
                                <ChevronRight className="w-4 h-4" />
                            </button>
                        </div>

                        {/* Kaydet & Sıradaki Öğrenci / Aşama Geç */}
                        <div className="flex items-center gap-2 shrink-0 pb-1">
                            <button
                                type="button"
                                onClick={() => sendCommand('quranSave')}
                                className="flex-1 h-12 rounded-2xl bg-indigo-600 hover:bg-indigo-500 text-white font-black text-xs flex items-center justify-center gap-1.5 shadow-md active:scale-95 transition-all cursor-pointer"
                            >
                                <Save className="w-4 h-4" />
                                <span>Kaydet (%{sessionData.quranState.stats.score})</span>
                            </button>

                            {sessionData.quranState.canSaveAndNext && (
                                <button
                                    type="button"
                                    onClick={() => sendCommand('quranSaveAndNext')}
                                    className="flex-1 h-12 rounded-2xl bg-gradient-to-r from-violet-600 to-indigo-600 hover:from-violet-500 hover:to-indigo-500 text-white font-black text-xs flex items-center justify-center gap-1.5 shadow-md active:scale-95 transition-all cursor-pointer"
                                >
                                    <span>Kaydet &amp; Geç</span>
                                    <ArrowRight className="w-4 h-4" />
                                </button>
                            )}

                            {sessionData.quranState.canPromoteStage && (
                                <button
                                    type="button"
                                    onClick={() => sendCommand('quranPromote')}
                                    className="h-12 px-3 rounded-2xl bg-gradient-to-r from-amber-500 to-orange-500 text-white font-black text-xs flex items-center justify-center gap-1 shadow-md active:scale-95 transition-all cursor-pointer shrink-0"
                                    title={`Sonraki Aşamaya Geç: ${sessionData.quranState.nextStageTitle}`}
                                >
                                    <Sparkles className="w-4 h-4" />
                                    <span>Terfi</span>
                                </button>
                            )}
                        </div>
                    </>
                ) : (
                    <div className="flex-1 flex flex-col items-center justify-center text-center px-4 gap-4">
                        <div className="w-16 h-16 rounded-3xl bg-emerald-500/20 border border-emerald-400/40 flex items-center justify-center text-emerald-300">
                            <Play className="w-8 h-8" />
                        </div>
                        <div>
                            <h3 className="text-lg font-black text-white">Canlı Okutma Hazır</h3>
                            <p className="text-xs text-slate-400 mt-1.5 leading-relaxed">
                                Tahtada bir öğrencinin &quot;Canlı Test Et&quot; ekranını açabilir veya aşağıdaki butonla hemen başlatabilirsiniz.
                            </p>
                        </div>
                        <button
                            type="button"
                            onClick={() => sendCommand('quranOpenTester')}
                            className="w-full max-w-xs h-14 rounded-2xl bg-gradient-to-r from-emerald-600 to-teal-600 hover:from-emerald-500 hover:to-teal-500 text-white font-black text-base flex items-center justify-center gap-2 shadow-xl active:scale-95 transition-all cursor-pointer"
                        >
                            <Play className="w-5 h-5 fill-white" />
                            <span>Canlı Okutmayı Başlat</span>
                        </button>
                    </div>
                )}
            </div>
            ) : (
            <>
            {/* ══ 2. ORTA ALAN: AKTİF ADIM BİLGİSİ ══ */}
            <div className="flex-shrink-0 my-auto py-2 text-center space-y-2.5">
                <button
                    onClick={() => setIsStepDrawerOpen(true)}
                    className="w-full p-4 rounded-3xl bg-slate-900/80 border border-white/15 hover:border-indigo-500/50 transition-all text-center group cursor-pointer active:scale-98 shadow-xl backdrop-blur-xl"
                >
                    <div className="flex items-center justify-center gap-2 mb-1.5">
                        <span className="text-[11px] uppercase font-black tracking-widest text-indigo-400 bg-indigo-500/15 px-3 py-0.5 rounded-full border border-indigo-500/30">
                            Tahtada Gösterilen Adım ({sessionData.currentStepIndex + 1} / {sessionData.totalStepsCount || 1})
                        </span>
                    </div>
                    <h3 className="text-base sm:text-lg font-black text-white leading-snug line-clamp-2">
                        {sessionData.currentStepTitle || `Adım ${sessionData.currentStepIndex + 1}`}
                    </h3>
                    <div className="mt-2 flex items-center justify-center gap-1.5 text-[11px] text-slate-400 group-hover:text-indigo-300 transition-colors">
                        <Layers className="w-3.5 h-3.5" />
                        <span>Tüm adımları açmak için dokunun (%{progressPercent})</span>
                    </div>
                </button>

                {/* ADIM İÇİ HIZLI KONTROLLER */}
                {(sessionData.currentStepType === 'tf' || sessionData.currentStepType === 'trueFalseList') && (
                    <div className="space-y-2">
                        <div className="grid grid-cols-2 gap-2">
                            <button
                                type="button"
                                onClick={() => sendCommand('slideTrigger', { trigger: 'tfTrue' })}
                                className="h-12 rounded-2xl bg-emerald-600 hover:bg-emerald-500 border border-emerald-400/50 text-white font-black text-sm flex items-center justify-center gap-1.5 active:scale-95 transition-all cursor-pointer shadow-md"
                            >
                                <CheckCircle2 className="w-4 h-4" />
                                <span>DOĞRU</span>
                            </button>
                            <button
                                type="button"
                                onClick={() => sendCommand('slideTrigger', { trigger: 'tfFalse' })}
                                className="h-12 rounded-2xl bg-rose-600 hover:bg-rose-500 border border-rose-400/50 text-white font-black text-sm flex items-center justify-center gap-1.5 active:scale-95 transition-all cursor-pointer shadow-md"
                            >
                                <XCircle className="w-4 h-4" />
                                <span>YANLIŞ</span>
                            </button>
                        </div>
                        {sessionData.currentStepType === 'trueFalseList' && (
                            <div className="grid grid-cols-2 gap-2">
                                <button
                                    type="button"
                                    onClick={() => sendCommand('slideTrigger', { trigger: 'innerPrev' })}
                                    className="h-9 rounded-xl bg-slate-900 border border-white/10 text-slate-300 font-bold text-xs flex items-center justify-center gap-1 cursor-pointer"
                                >
                                    <ChevronLeft className="w-3.5 h-3.5" /> Önceki Soru
                                </button>
                                <button
                                    type="button"
                                    onClick={() => sendCommand('slideTrigger', { trigger: 'innerNext' })}
                                    className="h-9 rounded-xl bg-slate-900 border border-white/10 text-slate-300 font-bold text-xs flex items-center justify-center gap-1 cursor-pointer"
                                >
                                    Sonraki Soru <ChevronRight className="w-3.5 h-3.5" />
                                </button>
                            </div>
                        )}
                    </div>
                )}

                {(sessionData.currentStepType === 'mcq' || sessionData.currentStepType === 'fitb') && (
                    <div className="grid grid-cols-4 gap-2">
                        {['A', 'B', 'C', 'D'].map((letter, idx) => (
                            <button
                                key={letter}
                                type="button"
                                onClick={() => sendCommand('slideTrigger', { trigger: `option${idx}` })}
                                className="h-12 rounded-2xl bg-slate-900 hover:bg-indigo-600 border border-white/15 hover:border-indigo-400 text-white font-black text-base active:scale-95 transition-all cursor-pointer shadow-sm"
                            >
                                {letter}
                            </button>
                        ))}
                    </div>
                )}

                {(sessionData.currentStepType === 'flashcard' || sessionData.currentStepType === 'anagramFlashcard') && (
                    <button
                        type="button"
                        onClick={() => sendCommand('slideTrigger', { trigger: 'flipCard' })}
                        className="w-full h-11 rounded-2xl bg-amber-500/20 hover:bg-amber-500/30 border border-amber-400/40 text-amber-200 font-black text-xs flex items-center justify-center gap-2 active:scale-95 transition-all cursor-pointer"
                    >
                        <RotateCw className="w-4 h-4" />
                        <span>Kartı Çevir</span>
                    </button>
                )}

                {!['tf', 'trueFalseList', 'mcq', 'fitb', 'flashcard', 'anagramFlashcard'].includes(sessionData.currentStepType) && (
                    <div className="grid grid-cols-4 gap-2">
                        <button
                            type="button"
                            onClick={() => sendCommand('slideTrigger', { trigger: 'innerPrev' })}
                            className="h-10 rounded-xl bg-slate-900 hover:bg-slate-800 border border-white/10 text-slate-300 font-bold text-[11px] flex items-center justify-center gap-1 cursor-pointer"
                        >
                            <ChevronLeft className="w-3.5 h-3.5" /> İç Geri
                        </button>
                        <button
                            type="button"
                            onClick={() => sendCommand('slideTrigger', { trigger: 'innerNext' })}
                            className="h-10 rounded-xl bg-slate-900 hover:bg-slate-800 border border-white/10 text-slate-300 font-bold text-[11px] flex items-center justify-center gap-1 cursor-pointer"
                        >
                            İç İleri <ChevronRight className="w-3.5 h-3.5" />
                        </button>
                        <button
                            type="button"
                            onClick={() => sendCommand('slideTrigger', { trigger: 'scrollUp' })}
                            className="h-10 rounded-xl bg-slate-900 hover:bg-slate-800 border border-white/10 text-slate-300 font-bold text-[11px] flex items-center justify-center gap-1 cursor-pointer"
                        >
                            <ArrowUp className="w-3.5 h-3.5" /> Yukarı
                        </button>
                        <button
                            type="button"
                            onClick={() => sendCommand('slideTrigger', { trigger: 'scrollDown' })}
                            className="h-10 rounded-xl bg-slate-900 hover:bg-slate-800 border border-white/10 text-slate-300 font-bold text-[11px] flex items-center justify-center gap-1 cursor-pointer"
                        >
                            <ArrowDown className="w-3.5 h-3.5" /> Aşağı
                        </button>
                    </div>
                )}
            </div>

            {/* ══ 3. ANA KUMANDA BUTONLARI: DEV SONRAKİ & ÖNCEKİ ══ */}
            <div className="flex-shrink-0 flex flex-col justify-end gap-2.5 pb-2">
                {/* DEV SONRAKİ BUTONU */}
                <button
                    onClick={() => sendCommand('next')}
                    className="w-full h-32 sm:h-40 rounded-3xl bg-gradient-to-br from-indigo-600 via-indigo-500 to-purple-600 hover:from-indigo-500 hover:to-purple-500 text-white font-black text-3xl sm:text-4xl shadow-[0_12px_40px_rgba(79,70,229,0.45)] border-2 border-indigo-300/40 flex flex-col items-center justify-center gap-1.5 active:scale-[0.97] transition-all cursor-pointer select-none ring-4 ring-indigo-500/25"
                >
                    <div className="flex items-center gap-3">
                        <span className="tracking-wider">SONRAKİ</span>
                        <ChevronRight className="w-10 h-10 sm:w-12 sm:h-12 stroke-[3]" />
                    </div>
                    <span className="text-xs sm:text-sm font-bold text-indigo-100 opacity-90">
                        {sessionData.currentStepIndex + 1 < sessionData.totalStepsCount ? 'Bir sonraki adıma / sayfaya geç' : 'Son adımdasınız'}
                    </span>
                </button>

                {/* ÖNCEKİ BUTONU */}
                <button
                    onClick={() => sendCommand('prev')}
                    disabled={sessionData.currentStepIndex <= 0}
                    className="w-full h-14 sm:h-16 rounded-2xl bg-slate-900 hover:bg-slate-800 disabled:opacity-30 text-slate-200 hover:text-white font-bold text-base sm:text-lg border border-white/15 flex items-center justify-center gap-2 active:scale-98 transition-all cursor-pointer select-none shadow-md"
                >
                    <ChevronLeft className="w-6 h-6 stroke-[2.5]" />
                    <span>Önceki Adım / Sayfa</span>
                </button>
            </div>
            </>
            )}

            {/* ══ 4. ALT HIZLI ARAÇLAR DOCK'U ══ */}
            <div className="flex-shrink-0 pt-3 border-t border-white/10">
                {sessionData.mode === 'quran' ? (
                    <div className="grid grid-cols-4 gap-2.5">
                        <button
                            type="button"
                            onClick={() => sendCommand('quranToggleMode')}
                            className="h-12 rounded-2xl bg-slate-900/90 hover:bg-slate-800 border border-white/10 text-slate-300 hover:text-white flex flex-col items-center justify-center gap-1 transition-all active:scale-95 cursor-pointer shadow-sm"
                        >
                            <LayoutGrid className="w-4 h-4 text-cyan-400" />
                            <span className="text-[10px] font-bold">
                                {sessionData.quranState?.mode === 'grid' ? 'Kart Modu' : 'Pano Modu'}
                            </span>
                        </button>
                        <button
                            type="button"
                            onClick={() => sendCommand('quranPlayAudio')}
                            className="h-12 rounded-2xl bg-slate-900/90 hover:bg-slate-800 border border-white/10 text-slate-300 hover:text-white flex flex-col items-center justify-center gap-1 transition-all active:scale-95 cursor-pointer shadow-sm"
                        >
                            <Volume2 className="w-4 h-4 text-emerald-400" />
                            <span className="text-[10px] font-bold">Sesi Çal</span>
                        </button>
                        <button
                            type="button"
                            onClick={() => sendCommand('quranReset')}
                            className="h-12 rounded-2xl bg-slate-900/90 hover:bg-slate-800 border border-white/10 text-slate-300 hover:text-white flex flex-col items-center justify-center gap-1 transition-all active:scale-95 cursor-pointer shadow-sm"
                        >
                            <RotateCcw className="w-4 h-4 text-rose-400" />
                            <span className="text-[10px] font-bold">Sıfırla</span>
                        </button>
                        <button
                            type="button"
                            onClick={() => {
                                setActiveTab('touchpad');
                                if (!cursorVisible) {
                                    setCursorVisible(true);
                                    syncCursorToBoard(cursorPosRef.current.x, cursorPosRef.current.y, true, true);
                                }
                            }}
                            className="h-12 rounded-2xl bg-slate-900/90 hover:bg-slate-800 border border-white/10 text-slate-300 hover:text-white flex flex-col items-center justify-center gap-1 transition-all active:scale-95 cursor-pointer shadow-sm"
                        >
                            <MousePointer2 className="w-4 h-4 text-amber-400" />
                            <span className="text-[10px] font-bold">İmleç</span>
                        </button>
                    </div>
                ) : (
                <div className="grid grid-cols-4 gap-2.5">
                    <button
                        onClick={() => sendCommand('blackout')}
                        className={cn(
                            "h-12 rounded-2xl border flex flex-col items-center justify-center gap-1 transition-all active:scale-95 cursor-pointer shadow-sm",
                            sessionData.isBlackout
                                ? "bg-amber-500/30 border-amber-400 text-amber-200"
                                : "bg-slate-900/90 border-white/10 text-slate-300 hover:text-white"
                        )}
                        title="Tahtayı Karart"
                    >
                        <Moon className="w-4 h-4" />
                        <span className="text-[10px] font-bold">Karart</span>
                    </button>

                    <button
                        onClick={() => sendCommand('toggleMenu')}
                        className="h-12 rounded-2xl bg-slate-900/90 hover:bg-slate-800 border border-white/10 text-slate-300 hover:text-white flex flex-col items-center justify-center gap-1 transition-all active:scale-95 cursor-pointer shadow-sm"
                        title="Alt Menüyü Gizle / Aç"
                    >
                        <Eye className="w-4 h-4" />
                        <span className="text-[10px] font-bold">Menü</span>
                    </button>

                    <button
                        onClick={() => sendCommand('timer', { seconds: 60 })}
                        className="h-12 rounded-2xl bg-slate-900/90 hover:bg-slate-800 border border-white/10 text-slate-300 hover:text-white flex flex-col items-center justify-center gap-1 transition-all active:scale-95 cursor-pointer shadow-sm"
                        title="1 Dakikalık Sayaç Başlat"
                    >
                        <Timer className="w-4 h-4 text-emerald-400" />
                        <span className="text-[10px] font-bold">1 Dk Sayaç</span>
                    </button>

                    <button
                        onClick={() => setIsStepDrawerOpen(true)}
                        className="h-12 rounded-2xl bg-slate-900/90 hover:bg-slate-800 border border-white/10 text-slate-300 hover:text-white flex flex-col items-center justify-center gap-1 transition-all active:scale-95 cursor-pointer shadow-sm"
                        title="Slayt Listesini Aç"
                    >
                        <ListFilter className="w-4 h-4 text-indigo-400" />
                        <span className="text-[10px] font-bold">Adımlar</span>
                    </button>
                </div>
                )}
            </div>

            {/* ══ 5. TÜM ADIMLAR / SLAYTLAR ÇEKMECESİ ══ */}
            {isStepDrawerOpen && (
                <div 
                    className="fixed inset-0 z-50 bg-black/80 backdrop-blur-md flex flex-col justify-end p-3 animate-in fade-in duration-200"
                    onClick={() => setIsStepDrawerOpen(false)}
                >
                    <div 
                        className="w-full max-h-[82vh] bg-slate-900 border border-white/20 rounded-3xl p-5 flex flex-col shadow-2xl animate-in slide-in-from-bottom-5 duration-300"
                        onClick={(e) => e.stopPropagation()}
                    >
                        <div className="flex items-center justify-between pb-3 border-b border-white/10 mb-3">
                            <div>
                                <h3 className="text-base font-black text-white">Sunum Adımları</h3>
                                <p className="text-[11px] text-slate-400">Doğrudan geçmek istediğiniz adıma dokunun</p>
                            </div>
                            <button
                                onClick={() => setIsStepDrawerOpen(false)}
                                className="w-8 h-8 rounded-full bg-white/10 text-white flex items-center justify-center cursor-pointer hover:bg-white/20 transition-colors"
                            >
                                ✕
                            </button>
                        </div>

                        <div className="flex-1 overflow-y-auto space-y-2 pr-1 scrollbar-thin">
                            {sessionData.steps && sessionData.steps.length > 0 ? (
                                sessionData.steps.map((s, idx) => (
                                    <button
                                        key={idx}
                                        onClick={() => {
                                            sendCommand('jump', { stepIndex: idx });
                                            setIsStepDrawerOpen(false);
                                        }}
                                        className={cn(
                                            "w-full p-3.5 rounded-2xl text-left flex items-center justify-between transition-all border cursor-pointer",
                                            idx === sessionData.currentStepIndex
                                                ? "bg-indigo-600 border-indigo-400 text-white shadow-lg shadow-indigo-600/30"
                                                : "bg-white/5 border-white/5 hover:bg-white/10 text-slate-200"
                                        )}
                                    >
                                        <div className="flex items-center gap-3 min-w-0">
                                            <span className={cn(
                                                "w-7 h-7 rounded-xl flex items-center justify-center font-mono text-xs font-black",
                                                idx === sessionData.currentStepIndex ? "bg-white/20 text-white" : "bg-black/30 text-slate-400"
                                            )}>
                                                {idx + 1}
                                            </span>
                                            <span className="text-xs font-bold truncate">
                                                {s.title}
                                            </span>
                                        </div>
                                        {idx === sessionData.currentStepIndex && (
                                            <span className="text-[10px] font-black bg-white/20 px-2.5 py-0.5 rounded-full">
                                                Aktif
                                            </span>
                                        )}
                                    </button>
                                ))
                            ) : sessionData.mode === 'quran' ? (
            /* ══ KUR'AN & ELİFBA CANLI OKUTMA KUMANDASI ══ */
            <div className="flex-1 min-h-0 flex flex-col justify-between gap-3 py-2.5">
                {sessionData.quranState?.testerOpen ? (
                    <>
                        {/* Öğrenci Geçiş Çubuğu */}
                        <div className="flex items-center gap-1.5 bg-slate-900/90 border border-white/10 rounded-2xl p-1.5 shrink-0">
                            <button
                                type="button"
                                onClick={() => sendCommand('quranPrevStudent')}
                                disabled={(sessionData.quranState.studentIndex || 0) <= 0}
                                className="h-10 w-10 rounded-xl bg-white/5 hover:bg-white/10 disabled:opacity-30 flex items-center justify-center cursor-pointer shrink-0"
                                title="Önceki Öğrenci"
                            >
                                <ChevronLeft className="w-5 h-5" />
                            </button>
                            <div className="flex-1 min-w-0 text-center px-1">
                                <p className="text-sm font-black text-white truncate">
                                    {sessionData.quranState.studentName}
                                </p>
                                <p className="text-[11px] text-slate-400 truncate">
                                    Öğrenci {(sessionData.quranState.studentIndex || 0) + 1}/{sessionData.quranState.totalStudents || 1} • Adım {sessionData.quranState.stageNumber}: {sessionData.quranState.stageTitle}
                                </p>
                            </div>
                            <button
                                type="button"
                                onClick={() => sendCommand('quranRandomStudent')}
                                className="h-10 w-10 rounded-xl bg-amber-500/20 hover:bg-amber-500/30 border border-amber-400/30 text-amber-300 flex items-center justify-center cursor-pointer shrink-0"
                                title="Rastgele Öğrenci Seç"
                            >
                                <Shuffle className="w-4 h-4" />
                            </button>
                            <button
                                type="button"
                                onClick={() => sendCommand('quranNextStudent')}
                                disabled={(sessionData.quranState.studentIndex || 0) >= (sessionData.quranState.totalStudents || 1) - 1}
                                className="h-10 w-10 rounded-xl bg-white/5 hover:bg-white/10 disabled:opacity-30 flex items-center justify-center cursor-pointer shrink-0"
                                title="Sonraki Öğrenci"
                            >
                                <ChevronRight className="w-5 h-5" />
                            </button>
                        </div>

                        {/* Aktif Harf / Kelime Kartı (Öğretmene Özel Okunuş İpucu ile) */}
                        <div className="flex-1 min-h-[120px] rounded-3xl bg-slate-900/90 border border-white/15 p-4 flex flex-col items-center justify-center text-center shadow-xl relative overflow-hidden">
                            <div className="w-full flex items-center justify-between text-[11px] font-bold mb-1">
                                <span className="px-2.5 py-0.5 rounded-full bg-white/10 text-slate-200 font-mono">
                                    #{sessionData.quranState.currentItemIndex} / {sessionData.quranState.itemCount}
                                </span>
                                <div className="flex items-center gap-1.5 font-mono">
                                    <span className="text-emerald-400">✓{sessionData.quranState.stats.correct}</span>
                                    <span className="text-amber-400">◎{sessionData.quranState.stats.help}</span>
                                    <span className="text-rose-400">✗{sessionData.quranState.stats.wrong}</span>
                                </div>
                            </div>

                            <div className="text-4xl sm:text-5xl font-black text-white leading-tight my-1" dir="rtl">
                                {sessionData.quranState.currentItemLabel || `#${sessionData.quranState.currentItemIndex}`}
                            </div>

                            {sessionData.quranState.currentItemLatin && (
                                <p className="text-xs sm:text-sm font-bold text-indigo-300 mt-1">
                                    {sessionData.quranState.currentItemLatin}
                                </p>
                            )}

                            {sessionData.quranState.currentStatus && (
                                <span className={cn(
                                    "mt-2 px-3 py-0.5 rounded-full text-[11px] font-black border",
                                    sessionData.quranState.currentStatus === '+'
                                        ? "bg-emerald-500/20 border-emerald-400/40 text-emerald-300"
                                        : sessionData.quranState.currentStatus === 'o'
                                            ? "bg-amber-500/20 border-amber-400/40 text-amber-300"
                                            : "bg-rose-500/20 border-rose-400/40 text-rose-300"
                                )}>
                                    {sessionData.quranState.currentStatus === '+' ? '✓ Doğru işaretli' : sessionData.quranState.currentStatus === 'o' ? '◎ Yardımla işaretli' : '✗ Tekrar işaretli'}
                                </span>
                            )}
                        </div>

                        {/* 3 BÜYÜK TEK DOKUNUŞLU DEĞERLENDİRME BUTONU: DOĞRU / YARDIMLA / YANLIŞ */}
                        <div className="grid grid-cols-3 gap-2.5 shrink-0">
                            <button
                                type="button"
                                onClick={() => sendCommand('quranMark', { status: '+' })}
                                className="h-24 sm:h-28 rounded-3xl bg-gradient-to-b from-emerald-500 to-emerald-600 hover:from-emerald-400 hover:to-emerald-500 border-2 border-emerald-300/60 border-b-[6px] border-b-emerald-900 text-white font-black flex flex-col items-center justify-center gap-1.5 shadow-lg shadow-emerald-950/50 active:translate-y-1 transition-all cursor-pointer"
                            >
                                <CheckCircle2 className="w-8 h-8" />
                                <span className="text-sm sm:text-base tracking-wide">DOĞRU</span>
                            </button>

                            <button
                                type="button"
                                onClick={() => sendCommand('quranMark', { status: 'o' })}
                                className="h-24 sm:h-28 rounded-3xl bg-gradient-to-b from-amber-400 to-amber-500 hover:from-amber-300 hover:to-amber-400 border-2 border-yellow-200/70 border-b-[6px] border-b-amber-800 text-slate-950 font-black flex flex-col items-center justify-center gap-1.5 shadow-lg shadow-amber-950/40 active:translate-y-1 transition-all cursor-pointer"
                            >
                                <HelpCircle className="w-8 h-8" />
                                <span className="text-sm sm:text-base tracking-wide">YARDIMLA</span>
                            </button>

                            <button
                                type="button"
                                onClick={() => sendCommand('quranMark', { status: '-' })}
                                className="h-24 sm:h-28 rounded-3xl bg-gradient-to-b from-rose-500 to-rose-600 hover:from-rose-400 hover:to-rose-500 border-2 border-rose-300/60 border-b-[6px] border-b-rose-900 text-white font-black flex flex-col items-center justify-center gap-1.5 shadow-lg shadow-rose-950/50 active:translate-y-1 transition-all cursor-pointer"
                            >
                                <XCircle className="w-8 h-8" />
                                <span className="text-sm sm:text-base tracking-wide">YANLIŞ</span>
                            </button>
                        </div>

                        {/* Kart İleri/Geri + Ses Dinle */}
                        <div className="grid grid-cols-3 gap-2 shrink-0">
                            <button
                                type="button"
                                onClick={() => sendCommand('quranPrevItem')}
                                className="h-12 rounded-2xl bg-slate-900 hover:bg-slate-800 border border-white/15 text-slate-200 font-bold text-xs flex items-center justify-center gap-1 active:scale-95 transition-all cursor-pointer"
                            >
                                <ChevronLeft className="w-4 h-4" />
                                <span>Önceki</span>
                            </button>
                            <button
                                type="button"
                                onClick={() => sendCommand('quranPlayAudio')}
                                className="h-12 rounded-2xl bg-cyan-600/25 hover:bg-cyan-600/35 border border-cyan-400/40 text-cyan-200 font-black text-xs flex items-center justify-center gap-1.5 active:scale-95 transition-all cursor-pointer"
                            >
                                <Volume2 className="w-4 h-4" />
                                <span>Dinle</span>
                            </button>
                            <button
                                type="button"
                                onClick={() => sendCommand('quranNextItem')}
                                className="h-12 rounded-2xl bg-slate-900 hover:bg-slate-800 border border-white/15 text-slate-200 font-bold text-xs flex items-center justify-center gap-1 active:scale-95 transition-all cursor-pointer"
                            >
                                <span>Sonraki</span>
                                <ChevronRight className="w-4 h-4" />
                            </button>
                        </div>

                        {/* Kaydet & Sıradaki Öğrenci / Aşama Geç */}
                        <div className="flex items-center gap-2 shrink-0 pb-1">
                            <button
                                type="button"
                                onClick={() => sendCommand('quranSave')}
                                className="flex-1 h-12 rounded-2xl bg-indigo-600 hover:bg-indigo-500 text-white font-black text-xs flex items-center justify-center gap-1.5 shadow-md active:scale-95 transition-all cursor-pointer"
                            >
                                <Save className="w-4 h-4" />
                                <span>Kaydet (%{sessionData.quranState.stats.score})</span>
                            </button>

                            {sessionData.quranState.canSaveAndNext && (
                                <button
                                    type="button"
                                    onClick={() => sendCommand('quranSaveAndNext')}
                                    className="flex-1 h-12 rounded-2xl bg-gradient-to-r from-violet-600 to-indigo-600 hover:from-violet-500 hover:to-indigo-500 text-white font-black text-xs flex items-center justify-center gap-1.5 shadow-md active:scale-95 transition-all cursor-pointer"
                                >
                                    <span>Kaydet &amp; Geç</span>
                                    <ArrowRight className="w-4 h-4" />
                                </button>
                            )}

                            {sessionData.quranState.canPromoteStage && (
                                <button
                                    type="button"
                                    onClick={() => sendCommand('quranPromote')}
                                    className="h-12 px-3 rounded-2xl bg-gradient-to-r from-amber-500 to-orange-500 text-white font-black text-xs flex items-center justify-center gap-1 shadow-md active:scale-95 transition-all cursor-pointer shrink-0"
                                    title={`Sonraki Aşamaya Geç: ${sessionData.quranState.nextStageTitle}`}
                                >
                                    <Sparkles className="w-4 h-4" />
                                    <span>Terfi</span>
                                </button>
                            )}
                        </div>
                    </>
                ) : (
                    <div className="flex-1 flex flex-col items-center justify-center text-center px-4 gap-4">
                        <div className="w-16 h-16 rounded-3xl bg-emerald-500/20 border border-emerald-400/40 flex items-center justify-center text-emerald-300">
                            <Play className="w-8 h-8" />
                        </div>
                        <div>
                            <h3 className="text-lg font-black text-white">Canlı Okutma Hazır</h3>
                            <p className="text-xs text-slate-400 mt-1.5 leading-relaxed">
                                Tahtada bir öğrencinin &quot;Canlı Test Et&quot; ekranını açabilir veya aşağıdaki butonla hemen başlatabilirsiniz.
                            </p>
                        </div>
                        <button
                            type="button"
                            onClick={() => sendCommand('quranOpenTester')}
                            className="w-full max-w-xs h-14 rounded-2xl bg-gradient-to-r from-emerald-600 to-teal-600 hover:from-emerald-500 hover:to-teal-500 text-white font-black text-base flex items-center justify-center gap-2 shadow-xl active:scale-95 transition-all cursor-pointer"
                        >
                            <Play className="w-5 h-5 fill-white" />
                            <span>Canlı Okutmayı Başlat</span>
                        </button>
                    </div>
                )}
            </div>
            ) : (
                                <div className="text-center py-8 text-xs text-slate-400">
                                    Adım listesi yükleniyor...
                                </div>
                            )}
                        </div>
                    </div>
                </div>
            )}
        </div>
    );
}
