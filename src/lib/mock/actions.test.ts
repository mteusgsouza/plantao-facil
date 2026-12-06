import { describe, expect, it } from 'vitest';
import {
  acceptSwap,
  clearAbsence,
  addPersonalEvent,
  cancelSwap,
  createExtra,
  extraOverlap,
  markAbsence,
  markAllNotificationsRead,
  markNotificationRead,
  newId,
  nowDate,
  nowIso,
  notif,
  rejectSwap,
  removePersonalEvent,
  requestSwap,
  respondExtra,
  setMemberRole,
  swapOverlapError,
  updateGroup,
  updatePrefs,
} from './actions';
import { CURRENT_USER_ID, createSeedState, SEED_NOW } from './seed';

const seed = () => createSeedState();

describe('actions/base', () => {
  it('nowDate segue o relógio central (fixo em SEED_NOW nos testes) e nowIso é ISO', () => {
    expect(nowDate().getTime()).toBe(SEED_NOW.getTime());
    expect(nowIso()).toMatch(/^\d{4}-\d{2}-\d{2}T/);
  });
  it('newId usa prefixo e é único', () => {
    expect(newId('x')).toMatch(/^x_/);
    expect(newId('x')).not.toBe(newId('x'));
  });
  it('notif cria notificação não lida', () => {
    const n = notif({ userId: 'u1', type: 'absence', title: 't', body: 'b' });
    expect(n).toMatchObject({ userId: 'u1', type: 'absence', title: 't', body: 'b', read: false });
    expect(n.link).toBeUndefined();
  });
});

describe('actions/swaps', () => {
  it('requestSwap cria o pedido, marca o plantão e notifica o alvo', () => {
    const s = seed();
    const shift = s.shifts.find((x) => x.assignedUserId === 'u1' && x.status === 'scheduled')!;
    const n = requestSwap(s, 'swX', { requesterShiftId: shift.id, targetId: 'u2', offeredShiftIds: [], message: 'oi' });
    expect(n.swaps.find((x) => x.id === 'swX')).toMatchObject({ requesterId: 'u1', targetId: 'u2', status: 'pending' });
    expect(n.shifts.find((x) => x.id === shift.id)?.swapRequestId).toBe('swX');
    expect(n.notifications[0]).toMatchObject({ userId: 'u2', type: 'swap_request' });
  });
  it('requestSwap ignora plantão inexistente', () => {
    const s = seed();
    expect(requestSwap(s, 'swX', { requesterShiftId: 'nada', targetId: 'u2', offeredShiftIds: [] })).toBe(s);
  });
  it('acceptSwap ignora troca inexistente ou já respondida', () => {
    const s = seed();
    expect(acceptSwap(s, 'nada')).toBe(s);
    const closed = rejectSwap(s, 'sw3');
    expect(acceptSwap(closed, 'sw3')).toBe(closed);
  });
  it('acceptSwap sem contrapartida só cede o plantão', () => {
    const s = seed();
    const shift = s.shifts.find((x) => x.assignedUserId === 'u1' && x.status === 'scheduled')!;
    const withSwap = requestSwap(s, 'swX', { requesterShiftId: shift.id, targetId: 'u9', offeredShiftIds: [] });
    const n = acceptSwap(withSwap, 'swX');
    if (n === withSwap) {
      expect(
        swapOverlapError(
          withSwap,
          withSwap.swaps.find((x) => x.id === 'swX')!,
        ),
      ).toBeDefined();
    } else {
      expect(n.shifts.find((x) => x.id === shift.id)?.assignedUserId).toBe('u9');
    }
  });
  it('swapOverlapError aponta quem tem conflito', () => {
    const s = seed();
    const sw = s.swaps.find((x) => x.id === 'sw3')!;
    const accepted = sw.offeredShiftIds[0];
    expect(swapOverlapError(s, sw, accepted)).toBeUndefined();
    expect(swapOverlapError(s, { ...sw, requesterShiftId: 'nada' })).toBeUndefined();
    const rs = s.shifts.find((x) => x.id === sw.requesterShiftId)!;
    const ac = s.shifts.find((x) => x.id === accepted)!;
    const clash = (userId: string, shift: typeof rs) => ({
      ...s,
      shifts: [...s.shifts, { ...shift, id: 'clash', groupId: 'g2', assignedUserId: userId, originalUserId: userId }],
    });
    expect(swapOverlapError(clash(sw.targetId, rs), sw, accepted)).toMatch(/já tem plantão nesse horário/);
    expect(swapOverlapError(clash(sw.requesterId, ac), sw, accepted)).toMatch(/data escolhida/);
  });
  it('rejectSwap e cancelSwap fecham o pedido, liberam o plantão e notificam a outra parte', () => {
    const s = seed();
    const sw = s.swaps.find((x) => x.id === 'sw3')!;
    const r = rejectSwap(s, 'sw3');
    expect(r.swaps.find((x) => x.id === 'sw3')?.status).toBe('rejected');
    expect(r.shifts.find((x) => x.id === sw.requesterShiftId)?.swapRequestId).toBeUndefined();
    expect(r.notifications[0]).toMatchObject({ userId: sw.requesterId, type: 'swap_response' });
    const c = cancelSwap(s, 'sw3');
    expect(c.swaps.find((x) => x.id === 'sw3')?.status).toBe('cancelled');
    expect(c.notifications[0]).toMatchObject({ userId: sw.targetId });
    expect(rejectSwap(s, 'nada')).toBe(s);
    expect(cancelSwap(r, 'sw3')).toBe(r);
  });
});

