import type { MockState, PatternDraft, SchedulePattern } from '../types';
import { CURRENT_USER_ID } from '../mock/emptyState';
import type { ApiResult, RequestPatternReply } from './api';
import type { RemoteSnapshot } from './rows';

/** Escala local ativa do usuário logado, pronta para ir ao banco (PatternDraft). */
export interface LocalPatternMigration {
  groupId: string;
  pattern: PatternDraft;
}

/**
 * Regras ativas LOCAIS do usuário logado em grupos reais que o banco ainda não conhece: o usuário é membro ativo e
 * faz plantão no grupo, e não há regra nem pedido de mudança dele nesse grupo no snapshot. No máximo uma por grupo.
 * Enquanto o envio não termina, `mergeRemote` as preserva (nada se perde se a rede falhar).
 */
export function localPatternsToMigrate(
  state: Pick<MockState, 'patterns'>,
  snap: Pick<RemoteSnapshot, 'groups' | 'members' | 'patterns' | 'patternRequests'>,
  authUserId: string,
): SchedulePattern[] {
  const known = (rows: { group_id: string; user_id: string }[], groupId: string) =>
    rows.some((r) => r.group_id === groupId && r.user_id === authUserId);
  const seen = new Set<string>();
  return state.patterns.filter((p) => {
    if (!p.active || p.userId !== CURRENT_USER_ID || seen.has(p.groupId)) return false;
    const eligible =
      snap.groups.some((g) => g.id === p.groupId) &&
      snap.members.some((m) => m.group_id === p.groupId && m.user_id === authUserId && m.on_duty) &&
      !known(snap.patterns, p.groupId) &&
      !known(snap.patternRequests, p.groupId);
    if (eligible) seen.add(p.groupId);
    return eligible;
  });
}

export function planLocalPatternMigration(
  state: Pick<MockState, 'patterns'>,
  snap: Pick<RemoteSnapshot, 'groups' | 'members' | 'patterns' | 'patternRequests'>,
  authUserId: string,
): LocalPatternMigration[] {
  return localPatternsToMigrate(state, snap, authUserId).map((p) => ({
    groupId: p.groupId,
    pattern: {
      kind: p.kind,
      parity: p.parity,
      weekdays: p.weekdays,
      startTime: p.startTime,
      anchorStart: p.anchorStart,
      dutyHours: p.dutyHours,
      cycleHours: p.cycleHours,
      label: p.label,
    },
  }));
}

export interface MigrationOutcome {
  groupId: string;
  /** `true` = o gerente aplicou direto; `false` = virou pedido pendente para o gerente. */
  applied: boolean;
}

export interface MigrationDeps {
  send: (groupId: string, pattern: PatternDraft) => Promise<ApiResult<RequestPatternReply>>;
  /** Grupos com envio em andamento ou que já falharam nesta sessão: não são reenviados. */
  skip: Set<string>;
}

/** Envia cada escala local uma única vez (sequencial). Falhas ficam em `skip` e não são tentadas de novo. */
export async function runLocalMigration(
  plan: LocalPatternMigration[],
  deps: MigrationDeps,
): Promise<MigrationOutcome[]> {
  const done: MigrationOutcome[] = [];
  for (const item of plan) {
    if (deps.skip.has(item.groupId)) continue;
    deps.skip.add(item.groupId);
    const r = await deps.send(item.groupId, item.pattern);
    if (r.ok) done.push({ groupId: item.groupId, applied: r.data.applied });
  }
  return done;
}
