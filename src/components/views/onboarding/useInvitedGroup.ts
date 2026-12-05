'use client';

import { useEffect, useState } from 'react';
import { findGroupByInviteRemote } from '@/lib/groups/api';
import { groupFromInvite } from '@/lib/groups/merge';
import type { Group } from '@/lib/types';

/**
 * Grupo convidado quando a pessoa ainda não participa dele (não vem no estado): procura pelo código no Supabase e
 * monta um grupo provisório. Com `enabled` falso ou sem código, devolve `undefined`.
 */
export function useInvitedGroup(code: string | null, enabled: boolean): Group | undefined {
  const [found, setFound] = useState<{ code: string; group: Group | undefined } | null>(null);
  useEffect(() => {
    if (!enabled || !code) return;
    let alive = true;
    void findGroupByInviteRemote(code)
      .then((r) => (r.ok && r.data ? groupFromInvite(r.data) : undefined))
      .catch(() => undefined)
      .then((group) => {
        if (alive) setFound({ code, group });
      });
    return () => {
      alive = false;
    };
  }, [code, enabled]);
  return enabled && found?.code === code ? found.group : undefined;
}
