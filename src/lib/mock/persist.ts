import type { MockState, Role } from '../types';
import { withoutUserData } from './cleanStart';
import { groupsForUser } from './selectors';
import { CURRENT_USER_ID, createSeedState } from './seed';
import { swapOverlapError, extraOverlap } from './actions';

/** Parte do store que vai para o localStorage. */
export interface Persisted {
  state: MockState;
  viewAs: Role;
  activeGroupId: string;
}

export interface ActionResult {
  ok: boolean;
  error?: string;
}

export const STORAGE_KEY = 'escala-mock-v11';

export const DEFAULT_VIEW_AS: Role = 'member';
/** Grupo ativo inicial (e o que o servidor renderiza). */
export const DEFAULT_ACTIVE_GROUP_ID = 'g1';

/**
 * Grupo ativo de fato: o salvo, se o usuário participa dele; senão o primeiro grupo dele; sem grupos, ''.
 * Evita mostrar um grupo (de exemplo) do qual a pessoa não faz parte.
 */
export function effectiveActiveGroupId(state: MockState, userId: string, activeGroupId: string): string {
  const mine = groupsForUser(state, userId);
  return mine.some((g) => g.id === activeGroupId) ? activeGroupId : (mine[0]?.id ?? '');
}

/** Começo limpo (A-09): a pessoa logada não tem grupos, plantões, pedidos nem compromissos. */
export const initialPersisted = (): Persisted => ({
  state: withoutUserData(createSeedState(), CURRENT_USER_ID),
  viewAs: DEFAULT_VIEW_AS,
  activeGroupId: DEFAULT_ACTIVE_GROUP_ID,
});

/** Seed completo (a pessoa logada no lugar do usuário de exemplo), para "Carregar dados de exemplo". */
export const examplePersisted = (): Persisted => ({
  state: createSeedState(),
  viewAs: DEFAULT_VIEW_AS,
  activeGroupId: DEFAULT_ACTIVE_GROUP_ID,
});

/** Interpreta o JSON salvo; qualquer coisa inválida (ou ausente) volta ao começo limpo. */
export function parsePersisted(raw: string | null): Persisted {
  if (!raw) return initialPersisted();
  try {
    const p = JSON.parse(raw) as Persisted;
    return p?.state?.users && p.state.shifts && p.state.patternRequests ? p : initialPersisted();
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
