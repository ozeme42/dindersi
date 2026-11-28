'use client';

import React, { Suspense } from 'react';
import { Columns, Loader2 } from 'lucide-react';
import { OyunKurulum } from '@/components/oyun-kurulum';

function YazilacaklarPage() {
    return (
        <OyunKurulum
            pageTitle="Yazılacaklar"
            pageIcon={Columns}
            targetPath="student/yazilacaklar"
            dataType="yazilacaklar"
            isStatic={true} // Menü ve içerik dosyadan gelsin
        />
    );
}

export default function YazilacaklarSuspense() {
    return (
        <Suspense fallback={<div className="flex min-h-[100dvh] w-full items-center justify-center bg-[#0f172a]"><Loader2 className="h-12 w-12 animate-spin text-white" /></div>}>
            <YazilacaklarPage />
        </Suspense>
    );
}
