import type { ComponentProps } from 'react';
import { DoubleFlag } from '@/components/shift/DoubleFlag';
import { UserAvatar, type AvatarSize } from './UserAvatar';
import { cn } from '@/lib/utils';

type StackUser = { id?: string; name: string; avatarUrl?: string; /** Tooltip da foto. */ title?: string };

export interface AvatarStackProps extends Omit<ComponentProps<'div'>, 'children'> {
  users: (StackUser | undefined)[];
  /** Máximo de fotos visíveis antes do "+N". Padrão 3. */
  max?: number;
  size?: AvatarSize;
  /** Ids a destacar com anel (usuário atual). */
  highlightIds?: string[];
  /** Ids ausentes (foto cinza). */
  mutedIds?: string[];
  /** Ids emendados: ganham o selo `DoubleFlag` no canto da foto. */
  flaggedIds?: string[];
  classNames?: Partial<Record<'root' | 'avatar' | 'more', string>>;
}

const MORE_SIZE: Record<AvatarSize, string> = {
  xs: 'size-5 text-[9px]',
  sm: 'size-6 text-[10px]',
  md: 'size-8 text-xs',
  default: 'size-8 text-xs',
  lg: 'size-12 text-sm',
};

/** Fotos sobrepostas com contador "+N". */
export function AvatarStack({
  users,
  max = 3,
  size = 'sm',
  highlightIds,
  mutedIds,
  flaggedIds,
  className,
  classNames,
  ...props
}: AvatarStackProps) {
  const list = users.filter((u): u is StackUser => !!u);
  const shown = list.slice(0, max);
  const extra = list.length - shown.length;
  return (
    <div
      data-slot="avatar-stack"
      {...props}
      className={cn('flex items-center -space-x-1.5', classNames?.root, className)}
    >
      {shown.map((u, i) => {
        const avatar = (
          <UserAvatar
            key={u.id ?? i}
            user={u}
            size={size}
            title={u.title}
            muted={!!u.id && mutedIds?.includes(u.id)}
            highlight={!!u.id && highlightIds?.includes(u.id)}
            className={cn('border-2 border-background', classNames?.avatar)}
          />
        );
        if (!u.id || !flaggedIds?.includes(u.id)) return avatar;
        return (
          <span key={u.id} data-slot="avatar-stack-item" className="relative inline-flex">
            {avatar}
            <DoubleFlag />
          </span>
        );
      })}
      {extra > 0 ? (
        <span
          data-slot="avatar-stack-more"
          className={cn(
            'flex shrink-0 items-center justify-center rounded-full border-2 border-background bg-muted font-medium text-muted-foreground num',
            MORE_SIZE[size],
            classNames?.more,
          )}
          title={list
            .slice(max)
            .map((u) => u.name)
            .join(', ')}
        >
          +{extra}
        </span>
      ) : null}
    </div>
  );
}
