
'use client';

import { Suspense } from 'react';
import { Loader2, Wind } from 'lucide-react';
import { OyunKurulum } from '@/components/oyun-kurulum';

export default function TornadoPage() {
    return (
         <Suspense fallback={<div className="flex min-h-[100dvh] w-full items-center justify-center bg-gradient-to-b from-[#eff6ff] via-[#f7faff] to-[#eef2ff]"><Loader2 className="h-10 w-10 animate-spin text-sky-500" /></div>}>
            <OyunKurulum 
                gameName="Tornado"
                gameIcon={Wind}
                gamePath="tornado"
                dataType="games"
                isStatic={true}
            />
        </Suspense>
    );
}
