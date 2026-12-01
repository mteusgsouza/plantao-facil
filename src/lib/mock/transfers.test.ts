import { describe, expect, it } from 'vitest';
import { historyOf, transferChain } from '../schedule/transfers';
import type { MockState } from '../types';
import {
  acceptSwap,
  cancelSwap,
  decideExtraOffer,
  decideLeave,
  rejectSwap,
  requestReturn,
  requestSwap,
  requestUndo,
  respondExtra,
  swapOverlapError,
} from './actions';
import { createSeedState, MOCK_NOW } from './seed';

const seed = () => createSeedState();
const sh = (s: MockState, id: string) => s.shifts.find((x) => x.id === id)!;
const swapOf = (s: MockState, id: string) => s.swaps.find((x) => x.id === id)!;
const lastOf = (s: MockState, id: string) => historyOf(sh(s, id)).at(-1)!;

/** 02/12 e 03/12 UTI diurno: dentro/fora do prazo de 48h a partir de MOCK_NOW. */
const CHAIN = 'sh_p1_2026122107'; // u1 -> u6 (sw6) -> u5 (sw7)
const COUNTER = 'sh_p6_2026122807'; // u6 -> u1 (sw6)
const GIVEN = 'sh_p1_2026120907'; // u1 -> u6 (sw2)
const TAKEN = 'sh_p6_2026121007'; // u6 -> u1 (sw2)

describe('histórico registrado pelas ações', () => {
  it('acceptSwap com contrapartida: os dois plantões ganham a troca; sem contrapartida vira cobertura', () => {
    const s = seed();
    const n = acceptSwap(s, 'sw3');
    const sw = swapOf(s, 'sw3');
    expect(lastOf(n, sw.requesterShiftId)).toMatchObject({
      type: 'swap',
      fromUserId: 'u5',
      toUserId: 'u1',
      requestId: 'sw3',
    });
    expect(lastOf(n, sw.offeredShiftIds[0]!)).toMatchObject({
      type: 'swap',
      fromUserId: 'u1',
      toUserId: 'u5',
      requestId: 'sw3',
    });
    const shift = s.shifts.find((x) => x.assignedUserId === 'u1' && x.status === 'scheduled' && x.groupId === 'g1')!;
    const req = requestSwap(s, 'swX', { requesterShiftId: shift.id, targetId: 'u9', offeredShiftIds: [] });
    const done = acceptSwap(req, 'swX');
    if (done !== req) expect(lastOf(done, shift.id)).toMatchObject({ type: 'cover', fromUserId: 'u1', toUserId: 'u9' });
  });

  it('extra por convite, oferta de extra aprovada e folga aprovada registram o evento', () => {
    const s = seed();
    const extra = respondExtra(s, 'x1', 'u1', 'accepted');
    expect(lastOf(extra, 'extra_x1_u1')).toMatchObject({ type: 'extra', fromUserId: 'u2', toUserId: 'u1' });
    const offer = decideExtraOffer(s, 'eo2', { approvedSlots: s.extraOffers.find((o) => o.id === 'eo2')!.slots });
    const created = offer.shifts.filter((x) => x.id.startsWith('offer_eo2_'));
    expect(created.length).toBeGreaterThan(0);
    expect(created.every((x) => historyOf(x)[0]!.type === 'extra' && historyOf(x)[0]!.fromUserId === 'u2')).toBe(true);
    const leave = decideLeave(s, 'lv1', { approve: true });
    const off = leave.shifts.filter((x) => x.status === 'day_off' && historyOf(x).at(-1)?.type === 'leave');
    expect(off.length).toBeGreaterThan(1);
  });

  it('a cadeia de 2 saltos pode ser montada pelas ações e mantém a origem', () => {
    let s = seed();
    const target = 'sh_p1_2026121307'; // u1, 13/12 diurno (oferecido em sw3, mas livre de pedidos pendentes sobre ele)
    s = requestSwap(s, 'a', { requesterShiftId: target, targetId: 'u6', offeredShiftIds: [] });
    s = acceptSwap(s, 'a');
    s = requestSwap(s, 'b', { requesterShiftId: target, targetId: 'u5', offeredShiftIds: [] });
    s = acceptSwap(s, 'b');
    const c = transferChain(sh(s, target));
    expect(c).toMatchObject({ originUserId: 'u1', currentUserId: 'u5', jumps: 2 });
  });
});

