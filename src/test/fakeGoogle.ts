// Dublê do Google (OAuth + Calendar) e do banco para testar a sincronização sem rede (A-18).
import type { FetchFn } from '../../supabase/functions/_shared/googleApi';
import { SCOPE_EXPORT, SCOPE_IMPORT } from '../../supabase/functions/_shared/googleApi';
import type { LinkRow, ShiftRow } from '../../supabase/functions/_shared/googleExport';
import type { ExistingRow, GoogleEventItem, ImportRow } from '../../supabase/functions/_shared/googleImport';
import type { Integration, ResultPatch, SyncStore } from '../../supabase/functions/_shared/googleSync';

export interface FakeGoogleOptions {
  scopes?: string[];
  revoked?: boolean;
  /** Eventos da agenda principal, por página. */
  primaryPages?: GoogleEventItem[][];
  /** Código HTTP para as chamadas de evento (ex.: 500). */
  eventsStatus?: number;
  /** Corpo de erro de eventos (ex.: accessNotConfigured). */
  eventsReason?: string;
}

export interface Call {
  method: string;
  url: string;
  body?: Record<string, unknown>;
}

const json = (status: number, body: unknown) =>
  new Response(status === 204 ? null : JSON.stringify(body), {
    status,
    headers: { 'Content-Type': 'application/json' },
  });
const err = (status: number, reason: string) => json(status, { error: { errors: [{ reason }] } });

export function createFakeGoogle(opts: FakeGoogleOptions = {}) {
  const calls: Call[] = [];
  const calendars = new Map<string, Map<string, Record<string, unknown>>>();
  const state = { scopes: opts.scopes ?? [SCOPE_EXPORT, SCOPE_IMPORT], revoked: !!opts.revoked, seq: 0 };
  const primaryPages = { current: opts.primaryPages ?? [[]] };
  const eventsFailure = { status: opts.eventsStatus ?? 0, reason: opts.eventsReason ?? 'backendError' };

  const oauth = (path: string) => {
    if (path === '/revoke') return json(200, {});
    return state.revoked
      ? json(400, { error: 'invalid_grant' })
      : json(200, { access_token: 'at', scope: state.scopes.join(' ') });
  };

  const listPrimary = (url: URL) => {
    const page = Number(url.searchParams.get('pageToken') ?? 0);
    if (eventsFailure.status) return err(eventsFailure.status, eventsFailure.reason);
    const items = primaryPages.current[page] ?? [];
    return json(200, { items, nextPageToken: page + 1 < primaryPages.current.length ? String(page + 1) : undefined });
  };

  const writeEvent = (
    events: Map<string, Record<string, unknown>>,
    req: { method: string; eventId?: string; body?: Record<string, unknown> },
  ) => {
    const { method, eventId, body } = req;
    if (method === 'POST') {
      const id = body?.id as string;
      if (events.has(id)) return err(409, 'duplicate');
      events.set(id, body ?? {});
      return json(200, {});
    }
    if (method === 'PUT') {
      if (!eventId || !events.has(eventId)) return err(404, 'notFound');
      events.set(eventId, body ?? {});
      return json(200, {});
    }
    if (method === 'DELETE') return eventId && events.delete(eventId) ? json(204, {}) : err(410, 'deleted');
    return err(404, 'notFound');
  };

  const calendarRoute = (req: { method: string; path: string; url: URL; body?: Record<string, unknown> }) => {
    const m = req.path.match(/^\/calendar\/v3\/calendars\/([^/]+)(\/events)?(?:\/(.+))?$/);
    if (!m) return err(404, 'notFound');
    const [, calId, isEvents, eventId] = m;
    if (!isEvents) return req.method === 'DELETE' && calendars.delete(calId) ? json(204, {}) : err(404, 'notFound');
    if (calId === 'primary') return listPrimary(req.url);
    if (eventsFailure.status) return err(eventsFailure.status, eventsFailure.reason);
    const events = calendars.get(calId);
    return events ? writeEvent(events, { method: req.method, eventId, body: req.body }) : err(404, 'notFound');
  };

  const fetch: FetchFn = async (input, init) => {
    const url = new URL(input);
    const method = init?.method ?? 'GET';
    const raw = init?.body;
    const body =
      typeof raw === 'string' && raw.startsWith('{') ? (JSON.parse(raw) as Record<string, unknown>) : undefined;
    calls.push({ method, url: `${url.origin}${url.pathname}`, body });
    const path = decodeURIComponent(url.pathname);
    if (url.host === 'oauth2.googleapis.com') return oauth(path);
    if (path === '/calendar/v3/calendars' && method === 'POST') {
      const id = `cal-${++state.seq}`;
      calendars.set(id, new Map());
      return json(200, { id });
    }
    return calendarRoute({ method, path, url, body });
  };

  return { fetch, calls, calendars, state, primaryPages, eventsFailure };
}

