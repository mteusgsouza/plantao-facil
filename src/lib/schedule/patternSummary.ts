import type { PatternDraft } from '../types';
import { dutyWindow } from './dutyWindow';

/** Resumo de uma escala com o término explícito: "12x36 · das 19h às 07h do dia seguinte", "24x72 · 24h, das 20h às 20h do dia seguinte". */
export const patternSummary = (p: Pick<PatternDraft, 'label' | 'startTime' | 'dutyHours'>): string =>
  `${p.label} · ${dutyWindow(p.startTime, p.dutyHours)}`;
