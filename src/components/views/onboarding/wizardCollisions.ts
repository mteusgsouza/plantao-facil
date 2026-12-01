import { addDays, format } from 'date-fns';
import { firstName, weekdayAbbr } from '@/lib/format';
import { cyclePhases, generateShifts } from '@/lib/schedule/generate';
import type { Group, MockState, SchedulePattern, Shift } from '@/lib/types';
import { computePreview, type PreviewConflict } from './computePreview';
import type { ResolvedCycle, StartKind } from './scale';
import { buildPattern, type PatternCtx } from './wizardModel';

const dayLabel = (d: Date) => `${weekdayAbbr(d)} ${format(d, 'dd')}`;

// ---- colisões

export interface Collision {
  count: number;
  where: string;
}

export function collisionOfBlocking(blocking: PreviewConflict[]): Collision | null {
  if (blocking.length === 0) return null;
  const names = [...new Set(blocking.map((c) => c.otherGroup).filter(Boolean))] as string[];
  const where = names.length
    ? `${names.length === 1 ? 'no grupo ' : 'nos grupos '}${names.join(' e ')}`
    : 'em outro grupo';
  return { count: blocking.length, where };
}

/** Sobreposições reais (dias) do padrão com plantões que a pessoa já tem. */
function collisionOfPattern(ctx: PatternCtx, pattern: SchedulePattern | null) {
  if (!ctx.group || !pattern) return null;
  const { state, userId, now, group } = ctx;
  return collisionOfBlocking(computePreview({ state, userId, group, pattern, now }).blocking);
}

export const collisionText = (c: Collision) =>
  `bate com seu plantão ${c.where} em ${c.count} ${c.count === 1 ? 'dia' : 'dias'}`;

type Hints = Partial<Record<StartKind, string>>;

function cycleHint(ctx: PatternCtx, cycle: ResolvedCycle, startTime: string) {
  const per = cyclePhases(cycle.cycleHours, startTime, ctx.now).map((anchor) =>
    collisionOfPattern(ctx, buildPattern(ctx, { anchor, startTime, dutyHours: cycle.dutyHours, valid: true })),
  );
  const all = per.filter((c): c is Collision => c !== null);
  if (all.length !== per.length) return null;
  const min = all.reduce((m, x) => (x.count < m.count ? x : m));
  return `todas as turmas batem com seus plantões ${min.where}`;
}

function fixedHint(ctx: PatternCtx, startTime: string) {
  const pattern = buildPattern(ctx, { anchor: null, startTime, dutyHours: 12, valid: true });
  const c = collisionOfPattern(ctx, pattern);
  return c ? collisionText(c) : null;
}

/** Turnos que colidem com plantões existentes (só quando a escala já está definida até aqui). */
export function shiftHints(ctx: PatternCtx): Hints {
  const { group, type, cycle } = ctx;
  if (!group || !type || type === 'weekdays') return {};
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

// ---- turmas (fases do ciclo)

export interface PhaseCard {
  i: number;
  days: string[];
  mates: string[];
  clash: Collision | null;
}

export interface PhaseInput {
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

export function buildPhaseCards({ state, userId, now, group, cycle, startTime, anchors }: PhaseInput): PhaseCard[] {
  const horizon = addDays(now, 90);
  return anchors.map((anchor, i) => {
    const pattern: SchedulePattern = {
      id: 'phase',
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
    const clash = collisionOfBlocking(computePreview({ state, userId, group, pattern, now }).blocking);
    return { i, days: next.map((s) => dayLabel(new Date(s.startsAt))), mates, clash };
  });
}
