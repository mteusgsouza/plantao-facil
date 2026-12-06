'use client';

import { isSameDay } from 'date-fns';
import { Repeat } from 'lucide-react';
import { AvatarStack } from '@/components/common/AvatarStack';
import { firstName, formatDayShort } from '@/lib/format';
import { useDoubleShiftIds } from '@/components/shift/DoubleInfo';
import { useMockStore } from '@/lib/mock/store';
import { PERIOD_TONE, TONES } from '@/lib/ui/colors';
import { StaffingCount } from '@/components/staffing/StaffingCount';
import { cn } from '@/lib/utils';
import { rosterForDay, stackUser } from './groupData';
import { ExtraLink, PeriodIcon, type WeekRosterProps } from './RosterParts';

const PERIODS = ['day', 'night'] as const;

/** Semana em md+: 7 colunas (dias) × 2 linhas (Diurno / Noturno), com fotos. */
export function WeekGrid({ groupId, days, manager, onOpenDay, className, ...props }: WeekRosterProps) {
  const { state, now, currentUserId } = useMockStore();
  const doubleIds = useDoubleShiftIds(manager);
  const rosters = days.map((d) => rosterForDay(state, groupId, d, { currentUserId, doubleIds }));
  return (
    <div
      data-slot="week-grid"
      {...props}
      className={cn('hidden gap-1.5 md:grid md:grid-cols-[2.25rem_repeat(7,minmax(0,1fr))]', className)}
    >
      <div />
      {days.map((d) => {
        const today = isSameDay(d, now);
        return (
          <button
            key={d.toISOString()}
            type="button"
            onClick={() => onOpenDay(d)}
            className={cn(
              'rounded-lg px-1 py-1.5 text-center text-xs font-medium capitalize outline-none hover:bg-muted focus-visible:ring-2 focus-visible:ring-ring',
              today && 'bg-primary text-primary-foreground hover:bg-primary/90',
            )}
            aria-label={`Abrir ${formatDayShort(d)}`}
          >
            {formatDayShort(d)}
          </button>
        );
      })}
      {PERIODS.map((period) => (
        <div key={period} className="contents">
          <PeriodIcon period={period} className="h-full min-h-24 w-9" />
          {days.map((d, i) => {
            const slot = rosters[i][period];
            const present = slot.people.filter((p) => !p.absent);
            const absent = slot.people.filter((p) => p.absent);
            const replaced = slot.people.filter((p) => p.replaced);
            return (
              <div
                key={d.toISOString()}
                className={cn(
                  'flex min-h-24 min-w-0 flex-col gap-1.5 rounded-lg border p-1.5',
                  TONES[PERIOD_TONE[period]].soft,
                )}
              >
                <div className="flex items-center justify-between gap-1">
                  <StaffingCount slot={slot.staffing} manager={manager} className="min-w-0 truncate" />
                  {replaced.length ? (
                    <span
                      className={cn('flex items-center', TONES.swapped.text)}
                      title={replaced
                        .map(
                          (p) =>
                            `${firstName(p.user?.name ?? '?')} no lugar de ${p.replaced}${p.chain ? ` (${p.chain})` : ''}`,
                        )
                        .join('; ')}
                    >
                      <Repeat className="size-3" aria-hidden />
                    </span>
                  ) : null}
                </div>
                {slot.people.length ? (
                  <>
                    <AvatarStack
                      users={slot.people.map(stackUser)}
                      max={4}
                      size="sm"
                      highlightIds={[currentUserId]}
                      mutedIds={absent.map((p) => p.user?.id ?? '')}
                      flaggedIds={slot.people.filter((p) => p.inDouble).map((p) => p.user?.id ?? '')}
                    />
                    {present.length ? (
                      <p
                        className="truncate text-[11px] leading-tight text-foreground/80"
                        title={slot.people.map((p) => p.title).join('\n')}
                      >
                        {present.map((p) => firstName(p.user?.name ?? '?')).join(', ')}
                      </p>
                    ) : null}
                    {absent.length ? (
                      <p
                        data-slot="week-absent"
                        className="truncate text-[11px] leading-tight text-muted-foreground"
                        title={absent.map((p) => p.title).join('\n')}
                      >
                        {absent
                          .map((p) => `${firstName(p.user?.name ?? '?')} (${p.absenceLabel ?? 'ausente'})`)
                          .join(', ')}
                      </p>
                    ) : null}
                  </>
                ) : (
                  <p className="text-[11px] text-muted-foreground">Ninguém</p>
                )}
                {manager && slot.staffing.level !== 'ok' ? (
                  <ExtraLink groupId={groupId} date={d} period={period} compact />
                ) : null}
              </div>
            );
          })}
        </div>
      ))}
    </div>
  );
}
