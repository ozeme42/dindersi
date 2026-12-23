'use client';

import { useEffect, useState } from "react";
import { Card } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import {
    Loader2, PartyPopper, Repeat, Save, CheckCircle2,
    Home, Trophy, Star, XOctagon, Crown,
    Gamepad2, Layers, LayoutDashboard, ListTodo, Sparkles, ArrowRight, Gift, Lightbulb, BookOpenCheck
} from "lucide-react";
import { cn } from "@/lib/utils";
import { useAuth } from "@/context/auth-context";
import { useRouter, useSearchParams, usePathname } from "next/navigation";
import Confetti from "react-dom-confetti";
import { getGameRoleMode } from "@/lib/game-role";
import { useToast } from "@/hooks/use-toast";
import {
    buildMissionGameUrl,
    buildMissionsReturnUrl,
    getMissionStepIndex,
    getNextMissionStep,
    parseActiveMissionSteps,
} from "@/lib/mission-steps";

export interface GameEndTeamResult {
    name: string;
    score: number;
    subtitle?: string;
    isWinner?: boolean;
}

export interface GameEndReviewItem {
    kavram?: string;
    aciklama?: string;
    soru?: string;
}

type GameEndScreenProps = {
    score?: number;
    onSave?: () => void | Promise<any>;
    isSaving?: boolean;
    scoreSaved?: boolean;
    onRestart?: () => void | Promise<any>;
    backUrl?: string;
    passThreshold?: number;
    isSuccess?: boolean;
    successThreshold?: number;
    isMission?: boolean;
    customMessage?: string;
    customTitle?: string;
    onPlayAgain?: () => void | Promise<any>;
    teamResults?: GameEndTeamResult[];
    reviewItems?: GameEndReviewItem[];
    reviewTitle?: string;
    reviewHint?: string;
};

