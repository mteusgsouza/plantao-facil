'use client';

import { format, startOfDay } from 'date-fns';
import { CalendarPlus, CalendarRange, HandHelping, Plus, Repeat } from 'lucide-react';
import { useState } from 'react';
import { ActionButton, ActionMenu, type ActionItem } from '@/components/common/ActionMenu';
import { PersonalExtraDialog } from '@/components/personal/PersonalExtraDialog';
import { RegisterSwapDialog } from '@/components/personal/RegisterSwapDialog';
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
  /** Dia que já tem plantão: as ações ficam num botão só, "Adicionar", para não encher o painel. */
  collapsed?: boolean;
}

/** Ações do painel do dia: extra de grupo, extra pessoal, trazer um plantão (troca) e compromisso. */
export function DayPanelActions({
  date,
  shifts,
  onVacation = false,
  collapsed = false,
  className,
  ...props
}: DayPanelActionsProps) {
  const { now, state, currentUserId } = useMockStore();
  const [extraOpen, setExtraOpen] = useState(false);
  const [swapOpen, setSwapOpen] = useState(false);
  const dayKey = format(date, 'yyyy-MM-dd');
  // Escala pessoal (P-09): "Marcar extra" em qualquer dia (menos férias).
  const hasPersonal = !onVacation && personalGroupsForUser(state, currentUserId).length > 0;
  // Dia sem plantão pessoal trabalhando: dá para trazer um plantão do mês para ele, numa troca (P-09).
  const canSwapHere = hasPersonal && canRegisterSwapOnDay(state, currentUserId, dayKey, shifts);
  // Dia livre (sem plantão ativo) de hoje em diante: atalho para se oferecer a um extra.
  const freeDay =
    !onVacation &&
    teamGroupsForUser(state, currentUserId).length > 0 &&
    date >= startOfDay(now) &&
    !shifts.some((s) => s.status === 'scheduled' || s.status === 'swapped');
  const items: ActionItem[] = [];
  if (freeDay)
    items.push({
      key: 'offer',
      label: 'Quero fazer extra neste dia',
      icon: HandHelping,
      href: `/pedidos/extra/nova?date=${dayKey}`,
    });
  if (canSwapHere)
    items.push({
      key: 'bring',
      label: 'Trazer um plantão para este dia',
      icon: Repeat,
      onSelect: () => setSwapOpen(true),
    });
  if (hasPersonal)
    items.push({ key: 'extra', label: 'Marcar extra', icon: CalendarRange, onSelect: () => setExtraOpen(true) });
  items.push({ key: 'event', label: 'Adicionar compromisso', icon: CalendarPlus, href: '/agenda' });
  return (
    <div data-slot="day-panel-actions" {...props} className={cn('flex flex-col gap-2', className)}>
      {collapsed && items.length > 1 ? (
        <ActionMenu items={items} align="center" className="w-full">
          <Plus aria-hidden /> Adicionar
        </ActionMenu>
      ) : (
        items.map((a) => <ActionButton key={a.key} action={a} className="w-full" />)
      )}
      {hasPersonal ? <PersonalExtraDialog open={extraOpen} onOpenChange={setExtraOpen} date={dayKey} /> : null}
      {canSwapHere ? <RegisterSwapDialog receivedDate={dayKey} open={swapOpen} onOpenChange={setSwapOpen} /> : null}
    </div>
  );
}
