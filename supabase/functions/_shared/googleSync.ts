// Sincronização de UM usuário com o Google Agenda (V-05, A-18): exporta os plantões e importa os eventos. Toda a
// E/S entra por `SyncStore` (banco) e `fetch` (Google), então roda igual no Deno e nos testes com dados simulados.
import {
  createCalendar,
  deleteCalendar,
  deleteEvent,
  GoogleApiError,
  GoogleRevokedError,
  insertEvent,
  listPrimaryEvents,
  refreshAccessToken,
  revokeToken,
  SCOPE_EXPORT,
  SCOPE_IMPORT,
  updateEvent,
  type FetchFn,
} from './googleApi.ts';
import { desiredEvent, diffExport, type LinkRow, type ShiftRow } from './googleExport.ts';
import { diffImport, mapGoogleEvent, type ExistingRow, type ImportRow } from './googleImport.ts';
import { safeTz, syncWindow } from './googleTime.ts';

export interface Integration {
  status: 'connected' | 'disconnected' | 'error';
  calendarId: string | null;
  exportEnabled: boolean;
  importEnabled: boolean;
  lastSyncAt: string | null;
  /** Fuso do perfil (para a agenda "Plantões" e os eventos de dia inteiro). */
  tz: string;
}

export interface ResultPatch {
  calendarId?: string | null;
  grantedScopes?: string[];
  lastSyncAt?: string;
  lastError?: string | null;
  status?: 'connected' | 'error';
  /** Ainda há trabalho: sincronizar de novo já na próxima rodada. */
  requeue?: boolean;
}

export interface SyncStore {
  loadIntegration(userId: string): Promise<Integration | null>;
  getRefreshToken(userId: string): Promise<string | null>;
  shifts(userId: string, from: Date, to: Date): Promise<ShiftRow[]>;
  links(userId: string): Promise<LinkRow[]>;
  upsertLinks(userId: string, rows: LinkRow[]): Promise<void>;
  deleteLinks(userId: string, shiftIds: string[] | 'all'): Promise<void>;
  importedEvents(userId: string): Promise<ExistingRow[]>;
  upsertImported(userId: string, rows: ImportRow[]): Promise<void>;
  deleteImported(userId: string, ids: string[]): Promise<void>;
  saveResult(userId: string, patch: ResultPatch): Promise<void>;
  /** `google_purge`: apaga token e importados; `forgetCalendar` esquece também a agenda e os vínculos. */
  purge(userId: string, forgetCalendar: boolean, reason: string | null): Promise<void>;
  /** `google_try_lock`: `false` se outra rodada já sincroniza esta pessoa (app e cron nunca juntos). */
  tryLock(userId: string): Promise<boolean>;
  /** `google_unlock`: solta a trava no fim da rodada (ela também expira sozinha). */
  unlock(userId: string): Promise<void>;
}

export interface SyncDeps {
  store: SyncStore;
  fetch: FetchFn;
  clientId: string;
  clientSecret: string;
  now: Date;
  /** Sincronização pedida pelo usuário: ignora se acabou de sincronizar (evita rajada de chamadas). */
  minIntervalMs?: number;
  /** Registro técnico do erro (status e motivo do Google; nunca dado pessoal). Na Edge Function: `console.error`. */
  log?: (message: string) => void;
}

export type SyncStatus = 'skipped' | 'recent' | 'busy' | 'revoked' | 'ok';
export interface SyncResult {
  status: SyncStatus;
  created: number;
  updated: number;
  removed: number;
  imported: number;
  importRemoved: number;
  error: string | null;
}

const MAX_OPS = 200;
const POOL = 4;
export const MSG_REVOKED = 'O acesso foi revogado no Google. Conecte de novo para voltar a sincronizar.';
const MSG_EXPORT_SCOPE = 'Faltou a permissão para criar a agenda Plantões. Conecte de novo e marque todas as opções.';
const MSG_IMPORT_SCOPE = 'Faltou a permissão para ler seus eventos. Conecte de novo e marque todas as opções.';
const MSG_NO_SCOPE = 'O Google não concedeu nenhuma permissão de agenda. Conecte de novo e marque as opções.';
const MSG_API = 'A API do Google Agenda não está ativada neste projeto. Avise o suporte.';
const MSG_RETRY = 'Não foi possível sincronizar agora. Vamos tentar de novo.';

/** Executa `fn` sobre os itens com no máximo `POOL` chamadas ao mesmo tempo. */
async function pool<T>(items: T[], fn: (item: T) => Promise<void>): Promise<void> {
  let next = 0;
  const worker = async () => {
    while (next < items.length) await fn(items[next++]);
  };
  await Promise.all(Array.from({ length: Math.min(POOL, items.length) }, worker));
}

