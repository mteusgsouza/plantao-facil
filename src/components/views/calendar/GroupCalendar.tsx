'use client';

import { addDays, addWeeks, format, startOfMonth, startOfWeek } from 'date-fns';
import { ChevronLeft, ChevronRight, Users } from 'lucide-react';
import { useState } from 'react';
import { MonthGrid } from '@/components/calendar/MonthGrid';
import { EmptyState } from '@/components/common/EmptyState';
import { PageHeader } from '@/components/common/PageHeader';
import { Button } from '@/components/ui/button';
import { groupById, groupsForUser, staffingForDay } from '@/lib/mock/selectors';
import { useMockStore } from '@/lib/mock/store';
import { LEVEL_TONE, TONES } from '@/lib/ui/colors';
import { cn } from '@/lib/utils';
import { Legend } from './Legend';
import { Segmented, ViewSkeleton } from './shared';
import { DayRoster } from './WeekRoster';

type View = 'week' | 'month';

function WeekLabel({ start }: { start: Date }) {
  const end = addDays(start, 6);
  return (
    <span className="num text-sm font-medium">
      {format(start, 'dd/MM')} – {format(end, 'dd/MM')}
    </span>
  );
}

export function GroupCalendar() {
  const { hydrated, state, now, currentUserId, viewAs, activeGroupId, setActiveGroupId } = useMockStore();
  const [view, setView] = useState<View>('week');
  const [weekStart, setWeekStart] = useState(() => startOfWeek(now, { weekStartsOn: 1 }));
  const [month, setMonth] = useState(() => startOfMonth(now));
  const [selected, setSelected] = useState<Date>(() => now);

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

  return (
    <div>
      <PageHeader title={manager ? 'Escala' : 'Escala do grupo'} subtitle={group.name} />
      <div className="flex flex-col gap-4">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <Segmented<View>
            label="Visão"
            value={view}
            onChange={setView}
            options={[{ value: 'week', label: 'Semana' }, { value: 'month', label: 'Mês' }]}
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

        {view === 'week' ? (
          <>
            <div className="flex items-center justify-between">
              <Button variant="ghost" size="icon" className="size-11" aria-label="Semana anterior" onClick={() => setWeekStart((w) => addWeeks(w, -1))}>
                <ChevronLeft />
              </Button>
              <div className="flex items-center gap-2">
                <WeekLabel start={weekStart} />
                <Button variant="outline" size="sm" className="h-8" onClick={() => setWeekStart(startOfWeek(now, { weekStartsOn: 1 }))}>
                  Hoje
                </Button>
              </div>
              <Button variant="ghost" size="icon" className="size-11" aria-label="Próxima semana" onClick={() => setWeekStart((w) => addWeeks(w, 1))}>
                <ChevronRight />
              </Button>
            </div>
            <div className="grid gap-3 lg:grid-cols-2">
              {days.map((d) => (
                <DayRoster key={d.toISOString()} groupId={group.id} date={d} manager={manager} />
              ))}
            </div>
          </>
        ) : (
          <div className="grid gap-4 lg:grid-cols-[minmax(0,1.5fr)_minmax(0,1fr)] lg:items-start">
            <MonthGrid
              month={month}
              onMonthChange={setMonth}
              selected={selected}
              onSelectDay={setSelected}
              cellClassName="min-h-[3.5rem]"
              renderDay={(date) => {
                const st = staffingForDay(state, group.id, date);
                const tone = (l: 'ok' | 'warn' | 'critical') => (manager ? TONES[LEVEL_TONE[l]].text : 'text-muted-foreground');
                const dot = (l: 'ok' | 'warn' | 'critical') => (l === 'ok' ? null : <span className={cn('size-1.5 rounded-full', TONES[LEVEL_TONE[l]].dot)} aria-hidden />);
                if (st.day.count === 0 && st.night.count === 0 && st.day.min === 0) return null;
                return (
                  <>
                    <span className={cn('inline-flex items-center gap-0.5 text-[11px] num', tone(st.day.level))}>
                      {st.day.count}☀ {manager ? dot(st.day.level) : null}
                    </span>
                    <span className={cn('inline-flex items-center gap-0.5 text-[11px] num', tone(st.night.level))}>
                      {st.night.count}☾ {manager ? dot(st.night.level) : null}
                    </span>
                  </>
                );
              }}
            />
            <DayRoster groupId={group.id} date={selected} manager={manager} compact />
          </div>
        )}

        <Legend />
      </div>
    </div>
  );
}
