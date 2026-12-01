'use client';

import { addMonths } from 'date-fns';
import { ChevronLeft, ChevronRight } from 'lucide-react';
import type { ComponentProps } from 'react';
import { Button } from '@/components/ui/button';
import { formatMonth } from '@/lib/format';
import { cn } from '@/lib/utils';

export interface MonthSwitcherProps extends Omit<ComponentProps<'div'>, 'onChange'> {
  month: Date;
  onChange: (month: Date) => void;
  classNames?: Partial<Record<'root' | 'prev' | 'title' | 'next', string>>;
}

/** Seletor de mês: ‹ dezembro 2026 › */
export function MonthSwitcher({ month, onChange, className, classNames, ...props }: MonthSwitcherProps) {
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
        aria-label="Mês anterior"
        onClick={() => onChange(addMonths(month, -1))}
      >
        <ChevronLeft />
      </Button>
      <h2
        data-slot="month-switcher-title"
        className={cn('font-display text-base font-bold capitalize', classNames?.title)}
      >
        {formatMonth(month)}
      </h2>
      <Button
        data-slot="month-switcher-next"
        variant="ghost"
        size="icon"
        className={cn('size-11', classNames?.next)}
        aria-label="Próximo mês"
        onClick={() => onChange(addMonths(month, 1))}
      >
        <ChevronRight />
      </Button>
    </div>
  );
}
