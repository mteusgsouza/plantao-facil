import type { ComponentProps } from 'react';
import { CalendarPlus } from 'lucide-react';
import { firstName } from '@/lib/format';
import { cn } from '@/lib/utils';

export interface StepReadyProps extends ComponentProps<'div'> {
  name: string;
}

/** Passo 4: "Tudo pronto" (a ação de cadastrar a escala fica no rodapé). */
export function StepReady({ name, className, ...props }: StepReadyProps) {
  return (
    <div
      data-slot="step-ready"
      {...props}
      className={cn('flex flex-col items-center gap-4 pt-6 text-center', className)}
    >
      <span className="flex size-16 items-center justify-center rounded-2xl bg-primary/10 text-primary">
        <CalendarPlus className="size-8" aria-hidden />
      </span>
      <h1 className="font-display text-2xl font-bold tracking-tight">Tudo pronto, {firstName(name || 'bem-vindo')}</h1>
      <p className="max-w-xs text-muted-foreground">
        Cadastre sua escala para ver seus plantões no calendário e pedir trocas.
      </p>
    </div>
  );
}
