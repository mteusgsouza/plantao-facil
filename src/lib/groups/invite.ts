import { inviteCodeFromInput } from '../invite';
import { findGroupByInviteRemote } from './api';
import type { InviteMatch } from './rows';

export type InviteLookup =
  { kind: 'remote'; code: string; match: InviteMatch } | { kind: 'none' } | { kind: 'error'; error: string };

export interface LookupDeps {
  find?: typeof findGroupByInviteRemote;
}

/** Procura o convite no Supabase (G-08): só grupos reais têm código de convite. */
export async function lookupInvite(input: string, deps: LookupDeps = {}): Promise<InviteLookup> {
  const code = inviteCodeFromInput(input);
  if (!code) return { kind: 'none' };
  let r: Awaited<ReturnType<typeof findGroupByInviteRemote>>;
  try {
    r = await (deps.find ?? findGroupByInviteRemote)(code);
  } catch (e) {
    r = { ok: false, error: e instanceof Error ? e.message : 'Falha de rede.' };
  }
  if (r.ok && r.data) return { kind: 'remote', code, match: r.data };
  return r.ok ? { kind: 'none' } : { kind: 'error', error: r.error };
}
