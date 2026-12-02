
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
        <Suspense fallback={<div className="flex min-h-[100dvh] w-full items-center justify-center bg-gradient-to-b from-[#eff6ff] via-[#f7faff] to-[#eef2ff]"><Loader2 className="h-10 w-10 animate-spin text-sky-500" /></div>}>
            <DogruYanlisZinciriPage />
        </Suspense>
    );
}
