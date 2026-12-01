import { createAvatar } from '@dicebear/core';
import { lorelei } from '@dicebear/collection';
import { initials } from '@/lib/format';
import { cn } from '@/lib/utils';

export type AvatarSize = 'xs' | 'sm' | 'md' | 'default' | 'lg';

interface UserAvatarProps {
  user: { id?: string; name: string; avatarUrl?: string } | undefined;
  /** xs 20px · sm 24px · md/default 32px · lg 48px. */
  size?: AvatarSize;
  /** Foto em cinza (ausente). */
  muted?: boolean;
  /** Anel de destaque (ex.: usuário atual). */
  highlight?: boolean;
  /** Tooltip (padrão: nome). */
  title?: string;
  className?: string;
}

const SIZE: Record<AvatarSize, string> = {
  xs: 'size-5 text-[8px]',
  sm: 'size-6 text-[10px]',
  md: 'size-8 text-xs',
  default: 'size-8 text-xs',
  lg: 'size-12 text-base',
};

const BG = ['b6e3f4', 'c0aede', 'd1d4f9', 'ffd5dc', 'ffdfbf', 'c7f0d8', 'fde9a9', 'e0e7ee'];
const cache = new Map<string, string>();

/** Avatar local (data URI) gerado por seed; memoizado por seed. */
export function avatarDataUri(seed: string): string {
  const hit = cache.get(seed);
  if (hit) return hit;
  let h = 0;
  for (const c of seed) h = (h * 31 + c.charCodeAt(0)) >>> 0;
  const uri = createAvatar(lorelei, { seed, backgroundColor: [BG[h % BG.length]], radius: 50 }).toDataUri();
  cache.set(seed, uri);
  return uri;
}

export function UserAvatar({ user, size = 'default', muted, highlight, title, className }: UserAvatarProps) {
  const src = user?.avatarUrl ?? (user ? avatarDataUri(user.id ?? user.name) : undefined);
  return (
    <span
      data-slot="avatar"
      title={title ?? user?.name}
      className={cn(
        'relative inline-flex shrink-0 select-none items-center justify-center overflow-hidden rounded-full bg-muted font-medium text-muted-foreground',
        SIZE[size],
        muted && 'opacity-60 grayscale',
        highlight && (size === 'xs' || size === 'sm' ? 'ring-[1.5px] ring-brand' : 'ring-2 ring-brand ring-offset-1 ring-offset-background'),
        className,
      )}
    >
      {src ? (
        // eslint-disable-next-line @next/next/no-img-element
        <img src={src} alt={user?.name ?? ''} className="size-full object-cover" draggable={false} />
      ) : (
        initials(user?.name ?? '?')
      )}
    </span>
  );
}
