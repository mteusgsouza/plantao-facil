import { UserAvatar, type AvatarSize } from './UserAvatar';
import { cn } from '@/lib/utils';

type StackUser = { id?: string; name: string; avatarUrl?: string; /** Tooltip da foto. */ title?: string };

interface AvatarStackProps {
  users: (StackUser | undefined)[];
  /** Máximo de fotos visíveis antes do "+N". Padrão 3. */
  max?: number;
  size?: AvatarSize;
  /** Ids a destacar com anel (usuário atual). */
  highlightIds?: string[];
  /** Ids ausentes (foto cinza). */
  mutedIds?: string[];
  className?: string;
}

/** Fotos sobrepostas com contador "+N". */
export function AvatarStack({ users, max = 3, size = 'sm', highlightIds, mutedIds, className }: AvatarStackProps) {
  const list = users.filter((u): u is StackUser => !!u);
  const shown = list.slice(0, max);
  const extra = list.length - shown.length;
  const dim = size === 'xs' ? 'size-5 text-[9px]' : size === 'sm' ? 'size-6 text-[10px]' : size === 'lg' ? 'size-12 text-sm' : 'size-8 text-xs';
  return (
    <div className={cn('flex items-center -space-x-1.5', className)}>
      {shown.map((u, i) => (
        <UserAvatar
          key={u.id ?? i}
          user={u}
          size={size}
          title={u.title}
          muted={!!u.id && mutedIds?.includes(u.id)}
          highlight={!!u.id && highlightIds?.includes(u.id)}
          className="border-2 border-background"
        />
      ))}
      {extra > 0 ? (
        <span
          className={cn('num flex shrink-0 items-center justify-center rounded-full border-2 border-background bg-muted font-medium text-muted-foreground', dim)}
          title={list.slice(max).map((u) => u.name).join(', ')}
        >
          +{extra}
        </span>
      ) : null}
    </div>
  );
}
