import { toRemoteUserId } from '../groups/ids';
import { isRemoteShiftId } from '../groups/mergeTransfers';
import type { ApiResult } from '../groups/rpc';
import {
  acceptSwapRemote,
  cancelSwapRemote,
  rejectSwapRemote,
  requestReturnRemote,
  requestSwapRemote,
  requestUndoRemote,
} from '../groups/swapsApi';
import type { MockState } from '../types';
import type { RequestReturnInput, RequestSwapInput, RequestUndoInput } from './actions';
import type { ActionResult } from './persist';

/** Resultado de enviar um pedido: `id` vazio + `error` quando o banco (ou o mock) recusou. */
export interface SwapSendResult {
  id: string;
  error?: string;
}

/** Versões só-mock (grupo de exemplo); o store as fornece. */
export interface SwapMockFallbacks {
  requestSwap: (input: RequestSwapInput) => string;
  requestUndo: (input: Omit<RequestUndoInput, 'userId' | 'now'>) => string;
  requestReturn: (input: Omit<RequestReturnInput, 'userId' | 'now'>) => string;
  acceptSwap: (swapId: string, acceptedShiftId?: string) => ActionResult;
  rejectSwap: (swapId: string) => void;
  cancelSwap: (swapId: string) => void;
}

export interface RemoteSwapDeps {
  getState: () => MockState;
  /** uuid do usuário com sessão; `null` sem sessão (tudo cai no mock). */
  getAuthUserId: () => string | null;
  refresh: () => Promise<void>;
  mock: SwapMockFallbacks;
}

const OK: ActionResult = { ok: true };

/**
 * Trocas, desfazer e pedir de volta: em grupo real (plantão ou pedido com id de regra do banco) vão ao Supabase, onde o
 * aceite é uma transação (A-14); nos grupos de exemplo seguem o mock. Depois de cada chamada o snapshot é recarregado.
 */
export function createRemoteSwapActions(d: RemoteSwapDeps) {
  const remoteShift = (shiftId: string) => !!d.getAuthUserId() && isRemoteShiftId(shiftId);
  const remoteSwap = (swapId: string) => {
    const sw = d.getState().swaps.find((x) => x.id === swapId);
    return !!sw && remoteShift(sw.requesterShiftId);
  };
  const send = async (call: Promise<ApiResult<string>>): Promise<SwapSendResult> => {
    const r = await call;
    if (!r.ok) return { id: '', error: r.error };
    await d.refresh();
    return { id: r.data };
  };
  const settle = async (call: Promise<ApiResult<unknown>>): Promise<ActionResult> => {
    const r = await call;
    if (!r.ok) return { ok: false, error: r.error };
    await d.refresh();
    return OK;
  };

  return {
    requestSwap: async (input: RequestSwapInput): Promise<SwapSendResult> => {
      const auth = d.getAuthUserId();
      if (!auth || !remoteShift(input.requesterShiftId)) return { id: d.mock.requestSwap(input) };
      return send(
        requestSwapRemote({
          shiftId: input.requesterShiftId,
          targetId: toRemoteUserId(input.targetId, auth),
          offeredShiftIds: input.offeredShiftIds,
          message: input.message?.trim() ?? '',
        }),
      );
    },

    requestUndo: async (input: Omit<RequestUndoInput, 'userId' | 'now'>): Promise<SwapSendResult> => {
      if (!remoteSwap(input.swapId)) return { id: d.mock.requestUndo(input) };
      return send(requestUndoRemote(input.swapId, input.message.trim()));
    },

    requestReturn: async (input: Omit<RequestReturnInput, 'userId' | 'now'>): Promise<SwapSendResult> => {
      if (!remoteShift(input.shiftId)) return { id: d.mock.requestReturn(input) };
      return send(requestReturnRemote(input.shiftId, input.offeredShiftIds, input.message.trim()));
    },

    acceptSwap: async (swapId: string, acceptedShiftId?: string): Promise<ActionResult> => {
      if (!remoteSwap(swapId)) return d.mock.acceptSwap(swapId, acceptedShiftId);
      return settle(acceptSwapRemote(swapId, acceptedShiftId));
    },

    rejectSwap: async (swapId: string): Promise<ActionResult> => {
      if (!remoteSwap(swapId)) {
        d.mock.rejectSwap(swapId);
        return OK;
      }
      return settle(rejectSwapRemote(swapId));
    },

    cancelSwap: async (swapId: string): Promise<ActionResult> => {
      if (!remoteSwap(swapId)) {
        d.mock.cancelSwap(swapId);
        return OK;
      }
      return settle(cancelSwapRemote(swapId));
    },
  };
}
