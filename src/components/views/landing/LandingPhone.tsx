import type { ComponentProps } from 'react';
import { ShiftChip } from '@/components/shift/ShiftChip';
import type { Period, ShiftKind, ShiftStatus } from '@/lib/types';
import { cn } from '@/lib/utils';

interface Cell {
  day: string;
  date: number;
  period?: Period;
  status?: ShiftStatus;
  kind?: ShiftKind;
  note?: string;
}

// Semana de exemplo (estática): 12x36 com uma troca e um extra.
const WEEK: Cell[] = [
  { day: 'Seg', date: 9, period: 'day' },
  { day: 'Ter', date: 10 },
  { day: 'Qua', date: 11, period: 'night' },
  { day: 'Qui', date: 12 },
  { day: 'Sex', date: 13, period: 'day', status: 'swapped', note: 'Troca' },
  { day: 'Sáb', date: 14 },
  { day: 'Dom', date: 15, period: 'day', kind: 'extra', note: 'Extra' },
];

export interface LandingPhoneProps extends ComponentProps<'div'> {
  classNames?: Partial<Record<'root' | 'week' | 'cell', string>>;
}

/** Cartão em formato de celular com uma semana de plantões de exemplo. */
export function LandingPhone({ className, classNames, ...props }: LandingPhoneProps) {
  return (
    <div
      data-slot="landing-phone"
      role="img"
      aria-label="Exemplo de uma semana de plantões no calendário do app"
      {...props}
      className={cn(
        'w-full max-w-xs rounded-[2rem] border bg-card p-4 shadow-2xl ring-1 ring-foreground/5',
        classNames?.root,
        className,
      )}
    >
      <span aria-hidden className="mx-auto mb-4 block h-1.5 w-16 rounded-full bg-muted" />
      <p className="font-display text-lg font-bold">Sua semana</p>
      <p className="mb-3 text-xs text-muted-foreground">Plantões, troca e extra num olhar</p>
      <ul aria-hidden className={cn('divide-y', classNames?.week)}>
        {WEEK.map(({ day, date, period, status, kind, note }) => (
          <li
            key={date}
            data-slot="landing-phone-cell"
            className={cn('flex min-h-11 items-center gap-3 py-1.5', classNames?.cell)}
          >
            <span className="w-14 text-sm font-medium">
              {day} <span className="text-muted-foreground num">{date}</span>
            </span>
            {period ? (
              <>
                <ShiftChip period={period} status={status} kind={kind} label="icon" className="h-6 text-xs" />
                <span className="text-xs text-muted-foreground num">{period === 'day' ? '07h–19h' : '19h–07h'}</span>
                {note ? <span className="ml-auto text-xs font-medium">{note}</span> : null}
              </>
            ) : (
              <span className="text-xs text-muted-foreground">Folga</span>
            )}
          </li>
        ))}
      </ul>
    </div>
  );
}
