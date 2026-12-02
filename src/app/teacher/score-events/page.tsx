'use client';

import { useState, useEffect, useMemo, useCallback } from 'react';
import {
    Table, TableBody, TableCell, TableHead, TableHeader, TableRow,
} from "@/components/ui/table";
import {
    Card, CardContent, CardDescription, CardHeader, CardTitle, CardFooter,
} from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Checkbox } from '@/components/ui/checkbox';
import { Badge } from '@/components/ui/badge';
import { Loader2, DollarSign, Trash2, ArrowLeft, ArrowRight, X, Home, CheckCircle2, AlertCircle, BookOpen, Search } from 'lucide-react';
import { getScoreEvents, deleteScoreEvents, type EnrichedScoreEvent } from './actions';
import { useToast } from '@/hooks/use-toast';
import { format } from 'date-fns';
import { tr } from 'date-fns/locale';
import {
    AlertDialog, AlertDialogAction, AlertDialogCancel, AlertDialogContent, AlertDialogDescription, AlertDialogFooter, AlertDialogHeader, AlertDialogTitle, AlertDialogTrigger,
} from "@/components/ui/alert-dialog";
import { Input } from '@/components/ui/input';
import { cn } from '@/lib/utils';
import Link from 'next/link';
import {
    Select, SelectContent, SelectItem, SelectTrigger, SelectValue,
} from "@/components/ui/select";
import { TeacherShell } from '@/components/teacher-shell';

type SerializableTimestamp = {
    _seconds: number;
    _nanoseconds: number;
} | null;

