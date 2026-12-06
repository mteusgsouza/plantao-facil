import { describe, expect, it } from 'vitest';
import { defaultPrefs } from '../mock/seed';
import type { AppNotification } from '../types';
import {
  isRemoteNotificationId,
  mergeNotifications,
  prefsToRpc,
  toAppNotification,
  toPrefs,
} from './mergeNotifications';
import type { NotificationPrefsRow, NotificationRow } from './rows';

const ID = '11111111-2222-3333-4444-555555555555';
const row = (over: Partial<NotificationRow> = {}): NotificationRow => ({
  id: ID,
  group_id: 'g1',
  type: 'swap_request',
  title: 'Pedido de troca',
  body: 'Ana pediu para trocar plantão com você.',
  link: '/pedidos?tab=trocas',
  send_at: '2026-12-01T12:00:00+00:00',
  read_at: null,
  urgent: false,
  ...over,
});
const local: AppNotification = {
  id: 'n_abc',
  userId: 'u1',
  type: 'absence',
  title: 'Local',
  body: '',
  sendAt: '2026-11-30T12:00:00.000Z',
  read: false,
};

describe('toAppNotification', () => {
  it('converte a linha (dono = usuário logado, lida pelo read_at)', () => {
    expect(toAppNotification(row())).toEqual({
      id: ID,
      userId: 'u1',
      type: 'swap_request',
      title: 'Pedido de troca',
      body: 'Ana pediu para trocar plantão com você.',
      sendAt: '2026-12-01T12:00:00.000Z',
      read: false,
      link: '/pedidos?tab=trocas',
    });
    expect(toAppNotification(row({ read_at: '2026-12-01T13:00:00Z' })).read).toBe(true);
  });
  it('só aceita link interno do app', () => {
    expect(toAppNotification(row({ link: null })).link).toBeUndefined();
    expect(toAppNotification(row({ link: 'https://x.test' })).link).toBeUndefined();
    expect(toAppNotification(row({ link: '//x.test' })).link).toBeUndefined();
  });
});

describe('mergeNotifications', () => {
  it('as do banco substituem as da mesclagem anterior; as locais ficam', () => {
    const old = toAppNotification(row({ id: 'aaaaaaaa-aaaa-aaaa-aaaa-aaaaaaaaaaaa' }));
    const merged = mergeNotifications([local, old], [row()]);
    expect(merged.map((n) => n.id)).toEqual(['n_abc', ID]);
  });
  it('sem busca nada muda; busca vazia apaga as remotas', () => {
    const remote = toAppNotification(row());
    const list = [local, remote];
    expect(mergeNotifications(list, undefined)).toBe(list);
    expect(mergeNotifications(list, [])).toEqual([local]);
  });
  it('isRemoteNotificationId só reconhece uuid', () => {
    expect(isRemoteNotificationId(ID)).toBe(true);
    expect(isRemoteNotificationId('n_abc')).toBe(false);
  });
});

describe('preferências', () => {
  const prefsRow: NotificationPrefsRow = {
    quiet_start: '23:30:00',
    quiet_end: '06:00:00',
    day_shift_reminder: 'eve_21h',
    night_shift_reminder: 'off',
    allow_urgent: false,
    post_night_silence: false,
  };
  it('toPrefs: o banco manda nas do servidor e as do Google continuam locais', () => {
    const cur = { ...defaultPrefs, googleCalendarSync: true };
    expect(toPrefs(cur, prefsRow)).toEqual({
      ...cur,
      quietStart: '23:30',
      quietEnd: '06:00',
      dayShiftReminder: 'eve_21h',
      nightShiftReminder: 'off',
      allowUrgent: false,
      postNightSilence: false,
    });
  });
  it('toPrefs: sem linha (null ou não buscada) valem as locais', () => {
    expect(toPrefs(defaultPrefs, null)).toBe(defaultPrefs);
    expect(toPrefs(defaultPrefs, undefined)).toBe(defaultPrefs);
  });
  it('prefsToRpc: só as chaves do servidor', () => {
    expect(prefsToRpc({ quietStart: '22:00', googleCalendarSync: true })).toEqual({ quietStart: '22:00' });
    expect(prefsToRpc({ allowUrgent: false })).toEqual({ allowUrgent: false });
    expect(prefsToRpc({ googleCalendarSync: true, googleFreeBusyImport: false })).toBeNull();
    expect(prefsToRpc({})).toBeNull();
    expect(Object.keys(prefsToRpc(defaultPrefs) ?? {})).toHaveLength(6);
  });
});
