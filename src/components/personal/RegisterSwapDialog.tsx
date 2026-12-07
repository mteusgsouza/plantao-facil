'use client';

import { format } from 'date-fns';
import { useState } from 'react';
import { toast } from 'sonner';
import { SegmentedControl } from '@/components/common/SegmentedControl';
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
import { formatShiftWhen } from '@/lib/format';
import { useMockStore } from '@/lib/mock/store';
import type { Period, Shift } from '@/lib/types';
import { useBusy } from '@/lib/ui/useBusy';
import { ContactDialog } from './ContactDialog';
import { ContactPicker } from './ContactPicker';

export interface RegisterSwapDialogProps {
  shift: Shift;
  open: boolean;
  onOpenChange: (open: boolean) => void;
  className?: string;
}

function SwapForm({ shift, onDone }: { shift: Shift; onDone: () => void }) {
  const { state, registerPersonalSwap } = useMockStore();
  const { busy, run } = useBusy();
  const [contactId, setContactId] = useState<string | undefined>(state.contacts[0]?.id);
  const [creating, setCreating] = useState(false);
  const [gets, setGets] = useState(false);
  const [date, setDate] = useState('');
  const [period, setPeriod] = useState<Period>(shift.period);
  const [note, setNote] = useState('');
  const ready = !!contactId && (!gets || !!date);

  const submit = () =>
    void run(async () => {
      if (!contactId) return;
      const r = await registerPersonalSwap({
        shiftId: shift.id,
        contactId,
        note,
        received: gets ? { date, period } : undefined,
      });
      if (!r.ok) return void toast.error(r.error ?? 'Não foi possível registrar.');
      toast.success('Troca registrada');
      onDone();
    });

  return (
    <>
      <div className="flex flex-col gap-4">
        <ContactPicker
          contacts={state.contacts}
          value={contactId}
          onChange={setContactId}
          onCreate={() => setCreating(true)}
        />
        <SegmentedControl
          label="Você recebe um plantão em troca?"
          value={gets ? 'yes' : 'no'}
          onChange={(v) => setGets(v === 'yes')}
          options={[
            { value: 'no', label: 'Só passei o meu' },
            { value: 'yes', label: 'Recebi outro' },
          ]}
        />
        {gets ? (
          <div data-slot="received-slot" className="flex flex-col gap-3">
            <FormField
              label="Dia do plantão que você recebe"
              inputProps={{
                type: 'date',
                value: date,
                min: format(new Date(), 'yyyy-MM-dd'),
                onChange: (e) => setDate(e.target.value),
              }}
            />
            <SegmentedControl
              label="Turno"
              value={period}
              onChange={setPeriod}
              options={[
                { value: 'day', label: 'Diurno' },
                { value: 'night', label: 'Noturno' },
              ]}
            />
          </div>
        ) : null}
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

/** Registrar uma troca pessoal (P-09): com quem foi e, se houve, o plantão recebido. Só o dono vê; ninguém é avisado. */
export function RegisterSwapDialog({ shift, open, onOpenChange, className }: RegisterSwapDialogProps) {
  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent data-slot="register-swap-dialog" className={className}>
        <DialogHeader>
          <DialogTitle>Registrar troca</DialogTitle>
          <DialogDescription>
            Plantão de {formatShiftWhen(shift.startsAt, shift.endsAt)}. Aqui é só o seu registro: ninguém é avisado.
          </DialogDescription>
        </DialogHeader>
        {open ? <SwapForm shift={shift} onDone={() => onOpenChange(false)} /> : null}
      </DialogContent>
    </Dialog>
  );
}
