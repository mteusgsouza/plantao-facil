import Link from 'next/link';
import { CalendarCheck, Moon, Sun } from 'lucide-react';
import type { ComponentProps } from 'react';
import { EmptyState } from '@/components/common/EmptyState';
import { LevelBadge } from '@/components/common/StatusBadge';
import { buttonVariants } from '@/components/ui/button';
import { formatDayShort } from '@/lib/format';
import { PERIOD_LABEL, TONES } from '@/lib/ui/colors';
import { cn } from '@/lib/utils';
import { dateKey, type NeedyShift } from './staffing-utils';

export interface NeedyShiftsListProps extends Omit<ComponentProps<'section'>, 'children'> {
  items: NeedyShift[];
}

/** Próximos turnos abaixo do mínimo, com atalho para convocar extra. */
export function NeedyShiftsList({ items, className, ...props }: NeedyShiftsListProps) {
  return (
    <section data-slot="needy-shifts-list" {...props} className={cn(className)}>
      <h2 className="mb-2 font-display text-base font-semibold">Próximos turnos com falta de gente</h2>
      {items.length === 0 ? (
        <EmptyState
          icon={CalendarCheck}
          title="Tudo coberto"
          description="Nenhum turno abaixo do mínimo nos próximos 60 dias."
        />
      ) : (
        <ul className="space-y-2">
          {items.map(({ date, period, slot }) => (
            <li
              key={`${dateKey(date)}-${period}`}
              className="flex flex-wrap items-center gap-3 rounded-xl border bg-card p-3"
            >
              <span className={cn('flex size-9 shrink-0 items-center justify-center rounded-full', TONES[period].soft)}>
                {period === 'day' ? <Sun className="size-4" /> : <Moon className="size-4" />}
              </span>
              <div className="min-w-0 flex-1">
                <p className="text-sm font-medium num">
                  {formatDayShort(date)} · {PERIOD_LABEL[period]}
                </p>
                <p className="text-xs text-muted-foreground">
                  <span className="num">
                    {slot.count}/{slot.min}
                  </span>{' '}
                  escalados
                </p>
              </div>
              <LevelBadge level={slot.level} />
              <Link
                href={`/gerente/extra?date=${dateKey(date)}&period=${period}`}
                className={cn(buttonVariants({ variant: 'outline' }), 'h-11 px-3')}
              >
                Convocar extra
              </Link>
            </li>
          ))}
        </ul>
      )}
    </section>
  );
}
