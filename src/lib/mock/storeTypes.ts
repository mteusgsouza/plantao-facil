import type { AbsenceType, ExtraInviteStatus, Group, MockState, NotificationPrefs, Role } from '../types';
import type * as A from './actions';
import type { ActionResult } from './persist';
import type { PatternRequestInput, PatternRequestResult } from './remoteActions';

// ---- API pública do store ----
export interface MockStore {
  /** false durante SSR/hidratação e até sabermos quem está logado (dados = estado limpo); true depois de ler o localStorage do dono. */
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
  /** Em grupo remoto, `join` e `change` vão ao Supabase (`join` com o `inviteCode` do convite; `change` do gerente que faz plantão aplica direto, G-05). `error` = falha do banco. */
  requestPattern: (input: PatternRequestInput) => Promise<PatternRequestResult>;
  cancelPatternRequest: (id: string) => Promise<ActionResult>;
  /** Com sessão cria o grupo no Supabase (lança `Error` com a mensagem do banco se falhar) e o torna ativo. Retorna o id ('' se o nome for vazio). */
  createGroup: (input: Omit<A.CreateGroupInput, 'userId'>) => Promise<string>;
  /** Gerente do grupo aprova (aplica a escala) ou recusa. ok: false se o pedido não estiver pendente. */
  decidePattern: (id: string, input: A.DecidePatternInput) => Promise<ActionResult>;
  /** Oferta de extra do usuário atual. Retorna o id (vazio se nenhum turno estiver livre). */
  offerExtra: (input: A.OfferExtraInput) => string;
  cancelExtraOffer: (id: string) => void;
  /** Aprova os turnos escolhidos (cria os extras) ou recusa (`approvedSlots: []`). */
  decideExtraOffer: (id: string, input: A.DecideExtraOfferInput) => ActionResult;
  markNotificationRead: (id: string) => void;
  markAllNotificationsRead: () => void;
  updatePrefs: (patch: Partial<NotificationPrefs>) => void;
  updateGroup: (groupId: string, patch: Partial<Omit<Group, 'id'>>) => Promise<ActionResult>;
  setMemberRole: (groupId: string, userId: string, role: Role) => Promise<ActionResult>;
  /** "Faço plantão neste grupo" (G-09; só gerente pode desligar). Desligar desativa a escala local e remove plantões futuros sem troca. */
  setMyOnDuty: (groupId: string, onDuty: boolean) => Promise<ActionResult>;
  /** Busca de novo os grupos reais (não lança). */
  refreshRemote: () => Promise<void>;
  /** false até a primeira busca dos grupos reais terminar (ou logo, se não houver sessão). */
  remoteReady: boolean;
  /** Volta ao começo limpo (sem grupos, plantões nem pedidos) e limpa o localStorage. */
  resetMock: () => void;
  /** Carrega o seed completo (grupos, plantões e pedidos de exemplo) no lugar do estado atual. */
  loadExample: () => void;
}

/** Partes do `MockStore` que só o Provider fornece. */
export type ProviderOnly = 'hydrated' | 'state' | 'now' | 'currentUserId' | 'viewAs' | 'activeGroupId' | 'remoteReady';
/** Actions que, em grupo real, vão ao Supabase. */
export type RemoteAware =
  | 'requestPattern'
  | 'cancelPatternRequest'
  | 'createGroup'
  | 'decidePattern'
  | 'updateGroup'
  | 'setMemberRole'
  | 'setMyOnDuty'
  | 'refreshRemote';
