import type { Shift, ShiftTransfer, SwapRequest } from '../types';
import { contactUserId } from '../personal/contacts';
import { toLocalUserId } from './ids';
import type { ShiftOverrideRow, SwapRequestRow } from './rows';

const UUID = '[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}';
const REMOTE_SHIFT_ID = new RegExp(`^sh_${UUID}_[0-9]{10}$`);

/** Id de plantão gerado por regra de grupo real (`sh_<uuid da regra>_<yyyyMMddHH>`); os locais usam outro formato. */
export const isRemoteShiftId = (id: string): boolean => REMOTE_SHIFT_ID.test(id);

/** Eventos que não mudam quem é dono original: `extra` e `leave` só registram o contexto. */
const CONTEXT_ONLY = new Set(['extra', 'leave']);

/**
 * Plantão que mudou de mãos, a partir da linha do banco. Quem não está na cadeia (T-06) não recebe os eventos: para
 * essa pessoa o dono original é o dono atual e não há `history` (só vê quem está com o plantão).
 */
export function toOverrideShift(row: ShiftOverrideRow, authUserId: string): Shift {
  const events = [...(row.shift_transfers ?? [])].sort((a, b) => a.seq - b.seq);
  const history: ShiftTransfer[] = events.map((e) => ({
    type: e.type,
    fromUserId: toLocalUserId(e.from_user_id, authUserId),
    toUserId: toLocalUserId(e.to_user_id, authUserId),
    at: new Date(e.at).toISOString(),
    ...(e.request_id ? { requestId: e.request_id } : {}),
  }));
  // Passado adiante numa troca pessoal (P-09): `applyPersonalSwaps` coloca o contato certo.
  const assignedUserId =
    row.status === 'given_away' ? contactUserId() : toLocalUserId(row.assigned_user_id, authUserId);
  const first = history[0];
  const lastSwap = events.findLast((e) => e.type === 'swap' || e.type === 'cover');
  return {
    id: row.id,
    groupId: row.group_id,
    scheduleId: row.pattern_id,
    originalUserId: first && !CONTEXT_ONLY.has(first.type) ? first.fromUserId : assignedUserId,
    assignedUserId,
    startsAt: new Date(row.starts_at).toISOString(),
    endsAt: new Date(row.ends_at).toISOString(),
    period: row.period,
    kind: 'regular',
    status: row.status === 'given_away' ? 'swapped' : row.status,
    ...(history.length ? { history } : {}),
    ...(lastSwap?.request_id ? { swapRequestId: lastSwap.request_id } : {}),
  };
}

/** Pedido do banco no formato do app; pendente cujo plantão já começou aparece como expirado (o banco marca em seguida). */
export function toSwapRequest(row: SwapRequestRow, authUserId: string, now: Date): SwapRequest {
  const lapsed = row.status === 'pending' && new Date(row.expires_at).getTime() <= now.getTime();
  return {
    id: row.id,
    kind: row.kind,
    ...(row.undo_of ? { undoOfSwapId: row.undo_of } : {}),
    requesterId: toLocalUserId(row.requester_id, authUserId),
    targetId: toLocalUserId(row.target_id, authUserId),
    requesterShiftId: row.requester_shift_id,
    offeredShiftIds: row.offered_shift_ids,
    ...(row.accepted_shift_id ? { acceptedShiftId: row.accepted_shift_id } : {}),
    status: lapsed ? 'expired' : row.status,
    message: row.message,
    createdAt: row.created_at,
    ...(row.responded_at ? { respondedAt: row.responded_at } : {}),
  };
}

/** Quem pede troca tem o plantão marcado com o pedido pendente (como no mock: some da lista de plantões negociáveis). */
export function markPendingSwaps(shifts: Shift[], swaps: SwapRequest[]): Shift[] {
  const pending = new Map(
    swaps
      .filter((w) => w.status === 'pending' && (w.kind ?? 'swap') === 'swap' && isRemoteShiftId(w.requesterShiftId))
      .map((w) => [w.requesterShiftId, w.id]),
  );
  return pending.size
    ? shifts.map((x) => (pending.has(x.id) ? { ...x, swapRequestId: pending.get(x.id) } : x))
    : shifts;
}
