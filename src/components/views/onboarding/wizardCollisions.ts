import { addDays } from 'date-fns';
import { firstName } from '@/lib/format';
import { generateShifts } from '@/lib/schedule/generate';
import { nextShiftOptions } from '@/lib/schedule/nextShift';
import { whereLabel } from '@/lib/schedule/placeLabel';
import type { Group, MockState, SchedulePattern, Shift } from '@/lib/types';
import { computePreview, type PreviewConflict } from './computePreview';
import { doubleCardNote, summarizeDoubles } from './doubleSummary';
import type { ResolvedCycle, StartKind } from './scale';
import { buildPattern, type PatternCtx } from './wizardModel';

// ---- colisões

export interface Collision {
  count: number;
  where: string;
}

export function collisionOfOverlaps(overlaps: PreviewConflict[]): Collision | null {
  if (overlaps.length === 0) return null;
  const where = whereLabel(overlaps.map((c) => ({ name: c.otherGroup ?? '', personal: c.otherPersonal })));
  return { count: overlaps.length, where };
}

/** Sobreposições reais (dias) do padrão com plantões que a pessoa já tem. */
function collisionOfPattern(ctx: PatternCtx, pattern: SchedulePattern | null) {
  if (!ctx.group || !pattern) return null;
  const { state, userId, now, group } = ctx;
  return collisionOfOverlaps(computePreview({ state, userId, group, pattern, now }).overlaps);
}

export const collisionText = (c: Collision) =>
  `bate com seu plantão ${c.where} em ${c.count} ${c.count === 1 ? 'dia' : 'dias'}`;

type Hints = Partial<Record<StartKind, string>>;

function cycleHint(ctx: PatternCtx, cycle: ResolvedCycle, startTime: string) {
  const options = nextShiftOptions({ ...cycle, startTime, now: ctx.now });
  const per = options.map(({ anchorStart: anchor }) =>
    collisionOfPattern(ctx, buildPattern(ctx, { anchor, startTime, dutyHours: cycle.dutyHours, valid: true })),
  );
  const all = per.filter((c): c is Collision => c !== null);
  if (all.length !== per.length) return null;
  const min = all.reduce((m, x) => (x.count < m.count ? x : m));
  return `todas as datas possíveis batem com seus plantões ${min.where}`;
}

function fixedHint(ctx: PatternCtx, startTime: string) {
  const pattern = buildPattern(ctx, { anchor: null, startTime, dutyHours: 12, valid: true });
  const c = collisionOfPattern(ctx, pattern);
  return c ? collisionText(c) : null;
}

/**
 * Turnos que colidem com plantões existentes (só quando a escala já está definida até aqui). Só na escala de grupo, em que a
 * sobreposição impede salvar; na pessoal seria alarme à toa no cartão, e os passos seguintes já mostram os dias (L-08, P-09).
 */
export function shiftHints(ctx: PatternCtx): Hints {
  const { group, type, cycle } = ctx;
  if (!group || group.personal || !type || type === 'weekdays') return {};
  if (cycle && cycle.dutyHours < 1) return {};
  const out: Hints = {};
  const kinds: [StartKind, string][] = [
    ['day', group.dayStart],
    ['night', group.nightStart],
  ];
  for (const [kind, st] of kinds) {
    const hint = cycle ? cycleHint(ctx, cycle, st) : fixedHint(ctx, st);
    if (hint) out[kind] = hint;
  }
  return out;
}

// ---- opções de próximo plantão

export interface OptionExtra {
  /** Colegas de turno e colisão da opção de mesmo índice em `nextShiftOptions`. */
  mates: string[];
  clash: Collision | null;
  /** Emenda entre grupos (rotina, neutra): "emenda com UTI Adulto em 8 dias". */
  doubleNote: string | null;
}

export interface OptionExtraInput {
  state: MockState;
  userId: string;
  now: Date;
  group: Group;
  cycle: ResolvedCycle;
  startTime: string;
  anchors: Date[];
}

const WORKING = new Set(['scheduled', 'swapped']);

/** Conta, por colega do grupo (mesmo período), em quantos dos plantões `next` ele também trabalha. */
function countMates(state: MockState, group: Group, userId: string, next: Shift[]) {
  const counts = new Map<string, number>();
  for (const sh of next) {
    const day = new Date(sh.startsAt).toDateString();
    const seen = new Set<string>();
    for (const o of state.shifts) {
      const other = o.groupId === group.id && o.assignedUserId !== userId && o.period === sh.period;
      if (!other || !WORKING.has(o.status)) continue;
      if (new Date(o.startsAt).toDateString() !== day || seen.has(o.assignedUserId)) continue;
      seen.add(o.assignedUserId);
      counts.set(o.assignedUserId, (counts.get(o.assignedUserId) ?? 0) + 1);
    }
  }
  return counts;
}

/** Colegas que trabalham em ao menos metade dos dias, em ordem de coincidência (até 3). */
function topMates(state: MockState, counts: Map<string, number>, total: number) {
  const need = Math.max(1, Math.ceil(total / 2));
  return [...counts.entries()]
    .filter(([, c]) => c >= need)
    .sort((a, b) => b[1] - a[1])
    .slice(0, 3)
    .map(([id]) => firstName(state.users.find((u) => u.id === id)?.name ?? ''))
    .filter(Boolean);
}

export function buildOptionExtras({
  state,
  userId,
  now,
  group,
  cycle,
  startTime,
  anchors,
}: OptionExtraInput): OptionExtra[] {
  const horizon = addDays(now, 90);
  return anchors.map((anchor) => {
    const pattern: SchedulePattern = {
      id: 'next-shift',
      userId,
      groupId: group.id,
      kind: 'cycle',
      startTime,
      anchorStart: anchor.toISOString(),
      dutyHours: cycle.dutyHours,
      cycleHours: cycle.cycleHours,
      label: cycle.label,
      active: true,
    };
    const next = generateShifts(pattern, group, now, horizon).slice(0, 4);
    const mates = topMates(state, countMates(state, group, userId, next), next.length);
    const preview = computePreview({ state, userId, group, pattern, now });
    const doubleNote = doubleCardNote(summarizeDoubles(preview.crossDoubles));
    return { mates, clash: collisionOfOverlaps(preview.overlaps), doubleNote };
  });
}
