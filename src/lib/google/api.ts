import { connectMethod } from '../auth/identities';
import { supabaseBrowser } from '../supabase/client';
import { connectOAuthOptions, GOOGLE_COLUMNS, type GoogleIntegrationRow } from './integration';

export interface SyncOutcome {
  ok: boolean;
  /** Mensagem do servidor (ex.: "O acesso foi revogado no Google…") ou erro de rede. */
  error?: string;
  status?: 'skipped' | 'recent' | 'busy' | 'revoked' | 'ok';
}

/** Linha da integração do próprio usuário (o RLS garante); `null` se nunca conectou. */
export async function fetchGoogleIntegration(): Promise<GoogleIntegrationRow | null> {
  const { data } = await supabaseBrowser()
    .from('google_integrations')
    .select(GOOGLE_COLUMNS)
    .maybeSingle<GoogleIntegrationRow>();
  return data ?? null;
}

/**
 * Abre o consentimento do Google com o escopo de leitura da agenda; volta em `/auth/callback?connect=google_calendar`.
 * Conta sem Google (e-mail e senha) usa `linkIdentity`: `signInWithOAuth` trocaria de usuário (A-27).
 */
export async function connectGoogle(email?: string | null) {
  const auth = supabaseBrowser().auth;
  const { data, error } = await auth.getUser();
  if (error) return { error };
  const method = connectMethod(data.user?.identities, email);
  const options = connectOAuthOptions({ origin: window.location.origin, email: method.loginHint });
  return method.kind === 'link' ? auth.linkIdentity(options) : auth.signInWithOAuth(options);
}

/** Sincroniza agora (Edge Function com o JWT do usuário). */
export async function syncGoogleNow(): Promise<SyncOutcome> {
  const { data, error } = await supabaseBrowser().functions.invoke<{
    status?: SyncOutcome['status'];
    error?: string | null;
  }>('google-sync', { body: { action: 'sync' } });
  if (error) return { ok: false, error: error.message };
  return { ok: !data?.error, error: data?.error ?? undefined, status: data?.status };
}

/**
 * Desliga: a Edge Function revoga o acesso no Google e limpa token e eventos importados (nada é apagado nem escrito na
 * agenda do Google). Se ela não responder, a RPC `disconnect_google` faz a limpeza local.
 */
export async function disconnectGoogleRemote() {
  const supabase = supabaseBrowser();
  const { error } = await supabase.functions.invoke('google-sync', { body: { action: 'disconnect' } });
  if (!error) return { ok: true, fallback: false };
  const { error: rpcError } = await supabase.rpc('disconnect_google');
  return rpcError ? { ok: false, fallback: true, error: rpcError.message } : { ok: true, fallback: true };
}
