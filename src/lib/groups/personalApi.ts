import { supabaseBrowser } from '../supabase/client';
import type { ContactIcon, ExtraSlot, GroupColor, PatternDraft } from '../types';
import { callRpc, fail, type ApiResult } from './rpc';

/** Contatos pessoais do usuário (P-09); o RLS entrega só os dele (V-08). */
export const selectPersonalContacts = () =>
  supabaseBrowser().from('personal_contacts').select('id, name, color, icon').order('created_at');

/** Trocas pessoais do usuário (P-09); o RLS entrega só as dele (V-08). */
export const selectPersonalSwaps = () =>
  supabaseBrowser()
    .from('personal_swaps')
    .select('id, group_id, shift_id, contact_id, received_extra_id, note, created_at');

export interface PersonalScheduleReply {
  groupId: string;
  patternId: string;
}

export const createPersonalScheduleRemote = (name: string, color: GroupColor, pattern: PatternDraft) =>
  callRpc<PersonalScheduleReply>('create_personal_schedule', { p_name: name, p_color: color, p_pattern: pattern });

export const setPersonalScheduleRemote = (groupId: string, pattern: PatternDraft) =>
  callRpc<PersonalScheduleReply>('set_personal_schedule', { p_group: groupId, p_pattern: pattern });

export const endPersonalScheduleRemote = (groupId: string) =>
  callRpc<boolean>('end_personal_schedule', { p_group: groupId });

export const deletePersonalScheduleRemote = (groupId: string) =>
  callRpc<null>('delete_personal_schedule', { p_group: groupId });

export const setPersonalDayOffRemote = (shiftId: string, on: boolean) =>
  callRpc<null>('set_personal_day_off', { p_shift: shiftId, p_on: on });

/** Férias (P-09): folga direta em vários plantões numa transação só. */
export const setPersonalDaysOffRemote = (shiftIds: string[], on: boolean) =>
  callRpc<number>('set_personal_days_off', { p_shifts: shiftIds, p_on: on });

/** Plantão extra pessoal (P-09): dia, turno e, se quiser, início e duração. */
export interface PersonalExtraSlot extends ExtraSlot {
  /** 'HH:mm'; ausente = o turno da escala (07h/19h). */
  startTime?: string;
  /** Duração em horas (1–24), junto com `startTime`. */
  hours?: number;
}

export const addPersonalExtraRemote = (groupId: string, slot: PersonalExtraSlot) =>
  callRpc<string>('add_personal_extra', { p_group: groupId, p_slot: slot });

export const removePersonalExtraRemote = (extraId: string) =>
  callRpc<null>('remove_personal_extra', { p_extra: extraId });

export interface RegisterPersonalSwapRemoteInput {
  shiftId: string;
  contactId: string;
  note: string | null;
  /** Plantão recebido em troca (dia, turno, início e duração): obrigatório. */
  received: PersonalExtraSlot;
}

export const registerPersonalSwapRemote = (i: RegisterPersonalSwapRemoteInput) =>
  callRpc<string>('register_personal_swap', {
    p_shift: i.shiftId,
    p_contact: i.contactId,
    p_note: i.note,
    p_received: i.received,
  });

export const undoPersonalSwapRemote = (swapId: string) => callRpc<null>('undo_personal_swap', { p_swap: swapId });

export interface ContactInput {
  name: string;
  color: GroupColor;
  icon: ContactIcon;
}

/** Cria o contato (o `user_id` é o da sessão, pelo padrão da coluna) e devolve o id. */
export async function createContactRemote(input: ContactInput): Promise<ApiResult<string>> {
  const { data, error } = await supabaseBrowser().from('personal_contacts').insert(input).select('id').single();
  return error || !data ? fail(error) : { ok: true, data: (data as { id: string }).id };
}

export async function updateContactRemote(id: string, input: ContactInput): Promise<ApiResult<null>> {
  const { error } = await supabaseBrowser().from('personal_contacts').update(input).eq('id', id);
  return error ? fail(error) : { ok: true, data: null };
}

export async function deleteContactRemote(id: string): Promise<ApiResult<null>> {
  const { error } = await supabaseBrowser().from('personal_contacts').delete().eq('id', id);
  return error ? fail(error) : { ok: true, data: null };
}
