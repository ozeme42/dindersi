
'use client';

import React, { Suspense } from "react";
import { Loader2 } from "lucide-react";
import { Gamepad2 } from 'lucide-react';
import { OyunKurulum } from '@/components/oyun-kurulum';


function OyunKurulumWrapper() {
    return (
        <OyunKurulum
            pageTitle="Oyun Kurulumu"
            gameIcon={Gamepad2}
            targetPath="oyunlar"
            dataType="games"
            isStatic={true}
        />
    );
}

export default function OyunKurulumSuspense() {
    return (
        <Suspense fallback={<div className="flex min-h-[100dvh] w-full items-center justify-center bg-gradient-to-b from-[#eff6ff] via-[#f7faff] to-[#eef2ff]"><Loader2 className="h-10 w-10 animate-spin text-sky-500" /></div>}>
            <OyunKurulumWrapper />
        </Suspense>
    );
}
