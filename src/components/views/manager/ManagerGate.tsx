'use client';

import { ShieldAlert } from 'lucide-react';
import type { ReactNode } from 'react';
import { EmptyState } from '@/components/common/EmptyState';
import { PageHeader } from '@/components/common/PageHeader';
import { Button } from '@/components/ui/button';
import { groupById, roleIn } from '@/lib/mock/selectors';
import { useMockStore } from '@/lib/mock/store';

export function PageSkeleton() {
  return (
    <div className="animate-pulse space-y-3" aria-busy="true" aria-label="Carregando">
      <div className="h-7 w-40 rounded-md bg-muted" />
      <div className="grid grid-cols-2 gap-2 sm:grid-cols-4">
        {[0, 1, 2, 3].map((i) => <div key={i} className="h-20 rounded-xl bg-muted" />)}
      </div>
      <div className="h-72 rounded-xl bg-muted" />
    </div>
  );
}

/**
 * Protege as telas do gerente. No mock o usuário atual não é gerente de verdade, então o botão
 * apenas liga o modo "Ver como: Gerente" (`setViewAs('manager')`).
 */
export function ManagerGate({ title, back, children }: { title: string; back?: string; children: (groupId: string) => ReactNode }) {
  const { hydrated, viewAs, setViewAs, state, activeGroupId, currentUserId } = useMockStore();
  if (!hydrated) return <PageSkeleton />;
  const group = groupById(state, activeGroupId);
  const isManager = roleIn(state, activeGroupId, currentUserId) === 'manager';
  if (viewAs !== 'manager') {
    return (
      <div>
        <PageHeader title={title} back={back} />
        <EmptyState
          icon={ShieldAlert}
          title="Área do gerente"
          description={`Estas telas mostram a lotação e as ferramentas de gestão${group ? ` de ${group.name}` : ''}.${isManager ? '' : ' No protótipo você pode ver como gerente.'}`}
          action={<Button className="h-11 px-4" onClick={() => setViewAs('manager')}>Ver como gerente</Button>}
        />
      </div>
    );
  }
  if (!group) {
    return <EmptyState icon={ShieldAlert} title="Grupo não encontrado" description="Escolha um grupo no topo da tela." />;
  }
  return <>{children(group.id)}</>;
}
