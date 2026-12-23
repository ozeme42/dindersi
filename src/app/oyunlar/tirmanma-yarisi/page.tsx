'use client';

import { Suspense } from 'react';
import { Loader2, Mountain } from 'lucide-react';
import { OyunKurulum } from '@/components/oyun-kurulum';
import { AuthGuard } from '@/components/auth-guard';

export default function TirmanmaYarisiSetupPage() {
    return (
        <Suspense fallback={<div className="flex min-h-[100dvh] w-full items-center justify-center bg-gradient-to-b from-[#eff6ff] via-[#f7faff] to-[#eef2ff]"><Loader2 className="h-10 w-10 animate-spin text-sky-500" /></div>}>
            <AuthGuard role={['teacher', 'superadmin']}>
                <OyunKurulum
                    gameName="Tırmanma Yarışı"
                    gameIcon={Mountain}
                    gamePath="tirmanma-yarisi"
                    dataType="games"
                    isStatic={true}
                />
            </AuthGuard>
        </Suspense>
    );
}
