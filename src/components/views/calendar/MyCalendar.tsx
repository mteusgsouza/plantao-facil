'use client';

import { endOfMonth, endOfYear, isSameMonth, startOfMonth, startOfYear } from 'date-fns';
import { useMemo, useRef, useState } from 'react';
import { PageHeader } from '@/components/common/PageHeader';
import { PersonalOverlapNotices } from '@/components/personal/PersonalOverlapNotices';
import { RangeNotice } from '@/components/common/RangeNotice';
import { Sheet, SheetContent, SheetHeader, SheetTitle } from '@/components/ui/sheet';
import { patternRequestForUser } from '@/lib/mock/requestSelectors';
import { groupsForUser, isOnDutyIn, teamGroupsForUser } from '@/lib/mock/selectors';
import { useMockStore } from '@/lib/mock/store';
import { useShiftRange } from '@/lib/mock/useShiftRange';
import { CalendarToolbar, type CalendarView } from './CalendarToolbar';
import { DayPanel } from './DayPanel';
import { PendingActions } from './PendingActions';
import { PendingJoinNotices } from '@/components/common/PendingJoinNotice';
import { Legend } from './Legend';
import { MissingPatternNotice } from './MissingPatternNotice';
import { MyListSection } from './MyListSection';
import { MyMonthSection } from './MyMonthSection';
import { MyYearSection } from './MyYearSection';
import { dayKey, useMyCalendarData } from './myCalendarData';
import { NextShiftCard } from './NextShiftCard';
import { useIsDesktop, ViewSkeleton } from './shared';

// `now` só é o relógio real depois de hidratar: o estado inicial (mês/dia) nasce no corpo, já hidratado.
export function MyCalendar(props: React.ComponentProps<'div'>) {
  const { hydrated } = useMockStore();
  return hydrated ? <MyCalendarBody {...props} /> : <ViewSkeleton />;
}

function MyCalendarBody({ className, ...props }: React.ComponentProps<'div'>) {
  const { state, now, currentUserId } = useMockStore();
  const isDesktop = useIsDesktop();
  const [view, setView] = useState<CalendarView>('month');
  const [filter, setFilter] = useState<string>('all');
  const [month, setMonth] = useState(() => startOfMonth(now));
  const [selected, setSelected] = useState<Date>(() => now);
  const [sheetOpen, setSheetOpen] = useState(false);
  const toolbarRef = useRef<HTMLDivElement>(null);

  const groups = groupsForUser(state, currentUserId);
  const groupFilter = filter === 'all' || groups.some((g) => g.id === filter) ? filter : 'all';
  const missingPattern = teamGroupsForUser(state, currentUserId).filter(
    (g) =>
      isOnDutyIn(state, g.id, currentUserId) &&
      !state.patterns.some((p) => p.userId === currentUserId && p.groupId === g.id && p.active) &&
      !patternRequestForUser(state, currentUserId, g.id),
  );
  const shown = useMemo(
    () =>
      view === 'year'
        ? { from: startOfYear(month), to: endOfYear(month) }
        : { from: startOfMonth(month), to: endOfMonth(month) },
    [view, month],
  );
  const status = useShiftRange(shown.from, shown.to);
  const { shiftsByDay, eventsByDay, givenByDay, listItems } = useMyCalendarData(shown, groupFilter);
  // O painel do dia só conhece o mês mostrado: trocar de mês ou de ano leva o dia selecionado junto.
  const changeMonth = (m: Date) => {
    setMonth(m);
    setSelected(isSameMonth(m, now) ? now : m);
  };
  const openMonth = (m: Date) => {
    changeMonth(m);
    setView('month');
    // O ano é bem mais alto que o mês: sem rolar, a pessoa cairia no meio ou no fim da tela.
    toolbarRef.current?.scrollIntoView({ block: 'start' });
  };

  const panel = (
    <DayPanel
      date={selected}
      shifts={shiftsByDay.get(dayKey(selected)) ?? []}
      events={eventsByDay.get(dayKey(selected)) ?? []}
      given={givenByDay.get(dayKey(selected)) ?? []}
    />
  );

  return (
    <div data-slot="my-calendar" {...props} className={className}>
      <PageHeader title="Meu calendário" subtitle="Seus plantões em todos os grupos" />
      <div className="flex flex-col gap-4">
        <NextShiftCard />
        <PendingActions />

        <PendingJoinNotices />
        <PersonalOverlapNotices />
        {missingPattern.map((g) => (
          <MissingPatternNotice key={g.id} groupId={g.id} groupName={g.name} />
        ))}

        <CalendarToolbar
          ref={toolbarRef}
          className="scroll-mt-20"
          view={view}
          onViewChange={setView}
          groups={groups}
          groupFilter={groupFilter}
          onFilterChange={setFilter}
        />
        {view === 'list' ? null : <RangeNotice status={status} />}

        {view === 'month' ? (
          <MyMonthSection
            month={month}
            onMonthChange={changeMonth}
            selected={selected}
            onSelectDay={(d) => {
              setSelected(d);
              if (!isDesktop) setSheetOpen(true);
            }}
            shiftsByDay={shiftsByDay}
            eventsByDay={eventsByDay}
            givenByDay={givenByDay}
            aside={isDesktop ? <div className="rounded-xl border bg-card p-4">{panel}</div> : null}
          />
        ) : null}
        {view === 'year' ? (
          <MyYearSection
            year={month}
            onYearChange={changeMonth}
            onOpenMonth={openMonth}
            shiftsByDay={shiftsByDay}
            groupId={groupFilter === 'all' ? undefined : groupFilter}
          />
        ) : null}
        {view === 'list' ? <MyListSection items={listItems} /> : null}

        <Legend />
      </div>

      <Sheet open={sheetOpen && !isDesktop && view === 'month'} onOpenChange={setSheetOpen}>
        <SheetContent side="bottom" className="max-h-[85dvh] overflow-y-auto rounded-t-2xl p-4">
          <SheetHeader className="sr-only">
            <SheetTitle>Detalhes do dia</SheetTitle>
          </SheetHeader>
          {panel}
        </SheetContent>
      </Sheet>
    </div>
  );
}
