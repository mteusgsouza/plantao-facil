import { describe, expect, it } from 'vitest';
import { decideLeave, offerExtra, requestLeave } from './actions';
import {
  extraOffersForUser,
  extraOpportunities,
  hasPendingLeave,
  hasPendingSwap,
  historyForGroup,
  leavesForUser,
  managersOfGroup,
  offerSlotsInfo,
  pendingCountForGroup,
  pendingForGroup,
  pendingRequestsForUser,
  slotNeed,
  slotStaffing,
  staffingIfLeave,
  volunteersFor,
} from './requestSelectors';
import { monthlyStats } from './selectors';
import { createSeedState, MOCK_NOW } from './seed';

const s = createSeedState();

describe('selectors: pedidos', () => {
  it('pedidos do usuário, mais recentes primeiro', () => {
    expect(leavesForUser(s, 'u1').map((l) => l.id)).toEqual(['lv1', 'lv0']);
    expect(extraOffersForUser(s, 'u1').map((o) => o.id)).toEqual(['eo1']);
    expect(leavesForUser(s, 'u2')).toEqual([]);
  });

  it('pendências e histórico do gerente por grupo', () => {
    const p = pendingForGroup(s, 'g1');
    expect(p.leaves.map((l) => l.id)).toEqual(['lv2', 'lv1']);
    expect(p.offers.map((o) => o.id)).toEqual(['eo2', 'eo1']);
    expect(pendingCountForGroup(s, 'g1')).toBe(6);
    expect(pendingCountForGroup(s, 'g2')).toBe(0);
    expect(historyForGroup(s, 'g1').leaves.map((l) => l.id)).toEqual(['lv0']);
    expect(historyForGroup(s, 'g1').offers).toEqual([]);
  });

  it('badge do membro soma trocas recebidas, folgas e ofertas pendentes', () => {
    // u1: troca recebida sw3 + folga lv1 + oferta eo1
    expect(pendingRequestsForUser(s, 'u1')).toBe(3);
    expect(pendingRequestsForUser(s, 'u2')).toBe(0);
  });

  it('hasPendingLeave / hasPendingSwap', () => {
    const lv1 = s.leaves.find((l) => l.id === 'lv1')!;
    expect(hasPendingLeave(s, lv1.shiftIds[0]!)).toBe(true);
    expect(hasPendingLeave(s, 'nada')).toBe(false);
    const sw4 = s.swaps.find((w) => w.id === 'sw4')!;
    const sh = s.shifts.find((x) => x.id === sw4.requesterShiftId)!;
    expect(hasPendingSwap(s, sh)).toBe(true);
    expect(hasPendingSwap(s, s.shifts[0]!)).toBe(false);
  });
});

describe('staffingIfLeave', () => {
  it('03/12 diurno da UTI: 3/3 -> 2/3 (abaixo do mínimo); 17/12 segue completo', () => {
    const [a, b] = staffingIfLeave(
      s,
      s.leaves.find((l) => l.id === 'lv1')!,
    );
    expect([a!.before.count, a!.after.count, a!.after.min, a!.belowMin]).toEqual([3, 2, 3, true]);
    expect(a!.after.level).toBe('warn');
    expect([b!.before.count, b!.after.count, b!.belowMin]).toEqual([4, 3, false]);
  });
  it('turno que já não conta (plantão não ativo) não reduz de novo; id inexistente é ignorado', () => {
    const done = decideLeave(s, 'lv1', { approve: true });
    const [a] = staffingIfLeave(
      done,
      done.leaves.find((l) => l.id === 'lv1')!,
    );
    expect(a!.before.count).toBe(a!.after.count);
    const ghost = { ...s.leaves[0]!, shiftIds: ['nada'] };
    expect(staffingIfLeave(s, ghost)).toEqual([]);
  });
  it('slotStaffing lê a lotação do turno do plantão', () => {
    const sh = s.shifts.find((x) => x.id === s.leaves.find((l) => l.id === 'lv1')!.shiftIds[0])!;
    expect(slotStaffing(s, sh)).toMatchObject({ count: 3, min: 3, level: 'ok' });
  });
});

