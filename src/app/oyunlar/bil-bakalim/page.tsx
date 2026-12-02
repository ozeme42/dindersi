
"use client";

import React, { Suspense } from 'react';
import { OyunKurulum } from '@/components/oyun-kurulum';
import { Lightbulb, Loader2 } from 'lucide-react';

function BilBakalimPage() {
    return (
        <OyunKurulum 
            gameName="Bil Bakalım"
            gameIcon={Lightbulb}
            gamePath="bil-bakalim"
            dataType="games"
            isStatic={true}
        />
    );
}

export default function BilBakalimSuspense() {
    return (
        <Suspense fallback={<div className="flex min-h-[100dvh] w-full items-center justify-center bg-gradient-to-b from-[#eff6ff] via-[#f7faff] to-[#eef2ff]"><Loader2 className="h-10 w-10 animate-spin text-sky-500" /></div>}>
            <BilBakalimPage />
        </Suspense>
    );
}
