'use client';

import { Suspense } from 'react';
import { Loader2 } from 'lucide-react';
import { SmartboardBireyselClientPage } from '../bireysel/client-page';
import { DEFAULT_GAME_SETTINGS } from '@/lib/game-config';

function AnagramDuvariSetupPage() {
    return (
        <SmartboardBireyselClientPage
            gameConfig={DEFAULT_GAME_SETTINGS.teacherBireysel}
            gamePath="anagram-duvari"
            gameName="Anagram Duvarı"
            gameIconName="Puzzle"
        />
    );
}

export default function AnagramDuvariSuspense() {
    return (
        <Suspense
            fallback={
                <div className="flex min-h-[100dvh] w-full items-center justify-center bg-gradient-to-b from-[#eff6ff] via-[#f7faff] to-[#eef2ff]">
                    <Loader2 className="h-10 w-10 animate-spin text-sky-500" />
                </div>
            }
        >
            <AnagramDuvariSetupPage />
        </Suspense>
    );
}