describe('actions/absences', () => {
  const s = seed();
  const shift = s.shifts.find((x) => x.assignedUserId === 'u2' && x.groupId === 'g1' && x.status === 'scheduled')!;
  it('falta marca o plantão e avisa gerentes do grupo', () => {
    const n = markAbsence(s, 'abX', { shiftId: shift.id, type: 'absence', note: 'n' });
    expect(n.shifts.find((x) => x.id === shift.id)?.status).toBe('absent');
    expect(n.absences.some((a) => a.id === 'abX')).toBe(true);
    const managers = s.members.filter((m) => m.groupId === shift.groupId && m.role === 'manager' && m.userId !== 'u2');
    expect(n.notifications.length).toBe(s.notifications.length + managers.length);
    if (managers.length) expect(n.notifications[0]!.title).toBe('Falta registrada');
  });
  it('atestado substitui registro anterior do mesmo plantão', () => {
    const a = markAbsence(s, 'ab1x', { shiftId: shift.id, type: 'absence' });
    const b = markAbsence(a, 'ab2x', { shiftId: shift.id, type: 'medical_certificate', attachmentName: 'a.pdf' });
    expect(b.shifts.find((x) => x.id === shift.id)?.status).toBe('medical_leave');
    expect(b.absences.filter((x) => x.shiftId === shift.id)).toHaveLength(1);
    expect(markAbsence(s, 'z', { shiftId: 'nada', type: 'absence' })).toBe(s);
  });
});

describe('actions/events', () => {
  it('add e remove evento pessoal', () => {
    const s = seed();
    const a = addPersonalEvent(s, 'peX', {
      title: 'T',
      startsAt: '2026-12-05T10:00:00Z',
      endsAt: '2026-12-05T11:00:00Z',
    });
    const ev = a.personalEvents.find((e) => e.id === 'peX')!;
    expect(ev).toMatchObject({ userId: CURRENT_USER_ID, allDay: false, source: 'manual' });
    const g = addPersonalEvent(s, 'peY', {
      title: 'G',
      startsAt: ev.startsAt,
      endsAt: ev.endsAt,
      allDay: true,
      source: 'google',
    });
    expect(g.personalEvents.find((e) => e.id === 'peY')).toMatchObject({ allDay: true, source: 'google' });
    expect(removePersonalEvent(a, 'peX').personalEvents.some((e) => e.id === 'peX')).toBe(false);
  });
});

