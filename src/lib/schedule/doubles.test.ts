import { describe, expect, it } from 'vitest';
import type { Shift } from '../types';
import {
  adjacentShifts,
  doubleFor,
  doubleHoursLabel,
  doubleShiftIds,
  doubleWarning,
  findDoubles,
  isDoubleDay,
  previewDouble,
} from './doubles';

const at = (d: number, h: number) => new Date(2026, 11, d, h);
const sh = (id: string, user: string, start: Date, hours = 12, over: Partial<Shift> = {}): Shift => ({
  id,
  groupId: 'g1',
  originalUserId: user,
  assignedUserId: user,
  startsAt: start.toISOString(),
  endsAt: new Date(start.getTime() + hours * 3600000).toISOString(),
  period: start.getHours() < 12 ? 'day' : 'night',
  kind: 'regular',
  status: 'scheduled',
  ...over,
});

describe('findDoubles', () => {
  it('diurno + noturno emendados = 24h', () => {
    const r = findDoubles([sh('a', 'u1', at(3, 7)), sh('b', 'u1', at(3, 19))]);
    expect(r).toHaveLength(1);
    expect(r[0]).toMatchObject({ hours: 24 });
    expect(r[0]!.first.id).toBe('a');
    expect(r[0]!.second.id).toBe('b');
  });
  it('com intervalo ou usuários diferentes não é emenda', () => {
    expect(findDoubles([sh('a', 'u1', at(3, 7)), sh('b', 'u1', at(4, 7))])).toEqual([]);
    expect(findDoubles([sh('a', 'u1', at(3, 7)), sh('b', 'u2', at(3, 19))])).toEqual([]);
  });
  it('ignora cancelado, falta e atestado', () => {
    for (const status of ['cancelled', 'absent', 'medical_leave'] as const) {
      expect(findDoubles([sh('a', 'u1', at(3, 7)), sh('b', 'u1', at(3, 19), 12, { status })])).toEqual([]);
    }
  });
  it('trocado conta; atravessa grupos', () => {
    expect(
      findDoubles([
        sh('a', 'u1', at(3, 7), 12, { status: 'swapped' }),
        sh('b', 'u1', at(3, 19), 12, { groupId: 'g2' }),
      ]),
    ).toHaveLength(1);
  });
  it('encadeamento: A→B→C gera dois pares com 36h', () => {
    const r = findDoubles([sh('c', 'u1', at(4, 7)), sh('a', 'u1', at(3, 7)), sh('b', 'u1', at(3, 19))]);
    expect(r.map((d) => [d.first.id, d.second.id, d.hours])).toEqual([
      ['a', 'b', 36],
      ['b', 'c', 36],
    ]);
  });
  it('horários personalizados: 07–13 + 13–19 = 12h', () => {
    const r = findDoubles([sh('a', 'u1', at(3, 7), 6), sh('b', 'u1', at(3, 13), 6)]);
    expect(r[0]!.hours).toBe(12);
  });
});

describe('helpers', () => {
  const list = [sh('a', 'u1', at(3, 7)), sh('b', 'u1', at(3, 19)), sh('z', 'u1', at(9, 7))];
  const d = findDoubles(list);
  it('doubleFor / isDoubleDay', () => {
    expect(doubleFor('b', d)?.first.id).toBe('a');
    expect(doubleFor('z', d)).toBeUndefined();
    expect(isDoubleDay(at(3, 12), d)).toBe(true);
    expect(isDoubleDay(at(9, 12), d)).toBe(false);
  });
  it('previewDouble simula plantão novo', () => {
    const p = previewDouble(list, {
      groupId: 'g1',
      assignedUserId: 'u1',
      startsAt: at(9, 19).toISOString(),
      endsAt: at(10, 7).toISOString(),
      period: 'night',
    });
    expect(p?.hours).toBe(24);
    expect(
      previewDouble(list, {
        groupId: 'g1',
        assignedUserId: 'u1',
        startsAt: at(11, 19).toISOString(),
        endsAt: at(12, 7).toISOString(),
        period: 'night',
      }),
    ).toBeUndefined();
  });
  it('rótulo', () => {
    expect(doubleHoursLabel(24)).toBe('24h');
    expect(doubleHoursLabel(18.5)).toBe('18,5h');
  });
});

describe('doubleShiftIds / adjacentShifts', () => {
  const all = [
    sh('a', 'u1', at(3, 7)),
    sh('b', 'u1', at(3, 19), 12, { groupId: 'g2' }),
    sh('c', 'u2', at(3, 7)),
    sh('d', 'u2', at(4, 7)),
    sh('e', 'u3', at(3, 7), 12, { status: 'cancelled' }),
    sh('f', 'u3', at(3, 19)),
  ];
  it('marca só os plantões que fazem parte de uma emenda, entre grupos, e só devolve ids', () => {
    expect([...doubleShiftIds(all)].sort()).toEqual(['a', 'b']);
    expect(doubleShiftIds([])).toEqual(new Set());
  });
  it('adjacentShifts devolve vizinhos ativos do usuário (fim == início)', () => {
    const slot = { userId: 'u1', startsAt: at(3, 19), endsAt: at(4, 7) };
    expect(adjacentShifts(all, slot).map((x) => x.id)).toEqual(['a']);
    expect(
      adjacentShifts(all, { ...slot, startsAt: at(3, 19).toISOString(), endsAt: at(4, 8).toISOString() }),
    ).toHaveLength(1);
    expect(adjacentShifts(all, { userId: 'u3', startsAt: at(3, 7), endsAt: at(3, 19) }).map((x) => x.id)).toEqual([
      'f',
    ]);
    expect(adjacentShifts(all, { userId: 'u1', startsAt: at(9, 7), endsAt: at(9, 19) })).toEqual([]);
  });
});

describe('doubleWarning', () => {
  it('extra noturno emendado ao diurno: diz com qual plantão emenda e de quando até quando', () => {
    const d = previewDouble([sh('a', 'u1', at(4, 7))], {
      groupId: 'g1',
      assignedUserId: 'u1',
      startsAt: at(4, 19).toISOString(),
      endsAt: at(5, 7).toISOString(),
      period: 'night',
    })!;
    expect(doubleWarning(d)).toEqual({
      outro: 'seu plantão diurno',
      seguidas: '24h seguidas, de sex 07h até sáb 07h',
    });
  });

  it('aceita o id do plantão novo (o outro pode vir antes ou depois)', () => {
    const [d] = findDoubles([sh('a', 'u1', at(4, 7)), sh('b', 'u1', at(4, 19))]);
    expect(doubleWarning(d!, 'a').outro).toBe('seu plantão noturno');
  });
});
