'use client';

import { endOfMonth, startOfMonth } from 'date-fns';
import { CalendarX, Share2 } from 'lucide-react';
import { useState } from 'react';
import { toast } from 'sonner';
import { EmptyState } from '@/components/common/EmptyState';
import { MonthSwitcher } from '@/components/common/MonthSwitcher';
import { PageHeader } from '@/components/common/PageHeader';
import { PageSkeleton } from '@/components/common/PageSkeleton';
import { RangeNotice } from '@/components/common/RangeNotice';
import { ShiftCard } from '@/components/shift/ShiftCard';
import { Button } from '@/components/ui/button';
import { formatMonth } from '@/lib/format';
import { groupsForUser, monthlyStats, shiftsForUser } from '@/lib/mock/selectors';
import { useMockStore } from '@/lib/mock/store';
import { useShiftRange } from '@/lib/mock/useShiftRange';
import { DayNightSplit } from './DayNightSplit';
import { SegmentedControl } from '@/components/common/SegmentedControl';
import { MonthStatsGrid } from './MonthStatsGrid';

// `now` só é o relógio real depois de hidratar: o estado inicial (mês/dia) nasce no corpo, já hidratado.
export function MyMonthView() {
  const { hydrated } = useMockStore();
  return hydrated ? <MyMonthBody /> : <PageSkeleton rows={4} />;
}

function MyMonthBody() {
  const { state, now, currentUserId } = useMockStore();
  const [month, setMonth] = useState(() => startOfMonth(now));
  const [groupId, setGroupId] = useState<string | undefined>(undefined);
  const groups = groupsForUser(state, currentUserId);
  const stats = monthlyStats(state, { userId: currentUserId, groupId, month, now });
  const a = startOfMonth(month);
  const b = endOfMonth(month);
  const status = useShiftRange(a, b);
  const shifts = shiftsForUser(state, currentUserId, { from: a, to: b, groupId }).filter(
    (s) => new Date(s.startsAt) >= a,
  );
  const working = shifts.filter((s) => s.status === 'scheduled' || s.status === 'swapped');
  const day = working.filter((s) => s.period === 'day').length;

  const chips = [
    { value: 'all', label: 'Todos' },
    ...groups.map((g) => ({
      value: g.id,
      label: g.name.replace(' Adulto', '').replace('Pronto-Socorro', 'PS'),
    })),
  ];

  const share = () =>
    toast.success('Resumo copiado para compartilhar', {
      description: `${formatMonth(month)}: ${stats.scheduled} plantões, ${stats.hours} h`,
    });

  return (
    <div className="pb-6">
      <PageHeader
        title="Meu mês"
        action={
          <Button variant="outline" className="h-10" onClick={share}>
            <Share2 /> <span className="hidden sm:inline">Compartilhar resumo</span>
            <span className="sm:hidden">Compartilhar</span>
          </Button>
        }
      />

      <MonthSwitcher month={month} onChange={setMonth} />
      <SegmentedControl
        variant="chips"
        label="Filtrar por grupo"
        className="mb-4"
        options={chips}
        value={groupId ?? 'all'}
        onChange={(v) => setGroupId(v === 'all' ? undefined : v)}
      />
      <RangeNotice status={status} className="mb-4" />
      <MonthStatsGrid stats={stats} />
      <DayNightSplit className="mt-5" day={day} night={working.length - day} />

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
        ) : status === 'ready' ? (
          <EmptyState
            icon={CalendarX}
            title="Sem plantões neste mês"
            description="Troque de mês ou de grupo para ver outros períodos."
          />
        ) : null}
      </section>
    </div>
  );
}
