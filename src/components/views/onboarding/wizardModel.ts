import { startOfDay } from 'date-fns';
import { periodLabel } from '@/lib/format';
import { dutyWindow } from '@/lib/schedule/dutyWindow';
import { FULL_DAY_HOURS } from '@/lib/schedule/shiftTurn';
import type { Group, MockState, SchedulePattern } from '@/lib/types';
import type { PreviewResult } from './computePreview';
import {
  isCustomScaleValid,
  isCycleType,
  weekdayNames,
  type ResolvedCycle,
  type ScaleType,
  type ScaleValue,
  type StartKind,
} from './scale';

export type StepId = 'name' | 'group' | 'type' | 'shift' | 'adjust' | 'review';

const TITLE: Record<StepId, string> = {
  name: 'Como quer chamar essa escala?',
  group: 'Em qual grupo você trabalha?',
  type: 'Como é a sua escala?',
  shift: 'Qual é o seu turno?',
  adjust: 'Seus dias',
  review: 'Revise e confirme',
};
const STEP_LABEL: Record<Exclude<StepId, 'adjust'>, string> = {
  name: 'Nome',
  group: 'Grupo',
  type: 'Escala',
  shift: 'Turno',
  review: 'Revisar',
};

export const num = (n: number) => n.toLocaleString('pt-BR', { maximumFractionDigits: 1 });
const hhmmOf = (s: string) => {
  const [h, m] = s.split(':').map(Number);
  return (h ?? 0) * 60 + (m ?? 0);
};
const cap = (s: string) => s.charAt(0).toUpperCase() + s.slice(1);

export function stepLabel(s: StepId, type: ScaleType | undefined) {
  if (s !== 'adjust') return STEP_LABEL[s];
  if (type === 'weekdays') return 'Dias da semana';
  if (type === '12x36') return 'Seus dias';
  return type && isCycleType(type) ? 'Próximo plantão' : 'Seus dias';
}

export function stepTitle(s: StepId, type: ScaleType | undefined) {
  if (s !== 'adjust') return TITLE[s];
  if (type === 'weekdays') return 'Em quais dias da semana você trabalha?';
  return type === '12x36' ? 'Você trabalha hoje ou amanhã?' : 'Quando é seu próximo plantão?';
}

export function buildSteps(needsGroup: boolean, needsAdjust: boolean, needsName = false): StepId[] {
  return [
    ...(needsName ? (['name'] as const) : []),
    ...(needsGroup ? (['group'] as const) : []),
    'type',
    'shift',
    ...(needsAdjust ? (['adjust'] as const) : []),
    'review',
  ];
}

interface GroupInput {
  groups: Group[];
  needsGroup: boolean;
  fromOnboarding: boolean;
  pickedGroup: string | null;
  activeGroupId: string | null | undefined;
  /** Grupo vindo de `?group=`: já escolhido, sem passo de grupo. */
  forcedGroupId?: string | null;
}

export function resolveGroup({
  groups,
  needsGroup,
  fromOnboarding,
  pickedGroup,
  activeGroupId,
  forcedGroupId,
}: GroupInput) {
  const forced = groups.find((g) => g.id === forcedGroupId);
  if (forced) return forced;
  if (needsGroup) return groups.find((g) => g.id === pickedGroup);
  const preferred = fromOnboarding ? activeGroupId : undefined;
  return groups.find((g) => g.id === preferred) ?? groups[0];
}

// ---- turno

export interface ShiftInput {
  group: Group | undefined;
  startKind: StartKind | null;
  otherTime: string;
  otherDuration: number;
  cycle: ResolvedCycle | null;
}

const HHMM = /^\d{2}:\d{2}$/;

/** Início do plantão. Diurno/Noturno partem do horário do grupo, mas aceitam ajuste (ex.: 19h30) pelo mesmo campo. */
function startTimeOf({ group, startKind, otherTime }: ShiftInput) {
  if (!group || !startKind) return null;
  if (startKind === 'other') return otherTime;
  if (HHMM.test(otherTime)) return otherTime;
  return startKind === 'day' ? group.dayStart : group.nightStart;
}

