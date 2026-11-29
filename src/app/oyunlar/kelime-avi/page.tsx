
"use client";

import React, { Suspense } from 'react';
import { OyunKurulum } from '@/components/oyun-kurulum';
import { Search, Loader2 } from 'lucide-react';

function KelimeAviPage() {
    return (
        <OyunKurulum 
            gameName="Kelime Avı"
            gameIcon={Search}
            gamePath="kelime-avi"
            dataType="games"
            isStatic={true}
        />
    );
}

export default function KelimeAviSuspense() {
    return (
        <Suspense fallback={<div className="flex min-h-[100dvh] w-full items-center justify-center bg-[#0f172a]"><Loader2 className="h-12 w-12 animate-spin text-white" /></div>}>
            <KelimeAviPage />
        </Suspense>
    );
}
