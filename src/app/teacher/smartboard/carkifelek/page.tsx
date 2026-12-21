'use client';

import React, { useState, useEffect, useRef, useMemo } from 'react';
import {
    ArrowLeft, Zap, UserMinus, RotateCcw, Check,
    Maximize2, Minimize2, PartyPopper, Settings, Users, Plus, UserPlus,
    Volume2, VolumeX, Sparkles, Loader2
} from 'lucide-react';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { cn, deduplicateStudents, deduplicateByWheelName } from '@/lib/utils';
import Link from 'next/link';
import { db } from '@/lib/firebase';
import { collection, getDocs, query, where, orderBy } from 'firebase/firestore';
import type { SchoolClass, UserProfile } from '@/lib/types';
import { fetchCurriculumFresh, invalidateClientCurriculumVersion } from '@/lib/curriculum-fetch';
import { Label } from '@/components/ui/label';
import { UserAvatar } from '@/components/user-avatar';
import { playSound } from '@/lib/audio-service';
import { playWheelTick, playWheelSpinStart, startWheelWhir, playWheelWin } from '@/lib/wheel-audio';
import { StudentSpinWheel } from '@/components/student-spin-wheel';
import confetti from 'canvas-confetti';
import { addStudentToClass } from '@/app/teacher/students/actions';
import { useAuth } from '@/context/auth-context';

const MUTE_STORAGE_KEY = 'dindersi_wheel_muted_v1';

const DEMO_SANAL_OGRENCILER: UserProfile[] = [
    { uid: 'sanal-1', displayName: 'Ahmet Yılmaz', class: '5-A', role: 'guest' } as any,
    { uid: 'sanal-2', displayName: 'Ayşe Kaya', class: '5-A', role: 'guest' } as any,
    { uid: 'sanal-3', displayName: 'Mehmet Demir', class: '5-A', role: 'guest' } as any,
    { uid: 'sanal-4', displayName: 'Fatma Çelik', class: '5-A', role: 'guest' } as any,
    { uid: 'sanal-5', displayName: 'Ali Şahin', class: '5-A', role: 'guest' } as any,
    { uid: 'sanal-6', displayName: 'Zeynep Yıldız', class: '5-A', role: 'guest' } as any,
    { uid: 'sanal-7', displayName: 'Mustafa Aydın', class: '5-A', role: 'guest' } as any,
    { uid: 'sanal-8', displayName: 'Elif Öztürk', class: '5-A', role: 'guest' } as any,
    { uid: 'sanal-9', displayName: 'Emir Arslan', class: '5-A', role: 'guest' } as any,
    { uid: 'sanal-10', displayName: 'Hira Doğan', class: '5-A', role: 'guest' } as any,
    { uid: 'sanal-11', displayName: 'Burak Koç', class: '5-A', role: 'guest' } as any,
    { uid: 'sanal-12', displayName: 'Merve Yavuz', class: '5-A', role: 'guest' } as any,
];

