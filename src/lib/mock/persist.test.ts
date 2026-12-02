import { describe, expect, it } from 'vitest';
import {
  acceptSwapResult,
  effectiveActiveGroupId,
  examplePersisted,
  initialPersisted,
  parsePersisted,
  respondExtraResult,
  STORAGE_KEY,
} from './persist';
import { CURRENT_USER_ID, createSeedState } from './seed';
import { groupsForUser } from './selectors';

describe('parsePersisted', () => {
  it('sem valor, JSON inválido ou formato errado volta ao começo limpo', () => {
    for (const raw of [null, '', '{nope', '{}', '{"state":{"users":[]}}', 'null']) {
      const p = parsePersisted(raw);
      expect(p.viewAs).toBe('member');
      expect(p.activeGroupId).toBe('g1');
      expect(p.state.shifts.length).toBeGreaterThan(0);
    }
  });
  it('aceita um estado salvo válido', () => {
    const saved = { ...initialPersisted(), viewAs: 'manager' as const, activeGroupId: 'g2' };
    const p = parsePersisted(JSON.stringify(saved));
    expect(p.viewAs).toBe('manager');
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
    expect(parsePersisted(JSON.stringify(old)).state.patternRequests).toHaveLength(2);
  });
});

describe('começo limpo (A-09)', () => {
  it('a pessoa logada começa sem grupos, plantões nem pedidos; o exemplo completo continua disponível', () => {
    const clean = initialPersisted().state;
    expect(groupsForUser(clean, CURRENT_USER_ID)).toEqual([]);
    expect(clean.shifts.some((s) => s.assignedUserId === CURRENT_USER_ID)).toBe(false);
    expect(clean.groups.length).toBeGreaterThan(0);
    const example = examplePersisted().state;
    expect(groupsForUser(example, CURRENT_USER_ID).length).toBeGreaterThan(0);
    expect(example.shifts.some((s) => s.assignedUserId === CURRENT_USER_ID)).toBe(true);
  });
  it('a chave do localStorage é a v10', () => {
    expect(STORAGE_KEY).toBe('escala-mock-v10');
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
