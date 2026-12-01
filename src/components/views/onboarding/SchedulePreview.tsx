'use client';

import { addMonths, format, isSameDay, startOfDay, startOfMonth } from 'date-fns';
import { AlertTriangle, CheckCircle2 } from 'lucide-react';
import { MonthGrid } from '@/components/calendar/MonthGrid';
import { ShiftChip } from '@/components/shift/ShiftChip';
import { formatMonth, periodLabel, weekdayAbbr } from '@/lib/format';
import { isAvailable, type UnavailableReason } from '@/lib/schedule/availability';
import { generateShifts } from '@/lib/schedule/generate';
import type { Group, MockState, SchedulePattern, Shift } from '@/lib/types';
import { cn } from '@/lib/utils';

export interface PreviewConflict {
  shift: Shift;
  reason: UnavailableReason;
  text: string;
}
export interface PreviewResult {
  shifts: Shift[];
  conflicts: PreviewConflict[];
  conflictIds: Set<string>;
}

const WORKING = new Set(['scheduled', 'swapped']);
const ms = (s: string) => new Date(s).getTime();

/**
 * Gera os plantões do padrão proposto (6 meses a partir do mês de `now`) e confere cada um contra o estado
 * do usuário em TODOS os grupos. Os plantões futuros da escala ativa do mesmo grupo (que serão substituídos
 * ao salvar) são ignorados, para não acusar conflito do próprio padrão.
 */
export function computePreview(state: MockState, userId: string, group: Group, anchorStart: Date, dutyHours: number, cycleHours: number, now: Date): PreviewResult {
  const pattern: SchedulePattern = {
    id: 'preview', userId, groupId: group.id, anchorStart: anchorStart.toISOString(), dutyHours, cycleHours, label: 'preview', active: true,
  };
  const from = startOfMonth(now);
  const to = startOfMonth(addMonths(now, 6));
  const shifts = generateShifts(pattern, group, from, to);

  const replaced = new Set(state.patterns.filter((p) => p.userId === userId && p.groupId === group.id && p.active).map((p) => p.id));
  const ignore = state.shifts
    .filter((s) => s.scheduleId && replaced.has(s.scheduleId) && s.status === 'scheduled' && ms(s.startsAt) >= now.getTime())
    .map((s) => s.id);
  const ignoreSet = new Set(ignore);
  const rest = group.minRestHours;
  const groupName = (id: string) => state.groups.find((g) => g.id === id)?.name ?? 'outro grupo';

  const conflicts: PreviewConflict[] = [];
  for (const sh of shifts) {
    if (ms(sh.startsAt) < now.getTime()) continue;
    const r = isAvailable(userId, sh.startsAt, sh.endsAt, state, rest, { ignoreShiftIds: ignore });
    if (r.ok || !r.reason) continue;
    const s0 = ms(sh.startsAt);
    const e0 = ms(sh.endsAt);
    const mine = state.shifts.filter((x) => x.assignedUserId === userId && WORKING.has(x.status) && !ignoreSet.has(x.id));
    let text = '';
    if (r.reason === 'overlap') {
      const o = mine.find((x) => s0 < ms(x.endsAt) && ms(x.startsAt) < e0);
      text = `você já tem plantão ${o ? 'no ' + groupName(o.groupId) : 'nesse horário'}`;
    } else if (r.reason === 'rest') {
      const o = mine.find((x) => (ms(x.endsAt) <= s0 && s0 - ms(x.endsAt) < rest * 3600000) || (ms(x.startsAt) >= e0 && ms(x.startsAt) - e0 < rest * 3600000));
      text = `descanso menor que ${rest} h${o ? ' (plantão no ' + groupName(o.groupId) + ')' : ''}`;
    } else if (r.reason === 'personal') {
      text = 'compromisso pessoal';
    } else {
      text = 'falta ou atestado registrado';
    }
    conflicts.push({ shift: sh, reason: r.reason, text });
  }
  return { shifts, conflicts, conflictIds: new Set(conflicts.map((c) => c.shift.id)) };
}

export function conflictLine(c: PreviewConflict) {
  const d = new Date(c.shift.startsAt);
  return `${format(d, 'dd/MM')} (${weekdayAbbr(d)}, ${periodLabel(c.shift.period).toLowerCase()}): ${c.text}`;
}

export function SchedulePreview({ preview, now, anchor }: { preview: PreviewResult; now: Date; anchor: Date }) {
  const months = [startOfMonth(now), startOfMonth(addMonths(now, 1))];
  const renderDay = (date: Date) => {
    const todays = preview.shifts.filter((s) => isSameDay(new Date(s.startsAt), date));
    if (todays.length === 0) return null;
    const bad = todays.some((s) => preview.conflictIds.has(s.id));
    return (
      <>
        {bad ? <span aria-hidden className="pointer-events-none absolute inset-0 bg-critical-soft/70 ring-2 ring-inset ring-critical" /> : null}
        {todays.map((s) => (
          <ShiftChip key={s.id} shift={s} label="letter" className={cn('relative self-start', preview.conflictIds.has(s.id) && 'border-critical')} />
        ))}
        {bad ? <AlertTriangle className="relative size-3 text-critical-fg" aria-label="Conflito" /> : null}
      </>
    );
  };
  const inFirstTwo = (d: string) => new Date(d) < startOfMonth(addMonths(now, 2));
  const shown = preview.conflicts.filter((c) => inFirstTwo(c.shift.startsAt));
  const n = shown.length;

  return (
    <div className="space-y-4">
      <div className="grid gap-6 lg:grid-cols-2">
        {months.map((m) => (
          <MonthGrid key={m.toISOString()} defaultMonth={m} today={startOfDay(now)} renderDay={renderDay} cellClassName="min-h-[3.5rem]" />
        ))}
      </div>
      {startOfDay(anchor) > startOfMonth(addMonths(now, 2)) ? (
        <p className="text-sm text-muted-foreground">O primeiro plantão cai depois de {formatMonth(addMonths(now, 1))}. Navegue pelo calendário para vê-lo.</p>
      ) : null}
      <div
        role="status"
        aria-live="polite"
        className={cn('rounded-xl border p-3', n > 0 ? 'tone-critical' : 'tone-ok')}
      >
        <p className="flex items-center gap-2 text-sm font-semibold">
          {n > 0 ? <AlertTriangle className="size-4" aria-hidden /> : <CheckCircle2 className="size-4" aria-hidden />}
          {n === 0 ? 'Nenhum conflito nos próximos dois meses' : n === 1 ? '1 conflito' : `${n} conflitos`}
        </p>
        {n > 0 ? (
          <ul className="num mt-2 space-y-1 text-sm">
            {shown.map((c) => (
              <li key={c.shift.id}>{conflictLine(c)}</li>
            ))}
          </ul>
        ) : null}
      </div>
    </div>
  );
}
