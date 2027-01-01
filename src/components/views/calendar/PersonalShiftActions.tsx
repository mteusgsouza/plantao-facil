'use client';

import { CalendarX2, Ellipsis } from 'lucide-react';
import { useState, type ComponentProps } from 'react';
import { toast } from 'sonner';
import { ActionButton, ActionMenu } from '@/components/common/ActionMenu';
import { ConfirmDialog } from '@/components/common/ConfirmDialog';
import { ContactAvatar } from '@/components/personal/ContactAvatar';
import { RegisterSwapDialog } from '@/components/personal/RegisterSwapDialog';
import { UndoSwapButton } from '@/components/personal/UndoSwapButton';
import { Button } from '@/components/ui/button';
import { useMockStore } from '@/lib/mock/store';
import { swapActionLabel } from '@/lib/personal/swapOutcome';
import { personalSwapOf, swapOtherSide, type PersonalSwapInfo } from '@/lib/personal/swaps';
import type { Shift } from '@/lib/types';
import { useBusy } from '@/lib/ui/useBusy';
import { cn } from '@/lib/utils';
import { usePersonalShiftItems } from './usePersonalShiftItems';

export interface PersonalShiftActionsProps extends ComponentProps<'div'> {
  shift: Shift;
  /** O plantão tem falta/atestado registrado. */
  absent: boolean;
  /** Abre o registro de falta/atestado (o mesmo dos grupos, V-06; aqui só a dona existe). */
  onMarkAbsence: () => void;
  /** `full`: todas as ações como botões (detalhe). `compact`: a mais usada e "Mais" (painel do dia, C-14). */
  variant?: 'full' | 'compact';
}

// `flex-1` só lado a lado (sm+): na coluna (mobile) o flex-basis 0 achata o botão abaixo de 44px.
const BTN = 'h-11 sm:flex-1';

function SwapInfo({ info }: { info: PersonalSwapInfo }) {
  const { state } = useMockStore();
  const withName = info.contact ? ` com ${info.contact.name}` : '';
  const otherSide = swapOtherSide(state, info);
  return (
    <section data-slot="personal-swap-info" className="flex flex-col gap-3 rounded-xl border bg-card p-4">
      <div className="flex items-center gap-3">
        {info.contact ? <ContactAvatar icon={info.contact.icon} color={info.contact.color} /> : null}
        <div className="min-w-0 flex-1 text-sm">
          <p className="font-medium">
            {info.role === 'given' ? `Você trocou este plantão${withName}` : `Plantão da troca${withName}`}
          </p>
          {otherSide ? <p className="text-muted-foreground num">{otherSide}</p> : null}
          {info.swap.note ? <p className="text-muted-foreground">“{info.swap.note}”</p> : null}
        </div>
      </div>
      <UndoSwapButton swap={info.swap} />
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

/** No painel do dia: a outra ponta da troca numa linha e "Desfazer" (o nome e a marca de troca já estão no cartão). */
function SwapLine({ info }: { info: PersonalSwapInfo }) {
  const { state } = useMockStore();
  return (
    <div data-slot="personal-swap-line" className="flex items-center gap-2 border-t pt-1 pl-0.5">
      <p className="min-w-0 flex-1 text-xs text-muted-foreground num">{swapOtherSide(state, info)}</p>
      <UndoSwapButton swap={info.swap} compact className="-mr-2 shrink-0" />
    </div>
  );
}

/**
 * Ações de um plantão da escala pessoal (P-09): a própria pessoa registra troca, folga e falta, sem
 * pedido nem aprovação, e desfaz o que registrou. Nada disso avisa ninguém (V-08).
 */
export function PersonalShiftActions({
  shift,
  absent,
  onMarkAbsence,
  variant = 'full',
  className,
  ...props
}: PersonalShiftActionsProps) {
  const { state, currentUserId } = useMockStore();
  const [swapOpen, setSwapOpen] = useState(false);
  const compact = variant === 'compact';
  const { items, busy } = usePersonalShiftItems({
    shift,
    absent,
    onMarkAbsence,
    swapLabel: compact ? swapActionLabel(state, currentUserId, shift) : undefined,
    onSwap: () => setSwapOpen(true),
  });
  const info = personalSwapOf(state, shift.id);

  if (info)
    return (
      <div data-slot="personal-shift-actions" {...props} className={cn('flex flex-col gap-2', className)}>
        {compact ? <SwapLine info={info} /> : <SwapInfo info={info} />}
      </div>
    );

  if (shift.kind === 'extra') return <ExtraRemove shift={shift} {...props} className={className} />;
  const [main, ...rest] = items;
  if (!main) return null;
  return (
    <div
      data-slot="personal-shift-actions"
      data-variant={variant}
      {...props}
      className={cn('flex gap-2', compact ? 'flex-row' : 'flex-col sm:flex-row sm:flex-wrap', className)}
    >
      <ActionButton
        action={main}
        variant={main.key === 'swap' && !compact ? 'default' : 'outline'}
        className={compact ? 'flex-1' : BTN}
        disabled={busy}
      />
      {compact && rest.length ? (
        <ActionMenu items={rest} disabled={busy}>
          <Ellipsis aria-hidden /> Mais
        </ActionMenu>
      ) : null}
      {compact ? null : rest.map((a) => <ActionButton key={a.key} action={a} className={BTN} disabled={busy} />)}
      <RegisterSwapDialog shift={shift} open={swapOpen} onOpenChange={setSwapOpen} />
    </div>
  );
}
