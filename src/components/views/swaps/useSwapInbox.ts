'use client';

import { usePathname, useRouter, useSearchParams } from 'next/navigation';
import { useMockStore } from '@/lib/mock/store';
import type { SwapRequest } from '@/lib/types';

export type SwapTab = 'recebidas' | 'enviadas' | 'historico';
export const SWAP_TABS: SwapTab[] = ['recebidas', 'enviadas', 'historico'];

const byRecent = (a: SwapRequest, b: SwapRequest) =>
  (b.respondedAt ?? b.createdAt).localeCompare(a.respondedAt ?? a.createdAt);

/** Aba ativa (via `?<param>=`, padrão `tab`) e as três listas de pedidos do usuário atual. */
export function useSwapInbox(param = 'tab') {
  const { state, currentUserId, hydrated } = useMockStore();
  const router = useRouter();
  const pathname = usePathname();
  const params = useSearchParams();
  const raw = params.get(param);
  const tab: SwapTab = SWAP_TABS.includes(raw as SwapTab) ? (raw as SwapTab) : 'recebidas';

  const mine = state.swaps.filter((s) => s.requesterId === currentUserId || s.targetId === currentUserId);
  const lists: Record<SwapTab, SwapRequest[]> = {
    recebidas: mine.filter((s) => s.status === 'pending' && s.targetId === currentUserId).sort(byRecent),
    enviadas: mine.filter((s) => s.status === 'pending' && s.requesterId === currentUserId).sort(byRecent),
    historico: mine.filter((s) => s.status !== 'pending').sort(byRecent),
  };
  const setTab = (t: string) => {
    const next = new URLSearchParams(params.toString());
    next.set(param, t);
    router.replace(`${pathname}?${next.toString()}`, { scroll: false });
  };
  return { hydrated, tab, setTab, lists };
}
