'use client';

import { useState, useEffect, useMemo, useCallback } from 'react';
import Link from 'next/link';
import {
  Crown, Trophy, Users, List, Flame, Search,
  ChevronLeft, ChevronRight, Loader2, LogIn, School, GraduationCap, LayoutDashboard,
  Megaphone, BellRing, X, Palmtree, PartyPopper, CalendarClock, Home, Sparkles, ArrowLeft, Gem,
} from 'lucide-react';
import { Button } from '@/components/ui/button';
import { cn } from '@/lib/utils';
import { useAuth } from '@/context/auth-context';
import {
  getHallOfFameData, getLiveLeaderboard, type HallOfFamePeriod, getAnnouncements,
  getLeaderboardSettings,
} from '@/app/leaderboard/actions';
import type { UserProfile } from '@/lib/types';
import { UserAvatar } from '@/components/user-avatar';
import { StudentSidebar } from '@/components/student-sidebar';
import { LeaderboardSettingsDialog } from '@/components/leaderboard-settings';
import { Badge } from '@/components/ui/badge';
import { Tabs, TabsContent, TabsList, TabsTrigger } from '@/components/ui/tabs';
import {
  Dialog, DialogContent, DialogDescription, DialogHeader, DialogTitle, DialogTrigger,
} from '@/components/ui/dialog';
import { Input } from '@/components/ui/input';
import { format } from 'date-fns';
import { tr } from 'date-fns/locale';

const ITEMS_PER_PAGE = 20;

// --- YARDIMCI ARAYÜZ BİLEŞENLERİ ---
const PaginationControls = ({
  currentPage,
  totalPages,
  onPageChange,
}: {
  currentPage: number;
  totalPages: number;
  onPageChange: (page: number) => void;
}) => {
  if (totalPages <= 1) return null;
  return (
    <div className="flex items-center justify-center gap-3 mt-6">
      <Button
        variant="outline"
        size="sm"
        onClick={() => onPageChange(currentPage - 1)}
        disabled={currentPage === 1}
        className="bg-white border-2 border-slate-200 border-b-[3px] text-slate-700 hover:bg-sky-50 hover:border-sky-300 rounded-xl font-extrabold h-9 px-3"
      >
        <ChevronLeft className="h-4 w-4 mr-1" /> Önceki
      </Button>
      <div className="flex items-center gap-1.5 text-xs sm:text-sm font-extrabold text-slate-500 bg-white px-4 py-1.5 rounded-xl border-2 border-slate-200 shadow-2xs tabular-nums">
        <span className="text-slate-900">{currentPage}</span>
        <span className="text-slate-300">/</span>
        <span>{totalPages}</span>
      </div>
      <Button
        variant="outline"
        size="sm"
        onClick={() => onPageChange(currentPage + 1)}
        disabled={currentPage === totalPages}
        className="bg-white border-2 border-slate-200 border-b-[3px] text-slate-700 hover:bg-sky-50 hover:border-sky-300 rounded-xl font-extrabold h-9 px-3"
      >
        Sonraki <ChevronRight className="h-4 w-4 ml-1" />
      </Button>
    </div>
  );
};

const RankBadge = ({ rank }: { rank: number }) => {
  if (rank === 1) {
    return (
      <div className="flex items-center justify-center w-9 h-9 rounded-xl bg-gradient-to-br from-amber-300 via-yellow-400 to-amber-500 border-2 border-amber-200 shadow-sm text-amber-950 font-black text-sm shrink-0">
        <Crown className="h-5 w-5 fill-amber-900/20" />
      </div>
    );
  }
  if (rank === 2) {
    return (
      <div className="flex items-center justify-center w-9 h-9 rounded-xl bg-gradient-to-br from-slate-200 via-slate-300 to-slate-400 border-2 border-slate-100 shadow-sm text-slate-800 font-black text-sm shrink-0">
        2
      </div>
    );
  }
  if (rank === 3) {
    return (
      <div className="flex items-center justify-center w-9 h-9 rounded-xl bg-gradient-to-br from-orange-300 via-amber-500 to-orange-600 border-2 border-orange-200 shadow-sm text-white font-black text-sm shrink-0">
        3
      </div>
    );
  }
  return (
    <div className="flex items-center justify-center w-9 h-9 rounded-xl bg-slate-100 text-slate-600 font-black text-xs sm:text-sm border-2 border-slate-200/80 shrink-0 tabular-nums">
      {rank}
    </div>
  );
};

const PODIUM_RANK_CONFIG = {
  1: {
    orderClass: 'order-2 z-10',
    avatarClass: 'w-16 h-16 sm:w-22 sm:h-22 shadow-lg mx-auto',
    fallbackRing: 'ring-4 ring-amber-400',
    badgeClass: 'bg-gradient-to-r from-amber-500 to-orange-500 px-2.5 shadow-sm',
    subTextClass: 'text-amber-700 font-extrabold',
    pedestalClass: 'h-32 sm:h-36 bg-gradient-to-b from-amber-50 via-amber-100/90 to-yellow-200/80 border-amber-400 shadow-md',
    scorePillClass: 'bg-white border-amber-300 text-amber-900 text-xs sm:text-base shadow-2xs',
    gemClass: 'w-3.5 h-3.5 sm:w-4 sm:h-4 text-amber-500 fill-amber-400',
    labelText: 'Lider XP',
    labelClass: 'text-amber-700 font-black',
    delayClass: '',
    frameSize: 'lg' as const,
  },
  2: {
    orderClass: 'order-1',
    avatarClass: 'w-14 h-14 sm:w-18 sm:h-18 shadow-md mx-auto',
    fallbackRing: 'ring-4 ring-slate-300',
    badgeClass: 'bg-slate-600 px-2 shadow-xs',
    subTextClass: 'text-slate-500 font-bold',
    pedestalClass: 'h-24 sm:h-28 bg-gradient-to-b from-white via-slate-50 to-slate-200/90 border-slate-300 shadow-sm',
    scorePillClass: 'bg-slate-100 border-slate-300 text-slate-800 text-xs sm:text-sm',
    gemClass: 'w-3 h-3 sm:w-3.5 sm:h-3.5 text-slate-500',
    labelText: 'XP Puan',
    labelClass: 'text-slate-400 font-extrabold',
    delayClass: 'delay-75',
    frameSize: 'md' as const,
  },
  3: {
    orderClass: 'order-3',
    avatarClass: 'w-14 h-14 sm:w-18 sm:h-18 shadow-md mx-auto',
    fallbackRing: 'ring-4 ring-orange-300',
    badgeClass: 'bg-orange-500 px-2 shadow-xs',
    subTextClass: 'text-orange-700 font-bold',
    pedestalClass: 'h-20 sm:h-24 bg-gradient-to-b from-white via-orange-50 to-orange-100 border-orange-300 shadow-sm',
    scorePillClass: 'bg-white border-orange-200 text-orange-900 text-xs sm:text-sm',
    gemClass: 'w-3 h-3 sm:w-3.5 sm:h-3.5 text-orange-500 fill-orange-400',
    labelText: 'XP Puan',
    labelClass: 'text-orange-600 font-extrabold',
    delayClass: 'delay-150',
    frameSize: 'md' as const,
  },
};

