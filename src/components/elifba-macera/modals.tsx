'use client';

import React, { useState, useEffect } from 'react';
import {
    ADVENTURE_STAGES,
    TOTAL_ADVENTURE_STAGES,
    AVATAR_CHOICES,
    AdventureStage,
    AdventurePlayerData,
    getPlayerRank
} from '@/lib/elifba-adventure-data';
import {
    X,
    BookOpen,
    Gamepad2,
    Trophy,
    CheckCircle2,
    Lock,
    Unlock,
    Printer,
    RotateCcw,
    Volume2,
    VolumeX,
    Star,
    ShieldCheck,
    Sliders,
    Search
} from 'lucide-react';
import { cn } from '@/lib/utils';

// ─────────────────────────────────────────────────────────────────────────────
// 1. AŞAMA BAŞLATICI MODAL (DİYANET ADIMI + MİNİ TURLAR + 4 FAZ)
// ─────────────────────────────────────────────────────────────────────────────

export function StageLauncherModal({
    stage,
    playerData,
    onClose,
    onLaunchPhase
}: {
    stage: AdventureStage | null;
    playerData: AdventurePlayerData;
    onClose: () => void;
    onLaunchPhase: (
        stageId: number,
        phase: 'learn' | 'reinforce' | 'exam' | 'wordpage',
        roundIndex?: number
    ) => void;
}) {
    if (!stage) return null;

    const progress = playerData.stageMastered[stage.id] || {
        learnDone: false,
        reinforceDone: false,
        examPassed: false,
        bestAccuracy: 0,
        completedRounds: []
    };
    const completedRounds = progress.completedRounds || [];
    const totalRounds = Math.max(1, stage.miniRounds.length);
    const allRoundsCompleted = progress.reinforceDone || completedRounds.length >= totalRounds;
    const nextPendingRound =
        stage.miniRounds.find(mr => !completedRounds.includes(mr.roundIndex))?.roundIndex || 1;
    const maxUnlockedRound = Math.min(
        totalRounds,
        Math.max(1, (completedRounds.length > 0 ? Math.max(...completedRounds) : 0) + 1)
    );

    const stars = playerData.stageStars[stage.id] || 0;
    const isFree = playerData.teacherFreeMode;

    // Akış: Keşfet -> Pekiştirme -> Ustalık Sınavı -> Sayfada Bul (asıl adım geçişi)
    const examDone = Boolean(progress.masteryExamPassed || progress.examPassed);
    const wordPageDone = Boolean(progress.examPassed);
    const canStartExam = isFree || progress.reinforceDone || allRoundsCompleted;
    const canStartWordPage = isFree || examDone;
    const recommendedPhase: 'learn' | 'reinforce' | 'exam' | 'wordpage' = wordPageDone
        ? 'wordpage'
        : examDone
        ? 'wordpage'
        : canStartExam
        ? 'exam'
        : progress.learnDone
        ? 'reinforce'
        : 'learn';

    const difficultyMeta = {
        kolay: { label: 'Kolay Başlangıç', cls: 'bg-emerald-100 text-emerald-800 border-emerald-300' },
        orta: { label: 'Orta Seviye', cls: 'bg-sky-100 text-sky-800 border-sky-300' },
        ileri: { label: 'İleri Düzey', cls: 'bg-amber-100 text-amber-800 border-amber-300' },
        ustalik: { label: 'Ustalık Kapısı', cls: 'bg-purple-100 text-purple-800 border-purple-300' }
    }[stage.difficulty];

    return (
        <div className="fixed inset-0 z-[70] bg-slate-900/70 backdrop-blur-sm flex items-center justify-center p-3 sm:p-4 pt-[max(0.75rem,env(safe-area-inset-top))] pb-[max(0.75rem,env(safe-area-inset-bottom))]">
            <div className="bg-white rounded-[1.75rem] sm:rounded-[2rem] border-[3px] sm:border-4 border-sky-200 shadow-2xl p-4 sm:p-7 max-w-lg w-full relative max-h-[90dvh] overflow-y-auto overscroll-contain em-pop-in">
                <button
                    type="button"
                    onClick={onClose}
                    aria-label="Kapat"
                    className="absolute top-3 right-3 sm:top-4 sm:right-4 w-9 h-9 rounded-full bg-slate-100 hover:bg-rose-100 text-slate-500 hover:text-rose-600 flex items-center justify-center cursor-pointer active:scale-95 z-10"
                >
                    <X className="w-5 h-5" />
                </button>

                {/* Üst Rozet ve Başlık */}
                <div className="text-center mb-4 sm:mb-5 px-2">
                    <div className="w-14 h-14 sm:w-16 sm:h-16 mx-auto rounded-2xl sm:rounded-3xl bg-gradient-to-br from-sky-400 to-indigo-600 text-white flex items-center justify-center text-2xl sm:text-3xl shadow-lg shadow-sky-200 mb-2.5 sm:mb-3">
                        {stage.badgeIcon}
                    </div>
                    <div className="flex items-center justify-center gap-1.5 sm:gap-2 mb-1.5 flex-wrap">
                        <span className="px-2.5 py-0.5 rounded-full bg-slate-100 text-slate-700 text-[11px] sm:text-xs font-black">
                            Diyanet Adım {stage.id} / {TOTAL_ADVENTURE_STAGES}
                        </span>
                        <span className={cn('px-2.5 py-0.5 rounded-full border text-[11px] sm:text-xs font-black', difficultyMeta.cls)}>
                            {difficultyMeta.label}
                        </span>
                    </div>
                    <h2 className="text-lg sm:text-2xl font-black text-slate-900 leading-tight">{stage.title}</h2>
                    <p className="text-[11px] sm:text-sm font-bold text-slate-500 mt-1 leading-snug">{stage.desc}</p>
                    {stars > 0 && (
                        <div className="mt-2 inline-flex items-center gap-1 px-3 py-1 rounded-full bg-amber-50 border border-amber-200 text-[11px] sm:text-xs font-black text-amber-800">
                            <span>Kazanılan: {'⭐'.repeat(stars)}{'☆'.repeat(3 - stars)}</span>
                            {progress.bestAccuracy > 0 && <span>• En İyi: %{progress.bestAccuracy}</span>}
                        </div>
                    )}
                </div>

                <div className="mb-3 sm:mb-4 rounded-2xl bg-amber-50 border-2 border-amber-200 px-3 py-2.5 text-[10px] sm:text-xs font-extrabold text-amber-950 leading-snug text-center">
                    🏆 Önce <strong>Ustalık Sınavı</strong>&apos;nı geç, sonra son aşama{' '}
                    <strong>Sayfada Bul</strong>&apos;da bu adımdaki tüm kelimeleri tek sayfada her birini en az{' '}
                    <strong>3 kez</strong> bulup adımı tamamla. Kelimeler sürekli yer değiştirir!
                </div>

                {/* Çok Turlu Adım İse Mini Turlar Grid'i */}
                {totalRounds > 1 && (
                    <div className="mb-3 sm:mb-4 p-2.5 sm:p-3 rounded-2xl bg-sky-50/70 border-2 border-sky-200/80">
                        <div className="flex items-center justify-between gap-2 text-[10px] sm:text-xs font-black text-sky-900 mb-2">
                            <span className="truncate">🎯 Mini Turlar ({stage.items.length} Örnek / {totalRounds} Tur)</span>
                            <span className="text-emerald-700 shrink-0">
                                {completedRounds.length}/{totalRounds} Tamamlandı
                            </span>
                        </div>
                        <div className="grid grid-cols-2 sm:grid-cols-3 gap-1.5">
                            {stage.miniRounds.map(mr => {
                                const isDone = completedRounds.includes(mr.roundIndex);
                                const isUnlocked = isFree || isDone || mr.roundIndex <= maxUnlockedRound;
                                return (
                                    <button
                                        key={mr.roundIndex}
                                        type="button"
                                        disabled={!isUnlocked}
                                        onClick={() => onLaunchPhase(stage.id, 'learn', mr.roundIndex)}
                                        className={cn(
                                            'p-2 rounded-xl border text-left transition-all text-[10px] sm:text-[11px] font-bold flex items-center justify-between gap-1 active:scale-[0.98]',
                                            isDone
                                                ? 'bg-emerald-50 border-emerald-300 text-emerald-900 hover:bg-emerald-100 cursor-pointer'
                                                : isUnlocked
                                                ? 'bg-white border-sky-300 text-sky-900 hover:border-sky-500 cursor-pointer shadow-sm'
                                                : 'bg-slate-100 border-slate-200 text-slate-400 cursor-not-allowed opacity-75'
                                        )}
                                    >
                                        <span className="truncate">{mr.title}</span>
                                        <span>{isDone ? '✅' : isUnlocked ? '▶️' : '🔒'}</span>
                                    </button>
                                );
                            })}
                        </div>
                    </div>
                )}

                {/* 4 Fazlı Pedagojik Yol */}
                <div className="space-y-2 sm:space-y-2.5 mb-4 sm:mb-5">
                    {/* Faz 1 */}
                    <button
                        type="button"
                        onClick={() => onLaunchPhase(stage.id, 'learn', nextPendingRound)}
                        className={cn(
                            'w-full p-2.5 sm:p-3.5 rounded-2xl border-2 flex items-center gap-2.5 sm:gap-3.5 text-left transition-all cursor-pointer active:scale-[0.99]',
                            allRoundsCompleted || progress.learnDone
                                ? 'bg-emerald-50/70 border-emerald-300 hover:bg-emerald-50'
                                : 'bg-sky-50/80 border-sky-300 hover:border-sky-500 shadow-sm border-b-4'
                        )}
                    >
                        <div
                            className={cn(
                                'w-10 h-10 sm:w-11 sm:h-11 rounded-xl flex items-center justify-center shrink-0 font-black text-lg',
                                allRoundsCompleted || progress.learnDone
                                    ? 'bg-emerald-500 text-white'
                                    : 'bg-sky-500 text-white'
                            )}
                        >
                            {allRoundsCompleted || progress.learnDone ? (
                                <CheckCircle2 className="w-5 h-5 sm:w-6 sm:h-6" />
                            ) : (
                                <BookOpen className="w-5 h-5" />
                            )}
                        </div>
                        <div className="flex-1 min-w-0">
                            <div className="font-black text-xs sm:text-sm text-slate-900 leading-snug">
                                1. Keşfet &amp; Bol Tekrar ({stage.items.length} Örnek)
                            </div>
                            <div className="text-[10px] sm:text-xs font-bold text-slate-500 leading-snug mt-0.5">
                                {totalRounds > 1
                                    ? `5'li mini turlarla dinle, her birini ${stage.requiredRepeats} kez tekrar et`
                                    : `Her öğeyi dinle ve ${stage.requiredRepeats} kez sesli tekrar et`}
                            </div>
                        </div>
                        <span className="text-[10px] sm:text-xs font-black px-2 sm:px-2.5 py-1 rounded-xl bg-white border border-slate-200 text-sky-700 shrink-0">
                            {totalRounds > 1 && !allRoundsCompleted ? `Tur ${nextPendingRound}` : 'Aç'}
                        </span>
                    </button>

                    {/* Faz 2 */}
                    <button
                        type="button"
                        disabled={!allRoundsCompleted && !progress.learnDone && !isFree}
                        onClick={() => onLaunchPhase(stage.id, 'reinforce', nextPendingRound)}
                        className={cn(
                            'w-full p-2.5 sm:p-3.5 rounded-2xl border-2 flex items-center gap-2.5 sm:gap-3.5 text-left transition-all active:scale-[0.99]',
                            allRoundsCompleted || progress.learnDone || isFree
                                ? allRoundsCompleted
                                    ? 'bg-emerald-50/70 border-emerald-300 hover:bg-emerald-50 cursor-pointer'
                                    : 'bg-teal-50/80 border-teal-300 hover:border-teal-500 shadow-sm border-b-4 cursor-pointer'
                                : 'bg-slate-50 border-slate-200 opacity-60 cursor-not-allowed'
                        )}
                    >
                        <div
                            className={cn(
                                'w-10 h-10 sm:w-11 sm:h-11 rounded-xl flex items-center justify-center shrink-0 font-black',
                                allRoundsCompleted
                                    ? 'bg-emerald-500 text-white'
                                    : progress.learnDone || isFree
                                    ? 'bg-teal-500 text-white'
                                    : 'bg-slate-200 text-slate-500'
                            )}
                        >
                            {allRoundsCompleted ? (
                                <CheckCircle2 className="w-5 h-5 sm:w-6 sm:h-6" />
                            ) : progress.learnDone || isFree ? (
                                <Gamepad2 className="w-5 h-5" />
                            ) : (
                                <Lock className="w-5 h-5" />
                            )}
                        </div>
                        <div className="flex-1 min-w-0">
                            <div className="font-black text-xs sm:text-sm text-slate-900 leading-snug">
                                2. Pekiştirme Mini Oyunları
                            </div>
                            <div className="text-[10px] sm:text-xs font-bold text-slate-500 leading-snug mt-0.5">
                                Eşleştirme, Doğru/Yanlış ve Sesli Av oyunlarıyla kalıcı öğren
                            </div>
                        </div>
                        {(allRoundsCompleted || progress.learnDone || isFree) && (
                            <span className="text-[10px] sm:text-xs font-black px-2 sm:px-2.5 py-1 rounded-xl bg-white border border-slate-200 text-teal-700 shrink-0">
                                {allRoundsCompleted ? 'Tekrar Oyna' : 'Başla'}
                            </span>
                        )}
                    </button>

                    {/* Faz 3: Ustalık Sınavı */}
                    <button
                        type="button"
                        disabled={!canStartExam}
                        onClick={() => onLaunchPhase(stage.id, 'exam')}
                        className={cn(
                            'w-full p-2.5 sm:p-3.5 rounded-2xl border-2 flex items-center gap-2.5 sm:gap-3.5 text-left transition-all active:scale-[0.99]',
                            examDone
                                ? 'bg-amber-50/70 border-amber-300 hover:bg-amber-50 cursor-pointer'
                                : canStartExam
                                ? 'bg-orange-50/80 border-orange-300 hover:border-orange-500 shadow-sm border-b-4 cursor-pointer'
                                : 'bg-slate-50 border-slate-200 opacity-60 cursor-not-allowed'
                        )}
                    >
                        <div
                            className={cn(
                                'w-10 h-10 sm:w-11 sm:h-11 rounded-xl flex items-center justify-center shrink-0 font-black',
                                examDone
                                    ? 'bg-emerald-500 text-white'
                                    : canStartExam
                                    ? 'bg-orange-500 text-white'
                                    : 'bg-slate-200 text-slate-500'
                            )}
                        >
                            {examDone ? (
                                <CheckCircle2 className="w-5 h-5 sm:w-6 sm:h-6" />
                            ) : canStartExam ? (
                                <Trophy className="w-5 h-5" />
                            ) : (
                                <Lock className="w-5 h-5" />
                            )}
                        </div>
                        <div className="flex-1 min-w-0">
                            <div className="font-black text-xs sm:text-sm text-slate-900 leading-snug">
                                3. Ustalık Sınavı
                            </div>
                            <div className="text-[10px] sm:text-xs font-bold text-slate-500 leading-snug mt-0.5">
                                Çok formatlı sınav • en az %{stage.passingScorePercent} başarı • 3 kalp
                            </div>
                        </div>
                        {canStartExam && (
                            <span className="text-[10px] sm:text-xs font-black px-2 sm:px-2.5 py-1 rounded-xl bg-white border border-slate-200 text-orange-700 shrink-0">
                                {examDone ? 'Tekrar Çöz' : 'Başla'}
                            </span>
                        )}
                    </button>

                    {/* Faz 4: Sayfada Bul (Asıl Adım Geçiş Kuralı) */}
                    <button
                        type="button"
                        disabled={!canStartWordPage}
                        onClick={() => onLaunchPhase(stage.id, 'wordpage')}
                        className={cn(
                            'w-full p-2.5 sm:p-3.5 rounded-2xl border-2 flex items-center gap-2.5 sm:gap-3.5 text-left transition-all active:scale-[0.99]',
                            wordPageDone
                                ? 'bg-amber-50/70 border-amber-300 hover:bg-amber-50 cursor-pointer'
                                : canStartWordPage
                                ? 'bg-purple-50/80 border-purple-300 hover:border-purple-500 shadow-sm border-b-4 cursor-pointer'
                                : 'bg-slate-50 border-slate-200 opacity-60 cursor-not-allowed'
                        )}
                    >
                        <div
                            className={cn(
                                'w-10 h-10 sm:w-11 sm:h-11 rounded-xl flex items-center justify-center shrink-0 font-black',
                                wordPageDone
                                    ? 'bg-amber-500 text-white'
                                    : canStartWordPage
                                    ? 'bg-purple-500 text-white'
                                    : 'bg-slate-200 text-slate-500'
                            )}
                        >
                            {wordPageDone ? (
                                <CheckCircle2 className="w-5 h-5 sm:w-6 sm:h-6" />
                            ) : canStartWordPage ? (
                                <Search className="w-5 h-5" />
                            ) : (
                                <Lock className="w-5 h-5" />
                            )}
                        </div>
                        <div className="flex-1 min-w-0">
                            <div className="font-black text-xs sm:text-sm text-slate-900 leading-snug">
                                4. Sayfada Bul (Adım Geçiş Kuralı)
                            </div>
                            <div className="text-[10px] sm:text-xs font-bold text-slate-500 leading-snug mt-0.5">
                                {stage.items.length} kelime/harf • tek sayfa • her biri en az 3 kez • sürekli yer değiştirir
                            </div>
                        </div>
                        {canStartWordPage && (
                            <span className="text-[10px] sm:text-xs font-black px-2 sm:px-2.5 py-1 rounded-xl bg-white border border-slate-200 text-purple-700 shrink-0">
                                {wordPageDone ? 'Tekrar Oyna' : 'Başla'}
                            </span>
                        )}
                    </button>
                </div>

                {/* Hızlı Devam CTA */}
                <button
                    type="button"
                    onClick={() =>
                        onLaunchPhase(
                            stage.id,
                            recommendedPhase,
                            recommendedPhase === 'exam' || recommendedPhase === 'wordpage'
                                ? undefined
                                : nextPendingRound
                        )
                    }
                    className="em-shine w-full py-3.5 px-4 sm:px-6 rounded-2xl bg-gradient-to-r from-sky-500 via-blue-600 to-indigo-600 hover:from-sky-400 hover:to-indigo-500 text-white font-black text-sm sm:text-base border-b-4 border-indigo-900 active:border-b-0 active:translate-y-1 transition-all cursor-pointer shadow-lg leading-snug"
                >
                    {recommendedPhase === 'learn'
                        ? totalRounds > 1
                            ? `📖 ${nextPendingRound}. Tur İle Devam Et!`
                            : '📖 1. Faz: Keşfet & Bol Tekrar İle Başla!'
                        : recommendedPhase === 'reinforce'
                        ? '🎮 2. Faz: Pekiştirme Oyununa Devam Et!'
                        : recommendedPhase === 'exam'
                        ? '🏆 3. Faz: Ustalık Sınavına Başla!'
                        : wordPageDone
                        ? '🎯 Sayfada Bul\'u Tekrar Oyna!'
                        : '🎯 4. Faz: Sayfada Bul ile Adımı Geç!'}
                </button>
            </div>
        </div>
    );
}

