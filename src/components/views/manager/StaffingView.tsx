'use client';

import Link from 'next/link';
import { useMemo, useState } from 'react';
import { addDays, eachDayOfInterval, endOfMonth, format, startOfDay, startOfMonth } from 'date-fns';
import { AlertTriangle, CalendarCheck, Moon, Stethoscope, Sun, UserPlus } from 'lucide-react';
import { EmptyState } from '@/components/common/EmptyState';
import { PageHeader } from '@/components/common/PageHeader';
import { LevelBadge, ShiftStatusBadge } from '@/components/common/StatusBadge';
import { StatTile } from '@/components/common/StatTile';
import { UserAvatar } from '@/components/common/UserAvatar';
import { MonthGrid } from '@/components/calendar/MonthGrid';
import { buttonVariants } from '@/components/ui/button';
import { formatDayLong, formatDayShort, hhmmToMinutes } from '@/lib/format';
import { groupById, shiftsForGroupDay, staffingForDay, userById, type StaffingSlot } from '@/lib/mock/selectors';
import { useMockStore } from '@/lib/mock/store';
import { LEVEL_TONE, PERIOD_LABEL, TONES } from '@/lib/ui/colors';
import type { Period } from '@/lib/types';
import { cn } from '@/lib/utils';
import { ManagerGate } from './ManagerGate';

const PERIODS: Period[] = ['day', 'night'];
const dateKey = (d: Date) => format(d, 'yyyy-MM-dd');

function MiniBar({ period, slot }: { period: Period; slot: StaffingSlot }) {
  const Icon = period === 'day' ? Sun : Moon;
  const pct = slot.min ? Math.min(100, Math.round((slot.count / slot.min) * 100)) : 100;
  return (
    <div className="flex items-center gap-0.5" title={`${PERIOD_LABEL[period]}: ${slot.count}/${slot.min}`}>
      <Icon className="size-2.5 shrink-0 text-muted-foreground" aria-hidden />
      <div className="h-1.5 flex-1 overflow-hidden rounded-full bg-muted md:h-2">
        <div className={cn('h-full rounded-full', TONES[LEVEL_TONE[slot.level]].dot)} style={{ width: `${Math.max(pct, 6)}%` }} />
      </div>
      <span className="num hidden w-7 text-right text-[10px] text-muted-foreground md:inline">{slot.count}/{slot.min}</span>
    </div>
  );
}

function Body({ groupId }: { groupId: string }) {
  const { state, now } = useMockStore();
  const [month, setMonth] = useState(() => startOfMonth(now));
  const [selected, setSelected] = useState<Date | undefined>(undefined);
  const group = groupById(state, groupId)!;

  const days = useMemo(() => eachDayOfInterval({ start: startOfMonth(month), end: endOfMonth(month) }), [month]);

  const kpi = useMemo(() => {
    const c = { ok: 0, warn: 0, critical: 0 };
    for (const d of days) {
      const st = staffingForDay(state, groupId, d);
      c[st.day.level]++;
      c[st.night.level]++;
    }
    const a = startOfMonth(month).getTime();
    const b = endOfMonth(month).getTime();
    const extrasOpen = state.extras.filter((x) => {
      const t = new Date(x.startsAt).getTime();
      return x.groupId === groupId && t >= a && t <= b && x.invites.filter((i) => i.status === 'accepted').length < x.slots;
    }).length;
    const absences = state.shifts.filter((s) => {
      const t = new Date(s.startsAt).getTime();
      return s.groupId === groupId && t >= a && t <= b && (s.status === 'absent' || s.status === 'medical_leave');
    }).length;
    return { ...c, extrasOpen, absences };
  }, [state, groupId, days, month]);

  // Próximos turnos com falta de gente (a partir de agora, até 60 dias)
  const needy = useMemo(() => {
    const out: { date: Date; period: Period; slot: StaffingSlot }[] = [];
    const today = startOfDay(now);
    for (let i = 0; i < 60 && out.length < 8; i++) {
      const date = addDays(today, i);
      const st = staffingForDay(state, groupId, date);
      for (const p of PERIODS) {
        const startMin = hhmmToMinutes(p === 'day' ? group.dayStart : group.nightStart);
        const startAt = date.getTime() + startMin * 60000;
        if (startAt < now.getTime()) continue;
        if (st[p].level !== 'ok') out.push({ date, period: p, slot: st[p] });
      }
    }
    return out;
  }, [state, groupId, group, now]);

  return (
    <div>
      <PageHeader title="Lotação" subtitle={group.name} />
      <div className="grid grid-cols-2 gap-2 sm:grid-cols-5">
        <StatTile label="Turnos ok" value={kpi.ok} tone="ok" icon={CalendarCheck} />
        <StatTile label="Em alerta" value={kpi.warn} tone="warn" icon={AlertTriangle} />
        <StatTile label="Críticos" value={kpi.critical} tone="critical" icon={AlertTriangle} />
        <StatTile label="Extras abertos" value={kpi.extrasOpen} tone="extra" icon={UserPlus} />
        <StatTile label="Faltas e atestados" value={kpi.absences} tone="absent" icon={Stethoscope} className="col-span-2 sm:col-span-1" />
      </div>

      <div className="mt-4">
        <MonthGrid
          month={month}
          onMonthChange={(m) => { setMonth(m); setSelected(undefined); }}
          selected={selected}
          onSelectDay={setSelected}
          cellClassName="min-h-[3.75rem] md:min-h-24"
          renderDay={(date) => {
            const st = staffingForDay(state, groupId, date);
            return (
              <div className="mt-auto flex flex-col gap-1">
                <MiniBar period="day" slot={st.day} />
                <MiniBar period="night" slot={st.night} />
              </div>
            );
          }}
        />
        <p className="mt-2 flex flex-wrap items-center gap-x-3 gap-y-1 text-xs text-muted-foreground">
          {(['ok', 'warn', 'critical'] as const).map((l) => (
            <span key={l} className="flex items-center gap-1">
              <span className={cn('size-2 rounded-full', TONES[LEVEL_TONE[l]].dot)} />
              {l === 'ok' ? 'Completo' : l === 'warn' ? 'Falta 1' : 'Falta 2 ou mais'}
            </span>
          ))}
          <span className="flex items-center gap-1"><Sun className="size-3" /> diurno <Moon className="ml-1 size-3" /> noturno</span>
        </p>
      </div>

      {selected ? <DayPanel groupId={groupId} date={selected} /> : null}

      <section className="mt-6">
        <h2 className="font-display mb-2 text-base font-semibold">Próximos turnos com falta de gente</h2>
        {needy.length === 0 ? (
          <EmptyState icon={CalendarCheck} title="Tudo coberto" description="Nenhum turno abaixo do mínimo nos próximos 60 dias." />
        ) : (
          <ul className="space-y-2">
            {needy.map(({ date, period, slot }) => (
              <li key={`${dateKey(date)}-${period}`} className="flex flex-wrap items-center gap-3 rounded-xl border bg-card p-3">
                <span className={cn('flex size-9 shrink-0 items-center justify-center rounded-full', TONES[period].soft)}>
                  {period === 'day' ? <Sun className="size-4" /> : <Moon className="size-4" />}
                </span>
                <div className="min-w-0 flex-1">
                  <p className="num text-sm font-medium">{formatDayShort(date)} · {PERIOD_LABEL[period]}</p>
                  <p className="text-xs text-muted-foreground"><span className="num">{slot.count}/{slot.min}</span> escalados</p>
                </div>
                <LevelBadge level={slot.level} />
                <Link
                  href={`/gerente/extra?date=${dateKey(date)}&period=${period}`}
                  className={cn(buttonVariants({ variant: 'outline' }), 'h-11 px-3')}
                >
                  Convocar extra
                </Link>
              </li>
            ))}
          </ul>
        )}
      </section>
    </div>
  );
}

