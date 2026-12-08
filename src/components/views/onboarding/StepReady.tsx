import type { ComponentProps } from 'react';
import { CalendarPlus, UsersRound } from 'lucide-react';
import { firstName } from '@/lib/format';
import { cn } from '@/lib/utils';

export interface StepReadyProps extends ComponentProps<'div'> {
  name: string;
  /** Entrando em um grupo: a escala é obrigatória para o gerente aprovar. */
  join?: boolean;
  /** Só a escala pessoal (P-09): sem grupo, só a pessoa vê. */
  personal?: boolean;
  /** Criou o grupo só para gerenciar (G-09): "Grupo pronto", sem cadastrar escala. */
  managerOnly?: boolean;
}

/** Passo 4: "Tudo pronto" (criar) ou "Falta só sua escala" (entrar); a ação fica no rodapé. */
export function StepReady({ name, join, personal, managerOnly, className, ...props }: StepReadyProps) {
  return (
    <div
      data-slot="step-ready"
      {...props}
      className={cn('flex flex-col items-center gap-4 pt-6 text-center', className)}
    >
      <span className="flex size-16 items-center justify-center rounded-2xl bg-primary/10 text-primary">
        {managerOnly ? <UsersRound className="size-8" aria-hidden /> : <CalendarPlus className="size-8" aria-hidden />}
      </span>
      <h1 className="font-display text-2xl font-bold tracking-tight">
        {join ? 'Falta só sua escala' : managerOnly ? 'Grupo pronto' : 'Tudo pronto'}, {firstName(name || 'bem-vindo')}
      </h1>
      <p className="max-w-xs text-muted-foreground">
        {join
          ? 'Para o gerente aprovar sua entrada, informe sua escala.'
          : personal
            ? 'Cadastre sua escala para ver seus plantões no calendário. Só você vê: nenhum gerente nem colega.'
            : managerOnly
              ? 'Convide a equipe com o código do grupo. Os pedidos de entrada chegam para você aprovar.'
              : 'Cadastre sua escala para ver seus plantões no calendário e pedir trocas.'}
      </p>
      <p data-slot="step-ready-more" className="max-w-xs text-sm text-muted-foreground">
        Depois você pode adicionar outras escalas (de outros grupos ou de lugares que não usam o app) em Mais › Minhas
        escalas.
      </p>
    </div>
  );
}
