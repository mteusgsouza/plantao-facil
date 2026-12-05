import { findGroupByInvite, inviteCodeFromInput } from '../invite';
import type { Group } from '../types';
import { findGroupByInviteRemote } from './api';
import type { InviteMatch } from './rows';

export type InviteLookup =
  | { kind: 'remote'; code: string; match: InviteMatch }
  | { kind: 'local'; code: string; group: Group }
  | { kind: 'none' }
  | { kind: 'error'; error: string };

export interface LookupDeps {
  /** Grupos de exemplo do mock. */
  localGroups: Group[];
  /** Só em desenvolvimento local o código também procura nos grupos de exemplo. */
  localDev: boolean;
  find?: typeof findGroupByInviteRemote;
}

/** Procura o convite no Supabase; sem resultado e em dev local, nos grupos de exemplo (G-08). */
export async function lookupInvite(input: string, deps: LookupDeps): Promise<InviteLookup> {
  const code = inviteCodeFromInput(input);
  if (!code) return { kind: 'none' };
  let r: Awaited<ReturnType<typeof findGroupByInviteRemote>>;
  try {
    r = await (deps.find ?? findGroupByInviteRemote)(code);
  } catch (e) {
    r = { ok: false, error: e instanceof Error ? e.message : 'Falha de rede.' };
  }
  if (r.ok && r.data) return { kind: 'remote', code, match: r.data };
  if (deps.localDev) {
    const group = findGroupByInvite(deps.localGroups, code);
    if (group) return { kind: 'local', code, group };
  }
  return r.ok ? { kind: 'none' } : { kind: 'error', error: r.error };
}
