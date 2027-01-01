'use client';

import { CalendarClock } from 'lucide-react';
import { useEffect, type ComponentProps } from 'react';
import { useRouter } from 'next/navigation';
import { toast } from 'sonner';
import { AddScheduleButton } from '@/components/common/AddScheduleButton';
import { EmptyState } from '@/components/common/EmptyState';
import { PageHeader } from '@/components/common/PageHeader';
import { PageSkeleton } from '@/components/common/PageSkeleton';
import { ContactsCard } from '@/components/personal/ContactsCard';
import { PersonalOverlapNotices } from '@/components/personal/PersonalOverlapNotices';
import { personalOverview, scheduleOverview } from '@/lib/mock/scheduleSelectors';
import { useMockStore } from '@/lib/mock/store';
import { MANY_SCHEDULES_NOTE } from '@/lib/schedule/addSchedule';
import { buildScheduleList, scheduleAnchor } from '@/lib/schedule/scheduleList';
import { useBusy } from '@/lib/ui/useBusy';
import { GroupScheduleCard } from './GroupScheduleCard';
import { PersonalScheduleCard } from './PersonalScheduleCard';

/** Destaca (`:target`) e rola até a escala pedida por `#escala-<id>` (a lista de Mais leva direto a ela). */
const CARD_CLASS = 'scroll-mt-4 target:ring-2 target:ring-primary';

function useScrollToHash(ready: boolean) {
  useEffect(() => {
    if (!ready) return;
    const id = window.location.hash.slice(1);
    if (id.startsWith('escala-')) document.getElementById(id)?.scrollIntoView({ block: 'center' });
  }, [ready]);
}

/** "Minhas escalas" (`/escala`): escalas de grupo e pessoais numa lista só, "Adicionar escala" e colegas de troca (G-06, P-09). */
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
  useScrollToHash(hydrated);
  if (!hydrated) return <PageSkeleton />;
  const items = buildScheduleList(state, currentUserId);
  const teamRows = new Map(scheduleOverview(state, currentUserId).map((r) => [r.group.id, r]));
  const personalRows = new Map(personalOverview(state, currentUserId).map((r) => [r.group.id, r]));
  const act = (call: () => Promise<{ ok: boolean; error?: string }>, done: string) =>
    void run(async () => {
      const r = await call();
      if (r.ok) toast.success(done);
      else toast.error(r.error ?? 'Não foi possível concluir.');
    });
  return (
    <div data-slot="my-schedule" {...props}>
      <PageHeader title="Minhas escalas" subtitle={MANY_SCHEDULES_NOTE} back="/mais" />
      <div className="flex flex-col gap-4">
        <PersonalOverlapNotices />
        {items.length === 0 ? (
          <EmptyState
            icon={CalendarClock}
            title="Nenhuma escala ainda"
            description="Cadastre a sua escala pessoal, entre num grupo com um código ou crie um grupo para a equipe."
          />
        ) : (
          <section data-slot="schedule-list" className="flex flex-col gap-3">
            {teamRows.size ? (
              <p className="text-sm text-muted-foreground">
                Nos grupos, o gerente precisa aprovar a mudança. Até lá, sua escala atual continua valendo.
              </p>
            ) : null}
            <ul className="grid gap-3 md:grid-cols-2">
              {items.map((item) => {
                const personal = personalRows.get(item.id);
                const team = teamRows.get(item.id);
                if (item.kind === 'personal' && personal)
                  return (
                    <PersonalScheduleCard
                      key={item.id}
                      id={scheduleAnchor(item.id)}
                      className={CARD_CLASS}
                      row={personal}
                      busy={busy}
                      onEnd={(id) => act(() => endPersonalSchedule(id), 'Próximos plantões tirados')}
                      onDelete={(id) => act(() => deletePersonalSchedule(id), 'Escala apagada')}
                    />
                  );
                return team ? (
                  <GroupScheduleCard
                    key={item.id}
                    id={scheduleAnchor(item.id)}
                    className={CARD_CLASS}
                    row={team}
                    onJoinDuty={(groupId) =>
                      void run(async () => {
                        const r = await setMyOnDuty(groupId, true);
                        if (r.ok) router.push(`/escala/nova?group=${groupId}`);
                        else toast.error(r.error ?? 'Não foi possível mudar.');
                      })
                    }
                    onCancelRequest={(id) => act(() => cancelPatternRequest(id), 'Pedido cancelado')}
                  />
                ) : null;
              })}
            </ul>
          </section>
        )}
        <AddScheduleButton variant={items.length ? 'outline' : 'default'} />
        <ContactsCard />
      </div>
    </div>
  );
}
