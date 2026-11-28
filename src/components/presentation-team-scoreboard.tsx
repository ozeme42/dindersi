'use client';

import React, { useState } from 'react';
import { Trophy, Crown, Plus, Minus, RotateCcw, X, Sparkles, UserPlus, UserMinus } from 'lucide-react';
import { cn } from '@/lib/utils';
import { motion, AnimatePresence } from 'framer-motion';
import confetti from 'canvas-confetti';
import { playSound } from '@/lib/audio-service';
import { isLightPresentationTheme } from '@/lib/presentation-themes';

export interface ClassroomTeam {
    id: string;
    name: string;
    score: number;
    accent: string;
    badgeBg: string;
}

export const DEFAULT_CLASSROOM_TEAMS: ClassroomTeam[] = [
    { id: 't1', name: 'Hilal Grubu', score: 0, accent: '#0284c7', badgeBg: 'bg-sky-500' },
    { id: 't2', name: 'Yıldız Grubu', score: 0, accent: '#d97706', badgeBg: 'bg-amber-500' },
];

const EXTRA_TEAM_TEMPLATES: Omit<ClassroomTeam, 'score'>[] = [
    { id: 't3', name: 'Zümrüt Grubu', accent: '#059669', badgeBg: 'bg-emerald-500' },
    { id: 't4', name: 'Güneş Grubu', accent: '#e11d48', badgeBg: 'bg-rose-500' },
];

/**
 * Floating live team scoreboard for competitive classroom activities.
 */
