import { addDays, format } from 'date-fns';
import type { Group, Period, SchedulePattern, Shift } from '../types';

const HOUR = 3_600_000;

function hhmm(s: string) {
  const [h, m] = s.split(':').map(Number);
  return (h ?? 0) * 60 + (m ?? 0);
}

/** Período derivado da hora de início: dayStart <= início < nightStart => 'day', senão 'night'. */
export function periodFor(start: Date, group: Pick<Group, 'dayStart' | 'nightStart'>): Period {
  const m = start.getHours() * 60 + start.getMinutes();
  return m >= hhmm(group.dayStart) && m < hhmm(group.nightStart) ? 'day' : 'night';
}

export function shiftId(patternId: string, start: Date) {
  return `sh_${patternId}_${format(start, 'yyyyMMddHH')}`;
}

/**
 * Gera os plantões de um padrão recorrente que se sobrepõem à janela [from, to).
 * O ciclo começa em anchorStart (nada é gerado antes da âncora): início_k = âncora + k * cycleHours.
 */
export function generateShifts(pattern: SchedulePattern, group: Group, from: Date, to: Date): Shift[] {
  const anchor = new Date(pattern.anchorStart).getTime();
  const duty = pattern.dutyHours * HOUR;
  const cycle = pattern.cycleHours * HOUR;
  if (!(cycle > 0) || !(duty > 0)) return [];
  // menor k >= 0 cujo plantão termina depois de `from`
  const kMin = Math.max(0, Math.ceil((from.getTime() - anchor - duty + 1) / cycle));
  const out: Shift[] = [];
  for (let k = kMin; ; k++) {
    const startMs = anchor + k * cycle;
    if (startMs >= to.getTime()) break;
    const start = new Date(startMs);
    out.push({
      id: shiftId(pattern.id, start),
      groupId: pattern.groupId,
      scheduleId: pattern.id,
      originalUserId: pattern.userId,
      assignedUserId: pattern.userId,
      startsAt: start.toISOString(),
      endsAt: new Date(startMs + duty).toISOString(),
      period: periodFor(start, group),
      kind: 'regular',
      status: 'scheduled',
    });
  }
  return out;
}

/** Dias (00:00 locais) do intervalo [from, to). */
export function eachDay(from: Date, to: Date): Date[] {
  const out: Date[] = [];
  for (let d = new Date(from.getFullYear(), from.getMonth(), from.getDate()); d < to; d = addDays(d, 1)) out.push(d);
  return out;
}
