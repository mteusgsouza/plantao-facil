'use client';

import { addDays, addWeeks, format, startOfMonth, startOfWeek } from 'date-fns';
import { ChevronLeft, ChevronRight, Moon, Sun, Users } from 'lucide-react';
import { useState } from 'react';
import { AvatarStack } from '@/components/common/AvatarStack';
import { MonthGrid } from '@/components/calendar/MonthGrid';
import { EmptyState } from '@/components/common/EmptyState';
import { PageHeader } from '@/components/common/PageHeader';
import { Button } from '@/components/ui/button';
import { Sheet, SheetContent, SheetHeader, SheetTitle } from '@/components/ui/sheet';
import { formatDayLong } from '@/lib/format';
import { groupById, groupsForUser } from '@/lib/mock/selectors';
import { useMockStore } from '@/lib/mock/store';
import { LEVEL_TONE, TONES } from '@/lib/ui/colors';
import { cn } from '@/lib/utils';
import { rosterForDay, stackUser } from './groupData';
import { Legend } from './Legend';
import { Segmented, ViewSkeleton } from './shared';
import { DayRoster, WeekGrid, WeekList } from './WeekRoster';

type View = 'day' | 'week' | 'month';

function Nav({ label, onPrev, onNext, onToday, prevLabel, nextLabel }: { label: string; onPrev: () => void; onNext: () => void; onToday: () => void; prevLabel: string; nextLabel: string }) {
  return (
    <div className="flex items-center justify-between">
      <Button variant="ghost" size="icon" className="size-11" aria-label={prevLabel} onClick={onPrev}>
        <ChevronLeft />
      </Button>
      <div className="flex items-center gap-2">
        <span className="num text-sm font-medium capitalize">{label}</span>
        <Button variant="outline" size="sm" className="h-8" onClick={onToday}>
          Hoje
        </Button>
      </div>
      <Button variant="ghost" size="icon" className="size-11" aria-label={nextLabel} onClick={onNext}>
        <ChevronRight />
      </Button>
    </div>
  );
}

export function GroupCalendar() {
  const { hydrated, state, now, currentUserId, viewAs, activeGroupId, setActiveGroupId } = useMockStore();
  const [view, setView] = useState<View>('week');
  const [weekStart, setWeekStart] = useState(() => startOfWeek(now, { weekStartsOn: 1 }));
  const [month, setMonth] = useState(() => startOfMonth(now));
  const [selected, setSelected] = useState<Date>(() => now);
  const [sheetOpen, setSheetOpen] = useState(false);

  if (!hydrated) return <ViewSkeleton rows={4} />;

  const groups = groupsForUser(state, currentUserId);
  const group = groupById(state, activeGroupId) ?? groups[0];
  if (!group) {
    return (
      <div>
        <PageHeader title="Escala do grupo" />
        <EmptyState icon={Users} title="Você não participa de nenhum grupo" description="Peça um convite ao gerente do grupo." />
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
    <div>
      <PageHeader title={manager ? 'Escala' : 'Escala do grupo'} subtitle={group.name} />
      <div className="flex flex-col gap-4">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <Segmented<View>
            label="Visão"
            value={view}
            onChange={setView}
            options={[{ value: 'day', label: 'Dia' }, { value: 'week', label: 'Semana' }, { value: 'month', label: 'Mês' }]}
          />
          {groups.length > 1 ? (
            <Segmented<string>
              label="Grupo"
              value={group.id}
              onChange={setActiveGroupId}
              options={groups.map((g) => ({ value: g.id, label: g.name }))}
            />
          ) : null}
        </div>

        {view === 'day' ? (
          <>
            <Nav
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
            <Nav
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
            renderDay={(date) => {
              const r = rosterForDay(state, group.id, date, currentUserId);
              if (r.day.staffing.count === 0 && r.night.staffing.count === 0 && r.day.staffing.min === 0) return null;
              const lvl = (l: 'ok' | 'warn' | 'critical') => (manager ? TONES[LEVEL_TONE[l]].text : 'text-muted-foreground');
              const dot = (l: 'ok' | 'warn' | 'critical') =>
                manager && l !== 'ok' ? <span className={cn('size-1.5 rounded-full', TONES[LEVEL_TONE[l]].dot)} aria-hidden /> : null;
              return (
                <>
                  <div className="flex flex-col gap-0.5 md:hidden">
                    {(['day', 'night'] as const).map((p) => (
                      <span key={p} className={cn('inline-flex items-center gap-0.5 text-[11px] num', lvl(r[p].staffing.level))}>
                        {r[p].staffing.count}
                        {p === 'day' ? '☀' : '☾'} {dot(r[p].staffing.level)}
                      </span>
                    ))}
                  </div>
                  <div className="hidden flex-col gap-1 md:flex">
                    {(['day', 'night'] as const).map((p) => {
                      const Icon = p === 'day' ? Sun : Moon;
                      return (
                        <div key={p} className="flex items-center gap-1">
                          <Icon className={cn('size-3 shrink-0', p === 'day' ? 'text-day-fg' : 'text-night-fg')} aria-hidden />
                          <AvatarStack
                            users={r[p].people.map(stackUser)}
                            max={3}
                            size="xs"
                            highlightIds={[currentUserId]}
                            mutedIds={r[p].people.filter((x) => x.absent).map((x) => x.user?.id ?? '')}
                          />
                          {dot(r[p].staffing.level)}
                        </div>
                      );
                    })}
                  </div>
                </>
              );
            }}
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
