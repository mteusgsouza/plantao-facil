'use client';

import Link from 'next/link';
import { useParams } from 'next/navigation';
import { parseISO } from 'date-fns';
import { CalendarOff, CalendarX, Eraser, Repeat, Stethoscope } from 'lucide-react';
import { useState } from 'react';
import { toast } from 'sonner';
import { DoubleLine, useMyDoubles } from '@/components/shift/DoubleInfo';
import { EmptyState } from '@/components/common/EmptyState';
import { PageHeader } from '@/components/common/PageHeader';
import { Button, buttonVariants } from '@/components/ui/button';
import { isRemoteExtraShiftId } from '@/lib/groups/mergeExtras';
import { hasPendingLeave } from '@/lib/mock/requestSelectors';
import { groupById, shiftById, userById } from '@/lib/mock/selectors';
import { useMockStore } from '@/lib/mock/store';
import { useShiftRange } from '@/lib/mock/useShiftRange';
import { counterpartName, isContactUserId, isPersonalShift } from '@/lib/personal/contacts';
import { canManageAbsence, isMaskedAbsence } from '@/lib/schedule/absenceRules';
import { doubleFor } from '@/lib/schedule/doubles';
import { startOfShiftId } from '@/lib/schedule/generate';
import { canSeeChain } from '@/lib/schedule/transfers';
import type { MockState, Shift } from '@/lib/types';
import { cn } from '@/lib/utils';
import { AbsenceDialog } from './AbsenceDialog';
import { PersonalShiftActions } from './PersonalShiftActions';
import { ShiftHistory } from './ShiftHistory';
import { ShiftMates } from './ShiftMates';
import { ShiftSummaryCard } from './ShiftSummaryCard';
import { TransferActions } from './TransferActions';
import { ViewSkeleton } from './shared';

function ShiftNotFound() {
  return (
    <div>
      <PageHeader title="Plantão" back="/calendario" />
      <EmptyState
        icon={CalendarX}
        title="Plantão não encontrado"
        description="Ele pode ter sido removido ou o link está incorreto."
        action={
          <Link href="/calendario" className={cn(buttonVariants({ variant: 'outline' }), 'h-11')}>
            Voltar ao calendário
          </Link>
        }
      />
    </div>
  );
}

function ShiftActions({
  shiftId,
  mine,
  future,
  leavePending,
  absent,
  onMarkAbsence,
}: {
  shiftId: string;
  /** Só quem está com o plantão pede troca e folga; o gerente só marca/corrige falta e atestado. */
  mine: boolean;
  future: boolean;
  leavePending: boolean;
  /** O plantão já tem falta/atestado: o botão corrige e aparece "Remover registro". */
  absent: boolean;
  onMarkAbsence: () => void;
}) {
  const { clearAbsence } = useMockStore();
  const remove = async () => {
    const r = await clearAbsence(shiftId);
    if (r.ok) toast.success('Registro removido.');
    else toast.error(r.error);
  };
  return (
    <div className="flex flex-col gap-2 sm:flex-row sm:flex-wrap">
      {mine && future && !absent ? (
        <Link href={`/trocas/nova?shift=${shiftId}`} className={cn(buttonVariants(), 'h-11 sm:flex-1')}>
          <Repeat aria-hidden /> Pedir troca
        </Link>
      ) : null}
      {mine && future && !leavePending && !absent ? (
        <Link
          href={`/pedidos/folga/nova?shift=${shiftId}`}
          className={cn(buttonVariants({ variant: 'outline' }), 'h-11 sm:flex-1')}
        >
          <CalendarOff aria-hidden /> Pedir folga
        </Link>
      ) : null}
      <Button variant="outline" className="h-11 sm:flex-1" onClick={onMarkAbsence}>
        <Stethoscope aria-hidden /> {absent ? 'Alterar falta / atestado' : 'Marcar falta / atestado'}
      </Button>
      {absent ? (
        <Button variant="outline" className="h-11 sm:flex-1" onClick={() => void remove()}>
          <Eraser aria-hidden /> Remover registro
        </Button>
      ) : null}
    </div>
  );
}