// ─────────────────────────────────────────────────────────────────────────────
// 2. OYUNCU PROFİLİ & AVATAR SEÇİCİ MODAL
// ─────────────────────────────────────────────────────────────────────────────

export function ProfileAvatarModal({
    open,
    currentName,
    currentAvatar,
    totalStars,
    onClose,
    onSave
}: {
    open: boolean;
    currentName: string;
    currentAvatar: string;
    totalStars: number;
    onClose: () => void;
    onSave: (name: string, avatar: string) => void;
}) {
    const [name, setName] = useState(currentName);
    const [avatar, setAvatar] = useState(currentAvatar);

    useEffect(() => {
        if (open) {
            setName(currentName);
            setAvatar(currentAvatar);
        }
    }, [open, currentName, currentAvatar]);

    if (!open) return null;

    const rank = getPlayerRank(totalStars);

    return (
        <div className="fixed inset-0 z-[70] bg-slate-900/75 backdrop-blur-sm flex items-center justify-center p-3 sm:p-4 pt-[max(0.75rem,env(safe-area-inset-top))] pb-[max(0.75rem,env(safe-area-inset-bottom))]">
            <div className="bg-white rounded-[1.75rem] sm:rounded-[2rem] border-[3px] sm:border-4 border-sky-300 shadow-2xl p-4 sm:p-8 max-w-md w-full max-h-[90dvh] overflow-y-auto text-center relative em-pop-in">
                <button
                    type="button"
                    onClick={onClose}
                    aria-label="Kapat"
                    className="absolute top-3 right-3 sm:top-4 sm:right-4 w-9 h-9 rounded-full bg-slate-100 hover:bg-rose-100 text-slate-500 hover:text-rose-600 flex items-center justify-center cursor-pointer active:scale-95"
                >
                    <X className="w-5 h-5" />
                </button>

                <div className="text-4xl sm:text-5xl mb-2">{avatar}</div>
                <div className={cn('text-[11px] sm:text-xs font-black uppercase tracking-wider mb-1', rank.color)}>
                    {rank.icon} Ünvan: {rank.title}
                </div>
                <h2 className="text-xl sm:text-2xl font-black text-slate-900 mb-1">Kaşif Profilin</h2>
                <p className="text-slate-500 text-[11px] sm:text-sm font-bold mb-4 leading-snug">
                    Sertifikanda ve maceranda görünecek adını ve karakterini seç!
                </p>

                <div className="grid grid-cols-4 gap-1.5 sm:gap-2 mb-4 sm:mb-5">
                    {AVATAR_CHOICES.map(av => (
                        <button
                            key={av}
                            type="button"
                            onClick={() => setAvatar(av)}
                            className={cn(
                                'h-11 sm:h-12 rounded-xl sm:rounded-2xl text-2xl flex items-center justify-center border-2 transition-all cursor-pointer active:scale-95',
                                avatar === av
                                    ? 'bg-sky-50 border-sky-500 ring-2 ring-sky-200 scale-105'
                                    : 'bg-slate-50 border-slate-200 hover:bg-slate-100'
                            )}
                        >
                            {av}
                        </button>
                    ))}
                </div>

                <input
                    type="text"
                    value={name}
                    onChange={e => setName(e.target.value)}
                    onKeyDown={e => e.key === 'Enter' && onSave(name.trim() || 'Küçük Hafız', avatar)}
                    placeholder="Adını Buraya Yaz..."
                    maxLength={25}
                    className="w-full text-center text-base sm:text-lg font-black text-slate-900 border-2 sm:border-[3px] border-sky-200 focus:border-sky-500 rounded-2xl py-3 px-4 outline-none transition-colors mb-4 sm:mb-5"
                />

                <button
                    type="button"
                    onClick={() => onSave(name.trim() || 'Küçük Hafız', avatar)}
                    className="w-full py-3.5 px-5 rounded-2xl bg-gradient-to-r from-amber-500 to-orange-500 hover:from-amber-400 hover:to-orange-400 text-white font-black text-sm sm:text-base border-b-4 border-orange-700 active:border-b-0 active:translate-y-1 transition-all cursor-pointer shadow-lg"
                >
                    🚀 Kaydet ve Devam Et!
                </button>
            </div>
        </div>
    );
}

