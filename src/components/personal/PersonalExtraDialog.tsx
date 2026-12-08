'use client';

import { format } from 'date-fns';
import { CalendarPlus } from 'lucide-react';
import { useState } from 'react';
import { toast } from 'sonner';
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
import { initialSlotDraft, isSlotReady, slotPayload } from '@/lib/personal/slot';
import { vacationBlockError } from '@/lib/personal/vacation';
import { groupColorVars } from '@/lib/ui/colors';
import { useBusy } from '@/lib/ui/useBusy';
import { cn } from '@/lib/utils';
import { PersonalSlotFields } from './PersonalSlotFields';

export interface PersonalExtraDialogProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  /** Dia sugerido (`yyyy-MM-dd`). */
  date?: string;
  className?: string;
}

function ExtraForm({ date: initialDate, onDone }: { date?: string; onDone: () => void }) {
  const { state, now, currentUserId, addPersonalExtra } = useMockStore();
  const { busy, run } = useBusy();
  const schedules = personalGroupsForUser(state, currentUserId);
  const [groupId, setGroupId] = useState(schedules[0]?.id ?? '');
  const group = schedules.find((g) => g.id === groupId);
  const [draft, setDraft] = useState(() => initialSlotDraft(initialDate ?? format(now, 'yyyy-MM-dd'), group));
  const blocked = vacationBlockError(state.vacations, draft.date, groupId);
  const ready = !!group && isSlotReady(draft) && !blocked;

  const submit = () =>
    void run(async () => {
      const r = await addPersonalExtra(groupId, slotPayload(draft));
      if (!r.ok) return void toast.error(r.error ?? 'Não foi possível marcar o extra.');
      toast.success('Extra marcado');
      onDone();
    });

  return (
    <>
      <div className="flex flex-col gap-4">
        {schedules.length > 1 ? (
          <SegmentedControl
            variant="chips"
            label="Escala"
            value={groupId}
            onChange={setGroupId}
            options={schedules.map((g) => ({ value: g.id, label: g.name, dotColor: groupColorVars(g.color).strong }))}
          />
        ) : null}
        <PersonalSlotFields draft={draft} onChange={setDraft} group={group} summaryLabel="Extra" />
        {blocked ? (
          <p data-slot="personal-extra-blocked" role="status" className="text-sm text-muted-foreground">
            {blocked}
          </p>
        ) : null}
      </div>
      <DialogFooter>
        <Button className="h-11" disabled={busy || !ready} onClick={submit}>
          <CalendarPlus aria-hidden /> Marcar extra
        </Button>
      </DialogFooter>
    </>
  );
}

/** Plantão extra avulso numa escala pessoal (P-09): direto, sem pedido; só a pessoa vê e ninguém é avisado. */
export function PersonalExtraDialog({ open, onOpenChange, date, className }: PersonalExtraDialogProps) {
  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent data-slot="personal-extra-dialog" className={cn('max-h-[90dvh] overflow-y-auto', className)}>
        <DialogHeader>
          <DialogTitle>Marcar extra</DialogTitle>
          <DialogDescription>
            Um plantão a mais na sua escala pessoal. Entra no seu calendário e nos lembretes; só você vê.
          </DialogDescription>
        </DialogHeader>
        {open ? <ExtraForm date={date} onDone={() => onOpenChange(false)} /> : null}
      </DialogContent>
    </Dialog>
  );
}
