import { describe, expect, it } from 'vitest';
import { createEmptyState } from '../mock/emptyState';
import type { Group, MockState, PatternRequest, SchedulePattern } from '../types';
import { buildScheduleList, PERSONAL_BADGE, scheduleAnchor } from './scheduleList';

const group = (id: string, name: string, personal = false): Group =>
  ({ id, name, color: 'sky', ...(personal ? { personal: true } : {}) }) as Group;
const member = (groupId: string, onDuty = true) => ({
  groupId,
  userId: 'u1',
  role: 'member' as const,
  status: 'active' as const,
  onDuty,
});
const pattern = (groupId: string): SchedulePattern => ({
  id: `p-${groupId}`,
  userId: 'u1',
  groupId,
  kind: 'cycle',
  startTime: '07:00',
  anchorStart: new Date(2026, 11, 1, 7).toISOString(),
  dutyHours: 12,
  cycleHours: 48,
  label: '12x36',
  active: true,
});
const request = (groupId: string): PatternRequest => ({
  id: `r-${groupId}`,
  userId: 'u1',
  groupId,
  kind: 'change',
  pattern: pattern(groupId),
  status: 'pending',
  createdAt: new Date(2026, 11, 1).toISOString(),
});

const base = (over: Partial<MockState>): MockState => ({
  ...createEmptyState(),
  groups: [group('gt', 'UTI'), group('gm', 'Gestão'), group('gn', 'Clínica'), group('gp', 'Hospital X', true)],
  members: [member('gt'), member('gm', false), member('gn'), member('gp')],
  ...over,
});

describe('buildScheduleList', () => {
  it('sem grupo nem escala, lista vazia', () => {
    expect(buildScheduleList(createEmptyState(), 'u1')).toEqual([]);
  });

  it('junta grupos (primeiro) e escalas pessoais, com a regra ou o motivo de não haver', () => {
    const state = base({ patterns: [pattern('gt'), pattern('gp')] });
    const list = buildScheduleList(state, 'u1');
    expect(list.map((i) => [i.id, i.kind, i.status])).toEqual([
      ['gt', 'team', 'active'],
      ['gm', 'team', 'manager-only'],
      ['gn', 'team', 'empty'],
      ['gp', 'personal', 'active'],
    ]);
    expect(list[0]!.summary).toBe('12x36 · das 07h às 19h');
    expect(list[1]!.summary).toBe('Só gerência (sem plantão)');
    expect(list[2]!.summary).toBe('Sem escala cadastrada');
    expect(list[3]).toMatchObject({ name: 'Hospital X', badge: PERSONAL_BADGE });
    expect(list[0]!.badge).toBeUndefined();
  });

  it('pedido pendente sem escala vira "Aguardando aprovação"; com escala só marca a mudança pendente', () => {
    const state = base({ patterns: [pattern('gt')], patternRequests: [request('gt'), request('gn')] });
    const [withPattern, , waiting] = buildScheduleList(state, 'u1');
    expect(withPattern).toMatchObject({ status: 'active', changePending: true });
    expect(waiting).toMatchObject({ status: 'pending', summary: 'Aguardando aprovação', changePending: true });
  });

  it('escala pessoal sem regra (encerrada) aparece como sem escala cadastrada', () => {
    const item = buildScheduleList(base({}), 'u1').find((i) => i.id === 'gp')!;
    expect(item).toMatchObject({ status: 'empty', summary: 'Sem escala cadastrada' });
  });

  it('âncora do cartão em /escala', () => {
    expect(scheduleAnchor('g1')).toBe('escala-g1');
  });
});
