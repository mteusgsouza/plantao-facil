import { isValid, parse, startOfMonth } from 'date-fns';
import { hhmmToMinutes, periodLabel } from '@/lib/format';
import { freeMembersFor, monthlyStats, type FreeMember } from '@/lib/mock/selectors';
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
  /** Linha sobre a dobra: "faria 24h: noturno + este diurno" (mesmo grupo) ou só "disponível para dobra". */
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

/**
 * Texto da linha de quem está disponível para dobra. Vizinho do MESMO grupo: "faria Nh: noturno + este diurno".
 * Vizinho de outro grupo: só "disponível para dobra" (sem grupo, turno nem horário do outro plantão).
 */
function doubleText({ state, groupId, range, period }: CandidateArgs, m: FreeMember): string | undefined {
  const dbl = m.double;
  if (!dbl) return undefined;
  if (!dbl.sameGroup || !dbl.adjacentPeriod) return 'disponível para dobra';
  // Só plantões do grupo: a duração da sequência nunca embute plantão de outro hospital.
  const d = previewDouble(
    state.shifts.filter((s) => s.groupId === groupId),
    {
      groupId,
      assignedUserId: m.user.id,
      startsAt: range.start.toISOString(),
      endsAt: range.end.toISOString(),
      period,
    },
  );
  if (!d) return 'disponível para dobra';
  const other = periodLabel(dbl.adjacentPeriod).toLowerCase();
  return `faria ${doubleHoursLabel(d.hours)}: ${other} + este ${periodLabel(period).toLowerCase()}`;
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
      doubleText: doubleText(args, m),
      count: monthlyStats(state, { userId: m.user.id, groupId, month, now }).scheduled,
    }));
  const byLoad = (a: ExtraCandidate, b: ExtraCandidate) => a.count - b.count || a.user.name.localeCompare(b.user.name);
  return {
    free: rows.filter((r) => r.available && !r.double).sort(byLoad),
    dbl: rows.filter((r) => r.available && r.double).sort(byLoad),
    busy: rows.filter((r) => !r.available),
  };
}
