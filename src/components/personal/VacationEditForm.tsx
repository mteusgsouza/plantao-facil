'use client';

import { format } from 'date-fns';
import { CalendarCheck, Trash2 } from 'lucide-react';
import { useState } from 'react';
import { toast } from 'sonner';
import { ConfirmDialog } from '@/components/common/ConfirmDialog';
import { FormField } from '@/components/common/FormField';
import { Button } from '@/components/ui/button';
import { DialogFooter } from '@/components/ui/dialog';
import { useMockStore } from '@/lib/mock/store';
import { useShiftRange } from '@/lib/mock/useShiftRange';
import {
  vacationChangePlan,
  vacationDayCount,
  vacationLabel,
  vacationPlan,
  vacationSpan,
} from '@/lib/personal/vacation';
import type { PersonalVacation } from '@/lib/types';
import { useBusy } from '@/lib/ui/useBusy';
import { cn } from '@/lib/utils';

export interface VacationEditFormProps extends React.ComponentProps<'div'> {
  vacation: PersonalVacation;
  onDone: () => void;
}

const plural = (n: number, one: string, many: string) => `${n} ${n === 1 ? one : many}`;

/** Resumo do que muda ao trocar as datas: dias de férias e plantões que viram (ou deixam de ser) folga. */
function changeSummary(days: number, on: number, off: number): string {
  const parts = [`${plural(days, 'dia', 'dias')} de férias.`];
  if (on) parts.push(`${plural(on, 'plantão vira', 'plantões viram')} folga.`);
  if (off) parts.push(`${plural(off, 'folga volta', 'folgas voltam')} a ser plantão.`);
  return parts.join(' ');
}

/** Alterar ou desfazer férias já marcadas (P-09, C-11): novas datas numa transação só, ou tudo de volta. */
export function VacationEditForm({ vacation, onDone, className, ...props }: VacationEditFormProps) {
  const { state, now, currentUserId, changePersonalVacation, undoPersonalVacation } = useMockStore();
  const { busy, run } = useBusy();
  const [from, setFrom] = useState(vacation.from);
  const [to, setTo] = useState(vacation.to);
  const [confirmOpen, setConfirmOpen] = useState(false);
  useShiftRange(...vacationSpan(vacation, now));
  useShiftRange(...vacationSpan({ from, to }, now));
  const plan = vacationChangePlan({ state, userId: currentUserId, vacation, range: { from, to }, now });
  // Mesmas datas ainda salvam se há plantão do período sem folga (ex.: a escala mudou depois das férias).
  const unchanged = from === vacation.from && to === vacation.to && !plan.on.length && !plan.off.length;
  const today = format(now, 'yyyy-MM-dd');
  const marked = vacationPlan(state, currentUserId, vacation, now).marked;

  const save = () =>
    void run(async () => {
      const ids = (xs: { id: string }[]) => xs.map((s) => s.id);
      const r = await changePersonalVacation({ id: vacation.id, from, to, offIds: ids(plan.off), onIds: ids(plan.on) });
      if (!r.ok) return void toast.error(r.error ?? 'Não foi possível alterar as férias.');
      toast.success('Férias alteradas');
      onDone();
    });
  const undo = () =>
    void run(async () => {
      const r = await undoPersonalVacation({ ...vacation, shiftIds: marked.map((s) => s.id) });
      if (!r.ok) return void toast.error(r.error ?? 'Não foi possível excluir as férias.');
      toast.success('Férias excluídas');
      onDone();
    });

  return (
    <div data-slot="vacation-edit" {...props} className={cn('flex flex-col gap-4', className)}>
      <div className="grid grid-cols-2 gap-3">
        <FormField
          label="Primeiro dia"
          inputProps={{ type: 'date', value: from, onChange: (e) => setFrom(e.target.value) }}
        />
        <FormField
          label="Último dia"
          inputProps={{ type: 'date', value: to, min: from || today, onChange: (e) => setTo(e.target.value) }}
        />
      </div>
      <p data-slot="vacation-edit-summary" className="text-sm text-muted-foreground">
        {plan.error ?? changeSummary(vacationDayCount({ from, to }), plan.on.length, plan.off.length)}
      </p>
      <DialogFooter className="flex-col gap-2 sm:flex-col">
        <Button className="h-11" disabled={busy || unchanged || !!plan.error} onClick={save}>
          <CalendarCheck aria-hidden /> Salvar novas datas
        </Button>
        <Button
          variant="outline"
          className="h-11 text-destructive"
          disabled={busy}
          onClick={() => setConfirmOpen(true)}
        >
          <Trash2 aria-hidden /> Excluir férias
        </Button>
      </DialogFooter>
      <ConfirmDialog
        open={confirmOpen}
        onOpenChange={setConfirmOpen}
        title="Excluir férias?"
        description={`${vacationLabel(vacation)} saem do calendário${
          marked.length ? ` e ${plural(marked.length, 'folga volta', 'folgas voltam')} a ser plantão` : ''
        }.`}
        confirmLabel="Excluir férias"
        destructive
        busy={busy}
        onConfirm={undo}
      />
    </div>
  );
}
