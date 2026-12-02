
"use client";

import React, { Suspense } from 'react';
import { OyunKurulum } from '@/components/oyun-kurulum';
import { Skull, Loader2 } from 'lucide-react';

function AdamAsmacaPage() {
    return (
        <OyunKurulum 
            gameName="Adam Asmaca"
            gameIcon={Skull}
            gamePath="adam-asmaca"
            dataType="games"
            isStatic={true}
        />
    );
}

export default function Page() {
    return (
        <Suspense fallback={<div className="flex min-h-[100dvh] w-full items-center justify-center bg-gradient-to-b from-[#eff6ff] via-[#f7faff] to-[#eef2ff]"><Loader2 className="h-10 w-10 animate-spin text-sky-500" /></div>}>
            <AdamAsmacaPage />
        </Suspense>
    );
}
