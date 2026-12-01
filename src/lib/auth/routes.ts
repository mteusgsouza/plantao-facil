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

export const LOGIN_PATH = '/login';
export const HOME_PATH = '/calendario';
export const ONBOARDING_PATH = '/onboarding';

const matches = (pathname: string, prefix: string) => pathname === prefix || pathname.startsWith(`${prefix}/`);

/** A rota exige usuário logado? `/` também, porque só redireciona para o calendário. */
export const isProtectedPath = (pathname: string): boolean =>
  pathname === '/' || PROTECTED_PREFIXES.some((p) => matches(pathname, p));

/**
 * Destino seguro depois do login: só caminhos internos (`/algo`), nunca `//host` ou URL absoluta (evita open
 * redirect). Qualquer outra coisa volta para o calendário.
 */
export function safeNext(next: string | null | undefined): string {
  if (!next || !next.startsWith('/') || next.startsWith('//') || next.startsWith('/\\')) return HOME_PATH;
  if (matches(next, LOGIN_PATH) || next.startsWith('/auth/')) return HOME_PATH;
  return next;
}

/** Para onde mandar quem acabou de logar: onboarding no primeiro acesso, senão o destino pedido. */
export const postLoginPath = (onboarded: boolean, next?: string | null): string =>
  onboarded ? safeNext(next) : ONBOARDING_PATH;

/** URL de login lembrando a página que a pessoa tentou abrir (`/login?next=/pedidos`). */
export function loginRedirect(pathname: string, search = ''): string {
  if (pathname === '/' || pathname === HOME_PATH) return LOGIN_PATH;
  return `${LOGIN_PATH}?next=${encodeURIComponent(pathname + search)}`;
}
