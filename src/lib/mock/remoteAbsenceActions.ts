import {
  cancelLeaveRemote,
  clearShiftAbsenceRemote,
  decideLeaveRemote,
  requestLeaveRemote,
  setShiftAbsenceRemote,
} from '../groups/absencesApi';
import { isRemoteShiftId } from '../groups/mergeTransfers';
import type { ApiResult } from '../groups/rpc';
import type { MockState } from '../types';
import type { DecideLeaveInput, MarkAbsenceInput, RequestLeaveInput } from './actions';
import type { ActionResult } from './persist';
import type { SwapSendResult } from './remoteSwapActions';

/** Versões só-mock (grupo de exemplo); o store as fornece. */
export interface AbsenceMockFallbacks {
  markAbsence: (input: MarkAbsenceInput) => string;
  clearAbsence: (shiftId: string) => void;
  requestLeave: (input: RequestLeaveInput) => string;
  cancelLeave: (id: string) => void;
  decideLeave: (id: string, input: DecideLeaveInput) => ActionResult;
}

export interface RemoteAbsenceDeps {
  getState: () => MockState;
  /** uuid do usuário com sessão; `null` sem sessão (tudo cai no mock). */
  getAuthUserId: () => string | null;
  refresh: () => Promise<void>;
  mock: AbsenceMockFallbacks;
}

const OK: ActionResult = { ok: true };

/**
 * Faltas, atestados e pedidos de folga: em grupo real (plantão com id de regra do banco, ou pedido de grupo `remote`)
 * vão ao Supabase, onde a aprovação da folga é uma transação (A-15); nos grupos de exemplo seguem o mock. Depois de
 * cada chamada o snapshot é recarregado. Sem anexo de atestado em grupo real (dado de saúde, V-06).
 */
export function createRemoteAbsenceActions(d: RemoteAbsenceDeps) {
  const remoteShift = (shiftId: string) => !!d.getAuthUserId() && isRemoteShiftId(shiftId);
  const remoteLeave = (id: string) => {
    const leave = d.getState().leaves.find((l) => l.id === id);
    return !!d.getAuthUserId() && !!leave && !!d.getState().groups.find((g) => g.id === leave.groupId)?.remote;
  };
  const settle = async (call: Promise<ApiResult<unknown>>): Promise<ActionResult> => {
    const r = await call;
    if (!r.ok) return { ok: false, error: r.error };
    await d.refresh();
    return OK;
  };

  return {
    markAbsence: async (input: MarkAbsenceInput): Promise<SwapSendResult> => {
      if (!remoteShift(input.shiftId)) return { id: d.mock.markAbsence(input) };
      const type = input.type === 'absence' ? 'absence' : 'medical_leave';
      const r = await settle(setShiftAbsenceRemote(input.shiftId, type, input.note?.trim() || null));
      return r.ok ? { id: input.shiftId } : { id: '', error: r.error };
    },

    clearAbsence: async (shiftId: string): Promise<ActionResult> => {
      if (!remoteShift(shiftId)) {
        d.mock.clearAbsence(shiftId);
        return OK;
      }
      return settle(clearShiftAbsenceRemote(shiftId));
    },

    requestLeave: async (input: RequestLeaveInput): Promise<SwapSendResult> => {
      if (!input.shiftIds[0] || !remoteShift(input.shiftIds[0])) return { id: d.mock.requestLeave(input) };
      const r = await requestLeaveRemote(input.shiftIds, input.reason, input.note?.trim() || null);
      if (!r.ok) return { id: '', error: r.error };
      await d.refresh();
      return { id: r.data };
    },

    cancelLeave: async (id: string): Promise<ActionResult> => {
      if (!remoteLeave(id)) {
        d.mock.cancelLeave(id);
        return OK;
      }
      return settle(cancelLeaveRemote(id));
    },

    decideLeave: async (id: string, input: DecideLeaveInput): Promise<ActionResult> => {
      if (!remoteLeave(id)) return d.mock.decideLeave(id, input);
      return settle(decideLeaveRemote(id, input.approve, input.managerNote));
    },
  };
}
