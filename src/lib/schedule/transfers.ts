import { isSameMonth } from 'date-fns';
import type { MockState, Shift, ShiftTransfer, SwapKind, SwapRequest, TransferType } from '../types';
import { isAvailable } from './availability';

/** Antecedência padrão (h) para desfazer troca / pedir de volta, quando o grupo não define a sua. */
export const DEFAULT_CHANGE_NOTICE_HOURS = 48;

const HOUR = 3_600_000;
const WORKING = new Set(['scheduled', 'swapped']);
/** Eventos que mudam quem está com o plantão. `extra` e `leave` só registram o contexto. */
const OWNERSHIP = new Set<TransferType>(['swap', 'cover', 'undo', 'return']);
const isOwnership = (h: ShiftTransfer) => OWNERSHIP.has(h.type);

export const swapKind = (sw: Pick<SwapRequest, 'kind'>): SwapKind => sw.kind ?? 'swap';

/** Cadeia efetiva do plantão; plantões antigos (sem `history`) mas já trocados ganham uma troca sintética. */
export function historyOf(shift: Shift): ShiftTransfer[] {
  if (shift.history?.length) return shift.history;
  if (shift.originalUserId === shift.assignedUserId) return [];
  return [{ type: 'swap', fromUserId: shift.originalUserId, toUserId: shift.assignedUserId, at: '' }];
}

export interface ChainStep {
  /** `origin`: dono original (primeiro passo, exceto em extras, que começam em `extra`). */
  type: TransferType | 'origin';
  userId: string;
  /** Quem tinha antes (omitido na origem). */
  fromUserId?: string;
  at?: string;
  requestId?: string;
}
export interface TransferChain {
  originUserId: string;
  currentUserId: string;
  steps: ChainStep[];
  /** Passagens de mão (troca, cobertura, desfazer, devolver). */
  jumps: number;
  /** Quem já teve o plantão, na ordem (sem repetir). */
  holders: string[];
}

export function transferChain(shift: Shift): TransferChain {
  const history = historyOf(shift);
  const first = history[0];
  const steps: ChainStep[] = first?.type === 'extra' ? [] : [{ type: 'origin', userId: shift.originalUserId }];
  for (const h of history) {
    steps.push({
      type: h.type,
      userId: h.toUserId,
      fromUserId: h.type === 'extra' ? undefined : h.fromUserId,
      at: h.at || undefined,
      requestId: h.requestId,
    });
  }
  const moves = history.filter(isOwnership);
  const holders = [shift.originalUserId, ...moves.map((h) => h.toUserId)].filter((id, i, a) => a.indexOf(id) === i);
  return {
    originUserId: shift.originalUserId,
    currentUserId: shift.assignedUserId,
    steps,
    jumps: moves.length,
    holders,
  };
}

/** Caminho de quem teve o plantão, com repetições ("Mateus → Fernanda → Diego"). */
export function chainPath(shift: Shift): string[] {
  const moves = historyOf(shift).filter(isOwnership);
  return moves.length ? [shift.originalUserId, ...moves.map((h) => h.toUserId)] : [];
}

export interface SummaryContext {
  nameOf: (userId: string) => string;
  viewerId?: string;
}
/**
 * Texto curto do plantão trocado: um salto = "Trocado com X" (para quem está nele) ou "Original: X"; vários saltos =
 * "Original de X · com Y (3 trocas)". Null se nunca mudou de mãos ou se voltou ao dono original.
 */
export function transferSummary(shift: Shift, { nameOf, viewerId }: SummaryContext): string | null {
  const { jumps, originUserId, currentUserId } = transferChain(shift);
  if (jumps === 0 || originUserId === currentUserId) return null;
  if (jumps === 1) {
    if (currentUserId === viewerId) return `Trocado com ${nameOf(originUserId)}`;
    if (originUserId === viewerId) return `Trocado com ${nameOf(currentUserId)}`;
    return `Original: ${nameOf(originUserId)}`;
  }
  const from = originUserId === viewerId ? 'Seu plantão original' : `Original de ${nameOf(originUserId)}`;
  const to = currentUserId === viewerId ? 'com você' : `com ${nameOf(currentUserId)}`;
  return `${from} · ${to} (${jumps} trocas)`;
}