const Podium = ({
  winners,
  currentUserId,
}: {
  winners: UserProfile[];
  currentUserId?: string;
}) => {
  if (!winners || winners.length === 0) {
    return (
      <div className="text-center py-10 text-slate-500 font-semibold bg-white rounded-3xl border-2 border-dashed border-slate-200">
        Henüz sıralama verisi yok.
      </div>
    );
  }

  const slots = ([2, 1, 3] as const).filter((rank) => winners.length >= rank);

  return (
    <div className="flex items-end justify-center gap-2 sm:gap-5 w-full max-w-4xl mx-auto px-1 sm:px-4 pt-7 pb-2">
      {slots.map((rank) => {
        const winner = winners[rank - 1];
        const cfg = PODIUM_RANK_CONFIG[rank];
        return (
          <div
            key={winner.uid || rank}
            className={cn(
              'flex flex-col items-center w-1/3 min-w-0 animate-in slide-in-from-bottom-6 duration-500',
              cfg.orderClass,
              cfg.delayClass
            )}
          >
            <div className="relative mb-2.5">
              {rank === 1 && (
                <div className="absolute -top-6 left-1/2 -translate-x-1/2 z-20">
                  <Crown className="h-6 w-6 sm:h-7 sm:w-7 text-amber-500 fill-amber-400 drop-shadow-sm animate-bounce" />
                </div>
              )}
              <UserAvatar
                user={winner}
                frameSize={cfg.frameSize}
                className={cn(cfg.avatarClass, !winner.equippedFrameUrl && cfg.fallbackRing)}
              />
              <span
                className={cn(
                  'absolute -bottom-2 left-1/2 -translate-x-1/2 z-20 text-white text-[10px] font-black py-0.5 rounded-full border-2 border-white',
                  cfg.badgeClass
                )}
              >
                {rank}.
              </span>
            </div>
            <div className="text-center w-full px-1 mt-1">
              <p className={cn('text-slate-900 font-black truncate', rank === 1 ? 'text-xs sm:text-base' : 'text-xs sm:text-sm')}>
                {winner.displayName}
                {currentUserId === winner.uid && ' (Sen)'}
              </p>
              <p className={cn('text-[10px] sm:text-xs truncate', cfg.subTextClass)}>
                {winner.class || 'Öğrenci'}
              </p>
            </div>
            <div
              className={cn(
                'w-full rounded-t-2xl sm:rounded-t-3xl mt-2.5 flex flex-col items-center justify-center border-2 border-b-0 px-2',
                cfg.pedestalClass
              )}
            >
              <span
                className={cn(
                  'inline-flex items-center gap-1 border px-2 sm:px-3 py-1 rounded-xl font-black tabular-nums',
                  cfg.scorePillClass
                )}
              >
                <Gem className={cn('shrink-0', cfg.gemClass)} />
                {(winner.score || 0).toLocaleString('tr-TR')}
              </span>
              <span className={cn('text-[9px] uppercase tracking-wider mt-1', cfg.labelClass)}>
                {cfg.labelText}
              </span>
            </div>
          </div>
        );
      })}
    </div>
  );
};

const LeaderboardRow = ({
  user,
  index,
  isCurrentUser,
}: {
  user: UserProfile;
  index: number;
  isCurrentUser?: boolean;
}) => (
  <div
    className={cn(
      'group relative flex items-center gap-3 sm:gap-4 p-3 sm:p-4 bg-white rounded-2xl border-2 border-b-[4px] transition-all hover:-translate-y-0.5 overflow-hidden shadow-2xs',
      isCurrentUser
        ? 'border-violet-400 border-b-violet-500 bg-violet-50/40 ring-2 ring-violet-200/70'
        : 'border-slate-200/90 border-b-slate-300/80 hover:border-sky-300'
    )}
  >
    <RankBadge rank={index + 1} />
    <UserAvatar user={user} frameSize="sm" className="h-10 w-10 sm:h-11 sm:w-11 text-sm shrink-0" />
    <div className="flex-grow min-w-0">
      <div className="flex items-center gap-1.5">
        <span className="font-extrabold text-slate-900 group-hover:text-sky-700 transition-colors truncate text-sm sm:text-base">
          {user.displayName}
        </span>
        {isCurrentUser && (
          <span className="bg-violet-600 text-white text-[9px] font-black px-1.5 py-0.5 rounded-md uppercase tracking-wide shrink-0">
            Sen
          </span>
        )}
      </div>
      <div className="flex items-center gap-1.5 mt-0.5 flex-wrap">
        <Badge
          variant="secondary"
          className="text-[10px] py-0 px-2 h-5 bg-sky-50 text-sky-700 border border-sky-200 font-bold"
        >
          {user.class || 'Sınıfsız'}
        </Badge>
        {user.schoolName && (
          <span className="text-[11px] text-slate-500 font-semibold truncate max-w-[160px] hidden sm:inline">
            {user.schoolName}
          </span>
        )}
      </div>
    </div>
    <div className="text-right shrink-0">
      <div className="inline-flex items-center gap-1 bg-amber-50 border border-amber-200/90 px-2.5 py-1 rounded-xl">
        <Gem className="w-3.5 h-3.5 text-amber-500 fill-amber-400 shrink-0" />
        <span className="font-black text-amber-900 text-sm sm:text-base tabular-nums">
          {(user.score || 0).toLocaleString('tr-TR')}
        </span>
      </div>
      <div className="text-[9px] text-slate-400 uppercase tracking-wider font-extrabold mt-0.5">
        Toplam XP
      </div>
    </div>
  </div>
);

