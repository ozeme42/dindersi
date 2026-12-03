'use client';

import { Avatar, AvatarFallback, AvatarImage } from '@/components/ui/avatar';
import { cn } from '@/lib/utils';
import { SHOP_ITEMS } from '@/lib/shop-config';

export type UserForAvatar = {
  displayName?: string | null;
  email?: string | null;
  photoURL?: string | null;
  avatar?: string | null;
  equippedBadgeId?: string | null;
  equippedFrameUrl?: string | null;
  [key: string]: any;
};

const FRAME_PADDING_MAP = {
  sm: 'p-[3px]',
  md: 'p-[4px]',
  lg: 'p-[6px]',
} as const;

export function UserAvatar({
  user,
  className,
  frameSize = 'md',
}: {
  user: UserForAvatar | null;
  className?: string;
  frameSize?: 'sm' | 'md' | 'lg';
}) {
  if (!user) {
    return (
      <Avatar className={className}>
        <AvatarFallback>?</AvatarFallback>
      </Avatar>
    );
  }

  const fallbackLetter = (user.displayName?.charAt(0) || user.email?.charAt(0) || '?').toUpperCase();
  const equippedBadge = SHOP_ITEMS.find(
    (item) => item.type === 'avatarBadge' && item.id === user.equippedBadgeId
  );
  const BadgeIcon = equippedBadge?.component;

  const rawFrame = user.equippedFrameUrl?.trim() || '';
  const hasFrame = rawFrame.length > 0;
  const frameBackground =
    rawFrame && (/^(https?:|\/)/.test(rawFrame) ? `url("${rawFrame}")` : rawFrame);

  return (
    <div
      className={cn(
        'relative h-10 w-10 shrink-0 rounded-full overflow-hidden',
        className,
        hasFrame && cn('!border-0 shadow-[0_6px_16px_-4px_rgba(15,23,42,0.22)] ring-1 ring-white/80', FRAME_PADDING_MAP[frameSize])
      )}
    >
      {hasFrame && (
        <>
          <span
            aria-hidden="true"
            className="absolute inset-0 rounded-full bg-gradient-to-br from-slate-100 via-white to-slate-200"
          />
          <span
            aria-hidden="true"
            className="absolute inset-0 rounded-full pointer-events-none"
            style={{
              backgroundImage: frameBackground,
              backgroundSize: 'cover',
              backgroundPosition: 'center',
            }}
          />
          <span
            aria-hidden="true"
            className="absolute inset-0 rounded-full pointer-events-none ring-1 ring-inset ring-white/60"
          />
        </>
      )}

      <div
        className={cn(
          'relative z-10 w-full h-full rounded-full overflow-hidden',
          hasFrame && 'bg-white p-[2px] shadow-inner'
        )}
      >
        <Avatar className="w-full h-full">
          {BadgeIcon ? (
            <div className="w-full h-full flex items-center justify-center rounded-full bg-gradient-to-br from-white via-sky-50 to-indigo-50/90 overflow-hidden p-[4%] ring-1 ring-inset ring-slate-200/80 shadow-inner">
              <BadgeIcon className="w-full h-full" />
            </div>
          ) : (
            <>
              <AvatarImage
                src={user.avatar || user.photoURL || undefined}
                alt={user.displayName || ''}
                data-ai-hint="profile picture"
              />
              <AvatarFallback className="bg-gradient-to-br from-sky-100 to-indigo-100 text-indigo-800 font-black">
                {fallbackLetter}
              </AvatarFallback>
            </>
          )}
        </Avatar>
      </div>
    </div>
  );
}
