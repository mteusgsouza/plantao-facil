import type { ComponentProps } from 'react';
import { CalendarPlus } from 'lucide-react';
import { firstName } from '@/lib/format';
import { cn } from '@/lib/utils';

export interface StepReadyProps extends ComponentProps<'div'> {
  name: string;
  /** Entrando em um grupo: a escala é obrigatória para o gerente aprovar. */
  join?: boolean;
}

/** Passo 4: "Tudo pronto" (criar) ou "Falta só sua escala" (entrar); a ação fica no rodapé. */
export function StepReady({ name, join, className, ...props }: StepReadyProps) {
  return (
    <div
      data-slot="step-ready"
      {...props}
      className={cn('flex flex-col items-center gap-4 pt-6 text-center', className)}
    >
      <span className="flex size-16 items-center justify-center rounded-2xl bg-primary/10 text-primary">
        <CalendarPlus className="size-8" aria-hidden />
      </span>
      <h1 className="font-display text-2xl font-bold tracking-tight">
        {join ? 'Falta só sua escala' : 'Tudo pronto'}, {firstName(name || 'bem-vindo')}
      </h1>
      <p className="max-w-xs text-muted-foreground">
        {join
          ? 'Para o gerente aprovar sua entrada, informe sua escala.'
          : 'Cadastre sua escala para ver seus plantões no calendário e pedir trocas.'}
      </p>
    </div>
  );
}
