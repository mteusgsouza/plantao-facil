'use client';

import { CalendarCheck, CalendarOff, CalendarX2, Eraser, Repeat, Stethoscope, Undo2 } from 'lucide-react';
import { useState, type ComponentProps } from 'react';
import { toast } from 'sonner';
import { ConfirmDialog } from '@/components/common/ConfirmDialog';
import { ContactAvatar } from '@/components/personal/ContactAvatar';
import { RegisterSwapDialog } from '@/components/personal/RegisterSwapDialog';
import { Button } from '@/components/ui/button';
import type { ActionResult } from '@/lib/mock/persist';
import { useMockStore } from '@/lib/mock/store';
import { canMarkPersonalDayOff, isPersonalWorking, personalSwapOf, type PersonalSwapInfo } from '@/lib/personal/swaps';
import type { Shift } from '@/lib/types';
import { useBusy } from '@/lib/ui/useBusy';
import { cn } from '@/lib/utils';

export interface PersonalShiftActionsProps extends ComponentProps<'div'> {
  shift: Shift;
  /** O plantão tem falta/atestado registrado. */
  absent: boolean;
  /** Abre o registro de falta/atestado (o mesmo dos grupos, V-06; aqui só a dona existe). */
  onMarkAbsence: () => void;
}

// `flex-1` só lado a lado (sm+): na coluna (mobile) o flex-basis 0 achata o botão abaixo de 44px.
const BTN = 'h-11 sm:flex-1';

function SwapInfo({ info, onUndo, busy }: { info: PersonalSwapInfo; onUndo: () => void; busy: boolean }) {
  const name = info.contact?.name ?? 'um contato apagado';
  return (
    <section data-slot="personal-swap-info" className="flex flex-col gap-3 rounded-xl border bg-card p-4">
      <div className="flex items-center gap-3">
        {info.contact ? <ContactAvatar icon={info.contact.icon} color={info.contact.color} /> : null}
        <div className="min-w-0 flex-1 text-sm">
          <p className="font-medium">
            {info.role === 'given' ? `Você passou este plantão para ${name}` : `Você recebeu este plantão de ${name}`}
          </p>
          {info.swap.note ? <p className="text-muted-foreground">“{info.swap.note}”</p> : null}
        </div>
      </div>
      <Button variant="outline" className="h-11" disabled={busy} onClick={onUndo}>
        <Undo2 aria-hidden /> Desfazer troca
      </Button>
    </section>
  );
}

/** Extra pessoal (marcado pela própria pessoa): só dá para tirar. */
function ExtraRemove({ shift, className, ...props }: { shift: Shift } & ComponentProps<'div'>) {
  const { removePersonalExtra } = useMockStore();
  const { busy, run } = useBusy();
  const [open, setOpen] = useState(false);
  const remove = () =>
    void run(async () => {
      setOpen(false);
      const r = await removePersonalExtra(shift.id);
      if (r.ok) toast.success('Extra tirado');
      else toast.error(r.error ?? 'Não foi possível tirar o extra.');
    });
  return (
    <div data-slot="personal-shift-actions" {...props} className={cn('flex flex-col gap-2', className)}>
      <Button variant="outline" className="h-11" disabled={busy} onClick={() => setOpen(true)}>
        <CalendarX2 aria-hidden /> Tirar extra
      </Button>
      <ConfirmDialog
        open={open}
        onOpenChange={setOpen}
        title="Tirar este extra?"
        description="O plantão extra sai do seu calendário e dos lembretes."
        confirmLabel="Tirar extra"
        destructive
        busy={busy}
        onConfirm={remove}
      />
    </div>
  );
}

/**
 * Ações de um plantão da escala pessoal (P-09): a própria pessoa registra troca (com um contato), folga e falta, sem
 * pedido nem aprovação, e desfaz o que registrou. Nada disso avisa ninguém (V-08).
 */
export function PersonalShiftActions({ shift, absent, onMarkAbsence, className, ...props }: PersonalShiftActionsProps) {
  const { state, now, setPersonalDayOff, undoPersonalSwap, clearAbsence } = useMockStore();
  const { busy, run } = useBusy();
  const [swapOpen, setSwapOpen] = useState(false);
  const [undoOpen, setUndoOpen] = useState(false);
  const info = personalSwapOf(state, shift.id);
  const act = (call: () => Promise<ActionResult>, done: string) =>
    void run(async () => {
      const r = await call();
      if (r.ok) toast.success(done);
      else toast.error(r.error ?? 'Não foi possível concluir.');
    });

  if (info)
    return (
      <div data-slot="personal-shift-actions" {...props} className={cn('flex flex-col gap-2', className)}>
        <SwapInfo info={info} busy={busy} onUndo={() => setUndoOpen(true)} />
        <ConfirmDialog
          open={undoOpen}
          onOpenChange={setUndoOpen}
          title="Desfazer troca?"
          description={
            info.swap.receivedShiftId
              ? 'O plantão que você passou volta para a sua agenda e o que você recebeu em troca sai.'
              : 'O plantão volta para a sua agenda.'
          }
          confirmLabel="Desfazer troca"
          busy={busy}
          onConfirm={() => {
            setUndoOpen(false);
            act(() => undoPersonalSwap(info.swap.id), 'Troca desfeita');
          }}
        />
      </div>
    );

  if (shift.kind === 'extra') return <ExtraRemove shift={shift} {...props} className={className} />;
  const working = isPersonalWorking(shift);
  const dayOff = canMarkPersonalDayOff(shift, now);
  return (
    <div
      data-slot="personal-shift-actions"
      {...props}
      className={cn('flex flex-col gap-2 sm:flex-row sm:flex-wrap', className)}
    >
      {working ? (
        <Button className={BTN} disabled={busy} onClick={() => setSwapOpen(true)}>
          <Repeat aria-hidden /> Registrar troca
        </Button>
      ) : null}
      {dayOff ? (
        <Button
          variant="outline"
          className={BTN}
          disabled={busy}
          onClick={() => act(() => setPersonalDayOff(shift.id, true), 'Folga marcada')}
        >
          <CalendarOff aria-hidden /> Marcar folga
        </Button>
      ) : null}
      {shift.status === 'day_off' ? (
        <Button
          variant="outline"
          className={BTN}
          disabled={busy}
          onClick={() => act(() => setPersonalDayOff(shift.id, false), 'Folga desfeita')}
        >
          <CalendarCheck aria-hidden /> Desfazer folga
        </Button>
      ) : null}
      {working || absent ? (
        <Button variant="outline" className={BTN} disabled={busy} onClick={onMarkAbsence}>
          <Stethoscope aria-hidden /> {absent ? 'Alterar falta / atestado' : 'Marcar falta / atestado'}
        </Button>
      ) : null}
      {absent ? (
        <Button
          variant="outline"
          className={BTN}
          disabled={busy}
          onClick={() => act(() => clearAbsence(shift.id), 'Registro removido.')}
        >
          <Eraser aria-hidden /> Remover registro
        </Button>
      ) : null}
      <RegisterSwapDialog shift={shift} open={swapOpen} onOpenChange={setSwapOpen} />
    </div>
  );
}