const GAME_TYPE_CONFIG: Record<string, { label: string; color: string }> = {
    // Soru Bankası / Test
    'soru-bankasi': { label: 'Soru Bankası', color: 'bg-indigo-950/80 text-indigo-300 border-indigo-500/30' },
    'Soru Bankası': { label: 'Soru Bankası', color: 'bg-indigo-950/80 text-indigo-300 border-indigo-500/30' },
    'test': { label: 'Soru Bankası (Test)', color: 'bg-indigo-950/80 text-indigo-300 border-indigo-500/30' },

    // Kim 1000 Puan İster?
    'milyoner-yarismasi': { label: 'Kim 1000 Puan İster?', color: 'bg-amber-950/80 text-amber-300 border-amber-500/30' },
    'Kim 1000 Puan İster?': { label: 'Kim 1000 Puan İster?', color: 'bg-amber-950/80 text-amber-300 border-amber-500/30' },

    // Kelime Avı
    'kelime-avi': { label: 'Kelime Avı', color: 'bg-sky-950/80 text-sky-300 border-sky-500/30' },
    'Kelime Avı': { label: 'Kelime Avı', color: 'bg-sky-950/80 text-sky-300 border-sky-500/30' },
    'Kelime Oyunu': { label: 'Kelime Avı', color: 'bg-sky-950/80 text-sky-300 border-sky-500/30' },

    // İlim Hazinesi
    'ilim-hazinesi': { label: 'İlim Hazinesi', color: 'bg-emerald-950/80 text-emerald-300 border-emerald-500/30' },
    'İlim Hazinesi': { label: 'İlim Hazinesi', color: 'bg-emerald-950/80 text-emerald-300 border-emerald-500/30' },

    // Hedefi Vur
    'hedefi-vur': { label: 'Hedefi Vur', color: 'bg-rose-950/80 text-rose-300 border-rose-500/30' },
    'Hedefi Vur': { label: 'Hedefi Vur', color: 'bg-rose-950/80 text-rose-300 border-rose-500/30' },

    // Adam Asmaca
    'adam-asmaca': { label: 'Adam Asmaca', color: 'bg-orange-950/80 text-orange-300 border-orange-500/30' },
    'Adam Asmaca': { label: 'Adam Asmaca', color: 'bg-orange-950/80 text-orange-300 border-orange-500/30' },

    // Kavram Avı
    'kavram-avi': { label: 'Kavram Avı', color: 'bg-purple-950/80 text-purple-300 border-purple-500/30' },
    'Kavram Avı': { label: 'Kavram Avı', color: 'bg-purple-950/80 text-purple-300 border-purple-500/30' },

    // Cümle Ustası
    'cumle-ustasi': { label: 'Cümle Ustası', color: 'bg-teal-950/80 text-teal-300 border-teal-500/30' },
    'cumle-olusturma': { label: 'Cümle Ustası', color: 'bg-teal-950/80 text-teal-300 border-teal-500/30' },
    'Cümle Oluşturma': { label: 'Cümle Ustası', color: 'bg-teal-950/80 text-teal-300 border-teal-500/30' },
    'Cümle Ustası': { label: 'Cümle Ustası', color: 'bg-teal-950/80 text-teal-300 border-teal-500/30' },

    // Eşleştirme
    'eslestirme': { label: 'Eşleştirme', color: 'bg-blue-950/80 text-blue-300 border-blue-500/30' },
    'Eşleştirme': { label: 'Eşleştirme', color: 'bg-blue-950/80 text-blue-300 border-blue-500/30' },

    // Doğru Yanlış Zinciri
    'dogru-yanlis-zinciri': { label: 'D/Y Zinciri', color: 'bg-cyan-950/80 text-cyan-300 border-cyan-500/30' },
    'Doğru/Yanlış Zinciri': { label: 'D/Y Zinciri', color: 'bg-cyan-950/80 text-cyan-300 border-cyan-500/30' },

    // Bil Bakalım
    'bil-bakalim': { label: 'Bil Bakalım', color: 'bg-violet-950/80 text-violet-300 border-violet-500/30' },
    'Bil Bakalım': { label: 'Bil Bakalım', color: 'bg-violet-950/80 text-violet-300 border-violet-500/30' },

    // Siber Şifre Kırıcı
    'siber-sifre-kirici': { label: 'Siber Şifre Kırıcı', color: 'bg-green-950/80 text-green-300 border-green-500/30' },
    'game_siber_sifre_kirici': { label: 'Siber Şifre Kırıcı', color: 'bg-green-950/80 text-green-300 border-green-500/30' },
    'Siber Şifre Kırıcı': { label: 'Siber Şifre Kırıcı', color: 'bg-green-950/80 text-green-300 border-green-500/30' },

    // Gol Kralı
    'gol-krali': { label: 'Gol Kralı', color: 'bg-emerald-950/80 text-emerald-300 border-emerald-500/30' },
    'Gol Kralı': { label: 'Gol Kralı', color: 'bg-emerald-950/80 text-emerald-300 border-emerald-500/30' },

    // Yazı Tura
    'yazi-tura': { label: 'Yazı Tura', color: 'bg-yellow-950/80 text-yellow-300 border-yellow-500/30' },
    'Yazı Tura': { label: 'Yazı Tura', color: 'bg-yellow-950/80 text-yellow-300 border-yellow-500/30' },

    // Kavram Yarışması
    'kavram-yarismasi': { label: 'Kavram Yarışması', color: 'bg-pink-950/80 text-pink-300 border-pink-500/30' },
    'Kavram Yarışması': { label: 'Kavram Yarışması', color: 'bg-pink-950/80 text-pink-300 border-pink-500/30' },

    // Ders & Konu Tamamlama
    'tamamlama': { label: 'Konu Tamamlama', color: 'bg-amber-900/60 text-amber-200 border-amber-500/40' },
    'topic-completion-reward': { label: 'Konu Tamamlama', color: 'bg-amber-900/60 text-amber-200 border-amber-500/40' },
    'Ders Tamamlama': { label: 'Ders Tamamlama', color: 'bg-amber-900/60 text-amber-200 border-amber-500/40' },

    // Diğer Oyunlar
    'acik-uclu': { label: 'Açık Uçlu', color: 'bg-fuchsia-950/80 text-fuchsia-300 border-fuchsia-500/30' },
    'Açık Uçlu Cevaplama': { label: 'Açık Uçlu', color: 'bg-fuchsia-950/80 text-fuchsia-300 border-fuchsia-500/30' },
    'kutu-ac': { label: 'Kutu Aç', color: 'bg-amber-950/80 text-amber-300 border-amber-500/30' },
    'Kutu Aç': { label: 'Kutu Aç', color: 'bg-amber-950/80 text-amber-300 border-amber-500/30' },
    'balon-avcisi': { label: 'Balon Avcısı', color: 'bg-red-950/80 text-red-300 border-red-500/30' },
    'Balon Avcısı': { label: 'Balon Avcısı', color: 'bg-red-950/80 text-red-300 border-red-500/30' },
    'labirent': { label: 'Labirent', color: 'bg-lime-950/80 text-lime-300 border-lime-500/30' },
    'Labirent': { label: 'Labirent', color: 'bg-lime-950/80 text-lime-300 border-lime-500/30' },
    'ozet-kartlari': { label: 'Özet Kartları', color: 'bg-pink-950/80 text-pink-300 border-pink-500/30' },
    'Özet Okuma (Tinder Modu)': { label: 'Özet Kartları', color: 'bg-pink-950/80 text-pink-300 border-pink-500/30' },
    'uzay-savunmasi': { label: 'Uzay Savunması', color: 'bg-indigo-950/80 text-indigo-300 border-indigo-500/30' },
    'Uzay Savunması': { label: 'Uzay Savunması', color: 'bg-indigo-950/80 text-indigo-300 border-indigo-500/30' },
    'hafiza-kartlari': { label: 'Hafıza Kartları', color: 'bg-purple-950/80 text-purple-300 border-purple-500/30' },
    'Hafıza Kartları': { label: 'Hafıza Kartları', color: 'bg-purple-950/80 text-purple-300 border-purple-500/30' },
    'tornado': { label: 'Tornado', color: 'bg-cyan-950/80 text-cyan-300 border-cyan-500/30' },
    'Tornado': { label: 'Tornado', color: 'bg-cyan-950/80 text-cyan-300 border-cyan-500/30' },
    'dogru-yol-kosucusu': { label: 'Doğru Kapı', color: 'bg-emerald-950/80 text-emerald-300 border-emerald-500/30' },
    'Doğru Yol Koşucusu': { label: 'Doğru Kapı', color: 'bg-emerald-950/80 text-emerald-300 border-emerald-500/30' },
    'dogru-kapi': { label: 'Doğru Kapı', color: 'bg-emerald-950/80 text-emerald-300 border-emerald-500/30' },
    'Doğru Kapı': { label: 'Doğru Kapı', color: 'bg-emerald-950/80 text-emerald-300 border-emerald-500/30' },
    'carkifelek': { label: 'Çarkıfelek', color: 'bg-orange-950/80 text-orange-300 border-orange-500/30' },
    'Çarkıfelek': { label: 'Çarkıfelek', color: 'bg-orange-950/80 text-orange-300 border-orange-500/30' },

    // Öğretmen & Sistem
    'manual_reward': { label: 'Öğretmen Puanı (+)', color: 'bg-emerald-900/60 text-emerald-300 border-emerald-500/40' },
    'manual_penalty': { label: 'Öğretmen Puanı (-)', color: 'bg-rose-900/60 text-rose-300 border-rose-500/40' },
    'daily_bonus': { label: 'Günlük Bonus', color: 'bg-amber-900/60 text-amber-300 border-amber-500/40' },
    'holiday_reward': { label: 'Tatil Ödülü', color: 'bg-violet-900/60 text-violet-300 border-violet-500/40' },
};

