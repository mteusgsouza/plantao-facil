'use client';

import { useEffect, useState } from 'react';
import { lookupInvite, type InviteLookup } from '@/lib/groups/invite';
import type { InviteInfo, InviteStatus } from './StepGroupSetup';

const DEBOUNCE_MS = 300;

/** Procura o grupo do convite digitado (com debounce): só no Supabase (G-08). */
export function useInviteLookup(input: string) {
  const [debounced, setDebounced] = useState(input);
  const [result, setResult] = useState<{ input: string; value: InviteLookup } | null>(null);

  useEffect(() => {
    const t = window.setTimeout(() => setDebounced(input), DEBOUNCE_MS);
    return () => window.clearTimeout(t);
  }, [input]);

  useEffect(() => {
    if (!debounced.trim()) return;
    let alive = true;
    void lookupInvite(debounced).then((value) => {
      if (alive) setResult({ input: debounced, value });
    });
    return () => {
      alive = false;
    };
  }, [debounced]);

  if (!input.trim()) return { status: 'idle' as InviteStatus, invite: null, error: undefined };
  const v = result?.input === input ? result.value : null;
  if (!v) return { status: 'searching' as InviteStatus, invite: null, error: undefined };
  if (v.kind === 'none') return { status: 'notfound' as InviteStatus, invite: null, error: undefined };
  if (v.kind === 'error') return { status: 'error' as InviteStatus, invite: null, error: v.error };
  const m = v.match;
  const invite: InviteInfo = {
    groupId: m.id,
    groupName: m.name,
    members: m.memberCount,
    manager: m.managerName ?? '—',
    code: v.code,
  };
  return { status: 'found' as InviteStatus, invite, error: undefined };
}
