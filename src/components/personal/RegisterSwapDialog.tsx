'use client';

import { parseISO } from 'date-fns';
import { useState } from 'react';
import { toast } from 'sonner';
import { FormField } from '@/components/common/FormField';
import { Button } from '@/components/ui/button';
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from '@/components/ui/dialog';
import { formatDayLong, formatShiftWhen } from '@/lib/format';
import { useMockStore } from '@/lib/mock/store';
import { initialSlotDraft, isSlotReady, slotPayload, withPeriod } from '@/lib/personal/slot';
import { isSameSwapMonth, swapCandidates, swapMonthBounds } from '@/lib/personal/swaps';
import type { Shift } from '@/lib/types';
import { useBusy } from '@/lib/ui/useBusy';
import { ContactDialog } from './ContactDialog';
import { ContactPicker } from './ContactPicker';
import { PersonalSlotFields } from './PersonalSlotFields';
import { SwapShiftPicker } from './SwapShiftPicker';

export interface RegisterSwapDialogProps {
  /** Plantão passado adiante (fixo): a pessoa escolhe o dia recebido, no mesmo mês. Sem ele (e sem `receivedDate`), ela escolhe o plantão entre os próximos. */
  shift?: Shift;
  /** Dia recebido (fixo, `yyyy-MM-dd`), vindo de um dia vazio: a pessoa escolhe qual plantão do mês passou adiante. */
  receivedDate?: string;
  open: boolean;
  onOpenChange: (open: boolean) => void;
  className?: string;
}

interface FormProps {
  shift?: Shift;
  receivedDate?: string;
  onDone: () => void;
}

function ShiftChoice({
  shifts,
  value,
  onChange,
  groupName,
}: {
  shifts: Shift[];
  value?: string;
  onChange: (id: string) => void;
  groupName: (s: Shift) => string | undefined;
}) {
  const several = new Set(shifts.map((s) => s.groupId)).size > 1;
  return (
    <section data-slot="swap-shift-choice" className="flex flex-col gap-2">
      <p className="text-sm font-medium">Qual plantão seu você passou adiante?</p>
      <SwapShiftPicker
        shifts={shifts}
        value={value}
        onChange={onChange}
        scheduleName={several ? groupName : undefined}
      />
    </section>
  );
}

function SwapForm({ shift: fixedShift, receivedDate, onDone }: FormProps) {
  const { state, now, currentUserId, registerPersonalSwap } = useMockStore();
  const { busy, run } = useBusy();
  const [contactId, setContactId] = useState<string | undefined>(state.contacts[0]?.id);
  const [creating, setCreating] = useState(false);
  const candidates = swapCandidates({ state, userId: currentUserId, now, shift: fixedShift, receivedDate });
  const [shiftId, setShiftId] = useState<string | undefined>(candidates.length === 1 ? candidates[0]?.id : undefined);
  const shift = fixedShift ?? candidates.find((s) => s.id === shiftId);
  const groupOf = (s?: Shift) => state.groups.find((g) => g.id === s?.groupId);
  const [draft, setDraft] = useState(() => initialSlotDraft(receivedDate ?? '', groupOf(shift)));
  const [note, setNote] = useState('');
  const bounds = shift ? swapMonthBounds(shift) : undefined;
  const ready = !!contactId && !!shift && isSlotReady(draft) && isSameSwapMonth(shift, draft.date);

  const pick = (id: string) => {
    setShiftId(id);
    const next = candidates.find((s) => s.id === id);
    const g = groupOf(next);
    // Outro plantão pode ser de outro mês: o dia recebido escolhido antes deixa de valer.
    setDraft((d) => ({ ...withPeriod(d, d.period, g), date: next && isSameSwapMonth(next, d.date) ? d.date : '' }));
  };
  const submit = () =>
    void run(async () => {
      if (!contactId || !shift) return;
      const r = await registerPersonalSwap({
        shiftId: shift.id,
        contactId,
        note,
        received: slotPayload(draft),
      });
      if (!r.ok) return void toast.error(r.error ?? 'Não foi possível registrar.');
      toast.success('Troca registrada');
      onDone();
    });

  return (
    <>
      <div className="flex flex-col gap-4">
        {fixedShift ? null : (
          <ShiftChoice shifts={candidates} value={shiftId} onChange={pick} groupName={(s) => groupOf(s)?.name} />
        )}
        <ContactPicker
          contacts={state.contacts}
          value={contactId}
          onChange={setContactId}
          onCreate={() => setCreating(true)}
        />
        <PersonalSlotFields
          draft={draft}
          onChange={setDraft}
          group={groupOf(shift)}
          dateLabel="Dia do plantão que você recebe"
          dateMin={bounds?.min}
          dateMax={bounds?.max}
          dateLocked={!!receivedDate || !shift}
          summaryLabel="Você recebe o plantão"
        />
        <FormField
          label="Anotação (opcional)"
          inputProps={{ value: note, maxLength: 200, onChange: (e) => setNote(e.target.value) }}
        />
      </div>
      <DialogFooter>
        <Button className="h-11" disabled={busy || !ready} onClick={submit}>
          Registrar troca
        </Button>
      </DialogFooter>
      <ContactDialog open={creating} onOpenChange={setCreating} onSaved={setContactId} />
    </>
  );
}

/**
 * Registrar uma troca pessoal (P-09): trocar é trocar o dia do plantão com alguém, então sempre há um plantão recebido,
 * no mesmo mês do passado, com horário e duração ajustáveis. Só o dono vê; ninguém é avisado.
 */
export function RegisterSwapDialog({ shift, receivedDate, open, onOpenChange, className }: RegisterSwapDialogProps) {
  const { state, now, currentUserId } = useMockStore();
  const none = swapCandidates({ state, userId: currentUserId, now, shift, receivedDate }).length === 0;
  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent data-slot="register-swap-dialog" className={className}>
        <DialogHeader>
          <DialogTitle>Registrar troca</DialogTitle>
          <DialogDescription>
            {shift
              ? `Plantão de ${formatShiftWhen(shift.startsAt, shift.endsAt)}. O dia que você recebe tem de ser no mesmo mês. `
              : receivedDate
                ? `Você recebe o plantão de ${formatDayLong(parseISO(receivedDate))}. `
                : ''}
            Aqui é só o seu registro: ninguém é avisado.
          </DialogDescription>
        </DialogHeader>
        {open && none ? <p className="text-sm text-muted-foreground">Você não tem plantão a passar adiante.</p> : null}
        {open && !none ? (
          <SwapForm shift={shift} receivedDate={receivedDate} onDone={() => onOpenChange(false)} />
        ) : null}
      </DialogContent>
    </Dialog>
  );
}
