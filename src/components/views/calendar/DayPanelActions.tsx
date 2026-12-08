'use client';

import Link from 'next/link';
import { format, startOfDay } from 'date-fns';
import { CalendarPlus, CalendarRange, HandHelping, Repeat } from 'lucide-react';
import { useState } from 'react';
import { PersonalExtraDialog } from '@/components/personal/PersonalExtraDialog';
import { RegisterSwapDialog } from '@/components/personal/RegisterSwapDialog';
import { Button, buttonVariants } from '@/components/ui/button';
import { personalGroupsForUser, teamGroupsForUser } from '@/lib/mock/selectors';
import { useMockStore } from '@/lib/mock/store';
import { canRegisterSwapOnDay } from '@/lib/personal/swaps';
import type { Shift } from '@/lib/types';
import { cn } from '@/lib/utils';

export interface DayPanelActionsProps extends React.ComponentProps<'div'> {
  date: Date;
  shifts: Shift[];
  /** Dia de férias (C-11): nada de plantão novo, então só sobra "Adicionar compromisso". */
  onVacation?: boolean;
}

/** Ações do painel do dia: extra de grupo, extra pessoal, registrar troca e compromisso. */
export function DayPanelActions({ date, shifts, onVacation = false, className, ...props }: DayPanelActionsProps) {
  const { now, state, currentUserId } = useMockStore();
  const [extraOpen, setExtraOpen] = useState(false);
  const [swapOpen, setSwapOpen] = useState(false);
  const dayKey = format(date, 'yyyy-MM-dd');
  // Escala pessoal (P-09): "Marcar extra" em qualquer dia (menos férias).
  const hasPersonal = !onVacation && personalGroupsForUser(state, currentUserId).length > 0;
  // Dia sem plantão pessoal trabalhando: dá para registrar uma troca para este dia (P-09).
  const canSwapHere = hasPersonal && canRegisterSwapOnDay(state, currentUserId, dayKey, shifts);
  // Dia livre (sem plantão ativo) de hoje em diante: atalho para se oferecer a um extra.
  const freeDay =
    !onVacation &&
    teamGroupsForUser(state, currentUserId).length > 0 &&
    date >= startOfDay(now) &&
    !shifts.some((s) => s.status === 'scheduled' || s.status === 'swapped');
  return (
    <div data-slot="day-panel-actions" {...props} className={cn('flex flex-col gap-3', className)}>
      {freeDay ? (
        <Link
          href={`/pedidos/extra/nova?date=${dayKey}`}
          className={cn(buttonVariants({ variant: 'outline' }), 'h-11 w-full')}
        >
          <HandHelping aria-hidden /> Quero fazer extra neste dia
        </Link>
      ) : null}
      {hasPersonal ? (
        <Button variant="outline" className="h-11 w-full" onClick={() => setExtraOpen(true)}>
          <CalendarRange aria-hidden /> Marcar extra
        </Button>
      ) : null}
      {canSwapHere ? (
        <Button variant="outline" className="h-11 w-full" onClick={() => setSwapOpen(true)}>
          <Repeat aria-hidden /> Registrar troca
        </Button>
      ) : null}
      <Link href="/agenda" className={cn(buttonVariants({ variant: 'outline' }), 'h-11 w-full')}>
        <CalendarPlus aria-hidden /> Adicionar compromisso
      </Link>
      {hasPersonal ? <PersonalExtraDialog open={extraOpen} onOpenChange={setExtraOpen} date={dayKey} /> : null}
      {canSwapHere ? <RegisterSwapDialog receivedDate={dayKey} open={swapOpen} onOpenChange={setSwapOpen} /> : null}
    </div>
  );
}
