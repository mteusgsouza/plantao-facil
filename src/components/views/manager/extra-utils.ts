import { isValid, parse, startOfMonth } from 'date-fns';
import { hhmmToMinutes, periodLabel } from '@/lib/format';
import { freeMembersFor, monthlyStats } from '@/lib/mock/selectors';
import { doubleHoursLabel, previewDouble } from '@/lib/schedule/doubles';
import type { ExtraInviteStatus, Group, MockState, Period } from '@/lib/types';
import type { Tone } from '@/lib/ui/colors';

export const INVITE_LABEL: Record<ExtraInviteStatus, string> = {
  accepted: 'Aceito',
  pending: 'Pendente',
  declined: 'Recusado',
};
export const INVITE_TONE: Record<ExtraInviteStatus, Tone> = { accepted: 'ok', pending: 'warn', declined: 'absent' };

export interface ShiftRange {
  start: Date;
  end: Date;
}

/** Início e fim do turno em `dateStr` (yyyy-MM-dd) conforme os horários do grupo. */
export function shiftRange(group: Group, dateStr: string, period: Period): ShiftRange | null {
  const base = parse(dateStr, 'yyyy-MM-dd', new Date());
  if (!isValid(base)) return null;
  const d = hhmmToMinutes(group.dayStart);
  const n = hhmmToMinutes(group.nightStart);
  const dayLen = (((n - d) % 1440) + 1440) % 1440 || 720;
  const startMin = period === 'day' ? d : n;
  const lenMin = period === 'day' ? dayLen : 1440 - dayLen;
  const start = new Date(base.getFullYear(), base.getMonth(), base.getDate(), 0, startMin);
  return { start, end: new Date(start.getTime() + lenMin * 60000) };
}

export type ExtraCandidate = ReturnType<typeof freeMembersFor>[number] & {
  /** Já escalado exatamente neste turno. */
  already: boolean;
  /** "faria Nh: noturno + este diurno" (só para dobra). */
  doubleText?: string;
  /** Plantões previstos no mês. */
  count: number;
};

export interface ExtraCandidates {
  free: ExtraCandidate[];
  dbl: ExtraCandidate[];
  busy: ExtraCandidate[];
}

interface CandidateArgs {
  state: MockState;
  groupId: string;
  range: ShiftRange;
  period: Period;
  currentUserId: string;
  now: Date;
}

/** "faria Nh: noturno + este diurno": só o turno vizinho e as horas, sem grupo nem motivo. */
function doubleText({ state, groupId, range, period }: CandidateArgs, userId: string): string | undefined {
  const startsAt = range.start.toISOString();
  const d = previewDouble(state.shifts, {
    groupId,
    assignedUserId: userId,
    startsAt,
    endsAt: range.end.toISOString(),
    period,
  });
  if (!d) return undefined;
  const other = d.first.startsAt === startsAt ? d.second : d.first;
  return `faria ${doubleHoursLabel(d.hours)}: ${periodLabel(other.period).toLowerCase()} + este ${periodLabel(period).toLowerCase()}`;
}

/** Separa os membros em de folga, disponíveis para dobra e indisponíveis (menos plantões primeiro). */
export function buildExtraCandidates(args: CandidateArgs): ExtraCandidates {
  const { state, groupId, range, currentUserId, now } = args;
  const month = startOfMonth(range.start);
  const startIso = range.start.toISOString();
  const rows: ExtraCandidate[] = freeMembersFor(state, groupId, range.start, range.end)
    .filter((m) => m.user.id !== currentUserId)
    .map((m) => ({
      ...m,
      already: state.shifts.some(
        (s) =>
          s.assignedUserId === m.user.id &&
          s.groupId === groupId &&
          s.startsAt === startIso &&
          (s.status === 'scheduled' || s.status === 'swapped'),
      ),
      doubleText: m.double ? doubleText(args, m.user.id) : undefined,
      count: monthlyStats(state, { userId: m.user.id, groupId, month, now }).scheduled,
    }));
  const byLoad = (a: ExtraCandidate, b: ExtraCandidate) => a.count - b.count || a.user.name.localeCompare(b.user.name);
  return {
    free: rows.filter((r) => r.available && !r.double).sort(byLoad),
    dbl: rows.filter((r) => r.available && r.double).sort(byLoad),
    busy: rows.filter((r) => !r.available),
  };
}