export default function WheelOfFortunePage() {
    const { user } = useAuth();

    // Data States
    const [allClasses, setAllClasses] = useState<SchoolClass[]>([]);
    const [allStudents, setAllStudents] = useState<UserProfile[]>([]);
    const [classFilter, setClassFilter] = useState('');
    const [branchFilter, setBranchFilter] = useState('all');
    const [isLoadingData, setIsLoadingData] = useState(true);

    // Manual Student Addition
    const [customStudentName, setCustomStudentName] = useState('');
    const [isAddingCustom, setIsAddingCustom] = useState(false);

    // Wheel States
    const [isRolling, setIsRolling] = useState(false);
    const [winner, setWinner] = useState<UserProfile | null>(null);
    const [removedStudentIds, setRemovedStudentIds] = useState<Set<string>>(new Set());
    const [rotation, setRotation] = useState(0);
    const [isWheelFullscreen, setIsWheelFullscreen] = useState(false);
    const [isMuted, setIsMuted] = useState(false);

    // Animation Refs
    const requestRef = useRef<number | null>(null);
    const startTimeRef = useRef<number>(0);
    const totalRotationRef = useRef<number>(0);
    const tickerRef = useRef<HTMLDivElement>(null);
    const tickerKickAtRef = useRef<number>(0);
    const lastTickSoundAtRef = useRef<number>(0);
    const stopWhirRef = useRef<(() => void) | null>(null);
    const mutedRef = useRef(false);
    const confettiTimersRef = useRef<number[]>([]);

    // Sessiz tercihini hatırla
    useEffect(() => {
        try {
            const saved = window.localStorage.getItem(MUTE_STORAGE_KEY);
            if (saved === '1') {
                setIsMuted(true);
                mutedRef.current = true;
            }
        } catch {
            /* localStorage erişilemezse sessiz varsayılan */
        }
    }, []);

    // Bileşen kaldırılırken animasyon ve sesleri temizle
    useEffect(() => {
        return () => {
            if (requestRef.current != null) {
                cancelAnimationFrame(requestRef.current);
                requestRef.current = null;
            }
            stopWhirRef.current?.();
            stopWhirRef.current = null;
            confettiTimersRef.current.forEach((id) => window.clearTimeout(id));
            confettiTimersRef.current = [];
        };
    }, []);

    // Veri Çekme: SADECE SANAL ÖĞRENCİLER (role === 'guest')
    useEffect(() => {
        const fetchInitialData = async () => {
            setIsLoadingData(true);
            try {
                let fetchedClasses: SchoolClass[] = [];
                // 1. Sınıfları önce yerel dosyadan oku
                try {
                    const cRes = await fetchCurriculumFresh('/curriculum/classes.json');
                    if (cRes.ok) fetchedClasses = await cRes.json();
                } catch {}
                if (!fetchedClasses || fetchedClasses.length === 0) {
                    try {
                        const classesSnap = await getDocs(query(collection(db, "classes"), orderBy("name")));
                        fetchedClasses = classesSnap.docs.map(doc => ({ id: doc.id, ...doc.data() } as SchoolClass));
                    } catch (e) {
                        console.warn("Classes could not be loaded:", e);
                    }
                }
                setAllClasses(fetchedClasses);

                let loadedGuests: UserProfile[] = [];
                // 2. Sanal öğrencileri önce yerel JSON dosyasından oku (0ms, 0 Firestore reads)
                try {
                    const gRes = await fetchCurriculumFresh('/curriculum/guest-students.json');
                    if (gRes.ok) loadedGuests = await gRes.json();
                } catch (fErr) {
                    console.warn("Yerel sanal öğrenciler dosyası okunamadı, Firestore'a geçiliyor:", fErr);
                }

                if (!loadedGuests || loadedGuests.length === 0) {
                    try {
                        const guestsQuery = query(collection(db, "users"), where("role", "==", "guest"));
                        const guestsSnap = await getDocs(guestsQuery);
                        loadedGuests = guestsSnap.docs.map(doc => ({ uid: doc.id, ...doc.data() } as UserProfile));
                    } catch (e) {
                        console.warn("Could not query guest users:", e);
                    }
                }

                if (loadedGuests.length === 0) {
                    loadedGuests = [...DEMO_SANAL_OGRENCILER];
                }

                setAllStudents(deduplicateStudents(loadedGuests));
            } catch (error) {
                console.error("Error fetching data:", error);
                setAllStudents([...DEMO_SANAL_OGRENCILER]);
            } finally {
                setIsLoadingData(false);
            }
        };
        fetchInitialData();
    }, []);

    const selectedClassData = useMemo(() => allClasses.find(c => c.id === classFilter), [classFilter, allClasses]);

    // Sınıf seçilene kadar çarka kimse yüklenmez.
    const filteredStudents = useMemo(() => {
        if (!selectedClassData) return [];

        let students = allStudents;
        const rawClassName = (selectedClassData.name || '').trim();
        const gradeNum = rawClassName.match(/\d+/)?.[0] || rawClassName;

        if (branchFilter === 'all') {
            students = students.filter(s => {
                const sc = (s.class || '').trim();
                const sGrade = sc.match(/\d+/)?.[0] || '';
                return (gradeNum && sGrade === gradeNum) || sc.toLowerCase().includes(rawClassName.toLowerCase());
            });
        } else {
            const normBranch = branchFilter.trim().toLowerCase();
            students = students.filter(s => {
                const sc = (s.class || '').trim();
                const sGrade = sc.match(/\d+/)?.[0] || '';
                const parts = sc.split(/[-/]/).map(p => p.trim());
                const sBranch = parts[1]?.toLowerCase() || '';

                const isGradeMatch = gradeNum ? sGrade === gradeNum : true;
                const isBranchMatch = sBranch === normBranch ||
                                      sc.toLowerCase() === `${gradeNum} - ${normBranch}` ||
                                      sc.toLowerCase() === `${gradeNum}-${normBranch}` ||
                                      sc.toLowerCase().startsWith(`${gradeNum} - ${normBranch}`);
                return isGradeMatch && isBranchMatch;
            });
        }
        const activeList = students.filter(s => !removedStudentIds.has(s.uid));
        return deduplicateByWheelName(activeList);
    }, [allStudents, branchFilter, selectedClassData, removedStudentIds]);

    const classStudentCounts = useMemo(() => {
        const counts: Record<string, number> = {};
        allClasses.forEach((c) => {
            const raw = (c.name || '').trim();
            const gradeNum = raw.match(/\d+/)?.[0] || raw;
            const list = allStudents.filter((s) => {
                const sc = (s.class || '').trim();
                const sGrade = sc.match(/\d+/)?.[0] || '';
                return (gradeNum && sGrade === gradeNum) || sc.toLowerCase().includes(raw.toLowerCase());
            }).filter((s) => !removedStudentIds.has(s.uid));
            counts[c.id] = deduplicateByWheelName(list).length;
        });
        return counts;
    }, [allClasses, allStudents, removedStudentIds]);

    const students = filteredStudents;
    const removedStudents = useMemo(
        () => allStudents.filter((s) => removedStudentIds.has(s.uid)),
        [allStudents, removedStudentIds]
    );
    const restoreStudent = (uid: string) => {
        setRemovedStudentIds((prev) => {
            const next = new Set(prev);
            next.delete(uid);
            return next;
        });
    };

    const handleSelectClass = (id: string) => {
        if (isRolling) return;
        setClassFilter(id);
        setBranchFilter('all');
        setWinner(null);
        if (!mutedRef.current) {
            try { playWheelTick(0.35); } catch (e) {}
        }
    };

    const handleSelectBranch = (branch: string) => {
        if (isRolling) return;
        setBranchFilter(branch);
        setWinner(null);
        if (!mutedRef.current) {
            try { playWheelTick(0.35); } catch (e) {}
        }
    };

    // Hızlı Sanal Öğrenci Ekleme (Firestore'a guest olarak kaydeder)
    const handleAddCustomStudent = async (e?: React.FormEvent) => {
        if (e) e.preventDefault();
        const trimmed = customStudentName.trim();
        if (!trimmed || isAddingCustom || !selectedClassData) return;

        // Mükerrer kontrolü
        const isAlreadyInPool = allStudents.some(
            s => (s.displayName || '').trim().toLocaleLowerCase('tr-TR') === trimmed.toLocaleLowerCase('tr-TR')
        );
        if (isAlreadyInPool) {
            setCustomStudentName('');
            return;
        }

        setIsAddingCustom(true);
        const targetClassName = branchFilter !== 'all'
            ? `${selectedClassData.name} - ${branchFilter}`
            : selectedClassData.name;

        try {
            const res = await addStudentToClass(trimmed, targetClassName, user?.uid || null);
            if (res.success && res.newUser) {
                invalidateClientCurriculumVersion();
                setAllStudents(prev => deduplicateStudents([res.newUser!, ...prev]));
            } else {
                // Fallback local sanal öğrenci
                const localUser: UserProfile = {
                    uid: `sanal-${Date.now()}`,
                    displayName: trimmed,
                    class: targetClassName,
                    role: 'guest'
                } as any;
                setAllStudents(prev => deduplicateStudents([localUser, ...prev]));
            }
            try { playSound('pop'); } catch (e) {}
        } catch (err) {
            const localUser: UserProfile = {
                uid: `sanal-${Date.now()}`,
                displayName: trimmed,
                class: targetClassName,
                role: 'guest'
            } as any;
            setAllStudents(prev => deduplicateStudents([localUser, ...prev]));
        } finally {
            setCustomStudentName('');
            setIsAddingCustom(false);
        }
    };

    // Örnek Sanal Öğrencileri Yükle
    const handleLoadDemoStudents = () => {
        const grade5Class = allClasses.find(c => ((c.name || '').trim().match(/\d+/)?.[0] || '') === '5') || allClasses[0];
        setAllStudents([...DEMO_SANAL_OGRENCILER]);
        setRemovedStudentIds(new Set());
        setClassFilter(grade5Class ? grade5Class.id : '');
        setBranchFilter('all');
        setWinner(null);
        try { playSound('pop'); } catch (e) {}
    };

    // Sesi aç / kapat
    const toggleMute = () => {
        const next = !isMuted;
        setIsMuted(next);
        mutedRef.current = next;
        try {
            window.localStorage.setItem(MUTE_STORAGE_KEY, next ? '1' : '0');
        } catch {
            /* yoksay */
        }
        if (next) {
            stopWhirRef.current?.();
            stopWhirRef.current = null;
        } else {
            if (isRolling) {
                try { stopWhirRef.current = startWheelWhir(); } catch (e) {}
            } else {
                try { playWheelTick(0.55); } catch (e) {}
            }
        }
    };

    // --- FİZİK TABANLI DÖNÜŞ MANTIĞI ---
    const spinWheel = () => {
        if (students.length < 2) {
            return;
        }
        if (isRolling) return;

        const snapshot = students;
        const count = snapshot.length;
        const anglePerSlice = 360 / count;

        setIsRolling(true);
        setWinner(null);

        if (requestRef.current != null) {
            cancelAnimationFrame(requestRef.current);
            requestRef.current = null;
        }
        stopWhirRef.current?.();
        stopWhirRef.current = null;

        const startRotation = totalRotationRef.current;
        const turns = 6 + Math.random() * 4;
        const totalDelta = turns * 360 + Math.random() * 360;
        const duration = 7000 + Math.random() * 2000;
        const startTime = performance.now();
        startTimeRef.current = startTime;
        const easeOutQuart = (t: number) => 1 - Math.pow(1 - t, 4);

        if (!mutedRef.current) {
            try { playWheelSpinStart(); } catch (e) {}
            try { stopWhirRef.current = startWheelWhir(); } catch (e) {}
        }

        let lastBoundaryIndex = Math.floor((270 - startRotation) / anglePerSlice);
        tickerKickAtRef.current = 0;
        lastTickSoundAtRef.current = 0;

        const animate = (time: number) => {
            const elapsed = time - startTime;
            const progress = Math.min(elapsed / duration, 1);
            const eased = easeOutQuart(progress);
            const currentRotation = startRotation + totalDelta * eased;
            totalRotationRef.current = currentRotation;
            setRotation(currentRotation);

            // Anlık açısal hız (derece/sn) — tık şiddeti için
            const remaining = Math.pow(1 - progress, 3);
            const maxSpeed = (totalDelta * 4) / (duration / 1000);
            const angularSpeed = maxSpeed * remaining;
            const intensity = Math.max(0.22, Math.min(1, angularSpeed / (maxSpeed || 1)));

            // İbre üstte (270°) — dilim sınırı geçişini yakala
            const boundaryIndex = Math.floor((270 - currentRotation) / anglePerSlice);
            if (boundaryIndex !== lastBoundaryIndex) {
                lastBoundaryIndex = boundaryIndex;
                tickerKickAtRef.current = time;
                if (!mutedRef.current && time - lastTickSoundAtRef.current > 26) {
                    lastTickSoundAtRef.current = time;
                    try { playWheelTick(intensity); } catch (e) {}
                }
            }

            // İbre yayı geri gelir
            if (tickerRef.current) {
                const sinceKick = time - tickerKickAtRef.current;
                const kick = tickerKickAtRef.current > 0 ? Math.max(0, 1 - sinceKick / 95) : 0;
                tickerRef.current.style.transform = `rotate(${(-15 * kick).toFixed(2)}deg)`;
            }

            if (progress < 1) {
                requestRef.current = requestAnimationFrame(animate);
            } else {
                requestRef.current = null;
                if (tickerRef.current) tickerRef.current.style.transform = 'rotate(0deg)';
                stopWhirRef.current?.();
                stopWhirRef.current = null;
                setIsRolling(false);
                determineWinner(currentRotation, snapshot, anglePerSlice);
            }
        };

        requestRef.current = requestAnimationFrame(animate);
    };

    const determineWinner = (finalRotation: number, list: UserProfile[], anglePerSlice: number) => {
        const count = list.length;
        if (count === 0) return;

        const normalizedRotation = ((finalRotation % 360) + 360) % 360;
        const pointerAngle = ((270 - normalizedRotation) % 360 + 360) % 360;
        let winningIndex = Math.floor(pointerAngle / anglePerSlice);
        winningIndex = ((winningIndex % count) + count) % count;

        const winnerStudent = list[winningIndex];

        setWinner(winnerStudent);
        if (!mutedRef.current) {
            try { playWheelWin(); } catch (e) {}
        }
        try {
            const colors = ['#fbbf24', '#f472b6', '#a78bfa', '#34d399', '#60a5fa', '#ffffff'];
            confetti({
                particleCount: 130,
                spread: 100,
                origin: { y: 0.55 },
                colors,
                scalar: 1.05,
            });
            confettiTimersRef.current.push(window.setTimeout(() => {
                try {
                    confetti({ particleCount: 70, angle: 60, spread: 70, origin: { x: 0, y: 0.65 }, colors });
                } catch (e) {}
            }, 180));
            confettiTimersRef.current.push(window.setTimeout(() => {
                try {
                    confetti({ particleCount: 70, angle: 120, spread: 70, origin: { x: 1, y: 0.65 }, colors });
                } catch (e) {}
            }, 320));
        } catch (e) {}
    };

    const removeCurrentStudent = () => {
        if (winner) {
            setRemovedStudentIds(prev => new Set(prev).add(winner.uid));
            setWinner(null);
            try { playSound('pop'); } catch (e) {}
        }
    };

    const resetStudentList = () => {
        setRemovedStudentIds(new Set());
        setWinner(null);
        try { playSound('pop'); } catch (e) {}
    };

    // Akıllı tahta kısayolları: Boşluk/Enter çevir, F tam ekran, Esc kapat
    useEffect(() => {
        const onKeyDown = (e: KeyboardEvent) => {
            if (e.ctrlKey || e.metaKey || e.altKey) return;
            const target = e.target as HTMLElement | null;
            const isTyping =
                !!target &&
                (target.tagName === 'INPUT' ||
                    target.tagName === 'TEXTAREA' ||
                    target.tagName === 'SELECT' ||
                    target.isContentEditable);

            if (e.key === 'Escape') {
                if (winner) {
                    e.preventDefault();
                    setWinner(null);
                } else if (isWheelFullscreen) {
                    e.preventDefault();
                    setIsWheelFullscreen(false);
                }
                return;
            }

            if (isTyping) return;

            if (e.key.toLowerCase() === 'f') {
                if (document.querySelector('[role="dialog"][aria-modal="true"]')) return;
                e.preventDefault();
                setIsWheelFullscreen(prev => !prev);
                return;
            }

            const isInteractive =
                !!target &&
                (target.tagName === 'BUTTON' ||
                    target.tagName === 'A' ||
                    target.tagName === 'INPUT' ||
                    target.tagName === 'TEXTAREA' ||
                    target.tagName === 'SELECT' ||
                    target.isContentEditable);

            if ((e.key === ' ' || e.key === 'Enter') && !isInteractive && !winner && !isRolling && students.length >= 2) {
                if (document.querySelector('[role="dialog"][aria-modal="true"]')) return;
                e.preventDefault();
                spinWheel();
            }
        };
        window.addEventListener('keydown', onKeyDown);
        return () => window.removeEventListener('keydown', onKeyDown);
    }, [winner, isWheelFullscreen, isRolling, students]);

    return (
        <div className="flex flex-col h-screen bg-slate-950 text-white overflow-hidden relative selection:bg-fuchsia-500/30 font-sans select-none">
            {/* Arka Plan Efektleri */}
            <div className="fixed inset-0 pointer-events-none z-0">
                <div className="absolute top-[-20%] left-[-10%] w-[1000px] h-[1000px] bg-indigo-900/20 rounded-full blur-[180px]" />
                <div className="absolute bottom-[-20%] right-[-10%] w-[800px] h-[800px] bg-fuchsia-900/20 rounded-full blur-[180px]" />
                <div className="absolute left-1/2 top-1/2 h-[520px] w-[520px] -translate-x-1/2 -translate-y-1/2 rounded-full bg-amber-500/[0.05] blur-[120px]" />
            </div>

            {/* Üst Menü Navigasyonu */}
            <header className={cn(
                "flex-shrink-0 px-3 py-3 sm:px-6 sm:py-4 flex items-center justify-between gap-3 z-20 bg-gradient-to-r from-indigo-950/90 via-slate-900/85 to-fuchsia-950/80 backdrop-blur-xl border-b border-white/10 shadow-[0_10px_40px_rgba(0,0,0,0.45)]",
                isWheelFullscreen && "hidden"
            )}>
                <div className="flex items-center gap-3 sm:gap-4 min-w-0">
                    <Link
                        href="/teacher/smartboard"
                        className="inline-flex items-center gap-2 px-3 py-2 rounded-xl bg-white/10 hover:bg-white/20 text-slate-200 hover:text-white border border-white/15 text-xs font-bold transition-all shadow-md group active:scale-95 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-amber-400 shrink-0"
                    >
                        <ArrowLeft className="w-4 h-4 text-fuchsia-300 group-hover:-translate-x-1 transition-transform" />
                        <span className="hidden sm:inline">Akıllı Tahta Menüsü</span>
                        <span className="sm:hidden">Menü</span>
                    </Link>
                    <div className="min-w-0">
                        <div className="flex items-center gap-2 min-w-0">
                            <Zap className="h-5 w-5 sm:h-6 sm:w-6 shrink-0 text-yellow-400 fill-yellow-400 drop-shadow-[0_0_10px_rgba(250,204,21,0.7)]" />
                            <h1 className="text-base sm:text-2xl font-black tracking-tight uppercase truncate bg-gradient-to-r from-amber-200 via-white to-fuchsia-200 bg-clip-text text-transparent">
                                Şanslı Çark
                            </h1>
                            <span className="hidden md:inline-flex items-center rounded-full border border-amber-400/30 bg-amber-400/10 px-2.5 py-0.5 text-[10px] font-black uppercase tracking-widest text-amber-300">
                                Sanal Öğrenciler
                            </span>
                        </div>
                        <p className="hidden sm:block text-[11px] font-medium text-slate-400 truncate">
                            Gerçekçi dönüş, net tık sesi ve adil kura
                        </p>
                    </div>
                </div>

                <div className="flex items-center gap-2 shrink-0">
                    <Button
                        type="button"
                        size="sm"
                        variant="secondary"
                        onClick={toggleMute}
                        aria-pressed={isMuted}
                        aria-label={isMuted ? 'Sesi aç' : 'Sesi kapat'}
                        title={isMuted ? 'Sesi Aç' : 'Sesi Kapat'}
                        className="h-10 w-10 p-0 bg-slate-800/80 hover:bg-slate-700 text-white border border-white/10 rounded-xl cursor-pointer active:scale-95 focus-visible:ring-2 focus-visible:ring-amber-400"
                    >
                        {isMuted ? (
                            <VolumeX className="h-4 w-4 text-rose-400" />
                        ) : (
                            <Volume2 className="h-4 w-4 text-emerald-400" />
                        )}
                    </Button>
                    <Button
                        type="button"
                        size="sm"
                        variant="secondary"
                        onClick={() => setIsWheelFullscreen(true)}
                        title="Tam Ekran (F)"
                        className="h-10 bg-slate-800/80 hover:bg-slate-700 text-white border border-white/10 rounded-xl font-bold text-xs cursor-pointer active:scale-95 focus-visible:ring-2 focus-visible:ring-amber-400 focus-visible:ring-offset-2 focus-visible:ring-offset-slate-950"
                    >
                        <Maximize2 className="mr-1.5 h-4 w-4"/> Tam Ekran
                    </Button>
                </div>
            </header>

            <main className="flex-1 flex flex-col lg:flex-row overflow-y-auto lg:overflow-hidden z-10 p-3 sm:p-6 gap-4 sm:gap-6">
                 {/* Sol Panel: Ayarlar ve Liste */}
                 {!isWheelFullscreen && (
                     <div className="w-full lg:w-[21.5rem] xl:w-[23rem] flex flex-col gap-4 lg:h-full shrink-0">
                        <div className="lg:flex-1 lg:min-h-0 lg:overflow-y-auto custom-scrollbar pr-1">
                        {/* Ayarlar Kartı */}
                        <div className="bg-slate-900/70 backdrop-blur-xl p-5 rounded-3xl border border-white/10 space-y-4 shadow-xl">
                            <div className="flex items-center gap-2 text-slate-400 font-bold uppercase tracking-wider text-xs">
                                <Settings className="w-4 h-4 text-fuchsia-400" /> Sanal Sınıf ve Şube
                            </div>

                            <div className="space-y-2">
                                <div className="flex items-center justify-between">
                                    <Label className="text-slate-200 text-sm font-bold">Sınıf</Label>
                                    {!selectedClassData && (
                                        <span className="rounded-full border border-amber-400/30 bg-amber-400/10 px-2 py-0.5 text-[10px] font-black uppercase tracking-wider text-amber-300">
                                            Seçim gerekli
                                        </span>
                                    )}
                                </div>
                                {allClasses.length === 0 ? (
                                    <div className="flex min-h-[68px] items-center justify-center gap-2 rounded-2xl border border-dashed border-white/10 bg-slate-950/40 px-4 text-sm font-semibold text-slate-500">
                                        <Loader2 className="h-4 w-4 animate-spin" /> Sınıflar yükleniyor...
                                    </div>
                                ) : (
                                    <div className="grid grid-cols-2 gap-2" role="group" aria-label="Sınıf seçimi">
                                        {allClasses.map((c) => {
                                            const active = classFilter === c.id;
                                            const rawName = (c.name || '').trim();
                                            const label = /^\d+$/.test(rawName) ? `${rawName}. Sınıf` : (rawName || 'Sınıf');
                                            const count = classStudentCounts[c.id] ?? 0;
                                            return (
                                                <button
                                                    key={c.id}
                                                    type="button"
                                                    onClick={() => handleSelectClass(c.id)}
                                                    disabled={isRolling}
                                                    aria-pressed={active}
                                                    className={cn(
                                                        'relative flex min-h-[68px] touch-manipulation flex-col items-center justify-center gap-1 rounded-2xl border px-3 py-2.5 text-center transition-all active:scale-[0.97] cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-amber-400 focus-visible:ring-offset-2 focus-visible:ring-offset-slate-900 disabled:cursor-not-allowed disabled:opacity-40',
                                                        active
                                                            ? 'border-amber-300/70 bg-gradient-to-br from-fuchsia-600/85 to-indigo-600/85 text-white shadow-[0_0_24px_rgba(217,70,239,0.35)] ring-2 ring-amber-300/40'
                                                            : 'border-white/10 bg-slate-950/60 text-slate-200 hover:border-fuchsia-400/40 hover:bg-slate-800/80'
                                                    )}
                                                >
                                                    {active && <Check className="absolute right-2 top-2 h-4 w-4 text-amber-200" />}
                                                    <span className="text-lg sm:text-xl font-black leading-none">{label}</span>
                                                    <span className={cn('text-[11px] font-semibold', active ? 'text-amber-100/90' : 'text-slate-500')}>
                                                        {count} öğrenci
                                                    </span>
                                                </button>
                                            );
                                        })}
                                    </div>
                                )}
                            </div>

                            <div className="space-y-2">
                                <div className="flex items-center justify-between">
                                    <Label className="text-slate-200 text-sm font-bold">Şube</Label>
                                    {selectedClassData && (
                                        <span className="text-[11px] font-bold text-slate-400">
                                            {branchFilter === 'all' ? 'Tümü' : `${branchFilter} Şubesi`}
                                        </span>
                                    )}
                                </div>
                                {!selectedClassData ? (
                                    <div className="flex min-h-[56px] items-center justify-center rounded-2xl border border-dashed border-white/10 bg-slate-950/40 px-4 text-center text-xs font-semibold text-slate-500">
                                        Şubeler için önce sınıf seçin
                                    </div>
                                ) : (
                                    <div className="grid grid-cols-4 gap-2" role="group" aria-label="Şube seçimi">
                                        <button
                                            type="button"
                                            onClick={() => handleSelectBranch('all')}
                                            disabled={isRolling}
                                            aria-pressed={branchFilter === 'all'}
                                            className={cn(
                                                'col-span-4 h-12 touch-manipulation rounded-2xl border px-4 text-sm font-black transition-all active:scale-[0.97] cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-amber-400 focus-visible:ring-offset-2 focus-visible:ring-offset-slate-900 disabled:cursor-not-allowed disabled:opacity-40',
                                                branchFilter === 'all'
                                                    ? 'border-amber-300/70 bg-gradient-to-br from-fuchsia-600/85 to-indigo-600/85 text-white shadow-[0_0_20px_rgba(217,70,239,0.3)] ring-2 ring-amber-300/40'
                                                    : 'border-white/10 bg-slate-950/60 text-slate-200 hover:border-fuchsia-400/40 hover:bg-slate-800/80'
                                            )}
                                        >
                                            Tüm Şubeler
                                        </button>
                                        {selectedClassData.branches?.map((b) => {
                                            const active = branchFilter === b;
                                            return (
                                                <button
                                                    key={b}
                                                    type="button"
                                                    onClick={() => handleSelectBranch(b)}
                                                    disabled={isRolling}
                                                    aria-pressed={active}
                                                    className={cn(
                                                        'h-[52px] touch-manipulation rounded-2xl border text-lg font-black transition-all active:scale-[0.95] cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-amber-400 focus-visible:ring-offset-2 focus-visible:ring-offset-slate-900 disabled:cursor-not-allowed disabled:opacity-40',
                                                        active
                                                            ? 'border-amber-300/70 bg-gradient-to-br from-fuchsia-600/85 to-indigo-600/85 text-white shadow-[0_0_20px_rgba(217,70,239,0.3)] ring-2 ring-amber-300/40'
                                                            : 'border-white/10 bg-slate-950/60 text-slate-200 hover:border-fuchsia-400/40 hover:bg-slate-800/80'
                                                    )}
                                                >
                                                    {b}
                                                </button>
                                            );
                                        })}
                                    </div>
                                )}
                            </div>

                            {/* Hızlı Sanal Öğrenci Ekle */}
                            <form onSubmit={handleAddCustomStudent} className="pt-2 border-t border-white/10">
                                <Label className="text-slate-200 text-sm font-bold mb-2 block">Hızlı Sanal Öğrenci Ekle</Label>
                                <div className="flex gap-2">
                                    <Input
                                        type="text"
                                        placeholder={selectedClassData ? 'Öğrenci Adı...' : 'Önce sınıf seçin...'}
                                        value={customStudentName}
                                        onChange={(e) => setCustomStudentName(e.target.value)}
                                        className="h-12 bg-slate-950/60 border-white/10 text-base text-white rounded-xl"
                                        disabled={isRolling || isAddingCustom || !selectedClassData}
                                    />
                                    <Button type="submit" size="sm" className="h-12 w-12 shrink-0 p-0 bg-fuchsia-600 hover:bg-fuchsia-500 text-white rounded-xl cursor-pointer active:scale-95 disabled:opacity-50 disabled:cursor-not-allowed focus-visible:ring-2 focus-visible:ring-amber-400" disabled={!customStudentName.trim() || isRolling || isAddingCustom || !selectedClassData}>
                                        {isAddingCustom ? <Loader2 className="w-5 h-5 animate-spin" /> : <Plus className="w-5 h-5" />}
                                    </Button>
                                </div>
                            </form>

                            {/* Durum Özeti */}
                            <div className="pt-3 border-t border-white/10 flex justify-between items-center gap-2 text-xs text-slate-400">
                                <div className="flex items-center gap-1.5 font-bold text-sm">
                                    <Users className="w-4 h-4 text-fuchsia-400 shrink-0" />
                                    <span>
                                        {selectedClassData ? `${students.length} Sanal Öğrenci Çarkta` : 'Sınıf seçilmedi'}
                                    </span>
                                </div>
                                {removedStudentIds.size > 0 && (
                                    <Button type="button" variant="ghost" size="sm" onClick={resetStudentList} disabled={isRolling} className="h-9 px-3 text-xs text-rose-400 hover:text-rose-300 hover:bg-rose-500/10 rounded-xl cursor-pointer active:scale-95 disabled:opacity-40 disabled:cursor-not-allowed">
                                        <RotateCcw className="mr-1 h-3.5 w-3.5"/> Sıfırla ({removedStudentIds.size})
                                    </Button>
                                )}
                            </div>

                            {removedStudents.length > 0 && (
                                <div className="pt-3 border-t border-white/10 space-y-2">
                                    <div className="flex items-center justify-between">
                                        <span className="text-[10px] font-bold uppercase tracking-wider text-slate-500">Çıkarılan Öğrenciler</span>
                                        <span className="text-[10px] font-bold text-slate-500">{removedStudents.length}</span>
                                    </div>
                                    <div className="flex flex-wrap gap-1.5 max-h-28 overflow-y-auto custom-scrollbar pr-0.5">
                                        {removedStudents.map((student) => (
                                            <button
                                                key={student.uid}
                                                type="button"
                                                onClick={() => restoreStudent(student.uid)}
                                                disabled={isRolling}
                                                title={`${student.displayName} öğrencisini çarka geri ekle`}
                                                aria-label={`${student.displayName} öğrencisini çarka geri ekle`}
                                                className="inline-flex items-center gap-1 rounded-lg border border-white/10 bg-slate-950/60 px-2 py-1 text-[11px] font-semibold text-slate-300 transition-all hover:border-emerald-400/40 hover:bg-emerald-500/10 hover:text-emerald-300 active:scale-95 disabled:opacity-40 disabled:cursor-not-allowed cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-amber-400"
                                            >
                                                <span className="max-w-[110px] truncate">{student.displayName}</span>
                                                <UserPlus className="h-3 w-3 shrink-0" />
                                            </button>
                                        ))}
                                    </div>
                                </div>
                            )}

                            {selectedClassData && students.length < 2 && (
                                <Button
                                    type="button"
                                    onClick={handleLoadDemoStudents}
                                    variant="outline"
                                    size="sm"
                                    className="w-full h-12 border-indigo-500/30 bg-indigo-500/10 text-indigo-300 hover:bg-indigo-500/20 text-sm font-bold rounded-xl cursor-pointer active:scale-95"
                                >
                                    <Sparkles className="mr-1.5 w-4 h-4" /> Örnek Sanal Öğrencileri Yükle
                                </Button>
                            )}
                        </div>
                        </div>

                         <Button
                            type="button"
                            size="lg"
                            onClick={spinWheel}
                            disabled={isRolling || students.length < 2}
                            title={!selectedClassData ? 'Önce sınıf seçin' : students.length < 2 ? 'En az 2 öğrenci gerekli' : 'Çarkı Çevir (Boşluk)'}
                            className="w-full h-16 sm:h-20 text-xl sm:text-2xl font-black bg-gradient-to-r from-indigo-600 via-fuchsia-600 to-pink-600 hover:from-indigo-500 hover:via-fuchsia-500 hover:to-pink-500 shadow-xl shadow-fuchsia-900/40 rounded-2xl transition-all hover:scale-[1.02] active:scale-95 disabled:opacity-50 disabled:hover:scale-100 cursor-pointer disabled:cursor-not-allowed focus-visible:ring-2 focus-visible:ring-amber-400 focus-visible:ring-offset-2 focus-visible:ring-offset-slate-950"
                        >
                            <span className="inline-flex items-center gap-2">
                                {isRolling ? (
                                    <>
                                        <Loader2 className="h-5 w-5 sm:h-6 sm:w-6 animate-spin" />
                                        ÇARK DÖNÜYOR...
                                    </>
                                ) : (
                                    <>
                                        <Zap className="h-5 w-5 sm:h-6 sm:w-6 fill-yellow-300 text-yellow-300" />
                                        ÇARKI ÇEVİR
                                    </>
                                )}
                            </span>
                        </Button>
                        <p className="text-center text-[11px] font-semibold text-slate-500">
                            Boşluk: Çevir · F: Tam Ekran · Esc: Kapat
                        </p>
                     </div>
                 )}

                 {/* Çark Alanı */}
                 <div className={cn(
                     "relative flex items-center justify-center transition-all duration-500 flex-1 overflow-hidden",
                     isWheelFullscreen
                        ? "fixed inset-0 z-50 bg-[radial-gradient(circle_at_50%_45%,#1e1b4b_0%,#020617_62%,#000000_100%)] p-4"
                        : "bg-gradient-to-br from-slate-900/70 via-slate-900/40 to-indigo-950/50 border border-white/10 rounded-3xl shadow-[0_25px_80px_rgba(0,0,0,0.55)] p-5 sm:p-8"
                    )}>

                     {/* Dekoratif arka plan halkaları */}
                     <div className="pointer-events-none absolute inset-0 opacity-70">
                         <div className="absolute left-1/2 top-1/2 h-[70%] w-[70%] -translate-x-1/2 -translate-y-1/2 rounded-full bg-[radial-gradient(circle,rgba(129,140,248,0.16)_0%,transparent_65%)] blur-2xl" />
                         <div className="absolute left-1/2 top-1/2 h-[52%] w-[52%] -translate-x-1/2 -translate-y-1/2 rounded-full border border-white/5" />
                         <div className="absolute left-1/2 top-1/2 h-[86%] w-[86%] -translate-x-1/2 -translate-y-1/2 rounded-full border border-dashed border-white/[0.06]" />
                     </div>

                     {isWheelFullscreen && (
                         <>
                             <div className="absolute left-4 top-4 sm:left-6 sm:top-6 z-50 flex items-center gap-2 rounded-2xl border border-white/10 bg-slate-900/70 px-3 py-2 backdrop-blur-md">
                                 <span className={cn(
                                     'flex h-2 w-2 rounded-full',
                                     selectedClassData
                                         ? 'bg-emerald-400 shadow-[0_0_10px_rgba(52,211,153,0.9)]'
                                         : 'bg-amber-400 shadow-[0_0_10px_rgba(251,191,36,0.9)]'
                                 )} />
                                 <span className="text-xs font-bold text-slate-200">
                                     {selectedClassData ? `${students.length} öğrenci çarkta` : 'Sınıf seçilmedi'}
                                 </span>
                             </div>
                             <div className="absolute top-4 right-4 sm:top-6 sm:right-6 z-50 flex gap-2 sm:gap-3">
                                <Button
                                    type="button"
                                    onClick={spinWheel}
                                    disabled={isRolling || students.length < 2}
                                    title="Çarkı Çevir (Boşluk)"
                                    className="h-12 sm:h-14 px-5 sm:px-8 text-base sm:text-xl font-black bg-gradient-to-r from-indigo-600 via-fuchsia-600 to-pink-600 hover:from-indigo-500 hover:to-pink-500 text-white rounded-2xl shadow-lg shadow-fuchsia-900/40 cursor-pointer active:scale-95 disabled:opacity-50 disabled:cursor-not-allowed focus-visible:ring-2 focus-visible:ring-amber-400 focus-visible:ring-offset-2 focus-visible:ring-offset-slate-950"
                                >
                                    {isRolling ? "Dönüyor..." : "Çarkı Çevir"}
                                </Button>
                                <Button
                                    type="button"
                                    onClick={toggleMute}
                                    aria-pressed={isMuted}
                                    aria-label={isMuted ? 'Sesi aç' : 'Sesi kapat'}
                                    title={isMuted ? 'Sesi Aç' : 'Sesi Kapat'}
                                    className="bg-slate-800/90 hover:bg-slate-700 text-white rounded-2xl h-12 w-12 sm:h-14 sm:w-14 border border-white/15 shadow-md cursor-pointer active:scale-95 focus-visible:ring-2 focus-visible:ring-amber-400"
                                >
                                    {isMuted ? <VolumeX className="h-5 w-5 text-rose-400" /> : <Volume2 className="h-5 w-5 text-emerald-400" />}
                                </Button>
                                <Button
                                    type="button"
                                    onClick={() => setIsWheelFullscreen(false)}
                                    title="Tam Ekrandan Çık (Esc)"
                                    aria-label="Tam ekrandan çık"
                                    className="bg-slate-800/90 hover:bg-slate-700 text-white rounded-2xl h-12 w-12 sm:h-14 sm:w-14 border border-white/15 shadow-md cursor-pointer active:scale-95 focus-visible:ring-2 focus-visible:ring-amber-400 focus-visible:ring-offset-2 focus-visible:ring-offset-slate-950"
                                >
                                    <Minimize2 className="h-5 w-5 sm:h-6 sm:w-6"/>
                                </Button>
                             </div>
                         </>
                     )}

                     <div
                         className="relative aspect-square flex items-center justify-center transition-all duration-500"
                         style={{ width: isWheelFullscreen ? 'min(92vw, 86vh)' : 'min(100%, 64vh)' }}
                     >
                         <StudentSpinWheel
                             students={students}
                             rotation={rotation}
                             isRolling={isRolling}
                             canSpin={!isRolling && students.length >= 2}
                             onSpin={spinWheel}
                             tickerRef={tickerRef}
                         />
                     </div>

                     {/* Sınıf seçilmeden çark boş kalır */}
                     {students.length === 0 && (
                         <div className="pointer-events-none absolute inset-0 z-40 flex items-center justify-center p-5">
                             <div className="w-full max-w-sm rounded-3xl border border-white/10 bg-slate-950/80 px-6 py-6 text-center shadow-[0_20px_60px_rgba(0,0,0,0.6)] backdrop-blur-md">
                                 <div className="mx-auto mb-3 flex h-14 w-14 items-center justify-center rounded-2xl border border-fuchsia-400/30 bg-fuchsia-500/15">
                                     <Users className="h-7 w-7 text-fuchsia-300" />
                                 </div>
                                 <h2 className="text-lg sm:text-xl font-black text-white">
                                     {selectedClassData ? 'Bu sınıfta öğrenci yok' : 'Çarkta henüz öğrenci yok'}
                                 </h2>
                                 <p className="mt-1.5 text-sm font-medium leading-relaxed text-slate-400">
                                     {selectedClassData
                                         ? 'Farklı bir şube veya sınıf seçerek öğrencileri çarka yükleyebilirsiniz.'
                                         : 'Başlamak için soldan bir sınıf seçin; öğrenciler ancak sınıf seçildikten sonra çarka yüklenir.'}
                                 </p>
                             </div>
                         </div>
                     )}

                     {/* Alt kısayol ipucu */}
                     <div className="pointer-events-none absolute bottom-3 left-1/2 z-20 hidden -translate-x-1/2 sm:block">
                         <div className="flex items-center gap-3 whitespace-nowrap rounded-full border border-white/10 bg-slate-950/60 px-4 py-1.5 text-[11px] font-semibold text-slate-400 backdrop-blur-md">
                             <span><kbd className="rounded border border-white/15 bg-white/10 px-1.5 py-0.5 font-sans text-[10px] text-slate-200">Boşluk</kbd> Çevir</span>
                             <span className="h-1 w-1 rounded-full bg-slate-600" />
                             <span><kbd className="rounded border border-white/15 bg-white/10 px-1.5 py-0.5 font-sans text-[10px] text-slate-200">F</kbd> Tam Ekran</span>
                             <span className="h-1 w-1 rounded-full bg-slate-600" />
                             <span><kbd className="rounded border border-white/15 bg-white/10 px-1.5 py-0.5 font-sans text-[10px] text-slate-200">Esc</kbd> Kapat</span>
                         </div>
                     </div>
                 </div>
            </main>

            {/* Kazanan Modalı */}
            {winner && !isRolling && (
                <div
                    role="dialog"
                    aria-modal="true"
                    aria-label="Çark kazananı"
                    className="fixed inset-0 z-[70] flex items-center justify-center p-4"
                >
                    <div className="absolute inset-0 bg-slate-950/80 backdrop-blur-md animate-in fade-in duration-300" />
                    <div className="relative z-10 w-full max-w-md animate-in zoom-in-75 duration-300">
                        <div className="absolute -inset-[1.5px] rounded-[2.6rem] bg-[conic-gradient(from_140deg,#fde68a,#f59e0b,#f472b6,#a78bfa,#fde68a)] opacity-90 blur-[0.5px]" />
                        <div className="relative overflow-hidden rounded-[2.5rem] border border-white/10 bg-gradient-to-b from-slate-900 via-slate-900 to-indigo-950 p-7 sm:p-9 text-center shadow-[0_0_100px_rgba(234,179,8,0.45)]">
                            <div className="pointer-events-none absolute -top-24 left-1/2 h-48 w-48 -translate-x-1/2 rounded-full bg-amber-400/20 blur-3xl" />
                            <PartyPopper className="relative mx-auto mb-4 h-14 w-14 sm:h-16 sm:w-16 text-amber-300 animate-bounce drop-shadow-[0_0_18px_rgba(251,191,36,0.6)]" />

                            <div className="relative mb-5">
                                <div className="mx-auto h-24 w-24 sm:h-28 sm:w-28 rounded-full bg-[conic-gradient(from_140deg,#fef3c7,#f59e0b,#fde68a,#b45309,#fef3c7)] p-[3px] shadow-[0_12px_35px_rgba(0,0,0,0.55)]">
                                    <UserAvatar user={winner} className="h-full w-full rounded-full border-4 border-slate-900 bg-slate-800 text-4xl" />
                                </div>
                            </div>

                            <div className="relative space-y-1.5 mb-8">
                                <span className="inline-flex items-center gap-1.5 rounded-full border border-amber-400/30 bg-amber-400/10 px-3 py-1 text-[10px] font-black uppercase tracking-[0.2em] text-amber-300">
                                    <Sparkles className="h-3 w-3" /> Şanslı Öğrenci
                                </span>
                                <h3 className="pt-2 text-3xl sm:text-4xl font-black tracking-tight text-white break-words">{winner.displayName}</h3>
                                <p className="text-sm sm:text-base font-semibold text-slate-400">{winner.class || "Sanal Öğrenci"}</p>
                            </div>

                            <div className="relative grid grid-cols-2 gap-3">
                                <Button
                                    type="button"
                                    onClick={removeCurrentStudent}
                                    variant="destructive"
                                    className="h-14 text-base font-black rounded-xl border border-rose-700 bg-rose-600 hover:bg-rose-500 shadow-md cursor-pointer active:scale-95 focus-visible:ring-2 focus-visible:ring-amber-400 focus-visible:ring-offset-2 focus-visible:ring-offset-slate-900"
                                >
                                    <UserMinus className="mr-2 h-5 w-5"/> Listeden Çıkar
                                </Button>
                                <Button
                                    type="button"
                                    onClick={() => setWinner(null)}
                                    autoFocus
                                    className="h-14 text-base font-black bg-emerald-600 hover:bg-emerald-500 border border-emerald-400 text-white rounded-xl shadow-md cursor-pointer active:scale-95 focus-visible:ring-2 focus-visible:ring-amber-400 focus-visible:ring-offset-2 focus-visible:ring-offset-slate-900"
                                >
                                    Devam Et
                                </Button>
                            </div>
                            <p className="relative mt-4 text-[11px] font-semibold text-slate-500">Esc ile kapat</p>
                        </div>
                    </div>
                </div>
            )}
        </div>
    );
}
