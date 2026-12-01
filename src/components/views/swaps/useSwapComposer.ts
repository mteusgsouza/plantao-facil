'use client';

import { useRouter } from 'next/navigation';
import { addDays, format, startOfWeek } from 'date-fns';
import { useMemo, useState } from 'react';
import { toast } from 'sonner';
import { firstName, shiftWhen } from '@/lib/format';
import { hasPendingLeave } from '@/lib/mock/requestSelectors';
import { freeMembersFor, groupById, shiftById, shiftsForUser, swapCandidates, userById } from '@/lib/mock/selectors';
import { useMockStore } from '@/lib/mock/store';
import type { Shift } from '@/lib/types';

/** Plantões futuros do usuário que ainda podem ser passados (sem pedido pendente). */
function useTradableShifts() {
  const { state, now, currentUserId } = useMockStore();
  return useMemo(() => {
    const pendingIds = new Set(state.swaps.filter((s) => s.status === 'pending').map((s) => s.requesterShiftId));
    return shiftsForUser(state, currentUserId, { from: now, to: addDays(now, 120) }).filter(
      (s) =>
        (s.status === 'scheduled' || s.status === 'swapped') &&
        !pendingIds.has(s.id) &&
        !hasPendingLeave(state, s.id) &&
        new Date(s.startsAt) > now,
    );
  }, [state, currentUserId, now]);
}

/** Agrupa as datas candidatas por semana (segunda-feira). */
function groupByWeek(candidates: Shift[]): [string, Shift[]][] {
  const map = new Map<string, Shift[]>();
  for (const c of candidates) {
    const key = format(startOfWeek(new Date(c.startsAt), { weekStartsOn: 1 }), 'yyyy-MM-dd');
    map.set(key, [...(map.get(key) ?? []), c]);
  }
  return [...map.entries()];
}

function buildSummary(
  shift: Shift,
  targetName: string,
  counts: { offered: number; total: number; noCounter: boolean },
) {
  const { offered, total, noCounter } = counts;
  const tail =
    noCounter || offered === 0
      ? 'sem contrapartida.'
      : `e se oferece para cobrir ${offered} de ${total} ${total === 1 ? 'data dela' : 'datas dela'}.`;
  return `Você pede que ${firstName(targetName)} cubra seu plantão de ${shiftWhen(shift)} ${tail}`;
}

/** Estado e derivações do fluxo "Pedir troca" (3 passos). */
export function useSwapComposer(shiftParam: string | null) {
  const { state, now, currentUserId, hydrated, requestSwap } = useMockStore();
  const router = useRouter();

  const [pickedShiftId, setPickedShiftId] = useState<string | null>(null);
  const [cleared, setCleared] = useState(false);
  const [targetId, setTargetId] = useState<string | null>(null);
  const [offered, setOffered] = useState<string[]>([]);
  const [noCounter, setNoCounter] = useState(false);
  const [message, setMessage] = useState('');
  const [query, setQuery] = useState('');

  const myShifts = useTradableShifts();
  const candidateParam = shiftParam ? shiftById(state, shiftParam) : undefined;
  const paramOk = !!candidateParam && myShifts.some((s) => s.id === candidateParam.id);
  const shiftId = pickedShiftId ?? (paramOk && !cleared ? candidateParam!.id : null);
  const shift = shiftId ? shiftById(state, shiftId) : undefined;
  const group = shift ? groupById(state, shift.groupId) : undefined;

  const colleagues = useMemo(() => {
    if (!shift) return [];
    return freeMembersFor(state, shift.groupId, shift.startsAt, shift.endsAt)
      .filter((m) => m.user.id !== currentUserId)
      .sort((a, b) => Number(b.available) - Number(a.available) || a.user.name.localeCompare(b.user.name));
  }, [state, shift, currentUserId]);
  const filtered = colleagues.filter((m) => m.user.name.toLowerCase().includes(query.trim().toLowerCase()));

  const candidates = useMemo(
    () => (shift && targetId ? swapCandidates(state, shift.id, targetId, now) : []),
    [state, shift, targetId, now],
  );
  const weeks = useMemo(() => groupByWeek(candidates), [candidates]);
  const target = targetId ? userById(state, targetId) : undefined;
  const canSend = !!shift && !!target && (noCounter || offered.length > 0);

  const chooseShift = (id: string | null) => {
    setPickedShiftId(id);
    setCleared(id === null);
    setTargetId(null);
    setOffered([]);
    setNoCounter(false);
  };
  const chooseTarget = (id: string) => {
    setTargetId(id);
    setOffered([]);
    setNoCounter(false);
  };
  const toggleOffer = (id: string, on: boolean) => {
    setNoCounter(false);
    setOffered((cur) => (on ? [...cur, id] : cur.filter((x) => x !== id)));
  };
  const toggleNoCounter = (on: boolean) => {
    setNoCounter(on);
    if (on) setOffered([]);
  };

  const send = () => {
    if (!shift || !target) return;
    requestSwap({
      requesterShiftId: shift.id,
      targetId: target.id,
      offeredShiftIds: noCounter ? [] : offered,
      message: message.trim() || undefined,
    });
    toast.success(`Pedido enviado para ${firstName(target.name)}`);
    router.push('/pedidos?tab=trocas&sub=enviadas');
  };

  const summary =
    shift && target
      ? buildSummary(shift, target.name, { offered: offered.length, total: candidates.length, noCounter })
      : '';

  return {
    hydrated,
    myShifts,
    shift,
    group,
    paramInvalid: !!shiftParam && !paramOk,
    target,
    targetId,
    filtered,
    query,
    setQuery,
    weeks,
    offered,
    noCounter,
    message,
    setMessage,
    canSend,
    summary,
    chooseShift,
    chooseTarget,
    toggleOffer,
    toggleNoCounter,
    send,
  };
}

export type SwapComposerState = ReturnType<typeof useSwapComposer>;
