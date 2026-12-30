'use client';

import { useEffect } from 'react';
import { enterDocumentFullscreen } from '@/lib/fullscreen';

/**
 * Ders akışı açıldığında belgeyi otomatik tam ekrana almayı dener.
 * Tarayıcılar sayfa yüklenirken doğrudan tam ekrana izin vermezse,
 * ilk dokunuş / tıklama / tuş basımında sessizce tam ekrana geçer.
 * Kullanıcı tam ekran düğmesiyle çıkarsa tekrar zorlamaz.
 */
export function useAutoFullscreen(enabled = true) {
  useEffect(() => {
    if (!enabled || typeof document === 'undefined') return;

    let cancelled = false;
    let pending = false;
    let attached = false;

    const attach = () => {
      if (attached || cancelled) return;
      attached = true;
      document.addEventListener('pointerdown', handleGesture, true);
      document.addEventListener('touchstart', handleGesture, true);
      document.addEventListener('keydown', handleGesture, true);
    };

    const detach = () => {
      if (!attached) return;
      attached = false;
      document.removeEventListener('pointerdown', handleGesture, true);
      document.removeEventListener('touchstart', handleGesture, true);
      document.removeEventListener('keydown', handleGesture, true);
    };

    const tryEnter = async () => {
      if (cancelled || pending) return;
      if (document.fullscreenElement) {
        detach();
        return;
      }
      pending = true;
      try {
        const entered = await enterDocumentFullscreen();
        if (entered && !cancelled) {
          detach();
        }
      } finally {
        pending = false;
      }
    };

    function handleGesture(event: Event) {
      if (document.fullscreenElement) {
        detach();
        return;
      }

      const target = event.target as HTMLElement | null;
      if (target?.closest?.('[data-fullscreen-skip="true"]')) return;

      if (event.type === 'keydown') {
        const key = (event as KeyboardEvent).key;
        if (key === 'Escape' || key === 'F11') return;
        if (
          target &&
          (target.tagName === 'INPUT' ||
            target.tagName === 'TEXTAREA' ||
            target.tagName === 'SELECT' ||
            target.isContentEditable)
        ) {
          return;
        }
      }

      void tryEnter();
    }

    // Akış önceki sayfada tam ekrana alınmışsa (ör. Ders Akışı kartı) dokunma.
    if (document.fullscreenElement) return;

    // Kiosk / PWA / hâlâ geçerli kullanıcı etkinliği varsa hemen dene.
    // Tarayıcı engellediyse ilk kullanıcı hareketinde tekrar dene.
    void tryEnter().then(() => {
      if (!cancelled && !document.fullscreenElement) attach();
    });

    return () => {
      cancelled = true;
      detach();
    };
  }, [enabled]);
}
