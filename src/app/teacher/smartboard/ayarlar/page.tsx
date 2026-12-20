"use client";

import { useState, useEffect, useCallback, useMemo } from "react";
import {
    UserPlus,
    Trash2,
    Loader2,
    Users,
    Sparkles,
    Search,
    X,
    Star,
    ShieldCheck,
} from "lucide-react";
import { useToast } from "@/hooks/use-toast";
import { getGuestPlayers, saveGuestPlayers } from "./actions";
import { useAuth } from "@/context/auth-context";
import { TeacherShell } from "@/components/teacher-shell";
import { cn } from "@/lib/utils";

function getInitials(name: string): string {
    const parts = name.trim().split(/\s+/).filter(Boolean);
    if (parts.length === 0) return "?";
    return parts
        .slice(0, 2)
        .map((part) => part[0])
        .join("")
        .toLocaleUpperCase("tr-TR");
}

export default function CompetitionSettingsPage() {
    const { user } = useAuth();
    const [players, setPlayers] = useState<string[]>([]);
    const [isLoading, setIsLoading] = useState(true);
    const [isSaving, setIsSaving] = useState(false);
    const [busyPlayer, setBusyPlayer] = useState<string | null>(null);
    const [newPlayerName, setNewPlayerName] = useState("");
    const [query, setQuery] = useState("");
    const { toast } = useToast();

    const fetchPlayers = useCallback(async () => {
        if (!user) {
            setIsLoading(false);
            return;
        }
        setIsLoading(true);
        try {
            const fetchedPlayers = await getGuestPlayers(user.uid);
            setPlayers(fetchedPlayers);
        } catch {
            toast({
                title: "Hata",
                description: "Misafir oyuncular yüklenirken bir sorun oluştu.",
                variant: "destructive",
            });
        } finally {
            setIsLoading(false);
        }
    }, [user, toast]);

    useEffect(() => {
        fetchPlayers();
    }, [fetchPlayers]);

    const handleSavePlayers = async (updatedPlayers: string[]): Promise<boolean> => {
        if (!user) return false;
        setIsSaving(true);
        try {
            const result = await saveGuestPlayers(user.uid, updatedPlayers);
            if (result.success) {
                setPlayers(updatedPlayers);
                return true;
            }
            toast({ title: "Hata", description: result.error, variant: "destructive" });
            return false;
        } catch {
            toast({
                title: "Hata",
                description: "Değişiklik kaydedilirken beklenmedik bir sorun oluştu.",
                variant: "destructive",
            });
            return false;
        } finally {
            setIsSaving(false);
        }
    };

    const trimmedName = newPlayerName.trim();
    const isDuplicate = trimmedName.length > 0 && players.includes(trimmedName);

    const handleAddPlayer = async (e: React.FormEvent) => {
        e.preventDefault();
        if (!trimmedName || isDuplicate || isSaving) return;
        const updatedPlayers = [...players, trimmedName];
        const saved = await handleSavePlayers(updatedPlayers);
        if (saved) {
            setNewPlayerName("");
            setQuery("");
            toast({
                title: "Misafir Eklendi",
                description: `"${trimmedName}" misafir oyuncu olarak eklendi.`,
            });
        }
    };

    const handleDeletePlayer = async (nameToDelete: string) => {
        if (isSaving) return;
        setBusyPlayer(nameToDelete);
        const updatedPlayers = players.filter((player) => player !== nameToDelete);
        const saved = await handleSavePlayers(updatedPlayers);
        setBusyPlayer(null);
        if (saved) {
            toast({
                title: "Misafir Silindi",
                description: `"${nameToDelete}" misafir oyuncu listesinden kaldırıldı.`,
            });
        }
    };

    const queryClean = query.trim().toLocaleLowerCase("tr-TR");
    const visiblePlayers = useMemo(
        () =>
            queryClean
                ? players.filter((player) =>
                      player.toLocaleLowerCase("tr-TR").includes(queryClean)
                  )
                : players,
        [players, queryClean]
    );

    return (
        <TeacherShell
            title="Misafir Oyuncular"
            subtitle="Yarışma kurulumunda hızlıca seçilebilecek misafir oyuncu havuzu"
            badge="Akıllı Tahta"
            icon={<Users className="h-5 w-5" />}
            backHref="/teacher/smartboard"
            backLabel="Akıllı Tahta Merkezi"
            maxWidthClass="max-w-5xl"
        >
            <div className="space-y-5">
                {/* Premium özet alanı */}
                <section className="relative overflow-hidden rounded-3xl bg-gradient-to-br from-indigo-950 via-indigo-800 to-fuchsia-900 p-5 text-white shadow-[0_26px_60px_-24px_rgba(79,70,229,0.65)] ring-1 ring-white/10 sm:p-6">
                    <div aria-hidden className="pointer-events-none absolute -top-24 -right-16 h-56 w-56 rounded-full bg-fuchsia-500/35 blur-3xl" />
                    <div aria-hidden className="pointer-events-none absolute -bottom-24 -left-10 h-56 w-56 rounded-full bg-cyan-400/25 blur-3xl" />
                    <div aria-hidden className="pointer-events-none absolute top-0 inset-x-0 h-px bg-gradient-to-r from-transparent via-amber-200/70 to-transparent" />

                    <div className="relative z-10 flex flex-wrap items-start justify-between gap-4">
                        <div className="min-w-0 max-w-xl">
                            <span className="inline-flex items-center gap-1.5 rounded-full border border-white/15 bg-white/10 px-3 py-1 text-[11px] font-extrabold uppercase tracking-wider text-amber-200">
                                <Star className="h-3.5 w-3.5" /> Misafir Oyuncu Havuzu
                            </span>
                            <h2 className="mt-3 font-headline text-xl font-black tracking-tight sm:text-2xl lg:text-3xl">
                                Sık oynayan misafirler hep hazır
                            </h2>
                            <p className="mt-1.5 text-sm font-medium text-indigo-100/85">
                                Sık sık oynayan misafir veya velileri buraya ekleyin; yarışma kurulumunda
                                listeden tek dokunuşla seçebilirsiniz.
                            </p>
                        </div>

                        <div className="flex items-center gap-2 rounded-2xl border border-white/15 bg-white/10 px-4 py-3 backdrop-blur">
                            <span className="flex h-10 w-10 items-center justify-center rounded-xl bg-gradient-to-br from-amber-300 to-orange-500 text-white shadow-md shadow-amber-500/25">
                                <Users className="h-5 w-5" />
                            </span>
                            <div className="leading-tight">
                                <div className="text-2xl font-black tabular-nums">{players.length}</div>
                                <div className="text-[10px] font-extrabold uppercase tracking-wider text-indigo-100/80">
                                    Kayıtlı Oyuncu
                                </div>
                            </div>
                        </div>
                    </div>

                    <div className="relative z-10 mt-4 flex flex-wrap gap-2">
                        <span className="inline-flex items-center gap-1.5 rounded-full border border-white/10 bg-white/10 px-3 py-1.5 text-xs font-bold text-white/90">
                            <ShieldCheck className="h-3.5 w-3.5 text-emerald-300" /> Hesabınıza otomatik kaydedilir
                        </span>
                        <span className="inline-flex items-center gap-1.5 rounded-full border border-white/10 bg-white/10 px-3 py-1.5 text-xs font-bold text-white/90">
                            <Sparkles className="h-3.5 w-3.5 text-amber-300" /> Yarışma kurulumunda hızlı seçim
                        </span>
                    </div>
                </section>

                <div className="grid grid-cols-1 gap-5 lg:grid-cols-[minmax(0,380px)_minmax(0,1fr)]">
                    {/* Yeni misafir ekleme */}
                    <section className="rounded-3xl border border-slate-200/80 bg-white/95 p-5 shadow-[0_18px_45px_-30px_rgba(79,70,229,0.45)] backdrop-blur-sm">
                        <div className="flex items-center gap-2.5">
                            <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-2xl bg-gradient-to-br from-indigo-500 to-fuchsia-600 text-white shadow-md shadow-indigo-500/25">
                                <UserPlus className="h-5 w-5" />
                            </span>
                            <div>
                                <h3 className="font-headline text-base font-black tracking-tight text-slate-900 sm:text-lg">
                                    Yeni Misafir Ekle
                                </h3>
                                <p className="text-xs font-medium text-slate-500">
                                    Aynı isim yalnızca bir kez eklenebilir
                                </p>
                            </div>
                        </div>

                        <form onSubmit={handleAddPlayer} className="mt-4 space-y-2.5">
                            <label htmlFor="guest-player-name" className="sr-only">
                                Misafir adı
                            </label>
                            <input
                                id="guest-player-name"
                                value={newPlayerName}
                                onChange={(e) => setNewPlayerName(e.target.value)}
                                placeholder="Örn. Ayşe Yılmaz"
                                autoComplete="off"
                                disabled={isSaving}
                                aria-invalid={isDuplicate}
                                className={cn(
                                    "h-12 w-full touch-manipulation rounded-2xl border-2 bg-slate-50 px-4 text-sm font-semibold text-slate-900 placeholder:text-slate-400 transition-colors focus:bg-white focus-visible:outline-none focus-visible:ring-4 focus-visible:ring-amber-400/70 disabled:opacity-60",
                                    isDuplicate
                                        ? "border-rose-300 focus:border-rose-400"
                                        : "border-slate-200 focus:border-indigo-400"
                                )}
                            />
                            {isDuplicate ? (
                                <p className="flex items-center gap-1.5 text-xs font-bold text-rose-600">
                                    <X className="h-3.5 w-3.5" /> Bu isimde bir misafir zaten var.
                                </p>
                            ) : (
                                <p className="text-[11px] font-medium text-slate-500">
                                    İsim yazıp Enter&apos;a basarak da ekleyebilirsiniz.
                                </p>
                            )}
                            <button
                                type="submit"
                                disabled={!trimmedName || isDuplicate || isSaving}
                                className="inline-flex h-12 w-full touch-manipulation items-center justify-center gap-2 rounded-2xl bg-gradient-to-r from-indigo-600 to-fuchsia-600 px-4 text-sm font-black text-white shadow-md shadow-indigo-500/25 transition-all hover:brightness-110 active:scale-[0.98] focus-visible:outline-none focus-visible:ring-4 focus-visible:ring-amber-400 disabled:cursor-not-allowed disabled:opacity-50"
                            >
                                {isSaving && busyPlayer === null ? (
                                    <Loader2 className="h-4 w-4 animate-spin" />
                                ) : (
                                    <UserPlus className="h-4 w-4 text-amber-200" />
                                )}
                                Misafir Ekle
                            </button>
                        </form>
                    </section>

                    {/* Kayıtlı oyuncu listesi */}
                    <section className="rounded-3xl border border-slate-200/80 bg-white/95 p-5 shadow-[0_18px_45px_-30px_rgba(79,70,229,0.45)] backdrop-blur-sm">
                        <div className="flex flex-wrap items-center justify-between gap-3">
                            <div className="flex items-center gap-2.5">
                                <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-2xl bg-gradient-to-br from-slate-700 to-slate-900 text-white shadow-md">
                                    <Users className="h-5 w-5" />
                                </span>
                                <div>
                                    <h3 className="font-headline text-base font-black tracking-tight text-slate-900 sm:text-lg">
                                        Kayıtlı Misafirler
                                    </h3>
                                    <p className="text-xs font-medium text-slate-500">
                                        {queryClean
                                            ? `“${query.trim()}” için ${visiblePlayers.length} sonuç`
                                            : "Havuzdaki tüm misafir oyuncular"}
                                    </p>
                                </div>
                            </div>
                            <span className="rounded-full border border-indigo-200 bg-indigo-50 px-3 py-1 text-xs font-extrabold tabular-nums text-indigo-700">
                                {players.length} oyuncu
                            </span>
                        </div>

                        {players.length > 0 && (
                            <div className="relative mt-4">
                                <Search className="pointer-events-none absolute left-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400" />
                                <input
                                    value={query}
                                    onChange={(e) => setQuery(e.target.value)}
                                    placeholder="Misafir ara..."
                                    aria-label="Misafir ara"
                                    className="h-11 w-full touch-manipulation rounded-2xl border-2 border-slate-200 bg-slate-50 pl-10 pr-10 text-sm font-semibold text-slate-900 placeholder:text-slate-400 transition-colors focus:border-indigo-400 focus:bg-white focus-visible:outline-none focus-visible:ring-4 focus-visible:ring-amber-400/70"
                                />
                                {query && (
                                    <button
                                        type="button"
                                        onClick={() => setQuery("")}
                                        aria-label="Aramayı temizle"
                                        className="absolute right-1.5 top-1/2 flex h-8 w-8 -translate-y-1/2 touch-manipulation items-center justify-center rounded-xl text-slate-400 transition-colors hover:bg-slate-100 hover:text-slate-700 active:scale-95 focus-visible:outline-none focus-visible:ring-4 focus-visible:ring-amber-400"
                                    >
                                        <X className="h-4 w-4" />
                                    </button>
                                )}
                            </div>
                        )}

                        <div className="mt-4">
                            {isLoading ? (
                                <div className="flex flex-col items-center justify-center gap-2 py-14 text-slate-400">
                                    <Loader2 className="h-7 w-7 animate-spin text-indigo-500" />
                                    <p className="text-xs font-bold">Misafir oyuncular yükleniyor...</p>
                                </div>
                            ) : players.length === 0 ? (
                                <div className="rounded-2xl border-2 border-dashed border-slate-200 bg-slate-50/70 px-5 py-12 text-center">
                                    <div className="mx-auto mb-3 flex h-14 w-14 items-center justify-center rounded-2xl bg-indigo-50 text-indigo-400">
                                        <Users className="h-7 w-7" />
                                    </div>
                                    <p className="font-headline text-base font-bold text-slate-700">
                                        Henüz misafir oyuncu eklenmedi
                                    </p>
                                    <p className="mt-1 text-xs font-medium text-slate-500">
                                        Soldaki formdan ilk misafirinizi ekleyerek havuza başlayın.
                                    </p>
                                </div>
                            ) : visiblePlayers.length === 0 ? (
                                <div className="rounded-2xl border-2 border-dashed border-slate-200 bg-slate-50/70 px-5 py-10 text-center">
                                    <p className="text-sm font-bold text-slate-700">Misafir bulunamadı</p>
                                    <p className="mt-1 text-xs text-slate-500">
                                        “{query.trim()}” ile eşleşen bir oyuncu yok.
                                    </p>
                                    <button
                                        type="button"
                                        onClick={() => setQuery("")}
                                        className="mt-3 inline-flex h-9 touch-manipulation items-center gap-1.5 rounded-xl border border-indigo-200 bg-indigo-50 px-3.5 text-xs font-black text-indigo-700 transition-all hover:bg-indigo-100 active:scale-95 focus-visible:outline-none focus-visible:ring-4 focus-visible:ring-amber-400"
                                    >
                                        <X className="h-3.5 w-3.5" /> Aramayı Temizle
                                    </button>
                                </div>
                            ) : (
                                <ul className="space-y-2">
                                    {visiblePlayers.map((player) => (
                                        <li
                                            key={player}
                                            className="group flex min-h-[56px] items-center justify-between gap-3 rounded-2xl border border-slate-200 bg-white px-3 py-2 transition-all hover:border-indigo-200 hover:bg-indigo-50/30"
                                        >
                                            <div className="flex min-w-0 items-center gap-3">
                                                <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-gradient-to-br from-indigo-500 via-violet-500 to-fuchsia-600 text-xs font-black text-white shadow-sm">
                                                    {getInitials(player)}
                                                </span>
                                                <span className="truncate text-sm font-bold text-slate-800">
                                                    {player}
                                                </span>
                                            </div>
                                            <button
                                                type="button"
                                                onClick={() => handleDeletePlayer(player)}
                                                disabled={isSaving}
                                                aria-label={`${player} misafirini sil`}
                                                title="Misafiri Sil"
                                                className="flex h-10 w-10 shrink-0 touch-manipulation items-center justify-center rounded-xl border border-slate-200 bg-white text-slate-400 transition-all hover:border-rose-200 hover:bg-rose-50 hover:text-rose-600 active:scale-90 focus-visible:outline-none focus-visible:ring-4 focus-visible:ring-amber-400 disabled:cursor-not-allowed disabled:opacity-50"
                                            >
                                                {busyPlayer === player ? (
                                                    <Loader2 className="h-4 w-4 animate-spin text-rose-500" />
                                                ) : (
                                                    <Trash2 className="h-4 w-4" />
                                                )}
                                            </button>
                                        </li>
                                    ))}
                                </ul>
                            )}
                        </div>
                    </section>
                </div>
            </div>
        </TeacherShell>
    );
}
