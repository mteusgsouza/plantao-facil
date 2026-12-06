import { supabaseBrowser } from '../supabase/client';
import type { ExtraSlot } from '../types';
import { callRpc } from './rpc';

/** Extras não cancelados que terminam desde `from` (ISO), com os convites que o RLS deixa a pessoa ver. */
export const selectExtraShifts = (from: string) =>
  supabaseBrowser()
    .from('extra_shifts')
    .select('*, extra_assignments(user_id, status, responded_at)')
    .neq('status', 'cancelled')
    .gte('ends_at', from);

/** Ofertas de extra pendentes e as criadas desde `from` (ISO); o RLS entrega só as da pessoa e, ao gerente, as do grupo. */
export const selectExtraOffers = (from: string) =>
  supabaseBrowser().from('extra_offers').select('*').or(`status.eq.pending,created_at.gte.${from}`);

export interface CreateExtraRemoteInput {
  groupId: string;
  /** yyyy-MM-dd */
  date: string;
  period: 'day' | 'night';
  slots: number;
  /** uuids remotos dos convidados. */
  invitedUserIds: string[];
  note: string | null;
}

export const createExtraRemote = (i: CreateExtraRemoteInput) =>
  callRpc<string>('create_extra', {
    p_group: i.groupId,
    p_date: i.date,
    p_period: i.period,
    p_slots: i.slots,
    p_invited: i.invitedUserIds,
    p_note: i.note,
  });

export const respondExtraRemote = (extraId: string, accept: boolean) =>
  callRpc<null>('respond_extra', { p_extra: extraId, p_accept: accept });

export const cancelExtraRemote = (extraId: string) => callRpc<null>('cancel_extra', { p_extra: extraId });

export const createExtraOfferRemote = (groupId: string, slots: ExtraSlot[], note: string | null) =>
  callRpc<string>('create_extra_offer', { p_group: groupId, p_slots: slots, p_note: note });

export const cancelExtraOfferRemote = (id: string) => callRpc<null>('cancel_extra_offer', { p_id: id });

export const decideExtraOfferRemote = (id: string, approved: ExtraSlot[], note?: string) =>
  callRpc<null>('decide_extra_offer', { p_id: id, p_approved: approved, p_note: note ?? null });
