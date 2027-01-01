import { describe, expect, it } from 'vitest';
import { createEmptyState } from '../mock/emptyState';
import type { MockState, PersonalSwap, Shift } from '../types';
import {
  contactByUserId,
  contactUserId,
  counterpartName,
  counterpartShortName,
  isContactUserId,
  isUnnamedCounterpart,
  isPersonalShift,
  swapNote,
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
  swapOtherSide,
  swapSummary,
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

  it('counterpartShortName: primeiro nome no app, contato como foi escrito, nunca "?"', () => {
    const s = state();
    s.users[1]!.name = 'Carla Souza';
    s.contacts[0]!.name = 'Beto da UTI';
    expect(counterpartShortName(s, 'u2')).toBe('Carla');
    expect(counterpartShortName(s, contactUserId('c1'))).toBe('Beto da UTI');
    expect(counterpartShortName(s, 'sumiu')).toBe('outra pessoa');
  });

  it('swapNote: mostra o nome; sem pessoa informada (ou apagada), nada', () => {
    const s = state();
    const received = (from: string) =>
      shift({
        status: 'swapped',
        originalUserId: from,
        history: [{ type: 'swap', fromUserId: from, toUserId: 'u1', at: '2026-12-01T10:00:00.000Z' }],
      });
    expect(swapNote(s, received(contactUserId('c1')), 'u1')).toBe('Trocado com Beto');
    expect(swapNote(s, received(contactUserId()), 'u1')).toBeNull();
    expect(swapNote(s, received(contactUserId('sumiu')), 'u1')).toBeNull();
    expect(swapNote(s, shift(), 'u1')).toBeNull();
    expect(isUnnamedCounterpart(s, 'u2')).toBe(false);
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

  it('draftForShift paga com o horário do plantão e mantém o dia só no mesmo mês', () => {
    const d = { date: '2026-12-12', period: 'night' as const, start: '21:00', hours: 6 };
    expect(draftForShift(d, dez10)).toEqual({ date: '2026-12-12', period: 'day', start: '07:00', hours: 12 });
    expect(draftForShift({ ...d, date: '2027-01-02' }, dez10).date).toBe('');
    expect(draftForShift({ ...d, date: '' }, dez10).date).toBe('');
    expect(draftForShift(d, undefined).date).toBe('');
    const long = shift({ endsAt: new Date(2026, 11, 11, 19).toISOString() });
    expect(draftForShift(d, long).hours).toBe(24);
  });

  it('swapSummary diz quem faz o plantão e em que dia a pessoa paga', () => {
    const draft = { date: '2026-12-12', period: 'night' as const, start: '18:30', hours: 12 };
    expect(swapSummary(dez10, draft, 'Beto')).toEqual({
      covered: 'Beto faz o seu plantão de qui, 10/12, das 07h às 19h.',
      payback: 'Você paga em sáb, 12/12, das 18h30 às 06h30 do dia seguinte.',
    });
    expect(swapSummary(dez10, draft).covered).toMatch(/^Outra pessoa faz o seu plantão/);
  });

  it('swapOtherSide mostra, em cada dia, a outra ponta da troca', () => {
    const paid = shift({
      id: 'rx1',
      kind: 'extra',
      startsAt: new Date(2026, 11, 12, 7).toISOString(),
      endsAt: new Date(2026, 11, 12, 19).toISOString(),
    });
    const st = withShifts([dez10, paid]);
    const side = (id: string) => swapOtherSide(st, personalSwapOf(st, id)!);
    expect(side('s1')).toBe('Você paga em sáb, 12/12');
    expect(side('rx1')).toBe('Você paga aqui o plantão de qui, 10/12');
    const shorter = withShifts([dez10, { ...paid, endsAt: new Date(2026, 11, 12, 13).toISOString() }]);
    expect(swapOtherSide(shorter, personalSwapOf(shorter, 's1')!)).toBe('Você paga em sáb, 12/12 · 07h–13h');
    expect(swapOtherSide(shorter, personalSwapOf(shorter, 'rx1')!)).toBe(
      'Você paga aqui o plantão de qui, 10/12 · 07h–19h',
    );
    const old = { ...st, personalSwaps: [swap()] };
    expect(swapOtherSide(old, personalSwapOf(old, 's1')!)).toBeUndefined();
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
    const paying = shift({ id: 'rx1', status: 'swapped' });
    expect(canRegisterSwapOnDay(st, 'u1', '2026-12-12', [paying])).toBe(false);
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
