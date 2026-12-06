import { beforeEach, describe, expect, it, vi } from 'vitest';
import * as api from '../groups/notificationsApi';
import type { RemoteSnapshot } from '../groups/rows';
import { defaultPrefs } from './seed';
import { createRemoteNotificationActions } from './remoteNotifications';

vi.mock('../groups/notificationsApi');
vi.mock('sonner', () => ({ toast: { error: vi.fn() } }));
const mocked = vi.mocked(api);

const AUTH = 'auth-1';
const REMOTE_ID = '11111111-2222-3333-4444-555555555555';
const ok = { ok: true as const, data: null };
const bad = { ok: false as const, error: 'Sem permissão.' };
const session = (notificationPrefs: RemoteSnapshot['notificationPrefs']) => ({
  authUserId: AUTH,
  snapshot: { notificationPrefs } as RemoteSnapshot,
});

function setup(authUserId: string | null = AUTH) {
  const refresh = vi.fn(async () => {});
  return { refresh, actions: createRemoteNotificationActions({ getAuthUserId: () => authUserId, refresh }) };
}
const flush = () => new Promise((r) => setTimeout(r, 0));

beforeEach(() => {
  vi.resetAllMocks();
});

describe('markRead / markAllRead', () => {
  it('notificação do banco vai ao Supabase', async () => {
    mocked.markNotificationReadRemote.mockResolvedValue(ok);
    mocked.markAllNotificationsReadRemote.mockResolvedValue(ok);
    const { actions, refresh } = setup();
    actions.markRead(REMOTE_ID);
    actions.markAllRead();
    await flush();
    expect(mocked.markNotificationReadRemote).toHaveBeenCalledWith(REMOTE_ID);
    expect(mocked.markAllNotificationsReadRemote).toHaveBeenCalled();
    expect(refresh).not.toHaveBeenCalled();
  });
  it('notificação local (mock) e sem sessão não vão ao banco', async () => {
    const { actions } = setup();
    actions.markRead('n_abc');
    setup(null).actions.markRead(REMOTE_ID);
    setup(null).actions.markAllRead();
    await flush();
    expect(mocked.markNotificationReadRemote).not.toHaveBeenCalled();
    expect(mocked.markAllNotificationsReadRemote).not.toHaveBeenCalled();
  });
  it('falha do banco recarrega o estado real', async () => {
    mocked.markNotificationReadRemote.mockResolvedValue(bad);
    const { actions, refresh } = setup();
    actions.markRead(REMOTE_ID);
    await flush();
    expect(refresh).toHaveBeenCalled();
  });
});

describe('savePrefs', () => {
  it('envia só o que o servidor guarda', async () => {
    mocked.saveNotificationPrefsRemote.mockResolvedValue(ok);
    const { actions } = setup();
    actions.savePrefs({ quietStart: '23:00', googleCalendarSync: true });
    actions.savePrefs({ googleCalendarSync: true });
    await flush();
    expect(mocked.saveNotificationPrefsRemote).toHaveBeenCalledTimes(1);
    expect(mocked.saveNotificationPrefsRemote).toHaveBeenCalledWith({ quietStart: '23:00' });
  });
  it('sem sessão não envia; falha recarrega', async () => {
    setup(null).actions.savePrefs({ quietStart: '23:00' });
    expect(mocked.saveNotificationPrefsRemote).not.toHaveBeenCalled();
    mocked.saveNotificationPrefsRemote.mockResolvedValue(bad);
    const { actions, refresh } = setup();
    actions.savePrefs({ allowUrgent: false });
    await flush();
    expect(refresh).toHaveBeenCalled();
  });
});

describe('migratePrefs', () => {
  it('sem linha no banco sobe as preferências locais uma única vez e recarrega', async () => {
    mocked.saveNotificationPrefsRemote.mockResolvedValue(ok);
    const { actions, refresh } = setup();
    await actions.migratePrefs(session(null), defaultPrefs);
    await actions.migratePrefs(session(null), defaultPrefs);
    expect(mocked.saveNotificationPrefsRemote).toHaveBeenCalledTimes(1);
    expect(mocked.saveNotificationPrefsRemote).toHaveBeenCalledWith(
      expect.objectContaining({ quietStart: '22:00', quietEnd: '07:00', dayShiftReminder: 'eve_20h' }),
    );
    expect(refresh).toHaveBeenCalledTimes(1);
  });
  it('com linha no banco (ou não buscada) não migra', async () => {
    const { actions } = setup();
    await actions.migratePrefs(session(undefined), defaultPrefs);
    await actions.migratePrefs(
      session({
        quiet_start: '22:00:00',
        quiet_end: '07:00:00',
        day_shift_reminder: 'eve_20h',
        night_shift_reminder: 'same_day_15h',
        allow_urgent: true,
        post_night_silence: true,
      }),
      defaultPrefs,
    );
    expect(mocked.saveNotificationPrefsRemote).not.toHaveBeenCalled();
  });
});
