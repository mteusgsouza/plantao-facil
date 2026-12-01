'use client';

import Link from 'next/link';
import { addDays, endOfWeek, parseISO, startOfMonth, startOfWeek, endOfMonth, endOfDay } from 'date-fns';
import { CalendarPlus } from 'lucide-react';
import { useMemo, useState } from 'react';
import { AgendaList } from '@/components/calendar/AgendaList';
import { MonthGrid } from '@/components/calendar/MonthGrid';
import { PageHeader } from '@/components/common/PageHeader';
import { DoubleBadge, useMyDoubles } from '@/components/shift/DoubleInfo';
import { ShiftCard } from '@/components/shift/ShiftCard';
import { ShiftChip, ShiftPairChip } from '@/components/shift/ShiftChip';
import { buttonVariants } from '@/components/ui/button';
import { Sheet, SheetContent, SheetHeader, SheetTitle } from '@/components/ui/sheet';
import { formatHour } from '@/lib/format';
import { doubleFor } from '@/lib/schedule/doubles';
import { groupsForUser, personalEventsForUser, shiftsForUser } from '@/lib/mock/selectors';
import { useMockStore } from '@/lib/mock/store';
import type { PersonalEvent, Shift } from '@/lib/types';
import { groupColorVars, PERSONAL_COLOR, TONES } from '@/lib/ui/colors';
import { cn } from '@/lib/utils';
import { DayPanel } from './DayPanel';
import { ExtraInvites } from './ExtraInvites';
import { Legend } from './Legend';
import { NextShiftCard } from './NextShiftCard';
import { Segmented, useIsDesktop, ViewSkeleton } from './shared';

type View = 'month' | 'list';
type Item = { kind: 'shift'; shift: Shift } | { kind: 'event'; event: PersonalEvent };

const dayKey = (d: Date | string) => {
  const x = typeof d === 'string' ? parseISO(d) : d;
  return `${x.getFullYear()}-${x.getMonth()}-${x.getDate()}`;
};

