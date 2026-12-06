'use client';

import { AlertTriangle, Plus } from 'lucide-react';
import { useState } from 'react';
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
import { formatShiftWhen } from '@/lib/format';
import { groupById } from '@/lib/mock/selectors';
import { useMockStore } from '@/lib/mock/store';
import { isAvailable } from '@/lib/schedule/availability';
import { doubleHoursLabel, doubleWarning, previewDouble } from '@/lib/schedule/doubles';
import type { ExtraRequest } from '@/lib/types';
import { TONES } from '@/lib/ui/colors';
import { COMPACT_ACTION, PendingActionRow } from './PendingActionRow';

export interface ExtraInviteRowProps extends Omit<React.ComponentProps<'li'>, 'title'> {
  ex: ExtraRequest;
  left: number;
}

/** Disponibilidade do usuário atual para o extra + emenda que ele geraria (se houver). */
function useExtraCheck(ex: ExtraRequest) {
  const { state, currentUserId } = useMockStore();
  const g = groupById(state, ex.groupId);
  const av = isAvailable({ userId: currentUserId, startsAt: ex.startsAt, endsAt: ex.endsAt }, state, {
    minRestHours: g?.minRestHours ?? 11,
    includePersonal: true,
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
  return { group: g, ok: av.ok, dbl, personal: av.personalConflicts };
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
          <DialogTitle>Ficar {doubleHoursLabel(dbl.hours)} seguidas de plantão?</DialogTitle>
          <DialogDescription>
            Com este extra {ex.period === 'day' ? 'diurno' : 'noturno'} ({groupName}), você emenda com{' '}
            {doubleWarning(dbl).outro}, sem intervalo:{' '}
            <span className="font-medium num">{doubleWarning(dbl).seguidas}</span>.
          </DialogDescription>
        </DialogHeader>
        <p className="tone-warn rounded-lg border px-3 py-2 text-sm">
          Planeje o descanso antes e depois: plantões longos exigem sono e alimentação adequados.
        </p>
        <DialogFooter>
          <Button variant="outline" className="h-11" onClick={onClose}>
            Voltar
          </Button>
          <Button className="h-11" onClick={onConfirm}>
            Aceitar as {doubleHoursLabel(dbl.hours)}
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}

export function ExtraInviteRow({ ex, left, ...props }: ExtraInviteRowProps) {
  const { currentUserId, respondExtra } = useMockStore();
  const [confirmOpen, setConfirmOpen] = useState(false);
  const { group: g, ok, dbl, personal } = useExtraCheck(ex);

  const accept = async () => {
    const res = await respondExtra(ex.id, currentUserId, 'accepted');
    if (res.ok) toast.success('Extra aceito. Ele já está no seu calendário.');
    else toast.error(res.error ?? 'Não foi possível aceitar este extra.');
  };
  const decline = async () => {
    const res = await respondExtra(ex.id, currentUserId, 'declined');
    if (res.ok) toast('Convite recusado.');
    else toast.error(res.error ?? 'Não foi possível recusar este convite.');
  };

  return (
    <PendingActionRow
      data-kind="extra"
      tone={TONES.extra.soft}
      icon={<Plus className="size-5" />}
      eyebrow={`Plantão extra · ${left} ${left === 1 ? 'vaga' : 'vagas'}`}
      eyebrowClassName={TONES.extra.text}
      title={<span className="num">{formatShiftWhen(ex.startsAt, ex.endsAt)}</span>}
      subtitle={[g?.name, ex.note ? `“${ex.note}”` : null].filter(Boolean).join(' · ')}
      actions={
        <>
          <Button variant="outline" className={COMPACT_ACTION} onClick={() => void decline()}>
            Recusar
          </Button>
          <Button
            className={COMPACT_ACTION}
            disabled={!ok}
            onClick={() => (dbl ? setConfirmOpen(true) : void accept())}
          >
            Aceitar
          </Button>
        </>
      }
      {...props}
    >
      {!ok ? <p className="mt-1 font-medium text-destructive">Você tem conflito nesse horário.</p> : null}
      <PersonalConflictNotice events={personal} className="mt-2" />
      {dbl ? (
        <p className="tone-warn mt-2 flex items-start gap-1.5 rounded-lg border px-2.5 py-1.5 text-xs font-medium">
          <AlertTriangle className="mt-px size-3.5 shrink-0" aria-hidden />
          <span>
            Você vai emendar com {doubleWarning(dbl).outro}: <span className="num">{doubleWarning(dbl).seguidas}</span>.
          </span>
        </p>
      ) : null}
      {dbl ? (
        <DoubleConfirmDialog
          ex={ex}
          dbl={dbl}
          groupName={g?.name}
          open={confirmOpen}
          onClose={() => setConfirmOpen(false)}
          onConfirm={() => {
            setConfirmOpen(false);
            void accept();
          }}
        />
      ) : null}
    </PendingActionRow>
  );
}