const GroupLeaderboardRow = ({
  item,
  index,
  onClick,
  type,
}: {
  item: any;
  index: number;
  onClick: () => void;
  type: 'school' | 'grade' | 'branch';
}) => (
  <div
    onClick={onClick}
    className="group relative flex items-center gap-3 sm:gap-4 p-3.5 sm:p-4 bg-white hover:bg-sky-50/40 rounded-2xl border-2 border-slate-200/90 border-b-[4px] border-b-slate-300/80 hover:border-sky-300 transition-all hover:-translate-y-0.5 cursor-pointer overflow-hidden shadow-2xs"
  >
    <RankBadge rank={index + 1} />
    <div
      className={cn(
        'h-11 w-11 sm:h-12 sm:w-12 rounded-2xl border-2 flex items-center justify-center shrink-0 shadow-xs transition-colors',
        type === 'school'
          ? 'bg-violet-50 border-violet-200 text-violet-600'
          : type === 'grade'
            ? 'bg-sky-50 border-sky-200 text-sky-600'
            : 'bg-emerald-50 border-emerald-200 text-emerald-600'
      )}
    >
      {type === 'school' && <School className="h-5 w-5 sm:h-6 sm:w-6" />}
      {type === 'grade' && <GraduationCap className="h-5 w-5 sm:h-6 sm:w-6" />}
      {type === 'branch' && <LayoutDashboard className="h-5 w-5 sm:h-6 sm:w-6" />}
    </div>
    <div className="flex-grow min-w-0">
      <div className="flex items-center gap-1.5">
        <span className="font-black text-slate-900 text-sm sm:text-lg truncate">{item.name}</span>
        <ChevronRight className="h-4 w-4 text-slate-400 group-hover:text-sky-600 group-hover:translate-x-0.5 transition-all shrink-0" />
      </div>
      <div className="flex items-center gap-2 mt-0.5">
        <Badge
          variant="secondary"
          className="text-[10px] py-0 px-2 h-5 bg-slate-100 text-slate-600 border border-slate-200 font-bold"
        >
          {item.studentCount} Öğrenci
        </Badge>
      </div>
    </div>
    <div className="text-right shrink-0">
      <div className="font-black text-slate-900 text-base sm:text-xl tabular-nums">
        {item.score.toLocaleString('tr-TR')}
      </div>
      <div className="flex items-center justify-end gap-1 text-[10px] text-amber-600 uppercase tracking-wider font-extrabold">
        <Flame className="h-3 w-3 text-orange-500 fill-orange-500" /> Toplam XP
      </div>
    </div>
  </div>
);

// --- ŞEREF KÜRSÜSÜ KARTI ---
function HallOfFameCard({ period }: { period: HallOfFamePeriod }) {
  return (
    <Dialog>
      <DialogTrigger asChild>
        <div className="group relative bg-white border-2 border-slate-200/90 border-b-[5px] border-b-slate-300/80 rounded-3xl overflow-hidden hover:border-amber-300 transition-all hover:-translate-y-1 duration-200 cursor-pointer shadow-sm">
          <div className="bg-gradient-to-r from-amber-400 via-orange-500 to-amber-500 p-4 flex items-center justify-between text-white">
            <span className="font-black uppercase tracking-wider text-sm truncate pr-2">
              {period.periodName}
            </span>
            <div className="w-8 h-8 rounded-xl bg-white/20 border border-white/30 flex items-center justify-center shrink-0">
              <Trophy className="h-4 w-4 text-white" />
            </div>
          </div>
          <div className="p-4 space-y-3">
            {period.winners.slice(0, 3).map((winner, rank) => (
              <div
                key={rank}
                className="flex items-center gap-3 bg-slate-50/80 border border-slate-200/70 rounded-2xl p-2"
              >
                <div
                  className={cn(
                    'w-7 h-7 rounded-xl flex items-center justify-center font-black text-xs shrink-0',
                    rank === 0
                      ? 'bg-amber-400 text-amber-950 shadow-2xs'
                      : rank === 1
                        ? 'bg-slate-300 text-slate-800'
                        : 'bg-orange-400 text-white'
                  )}
                >
                  {rank + 1}
                </div>
                <UserAvatar user={winner} frameSize="sm" className="h-8 w-8 shrink-0" />
                <div className="min-w-0 flex-1">
                  <div className="text-slate-900 font-extrabold text-sm truncate">
                    {winner.displayName}
                  </div>
                  <div className="text-[11px] text-amber-700 font-black tabular-nums">
                    {winner.score.toLocaleString('tr-TR')} XP
                  </div>
                </div>
              </div>
            ))}
            {period.winners.length > 3 ? (
              <div className="text-center text-xs text-slate-500 font-bold pt-2 border-t border-slate-100 group-hover:text-amber-600 transition-colors flex items-center justify-center gap-1.5">
                <List className="h-3.5 w-3.5" />+ {period.winners.length - 3} öğrenci daha (Tümünü Gör)
              </div>
            ) : (
              <div className="text-center text-[11px] font-bold text-slate-400 pt-1">
                Detaylar için tıkla
              </div>
            )}
          </div>
        </div>
      </DialogTrigger>
      <DialogContent className="bg-white border-2 border-slate-200 text-slate-900 sm:max-w-xl max-h-[82vh] overflow-y-auto rounded-3xl">
        <DialogHeader>
          <DialogTitle className="flex items-center gap-2 text-amber-600 font-headline font-black text-xl">
            <Trophy className="h-5 w-5" />
            {period.periodName} - Liderlik Tablosu
          </DialogTitle>
          <DialogDescription className="text-slate-500 font-semibold">
            Bu dönemin en başarılı öğrencileri.
          </DialogDescription>
        </DialogHeader>
        <div className="space-y-2.5 mt-3">
          {period.winners.map((winner, index) => (
            <LeaderboardRow key={index} user={winner} index={index} />
          ))}
        </div>
      </DialogContent>
    </Dialog>
  );
}

function CountdownTimer({ targetDate }: { targetDate: string }) {
  const [timeLeft, setTimeLeft] = useState({ days: 0, hours: 0, minutes: 0, seconds: 0 });
  useEffect(() => {
    if (!targetDate) return;
    const calculate = () => {
      const now = Date.now();
      const target = new Date(targetDate).getTime();
      const diff = target - now;
      if (diff > 0) {
        setTimeLeft({
          days: Math.floor(diff / (1000 * 60 * 60 * 24)),
          hours: Math.floor((diff % (1000 * 60 * 60 * 24)) / (1000 * 60 * 60)),
          minutes: Math.floor((diff % (1000 * 60 * 60)) / (1000 * 60)),
          seconds: Math.floor((diff % (1000 * 60)) / 1000),
        });
      } else {
        setTimeLeft({ days: 0, hours: 0, minutes: 0, seconds: 0 });
      }
    };
    calculate();
    const timer = setInterval(calculate, 1000);
    return () => clearInterval(timer);
  }, [targetDate]);

  const boxes = [
    { label: 'Gün', value: timeLeft.days, highlight: false },
    { label: 'Saat', value: timeLeft.hours, highlight: false },
    { label: 'Dak', value: timeLeft.minutes, highlight: false },
    { label: 'San', value: timeLeft.seconds, highlight: true },
  ];

  return (
    <div className="flex gap-2 text-center justify-center sm:justify-start">
      {boxes.map((box) => (
        <div
          key={box.label}
          className="bg-white/20 backdrop-blur-md p-2 sm:p-2.5 rounded-2xl min-w-[52px] sm:min-w-[60px] border border-white/30"
        >
          <div
            className={cn(
              'text-lg sm:text-2xl font-black tabular-nums leading-none',
              box.highlight ? 'text-amber-200' : 'text-white'
            )}
          >
            {box.value}
          </div>
          <div className="text-[9px] sm:text-[10px] text-white/85 uppercase font-extrabold mt-1">
            {box.label}
          </div>
        </div>
      ))}
    </div>
  );
}

