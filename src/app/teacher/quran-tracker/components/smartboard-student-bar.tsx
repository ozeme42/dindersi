'use client';

import React, { useMemo, useState } from 'react';
import { Check, ChevronDown, ChevronLeft, ChevronRight, Dices, Search, Users, X } from 'lucide-react';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { cn } from '@/lib/utils';
import type { UserProfile } from '@/lib/types';

export interface SmartboardStudentBarProps {
    student: UserProfile;
    allStudents: UserProfile[];
    currentStudentIndex: number;
    onPrevStudent: () => void;
    onNextStudent: () => void;
    onOpenPicker: () => void;
    onPickRandom?: () => void;
    isLight: boolean;
    subtitle?: string;
}

/**
 * Classroom smartboard banner displaying the active student in large high-contrast type
 * alongside wide touch buttons for switching to previous/next/random students.
 */
export function SmartboardStudentBar({
    student,
    allStudents,
    currentStudentIndex,
    onPrevStudent,
    onNextStudent,
    onOpenPicker,
    onPickRandom,
    isLight,
    subtitle
}: SmartboardStudentBarProps) {
    const prevStudent = currentStudentIndex > 0 ? allStudents[currentStudentIndex - 1] : null;
    const nextStudent = currentStudentIndex >= 0 && currentStudentIndex < allStudents.length - 1 ? allStudents[currentStudentIndex + 1] : null;

    return (
        <div
            className={cn(
                'px-3 sm:px-5 py-[5px] border-b flex flex-wrap sm:flex-nowrap items-center justify-between gap-2 transition-colors',
                isLight
                    ? 'bg-gradient-to-r from-indigo-50/90 via-white to-emerald-50/90 border-slate-200'
                    : 'bg-white/[0.05] border-white/10'
            )}
        >
            {/* ÖNCEKİ ÖĞRENCİ */}
            <button
                type="button"
                onClick={onPrevStudent}
                disabled={!prevStudent}
                title={prevStudent ? `Önceki: ${prevStudent.displayName} [Alt + ←]` : 'İlk Öğrenci'}
                className={cn(
                    'order-2 sm:order-1 flex h-[44px] touch-manipulation items-center justify-center gap-1.5 px-3 sm:px-4 rounded-2xl border-2 border-b-[3px] transition-all shrink-0 cursor-pointer active:translate-y-[1px] active:scale-95 disabled:opacity-30 disabled:cursor-not-allowed focus-visible:outline-none focus-visible:ring-4 focus-visible:ring-amber-400',
                    isLight
                        ? 'bg-white border-slate-200 border-b-slate-300 hover:border-indigo-400 hover:bg-indigo-50/70 text-slate-800 shadow-sm'
                        : 'bg-white/8 border-white/15 border-b-white/5 hover:border-indigo-400/50 hover:bg-white/15 text-white'
                )}
            >
                <ChevronLeft className="w-5 h-5 shrink-0 text-indigo-500" />
                <div className="flex flex-col items-start text-left">
                    <span className="text-xs sm:text-sm font-black leading-none">Önceki</span>
                    {prevStudent && (
                        <span
                            className={cn(
                                'hidden 2xl:block text-[10px] font-bold truncate max-w-[110px] mt-0.5',
                                isLight ? 'text-slate-500' : 'text-slate-300'
                            )}
                        >
                            {prevStudent.displayName}
                        </span>
                    )}
                </div>
            </button>

            {/* ORTA: BÜYÜK & KOMPAKT ÖĞRENCİ İSMİ */}
            <button
                type="button"
                onClick={onOpenPicker}
                title="Sınıf listesinden öğrenci seç"
                className={cn(
                    'order-1 sm:order-2 w-full sm:w-auto sm:flex-1 min-w-0 min-h-[48px] px-3 sm:px-4 py-[4px] rounded-2xl border-2 border-b-[3px] flex items-center justify-between gap-2 transition-all cursor-pointer group touch-manipulation active:translate-y-[1px] active:scale-[0.99] focus-visible:outline-none focus-visible:ring-4 focus-visible:ring-amber-400',
                    isLight
                        ? 'bg-white border-indigo-200/90 border-b-indigo-300 hover:border-indigo-500 hover:shadow-md text-slate-900 shadow-sm'
                        : 'bg-white/10 border-white/20 border-b-white/5 hover:border-cyan-400/60 hover:bg-white/15 text-white'
                )}
            >
                <div className="flex items-center gap-3 min-w-0 flex-1">
                    <div className="w-[32px] h-[32px] sm:w-[36px] sm:h-[36px] rounded-xl bg-gradient-to-br from-violet-600 via-indigo-600 to-cyan-500 text-white flex items-center justify-center text-sm sm:text-base font-black shadow-md shrink-0 border border-white/30 ring-1 ring-white/20">
                        {student.displayName?.charAt(0)?.toLocaleUpperCase('tr') || 'Ö'}
                    </div>
                    <div className="flex flex-col items-start text-left min-w-0 flex-1">
                        <div className="flex items-center gap-2 w-full min-w-0">
                            <span className="text-base sm:text-lg md:text-xl font-black tracking-tight leading-tight line-clamp-1 break-words">
                                {student.displayName}
                            </span>
                            {student.studentNumber && (
                                <Badge
                                    variant="outline"
                                    className={cn(
                                        'text-[11px] font-mono font-black px-1.5 py-0 shrink-0',
                                        isLight
                                            ? 'bg-amber-50 text-amber-800 border-amber-300'
                                            : 'bg-amber-500/15 text-amber-300 border-amber-400/30'
                                    )}
                                >
                                    No: {student.studentNumber}
                                </Badge>
                            )}
                        </div>
                        {subtitle && (
                            <span
                                className={cn(
                                    'text-[11px] font-bold truncate w-full',
                                    isLight ? 'text-slate-500' : 'text-slate-300'
                                )}
                            >
                                {subtitle}
                            </span>
                        )}
                    </div>
                </div>

                <div className="flex items-center gap-1.5 shrink-0">
                    <Badge
                        className={cn(
                            'text-xs font-mono font-black px-2 py-0.5 border-0',
                            isLight ? 'bg-indigo-100 text-indigo-800' : 'bg-indigo-500/30 text-indigo-200'
                        )}
                    >
                        {currentStudentIndex >= 0 ? currentStudentIndex + 1 : 1}/{allStudents.length}
                    </Badge>
                    <span
                        className={cn(
                            'inline-flex items-center gap-1 text-xs sm:text-sm font-extrabold px-2.5 py-1.5 rounded-xl border transition-colors',
                            isLight
                                ? 'bg-slate-100 border-slate-200 text-slate-700 group-hover:bg-indigo-600 group-hover:text-white group-hover:border-indigo-600'
                                : 'bg-white/10 border-white/15 text-slate-200 group-hover:bg-indigo-500 group-hover:text-white'
                        )}
                    >
                        <Users className="w-3.5 h-3.5" />
                        <span className="hidden sm:inline">Liste</span>
                        <ChevronDown className="w-3.5 h-3.5" />
                    </span>
                </div>
            </button>

            {/* RASTGELE ÖĞRENCİ + SONRAKİ ÖĞRENCİ */}
            <div className="order-3 flex items-center gap-1.5 shrink-0 ml-auto sm:ml-0">
                {onPickRandom && allStudents.length > 1 && (
                    <button
                        type="button"
                        onClick={onPickRandom}
                        title="Sınıftan rastgele öğrenci seç"
                        className={cn(
                            'h-[44px] px-3 sm:px-3.5 rounded-2xl border-2 border-b-[3px] flex items-center justify-center gap-1.5 font-black text-xs sm:text-sm transition-all cursor-pointer touch-manipulation active:translate-y-[1px] active:scale-95 focus-visible:outline-none focus-visible:ring-4 focus-visible:ring-amber-400',
                            isLight
                                ? 'bg-amber-50 border-amber-300 border-b-amber-400 hover:bg-amber-100 text-amber-900 shadow-sm'
                                : 'bg-amber-500/15 border-amber-400/35 border-b-amber-500/40 hover:bg-amber-500/25 text-amber-200'
                        )}
                    >
                        <Dices className="w-4 h-4 sm:w-5 sm:h-5 text-amber-500 shrink-0" />
                        <span>Kura</span>
                    </button>
                )}

                <button
                    type="button"
                    onClick={onNextStudent}
                    disabled={!nextStudent}
                    title={nextStudent ? `Sonraki: ${nextStudent.displayName} [Alt + →]` : 'Son Öğrenci'}
                    className={cn(
                        'flex items-center justify-center gap-1.5 h-[44px] px-3 sm:px-4 rounded-2xl border-2 border-b-[3px] transition-all cursor-pointer touch-manipulation active:translate-y-[1px] active:scale-95 disabled:opacity-30 disabled:cursor-not-allowed focus-visible:outline-none focus-visible:ring-4 focus-visible:ring-amber-400',
                        isLight
                            ? 'bg-emerald-50/80 border-emerald-300 border-b-emerald-400 hover:border-emerald-500 hover:bg-emerald-100/80 text-emerald-950 shadow-sm'
                            : 'bg-emerald-500/15 border-emerald-400/35 border-b-emerald-500/40 hover:border-emerald-400 hover:bg-emerald-500/25 text-white'
                    )}
                >
                    <div className="flex flex-col items-end text-right">
                        <span className="text-xs sm:text-sm font-black leading-none">Sonraki</span>
                        {nextStudent && (
                            <span
                                className={cn(
                                    'hidden 2xl:block text-[10px] font-bold truncate max-w-[110px] mt-0.5',
                                    isLight ? 'text-emerald-700' : 'text-emerald-300'
                                )}
                            >
                                {nextStudent.displayName}
                            </span>
                        )}
                    </div>
                    <ChevronRight className="w-5 h-5 shrink-0 text-emerald-600" />
                </button>
            </div>
        </div>
    );
}

