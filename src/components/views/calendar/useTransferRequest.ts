'use client';

import { useRouter } from 'next/navigation';
import { useState } from 'react';
import { toast } from 'sonner';
import { firstName } from '@/lib/format';
import { userById } from '@/lib/mock/selectors';
import { useMockStore } from '@/lib/mock/store';
import { noticeAllowed, returnCandidates } from '@/lib/schedule/transfers';
import { useBusy } from '@/lib/ui/useBusy';
import type { Shift } from '@/lib/types';

export interface TransferRequestTarget {
  mode: 'undo' | 'return';
  shift: Shift;
  /** Só `undo`: troca aceita que será desfeita. */
  swapId?: string;
  /** Quem precisa aceitar. */
  otherId: string;
}

/** Estado e envio do pedido de desfazer troca / pedir de volta (mensagem obrigatória). */
export function useTransferRequest({ mode, shift, swapId, otherId }: TransferRequestTarget, onDone: () => void) {
  const { state, now, currentUserId, requestUndo, requestReturn } = useMockStore();
  const router = useRouter();
  const { busy, run } = useBusy();
  const [message, setMessage] = useState('');
  const [offered, setOffered] = useState<string[]>([]);
  const [noCounter, setNoCounter] = useState(false);

  const other = userById(state, otherId);
  const candidates =
    mode === 'return'
      ? returnCandidates(state, shift.id, currentUserId, now).filter((c) => noticeAllowed(state, c, now))
      : [];
  const needsOffer = mode === 'return';
  const canSend = message.trim().length > 0 && (!needsOffer || noCounter || offered.length > 0) && !busy;

  const toggleOffer = (id: string, on: boolean) => {
    setNoCounter(false);
    setOffered((cur) => (on ? [...cur, id] : cur.filter((x) => x !== id)));
  };
  const toggleNoCounter = (on: boolean) => {
    setNoCounter(on);
    if (on) setOffered([]);
  };
  const send = () =>
    run(async () => {
      const text = message.trim();
      const r =
        mode === 'undo'
          ? await requestUndo({ swapId: swapId ?? '', message: text })
          : await requestReturn({ shiftId: shift.id, message: text, offeredShiftIds: noCounter ? [] : offered });
      if (!r.id) {
        toast.error(
          r.error ?? 'Não foi possível enviar o pedido. Confira a antecedência e se o plantão mudou de mãos.',
        );
        return;
      }
      toast.success(`Pedido enviado para ${firstName(other?.name ?? 'a pessoa')}`);
      onDone();
      router.push('/pedidos?tab=trocas&sub=enviadas');
    });

  return {
    other,
    message,
    setMessage,
    candidates,
    offered,
    noCounter,
    needsOffer,
    canSend,
    toggleOffer,
    toggleNoCounter,
    send,
  };
}