function SeasonInfoWidget({ settings, myRank, myScore }: { settings: any; myRank: number | null; myScore?: number }) {
  const [mounted, setMounted] = useState(false);
  useEffect(() => setMounted(true), []);
  if (!mounted) return null;

  const now = new Date();
  const startDate =
    settings.seasonStartDate && !isNaN(Date.parse(settings.seasonStartDate))
      ? new Date(settings.seasonStartDate)
      : null;
  const endDate =
    settings.seasonEndDate && !isNaN(Date.parse(settings.seasonEndDate))
      ? new Date(settings.seasonEndDate)
      : null;

  let status: 'active' | 'holiday' | 'upcoming' | 'ended' = 'active';
  if (settings.holidayMode) status = 'holiday';
  else if (startDate && now < startDate) status = 'upcoming';
  else if (endDate && now > endDate) status = 'ended';

  let targetDate = endDate;
  let title = settings.seasonName || 'Liderlik Tablosu';
  let subtitle = 'Görevleri tamamla, oyunlarla XP topla ve kürsüde yerini al!';
  let icon = <Trophy className="h-7 w-7 text-amber-200" />;
  let gradientClass =
    'from-amber-400 via-orange-500 to-rose-500 border-amber-300/60 border-b-orange-700/60 shadow-[0_14px_34px_-12px_rgba(245,158,11,0.42)]';

  if (status === 'holiday') {
    title = 'TATİL KUPASI';
    subtitle = settings.holidayMessage || 'İyi tatiller! Yeni sezon yakında başlıyor.';
    targetDate = startDate && startDate > now ? startDate : null;
    icon = <PartyPopper className="h-7 w-7 text-amber-200" />;
    gradientClass =
      'from-orange-500 via-amber-500 to-rose-500 border-orange-300/60 border-b-rose-700/60 shadow-[0_14px_34px_-12px_rgba(249,115,22,0.4)]';
  } else if (status === 'upcoming') {
    targetDate = startDate;
    subtitle = 'Yeni sezonun başlamasına kalan süre:';
    gradientClass =
      'from-sky-500 via-blue-600 to-indigo-600 border-sky-300/60 border-b-indigo-800/60 shadow-[0_14px_34px_-12px_rgba(37,99,235,0.4)]';
    icon = <CalendarClock className="h-7 w-7 text-sky-100" />;
  } else if (status === 'ended') {
    targetDate = null;
    subtitle = 'Sezon tamamlandı. Dereceye girenler kutlanıyor!';
    gradientClass =
      'from-violet-600 via-purple-600 to-indigo-700 border-violet-300/60 border-b-indigo-900/60';
  }

  const targetDateStr = targetDate && targetDate.getTime() > now.getTime() ? targetDate.toISOString() : null;

  return (
    <div
      className={cn(
        'relative rounded-3xl overflow-hidden border-2 border-b-[5px] bg-gradient-to-r p-4 sm:p-6 text-white animate-in fade-in duration-500',
        gradientClass
      )}
    >
      <div className="absolute -top-16 -right-12 w-48 h-48 bg-white/15 rounded-full blur-2xl pointer-events-none" />
      <div className="relative z-10 flex flex-col lg:flex-row lg:items-center lg:justify-between gap-4 sm:gap-6">
        <div className="flex items-start sm:items-center gap-3.5 min-w-0">
          <div className="w-12 h-12 sm:w-14 sm:h-14 rounded-2xl bg-white/20 backdrop-blur-md border border-white/35 flex items-center justify-center shadow-inner shrink-0">
            {icon}
          </div>
          <div className="min-w-0">
            <div className="flex flex-wrap items-center gap-2 mb-1">
              <span className="inline-flex items-center gap-1 bg-white/20 border border-white/30 px-2.5 py-0.5 rounded-full text-[10px] font-extrabold uppercase tracking-wider">
                <Sparkles className="w-3 h-3" />
                {status === 'holiday'
                  ? 'Tatil Modu'
                  : status === 'active'
                    ? 'Aktif Sezon'
                    : status === 'upcoming'
                      ? 'Yakında'
                      : 'Tamamlandı'}
              </span>
              {endDate && status !== 'holiday' && (
                <span className="text-[10px] font-bold bg-black/15 px-2.5 py-0.5 rounded-full">
                  Bitiş: {format(endDate, 'd MMM yyyy', { locale: tr })}
                </span>
              )}
            </div>
            <h1 className="text-xl sm:text-3xl font-headline font-black tracking-tight leading-tight">
              {title}
            </h1>
            <p className="text-white/90 text-xs sm:text-sm font-semibold mt-1">{subtitle}</p>
          </div>
        </div>

        <div className="flex flex-wrap sm:flex-nowrap items-center gap-2.5 sm:gap-3 shrink-0">
          {myRank !== null && (
            <div className="bg-white/20 backdrop-blur-md border border-white/35 rounded-2xl px-3.5 py-2.5 flex items-center gap-3">
              <div className="text-center">
                <span className="text-[10px] font-extrabold uppercase tracking-wider text-white/85 block">
                  Sıralaman
                </span>
                <span className="text-lg sm:text-xl font-black text-white tabular-nums leading-none">
                  #{myRank}
                </span>
              </div>
              {typeof myScore === 'number' && (
                <div className="pl-3 border-l border-white/25">
                  <span className="text-[10px] font-extrabold uppercase tracking-wider text-white/85 block">
                    Puanın
                  </span>
                  <span className="text-lg sm:text-xl font-black text-amber-100 tabular-nums leading-none">
                    {myScore.toLocaleString('tr-TR')} XP
                  </span>
                </div>
              )}
            </div>
          )}

          {targetDateStr && <CountdownTimer targetDate={targetDateStr} />}

          {status === 'holiday' && settings.rewards && (
            <div className="flex gap-2 bg-white/20 p-2 rounded-2xl border border-white/30 backdrop-blur-md">
              <div className="flex flex-col items-center px-3 border-r border-white/20">
                <span className="text-[10px] text-amber-100 font-bold uppercase">1. Ödülü</span>
                <span className="text-base font-black text-white">+{settings.rewards.first}</span>
              </div>
              <div className="flex flex-col items-center px-3 border-r border-white/20">
                <span className="text-[10px] text-amber-100 font-bold uppercase">2. Ödülü</span>
                <span className="text-base font-black text-white">+{settings.rewards.second}</span>
              </div>
              <div className="flex flex-col items-center px-3">
                <span className="text-[10px] text-amber-100 font-bold uppercase">3. Ödülü</span>
                <span className="text-base font-black text-white">+{settings.rewards.third}</span>
              </div>
            </div>
          )}
        </div>
      </div>
    </div>
  );
}

