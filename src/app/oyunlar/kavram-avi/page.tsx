
"use client";

import React, { Suspense } from 'react';
import { OyunKurulum } from '@/components/oyun-kurulum';
import { Crosshair, Loader2 } from 'lucide-react';

function KavramAviPage() {
    return (
        <OyunKurulum 
            gameName="Karışık Harfler (Kavram Avı)"
            gameIcon={Crosshair}
            gamePath="kavram-avi"
            dataType="games"
            isStatic={true}
        />
    );
}

export default function KavramAviSuspense() {
    return (
        <Suspense fallback={<div className="flex min-h-[100dvh] w-full items-center justify-center bg-[#0f172a]"><Loader2 className="h-12 w-12 animate-spin text-white" /></div>}>
            <KavramAviPage />
        </Suspense>
    );
}
