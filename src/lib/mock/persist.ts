import type { MockState, Role } from '../types';
import { createSeedState } from './seed';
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

export const STORAGE_KEY = 'escala-mock-v9';

export const DEFAULT_VIEW_AS: Role = 'member';
/** Grupo ativo inicial (e o que o servidor renderiza). */
export const DEFAULT_ACTIVE_GROUP_ID = 'g1';

export const initialPersisted = (): Persisted => ({
  state: createSeedState(),
  viewAs: DEFAULT_VIEW_AS,
  activeGroupId: DEFAULT_ACTIVE_GROUP_ID,
});

/** Interpreta o JSON salvo; qualquer coisa inválida (ou ausente) volta ao seed. */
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