export default function ScoreEventsPage() {
    const [events, setEvents] = useState<EnrichedScoreEvent[]>([]);
    const [isLoading, setIsLoading] = useState(true);
    const [isDeleting, setIsDeleting] = useState(false);
    const [selectedEventIds, setSelectedEventIds] = useState<Set<string>>(new Set());
    
    // Filtreler
    const [searchTerm, setSearchTerm] = useState('');
    const [debouncedSearchTerm, setDebouncedSearchTerm] = useState('');
    const [showOnlyExcessiveAttempts, setShowOnlyExcessiveAttempts] = useState(false);
    const [filterGameType, setFilterGameType] = useState<string>('all');
    const [isCapped, setIsCapped] = useState(false);
    
    const { toast } = useToast();
    
    // Pagination
    const [pageCursors, setPageCursors] = useState<(SerializableTimestamp | undefined | null)[]>([null]);
    const [currentPageIndex, setCurrentPageIndex] = useState(0);

    // Debounce arama
    useEffect(() => {
        const handler = setTimeout(() => {
            setDebouncedSearchTerm(searchTerm);
        }, 400);

        return () => clearTimeout(handler);
    }, [searchTerm]);

    // Veri Çekme
    const fetchData = useCallback(async (cursorToUse: SerializableTimestamp | null | undefined, targetPageIndex: number) => {
        setIsLoading(true);
        try {
            const result = await getScoreEvents({ 
                cursor: cursorToUse || null, 
                direction: 'next',
                searchTerm: debouncedSearchTerm,
                showOnlyExcessiveAttempts,
                filterGameType
            });
    
            if (result.success && result.data) {
                setEvents(result.data);
                setIsCapped(!!result.capped);
                
                if (result.lastVisible) {
                    setPageCursors(prev => {
                        const newCursors = [...prev];
                        if (targetPageIndex + 1 >= newCursors.length) {
                             newCursors[targetPageIndex + 1] = result.lastVisible;
                        }
                        return newCursors;
                    });
                }
            } else {
                toast({ title: "Hata", description: result.error || "Veri alınamadı", variant: "destructive" });
                setEvents([]);
            }
        } catch (error) {
            console.error("Fetch error:", error);
            toast({ title: "Kritik Hata", description: "Veri çekilirken bir sorun oluştu.", variant: "destructive" });
        } finally {
            setIsLoading(false);
        }
    }, [debouncedSearchTerm, showOnlyExcessiveAttempts, filterGameType, toast]);

    // Filtre Değişiminde Başa Dön
    useEffect(() => {
        setPageCursors([null]);
        setCurrentPageIndex(0);
        fetchData(null, 0);
    }, [debouncedSearchTerm, showOnlyExcessiveAttempts, filterGameType, fetchData]);

    // Sayfalama
    const handleNextPage = () => {
        const nextIndex = currentPageIndex + 1;
        const nextCursor = pageCursors[nextIndex];
        
        if (nextCursor !== undefined) {
            setCurrentPageIndex(nextIndex);
            fetchData(nextCursor, nextIndex);
        }
    };

    const handlePrevPage = () => {
        if (currentPageIndex > 0) {
            const prevIndex = currentPageIndex - 1;
            const prevCursor = pageCursors[prevIndex];
            
            setCurrentPageIndex(prevIndex);
            fetchData(prevCursor, prevIndex);
        }
    };

    // Seçim ve Silme
    const handleSelect = (id: string) => {
        setSelectedEventIds(prev => {
            const newSet = new Set(prev);
            if (newSet.has(id)) newSet.delete(id);
            else newSet.add(id);
            return newSet;
        });
    };

    const handleSelectAllOnPage = (isChecked: boolean) => {
        if (isChecked) setSelectedEventIds(new Set(events.map(e => e.id)));
        else setSelectedEventIds(new Set());
    };

    const handleDeleteSelected = async () => {
        setIsDeleting(true);
        const result = await deleteScoreEvents(Array.from(selectedEventIds));
        if (result.success) {
            toast({ title: 'Başarılı!', description: 'Seçilen kayıtlar silindi.' });
            setSelectedEventIds(new Set());
            fetchData(pageCursors[currentPageIndex] || null, currentPageIndex);
        } else {
            toast({ title: 'Hata', description: result.error, variant: 'destructive' });
        }
        setIsDeleting(false);
    };

    const isAllOnPageSelected = events.length > 0 && selectedEventIds.size === events.length && events.every(e => selectedEventIds.has(e.id));
    
    const isLastPage = useMemo(() => {
        const itemsPerPage = 20;
        return events.length < itemsPerPage;
    }, [events]);

    return (
        <TeacherShell
            title="Puan Hareketleri"
            subtitle="Sistemdeki tüm etkinlik, test ve oyun puanı kazanma/kaybetme hareketlerini inceleyin."
            icon={<DollarSign className="h-5 w-5" />}
        >
                <Card className="bg-white/95 border border-slate-200 shadow-sm overflow-hidden">
                    <CardHeader className="border-b border-slate-100 pb-4">
                        <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4">
                            <div>
                                <CardTitle className="text-xl font-bold text-slate-900 flex items-center gap-2">
                                    Puan Kayıtları
                                    {isCapped && (
                                        <Badge variant="outline" className="bg-amber-50 text-amber-700 border-amber-200 text-xs">
                                            Son 500 kayıt içinde filtrelendi
                                        </Badge>
                                    )}
                                </CardTitle>
                                <CardDescription className="text-slate-500 mt-1">
                                    Öğrencilerin kazandığı veya öğretmen tarafından eklenen puan geçmişi.
                                </CardDescription>
                            </div>
                            {selectedEventIds.size > 0 && (
                                <AlertDialog>
                                    <AlertDialogTrigger asChild>
                                        <Button variant="destructive" disabled={isDeleting} className="bg-red-600 hover:bg-red-700">
                                            {isDeleting ? <Loader2 className="mr-2 h-4 w-4 animate-spin"/> : <Trash2 className="mr-2 h-4 w-4" />}
                                            {selectedEventIds.size} Kaydı Sil
                                        </Button>
                                    </AlertDialogTrigger>
                                    <AlertDialogContent className="bg-white border-slate-200 text-slate-900">
                                        <AlertDialogHeader>
                                            <AlertDialogTitle className="text-red-600">Emin misiniz?</AlertDialogTitle>
                                            <AlertDialogDescription className="text-slate-600">
                                                Bu işlem geri alınamaz. Seçilen kayıtlar silinecek ve ilgili öğrencilerin puanları otomatik olarak güncellenecektir.
                                            </AlertDialogDescription>
                                        </AlertDialogHeader>
                                        <AlertDialogFooter>
                                            <AlertDialogCancel className="border-slate-200 text-slate-700">İptal</AlertDialogCancel>
                                            <AlertDialogAction onClick={handleDeleteSelected} disabled={isDeleting} className="bg-red-600 hover:bg-red-700 text-white">Evet, Sil</AlertDialogAction>
                                        </AlertDialogFooter>
                                    </AlertDialogContent>
                                </AlertDialog>
                            )}
                        </div>
                        <div className="pt-4 flex flex-col sm:flex-row gap-3">
                            <div className="relative flex-grow">
                                <Search className="absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4 text-slate-400" />
                                <Input 
                                    placeholder="Öğrenci adı, etkinlik veya konu ile ara..."
                                    value={searchTerm}
                                    onChange={(e) => setSearchTerm(e.target.value)}
                                    className="pl-9 bg-white border-slate-200 text-slate-900 placeholder:text-slate-400"
                                />
                            </div>
                            
                            {/* ETKİNLİK TÜRÜ FİLTRESİ */}
                            <Select value={filterGameType} onValueChange={setFilterGameType}>
                                <SelectTrigger className="w-full sm:w-[220px] bg-white border-slate-200 text-slate-800">
                                    <SelectValue placeholder="Etkinlik Türü" />
                                </SelectTrigger>
                                <SelectContent className="bg-white border-slate-200 text-slate-800 max-h-[350px]">
                                    <SelectItem value="all">Tüm Etkinlikler</SelectItem>
                                    <SelectItem value="soru-bankasi">📝 Soru Bankası / Test</SelectItem>
                                    <SelectItem value="milyoner-yarismasi">💰 Kim 1000 Puan İster?</SelectItem>
                                    <SelectItem value="kelime-avi">🔍 Kelime Avı</SelectItem>
                                    <SelectItem value="ilim-hazinesi">💎 İlim Hazinesi</SelectItem>
                                    <SelectItem value="siber-sifre-kirici">💻 Siber Şifre Kırıcı</SelectItem>
                                    <SelectItem value="hedefi-vur">🎯 Hedefi Vur</SelectItem>
                                    <SelectItem value="adam-asmaca">🔤 Adam Asmaca</SelectItem>
                                    <SelectItem value="kavram-avi">⚡ Kavram Avı</SelectItem>
                                    <SelectItem value="cumle-ustasi">✍️ Cümle Ustası</SelectItem>
                                    <SelectItem value="eslestirme">🧩 Eşleştirme</SelectItem>
                                    <SelectItem value="dogru-yanlis-zinciri">⚡ Doğru / Yanlış Zinciri</SelectItem>
                                    <SelectItem value="bil-bakalim">❓ Bil Bakalım</SelectItem>
                                    <SelectItem value="gol-krali">⚽ Gol Kralı</SelectItem>
                                    <SelectItem value="yazi-tura">🪙 Yazı Tura</SelectItem>
                                    <SelectItem value="kavram-yarismasi">🏆 Kavram Yarışması</SelectItem>
                                    <SelectItem value="tamamlama">🎖️ Ders / Konu Tamamlama</SelectItem>
                                    <SelectItem value="acik-uclu">📖 Açık Uçlu</SelectItem>
                                    <SelectItem value="kutu-ac">🎁 Kutu Aç</SelectItem>
                                    <SelectItem value="balon-avcisi">🎈 Balon Avcısı</SelectItem>
                                    <SelectItem value="labirent">🌀 Labirent</SelectItem>
                                    <SelectItem value="ozet-kartlari">🃏 Özet Kartları</SelectItem>
                                    <SelectItem value="hafiza-kartlari">🧠 Hafıza Kartları</SelectItem>
                                    <SelectItem value="tornado">🌪️ Tornado</SelectItem>
                                    <SelectItem value="dogru-yol-kosucusu">🚪 Doğru Kapı</SelectItem>
                                    <SelectItem value="carkifelek">🎡 Çarkıfelek</SelectItem>
                                    <SelectItem value="manual_reward">⭐ Öğretmen Puanı (Ödül)</SelectItem> 
                                    <SelectItem value="manual_penalty">⚠️ Öğretmen Puanı (Ceza)</SelectItem>
                                    <SelectItem value="daily_bonus">📅 Günlük Bonus</SelectItem>
                                    <SelectItem value="holiday_reward">🎉 Tatil Ödülü</SelectItem>
                                </SelectContent>
                            </Select>

                            <Button 
                                variant={showOnlyExcessiveAttempts ? "default" : "outline"}
                                className={cn("border-slate-200", showOnlyExcessiveAttempts ? "bg-purple-600 hover:bg-purple-700 text-white" : "bg-white text-slate-700 hover:bg-slate-50")}
                                onClick={() => setShowOnlyExcessiveAttempts(!showOnlyExcessiveAttempts)}
                            >
                                <X className="h-4 w-4 mr-2"/> Fazla Denemeler (&gt;10)
                            </Button>
                        </div>
                    </CardHeader>

                    <CardContent className="p-0">
                        <div className="overflow-x-auto">
                            <Table className="text-slate-800">
                                <TableHeader className="bg-slate-50">
                                    <TableRow className="border-slate-200 hover:bg-transparent">
                                        <TableHead className="w-[50px] border-r border-slate-100">
                                            <Checkbox
                                                checked={isAllOnPageSelected}
                                                onCheckedChange={(checked) => handleSelectAllOnPage(checked as boolean)}
                                            />
                                        </TableHead>
                                        <TableHead className="text-slate-700 font-bold">Öğrenci</TableHead>
                                        <TableHead className="text-slate-700 font-bold">Puan</TableHead>
                                        <TableHead className="text-slate-700 font-bold">Durum</TableHead>
                                        <TableHead className="text-slate-700 font-bold">Etkinlik</TableHead>
                                        <TableHead className="text-slate-700 font-bold min-w-[280px]">Konu / Açıklama</TableHead>
                                        <TableHead className="text-right text-slate-700 font-bold">Tarih</TableHead>
                                    </TableRow>
                                </TableHeader>
                                <TableBody>
                                    {isLoading ? (
                                        <TableRow>
                                            <TableCell colSpan={7} className="h-48 text-center text-indigo-600">
                                                <Loader2 className="h-8 w-8 animate-spin mx-auto" />
                                                <span className='mt-2 block'>Kayıtlar yükleniyor...</span>
                                            </TableCell>
                                        </TableRow>
                                    ) : events.length > 0 ? (
                                        events.map((event) => {
                                            const cfg = GAME_TYPE_CONFIG[event.normalizedGameType] || 
                                                        GAME_TYPE_CONFIG[event.gameType] || 
                                                        { label: event.gameType || 'Etkinlik', color: 'bg-slate-100 text-slate-700 border-slate-200' };

                                            return (
                                                <TableRow key={event.id} data-state={selectedEventIds.has(event.id) && "selected"} className="border-slate-100 hover:bg-indigo-50/40 transition-colors group">
                                                    <TableCell className="border-r border-slate-100">
                                                        <Checkbox
                                                            checked={selectedEventIds.has(event.id)}
                                                            onCheckedChange={() => handleSelect(event.id)}
                                                        />
                                                    </TableCell>
                                                    <TableCell className="font-medium text-slate-900 whitespace-nowrap">
                                                        {event.userId ? (
                                                            <Link href={`/teacher/students/${event.userId}`} className="text-indigo-700 hover:underline font-semibold">
                                                                {event.userName || 'Bilinmeyen Kullanıcı'}
                                                            </Link>
                                                        ) : (
                                                            event.userName || 'Bilinmeyen Kullanıcı'
                                                        )}
                                                    </TableCell>
                                                    <TableCell className={`font-bold text-lg whitespace-nowrap ${event.points >= 0 ? 'text-emerald-600' : 'text-red-600'}`}>
                                                        {event.points > 0 ? `+${event.points}` : event.points}
                                                    </TableCell>
                                                    
                                                    <TableCell>
                                                        {event.completed === true ? (
                                                            <Badge variant="outline" className="bg-emerald-50 text-emerald-700 border-emerald-200 whitespace-nowrap">
                                                                <CheckCircle2 className="w-3 h-3 mr-1" /> Başarılı
                                                            </Badge>
                                                        ) : event.completed === false ? (
                                                            <Badge variant="outline" className="bg-red-50 text-red-700 border-red-200 whitespace-nowrap">
                                                                <AlertCircle className="w-3 h-3 mr-1" /> Başarısız
                                                            </Badge>
                                                        ) : (
                                                            <span className="text-slate-400 text-xs">-</span>
                                                        )}
                                                    </TableCell>

                                                    <TableCell>
                                                        <Badge variant="outline" className="font-bold text-xs px-2.5 py-0.5 bg-indigo-50 text-indigo-700 border-indigo-200 whitespace-nowrap">
                                                            {cfg.label}
                                                        </Badge>
                                                    </TableCell>
                                                    
                                                    <TableCell className="py-3">
                                                        <div className="flex flex-col">
                                                            <span className="font-semibold text-sm text-slate-900 leading-snug">
                                                                {event.displayTitle}
                                                                {event.attemptNumber && event.attemptNumber > 1 && (
                                                                    <span className={cn(
                                                                        "text-xs ml-2 font-semibold px-1.5 py-0.5 rounded border inline-block",
                                                                        event.attemptNumber > 10 
                                                                            ? "bg-red-50 text-red-700 border-red-200" 
                                                                            : "bg-slate-100 text-slate-600 border-slate-200"
                                                                    )}>
                                                                        {event.attemptNumber}. deneme
                                                                    </span>
                                                                )}
                                                            </span>
                                                            {event.displaySub && (
                                                                <span className="text-[11px] text-slate-500 mt-0.5 flex items-center gap-1 font-medium">
                                                                    <BookOpen className="w-3 h-3 text-purple-600 flex-shrink-0" />
                                                                    {event.displaySub}
                                                                </span>
                                                            )}
                                                        </div>
                                                    </TableCell>
                                                    
                                                    <TableCell className="text-right text-xs text-slate-500 whitespace-nowrap">
                                                        {format(new Date(event.timestamp), 'dd.MM.yyyy HH:mm', { locale: tr })}
                                                    </TableCell>
                                                </TableRow>
                                            );
                                        })
                                    ) : (
                                        <TableRow>
                                            <TableCell colSpan={7} className="h-24 text-center text-slate-500 italic">Hiç puan hareketi bulunamadı.</TableCell>
                                        </TableRow>
                                    )}
                                </TableBody>
                            </Table>
                        </div>
                    </CardContent>
                    <CardFooter className="flex justify-end p-4 border-t border-slate-100 bg-slate-50/70">
                        <div className="flex items-center gap-2">
                            <Button variant="outline" size="sm" onClick={handlePrevPage} disabled={currentPageIndex === 0 || isLoading}>
                                <ArrowLeft className="mr-2 h-4 w-4"/> Önceki
                            </Button>
                            <span className="text-sm font-bold text-slate-600">Sayfa {currentPageIndex + 1}</span>
                            <Button variant="outline" size="sm" onClick={handleNextPage} disabled={isLastPage || isLoading}>
                                Sonraki <ArrowRight className="ml-2 h-4 w-4"/>
                            </Button>
                        </div>
                    </CardFooter>
                </Card>
        </TeacherShell>
    );
}
