'use client';

import type { ComponentProps } from 'react';
import { Info } from 'lucide-react';
import { cn } from '@/lib/utils';
import { ScalePicker } from './PatternPicker';
import type { ScaleValue } from './scale';

export interface StepScaleProps extends Omit<ComponentProps<'div'>, 'onChange'> {
  value: ScaleValue | null;
  onChange: (v: ScaleValue) => void;
}

/** Passo "Como é a sua escala?". */
export function StepScale({ value, onChange, className, ...props }: StepScaleProps) {
  return (
    <div data-slot="step-scale" {...props} className={cn('space-y-4', className)}>
      <ScalePicker value={value} onChange={onChange} />
      <p className="flex items-start gap-2 rounded-xl bg-muted/50 p-3 text-sm text-muted-foreground">
        <Info className="mt-0.5 size-4 shrink-0" aria-hidden />
        <span>
          <strong className="font-semibold text-foreground">Pares/ímpares</strong> seguem o dia do mês: num mês de 31
          dias podem emendar dois plantões seguidos (dia 31 e dia 1).{' '}
          <strong className="font-semibold text-foreground">12x36</strong> segue o ciclo contínuo, sempre com 36 h de
          folga.
        </span>
      </p>
    </div>
  );
}
