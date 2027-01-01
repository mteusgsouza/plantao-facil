import type { ExtraInviteStatus, Group, MockState, NotificationPrefs, Role } from '../types';
import type * as A from './actions';
import type { ShownRange } from '../schedule/window';
import type { ActionResult } from './persist';
import type { PatternRequestInput, PatternRequestResult } from './remoteActions';
import type { createRemotePersonalActions } from './remotePersonalActions';
import type { SwapSendResult } from './remoteSwapActions';
import type { RangeStatus } from './shiftRange';

type PersonalActions = ReturnType<typeof createRemotePersonalActions>;

// ---- API pública do store ----
export interface MockStore {
  /** false durante SSR/hidratação e até sabermos quem está logado (dados = estado limpo); true depois de ler o localStorage do dono. */
  hydrated: boolean;
  state: MockState;
  /** "Hoje" (relógio real, atualizado a cada minuto). */
  now: Date;
  currentUserId: string;
  /** Segue o papel da pessoa no grupo ativo (gerente ou membro). */
  viewAs: Role;
  activeGroupId: string;
  setActiveGroupId: (id: string) => void;

  /** Gera a escala recorrente do usuário atual. Retorna o id do padrão. */
  createPattern: (input: A.CreatePatternInput) => string;
  /** Pede troca (mensagem obrigatória). Em grupo real vai ao Supabase. Retorna o id (`id` vazio + `error` se recusado). */
  requestSwap: (input: A.RequestSwapInput) => Promise<SwapSendResult>;
  /** Pede para desfazer uma troca direta aceita (mensagem obrigatória). `id` vazio + `error` se não for permitido (antecedência, plantão que mudou de mãos...). */
  requestUndo: (input: Omit<A.RequestUndoInput, 'userId' | 'now'>) => Promise<SwapSendResult>;
  /** Pede de volta um plantão que passou adiante (mensagem obrigatória). `id` vazio + `error` se não for permitido. */
  requestReturn: (input: Omit<A.RequestReturnInput, 'userId' | 'now'>) => Promise<SwapSendResult>;
  /** Aceita troca, pedido de desfazer ou de devolução. Sem acceptedShiftId usa a primeira oferecida (se houver). Em grupo real o aceite é uma transação no banco; ok: false + error se não valer mais (sobreposição, antecedência, plantão que mudou de mãos). */
  acceptSwap: (swapId: string, acceptedShiftId?: string) => Promise<ActionResult>;
  rejectSwap: (swapId: string) => Promise<ActionResult>;
  cancelSwap: (swapId: string) => Promise<ActionResult>;
  /** Marca (ou corrige) falta/atestado do plantão: a própria pessoa ou gerente do grupo. Em grupo real vai ao Supabase (sem anexo, V-06). `id` vazio + `error` se recusado (ex.: falta antes do início). */
  markAbsence: (input: A.MarkAbsenceInput) => Promise<SwapSendResult>;
  /** Remove o registro de falta/atestado (a pessoa ou gerente do grupo): o plantão volta ao normal. */
  clearAbsence: (shiftId: string) => Promise<ActionResult>;
  addPersonalEvent: (input: A.AddPersonalEventInput) => string;
  removePersonalEvent: (id: string) => void;
  /** Sem inviteUserIds convida todos os membros livres. Em grupo real vai ao Supabase. `id` vazio + `error` se o banco recusou. */
  createExtra: (input: A.CreateExtraInput) => Promise<SwapSendResult>;
  /** Aceitar falha (ok: false + error) se houver sobreposição, o turno já começou ou não houver vaga (em grupo real, o banco decide numa transação). */
  respondExtra: (extraId: string, userId: string, status: ExtraInviteStatus) => Promise<ActionResult>;
  /** Gerente cancela o extra aberto (só em grupo real). */
  cancelExtra: (extraId: string) => Promise<ActionResult>;
  /** Pedido de folga do usuário atual. Em grupo real vai ao Supabase. `id` vazio = nenhum plantão válido (`error` traz o motivo do banco). */
  requestLeave: (input: A.RequestLeaveInput) => Promise<SwapSendResult>;
  cancelLeave: (id: string) => Promise<ActionResult>;
  /** Gerente do grupo aprova (plantões viram folga, numa transação no banco) ou recusa. ok: false se o pedido não estiver pendente ou algum plantão mudou. */
  decideLeave: (id: string, input: A.DecideLeaveInput) => Promise<ActionResult>;
  /** Pede (ou, sendo gerente do grupo, aplica) a escala do usuário atual. `applied: true` = salva direto; `id` vazio = nada mudou. */
  /** Em grupo remoto, `join` e `change` vão ao Supabase (`join` com o `inviteCode` do convite; `change` do gerente que faz plantão aplica direto, G-05). `error` = falha do banco. */
  requestPattern: (input: PatternRequestInput) => Promise<PatternRequestResult>;
  cancelPatternRequest: (id: string) => Promise<ActionResult>;
  /** Com sessão cria o grupo no Supabase (lança `Error` com a mensagem do banco se falhar) e o torna ativo. Retorna o id ('' se o nome for vazio). */
  createGroup: (input: Omit<A.CreateGroupInput, 'userId'>) => Promise<string>;
  /** Gerente do grupo aprova (aplica a escala) ou recusa. ok: false se o pedido não estiver pendente. */
  decidePattern: (id: string, input: A.DecidePatternInput) => Promise<ActionResult>;
  /** Oferta de extra do usuário atual. Em grupo real vai ao Supabase. `id` vazio = nenhum turno livre (`error` traz o motivo do banco). */
  offerExtra: (input: A.OfferExtraInput) => Promise<SwapSendResult>;
  cancelExtraOffer: (id: string) => Promise<ActionResult>;
  /** Aprova os turnos escolhidos (cria os extras, numa transação no banco) ou recusa (`approvedSlots: []`). */
  decideExtraOffer: (id: string, input: A.DecideExtraOfferInput) => Promise<ActionResult>;
  markNotificationRead: (id: string) => void;
  markAllNotificationsRead: () => void;
  updatePrefs: (patch: Partial<NotificationPrefs>) => void;
  updateGroup: (groupId: string, patch: Partial<Omit<Group, 'id'>>) => Promise<ActionResult>;
  setMemberRole: (groupId: string, userId: string, role: Role) => Promise<ActionResult>;
  /** "Faço plantão neste grupo" (G-09; só gerente pode desligar). Desligar desativa a escala local e remove plantões futuros sem troca. */
  setMyOnDuty: (groupId: string, onDuty: boolean) => Promise<ActionResult>;
  /** Cria uma escala pessoal (grupo de uma pessoa só, P-09) com a escala; `groupId` vazio + `error` se o banco recusou (ex.: bate com outro plantão). */
  createPersonalSchedule: PersonalActions['createPersonalSchedule'];
  /** Muda a escala pessoal direto, sem aprovação (os plantões futuros da anterior saem). */
  savePersonalSchedule: PersonalActions['savePersonalSchedule'];
  /** Encerra a escala pessoal: os plantões passados ficam, os futuros saem. */
  endPersonalSchedule: PersonalActions['endPersonalSchedule'];
  /** Exclui a escala pessoal inteira, com o histórico. */
  deletePersonalSchedule: PersonalActions['deletePersonalSchedule'];
  /** Folga direta num plantão pessoal (sem pedido); `on: false` desfaz. */
  setPersonalDayOff: PersonalActions['setPersonalDayOff'];
  /** Marca férias: grava o período e liga a folga direta nos plantões pessoais dele (tudo ou nada). */
  markPersonalVacation: PersonalActions['markPersonalVacation'];
  /** Desfaz as folgas do período e apaga o período das férias. */
  undoPersonalVacation: PersonalActions['undoPersonalVacation'];
  /** Muda as datas de férias já marcadas (folgas que saem e que entram, tudo ou nada). */
  changePersonalVacation: PersonalActions['changePersonalVacation'];
  /** Plantão extra avulso numa escala pessoal (direto, sem pedido). */
  addPersonalExtra: PersonalActions['addPersonalExtra'];
  /** Tira o extra pessoal (pelo id do plantão `rx_…`). */
  removePersonalExtra: PersonalActions['removePersonalExtra'];
  /** Registra "troquei com Fulano" num plantão pessoal (contato e, se houver, o plantão recebido em troca). */
  registerPersonalSwap: PersonalActions['registerPersonalSwap'];
  /** Desfaz a troca pessoal: o plantão volta e o recebido sai. */
  undoPersonalSwap: PersonalActions['undoPersonalSwap'];
  /** Cria (sem `id`) ou edita um contato pessoal. */
  saveContact: PersonalActions['saveContact'];
  deleteContact: PersonalActions['deleteContact'];
  /** Busca de novo os grupos reais (não lança). */
  refreshRemote: () => Promise<void>;
  /** Avisa o período que a tela vai mostrar (A-12). Prefira `useShiftRange`, que também diz se os dados já chegaram. */
  showRange: (range: ShownRange) => void;
  /** Os dados a partir de `from` já estão no app? */
  rangeStatus: (from: Date) => RangeStatus;
  /** false até a primeira busca dos grupos reais terminar (ou logo, se não houver sessão). */
  remoteReady: boolean;
}

