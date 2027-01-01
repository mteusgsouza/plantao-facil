import { addMinutes, format, parseISO } from 'date-fns';
import { formatDayShort } from '../format';
import { FULL_DAY_HOURS, shiftDurationHours } from '../schedule/shiftTurn';
import type { MockState, Period, Shift } from '../types';
import { isSlotReady, type SlotDraft } from './slot';

/** `given`: outra pessoa faz; `payback`: a pessoa trabalha para pagar; `stays`: outro plantão dela no dia, que não muda. */
export type SwapOutcomeRole = 'given' | 'payback' | 'stays';

export interface SwapOutcomeLine {
  key: string;
  role: SwapOutcomeRole;
  groupId: string;
  startsAt: string;
  endsAt: string;
  period: Period;
}

export interface SwapOutcomeDay {
  /** `yyyy-MM-dd` */
  key: string;
  lines: SwapOutcomeLine[];
}

const WORKING = new Set<Shift['status']>(['scheduled', 'swapped']);
const dayKeyOf = (iso: string) => format(new Date(iso), 'yyyy-MM-dd');

const lineOf = (s: Shift, role: SwapOutcomeRole): SwapOutcomeLine => ({
  key: s.id,
  role,
  groupId: s.groupId,
  startsAt: s.startsAt,
  endsAt: s.endsAt,
  period: s.period,
});

function paybackLine(shift: Shift, draft: SlotDraft): SwapOutcomeLine {
  const start = parseISO(`${draft.date}T${draft.start}`);
  return {
    key: 'payback',
    role: 'payback',
    groupId: shift.groupId,
    startsAt: start.toISOString(),
    endsAt: addMinutes(start, draft.hours * 60).toISOString(),
    period: draft.period,
  };
}

interface OutcomeInput {
  state: Pick<MockState, 'shifts'>;
  userId: string;
  /** O plantão que outra pessoa vai fazer. */
  shift: Shift;
  draft: SlotDraft;
}

/**
 * Como ficam os dias da troca, antes de registrar (L-06): o dia do plantão trocado e o de pagar, cada um com **todos** os
 * plantões da pessoa. Num dia com dois plantões, é aqui que ela vê se escolheu o plantão certo.
 */
export function swapOutcome({ state, userId, shift, draft }: OutcomeInput): SwapOutcomeDay[] {
  if (!isSlotReady(draft)) return [];
  const changed = [lineOf(shift, 'given'), paybackLine(shift, draft)];
  const keys = [...new Set(changed.map((l) => dayKeyOf(l.startsAt)))].sort();
  const others = state.shifts
    .filter((s) => s.id !== shift.id && s.assignedUserId === userId && WORKING.has(s.status))
    .map((s) => lineOf(s, 'stays'));
  return keys.map((key) => ({
    key,
    lines: [...changed, ...others]
      .filter((l) => dayKeyOf(l.startsAt) === key)
      .sort((a, b) => a.startsAt.localeCompare(b.startsAt)),
  }));
}

/** O dia de pagar ficou no outro turno (dia x noite)? Quase sempre é engano; plantão de 24h não tem turno. */
export const swapTurnDiffers = (shift: Shift, draft: SlotDraft): boolean =>
  shift.period !== draft.period && shiftDurationHours(shift) < FULL_DAY_HOURS && draft.hours < FULL_DAY_HOURS;

/** Frase de depois de registrar: "MOV de sáb, 09/01: outra pessoa faz. Você paga em seg, 04/01." */
export const swapDoneText = (shift: Shift, draft: SlotDraft, names: { schedule?: string; contact?: string }): string =>
  `${names.schedule ?? 'Plantão'} de ${formatDayShort(shift.startsAt)}: ${names.contact ?? 'outra pessoa'} faz. Você paga em ${formatDayShort(parseISO(draft.date))}.`;

/**
 * Nome do botão de trocar no painel do dia: com mais de um plantão da pessoa no mesmo dia, diz qual ("Trocar MOV"), para
 * ninguém tocar no errado.
 */
export function swapActionLabel(state: Pick<MockState, 'shifts' | 'groups'>, userId: string, shift: Shift): string {
  const key = dayKeyOf(shift.startsAt);
  const several = state.shifts.some(
    (s) => s.id !== shift.id && s.assignedUserId === userId && WORKING.has(s.status) && dayKeyOf(s.startsAt) === key,
  );
  const name = state.groups.find((g) => g.id === shift.groupId)?.name;
  return several && name ? `Trocar ${name}` : 'Trocar plantão';
}

/** A escala tem troca de hoje em diante? Mudar a regra não desfaz as trocas (P-02), e a pessoa precisa saber. */
export const hasUpcomingSwaps = (
  state: Pick<MockState, 'shifts' | 'personalSwaps'>,
  groupId: string,
  now: Date,
): boolean =>
  state.personalSwaps.some((w) =>
    state.shifts.some(
      (s) =>
        (s.id === w.shiftId || s.id === w.receivedShiftId) &&
        s.groupId === groupId &&
        new Date(s.endsAt).getTime() > now.getTime(),
    ),
  );
