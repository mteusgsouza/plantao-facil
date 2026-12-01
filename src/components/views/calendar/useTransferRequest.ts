'use client';

import { useRouter } from 'next/navigation';
import { useState } from 'react';
import { toast } from 'sonner';
import { firstName } from '@/lib/format';
import { userById } from '@/lib/mock/selectors';
import { useMockStore } from '@/lib/mock/store';
import { returnCandidates } from '@/lib/schedule/transfers';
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
  const [message, setMessage] = useState('');
  const [offered, setOffered] = useState<string[]>([]);
  const [noCounter, setNoCounter] = useState(false);

  const other = userById(state, otherId);
  const candidates = mode === 'return' ? returnCandidates(state, shift.id, currentUserId, now) : [];
  const needsOffer = mode === 'return';
  const canSend = message.trim().length > 0 && (!needsOffer || noCounter || offered.length > 0);

  const toggleOffer = (id: string, on: boolean) => {
    setNoCounter(false);
    setOffered((cur) => (on ? [...cur, id] : cur.filter((x) => x !== id)));
  };
  const toggleNoCounter = (on: boolean) => {
    setNoCounter(on);
    if (on) setOffered([]);
  };
  const send = () => {
    const text = message.trim();
    const id =
      mode === 'undo'
        ? requestUndo({ swapId: swapId ?? '', message: text })
        : requestReturn({ shiftId: shift.id, message: text, offeredShiftIds: noCounter ? [] : offered });
    if (!id) {
      toast.error('Não foi possível enviar o pedido. Confira a antecedência e se o plantão mudou de mãos.');
      return;
    }
    toast.success(`Pedido enviado para ${firstName(other?.name ?? 'a pessoa')}`);
    onDone();
    router.push('/pedidos?tab=trocas&sub=enviadas');
  };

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
