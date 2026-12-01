'use client';

import Link from 'next/link';
import { useParams } from 'next/navigation';
import { format, parseISO } from 'date-fns';
import { CalendarOff, CalendarX, Repeat, Stethoscope } from 'lucide-react';
import { useState } from 'react';
import { DoubleLine, useMyDoubles } from '@/components/shift/DoubleInfo';
import { EmptyState } from '@/components/common/EmptyState';
import { PageHeader } from '@/components/common/PageHeader';
import { Button, buttonVariants } from '@/components/ui/button';
import { hasPendingLeave } from '@/lib/mock/requestSelectors';
import { groupById, shiftById, swapById, userById } from '@/lib/mock/selectors';
import { useMockStore } from '@/lib/mock/store';
import { doubleFor } from '@/lib/schedule/doubles';
import type { MockState } from '@/lib/types';
import { cn } from '@/lib/utils';
import { AbsenceDialog } from './AbsenceDialog';
import { ShiftHistory } from './ShiftHistory';
import { ShiftMates } from './ShiftMates';
import { ShiftSummaryCard } from './ShiftSummaryCard';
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

function swapDate(state: MockState, swapRequestId?: string) {
  const swap = swapRequestId ? swapById(state, swapRequestId) : undefined;
  return swap?.respondedAt ? format(parseISO(swap.respondedAt), 'dd/MM') : undefined;
}

function ShiftActions({
  shiftId,
  future,
  leavePending,
  onMarkAbsence,
}: {
  shiftId: string;
  future: boolean;
  leavePending: boolean;
  onMarkAbsence: () => void;
}) {
  return (
    <div className="flex flex-col gap-2 sm:flex-row sm:flex-wrap">
      {future ? (
        <Link href={`/trocas/nova?shift=${shiftId}`} className={cn(buttonVariants(), 'h-11 flex-1')}>
          <Repeat aria-hidden /> Pedir troca
        </Link>
      ) : null}
      {future && !leavePending ? (
        <Link
          href={`/pedidos/folga/nova?shift=${shiftId}`}
          className={cn(buttonVariants({ variant: 'outline' }), 'h-11 flex-1')}
        >
          <CalendarOff aria-hidden /> Pedir folga
        </Link>
      ) : null}
      <Button variant="outline" className="h-11 flex-1" onClick={onMarkAbsence}>
        <Stethoscope aria-hidden /> Marcar falta / atestado
      </Button>
    </div>
  );
}

export function ShiftDetail({ className, ...props }: React.ComponentProps<'div'>) {
  const params = useParams<{ id: string }>();
  const id = decodeURIComponent(String(params?.id ?? ''));
  const { hydrated, state, now, currentUserId } = useMockStore();
  const [absenceOpen, setAbsenceOpen] = useState(false);
  const doubles = useMyDoubles();

  if (!hydrated) return <ViewSkeleton />;
  const shift = shiftById(state, id);
  if (!shift) return <ShiftNotFound />;

  const original = shift.originalUserId !== shift.assignedUserId ? userById(state, shift.originalUserId) : undefined;
  const mine = shift.assignedUserId === currentUserId;
  const future = parseISO(shift.startsAt) > now;
  const canAct = mine && (shift.status === 'scheduled' || shift.status === 'swapped');
  const swappedOn = swapDate(state, shift.swapRequestId);
  const dbl = mine ? doubleFor(shift.id, doubles) : undefined;
  const leavePending = hasPendingLeave(state, shift.id);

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
        />

        {dbl ? <DoubleLine shift={shift} doubles={doubles} /> : null}

        <ShiftHistory
          shift={shift}
          original={original}
          currentUserId={currentUserId}
          swappedOn={swappedOn}
          absence={state.absences.find((a) => a.shiftId === shift.id)}
        />

        <ShiftMates shift={shift} />

        {canAct ? (
          <ShiftActions
            shiftId={shift.id}
            future={future}
            leavePending={leavePending}
            onMarkAbsence={() => setAbsenceOpen(true)}
          />
        ) : null}
        {!mine ? (
          <p className="text-center text-xs text-muted-foreground">
            Você está vendo o plantão de outra pessoa (somente leitura).
          </p>
        ) : null}
      </div>
      {canAct ? <AbsenceDialog shiftId={shift.id} open={absenceOpen} onOpenChange={setAbsenceOpen} /> : null}
    </div>
  );
}
