import { describe, expect, it } from 'vitest';
import type { Group, PersonalSwap, Shift } from '../types';
import type { SlotDraft } from './slot';
import { hasUpcomingSwaps, swapActionLabel, swapDoneText, swapOutcome, swapTurnDiffers } from './swapOutcome';

const at = (day: number, hour: number, min = 30) => new Date(2027, 0, day, hour, min).toISOString();
const shift = (over: Partial<Shift>): Shift => ({
  id: 'mov9',
  groupId: 'mov',
  originalUserId: 'me',
  assignedUserId: 'me',
  kind: 'regular',
  status: 'scheduled',
  period: 'day',
  startsAt: at(9, 6),
  endsAt: at(9, 18),
  history: [],
  ...over,
});
const mov = shift({});
const felicio = shift({ id: 'fel9', groupId: 'fel', period: 'night', startsAt: at(9, 18), endsAt: at(10, 6) });
const groups = [
  { id: 'mov', name: 'MOV' },
  { id: 'fel', name: 'Felício Rocho' },
] as Group[];
const draft: SlotDraft = { date: '2027-01-04', period: 'day', start: '06:30', hours: 12 };
const view = (shifts: Shift[], given: Shift, d: SlotDraft) =>
  swapOutcome({ state: { shifts }, userId: 'me', shift: given, draft: d }).map((x) => [
    x.key,
    x.lines.map((l) => `${l.groupId}:${l.role}`),
  ]);

describe('swapOutcome', () => {
  it('mostra os dois dias em ordem, com o outro plantão que continua no dia', () => {
    expect(view([mov, felicio], mov, draft)).toEqual([
      ['2027-01-04', ['mov:payback']],
      ['2027-01-09', ['mov:given', 'fel:stays']],
    ]);
  });
  it('trocar o outro plantão do dia inverte quem fica: é o que a pessoa confere antes de registrar', () => {
    const night: SlotDraft = { ...draft, period: 'night', start: '18:30' };
    expect(view([mov, felicio], felicio, night)[1]).toEqual(['2027-01-09', ['mov:stays', 'fel:given']]);
  });
  it('pagar no mesmo dia junta tudo num dia só', () => {
    expect(view([mov], mov, { ...draft, date: '2027-01-09', start: '19:00', period: 'night' })).toEqual([
      ['2027-01-09', ['mov:given', 'mov:payback']],
    ]);
  });
  it('ignora plantão de outra pessoa, com folga ou já trocado; sem dia escolhido, nada', () => {
    const others = [
      shift({ id: 'a', assignedUserId: 'x' }),
      shift({ id: 'b', status: 'day_off' }),
      shift({ id: 'c', status: 'swapped', assignedUserId: 'contact' }),
    ];
    expect(view([mov, ...others], mov, draft)[1]).toEqual(['2027-01-09', ['mov:given']]);
    expect(view([mov], mov, { ...draft, date: '' })).toEqual([]);
  });
});

describe('swapTurnDiffers', () => {
  it('avisa quando a noite seria paga de dia, menos em plantão de 24h', () => {
    expect(swapTurnDiffers(felicio, draft)).toBe(true);
    expect(swapTurnDiffers(mov, draft)).toBe(false);
    expect(swapTurnDiffers(felicio, { ...draft, hours: 24 })).toBe(false);
  });
});

describe('textos da troca', () => {
  it('swapDoneText diz o lugar, quem faz e quando paga', () => {
    expect(swapDoneText(mov, draft, { schedule: 'MOV' })).toBe(
      'MOV de sáb, 09/01: outra pessoa faz. Você paga em seg, 04/01.',
    );
    expect(swapDoneText(mov, draft, { contact: 'Ana' })).toMatch(/^Plantão de sáb, 09\/01: Ana faz\./);
  });
  it('swapActionLabel só diz o lugar quando o dia tem mais de um plantão', () => {
    expect(swapActionLabel({ shifts: [mov, felicio], groups }, 'me', mov)).toBe('Trocar MOV');
    expect(swapActionLabel({ shifts: [mov, felicio], groups }, 'me', felicio)).toBe('Trocar Felício Rocho');
    expect(swapActionLabel({ shifts: [mov], groups }, 'me', mov)).toBe('Trocar plantão');
    expect(swapActionLabel({ shifts: [mov, { ...felicio, assignedUserId: 'contact' }], groups }, 'me', mov)).toBe(
      'Trocar plantão',
    );
  });
});

describe('hasUpcomingSwaps', () => {
  const swaps = [{ id: 'w', shiftId: 'mov9' }] as PersonalSwap[];
  it('só conta troca de hoje em diante na escala que será mudada', () => {
    const state = { shifts: [mov, felicio], personalSwaps: swaps };
    expect(hasUpcomingSwaps(state, 'mov', new Date(2027, 0, 1))).toBe(true);
    expect(hasUpcomingSwaps(state, 'fel', new Date(2027, 0, 1))).toBe(false);
    expect(hasUpcomingSwaps(state, 'mov', new Date(2027, 0, 20))).toBe(false);
  });
});
