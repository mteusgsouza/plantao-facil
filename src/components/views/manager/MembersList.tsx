'use client';

import { Users } from 'lucide-react';
import type { ComponentProps } from 'react';
import { toast } from 'sonner';
import { EmptyState } from '@/components/common/EmptyState';
import { UserAvatar } from '@/components/common/UserAvatar';
import { membersOfGroup } from '@/lib/mock/selectors';
import { useMockStore } from '@/lib/mock/store';
import { useBusy } from '@/lib/ui/useBusy';
import type { Role } from '@/lib/types';
import { cn } from '@/lib/utils';

export interface MembersListProps extends Omit<ComponentProps<'section'>, 'children'> {
  groupId: string;
}

/** Pessoas do grupo (gerentes primeiro) com troca de papel. */
export function MembersList({ groupId, className, ...props }: MembersListProps) {
  const { state, setMemberRole, currentUserId } = useMockStore();
  const { busy, run } = useBusy();
  const members = membersOfGroup(state, groupId).sort((a, b) =>
    a.role === b.role ? a.user.name.localeCompare(b.user.name) : a.role === 'manager' ? -1 : 1,
  );

  const change = (userId: string, name: string, role: Role) =>
    run(async () => {
      const r = await setMemberRole(groupId, userId, role);
      if (!r.ok) return toast.error(r.error ?? 'Não foi possível mudar o papel.');
      toast.success(role === 'manager' ? `${name} agora é gerente` : `${name} agora é membro`);
    });

  return (
    <section data-slot="members-list" {...props} className={cn(className)}>
      <h2 className="mb-2 font-display text-base font-semibold">
        Pessoas do grupo <span className="text-sm font-normal text-muted-foreground num">({members.length})</span>
      </h2>
      {members.length === 0 ? (
        <EmptyState icon={Users} title="Sem membros" description="Convide pessoas pelo botão acima." />
      ) : (
        <ul className="space-y-2">
          {members.map((m) => (
            <li key={m.userId} className="flex items-center gap-3 rounded-xl border bg-card p-3">
              <UserAvatar user={m.user} />
              <div className="min-w-0 flex-1">
                <p className="truncate text-sm font-medium">
                  {m.user.name}
                  {m.userId === currentUserId ? ' (você)' : ''}
                </p>
                <p className="truncate text-xs text-muted-foreground">{m.user.email}</p>
              </div>
              <label className="sr-only" htmlFor={`role-${m.userId}`}>
                Papel de {m.user.name}
              </label>
              <select
                id={`role-${m.userId}`}
                value={m.role}
                disabled={busy}
                onChange={(e) => change(m.userId, m.user.name, e.target.value as Role)}
                className="h-11 rounded-lg border bg-background px-2 text-sm outline-none focus-visible:ring-2 focus-visible:ring-ring"
              >
                <option value="member">Membro</option>
                <option value="manager">Gerente</option>
              </select>
            </li>
          ))}
        </ul>
      )}
    </section>
  );
}
