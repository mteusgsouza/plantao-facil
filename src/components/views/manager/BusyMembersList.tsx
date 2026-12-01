import type { ComponentProps } from 'react';
import { UserAvatar } from '@/components/common/UserAvatar';
import { cn } from '@/lib/utils';
import type { ExtraCandidate } from './extra-utils';

export interface BusyMembersListProps extends Omit<ComponentProps<'section'>, 'children'> {
  members: ExtraCandidate[];
}

/** Membros indisponíveis no turno escolhido (sem expor o motivo). */
export function BusyMembersList({ members, className, ...props }: BusyMembersListProps) {
  if (members.length === 0) return null;
  return (
    <section data-slot="busy-members-list" {...props} className={cn(className)}>
      <h2 className="mb-2 font-display text-base font-semibold">Indisponíveis</h2>
      <ul className="space-y-1.5">
        {members.map(({ user, already }) => (
          <li
            key={user.id}
            className="flex min-h-11 items-center gap-3 rounded-xl border bg-muted/40 px-3 py-2 text-muted-foreground"
          >
            <UserAvatar user={user} size="sm" className="opacity-60" />
            <span className="min-w-0 flex-1 truncate text-sm">{user.name}</span>
            <span className="text-xs">{already ? 'já escalado' : 'indisponível'}</span>
          </li>
        ))}
      </ul>
    </section>
  );
}
