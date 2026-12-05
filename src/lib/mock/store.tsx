'use client';

import { createContext, useContext, useMemo, useSyncExternalStore, type ReactNode } from 'react';
import { mergeRemote } from '../groups/merge';
import { loadRemoteSession, type RemoteSession } from '../groups/sync';
import { useRemoteGroupsSync } from '../groups/useRemoteGroupsSync';
import type { MockState } from '../types';
import * as A from './actions';
import {
  acceptSwapResult,
  effectiveActiveGroupId,
  examplePersisted,
  initialPersisted as initial,
  respondExtraResult,
  type ActionResult,
  type Persisted,
} from './persist';
import { isLocalDev } from '../env';
import { effectiveViewAs } from '../viewAs';
import { readOwned, storageKeyFor } from './ownerStorage';
import { createLocalMigration } from './localMigration';
import { createMockFallbacks } from './mockFallbacks';
import { createPersonalEventsSync } from './personalEventsSync';
import { createRemoteActions } from './remoteActions';
import type { MockStore, ProviderOnly, RemoteAware } from './storeTypes';
import { roleIn } from './selectors';
import { CURRENT_USER_ID } from './seed';
import { useNow } from '../useNow';

export type { ActionResult } from './persist';

// ---- store externo (módulo) + useSyncExternalStore: sem flash/hydration mismatch ----
// Os dados locais são separados por dono (uuid do usuário logado). Enquanto não sabemos o dono
// (`undefined`) nada é lido do localStorage: `current` é o estado limpo e `hydrated` é false.
const SERVER_SNAPSHOT: Persisted = initial();
let current: Persisted = SERVER_SNAPSHOT;
let owner: string | null | undefined;
const listeners = new Set<() => void>();
const notify = () => listeners.forEach((l) => l());

function save() {
  if (typeof owner !== 'string') return;
  try {
    window.localStorage.setItem(storageKeyFor(owner), JSON.stringify(current));
  } catch {
    /* quota/privado: ignora */
  }
}
function commit(next: Persisted) {
  current = next;
  save();
  notify();
}
const subscribe = (l: () => void) => {
  listeners.add(l);
  return () => void listeners.delete(l);
};
const getSnapshot = () => current;
const getServerSnapshot = () => SERVER_SNAPSHOT;

const update = (fn: (s: MockState) => MockState) => commit({ ...current, state: fn(current.state) });

// ---- grupos reais (Supabase): último snapshot mesclado no estado do mock ----
let remote: RemoteSession | null = null;
let isRemoteReady = false;
let inflight: Promise<void> | null = null;
const EMPTY_SNAPSHOT = { groups: [], members: [], joinRequests: [], patterns: [], patternRequests: [], people: [] };

/** Estado do dono; dado antigo adotado pode trazer grupos reais, que saem até a próxima mesclagem. */
function loadOwned(uid: string): Persisted {
  try {
    const adopting = window.localStorage.getItem(storageKeyFor(uid)) === null;
    const p = readOwned(window.localStorage, uid);
    return adopting && p.state.groups.some((g) => g.remote)
      ? { ...p, state: mergeRemote(p.state, EMPTY_SNAPSHOT, '') }
      : p;
  } catch {
    return initial();
  }
}

/** Troca o dono dos dados locais (`null` = sem sessão): zera os grupos reais e carrega o estado do novo dono. */
function switchOwner(next: string | null) {
  if (next === owner) return;
  remote = null;
  owner = next;
  current = next === null ? initial() : loadOwned(next);
  notify();
}

/** Mescla o último snapshot remoto no estado atual (também depois de trocar o estado inteiro). */
const reapplyRemote = () => {
  const r = remote;
  if (r) update((s) => mergeRemote(s, r.snapshot, r.authUserId));
};

/** Envia ao banco, uma única vez, a escala local de quem já tinha plantões num grupo real (A-11). */
const migrate = createLocalMigration({ getState: () => current.state, getOwner: () => owner, refresh: refreshRemote });

/** Compromissos pessoais (A-13): vão para a conta; os locais ainda não enviados sobem a cada sincronização. */
const personalEvents = createPersonalEventsSync({
  getState: () => current.state,
  getOwner: () => owner,
  getSession: () => remote,
  update,
  refresh: refreshRemote,
});

async function fetchRemoteOnce() {
  const r = await loadRemoteSession();
  if (r.ok) {
    switchOwner(r.session?.authUserId ?? null);
    remote = r.session;
    reapplyRemote();
    if (r.session) {
      void migrate(r.session);
      void personalEvents.flush(r.session);
    }
  } else if (r.authUserId !== undefined) {
    // Snapshot falhou mas a identidade é conhecida: mantém o estado local do dono (e o `remote`, se o dono é o mesmo).
    switchOwner(r.authUserId);
  }
  if (!isRemoteReady) {
    isRemoteReady = true;
    notify();
  }
}

/** Busca o snapshot remoto e aplica; nunca lança. Chamadas simultâneas rodam em sequência (a última vê tudo). */
function refreshRemote(): Promise<void> {
  const run = inflight ? inflight.then(fetchRemoteOnce) : fetchRemoteOnce();
  const tracked: Promise<void> = run.finally(() => {
    if (inflight === tracked) inflight = null;
  });
  inflight = tracked;
  return tracked;
}

/** Aplica a action e diz se ela alterou o estado (as de decisão devolvem o mesmo estado se não forem válidas). */
function decided(fn: (s: MockState) => MockState): ActionResult {
  const before = current.state;
  update(fn);
  return current.state === before ? { ok: false, error: 'Pedido não está mais pendente.' } : { ok: true };
}

