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
            isStatic={true}
            variant="student-light"
        />
    );
}

export default function YazilacaklarSuspense() {
    return (
        <Suspense fallback={<div className="flex min-h-[100dvh] w-full items-center justify-center bg-[#f2f7ff]"><Loader2 className="h-10 w-10 animate-spin text-sky-500" /></div>}>
            <YazilacaklarPage />
        </Suspense>
    );
}
