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
import { canMarkPersonalDayOff, isPersonalWorking, personalSwapOf } from './swaps';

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
