import { addMinutes } from 'date-fns';
import { formatRange, hhmmToMinutes } from '../format';
import type { PatternDraft } from '../types';

/** Horário do plantão a partir do início ('HH:mm') e da duração: "07h–19h" (o fim pode cair no dia seguinte). */
export function dutyRange(startTime: string, dutyHours: number): string {
  const start = addMinutes(new Date(2000, 0, 1), hhmmToMinutes(startTime));
  return formatRange(start, addMinutes(start, Math.round(dutyHours * 60)));
}

/** Resumo de uma escala: "12x36 · 07h–19h". */
export const patternSummary = (p: Pick<PatternDraft, 'label' | 'startTime' | 'dutyHours'>): string =>
  `${p.label} · ${dutyRange(p.startTime, p.dutyHours)}`;
