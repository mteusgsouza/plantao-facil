'use client';

import { AlertTriangle } from 'lucide-react';
import { toast } from 'sonner';
import { PersonalConflictNotice } from '@/components/common/PersonalConflictNotice';
import { Button } from '@/components/ui/button';
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from '@/components/ui/dialog';
import { doubleWarning, previewDouble } from '@/lib/schedule/doubles';
import { firstName, formatRange } from '@/lib/format';
import { userById } from '@/lib/mock/selectors';
import { useBusy } from '@/lib/ui/useBusy';
import { useMockStore } from '@/lib/mock/store';
import type { Shift, SwapRequest } from '@/lib/types';
import { cn } from '@/lib/utils';
import { swapConflicts, swapPersonalConflicts } from './swap-conflicts';
import { shiftDayPeriod } from './swap-utils';

export interface AcceptSwapDialogProps {
  swap: SwapRequest;
  /** Plantão de quem pediu (o que eu passo a cobrir). */
  requesterShift: Shift;
  /** Data escolhida entre as oferecidas, se houver. */
  chosen?: Shift;
  open: boolean;
  onOpenChange: (open: boolean) => void;
  className?: string;
}

export function AcceptSwapDialog({
  swap,
  requesterShift: rs,
  chosen,
  open,
  onOpenChange,
  className,
}: AcceptSwapDialogProps) {
  const { state, acceptSwap } = useMockStore();
  const { busy, run } = useBusy();
  const name = firstName(userById(state, swap.requesterId)?.name ?? 'A pessoa');
  const issues = open ? swapConflicts(state, swap, chosen) : [];
  const personal = open ? swapPersonalConflicts(state, swap, chosen) : [];
  // emenda para o usuário atual: assume o plantão dela e (se houver) cede o escolhido
  const dbl = open
    ? previewDouble(
        state.shifts.filter((s) => s.id !== chosen?.id),
        {
          groupId: rs.groupId,
          assignedUserId: swap.targetId,
          startsAt: rs.startsAt,
          endsAt: rs.endsAt,
          period: rs.period,
        },
      )
    : undefined;

  const confirm = () =>
    run(async () => {
      const r = await acceptSwap(swap.id, chosen?.id);
      if (!r.ok) {
        toast.error(r.error ?? 'Não foi possível aceitar a troca.');
        return;
      }
      onOpenChange(false);
      toast.success('Troca aceita');
    });

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent data-slot="accept-swap-dialog" className={cn(className)}>
        <DialogHeader>
          <DialogTitle>Confirmar troca</DialogTitle>
          <DialogDescription>
            Você passa a trabalhar {shiftDayPeriod(rs)} ({formatRange(rs.startsAt, rs.endsAt)})
            {chosen ? `; ${name} trabalha no seu ${shiftDayPeriod(chosen)}.` : ', sem contrapartida.'}
          </DialogDescription>
        </DialogHeader>
        {issues.length ? (
          <div className="flex gap-2 rounded-lg border border-warn-border bg-warn-soft p-3 text-sm text-warn-fg">
            <AlertTriangle className="mt-0.5 size-4 shrink-0" aria-hidden />
            <div>
              <p className="font-medium">Possível conflito</p>
              <ul className="list-disc pl-4">
                {issues.map((i) => (
                  <li key={i}>{i}</li>
                ))}
              </ul>
            </div>
          </div>
        ) : null}
        <PersonalConflictNotice events={personal} className="text-sm" />
        {dbl ? (
          <div className="tone-warn flex gap-2 rounded-lg border p-3 text-sm">
            <AlertTriangle className="mt-0.5 size-4 shrink-0" aria-hidden />
            <p>
              <span className="font-medium">Com esta troca, você emenda com {doubleWarning(dbl).outro}</span>:{' '}
              <span className="num">{doubleWarning(dbl).seguidas}</span>. Planeje o descanso.
            </p>
          </div>
        ) : null}
        <DialogFooter>
          <Button variant="outline" className="h-11" onClick={() => onOpenChange(false)}>
            Voltar
          </Button>
          <Button className="h-11" disabled={busy} onClick={confirm}>
            {issues.length || personal.length ? 'Aceitar mesmo assim' : 'Confirmar'}
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}