describe('desfazer troca', () => {
  const ask = (s: MockState, message = 'Podemos desfazer? Conversamos hoje.', userId = 'u1') =>
    requestUndo(s, 'un1', { swapId: 'sw2', userId, message });

  it('cria o pedido para a outra pessoa, com mensagem, e a notifica respeitando o silêncio', () => {
    const s = seed();
    const n = ask(s);
    expect(swapOf(n, 'un1')).toMatchObject({
      kind: 'undo',
      undoOfSwapId: 'sw2',
      requesterId: 'u1',
      targetId: 'u6',
      status: 'pending',
      offeredShiftIds: [TAKEN],
    });
    expect(n.notifications[0]).toMatchObject({ userId: 'u6', type: 'swap_request' });
    expect(n.notifications[0]!.title).toContain('desfazer troca');
    // à noite (22h–07h) a notificação do destinatário é adiada
    const late = requestUndo(s, 'un2', { swapId: 'sw2', userId: 'u1', message: 'oi', now: new Date(2026, 11, 1, 23) });
    expect(new Date(late.notifications[0]!.sendAt).getTime()).toBeGreaterThan(new Date(2026, 11, 1, 23).getTime());
    // a outra pessoa também pode pedir
    expect(swapOf(ask(s, 'ok', 'u6'), 'un1')).toMatchObject({ requesterId: 'u6', targetId: 'u1' });
  });

  it('exige mensagem, antecedência e que a troca ainda seja direta', () => {
    const s = seed();
    expect(ask(s, '   ')).toBe(s);
    expect(ask(s, 'oi', 'u3')).toBe(s);
    expect(requestUndo(s, 'x', { swapId: 'sw8', userId: 'u1', message: 'oi' })).toBe(s); // < 48h
    expect(requestUndo(s, 'x', { swapId: 'sw6', userId: 'u1', message: 'oi' })).toBe(s); // 2º salto
    const once = ask(s);
    expect(ask(once)).toBe(once); // já há pedido em aberto
  });

  it('aceitar desfaz os DOIS plantões de uma vez (entradas undo) e avisa quem pediu', () => {
    const s = ask(seed());
    const n = acceptSwap(s, 'un1');
    expect(sh(n, GIVEN)).toMatchObject({ assignedUserId: 'u1', status: 'scheduled' });
    expect(sh(n, TAKEN)).toMatchObject({ assignedUserId: 'u6', status: 'scheduled' });
    expect(lastOf(n, GIVEN)).toMatchObject({ type: 'undo', fromUserId: 'u6', toUserId: 'u1', requestId: 'un1' });
    expect(lastOf(n, TAKEN)).toMatchObject({ type: 'undo', fromUserId: 'u1', toUserId: 'u6', requestId: 'un1' });
    expect(historyOf(sh(n, GIVEN))).toHaveLength(2); // a troca original continua registrada
    expect(swapOf(n, 'un1').status).toBe('accepted');
    expect(n.notifications[0]).toMatchObject({ userId: 'u1', type: 'swap_response' });
    expect(n.notifications[0]!.title).toContain('Troca desfeita');
    expect(acceptSwap(n, 'un1')).toBe(n); // já respondido
  });

  it('recusar ou cancelar mantém tudo como está', () => {
    const s = ask(seed());
    const r = rejectSwap(s, 'un1');
    expect(r.shifts).toEqual(s.shifts);
    expect(swapOf(r, 'un1').status).toBe('rejected');
    expect(r.notifications[0]).toMatchObject({ userId: 'u1' });
    expect(r.notifications[0]!.title).toContain('Pedido para desfazer troca recusado');
    const c = cancelSwap(s, 'un1');
    expect(c.shifts).toEqual(s.shifts);
    expect(c.notifications[0]).toMatchObject({ userId: 'u6' });
    // depois de recusado pode pedir de novo
    expect(requestUndo(r, 'un3', { swapId: 'sw2', userId: 'u1', message: 'de novo' })).not.toBe(r);
  });

  it('não aceita se um dos plantões mudou de mãos depois do pedido', () => {
    const s = ask(seed());
    const entry = { type: 'cover' as const, fromUserId: 'u1', toUserId: 'u5', at: '', requestId: 'zz' };
    const stale = {
      ...s,
      shifts: s.shifts.map((x) =>
        x.id === TAKEN ? { ...x, assignedUserId: 'u5', history: [...historyOf(x), entry] } : x,
      ),
    };
    expect(acceptSwap(stale, 'un1')).toBe(stale);
    expect(swapOverlapError(stale, swapOf(stale, 'un1'))).toMatch(/mudou de mãos/);
  });

  it('não aceita se desfazer geraria sobreposição', () => {
    const s = ask(seed());
    const g = sh(s, GIVEN);
    const clash = {
      ...s,
      shifts: [
        ...s.shifts,
        { ...g, id: 'clash', groupId: 'g2', assignedUserId: 'u1', originalUserId: 'u1', history: undefined },
      ],
    };
    expect(acceptSwap(clash, 'un1')).toBe(clash);
    expect(swapOverlapError(clash, swapOf(clash, 'un1'))).toMatch(/já tem plantão/);
  });

  it('depois de desfeita, a mesma troca não pode ser desfeita de novo', () => {
    const done = acceptSwap(requestUndo(seed(), 'un1', { swapId: 'sw2', userId: 'u1', message: 'oi' }), 'un1');
    expect(requestUndo(done, 'un2', { swapId: 'sw2', userId: 'u1', message: 'oi' })).toBe(done);
  });
});

