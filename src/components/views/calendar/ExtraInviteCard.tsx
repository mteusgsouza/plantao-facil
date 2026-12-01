'use client';

import { AlertTriangle, Plus } from 'lucide-react';
import { useState } from 'react';
import { toast } from 'sonner';
import { doubleSpan } from '@/components/shift/DoubleInfo';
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
import { groupById } from '@/lib/mock/selectors';
import { useMockStore } from '@/lib/mock/store';
import { isAvailable } from '@/lib/schedule/availability';
import { doubleHoursLabel, previewDouble } from '@/lib/schedule/doubles';
import type { ExtraRequest } from '@/lib/types';
import { TONES } from '@/lib/ui/colors';
import { cn } from '@/lib/utils';

export interface ExtraInviteCardProps extends React.ComponentProps<'div'> {
  ex: ExtraRequest;
  left: number;
}

/** Disponibilidade do usuário atual para o extra + dobra que ele geraria (se houver). */
function useExtraCheck(ex: ExtraRequest) {
  const { state, currentUserId } = useMockStore();
  const g = groupById(state, ex.groupId);
  const av = isAvailable({ userId: currentUserId, startsAt: ex.startsAt, endsAt: ex.endsAt }, state, {
    minRestHours: g?.minRestHours ?? 11,
  });
  const dbl =
    av.ok && av.warnings?.includes('double')
      ? previewDouble(state.shifts, {
          groupId: ex.groupId,
          assignedUserId: currentUserId,
          startsAt: ex.startsAt,
          endsAt: ex.endsAt,
          period: ex.period,
        })
      : undefined;
  return { group: g, ok: av.ok, dbl };
}

type Dbl = NonNullable<ReturnType<typeof useExtraCheck>['dbl']>;

function DoubleConfirmDialog({
  ex,
  dbl,
  groupName,
  open,
  onClose,
  onConfirm,
}: {
  ex: ExtraRequest;
  dbl: Dbl;
  groupName?: string;
  open: boolean;
  onClose: () => void;
  onConfirm: () => void;
}) {
  return (
    <Dialog open={open} onOpenChange={(o) => !o && onClose()}>
      <DialogContent>
        <DialogHeader>
          <DialogTitle>Confirmar dobra de {doubleHoursLabel(dbl.hours)}?</DialogTitle>
          <DialogDescription>
            Você ficará {doubleHoursLabel(dbl.hours)} seguidas em plantão:{' '}
            <span className="font-medium num">{doubleSpan(dbl)}</span> ({groupName}, extra{' '}
            {ex.period === 'day' ? 'diurno' : 'noturno'} emendado ao seu plantão).
          </DialogDescription>
        </DialogHeader>
        <p className="tone-warn rounded-lg border px-3 py-2 text-sm">
          Planeje o descanso antes e depois: dobras longas exigem sono e alimentação adequados.
        </p>
        <DialogFooter>
          <Button variant="outline" className="h-11" onClick={onClose}>
            Voltar
          </Button>
          <Button className="h-11" onClick={onConfirm}>
            Aceitar dobra
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}

export function ExtraInviteCard({ ex, left, className, ...props }: ExtraInviteCardProps) {
  const { currentUserId, respondExtra } = useMockStore();
  const [confirmOpen, setConfirmOpen] = useState(false);
  const { group: g, ok, dbl } = useExtraCheck(ex);

  const accept = () => {
    const res = respondExtra(ex.id, currentUserId, 'accepted');
    if (res.ok) toast.success('Extra aceito. Ele já está no seu calendário.');
    else toast.error(res.error ?? 'Não foi possível aceitar este extra.');
  };

  return (
    <div
      data-slot="extra-invite"
      {...props}
      className={cn('rounded-xl border p-3 text-sm', TONES.extra.soft, className)}
    >
      <p className="flex items-center gap-1.5 font-semibold">
        <Plus className="size-4" aria-hidden /> Convite de plantão extra
      </p>
      <p className="mt-1">
        {g?.name} · <span className="num">{formatShiftWhen(ex.startsAt, ex.endsAt)}</span> · {left} de {ex.slots}{' '}
        {ex.slots === 1 ? 'vaga restante' : 'vagas restantes'}
      </p>
      {ex.note ? <p className="mt-1 opacity-90">“{ex.note}”</p> : null}
      {!ok ? <p className="mt-1 font-medium">Você tem conflito nesse horário.</p> : null}
      {dbl ? (
        <p className="tone-warn mt-2 flex items-start gap-1.5 rounded-lg border px-2.5 py-2 font-medium">
          <AlertTriangle className="mt-0.5 size-4 shrink-0" aria-hidden />
          <span>
            Aceitar gera uma dobra de {doubleHoursLabel(dbl.hours)} (<span className="num">{doubleSpan(dbl)}</span>)
          </span>
        </p>
      ) : null}
      <div className="mt-2 flex gap-2">
        <Button className="h-11 flex-1" disabled={!ok} onClick={() => (dbl ? setConfirmOpen(true) : accept())}>
          Aceitar
        </Button>
        <Button
          variant="outline"
          className="h-11 flex-1"
          onClick={() => {
            respondExtra(ex.id, currentUserId, 'declined');
            toast('Convite recusado.');
          }}
        >
          Recusar
        </Button>
      </div>
      {dbl ? (
        <DoubleConfirmDialog
          ex={ex}
          dbl={dbl}
          groupName={g?.name}
          open={confirmOpen}
          onClose={() => setConfirmOpen(false)}
          onConfirm={() => {
            setConfirmOpen(false);
            accept();
          }}
        />
      ) : null}
    </div>
  );
}