export function GameEndScreen({
    score = 0,
    onSave = () => {},
    isSaving = false,
    onRestart = () => {},
    backUrl,
    scoreSaved,
    passThreshold,
    isSuccess,
    successThreshold,
    isMission,
    customMessage,
    customTitle,
    onPlayAgain,
    teamResults,
    reviewItems,
    reviewTitle,
    reviewHint,
}: GameEndScreenProps) {
    const cleanReviewItems = (reviewItems || [])
        .map((item) => ({
            kavram: String(item?.kavram || item?.soru || '').trim(),
            aciklama: String(item?.aciklama || '').trim(),
            soru: String(item?.soru || '').trim(),
        }))
        .filter((item) => item.kavram || item.aciklama);
    const uniqueReviewItems = cleanReviewItems.filter(
        (item, idx, arr) =>
            arr.findIndex(
                (other) =>
                    (other.kavram && item.kavram && other.kavram.toLocaleLowerCase('tr-TR') === item.kavram.toLocaleLowerCase('tr-TR')) ||
                    (!other.kavram && !item.kavram && other.aciklama === item.aciklama)
            ) === idx
    );
    const handleRestartAction = onPlayAgain || onRestart;
    const { user, loading: authLoading } = useAuth();
    const { toast } = useToast();
    const router = useRouter();
    const searchParams = useSearchParams();
    const pathname = usePathname();

    const roleMode = getGameRoleMode(user);
    const isStudent = roleMode === 'student';
    const isTeacher = roleMode === 'teacher';
    const isGuest = roleMode === 'guest';

    const mode = searchParams?.get('mode');
    const isEmbedded = searchParams?.get('embedded') === 'true';
    const hasTeamResults = Boolean(teamResults && teamResults.length > 0);
    const isMissionMode = !hasTeamResults && Boolean(isMission ?? (mode === 'mission'));

    const threshold = successThreshold ?? passThreshold ?? 50;
    const isPassed = isSuccess !== undefined ? isSuccess : (score >= threshold);

    const [showConfetti, setShowConfetti] = useState(false);
    const [isAdvancing, setIsAdvancing] = useState(false);

    // --- AKILLI ROTA ÇÖZÜMLEME ---
    const pathParts = pathname ? pathname.split('/').filter(Boolean) : [];
    let detectedGameSlug = '';
    if (pathParts[0] === 'oyunlar' && pathParts[1] && pathParts[1] !== 'oyun') {
        detectedGameSlug = pathParts[1];
    }
    const gameSlug = detectedGameSlug || searchParams?.get('gameSlug') || searchParams?.get('game') || '';

    const fromParam = searchParams?.get('from') || searchParams?.get('source');
    const classIdParam = searchParams?.get('classId');
    const isClassroomSession = Boolean(classIdParam && (isTeacher || isStudent));
    const isStudentPortalEntry = isStudent && fromParam !== 'home';
    const isFromHome = !isClassroomSession && !isMissionMode && !isStudentPortalEntry;
    const resolvedHomeBackUrl = (backUrl && !backUrl.startsWith('/oyunlar')) ? backUrl : '/';
    const cameFromOyunlarPicker = (fromParam === 'oyunlar' || fromParam === 'student') && Boolean(gameSlug);

    const topicSelectionUrl = cameFromOyunlarPicker ? `/oyunlar/${gameSlug}` : resolvedHomeBackUrl;
    const allGamesUrl = '/oyunlar';
    const studentHubUrl = '/student';
    const missionsUrl = buildMissionsReturnUrl(searchParams);
    const missionsRewardUrl = `${missionsUrl}${missionsUrl.includes('?') ? '&' : '?'}claimReward=1`;
    const activeMissionSteps = parseActiveMissionSteps(searchParams);
    const currentMissionIdx = isMissionMode ? getMissionStepIndex(gameSlug, searchParams) : -1;
    const nextMissionStep = isMissionMode ? getNextMissionStep(gameSlug, searchParams) : null;
    const nextMissionGameUrl = nextMissionStep ? buildMissionGameUrl(nextMissionStep.type, searchParams) : null;
    const teacherHubUrl = '/teacher';

    const saveAndNavigate = async (targetUrl: string) => {
        if (isAdvancing || isSaving || authLoading) return;
        setIsAdvancing(true);
        try {
            if (isStudent && isMissionMode && isPassed && !scoreSaved && onSave) {
                const saveRes = await onSave();
                if (saveRes === false) {
                    return;
                }
            }
            if (!isStudent && targetUrl.startsWith('/student')) {
                toast({
                    title: 'Öğrenci Oturumu Gerekli',
                    description: 'Bölüm ödülünü almak ve görev ilerlemesini kaydetmek için öğrenci hesabıyla giriş yapmalısınız.',
                });
                return;
            }
            router.push(targetUrl);
        } finally {
            setIsAdvancing(false);
        }
    };

    const teacherActivitiesUrl = (() => {
        const params = new URLSearchParams();
        const keys = ['classId', 'courseId', 'unitId', 'topicId', 'courseName', 'unitName', 'topicName'];
        keys.forEach((k) => {
            const v = searchParams?.get(k);
            if (v) params.set(k, v);
        });
        const qs = params.toString();
        return qs ? `/teacher/activities?${qs}` : '/teacher/activities';
    })();

    const guestAllGamesUrl = allGamesUrl;

    useEffect(() => {
        if (hasTeamResults) {
            setShowConfetti(true);
        } else if (isMissionMode) {
            if (isPassed) setShowConfetti(true);
        } else if (isTeacher || isGuest) {
            setShowConfetti(true);
        } else if (isPassed && score > 0) {
            setShowConfetti(true);
        }
    }, [hasTeamResults, isTeacher, isGuest, isPassed, isMissionMode, score]);

    // --- Ders Akışı ile Haberleşme ---
    useEffect(() => {
        if (typeof window !== 'undefined' && window.parent) {
            window.parent.postMessage({
                type: 'ACTIVITY_COMPLETED',
                score: isStudent ? score : 0,
                passed: isPassed,
            }, '*');
        }
    }, [score, isPassed, isStudent]);

    // --- Başlık ve Açıklama Metinleri (Rol Odaklı) ---
    let title = customTitle || '';
    let message = customMessage || '';

    if (!title) {
        if (hasTeamResults) {
            title = 'Yarışma Tamamlandı!';
        } else if (isMissionMode) {
            title = isPassed ? 'GÖREV BAŞARILI! 🏆' : 'GÖREV BAŞARISIZ';
        } else if (isTeacher) {
            title = 'Etkinlik Tamamlandı';
        } else if (isGuest) {
            title = 'Oyun Tamamlandı!';
        } else {
            title = isPassed ? 'Tebrikler!' : 'Oyun Tamamlandı';
        }
    }

    if (!message) {
        if (hasTeamResults) {
            message = 'Tüm takımlar veya oyuncular harika bir mücadele sergiledi.';
        } else if (isMissionMode) {
            if (threshold === 1000) {
                message = isPassed
                    ? 'Tebrikler! 1.000 XP barajını aşarak Milyoner görevini başarıyla tamamladın.'
                    : 'Maalesef 1.000 XP barajına ulaşamadın. Görevi tamamlamak için büyük ödüle ulaşmalısın.';
            } else {
                message = isPassed
                    ? `Tebrikler! %${threshold} başarı barajını aşarak görevi tamamladın.`
                    : `Maalesef barajın altında kaldın. Görevi geçmek için en az %${threshold} başarı sağlamalısın.`;
            }
        } else if (isTeacher) {
            message = 'Sınıf etkinliği tamamlandı. İsterseniz aynı konuyu tekrar edebilir veya yeni bir konu seçebilirsiniz.';
        } else if (isGuest) {
            message = 'Alıştırmayı tamamladın. Dilersen tekrar oynayabilir veya başka bir konu seçebilirsin.';
        } else {
            message = isPassed
                ? 'Harika bir iş çıkardın, konu hakkındaki bilgilerin gayet iyi görünüyor.'
                : 'Biraz daha pratik yaparak daha yüksek puanlar alabilirsin.';
        }
    }

    const showSuccessVisual = hasTeamResults || (isMissionMode ? isPassed : (isTeacher || isGuest || isPassed));

    return (
        <div className="min-h-[100dvh] w-full bg-gradient-to-b from-[#eff6ff] via-[#f7faff] to-[#eef2ff] flex items-center justify-center p-3 sm:p-5 md:p-6 pb-10 md:pb-6 relative overflow-x-hidden overflow-y-auto font-sans">
            <Confetti active={showConfetti} config={{ angle: 90, spread: 360, startVelocity: 40, elementCount: 80 }} />

            {/* Genel Tema Dekoratif Pastel Işıkları */}
            <div className="fixed inset-0 pointer-events-none z-0 overflow-hidden">
                <div className={cn(
                    "absolute -top-32 left-1/3 w-[520px] h-[360px] rounded-full blur-[110px]",
                    isMissionMode && !isPassed ? "bg-rose-200/45" : "bg-sky-200/45"
                )} />
                <div className="absolute top-1/3 -right-24 w-[380px] h-[380px] bg-violet-200/35 rounded-full blur-[110px]" />
                <div className="absolute bottom-0 -left-24 w-[360px] h-[320px] bg-emerald-200/30 rounded-full blur-[100px]" />
            </div>

            {/* Ana Kart */}
            <div className="relative z-10 w-full max-w-md animate-in zoom-in-95 slide-in-from-bottom-4 duration-300 my-auto">
                <Card className="w-full bg-white border-2 border-slate-200/90 border-b-[5px] border-b-slate-300/80 shadow-xl shadow-slate-200/60 overflow-hidden rounded-3xl">

                    {/* Üst Rol Rozeti (Öğretmende puan/XP rozeti gösterilmez) */}
                    {(isMissionMode || isGuest || isStudent) && (
                        <div className="flex justify-center pt-5 pb-1">
                            {isMissionMode ? (
                                <span className={cn(
                                    "px-3.5 py-1 rounded-full text-[11px] font-black tracking-wider border flex items-center gap-1.5 shadow-sm",
                                    isPassed
                                        ? "bg-emerald-50 text-emerald-800 border-emerald-200/80"
                                        : "bg-rose-50 text-rose-800 border-rose-200/80"
                                )}>
                                    <ListTodo className="w-3.5 h-3.5" />
                                    {currentMissionIdx >= 0
                                        ? `GÖREV MODU • ADIM ${currentMissionIdx + 1}/${activeMissionSteps.length}`
                                        : 'GÖREV MODU'}
                                </span>
                            ) : isGuest ? (
                                <span className="px-3.5 py-1 rounded-full text-[11px] font-black tracking-wider bg-slate-100 text-slate-600 border border-slate-200 flex items-center gap-1.5">
                                    <Gamepad2 className="w-3.5 h-3.5 text-slate-500" />
                                    SERBEST OYUN
                                </span>
                            ) : (
                                <span className="px-3.5 py-1 rounded-full text-[11px] font-black tracking-wider bg-sky-50 text-sky-700 border border-sky-200/80 flex items-center gap-1.5 shadow-sm">
                                    <Star className="w-3.5 h-3.5 text-sky-500 fill-sky-400" />
                                    ÖĞRENCİ MODU
                                </span>
                            )}
                        </div>
                    )}

                    {/* Durum İkonu ve Başlık */}
                    <div className={cn("flex flex-col items-center text-center px-6 pb-4", (isMissionMode || isGuest || isStudent) ? "pt-3" : "pt-6")}>
                        <div className="relative mb-4 group">
                            <div className={cn(
                                "absolute inset-0 blur-2xl rounded-full opacity-25 transition-colors duration-500",
                                showSuccessVisual ? "bg-emerald-400" : "bg-rose-400"
                            )} />

                            <div className={cn(
                                "relative p-4 rounded-2xl shadow-sm transform transition-transform group-hover:scale-105 duration-300",
                                showSuccessVisual ? "bg-emerald-50 text-emerald-600 border border-emerald-100" : "bg-rose-50 text-rose-600 border border-rose-100"
                            )}>
                                {showSuccessVisual ? (
                                    <Trophy className="h-9 w-9 text-amber-500 drop-shadow-sm" />
                                ) : (
                                    <XOctagon className="h-9 w-9 text-rose-500" />
                                )}
                            </div>

                            {showSuccessVisual && (
                                <div className="absolute -top-2.5 -right-2.5 animate-bounce delay-100">
                                    <PartyPopper className="h-5 w-5 text-amber-500" />
                                </div>
                            )}
                        </div>

                        <h2 className={cn(
                            "font-headline text-2xl font-black tracking-tight mb-1.5",
                            isMissionMode && !isPassed ? "text-rose-600" : "text-slate-900"
                        )}>
                            {title}
                        </h2>
                        <p className="text-slate-500 text-xs sm:text-sm font-medium leading-relaxed max-w-[320px]">
                            {message}
                        </p>
                    </div>

                    {/* TAKIM / DÜELLO SONUÇ TABLOSU (Varsa tüm rollerde yarışma skoru görünür, XP olmadan) */}
                    {hasTeamResults && (
                        <div className="px-6 pb-4 space-y-2">
                            {teamResults!.map((t, idx) => (
                                <div
                                    key={`${t.name}-${idx}`}
                                    className={cn(
                                        "flex items-center justify-between gap-2 px-4 py-3 rounded-2xl border-2 transition-all",
                                        t.isWinner
                                            ? "bg-amber-50/90 border-amber-300 shadow-sm"
                                            : "bg-slate-50 border-slate-200/80"
                                    )}
                                >
                                    <div className="flex items-center gap-2.5 min-w-0">
                                        <div className={cn(
                                            "w-8 h-8 rounded-xl font-black text-xs flex items-center justify-center shrink-0",
                                            t.isWinner ? "bg-amber-400 text-slate-950" : "bg-white border border-slate-200 text-slate-600"
                                        )}>
                                            {t.isWinner ? <Crown className="w-4 h-4" /> : `#${idx + 1}`}
                                        </div>
                                        <div className="min-w-0 text-left">
                                            <div className="font-black text-sm text-slate-900 truncate">{t.name}</div>
                                            {t.subtitle && (
                                                <div className="text-[11px] font-semibold text-slate-500 truncate">{t.subtitle}</div>
                                            )}
                                        </div>
                                    </div>
                                    <span className="font-black text-lg text-slate-900 tabular-nums shrink-0">
                                        {t.score}
                                    </span>
                                </div>
                            ))}
                        </div>
                    )}

                    {/* SKOR KARTI: ÖĞRENCİ BİREYSEL VEYA GÖREV MODUNDA GÖRÜNÜR (Ziyaretçi & Öğretmen serbest modunda YOK) */}
                    {(isStudent || isMissionMode) && !hasTeamResults && (
                        <div className="px-6 pb-4">
                            <div className="bg-slate-50/90 border-2 border-slate-100 rounded-2xl p-4 flex flex-col items-center justify-center relative">
                                <span className="text-[10px] font-bold text-slate-400 uppercase tracking-widest mb-0.5">
                                    TOPLAM PUAN
                                </span>

                                <div className="flex items-center gap-2">
                                    <span className={cn(
                                        "text-5xl font-black tracking-tighter tabular-nums",
                                        isPassed ? "text-slate-900" : "text-slate-700"
                                    )}>
                                        {score}
                                    </span>
                                </div>

                                <div className="mt-2 flex items-center gap-2">
                                    <div className={cn(
                                        "text-xs font-bold px-3 py-0.5 rounded-full border flex items-center gap-1.5",
                                        isPassed
                                            ? "bg-emerald-100/70 text-emerald-700 border-emerald-200"
                                            : "bg-rose-100/70 text-rose-700 border-rose-200"
                                    )}>
                                        {isPassed ? <CheckCircle2 className="w-3.5 h-3.5" /> : <XOctagon className="w-3.5 h-3.5" />}
                                        {isMissionMode ? (isPassed ? "GÖREV BAŞARILI" : "GÖREV BAŞARISIZ") : (isPassed ? "BAŞARILI" : "TEKRAR DENE")}
                                    </div>

                                    {isStudent && score > 0 && (
                                        <div className="text-xs font-black px-2.5 py-0.5 rounded-full bg-sky-100/80 text-sky-700 border border-sky-200 flex items-center gap-1">
                                            <Sparkles className="w-3 h-3 text-sky-500" />
                                            +{score} XP
                                        </div>
                                    )}
                                </div>
                            </div>
                        </div>
                    )}

                    {/* PEKİŞTİRME / KAÇIRILANLAR KARTI */}
                    {uniqueReviewItems.length > 0 && (
                        <div className="px-4 sm:px-6 pb-4">
                            <div className="rounded-2xl border-2 border-amber-200/90 bg-gradient-to-b from-amber-50/90 to-orange-50/60 p-3.5 text-left shadow-inner">
                                <div className="flex items-center justify-between gap-2 mb-2">
                                    <div className="flex items-center gap-2 min-w-0">
                                        <span className="w-7 h-7 rounded-xl bg-amber-400/25 border border-amber-300/80 text-amber-800 flex items-center justify-center shrink-0">
                                            {isPassed ? <BookOpenCheck className="w-4 h-4" /> : <Lightbulb className="w-4 h-4" />}
                                        </span>
                                        <h3 className="font-black text-sm text-amber-950 truncate">
                                            {reviewTitle || (isPassed ? 'Öğrendiklerini Pekiştir' : 'Kaçırdıklarını Tekrar Et')}
                                        </h3>
                                    </div>
                                    <span className="text-[10px] font-black px-2 py-0.5 rounded-full bg-white/80 text-amber-800 border border-amber-200 shrink-0">
                                        {uniqueReviewItems.length} kavram
                                    </span>
                                </div>
                                {reviewHint && (
                                    <p className="text-[11px] font-semibold text-amber-900/75 leading-snug mb-2">
                                        {reviewHint}
                                    </p>
                                )}
                                <ul className="space-y-2 max-h-56 overflow-y-auto pr-1">
                                    {uniqueReviewItems.map((item, idx) => (
                                        <li
                                            key={`${item.kavram || item.aciklama}-${idx}`}
                                            className="rounded-xl bg-white/85 border border-amber-200/70 px-3 py-2 shadow-xs"
                                        >
                                            {item.kavram && (
                                                <div className="font-black text-xs sm:text-sm text-slate-900 leading-tight break-words">
                                                    {item.kavram}
                                                </div>
                                            )}
                                            {item.aciklama && (
                                                <p className="text-[11px] sm:text-xs font-medium text-slate-600 leading-snug mt-0.5 break-words">
                                                    {item.aciklama}
                                                </p>
                                            )}
                                        </li>
                                    ))}
                                </ul>
                            </div>
                        </div>
                    )}

                    {/* 1. DURUM: ZİYARETÇİ / MİSAFİR (SADECE OYNAR — Puan/XP/Kayıt CTA yok) */}
                    {!isMissionMode && isGuest && (
                        <div className="p-6 pt-3 space-y-2.5 bg-slate-50/60 border-t border-slate-100">
                            <Button
                                onClick={handleRestartAction}
                                className="w-full h-11 text-sm font-black rounded-2xl bg-gradient-to-r from-sky-500 to-indigo-600 hover:from-sky-600 hover:to-indigo-700 text-white border-2 border-sky-600 border-b-[4px] border-b-blue-800 shadow-sm transition-all cursor-pointer"
                            >
                                <Repeat className="mr-2 h-4 w-4" />
                                Tekrar Oyna
                            </Button>

                            {isEmbedded ? (
                                <p className="text-center text-[11px] font-semibold text-slate-500 leading-snug">
                                    {isPassed
                                        ? "Etkinlik tamamlandı. Ders akışında alttaki 'Sonraki Adım' butonuyla devam edebilirsin."
                                        : "Etkinliği tamamlamak için tekrar dene."}
                                </p>
                            ) : cameFromOyunlarPicker ? (
                                <>
                                    <div className="grid grid-cols-2 gap-2">
                                        <Button
                                            onClick={() => router.push(topicSelectionUrl)}
                                            variant="outline"
                                            className="h-10 bg-white hover:bg-slate-50 text-slate-700 font-bold rounded-2xl border-2 border-slate-200 border-b-[3px] border-b-slate-300 text-xs flex items-center justify-center gap-1.5 cursor-pointer"
                                        >
                                            <Layers className="h-3.5 w-3.5 text-slate-500" />
                                            Konu Değiştir
                                        </Button>

                                        <Button
                                            onClick={() => router.push(guestAllGamesUrl)}
                                            variant="outline"
                                            className="h-10 bg-white hover:bg-slate-50 text-slate-700 font-bold rounded-2xl border-2 border-slate-200 border-b-[3px] border-b-slate-300 text-xs flex items-center justify-center gap-1.5 cursor-pointer"
                                        >
                                            <Gamepad2 className="h-3.5 w-3.5 text-slate-500" />
                                            Tüm Oyunlar
                                        </Button>
                                    </div>

                                    <Button
                                        onClick={() => router.push('/')}
                                        variant="ghost"
                                        className="w-full h-8 text-slate-400 hover:text-slate-700 text-xs font-semibold rounded-xl flex items-center justify-center gap-1 cursor-pointer"
                                    >
                                        <Home className="h-3 w-3" />
                                        Ana Sayfaya Dön
                                    </Button>
                                </>
                            ) : (
                                <div className="grid grid-cols-2 gap-2">
                                    <Button
                                        onClick={() => router.push(guestAllGamesUrl)}
                                        variant="outline"
                                        className="h-10 bg-white hover:bg-slate-50 text-slate-700 font-bold rounded-2xl border-2 border-slate-200 border-b-[3px] border-b-slate-300 text-xs flex items-center justify-center gap-1.5 cursor-pointer"
                                    >
                                        <Gamepad2 className="h-3.5 w-3.5 text-slate-500" />
                                        Tüm Oyunlar
                                    </Button>

                                    <Button
                                        onClick={() => router.push(resolvedHomeBackUrl)}
                                        variant="outline"
                                        className="h-10 bg-white hover:bg-slate-50 text-slate-700 font-bold rounded-2xl border-2 border-slate-200 border-b-[3px] border-b-slate-300 text-xs flex items-center justify-center gap-1.5 cursor-pointer"
                                    >
                                        <Home className="h-3.5 w-3.5 text-slate-500" />
                                        Ana Sayfaya Dön
                                    </Button>
                                </div>
                            )}
                        </div>
                    )}

                    {/* 2. DURUM: GÖREV MODU */}
                    {isMissionMode && (
                        <div className="p-6 pt-3 space-y-2.5 bg-slate-50/60 border-t border-slate-100">
                            {!isPassed && (
                                <>
                                    <Button
                                        onClick={handleRestartAction}
                                        className="w-full h-12 text-base font-black rounded-2xl bg-amber-500 hover:bg-amber-600 text-slate-950 border-2 border-amber-600 border-b-[4px] border-b-amber-800 shadow-sm transition-all cursor-pointer"
                                    >
                                        <Repeat className="mr-2 h-4 w-4" />
                                        Görevi Tekrar Dene
                                    </Button>

                                    {isStudent && score > 0 && (
                                        <Button
                                            onClick={onSave}
                                            disabled={isSaving || scoreSaved}
                                            variant="outline"
                                            className={cn(
                                                "w-full h-10 text-xs font-bold rounded-2xl border-2 transition-all cursor-pointer",
                                                scoreSaved
                                                    ? "bg-slate-100 text-slate-400 border-slate-200 cursor-default"
                                                    : "bg-white hover:bg-slate-50 text-slate-700 border-slate-200 border-b-[3px] border-b-slate-300"
                                            )}
                                        >
                                            {isSaving ? (
                                                <>
                                                    <Loader2 className="mr-1.5 h-3.5 w-3.5 animate-spin" />
                                                    Kaydediliyor...
                                                </>
                                            ) : scoreSaved ? (
                                                <>
                                                    <CheckCircle2 className="mr-1.5 h-3.5 w-3.5 text-emerald-500" />
                                                    Puan Kaydedildi (Görev Tamamlanmadı)
                                                </>
                                            ) : (
                                                <>
                                                    <Save className="mr-1.5 h-3.5 w-3.5 text-slate-500" />
                                                    Puanı Kaydet (Görev Tamamlanmadı)
                                                </>
                                            )}
                                        </Button>
                                    )}

                                    <div className="grid grid-cols-2 gap-2 pt-1">
                                        <Button
                                            onClick={() => saveAndNavigate(missionsUrl)}
                                            variant="outline"
                                            className="h-10 bg-white hover:bg-slate-50 text-slate-700 font-bold rounded-2xl border-2 border-slate-200 border-b-[3px] border-b-slate-300 text-xs flex items-center justify-center gap-1.5 cursor-pointer"
                                        >
                                            <ListTodo className="h-3.5 w-3.5 text-slate-500" />
                                            Görevlerime Dön
                                        </Button>
                                        <Button
                                            onClick={() => router.push(isStudent ? studentHubUrl : allGamesUrl)}
                                            variant="outline"
                                            className="h-10 bg-white hover:bg-slate-50 text-slate-700 font-bold rounded-2xl border-2 border-slate-200 border-b-[3px] border-b-slate-300 text-xs flex items-center justify-center gap-1.5 cursor-pointer"
                                        >
                                            {isStudent ? <LayoutDashboard className="h-3.5 w-3.5 text-slate-500" /> : <Gamepad2 className="h-3.5 w-3.5 text-slate-500" />}
                                            {isStudent ? 'Öğrenci Paneli' : 'Tüm Oyunlar'}
                                        </Button>
                                    </div>
                                </>
                            )}

                            {isPassed && (
                                <>
                                    {isStudent && (
                                        scoreSaved ? (
                                            <div className="w-full h-11 rounded-2xl bg-emerald-50 border-2 border-emerald-200 text-emerald-700 font-bold text-xs sm:text-sm flex items-center justify-center gap-2 shadow-sm">
                                                <CheckCircle2 className="h-4 w-4 text-emerald-600" />
                                                Görev Puanı Başarıyla Kaydedildi! 🎉
                                            </div>
                                        ) : (
                                            <Button
                                                onClick={onSave}
                                                disabled={isSaving || isAdvancing}
                                                variant="outline"
                                                className="w-full h-10 text-xs sm:text-sm font-extrabold rounded-2xl bg-emerald-50 hover:bg-emerald-100 text-emerald-800 border-2 border-emerald-300 border-b-[3px] border-b-emerald-400 transition-all cursor-pointer"
                                            >
                                                {isSaving ? (
                                                    <>
                                                        <Loader2 className="mr-2 h-4 w-4 animate-spin" />
                                                        Kaydediliyor...
                                                    </>
                                                ) : (
                                                    <>
                                                        <Save className="mr-2 h-4 w-4 text-emerald-600" />
                                                        Sadece Puanı Kaydet (+{score} XP)
                                                    </>
                                                )}
                                            </Button>
                                        )
                                    )}

                                    {nextMissionStep && nextMissionGameUrl ? (
                                        <Button
                                            onClick={() => saveAndNavigate(nextMissionGameUrl)}
                                            disabled={isSaving || isAdvancing}
                                            className="w-full h-12 text-sm sm:text-base font-black rounded-2xl bg-gradient-to-r from-violet-600 via-purple-600 to-indigo-600 hover:brightness-105 text-white border-2 border-purple-700 border-b-[4px] border-b-purple-950 shadow-md transition-all flex items-center justify-center gap-2 cursor-pointer"
                                        >
                                            {isAdvancing || isSaving ? (
                                                <>
                                                    <Loader2 className="h-4 w-4 animate-spin" />
                                                    <span>{isStudent ? 'Kaydediliyor & Geçiliyor...' : 'Geçiliyor...'}</span>
                                                </>
                                            ) : (
                                                <>
                                                    <span>Sonraki Adıma Geç: {nextMissionStep.label}</span>
                                                    <ArrowRight className="h-4 w-4 shrink-0" />
                                                </>
                                            )}
                                        </Button>
                                    ) : (
                                        <Button
                                            onClick={() => saveAndNavigate(missionsRewardUrl)}
                                            disabled={isSaving || isAdvancing}
                                            className="w-full h-12 text-sm sm:text-base font-black rounded-2xl bg-gradient-to-r from-amber-400 to-orange-500 hover:brightness-105 text-white border-2 border-orange-600 border-b-[4px] border-b-orange-800 shadow-md transition-all flex items-center justify-center gap-2 cursor-pointer"
                                        >
                                            {isAdvancing || isSaving ? (
                                                <>
                                                    <Loader2 className="h-4 w-4 animate-spin" />
                                                    <span>{isStudent ? 'Kaydediliyor...' : 'Yönlendiriliyor...'}</span>
                                                </>
                                            ) : (
                                                <>
                                                    <Gift className="h-4 w-4 shrink-0" />
                                                    <span>Tüm Adımlar Bitti! Ödülü Al</span>
                                                    <ArrowRight className="h-4 w-4 shrink-0" />
                                                </>
                                            )}
                                        </Button>
                                    )}

                                    <Button
                                        onClick={() => saveAndNavigate(missionsUrl)}
                                        disabled={isSaving || isAdvancing}
                                        className="w-full h-10 text-xs sm:text-sm font-extrabold rounded-2xl bg-gradient-to-r from-sky-500 to-indigo-600 hover:from-sky-600 hover:to-indigo-700 text-white border-2 border-sky-600 border-b-[3px] border-b-blue-800 shadow-sm transition-all flex items-center justify-center gap-2 cursor-pointer"
                                    >
                                        <ListTodo className="h-4 w-4" />
                                        Görev Yolculuğuna Dön
                                    </Button>

                                    <div className="grid grid-cols-2 gap-2">
                                        <Button
                                            onClick={handleRestartAction}
                                            disabled={isAdvancing}
                                            variant="outline"
                                            className="h-10 bg-white hover:bg-slate-50 text-slate-700 font-bold rounded-2xl border-2 border-slate-200 border-b-[3px] border-b-slate-300 text-xs flex items-center justify-center gap-1.5 cursor-pointer"
                                        >
                                            <Repeat className="h-3.5 w-3.5 text-slate-500" />
                                            Tekrar Oyna
                                        </Button>
                                        <Button
                                            onClick={() => router.push(isStudent ? studentHubUrl : allGamesUrl)}
                                            disabled={isAdvancing}
                                            variant="outline"
                                            className="h-10 bg-white hover:bg-slate-50 text-slate-700 font-bold rounded-2xl border-2 border-slate-200 border-b-[3px] border-b-slate-300 text-xs flex items-center justify-center gap-1.5 cursor-pointer"
                                        >
                                            {isStudent ? <LayoutDashboard className="h-3.5 w-3.5 text-slate-500" /> : <Gamepad2 className="h-3.5 w-3.5 text-slate-500" />}
                                            {isStudent ? 'Öğrenci Paneli' : 'Tüm Oyunlar'}
                                        </Button>
                                    </div>
                                </>
                            )}
                        </div>
                    )}

                    {/* 3. DURUM: ÖĞRENCİ NORMAL MOD (PUAN ALIR VE KAYDEDER) */}
                    {isStudent && !isMissionMode && (
                        <div className="p-6 pt-3 space-y-2.5 bg-slate-50/60 border-t border-slate-100">
                            {!hasTeamResults && !isEmbedded && (
                                scoreSaved ? (
                                    <div className="w-full h-11 rounded-2xl bg-emerald-50 border-2 border-emerald-200 text-emerald-700 font-bold text-xs sm:text-sm flex items-center justify-center gap-2 shadow-sm animate-in fade-in">
                                        <CheckCircle2 className="h-4 w-4 text-emerald-600" />
                                        Puanın Profiline Kaydedildi! (+{score} XP)
                                    </div>
                                ) : score > 0 ? (
                                    <Button
                                        onClick={onSave}
                                        disabled={isSaving}
                                        className="w-full h-12 text-base font-black rounded-2xl bg-gradient-to-r from-sky-500 to-indigo-600 hover:from-sky-600 hover:to-indigo-700 text-white border-2 border-sky-600 border-b-[4px] border-b-blue-800 shadow-sm transition-all flex items-center justify-center gap-2 cursor-pointer"
                                    >
                                        {isSaving ? (
                                            <>
                                                <Loader2 className="mr-2 h-4 w-4 animate-spin" />
                                                Kaydediliyor...
                                            </>
                                        ) : (
                                            <>
                                                <Save className="mr-2 h-4 w-4" />
                                                Puanı Profilime Kaydet (+{score} XP)
                                            </>
                                        )}
                                    </Button>
                                ) : null
                            )}

                            {isEmbedded ? (
                                <>
                                    <p className="text-center text-[11px] font-semibold text-slate-500 leading-snug">
                                        {isPassed
                                            ? "Etkinlik tamamlandı. Puanın ders akışına eklendi; toplam XP'n konuyu bitirince profiline kaydedilir. Alttaki 'Sonraki Adım' ile devam edebilirsin."
                                            : "Etkinliği tamamlamak için tekrar dene."}
                                    </p>
                                    <Button
                                        onClick={handleRestartAction}
                                        variant="outline"
                                        className="w-full h-11 bg-white border-2 border-slate-200 border-b-[3px] border-b-slate-300 text-slate-700 hover:bg-slate-50 font-bold rounded-2xl text-xs sm:text-sm flex items-center justify-center gap-1.5 cursor-pointer"
                                    >
                                        <Repeat className="h-3.5 w-3.5 text-slate-500" />
                                        Tekrar Oyna
                                    </Button>
                                </>
                            ) : (
                                <>
                            <div className={cn("grid gap-2", (isFromHome && !cameFromOyunlarPicker) ? "grid-cols-1" : "grid-cols-2")}>
                                <Button
                                    onClick={handleRestartAction}
                                    variant="outline"
                                    className="h-11 bg-white border-2 border-slate-200 border-b-[3px] border-b-slate-300 text-slate-700 hover:bg-slate-50 font-bold rounded-2xl text-xs sm:text-sm flex items-center justify-center gap-1.5 cursor-pointer"
                                >
                                    <Repeat className="h-3.5 w-3.5 text-slate-500" />
                                    Tekrar Oyna
                                </Button>

                                {!(isFromHome && !cameFromOyunlarPicker) && (
                                    <Button
                                        onClick={() => router.push(gameSlug ? `/oyunlar/${gameSlug}` : studentHubUrl)}
                                        variant="outline"
                                        className="h-11 bg-white border-2 border-slate-200 border-b-[3px] border-b-slate-300 text-slate-700 hover:bg-slate-50 font-bold rounded-2xl text-xs sm:text-sm flex items-center justify-center gap-1.5 cursor-pointer"
                                    >
                                        <Layers className="h-3.5 w-3.5 text-slate-500" />
                                        Konu Değiştir
                                    </Button>
                                )}
                            </div>

                            <div className="grid grid-cols-2 gap-2">
                                <Button
                                    onClick={() => router.push(studentHubUrl)}
                                    className="h-10 bg-slate-800 hover:bg-slate-900 text-white font-bold rounded-2xl text-xs flex items-center justify-center gap-1.5 shadow-sm cursor-pointer"
                                >
                                    <LayoutDashboard className="h-3.5 w-3.5" />
                                    Öğrenci Paneli
                                </Button>

                                <Button
                                    onClick={() => router.push(allGamesUrl)}
                                    variant="outline"
                                    className="h-10 bg-white border-2 border-slate-200 text-slate-600 hover:bg-slate-50 font-bold rounded-2xl text-xs flex items-center justify-center gap-1.5 cursor-pointer"
                                >
                                    <Gamepad2 className="h-3.5 w-3.5 text-slate-400" />
                                    Tüm Oyunlar
                                </Button>
                            </div>
                                </>
                            )}
                        </div>
                    )}

                    {/* 4. DURUM: ÖĞRETMEN MODU (PUAN / XP / KAYIT YOK) */}
                    {!isMissionMode && isTeacher && (
                        <div className="p-6 pt-3 space-y-2.5 bg-slate-50/60 border-t border-slate-100">
                            {isEmbedded ? (
                                <>
                                    <p className="text-center text-[11px] font-semibold text-slate-500 leading-snug">
                                        Etkinlik tamamlandı. Ders akışında üstteki "Sonraki Adım" butonuyla devam edebilirsin.
                                    </p>
                                    <Button
                                        onClick={handleRestartAction}
                                        className="w-full h-11 bg-gradient-to-r from-sky-500 to-indigo-600 hover:from-sky-600 hover:to-indigo-700 text-white font-black rounded-2xl border-2 border-sky-600 border-b-[4px] border-b-blue-800 text-xs sm:text-sm flex items-center justify-center gap-1.5 cursor-pointer"
                                    >
                                        <Repeat className="h-3.5 w-3.5" />
                                        Tekrar Oyna
                                    </Button>
                                </>
                            ) : (
                                <>
                            <div className="grid grid-cols-2 gap-2">
                                <Button
                                    onClick={handleRestartAction}
                                    className="h-11 bg-gradient-to-r from-sky-500 to-indigo-600 hover:from-sky-600 hover:to-indigo-700 text-white font-black rounded-2xl border-2 border-sky-600 border-b-[4px] border-b-blue-800 text-xs sm:text-sm flex items-center justify-center gap-1.5 cursor-pointer"
                                >
                                    <Repeat className="h-3.5 w-3.5" />
                                    Tekrar Oyna
                                </Button>

                                <Button
                                    onClick={() => router.push(teacherActivitiesUrl)}
                                    variant="outline"
                                    className="h-11 bg-white border-2 border-slate-200 border-b-[3px] border-b-slate-300 text-slate-700 hover:bg-slate-50 font-bold rounded-2xl text-xs sm:text-sm flex items-center justify-center gap-1.5 cursor-pointer"
                                    title="Din Dersi Atölyesi"
                                >
                                    <Layers className="h-3.5 w-3.5 text-sky-600" />
                                    Din Dersi Atölyesi
                                </Button>
                            </div>

                            <div className="grid grid-cols-2 gap-2">
                                <Button
                                    onClick={() => router.push(teacherHubUrl)}
                                    className="h-10 bg-slate-800 hover:bg-slate-900 text-white font-bold rounded-2xl text-xs flex items-center justify-center gap-1.5 shadow-sm cursor-pointer"
                                >
                                    <LayoutDashboard className="h-3.5 w-3.5" />
                                    Öğretmen Paneli
                                </Button>

                                <Button
                                    onClick={() => router.push('/')}
                                    variant="outline"
                                    className="h-10 bg-white border-2 border-slate-200 text-slate-700 hover:bg-slate-50 font-bold rounded-2xl text-xs flex items-center justify-center gap-1.5 shadow-sm cursor-pointer"
                                >
                                    <Home className="h-3.5 w-3.5 text-slate-500" />
                                    Ana Sayfaya Dön
                                </Button>
                            </div>
                                </>
                            )}
                        </div>
                    )}
                </Card>
            </div>
        </div>
    );
}
