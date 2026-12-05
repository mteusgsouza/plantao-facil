import { supabaseBrowser } from '../supabase/client';
import { callRpc } from './rpc';

const OVERRIDE_COLUMNS =
  'id, group_id, pattern_id, assigned_user_id, starts_at, ends_at, period, kind, status, ' +
  'shift_transfers(seq, type, from_user_id, to_user_id, at, request_id)';

/** Plantões que mudaram de mãos e terminam desde `from` (ISO), com a cadeia que o RLS permite (T-06). */
export const selectShiftOverrides = (from: string) =>
  supabaseBrowser().from('shift_overrides').select(OVERRIDE_COLUMNS).gte('ends_at', from);

/** Pedidos pendentes e os criados desde `from` (ISO); o RLS entrega só os das partes e do gerente do grupo. */
export const selectSwapRequests = (from: string) =>
  supabaseBrowser().from('swap_requests').select('*').or(`status.eq.pending,created_at.gte.${from}`);

/** Marca como expirados os pedidos cujo plantão já começou. Melhor esforço: toda RPC de troca também faz isso. */
export async function expireSwapRequestsRemote(): Promise<void> {
  try {
    await supabaseBrowser().rpc('expire_swap_requests');
  } catch {
    /* sem rede: a próxima chamada tenta de novo */
  }
}

export interface RequestSwapRemoteInput {
  shiftId: string;
  /** uuid remoto do colega. */
  targetId: string;
  offeredShiftIds: string[];
  message: string;
}
export const requestSwapRemote = (i: RequestSwapRemoteInput) =>
  callRpc<string>('request_swap', {
    p_shift: i.shiftId,
    p_target: i.targetId,
    p_offered: i.offeredShiftIds,
    p_message: i.message,
  });

export const requestUndoRemote = (swapId: string, message: string) =>
  callRpc<string>('request_undo', { p_swap: swapId, p_message: message });

export const requestReturnRemote = (shiftId: string, offeredShiftIds: string[], message: string) =>
  callRpc<string>('request_return', { p_shift: shiftId, p_offered: offeredShiftIds, p_message: message });

export const acceptSwapRemote = (swapId: string, acceptedShiftId?: string) =>
  callRpc<null>('accept_swap', { p_swap: swapId, p_accepted: acceptedShiftId ?? null });

export const rejectSwapRemote = (swapId: string) => callRpc<null>('reject_swap', { p_swap: swapId });

export const cancelSwapRemote = (swapId: string) => callRpc<null>('cancel_swap', { p_swap: swapId });
