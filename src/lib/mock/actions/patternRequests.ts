import type { MockState, PatternDraft, PatternRequest } from '../../types';
import { firstName } from '../../format';
import { patternSummary } from '../../schedule/patternSummary';
import { fmtName } from '../internal';
import { CURRENT_USER_ID } from '../emptyState';
import { newId, nowIso } from './base';
import { createPattern } from './patterns';
import { managersOf, quietNotif } from './requestNotify';

export interface RequestPatternInput {
  userId?: string;
  groupId: string;
  kind: PatternRequest['kind'];
  pattern: PatternDraft;
}

export interface RequestPatternResult {
  state: MockState;
  /** Gerente mudando a própria escala: aplicada na hora, sem pedido. */
  applied: boolean;
  /** Id do `Pattern` (aplicada) ou do pedido (enviado); vazio se nada mudou. */
  id: string;
}

const isManagerOf = (s: MockState, groupId: string, userId: string) =>
  s.members.some((m) => m.groupId === groupId && m.userId === userId && m.role === 'manager' && m.status !== 'pending');

/**
 * Pede a escala do usuário num grupo. Gerente mudando a própria escala aplica direto (`applied`). Os demais criam um
 * pedido pendente (cancelando o anterior do mesmo grupo); em `join` a pessoa entra como membro pendente (se já for
 * ativa, não é rebaixada). Avisa os gerentes do grupo.
 */
export function requestPattern(s: MockState, id: string, input: RequestPatternInput): RequestPatternResult {
  const userId = input.userId ?? CURRENT_USER_ID;
  const { groupId, kind, pattern } = input;
  if (!s.groups.some((g) => g.id === groupId)) return { state: s, applied: false, id: '' };
  if (kind === 'change' && isManagerOf(s, groupId, userId)) {
    return { state: createPattern(s, id, { ...pattern, userId, groupId }), applied: true, id };
  }
  const createdAt = nowIso();
  const request: PatternRequest = { id, userId, groupId, kind, pattern, status: 'pending', createdAt };
  const hasRow = s.members.some((m) => m.groupId === groupId && m.userId === userId);
  const members =
    kind === 'join' && !hasRow
      ? [...s.members, { groupId, userId, role: 'member' as const, status: 'pending' as const }]
      : s.members;
  const body = `${fmtName(s, userId)} ${kind === 'join' ? 'quer entrar no grupo' : 'pediu mudança de escala'} (${patternSummary(pattern)}).`;
  return {
    applied: false,
    id,
    state: {
      ...s,
      members,
      patternRequests: [
        ...s.patternRequests.map((r) =>
          r.userId === userId && r.groupId === groupId && r.status === 'pending'
            ? { ...r, status: 'cancelled' as const }
            : r,
        ),
        request,
      ],
      notifications: [
        ...managersOf(s, groupId, userId).map((m) =>
          quietNotif(
            s,
            {
              userId: m,
              type: 'pattern_request',
              title: kind === 'join' ? 'Pedido para entrar no grupo' : 'Pedido de mudança de escala',
              body,
              link: '/gerente/pedidos?tab=escalas',
            },
            createdAt,
          ),
        ),
        ...s.notifications,
      ],
    },
  };
}

export interface DecidePatternInput {
  decision: 'approved' | 'rejected';
  note?: string;
  /** Gerente que decide; padrão: o primeiro gerente do grupo. */
  deciderId?: string;
}

/** Aprova (ativa o membro e aplica a escala) ou recusa um pedido pendente; avisa quem pediu. */
export function decidePattern(s: MockState, id: string, input: DecidePatternInput): MockState {
  const r = s.patternRequests.find((x) => x.id === id);
  if (!r || r.status !== 'pending') return s;
  const managers = managersOf(s, r.groupId);
  const decidedBy = input.deciderId ? managers.find((m) => m === input.deciderId) : managers[0];
  if (!decidedBy) return s;
  const decidedAt = nowIso();
  const approved = input.decision === 'approved';
  const isThis = (m: { groupId: string; userId: string }) => m.groupId === r.groupId && m.userId === r.userId;
  const base: MockState = {
    ...s,
    patternRequests: s.patternRequests.map((x) =>
      x.id === id ? { ...x, status: input.decision, decidedAt, decidedBy, note: approved ? undefined : input.note } : x,
    ),
    members: approved
      ? s.members.map((m) => (isThis(m) ? { ...m, status: 'active' as const } : m))
      : s.members.filter((m) => !(r.kind === 'join' && m.status === 'pending' && isThis(m))),
  };
  const who = fmtName(s, decidedBy);
  const group = s.groups.find((g) => g.id === r.groupId)?.name ?? 'o grupo';
  const body = approved
    ? `${firstName(who)} aprovou sua escala em ${group} (${patternSummary(r.pattern)}).`
    : `${firstName(who)} recusou seu pedido em ${group}.${input.note ? ` Motivo: ${input.note}` : ''}`;
  const notification = quietNotif(
    s,
    {
      userId: r.userId,
      type: 'pattern_decision',
      title: approved ? 'Escala aprovada' : 'Pedido de escala recusado',
      body,
      link: '/escala',
    },
    decidedAt,
  );
  const applied = approved
    ? createPattern(base, newId('p'), { ...r.pattern, userId: r.userId, groupId: r.groupId })
    : base;
  return { ...applied, notifications: [notification, ...applied.notifications] };
}

/** Cancela um pedido pendente (de quem pediu). Em `join`, remove a linha de membro pendente. */
export function cancelPatternRequest(s: MockState, id: string): MockState {
  const r = s.patternRequests.find((x) => x.id === id);
  if (!r || r.status !== 'pending' || r.userId !== CURRENT_USER_ID) return s;
  return {
    ...s,
    patternRequests: s.patternRequests.map((x) => (x.id === id ? { ...x, status: 'cancelled' as const } : x)),
    members: s.members.filter(
      (m) => !(r.kind === 'join' && m.status === 'pending' && m.groupId === r.groupId && m.userId === r.userId),
    ),
  };
}
