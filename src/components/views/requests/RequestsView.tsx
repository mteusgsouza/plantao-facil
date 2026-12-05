'use client';

import Link from 'next/link';
import { usePathname, useRouter, useSearchParams } from 'next/navigation';
import { CalendarOff, HandHelping, Repeat, type LucideIcon } from 'lucide-react';
import type { ComponentProps, ReactNode } from 'react';
import { PageHeader } from '@/components/common/PageHeader';
import { PendingJoinNotices } from '@/components/common/PendingJoinNotice';
import { PageSkeleton } from '@/components/common/PageSkeleton';
import { SegmentedControl } from '@/components/common/SegmentedControl';
import { buttonVariants } from '@/components/ui/button';
import { pendingSwapsForUser } from '@/lib/mock/selectors';
import { useMockStore } from '@/lib/mock/store';
import { cn } from '@/lib/utils';
import { ExtrasPanel, LeavesPanel } from './RequestLists';

type Tab = 'trocas' | 'folgas' | 'extras';
const TABS: Tab[] = ['trocas', 'folgas', 'extras'];

const ACTIONS: { href: string; label: string; icon: LucideIcon }[] = [
  { href: '/trocas/nova', label: 'Pedir troca', icon: Repeat },
  { href: '/pedidos/folga/nova', label: 'Pedir folga', icon: CalendarOff },
  { href: '/pedidos/extra/nova', label: 'Quero fazer extra', icon: HandHelping },
];

export interface RequestsViewProps extends Omit<ComponentProps<'div'>, 'children'> {
  /** Conteúdo da aba Trocas (a caixa de trocas existente), montado pela página. */
  swapsPanel: ReactNode;
}

/** Tela "Pedidos" do membro: trocas, folgas e ofertas de extra. A aba vem de `?tab=`. */
export function RequestsView({ swapsPanel, className, ...props }: RequestsViewProps) {
  const { state, currentUserId, hydrated } = useMockStore();
  const router = useRouter();
  const pathname = usePathname();
  const params = useSearchParams();
  if (!hydrated) return <PageSkeleton />;

  const raw = params.get('tab');
  const tab: Tab = TABS.includes(raw as Tab) ? (raw as Tab) : 'trocas';
  const count = {
    trocas: pendingSwapsForUser(state, currentUserId).length,
    folgas: state.leaves.filter((l) => l.userId === currentUserId && l.status === 'pending').length,
    extras: state.extraOffers.filter((o) => o.userId === currentUserId && o.status === 'pending').length,
  };
  const label = (t: Tab, name: string) => (count[t] ? `${name} (${count[t]})` : name);
  const setTab = (t: Tab) => router.replace(`${pathname}?tab=${t}`, { scroll: false });

  return (
    <div data-slot="requests-view" {...props} className={cn('pb-6', className)}>
      <PageHeader title="Pedidos" subtitle="Trocas, folgas e plantões extras" />
      {/* Pedidos de entrada e de mudança de escala também contam no badge de Pedidos: aparecem aqui. */}
      <PendingJoinNotices includeChanges className="mb-4" />
      <div className="grid grid-cols-3 gap-2">
        {ACTIONS.map(({ href, label: text, icon: Icon }) => (
          <Link
            key={href}
            href={href}
            className={cn(
              buttonVariants({ variant: href === ACTIONS[0]!.href ? 'default' : 'outline' }),
              'h-auto min-h-14 flex-col gap-1 px-1 py-2 text-center text-xs leading-tight whitespace-normal',
            )}
          >
            <Icon aria-hidden />
            {text}
          </Link>
        ))}
      </div>
      <SegmentedControl<Tab>
        label="Tipo de pedido"
        className="mt-4 flex w-full"
        classNames={{ option: 'flex-1' }}
        value={tab}
        onChange={setTab}
        options={[
          { value: 'trocas', label: label('trocas', 'Trocas') },
          { value: 'folgas', label: label('folgas', 'Folgas') },
          { value: 'extras', label: label('extras', 'Extras') },
        ]}
      />
      <div className="mt-4">
        {tab === 'trocas' ? swapsPanel : null}
        {tab === 'folgas' ? <LeavesPanel /> : null}
        {tab === 'extras' ? <ExtrasPanel /> : null}
      </div>
    </div>
  );
}
