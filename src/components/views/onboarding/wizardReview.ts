import { formatHour, dayLabel } from '@/lib/format';
import { atTime } from '@/lib/schedule/generate';
import type { NextShiftOption } from '@/lib/schedule/nextShift';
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
  /** Escala pessoal nova: o nome foi pedido no primeiro passo. */
  needsName?: boolean;
  scale: ScaleValue | null;
  cycle: ResolvedCycle | null;
  shiftText: string;
  weekdays: number[];
  /** Opção de próximo plantão escolhida (ciclos). */
  nextShift: NextShiftOption | null;
  /** 'HH:mm' do início do plantão. */
  startTime: string | null;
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
  if (i.cycle && i.nextShift) {
    if (i.scale?.type === '12x36') {
      return { label: 'Você trabalha', value: `${i.nextShift.shortLabel} (dia sim, dia não)`, step: 'adjust' };
    }
    const when = `${dayLabel(i.nextShift.anchorStart)}${i.startTime ? ` às ${formatHour(atTime(i.nextShift.anchorStart, i.startTime))}` : ''}`;
    const value = i.nextShift.ongoing ? `em andamento (iniciou ${when})` : when;
    return { label: 'Próximo plantão', value, step: 'adjust' };
  }
  return null;
}

export function buildReviewRows(i: ReviewInput): ReviewRow[] {
  const rows: ReviewRow[] = [
    i.group?.personal
      ? { label: 'Nome', value: i.group.name, step: i.needsName ? 'name' : undefined }
      : { label: 'Grupo', value: i.group?.name ?? '', step: i.needsGroup ? 'group' : undefined },
    { label: 'Escala', value: scaleSummary(i.scale, i.cycle), step: 'type' },
    { label: 'Turno', value: i.shiftText, step: 'shift' },
  ];
  const extra = adjustRow(i);
  return extra ? [...rows, extra] : rows;
}
