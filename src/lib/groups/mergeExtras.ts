import type { ExtraOffer, ExtraRequest, MockState, Shift } from '../types';
import { toLocalUserId } from './ids';
import type { ExtraOfferRow, ExtraShiftRow, RemoteSnapshot } from './rows';

const UUID = '[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}';
const REMOTE_EXTRA_SHIFT_ID = new RegExp(`^rx_${UUID}_${UUID}$`);

/** Id do plantão que o aceite de um extra de grupo real gera: `rx_<uuid do extra>_<uuid da pessoa>`. */
export const remoteExtraShiftId = (extraId: string, userId: string): string => `rx_${extraId}_${userId}`;

/** É plantão extra de grupo real? Esse não é trocável, nem recebe falta ou folga (A-16). */
export const isRemoteExtraShiftId = (id: string): boolean => REMOTE_EXTRA_SHIFT_ID.test(id);

/** O uuid do extra de um plantão `rx_<extra>_<pessoa>`; `null` se não for extra de grupo real. */
export const extraIdOfShiftId = (id: string): string | null => (isRemoteExtraShiftId(id) ? id.slice(3, 3 + 36) : null);

/** Extra do banco no formato do app. Os convites são só os que o RLS entregou (colegas veem apenas os aceites). */
export function toExtraRequest(row: ExtraShiftRow, authUserId: string): ExtraRequest {
  return {
    id: row.id,
    groupId: row.group_id,
    createdBy: row.created_by ? toLocalUserId(row.created_by, authUserId) : '',
    startsAt: new Date(row.starts_at).toISOString(),
    endsAt: new Date(row.ends_at).toISOString(),
    period: row.period,
    slots: row.slots,
    ...(row.note ? { note: row.note } : {}),
    invites: (row.extra_assignments ?? []).map((a) => ({
      userId: toLocalUserId(a.user_id, authUserId),
      status: a.status,
    })),
    createdAt: row.created_at,
  };
}

/** Plantões extra aceitos (um por pessoa que aceitou, entre as que a pessoa logada pode ver). */
export function toExtraShifts(row: ExtraShiftRow, authUserId: string): Shift[] {
  const createdBy = row.created_by ? toLocalUserId(row.created_by, authUserId) : '';
  return (row.extra_assignments ?? [])
    .filter((a) => a.status === 'accepted')
    .map((a) => {
      const userId = toLocalUserId(a.user_id, authUserId);
      return {
        id: remoteExtraShiftId(row.id, a.user_id),
        groupId: row.group_id,
        originalUserId: userId,
        assignedUserId: userId,
        startsAt: new Date(row.starts_at).toISOString(),
        endsAt: new Date(row.ends_at).toISOString(),
        period: row.period,
        kind: 'extra' as const,
        status: 'scheduled' as const,
        history: [
          { type: 'extra' as const, fromUserId: createdBy, toUserId: userId, at: a.responded_at ?? row.created_at },
        ],
      };
    });
}

/** Oferta de extra do banco no formato do app. */
export function toExtraOffer(row: ExtraOfferRow, authUserId: string): ExtraOffer {
  return {
    id: row.id,
    userId: toLocalUserId(row.user_id, authUserId),
    groupId: row.group_id,
    slots: row.slots,
    ...(row.note ? { note: row.note } : {}),
    status: row.status,
    ...(row.approved_slots ? { approvedSlots: row.approved_slots } : {}),
    createdAt: row.created_at,
    ...(row.decided_at ? { decidedAt: row.decided_at } : {}),
    ...(row.decided_by ? { decidedBy: toLocalUserId(row.decided_by, authUserId) } : {}),
    ...(row.manager_note ? { managerNote: row.manager_note } : {}),
  };
}

/**
 * Extras, plantões extra aceitos e ofertas de extra de grupo real vêm do banco (A-16). Os locais de grupo real
 * (feitos antes da Fase 7, nunca vistos pelos colegas) são descartados (T-08); os locais de outros grupos ficam.
 */
export function mergeExtras(
  state: MockState,
  snap: RemoteSnapshot,
  authUserId: string,
  isRemoteGroup: (groupId: string) => boolean,
): Pick<MockState, 'extras' | 'extraOffers'> & { extraShifts: Shift[] } {
  const rows = snap.extras ?? [];
  return {
    extras: [
      ...state.extras.filter((x) => !isRemoteGroup(x.groupId)),
      ...rows.map((r) => toExtraRequest(r, authUserId)),
    ],
    extraOffers: [
      ...state.extraOffers.filter((o) => !isRemoteGroup(o.groupId)),
      ...(snap.extraOffers ?? []).map((r) => toExtraOffer(r, authUserId)),
    ],
    extraShifts: rows.flatMap((r) => toExtraShifts(r, authUserId)),
  };
}
