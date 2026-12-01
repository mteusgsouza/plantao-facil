import type { Absence, PersonalEvent, Shift } from '../types';

export interface AvailabilityState {
  shifts: Shift[];
  personalEvents: PersonalEvent[];
  absences?: Absence[];
}
export type UnavailableReason = 'overlap' | 'rest' | 'personal' | 'absence';
export type AvailabilityWarning = 'rest' | 'double';
export interface AvailabilityResult {
  ok: boolean;
  reason?: UnavailableReason;
  warnings?: AvailabilityWarning[];
}

const HOUR = 3_600_000;
const ms = (d: Date | string) => (typeof d === 'string' ? new Date(d) : d).getTime();
const overlaps = (a0: number, a1: number, b0: number, b1: number) => a0 < b1 && b0 < a1;
const WORKING = new Set(['scheduled', 'swapped']);

export interface AvailabilitySlot {
  userId: string;
  startsAt: Date | string;
  endsAt: Date | string;
}
export interface AvailabilityOptions {
  /** Descanso mínimo (h) entre plantões do grupo; gera o aviso 'rest'. Padrão 0 (sem aviso). */
  minRestHours?: number;
  /** Plantões a desconsiderar (ex.: o plantão que ele está cedendo na troca). */
  ignoreShiftIds?: string[];
}

function hasAbsenceConflict(
  slot: { userId: string; s: number; e: number },
  state: AvailabilityState,
  ignore: Set<string>,
) {
  return (state.absences ?? []).some((a) => {
    if (a.userId !== slot.userId) return false;
    const sh = state.shifts.find((x) => x.id === a.shiftId);
    return !!sh && !ignore.has(sh.id) && overlaps(slot.s, slot.e, ms(sh.startsAt), ms(sh.endsAt));
  });
}

function adjacencyWarnings(mine: Shift[], s: number, e: number, rest: number): AvailabilityWarning[] {
  const warnings: AvailabilityWarning[] = [];
  for (const x of mine) {
    const xs = ms(x.startsAt);
    const xe = ms(x.endsAt);
    const gap = xe <= s ? s - xe : xs >= e ? xs - e : Infinity;
    if (gap === 0) {
      if (!warnings.includes('double')) warnings.push('double');
    } else if (gap < rest && !warnings.includes('rest')) warnings.push('rest');
  }
  return warnings;
}

/**
 * O usuário pode cobrir [startsAt, endsAt)? Bloqueiam: sobreposição real de horário com plantão atribuído
 * a ele em QUALQUER grupo (scheduled/swapped), falta/atestado declarado e evento pessoal.
 * Plantões emendados (fim == início) são permitidos. Avisos (não bloqueiam): 'double' (emendado com outro
 * plantão, ex.: dia + noite) e 'rest' (intervalo > 0 e menor que `opts.minRestHours`).
 * Ordem de verificação: overlap, absence, personal.
 *
 * Assinatura: `isAvailable({ userId, startsAt, endsAt }, state, { minRestHours?, ignoreShiftIds? })`.
 */
export function isAvailable(
  slot: AvailabilitySlot,
  state: AvailabilityState,
  opts: AvailabilityOptions = {},
): AvailabilityResult {
  const { userId } = slot;
  const s = ms(slot.startsAt);
  const e = ms(slot.endsAt);
  const ignore = new Set(opts.ignoreShiftIds ?? []);
  const mine = state.shifts.filter((x) => x.assignedUserId === userId && WORKING.has(x.status) && !ignore.has(x.id));

  if (mine.some((x) => overlaps(s, e, ms(x.startsAt), ms(x.endsAt)))) return { ok: false, reason: 'overlap' };
  if (hasAbsenceConflict({ userId, s, e }, state, ignore)) return { ok: false, reason: 'absence' };
  if (state.personalEvents.some((ev) => ev.userId === userId && overlaps(s, e, ms(ev.startsAt), ms(ev.endsAt))))
    return { ok: false, reason: 'personal' };
  const warnings = adjacencyWarnings(mine, s, e, (opts.minRestHours ?? 0) * HOUR);
  return warnings.length ? { ok: true, warnings } : { ok: true };
}
