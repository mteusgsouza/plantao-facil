'use client';

import { createContext, useContext, useMemo, useSyncExternalStore, type ReactNode } from 'react';
import type { AbsenceType, ExtraInviteStatus, Group, MockState, NotificationPrefs, Role } from '../types';
import * as A from './actions';
import {
  acceptSwapResult,
  effectiveActiveGroupId,
  examplePersisted,
  initialPersisted as initial,
  parsePersisted,
  respondExtraResult,
  STORAGE_KEY,
  type ActionResult,
  type Persisted,
} from './persist';
import { isLocalDev } from '../env';
import { effectiveViewAs } from '../viewAs';
import { roleIn } from './selectors';
import { CURRENT_USER_ID, MOCK_NOW } from './seed';

export type { ActionResult } from './persist';

// ---- store externo (módulo) + useSyncExternalStore: sem flash/hydration mismatch ----
const SERVER_SNAPSHOT: Persisted = initial();
let current: Persisted = SERVER_SNAPSHOT;
let loaded = false;
const listeners = new Set<() => void>();

function load() {
  loaded = true;
  try {
    current = parsePersisted(window.localStorage.getItem(STORAGE_KEY));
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

/** Aplica a action e diz se ela alterou o estado (as de decisão devolvem o mesmo estado se não forem válidas). */
function decided(fn: (s: MockState) => MockState): ActionResult {
  const before = current.state;
  update(fn);
  return current.state === before ? { ok: false, error: 'Pedido não está mais pendente.' } : { ok: true };
}

// ---- API pública ----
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
  /** Pede para desfazer uma troca direta aceita (mensagem obrigatória). Retorna o id ('' se não for permitido: antecedência, plantão que mudou de mãos...). */
  requestUndo: (input: Omit<A.RequestUndoInput, 'userId' | 'now'>) => string;
  /** Pede de volta um plantão que passou adiante (mensagem obrigatória). Retorna o id ('' se não for permitido). */
  requestReturn: (input: Omit<A.RequestReturnInput, 'userId' | 'now'>) => string;
  /** Aceita troca, pedido de desfazer ou de devolução. Sem acceptedShiftId usa a primeira oferecida (se houver). */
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
  /** Pedido de folga do usuário atual. Retorna o id (vazio se nenhum plantão for válido). */
  requestLeave: (input: A.RequestLeaveInput) => string;
  cancelLeave: (id: string) => void;
  /** Gerente do grupo aprova (plantões viram folga) ou recusa. ok: false se o pedido não estiver pendente. */
  decideLeave: (id: string, input: A.DecideLeaveInput) => ActionResult;
  /** Pede (ou, sendo gerente do grupo, aplica) a escala do usuário atual. `applied: true` = salva direto; `id` vazio = nada mudou. */
  requestPattern: (input: Omit<A.RequestPatternInput, 'userId'>) => { id: string; applied: boolean };
  cancelPatternRequest: (id: string) => void;
  /** Cria um grupo com o usuário atual como gerente e o torna o grupo ativo. Retorna o id ('' se o nome for vazio). */
  createGroup: (input: Omit<A.CreateGroupInput, 'userId'>) => string;
  /** Gerente do grupo aprova (aplica a escala) ou recusa. ok: false se o pedido não estiver pendente. */
  decidePattern: (id: string, input: A.DecidePatternInput) => ActionResult;
  /** Oferta de extra do usuário atual. Retorna o id (vazio se nenhum turno estiver livre). */
  offerExtra: (input: A.OfferExtraInput) => string;
  cancelExtraOffer: (id: string) => void;
  /** Aprova os turnos escolhidos (cria os extras) ou recusa (`approvedSlots: []`). */
  decideExtraOffer: (id: string, input: A.DecideExtraOfferInput) => ActionResult;
  markNotificationRead: (id: string) => void;
  markAllNotificationsRead: () => void;
  updatePrefs: (patch: Partial<NotificationPrefs>) => void;
  updateGroup: (groupId: string, patch: Partial<Omit<Group, 'id'>>) => void;
  setMemberRole: (groupId: string, userId: string, role: Role) => void;
  /** Volta ao começo limpo (sem grupos, plantões nem pedidos) e limpa o localStorage. */
  resetMock: () => void;
  /** Carrega o seed completo (grupos, plantões e pedidos de exemplo) no lugar do estado atual. */
  loadExample: () => void;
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
  requestPattern: (input) => {
    const id = A.newId('pr');
    let applied = false;
    let outId = '';
    update((s) => {
      const r = A.requestPattern(s, id, { ...input, userId: CURRENT_USER_ID });
      applied = r.applied;
      outId = r.id;
      return r.state;
    });
    return { id: outId, applied };
  },
  cancelPatternRequest: (id) => update((s) => A.cancelPatternRequest(s, id)),
  createGroup: (input) => {
    const id = A.newId('g');
    const state = A.createGroup(current.state, id, { ...input, userId: CURRENT_USER_ID });
    if (state === current.state) return '';
    commit({ ...current, state, activeGroupId: id });
    return id;
  },
  decidePattern: (id, input) => decided((s) => A.decidePattern(s, id, input)),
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
  loadExample: () => commit(examplePersisted()),
};

const Ctx = createContext<MockStore | null>(null);

export function MockStoreProvider({ children }: { children: ReactNode }) {
  const snap = useSyncExternalStore(subscribe, getSnapshot, getServerSnapshot);
  const hydrated = useSyncExternalStore(
    noopSubscribe,
    () => true,
    () => false,
  );
  const activeGroupId = effectiveActiveGroupId(snap.state, CURRENT_USER_ID, snap.activeGroupId);
  const value = useMemo<MockStore>(
    () => ({
      hydrated,
      state: snap.state,
      now: MOCK_NOW,
      currentUserId: CURRENT_USER_ID,
      viewAs: effectiveViewAs({
        saved: snap.viewAs,
        isManagerOfActive: roleIn(snap.state, activeGroupId, CURRENT_USER_ID) === 'manager',
        devToolsEnabled: isLocalDev,
      }),
      activeGroupId,
      ...actions,
    }),
    [snap, hydrated, activeGroupId],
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
