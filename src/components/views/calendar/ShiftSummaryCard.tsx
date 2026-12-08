'use client';

import { parseISO } from 'date-fns';
import { Clock, Users } from 'lucide-react';
import { DoubleBadge } from '@/components/shift/DoubleInfo';
import { ShiftStatusBadge, StatusBadge } from '@/components/common/StatusBadge';
import { UserAvatar } from '@/components/common/UserAvatar';
import { formatDayLong } from '@/lib/format';
import { shiftTimeLabel, shiftTurnLabel } from '@/lib/schedule/shiftTurn';
import { TurnIcon } from '@/components/shift/TurnIcon';
import type { Group, Shift, User } from '@/lib/types';
import { PERIOD_TONE, TONES } from '@/lib/ui/colors';
import { cn } from '@/lib/utils';

export interface ShiftSummaryCardProps extends React.ComponentProps<'div'> {
  shift: Shift;
  group?: Group;
  assignee?: User;
  mine: boolean;
  doubleHours?: number;
  /** Há um pedido de folga pendente para este plantão. */
  leavePending?: boolean;
  /** Falta/atestado visto por quem não pode saber o tipo (V-06): mostra só "Ausente". */
  maskedAbsence?: boolean;
  /** Quem está com o plantão quando não é uma pessoa do app (contato de uma troca pessoal, P-09). */
  assigneeName?: string;
}

/** Cartão colorido do topo do detalhe: dia, período, duração, grupo e escalado. */
export function ShiftSummaryCard({
  shift,
  group,
  assignee,
  mine,
  doubleHours,
  leavePending,
  maskedAbsence,
  assigneeName,
  className,
  ...props
}: ShiftSummaryCardProps) {
  const hours = (parseISO(shift.endsAt).getTime() - parseISO(shift.startsAt).getTime()) / 3_600_000;
  return (
    <div
      data-slot="shift-summary-card"
      {...props}
      className={cn(
        'rounded-2xl border p-4',
        TONES[shift.status === 'day_off' ? 'off' : PERIOD_TONE[shift.period]].soft,
        className,
      )}
    >
      <div className="flex items-start gap-3">
        <TurnIcon shift={shift} className="size-10 shrink-0" aria-hidden />
        <div className="min-w-0 flex-1">
          <p className="font-display text-xl leading-tight font-bold capitalize">{formatDayLong(shift.startsAt)}</p>
          <p className="mt-0.5 text-sm">
            {shiftTurnLabel(shift)} · <span className="num">{shiftTimeLabel(shift)}</span>
          </p>
        </div>
        <div className="flex flex-col items-end gap-1">
          <ShiftStatusBadge status={shift.status} kind={shift.kind} masked={maskedAbsence} />
          {leavePending ? <StatusBadge tone="warn">Folga pendente</StatusBadge> : null}
        </div>
      </div>
      <dl className="mt-3 flex flex-wrap gap-x-6 gap-y-1 text-sm">
        <div className="flex items-center gap-1.5">
          <Clock className="size-4" aria-hidden />
          <dt className="sr-only">Duração</dt>
          <dd className="num">{hours} horas</dd>
        </div>
        {doubleHours !== undefined ? (
          <div>
            <dt className="sr-only">Plantões emendados</dt>
            <dd>
              <DoubleBadge hours={doubleHours} />
            </dd>
          </div>
        ) : null}
        {group ? (
          <div className="flex items-center gap-1.5">
            <Users className="size-4" aria-hidden />
            <dt className="sr-only">Grupo</dt>
            <dd>{group.name}</dd>
          </div>
        ) : null}
      </dl>
      <div className="mt-3 flex items-center gap-2 border-t border-current/20 pt-3 text-sm">
        <UserAvatar user={assignee} size="sm" />
        <span>
          Escalado: <strong>{mine ? 'Você' : (assigneeName ?? assignee?.name ?? '—')}</strong>
        </span>
      </div>
    </div>
  );
}
