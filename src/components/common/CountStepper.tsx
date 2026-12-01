'use client';

import type { ComponentProps } from 'react';
import { Minus, Plus } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { cn } from '@/lib/utils';

export interface CountStepperProps extends Omit<ComponentProps<'div'>, 'onChange'> {
  label: string;
  value: number;
  onChange: (n: number) => void;
  /** Limites (padrão 1 a 30). */
  min?: number;
  max?: number;
  classNames?: Partial<Record<'root' | 'label' | 'controls' | 'button' | 'value', string>>;
}

/** Contador com botões − / + (padrão 1 a 30). */
export function CountStepper({
  label,
  value,
  onChange,
  min = 1,
  max = 30,
  className,
  classNames,
  ...props
}: CountStepperProps) {
  const button = cn('size-11', classNames?.button);
  return (
    <div
      data-slot="count-stepper"
      {...props}
      className={cn(
        'flex items-center justify-between gap-3 rounded-xl border bg-card p-2 pl-3',
        classNames?.root,
        className,
      )}
    >
      <span data-slot="count-stepper-label" className={cn('text-sm font-medium', classNames?.label)}>
        {label}
      </span>
      <div data-slot="count-stepper-controls" className={cn('flex items-center gap-1', classNames?.controls)}>
        <Button
          type="button"
          variant="outline"
          size="icon"
          className={button}
          aria-label={`Diminuir: ${label}`}
          onClick={() => onChange(Math.max(min, value - 1))}
        >
          <Minus />
        </Button>
        <span
          data-slot="count-stepper-value"
          className={cn('w-8 text-center font-display text-lg font-bold num', classNames?.value)}
          aria-live="polite"
        >
          {value}
        </span>
        <Button
          type="button"
          variant="outline"
          size="icon"
          className={button}
          aria-label={`Aumentar: ${label}`}
          onClick={() => onChange(Math.min(max, value + 1))}
        >
          <Plus />
        </Button>
      </div>
    </div>
  );
}
