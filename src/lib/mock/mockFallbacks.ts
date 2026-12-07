import * as A from './actions';
import { acceptSwapResult, respondExtraResult, type Persisted, type ActionResult } from './persist';
import type { AbsenceMockFallbacks } from './remoteAbsenceActions';
import type { ExtraMockFallbacks } from './remoteExtraActions';
import type { MockFallbacks } from './remoteActions';
import type { SwapMockFallbacks } from './remoteSwapActions';
import { CURRENT_USER_ID } from './emptyState';
import type { MockState } from '../types';

export interface MockFallbackDeps {
  getPersisted: () => Persisted;
  update: (fn: (s: MockState) => MockState) => void;
  commit: (next: Persisted) => void;
  /** Aplica a action e diz se ela alterou o estado. */
  decided: (fn: (s: MockState) => MockState) => ActionResult;
}

/** Versões só-mock das ações que também existem remotas (alternativa quando não há grupo real). */
export function createMockFallbacks({
  getPersisted,
  update,
  commit,
  decided,
}: MockFallbackDeps): MockFallbacks & SwapMockFallbacks & AbsenceMockFallbacks & ExtraMockFallbacks {
  /** Aplica a action e devolve o id, ou '' se ela não alterou o estado (pedido não permitido). */
  const created = (prefix: string, fn: (s: MockState, id: string) => MockState): string => {
    const id = A.newId(prefix);
    const before = getPersisted().state;
    update((s) => fn(s, id));
    return getPersisted().state === before ? '' : id;
  };
  return {
    requestSwap: (input) => {
      const id = A.newId('sw');
      update((s) => A.requestSwap(s, id, input));
      return id;
    },
    requestUndo: (input) => created('sw', (s, id) => A.requestUndo(s, id, { ...input, userId: CURRENT_USER_ID })),
    requestReturn: (input) => created('sw', (s, id) => A.requestReturn(s, id, { ...input, userId: CURRENT_USER_ID })),
    acceptSwap: (swapId, acceptedShiftId) => {
      const before = getPersisted().state;
      update((s) => A.acceptSwap(s, swapId, acceptedShiftId));
      return acceptSwapResult(before, getPersisted().state !== before, swapId, acceptedShiftId);
    },
    rejectSwap: (swapId) => update((s) => A.rejectSwap(s, swapId)),
    cancelSwap: (swapId) => update((s) => A.cancelSwap(s, swapId)),
    markAbsence: (input) => {
      const id = A.newId('ab');
      update((s) => A.markAbsence(s, id, input));
      return id;
    },
    clearAbsence: (shiftId) => update((s) => A.clearAbsence(s, shiftId)),
    requestLeave: (input) => created('lv', (s, id) => A.requestLeave(s, id, input)),
    cancelLeave: (id) => update((s) => A.cancelLeave(s, id)),
    decideLeave: (id, input) => decided((s) => A.decideLeave(s, id, input)),
    createExtra: (input) => created('x', (s, id) => A.createExtra(s, id, input)),
    respondExtra: (extraId, userId, status) => {
      const before = getPersisted().state;
      update((s) => A.respondExtra(s, extraId, userId, status));
      return respondExtraResult(before, getPersisted().state !== before, { extraId, userId, status });
    },
    offerExtra: (input) => created('eo', (s, id) => A.offerExtra(s, id, input)),
    cancelExtraOffer: (id) => update((s) => A.cancelExtraOffer(s, id)),
    decideExtraOffer: (id, input) => decided((s) => A.decideExtraOffer(s, id, input)),
    createGroup: (input) => {
      const id = A.newId('g');
      const state = A.createGroup(getPersisted().state, id, { ...input, userId: CURRENT_USER_ID });
      if (state === getPersisted().state) return '';
      commit({ ...getPersisted(), state, activeGroupId: id });
      return id;
    },
    requestPattern: (input) => {
      const id = A.newId('pr');
      let applied = false;
      let outId = '';
      update((s) => {
        const r = A.requestPattern(s, id, { ...input, userId: CURRENT_USER_ID });
        applied = r.applied;
        outId = r.id;
        return r.state;
      });
      return { id: outId, applied };
    },
    cancelPatternRequest: (id) => update((s) => A.cancelPatternRequest(s, id)),
    decidePattern: (id, input) => decided((s) => A.decidePattern(s, id, input)),
    updateGroup: (groupId, patch) => update((s) => A.updateGroup(s, groupId, patch)),
    setMemberRole: (groupId, userId, role) => update((s) => A.setMemberRole(s, groupId, userId, role)),
    setMyOnDuty: (groupId, onDuty, localOnly) => {
      // Grupo real: o vínculo vem do banco; aqui só a parte local (escala e plantões).
      if (localOnly) {
        if (!onDuty) update((s) => A.dropDutyData(s, groupId, CURRENT_USER_ID));
        return { ok: true };
      }
      const r = decided((s) => A.setMyOnDuty(s, groupId, CURRENT_USER_ID, onDuty));
      return r.ok ? r : { ok: false, error: 'Não foi possível mudar.' };
    },
  };
}