function AnnouncementsWidget() {
  const [announcements, setAnnouncements] = useState<any[]>([]);
  const [isOpen, setIsOpen] = useState(true);
  useEffect(() => {
    getAnnouncements('general').then((res) => {
      if (res.success && res.data) setAnnouncements(res.data.slice(0, 3));
    });
  }, []);
  if (announcements.length === 0 || !isOpen) return null;

  return (
    <div className="bg-white border-2 border-indigo-200/90 border-b-[4px] border-b-indigo-300/80 rounded-3xl p-4 relative shadow-sm animate-in slide-in-from-top-4 duration-500">
      <button
        onClick={() => setIsOpen(false)}
        aria-label="Duyuruları kapat"
        className="absolute top-3 right-3 w-8 h-8 rounded-xl bg-slate-100 hover:bg-slate-200 text-slate-500 flex items-center justify-center transition-colors"
      >
        <X className="h-4 w-4" />
      </button>
      <div className="flex items-start gap-3.5">
        <div className="bg-indigo-100 text-indigo-600 p-2.5 rounded-2xl shrink-0 hidden sm:flex border border-indigo-200">
          <BellRing className="h-5 w-5" />
        </div>
        <div className="space-y-2.5 w-full pr-8">
          <h3 className="text-indigo-700 font-extrabold text-xs uppercase tracking-widest flex items-center gap-1.5">
            <Megaphone className="h-3.5 w-3.5" /> Duyurular
          </h3>
          <div className="grid gap-2 sm:grid-cols-2 lg:grid-cols-3">
            {announcements.map((ann) => (
              <div
                key={ann.id}
                className="bg-slate-50/90 rounded-2xl p-3 border border-slate-200/80 hover:border-indigo-200 transition-colors"
              >
                <div className="flex items-center justify-between gap-2 mb-1">
                  <h4 className="text-slate-900 font-extrabold text-sm truncate">{ann.title}</h4>
                  <span className="text-[10px] font-bold text-indigo-700 bg-indigo-50 border border-indigo-200 px-2 py-0.5 rounded-full whitespace-nowrap shrink-0">
                    {format(new Date(ann.createdAt), 'd MMM', { locale: tr })}
                  </span>
                </div>
                <p className="text-slate-600 text-xs font-medium leading-relaxed line-clamp-2">
                  {ann.content}
                </p>
              </div>
            ))}
          </div>
        </div>
      </div>
    </div>
  );
}

function CurrentLeaderboardTab({
  leaderboard,
  isLoading,
  currentUserId,
  isGuestView,
}: {
  leaderboard: UserProfile[];
  isLoading: boolean;
  currentUserId?: string;
  isGuestView?: boolean;
}) {
  const [search, setSearch] = useState('');
  const [currentPage, setCurrentPage] = useState(1);
  useEffect(() => setCurrentPage(1), [search]);

  const filteredUsers = useMemo(() => {
    if (isGuestView || !search.trim()) return leaderboard;
    const q = search.trim().toLocaleLowerCase('tr-TR');
    return leaderboard.filter((u) => u.displayName.toLocaleLowerCase('tr-TR').includes(q));
  }, [search, leaderboard, isGuestView]);

  const listData = useMemo(() => (!isGuestView && search ? filteredUsers : filteredUsers.slice(3)), [filteredUsers, search, isGuestView]);
  const totalPages = Math.ceil(listData.length / ITEMS_PER_PAGE);
  const paginatedList = listData.slice((currentPage - 1) * ITEMS_PER_PAGE, currentPage * ITEMS_PER_PAGE);

  return (
    <div className="space-y-6 animate-in fade-in slide-in-from-bottom-3 duration-400">
      {isGuestView ? (
        <div className="bg-amber-50 border-2 border-amber-200 rounded-2xl p-3 sm:px-4 flex flex-col sm:flex-row sm:items-center sm:justify-between gap-2.5 text-amber-950">
          <p className="text-xs sm:text-sm font-bold leading-snug">
            Öğrenci gizliliği için ziyaretçi görünümünde isimler kısaltılmıştır. Tam isimleri görmek için giriş yapabilirsiniz.
          </p>
          <Button asChild size="sm" className="bg-amber-500 hover:bg-amber-600 text-white rounded-xl font-extrabold shrink-0 w-fit">
            <Link href="/login">
              <LogIn className="w-3.5 h-3.5 mr-1.5" /> Giriş Yap
            </Link>
          </Button>
        </div>
      ) : (
        <div className="relative w-full sm:w-96 mx-auto">
          <Search className="absolute left-3.5 top-1/2 -translate-y-1/2 h-4 w-4 text-slate-400" />
          <Input
            type="text"
            placeholder="Öğrenci ara..."
            className="w-full bg-white border-2 border-slate-200 rounded-2xl pl-10 pr-4 h-11 text-sm font-semibold text-slate-900 focus-visible:ring-amber-400 shadow-xs"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
          />
        </div>
      )}

      {isLoading ? (
        <div className="flex justify-center h-60 items-center">
          <Loader2 className="h-9 w-9 animate-spin text-amber-500" />
        </div>
      ) : filteredUsers.length === 0 ? (
        <div className="text-center py-14 text-slate-500 font-semibold bg-white border-2 border-dashed border-slate-200 rounded-3xl">
          Eşleşen öğrenci bulunamadı.
        </div>
      ) : (
        <>
          {!search && currentPage === 1 && (
            <Podium winners={filteredUsers.slice(0, 3)} currentUserId={currentUserId} />
          )}
          <div className="space-y-2.5">
            <div className="flex items-center gap-2 text-xs font-extrabold text-slate-500 uppercase tracking-widest px-1">
              <List className="h-3.5 w-3.5 text-amber-500" /> Sıralama Listesi
            </div>
            {paginatedList.map((u, index) => (
              <LeaderboardRow
                key={u.uid}
                user={u}
                index={(currentPage - 1) * ITEMS_PER_PAGE + index + (search ? 0 : 3)}
                isCurrentUser={currentUserId === u.uid}
              />
            ))}
          </div>
          <PaginationControls
            currentPage={currentPage}
            totalPages={totalPages}
            onPageChange={setCurrentPage}
          />
        </>
      )}
    </div>
  );
}

