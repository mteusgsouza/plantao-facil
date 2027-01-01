import type { PatternDraft } from '../types';
import { scheduleWindow } from './dutyWindow';

/** Resumo de uma escala com o término explícito: "12x36 · das 19h às 07h do dia seguinte", "24x72 · 24h, das 20h às 20h do dia seguinte". */
export const patternSummary = (p: Pick<PatternDraft, 'label' | 'startTime' | 'dutyHours' | 'cycleHours'>): string =>
  `${p.label} · ${scheduleWindow(p.startTime, p.dutyHours, p.cycleHours ?? 24)}`;
