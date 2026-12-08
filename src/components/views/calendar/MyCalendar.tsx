'use client';

import Link from 'next/link';
import { startOfMonth } from 'date-fns';
import { CalendarPlus, Repeat } from 'lucide-react';
import { useState } from 'react';
import { PageHeader } from '@/components/common/PageHeader';
import { PersonalOverlapNotices } from '@/components/personal/PersonalOverlapNotices';
import { RegisterSwapDialog } from '@/components/personal/RegisterSwapDialog';
import { Button, buttonVariants } from '@/components/ui/button';
import { upcomingSwappableShifts } from '@/lib/personal/swaps';
import { Sheet, SheetContent, SheetHeader, SheetTitle } from '@/components/ui/sheet';
import { patternRequestForUser } from '@/lib/mock/requestSelectors';
import { groupsForUser, isOnDutyIn, teamGroupsForUser } from '@/lib/mock/selectors';
import { useMockStore } from '@/lib/mock/store';
import { groupColorVars } from '@/lib/ui/colors';
import { cn } from '@/lib/utils';
import { DayPanel } from './DayPanel';
import { PendingActions } from './PendingActions';
import { PendingJoinNotices } from '@/components/common/PendingJoinNotice';
import { Legend } from './Legend';
import { MissingPatternNotice } from './MissingPatternNotice';
import { MyCalendarList } from './MyCalendarList';
import { MyMonthSection } from './MyMonthSection';
import { dayKey, useMyCalendarData } from './myCalendarData';
import { NextShiftCard } from './NextShiftCard';
import { SegmentedControl } from '@/components/common/SegmentedControl';
import { useIsDesktop, ViewSkeleton } from './shared';

type View = 'month' | 'list';

// `now` só é o relógio real depois de hidratar: o estado inicial (mês/dia) nasce no corpo, já hidratado.
export function MyCalendar(props: React.ComponentProps<'div'>) {
  const { hydrated } = useMockStore();
  return hydrated ? <MyCalendarBody {...props} /> : <ViewSkeleton />;
}

function MyCalendarBody({ className, ...props }: React.ComponentProps<'div'>) {
  const { state, now, currentUserId } = useMockStore();
  const isDesktop = useIsDesktop();
  const [view, setView] = useState<View>('month');
  const [filter, setFilter] = useState<string>('all');
  const [month, setMonth] = useState(() => startOfMonth(now));
  const [selected, setSelected] = useState<Date>(() => now);
  const [sheetOpen, setSheetOpen] = useState(false);
  const [swapOpen, setSwapOpen] = useState(false);
  const canSwap = upcomingSwappableShifts(state, currentUserId, now).length > 0;

  const groups = groupsForUser(state, currentUserId);
  const groupFilter = filter === 'all' || groups.some((g) => g.id === filter) ? filter : 'all';
  const missingPattern = teamGroupsForUser(state, currentUserId).filter(
    (g) =>
      isOnDutyIn(state, g.id, currentUserId) &&
      !state.patterns.some((p) => p.userId === currentUserId && p.groupId === g.id && p.active) &&
      !patternRequestForUser(state, currentUserId, g.id),
  );
  const { shiftsByDay, eventsByDay, givenByDay, listItems } = useMyCalendarData(month, groupFilter);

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

        <div className="flex flex-wrap items-center justify-between gap-2">
          <SegmentedControl<View>
            label="Visão"
            value={view}
            onChange={setView}
            options={[
              { value: 'month', label: 'Mês' },
              { value: 'list', label: 'Lista' },
            ]}
          />
          {groups.length > 1 ? (
            <SegmentedControl<string>
              label="Filtro de grupo"
              value={groupFilter}
              onChange={setFilter}
              options={[
                { value: 'all', label: 'Todos' },
                ...groups.map((g) => ({ value: g.id, label: g.name, dotColor: groupColorVars(g.color).strong })),
              ]}
            />
          ) : null}
        </div>

        {view === 'month' ? (
          <MyMonthSection
            month={month}
            onMonthChange={setMonth}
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
        ) : (
          <>
            <MyCalendarList items={listItems} today={now} />
            <Link href="/agenda" className={cn(buttonVariants({ variant: 'outline' }), 'h-11')}>
              <CalendarPlus aria-hidden /> Adicionar compromisso
            </Link>
            {canSwap ? (
              <Button variant="outline" className="h-11" onClick={() => setSwapOpen(true)}>
                <Repeat aria-hidden /> Registrar troca
              </Button>
            ) : null}
            <RegisterSwapDialog open={swapOpen} onOpenChange={setSwapOpen} />
          </>
        )}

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
