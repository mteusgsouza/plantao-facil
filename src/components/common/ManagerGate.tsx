'use client';

import { ShieldAlert } from 'lucide-react';
import type { ComponentProps, ReactNode } from 'react';
import { EmptyState } from '@/components/common/EmptyState';
import { PageHeader } from '@/components/common/PageHeader';
import { PageSkeleton } from '@/components/common/PageSkeleton';
import { groupById } from '@/lib/mock/selectors';
import { useMockStore } from '@/lib/mock/store';
import { cn } from '@/lib/utils';

// Reexportado para não quebrar imports antigos; a implementação única está em PageSkeleton.tsx.
export { PageSkeleton };

export interface ManagerGateProps extends Omit<ComponentProps<'div'>, 'children' | 'title'> {
  title: string;
  back?: string;
  children: (groupId: string) => ReactNode;
}

/**
 * Protege as telas do gerente: a visão segue o papel da pessoa no grupo ativo e quem não é gerente só lê a
 * explicação. `className`/props vão ao aviso (quando não é gerente); o conteúdo liberado é renderizado sem wrapper.
 */
export function ManagerGate({ title, back, children, className, ...props }: ManagerGateProps) {
  const { hydrated, viewAs, state, activeGroupId } = useMockStore();
  if (!hydrated) return <PageSkeleton variant="dashboard" className={className} />;
  const group = groupById(state, activeGroupId);
  if (viewAs !== 'manager') {
    return (
      <div data-slot="manager-gate" {...props} className={cn(className)}>
        <PageHeader title={title} back={back} />
        <EmptyState
          icon={ShieldAlert}
          title="Área do gerente"
          description={`Estas telas mostram a lotação e as ferramentas de gestão${group ? ` de ${group.name}` : ''}. Elas são para o gerente do grupo.`}
        />
      </div>
    );
  }
  if (!group) {
    return (
      <EmptyState
        icon={ShieldAlert}
        title="Grupo não encontrado"
        description={
          activeGroupId
            ? 'Escolha um grupo no topo da tela.'
            : 'Entre em um grupo ou crie o seu para usar as ferramentas de gestão.'
        }
        className={className}
      />
    );
  }
  return <>{children(group.id)}</>;
}
