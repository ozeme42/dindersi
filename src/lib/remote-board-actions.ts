'use client';

export function generateRemoteSessionCode(): string {
    const chars = '23456789ABCDEFGHJKLMNPQRSTUVWXYZ';
    let code = '';
    for (let i = 0; i < 6; i++) {
        code += chars.charAt(Math.floor(Math.random() * chars.length));
    }
    return code;
}

export function resolveTargetAtPercent(
    xPercent: number,
    yPercent: number,
    cursorElementId = 'qr-remote-cursor'
): { el: Element | null; targetWin: Window; clientX: number; clientY: number } {
    const px = Math.max(0, Math.min(window.innerWidth - 1, (window.innerWidth * xPercent) / 100));
    const py = Math.max(0, Math.min(window.innerHeight - 1, (window.innerHeight * yPercent) / 100));

    const cursorNode = document.getElementById(cursorElementId);
    if (cursorNode) cursorNode.style.visibility = 'hidden';

    let el: Element | null = document.elementFromPoint(px, py);
    let targetWin: Window = window;
    let clientX = px;
    let clientY = py;

    if (el && el.tagName === 'IFRAME') {
        const iframe = el as HTMLIFrameElement;
        try {
            const iDoc = iframe.contentDocument;
            if (iDoc) {
                const rect = iframe.getBoundingClientRect();
                const ix = px - rect.left;
                const iy = py - rect.top;
                const innerEl = iDoc.elementFromPoint(ix, iy);
                if (innerEl) {
                    el = innerEl;
                    targetWin = iframe.contentWindow || window;
                    clientX = ix;
                    clientY = iy;
                }
            }
        } catch {
            // Cross-origin iframe erişimine izin verilmez
        }
    }

    if (cursorNode) cursorNode.style.visibility = 'visible';
    return { el, targetWin, clientX, clientY };
}

export function simulateRemoteClickAt(
    xPercent: number,
    yPercent: number,
    cursorElementId = 'qr-remote-cursor'
): boolean {
    const { el, targetWin, clientX, clientY } = resolveTargetAtPercent(xPercent, yPercent, cursorElementId);
    if (!el || !(el instanceof HTMLElement)) return false;

    const clickable =
        (el.closest('button, a, [role="button"], input, select, textarea, label, [data-clickable="true"]') as HTMLElement) || el;
    const mouseInit: MouseEventInit = { view: targetWin, bubbles: true, cancelable: true, clientX, clientY };

    try {
        const WinPointerEvent = (targetWin as any).PointerEvent || (typeof PointerEvent !== 'undefined' ? PointerEvent : null);
        const WinMouseEvent = (targetWin as any).MouseEvent || MouseEvent;
        if (WinPointerEvent) {
            clickable.dispatchEvent(
                new WinPointerEvent('pointerdown', { ...mouseInit, pointerId: 1, pointerType: 'touch', isPrimary: true })
            );
        }
        clickable.dispatchEvent(new WinMouseEvent('mousedown', mouseInit));
        if (WinPointerEvent) {
            clickable.dispatchEvent(
                new WinPointerEvent('pointerup', { ...mouseInit, pointerId: 1, pointerType: 'touch', isPrimary: true })
            );
        }
        clickable.dispatchEvent(new WinMouseEvent('mouseup', mouseInit));
    } catch {
        // PointerEvent fallback
    }

    clickable.click();
    return true;
}

export function simulateRemoteScrollAt(
    xPercent: number,
    yPercent: number,
    deltaY: number,
    cursorElementId = 'qr-remote-cursor'
): void {
    const { el, targetWin } = resolveTargetAtPercent(xPercent, yPercent, cursorElementId);
    let cur: Element | null = el;
    while (cur && cur !== cur.ownerDocument?.documentElement) {
        const style = targetWin.getComputedStyle(cur);
        const overflowY = style.overflowY;
        if ((overflowY === 'auto' || overflowY === 'scroll') && cur.scrollHeight > cur.clientHeight + 4) {
            cur.scrollBy({ top: deltaY, behavior: 'smooth' });
            return;
        }
        cur = cur.parentElement;
    }

    const activeScroll = document.querySelector('[role="dialog"] [class*="overflow-y-auto"], main [class*="overflow-y-auto"]') as HTMLElement | null;
    if (activeScroll && activeScroll.scrollHeight > activeScroll.clientHeight + 4) {
        activeScroll.scrollBy({ top: deltaY, behavior: 'smooth' });
    } else {
        targetWin.scrollBy({ top: deltaY, behavior: 'smooth' });
    }
}