// ─────────────────────────────────────────────────────────────────────────────
// 3. ROZET DOLABI MODALI (30 DİYANET ADIMI ROZETLERİ)
// ─────────────────────────────────────────────────────────────────────────────

export function BadgesTrophyModal({
    open,
    earnedBadges,
    onClose
}: {
    open: boolean;
    earnedBadges: string[];
    onClose: () => void;
}) {
    if (!open) return null;

    return (
        <div className="fixed inset-0 z-[70] bg-slate-900/75 backdrop-blur-sm flex items-center justify-center p-3 sm:p-4 pt-[max(0.75rem,env(safe-area-inset-top))] pb-[max(0.75rem,env(safe-area-inset-bottom))]">
            <div className="bg-white rounded-[1.75rem] sm:rounded-[2rem] border-[3px] sm:border-4 border-purple-300 shadow-2xl p-3.5 sm:p-6 max-w-2xl w-full text-center relative max-h-[90dvh] sm:max-h-[85vh] flex flex-col em-pop-in">
                <button
                    type="button"
                    onClick={onClose}
                    aria-label="Kapat"
                    className="absolute top-3 right-3 sm:top-4 sm:right-4 w-9 h-9 rounded-full bg-slate-100 hover:bg-rose-100 text-slate-500 hover:text-rose-600 flex items-center justify-center cursor-pointer active:scale-95 z-10"
                >
                    <X className="w-5 h-5" />
                </button>

                <div className="text-3xl sm:text-4xl mb-1">🏅</div>
                <h2 className="text-lg sm:text-2xl font-black text-purple-950 px-8 sm:px-0 leading-tight">
                    Diyanet 30 Adım Rozet Koleksiyonu
                </h2>
                <p className="text-[11px] sm:text-sm text-slate-500 font-bold mb-3 sm:mb-4 px-2">
                    Ustalık sınavlarını geçtikçe kazandığın rozetler ({earnedBadges.length} / {ADVENTURE_STAGES.length})
                </p>

                <div className="grid grid-cols-2 sm:grid-cols-4 gap-2 sm:gap-2.5 overflow-y-auto overscroll-contain pr-1 py-1 flex-1">
                    {ADVENTURE_STAGES.map(stage => {
                        const isEarned = earnedBadges.includes(stage.badgeId);
                        return (
                            <div
                                key={stage.id}
                                className={cn(
                                    'rounded-2xl p-2.5 sm:p-3 border-2 text-center transition-all flex flex-col items-center justify-center',
                                    isEarned
                                        ? 'bg-gradient-to-b from-purple-50 to-white border-purple-300 shadow-sm'
                                        : 'bg-slate-50 border-slate-200 opacity-55'
                                )}
                            >
                                <div className="text-2xl sm:text-3xl mb-1">{isEarned ? stage.badgeIcon : '🔒'}</div>
                                <div className="text-[11px] sm:text-xs font-black text-purple-950 line-clamp-1">
                                    {stage.badgeName}
                                </div>
                                <div className="text-[9px] sm:text-[10px] text-slate-500 font-bold mt-0.5">
                                    {isEarned ? 'Kazanıldı ✨' : `Adım ${stage.id}`}
                                </div>
                            </div>
                        );
                    })}
                </div>
            </div>
        </div>
    );
}

