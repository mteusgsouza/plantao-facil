// Dublê do Google (OAuth + Calendar) e do banco para testar a sincronização sem rede (A-18).
import type { FetchFn } from '../../supabase/functions/_shared/googleApi';
import { SCOPE_IMPORT } from '../../supabase/functions/_shared/googleApi';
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
  const state = { scopes: opts.scopes ?? [SCOPE_IMPORT], revoked: !!opts.revoked, seq: 0 };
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

  const calendarRoute = (url: URL, path: string) =>
    path.startsWith('/calendar/v3/calendars/primary/events') ? listPrimary(url) : err(404, 'notFound');

  const fetch: FetchFn = async (input, init) => {
    const url = new URL(input);
    const method = init?.method ?? 'GET';
    const raw = init?.body;
    const body =
      typeof raw === 'string' && raw.startsWith('{') ? (JSON.parse(raw) as Record<string, unknown>) : undefined;
    calls.push({ method, url: `${url.origin}${url.pathname}`, body });
    const path = decodeURIComponent(url.pathname);
    if (url.host === 'oauth2.googleapis.com') return oauth(path);
    return calendarRoute(url, path);
  };

  return { fetch, calls, state, primaryPages, eventsFailure };
}

export const NOW = new Date('2026-12-08T12:00:00Z');

export function createFakeStore(init: { integration?: Partial<Integration> | null; token?: string | null } = {}) {
  const data = {
    integration: (init.integration === null
      ? null
      : {
          status: 'connected',
          lastSyncAt: null,
          tz: 'America/Sao_Paulo',
          ...init.integration,
        }) as Integration | null,
    token: init.token === undefined ? 'refresh' : init.token,
    imported: new Map<string, ExistingRow>(),
    results: [] as ResultPatch[],
    purges: [] as { reason: string | null }[],
    seq: 0,
    locked: false,
    locks: 0,
  };
  const store: SyncStore = {
    loadIntegration: async () => data.integration,
    getRefreshToken: async () => data.token,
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
    },
    purge: async (_u, reason) => {
      data.purges.push({ reason });
      data.imported.clear();
      data.token = null;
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