function periodOf(group: Group, startKind: StartKind | null, startTime: string) {
  if (startKind === 'day' || startKind === 'night') return startKind;
  const t = hhmmOf(startTime);
  return t >= hhmmOf(group.dayStart) && t < hhmmOf(group.nightStart) ? 'day' : 'night';
}

const cycleValid = (c: ResolvedCycle) => c.cycleHours >= c.dutyHours && c.cycleHours <= 480;

export function resolveShift(input: ShiftInput) {
  const { group, startKind, otherDuration, cycle } = input;
  const startTime = startTimeOf(input);
  const dutyHours = cycle ? cycle.dutyHours : startKind === 'other' ? otherDuration : 12;
  const shiftValid =
    !!startTime && HHMM.test(startTime) && dutyHours >= 1 && dutyHours <= 48 && (!cycle || cycleValid(cycle));
  let shiftText = '';
  if (startTime && group) {
    shiftText =
      dutyHours >= FULL_DAY_HOURS
        ? dutyWindow(startTime, dutyHours)
        : `${periodLabel(periodOf(group, startKind, startTime))} · ${dutyWindow(startTime, dutyHours)}`;
  }
  return { startTime, dutyHours, shiftValid, shiftText };
}

// ---- padrão

export interface PatternCtx {
  state: MockState;
  userId: string;
  now: Date;
  group: Group | undefined;
  type: ScaleType | undefined;
  cycle: ResolvedCycle | null;
  weekdays: number[];
}

export interface PatternSpec {
  /** Âncora do ciclo (só para tipos de ciclo). */
  anchor: Date | null;
  startTime: string | null;
  dutyHours: number;
  valid: boolean;
}

export function buildPattern(ctx: PatternCtx, spec: PatternSpec): SchedulePattern | null {
  const { group, type, cycle, weekdays, now } = ctx;
  if (!group || !type || !spec.startTime || !spec.valid) return null;
  const base = {
    id: 'preview',
    userId: ctx.userId,
    groupId: group.id,
    startTime: spec.startTime,
    dutyHours: spec.dutyHours,
    active: true,
  };
  if (type === 'even' || type === 'odd') {
    return {
      ...base,
      kind: 'parity',
      parity: type,
      anchorStart: startOfDay(now).toISOString(),
      cycleHours: 24,
      label: type === 'even' ? 'Dias pares' : 'Dias ímpares',
    };
  }
  if (type === 'weekdays') {
    if (weekdays.length === 0) return null;
    return {
      ...base,
      kind: 'weekdays',
      weekdays,
      anchorStart: startOfDay(now).toISOString(),
      cycleHours: 24,
      label: cap(weekdayNames(weekdays).join(', ')),
    };
  }
  if (!cycle || !spec.anchor) return null;
  return {
    ...base,
    kind: 'cycle',
    anchorStart: spec.anchor.toISOString(),
    cycleHours: cycle.cycleHours,
    label: cycle.label,
  };
}

/** Plantões por mês (estimativa) para o resumo da revisão. */
export function perMonthOf(pattern: SchedulePattern | null, weekdaysCount: number) {
  if (!pattern) return 0;
  if (pattern.kind === 'parity') return 365 / 12 / 2;
  if (pattern.kind === 'weekdays') return (weekdaysCount * 52) / 12;
  return (30 * 24) / pattern.cycleHours;
}

export interface ContinueInput {
  current: StepId;
  /** Nome da escala pessoal nova preenchido (ou não se pede nome). */
  nameOk: boolean;
  group: Group | undefined;
  scale: ScaleValue | null;
  shiftValid: boolean;
  adjustValid: boolean;
  finalPattern: SchedulePattern | null;
  preview: PreviewResult | null;
}

export function canContinueFor(i: ContinueInput) {
  switch (i.current) {
    case 'name':
      return i.nameOk;
    case 'group':
      return !!i.group;
    case 'type':
      return !!i.scale && (i.scale.type !== 'custom' || isCustomScaleValid(i.scale));
    case 'shift':
      return i.shiftValid;
    case 'adjust':
      return i.adjustValid;
    default:
      return !!i.finalPattern && !(i.preview && i.preview.blocking.length > 0);
  }
}
