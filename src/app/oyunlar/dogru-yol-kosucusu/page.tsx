
"use client";

import React, { Suspense } from 'react';
import { OyunKurulum } from '@/components/oyun-kurulum';
import { Footprints, Loader2 } from 'lucide-react';

function DogruYolKosucusuPage() {
    return (
        <OyunKurulum 
            gameName="Doğru Kapı"
            gameIcon={Footprints}
            gamePath="dogru-yol-kosucusu"
            dataType="games"
            isStatic={true}
        />
    );
}

export default function DogruYolKosucusuSuspense() {
    return (
        <Suspense fallback={<div className="flex min-h-[100dvh] w-full items-center justify-center bg-gradient-to-b from-[#eff6ff] via-[#f7faff] to-[#eef2ff]"><Loader2 className="h-10 w-10 animate-spin text-sky-500" /></div>}>
            <DogruYolKosucusuPage />
        </Suspense>
    );
}
