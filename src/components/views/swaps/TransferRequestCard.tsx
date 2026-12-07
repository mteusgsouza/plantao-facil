'use client';

import { useState, type ComponentProps } from 'react';
import { PersonalConflictNotice } from '@/components/common/PersonalConflictNotice';
import { SwapStatusBadge } from '@/components/common/StatusBadge';
import { UserAvatar } from '@/components/common/UserAvatar';
import { ShiftLine } from '@/components/shift/ShiftLine';
import { TransferTimeline } from '@/components/shift/TransferTimeline';
import { Button } from '@/components/ui/button';
import { firstName, formatDateTime } from '@/lib/format';
import { shiftById, userById } from '@/lib/mock/selectors';
import { useMockStore } from '@/lib/mock/store';
import { historyOf, noticeLabel, swapKind } from '@/lib/schedule/transfers';
import type { MockState, PersonalEvent, Shift, SwapRequest } from '@/lib/types';
import { SWAP_KIND_LABEL } from '@/lib/ui/transferLabels';
import { cn } from '@/lib/utils';
import { OfferedDates } from './OfferedDates';
import { transferPersonalConflicts } from './swap-conflicts';
import { useTransferResponses } from './useTransferResponses';

export interface TransferRequestCardProps extends Omit<ComponentProps<'li'>, 'children'> {
  /** Pedido de desfazer troca (`undo`) ou de devolução (`return`). */
  swap: SwapRequest;
  /** `received`: eu preciso aceitar; `sent`: eu pedi e aguardo. */
  side: 'received' | 'sent';
}

const first = (state: MockState, id: string) => firstName(userById(state, id)?.name ?? 'a pessoa');

/** Plantões afetados: no desfazer, os dois que voltam (e para quem); na devolução, o plantão pedido. */
function AffectedShifts({ swap, side }: Pick<TransferRequestCardProps, 'swap' | 'side'>) {
  const { state } = useMockStore();
  const rs = shiftById(state, swap.requesterShiftId);
  if (!rs) return null;
  if (swapKind(swap) === 'return') {
    const holder = side === 'received' ? 'com você agora' : `com ${first(state, swap.targetId)} agora`;
    return <ShiftLine shift={rs} label={holder} />;
  }
  const shifts = [rs, ...swap.offeredShiftIds.flatMap((id) => shiftById(state, id) ?? [])];
  const backTo = (s: Shift) => `volta para ${first(state, historyOf(s).at(-1)?.fromUserId ?? s.originalUserId)}`;
  return (
    <>
      {shifts.map((s) => (
        <ShiftLine key={s.id} shift={s} label={backTo(s)} />
      ))}
    </>
  );
}

function Notice({ shift, now }: { shift: Shift; now: Date }) {
  const label = noticeLabel(shift.startsAt, now);
  return (
    <p data-slot="transfer-notice" className="text-sm font-medium">
      {label.charAt(0).toUpperCase() + label.slice(1)} para o plantão.
    </p>
  );
}

/** Contrapartida da devolução: o destinatário escolhe uma data oferecida (ou vê "sem contrapartida"). */
function ReturnOffer({
  offered,
  needsChoice,
  who,
  value,
  onChange,
}: {
  offered: Shift[];
  needsChoice: boolean;
  who: string;
  value: string;
  onChange: (id: string) => void;
}) {
  if (needsChoice)
    return (
      <OfferedDates
        heading={`${who} oferece uma destas datas dela(e) a você em troca:`}
        shifts={offered}
        value={value}
        onChange={onChange}
      />
    );
  return (
    <p className="text-sm text-muted-foreground">
      {offered.length ? `Oferece ${offered.length} data(s) em troca.` : 'Sem contrapartida.'}
    </p>
  );
}

