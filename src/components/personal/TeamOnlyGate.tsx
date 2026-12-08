'use client';

import Link from 'next/link';
import { ClipboardList, Palmtree, Users } from 'lucide-react';
import { useState, type ComponentProps, type ReactNode } from 'react';
import { EmptyState } from '@/components/common/EmptyState';
import { PageHeader } from '@/components/common/PageHeader';
import { PageSkeleton } from '@/components/common/PageSkeleton';
import { PendingJoinNotices } from '@/components/common/PendingJoinNotice';
import { Button, buttonVariants } from '@/components/ui/button';
import { personalGroupsForUser, teamGroupsForUser } from '@/lib/mock/selectors';
import { useMockStore } from '@/lib/mock/store';
import { cn } from '@/lib/utils';
import { VacationDialog } from './VacationDialog';

export interface TeamOnlyGateProps extends Omit<ComponentProps<'div'>, 'children'> {
  /** A tela de pedidos (só para quem está num grupo de equipe). */
  children: ReactNode;
  classNames?: Partial<Record<'root' | 'empty' | 'actions', string>>;
}

/**
 * Pedidos (troca com colega, pedido de folga, extra) existem só em grupo de equipe (P-09). Quem só tem escala pessoal
 * vê, no lugar, o que dá para fazer direto (folga, falta/atestado e férias) e como entrar num grupo.
 */
export function TeamOnlyGate({ children, className, classNames, ...props }: TeamOnlyGateProps) {
  const { state, currentUserId, hydrated, remoteReady } = useMockStore();
  const [vacation, setVacation] = useState(false);
  if (!hydrated || !remoteReady) return <PageSkeleton />;
  if (teamGroupsForUser(state, currentUserId).length) return children;
  const hasPersonal = personalGroupsForUser(state, currentUserId).length > 0;

  return (
    <div data-slot="team-only-gate" {...props} className={cn('pb-6', classNames?.root, className)}>
      <PageHeader title="Pedidos" subtitle="Trocas, folgas e extras com o seu grupo" />
      <PendingJoinNotices includeChanges className="mb-4" />
      <EmptyState
        icon={ClipboardList}
        className={classNames?.empty}
        title="Pedidos são para quem está num grupo"
        description={
          hasPersonal
            ? 'Na sua escala pessoal não tem pedido: você marca folga, falta ou atestado no plantão e férias por período, direto e só para você.'
            : 'Troca com colega, pedido de folga e extra passam pelo gerente do grupo.'
        }
        action={
          <div className={cn('flex flex-col gap-2', classNames?.actions)}>
            {hasPersonal ? (
              <Button className="h-11" onClick={() => setVacation(true)}>
                <Palmtree aria-hidden /> Marcar férias
              </Button>
            ) : null}
            <Link href="/escala/adicionar" className={cn(buttonVariants({ variant: 'outline' }), 'h-11')}>
              <Users aria-hidden /> Entrar em um grupo
            </Link>
          </div>
        }
      />
      <VacationDialog open={vacation} onOpenChange={setVacation} />
    </div>
  );
}
