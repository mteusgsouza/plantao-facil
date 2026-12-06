'use client';

import { useRouter } from 'next/navigation';
import { useMemo, useState } from 'react';
import { toast } from 'sonner';
import { extraOpportunities, managersOfGroup } from '@/lib/mock/requestSelectors';
import { dutyGroupsForUser } from '@/lib/mock/selectors';
import { useMockStore } from '@/lib/mock/store';
import { slotKey } from '@/lib/schedule/slots';

export type NeedFilter = 'all' | 'needs';

/** Estado do fluxo "Quero fazer extra": grupo, turnos marcados (próximos 30 dias), filtro e observação. */
export function useExtraOfferComposer(dateParam: string | null) {
  const { state, now, currentUserId, hydrated, activeGroupId, offerExtra } = useMockStore();
  const router = useRouter();
  const groups = dutyGroupsForUser(state, currentUserId);
  const [pickedGroup, setPickedGroup] = useState<string | null>(null);
  const [picked, setPicked] = useState<string[] | null>(null);
  const [filter, setFilter] = useState<NeedFilter>('all');
  const [note, setNote] = useState('');

  const groupId =
    pickedGroup ?? (groups.some((g) => g.id === activeGroupId) ? activeGroupId : (groups[0]?.id ?? activeGroupId));
  const all = useMemo(
    () => extraOpportunities(state, { userId: currentUserId, groupId, now, days: 30 }),
    [state, currentUserId, groupId, now],
  );
  const options = filter === 'needs' ? all.filter((o) => o.need.needsPeople) : all;
  // Vindo do painel do dia: já marca os turnos livres daquele dia (até a pessoa mexer na seleção).
  const fromDay = dateParam ? all.filter((o) => o.date === dateParam).map(slotKey) : [];
  const keys = (picked ?? fromDay).filter((k) => all.some((o) => slotKey(o) === k));
  const managers = managersOfGroup(state, groupId);
  // Compromissos pessoais que batem com os turnos marcados (aviso antes de enviar; não bloqueia).
  const personalConflicts = [
    ...new Map(all.filter((o) => keys.includes(slotKey(o))).flatMap((o) => o.personal.map((e) => [e.id, e]))).values(),
  ];

  const chooseGroup = (id: string) => {
    setPickedGroup(id);
    setPicked([]);
  };
  const toggle = (key: string, on: boolean) => setPicked(on ? [...keys, key] : keys.filter((k) => k !== key));

  const send = async () => {
    const slots = all.filter((o) => keys.includes(slotKey(o))).map(({ date, period }) => ({ date, period }));
    if (!slots.length) return;
    const { id, error } = await offerExtra({ groupId, slots, note: note.trim() || undefined });
    if (!id) return toast.error(error ?? 'Não foi possível enviar a oferta.');
    toast.success(`Oferta enviada. Aguardando aprovação de ${managers.map((m) => m.name).join(', ') || 'gerente'}`);
    router.push('/pedidos?tab=extras');
  };

  return {
    hydrated,
    groups,
    groupId,
    options,
    needCount: all.filter((o) => o.need.needsPeople).length,
    keys,
    filter,
    note,
    managers,
    personalConflicts,
    chooseGroup,
    toggle,
    setFilter,
    setNote,
    send,
  };
}
