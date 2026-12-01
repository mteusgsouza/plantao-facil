'use client';

import Link from 'next/link';
import { CalendarPlus } from 'lucide-react';
import { ShiftCard } from '@/components/shift/ShiftCard';
import { buttonVariants } from '@/components/ui/button';
import { formatDayLong, formatHour } from '@/lib/format';
import type { PersonalEvent, Shift } from '@/lib/types';
import { TONES } from '@/lib/ui/colors';
import { cn } from '@/lib/utils';

/** Conteúdo do dia selecionado: plantões + compromissos pessoais + atalho para a agenda. */
export function DayPanel({ date, shifts, events }: { date: Date; shifts: Shift[]; events: PersonalEvent[] }) {
  return (
    <div className="flex flex-col gap-3">
      <h3 className="font-display text-base font-semibold capitalize">{formatDayLong(date)}</h3>
      {shifts.length === 0 && events.length === 0 ? (
        <p className="rounded-xl border border-dashed p-4 text-center text-sm text-muted-foreground">Nada marcado neste dia.</p>
      ) : null}
      {shifts.map((s) => (
        <ShiftCard key={s.id} shift={s} href={`/plantao/${s.id}`} showCoworkers />
      ))}
      {events.map((e) => (
        <div key={e.id} className={cn('flex items-center gap-3 rounded-xl border p-3 text-sm', TONES.personal.soft)}>
          <span className={cn('size-2.5 shrink-0 rounded-full', TONES.personal.dot)} aria-hidden />
          <span className="min-w-0 flex-1 truncate font-medium">{e.title}</span>
          <span className="num text-xs">{e.allDay ? 'dia todo' : `${formatHour(e.startsAt)}–${formatHour(e.endsAt)}`}</span>
        </div>
      ))}
      <Link href="/agenda" className={cn(buttonVariants({ variant: 'outline' }), 'h-11 w-full')}>
        <CalendarPlus aria-hidden /> Adicionar compromisso
      </Link>
    </div>
  );
}
