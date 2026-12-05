'use client';

import { CalendarClock } from 'lucide-react';
import type { ComponentProps } from 'react';
import { useRouter } from 'next/navigation';
import { toast } from 'sonner';
import { EmptyState } from '@/components/common/EmptyState';
import { PageHeader } from '@/components/common/PageHeader';
import { PageSkeleton } from '@/components/common/PageSkeleton';
import { Button } from '@/components/ui/button';
import { scheduleOverview } from '@/lib/mock/scheduleSelectors';
import { useMockStore } from '@/lib/mock/store';
import { useBusy } from '@/lib/ui/useBusy';
import { GroupScheduleCard } from './GroupScheduleCard';

/** "Minha escala" (`/escala`): escala atual por grupo, pedidos pendentes e onde pedir mudança. */
export function MyScheduleView(props: ComponentProps<'div'>) {
  const router = useRouter();
  const { hydrated, state, currentUserId, cancelPatternRequest, setMyOnDuty } = useMockStore();
  const { run } = useBusy();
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
          description="Entre em um grupo ou crie o seu para informar sua escala."
          action={
            <Button className="h-11 px-4" onClick={() => router.push('/onboarding')}>
              Entrar ou criar grupo
            </Button>
          }
        />
      ) : (
        <ul className="grid gap-3 md:grid-cols-2">
          {rows.map((row) => (
            <GroupScheduleCard
              key={row.group.id}
              row={row}
              onJoinDuty={(groupId) =>
                void run(async () => {
                  const r = await setMyOnDuty(groupId, true);
                  if (r.ok) router.push(`/escala/nova?group=${groupId}`);
                  else toast.error(r.error ?? 'Não foi possível mudar.');
                })
              }
              onCancelRequest={(id) =>
                void run(async () => {
                  const r = await cancelPatternRequest(id);
                  if (r.ok) toast.success('Pedido cancelado');
                  else toast.error(r.error ?? 'Não foi possível cancelar.');
                })
              }
            />
          ))}
        </ul>
      )}
    </div>
  );
}
