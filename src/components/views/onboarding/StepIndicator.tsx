import type { ComponentProps } from 'react';
import { Check } from 'lucide-react';
import { cn } from '@/lib/utils';

export interface StepIndicatorProps extends ComponentProps<'div'> {
  steps: string[];
  /** Índice 0-based da etapa atual. */
  current: number;
}

/** Indicador de progresso com bolinhas, linhas e rótulo da etapa atual. */
export function StepIndicator({ steps, current, className, ...props }: StepIndicatorProps) {
  return (
    <div
      data-slot="step-indicator"
      role="group"
      aria-label={`Etapa ${current + 1} de ${steps.length}: ${steps[current]}`}
      {...props}
      className={cn(className)}
    >
      <div className="flex items-center gap-2">
        {steps.map((label, i) => (
          <div key={label} className={cn('flex items-center gap-2', i < steps.length - 1 && 'flex-1')}>
            <span
              data-slot="step-indicator-dot"
              data-state={i < current ? 'done' : i === current ? 'current' : 'todo'}
              className={cn(
                'flex size-6 shrink-0 items-center justify-center rounded-full text-xs font-semibold num transition-colors',
                i < current && 'bg-primary text-primary-foreground',
                i === current && 'bg-primary text-primary-foreground ring-4 ring-primary/20',
                i > current && 'bg-muted text-muted-foreground',
              )}
            >
              {i < current ? <Check className="size-3.5" strokeWidth={3} aria-hidden /> : i + 1}
            </span>
            {i < steps.length - 1 ? (
              <span
                className={cn('h-0.5 flex-1 rounded-full transition-colors', i < current ? 'bg-primary' : 'bg-muted')}
              />
            ) : null}
          </div>
        ))}
      </div>
      <p className="mt-2 text-xs font-medium tracking-wide text-muted-foreground uppercase">
        Etapa <span className="num">{current + 1}</span> de <span className="num">{steps.length}</span> ·{' '}
        {steps[current]}
      </p>
    </div>
  );
}
