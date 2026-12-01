'use client';

import Link from 'next/link';
import { History, Inbox, Plus, Send } from 'lucide-react';
import type { ComponentProps, ReactNode } from 'react';
import { EmptyState } from '@/components/common/EmptyState';
import { PageHeader } from '@/components/common/PageHeader';
import { PageSkeleton } from '@/components/common/PageSkeleton';
import { buttonVariants } from '@/components/ui/button';
import { Tabs, TabsList, TabsTrigger } from '@/components/ui/tabs';
import { swapKind } from '@/lib/schedule/transfers';
import type { SwapRequest } from '@/lib/types';
import { cn } from '@/lib/utils';
import { HistorySwapCard } from './HistorySwapCard';
import { ReceivedSwapCard } from './ReceivedSwapCard';
import { SentSwapCard } from './SentSwapCard';
import { TransferRequestCard } from './TransferRequestCard';
import { SWAP_TABS, useSwapInbox, type SwapTab } from './useSwapInbox';

const LABELS: Record<SwapTab, string> = { recebidas: 'Recebidas', enviadas: 'Enviadas', historico: 'Histórico' };

const EMPTY: Record<SwapTab, { icon: typeof Inbox; title: string; description: string; action?: ReactNode }> = {
  recebidas: {
    icon: Inbox,
    title: 'Nenhum pedido para você',
    description: 'Quando alguém pedir para você cobrir um plantão, aparece aqui.',
  },
  enviadas: {
    icon: Send,
    title: 'Você não tem pedidos em aberto',
    description: 'Precisa passar um plantão? Peça a um colega.',
    action: (
      <Link href="/trocas/nova" className={buttonVariants({ size: 'sm' })}>
        Pedir troca
      </Link>
    ),
  },
  historico: {
    icon: History,
    title: 'Sem histórico ainda',
    description: 'Trocas, devoluções e pedidos para desfazer — aceitos, recusados ou cancelados — ficam aqui.',
  },
};

function SwapCard({ tab, swap }: { tab: SwapTab; swap: SwapRequest }) {
  if (tab === 'historico') return <HistorySwapCard swap={swap} />;
  if (swapKind(swap) !== 'swap')
    return <TransferRequestCard swap={swap} side={tab === 'recebidas' ? 'received' : 'sent'} />;
  if (tab === 'recebidas') return <ReceivedSwapCard swap={swap} />;
  return <SentSwapCard swap={swap} />;
}

function SwapList({ tab, swaps }: { tab: SwapTab; swaps: SwapRequest[] }) {
  if (!swaps.length) return <EmptyState {...EMPTY[tab]} />;
  return (
    <ul className="grid gap-3 md:grid-cols-2">
      {swaps.map((s) => (
        <SwapCard key={s.id} tab={tab} swap={s} />
      ))}
    </ul>
  );
}

export interface SwapInboxProps extends ComponentProps<'div'> {
  /** Dentro da tela Pedidos: sem cabeçalho próprio e com a sub-aba em `?sub=` (a aba externa usa `?tab=`). */
  embedded?: boolean;
}

export function SwapInbox({ embedded = false, className, ...props }: SwapInboxProps) {
  const { hydrated, tab, setTab, lists } = useSwapInbox(embedded ? 'sub' : 'tab');
  if (!hydrated) return <PageSkeleton />;

  return (
    <div data-slot="swap-inbox" {...props} className={cn('pb-6', className)}>
      {embedded ? null : (
        <PageHeader
          title="Trocas"
          subtitle="Pedidos de troca de plantão"
          action={
            <Link href="/trocas/nova" className={cn(buttonVariants({ size: 'sm' }), 'h-10 px-3')}>
              <Plus /> Pedir troca
            </Link>
          }
        />
      )}
      <Tabs value={tab} onValueChange={(v) => setTab(String(v))}>
        <TabsList className="!h-11 w-full">
          {SWAP_TABS.map((t) => (
            <TabsTrigger key={t} value={t} className="min-h-9">
              {LABELS[t]}
              <span
                className={cn(
                  'rounded-full px-1.5 text-[11px] num',
                  t === 'recebidas' && lists[t].length > 0 ? 'bg-critical text-on-solid' : 'bg-muted-foreground/15',
                )}
              >
                {lists[t].length}
              </span>
            </TabsTrigger>
          ))}
        </TabsList>
      </Tabs>
      <div className="mt-4">
        <SwapList tab={tab} swaps={lists[tab]} />
      </div>
    </div>
  );
}
