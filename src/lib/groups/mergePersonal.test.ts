import { describe, expect, it } from 'vitest';
import type { PersonalSwap, Shift } from '../types';
import { applyPersonalReceived, applyPersonalSwaps, toContact, toPersonalSwap } from './mergePersonal';
import { remoteExtraShiftId } from './mergeExtras';

const ME = '11111111-1111-1111-1111-111111111111';
const EX = 'eeeeeeee-eeee-eeee-eeee-eeeeeeeeeeee';

const shift = (id: string, over: Partial<Shift> = {}): Shift => ({
  id,
  groupId: 'gp',
  originalUserId: 'u1',
  assignedUserId: 'u1',
  startsAt: '2026-12-10T10:00:00.000Z',
  endsAt: '2026-12-10T22:00:00.000Z',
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

describe('toContact', () => {
  it('normaliza cor e ícone inválidos', () => {
    expect(toContact({ id: 'c1', name: 'Beto', color: 'rose', icon: 'user' })).toEqual({
      id: 'c1',
      name: 'Beto',
      color: 'rose',
      icon: 'user',
    });
    expect(toContact({ id: 'c2', name: 'Ana', color: 'x', icon: 'y' })).toMatchObject({ color: 'sky', icon: 'user' });
  });
});

describe('toPersonalSwap', () => {
  it('converte campos opcionais', () => {
    const row = {
      id: 'ps1',
      group_id: 'gp',
      shift_id: 's1',
      contact_id: 'c1',
      received_extra_id: EX,
      note: 'obrigado',
      created_at: '2026-12-01T10:00:00Z',
    };
    expect(toPersonalSwap(row, ME)).toEqual({
      id: 'ps1',
      groupId: 'gp',
      shiftId: 's1',
      contactId: 'c1',
      receivedShiftId: remoteExtraShiftId(EX, ME),
      note: 'obrigado',
      createdAt: '2026-12-01T10:00:00.000Z',
    });
  });
  it('sem contato, extra nem nota omite as chaves', () => {
    const r = toPersonalSwap(
      {
        id: 'p',
        group_id: 'g',
        shift_id: 's',
        contact_id: null,
        received_extra_id: null,
        note: null,
        created_at: '2026-12-01T10:00:00Z',
      },
      ME,
    );
    expect(r).not.toHaveProperty('contactId');
    expect(r).not.toHaveProperty('receivedShiftId');
    expect(r).not.toHaveProperty('note');
  });
});

describe('applyPersonalSwaps', () => {
  it('sem trocas devolve a mesma lista', () => {
    const l = [shift('s1')];
    expect(applyPersonalSwaps(l, [])).toBe(l);
  });
  it('plantão passado adiante vira swapped para o contato; contato apagado vira removed', () => {
    const [a, b, c] = applyPersonalSwaps(
      [shift('s1'), shift('s2'), shift('s3')],
      [swap(), swap({ id: 'ps2', shiftId: 's2', contactId: undefined })],
    );
    expect(a).toMatchObject({
      status: 'swapped',
      originalUserId: 'u1',
      assignedUserId: 'contact:c1',
      history: [{ type: 'swap', fromUserId: 'u1', toUserId: 'contact:c1', at: '2026-12-01T10:00:00.000Z' }],
    });
    expect(b!.assignedUserId).toBe('contact:removed');
    expect(c).toEqual(shift('s3'));
  });
});

describe('applyPersonalReceived', () => {
  it('sem recebidos devolve a mesma lista', () => {
    const l = [shift('x')];
    expect(applyPersonalReceived(l, [swap()])).toBe(l);
  });
  it('extra recebido vira plantão trocado vindo do contato', () => {
    const rx = remoteExtraShiftId(EX, ME);
    const [a, b] = applyPersonalReceived(
      [shift(rx, { kind: 'extra' }), shift('outro')],
      [swap({ receivedShiftId: rx })],
    );
    expect(a).toMatchObject({
      kind: 'regular',
      status: 'swapped',
      originalUserId: 'contact:c1',
      history: [{ type: 'swap', fromUserId: 'contact:c1', toUserId: 'u1' }],
    });
    expect(b).toEqual(shift('outro'));
  });
  it('contato apagado: origem removed', () => {
    const [a] = applyPersonalReceived([shift('rx')], [swap({ receivedShiftId: 'rx', contactId: undefined })]);
    expect(a!.originalUserId).toBe('contact:removed');
  });
});
