import { describe, expect, it } from 'vitest';
import {
  cancelExtraOffer,
  cancelLeave,
  decideExtraOffer,
  decideLeave,
  leavableShifts,
  offerExtra,
  requestLeave,
  slotIsFree,
} from './actions';
import { quietNotif } from './actions/requestNotify';
import { createSeedState, SEED_NOW } from './seed';

const seed = () => createSeedState();
const shiftOf = (s: ReturnType<typeof seed>, id: string) => s.shifts.find((x) => x.id === id)!;

describe('seed: pedidos', () => {
  it('tem 2 folgas pendentes (u1 e outro membro), 1 aprovada passada e 2 ofertas pendentes', () => {
    const s = seed();
    expect(s.leaves.filter((l) => l.status === 'pending').map((l) => l.userId)).toEqual(['u1', 'u7']);
    expect(s.leaves.filter((l) => l.status === 'approved')).toHaveLength(1);
    expect(s.extraOffers.filter((o) => o.status === 'pending').map((o) => o.userId)).toEqual(['u1', 'u3']);
  });
  it('a folga aprovada do passado já marcou o plantão como day_off', () => {
    const s = seed();
    const l = s.leaves.find((x) => x.status === 'approved')!;
    expect(l.shiftIds.every((id) => shiftOf(s, id).status === 'day_off')).toBe(true);
  });
  it('os turnos das ofertas estão livres para quem oferece', () => {
    const s = seed();
    for (const o of s.extraOffers)
      for (const sl of o.slots) expect(slotIsFree(s, o.userId, o.groupId, sl), `${o.id} ${sl.date}`).toBe(true);
  });
});

describe('folgas', () => {
  const shiftsFor = (s: ReturnType<typeof seed>) => leavableShifts(s, 'u1', SEED_NOW);

  it('leavableShifts exclui plantões já pedidos e passados', () => {
    const s = seed();
    const ids = shiftsFor(s).map((x) => x.id);
    for (const l of s.leaves) for (const id of l.shiftIds) expect(ids).not.toContain(id);
    expect(shiftsFor(s).every((x) => new Date(x.startsAt) > SEED_NOW)).toBe(true);
  });

  it('requestLeave cria o pedido e avisa o gerente do grupo (não quem pediu)', () => {
    const s = seed();
    const pick = shiftsFor(s)
      .filter((x) => x.groupId === 'g1')
      .slice(0, 2);
    const n = requestLeave(s, 'lvx', { shiftIds: pick.map((x) => x.id), reason: 'personal', note: 'Viagem' });
    const l = n.leaves.find((x) => x.id === 'lvx')!;
    expect(l).toMatchObject({ userId: 'u1', groupId: 'g1', status: 'pending', reason: 'personal' });
    expect(l.shiftIds).toEqual(pick.map((x) => x.id));
    const nt = n.notifications[0]!;
    expect([nt.userId, nt.type, nt.link]).toEqual(['u2', 'leave_request', '/gerente/pedidos?tab=folgas']);
    // não repete o mesmo plantão em outro pedido pendente
    expect(requestLeave(n, 'lvy', { shiftIds: [pick[0]!.id], reason: 'other' })).toBe(n);
  });

  it('requestLeave ignora ids inválidos e mantém só o grupo do primeiro plantão', () => {
    const s = seed();
    expect(requestLeave(s, 'a', { shiftIds: ['nada'], reason: 'other' })).toBe(s);
    const g1 = shiftsFor(s).find((x) => x.groupId === 'g1')!;
    const g2 = shiftsFor(s).find((x) => x.groupId === 'g2')!;
    const n = requestLeave(s, 'b', { shiftIds: [g1.id, g2.id], reason: 'other' });
    const first = [g1, g2].sort((a, b) => a.startsAt.localeCompare(b.startsAt))[0]!;
    expect(n.leaves.find((x) => x.id === 'b')?.shiftIds).toEqual([first.id]);
  });

  it('cancelLeave só cancela pedido pendente do usuário', () => {
    const s = seed();
    expect(cancelLeave(s, 'lv1').leaves.find((l) => l.id === 'lv1')?.status).toBe('cancelled');
    expect(cancelLeave(s, 'lv2')).toBe(s); // de outro usuário
    expect(cancelLeave(s, 'lv0')).toBe(s); // já decidido
    expect(cancelLeave(s, 'nada')).toBe(s);
  });

  it('decideLeave aprovando marca os plantões como day_off e notifica o usuário', () => {
    const s = seed();
    const n = decideLeave(s, 'lv1', { approve: true, managerNote: 'Ok' });
    const l = n.leaves.find((x) => x.id === 'lv1')!;
    expect([l.status, l.decidedBy, l.managerNote]).toEqual(['approved', 'u2', 'Ok']);
    expect(l.decidedAt).toBeTruthy();
    for (const id of l.shiftIds) expect(shiftOf(n, id).status).toBe('day_off');
    const nt = n.notifications[0]!;
    expect([nt.userId, nt.type, nt.link]).toEqual(['u1', 'leave_decision', '/pedidos?tab=folgas']);
  });

  it('decideLeave recusando mantém os plantões; só decide gerente do grupo e só pedido pendente', () => {
    const s = seed();
    const n = decideLeave(s, 'lv1', { approve: false, managerNote: 'Falta gente' });
    expect(n.leaves.find((x) => x.id === 'lv1')?.status).toBe('rejected');
    expect(n.shifts).toBe(s.shifts);
    expect(decideLeave(s, 'lv1', { approve: true, by: 'u1' })).toBe(s); // u1 não é gerente
    expect(decideLeave(s, 'lv1', { approve: true, by: 'u9' })).toBe(s); // gerente de outro grupo
    expect(decideLeave(s, 'lv1', { approve: true, by: 'u2' })).not.toBe(s);
    expect(decideLeave(n, 'lv1', { approve: true })).toBe(n); // já decidido
    expect(decideLeave(s, 'nada', { approve: true })).toBe(s);
  });

  it('a folga aprovada tira o plantão da lotação e não vira falta', () => {
    const s = seed();
    const n = decideLeave(s, 'lv2', { approve: true });
    const sh = shiftOf(n, s.leaves.find((l) => l.id === 'lv2')!.shiftIds[0]!);
    expect(sh.status).toBe('day_off');
  });
});

