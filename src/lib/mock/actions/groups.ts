import type { Group, GroupColor, MockState } from '../../types';
import { generateInviteCode } from '../../invite';
import { CURRENT_USER_ID } from '../seed';

const COLORS: GroupColor[] = ['teal', 'rose', 'violet', 'sky', 'lime', 'orange'];

export interface CreateGroupInput {
  /** Quem cria e vira gerente; padrão: o usuário atual. */
  userId?: string;
  name: string;
  dayStart: string;
  nightStart: string;
  minStaffDay: number;
  minStaffNight: number;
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
      { groupId: id, userId: input.userId ?? CURRENT_USER_ID, role: 'manager' as const, status: 'active' as const },
    ],
  };
}
