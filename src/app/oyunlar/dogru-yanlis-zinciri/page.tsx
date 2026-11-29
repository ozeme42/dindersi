
"use client";

import React, { Suspense } from 'react';
import { OyunKurulum } from '@/components/oyun-kurulum';
import { Flame, Loader2 } from 'lucide-react';

function DogruYanlisZinciriPage() {
    return (
        <OyunKurulum 
            gameName="Seri (Doğru-Yanlış)"
            gameIcon={Flame}
            gamePath="dogru-yanlis-zinciri"
            dataType="games"
            isStatic={true}
        />
    );
}

export default function DogruYanlisZinciriSuspense() {
    return (
        <Suspense fallback={<div className="flex min-h-[100dvh] w-full items-center justify-center bg-[#0f172a]"><Loader2 className="h-12 w-12 animate-spin text-white" /></div>}>
            <DogruYanlisZinciriPage />
        </Suspense>
    );
}
