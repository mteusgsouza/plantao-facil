// Google Agenda no app (V-05, A-18): regras puras do cliente (escopos, opções do OAuth, estado e textos). A cola com o
// Supabase fica em `api.ts`; a sincronização em si é a Edge Function `google-sync` (supabase/functions).
import { formatDistanceStrict } from 'date-fns';
import { ptBR } from 'date-fns/locale';

/** Único escopo de agenda: ler os eventos da agenda principal (só leitura; o app nunca escreve no Google). */
export const SCOPE_IMPORT = 'https://www.googleapis.com/auth/calendar.events.readonly';

/** `?connect=` que o `/auth/callback` reconhece: a volta é de "conectar o Google Agenda", não de um login comum. */
export const GOOGLE_CONNECT_PARAM = 'google_calendar';
/** Para onde o callback devolve a pessoa (com `?google=` dizendo o resultado). */
export const GOOGLE_RETURN_PATH = '/notificacoes/preferencias';

export interface GoogleIntegrationRow {
  status: 'connected' | 'disconnected' | 'error';
  granted_scopes: string[];
  last_sync_at: string | null;
  last_error: string | null;
}

export const GOOGLE_COLUMNS = 'status, granted_scopes, last_sync_at, last_error';

/**
 * Opções do `signInWithOAuth` para pedir o escopo de leitura da agenda (consentimento incremental). `access_type=offline` +
 * `prompt=consent` fazem o Google devolver o refresh token; `include_granted_scopes` mantém os escopos do login e
 * `login_hint` pré-seleciona a conta que a pessoa já usa (evita entrar em outra conta sem querer).
 */
export function connectOAuthOptions(args: { origin: string; email?: string | null }) {
  const redirect = new URL('/auth/callback', args.origin);
  redirect.searchParams.set('connect', GOOGLE_CONNECT_PARAM);
  redirect.searchParams.set('next', GOOGLE_RETURN_PATH);
  return {
    provider: 'google' as const,
    options: {
      redirectTo: redirect.toString(),
      scopes: SCOPE_IMPORT,
      queryParams: {
        access_type: 'offline',
        prompt: 'consent',
        include_granted_scopes: 'true',
        ...(args.email ? { login_hint: args.email } : {}),
      },
    },
  };
}

export type GoogleState = 'off' | 'on' | 'revoked' | 'error';

/** `off` = não conectado; `revoked` = o Google recusou o acesso (aviso + religar); `error` = faltou permissão. */
export function googleState(row: GoogleIntegrationRow | null | undefined): GoogleState {
  if (!row) return 'off';
  if (row.status === 'connected') return 'on';
  if (row.status === 'error') return 'error';
  return row.last_error ? 'revoked' : 'off';
}

/** Antes da primeira sincronização `granted_scopes` está vazio: não bloqueia nada. */
export function scopeGranted(row: GoogleIntegrationRow, scope: string): boolean {
  return row.granted_scopes.length === 0 || row.granted_scopes.includes(scope);
}

export function lastSyncLabel(iso: string | null, now: Date): string {
  if (!iso) return 'Ainda não sincronizou';
  const at = new Date(iso);
  if (now.getTime() - at.getTime() < 60_000) return 'Sincronizado agora há pouco';
  return `Sincronizado ${formatDistanceStrict(at, now, { addSuffix: true, locale: ptBR })}`;
}

/** Mensagem do `?google=` que o `/auth/callback` põe na volta; `null` = sem mensagem. */
export function googleReturnMessage(param: string | null): { kind: 'ok' | 'error'; text: string } | null {
  switch (param) {
    case 'conectado':
      return { kind: 'ok', text: 'Google Agenda conectado. Sincronizando…' };
    case 'sem-token':
      return { kind: 'error', text: 'O Google não enviou a autorização. Tente conectar de novo.' };
    case 'em-uso':
      return {
        kind: 'error',
        text: 'Essa conta do Google já é usada por outra conta do Meu Plantão. Escolha outra conta do Google.',
      };
    case 'negado':
      return { kind: 'error', text: 'Você não autorizou o acesso, então a agenda não foi conectada.' };
    case 'erro-google':
      return { kind: 'error', text: 'O Google não concluiu a conexão. Tente de novo.' };
    case 'erro':
      return { kind: 'error', text: 'Não foi possível guardar a conexão com o Google. Tente de novo.' };
    default:
      return null;
  }
}
