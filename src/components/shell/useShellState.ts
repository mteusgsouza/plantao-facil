'use client';

import { useSyncExternalStore } from 'react';
import { DEFAULT_ACTIVE_GROUP_ID, DEFAULT_VIEW_AS } from '@/lib/mock/persist';
import { pendingCountForGroup, pendingRequestsForUser } from '@/lib/mock/requestSelectors';
import { groupsForUser, unreadNotifications } from '@/lib/mock/selectors';
import { groups as seedGroups, members as seedMembers } from '@/lib/mock/seed';
import { useMockStore } from '@/lib/mock/store';
import type { Role } from '@/lib/types';
import { navFor, type NavItem } from './nav';

const noopSubscribe = () => () => {};

/**
 * false durante a hidratação do próprio componente, true depois. O shell fica em <Suspense>, então ele
 * pode hidratar DEPOIS de o provider já ter lido o localStorage: o contexto (`useMockStore`) já traz o
 * estado salvo, mas o HTML do servidor foi gerado com o seed. Todo valor derivado do store no shell
 * precisa passar por `useShellState` (ou por este hook) para o primeiro render do cliente bater com o servidor.
 */
export function useIsClient() {
  return useSyncExternalStore(
    noopSubscribe,
    () => true,
    () => false,
  );
}

const seedGroupsOf = (userId: string) =>
  seedGroups.filter((g) => seedMembers.some((m) => m.groupId === g.id && m.userId === userId));

export interface ShellState {
  viewAs: Role;
  setViewAs: (r: Role) => void;
  activeGroupId: string;
  setActiveGroupId: (id: string) => void;
  groups: { id: string; name: string }[];
  /** Notificações não lidas do usuário atual. */
  unread: number;
  /** Itens do menu conforme a visão (membro/gerente). */
  items: NavItem[];
  /** Badges dinâmicos do menu por chave (`NavItem.badge`). */
  badges: Record<string, number>;
}

/**
 * Valores do store usados pelo shell (header, sidebar, bottom nav), já seguros para hidratação:
 * antes do primeiro commit no cliente devolvem exatamente o que o servidor renderiza (visão de membro,
 * grupo padrão, sem badges).
 */
export function useShellState(): ShellState {
  const store = useMockStore();
  const isClient = useIsClient();
  const { state, currentUserId, now } = store;
  const viewAs = isClient ? store.viewAs : DEFAULT_VIEW_AS;
  return {
    viewAs,
    setViewAs: store.setViewAs,
    activeGroupId: isClient ? store.activeGroupId : DEFAULT_ACTIVE_GROUP_ID,
    setActiveGroupId: store.setActiveGroupId,
    groups: (isClient ? groupsForUser(state, currentUserId) : seedGroupsOf(currentUserId)).map((g) => ({
      id: g.id,
      name: g.name,
    })),
    unread: isClient ? unreadNotifications(state, currentUserId, now).length : 0,
    items: navFor(viewAs === 'manager'),
    badges: {
      requests: isClient ? pendingRequestsForUser(state, currentUserId) : 0,
      managerRequests: isClient ? pendingCountForGroup(state, store.activeGroupId) : 0,
    },
  };
}