export function PresentationTeamScoreboard({
    isOpen,
    onClose,
    teams,
    setTeams,
    presentationTheme = 'editorial-gold',
}: {
    isOpen: boolean;
    onClose: () => void;
    teams: ClassroomTeam[];
    setTeams: React.Dispatch<React.SetStateAction<ClassroomTeam[]>>;
    presentationTheme?: string;
}) {
    const [editingId, setEditingId] = useState<string | null>(null);
    const [editingValue, setEditingValue] = useState<string>('');

    const isLight = isLightPresentationTheme(presentationTheme);
    const maxScore = Math.max(...teams.map((t) => t.score), 0);
    const hasUniqueLeader = maxScore > 0 && teams.filter((t) => t.score === maxScore).length === 1;

    const adjustScore = (teamId: string, delta: number) => {
        setTeams((prev) =>
            prev.map((t) => (t.id === teamId ? { ...t, score: Math.max(0, t.score + delta) } : t))
        );
        if (delta >= 50) {
            try { playSound('win'); } catch {}
            try { confetti({ particleCount: 55, spread: 65, origin: { y: 0.25 } }); } catch {}
        } else if (delta > 0) {
            try { playSound('correct'); } catch {}
        } else {
            try { playSound('pop'); } catch {}
        }
    };

    const handleAddTeam = () => {
        if (teams.length >= 4) return;
        const nextTemplate = EXTRA_TEAM_TEMPLATES[teams.length - 2];
        if (!nextTemplate) return;
        setTeams((prev) => [...prev, { ...nextTemplate, score: 0 }]);
    };

    const handleRemoveLastTeam = () => {
        if (teams.length <= 2) return;
        setTeams((prev) => prev.slice(0, -1));
    };

    const handleResetAll = () => {
        setTeams((prev) => prev.map((t) => ({ ...t, score: 0 })));
        try { playSound('pop'); } catch {}
    };

    const commitRename = (teamId: string) => {
        const clean = editingValue.trim();
        if (clean) {
            setTeams((prev) => prev.map((t) => (t.id === teamId ? { ...t, name: clean } : t)));
        }
        setEditingId(null);
    };

    return (
        <AnimatePresence>
            {isOpen && (
                <motion.div
                    initial={{ opacity: 0, y: -16, scale: 0.96 }}
                    animate={{ opacity: 1, y: 0, scale: 1 }}
                    exit={{ opacity: 0, y: -16, scale: 0.96 }}
                    transition={{ duration: 0.2, ease: 'easeOut' }}
                    className={cn(
                        "fixed top-14 right-4 z-[65] w-[310px] sm:w-[345px] rounded-2xl border p-3 shadow-2xl backdrop-blur-2xl select-none pointer-events-auto",
                        presentationTheme === 'editorial-gold'
                            ? "bg-[#fffdf8]/95 border-[#c8a24a]/45 text-slate-900 shadow-[0_18px_45px_rgba(120,85,20,0.18)]"
                            : isLight
                                ? "bg-white/95 border-slate-200 text-slate-900"
                                : "bg-slate-950/92 border-white/15 text-white shadow-black/75"
                    )}
                >
                    {/* Header */}
                    <div className={cn("flex items-center justify-between pb-2 mb-2.5 border-b", isLight ? "border-slate-200/80" : "border-white/10")}>
                        <div className="flex items-center gap-1.5">
                            <div className="w-6 h-6 rounded-lg bg-amber-500 text-amber-950 flex items-center justify-center shadow-xs">
                                <Trophy className="w-3.5 h-3.5" />
                            </div>
                            <span className="text-xs font-black uppercase tracking-wider">Takım Yarışı</span>
                        </div>
                        <div className="flex items-center gap-1">
                            {teams.length < 4 && (
                                <button
                                    type="button"
                                    onClick={handleAddTeam}
                                    className={cn("w-6 h-6 rounded-lg flex items-center justify-center transition-colors cursor-pointer", isLight ? "hover:bg-slate-100 text-slate-600" : "hover:bg-white/10 text-slate-300")}
                                    title="Takım Ekle"
                                >
                                    <UserPlus className="w-3.5 h-3.5" />
                                </button>
                            )}
                            {teams.length > 2 && (
                                <button
                                    type="button"
                                    onClick={handleRemoveLastTeam}
                                    className={cn("w-6 h-6 rounded-lg flex items-center justify-center transition-colors cursor-pointer", isLight ? "hover:bg-slate-100 text-slate-600" : "hover:bg-white/10 text-slate-300")}
                                    title="Son Takımı Çıkar"
                                >
                                    <UserMinus className="w-3.5 h-3.5" />
                                </button>
                            )}
                            <button
                                type="button"
                                onClick={handleResetAll}
                                className={cn("w-6 h-6 rounded-lg flex items-center justify-center transition-colors cursor-pointer", isLight ? "hover:bg-slate-100 text-slate-600" : "hover:bg-white/10 text-slate-300")}
                                title="Puanları Sıfırla"
                            >
                                <RotateCcw className="w-3.5 h-3.5" />
                            </button>
                            <button
                                type="button"
                                onClick={onClose}
                                className={cn("w-6 h-6 rounded-lg flex items-center justify-center transition-colors cursor-pointer", isLight ? "hover:bg-rose-50 text-rose-600" : "hover:bg-white/10 text-slate-300")}
                                title="Kapat"
                            >
                                <X className="w-3.5 h-3.5" />
                            </button>
                        </div>
                    </div>

                    {/* Team rows */}
                    <div className="space-y-2">
                        {teams.map((team) => {
                            const isLeader = hasUniqueLeader && team.score === maxScore;
                            const isEditing = editingId === team.id;

                            return (
                                <div
                                    key={team.id}
                                    className={cn(
                                        "rounded-xl border px-2.5 py-2 flex items-center justify-between gap-2 transition-all",
                                        isLeader
                                            ? (isLight ? "bg-amber-50/90 border-amber-400 shadow-xs" : "bg-amber-500/15 border-amber-400/50")
                                            : (isLight ? "bg-slate-50/80 border-slate-200" : "bg-white/5 border-white/10")
                                    )}
                                >
                                    <div className="flex items-center gap-2 min-w-0 flex-1">
                                        <span className={cn("w-2.5 h-2.5 rounded-full shrink-0", team.badgeBg)} />
                                        {isEditing ? (
                                            <input
                                                type="text"
                                                autoFocus
                                                value={editingValue}
                                                onChange={(e) => setEditingValue(e.target.value)}
                                                onBlur={() => commitRename(team.id)}
                                                onKeyDown={(e) => {
                                                    if (e.key === 'Enter') commitRename(team.id);
                                                    if (e.key === 'Escape') setEditingId(null);
                                                }}
                                                className={cn(
                                                    "w-full text-xs font-bold px-1.5 py-0.5 rounded border outline-none",
                                                    isLight ? "bg-white border-indigo-400 text-slate-900" : "bg-slate-900 border-indigo-400 text-white"
                                                )}
                                            />
                                        ) : (
                                            <button
                                                type="button"
                                                onClick={() => {
                                                    setEditingId(team.id);
                                                    setEditingValue(team.name);
                                                }}
                                                className="flex items-center gap-1 min-w-0 text-left cursor-pointer group"
                                                title="Takım adını düzenle"
                                            >
                                                <span className="text-xs font-black truncate group-hover:underline">
                                                    {team.name}
                                                </span>
                                                {isLeader && <Crown className="w-3.5 h-3.5 text-amber-500 shrink-0" />}
                                            </button>
                                        )}
                                    </div>

                                    <div className="flex items-center gap-1 shrink-0">
                                        <span className="font-mono font-black text-base tabular-nums min-w-[34px] text-right mr-1">
                                            {team.score}
                                        </span>
                                        <button
                                            type="button"
                                            onClick={() => adjustScore(team.id, -10)}
                                            className={cn(
                                                "w-6 h-6 rounded-lg border flex items-center justify-center text-[10px] font-black transition-transform active:scale-90 cursor-pointer",
                                                isLight ? "bg-white hover:bg-rose-50 border-slate-200 text-rose-600" : "bg-white/10 hover:bg-rose-500/20 border-white/15 text-rose-300"
                                            )}
                                            title="-10 Puan"
                                        >
                                            <Minus className="w-3 h-3" />
                                        </button>
                                        <button
                                            type="button"
                                            onClick={() => adjustScore(team.id, 10)}
                                            className={cn(
                                                "h-6 px-1.5 rounded-lg border flex items-center justify-center text-[10px] font-black transition-transform active:scale-90 cursor-pointer",
                                                isLight ? "bg-emerald-50 hover:bg-emerald-100 border-emerald-300 text-emerald-700" : "bg-emerald-500/20 hover:bg-emerald-500/30 border-emerald-400/40 text-emerald-300"
                                            )}
                                            title="+10 Puan"
                                        >
                                            +10
                                        </button>
                                        <button
                                            type="button"
                                            onClick={() => adjustScore(team.id, 50)}
                                            className="h-6 px-1.5 rounded-lg bg-amber-400 hover:bg-amber-300 text-amber-950 border border-amber-500 flex items-center justify-center text-[10px] font-black transition-transform active:scale-90 cursor-pointer"
                                            title="+50 Büyük Ödül!"
                                        >
                                            <Sparkles className="w-2.5 h-2.5 mr-0.5" />50
                                        </button>
                                    </div>
                                </div>
                            );
                        })}
                    </div>
                </motion.div>
            )}
        </AnimatePresence>
    );
}
