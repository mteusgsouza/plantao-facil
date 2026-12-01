import { createAvatar } from '@dicebear/core';
import { lorelei } from '@dicebear/collection';
import { initials } from '@/lib/format';
import type { ComponentProps } from 'react';
import { cn } from '@/lib/utils';

export type AvatarSize = 'xs' | 'sm' | 'md' | 'default' | 'lg';

export interface UserAvatarProps extends Omit<ComponentProps<'span'>, 'children'> {
  user: { id?: string; name: string; avatarUrl?: string } | undefined;
  /** xs 20px · sm 24px · md/default 32px · lg 48px. */
  size?: AvatarSize;
  /** Foto em cinza (ausente). */
  muted?: boolean;
  /** Anel de destaque (ex.: usuário atual). */
  highlight?: boolean;
  /** Tooltip (padrão: nome). */
  title?: string;
  classNames?: Partial<Record<'root' | 'image', string>>;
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

const RING_SMALL = 'ring-[1.5px] ring-brand';
const RING_LARGE = 'ring-2 ring-brand ring-offset-1 ring-offset-background';
const highlightClass = (size: AvatarSize) => (size === 'xs' || size === 'sm' ? RING_SMALL : RING_LARGE);

function avatarSrc(user: UserAvatarProps['user']) {
  if (!user) return undefined;
  return user.avatarUrl ?? avatarDataUri(user.id ?? user.name);
}

export function UserAvatar({
  user,
  size = 'default',
  muted,
  highlight,
  title,
  className,
  classNames,
  ...props
}: UserAvatarProps) {
  const src = avatarSrc(user);
  return (
    <span
      data-slot="avatar"
      data-size={size}
      data-muted={muted ? '' : undefined}
      data-highlight={highlight ? '' : undefined}
      title={title ?? user?.name}
      {...props}
      className={cn(
        'relative inline-flex shrink-0 items-center justify-center overflow-hidden rounded-full bg-muted font-medium text-muted-foreground select-none',
        SIZE[size],
        muted && 'opacity-60 grayscale',
        highlight && highlightClass(size),
        classNames?.root,
        className,
      )}
    >
      {src ? (
        // eslint-disable-next-line @next/next/no-img-element -- data URI local (dicebear) ou foto externa sem otimização: next/image não agrega aqui
        <img
          data-slot="avatar-image"
          src={src}
          alt={user?.name ?? ''}
          className={cn('size-full object-cover', classNames?.image)}
          draggable={false}
          // Fotos do Google (lh3.googleusercontent.com) podem ser recusadas com Referer de outro site.
          referrerPolicy="no-referrer"
        />
      ) : (
        initials(user?.name ?? '?')
      )}
    </span>
  );
}
