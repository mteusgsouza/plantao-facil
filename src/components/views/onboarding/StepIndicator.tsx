import { Check } from 'lucide-react';
import { cn } from '@/lib/utils';

/** Indicador de progresso com bolinhas, linhas e rótulo da etapa atual. `current` é 0-based. */
export function StepIndicator({ steps, current }: { steps: string[]; current: number }) {
  return (
    <div role="group" aria-label={`Etapa ${current + 1} de ${steps.length}: ${steps[current]}`}>
      <div className="flex items-center gap-2">
        {steps.map((label, i) => (
          <div key={label} className={cn('flex items-center gap-2', i < steps.length - 1 && 'flex-1')}>
            <span
              className={cn(
                'num flex size-6 shrink-0 items-center justify-center rounded-full text-xs font-semibold transition-colors',
                i < current && 'bg-primary text-primary-foreground',
                i === current && 'bg-primary text-primary-foreground ring-4 ring-primary/20',
                i > current && 'bg-muted text-muted-foreground',
              )}
            >
              {i < current ? <Check className="size-3.5" strokeWidth={3} aria-hidden /> : i + 1}
            </span>
            {i < steps.length - 1 ? (
              <span className={cn('h-0.5 flex-1 rounded-full transition-colors', i < current ? 'bg-primary' : 'bg-muted')} />
            ) : null}
          </div>
        ))}
      </div>
      <p className="mt-2 text-xs font-medium uppercase tracking-wide text-muted-foreground">
        Etapa <span className="num">{current + 1}</span> de <span className="num">{steps.length}</span> · {steps[current]}
      </p>
    </div>
  );
}
