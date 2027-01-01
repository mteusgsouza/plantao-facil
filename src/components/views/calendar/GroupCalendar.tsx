'use client';

import { addDays, addWeeks, endOfMonth, format, startOfMonth, startOfWeek } from 'date-fns';
import { Users } from 'lucide-react';
import { useState } from 'react';
import { MonthGrid } from '@/components/calendar/MonthGrid';
import { AddScheduleButton } from '@/components/common/AddScheduleButton';
import { EmptyState } from '@/components/common/EmptyState';
import { InviteDialog } from '@/components/common/InviteDialog';
import { PageHeader } from '@/components/common/PageHeader';
import { RangeNotice } from '@/components/common/RangeNotice';
import { Sheet, SheetContent, SheetHeader, SheetTitle } from '@/components/ui/sheet';
import { formatDayLong } from '@/lib/format';
import { groupById, teamGroupsForUser } from '@/lib/mock/selectors';
import { useMockStore } from '@/lib/mock/store';
import { useShiftRange } from '@/lib/mock/useShiftRange';
import { DayRoster } from './DayRoster';
import { GroupMonthCell } from './GroupMonthCell';
import { GroupNav } from './GroupNav';
import { Legend } from './Legend';
import { SegmentedControl } from '@/components/common/SegmentedControl';
import { ViewSkeleton } from './shared';
import { WeekGrid } from './WeekGrid';
import { WeekList } from './WeekList';

type View = 'day' | 'week' | 'month';

// `now` só é o relógio real depois de hidratar: o estado inicial (mês/dia) nasce no corpo, já hidratado.
export function GroupCalendar(props: React.ComponentProps<'div'>) {
  const { hydrated } = useMockStore();
  return hydrated ? <GroupCalendarBody {...props} /> : <ViewSkeleton rows={4} />;
}

/** Primeiro e último dia da visão aberta. */
function shownDays(view: View, at: { selected: Date; weekStart: Date; month: Date }): [Date, Date] {
  if (view === 'day') return [at.selected, at.selected];
  if (view === 'week') return [at.weekStart, addDays(at.weekStart, 6)];
  return [at.month, endOfMonth(at.month)];
}

function GroupCalendarBody({ className, ...props }: React.ComponentProps<'div'>) {
  const { state, now, currentUserId, viewAs, activeGroupId, setActiveGroupId } = useMockStore();
  const [view, setView] = useState<View>('week');
  const [weekStart, setWeekStart] = useState(() => startOfWeek(now, { weekStartsOn: 1 }));
  const [month, setMonth] = useState(() => startOfMonth(now));
  const [selected, setSelected] = useState<Date>(() => now);
  const [sheetOpen, setSheetOpen] = useState(false);
  const status = useShiftRange(...shownDays(view, { selected, weekStart, month }));

  const groups = teamGroupsForUser(state, currentUserId);
  const group = groupById(state, activeGroupId) ?? groups[0];
  if (!group) {
    return (
      <div>
        <PageHeader title="Escala do grupo" />
        <EmptyState
          icon={Users}
          title="Você não participa de nenhum grupo"
          description="Entre num grupo com o código do convite ou crie o seu. Escalas pessoais continuam só suas, e dá para ter várias ao mesmo tempo."
          action={<AddScheduleButton variant="default" />}
        />
      </div>
    );
  }
  const manager = viewAs === 'manager';
  const days = Array.from({ length: 7 }, (_, i) => addDays(weekStart, i));
  const openDay = (d: Date) => {
    setSelected(d);
    setView('day');
  };

  return (
    <div data-slot="group-calendar" {...props} className={className}>
      <PageHeader
        title={manager ? 'Escala' : 'Escala do grupo'}
        subtitle={group.name}
        action={<InviteDialog group={group} manager={manager} className="px-3" />}
      />
      <div className="flex flex-col gap-4">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <SegmentedControl<View>
            label="Visão"
            value={view}
            onChange={setView}
            options={[
              { value: 'day', label: 'Dia' },
              { value: 'week', label: 'Semana' },
              { value: 'month', label: 'Mês' },
            ]}
          />
          {groups.length > 1 ? (
            <SegmentedControl<string>
              label="Grupo"
              value={group.id}
              onChange={setActiveGroupId}
              options={groups.map((g) => ({ value: g.id, label: g.name }))}
            />
          ) : null}
        </div>

        <RangeNotice status={status} />
        {view === 'day' ? (
          <>
            <GroupNav
              label={formatDayLong(selected)}
              prevLabel="Dia anterior"
              nextLabel="Próximo dia"
              onPrev={() => setSelected((d) => addDays(d, -1))}
              onNext={() => setSelected((d) => addDays(d, 1))}
              onToday={() => setSelected(now)}
            />
            <DayRoster groupId={group.id} date={selected} manager={manager} />
          </>
        ) : null}

        {view === 'week' ? (
          <>
            <GroupNav
              label={`${format(weekStart, 'dd/MM')} – ${format(addDays(weekStart, 6), 'dd/MM')}`}
              prevLabel="Semana anterior"
              nextLabel="Próxima semana"
              onPrev={() => setWeekStart((w) => addWeeks(w, -1))}
              onNext={() => setWeekStart((w) => addWeeks(w, 1))}
              onToday={() => setWeekStart(startOfWeek(now, { weekStartsOn: 1 }))}
            />
            <WeekGrid groupId={group.id} days={days} manager={manager} onOpenDay={openDay} />
            <WeekList groupId={group.id} days={days} manager={manager} onOpenDay={openDay} />
          </>
        ) : null}

        {view === 'month' ? (
          <MonthGrid
            month={month}
            onMonthChange={setMonth}
            selected={selected}
            onSelectDay={(d) => {
              setSelected(d);
              setSheetOpen(true);
            }}
            cellClassName="min-h-[3.5rem] md:min-h-[6.5rem]"
            renderDay={(date) => <GroupMonthCell groupId={group.id} date={date} manager={manager} />}
          />
        ) : null}

        <Legend />
      </div>

      <Sheet open={sheetOpen && view === 'month'} onOpenChange={setSheetOpen}>
        <SheetContent side="bottom" className="max-h-[85dvh] overflow-y-auto rounded-t-2xl p-4">
          <SheetHeader className="sr-only">
            <SheetTitle>Escala do dia</SheetTitle>
          </SheetHeader>
          <DayRoster groupId={group.id} date={selected} manager={manager} />
        </SheetContent>
      </Sheet>
    </div>
  );
}
