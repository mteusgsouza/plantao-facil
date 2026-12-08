import {
  createContactRemote,
  createPersonalScheduleRemote,
  deleteContactRemote,
  deletePersonalScheduleRemote,
  endPersonalScheduleRemote,
  registerPersonalSwapRemote,
  setPersonalDayOffRemote,
  setPersonalDaysOffRemote,
  addPersonalExtraRemote,
  removePersonalExtraRemote,
  type PersonalExtraSlot,
  setPersonalScheduleRemote,
  undoPersonalSwapRemote,
  updateContactRemote,
  type ContactInput,
} from '../groups/personalApi';
import { extraIdOfShiftId } from '../groups/mergeExtras';
import type { ApiResult } from '../groups/rpc';
import type { GroupColor, MockState, PatternDraft } from '../types';
import { nextColor } from './actions/groups';
import type { ActionResult } from './persist';

export interface RemotePersonalDeps {
  getState: () => MockState;
  /** uuid do usuário com sessão; `null` sem sessão. */
  getAuthUserId: () => string | null;
  refresh: () => Promise<void>;
}

export interface CreatePersonalScheduleInput {
  name: string;
  pattern: PatternDraft;
  /** Padrão: a primeira cor ainda não usada por nenhum grupo ou escala. */
  color?: GroupColor;
}
export interface PersonalScheduleResult {
  /** Vazio + `error` se o banco recusou. */
  groupId: string;
  error?: string;
}
export interface RegisterPersonalSwapInput {
  shiftId: string;
  contactId: string;
  note?: string;
  /** Plantão recebido em troca (dia, turno, início e duração): obrigatório (P-09), no mesmo mês do passado. */
  received: PersonalExtraSlot;
}
export interface SaveContactInput extends ContactInput {
  /** Ausente = contato novo. */
  id?: string;
}
export interface SaveContactResult extends ActionResult {
  id?: string;
}

const OK: ActionResult = { ok: true };
const NO_SESSION: ActionResult = { ok: false, error: 'Entre na sua conta para continuar.' };

/**
 * Escala pessoal (P-09, A-22): escalas, folga direta, trocas pessoais e contatos. Tudo vai ao Supabase (não há versão
 * local: só dado real, A-21) e o snapshot é recarregado depois de cada chamada. Só o dono lê o resultado (V-08).
 */
export function createRemotePersonalActions(d: RemotePersonalDeps) {
  const settle = async (call: Promise<ApiResult<unknown>>): Promise<ActionResult> => {
    const r = await call;
    if (!r.ok) return { ok: false, error: r.error };
    await d.refresh();
    return OK;
  };
  const guarded = (call: () => Promise<ApiResult<unknown>>) =>
    d.getAuthUserId() ? settle(call()) : Promise.resolve(NO_SESSION);

  return {
    createPersonalSchedule: async (input: CreatePersonalScheduleInput): Promise<PersonalScheduleResult> => {
      if (!d.getAuthUserId()) return { groupId: '', error: NO_SESSION.error };
      const name = input.name.trim();
      if (!name) return { groupId: '', error: 'Informe o nome da escala.' };
      const r = await createPersonalScheduleRemote(name, input.color ?? nextColor(d.getState()), input.pattern);
      if (!r.ok) return { groupId: '', error: r.error };
      await d.refresh();
      return { groupId: r.data.groupId };
    },

    savePersonalSchedule: (groupId: string, pattern: PatternDraft): Promise<ActionResult> =>
      guarded(() => setPersonalScheduleRemote(groupId, pattern)),

    endPersonalSchedule: (groupId: string): Promise<ActionResult> => guarded(() => endPersonalScheduleRemote(groupId)),

    deletePersonalSchedule: (groupId: string): Promise<ActionResult> =>
      guarded(() => deletePersonalScheduleRemote(groupId)),

    setPersonalDayOff: (shiftId: string, on: boolean): Promise<ActionResult> =>
      guarded(() => setPersonalDayOffRemote(shiftId, on)),

    setPersonalDaysOff: (shiftIds: string[], on: boolean): Promise<ActionResult> =>
      shiftIds.length ? guarded(() => setPersonalDaysOffRemote(shiftIds, on)) : Promise.resolve(OK),

    addPersonalExtra: (groupId: string, slot: PersonalExtraSlot): Promise<ActionResult> =>
      guarded(() => addPersonalExtraRemote(groupId, slot)),

    removePersonalExtra: (shiftId: string): Promise<ActionResult> => {
      const extraId = extraIdOfShiftId(shiftId);
      if (!extraId) return Promise.resolve({ ok: false, error: 'Esse plantão não é um extra.' });
      return guarded(() => removePersonalExtraRemote(extraId));
    },

    registerPersonalSwap: (input: RegisterPersonalSwapInput): Promise<ActionResult> =>
      guarded(() =>
        registerPersonalSwapRemote({
          shiftId: input.shiftId,
          contactId: input.contactId,
          note: input.note?.trim() || null,
          received: input.received,
        }),
      ),

    undoPersonalSwap: (swapId: string): Promise<ActionResult> => guarded(() => undoPersonalSwapRemote(swapId)),

    saveContact: async (input: SaveContactInput): Promise<SaveContactResult> => {
      if (!d.getAuthUserId()) return NO_SESSION;
      const { id, ...fields } = input;
      const name = fields.name.trim();
      if (!name) return { ok: false, error: 'Escreva o nome do contato.' };
      const r = id
        ? await updateContactRemote(id, { ...fields, name })
        : await createContactRemote({ ...fields, name });
      if (!r.ok) return { ok: false, error: r.error };
      await d.refresh();
      return { ok: true, id: id ?? (r.data as string) };
    },

    deleteContact: (id: string): Promise<ActionResult> => guarded(() => deleteContactRemote(id)),
  };
}
