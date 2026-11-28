'use client';

import React, { Suspense } from 'react';
import { BookOpen, Loader2 } from 'lucide-react';
import { OyunKurulum } from '@/components/oyun-kurulum';

function OzetlerPage() {
    return (
        <OyunKurulum
            pageTitle="Konu Özetleri"
            pageIcon={BookOpen}
            targetPath="student/ozetler"
            dataType="ozetler"
            isStatic={true}
            variant="student-light"
        />
    );
}

export default function OzetlerSuspense() {
    return (
        <Suspense fallback={<div className="flex min-h-[100dvh] w-full items-center justify-center bg-[#f2f7ff]"><Loader2 className="h-10 w-10 animate-spin text-sky-500" /></div>}>
            <OzetlerPage />
        </Suspense>
    );
}
