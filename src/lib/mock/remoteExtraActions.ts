import {
  cancelExtraOfferRemote,
  cancelExtraRemote,
  createExtraOfferRemote,
  createExtraRemote,
  decideExtraOfferRemote,
  respondExtraRemote,
} from '../groups/extrasApi';
import { toRemoteUserId } from '../groups/ids';
import type { ApiResult } from '../groups/rpc';
import type { ExtraInviteStatus, MockState } from '../types';
import type { CreateExtraInput, DecideExtraOfferInput, OfferExtraInput } from './actions';
import { freeMembersForState } from './internal';
import type { ActionResult } from './persist';
import type { SwapSendResult } from './remoteSwapActions';
import { CURRENT_USER_ID } from './emptyState';

/** Versões só-mock (sem grupo real); o store as fornece. */
export interface ExtraMockFallbacks {
  createExtra: (input: CreateExtraInput) => string;
  respondExtra: (extraId: string, userId: string, status: ExtraInviteStatus) => ActionResult;
  offerExtra: (input: OfferExtraInput) => string;
  cancelExtraOffer: (id: string) => void;
  decideExtraOffer: (id: string, input: DecideExtraOfferInput) => ActionResult;
}

export interface RemoteExtraDeps {
  getState: () => MockState;
  /** uuid do usuário com sessão; `null` sem sessão (tudo cai no mock). */
  getAuthUserId: () => string | null;
  refresh: () => Promise<void>;
  mock: ExtraMockFallbacks;
}

const OK: ActionResult = { ok: true };

/** Convidados de um extra novo: os escolhidos, ou todos os livres (E-02), nunca o próprio gerente. */
function inviteesOf(s: MockState, input: CreateExtraInput): string[] {
  const ids =
    input.inviteUserIds ??
    freeMembersForState(s, input.groupId, input.startsAt, input.endsAt)
      .filter((m) => m.available)
      .map((m) => m.userId);
  return ids.filter((id) => id !== CURRENT_USER_ID);
}

/**
 * Plantão extra e ofertas de extra: em grupo real (grupo `remote`) vão ao Supabase, onde aceitar é uma transação que
 * respeita as vagas e a sobreposição em qualquer grupo (A-16); sem grupo real seguem o mock local. Depois de cada
 * chamada o snapshot é recarregado. Só a própria pessoa responde ao próprio convite em grupo real.
 */
export function createRemoteExtraActions(d: RemoteExtraDeps) {
  const groupRemote = (groupId: string) =>
    !!d.getAuthUserId() && !!d.getState().groups.find((g) => g.id === groupId)?.remote;
  const extraRemote = (id: string) => {
    const ex = d.getState().extras.find((x) => x.id === id);
    return !!ex && groupRemote(ex.groupId);
  };
  const offerRemote = (id: string) => {
    const o = d.getState().extraOffers.find((x) => x.id === id);
    return !!o && groupRemote(o.groupId);
  };
  const settle = async (call: Promise<ApiResult<unknown>>): Promise<ActionResult> => {
    const r = await call;
    if (!r.ok) return { ok: false, error: r.error };
    await d.refresh();
    return OK;
  };

  return {
    createExtra: async (input: CreateExtraInput): Promise<SwapSendResult> => {
      const auth = d.getAuthUserId();
      if (!auth || !groupRemote(input.groupId)) return { id: d.mock.createExtra(input) };
      const r = await createExtraRemote({
        groupId: input.groupId,
        date: input.date ?? input.startsAt.slice(0, 10),
        period: input.period,
        slots: input.slots,
        invitedUserIds: inviteesOf(d.getState(), input).map((id) => toRemoteUserId(id, auth)),
        note: input.note?.trim() || null,
      });
      if (!r.ok) return { id: '', error: r.error };
      await d.refresh();
      return { id: r.data };
    },

    respondExtra: async (extraId: string, userId: string, status: ExtraInviteStatus): Promise<ActionResult> => {
      if (!extraRemote(extraId)) return d.mock.respondExtra(extraId, userId, status);
      if (userId !== CURRENT_USER_ID || status === 'pending')
        return { ok: false, error: 'Só a própria pessoa aceita ou recusa o convite.' };
      return settle(respondExtraRemote(extraId, status === 'accepted'));
    },

    cancelExtra: async (extraId: string): Promise<ActionResult> => {
      if (!extraRemote(extraId)) return { ok: false, error: 'Esse extra não pode ser cancelado.' };
      return settle(cancelExtraRemote(extraId));
    },

    offerExtra: async (input: OfferExtraInput): Promise<SwapSendResult> => {
      if (!groupRemote(input.groupId)) return { id: d.mock.offerExtra(input) };
      const r = await createExtraOfferRemote(input.groupId, input.slots, input.note?.trim() || null);
      if (!r.ok) return { id: '', error: r.error };
      await d.refresh();
      return { id: r.data };
    },

    cancelExtraOffer: async (id: string): Promise<ActionResult> => {
      if (!offerRemote(id)) {
        d.mock.cancelExtraOffer(id);
        return OK;
      }
      return settle(cancelExtraOfferRemote(id));
    },

    decideExtraOffer: async (id: string, input: DecideExtraOfferInput): Promise<ActionResult> => {
      if (!offerRemote(id)) return d.mock.decideExtraOffer(id, input);
      return settle(decideExtraOfferRemote(id, input.approvedSlots, input.managerNote));
    },
  };
}
