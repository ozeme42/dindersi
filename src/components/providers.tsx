
'use client';

import { useEffect, type ReactNode } from 'react';
import { ThemeProvider } from '@/context/theme-provider';
import { AuthProvider } from '@/context/auth-context';
import { applyBoardMode, isBoardModeEnabled } from '@/lib/board-mode';

export function Providers({ children }: { children: ReactNode }) {
    // Akıllı tahta modu tüm sayfalarda geçerli olsun diye açılışta uygula.
    useEffect(() => {
        applyBoardMode(isBoardModeEnabled());
    }, []);

    return (
        <ThemeProvider
            storageKey="degerler-oyunu-theme"
            defaultTheme="default"
            defaultMode="system"
        >
            <AuthProvider>
                {children}
            </AuthProvider>
        </ThemeProvider>
    );
}
