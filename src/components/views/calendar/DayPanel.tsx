'use client';

import Link from 'next/link';
import { format, startOfDay } from 'date-fns';
import { CalendarPlus, CalendarRange, HandHelping, Repeat } from 'lucide-react';
import { useState } from 'react';
import { PersonalExtraDialog } from '@/components/personal/PersonalExtraDialog';
import { RegisterSwapDialog } from '@/components/personal/RegisterSwapDialog';
import { DoubleLine, useMyDoubles } from '@/components/shift/DoubleInfo';
import { GivenAwayCard } from '@/components/shift/GivenAwayCard';
import { ShiftCard } from '@/components/shift/ShiftCard';
import { Button, buttonVariants } from '@/components/ui/button';
import { formatDayLong, formatHour } from '@/lib/format';
import { personalGroupsForUser, teamGroupsForUser } from '@/lib/mock/selectors';
import { isPersonalShift } from '@/lib/personal/contacts';
import { canRegisterSwapOnDay } from '@/lib/personal/swaps';
import { useMockStore } from '@/lib/mock/store';
import { doubleFor, type Double } from '@/lib/schedule/doubles';
import type { GivenAway } from '@/lib/schedule/givenAway';
import type { PersonalEvent, Shift } from '@/lib/types';
import { TONES } from '@/lib/ui/colors';
import { cn } from '@/lib/utils';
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
  const { now, state, currentUserId } = useMockStore();
  const hasGroup = teamGroupsForUser(state, currentUserId).length > 0;
  // Escala pessoal (P-09): ações diretas em cada plantão dela e "Marcar extra" em qualquer dia.
  const hasPersonal = personalGroupsForUser(state, currentUserId).length > 0;
  const [extraOpen, setExtraOpen] = useState(false);
  const [swapOpen, setSwapOpen] = useState(false);
  const dayKey = format(date, 'yyyy-MM-dd');
  // Dia sem plantão pessoal trabalhando: dá para registrar uma troca recebendo este dia (P-09).
  const canSwapHere = hasPersonal && canRegisterSwapOnDay(state, currentUserId, dayKey, shifts);
  // Dia livre (sem plantão ativo) de hoje em diante: atalho para se oferecer a um extra.
  const freeDay =
    hasGroup && date >= startOfDay(now) && !shifts.some((s) => s.status === 'scheduled' || s.status === 'swapped');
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
      {shifts.length === 0 && events.length === 0 && given.length === 0 ? (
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
      {freeDay ? (
        <Link
          href={`/pedidos/extra/nova?date=${format(date, 'yyyy-MM-dd')}`}
          className={cn(buttonVariants({ variant: 'outline' }), 'h-11 w-full')}
        >
          <HandHelping aria-hidden /> Quero fazer extra neste dia
        </Link>
      ) : null}
      {hasPersonal ? (
        <Button variant="outline" className="h-11 w-full" onClick={() => setExtraOpen(true)}>
          <CalendarRange aria-hidden /> Marcar extra
        </Button>
      ) : null}
      {canSwapHere ? (
        <Button variant="outline" className="h-11 w-full" onClick={() => setSwapOpen(true)}>
          <Repeat aria-hidden /> Registrar troca
        </Button>
      ) : null}
      <Link href="/agenda" className={cn(buttonVariants({ variant: 'outline' }), 'h-11 w-full')}>
        <CalendarPlus aria-hidden /> Adicionar compromisso
      </Link>
      <PersonalExtraDialog open={extraOpen} onOpenChange={setExtraOpen} date={dayKey} />
      {canSwapHere ? <RegisterSwapDialog receivedDate={dayKey} open={swapOpen} onOpenChange={setSwapOpen} /> : null}
    </div>
  );
}
