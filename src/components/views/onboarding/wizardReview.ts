import { SCALE_TYPES, weekdayNames, type ResolvedCycle, type ScaleValue } from './scale';
import type { Group } from '@/lib/types';
import type { StepId } from './wizardModel';

// ---- revisão

export interface ReviewRow {
  label: string;
  value: string;
  step?: StepId;
}

export interface ReviewInput {
  group: Group | undefined;
  needsGroup: boolean;
  scale: ScaleValue | null;
  cycle: ResolvedCycle | null;
  shiftText: string;
  weekdays: number[];
  phase: number | null;
  /** Primeiros dias da turma escolhida (para exibir no resumo). */
  turmaDays: string[] | undefined;
}

function scaleSummary(scale: ScaleValue | null, cycle: ResolvedCycle | null) {
  if (!scale) return '';
  if (scale.type === 'custom') return `Personalizada (${cycle?.label ?? ''})`;
  return SCALE_TYPES.find((x) => x.id === scale.type)?.title ?? '';
}

function adjustRow(i: ReviewInput): ReviewRow | null {
  if (i.scale?.type === 'weekdays') {
    return { label: 'Dias', value: weekdayNames(i.weekdays).join(', '), step: 'adjust' };
  }
  if (i.cycle && i.phase !== null) {
    const days = i.turmaDays ? ` (${i.turmaDays.join(', ')}…)` : '';
    return { label: 'Sua turma', value: `Turma ${String.fromCharCode(65 + i.phase)}${days}`, step: 'adjust' };
  }
  return null;
}

export function buildReviewRows(i: ReviewInput): ReviewRow[] {
  const rows: ReviewRow[] = [
    { label: 'Grupo', value: i.group?.name ?? '', step: i.needsGroup ? 'group' : undefined },
    { label: 'Escala', value: scaleSummary(i.scale, i.cycle), step: 'type' },
    { label: 'Turno', value: i.shiftText, step: 'shift' },
  ];
  const extra = adjustRow(i);
  return extra ? [...rows, extra] : rows;
}