/** Quem pode ver a cadeia completa: quem está com o plantão, quem já esteve nele e gerentes do grupo do plantão. */
export function canSeeChain(state: Pick<MockState, 'members'>, shift: Shift, userId: string): boolean {
  if (shift.assignedUserId === userId || transferChain(shift).holders.includes(userId)) return true;
  return state.members.some((m) => m.groupId === shift.groupId && m.userId === userId && m.role === 'manager');
}

// ---------------------------------------------------------------- antecedência

export const noticeHoursOf = (state: Pick<MockState, 'groups'>, groupId: string): number =>
  state.groups.find((g) => g.id === groupId)?.minChangeNoticeHours ?? DEFAULT_CHANGE_NOTICE_HOURS;

export const hoursUntil = (startsAt: string, now: Date): number =>
  (new Date(startsAt).getTime() - now.getTime()) / HOUR;

/** Falta MAIS que `minHours` para o início? (exatamente no limite já não vale.) */
export const noticeOk = (startsAt: string, now: Date, minHours: number): boolean =>
  hoursUntil(startsAt, now) > minHours;

/**
 * O plantão cumpre a antecedência do grupo para entrar num pedido de troca? Em grupo real o banco exige a antecedência
 * (T-05) em todo pedido e no aceite, então a tela já esconde o que não passa; nos grupos de exemplo o mock não exige.
 */
export function noticeAllowed(state: Pick<MockState, 'groups'>, shift: Pick<Shift, 'groupId' | 'startsAt'>, now: Date) {
  const group = state.groups.find((g) => g.id === shift.groupId);
  return !group?.remote || noticeOk(shift.startsAt, now, noticeHoursOf(state, shift.groupId));
}

/** "faltam 5 dias", "falta 1 dia" ou "faltam 22h". */
export function noticeLabel(startsAt: string, now: Date): string {
  const h = Math.max(0, hoursUntil(startsAt, now));
  if (h < 24) return `faltam ${Math.floor(h)}h`;
  const d = Math.floor(h / 24);
  return d === 1 ? 'falta 1 dia' : `faltam ${d} dias`;
}

// ---------------------------------------------------------------- elegibilidade

export type BlockReason =
  'not_participant' | 'not_accepted' | 'moved' | 'started' | 'pending' | 'notice' | 'not_in_chain';
export interface Eligibility {
  ok: boolean;
  reason?: BlockReason;
  /** Só em `notice`: antecedência exigida (h). */
  minHours?: number;
}
const ok = (): Eligibility => ({ ok: true });
const no = (reason: BlockReason, minHours?: number): Eligibility => ({ ok: false, reason, minHours });

/** Pedido de desfazer/devolver em aberto que envolve algum dos plantões. */
export function pendingTransferFor(state: Pick<MockState, 'swaps'>, shiftIds: string[]): SwapRequest | undefined {
  return state.swaps.find(
    (w) =>
      w.status === 'pending' &&
      swapKind(w) !== 'swap' &&
      [w.requesterShiftId, ...(swapKind(w) === 'undo' ? w.offeredShiftIds : [])].some((id) => shiftIds.includes(id)),
  );
}

/** Plantões que a troca aceita moveu (o principal e, se houve, a contrapartida). */
export const swapShiftIds = (sw: SwapRequest): string[] => [
  sw.requesterShiftId,
  ...(sw.acceptedShiftId ? [sw.acceptedShiftId] : []),
];

/** Último evento do plantão é esta troca (ninguém mexeu nele depois)? */
function lastIsSwap(shift: Shift, swapId: string): boolean {
  const last = historyOf(shift).at(-1);
  return !!last && isOwnership(last) && last.requestId === swapId;
}

/** Falta antecedência/já começou para o plantão mais próximo? */
function timing(state: MockState, shifts: Shift[], now: Date): Eligibility {
  const earliest = shifts.map((x) => x.startsAt).sort()[0]!;
  if (new Date(earliest).getTime() <= now.getTime()) return no('started');
  const min = noticeHoursOf(state, shifts[0]!.groupId);
  return noticeOk(earliest, now, min) ? ok() : no('notice', min);
}

/**
 * `userId` pode pedir para desfazer a troca direta `swapId`? Só quem participou dela, com a troca aceita, nenhum dos
 * plantões envolvidos tendo mudado de mãos depois, nada começado e com a antecedência do grupo.
 */
