import { NextResponse, type NextRequest } from 'next/server';
import { LOGIN_PATH, postLoginPath } from '@/lib/auth/routes';
import { connectErrorResult, decideConnect } from '@/lib/google/connectReturn';
import { GOOGLE_CONNECT_PARAM, GOOGLE_RETURN_PATH } from '@/lib/google/integration';
import { supabaseServer } from '@/lib/supabase/server';

type Supabase = Awaited<ReturnType<typeof supabaseServer>>;

/**
 * Volta de "conectar o Google Agenda" (escopos de agenda pedidos depois do login, A-18): guarda o refresh token no
 * servidor (Vault, pela RPC `save_google_connection`; nunca vai ao navegador) e volta às Preferências com o resultado.
 */
async function finishGoogleConnect(args: {
  supabase: Supabase;
  origin: string;
  previousUserId: string | null;
  userId: string;
  refreshToken: string | null | undefined;
}) {
  const { supabase, origin } = args;
  const back = (result: string) => NextResponse.redirect(new URL(`${GOOGLE_RETURN_PATH}?google=${result}`, origin));
  const decision = decideConnect(args);
  if (decision === 'other-account') {
    // Entrou em outra conta Google: não liga nada; encerra a sessão para a pessoa entrar de novo com a conta certa.
    await supabase.auth.signOut();
    return NextResponse.redirect(new URL(`${LOGIN_PATH}?erro=conta`, origin));
  }
  if (decision === 'no-token') return back('sem-token');
  const { error } = await supabase.rpc('save_google_connection', { p_refresh_token: args.refreshToken });
  return back(error ? 'erro' : 'conectado');
}

/**
 * Volta do login com Google: troca o `code` pela sessão (cookies) e manda para o onboarding no primeiro acesso
 * (`profiles.onboarded_at` vazio) ou para a página pedida / calendário. Com `?connect=google_calendar` é a volta do
 * consentimento da agenda (ver `finishGoogleConnect`); se falhar, volta às Preferências com o motivo.
 */
export async function GET(request: NextRequest) {
  const { searchParams, origin } = request.nextUrl;
  const code = searchParams.get('code');
  const connecting = searchParams.get('connect') === GOOGLE_CONNECT_PARAM;
  const failed = (result: string) =>
    NextResponse.redirect(
      new URL(connecting ? `${GOOGLE_RETURN_PATH}?google=${result}` : `${LOGIN_PATH}?erro=login`, origin),
    );
  if (!code) return failed(connectErrorResult(searchParams));

  const supabase = await supabaseServer();
  const previousUserId = connecting ? ((await supabase.auth.getUser()).data.user?.id ?? null) : null;

  const { data, error } = await supabase.auth.exchangeCodeForSession(code);
  if (error || !data.user) return failed('erro-google');

  if (connecting) {
    return finishGoogleConnect({
      supabase,
      origin,
      previousUserId,
      userId: data.user.id,
      refreshToken: data.session?.provider_refresh_token,
    });
  }

  const { data: profile } = await supabase.from('profiles').select('onboarded_at').eq('id', data.user.id).maybeSingle();
  return NextResponse.redirect(new URL(postLoginPath(!!profile?.onboarded_at, searchParams.get('next')), origin));
}
