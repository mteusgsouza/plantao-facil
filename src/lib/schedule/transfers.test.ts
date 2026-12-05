import { describe, expect, it } from 'vitest';
import { createSeedState, SEED_NOW } from '../mock/seed';
import type { MockState, Shift, SwapRequest } from '../types';
import {
  canRequestReturn,
  canSeeChain,
  canUndo,
  chainPath,
  historyOf,
  hoursUntil,
  noticeAllowed,
  noticeHoursOf,
  noticeLabel,
  noticeOk,
  returnCandidates,
  swapKind,
  transferChain,
  transferOptions,
  transferShift,
  transferSummary,
} from './transfers';

const seed = () => createSeedState();
const shift = (s: MockState, id: string) => s.shifts.find((x) => x.id === id)!;
const nameOf = (id: string) => id;
/** 21/12 diurno da UTI: de u1 -> u6 (troca sw6) -> u5 (cobertura sw7). */
const CHAIN = 'sh_p1_2026122107';
/** 10/12 diurno: u6 -> u1 pela troca direta sw2. */
const DIRECT = 'sh_p6_2026121007';
/** 02/12 diurno do PS: u1 -> u9 pela cobertura sw8 (dentro das 48h). */
const SOON = 'sh_p1b_2026120207';

const pendingOf = (s: MockState, extra: Partial<SwapRequest>): MockState => ({
  ...s,
  swaps: [
    ...s.swaps,
    {
      id: 'p',
      kind: 'return',
      requesterId: 'u1',
      targetId: 'u5',
      requesterShiftId: CHAIN,
      offeredShiftIds: [],
      status: 'pending',
      createdAt: '',
      ...extra,
    },
  ],
});

describe('cadeia de transferências', () => {
  it('plantão sem histórico não tem cadeia; plantão antigo trocado ganha uma troca sintética', () => {
    const base = shift(seed(), CHAIN);
    const plain: Shift = { ...base, history: undefined, assignedUserId: base.originalUserId, status: 'scheduled' };
    expect(historyOf(plain)).toEqual([]);
    expect(transferChain(plain).jumps).toBe(0);
    const legacy: Shift = { ...plain, assignedUserId: 'u6', status: 'swapped' };
    expect(historyOf(legacy)).toEqual([expect.objectContaining({ type: 'swap', fromUserId: 'u1', toUserId: 'u6' })]);
    expect(transferSummary(legacy, { nameOf })).toBe('Original: u1');
  });

  it('cadeia de 2 saltos (u1 → u6 → u5) guarda a origem e todos os passos', () => {
    const s = seed();
    const c = transferChain(shift(s, CHAIN));
    expect(c).toMatchObject({ originUserId: 'u1', currentUserId: 'u5', jumps: 2, holders: ['u1', 'u6', 'u5'] });
    expect(c.steps.map((x) => [x.type, x.userId])).toEqual([
      ['origin', 'u1'],
      ['swap', 'u6'],
      ['cover', 'u5'],
    ]);
    expect(chainPath(shift(s, CHAIN))).toEqual(['u1', 'u6', 'u5']);
    expect(chainPath(shift(s, 'extra_x2_u1'))).toEqual([]);
  });

  it('extra e folga entram na cadeia sem contar como salto', () => {
    const s = seed();
    const extra = transferChain(shift(s, 'extra_x2_u1'));
    expect(extra.steps.map((x) => x.type)).toEqual(['extra']);
    expect(extra.jumps).toBe(0);
    const leave = transferChain(s.shifts.find((x) => x.status === 'day_off')!);
    expect(leave.steps.map((x) => x.type)).toEqual(['origin', 'leave']);
  });

  it('transferSummary: um salto, vários saltos e volta ao dono', () => {
    const s = seed();
    const two = shift(s, CHAIN);
    expect(transferSummary(two, { nameOf, viewerId: 'u1' })).toBe('Seu plantão original · com u5 (2 trocas)');
    expect(transferSummary(two, { nameOf, viewerId: 'u5' })).toBe('Original de u1 · com você (2 trocas)');
    expect(transferSummary(two, { nameOf, viewerId: 'u9' })).toBe('Original de u1 · com u5 (2 trocas)');
    const one = shift(s, DIRECT);
    expect(transferSummary(one, { nameOf, viewerId: 'u1' })).toBe('Trocado com u6');
    expect(transferSummary(one, { nameOf, viewerId: 'u6' })).toBe('Trocado com u1');
    expect(transferSummary(one, { nameOf, viewerId: 'u9' })).toBe('Original: u6');
    const home = transferShift(one, { type: 'undo', fromUserId: 'u1', toUserId: 'u6', at: 'x' });
    expect(transferSummary(home, { nameOf })).toBeNull();
    expect(home.status).toBe('scheduled');
  });

  it('canSeeChain: quem está nela ou gerente do grupo do plantão', () => {
    const s = seed();
    const sh = shift(s, CHAIN);
    expect(canSeeChain(s, sh, 'u1')).toBe(true); // origem
    expect(canSeeChain(s, sh, 'u6')).toBe(true); // meio
    expect(canSeeChain(s, sh, 'u5')).toBe(true); // atual
    expect(canSeeChain(s, sh, 'u2')).toBe(true); // gerente da UTI
    expect(canSeeChain(s, sh, 'u9')).toBe(false); // gerente de outro grupo
    expect(canSeeChain(s, sh, 'u3')).toBe(false); // colega comum
  });
});