describe('pedir de volta', () => {
  const ask = (s: MockState, offered: string[] = [], message = 'Posso ter o plantão de volta? Falamos no grupo.') =>
    requestReturn(s, 'rt1', { shiftId: CHAIN, userId: 'u1', message, offeredShiftIds: offered });
  /** Plantão do u1 que Diego (u5, dias pares) consegue cobrir em troca. */
  const offeredShift = (s: MockState) => {
    const c = s.shifts.find(
      (x) =>
        x.assignedUserId === 'u1' &&
        x.status === 'scheduled' &&
        x.groupId === 'g1' &&
        x.startsAt.startsWith('2026-12-23'),
    )!;
    return c.id;
  };

  it('cria o pedido para quem está com o plantão agora e notifica', () => {
    const s = seed();
    const n = ask(s, [offeredShift(s)]);
    expect(swapOf(n, 'rt1')).toMatchObject({
      kind: 'return',
      requesterId: 'u1',
      targetId: 'u5',
      requesterShiftId: CHAIN,
      status: 'pending',
    });
    expect(swapOf(n, 'rt1').offeredShiftIds).toEqual([offeredShift(s)]);
    expect(n.notifications[0]).toMatchObject({ userId: 'u5', type: 'swap_request' });
    expect(n.notifications[0]!.title).toContain('devolução');
  });

  it('exige mensagem, antecedência, pertencer à cadeia e ignora contrapartida que não é do solicitante', () => {
    const s = seed();
    expect(ask(s, [], '')).toBe(s);
    expect(requestReturn(s, 'x', { shiftId: CHAIN, userId: 'u3', message: 'oi', offeredShiftIds: [] })).toBe(s);
    expect(
      requestReturn(s, 'x', { shiftId: 'sh_p1b_2026120207', userId: 'u1', message: 'oi', offeredShiftIds: [] }),
    ).toBe(s);
    const own = ask(s, ['sh_p6_2026122807', 'nada']);
    expect(swapOf(own, 'rt1').offeredShiftIds).toEqual(['sh_p6_2026122807']); // u1 tem; 'nada' não
    expect(swapOf(ask(s, [COUNTER, 'sh_p5_2026122207']), 'rt1').offeredShiftIds).toEqual([COUNTER]);
    const once = ask(s);
    expect(ask(once)).toBe(once);
  });

  it('aceitar devolve SÓ o plantão alvo (return); o que Fernanda recebeu antes continua com Mateus', () => {
    const n = acceptSwap(ask(seed()), 'rt1');
    expect(sh(n, CHAIN)).toMatchObject({ assignedUserId: 'u1', status: 'scheduled' });
    expect(lastOf(n, CHAIN)).toMatchObject({ type: 'return', fromUserId: 'u5', toUserId: 'u1', requestId: 'rt1' });
    expect(historyOf(sh(n, CHAIN))).toHaveLength(3);
    expect(sh(n, COUNTER).assignedUserId).toBe('u1'); // o plantão recebido na primeira troca não se mexe
    expect(lastOf(n, COUNTER).requestId).toBe('sw6');
    expect(n.notifications[0]!.title).toContain('devolvido');
  });

  it('com contrapartida, o plantão escolhido passa a quem devolveu (swap)', () => {
    const s = seed();
    const c = offeredShift(s);
    const n = acceptSwap(ask(s, [c]), 'rt1');
    expect(sh(n, c)).toMatchObject({ assignedUserId: 'u5', status: 'swapped' });
    expect(lastOf(n, c)).toMatchObject({ type: 'swap', fromUserId: 'u1', toUserId: 'u5', requestId: 'rt1' });
    expect(swapOf(n, 'rt1').acceptedShiftId).toBe(c);
  });

  it('recusar mantém tudo; não aceita se o plantão mudou de mãos ou se gera sobreposição', () => {
    const s = ask(seed());
    const r = rejectSwap(s, 'rt1');
    expect(r.shifts).toEqual(s.shifts);
    expect(r.notifications[0]!.title).toContain('devolução recusado');
    const moved = { ...s, shifts: s.shifts.map((x) => (x.id === CHAIN ? { ...x, assignedUserId: 'u3' } : x)) };
    expect(acceptSwap(moved, 'rt1')).toBe(moved);
    expect(swapOverlapError(moved, swapOf(moved, 'rt1'))).toMatch(/mudou de mãos/);
    const sh0 = sh(s, CHAIN);
    const clash = {
      ...s,
      shifts: [
        ...s.shifts,
        { ...sh0, id: 'clash', groupId: 'g2', assignedUserId: 'u1', originalUserId: 'u1', history: undefined },
      ],
    };
    expect(acceptSwap(clash, 'rt1')).toBe(clash);
    expect(swapOverlapError(clash, swapOf(clash, 'rt1'))).toMatch(/Mateus Lima já tem plantão/);
  });

  it('com contrapartida, também bloqueia se quem devolve já tem plantão nesse horário', () => {
    const s = seed();
    const c = offeredShift(s);
    const withOffer = ask(s, [c]);
    const cShift = sh(withOffer, c);
    const clash = {
      ...withOffer,
      shifts: [
        ...withOffer.shifts,
        { ...cShift, id: 'clash', groupId: 'g2', assignedUserId: 'u5', originalUserId: 'u5', history: undefined },
      ],
    };
    expect(swapOverlapError(clash, swapOf(clash, 'rt1'), c)).toMatch(/data escolhida/);
  });

  it('o seed começa na MOCK_NOW com a cadeia pronta para pedir de volta', () => {
    expect(MOCK_NOW.getDate()).toBe(1);
    expect(transferChain(sh(seed(), CHAIN)).holders).toEqual(['u1', 'u6', 'u5']);
  });
});
