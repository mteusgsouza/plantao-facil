// Chamadas à API do Google (OAuth e Calendar v3) com `fetch` injetado: testável com fetch simulado e idêntico no Deno.
// Escopo pedido (A-18): só leitura dos eventos. O app nunca escreve no Google.
import { EVENT_FIELDS, type GoogleEventItem } from './googleImport.ts';

export const SCOPE_IMPORT = 'https://www.googleapis.com/auth/calendar.events.readonly';

const TOKEN_URL = 'https://oauth2.googleapis.com/token';
const REVOKE_URL = 'https://oauth2.googleapis.com/revoke';
const CAL = 'https://www.googleapis.com/calendar/v3';
const PAGE_SIZE = 250;
const MAX_PAGES = 10;

export type FetchFn = (input: string, init?: RequestInit) => Promise<Response>;

export class GoogleApiError extends Error {
  constructor(
    public status: number,
    public reason: string,
    message?: string,
  ) {
    super(message ?? `Google ${status} ${reason}`);
  }
}

/** O Google recusou o refresh token (acesso revogado, conta apagada ou token vencido): a integração precisa religar. */
export class GoogleRevokedError extends Error {}

async function reasonOf(res: Response): Promise<string> {
  try {
    const data = (await res.json()) as { error?: string | { errors?: { reason?: string }[]; status?: string } };
    if (typeof data.error === 'string') return data.error;
    return data.error?.errors?.[0]?.reason ?? data.error?.status ?? 'unknown';
  } catch {
    return 'unknown';
  }
}

async function expectOk(res: Response): Promise<Response> {
  if (!res.ok) throw new GoogleApiError(res.status, await reasonOf(res));
  return res;
}

const authHeaders = (token: string) => ({ Authorization: `Bearer ${token}`, 'Content-Type': 'application/json' });

export interface AccessToken {
  accessToken: string;
  scopes: string[];
}

export async function refreshAccessToken(args: {
  fetch: FetchFn;
  clientId: string;
  clientSecret: string;
  refreshToken: string;
}): Promise<AccessToken> {
  const body = new URLSearchParams({
    client_id: args.clientId,
    client_secret: args.clientSecret,
    refresh_token: args.refreshToken,
    grant_type: 'refresh_token',
  });
  const res = await args.fetch(TOKEN_URL, {
    method: 'POST',
    headers: { 'Content-Type': 'application/x-www-form-urlencoded' },
    body,
  });
  if (!res.ok) {
    const reason = await reasonOf(res);
    if (reason === 'invalid_grant') throw new GoogleRevokedError('invalid_grant');
    throw new GoogleApiError(res.status, reason);
  }
  const data = (await res.json()) as { access_token: string; scope?: string };
  return { accessToken: data.access_token, scopes: (data.scope ?? '').split(/\s+/).filter(Boolean) };
}

/** Revoga o token no Google (melhor esforço: ao desligar). */
export async function revokeToken(fetchFn: FetchFn, token: string): Promise<void> {
  try {
    await fetchFn(REVOKE_URL, {
      method: 'POST',
      headers: { 'Content-Type': 'application/x-www-form-urlencoded' },
      body: new URLSearchParams({ token }),
    });
  } catch {
    // Sem rede: o token já foi apagado do nosso lado; o usuário ainda pode revogar em myaccount.google.com.
  }
}

/**
 * Eventos da agenda PRINCIPAL na janela (recorrentes já expandidos), só com os campos necessários. `complete` = todas
 * as páginas vieram; se passar do limite de páginas, devolve o que leu com `complete: false` (nada é apagado).
 */
export async function listPrimaryEvents(args: {
  fetch: FetchFn;
  token: string;
  from: Date;
  to: Date;
}): Promise<{ items: GoogleEventItem[]; complete: boolean }> {
  const items: GoogleEventItem[] = [];
  let pageToken: string | undefined;
  for (let page = 0; page < MAX_PAGES; page++) {
    const params = new URLSearchParams({
      singleEvents: 'true',
      showDeleted: 'false',
      timeMin: args.from.toISOString(),
      timeMax: args.to.toISOString(),
      maxResults: String(PAGE_SIZE),
      fields: EVENT_FIELDS,
    });
    if (pageToken) params.set('pageToken', pageToken);
    const res = await expectOk(
      await args.fetch(`${CAL}/calendars/primary/events?${params}`, { headers: authHeaders(args.token) }),
    );
    const data = (await res.json()) as { items?: GoogleEventItem[]; nextPageToken?: string };
    items.push(...(data.items ?? []));
    pageToken = data.nextPageToken;
    if (!pageToken) return { items, complete: true };
  }
  return { items, complete: false };
}
