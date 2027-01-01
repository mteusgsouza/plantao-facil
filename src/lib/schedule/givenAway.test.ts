import { describe, expect, it } from 'vitest';
import type { Shift, ShiftTransfer } from '../types';
import { givenAwayLabel, givenAwayShifts } from './givenAway';

const ev = (type: ShiftTransfer['type'], fromUserId: string, toUserId: string): ShiftTransfer => ({
  type,
  fromUserId,
  toUserId,
  at: '2026-12-01T00:00:00Z',
});
const shift = (over: Partial<Shift>): Shift => ({
  id: 's1',
  groupId: 'g1',
  originalUserId: 'u1',
  assignedUserId: 'u2',
  startsAt: '2026-12-09T10:00:00.000Z',
  endsAt: '2026-12-09T22:00:00.000Z',
  period: 'day',
  kind: 'regular',
  status: 'swapped',
  history: [ev('swap', 'u1', 'u2')],
  ...over,
});
const range = { from: new Date('2026-12-01T00:00:00Z'), to: new Date('2026-12-31T00:00:00Z') };

describe('givenAwayShifts', () => {
  it('plantão que a pessoa trocou: devolve para quem e como', () => {
    expect(givenAwayShifts([shift({})], 'u1', range)).toEqual([{ shift: shift({}), toUserId: 'u2', type: 'swap' }]);
  });

  it('usa o último evento em que ela entregou (cobertura, devolução)', () => {
    const s = shift({ history: [ev('swap', 'u1', 'u2'), ev('cover', 'u2', 'u3')], assignedUserId: 'u3' });
    expect(givenAwayShifts([s], 'u2', range)[0]).toMatchObject({ toUserId: 'u3', type: 'cover' });
    expect(givenAwayShifts([s], 'u1', range)[0]).toMatchObject({ toUserId: 'u2', type: 'swap' });
  });

  it('plantão antigo sem history, trocado, conta para o dono original', () => {
    expect(givenAwayShifts([shift({ history: undefined })], 'u1', range)).toHaveLength(1);
  });

  it('não inclui o que está com a pessoa, quem nunca esteve na cadeia, extras, faltas nem fora do período/grupo', () => {
    const list = [
      shift({ assignedUserId: 'u1' }),
      shift({ id: 's2' }),
      shift({ id: 's3', kind: 'extra' }),
      shift({ id: 's4', status: 'absent' }),
      shift({ id: 's5', startsAt: '2027-02-01T10:00:00.000Z' }),
      shift({ id: 's6', groupId: 'g2' }),
    ];
    expect(givenAwayShifts(list, 'u9', range)).toEqual([]);
    expect(givenAwayShifts(list, 'u1', { ...range, groupId: 'g1' }).map((x) => x.shift.id)).toEqual(['s2']);
  });

  it('só olha a própria cadeia: um colega não vê o que outro passou adiante', () => {
    expect(givenAwayShifts([shift({})], 'u2', range)).toEqual([]);
  });

  it('ordena por início', () => {
    const a = shift({ id: 'a', startsAt: '2026-12-10T10:00:00.000Z' });
    const b = shift({ id: 'b', startsAt: '2026-12-02T10:00:00.000Z' });
    expect(givenAwayShifts([a, b], 'u1', range).map((x) => x.shift.id)).toEqual(['b', 'a']);
  });
});

describe('givenAwayLabel', () => {
  it('descreve cada tipo', () => {
    expect(givenAwayLabel('swap', 'Ana')).toBe('Trocado com Ana');
    expect(givenAwayLabel('swap')).toBe('Plantão trocado');
    expect(givenAwayLabel('cover', 'Ana')).toBe('Coberto por Ana');
    expect(givenAwayLabel('return', 'Ana')).toBe('Devolvido para Ana');
    expect(givenAwayLabel('undo', 'Ana')).toBe('Troca desfeita: voltou para Ana');
  });
});
