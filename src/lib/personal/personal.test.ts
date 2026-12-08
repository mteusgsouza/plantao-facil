import { describe, expect, it } from 'vitest';
import { createEmptyState } from '../mock/emptyState';
import type { MockState, PersonalSwap, Shift } from '../types';
import {
  contactByUserId,
  contactUserId,
  counterpartName,
  isContactUserId,
  isPersonalShift,
  toContactColor,
  toContactIcon,
} from './contacts';
import {
  canMarkPersonalDayOff,
  canRegisterSwapOnDay,
  isPersonalWorking,
  isSameSwapMonth,
  personalSwapOf,
  swapMonthBounds,
  swapCandidates,
  draftForShift,
  swapFormError,
  swapReceivedError,
  upcomingSwappableShifts,
  swappableShiftsInMonth,
} from './swaps';

const shift = (over: Partial<Shift> = {}): Shift => ({
  id: 's1',
  groupId: 'gp',
  originalUserId: 'u1',
  assignedUserId: 'u1',
  startsAt: new Date(2026, 11, 10, 7).toISOString(),
  endsAt: new Date(2026, 11, 10, 19).toISOString(),
  period: 'day',
  kind: 'regular',
  status: 'scheduled',
  ...over,
});

const swap = (over: Partial<PersonalSwap> = {}): PersonalSwap => ({
  id: 'ps1',
  groupId: 'gp',
  shiftId: 's1',
  contactId: 'c1',
  createdAt: '2026-12-01T10:00:00.000Z',
  ...over,
});

function state(): MockState {
  return {
    ...createEmptyState(),
    users: [
      { id: 'u1', name: 'Eu', email: '', quietStart: '22:00', quietEnd: '06:00' },
      { id: 'u2', name: 'Carla', email: '', quietStart: '22:00', quietEnd: '06:00' },
      { id: 'u3', name: '', email: '', quietStart: '22:00', quietEnd: '06:00' },
    ],
    groups: [{ id: 'gp', personal: true }, { id: 'gt' }] as MockState['groups'],
    contacts: [{ id: 'c1', name: 'Beto', color: 'rose', icon: 'user' }],
    personalSwaps: [swap({ receivedShiftId: 'rx1' })],
  };
}

describe('contatos pessoais', () => {
  it('contactUserId e isContactUserId', () => {
    expect(contactUserId('c1')).toBe('contact:c1');
    expect(contactUserId(undefined)).toBe('contact:removed');
    expect(contactUserId(null)).toBe('contact:removed');
    expect(isContactUserId('contact:c1')).toBe(true);
    expect(isContactUserId('u2')).toBe(false);
  });

  it('contactByUserId acha o contato; apagado ou usuário comum, não', () => {
    const s = state();
    expect(contactByUserId(s, 'contact:c1')?.name).toBe('Beto');
    expect(contactByUserId(s, 'contact:removed')).toBeUndefined();
    expect(contactByUserId(s, 'contact:zzz')).toBeUndefined();
    expect(contactByUserId(s, 'u2')).toBeUndefined();
  });

  it('counterpartName: contato, pessoa do app e fallback', () => {
    const s = state();
    expect(counterpartName(s, 'contact:c1')).toBe('Beto');
    expect(counterpartName(s, 'contact:removed')).toBe('outra pessoa');
    expect(counterpartName(s, 'u2')).toBe('Carla');
    expect(counterpartName(s, 'u3')).toBe('outra pessoa');
    expect(counterpartName(s, 'nada')).toBe('outra pessoa');
  });

  it('cor e ícone inválidos caem no padrão', () => {
    expect(toContactColor('rose')).toBe('rose');
    expect(toContactColor('pink')).toBe('sky');
    expect(toContactIcon('user')).toBe('user');
    expect(toContactIcon('xxx')).toBe('user');
  });

  it('isPersonalShift', () => {
    const s = state();
    expect(isPersonalShift(s, { groupId: 'gp' })).toBe(true);
    expect(isPersonalShift(s, { groupId: 'gt' })).toBe(false);
    expect(isPersonalShift(s, { groupId: 'nada' })).toBe(false);
  });
});

describe('trocas pessoais', () => {
  it('personalSwapOf: plantão passado adiante, recebido, sem troca e contato apagado', () => {
    const s = state();
    expect(personalSwapOf(s, 's1')).toMatchObject({ role: 'given', contact: { name: 'Beto' } });
    expect(personalSwapOf(s, 'rx1')).toMatchObject({ role: 'received', swap: { id: 'ps1' } });
    expect(personalSwapOf(s, 'outro')).toBeUndefined();
    const gone = { ...s, personalSwaps: [swap({ contactId: undefined })] };
    expect(personalSwapOf(gone, 's1')?.contact).toBeUndefined();
  });

  it('isPersonalWorking: só plantão de regra ativo', () => {
    expect(isPersonalWorking(shift())).toBe(true);
    expect(isPersonalWorking(shift({ status: 'swapped' }))).toBe(false);
    expect(isPersonalWorking(shift({ status: 'day_off' }))).toBe(false);
    expect(isPersonalWorking(shift({ kind: 'extra' }))).toBe(false);
  });

  it('canMarkPersonalDayOff: só antes de começar', () => {
    const before = new Date(2026, 11, 10, 6);
    const during = new Date(2026, 11, 10, 8);
    expect(canMarkPersonalDayOff(shift(), before)).toBe(true);
    expect(canMarkPersonalDayOff(shift(), during)).toBe(false);
    expect(canMarkPersonalDayOff(shift({ status: 'absent' }), before)).toBe(false);
  });
});

