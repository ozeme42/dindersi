'use client';

type FullscreenDoc = Document & {
  webkitFullscreenElement?: Element | null;
  webkitExitFullscreen?: () => Promise<void> | void;
};

type FullscreenTarget = HTMLElement & {
  webkitRequestFullscreen?: () => Promise<void> | void;
};

/** Belgeyi (documentElement) tam ekrana alır. Tarayıcı kısıtlarsa false döner. */
export async function enterDocumentFullscreen(): Promise<boolean> {
  if (typeof document === 'undefined') return false;
  const doc = document as FullscreenDoc;
  if (doc.fullscreenElement || doc.webkitFullscreenElement) return true;

  const target = doc.documentElement as FullscreenTarget;
  try {
    if (typeof target.requestFullscreen === 'function') {
      await target.requestFullscreen();
    } else if (typeof target.webkitRequestFullscreen === 'function') {
      await Promise.resolve(target.webkitRequestFullscreen());
    } else {
      return false;
    }
  } catch {
    return false;
  }

  return Boolean(doc.fullscreenElement || doc.webkitFullscreenElement);
}

/** Belge tam ekrandan çıkarır. */
export async function exitDocumentFullscreen(): Promise<void> {
  if (typeof document === 'undefined') return;
  const doc = document as FullscreenDoc;
  if (!doc.fullscreenElement && !doc.webkitFullscreenElement) return;
  try {
    if (typeof doc.exitFullscreen === 'function') {
      await doc.exitFullscreen();
    } else if (typeof doc.webkitExitFullscreen === 'function') {
      await Promise.resolve(doc.webkitExitFullscreen());
    }
  } catch {
    // yoksay
  }
}
