export type SmartboardLaunchSelection = {
  className?: string;
  courseName?: string;
  unitName?: string;
  topicName?: string;
};

export type SmartboardLastLaunch = {
  href: string;
  selection: SmartboardLaunchSelection;
  label?: string;
  savedAt: string;
};

const STORAGE_PREFIX = 'dindersi_smartboard_last_launch_v1:';

function getStorageKey(gameKey: string) {
  return `${STORAGE_PREFIX}${gameKey}`;
}

function isValidLaunchHref(href: string): boolean {
  return (
    href.startsWith('/teacher/smartboard/') &&
    href.includes('/oyun?') &&
    !href.includes('..') &&
    !href.includes('//')
  );
}

export function readLastSmartboardLaunch(gameKey: string): SmartboardLastLaunch | null {
  if (typeof window === 'undefined') return null;
  try {
    const raw = window.localStorage.getItem(getStorageKey(gameKey));
    if (!raw) return null;
    const parsed = JSON.parse(raw) as Partial<SmartboardLastLaunch> | null;
    if (!parsed || typeof parsed.href !== 'string' || !isValidLaunchHref(parsed.href)) {
      return null;
    }
    const selection = parsed.selection && typeof parsed.selection === 'object' ? parsed.selection : {};
    return {
      href: parsed.href,
      selection: {
        className: typeof selection.className === 'string' ? selection.className : undefined,
        courseName: typeof selection.courseName === 'string' ? selection.courseName : undefined,
        unitName: typeof selection.unitName === 'string' ? selection.unitName : undefined,
        topicName: typeof selection.topicName === 'string' ? selection.topicName : undefined,
      },
      label: typeof parsed.label === 'string' ? parsed.label : undefined,
      savedAt: typeof parsed.savedAt === 'string' ? parsed.savedAt : '',
    };
  } catch {
    return null;
  }
}

export function saveLastSmartboardLaunch(
  gameKey: string,
  launch: { href: string; selection: SmartboardLaunchSelection; label?: string }
): void {
  if (typeof window === 'undefined') return;
  if (!isValidLaunchHref(launch.href)) return;
  try {
    const payload: SmartboardLastLaunch = {
      href: launch.href,
      selection: launch.selection,
      label: launch.label,
      savedAt: new Date().toISOString(),
    };
    window.localStorage.setItem(getStorageKey(gameKey), JSON.stringify(payload));
  } catch {
    // localStorage kullanılamıyorsa sessizce geç
  }
}

export function clearLastSmartboardLaunch(gameKey: string): void {
  if (typeof window === 'undefined') return;
  try {
    window.localStorage.removeItem(getStorageKey(gameKey));
  } catch {
    // yoksay
  }
}

export function formatSmartboardLaunchSummary(selection: SmartboardLaunchSelection): string {
  return [selection.className, selection.courseName, selection.unitName, selection.topicName]
    .map((part) => (part || '').trim())
    .filter(Boolean)
    .join(' · ');
}
