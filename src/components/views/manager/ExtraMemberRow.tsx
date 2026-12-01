import type { ComponentProps } from 'react';
import { UserAvatar } from '@/components/common/UserAvatar';
import { cn } from '@/lib/utils';
import type { ExtraCandidate } from './extra-utils';

export interface ExtraMemberRowProps extends Omit<ComponentProps<'li'>, 'children' | 'onChange'> {
  candidate: Pick<ExtraCandidate, 'user' | 'count' | 'doubleText'>;
  checked: boolean;
  onPick: (userId: string) => void;
}

/** Linha selecionável de um membro a convidar para o extra. */
export function ExtraMemberRow({ candidate, checked, onPick, className, ...props }: ExtraMemberRowProps) {
  const { user, count, doubleText } = candidate;
  return (
    <li data-slot="extra-member-row" data-selected={checked || undefined} {...props} className={className}>
      <label
        className={cn(
          'flex min-h-11 cursor-pointer items-center gap-3 rounded-xl border bg-card p-3 has-[:focus-visible]:ring-2 has-[:focus-visible]:ring-ring',
          checked && 'border-primary bg-accent',
        )}
      >
        <input
          type="checkbox"
          className="size-5 accent-[var(--primary)]"
          checked={checked}
          onChange={() => onPick(user.id)}
        />
        <UserAvatar user={user} size="sm" />
        <span className="min-w-0 flex-1">
          <span className="block truncate text-sm font-medium">{user.name}</span>
          {doubleText ? <span className="block text-xs text-muted-foreground num">{doubleText}</span> : null}
        </span>
        <span className="text-xs text-muted-foreground num">
          {count} {count === 1 ? 'plantão' : 'plantões'} no mês
        </span>
      </label>
    </li>
  );
}
