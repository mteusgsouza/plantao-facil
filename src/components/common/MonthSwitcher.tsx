'use client';

import { addMonths, addYears } from 'date-fns';
import { ChevronLeft, ChevronRight } from 'lucide-react';
import type { ComponentProps } from 'react';
import { Button } from '@/components/ui/button';
import { formatMonth } from '@/lib/format';
import { cn } from '@/lib/utils';

export interface MonthSwitcherProps extends Omit<ComponentProps<'div'>, 'onChange'> {
  month: Date;
  onChange: (month: Date) => void;
  /** `year`: mostra só o ano e as setas andam de ano em ano. Padrão: mês. */
  unit?: 'month' | 'year';
  classNames?: Partial<Record<'root' | 'prev' | 'title' | 'next', string>>;
}

const UNITS = {
  month: { step: addMonths, prev: 'Mês anterior', next: 'Próximo mês', title: formatMonth },
  year: { step: addYears, prev: 'Ano anterior', next: 'Próximo ano', title: (d: Date) => String(d.getFullYear()) },
};

/** Seletor de mês ou de ano: ‹ dezembro 2026 › */
export function MonthSwitcher({
  month,
  onChange,
  unit = 'month',
  className,
  classNames,
  ...props
}: MonthSwitcherProps) {
  const u = UNITS[unit];
  return (
    <div
      data-slot="month-switcher"
      {...props}
      className={cn('mb-3 flex items-center justify-between', classNames?.root, className)}
    >
      <Button
        data-slot="month-switcher-prev"
        variant="ghost"
        size="icon"
        className={cn('size-11', classNames?.prev)}
        aria-label={u.prev}
        onClick={() => onChange(u.step(month, -1))}
      >
        <ChevronLeft />
      </Button>
      <h2
        data-slot="month-switcher-title"
        className={cn('font-display text-base font-bold capitalize num', classNames?.title)}
      >
        {u.title(month)}
      </h2>
      <Button
        data-slot="month-switcher-next"
        variant="ghost"
        size="icon"
        className={cn('size-11', classNames?.next)}
        aria-label={u.next}
        onClick={() => onChange(u.step(month, 1))}
      >
        <ChevronRight />
      </Button>
    </div>
  );
}
