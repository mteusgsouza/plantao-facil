'use client';

import type { ComponentProps } from 'react';
import { Minus, Plus } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { cn } from '@/lib/utils';

export interface CountStepperProps extends Omit<ComponentProps<'div'>, 'onChange'> {
  label: string;
  value: number;
  onChange: (n: number) => void;
}

/** Contador com botões − / + (1 a 30). */
export function CountStepper({ label, value, onChange, className, ...props }: CountStepperProps) {
  return (
    <div
      data-slot="count-stepper"
      {...props}
      className={cn('flex items-center justify-between gap-3 rounded-xl border bg-card p-2 pl-3', className)}
    >
      <span className="text-sm font-medium">{label}</span>
      <div className="flex items-center gap-1">
        <Button
          type="button"
          variant="outline"
          size="icon"
          className="size-11"
          aria-label={`Diminuir: ${label}`}
          onClick={() => onChange(Math.max(1, value - 1))}
        >
          <Minus />
        </Button>
        <span className="w-8 text-center font-display text-lg font-bold num" aria-live="polite">
          {value}
        </span>
        <Button
          type="button"
          variant="outline"
          size="icon"
          className="size-11"
          aria-label={`Aumentar: ${label}`}
          onClick={() => onChange(Math.min(30, value + 1))}
        >
          <Plus />
        </Button>
      </div>
    </div>
  );
}
