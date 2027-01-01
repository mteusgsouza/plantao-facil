import { describe, expect, it } from 'vitest';
import {
  acceptSwapResult,
  effectiveActiveGroupId,
  initialPersisted,
  parsePersisted,
  respondExtraResult,
  STORAGE_KEY,
  toStored,
} from './persist';
import { CURRENT_USER_ID, createSeedState } from './seed';

const examplePersisted = () => ({ state: createSeedState(), activeGroupId: 'g1' });
import { groupsForUser } from './selectors';

describe('parsePersisted', () => {
  it('sem valor, JSON inválido ou formato errado volta ao começo limpo', () => {
    for (const raw of [null, '', '{nope', '{}', '{"state":{"users":[]}}', 'null']) {
      const p = parsePersisted(raw);
      expect(p.activeGroupId).toBe('');
      expect(p.state).toEqual(initialPersisted().state);
    }
  });
  it('aceita um estado salvo válido', () => {
    const saved = { ...initialPersisted(), activeGroupId: 'g2' };
    const p = parsePersisted(JSON.stringify(saved));
    expect(p.activeGroupId).toBe('g2');
  });
});

describe('resultados de actions', () => {
  const s = createSeedState();
  it('acceptSwapResult: ok quando mudou', () => {
    expect(acceptSwapResult(s, true, 'sw3')).toEqual({ ok: true });
  });
  it('acceptSwapResult: erro genérico sem sobreposição / troca inexistente', () => {
    expect(acceptSwapResult(s, false, 'inexistente').error).toBe('Não foi possível aceitar a troca.');
    expect(acceptSwapResult(s, false, 'sw3').ok).toBe(false);
  });
  it('acceptSwapResult: mensagem de sobreposição', () => {
    const sw = s.swaps.find((x) => x.id === 'sw3')!;
    const rs = s.shifts.find((x) => x.id === sw.requesterShiftId)!;
    const bad = {
      ...s,
      shifts: [
        ...s.shifts,
        { ...rs, id: 'clash', groupId: 'g2', assignedUserId: sw.targetId, originalUserId: sw.targetId },
      ],
    };
    expect(acceptSwapResult(bad, false, 'sw3', sw.offeredShiftIds[0]).error).toMatch(/já tem plantão/);
  });
  it('respondExtraResult', () => {
    expect(respondExtraResult(s, true, { extraId: 'x1', userId: 'u1', status: 'accepted' })).toEqual({ ok: true });
    expect(respondExtraResult(s, false, { extraId: 'x1', userId: 'u1', status: 'declined' }).error).toBe(
      'Não foi possível responder ao convite.',
    );
    const ex = s.extras.find((x) => x.id === 'x1')!;
    const bad = {
      ...s,
      shifts: [
        ...s.shifts,
        {
          id: 'clash',
          groupId: 'g2',
          originalUserId: 'u1',
          assignedUserId: 'u1',
          startsAt: ex.startsAt,
          endsAt: ex.endsAt,
          period: 'day' as const,
          kind: 'regular' as const,
          status: 'scheduled' as const,
        },
      ],
    };
    expect(respondExtraResult(bad, false, { extraId: 'x1', userId: 'u1', status: 'accepted' }).error).toBe(
      'Você já tem plantão nesse horário.',
    );
  });
});

describe('parsePersisted: versão antiga sem pedidos de escala', () => {
  it('volta ao começo limpo', () => {
    const old = { ...initialPersisted(), state: { ...createSeedState(), patternRequests: undefined } };
    expect(parsePersisted(JSON.stringify(old)).state).toEqual(initialPersisted().state);
  });
});

describe('começo limpo (A-09)', () => {
  it('só a pessoa logada, sem nome, grupos, pessoas, plantões nem pedidos (sem dado fictício)', () => {
    const clean = initialPersisted().state;
    expect(clean.users).toEqual([expect.objectContaining({ id: CURRENT_USER_ID, name: '', email: '' })]);
    expect(groupsForUser(clean, CURRENT_USER_ID)).toEqual([]);
    for (const k of ['groups', 'members', 'patterns', 'shifts', 'swaps', 'notifications', 'personalEvents'] as const) {
      expect(clean[k]).toEqual([]);
    }
  });
  it('a chave do localStorage é a v12 (descarta estados antigos com exemplo)', () => {
    expect(STORAGE_KEY).toBe('escala-mock-v12');
  });
  it('effectiveActiveGroupId: salvo se participa, senão o primeiro, sem grupos vazio', () => {
    const clean = initialPersisted().state;
    const example = examplePersisted().state;
    expect(effectiveActiveGroupId(clean, CURRENT_USER_ID, 'g1')).toBe('');
    expect(effectiveActiveGroupId(example, CURRENT_USER_ID, 'g2')).toBe('g2');
    expect(effectiveActiveGroupId(example, CURRENT_USER_ID, 'g999')).toBe(
      groupsForUser(example, CURRENT_USER_ID)[0]!.id,
    );
  });
});

describe('toStored: meses distantes não vão para o aparelho (A-12)', () => {
  const now = new Date(2026, 11, 5, 9);
  const at = (id: string, groupId: string, y: number, m: number) => ({
    ...createSeedState().shifts[0],
    id,
    groupId,
    startsAt: new Date(y, m - 1, 10, 7).toISOString(),
    endsAt: new Date(y, m - 1, 10, 19).toISOString(),
  });

  it('tira só os plantões de grupo real fora da janela padrão', () => {
    const seed = createSeedState();
    const state = {
      ...seed,
      groups: [...seed.groups, { ...seed.groups[0], id: 'real', remote: true }],
      shifts: [
        at('antigo', 'real', 2026, 9),
        at('perto', 'real', 2027, 1),
        at('longe', 'real', 2027, 9),
        at('local', 'g1', 2027, 9),
      ],
    };
    const stored = toStored({ state, activeGroupId: 'g1' }, now);
    expect(stored.state.shifts.map((s) => s.id)).toEqual(['perto', 'local']);
    expect(stored).toEqual({ activeGroupId: 'g1', state: { ...state, shifts: stored.state.shifts } });
  });
});
