'use client';

import Link from 'next/link';
import { CalendarOff, HandHelping } from 'lucide-react';
import type { ComponentProps } from 'react';
import { EmptyState } from '@/components/common/EmptyState';
import { buttonVariants } from '@/components/ui/button';
import { extraOffersForUser, leavesForUser } from '@/lib/mock/requestSelectors';
import { useMockStore } from '@/lib/mock/store';
import { cn } from '@/lib/utils';
import { ExtraOfferCard } from './ExtraOfferCard';
import { LeaveCard } from './LeaveCard';

/** Pendentes primeiro, depois o histórico (a ordem recente já vem dos seletores). */
const pendingFirst = <T extends { status: string }>(items: T[]): T[] => [
  ...items.filter((i) => i.status === 'pending'),
  ...items.filter((i) => i.status !== 'pending'),
];

const LIST = 'grid gap-3 md:grid-cols-2';

/** Aba "Folgas": pedidos de folga do usuário atual. */
export function LeavesPanel({ className, ...props }: ComponentProps<'div'>) {
  const { state, currentUserId } = useMockStore();
  const leaves = pendingFirst(leavesForUser(state, currentUserId));
  return (
    <div data-slot="leaves-panel" {...props} className={className}>
      {leaves.length === 0 ? (
        <EmptyState
          icon={CalendarOff}
          title="Nenhum pedido de folga"
          description="Precisa folgar em um plantão? Peça ao gerente do grupo."
          action={
            <Link href="/pedidos/folga/nova" className={cn(buttonVariants({ size: 'sm' }), 'h-11 px-4')}>
              Pedir folga
            </Link>
          }
        />
      ) : (
        <ul className={LIST}>
          {leaves.map((l) => (
            <LeaveCard key={l.id} leave={l} />
          ))}
        </ul>
      )}
    </div>
  );
}

/** Aba "Extras": ofertas de extra do usuário atual. */
export function ExtrasPanel({ className, ...props }: ComponentProps<'div'>) {
  const { state, currentUserId } = useMockStore();
  const offers = pendingFirst(extraOffersForUser(state, currentUserId));
  return (
    <div data-slot="extras-panel" {...props} className={className}>
      {offers.length === 0 ? (
        <EmptyState
          icon={HandHelping}
          title="Nenhuma oferta de extra"
          description="Tem dias livres e quer fazer um plantão extra? Avise o gerente."
          action={
            <Link href="/pedidos/extra/nova" className={cn(buttonVariants({ size: 'sm' }), 'h-11 px-4')}>
              Quero fazer extra
            </Link>
          }
        />
      ) : (
        <ul className={LIST}>
          {offers.map((o) => (
            <ExtraOfferCard key={o.id} offer={o} />
          ))}
        </ul>
      )}
    </div>
  );
}
