import { startOfMonth } from 'date-fns';
import { periodLabel } from '@/lib/format';
import { freeMembersFor, monthlyStats, type FreeMember } from '@/lib/mock/selectors';
import { doubleHoursLabel, previewDouble } from '@/lib/schedule/doubles';
import type { ShiftRange } from '@/lib/schedule/slots';
import type { ExtraInviteStatus, MockState, Period } from '@/lib/types';
import type { Tone } from '@/lib/ui/colors';

export const INVITE_LABEL: Record<ExtraInviteStatus, string> = {
  accepted: 'Aceito',
  pending: 'Pendente',
  declined: 'Recusado',
};
export const INVITE_TONE: Record<ExtraInviteStatus, Tone> = { accepted: 'ok', pending: 'warn', declined: 'absent' };

export { shiftRange, type ShiftRange } from '@/lib/schedule/slots';

export type ExtraCandidate = ReturnType<typeof freeMembersFor>[number] & {
  /** Já escalado exatamente neste turno. */
  already: boolean;
  /** Linha sobre a emenda: "faria 24h: noturno + este diurno" (mesmo grupo) ou só "pode emendar com outro plantão". */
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
 * Texto da linha de quem está disponível para emendar. Vizinho do MESMO grupo: "faria Nh: noturno + este diurno".
 * Vizinho de outro grupo: só "disponível para emendar" (sem grupo, turno nem horário do outro plantão).
 */
function doubleText({ state, groupId, range, period }: CandidateArgs, m: FreeMember): string | undefined {
  const dbl = m.double;
  if (!dbl) return undefined;
  if (!dbl.sameGroup || !dbl.adjacentPeriod) return 'pode emendar com outro plantão';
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
  if (!d) return 'pode emendar com outro plantão';
  const other = periodLabel(dbl.adjacentPeriod).toLowerCase();
  return `faria ${doubleHoursLabel(d.hours)}: ${other} + este ${periodLabel(period).toLowerCase()}`;
}

/** Separa os membros em de folga, disponíveis para emendar e indisponíveis (menos plantões primeiro). */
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
