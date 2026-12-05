'use client';

import { useRouter } from 'next/navigation';
import { toast } from 'sonner';
import { firstName } from '@/lib/format';
import { useMockStore } from '@/lib/mock/store';
import type { Shift, User } from '@/lib/types';
import { useBusy } from '@/lib/ui/useBusy';

export interface SendSwapInput {
  shift: Shift;
  target: User;
  /** Datas do colega que quem pede se oferece para cobrir (vazio = sem contrapartida). */
  offered: string[];
  message: string;
}

/** Envia o pedido de troca (em grupo real, ao banco), avisa o resultado e vai para "Enviadas". Um envio por vez. */
export function useSwapSend() {
  const { requestSwap } = useMockStore();
  const router = useRouter();
  const { busy, run } = useBusy();
  const send = ({ shift, target, offered, message }: SendSwapInput) =>
    run(async () => {
      const r = await requestSwap({
        requesterShiftId: shift.id,
        targetId: target.id,
        offeredShiftIds: offered,
        message: message.trim(),
      });
      if (!r.id) {
        toast.error(r.error ?? 'Não foi possível enviar o pedido.');
        return;
      }
      toast.success(`Pedido enviado para ${firstName(target.name)}`);
      router.push('/pedidos?tab=trocas&sub=enviadas');
    });
  return { busy, send };
}