function ClassLeaderboardTab({
  allUsers,
  isLoading,
  currentUserId,
}: {
  allUsers: UserProfile[];
  isLoading: boolean;
  currentUserId?: string;
}) {
  const [navStack, setNavStack] = useState<{ id: string; name: string; type: string }[]>([]);
  const [viewMode, setViewMode] = useState<'groups' | 'students'>('groups');
  const [currentPage, setCurrentPage] = useState(1);

  useEffect(() => {
    setViewMode('groups');
    setCurrentPage(1);
  }, [navStack.length]);
  useEffect(() => setCurrentPage(1), [viewMode]);

  const { groups, students } = useMemo(() => {
    if (isLoading) return { groups: [], students: [] };
    let filteredUsers = [...allUsers];
    let groupType: 'school' | 'grade' | 'branch' | null = null;
    if (navStack.length > 0) {
      filteredUsers = filteredUsers.filter((u) => (u.schoolName || 'Diğer Okullar') === navStack[0].name);
    }
    if (navStack.length > 1) {
      filteredUsers = filteredUsers.filter((u) => {
        const classStr = u.class || 'Bilinmeyen';
        const grade = classStr.includes('-') ? `${classStr.split('-')[0].trim()}. Sınıflar` : classStr;
        return grade === navStack[1].name;
      });
    }
    if (navStack.length > 2) {
      filteredUsers = filteredUsers.filter((u) => (u.class || 'Bilinmeyen') === navStack[2].name);
    }

    const map = new Map();
    if (navStack.length === 0) {
      groupType = 'school';
      filteredUsers.forEach((u) => {
        const key = u.schoolName || 'Diğer Okullar';
        if (!map.has(key)) map.set(key, { name: key, score: 0, count: 0 });
        map.get(key).score += u.score || 0;
        map.get(key).count += 1;
      });
    } else if (navStack.length === 1) {
      groupType = 'grade';
      filteredUsers.forEach((u) => {
        const classStr = u.class || 'Bilinmeyen';
        const key = classStr.includes('-') ? `${classStr.split('-')[0].trim()}. Sınıflar` : classStr;
        if (!map.has(key)) map.set(key, { name: key, score: 0, count: 0 });
        map.get(key).score += u.score || 0;
        map.get(key).count += 1;
      });
    } else if (navStack.length === 2) {
      groupType = 'branch';
      filteredUsers.forEach((u) => {
        const key = u.class || 'Bilinmeyen';
        if (!map.has(key)) map.set(key, { name: key, score: 0, count: 0 });
        map.get(key).score += u.score || 0;
        map.get(key).count += 1;
      });
    }

    const groupingData = Array.from(map.values()).sort((a, b) => b.score - a.score);
    return {
      groups: groupingData.map((g) => ({ ...g, type: groupType, id: g.name, studentCount: g.count })),
      students: filteredUsers.sort((a, b) => (b.score || 0) - (a.score || 0)),
    };
  }, [allUsers, navStack, isLoading]);

  const handleDrillDown = (item: any) => {
    if (navStack.length < 3) setNavStack([...navStack, { id: item.id, name: item.name, type: item.type }]);
  };
  const handleBack = () => setNavStack((prev) => prev.slice(0, -1));

  const currentTitle = navStack.length === 0 ? 'Tüm Okullar' : navStack[navStack.length - 1].name;
  const dataToRender = navStack.length === 3 || viewMode === 'students' ? students : groups;
  const totalPages = Math.ceil(dataToRender.length / ITEMS_PER_PAGE);
  const paginatedData = dataToRender.slice((currentPage - 1) * ITEMS_PER_PAGE, currentPage * ITEMS_PER_PAGE);

  return (
    <div className="animate-in fade-in slide-in-from-bottom-3 duration-400 space-y-5">
      <div className="flex flex-col gap-3 bg-white p-4 rounded-3xl border-2 border-slate-200/90 border-b-[4px] border-b-slate-300/80 shadow-xs">
        <div className="flex items-center gap-3">
          {navStack.length > 0 && (
            <Button
              variant="outline"
              size="icon"
              onClick={handleBack}
              className="h-10 w-10 rounded-xl border-2 border-slate-200 text-slate-700 shrink-0"
            >
              <ChevronLeft className="h-5 w-5" />
            </Button>
          )}
          <div className="min-w-0">
            <h3 className="text-lg sm:text-xl font-headline font-black text-slate-900 flex items-center gap-2 truncate">
              {navStack.length === 0 && <School className="h-5 w-5 text-violet-600 shrink-0" />}
              {navStack.length === 1 && <School className="h-5 w-5 text-sky-600 shrink-0" />}
              {navStack.length === 2 && <GraduationCap className="h-5 w-5 text-emerald-600 shrink-0" />}
              {navStack.length === 3 && <LayoutDashboard className="h-5 w-5 text-amber-600 shrink-0" />}
              <span className="truncate">{currentTitle}</span>
            </h3>
            <div className="flex gap-1.5 text-xs text-slate-500 font-semibold mt-1 overflow-x-auto whitespace-nowrap">
              <span
                className={cn(
                  'cursor-pointer hover:text-violet-600 transition-colors',
                  navStack.length === 0 && 'text-violet-700 font-extrabold'
                )}
                onClick={() => setNavStack([])}
              >
                Okullar
              </span>
              {navStack.map((item, idx) => (
                <span key={idx} className="flex gap-1.5 items-center">
                  <span className="text-slate-300">/</span>
                  <span
                    className={cn(
                      'cursor-pointer hover:text-violet-600 transition-colors',
                      idx === navStack.length - 1 && 'text-violet-700 font-extrabold'
                    )}
                    onClick={() => setNavStack(navStack.slice(0, idx + 1))}
                  >
                    {item.name}
                  </span>
                </span>
              ))}
            </div>
          </div>
        </div>

        {navStack.length > 0 && navStack.length < 3 && (
          <div className="flex bg-slate-100 p-1 rounded-xl w-full sm:w-fit">
            <button
              onClick={() => setViewMode('groups')}
              className={cn(
                'flex-1 sm:flex-none px-4 py-2 rounded-lg text-xs sm:text-sm font-extrabold transition-all flex items-center justify-center gap-2',
                viewMode === 'groups'
                  ? 'bg-white text-violet-700 shadow-xs'
                  : 'text-slate-500 hover:text-slate-800'
              )}
            >
              {navStack.length === 1 ? <GraduationCap className="h-4 w-4" /> : <LayoutDashboard className="h-4 w-4" />}
              {navStack.length === 1 ? 'Sınıflar' : 'Şubeler'}
            </button>
            <button
              onClick={() => setViewMode('students')}
              className={cn(
                'flex-1 sm:flex-none px-4 py-2 rounded-lg text-xs sm:text-sm font-extrabold transition-all flex items-center justify-center gap-2',
                viewMode === 'students'
                  ? 'bg-white text-violet-700 shadow-xs'
                  : 'text-slate-500 hover:text-slate-800'
              )}
            >
              <Users className="h-4 w-4" /> Öğrenci Sıralaması
            </button>
          </div>
        )}
      </div>

      {isLoading ? (
        <div className="flex justify-center items-center h-60">
          <Loader2 className="h-9 w-9 animate-spin text-violet-600" />
        </div>
      ) : (
        <div className="space-y-2.5">
          {navStack.length === 3 || viewMode === 'students' ? (
            paginatedData.length > 0 ? (
              paginatedData.map((u: any, index) => (
                <LeaderboardRow
                  key={u.uid}
                  user={u}
                  index={(currentPage - 1) * ITEMS_PER_PAGE + index}
                  isCurrentUser={currentUserId === u.uid}
                />
              ))
            ) : (
              <div className="text-center py-12 text-slate-500 font-semibold bg-white border-2 border-dashed border-slate-200 rounded-3xl">
                Bu kategoride öğrenci bulunamadı.
              </div>
            )
          ) : paginatedData.length > 0 ? (
            paginatedData.map((item: any, index) => (
              <GroupLeaderboardRow
                key={item.id}
                item={item}
                index={(currentPage - 1) * ITEMS_PER_PAGE + index}
                onClick={() => handleDrillDown(item)}
                type={item.type}
              />
            ))
          ) : (
            <div className="text-center py-12 text-slate-500 font-semibold bg-white border-2 border-dashed border-slate-200 rounded-3xl">
              Alt kategori bulunamadı.
            </div>
          )}
          <PaginationControls
            currentPage={currentPage}
            totalPages={totalPages}
            onPageChange={setCurrentPage}
          />
        </div>
      )}
    </div>
  );
}

