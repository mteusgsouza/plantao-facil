'use client';

import { format } from 'date-fns';
import { UndoSwapButton } from '@/components/personal/UndoSwapButton';
import { DoubleLine, useMyDoubles } from '@/components/shift/DoubleInfo';
import { GivenAwayCard } from '@/components/shift/GivenAwayCard';
import { ShiftCard } from '@/components/shift/ShiftCard';
import { formatDayLong, formatHour } from '@/lib/format';
import { isPersonalShift } from '@/lib/personal/contacts';
import { personalSwapOf } from '@/lib/personal/swaps';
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

/** Plantão que a pessoa passou adiante neste dia; na escala pessoal dá para desfazer a troca ali mesmo (P-09). */
function DayGivenAway({ given }: { given: GivenAway }) {
  const { state } = useMockStore();
  const swap = personalSwapOf(state, given.shift.id)?.swap;
  return (
    <GivenAwayCard
      given={given}
      data-slot="day-panel-given"
      className={swap ? 'pr-1' : undefined}
      action={swap ? <UndoSwapButton swap={swap} compact /> : undefined}
    />
  );
}

/** Plantão da escala pessoal: cartão e, no rodapé dele, a ação principal e "Mais" (P-09). */
function DayPersonalShift({ shift }: { shift: Shift }) {
  return (
    <div data-slot="day-panel-personal" className="rounded-xl border bg-card">
      <ShiftCard shift={shift} href={`/plantao/${shift.id}`} compact className="border-0 bg-transparent" />
      <PersonalDayActions shift={shift} className="px-3 pb-3" />
    </div>
  );
}

/**
 * Conteúdo do dia selecionado: plantões, trocas, compromissos e o que dá para fazer. Enxuto (C-14): cada plantão mostra
 * só a ação mais usada e guarda as outras em "Mais"; as ações do dia ficam em "Adicionar".
 */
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
  /** Plantões que a pessoa passou adiante neste dia. */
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
        <DoubleLine key={s.id} shift={s} doubles={doubles} variant="plain" />
      ))}
      {shifts.map((s) =>
        isPersonalShift(state, s) && s.assignedUserId === currentUserId ? (
          <DayPersonalShift key={s.id} shift={s} />
        ) : (
          <ShiftCard key={s.id} shift={s} href={`/plantao/${s.id}`} compact showCoworkers />
        ),
      )}
      {given.map((g) => (
        <DayGivenAway key={g.shift.id} given={g} />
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
      <DayPanelActions
        date={date}
        shifts={shifts}
        onVacation={!!vacation}
        collapsed={shifts.length + given.length > 0}
      />
    </div>
  );
}