describe('antecedência', () => {
  it('noticeOk exige MAIS que o mínimo; noticeLabel descreve o prazo', () => {
    expect(noticeHoursOf(seed(), 'g1')).toBe(48);
    expect(noticeHoursOf(seed(), 'nada')).toBe(48);
    const at = (h: number) => new Date(SEED_NOW.getTime() + h * 3_600_000).toISOString();
    expect(hoursUntil(at(5), SEED_NOW)).toBeCloseTo(5);
    expect(noticeOk(at(48), SEED_NOW, 48)).toBe(false);
    expect(noticeOk(at(48.5), SEED_NOW, 48)).toBe(true);
    expect(noticeLabel(at(22), SEED_NOW)).toBe('faltam 22h');
    expect(noticeLabel(at(30), SEED_NOW)).toBe('falta 1 dia');
    expect(noticeLabel(at(24 * 5 + 2), SEED_NOW)).toBe('faltam 5 dias');
    expect(noticeLabel(at(-3), SEED_NOW)).toBe('faltam 0h');
  });
});

describe('noticeAllowed', () => {
  const at = (h: number) => new Date(SEED_NOW.getTime() + h * 3_600_000).toISOString();
  const real = (s: MockState): MockState => ({
    ...s,
    groups: s.groups.map((g) => (g.id === 'g1' ? { ...g, remote: true } : g)),
  });

  it('grupo real exige a antecedência do grupo (mais que o mínimo); o exemplo não exige', () => {
    expect(noticeAllowed(seed(), { groupId: 'g1', startsAt: at(5) }, SEED_NOW)).toBe(true);
    expect(noticeAllowed(real(seed()), { groupId: 'g1', startsAt: at(5) }, SEED_NOW)).toBe(false);
    expect(noticeAllowed(real(seed()), { groupId: 'g1', startsAt: at(48) }, SEED_NOW)).toBe(false);
    expect(noticeAllowed(real(seed()), { groupId: 'g1', startsAt: at(49) }, SEED_NOW)).toBe(true);
  });

  it('grupo desconhecido segue o padrão do exemplo (sem exigência)', () => {
    expect(noticeAllowed(seed(), { groupId: 'nada', startsAt: at(1) }, SEED_NOW)).toBe(true);
  });
});

describe('canUndo', () => {
  it('troca direta com antecedência: quem participou pode; quem não participou, não', () => {
    const s = seed();
    expect(canUndo(s, 'sw2', 'u1', SEED_NOW)).toEqual({ ok: true });
    expect(canUndo(s, 'sw2', 'u6', SEED_NOW)).toEqual({ ok: true });
    expect(canUndo(s, 'sw2', 'u3', SEED_NOW).reason).toBe('not_participant');
  });

  it('bloqueios: segundo salto, dentro do prazo, passada, pendente e troca não aceita', () => {
    const s = seed();
    expect(canUndo(s, 'sw6', 'u1', SEED_NOW).reason).toBe('moved');
    expect(canUndo(s, 'sw8', 'u1', SEED_NOW)).toMatchObject({ ok: false, reason: 'notice', minHours: 48 });
    expect(canUndo(s, 'sw1', 'u3', SEED_NOW).reason).toBe('started');
    expect(canUndo(s, 'sw3', 'u1', SEED_NOW).reason).toBe('not_accepted');
    expect(canUndo(s, 'nada', 'u1', SEED_NOW).reason).toBe('not_accepted');
    const pending = pendingOf(s, {
      kind: 'undo',
      undoOfSwapId: 'sw2',
      requesterShiftId: 'sh_p1_2026120907',
      offeredShiftIds: [DIRECT],
    });
    expect(canUndo(pending, 'sw2', 'u1', SEED_NOW).reason).toBe('pending');
  });

  it('a antecedência segue a configuração do grupo', () => {
    const s = seed();
    const loose = { ...s, groups: s.groups.map((g) => ({ ...g, minChangeNoticeHours: 12 })) };
    expect(canUndo(loose, 'sw8', 'u1', SEED_NOW).ok).toBe(true);
    const strict = { ...s, groups: s.groups.map((g) => ({ ...g, minChangeNoticeHours: 24 * 30 })) };
    expect(canUndo(strict, 'sw2', 'u1', SEED_NOW).reason).toBe('notice');
  });

  it('plantão que ficou inativo ou sumiu bloqueia', () => {
    const s = seed();
    const absent = { ...s, shifts: s.shifts.map((x) => (x.id === DIRECT ? { ...x, status: 'absent' as const } : x)) };
    expect(canUndo(absent, 'sw2', 'u1', SEED_NOW).reason).toBe('moved');
    const gone = { ...s, shifts: s.shifts.filter((x) => x.id !== DIRECT) };
    expect(canUndo(gone, 'sw2', 'u1', SEED_NOW).reason).toBe('moved');
  });
});

