import type { Absence, PersonalEvent, Shift } from '../types';

export interface AvailabilityState {
  shifts: Shift[];
  personalEvents: PersonalEvent[];
  absences?: Absence[];
}
export type UnavailableReason = 'overlap' | 'rest' | 'personal' | 'absence';
export type AvailabilityWarning = 'rest' | 'double';
export interface AvailabilityResult { ok: boolean; reason?: UnavailableReason; warnings?: AvailabilityWarning[] }

const HOUR = 3_600_000;
const ms = (d: Date | string) => (typeof d === 'string' ? new Date(d) : d).getTime();
const overlaps = (a0: number, a1: number, b0: number, b1: number) => a0 < b1 && b0 < a1;
const WORKING = new Set(['scheduled', 'swapped']);

/**
 * O usuário pode cobrir [startsAt, endsAt)? Bloqueiam: sobreposição real de horário com plantão atribuído
 * a ele em QUALQUER grupo (scheduled/swapped), falta/atestado declarado e evento pessoal.
 * Plantões emendados (fim == início) são permitidos. Avisos (não bloqueiam): 'double' (emendado com outro
 * plantão, ex.: dia + noite) e 'rest' (intervalo > 0 e menor que `groupMinRestHours`).
 * Ordem de verificação: overlap, absence, personal.
 * `opts.ignoreShiftIds`: plantões a desconsiderar (ex.: o plantão que ele está cedendo na troca).
 */
export function isAvailable(
  userId: string,
  startsAt: Date | string,
  endsAt: Date | string,
  state: AvailabilityState,
  groupMinRestHours: number,
  opts?: { ignoreShiftIds?: string[] },
): AvailabilityResult {
  const s = ms(startsAt);
  const e = ms(endsAt);
  const rest = groupMinRestHours * HOUR;
  const ignore = new Set(opts?.ignoreShiftIds ?? []);
  const mine = state.shifts.filter(
    (x) => x.assignedUserId === userId && WORKING.has(x.status) && !ignore.has(x.id),
  );

  for (const x of mine) {
    if (overlaps(s, e, ms(x.startsAt), ms(x.endsAt))) return { ok: false, reason: 'overlap' };
  }
  for (const a of state.absences ?? []) {
    if (a.userId !== userId) continue;
    const sh = state.shifts.find((x) => x.id === a.shiftId);
    if (sh && !ignore.has(sh.id) && overlaps(s, e, ms(sh.startsAt), ms(sh.endsAt))) return { ok: false, reason: 'absence' };
  }
  for (const ev of state.personalEvents) {
    if (ev.userId === userId && overlaps(s, e, ms(ev.startsAt), ms(ev.endsAt))) return { ok: false, reason: 'personal' };
  }
  const warnings: AvailabilityWarning[] = [];
  for (const x of mine) {
    const xs = ms(x.startsAt);
    const xe = ms(x.endsAt);
    const gap = xe <= s ? s - xe : xs >= e ? xs - e : Infinity;
    if (gap === 0) {
      if (!warnings.includes('double')) warnings.push('double');
    } else if (gap < rest && !warnings.includes('rest')) warnings.push('rest');
  }
  return warnings.length ? { ok: true, warnings } : { ok: true };
}
