'use client';

import { useState, useEffect, useCallback } from 'react';
import { getArchivedSeasons } from './actions';
import { Loader2, Trophy, Crown, Award, Medal, Settings } from 'lucide-react';
import { Accordion, AccordionContent, AccordionItem, AccordionTrigger } from '@/components/ui/accordion';
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from '@/components/ui/table';
import { UserAvatar } from '@/components/user-avatar';
import { TeacherShell } from '@/components/teacher-shell';
import { LeaderboardSettingsPanel } from '@/components/leaderboard-settings';
import { format } from 'date-fns';
import { tr } from 'date-fns/locale';

type ArchivedSeason = {
    id: string;
    seasonName: string;
    createdAt: string;
    leaderboard: {
        uid: string;
        displayName: string;
        class: string;
        score: number;
        avatar?: string;
    }[];
};

export default function ArchivedSeasonsPage() {
    const [seasons, setSeasons] = useState<ArchivedSeason[]>([]);
    const [isLoading, setIsLoading] = useState(true);

    const fetchData = useCallback(async () => {
        setIsLoading(true);
        const data = await getArchivedSeasons();
        setSeasons(data);
        setIsLoading(false);
    }, []);

    useEffect(() => {
        fetchData();
    }, [fetchData]);

    return (
        <TeacherShell
            title="Sezon & Liderlik Yönetimi"
            subtitle="Aktif sezonu, tarihleri, duyuruları yönetin ve geçmiş şampiyonları inceleyin."
            badge="Sezonlar"
            icon={<Trophy className="h-5 w-5" />}
        >
            <div className="space-y-8">
                <section className="bg-white border-2 border-slate-200 border-b-[4px] rounded-3xl p-4 sm:p-6 shadow-sm">
                    <div className="flex items-center gap-2.5 mb-4">
                        <div className="w-9 h-9 rounded-xl bg-indigo-100 text-indigo-600 flex items-center justify-center shrink-0">
                            <Settings className="w-5 h-5" />
                        </div>
                        <div>
                            <h2 className="text-lg font-headline font-black text-slate-900 leading-tight">
                                Liderlik Ayarları
                            </h2>
                            <p className="text-xs text-slate-500 font-semibold">
                                Sezon adı, geri sayım tarihi, tatil modu, puan eşitleme ve duyurular
                            </p>
                        </div>
                    </div>
                    <LeaderboardSettingsPanel active={true} onSettingsChange={fetchData} />
                </section>

                <section className="space-y-4">
                    <h2 className="text-lg font-headline font-black text-slate-900 flex items-center gap-2 px-1">
                        <Award className="w-5 h-5 text-amber-500" /> Şampiyonlar Arşivi
                    </h2>
                    {isLoading ? (
                        <div className="flex h-64 items-center justify-center rounded-3xl bg-white border-2 border-slate-200">
                            <Loader2 className="h-10 w-10 animate-spin text-sky-500" />
                        </div>
                    ) : seasons.length > 0 ? (
                        <Accordion type="single" collapsible defaultValue={seasons[0]?.id} className="w-full space-y-4">
                            {seasons.map((season) => {
                                const dateLabel = season.createdAt
                                    ? (() => {
                                          try {
                                              return format(new Date(season.createdAt), 'd MMM yyyy', { locale: tr });
                                          } catch {
                                              return '';
                                          }
                                      })()
                                    : '';
                                return (
                                    <AccordionItem
                                        key={season.id}
                                        value={season.id}
                                        className="border-2 border-slate-200 border-b-[4px] rounded-3xl bg-white overflow-hidden shadow-sm"
                                    >
                                        <AccordionTrigger className="px-5 py-4 text-base sm:text-lg font-extrabold text-slate-900 hover:no-underline hover:bg-slate-50 transition-colors">
                                            <div className="flex items-center gap-3 text-left">
                                                <div className="w-9 h-9 rounded-xl bg-amber-100 text-amber-600 flex items-center justify-center shrink-0">
                                                    <Award className="h-5 w-5" />
                                                </div>
                                                <div>
                                                    <div>{season.seasonName}</div>
                                                    {dateLabel && (
                                                        <div className="text-xs font-semibold text-slate-500">{dateLabel}</div>
                                                    )}
                                                </div>
                                            </div>
                                        </AccordionTrigger>
                                        <AccordionContent className="p-0 border-t border-slate-100">
                                            <div className="overflow-x-auto">
                                                <Table>
                                                    <TableHeader className="bg-slate-50">
                                                        <TableRow>
                                                            <TableHead className="w-20 text-center font-bold text-slate-600">Sıra</TableHead>
                                                            <TableHead className="font-bold text-slate-600">Öğrenci</TableHead>
                                                            <TableHead className="font-bold text-slate-600">Sınıf</TableHead>
                                                            <TableHead className="text-right font-bold text-slate-600">Skor</TableHead>
                                                        </TableRow>
                                                    </TableHeader>
                                                    <TableBody>
                                                        {season.leaderboard.map((player, index) => (
                                                            <TableRow key={player.uid} className="hover:bg-slate-50/70">
                                                                <TableCell className="text-center font-bold">
                                                                    {index === 0 && <Crown className="h-5 w-5 text-amber-500 mx-auto" />}
                                                                    {index === 1 && <Medal className="h-5 w-5 text-slate-400 mx-auto" />}
                                                                    {index === 2 && <Medal className="h-5 w-5 text-orange-400 mx-auto" />}
                                                                    {index > 2 && <span className="text-sm text-slate-500">{index + 1}</span>}
                                                                </TableCell>
                                                                <TableCell>
                                                                    <div className="flex items-center gap-3">
                                                                        <UserAvatar user={player} className="w-8 h-8 border border-slate-200" />
                                                                        <span className="font-bold text-slate-800">{player.displayName}</span>
                                                                    </div>
                                                                </TableCell>
                                                                <TableCell className="text-slate-600 font-medium">{player.class}</TableCell>
                                                                <TableCell className="text-right font-mono text-base font-black text-emerald-600">
                                                                    {player.score.toLocaleString()} XP
                                                                </TableCell>
                                                            </TableRow>
                                                        ))}
                                                    </TableBody>
                                                </Table>
                                            </div>
                                        </AccordionContent>
                                    </AccordionItem>
                                );
                            })}
                        </Accordion>
                    ) : (
                        <div className="text-center py-16 border-2 border-dashed border-slate-300 bg-white rounded-3xl">
                            <Trophy className="h-14 w-14 mx-auto text-slate-300 mb-3" />
                            <p className="text-lg font-extrabold text-slate-700">Henüz arşivlenmiş sezon bulunmuyor.</p>
                            <p className="text-sm text-slate-500 mt-1">Bir sezon finali yaptığınızda sonuçlar burada görünecektir.</p>
                        </div>
                    )}
                </section>
            </div>
        </TeacherShell>
    );
}
