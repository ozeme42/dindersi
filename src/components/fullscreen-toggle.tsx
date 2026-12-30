'use client';

import { useCallback, useEffect, useState, type RefObject } from 'react';
import { Button } from '@/components/ui/button';
import { Expand, Minimize } from 'lucide-react';
import { cn } from '@/lib/utils';

// Aynı sayfada birden fazla FullscreenToggle olabildiği için tek bir global
// klavye dinleyicisi kullanılır; "F" tuşu yalnızca en son etkinleşen bileşeni tetikler.
const fullscreenToggleHandlers = new Set<() => void>();
let fullscreenShortcutAttached = false;

function ensureFullscreenShortcutListener() {
  if (typeof window === 'undefined' || fullscreenShortcutAttached) return;
  fullscreenShortcutAttached = true;

  window.addEventListener('keydown', (event) => {
    if (
      event.defaultPrevented ||
      event.isComposing ||
      event.repeat ||
      event.ctrlKey ||
      event.metaKey ||
      event.altKey ||
      event.key.toLowerCase() !== 'f'
    ) {
      return;
    }

    const target = event.target as HTMLElement | null;
    if (
      target &&
      (target.tagName === 'INPUT' ||
        target.tagName === 'TEXTAREA' ||
        target.tagName === 'SELECT' ||
        target.isContentEditable)
    ) {
      return;
    }

    if (document.querySelector('[role="dialog"]:not([data-state="closed"]), [role="alertdialog"]:not([data-state="closed"])')) {
      return;
    }

    if (fullscreenToggleHandlers.size === 0) return;

    event.preventDefault();
    const handlers = Array.from(fullscreenToggleHandlers);
    handlers[handlers.length - 1]();
  });
}

export function FullscreenToggle({ 
  elementRef,
  className,
  variant = "ghost",
  size,
  showLabel = false,
  iconSize = "h-4 w-4"
}: { 
  elementRef?: RefObject<HTMLElement | null>;
  className?: string;
  variant?: "default" | "destructive" | "outline" | "secondary" | "ghost" | "link";
  size?: "default" | "sm" | "lg" | "icon";
  showLabel?: boolean;
  iconSize?: string;
}) {
  const [isFullscreen, setIsFullscreen] = useState(false);

  useEffect(() => {
    const handleFullscreenChange = () => {
      setIsFullscreen(!!document.fullscreenElement);
    };

    document.addEventListener('fullscreenchange', handleFullscreenChange);

    return () => {
      document.removeEventListener('fullscreenchange', handleFullscreenChange);
    };
  }, []);

  const toggleFullscreen = useCallback(() => {
    if (!document.fullscreenElement) {
      // Using document.documentElement ensures body portals (Popovers, Selects, Dialogs)
      // remain inside the Fullscreen viewport and fully interactive.
      const el = (elementRef?.current) || document.documentElement;
      if (el.requestFullscreen) {
        el.requestFullscreen().catch(err => {
          console.error(`Error attempting to enable full-screen mode: ${err.message}`);
        });
      }
    } else {
      if (document.exitFullscreen) {
        document.exitFullscreen().catch(err => {
          console.error(`Error attempting to exit full-screen mode: ${err.message}`);
        });
      }
    }
  }, [elementRef]);

  useEffect(() => {
    ensureFullscreenShortcutListener();
    fullscreenToggleHandlers.add(toggleFullscreen);
    return () => {
      fullscreenToggleHandlers.delete(toggleFullscreen);
    };
  }, [toggleFullscreen]);

  const titleText = isFullscreen ? "Tam Ekrandan Çık (F)" : "Tam Ekran Yap (F)";

  return (
    <Button 
      variant={variant} 
      size={size || (showLabel ? "default" : "icon")} 
      data-fullscreen-skip="true"
      onClick={toggleFullscreen} 
      className={cn("transition-all shrink-0 cursor-pointer active:scale-95", className)}
      title={titleText}
      aria-label={titleText}
      aria-pressed={isFullscreen}
    >
      {isFullscreen ? (
        <Minimize className={cn(iconSize, showLabel && "mr-1.5")} />
      ) : (
        <Expand className={cn(iconSize, showLabel && "mr-1.5")} />
      )}
      {showLabel && (
        <span className="text-xs font-semibold">{isFullscreen ? "Küçült" : "Tam Ekran"}</span>
      )}
    </Button>
  );
}
