import type { Group, GroupColor, MockState, Shift } from '../../types';
import { generateInviteCode } from '../../invite';
import { CURRENT_USER_ID } from '../emptyState';
import { nowDate } from './base';

const COLORS: GroupColor[] = ['teal', 'rose', 'violet', 'sky', 'lime', 'orange'];

export interface CreateGroupInput {
  /** Quem cria e vira gerente; padrão: o usuário atual. */
  userId?: string;
  name: string;
  dayStart: string;
  nightStart: string;
  minStaffDay: number;
  minStaffNight: number;
  /** O criador também faz plantão no grupo (G-09). Padrão: true. */
  onDuty?: boolean;
}

/** Cor ainda não usada por nenhum grupo (volta ao início quando todas já foram usadas). */
export const nextColor = (s: MockState): GroupColor =>
  COLORS.find((c) => !s.groups.some((g) => g.color === c)) ?? COLORS[s.groups.length % COLORS.length]!;

/**
 * Cria um grupo e põe quem criou como gerente ativo. Demais campos seguem os padrões do seed (fuso de São Paulo,
 * sem descanso mínimo, 48h de antecedência para mudanças). Nome vazio não cria nada.
 */
export function createGroup(s: MockState, id: string, input: CreateGroupInput): MockState {
  const name = input.name.trim();
  if (!name) return s;
  const group: Group = {
    id,
    color: nextColor(s),
    name,
    inviteCode: generateInviteCode(
      name,
      id,
      s.groups.flatMap((g) => g.inviteCode ?? []),
    ),
    timezone: 'America/Sao_Paulo',
    dayStart: input.dayStart,
    nightStart: input.nightStart,
    minStaffDay: input.minStaffDay,
    minStaffNight: input.minStaffNight,
    minRestHours: 0,
    minChangeNoticeHours: 48,
  };
  return {
    ...s,
    groups: [...s.groups, group],
    members: [
      ...s.members,
      {
        groupId: id,
        userId: input.userId ?? CURRENT_USER_ID,
        role: 'manager' as const,
        status: 'active' as const,
        onDuty: input.onDuty ?? true,
      },
    ],
  };
}

/**
 * Liga/desliga "faço plantão neste grupo" (G-09). Só gerente pode desligar (membro comum sempre faz plantão).
 * Desligar desativa a escala ativa da pessoa no grupo e remove os plantões futuros dela que vieram dessa escala e
 * nunca tiveram troca/histórico; passados e os com troca ficam. Ligar só marca o vínculo (a escala é cadastrada depois).
 */
export function setMyOnDuty(s: MockState, groupId: string, userId: string, onDuty: boolean): MockState {
  const me = s.members.find((m) => m.groupId === groupId && m.userId === userId && m.status !== 'pending');
  if (!me || (!onDuty && me.role !== 'manager') || (me.onDuty !== false) === onDuty) return s;
  const members = s.members.map((m) => (m === me ? { ...m, onDuty } : m));
  return onDuty ? { ...s, members } : { ...dropDutyData(s, groupId, userId), members };
}

/** Desativa a escala ativa da pessoa no grupo e remove os plantões futuros dela que vieram dela (sem troca/histórico). */
export function dropDutyData(s: MockState, groupId: string, userId: string): MockState {
  const mine = new Set(
    s.patterns.filter((p) => p.userId === userId && p.groupId === groupId && p.active).map((p) => p.id),
  );
  const now = nowDate().getTime();
  const removable = (x: Shift) =>
    !!x.scheduleId &&
    mine.has(x.scheduleId) &&
    x.status === 'scheduled' &&
    x.kind === 'regular' &&
    !x.swapRequestId &&
    !x.history?.length &&
    x.assignedUserId === userId &&
    new Date(x.startsAt).getTime() >= now;
  return {
    ...s,
    patterns: s.patterns.map((p) => (mine.has(p.id) ? { ...p, active: false } : p)),
    shifts: s.shifts.filter((x) => !removable(x)),
  };
}
