// Sincronização de UM usuário com o Google Agenda (V-05, A-18): só importa os eventos da agenda principal; nada é
// escrito no Google. Toda a E/S entra por `SyncStore` (banco) e `fetch` (Google), então roda igual no Deno e nos
// testes com dados simulados.
import {
  GoogleApiError,
  GoogleRevokedError,
  listPrimaryEvents,
  refreshAccessToken,
  revokeToken,
  SCOPE_IMPORT,
  type FetchFn,
} from './googleApi.ts';
import { diffImport, mapGoogleEvent, type ExistingRow, type ImportRow } from './googleImport.ts';
import { safeTz, syncWindow } from './googleTime.ts';

export interface Integration {
  status: 'connected' | 'disconnected' | 'error';
  lastSyncAt: string | null;
  /** Fuso do perfil (para os eventos de dia inteiro). */
  tz: string;
}

export interface ResultPatch {
  grantedScopes?: string[];
  lastSyncAt?: string;
  lastError?: string | null;
  status?: 'connected' | 'error';
}

export interface SyncStore {
  loadIntegration(userId: string): Promise<Integration | null>;
  getRefreshToken(userId: string): Promise<string | null>;
  importedEvents(userId: string): Promise<ExistingRow[]>;
  upsertImported(userId: string, rows: ImportRow[]): Promise<void>;
  deleteImported(userId: string, ids: string[]): Promise<void>;
  saveResult(userId: string, patch: ResultPatch): Promise<void>;
  /** `google_purge`: apaga token e importados e marca como desconectada (com o aviso, se houver). */
  purge(userId: string, reason: string | null): Promise<void>;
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
  imported: number;
  importRemoved: number;
  error: string | null;
}

export const MSG_REVOKED = 'O acesso foi revogado no Google. Conecte de novo para voltar a sincronizar.';
const MSG_IMPORT_SCOPE = 'Faltou a permissão para ler seus eventos. Conecte de novo e marque a opção de agenda.';
const MSG_API = 'A API do Google Agenda não está ativada neste projeto. Avise o suporte.';
const MSG_RETRY = 'Não foi possível sincronizar agora. Vamos tentar de novo.';

const empty = (status: SyncStatus, error: string | null = null): SyncResult => ({
  status,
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
  token: string;
  tz: string;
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

/** Roda um passo e devolve o resultado, ou a mensagem de erro (o erro é registrado e não derruba a rodada). */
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
    await store.purge(userId, MSG_REVOKED);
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
      await store.purge(userId, MSG_REVOKED);
      return empty('revoked', MSG_REVOKED);
    }
    deps.log?.(`google-sync token: ${describeError(e)}`);
    const error = messageFor(e);
    await store.saveResult(userId, { lastError: error });
    return empty('ok', error);
  }

  const canImport = access.scopes.includes(SCOPE_IMPORT);
  const result = empty('ok');
  if (canImport) {
    const ctx: Ctx = { ...deps, userId, token: access.accessToken, tz: safeTz(integ.tz) };
    const r = await guarded('import', () => importStep(ctx), deps.log);
    Object.assign(result, r.value);
    result.error = r.error ?? null;
  } else {
    result.error = MSG_IMPORT_SCOPE;
  }

  await store.saveResult(userId, {
    grantedScopes: access.scopes.filter((s) => s === SCOPE_IMPORT),
    lastSyncAt: now.toISOString(),
    lastError: result.error,
    status: canImport ? 'connected' : 'error',
  });
  return result;
}

/**
 * Desliga a integração a pedido do usuário: revoga o acesso no Google (melhor esforço) e limpa token e eventos
 * importados no banco. Nada é escrito nem apagado na agenda do Google; falhas do Google nunca impedem a limpeza local.
 */
export async function disconnectUser(
  userId: string,
  deps: Pick<SyncDeps, 'store' | 'fetch'>,
): Promise<{ disconnected: true }> {
  const { store } = deps;
  const integ = await store.loadIntegration(userId);
  const refreshToken = integ ? await store.getRefreshToken(userId) : null;
  if (refreshToken) await revokeToken(deps.fetch, refreshToken);
  await store.purge(userId, null);
  return { disconnected: true };
}
