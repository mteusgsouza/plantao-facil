'use client';

import { useEffect, useRef, useState } from 'react';
import { isLocalDev } from '@/lib/env';
import { lookupInvite, type InviteLookup } from '@/lib/groups/invite';
import { membersOfGroup } from '@/lib/mock/selectors';
import { useMockStore } from '@/lib/mock/store';
import type { InviteInfo, InviteStatus } from './StepGroupSetup';

const DEBOUNCE_MS = 300;

/** Procura o grupo do convite digitado (com debounce): Supabase e, em dev local, os grupos de exemplo. */
export function useInviteLookup(input: string) {
  const { state } = useMockStore();
  const groupsRef = useRef(state.groups);
  useEffect(() => {
    groupsRef.current = state.groups;
  }, [state.groups]);
  const [debounced, setDebounced] = useState(input);
  const [result, setResult] = useState<{ input: string; value: InviteLookup } | null>(null);

  useEffect(() => {
    const t = window.setTimeout(() => setDebounced(input), DEBOUNCE_MS);
    return () => window.clearTimeout(t);
  }, [input]);

  useEffect(() => {
    if (!debounced.trim()) return;
    let alive = true;
    void lookupInvite(debounced, { localGroups: groupsRef.current, localDev: isLocalDev }).then((value) => {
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
  let invite: InviteInfo;
  if (v.kind === 'remote') {
    const m = v.match;
    invite = {
      groupId: m.id,
      groupName: m.name,
      members: m.memberCount,
      manager: m.managerName ?? '—',
      code: v.code,
    };
  } else {
    const members = membersOfGroup(state, v.group.id);
    invite = {
      groupId: v.group.id,
      groupName: v.group.name,
      members: members.length,
      manager: members.find((x) => x.role === 'manager')?.user.name ?? '—',
      code: v.code,
    };
  }
  return { status: 'found' as InviteStatus, invite, error: undefined };
}