export interface SmartboardStudentRosterOverlayProps {
    isOpen: boolean;
    onClose: () => void;
    allStudents: UserProfile[];
    currentStudentUid: string;
    onSelectStudent: (student: UserProfile) => void;
    onPickRandom?: () => void;
    isLight: boolean;
    className?: string;
}

/**
 * Fullscreen-safe inline student roster grid overlay so teachers can spot and tap
 * any student from across the classroom without relying on body-portaled popovers.
 */
export function SmartboardStudentRosterOverlay({
    isOpen,
    onClose,
    allStudents,
    currentStudentUid,
    onSelectStudent,
    onPickRandom,
    isLight,
    className
}: SmartboardStudentRosterOverlayProps) {
    const [searchQuery, setSearchQuery] = useState('');

    const filteredStudents = useMemo(() => {
        const q = searchQuery.trim().toLocaleLowerCase('tr');
        if (!q) return allStudents;
        return allStudents.filter(
            s =>
                (s.displayName || '').toLocaleLowerCase('tr').includes(q) ||
                (s.studentNumber || '').toLocaleLowerCase('tr').includes(q)
        );
    }, [allStudents, searchQuery]);

    if (!isOpen) return null;

    return (
        <div
            className="absolute inset-0 z-[70] bg-slate-950/60 backdrop-blur-md flex items-center justify-center p-3 sm:p-6 animate-in fade-in-0 duration-150"
            onClick={onClose}
        >
            <div
                onClick={e => e.stopPropagation()}
                className={cn(
                    'w-full max-w-4xl max-h-[88vh] rounded-3xl border shadow-2xl flex flex-col overflow-hidden',
                    isLight ? 'bg-white border-slate-200 text-slate-900' : 'bg-[#0d1424] border-white/15 text-white'
                )}
            >
                {/* Başlık ve Arama */}
                <div
                    className={cn(
                        'p-4 sm:p-5 border-b space-y-3 shrink-0',
                        isLight ? 'bg-slate-50/90 border-slate-200' : 'bg-white/5 border-white/10'
                    )}
                >
                    <div className="flex items-center justify-between gap-2 flex-wrap">
                        <div className="flex items-center gap-2.5">
                            <div className="w-10 h-10 rounded-2xl bg-gradient-to-br from-indigo-600 to-violet-600 text-white flex items-center justify-center shadow-md">
                                <Users className="w-5 h-5" />
                            </div>
                            <div>
                                <h3 className="text-lg sm:text-xl font-black leading-tight">
                                    Öğrenci Değiştir {className ? `• ${className}` : ''}
                                </h3>
                                <p className={cn('text-xs font-medium', isLight ? 'text-slate-500' : 'text-slate-400')}>
                                    Toplam {allStudents.length} öğrenci — tahtadan dokunarak seçebilirsiniz
                                </p>
                            </div>
                        </div>

                        <div className="flex items-center gap-2">
                            {onPickRandom && allStudents.length > 1 && (
                                <Button
                                    type="button"
                                    onClick={() => {
                                        onPickRandom();
                                        onClose();
                                    }}
                                    className="h-11 px-4 rounded-2xl font-black text-xs sm:text-sm bg-gradient-to-r from-amber-500 to-orange-500 hover:from-amber-400 hover:to-orange-400 text-white cursor-pointer touch-manipulation active:scale-95"
                                >
                                    <Dices className="w-4 h-4 mr-1.5" /> Rastgele Seç
                                </Button>
                            )}
                            <Button
                                type="button"
                                variant="ghost"
                                onClick={onClose}
                                className={cn(
                                    'h-11 w-11 rounded-2xl p-0 cursor-pointer touch-manipulation active:scale-95',
                                    isLight ? 'hover:bg-slate-200 text-slate-600' : 'hover:bg-white/10 text-slate-300'
                                )}
                                title="Kapat"
                            >
                                <X className="w-5 h-5" />
                            </Button>
                        </div>
                    </div>

                    <div className="relative">
                        <Search className="w-4 h-4 text-slate-400 absolute left-3.5 top-1/2 -translate-y-1/2" />
                        <Input
                            value={searchQuery}
                            onChange={e => setSearchQuery(e.target.value)}
                            placeholder="İsim veya okul numarası ile ara..."
                            autoFocus
                            className={cn(
                                'h-11 pl-10 pr-10 rounded-2xl text-sm sm:text-base font-bold',
                                isLight
                                    ? 'bg-white border-slate-300 text-slate-900 placeholder:text-slate-400'
                                    : 'bg-white/8 border-white/15 text-white placeholder:text-slate-500'
                            )}
                        />
                        {searchQuery && (
                            <button
                                type="button"
                                onClick={() => setSearchQuery('')}
                                className="absolute right-3 top-1/2 -translate-y-1/2 text-slate-400 hover:text-slate-600 cursor-pointer"
                            >
                                <X className="w-4 h-4" />
                            </button>
                        )}
                    </div>
                </div>

                {/* Büyük Dokunmatik Öğrenci Kartları Izgarası */}
                <div className="flex-1 overflow-y-auto p-4 sm:p-5 custom-scrollbar">
                    {filteredStudents.length === 0 ? (
                        <div className="text-center py-12 text-sm text-slate-500 font-semibold">
                            Aramanızla eşleşen öğrenci bulunamadı.
                        </div>
                    ) : (
                        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-2.5 sm:gap-3">
                            {filteredStudents.map((s) => {
                                const originalIndex = allStudents.findIndex(item => item.uid === s.uid);
                                const isActive = s.uid === currentStudentUid;

                                return (
                                    <button
                                        key={s.uid}
                                        type="button"
                                        onClick={() => {
                                            onSelectStudent(s);
                                            setSearchQuery('');
                                            onClose();
                                        }}
                                        className={cn(
                                            'min-h-[64px] p-3.5 rounded-2xl border-2 flex items-center justify-between gap-3 text-left transition-all cursor-pointer active:scale-[0.98]',
                                            isActive
                                                ? isLight
                                                    ? 'bg-gradient-to-r from-indigo-600 to-violet-600 border-indigo-500 text-white shadow-lg ring-2 ring-indigo-300'
                                                    : 'bg-gradient-to-r from-indigo-600 to-violet-600 border-indigo-400 text-white shadow-lg'
                                                : isLight
                                                  ? 'bg-slate-50 hover:bg-indigo-50/80 border-slate-200 hover:border-indigo-300 text-slate-900'
                                                  : 'bg-white/5 hover:bg-white/12 border-white/10 hover:border-white/25 text-slate-100'
                                        )}
                                    >
                                        <div className="flex items-center gap-3 min-w-0">
                                            <div
                                                className={cn(
                                                    'w-10 h-10 rounded-xl flex items-center justify-center font-black text-sm shrink-0',
                                                    isActive
                                                        ? 'bg-white/20 text-white'
                                                        : isLight
                                                          ? 'bg-indigo-100 text-indigo-800'
                                                          : 'bg-indigo-500/20 text-indigo-300'
                                                )}
                                            >
                                                {s.studentNumber || `#${originalIndex + 1}`}
                                            </div>
                                            <div className="min-w-0">
                                                <div className="font-black text-base sm:text-lg leading-snug truncate">
                                                    {s.displayName}
                                                </div>
                                                <div
                                                    className={cn(
                                                        'text-[11px] font-semibold',
                                                        isActive ? 'text-indigo-100' : isLight ? 'text-slate-500' : 'text-slate-400'
                                                    )}
                                                >
                                                    Sıra #{originalIndex + 1}
                                                    {s.studentNumber ? ` • No: ${s.studentNumber}` : ''}
                                                </div>
                                            </div>
                                        </div>

                                        {isActive && (
                                            <span className="w-7 h-7 rounded-full bg-white text-indigo-700 flex items-center justify-center shrink-0 shadow-sm">
                                                <Check className="w-4 h-4 stroke-[3]" />
                                            </span>
                                        )}
                                    </button>
                                );
                            })}
                        </div>
                    )}
                </div>
            </div>
        </div>
    );
}
