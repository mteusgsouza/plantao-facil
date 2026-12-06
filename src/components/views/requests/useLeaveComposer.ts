'use client';

import { useRouter } from 'next/navigation';
import { addDays } from 'date-fns';
import { useMemo, useState } from 'react';
import { toast } from 'sonner';
import { leavableShifts } from '@/lib/mock/actions';
import { managersOfGroup } from '@/lib/mock/requestSelectors';
import { groupById } from '@/lib/mock/selectors';
import { useMockStore } from '@/lib/mock/store';
import type { LeaveReason } from '@/lib/types';

const HORIZON_DAYS = 90;

/** Estado do fluxo "Pedir folga": grupo, plantões marcados (múltiplos), motivo e observação. */
export function useLeaveComposer(shiftParam: string | null) {
  const { state, now, currentUserId, hydrated, requestLeave } = useMockStore();
  const router = useRouter();
  const options = useMemo(
    () => leavableShifts(state, currentUserId, now).filter((s) => new Date(s.startsAt) < addDays(now, HORIZON_DAYS)),
    [state, currentUserId, now],
  );
  const fromParam = options.find((s) => s.id === shiftParam);

  const [pickedGroup, setPickedGroup] = useState<string | null>(null);
  const [picked, setPicked] = useState<string[] | null>(null);
  const [reason, setReason] = useState<LeaveReason>('bank_hours');
  const [note, setNote] = useState('');

  const groupIds = [...new Set(options.map((s) => s.groupId))];
  const groupId = pickedGroup ?? fromParam?.groupId ?? groupIds[0];
  const shifts = options.filter((s) => s.groupId === groupId);
  const ids = (picked ?? (fromParam && fromParam.groupId === groupId ? [fromParam.id] : [])).filter((id) =>
    shifts.some((s) => s.id === id),
  );
  const managers = groupId ? managersOfGroup(state, groupId) : [];

  const chooseGroup = (id: string) => {
    setPickedGroup(id);
    setPicked([]);
  };
  const toggle = (id: string, on: boolean) => setPicked(on ? [...ids, id] : ids.filter((x) => x !== id));

  const send = async () => {
    if (!ids.length) return;
    const r = await requestLeave({ shiftIds: ids, reason, note: note.trim() || undefined });
    if (!r.id) return toast.error(r.error ?? 'Não foi possível enviar o pedido.');
    toast.success(`Pedido enviado. Aguardando aprovação de ${managers.map((m) => m.name).join(', ') || 'gerente'}`);
    router.push('/pedidos?tab=folgas');
  };

  return {
    hydrated,
    groups: groupIds.map((id) => groupById(state, id)!).filter(Boolean),
    groupId,
    shifts,
    picked: ids,
    reason,
    note,
    managers,
    paramInvalid: !!shiftParam && !fromParam,
    chooseGroup,
    toggle,
    setReason,
    setNote,
    send,
  };
}

export type LeaveComposerState = ReturnType<typeof useLeaveComposer>;
