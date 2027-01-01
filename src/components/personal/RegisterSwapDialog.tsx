'use client';

import { parseISO } from 'date-fns';
import { useState, type ReactNode } from 'react';
import { toast } from 'sonner';
import { FormField } from '@/components/common/FormField';
import { ShiftLine } from '@/components/shift/ShiftLine';
import { Button } from '@/components/ui/button';
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from '@/components/ui/dialog';
import { formatDayShort } from '@/lib/format';
import { useMockStore } from '@/lib/mock/store';
import { initialSlotDraft, isSlotReady, slotPayload } from '@/lib/personal/slot';
import { draftForShift, swapCandidates, swapMonthBounds, swapSummary } from '@/lib/personal/swaps';
import type { Shift } from '@/lib/types';
import { swapDialogError } from '@/lib/personal/vacation';
import { useBusy } from '@/lib/ui/useBusy';
import { cn } from '@/lib/utils';
import { ContactDialog } from './ContactDialog';
import { ContactPicker } from './ContactPicker';
import { PersonalSlotFields } from './PersonalSlotFields';
import { SwapShiftPicker } from './SwapShiftPicker';

export interface RegisterSwapDialogProps {
  /** Plantão que ela vai trocar (fixo): falta dizer em que dia paga, no mesmo mês. Sem ele (e sem `receivedDate`), ela escolhe o plantão entre os próximos. */
  shift?: Shift;
  /** Dia sem plantão (fixo, `yyyy-MM-dd`): a pessoa escolhe qual plantão do mês traz para ele. */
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

function Labeled({ slot, label, children }: { slot: string; label: string; children: ReactNode }) {
  return (
    <section data-slot={slot} className="flex flex-col gap-2">
      <p className="text-sm font-medium">{label}</p>
      {children}
    </section>
  );
}

/** O que falta preencher ou, com tudo pronto, a troca por extenso (L-04): quem faz o plantão e quando a pessoa paga. */
function SwapResult({ missing, summary }: { missing?: string; summary?: ReturnType<typeof swapSummary> }) {
  if (missing)
    return (
      <p data-slot="register-swap-missing" role="status" className="text-sm text-muted-foreground">
        {missing}
      </p>
    );
  if (!summary) return null;
  return (
    <div
      data-slot="swap-summary"
      role="status"
      className="flex flex-col gap-1 rounded-xl border bg-muted/50 p-3 text-sm num"
    >
      <p>{summary.covered}</p>
      <p className="font-medium">{summary.payback}</p>
    </div>
  );
}

function ShiftChoice({
  shifts,
  value,
  onChange,
  groupName,
  question,
}: {
  shifts: Shift[];
  value?: string;
  onChange: (id: string) => void;
  groupName: (s: Shift) => string | undefined;
  question: string;
}) {
  const several = new Set(shifts.map((s) => s.groupId)).size > 1;
  return (
    <Labeled slot="swap-shift-choice" label={question}>
      <SwapShiftPicker
        aria-label={question}
        shifts={shifts}
        value={value}
        onChange={onChange}
        scheduleName={several ? groupName : undefined}
      />
    </Labeled>
  );
}

function useSwapForm({ shift: fixedShift, receivedDate, onDone }: FormProps) {
  const { state, now, currentUserId, registerPersonalSwap } = useMockStore();
  const { busy, run } = useBusy();
  const [contactId, setContactId] = useState<string | undefined>();
  const candidates = swapCandidates({ state, userId: currentUserId, now, shift: fixedShift, receivedDate });
  const [shiftId, setShiftId] = useState<string | undefined>(candidates.length === 1 ? candidates[0]?.id : undefined);
  const shift = candidates.find((s) => s.id === shiftId);
  const groupOf = (s?: Shift) => state.groups.find((g) => g.id === s?.groupId);
  const [draft, setDraft] = useState(() => {
    const empty = initialSlotDraft(receivedDate ?? '', groupOf(shift));
    return shift ? draftForShift(empty, shift) : empty;
  });
  const [note, setNote] = useState('');
  const missing = swapDialogError({ shift, day: draft.date, vacations: state.vacations });
  const ready = !missing && isSlotReady(draft);
  const contactName = state.contacts.find((c) => c.id === contactId)?.name;

  const pick = (id: string) => {
    setShiftId(id);
    const next = candidates.find((s) => s.id === id);
    setDraft((d) => draftForShift({ ...d, date: receivedDate ?? d.date }, next));
  };
  const submit = () =>
    void run(async () => {
      if (!shift) return;
      const r = await registerPersonalSwap({ shiftId: shift.id, contactId, note, received: slotPayload(draft) });
      if (!r.ok) return void toast.error(r.error ?? 'Não foi possível registrar.');
      toast.success('Troca registrada');
      onDone();
    });
  const summary = ready && shift ? swapSummary(shift, draft, contactName) : undefined;
  return {
    ...{ candidates, shift, pick, draft, setDraft, contactId, setContactId, note, setNote },
    ...{ contacts: state.contacts, groupOf, missing, summary, ready, busy, submit },
  };
}

function SwapForm(props: FormProps) {
  const { shift: fixedShift, receivedDate } = props;
  const f = useSwapForm(props);
  const [creating, setCreating] = useState(false);
  const bounds = f.shift ? swapMonthBounds(f.shift) : undefined;
  return (
    <>
      <div className="flex flex-col gap-4">
        {fixedShift ? (
          <Labeled slot="swap-fixed-shift" label="Plantão que você vai trocar">
            <ShiftLine shift={fixedShift} label={f.groupOf(fixedShift)?.name} />
          </Labeled>
        ) : (
          <ShiftChoice
            shifts={f.candidates}
            value={f.shift?.id}
            onChange={f.pick}
            groupName={(s) => f.groupOf(s)?.name}
            question={receivedDate ? 'Qual plantão você quer trazer para este dia?' : 'Qual plantão você vai trocar?'}
          />
        )}
        {f.shift ? (
          <>
            <PersonalSlotFields
              draft={f.draft}
              onChange={f.setDraft}
              group={f.groupOf(f.shift)}
              dateLabel="Em que dia você vai pagar este plantão?"
              dateMin={bounds?.min}
              dateMax={bounds?.max}
              hideDate={!!receivedDate}
              compactTime
              summaryLabel="Você trabalha"
            />
            <ContactPicker
              contacts={f.contacts}
              value={f.contactId}
              onChange={f.setContactId}
              onCreate={() => setCreating(true)}
            />
            <FormField
              label="Anotação (opcional)"
              inputProps={{ value: f.note, maxLength: 200, onChange: (e) => f.setNote(e.target.value) }}
            />
          </>
        ) : null}
        <SwapResult missing={f.missing} summary={f.summary} />
      </div>
      <DialogFooter>
        <Button className="h-11" disabled={f.busy || !f.ready} onClick={f.submit}>
          Registrar troca
        </Button>
      </DialogFooter>
      <ContactDialog open={creating} onOpenChange={setCreating} onSaved={f.setContactId} />
    </>
  );
}

/**
 * Registrar uma troca pessoal (P-09), pelos dois caminhos do calendário: no dia de plantão, a pessoa troca aquele plantão
 * e diz em que dia paga; no dia sem plantão, escolhe qual plantão do mês traz para ele. Sempre no mesmo mês, com o horário
 * do plantão já preenchido. Só o dono vê; ninguém é avisado.
 */
export function RegisterSwapDialog({ shift, receivedDate, open, onOpenChange, className }: RegisterSwapDialogProps) {
  const { state, now, currentUserId } = useMockStore();
  const none = swapCandidates({ state, userId: currentUserId, now, shift, receivedDate }).length === 0;
  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent data-slot="register-swap-dialog" className={cn('max-h-[90dvh] overflow-y-auto', className)}>
        <DialogHeader>
          <DialogTitle>
            {receivedDate ? `Trazer plantão para ${formatDayShort(parseISO(receivedDate))}` : 'Trocar plantão'}
          </DialogTitle>
          <DialogDescription>
            {receivedDate
              ? 'Outra pessoa faz um plantão seu deste mês e você trabalha neste dia no lugar dele. '
              : 'Outra pessoa faz o seu plantão e você paga em outro dia do mesmo mês. '}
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
