'use client';

import { useState } from 'react';
import { addMonths, format, isSameDay, startOfDay, startOfMonth } from 'date-fns';
import { CheckCircle2, ChevronDown, Info } from 'lucide-react';
import { MonthGrid } from '@/components/calendar/MonthGrid';
import { ShiftChip } from '@/components/shift/ShiftChip';
import { periodLabel, weekdayAbbr } from '@/lib/format';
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
 * Gera os plantões do padrão proposto (até o início do mês +2) e confere cada um contra o estado do usuário
 * em TODOS os grupos. Os plantões futuros da escala ativa do mesmo grupo (que serão substituídos ao salvar)
 * são ignorados, para não acusar coincidência com o próprio padrão.
 */
export function computePreview(state: MockState, userId: string, group: Group, pattern: SchedulePattern, now: Date): PreviewResult {
  const from = startOfDay(now);
  const to = startOfMonth(addMonths(now, 2));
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
      text = `você também tem plantão${o ? ' no ' + groupName(o.groupId) : ' nesse horário'}`;
    } else if (r.reason === 'rest') {
      const o = mine.find((x) => (ms(x.endsAt) <= s0 && s0 - ms(x.endsAt) < rest * 3600000) || (ms(x.startsAt) >= e0 && ms(x.startsAt) - e0 < rest * 3600000));
      text = `intervalo menor que ${rest} h entre plantões${o ? ' (' + groupName(o.groupId) + ')' : ''}`;
    } else if (r.reason === 'personal') {
      text = 'você tem um compromisso na agenda';
    } else {
      text = 'há uma falta ou atestado registrado';
    }
    conflicts.push({ shift: sh, reason: r.reason, text });
  }
  return { shifts, conflicts, conflictIds: new Set(conflicts.map((c) => c.shift.id)) };
}

/** "05/12 — você também tem plantão no Pronto-Socorro" */
export function conflictLine(c: PreviewConflict) {
  const d = new Date(c.shift.startsAt);
  return `${format(d, 'dd/MM')} (${weekdayAbbr(d)}, ${periodLabel(c.shift.period).toLowerCase()}) — ${c.text}`;
}

export function SchedulePreview({ preview, now }: { preview: PreviewResult; now: Date }) {
  const [open, setOpen] = useState(false);
  const months = [startOfMonth(now), startOfMonth(addMonths(now, 1))];
  const renderDay = (date: Date) => {
    const todays = preview.shifts.filter((s) => isSameDay(new Date(s.startsAt), date));
    if (todays.length === 0) return null;
    return todays.map((s) => <ShiftChip key={s.id} shift={s} label="letter" className="self-start" />);
  };
  const n = preview.conflicts.length;

  return (
    <div className="space-y-4">
      <div className="grid gap-6 lg:grid-cols-2">
        {months.map((m) => (
          <MonthGrid key={m.toISOString()} defaultMonth={m} today={startOfDay(now)} renderDay={renderDay} cellClassName="min-h-[3.5rem]" />
        ))}
      </div>
      {n === 0 ? (
        <p role="status" className="flex items-center gap-2 rounded-xl border p-3 text-sm tone-ok">
          <CheckCircle2 className="size-4 shrink-0" aria-hidden />
          Nenhuma coincidência com outros compromissos nos próximos dois meses.
        </p>
      ) : (
        <div role="status" className="rounded-xl border tone-warn">
          <button type="button" aria-expanded={open} onClick={() => setOpen((o) => !o)}
            className="flex min-h-11 w-full items-center gap-2 p-3 text-left text-sm font-semibold outline-none focus-visible:ring-3 focus-visible:ring-ring/50">
            <Info className="size-4 shrink-0" aria-hidden />
            <span className="flex-1">{n === 1 ? '1 dia coincide com outros compromissos' : `${n} dias coincidem com outros compromissos`}</span>
            <ChevronDown className={cn('size-4 shrink-0 transition-transform', open && 'rotate-180')} aria-hidden />
          </button>
          <p className="px-3 pb-3 text-sm">Você pode confirmar mesmo assim e resolver com uma troca depois.</p>
          {open ? (
            <div className="px-3 pb-3 text-sm">
              <ul className="num space-y-1">
                {preview.conflicts.map((c) => (
                  <li key={c.shift.id}>{conflictLine(c)}</li>
                ))}
              </ul>
            </div>
          ) : null}
        </div>
      )}
    </div>
  );
}
