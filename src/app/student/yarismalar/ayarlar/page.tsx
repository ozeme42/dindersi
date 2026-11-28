'use client';

import { useState, useEffect, useCallback } from "react";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { UserPlus, Trash2, ArrowLeft, Loader2, Settings, Users, User } from "lucide-react";
import { useToast } from "@/hooks/use-toast";
import Link from 'next/link';
import { ScrollArea } from "@/components/ui/scroll-area";
import { getGuestPlayers, saveGuestPlayers } from "@/app/teacher/smartboard/ayarlar/actions";
import { useAuth } from "@/context/auth-context";

export default function CompetitionSettingsPage() {
    const { user } = useAuth();
    const [players, setPlayers] = useState<string[]>([]);
    const [isLoading, setIsLoading] = useState(true);
    const [isSaving, setIsSaving] = useState(false);
    const [newPlayerName, setNewPlayerName] = useState("");
    const { toast } = useToast();

    const fetchPlayers = useCallback(async () => {
        if (!user) return;
        setIsLoading(true);
        const fetchedPlayers = await getGuestPlayers(user.uid);
        setPlayers(fetchedPlayers);
        setIsLoading(false);
    }, [user]);

    useEffect(() => {
        fetchPlayers();
    }, [fetchPlayers]);

    const handleSavePlayers = async (updatedPlayers: string[]) => {
        if (!user) return;
        setIsSaving(true);
        const result = await saveGuestPlayers(user.uid, updatedPlayers);
        if (result.success) {
            setPlayers(updatedPlayers);
        } else {
            toast({ title: "Hata", description: result.error, variant: "destructive" });
        }
        setIsSaving(false);
    };

    const handleAddPlayer = async (e: React.FormEvent) => {
        e.preventDefault();
        const name = newPlayerName.trim();
        if (name && !players.includes(name)) {
            const updatedPlayers = [...players, name];
            await handleSavePlayers(updatedPlayers);
            setNewPlayerName("");
            toast({ title: "Misafir Eklendi", description: `"${name}" misafir oyuncu olarak eklendi.` });
        } else if (players.includes(name)) {
            toast({ title: "Hata", description: "Bu isimde bir misafir zaten mevcut.", variant: "destructive" });
        }
    };

    const handleDeletePlayer = async (nameToDelete: string) => {
        const updatedPlayers = players.filter(p => p !== nameToDelete);
        await handleSavePlayers(updatedPlayers);
        toast({ title: "Misafir Silindi", description: `"${nameToDelete}" misafir oyuncu listesinden kaldırıldı.` });
    };

    return (
        <div className="min-h-[100dvh] bg-gradient-to-b from-[#eff6ff] via-[#f7faff] to-[#eef2ff] font-sans text-slate-900 p-4 sm:p-6 md:p-8 pb-28 md:pb-8 relative overflow-x-hidden flex flex-col items-center">
            <div className="max-w-2xl w-full relative z-10">
                <div className="flex flex-wrap items-center justify-between gap-3 mb-6 pb-4 border-b border-slate-200/80">
                    <div className="min-w-0 flex-1">
                        <h1 className="text-xl sm:text-2xl font-black font-headline text-slate-900 tracking-tight flex items-center gap-2.5">
                            <span className="w-9 h-9 rounded-xl bg-indigo-100 border border-indigo-200 text-indigo-600 flex items-center justify-center shrink-0">
                                <Settings className="h-5 w-5" />
                            </span>
                            <span className="break-words leading-tight">Misafir Oyuncular</span>
                        </h1>
                        <p className="text-slate-500 text-sm mt-1 font-semibold">Yarışmalar için arkadaşlarınızı ekleyin.</p>
                    </div>
                     <Button asChild variant="outline" className="border-2 border-slate-200 border-b-[3px] border-b-slate-300 text-slate-700 hover:bg-slate-50 bg-white h-10 px-4 rounded-xl font-extrabold shrink-0">
                        <Link href="/student/yarismalar"><ArrowLeft className="mr-1.5 h-4 w-4" /> Geri</Link>
                    </Button>
                </div>

                <Card className="bg-white border-2 border-slate-200/90 border-b-[5px] border-b-slate-300/80 shadow-sm rounded-3xl overflow-hidden">
                    <CardHeader className="border-b border-slate-100 pb-4 bg-slate-50/70">
                        <CardTitle className="text-lg sm:text-xl font-headline font-black text-slate-900 flex items-center gap-2">
                             <Users className="h-5 w-5 text-indigo-500 shrink-0"/> Oyuncu Havuzu
                        </CardTitle>
                        <CardDescription className="text-slate-500 text-sm font-medium">
                           Bu liste hesabına kaydedilecek ve her yarışmada kullanılabilecek.
                        </CardDescription>
                    </CardHeader>
                    <CardContent className="p-4 sm:p-6">
                        <form onSubmit={handleAddPlayer} className="flex gap-2 sm:gap-3 mb-5 relative z-10">
                            <div className="relative flex-grow min-w-0">
                                <User className="absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4 text-slate-400" />
                                <Input
                                    placeholder="Yeni misafir adı..."
                                    value={newPlayerName}
                                    onChange={(e) => setNewPlayerName(e.target.value)}
                                    className="bg-slate-50 border-2 border-slate-200 text-slate-900 pl-10 h-11 focus-visible:border-indigo-400 rounded-xl font-semibold"
                                />
                            </div>
                            <Button type="submit" disabled={isSaving} className="bg-gradient-to-r from-indigo-500 to-violet-600 border-b-[3px] border-b-indigo-800 hover:brightness-105 text-white font-extrabold h-11 px-4 rounded-xl shrink-0">
                                {isSaving ? <Loader2 className="mr-1.5 h-4 w-4 animate-spin"/> : <UserPlus className="mr-1.5 h-4 w-4" />} Ekle
                            </Button>
                        </form>

                        <div className="bg-slate-50 rounded-2xl border-2 border-slate-200/80 overflow-hidden">
                            <div className="p-3 bg-white border-b border-slate-200/80 text-xs font-extrabold text-slate-500 uppercase tracking-wider flex justify-between items-center">
                                <span>Kayıtlı Oyuncular</span>
                                <span className="bg-indigo-100 text-indigo-800 px-2.5 py-0.5 rounded-full">{players.length}</span>
                            </div>
                            <ScrollArea className="h-[340px] sm:h-[380px] p-2">
                                {isLoading ? (
                                    <div className="flex items-center justify-center h-full text-indigo-500">
                                        <Loader2 className="h-8 w-8 animate-spin" />
                                    </div>
                                ) : players.length > 0 ? (
                                    <div className="space-y-1.5">
                                        {players.map((player) => (
                                            <div key={player} className="flex items-center justify-between gap-2 p-2.5 sm:p-3 bg-white hover:bg-sky-50/50 rounded-xl group transition-colors border border-slate-200/70">
                                                <div className="flex items-center gap-3 min-w-0 flex-1">
                                                    <div className="h-8 w-8 rounded-full bg-indigo-100 flex items-center justify-center border border-indigo-200 text-indigo-700 font-black text-xs shrink-0">
                                                        {player.charAt(0).toUpperCase()}
                                                    </div>
                                                    <span className="font-bold text-slate-800 truncate min-w-0">{player}</span>
                                                </div>
                                                <Button size="icon" variant="ghost" onClick={() => handleDeletePlayer(player)} disabled={isSaving} className="h-9 w-9 text-slate-400 hover:text-rose-600 hover:bg-rose-50 rounded-lg opacity-85 sm:opacity-0 sm:group-hover:opacity-100 transition-opacity shrink-0">
                                                    <Trash2 className="h-4 w-4" />
                                                </Button>
                                            </div>
                                        ))}
                                    </div>
                                ) : (
                                    <div className="flex flex-col items-center justify-center h-full text-slate-400 py-12 gap-2 font-semibold">
                                        <Users className="h-10 w-10 opacity-30"/>
                                        <p>Henüz misafir oyuncu eklenmedi.</p>
                                    </div>
                                )}
                            </ScrollArea>
                        </div>
                    </CardContent>
                </Card>
            </div>
        </div>
    );
}
