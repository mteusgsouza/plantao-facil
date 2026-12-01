'use client';

import { addMonths, endOfMonth, startOfMonth } from 'date-fns';
import { Ban, CalendarCheck, CalendarClock, ChevronLeft, ChevronRight, Clock, CalendarX, Plus, Repeat, Share2, Stethoscope } from 'lucide-react';
import { useState } from 'react';
import { toast } from 'sonner';
import { EmptyState } from '@/components/common/EmptyState';
import { PageHeader } from '@/components/common/PageHeader';
import { StatTile } from '@/components/common/StatTile';
import { ShiftCard } from '@/components/shift/ShiftCard';
import { Button } from '@/components/ui/button';
import { PageSkeleton } from '@/components/views/swaps/PageSkeleton';
import { formatMonth } from '@/lib/format';
import { groupsForUser, monthlyStats, shiftsForUser } from '@/lib/mock/selectors';
import { useMockStore } from '@/lib/mock/store';
import { TONES } from '@/lib/ui/colors';
import { cn } from '@/lib/utils';

export function MyMonthView() {
  const { state, now, currentUserId, hydrated } = useMockStore();
  const [month, setMonth] = useState(() => startOfMonth(now));
  const [groupId, setGroupId] = useState<string | undefined>(undefined);
  if (!hydrated) return <PageSkeleton rows={4} />;

  const groups = groupsForUser(state, currentUserId);
  const stats = monthlyStats(state, currentUserId, groupId, month, now);
  const a = startOfMonth(month);
  const b = endOfMonth(month);
  const shifts = shiftsForUser(state, currentUserId, a, b, groupId).filter((s) => new Date(s.startsAt) >= a);
  const working = shifts.filter((s) => s.status === 'scheduled' || s.status === 'swapped');
  const day = working.filter((s) => s.period === 'day').length;
  const night = working.length - day;
  const dayPct = working.length ? Math.round((day / working.length) * 100) : 0;

  const chips: { id: string | undefined; label: string }[] = [{ id: undefined, label: 'Todos' }, ...groups.map((g) => ({ id: g.id, label: g.name.replace(' Adulto', '').replace('Pronto-Socorro', 'PS') }))];

  const share = () => toast.success('Resumo copiado para compartilhar', { description: `${formatMonth(month)}: ${stats.scheduled} plantões, ${stats.hours} h` });

  return (
    <div className="pb-6">
      <PageHeader
        title="Meu mês"
        action={
          <Button variant="outline" className="h-10" onClick={share}>
            <Share2 /> <span className="hidden sm:inline">Compartilhar resumo</span><span className="sm:hidden">Compartilhar</span>
          </Button>
        }
      />

      <div className="mb-3 flex items-center justify-between">
        <Button variant="ghost" size="icon" className="size-11" aria-label="Mês anterior" onClick={() => setMonth((m) => addMonths(m, -1))}>
          <ChevronLeft />
        </Button>
        <h2 className="font-display text-base font-bold capitalize">{formatMonth(month)}</h2>
        <Button variant="ghost" size="icon" className="size-11" aria-label="Próximo mês" onClick={() => setMonth((m) => addMonths(m, 1))}>
          <ChevronRight />
        </Button>
      </div>

      <div className="mb-4 flex flex-wrap gap-2" role="group" aria-label="Filtrar por grupo">
        {chips.map((c) => (
          <button
            key={c.label}
            type="button"
            aria-pressed={groupId === c.id}
            onClick={() => setGroupId(c.id)}
            className={cn(
              'min-h-11 rounded-full border px-4 text-sm font-medium outline-none focus-visible:ring-2 focus-visible:ring-ring',
              groupId === c.id ? 'border-primary bg-primary text-primary-foreground' : 'bg-card hover:bg-muted',
            )}
          >
            {c.label}
          </button>
        ))}
      </div>

      <div className="grid grid-cols-2 gap-2 sm:grid-cols-4">
        <StatTile label="Previstos" value={stats.scheduled} icon={CalendarClock} />
        <StatTile label="Realizados" value={stats.done} icon={CalendarCheck} hint={`${stats.doneHours} h`} />
        <StatTile label="Horas" value={stats.hours} icon={Clock} hint="previstas" />
        <StatTile label="Extras" value={stats.extras} icon={Plus} tone={stats.extras ? 'extra' : undefined} />
        <StatTile label="Trocas cedidas" value={stats.swapsGiven} icon={Repeat} tone={stats.swapsGiven ? 'swapped' : undefined} />
        <StatTile label="Trocas recebidas" value={stats.swapsReceived} icon={Repeat} tone={stats.swapsReceived ? 'swapped' : undefined} />
        <StatTile label="Faltas" value={stats.absences} icon={Ban} tone={stats.absences ? 'absent' : undefined} />
        <StatTile label="Atestados" value={stats.medicalCertificates} icon={Stethoscope} tone={stats.medicalCertificates ? 'medical' : undefined} />
      </div>

      <section className="mt-5 rounded-xl border bg-card p-3">
        <h3 className="mb-2 text-sm font-semibold">Diurno × noturno</h3>
        {working.length ? (
          <>
            <div className="flex h-3 overflow-hidden rounded-full bg-muted" role="img" aria-label={`${day} diurnos e ${night} noturnos`}>
              <div className={TONES.day.dot} style={{ width: `${dayPct}%` }} />
              <div className={TONES.night.dot} style={{ width: `${100 - dayPct}%` }} />
            </div>
            <div className="mt-2 flex justify-between text-xs num">
              <span className={cn('font-medium', TONES.day.text)}>Diurnos: {day}</span>
              <span className={cn('font-medium', TONES.night.text)}>Noturnos: {night}</span>
            </div>
          </>
        ) : (
          <p className="text-sm text-muted-foreground">Sem plantões no período.</p>
        )}
      </section>

      <section className="mt-5">
        <h3 className="mb-2 font-display text-base font-bold">Plantões do mês</h3>
        {shifts.length ? (
          <ul className="grid gap-2 md:grid-cols-2">
            {shifts.map((s) => (
              <li key={s.id}>
                <ShiftCard shift={s} href={`/plantao/${s.id}`} />
              </li>
            ))}
          </ul>
        ) : (
          <EmptyState icon={CalendarX} title="Sem plantões neste mês" description="Troque de mês ou de grupo para ver outros períodos." />
        )}
      </section>
    </div>
  );
}
