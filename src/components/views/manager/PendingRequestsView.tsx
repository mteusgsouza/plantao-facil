'use client';

import { usePathname, useRouter, useSearchParams } from 'next/navigation';
import { CalendarOff, HandHelping } from 'lucide-react';
import type { ReactNode } from 'react';
import { EmptyState } from '@/components/common/EmptyState';
import { ManagerGate } from '@/components/common/ManagerGate';
import { PageHeader } from '@/components/common/PageHeader';
import { SegmentedControl } from '@/components/common/SegmentedControl';
import { historyForGroup, pendingForGroup } from '@/lib/mock/requestSelectors';
import { groupById } from '@/lib/mock/selectors';
import { useMockStore } from '@/lib/mock/store';
import { ExtraOfferDecisionCard } from './ExtraOfferDecisionCard';
import { LeaveDecisionCard } from './LeaveDecisionCard';

type Tab = 'folgas' | 'extras';

function Section({ title, children }: { title: string; children: ReactNode }) {
  return (
    <section className="mt-4">
      <h2 className="mb-2 font-display text-base font-semibold">{title}</h2>
      <ul className="grid gap-3 md:grid-cols-2">{children}</ul>
    </section>
  );
}

function Body({ groupId }: { groupId: string }) {
  const { state } = useMockStore();
  const router = useRouter();
  const pathname = usePathname();
  const raw = useSearchParams().get('tab');
  const tab: Tab = raw === 'extras' ? 'extras' : 'folgas';
  const pending = pendingForGroup(state, groupId);
  const history = historyForGroup(state, groupId);
  const label = (name: string, n: number) => (n ? `${name} (${n})` : name);
  const isLeaves = tab === 'folgas';
  const pendingItems = isLeaves ? pending.leaves : pending.offers;
  const historyItems = isLeaves ? history.leaves : history.offers;

  return (
    <div className="pb-6">
      <PageHeader title="Pedidos" subtitle={groupById(state, groupId)?.name} back="/gerente" />
      <SegmentedControl<Tab>
        label="Tipo de pedido"
        className="flex w-full"
        classNames={{ option: 'flex-1' }}
        value={tab}
        onChange={(t) => router.replace(`${pathname}?tab=${t}`, { scroll: false })}
        options={[
          { value: 'folgas', label: label('Folgas', pending.leaves.length) },
          { value: 'extras', label: label('Extras', pending.offers.length) },
        ]}
      />
      {pendingItems.length === 0 ? (
        <EmptyState
          className="mt-4"
          icon={isLeaves ? CalendarOff : HandHelping}
          title={isLeaves ? 'Nenhuma folga pendente' : 'Nenhuma oferta de extra pendente'}
          description="Quando alguém do grupo pedir, aparece aqui."
        />
      ) : (
        <Section title="Pendentes">
          {isLeaves
            ? pending.leaves.map((l) => <LeaveDecisionCard key={l.id} leave={l} />)
            : pending.offers.map((o) => <ExtraOfferDecisionCard key={o.id} offer={o} />)}
        </Section>
      )}
      {historyItems.length ? (
        <Section title="Histórico">
          {isLeaves
            ? history.leaves.map((l) => <LeaveDecisionCard key={l.id} leave={l} />)
            : history.offers.map((o) => <ExtraOfferDecisionCard key={o.id} offer={o} />)}
        </Section>
      ) : null}
    </div>
  );
}

export function PendingRequestsView() {
  return (
    <ManagerGate title="Pedidos" back="/gerente">
      {(groupId) => <Body key={groupId} groupId={groupId} />}
    </ManagerGate>
  );
}