describe('necessidade e oportunidades de extra', () => {
  it('slotNeed marca turno abaixo do mínimo', () => {
    expect(slotNeed(s, 'g1', { date: '2026-12-08', period: 'day' })).toMatchObject({ needsPeople: true, missing: 1 });
    expect(slotNeed(s, 'g1', { date: '2026-12-03', period: 'day' })).toMatchObject({ needsPeople: false, missing: 0 });
    expect(slotNeed(s, 'g1', { date: 'xx', period: 'day' }).count).toBe(0);
  });

  it('extraOpportunities lista só turnos livres e futuros, com necessidade e emenda', () => {
    const ops = extraOpportunities(s, { userId: 'u1', groupId: 'g1', now: MOCK_NOW });
    expect(ops.length).toBeGreaterThan(5);
    expect(ops.every((o) => o.start > MOCK_NOW)).toBe(true);
    // 03/12 diurno: u1 já escalado; 08/12 diurno já está numa oferta pendente dele
    expect(ops.find((o) => o.date === '2026-12-03' && o.period === 'day')).toBeUndefined();
    expect(ops.find((o) => o.date === '2026-12-08' && o.period === 'day')).toBeUndefined();
    expect(ops.find((o) => o.date === '2026-12-08' && o.period === 'night')?.need.needsPeople).toBe(true);
    // 07/12 noturno emenda no diurno regular: emenda
    expect(ops.find((o) => o.date === '2026-12-07' && o.period === 'night')?.double).toBe(true);
    expect(extraOpportunities(s, { userId: 'u1', groupId: 'nada' })).toEqual([]);
  });

  it('compromisso pessoal não tira o turno das oportunidades, só vira aviso', () => {
    const ev = {
      id: 'pe-x',
      userId: 'u1',
      title: 'Consulta',
      startsAt: '2026-12-08T22:00:00-03:00',
      endsAt: '2026-12-08T23:00:00-03:00',
      allDay: false,
      source: 'manual' as const,
    };
    const ops = extraOpportunities(
      { ...s, personalEvents: [...s.personalEvents, ev] },
      { userId: 'u1', groupId: 'g1', now: MOCK_NOW },
    );
    const night = ops.find((o) => o.date === '2026-12-08' && o.period === 'night');
    expect(night?.personal.map((e) => e.id)).toContain('pe-x');
  });

  it('uma oferta nova some das oportunidades', () => {
    const n = offerExtra(s, 'eoz', { groupId: 'g1', slots: [{ date: '2026-12-08', period: 'night' }] });
    const ops = extraOpportunities(n, { userId: 'u1', groupId: 'g1', now: MOCK_NOW });
    expect(ops.find((o) => o.date === '2026-12-08' && o.period === 'night')).toBeUndefined();
  });

  it('volunteersFor lista quem se ofereceu para o turno', () => {
    expect(volunteersFor(s, 'g1', { date: '2026-12-08', period: 'day' }).map((o) => o.userId)).toEqual(['u3', 'u1']);
    expect(volunteersFor(s, 'g1', { date: '2026-12-06', period: 'day' }).map((o) => o.userId)).toEqual(['u3']);
    expect(volunteersFor(s, 'g1', { date: '2026-12-09', period: 'day' })).toEqual([]);
  });
});

describe('monthlyStats com folga', () => {
  it('daysOff conta folgas aprovadas e elas não entram em previstos/realizados/faltas', () => {
    const nov = { userId: 'u1', month: new Date(2026, 10, 1), now: MOCK_NOW };
    expect(monthlyStats(s, nov).daysOff).toBe(1);
    expect(monthlyStats(s, nov).absences).toBe(0);
    const dec = { userId: 'u1', month: new Date(2026, 11, 1), now: MOCK_NOW };
    const before = monthlyStats(s, dec);
    expect(before.daysOff).toBe(0);
    const n = decideLeave(s, 'lv1', { approve: true });
    const after = monthlyStats(n, dec);
    expect(after.daysOff).toBe(2);
    expect(after.scheduled).toBe(before.scheduled - 2);
    expect(after.absences).toBe(before.absences);
  });

  it('requestLeave pendente não altera as estatísticas', () => {
    const shiftId = s.shifts.find(
      (x) => x.assignedUserId === 'u1' && new Date(x.startsAt) > MOCK_NOW && !hasPendingLeave(s, x.id),
    )!.id;
    const n = requestLeave(s, 'lvz', { shiftIds: [shiftId], reason: 'other' });
    const q = { userId: 'u1', month: new Date(2026, 11, 1), now: MOCK_NOW };
    expect(monthlyStats(n, q).scheduled).toBe(monthlyStats(s, q).scheduled);
  });
});

describe('offerSlotsInfo e managersOfGroup', () => {
  it('traz necessidade, disponibilidade e emenda de cada turno da oferta', () => {
    const info = offerSlotsInfo(
      s,
      s.extraOffers.find((o) => o.id === 'eo1')!,
    );
    expect(info).toHaveLength(3);
    expect(info.every((i) => i.free)).toBe(true);
    expect(info[0]!.need.needsPeople).toBe(true);
    const busy = offerSlotsInfo(s, { ...s.extraOffers[0]!, slots: [{ date: '2026-12-03', period: 'day' }] });
    expect(busy[0]!.free).toBe(false);
    const ghost = offerSlotsInfo(s, { ...s.extraOffers[0]!, groupId: 'nada' });
    expect(ghost.every((i) => !i.free)).toBe(true);
  });
  it('lista os gerentes do grupo', () => {
    expect(managersOfGroup(s, 'g1').map((u) => u.id)).toEqual(['u2']);
    expect(managersOfGroup(s, 'g2').map((u) => u.id)).toEqual(['u9']);
  });
});
