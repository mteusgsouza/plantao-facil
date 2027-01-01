import { hhmmToMinutes } from '../format';
import type { Group, Period } from '../types';
import { fromMinutes } from './dutyWindow';
import { periodAt } from './generate';

/** Enganos comuns no cadastro de escala (L-08): cada conferência só fala quando algo parece errado. */

const HHMM = /^\d{2}:\d{2}$/;
const HALF_DAY_MIN = 720;

/**
 * Marcou Noturno e digitou 06:30 (ou Diurno e 18:30)? Devolve o horário 12h adiante, que é o que a pessoa quase sempre quis
 * dizer; nada se o horário combina com o turno.
 */
export function startTimeFix(
  kind: Period,
  time: string,
  starts: Pick<Group, 'dayStart' | 'nightStart'>,
): string | undefined {
  if (!HHMM.test(time) || periodAt(time, starts) === kind) return undefined;
  const flipped = fromMinutes(hhmmToMinutes(time) + HALF_DAY_MIN);
  return periodAt(flipped, starts) === kind ? flipped : undefined;
}

export interface CustomScaleIssue {
  message: string;
  /** Parece escala em dias (5x2, 6x1): oferecer "Dias fixos da semana". */
  looksLikeDays?: boolean;
}

/** Um plantão por dia, no máximo: abaixo disso a pessoa digitou dias (5x2) no lugar de horas. */
const MIN_CYCLE_HOURS = 24;

/** O que impede a escala personalizada (horas de plantão x horas de folga), em palavras; nada se está certa. */
export function customScaleIssue(work: number, rest: number): CustomScaleIssue | undefined {
  if (!(work >= 1)) return { message: 'Diga quantas horas dura o plantão.' };
  if (work > 48) return { message: 'O plantão pode ter até 48 horas.' };
  if (!(rest >= 1)) return { message: 'Diga quantas horas de folga vêm depois do plantão.' };
  if (work + rest < MIN_CYCLE_HOURS)
    return {
      message: `Aqui são horas, não dias: ${work}x${rest} seria ${work} h de plantão e só ${rest} h de folga.`,
      looksLikeDays: true,
    };
  if (work + rest > 480) return { message: 'Plantão e folga juntos podem ter até 20 dias (480 horas).' };
  return undefined;
}

const plain = (s: string) => s.normalize('NFD').replace(/\p{M}/gu, '').trim().replace(/\s+/g, ' ').toLowerCase();

/** Escala com o mesmo nome (sem ligar para maiúscula, acento ou espaço): talvez a pessoa queira mudar a que já existe. */
export const sameNameSchedule = <T extends { name: string }>(schedules: readonly T[], name: string): T | undefined =>
  plain(name) ? schedules.find((g) => plain(g.name) === plain(name)) : undefined;
