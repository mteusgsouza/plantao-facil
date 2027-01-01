'use client';

import { useState } from 'react';
import { toast } from 'sonner';
import { useMockStore } from '@/lib/mock/store';
import { initialSlotDraft, isSlotReady, slotPayload } from '@/lib/personal/slot';
import { swapDoneText, swapOutcome, swapTurnDiffers } from '@/lib/personal/swapOutcome';
import { draftForShift, swapCandidates } from '@/lib/personal/swaps';
import { swapDialogError } from '@/lib/personal/vacation';
import type { Shift } from '@/lib/types';
import { useBusy } from '@/lib/ui/useBusy';

export interface SwapFormInput {
  shift?: Shift;
  receivedDate?: string;
  onDone: () => void;
}

/** Tempo para desfazer pela própria mensagem de "Troca registrada". */
const UNDO_MS = 10_000;

/** Estado do diálogo de troca pessoal: plantão escolhido, dia de pagar, colega, e como os dias vão ficar. */
export function useSwapForm({ shift: fixedShift, receivedDate, onDone }: SwapFormInput) {
  const { state, now, currentUserId, registerPersonalSwap, undoPersonalSwap } = useMockStore();
  const { busy, run } = useBusy();
  const [contactId, setContactId] = useState<string | undefined>();
  const candidates = swapCandidates({ state, userId: currentUserId, now, shift: fixedShift, receivedDate });
  const [shiftId, setShiftId] = useState<string | undefined>(candidates.length === 1 ? candidates[0]?.id : undefined);
  const shift = candidates.find((s) => s.id === shiftId);
  const groupOf = (s?: Shift) => state.groups.find((g) => g.id === s?.groupId);
  const [draft, setDraft] = useState(() => {
    const empty = initialSlotDraft(receivedDate ?? '', groupOf(shift));
    return shift ? draftForShift(empty, shift) : empty;
  });
  const [note, setNote] = useState('');
  const missing = swapDialogError({ shift, day: draft.date, vacations: state.vacations });
  const ready = !missing && isSlotReady(draft);
  const contactName = state.contacts.find((c) => c.id === contactId)?.name;

  const pick = (id: string) => {
    setShiftId(id);
    const next = candidates.find((s) => s.id === id);
    setDraft((d) => draftForShift({ ...d, date: receivedDate ?? d.date }, next));
  };
  const undo = async (id: string) => {
    const r = await undoPersonalSwap(id);
    if (r.ok) toast.success('Troca desfeita');
    else toast.error(r.error ?? 'Não foi possível desfazer.');
  };
  const submit = () =>
    void run(async () => {
      if (!shift) return;
      const r = await registerPersonalSwap({ shiftId: shift.id, contactId, note, received: slotPayload(draft) });
      if (!r.ok) return void toast.error(r.error ?? 'Não foi possível registrar.');
      const id = r.id;
      toast.success('Troca registrada', {
        description: swapDoneText(shift, draft, { schedule: groupOf(shift)?.name, contact: contactName }),
        duration: UNDO_MS,
        action: id ? { label: 'Desfazer', onClick: () => void undo(id) } : undefined,
      });
      onDone();
    });
  return {
    ...{ candidates, shift, pick, draft, setDraft, contactId, setContactId, contactName, note, setNote },
    ...{ contacts: state.contacts, groupOf, missing, ready, busy, submit },
    outcome: ready && shift ? swapOutcome({ state, userId: currentUserId, shift, draft }) : undefined,
    otherTurn: !!shift && swapTurnDiffers(shift, draft),
    /** Volta ao horário do plantão trocado. */
    sameTime: () => setDraft((d) => draftForShift(d, shift)),
  };
}

export type SwapFormState = ReturnType<typeof useSwapForm>;
