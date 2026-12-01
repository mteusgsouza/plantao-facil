'use client';

import { CalendarClock } from 'lucide-react';
import type { ComponentProps } from 'react';
import { toast } from 'sonner';
import { EmptyState } from '@/components/common/EmptyState';
import { PageHeader } from '@/components/common/PageHeader';
import { PageSkeleton } from '@/components/common/PageSkeleton';
import { scheduleOverview } from '@/lib/mock/scheduleSelectors';
import { useMockStore } from '@/lib/mock/store';
import { GroupScheduleCard } from './GroupScheduleCard';

/** "Minha escala" (`/escala`): escala atual por grupo, pedidos pendentes e onde pedir mudança. */
export function MyScheduleView(props: ComponentProps<'div'>) {
  const { hydrated, state, currentUserId, cancelPatternRequest } = useMockStore();
  if (!hydrated) return <PageSkeleton />;
  const rows = scheduleOverview(state, currentUserId);
  return (
    <div data-slot="my-schedule" {...props}>
      <PageHeader title="Minha escala" subtitle="Sua escala em cada grupo" back="/mais" />
      <p className="mb-4 text-sm text-muted-foreground">
        O gerente do grupo precisa aprovar a mudança. Até lá, sua escala atual continua valendo.
      </p>
      {rows.length === 0 ? (
        <EmptyState
          icon={CalendarClock}
          title="Você ainda não está em um grupo"
          description="Entre em um grupo para informar sua escala."
        />
      ) : (
        <ul className="grid gap-3 md:grid-cols-2">
          {rows.map((row) => (
            <GroupScheduleCard
              key={row.group.id}
              row={row}
              onCancelRequest={(id) => {
                cancelPatternRequest(id);
                toast.success('Pedido cancelado');
              }}
            />
          ))}
        </ul>
      )}
    </div>
  );
}
