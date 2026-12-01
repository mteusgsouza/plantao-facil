import { addDays, format, startOfDay } from 'date-fns';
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

/** Instante local do dia `day` as `time` ('HH:mm'). */
export function atTime(day: Date, time: string) {
  const m = hhmm(time);
  return new Date(day.getFullYear(), day.getMonth(), day.getDate(), Math.floor(m / 60), m % 60);
}

/**
 * Ancoras possiveis ("turmas") de um ciclo para quem nao sabe a data: a fase i comeca no dia `today + i`
 * as `startTime`. No de fases = cycleHours/24 arredondado, minimo 2 (max. 10).
 */
export function cyclePhases(cycleHours: number, startTime: string, today: Date): Date[] {
  const n = Math.min(10, Math.max(2, Math.round(cycleHours / 24)));
  const base = startOfDay(today);
  return Array.from({ length: n }, (_, i) => atTime(addDays(base, i), startTime));
}

/**
 * Gera os plantoes de um padrao recorrente que se sobrepoem a janela [from, to). Nada e gerado antes de anchorStart.
 * - cycle: inicio_k = ancora + k * cycleHours.
 * - parity: todo dia do mes com a paridade certa (segue o dia do mes, nao o ciclo), as startTime.
 * - weekdays: nos dias da semana escolhidos, as startTime.
 */
export function generateShifts(pattern: SchedulePattern, group: Group, from: Date, to: Date): Shift[] {
  const anchor = new Date(pattern.anchorStart).getTime();
  const duty = pattern.dutyHours * HOUR;
  if (!(duty > 0)) return [];
  const make = (start: Date): Shift => ({
    id: shiftId(pattern.id, start),
    groupId: pattern.groupId,
    scheduleId: pattern.id,
    originalUserId: pattern.userId,
    assignedUserId: pattern.userId,
    startsAt: start.toISOString(),
    endsAt: new Date(start.getTime() + duty).toISOString(),
    period: periodFor(start, group),
    kind: 'regular',
    status: 'scheduled',
  });
  const out: Shift[] = [];

  if (pattern.kind === 'parity' || pattern.kind === 'weekdays') {
    const want = pattern.parity === 'even' ? 0 : 1;
    const days = new Set(pattern.weekdays ?? []);
    for (let d = addDays(startOfDay(from), -2); d < to; d = addDays(d, 1)) {
      const ok = pattern.kind === 'parity' ? d.getDate() % 2 === want : days.has(d.getDay());
      if (!ok) continue;
      const start = atTime(d, pattern.startTime);
      if (start.getTime() < anchor || start >= to || start.getTime() + duty <= from.getTime()) continue;
      out.push(make(start));
    }
    return out;
  }

  const cycle = pattern.cycleHours * HOUR;
  if (!(cycle > 0)) return [];
  // menor k >= 0 cujo plantao termina depois de `from`
  const kMin = Math.max(0, Math.ceil((from.getTime() - anchor - duty + 1) / cycle));
  for (let k = kMin; ; k++) {
    const startMs = anchor + k * cycle;
    if (startMs >= to.getTime()) break;
    out.push(make(new Date(startMs)));
  }
  return out;
}

/** Dias (00:00 locais) do intervalo [from, to). */
export function eachDay(from: Date, to: Date): Date[] {
  const out: Date[] = [];
  for (let d = new Date(from.getFullYear(), from.getMonth(), from.getDate()); d < to; d = addDays(d, 1)) out.push(d);
  return out;
}
