'use client';

import { CalendarClock, Plus } from 'lucide-react';
import Link from 'next/link';
import type { ComponentProps } from 'react';
import { useRouter } from 'next/navigation';
import { toast } from 'sonner';
import { EmptyState } from '@/components/common/EmptyState';
import { PageHeader } from '@/components/common/PageHeader';
import { PageSkeleton } from '@/components/common/PageSkeleton';
import { ContactsCard } from '@/components/personal/ContactsCard';
import { PersonalOverlapNotices } from '@/components/personal/PersonalOverlapNotices';
import { Button, buttonVariants } from '@/components/ui/button';
import { personalOverview, scheduleOverview } from '@/lib/mock/scheduleSelectors';
import { useMockStore } from '@/lib/mock/store';
import { useBusy } from '@/lib/ui/useBusy';
import { cn } from '@/lib/utils';
import { GroupScheduleCard } from './GroupScheduleCard';
import { PersonalScheduleCard } from './PersonalScheduleCard';

/** "Minha escala" (`/escala`): escalas pessoais (P-09), escala atual por grupo, pedidos pendentes e contatos. */
export function MyScheduleView(props: ComponentProps<'div'>) {
  const router = useRouter();
  const {
    hydrated,
    state,
    currentUserId,
    cancelPatternRequest,
    setMyOnDuty,
    endPersonalSchedule,
    deletePersonalSchedule,
  } = useMockStore();
  const { busy, run } = useBusy();
  if (!hydrated) return <PageSkeleton />;
  const rows = scheduleOverview(state, currentUserId);
  const personal = personalOverview(state, currentUserId);
  const act = (call: () => Promise<{ ok: boolean; error?: string }>, done: string) =>
    void run(async () => {
      const r = await call();
      if (r.ok) toast.success(done);
      else toast.error(r.error ?? 'Não foi possível concluir.');
    });
  return (
    <div data-slot="my-schedule" {...props}>
      <PageHeader title="Minha escala" subtitle="Suas escalas pessoais e as dos grupos" back="/mais" />
      <div className="flex flex-col gap-4">
        <PersonalOverlapNotices />
        <section data-slot="personal-schedules" className="flex flex-col gap-3">
          {personal.length ? (
            <ul className="grid gap-3 md:grid-cols-2">
              {personal.map((row) => (
                <PersonalScheduleCard
                  key={row.group.id}
                  row={row}
                  busy={busy}
                  onEnd={(id) => act(() => endPersonalSchedule(id), 'Escala encerrada')}
                  onDelete={(id) => act(() => deletePersonalSchedule(id), 'Escala excluída')}
                />
              ))}
            </ul>
          ) : null}
          <Link
            href="/escala/nova?personal=new"
            className={cn(buttonVariants({ variant: personal.length ? 'outline' : 'default' }), 'h-11')}
          >
            <Plus aria-hidden /> Nova escala pessoal
          </Link>
        </section>
        <ContactsCard />
        {rows.length === 0 ? (
          <EmptyState
            icon={CalendarClock}
            title="Trabalha em equipe?"
            description="Entre num grupo ou crie o seu para dividir a escala com a equipe."
            action={
              <Button className="h-11 px-4" onClick={() => router.push('/onboarding')}>
                Entrar ou criar grupo
              </Button>
            }
          />
        ) : (
          <>
            <p className="text-sm text-muted-foreground">
              O gerente do grupo precisa aprovar a mudança. Até lá, sua escala atual continua valendo.
            </p>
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
                  onCancelRequest={(id) => act(() => cancelPatternRequest(id), 'Pedido cancelado')}
                />
              ))}
            </ul>
          </>
        )}
      </div>
    </div>
  );
}
