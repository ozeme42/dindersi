'use client';

import React, { useState, useEffect, useRef, useCallback } from 'react';
import QRCode from 'qrcode';
import {
    Smartphone, X, Check, Copy, ExternalLink, RefreshCw,
    CheckCircle2, HelpCircle, XCircle, MousePointer2, Users
} from 'lucide-react';
import { Button } from '@/components/ui/button';
import { db } from '@/lib/firebase';
import {
    doc, onSnapshot, setDoc, updateDoc, serverTimestamp
} from 'firebase/firestore';
import { useToast } from '@/hooks/use-toast';
import { cn } from '@/lib/utils';
import {
    generateRemoteSessionCode,
    simulateRemoteClickAt,
    simulateRemoteScrollAt,
} from '@/lib/remote-board-actions';
import { RemoteCursorOverlay } from '@/components/remote-cursor-overlay';

export interface QuranRemoteState {
    testerOpen: boolean;
    studentName: string;
    studentIndex: number;
    totalStudents: number;
    className?: string;
    stageId: string;
    stageNumber: number;
    stageTitle: string;
    currentItemIndex: number;
    itemCount: number;
    currentItemLabel: string;
    currentItemLatin?: string;
    currentStatus?: '+' | 'o' | '-' | null;
    stats: {
        total: number;
        correct: number;
        help: number;
        wrong: number;
        evaluated: number;
        score: number;
    };
    canSaveAndNext: boolean;
    canPromoteStage: boolean;
    nextStageTitle?: string;
    cardsPerView: number;
    mode: 'flashcard' | 'grid';
}

export interface QuranRemoteActionHandlers {
    onMark?: (status: '+' | 'o' | '-') => void;
    onPrevItem?: () => void;
    onNextItem?: () => void;
    onPlayAudio?: () => void;
    onSave?: () => void;
    onSaveAndNext?: () => void;
    onPromote?: () => void;
    onPrevStudent?: () => void;
    onNextStudent?: () => void;
    onRandomStudent?: () => void;
    onToggleMode?: () => void;
    onResetCards?: () => void;
    onOpenTester?: () => void;
}

const DEFAULT_QURAN_REMOTE_STATE: QuranRemoteState = {
    testerOpen: false,
    studentName: '',
    studentIndex: 0,
    totalStudents: 0,
    className: '',
    stageId: 'harfler',
    stageNumber: 1,
    stageTitle: 'Elifba & Kur\'an Takibi',
    currentItemIndex: 1,
    itemCount: 28,
    currentItemLabel: '',
    currentItemLatin: '',
    currentStatus: null,
    stats: { total: 0, correct: 0, help: 0, wrong: 0, evaluated: 0, score: 0 },
    canSaveAndNext: false,
    canPromoteStage: false,
    nextStageTitle: '',
    cardsPerView: 1,
    mode: 'flashcard',
};

