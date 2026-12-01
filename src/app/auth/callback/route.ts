import { NextResponse, type NextRequest } from 'next/server';
import { LOGIN_PATH, postLoginPath } from '@/lib/auth/routes';
import { supabaseServer } from '@/lib/supabase/server';

/**
 * Volta do login com Google: troca o `code` pela sessão (cookies) e manda para o onboarding no primeiro acesso
 * (`profiles.onboarded_at` vazio) ou para a página pedida / calendário.
 */
export async function GET(request: NextRequest) {
  const { searchParams, origin } = request.nextUrl;
  const code = searchParams.get('code');
  if (!code) return NextResponse.redirect(new URL(`${LOGIN_PATH}?erro=login`, origin));

  const supabase = await supabaseServer();
  const { data, error } = await supabase.auth.exchangeCodeForSession(code);
  if (error || !data.user) return NextResponse.redirect(new URL(`${LOGIN_PATH}?erro=login`, origin));

  const { data: profile } = await supabase.from('profiles').select('onboarded_at').eq('id', data.user.id).maybeSingle();
  return NextResponse.redirect(new URL(postLoginPath(!!profile?.onboarded_at, searchParams.get('next')), origin));
}
