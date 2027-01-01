import { periodAt } from '../schedule/generate';
import type { Period } from '../types';

/** Rascunho de um plantão avulso da escala pessoal (extra ou recebido em troca): dia, turno, início e duração. */
export interface SlotDraft {
  /** `yyyy-MM-dd`; vazio = ainda não escolhido. */
  date: string;
  period: Period;
  /** `HH:mm`. */
  start: string;
  /** 1–24. */
  hours: number;
}

/** Durações oferecidas (horas). */
export const SLOT_HOURS = [6, 8, 12, 24];

export interface PeriodStarts {
  dayStart?: string;
  nightStart?: string;
}

/** Início padrão do turno: o da escala (grupo pessoal) ou 07h/19h. */
export const periodStart = (period: Period, group?: PeriodStarts): string =>
  (period === 'day' ? group?.dayStart : group?.nightStart) ?? (period === 'day' ? '07:00' : '19:00');

export const initialSlotDraft = (date: string, group?: PeriodStarts): SlotDraft => ({
  date,
  period: 'day',
  start: periodStart('day', group),
  hours: 12,
});

/** Troca o turno e leva o início para o padrão dele. */
export const withPeriod = (draft: SlotDraft, period: Period, group?: PeriodStarts): SlotDraft => ({
  ...draft,
  period,
  start: periodStart(period, group),
});

/** Muda o início e acerta o turno por ele (P-01): começar às 18h30 é noturno. */
export const withStart = (draft: SlotDraft, start: string, group?: PeriodStarts): SlotDraft => ({
  ...draft,
  start,
  period: /^\d{2}:\d{2}$/.test(start)
    ? periodAt(start, { dayStart: periodStart('day', group), nightStart: periodStart('night', group) })
    : draft.period,
});

export const isSlotReady = (d: SlotDraft): boolean =>
  !!d.date && /^\d{2}:\d{2}$/.test(d.start) && Number.isInteger(d.hours) && d.hours >= 1 && d.hours <= 24;

/** Corpo aceito por `add_personal_extra` e pelo plantão recebido de `register_personal_swap`. */
export const slotPayload = (d: SlotDraft) => ({
  date: d.date,
  period: d.period,
  startTime: d.start,
  hours: d.hours,
});