describe('actions/extras', () => {
  const base = { groupId: 'g1', startsAt: '2026-12-20T07:00:00.000Z', endsAt: '2026-12-20T19:00:00.000Z' };
  it('createExtra convida os livres (sem o criador) por padrão', () => {
    const s = seed();
    const n = createExtra(s, 'xN', { ...base, period: 'day', slots: 1 });
    const ex = n.extras.find((x) => x.id === 'xN')!;
    expect(ex.invites.length).toBeGreaterThan(0);
    expect(ex.invites.some((i) => i.userId === CURRENT_USER_ID)).toBe(false);
    expect(n.notifications[0]).toMatchObject({ type: 'extra_invite', link: '/calendario' });
    expect(n.notifications[0]!.body).toContain('diurno');
  });
  it('createExtra respeita inviteUserIds e fala em noturno', () => {
    const s = seed();
    const n = createExtra(s, 'xN', { ...base, period: 'night', slots: 1, inviteUserIds: ['u2'], note: 'x' });
    expect(n.extras.find((x) => x.id === 'xN')!.invites).toEqual([{ userId: 'u2', status: 'pending' }]);
    expect(n.notifications[0]!.body).toContain('noturno');
    const orphan = createExtra(s, 'xO', { ...base, groupId: 'nada', period: 'day', slots: 1, inviteUserIds: ['u2'] });
    expect(orphan.notifications[0]!.body).toContain('seu grupo');
  });
  it('extraOverlap detecta plantão sobreposto', () => {
    const s = seed();
    const ex = s.extras.find((x) => x.id === 'x1')!;
    const mine = s.shifts.find((x) => x.assignedUserId === 'u1' && x.status === 'scheduled')!;
    expect(extraOverlap(s, { ...ex, startsAt: mine.startsAt, endsAt: mine.endsAt }, 'u1')).toBe(true);
    expect(extraOverlap(s, { ...ex, startsAt: '2030-01-01T07:00:00Z', endsAt: '2030-01-01T19:00:00Z' }, 'u1')).toBe(
      false,
    );
  });
  it('respondExtra: convite inexistente, pending não notifica, recusa notifica', () => {
    const s = seed();
    expect(respondExtra(s, 'nada', 'u1', 'accepted')).toBe(s);
    expect(respondExtra(s, 'x1', 'u99', 'accepted')).toBe(s);
    const ex = s.extras.find((x) => x.id === 'x1')!;
    const invited = ex.invites.find((i) => i.status !== 'pending')!;
    const p = respondExtra(s, 'x1', invited.userId, 'pending');
    expect(p.notifications).toBe(s.notifications);
    const d = respondExtra(s, 'x1', invited.userId, 'declined');
    expect(d.notifications[0]).toMatchObject({ type: 'extra_response', userId: ex.createdBy });
    expect(d.notifications[0]!.title).toContain('recusou');
  });
});

describe('actions/settings', () => {
  it('marca notificações como lidas', () => {
    const s = seed();
    const unread = s.notifications.find((n) => !n.read)!;
    expect(markNotificationRead(s, unread.id).notifications.find((n) => n.id === unread.id)?.read).toBe(true);
    const all = markAllNotificationsRead(s, unread.userId);
    expect(all.notifications.filter((n) => n.userId === unread.userId).every((n) => n.read)).toBe(true);
  });
  it('updatePrefs também atualiza o silêncio do usuário atual', () => {
    const s = seed();
    const n = updatePrefs(s, { quietStart: '23:00' });
    const u = n.users.find((x) => x.id === CURRENT_USER_ID)!;
    const before = s.users.find((x) => x.id === CURRENT_USER_ID)!;
    expect(n.prefs.quietStart).toBe('23:00');
    expect(u.quietStart).toBe('23:00');
    expect(u.quietEnd).toBe(before.quietEnd);
    expect(updatePrefs(s, { allowUrgent: false }).prefs.allowUrgent).toBe(false);
  });
  it('updateGroup e setMemberRole alteram só o alvo', () => {
    const s = seed();
    const g = updateGroup(s, 'g1', { name: 'Novo' });
    expect(g.groups.find((x) => x.id === 'g1')?.name).toBe('Novo');
    expect(g.groups.find((x) => x.id === 'g2')?.name).toBe(s.groups.find((x) => x.id === 'g2')?.name);
    const r = setMemberRole(s, 'g1', 'u2', 'manager');
    expect(r.members.find((m) => m.groupId === 'g1' && m.userId === 'u2')?.role).toBe('manager');
  });
});

describe('clearAbsence', () => {
  const mark = () => {
    const s = seed();
    const shift = s.shifts.find((x) => x.assignedUserId === CURRENT_USER_ID && x.status === 'scheduled')!;
    return { shift, s: markAbsence(s, 'ab1', { shiftId: shift.id, type: 'absence', note: 'x' }) };
  };
  it('remove o registro e o plantão volta a agendado', () => {
    const { shift, s } = mark();
    expect(s.shifts.find((x) => x.id === shift.id)?.status).toBe('absent');
    const out = clearAbsence(s, shift.id);
    expect(out.shifts.find((x) => x.id === shift.id)?.status).toBe('scheduled');
    expect(out.absences.some((a) => a.shiftId === shift.id)).toBe(false);
  });
  it('plantão que veio de troca volta a trocado', () => {
    const { shift, s } = mark();
    const swapped = { ...s, shifts: s.shifts.map((x) => (x.id === shift.id ? { ...x, originalUserId: 'outro' } : x)) };
    expect(clearAbsence(swapped, shift.id).shifts.find((x) => x.id === shift.id)?.status).toBe('swapped');
  });
  it('plantão sem falta não muda nada', () => {
    const s = seed();
    expect(clearAbsence(s, s.shifts[0].id)).toBe(s);
    expect(clearAbsence(s, 'nada')).toBe(s);
  });
});
