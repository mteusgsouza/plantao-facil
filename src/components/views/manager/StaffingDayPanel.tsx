'use client';

import Link from 'next/link';
import { Moon, Sun, UserPlus } from 'lucide-react';
import type { ComponentProps } from 'react';
import { LevelBadge, ShiftStatusBadge } from '@/components/common/StatusBadge';
import { UserAvatar } from '@/components/common/UserAvatar';
import { buttonVariants } from '@/components/ui/button';
import { formatDayLong } from '@/lib/format';
import { shiftsForGroupDay, staffingForDay, userById } from '@/lib/mock/selectors';
import { DoubleFlag } from '@/components/shift/DoubleFlag';
import { useDoubleShiftIds } from '@/components/shift/DoubleInfo';
import { useMockStore } from '@/lib/mock/store';
import { PERIOD_LABEL } from '@/lib/ui/colors';
import { cn } from '@/lib/utils';
import { dateKey, PERIODS } from './staffing-utils';

export interface StaffingDayPanelProps extends Omit<ComponentProps<'section'>, 'children'> {
  groupId: string;
  date: Date;
}

/** Detalhe do dia selecionado: quem está escalado em cada turno e atalho para convocar extra. */
export function StaffingDayPanel({ groupId, date, className, ...props }: StaffingDayPanelProps) {
  const { state } = useMockStore();
  const doubleIds = useDoubleShiftIds(true);
  const st = staffingForDay(state, groupId, date);
  const shifts = shiftsForGroupDay(state, groupId, date);
  return (
    <section
      data-slot="staffing-day-panel"
      aria-live="polite"
      {...props}
      className={cn('rounded-xl border bg-card p-4', className)}
    >
      <h2 className="font-display text-base font-semibold capitalize">{formatDayLong(date)}</h2>
      <div className="mt-3 grid gap-4 md:grid-cols-2">
        {PERIODS.map((p) => {
          const list = shifts.filter((s) => s.period === p);
          const slot = st[p];
          return (
            <div key={p}>
              <div className="mb-2 flex items-center gap-2">
                {p === 'day' ? <Sun className="size-4 text-day-fg" /> : <Moon className="size-4 text-night-fg" />}
                <span className="text-sm font-medium">{PERIOD_LABEL[p]}</span>
                <span className="text-sm text-muted-foreground num">
                  {slot.count}/{slot.min}
                </span>
                <LevelBadge level={slot.level} className="ml-auto" />
              </div>
              {list.length === 0 ? (
                <p className="text-sm text-muted-foreground">Ninguém escalado.</p>
              ) : (
                <ul className="space-y-1.5">
                  {list.map((s) => {
                    const u = userById(state, s.assignedUserId);
                    const struck = s.status === 'absent' || s.status === 'medical_leave' || s.status === 'cancelled';
                    return (
                      <li key={s.id} className="flex items-center gap-2 text-sm">
                        <span className="relative inline-flex shrink-0">
                          <UserAvatar user={u} size="sm" />
                          {doubleIds.has(s.id) ? <DoubleFlag /> : null}
                        </span>
                        <span className={cn('min-w-0 flex-1 truncate', struck && 'text-muted-foreground line-through')}>
                          {u?.name ?? 'Membro'}
                        </span>
                        <ShiftStatusBadge status={s.status} kind={s.kind} />
                      </li>
                    );
                  })}
                </ul>
              )}
              {slot.level !== 'ok' ? (
                <Link
                  href={`/gerente/extra?date=${dateKey(date)}&period=${p}`}
                  className={cn(buttonVariants({ variant: 'outline' }), 'mt-3 h-11 w-full')}
                >
                  <UserPlus /> Convocar extra
                </Link>
              ) : null}
            </div>
          );
        })}
      </div>
    </section>
  );
}
