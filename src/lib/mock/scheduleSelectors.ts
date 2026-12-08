import type { Group, MockState, PatternRequest, SchedulePattern, User } from '../types';
import { managersOfGroup, patternRequestForUser } from './requestSelectors';
import { isOnDutyIn, personalGroupsForUser, roleIn, teamGroupsForUser } from './selectors';

export interface GroupScheduleRow {
  group: Group;
  /** Escala ativa do usuário no grupo. */
  pattern?: SchedulePattern;
  /** Pedido de escala aguardando o gerente. */
  request?: PatternRequest;
  /** Gerente do grupo: muda a própria escala direto, sem pedido. */
  isManager: boolean;
  /** Faz plantão no grupo (false = só gerencia, G-09). */
  onDuty: boolean;
  /** Quem vai aprovar (primeiro gerente que não seja o próprio usuário). */
  approver?: User;
}

/** Uma linha por grupo do usuário para a tela "Minhas escalas". */
export function scheduleOverview(s: MockState, userId: string): GroupScheduleRow[] {
  return teamGroupsForUser(s, userId).map((group) => ({
    group,
    pattern: s.patterns.find((p) => p.userId === userId && p.groupId === group.id && p.active),
    request: patternRequestForUser(s, userId, group.id),
    isManager: roleIn(s, group.id, userId) === 'manager',
    onDuty: isOnDutyIn(s, group.id, userId),
    approver: managersOfGroup(s, group.id).find((m) => m.id !== userId),
  }));
}

export interface PersonalScheduleRow {
  group: Group;
  /** Escala ativa; ausente = escala criada mas encerrada/sem padrão. */
  pattern?: SchedulePattern;
}

/** Uma linha por escala pessoal da pessoa (P-09), na ordem em que existem. */
export function personalOverview(s: MockState, userId: string): PersonalScheduleRow[] {
  return personalGroupsForUser(s, userId).map((group) => ({
    group,
    pattern: s.patterns.find((p) => p.userId === userId && p.groupId === group.id && p.active),
  }));
}
