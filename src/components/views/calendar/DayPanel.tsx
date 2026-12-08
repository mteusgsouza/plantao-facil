'use client';

import { format } from 'date-fns';
import { DoubleLine, useMyDoubles } from '@/components/shift/DoubleInfo';
import { GivenAwayCard } from '@/components/shift/GivenAwayCard';
import { ShiftCard } from '@/components/shift/ShiftCard';
import { formatDayLong, formatHour } from '@/lib/format';
import { isPersonalShift } from '@/lib/personal/contacts';
import { vacationOnDay } from '@/lib/personal/vacation';
import { useMockStore } from '@/lib/mock/store';
import { doubleFor, type Double } from '@/lib/schedule/doubles';
import type { GivenAway } from '@/lib/schedule/givenAway';
import type { PersonalEvent, Shift } from '@/lib/types';
import { TONES } from '@/lib/ui/colors';
import { cn } from '@/lib/utils';
import { DayPanelActions } from './DayPanelActions';
import { DayVacationCard } from './DayVacationCard';
import { PersonalDayActions } from './PersonalDayActions';

/** Conteúdo do dia selecionado: plantões + compromissos pessoais + atalho para a agenda. */
export function DayPanel({
  date,
  shifts,
  events,
  given = [],
  className,
  ...props
}: {
  date: Date;
  shifts: Shift[];
  events: PersonalEvent[];
  /** Plantões que a pessoa passou adiante neste dia (só informativo). */
  given?: GivenAway[];
} & React.ComponentProps<'div'>) {
  const doubles = useMyDoubles();
  const { state, currentUserId } = useMockStore();
  const vacation = vacationOnDay(state.vacations, format(date, 'yyyy-MM-dd'));
  const shown = new Set<Double>();
  const lines = shifts.flatMap((s) => {
    const d = doubleFor(s.id, doubles);
    if (!d || shown.has(d)) return [];
    shown.add(d);
    return [s];
  });
  return (
    <div data-slot="day-panel" {...props} className={cn('flex flex-col gap-3', className)}>
      <h3 className="font-display text-base font-semibold capitalize">{formatDayLong(date)}</h3>
      {vacation ? <DayVacationCard vacation={vacation} /> : null}
      {shifts.length === 0 && events.length === 0 && given.length === 0 && !vacation ? (
        <p className="rounded-xl border border-dashed p-4 text-center text-sm text-muted-foreground">
          Nada marcado neste dia.
        </p>
      ) : null}
      {lines.map((s) => (
        <DoubleLine key={s.id} shift={s} doubles={doubles} />
      ))}
      {shifts.map((s) =>
        isPersonalShift(state, s) && s.assignedUserId === currentUserId ? (
          <div key={s.id} data-slot="day-panel-personal" className="flex flex-col gap-2">
            <ShiftCard shift={s} href={`/plantao/${s.id}`} />
            <PersonalDayActions shift={s} />
          </div>
        ) : (
          <ShiftCard key={s.id} shift={s} href={`/plantao/${s.id}`} showCoworkers />
        ),
      )}
      {given.map((g) => (
        <GivenAwayCard key={g.shift.id} given={g} />
      ))}
      {events.map((e) => (
        <div key={e.id} className={cn('flex items-center gap-3 rounded-xl border p-3 text-sm', TONES.personal.soft)}>
          <span className={cn('size-2.5 shrink-0 rounded-full', TONES.personal.dot)} aria-hidden />
          <span className="min-w-0 flex-1 truncate font-medium">{e.title}</span>
          <span className="text-xs num">
            {e.allDay ? 'dia todo' : `${formatHour(e.startsAt)}–${formatHour(e.endsAt)}`}
          </span>
        </div>
      ))}
      <DayPanelActions date={date} shifts={shifts} onVacation={!!vacation} />
    </div>
  );
}