function HallOfFameTab() {
  const [history, setHistory] = useState<{ seasons: HallOfFamePeriod[]; monthly: HallOfFamePeriod[] }>({
    seasons: [],
    monthly: [],
  });
  const [isLoading, setIsLoading] = useState(true);
  const [view, setView] = useState<'seasons' | 'monthly'>('seasons');

  useEffect(() => {
    setIsLoading(true);
    getHallOfFameData().then((data) => {
      setHistory(data as any);
      if (data.seasons.length === 0 && data.monthly.length > 0) setView('monthly');
      setIsLoading(false);
    });
  }, []);

  if (isLoading) {
    return (
      <div className="flex justify-center py-20">
        <Loader2 className="h-9 w-9 animate-spin text-amber-500" />
      </div>
    );
  }

  const activeList = history[view];
  return (
    <div className="space-y-6 animate-in fade-in slide-in-from-bottom-3 duration-400">
      <div className="flex justify-center gap-3">
        <button
          onClick={() => setView('seasons')}
          className={cn(
            'px-5 py-2.5 rounded-2xl font-extrabold text-xs sm:text-sm border-2 transition-all',
            view === 'seasons'
              ? 'bg-gradient-to-r from-amber-400 to-orange-500 text-white border-amber-500 shadow-sm'
              : 'bg-white text-slate-600 border-slate-200 hover:border-amber-300'
          )}
        >
          🏆 Sezon Finalleri
        </button>
        <button
          onClick={() => setView('monthly')}
          className={cn(
            'px-5 py-2.5 rounded-2xl font-extrabold text-xs sm:text-sm border-2 transition-all',
            view === 'monthly'
              ? 'bg-gradient-to-r from-amber-400 to-orange-500 text-white border-amber-500 shadow-sm'
              : 'bg-white text-slate-600 border-slate-200 hover:border-amber-300'
          )}
        >
          📅 Aylık Şampiyonlar
        </button>
      </div>

      {activeList.length === 0 ? (
        <div className="text-center py-16 text-slate-500 font-semibold bg-white border-2 border-dashed border-slate-200 rounded-3xl">
          Henüz arşivlenmiş dönem bulunmuyor.
        </div>
      ) : (
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-5">
          {activeList.map((period, idx) => (
            <HallOfFameCard key={idx} period={period} />
          ))}
        </div>
      )}
    </div>
  );
}