export const shiftRow = (i: number, over: Partial<ShiftRow> = {}): ShiftRow => ({
  shift_id: `sh_${i}`,
  group_name: 'UTI',
  period: 'day',
  starts_at: new Date(Date.UTC(2026, 11, 10 + i, 10)).toISOString(),
  ends_at: new Date(Date.UTC(2026, 11, 10 + i, 22)).toISOString(),
  tz: 'America/Sao_Paulo',
  is_extra: false,
  remind_at: new Date(Date.UTC(2026, 11, 9 + i, 23)).toISOString(),
  ...over,
});

export const NOW = new Date('2026-12-08T12:00:00Z');

export function createFakeStore(
  init: { integration?: Partial<Integration> | null; shifts?: ShiftRow[]; token?: string | null } = {},
) {
  const data = {
    integration: (init.integration === null
      ? null
      : {
          status: 'connected',
          calendarId: null,
          exportEnabled: true,
          importEnabled: true,
          lastSyncAt: null,
          tz: 'America/Sao_Paulo',
          ...init.integration,
        }) as Integration | null,
    shifts: init.shifts ?? [],
    token: init.token === undefined ? 'refresh' : init.token,
    links: new Map<string, LinkRow>(),
    imported: new Map<string, ExistingRow>(),
    results: [] as ResultPatch[],
    purges: [] as { forget: boolean; reason: string | null }[],
    seq: 0,
    locked: false,
    locks: 0,
  };
  const store: SyncStore = {
    loadIntegration: async () => data.integration,
    getRefreshToken: async () => data.token,
    shifts: async () => data.shifts,
    links: async () => [...data.links.values()],
    upsertLinks: async (_u, rows) => rows.forEach((r) => data.links.set(r.shift_id, r)),
    deleteLinks: async (_u, ids) => (ids === 'all' ? data.links.clear() : ids.forEach((id) => data.links.delete(id))),
    importedEvents: async () => [...data.imported.values()],
    upsertImported: async (_u, rows: ImportRow[]) =>
      rows.forEach((r) =>
        data.imported.set(r.external_id, { ...r, id: data.imported.get(r.external_id)?.id ?? `row${++data.seq}` }),
      ),
    deleteImported: async (_u, ids) => {
      for (const [k, v] of data.imported) if (ids.includes(v.id)) data.imported.delete(k);
    },
    saveResult: async (_u, patch) => {
      data.results.push(patch);
      if (patch.calendarId !== undefined && data.integration) data.integration.calendarId = patch.calendarId;
    },
    purge: async (_u, forget, reason) => {
      data.purges.push({ forget, reason });
      data.imported.clear();
      data.token = null;
      if (forget) data.links.clear();
    },
    tryLock: async () => {
      if (data.locked) return false;
      data.locked = true;
      data.locks++;
      return true;
    },
    unlock: async () => {
      data.locked = false;
    },
  };
  return { store, data };
}