describe('ofertas de extra', () => {
  const free = [
    { date: '2026-12-08', period: 'night' as const },
    { date: '2026-12-16', period: 'night' as const },
  ];

  it('offerExtra cria a oferta e avisa o gerente', () => {
    const s = seed();
    const n = offerExtra(s, 'eox', { groupId: 'g1', slots: [...free, free[0]!], note: 'Posso' });
    const o = n.extraOffers.find((x) => x.id === 'eox')!;
    expect(o.slots).toEqual(free.filter((f) => slotIsFree(s, 'u1', 'g1', f)));
    expect(o.status).toBe('pending');
    const nt = n.notifications[0]!;
    expect([nt.userId, nt.type, nt.link]).toEqual(['u2', 'extra_offer', '/gerente/pedidos?tab=extras']);
  });

  it('offerExtra descarta turnos ocupados e recusa grupo alheio ou lista vazia', () => {
    const s = seed();
    // 03/12 diurno: u1 já está escalado na UTI
    expect(offerExtra(s, 'a', { groupId: 'g1', slots: [{ date: '2026-12-03', period: 'day' }] })).toBe(s);
    expect(offerExtra(s, 'b', { groupId: 'g1', slots: [] })).toBe(s);
    expect(offerExtra(s, 'c', { groupId: 'nada', slots: free })).toBe(s);
    expect(offerExtra(s, 'd', { groupId: 'g1', slots: [{ date: 'xx', period: 'day' }] })).toBe(s);
  });

  it('cancelExtraOffer só cancela oferta pendente do usuário', () => {
    const s = seed();
    expect(cancelExtraOffer(s, 'eo1').extraOffers.find((o) => o.id === 'eo1')?.status).toBe('cancelled');
    expect(cancelExtraOffer(s, 'eo2')).toBe(s);
    expect(cancelExtraOffer(s, 'nada')).toBe(s);
  });

  it('decideExtraOffer aprova só alguns slots: cria plantões extra e fica "partially_approved"', () => {
    const s = seed();
    const o = s.extraOffers.find((x) => x.id === 'eo1')!;
    const n = decideExtraOffer(s, 'eo1', { approvedSlots: [o.slots[0]!], managerNote: 'Obrigado' });
    const d = n.extraOffers.find((x) => x.id === 'eo1')!;
    expect(d.status).toBe('partially_approved');
    expect(d.approvedSlots).toEqual([o.slots[0]]);
    const created = n.shifts.filter((x) => x.id.startsWith('offer_eo1_'));
    expect(created).toHaveLength(1);
    expect(created[0]).toMatchObject({ kind: 'extra', status: 'scheduled', assignedUserId: 'u1', period: 'day' });
    const nt = n.notifications[0]!;
    expect([nt.userId, nt.type, nt.link]).toEqual(['u1', 'extra_offer_decision', '/pedidos?tab=extras']);
  });

  it('decideExtraOffer aprovando todos fica "approved"; sem slots recusa', () => {
    const s = seed();
    const o = s.extraOffers.find((x) => x.id === 'eo1')!;
    const all = decideExtraOffer(s, 'eo1', { approvedSlots: o.slots });
    expect(all.extraOffers.find((x) => x.id === 'eo1')?.status).toBe('approved');
    const no = decideExtraOffer(s, 'eo1', { approvedSlots: [], managerNote: 'Sem vaga' });
    expect(no.extraOffers.find((x) => x.id === 'eo1')).toMatchObject({ status: 'rejected', managerNote: 'Sem vaga' });
    expect(no.shifts).toBe(s.shifts);
  });

  it('decideExtraOffer recusa slot que geraria sobreposição e aceita emenda', () => {
    const s = seed();
    const o = s.extraOffers.find((x) => x.id === 'eo2')!;
    // u3 passa a ter um plantão no PS cobrindo o 06/12 diurno
    const clash = {
      ...shiftOf(s, 'extra_x1_u3'),
      id: 'clash',
      groupId: 'g2',
      startsAt: new Date(2026, 11, 6, 7).toISOString(),
      endsAt: new Date(2026, 11, 6, 19).toISOString(),
    };
    const bad = { ...s, shifts: [...s.shifts, clash] };
    const n = decideExtraOffer(bad, 'eo2', { approvedSlots: o.slots });
    expect(n.extraOffers.find((x) => x.id === 'eo2')).toMatchObject({
      status: 'partially_approved',
      approvedSlots: [o.slots[1]],
    });
    // emenda: u1 já faz o diurno de 07/12; o noturno de 07/12 emenda e é permitido
    const dbl = offerExtra(s, 'eoz', { groupId: 'g1', slots: [{ date: '2026-12-07', period: 'night' }] });
    const ok = decideExtraOffer(dbl, 'eoz', { approvedSlots: [{ date: '2026-12-07', period: 'night' }] });
    expect(ok.extraOffers.find((x) => x.id === 'eoz')?.status).toBe('approved');
  });

  it('decideExtraOffer ignora slots fora da oferta, gerente de fora e oferta já decidida', () => {
    const s = seed();
    const none = decideExtraOffer(s, 'eo1', { approvedSlots: [{ date: '2026-12-30', period: 'day' }] });
    expect(none.extraOffers.find((x) => x.id === 'eo1')?.status).toBe('rejected');
    expect(decideExtraOffer(s, 'eo1', { approvedSlots: [], by: 'u9' })).toBe(s);
    expect(decideExtraOffer(none, 'eo1', { approvedSlots: [] })).toBe(none);
    expect(decideExtraOffer(s, 'nada', { approvedSlots: [] })).toBe(s);
  });
});

describe('quietNotif', () => {
  it('adia para o fim do silêncio do destinatário e usa o horário do usuário atual (prefs)', () => {
    const s = seed();
    const at = new Date(2026, 11, 1, 23, 0).toISOString(); // 23h: dentro do silêncio 22h–07h
    const other = quietNotif(s, { userId: 'u2', type: 'absence', title: 't', body: 'b' }, at);
    expect(new Date(other.sendAt).getTime()).toBeGreaterThan(new Date(at).getTime());
    const mine = quietNotif(s, { userId: 'u1', type: 'absence', title: 't', body: 'b' }, at);
    expect(new Date(mine.sendAt).getTime()).toBeGreaterThan(new Date(at).getTime());
    const day = new Date(2026, 11, 1, 16, 0).toISOString();
    expect(quietNotif(s, { userId: 'u2', type: 'absence', title: 't', body: 'b' }, day).sendAt).toBe(day);
    // usuário inexistente cai nas prefs padrão
    expect(quietNotif(s, { userId: 'zz', type: 'absence', title: 't', body: 'b' }, day).sendAt).toBe(day);
  });
});