export function useQuranRemoteSession(className: string) {
    const { toast } = useToast();
    const [sessionCode, setSessionCode] = useState<string>('');
    const [qrDataUrl, setQrDataUrl] = useState<string>('');
    const [remoteUrl, setRemoteUrl] = useState<string>('');
    const [isPhoneConnected, setIsPhoneConnected] = useState<boolean>(false);
    const [lastActionName, setLastActionName] = useState<string>('');
    const [quranState, setQuranState] = useState<QuranRemoteState>({
        ...DEFAULT_QURAN_REMOTE_STATE,
        className,
    });

    const [boardCursor, setBoardCursor] = useState<{ x: number; y: number; visible: boolean }>({ x: 50, y: 50, visible: false });
    const [clickRippleKey, setClickRippleKey] = useState<number>(0);

    const handlersRef = useRef<QuranRemoteActionHandlers>({});
    const lastCommandIdRef = useRef<string | number | null>(null);
    const lastSyncedStateJsonRef = useRef<string>('');

    // Oturum kodu üret veya sessionStorage'dan yükle
    useEffect(() => {
        let code = '';
        try {
            const saved = sessionStorage.getItem('dindersi_quran_remote_session');
            if (saved && saved.length === 6) code = saved;
        } catch {}

        if (!code) {
            code = generateRemoteSessionCode();
            try {
                sessionStorage.setItem('dindersi_quran_remote_session', code);
            } catch {}
        }
        setSessionCode(code);
    }, []);

    // QR kodu ve URL güncelle
    useEffect(() => {
        if (!sessionCode) return;
        const origin = typeof window !== 'undefined' ? window.location.origin : '';
        const url = `${origin}/remote?code=${sessionCode}`;
        setRemoteUrl(url);

        QRCode.toDataURL(url, {
            width: 320,
            margin: 2,
            color: { dark: '#0f172a', light: '#ffffff' },
            errorCorrectionLevel: 'M'
        }).then(setQrDataUrl).catch(err => console.error('QR code generation error:', err));
    }, [sessionCode]);

    // Firestore oturum dokümanını oluştur
    useEffect(() => {
        if (!sessionCode) return;
        const docRef = doc(db, 'presentationSessions', sessionCode);
        setDoc(docRef, {
            sessionCode,
            mode: 'quran',
            status: 'active',
            courseTitle: 'Kur\'an & Elifba Okutma',
            unitTitle: className || 'Sınıf',
            topicTitle: quranState.studentName || 'Canlı Okutma',
            currentStepIndex: Math.max(0, quranState.currentItemIndex - 1),
            totalStepsCount: Math.max(1, quranState.itemCount),
            currentStepTitle: quranState.stageTitle,
            quranState,
            isBlackout: false,
            lastBoardUpdate: serverTimestamp(),
        }, { merge: true }).catch(err => console.error('Failed to init Quran remote session:', err));
    }, [sessionCode]);

    // Aktif Kur'an okutma durumunu Firestore'a senkronize et
    useEffect(() => {
        if (!sessionCode) return;
        const payloadState: QuranRemoteState = {
            ...quranState,
            className: quranState.className || className,
        };
        const json = JSON.stringify(payloadState);
        if (json === lastSyncedStateJsonRef.current) return;
        lastSyncedStateJsonRef.current = json;

        const docRef = doc(db, 'presentationSessions', sessionCode);
        updateDoc(docRef, {
            mode: 'quran',
            unitTitle: payloadState.className || 'Sınıf',
            topicTitle: payloadState.studentName || 'Canlı Okutma',
            currentStepIndex: Math.max(0, payloadState.currentItemIndex - 1),
            totalStepsCount: Math.max(1, payloadState.itemCount),
            currentStepTitle: payloadState.stageTitle,
            quranState: payloadState,
            lastBoardUpdate: serverTimestamp(),
        }).catch(() => {});
    }, [sessionCode, quranState, className]);

    const updateRemoteContext = useCallback((state: QuranRemoteState, handlers: QuranRemoteActionHandlers) => {
        handlersRef.current = handlers;
        setQuranState(state);
    }, []);

    const updateHandlersOnly = useCallback((handlers: QuranRemoteActionHandlers) => {
        handlersRef.current = { ...handlersRef.current, ...handlers };
    }, []);

    // Telefondan gelen komutları dinle
    useEffect(() => {
        if (!sessionCode) return;
        const docRef = doc(db, 'presentationSessions', sessionCode);

        const unsub = onSnapshot(docRef, (snapshot) => {
            if (!snapshot.exists()) return;
            const data = snapshot.data();

            if (data.phoneConnected !== undefined) {
                setIsPhoneConnected(Boolean(data.phoneConnected));
            }

            if (data.cursor && typeof data.cursor.x === 'number' && typeof data.cursor.y === 'number') {
                setBoardCursor({
                    x: data.cursor.x,
                    y: data.cursor.y,
                    visible: Boolean(data.cursor.visible),
                });
            }

            const cmd = data.command;
            if (cmd && cmd.id && cmd.id !== lastCommandIdRef.current) {
                lastCommandIdRef.current = cmd.id;
                const h = handlersRef.current;

                switch (cmd.action) {
                    case 'quranMark':
                        if (cmd.status === '+' || cmd.status === 'o' || cmd.status === '-') {
                            h.onMark?.(cmd.status);
                            setLastActionName(
                                cmd.status === '+' ? 'Doğru ✓' : cmd.status === 'o' ? 'Yardımla ◎' : 'Yanlış / Tekrar ✗'
                            );
                        }
                        break;
                    case 'quranPrevItem':
                    case 'prev':
                        h.onPrevItem?.();
                        setLastActionName('Önceki Kart');
                        break;
                    case 'quranNextItem':
                    case 'next':
                        h.onNextItem?.();
                        setLastActionName('Sonraki Kart');
                        break;
                    case 'quranPlayAudio':
                        h.onPlayAudio?.();
                        setLastActionName('Ses Çalındı');
                        break;
                    case 'quranSave':
                        h.onSave?.();
                        setLastActionName('Kaydedildi');
                        break;
                    case 'quranSaveAndNext':
                        h.onSaveAndNext?.();
                        setLastActionName('Kaydet & Geç');
                        break;
                    case 'quranPromote':
                        h.onPromote?.();
                        setLastActionName('Sonraki Aşama');
                        break;
                    case 'quranPrevStudent':
                        h.onPrevStudent?.();
                        setLastActionName('Önceki Öğrenci');
                        break;
                    case 'quranNextStudent':
                        h.onNextStudent?.();
                        setLastActionName('Sonraki Öğrenci');
                        break;
                    case 'quranRandomStudent':
                        h.onRandomStudent?.();
                        setLastActionName('Kura Çekildi');
                        break;
                    case 'quranToggleMode':
                        h.onToggleMode?.();
                        setLastActionName('Kart / Pano');
                        break;
                    case 'quranReset':
                        h.onResetCards?.();
                        setLastActionName('Sıfırlandı');
                        break;
                    case 'quranOpenTester':
                        h.onOpenTester?.();
                        setLastActionName('Test Açıldı');
                        break;
                    case 'clickAt':
                        if (typeof cmd.x === 'number' && typeof cmd.y === 'number') {
                            setBoardCursor({ x: cmd.x, y: cmd.y, visible: true });
                            setClickRippleKey((k) => k + 1);
                            simulateRemoteClickAt(cmd.x, cmd.y, 'qr-remote-cursor');
                            setLastActionName('Ekran Tıklaması');
                        }
                        break;
                    case 'scrollAt':
                        if (typeof cmd.deltaY === 'number') {
                            simulateRemoteScrollAt(
                                typeof cmd.x === 'number' ? cmd.x : 50,
                                typeof cmd.y === 'number' ? cmd.y : 50,
                                cmd.deltaY,
                                'qr-remote-cursor'
                            );
                            setLastActionName(cmd.deltaY < 0 ? 'Yukarı Kaydırıldı' : 'Aşağı Kaydırıldı');
                        }
                        break;
                    default:
                        break;
                }

                setTimeout(() => setLastActionName(''), 2500);
            }
        }, (err) => {
            console.error('Quran remote listener error:', err);
        });

        return () => unsub();
    }, [sessionCode]);

    useEffect(() => {
        if (!sessionCode || typeof BroadcastChannel === 'undefined') return;
        const ch = new BroadcastChannel(`dindersi_remote_${sessionCode}`);
        ch.onmessage = (ev) => {
            const msg = ev.data;
            if (msg?.type === 'cursor' && typeof msg.x === 'number' && typeof msg.y === 'number') {
                setBoardCursor({ x: msg.x, y: msg.y, visible: Boolean(msg.visible) });
            }
        };
        return () => ch.close();
    }, [sessionCode]);

    const regenerateCode = useCallback(() => {
        const newCode = generateRemoteSessionCode();
        try {
            sessionStorage.setItem('dindersi_quran_remote_session', newCode);
        } catch {}
        lastSyncedStateJsonRef.current = '';
        setSessionCode(newCode);
        setIsPhoneConnected(false);
        toast({ title: 'Yenilendi', description: 'Yeni Kur\'an okutma kumanda kodu oluşturuldu.' });
    }, [toast]);

    const cursorPortal = (
        <RemoteCursorOverlay
            targetPos={{ x: boardCursor.x, y: boardCursor.y }}
            visible={boardCursor.visible}
            clickRippleKey={clickRippleKey}
            accent="emerald"
        />
    );

    return {
        sessionCode,
        qrDataUrl,
        remoteUrl,
        isPhoneConnected,
        lastActionName,
        quranState,
        regenerateCode,
        updateRemoteContext,
        updateHandlersOnly,
        cursorPortal,
    };
}

