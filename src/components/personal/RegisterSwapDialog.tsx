'use client';

import { parseISO } from 'date-fns';
import { Plus } from 'lucide-react';
import { useState, type ReactNode } from 'react';
import { FixHint } from '@/components/common/FixHint';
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
import { swapCandidates, swapMonthBounds } from '@/lib/personal/swaps';
import { shiftTimeLabel } from '@/lib/schedule/shiftTurn';
import type { Shift } from '@/lib/types';
import { cn } from '@/lib/utils';
import { ContactDialog } from './ContactDialog';
import { ContactPicker } from './ContactPicker';
import { PersonalSlotFields } from './PersonalSlotFields';
import { SwapOutcome } from './SwapOutcome';
import { SwapShiftPicker } from './SwapShiftPicker';
import { useSwapForm, type SwapFormInput, type SwapFormState } from './useSwapForm';

export interface RegisterSwapDialogProps {
  /** Plantão que ela vai trocar (fixo): falta dizer em que dia paga, no mesmo mês. Sem ele (e sem `receivedDate`), ela escolhe o plantão entre os próximos. */
  shift?: Shift;
  /** Dia sem plantão (fixo, `yyyy-MM-dd`): a pessoa escolhe qual plantão do mês traz para ele. */
  receivedDate?: string;
  open: boolean;
  onOpenChange: (open: boolean) => void;
  className?: string;
}

function Labeled({ slot, label, children }: { slot: string; label: string; children: ReactNode }) {
  return (
    <section data-slot={slot} className="flex flex-col gap-2">
      <p className="text-sm font-medium">{label}</p>
      {children}
    </section>
  );
}

/** O que falta preencher ou, com tudo pronto, como os dias vão ficar (L-06), com aviso se o turno de pagar for outro. */
function SwapResult({ f }: { f: SwapFormState }) {
  if (f.missing)
    return (
      <p data-slot="register-swap-missing" role="status" className="text-sm text-muted-foreground">
        {f.missing}
      </p>
    );
  if (!f.outcome || !f.shift) return null;
  const [was, is] = f.shift.period === 'night' ? ['à noite', 'de dia'] : ['de dia', 'à noite'];
  return (
    <>
      {f.otherTurn ? (
        <FixHint actionLabel={`Usar ${shiftTimeLabel(f.shift)}`} onAction={f.sameTime}>
          O plantão que você trocou é {was}, e você marcou para pagar {is}. Está certo?
        </FixHint>
      ) : null}
      <SwapOutcome days={f.outcome} contactName={f.contactName} />
    </>
  );
}

/** Com quem foi e anotação: opcionais, recolhidos para o diálogo perguntar uma coisa só. */
function SwapExtras({ f }: { f: SwapFormState }) {
  const [open, setOpen] = useState(false);
  const [creating, setCreating] = useState(false);
  if (!open)
    return (
      <Button variant="ghost" className="h-11 justify-start px-2" aria-expanded={false} onClick={() => setOpen(true)}>
        <Plus aria-hidden /> Com quem foi ou anotação (opcional)
      </Button>
    );
  return (
    <>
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
      <ContactDialog open={creating} onOpenChange={setCreating} onSaved={f.setContactId} />
    </>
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

function SwapForm(props: SwapFormInput) {
  const { shift: fixedShift, receivedDate } = props;
  const f = useSwapForm(props);
  const bounds = f.shift ? swapMonthBounds(f.shift) : undefined;
  return (
    <>
      <div className="flex flex-col gap-4">
        {fixedShift ? (
          <Labeled slot="swap-fixed-shift" label="Plantão que você não vai fazer">
            <ShiftLine shift={fixedShift} label={f.groupOf(fixedShift)?.name} />
          </Labeled>
        ) : (
          <ShiftChoice
            shifts={f.candidates}
            value={f.shift?.id}
            onChange={f.pick}
            groupName={(s) => f.groupOf(s)?.name}
            question={
              receivedDate ? 'Qual plantão você quer trazer para este dia?' : 'Qual plantão você não vai fazer?'
            }
          />
        )}
        {f.shift ? (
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
        ) : null}
        <SwapResult f={f} />
        {f.shift ? <SwapExtras f={f} /> : null}
      </div>
      <DialogFooter>
        <Button className="h-11" disabled={f.busy || !f.ready} onClick={f.submit}>
          Registrar troca
        </Button>
      </DialogFooter>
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
