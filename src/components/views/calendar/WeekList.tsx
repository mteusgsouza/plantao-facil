'use client';

import { isSameDay } from 'date-fns';
import { ChevronRight } from 'lucide-react';
import { formatDayShort } from '@/lib/format';
import { useDoubleShiftIds } from '@/components/shift/DoubleInfo';
import { useMockStore } from '@/lib/mock/store';
import { StaffingCount } from '@/components/staffing/StaffingCount';
import { cn } from '@/lib/utils';
import { rosterForDay } from './groupData';
import { ExtraLink, PersonChip, PeriodIcon, type WeekRosterProps } from './RosterParts';

const PERIODS = ['day', 'night'] as const;

/** Semana em mobile: lista de dias, cada um com as duas linhas e fileira rolável de fotos. */
export function WeekList({ groupId, days, manager, onOpenDay, className, ...props }: WeekRosterProps) {
  const { state, now, currentUserId } = useMockStore();
  const doubleIds = useDoubleShiftIds(manager);
  return (
    <div data-slot="week-list" {...props} className={cn('flex flex-col gap-3 md:hidden', className)}>
      {days.map((d) => {
        const r = rosterForDay(state, groupId, d, { currentUserId, doubleIds });
        const today = isSameDay(d, now);
        return (
          <section
            key={d.toISOString()}
            className={cn('rounded-xl border bg-card px-3 py-2', today && 'ring-1 ring-primary')}
            aria-label={formatDayShort(d)}
          >
            <button
              type="button"
              onClick={() => onOpenDay(d)}
              className="flex min-h-9 w-full items-center justify-between text-left outline-none focus-visible:underline"
            >
              <h3 className={cn('text-sm font-semibold capitalize', today && 'text-primary')}>
                {today ? 'Hoje · ' : ''}
                {formatDayShort(d)}
              </h3>
              <ChevronRight className="size-4 text-muted-foreground" aria-hidden />
            </button>
            <div className="divide-y">
              {PERIODS.map((period) => (
                <div key={period} className="flex gap-2.5 py-2">
                  <PeriodIcon period={period} className="size-9" />
                  <div className="min-w-0 flex-1">
                    <div className="mb-0.5 flex flex-wrap items-center gap-2">
                      <StaffingCount slot={r[period].staffing} manager={manager} />
                      {manager && r[period].staffing.level !== 'ok' ? (
                        <ExtraLink groupId={groupId} date={d} period={period} compact />
                      ) : null}
                    </div>
                    {r[period].people.length ? (
                      <div className="-mx-1 flex gap-0.5 overflow-x-auto px-1 pb-1">
                        {r[period].people.map((p) => (
                          <PersonChip key={p.shift.id} person={p} />
                        ))}
                      </div>
                    ) : (
                      <p className="py-1 text-xs text-muted-foreground">Ninguém escalado</p>
                    )}
                  </div>
                </div>
              ))}
            </div>
          </section>
        );
      })}
    </div>
  );
}