export type { MockStore } from './storeTypes';

const mockFallbacks = createMockFallbacks({ getPersisted: () => current, update, commit, decided });

const remoteActions = createRemoteActions({
  getState: () => current.state,
  getAuthUserId: () => owner ?? null,
  refresh: refreshRemote,
  setActiveGroupId: (activeGroupId) => commit({ ...current, activeGroupId }),
  mock: mockFallbacks,
});

const actions: Omit<MockStore, ProviderOnly | RemoteAware> = {
  setViewAs: (viewAs) => commit({ ...current, viewAs }),
  setActiveGroupId: (activeGroupId) => commit({ ...current, activeGroupId }),
  createPattern: (input) => {
    const id = A.newId('p');
    update((s) => A.createPattern(s, id, input));
    return id;
  },
  requestSwap: (input) => {
    const id = A.newId('sw');
    update((s) => A.requestSwap(s, id, input));
    return id;
  },
  requestUndo: (input) => {
    const id = A.newId('sw');
    const before = current.state;
    update((s) => A.requestUndo(s, id, { ...input, userId: CURRENT_USER_ID }));
    return current.state === before ? '' : id;
  },
  requestReturn: (input) => {
    const id = A.newId('sw');
    const before = current.state;
    update((s) => A.requestReturn(s, id, { ...input, userId: CURRENT_USER_ID }));
    return current.state === before ? '' : id;
  },
  acceptSwap: (swapId, acceptedShiftId) => {
    const before = current.state;
    update((s) => A.acceptSwap(s, swapId, acceptedShiftId));
    return acceptSwapResult(before, current.state !== before, swapId, acceptedShiftId);
  },
  rejectSwap: (swapId) => update((s) => A.rejectSwap(s, swapId)),
  cancelSwap: (swapId) => update((s) => A.cancelSwap(s, swapId)),
  markAbsence: (input) => {
    const id = A.newId('ab');
    update((s) => A.markAbsence(s, id, input));
    return id;
  },
  addPersonalEvent: (input) => personalEvents.addPersonalEvent(input, () => A.newId('pe')),
  removePersonalEvent: personalEvents.removePersonalEvent,
  createExtra: (input) => {
    const id = A.newId('x');
    update((s) => A.createExtra(s, id, input));
    return id;
  },
  respondExtra: (extraId, userId, status) => {
    const before = current.state;
    update((s) => A.respondExtra(s, extraId, userId, status));
    return respondExtraResult(before, current.state !== before, { extraId, userId, status });
  },
  requestLeave: (input) => {
    const id = A.newId('lv');
    const before = current.state;
    update((s) => A.requestLeave(s, id, input));
    return current.state === before ? '' : id;
  },
  cancelLeave: (id) => update((s) => A.cancelLeave(s, id)),
  decideLeave: (id, input) => decided((s) => A.decideLeave(s, id, input)),
  offerExtra: (input) => {
    const id = A.newId('eo');
    const before = current.state;
    update((s) => A.offerExtra(s, id, input));
    return current.state === before ? '' : id;
  },
  cancelExtraOffer: (id) => update((s) => A.cancelExtraOffer(s, id)),
  decideExtraOffer: (id, input) => decided((s) => A.decideExtraOffer(s, id, input)),
  markNotificationRead: (id) => update((s) => A.markNotificationRead(s, id)),
  markAllNotificationsRead: () => update((s) => A.markAllNotificationsRead(s, CURRENT_USER_ID)),
  updatePrefs: (patch) => update((s) => A.updatePrefs(s, patch)),
  resetMock: () => {
    try {
      if (typeof owner === 'string') window.localStorage.removeItem(storageKeyFor(owner));
    } catch {
      /* ignora */
    }
    commit(initial());
    reapplyRemote();
  },
  loadExample: () => {
    commit(examplePersisted());
    reapplyRemote();
  },
};

const allActions: Omit<MockStore, ProviderOnly> = { ...actions, ...remoteActions, refreshRemote };

const Ctx = createContext<MockStore | null>(null);

export function MockStoreProvider({ children }: { children: ReactNode }) {
  const snap = useSyncExternalStore(subscribe, getSnapshot, getServerSnapshot);
  const hydrated = useSyncExternalStore(
    subscribe,
    () => owner !== undefined,
    () => false,
  );
  const remoteReady = useSyncExternalStore(
    subscribe,
    () => isRemoteReady,
    () => false,
  );
  // O relógio real só vale depois de hidratar (antes, valor fixo do servidor): sem hydration mismatch.
  const now = useNow(hydrated);
  useRemoteGroupsSync(refreshRemote);
  const activeGroupId = effectiveActiveGroupId(snap.state, CURRENT_USER_ID, snap.activeGroupId);
  const value = useMemo<MockStore>(
    () => ({
      hydrated,
      state: snap.state,
      now,
      currentUserId: CURRENT_USER_ID,
      viewAs: effectiveViewAs({
        saved: snap.viewAs,
        isManagerOfActive: roleIn(snap.state, activeGroupId, CURRENT_USER_ID) === 'manager',
        devToolsEnabled: isLocalDev,
      }),
      activeGroupId,
      remoteReady,
      ...allActions,
    }),
    [snap, hydrated, activeGroupId, remoteReady, now],
  );
  return <Ctx.Provider value={value}>{children}</Ctx.Provider>;
}

export function useMockStore(): MockStore {
  const v = useContext(Ctx);
  if (!v) throw new Error('useMockStore deve ser usado dentro de <MockStoreProvider>');
  return v;
}

/** Função avulsa (fora de componentes React), p.ex. para botões de debug. */
export const resetMock = actions.resetMock;
