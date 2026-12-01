'use client';

import { usePathname, useRouter, useSearchParams } from 'next/navigation';
import { CalendarClock, CalendarOff, HandHelping, type LucideIcon } from 'lucide-react';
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
import { PatternDecisionCard } from './PatternDecisionCard';

type Tab = 'folgas' | 'extras' | 'escalas';

const EMPTY: Record<Tab, { icon: LucideIcon; title: string }> = {
  folgas: { icon: CalendarOff, title: 'Nenhuma folga pendente' },
  extras: { icon: HandHelping, title: 'Nenhuma oferta de extra pendente' },
  escalas: { icon: CalendarClock, title: 'Nenhum pedido de escala pendente' },
};

function Section({ title, children }: { title: string; children: ReactNode }) {
  return (
    <section className="mt-4">
      <h2 className="mb-2 font-display text-base font-semibold">{title}</h2>
      <ul className="grid gap-3 md:grid-cols-2">{children}</ul>
    </section>
  );
}

type Lists = ReturnType<typeof pendingForGroup>;

/** Cartões do tipo de pedido da aba (pendentes ou histórico). */
function cards(tab: Tab, lists: Lists | ReturnType<typeof historyForGroup>): ReactNode[] {
  if (tab === 'folgas') return lists.leaves.map((l) => <LeaveDecisionCard key={l.id} leave={l} />);
  if (tab === 'extras') return lists.offers.map((o) => <ExtraOfferDecisionCard key={o.id} offer={o} />);
  return lists.patterns.map((r) => <PatternDecisionCard key={r.id} request={r} />);
}

const parseTab = (raw: string | null): Tab => (raw === 'extras' || raw === 'escalas' ? raw : 'folgas');

function Body({ groupId }: { groupId: string }) {
  const { state } = useMockStore();
  const router = useRouter();
  const pathname = usePathname();
  const tab = parseTab(useSearchParams().get('tab'));
  const pending = pendingForGroup(state, groupId);
  const history = historyForGroup(state, groupId);
  const label = (name: string, n: number) => (n ? `${name} (${n})` : name);
  const pendingItems = cards(tab, pending);
  const historyItems = cards(tab, history);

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
          { value: 'escalas', label: label('Escalas', pending.patterns.length) },
        ]}
      />
      {pendingItems.length === 0 ? (
        <EmptyState
          className="mt-4"
          icon={EMPTY[tab].icon}
          title={EMPTY[tab].title}
          description="Quando alguém do grupo pedir, aparece aqui."
        />
      ) : (
        <Section title="Pendentes">{pendingItems}</Section>
      )}
      {historyItems.length ? <Section title="Histórico">{historyItems}</Section> : null}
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