/** Partes do `MockStore` que só o Provider fornece. */
export type ProviderOnly =
  'hydrated' | 'state' | 'now' | 'currentUserId' | 'viewAs' | 'activeGroupId' | 'remoteReady' | 'rangeStatus';
/** Actions que, em grupo real, vão ao Supabase. */
export type RemoteAware =
  | 'requestPattern'
  | 'cancelPatternRequest'
  | 'createGroup'
  | 'decidePattern'
  | 'updateGroup'
  | 'setMemberRole'
  | 'setMyOnDuty'
  | 'requestSwap'
  | 'requestUndo'
  | 'requestReturn'
  | 'acceptSwap'
  | 'rejectSwap'
  | 'cancelSwap'
  | 'markAbsence'
  | 'clearAbsence'
  | 'requestLeave'
  | 'cancelLeave'
  | 'decideLeave'
  | 'createExtra'
  | 'respondExtra'
  | 'cancelExtra'
  | 'offerExtra'
  | 'cancelExtraOffer'
  | 'decideExtraOffer'
  | 'createPersonalSchedule'
  | 'savePersonalSchedule'
  | 'endPersonalSchedule'
  | 'deletePersonalSchedule'
  | 'setPersonalDayOff'
  | 'markPersonalVacation'
  | 'undoPersonalVacation'
  | 'changePersonalVacation'
  | 'addPersonalExtra'
  | 'removePersonalExtra'
  | 'registerPersonalSwap'
  | 'undoPersonalSwap'
  | 'saveContact'
  | 'deleteContact'
  | 'refreshRemote'
  | 'showRange';
