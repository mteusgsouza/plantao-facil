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

/** Abre o consentimento do Google com os escopos de agenda; volta em `/auth/callback?connect=google_calendar`. */
export async function connectGoogle(email?: string | null) {
  return supabaseBrowser().auth.signInWithOAuth(connectOAuthOptions({ origin: window.location.origin, email }));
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

export async function setGoogleOptionsRemote(opts: { exportEnabled: boolean; importEnabled: boolean }) {
  const { error } = await supabaseBrowser().rpc('set_google_options', {
    p_export: opts.exportEnabled,
    p_import: opts.importEnabled,
  });
  return error ? { ok: false, error: error.message } : { ok: true };
}

/**
 * Desliga: a Edge Function revoga o acesso no Google, apaga (se pedido) a agenda "Plantões" e limpa token e eventos
 * importados. Se ela não responder, a RPC `disconnect_google` faz a limpeza local (a agenda no Google fica).
 */
export async function disconnectGoogleRemote(deleteCalendar: boolean) {
  const supabase = supabaseBrowser();
  const { data, error } = await supabase.functions.invoke<{ calendarDeleted?: boolean }>('google-sync', {
    body: { action: 'disconnect', deleteCalendar },
  });
  if (!error) return { ok: true, calendarDeleted: data?.calendarDeleted === true, fallback: false };
  const { error: rpcError } = await supabase.rpc('disconnect_google');
  return rpcError
    ? { ok: false, calendarDeleted: false, fallback: true, error: rpcError.message }
    : { ok: true, calendarDeleted: false, fallback: true };
}
