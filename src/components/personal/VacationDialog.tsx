'use client';

import { format } from 'date-fns';
import { CalendarCheck, Palmtree } from 'lucide-react';
import { useState } from 'react';
import { toast } from 'sonner';
import { FormField } from '@/components/common/FormField';
import { SegmentedControl } from '@/components/common/SegmentedControl';
import { Button } from '@/components/ui/button';
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from '@/components/ui/dialog';
import type { PersonalVacation, Shift } from '@/lib/types';
import { personalGroupsForUser } from '@/lib/mock/selectors';
import { useMockStore } from '@/lib/mock/store';
import { useShiftRange } from '@/lib/mock/useShiftRange';
import { vacationDayCount, vacationLabel, vacationPlan, vacationSpan, vacationsWithin } from '@/lib/personal/vacation';
import { groupColorVars } from '@/lib/ui/colors';
import { cn } from '@/lib/utils';
import { useBusy } from '@/lib/ui/useBusy';
import { VacationEditForm } from './VacationEditForm';

export interface VacationDialogProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  /** Escala pessoal já escolhida; ausente = todas. */
  groupId?: string;
  /** Primeiro dia sugerido (`yyyy-MM-dd`). */
  from?: string;
  /** Férias já marcadas: abre direto em "Alterar férias". */
  vacation?: PersonalVacation;
  className?: string;
}

const ALL = 'all';
const plural = (n: number, one: string, many: string) => `${n} ${n === 1 ? one : many}`;

/** Férias já marcadas: tocar abre "Alterar férias" (mudar as datas ou desfazer). */
function MarkedVacations({
  vacations,
  onPick,
}: {
  vacations: PersonalVacation[];
  onPick: (v: PersonalVacation) => void;
}) {
  if (!vacations.length) return null;
  return (
    <div data-slot="vacation-marked" className="flex flex-col gap-1.5">
      <p className="text-xs font-medium text-muted-foreground">Férias já marcadas</p>
      {vacations.map((v) => (
        <Button key={v.id} variant="outline" size="sm" className="h-11 justify-start" onClick={() => onPick(v)}>
          <Palmtree aria-hidden /> {vacationLabel(v)}
        </Button>
      ))}
    </div>
  );
}

interface VacationFormProps {
  groupId?: string;
  from?: string;
  onDone: () => void;
  onEdit: (v: PersonalVacation) => void;
}

function VacationForm({ groupId, from: initialFrom, onDone, onEdit }: VacationFormProps) {
  const { state, now, currentUserId, markPersonalVacation, undoPersonalVacation } = useMockStore();
  const { busy, run } = useBusy();
  const today = format(now, 'yyyy-MM-dd');
  const [scope, setScope] = useState(groupId ?? ALL);
  const [from, setFrom] = useState(initialFrom ?? today);
  const [to, setTo] = useState(initialFrom ?? '');
  const schedules = personalGroupsForUser(state, currentUserId);
  const range = { from, to, groupId: scope === ALL ? undefined : scope };
  // Férias podem estar além dos meses já gerados: sem os plantões de lá, nenhum viraria folga.
  useShiftRange(...vacationSpan(range, now));
  const plan = vacationPlan(state, currentUserId, range, now);

  const existing = vacationsWithin(state.vacations, range);
  const days = plan.error ? 0 : vacationDayCount(range);

  const apply = (on: boolean, shifts: Shift[], done: string) =>
    void run(async () => {
      const input = { from, to, groupId: range.groupId, shiftIds: shifts.map((s) => s.id) };
      const r = await (on ? markPersonalVacation(input) : undoPersonalVacation(input));
      if (!r.ok) return void toast.error(r.error ?? 'Não foi possível concluir.');
      toast.success(done);
      onDone();
    });

  return (
    <>
      <div className="flex flex-col gap-4">
        {schedules.length > 1 ? (
          <SegmentedControl
            variant="chips"
            label="Escala"
            value={scope}
            onChange={setScope}
            options={[
              { value: ALL, label: 'Todas' },
              ...schedules.map((g) => ({ value: g.id, label: g.name, dotColor: groupColorVars(g.color).strong })),
            ]}
          />
        ) : null}
        <div className="grid grid-cols-2 gap-3">
          <FormField
            label="Primeiro dia"
            inputProps={{ type: 'date', value: from, min: today, onChange: (e) => setFrom(e.target.value) }}
          />
          <FormField
            label="Último dia"
            inputProps={{ type: 'date', value: to, min: from || today, onChange: (e) => setTo(e.target.value) }}
          />
        </div>
        <p data-slot="vacation-summary" className="text-sm text-muted-foreground">
          {plan.error ??
            `${plural(days, 'dia', 'dias')} de férias. ${
              plan.toMark.length
                ? `${plural(plan.toMark.length, 'plantão vira', 'plantões viram')} folga.`
                : 'Nenhum plantão para marcar neste período.'
            }`}
        </p>
        <MarkedVacations vacations={state.vacations} onPick={onEdit} />
      </div>
      <DialogFooter className="flex-col gap-2 sm:flex-col">
        <Button
          className="h-11"
          disabled={busy || !!plan.error}
          onClick={() => apply(true, plan.toMark, 'Férias marcadas')}
        >
          <Palmtree aria-hidden /> Marcar {plural(days, 'dia', 'dias')} de férias
        </Button>
        {plan.marked.length || existing.length ? (
          <Button
            variant="outline"
            className="h-11"
            disabled={busy}
            onClick={() => apply(false, plan.marked, 'Férias desfeitas')}
          >
            <CalendarCheck aria-hidden /> Desfazer {plural(plan.marked.length, 'folga', 'folgas')} do período
          </Button>
        ) : null}
      </DialogFooter>
    </>
  );
}

/** Férias na escala pessoal (P-09): folga direta em todos os plantões de um período, sem pedido. Ninguém é avisado. */
export function VacationDialog({ open, onOpenChange, groupId, from, vacation, className }: VacationDialogProps) {
  const [picked, setPicked] = useState<PersonalVacation | undefined>();
  // Férias escolhidas (pela prop ou na lista) abrem a edição; ao fechar, volta ao "Marcar férias".
  const editing = picked ?? vacation;
  const change = (o: boolean) => {
    if (!o) setPicked(undefined);
    onOpenChange(o);
  };
  const done = () => change(false);
  return (
    <Dialog open={open} onOpenChange={change}>
      <DialogContent data-slot="vacation-dialog" className={cn('max-h-[90dvh] overflow-y-auto', className)}>
        <DialogHeader>
          <DialogTitle>{editing ? 'Alterar férias' : 'Marcar férias'}</DialogTitle>
          <DialogDescription>
            {editing
              ? 'Mude o primeiro ou o último dia, ou exclua as férias. Os plantões do período acompanham.'
              : 'Marca os dias de férias no seu calendário e dá folga em todos os plantões da sua escala pessoal no período. É direto, sem pedido, e só você vê.'}
          </DialogDescription>
        </DialogHeader>
        {open && editing ? <VacationEditForm key={editing.id} vacation={editing} onDone={done} /> : null}
        {open && !editing ? <VacationForm groupId={groupId} from={from} onDone={done} onEdit={setPicked} /> : null}
      </DialogContent>
    </Dialog>
  );
}
