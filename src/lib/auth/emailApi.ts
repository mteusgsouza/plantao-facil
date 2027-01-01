// Cola com o Supabase Auth para e-mail e senha (A-27). Nada de senha ou código em log, URL ou storage.
import { supabaseBrowser } from '../supabase/client';
import { hideExistingAccount, type AuthFailure } from './emailAuth';
import { postLoginPath } from './routes';

type Response = { error: AuthFailure | null };

/** Nunca lança: falha de rede vira um erro comum. */
async function run(call: () => Promise<Response>): Promise<AuthFailure | null> {
  try {
    return (await call()).error;
  } catch (e) {
    return { name: e instanceof Error ? e.name : undefined };
  }
}

const auth = () => supabaseBrowser().auth;

export const signInWithEmail = (email: string, password: string) =>
  run(() => auth().signInWithPassword({ email, password }));

export const signUpWithEmail = async (email: string, password: string) =>
  hideExistingAccount(await run(() => auth().signUp({ email, password })));

export const verifySignUpCode = (email: string, token: string) =>
  run(() => auth().verifyOtp({ email, token, type: 'email' }));

export const resendSignUpCode = (email: string) => run(() => auth().resend({ type: 'signup', email }));

/** Serve também para "reenviar" o código de nova senha. */
export const requestPasswordCode = (email: string) => run(() => auth().resetPasswordForEmail(email));

export const verifyRecoveryCode = (email: string, token: string) =>
  run(() => auth().verifyOtp({ email, token, type: 'recovery' }));

export const setPassword = (password: string) => run(() => auth().updateUser({ password }));

/**
 * Depois de entrar: onboarding no primeiro acesso, senão o `?next=`. Navegação completa, para o store local
 * recarregar com a conta certa.
 */
export async function finishLogin(): Promise<void> {
  const supabase = supabaseBrowser();
  const { data } = await supabase.auth.getUser();
  const { data: profile } = data.user
    ? await supabase.from('profiles').select('onboarded_at').eq('id', data.user.id).maybeSingle()
    : { data: null };
  const next = new URLSearchParams(window.location.search).get('next');
  window.location.assign(postLoginPath(!!profile?.onboarded_at, next));
}
