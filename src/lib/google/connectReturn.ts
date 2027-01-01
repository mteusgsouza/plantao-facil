// Volta do consentimento do Google Agenda em `/auth/callback?connect=google_calendar` (A-18): o que fazer com a sessão
// e o refresh token. Puro e testado; a rota só executa o que esta função decide.

export type ConnectDecision =
  /** Escolheu outra conta Google no consentimento: a sessão trocou para outro usuário. Não guardar nada. */
  | 'other-account'
  /** O Google não devolveu refresh token (não deveria acontecer com `prompt=consent`). */
  | 'no-token'
  /** Guardar o refresh token no servidor (RPC `save_google_connection`). */
  | 'save';

export function decideConnect(args: {
  /** Usuário logado ANTES do consentimento (cookie de sessão); `null` se não havia. */
  previousUserId: string | null;
  userId: string;
  refreshToken: string | null | undefined;
}): ConnectDecision {
  if (args.previousUserId !== args.userId) return 'other-account';
  return args.refreshToken ? 'save' : 'no-token';
}

/** O Google ou o Supabase devolveram a pessoa sem `code`: o `?google=` que as Preferências mostram. */
export function connectErrorResult(params: URLSearchParams): 'em-uso' | 'negado' | 'erro-google' {
  if (params.get('error_code') === 'identity_already_exists') return 'em-uso';
  return params.get('error') === 'access_denied' ? 'negado' : 'erro-google';
}