function DayPanel({ groupId, date }: { groupId: string; date: Date }) {
  const { state } = useMockStore();
  const st = staffingForDay(state, groupId, date);
  const shifts = shiftsForGroupDay(state, groupId, date);
  return (
    <section className="mt-4 rounded-xl border bg-card p-4" aria-live="polite">
      <h2 className="font-display text-base font-semibold capitalize">{formatDayLong(date)}</h2>
      <div className="mt-3 grid gap-4 md:grid-cols-2">
        {PERIODS.map((p) => {
          const list = shifts.filter((s) => s.period === p);
          const slot = st[p];
          return (
            <div key={p}>
              <div className="mb-2 flex items-center gap-2">
                {p === 'day' ? <Sun className="size-4 text-day-fg" /> : <Moon className="size-4 text-night-fg" />}
                <span className="text-sm font-medium">{PERIOD_LABEL[p]}</span>
                <span className="num text-sm text-muted-foreground">{slot.count}/{slot.min}</span>
                <LevelBadge level={slot.level} className="ml-auto" />
              </div>
              {list.length === 0 ? (
                <p className="text-sm text-muted-foreground">Ninguém escalado.</p>
              ) : (
                <ul className="space-y-1.5">
                  {list.map((s) => {
                    const u = userById(state, s.assignedUserId);
                    const struck = s.status === 'absent' || s.status === 'medical_leave' || s.status === 'cancelled';
                    return (
                      <li key={s.id} className="flex items-center gap-2 text-sm">
                        <UserAvatar user={u} size="sm" />
                        <span className={cn('min-w-0 flex-1 truncate', struck && 'text-muted-foreground line-through')}>{u?.name ?? 'Membro'}</span>
                        <ShiftStatusBadge status={s.status} kind={s.kind} />
                      </li>
                    );
                  })}
                </ul>
              )}
              {slot.level !== 'ok' ? (
                <Link
                  href={`/gerente/extra?date=${dateKey(date)}&period=${p}`}
                  className={cn(buttonVariants({ variant: 'outline' }), 'mt-3 h-11 w-full')}
                >
                  <UserPlus /> Convocar extra
                </Link>
              ) : null}
            </div>
          );
        })}
      </div>
    </section>
  );
}

export function StaffingView() {
  return <ManagerGate title="Lotação">{(groupId) => <Body key={groupId} groupId={groupId} />}</ManagerGate>;
}