// --- ANA SAYFA ---
export default function LeaderboardPage() {
  const [activeTab, setActiveTab] = useState('current');
  const { user, loading } = useAuth();
  const [settings, setSettings] = useState({
    seasonName: 'Liderlik Tablosu',
    holidayMode: false,
    holidayMessage: '',
    rewards: { first: 0, second: 0, third: 0 },
    seasonStartDate: null,
    seasonEndDate: null,
  });
  const [settingsLoading, setSettingsLoading] = useState(true);
  const [leaderboard, setLeaderboard] = useState<UserProfile[]>([]);
  const [lbLoading, setLbLoading] = useState(true);

  const fetchSettings = useCallback(() => {
    getLeaderboardSettings().then((data) => {
      if (data) {
        setSettings({
          seasonName: data.seasonName || 'Liderlik Tablosu',
          holidayMode: data.holidayMode || false,
          holidayMessage: data.holidayMessage || '',
          rewards: data.rewards || { first: 0, second: 0, third: 0 },
          seasonStartDate: data.seasonStartDate || null,
          seasonEndDate: data.seasonEndDate || null,
        });
      }
      setSettingsLoading(false);
    });
  }, []);

  const isAuthenticatedMember = Boolean(user && user.role !== 'guest' && user.role !== 'pending');

  const refreshAll = useCallback(() => {
    fetchSettings();
    setLbLoading(true);
    getLiveLeaderboard()
      .then((data) => setLeaderboard(data))
      .finally(() => setLbLoading(false));
  }, [fetchSettings]);

  useEffect(() => {
    if (loading) return;
    refreshAll();
  }, [loading, isAuthenticatedMember, refreshAll]);

  const myRank = useMemo(() => {
    if (!user?.uid || leaderboard.length === 0) return null;
    const idx = leaderboard.findIndex((u) => u.uid === user.uid);
    return idx >= 0 ? idx + 1 : null;
  }, [user?.uid, leaderboard]);

  if (loading || settingsLoading) {
    return (
      <div className="flex h-[100dvh] items-center justify-center bg-[#f2f7ff]">
        <Loader2 className="h-10 w-10 animate-spin text-amber-500" />
      </div>
    );
  }

  const isStudent = user?.role === 'student';

  return (
    <div className="min-h-[100dvh] bg-gradient-to-b from-[#eff6ff] via-[#f8faff] to-[#eef2ff] text-slate-900 flex flex-col overflow-x-clip font-sans">
      {isStudent && <StudentSidebar />}

      <div className={cn('flex-1 flex flex-col min-w-0 w-full transition-all duration-200', isStudent && 'md:pl-72')}>
        {/* Arka Plan Işıkları */}
        <div className="fixed inset-0 pointer-events-none z-0 overflow-hidden">
          <div className="absolute -top-36 left-1/4 w-[480px] h-[340px] bg-amber-200/35 rounded-full blur-[110px]" />
          <div className="absolute bottom-0 right-1/4 w-[420px] h-[320px] bg-sky-200/35 rounded-full blur-[100px]" />
        </div>

        {/* Üst Başlık (Misafir / Öğretmen / Süperadmin veya Mobilde Öğrenci) */}
        {!isStudent ? (
          <header className="sticky top-0 z-40 w-full border-b border-slate-200/80 bg-white/85 backdrop-blur-xl shadow-2xs">
            <div className="max-w-6xl mx-auto flex h-16 items-center justify-between px-4 sm:px-6">
              <Link href="/" className="flex items-center gap-2.5 group">
                <div className="bg-amber-100 p-2 rounded-xl border-2 border-amber-200 text-amber-600">
                  <Trophy className="h-5 w-5" />
                </div>
                <span className="text-lg font-headline font-black tracking-tight text-slate-900">
                  Liderlik <span className="text-amber-600">Arenası</span>
                </span>
              </Link>
              <div className="flex items-center gap-2.5">
                {user && (
                  <Button
                    asChild
                    size="sm"
                    variant="outline"
                    className="border-2 border-slate-200 bg-white hover:bg-slate-50 text-slate-700 rounded-xl font-extrabold"
                  >
                    <Link href={user.role === 'teacher' || user.role === 'superadmin' ? '/teacher' : '/student'}>
                      <Home className="mr-1.5 h-4 w-4 text-emerald-600" /> Panele Dön
                    </Link>
                  </Button>
                )}
                {user?.role === 'superadmin' && <LeaderboardSettingsDialog onSettingsChange={refreshAll} />}
                {!user && (
                  <>
                    <Button
                      asChild
                      size="sm"
                      variant="outline"
                      className="border-2 border-slate-200 bg-white hover:bg-slate-50 text-slate-700 rounded-xl font-extrabold"
                    >
                      <Link href="/">
                        <ArrowLeft className="mr-1.5 h-4 w-4 text-slate-500" />
                        <span className="hidden sm:inline">Ana Sayfa</span>
                        <span className="sm:hidden">Geri</span>
                      </Link>
                    </Button>
                    <Button asChild size="sm" className="bg-sky-600 hover:bg-sky-700 text-white rounded-xl font-extrabold">
                      <Link href="/login">
                        <LogIn className="mr-1.5 h-4 w-4" /> Giriş Yap
                      </Link>
                    </Button>
                  </>
                )}
              </div>
            </div>
          </header>
        ) : (
          <div className="relative z-10 max-w-6xl w-full mx-auto px-3.5 pt-3.5 flex items-center justify-between gap-2 md:hidden">
            <div className="flex items-center gap-2.5 min-w-0">
              <Button
                asChild
                variant="outline"
                size="icon"
                className="w-10 h-10 rounded-xl bg-white border-2 border-slate-200 border-b-[3px] border-b-slate-300 text-slate-600 shrink-0"
              >
                <Link href="/student">
                  <ArrowLeft className="w-5 h-5" />
                </Link>
              </Button>
              <div className="min-w-0">
                <p className="text-[10px] font-extrabold text-amber-600 uppercase tracking-widest">
                  Rekabet & Onur
                </p>
                <p className="text-lg font-headline font-black text-slate-900 truncate leading-tight">
                  Liderlik Tablosu
                </p>
              </div>
            </div>
            <Link
              href="/student/shop"
              className="bg-amber-50 border-2 border-amber-300 rounded-xl px-2.5 py-1.5 flex items-center gap-1.5 shadow-2xs shrink-0"
            >
              <Gem className="w-4 h-4 text-amber-500 fill-amber-400" />
              <span className="font-black text-amber-900 text-xs tabular-nums">
                {(user.score || 0).toLocaleString('tr-TR')} XP
              </span>
            </Link>
          </div>
        )}

        <main className="flex-1 max-w-6xl w-full mx-auto px-3.5 sm:px-6 lg:px-8 py-4 sm:py-6 relative z-10 pb-28 md:pb-12 space-y-5 sm:space-y-6">
          <SeasonInfoWidget settings={settings} myRank={myRank} myScore={user?.score} />
          <AnnouncementsWidget />

          <Tabs value={activeTab} onValueChange={setActiveTab} className="w-full space-y-5">
            <div className="flex justify-center">
              <TabsList className="bg-white border-2 border-slate-200/90 p-1 rounded-2xl h-auto grid grid-cols-3 sm:inline-flex w-full sm:w-auto shadow-sm">
                <TabsTrigger
                  value="current"
                  className="data-[state=active]:bg-gradient-to-r data-[state=active]:from-amber-400 data-[state=active]:to-orange-500 data-[state=active]:text-white text-slate-600 px-2 sm:px-5 py-2.5 rounded-xl transition-all font-extrabold text-[11px] sm:text-sm flex items-center justify-center gap-1.5"
                >
                  <List className="h-3.5 w-3.5 sm:h-4 sm:w-4 shrink-0" />
                  <span>Sıralama</span>
                </TabsTrigger>
                <TabsTrigger
                  value="classes"
                  className="data-[state=active]:bg-gradient-to-r data-[state=active]:from-violet-500 data-[state=active]:to-purple-600 data-[state=active]:text-white text-slate-600 px-2 sm:px-5 py-2.5 rounded-xl transition-all font-extrabold text-[11px] sm:text-sm flex items-center justify-center gap-1.5"
                >
                  <Users className="h-3.5 w-3.5 sm:h-4 sm:w-4 shrink-0" />
                  <span>Ligler</span>
                </TabsTrigger>
                <TabsTrigger
                  value="hall-of-fame"
                  className="data-[state=active]:bg-gradient-to-r data-[state=active]:from-sky-500 data-[state=active]:to-blue-600 data-[state=active]:text-white text-slate-600 px-2 sm:px-5 py-2.5 rounded-xl transition-all font-extrabold text-[11px] sm:text-sm flex items-center justify-center gap-1.5"
                >
                  <Trophy className="h-3.5 w-3.5 sm:h-4 sm:w-4 shrink-0" />
                  <span>Kürsü</span>
                </TabsTrigger>
              </TabsList>
            </div>

            <TabsContent value="current" className="mt-0">
              <CurrentLeaderboardTab
                leaderboard={leaderboard}
                isLoading={lbLoading}
                currentUserId={user?.uid}
                isGuestView={!isAuthenticatedMember}
              />
            </TabsContent>
            <TabsContent value="classes" className="mt-0">
              <ClassLeaderboardTab
                allUsers={leaderboard}
                isLoading={lbLoading}
                currentUserId={user?.uid}
              />
            </TabsContent>
            <TabsContent value="hall-of-fame" className="mt-0">
              <HallOfFameTab />
            </TabsContent>
          </Tabs>
        </main>
      </div>
    </div>
  );
}
