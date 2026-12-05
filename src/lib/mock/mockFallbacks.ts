import * as A from './actions';
import type { Persisted, ActionResult } from './persist';
import type { MockFallbacks } from './remoteActions';
import { CURRENT_USER_ID } from './seed';
import type { MockState } from '../types';

export interface MockFallbackDeps {
  getPersisted: () => Persisted;
  update: (fn: (s: MockState) => MockState) => void;
  commit: (next: Persisted) => void;
  /** Aplica a action e diz se ela alterou o estado. */
  decided: (fn: (s: MockState) => MockState) => ActionResult;
}

/** Versões só-mock das ações que também existem remotas (alternativa para os grupos de exemplo). */
export function createMockFallbacks({ getPersisted, update, commit, decided }: MockFallbackDeps): MockFallbacks {
  return {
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
    createPattern: (input) => {
      const id = A.newId('p');
      update((s) => A.createPattern(s, id, { ...input, userId: CURRENT_USER_ID }));
      return id;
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