const empty = (status: SyncStatus, error: string | null = null): SyncResult => ({
  status,
  created: 0,
  updated: 0,
  removed: 0,
  imported: 0,
  importRemoved: 0,
  error,
});

/** Mensagem curta (≤ 200) para a tela, sem detalhe técnico nem dado pessoal. */
export function messageFor(e: unknown): string {
  if (e instanceof GoogleApiError && (e.reason === 'accessNotConfigured' || e.reason === 'SERVICE_DISABLED'))
    return MSG_API;
  return MSG_RETRY;
}

interface Ctx extends SyncDeps {
  userId: string;
  integ: Integration;
  token: string;
  tz: string;
}

async function exportStep(ctx: Ctx, redo = false): Promise<Partial<SyncResult> & { requeue?: boolean }> {
  const { store, userId, integ, tz, now } = ctx;
  const window = syncWindow(now, tz);
  const links = await store.links(userId);
  if (!integ.exportEnabled && links.length === 0) return {};

  const shifts = integ.exportEnabled ? await store.shifts(userId, now, window.to) : [];
  const plan = diffExport({ desired: shifts.map(desiredEvent), links, now, exportEnabled: integ.exportEnabled });
  if (plan.forget.length)
    await store.deleteLinks(
      userId,
      plan.forget.map((l) => l.shift_id),
    );

  let calendarId = integ.calendarId;
  const needsCalendar = plan.create.length > 0 || plan.update.length > 0;
  if (!calendarId && needsCalendar) {
    calendarId = await createCalendar(ctx.fetch, ctx.token, tz);
    integ.calendarId = calendarId;
    await store.saveResult(userId, { calendarId });
  }
  if (!calendarId) return {};

  const cal = calendarId;
  let left = MAX_OPS;
  const take = <T>(list: T[]): T[] => {
    const part = list.slice(0, left);
    left -= part.length;
    return part;
  };
  const remove = take(plan.remove);
  const create = take(plan.create);
  const update = take(plan.update);
  const requeue =
    remove.length < plan.remove.length || create.length < plan.create.length || update.length < plan.update.length;
  const base = { fetch: ctx.fetch, token: ctx.token, calendarId: cal };
  let calendarGone = false;

  await pool(remove, async (link) => {
    await deleteEvent({ ...base, eventId: link.google_event_id });
    await store.deleteLinks(userId, [link.shift_id]);
  });
  await pool(
    [...create.map((d) => ({ d, isNew: true })), ...update.map((d) => ({ d, isNew: false }))],
    async ({ d, isNew }) => {
      if (calendarGone) return;
      try {
        await (isNew ? insertEvent : updateEvent)({ ...base, body: d.body });
      } catch (e) {
        if (e instanceof GoogleApiError && e.status === 404) calendarGone = true;
        else throw e;
        return;
      }
      await store.upsertLinks(userId, [
        { shift_id: d.shiftId, google_event_id: d.body.id, content_hash: d.hash, ends_at: d.endsAt },
      ]);
    },
  );

  if (calendarGone && !redo) {
    // A pessoa apagou a agenda "Plantões" no Google: esquece o id e os vínculos e recria uma vez.
    await store.deleteLinks(userId, 'all');
    await store.saveResult(userId, { calendarId: null });
    return exportStep({ ...ctx, integ: { ...integ, calendarId: null } }, true);
  }
  return { created: create.length, updated: update.length, removed: remove.length, requeue };
}

async function importStep(ctx: Ctx): Promise<Partial<SyncResult>> {
  const { store, userId, tz, now } = ctx;
  const window = syncWindow(now, tz);
  const { items, complete } = await listPrimaryEvents({
    fetch: ctx.fetch,
    token: ctx.token,
    from: window.from,
    to: window.to,
  });
  const remote = items.map((i) => mapGoogleEvent(i, tz)).filter((r): r is ImportRow => r !== null);
  const plan = diffImport({ remote, existing: await store.importedEvents(userId), complete, windowFrom: window.from });
  const rows = [...plan.insert, ...plan.update];
  if (rows.length) await store.upsertImported(userId, rows);
  if (plan.removeIds.length) await store.deleteImported(userId, plan.removeIds);
  return { imported: rows.length, importRemoved: plan.removeIds.length };
}

/** Descrição técnica curta do erro para o log: status e motivo do Google, ou o tipo do erro. */
export function describeError(e: unknown): string {
  if (e instanceof GoogleApiError) return `google ${e.status} ${e.reason}`;
  return e instanceof Error ? e.name : 'unknown';
}

