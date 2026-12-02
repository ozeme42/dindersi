
"use client";

import React, { Suspense } from 'react';
import { OyunKurulum } from '@/components/oyun-kurulum';
import { BookOpen, Loader2 } from 'lucide-react';

function IlimHazinesiPage() {
    return (
        <OyunKurulum
            gameName="İlim Hazinesi"
            gameIcon={BookOpen}
            gamePath="ilim-hazinesi"
            dataType="games"
            isStatic={true}
        />
    );
}

export default function IlimHazinesiSuspense() {
    return (
        <Suspense fallback={<div className="flex min-h-[100dvh] w-full items-center justify-center bg-gradient-to-b from-[#eff6ff] via-[#f7faff] to-[#eef2ff]"><Loader2 className="h-10 w-10 animate-spin text-sky-500" /></div>}>
            <IlimHazinesiPage />
        </Suspense>
    );
}
