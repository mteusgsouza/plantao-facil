import type { MockState, Role } from '../types';
import { createEmptyState } from './emptyState';
import { teamGroupsForUser } from './selectors';
import { windowEnd, windowStart } from '../schedule/window';
import { swapOverlapError, extraOverlap } from './actions';

/** Parte do store que vai para o localStorage. */
export interface Persisted {
  state: MockState;
  activeGroupId: string;
}

export interface ActionResult {
  ok: boolean;
  error?: string;
}

/** Versão 12: descarta os estados salvos com dados de exemplo (não existem mais). */
export const STORAGE_KEY = 'escala-mock-v12';

export const DEFAULT_VIEW_AS: Role = 'member';
/** Grupo ativo inicial (e o que o servidor renderiza): nenhum. */
export const DEFAULT_ACTIVE_GROUP_ID = '';

/**
 * Grupo ativo de fato: o salvo, se o usuário participa dele; senão o primeiro grupo dele; sem grupos, ''.
 * Evita mostrar um grupo do qual a pessoa não faz parte. A escala pessoal nunca é grupo ativo (P-09): a visão
 * não vira a de gerente por causa dela.
 */
export function effectiveActiveGroupId(state: MockState, userId: string, activeGroupId: string): string {
  const mine = teamGroupsForUser(state, userId);
  return mine.some((g) => g.id === activeGroupId) ? activeGroupId : (mine[0]?.id ?? '');
}

/** Começo limpo (A-09): só a pessoa logada; grupos e escalas vêm do Supabase. */
export const initialPersisted = (): Persisted => ({
  state: createEmptyState(),
  activeGroupId: DEFAULT_ACTIVE_GROUP_ID,
});

/**
 * O que vai para o localStorage: sem os plantões de grupo real fora da janela padrão (A-12). Eles só existem porque a
 * pessoa abriu um mês distante, são gerados de novo quando ela volta lá e encheriam o espaço do navegador.
 */
export function toStored(p: Persisted, now: Date): Persisted {
  const remote = new Set(p.state.groups.filter((g) => g.remote).map((g) => g.id));
  const from = windowStart(now).toISOString();
  const to = windowEnd(now).toISOString();
  const shifts = p.state.shifts.filter((s) => !remote.has(s.groupId) || (s.endsAt > from && s.startsAt < to));
  return { ...p, state: { ...p.state, shifts } };
}

/** Interpreta o JSON salvo; qualquer coisa inválida (ou ausente) volta ao começo limpo. */
export function parsePersisted(raw: string | null): Persisted {
  if (!raw) return initialPersisted();
  try {
    const p = JSON.parse(raw) as Persisted;
    if (!p?.state?.users || !p.state.shifts || !p.state.patternRequests) return initialPersisted();
    // Estados salvos antes da escala pessoal (P-09) não têm contatos nem trocas pessoais.
    return {
      ...p,
      state: {
        ...p.state,
        contacts: p.state.contacts ?? [],
        vacations: p.state.vacations ?? [],
        personalSwaps: p.state.personalSwaps ?? [],
      },
    };
  } catch {
    return initialPersisted();
  }
}

/** Resultado de aceitar a troca: `before` é o estado anterior; `changed` diz se a action alterou o estado. */
export function acceptSwapResult(
  before: MockState,
  changed: boolean,
  swapId: string,
  acceptedShiftId?: string,
): ActionResult {
  if (changed) return { ok: true };
  const sw = before.swaps.find((x) => x.id === swapId);
  const err = sw ? swapOverlapError(before, sw, acceptedShiftId ?? sw.offeredShiftIds[0]) : undefined;
  return { ok: false, error: err ?? 'Não foi possível aceitar a troca.' };
}

/** Resultado de responder ao convite extra (mesma ideia de `acceptSwapResult`). */
export function respondExtraResult(
  before: MockState,
  changed: boolean,
  input: { extraId: string; userId: string; status: string },
): ActionResult {
  if (changed) return { ok: true };
  const ex = before.extras.find((x) => x.id === input.extraId);
  const overlap = !!ex && input.status === 'accepted' && extraOverlap(before, ex, input.userId);
  return {
    ok: false,
    error: overlap ? 'Você já tem plantão nesse horário.' : 'Não foi possível responder ao convite.',
  };
}
