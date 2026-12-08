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
import { formatDayLong } from '@/lib/format';
import { shiftWhenLabel } from '@/lib/schedule/shiftTurn';
import { useMockStore } from '@/lib/mock/store';
import { initialSlotDraft, isSlotReady, slotPayload } from '@/lib/personal/slot';
import { draftForShift, swapCandidates, swapMonthBounds } from '@/lib/personal/swaps';
import type { Shift } from '@/lib/types';
import { swapDialogError } from '@/lib/personal/vacation';
import { useBusy } from '@/lib/ui/useBusy';
import { cn } from '@/lib/utils';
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
      <p className="text-sm font-medium">Qual plantão você trocou?</p>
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
  const missing = swapDialogError({ shift, contactId, day: draft.date, vacations: state.vacations });
  const ready = !missing && !!shift && isSlotReady(draft);

  const pick = (id: string) => {
    setShiftId(id);
    const next = candidates.find((s) => s.id === id);
    setDraft((d) => draftForShift(d, next, groupOf(next)));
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
          dateLabel="Dia da troca"
          dateMin={bounds?.min}
          dateMax={bounds?.max}
          dateLocked={!!receivedDate || !shift}
          summaryLabel="Plantão da troca"
        />
        <FormField
          label="Anotação (opcional)"
          inputProps={{ value: note, maxLength: 200, onChange: (e) => setNote(e.target.value) }}
        />
        {missing ? (
          <p data-slot="register-swap-missing" role="status" className="text-sm text-muted-foreground">
            {missing}
          </p>
        ) : null}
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
      <DialogContent data-slot="register-swap-dialog" className={cn('max-h-[90dvh] overflow-y-auto', className)}>
        <DialogHeader>
          <DialogTitle>Registrar troca</DialogTitle>
          <DialogDescription>
            {shift
              ? `Plantão de ${shiftWhenLabel(shift)}. O dia da troca tem de ser no mesmo mês. `
              : receivedDate
                ? `Troca para ${formatDayLong(parseISO(receivedDate))}. `
                : ''}
            Aqui é só o seu registro: ninguém é avisado.
          </DialogDescription>
        </DialogHeader>
        {open && none ? <p className="text-sm text-muted-foreground">Você não tem plantão para trocar.</p> : null}
        {open && !none ? (
          <SwapForm shift={shift} receivedDate={receivedDate} onDone={() => onOpenChange(false)} />
        ) : null}
      </DialogContent>
    </Dialog>
  );
}
