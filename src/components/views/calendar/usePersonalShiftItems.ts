'use client';

import { CalendarCheck, CalendarOff, Eraser, Repeat, Stethoscope } from 'lucide-react';
import { toast } from 'sonner';
import type { ActionItem } from '@/components/common/ActionMenu';
import type { ActionResult } from '@/lib/mock/persist';
import { useMockStore } from '@/lib/mock/store';
import { canMarkPersonalDayOff, isPersonalWorking } from '@/lib/personal/swaps';
import type { Shift } from '@/lib/types';
import { useBusy } from '@/lib/ui/useBusy';

interface Input {
  shift: Shift;
  /** O plantão tem falta/atestado registrado. */
  absent: boolean;
  /** Nome do botão de trocar (com o lugar, se o dia tiver mais de um plantão). */
  swapLabel?: string;
  onSwap: () => void;
  onMarkAbsence: () => void;
}

/** O que dá para fazer num plantão da escala pessoal (P-09), da mais usada para a menos usada. */
export function usePersonalShiftItems({ shift, absent, swapLabel = 'Trocar plantão', onSwap, onMarkAbsence }: Input) {
  const { now, setPersonalDayOff, clearAbsence } = useMockStore();
  const { busy, run } = useBusy();
  const act = (call: () => Promise<ActionResult>, done: string) =>
    void run(async () => {
      const r = await call();
      if (r.ok) toast.success(done);
      else toast.error(r.error ?? 'Não foi possível concluir.');
    });
  const dayOff = (on: boolean) => () =>
    act(() => setPersonalDayOff(shift.id, on), on ? 'Folga marcada' : 'Folga desfeita');

  const working = isPersonalWorking(shift);
  const items: ActionItem[] = [];
  if (working) items.push({ key: 'swap', label: swapLabel, icon: Repeat, onSelect: onSwap });
  if (canMarkPersonalDayOff(shift, now))
    items.push({ key: 'day-off', label: 'Marcar folga', icon: CalendarOff, onSelect: dayOff(true) });
  if (shift.status === 'day_off')
    items.push({ key: 'undo-day-off', label: 'Desfazer folga', icon: CalendarCheck, onSelect: dayOff(false) });
  if (working || absent)
    items.push({
      key: 'absence',
      label: absent ? 'Alterar falta / atestado' : 'Marcar falta / atestado',
      icon: Stethoscope,
      onSelect: onMarkAbsence,
    });
  if (absent)
    items.push({
      key: 'clear-absence',
      label: 'Remover registro',
      icon: Eraser,
      onSelect: () => act(() => clearAbsence(shift.id), 'Registro removido.'),
    });
  return { items, busy };
}