/** Falta/atestado: a pessoa que está com o plantão e os gerentes do grupo marcam, corrigem e leem o registro (V-06). */
function absenceAccess(state: MockState, shift: Shift, viewerId: string) {
  const absent = shift.status === 'absent' || shift.status === 'medical_leave';
  const canAct =
    !isRemoteExtraShiftId(shift.id) &&
    canManageAbsence(state, shift, viewerId) &&
    (absent || shift.status === 'scheduled' || shift.status === 'swapped');
  return { absent, canAct, absence: canAct ? state.absences.find((a) => a.shiftId === shift.id) : undefined };
}

interface TeamShiftPartsProps {
  shift: Shift;
  mine: boolean;
  canAct: boolean;
  absent: boolean;
  future: boolean;
  leavePending: boolean;
  onMarkAbsence: () => void;
}

/** Plantão de grupo de equipe: colegas do turno, trocas e as ações de troca, folga e falta. */
function TeamShiftParts({ shift, mine, canAct, ...actions }: TeamShiftPartsProps) {
  return (
    <>
      <ShiftMates shift={shift} />
      <TransferActions shift={shift} />
      {canAct ? <ShiftActions shiftId={shift.id} mine={mine} {...actions} /> : null}
      {!mine ? (
        <p className="text-center text-xs text-muted-foreground">
          Você está vendo o plantão de outra pessoa (somente leitura).
        </p>
      ) : null}
    </>
  );
}

export function ShiftDetail({ className, ...props }: React.ComponentProps<'div'>) {
  const params = useParams<{ id: string }>();
  const id = decodeURIComponent(String(params?.id ?? ''));
  const { hydrated, state, now, currentUserId } = useMockStore();
  const [absenceOpen, setAbsenceOpen] = useState(false);
  const doubles = useMyDoubles();
  // Link de um plantão distante, ou a página recarregada: a data vem no id.
  const day = startOfShiftId(id) ?? now;
  const status = useShiftRange(day, day);

  if (!hydrated) return <ViewSkeleton />;
  const shift = shiftById(state, id);
  if (!shift) return status === 'loading' ? <ViewSkeleton /> : <ShiftNotFound />;

  const mine = shift.assignedUserId === currentUserId;
  const future = parseISO(shift.startsAt) > now;
  const { absent, canAct, absence } = absenceAccess(state, shift, currentUserId);
  const dbl = mine ? doubleFor(shift.id, doubles) : undefined;
  const leavePending = hasPendingLeave(state, shift.id);
  const personal = isPersonalShift(state, shift);

  return (
    <div data-slot="shift-detail" {...props} className={className}>
      <PageHeader title="Detalhe do plantão" back="/calendario" />
      <div className="mx-auto flex max-w-2xl flex-col gap-4">
        <ShiftSummaryCard
          shift={shift}
          group={groupById(state, shift.groupId)}
          assignee={userById(state, shift.assignedUserId)}
          mine={mine}
          doubleHours={dbl?.hours}
          leavePending={leavePending}
          maskedAbsence={isMaskedAbsence(state, shift, currentUserId)}
          assigneeName={
            isContactUserId(shift.assignedUserId) ? counterpartName(state, shift.assignedUserId) : undefined
          }
        />

        {dbl ? <DoubleLine shift={shift} doubles={doubles} /> : null}

        <ShiftHistory
          shift={shift}
          users={state.users}
          currentUserId={currentUserId}
          chainVisible={!personal && canSeeChain(state, shift, currentUserId)}
          absence={absence}
        />

        {personal ? (
          <PersonalShiftActions shift={shift} absent={absent} onMarkAbsence={() => setAbsenceOpen(true)} />
        ) : (
          <TeamShiftParts
            shift={shift}
            mine={mine}
            canAct={canAct}
            absent={absent}
            future={future}
            leavePending={leavePending}
            onMarkAbsence={() => setAbsenceOpen(true)}
          />
        )}
      </div>
      {canAct ? (
        <AbsenceDialog shiftId={shift.id} current={absence} open={absenceOpen} onOpenChange={setAbsenceOpen} />
      ) : null}
    </div>
  );
}