export function MyCalendar() {
  const { hydrated, state, now, currentUserId } = useMockStore();
  const isDesktop = useIsDesktop();
  const [view, setView] = useState<View>('month');
  const [filter, setFilter] = useState<string>('all');
  const [month, setMonth] = useState(() => startOfMonth(now));
  const [selected, setSelected] = useState<Date>(() => now);
  const [sheetOpen, setSheetOpen] = useState(false);

  const doubles = useMyDoubles();
  const groups = groupsForUser(state, currentUserId);
  const groupOf = (id: string) => state.groups.find((g) => g.id === id);
  const groupFilter = filter === 'all' || groups.some((g) => g.id === filter) ? filter : 'all';
  const missingPattern = groups.filter((g) => !state.patterns.some((p) => p.userId === currentUserId && p.groupId === g.id && p.active));

  const { shiftsByDay, eventsByDay } = useMemo(() => {
    const from = startOfWeek(month, { weekStartsOn: 1 });
    const to = endOfWeek(endOfMonth(month), { weekStartsOn: 1 });
    const sm = new Map<string, Shift[]>();
    for (const s of shiftsForUser(state, currentUserId, from, to, groupFilter === 'all' ? undefined : groupFilter)) {
      const k = dayKey(s.startsAt);
      sm.set(k, [...(sm.get(k) ?? []), s]);
    }
    const em = new Map<string, PersonalEvent[]>();
    for (const e of personalEventsForUser(state, currentUserId, from, to)) {
      const k = dayKey(e.startsAt);
      em.set(k, [...(em.get(k) ?? []), e]);
    }
    return { shiftsByDay: sm, eventsByDay: em };
  }, [state, currentUserId, month, groupFilter]);

  const listItems = useMemo<Item[]>(() => {
    const to = endOfDay(addDays(now, 30));
    const gid = groupFilter === 'all' ? undefined : groupFilter;
    const shifts = shiftsForUser(state, currentUserId, now, to, gid).map<Item>((shift) => ({ kind: 'shift', shift }));
    const events = personalEventsForUser(state, currentUserId, now, to).map<Item>((event) => ({ kind: 'event', event }));
    return [...shifts, ...events];
  }, [state, currentUserId, now, groupFilter]);

  if (!hydrated) return <ViewSkeleton />;

  const selShifts = shiftsByDay.get(dayKey(selected)) ?? [];
  const selEvents = eventsByDay.get(dayKey(selected)) ?? [];
  const panel = <DayPanel date={selected} shifts={selShifts} events={selEvents} />;

  return (
    <div>
      <PageHeader title="Meu calendário" subtitle="Seus plantões em todos os grupos" />
      <div className="flex flex-col gap-4">
        <NextShiftCard />
        <ExtraInvites />

        {missingPattern.map((g) => (
          <div key={g.id} className="flex items-center justify-between gap-3 rounded-xl border border-dashed p-3 text-sm">
            <span>Você ainda não cadastrou sua escala em <strong>{g.name}</strong>.</span>
            <Link href="/escala/nova" className={cn(buttonVariants({ size: 'sm' }), 'h-11 shrink-0 px-3 sm:h-8')}>
              Cadastrar escala
            </Link>
          </div>
        ))}

        <div className="flex flex-wrap items-center justify-between gap-2">
          <Segmented<View>
            label="Visão"
            value={view}
            onChange={setView}
            options={[{ value: 'month', label: 'Mês' }, { value: 'list', label: 'Lista' }]}
          />
          {groups.length > 1 ? (
            <Segmented<string>
              label="Filtro de grupo"
              value={groupFilter}
              onChange={setFilter}
              options={[{ value: 'all', label: 'Todos' }, ...groups.map((g) => ({ value: g.id, label: g.name, dotColor: groupColorVars(g.color).strong }))]}
            />
          ) : null}
        </div>

        {view === 'month' ? (
          <div className="grid gap-4 md:grid-cols-[minmax(0,1.6fr)_minmax(0,1fr)] md:items-start">
            <MonthGrid
              month={month}
              onMonthChange={setMonth}
              selected={selected}
              onSelectDay={(d) => {
                setSelected(d);
                if (!isDesktop) setSheetOpen(true);
              }}
              getDayMarks={(date) => {
                const k = dayKey(date);
                const marks: { key: string; color: string; label: string }[] = [];
                const seen = new Set<string>();
                const active = (shiftsByDay.get(k) ?? []).filter((s) => s.status !== 'cancelled');
                // um segmento por plantão (cor do grupo); o rótulo acessível vai no 1º segmento de cada grupo
                for (const s of active) {
                  const g = groupOf(s.groupId);
                  if (!g) continue;
                  const n = active.filter((x) => x.groupId === g.id).length;
                  const first = !seen.has(g.id);
                  seen.add(g.id);
                  marks.push({ key: s.id, color: groupColorVars(g.color).strong, label: first ? `${n} ${n === 1 ? 'plantão' : 'plantões'} na ${g.name}` : '' });
                }
                if (eventsByDay.get(k)?.length) marks.push({ key: 'personal', color: PERSONAL_COLOR, label: 'Compromisso pessoal' });
                return marks;
              }}
              renderDay={(date) => {
                const k = dayKey(date);
                const ss = shiftsByDay.get(k) ?? [];
                const dayS = ss.filter((s) => s.period === 'day');
                const nightS = ss.filter((s) => s.period === 'night');
                const startOf = (s: Shift) => {
                  const g = state.groups.find((x) => x.id === s.groupId);
                  return s.period === 'day' ? g?.dayStart : g?.nightStart;
                };
                const double = dayS.length > 0 && nightS.length > 0;
                const rest = double ? ss.length - 2 : ss.length - 1;
                const dbl = ss.map((x) => doubleFor(x.id, doubles)).find(Boolean);
                const pairDbl = double ? doubleFor(dayS[0].id, doubles) : undefined;
                return (
                  <>
                    {dbl ? <DoubleBadge variant="cell" hours={dbl.hours} /> : null}
                    {double ? (
                      <ShiftPairChip doubleHours={pairDbl && (pairDbl.first.id === nightS[0].id || pairDbl.second.id === nightS[0].id) ? pairDbl.hours : undefined} shifts={[dayS[0], nightS[0]]} colorBy="group" groupColors={[groupOf(dayS[0].groupId)?.color ?? 'teal', groupOf(nightS[0].groupId)?.color ?? 'teal']} className="w-fit" />
                    ) : ss[0] ? (
                      <ShiftChip shift={ss[0]} label="cell" colorBy="group" groupColor={groupOf(ss[0].groupId)?.color} defaultStart={startOf(ss[0])} className="w-fit" />
                    ) : null}
                    {rest > 0 ? <span className="text-[10px] text-muted-foreground num">+{rest}</span> : null}
                  </>
                );
              }}
            />
            {isDesktop ? <div className="rounded-xl border bg-card p-4">{panel}</div> : null}
          </div>
        ) : (
          <AgendaList<Item>
            items={listItems}
            getDate={(it) => (it.kind === 'shift' ? it.shift.startsAt : it.event.startsAt)}
            getKey={(it) => (it.kind === 'shift' ? it.shift.id : it.event.id)}
            today={now}
            empty={
              <div className="rounded-xl border border-dashed p-6 text-center text-sm text-muted-foreground">
                Nenhum plantão nos próximos 30 dias.
              </div>
            }
            renderItem={(it) =>
              it.kind === 'shift' ? (
                <ShiftCard shift={it.shift} href={`/plantao/${it.shift.id}`} showCoworkers />
              ) : (
                <div className={cn('flex items-center gap-3 rounded-xl border p-3 text-sm', TONES.personal.soft)}>
                  <span className={cn('size-2.5 shrink-0 rounded-full', TONES.personal.dot)} aria-hidden />
                  <span className="min-w-0 flex-1 truncate font-medium">{it.event.title}</span>
                  <span className="num text-xs">{it.event.allDay ? 'dia todo' : formatHour(it.event.startsAt)}</span>
                </div>
              )
            }
          />
        )}

        {view === 'list' ? (
          <Link href="/agenda" className={cn(buttonVariants({ variant: 'outline' }), 'h-11')}>
            <CalendarPlus aria-hidden /> Adicionar compromisso
          </Link>
        ) : null}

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
