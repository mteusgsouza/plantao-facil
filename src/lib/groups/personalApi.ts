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

/** Férias pessoais do usuário (P-09); o RLS entrega só as dele (V-08). */
export const selectPersonalVacations = () =>
  supabaseBrowser().from('personal_vacations').select('id, group_id, from_date, to_date').order('from_date');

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

export interface VacationRemoteInput {
  /** `yyyy-MM-dd`, inclusivo. */
  from: string;
  to: string;
  /** Uma escala pessoal; ausente = todas. */
  groupId?: string;
  /** Plantões que viram (ou deixam de ser) folga no período. */
  shiftIds: string[];
}

/** Marca férias (P-09): grava o período e liga a folga nos plantões, tudo ou nada. */
export const markPersonalVacationRemote = (i: VacationRemoteInput) =>
  callRpc<string>('mark_personal_vacation', {
    p_from: i.from,
    p_to: i.to,
    p_group: i.groupId ?? null,
    p_shifts: i.shiftIds,
  });

/** Desfaz férias (P-09): tira a folga dos plantões e apaga os períodos que cabem no intervalo. */
export const undoPersonalVacationRemote = (i: VacationRemoteInput) =>
  callRpc<number>('undo_personal_vacation', {
    p_from: i.from,
    p_to: i.to,
    p_group: i.groupId ?? null,
    p_shifts: i.shiftIds,
  });

export interface VacationChangeInput {
  id: string;
  /** Novas datas (`yyyy-MM-dd`, inclusivo). */
  from: string;
  to: string;
  /** Folgas que saem do período (voltam a ser plantão). */
  offIds: string[];
  /** Plantões que entram no período (viram folga). */
  onIds: string[];
}

/** Altera as datas de férias já marcadas (P-09, C-11): tira e põe folgas e muda o período, tudo ou nada. */
export const changePersonalVacationRemote = (i: VacationChangeInput) =>
  callRpc<string>('change_personal_vacation', {
    p_id: i.id,
    p_from: i.from,
    p_to: i.to,
    p_off: i.offIds,
    p_on: i.onIds,
  });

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
  /** Nulo = pessoa não informada. */
  contactId: string | null;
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
