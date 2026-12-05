import {
  cancelJoinRemote,
  cancelPatternRemote,
  createGroupRemote,
  decideJoinRemote,
  decidePatternRemote,
  requestJoinRemote,
  requestPatternRemote,
  setMemberRoleRemote,
  setMyOnDutyRemote,
  updateGroupRemote,
  type ApiResult,
} from '../groups/api';
import { toRemoteUserId } from '../groups/ids';
import type { Group, MockState, Role } from '../types';
import { nextColor, type CreateGroupInput, type DecidePatternInput, type RequestPatternInput } from './actions';
import type { ActionResult } from './persist';

export type PatternRequestInput = Omit<RequestPatternInput, 'userId'> & { inviteCode?: string };
export interface PatternRequestResult {
  id: string;
  applied: boolean;
  error?: string;
}

/** Ações locais (mock) que as remotas usam como alternativa; o store as fornece. */
export interface MockFallbacks {
  createGroup: (input: Omit<CreateGroupInput, 'userId'>) => string;
  requestPattern: (input: Omit<RequestPatternInput, 'userId'>) => { id: string; applied: boolean };
  cancelPatternRequest: (id: string) => void;
  decidePattern: (id: string, input: DecidePatternInput) => ActionResult;
  updateGroup: (groupId: string, patch: Partial<Omit<Group, 'id'>>) => void;
  setMemberRole: (groupId: string, userId: string, role: Role) => void;
  /** Parte local de "faço plantão": marca o vínculo (mock) ou só desativa a escala/plantões (grupo real). */
  setMyOnDuty: (groupId: string, onDuty: boolean, localOnly: boolean) => ActionResult;
}

export interface RemoteActionsDeps {
  getState: () => MockState;
  /** uuid do usuário com sessão; `null` sem sessão (tudo cai no mock). */
  getAuthUserId: () => string | null;
  refresh: () => Promise<void>;
  setActiveGroupId: (id: string) => void;
  mock: MockFallbacks;
}

const OK: ActionResult = { ok: true };

/** Ações do store que falam com o Supabase quando o grupo/pedido é remoto e usam o mock nos demais. */
export function createRemoteActions(d: RemoteActionsDeps) {
  const isRemoteGroup = (groupId: string) => !!d.getState().groups.find((g) => g.id === groupId)?.remote;
  const isRemoteRequest = (id: string) => {
    const r = d.getState().patternRequests.find((x) => x.id === id);
    return !!r && isRemoteGroup(r.groupId);
  };
  const isJoin = (id: string) => d.getState().patternRequests.find((x) => x.id === id)?.kind === 'join';
  /** Espera o Supabase, recarrega o snapshot se deu certo e converte para `ActionResult`. */
  const settle = async (call: Promise<ApiResult<unknown>>): Promise<ActionResult> => {
    const r = await call;
    if (!r.ok) return { ok: false, error: r.error };
    await d.refresh();
    return OK;
  };

  return {
    /** Com sessão o grupo é remoto (cor = próxima livre). Lança `Error` com a mensagem do banco se falhar. */
    createGroup: async (input: Omit<CreateGroupInput, 'userId'>): Promise<string> => {
      if (!d.getAuthUserId()) return d.mock.createGroup(input);
      const name = input.name.trim();
      if (!name) return '';
      const r = await createGroupRemote({ ...input, name, color: nextColor(d.getState()) });
      if (!r.ok) throw new Error(r.error);
      await d.refresh();
      d.setActiveGroupId(r.data);
      return r.data;
    },

    requestPattern: async (input: PatternRequestInput): Promise<PatternRequestResult> => {
      const { inviteCode, ...rest } = input;
      const group = d.getState().groups.find((g) => g.id === rest.groupId);
      const code = inviteCode ?? group?.inviteCode;
      if (rest.kind === 'join' && d.getAuthUserId() && (group?.remote || inviteCode) && code) {
        const r = await requestJoinRemote(code, rest.pattern);
        if (!r.ok) return { id: '', applied: false, error: r.error };
        await d.refresh();
        return { id: r.data, applied: false };
      }
      if (rest.kind === 'change' && group?.remote && d.getAuthUserId()) {
        const r = await requestPatternRemote(rest.groupId, rest.pattern);
        if (!r.ok) return { id: '', applied: false, error: r.error };
        await d.refresh();
        return r.data;
      }
      return d.mock.requestPattern(rest);
    },

    cancelPatternRequest: async (id: string): Promise<ActionResult> => {
      if (isRemoteRequest(id)) return settle(isJoin(id) ? cancelJoinRemote(id) : cancelPatternRemote(id));
      d.mock.cancelPatternRequest(id);
      return OK;
    },

    decidePattern: async (id: string, input: DecidePatternInput): Promise<ActionResult> => {
      if (!isRemoteRequest(id)) return d.mock.decidePattern(id, input);
      const approve = input.decision === 'approved';
      return settle(
        isJoin(id) ? decideJoinRemote(id, approve, input.note) : decidePatternRemote(id, approve, input.note),
      );
    },

    setMemberRole: async (groupId: string, userId: string, role: Role): Promise<ActionResult> => {
      const auth = d.getAuthUserId();
      if (!isRemoteGroup(groupId) || !auth) {
        d.mock.setMemberRole(groupId, userId, role);
        return OK;
      }
      return settle(setMemberRoleRemote(groupId, toRemoteUserId(userId, auth), role));
    },

    setMyOnDuty: async (groupId: string, onDuty: boolean): Promise<ActionResult> => {
      if (!isRemoteGroup(groupId) || !d.getAuthUserId()) return d.mock.setMyOnDuty(groupId, onDuty, false);
      const r = await settle(setMyOnDutyRemote(groupId, onDuty));
      if (r.ok) d.mock.setMyOnDuty(groupId, onDuty, true);
      return r;
    },

    updateGroup: async (groupId: string, patch: Partial<Omit<Group, 'id'>>): Promise<ActionResult> => {
      if (!isRemoteGroup(groupId)) {
        d.mock.updateGroup(groupId, patch);
        return OK;
      }
      return settle(updateGroupRemote(groupId, patch));
    },
  };
}
