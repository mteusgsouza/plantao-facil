'use client';

import Link from 'next/link';
import { isSameDay } from 'date-fns';
import { ChevronRight, Repeat } from 'lucide-react';
import { ShiftStatusBadge } from '@/components/common/StatusBadge';
import { UserAvatar } from '@/components/common/UserAvatar';
import { formatDayShort } from '@/lib/format';
import { groupById, roleIn } from '@/lib/mock/selectors';
import { DoubleFlag } from '@/components/shift/DoubleFlag';
import { useDoubleShiftIds } from '@/components/shift/DoubleInfo';
import { useMockStore } from '@/lib/mock/store';
import type { Period } from '@/lib/types';
import { TONES } from '@/lib/ui/colors';
import { StaffingCount } from '@/components/staffing/StaffingCount';
import { cn } from '@/lib/utils';
import { rosterForDay } from './groupData';
import { ExtraLink, PeriodIcon } from './RosterParts';

const PERIODS = ['day', 'night'] as const;

const PERIOD_RANGE: Record<Period, string> = { day: 'Diurno · 07h–19h', night: 'Noturno · 19h–07h' };

/** Dia detalhado: dois turnos com foto grande, nome, papel, status, grupo e atalho para o plantão. */
export function DayRoster({
  groupId,
  date,
  manager,
  className,
  ...props
}: { groupId: string; date: Date; manager: boolean } & React.ComponentProps<'section'>) {
  const { state, now, currentUserId } = useMockStore();
  const doubleIds = useDoubleShiftIds(manager);
  const r = rosterForDay(state, groupId, date, { currentUserId, doubleIds });
  const group = groupById(state, groupId);
  const isToday = isSameDay(date, now);
  return (
    <section
      data-slot="day-roster"
      aria-label={formatDayShort(date)}
      {...props}
      className={cn('rounded-xl border bg-card px-3 py-2', isToday && 'ring-1 ring-primary', className)}
    >
      <h3 className={cn('pt-1 text-sm font-semibold capitalize', isToday && 'text-primary')}>
        {isToday ? 'Hoje · ' : ''}
        {formatDayShort(date)}
      </h3>
      <div className="divide-y">
        {PERIODS.map((period) => {
          const slot = r[period];
          return (
            <div key={period} className="py-3">
              <div className="mb-2 flex flex-wrap items-center gap-2">
                <PeriodIcon period={period} className="size-8" />
                <span className="text-xs font-medium text-muted-foreground">{PERIOD_RANGE[period]}</span>
                <StaffingCount slot={slot.staffing} manager={manager} />
                {manager && slot.staffing.level !== 'ok' ? (
                  <ExtraLink groupId={groupId} date={date} period={period} />
                ) : null}
              </div>
              {slot.people.length ? (
                <ul className="grid gap-2 sm:grid-cols-2">
                  {slot.people.map((p) => (
                    <li key={p.shift.id}>
                      <Link
                        href={`/plantao/${p.shift.id}`}
                        className="flex min-h-14 items-center gap-3 rounded-xl border p-2 transition-colors outline-none hover:bg-muted/60 focus-visible:ring-2 focus-visible:ring-ring"
                      >
                        <span className="relative inline-flex shrink-0">
                          <UserAvatar user={p.user} size="lg" muted={p.absent} highlight={p.mine} />
                          {p.inDouble ? <DoubleFlag className="size-5" /> : null}
                        </span>
                        <div className="min-w-0 flex-1 leading-tight">
                          <p
                            className={cn(
                              'truncate text-sm font-medium',
                              p.absent && 'text-muted-foreground line-through',
                            )}
                          >
                            {p.user?.name ?? '?'}
                            {p.mine ? ' (você)' : ''}
                          </p>
                          <p className="truncate text-xs text-muted-foreground">
                            {roleIn(state, groupId, p.shift.assignedUserId) === 'manager' ? 'Gerente' : 'Membro'}
                            {group ? ` · ${group.name}` : ''}
                          </p>
                          {p.replaced ? (
                            <p className={cn('text-[11px]', TONES.swapped.text)}>
                              <Repeat className="mr-0.5 inline size-3" aria-hidden />
                              no lugar de {p.replaced}
                              {p.hops > 1 ? ` · ${p.hops} trocas` : ''}
                            </p>
                          ) : null}
                          {p.chain ? (
                            <p data-slot="roster-chain" className="truncate text-[11px] text-muted-foreground">
                              {p.chain}
                            </p>
                          ) : null}
                        </div>
                        <ShiftStatusBadge status={p.shift.status} kind={p.shift.kind} masked={p.maskedAbsence} />
                        <ChevronRight className="size-4 shrink-0 text-muted-foreground" aria-hidden />
                      </Link>
                    </li>
                  ))}
                </ul>
              ) : (
                <p className="text-xs text-muted-foreground">Ninguém escalado</p>
              )}
            </div>
          );
        })}
      </div>
    </section>
  );
}
