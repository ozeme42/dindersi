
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
        <Suspense fallback={<div className="flex min-h-[100dvh] w-full items-center justify-center bg-[#0f172a]"><Loader2 className="h-12 w-12 animate-spin text-white" /></div>}>
            <BilBakalimPage />
        </Suspense>
    );
}
