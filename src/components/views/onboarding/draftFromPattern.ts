import { nextShiftOptions } from '@/lib/schedule/nextShift';
import type { Group, SchedulePattern } from '@/lib/types';
import type { ScaleType, ScaleValue, StartKind } from './scale';

const HOUR = 3_600_000;
const KNOWN: Record<string, ScaleType> = { '12/48': '12x36', '24/96': '24x72', '12/72': '12x60' };

/** Escolhas do assistente que reproduzem uma escala já cadastrada. */
export interface WizardDraft {
  scale: ScaleValue;
  startKind: StartKind;
  otherTime: string;
  otherDuration: number;
  weekdays: number[];
  /** Início (ISO) do próximo plantão no mesmo ciclo; `null` se não for ciclo ou não der para achar. */
  nextAnchor: string | null;
}

function scaleOf(p: SchedulePattern): ScaleValue {
  const base = { customWork: 12, customRest: 36 };
  if (p.kind === 'parity') return { ...base, type: p.parity === 'odd' ? 'odd' : 'even' };
  if (p.kind === 'weekdays') return { ...base, type: 'weekdays' };
  const known = KNOWN[`${p.dutyHours}/${p.cycleHours}`];
  if (known) return { ...base, type: known };
  return { type: 'custom', customWork: p.dutyHours, customRest: p.cycleHours - p.dutyHours };
}

/** Turno: o diurno/noturno do grupo quando bate com o horário (e 12h fora dos ciclos); senão "outro horário". */
function startKindOf(p: SchedulePattern, group: Group): StartKind {
  const fits12 = p.kind === 'cycle' || p.dutyHours === 12;
  if (fits12 && p.startTime === group.dayStart) return 'day';
  if (fits12 && p.startTime === group.nightStart) return 'night';
  return 'other';
}

/** Próximo plantão do mesmo ciclo entre as opções que o assistente oferece (mesma fase da âncora). */
function nextAnchorOf(p: SchedulePattern, now: Date): string | null {
  if (p.kind !== 'cycle') return null;
  const anchor = new Date(p.anchorStart).getTime();
  const options = nextShiftOptions({ cycleHours: p.cycleHours, dutyHours: p.dutyHours, startTime: p.startTime, now });
  const same = options.find((o) => {
    const hours = Math.round((o.anchorStart.getTime() - anchor) / HOUR);
    return ((hours % p.cycleHours) + p.cycleHours) % p.cycleHours === 0;
  });
  return same ? same.anchorStart.toISOString() : null;
}

/**
 * "Usar minha escala pessoal" (P-09): preenche o assistente de um grupo com a escala pessoal, para a pessoa não
 * cadastrar duas vezes a mesma escala ao entrar num grupo.
 */
export function draftFromPattern(p: SchedulePattern, group: Group, now: Date): WizardDraft {
  return {
    scale: scaleOf(p),
    startKind: startKindOf(p, group),
    otherTime: p.startTime,
    otherDuration: p.dutyHours,
    weekdays: p.kind === 'weekdays' ? [...(p.weekdays ?? [])] : [],
    nextAnchor: nextAnchorOf(p, now),
  };
}
