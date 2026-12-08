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
import { personalGroupsForUser } from '@/lib/mock/selectors';
import { useMockStore } from '@/lib/mock/store';
import { vacationPlan } from '@/lib/personal/vacation';
import { groupColorVars } from '@/lib/ui/colors';
import { useBusy } from '@/lib/ui/useBusy';

export interface VacationDialogProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  /** Escala pessoal já escolhida; ausente = todas. */
  groupId?: string;
  /** Primeiro dia sugerido (`yyyy-MM-dd`). */
  from?: string;
  className?: string;
}

const ALL = 'all';
const plural = (n: number, one: string, many: string) => `${n} ${n === 1 ? one : many}`;

function VacationForm({ groupId, from: initialFrom, onDone }: { groupId?: string; from?: string; onDone: () => void }) {
  const { state, now, currentUserId, setPersonalDaysOff } = useMockStore();
  const { busy, run } = useBusy();
  const today = format(now, 'yyyy-MM-dd');
  const [scope, setScope] = useState(groupId ?? ALL);
  const [from, setFrom] = useState(initialFrom ?? today);
  const [to, setTo] = useState(initialFrom ?? '');
  const schedules = personalGroupsForUser(state, currentUserId);
  const range = { from, to, groupId: scope === ALL ? undefined : scope };
  const plan = vacationPlan(state, currentUserId, range, now);

  const apply = (ids: string[], on: boolean, done: string) =>
    void run(async () => {
      const r = await setPersonalDaysOff(ids, on);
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
            (plan.toMark.length
              ? `${plural(plan.toMark.length, 'plantão vira', 'plantões viram')} folga.`
              : 'Nenhum plantão para marcar neste período.')}
        </p>
      </div>
      <DialogFooter className="flex-col gap-2 sm:flex-col">
        <Button
          className="h-11"
          disabled={busy || !plan.toMark.length}
          onClick={() =>
            apply(
              plan.toMark.map((s) => s.id),
              true,
              'Férias marcadas',
            )
          }
        >
          <Palmtree aria-hidden /> Marcar folga em {plural(plan.toMark.length, 'plantão', 'plantões')}
        </Button>
        {plan.marked.length ? (
          <Button
            variant="outline"
            className="h-11"
            disabled={busy}
            onClick={() =>
              apply(
                plan.marked.map((s) => s.id),
                false,
                'Folgas desfeitas',
              )
            }
          >
            <CalendarCheck aria-hidden /> Desfazer {plural(plan.marked.length, 'folga', 'folgas')} do período
          </Button>
        ) : null}
      </DialogFooter>
    </>
  );
}

/** Férias na escala pessoal (P-09): folga direta em todos os plantões de um período, sem pedido. Ninguém é avisado. */
export function VacationDialog({ open, onOpenChange, groupId, from, className }: VacationDialogProps) {
  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent data-slot="vacation-dialog" className={className}>
        <DialogHeader>
          <DialogTitle>Marcar férias</DialogTitle>
          <DialogDescription>
            Folga em todos os plantões da sua escala pessoal no período. É direto, sem pedido, e só você vê.
          </DialogDescription>
        </DialogHeader>
        {open ? <VacationForm groupId={groupId} from={from} onDone={() => onOpenChange(false)} /> : null}
      </DialogContent>
    </Dialog>
  );
}