// ─────────────────────────────────────────────────────────────────────────────
// 4. AYARLAR & ÖĞRETMEN SERBEST MODU MODALI
// ─────────────────────────────────────────────────────────────────────────────

export function SettingsModal({
    open,
    soundEnabled,
    teacherFreeMode,
    canToggleTeacherFreeMode = false,
    onToggleSound,
    onToggleTeacherFreeMode,
    onResetProgress,
    onClose
}: {
    open: boolean;
    soundEnabled: boolean;
    teacherFreeMode: boolean;
    canToggleTeacherFreeMode?: boolean;
    onToggleSound: () => void;
    onToggleTeacherFreeMode: () => void;
    onResetProgress: () => void;
    onClose: () => void;
}) {
    if (!open) return null;

    return (
        <div className="fixed inset-0 z-[70] bg-slate-900/75 backdrop-blur-sm flex items-center justify-center p-3 sm:p-4 pt-[max(0.75rem,env(safe-area-inset-top))] pb-[max(0.75rem,env(safe-area-inset-bottom))]">
            <div className="bg-white rounded-[1.75rem] sm:rounded-[2rem] border-[3px] sm:border-4 border-slate-200 shadow-2xl p-4 sm:p-6 max-w-md w-full max-h-[90dvh] overflow-y-auto relative em-pop-in">
                <button
                    type="button"
                    onClick={onClose}
                    aria-label="Kapat"
                    className="absolute top-3 right-3 sm:top-4 sm:right-4 w-9 h-9 rounded-full bg-slate-100 hover:bg-rose-100 text-slate-500 hover:text-rose-600 flex items-center justify-center cursor-pointer active:scale-95"
                >
                    <X className="w-5 h-5" />
                </button>

                <div className="flex items-center gap-2.5 mb-4 sm:mb-5 pr-8">
                    <div className="w-10 h-10 rounded-2xl bg-slate-100 text-slate-700 flex items-center justify-center shrink-0">
                        <Sliders className="w-5 h-5" />
                    </div>
                    <div className="min-w-0">
                        <h2 className="text-base sm:text-lg font-black text-slate-900">Macera Ayarları</h2>
                        <p className="text-[11px] sm:text-xs font-bold text-slate-500">
                            {canToggleTeacherFreeMode
                                ? 'Ses, Öğretmen Modu ve İlerleme'
                                : 'Ses ve İlerleme Ayarları'}
                        </p>
                    </div>
                </div>

                <div className="space-y-2.5 sm:space-y-3">
                    <button
                        type="button"
                        onClick={onToggleSound}
                        className="w-full p-3 sm:p-3.5 rounded-2xl border-2 border-slate-200 hover:border-sky-300 flex items-center justify-between gap-2 cursor-pointer active:scale-[0.99] transition-all"
                    >
                        <div className="flex items-center gap-2.5 sm:gap-3 min-w-0">
                            {soundEnabled ? (
                                <Volume2 className="w-5 h-5 text-emerald-600 shrink-0" />
                            ) : (
                                <VolumeX className="w-5 h-5 text-rose-500 shrink-0" />
                            )}
                            <div className="text-left min-w-0">
                                <div className="text-xs sm:text-sm font-black text-slate-900">Ses Efektleri ve Telaffuz</div>
                                <div className="text-[10px] sm:text-xs font-semibold text-slate-500">
                                    {soundEnabled ? 'Tüm sesler açık' : 'Sessiz mod'}
                                </div>
                            </div>
                        </div>
                        <span
                            className={cn(
                                'px-2.5 sm:px-3 py-1 rounded-full text-[10px] sm:text-xs font-black shrink-0',
                                soundEnabled ? 'bg-emerald-100 text-emerald-800' : 'bg-rose-100 text-rose-800'
                            )}
                        >
                            {soundEnabled ? 'AÇIK' : 'KAPALI'}
                        </span>
                    </button>

                    {canToggleTeacherFreeMode && (
                        <button
                            type="button"
                            onClick={onToggleTeacherFreeMode}
                            className="w-full p-3 sm:p-3.5 rounded-2xl border-2 border-slate-200 hover:border-amber-300 flex items-center justify-between gap-2 cursor-pointer active:scale-[0.99] transition-all"
                        >
                            <div className="flex items-center gap-2.5 sm:gap-3 min-w-0">
                                {teacherFreeMode ? (
                                    <Unlock className="w-5 h-5 text-amber-600 shrink-0" />
                                ) : (
                                    <ShieldCheck className="w-5 h-5 text-sky-600 shrink-0" />
                                )}
                                <div className="text-left min-w-0">
                                    <div className="text-xs sm:text-sm font-black text-slate-900">Öğretmen / Serbest Keşif Modu</div>
                                    <div className="text-[10px] sm:text-xs font-semibold text-slate-500 leading-snug">
                                        {teacherFreeMode
                                            ? `Tüm ${TOTAL_ADVENTURE_STAGES} Diyanet adımının kilidi açık`
                                            : 'Normal öğrenci modu (Ustalık Sınavı + Sayfada Bul ile adım adım açılır)'}
                                    </div>
                                </div>
                            </div>
                            <span
                                className={cn(
                                    'px-2.5 sm:px-3 py-1 rounded-full text-[10px] sm:text-xs font-black shrink-0',
                                    teacherFreeMode ? 'bg-amber-100 text-amber-900' : 'bg-sky-100 text-sky-800'
                                )}
                            >
                                {teacherFreeMode ? 'SERBEST' : 'AŞAMALI'}
                            </span>
                        </button>
                    )}

                    <button
                        type="button"
                        onClick={onResetProgress}
                        className="w-full p-3 sm:p-3.5 rounded-2xl border-2 border-rose-200 bg-rose-50/50 hover:bg-rose-50 flex items-center gap-2.5 sm:gap-3 text-rose-700 cursor-pointer active:scale-[0.99] transition-all"
                    >
                        <RotateCcw className="w-5 h-5 shrink-0" />
                        <div className="text-left">
                            <div className="text-xs sm:text-sm font-black">Tüm İlerlemeyi Sıfırla</div>
                            <div className="text-[10px] sm:text-xs font-semibold text-rose-500">
                                Yıldızları, XP ve kilitleri 1. adıma döndürür
                            </div>
                        </div>
                    </button>
                </div>
            </div>
        </div>
    );
}