describe('troca pessoal no mesmo mês', () => {
  const dez10 = shift();
  const withShifts = (shifts: Shift[]): MockState => ({ ...state(), shifts });

  it('isSameSwapMonth compara o mês civil do início com o dia', () => {
    expect(isSameSwapMonth(dez10, '2026-12-01')).toBe(true);
    expect(isSameSwapMonth(dez10, '2026-12-31')).toBe(true);
    expect(isSameSwapMonth(dez10, '2027-01-01')).toBe(false);
    expect(isSameSwapMonth(dez10, '2026-11-30')).toBe(false);
  });

  it('swapMonthBounds devolve o primeiro e o último dia do mês', () => {
    expect(swapMonthBounds(dez10)).toEqual({ min: '2026-12-01', max: '2026-12-31' });
  });

  it('swapReceivedError pede plantão, dia e mês igual', () => {
    expect(swapReceivedError(undefined, '2026-12-12')).toMatch(/Escolha o plantão/);
    expect(swapReceivedError(dez10, '')).toMatch(/Escolha o dia/);
    expect(swapReceivedError(dez10, '2027-01-02')).toMatch(/mesmo mês/);
    expect(swapReceivedError(dez10, '2026-12-12')).toBeUndefined();
  });

  it('draftForShift mantém o dia só no mesmo mês e volta o início ao padrão', () => {
    const d = { date: '2026-12-12', period: 'night' as const, start: '21:00', hours: 12 };
    expect(draftForShift(d, dez10, { nightStart: '20:00' })).toEqual({ ...d, start: '20:00' });
    expect(draftForShift({ ...d, date: '2027-01-02' }, dez10).date).toBe('');
    expect(draftForShift(d, undefined).date).toBe('');
  });
  it('swapFormError pede o contato depois do plantão', () => {
    expect(swapFormError({ day: '2026-12-12' })).toMatch(/Escolha o plantão/);
    expect(swapFormError({ shift: dez10, day: '2026-12-12' })).toMatch(/com quem você trocou/);
    expect(swapFormError({ shift: dez10, contactId: 'c1', day: '' })).toMatch(/Escolha o dia/);
    expect(swapFormError({ shift: dez10, contactId: 'c1', day: '2026-12-12' })).toBeUndefined();
  });

  it('swappableShiftsInMonth lista só plantões pessoais ativos do mês, em ordem', () => {
    const at = (day: number, over: Partial<Shift> = {}) =>
      shift({
        id: `s${day}`,
        startsAt: new Date(2026, 11, day, 7).toISOString(),
        endsAt: new Date(2026, 11, day, 19).toISOString(),
        ...over,
      });
    const st = withShifts([
      at(20),
      at(5),
      at(6, { status: 'day_off' }),
      at(7, { kind: 'extra' }),
      at(8, { groupId: 'gt' }),
      at(9, { assignedUserId: 'u2' }),
      at(10, { startsAt: new Date(2027, 0, 3, 7).toISOString() }),
    ]);
    expect(swappableShiftsInMonth(st, 'u1', '2026-12-12').map((s) => s.id)).toEqual(['s5', 's20']);
  });

  it('canRegisterSwapOnDay exige dia sem plantão pessoal ativo e algum plantão a passar no mês', () => {
    const st = withShifts([dez10]);
    expect(canRegisterSwapOnDay(st, 'u1', '2026-12-12', [])).toBe(true);
    expect(canRegisterSwapOnDay(st, 'u1', '2026-12-10', [dez10])).toBe(false);
    expect(canRegisterSwapOnDay(st, 'u1', '2027-02-01', [])).toBe(false);
    expect(canRegisterSwapOnDay(withShifts([]), 'u1', '2026-12-12', [])).toBe(false);
  });

  it('upcomingSwappableShifts e swapCandidates seguem o que veio fixo', () => {
    const at = (id: string, d: Date) => shift({ id, startsAt: d.toISOString(), endsAt: d.toISOString() });
    const st = withShifts([
      at('velho', new Date(2026, 11, 1, 7)),
      at('hoje', new Date(2026, 11, 9, 7)),
      at('jan', new Date(2027, 0, 5, 7)),
    ]);
    const now = new Date(2026, 11, 9, 15);
    expect(upcomingSwappableShifts(st, 'u1', now).map((s) => s.id)).toEqual(['hoje', 'jan']);
    const base = { state: st, userId: 'u1', now };
    expect(swapCandidates(base).map((s) => s.id)).toEqual(['hoje', 'jan']);
    expect(swapCandidates({ ...base, receivedDate: '2026-12-20' }).map((s) => s.id)).toEqual(['velho', 'hoje']);
    expect(swapCandidates({ ...base, shift: dez10 })).toEqual([dez10]);
  });
});