/** Pedido de desfazer troca / devolução na aba Trocas: antecedência, mensagem, cadeia e (enviado) simulação do aceite. */
export function TransferRequestCard({ swap, side, className, ...props }: TransferRequestCardProps) {
  const { state, now } = useMockStore();
  const { busy, accept, reject, cancel } = useTransferResponses(swap);
  const [choice, setChoice] = useState('');
  const kind = swapKind(swap);
  const received = side === 'received';
  const other = userById(state, received ? swap.requesterId : swap.targetId);
  const rs = shiftById(state, swap.requesterShiftId);
  const offered = kind === 'return' ? swap.offeredShiftIds.flatMap((id) => shiftById(state, id) ?? []) : [];
  const needsChoice = received && offered.length > 0;
  if (!rs) return null;

  return (
    <li
      data-slot="transfer-request-card"
      data-kind={kind}
      data-side={side}
      {...props}
      className={cn('rounded-xl border bg-card p-3', className)}
    >
      <div className="flex items-center gap-3">
        <UserAvatar user={other} />
        <div className="min-w-0 flex-1">
          <div className="truncate font-medium">{other?.name}</div>
          <div className="text-xs text-muted-foreground">
            {SWAP_KIND_LABEL[kind]}
            {received ? '' : ` · enviado ${formatDateTime(swap.createdAt)}`}
          </div>
        </div>
        <SwapStatusBadge status={swap.status} />
      </div>
      <div className="mt-3 space-y-2">
        <Notice shift={rs} now={now} />
        <AffectedShifts swap={swap} side={side} />
        {swap.message ? (
          <p className="rounded-lg bg-muted/60 px-3 py-2 text-sm italic">&ldquo;{swap.message}&rdquo;</p>
        ) : null}
        {received ? <ChainBox shift={rs} users={state.users} viewerId={swap.targetId} /> : null}
        {kind === 'return' ? (
          <ReturnOffer
            offered={offered}
            needsChoice={needsChoice}
            who={first(state, swap.requesterId)}
            value={choice}
            onChange={setChoice}
          />
        ) : null}
      </div>
      {received ? (
        <ReceivedActions
          events={transferPersonalConflicts(state, swap, choice || undefined)}
          acceptDisabled={needsChoice && !choice}
          busy={busy}
          onAccept={() => accept(choice || undefined)}
          onReject={() => reject('Pedido recusado')}
        />
      ) : (
        <SentActions busy={busy} onCancel={cancel} />
      )}
      {needsChoice && !choice ? (
        <p className="mt-1.5 text-xs text-muted-foreground">Escolha uma data para aceitar.</p>
      ) : null}
    </li>
  );
}

/** Recebido: aviso de compromisso pessoal (se houver) + Aceitar/Recusar. */
function ReceivedActions({
  events,
  acceptDisabled,
  busy,
  onAccept,
  onReject,
}: {
  events: PersonalEvent[];
  acceptDisabled: boolean;
  busy: boolean;
  onAccept: () => void;
  onReject: () => void;
}) {
  return (
    <>
      <PersonalConflictNotice events={events} className="mt-3" />
      <div className="mt-3 flex gap-2">
        <Button className="h-11 flex-1" disabled={acceptDisabled || busy} onClick={onAccept}>
          Aceitar
        </Button>
        <Button variant="outline" className="h-11 flex-1" disabled={busy} onClick={onReject}>
          Recusar
        </Button>
      </div>
    </>
  );
}

function ChainBox({ shift, users, viewerId }: { shift: Shift; users: MockState['users']; viewerId: string }) {
  return (
    <div data-slot="transfer-chain" className="rounded-lg border bg-background p-2.5">
      <p className="mb-2 text-xs font-medium text-muted-foreground">Cadeia do plantão</p>
      <TransferTimeline shift={shift} users={users} currentUserId={viewerId} />
    </div>
  );
}

/** Enviado: só cancelar (a resposta é da outra pessoa). */
function SentActions({ busy, onCancel }: { busy: boolean; onCancel: () => void }) {
  return (
    <div className="mt-3">
      <Button variant="outline" className="h-11 w-full" disabled={busy} onClick={onCancel}>
        Cancelar pedido
      </Button>
    </div>
  );
}