describe('canRequestReturn e transferOptions', () => {
  it('o dono original e quem está no meio da cadeia podem pedir de volta; o atual e estranhos, não', () => {
    const s = seed();
    expect(canRequestReturn(s, CHAIN, 'u1', SEED_NOW)).toEqual({ ok: true });
    expect(canRequestReturn(s, CHAIN, 'u6', SEED_NOW)).toEqual({ ok: true });
    expect(canRequestReturn(s, CHAIN, 'u5', SEED_NOW).reason).toBe('not_in_chain');
    expect(canRequestReturn(s, CHAIN, 'u3', SEED_NOW).reason).toBe('not_in_chain');
    expect(canRequestReturn(s, 'nada', 'u1', SEED_NOW).reason).toBe('not_in_chain');
  });

  it('bloqueia por antecedência, por plantão já iniciado e por pedido em aberto', () => {
    const s = seed();
    expect(canRequestReturn(s, SOON, 'u1', SEED_NOW)).toMatchObject({ ok: false, reason: 'notice', minHours: 48 });
    expect(canRequestReturn(s, SOON, 'u1', new Date(2026, 11, 2, 8)).reason).toBe('started');
    const pending = pendingOf(s, {});
    expect(canRequestReturn(pending, CHAIN, 'u1', SEED_NOW).reason).toBe('pending');
    expect(transferOptions(pending, shift(pending, CHAIN), 'u1', SEED_NOW).pending?.id).toBe('p');
  });

  it('transferOptions: desfazer só na troca direta; pedir de volta no plantão que passou adiante', () => {
    const s = seed();
    const direct = transferOptions(s, shift(s, DIRECT), 'u1', SEED_NOW);
    expect(direct.undo).toMatchObject({ swapId: 'sw2', otherId: 'u6' });
    expect(direct.ret).toBeUndefined(); // u1 já está com este plantão
    const given = transferOptions(s, shift(s, 'sh_p1_2026120907'), 'u1', SEED_NOW);
    expect(given.undo?.eligibility.ok).toBe(true);
    expect(given.ret?.eligibility.ok).toBe(true);
    const chain = transferOptions(s, shift(s, CHAIN), 'u1', SEED_NOW);
    expect(chain.undo).toBeUndefined();
    expect(chain.ret).toMatchObject({ holderId: 'u5' });
    const soon = transferOptions(s, shift(s, SOON), 'u1', SEED_NOW);
    expect(soon.undo?.eligibility.reason).toBe('notice');
    expect(soon.ret?.eligibility.reason).toBe('notice');
    expect(transferOptions(s, shift(s, CHAIN), 'u3', SEED_NOW)).toEqual({ pending: undefined });
  });

  it('returnCandidates: plantões do solicitante que quem está com o plantão consegue cobrir', () => {
    const s = seed();
    const c = returnCandidates(s, CHAIN, 'u1', SEED_NOW);
    expect(c.length).toBeGreaterThan(0);
    expect(c.every((x) => x.assignedUserId === 'u1' && x.status === 'scheduled')).toBe(true);
    expect(c.some((x) => x.id === CHAIN)).toBe(false);
    expect(returnCandidates(s, 'nada', 'u1', SEED_NOW)).toEqual([]);
  });

  it('swapKind assume troca comum', () => {
    expect(swapKind({})).toBe('swap');
    expect(swapKind({ kind: 'undo' })).toBe('undo');
  });
});
