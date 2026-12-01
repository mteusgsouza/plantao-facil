'use client';

import Link from 'next/link';
import { CalendarPlus } from 'lucide-react';
import { DoubleLine, useMyDoubles } from '@/components/shift/DoubleInfo';
import { ShiftCard } from '@/components/shift/ShiftCard';
import { buttonVariants } from '@/components/ui/button';
import { formatDayLong, formatHour } from '@/lib/format';
import { doubleFor, type Double } from '@/lib/schedule/doubles';
import type { PersonalEvent, Shift } from '@/lib/types';
import { TONES } from '@/lib/ui/colors';
import { cn } from '@/lib/utils';

/** Conteúdo do dia selecionado: plantões + compromissos pessoais + atalho para a agenda. */
export function DayPanel({
  date,
  shifts,
  events,
  className,
  ...props
}: { date: Date; shifts: Shift[]; events: PersonalEvent[] } & React.ComponentProps<'div'>) {
  const doubles = useMyDoubles();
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
      {shifts.length === 0 && events.length === 0 ? (
        <p className="rounded-xl border border-dashed p-4 text-center text-sm text-muted-foreground">
          Nada marcado neste dia.
        </p>
      ) : null}
      {lines.map((s) => (
        <DoubleLine key={s.id} shift={s} doubles={doubles} />
      ))}
      {shifts.map((s) => (
        <ShiftCard key={s.id} shift={s} href={`/plantao/${s.id}`} showCoworkers />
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
      <Link href="/agenda" className={cn(buttonVariants({ variant: 'outline' }), 'h-11 w-full')}>
        <CalendarPlus aria-hidden /> Adicionar compromisso
      </Link>
    </div>
  );
}
