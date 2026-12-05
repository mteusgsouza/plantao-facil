'use client';

import { toast } from 'sonner';
import { useMockStore } from '@/lib/mock/store';
import { swapKind } from '@/lib/schedule/transfers';
import type { SwapRequest } from '@/lib/types';
import { useBusy } from '@/lib/ui/useBusy';

/** Aceitar, recusar e cancelar um pedido de desfazer/devolver (um por vez), com o aviso do resultado. */
export function useTransferResponses(swap: SwapRequest) {
  const { acceptSwap, rejectSwap, cancelSwap } = useMockStore();
  const { busy, run } = useBusy();
  const kind = swapKind(swap);
  const accept = (shiftId?: string) =>
    run(async () => {
      const r = await acceptSwap(swap.id, shiftId);
      if (r.ok) toast.success(kind === 'undo' ? 'Troca desfeita' : 'Plantão devolvido');
      else toast.error(r.error ?? 'Não foi possível aceitar o pedido.');
    });
  const reject = (text: string) =>
    run(async () => {
      const r = await rejectSwap(swap.id);
      if (r.ok) toast(text);
      else toast.error(r.error ?? 'Não foi possível recusar o pedido.');
    });
  const cancel = () =>
    run(async () => {
      const r = await cancelSwap(swap.id);
      if (r.ok) toast('Pedido cancelado');
      else toast.error(r.error ?? 'Não foi possível cancelar o pedido.');
    });
  return { busy, accept, reject, cancel };
}
