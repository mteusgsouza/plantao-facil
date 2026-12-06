'use client';

import { useMemo, useState } from 'react';
import { toast } from 'sonner';
import { offerSlotsInfo } from '@/lib/mock/requestSelectors';
import { userById } from '@/lib/mock/selectors';
import { useMockStore } from '@/lib/mock/store';
import { slotKey } from '@/lib/schedule/slots';
import type { ExtraOffer } from '@/lib/types';

/** Turnos de uma oferta, seleção dos que aprovar (padrão: os que precisam de gente) e decisão. */
export function useOfferDecision(offer: ExtraOffer) {
  const { state, decideExtraOffer } = useMockStore();
  const info = useMemo(() => offerSlotsInfo(state, offer), [state, offer]);
  const [picked, setPicked] = useState<string[] | null>(null);
  const [reject, setReject] = useState(false);
  const base = picked ?? info.filter((i) => i.need.needsPeople && i.free).map((i) => slotKey(i.slot));
  const marked = base.filter((k) => info.some((i) => i.free && slotKey(i.slot) === k));

  const toggle = (key: string, on: boolean) => setPicked(on ? [...marked, key] : marked.filter((k) => k !== key));

  const approve = async () => {
    const approvedSlots = info.filter((i) => marked.includes(slotKey(i.slot))).map((i) => i.slot);
    const r = await decideExtraOffer(offer.id, { approvedSlots });
    if (!r.ok) return toast.error(r.error);
    const n = approvedSlots.length;
    toast.success(`${n} ${n === 1 ? 'turno aprovado' : 'turnos aprovados'}. Quem se ofereceu foi avisado.`);
  };
  const rejectWith = async (note: string | undefined) => {
    const r = await decideExtraOffer(offer.id, { approvedSlots: [], managerNote: note });
    if (r.ok) toast.success('Oferta recusada. Quem se ofereceu foi avisado.');
    else toast.error(r.error);
  };

  return {
    user: userById(state, offer.userId),
    decider: userById(state, offer.decidedBy ?? ''),
    info,
    marked,
    toggle,
    approve,
    rejectWith,
    reject,
    setReject,
  };
}