// ─────────────────────────────────────────────────────────────────────────────
// 5. KİŞİYE ÖZEL YAZDIRILABİLİR BAŞARI SERTİFİKASI
// ─────────────────────────────────────────────────────────────────────────────

export function CertificateModal({
    open,
    playerData,
    totalStars,
    completedStagesCount,
    onClose
}: {
    open: boolean;
    playerData: AdventurePlayerData;
    totalStars: number;
    completedStagesCount: number;
    onClose: () => void;
}) {
    if (!open) return null;

    const rank = getPlayerRank(totalStars);

    return (
        <div className="fixed inset-0 z-[70] bg-slate-900/80 backdrop-blur-md flex items-start sm:items-center justify-center p-3 sm:p-4 pt-[max(0.75rem,env(safe-area-inset-top))] pb-[max(0.75rem,env(safe-area-inset-bottom))] overflow-y-auto">
            <div className="max-w-3xl w-full my-auto em-pop-in">
                <div
                    id="printable-certificate-sheet"
                    className="bg-[#fffdf5] rounded-2xl sm:rounded-3xl border-[8px] sm:border-[12px] border-double border-amber-700 shadow-2xl p-4 sm:p-10 text-center relative overflow-hidden"
                    style={{
                        backgroundImage:
                            'radial-gradient(#fef3c7 15%, transparent 16%), radial-gradient(#fffbeb 15%, transparent 16%)',
                        backgroundSize: '24px 24px',
                        backgroundPosition: '0 0, 12px 12px'
                    }}
                >
                    <button
                        type="button"
                        onClick={onClose}
                        aria-label="Kapat"
                        className="print:hidden absolute top-3 right-3 sm:top-4 sm:right-4 w-9 h-9 rounded-full bg-amber-100 hover:bg-rose-100 text-amber-800 hover:text-rose-600 flex items-center justify-center cursor-pointer active:scale-95"
                    >
                        <X className="w-5 h-5" />
                    </button>

                    <div className="text-lg sm:text-2xl font-serif text-amber-800 mb-2 font-bold" dir="rtl">
                        بِسْمِ اللَّهِ الرَّحْمَٰنِ الرَّحِيمِ
                    </div>

                    <h2 className="text-xl sm:text-3xl md:text-4xl font-black text-amber-900 tracking-tight mb-1">
                        KUR&apos;AN-I KERİM ELİFBASI
                    </h2>
                    <div className="text-[11px] sm:text-base font-extrabold text-amber-700 tracking-wide sm:tracking-wider mb-4 sm:mb-5 leading-snug">
                        🌟 DİYANET 30 ADIM BAŞARI VE ŞAMPİYONLUK BELGESİ 🌟
                    </div>

                    <p className="text-[11px] sm:text-sm font-bold text-amber-900 max-w-lg mx-auto mb-3 leading-snug">
                        Bu belge, Diyanet 30 Adım Büyük Elifba Macerası&apos;ndaki adımları tekrar, pekiştirme, ustalık sınavları ve sayfada bul etkinlikleriyle tamamlayan öğrencimiz:
                    </p>

                    <div className="inline-flex items-center gap-2.5 sm:gap-3 max-w-full bg-white border-[3px] border-amber-400 rounded-2xl sm:rounded-3xl px-4 sm:px-7 py-2.5 sm:py-3 my-2 shadow-md shadow-amber-200/50">
                        <span className="text-2xl sm:text-4xl">{playerData.avatar}</span>
                        <h3 className="text-xl sm:text-3xl md:text-4xl font-black text-sky-900 break-words text-left">
                            {playerData.name}
                        </h3>
                    </div>

                    <div className="text-[11px] sm:text-sm md:text-base font-bold text-amber-950 max-w-xl mx-auto my-3 sm:my-4 leading-relaxed">
                        Elifba harflerini, harekeleri, med, cezm, şedde, tenvin, ileri kaideler ve namaz dualarını başarıyla öğrenerek{' '}
                        <strong className="text-amber-800">&ldquo;{rank.title}&rdquo;</strong> ünvanını almaya hak kazanmıştır.
                    </div>

                    <div className="flex items-center justify-center gap-2 sm:gap-5 flex-wrap my-4 sm:my-5">
                        <div className="bg-white border-2 border-amber-300 rounded-xl sm:rounded-2xl px-3 sm:px-4 py-1.5 text-[10px] sm:text-sm font-extrabold text-sky-900 shadow-sm">
                            💎 Puan: <strong>{playerData.xp}</strong> XP
                        </div>
                        <div className="bg-white border-2 border-amber-300 rounded-xl sm:rounded-2xl px-3 sm:px-4 py-1.5 text-[10px] sm:text-sm font-extrabold text-sky-900 shadow-sm">
                            ⭐ Yıldız: <strong>{totalStars}</strong>
                        </div>
                        <div className="bg-white border-2 border-amber-300 rounded-xl sm:rounded-2xl px-3 sm:px-4 py-1.5 text-[10px] sm:text-sm font-extrabold text-sky-900 shadow-sm">
                            🏁 Adım: <strong>{completedStagesCount} / {TOTAL_ADVENTURE_STAGES}</strong>
                        </div>
                        <div className="bg-white border-2 border-amber-300 rounded-xl sm:rounded-2xl px-3 sm:px-4 py-1.5 text-[10px] sm:text-sm font-extrabold text-sky-900 shadow-sm">
                            📅 {new Date().toLocaleDateString('tr-TR')}
                        </div>
                    </div>

                    <div className="flex items-center justify-between gap-2 pt-4 sm:pt-5 border-t-2 border-amber-300/60 mt-3 sm:mt-4 text-left px-0 sm:px-6">
                        <div className="min-w-0">
                            <div className="font-extrabold text-amber-900 text-[10px] sm:text-sm">Din Dersi Atölyesi</div>
                            <div className="text-[8px] sm:text-xs text-amber-700 font-semibold leading-snug">
                                Büyük Elifba Macerası Akademisi
                            </div>
                        </div>

                        <div className="w-14 h-14 sm:w-20 sm:h-20 rounded-full bg-gradient-to-br from-amber-500 to-amber-700 border-4 border-dashed border-white text-white flex flex-col items-center justify-center shadow-lg font-black text-[8px] sm:text-xs text-center shrink-0">
                            <span className="text-base sm:text-xl">👑</span>
                            <span>ONAYLI</span>
                        </div>

                        <div className="text-right min-w-0">
                            <div className="font-extrabold text-amber-900 text-[10px] sm:text-sm">Maskot Hüdhüd</div>
                            <div className="text-[8px] sm:text-xs text-amber-700 font-semibold">Tebrikler ✨</div>
                        </div>
                    </div>
                </div>

                <div className="print:hidden flex flex-col sm:flex-row items-center justify-center gap-2.5 sm:gap-3 mt-3 sm:mt-4">
                    <button
                        type="button"
                        onClick={() => window.print()}
                        className="w-full sm:w-auto rounded-full bg-amber-500 hover:bg-amber-400 text-white font-black text-sm sm:text-base px-5 sm:px-6 py-3 shadow-lg flex items-center justify-center gap-2 cursor-pointer border-b-4 border-amber-700 active:border-b-0 active:translate-y-1 transition-all"
                    >
                        <Printer className="w-4 h-4 shrink-0" />
                        <span>Sertifikayı Yazdır / PDF Kaydet</span>
                    </button>

                    <button
                        type="button"
                        onClick={onClose}
                        className="w-full sm:w-auto rounded-full bg-white text-slate-700 font-bold text-sm px-6 py-3 cursor-pointer hover:bg-slate-50 active:scale-[0.98] transition-all"
                    >
                        Kapat
                    </button>
                </div>
            </div>
        </div>
    );
}
