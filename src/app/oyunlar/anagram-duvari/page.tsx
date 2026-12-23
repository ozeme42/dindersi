"use client";

import React, { Suspense } from 'react';
import { OyunKurulum } from '@/components/oyun-kurulum';
import { AuthGuard } from '@/components/auth-guard';
import { Shuffle, Loader2 } from 'lucide-react';

function AnagramDuvariPage() {
    return (
        <AuthGuard role={['teacher', 'superadmin']}>
            <OyunKurulum 
                gameName="Anagram Duvarı"
                gameIcon={Shuffle}
                gamePath="anagram-duvari"
                dataType="games"
                isStatic={true}
            />
        </AuthGuard>
    );
}

export default function AnagramDuvariSuspense() {
    return (
        <Suspense fallback={<div className="flex min-h-[100dvh] w-full items-center justify-center bg-gradient-to-b from-[#eff6ff] via-[#f7faff] to-[#eef2ff]"><Loader2 className="h-10 w-10 animate-spin text-sky-500" /></div>}>
            <AnagramDuvariPage />
        </Suspense>
    );
}