/** Roda um passo e devolve o resultado, ou a mensagem de erro (um passo que falha não derruba o outro). */
async function guarded<T>(
  step: string,
  fn: () => Promise<T>,
  log?: (m: string) => void,
): Promise<{ value?: T; error?: string }> {
  try {
    return { value: await fn() };
  } catch (e) {
    log?.(`google-sync ${step}: ${describeError(e)}`);
    return { error: messageFor(e) };
  }
}

/** Sincroniza uma pessoa sob a trava `google_try_lock`: se outra rodada já está nela, devolve `busy` sem tocar em nada. */
export async function syncUser(userId: string, deps: SyncDeps): Promise<SyncResult> {
  const { store, now } = deps;
  const integ = await store.loadIntegration(userId);
  if (!integ || integ.status !== 'connected') return empty('skipped');
  if (
    deps.minIntervalMs &&
    integ.lastSyncAt &&
    now.getTime() - new Date(integ.lastSyncAt).getTime() < deps.minIntervalMs
  ) {
    return empty('recent');
  }
  if (!(await store.tryLock(userId))) return empty('busy');
  try {
    return await syncLocked(userId, integ, deps);
  } finally {
    await store.unlock(userId);
  }
}

async function syncLocked(userId: string, integ: Integration, deps: SyncDeps): Promise<SyncResult> {
  const { store, now } = deps;
  const refreshToken = await store.getRefreshToken(userId);
  if (!refreshToken) {
    await store.purge(userId, false, MSG_REVOKED);
    return empty('revoked', MSG_REVOKED);
  }

  let access;
  try {
    access = await refreshAccessToken({
      fetch: deps.fetch,
      clientId: deps.clientId,
      clientSecret: deps.clientSecret,
      refreshToken,
    });
  } catch (e) {
    if (e instanceof GoogleRevokedError) {
      await store.purge(userId, false, MSG_REVOKED);
      return empty('revoked', MSG_REVOKED);
    }
    deps.log?.(`google-sync token: ${describeError(e)}`);
    const error = messageFor(e);
    await store.saveResult(userId, { lastError: error });
    return empty('ok', error);
  }

  const canExport = access.scopes.includes(SCOPE_EXPORT);
  const canImport = access.scopes.includes(SCOPE_IMPORT);
  const ctx: Ctx = { ...deps, userId, integ, token: access.accessToken, tz: safeTz(integ.tz) };
  const result = empty('ok');
  const errors: string[] = [];
  let requeue = false;

  if (canExport) {
    const r = await guarded('export', () => exportStep(ctx), deps.log);
    Object.assign(result, r.value);
    requeue = !!r.value?.requeue;
    if (r.error) errors.push(r.error);
  } else if (integ.exportEnabled) errors.push(MSG_EXPORT_SCOPE);

  if (canImport && integ.importEnabled) {
    const r = await guarded('import', () => importStep(ctx), deps.log);
    Object.assign(result, r.value);
    if (r.error) errors.push(r.error);
  } else if (integ.importEnabled) errors.push(MSG_IMPORT_SCOPE);

  const nothing = !canExport && !canImport;
  result.error = nothing ? MSG_NO_SCOPE : (errors[0] ?? null);
  await store.saveResult(userId, {
    grantedScopes: access.scopes.filter((s) => s === SCOPE_EXPORT || s === SCOPE_IMPORT),
    lastSyncAt: now.toISOString(),
    lastError: result.error,
    status: nothing ? 'error' : 'connected',
    requeue,
  });
  return result;
}

/**
 * Desliga a integração a pedido do usuário: (opcional) apaga a agenda "Plantões" no Google, revoga o acesso e limpa
 * token e eventos importados no banco. Falhas do Google nunca impedem a limpeza local.
 */
export async function disconnectUser(
  userId: string,
  deps: Pick<SyncDeps, 'store' | 'fetch' | 'clientId' | 'clientSecret'> & { deleteCalendar: boolean },
): Promise<{ calendarDeleted: boolean }> {
  const { store } = deps;
  const integ = await store.loadIntegration(userId);
  const refreshToken = integ ? await store.getRefreshToken(userId) : null;
  let calendarDeleted = false;
  if (refreshToken) {
    try {
      const access = await refreshAccessToken({ ...deps, refreshToken });
      if (deps.deleteCalendar && integ?.calendarId) {
        await deleteCalendar(deps.fetch, access.accessToken, integ.calendarId);
        calendarDeleted = true;
      }
    } catch {
      // Revogado ou sem rede: segue para a limpeza local.
    }
    await revokeToken(deps.fetch, refreshToken);
  }
  await store.purge(userId, calendarDeleted, null);
  return { calendarDeleted };
}
