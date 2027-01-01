'use client';

import { endOfMonth, format, startOfMonth } from 'date-fns';
import { CalendarOff, CalendarPlus, Lock } from 'lucide-react';
import Link from 'next/link';
import { useState } from 'react';
import { EmptyState } from '@/components/common/EmptyState';
import { MonthSwitcher } from '@/components/common/MonthSwitcher';
import { PageHeader } from '@/components/common/PageHeader';
import { PageSkeleton } from '@/components/common/PageSkeleton';
import { RangeNotice } from '@/components/common/RangeNotice';
import { Button } from '@/components/ui/button';
import { personalEventsForUser } from '@/lib/mock/selectors';
import { useMockStore } from '@/lib/mock/store';
import { useShiftRange } from '@/lib/mock/useShiftRange';
import { TONES } from '@/lib/ui/colors';
import { cn } from '@/lib/utils';
import { groupEventsByDay } from './agenda-utils';
import { EventList } from './EventList';
import { GoogleMark } from './GoogleMark';
import { NewEventDialog } from './NewEventDialog';

function GoogleImportCard() {
  return (
    <aside data-slot="google-import-card" className="h-fit rounded-xl border bg-card p-3">
      <div className="flex items-start gap-3">
        <GoogleMark className="mt-0.5" />
        <div className="min-w-0 flex-1">
          <div className="font-medium">Google Agenda</div>
          <p className="mt-1 text-sm text-muted-foreground">
            Traga seus eventos do Google para cá: aparecem só para você e o app avisa quando baterem com um plantão.
            Eventos trazidos do Google não se editam aqui.
          </p>
          <Link
            href="/notificacoes/preferencias"
            className="mt-2 inline-flex min-h-11 items-center text-sm font-medium text-primary underline underline-offset-2"
          >
            Ligar ou desligar nas Preferências
          </Link>
        </div>
      </div>
    </aside>
  );
}

// `now` só é o relógio real depois de hidratar: o estado inicial (mês/dia) nasce no corpo, já hidratado.
export function AgendaView() {
  const { hydrated } = useMockStore();
  return hydrated ? <AgendaBody /> : <PageSkeleton />;
}

function AgendaBody() {
  const { state, now, currentUserId, removePersonalEvent } = useMockStore();
  const [month, setMonth] = useState(() => startOfMonth(now));
  const [open, setOpen] = useState(false);
  const status = useShiftRange(month, endOfMonth(month));

  const events = personalEventsForUser(state, currentUserId, startOfMonth(month), endOfMonth(month));
  const days = groupEventsByDay(events);
  const today = format(now, 'yyyy-MM-dd');
  const defaultDate = format(
    month.getMonth() === now.getMonth() && month.getFullYear() === now.getFullYear() ? now : month,
    'yyyy-MM-dd',
  );

  return (
    <div className="pb-6">
      <PageHeader
        title="Agenda pessoal"
        back="/mais"
        action={
          <Button className="h-10" onClick={() => setOpen(true)}>
            <CalendarPlus /> <span className="hidden sm:inline">Novo compromisso</span>
            <span className="sm:hidden">Novo</span>
          </Button>
        }
      />

      <div className={cn('mb-4 flex items-start gap-2 rounded-xl border p-3 text-sm', TONES.personal.soft)}>
        <Lock className="mt-0.5 size-4 shrink-0" aria-hidden />
        <p>
          Só você vê seus compromissos, nem o gerente. Eles ficam guardados na sua conta e nunca bloqueiam nada: o app
          só avisa você.
        </p>
      </div>

      <MonthSwitcher month={month} onChange={setMonth} />
      <RangeNotice status={status} className="mb-3" />

      <div className="grid gap-4 md:grid-cols-[1fr_20rem]">
        <div>
          {events.length === 0 && status === 'ready' ? (
            <EmptyState
              icon={CalendarOff}
              title="Nenhum compromisso neste mês"
              description="Adicione consultas, cursos ou folgas: o app avisa você se algo cair no mesmo horário de uma troca ou extra."
              action={<Button onClick={() => setOpen(true)}>Novo compromisso</Button>}
            />
          ) : (
            <EventList days={days} today={today} onRemove={removePersonalEvent} />
          )}
        </div>
        <GoogleImportCard />
      </div>

      {open ? <NewEventDialog key={defaultDate} open={open} onOpenChange={setOpen} defaultDate={defaultDate} /> : null}
    </div>
  );
}
