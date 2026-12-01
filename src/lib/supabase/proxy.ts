import { createServerClient } from '@supabase/ssr';
import { NextResponse, type NextRequest } from 'next/server';
import { isProtectedPath, loginRedirect, redirectForLoggedIn } from '../auth/routes';
import { supabaseEnv } from './env';

/**
 * Renova a sessão do Supabase (cookies) a cada requisição e faz a checagem otimista de acesso: rota protegida sem
 * sessão → `/login?next=…`; `/` (landing) e `/login` com sessão → calendário. As permissões de verdade ficam no RLS do banco.
 */
export async function updateSession(request: NextRequest) {
  let response = NextResponse.next({ request });
  const { url, key } = supabaseEnv();
  const supabase = createServerClient(url, key, {
    cookies: {
      getAll: () => request.cookies.getAll(),
      setAll: (toSet, headers) => {
        toSet.forEach(({ name, value }) => request.cookies.set(name, value));
        response = NextResponse.next({ request });
        toSet.forEach(({ name, value, options }) => response.cookies.set(name, value, options));
        Object.entries(headers ?? {}).forEach(([k, v]) => response.headers.set(k, v));
      },
    },
  });

  // getClaims valida o JWT (com as chaves assimétricas do projeto) e renova a sessão se precisar. Não colocar
  // código entre a criação do cliente e esta chamada.
  const { data } = await supabase.auth.getClaims();
  const loggedIn = !!data?.claims?.sub;
  const { pathname, search } = request.nextUrl;

  const redirectTo = (path: string) => {
    const res = NextResponse.redirect(new URL(path, request.url));
    response.cookies.getAll().forEach((c) => res.cookies.set(c));
    return res;
  };
  if (!loggedIn && isProtectedPath(pathname)) return redirectTo(loginRedirect(pathname, search));
  const loggedInTarget = loggedIn ? redirectForLoggedIn(pathname) : null;
  if (loggedInTarget) return redirectTo(loggedInTarget);
  return response;
}
