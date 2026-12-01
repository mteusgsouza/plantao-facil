'use client';

import { UserAvatar } from '@/components/common/UserAvatar';
import { firstName } from '@/lib/format';
import { roleIn, userById } from '@/lib/mock/selectors';
import { useMockStore } from '@/lib/mock/store';
import type { Shift } from '@/lib/types';
import { cn } from '@/lib/utils';

export interface ShiftMatesProps extends React.ComponentProps<'section'> {
  shift: Shift;
}

/** Colegas escalados no mesmo turno e grupo. */
export function ShiftMates({ shift, className, ...props }: ShiftMatesProps) {
  const { state, currentUserId } = useMockStore();
  const mates = state.shifts.filter(
    (s) =>
      s.id !== shift.id &&
      s.groupId === shift.groupId &&
      s.startsAt === shift.startsAt &&
      ['scheduled', 'swapped'].includes(s.status),
  );
  return (
    <section data-slot="shift-mates" {...props} className={cn('rounded-xl border bg-card p-4', className)}>
      <h2 className="mb-2 font-display text-base font-semibold">Colegas do turno</h2>
      {mates.length ? (
        <ul className="grid gap-2 sm:grid-cols-2">
          {mates.map((s) => {
            const u = userById(state, s.assignedUserId);
            const role = roleIn(state, s.groupId, s.assignedUserId);
            return (
              <li key={s.id} className="flex items-center gap-3">
                <UserAvatar user={u} />
                <div className="min-w-0 leading-tight">
                  <p className="truncate text-sm font-medium">
                    {s.assignedUserId === currentUserId
                      ? 'Você'
                      : firstName(u?.name ?? '?') + (u ? ' ' + u.name.split(' ').slice(1).join(' ') : '')}
                  </p>
                  <p className="text-xs text-muted-foreground">{role === 'manager' ? 'Gerente' : 'Membro'}</p>
                </div>
              </li>
            );
          })}
        </ul>
      ) : (
        <p className="text-sm text-muted-foreground">Ninguém mais escalado neste turno.</p>
      )}
    </section>
  );
}
