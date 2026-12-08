/** Prefixos de rota que exigem sessão (app logado, onboarding e cadastro de escala). */
export const PROTECTED_PREFIXES = [
  '/agenda',
  '/calendario',
  '/escala',
  '/gerente',
  '/grupo',
  '/mais',
  '/meu-mes',
  '/notificacoes',
  '/onboarding',
  '/pedidos',
  '/plantao',
  '/trocas',
] as const;

export const LANDING_PATH = '/';
export const LOGIN_PATH = '/login';
export const HOME_PATH = '/calendario';
export const ONBOARDING_PATH = '/onboarding';

const matches = (pathname: string, prefix: string) => pathname === prefix || pathname.startsWith(`${prefix}/`);

/** A rota exige usuário logado? `/` é pública (landing page); quem já está logado é redirecionado ao calendário. */
export const isProtectedPath = (pathname: string): boolean => PROTECTED_PREFIXES.some((p) => matches(pathname, p));

/** Para onde mandar quem já tem sessão e abriu `/` (landing) ou `/login`; `null` = segue normal. */
export const redirectForLoggedIn = (pathname: string): string | null =>
  pathname === LANDING_PATH || pathname === LOGIN_PATH ? HOME_PATH : null;

/**
 * Destino seguro depois do login: só caminhos internos (`/algo`), nunca `//host` ou URL absoluta (evita open
 * redirect). Qualquer outra coisa volta para o calendário.
 */
export function safeNext(next: string | null | undefined): string {
  if (!next || !next.startsWith('/') || next.startsWith('//') || next.startsWith('/\\')) return HOME_PATH;
  if (matches(next, LOGIN_PATH) || next.startsWith('/auth/')) return HOME_PATH;
  return next;
}

/**
 * Para onde mandar quem acabou de logar: onboarding no primeiro acesso, senão o destino pedido. No primeiro acesso o
 * `next` só vale se já for o onboarding: é o link de convite (`/onboarding?code=…`, G-08), que não pode perder o código.
 */
export function postLoginPath(onboarded: boolean, next?: string | null): string {
  if (onboarded) return safeNext(next);
  const target = safeNext(next);
  return matches(target.split('?')[0]!, ONBOARDING_PATH) ? target : ONBOARDING_PATH;
}

/** URL de login lembrando a página que a pessoa tentou abrir (`/login?next=/pedidos`). */
export function loginRedirect(pathname: string, search = ''): string {
  if (pathname === '/' || pathname === HOME_PATH) return LOGIN_PATH;
  return `${LOGIN_PATH}?next=${encodeURIComponent(pathname + search)}`;
}