export function QuranRemoteDialogOverlay({
    isOpen,
    onClose,
    isLight = true,
    sessionCode,
    qrDataUrl,
    remoteUrl,
    isPhoneConnected,
    lastActionName,
    quranState,
    onRegenerateCode,
}: {
    isOpen: boolean;
    onClose: () => void;
    isLight?: boolean;
    sessionCode: string;
    qrDataUrl: string;
    remoteUrl: string;
    isPhoneConnected: boolean;
    lastActionName: string;
    quranState: QuranRemoteState;
    onRegenerateCode: () => void;
}) {
    const { toast } = useToast();
    const [copied, setCopied] = useState(false);

    if (!isOpen) return null;

    const handleCopyLink = async () => {
        if (!remoteUrl) return;
        try {
            await navigator.clipboard.writeText(remoteUrl);
            setCopied(true);
            toast({ title: 'Kopyalandı', description: 'Kur\'an okutma kumanda linki panoya kopyalandı.' });
            setTimeout(() => setCopied(false), 2000);
        } catch {
            toast({ title: 'Hata', description: 'Bağlantı kopyalanamadı.', variant: 'destructive' });
        }
    };

    return (
        <div
            className={cn(
                "fixed inset-0 z-[260] flex items-center justify-center p-4 animate-in fade-in duration-200 pointer-events-auto",
                isLight ? "bg-slate-900/50 backdrop-blur-sm" : "bg-slate-950/85 backdrop-blur-md"
            )}
            onClick={onClose}
        >
            <div
                className={cn(
                    "relative w-full max-w-lg border rounded-3xl p-6 sm:p-7 shadow-2xl overflow-hidden transition-colors",
                    isLight
                        ? "bg-white border-slate-200 text-slate-900"
                        : "bg-slate-900 border-white/20 text-white"
                )}
                onClick={(e) => e.stopPropagation()}
            >
                <div className="absolute top-0 left-0 right-0 h-1 bg-gradient-to-r from-emerald-500 via-amber-500 to-rose-500" />

                <div className="flex items-center justify-between mb-5">
                    <div className="flex items-center gap-3">
                        <div className={cn("w-11 h-11 rounded-2xl border flex items-center justify-center", isLight ? "bg-emerald-50 border-emerald-200 text-emerald-700" : "bg-emerald-500/20 border-emerald-400/30 text-emerald-300")}>
                            <Smartphone className="w-5 h-5" />
                        </div>
                        <div>
                            <h3 className={cn("text-lg sm:text-xl font-black flex items-center gap-2", isLight ? "text-slate-900" : "text-white")}>
                                Kur&apos;an Okutma Kumandası
                                <span className={cn("text-[10px] px-2 py-0.5 rounded-full font-bold border", isLight ? "bg-emerald-50 text-emerald-700 border-emerald-200" : "bg-emerald-500/25 text-emerald-200 border-emerald-400/40")}>
                                    Canlı
                                </span>
                            </h3>
                            <p className={cn("text-xs", isLight ? "text-slate-500" : "text-slate-400")}>
                                Öğrencinin yanında gezerken Doğru / Yardımla / Yanlış işaretleyin
                            </p>
                        </div>
                    </div>

                    <button
                        type="button"
                        onClick={onClose}
                        className={cn("w-9 h-9 rounded-full flex items-center justify-center transition-colors cursor-pointer", isLight ? "bg-slate-100 hover:bg-slate-200 text-slate-600" : "bg-white/10 hover:bg-white/20 text-slate-300 hover:text-white")}
                        title="Kapat"
                    >
                        <X className="w-5 h-5" />
                    </button>
                </div>

                {/* Bağlantı Durumu */}
                <div className="space-y-2.5 mb-5">
                    {isPhoneConnected ? (
                        <div className={cn("flex items-center justify-between px-4 py-2.5 rounded-2xl border", isLight ? "bg-emerald-50 border-emerald-200 text-emerald-800" : "bg-emerald-950/60 border-emerald-500/40 text-emerald-300")}>
                            <div className="flex items-center gap-2.5">
                                <span className="inline-flex rounded-full h-2.5 w-2.5 bg-emerald-500" />
                                <span className="text-xs sm:text-sm font-bold">Telefon Bağlandı • Kumanda Aktif</span>
                            </div>
                            {lastActionName && (
                                <span className={cn("text-xs px-2 py-0.5 rounded-md font-mono font-bold", isLight ? "bg-emerald-200/70 text-emerald-900" : "bg-emerald-500/20 text-emerald-200")}>
                                    {lastActionName}
                                </span>
                            )}
                        </div>
                    ) : (
                        <div className={cn("flex items-center justify-between px-4 py-2.5 rounded-2xl border", isLight ? "bg-amber-50 border-amber-200 text-amber-800" : "bg-amber-950/40 border-amber-500/30 text-amber-300")}>
                            <div className="flex items-center gap-2.5">
                                <span className="inline-flex rounded-full h-2.5 w-2.5 bg-amber-500" />
                                <span className="text-xs sm:text-sm font-semibold">Telefon Bekleniyor... QR kodu okutun</span>
                            </div>
                            <button
                                type="button"
                                onClick={onRegenerateCode}
                                className={cn("text-xs flex items-center gap-1 font-bold cursor-pointer", isLight ? "text-amber-700 hover:text-amber-900" : "text-amber-400 hover:text-amber-200")}
                                title="Yeni Kod Üret"
                            >
                                <RefreshCw className="w-3 h-3" />
                                <span>Yenile</span>
                            </button>
                        </div>
                    )}

                    {quranState.testerOpen && quranState.studentName && (
                        <div className={cn("flex items-center justify-between gap-2 px-3.5 py-2 rounded-xl border text-xs", isLight ? "bg-slate-50 border-slate-200 text-slate-700" : "bg-white/5 border-white/10 text-slate-300")}>
                            <span className="truncate font-bold">
                                <strong className={isLight ? "text-emerald-700" : "text-emerald-300"}>{quranState.studentName}</strong>
                                {' '}• Adım {quranState.stageNumber}: {quranState.stageTitle}
                            </span>
                            <span className="text-[11px] font-mono font-black shrink-0">
                                %{quranState.stats.score}
                            </span>
                        </div>
                    )}
                </div>

                {/* QR Kod & Bağlantı */}
                <div className={cn("flex flex-col sm:flex-row items-center gap-5 p-4 sm:p-5 rounded-2xl border mb-5", isLight ? "bg-slate-50 border-slate-200" : "bg-slate-950/60 border-white/10")}>
                    <div className="relative p-2.5 bg-white rounded-2xl border border-slate-200 shadow-md flex-shrink-0 flex items-center justify-center">
                        {qrDataUrl ? (
                            <img
                                src={qrDataUrl}
                                alt="Kur'an Okutma Kumanda QR Kodu"
                                className="w-40 h-40 sm:w-44 sm:h-44 object-contain rounded-lg"
                            />
                        ) : (
                            <div className="w-40 h-40 sm:w-44 sm:h-44 flex items-center justify-center text-slate-400 text-xs">
                                QR Kod Hazırlanıyor...
                            </div>
                        )}
                    </div>

                    <div className="flex-1 flex flex-col gap-2.5 text-center sm:text-left w-full">
                        <div>
                            <span className={cn("text-[11px] uppercase tracking-wider font-bold", isLight ? "text-slate-500" : "text-slate-400")}>Oturum Kodu</span>
                            <div className="mt-0.5 flex items-center justify-center sm:justify-start gap-2">
                                <span className={cn("font-mono text-3xl font-black tracking-widest", isLight ? "text-emerald-700" : "text-transparent bg-clip-text bg-gradient-to-r from-emerald-300 via-amber-300 to-cyan-300")}>
                                    {sessionCode}
                                </span>
                            </div>
                        </div>

                        <p className={cn("text-xs leading-relaxed", isLight ? "text-slate-600" : "text-slate-300")}>
                            Kamerayı okutun; tüm sınıf boyunca tek bağlantıyla öğrencileri uzaktan puanlayıp sıradaki öğrenciye geçin.
                        </p>

                        <div className="flex flex-wrap items-center gap-2 pt-1 justify-center sm:justify-start">
                            <Button
                                size="sm"
                                variant="outline"
                                onClick={handleCopyLink}
                                className={cn("h-8 px-3 rounded-xl text-xs font-bold gap-1.5 cursor-pointer", isLight ? "border-slate-300 bg-white hover:bg-slate-100 text-slate-800" : "border-white/20 bg-white/5 hover:bg-white/10 text-white")}
                            >
                                {copied ? <Check className="w-3.5 h-3.5 text-emerald-500" /> : <Copy className="w-3.5 h-3.5" />}
                                {copied ? 'Kopyalandı' : 'Linki Kopyala'}
                            </Button>

                            <a
                                href={remoteUrl}
                                target="_blank"
                                rel="noopener noreferrer"
                                className={cn("h-8 px-3 rounded-xl border text-xs font-bold flex items-center gap-1.5 transition-colors cursor-pointer", isLight ? "border-emerald-300 bg-emerald-50 hover:bg-emerald-100 text-emerald-700" : "border-emerald-500/40 bg-emerald-500/20 hover:bg-emerald-500/30 text-emerald-200")}
                            >
                                <ExternalLink className="w-3.5 h-3.5" />
                                <span>Test Et</span>
                            </a>
                        </div>
                    </div>
                </div>

                {/* Özellikler Özeti */}
                <div className="grid grid-cols-3 gap-2 text-center">
                    <div className={cn("p-2.5 rounded-xl border flex flex-col items-center gap-1", isLight ? "bg-slate-50 border-slate-200" : "bg-white/5 border-white/5")}>
                        <div className="flex items-center gap-1">
                            <CheckCircle2 className="w-3.5 h-3.5 text-emerald-500" />
                            <HelpCircle className="w-3.5 h-3.5 text-amber-500" />
                            <XCircle className="w-3.5 h-3.5 text-rose-500" />
                        </div>
                        <span className={cn("text-[11px] font-bold", isLight ? "text-slate-800" : "text-slate-200")}>Anlık Puanlama</span>
                        <span className={cn("text-[9px]", isLight ? "text-slate-500" : "text-slate-400")}>Doğru / Yardımla / Yanlış</span>
                    </div>

                    <div className={cn("p-2.5 rounded-xl border flex flex-col items-center gap-1", isLight ? "bg-slate-50 border-slate-200" : "bg-white/5 border-white/5")}>
                        <Users className="w-4 h-4 text-indigo-500" />
                        <span className={cn("text-[11px] font-bold", isLight ? "text-slate-800" : "text-slate-200")}>Kaydet &amp; Geç</span>
                        <span className={cn("text-[9px]", isLight ? "text-slate-500" : "text-slate-400")}>Öğrenci &amp; Aşama Akışı</span>
                    </div>

                    <div className={cn("p-2.5 rounded-xl border flex flex-col items-center gap-1", isLight ? "bg-slate-50 border-slate-200" : "bg-white/5 border-white/5")}>
                        <MousePointer2 className="w-4 h-4 text-amber-500" />
                        <span className={cn("text-[11px] font-bold", isLight ? "text-slate-800" : "text-slate-200")}>Touchpad &amp; Tıkla</span>
                        <span className={cn("text-[9px]", isLight ? "text-slate-500" : "text-slate-400")}>Pano kartlarına tıkla</span>
                    </div>
                </div>
            </div>
        </div>
    );
}
