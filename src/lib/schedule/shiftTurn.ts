import { differenceInMinutes } from 'date-fns';
import { formatRange, formatShiftWhen, formatSpan, periodLabel } from '../format';
import type { Period } from '../types';

/** Plantão com esta duração ou mais deixa de ser "Diurno"/"Noturno" e passa a ser mostrado como "24h" (decisão 2026-12-08). */
export const FULL_DAY_HOURS = 24;

type Span = { startsAt: Date | string; endsAt: Date | string };
type TurnShift = Span & { period: Period };

const toDate = (d: Date | string) => (typeof d === 'string' ? new Date(d) : d);

/** Duração do plantão em horas (pode ter fração: 7,5). */
export const shiftDurationHours = (s: Span): number => differenceInMinutes(toDate(s.endsAt), toDate(s.startsAt)) / 60;

/** Plantão de 24h ou mais. */
export const isFullDayShift = (s: Span): boolean => shiftDurationHours(s) >= FULL_DAY_HOURS;

/** "24h" (ou "36h") para plantão longo; senão "Diurno"/"Noturno" (pelo `period`). */
export function shiftTurnLabel(s: TurnShift): string {
  return isFullDayShift(s) ? `${Math.round(shiftDurationHours(s))}h` : periodLabel(s.period);
}

/** Horário do plantão: "07h–19h"; plantão longo cruza dias, então vai com dia da semana nas duas pontas (L-03): "ter 20h a qua 20h". */
export const shiftTimeLabel = (s: Span): string =>
  isFullDayShift(s) ? formatSpan(s.startsAt, s.endsAt) : formatRange(s.startsAt, s.endsAt);

/** "seg, 02/12 · 07h–19h"; plantão de 24h ou mais: "24h · ter 20h a qua 20h" (L-03). */
export const shiftWhenLabel = (s: Span): string =>
  isFullDayShift(s)
    ? `${Math.round(shiftDurationHours(s))}h · ${shiftTimeLabel(s)}`
    : formatShiftWhen(s.startsAt, s.endsAt);