export function canUndo(state: MockState, swapId: string, userId: string, now: Date): Eligibility {
  const sw = state.swaps.find((x) => x.id === swapId);
  if (!sw || swapKind(sw) !== 'swap' || sw.status !== 'accepted') return no('not_accepted');
  if (sw.requesterId !== userId && sw.targetId !== userId) return no('not_participant');
  const shifts = swapShiftIds(sw).flatMap((id) => state.shifts.filter((x) => x.id === id));
  if (shifts.length !== swapShiftIds(sw).length) return no('moved');
  if (pendingTransferFor(state, swapShiftIds(sw))) return no('pending');
  if (!shifts.every((x) => WORKING.has(x.status) && lastIsSwap(x, swapId))) return no('moved');
  return timing(state, shifts, now);
}

/** `userId` (dono original ou alguém da cadeia) pode pedir o plantão de volta a quem está com ele agora? */
export function canRequestReturn(state: MockState, shiftId: string, userId: string, now: Date): Eligibility {
  const shift = state.shifts.find((x) => x.id === shiftId);
  if (!shift || !WORKING.has(shift.status) || shift.assignedUserId === userId) return no('not_in_chain');
  if (!transferChain(shift).holders.includes(userId)) return no('not_in_chain');
  if (pendingTransferFor(state, [shift.id])) return no('pending');
  return timing(state, [shift], now);
}

export interface TransferOptions {
  undo?: { swapId: string; otherId: string; eligibility: Eligibility };
  ret?: { holderId: string; eligibility: Eligibility };
  /** Pedido de desfazer/devolver já em aberto neste plantão. */
  pending?: SwapRequest;
}
/** O que `userId` pode tentar neste plantão (para os botões do detalhe). Vazio se não participa da cadeia. */
export function transferOptions(state: MockState, shift: Shift, userId: string, now: Date): TransferOptions {
  const out: TransferOptions = { pending: pendingTransferFor(state, [shift.id]) };
  const lastId = historyOf(shift).at(-1)?.requestId;
  const sw = lastId ? state.swaps.find((x) => x.id === lastId) : undefined;
  if (sw && swapKind(sw) === 'swap' && (sw.requesterId === userId || sw.targetId === userId)) {
    const eligibility = canUndo(state, sw.id, userId, now);
    if (eligibility.reason !== 'moved' && eligibility.reason !== 'not_accepted') {
      out.undo = { swapId: sw.id, otherId: sw.requesterId === userId ? sw.targetId : sw.requesterId, eligibility };
    }
  }
  const eligibility = canRequestReturn(state, shift.id, userId, now);
  if (eligibility.reason !== 'not_in_chain') out.ret = { holderId: shift.assignedUserId, eligibility };
  return out;
}

/** Plantões de `requesterId` (mesmo grupo e mês, futuros, regulares) que quem está com `shift` consegue cobrir em troca. */
export function returnCandidates(state: MockState, shiftId: string, requesterId: string, now: Date): Shift[] {
  const shift = state.shifts.find((x) => x.id === shiftId);
  if (!shift) return [];
  const rest = state.groups.find((g) => g.id === shift.groupId)?.minRestHours ?? 11;
  return state.shifts
    .filter(
      (x) =>
        x.assignedUserId === requesterId &&
        x.groupId === shift.groupId &&
        x.status === 'scheduled' &&
        x.id !== shift.id &&
        new Date(x.startsAt) > now &&
        isSameMonth(new Date(x.startsAt), new Date(shift.startsAt)) &&
        isAvailable({ userId: shift.assignedUserId, startsAt: x.startsAt, endsAt: x.endsAt }, state, {
          minRestHours: rest,
          ignoreShiftIds: [shift.id],
        }).ok,
    )
    .sort((a, b) => a.startsAt.localeCompare(b.startsAt));
}

// ---------------------------------------------------------------- aplicar eventos

/** Passa o plantão para `toUserId` e registra o evento. Status: `scheduled` se voltou ao dono original, senão `swapped`. */
export function transferShift(shift: Shift, entry: ShiftTransfer): Shift {
  const status = entry.toUserId === shift.originalUserId ? 'scheduled' : 'swapped';
  return {
    ...shift,
    assignedUserId: entry.toUserId,
    status,
    swapRequestId: entry.type === 'swap' || entry.type === 'cover' ? entry.requestId : undefined,
    history: [...historyOf(shift), entry],
  };
}
