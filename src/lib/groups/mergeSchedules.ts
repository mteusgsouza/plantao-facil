import { hhmmFromTime } from '../auth/profile';
import { generateShifts } from '../schedule/generate';
import { generationWindow } from '../schedule/window';
import { now } from '../clock';
import type { Group, MockState, SchedulePattern, Shift } from '../types';
import { toLocalUserId } from './ids';
import { localPatternsToMigrate } from './migrateLocal';
import { applyPersonalSwaps, toPersonalSwap } from './mergePersonal';
import { toOverrideShift } from './mergeTransfers';
import type { PatternRow, RemoteSnapshot } from './rows';

export function toPattern(r: PatternRow, authUserId: string): SchedulePattern {
  return {
    id: r.id,
    userId: toLocalUserId(r.user_id, authUserId),
    groupId: r.group_id,
    kind: r.kind,
    parity: r.parity ?? undefined,
    weekdays: r.weekdays ?? undefined,
    startTime: hhmmFromTime(r.start_time, '07:00'),
    anchorStart: new Date(r.anchor_start).toISOString(),
    dutyHours: Number(r.duty_hours),
    cycleHours: r.cycle_hours,
    label: r.label,
    active: r.active,
  };
}

export interface MergeSchedulesInput {
  state: MockState;
  snap: RemoteSnapshot;
  /** Grupos remotos de agora (já convertidos). */
  groups: Group[];
  /** Grupos remotos da mesclagem anterior (podem ter sumido). */
  oldRemote: Set<string>;
  authUserId: string;
  now?: Date;
}

/**
 * Regras e plantões dos grupos reais: troca as regras locais pelas do banco e gera os plantões delas. Plantão que
 * mudou de mãos vem do banco (`shift_overrides`) e vence o gerado, mesmo se a regra mudou depois (P-02, A-14). Trocas e
 * alterações locais de plantão de grupo real (troca, falta, atestado, folga e extra) são descartadas (T-08); os extras vêm do banco (`mergeExtras`, A-16).
 * Mantém a regra local ainda não enviada ao banco (migração em andamento).
 */
export function mergeSchedules(i: MergeSchedulesInput): Pick<MockState, 'patterns' | 'shifts'> {
  const { state, snap, groups, oldRemote, authUserId } = i;
  const nowD = i.now ?? now();
  const isRemote = (groupId: string) => oldRemote.has(groupId) || groups.some((g) => g.id === groupId);
  const pending = localPatternsToMigrate(state, snap, authUserId);
  const pendingIds = new Set(pending.map((p) => p.id));

  const patterns = [
    ...state.patterns.filter((p) => !isRemote(p.groupId) || pendingIds.has(p.id)),
    ...snap.patterns.map((p) => toPattern(p, authUserId)),
  ];
  const overrides = applyPersonalSwaps(
    (snap.overrides ?? []).map((row) => toOverrideShift(row, authUserId)),
    (snap.personalSwaps ?? []).map((r) => toPersonalSwap(r, authUserId)),
  );
  const overrideIds = new Set(overrides.map((x) => x.id));
  const kept = state.shifts.filter(
    (x) => !isRemote(x.groupId) || (x.kind === 'regular' && !!x.scheduleId && pendingIds.has(x.scheduleId)),
  );
  const rules = snap.patterns.map((row) => ({ row, pattern: toPattern(row, authUserId) }));
  // Período aberto na tela (A-12): antes do que foi buscado faltariam trocas e faltas, então nada é gerado.
  const shown = {
    from: snap.since ? new Date(snap.since) : undefined,
    to: snap.until ? new Date(snap.until) : undefined,
  };
  const generate = (pattern: SchedulePattern) => {
    const group = groups.find((g) => g.id === pattern.groupId);
    if (!group) return [];
    const { from, to } = generationWindow(pattern.anchorStart, nowD, shown);
    return generateShifts(pattern, group, from, to);
  };
  // Regra desativada (P-02): só ficam os plantões que começam antes de `ended_at`; os futuros somem.
  const past = rules
    .filter(({ pattern }) => !pattern.active)
    .flatMap(({ row, pattern }) => {
      const end = row.ended_at ? new Date(row.ended_at).getTime() : 0;
      return generate(pattern).filter((x) => new Date(x.startsAt).getTime() < end);
    });
  const keptIds = new Set(kept.map((x) => x.id));
  const taken = new Set([...keptIds, ...overrideIds, ...past.map((x) => x.id)]);
  const ownerKey = (x: Shift) => `${x.groupId}|${x.assignedUserId}`;
  const pastByOwner = new Map<string, Shift[]>();
  for (const x of past) {
    const mine = pastByOwner.get(ownerKey(x));
    if (mine) mine.push(x);
    else pastByOwner.set(ownerKey(x), [x]);
  }
  const overlapsPast = (x: Shift) =>
    !!pastByOwner.get(ownerKey(x))?.some((y) => y.startsAt < x.endsAt && y.endsAt > x.startsAt);
  const current = rules
    .filter(({ pattern }) => pattern.active)
    .flatMap(({ pattern }) => generate(pattern))
    .filter((x) => !taken.has(x.id) && !overlapsPast(x));
  const generated = [...past.filter((x) => !keptIds.has(x.id) && !overrideIds.has(x.id)), ...current];
  return { patterns, shifts: [...kept, ...generated, ...overrides] };
}
