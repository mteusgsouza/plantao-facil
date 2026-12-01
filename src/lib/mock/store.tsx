'use client';

import { createContext, useContext, useMemo, useSyncExternalStore, type ReactNode } from 'react';
import type {
  AbsenceType, ExtraInviteStatus, Group, MockState, NotificationPrefs, Role,
} from '../types';
import * as A from './actions';
import { createSeedState, CURRENT_USER_ID, MOCK_NOW } from './seed';

const STORAGE_KEY = 'escala-mock-v4';

interface Persisted {
  state: MockState;
  viewAs: Role;
  activeGroupId: string;
}

const initial = (): Persisted => ({ state: createSeedState(), viewAs: 'member', activeGroupId: 'g1' });

// ---- store externo (módulo) + useSyncExternalStore: sem flash/hydration mismatch ----
const SERVER_SNAPSHOT: Persisted = initial();
let current: Persisted = SERVER_SNAPSHOT;
let loaded = false;
const listeners = new Set<() => void>();

function load() {
  loaded = true;
  try {
    const raw = window.localStorage.getItem(STORAGE_KEY);
    if (raw) {
      const p = JSON.parse(raw) as Persisted;
      if (p?.state?.users && p.state.shifts) current = p;
      else current = initial();
    } else current = initial();
  } catch {
    current = initial();
  }
}
function save() {
  try {
    window.localStorage.setItem(STORAGE_KEY, JSON.stringify(current));
  } catch {
    /* quota/privado: ignora */
  }
}
function commit(next: Persisted) {
  current = next;
  save();
  listeners.forEach((l) => l());
}
const subscribe = (l: () => void) => {
  listeners.add(l);
  return () => void listeners.delete(l);
};
const getSnapshot = () => {
  if (!loaded) load();
  return current;
};
const getServerSnapshot = () => SERVER_SNAPSHOT;
const noopSubscribe = () => () => {};

const update = (fn: (s: MockState) => MockState) => commit({ ...current, state: fn(current.state) });

// ---- API pública ----
export interface ActionResult { ok: boolean; error?: string }

export interface MockStore {
  /** false durante SSR/hidratação (dados = seed); true depois de ler o localStorage. */
  hydrated: boolean;
  state: MockState;
  /** "Hoje" fixo do mock (2026-12-01 09:00). */
  now: Date;
  currentUserId: string;
  viewAs: Role;
  setViewAs: (r: Role) => void;
  activeGroupId: string;
  setActiveGroupId: (id: string) => void;

  /** Gera a escala recorrente do usuário atual. Retorna o id do padrão. */
  createPattern: (input: A.CreatePatternInput) => string;
  /** Retorna o id da troca. */
  requestSwap: (input: A.RequestSwapInput) => string;
  /** Sem acceptedShiftId usa a primeira oferecida (se houver). */
  /** Recusa (ok: false + error) se gerar plantões sobrepostos. */
  acceptSwap: (swapId: string, acceptedShiftId?: string) => ActionResult;
  rejectSwap: (swapId: string) => void;
  cancelSwap: (swapId: string) => void;
  markAbsence: (input: { shiftId: string; type: AbsenceType; note?: string; attachmentName?: string }) => string;
  addPersonalEvent: (input: A.AddPersonalEventInput) => string;
  removePersonalEvent: (id: string) => void;
  /** Sem inviteUserIds convida todos os membros livres. Retorna o id. */
  createExtra: (input: A.CreateExtraInput) => string;
  /** Aceitar falha (ok: false + error) se houver sobreposição ou não houver vaga. */
  respondExtra: (extraId: string, userId: string, status: ExtraInviteStatus) => ActionResult;
  markNotificationRead: (id: string) => void;
  markAllNotificationsRead: () => void;
  updatePrefs: (patch: Partial<NotificationPrefs>) => void;
  updateGroup: (groupId: string, patch: Partial<Omit<Group, 'id'>>) => void;
  setMemberRole: (groupId: string, userId: string, role: Role) => void;
  /** Volta tudo ao seed e limpa o localStorage. */
  resetMock: () => void;
}

const actions: Omit<MockStore, 'hydrated' | 'state' | 'now' | 'currentUserId' | 'viewAs' | 'activeGroupId'> = {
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
  acceptSwap: (swapId, acceptedShiftId) => {
    const before = current.state;
    update((s) => A.acceptSwap(s, swapId, acceptedShiftId));
    if (current.state !== before) return { ok: true };
    const sw = before.swaps.find((x) => x.id === swapId);
    const err = sw ? A.swapOverlapError(before, sw, acceptedShiftId ?? sw.offeredShiftIds[0]) : undefined;
    return { ok: false, error: err ?? 'Não foi possível aceitar a troca.' };
  },
  rejectSwap: (swapId) => update((s) => A.rejectSwap(s, swapId)),
  cancelSwap: (swapId) => update((s) => A.cancelSwap(s, swapId)),
  markAbsence: (input) => {
    const id = A.newId('ab');
    update((s) => A.markAbsence(s, id, input));
    return id;
  },
  addPersonalEvent: (input) => {
    const id = A.newId('pe');
    update((s) => A.addPersonalEvent(s, id, input));
    return id;
  },
  removePersonalEvent: (id) => update((s) => A.removePersonalEvent(s, id)),
  createExtra: (input) => {
    const id = A.newId('x');
    update((s) => A.createExtra(s, id, input));
    return id;
  },
  respondExtra: (extraId, userId, status) => {
    const before = current.state;
    update((s) => A.respondExtra(s, extraId, userId, status));
    if (current.state !== before) return { ok: true };
    const ex = before.extras.find((x) => x.id === extraId);
    const overlap = ex && status === 'accepted' && A.extraOverlap(before, ex, userId);
    return { ok: false, error: overlap ? 'Você já tem plantão nesse horário.' : 'Não foi possível responder ao convite.' };
  },
  markNotificationRead: (id) => update((s) => A.markNotificationRead(s, id)),
  markAllNotificationsRead: () => update((s) => A.markAllNotificationsRead(s, CURRENT_USER_ID)),
  updatePrefs: (patch) => update((s) => A.updatePrefs(s, patch)),
  updateGroup: (groupId, patch) => update((s) => A.updateGroup(s, groupId, patch)),
  setMemberRole: (groupId, userId, role) => update((s) => A.setMemberRole(s, groupId, userId, role)),
  resetMock: () => {
    try {
      window.localStorage.removeItem(STORAGE_KEY);
    } catch {
      /* ignora */
    }
    commit(initial());
  },
};

const Ctx = createContext<MockStore | null>(null);

export function MockStoreProvider({ children }: { children: ReactNode }) {
  const snap = useSyncExternalStore(subscribe, getSnapshot, getServerSnapshot);
  const hydrated = useSyncExternalStore(noopSubscribe, () => true, () => false);
  const value = useMemo<MockStore>(
    () => ({
      hydrated,
      state: snap.state,
      now: MOCK_NOW,
      currentUserId: CURRENT_USER_ID,
      viewAs: snap.viewAs,
      activeGroupId: snap.activeGroupId,
      ...actions,
    }),
    [snap, hydrated],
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
